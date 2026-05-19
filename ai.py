import json
import math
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
  "tags": "tags in English only, comma-separated (e.g. emotion, nature, archaic)",
  "word_family": "同じ語根を持つ関連語を列挙。各語に品詞と日本語訳を添える。例: comprehend (動詞・理解する), comprehensive (形容詞・包括的な), comprehension (名詞・理解)。語族が特にない単語（固有の派生語が少ない場合）は空文字列にすること。"
}}"""


def _calculate_importance(expression: str, data: dict) -> float:
    """
    Compute importance from real corpus frequency + literary/replaceability factors.
    Axis A (60%): wordfreq Zipf score (actual English corpus frequency)
    Axis B (20%): literary/thematic value derived from register and tags
    Axis C (20%): replaceability (fewer synonyms = harder to replace = higher score)
    """
    try:
        from wordfreq import zipf_frequency
        # Zipf scale: ~2=very rare, ~4=medium, ~6=common, ~8=the/and
        zipf = zipf_frequency(expression.lower(), 'en')
        # Normalize to 0.1-0.9: zipf 2→0.1, 6→0.9
        freq_score = max(0.1, min(0.9, (zipf - 2) / 4 * 0.8 + 0.1))
    except Exception:
        freq_score = 0.5

    # Axis B: literary importance from register and tags
    register = (data.get('register') or '').lower()
    tags = (data.get('tags') or '').lower()
    literary_keywords = {'emotion', 'psychological', 'nature', 'tragedy', 'mortality',
                         'time', 'memory', 'love', 'death', 'longing', 'beauty', 'sublime'}
    lit_score = 0.5
    if any(k in register for k in ('literary', 'poetic')):
        lit_score = 0.8
    elif 'archaic' in register:
        lit_score = 0.65
    elif 'formal' in register:
        lit_score = 0.55
    elif any(k in tags for k in literary_keywords):
        lit_score = 0.7

    # Axis C: replaceability — fewer synonyms → more unique → higher score
    synonyms_raw = data.get('synonyms') or ''
    syn_count = len([s for s in synonyms_raw.split(',') if s.strip()])
    replace_score = max(0.2, min(0.9, 0.9 - syn_count * 0.08))

    raw = 0.6 * freq_score + 0.2 * lit_score + 0.2 * replace_score
    return round(max(0.1, min(0.9, raw)), 1)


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

    result = json.loads(text)
    result['importance'] = _calculate_importance(expression, result)
    return result
