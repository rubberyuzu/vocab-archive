export interface Env {
  DB: D1Database;
  OPENAI_API_KEY: string;
  ALLOWED_ORIGIN?: string;
}

interface ExpressionRow {
  id: number;
  expression: string;
  meaning_jp: string | null;
  nuance_jp: string | null;
  register: string | null;
  collocations: string | null;
  example_sentences: string | null;
  genre: string | null;
  literary_usage: string | null;
  importance: number | null;
  tags: string | null;
  memo: string | null;
  notes: string | null;
  dict_definition: string | null;
  dict_source: string | null;
  synonyms: string | null;
  word_family: string | null;
  created_at: string;
}

interface OccurrenceRow {
  id: number;
  expression_id: number;
  original_sentence: string | null;
  source: string | null;
  author: string | null;
  created_at: string;
}

function corsHeaders(request: Request, env: Env): HeadersInit {
  const allowed = (env.ALLOWED_ORIGIN || '*')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const origin = request.headers.get('Origin') || '';
  let allowOrigin = '*';
  if (!allowed.includes('*')) {
    if (allowed.includes(origin) || origin.startsWith('http://localhost:') || origin.startsWith('http://127.0.0.1:')) {
      allowOrigin = origin;
    } else {
      allowOrigin = allowed[0] || '*';
    }
  }
  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type,Authorization',
  };
}

function jsonResponse(
  data: unknown,
  request: Request,
  env: Env,
  status = 200,
): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...corsHeaders(request, env),
    },
  });
}

function strOrNull(val: unknown): string | null {
  if (val === undefined || val === null) return null;
  if (Array.isArray(val)) return val.map((v) => String(v).trim()).filter(Boolean).join(' / ') || null;
  const s = String(val).trim();
  return s.length > 0 ? s : null;
}

function numOrNull(val: unknown): number | null {
  if (val === undefined || val === null || val === '') return null;
  const n = Number(val);
  return Number.isFinite(n) ? n : null;
}

async function fetchFreeDict(word: string): Promise<string> {
  const url = `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word.trim())}`;
  try {
    const res = await fetch(url, {
      headers: {'User-Agent': 'vocab-archive/2.0'},
    });
    if (!res.ok) return '';
    const data = (await res.json()) as Array<{
      meanings?: Array<{
        partOfSpeech?: string;
        definitions?: Array<{definition?: string; example?: string}>;
      }>;
    }>;
    if (!Array.isArray(data) || data.length === 0) return '';
    const lines: string[] = [];
    for (const meaning of (data[0].meanings || []).slice(0, 3)) {
      const pos = meaning.partOfSpeech || '';
      for (const d of (meaning.definitions || []).slice(0, 2)) {
        const defn = d.definition || '';
        const ex = d.example || '';
        let line = `[${pos}] ${defn}`;
        if (ex) line += ` — e.g. "${ex}"`;
        lines.push(line);
      }
    }
    return lines.join('\n');
  } catch {
    return '';
  }
}

function estimateImportance(data: {
  register?: string;
  tags?: string;
  ai_zipf_estimate?: number;
}): number {
  let zipf = typeof data.ai_zipf_estimate === 'number' ? data.ai_zipf_estimate : 3.0;
  zipf = Math.max(0.5, Math.min(6.0, zipf));
  if (zipf >= 4.0) return 1.0;

  let base: number;
  if (zipf >= 3.2) base = 0.8 + ((zipf - 3.2) / 0.8) * 0.1;
  else if (zipf >= 2.5) base = 0.5 + ((zipf - 2.5) / 0.7) * 0.3;
  else if (zipf >= 1.5) base = 0.2 + ((zipf - 1.5) / 1.0) * 0.3;
  else base = Math.max(0.1, 0.1 + (zipf / 1.5) * 0.1);

  const register = (data.register || '').toLowerCase();
  const tags = (data.tags || '').toLowerCase();
  const litTags = ['emotion', 'psychological', 'tragedy', 'mortality', 'memory', 'longing', 'beauty', 'sublime'];

  if (['literary', 'poetic', 'archaic'].some((k) => register.includes(k))) {
    base += 0.1;
  } else if (litTags.some((k) => tags.includes(k))) {
    base += 0.05;
  }

  return Math.round(Math.max(0.1, Math.min(0.9, base)) * 10) / 10;
}

async function generateWithOpenAI(
  apiKey: string,
  input: {
    expression: string;
    source: string;
    author: string;
    original_sentence: string;
    memo: string;
  },
) {
  if (!apiKey) {
    throw new Error('OPENAI_API_KEY secret is not configured on Cloudflare Workers.');
  }
  const dictContext = (await fetchFreeDict(input.expression)) || '（該当なし）';
  const prompt = `あなたは英文学の語彙専門家です。以下の英語表現について、JSONのみで解説してください。説明文やコードブロックは不要です。

入力:
Expression: ${input.expression}
Source: ${input.source || '不明'}
Author: ${input.author || '不明'}
Original sentence: ${input.original_sentence || ''}
Memo: ${input.memo || ''}

辞書参照データ（Wiktionary）:
${dictContext}

以下のJSON形式で出力してください:
{
  "expression": "入力された表現",
  "meaning_jp": "日本語の意味（簡潔に）",
  "dict_definition": "Longman・Oxford・Collins など権威ある英英辞書の定義スタイルに基づいた解説。必ず日本語で書くこと。品詞・核心的意味・代表的な用法を含む。上の辞書参照データも参考にすること。",
  "dict_source": "定義の主な参照辞書名（例: Longman Dictionary of Contemporary English / Oxford Advanced Learner's）",
  "nuance_jp": "日本語でのニュアンス説明（2文以内で簡潔に）",
  "register": "レジスター（literary / formal / neutral / colloquial など）",
  "collocations": "コロケーション（カンマ区切り）",
  "example_sentences": "英語の例文（1〜2文）。複数ある場合は改行（\\n）で区切る。Original Sentenceを流用・改変せず、完全に新規の文を作ること",
  "genre": "ジャンル（novel / poetry / drama など）",
  "literary_usage": "文学的用法・創作メモ（日本語）",
  "synonyms": "類語をカンマ区切りで列挙。各語に日本語訳を括弧で添える。例: squint (眼を細める), flinch (ひるむ)",
  "tags": "tags in English only, comma-separated (e.g. emotion, nature, archaic)",
  "word_family": "同じ語根を持つ関連語を列挙。各語に品詞と日本語訳を添える。例: comprehend (動詞・理解する), comprehensive (形容詞・包括的な)。語族が特にない単語は空文字列にすること。",
  "ai_zipf_estimate": 3.0
}
注意: ai_zipf_estimate はこの表現の英語コーパスにおける Zipf頻度スコアの推定数値（1.0〜6.0）にしてください。`;

  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: 'gpt-4.1-mini',
      response_format: {type: 'json_object'},
      messages: [{role: 'user', content: prompt}],
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`OpenAI API error (${res.status}): ${errText}`);
  }
  const payload = (await res.json()) as {choices?: Array<{message?: {content?: string}}>};
  const parsed = JSON.parse((payload.choices?.[0]?.message?.content || '{}').trim()) as Record<string, unknown>;
  const importance = estimateImportance({
    register: String(parsed.register || ''),
    tags: String(parsed.tags || ''),
    ai_zipf_estimate: typeof parsed.ai_zipf_estimate === 'number' ? parsed.ai_zipf_estimate : 3.0,
  });

  return {
    ...parsed,
    expression: input.expression,
    importance,
    source: input.source,
    author: input.author,
    original_sentence: input.original_sentence,
    memo: input.memo,
    notes: input.memo,
  };
}

async function getEntryDetail(db: D1Database, id: number) {
  const row = await db.prepare('SELECT * FROM expressions WHERE id = ?').bind(id).first<ExpressionRow>();
  if (!row) return null;
  const occRes = await db
    .prepare('SELECT * FROM occurrences WHERE expression_id = ? ORDER BY created_at ASC, id ASC')
    .bind(id)
    .all<OccurrenceRow>();
  return {...row, occurrences: occRes.results || []};
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (request.method === 'OPTIONS') {
      return new Response(null, {status: 204, headers: corsHeaders(request, env)});
    }

    const url = new URL(request.url);
    const pathname = url.pathname;

    try {
      if (pathname === '/api/health' && request.method === 'GET') {
        return jsonResponse({status: 'ok', runtime: 'cloudflare-workers-d1'}, request, env);
      }

      if (pathname === '/api/filters' && request.method === 'GET') {
        const tagRows = await env.DB.prepare(
          "SELECT tags FROM expressions WHERE tags IS NOT NULL AND tags != ''",
        ).all<{tags: string}>();
        const tagCountsMap = new Map<string, number>();
        for (const r of tagRows.results || []) {
          for (const raw of r.tags.split(',')) {
            const t = raw.trim();
            if (t) tagCountsMap.set(t, (tagCountsMap.get(t) || 0) + 1);
          }
        }
        const tagCounts = Array.from(tagCountsMap.entries())
          .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
          .map(([name, count]) => ({name, count}));

        const srcRes = await env.DB.prepare(
          "SELECT source AS name, COUNT(*) AS count FROM occurrences WHERE source IS NOT NULL AND source != '' GROUP BY source ORDER BY count DESC, source ASC",
        ).all<{name: string; count: number}>();
        const authRes = await env.DB.prepare(
          "SELECT author AS name, COUNT(*) AS count FROM occurrences WHERE author IS NOT NULL AND author != '' GROUP BY author ORDER BY count DESC, author ASC",
        ).all<{name: string; count: number}>();
        const regRes = await env.DB.prepare(
          "SELECT COALESCE(NULLIF(TRIM(register), ''), 'unspecified') AS name, COUNT(*) AS count FROM expressions GROUP BY name ORDER BY count DESC",
        ).all<{name: string; count: number}>();
        const totals = await env.DB.prepare(
          'SELECT COUNT(*) AS totalEntries, AVG(importance) AS avgImportance FROM expressions',
        ).first<{totalEntries: number; avgImportance: number | null}>();
        const occTotal = await env.DB.prepare(
          'SELECT COUNT(*) AS totalOccurrences FROM occurrences',
        ).first<{totalOccurrences: number}>();

        const sourceCounts = srcRes.results || [];
        const authorCounts = authRes.results || [];
        return jsonResponse(
          {
            popularTags: tagCounts.slice(0, 12).map((t) => t.name),
            tagCounts,
            sources: sourceCounts.map((s) => s.name),
            sourceCounts,
            authors: authorCounts.map((a) => a.name),
            authorCounts,
            stats: {
              totalEntries: totals?.totalEntries || 0,
              totalOccurrences: occTotal?.totalOccurrences || 0,
              avgImportance: totals?.avgImportance ? Number(totals.avgImportance.toFixed(2)) : 0,
              registers: regRes.results || [],
            },
          },
          request,
          env,
        );
      }

      if (pathname === '/api/entries' && request.method === 'GET') {
        const q = (url.searchParams.get('q') || '').trim();
        const tag = (url.searchParams.get('tag') || '').trim();
        const source = (url.searchParams.get('source') || '').trim();
        const author = (url.searchParams.get('author') || '').trim();
        const sort = (url.searchParams.get('sort') || '').trim();

        const conditions: string[] = [];
        const params: Array<string | number> = [];

        if (q) {
          const like = `%${q}%`;
          conditions.push(`(
            LOWER(e.expression) LIKE LOWER(?)
            OR LOWER(COALESCE(e.meaning_jp, '')) LIKE LOWER(?)
            OR LOWER(COALESCE(e.nuance_jp, '')) LIKE LOWER(?)
            OR EXISTS (
              SELECT 1 FROM occurrences o
              WHERE o.expression_id = e.id
                AND (LOWER(COALESCE(o.source, '')) LIKE LOWER(?) OR LOWER(COALESCE(o.author, '')) LIKE LOWER(?))
            )
          )`);
          params.push(like, like, like, like, like);
        }
        if (tag) {
          conditions.push("LOWER(COALESCE(e.tags, '')) LIKE LOWER(?)");
          params.push(`%${tag}%`);
        }
        if (source) {
          conditions.push('EXISTS (SELECT 1 FROM occurrences o WHERE o.expression_id = e.id AND o.source = ?)');
          params.push(source);
        }
        if (author) {
          conditions.push('EXISTS (SELECT 1 FROM occurrences o WHERE o.expression_id = e.id AND o.author = ?)');
          params.push(author);
        }

        const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
        let orderClause = 'ORDER BY e.created_at DESC, e.id DESC';
        if (sort === 'importance_desc') orderClause = 'ORDER BY (e.importance IS NULL) ASC, e.importance DESC, e.id DESC';
        else if (sort === 'importance_asc') orderClause = 'ORDER BY (e.importance IS NULL) ASC, e.importance ASC, e.id DESC';
        else if (sort === 'alpha_asc') orderClause = 'ORDER BY LOWER(e.expression) ASC';
        else if (sort === 'occ_desc') orderClause = 'ORDER BY occ_count DESC, e.id DESC';

        const sql = `
          SELECT
            e.*,
            (SELECT GROUP_CONCAT(DISTINCT o_src.source) FROM occurrences o_src WHERE o_src.expression_id = e.id AND o_src.source IS NOT NULL AND o_src.source != '') AS all_sources,
            (SELECT GROUP_CONCAT(DISTINCT o_auth.author) FROM occurrences o_auth WHERE o_auth.expression_id = e.id AND o_auth.author IS NOT NULL AND o_auth.author != '') AS all_authors,
            (SELECT o2.original_sentence FROM occurrences o2 WHERE o2.expression_id = e.id AND o2.original_sentence IS NOT NULL AND o2.original_sentence != '' ORDER BY o2.created_at DESC, o2.id DESC LIMIT 1) AS latest_sentence,
            COUNT(o.id) AS occ_count
          FROM expressions e
          LEFT JOIN occurrences o ON o.expression_id = e.id
          ${whereClause}
          GROUP BY e.id
          ${orderClause}
        `;
        const res = await env.DB.prepare(sql).bind(...params).all();
        return jsonResponse({entries: res.results || []}, request, env);
      }

      if (pathname === '/api/entries' && request.method === 'POST') {
        const body = (await request.json()) as Record<string, unknown>;
        const expression = String(body.expression || '').trim();
        const source = String(body.source || '').trim();
        const author = String(body.author || '').trim();
        const original_sentence = String(body.original_sentence || '').trim();
        const memo = String(body.memo || '').trim();

        if (!expression) {
          return jsonResponse({error: 'Expression は必須です。'}, request, env, 400);
        }

        const existing = await env.DB.prepare(
          'SELECT id, expression FROM expressions WHERE LOWER(expression) = LOWER(?)',
        )
          .bind(expression)
          .first<{id: number; expression: string}>();

        if (existing) {
          await env.DB.prepare(
            'INSERT INTO occurrences (expression_id, original_sentence, source, author) VALUES (?, ?, ?, ?)',
          )
            .bind(existing.id, strOrNull(original_sentence), strOrNull(source), strOrNull(author))
            .run();
          const entry = await getEntryDetail(env.DB, existing.id);
          return jsonResponse(
            {
              merged: true,
              message: `「${existing.expression}」に新しい用例を追加しました`,
              entry,
            },
            request,
            env,
          );
        }

        const data = await generateWithOpenAI(env.OPENAI_API_KEY, {
          expression,
          source,
          author,
          original_sentence,
          memo,
        });

        const insertRes = await env.DB.prepare(`
          INSERT INTO expressions (
            expression, meaning_jp, nuance_jp, register, collocations,
            example_sentences, genre, literary_usage, importance, tags,
            memo, notes, dict_definition, dict_source, synonyms, word_family
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `)
          .bind(
            expression,
            strOrNull(data.meaning_jp),
            strOrNull(data.nuance_jp),
            strOrNull(data.register),
            strOrNull(data.collocations),
            strOrNull(data.example_sentences),
            strOrNull(data.genre),
            strOrNull(data.literary_usage),
            numOrNull(data.importance),
            strOrNull(data.tags),
            strOrNull(data.memo),
            strOrNull(data.notes),
            strOrNull(data.dict_definition),
            strOrNull(data.dict_source),
            strOrNull(data.synonyms),
            strOrNull(data.word_family),
          )
          .run();

        const exprId = Number(insertRes.meta.last_row_id);
        if (original_sentence || source || author) {
          await env.DB.prepare(
            'INSERT INTO occurrences (expression_id, original_sentence, source, author) VALUES (?, ?, ?, ?)',
          )
            .bind(exprId, strOrNull(original_sentence), strOrNull(source), strOrNull(author))
            .run();
        }
        const entry = await getEntryDetail(env.DB, exprId);
        return jsonResponse(
          {merged: false, message: `「${expression}」を追加しました`, entry},
          request,
          env,
          201,
        );
      }

      const entryMatch = pathname.match(/^\/api\/entries\/(\d+)$/);
      if (entryMatch) {
        const id = Number(entryMatch[1]);
        if (request.method === 'GET') {
          const entry = await getEntryDetail(env.DB, id);
          if (!entry) return jsonResponse({error: 'エントリが見つかりません。'}, request, env, 404);
          return jsonResponse({entry}, request, env);
        }
        if (request.method === 'PUT') {
          const body = (await request.json()) as Record<string, unknown>;
          const expression = String(body.expression || '').trim();
          if (!expression) return jsonResponse({error: 'Expression は必須です。'}, request, env, 400);
          await env.DB.prepare(`
            UPDATE expressions SET
              expression = ?, meaning_jp = ?, nuance_jp = ?, register = ?,
              collocations = ?, example_sentences = ?, genre = ?, literary_usage = ?,
              importance = ?, tags = ?, memo = ?, notes = ?,
              dict_definition = ?, dict_source = ?, synonyms = ?, word_family = ?
            WHERE id = ?
          `)
            .bind(
              expression,
              strOrNull(body.meaning_jp),
              strOrNull(body.nuance_jp),
              strOrNull(body.register),
              strOrNull(body.collocations),
              strOrNull(body.example_sentences),
              strOrNull(body.genre),
              strOrNull(body.literary_usage),
              numOrNull(body.importance),
              strOrNull(body.tags),
              strOrNull(body.memo),
              strOrNull(body.notes),
              strOrNull(body.dict_definition),
              strOrNull(body.dict_source),
              strOrNull(body.synonyms),
              strOrNull(body.word_family),
              id,
            )
            .run();
          return jsonResponse({entry: await getEntryDetail(env.DB, id)}, request, env);
        }
        if (request.method === 'DELETE') {
          await env.DB.prepare('DELETE FROM expressions WHERE id = ?').bind(id).run();
          return jsonResponse({ok: true}, request, env);
        }
      }

      const notesMatch = pathname.match(/^\/api\/entries\/(\d+)\/notes$/);
      if (notesMatch && request.method === 'PATCH') {
        const id = Number(notesMatch[1]);
        const body = (await request.json()) as {notes?: string};
        await env.DB.prepare('UPDATE expressions SET notes = ? WHERE id = ?')
          .bind(strOrNull(body.notes), id)
          .run();
        return jsonResponse({entry: await getEntryDetail(env.DB, id)}, request, env);
      }

      const addOccMatch = pathname.match(/^\/api\/entries\/(\d+)\/occurrences$/);
      if (addOccMatch && request.method === 'POST') {
        const id = Number(addOccMatch[1]);
        const body = (await request.json()) as Record<string, unknown>;
        await env.DB.prepare(
          'INSERT INTO occurrences (expression_id, original_sentence, source, author) VALUES (?, ?, ?, ?)',
        )
          .bind(id, strOrNull(body.original_sentence), strOrNull(body.source), strOrNull(body.author))
          .run();
        return jsonResponse({entry: await getEntryDetail(env.DB, id)}, request, env, 201);
      }

      const occMatch = pathname.match(/^\/api\/occurrences\/(\d+)$/);
      if (occMatch) {
        const occId = Number(occMatch[1]);
        const existing = await env.DB.prepare('SELECT expression_id FROM occurrences WHERE id = ?')
          .bind(occId)
          .first<{expression_id: number}>();
        if (!existing) return jsonResponse({error: '用例が見つかりません。'}, request, env, 404);

        if (request.method === 'PUT') {
          const body = (await request.json()) as Record<string, unknown>;
          await env.DB.prepare(
            'UPDATE occurrences SET original_sentence = ?, source = ?, author = ? WHERE id = ?',
          )
            .bind(strOrNull(body.original_sentence), strOrNull(body.source), strOrNull(body.author), occId)
            .run();
          return jsonResponse({entry: await getEntryDetail(env.DB, existing.expression_id)}, request, env);
        }
        if (request.method === 'DELETE') {
          await env.DB.prepare('DELETE FROM occurrences WHERE id = ?').bind(occId).run();
          return jsonResponse({entry: await getEntryDetail(env.DB, existing.expression_id)}, request, env);
        }
      }

      if (pathname === '/api/export' && request.method === 'GET') {
        const exprRes = await env.DB.prepare('SELECT * FROM expressions ORDER BY id ASC').all<ExpressionRow>();
        const occRes = await env.DB.prepare('SELECT * FROM occurrences ORDER BY id ASC').all<OccurrenceRow>();
        const occMap = new Map<number, OccurrenceRow[]>();
        for (const o of occRes.results || []) {
          const list = occMap.get(o.expression_id) || [];
          list.push(o);
          occMap.set(o.expression_id, list);
        }
        const entries = (exprRes.results || []).map((e) => ({
          ...e,
          occurrences: occMap.get(e.id) || [],
        }));
        return jsonResponse({version: 1, exported_at: new Date().toISOString(), entries}, request, env);
      }

      if (pathname === '/api/import' && request.method === 'POST') {
        const body = (await request.json()) as {entries?: Array<Record<string, unknown>>};
        const list = Array.isArray(body?.entries) ? body.entries : Array.isArray(body) ? (body as Array<Record<string, unknown>>) : null;
        if (!list) return jsonResponse({error: 'entries 配列が必要です。'}, request, env, 400);

        let inserted = 0;
        let merged = 0;
        for (const raw of list) {
          const expression = String(raw.expression || '').trim();
          if (!expression) continue;
          const occs = Array.isArray(raw.occurrences) ? (raw.occurrences as Array<Record<string, unknown>>) : [];
          const existing = await env.DB.prepare('SELECT id FROM expressions WHERE LOWER(expression) = LOWER(?)')
            .bind(expression)
            .first<{id: number}>();

          if (existing) {
            for (const o of occs) {
              if (o.original_sentence || o.source || o.author) {
                await env.DB.prepare(
                  'INSERT INTO occurrences (expression_id, original_sentence, source, author) VALUES (?, ?, ?, ?)',
                )
                  .bind(existing.id, strOrNull(o.original_sentence), strOrNull(o.source), strOrNull(o.author))
                  .run();
              }
            }
            merged += 1;
          } else {
            const ins = await env.DB.prepare(`
              INSERT INTO expressions (
                expression, meaning_jp, nuance_jp, register, collocations,
                example_sentences, genre, literary_usage, importance, tags,
                memo, notes, dict_definition, dict_source, synonyms, word_family
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            `)
              .bind(
                expression,
                strOrNull(raw.meaning_jp),
                strOrNull(raw.nuance_jp),
                strOrNull(raw.register),
                strOrNull(raw.collocations),
                strOrNull(raw.example_sentences),
                strOrNull(raw.genre),
                strOrNull(raw.literary_usage),
                numOrNull(raw.importance),
                strOrNull(raw.tags),
                strOrNull(raw.memo),
                strOrNull(raw.notes),
                strOrNull(raw.dict_definition),
                strOrNull(raw.dict_source),
                strOrNull(raw.synonyms),
                strOrNull(raw.word_family),
              )
              .run();
            const exprId = Number(ins.meta.last_row_id);
            for (const o of occs) {
              if (o.original_sentence || o.source || o.author) {
                await env.DB.prepare(
                  'INSERT INTO occurrences (expression_id, original_sentence, source, author) VALUES (?, ?, ?, ?)',
                )
                  .bind(exprId, strOrNull(o.original_sentence), strOrNull(o.source), strOrNull(o.author))
                  .run();
              }
            }
            inserted += 1;
          }
        }
        return jsonResponse({ok: true, inserted, merged}, request, env);
      }

      return jsonResponse({error: 'Not Found'}, request, env, 404);
    } catch (err) {
      return jsonResponse(
        {error: err instanceof Error ? err.message : String(err)},
        request,
        env,
        500,
      );
    }
  },
};
