'use client';

import { createContext, useContext, useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import {
  addAdmin,
  currentAdmin,
  listAdmins,
  rememberCurrentAdmin,
  removeAdmin,
  removeAllAdmins,
  switchAdmin,
} from '../lib/adminAccounts';

const AuthContext = createContext();

export function AuthProvider({ children }) {
  const [admin, setAdmin] = useState(null);
  const [accounts, setAccounts] = useState([]);
  const [loading, setLoading] = useState(true);
  const router = useRouter();
  const shownId = useRef();

  useEffect(() => {
    shownId.current = admin?.admin_id;
  }, [admin]);

  useEffect(() => {
    // Check if admin is logged in on app load
    rememberCurrentAdmin();
    setAdmin(currentAdmin());
    setAccounts(listAdmins());
    setLoading(false);

    // Another tab switched or signed out: every request from here on would go
    // out as that admin, so this page must not keep showing the old one.
    const onStorage = () => {
      const changed = currentAdmin()?.admin_id !== shownId.current;
      if (changed && document.visibilityState !== 'hidden') window.location.reload();
      else setAccounts(listAdmins());
    };
    window.addEventListener('storage', onStorage);
    document.addEventListener('visibilitychange', onStorage);
    return () => {
      window.removeEventListener('storage', onStorage);
      document.removeEventListener('visibilitychange', onStorage);
    };
  }, []);

  // A full page load: nothing the previous admin loaded can stay on screen.
  const openDashboard = () => window.location.assign('/dashboard/');

  /** False when there is no room for another account on this browser. */
  const login = (adminData, token) => {
    if (!addAdmin(adminData, token)) return false;
    openDashboard();
    return true;
  };

  /** False when that admin has to sign in again. */
  const switchAccount = (adminId) => {
    if (!switchAdmin(adminId)) return false;
    openDashboard();
    return true;
  };

  const leave = () => {
    setAdmin(null);
    setAccounts(listAdmins());
    router.push('/login');
  };

  const logout = () => {
    if (admin) removeAdmin(admin.admin_id);
    leave();
  };

  const logoutAll = () => {
    removeAllAdmins();
    leave();
  };

  // Signs out an admin who is not in use.
  const removeAccount = (adminId) => {
    removeAdmin(adminId);
    setAccounts(listAdmins());
  };

  const isAuthenticated = () => {
    return admin !== null;
  };

  const getToken = () => {
    return localStorage.getItem('adminToken');
  };

  const value = {
    admin,
    accounts,
    loading,
    login,
    logout,
    logoutAll,
    switchAccount,
    removeAccount,
    isAuthenticated,
    getToken
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
