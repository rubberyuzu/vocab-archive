import type {
  FiltersAndStats,
  SortOption,
  VocabEntryDetail,
  VocabEntrySummary,
} from './types';

const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');

function apiUrl(path: string): string {
  return `${API_BASE}${path}`;
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(apiUrl(path), {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers || {}),
    },
  });
  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    throw new Error(
      'APIサーバーに接続できません。GitHub Pages上で実行中の場合は、移行先のサーバーURL（VITE_API_URL）を設定してください。',
    );
  }
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error || `HTTP ${res.status}`);
  }
  return data as T;
}

export async function fetchEntries(params: {
  q?: string;
  tag?: string;
  source?: string;
  author?: string;
  sort?: SortOption;
}): Promise<VocabEntrySummary[]> {
  const sp = new URLSearchParams();
  if (params.q) sp.set('q', params.q);
  if (params.tag) sp.set('tag', params.tag);
  if (params.source) sp.set('source', params.source);
  if (params.author) sp.set('author', params.author);
  if (params.sort) sp.set('sort', params.sort);
  const qs = sp.toString();
  const res = await requestJson<{entries: VocabEntrySummary[]}>(
    `/api/entries${qs ? `?${qs}` : ''}`,
  );
  return res.entries;
}

export async function fetchFiltersAndStats(): Promise<FiltersAndStats> {
  return requestJson<FiltersAndStats>('/api/filters');
}

export async function fetchEntryDetail(id: number): Promise<VocabEntryDetail> {
  const res = await requestJson<{entry: VocabEntryDetail}>(`/api/entries/${id}`);
  return res.entry;
}

export async function createEntry(payload: {
  expression: string;
  source: string;
  author: string;
  original_sentence: string;
  memo: string;
}): Promise<{merged: boolean; message: string; entry: VocabEntryDetail}> {
  return requestJson('/api/entries', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateEntry(
  id: number,
  payload: Partial<VocabEntryDetail>,
): Promise<VocabEntryDetail> {
  const res = await requestJson<{entry: VocabEntryDetail}>(`/api/entries/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
  return res.entry;
}

export async function updateNotes(id: number, notes: string): Promise<VocabEntryDetail> {
  const res = await requestJson<{entry: VocabEntryDetail}>(`/api/entries/${id}/notes`, {
    method: 'PATCH',
    body: JSON.stringify({notes}),
  });
  return res.entry;
}

export async function deleteEntry(id: number): Promise<void> {
  await requestJson(`/api/entries/${id}`, {method: 'DELETE'});
}

export async function addOccurrence(
  entryId: number,
  payload: {original_sentence: string; source: string; author: string},
): Promise<VocabEntryDetail> {
  const res = await requestJson<{entry: VocabEntryDetail}>(`/api/entries/${entryId}/occurrences`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return res.entry;
}

export async function updateOccurrence(
  occId: number,
  payload: {original_sentence: string; source: string; author: string},
): Promise<VocabEntryDetail> {
  const res = await requestJson<{entry: VocabEntryDetail}>(`/api/occurrences/${occId}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
  return res.entry;
}

export async function deleteOccurrence(occId: number): Promise<VocabEntryDetail> {
  const res = await requestJson<{entry: VocabEntryDetail}>(`/api/occurrences/${occId}`, {
    method: 'DELETE',
  });
  return res.entry;
}

export async function exportArchive(): Promise<{
  version: number;
  exported_at: string;
  entries: VocabEntryDetail[];
}> {
  return requestJson('/api/export');
}

export async function importArchive(
  entries: unknown[],
): Promise<{ok: boolean; inserted: number; merged: number}> {
  return requestJson('/api/import', {
    method: 'POST',
    body: JSON.stringify({entries}),
  });
}
