import fs from 'node:fs';
import path from 'node:path';
import {DatabaseSync} from 'node:sqlite';

export interface OccurrenceRow {
  id: number;
  expression_id: number;
  original_sentence: string | null;
  source: string | null;
  author: string | null;
  created_at: string;
}

export interface ExpressionRow {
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

export interface ExpressionSummary extends ExpressionRow {
  all_sources: string | null;
  all_authors: string | null;
  latest_sentence: string | null;
  occ_count: number;
}

export interface ExpressionDetail extends ExpressionRow {
  occurrences: OccurrenceRow[];
}

export interface SearchParams {
  q?: string;
  tag?: string;
  source?: string;
  author?: string;
  sort?: string;
}

const dbPath = path.resolve(process.env.DB_PATH || './data/vocab.db');
fs.mkdirSync(path.dirname(dbPath), {recursive: true});

const db = new DatabaseSync(dbPath);
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

db.exec(`
  CREATE TABLE IF NOT EXISTS expressions (
    id                INTEGER PRIMARY KEY AUTOINCREMENT,
    expression        TEXT NOT NULL,
    meaning_jp        TEXT,
    nuance_jp         TEXT,
    register          TEXT,
    collocations      TEXT,
    example_sentences TEXT,
    genre             TEXT,
    literary_usage    TEXT,
    importance        REAL,
    tags              TEXT,
    memo              TEXT,
    notes             TEXT,
    dict_definition   TEXT,
    dict_source       TEXT,
    synonyms          TEXT,
    word_family       TEXT,
    created_at        TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS occurrences (
    id                INTEGER PRIMARY KEY AUTOINCREMENT,
    expression_id     INTEGER NOT NULL REFERENCES expressions(id) ON DELETE CASCADE,
    original_sentence TEXT,
    source            TEXT,
    author            TEXT,
    created_at        TEXT DEFAULT (datetime('now'))
  );
`);

function seedInitialEntriesIfEmpty(): void {
  const countRow = db.prepare('SELECT COUNT(*) AS count FROM expressions').get() as {count: number};
  if (countRow.count > 0) return;

  const starterEntries = [
    {
      expression: 'wince',
      meaning_jp: '（痛み・恥ずかしさ・不快な記憶などで）思わず顔をしかめる、たじろぐ',
      nuance_jp:
        '物理的な痛みだけでなく、気まずさや過去の苦い記憶に触れたときに一瞬体がすくむような微細な反応を表す。声を出さずに表情や肩の動きに滲む抑えた反応に好まれる。',
      register: 'neutral / literary',
      collocations: 'wince at the memory, wince in pain, make someone wince, inwardly wince',
      example_sentences:
        'She winced slightly when his name was mentioned across the quiet dining table.\nEven years later, the memory of that evening made him wince.',
      genre: 'novel',
      literary_usage:
        '一人称の語りや内省的な場面で、登場人物が感情を言葉にせず身体の微細な反応だけで動揺を示す描写に効果的。',
      importance: 0.7,
      tags: 'emotion, body, memory, subtle',
      memo: '物理的痛みと心理的なひるみの両方で使える動詞',
      notes: '',
      dict_definition:
        '（動詞）突然の痛みや当惑、不快感によって思わず顔をしかめたり体をわずかに引いたりすること。比喩的に、つらい記憶や厳しい言葉に対する心理的なひるみを表す。',
      dict_source: "Oxford Advanced Learner's / Longman Dictionary of Contemporary English",
      synonyms: 'flinch (ひるむ), recoil (後退りする), grimace (しかめ面をする), shrink (縮こまる)',
      word_family: 'wince (動詞・名詞：たじろぐ、しかめ面), wincing (形容詞：顔をしかめた)',
      occurrences: [
        {
          original_sentence: 'He winced at the memory, turning his gaze toward the rain-streaked window.',
          source: 'Never Let Me Go',
          author: 'Kazuo Ishiguro',
        },
      ],
    },
    {
      expression: 'ephemeral',
      meaning_jp: 'つかの間の、はかない、その日限りの',
      nuance_jp:
        '単に「短い」のではなく、美しさや価値を帯びたものがすぐ消え去ってしまうことへの静かな哀惜を含意することが多い。',
      register: 'literary / formal',
      collocations: 'ephemeral beauty, ephemeral nature, ephemeral fame, ephemeral moment',
      example_sentences:
        'The morning mist lent an ephemeral grace to the brick houses along the canal.\nYouth, she thought, was an ephemeral truce before time claimed its due.',
      genre: 'novel / poetry',
      literary_usage:
        '季節の移ろいや記憶の儚さを主題とする散文・詩で、光・霧・花・若さなどのモチーフと結びつけて用いられる。',
      importance: 0.8,
      tags: 'time, beauty, mortality, literary',
      memo: 'ギリシャ語由来の「一日限りの」が語源',
      notes: '',
      dict_definition:
        '（形容詞）非常に短い時間しか続かないこと。一過性で、まもなく消え去る性質を持つこと。',
      dict_source: "Oxford Advanced Learner's Dictionary",
      synonyms: 'fleeting (つかの間の), transient (一時的な), evanescent (消えゆく), momentary (瞬時の)',
      word_family: 'ephemerally (副詞・つかの間に), ephemerality (名詞・儚さ), ephemera (名詞・その日限りの印刷物)',
      occurrences: [
        {
          original_sentence: 'An ephemeral gleam of sunlight touched the silver tray and vanished.',
          source: 'Mrs Dalloway',
          author: 'Virginia Woolf',
        },
      ],
    },
    {
      expression: 'forage',
      meaning_jp: '（食料・物資などを）あちこち探しまわる、調達する',
      nuance_jp:
        '整った環境で選ぶのではなく、限られた資源や荒廃した場所の中から生きるために必死にかき集める語感がある。比喩的に記憶や引き出しの中を手探りで探る場面にも使われる。',
      register: 'neutral / literary',
      collocations: 'forage for food, forage through drawers, forage in the woods, foraging party',
      example_sentences:
        'They spent the gray afternoon foraging for dry twigs beneath the pines.\nHe foraged through his coat pockets for a stray match.',
      genre: 'novel',
      literary_usage:
        'サバイバルや喪失後の世界を描く作品では生活の切迫感を出し、日常描写では「ごそごそ探す」身体的な実感を添える。',
      importance: 0.6,
      tags: 'survival, nature, action',
      memo: '',
      notes: '',
      dict_definition:
        '（動詞）野生の食料や必要な物資を求めて広い範囲を探し回ること。転じて、袋や棚などをかき分けて何かを見つけ出すこと。',
      dict_source: 'Longman Dictionary of Contemporary English',
      synonyms: 'scavenge (あさる), rummage (かき回して探す), glean (拾い集める), scrounge (せびり集める)',
      word_family: 'forage (動詞・名詞：食料探し、まぐさ), forager (名詞・採集者)',
      occurrences: [
        {
          original_sentence: 'By dusk they were foraging along the cold creek bed for anything left behind.',
          source: 'The Road',
          author: 'Cormac McCarthy',
        },
      ],
    },
  ];

  const insertExpr = db.prepare(`
    INSERT INTO expressions (
      expression, meaning_jp, nuance_jp, register, collocations,
      example_sentences, genre, literary_usage, importance, tags,
      memo, notes, dict_definition, dict_source, synonyms, word_family
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const insertOcc = db.prepare(`
    INSERT INTO occurrences (expression_id, original_sentence, source, author)
    VALUES (?, ?, ?, ?)
  `);

  for (const item of starterEntries) {
    const res = insertExpr.run(
      item.expression,
      item.meaning_jp,
      item.nuance_jp,
      item.register,
      item.collocations,
      item.example_sentences,
      item.genre,
      item.literary_usage,
      item.importance,
      item.tags,
      item.memo,
      item.notes,
      item.dict_definition,
      item.dict_source,
      item.synonyms,
      item.word_family,
    );
    const exprId = Number(res.lastInsertRowid);
    for (const occ of item.occurrences) {
      insertOcc.run(exprId, occ.original_sentence, occ.source, occ.author);
    }
  }
}

seedInitialEntriesIfEmpty();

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

export function getByExpression(expression: string): ExpressionDetail | null {
  const row = db
    .prepare('SELECT * FROM expressions WHERE LOWER(expression) = LOWER(?)')
    .get(expression.trim()) as ExpressionRow | undefined;
  if (!row) return null;
  const occurrences = db
    .prepare('SELECT * FROM occurrences WHERE expression_id = ? ORDER BY created_at ASC, id ASC')
    .all(row.id) as unknown as OccurrenceRow[];
  return {...row, occurrences};
}

export function getEntry(id: number): ExpressionDetail | null {
  const row = db.prepare('SELECT * FROM expressions WHERE id = ?').get(id) as ExpressionRow | undefined;
  if (!row) return null;
  const occurrences = db
    .prepare('SELECT * FROM occurrences WHERE expression_id = ? ORDER BY created_at ASC, id ASC')
    .all(id) as unknown as OccurrenceRow[];
  return {...row, occurrences};
}

export function insertEntry(data: Record<string, unknown>): number {
  const res = db
    .prepare(`
      INSERT INTO expressions (
        expression, meaning_jp, nuance_jp, register, collocations,
        example_sentences, genre, literary_usage, importance, tags,
        memo, notes, dict_definition, dict_source, synonyms, word_family
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)
    .run(
      String(data.expression || '').trim(),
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
    );
  const exprId = Number(res.lastInsertRowid);
  const orig = strOrNull(data.original_sentence);
  const src = strOrNull(data.source);
  const auth = strOrNull(data.author);
  if (orig || src || auth) {
    db.prepare(
      'INSERT INTO occurrences (expression_id, original_sentence, source, author) VALUES (?, ?, ?, ?)',
    ).run(exprId, orig, src, auth);
  }
  return exprId;
}

export function updateEntry(id: number, data: Record<string, unknown>): void {
  db.prepare(`
    UPDATE expressions SET
      expression = ?,
      meaning_jp = ?,
      nuance_jp = ?,
      register = ?,
      collocations = ?,
      example_sentences = ?,
      genre = ?,
      literary_usage = ?,
      importance = ?,
      tags = ?,
      memo = ?,
      notes = ?,
      dict_definition = ?,
      dict_source = ?,
      synonyms = ?,
      word_family = ?
    WHERE id = ?
  `).run(
    String(data.expression || '').trim(),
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
    id,
  );
}

export function updateNotes(id: number, notes: string): void {
  db.prepare('UPDATE expressions SET notes = ? WHERE id = ?').run(strOrNull(notes), id);
}

export function deleteEntry(id: number): void {
  db.prepare('DELETE FROM expressions WHERE id = ?').run(id);
}

export function addOccurrence(
  expressionId: number,
  originalSentence: string,
  source: string,
  author: string,
): number {
  const res = db
    .prepare(
      'INSERT INTO occurrences (expression_id, original_sentence, source, author) VALUES (?, ?, ?, ?)',
    )
    .run(expressionId, strOrNull(originalSentence), strOrNull(source), strOrNull(author));
  return Number(res.lastInsertRowid);
}

export function updateOccurrence(
  occId: number,
  originalSentence: string,
  source: string,
  author: string,
): number | null {
  const existing = db.prepare('SELECT expression_id FROM occurrences WHERE id = ?').get(occId) as
    | {expression_id: number}
    | undefined;
  if (!existing) return null;
  db.prepare('UPDATE occurrences SET original_sentence = ?, source = ?, author = ? WHERE id = ?').run(
    strOrNull(originalSentence),
    strOrNull(source),
    strOrNull(author),
    occId,
  );
  return existing.expression_id;
}

export function deleteOccurrence(occId: number): number | null {
  const existing = db.prepare('SELECT expression_id FROM occurrences WHERE id = ?').get(occId) as
    | {expression_id: number}
    | undefined;
  if (!existing) return null;
  db.prepare('DELETE FROM occurrences WHERE id = ?').run(occId);
  return existing.expression_id;
}

export function searchExpressions(params: SearchParams = {}): ExpressionSummary[] {
  const conditions: string[] = [];
  const bindParams: Array<string | number> = [];

  const q = (params.q || '').trim();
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
    bindParams.push(like, like, like, like, like);
  }

  const tag = (params.tag || '').trim();
  if (tag) {
    conditions.push(`LOWER(COALESCE(e.tags, '')) LIKE LOWER(?)`);
    bindParams.push(`%${tag}%`);
  }

  const source = (params.source || '').trim();
  if (source) {
    conditions.push(`
      EXISTS (SELECT 1 FROM occurrences o WHERE o.expression_id = e.id AND o.source = ?)
    `);
    bindParams.push(source);
  }

  const author = (params.author || '').trim();
  if (author) {
    conditions.push(`
      EXISTS (SELECT 1 FROM occurrences o WHERE o.expression_id = e.id AND o.author = ?)
    `);
    bindParams.push(author);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  let orderClause = 'ORDER BY e.created_at DESC, e.id DESC';
  if (params.sort === 'importance_desc') {
    orderClause = 'ORDER BY (e.importance IS NULL) ASC, e.importance DESC, e.id DESC';
  } else if (params.sort === 'importance_asc') {
    orderClause = 'ORDER BY (e.importance IS NULL) ASC, e.importance ASC, e.id DESC';
  } else if (params.sort === 'alpha_asc') {
    orderClause = 'ORDER BY LOWER(e.expression) ASC';
  } else if (params.sort === 'occ_desc') {
    orderClause = 'ORDER BY occ_count DESC, e.id DESC';
  }

  const sql = `
    SELECT
      e.*,
      (
        SELECT GROUP_CONCAT(DISTINCT o_src.source)
        FROM occurrences o_src
        WHERE o_src.expression_id = e.id AND o_src.source IS NOT NULL AND o_src.source != ''
      ) AS all_sources,
      (
        SELECT GROUP_CONCAT(DISTINCT o_auth.author)
        FROM occurrences o_auth
        WHERE o_auth.expression_id = e.id AND o_auth.author IS NOT NULL AND o_auth.author != ''
      ) AS all_authors,
      (
        SELECT o2.original_sentence
        FROM occurrences o2
        WHERE o2.expression_id = e.id AND o2.original_sentence IS NOT NULL AND o2.original_sentence != ''
        ORDER BY o2.created_at DESC, o2.id DESC
        LIMIT 1
      ) AS latest_sentence,
      COUNT(o.id) AS occ_count
    FROM expressions e
    LEFT JOIN occurrences o ON o.expression_id = e.id
    ${whereClause}
    GROUP BY e.id
    ${orderClause}
  `;

  return db.prepare(sql).all(...bindParams) as unknown as ExpressionSummary[];
}

export function getFiltersAndStats() {
  const tagRows = db
    .prepare("SELECT tags FROM expressions WHERE tags IS NOT NULL AND tags != ''")
    .all() as Array<{tags: string}>;

  const tagCounts = new Map<string, number>();
  for (const row of tagRows) {
    for (const raw of row.tags.split(',')) {
      const t = raw.trim();
      if (t) tagCounts.set(t, (tagCounts.get(t) || 0) + 1);
    }
  }
  const popularTags = Array.from(tagCounts.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([name, count]) => ({name, count}));

  const sources = (
    db
      .prepare(
        "SELECT source, COUNT(*) AS count FROM occurrences WHERE source IS NOT NULL AND source != '' GROUP BY source ORDER BY count DESC, source ASC",
      )
      .all() as Array<{source: string; count: number}>
  ).map((r) => ({name: r.source, count: r.count}));

  const authors = (
    db
      .prepare(
        "SELECT author, COUNT(*) AS count FROM occurrences WHERE author IS NOT NULL AND author != '' GROUP BY author ORDER BY count DESC, author ASC",
      )
      .all() as Array<{author: string; count: number}>
  ).map((r) => ({name: r.author, count: r.count}));

  const totals = db
    .prepare(
      'SELECT COUNT(*) AS totalEntries, AVG(importance) AS avgImportance FROM expressions',
    )
    .get() as {totalEntries: number; avgImportance: number | null};

  const occTotal = db.prepare('SELECT COUNT(*) AS totalOccurrences FROM occurrences').get() as {
    totalOccurrences: number;
  };

  const registers = db
    .prepare(
      "SELECT COALESCE(NULLIF(TRIM(register), ''), 'unspecified') AS name, COUNT(*) AS count FROM expressions GROUP BY name ORDER BY count DESC",
    )
    .all() as Array<{name: string; count: number}>;

  return {
    popularTags: popularTags.slice(0, 12).map((t) => t.name),
    tagCounts: popularTags,
    sources: sources.map((s) => s.name),
    sourceCounts: sources,
    authors: authors.map((a) => a.name),
    authorCounts: authors,
    stats: {
      totalEntries: totals.totalEntries,
      totalOccurrences: occTotal.totalOccurrences,
      avgImportance: totals.avgImportance ? Number(totals.avgImportance.toFixed(2)) : 0,
      registers,
    },
  };
}

export function exportAllEntries(): ExpressionDetail[] {
  const rows = db.prepare('SELECT * FROM expressions ORDER BY id ASC').all() as unknown as ExpressionRow[];
  const occStmt = db.prepare(
    'SELECT * FROM occurrences WHERE expression_id = ? ORDER BY created_at ASC, id ASC',
  );
  return rows.map((r) => ({
    ...r,
    occurrences: occStmt.all(r.id) as unknown as OccurrenceRow[],
  }));
}

export function importEntries(entries: Array<Record<string, unknown>>): {
  inserted: number;
  merged: number;
} {
  let inserted = 0;
  let merged = 0;

  for (const raw of entries) {
    const expression = String(raw.expression || '').trim();
    if (!expression) continue;

    const occs = Array.isArray(raw.occurrences)
      ? (raw.occurrences as Array<Record<string, unknown>>)
      : [];

    const existing = getByExpression(expression);
    if (existing) {
      let addedAny = false;
      for (const occ of occs) {
        const osent = strOrNull(occ.original_sentence);
        const src = strOrNull(occ.source);
        const auth = strOrNull(occ.author);
        if (!osent && !src && !auth) continue;
        const alreadyExists = existing.occurrences.some(
          (eOcc) =>
            (eOcc.original_sentence || null) === osent &&
            (eOcc.source || null) === src &&
            (eOcc.author || null) === auth,
        );
        if (!alreadyExists) {
          addOccurrence(existing.id, osent || '', src || '', auth || '');
          addedAny = true;
        }
      }
      if (addedAny) merged += 1;
    } else {
      const exprId = insertEntry({
        ...raw,
        original_sentence: null,
        source: null,
        author: null,
      });
      if (occs.length > 0) {
        for (const occ of occs) {
          const osent = strOrNull(occ.original_sentence);
          const src = strOrNull(occ.source);
          const auth = strOrNull(occ.author);
          if (osent || src || auth) {
            addOccurrence(exprId, osent || '', src || '', auth || '');
          }
        }
      } else if (raw.original_sentence || raw.source || raw.author) {
        addOccurrence(
          exprId,
          String(raw.original_sentence || ''),
          String(raw.source || ''),
          String(raw.author || ''),
        );
      }
      inserted += 1;
    }
  }

  return {inserted, merged};
}
