'use client';

import { useEffect, useState } from 'react';
import api from '../../../lib/api';
import { Field, Toggle, Spinner, StatusBadge, ItemMedia, inputClass, primaryButton, secondaryButton, dangerButton, errorText, isBusy, KIND_META } from './ui';
import { aspectClass } from './options';
import AuthorPicker from './AuthorPicker';
import HeygenImport from './HeygenImport';

const tagsToText = (tags) => (tags || []).map((t) => `#${t}`).join(' ');
const textToTags = (text) =>
  String(text || '')
    .split(/[\s,]+/)
    .map((t) => t.replace(/^#+/, '').trim())
    .filter(Boolean);

/** Full view of one item: preview, edit the copy, publish, regenerate. */
export default function ItemEditor({ item, heygenConfigured, onChange, onClose, onRemoved }) {
  const [draft, setDraft] = useState({ title: '', caption: '', hashtags: '', authorProfile: '', script: '' });
  const [attachOpen, setAttachOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [imageIndex, setImageIndex] = useState(0);
  const [allImages, setAllImages] = useState(false);
  const [busy, setBusy] = useState('');
  const [message, setMessage] = useState({ type: '', text: '' });

  useEffect(() => {
    setDraft({ title: item.title || '', caption: item.caption || '', hashtags: tagsToText(item.hashtags), authorProfile: item.author || '', script: item.script || '' });
    // Reset only when another item opens or finishes, not on every poll of this one
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item.id, item.status === 'ready', item.status === 'awaiting']);

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && !attachOpen && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, attachOpen]);

  const dirty =
    draft.title !== (item.title || '') ||
    draft.caption !== (item.caption || '') ||
    draft.hashtags !== tagsToText(item.hashtags) ||
    (draft.authorProfile || '') !== (item.author || '') ||
    (item.kind === 'video' && draft.script !== (item.script || ''));

  const run = async (name, fn, success) => {
    setBusy(name);
    setMessage({ type: '', text: '' });
    try {
      const updated = await fn();
      if (updated) onChange(updated);
      if (success) setMessage({ type: 'success', text: success });
    } catch (e) {
      setMessage({ type: 'error', text: errorText(e) });
    } finally {
      setBusy('');
    }
  };

  const saveDraft = () =>
    api
      .put(`/ai-studio/items/${item.id}`, {
        title: draft.title,
        caption: draft.caption,
        hashtags: textToTags(draft.hashtags),
        authorProfile: draft.authorProfile || '',
        ...(item.kind === 'video' ? { script: draft.script } : {}),
      })
      .then((r) => r.data);

  const copyScript = async () => {
    try {
      await navigator.clipboard.writeText(draft.script || item.script || '');
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch (_) {
      setMessage({ type: 'error', text: 'Copy failed — select the script text and copy it manually.' });
    }
  };

  const publish = () =>
    run(
      'publish',
      async () => {
        if (dirty) await saveDraft();
        return (await api.post(`/ai-studio/items/${item.id}/publish`, { imageIndex, allImages, authorProfile: draft.authorProfile || undefined })).data;
      },
      item.kind === 'video' ? 'Published to Watch.' : 'Published to the feed.',
    );

  const remove = async () => {
    const live = item.status === 'published';
    if (!window.confirm(live ? 'Remove this from the library? The published post stays live — use Unpublish first to take it down.' : 'Delete this content?')) return;
    setBusy('delete');
    try {
      await api.delete(`/ai-studio/items/${item.id}`);
      onRemoved(item.id);
    } catch (e) {
      setMessage({ type: 'error', text: errorText(e) });
      setBusy('');
    }
  };

  const ratio = item.options?.aspectRatio;
  const editable = !isBusy(item);
  const viaApp = item.kind === 'video' && item.options?.presenter === 'heygen-app';
  const canAttach = viaApp && ['awaiting', 'failed'].includes(item.status);

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/60 p-0 backdrop-blur-sm sm:items-center sm:p-4" onClick={onClose}>
      <div
        className="flex max-h-[95vh] w-full max-w-5xl flex-col overflow-hidden rounded-t-2xl bg-white shadow-2xl sm:rounded-2xl dark:bg-gray-800"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        <div className="flex items-center gap-3 border-b border-gray-200 px-4 py-3 dark:border-gray-700">
          <span className="text-xl">{KIND_META[item.kind]?.emoji}</span>
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold text-gray-900 dark:text-white">{item.title || 'Untitled'}</p>
            <p className="truncate text-xs text-gray-500">
              {[item.writer && `${item.writer}${item.writerModel ? ` · ${item.writerModel}` : ''}`, item.imageModel, item.options?.duration && `${Math.round(item.options.duration)}s`]
                .filter(Boolean)
                .join('  ·  ')}
            </p>
          </div>
          <StatusBadge item={item} />
          <button type="button" onClick={onClose} className="rounded-full p-1.5 text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-700" aria-label="Close">
            ✕
          </button>
        </div>

        <div className={`grid flex-1 gap-5 overflow-y-auto p-4 ${item.status === 'awaiting' ? '' : 'md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]'}`}>
          <div>
            {item.status !== 'awaiting' && (
              <div className="overflow-hidden rounded-xl bg-gray-100 dark:bg-gray-900">
                <ItemMedia item={item} controls imageIndex={imageIndex} className={`${aspectClass(ratio)} max-h-[60vh]`} />
              </div>
            )}
            {item.kind === 'image' && item.images?.length > 1 && (
              <div className="mt-3">
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {item.images.map((url, index) => (
                    <button
                      type="button"
                      key={url}
                      onClick={() => setImageIndex(index)}
                      className={`h-16 w-16 flex-shrink-0 overflow-hidden rounded-lg border-2 ${imageIndex === index ? 'border-indigo-600' : 'border-transparent opacity-70 hover:opacity-100'}`}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={url} alt="" className="h-full w-full object-cover" />
                    </button>
                  ))}
                </div>
                <Toggle label="Post all images as a gallery" hint="The selected image is shown first." checked={allImages} onChange={setAllImages} />
              </div>
            )}
            {item.kind === 'video' && item.images?.[0] && !item.options?.free && (
              <p className="mt-2 text-xs text-gray-500">Presenter portrait generated by Gemini.</p>
            )}
            {isBusy(item) && (
              <div className="mt-3 flex items-center gap-2 rounded-lg bg-indigo-50 p-3 text-sm text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-200">
                <Spinner /> <span className="capitalize">{item.stage || item.status}</span>
                {item.status === 'processing' && <span className="text-xs opacity-80">— HeyGen usually needs 2–10 minutes. You can close this; it keeps going.</span>}
              </div>
            )}
          </div>

          <div className="space-y-4">
            {item.status === 'awaiting' && (
              <div className="rounded-xl border border-violet-200 bg-violet-50 p-3 text-sm text-violet-900 dark:border-violet-900 dark:bg-violet-950/50 dark:text-violet-100">
                <p className="font-semibold">Record this in HeyGen with your plan credits</p>
                <ol className="mt-1.5 space-y-1 text-xs">
                  <li>1. Copy the script below.</li>
                  <li>
                    2. In the{' '}
                    <a href="https://app.heygen.com/" target="_blank" rel="noreferrer" className="font-semibold underline">
                      HeyGen app
                    </a>
                    , create an avatar video, paste the script and generate it ({ratio || '9:16'}).
                  </li>
                  <li>3. Come back and tap “Attach HeyGen video”.</li>
                </ol>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button type="button" className={secondaryButton} onClick={copyScript}>
                    {copied ? '✓ Copied' : '📋 Copy script'}
                  </button>
                  <button type="button" className={primaryButton} onClick={() => setAttachOpen(true)}>
                    🎥 Attach HeyGen video
                  </button>
                </div>
              </div>
            )}
            {item.error && (
              <div className={`rounded-lg p-3 text-sm ${item.status === 'failed' ? 'bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-200' : 'bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-200'}`}>
                {item.error}
              </div>
            )}
            <Field label="Title (internal)">
              <input className={inputClass} value={draft.title} disabled={!editable} onChange={(e) => setDraft((d) => ({ ...d, title: e.target.value }))} />
            </Field>
            <Field label="Caption">
              <textarea rows={item.kind === 'text' ? 10 : 6} className={inputClass} value={draft.caption} disabled={!editable} onChange={(e) => setDraft((d) => ({ ...d, caption: e.target.value }))} />
            </Field>
            <Field label="Hashtags">
              <input className={inputClass} value={draft.hashtags} disabled={!editable} onChange={(e) => setDraft((d) => ({ ...d, hashtags: e.target.value }))} placeholder="#connect #tips" />
            </Field>
            {item.kind === 'video' && item.status === 'awaiting' && (
              <Field label="Presenter script" hint="Edit it if you like, then copy it into HeyGen.">
                <textarea rows={8} className={inputClass} value={draft.script} onChange={(e) => setDraft((d) => ({ ...d, script: e.target.value }))} />
              </Field>
            )}
            {item.kind === 'video' && item.status !== 'awaiting' && item.script && (
              <details className="rounded-lg border border-gray-200 p-3 text-sm dark:border-gray-700">
                <summary className="cursor-pointer font-semibold text-gray-800 dark:text-gray-100">Presenter script</summary>
                <p className="mt-2 whitespace-pre-wrap text-gray-700 dark:text-gray-300">{item.script}</p>
              </details>
            )}
            {item.prompt && (
              <details className="rounded-lg border border-gray-200 p-3 text-sm dark:border-gray-700">
                <summary className="cursor-pointer font-semibold text-gray-800 dark:text-gray-100">Brief and prompts</summary>
                <p className="mt-2 text-gray-700 dark:text-gray-300">
                  <span className="font-medium">Idea:</span> {item.prompt}
                </p>
                {item.imagePrompt && (
                  <p className="mt-2 text-xs text-gray-500">
                    <span className="font-medium">{item.kind === 'video' ? 'Presenter prompt' : 'Image prompt'}:</span> {item.imagePrompt}
                  </p>
                )}
              </details>
            )}
            {item.status !== 'published' && (
              <Field label="Publish as">
                <AuthorPicker value={draft.authorProfile} onChange={(v) => setDraft((d) => ({ ...d, authorProfile: v }))} />
              </Field>
            )}
            {message.text && (
              <div className={`rounded-lg p-3 text-sm ${message.type === 'error' ? 'bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-200' : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-200'}`}>
                {message.text}
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 border-t border-gray-200 px-4 py-3 dark:border-gray-700">
          <button type="button" className={dangerButton} onClick={remove} disabled={Boolean(busy)}>
            Delete
          </button>
          {canAttach && item.status === 'failed' && (
            <button type="button" className={secondaryButton} disabled={Boolean(busy)} onClick={() => setAttachOpen(true)}>
              🎥 Attach video
            </button>
          )}
          {['ready', 'failed', 'awaiting'].includes(item.status) && !item.options?.imported && (
            <button
              type="button"
              className={secondaryButton}
              disabled={Boolean(busy)}
              onClick={() => run('regen', async () => (await api.post(`/ai-studio/items/${item.id}/regenerate`, {})).data)}
            >
              {busy === 'regen' ? <Spinner /> : '↻'} {item.status === 'awaiting' ? 'New script' : 'Regenerate'}
            </button>
          )}
          <div className="ml-auto flex flex-wrap gap-2">
            {dirty && editable && item.status !== 'published' && (
              <button type="button" className={secondaryButton} disabled={Boolean(busy)} onClick={() => run('save', saveDraft, 'Saved.')}>
                {busy === 'save' && <Spinner />} Save changes
              </button>
            )}
            {item.options?.free && ['ready', 'scheduled'].includes(item.status) && (
              <button
                type="button"
                className={secondaryButton}
                disabled={Boolean(busy)}
                onClick={() =>
                  run(
                    'schedule',
                    async () => {
                      if (dirty) await saveDraft();
                      return (await api.post(`/ai-studio/items/${item.id}/schedule`, { on: item.status === 'ready' })).data;
                    },
                    item.status === 'ready' ? 'Approved. It goes out at a posting time.' : 'Taken out of line.',
                  )
                }
              >
                {busy === 'schedule' && <Spinner />} {item.status === 'ready' ? 'Approve for posting' : 'Take out of line'}
              </button>
            )}
            {item.status === 'published' ? (
              <button
                type="button"
                className={secondaryButton}
                disabled={Boolean(busy)}
                onClick={() => {
                  if (window.confirm('Take this off the feed? It stays in the library so you can publish it again.')) {
                    run('unpublish', async () => (await api.post(`/ai-studio/items/${item.id}/unpublish`)).data, 'Unpublished.');
                  }
                }}
              >
                {busy === 'unpublish' && <Spinner />} Unpublish
              </button>
            ) : (
              <button type="button" className={primaryButton} disabled={!['ready', 'scheduled'].includes(item.status) || Boolean(busy)} onClick={publish}>
                {busy === 'publish' && <Spinner />} {item.kind === 'video' ? 'Publish to Watch' : 'Publish to feed'}
              </button>
            )}
          </div>
        </div>
      </div>
      {attachOpen && (
        <HeygenImport
          mode="attach"
          item={item}
          heygenConfigured={heygenConfigured}
          onClose={() => setAttachOpen(false)}
          onDone={(updated) => {
            setAttachOpen(false);
            onChange(updated);
            setMessage({ type: 'success', text: 'Importing the video — it will be ready in a moment.' });
          }}
        />
      )}
    </div>
  );
}
