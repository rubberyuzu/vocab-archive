export interface Occurrence {
  id: number;
  expression_id: number;
  original_sentence: string | null;
  source: string | null;
  author: string | null;
  created_at: string;
}

export interface VocabEntrySummary {
  id: number;
  expression: string;
  meaning_jp: string | null;
  nuance_jp: string | null;
  register: string | null;
  collocations: string | null;
  example_sentences: string | null;
  genre: string | null;
  literary_usage: string | null;
  importance: number | null;
  tags: string | null;
  memo: string | null;
  notes: string | null;
  dict_definition: string | null;
  dict_source: string | null;
  synonyms: string | null;
  word_family: string | null;
  created_at: string;
  all_sources: string | null;
  all_authors: string | null;
  latest_sentence: string | null;
  occ_count: number;
}

export interface VocabEntryDetail {
  id: number;
  expression: string;
  meaning_jp: string | null;
  nuance_jp: string | null;
  register: string | null;
  collocations: string | null;
  example_sentences: string | null;
  genre: string | null;
  literary_usage: string | null;
  importance: number | null;
  tags: string | null;
  memo: string | null;
  notes: string | null;
  dict_definition: string | null;
  dict_source: string | null;
  synonyms: string | null;
  word_family: string | null;
  created_at: string;
  occurrences: Occurrence[];
}

export interface CountItem {
  name: string;
  count: number;
}

export interface FiltersAndStats {
  popularTags: string[];
  tagCounts: CountItem[];
  sources: string[];
  sourceCounts: CountItem[];
  authors: string[];
  authorCounts: CountItem[];
  stats: {
    totalEntries: number;
    totalOccurrences: number;
    avgImportance: number;
    registers: CountItem[];
  };
}

export type SortOption = '' | 'importance_desc' | 'importance_asc' | 'alpha_asc' | 'occ_desc';
export type ViewMode = 'card' | 'table';
export type AppPage = 'list' | 'detail' | 'edit' | 'stats' | 'migration';
