import React from 'react';
import {Plus} from 'lucide-react';
import type {AppPage} from '../types';

interface HeaderProps {
  currentPage: AppPage;
  onNavigate: (page: AppPage) => void;
  onOpenAdd: () => void;
}

export const Header: React.FC<HeaderProps> = ({currentPage, onNavigate, onOpenAdd}) => {
  return (
    <header className="sticky top-0 z-30 border-b border-[#E7E3DC] bg-[#FAF9F7]/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1160px] items-center justify-between gap-8 px-6 py-4">
        <button
          type="button"
          onClick={() => onNavigate('list')}
          className="font-editorial cursor-pointer text-xl font-bold tracking-tight text-[#C94A78] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#C94A78]"
        >
          ゆずち単語
        </button>

        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#57534E]">
          <button
            type="button"
            onClick={() => onNavigate('list')}
            className={`cursor-pointer py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
              currentPage === 'list' || currentPage === 'detail' || currentPage === 'edit'
                ? 'border-[#C94A78] text-[#1C1917]'
                : 'border-transparent hover:text-[#1C1917]'
            }`}
          >
            語彙一覧
          </button>
          <button
            type="button"
            onClick={() => onNavigate('stats')}
            className={`cursor-pointer py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
              currentPage === 'stats'
                ? 'border-[#C94A78] text-[#1C1917]'
                : 'border-transparent hover:text-[#1C1917]'
            }`}
          >
            アーカイブ統計
          </button>
          <button
            type="button"
            onClick={() => onNavigate('migration')}
            className={`cursor-pointer py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
              currentPage === 'migration'
                ? 'border-[#C94A78] text-[#1C1917]'
                : 'border-transparent hover:text-[#1C1917]'
            }`}
          >
            データ移行・デプロイ
          </button>
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onOpenAdd}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#C94A78] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#B13B66] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C94A78]"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>新規追加</span>
          </button>
        </div>
      </div>
    </header>
  );
};
