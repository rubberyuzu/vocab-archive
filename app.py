from dotenv import load_dotenv
load_dotenv()

import re
from flask import Flask, render_template, request, redirect, url_for, flash
from markupsafe import Markup
import db
import ai

app = Flask(__name__)
app.secret_key = "vocab-archive-secret"

db.init_db()


@app.template_filter("highlight")
def highlight_filter(text, expression):
    if not text or not expression:
        return Markup(text or "")
    escaped = Markup.escape(text)
    # For words ending in 'e' (forage→foraging, wince→winced), strip 'e' to get stem
    stem = expression[:-1] if expression.endswith('e') and len(expression) >= 5 else expression
    pattern = re.compile(r"(\b" + re.escape(stem) + r"\w*)", re.IGNORECASE)
    return Markup(pattern.sub(r'<mark class="expr-mark">\1</mark>', str(escaped)))


@app.template_filter("snippet")
def snippet_filter(text, expression, max_len=90):
    if not text:
        return ""
    if len(text) <= max_len:
        return text
    if not expression:
        return text[:max_len] + "…"
    idx = text.lower().find(expression.lower())
    if idx == -1:
        return text[:max_len] + "…"
    start = max(0, idx - 30)
    end = min(len(text), idx + len(expression) + 60)
    result = text[start:end]
    if start > 0:
        result = "…" + result
    if end < len(text):
        result += "…"
    return result


def _save_new_entry():
    expression = request.form.get("expression", "").strip()
    if not expression:
        flash("Expression is required.")
        return False
    source = request.form.get("source", "").strip()
    author = request.form.get("author", "").strip()
    original_sentence = request.form.get("original_sentence", "").strip()
    memo = request.form.get("memo", "").strip()

    existing = db.get_by_expression(expression)
    if existing:
        db.add_occurrence(existing["id"], original_sentence, source, author)
        flash(f"✓ 「{expression}」に新しい用例を追加しました")
        return True

    try:
        data = ai.generate(
            expression=expression,
            source=source,
            author=author,
            original_sentence=original_sentence,
            memo=memo,
        )
    except Exception as e:
        flash(f"AI生成に失敗しました: {e}")
        return False
    data["memo"] = memo
    data["notes"] = memo
    data["source"] = source
    data["author"] = author
    data["original_sentence"] = original_sentence
    db.insert(data)
    flash(f"✓ 「{expression}」を追加しました")
    return True


@app.route("/", methods=["GET", "POST"])
def list_view():
    if request.method == "POST":
        _save_new_entry()
        return redirect(url_for("list_view"))

    q = request.args.get("q", "")
    tag = request.args.get("tag", "")
    source = request.args.get("source", "")
    author = request.args.get("author", "")
    sort = request.args.get("sort", "")
    entries = db.search_expressions(q=q, tag=tag, source=source, author=author, sort=sort)
    popular_tags = db.get_popular_tags(limit=10)
    all_sources = db.get_all_sources()
    all_authors = db.get_all_authors()
    return render_template(
        "list.html",
        entries=entries,
        popular_tags=popular_tags,
        all_sources=all_sources,
        all_authors=all_authors,
        q=q, tag=tag, source=source, author=author, sort=sort,
    )


@app.route("/new")
def new_view():
    return redirect(url_for("list_view"))


@app.route("/entry/<int:entry_id>")
def detail_view(entry_id):
    entry = db.get(entry_id)
    if entry is None:
        flash("エントリが見つかりません。")
        return redirect(url_for("list_view"))
    tags = [t.strip() for t in (entry.get("tags") or "").split(",") if t.strip()]
    return render_template("detail.html", entry=entry, tags=tags)


@app.route("/entry/<int:entry_id>/edit", methods=["GET", "POST"])
def edit_view(entry_id):
    entry = db.get(entry_id)
    if entry is None:
        flash("エントリが見つかりません。")
        return redirect(url_for("list_view"))
    if request.method == "POST":
        data = {
            "expression": request.form.get("expression", "").strip(),
            "meaning_jp": request.form.get("meaning_jp", "").strip(),
            "nuance_jp": request.form.get("nuance_jp", "").strip(),
            "register": request.form.get("register", "").strip(),
            "collocations": request.form.get("collocations", "").strip(),
            "example_sentences": request.form.get("example_sentences", "").strip(),
            "genre": request.form.get("genre", "").strip(),
            "literary_usage": request.form.get("literary_usage", "").strip(),
            "importance": request.form.get("importance", "").strip() or None,
            "tags": request.form.get("tags", "").strip(),
            "memo": request.form.get("memo", "").strip(),
            "notes": request.form.get("notes", "").strip(),
        }
        try:
            if data["importance"] is not None:
                data["importance"] = float(data["importance"])
        except ValueError:
            data["importance"] = None
        db.update(entry_id, data)
        return redirect(url_for("detail_view", entry_id=entry_id))
    return render_template("edit.html", entry=entry)


@app.route("/entry/<int:entry_id>/delete", methods=["POST"])
def delete_view(entry_id):
    db.delete(entry_id)
    return redirect(url_for("list_view"))


@app.route("/entry/<int:entry_id>/notes", methods=["POST"])
def update_notes_view(entry_id):
    notes = request.form.get("notes", "").strip()
    db.update_notes(entry_id, notes)
    return redirect(url_for("detail_view", entry_id=entry_id))


@app.route("/occurrence/<int:occ_id>/edit", methods=["POST"])
def edit_occurrence_view(occ_id):
    entry_id = request.form.get("entry_id", type=int)
    db.update_occurrence(
        occ_id,
        request.form.get("original_sentence", "").strip(),
        request.form.get("source", "").strip(),
        request.form.get("author", "").strip(),
    )
    return redirect(url_for("detail_view", entry_id=entry_id))


@app.route("/entry/<int:entry_id>/add-occurrence", methods=["POST"])
def add_occurrence_to_entry_view(entry_id):
    db.add_occurrence(
        entry_id,
        request.form.get("original_sentence", "").strip(),
        request.form.get("source", "").strip(),
        request.form.get("author", "").strip(),
    )
    return redirect(url_for("detail_view", entry_id=entry_id))


@app.route("/occurrence/<int:occ_id>/delete", methods=["POST"])
def delete_occurrence_view(occ_id):
    entry_id = db.delete_occurrence(occ_id)
    if entry_id:
        return redirect(url_for("detail_view", entry_id=entry_id))
    return redirect(url_for("list_view"))


if __name__ == "__main__":
    import os
    port = int(os.environ.get("PORT", 5001))
    app.run(debug=False, host="0.0.0.0", port=port)
