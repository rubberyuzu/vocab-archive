import {GoogleGenAI, Type} from '@google/genai';

let cachedGeminiClient: GoogleGenAI | null = null;

function getGeminiClient(): GoogleGenAI {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error('OPENAI_API_KEY または GEMINI_API_KEY がサーバーに設定されていません。');
  }
  if (!cachedGeminiClient) {
    cachedGeminiClient = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return cachedGeminiClient;
}

export async function fetchFreeDict(word: string): Promise<string> {
  const url = `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word.trim())}`;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(url, {
      headers: {'User-Agent': 'vocab-archive/2.0'},
      signal: controller.signal,
    });
    clearTimeout(timer);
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
  if (zipf >= 3.2) {
    base = 0.8 + ((zipf - 3.2) / 0.8) * 0.1;
  } else if (zipf >= 2.5) {
    base = 0.5 + ((zipf - 2.5) / 0.7) * 0.3;
  } else if (zipf >= 1.5) {
    base = 0.2 + ((zipf - 1.5) / 1.0) * 0.3;
  } else {
    base = Math.max(0.1, 0.1 + (zipf / 1.5) * 0.1);
  }

  const register = (data.register || '').toLowerCase();
  const tags = (data.tags || '').toLowerCase();
  const litTags = [
    'emotion',
    'psychological',
    'tragedy',
    'mortality',
    'memory',
    'longing',
    'beauty',
    'sublime',
  ];

  if (['literary', 'poetic', 'archaic'].some((k) => register.includes(k))) {
    base += 0.1;
  } else if (litTags.some((k) => tags.includes(k))) {
    base += 0.05;
  }

  return Math.round(Math.max(0.1, Math.min(0.9, base)) * 10) / 10;
}

export interface GenerateInput {
  expression: string;
  source?: string;
  author?: string;
  original_sentence?: string;
  memo?: string;
}

interface ParsedAIResult {
  expression?: string;
  meaning_jp?: string;
  dict_definition?: string;
  dict_source?: string;
  nuance_jp?: string;
  register?: string;
  collocations?: string;
  example_sentences?: string;
  genre?: string;
  literary_usage?: string;
  synonyms?: string;
  tags?: string;
  word_family?: string;
  ai_zipf_estimate?: number;
}

function buildPrompt(input: GenerateInput, dictContext: string): string {
  return `あなたは英文学の語彙専門家です。以下の英語表現について、JSONのみで解説してください。説明文やコードブロックは不要です。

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
  "synonyms": "類語をカンマ区切りで列挙。各語に日本語訳を括弧で添える。例: squint (眼を細める), flinch (ひるむ), recoil (後退りする)",
  "tags": "tags in English only, comma-separated (e.g. emotion, nature, archaic)",
  "word_family": "同じ語根を持つ関連語を列挙。各語に品詞と日本語訳を添える。例: comprehend (動詞・理解する), comprehensive (形容詞・包括的な)。語族が特にない単語は空文字列にすること。",
  "ai_zipf_estimate": 3.0
}
注意: ai_zipf_estimate はこの表現の英語コーパスにおける Zipf頻度スコアの推定数値（1.0〜6.0、例: grief=4.5, melancholy=3.5, wince=3.0, sycophant=2.1）にしてください。`;
}

async function generateWithOpenAI(prompt: string): Promise<ParsedAIResult> {
  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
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
  const data = (await res.json()) as {
    choices?: Array<{message?: {content?: string}}>;
  };
  const content = (data.choices?.[0]?.message?.content || '{}').trim();
  return JSON.parse(content) as ParsedAIResult;
}

async function generateWithGemini(prompt: string): Promise<ParsedAIResult> {
  const response = await getGeminiClient().models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: prompt,
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          expression: {type: Type.STRING},
          meaning_jp: {type: Type.STRING},
          dict_definition: {type: Type.STRING},
          dict_source: {type: Type.STRING},
          nuance_jp: {type: Type.STRING},
          register: {type: Type.STRING},
          collocations: {type: Type.STRING},
          example_sentences: {type: Type.STRING},
          genre: {type: Type.STRING},
          literary_usage: {type: Type.STRING},
          synonyms: {type: Type.STRING},
          tags: {type: Type.STRING},
          word_family: {type: Type.STRING},
          ai_zipf_estimate: {type: Type.NUMBER},
        },
        required: [
          'expression',
          'meaning_jp',
          'dict_definition',
          'dict_source',
          'nuance_jp',
          'register',
          'collocations',
          'example_sentences',
          'genre',
          'literary_usage',
          'synonyms',
          'tags',
          'word_family',
          'ai_zipf_estimate',
        ],
      },
    },
  });
  const text = (response.text || '{}').trim();
  return JSON.parse(text) as ParsedAIResult;
}

export async function generateExpressionData(input: GenerateInput): Promise<Record<string, unknown>> {
  const dictContext = (await fetchFreeDict(input.expression)) || '（該当なし）';
  const prompt = buildPrompt(input, dictContext);

  const parsed = process.env.OPENAI_API_KEY
    ? await generateWithOpenAI(prompt)
    : await generateWithGemini(prompt);

  const importance = estimateImportance(parsed);

  return {
    expression: input.expression.trim(),
    meaning_jp: parsed.meaning_jp || '',
    dict_definition: parsed.dict_definition || '',
    dict_source: parsed.dict_source || '',
    nuance_jp: parsed.nuance_jp || '',
    register: parsed.register || '',
    collocations: parsed.collocations || '',
    example_sentences: parsed.example_sentences || '',
    genre: parsed.genre || '',
    literary_usage: parsed.literary_usage || '',
    synonyms: parsed.synonyms || '',
    tags: parsed.tags || '',
    word_family: parsed.word_family || '',
    importance,
    source: input.source || '',
    author: input.author || '',
    original_sentence: input.original_sentence || '',
    memo: input.memo || '',
    notes: input.memo || '',
  };
}
