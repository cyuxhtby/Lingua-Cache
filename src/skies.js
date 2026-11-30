/**
 * Scene skies derived from the Classic aurora plate.
 * Everyday HDRIs don't clear that bar — we recolor the plate instead.
 */

const CLASSIC_SRC = 'assets/img/scene.jpg';

const VARIANTS = [
  { id: 'classic', label: 'Classic', filter: null },
  { id: 'violet', label: 'Violet', filter: 'hue-rotate(95deg) saturate(1.15) brightness(1.05)' },
  { id: 'ember', label: 'Ember', filter: 'hue-rotate(200deg) saturate(1.25) brightness(1.08)' },
  { id: 'ice', label: 'Ice', filter: 'hue-rotate(35deg) saturate(0.95) brightness(1.12) contrast(1.05)' },
  { id: 'dusk', label: 'Dusk', filter: 'hue-rotate(140deg) saturate(1.2) brightness(0.92)' },
];

const loadImage = (src) =>
  new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });

/** Crop letterbox bars if present, then optionally recolor. */
const bakeVariant = (img, filter) => {
  const srcW = img.naturalWidth || img.width;
  const srcH = img.naturalHeight || img.height;

  // Detect near-black letterbox rows and crop them out of the equirect
  const probe = document.createElement('canvas');
  probe.width = Math.min(512, srcW);
  probe.height = srcH;
  const pctx = probe.getContext('2d', { willReadFrequently: true });
  pctx.drawImage(img, 0, 0, probe.width, probe.height);
  const sample = pctx.getImageData(0, 0, probe.width, probe.height).data;

  const rowBrightness = (y) => {
    let sum = 0;
    for (let x = 0; x < probe.width; x += 8) {
      const i = (y * probe.width + x) * 4;
      sum += sample[i] + sample[i + 1] + sample[i + 2];
    }
    return sum / ((probe.width / 8) * 3);
  };

  let top = 0;
  let bottom = srcH;
  while (top < srcH * 0.2 && rowBrightness(Math.floor((top / srcH) * probe.height)) < 12) {
    top += 1;
  }
  while (bottom > srcH * 0.8 && rowBrightness(Math.floor(((bottom - 1) / srcH) * probe.height)) < 12) {
    bottom -= 1;
  }
  if (bottom - top < srcH * 0.5) {
    top = 0;
    bottom = srcH;
  }

  const cropH = bottom - top;
  const outW = 2048;
  const outH = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d');
  if (filter) ctx.filter = filter;
  ctx.drawImage(img, 0, top, srcW, cropH, 0, 0, outW, outH);
  ctx.filter = 'none';
  return canvas.toDataURL('image/jpeg', 0.88);
};

export const variantScenes = VARIANTS.map(({ id, label }) => ({
  id,
  label,
  kind: 'classic-variant',
}));

export const buildSkyUrls = async () => {
  const img = await loadImage(CLASSIC_SRC);
  const urls = {};
  VARIANTS.forEach((variant) => {
    urls[variant.id] = bakeVariant(img, variant.filter);
  });
  return urls;
};
