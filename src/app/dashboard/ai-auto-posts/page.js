'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import AdminSidebar from '../../../components/AdminSidebar';
import ProtectedRoute from '../../../components/ProtectedRoute';
import api from '../../../lib/api';
import { Spinner, secondaryButton } from '../ai-studio/ui';
import AutomationPanel from './AutomationPanel';
import BriefForm, { BLANK_BRIEF } from './BriefForm';
import PostEditor from './PostEditor';
import { Choices, Notice, Pictures, Status, messageOf, stageText } from './parts';

const TABS = [
  { id: 'create', label: 'Create' },
  { id: 'posts', label: 'Posts' },
  { id: 'automation', label: 'Schedule' },
];
const FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'draft', label: 'Drafts' },
  { id: 'published', label: 'Published' },
  { id: 'failed', label: 'Failed' },
];
const POLL_MS = 3000;

function PostCard({ item, onOpen, onRetry, onDelete }) {
  const busy = item.status === 'generating';
  const words = item.caption || item.brief?.idea || item.topic;
  return (
    <article className="flex flex-col overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm transition hover:border-gray-400 dark:border-gray-700 dark:bg-gray-800 dark:hover:border-gray-500">
      <button type="button" onClick={onOpen} disabled={item.status === 'failed' && !item.caption} className="flex flex-1 flex-col text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-indigo-500">
        {item.images.length > 0 && (
          <span className="block w-full">
            <Pictures images={item.images} ratio={item.brief?.aspectRatio || '1:1'} busy={busy} compact />
          </span>
        )}
        <span className="flex w-full flex-1 flex-col gap-2 p-3">
          <span className="flex items-start justify-between gap-2">
            <span className="line-clamp-2 text-sm font-semibold text-gray-900 dark:text-white">{item.topic}</span>
            <Status item={item} />
          </span>
          {busy ? (
            <span className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-300">
              <Spinner /> {stageText(item)}
            </span>
          ) : item.status === 'failed' ? (
            <span className="text-sm text-red-700 dark:text-red-200">{item.error}</span>
          ) : (
            <span className={`text-sm text-gray-600 dark:text-gray-300 ${item.images.length ? 'line-clamp-3' : 'line-clamp-[10]'}`}>{words}</span>
          )}
        </span>
      </button>
      {item.status === 'failed' && (
        <span className="flex gap-2 px-3 pb-3">
          <button type="button" className={secondaryButton} onClick={onRetry}>
            Try again
          </button>
          <button type="button" className={secondaryButton} onClick={onDelete}>
            Delete
          </button>
        </span>
      )}
    </article>
  );
}

const grid = 'grid grid-cols-[repeat(auto-fill,minmax(15rem,1fr))] items-start gap-4';

export default function AIPostsPage() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [tab, setTab] = useState('create');
  const [options, setOptions] = useState(null);
  const [config, setConfig] = useState(null);
  const [items, setItems] = useState([]);
  const [brief, setBrief] = useState(BLANK_BRIEF);
  const [batch, setBatch] = useState([]);
  const [filter, setFilter] = useState('all');
  const [openId, setOpenId] = useState(null);
  const [notice, setNotice] = useState('');
  const itemsRef = useRef(items);
  itemsRef.current = items;

  const upsert = useCallback((list) => {
    setItems((now) => {
      const byId = new Map(list.map((item) => [item.id, item]));
      const kept = now.map((item) => byId.get(item.id) || item);
      return [...list.filter((item) => !now.some((old) => old.id === item.id)), ...kept];
    });
  }, []);
  const load = useCallback(async () => {
    setNotice('');
    try {
      const [choices, settings, history] = await Promise.all([api.get('/ai-auto-post/options'), api.get('/ai-auto-post/config'), api.get('/ai-auto-post/history')]);
      setOptions(choices.data);
      setConfig(settings.data);
      setItems(history.data);
    } catch (e) {
      setNotice(messageOf(e, 'The page could not be loaded.'));
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  // Follow posts that are still being made
  useEffect(() => {
    const timer = setInterval(async () => {
      const working = itemsRef.current.filter((item) => item.status === 'generating').slice(0, 6);
      if (!working.length || document.hidden) return;
      const answers = await Promise.allSettled(working.map((item) => api.get(`/ai-auto-post/items/${item.id}`)));
      upsert(answers.filter((answer) => answer.status === 'fulfilled').map((answer) => answer.value.data));
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [upsert]);

  const retry = async (item) => {
    try {
      upsert([(await api.post(`/ai-auto-post/${item.id}/regenerate`, {})).data]);
    } catch (e) {
      setNotice(messageOf(e));
    }
  };
  const forget = useCallback((id) => {
    setItems((now) => now.filter((item) => item.id !== id));
    setOpenId(null);
  }, []);
  // Only for failed posts, which hold nothing worth asking about
  const remove = async (item) => {
    try {
      await api.delete(`/ai-auto-post/${item.id}`);
      forget(item.id);
    } catch (e) {
      setNotice(messageOf(e));
    }
  };
  const card = (item) => <PostCard key={item.id} item={item} onOpen={() => setOpenId(item.id)} onRetry={() => retry(item)} onDelete={() => remove(item)} />;

  const open = items.find((item) => item.id === openId);
  const newest = batch.length ? items.filter((item) => batch.includes(item.id)) : items.filter((item) => item.status !== 'failed').slice(0, 4);
  const shown = items.filter((item) => filter === 'all' || item.status === filter);
  const drafts = items.filter((item) => item.status === 'draft').length;

  return (
    <ProtectedRoute>
      <div className="flex min-h-screen bg-gray-50 dark:bg-gray-900">
        <AdminSidebar sidebarOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
        <main className="min-w-0 flex-1 p-3 text-gray-900 sm:p-6 lg:p-8 dark:text-gray-100">
          <div className="mx-auto max-w-7xl">
            <header className="mb-4 flex items-start gap-3">
              <button type="button" className="rounded-lg border border-gray-300 bg-white px-2.5 py-1.5 text-sm lg:hidden dark:border-gray-600 dark:bg-gray-700" onClick={() => setSidebarOpen(true)} aria-label="Open menu">
                ☰
              </button>
              <div>
                <h1 className="text-2xl font-bold">AI Posts</h1>
                <p className="mt-0.5 text-sm text-gray-600 dark:text-gray-300">Write a short brief and get a finished post: the text and a designed picture. Check it, change it, publish it.</p>
              </div>
            </header>

            <nav className="mb-5 flex gap-1 border-b border-gray-200 dark:border-gray-700" aria-label="AI Posts">
              {TABS.map(({ id, label }) => (
                <button
                  type="button"
                  key={id}
                  aria-current={tab === id ? 'page' : undefined}
                  onClick={() => setTab(id)}
                  className={`-mb-px border-b-2 px-4 py-2 text-sm font-semibold ${
                    tab === id ? 'border-indigo-600 text-indigo-700 dark:border-indigo-400 dark:text-indigo-200' : 'border-transparent text-gray-600 hover:text-gray-900 dark:text-gray-300 dark:hover:text-white'
                  }`}
                >
                  {label}
                  {id === 'posts' && drafts > 0 && <span className="ml-1.5 rounded-full bg-gray-200 px-1.5 py-0.5 text-xs dark:bg-gray-700">{drafts}</span>}
                </button>
              ))}
            </nav>

            {notice && (
              <div className="mb-4">
                <Notice onClose={() => setNotice('')}>{notice}</Notice>
              </div>
            )}
            {!options &&
              (notice ? (
                <button type="button" className={secondaryButton} onClick={load}>
                  Try again
                </button>
              ) : (
                <p className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-300">
                  <Spinner /> Loading…
                </p>
              ))}

            {options && (
              <>
                {/* Kept in the page so a half-written brief survives a look at another tab */}
                <div className={tab === 'create' ? 'grid gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]' : 'hidden'}>
                  <BriefForm
                    options={options}
                    brief={brief}
                    onChange={setBrief}
                    onStarted={(rows) => {
                      upsert(rows);
                      setBatch(rows.map((row) => row.id));
                    }}
                  />
                  <aside className="xl:sticky xl:top-6 xl:self-start" aria-live="polite">
                    <h2 className="mb-3 text-sm font-semibold">{batch.length ? 'Your new posts' : 'Latest posts'}</h2>
                    {newest.length ? (
                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:max-h-[calc(100vh-5rem)] xl:grid-cols-1 xl:overflow-y-auto xl:pr-1">{newest.map(card)}</div>
                    ) : (
                      <p className="rounded-xl border border-dashed border-gray-300 p-6 text-sm text-gray-600 dark:border-gray-600 dark:text-gray-300">Finished posts appear here. Making one takes about a minute.</p>
                    )}
                  </aside>
                </div>

                {tab === 'posts' && (
                  <div>
                    <div className="mb-4">
                      <Choices label="Show" options={FILTERS} value={filter} onChange={setFilter} />
                    </div>
                    {shown.length ? <div className={grid}>{shown.map(card)}</div> : <p className="text-sm text-gray-600 dark:text-gray-300">No posts here yet.</p>}
                  </div>
                )}

                {tab === 'automation' && config && <AutomationPanel options={options} config={config} onSaved={setConfig} />}
              </>
            )}
          </div>
        </main>
      </div>
      {open && (
        <PostEditor
          key={open.id}
          item={open}
          options={options}
          onChange={(item) => {
            upsert([item]);
            // Making a published post again starts a new draft: show that one
            if (item.id !== open.id) setOpenId(item.id);
          }}
          onClose={() => setOpenId(null)}
          onDeleted={forget}
        />
      )}
    </ProtectedRoute>
  );
}
