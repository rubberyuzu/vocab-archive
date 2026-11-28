import React, {useEffect, useState} from 'react';
import {
  ArrowLeft,
  ChevronDown,
  Pencil,
  Plus,
  Trash2,
  Volume2,
} from 'lucide-react';
import {
  addOccurrence,
  deleteEntry,
  deleteOccurrence,
  updateNotes,
  updateOccurrence,
} from '../api';
import type {Occurrence, VocabEntryDetail} from '../types';
import {renderHighlightedText, speakExpression} from '../utils/text';

interface EntryDetailProps {
  entry: VocabEntryDetail;
  onBack: () => void;
  onEdit: () => void;
  onSelectTag: (tag: string) => void;
  onUpdated: (entry: VocabEntryDetail) => void;
  onDeleted: () => void;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

export const EntryDetail: React.FC<EntryDetailProps> = ({
  entry,
  onBack,
  onEdit,
  onSelectTag,
  onUpdated,
  onDeleted,
  onNotify,
}) => {
  const [speaking, setSpeaking] = useState(false);
  const [notes, setNotes] = useState(entry.notes || '');
  const [savingNotes, setSavingNotes] = useState(false);

  const [confirmDeleteEntry, setConfirmDeleteEntry] = useState(false);
  const [deletingEntry, setDeletingEntry] = useState(false);

  const [expandedOccId, setExpandedOccId] = useState<number | null>(null);
  const [confirmDeleteOccId, setConfirmDeleteOccId] = useState<number | null>(null);
  const [occEditForm, setOccEditForm] = useState<{
    source: string;
    author: string;
    original_sentence: string;
  }>({source: '', author: '', original_sentence: ''});

  const [showAddOcc, setShowAddOcc] = useState(false);
  const [newOcc, setNewOcc] = useState({source: '', author: '', original_sentence: ''});
  const [savingOcc, setSavingOcc] = useState(false);

  useEffect(() => {
    setNotes(entry.notes || '');
    setConfirmDeleteEntry(false);
    setExpandedOccId(null);
    setConfirmDeleteOccId(null);
  }, [entry]);

  const tags = (entry.tags || '')
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean);

  const handleSaveNotes = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingNotes(true);
    try {
      const updated = await updateNotes(entry.id, notes);
      onUpdated(updated);
      onNotify('success', 'メモを保存しました');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'メモの保存に失敗しました');
    } finally {
      setSavingNotes(false);
    }
  };

  const handleDeleteEntry = async () => {
    setDeletingEntry(true);
    try {
      await deleteEntry(entry.id);
      onNotify('success', `「${entry.expression}」を削除しました`);
      onDeleted();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : '削除に失敗しました');
      setDeletingEntry(false);
    }
  };

  const toggleExpandOcc = (occ: Occurrence) => {
    if (expandedOccId === occ.id) {
      setExpandedOccId(null);
    } else {
      setExpandedOccId(occ.id);
      setOccEditForm({
        source: occ.source || '',
        author: occ.author || '',
        original_sentence: occ.original_sentence || '',
      });
    }
  };

  const handleUpdateOccurrence = async (e: React.FormEvent, occId: number) => {
    e.preventDefault();
    setSavingOcc(true);
    try {
      const updated = await updateOccurrence(occId, occEditForm);
      onUpdated(updated);
      setExpandedOccId(null);
      onNotify('success', '用例を更新しました');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : '用例の更新に失敗しました');
    } finally {
      setSavingOcc(false);
    }
  };

  const handleDeleteOccurrence = async (occId: number) => {
    setSavingOcc(true);
    try {
      const updated = await deleteOccurrence(occId);
      onUpdated(updated);
      setConfirmDeleteOccId(null);
      onNotify('success', '用例を削除しました');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : '用例の削除に失敗しました');
    } finally {
      setSavingOcc(false);
    }
  };

  const handleAddOccurrence = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingOcc(true);
    try {
      const updated = await addOccurrence(entry.id, newOcc);
      onUpdated(updated);
      setNewOcc({source: '', author: '', original_sentence: ''});
      setShowAddOcc(false);
      onNotify('success', '新しい用例を追加しました');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : '用例の追加に失敗しました');
    } finally {
      setSavingOcc(false);
    }
  };

  const formattedDate = entry.created_at ? entry.created_at.slice(0, 10) : '—';

  return (
    <div className="mx-auto max-w-4xl">
      {/* Top Action Breadcrumb */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex cursor-pointer items-center gap-1.5 text-sm font-medium text-[#57534E] transition-colors hover:text-[#1C1917]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>一覧へ戻る</span>
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onEdit}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#E7E3DC] bg-white px-3.5 py-2 text-xs font-semibold text-[#1C1917] transition-colors hover:border-[#C94A78] hover:text-[#C94A78]"
          >
            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
            <span>編集</span>
          </button>

          {!confirmDeleteEntry ? (
            <button
              type="button"
              onClick={() => setConfirmDeleteEntry(true)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#E7E3DC] bg-white px-3.5 py-2 text-xs font-semibold text-[#B91C1C] transition-colors hover:border-[#B91C1C] hover:bg-[#FEF2F2]"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>削除</span>
            </button>
          ) : (
            <div className="flex items-center gap-2 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3 py-1.5">
              <span className="text-xs font-medium text-[#991B1B]">完全に削除しますか？</span>
              <button
                type="button"
                disabled={deletingEntry}
                onClick={handleDeleteEntry}
                className="cursor-pointer rounded bg-[#DC2626] px-2.5 py-1 text-xs font-semibold text-white hover:bg-[#B91C1C]"
              >
                削除する
              </button>
              <button
                type="button"
                onClick={() => setConfirmDeleteEntry(false)}
                className="cursor-pointer text-xs text-[#57534E] hover:text-[#1C1917]"
              >
                キャンセル
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Headword Header */}
      <div className="mb-6 rounded-xl border border-[#E7E3DC] bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-baseline gap-3">
            <h1 className="font-editorial text-3xl font-bold tracking-tight text-[#1C1917] sm:text-4xl">
              {entry.expression}
            </h1>
            <button
              type="button"
              onClick={() => speakExpression(entry.expression, setSpeaking)}
              title="発音を聞く"
              aria-label="発音を聞く"
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                speaking
                  ? 'border-[#C94A78] bg-[#FDF2F6] text-[#C94A78]'
                  : 'border-[#E7E3DC] bg-[#FAF9F7] text-[#57534E] hover:border-[#C94A78] hover:text-[#C94A78]'
              }`}
            >
              <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>発音</span>
            </button>
          </div>

          <div className="font-data flex items-center gap-3 text-xs text-[#78716C]">
            {entry.occurrences.length > 0 && <span>{entry.occurrences.length} 用例</span>}
            {entry.genre && (
              <>
                <span aria-hidden="true">·</span>
                <span>{entry.genre}</span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span>登録 {formattedDate}</span>
          </div>
        </div>

        <p className="mt-4 text-lg font-semibold leading-relaxed text-[#1C1917]">
          {renderHighlightedText(entry.meaning_jp || '—', entry.expression)}
        </p>
      </div>

      {/* Main Details Grid */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {/* Original Sentences */}
        <section className="md:col-span-2 rounded-xl border border-[#E7E3DC] bg-white p-5">
          <h2 className="mb-3 text-xs font-semibold tracking-wider text-[#78716C]">原文・出典</h2>
          {entry.occurrences.some((o) => o.original_sentence || o.source || o.author) ? (
            <div className="divide-y divide-[#F1EFEA]">
              {entry.occurrences
                .filter((o) => o.original_sentence || o.source || o.author)
                .map((occ) => (
                  <div key={occ.id} className="py-3 first:pt-0 last:pb-0">
                    {occ.original_sentence && (
                      <p className="font-editorial text-[16px] italic leading-relaxed text-[#1C1917]">
                        “{renderHighlightedText(occ.original_sentence, entry.expression)}”
                      </p>
                    )}
                    {(occ.source || occ.author) && (
                      <p className="mt-1 text-xs text-[#78716C]">
                        — {occ.source || ''}
                        {occ.source && occ.author ? ' / ' : ''}
                        {occ.author || ''}
                      </p>
                    )}
                  </div>
                ))}
            </div>
          ) : (
            <p className="text-sm text-[#A8A29E]">—</p>
          )}
        </section>

        {/* Nuance */}
        <section className="md:col-span-2 rounded-xl border border-[#E7E3DC] bg-white p-5">
          <h2 className="mb-2 text-xs font-semibold tracking-wider text-[#78716C]">ニュアンス</h2>
          <p className="whitespace-pre-wrap text-[15px] leading-relaxed text-[#292524]">
            {renderHighlightedText(entry.nuance_jp || '—', entry.expression)}
          </p>
        </section>

        {/* Register */}
        <section className="rounded-xl border border-[#E7E3DC] bg-white p-5">
          <h2 className="mb-2 text-xs font-semibold tracking-wider text-[#78716C]">Register（語域）</h2>
          <p className="text-[15px] font-medium text-[#1C1917]">{entry.register || '—'}</p>
        </section>

        {/* Importance */}
        <section className="rounded-xl border border-[#E7E3DC] bg-white p-5">
          <h2 className="mb-2 text-xs font-semibold tracking-wider text-[#78716C]">重要度</h2>
          {entry.importance !== null ? (
            <div className="flex items-center gap-3">
              <span className="font-data text-base font-semibold text-[#1C1917]">
                {entry.importance.toFixed(1)}
              </span>
              <div className="h-2 flex-1 overflow-hidden rounded-full bg-[#E7E3DC]">
                <div
                  className="h-full bg-[#C94A78]"
                  style={{width: `${Math.round(entry.importance * 100)}%`}}
                />
              </div>
            </div>
          ) : (
            <p className="text-sm text-[#A8A29E]">—</p>
          )}
        </section>

        {/* Collocations */}
        <section className="md:col-span-2 rounded-xl border border-[#E7E3DC] bg-white p-5">
          <h2 className="mb-2 text-xs font-semibold tracking-wider text-[#78716C]">コロケーション</h2>
          <p className="whitespace-pre-wrap text-[15px] leading-relaxed text-[#292524]">
            {entry.collocations || '—'}
          </p>
        </section>

        {/* Example Sentences */}
        <section className="md:col-span-2 rounded-xl border border-[#E7E3DC] bg-white p-5">
          <h2 className="mb-2 text-xs font-semibold tracking-wider text-[#78716C]">例文</h2>
          <p className="whitespace-pre-wrap text-[15px] leading-relaxed text-[#292524]">
            {renderHighlightedText(entry.example_sentences || '—', entry.expression)}
          </p>
        </section>

        {/* Dictionary Definition */}
        {entry.dict_definition && (
          <section className="md:col-span-2 rounded-xl border border-[#E7E3DC] bg-white p-5">
            <h2 className="mb-2 text-xs font-semibold tracking-wider text-[#78716C]">英英辞書定義</h2>
            <p className="whitespace-pre-wrap text-[15px] leading-relaxed text-[#292524]">
              {renderHighlightedText(entry.dict_definition, entry.expression)}
            </p>
            {entry.dict_source && (
              <p className="mt-2.5 text-xs text-[#78716C]">出典: {entry.dict_source}</p>
            )}
          </section>
        )}

        {/* Literary Usage */}
        <section className="md:col-span-2 rounded-xl border border-[#E7E3DC] bg-white p-5">
          <h2 className="mb-2 text-xs font-semibold tracking-wider text-[#78716C]">
            Literary Usage / 創作メモ
          </h2>
          <p className="whitespace-pre-wrap text-[15px] leading-relaxed text-[#292524]">
            {renderHighlightedText(entry.literary_usage || '—', entry.expression)}
          </p>
        </section>

        {/* Synonyms & Word Family */}
        {entry.synonyms && (
          <section className="md:col-span-2 rounded-xl border border-[#E7E3DC] bg-white p-5">
            <h2 className="mb-2 text-xs font-semibold tracking-wider text-[#78716C]">類語</h2>
            <p className="whitespace-pre-wrap text-[15px] leading-relaxed text-[#292524]">
              {entry.synonyms}
            </p>
          </section>
        )}

        {entry.word_family && (
          <section className="md:col-span-2 rounded-xl border border-[#E7E3DC] bg-white p-5">
            <h2 className="mb-2 text-xs font-semibold tracking-wider text-[#78716C]">
              語族（Word Family）
            </h2>
            <p className="whitespace-pre-wrap text-[15px] leading-relaxed text-[#292524]">
              {entry.word_family}
            </p>
          </section>
        )}

        {entry.memo && (
          <section className="md:col-span-2 rounded-xl border border-[#E7E3DC] bg-white p-5">
            <h2 className="mb-2 text-xs font-semibold tracking-wider text-[#78716C]">Memo（登録時メモ）</h2>
            <p className="whitespace-pre-wrap text-[15px] leading-relaxed text-[#292524]">
              {renderHighlightedText(entry.memo, entry.expression)}
            </p>
          </section>
        )}

        {/* Tags */}
        <section className="md:col-span-2 rounded-xl border border-[#E7E3DC] bg-white p-5">
          <h2 className="mb-2.5 text-xs font-semibold tracking-wider text-[#78716C]">Tags</h2>
          {tags.length > 0 ? (
            <div className="flex flex-wrap items-center gap-2">
              {tags.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => onSelectTag(t)}
                  className="cursor-pointer rounded-md border border-[#E7E3DC] bg-[#FAF9F7] px-2.5 py-1 text-xs font-medium text-[#57534E] transition-colors hover:border-[#C94A78] hover:text-[#C94A78]"
                >
                  {t}
                </button>
              ))}
            </div>
          ) : (
            <p className="text-sm text-[#A8A29E]">—</p>
          )}
        </section>

        {/* Inline Notes */}
        <section className="md:col-span-2 rounded-xl border border-[#E7E3DC] bg-white p-5">
          <h2 className="mb-2 text-xs font-semibold tracking-wider text-[#78716C]">
            メモ（後から追加）
          </h2>
          <form onSubmit={handleSaveNotes}>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="気づき・関連語・別の読み方など…"
              className="w-full resize-y rounded-lg border border-[#E7E3DC] bg-[#FAF9F7] px-3.5 py-2.5 text-sm leading-relaxed text-[#1C1917] placeholder:text-[#A8A29E] focus:border-[#C94A78] focus:bg-white focus:outline-none"
            />
            <div className="mt-2.5 flex justify-end">
              <button
                type="submit"
                disabled={savingNotes}
                className="cursor-pointer rounded-lg bg-[#C94A78] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#B13B66] disabled:opacity-50"
              >
                {savingNotes ? '保存中…' : 'メモを保存'}
              </button>
            </div>
          </form>
        </section>

        {/* Occurrences Manager */}
        <section className="md:col-span-2 rounded-xl border border-[#E7E3DC] bg-white p-5">
          <h2 className="mb-3 text-xs font-semibold tracking-wider text-[#78716C]">
            用例の管理（{entry.occurrences.length}件）
          </h2>

          <div className="space-y-2.5">
            {entry.occurrences.map((occ) => {
              const isExpanded = expandedOccId === occ.id;
              const isConfirmingDel = confirmDeleteOccId === occ.id;

              return (
                <div
                  key={occ.id}
                  className="overflow-hidden rounded-lg border border-[#E7E3DC] bg-[#FAF9F7]"
                >
                  <div className="flex items-center justify-between gap-3 px-4 py-2.5">
                    <button
                      type="button"
                      onClick={() => toggleExpandOcc(occ)}
                      className="flex flex-1 cursor-pointer items-center gap-2 text-left text-sm text-[#1C1917]"
                    >
                      <ChevronDown
                        className={`h-4 w-4 shrink-0 text-[#78716C] transition-transform ${
                          isExpanded ? 'rotate-180' : ''
                        }`}
                        aria-hidden="true"
                      />
                      <span className="truncate font-medium">
                        {occ.source || occ.author
                          ? `${occ.source || ''}${occ.source && occ.author ? ' — ' : ''}${occ.author || ''}`
                          : '出典未入力'}
                      </span>
                    </button>

                    {!isConfirmingDel ? (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteOccId(occ.id)}
                        title="この用例を削除"
                        aria-label="この用例を削除"
                        className="cursor-pointer rounded p-1 text-[#78716C] transition-colors hover:text-[#DC2626]"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    ) : (
                      <div className="flex items-center gap-2 text-xs">
                        <button
                          type="button"
                          disabled={savingOcc}
                          onClick={() => handleDeleteOccurrence(occ.id)}
                          className="cursor-pointer font-semibold text-[#DC2626] hover:underline"
                        >
                          削除
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteOccId(null)}
                          className="cursor-pointer text-[#57534E] hover:text-[#1C1917]"
                        >
                          取消
                        </button>
                      </div>
                    )}
                  </div>

                  {isExpanded && (
                    <form
                      onSubmit={(e) => handleUpdateOccurrence(e, occ.id)}
                      className="space-y-3 border-t border-[#E7E3DC] bg-white p-4"
                    >
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div>
                          <label className="mb-1 block text-xs font-semibold text-[#57534E]">
                            Source
                          </label>
                          <input
                            type="text"
                            value={occEditForm.source}
                            onChange={(e) =>
                              setOccEditForm((prev) => ({...prev, source: e.target.value}))
                            }
                            placeholder="作品名"
                            className="w-full rounded-lg border border-[#E7E3DC] bg-[#FAF9F7] px-3 py-2 text-sm text-[#1C1917] focus:border-[#C94A78] focus:bg-white focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-xs font-semibold text-[#57534E]">
                            Author
                          </label>
                          <input
                            type="text"
                            value={occEditForm.author}
                            onChange={(e) =>
                              setOccEditForm((prev) => ({...prev, author: e.target.value}))
                            }
                            placeholder="著者名"
                            className="w-full rounded-lg border border-[#E7E3DC] bg-[#FAF9F7] px-3 py-2 text-sm text-[#1C1917] focus:border-[#C94A78] focus:bg-white focus:outline-none"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-[#57534E]">
                          Original Sentence
                        </label>
                        <textarea
                          rows={2}
                          value={occEditForm.original_sentence}
                          onChange={(e) =>
                            setOccEditForm((prev) => ({
                              ...prev,
                              original_sentence: e.target.value,
                            }))
                          }
                          placeholder="原文"
                          className="w-full rounded-lg border border-[#E7E3DC] bg-[#FAF9F7] px-3 py-2 text-sm text-[#1C1917] focus:border-[#C94A78] focus:bg-white focus:outline-none"
                        />
                      </div>
                      <div className="flex justify-end">
                        <button
                          type="submit"
                          disabled={savingOcc}
                          className="cursor-pointer rounded-lg bg-[#C94A78] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#B13B66]"
                        >
                          保存
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              );
            })}

            {/* Add Occurrence Accordion */}
            <div className="overflow-hidden rounded-lg border border-dashed border-[#D6D3CD] bg-[#FAF9F7]">
              <button
                type="button"
                onClick={() => setShowAddOcc((prev) => !prev)}
                className="flex w-full cursor-pointer items-center gap-2 px-4 py-2.5 text-left text-sm font-semibold text-[#C94A78] hover:bg-[#FDF2F6]/60"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>用例を追加</span>
              </button>

              {showAddOcc && (
                <form
                  onSubmit={handleAddOccurrence}
                  className="space-y-3 border-t border-[#E7E3DC] bg-white p-4"
                >
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-[#57534E]">
                        Source
                      </label>
                      <input
                        type="text"
                        value={newOcc.source}
                        onChange={(e) => setNewOcc((prev) => ({...prev, source: e.target.value}))}
                        placeholder="作品名"
                        className="w-full rounded-lg border border-[#E7E3DC] bg-[#FAF9F7] px-3 py-2 text-sm text-[#1C1917] focus:border-[#C94A78] focus:bg-white focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-[#57534E]">
                        Author
                      </label>
                      <input
                        type="text"
                        value={newOcc.author}
                        onChange={(e) => setNewOcc((prev) => ({...prev, author: e.target.value}))}
                        placeholder="著者名"
                        className="w-full rounded-lg border border-[#E7E3DC] bg-[#FAF9F7] px-3 py-2 text-sm text-[#1C1917] focus:border-[#C94A78] focus:bg-white focus:outline-none"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#57534E]">
                      Original Sentence
                    </label>
                    <textarea
                      rows={2}
                      value={newOcc.original_sentence}
                      onChange={(e) =>
                        setNewOcc((prev) => ({...prev, original_sentence: e.target.value}))
                      }
                      placeholder="原文"
                      className="w-full rounded-lg border border-[#E7E3DC] bg-[#FAF9F7] px-3 py-2 text-sm text-[#1C1917] focus:border-[#C94A78] focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowAddOcc(false)}
                      className="cursor-pointer rounded-lg border border-[#E7E3DC] px-3.5 py-1.5 text-xs font-medium text-[#57534E] hover:text-[#1C1917]"
                    >
                      キャンセル
                    </button>
                    <button
                      type="submit"
                      disabled={savingOcc}
                      className="cursor-pointer rounded-lg bg-[#C94A78] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#B13B66]"
                    >
                      追加
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
