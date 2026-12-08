'use client';

import { useEffect, useState } from 'react';
import api from '../../../lib/api';
import { Field, Toggle, Spinner, StatusBadge, ItemMedia, inputClass, primaryButton, secondaryButton, dangerButton, errorText, isBusy, KIND_META } from './ui';
import { aspectClass } from './options';
import AuthorPicker from './AuthorPicker';

const tagsToText = (tags) => (tags || []).map((t) => `#${t}`).join(' ');
const textToTags = (text) =>
  String(text || '')
    .split(/[\s,]+/)
    .map((t) => t.replace(/^#+/, '').trim())
    .filter(Boolean);

/** Full view of one item: preview, edit the copy, publish, regenerate. */
export default function ItemEditor({ item, onChange, onClose, onRemoved }) {
  const [draft, setDraft] = useState({ title: '', caption: '', hashtags: '', authorProfile: '' });
  const [imageIndex, setImageIndex] = useState(0);
  const [allImages, setAllImages] = useState(false);
  const [busy, setBusy] = useState('');
  const [message, setMessage] = useState({ type: '', text: '' });

  useEffect(() => {
    setDraft({ title: item.title || '', caption: item.caption || '', hashtags: tagsToText(item.hashtags), authorProfile: item.author || '' });
    // Reset only when another item opens, not on every poll of this one
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item.id, item.status === 'ready']);

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const dirty =
    draft.title !== (item.title || '') ||
    draft.caption !== (item.caption || '') ||
    draft.hashtags !== tagsToText(item.hashtags) ||
    (draft.authorProfile || '') !== (item.author || '');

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
    api.put(`/ai-studio/items/${item.id}`, { title: draft.title, caption: draft.caption, hashtags: textToTags(draft.hashtags), authorProfile: draft.authorProfile || '' }).then((r) => r.data);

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

        <div className="grid flex-1 gap-5 overflow-y-auto p-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
          <div>
            <div className="overflow-hidden rounded-xl bg-gray-100 dark:bg-gray-900">
              <ItemMedia item={item} controls imageIndex={imageIndex} className={`${aspectClass(ratio)} max-h-[60vh]`} />
            </div>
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
            {item.kind === 'video' && item.images?.[0] && (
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
            {item.kind === 'video' && item.script && (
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
          {['ready', 'failed'].includes(item.status) && (
            <button
              type="button"
              className={secondaryButton}
              disabled={Boolean(busy)}
              onClick={() => run('regen', async () => (await api.post(`/ai-studio/items/${item.id}/regenerate`, {})).data)}
            >
              {busy === 'regen' ? <Spinner /> : '↻'} Regenerate
            </button>
          )}
          <div className="ml-auto flex flex-wrap gap-2">
            {dirty && editable && item.status !== 'published' && (
              <button type="button" className={secondaryButton} disabled={Boolean(busy)} onClick={() => run('save', saveDraft, 'Saved.')}>
                {busy === 'save' && <Spinner />} Save changes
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
              <button type="button" className={primaryButton} disabled={item.status !== 'ready' || Boolean(busy)} onClick={publish}>
                {busy === 'publish' && <Spinner />} {item.kind === 'video' ? 'Publish to Watch' : 'Publish to feed'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
