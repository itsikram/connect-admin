'use client';

import { useState } from 'react';
import api from '../../../lib/api';
import AuthorPicker from '../ai-studio/AuthorPicker';
import { Card, Field, Spinner, Toggle, inputClass, primaryButton, secondaryButton } from '../ai-studio/ui';
import { Choices, FormatPicker, LANGUAGES, Notice, PHOTO_STYLES, RatioPicker, Select, TONES, ThemePicker, messageOf, withReady } from './parts';

export const BLANK_BRIEF = {
  idea: '',
  goal: 'engage',
  platform: 'connect',
  length: 'medium',
  tone: 'friendly',
  language: 'English',
  customLanguage: '',
  audience: '',
  callToAction: '',
  link: '',
  instructions: '',
  maxHashtags: 4,
  format: 'auto',
  aspectRatio: '4:5',
  theme: 'ocean',
  imageSource: 'auto',
  imageStyle: 'natural editorial photo',
  writer: 'auto',
  model: '',
  brandName: 'Connect',
  showBrand: true,
  authorProfile: '',
};

/** What the post should say and how it should look; starts one to three posts. */
export default function BriefForm({ options, brief, onChange, onStarted }) {
  const [count, setCount] = useState('1');
  const [ideas, setIdeas] = useState([]);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const set = (key) => (value) => onChange({ ...brief, [key]: value });
  const noPicture = brief.format === 'text';
  const noWriter = options.writers.length > 0 && options.writers.every((writer) => !writer.ready);

  const run = async (name, work) => {
    setBusy(name);
    setError('');
    try {
      await work();
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setBusy('');
    }
  };
  const suggest = () => run('ideas', async () => setIdeas((await api.post('/ai-auto-post/ideas', { brief })).data.ideas || []));
  const create = (event) => {
    event.preventDefault();
    if (!brief.idea.trim()) {
      setError('Write what the post is about, or pick one of the suggested ideas.');
      return;
    }
    run('create', async () => {
      onStarted((await api.post('/ai-auto-post/generate', { brief, count: Number(count) })).data);
      setIdeas([]);
    });
  };

  return (
    <form onSubmit={create} className="space-y-4">
      {noWriter && <Notice type="warning">No AI service is set up for writing. Add a key in Settings → AI first.</Notice>}
      <Card title="What is the post about?">
        <textarea
          className={`${inputClass} min-h-24 text-base`}
          value={brief.idea}
          maxLength={2000}
          aria-label="What is the post about?"
          placeholder="For example: why a ten-minute walk after lunch helps more than another coffee"
          onChange={(event) => set('idea')(event.target.value)}
        />
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <button type="button" className={secondaryButton} onClick={suggest} disabled={Boolean(busy)}>
            {busy === 'ideas' && <Spinner />} {ideas.length ? 'Suggest other ideas' : 'Suggest ideas'}
          </button>
          <span className="text-xs text-gray-500 dark:text-gray-400">Text in the box above steers the suggestions.</span>
        </div>
        {ideas.length > 0 && (
          <ul className="mt-3 divide-y divide-gray-200 rounded-lg border border-gray-200 dark:divide-gray-700 dark:border-gray-700">
            {ideas.map((idea) => (
              <li key={idea}>
                <button type="button" className="w-full px-3 py-2 text-left text-sm hover:bg-gray-50 dark:hover:bg-gray-700" onClick={() => set('idea')(idea)}>
                  {idea}
                </button>
              </li>
            ))}
          </ul>
        )}
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Field label="Goal">
            <Select value={brief.goal} onChange={set('goal')} options={options.goals} />
          </Field>
          <Field label="Written for">
            <Select value={brief.platform} onChange={set('platform')} options={options.platforms} />
          </Field>
          <Field label="Language">
            <Select value={brief.language} onChange={set('language')} options={LANGUAGES} />
          </Field>
          <Field label="Tone">
            <Select value={brief.tone} onChange={set('tone')} options={TONES} />
          </Field>
          {brief.language === 'Custom' && (
            <Field label="Which language?" className="sm:col-span-2">
              <input className={inputClass} value={brief.customLanguage} maxLength={40} onChange={(event) => set('customLanguage')(event.target.value)} />
            </Field>
          )}
        </div>
        <div className="mt-4">
          <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-gray-600 dark:text-gray-300">Length</p>
          <Choices label="Length" options={options.lengths} value={brief.length} onChange={set('length')} />
        </div>
      </Card>

      <Card title="How should it look?" subtitle="Words on the picture are drawn by Connect, so they are always spelled as written. Drawing works in Bangla and Latin letters.">
        <FormatPicker options={[{ id: 'auto', label: 'AI chooses' }, ...options.formats]} value={brief.format} onChange={set('format')} />
        {!noPicture && (
          <div className="mt-4 space-y-4">
            <RatioPicker options={options.aspectRatios} value={brief.aspectRatio} onChange={set('aspectRatio')} />
            <ThemePicker options={options.themes} value={brief.theme} onChange={set('theme')} />
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Photo from">
                <Select value={brief.imageSource} onChange={set('imageSource')} options={withReady(options.imageSources)} />
              </Field>
              <Field label="Photo style">
                <Select value={brief.imageStyle} onChange={set('imageStyle')} options={PHOTO_STYLES} disabled={brief.imageSource === 'design'} />
              </Field>
            </div>
          </div>
        )}
      </Card>

      <details className="group rounded-2xl border border-gray-200 bg-white shadow-sm dark:border-gray-700 dark:bg-gray-800">
        <summary className="cursor-pointer select-none rounded-2xl px-4 py-3 text-sm font-semibold text-gray-900 sm:px-5 dark:text-white">More options</summary>
        <div className="space-y-4 px-4 pb-5 sm:px-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Written by" hint="Automatic uses Claude once its key is saved in Settings → AI.">
              <Select value={brief.writer} onChange={(writer) => onChange({ ...brief, writer, model: '' })} options={withReady(options.writers)} />
            </Field>
            <Field label="Audience">
              <input className={inputClass} value={brief.audience} maxLength={200} placeholder="Students in Dhaka" onChange={(event) => set('audience')(event.target.value)} />
            </Field>
            <Field label="Call to action">
              <input className={inputClass} value={brief.callToAction} maxLength={200} placeholder="Invite a friend to walk along" onChange={(event) => set('callToAction')(event.target.value)} />
            </Field>
            <Field label="Link in the post">
              <input type="url" className={inputClass} value={brief.link} maxLength={500} placeholder="https://" onChange={(event) => set('link')(event.target.value)} />
            </Field>
            <Field label="Hashtags, at most">
              <Select value={String(brief.maxHashtags)} onChange={(value) => set('maxHashtags')(Number(value))} options={['0', '1', '2', '3', '4', '5', '6', '7', '8']} />
            </Field>
            <Field label="Name on the picture">
              <input className={inputClass} value={brief.brandName} maxLength={40} disabled={!brief.showBrand} onChange={(event) => set('brandName')(event.target.value)} />
            </Field>
          </div>
          <Toggle label="Show the name and logo on the picture" checked={brief.showBrand} onChange={set('showBrand')} />
          <Field label="Rules for the writer">
            <textarea className={`${inputClass} min-h-20`} value={brief.instructions} maxLength={1500} placeholder="Facts it must use, words to avoid" onChange={(event) => set('instructions')(event.target.value)} />
          </Field>
          <div className="text-sm">
            <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-gray-600 dark:text-gray-300">Posted by</span>
            <AuthorPicker value={brief.authorProfile} onChange={set('authorProfile')} />
          </div>
        </div>
      </details>

      <Notice onClose={() => setError('')}>{error}</Notice>
      <div className="sticky bottom-0 z-10 -mx-3 flex flex-wrap items-center justify-between gap-3 border-t border-gray-200 bg-gray-50/95 px-3 py-3 backdrop-blur sm:mx-0 sm:rounded-xl sm:border dark:border-gray-700 dark:bg-gray-900/95">
        <span className="flex items-center gap-2 text-sm">
          Versions
          <Choices label="Versions" options={['1', '2', '3'].map((id) => ({ id, label: id }))} value={count} onChange={setCount} />
        </span>
        <button type="submit" className={primaryButton} disabled={Boolean(busy)}>
          {busy === 'create' && <Spinner />} {count === '1' ? 'Create post' : `Create ${count} posts`}
        </button>
      </div>
    </form>
  );
}
