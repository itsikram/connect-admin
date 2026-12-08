'use client';

import { useEffect, useRef, useState } from 'react';
import api from '../../../lib/api';
import { Card, Field, Chips, Toggle, Spinner, inputClass, primaryButton, secondaryButton, errorText, KIND_META } from './ui';
import { LANGUAGES, VOICE_LANGUAGE, TONES, FORMATS, IMAGE_STYLES, IMAGE_ASPECTS, VIDEO_ASPECTS } from './options';
import { AvatarPicker, VoicePicker } from './HeygenPicker';
import AuthorPicker from './AuthorPicker';
import HeygenImport from './HeygenImport';

const KINDS = ['image', 'video', 'text'];
const WRITERS = [
  { id: 'auto', label: '✨ Auto' },
  { id: 'claude', label: 'Claude' },
  { id: 'gemini', label: 'Gemini' },
];

const blankForm = (defaults = {}) => ({
  kind: 'image',
  idea: '',
  writer: defaults.writer || 'auto',
  language: defaults.language || 'English',
  customLanguage: '',
  tone: defaults.tone || 'engaging',
  format: '',
  imageStyle: defaults.imageStyle || 'cinematic photo',
  imageAspect: defaults.aspectRatio || '4:5',
  videoAspect: defaults.videoAspectRatio || '9:16',
  variants: 2,
  headlineText: false,
  presenter: 'heygen-app',
  avatarId: defaults.avatarId || '',
  voiceId: defaults.voiceId || '',
  durationSec: 40,
  captions: true,
  authorProfile: defaults.authorProfile || '',
  audience: '',
  instructions: '',
  maxHashtags: 5,
  autoPublish: false,
});

export default function CreatePanel({ settings, onCreated, onOpenSettings, onSettingsChange }) {
  const [form, setForm] = useState(() => blankForm(settings?.defaults));
  const [ideas, setIdeas] = useState([]);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [avatarName, setAvatarName] = useState('');
  const [importOpen, setImportOpen] = useState(false);
  const viaApp = form.kind === 'video' && form.presenter === 'heygen-app';

  // Apply the saved defaults once, when they first arrive
  const appliedDefaults = useRef(false);
  useEffect(() => {
    if (!settings?.defaults || appliedDefaults.current) return;
    appliedDefaults.current = true;
    setForm((f) => (f.idea ? f : blankForm(settings.defaults)));
  }, [settings?.defaults]);

  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }));
  const configured = settings?.configured || {};
  const canWrite = configured.claude || configured.gemini;
  const missing = [];
  if (!canWrite) missing.push('Claude or Gemini (for writing)');
  if (form.kind === 'image' && !configured.gemini) missing.push('Gemini (for images)');
  if (form.kind === 'video' && !viaApp && !configured.heygen) missing.push('HeyGen (for video)');
  if (form.kind === 'video' && form.presenter === 'generated' && !configured.gemini) missing.push('Gemini (for the presenter portrait)');

  const brainstorm = async () => {
    setBusy('ideas');
    setError('');
    try {
      const r = await api.post('/ai-studio/ideas', { writer: form.writer, niche: form.idea, language: form.language === 'Custom' ? form.customLanguage || 'English' : form.language, count: 6 });
      setIdeas(r.data?.ideas || []);
    } catch (e) {
      setError(errorText(e, 'Could not brainstorm ideas'));
    } finally {
      setBusy('');
    }
  };

  const generate = async () => {
    setError('');
    if (!form.idea.trim()) {
      setError('Describe the idea first — or tap “Brainstorm ideas”.');
      return;
    }
    if (form.kind === 'video' && form.presenter === 'avatar' && !form.avatarId) {
      setError('Pick a HeyGen avatar, or switch to an AI-generated presenter.');
      return;
    }
    if (form.kind === 'video' && !viaApp && !form.voiceId) {
      setError('Pick a voice for the presenter.');
      return;
    }
    setBusy('generate');
    try {
      const { imageAspect, videoAspect, ...rest } = form;
      const r = await api.post('/ai-studio/items', { ...rest, aspectRatio: form.kind === 'video' ? videoAspect : imageAspect });
      onCreated(r.data);
      if (form.kind === 'video' && !viaApp && (form.avatarId !== settings?.defaults?.avatarId || form.voiceId !== settings?.defaults?.voiceId)) {
        // Remember the presenter for next time
        api
          .put('/ai-studio/settings', { defaults: { ...(settings?.defaults || {}), avatarId: form.avatarId, voiceId: form.voiceId } })
          .then((r) => onSettingsChange?.(r.data))
          .catch(() => {});
      }
      setForm((f) => ({ ...f, idea: '' }));
      setIdeas([]);
    } catch (e) {
      setError(errorText(e, 'Could not start generating'));
    } finally {
      setBusy('');
    }
  };

  return (
    <div className="space-y-5">
      {missing.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800 dark:border-amber-900 dark:bg-amber-950/50 dark:text-amber-200">
          <span>Add an API key for {missing.join(', ')} to use this.</span>
          <button type="button" onClick={onOpenSettings} className="font-semibold underline">
            Open settings
          </button>
        </div>
      )}

      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        {KINDS.map((kind) => {
          const meta = KIND_META[kind];
          const active = form.kind === kind;
          return (
            <button
              type="button"
              key={kind}
              onClick={() => set('kind', kind)}
              className={`relative overflow-hidden rounded-2xl p-3 text-left transition sm:p-4 ${
                active ? `bg-gradient-to-br ${meta.gradient} text-white shadow-lg` : 'border border-gray-200 bg-white text-gray-800 hover:border-indigo-300 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-100'
              }`}
            >
              <span className="text-2xl sm:text-3xl">{meta.emoji}</span>
              <span className="mt-1 block text-sm font-semibold sm:text-base">{meta.label}</span>
              <span className={`hidden text-xs sm:block ${active ? 'text-white/85' : 'text-gray-500 dark:text-gray-400'}`}>
                {kind === 'image' ? 'Gemini images + caption' : kind === 'video' ? 'HeyGen talking presenter' : 'Story, tip or question'}
              </span>
            </button>
          );
        })}
      </div>

      <Card>
        <Field label="Your idea" hint="A topic, a message or a rough brief. The writer turns it into a polished post.">
          <textarea
            rows={3}
            className={inputClass}
            value={form.idea}
            onChange={(e) => set('idea', e.target.value)}
            placeholder={
              form.kind === 'video'
                ? 'e.g. 3 quick habits for better sleep, explained by a friendly host'
                : form.kind === 'image'
                  ? 'e.g. Rainy-day productivity tips with a cozy desk visual'
                  : 'e.g. Ask the community about their best budget travel hack'
            }
          />
        </Field>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button type="button" className={secondaryButton} onClick={brainstorm} disabled={busy === 'ideas' || !canWrite}>
            {busy === 'ideas' ? <Spinner /> : '💡'} Brainstorm ideas
          </button>
          <span className="text-xs text-gray-500 dark:text-gray-400">{form.idea ? 'Uses your text as the theme' : 'Leave empty for trending, broad ideas'}</span>
        </div>
        {ideas.length > 0 && (
          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            {ideas.map((idea, index) => (
              <button
                type="button"
                key={`${idea.title}-${index}`}
                onClick={() => setForm((f) => ({ ...f, idea: `${idea.title}: ${idea.idea}`, kind: idea.kind, format: idea.format || f.format }))}
                className="rounded-xl border border-gray-200 p-3 text-left text-sm transition hover:border-indigo-400 hover:bg-indigo-50/60 dark:border-gray-700 dark:hover:bg-indigo-950/40"
              >
                <span className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-indigo-600 dark:text-indigo-300">
                  {KIND_META[idea.kind]?.emoji} {KIND_META[idea.kind]?.label}
                  {idea.format ? ` · ${idea.format}` : ''}
                </span>
                <span className="block font-semibold text-gray-900 dark:text-white">{idea.title}</span>
                <span className="mt-0.5 line-clamp-2 block text-xs text-gray-600 dark:text-gray-300">{idea.idea}</span>
              </button>
            ))}
          </div>
        )}
      </Card>

      <Card title="Voice and style">
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="Writer">
            <Chips small value={form.writer} onChange={(v) => set('writer', v)} options={WRITERS} />
          </Field>
          <Field label="Format">
            <select className={inputClass} value={form.format} onChange={(e) => set('format', e.target.value)}>
              {FORMATS.map((f) => (
                <option key={f.id} value={f.id}>{f.label}</option>
              ))}
            </select>
          </Field>
          <Field label="Language">
            <select className={inputClass} value={form.language} onChange={(e) => set('language', e.target.value)}>
              {LANGUAGES.map((l) => (
                <option key={l}>{l}</option>
              ))}
            </select>
            {form.language === 'Custom' && (
              <input className={`${inputClass} mt-2`} value={form.customLanguage} onChange={(e) => set('customLanguage', e.target.value)} placeholder="Language name" />
            )}
          </Field>
          <Field label="Tone">
            <select className={inputClass} value={form.tone} onChange={(e) => set('tone', e.target.value)}>
              {TONES.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </Field>
        </div>
      </Card>

      {form.kind === 'image' && (
        <Card title="Image" subtitle="Created with Gemini (Nano Banana).">
          <Field label="Style">
            <Chips small value={form.imageStyle} onChange={(v) => set('imageStyle', v)} options={IMAGE_STYLES} />
          </Field>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <Field label="Aspect ratio">
              <Chips small value={form.imageAspect} onChange={(v) => set('imageAspect', v)} options={IMAGE_ASPECTS} />
            </Field>
            <Field label="Variations" hint="Pick the best one, or post them all as a gallery.">
              <Chips small value={String(form.variants)} onChange={(v) => set('variants', Number(v))} options={['1', '2', '3', '4']} />
            </Field>
          </div>
          <div className="mt-2">
            <Toggle label="Headline text on the image" hint="Adds a short, bold title rendered into the picture." checked={form.headlineText} onChange={(v) => set('headlineText', v)} />
          </div>
        </Card>
      )}

      {form.kind === 'video' && (
        <Card
          title="Presenter video"
          subtitle={viaApp ? 'Claude / Gemini writes the script; you record it in the HeyGen app with your plan credits.' : 'Script by Claude / Gemini, rendered through the HeyGen API (uses HeyGen API credits).'}
          action={
            <button type="button" className={secondaryButton} onClick={() => setImportOpen(true)}>
              ⬇️ Import from HeyGen
            </button>
          }
        >
          <Field label="How to make the video">
            <Chips
              small
              value={form.presenter}
              onChange={(v) => set('presenter', v)}
              options={[
                { id: 'heygen-app', label: '🎥 Record in HeyGen app (plan credits)' },
                { id: 'avatar', label: '🧑‍💼 HeyGen avatar via API' },
                { id: 'generated', label: '✨ AI presenter via API' },
              ]}
            />
          </Field>
          {viaApp ? (
            <ol className="mt-3 space-y-1.5 rounded-lg bg-violet-50 p-3 text-xs text-violet-900 dark:bg-violet-950/50 dark:text-violet-100">
              <li>1. Tap “Write video script” — the studio writes the script and caption.</li>
              <li>2. Copy the script into a new video in the HeyGen app and generate it (plan credits).</li>
              <li>3. Open the item here and tap “Attach HeyGen video” — Connect copies it and it is ready to publish.</li>
            </ol>
          ) : form.presenter === 'avatar' ? (
            <div className="mt-4">
              {configured.heygen ? (
                <AvatarPicker
                  value={form.avatarId}
                  onChange={(avatar) => {
                    setAvatarName(avatar.name);
                    setForm((f) => ({ ...f, avatarId: avatar.id, voiceId: avatar.defaultVoiceId && !f.voiceId ? avatar.defaultVoiceId : f.voiceId }));
                  }}
                />
              ) : (
                <p className="text-sm text-gray-500">Add your HeyGen key to choose an avatar.</p>
              )}
              {form.avatarId && <p className="mt-2 text-xs text-gray-500">Selected: {avatarName || form.avatarId}</p>}
            </div>
          ) : (
            <p className="mt-3 rounded-lg bg-violet-50 p-3 text-xs text-violet-800 dark:bg-violet-950/50 dark:text-violet-200">
              Gemini creates a photorealistic, fictional host who fits the topic, and HeyGen brings the photo to life with lip-sync.
            </p>
          )}
          {!viaApp && <div className="mt-5">
            <Field label="Voice">{configured.heygen ? <VoicePicker value={form.voiceId} onChange={(v) => set('voiceId', v)} language={VOICE_LANGUAGE[form.language]} /> : <p className="text-sm text-gray-500">Add your HeyGen key to choose a voice.</p>}</Field>
          </div>}
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <Field label={`Length: about ${form.durationSec} seconds`}>
              <input type="range" min="15" max="120" step="5" value={form.durationSec} onChange={(e) => set('durationSec', Number(e.target.value))} className="w-full accent-indigo-600" />
            </Field>
            <Field label="Aspect ratio">
              <Chips small value={form.videoAspect} onChange={(v) => set('videoAspect', v)} options={VIDEO_ASPECTS} />
            </Field>
          </div>
          {viaApp ? (
            <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">Tip: turn on captions in HeyGen — most people watch muted.</p>
          ) : (
            <Toggle label="Burn in captions" hint="Most people watch muted — subtitles keep them watching." checked={form.captions} onChange={(v) => set('captions', v)} />
          )}
        </Card>
      )}

      <Card>
        <Field label="Publish as">
          <AuthorPicker value={form.authorProfile} onChange={(v) => set('authorProfile', v)} />
        </Field>
        <div className="mt-3">
          <Toggle
            label="Publish automatically when ready"
            hint={viaApp ? 'Posts to Watch as soon as you attach the HeyGen video.' : form.kind === 'video' ? 'Posts to Watch as soon as HeyGen finishes.' : 'Otherwise it waits in the library for your review.'}
            checked={form.autoPublish}
            onChange={(v) => set('autoPublish', v)}
          />
        </div>
        <button type="button" onClick={() => setShowAdvanced((v) => !v)} className="mt-2 text-xs font-semibold text-indigo-600 dark:text-indigo-300">
          {showAdvanced ? '▾ Hide advanced' : '▸ Advanced options'}
        </button>
        {showAdvanced && (
          <div className="mt-3 grid gap-4 md:grid-cols-2">
            <Field label="Audience">
              <input className={inputClass} value={form.audience} onChange={(e) => set('audience', e.target.value)} placeholder="e.g. university students in Dhaka" />
            </Field>
            <Field label="Hashtags (max)">
              <input type="number" min="0" max="8" className={inputClass} value={form.maxHashtags} onChange={(e) => set('maxHashtags', Number(e.target.value))} />
            </Field>
            <Field label="Extra instructions" className="md:col-span-2">
              <textarea rows={2} className={inputClass} value={form.instructions} onChange={(e) => set('instructions', e.target.value)} placeholder="Anything the writer must include or avoid" />
            </Field>
          </div>
        )}
      </Card>

      {error && <div className="rounded-lg bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-200">{error}</div>}

      <div className="sticky bottom-3 z-10">
        <button type="button" onClick={generate} disabled={busy === 'generate' || missing.length > 0} className={`${primaryButton} w-full !py-3 text-base shadow-lg`}>
          {busy === 'generate' ? <Spinner /> : KIND_META[form.kind].emoji} {viaApp ? 'Write video script' : `Generate ${KIND_META[form.kind].label.toLowerCase()}`}
        </button>
      </div>

      {importOpen && (
        <HeygenImport
          mode="import"
          heygenConfigured={configured.heygen}
          defaults={{ writer: form.writer, language: form.language === 'Custom' ? form.customLanguage || 'English' : form.language, tone: form.tone, authorProfile: form.authorProfile }}
          onClose={() => setImportOpen(false)}
          onDone={(item) => {
            setImportOpen(false);
            onCreated(item);
          }}
        />
      )}
    </div>
  );
}
