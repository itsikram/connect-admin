'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import AdminSidebar from '../../../components/AdminSidebar';
import ProtectedRoute from '../../../components/ProtectedRoute';
import api from '../../../lib/api';
import CreatePanel from './CreatePanel';
import LibraryPanel, { ItemCard } from './LibraryPanel';
import SettingsPanel from './SettingsPanel';
import ItemEditor from './ItemEditor';
import PacksCard from './PacksCard';
import FreeContentPanel from './FreeContentPanel';
import { PROVIDER_META, errorText, isBusy } from './ui';

const TABS = [
  { id: 'create', label: '✨ Create' },
  { id: 'free', label: '🌍 Free' },
  { id: 'library', label: '🗂️ Library' },
  { id: 'settings', label: '⚙️ Settings' },
];

export default function AIStudioPage() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [tab, setTab] = useState('create');
  const [settings, setSettings] = useState(null);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({ status: 'all', kind: 'all' });
  const [openId, setOpenId] = useState(null);
  const [notice, setNotice] = useState('');
  const [publishing, setPublishing] = useState(false);
  const itemsRef = useRef(items);
  itemsRef.current = items;

  const upsert = useCallback((item) => {
    if (!item?.id) return;
    setItems((list) => (list.some((x) => x.id === item.id) ? list.map((x) => (x.id === item.id ? item : x)) : [item, ...list]));
  }, []);

  useEffect(() => {
    api
      .get('/ai-studio/settings')
      .then((r) => {
        setSettings(r.data);
        const c = r.data?.configured || {};
        if (!c.claude && !c.gemini && !c.heygen) setTab('settings');
      })
      .catch((e) => setNotice(errorText(e, 'Could not load AI Studio settings')));
    api
      .get('/ai-studio/items')
      .then((r) => setItems(Array.isArray(r.data) ? r.data : []))
      .catch((e) => setNotice(errorText(e, 'Could not load the library')))
      .finally(() => setLoading(false));
  }, []);

  // Follow items that are still being written / rendered
  useEffect(() => {
    const timer = setInterval(async () => {
      const busy = itemsRef.current.filter(isBusy).slice(0, 6);
      if (!busy.length || document.hidden) return;
      const results = await Promise.allSettled(busy.map((item) => api.get(`/ai-studio/items/${item.id}`)));
      results.forEach((result, index) => {
        if (result.status === 'fulfilled' && result.value.data) upsert(result.value.data);
        else if (result.reason?.response?.status === 404) setItems((list) => list.filter((x) => x.id !== busy[index].id));
      });
    }, 4000);
    return () => clearInterval(timer);
  }, [upsert]);

  const publishAllReady = async () => {
    const ready = items.filter((x) => x.status === 'ready');
    if (!ready.length || !window.confirm(`Publish ${ready.length} ready pieces now? Images and text go to the feed, videos to Watch.`)) return;
    setPublishing(true);
    let done = 0;
    const failed = [];
    for (const item of ready) {
      try {
        upsert((await api.post(`/ai-studio/items/${item.id}/publish`, {})).data);
        done += 1;
      } catch (e) {
        failed.push(`${item.title}: ${errorText(e)}`);
      }
    }
    setPublishing(false);
    setNotice(`Published ${done} of ${ready.length}.${failed.length ? ` Failed — ${failed.join('; ')}` : ''}`);
  };

  const openItem = items.find((x) => x.id === openId);
  const inProgress = items.filter(isBusy);
  const recent = items.slice(0, 4);

  return (
    <ProtectedRoute>
      <div className="flex min-h-screen bg-gray-50 dark:bg-gray-900">
        <AdminSidebar sidebarOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
        {sidebarOpen && <div className="fixed inset-0 z-40 bg-black/40 lg:hidden" onClick={() => setSidebarOpen(false)} />}
        <main className="min-w-0 flex-1 p-3 text-gray-900 sm:p-6 lg:p-8 dark:text-gray-100">
          <div className="mx-auto max-w-6xl">
            <div className="relative mb-5 overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-600 via-violet-600 to-fuchsia-500 p-5 text-white shadow-lg sm:p-7">
              <div className="pointer-events-none absolute -right-10 -top-16 h-56 w-56 rounded-full bg-white/10 blur-2xl" />
              <div className="pointer-events-none absolute -bottom-20 left-1/3 h-48 w-48 rounded-full bg-sky-300/20 blur-2xl" />
              <div className="relative flex items-start gap-3">
                <button type="button" className="rounded-lg bg-white/15 px-2.5 py-1.5 text-sm lg:hidden" onClick={() => setSidebarOpen(true)} aria-label="Open menu">
                  ☰
                </button>
                <div className="min-w-0 flex-1">
                  <h1 className="text-2xl font-bold sm:text-3xl">AI Content Studio</h1>
                  <p className="mt-1 max-w-2xl text-sm text-white/85">
                    Turn an idea into scroll-stopping images, presenter videos and posts for Connect — written by Claude or Gemini, painted by Gemini, presented by HeyGen.
                  </p>
                </div>
              </div>
              <div className="relative mt-4 flex flex-wrap gap-2">
                {Object.entries(PROVIDER_META).map(([id, meta]) => {
                  const on = settings?.configured?.[id];
                  return (
                    <span key={id} className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${on ? 'bg-white/20' : 'bg-black/20 text-white/70'}`} title={meta.role}>
                      <span className={`h-2 w-2 rounded-full ${on ? 'bg-emerald-300' : 'bg-white/40'}`} />
                      {meta.label} {on ? 'connected' : 'not set'}
                    </span>
                  );
                })}
              </div>
            </div>

            <div className="mb-5 flex gap-1 rounded-2xl bg-white p-1 shadow-sm dark:bg-gray-800">
              {TABS.map((t) => (
                <button
                  type="button"
                  key={t.id}
                  onClick={() => setTab(t.id)}
                  className={`flex-1 rounded-xl px-3 py-2 text-sm font-semibold transition ${tab === t.id ? 'bg-indigo-600 text-white shadow' : 'text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-700'}`}
                >
                  {t.label}
                  {t.id === 'library' && items.length > 0 && <span className="ml-1 text-xs opacity-80">({items.length})</span>}
                </button>
              ))}
            </div>

            {notice && (
              <div className="mb-4 flex items-start justify-between gap-3 rounded-lg bg-indigo-50 p-3 text-sm text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-200">
                <span>{notice}</span>
                <button type="button" onClick={() => setNotice('')} aria-label="Dismiss">
                  ✕
                </button>
              </div>
            )}

            {/* Kept mounted so a half-filled form survives a tab switch */}
            <div className={tab === 'create' ? '' : 'hidden'}>
              <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
                <CreatePanel
                  settings={settings}
                  onOpenSettings={() => setTab('settings')}
                  onSettingsChange={setSettings}
                  onCreated={(item) => {
                    upsert(item);
                    setNotice(`Started “${item.title}”. Follow it under “In progress” — you can keep creating while it works.`);
                  }}
                />
                <aside className="space-y-3">
                  <PacksCard
                    disabled={!settings?.configured?.gemini || !(settings?.configured?.claude || settings?.configured?.gemini)}
                    onError={setNotice}
                    onCreated={(created, pack) => {
                      created.slice().reverse().forEach(upsert);
                      setNotice(`Generating “${pack.title}” — ${created.length} pieces. They appear in the library as they finish.`);
                    }}
                  />
                  <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-200">{inProgress.length ? `In progress (${inProgress.length})` : 'Recent'}</h3>
                  <div className="grid grid-cols-2 gap-3 lg:grid-cols-1">
                    {(inProgress.length ? inProgress : recent).slice(0, 4).map((item) => (
                      <ItemCard key={item.id} item={item} onOpen={(x) => setOpenId(x.id)} />
                    ))}
                  </div>
                  {!items.length && !loading && <p className="rounded-2xl border border-dashed border-gray-300 p-6 text-center text-xs text-gray-500 dark:border-gray-600">Your creations show up here.</p>}
                  {items.length > 4 && (
                    <button type="button" className="w-full text-center text-xs font-semibold text-indigo-600 dark:text-indigo-300" onClick={() => setTab('library')}>
                      See all in the library →
                    </button>
                  )}
                </aside>
              </div>
            </div>

            {tab === 'free' && <FreeContentPanel onImported={(created) => created.slice().reverse().forEach(upsert)} />}

            {tab === 'library' && (
              <LibraryPanel
                items={items}
                loading={loading}
                filters={filters}
                onFilters={setFilters}
                onOpen={(item) => setOpenId(item.id)}
                onPublishAll={publishAllReady}
                publishing={publishing}
              />
            )}

            {tab === 'settings' && <SettingsPanel settings={settings} onSaved={setSettings} />}
          </div>
        </main>
      </div>
      {openItem && (
        <ItemEditor
          item={openItem}
          heygenConfigured={Boolean(settings?.configured?.heygen)}
          onChange={upsert}
          onClose={() => setOpenId(null)}
          onRemoved={(id) => {
            setItems((list) => list.filter((x) => x.id !== id));
            setOpenId(null);
          }}
        />
      )}
    </ProtectedRoute>
  );
}
