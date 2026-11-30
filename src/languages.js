export const LANGUAGES = [
  { id: 'es', label: 'Spanish' },
  { id: 'fr', label: 'French' },
  { id: 'de', label: 'German' },
  { id: 'tr', label: 'Turkish' },
  { id: 'fi', label: 'Finnish' },
];

/** Starter bank so each language has something to walk through before admin fills Firestore. */
export const STARTER_PHRASES = {
  es: [
    { main: 'Hola', sub: 'Hello' },
    { main: 'Gracias', sub: 'Thank you' },
    { main: 'Por favor', sub: 'Please' },
    { main: 'Buenos dias', sub: 'Good morning' },
    { main: 'Donde esta', sub: 'Where is it' },
    { main: 'Cuanto cuesta', sub: 'How much is it' },
  ],
  fr: [
    { main: 'Bonjour', sub: 'Hello' },
    { main: 'Merci', sub: 'Thank you' },
    { main: "S'il vous plait", sub: 'Please' },
    { main: 'Oui', sub: 'Yes' },
    { main: 'Non', sub: 'No' },
    { main: 'Ou est', sub: 'Where is' },
  ],
  de: [
    { main: 'Guten Tag', sub: 'Good day' },
    { main: 'Danke', sub: 'Thank you' },
    { main: 'Bitte', sub: 'Please' },
    { main: 'Ja', sub: 'Yes' },
    { main: 'Nein', sub: 'No' },
    { main: 'Wo ist', sub: 'Where is' },
  ],
  tr: [
    { main: 'Merhaba', sub: 'Hello' },
    { main: 'Tesekkurler', sub: 'Thank you' },
    { main: 'Lutfen', sub: 'Please' },
    { main: 'Evet', sub: 'Yes' },
    { main: 'Hayir', sub: 'No' },
    { main: 'Nerede', sub: 'Where' },
  ],
  fi: [
    { main: 'Hei', sub: 'Hello' },
    { main: 'Kiitos', sub: 'Thank you' },
    { main: 'Ole hyvä', sub: 'Please / here you go' },
    { main: 'Kyllä', sub: 'Yes' },
    { main: 'Ei', sub: 'No' },
    { main: 'Missä on', sub: 'Where is' },
  ],
};

export const normalizeLang = (value) => {
  if (!value) return 'fi';
  const id = String(value).toLowerCase();
  return LANGUAGES.some((lang) => lang.id === id) ? id : 'fi';
};
