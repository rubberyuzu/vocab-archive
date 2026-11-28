import React, {useState} from 'react';
import {ArrowLeft, Mic} from 'lucide-react';
import {updateEntry} from '../api';
import type {VocabEntryDetail} from '../types';
import {startVoiceRecognition} from '../utils/text';

interface EntryEditFormProps {
  entry: VocabEntryDetail;
  onCancel: () => void;
  onSaved: (updated: VocabEntryDetail) => void;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

export const EntryEditForm: React.FC<EntryEditFormProps> = ({
  entry,
  onCancel,
  onSaved,
  onNotify,
}) => {
  const [form, setForm] = useState({
    expression: entry.expression,
    meaning_jp: entry.meaning_jp || '',
    nuance_jp: entry.nuance_jp || '',
    register: entry.register || '',
    collocations: entry.collocations || '',
    example_sentences: entry.example_sentences || '',
    genre: entry.genre || '',
    literary_usage: entry.literary_usage || '',
    dict_definition: entry.dict_definition || '',
    dict_source: entry.dict_source || '',
    synonyms: entry.synonyms || '',
    word_family: entry.word_family || '',
    importance: entry.importance !== null ? String(entry.importance) : '',
    tags: entry.tags || '',
    notes: entry.notes || '',
    memo: entry.memo || '',
  });
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.expression.trim()) {
      onNotify('error', 'Expression は必須です。');
      return;
    }
    setSaving(true);
    try {
      const impNum = form.importance.trim() === '' ? null : Number(form.importance);
      const updated = await updateEntry(entry.id, {
        ...form,
        importance: impNum !== null && Number.isFinite(impNum) ? impNum : null,
      });
      onNotify('success', 'エントリを更新しました');
      onSaved(updated);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : '更新に失敗しました');
    } finally {
      setSaving(false);
    }
  };

  const handleVoice = (field: 'expression' | 'memo', lang: 'en-US' | 'ja-JP') => {
    startVoiceRecognition(lang, {
      onListeningChange: () => {},
      onTranscript: (text) =>
        setForm((prev) => ({
          ...prev,
          [field]: prev[field] ? `${prev[field]} ${text}` : text,
        })),
      onError: (msg) => onNotify('error', msg),
    });
  };

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-6 flex items-center justify-between">
        <button
          type="button"
          onClick={onCancel}
          className="inline-flex cursor-pointer items-center gap-1.5 text-sm font-medium text-[#57534E] hover:text-[#1C1917]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>詳細へ戻る</span>
        </button>
        <h1 className="font-editorial text-xl font-bold text-[#1C1917]">
          編集: {entry.expression}
        </h1>
      </div>

      <form
        onSubmit={handleSubmit}
        className="space-y-4 rounded-xl border border-[#E7E3DC] bg-white p-6"
      >
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-[#57534E]">
            Expression *
          </label>
          <div className="relative flex items-center">
            <input
              type="text"
              required
              value={form.expression}
              onChange={(e) => setForm((p) => ({...p, expression: e.target.value}))}
              className="w-full rounded-lg border border-[#E7E3DC] bg-[#FAF9F7] py-2.5 pl-3.5 pr-10 text-sm text-[#1C1917] focus:border-[#C94A78] focus:bg-white focus:outline-none"
            />
            <button
              type="button"
              onClick={() => handleVoice('expression', 'en-US')}
              aria-label="Expression を音声入力"
              className="absolute right-2.5 cursor-pointer text-[#78716C] hover:text-[#C94A78]"
            >
              <Mic className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-[#57534E]">意味</label>
          <textarea
            rows={2}
            value={form.meaning_jp}
            onChange={(e) => setForm((p) => ({...p, meaning_jp: e.target.value}))}
            className="w-full rounded-lg border border-[#E7E3DC] bg-[#FAF9F7] px-3.5 py-2.5 text-sm text-[#1C1917] focus:border-[#C94A78] focus:bg-white focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-[#57534E]">ニュアンス</label>
          <textarea
            rows={3}
            value={form.nuance_jp}
            onChange={(e) => setForm((p) => ({...p, nuance_jp: e.target.value}))}
            className="w-full rounded-lg border border-[#E7E3DC] bg-[#FAF9F7] px-3.5 py-2.5 text-sm text-[#1C1917] focus:border-[#C94A78] focus:bg-white focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#57534E]">Register</label>
            <input
              type="text"
              value={form.register}
              onChange={(e) => setForm((p) => ({...p, register: e.target.value}))}
              className="w-full rounded-lg border border-[#E7E3DC] bg-[#FAF9F7] px-3.5 py-2 text-sm text-[#1C1917] focus:border-[#C94A78] focus:bg-white focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#57534E]">Genre</label>
            <input
              type="text"
              value={form.genre}
              onChange={(e) => setForm((p) => ({...p, genre: e.target.value}))}
              className="w-full rounded-lg border border-[#E7E3DC] bg-[#FAF9F7] px-3.5 py-2 text-sm text-[#1C1917] focus:border-[#C94A78] focus:bg-white focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#57534E]">
              重要度 (0.0〜1.0)
            </label>
            <input
              type="number"
              step="0.1"
              min="0"
              max="1"
              value={form.importance}
              onChange={(e) => setForm((p) => ({...p, importance: e.target.value}))}
              className="font-data w-full rounded-lg border border-[#E7E3DC] bg-[#FAF9F7] px-3.5 py-2 text-sm text-[#1C1917] focus:border-[#C94A78] focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-[#57534E]">Collocations</label>
          <input
            type="text"
            value={form.collocations}
            onChange={(e) => setForm((p) => ({...p, collocations: e.target.value}))}
            className="w-full rounded-lg border border-[#E7E3DC] bg-[#FAF9F7] px-3.5 py-2 text-sm text-[#1C1917] focus:border-[#C94A78] focus:bg-white focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-[#57534E]">
            Example Sentences
          </label>
          <textarea
            rows={3}
            value={form.example_sentences}
            onChange={(e) => setForm((p) => ({...p, example_sentences: e.target.value}))}
            className="w-full rounded-lg border border-[#E7E3DC] bg-[#FAF9F7] px-3.5 py-2.5 text-sm text-[#1C1917] focus:border-[#C94A78] focus:bg-white focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-[#57534E]">
            英英辞書定義
          </label>
          <textarea
            rows={3}
            value={form.dict_definition}
            onChange={(e) => setForm((p) => ({...p, dict_definition: e.target.value}))}
            className="w-full rounded-lg border border-[#E7E3DC] bg-[#FAF9F7] px-3.5 py-2.5 text-sm text-[#1C1917] focus:border-[#C94A78] focus:bg-white focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-[#57534E]">
            Literary Usage / 創作メモ
          </label>
          <textarea
            rows={3}
            value={form.literary_usage}
            onChange={(e) => setForm((p) => ({...p, literary_usage: e.target.value}))}
            className="w-full rounded-lg border border-[#E7E3DC] bg-[#FAF9F7] px-3.5 py-2.5 text-sm text-[#1C1917] focus:border-[#C94A78] focus:bg-white focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#57534E]">類語</label>
            <textarea
              rows={2}
              value={form.synonyms}
              onChange={(e) => setForm((p) => ({...p, synonyms: e.target.value}))}
              className="w-full rounded-lg border border-[#E7E3DC] bg-[#FAF9F7] px-3.5 py-2 text-sm text-[#1C1917] focus:border-[#C94A78] focus:bg-white focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#57534E]">
              語族（Word Family）
            </label>
            <textarea
              rows={2}
              value={form.word_family}
              onChange={(e) => setForm((p) => ({...p, word_family: e.target.value}))}
              className="w-full rounded-lg border border-[#E7E3DC] bg-[#FAF9F7] px-3.5 py-2 text-sm text-[#1C1917] focus:border-[#C94A78] focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-[#57534E]">
            Tags（カンマ区切り）
          </label>
          <input
            type="text"
            value={form.tags}
            onChange={(e) => setForm((p) => ({...p, tags: e.target.value}))}
            placeholder="例: emotion, body, literary"
            className="w-full rounded-lg border border-[#E7E3DC] bg-[#FAF9F7] px-3.5 py-2 text-sm text-[#1C1917] focus:border-[#C94A78] focus:bg-white focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-[#57534E]">
            メモ（後から追加）
          </label>
          <textarea
            rows={2}
            value={form.notes}
            onChange={(e) => setForm((p) => ({...p, notes: e.target.value}))}
            className="w-full rounded-lg border border-[#E7E3DC] bg-[#FAF9F7] px-3.5 py-2 text-sm text-[#1C1917] focus:border-[#C94A78] focus:bg-white focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-[#57534E]">
            Memo（AI生成ヒント）
          </label>
          <div className="relative">
            <textarea
              rows={2}
              value={form.memo}
              onChange={(e) => setForm((p) => ({...p, memo: e.target.value}))}
              className="w-full rounded-lg border border-[#E7E3DC] bg-[#FAF9F7] py-2 pl-3.5 pr-10 text-sm text-[#1C1917] focus:border-[#C94A78] focus:bg-white focus:outline-none"
            />
            <button
              type="button"
              onClick={() => handleVoice('memo', 'ja-JP')}
              aria-label="Memo を音声入力"
              className="absolute right-2.5 top-2.5 cursor-pointer text-[#78716C] hover:text-[#C94A78]"
            >
              <Mic className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={onCancel}
            className="cursor-pointer rounded-lg border border-[#E7E3DC] bg-white px-4 py-2 text-sm font-medium text-[#57534E] hover:text-[#1C1917]"
          >
            キャンセル
          </button>
          <button
            type="submit"
            disabled={saving}
            className="cursor-pointer rounded-lg bg-[#C94A78] px-5 py-2 text-sm font-semibold text-white hover:bg-[#B13B66] disabled:opacity-50"
          >
            {saving ? '保存中…' : '変更を保存'}
          </button>
        </div>
      </form>
    </div>
  );
};
