'use client';

// Building blocks of the AI Posts page.
import { useEffect, useState } from 'react';
import api from '../../../lib/api';
import { Spinner, inputClass } from '../ai-studio/ui';

export const LANGUAGES = ['English', 'Bangla', 'Hindi', 'Urdu', 'Arabic', 'Spanish', 'French', 'Indonesian', 'Custom'];
export const TONES = ['friendly', 'professional', 'inspiring', 'funny', 'calm', 'bold', 'storytelling', 'natural'];
export const PHOTO_STYLES = [
  { id: 'natural editorial photo', label: 'Natural photo' },
  { id: 'cinematic photo with soft depth of field', label: 'Cinematic photo' },
  { id: 'bright studio product photo', label: 'Studio product photo' },
  { id: 'clean flat vector illustration', label: 'Flat illustration' },
  { id: 'soft watercolor illustration', label: 'Watercolour' },
  { id: 'glossy 3D render', label: '3D render' },
  { id: 'minimal still life with one object', label: 'Minimal still life' },
];

// The same colours the server draws with (services/socialPosts/designer.js)
export const THEME_COLORS = {
  ocean: ['#057a97', '#0a3d50', '#58d8f0'],
  midnight: ['#26315a', '#0b0f20', '#9db1ff'],
  sunrise: ['#c2413b', '#5f1b3b', '#ffcf8a'],
  forest: ['#1f7a54', '#0a3827', '#9be8b9'],
  grape: ['#6f3ab5', '#2c1455', '#d3b4ff'],
  paper: ['#ffffff', '#ece7db', '#057a97'],
};
const RATIO_BOX = { '4:5': 'h-6 w-[19px]', '1:1': 'h-5 w-5', '16:9': 'h-[18px] w-8', '9:16': 'h-7 w-4' };
export const ratioClass = (ratio) =>
  ({ '1:1': 'aspect-square', '9:16': 'aspect-[9/16]', '16:9': 'aspect-video', '4:5': 'aspect-[4/5]' })[ratio] || 'aspect-[4/5]';

export const messageOf = (error, fallback = 'Something went wrong. Try again.') => {
  if (error?.response?.data?.message) return error.response.data.message;
  if (error?.response?.status === 404) return 'The API server does not know this yet. Deploy the latest server first.';
  return error?.response ? fallback : 'The server could not be reached. Check the connection and try again.';
};

export const tagsToText = (tags) => (tags || []).map((tag) => `#${tag}`).join(' ');
export const textToTags = (text) =>
  String(text || '')
    .split(/[\s,]+/)
    .map((tag) => tag.replace(/^#+/, '').trim())
    .filter(Boolean);

/** One choice of several, for keyboards and screen readers a radio group. */
export function Choices({ label, options, value, onChange, render, className = 'flex flex-wrap gap-2' }) {
  return (
    <div role="radiogroup" aria-label={label} className={className}>
      {options.map((option) => {
        const active = option.id === value;
        return (
          <button
            type="button"
            key={option.id}
            role="radio"
            aria-checked={active}
            disabled={option.disabled}
            title={option.hint}
            onClick={() => onChange(option.id)}
            className={`rounded-lg border text-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:cursor-not-allowed disabled:opacity-45 ${
              active
                ? 'border-indigo-600 bg-indigo-50 font-semibold text-indigo-800 ring-1 ring-indigo-600 dark:border-indigo-400 dark:bg-indigo-950/70 dark:text-indigo-100 dark:ring-indigo-400'
                : 'border-gray-300 bg-white text-gray-700 hover:border-gray-400 dark:border-gray-600 dark:bg-gray-700/60 dark:text-gray-200 dark:hover:border-gray-400'
            } ${render ? '' : 'px-3 py-1.5'}`}
          >
            {render ? render(option, active) : option.label}
          </button>
        );
      })}
    </div>
  );
}

// A small sketch of every design, so the choice does not depend on its name
const line = 'rounded-full bg-current';
const SKETCH = {
  auto: <span className="text-lg leading-none" aria-hidden="true">✦</span>,
  poster: (
    <span className="flex h-full w-full flex-col justify-end gap-1 bg-gradient-to-t from-current/35 to-transparent p-1.5">
      <span className={`${line} h-1.5 w-4/5`} />
      <span className={`${line} h-1.5 w-1/2`} />
    </span>
  ),
  photo: (
    <span className="relative h-full w-full bg-current/10">
      <span className="absolute left-1.5 top-1.5 h-2 w-2 rounded-full bg-current" />
      <span className="absolute inset-x-0 bottom-0 h-1/2 bg-current/50 [clip-path:polygon(0_100%,35%_20%,60%_70%,80%_35%,100%_100%)]" />
    </span>
  ),
  tips: (
    <span className="flex h-full w-full flex-col justify-center gap-1.5 p-1.5">
      {[0, 1, 2].map((n) => (
        <span key={n} className="flex items-center gap-1">
          <span className="h-1.5 w-1.5 rounded-full bg-current" />
          <span className={`${line} h-1 flex-1 opacity-60`} />
        </span>
      ))}
    </span>
  ),
  quote: <span className="font-serif text-3xl leading-[0.6] pt-3" aria-hidden="true">“</span>,
  carousel: (
    <span className="relative h-full w-full">
      <span className="absolute inset-y-1.5 right-1 w-4 rounded-sm bg-current/25" />
      <span className="absolute inset-y-1 right-3 w-5 rounded-sm bg-current/45" />
      <span className="absolute inset-y-0.5 left-1 w-6 rounded-sm bg-current" />
    </span>
  ),
  text: (
    <span className="flex h-full w-full flex-col justify-center gap-1 p-1.5">
      <span className={`${line} h-1 w-full`} />
      <span className={`${line} h-1 w-full`} />
      <span className={`${line} h-1 w-2/3`} />
    </span>
  ),
};

export function FormatPicker({ options, value, onChange }) {
  return (
    <Choices
      label="Design"
      options={options}
      value={value}
      onChange={onChange}
      className="grid grid-cols-2 gap-2 sm:grid-cols-4"
      render={(option) => (
        <span className="flex items-center gap-2.5 p-2 text-left">
          <span className="flex h-11 w-9 flex-none items-center justify-center overflow-hidden rounded border border-current/30">{SKETCH[option.id]}</span>
          <span className="min-w-0 leading-tight">{option.label}</span>
        </span>
      )}
    />
  );
}

export function RatioPicker({ options, value, onChange }) {
  return (
    <Choices
      label="Picture size"
      options={options}
      value={value}
      onChange={onChange}
      render={(option) => (
        <span className="flex items-center gap-2 px-3 py-1.5">
          <span className="flex h-7 items-center">
            <span className={`block rounded-[3px] border-2 border-current opacity-70 ${RATIO_BOX[option.id] || ''}`} />
          </span>
          {option.label}
        </span>
      )}
    />
  );
}

export function ThemePicker({ options, value, onChange }) {
  return (
    <Choices
      label="Colours"
      options={options}
      value={value}
      onChange={onChange}
      render={(option) => {
        const [from, to, accent] = THEME_COLORS[option.id] || THEME_COLORS.ocean;
        return (
          <span className="flex items-center gap-2 px-2.5 py-1.5">
            <span className="flex h-6 w-6 items-end justify-end rounded-full border border-black/10 p-1" style={{ background: `linear-gradient(135deg, ${from}, ${to})` }}>
              <span className="h-2 w-2 rounded-full" style={{ background: accent }} />
            </span>
            {option.label}
          </span>
        );
      }}
    />
  );
}

export function Select({ value, onChange, options, ...rest }) {
  return (
    <select className={inputClass} value={value} onChange={(event) => onChange(event.target.value)} {...rest}>
      {options.map((option) => {
        const { id, label, disabled } = typeof option === 'string' ? { id: option, label: option } : option;
        return (
          <option key={id} value={id} disabled={disabled}>
            {label}
          </option>
        );
      })}
    </select>
  );
}

/** Writers and picture services that are not set up are shown, but cannot be picked. */
export const withReady = (options) =>
  (options || []).map(({ ready, ...option }) => (ready === false ? { ...option, label: `${option.label} (not set up)`, disabled: true } : option));

export const STATUS = {
  generating: { label: 'In progress', className: 'bg-amber-100 text-amber-900 dark:bg-amber-900/50 dark:text-amber-100' },
  draft: { label: 'Draft', className: 'bg-gray-200 text-gray-800 dark:bg-gray-600 dark:text-gray-100' },
  published: { label: 'Published', className: 'bg-emerald-100 text-emerald-900 dark:bg-emerald-900/50 dark:text-emerald-100' },
  failed: { label: 'Failed', className: 'bg-red-100 text-red-900 dark:bg-red-900/50 dark:text-red-100' },
};
export function Status({ item }) {
  const { label, className } = STATUS[item.status] || STATUS.draft;
  return <span className={`inline-flex flex-none items-center rounded-full px-2 py-0.5 text-xs font-semibold ${className}`}>{label}</span>;
}
export const stageText = (item) => (item.stage === 'picture' ? 'Making the picture…' : 'Writing the post…');

export function Notice({ type = 'error', children, onClose }) {
  if (!children) return null;
  const colors =
    type === 'error'
      ? 'bg-red-50 text-red-800 dark:bg-red-950 dark:text-red-100'
      : type === 'warning'
        ? 'bg-amber-50 text-amber-900 dark:bg-amber-950/60 dark:text-amber-100'
        : 'bg-emerald-50 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-100';
  return (
    <div role={type === 'error' ? 'alert' : 'status'} className={`flex items-start justify-between gap-3 rounded-lg p-3 text-sm ${colors}`}>
      <span>{children}</span>
      {onClose && (
        <button type="button" onClick={onClose} aria-label="Dismiss" className="flex-none rounded px-1 hover:bg-black/10">
          ✕
        </button>
      )}
    </div>
  );
}

const profiles = new Map();
/** The profile that publishes a post (the official account when there is none). */
export function useProfile(id) {
  const [profile, setProfile] = useState(() => profiles.get(id) || null);
  useEffect(() => {
    setProfile(profiles.get(id) || null);
    if (!id || profiles.has(id)) return undefined;
    let current = true;
    api
      .get(`/ai-auto-post/author-profiles?ids=${encodeURIComponent(id)}`)
      .then(({ data }) => {
        const found = data?.[0] || null;
        profiles.set(id, found);
        if (current) setProfile(found);
      })
      .catch(() => {});
    return () => {
      current = false;
    };
  }, [id]);
  return profile;
}
export const profileName = (profile) => profile?.displayName || profile?.fullName || profile?.nickname || profile?.username || 'Connect';

/** The pictures of a post, one at a time, as people swipe through them in the feed. */
export function Pictures({ images, ratio, alt = '', busy = false, compact = false }) {
  const [index, setIndex] = useState(0);
  const shown = Math.min(index, Math.max(0, images.length - 1));
  const first = images[0];
  useEffect(() => setIndex(0), [first]);
  if (!images.length) return null;
  const arrow = 'absolute top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/80 disabled:hidden';
  return (
    <div className={`relative overflow-hidden bg-gray-100 dark:bg-gray-900 ${ratioClass(ratio)}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={images[shown]} alt={alt} loading="lazy" className={`h-full w-full object-cover ${busy ? 'opacity-40' : ''}`} />
      {/* The pictures of a swipe set carry their own "1/5" */}
      {images.length > 1 && !compact && (
        <>
          <button type="button" className={`${arrow} left-2`} disabled={shown === 0} onClick={() => setIndex(shown - 1)} aria-label="Previous picture">
            ‹
          </button>
          <button type="button" className={`${arrow} right-2`} disabled={shown === images.length - 1} onClick={() => setIndex(shown + 1)} aria-label="Next picture">
            ›
          </button>
        </>
      )}
      {busy && (
        <span className="absolute inset-0 flex items-center justify-center text-gray-900 dark:text-white">
          <Spinner className="h-7 w-7" />
        </span>
      )}
    </div>
  );
}

/** A post the way it will look in the Connect feed. */
export function FeedPreview({ item, caption, tags, author }) {
  const profile = useProfile(author || item.author);
  const [open, setOpen] = useState(false);
  const text = [caption, tagsToText(tags)].filter(Boolean).join('\n\n');
  const long = text.length > 260;
  const busy = item.status === 'generating';
  return (
    <article className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm dark:border-gray-700 dark:bg-gray-800">
      <header className="flex items-center gap-3 p-3">
        {profile?.profilePic ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={profile.profilePic} alt="" className="h-10 w-10 rounded-full object-cover" />
        ) : (
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-cyan-700 font-bold text-white">{profileName(profile).charAt(0)}</span>
        )}
        <span className="min-w-0 text-sm">
          <span className="block truncate font-semibold text-gray-900 dark:text-white">{profileName(profile)}</span>
          <span className="block text-xs text-gray-500 dark:text-gray-400">{item.status === 'published' ? 'In the feed now' : 'How it will look in the feed'}</span>
        </span>
      </header>
      {text && (
        <p className="whitespace-pre-wrap break-words px-3 pb-3 text-[15px] leading-relaxed text-gray-900 dark:text-gray-100">
          {long && !open ? `${text.slice(0, 240).trimEnd()}… ` : text}
          {long && (
            <button type="button" className="ml-1 font-semibold text-cyan-800 hover:underline dark:text-cyan-300" onClick={() => setOpen(!open)}>
              {open ? 'See less' : 'See more'}
            </button>
          )}
        </p>
      )}
      <Pictures images={item.images} ratio={item.brief?.aspectRatio || '1:1'} alt={item.design?.altText || ''} busy={busy} />
      {busy && !item.images.length && (
        <p className="flex items-center gap-2 border-t border-gray-100 p-4 text-sm text-gray-600 dark:border-gray-700 dark:text-gray-300">
          <Spinner /> {stageText(item)}
        </p>
      )}
    </article>
  );
}
