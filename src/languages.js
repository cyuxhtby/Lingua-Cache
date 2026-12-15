import { ES_BANK, ES_CONJUGATIONS, ES_SENTENCES } from './data/es.js';
import { TR_BANK, TR_CONJUGATIONS, TR_SENTENCES } from './data/tr.js';

export const LANGUAGES = [
  { id: 'es', label: 'Spanish', native: 'Español' },
  { id: 'tr', label: 'Turkish', native: 'Türkçe' },
  { id: 'fr', label: 'French', native: 'Français' },
  { id: 'de', label: 'German', native: 'Deutsch' },
  { id: 'fi', label: 'Finnish', native: 'Suomi' },
];

export const DIACRITICS = {
  es: ['á', 'é', 'í', 'ó', 'ú', 'ü', 'ñ', '¿', '¡'],
  tr: ['ç', 'ğ', 'ı', 'İ', 'ö', 'ş', 'ü'],
  fr: ['à', 'â', 'ç', 'é', 'è', 'ê', 'î', 'ô', 'ù', 'û'],
  de: ['ä', 'ö', 'ü', 'ß'],
  fi: ['ä', 'ö', 'å'],
};

const KIND_CATEGORY = {
  function: 'Function Words',
  verb: 'Core Verbs',
  time: 'Time & Connectors',
  number: 'Numbers & Quantity',
  noun: 'Everyday Nouns',
  descriptor: 'Descriptors',
  expression: 'Basics',
};

const parsePipeBank = (langId, source) =>
  source
    .trim()
    .split('\n')
    .map((line, index) => {
      const [main, sub, pos] = line.split('|');
      return {
        id: `${langId}-${index}-${main}`,
        main,
        sub,
        pos,
        category: KIND_CATEGORY[pos] || 'Basics',
      };
    });

/** Built-in word & phrase banks per language. */
export const STARTER_PHRASES = {
  es: ES_BANK,
  tr: TR_BANK,
  fr: parsePipeBank(
    'fr',
    `
je|I|function
tu|you (informal)|function
vous|you (formal or plural)|function
il|he; it|function
elle|she; it|function
nous|we|function
ils|they|function
ceci|this|function
cela|that|function
ici|here|function
là|there|function
qui|who|function
quoi|what|function
où|where|function
quand|when|function
pourquoi|why|function
comment|how|function
oui|yes|function
non|no|function
pas|not|function
et|and|function
ou|or|function
mais|but|function
si|if|function
parce que|because|function
avec|with|function
sans|without|function
pour|for; to|function
de|from; of|function
aussi|also|function
être|be|verb
avoir|have|verb
faire|do; make|verb
aller|go|verb
venir|come|verb
vouloir|want|verb
devoir|must; owe|verb
savoir|know (a fact)|verb
connaître|know (a person or place)|verb
penser|think|verb
comprendre|understand|verb
parler|speak|verb
dire|say|verb
voir|see|verb
entendre|hear|verb
donner|give|verb
prendre|take|verb
trouver|find|verb
utiliser|use|verb
travailler|work|verb
vivre|live|verb
manger|eat|verb
boire|drink|verb
dormir|sleep|verb
lire|read|verb
écrire|write|verb
apprendre|learn|verb
aider|help|verb
aimer|like; love|verb
pouvoir|can; be able|verb
maintenant|now|time
aujourd’hui|today|time
demain|tomorrow|time
hier|yesterday|time
matin|morning|time
nuit|night|time
temps|time; weather|time
jour|day|time
semaine|week|time
année|year|time
un|one|number
deux|two|number
beaucoup|much; many|number
peu|little; few|number
tout|everything; all|number
personne|person|noun
chose|thing|noun
endroit|place|noun
maison|home; house|noun
famille|family|noun
ami|friend|noun
eau|water|noun
nourriture|food|noun
argent|money|noun
nom|name|noun
question|question|noun
réponse|answer|noun
langue|language|noun
mot|word|noun
façon|way; manner|noun
bon|good|descriptor
mauvais|bad|descriptor
grand|big; tall|descriptor
petit|small|descriptor
nouveau|new|descriptor
vieux|old|descriptor
facile|easy|descriptor
difficile|difficult|descriptor
juste|right; correct|descriptor
important|important|descriptor
`
  ),
  de: [
    { id: 'de-guten-tag', main: 'Guten Tag', sub: 'Good day', category: 'Basics', pos: 'phrase' },
    { id: 'de-danke', main: 'Danke', sub: 'Thank you', category: 'Basics', pos: 'phrase' },
    { id: 'de-bitte', main: 'Bitte', sub: 'Please', category: 'Basics', pos: 'phrase' },
    { id: 'de-ja', main: 'Ja', sub: 'Yes', category: 'Basics', pos: 'adverb' },
    { id: 'de-nein', main: 'Nein', sub: 'No', category: 'Basics', pos: 'adverb' },
    { id: 'de-wo-ist', main: 'Wo ist...?', sub: 'Where is...?', category: 'Getting Around', pos: 'phrase' },
  ],
  fi: parsePipeBank(
    'fi',
    `
minä|I|function
sinä|you|function
hän|he; she|function
me|we|function
te|you (plural)|function
he|they|function
tämä|this|function
tuo|that|function
se|it; that|function
täällä|here|function
siellä|there|function
kuka|who|function
mikä|what|function
missä|where|function
milloin|when|function
miksi|why|function
miten|how|function
kyllä|yes|function
ei|no; not|function
ja|and|function
tai|or|function
mutta|but|function
jos|if|function
koska|because|function
kanssa|with|function
ilman|without|function
varten|for|function
myös|also|function
vain|only|function
että|that (conjunction)|function
olla|be|verb
omistaa|have; own|verb
tehdä|do; make|verb
mennä|go|verb
tulla|come|verb
haluta|want|verb
tarvita|need|verb
tietää|know (a fact)|verb
tuntea|know; feel|verb
ajatella|think|verb
ymmärtää|understand|verb
puhua|speak|verb
sanoa|say|verb
nähdä|see|verb
kuulla|hear|verb
antaa|give|verb
ottaa|take|verb
löytää|find|verb
käyttää|use|verb
työskennellä|work|verb
elää|live|verb
syödä|eat|verb
juoda|drink|verb
nukkua|sleep|verb
lukea|read|verb
kirjoittaa|write|verb
oppia|learn|verb
auttaa|help|verb
pitää|like; must|verb
voida|can; be able|verb
nyt|now|time
tänään|today|time
huomenna|tomorrow|time
eilen|yesterday|time
aamu|morning|time
yö|night|time
aika|time|time
päivä|day|time
viikko|week|time
vuosi|year|time
yksi|one|number
kaksi|two|number
paljon|much; many|number
vähän|little; few|number
kaikki|everything; all|number
ihminen|person|noun
asia|thing; matter|noun
paikka|place|noun
koti|home|noun
perhe|family|noun
ystävä|friend|noun
vesi|water|noun
ruoka|food|noun
raha|money|noun
nimi|name|noun
kysymys|question|noun
vastaus|answer|noun
kieli|language|noun
sana|word|noun
tapa|way; manner|noun
hyvä|good|descriptor
huono|bad|descriptor
suuri|big|descriptor
pieni|small|descriptor
uusi|new|descriptor
vanha|old|descriptor
helppo|easy|descriptor
vaikea|difficult|descriptor
oikea|right; correct|descriptor
tärkeä|important|descriptor
`
  ),
};

export const CONJUGATIONS_BY_LANG = {
  es: ES_CONJUGATIONS,
  tr: TR_CONJUGATIONS,
};

export const SENTENCES_BY_LANG = {
  es: ES_SENTENCES,
  tr: TR_SENTENCES,
};

export const normalizeLang = (value, fallback = 'fi') => {
  if (!value) return fallback;
  const id = String(value).toLowerCase();
  return LANGUAGES.some((lang) => lang.id === id) ? id : fallback;
};
