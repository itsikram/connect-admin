'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '../../contexts/AuthContext';
import api from '../../lib/api';
import BrandLogo from '../../components/BrandLogo';
import { AdminAvatar } from '../../components/AdminAccountMenu';
import { MAX_ADMIN_ACCOUNTS } from '../../lib/adminAccounts';
import { ERROR_MESSAGES } from '../../lib/config';

export default function LoginPage() {
  const [formData, setFormData] = useState({
    email: '',
    password: ''
  });
  const [errors, setErrors] = useState({});
  const [isLoading, setIsLoading] = useState(false);
  const router = useRouter();
  const { admin, accounts, login, switchAccount, removeAccount, isAuthenticated, loading } = useAuth();
  const [isAdding, setIsAdding] = useState(false);

  // Redirect if already authenticated
  useEffect(() => {
    if (loading) return;
    const params = new URLSearchParams(window.location.search);
    if (isAuthenticated() && !params.has('add')) {
      router.push('/dashboard');
      return;
    }
    setIsAdding(isAuthenticated());
    const email = params.get('email');
    if (email) setFormData(prev => (prev.email ? prev : { ...prev, email }));
  }, [loading, isAuthenticated, router]);

  const openAccount = (account) => {
    if (switchAccount(account.admin_id)) return;
    setFormData({ email: account.email || '', password: '' });
    setErrors({ general: `${account.fullName} needs to sign in again.` });
    document.getElementById('password')?.focus();
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
    // Clear error when user starts typing
    if (errors[name]) {
      setErrors(prev => ({
        ...prev,
        [name]: ''
      }));
    }
  };

  const validateForm = () => {
    const newErrors = {};
    
    if (!formData.email) {
      newErrors.email = 'Email is required';
    } else if (!/\S+@\S+\.\S+/.test(formData.email)) {
      newErrors.email = 'Email is invalid';
    }
    
    if (!formData.password) {
      newErrors.password = 'Password is required';
    } else if (formData.password.length < 6) {
      newErrors.password = 'Password must be at least 6 characters';
    }
    
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!validateForm()) return;
    
    setIsLoading(true);
    
    try {
      const response = await api.post('/login', {
        email: formData.email,
        password: formData.password
      });

      // Use auth context to store admin data; it opens the dashboard
      const added = login({
        admin_id: response.data.admin_id,
        fullName: response.data.fullName,
        email: response.data.email,
        role: response.data.role
      }, response.data.accessToken);
      if (!added) {
        setErrors({ general: `You can stay signed in to ${MAX_ADMIN_ACCOUNTS} accounts here. Log out of one first.` });
      }
    } catch (error) {
      console.error('Login error:', error);
      
      // Handle axios error response
      if (error.response) {
        setErrors({ 
          general: error.response.data?.message || 'Login failed. Please try again.' 
        });
      } else {
        setErrors({ 
          general: error.message || ERROR_MESSAGES.NETWORK_ERROR
        });
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-900 dark:to-gray-800 flex items-center justify-center p-4">
      <div className="max-w-md w-full">
        <div className="bg-white dark:bg-gray-800 shadow-2xl rounded-2xl p-8">
          {/* Header */}
          <div className="text-center mb-8">
            <div className="mb-4 flex justify-center"><BrandLogo className="brand-logo--login" /></div>
            <h1 className="text-3xl font-bold text-gray-900 dark:text-white">{isAdding ? 'Add an account' : 'Welcome Back'}</h1>
            <p className="text-gray-600 dark:text-gray-400 mt-2">
              {isAdding ? `${admin?.fullName || 'The current admin'} stays signed in.` : 'Sign in to your admin account'}
            </p>
          </div>

          {!isAdding && accounts.length > 0 && (
            <div className="mb-8">
              <ul className="space-y-2" aria-label="Accounts on this browser">
                {accounts.map((account) => (
                  <li key={account.admin_id} className="flex items-center rounded-lg border border-gray-200 dark:border-gray-600">
                    <button
                      type="button"
                      onClick={() => openAccount(account)}
                      className="flex min-w-0 flex-1 items-center gap-3 rounded-l-lg px-3 py-2 text-left hover:bg-gray-50 dark:hover:bg-gray-700"
                    >
                      <AdminAvatar name={account.fullName} muted={account.expired} />
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium text-gray-900 dark:text-white">{account.fullName}</span>
                        <span className="block truncate text-xs text-gray-500 dark:text-gray-400">
                          {account.expired ? 'Sign in again' : account.email}
                        </span>
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => removeAccount(account.admin_id)}
                      aria-label={`Log out ${account.fullName}`}
                      className="rounded-r-lg px-3 py-4 text-xs font-medium text-gray-500 hover:text-red-600 dark:text-gray-400 dark:hover:text-red-400"
                    >
                      Log out
                    </button>
                  </li>
                ))}
              </ul>
              <p className="mt-6 text-center text-sm text-gray-500 dark:text-gray-400">or sign in to another account</p>
            </div>
          )}

          {/* Login Form */}
          <form onSubmit={handleSubmit} className="space-y-6">
            <div>
              <label htmlFor="email" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Email Address
              </label>
              <input
                type="email"
                id="email"
                name="email"
                value={formData.email}
                onChange={handleChange}
                className={`w-full px-4 py-3 border rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-colors ${
                  errors.email 
                    ? 'border-red-500 bg-red-50 dark:bg-red-900/20' 
                    : 'border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700'
                } text-gray-900 dark:text-white placeholder-gray-500 dark:placeholder-gray-400`}
                placeholder="Enter your email"
              />
              {errors.email && (
                <p className="mt-1 text-sm text-red-600 dark:text-red-400">{errors.email}</p>
              )}
            </div>

            <div>
              <label htmlFor="password" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Password
              </label>
              <input
                type="password"
                id="password"
                name="password"
                value={formData.password}
                onChange={handleChange}
                className={`w-full px-4 py-3 border rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-colors ${
                  errors.password 
                    ? 'border-red-500 bg-red-50 dark:bg-red-900/20' 
                    : 'border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700'
                } text-gray-900 dark:text-white placeholder-gray-500 dark:placeholder-gray-400`}
                placeholder="Enter your password"
              />
              {errors.password && (
                <p className="mt-1 text-sm text-red-600 dark:text-red-400">{errors.password}</p>
              )}
            </div>

            <div className="flex items-center justify-between">
              <div className="flex items-center">
                <input
                  id="remember-me"
                  name="remember-me"
                  type="checkbox"
                  className="h-4 w-4 text-indigo-600 focus:ring-indigo-500 border-gray-300 rounded"
                />
                <label htmlFor="remember-me" className="ml-2 block text-sm text-gray-700 dark:text-gray-300">
                  Remember me
                </label>
              </div>
              <Link href="/forgot-password" className="text-sm text-indigo-600 hover:text-indigo-500 dark:text-indigo-400">
                Forgot password?
              </Link>
            </div>

            {errors.general && (
              <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-4">
                <p className="text-sm text-red-600 dark:text-red-400">{errors.general}</p>
              </div>
            )}

            <button
              type="submit"
              disabled={isLoading}
              className="w-full bg-indigo-600 text-white py-3 px-4 rounded-lg font-medium hover:bg-indigo-700 focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isLoading ? (
                <div className="flex items-center justify-center">
                  <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  Signing in...
                </div>
              ) : (
                'Sign In'
              )}
            </button>
          </form>

          {/* Footer */}
          <div className="mt-8 text-center">
            {isAdding ? (
              <Link href="/dashboard" className="text-indigo-600 hover:text-indigo-500 dark:text-indigo-400 font-medium">
                Back to the dashboard
              </Link>
            ) : (
            <p className="text-gray-600 dark:text-gray-400">
              Don&apos;t have an account?{' '}
              <Link href="/register" className="text-indigo-600 hover:text-indigo-500 dark:text-indigo-400 font-medium">
                Sign up here
              </Link>
            </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
