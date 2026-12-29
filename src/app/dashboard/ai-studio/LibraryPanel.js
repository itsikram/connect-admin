'use client';

import { Chips, StatusBadge, ItemMedia, KIND_META, Spinner, secondaryButton } from './ui';

const STATUS_FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'busy', label: 'In progress' },
  { id: 'awaiting', label: 'Needs video' },
  { id: 'ready', label: 'Ready' },
  { id: 'scheduled', label: 'In line' },
  { id: 'published', label: 'Published' },
  { id: 'failed', label: 'Failed' },
];
const KIND_FILTERS = [{ id: 'all', label: 'All types' }, ...Object.entries(KIND_META).map(([id, m]) => ({ id, label: `${m.emoji} ${m.label}` }))];

export function ItemCard({ item, onOpen }) {
  return (
    <button
      type="button"
      onClick={() => onOpen(item)}
      className="group flex w-full flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md dark:border-gray-700 dark:bg-gray-800"
    >
      <div className="relative">
        <ItemMedia item={item} className="aspect-[4/5]" />
        <span className="absolute left-2 top-2 rounded-full bg-black/55 px-2 py-0.5 text-xs font-medium text-white backdrop-blur">
          {KIND_META[item.kind]?.emoji} {KIND_META[item.kind]?.label}
        </span>
        {item.kind === 'video' && item.videoUrl && (
          <span className="absolute inset-0 flex items-center justify-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-white/85 text-lg text-gray-900 shadow-lg transition group-hover:scale-110">▶</span>
          </span>
        )}
        {item.images?.length > 1 && item.kind === 'image' && (
          <span className="absolute right-2 top-2 rounded-full bg-black/55 px-2 py-0.5 text-xs font-medium text-white">{item.images.length} images</span>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-1.5 p-3">
        <div className="flex items-center justify-between gap-2">
          <StatusBadge item={item} />
          <span className="text-[11px] text-gray-400">{new Date(item.createdAt).toLocaleDateString()}</span>
        </div>
        <p className="line-clamp-1 text-sm font-semibold text-gray-900 dark:text-white">{item.title || item.prompt}</p>
        <p className="line-clamp-2 text-xs text-gray-600 dark:text-gray-300">{item.status === 'failed' ? item.error : item.caption || item.stage || 'Writing…'}</p>
      </div>
    </button>
  );
}

export default function LibraryPanel({ items, loading, filters, onFilters, onOpen, onPublishAll, publishing }) {
  const readyCount = items.filter((item) => item.status === 'ready').length;
  const visible = items.filter((item) => {
    if (filters.kind !== 'all' && item.kind !== filters.kind) return false;
    if (filters.status === 'busy') return item.status === 'generating' || item.status === 'processing';
    return filters.status === 'all' || item.status === filters.status;
  });
  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <Chips small value={filters.status} onChange={(status) => onFilters({ ...filters, status })} options={STATUS_FILTERS} />
        <Chips small value={filters.kind} onChange={(kind) => onFilters({ ...filters, kind })} options={KIND_FILTERS} />
      </div>
      {readyCount > 1 && (
        <div className="flex items-center justify-between gap-2 rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-100">
          <span>{readyCount} pieces are ready to publish.</span>
          <button type="button" className={secondaryButton} disabled={publishing} onClick={onPublishAll}>
            {publishing ? <Spinner /> : '🚀'} Publish all ready
          </button>
        </div>
      )}
      {loading && !items.length ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="aspect-[4/6] animate-pulse rounded-2xl bg-gray-200 dark:bg-gray-700" />
          ))}
        </div>
      ) : visible.length ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {visible.map((item) => (
            <ItemCard key={item.id} item={item} onOpen={onOpen} />
          ))}
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-gray-300 p-10 text-center text-sm text-gray-500 dark:border-gray-600">
          Nothing here yet. Create your first piece on the Create tab.
        </div>
      )}
    </div>
  );
}
