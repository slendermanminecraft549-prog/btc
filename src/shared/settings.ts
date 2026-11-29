export type Language = 'vi' | 'en';
export type GraphicsQuality = 'low' | 'med' | 'high';
export type ScreenScaleMode = 'fit' | 'zoom110' | 'zoom125' | 'zoom140' | 'fill';

export interface GameSettings {
  language: Language;
  soundOn: boolean;
  soundVolume: number;
  musicOn: boolean;
  musicVolume: number;
  quality: GraphicsQuality;
  screenScale: ScreenScaleMode;
  showDamageNumbers: boolean;
}

const PREFS_KEY = 'battlecry_aom_prefs_v1';

export const SCREEN_SCALE_ORDER: readonly ScreenScaleMode[] = [
  'fit',
  'zoom110',
  'zoom125',
  'zoom140',
  'fill',
];

export const LANGUAGE_ORDER: readonly Language[] = ['vi', 'en'];

export const DEFAULT_SETTINGS: Readonly<GameSettings> = {
  language: 'vi',
  soundOn: true,
  soundVolume: 0.8,
  musicOn: true,
  musicVolume: 0.7,
  quality: 'high',
  screenScale: 'fit',
  showDamageNumbers: true,
};

function clamp01(v: unknown, fallback: number): number {
  if (typeof v !== 'number' || Number.isNaN(v)) return fallback;
  return Math.min(1, Math.max(0, Math.round(v * 100) / 100));
}

function sanitizeSettings(raw: Partial<GameSettings> | null | undefined): GameSettings {
  const s = raw ?? {};
  const language: Language = s.language === 'en' ? 'en' : 'vi';
  const quality: GraphicsQuality =
    s.quality === 'low' || s.quality === 'med' || s.quality === 'high' ? s.quality : 'high';
  const screenScale: ScreenScaleMode = SCREEN_SCALE_ORDER.includes(s.screenScale as ScreenScaleMode)
    ? (s.screenScale as ScreenScaleMode)
    : 'fit';

  return {
    language,
    soundOn: typeof s.soundOn === 'boolean' ? s.soundOn : DEFAULT_SETTINGS.soundOn,
    soundVolume: clamp01(s.soundVolume, DEFAULT_SETTINGS.soundVolume),
    musicOn: typeof s.musicOn === 'boolean' ? s.musicOn : DEFAULT_SETTINGS.musicOn,
    musicVolume: clamp01(s.musicVolume, DEFAULT_SETTINGS.musicVolume),
    quality,
    screenScale,
    showDamageNumbers:
      typeof s.showDamageNumbers === 'boolean'
        ? s.showDamageNumbers
        : DEFAULT_SETTINGS.showDamageNumbers,
  };
}

function loadFromStorage(): GameSettings {
  if (typeof window === 'undefined' || !window.localStorage) {
    return { ...DEFAULT_SETTINGS };
  }
  try {
    const raw = window.localStorage.getItem(PREFS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    return sanitizeSettings(JSON.parse(raw) as Partial<GameSettings>);
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

function saveToStorage(settings: GameSettings): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(PREFS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage errors
  }
}

let currentSettings: GameSettings = loadFromStorage();
const listeners = new Set<(s: Readonly<GameSettings>) => void>();

function notify(): void {
  const snapshot = getSettings();
  for (const fn of listeners) fn(snapshot);
}

export function getSettings(): Readonly<GameSettings> {
  return { ...currentSettings };
}

export function updateSettings(patch: Partial<GameSettings>): GameSettings {
  currentSettings = sanitizeSettings({ ...currentSettings, ...patch });
  saveToStorage(currentSettings);
  notify();
  return getSettings();
}

export function resetSettings(): GameSettings {
  currentSettings = { ...DEFAULT_SETTINGS };
  saveToStorage(currentSettings);
  notify();
  return getSettings();
}

export function subscribeSettings(fn: (s: Readonly<GameSettings>) => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function toggleSound(): boolean {
  return updateSettings({ soundOn: !currentSettings.soundOn }).soundOn;
}

export function toggleMusic(): boolean {
  return updateSettings({ musicOn: !currentSettings.musicOn }).musicOn;
}

export function cycleLanguage(dir: 1 | -1 = 1): Language {
  const idx = LANGUAGE_ORDER.indexOf(currentSettings.language);
  const next = LANGUAGE_ORDER[(idx + dir + LANGUAGE_ORDER.length) % LANGUAGE_ORDER.length];
  return updateSettings({ language: next }).language;
}

export function setQuality(quality: GraphicsQuality): GraphicsQuality {
  return updateSettings({ quality }).quality;
}

export function cycleScreenScale(dir: 1 | -1 = 1): ScreenScaleMode {
  const idx = SCREEN_SCALE_ORDER.indexOf(currentSettings.screenScale);
  const next =
    SCREEN_SCALE_ORDER[(idx + dir + SCREEN_SCALE_ORDER.length) % SCREEN_SCALE_ORDER.length];
  return updateSettings({ screenScale: next }).screenScale;
}
