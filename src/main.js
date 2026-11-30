import { db, collection, getDocs } from './firebase.js';
import { variantScenes, paintAuroraCanvas } from './skies.js';
import { LANGUAGES, STARTER_PHRASES, normalizeLang } from './languages.js';

const FONT = 'https://cdn.aframe.io/fonts/Roboto-msdf.json';
const SCENES = variantScenes.map((scene) => ({ ...scene }));
const DEFAULT_LANG = 'es';

let allPhrases = [];
let phrases = [];
let states = [];
let activeSceneId = 'aurora';
let activeLang = DEFAULT_LANG;
const skyUrls = {};

const revokeSkyUrl = (sceneId) => {
  if (skyUrls[sceneId]) {
    URL.revokeObjectURL(skyUrls[sceneId]);
    delete skyUrls[sceneId];
  }
};

const ensureSkyUrl = (sceneId) =>
  new Promise((resolve) => {
    if (skyUrls[sceneId]) {
      resolve(skyUrls[sceneId]);
      return;
    }
    const canvas = paintAuroraCanvas(sceneId);
    if (!canvas || !canvas.toBlob) {
      resolve(null);
      return;
    }
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          resolve(null);
          return;
        }
        skyUrls[sceneId] = URL.createObjectURL(blob);
        resolve(skyUrls[sceneId]);
      },
      'image/jpeg',
      0.88
    );
  });

const setScene = async (sceneId) => {
  const scene = SCENES.find((s) => s.id === sceneId);
  if (!scene) return;
  activeSceneId = sceneId;

  const skySelect = document.getElementById('sky-select');
  if (skySelect) skySelect.value = sceneId;

  const sky = document.querySelector('#world-sky');
  if (!sky) return;

  const url = await ensureSkyUrl(sceneId);
  if (url) {
    sky.setAttribute('src', url);
  } else {
    sky.setAttribute('src', '#sky-fallback');
  }
};

/** Gallery aisle: two columns ahead, clear path down the middle. */
const layoutPositions = (count) => {
  const positions = [];
  const spacingZ = 4.2;
  const xLeft = -2.4;
  const xRight = 2.4;

  for (let i = 0; i < count; i += 1) {
    const row = Math.floor(i / 2);
    const left = i % 2 === 0;
    positions.push({
      x: left ? xLeft : xRight,
      y: 1.55,
      z: -4 - row * spacingZ,
      // Face the aisle so cards read as you walk forward
      ry: left ? 25 : -25,
    });
  }
  return positions;
};

const clearPhrases = () => {
  const root = document.querySelector('#phrase-field');
  if (root) root.innerHTML = '';
  states = [];
};

const spawnPhrases = () => {
  clearPhrases();
  const root = document.querySelector('#phrase-field');
  if (!root || phrases.length === 0) return;

  const positions = layoutPositions(phrases.length);

  phrases.forEach((phrase, index) => {
    const pos = positions[index];
    const entity = document.createElement('a-entity');
    entity.setAttribute('position', `${pos.x} ${pos.y} ${pos.z}`);
    entity.setAttribute('rotation', `0 ${pos.ry} 0`);

    const box = document.createElement('a-box');
    box.classList.add('clickable');
    box.setAttribute('width', 2.8);
    box.setAttribute('height', 1.0);
    box.setAttribute('depth', 0.06);
    box.setAttribute('color', '#0b1220');
    box.setAttribute('opacity', 0.72);

    const text = document.createElement('a-text');
    text.classList.add('foreign-text');
    text.setAttribute('value', phrase.main);
    text.setAttribute('align', 'center');
    text.setAttribute('width', 2.6);
    text.setAttribute('color', '#f8fafc');
    text.setAttribute('font', FONT);
    text.setAttribute('negate', 'false');
    text.setAttribute('position', '0 0 0.05');

    states[index] = 'main';
    box.addEventListener('click', () => {
      if (states[index] === 'main') {
        text.setAttribute('value', phrase.sub);
        states[index] = 'sub';
      } else {
        text.setAttribute('value', phrase.main);
        states[index] = 'main';
      }
    });

    box.appendChild(text);
    entity.appendChild(box);
    root.appendChild(entity);
  });
};

const phrasesForLang = (langId) => {
  const fromDb = allPhrases.filter((p) => normalizeLang(p.lang) === langId);
  if (fromDb.length > 0) return fromDb;
  return (STARTER_PHRASES[langId] || []).map((p) => ({ ...p, lang: langId }));
};

const setLanguage = (langId) => {
  activeLang = langId;
  phrases = phrasesForLang(langId);
  spawnPhrases();

  const langSelect = document.getElementById('lang-select');
  if (langSelect) langSelect.value = langId;

  const rig = document.querySelector('#rig');
  if (rig) rig.setAttribute('position', '0 0 1.5');
};

const buildHud = () => {
  const langSelect = document.getElementById('lang-select');
  const skySelect = document.getElementById('sky-select');

  if (langSelect) {
    langSelect.innerHTML = '';
    LANGUAGES.forEach((lang) => {
      const opt = document.createElement('option');
      opt.value = lang.id;
      opt.textContent = lang.label;
      langSelect.appendChild(opt);
    });
    langSelect.value = activeLang;
    langSelect.addEventListener('change', () => setLanguage(langSelect.value));
  }

  if (skySelect) {
    skySelect.innerHTML = '';
    SCENES.forEach((scene) => {
      const opt = document.createElement('option');
      opt.value = scene.id;
      opt.textContent = scene.label;
      skySelect.appendChild(opt);
    });
    skySelect.value = activeSceneId;
    skySelect.addEventListener('change', () => setScene(skySelect.value));
  }
};

const fetchPhrases = async () => {
  try {
    const querySnapshot = await getDocs(collection(db, 'phrases'));
    allPhrases = querySnapshot.docs.map((doc) => {
      const data = doc.data();
      return {
        main: data.main,
        sub: data.sub,
        lang: normalizeLang(data.lang),
      };
    });
  } catch (error) {
    console.error('Error fetching phrases:', error);
    allPhrases = [];
  }
  setLanguage(activeLang);
};

const whenSceneReady = (callback) => {
  const sceneEl = document.querySelector('a-scene');
  if (!sceneEl) return;
  if (sceneEl.hasLoaded) {
    callback();
  } else {
    sceneEl.addEventListener('loaded', callback, { once: true });
  }
};

document.addEventListener('DOMContentLoaded', () => {
  buildHud();
  fetchPhrases();

  whenSceneReady(() => {
    setScene(activeSceneId);
  });
});

window.addEventListener('beforeunload', () => {
  Object.keys(skyUrls).forEach(revokeSkyUrl);
});
