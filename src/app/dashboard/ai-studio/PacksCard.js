'use client';

import { useEffect, useState } from 'react';
import api from '../../../lib/api';
import { Spinner, primaryButton, secondaryButton, errorText } from './ui';

const KIND_LABEL = { image: 'images', text: 'text posts', video: 'video scripts' };

/** Ready-made content packs written by Claude, generated with the studio's keys. */
export default function PacksCard({ onCreated, onError, disabled }) {
  const [packs, setPacks] = useState([]);
  const [busy, setBusy] = useState('');

  useEffect(() => {
    api.get('/ai-studio/packs').then((r) => setPacks(r.data?.packs || [])).catch(() => {});
  }, []);

  const run = async (pack) => {
    if (pack.generated && !window.confirm(`“${pack.title}” was generated before. Generate ${pack.total} new pieces again?`)) return;
    setBusy(pack.id);
    try {
      const r = await api.post(`/ai-studio/packs/${pack.id}`, {});
      onCreated(r.data?.items || [], pack);
      setPacks((list) => list.map((p) => (p.id === pack.id ? { ...p, generated: (p.generated || 0) + (r.data?.items?.length || 0) } : p)));
    } catch (e) {
      onError(errorText(e, 'Could not start the pack'));
    } finally {
      setBusy('');
    }
  };

  if (!packs.length) return null;
  return (
    <div className="space-y-2">
      <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-200">Content packs</h3>
      {packs.map((pack) => (
        <div key={pack.id} className="rounded-2xl border border-indigo-100 bg-gradient-to-br from-indigo-50 to-fuchsia-50 p-4 dark:border-indigo-900 dark:from-indigo-950/60 dark:to-fuchsia-950/40">
          <p className="font-semibold text-gray-900 dark:text-white">📦 {pack.title}</p>
          <p className="mt-1 text-xs text-gray-600 dark:text-gray-300">{pack.description}</p>
          <p className="mt-2 text-[11px] text-gray-500">
            {Object.entries(pack.counts || {})
              .map(([kind, count]) => `${count} ${KIND_LABEL[kind] || kind}`)
              .join(' · ')}
            {pack.generated ? ' · generated ✓' : ''}
          </p>
          <button type="button" className={`${pack.generated ? secondaryButton : primaryButton} mt-3 w-full`} disabled={disabled || Boolean(busy)} onClick={() => run(pack)}>
            {busy === pack.id ? <Spinner /> : '✨'} {pack.generated ? 'Generate again' : 'Generate pack'}
          </button>
        </div>
      ))}
    </div>
  );
}
