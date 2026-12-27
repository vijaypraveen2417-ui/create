// Every flower is drawn from the words of its entry, so the same words always grow the same flower.
export const MOODS = {
  joy: { label: 'Joyful', base: '#f4b81f', deep: '#d88706', light: '#ffe48f', eye: '#75400f' },
  love: { label: 'Loved', base: '#e65b80', deep: '#b72d57', light: '#ffb9c9', eye: '#f7c948' },
  calm: { label: 'Calm', base: '#5c90de', deep: '#335fae', light: '#bcd6fa', eye: '#fbe38b' },
  pride: { label: 'Proud', base: '#9162ca', deep: '#5f3498', light: '#d9c0f4', eye: '#f7c948' },
  hope: { label: 'Hopeful', base: '#f3834c', deep: '#c94f1d', light: '#ffcba8', eye: '#642a10' },
  wonder: { label: 'Amazed', base: '#fbf8ef', deep: '#b3c4b8', light: '#ffffff', eye: '#efb02a' },
};

export function hash(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  h ^= h >>> 15; h = Math.imul(h, 2246822519); h ^= h >>> 13;
  return h >>> 0;
}
const unit = (s) => (hash(s) % 1000) / 1000;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

// [petal count min, spread, half width, shape]
const FORMS = {
  grateful: [[5, 2, 0.56, 'round'], [5, 1, 0.62, 'notch'], [8, 2, 0.36, 'round']],
  best: [[13, 5, 0.15, 'slim'], [6, 3, 0.34, 'point'], [6, 1, 0.27, 'lily']],
};

/** First word picks the petals, second the lean, third the markings; length sets height and fullness. */
export function flowerSpec({ text = '', kind, mood }) {
  const words = text.toLowerCase().match(/[\p{L}\p{N}\p{M}']+/gu) || [];
  const size = clamp(Math.max(words.length / 22, text.trim().length / 130));
  const a = hash(words[0] || 'seed');
  const [min, spread, width, shape] = FORMS[kind === 'best' ? 'best' : 'grateful'][a % 3];
  return {
    shape, width, mood: MOODS[mood] ? mood : 'joy',
    petals: min + ((a >>> 8) % (spread + 1)),
    layers: size > 0.42 ? 2 : 1,
    lean: unit(`${words[1] || ''}lean`) * 2 - 1,
    mark: hash(`${words[2] || ''}mark`) % 3,
    leaves: 1 + Math.round(size * 3),
    size,
    phase: unit(text) * 6.28,
  };
}

function petal(ctx, shape, w) {
  ctx.beginPath();
  ctx.moveTo(0, 0);
  if (shape === 'notch') {
    ctx.bezierCurveTo(-w * 0.9, -0.3, -w * 1.15, -1.08, 0, -0.84);
    ctx.bezierCurveTo(w * 1.15, -1.08, w * 0.9, -0.3, 0, 0);
  } else if (shape === 'point') {
    ctx.bezierCurveTo(-w * 1.2, -0.35, -w, -0.72, 0, -1);
    ctx.bezierCurveTo(w, -0.72, w * 1.2, -0.35, 0, 0);
  } else if (shape === 'lily') {
    ctx.bezierCurveTo(-w * 0.4, -0.25, -w * 1.9, -0.6, 0, -1.05);
    ctx.bezierCurveTo(w * 1.9, -0.6, w * 0.4, -0.25, 0, 0);
  } else {
    ctx.bezierCurveTo(-w * 0.8, -0.3, -w * 1.25, -1, 0, -1);
    ctx.bezierCurveTo(w * 1.25, -1, w * 0.8, -0.3, 0, 0);
  }
  ctx.closePath();
}

const sprites = new Map();
/** A flower head on its own small canvas, cached because the jar redraws every frame. */
export function headSprite(s, radius) {
  const r = Math.max(4, Math.round(radius));
  const id = [s.shape, s.petals, s.layers, s.mood, s.mark, r].join();
  if (sprites.has(id)) return sprites.get(id);
  if (sprites.size > 1500) sprites.clear();
  const c = document.createElement('canvas');
  c.width = c.height = Math.ceil(r * 2.3);
  const ctx = c.getContext('2d');
  const col = MOODS[s.mood];
  ctx.translate(c.width / 2, c.height / 2);
  ctx.scale(r, r);
  ctx.lineWidth = 0.022;
  for (let layer = 0; layer < s.layers; layer++) {
    const k = layer ? 0.66 : 1;
    const g = ctx.createRadialGradient(0, 0, 0.05, 0, 0, 1);
    g.addColorStop(0, col.deep);
    g.addColorStop(0.42, col.base);
    g.addColorStop(1, s.mark === 1 ? col.light : col.base);
    for (let i = 0; i < s.petals; i++) {
      ctx.save();
      ctx.rotate(((i + layer * 0.5) / s.petals) * Math.PI * 2);
      ctx.scale(k, k);
      petal(ctx, s.shape, s.width);
      ctx.fillStyle = g;
      ctx.fill();
      ctx.strokeStyle = col.deep;
      ctx.globalAlpha = 0.45;
      ctx.stroke();
      if (s.mark === 2 || s.shape === 'lily') {
        ctx.beginPath(); ctx.moveTo(0, -0.25); ctx.lineTo(0, -0.74); ctx.stroke();
      }
      ctx.restore();
    }
  }
  ctx.fillStyle = col.eye;
  ctx.beginPath(); ctx.arc(0, 0, s.shape === 'slim' ? 0.27 : 0.19, 0, 7); ctx.fill();
  ctx.fillStyle = col.light;
  const dots = s.shape === 'slim' ? 11 : 7;
  for (let i = 0; i < dots; i++) {
    const a = (i / dots) * Math.PI * 2;
    const q = s.shape === 'slim' ? 0.18 : 0.13;
    ctx.beginPath(); ctx.arc(Math.cos(a) * q, Math.sin(a) * q, 0.028, 0, 7); ctx.fill();
  }
  sprites.set(id, c);
  return c;
}

/** Draws a whole plant. growth runs 0 to 1: stem, then leaves, then bloom. Returns the head position. */
export function drawFlower(ctx, s, { x, y, height, radius, growth = 1, sway = 0, lean = 1, dpr = 1, dark = false }) {
  const up = clamp(growth / 0.72);
  if (up <= 0) return { x, y, r: 0 };
  const h = height * (1 - (1 - up) ** 2);
  const tx = x + (s.lean * height * 0.16 * lean + sway) * up;
  const ty = y - h;
  const cx = x - s.lean * height * 0.07;
  const cy = y - h * 0.55;
  const green = dark ? '#5f9c6c' : '#3d7a4b';
  ctx.strokeStyle = green;
  ctx.lineCap = 'round';
  ctx.lineWidth = Math.max(1, radius * 0.13);
  ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(cx, cy, tx, ty); ctx.stroke();
  for (let i = 0; i < s.leaves; i++) {
    const t = 0.16 + i * 0.17;
    const open = clamp((up - t) * 3);
    if (!open) continue;
    const q = 1 - t;
    const lx = q * q * x + 2 * q * t * cx + t * t * tx;
    const ly = q * q * y + 2 * q * t * cy + t * t * ty;
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate((i % 2 ? 1 : -1) * 1.05);
    ctx.scale(radius * 0.95 * open, radius * 0.95 * open);
    petal(ctx, 'point', 0.24);
    ctx.fillStyle = i % 2 ? green : dark ? '#7ab583' : '#579863';
    ctx.fill();
    ctx.restore();
  }
  const bloom = clamp((growth - 0.6) / 0.4);
  const b = bloom === 0 ? 0 : 1 + 1.9 * (bloom - 1) ** 3 + 0.9 * (bloom - 1) ** 2;
  if (b < 0.3) {
    ctx.fillStyle = MOODS[s.mood].base;
    ctx.beginPath(); ctx.ellipse(tx, ty, radius * 0.17, radius * 0.27, 0, 0, 7); ctx.fill();
  }
  if (b > 0) {
    const sprite = headSprite(s, radius * dpr);
    const w = (sprite.width / dpr) * b;
    ctx.save();
    ctx.translate(tx, ty);
    ctx.rotate(s.lean * 0.35 + sway * 0.012);
    ctx.scale(1, 0.92);
    ctx.drawImage(sprite, -w / 2, -w / 2, w, w);
    ctx.restore();
  }
  return { x: tx, y: ty, r: radius };
}
