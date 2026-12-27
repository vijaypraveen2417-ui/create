import { parts } from './dates.js';
import { flowerSpec, drawFlower, hash } from './flower.js';

export const isDark = () => matchMedia('(prefers-color-scheme: dark)').matches;
export const isStill = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const HUES = [205, 335, 95, 48, 145, 28, 178, 225, 40, 14, 272, 165];

const GROUND = {
  spring: ['#7fae5c', '#5d8c45'], summer: ['#5f9f50', '#437a3b'], rain: ['#4a8f5c', '#2f6b45'],
  autumn: ['#bd8443', '#925a2b'], winter: ['#eef3f4', '#c3d1d6'],
};

/** Match a canvas's pixels to its size on screen and return a context in CSS pixels. */
export function fit(canvas) {
  const dpr = Math.min(3, window.devicePixelRatio || 1);
  const { clientWidth: w, clientHeight: h } = canvas;
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
  }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  return { ctx, w, h, dpr };
}

function bodyPath(ctx, g) {
  const { l, r, nl, nr, neck, shoulder, bottom, c } = g;
  ctx.beginPath();
  ctx.moveTo(nl, neck);
  ctx.bezierCurveTo(nl, neck + c * 0.5, l, neck + c * 0.5, l, shoulder);
  ctx.lineTo(l, bottom - c);
  ctx.quadraticCurveTo(l, bottom, l + c, bottom);
  ctx.lineTo(r - c, bottom);
  ctx.quadraticCurveTo(r, bottom, r, bottom - c);
  ctx.lineTo(r, shoulder);
  ctx.bezierCurveTo(r, neck + c * 0.5, nr, neck + c * 0.5, nr, neck);
  ctx.closePath();
}

function weather(ctx, g, season, t, alpha) {
  const n = season === 'rain' ? 26 : 13;
  const W = g.r - g.l, H = g.bottom - g.neck;
  for (let i = 0; i < n; i++) {
    const a = (i * 0.618) % 1, b = (i * 0.377) % 1;
    const fall = (b + t * (season === 'rain' ? 0.9 : 0.045 + a * 0.02)) % 1;
    const drift = Math.sin(t * 0.7 + i) * W * 0.025;
    const x = g.l + a * W + drift, y = g.neck + fall * H;
    ctx.globalAlpha = alpha;
    if (season === 'rain') {
      ctx.strokeStyle = '#8fb8d2'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 1.5, y + H * 0.035); ctx.stroke();
    } else if (season === 'winter') {
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x, y, 1.2 + a * 1.6, 0, 7); ctx.fill();
    } else if (season === 'summer') {
      ctx.globalAlpha = alpha * (0.35 + 0.65 * Math.abs(Math.sin(t * 0.9 + i * 2)));
      ctx.fillStyle = '#ffd95e';
      ctx.beginPath(); ctx.arc(x, g.neck + (0.15 + b * 0.6) * H + drift, 1.8, 0, 7); ctx.fill();
    } else {
      ctx.fillStyle = season === 'autumn' ? (i % 2 ? '#c9662c' : '#d99a35') : '#f7b8cb';
      ctx.save(); ctx.translate(x, y); ctx.rotate(t * 0.6 + i);
      ctx.beginPath(); ctx.ellipse(0, 0, 3.6, 1.9, 0, 0, 7); ctx.fill(); ctx.restore();
    }
  }
  ctx.globalAlpha = 1;
}

/**
 * Draws one month's jar and returns where each flower head landed, for tapping.
 * lift 0..1 raises the lid; growth(key) lets a newly planted flower rise.
 */
export function drawJar(ctx, w, h, dpr, { entries, season, t = 0, wind = 0, lift = 0, growth = () => 1, small = false, dark = isDark() }) {
  const jw = Math.min(w * 0.9, h * 0.83), cx = w / 2;
  const lidH = h * 0.085, neck = h * 0.135, bottom = h * 0.965;
  const g = {
    l: cx - jw / 2, r: cx + jw / 2, nl: cx - jw * 0.33, nr: cx + jw * 0.33,
    neck, shoulder: neck + jw * 0.17, bottom, c: jw * 0.14,
  };
  const inner = bottom - neck, ground = bottom - inner * 0.17;

  ctx.fillStyle = dark ? 'rgba(0,0,0,.35)' : 'rgba(30,50,40,.14)';
  ctx.beginPath(); ctx.ellipse(cx, bottom, jw * 0.5, h * 0.022, 0, 0, 7); ctx.fill();

  ctx.save();
  bodyPath(ctx, g);
  const sky = ctx.createLinearGradient(0, neck, 0, bottom);
  sky.addColorStop(0, dark ? 'rgba(150,190,220,.10)' : 'rgba(255,255,255,.42)');
  sky.addColorStop(1, dark ? 'rgba(150,190,220,.20)' : 'rgba(255,255,255,.72)');
  ctx.fillStyle = sky; ctx.fill();
  ctx.clip();

  // Soil, pebbles, then the seasonal ground cover.
  ctx.fillStyle = dark ? '#3a2b22' : '#6b4d38';
  ctx.fillRect(g.l, ground, jw, bottom - ground);
  for (let i = 0; i < 26; i++) {
    const a = (i * 0.618) % 1, b = (i * 0.414) % 1;
    ctx.fillStyle = i % 3 ? 'rgba(255,240,220,.16)' : 'rgba(255,240,220,.34)';
    ctx.beginPath();
    ctx.ellipse(g.l + a * jw, bottom - inner * (0.012 + b * 0.05), jw * (0.012 + b * 0.012), jw * 0.01, 0, 0, 7); ctx.fill();
  }
  const [top, under] = GROUND[season];
  const mound = (y, amp, fill) => {
    ctx.fillStyle = fill;
    ctx.beginPath(); ctx.moveTo(g.l, y);
    ctx.bezierCurveTo(g.l + jw * 0.3, y - amp, g.l + jw * 0.55, y + amp * 0.6, g.r, y - amp * 0.35);
    ctx.lineTo(g.r, y + inner * 0.05);
    ctx.bezierCurveTo(cx + jw * 0.2, y + inner * 0.09, cx - jw * 0.2, y + inner * 0.03, g.l, y + inner * 0.06);
    ctx.fill();
  };
  mound(ground, inner * 0.05, top);

  const plants = Object.keys(entries).map((k) => {
    const d = parts(k).d;
    // The golden ratio spreads any number of days evenly across the jar.
    return { k, d, row: d % 3, fx: ((d * 0.618034) % 1) * 2 - 1, spec: flowerSpec(entries[k]) };
  }).sort((a, b) => a.row - b.row || a.d - b.d);
  const spots = [];
  for (let row = 0; row < 3; row++) {
    for (const p of plants) {
      if (p.row !== row) continue;
      const depth = 0.86 + row * 0.07;
      const jitter = (hash(p.k) % 100) / 100;
      const height = inner * (0.2 + 0.26 * p.spec.size + 0.3 * jitter) * (1.2 - row * 0.17);
      const sway = (Math.sin(t * 1.1 + p.spec.phase) * 0.012 + wind * 0.09) * height;
      const inward = Math.sign(p.fx) === Math.sign(p.spec.lean) ? 1 - Math.abs(p.fx) : 1;
      const at = drawFlower(ctx, p.spec, {
        x: cx + p.fx * jw * 0.4, y: ground + inner * (row * 0.02), height,
        radius: jw * (0.066 + p.spec.size * 0.016) * depth, growth: growth(p.k), sway, lean: inward, dpr, dark,
      });
      spots.push({ ...at, k: p.k });
    }
    if (row === 1) mound(ground + inner * 0.035, inner * 0.022, under);
  }
  if (!small) weather(ctx, g, season, t, 0.85);
  ctx.restore();

  // Glass: outline, rim and two reflections.
  const edge = dark ? 'rgba(200,225,240,.55)' : 'rgba(50,85,85,.42)';
  ctx.lineWidth = small ? 1.2 : 2.2; ctx.strokeStyle = edge;
  bodyPath(ctx, g); ctx.stroke();
  ctx.lineCap = 'round';
  ctx.strokeStyle = dark ? 'rgba(255,255,255,.22)' : 'rgba(255,255,255,.85)';
  ctx.lineWidth = jw * 0.022;
  ctx.beginPath(); ctx.moveTo(g.l + jw * 0.055, g.shoulder + inner * 0.05); ctx.lineTo(g.l + jw * 0.055, g.shoulder + inner * 0.38); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(g.l + jw * 0.055, g.shoulder + inner * 0.44); ctx.lineTo(g.l + jw * 0.055, g.shoulder + inner * 0.48); ctx.stroke();

  ctx.save();
  ctx.translate(cx, neck - lift * h * 0.5); ctx.rotate(lift * 0.35); ctx.globalAlpha = 1 - lift;
  const lw = jw * 0.6, cork = ctx.createLinearGradient(-lw / 2, 0, lw / 2, 0);
  cork.addColorStop(0, dark ? '#8d6a49' : '#c49a6c'); cork.addColorStop(0.35, dark ? '#a98560' : '#dfbb8c'); cork.addColorStop(1, dark ? '#76563a' : '#ae8255');
  ctx.fillStyle = cork;
  ctx.beginPath(); ctx.roundRect(-lw / 2, -lidH, lw, lidH, lidH * 0.22); ctx.fill();
  ctx.fillStyle = 'rgba(80,45,20,.3)';
  for (let i = 0; i < (small ? 5 : 16); i++) {
    ctx.beginPath(); ctx.arc(((i * 0.618) % 1 - 0.5) * lw * 0.9, -lidH * (0.18 + ((i * 0.37) % 1) * 0.64), lidH * 0.035, 0, 7); ctx.fill();
  }
  ctx.restore();
  ctx.fillStyle = dark ? 'rgba(170,205,225,.45)' : 'rgba(225,240,240,.95)';
  ctx.strokeStyle = edge; ctx.lineWidth = small ? 1 : 2;
  ctx.beginPath(); ctx.roundRect(g.nl - jw * 0.025, neck - h * 0.014, jw * 0.71, h * 0.028, h * 0.014); ctx.fill(); ctx.stroke();
  return spots;
}
