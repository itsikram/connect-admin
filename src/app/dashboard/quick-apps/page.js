'use client';

import { useEffect, useState } from 'react';
import AdminSidebar from '../../../components/AdminSidebar';
import ProtectedRoute from '../../../components/ProtectedRoute';
import api from '../../../lib/api';

const inputClass =
  'mt-1 block w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white placeholder-gray-500 dark:placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 text-sm font-normal';
const labelClass = 'block text-xs font-semibold text-gray-700 dark:text-gray-300';
const smallButton =
  'px-2 py-1 rounded border border-gray-300 dark:border-gray-600 text-xs text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 disabled:opacity-40';

const newApp = () => ({
  id: '',
  name: '',
  url: 'https://',
  icon: 'globe',
  brand: false,
  imageUrl: '',
  color: '#6366F1',
  openIn: 'app',
  enabled: true,
});

const isWebUrl = (value) => {
  try {
    const url = new URL(String(value || '').trim());
    return (url.protocol === 'https:' || url.protocol === 'http:') && Boolean(url.hostname);
  } catch (_) {
    return false;
  }
};

/** Small preview of how the tile looks on the Menu page. */
function TilePreview({ app }) {
  const letter = (app.name || '?').trim().charAt(0).toUpperCase() || '?';
  return (
    <div
      className="flex h-14 w-14 flex-shrink-0 items-center justify-center overflow-hidden rounded-2xl text-xl font-bold text-white shadow"
      style={{ background: `linear-gradient(145deg, ${app.color || '#6366F1'} 0%, #111827 140%)` }}
      title="Tile preview (the app shows the Font Awesome icon when no image is set)"
    >
      {app.imageUrl && isWebUrl(app.imageUrl) ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={app.imageUrl} alt="" className="h-full w-full object-cover" />
      ) : (
        letter
      )}
    </div>
  );
}

export default function QuickAppsPage() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [apps, setApps] = useState([]);
  const [maxApps, setMaxApps] = useState(50);
  const [loading, setLoading] = useState(true);
  // Editing stays off until the saved list loads, so a failed load can't wipe it
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });

  const flash = (type, text) => {
    setMessage({ type, text });
    if (type === 'success') setTimeout(() => setMessage({ type: '', text: '' }), 4000);
  };

  useEffect(() => {
    let mounted = true;
    api
      .get('/quick-apps')
      .then((res) => {
        if (!mounted) return;
        setApps(Array.isArray(res.data?.apps) ? res.data.apps : []);
        if (res.data?.maxApps) setMaxApps(res.data.maxApps);
        setLoaded(true);
      })
      .catch((error) => {
        if (mounted) flash('error', error.response?.data?.message || 'Failed to load quick apps');
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const updateApp = (index, field, value) =>
    setApps((prev) => prev.map((app, i) => (i === index ? { ...app, [field]: value } : app)));

  const moveApp = (index, delta) =>
    setApps((prev) => {
      const next = [...prev];
      const target = index + delta;
      if (target < 0 || target >= next.length) return prev;
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });

  const removeApp = (index) => {
    const app = apps[index];
    if (app?.name && !window.confirm(`Remove "${app.name}" from quick apps?`)) return;
    setApps((prev) => prev.filter((_, i) => i !== index));
  };

  const addApp = () => {
    if (apps.length >= maxApps) {
      flash('error', `You can add up to ${maxApps} quick apps.`);
      return;
    }
    setApps((prev) => [...prev, newApp()]);
  };

  const save = async () => {
    if (!loaded) return;
    const badIndex = apps.findIndex((app) => !String(app.name || '').trim() || !isWebUrl(app.url));
    if (badIndex !== -1) {
      flash('error', `App ${badIndex + 1} needs a name and a full link starting with https://`);
      return;
    }
    setSaving(true);
    setMessage({ type: '', text: '' });
    try {
      const res = await api.put('/quick-apps', { apps });
      setApps(Array.isArray(res.data?.apps) ? res.data.apps : []);
      const shown = (res.data?.apps || []).filter((app) => app.enabled).length;
      flash(
        'success',
        shown > 0
          ? `Saved. ${shown} quick app${shown === 1 ? '' : 's'} now show on the Menu page.`
          : 'Saved. No quick apps are shown, so the section is hidden on the Menu page.',
      );
    } catch (error) {
      flash('error', error.response?.data?.message || 'Failed to save quick apps');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ProtectedRoute>
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex">
        <AdminSidebar sidebarOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
        <main className="flex-1 min-w-0">
          <header className="flex items-center gap-4 border-b border-gray-200 bg-white px-4 py-5 dark:border-gray-700 dark:bg-gray-800 sm:px-6 lg:px-8">
            <button
              type="button"
              className="rounded-lg p-2 text-gray-600 lg:hidden dark:text-gray-300"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation"
            >
              ☰
            </button>
            <div>
              <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Quick apps</h1>
              <p className="text-sm text-gray-500 dark:text-gray-400">
                Links to other apps and sites, shown as the &ldquo;Quick apps&rdquo; section at the top of the Menu page on the web and in the phone app.
              </p>
            </div>
          </header>

          <div className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
            {message.text ? (
              <div
                role={message.type === 'error' ? 'alert' : 'status'}
                className={`rounded-lg p-3 text-sm ${message.type === 'error' ? 'bg-red-50 text-red-700' : 'bg-green-50 text-green-700'}`}
              >
                {message.text}
              </div>
            ) : null}

            {loading ? (
              <div className="rounded-xl bg-white p-8 text-center text-gray-500 dark:bg-gray-800">Loading quick apps…</div>
            ) : !loaded ? (
              <div className="rounded-xl bg-white p-8 text-center text-gray-500 dark:bg-gray-800">
                The quick apps could not be loaded, so editing is off to keep the saved list safe. Reload the page to try again.
              </div>
            ) : (
              <>
                {apps.length === 0 ? (
                  <div className="rounded-xl border-2 border-dashed border-gray-300 bg-white p-8 text-center dark:border-gray-600 dark:bg-gray-800">
                    <p className="text-gray-700 dark:text-gray-200 font-semibold">No quick apps yet</p>
                    <p className="mt-1 text-sm text-gray-500">The Quick apps section stays hidden on the Menu page until you add one.</p>
                  </div>
                ) : (
                  <ul className="space-y-4">
                    {apps.map((app, index) => (
                      <li
                        key={app.id || `new-${index}`}
                        className={`rounded-xl bg-white p-5 shadow-sm dark:bg-gray-800 ${app.enabled ? '' : 'opacity-60'}`}
                      >
                        <div className="flex items-start gap-4">
                          <TilePreview app={app} />
                          <div className="grid flex-1 gap-3 sm:grid-cols-2">
                            <label className={labelClass}>
                              Name
                              <input
                                className={inputClass}
                                value={app.name}
                                maxLength={40}
                                placeholder="e.g. WhatsApp Web"
                                onChange={(e) => updateApp(index, 'name', e.target.value)}
                              />
                            </label>
                            <label className={labelClass}>
                              Link
                              <input
                                className={inputClass}
                                value={app.url}
                                type="url"
                                placeholder="https://example.com"
                                onChange={(e) => updateApp(index, 'url', e.target.value)}
                              />
                            </label>
                            <label className={labelClass}>
                              Icon (Font Awesome 5 name)
                              <input
                                className={inputClass}
                                value={app.icon}
                                placeholder="globe, whatsapp, shopping-cart…"
                                onChange={(e) => updateApp(index, 'icon', e.target.value)}
                              />
                              <span className="mt-1 flex items-center gap-2 font-normal text-gray-500">
                                <input
                                  type="checkbox"
                                  checked={Boolean(app.brand)}
                                  onChange={(e) => updateApp(index, 'brand', e.target.checked)}
                                  className="h-4 w-4 accent-indigo-600"
                                />
                                Brand icon (e.g. whatsapp, youtube, facebook)
                              </span>
                            </label>
                            <label className={labelClass}>
                              Image URL (optional, replaces the icon)
                              <input
                                className={inputClass}
                                value={app.imageUrl}
                                type="url"
                                placeholder="https://example.com/logo.png"
                                onChange={(e) => updateApp(index, 'imageUrl', e.target.value)}
                              />
                            </label>
                            <label className={labelClass}>
                              Tile colour
                              <span className="mt-1 flex items-center gap-2">
                                <input
                                  type="color"
                                  value={/^#[0-9a-f]{6}$/i.test(app.color) ? app.color : '#6366F1'}
                                  onChange={(e) => updateApp(index, 'color', e.target.value)}
                                  className="h-9 w-14 cursor-pointer rounded border border-gray-300 dark:border-gray-600"
                                />
                                <span className="font-mono font-normal text-gray-500">{app.color}</span>
                              </span>
                            </label>
                            <label className={labelClass}>
                              Opens in (phone app)
                              <select
                                className={inputClass}
                                value={app.openIn}
                                onChange={(e) => updateApp(index, 'openIn', e.target.value)}
                              >
                                <option value="app">Inside Connect</option>
                                <option value="browser">Phone&apos;s browser</option>
                              </select>
                              <span className="mt-1 block font-normal text-gray-500">On the website it always opens in a new tab.</span>
                            </label>
                          </div>
                        </div>
                        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 pt-3 dark:border-gray-700">
                          <label className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
                            <input
                              type="checkbox"
                              checked={app.enabled !== false}
                              onChange={(e) => updateApp(index, 'enabled', e.target.checked)}
                              className="h-4 w-4 accent-indigo-600"
                            />
                            Show on the Menu page
                          </label>
                          <div className="flex items-center gap-2">
                            <button type="button" className={smallButton} onClick={() => moveApp(index, -1)} disabled={index === 0} aria-label="Move up">
                              ↑
                            </button>
                            <button type="button" className={smallButton} onClick={() => moveApp(index, 1)} disabled={index === apps.length - 1} aria-label="Move down">
                              ↓
                            </button>
                            <button
                              type="button"
                              className="px-2 py-1 rounded border border-red-300 text-xs text-red-600 hover:bg-red-50 dark:border-red-700 dark:text-red-400 dark:hover:bg-red-950/40"
                              onClick={() => removeApp(index)}
                            >
                              Remove
                            </button>
                          </div>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={addApp}
                    disabled={apps.length >= maxApps}
                    className="rounded-lg border border-indigo-300 px-4 py-2 text-sm font-semibold text-indigo-700 hover:bg-indigo-50 disabled:opacity-40 dark:border-indigo-700 dark:text-indigo-300 dark:hover:bg-indigo-950/40"
                  >
                    + Add quick app
                  </button>
                  <button
                    type="button"
                    onClick={save}
                    disabled={saving}
                    className="rounded-lg bg-indigo-600 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                  >
                    {saving ? 'Saving…' : 'Save quick apps'}
                  </button>
                </div>
              </>
            )}
          </div>
        </main>
      </div>
    </ProtectedRoute>
  );
}
