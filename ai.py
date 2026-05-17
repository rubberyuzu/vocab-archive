import json
import os
from openai import OpenAI

_client = None


def _get_client():
    global _client
    if _client is None:
        _client = OpenAI(api_key=os.environ["OPENAI_API_KEY"])
    return _client


PROMPT_TEMPLATE = """あなたは英文学の語彙専門家です。
以下の英語表現について、JSONのみで解説してください。説明文やコードブロックは不要です。

入力:
Expression: {expression}
Source: {source}
Author: {author}
Original sentence: {original_sentence}
Memo: {memo}

以下のJSON形式で出力してください:
{{
  "expression": "入力された表現",
  "meaning_jp": "日本語の意味（簡潔に）",
  "nuance_jp": "日本語でのニュアンス説明",
  "register": "レジスター（literary / formal / neutral / colloquial など）",
  "collocations": "コロケーション（カンマ区切り）",
  "example_sentences": "英語の例文（1〜2文）",
  "original_sentence": "入力されたオリジナル文そのまま",
  "source": "入力された出典そのまま",
  "author": "入力された著者名そのまま",
  "genre": "ジャンル（novel / poetry / drama など）",
  "literary_usage": "文学的用法・創作メモ（日本語）",
  "importance": 0.0〜1.0の数値,
  "tags": "タグ（カンマ区切り）"
}}"""


def generate(
    expression: str,
    source: str = "",
    author: str = "",
    original_sentence: str = "",
    memo: str = "",
) -> dict:
    prompt = PROMPT_TEMPLATE.format(
        expression=expression,
        source=source or "不明",
        author=author or "不明",
        original_sentence=original_sentence or "",
        memo=memo or "",
    )

    response = _get_client().responses.create(
        model="gpt-5.4-mini",
        input=prompt,
        store=True,
    )

    text = response.output_text.strip()
    if text.startswith("```"):
        text = text.split("```")[1]
        if text.startswith("json"):
            text = text[4:]
        text = text.strip()

    return json.loads(text)
