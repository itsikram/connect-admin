'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import adminApi from '../../../lib/api';

const inputClass =
  'block w-48 px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500';
const smallButton =
  'px-3 py-1.5 rounded-lg border border-gray-300 dark:border-gray-600 text-xs font-semibold text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700 disabled:opacity-50';
const primaryButton =
  'px-4 py-2 rounded-lg bg-indigo-600 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50';
const NAME_PATTERN = /^[a-z0-9_-]{1,32}$/i;

function formatBytes(bytes) {
  if (!bytes) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const index = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / (1024 ** index);
  return `${value >= 10 || index === 0 ? value.toFixed(0) : value.toFixed(1)} ${units[index]}`;
}

function UsageBar({ account }) {
  if (account.error) return <p className="text-xs font-medium text-red-600 dark:text-red-400">{account.error}</p>;
  if (!account.limit) return <p className="text-xs text-gray-500">Unlimited storage</p>;
  const percent = Math.min(100, Math.round((account.usage / account.limit) * 100));
  return (
    <div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-gray-100 dark:bg-gray-700">
        <div className={`h-full rounded-full ${percent > 90 ? 'bg-red-500' : percent > 75 ? 'bg-amber-500' : 'bg-emerald-500'}`} style={{ width: `${percent}%` }} />
      </div>
      <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">{formatBytes(account.free)} free of {formatBytes(account.limit)}</p>
    </div>
  );
}

/**
 * Settings → Admin Drive: a Google Drive kept apart from user uploads, for
 * app files (APKs) and admin assets (site logo, portfolio images). Uses the
 * OAuth client saved on the Google Drive page.
 */
export default function AdminDrivePanel({ setMessage }) {
  const [settings, setSettings] = useState(null);
  const [loading, setLoading] = useState(true);
  const [accountName, setAccountName] = useState('admin1');
  const [connecting, setConnecting] = useState(false);
  const [busyAccount, setBusyAccount] = useState('');

  const flash = (type, text) => {
    setMessage({ type, text });
    if (type === 'success') setTimeout(() => setMessage({ type: '', text: '' }), 6000);
  };

  const apply = (data) => {
    setSettings(data);
    // Names are unique across both Drives, since file links carry only the name
    const used = new Set((data.accounts || []).map((a) => a.name));
    let n = 1;
    while (used.has(`admin${n}`)) n += 1;
    setAccountName(`admin${n}`);
  };

  const load = async () => {
    try {
      const { data } = await adminApi.get('/gdrive');
      apply(data);
    } catch (error) {
      flash('error', error.response?.data?.message || 'Failed to load Google Drive settings');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const adminAccounts = (settings?.accounts || []).filter((a) => a.pool === 'admin');

  const connect = async (event) => {
    event.preventDefault();
    const name = accountName.trim();
    if (!NAME_PATTERN.test(name)) return flash('error', 'Name must be 1-32 letters, numbers, - or _');
    if (adminAccounts.some((a) => a.name === name) && !window.confirm(`"${name}" exists. Reconnect it? Use the same Google account, or the files already stored on it will stop loading.`)) return;
    setConnecting(true);
    try {
      const returnTo = `${window.location.origin}${window.location.pathname}?tab=admin-drive`;
      const { data } = await adminApi.post('/gdrive/connect', { name, pool: 'admin', returnTo });
      window.location.href = data.url;
    } catch (error) {
      flash('error', error.response?.data?.message || 'Failed to start Google sign-in');
      setConnecting(false);
    }
  };

  const toggleAccount = async (account) => {
    setBusyAccount(account.name);
    try {
      const { data } = await adminApi.patch(`/gdrive/accounts/${encodeURIComponent(account.name)}`, { enabled: !account.enabled });
      apply(data);
      flash('success', account.enabled ? `${account.name} no longer receives new files. Its files still load.` : `${account.name} receives new files again.`);
    } catch (error) {
      flash('error', error.response?.data?.message || 'Failed to update account');
    } finally {
      setBusyAccount('');
    }
  };

  const removeAccount = async (account) => {
    if (!window.confirm(`Remove ${account.name} (${account.email || 'Google account'})?\n\nThe APK and assets stored on it will stop loading. To only stop new files going there, use Disable instead.`)) return;
    setBusyAccount(account.name);
    try {
      const { data } = await adminApi.delete(`/gdrive/accounts/${encodeURIComponent(account.name)}`);
      apply(data);
      flash('success', `${account.name} removed.`);
    } catch (error) {
      flash('error', error.response?.data?.message || 'Failed to remove account');
    } finally {
      setBusyAccount('');
    }
  };

  if (loading) return <p className="text-sm text-gray-500">Loading…</p>;
  if (!settings) return <button type="button" onClick={load} className={smallButton}>Retry</button>;

  return (
    <div className="space-y-6">
      <p className="text-sm text-gray-600 dark:text-gray-400">
        A separate Google Drive for app files (APK uploads) and admin assets (site logo, portfolio images), kept apart from
        user uploads. Files go to a <code>connect-app-files</code> folder. Changes reach every live server within 30 seconds.
      </p>

      <div className={`flex flex-wrap items-center justify-between gap-3 rounded-lg border p-4 ${settings.adminActive ? 'border-emerald-200 bg-emerald-50 dark:border-emerald-900 dark:bg-emerald-950' : 'border-amber-200 bg-amber-50 dark:border-amber-900 dark:bg-amber-950'}`}>
        <div>
          <p className={`text-sm font-semibold ${settings.adminActive ? 'text-emerald-800 dark:text-emerald-300' : 'text-amber-800 dark:text-amber-300'}`}>
            {settings.adminActive ? 'App files and admin assets go to the admin Drive' : 'No admin Drive yet: app files go to the user-upload Drive'}
          </p>
          <p className="mt-0.5 text-xs text-gray-600 dark:text-gray-400">
            {!settings.clientConfigured
              ? 'Save the Google OAuth client on the Google Drive page first.'
              : settings.adminActive
                ? `${adminAccounts.filter((a) => a.enabled).length} active account(s). Files stored earlier keep loading from where they are.`
                : 'Connect a Google account below to keep them separate.'}
          </p>
        </div>
        <button type="button" onClick={load} className={smallButton}>Refresh</button>
      </div>

      <div>
        <h4 className="text-sm font-semibold text-gray-900 dark:text-white">Google accounts</h4>
        <div className="mt-2 divide-y divide-gray-100 dark:divide-gray-700">
          {adminAccounts.length === 0 && <p className="py-3 text-sm text-gray-500">No admin Drive connected.</p>}
          {adminAccounts.map((account) => (
            <div key={account.name} className="flex flex-wrap items-center gap-4 py-3">
              <div className="min-w-[180px] flex-1">
                <p className="text-sm font-semibold text-gray-900 dark:text-white">
                  {account.name}
                  {!account.enabled && <span className="ml-2 rounded bg-gray-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-gray-500 dark:bg-gray-700">Disabled</span>}
                </p>
                <p className="text-xs text-gray-500 dark:text-gray-400">{account.email}</p>
              </div>
              <div className="w-full sm:w-64"><UsageBar account={account} /></div>
              <div className="flex gap-2">
                <button type="button" disabled={busyAccount === account.name} onClick={() => toggleAccount(account)} className={smallButton}>{account.enabled ? 'Disable' : 'Enable'}</button>
                <button type="button" disabled={busyAccount === account.name} onClick={() => removeAccount(account)} className={`${smallButton} text-red-600 dark:text-red-400`}>Remove</button>
              </div>
            </div>
          ))}
        </div>
      </div>

      <form onSubmit={connect} className="flex flex-wrap items-end gap-3 border-t border-gray-200 pt-4 dark:border-gray-700">
        <label className="block">
          <span className="mb-1 block text-xs font-semibold text-gray-600 dark:text-gray-300">Account name</span>
          <input value={accountName} onChange={(e) => setAccountName(e.target.value)} maxLength={32} className={inputClass} />
        </label>
        <button type="submit" disabled={connecting || !settings.clientConfigured} className={primaryButton}>
          {connecting ? 'Opening Google…' : 'Connect Google account'}
        </button>
        {!settings.clientConfigured && (
          <Link href="/dashboard/google-drive" className="text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-300">Set up the OAuth client →</Link>
        )}
        <p className="w-full text-xs text-gray-500 dark:text-gray-400">
          Sign in with the Google account you want to use for app files (not one already used for user uploads). The name is saved in
          every file link, so it can never be renamed. If Google says the app is unverified, choose Advanced → Go to app.
        </p>
      </form>
    </div>
  );
}
