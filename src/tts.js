const LANG_LOCALE_MAP = {
  es: 'es-ES',
  tr: 'tr-TR',
  fr: 'fr-FR',
  de: 'de-DE',
  fi: 'fi-FI',
};

export const isTtsSupported = () =>
  typeof window !== 'undefined' &&
  'speechSynthesis' in window &&
  typeof window.SpeechSynthesisUtterance === 'function';

const pickVoice = (locale) => {
  if (!isTtsSupported()) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;
  const short = locale.split('-')[0].toLowerCase();
  return (
    voices.find((v) => v.lang && v.lang.toLowerCase() === locale.toLowerCase()) ||
    voices.find((v) => v.lang && v.lang.toLowerCase().startsWith(short)) ||
    null
  );
};

export const speakText = (text, langId, { rate = 0.94 } = {}) => {
  if (!isTtsSupported() || !text) return false;
  const locale = LANG_LOCALE_MAP[langId] || 'en-US';
  window.speechSynthesis.cancel();
  const utterance = new window.SpeechSynthesisUtterance(String(text));
  utterance.lang = locale;
  utterance.rate = rate;
  const voice = pickVoice(locale);
  if (voice) utterance.voice = voice;
  window.speechSynthesis.speak(utterance);
  return true;
};
