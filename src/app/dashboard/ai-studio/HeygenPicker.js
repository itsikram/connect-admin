'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import api from '../../../lib/api';
import { Chips, Spinner, inputClass, secondaryButton, errorText } from './ui';

/** HeyGen avatar gallery (public presets or your own avatars). */
export function AvatarPicker({ value, onChange }) {
  const [ownership, setOwnership] = useState('public');
  const [avatars, setAvatars] = useState([]);
  const [nextToken, setNextToken] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(
    async (token) => {
      setLoading(true);
      setError('');
      try {
        const r = await api.get('/ai-studio/heygen/avatars', { params: { ownership, ...(token ? { token } : {}) } });
        setAvatars((list) => (token ? [...list, ...(r.data?.avatars || [])] : r.data?.avatars || []));
        setNextToken(r.data?.nextToken || null);
      } catch (e) {
        setError(errorText(e, 'Could not load HeyGen avatars'));
      } finally {
        setLoading(false);
      }
    },
    [ownership],
  );

  useEffect(() => {
    load(null);
  }, [load]);

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <Chips small value={ownership} onChange={setOwnership} options={[{ id: 'public', label: 'HeyGen avatars' }, { id: 'private', label: 'My avatars' }]} />
        {loading && <Spinner className="h-4 w-4 text-indigo-600" />}
      </div>
      {error && <p className="mb-2 text-xs text-red-600 dark:text-red-300">{error}</p>}
      <div className="grid max-h-80 grid-cols-3 gap-2 overflow-y-auto pr-1 sm:grid-cols-4">
        {avatars.map((avatar) => {
          const active = value === avatar.id;
          return (
            <button
              type="button"
              key={avatar.id}
              onClick={() => onChange(avatar)}
              className={`group relative overflow-hidden rounded-xl border-2 text-left transition ${active ? 'border-indigo-600 ring-2 ring-indigo-500/40' : 'border-transparent hover:border-indigo-300'}`}
              title={avatar.name}
            >
              {avatar.previewImageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={avatar.previewImageUrl} alt="" loading="lazy" className="aspect-[3/4] w-full bg-gray-100 object-cover dark:bg-gray-700" />
              ) : (
                <div className="flex aspect-[3/4] w-full items-center justify-center bg-gray-100 text-2xl dark:bg-gray-700">🧑</div>
              )}
              <span className="absolute inset-x-0 bottom-0 truncate bg-gradient-to-t from-black/80 to-transparent px-1.5 pb-1 pt-4 text-[11px] font-medium text-white">{avatar.name}</span>
              {active && <span className="absolute right-1 top-1 rounded-full bg-indigo-600 px-1.5 text-[10px] font-bold text-white">✓</span>}
            </button>
          );
        })}
      </div>
      {!loading && !avatars.length && !error && (
        <p className="py-4 text-center text-xs text-gray-500">{ownership === 'private' ? 'No avatars of your own yet — create one in HeyGen, or use a HeyGen avatar.' : 'No avatars found.'}</p>
      )}
      {nextToken && (
        <button type="button" className={`${secondaryButton} mt-2 w-full`} disabled={loading} onClick={() => load(nextToken)}>
          Load more avatars
        </button>
      )}
    </div>
  );
}

/** HeyGen voice list, filtered by the content language. */
export function VoicePicker({ value, onChange, language }) {
  const [type, setType] = useState('public');
  const [query, setQuery] = useState('');
  const [voices, setVoices] = useState([]);
  const [nextToken, setNextToken] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const audio = useRef(null);
  const [playing, setPlaying] = useState('');

  const load = useCallback(
    async (token) => {
      setLoading(true);
      setError('');
      try {
        const params = { type, ...(type === 'public' && language ? { language } : {}), ...(query.trim() ? { q: query.trim() } : {}), ...(token ? { token } : {}) };
        const r = await api.get('/ai-studio/heygen/voices', { params });
        setVoices((list) => (token ? [...list, ...(r.data?.voices || [])] : r.data?.voices || []));
        setNextToken(r.data?.nextToken || null);
      } catch (e) {
        setError(errorText(e, 'Could not load HeyGen voices'));
      } finally {
        setLoading(false);
      }
    },
    [type, language, query],
  );

  useEffect(() => {
    const timer = setTimeout(() => load(null), 300);
    return () => clearTimeout(timer);
  }, [load]);

  useEffect(() => () => audio.current?.pause(), []);

  const preview = (voice) => {
    if (!voice.previewAudioUrl) return;
    if (playing === voice.id) {
      audio.current?.pause();
      setPlaying('');
      return;
    }
    audio.current?.pause();
    audio.current = new Audio(voice.previewAudioUrl);
    audio.current.onended = () => setPlaying('');
    audio.current.play().catch(() => setPlaying(''));
    setPlaying(voice.id);
  };

  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <Chips small value={type} onChange={setType} options={[{ id: 'public', label: 'HeyGen voices' }, { id: 'private', label: 'My voices' }]} />
        {type === 'public' && <input className={`${inputClass} !w-40 !py-1 text-xs`} value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search voices" />}
        {loading && <Spinner className="h-4 w-4 text-indigo-600" />}
      </div>
      {error && <p className="mb-2 text-xs text-red-600 dark:text-red-300">{error}</p>}
      <div className="max-h-56 space-y-1 overflow-y-auto pr-1">
        {voices.map((voice) => (
          <div
            key={voice.id}
            className={`flex items-center gap-2 rounded-lg border px-2 py-1.5 text-sm ${value === voice.id ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-950/60' : 'border-gray-200 dark:border-gray-700'}`}
          >
            <button type="button" className="min-w-0 flex-1 text-left" onClick={() => onChange(voice.id)}>
              <span className="block truncate font-medium text-gray-900 dark:text-white">{voice.name}</span>
              <span className="block truncate text-xs text-gray-500">{[voice.language, voice.gender].filter(Boolean).join(' · ')}</span>
            </button>
            {voice.previewAudioUrl && (
              <button type="button" onClick={() => preview(voice)} className="rounded-full bg-gray-100 px-2 py-1 text-xs dark:bg-gray-700" aria-label="Play sample">
                {playing === voice.id ? '■' : '▶'}
              </button>
            )}
          </div>
        ))}
        {!loading && !voices.length && !error && <p className="py-3 text-center text-xs text-gray-500">No voices found for this filter.</p>}
      </div>
      {nextToken && (
        <button type="button" className={`${secondaryButton} mt-2 w-full`} disabled={loading} onClick={() => load(nextToken)}>
          Load more voices
        </button>
      )}
      {value && !voices.some((v) => v.id === value) && <p className="mt-1 text-xs text-gray-500">Using voice {value}</p>}
    </div>
  );
}
