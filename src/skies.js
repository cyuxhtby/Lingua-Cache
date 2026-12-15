/**
 * Distinct equirect skies where each preset uses a different composition so scenes
 * feel like different places, not recolors of one aurora strip.
 */

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);
const lerp3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];

const hash = (x, y) => {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
};

const noise = (x, y) => {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  const a = hash(x0, y0);
  const b = hash(x0 + 1, y0);
  const c = hash(x0, y0 + 1);
  const d = hash(x0 + 1, y0 + 1);
  return (
    a +
    (b - a) * smooth(fx) +
    (c - a) * smooth(fy) +
    (a - b - c + d) * smooth(fx) * smooth(fy)
  );
};

const TAU = Math.PI * 2;

const wrapDelta = (a, b) => {
  let d = a - b;
  if (d > 0.5) d -= 1;
  if (d < -0.5) d += 1;
  return d;
};

/** Seamlessly periodic noise in u (0..1 wraps cleanly around a 360-degree sky sphere). */
const periodicFbm = (u, v, uRadius, vScale, seed = 0, octaves = 4) => {
  const ang = u * TAU;
  const cx = Math.cos(ang) * uRadius;
  const cy = Math.sin(ang) * uRadius;
  const vz = v * vScale;
  let total = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i += 1) {
    const n1 = noise(cx * freq + seed * 7.3, vz * freq + cy * freq * 0.65);
    const n2 = noise(cy * freq - seed * 5.1, vz * freq - cx * freq * 0.65);
    total += amp * (n1 * 0.5 + n2 * 0.5);
    freq *= 2.0;
    amp *= 0.5;
  }
  return total;
};

const PRESETS = {
  aurora: {
    label: 'Aurora',
    mode: 'curtains',
    zenith: [2, 8, 22],
    mid: [6, 18, 40],
    horizon: [40, 90, 120],
    ground: [4, 10, 18],
    accentA: [40, 255, 160],
    accentB: [30, 180, 255],
    fog: '#071420',
    light: '#4ade80',
    dressing: 'rings',
  },
  nebula: {
    label: 'Nebula',
    mode: 'clouds',
    zenith: [12, 4, 36],
    mid: [55, 18, 90],
    horizon: [120, 40, 130],
    ground: [10, 5, 22],
    accentA: [220, 90, 255],
    accentB: [80, 140, 255],
    fog: '#10061c',
    light: '#c084fc',
    dressing: 'orbs',
  },
  ember: {
    label: 'Ember',
    mode: 'sunset',
    zenith: [18, 8, 36],
    mid: [110, 40, 48],
    horizon: [255, 150, 60],
    ground: [22, 10, 12],
    accentA: [255, 190, 80],
    accentB: [255, 70, 40],
    fog: '#1a0c08',
    light: '#fb923c',
    dressing: 'embers',
  },
  glacier: {
    label: 'Glacier',
    mode: 'crystal',
    zenith: [8, 18, 36],
    mid: [30, 70, 100],
    horizon: [160, 210, 235],
    ground: [10, 20, 32],
    accentA: [180, 240, 255],
    accentB: [90, 170, 255],
    fog: '#0a1822',
    light: '#7dd3fc',
    dressing: 'shards',
  },
  void: {
    label: 'Void',
    mode: 'stars',
    zenith: [2, 2, 10],
    mid: [8, 10, 28],
    horizon: [30, 40, 80],
    ground: [3, 3, 10],
    accentA: [140, 180, 255],
    accentB: [200, 120, 255],
    fog: '#04040c',
    light: '#a5b4fc',
    dressing: 'points',
  },
  sakura: {
    label: 'Sakura',
    mode: 'clouds',
    zenith: [22, 10, 32],
    mid: [78, 30, 62],
    horizon: [195, 110, 140],
    ground: [18, 8, 22],
    accentA: [255, 150, 185],
    accentB: [170, 110, 255],
    fog: '#160a1c',
    light: '#f472b6',
    dressing: 'orbs',
  },
  oasis: {
    label: 'Oasis',
    mode: 'sunset',
    zenith: [6, 20, 34],
    mid: [18, 72, 86],
    horizon: [240, 185, 110],
    ground: [8, 18, 24],
    accentA: [250, 204, 110],
    accentB: [45, 212, 191],
    fog: '#081820',
    light: '#2dd4bf',
    dressing: 'rings',
  },
  cobalt: {
    label: 'Cobalt',
    mode: 'curtains',
    zenith: [2, 8, 28],
    mid: [10, 32, 84],
    horizon: [40, 120, 220],
    ground: [3, 8, 20],
    accentA: [56, 189, 248],
    accentB: [129, 140, 248],
    fog: '#040c20',
    light: '#38bdf8',
    dressing: 'shards',
  },
};

const paintPixel = (preset, u, v) => {
  const p = preset;
  let r;
  let g;
  let b;

  if (p.mode === 'curtains') {
    const wash = periodicFbm(u, v, 1.4, 2.2, 1, 4);
    [r, g, b] = lerp3(p.zenith, p.mid, smooth(v) * (0.45 + 0.55 * wash));
    const horizonWash = Math.pow(clamp01(1 - Math.abs(v - 0.55) * 3.2), 1.6);
    [r, g, b] = lerp3([r, g, b], p.horizon, horizonWash * 0.55);
    const ridge = 0.74 + 0.04 * periodicFbm(u, 0.5, 2.4, 1.0, 2, 2);
    const ground = clamp01((v - ridge) / 0.14);
    [r, g, b] = lerp3([r, g, b], p.ground, ground);

    const warp = periodicFbm(u, v, 1.5, 3.0, 3, 3) * 0.08;
    const pillars = Math.pow(Math.abs(Math.sin((u + warp) * TAU * 4)), 2.2);
    const band =
      Math.pow(clamp01((0.62 - v) / 0.5), 0.65) * Math.pow(clamp01(v / 0.12), 0.4);
    const sheet =
      0.35 +
      0.65 *
        Math.pow(
          0.5 + 0.5 * Math.sin((u + warp) * TAU * 2 + periodicFbm(u, v, 1.2, 2.0, 4, 2) * 4),
          1.8
        );
    const glow = (pillars * 0.85 + sheet * 0.45) * band * (0.8 + 0.2 * periodicFbm(u, v, 3.0, 4.0, 5, 2));
    const tint = clamp01(periodicFbm(u, v, 1.0, 2.0, 6, 2));
    const [ar, ag, ab] = lerp3(p.accentA, p.accentB, tint);
    r += ar * glow * 1.15;
    g += ag * glow * 1.15;
    b += ab * glow * 1.15;
  } else if (p.mode === 'clouds') {
    const n1 = periodicFbm(u, v, 1.6, 2.6, 11, 4);
    const n2 = periodicFbm(u, v, 3.0, 4.0, 12, 3);
    const cloud = Math.pow(clamp01(n1 * 0.7 + n2 * 0.45), 1.55);
    [r, g, b] = lerp3(p.zenith, p.mid, smooth(v * 0.9 + n1 * 0.2));
    const [ar, ag, ab] = lerp3(p.accentA, p.accentB, n2);
    r = mix(r, ar, cloud * 0.85);
    g = mix(g, ag, cloud * 0.85);
    b = mix(b, ab, cloud * 0.85);
    const rim = Math.pow(clamp01(1 - Math.abs(v - 0.58) * 5), 2);
    [r, g, b] = lerp3([r, g, b], p.horizon, rim * 0.35);
    const ground = clamp01((v - 0.78) / 0.22);
    [r, g, b] = lerp3([r, g, b], p.ground, ground);
  } else if (p.mode === 'sunset') {
    const sunU = 0.5;
    const sunV = 0.58;
    const du = wrapDelta(u, sunU);
    const dist = Math.hypot(du * 1.6, (v - sunV) * 2.2);
    const sun = Math.pow(clamp01(1 - dist * 2.4), 3.2);
    const glow = Math.pow(clamp01(1 - dist * 1.1), 2.0);
    [r, g, b] = lerp3(p.zenith, p.mid, smooth(v));
    [r, g, b] = lerp3([r, g, b], p.horizon, Math.pow(clamp01(1 - Math.abs(v - 0.55) * 4), 1.8) * 0.7);
    r = mix(r, p.accentA[0], glow * 0.75);
    g = mix(g, p.accentA[1], glow * 0.55);
    b = mix(b, p.accentA[2], glow * 0.25);
    r += 255 * sun;
    g += 210 * sun;
    b += 120 * sun;
    const ridge = 0.67 + 0.05 * periodicFbm(u, 0.5, 3.2, 1.0, 21, 3);
    const mountain = clamp01((v - ridge) / 0.04);
    const sil = [12, 6, 8];
    [r, g, b] = lerp3([r, g, b], sil, mountain * (v < ridge + 0.08 ? 1 : 0));
    const ground = clamp01((v - 0.73) / 0.27);
    [r, g, b] = lerp3([r, g, b], p.ground, ground);
  } else if (p.mode === 'crystal') {
    const facet =
      Math.abs(Math.sin(u * TAU * 5 + periodicFbm(u, v, 1.2, 2.0, 31, 2) * 2)) *
      Math.abs(Math.cos(v * Math.PI * 6));
    [r, g, b] = lerp3(p.zenith, p.mid, smooth(v));
    const ice = Math.pow(facet, 1.8) * Math.pow(clamp01(1 - Math.abs(v - 0.4) * 2.2), 1.2);
    const [ar, ag, ab] = lerp3(p.accentA, p.accentB, periodicFbm(u, v, 1.6, 3.0, 32, 2));
    r += ar * ice * 0.9;
    g += ag * ice * 0.9;
    b += ab * ice * 0.9;
    const haze = Math.pow(clamp01(1 - Math.abs(v - 0.6) * 3.5), 2);
    [r, g, b] = lerp3([r, g, b], p.horizon, haze * 0.4);
    const ground = clamp01((v - 0.8) / 0.2);
    [r, g, b] = lerp3([r, g, b], p.ground, ground);
  } else {
    [r, g, b] = lerp3(p.zenith, p.mid, smooth(v * 0.85 + periodicFbm(u, v, 1.0, 1.5, 41, 3) * 0.15));
    const milky = Math.pow(periodicFbm(u, v, 1.8, 2.2, 42, 4), 2.3) * 0.55;
    const [ar, ag, ab] = lerp3(p.accentA, p.accentB, periodicFbm(u, v, 1.0, 2.0, 43, 2));
    r += ar * milky;
    g += ag * milky;
    b += ab * milky;
    const ground = clamp01((v - 0.82) / 0.18);
    [r, g, b] = lerp3([r, g, b], p.ground, ground);
  }

  // Stars (skip bright sun core in ember)
  if (v < 0.72 && (p.mode !== 'sunset' || Math.hypot(wrapDelta(u, 0.5), v - 0.58) > 0.12)) {
    const sx = Math.floor(u * 900) % 900;
    const sy = Math.floor(v * 450);
    const h = hash(sx, sy);
    if (h > 0.9965) {
      const tw = 130 + hash(sy, sx) * 125;
      r += tw;
      g += tw;
      b += tw;
    } else if (h > 0.993 && p.mode === 'stars') {
      const tw = 80 + hash(sy, sx) * 90;
      r += tw * 0.7;
      g += tw * 0.8;
      b += tw;
    }
  }

  return [Math.min(255, r), Math.min(255, g), Math.min(255, b)];
};

export const paintAuroraCanvas = (presetId, width = 1536, height = 768) => {
  const p = PRESETS[presetId];
  if (!p) return null;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const img = ctx.createImageData(width, height);
  const data = img.data;

  for (let y = 0; y < height; y += 1) {
    const v = y / (height - 1);
    for (let x = 0; x < width; x += 1) {
      const u = x / width;
      const i = (y * width + x) * 4;
      const [r, g, b] = paintPixel(p, u, v);
      data[i] = r;
      data[i + 1] = g;
      data[i + 2] = b;
      data[i + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  return canvas;
};

export const getSceneMeta = (id) => PRESETS[id] || PRESETS.aurora;

export const variantScenes = Object.keys(PRESETS).map((id) => ({
  id,
  label: PRESETS[id].label,
  kind: PRESETS[id].mode,
}));
