import os
import psycopg2
import psycopg2.extras
from contextlib import contextmanager


@contextmanager
def get_conn():
    conn = psycopg2.connect(os.environ["DATABASE_URL"])
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def _cur(conn):
    return conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor)


def init_db():
    with get_conn() as conn:
        cur = _cur(conn)
        cur.execute("""
            CREATE TABLE IF NOT EXISTS expressions (
                id                SERIAL PRIMARY KEY,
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
                created_at        TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        """)
        cur.execute("""
            CREATE TABLE IF NOT EXISTS occurrences (
                id                SERIAL PRIMARY KEY,
                expression_id     INTEGER NOT NULL REFERENCES expressions(id) ON DELETE CASCADE,
                original_sentence TEXT,
                source            TEXT,
                author            TEXT,
                created_at        TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        """)
        # 既存DBへの追加カラム対応
        cur.execute(
            "SELECT column_name FROM information_schema.columns WHERE table_name = 'expressions'"
        )
        existing = {row["column_name"] for row in cur.fetchall()}
        for col in ["notes", "dict_definition", "dict_source", "synonyms", "word_family"]:
            if col not in existing:
                cur.execute(f"ALTER TABLE expressions ADD COLUMN {col} TEXT")


def _normalize(data: dict) -> dict:
    text_keys = [
        "expression", "meaning_jp", "nuance_jp", "register",
        "collocations", "example_sentences", "genre", "literary_usage",
        "tags", "memo", "original_sentence", "source", "author",
        "dict_definition", "dict_source", "synonyms", "word_family",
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
                 "importance", "tags", "memo", "notes",
                 "dict_definition", "dict_source", "synonyms", "word_family"]
    cols = ", ".join(expr_keys)
    placeholders = ", ".join(f"%({k})s" for k in expr_keys)
    with get_conn() as conn:
        cur = _cur(conn)
        cur.execute(
            f"INSERT INTO expressions ({cols}) VALUES ({placeholders}) RETURNING id",
            {k: data.get(k) for k in expr_keys},
        )
        expr_id = cur.fetchone()["id"]
        cur.execute(
            "INSERT INTO occurrences (expression_id, original_sentence, source, author)"
            " VALUES (%s, %s, %s, %s)",
            (expr_id, data.get("original_sentence"), data.get("source"), data.get("author")),
        )
        return expr_id


def add_occurrence(expression_id: int, original_sentence: str, source: str, author: str):
    with get_conn() as conn:
        cur = _cur(conn)
        cur.execute(
            "INSERT INTO occurrences (expression_id, original_sentence, source, author)"
            " VALUES (%s, %s, %s, %s)",
            (expression_id, original_sentence or None, source or None, author or None),
        )


def get_by_expression(expression: str):
    with get_conn() as conn:
        cur = _cur(conn)
        cur.execute(
            "SELECT * FROM expressions WHERE LOWER(expression) = LOWER(%s)",
            (expression.strip(),),
        )
        row = cur.fetchone()
    return dict(row) if row else None


def get(entry_id: int):
    with get_conn() as conn:
        cur = _cur(conn)
        cur.execute("SELECT * FROM expressions WHERE id = %s", (entry_id,))
        row = cur.fetchone()
        if row is None:
            return None
        entry = dict(row)
        cur.execute(
            "SELECT * FROM occurrences WHERE expression_id = %s ORDER BY created_at",
            (entry_id,),
        )
        entry["occurrences"] = [dict(o) for o in cur.fetchall()]
    return entry


def update_notes(entry_id: int, notes: str):
    with get_conn() as conn:
        cur = _cur(conn)
        cur.execute(
            "UPDATE expressions SET notes = %s WHERE id = %s",
            (notes or None, entry_id),
        )


def update(entry_id: int, data: dict):
    keys = ["expression", "meaning_jp", "nuance_jp", "register",
            "collocations", "example_sentences", "genre", "literary_usage",
            "importance", "tags", "memo", "notes",
            "dict_definition", "dict_source", "synonyms"]
    data = _normalize(data)
    set_clause = ", ".join(f"{k} = %({k})s" for k in keys)
    params = {k: data.get(k) for k in keys}
    params["id"] = entry_id
    with get_conn() as conn:
        cur = _cur(conn)
        cur.execute(f"UPDATE expressions SET {set_clause} WHERE id = %(id)s", params)


def delete(entry_id: int):
    with get_conn() as conn:
        cur = _cur(conn)
        cur.execute("DELETE FROM expressions WHERE id = %s", (entry_id,))


def update_occurrence(occ_id: int, original_sentence: str, source: str, author: str):
    with get_conn() as conn:
        cur = _cur(conn)
        cur.execute(
            "UPDATE occurrences SET original_sentence=%s, source=%s, author=%s WHERE id=%s",
            (original_sentence or None, source or None, author or None, occ_id),
        )


def delete_occurrence(occ_id: int):
    with get_conn() as conn:
        cur = _cur(conn)
        cur.execute("SELECT expression_id FROM occurrences WHERE id = %s", (occ_id,))
        row = cur.fetchone()
        if row is None:
            return None
        expr_id = row["expression_id"]
        cur.execute("DELETE FROM occurrences WHERE id = %s", (occ_id,))
    return expr_id


def search_expressions(q="", tag="", source="", author="", sort=""):
    conditions = []
    params = {}

    if q:
        conditions.append("""
            (e.expression ILIKE %(q)s OR e.meaning_jp ILIKE %(q)s
             OR EXISTS (SELECT 1 FROM occurrences o
                        WHERE o.expression_id = e.id
                        AND (o.source ILIKE %(q)s OR o.author ILIKE %(q)s)))
        """)
        params["q"] = f"%{q}%"

    if tag:
        conditions.append("e.tags ILIKE %(tag)s")
        params["tag"] = f"%{tag.strip()}%"

    if source:
        conditions.append("""
            EXISTS (SELECT 1 FROM occurrences o
                    WHERE o.expression_id = e.id AND o.source = %(source)s)
        """)
        params["source"] = source

    if author:
        conditions.append("""
            EXISTS (SELECT 1 FROM occurrences o
                    WHERE o.expression_id = e.id AND o.author = %(author)s)
        """)
        params["author"] = author

    where = ("WHERE " + " AND ".join(conditions)) if conditions else ""

    order = "ORDER BY e.created_at DESC"
    if sort == "importance_desc":
        order = "ORDER BY e.importance DESC NULLS LAST"
    elif sort == "importance_asc":
        order = "ORDER BY e.importance ASC NULLS LAST"
    elif sort == "alpha_asc":
        order = "ORDER BY LOWER(e.expression) ASC"
    elif sort == "occ_desc":
        order = "ORDER BY COUNT(o.id) DESC"

    sql = f"""
        SELECT e.*,
            STRING_AGG(DISTINCT
                CASE WHEN o.source IS NOT NULL AND o.source != ''
                THEN o.source END, ',') AS all_sources,
            STRING_AGG(DISTINCT
                CASE WHEN o.author IS NOT NULL AND o.author != ''
                THEN o.author END, ',') AS all_authors,
            (SELECT o2.original_sentence FROM occurrences o2
             WHERE o2.expression_id = e.id
             ORDER BY o2.created_at DESC LIMIT 1) AS latest_sentence,
            COUNT(o.id) AS occ_count
        FROM expressions e
        LEFT JOIN occurrences o ON o.expression_id = e.id
        {where}
        GROUP BY e.id
        {order}
    """
    with get_conn() as conn:
        cur = _cur(conn)
        cur.execute(sql, params)
        rows = cur.fetchall()
    return [dict(r) for r in rows]


def get_popular_tags(limit: int = 15):
    with get_conn() as conn:
        cur = _cur(conn)
        cur.execute(
            "SELECT tags FROM expressions WHERE tags IS NOT NULL AND tags != ''"
        )
        rows = cur.fetchall()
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
        cur = _cur(conn)
        cur.execute(
            "SELECT DISTINCT source FROM occurrences"
            " WHERE source IS NOT NULL AND source != '' ORDER BY source"
        )
        rows = cur.fetchall()
    return [r["source"] for r in rows]


def get_all_authors():
    with get_conn() as conn:
        cur = _cur(conn)
        cur.execute(
            "SELECT DISTINCT author FROM occurrences"
            " WHERE author IS NOT NULL AND author != '' ORDER BY author"
        )
        rows = cur.fetchall()
    return [r["author"] for r in rows]
