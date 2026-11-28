import React from 'react';
import type {FiltersAndStats} from '../types';

interface StatsViewProps {
  data: FiltersAndStats | null;
  onFilterBySource: (source: string) => void;
  onFilterByAuthor: (author: string) => void;
  onFilterByTag: (tag: string) => void;
}

export const StatsView: React.FC<StatsViewProps> = ({
  data,
  onFilterBySource,
  onFilterByAuthor,
  onFilterByTag,
}) => {
  if (!data) {
    return (
      <div className="rounded-xl border border-[#E7E3DC] bg-white p-8 text-center text-sm text-[#78716C]">
        統計データを読み込み中です…
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-editorial text-2xl font-bold text-[#1C1917]">アーカイブ統計</h1>
        <p className="mt-1 text-sm text-[#78716C]">
          登録された語彙・用例・出典作品・タグの分布を確認できます。クリックすると該当エントリを絞り込みます。
        </p>
      </div>

      {/* Top KPI Summary Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-[#E7E3DC] bg-white p-5">
          <p className="text-xs font-semibold text-[#78716C]">登録表現数</p>
          <p className="font-data mt-2 text-3xl font-semibold text-[#1C1917]">
            {data.stats.totalEntries}
          </p>
        </div>
        <div className="rounded-xl border border-[#E7E3DC] bg-white p-5">
          <p className="text-xs font-semibold text-[#78716C]">総用例数</p>
          <p className="font-data mt-2 text-3xl font-semibold text-[#1C1917]">
            {data.stats.totalOccurrences}
          </p>
        </div>
        <div className="rounded-xl border border-[#E7E3DC] bg-white p-5">
          <p className="text-xs font-semibold text-[#78716C]">平均重要度</p>
          <p className="font-data mt-2 text-3xl font-semibold text-[#C94A78]">
            {data.stats.avgImportance.toFixed(2)}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Top Sources */}
        <section className="rounded-xl border border-[#E7E3DC] bg-white p-5">
          <h2 className="mb-3 text-sm font-semibold text-[#1C1917]">出典作品（Source）</h2>
          {data.sourceCounts.length === 0 ? (
            <p className="text-sm text-[#A8A29E]">出典がまだ登録されていません。</p>
          ) : (
            <ul className="divide-y divide-[#F1EFEA]">
              {data.sourceCounts.map((item) => (
                <li key={item.name} className="flex items-center justify-between py-2.5 text-sm">
                  <button
                    type="button"
                    onClick={() => onFilterBySource(item.name)}
                    className="cursor-pointer text-left font-medium text-[#1C1917] hover:text-[#C94A78] hover:underline"
                  >
                    {item.name}
                  </button>
                  <span className="font-data text-xs text-[#78716C]">{item.count}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Top Authors */}
        <section className="rounded-xl border border-[#E7E3DC] bg-white p-5">
          <h2 className="mb-3 text-sm font-semibold text-[#1C1917]">著者（Author）</h2>
          {data.authorCounts.length === 0 ? (
            <p className="text-sm text-[#A8A29E]">著者がまだ登録されていません。</p>
          ) : (
            <ul className="divide-y divide-[#F1EFEA]">
              {data.authorCounts.map((item) => (
                <li key={item.name} className="flex items-center justify-between py-2.5 text-sm">
                  <button
                    type="button"
                    onClick={() => onFilterByAuthor(item.name)}
                    className="cursor-pointer text-left font-medium text-[#1C1917] hover:text-[#C94A78] hover:underline"
                  >
                    {item.name}
                  </button>
                  <span className="font-data text-xs text-[#78716C]">{item.count}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Register Breakdown */}
        <section className="rounded-xl border border-[#E7E3DC] bg-white p-5">
          <h2 className="mb-3 text-sm font-semibold text-[#1C1917]">語域（Register）分布</h2>
          {data.stats.registers.length === 0 ? (
            <p className="text-sm text-[#A8A29E]">データがありません。</p>
          ) : (
            <ul className="divide-y divide-[#F1EFEA]">
              {data.stats.registers.map((item) => (
                <li key={item.name} className="flex items-center justify-between py-2.5 text-sm">
                  <span className="text-[#44403C]">{item.name}</span>
                  <span className="font-data text-xs text-[#78716C]">{item.count}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* All Tags */}
        <section className="rounded-xl border border-[#E7E3DC] bg-white p-5">
          <h2 className="mb-3 text-sm font-semibold text-[#1C1917]">タグ一覧</h2>
          {data.tagCounts.length === 0 ? (
            <p className="text-sm text-[#A8A29E]">タグがありません。</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {data.tagCounts.map((item) => (
                <button
                  key={item.name}
                  type="button"
                  onClick={() => onFilterByTag(item.name)}
                  className="cursor-pointer rounded-md border border-[#E7E3DC] bg-[#FAF9F7] px-2.5 py-1 text-xs text-[#44403C] transition-colors hover:border-[#C94A78] hover:text-[#C94A78]"
                >
                  {item.name} <span className="font-data text-[#78716C]">({item.count})</span>
                </button>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
