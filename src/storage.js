const PREFS_KEY = 'linguacache.prefs.v1';

const DEFAULT_PREFS = {
  mode: '2d',
  lang: 'es',
  tts: true,
};

export const loadPrefs = () => {
  try {
    const raw = window.localStorage.getItem(PREFS_KEY);
    if (!raw) return { ...DEFAULT_PREFS };
    const parsed = JSON.parse(raw);
    return {
      mode: parsed.mode === '3d' ? '3d' : '2d',
      lang: typeof parsed.lang === 'string' ? parsed.lang : DEFAULT_PREFS.lang,
      tts: typeof parsed.tts === 'boolean' ? parsed.tts : DEFAULT_PREFS.tts,
    };
  } catch {
    return { ...DEFAULT_PREFS };
  }
};

export const savePrefs = (next) => {
  try {
    const merged = { ...loadPrefs(), ...next };
    window.localStorage.setItem(PREFS_KEY, JSON.stringify(merged));
    return merged;
  } catch {
    return next;
  }
};
