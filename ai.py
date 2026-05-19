import json
import os
import urllib.request
from openai import OpenAI

_client = None


def _get_client():
    global _client
    if _client is None:
        _client = OpenAI(api_key=os.environ["OPENAI_API_KEY"])
    return _client


def fetch_free_dict(word: str) -> str:
    """Wiktionary ベースの Free Dictionary API から英語定義を取得する。"""
    url = f"https://api.dictionaryapi.dev/api/v2/entries/en/{urllib.request.quote(word)}"
    try:
        req = urllib.request.Request(url, headers={"User-Agent": "vocab-archive/1.0"})
        with urllib.request.urlopen(req, timeout=5) as resp:
            data = json.loads(resp.read())
        if not isinstance(data, list) or not data:
            return ""
        lines = []
        for meaning in data[0].get("meanings", [])[:3]:
            pos = meaning.get("partOfSpeech", "")
            for d in meaning.get("definitions", [])[:2]:
                defn = d.get("definition", "")
                ex = d.get("example", "")
                line = f"[{pos}] {defn}"
                if ex:
                    line += f' — e.g. "{ex}"'
                lines.append(line)
        return "\n".join(lines)
    except Exception:
        return ""


PROMPT_TEMPLATE = """あなたは英文学の語彙専門家です。
以下の英語表現について、JSONのみで解説してください。説明文やコードブロックは不要です。

入力:
Expression: {expression}
Source: {source}
Author: {author}
Original sentence: {original_sentence}
Memo: {memo}

辞書参照データ（Wiktionary）:
{dict_context}

以下のJSON形式で出力してください:
{{
  "expression": "入力された表現",
  "meaning_jp": "日本語の意味（簡潔に）",
  "dict_definition": "Longman・Oxford・Collins など権威ある英英辞書の定義スタイルに基づいた解説。必ず日本語で書くこと。品詞・核心的意味・代表的な用法を含む。上の辞書参照データも参考にすること。",
  "dict_source": "定義の主な参照辞書名（例: Longman Dictionary of Contemporary English / Oxford Advanced Learner's）",
  "nuance_jp": "日本語でのニュアンス説明（2文以内で簡潔に）",
  "register": "レジスター（literary / formal / neutral / colloquial など）",
  "collocations": "コロケーション（カンマ区切り）",
  "example_sentences": "英語の例文（1〜2文）。複数ある場合は改行（\\n）で区切る。Original Sentenceを流用・改変せず、完全に新規の文を作ること",
  "original_sentence": "入力されたオリジナル文そのまま",
  "source": "入力された出典そのまま",
  "author": "入力された著者名そのまま",
  "genre": "ジャンル（novel / poetry / drama など）",
  "literary_usage": "文学的用法・創作メモ（日本語）",
  "synonyms": "類語をカンマ区切りで列挙。各語に日本語訳を括弧で添える。例: squint (眼を細める), flinch (ひるむ), recoil (後退りする)",
  "importance": 以下の基準で算出した 0.0〜1.0 の数値（小数第1位まで）。英文学専攻の学習者視点で評価すること。3つの軸の平均を取ること:
    (A) 英語全体での使用頻度（corpus頻度）: "the/and/look"=1.0, "grief/pain"=0.8, "wince"=0.6, "ephemeral"=0.5, "sycophant"=0.3, "tintinnabulation"=0.1
    (B) 英文学（小説・詩・演劇）での出現頻度と重要性: "love/death/heart"=1.0, "melancholy/sublime"=0.9, "solitude"=0.7, "wince"=0.5, "squint"=0.3, "tintinnabulation"=0.1
    (C) 英文学を学ぶ上での習得優先度（知っておくべき度）: "grief/longing"=1.0, "melancholy/wistful"=0.8, "ephemeral"=0.7, "wince"=0.5, "sycophant"=0.4, "tintinnabulation"=0.1
    重要: スコアは0.1〜0.9の範囲に現実的に分布させること。一般的な語は高く、難解・稀少語は低く評価すること。0.5〜0.7に集中させず、語の実際の重要度を正直に反映すること。
  "tags": "tags in English only, comma-separated (e.g. emotion, nature, archaic)",
  "word_family": "同じ語根を持つ関連語を列挙。各語に品詞と日本語訳を添える。例: comprehend (動詞・理解する), comprehensive (形容詞・包括的な), comprehension (名詞・理解)。語族が特にない単語（固有の派生語が少ない場合）は空文字列にすること。"
}}"""


def generate(
    expression: str,
    source: str = "",
    author: str = "",
    original_sentence: str = "",
    memo: str = "",
) -> dict:
    dict_context = fetch_free_dict(expression) or "（該当なし）"

    prompt = PROMPT_TEMPLATE.format(
        expression=expression,
        source=source or "不明",
        author=author or "不明",
        original_sentence=original_sentence or "",
        memo=memo or "",
        dict_context=dict_context,
    )

    response = _get_client().responses.create(
        model="gpt-4.1-mini",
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
