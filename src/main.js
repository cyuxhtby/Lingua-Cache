import { db, collection, getDocs } from './firebase.js';
import { variantScenes, paintAuroraCanvas } from './skies.js';

const SCENES = variantScenes.map((scene) => ({ ...scene }));

let phrases = [];
let states = [];
let activeSceneId = 'aurora';
const skyCanvases = {};

const getSkyMesh = () => {
  const sky = document.querySelector('#world-sky');
  if (!sky) return null;
  return sky.getObject3D('mesh') || null;
};

/** Apply a canvas directly — more reliable than data-URL src swaps on a-sky. */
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

  // Leave solid-color mode so the map shows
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
  const applied = applySkyCanvas(canvas);
  if (!applied) {
    // Mesh may not exist yet — retry when a-sky is ready
    const sky = document.querySelector('#world-sky');
    if (sky) {
      sky.addEventListener(
        'object3dset',
        () => {
          applySkyCanvas(ensureSkyCanvas(sceneId));
        },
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

const updateText = () => {
  const clickableBoxes = document.querySelectorAll('.clickable');
  if (clickableBoxes.length === 0) {
    return;
  }
  clickableBoxes.forEach((box, index) => {
    const text = box.querySelector('.foreign-text');
    if (phrases[index]) {
      text.setAttribute('value', phrases[index].main);
      states[index] = 'main';

      box.addEventListener('click', () => {
        if (states[index] === 'main') {
          text.setAttribute('value', phrases[index].sub);
          states[index] = 'sub';
        } else {
          text.setAttribute('value', phrases[index].main);
          states[index] = 'main';
        }
      });
    }
  });
};

const fetchPhrases = async () => {
  try {
    const querySnapshot = await getDocs(collection(db, 'phrases'));
    phrases = querySnapshot.docs.map((doc) => doc.data());
    console.log('Fetched phrases:', phrases);
    updateText();
  } catch (error) {
    console.error('Error fetching phrases:', error);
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
  buildScenePicker();
  fetchPhrases();

  whenSceneReady(() => {
    // Bake + show default immediately; others bake on first click
    setScene(activeSceneId);
  });
});
