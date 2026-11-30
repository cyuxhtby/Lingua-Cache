import { db, collection, getDocs } from './firebase.js';
import { variantScenes, paintAuroraCanvas, getSceneMeta } from './skies.js';
import { LANGUAGES, STARTER_PHRASES, normalizeLang } from './languages.js';
import { registerLocomotion, teleportRigTo, glideRigToward } from './locomotion.js';

const SCENES = variantScenes.map((scene) => ({ ...scene }));
const DEFAULT_LANG = 'es';

let allPhrases = [];
let phrases = [];
let states = [];
let phraseAnchors = [];
let focusIndex = 0;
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
      img.src = canvas.toDataURL('image/jpeg', 0.9);
    }
  });
  skiesReady = true;
};

const clearDressing = () => {
  const root = document.querySelector('#world-dressing');
  if (root) root.innerHTML = '';
};

const addDressingEntity = (root, tag, attrs) => {
  const el = document.createElement(tag);
  Object.entries(attrs).forEach(([key, value]) => {
    el.setAttribute(key, value);
  });
  root.appendChild(el);
  return el;
};

/** Lightweight 3D set dressing so each scene has its own presence. */
const buildDressing = (sceneId) => {
  clearDressing();
  const root = document.querySelector('#world-dressing');
  const meta = getSceneMeta(sceneId);
  if (!root || !meta) return;

  const accent = meta.light || '#4ade80';
  const key = document.querySelector('#key-light');
  if (key) {
    key.setAttribute('light', `type: point; color: ${accent}; intensity: 0.5; distance: 30`);
  }

  const sceneEl = document.querySelector('a-scene');
  if (sceneEl) {
    sceneEl.setAttribute('fog', `type: exponential; color: ${meta.fog}; density: 0.012`);
    sceneEl.setAttribute('background', `color: ${meta.fog}`);
  }

  const glow = document.querySelector('#ground-glow');
  if (glow) {
    glow.setAttribute('material', `shader: flat; color: ${accent}; opacity: 0.045; transparent: true`);
    glow.setAttribute('radius', '4.5');
  }

  if (meta.dressing === 'rings') {
    for (let i = 0; i < 4; i += 1) {
      const z = -4 - i * 5.5;
      const side = i % 2 === 0 ? -1 : 1;
      addDressingEntity(root, 'a-torus', {
        position: `${side * 5.5} ${1.2 + (i % 3) * 0.4} ${z}`,
        radius: 0.9 + i * 0.15,
        'radius-tubular': 0.02,
        rotation: `${20 + i * 10} ${30 * i} ${i * 15}`,
        material: `shader: flat; color: ${accent}; opacity: 0.35; transparent: true; fog: false`,
      });
    }
  } else if (meta.dressing === 'orbs') {
    for (let i = 0; i < 10; i += 1) {
      const ang = (i / 10) * Math.PI * 2;
      addDressingEntity(root, 'a-sphere', {
        position: `${Math.cos(ang) * 7} ${1.4 + (i % 4) * 0.55} ${-6 + Math.sin(ang) * 6}`,
        radius: 0.12 + (i % 3) * 0.05,
        material: `shader: flat; color: ${accent}; opacity: 0.45; transparent: true; fog: false`,
      });
    }
  } else if (meta.dressing === 'embers') {
    for (let i = 0; i < 14; i += 1) {
      addDressingEntity(root, 'a-sphere', {
        position: `${(i % 7) * 1.6 - 4.8} ${0.3 + (i % 5) * 0.35} ${-3 - Math.floor(i / 7) * 8}`,
        radius: 0.05 + (i % 3) * 0.03,
        material: `shader: flat; color: ${accent}; opacity: 0.55; transparent: true; fog: false`,
      });
    }
  } else if (meta.dressing === 'shards') {
    for (let i = 0; i < 6; i += 1) {
      const side = i % 2 === 0 ? -1 : 1;
      addDressingEntity(root, 'a-cone', {
        position: `${side * (3.8 + (i % 3))} ${0.01} ${-5 - i * 3.2}`,
        'radius-bottom': 0.35,
        'radius-top': 0.02,
        height: 1.8 + (i % 3) * 0.4,
        rotation: `0 ${i * 25} ${side * 8}`,
        material: `shader: flat; color: ${accent}; opacity: 0.28; transparent: true; fog: false`,
      });
    }
  } else {
    for (let i = 0; i < 16; i += 1) {
      addDressingEntity(root, 'a-sphere', {
        position: `${((i * 47) % 17) - 8} ${1.2 + (i % 5) * 0.7} ${-2 - ((i * 13) % 28)}`,
        radius: 0.03,
        material: `shader: flat; color: #e2e8f0; opacity: 0.7; transparent: true; fog: false`,
      });
    }
  }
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
    sky.removeAttribute('src');
    sky.setAttribute('src', `#${assetId}`);
  } else {
    sky.setAttribute('src', '#sky-fallback');
  }
  sky.setAttribute('material', 'fog: false; shader: flat');

  buildDressing(sceneId);
};

/** Gentle arc of phrases — readable spacing, not a cluttered alley. */
const layoutPositions = (count) => {
  const positions = [];
  for (let i = 0; i < count; i += 1) {
    const side = i % 2 === 0 ? -1 : 1;
    const t = i / Math.max(1, count - 1);
    positions.push({
      x: side * (1.6 + t * 0.4),
      y: 1.55,
      z: -3.2 - i * 3.6,
    });
  }
  return positions;
};

const clearPhrases = () => {
  const root = document.querySelector('#phrase-field');
  if (root) root.innerHTML = '';
  states = [];
  phraseAnchors = [];
};

const paintPhraseLabel = (value, focused = false) => {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 280;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const text = String(value || '');
  let fontSize = 88;
  ctx.font = `600 ${fontSize}px "Avenir Next", "Segoe UI", system-ui, sans-serif`;
  let metrics = ctx.measureText(text);
  const maxTextW = canvas.width - 160;
  while (metrics.width > maxTextW && fontSize > 42) {
    fontSize -= 4;
    ctx.font = `600 ${fontSize}px "Avenir Next", "Segoe UI", system-ui, sans-serif`;
    metrics = ctx.measureText(text);
  }
  const padX = 56;
  const boxW = Math.min(canvas.width - 48, Math.max(240, metrics.width + padX * 2));
  const boxH = Math.max(132, fontSize + 60);
  const boxX = (canvas.width - boxW) / 2;
  const boxY = (canvas.height - boxH) / 2;
  const r = 32;

  ctx.fillStyle = focused ? 'rgba(2, 8, 20, 0.82)' : 'rgba(2, 8, 20, 0.72)';
  ctx.beginPath();
  ctx.moveTo(boxX + r, boxY);
  ctx.arcTo(boxX + boxW, boxY, boxX + boxW, boxY + boxH, r);
  ctx.arcTo(boxX + boxW, boxY + boxH, boxX, boxY + boxH, r);
  ctx.arcTo(boxX, boxY + boxH, boxX, boxY, r);
  ctx.arcTo(boxX, boxY, boxX + boxW, boxY, r);
  ctx.closePath();
  ctx.fill();

  if (focused) {
    ctx.strokeStyle = 'rgba(74, 222, 128, 0.55)';
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(2, 6, 23, 0.9)';
  ctx.strokeText(text, canvas.width / 2, canvas.height / 2 + 2);
  ctx.fillStyle = '#f8fafc';
  ctx.fillText(text, canvas.width / 2, canvas.height / 2 + 2);
  return canvas;
};

const applyLabelCanvas = (plane, canvas) => {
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

const refreshFocusStyles = () => {
  phraseAnchors.forEach((anchor, index) => {
    if (!anchor || !anchor.label) return;
    const phrase = phrases[index];
    if (!phrase) return;
    const showing = states[index] === 'sub' ? phrase.sub : phrase.main;
    applyLabelCanvas(anchor.label, paintPhraseLabel(showing, index === focusIndex));
    const scale = index === focusIndex ? 1.08 : 1;
    anchor.entity.setAttribute('scale', `${scale} ${scale} ${scale}`);
  });
};

const spawnPhrases = () => {
  clearPhrases();
  const root = document.querySelector('#phrase-field');
  if (!root || phrases.length === 0) return;

  const positions = layoutPositions(phrases.length);
  focusIndex = 0;

  phrases.forEach((phrase, index) => {
    const pos = positions[index];
    const entity = document.createElement('a-entity');
    entity.setAttribute('position', `${pos.x} ${pos.y} ${pos.z}`);
    entity.setAttribute('billboard', 'yawOnly: true');

    const label = document.createElement('a-plane');
    label.classList.add('clickable', 'foreign-text');
    label.dataset.index = String(index);
    label.setAttribute('width', 3.2);
    label.setAttribute('height', 0.88);
    label.setAttribute('material', 'shader: flat; transparent: true; opacity: 1; side: double');

    states[index] = 'main';
    applyLabelCanvas(label, paintPhraseLabel(phrase.main, index === 0));

    label.addEventListener('click', (event) => {
      if (event) event.stopPropagation();
      focusIndex = index;
      states[index] = states[index] === 'main' ? 'sub' : 'main';
      refreshFocusStyles();
    });

    entity.appendChild(label);
    root.appendChild(entity);
    phraseAnchors[index] = { entity, label, position: pos };
  });
};

const phrasesForLang = (langId) => {
  const fromDb = allPhrases.filter((p) => normalizeLang(p.lang) === langId);
  if (fromDb.length > 0) return fromDb;
  return (STARTER_PHRASES[langId] || []).map((p) => ({ ...p, lang: langId }));
};

const resetRigHome = () => {
  const rig = document.querySelector('#rig');
  if (rig) rig.setAttribute('position', '0 0 1.2');
  const glow = document.querySelector('#ground-glow');
  if (glow) glow.setAttribute('position', '0 0.02 1.2');
};

const setLanguage = (langId) => {
  activeLang = langId;
  phrases = phrasesForLang(langId);
  spawnPhrases();

  const langSelect = document.getElementById('lang-select');
  if (langSelect) langSelect.value = langId;
  resetRigHome();
};

const goToPhrase = async (index) => {
  if (!phrases.length) return;
  focusIndex = ((index % phrases.length) + phrases.length) % phrases.length;
  refreshFocusStyles();

  const anchor = phraseAnchors[focusIndex];
  const rig = document.querySelector('#rig');
  const camera = document.querySelector('#player-camera');
  if (!anchor || !rig) return;

  await glideRigToward(
    rig,
    camera,
    { x: anchor.position.x, y: 0, z: anchor.position.z },
    { duration: 780, standoff: 2.6 }
  );

  const glow = document.querySelector('#ground-glow');
  if (glow && rig.object3D) {
    const p = rig.object3D.position;
    glow.setAttribute('position', `${p.x} 0.02 ${p.z}`);
  }
};

const wireNav = () => {
  const rig = document.querySelector('#rig');
  const camera = document.querySelector('#player-camera');
  const nextBtn = document.querySelector('#next-control');
  const floor = document.querySelector('.teleport-floor');

  if (nextBtn) {
    nextBtn.addEventListener('click', (event) => {
      event.stopPropagation();
      goToPhrase(focusIndex + 1);
    });
  }

  if (floor) {
    floor.addEventListener('click', (event) => {
      if (!event.detail || !event.detail.intersection) return;
      teleportRigTo(rig, camera, event.detail.intersection.point);
      const pt = event.detail.intersection.point;
      const glow = document.querySelector('#ground-glow');
      if (glow) glow.setAttribute('position', `${pt.x} 0.02 ${pt.z}`);
    });
  }

  window.addEventListener('keydown', (event) => {
    if (event.code === 'Space') {
      event.preventDefault();
      goToPhrase(focusIndex + 1);
    }
  });

  // Keep the soft disc near the player while walking
  const glow = document.querySelector('#ground-glow');
  if (glow && rig) {
    const tickGlow = () => {
      if (rig.object3D) {
        const p = rig.object3D.position;
        glow.object3D.position.set(p.x, 0.02, p.z);
      }
      requestAnimationFrame(tickGlow);
    };
    requestAnimationFrame(tickGlow);
  }
};

const wireHintChrome = () => {
  const hint = document.getElementById('hint');
  const help = document.getElementById('help-toggle');
  if (!hint || !help) return;

  const hide = () => {
    hint.classList.add('is-hidden');
    help.classList.add('is-visible');
  };
  const show = () => {
    hint.classList.remove('is-hidden');
    help.classList.remove('is-visible');
    window.setTimeout(hide, 5000);
  };

  window.setTimeout(hide, 5500);
  help.addEventListener('click', show);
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

registerLocomotion();

document.addEventListener('DOMContentLoaded', () => {
  buildHud();
  wireHintChrome();
  fetchPhrases();

  whenSceneReady(() => {
    bakeSkies();
    setScene(activeSceneId);
    wireNav();
  });
});
