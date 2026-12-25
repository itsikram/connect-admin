'use client';

import { useEffect, useRef, useState } from 'react';
import api from '../../../lib/api';
import AuthorPicker from '../ai-studio/AuthorPicker';
import { Field, Spinner, Toggle, dangerButton, inputClass, primaryButton, secondaryButton } from '../ai-studio/ui';
import { FeedPreview, FormatPicker, Notice, RatioPicker, Status, ThemePicker, messageOf, stageText, tagsToText, textToTags } from './parts';

const EMPTY_DESIGN = { format: 'photo', altText: '', eyebrow: '', headline: '', subline: '', quote: '', closing: '', points: [] };
const HAS = {
  poster: ['eyebrow', 'headline', 'subline'],
  tips: ['headline', 'points'],
  quote: ['quote'],
  carousel: ['eyebrow', 'headline', 'subline', 'points', 'closing'],
};
const LABELS = { eyebrow: 'Small label', headline: 'Headline', subline: 'Line under it', quote: 'Quote', closing: 'Last picture' };
const LOOK = ['aspectRatio', 'theme', 'brandName', 'showBrand'];

// The menu name without its explanation in brackets
const labelOf = (list, id) => (list.find((entry) => entry.id === id)?.label || id).split(' (')[0];

const editsOf = (item) => ({
  caption: item.caption || '',
  tags: tagsToText(item.hashtags),
  author: item.author || '',
  design: { ...EMPTY_DESIGN, ...(item.design || {}), format: item.design?.format || (item.images.length ? 'photo' : 'text') },
  look: { aspectRatio: '4:5', theme: 'ocean', brandName: 'Connect', showBrand: true, ...Object.fromEntries(LOOK.filter((key) => item.brief?.[key] !== undefined).map((key) => [key, item.brief[key]])) },
});
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/** One post: preview, edit its words and look, have parts made again, publish. */
export default function PostEditor({ item, options, onChange, onClose, onDeleted }) {
  const [edits, setEdits] = useState(() => editsOf(item));
  const [wish, setWish] = useState('');
  const [busy, setBusy] = useState('');
  const [notice, setNotice] = useState(null);
  const dialog = useRef(null);
  const working = item.status === 'generating';
  const saved = editsOf(item);

  // New content (another post, or this one made again) replaces the form
  useEffect(() => {
    setEdits(editsOf(item));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item.id, item.updatedAt]);
  useEffect(() => {
    dialog.current?.focus();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = overflow;
    };
  }, []);

  const wordsChanged = edits.caption !== saved.caption || !same(textToTags(edits.tags), item.hashtags) || edits.author !== saved.author;
  const pictureChanged = !same(edits.design, saved.design) || !same(edits.look, saved.look);
  const changed = wordsChanged || pictureChanged;
  const close = () => {
    if (!changed || working || window.confirm('Close without saving your changes?')) onClose();
  };

  const run = async (name, work, done) => {
    setBusy(name);
    setNotice(null);
    try {
      const result = await work();
      if (result) onChange(result);
      if (done) setNotice({ type: 'success', text: done });
      return true;
    } catch (e) {
      setNotice({ type: 'error', text: messageOf(e) });
      return false;
    } finally {
      setBusy('');
    }
  };
  const save = async () =>
    (
      await api.put(`/ai-auto-post/${item.id}`, {
        caption: edits.caption,
        hashtags: textToTags(edits.tags),
        author: edits.author,
        ...(pictureChanged ? { design: edits.design, look: edits.look } : {}),
      })
    ).data;
  const publish = () =>
    run(
      'publish',
      async () => {
        if (changed) onChange(await save());
        return (await api.post(`/ai-auto-post/${item.id}/publish`)).data;
      },
      'Published. The post is in the Connect feed now.',
    );
  const remake = (part) =>
    run(part, async () => {
      if (changed) onChange(await save());
      const { data } = await api.post(`/ai-auto-post/${item.id}/regenerate`, { part, change: wish });
      setWish('');
      return data;
    });
  const remove = async () => {
    const live = item.status === 'published';
    if (!window.confirm(live ? 'Delete this post? It also disappears from the Connect feed.' : 'Delete this draft?')) return;
    if (await run('delete', async () => void (await api.delete(`/ai-auto-post/${item.id}`)))) onDeleted(item.id);
  };

  const setDesign = (key, value) => setEdits((now) => ({ ...now, design: { ...now.design, [key]: value } }));
  const setLook = (key) => (value) => setEdits((now) => ({ ...now, look: { ...now.look, [key]: value } }));
  const setPoint = (index, key, value) => setDesign('points', edits.design.points.map((point, n) => (n === index ? { ...point, [key]: value } : point)));
  const fields = HAS[edits.design.format] || [];
  const locked = working || Boolean(busy);
  const needsPoints = fields.includes('points') && edits.design.points.length < 2;

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/60 sm:items-center sm:p-4" onMouseDown={(event) => event.target === event.currentTarget && close()}>
      <div
        ref={dialog}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={item.topic}
        onKeyDown={(event) => event.key === 'Escape' && close()}
        className="flex max-h-[96vh] w-full max-w-6xl flex-col overflow-hidden rounded-t-2xl bg-white shadow-2xl outline-none sm:rounded-2xl dark:bg-gray-800"
      >
        <header className="flex items-center gap-3 border-b border-gray-200 px-4 py-3 dark:border-gray-700">
          <div className="min-w-0 flex-1">
            <h2 className="truncate font-semibold text-gray-900 dark:text-white">{item.topic}</h2>
            <p className="truncate text-xs text-gray-500 dark:text-gray-400">
              {[item.language, item.provider && `written by ${labelOf(options.writers, item.provider)}${item.model ? ` (${item.model})` : ''}`, item.imageSource && `photo: ${labelOf(options.imageSources, item.imageSource)}`].filter(Boolean).join(' · ')}
            </p>
          </div>
          <Status item={item} />
          <button type="button" onClick={close} aria-label="Close" className="rounded-full p-1.5 text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-700">
            ✕
          </button>
        </header>

        <div className="grid flex-1 content-start gap-6 overflow-y-auto p-4 md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
          <div className="space-y-3 md:sticky md:top-0 md:self-start">
            <FeedPreview item={item} caption={edits.caption} tags={textToTags(edits.tags)} author={edits.author} />
            {pictureChanged && !working && <p className="text-xs text-gray-600 dark:text-gray-300">The picture shows your changes after you save.</p>}
          </div>

          <div className="space-y-5">
            {notice && <Notice type={notice.type} onClose={() => setNotice(null)}>{notice.text}</Notice>}
            {working && (
              <Notice type="warning">
                <span className="inline-flex items-center gap-2">
                  <Spinner /> {stageText(item)} You can close this window; it goes on.
                </span>
              </Notice>
            )}
            {!working && item.error && <Notice>{item.error}</Notice>}
            {!working && item.imageError && <Notice type="warning">{item.imageError}</Notice>}

            <fieldset disabled={locked} className="space-y-4">
              <Field label="Post text" hint={`${edits.caption.length} characters`}>
                <textarea className={`${inputClass} min-h-44 leading-relaxed`} value={edits.caption} maxLength={3000} onChange={(event) => setEdits((now) => ({ ...now, caption: event.target.value }))} />
              </Field>
              <Field label="Hashtags">
                <input className={inputClass} value={edits.tags} onChange={(event) => setEdits((now) => ({ ...now, tags: event.target.value }))} />
              </Field>
              {item.status !== 'published' && (
                <div className="text-sm">
                  <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-gray-600 dark:text-gray-300">Posted by</span>
                  <AuthorPicker value={edits.author} onChange={(author) => setEdits((now) => ({ ...now, author }))} />
                </div>
              )}
            </fieldset>

            <fieldset disabled={locked} className="space-y-4 border-t border-gray-200 pt-4 dark:border-gray-700">
              <legend className="sr-only">Picture</legend>
              <h3 className="text-sm font-semibold text-gray-900 dark:text-white">Picture</h3>
              <FormatPicker options={options.formats} value={edits.design.format} onChange={(format) => setDesign('format', format)} />
              {fields
                .filter((field) => field !== 'points')
                .map((field) => (
                  <Field key={field} label={LABELS[field]}>
                    <input className={inputClass} value={edits.design[field]} maxLength={field === 'quote' ? 220 : 140} onChange={(event) => setDesign(field, event.target.value)} />
                  </Field>
                ))}
              {fields.includes('points') && (
                <div className="space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-wide text-gray-600 dark:text-gray-300">Points</p>
                  {edits.design.points.map((point, index) => (
                    <div key={index} className="flex items-start gap-2">
                      <span className="w-4 pt-2 text-sm font-semibold">{index + 1}</span>
                      <div className="grid flex-1 gap-2 sm:grid-cols-[2fr_3fr]">
                        <input aria-label={`Point ${index + 1}, title`} className={inputClass} value={point.title} maxLength={60} onChange={(event) => setPoint(index, 'title', event.target.value)} />
                        <input aria-label={`Point ${index + 1}, text`} className={inputClass} value={point.text} maxLength={140} onChange={(event) => setPoint(index, 'text', event.target.value)} />
                      </div>
                      <button type="button" aria-label={`Remove point ${index + 1}`} className="rounded p-2 text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-700" onClick={() => setDesign('points', edits.design.points.filter((_, n) => n !== index))}>
                        ✕
                      </button>
                    </div>
                  ))}
                  {edits.design.points.length < 5 && (
                    <button type="button" className={secondaryButton} onClick={() => setDesign('points', [...edits.design.points, { title: '', text: '' }])}>
                      Add a point
                    </button>
                  )}
                  {needsPoints && <p className="text-xs text-amber-800 dark:text-amber-200">This design needs at least two points.</p>}
                </div>
              )}
              {edits.design.format !== 'text' && (
                <>
                  <RatioPicker options={options.aspectRatios} value={edits.look.aspectRatio} onChange={setLook('aspectRatio')} />
                  {edits.design.format !== 'photo' && (
                    <>
                      <ThemePicker options={options.themes} value={edits.look.theme} onChange={setLook('theme')} />
                      <Toggle label="Show the name and logo on the picture" checked={edits.look.showBrand} onChange={setLook('showBrand')} />
                    </>
                  )}
                </>
              )}
            </fieldset>

            <fieldset disabled={locked} className="space-y-3 border-t border-gray-200 pt-4 dark:border-gray-700">
              <legend className="sr-only">Make it again</legend>
              <h3 className="text-sm font-semibold text-gray-900 dark:text-white">Let the AI change it</h3>
              <input aria-label="What should change?" className={inputClass} value={wish} maxLength={500} placeholder="Shorter, with a question at the end" onChange={(event) => setWish(event.target.value)} />
              <div className="flex flex-wrap gap-2">
                <button type="button" className={secondaryButton} onClick={() => remake('text')}>
                  New words
                </button>
                {edits.design.format !== 'text' && edits.design.format !== 'quote' && (
                  <button type="button" className={secondaryButton} onClick={() => remake('picture')}>
                    New photo
                  </button>
                )}
                <button type="button" className={secondaryButton} onClick={() => remake('all')}>
                  Both
                </button>
              </div>
              {item.status === 'published' && <p className="text-xs text-gray-600 dark:text-gray-300">The published post stays as it is. The new version becomes a draft.</p>}
            </fieldset>
          </div>
        </div>

        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-gray-200 px-4 py-3 dark:border-gray-700">
          <button type="button" className={dangerButton} disabled={locked} onClick={remove}>
            Delete
          </button>
          <div className="flex gap-2">
            <button type="button" className={secondaryButton} disabled={locked || !changed || needsPoints} onClick={() => run('save', save, item.status === 'published' ? 'Saved. The post in the feed is changed too.' : 'Saved.')}>
              {busy === 'save' && <Spinner />} Save changes
            </button>
            {item.status === 'draft' && (
              <button type="button" className={primaryButton} disabled={locked || needsPoints || !edits.caption.trim()} onClick={publish}>
                {busy === 'publish' && <Spinner />} {changed ? 'Save and publish' : 'Publish'}
              </button>
            )}
          </div>
        </footer>
      </div>
    </div>
  );
}
