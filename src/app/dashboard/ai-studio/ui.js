'use client';

// Small building blocks shared by the AI Content Studio panels.

export const inputClass =
  'block w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 placeholder-gray-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 dark:border-gray-600 dark:bg-gray-700 dark:text-white dark:placeholder-gray-400';

export const primaryButton =
  'inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-50';

export const secondaryButton =
  'inline-flex items-center justify-center gap-2 rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100 dark:hover:bg-gray-600';

export const dangerButton =
  'inline-flex items-center justify-center gap-2 rounded-lg border border-red-200 bg-white px-3 py-2 text-sm font-medium text-red-600 transition hover:bg-red-50 disabled:opacity-50 dark:border-red-900 dark:bg-gray-800 dark:text-red-300 dark:hover:bg-red-950';

export const errorText = (error, fallback = 'Something went wrong') => {
  if (error?.response?.data?.message) return error.response.data.message;
  if (error?.response?.status === 404) return 'The API server does not have AI Content Studio yet. Deploy the latest server code.';
  return error?.message || fallback;
};

export function Card({ title, subtitle, action, children, className = '' }) {
  return (
    <section className={`rounded-2xl border border-gray-200 bg-white p-4 shadow-sm sm:p-5 dark:border-gray-700 dark:bg-gray-800 ${className}`}>
      {(title || action) && (
        <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
          <div>
            {title && <h2 className="text-base font-semibold text-gray-900 dark:text-white">{title}</h2>}
            {subtitle && <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">{subtitle}</p>}
          </div>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function Field({ label, hint, children, className = '' }) {
  return (
    <label className={`block text-sm ${className}`}>
      <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-gray-600 dark:text-gray-300">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-gray-500 dark:text-gray-400">{hint}</span>}
    </label>
  );
}

export function Chips({ options, value, onChange, small = false }) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((option) => {
        const id = typeof option === 'string' ? option : option.id;
        const label = typeof option === 'string' ? option : option.label;
        const active = value === id;
        return (
          <button
            type="button"
            key={id}
            onClick={() => onChange(id)}
            className={`rounded-full border px-3 ${small ? 'py-1 text-xs' : 'py-1.5 text-sm'} transition ${
              active
                ? 'border-indigo-600 bg-indigo-600 text-white shadow-sm'
                : 'border-gray-200 bg-gray-50 text-gray-700 hover:border-indigo-300 hover:bg-indigo-50 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-200 dark:hover:bg-gray-600'
            }`}
          >
            {label}
          </button>
        );
      })}
    </div>
  );
}

export function Toggle({ label, hint, checked, onChange }) {
  return (
    <label className="flex cursor-pointer items-start gap-3 py-1.5">
      <span
        className={`relative mt-0.5 inline-flex h-5 w-9 flex-shrink-0 rounded-full transition ${checked ? 'bg-indigo-600' : 'bg-gray-300 dark:bg-gray-600'}`}
      >
        <input type="checkbox" className="sr-only" checked={Boolean(checked)} onChange={(e) => onChange(e.target.checked)} />
        <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition ${checked ? 'left-[18px]' : 'left-0.5'}`} />
      </span>
      <span className="text-sm">
        <span className="font-medium text-gray-800 dark:text-gray-100">{label}</span>
        {hint && <span className="block text-xs text-gray-500 dark:text-gray-400">{hint}</span>}
      </span>
    </label>
  );
}

export function Spinner({ className = 'h-4 w-4' }) {
  return <span className={`inline-block animate-spin rounded-full border-2 border-current border-t-transparent ${className}`} aria-hidden="true" />;
}

const STATUS_STYLES = {
  generating: 'bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-200',
  processing: 'bg-sky-100 text-sky-800 dark:bg-sky-900/50 dark:text-sky-200',
  ready: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-200',
  published: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-900/60 dark:text-indigo-200',
  scheduled: 'bg-cyan-100 text-cyan-800 dark:bg-cyan-900/50 dark:text-cyan-200',
  failed: 'bg-red-100 text-red-800 dark:bg-red-900/50 dark:text-red-200',
  awaiting: 'bg-violet-100 text-violet-800 dark:bg-violet-900/50 dark:text-violet-200',
};

export const isBusy = (item) => item?.status === 'generating' || item?.status === 'processing';

export function StatusBadge({ item }) {
  const label = item.status === 'processing' ? (item.stage === 'importing video' ? 'importing' : 'rendering') : item.status === 'awaiting' ? 'needs video' : item.status === 'scheduled' ? 'in line' : item.status;
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-semibold capitalize ${STATUS_STYLES[item.status] || STATUS_STYLES.ready}`}>
      {isBusy(item) && <Spinner className="h-3 w-3" />}
      {label}
    </span>
  );
}

export const KIND_META = {
  image: { label: 'Image post', emoji: '🖼️', gradient: 'from-fuchsia-500 via-pink-500 to-orange-400' },
  video: { label: 'Video', emoji: '🎬', gradient: 'from-indigo-600 via-violet-500 to-sky-400' },
  text: { label: 'Text post', emoji: '✍️', gradient: 'from-emerald-500 via-teal-500 to-cyan-400' },
};

export const PROVIDER_META = {
  claude: { label: 'Claude', role: 'Writes captions, scripts and prompts', color: 'bg-orange-500' },
  gemini: { label: 'Gemini', role: 'Writes copy and creates images', color: 'bg-sky-500' },
  heygen: { label: 'HeyGen', role: 'Renders talking-presenter videos', color: 'bg-violet-500' },
};

/** The item's main visual: video, image or a gradient tile for text posts. */
export function ItemMedia({ item, className = 'aspect-[4/5]', controls = false, imageIndex = 0 }) {
  const meta = KIND_META[item.kind] || KIND_META.image;
  if (item.kind === 'video' && item.videoUrl) {
    return (
      <video
        src={item.videoUrl}
        poster={item.thumbnailUrl || undefined}
        controls={controls}
        muted={!controls}
        playsInline
        preload="metadata"
        className={`w-full bg-black object-contain ${className}`}
      />
    );
  }
  const image = item.images?.[imageIndex] || item.images?.[0] || (item.kind === 'video' ? item.thumbnailUrl : '');
  if (image) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={image} alt="" className={`w-full object-cover ${className}`} />;
  }
  return (
    <div className={`relative flex w-full items-center justify-center overflow-hidden bg-gradient-to-br ${meta.gradient} ${className}`}>
      {isBusy(item) ? (
        <div className="flex flex-col items-center gap-2 px-4 text-center text-white">
          <Spinner className="h-7 w-7" />
          <span className="text-xs font-semibold uppercase tracking-wide opacity-90">{item.stage || item.status}</span>
        </div>
      ) : item.status === 'awaiting' ? (
        <div className="flex flex-col items-center gap-2 px-4 text-center text-white">
          <span className="text-3xl">🎥</span>
          <span className="text-xs font-semibold uppercase tracking-wide">Script ready — record in HeyGen</span>
        </div>
      ) : item.kind === 'text' && item.caption ? (
        <p className="line-clamp-6 px-5 text-center text-sm font-semibold leading-snug text-white drop-shadow">{item.hook || item.options?.hook || item.caption}</p>
      ) : (
        <span className="text-4xl">{meta.emoji}</span>
      )}
    </div>
  );
}
