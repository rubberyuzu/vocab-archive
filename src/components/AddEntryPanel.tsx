import React, {useRef, useState} from 'react';
import {ChevronDown, Loader2, Mic} from 'lucide-react';
import {createEntry} from '../api';
import type {VocabEntryDetail} from '../types';
import {startVoiceRecognition} from '../utils/text';

interface AddEntryPanelProps {
  isOpen: boolean;
  onToggleOpen: () => void;
  onCreated: (result: {merged: boolean; message: string; entry: VocabEntryDetail}) => void;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

export const AddEntryPanel: React.FC<AddEntryPanelProps> = ({
  isOpen,
  onToggleOpen,
  onCreated,
  onNotify,
}) => {
  const [expression, setExpression] = useState('');
  const [source, setSource] = useState('');
  const [author, setAuthor] = useState('');
  const [originalSentence, setOriginalSentence] = useState('');
  const [memo, setMemo] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [listeningField, setListeningField] = useState<'expression' | 'sentence' | 'memo' | null>(null);
  const exprRef = useRef<HTMLInputElement>(null);

  const handleVoice = (field: 'expression' | 'sentence' | 'memo', lang: 'en-US' | 'ja-JP') => {
    startVoiceRecognition(lang, {
      onListeningChange: (active) => setListeningField(active ? field : null),
      onTranscript: (text) => {
        if (field === 'expression') {
          setExpression((prev) => (prev ? `${prev} ${text}` : text));
          exprRef.current?.focus();
        } else if (field === 'sentence') {
          setOriginalSentence((prev) => (prev ? `${prev} ${text}` : text));
        } else {
          setMemo((prev) => (prev ? `${prev} ${text}` : text));
        }
      },
      onError: (msg) => onNotify('error', msg),
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = expression.trim();
    if (!trimmed) {
      onNotify('error', 'Expression を入力してください。');
      return;
    }
    setSubmitting(true);
    try {
      const result = await createEntry({
        expression: trimmed,
        source: source.trim(),
        author: author.trim(),
        original_sentence: originalSentence.trim(),
        memo: memo.trim(),
      });
      setExpression('');
      setSource('');
      setAuthor('');
      setOriginalSentence('');
      setMemo('');
      onCreated(result);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : '追加に失敗しました。');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      id="add-section"
      className="relative mb-6 overflow-hidden rounded-xl border border-[#E7E3DC] bg-white"
    >
      <button
        type="button"
        onClick={onToggleOpen}
        aria-expanded={isOpen}
        className="flex w-full cursor-pointer items-center justify-between px-5 py-4 text-left transition-colors hover:bg-[#FAF9F7]/60"
      >
        <span className="text-base font-semibold text-[#C94A78]">＋ 新規表現を追加（AI解説自動生成）</span>
        <ChevronDown
          className={`h-4 w-4 text-[#78716C] transition-transform duration-200 ${
            isOpen ? 'rotate-180' : ''
          }`}
          aria-hidden="true"
        />
      </button>

      {isOpen && (
        <div className="relative border-t border-[#E7E3DC] px-5 py-5">
          {submitting && (
            <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 bg-white/85 backdrop-blur-xs">
              <Loader2 className="h-7 w-7 animate-spin text-[#C94A78]" aria-hidden="true" />
              <p className="text-sm font-medium text-[#57534E]">
                辞書参照データ取得・AIが解説を生成中です…
              </p>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div>
                <label
                  htmlFor="add-expression"
                  className="mb-1.5 block text-xs font-semibold text-[#57534E]"
                >
                  Expression *
                </label>
                <div className="relative flex items-center">
                  <input
                    ref={exprRef}
                    id="add-expression"
                    type="text"
                    required
                    autoComplete="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    value={expression}
                    onChange={(e) => setExpression(e.target.value)}
                    placeholder="例: wince"
                    className="w-full rounded-lg border border-[#E7E3DC] bg-[#FAF9F7] py-2.5 pl-3.5 pr-10 text-sm text-[#1C1917] placeholder:text-[#A8A29E] focus:border-[#C94A78] focus:bg-white focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => handleVoice('expression', 'en-US')}
                    title="英語で音声入力"
                    aria-label="Expression を音声入力"
                    className={`absolute right-2 flex h-7 w-7 cursor-pointer items-center justify-center rounded-md transition-colors ${
                      listeningField === 'expression'
                        ? 'bg-[#FDF2F6] text-[#C94A78]'
                        : 'text-[#78716C] hover:text-[#1C1917]'
                    }`}
                  >
                    <Mic className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="add-source"
                  className="mb-1.5 block text-xs font-semibold text-[#57534E]"
                >
                  Source（出典作品）
                </label>
                <input
                  id="add-source"
                  type="text"
                  value={source}
                  onChange={(e) => setSource(e.target.value)}
                  placeholder="例: Never Let Me Go"
                  className="w-full rounded-lg border border-[#E7E3DC] bg-[#FAF9F7] px-3.5 py-2.5 text-sm text-[#1C1917] placeholder:text-[#A8A29E] focus:border-[#C94A78] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="add-author"
                  className="mb-1.5 block text-xs font-semibold text-[#57534E]"
                >
                  Author（著者）
                </label>
                <input
                  id="add-author"
                  type="text"
                  value={author}
                  onChange={(e) => setAuthor(e.target.value)}
                  placeholder="例: Kazuo Ishiguro"
                  className="w-full rounded-lg border border-[#E7E3DC] bg-[#FAF9F7] px-3.5 py-2.5 text-sm text-[#1C1917] placeholder:text-[#A8A29E] focus:border-[#C94A78] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label
                  htmlFor="add-sentence"
                  className="mb-1.5 block text-xs font-semibold text-[#57534E]"
                >
                  Original Sentence（原文）
                </label>
                <div className="relative">
                  <textarea
                    id="add-sentence"
                    rows={2}
                    value={originalSentence}
                    onChange={(e) => setOriginalSentence(e.target.value)}
                    placeholder="例: He winced at the memory."
                    className="w-full resize-y rounded-lg border border-[#E7E3DC] bg-[#FAF9F7] py-2.5 pl-3.5 pr-10 text-sm text-[#1C1917] placeholder:text-[#A8A29E] focus:border-[#C94A78] focus:bg-white focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => handleVoice('sentence', 'en-US')}
                    title="英語で音声入力"
                    aria-label="原文を音声入力"
                    className={`absolute right-2 top-2 flex h-7 w-7 cursor-pointer items-center justify-center rounded-md transition-colors ${
                      listeningField === 'sentence'
                        ? 'bg-[#FDF2F6] text-[#C94A78]'
                        : 'text-[#78716C] hover:text-[#1C1917]'
                    }`}
                  >
                    <Mic className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="add-memo"
                  className="mb-1.5 block text-xs font-semibold text-[#57534E]"
                >
                  Memo（メモ・AI生成のヒント）
                </label>
                <div className="relative">
                  <textarea
                    id="add-memo"
                    rows={2}
                    value={memo}
                    onChange={(e) => setMemo(e.target.value)}
                    placeholder="個人的なメモや文脈の補足"
                    className="w-full resize-y rounded-lg border border-[#E7E3DC] bg-[#FAF9F7] py-2.5 pl-3.5 pr-10 text-sm text-[#1C1917] placeholder:text-[#A8A29E] focus:border-[#C94A78] focus:bg-white focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => handleVoice('memo', 'ja-JP')}
                    title="日本語で音声入力"
                    aria-label="メモを音声入力"
                    className={`absolute right-2 top-2 flex h-7 w-7 cursor-pointer items-center justify-center rounded-md transition-colors ${
                      listeningField === 'memo'
                        ? 'bg-[#FDF2F6] text-[#C94A78]'
                        : 'text-[#78716C] hover:text-[#1C1917]'
                    }`}
                  >
                    <Mic className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <p className="text-xs text-[#78716C]">
                すでに登録済みの表現を入力した場合、新しい用例として自動で統合されます。
              </p>
              <button
                type="submit"
                disabled={submitting}
                className="cursor-pointer rounded-lg bg-[#C94A78] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#B13B66] disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                AIで解説を生成して保存
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
};
