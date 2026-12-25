'use client';

import { useEffect, useState } from 'react';
import api from '../../../lib/api';
import { Card, Field, inputClass, primaryButton, secondaryButton, dangerButton, errorText, PROVIDER_META, Spinner, Chips } from './ui';
import { LANGUAGES, TONES, IMAGE_STYLES, IMAGE_ASPECTS, VIDEO_ASPECTS } from './options';

const KEY_HELP = {
  claude: 'Claude API key from platform.claude.com (starts with sk-ant-). Leave empty to reuse the key from Settings → AI.',
  gemini: 'Google AI Studio key. Leave empty to reuse the Gemini key from Settings → AI. Comma-separate several keys for quota failover.',
  heygen: 'HeyGen API key from app.heygen.com → Settings → API.',
};
const SOURCE_TEXT = { studio: 'saved here', env: 'from server .env', 'ai-settings': 'from Settings → AI' };

const GEMINI_TEXT_MODELS = ['gemini-3.8-flash', 'gemini-flash-latest', 'gemini-3.5-flash', 'gemini-3.1-flash-lite'];
const GEMINI_IMAGE_MODELS = [
  { id: 'gemini-3.1-flash-image', label: 'Nano Banana 2 — best all-round (recommended)' },
  { id: 'gemini-3.1-flash-lite-image', label: 'Nano Banana 2 Lite — fastest and cheapest' },
];

export default function SettingsPanel({ settings, onSaved }) {
  const [keys, setKeys] = useState({ claude: '', gemini: '', heygen: '' });
  const [models, setModels] = useState({ claude: '', geminiText: '', geminiImage: '' });
  const [defaults, setDefaults] = useState({});
  const [claudeModels, setClaudeModels] = useState([]);
  const [busy, setBusy] = useState('');
  const [notice, setNotice] = useState({ type: '', text: '' });
  const [tests, setTests] = useState({});

  useEffect(() => {
    if (!settings) return;
    setModels({ claude: settings.models?.claude || '', geminiText: settings.models?.geminiText || '', geminiImage: settings.models?.geminiImage || '' });
    setDefaults(settings.defaults || {});
  }, [settings]);

  useEffect(() => {
    if (!settings?.configured?.claude) return;
    api.get('/ai-studio/claude-models').then((r) => setClaudeModels(r.data?.models || [])).catch(() => {});
  }, [settings?.configured?.claude]);

  const save = async (extra = {}) => {
    setBusy('save');
    setNotice({ type: '', text: '' });
    try {
      const r = await api.put('/ai-studio/settings', { keys, models, defaults, ...extra });
      setKeys({ claude: '', gemini: '', heygen: '' });
      onSaved(r.data);
      setNotice({ type: 'success', text: 'Settings saved.' });
    } catch (error) {
      setNotice({ type: 'error', text: errorText(error, 'Could not save settings') });
    } finally {
      setBusy('');
    }
  };

  const test = async (provider) => {
    setTests((t) => ({ ...t, [provider]: { busy: true } }));
    try {
      const r = await api.post('/ai-studio/test', { provider, apiKey: keys[provider] || undefined });
      setTests((t) => ({ ...t, [provider]: { ok: true, text: `Works${r.data?.model ? ` · ${r.data.model}` : ''}` } }));
    } catch (error) {
      setTests((t) => ({ ...t, [provider]: { ok: false, text: errorText(error, 'Test failed') } }));
    }
  };

  const clearKey = (provider) => {
    if (!window.confirm(`Remove the ${PROVIDER_META[provider].label} key saved in AI Content Studio?`)) return;
    save({ keys: {}, clearKeys: [provider] });
  };

  return (
    <div className="space-y-6">
      {notice.text && (
        <div className={`rounded-lg p-3 text-sm ${notice.type === 'error' ? 'bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-200' : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-200'}`}>
          {notice.text}
        </div>
      )}

      <Card title="API keys" subtitle="Keys are stored on the server and never sent back to the browser.">
        <div className="grid gap-4 lg:grid-cols-3">
          {['claude', 'gemini', 'heygen'].map((provider) => {
            const meta = PROVIDER_META[provider];
            const configured = settings?.configured?.[provider];
            const result = tests[provider];
            return (
              <div key={provider} className="rounded-xl border border-gray-200 p-4 dark:border-gray-700">
                <div className="mb-2 flex items-center gap-2">
                  <span className={`h-2.5 w-2.5 rounded-full ${meta.color}`} />
                  <span className="font-semibold text-gray-900 dark:text-white">{meta.label}</span>
                  <span className={`ml-auto rounded-full px-2 py-0.5 text-xs font-medium ${configured ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-200' : 'bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300'}`}>
                    {configured ? `Connected ${settings.keyHints?.[provider] || ''}` : 'Not set'}
                  </span>
                </div>
                <p className="mb-3 text-xs text-gray-500 dark:text-gray-400">
                  {meta.role}
                  {configured && settings.keySources?.[provider] ? ` · ${SOURCE_TEXT[settings.keySources[provider]] || ''}` : ''}
                </p>
                <input
                  type="password"
                  autoComplete="off"
                  className={inputClass}
                  value={keys[provider]}
                  placeholder={configured ? 'Paste a new key to replace' : 'Paste API key'}
                  onChange={(e) => setKeys((k) => ({ ...k, [provider]: e.target.value }))}
                />
                <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">{KEY_HELP[provider]}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button type="button" className={secondaryButton} disabled={result?.busy || (!configured && !keys[provider])} onClick={() => test(provider)}>
                    {result?.busy ? <Spinner /> : null} Test
                  </button>
                  {settings?.keySources?.[provider] === 'studio' && (
                    <button type="button" className={dangerButton} onClick={() => clearKey(provider)}>
                      Remove
                    </button>
                  )}
                </div>
                {result && !result.busy && (
                  <p className={`mt-2 text-xs ${result.ok ? 'text-emerald-600 dark:text-emerald-300' : 'text-red-600 dark:text-red-300'}`}>{result.text}</p>
                )}
              </div>
            );
          })}
        </div>
      </Card>

      <Card title="Models" subtitle="Leave a field empty to use the default shown under it.">
        <div className="grid gap-4 md:grid-cols-3">
          <Field label="Claude model" hint={`Default: ${settings?.effectiveModels?.claude || 'claude-sonnet-5-5'}`}>
            <input className={inputClass} list="claude-models" value={models.claude} placeholder="claude-sonnet-5-5" onChange={(e) => setModels((m) => ({ ...m, claude: e.target.value }))} />
            <datalist id="claude-models">
              {claudeModels.map((m) => (
                <option key={m.id} value={m.id}>{m.name}</option>
              ))}
            </datalist>
          </Field>
          <Field label="Gemini text model" hint={`Default: ${settings?.effectiveModels?.geminiText || 'from Settings → AI'}`}>
            <input className={inputClass} list="gemini-text-models" value={models.geminiText} placeholder="Same as Settings → AI" onChange={(e) => setModels((m) => ({ ...m, geminiText: e.target.value }))} />
            <datalist id="gemini-text-models">
              {GEMINI_TEXT_MODELS.map((id) => (
                <option key={id} value={id} />
              ))}
            </datalist>
          </Field>
          <Field label="Gemini image model" hint={`Default: ${settings?.effectiveModels?.geminiImage || 'gemini-3.1-flash-image'}`}>
            <select className={inputClass} value={models.geminiImage} onChange={(e) => setModels((m) => ({ ...m, geminiImage: e.target.value }))}>
              <option value="">Default</option>
              {GEMINI_IMAGE_MODELS.map((m) => (
                <option key={m.id} value={m.id}>{m.label}</option>
              ))}
              {models.geminiImage && !GEMINI_IMAGE_MODELS.some((m) => m.id === models.geminiImage) && <option value={models.geminiImage}>{models.geminiImage}</option>}
            </select>
          </Field>
        </div>
      </Card>

      <Card title="Form defaults" subtitle="Pre-filled every time you open the studio.">
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="Writer">
            <Chips small value={defaults.writer || 'auto'} onChange={(v) => setDefaults((d) => ({ ...d, writer: v }))} options={[{ id: 'auto', label: 'Auto' }, { id: 'claude', label: 'Claude' }, { id: 'gemini', label: 'Gemini' }]} />
          </Field>
          <Field label="Language">
            <select className={inputClass} value={defaults.language || 'English'} onChange={(e) => setDefaults((d) => ({ ...d, language: e.target.value }))}>
              {LANGUAGES.filter((l) => l !== 'Custom').map((l) => (
                <option key={l}>{l}</option>
              ))}
            </select>
          </Field>
          <Field label="Tone">
            <select className={inputClass} value={defaults.tone || 'engaging'} onChange={(e) => setDefaults((d) => ({ ...d, tone: e.target.value }))}>
              {TONES.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </Field>
          <Field label="Image style">
            <select className={inputClass} value={defaults.imageStyle || 'cinematic photo'} onChange={(e) => setDefaults((d) => ({ ...d, imageStyle: e.target.value }))}>
              {IMAGE_STYLES.map((s) => (
                <option key={s.id} value={s.id}>{s.label}</option>
              ))}
            </select>
          </Field>
          <Field label="Image aspect ratio">
            <Chips small value={defaults.aspectRatio || '4:5'} onChange={(v) => setDefaults((d) => ({ ...d, aspectRatio: v }))} options={IMAGE_ASPECTS} />
          </Field>
          <Field label="Video aspect ratio">
            <Chips small value={defaults.videoAspectRatio || '9:16'} onChange={(v) => setDefaults((d) => ({ ...d, videoAspectRatio: v }))} options={VIDEO_ASPECTS} />
          </Field>
        </div>
        <p className="mt-3 text-xs text-gray-500 dark:text-gray-400">The HeyGen avatar and voice you use for a video are remembered automatically.</p>
      </Card>

      <div className="flex justify-end">
        <button type="button" className={primaryButton} disabled={busy === 'save'} onClick={() => save()}>
          {busy === 'save' && <Spinner />} Save settings
        </button>
      </div>
    </div>
  );
}
