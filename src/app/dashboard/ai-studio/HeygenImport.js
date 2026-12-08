'use client';

import { useCallback, useEffect, useState } from 'react';
import api from '../../../lib/api';
import { Field, Toggle, Spinner, inputClass, primaryButton, secondaryButton, errorText } from './ui';
import AuthorPicker from './AuthorPicker';

const formatDuration = (seconds) => (seconds ? `${Math.floor(seconds / 60)}:${String(Math.round(seconds % 60)).padStart(2, '0')}` : '');

/**
 * Pick a video from the HeyGen account (made in the HeyGen app with plan
 * credits) or paste a link. mode "attach" fills a script item; "import" makes
 * a new library item and has the writer caption it.
 */
export default function HeygenImport({ mode = 'import', item, defaults = {}, heygenConfigured, onDone, onClose }) {
  const [videos, setVideos] = useState([]);
  const [nextToken, setNextToken] = useState(null);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [listError, setListError] = useState('');
  const [selected, setSelected] = useState('');
  const [link, setLink] = useState('');
  const [useCaptioned, setUseCaptioned] = useState(true);
  const [notes, setNotes] = useState('');
  const [authorProfile, setAuthorProfile] = useState(defaults.authorProfile || '');
  const [autoPublish, setAutoPublish] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(
    async (token) => {
      if (!heygenConfigured) return;
      setLoading(true);
      setListError('');
      try {
        const r = await api.get('/ai-studio/heygen/videos', { params: { ...(query.trim() ? { q: query.trim() } : {}), ...(token ? { token } : {}) } });
        setVideos((list) => (token ? [...list, ...(r.data?.videos || [])] : r.data?.videos || []));
        setNextToken(r.data?.nextToken || null);
      } catch (e) {
        setListError(errorText(e, 'Could not load your HeyGen videos'));
      } finally {
        setLoading(false);
      }
    },
    [query, heygenConfigured],
  );

  useEffect(() => {
    const timer = setTimeout(() => load(null), 300);
    return () => clearTimeout(timer);
  }, [load]);

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const submit = async () => {
    const source = link.trim() || selected;
    if (!source) {
      setError('Pick a video from the list or paste a link.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const r =
        mode === 'attach'
          ? await api.post(`/ai-studio/items/${item.id}/attach`, { link: source, useCaptioned })
          : await api.post('/ai-studio/import', {
              link: source,
              useCaptioned,
              notes,
              authorProfile,
              autoPublish,
              writer: defaults.writer,
              language: defaults.language,
              tone: defaults.tone,
            });
      onDone(r.data);
    } catch (e) {
      setError(errorText(e, 'Could not import the video'));
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/60 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={(e) => {
        // Don't let the click also close a dialog underneath
        e.stopPropagation();
        onClose();
      }}
    >
      <div className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-2xl bg-white shadow-2xl sm:rounded-2xl dark:bg-gray-800" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
        <div className="flex items-center gap-3 border-b border-gray-200 px-4 py-3 dark:border-gray-700">
          <span className="text-xl">🎥</span>
          <div className="min-w-0 flex-1">
            <p className="font-semibold text-gray-900 dark:text-white">{mode === 'attach' ? 'Attach your HeyGen video' : 'Import from HeyGen'}</p>
            <p className="text-xs text-gray-500">Videos you made in the HeyGen app use your plan credits. Importing only reads them.</p>
          </div>
          <button type="button" onClick={onClose} className="rounded-full p-1.5 text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-700" aria-label="Close">
            ✕
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-4">
          {heygenConfigured ? (
            <div>
              <div className="mb-2 flex items-center gap-2">
                <input className={inputClass} value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search your HeyGen videos by title" />
                {loading && <Spinner className="h-4 w-4 flex-shrink-0 text-indigo-600" />}
              </div>
              {listError && <p className="mb-2 text-xs text-red-600 dark:text-red-300">{listError}</p>}
              <div className="max-h-72 space-y-1.5 overflow-y-auto pr-1">
                {videos.map((video) => {
                  const ready = video.status === 'completed';
                  const active = selected === video.id && !link.trim();
                  return (
                    <button
                      type="button"
                      key={video.id}
                      onClick={() => {
                        setSelected(video.id);
                        setLink('');
                      }}
                      className={`flex w-full items-center gap-3 rounded-xl border p-2 text-left transition ${active ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-950/60' : 'border-gray-200 hover:border-indigo-300 dark:border-gray-700'}`}
                    >
                      {video.thumbnailUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={video.thumbnailUrl} alt="" className="h-14 w-14 flex-shrink-0 rounded-lg bg-gray-100 object-cover" />
                      ) : (
                        <span className="flex h-14 w-14 flex-shrink-0 items-center justify-center rounded-lg bg-gray-100 text-xl dark:bg-gray-700">🎬</span>
                      )}
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold text-gray-900 dark:text-white">{video.title}</span>
                        <span className="block text-xs text-gray-500">
                          {[video.createdAt && new Date(video.createdAt).toLocaleDateString(), formatDuration(video.duration), video.hasCaptions && 'captions'].filter(Boolean).join(' · ')}
                        </span>
                      </span>
                      <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${ready ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-200' : 'bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-200'}`}>
                        {ready ? 'ready' : video.status}
                      </span>
                    </button>
                  );
                })}
                {!loading && !videos.length && !listError && <p className="py-4 text-center text-xs text-gray-500">No videos found in your HeyGen account yet.</p>}
              </div>
              {nextToken && (
                <button type="button" className={`${secondaryButton} mt-2 w-full`} disabled={loading} onClick={() => load(nextToken)}>
                  Load more
                </button>
              )}
            </div>
          ) : (
            <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800 dark:bg-amber-950/50 dark:text-amber-200">Add your HeyGen API key in Settings to browse your HeyGen videos. You can still paste a direct video link below.</p>
          )}

          <Field label="Or paste a link" hint="A HeyGen video / share link, or a direct https link to the MP4 (HeyGen → Download → copy link).">
            <input className={inputClass} value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://app.heygen.com/videos/…" />
          </Field>

          <Toggle label="Use the version with captions" hint="When HeyGen made one, import the video with subtitles burned in." checked={useCaptioned} onChange={setUseCaptioned} />

          {mode === 'import' && (
            <>
              <Field label="What is the video about? (optional)" hint="Helps the writer with the caption. The video's transcript is used automatically when HeyGen has one.">
                <textarea rows={2} className={inputClass} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="e.g. Tips for first-year university students" />
              </Field>
              <Field label="Publish as">
                <AuthorPicker value={authorProfile} onChange={setAuthorProfile} />
              </Field>
              <Toggle label="Publish to Watch automatically when imported" checked={autoPublish} onChange={setAutoPublish} />
            </>
          )}

          {error && <div className="rounded-lg bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-200">{error}</div>}
        </div>

        <div className="flex justify-end gap-2 border-t border-gray-200 px-4 py-3 dark:border-gray-700">
          <button type="button" className={secondaryButton} onClick={onClose}>
            Cancel
          </button>
          <button type="button" className={primaryButton} disabled={busy || (!selected && !link.trim())} onClick={submit}>
            {busy && <Spinner />} {mode === 'attach' ? 'Attach video' : 'Import video'}
          </button>
        </div>
      </div>
    </div>
  );
}
