#!/usr/bin/env python3
"""
Export existing data from Render PostgreSQL (DATABASE_URL) to vocab-export.json.
Run locally with:
  DATABASE_URL="postgres://..." python3 scripts/export_from_render.py
"""
import json
import os
import sys
import psycopg2
import psycopg2.extras

def main():
    db_url = os.environ.get("DATABASE_URL")
    if not db_url:
        print("Error: DATABASE_URL environment variable is required.", file=sys.stderr)
        sys.exit(1)

    conn = psycopg2.connect(db_url)
    cur = conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor)

    cur.execute("SELECT * FROM expressions ORDER BY id ASC")
    expressions = [dict(r) for r in cur.fetchall()]

    cur.execute("SELECT * FROM occurrences ORDER BY id ASC")
    occurrences = [dict(r) for r in cur.fetchall()]

    occ_by_expr = {}
    for o in occurrences:
        occ_by_expr.setdefault(o["expression_id"], []).append({
            "original_sentence": o.get("original_sentence") or "",
            "source": o.get("source") or "",
            "author": o.get("author") or "",
            "created_at": o["created_at"].isoformat() if o.get("created_at") else None,
        })

    payload = []
    for e in expressions:
        item = dict(e)
        if item.get("created_at"):
            item["created_at"] = item["created_at"].isoformat()
        item["occurrences"] = occ_by_expr.get(e["id"], [])
        payload.append(item)

    out_path = "vocab-export.json"
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump({"version": 1, "entries": payload}, f, ensure_ascii=False, indent=2)

    print(f"Exported {len(payload)} entries to {out_path}")
    conn.close()

if __name__ == "__main__":
    main()
