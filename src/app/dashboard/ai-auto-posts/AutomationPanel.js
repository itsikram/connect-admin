'use client';

import { useEffect, useState } from 'react';
import api from '../../../lib/api';
import AuthorPicker from '../ai-studio/AuthorPicker';
import { Card, Field, Spinner, Toggle, inputClass, primaryButton, secondaryButton } from '../ai-studio/ui';
import { FormatPicker, LANGUAGES, Notice, PHOTO_STYLES, RatioPicker, Select, TONES, ThemePicker, messageOf, profileName, useProfile, withReady } from './parts';

const CATEGORIES = ['technology', 'ai', 'programming', 'business', 'entertainment', 'gaming', 'education', 'lifestyle', 'health', 'food', 'travel', 'news', 'humor', 'sports', 'motivation'];
const KINDS = ['educational', 'discussion', 'tip', 'story', 'funny', 'motivational', 'industry-insight', 'poll'];

/** Several of many, as checkboxes that look like the other choices. */
function Several({ label, options, value, onChange }) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-gray-600 dark:text-gray-300">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {[...new Set([...options, ...value])].map((option) => {
          const on = value.includes(option);
          return (
            <label
              key={option}
              className={`cursor-pointer rounded-lg border px-3 py-1.5 text-sm focus-within:ring-2 focus-within:ring-indigo-500 ${
                on
                  ? 'border-indigo-600 bg-indigo-50 font-semibold text-indigo-800 dark:border-indigo-400 dark:bg-indigo-950/70 dark:text-indigo-100'
                  : 'border-gray-300 bg-white text-gray-700 dark:border-gray-600 dark:bg-gray-700/60 dark:text-gray-200'
              }`}
            >
              <input type="checkbox" className="sr-only" checked={on} onChange={() => onChange(on ? value.filter((item) => item !== option) : [...value, option])} />
              {option}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

/** A list typed with commas; kept as text while typing so a comma can be written. */
function Words({ label, value, onChange, placeholder }) {
  const [text, setText] = useState(value.join(', '));
  const joined = value.join(', ');
  useEffect(() => {
    setText((now) => (split(now).join(', ') === joined ? now : joined));
  }, [joined]);
  return (
    <Field label={label}>
      <input
        className={inputClass}
        value={text}
        placeholder={placeholder}
        onChange={(event) => {
          setText(event.target.value);
          onChange(split(event.target.value));
        }}
      />
    </Field>
  );
}
const split = (text) => String(text).split(',').map((item) => item.trim().toLowerCase()).filter(Boolean);

function Author({ id, onRemove }) {
  const profile = useProfile(id);
  return (
    <span className="inline-flex items-center gap-2 rounded-lg border border-gray-300 px-3 py-1.5 text-sm dark:border-gray-600">
      {profile ? profileName(profile) : 'Profile'}
      <button type="button" aria-label={`Remove ${profileName(profile)}`} onClick={onRemove} className="rounded px-1 text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-700">
        ✕
      </button>
    </span>
  );
}

const zones = (() => {
  try {
    return ['UTC', ...Intl.supportedValuesOf('timeZone')];
  } catch {
    return ['UTC', 'Asia/Dhaka'];
  }
})();

/** Posts the server makes by itself, at set times. */
export default function AutomationPanel({ options, config, onSaved }) {
  const [draft, setDraft] = useState(config);
  const [busy, setBusy] = useState('');
  const [notice, setNotice] = useState(null);
  const [time, setTime] = useState('18:00');
  const set = (key) => (value) => setDraft((now) => ({ ...now, [key]: value }));
  const setStyle = (key) => (value) => setDraft((now) => ({ ...now, style: { ...now.style, [key]: value } }));
  const changed = JSON.stringify(draft) !== JSON.stringify(config);
  const timezoneList = zones.includes(draft.timezone) ? zones : [draft.timezone, ...zones];

  const save = async (next = draft, done = 'Settings saved.') => {
    setBusy('save');
    setNotice(null);
    try {
      const { data } = await api.put('/ai-auto-post/config', next);
      setDraft(data);
      onSaved(data);
      setNotice({ type: 'success', text: done });
    } catch (e) {
      setNotice({ type: 'error', text: messageOf(e, 'The settings could not be saved.') });
    } finally {
      setBusy('');
    }
  };

  const active = config.enabled && !config.paused;
  const schedule = [...draft.schedule].sort();
  return (
    <div className="space-y-4">
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-gray-900 dark:text-white">{active ? 'Scheduled posts are on' : 'Scheduled posts are off'}</h2>
            <p className="text-sm text-gray-600 dark:text-gray-300">
              {active
                ? `Up to ${config.postsPerDay} a day at ${[...config.schedule].sort().join(', ')} (${config.timezone}). ${config.autoPublish ? 'They go straight to the feed.' : 'They wait as drafts for you to publish.'}`
                : 'Nothing is made until you turn this on.'}
            </p>
          </div>
          <button type="button" className={active ? secondaryButton : primaryButton} disabled={Boolean(busy)} onClick={() => save({ ...draft, enabled: !active, paused: false }, active ? 'Scheduled posts are off.' : 'Scheduled posts are on.')}>
            {active ? 'Turn off' : 'Turn on'}
          </button>
        </div>
      </Card>
      {notice && <Notice type={notice.type} onClose={() => setNotice(null)}>{notice.text}</Notice>}

      <Card title="When">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Posts a day, at most">
            <Select value={String(draft.postsPerDay)} onChange={(value) => set('postsPerDay')(Number(value))} options={Array.from({ length: 10 }, (_, n) => String(n + 1))} />
          </Field>
          <Field label="Time zone">
            <Select value={draft.timezone} onChange={set('timezone')} options={timezoneList} />
          </Field>
        </div>
        <p className="mb-1.5 mt-4 text-xs font-semibold uppercase tracking-wide text-gray-600 dark:text-gray-300">Times</p>
        <div className="flex flex-wrap items-center gap-2">
          {schedule.map((slot) => (
            <span key={slot} className="inline-flex items-center gap-2 rounded-lg border border-gray-300 px-3 py-1.5 text-sm tabular-nums dark:border-gray-600">
              {slot}
              <button type="button" aria-label={`Remove ${slot}`} onClick={() => set('schedule')(draft.schedule.filter((item) => item !== slot))} className="rounded px-1 text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-700">
                ✕
              </button>
            </span>
          ))}
          <input type="time" aria-label="New time" className={`${inputClass} !w-32`} value={time} onChange={(event) => setTime(event.target.value)} />
          <button type="button" className={secondaryButton} disabled={!time || draft.schedule.includes(time) || draft.schedule.length >= 10} onClick={() => set('schedule')([...draft.schedule, time])}>
            Add time
          </button>
        </div>
        <div className="mt-3">
          <Toggle label="Publish without asking" hint="Off: every post waits as a draft until you publish it." checked={draft.autoPublish} onChange={set('autoPublish')} />
        </div>
      </Card>

      <Card title="What to write about">
        <div className="space-y-4">
          <Several label="Categories" options={CATEGORIES} value={draft.categories} onChange={set('categories')} />
          <Several label="Kinds of post" options={KINDS} value={draft.contentTypes} onChange={set('contentTypes')} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Words label="Your own categories" value={draft.customCategories} onChange={set('customCategories')} placeholder="separate, with, commas" />
            <Words label="Topics" value={draft.topics} onChange={set('topics')} placeholder="study tips, street food" />
            <Words label="Keywords" value={draft.keywords} onChange={set('keywords')} />
            <Words label="Never write about" value={draft.excludedTopics} onChange={set('excludedTopics')} placeholder="politics, religion" />
            <Field label="Goal">
              <Select value={draft.style.goal} onChange={setStyle('goal')} options={options.goals} />
            </Field>
            <Field label="Audience">
              <input className={inputClass} value={draft.style.audience} maxLength={200} onChange={(event) => setStyle('audience')(event.target.value)} />
            </Field>
          </div>
          <Field label="Rules for the writer">
            <textarea className={`${inputClass} min-h-20`} value={draft.customInstructions} maxLength={2000} onChange={(event) => set('customInstructions')(event.target.value)} />
          </Field>
          <div>
            <Toggle label="Use what active people are interested in" checked={draft.useUserPreferences} onChange={(value) => setDraft((now) => ({ ...now, useUserPreferences: value, useEngagementSignals: value }))} />
            <Toggle label="Use what was posted in the last two weeks" checked={draft.useRecentTrends} onChange={set('useRecentTrends')} />
          </div>
        </div>
      </Card>

      <Card title="Words">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Written by">
            <Select value={draft.provider} onChange={(provider) => setDraft((now) => ({ ...now, provider, model: '' }))} options={withReady(options.writers)} />
          </Field>
          <Field label="Length">
            <Select value={draft.style.length} onChange={setStyle('length')} options={options.lengths} />
          </Field>
          <Field label="Language">
            <Select value={draft.language} onChange={set('language')} options={LANGUAGES} />
          </Field>
          <Field label="Tone">
            <Select value={draft.tone} onChange={set('tone')} options={[...new Set([...TONES, draft.tone])]} />
          </Field>
          {draft.language === 'Custom' && (
            <Field label="Which language?">
              <input className={inputClass} value={draft.customLanguage} maxLength={40} onChange={(event) => set('customLanguage')(event.target.value)} />
            </Field>
          )}
          <Field label="Hashtags, at most">
            <Select
              value={String(draft.includeHashtags ? draft.maxHashtags : 0)}
              onChange={(value) => setDraft((now) => ({ ...now, includeHashtags: value !== '0', maxHashtags: Number(value) || now.maxHashtags }))}
              options={['0', '1', '2', '3', '4', '5', '6', '7', '8']}
            />
          </Field>
        </div>
      </Card>

      <Card title="Picture">
        <Toggle label="Make a picture for every post" checked={draft.imageEnabled} onChange={set('imageEnabled')} />
        {draft.imageEnabled && (
          <div className="mt-3 space-y-4">
            <FormatPicker options={[{ id: 'auto', label: 'AI chooses' }, ...options.formats.filter((format) => format.id !== 'text')]} value={draft.style.format} onChange={setStyle('format')} />
            <RatioPicker options={options.aspectRatios} value={draft.style.aspectRatio} onChange={setStyle('aspectRatio')} />
            <ThemePicker options={options.themes} value={draft.style.theme} onChange={setStyle('theme')} />
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Photo from">
                <Select value={draft.imageProvider} onChange={set('imageProvider')} options={withReady(options.imageSources)} />
              </Field>
              <Field label="Photo style">
                <Select value={draft.imageStyle} onChange={set('imageStyle')} options={PHOTO_STYLES.some((style) => style.id === draft.imageStyle) ? PHOTO_STYLES : [{ id: draft.imageStyle, label: draft.imageStyle }, ...PHOTO_STYLES]} />
              </Field>
            </div>
            <Toggle label="Show the name and logo on the picture" checked={draft.style.showBrand} onChange={setStyle('showBrand')} />
          </div>
        )}
      </Card>

      <Card title="Posted by" subtitle="One of these profiles is picked for each post. Without any, the official Connect account posts.">
        <div className="mb-3 flex flex-wrap gap-2">
          {draft.authorProfiles.map((id) => (
            <Author key={id} id={id} onRemove={() => set('authorProfiles')(draft.authorProfiles.filter((item) => item !== id))} />
          ))}
        </div>
        <AuthorPicker key={draft.authorProfiles.length} value="" onChange={(id) => id && !draft.authorProfiles.includes(id) && set('authorProfiles')([...draft.authorProfiles, id])} />
      </Card>

      <div className="sticky bottom-0 z-10 flex items-center justify-end gap-3 border-t border-gray-200 bg-gray-50/95 py-3 backdrop-blur dark:border-gray-700 dark:bg-gray-900/95">
        {changed && <span className="text-sm text-gray-600 dark:text-gray-300">Changes are not saved yet.</span>}
        <button type="button" className={primaryButton} disabled={Boolean(busy) || !changed} onClick={() => save()}>
          {busy === 'save' && <Spinner />} Save settings
        </button>
      </div>
    </div>
  );
}
