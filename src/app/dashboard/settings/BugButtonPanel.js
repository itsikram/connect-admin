'use client';

import { useEffect, useState } from 'react';
import adminApi from '../../../lib/api';

const nameOf = (person) => person.displayName || person.fullName || person.nickname || person.username || 'Profile';

const Person = ({ person, children }) => (
  <li className="flex items-center gap-3 py-3">
    {person.profilePic ? (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={person.profilePic} alt="" className="h-10 w-10 flex-shrink-0 rounded-full object-cover" />
    ) : (
      <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-indigo-100 font-semibold text-indigo-700">
        {nameOf(person).charAt(0)}
      </span>
    )}
    <div className="min-w-0 flex-1">
      <p className="truncate text-sm font-medium text-gray-900 dark:text-white">{person.fullName || nameOf(person)}</p>
      <p className="truncate text-xs text-gray-500 dark:text-gray-400">
        {[person.username && `@${person.username}`, person.displayName !== person.fullName && person.displayName].filter(Boolean).join(' · ')}
      </p>
    </div>
    {children}
  </li>
);

/** Settings → Bug button: the people who see the floating bug button on the website and in the app. */
export default function BugButtonPanel({ setMessage }) {
  const [people, setPeople] = useState(null);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState(null);
  const [busy, setBusy] = useState('');
  const [removing, setRemoving] = useState('');

  const flash = (type, text) => {
    setMessage({ type, text });
    if (type === 'success') setTimeout(() => setMessage({ type: '', text: '' }), 4000);
  };

  useEffect(() => {
    adminApi
      .get('/bug-reporters')
      .then((res) => setPeople(res.data.people))
      .catch((error) => flash('error', error.response?.data?.message || 'The list could not be loaded'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const words = query.trim();
    setResults(null);
    if (words.length < 2) return undefined;
    let current = true;
    const timer = setTimeout(() => {
      adminApi
        .get(`/ai-auto-post/author-profiles?q=${encodeURIComponent(words)}`)
        .then((res) => current && setResults(res.data || []))
        .catch(() => current && flash('error', 'The search failed. Try again.'));
    }, 250);
    return () => {
      current = false;
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);

  const change = async (person, add) => {
    const id = person._id || person.id;
    setBusy(id);
    setRemoving('');
    try {
      const res = await (add ? adminApi.put : adminApi.delete)(`/bug-reporters/${id}`);
      setPeople(res.data.people);
      if (add) setQuery('');
      flash('success', add ? `${nameOf(person)} now sees the bug button.` : `${nameOf(person)} no longer sees the bug button.`);
    } catch (error) {
      flash('error', error.response?.data?.message || 'The list could not be changed');
    } finally {
      setBusy('');
    }
  };

  const listed = new Set((people || []).map((person) => person._id || person.id));
  return (
    <div className="space-y-6">
      <p className="text-sm text-gray-600 dark:text-gray-400">
        These people see the floating bug button on the website and in the app, without switching anything on. Nobody else
        sees it. A change shows the next time they open Connect.
      </p>

      <div>
        <label htmlFor="bug-person" className="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-300">Add a person</label>
        <input
          id="bug-person"
          type="search"
          autoComplete="off"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          disabled={!people}
          placeholder="Name or username"
          className="block w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-gray-900 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:border-gray-600 dark:bg-gray-700 dark:text-white dark:placeholder-gray-400"
        />
        {results && people && (
          <ul className="mt-2 divide-y divide-gray-100 rounded-lg border border-gray-200 px-3 dark:divide-gray-700 dark:border-gray-600">
            {results.length === 0 && <li className="py-3 text-sm text-gray-500">No one found.</li>}
            {results.map((person) => {
              const id = person._id || person.id;
              return (
                <Person key={id} person={person}>
                  <button
                    type="button"
                    disabled={Boolean(busy) || listed.has(id)}
                    onClick={() => change(person, true)}
                    className="rounded-lg bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
                  >
                    {listed.has(id) ? 'Added' : busy === id ? 'Adding…' : 'Add'}
                  </button>
                </Person>
              );
            })}
          </ul>
        )}
      </div>

      <div>
        <h4 className="text-sm font-semibold text-gray-900 dark:text-white">
          People with the bug button{people ? ` (${people.length})` : ''}
        </h4>
        {people && people.length === 0 && <p className="py-3 text-sm text-gray-500">No one. The button is hidden for everybody.</p>}
        <ul className="divide-y divide-gray-100 dark:divide-gray-700">
          {(people || []).map((person) => {
            const id = person._id || person.id;
            return (
              <Person key={id} person={person}>
                <button
                  type="button"
                  disabled={Boolean(busy)}
                  onClick={() => (removing === id ? change(person, false) : setRemoving(id))}
                  onBlur={() => setRemoving('')}
                  className="rounded-lg border border-red-300 px-3 py-1.5 text-sm font-medium text-red-600 hover:bg-red-50 disabled:opacity-50 dark:border-red-800 dark:hover:bg-red-900/20"
                >
                  {busy === id ? 'Removing…' : removing === id ? 'Really remove?' : 'Remove'}
                </button>
              </Person>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
