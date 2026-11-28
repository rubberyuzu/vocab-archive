PRAGMA foreign_keys = ON;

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

CREATE INDEX IF NOT EXISTS idx_expressions_lower ON expressions(LOWER(expression));
CREATE INDEX IF NOT EXISTS idx_occurrences_expr_id ON occurrences(expression_id);
