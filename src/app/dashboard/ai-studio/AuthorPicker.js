'use client';

import { useEffect, useState } from 'react';
import api from '../../../lib/api';
import { inputClass } from './ui';

const nameOf = (p) => p?.displayName || p?.fullName || p?.nickname || p?.username || 'Profile';

/** Picks the profile that publishes the content (empty = the official Connect account). */
export default function AuthorPicker({ value, onChange }) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [selected, setSelected] = useState(null);

  useEffect(() => {
    if (!value) {
      setSelected(null);
      return;
    }
    if (selected?._id === value) return;
    api
      .get(`/ai-auto-post/author-profiles?ids=${value}`)
      .then((r) => setSelected((r.data || [])[0] || null))
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  useEffect(() => {
    const timer = setTimeout(async () => {
      if (query.trim().length < 2) {
        setResults([]);
        return;
      }
      try {
        const r = await api.get(`/ai-auto-post/author-profiles?q=${encodeURIComponent(query.trim())}`);
        setResults(r.data || []);
      } catch (_) {
        setResults([]);
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [query]);

  if (selected || value) {
    return (
      <div className="flex items-center gap-3 rounded-lg border border-gray-200 px-3 py-2 dark:border-gray-600">
        {selected?.profilePic ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={selected.profilePic} alt="" className="h-8 w-8 rounded-full object-cover" />
        ) : (
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-indigo-100 text-sm font-bold text-indigo-700">{nameOf(selected).charAt(0)}</span>
        )}
        <div className="min-w-0 flex-1 text-sm">
          <p className="truncate font-medium text-gray-900 dark:text-white">{selected ? nameOf(selected) : 'Selected profile'}</p>
          {selected?.username && <p className="truncate text-xs text-gray-500">@{selected.username}</p>}
        </div>
        <button type="button" className="text-xs font-semibold text-red-600 hover:underline" onClick={() => onChange('')}>
          Change
        </button>
      </div>
    );
  }

  return (
    <div className="relative">
      <input className={inputClass} value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Official Connect account — or search a profile" />
      {results.length > 0 && (
        <div className="absolute z-20 mt-1 max-h-64 w-full overflow-y-auto rounded-lg border border-gray-200 bg-white shadow-lg dark:border-gray-600 dark:bg-gray-700">
          {results.map((profile) => (
            <button
              type="button"
              key={profile._id}
              onClick={() => {
                setSelected(profile);
                setQuery('');
                setResults([]);
                onChange(profile._id);
              }}
              className="flex w-full items-center gap-3 px-3 py-2 text-left text-sm text-gray-900 hover:bg-gray-100 dark:text-white dark:hover:bg-gray-600"
            >
              {profile.profilePic ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={profile.profilePic} alt="" className="h-7 w-7 rounded-full object-cover" />
              ) : (
                <span className="h-7 w-7 rounded-full bg-gray-200" />
              )}
              <span className="truncate">{nameOf(profile)}</span>
              <span className="ml-auto text-xs text-gray-500">@{profile.username}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
