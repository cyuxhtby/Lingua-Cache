import { db, collection, getDocs } from './firebase.js';
import { variantScenes, paintAuroraCanvas, getSceneMeta } from './skies.js';
import {
  STARTER_PHRASES,
  CONJUGATIONS_BY_LANG,
  SENTENCES_BY_LANG,
  normalizeLang,
} from './languages.js';
import { loadPrefs, savePrefs } from './storage.js';
import { createStudyApp } from './study.js';
import { speakText } from './tts.js';

const SCENES = variantScenes.map((scene) => ({ ...scene }));

let prefs = loadPrefs();
let allPhrases = [];
let worldDeck = [];
let worldIndex = 0;
let activeSceneIndex = 0;
let activeLang = normalizeLang(prefs.lang, 'es');
const bakedSkies = new Set();
let sceneWired = false;
let activePulse = null;
let studyApp = null;
let transitioning = false;

const shuffle = (arr) => {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
};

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

const ensureSkyBaked = (sceneId) => {
  if (bakedSkies.has(sceneId)) return;
  const canvas = paintAuroraCanvas(sceneId, 1280, 640);
  if (!canvas) return;
  const img = ensureAssetsImg(`sky-${sceneId}`);
  if (img) {
    img.src = canvas.toDataURL('image/jpeg', 0.9);
    bakedSkies.add(sceneId);
  }
};

const addEntity = (parent, tag, attrs) => {
  const el = document.createElement(tag);
  Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v));
  parent.appendChild(el);
  return el;
};

const phrasesForLang = (langId) => {
  const starter = (STARTER_PHRASES[langId] || []).map((p) => ({ ...p, lang: langId }));
  const fromDb = allPhrases.filter((p) => normalizeLang(p.lang) === langId);
  const seen = new Set(starter.map((p) => String(p.main || '').trim().toLowerCase()));
  const merged = [...starter];
  fromDb.forEach((item) => {
    const key = String(item.main || '').trim().toLowerCase();
    if (!key || seen.has(key)) return;
    seen.add(key);
    merged.push({ ...item, category: item.category || 'Custom' });
  });
  return merged;
};

const EXAMPLE_SENTENCES = {
  es: {
    hola: ['Hola, ¿cómo estás hoy?', 'Hello, how are you today?'],
    'buenos días': ['Buenos días, quiero un café.', 'Good morning, I want a coffee.'],
    'buenas tardes': ['Buenas tardes, ¿dónde está el baño?', 'Good afternoon, where is the bathroom?'],
    'muchas gracias': ['Muchas gracias por tu ayuda.', 'Thank you very much for your help.'],
    'por favor': ['La cuenta, por favor.', 'The check, please.'],
    'perdón / disculpa': ['Disculpa, no entiendo.', 'Excuse me, I do not understand.'],
    '¿cómo estás?': ['Hola, ¿cómo estás?', 'Hello, how are you?'],
    'muy bien, gracias': ['Estoy muy bien, gracias.', 'I am very well, thank you.'],
    'no entiendo': ['Perdón, no entiendo bien.', 'Sorry, I do not understand well.'],
    'más despacio, por favor': ['Habla más despacio, por favor.', 'Speak slower, please.'],
    ser: ['Soy de México.', 'I am from Mexico.'],
    estar: ['Estoy en casa ahora.', 'I am at home now.'],
    tener: ['Tengo tiempo hoy.', 'I have time today.'],
    querer: ['Quiero aprender español.', 'I want to learn Spanish.'],
    ir: ['Voy a la casa ahora.', 'I am going home now.'],
    hacer: ['¿Qué haces hoy?', 'What are you doing today?'],
    poder: ['¿Puedes hablar más despacio?', 'Can you speak slower?'],
    hablar: ['Hablo un poco de español.', 'I speak a little Spanish.'],
    comer: ['Vamos a comer juntos.', 'Let us eat together.'],
    vivir: ['Vivimos en una casa grande.', 'We live in a big house.'],
    'el agua': ['Quiero un vaso de agua.', 'I want a glass of water.'],
    'un café': ['Quiero un café, por favor.', 'I want a coffee, please.'],
    'la comida': ['La comida está muy buena.', 'The food is very good.'],
    'la casa': ['Mi casa está cerca.', 'My house is nearby.'],
    'la calle': ['La calle está tranquila hoy.', 'The street is quiet today.'],
    hoy: ['Hoy tengo mucho trabajo.', 'Today I have a lot of work.'],
    mañana: ['Hablamos mañana por la mañana.', 'We will talk tomorrow morning.'],
    ahora: ['Ahora estoy listo.', 'Now I am ready.'],
    porque: ['Estudio porque me gusta.', 'I study because I like it.'],
    pero: ['Es difícil, pero importante.', 'It is difficult, but important.'],
    también: ['Yo también quiero ir.', 'I also want to go.'],
    suave: ['El viento está muy suave hoy.', 'The wind is very gentle today.'],
    bailar: ['Me gusta bailar por la noche.', 'I like to dance at night.'],
    'el pájaro': ['El pájaro vuela en el cielo.', 'The bird flies in the sky.'],
    'la nube': ['Hay una nube blanca en el cielo.', 'There is a white cloud in the sky.'],
    'el cielo': ['El cielo está muy claro hoy.', 'The sky is very clear today.'],
  },
  tr: {
    merhaba: ['Merhaba, nasılsın?', 'Hello, how are you?'],
    günaydın: ['Günaydın, bir kahve lütfen.', 'Good morning, a coffee please.'],
    'iyi akşamlar': ['İyi akşamlar, görüşürüz.', 'Good evening, see you.'],
    teşekkürler: ['Çok teşekkürler!', 'Thank you very much!'],
    lütfen: ['Bir çay, lütfen.', 'A tea, please.'],
    evet: ['Evet, şimdi hazırım.', 'Yes, I am ready now.'],
    hayır: ['Hayır, bugün zamanım yok.', 'No, I do not have time today.'],
    'nasılsın?': ['Merhaba, bugün nasılsın?', 'Hello, how are you today?'],
    'iyiyim, teşekkürler': ['Çok iyiyim, teşekkürler.', 'I am very well, thanks.'],
    anlamıyorum: ['Üzgünüm, anlamıyorum.', 'Sorry, I do not understand.'],
    gelmek: ['Yarın eve geliyorum.', 'I am coming home tomorrow.'],
    gitmek: ['Şimdi eve gidiyoruz.', 'We are going home now.'],
    yapmak: ['Bugün ne yapıyorsun?', 'What are you doing today?'],
    istemek: ['Bir kahve istiyorum.', 'I want a coffee.'],
    sevmek: ['Türkçeyi çok seviyorum.', 'I really like Turkish.'],
    bilmek: ['Bunu çok iyi biliyorum.', 'I know this very well.'],
    içmek: ['Her sabah çay içiyorum.', 'I drink tea every morning.'],
    yemek: ['Yemek çok güzel.', 'The food is very good.'],
    konuşmak: ['Biraz Türkçe konuşuyorum.', 'I speak a little Turkish.'],
    okumak: ['Her gün kitap okuyorum.', 'I read a book every day.'],
    su: ['Biraz su istiyorum.', 'I want some water.'],
    'bir kahve': ['Bir kahve istiyorum, lütfen.', 'I want a coffee, please.'],
    çay: ['Çay çok sıcak.', 'The tea is very hot.'],
    ev: ['Ev çok yakın.', 'The house is very close.'],
    evde: ['O şimdi evde.', 'She is at home now.'],
    var: ['Evde su var.', 'There is water at home.'],
    yok: ['Bugün zamanım yok.', 'I do not have time today.'],
    bugün: ['Bugün hava çok güzel.', 'Today the weather is very nice.'],
    yarın: ['Yarın tekrar konuşuyoruz.', 'Tomorrow we talk again.'],
    şimdi: ['Şimdi gidiyorum.', 'I am going now.'],
    ama: ['Zor ama çok güzel.', 'Difficult, but very nice.'],
    çünkü: ['Çalışıyorum çünkü öğrenmek istiyorum.', 'I study because I want to learn.'],
    yumuşak: ['Bu ses çok yumuşak.', 'This voice is very soft.'],
    'dans etmek': ['Müzikle dans etmek istiyorum.', 'I want to dance to music.'],
    kuş: ['Gökyüzünde bir kuş var.', 'There is a bird in the sky.'],
    bulut: ['Bugün gökyüzünde bulut yok.', 'There are no clouds in the sky today.'],
    gökyüzü: ['Gökyüzü bugün çok mavi.', 'The sky is very blue today.'],
  },
};

/** Find a natural example sentence using this phrase, plus conjugation if available. */
const getSentenceContext = (phrase, langId) => {
  const key = String(phrase.main || '').trim().toLowerCase();

  const curated = EXAMPLE_SENTENCES[langId]?.[key];
  if (curated) {
    return {
      title: 'In a sentence',
      lines: [curated[0], curated[1]],
      speak: curated[0],
    };
  }

  // Search curated sentence bank by token or conjugated form
  const sentences = SENTENCES_BY_LANG[langId] || [];
  const cleanTokens = key.replace(/[¿?¡!.,]/g, '').split(' ').filter((w) => w.length >= 2);
  const conj = (CONJUGATIONS_BY_LANG[langId] || []).find((v) => v.infinitive.toLowerCase() === key);
  const searchTerms = new Set([
    ...cleanTokens,
    ...(conj ? conj.forms.map((f) => f.form.toLowerCase()) : []),
  ]);

  const match = sentences.find((s) =>
    s.tokens.some((t) => searchTerms.has(t.toLowerCase().replace(/[¿?¡!.,]/g, '')))
  );
  if (match) {
    const joined = match.tokens.join(' ');
    return {
      title: 'In a sentence',
      lines: [joined, match.english],
      speak: joined,
    };
  }

  if (conj) {
    return {
      title: conj.group,
      lines: conj.forms.slice(0, 4).map((f) => `${f.pronoun.split(' ')[0]}  ${f.form}`),
      speak: conj.forms[0]?.form || phrase.main,
    };
  }

  if (phrase.note) {
    return {
      title: phrase.category || 'Note',
      lines: [phrase.note],
      speak: phrase.main,
    };
  }

  return {
    title: phrase.category || 'Usage',
    lines: [phrase.main, phrase.pos ? `${phrase.pos} (${phrase.sub})` : phrase.sub],
    speak: phrase.main,
  };
};

const paintCardCanvas = (lines, { accent = '#4ade80', title = '', highlight = false } = {}) => {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const pad = 28;
  const w = canvas.width - pad * 2;
  const h = canvas.height - pad * 2;
  const r = 44;

  ctx.fillStyle = highlight ? 'rgba(5, 14, 26, 0.9)' : 'rgba(8, 12, 22, 0.86)';
  ctx.beginPath();
  ctx.moveTo(pad + r, pad);
  ctx.arcTo(pad + w, pad, pad + w, pad + h, r);
  ctx.arcTo(pad + w, pad + h, pad, pad + h, r);
  ctx.arcTo(pad, pad + h, pad, pad, r);
  ctx.arcTo(pad, pad, pad + w, pad, r);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = highlight ? accent : 'rgba(148, 163, 184, 0.35)';
  ctx.lineWidth = highlight ? 5 : 3;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const textLines = Array.isArray(lines) ? lines : [String(lines || '')];
  const maxW = w - 120;

  if (title) {
    ctx.font = '600 32px "Avenir Next", "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = accent;
    ctx.fillText(title.toUpperCase(), canvas.width / 2, pad + 64);
  }

  if (textLines.length === 1) {
    const label = textLines[0];
    let fontSize = title ? 56 : 86;
    ctx.font = `600 ${fontSize}px "Avenir Next", "Segoe UI", system-ui, sans-serif`;
    while (ctx.measureText(label).width > maxW && fontSize > 34) {
      fontSize -= 4;
      ctx.font = `600 ${fontSize}px "Avenir Next", "Segoe UI", system-ui, sans-serif`;
    }
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(label, canvas.width / 2, canvas.height / 2 + (title ? 20 : 0));
  } else {
    const startY = title ? pad + 148 : pad + 120;
    const stepY = Math.min(78, (h - (title ? 190 : 150)) / Math.max(1, textLines.length - 1));
    textLines.forEach((line, i) => {
      let fontSize = i === 0 ? 50 : 42;
      ctx.font = `600 ${fontSize}px "Avenir Next", "Segoe UI", system-ui, sans-serif`;
      while (ctx.measureText(line).width > maxW && fontSize > 28) {
        fontSize -= 3;
        ctx.font = `600 ${fontSize}px "Avenir Next", "Segoe UI", system-ui, sans-serif`;
      }
      ctx.fillStyle = i === 0 ? '#f8fafc' : '#cbd5e1';
      ctx.fillText(line, canvas.width / 2, startY + i * stepY);
    });
  }

  return canvas.toDataURL('image/png');
};

const applyPlaneTex = (plane, dataUrl) => {
  plane.setAttribute('material', {
    shader: 'flat',
    src: dataUrl,
    transparent: true,
    opacity: 1,
    side: 'front',
    npot: true,
  });
};

/** Ambient world atmosphere tailored to each sky preset. */
const buildWorldAtmosphere = (sceneId) => {
  const root = document.querySelector('#world-dressing');
  const meta = getSceneMeta(sceneId);
  if (!root || !meta) return;
  root.innerHTML = '';

  const accent = meta.light || '#4ade80';
  document.body.style.setProperty('--accent', accent);

  const key = document.querySelector('#key-light');
  if (key) {
    key.setAttribute('light', `type: point; color: ${accent}; intensity: 0.6; distance: 30`);
  }

  const sceneEl = document.querySelector('a-scene');
  if (sceneEl) {
    sceneEl.setAttribute('fog', `type: exponential; color: ${meta.fog}; density: 0.014`);
    sceneEl.setAttribute('background', `color: ${meta.fog}`);
  }

  // Soft 360 floating light motes surrounding this pocket world
  for (let i = 0; i < 36; i += 1) {
    const ang = (i / 36) * Math.PI * 2;
    const dist = 4.6 + (i % 5) * 1.4;
    const y = 0.5 + (i % 6) * 0.72;
    const x = Math.cos(ang) * dist;
    const z = Math.sin(ang) * dist;
    addEntity(root, 'a-sphere', {
      position: `${x.toFixed(2)} ${y.toFixed(2)} ${z.toFixed(2)}`,
      radius: 0.025 + (i % 3) * 0.014,
      material: `shader: flat; color: ${i % 2 === 0 ? accent : '#f8fafc'}; opacity: 0.55; transparent: true; fog: false`,
      animation: `property: position; from: ${x.toFixed(2)} ${y.toFixed(2)} ${z.toFixed(2)}; to: ${x.toFixed(2)} ${(y + 0.55).toFixed(2)} ${z.toFixed(2)}; dir: alternate; loop: true; dur: ${3000 + (i % 5) * 650}; easing: easeInOutSine`,
    });
  }
};

/** Concrete visual memory cues for tangible words (abstract words stay uncluttered). */
const VISUAL_CUES = {
  // Spanish
  'un café': '☕',
  'el agua': '💧',
  'la comida': '🍽️',
  'la casa': '🏠',
  'la calle': '🛣️',
  'el baño': '🚻',
  'mañana': '🌅',
  'buenos días': '🌅',
  'la noche': '🌙',
  'la familia': '👨‍👩‍👧',
  'el dinero': '💰',
  'leer': '📖',
  'escribir': '✍️',
  'dormir': '😴',
  'comer': '🍽️',
  'beber': '🥤',
  'hablar': '💬',
  'bailar': '💃',
  'el pájaro': '🐦',
  'la nube': '☁️',
  'el cielo': '🌌',
  // Turkish
  'bir kahve': '☕',
  'su': '💧',
  'çay': '🍵',
  'ev': '🏠',
  'evde': '🏠',
  'sabah': '🌅',
  'günaydın': '🌅',
  'gece': '🌙',
  'iyi akşamlar': '🌆',
  'aile': '👨‍👩‍👧',
  'para': '💰',
  'okumak': '📖',
  'yazmak': '✍️',
  'uyumak': '😴',
  'yemek': '🍽️',
  'içmek': '🥤',
  'konuşmak': '💬',
  'dans etmek': '💃',
  'kuş': '🐦',
  'bulut': '☁️',
  'gökyüzü': '🌌',
};

const paintVisualCanvas = (symbol, accent = '#4ade80') => {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 512, 512);

  const pad = 28;
  const w = 512 - pad * 2;
  const r = 44;

  ctx.fillStyle = 'rgba(8, 12, 22, 0.84)';
  ctx.beginPath();
  ctx.moveTo(pad + r, pad);
  ctx.arcTo(pad + w, pad, pad + w, pad + w, r);
  ctx.arcTo(pad + w, pad + w, pad, pad + w, r);
  ctx.arcTo(pad, pad + w, pad, pad, r);
  ctx.arcTo(pad, pad, pad + w, pad, r);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = accent;
  ctx.lineWidth = 3.5;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '180px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
  ctx.fillText(symbol, 256, 266);
  return canvas.toDataURL('image/png');
};

const triggerPulse = () => {
  if (!activePulse) return;
  const meta = getSceneMeta(SCENES[activeSceneIndex]?.id || 'aurora');
  const accent = meta?.light || '#4ade80';
  activePulse.setAttribute('material', `shader: flat; color: ${accent}; opacity: 0.78; transparent: true`);
  activePulse.removeAttribute('animation__scale');
  activePulse.removeAttribute('animation__fade');
  activePulse.setAttribute('scale', '1 1 1');
  activePulse.setAttribute(
    'animation__scale',
    'property: scale; from: 1 1 1; to: 1.75 1.75 1.75; dur: 650; easing: easeOutQuad'
  );
  activePulse.setAttribute(
    'animation__fade',
    'property: material.opacity; from: 0.78; to: 0; dur: 650; easing: easeOutQuad'
  );
};

const applySky = (sceneId) => {
  ensureSkyBaked(sceneId);
  const sky = document.querySelector('#world-sky');
  if (sky) {
    const assetId = `sky-${sceneId}`;
    const img = document.getElementById(assetId);
    if (img && img.src) {
      sky.removeAttribute('src');
      sky.setAttribute('src', `#${assetId}`);
    } else {
      sky.setAttribute('src', '#sky-fallback');
    }
    sky.setAttribute('material', 'fog: false; shader: flat');
  }
  buildWorldAtmosphere(sceneId);
};

const getCameraYawDeg = () => {
  const camera = document.querySelector('#player-camera');
  if (!camera || !camera.object3D || !window.AFRAME?.THREE) return 0;
  const THREE = window.AFRAME.THREE;
  const quat = new THREE.Quaternion();
  camera.object3D.getWorldQuaternion(quat);
  const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(quat);
  dir.y = 0;
  if (dir.lengthSq() < 0.0001) return 0;
  dir.normalize();
  return (Math.atan2(-dir.x, -dir.z) * 180) / Math.PI;
};

/** Populate the full 360-degree pocket world centered on where the viewer is facing. */
const renderWorld = () => {
  const root = document.querySelector('#phrase-field');
  if (!root) return;
  root.innerHTML = '';
  activePulse = null;

  if (!worldDeck.length) {
    worldDeck = shuffle(phrasesForLang(activeLang));
    worldIndex = 0;
  }
  if (!worldDeck.length) return;

  const yawDeg = getCameraYawDeg();
  root.setAttribute('rotation', `0 ${yawDeg.toFixed(2)} 0`);

  const safeIdx = ((worldIndex % worldDeck.length) + worldDeck.length) % worldDeck.length;
  worldIndex = safeIdx;
  const phrase = worldDeck[safeIdx];
  const scene = SCENES[activeSceneIndex] || SCENES[0];
  const meta = getSceneMeta(scene.id);
  const accent = meta?.light || '#4ade80';

  applySky(scene.id);

  // 120-degree equilateral triangle around the viewer (radius 3.2m):
  // 0 deg (Front): English prompt (productive recall: L1 -> L2 builds stronger memory)
  const frontAnchor = addEntity(root, 'a-entity', {
    position: '0 1.62 -3.2',
    rotation: '0 0 0',
    animation__float: 'property: position; from: 0 1.56 -3.2; to: 0 1.68 -3.2; dir: alternate; loop: true; dur: 3000; easing: easeInOutSine',
  });
  const frontPlane = addEntity(frontAnchor, 'a-plane', {
    class: 'clickable',
    width: '2.3',
    height: '1.15',
  });
  applyPlaneTex(frontPlane, paintCardCanvas([phrase.sub], { accent, highlight: false }));
  frontPlane.addEventListener('click', (e) => {
    if (e) e.stopPropagation();
    speakText(phrase.main, activeLang);
    triggerPulse();
  });

  // +120 deg (Back-Right): Target foreign phrase + audio pulse (tap to listen)
  const targetAnchor = addEntity(root, 'a-entity', {
    position: '2.771 1.62 1.6',
    rotation: '0 -120 0',
    animation__float: 'property: position; from: 2.771 1.56 1.6; to: 2.771 1.68 1.6; dir: alternate; loop: true; dur: 3250; easing: easeInOutSine',
  });

  activePulse = addEntity(targetAnchor, 'a-ring', {
    position: '0 0 -0.04',
    'radius-inner': 0.94,
    'radius-outer': 0.98,
    'segments-theta': 48,
    material: `shader: flat; color: ${accent}; opacity: 0; transparent: true`,
  });

  const targetPlane = addEntity(targetAnchor, 'a-plane', {
    class: 'clickable',
    width: '2.3',
    height: '1.15',
  });
  applyPlaneTex(targetPlane, paintCardCanvas([phrase.main], { accent, highlight: true }));
  targetPlane.addEventListener('click', (e) => {
    if (e) e.stopPropagation();
    speakText(phrase.main, activeLang);
    triggerPulse();
  });

  // -120 deg (Back-Left): Word in a sentence / context (tap to hear full sentence)
  const ctx = getSentenceContext(phrase, activeLang);
  const ctxAnchor = addEntity(root, 'a-entity', {
    position: '-2.771 1.62 1.6',
    rotation: '0 120 0',
    animation__float: 'property: position; from: -2.771 1.56 1.6; to: -2.771 1.68 1.6; dir: alternate; loop: true; dur: 3500; easing: easeInOutSine',
  });
  const ctxPlane = addEntity(ctxAnchor, 'a-plane', {
    class: 'clickable',
    width: '2.35',
    height: '1.15',
  });
  applyPlaneTex(
    ctxPlane,
    paintCardCanvas(ctx.lines, { accent, title: ctx.title, highlight: false })
  );
  ctxPlane.addEventListener('click', (e) => {
    if (e) e.stopPropagation();
    speakText(ctx.speak, activeLang);
  });

  // Concrete visual memory cue floating subtly above the target card only when meaningful
  const cueKey = String(phrase.main || '').trim().toLowerCase();
  const cue = phrase.visual || VISUAL_CUES[cueKey];
  if (cue || phrase.image) {
    const cuePlane = addEntity(targetAnchor, 'a-plane', {
      position: '0 1.25 0',
      width: '0.88',
      height: '0.88',
    });
    applyPlaneTex(cuePlane, phrase.image || paintVisualCanvas(cue, accent));
  }
};

/** Portal transition to the next word + next sky world (audio only plays on tap). */
const transitionToWorld = (nextWordIdx, nextSceneIdx) => {
  if (transitioning) return;
  transitioning = true;
  const veil = document.getElementById('world-veil');
  if (veil) veil.classList.add('is-active');

  window.setTimeout(() => {
    worldIndex = nextWordIdx;
    activeSceneIndex = ((nextSceneIdx % SCENES.length) + SCENES.length) % SCENES.length;
    renderWorld();
    if (veil) veil.classList.remove('is-active');
    transitioning = false;
  }, 210);
};

const setLanguage = (langId) => {
  const normalized = normalizeLang(langId, 'es');
  activeLang = normalized;
  prefs = savePrefs({ lang: normalized });
  worldDeck = shuffle(phrasesForLang(normalized));
  worldIndex = 0;
  if (prefs.mode === '3d') {
    renderWorld();
  }
};

const wire3DControls = () => {
  const backBtn = document.getElementById('mode-2d-btn');
  const skyBtn = document.getElementById('sky-cycle-btn');
  const dealBtn = document.getElementById('deck-deal-btn');
  const prevBtn = document.getElementById('prev-control');
  const nextBtn = document.getElementById('next-control');

  if (backBtn) {
    backBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      setViewMode('2d');
    });
  }
  if (skyBtn) {
    skyBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      transitionToWorld(worldIndex, activeSceneIndex + 1);
    });
  }
  if (dealBtn) {
    dealBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      worldDeck = shuffle(phrasesForLang(activeLang));
      transitionToWorld(0, activeSceneIndex + 1);
    });
  }
  if (prevBtn) {
    prevBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      transitionToWorld(worldIndex - 1, activeSceneIndex - 1);
    });
  }
  if (nextBtn) {
    nextBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      transitionToWorld(worldIndex + 1, activeSceneIndex + 1);
    });
  }

  window.addEventListener('keydown', (event) => {
    if (prefs.mode !== '3d') return;
    if (event.code === 'Space' || event.code === 'ArrowRight') {
      event.preventDefault();
      transitionToWorld(worldIndex + 1, activeSceneIndex + 1);
    } else if (event.code === 'ArrowLeft') {
      event.preventDefault();
      transitionToWorld(worldIndex - 1, activeSceneIndex - 1);
    }
  });
};

const whenSceneReady = (callback) => {
  const sceneEl = document.querySelector('a-scene');
  if (!sceneEl) return;
  if (sceneEl.hasLoaded) callback();
  else sceneEl.addEventListener('loaded', callback, { once: true });
};

const activate3DScene = () => {
  whenSceneReady(() => {
    if (!worldDeck.length) {
      worldDeck = shuffle(phrasesForLang(activeLang));
      worldIndex = 0;
    }
    renderWorld({ speak: false });
    if (!sceneWired) {
      wire3DControls();
      sceneWired = true;
    }
    const sceneEl = document.querySelector('a-scene');
    if (sceneEl && typeof sceneEl.resize === 'function') {
      sceneEl.resize();
    }
  });
};

const setViewMode = (mode) => {
  const nextMode = mode === '3d' ? '3d' : '2d';
  prefs = savePrefs({ mode: nextMode });
  document.body.dataset.viewMode = nextMode;
  if (nextMode === '3d') {
    activate3DScene();
  } else if (studyApp) {
    studyApp.render();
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
  worldDeck = shuffle(phrasesForLang(activeLang));
  if (prefs.mode === '3d') renderWorld({ speak: false });
  if (studyApp) studyApp.refresh();
};

document.addEventListener('DOMContentLoaded', () => {
  document.body.dataset.viewMode = prefs.mode;

  const studyRoot = document.getElementById('study-root');
  if (studyRoot) {
    studyApp = createStudyApp({
      rootEl: studyRoot,
      getPrefs: () => prefs,
      onChangeLang: (langId) => setLanguage(langId),
      onChangeMode: (mode) => setViewMode(mode),
      getPhrasesForLang: (langId) => phrasesForLang(langId),
    });
    studyApp.render();
  }

  fetchPhrases();

  if (prefs.mode === '3d') {
    activate3DScene();
  }

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    });
  }
});
