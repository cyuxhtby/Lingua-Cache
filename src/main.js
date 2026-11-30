import { db, collection, getDocs } from './firebase.js';

const SCENES = [
  { id: 'plaza', label: 'Plaza', src: '#sky-plaza' },
  { id: 'park', label: 'Park', src: '#sky-park' },
  { id: 'city', label: 'City', src: '#sky-city' },
  { id: 'room', label: 'Room', src: '#sky-room' },
  { id: 'classic', label: 'Classic', src: '#sky-classic' },
];

let phrases = [];
let states = [];
let activeSceneId = 'plaza';

const setScene = (sceneId) => {
  const scene = SCENES.find((s) => s.id === sceneId);
  if (!scene) return;

  const sky = document.querySelector('#world-sky');
  if (sky) {
    sky.setAttribute('src', scene.src);
  }

  activeSceneId = sceneId;
  document.querySelectorAll('.scene-btn').forEach((btn) => {
    const selected = btn.dataset.sceneId === sceneId;
    btn.setAttribute('color', selected ? '#4ade80' : '#1e293b');
    btn.setAttribute('opacity', selected ? 0.95 : 0.75);
  });
};

const buildScenePicker = () => {
  const picker = document.querySelector('#scene-picker');
  if (!picker) return;

  const radius = 1.35;
  const count = SCENES.length;

  SCENES.forEach((scene, index) => {
    // Arc in front of the user (facing -Z) so looking down-forward finds the discs
    const t = count === 1 ? 0.5 : index / (count - 1);
    const angle = -Math.PI / 2 + t * Math.PI; // left → front → right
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
    btn.setAttribute('rotation', '0 0 0');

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

document.addEventListener('DOMContentLoaded', () => {
  buildScenePicker();
  setScene(activeSceneId);
  fetchPhrases();
});
