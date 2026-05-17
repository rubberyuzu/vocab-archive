import sqlite3
from pathlib import Path

import os
_db_dir = os.environ.get("DB_DIR", str(Path(__file__).parent))
DB_PATH = Path(_db_dir) / "vocab.db"
Path(_db_dir).mkdir(parents=True, exist_ok=True)


def get_conn():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    return conn


def init_db():
    conn = get_conn()
    try:
        conn.execute("""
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
                created_at        TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        """)
        conn.execute("""
            CREATE TABLE IF NOT EXISTS occurrences (
                id                INTEGER PRIMARY KEY AUTOINCREMENT,
                expression_id     INTEGER NOT NULL,
                original_sentence TEXT,
                source            TEXT,
                author            TEXT,
                created_at        TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (expression_id) REFERENCES expressions(id) ON DELETE CASCADE
            )
        """)
        conn.commit()
    finally:
        conn.close()

    _migrate_v1_standalone()

    conn = get_conn()
    try:
        # v2: notes カラム追加
        cols = [r[1] for r in conn.execute("PRAGMA table_info(expressions)").fetchall()]
        if "notes" not in cols:
            conn.execute("ALTER TABLE expressions ADD COLUMN notes TEXT")
            conn.commit()
    finally:
        conn.close()

    # v3: 用例なしエントリに空レコードを補完
    with get_conn() as conn:
        conn.execute("""
            INSERT INTO occurrences (expression_id)
            SELECT id FROM expressions
            WHERE id NOT IN (SELECT DISTINCT expression_id FROM occurrences)
        """)


def _migrate_v1_standalone():
    """v1: source/author/original_sentence を expressions から occurrences へ移行"""
    conn = get_conn()
    try:
        cols = [r[1] for r in conn.execute("PRAGMA table_info(expressions)").fetchall()]
        if "source" not in cols:
            return

        rows = conn.execute(
            "SELECT id, source, author, original_sentence FROM expressions"
        ).fetchall()
        for row in rows:
            if row["source"] or row["author"] or row["original_sentence"]:
                conn.execute(
                    "INSERT INTO occurrences (expression_id, source, author, original_sentence)"
                    " VALUES (?, ?, ?, ?)",
                    (row["id"], row["source"], row["author"], row["original_sentence"])
                )
        conn.commit()

        conn.execute("ALTER TABLE expressions RENAME TO _expressions_v1")
        conn.execute("""
            CREATE TABLE expressions (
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
                created_at        TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        """)
        conn.execute("""
            INSERT INTO expressions
                (id, expression, meaning_jp, nuance_jp, register, collocations,
                 example_sentences, genre, literary_usage, importance, tags, memo, created_at)
            SELECT
                id, expression, meaning_jp, nuance_jp, register, collocations,
                example_sentences, genre, literary_usage, importance, tags, memo, created_at
            FROM _expressions_v1
        """)
        conn.execute("DROP TABLE _expressions_v1")
        conn.commit()
    finally:
        conn.close()


def _normalize(data: dict) -> dict:
    text_keys = [
        "expression", "meaning_jp", "nuance_jp", "register",
        "collocations", "example_sentences", "genre", "literary_usage",
        "tags", "memo", "original_sentence", "source", "author",
    ]
    result = dict(data)
    for k in text_keys:
        v = result.get(k)
        if isinstance(v, list):
            result[k] = " / ".join(str(i) for i in v)
        elif v is not None and not isinstance(v, str):
            result[k] = str(v)
    imp = result.get("importance")
    if imp is not None:
        try:
            result["importance"] = float(imp)
        except (ValueError, TypeError):
            result["importance"] = None
    return result


def insert(data: dict) -> int:
    data = _normalize(data)
    expr_keys = ["expression", "meaning_jp", "nuance_jp", "register",
                 "collocations", "example_sentences", "genre", "literary_usage",
                 "importance", "tags", "memo", "notes"]
    cols = ", ".join(expr_keys)
    placeholders = ", ".join(f":{k}" for k in expr_keys)
    with get_conn() as conn:
        cur = conn.execute(
            f"INSERT INTO expressions ({cols}) VALUES ({placeholders})",
            {k: data.get(k) for k in expr_keys},
        )
        expr_id = cur.lastrowid
        conn.execute(
            "INSERT INTO occurrences (expression_id, original_sentence, source, author)"
            " VALUES (?, ?, ?, ?)",
            (expr_id, data.get("original_sentence"), data.get("source"), data.get("author"))
        )
        return expr_id


def add_occurrence(expression_id: int, original_sentence: str, source: str, author: str):
    with get_conn() as conn:
        conn.execute(
            "INSERT INTO occurrences (expression_id, original_sentence, source, author)"
            " VALUES (?, ?, ?, ?)",
            (expression_id, original_sentence or None, source or None, author or None)
        )


def get_by_expression(expression: str):
    with get_conn() as conn:
        row = conn.execute(
            "SELECT * FROM expressions WHERE LOWER(expression) = LOWER(?)",
            (expression.strip(),)
        ).fetchone()
    return dict(row) if row else None


def get(entry_id: int):
    with get_conn() as conn:
        row = conn.execute(
            "SELECT * FROM expressions WHERE id = ?", (entry_id,)
        ).fetchone()
        if row is None:
            return None
        entry = dict(row)
        occs = conn.execute(
            "SELECT * FROM occurrences WHERE expression_id = ? ORDER BY created_at",
            (entry_id,)
        ).fetchall()
        entry["occurrences"] = [dict(o) for o in occs]
    return entry


def update_notes(entry_id: int, notes: str):
    with get_conn() as conn:
        conn.execute(
            "UPDATE expressions SET notes = ? WHERE id = ?",
            (notes or None, entry_id)
        )


def update(entry_id: int, data: dict):
    keys = ["expression", "meaning_jp", "nuance_jp", "register",
            "collocations", "example_sentences", "genre", "literary_usage",
            "importance", "tags", "memo", "notes"]
    data = _normalize(data)
    set_clause = ", ".join(f"{k} = :{k}" for k in keys)
    params = {k: data.get(k) for k in keys}
    params["id"] = entry_id
    with get_conn() as conn:
        conn.execute(f"UPDATE expressions SET {set_clause} WHERE id = :id", params)


def delete(entry_id: int):
    with get_conn() as conn:
        conn.execute("DELETE FROM occurrences WHERE expression_id = ?", (entry_id,))
        conn.execute("DELETE FROM expressions WHERE id = ?", (entry_id,))


def update_occurrence(occ_id: int, original_sentence: str, source: str, author: str):
    with get_conn() as conn:
        conn.execute(
            "UPDATE occurrences SET original_sentence=?, source=?, author=? WHERE id=?",
            (original_sentence or None, source or None, author or None, occ_id)
        )


def delete_occurrence(occ_id: int):
    with get_conn() as conn:
        row = conn.execute(
            "SELECT expression_id FROM occurrences WHERE id = ?", (occ_id,)
        ).fetchone()
        if row is None:
            return None
        expr_id = row["expression_id"]
        conn.execute("DELETE FROM occurrences WHERE id = ?", (occ_id,))
    return expr_id


def search_expressions(q="", tag="", source="", author="", sort=""):
    conditions = []
    params = {}

    if q:
        conditions.append("""
            (e.expression LIKE :q OR e.meaning_jp LIKE :q
             OR EXISTS (SELECT 1 FROM occurrences o
                        WHERE o.expression_id = e.id
                        AND (o.source LIKE :q OR o.author LIKE :q)))
        """)
        params["q"] = f"%{q}%"

    if tag:
        conditions.append("e.tags LIKE :tag")
        params["tag"] = f"%{tag.strip()}%"

    if source:
        conditions.append("""
            EXISTS (SELECT 1 FROM occurrences o
                    WHERE o.expression_id = e.id AND o.source = :source)
        """)
        params["source"] = source

    if author:
        conditions.append("""
            EXISTS (SELECT 1 FROM occurrences o
                    WHERE o.expression_id = e.id AND o.author = :author)
        """)
        params["author"] = author

    where = ("WHERE " + " AND ".join(conditions)) if conditions else ""

    order = "ORDER BY e.created_at DESC"
    if sort == "importance_desc":
        order = "ORDER BY e.importance DESC NULLS LAST"
    elif sort == "importance_asc":
        order = "ORDER BY e.importance ASC NULLS LAST"

    sql = f"""
        SELECT e.*,
            GROUP_CONCAT(DISTINCT
                CASE WHEN o.source IS NOT NULL AND o.source != ''
                THEN o.source END) as all_sources,
            GROUP_CONCAT(DISTINCT
                CASE WHEN o.author IS NOT NULL AND o.author != ''
                THEN o.author END) as all_authors,
            (SELECT o2.original_sentence FROM occurrences o2
             WHERE o2.expression_id = e.id
             ORDER BY o2.created_at DESC LIMIT 1) as latest_sentence,
            COUNT(o.id) as occ_count
        FROM expressions e
        LEFT JOIN occurrences o ON o.expression_id = e.id
        {where}
        GROUP BY e.id
        {order}
    """
    with get_conn() as conn:
        rows = conn.execute(sql, params).fetchall()
    return [dict(r) for r in rows]


def get_popular_tags(limit: int = 15):
    with get_conn() as conn:
        rows = conn.execute(
            "SELECT tags FROM expressions WHERE tags IS NOT NULL AND tags != ''"
        ).fetchall()
    tag_count = {}
    for row in rows:
        for t in row["tags"].split(","):
            t = t.strip()
            if t:
                tag_count[t] = tag_count.get(t, 0) + 1
    sorted_tags = sorted(tag_count.items(), key=lambda x: (-x[1], x[0]))
    return [t for t, _ in sorted_tags[:limit]]


def get_all_sources():
    with get_conn() as conn:
        rows = conn.execute(
            "SELECT DISTINCT source FROM occurrences"
            " WHERE source IS NOT NULL AND source != '' ORDER BY source"
        ).fetchall()
    return [r["source"] for r in rows]


def get_all_authors():
    with get_conn() as conn:
        rows = conn.execute(
            "SELECT DISTINCT author FROM occurrences"
            " WHERE author IS NOT NULL AND author != '' ORDER BY author"
        ).fetchall()
    return [r["author"] for r in rows]
