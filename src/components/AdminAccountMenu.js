'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '../contexts/AuthContext';

export const initialsOf = (name) =>
  (name || 'Admin').trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase();

export function AdminAvatar({ name, muted = false }) {
  return (
    <span
      aria-hidden="true"
      className={`h-9 w-9 flex-shrink-0 rounded-full flex items-center justify-center text-xs font-semibold text-white ${
        muted ? 'bg-gray-400 dark:bg-gray-500' : 'bg-indigo-600'
      }`}
    >
      {initialsOf(name)}
    </span>
  );
}

const itemClass =
  'w-full flex items-center gap-3 px-3 py-2 text-left text-sm rounded-lg transition-colors hover:bg-gray-100 dark:hover:bg-gray-700 focus-visible:outline-2 focus-visible:outline-indigo-500';

/** Shows who is signed in and switches between the admins on this browser. */
export default function AdminAccountMenu() {
  const { admin, accounts, switchAccount, logout, logoutAll } = useAuth();
  const [open, setOpen] = useState(false);
  const root = useRef(null);
  const button = useRef(null);
  const router = useRouter();

  useEffect(() => {
    if (!open) return undefined;
    const onPointer = (event) => {
      if (!root.current?.contains(event.target)) setOpen(false);
    };
    const onKey = (event) => {
      if (event.key !== 'Escape') return;
      setOpen(false);
      button.current?.focus();
    };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const others = accounts.filter((account) => !account.inUse);
  const signIn = (email) => router.push(`/login?add=1${email ? `&email=${encodeURIComponent(email)}` : ''}`);
  const openAccount = (account) => {
    if (!switchAccount(account.admin_id)) signIn(account.email);
  };

  return (
    <div ref={root} className="relative px-4 py-3 border-b border-gray-200 dark:border-gray-700 flex-shrink-0">
      <button
        ref={button}
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-controls="admin-account-menu"
        aria-label={`Signed in as ${admin?.fullName || 'Admin'}. Switch account`}
        className={itemClass}
      >
        <AdminAvatar name={admin?.fullName} />
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium text-gray-900 dark:text-white">{admin?.fullName || 'Admin'}</span>
          <span className="block truncate text-xs text-gray-500 dark:text-gray-400">{admin?.email || admin?.role}</span>
        </span>
        <svg className="h-4 w-4 flex-shrink-0 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 9l4-4 4 4m0 6l-4 4-4-4" />
        </svg>
      </button>

      {open && (
        <div
          id="admin-account-menu"
          className="absolute left-4 right-4 top-full z-10 -mt-1 rounded-xl border border-gray-200 bg-white p-2 shadow-xl dark:border-gray-600 dark:bg-gray-800"
        >
          {others.map((account) => (
            <button key={account.admin_id} type="button" onClick={() => openAccount(account)} className={itemClass}>
              <AdminAvatar name={account.fullName} muted={account.expired} />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium text-gray-900 dark:text-white">{account.fullName}</span>
                <span className="block truncate text-xs text-gray-500 dark:text-gray-400">
                  {account.expired ? 'Sign in again' : account.email}
                </span>
              </span>
            </button>
          ))}
          <button type="button" onClick={() => signIn()} className={`${itemClass} text-indigo-600 dark:text-indigo-400 font-medium`}>
            Add another account
          </button>
          <div className="my-1 border-t border-gray-200 dark:border-gray-700" />
          <button type="button" onClick={logout} className={`${itemClass} text-gray-700 dark:text-gray-300`}>
            Log out
          </button>
          {others.length > 0 && (
            <button type="button" onClick={logoutAll} className={`${itemClass} text-red-600 dark:text-red-400`}>
              Log out of all {accounts.length} accounts
            </button>
          )}
        </div>
      )}
    </div>
  );
}
