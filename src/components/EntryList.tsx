import React from 'react';
import {LayoutGrid, List, Search, Volume2, X} from 'lucide-react';
import type {SortOption, ViewMode, VocabEntrySummary} from '../types';
import {renderHighlightedText, snippetText, speakExpression} from '../utils/text';

interface EntryListProps {
  entries: VocabEntrySummary[];
  loading: boolean;
  q: string;
  tag: string;
  source: string;
  author: string;
  sort: SortOption;
  viewMode: ViewMode;
  popularTags: string[];
  allSources: string[];
  allAuthors: string[];
  onChangeQ: (value: string) => void;
  onChangeTag: (value: string) => void;
  onChangeSource: (value: string) => void;
  onChangeAuthor: (value: string) => void;
  onChangeSort: (value: SortOption) => void;
  onChangeViewMode: (mode: ViewMode) => void;
  onClearFilters: () => void;
  onSelectEntry: (id: number) => void;
  onOpenAdd: () => void;
}

export const EntryList: React.FC<EntryListProps> = ({
  entries,
  loading,
  q,
  tag,
  source,
  author,
  sort,
  viewMode,
  popularTags,
  allSources,
  allAuthors,
  onChangeQ,
  onChangeTag,
  onChangeSource,
  onChangeAuthor,
  onChangeSort,
  onChangeViewMode,
  onClearFilters,
  onSelectEntry,
  onOpenAdd,
}) => {
  const hasActiveFilters = Boolean(q || tag || source || author || sort);

  return (
    <div>
      {/* Filter & Search Toolbar */}
      <div className="mb-4 flex flex-wrap items-center gap-2.5">
        <div className="relative min-w-[220px] flex-1">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#78716C]"
            aria-hidden="true"
          />
          <input
            type="text"
            value={q}
            onChange={(e) => onChangeQ(e.target.value)}
            placeholder="表現・意味・出典・著者で検索…"
            aria-label="表現・意味・出典・著者で検索"
            className="w-full rounded-lg border border-[#E7E3DC] bg-white py-2 pl-9 pr-8 text-sm text-[#1C1917] placeholder:text-[#A8A29E] focus:border-[#C94A78] focus:outline-none"
          />
          {q && (
            <button
              type="button"
              onClick={() => onChangeQ('')}
              aria-label="検索をクリア"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer text-[#78716C] hover:text-[#1C1917]"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>

        <select
          value={source}
          onChange={(e) => onChangeSource(e.target.value)}
          aria-label="出典で絞り込む"
          className="rounded-lg border border-[#E7E3DC] bg-white px-3 py-2 text-sm text-[#1C1917] focus:border-[#C94A78] focus:outline-none"
        >
          <option value="">すべての出典</option>
          {allSources.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>

        <select
          value={author}
          onChange={(e) => onChangeAuthor(e.target.value)}
          aria-label="著者で絞り込む"
          className="rounded-lg border border-[#E7E3DC] bg-white px-3 py-2 text-sm text-[#1C1917] focus:border-[#C94A78] focus:outline-none"
        >
          <option value="">すべての著者</option>
          {allAuthors.map((a) => (
            <option key={a} value={a}>
              {a}
            </option>
          ))}
        </select>

        <select
          value={sort}
          onChange={(e) => onChangeSort(e.target.value as SortOption)}
          aria-label="並び順"
          className="rounded-lg border border-[#E7E3DC] bg-white px-3 py-2 text-sm text-[#1C1917] focus:border-[#C94A78] focus:outline-none"
        >
          <option value="">新しい順</option>
          <option value="importance_desc">重要度 高い順</option>
          <option value="importance_asc">重要度 低い順</option>
          <option value="alpha_asc">A → Z</option>
          <option value="occ_desc">用例数 多い順</option>
        </select>

        <div className="flex items-center rounded-lg border border-[#E7E3DC] bg-white p-0.5">
          <button
            type="button"
            onClick={() => onChangeViewMode('card')}
            title="カード表示"
            aria-label="カード表示"
            className={`cursor-pointer rounded-md p-1.5 transition-colors ${
              viewMode === 'card'
                ? 'bg-[#FDF2F6] text-[#C94A78]'
                : 'text-[#78716C] hover:text-[#1C1917]'
            }`}
          >
            <LayoutGrid className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => onChangeViewMode('table')}
            title="テーブル表示"
            aria-label="テーブル表示"
            className={`cursor-pointer rounded-md p-1.5 transition-colors ${
              viewMode === 'table'
                ? 'bg-[#FDF2F6] text-[#C94A78]'
                : 'text-[#78716C] hover:text-[#1C1917]'
            }`}
          >
            <List className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Interactive Tag Filter Controls */}
      {popularTags.length > 0 && (
        <div className="mb-5 flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => onChangeTag('')}
            className={`cursor-pointer rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              tag === ''
                ? 'bg-[#1C1917] text-white'
                : 'border border-[#E7E3DC] bg-white text-[#57534E] hover:border-[#C94A78] hover:text-[#1C1917]'
            }`}
          >
            すべて
          </button>
          {popularTags.map((t) => {
            const active = t === tag;
            return (
              <button
                key={t}
                type="button"
                onClick={() => onChangeTag(active ? '' : t)}
                className={`cursor-pointer rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#C94A78] text-white'
                    : 'border border-[#E7E3DC] bg-white text-[#57534E] hover:border-[#C94A78] hover:text-[#1C1917]'
                }`}
              >
                {t}
              </button>
            );
          })}
        </div>
      )}

      {/* Result Count Bar */}
      <div className="mb-3 flex items-center justify-between text-xs text-[#78716C]">
        <span className="font-data">{entries.length} 件</span>
        {hasActiveFilters && (
          <button
            type="button"
            onClick={onClearFilters}
            className="cursor-pointer font-medium text-[#C94A78] hover:underline"
          >
            絞り込みをリセット
          </button>
        )}
      </div>

      {/* Loading Skeleton */}
      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-44 rounded-xl border border-[#E7E3DC] bg-white p-5"
            >
              <div className="mb-3 h-6 w-1/3 rounded bg-[#F1EFEA]" />
              <div className="mb-2 h-4 w-4/5 rounded bg-[#F1EFEA]" />
              <div className="h-4 w-2/3 rounded bg-[#F1EFEA]" />
            </div>
          ))}
        </div>
      ) : entries.length === 0 ? (
        <div className="rounded-xl border border-[#E7E3DC] bg-white px-6 py-14 text-center">
          <p className="mb-2 text-base font-medium text-[#1C1917]">
            該当する語彙エントリが見つかりません
          </p>
          <p className="mb-5 text-sm text-[#78716C]">
            検索条件を変更するか、新しい英語表現を追加してください。
          </p>
          <div className="flex items-center justify-center gap-3">
            {hasActiveFilters && (
              <button
                type="button"
                onClick={onClearFilters}
                className="cursor-pointer rounded-lg border border-[#E7E3DC] bg-white px-4 py-2 text-sm font-medium text-[#57534E] hover:text-[#1C1917]"
              >
                条件をクリア
              </button>
            )}
            <button
              type="button"
              onClick={onOpenAdd}
              className="cursor-pointer rounded-lg bg-[#C94A78] px-4 py-2 text-sm font-semibold text-white hover:bg-[#B13B66]"
            >
              ＋ 最初の単語を追加
            </button>
          </div>
        </div>
      ) : viewMode === 'card' ? (
        /* Card Grid View */
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {entries.map((entry) => {
            const tagList = (entry.tags || '')
              .split(',')
              .map((t) => t.trim())
              .filter(Boolean);
            const snippet = entry.latest_sentence
              ? snippetText(entry.latest_sentence, entry.expression, 95)
              : null;

            return (
              <article
                key={entry.id}
                className="group flex flex-col justify-between rounded-xl border border-[#E7E3DC] bg-white p-5 transition-colors hover:border-[#C94A78]/60"
              >
                <div>
                  <div className="mb-1.5 flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onSelectEntry(entry.id)}
                      className="font-editorial cursor-pointer text-left text-xl font-semibold tracking-tight text-[#1C1917] transition-colors group-hover:text-[#C94A78]"
                    >
                      {entry.expression}
                    </button>
                    <div className="flex items-center gap-2 shrink-0">
                      {entry.occ_count > 1 && (
                        <span className="font-data text-xs text-[#9D2955]">
                          {entry.occ_count}用例
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => speakExpression(entry.expression)}
                        title="発音を聞く"
                        aria-label={`${entry.expression} の発音を聞く`}
                        className="cursor-pointer rounded-md p-1 text-[#78716C] transition-colors hover:bg-[#FDF2F6] hover:text-[#C94A78]"
                      >
                        <Volume2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  <p className="mb-2.5 text-sm leading-relaxed text-[#44403C]">
                    {entry.meaning_jp || '—'}
                  </p>

                  {snippet && (
                    <p
                      onClick={() => onSelectEntry(entry.id)}
                      className="mb-3 cursor-pointer text-[13px] italic leading-relaxed text-[#78716C]"
                    >
                      “{renderHighlightedText(snippet, entry.expression)}”
                    </p>
                  )}
                </div>

                <div className="mt-2 border-t border-[#F1EFEA] pt-3">
                  <div className="flex items-center justify-between gap-3 text-xs text-[#78716C]">
                    <span className="truncate">
                      {entry.all_sources || entry.register || '出典未入力'}
                      {entry.all_authors ? ` · ${entry.all_authors}` : ''}
                    </span>
                    {entry.importance !== null && (
                      <div className="flex items-center gap-2 shrink-0">
                        <div className="h-1 w-12 overflow-hidden rounded-full bg-[#E7E3DC]">
                          <div
                            className="h-full bg-[#C94A78]"
                            style={{width: `${Math.round(entry.importance * 100)}%`}}
                          />
                        </div>
                        <span className="font-data text-[11px] text-[#57534E]">
                          {entry.importance.toFixed(1)}
                        </span>
                      </div>
                    )}
                  </div>

                  {tagList.length > 0 && (
                    <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-[#78716C]">
                      {tagList.map((t, idx) => (
                        <React.Fragment key={t}>
                          {idx > 0 && <span aria-hidden="true">·</span>}
                          <button
                            type="button"
                            onClick={() => onChangeTag(t === tag ? '' : t)}
                            className={`cursor-pointer transition-colors hover:text-[#C94A78] ${
                              t === tag ? 'font-semibold text-[#C94A78]' : ''
                            }`}
                          >
                            {t}
                          </button>
                        </React.Fragment>
                      ))}
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        /* Table View */
        <div className="overflow-x-auto rounded-xl border border-[#E7E3DC] bg-white">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[#E7E3DC] bg-[#FAF9F7] text-xs font-semibold text-[#57534E]">
                <th className="px-4 py-3">Expression</th>
                <th className="px-4 py-3">意味</th>
                <th className="hidden md:table-cell px-4 py-3">原文</th>
                <th className="hidden sm:table-cell px-4 py-3">出典</th>
                <th className="px-4 py-3 text-right">重要度</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1EFEA]">
              {entries.map((entry) => (
                <tr
                  key={entry.id}
                  onClick={() => onSelectEntry(entry.id)}
                  className="cursor-pointer transition-colors hover:bg-[#FAF9F7]"
                >
                  <td className="px-4 py-3 font-semibold text-[#1C1917] whitespace-nowrap">
                    <span className="font-editorial text-base">{entry.expression}</span>
                    {entry.occ_count > 1 && (
                      <span className="font-data ml-2 text-xs font-normal text-[#9D2955]">
                        {entry.occ_count}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-[#44403C]">{entry.meaning_jp || '—'}</td>
                  <td className="hidden md:table-cell px-4 py-3 italic text-[#78716C]">
                    {entry.latest_sentence
                      ? renderHighlightedText(
                          snippetText(entry.latest_sentence, entry.expression, 65),
                          entry.expression,
                        )
                      : '—'}
                  </td>
                  <td className="hidden sm:table-cell px-4 py-3 text-xs text-[#78716C]">
                    {entry.all_sources || '—'}
                  </td>
                  <td className="font-data px-4 py-3 text-right text-xs text-[#57534E]">
                    {entry.importance !== null ? entry.importance.toFixed(1) : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
