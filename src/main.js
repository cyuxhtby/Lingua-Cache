import { db, collection, getDocs } from './firebase.js';
import { variantScenes, paintAuroraCanvas } from './skies.js';
import { LANGUAGES, STARTER_PHRASES, normalizeLang } from './languages.js';

const FONT = 'https://cdn.aframe.io/fonts/Roboto-msdf.json';
const SCENES = variantScenes.map((scene) => ({ ...scene }));

let allPhrases = [];
let phrases = [];
let states = [];
let activeSceneId = 'aurora';
let activeLang = null;
const skyCanvases = {};

const getSkyMesh = () => {
  const sky = document.querySelector('#world-sky');
  if (!sky) return null;
  return sky.getObject3D('mesh') || null;
};

const applySkyCanvas = (canvas) => {
  const sky = document.querySelector('#world-sky');
  const mesh = getSkyMesh();
  if (!sky || !mesh || !canvas) return false;

  const THREE = window.AFRAME.THREE;
  if (mesh.material.map) {
    mesh.material.map.dispose();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  if ('encoding' in texture && THREE.sRGBEncoding !== undefined) {
    texture.encoding = THREE.sRGBEncoding;
  }

  sky.removeAttribute('color');
  mesh.material.map = texture;
  mesh.material.color.setHex(0xffffff);
  mesh.material.needsUpdate = true;
  return true;
};

const ensureSkyCanvas = (sceneId) => {
  if (!skyCanvases[sceneId]) {
    skyCanvases[sceneId] = paintAuroraCanvas(sceneId);
  }
  return skyCanvases[sceneId];
};

const setScene = (sceneId) => {
  const scene = SCENES.find((s) => s.id === sceneId);
  if (!scene) return;

  activeSceneId = sceneId;
  document.querySelectorAll('.scene-btn').forEach((btn) => {
    const selected = btn.dataset.sceneId === sceneId;
    btn.setAttribute('color', selected ? '#4ade80' : '#1e293b');
    btn.setAttribute('opacity', selected ? 0.95 : 0.75);
  });

  const canvas = ensureSkyCanvas(sceneId);
  if (!applySkyCanvas(canvas)) {
    const sky = document.querySelector('#world-sky');
    if (sky) {
      sky.addEventListener(
        'object3dset',
        () => applySkyCanvas(ensureSkyCanvas(sceneId)),
        { once: true }
      );
    }
  }
};

const buildScenePicker = () => {
  const picker = document.querySelector('#scene-picker');
  if (!picker) return;
  picker.innerHTML = '';

  const radius = 1.35;
  const count = SCENES.length;

  SCENES.forEach((scene, index) => {
    const t = count === 1 ? 0.5 : index / (count - 1);
    const angle = -Math.PI / 2 + t * Math.PI;
    const x = Math.sin(angle) * radius;
    const z = -Math.cos(angle) * radius;

    const btn = document.createElement('a-cylinder');
    btn.classList.add('scene-btn');
    btn.dataset.sceneId = scene.id;
    btn.setAttribute('position', `${x} 0 ${z}`);
    btn.setAttribute('radius', 0.28);
    btn.setAttribute('height', 0.04);
    btn.setAttribute('color', scene.id === activeSceneId ? '#4ade80' : '#1e293b');
    btn.setAttribute('opacity', scene.id === activeSceneId ? 0.95 : 0.75);

    const label = document.createElement('a-text');
    label.setAttribute('value', scene.label);
    label.setAttribute('align', 'center');
    label.setAttribute('width', 1.6);
    label.setAttribute('color', '#ffffff');
    label.setAttribute('font', FONT);
    label.setAttribute('negate', 'false');
    label.setAttribute('position', '0 0.12 0');
    label.setAttribute('rotation', '-90 0 0');
    btn.appendChild(label);

    btn.addEventListener('click', (event) => {
      event.stopPropagation();
      setScene(scene.id);
    });

    picker.appendChild(btn);
  });
};

/** Scatter phrases through space so walking between them is the review loop. */
const layoutPositions = (count) => {
  const positions = [];
  const cols = Math.max(2, Math.ceil(Math.sqrt(count)));
  const spacing = 3.6;
  for (let i = 0; i < count; i += 1) {
    const row = Math.floor(i / cols);
    const col = i % cols;
    const x = (col - (cols - 1) / 2) * spacing;
    const z = -3.5 - row * spacing;
    const y = 1.45 + (i % 3) * 0.2;
    positions.push({ x, y, z });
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
    entity.setAttribute('look-at', '#player-camera');

    const box = document.createElement('a-box');
    box.classList.add('clickable');
    box.setAttribute('width', 3.2);
    box.setAttribute('height', 1.1);
    box.setAttribute('depth', 0.08);
    box.setAttribute('color', '#020617');
    box.setAttribute('opacity', 0.32);

    const text = document.createElement('a-text');
    text.classList.add('foreign-text');
    text.setAttribute('value', phrase.main);
    text.setAttribute('align', 'center');
    text.setAttribute('width', 3);
    text.setAttribute('color', '#ffffff');
    text.setAttribute('font', FONT);
    text.setAttribute('negate', 'false');
    text.setAttribute('position', '0 0 0.06');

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

const enterLanguage = (langId) => {
  activeLang = langId;
  phrases = phrasesForLang(langId);
  spawnPhrases();

  const lobby = document.getElementById('lobby');
  if (lobby) lobby.hidden = true;

  const langBadge = document.getElementById('lang-badge');
  if (langBadge) {
    const meta = LANGUAGES.find((l) => l.id === langId);
    langBadge.textContent = meta ? meta.label : langId;
    langBadge.hidden = false;
  }

  const changeBtn = document.getElementById('change-lang');
  if (changeBtn) changeBtn.hidden = false;

  // Drop the player at the near edge of the field
  const rig = document.querySelector('#rig');
  if (rig) rig.setAttribute('position', '0 0 2');
};

const showLobby = () => {
  activeLang = null;
  clearPhrases();

  const lobby = document.getElementById('lobby');
  if (lobby) lobby.hidden = false;

  const langBadge = document.getElementById('lang-badge');
  if (langBadge) langBadge.hidden = true;

  const changeBtn = document.getElementById('change-lang');
  if (changeBtn) changeBtn.hidden = true;

  const rig = document.querySelector('#rig');
  if (rig) rig.setAttribute('position', '0 0 0');
};

const buildLobby = () => {
  const grid = document.getElementById('lang-grid');
  if (!grid) return;
  grid.innerHTML = '';

  LANGUAGES.forEach((lang) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'lang-btn';
    btn.textContent = lang.label;
    btn.addEventListener('click', () => enterLanguage(lang.id));
    grid.appendChild(btn);
  });

  const changeBtn = document.getElementById('change-lang');
  if (changeBtn) {
    changeBtn.addEventListener('click', showLobby);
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
    console.log('Fetched phrases:', allPhrases.length);
    if (activeLang) {
      phrases = phrasesForLang(activeLang);
      spawnPhrases();
    }
  } catch (error) {
    console.error('Error fetching phrases:', error);
    allPhrases = [];
  }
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
  buildLobby();
  buildScenePicker();
  fetchPhrases();
  showLobby();

  whenSceneReady(() => {
    setScene(activeSceneId);
  });
});
