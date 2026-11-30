/**
 * Abstract artistic spaces for VR study.
 * Designed so the equatorial band (eye-level text) stays dark/calm,
 * with atmosphere above and below — awe without fighting white glyphs.
 */

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);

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

const fbm = (x, y, octaves = 4) => {
  let v = 0;
  let a = 0.5;
  let f = 1;
  for (let i = 0; i < octaves; i += 1) {
    v += a * noise(x * f, y * f);
    f *= 2.05;
    a *= 0.5;
  }
  return v;
};

/** How much this latitude is the “reading band” (eye-level around the sphere). */
const readingBand = (v) => Math.exp(-(((v - 0.48) / 0.09) ** 2));

const PRESETS = {
  ink: {
    label: 'Ink',
    base: [10, 14, 32],
    deep: [3, 4, 12],
    accentA: [70, 140, 220],
    accentB: [210, 160, 90],
    ribbon: 0.72,
    stars: 0.9974,
  },
  nebula: {
    label: 'Nebula',
    base: [14, 6, 36],
    deep: [4, 2, 14],
    accentA: [170, 80, 255],
    accentB: [40, 200, 210],
    ribbon: 0.8,
    stars: 0.9968,
  },
  veil: {
    label: 'Veil',
    base: [6, 18, 28],
    deep: [2, 8, 12],
    accentA: [60, 240, 170],
    accentB: [80, 150, 255],
    ribbon: 0.85,
    stars: 0.997,
  },
  ember: {
    label: 'Ember',
    base: [28, 10, 16],
    deep: [10, 3, 6],
    accentA: [255, 140, 60],
    accentB: [200, 60, 90],
    ribbon: 0.75,
    stars: 0.9976,
  },
  abyss: {
    label: 'Abyss',
    base: [6, 8, 18],
    deep: [1, 2, 6],
    accentA: [70, 160, 230],
    accentB: [140, 90, 220],
    ribbon: 0.55,
    stars: 0.9962,
  },
};

const paintSpace = (presetId, width = 2048, height = 1024) => {
  const p = PRESETS[presetId];
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const img = ctx.createImageData(width, height);
  const data = img.data;

  for (let y = 0; y < height; y += 1) {
    const v = y / (height - 1);
    const read = readingBand(v);
    // Atmosphere lives away from eye level; reading band stays quiet.
    const drama = (1 - read) * (0.55 + 0.45 * (v < 0.48 ? (0.48 - v) / 0.48 : (v - 0.48) / 0.52));

    for (let x = 0; x < width; x += 1) {
      const u = x / width;
      const i = (y * width + x) * 4;

      const wash = fbm(u * 2.2 + 0.3, v * 1.6, 5);
      const grain = fbm(u * 6.0, v * 4.0, 3);

      let r = mix(p.deep[0], p.base[0], 0.35 + 0.65 * wash);
      let g = mix(p.deep[1], p.base[1], 0.35 + 0.65 * wash);
      let b = mix(p.deep[2], p.base[2], 0.35 + 0.65 * wash);

      // Soft abstract ribbons / veils — stronger at zenith & nadir
      const warp = fbm(u * 1.8, v * 2.4, 4) * 0.12;
      const ribbonWave =
        Math.pow(
          0.5 +
            0.5 *
              Math.sin(
                (u + warp) * Math.PI * 3.5 + v * 4.0 + grain * 2.0
              ),
          2.4
        ) *
        Math.pow(
          0.5 + 0.5 * Math.sin((u * 2.0 - warp) * Math.PI * 5.0 + 1.7),
          1.8
        );

      const veil = ribbonWave * drama * p.ribbon;
      const tint = clamp01(0.3 + 0.7 * fbm(u * 1.4 + 2.0, v * 1.2, 3));
      const ar = mix(p.accentA[0], p.accentB[0], tint);
      const ag = mix(p.accentA[1], p.accentB[1], tint);
      const ab = mix(p.accentA[2], p.accentB[2], tint);

      r += ar * veil;
      g += ag * veil;
      b += ab * veil;

      // Broad nebula bloom away from text band
      const bloom =
        drama *
        0.42 *
        Math.pow(fbm(u * 1.1 + 5.0, v * 0.9, 4), 1.15);
      r += ar * bloom;
      g += ag * bloom;
      b += ab * bloom;

      // Soft color pools near zenith / nadir for art-direction, still quiet at eye level
      const pole = Math.pow(Math.abs(v - 0.5) * 2.0, 1.6) * (1 - read);
      r += mix(p.accentB[0], p.accentA[0], wash) * pole * 0.18;
      g += mix(p.accentB[1], p.accentA[1], wash) * pole * 0.18;
      b += mix(p.accentB[2], p.accentA[2], wash) * pole * 0.18;

      // Sparse stars — only outside the reading band
      if (read < 0.35) {
        const sx = Math.floor(u * width * 0.45);
        const sy = Math.floor(v * height * 0.45);
        if (hash(sx, sy) > p.stars) {
          const tw = (90 + hash(sy, sx) * 120) * (1 - read);
          r += tw;
          g += tw;
          b += tw;
        }
      }

      // Force calm, dark equator so white MSDF text stays crisp
      const calm = [4, 6, 12];
      r = mix(r, calm[0], read * 0.92);
      g = mix(g, calm[1], read * 0.92);
      b = mix(b, calm[2], read * 0.92);

      // Slight vertical falloff so floor picker stays readable too
      const nadir = clamp01((v - 0.82) / 0.18);
      r = mix(r, p.deep[0], nadir * 0.5);
      g = mix(g, p.deep[1], nadir * 0.5);
      b = mix(b, p.deep[2], nadir * 0.5);

      data[i] = Math.min(255, r);
      data[i + 1] = Math.min(255, g);
      data[i + 2] = Math.min(255, b);
      data[i + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  return canvas.toDataURL('image/jpeg', 0.86);
};

export const variantScenes = Object.keys(PRESETS).map((id) => ({
  id,
  label: PRESETS[id].label,
  kind: 'abstract',
}));

export const buildSkyUrls = async () => {
  const urls = {};
  Object.keys(PRESETS).forEach((id) => {
    urls[id] = paintSpace(id);
  });
  return urls;
};
