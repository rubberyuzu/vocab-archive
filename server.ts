import 'dotenv/config';
import express from 'express';
import type {NextFunction, Request, Response} from 'express';
import fs from 'node:fs';
import path from 'node:path';
import {generateExpressionData} from './server/ai.ts';
import * as db from './server/db.ts';

const app = express();
const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

app.use(express.json({limit: '10mb'}));

// CORS support so a static frontend hosted on github.io can call this API server
app.use((req: Request, res: Response, next: NextFunction) => {
  const allowedOrigins = (process.env.ALLOWED_ORIGIN || '*')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);
  const reqOrigin = req.headers.origin;
  if (allowedOrigins.includes('*')) {
    res.setHeader('Access-Control-Allow-Origin', '*');
  } else if (reqOrigin && allowedOrigins.includes(reqOrigin)) {
    res.setHeader('Access-Control-Allow-Origin', reqOrigin);
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization');
  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }
  next();
});

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({status: 'ok', service: 'vocab-archive-api'});
});

app.get('/api/filters', (_req: Request, res: Response) => {
  res.json(db.getFiltersAndStats());
});

app.get('/api/entries', (req: Request, res: Response) => {
  const entries = db.searchExpressions({
    q: typeof req.query.q === 'string' ? req.query.q : '',
    tag: typeof req.query.tag === 'string' ? req.query.tag : '',
    source: typeof req.query.source === 'string' ? req.query.source : '',
    author: typeof req.query.author === 'string' ? req.query.author : '',
    sort: typeof req.query.sort === 'string' ? req.query.sort : '',
  });
  res.json({entries});
});

app.get('/api/entries/:id', (req: Request, res: Response) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    res.status(400).json({error: 'Invalid entry ID'});
    return;
  }
  const entry = db.getEntry(id);
  if (!entry) {
    res.status(404).json({error: 'エントリが見つかりません。'});
    return;
  }
  res.json({entry});
});

app.post('/api/entries', async (req: Request, res: Response) => {
  const expression = String(req.body?.expression || '').trim();
  const source = String(req.body?.source || '').trim();
  const author = String(req.body?.author || '').trim();
  const originalSentence = String(req.body?.original_sentence || '').trim();
  const memo = String(req.body?.memo || '').trim();

  if (!expression) {
    res.status(400).json({error: 'Expression は必須です。'});
    return;
  }

  const existing = db.getByExpression(expression);
  if (existing) {
    db.addOccurrence(existing.id, originalSentence, source, author);
    const updated = db.getEntry(existing.id);
    res.status(200).json({
      merged: true,
      message: `「${existing.expression}」に新しい用例を追加しました`,
      entry: updated,
    });
    return;
  }

  try {
    const generated = await generateExpressionData({
      expression,
      source,
      author,
      original_sentence: originalSentence,
      memo,
    });
    const newId = db.insertEntry(generated);
    const created = db.getEntry(newId);
    res.status(201).json({
      merged: false,
      message: `「${expression}」を追加しました`,
      entry: created,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error('AI generation error:', msg);
    res.status(502).json({error: `AI解説の生成に失敗しました: ${msg}`});
  }
});

app.put('/api/entries/:id', (req: Request, res: Response) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    res.status(400).json({error: 'Invalid entry ID'});
    return;
  }
  const existing = db.getEntry(id);
  if (!existing) {
    res.status(404).json({error: 'エントリが見つかりません。'});
    return;
  }
  const expression = String(req.body?.expression || '').trim();
  if (!expression) {
    res.status(400).json({error: 'Expression は必須です。'});
    return;
  }
  db.updateEntry(id, req.body || {});
  res.json({entry: db.getEntry(id)});
});

app.patch('/api/entries/:id/notes', (req: Request, res: Response) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    res.status(400).json({error: 'Invalid entry ID'});
    return;
  }
  const existing = db.getEntry(id);
  if (!existing) {
    res.status(404).json({error: 'エントリが見つかりません。'});
    return;
  }
  db.updateNotes(id, String(req.body?.notes || ''));
  res.json({entry: db.getEntry(id)});
});

app.delete('/api/entries/:id', (req: Request, res: Response) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    res.status(400).json({error: 'Invalid entry ID'});
    return;
  }
  db.deleteEntry(id);
  res.json({ok: true});
});

app.post('/api/entries/:id/occurrences', (req: Request, res: Response) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    res.status(400).json({error: 'Invalid entry ID'});
    return;
  }
  const existing = db.getEntry(id);
  if (!existing) {
    res.status(404).json({error: 'エントリが見つかりません。'});
    return;
  }
  db.addOccurrence(
    id,
    String(req.body?.original_sentence || '').trim(),
    String(req.body?.source || '').trim(),
    String(req.body?.author || '').trim(),
  );
  res.status(201).json({entry: db.getEntry(id)});
});

app.put('/api/occurrences/:occId', (req: Request, res: Response) => {
  const occId = Number(req.params.occId);
  if (!Number.isInteger(occId)) {
    res.status(400).json({error: 'Invalid occurrence ID'});
    return;
  }
  const exprId = db.updateOccurrence(
    occId,
    String(req.body?.original_sentence || '').trim(),
    String(req.body?.source || '').trim(),
    String(req.body?.author || '').trim(),
  );
  if (exprId === null) {
    res.status(404).json({error: '用例が見つかりません。'});
    return;
  }
  res.json({entry: db.getEntry(exprId)});
});

app.delete('/api/occurrences/:occId', (req: Request, res: Response) => {
  const occId = Number(req.params.occId);
  if (!Number.isInteger(occId)) {
    res.status(400).json({error: 'Invalid occurrence ID'});
    return;
  }
  const exprId = db.deleteOccurrence(occId);
  if (exprId === null) {
    res.status(404).json({error: '用例が見つかりません。'});
    return;
  }
  res.json({entry: db.getEntry(exprId)});
});

app.get('/api/export', (_req: Request, res: Response) => {
  const entries = db.exportAllEntries();
  res.json({
    version: 1,
    exported_at: new Date().toISOString(),
    entries,
  });
});

app.post('/api/import', (req: Request, res: Response) => {
  const rawEntries = Array.isArray(req.body?.entries)
    ? req.body.entries
    : Array.isArray(req.body)
      ? req.body
      : null;

  if (!rawEntries) {
    res.status(400).json({error: 'entries 配列を含む JSON を指定してください。'});
    return;
  }
  const result = db.importEntries(rawEntries);
  res.json({
    ok: true,
    inserted: result.inserted,
    merged: result.merged,
  });
});

async function startServer() {
  if (!isProduction) {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {middlewareMode: true},
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req: Request, res: Response) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Vocab Archive server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
