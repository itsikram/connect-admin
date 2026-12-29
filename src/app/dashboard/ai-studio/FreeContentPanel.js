'use client';

import { useEffect, useRef, useState } from 'react';
import api from '../../../lib/api';
import { Card, Chips, Field, Spinner, Toggle, inputClass, primaryButton, secondaryButton, dangerButton, errorText } from './ui';
import { LANGUAGES } from './options';

const BASE = '/ai-studio/free';
const KEY_PAGES = {
  pexels: { url: 'https://www.pexels.com/api/key/', help: 'Sign in, open “Your API key” and copy it.' },
  pixabay: { url: 'https://pixabay.com/api/docs/#api_search_images', help: 'Sign in. The key is shown in green under “Parameters”, next to “key”.' },
};
const TOPICS = {
  stock: ['nature', 'animals', 'cats', 'street food', 'cricket', 'football', 'travel', 'rain', 'village', 'flowers', 'ocean', 'coffee'],
  nasa: ['earth from space', 'moon', 'mars', 'galaxy', 'rocket launch', 'astronaut', 'nebula', 'saturn', 'sun'],
};
const hourLabel = (hour) => `${hour % 12 || 12} ${hour % 24 < 12 ? 'AM' : 'PM'}`;
const keyOf = (item) => `${item.source}:${item.kind}:${item.id}`;

function ResultCard({ item, chosen, onToggle }) {
  return (
    <div className={`relative overflow-hidden rounded-xl border-2 bg-white dark:bg-gray-800 ${chosen ? 'border-indigo-600' : 'border-transparent'} ${item.added ? 'opacity-50' : ''}`}>
      <button type="button" className="block w-full text-left" disabled={item.added} aria-pressed={chosen} onClick={onToggle}>
        <span className="relative block aspect-[4/5] bg-gray-200 dark:bg-gray-700">
          {chosen && item.previewVideo ? (
            <video src={item.previewVideo} poster={item.preview} muted loop autoPlay playsInline className="h-full w-full object-cover" />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={item.preview} alt={item.title} loading="lazy" className="h-full w-full object-cover" />
          )}
          {item.duration > 0 && <span className="absolute bottom-2 right-2 rounded bg-black/65 px-1.5 py-0.5 text-xs text-white">{Math.round(item.duration)} s</span>}
          <span className={`absolute left-2 top-2 flex h-6 min-w-6 items-center justify-center rounded-full px-1.5 text-xs font-bold ${chosen ? 'bg-indigo-600 text-white' : 'bg-white/85 text-gray-700'}`}>
            {item.added ? 'Added' : chosen ? '✓' : '+'}
          </span>
        </span>
        <span className="mx-2 mt-2 line-clamp-2 text-xs text-gray-800 dark:text-gray-100">{item.title || 'Untitled'}</span>
      </button>
      <a href={item.pageUrl} target="_blank" rel="noreferrer" className="block truncate px-2 pb-2 pt-0.5 text-[11px] text-gray-500 hover:underline">
        {item.author || 'See the source'} ↗
      </a>
    </div>
  );
}

/** Free photos and videos: search, choose, and let them go out through the day. */
export default function FreeContentPanel({ onImported }) {
  const [settings, setSettings] = useState(null);
  const [plan, setPlan] = useState(null);
  const [keys, setKeys] = useState({});
  const [source, setSource] = useState('nasa');
  const [kind, setKind] = useState('video');
  const [query, setQuery] = useState('');
  const [results, setResults] = useState({ items: [], page: 0, more: false, q: '' });
  const [chosen, setChosen] = useState({});
  const [busy, setBusy] = useState('');
  const [message, setMessage] = useState(null);
  const latest = useRef(0);

  const take = (data) => {
    setSettings(data);
    setPlan({ ...data.schedule, language: data.language });
  };
  useEffect(() => {
    api
      .get(`${BASE}/settings`)
      .then((r) => {
        take(r.data);
        setSource(r.data.sources.find((s) => s.ready)?.id || 'nasa');
      })
      .catch((e) => setMessage({ bad: true, text: errorText(e) }));
  }, []);

  const run = async (name, work) => {
    setBusy(name);
    setMessage(null);
    try {
      await work();
    } catch (e) {
      setMessage({ bad: true, text: errorText(e) });
    } finally {
      setBusy('');
    }
  };

  const clear = () => {
    latest.current += 1; // an answer still on its way belongs to the old choice
    setResults({ items: [], page: 0, more: false, q: '' });
    setChosen({});
  };
  const search = (q, page = 1) =>
    run('search', async () => {
      const turn = (latest.current += 1);
      const { data } = await api.get(`${BASE}/search`, { params: { source, kind, q, page } });
      if (turn !== latest.current) return;
      setResults((old) => {
        const before = page > 1 ? old.items : [];
        const seen = new Set(before.map(keyOf));
        return { items: [...before, ...data.items.filter((item) => !seen.has(keyOf(item)))], page, more: data.more, q };
      });
      if (page === 1) setChosen({});
    });

  const saveKey = (id) =>
    run(`key-${id}`, async () => {
      await api.post(`${BASE}/test`, { source: id, apiKey: keys[id] });
      take((await api.put(`${BASE}/settings`, { keys: { [id]: keys[id] } })).data);
      setKeys((k) => ({ ...k, [id]: '' }));
      setMessage({ text: 'The key works and is saved.' });
    });
  const removeKey = (id, label) => {
    if (window.confirm(`Remove the ${label} key?`)) run(`key-${id}`, async () => take((await api.put(`${BASE}/settings`, { clearKeys: [id] })).data));
  };
  const savePlan = () =>
    run('plan', async () => {
      const { language, ...schedule } = plan;
      take((await api.put(`${BASE}/settings`, { schedule, language })).data);
      setMessage({ text: 'Posting times saved.' });
    });

  const picked = results.items.filter((item) => chosen[keyOf(item)]);
  const add = (schedule) =>
    run('add', async () => {
      const { data } = await api.post(`${BASE}/import`, { schedule, items: picked.map(({ source: from, kind: type, id, title }) => ({ source: from, kind: type, id, title })) });
      onImported(data.items);
      setResults((old) => ({ ...old, items: old.items.map((item) => (chosen[keyOf(item)] ? { ...item, added: true } : item)) }));
      setChosen({});
      setMessage({
        text: `${data.items.length} on the way to the library.${data.skipped ? ` ${data.skipped} were there already.` : ''}${schedule && !settings.schedule.enabled ? ' Turn on “Post by itself” below, or they will wait.' : ''}`,
      });
    });

  if (!settings || !plan) {
    return message ? <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-200">{message.text}</p> : <div className="flex justify-center p-10 text-indigo-600"><Spinner className="h-7 w-7" /></div>;
  }
  const current = settings.sources.find((s) => s.id === source);

  return (
    <div className="space-y-5">
      {message && (
        <p role="status" className={`rounded-lg p-3 text-sm ${message.bad ? 'bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-200' : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-200'}`}>
          {message.text}
        </p>
      )}

      <Card title="Free sources" subtitle="Keys are kept on the server and never sent back to the browser.">
        <div className="grid gap-4 md:grid-cols-3">
          {settings.sources.map((s) => (
            <div key={s.id} className="rounded-xl border border-gray-200 p-3 dark:border-gray-700">
              <p className="flex items-center justify-between text-sm font-semibold text-gray-900 dark:text-white">
                {s.label}
                <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${s.ready ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-200' : 'bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-200'}`}>
                  {!s.needsKey ? 'No key needed' : s.ready ? `Connected ${s.keyHint}` : 'Needs a key'}
                </span>
              </p>
              {s.needsKey ? (
                <>
                  <p className="my-2 text-xs text-gray-500 dark:text-gray-400">
                    <a href={KEY_PAGES[s.id].url} target="_blank" rel="noreferrer" className="font-semibold text-indigo-600 underline dark:text-indigo-300">
                      Get the free key ↗
                    </a>{' '}
                    {KEY_PAGES[s.id].help}
                  </p>
                  <input
                    type="password"
                    autoComplete="off"
                    aria-label={`${s.label} API key`}
                    className={inputClass}
                    value={keys[s.id] || ''}
                    placeholder={s.ready ? 'Paste a new key to replace' : 'Paste the key here'}
                    onChange={(e) => setKeys((k) => ({ ...k, [s.id]: e.target.value }))}
                  />
                  <div className="mt-2 flex gap-2">
                    <button type="button" className={secondaryButton} disabled={!keys[s.id]?.trim() || Boolean(busy)} onClick={() => saveKey(s.id)}>
                      {busy === `key-${s.id}` && <Spinner />} Check and save
                    </button>
                    {s.savedHere && (
                      <button type="button" className={dangerButton} disabled={Boolean(busy)} onClick={() => removeKey(s.id, s.label)}>
                        Remove
                      </button>
                    )}
                  </div>
                </>
              ) : (
                <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">Space photos and videos. Pictures that name another owner are left out.</p>
              )}
            </div>
          ))}
        </div>
      </Card>

      <Card title="Find photos and videos">
        <div className="space-y-3">
          <div className="flex flex-wrap gap-x-6 gap-y-2">
            <Chips small value={source} onChange={(v) => { setSource(v); clear(); }} options={settings.sources.map(({ id, label }) => ({ id, label }))} />
            <Chips small value={kind} onChange={(v) => { setKind(v); clear(); }} options={[{ id: 'video', label: '🎬 Videos' }, { id: 'image', label: '🖼️ Photos' }]} />
          </div>
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (query.trim()) search(query.trim());
            }}
          >
            <input className={inputClass} value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search" placeholder="Search in English, for example: river boat" />
            <button type="submit" className={primaryButton} disabled={!current.ready || !query.trim() || busy === 'search'}>
              {busy === 'search' && <Spinner />} Search
            </button>
          </form>
          <Chips small value={query} onChange={(topic) => { setQuery(topic); if (current.ready) search(topic); }} options={source === 'nasa' ? TOPICS.nasa : TOPICS.stock} />
          {!current.ready && <p className="text-sm text-amber-700 dark:text-amber-300">Add the {current.label} key above first.</p>}
        </div>

        {results.items.length > 0 && (
          <>
            <p className="mb-2 mt-4 text-xs text-gray-500">
              Results from {current.label}. Tap to choose, at most 24 at a time.
            </p>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              {results.items.map((item) => (
                <ResultCard
                  key={keyOf(item)}
                  item={item}
                  chosen={Boolean(chosen[keyOf(item)])}
                  onToggle={() => setChosen((all) => (all[keyOf(item)] || picked.length < 24 ? { ...all, [keyOf(item)]: !all[keyOf(item)] } : all))}
                />
              ))}
            </div>
          </>
        )}
        {results.page > 0 && !results.items.length && busy !== 'search' && <p className="mt-4 text-sm text-gray-500">Nothing found. Try other words.</p>}
        {results.more && (
          <div className="mt-4 text-center">
            <button type="button" className={secondaryButton} disabled={busy === 'search'} onClick={() => search(results.q, results.page + 1)}>
              {busy === 'search' && <Spinner />} Show more
            </button>
          </div>
        )}
        {picked.length > 0 && (
          <div className="sticky bottom-3 mt-4 flex flex-wrap items-center gap-2 rounded-xl border border-gray-200 bg-white p-3 shadow-lg dark:border-gray-600 dark:bg-gray-800">
            <span className="mr-auto text-sm font-semibold">{picked.length} chosen</span>
            <button type="button" className={secondaryButton} disabled={Boolean(busy)} onClick={() => add(false)}>
              Add, I check first
            </button>
            <button type="button" className={primaryButton} disabled={Boolean(busy)} onClick={() => add(true)}>
              {busy === 'add' && <Spinner />} Approve and post through the day
            </button>
          </div>
        )}
      </Card>

      <Card title="Posting times" subtitle={`Approved content goes out one by one, Bangladesh time. ${settings.waiting} waiting now.`}>
        <Toggle label="Post by itself" hint="Only posts what you approved. Photos go to the feed, videos to Watch." checked={plan.enabled} onChange={(enabled) => setPlan((p) => ({ ...p, enabled }))} />
        <div className="mt-3 grid grid-cols-2 gap-4 md:grid-cols-4">
          <Field label="Posts a day">
            <input type="number" min={1} max={48} className={inputClass} value={plan.postsPerDay} onChange={(e) => setPlan((p) => ({ ...p, postsPerDay: e.target.value }))} />
          </Field>
          <Field label="From">
            <select className={inputClass} value={plan.startHour} onChange={(e) => setPlan((p) => ({ ...p, startHour: Number(e.target.value), endHour: Math.max(p.endHour, Number(e.target.value) + 1) }))}>
              {Array.from({ length: 24 }, (_, hour) => <option key={hour} value={hour}>{hourLabel(hour)}</option>)}
            </select>
          </Field>
          <Field label="Until">
            <select className={inputClass} value={plan.endHour} onChange={(e) => setPlan((p) => ({ ...p, endHour: Number(e.target.value) }))}>
              {Array.from({ length: 24 - plan.startHour }, (_, index) => plan.startHour + index + 1).map((hour) => <option key={hour} value={hour}>{hour === 24 ? 'Midnight' : hourLabel(hour)}</option>)}
            </select>
          </Field>
          <Field label="Caption language">
            <select className={inputClass} value={plan.language} onChange={(e) => setPlan((p) => ({ ...p, language: e.target.value }))}>
              {LANGUAGES.filter((l) => l !== 'Custom').map((l) => <option key={l}>{l}</option>)}
            </select>
          </Field>
        </div>
        <div className="mt-4 flex justify-end">
          <button type="button" className={primaryButton} disabled={Boolean(busy)} onClick={savePlan}>
            {busy === 'plan' && <Spinner />} Save
          </button>
        </div>
      </Card>
    </div>
  );
}
