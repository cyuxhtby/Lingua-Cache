import { db, collection, getDocs } from './firebase.js';
import { variantScenes, paintAuroraCanvas } from './skies.js';
import { LANGUAGES, STARTER_PHRASES, normalizeLang } from './languages.js';
import { registerLocomotion, hopRigForward, teleportRigTo } from './locomotion.js';

const SCENES = variantScenes.map((scene) => ({ ...scene }));
const DEFAULT_LANG = 'es';

let allPhrases = [];
let phrases = [];
let states = [];
let activeSceneId = 'aurora';
let activeLang = DEFAULT_LANG;
let skiesReady = false;

const ensureAssetsImg = (id) => {
  const assets = document.querySelector('a-assets');
  if (!assets) return null;
  let img = document.getElementById(id);
  if (!img) {
    img = document.createElement('img');
    img.id = id;
    img.crossOrigin = 'anonymous';
    assets.appendChild(img);
  }
  return img;
};

const bakeSkies = () => {
  SCENES.forEach((scene) => {
    const canvas = paintAuroraCanvas(scene.id, 1536, 768);
    if (!canvas) return;
    const img = ensureAssetsImg(`sky-${scene.id}`);
    if (img) {
      img.src = canvas.toDataURL('image/jpeg', 0.88);
    }
  });
  skiesReady = true;
};

const setScene = (sceneId) => {
  const scene = SCENES.find((s) => s.id === sceneId);
  if (!scene) return;
  activeSceneId = sceneId;

  const skySelect = document.getElementById('sky-select');
  if (skySelect) skySelect.value = sceneId;

  const sky = document.querySelector('#world-sky');
  if (!sky) return;

  const assetId = `sky-${sceneId}`;
  const img = document.getElementById(assetId);
  if (img && img.src) {
    // Force refresh so a-sky picks up the new map
    sky.removeAttribute('src');
    sky.setAttribute('src', `#${assetId}`);
  } else {
    sky.setAttribute('src', '#sky-fallback');
  }
};

/** One phrase ahead of the next — a quiet path, no overlapping cards. */
const layoutPositions = (count) => {
  const positions = [];
  for (let i = 0; i < count; i += 1) {
    const side = i % 2 === 0 ? -1 : 1;
    positions.push({
      x: side * 2.1,
      y: 1.65,
      z: -3.5 - i * 3.8,
      ry: side * 18,
    });
  }
  return positions;
};

const clearPhrases = () => {
  const root = document.querySelector('#phrase-field');
  if (root) root.innerHTML = '';
  states = [];
};

/** Canvas labels avoid broken MSDF glyph boxes and support many scripts. */
const paintPhraseLabel = (value) => {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const text = String(value || '');
  ctx.font = '600 92px "Avenir Next", "Segoe UI", system-ui, sans-serif';
  const metrics = ctx.measureText(text);
  const padX = 48;
  const padY = 36;
  const boxW = Math.min(canvas.width - 40, Math.max(220, metrics.width + padX * 2));
  const boxH = 140;
  const boxX = (canvas.width - boxW) / 2;
  const boxY = (canvas.height - boxH) / 2;

  // Soft halo behind glyphs for contrast, not a hard card
  ctx.fillStyle = 'rgba(2, 6, 23, 0.2)';
  ctx.beginPath();
  const r = 28;
  ctx.moveTo(boxX + r, boxY);
  ctx.arcTo(boxX + boxW, boxY, boxX + boxW, boxY + boxH, r);
  ctx.arcTo(boxX + boxW, boxY + boxH, boxX, boxY + boxH, r);
  ctx.arcTo(boxX, boxY + boxH, boxX, boxY, r);
  ctx.arcTo(boxX, boxY, boxX + boxW, boxY, r);
  ctx.closePath();
  ctx.fill();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 8;
  ctx.strokeStyle = 'rgba(2, 6, 23, 0.75)';
  ctx.strokeText(text, canvas.width / 2, canvas.height / 2);
  ctx.fillStyle = '#f8fafc';
  ctx.fillText(text, canvas.width / 2, canvas.height / 2);
  return canvas;
};

const applyLabelCanvas = (plane, canvas) => {
  // Data URLs are the reliable path for a-plane in A-Frame 1.2
  const url = canvas.toDataURL('image/png');
  plane.setAttribute('material', {
    shader: 'flat',
    src: url,
    transparent: true,
    opacity: 1,
    side: 'double',
    npot: true,
  });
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

    const label = document.createElement('a-plane');
    label.classList.add('clickable', 'foreign-text');
    label.dataset.main = phrase.main;
    label.dataset.sub = phrase.sub;
    label.setAttribute('width', 3.4);
    label.setAttribute('height', 0.85);
    label.setAttribute('material', 'shader: flat; transparent: true; opacity: 1; side: double');

    states[index] = 'main';
    applyLabelCanvas(label, paintPhraseLabel(phrase.main));

    label.addEventListener('click', () => {
      if (states[index] === 'main') {
        applyLabelCanvas(label, paintPhraseLabel(phrase.sub));
        states[index] = 'sub';
      } else {
        applyLabelCanvas(label, paintPhraseLabel(phrase.main));
        states[index] = 'main';
      }
    });

    entity.appendChild(label);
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
  if (rig) rig.setAttribute('position', '0 0 1.2');
};

const wireNav = () => {
  const rig = document.querySelector('#rig');
  const camera = document.querySelector('#player-camera');
  const stepBtn = document.querySelector('#step-control');
  const floor = document.querySelector('.teleport-floor');

  const doHop = (event) => {
    if (event) event.stopPropagation();
    hopRigForward(rig, camera, 3.4);
  };

  if (stepBtn) {
    stepBtn.addEventListener('click', doHop);
  }

  if (floor) {
    floor.addEventListener('click', (event) => {
      if (!event.detail || !event.detail.intersection) return;
      teleportRigTo(rig, camera, event.detail.intersection.point);
    });
  }

  window.addEventListener('keydown', (event) => {
    if (event.code === 'Space') {
      event.preventDefault();
      doHop();
    }
  });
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
    skySelect.addEventListener('change', () => {
      if (!skiesReady) bakeSkies();
      setScene(skySelect.value);
    });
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

const wireStepBillboard = () => {
  const rig = document.querySelector('#rig');
  const camera = document.querySelector('#player-camera');
  const billboard = document.querySelector('#step-billboard');
  if (!billboard) return;

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#4ade80';
  ctx.font = '600 72px "Avenir Next", "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('step', canvas.width / 2, canvas.height / 2);
  applyLabelCanvas(billboard, canvas);

  billboard.addEventListener('click', (event) => {
    event.stopPropagation();
    hopRigForward(rig, camera, 3.4);
  });
};

// Register before the scene finishes parsing entities that use it
registerLocomotion();

document.addEventListener('DOMContentLoaded', () => {
  buildHud();
  fetchPhrases();

  whenSceneReady(() => {
    bakeSkies();
    setScene(activeSceneId);
    wireNav();
    wireStepBillboard();
  });
});
