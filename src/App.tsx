import {useCallback, useEffect, useState} from 'react';
import {BookOpen, Plus} from 'lucide-react';
import {fetchEntries, fetchEntryDetail, fetchFiltersAndStats} from './api';
import {AddEntryPanel} from './components/AddEntryPanel';
import {EntryDetail} from './components/EntryDetail';
import {EntryEditForm} from './components/EntryEditForm';
import {EntryList} from './components/EntryList';
import {Header} from './components/Header';
import {MigrationView} from './components/MigrationView';
import {StatsView} from './components/StatsView';
import type {
  AppPage,
  FiltersAndStats,
  SortOption,
  ViewMode,
  VocabEntryDetail,
  VocabEntrySummary,
} from './types';

const VIEW_STORAGE_KEY = 'vocab_view';

export default function App() {
  const [page, setPage] = useState<AppPage>('list');
  const [addOpen, setAddOpen] = useState(false);

  const [entries, setEntries] = useState<VocabEntrySummary[]>([]);
  const [filtersData, setFiltersData] = useState<FiltersAndStats | null>(null);
  const [loadingList, setLoadingList] = useState(true);

  const [selectedEntry, setSelectedEntry] = useState<VocabEntryDetail | null>(null);

  const [q, setQ] = useState('');
  const [tag, setTag] = useState('');
  const [source, setSource] = useState('');
  const [author, setAuthor] = useState('');
  const [sort, setSort] = useState<SortOption>('');
  const [viewMode, setViewMode] = useState<ViewMode>(() => {
    const saved = typeof window !== 'undefined' ? localStorage.getItem(VIEW_STORAGE_KEY) : null;
    return saved === 'table' ? 'table' : 'card';
  });

  const [notice, setNotice] = useState<{type: 'success' | 'error'; text: string} | null>(null);

  const notify = useCallback((type: 'success' | 'error', text: string) => {
    setNotice({type, text});
  }, []);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 5000);
    return () => clearTimeout(timer);
  }, [notice]);

  const loadListAndFilters = useCallback(async () => {
    setLoadingList(true);
    try {
      const [list, meta] = await Promise.all([
        fetchEntries({q, tag, source, author, sort}),
        fetchFiltersAndStats(),
      ]);
      setEntries(list);
      setFiltersData(meta);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'データの取得に失敗しました');
    } finally {
      setLoadingList(false);
    }
  }, [q, tag, source, author, sort, notify]);

  useEffect(() => {
    loadListAndFilters();
  }, [loadListAndFilters]);

  const handleOpenEntry = async (id: number) => {
    try {
      const detail = await fetchEntryDetail(id);
      setSelectedEntry(detail);
      setPage('detail');
      window.scrollTo({top: 0, behavior: 'smooth'});
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'エントリの取得に失敗しました');
    }
  };

  const handleChangeViewMode = (mode: ViewMode) => {
    setViewMode(mode);
    localStorage.setItem(VIEW_STORAGE_KEY, mode);
  };

  const handleOpenAdd = () => {
    setPage('list');
    setAddOpen(true);
    setTimeout(() => {
      document.getElementById('add-section')?.scrollIntoView({behavior: 'smooth', block: 'start'});
      document.getElementById('add-expression')?.focus();
    }, 60);
  };

  return (
    <div className="min-h-screen bg-[#FAF9F7] pb-20 md:pb-10 text-[#1C1917]">
      <Header
        currentPage={page}
        onNavigate={(next) => {
          setPage(next);
          window.scrollTo({top: 0, behavior: 'smooth'});
        }}
        onOpenAdd={handleOpenAdd}
      />

      <main className="mx-auto max-w-[1160px] px-4 py-6 sm:px-6 sm:py-8">
        {notice && (
          <div
            role="status"
            className={`mb-5 flex items-center justify-between rounded-lg border px-4 py-3 text-sm ${
              notice.type === 'error'
                ? 'border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]'
                : 'border-[#F3C6D6] bg-[#FDF2F6] text-[#9D2955]'
            }`}
          >
            <span>{notice.text}</span>
            <button
              type="button"
              onClick={() => setNotice(null)}
              className="ml-4 cursor-pointer text-xs font-semibold hover:underline"
            >
              閉じる
            </button>
          </div>
        )}

        {page === 'list' && (
          <>
            <AddEntryPanel
              isOpen={addOpen}
              onToggleOpen={() => setAddOpen((prev) => !prev)}
              onCreated={(res) => {
                notify('success', res.message);
                setAddOpen(false);
                loadListAndFilters();
              }}
              onNotify={notify}
            />

            <EntryList
              entries={entries}
              loading={loadingList}
              q={q}
              tag={tag}
              source={source}
              author={author}
              sort={sort}
              viewMode={viewMode}
              popularTags={filtersData?.popularTags || []}
              allSources={filtersData?.sources || []}
              allAuthors={filtersData?.authors || []}
              onChangeQ={setQ}
              onChangeTag={setTag}
              onChangeSource={setSource}
              onChangeAuthor={setAuthor}
              onChangeSort={setSort}
              onChangeViewMode={handleChangeViewMode}
              onClearFilters={() => {
                setQ('');
                setTag('');
                setSource('');
                setAuthor('');
                setSort('');
              }}
              onSelectEntry={handleOpenEntry}
              onOpenAdd={handleOpenAdd}
            />
          </>
        )}

        {page === 'detail' && selectedEntry && (
          <EntryDetail
            entry={selectedEntry}
            onBack={() => {
              setPage('list');
              loadListAndFilters();
            }}
            onEdit={() => setPage('edit')}
            onSelectTag={(selectedTag) => {
              setTag(selectedTag);
              setPage('list');
            }}
            onUpdated={(updated) => {
              setSelectedEntry(updated);
              loadListAndFilters();
            }}
            onDeleted={() => {
              setSelectedEntry(null);
              setPage('list');
              loadListAndFilters();
            }}
            onNotify={notify}
          />
        )}

        {page === 'edit' && selectedEntry && (
          <EntryEditForm
            entry={selectedEntry}
            onCancel={() => setPage('detail')}
            onSaved={(updated) => {
              setSelectedEntry(updated);
              setPage('detail');
              loadListAndFilters();
            }}
            onNotify={notify}
          />
        )}

        {page === 'stats' && (
          <StatsView
            data={filtersData}
            onFilterBySource={(s) => {
              setSource(s);
              setPage('list');
            }}
            onFilterByAuthor={(a) => {
              setAuthor(a);
              setPage('list');
            }}
            onFilterByTag={(t) => {
              setTag(t);
              setPage('list');
            }}
          />
        )}

        {page === 'migration' && (
          <MigrationView onImported={loadListAndFilters} onNotify={notify} />
        )}
      </main>

      {/* Mobile Bottom Nav (compact <= 56px, under 15% mobile viewport height) */}
      <nav className="fixed bottom-0 left-0 right-0 z-30 flex h-14 items-center border-t border-[#E7E3DC] bg-white/95 backdrop-blur-md md:hidden">
        <button
          type="button"
          onClick={() => {
            setPage('list');
            window.scrollTo({top: 0, behavior: 'smooth'});
          }}
          className={`flex flex-1 cursor-pointer flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
            page === 'list' || page === 'detail' ? 'text-[#C94A78]' : 'text-[#78716C]'
          }`}
        >
          <BookOpen className="h-4 w-4" aria-hidden="true" />
          <span>一覧</span>
        </button>
        <button
          type="button"
          onClick={handleOpenAdd}
          className="flex flex-1 cursor-pointer flex-col items-center justify-center gap-0.5 text-[11px] font-semibold text-[#C94A78]"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>追加</span>
        </button>
      </nav>
    </div>
  );
}
