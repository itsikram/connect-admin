// Choices offered by the AI Content Studio forms.

export const LANGUAGES = ['English', 'Bangla', 'Hindi', 'Urdu', 'Arabic', 'Spanish', 'French', 'Indonesian', 'Custom'];

// HeyGen voice language filter for each content language
export const VOICE_LANGUAGE = {
  English: 'en',
  Bangla: 'bn',
  Hindi: 'hi',
  Urdu: 'ur',
  Arabic: 'ar',
  Spanish: 'es',
  French: 'fr',
  Indonesian: 'id',
};

export const TONES = ['engaging', 'friendly', 'funny', 'inspiring', 'professional', 'bold', 'calm', 'storytelling'];

export const FORMATS = [
  { id: '', label: 'AI picks' },
  { id: 'quick tip', label: 'Quick tip' },
  { id: 'did you know', label: 'Did you know?' },
  { id: 'myth vs fact', label: 'Myth vs fact' },
  { id: 'top 3 list', label: 'Top 3 list' },
  { id: 'mini story', label: 'Mini story' },
  { id: 'challenge', label: 'Challenge' },
  { id: 'quote of the day', label: 'Quote' },
  { id: 'behind the scenes', label: 'Behind the scenes' },
  { id: 'poll question', label: 'Poll / question' },
];

export const IMAGE_STYLES = [
  { id: 'cinematic photo', label: '🎞️ Cinematic photo' },
  { id: 'glossy 3D render', label: '🧊 3D render' },
  { id: 'bold minimal poster', label: '🪧 Minimal poster' },
  { id: 'flat vector illustration', label: '✏️ Flat illustration' },
  { id: 'soft watercolor painting', label: '🎨 Watercolor' },
  { id: 'neon cyberpunk night scene', label: '🌃 Neon' },
  { id: 'studio product shot', label: '📸 Product shot' },
  { id: 'retro 90s film photo', label: '📼 Retro film' },
  { id: 'cozy anime-inspired illustration', label: '🌸 Anime-inspired' },
  { id: 'clean infographic', label: '📊 Infographic' },
];

export const IMAGE_ASPECTS = [
  { id: '4:5', label: '4:5 Feed' },
  { id: '1:1', label: '1:1 Square' },
  { id: '9:16', label: '9:16 Story' },
  { id: '16:9', label: '16:9 Wide' },
];

export const VIDEO_ASPECTS = [
  { id: '9:16', label: '9:16 Vertical' },
  { id: '1:1', label: '1:1 Square' },
  { id: '4:5', label: '4:5 Feed' },
  { id: '16:9', label: '16:9 Wide' },
];

export const aspectClass = (ratio) =>
  ({ '1:1': 'aspect-square', '9:16': 'aspect-[9/16]', '16:9': 'aspect-video', '4:5': 'aspect-[4/5]' })[ratio] || 'aspect-[4/5]';
