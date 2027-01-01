'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useAuth } from '../../../contexts/AuthContext';
import ProtectedRoute from '../../../components/ProtectedRoute';
import axios from 'axios';
import config from '../../../config/config.json';
import AdminSidebar from '../../../components/AdminSidebar';
import { API_CONFIG } from '../../../lib/config';
import adminApi from '../../../lib/api';
import ServerSettingsPanel from './ServerSettingsPanel';
import AdminDrivePanel from './AdminDrivePanel';
import BugButtonPanel from './BugButtonPanel';

// The server only accepts app-config changes and admin uploads from a logged-in admin.
const adminAuthHeaders = () => {
  const token = typeof window !== 'undefined' ? localStorage.getItem('adminToken') : '';
  return token ? { Authorization: `Bearer ${token}` } : {};
};

// PUTs a file to a Google Drive resumable upload URL and resolves with the
// created Drive file. Plain XHR so no admin token is sent to Google.
const putToDrive = (uploadUrl, file, onProgress) => new Promise((resolve, reject) => {
  const xhr = new XMLHttpRequest();
  xhr.open('PUT', uploadUrl);
  xhr.setRequestHeader('Content-Type', 'application/vnd.android.package-archive');
  xhr.upload.onprogress = (event) => {
    if (event.lengthComputable) onProgress(Math.min(99, Math.round((event.loaded / event.total) * 100)));
  };
  xhr.onload = () => {
    let body = null;
    try { body = JSON.parse(xhr.responseText); } catch (_) {}
    if (xhr.status >= 200 && xhr.status < 300 && body?.id) resolve(body);
    else reject(new Error(body?.error?.message || `Google Drive upload failed (HTTP ${xhr.status})`));
  };
  xhr.onerror = () => reject(new Error('Upload to Google Drive was interrupted. Check your connection and try again.'));
  xhr.send(file);
});

// A bare 404 means the API server runs code without the APK routes
const apkErrorText = (error, fallback) => {
  if (error.response?.data?.message) return error.response.data.message;
  if (error.response?.status === 404) {
    return `${API_CONFIG.BASE_URL} has no APK upload yet. Deploy the latest server code there, or point the admin at a server that has it.`;
  }
  return error.message || fallback;
};

// Same rule as the server: letters, digits, . - _ (e.g. 2.1.8)
const APK_VERSION_PATTERN = /^[0-9A-Za-z][0-9A-Za-z._-]{0,39}$/;
const cleanApkVersion = (value) => String(value || '').trim().replace(/^v(?=\d)/i, '');

const formatSize = (bytes) => (bytes ? `${(bytes / (1024 * 1024)).toFixed(1)} MB` : '');

const AI_PROVIDERS = [
  { id: 'claude', label: 'Anthropic Claude', hint: 'API key from platform.claude.com → API keys. Starts with sk-ant-. It is billed there, apart from a claude.ai plan.' },
  { id: 'gemini', label: 'Google Gemini', hint: 'Google AI Studio key. Comma-separate multiple keys for quota failover.' },
  { id: 'openai', label: 'OpenAI ChatGPT', hint: 'From platform.openai.com. Starts with sk-.' },
  { id: 'cursor', label: 'Cursor API', hint: 'From Cursor Dashboard → API Keys. Starts with crsr_. In-app chat uses a no-repo Cloud Agent (Composer 2.5 Fast).' },
  { id: 'grok', label: 'xAI Grok', hint: 'xAI API key. Stored on the server and sent only to api.x.ai.' },
  { id: 'groq', label: 'Groq Cloud', hint: 'Groq API key. Stored on the server and sent only to api.groq.com.' },
];

// The app features that use AI without the user choosing a provider
const AI_FEATURES = [
  { id: 'captions', label: 'Caption suggestions', hint: 'Captions for photos people post' },
  { id: 'categories', label: 'Sorting posts', hint: 'Topics and safety labels for the feed' },
  { id: 'fitness', label: 'Fitness', hint: 'Food photos, coach and tips' },
  { id: 'recovery', label: 'Recovery coach', hint: 'Private health text: goes only to the one you pick, never to a backup' },
  { id: 'chat', label: 'AI contacts in chat', hint: 'Replies when someone messages an AI contact' },
];

const AI_MODEL_OPTIONS = {
  claude: [
    { id: 'claude-opus-5-6', label: 'Claude Opus 5.6 (recommended)' },
    { id: 'claude-sonnet-5-6', label: 'Claude Sonnet 5.6 (half the price)' },
    { id: 'claude-haiku-5-5', label: 'Claude Haiku 5.5 (fastest, cheapest)' },
    { id: 'claude-fable-5-2', label: 'Claude Fable 5.2 (most capable, double the price)' },
  ],
  gemini: [
    { id: 'gemini-3.8-flash', label: 'Gemini 3.8 Flash (recommended)' },
    { id: 'gemini-flash-latest', label: 'Gemini Flash (latest)' },
    { id: 'gemini-3.5-flash', label: 'Gemini 3.5 Flash' },
    { id: 'gemini-3.1-flash-lite', label: 'Gemini 3.1 Flash-Lite (fastest)' },
    { id: 'gemini-flash-lite-latest', label: 'Gemini Flash-Lite (latest)' },
  ],
  openai: [
    { id: 'gpt-4o-mini', label: 'GPT-4o mini' },
    { id: 'gpt-4o', label: 'GPT-4o' },
    { id: 'gpt-4.1-mini', label: 'GPT-4.1 mini' },
    { id: 'gpt-4.1', label: 'GPT-4.1' },
    { id: 'gpt-5-mini', label: 'GPT-5 mini' },
    { id: 'gpt-5', label: 'GPT-5' },
    { id: 'o4-mini', label: 'o4-mini' },
  ],
  cursor: [
    { id: 'composer-2.5', label: 'Composer 2.5 Fast' },
    { id: 'default', label: 'Auto (Composer 2.5 Fast)' },
    { id: 'grok-4.6', label: 'Cursor Grok 4.6' },
    { id: 'grok-4.5', label: 'Cursor Grok 4.5' },
    { id: 'claude-opus-5', label: 'Claude Opus 5' },
    { id: 'claude-sonnet-5', label: 'Claude Sonnet 5' },
    { id: 'claude-sonnet-4-5', label: 'Claude Sonnet 4.5' },
    { id: 'gpt-5.6-sol', label: 'GPT-5.6 Sol' },
    { id: 'gpt-5.5', label: 'GPT-5.5' },
    { id: 'gpt-5.4', label: 'GPT-5.4' },
    { id: 'gemini-3.1-pro', label: 'Gemini 3.1 Pro' },
    { id: 'claude-haiku-4-5', label: 'Claude Haiku 4.5' },
  ],
  grok: [
    { id: 'grok-3-mini', label: 'Grok 3 Mini (fast)' },
    { id: 'grok-3', label: 'Grok 3' },
  ],
  groq: [
    { id: 'openai/gpt-oss-20b', label: 'GPT-OSS 20B (fast, tool-capable)' },
    { id: 'openai/gpt-oss-120b', label: 'GPT-OSS 120B (higher quality)' },
    { id: 'qwen/qwen3.6-27b', label: 'Qwen 3.6 27B' },
  ],
};

const normalizeModelOption = (item) => {
  if (!item) return null;
  if (typeof item === 'string') {
    const id = item.trim();
    return id ? { id, label: id } : null;
  }
  const id = String(item.id || item.name || '').trim();
  if (!id) return null;
  return {
    id,
    label: String(item.label || item.displayName || item.name || id).trim() || id,
    aliases: Array.isArray(item.aliases) ? item.aliases : [],
  };
};

const mergeModelOptions = (...lists) => {
  const map = new Map();
  lists.forEach((list) => {
    const items = Array.isArray(list) ? list : [];
    items.forEach((raw) => {
      const item = normalizeModelOption(raw);
      if (!item) return;
      const prev = map.get(item.id);
      map.set(item.id, prev ? { ...prev, ...item, label: item.label || prev.label } : item);
    });
  });
  return Array.from(map.values());
};

const createEmptyAiSettings = () => ({
  defaultProvider: 'gemini',
  enabled: { claude: true, gemini: true, openai: true, cursor: true, grok: true, groq: true },
  models: {
    claude: 'claude-opus-5-6',
    gemini: 'gemini-3.8-flash',
    openai: 'gpt-4o-mini',
    cursor: 'composer-2.5',
    grok: 'grok-3-mini',
    groq: 'openai/gpt-oss-20b',
  },
  keys: { claude: '', gemini: '', openai: '', cursor: '', grok: '', groq: '' },
  configured: { claude: false, gemini: false, openai: false, cursor: false, grok: false, groq: false },
  features: {},
  featureChoices: {},
  claudeModels: [],
  cursorRepoUrl: '',
  cursorModels: mergeModelOptions(AI_MODEL_OPTIONS.cursor),
});

export default function SettingsPage() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [activeTab, setActiveTab] = useState('general');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  // Save stays off until the live values are loaded: saving the form's
  // placeholders would wipe the APK link, version and sign-up switch
  const [generalLoaded, setGeneralLoaded] = useState(false);
  const [aiLoaded, setAiLoaded] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });
  // Upload progress (0-100) of an APK going to Google Drive; null when idle
  const [apkProgress, setApkProgress] = useState(null);
  // Server job copying an APK from a link: { state, progress, message, ... }
  const [apkJob, setApkJob] = useState(null);
  const [apkLink, setApkLink] = useState('');
  const [apkDragging, setApkDragging] = useState(false);
  const apkJobRunning = apkJob?.state === 'downloading' || apkJob?.state === 'uploading';
  const apkBusy = apkProgress !== null || apkJobRunning;
  // Version of the APK being uploaded; the file is saved as connect-app-<version>.apk
  const [apkVersion, setApkVersion] = useState('');
  const [apkMakeLatest, setApkMakeLatest] = useState(true);
  // Every uploaded version, newest first (users pick one on the web download page)
  const [apkVersions, setApkVersions] = useState([]);
  const [apkVersionBusy, setApkVersionBusy] = useState('');
  const [aiSettings, setAiSettings] = useState(createEmptyAiSettings);
  const [aiLoading, setAiLoading] = useState(true);
  const [aiTesting, setAiTesting] = useState('');
  const [showAiKeys, setShowAiKeys] = useState({
    gemini: false,
    openai: false,
    cursor: false,
    grok: false,
  });
  const { admin } = useAuth();

  // Settings state
  const [settings, setSettings] = useState({
    general: {
      siteTitle: 'Connect',
      siteDescription: 'A modern social platform for connecting people',
      showAds: false,
      registerNewAccount: false,
      defaultTheme: 'dark',
      defaultLanguage: 'en',
      defaultTimezone: 'UTC',
      isMaintenanceMode: false,
      siteUrl: 'https://connect-bd.online/',
      siteLogo: config?.logo,
      apkUrl: '',
      appVersion: '',
      isNewVersionAvailable: false
    },
    user: {
      allowRegistration: true,
      requireEmailVerification: true,
      allowProfilePictures: true,
      allowBio: true,
      allowLocation: true,
      maxFriends: 5000,
      maxPostsPerDay: 50,
      accountDeactivationDays: 365
    },
    security: {
      passwordMinLength: 8,
      requireUppercase: true,
      requireLowercase: true,
      requireNumbers: true,
      requireSpecialChars: false,
      sessionTimeout: 24,
      maxLoginAttempts: 5,
      lockoutDuration: 15,
      twoFactorAuth: false
    },
    notifications: {
      emailNotifications: true,
      pushNotifications: true,
      smsNotifications: false,
      friendRequests: true,
      messages: true,
      posts: true,
      comments: true,
      systemUpdates: true
    },
    privacy: {
      profileVisibility: 'public',
      showEmail: false,
      showLocation: true,
      showOnlineStatus: true,
      allowSearch: true,
      dataRetention: 365,
      gdprCompliance: true,
      cookieConsent: true
    },
    appearance: {
      theme: 'auto',
      primaryColor: '#6366f1',
      secondaryColor: '#8b5cf6',
      logoUrl: '',
      faviconUrl: '',
      customCss: ''
    }
  });

  

  const settingsTabs = [
    { id: 'general', name: 'General', icon: 'M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z M15 12a3 3 0 11-6 0 3 3 0 016 0z' },
    { id: 'user', name: 'User Management', icon: 'M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197m13.5-9a2.5 2.5 0 11-5 0 2.5 2.5 0 015 0z' },
    { id: 'security', name: 'Security', icon: 'M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z' },
    { id: 'notifications', name: 'Notifications', icon: 'M15 17h5l-5 5-5-5h5v-5a7.5 7.5 0 00-15 0v5h5l-5 5-5-5h5V7a7.5 7.5 0 0115 0v10z' },
    { id: 'privacy', name: 'Privacy', icon: 'M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z' },
    { id: 'appearance', name: 'Appearance', icon: 'M7 21a4 4 0 01-4-4V5a2 2 0 012-2h4a2 2 0 012 2v12a4 4 0 01-4 4zM21 5a2 2 0 00-2-2h-4a2 2 0 00-2 2v12a4 4 0 004 4h4a2 2 0 002-2V5z' },
    { id: 'ai', name: 'AI', icon: 'M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z' },
    { id: 'servers', name: 'Servers', icon: 'M5 12h14M5 12a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v4a2 2 0 01-2 2M5 12a2 2 0 00-2 2v4a2 2 0 002 2h14a2 2 0 002-2v-4a2 2 0 00-2-2m-2-4h.01M17 16h.01' },
    { id: 'admin-drive', name: 'Admin Drive', icon: 'M3 15a4 4 0 004 4h9a5 5 0 10-.1-9.999 5.002 5.002 0 10-9.78 2.096A4.001 4.001 0 003 15z' },
    { id: 'bug-button', name: 'Bug button', icon: 'M8 9a4 4 0 018 0v6a4 4 0 01-8 0V9zM8 11H4m4 4H5m11-4h4m-4 4h3M9 6L7 4m8 2l2-2M12 11v8' }
  ];
  // Tabs that save themselves, so the page's Save button is hidden there
  const selfSavingTabs = ['servers', 'admin-drive', 'bug-button'];

  // Handle input changes
  const handleInputChange = (section, field, value) => {
    setSettings(prev => ({
      ...prev,
      [section]: {
        ...prev[section],
        [field]: value
      }
    }));
  };

  const applyAiPayload = (data = {}) => {
    const base = createEmptyAiSettings();
    setAiSettings({
      ...base,
      defaultProvider: data.defaultProvider || base.defaultProvider,
      enabled: { ...base.enabled, ...(data.enabled || {}) },
      models: { ...base.models, ...(data.models || {}) },
      configured: { ...base.configured, ...(data.configured || {}) },
      cursorRepoUrl: data.cursorRepoUrl || '',
      cursorModels: mergeModelOptions(base.cursorModels, data.cursorModels),
      features: data.features || {},
      featureChoices: data.featureChoices || {},
    });
    if (data.configured?.claude) fetchClaudeModels();
  };

  // The models the saved Claude key can use
  const fetchClaudeModels = async () => {
    try {
      const { data } = await adminApi.get('/ai-settings/claude-models', { timeout: 30000 });
      setAiSettings((prev) => ({ ...prev, claudeModels: Array.isArray(data?.models) ? data.models : [] }));
    } catch (_) {}
  };

  const fetchCursorModels = async () => {
    try {
      const res = await adminApi.get('/ai-settings/models', { timeout: 30000 });
      const live = Array.isArray(res.data?.models) ? res.data.models : [];
      if (!live.length) return;
      setAiSettings((prev) => ({
        ...prev,
        cursorModels: mergeModelOptions(AI_MODEL_OPTIONS.cursor, prev.cursorModels, live),
      }));
    } catch (_) {}
  };

  const fetchAiSettings = async () => {
    setAiLoading(true);
    try {
      const res = await adminApi.get('/ai-settings');
      applyAiPayload(res.data || {});
      setAiLoaded(true);
      fetchCursorModels();
    } catch (error) {
      setMessage({
        type: 'error',
        text: error.response?.data?.message || 'Failed to load AI settings',
      });
    } finally {
      setAiLoading(false);
    }
  };

  // ?tab=admin-drive opens a tab; ?gdrive=… is the result of a Google sign-in
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const tab = params.get('tab');
    if (tab) setActiveTab(tab);
    const result = params.get('gdrive');
    if (result === 'connected') setMessage({ type: 'success', text: `Connected ${params.get('email') || params.get('account')} as the admin Drive. All servers will use it within 30 seconds.` });
    if (result === 'error') setMessage({ type: 'error', text: `Connecting Google Drive failed: ${params.get('message') || 'unknown error'}` });
    if (tab || result) window.history.replaceState(null, '', window.location.pathname);
  }, []);

  useEffect(() => {
    const fetchSettings = async () => {
      try {
        const res = await axios.get(API_CONFIG.BASE_URL + '/api/connect');
        if (res.status === 200 && res.data && typeof res.data === 'object') {
          setSettings(prev => ({
            ...prev,
            general: { ...prev.general, ...res.data }
          }));
          setGeneralLoaded(true);
          return;
        }
        throw new Error(`HTTP ${res.status}`);
      } catch (error) {
        setMessage({
          type: 'error',
          text: `Could not load the current settings (${error.response?.data?.message || error.message}). Saving is off so the live settings are not overwritten; reload the page to try again.`,
        });
      }
    };
    fetchSettings();
    fetchAiSettings();
  }, []);

  // Handle form submission
  const handleSave = async (section) => {
    if (section === 'ai' ? !aiLoaded : !generalLoaded) {
      setMessage({ type: 'error', text: 'The current settings have not loaded, so saving is off. Reload the page and try again.' });
      return;
    }
    setSaving(true);
    setMessage({ type: '', text: '' });

    try {
      if (section === 'ai') {
        const payload = {
          defaultProvider: aiSettings.defaultProvider,
          enabled: aiSettings.enabled,
          models: aiSettings.models,
          cursorRepoUrl: aiSettings.cursorRepoUrl,
          features: aiSettings.features,
          keys: {},
        };
        AI_PROVIDERS.forEach(({ id: provider }) => {
          const value = String(aiSettings.keys?.[provider] || '').trim();
          if (value) payload.keys[provider] = value;
        });
        const res = await adminApi.put('/ai-settings', payload);
        applyAiPayload(res.data || {});
        fetchCursorModels();
        const saved = { type: 'success', text: 'AI settings saved. Connect apps will use these defaults immediately.' };
        setMessage(saved);
        // A connection test may have put its answer there in the meantime
        setTimeout(() => setMessage((now) => (now === saved ? { type: '', text: '' } : now)), 3000);
        return;
      }

      let res = await axios.put(API_CONFIG.BASE_URL + '/api/connect', settings.general, { headers: adminAuthHeaders() });
      if (res.status === 200 || res.status === 201) {
        setSettings(prev => ({
          ...prev,
          general: {
            ...res.data
          }
        }));
        setMessage({ type: 'success', text: `${section.charAt(0).toUpperCase() + section.slice(1)} settings saved successfully!` });
      } else {
        setMessage({ type: 'error', text: 'Failed to save settings. Please try again.' });
      }

      setTimeout(() => setMessage({ type: '', text: '' }), 3000);
    } catch (error) {
      setMessage({
        type: 'error',
        text: error.response?.data?.message || 'Failed to save settings. Please try again.',
      });
    } finally {
      setSaving(false);
    }
  };

  // Server answer after an APK change: { apkUrl, appVersion, versions }
  const applyApkState = (data) => {
    if (!data) return;
    if (Array.isArray(data.versions)) setApkVersions(data.versions);
    if (data.apkUrl !== undefined) handleInputChange('general', 'apkUrl', data.apkUrl || '');
    if (data.appVersion !== undefined) handleInputChange('general', 'appVersion', data.appVersion || '');
  };

  const apkSavedMessage = (version, latest) => ({
    type: 'success',
    text: latest
      ? `connect-app-${version}.apk is saved and is now the latest version. Android apps on older versions will update to it.`
      : `connect-app-${version}.apk is saved. Users can pick it on the download page; the latest version did not change.`,
  });

  // Checked before an upload or copy starts
  const readApkVersion = () => {
    const version = cleanApkVersion(apkVersion);
    if (!APK_VERSION_PATTERN.test(version)) {
      setMessage({ type: 'error', text: 'Enter the APK version first, e.g. 2.1.8 (letters, numbers, . - _)' });
      return null;
    }
    if (apkVersions.some((v) => v.version === version)
      && !window.confirm(`Version ${version} already exists. Replace its APK file?`)) return null;
    return version;
  };

  const loadApkVersions = async () => {
    try {
      const { data } = await adminApi.get('/apk/versions');
      if (Array.isArray(data?.versions)) setApkVersions(data.versions);
    } catch (_) {
      // Older server without version history: the list stays empty
    }
  };

  const makeApkLatest = async (row) => {
    if (!window.confirm(`Make ${row.version} the latest version? Android apps on other versions will be offered ${row.version}.`)) return;
    setApkVersionBusy(row.id);
    try {
      const { data } = await adminApi.post(`/apk/versions/${encodeURIComponent(row.id)}/latest`);
      applyApkState(data);
      setMessage({ type: 'success', text: `${row.version} is now the latest version.` });
    } catch (error) {
      setMessage({ type: 'error', text: apkErrorText(error, 'Could not change the latest version') });
    } finally {
      setApkVersionBusy('');
    }
  };

  const deleteApkVersion = async (row) => {
    if (!window.confirm(`Delete version ${row.version}? Its APK file is removed from Google Drive and users can no longer download it.`)) return;
    setApkVersionBusy(row.id);
    try {
      const { data } = await adminApi.delete(`/apk/versions/${encodeURIComponent(row.id)}`);
      applyApkState(data);
      setMessage({ type: 'success', text: `Version ${row.version} deleted.` });
    } catch (error) {
      setMessage({ type: 'error', text: apkErrorText(error, 'Could not delete the version') });
    } finally {
      setApkVersionBusy('');
    }
  };

  // The APK goes from the browser straight to Google Drive (the API's proxy
  // rejects large uploads); the server only creates the upload and saves it.
  const uploadApkFile = async (file) => {
    if (!file || apkBusy) return;
    setMessage({ type: '', text: '' });
    const head = new Uint8Array(await file.slice(0, 4).arrayBuffer());
    const isZip = head[0] === 0x50 && head[1] === 0x4b && head[2] === 0x03 && head[3] === 0x04;
    if (!/\.apk$/i.test(file.name) || !isZip) {
      setMessage({ type: 'error', text: 'Choose an Android .apk file' });
      return;
    }
    const version = readApkVersion();
    if (!version) return;
    const makeLatest = apkMakeLatest;
    setApkProgress(0);
    try {
      const { data: session } = await adminApi.post('/apk/upload-session', { name: file.name, size: file.size, version });
      const driveFile = await putToDrive(session.uploadUrl, file, setApkProgress);
      setApkProgress(100);
      const res = await adminApi.post('/apk/complete', { account: session.account, fileId: driveFile.id, version, makeLatest });
      applyApkState(res.data);
      setApkVersion('');
      setMessage(apkSavedMessage(version, res.data?.appVersion === version));
    } catch (error) {
      setMessage({
        type: 'error',
        text: apkErrorText(error, 'APK upload failed'),
      });
    } finally {
      setApkProgress(null);
    }
  };

  const copyApkFromLink = async () => {
    if (!apkLink.trim() || apkBusy) return;
    setMessage({ type: '', text: '' });
    const version = readApkVersion();
    if (!version) return;
    try {
      const res = await adminApi.post('/apk/from-url', { url: apkLink.trim(), version, makeLatest: apkMakeLatest });
      setApkJob(res.data);
    } catch (error) {
      setMessage({
        type: 'error',
        text: apkErrorText(error, 'Could not copy the APK'),
      });
    }
  };

  // Poll the server while it copies an APK from a link
  useEffect(() => {
    if (!apkJobRunning) return undefined;
    const timer = setInterval(async () => {
      try {
        const { data } = await adminApi.get('/apk/status');
        setApkJob(data);
        if (data.state === 'done') {
          applyApkState({ apkUrl: data.apkUrl, appVersion: data.appVersion });
          loadApkVersions();
          setMessage(apkSavedMessage(data.version, data.appVersion === data.version));
          setApkLink('');
          setApkVersion('');
        } else if (data.state === 'failed') {
          setMessage({ type: 'error', text: data.message || 'Could not copy the APK' });
        }
      } catch (_) {
        // Keep polling; the copy continues on the server
      }
    }, 2000);
    return () => clearInterval(timer);
  }, [apkJobRunning]);

  // A copy started before this page was opened
  useEffect(() => {
    loadApkVersions();
    adminApi.get('/apk/status').then(({ data }) => {
      if (data?.state === 'downloading' || data?.state === 'uploading') setApkJob(data);
    }).catch(() => {});
  }, []);

  const handleAiField = (field, value) => {
    setAiSettings((prev) => ({ ...prev, [field]: value }));
  };

  const handleAiNested = (group, field, value) => {
    setAiSettings((prev) => ({
      ...prev,
      [group]: {
        ...(prev[group] || {}),
        [field]: value,
      },
    }));
  };

  const handleClearAiKey = async (provider) => {
    setSaving(true);
    setMessage({ type: '', text: '' });
    try {
      const res = await adminApi.put('/ai-settings', { clearKeys: [provider] });
      applyAiPayload(res.data || {});
      setMessage({ type: 'success', text: `${provider} key removed.` });
      setTimeout(() => setMessage({ type: '', text: '' }), 3000);
    } catch (error) {
      setMessage({
        type: 'error',
        text: error.response?.data?.message || 'Failed to remove key',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleTestAi = async (provider) => {
    setAiTesting(provider);
    setMessage({ type: '', text: '' });
    try {
      const res = await adminApi.post(
        '/ai-settings/test',
        {
          provider,
          model: aiSettings.models?.[provider],
          apiKey: aiSettings.keys?.[provider] || undefined,
        },
        { timeout: provider === 'cursor' ? 180000 : 60000 },
      );
      setMessage({
        type: 'success',
        text: `${AI_PROVIDERS.find((item) => item.id === provider)?.label || provider} replied: ${res.data?.reply || 'OK'}`,
      });
    } catch (error) {
      setMessage({
        type: 'error',
        text: error.response?.data?.message || error.message || 'Connection test failed',
      });
    } finally {
      setAiTesting('');
    }
  };

  // Render form field
  const renderField = (section, field, label, type = 'text', options = [], hint = '') => {
    const value = settings[section][field];
    
    return (
      <div className="space-y-2">
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
          {label}
        </label>
        {type === 'select' ? (
          <select
            value={value}
            onChange={(e) => handleInputChange(section, field, e.target.value)}
            className="block w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
          >
            {options.map(option => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </select>
        ) : type === 'textarea' ? (
          <textarea
            value={value}
            onChange={(e) => handleInputChange(section, field, e.target.value)}
            rows={3}
            className="block w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white placeholder-gray-500 dark:placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
          />
        ) : type === 'checkbox' ? (
          <div className="flex items-center">
            <input
              type="checkbox"
              checked={value}
              onChange={(e) => handleInputChange(section, field, e.target.checked)}
              className="h-4 w-4 text-indigo-600 focus:ring-indigo-500 border-gray-300 dark:border-gray-600 rounded"
            />
            <label className="ml-2 block text-sm text-gray-900 dark:text-white">
              {label}
            </label>
          </div>
        ) : type === 'number' ? (
          <input
            type="number"
            value={value}
            onChange={(e) => handleInputChange(section, field, parseInt(e.target.value))}
            className="block w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
          />
        ) : (
          <input
            type={type}
            value={value}
            onChange={(e) => handleInputChange(section, field, e.target.value)}
            className="block w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white placeholder-gray-500 dark:placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
          />
        )}
        {hint && (
          <p className="text-xs text-gray-500 dark:text-gray-400">{hint}</p>
        )}
      </div>
    );
  };

  return (
    <ProtectedRoute>
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex">
        {/* Sidebar */}
        <AdminSidebar sidebarOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

        {/* Main content */}
        <div className="flex-1 flex flex-col min-w-0">
          {/* Top bar */}
          <div className="sticky top-0 z-40 flex h-16 shrink-0 items-center gap-x-4 border-b border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 px-4 shadow-sm sm:gap-x-6 sm:px-6 lg:px-8">
            <button
              type="button"
              className="-m-2.5 p-2.5 text-gray-700 dark:text-gray-300 lg:hidden"
              onClick={() => setSidebarOpen(true)}
            >
              <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>

            <div className="flex flex-1 gap-x-4 self-stretch lg:gap-x-6">
              <div className="flex flex-1"></div>
              <div className="flex items-center gap-x-4 lg:gap-x-6">
                <div className="flex items-center gap-x-3">
                  <div className="h-8 w-8 rounded-full bg-indigo-600 flex items-center justify-center">
                    <span className="text-sm font-medium text-white">
                      {admin?.fullName?.split(' ').map(n => n[0]).join('').toUpperCase() || 'A'}
                    </span>
                  </div>
                  <div className="hidden lg:block">
                    <p className="text-sm font-medium text-gray-900 dark:text-white">
                      {admin?.fullName || 'Admin'}
                    </p>
                    <p className="text-xs text-gray-500 dark:text-gray-400">
                      {admin?.role || 'Administrator'}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Page content */}
          <main className="flex-1 py-8">
            <div className="px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
              {/* Page header */}
              <div className="mb-8">
                <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Settings</h1>
                <p className="mt-2 text-gray-600 dark:text-gray-400">Manage your platform configuration and preferences.</p>
              </div>

              {/* Message */}
              {message.text && (
                <div className={`mb-6 p-4 rounded-lg ${
                  message.type === 'success' 
                    ? 'bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800' 
                    : 'bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800'
                }`}>
                  <div className="flex">
                    <div className="flex-shrink-0">
                      {message.type === 'success' ? (
                        <svg className="h-5 w-5 text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                        </svg>
                      ) : (
                        <svg className="h-5 w-5 text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                      )}
                    </div>
                    <div className="ml-3">
                      <p className={`text-sm font-medium ${
                        message.type === 'success' 
                          ? 'text-green-800 dark:text-green-200' 
                          : 'text-red-800 dark:text-red-200'
                      }`}>
                        {message.text}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              <div className="flex flex-col lg:flex-row gap-8">
                {/* Settings Navigation */}
                <div className="lg:w-64 flex-shrink-0">
                  <nav className="space-y-1">
                    {settingsTabs.map((tab) => (
                      <button
                        key={tab.id}
                        onClick={() => setActiveTab(tab.id)}
                        className={`w-full flex items-center px-3 py-2 text-sm font-medium rounded-lg transition-colors ${
                          activeTab === tab.id
                            ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900 dark:text-indigo-200'
                            : 'text-gray-700 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-700'
                        }`}
                      >
                        <svg className="w-5 h-5 mr-3 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={tab.icon} />
                        </svg>
                        {tab.name}
                      </button>
                    ))}
                  </nav>
                </div>

                {/* Settings Content */}
                <div className="flex-1 min-w-0">
                  <div className="bg-white dark:bg-gray-800 shadow rounded-lg">
                    <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-700">
                      <h3 className="text-lg font-medium text-gray-900 dark:text-white">
                        {settingsTabs.find(tab => tab.id === activeTab)?.name} Settings
                      </h3>
                    </div>
                    <div className="px-6 py-6">
                      {/* General Settings */}
                      {activeTab === 'general' && (
                        <div className="space-y-6">
                          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
                            {/* Site Logo Uploader */}
                            <div className="col-span-2">
                              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                Site Logo
                              </label>
                              <div className="flex items-center space-x-4">
                                {settings.general.siteLogo && (
                                  <img
                                    src={settings.general.siteLogo}
                                    alt="Site Logo"
                                    className="h-12 w-12 rounded bg-gray-100 dark:bg-gray-700 object-contain border border-gray-200 dark:border-gray-600"
                                  />
                                )}
                                <input
                                  type="file"
                                  accept="image/*"
                                  onChange={async (e) => {
                                    const file = e.target.files[0];
                                    if (!file) return;
                                    // Optionally show a loading state here
                                    const formData = new FormData();
                                    formData.append('image', file);

                                    try {
                                      // Replace with your actual upload endpoint
                                      const res = await axios.post(API_CONFIG.BASE_URL + '/api/upload/admin', formData, {
                                        method: 'POST',
                                        headers: {
                                          'Content-Type': 'multipart/form-data',
                                          ...adminAuthHeaders(),
                                        }
                                      });
                                      if (res.data.secure_url) {
                                        handleInputChange('general', 'siteLogo', res.data.secure_url);
                                      }
                                    } catch (err) {
                                      // Optionally handle error
                                    }
                                  }}
                                  className="block text-sm text-gray-500
                                    file:mr-4 file:py-2 file:px-4
                                    file:rounded-lg file:border-0
                                    file:text-sm file:font-semibold
                                    file:bg-indigo-50 file:text-indigo-700
                                    hover:file:bg-indigo-100
                                    dark:file:bg-gray-700 dark:file:text-indigo-200
                                  "
                                />
                              </div>
                              <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
                                Upload a logo for your site. Recommended size: 120x120px.
                              </p>
                            </div>
                            {renderField('general', 'siteTitle', 'Site Title')}
                            {renderField('general', 'siteUrl', 'Site URL', 'url')}
                            <div className="space-y-2 sm:col-span-2">
                              {renderField('general', 'apkUrl', 'APK URL', 'url')}
                              <div className="flex flex-wrap items-end gap-4">
                                <label className="block">
                                  <span className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Version of the APK you upload</span>
                                  <input
                                    value={apkVersion}
                                    onChange={(e) => setApkVersion(e.target.value)}
                                    placeholder={settings.general.appVersion ? `Latest is ${settings.general.appVersion}` : 'e.g. 2.1.8'}
                                    maxLength={40}
                                    disabled={apkBusy}
                                    className="block w-48 px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white placeholder-gray-500 dark:placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                                  />
                                </label>
                                <label className="flex items-center gap-2 pb-2 text-sm text-gray-700 dark:text-gray-300">
                                  <input
                                    type="checkbox"
                                    checked={apkMakeLatest}
                                    onChange={(e) => setApkMakeLatest(e.target.checked)}
                                    disabled={apkBusy}
                                    className="h-4 w-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                                  />
                                  Make it the latest version (apps update to it)
                                </label>
                              </div>
                              {cleanApkVersion(apkVersion) && APK_VERSION_PATTERN.test(cleanApkVersion(apkVersion)) && (
                                <p className="text-xs text-gray-500 dark:text-gray-400">Saved as <code>connect-app-{cleanApkVersion(apkVersion)}.apk</code></p>
                              )}
                              <div
                                onDragOver={(e) => { e.preventDefault(); if (!apkBusy) setApkDragging(true); }}
                                onDragLeave={() => setApkDragging(false)}
                                onDrop={(e) => {
                                  e.preventDefault();
                                  setApkDragging(false);
                                  uploadApkFile(e.dataTransfer.files?.[0]);
                                }}
                                className={`rounded-lg border-2 border-dashed p-4 text-center text-sm transition-colors ${apkDragging ? 'border-indigo-500 bg-indigo-50 dark:bg-gray-700' : 'border-gray-300 dark:border-gray-600'}`}
                              >
                                {apkProgress !== null ? (
                                  <p className="text-gray-700 dark:text-gray-200">
                                    {apkProgress < 100 ? `Uploading to Google Drive… ${apkProgress}%` : 'Saving…'}
                                  </p>
                                ) : (
                                  <p className="text-gray-600 dark:text-gray-300">
                                    Drag and drop the APK here, or{' '}
                                    <label className={`font-semibold text-indigo-600 dark:text-indigo-300 ${apkBusy ? 'opacity-60 cursor-wait' : 'cursor-pointer hover:underline'}`}>
                                      choose a file
                                      <input
                                        type="file"
                                        accept=".apk,application/vnd.android.package-archive"
                                        className="hidden"
                                        disabled={apkBusy}
                                        onChange={(e) => {
                                          const file = e.target.files?.[0];
                                          e.target.value = '';
                                          uploadApkFile(file);
                                        }}
                                      />
                                    </label>
                                  </p>
                                )}
                              </div>
                              <div className="flex gap-2">
                                <input
                                  type="url"
                                  value={apkLink}
                                  onChange={(e) => setApkLink(e.target.value)}
                                  placeholder="Or paste an APK link (Google Drive share link works)"
                                  disabled={apkBusy}
                                  className="block w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white placeholder-gray-500 dark:placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                                />
                                <button
                                  type="button"
                                  onClick={copyApkFromLink}
                                  disabled={apkBusy || !apkLink.trim()}
                                  className="shrink-0 px-3 py-2 rounded-lg text-sm font-semibold bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50"
                                >
                                  {apkJobRunning
                                    ? apkJob.state === 'uploading' ? 'Saving…' : `Copying… ${apkJob.progress || 0}%`
                                    : 'Copy to Drive'}
                                </button>
                              </div>
                              <p className="text-xs text-gray-500 dark:text-gray-400">
                                Stored in the admin Drive (Settings → Admin Drive). Earlier versions are kept so users can choose one on the download page. A Drive link must be shared as &quot;Anyone with the link&quot;.
                              </p>
                              <div className="rounded-lg border border-gray-200 dark:border-gray-700">
                                <div className="flex items-center justify-between px-3 py-2 border-b border-gray-200 dark:border-gray-700">
                                  <p className="text-sm font-semibold text-gray-900 dark:text-white">All versions ({apkVersions.length})</p>
                                  <button type="button" onClick={loadApkVersions} className="text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-300">Refresh</button>
                                </div>
                                {apkVersions.length === 0 ? (
                                  <p className="px-3 py-3 text-sm text-gray-500">No versions uploaded yet.</p>
                                ) : (
                                  <ul className="divide-y divide-gray-100 dark:divide-gray-700">
                                    {apkVersions.map((row) => (
                                      <li key={row.id} className="flex flex-wrap items-center gap-3 px-3 py-2">
                                        <div className="min-w-[160px] flex-1">
                                          <p className="text-sm font-medium text-gray-900 dark:text-white">
                                            {row.version}
                                            {row.latest && <span className="ml-2 rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-emerald-700 dark:bg-emerald-900 dark:text-emerald-300">Latest</span>}
                                          </p>
                                          <p className="text-xs text-gray-500 dark:text-gray-400">
                                            {[row.fileName, formatSize(row.size), row.createdAt && new Date(row.createdAt).toLocaleDateString()].filter(Boolean).join(' · ')}
                                          </p>
                                        </div>
                                        <a href={row.url} target="_blank" rel="noreferrer" className="text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-300">Download</a>
                                        {!row.latest && (
                                          <>
                                            <button type="button" disabled={apkVersionBusy === row.id} onClick={() => makeApkLatest(row)} className="px-2 py-1 rounded border border-gray-300 dark:border-gray-600 text-xs text-gray-700 dark:text-gray-300 disabled:opacity-40">Make latest</button>
                                            <button type="button" disabled={apkVersionBusy === row.id} onClick={() => deleteApkVersion(row)} className="px-2 py-1 rounded border border-gray-300 dark:border-gray-600 text-xs text-red-600 dark:text-red-400 disabled:opacity-40">Delete</button>
                                          </>
                                        )}
                                      </li>
                                    ))}
                                  </ul>
                                )}
                              </div>
                            </div>
                            {renderField('general', 'ipaUrl', 'IPA URL', 'url')}
                          {renderField('general', 'appVersion', 'App Version', 'text', [],
                            'Android apps on an older version download the APK URL and update themselves. Uploading an APK as the latest fills this in.')}
                          {renderField('general', 'isNewVersionAvailable', 'Is New Version Available', 'checkbox')}
                            {renderField('general', 'showAds', 'Show Ads', 'checkbox')}
                            {renderField('general', 'registerNewAccount', 'Register New Account', 'checkbox')}
                            {renderField('general', 'defaultTheme', 'Default Theme', 'select', [
                              { value: 'light', label: 'Light' },
                              { value: 'dark', label: 'Dark' }
                            ])}
                            {renderField('general', 'defaultLanguage', 'Default Language', 'select', [
                              { value: 'en', label: 'English' },
                              { value: 'es', label: 'Spanish' },
                            ])}
                            {renderField('general', 'adminEmail', 'Admin Email', 'email')}

                            {renderField('general', 'isMaintenanceMode', 'Maintenance Mode', 'checkbox')}
                          </div>
                          {renderField('general', 'siteDescription', 'Site Description', 'textarea')}
                        </div>
                      )}

                      {/* User Management Settings */}
                      {activeTab === 'user' && (
                        <div className="space-y-6">
                          <div className="space-y-4">
                            <h4 className="text-md font-medium text-gray-900 dark:text-white">Registration & Verification</h4>
                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                              {renderField('user', 'allowRegistration', 'Allow User Registration', 'checkbox')}
                              {renderField('user', 'requireEmailVerification', 'Require Email Verification', 'checkbox')}
                            </div>
                          </div>

                          <div className="space-y-4">
                            <h4 className="text-md font-medium text-gray-900 dark:text-white">Profile Settings</h4>
                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                              {renderField('user', 'allowProfilePictures', 'Allow Profile Pictures', 'checkbox')}
                              {renderField('user', 'allowBio', 'Allow Bio', 'checkbox')}
                              {renderField('user', 'allowLocation', 'Allow Location', 'checkbox')}
                            </div>
                          </div>

                          <div className="space-y-4">
                            <h4 className="text-md font-medium text-gray-900 dark:text-white">Limits & Restrictions</h4>
                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                              {renderField('user', 'maxFriends', 'Max Friends', 'number')}
                              {renderField('user', 'maxPostsPerDay', 'Max Posts Per Day', 'number')}
                              {renderField('user', 'accountDeactivationDays', 'Account Deactivation (Days)', 'number')}
                            </div>
                          </div>
                        </div>
                      )}

                      {/* Security Settings */}
                      {activeTab === 'security' && (
                        <div className="space-y-6">
                          <div className="space-y-4">
                            <h4 className="text-md font-medium text-gray-900 dark:text-white">Password Requirements</h4>
                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                              {renderField('security', 'passwordMinLength', 'Minimum Length', 'number')}
                              {renderField('security', 'requireUppercase', 'Require Uppercase', 'checkbox')}
                              {renderField('security', 'requireLowercase', 'Require Lowercase', 'checkbox')}
                              {renderField('security', 'requireNumbers', 'Require Numbers', 'checkbox')}
                              {renderField('security', 'requireSpecialChars', 'Require Special Characters', 'checkbox')}
                            </div>
                          </div>

                          <div className="space-y-4">
                            <h4 className="text-md font-medium text-gray-900 dark:text-white">Session & Login</h4>
                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                              {renderField('security', 'sessionTimeout', 'Session Timeout (Hours)', 'number')}
                              {renderField('security', 'maxLoginAttempts', 'Max Login Attempts', 'number')}
                              {renderField('security', 'lockoutDuration', 'Lockout Duration (Minutes)', 'number')}
                              {renderField('security', 'twoFactorAuth', 'Enable Two-Factor Authentication', 'checkbox')}
                            </div>
                          </div>
                        </div>
                      )}

                      {/* Notification Settings */}
                      {activeTab === 'notifications' && (
                        <div className="space-y-6">
                          <div className="space-y-4">
                            <h4 className="text-md font-medium text-gray-900 dark:text-white">Notification Channels</h4>
                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                              {renderField('notifications', 'emailNotifications', 'Email Notifications', 'checkbox')}
                              {renderField('notifications', 'pushNotifications', 'Push Notifications', 'checkbox')}
                              {renderField('notifications', 'smsNotifications', 'SMS Notifications', 'checkbox')}
                            </div>
                          </div>

                          <div className="space-y-4">
                            <h4 className="text-md font-medium text-gray-900 dark:text-white">Notification Types</h4>
                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                              {renderField('notifications', 'friendRequests', 'Friend Requests', 'checkbox')}
                              {renderField('notifications', 'messages', 'Messages', 'checkbox')}
                              {renderField('notifications', 'posts', 'Posts', 'checkbox')}
                              {renderField('notifications', 'comments', 'Comments', 'checkbox')}
                              {renderField('notifications', 'systemUpdates', 'System Updates', 'checkbox')}
                            </div>
                          </div>
                        </div>
                      )}

                      {/* Privacy Settings */}
                      {activeTab === 'privacy' && (
                        <div className="space-y-6">
                          <div className="space-y-4">
                            <h4 className="text-md font-medium text-gray-900 dark:text-white">Profile Visibility</h4>
                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                              {renderField('privacy', 'profileVisibility', 'Default Profile Visibility', 'select', [
                                { value: 'public', label: 'Public' },
                                { value: 'friends', label: 'Friends Only' },
                                { value: 'private', label: 'Private' }
                              ])}
                              {renderField('privacy', 'showEmail', 'Show Email Address', 'checkbox')}
                              {renderField('privacy', 'showLocation', 'Show Location', 'checkbox')}
                              {renderField('privacy', 'showOnlineStatus', 'Show Online Status', 'checkbox')}
                              {renderField('privacy', 'allowSearch', 'Allow Search', 'checkbox')}
                            </div>
                          </div>

                          <div className="space-y-4">
                            <h4 className="text-md font-medium text-gray-900 dark:text-white">Data & Compliance</h4>
                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                              {renderField('privacy', 'dataRetention', 'Data Retention (Days)', 'number')}
                              {renderField('privacy', 'gdprCompliance', 'GDPR Compliance', 'checkbox')}
                              {renderField('privacy', 'cookieConsent', 'Cookie Consent Required', 'checkbox')}
                            </div>
                          </div>
                        </div>
                      )}

                      {/* Appearance Settings */}
                      {activeTab === 'appearance' && (
                        <div className="space-y-6">
                          <div className="space-y-4">
                            <h4 className="text-md font-medium text-gray-900 dark:text-white">Theme & Colors</h4>
                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                              {renderField('appearance', 'theme', 'Theme', 'select', [
                                { value: 'auto', label: 'Auto' },
                                { value: 'light', label: 'Light' },
                                { value: 'dark', label: 'Dark' }
                              ])}
                              {renderField('appearance', 'primaryColor', 'Primary Color', 'color')}
                              {renderField('appearance', 'secondaryColor', 'Secondary Color', 'color')}
                            </div>
                          </div>

                          <div className="space-y-4">
                            <h4 className="text-md font-medium text-gray-900 dark:text-white">Branding</h4>
                            <div className="space-y-4">
                              {renderField('appearance', 'logoUrl', 'Logo URL', 'url')}
                              {renderField('appearance', 'faviconUrl', 'Favicon URL', 'url')}
                              {renderField('appearance', 'customCss', 'Custom CSS', 'textarea')}
                            </div>
                          </div>
                        </div>
                      )}

                      {activeTab === 'ai' && (
                        <div className="space-y-8">
                          {aiLoading ? (
                            <p className="text-sm text-gray-500 dark:text-gray-400">Loading AI settings…</p>
                          ) : (
                            <>
                              <p className="text-sm text-gray-600 dark:text-gray-400">
                                These are the platform defaults for the Connect AI Agent. API keys stay on the server and are never sent to the web or mobile apps. Users can still pick a provider in the agent, but they use the keys you save here. Cursor Cloud Agents are coding VMs — Composer 2.5 Fast is used for in-app chat and a repo is never attached. Gemini Flash or GPT-4o mini will still feel quicker if you add those keys.
                              </p>

                              <div className="space-y-3">
                                <h4 className="text-md font-medium text-gray-900 dark:text-white">Default provider</h4>
                                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                                  {AI_PROVIDERS.map((item) => {
                                    const active = aiSettings.defaultProvider === item.id;
                                    return (
                                      <button
                                        key={item.id}
                                        type="button"
                                        onClick={() => handleAiField('defaultProvider', item.id)}
                                        className={`rounded-lg border px-4 py-3 text-left transition-colors ${
                                          active
                                            ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-900/30'
                                            : 'border-gray-300 dark:border-gray-600 hover:border-indigo-400'
                                        }`}
                                      >
                                        <div className="text-sm font-semibold text-gray-900 dark:text-white">{item.label}</div>
                                        <div className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                                          {aiSettings.configured?.[item.id] ? 'Key saved' : 'No key yet'}
                                        </div>
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>

                              {Object.keys(aiSettings.featureChoices).length > 0 && (
                                <div className="space-y-3">
                                  <div>
                                    <h4 className="text-md font-medium text-gray-900 dark:text-white">Which AI does what</h4>
                                    <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                                      In the AI Agent people pick a provider themselves. AI Posts and AI Content Studio have their own menus. Voice to text and picture making use other services, because Claude can do neither.
                                    </p>
                                  </div>
                                  <div className="divide-y divide-gray-200 rounded-lg border border-gray-200 dark:divide-gray-700 dark:border-gray-700">
                                    {AI_FEATURES.filter((feature) => aiSettings.featureChoices[feature.id]).map((feature) => (
                                      <label key={feature.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                                        <span>
                                          <span className="block text-sm font-medium text-gray-900 dark:text-white">{feature.label}</span>
                                          <span className="block text-xs text-gray-500 dark:text-gray-400">{feature.hint}</span>
                                        </span>
                                        <select
                                          value={aiSettings.features[feature.id] || 'default'}
                                          onChange={(e) => handleAiNested('features', feature.id, e.target.value)}
                                          className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-sm text-gray-900 dark:text-white sm:w-64"
                                        >
                                          {feature.id !== 'recovery' && <option value="default">Default provider</option>}
                                          {aiSettings.featureChoices[feature.id].map((id) => (
                                            <option key={id} value={id}>
                                              {AI_PROVIDERS.find((item) => item.id === id)?.label || id}
                                              {aiSettings.configured?.[id] ? '' : ' (no key yet)'}
                                            </option>
                                          ))}
                                        </select>
                                      </label>
                                    ))}
                                  </div>
                                </div>
                              )}

                              {AI_PROVIDERS.map((item) => {
                                const modelOptions = mergeModelOptions(
                                  item.id === 'claude' ? aiSettings.claudeModels : [],
                                  AI_MODEL_OPTIONS[item.id],
                                  item.id === 'cursor' ? aiSettings.cursorModels : [],
                                );
                                const selectedModel = String(aiSettings.models?.[item.id] || '');
                                const matchedOption = modelOptions.find(
                                  (opt) =>
                                    opt.id === selectedModel ||
                                    (opt.aliases || []).includes(selectedModel),
                                );
                                const hasCustomModel = Boolean(selectedModel) && !matchedOption;
                                return (
                                  <div key={item.id} className="rounded-lg border border-gray-200 dark:border-gray-700 p-4 space-y-4">
                                    <div className="flex items-start justify-between gap-4">
                                      <div>
                                        <h4 className="text-md font-medium text-gray-900 dark:text-white">{item.label}</h4>
                                        <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">{item.hint}</p>
                                      </div>
                                      <label className="inline-flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
                                        <input
                                          type="checkbox"
                                          checked={aiSettings.enabled?.[item.id] !== false}
                                          onChange={(e) => handleAiNested('enabled', item.id, e.target.checked)}
                                          className="h-4 w-4 text-indigo-600 focus:ring-indigo-500 border-gray-300 rounded"
                                        />
                                        Enabled
                                      </label>
                                    </div>

                                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                      <div className="space-y-2">
                                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Default model</label>
                                        <select
                                          value={hasCustomModel ? '__custom__' : (matchedOption?.id || selectedModel || modelOptions[0]?.id || '__custom__')}
                                          onChange={(e) =>
                                            handleAiNested(
                                              'models',
                                              item.id,
                                              e.target.value === '__custom__' ? '' : e.target.value,
                                            )
                                          }
                                          className="block w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                                        >
                                          {modelOptions.map((opt) => (
                                            <option key={opt.id} value={opt.id}>{opt.label || opt.id}</option>
                                          ))}
                                          <option value="__custom__">Custom model ID…</option>
                                        </select>
                                        {(hasCustomModel || selectedModel === '') && (
                                          <input
                                            value={selectedModel}
                                            onChange={(e) => handleAiNested('models', item.id, e.target.value)}
                                            placeholder="Exact model id"
                                            className="block w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                                          />
                                        )}
                                      </div>

                                      <div className="space-y-2">
                                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                                          API key {aiSettings.configured?.[item.id] ? <span className="text-green-600 dark:text-green-400">(saved)</span> : <span className="text-amber-600">(not set)</span>}
                                        </label>
                                        <div className="flex gap-2">
                                          <input
                                            type={showAiKeys[item.id] ? 'text' : 'password'}
                                            value={aiSettings.keys?.[item.id] || ''}
                                            onChange={(e) => handleAiNested('keys', item.id, e.target.value)}
                                            placeholder={aiSettings.configured?.[item.id] ? 'Leave blank to keep the saved key' : 'Paste API key'}
                                            autoComplete="off"
                                            className="block w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                                          />
                                          <button
                                            type="button"
                                            onClick={() => setShowAiKeys((prev) => ({ ...prev, [item.id]: !prev[item.id] }))}
                                            className="px-3 rounded-lg border border-gray-300 dark:border-gray-600 text-sm text-gray-600 dark:text-gray-300"
                                          >
                                            {showAiKeys[item.id] ? 'Hide' : 'Show'}
                                          </button>
                                        </div>
                                      </div>
                                    </div>

                                    {item.id === 'cursor' && (
                                      <div className="space-y-2">
                                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Optional GitHub repo URL</label>
                                        <input
                                          value={aiSettings.cursorRepoUrl || ''}
                                          onChange={(e) => handleAiField('cursorRepoUrl', e.target.value)}
                                          placeholder="Unused for in-app chat — leave empty"
                                          className="block w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                                        />
                                        <p className="text-xs text-gray-500 dark:text-gray-400">
                                          Connect AI Agent chat never clones a repo. Attaching one would make every reply wait on a VM checkout.
                                        </p>
                                      </div>
                                    )}

                                    <div className="flex flex-wrap gap-2">
                                      <button
                                        type="button"
                                        onClick={() => handleTestAi(item.id)}
                                        disabled={aiTesting === item.id || saving}
                                        className="px-3 py-2 rounded-lg border border-indigo-300 text-indigo-700 dark:text-indigo-200 dark:border-indigo-700 text-sm font-medium disabled:opacity-50"
                                      >
                                        {aiTesting === item.id
                                          ? item.id === 'cursor'
                                            ? 'Testing (up to 2 min)…'
                                            : 'Testing…'
                                          : 'Test connection'}
                                      </button>
                                      {aiSettings.configured?.[item.id] && (
                                        <button
                                          type="button"
                                          onClick={() => handleClearAiKey(item.id)}
                                          disabled={saving}
                                          className="px-3 py-2 rounded-lg border border-red-300 text-red-700 dark:text-red-300 text-sm font-medium disabled:opacity-50"
                                        >
                                          Remove saved key
                                        </button>
                                      )}
                                    </div>
                                  </div>
                                );
                              })}
                            </>
                          )}
                        </div>
                      )}

                      {activeTab === 'servers' && <ServerSettingsPanel setMessage={setMessage} />}

                      {activeTab === 'admin-drive' && <AdminDrivePanel setMessage={setMessage} />}

                      {activeTab === 'bug-button' && <BugButtonPanel setMessage={setMessage} />}

                      {/* Save Button (the Servers tab has its own) */}
                      {!selfSavingTabs.includes(activeTab) && (
                      <div className="mt-8 flex justify-end">
                        <button
                          onClick={() => handleSave(activeTab)}
                          disabled={saving || (activeTab === 'ai' ? aiLoading || !aiLoaded : !generalLoaded)}
                          className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 transition-colors duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          {saving ? 'Saving...' : activeTab === 'ai' ? 'Save AI settings' : 'Save Changes'}
                        </button>
                      </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </main>
        </div>

        {/* Mobile sidebar overlay */}
        {sidebarOpen && (
          <div className="fixed inset-0 z-40 lg:hidden" onClick={() => setSidebarOpen(false)}>
            <div className="fixed inset-0 bg-gray-600 bg-opacity-75" />
          </div>
        )}
      </div>
    </ProtectedRoute>
  );
}
