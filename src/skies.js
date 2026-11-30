/**
 * Abstract aurora spaces — awe at the Classic threshold, readable at eye level.
 * Neon curtains live at zenith/nadir; the equatorial band stays dark for white text.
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

/** Eye-level band on the sky sphere — keep this calm for MSDF glyphs. */
const readingBand = (v) => Math.exp(-(((v - 0.48) / 0.085) ** 2));

const PRESETS = {
  aurora: {
    label: 'Aurora',
    base: [4, 10, 28],
    deep: [1, 3, 10],
    accentA: [40, 255, 150],
    accentB: [20, 200, 255],
    horizon: [120, 40, 150],
    pillars: 7,
    intensity: 1.15,
    stars: 0.997,
  },
  violet: {
    label: 'Violet',
    base: [10, 4, 28],
    deep: [3, 1, 12],
    accentA: [200, 80, 255],
    accentB: [80, 140, 255],
    horizon: [180, 50, 120],
    pillars: 6,
    intensity: 1.05,
    stars: 0.9972,
  },
  ember: {
    label: 'Ember',
    base: [18, 6, 14],
    deep: [6, 2, 6],
    accentA: [255, 170, 60],
    accentB: [255, 70, 50],
    horizon: [220, 80, 40],
    pillars: 5,
    intensity: 1.0,
    stars: 0.9975,
  },
  ice: {
    label: 'Ice',
    base: [6, 14, 32],
    deep: [2, 6, 14],
    accentA: [140, 230, 255],
    accentB: [80, 160, 255],
    horizon: [100, 140, 200],
    pillars: 8,
    intensity: 0.95,
    stars: 0.9968,
  },
  dusk: {
    label: 'Dusk',
    base: [12, 6, 24],
    deep: [4, 2, 10],
    accentA: [255, 100, 160],
    accentB: [120, 80, 255],
    horizon: [200, 60, 100],
    pillars: 6,
    intensity: 1.0,
    stars: 0.9973,
  },
};

const paintAuroraSpace = (presetId, width = 2048, height = 1024) => {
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
    // Drama peaks away from eye level (zenith + lower sky), not on the text belt
    const pole = Math.pow(Math.abs(v - 0.48) * 2.05, 1.35);
    const drama = (1 - read) * (0.4 + 0.6 * pole);

    for (let x = 0; x < width; x += 1) {
      const u = x / width;
      const i = (y * width + x) * 4;

      const wash = fbm(u * 2.0 + 0.2, v * 1.5, 5);
      let r = mix(p.deep[0], p.base[0], 0.3 + 0.7 * wash);
      let g = mix(p.deep[1], p.base[1], 0.3 + 0.7 * wash);
      let b = mix(p.deep[2], p.base[2], 0.3 + 0.7 * wash);

      // Magenta/violet horizon hint — kept soft so it doesn't cook the reading band
      const horizonGlow = Math.pow(clamp01(1 - Math.abs(v - 0.55) * 7), 2.2) * (1 - read * 0.85);
      r = mix(r, p.horizon[0], horizonGlow * 0.45);
      g = mix(g, p.horizon[1], horizonGlow * 0.45);
      b = mix(b, p.horizon[2], horizonGlow * 0.45);

      // Vertical aurora curtains (the awe)
      const warp = fbm(u * 2.4, v * 3.0, 4) * 0.1;
      const pillarU = u + warp;
      const pillars = Math.pow(
        Math.abs(Math.sin(pillarU * Math.PI * p.pillars)),
        2.8
      );
      const sheet =
        0.4 +
        0.6 *
          Math.pow(
            0.5 +
              0.5 *
                Math.sin(
                  pillarU * Math.PI * (p.pillars * 0.55) +
                    fbm(u * 3.5, v * 2.0, 3) * 5.0
                ),
            2.0
          );

      // Strongest in upper sky; secondary wash below — both avoid equator
      const upperBand =
        Math.pow(clamp01((0.42 - v) / 0.38), 0.75) *
        Math.pow(clamp01(v / 0.12), 0.5);
      const lowerBand =
        Math.pow(clamp01((v - 0.58) / 0.28), 0.9) *
        Math.pow(clamp01((0.95 - v) / 0.2), 0.8);
      const band = (upperBand * 1.0 + lowerBand * 0.55) * drama;

      const curtain = pillars * 0.85 + sheet * 0.5;
      const flicker = 0.8 + 0.2 * fbm(u * 10.0, v * 5.0, 2);
      const glow = band * curtain * flicker * p.intensity;

      const tint = clamp01(0.25 + 0.75 * fbm(u * 1.6 + 2.0, v * 2.0, 3));
      const ar = mix(p.accentA[0], p.accentB[0], tint);
      const ag = mix(p.accentA[1], p.accentB[1], tint);
      const ab = mix(p.accentA[2], p.accentB[2], tint);

      r += ar * glow;
      g += ag * glow;
      b += ab * glow;

      // Soft bloom so curtains feel luminous, not flat
      const bloom = Math.pow(Math.max(0, glow), 0.6) * 0.4;
      r += ar * bloom;
      g += ag * bloom;
      b += ab * bloom;

      // Stars outside the reading band
      if (read < 0.4) {
        const sx = Math.floor(u * width * 0.42);
        const sy = Math.floor(v * height * 0.42);
        if (hash(sx, sy) > p.stars) {
          const tw = (120 + hash(sy, sx) * 110) * (1 - read);
          r += tw;
          g += tw;
          b += tw;
        }
      }

      // Hard guarantee: eye-level stays dark enough for white text
      const calm = [3, 5, 12];
      r = mix(r, calm[0], read * 0.9);
      g = mix(g, calm[1], read * 0.9);
      b = mix(b, calm[2], read * 0.9);

      // Floor slightly deeper so picker discs read cleanly
      const nadir = clamp01((v - 0.84) / 0.16);
      r = mix(r, p.deep[0], nadir * 0.55);
      g = mix(g, p.deep[1], nadir * 0.55);
      b = mix(b, p.deep[2], nadir * 0.55);

      data[i] = Math.min(255, r);
      data[i + 1] = Math.min(255, g);
      data[i + 2] = Math.min(255, b);
      data[i + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  return canvas.toDataURL('image/jpeg', 0.88);
};

export const variantScenes = Object.keys(PRESETS).map((id) => ({
  id,
  label: PRESETS[id].label,
  kind: 'abstract-aurora',
}));

export const buildSkyUrls = async () => {
  const urls = {};
  Object.keys(PRESETS).forEach((id) => {
    urls[id] = paintAuroraSpace(id);
  });
  return urls;
};
