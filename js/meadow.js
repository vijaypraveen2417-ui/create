import { YEAR, MONTHS, dayOfYear, parts } from './dates.js';
import { flowerSpec, drawFlower, hash } from './flower.js';
import { isDark } from './jar.js';

/** The whole year in one field. show(key) gives {growth, alpha}. */
export function drawMeadow(ctx, w, h, dpr, entries, { t = 0, show = () => ({ growth: 1, alpha: 1 }), dark = isDark() } = {}) {
  const sky = ctx.createLinearGradient(0, 0, 0, h * 0.6);
  if (dark) { sky.addColorStop(0, '#10203a'); sky.addColorStop(1, '#3a4a68'); }
  else { sky.addColorStop(0, '#a9d3ea'); sky.addColorStop(1, '#fbe7c6'); }
  ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);
  const hill = (y, amp, fill) => {
    ctx.fillStyle = fill; ctx.beginPath(); ctx.moveTo(0, y);
    ctx.bezierCurveTo(w * 0.3, y - amp, w * 0.6, y + amp, w, y - amp * 0.4);
    ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.fill();
  };
  hill(h * 0.5, h * 0.045, dark ? '#294b45' : '#a3c98a');
  hill(h * 0.56, h * 0.03, dark ? '#234338' : '#84b56c');
  const spots = [];
  const plants = Object.keys(entries).map((k) => {
    const i = dayOfYear(k);
    return { k, fx: (i * 0.618034) % 1, depth: (i * 0.7548777 + 0.1) % 1 };
  }).sort((a, b) => a.depth - b.depth);
  for (const p of plants) {
    const { growth, alpha } = show(p.k);
    if (growth <= 0) continue;
    const spec = flowerSpec(entries[p.k]);
    const z = 0.45 + p.depth * 0.75;
    const height = h * (0.05 + spec.size * 0.03 + ((hash(p.k) % 100) / 100) * 0.025) * z;
    ctx.globalAlpha = alpha;
    const at = drawFlower(ctx, spec, {
      x: w * (0.02 + p.fx * 0.96), y: h * (0.6 + p.depth * 0.41), height, radius: Math.min(w * 0.046, h * 0.03) * z,
      growth, sway: Math.sin(t + spec.phase + p.fx * 5) * height * 0.03, dpr, dark,
    });
    spots.push({ ...at, k: p.k });
  }
  ctx.globalAlpha = 1;
  return spots;
}

const STOP = new Set(('the and for with that this was were are had has have from they them then than but not you your our his her him she '
  + 'its who what when where which while after before about again just all one out got get into over under more most very really today '
  + 'day time good best thing grateful thankful happy finally some there their been being did does because will would could can '
  + 'how too off own any each every only first last made make went came back still even long new old little nice well much two').split(' '));

export function yearFacts(entries) {
  const keys = Object.keys(entries).sort();
  const moods = {}, seen = {};
  for (const k of keys) {
    moods[entries[k].mood] = (moods[entries[k].mood] || 0) + 1;
    const words = new Set(entries[k].text.toLowerCase().match(/[\p{L}\p{M}']{3,}/gu) || []);
    for (const word of words) if (!STOP.has(word)) seen[word] = (seen[word] || 0) + 1;
  }
  const best = (o) => Object.entries(o).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0];
  const word = best(seen);
  const months = MONTHS.map((name, m) => {
    const mine = keys.filter((k) => parts(k).m === m);
    // The entry someone wrote the most about stands for its month.
    const k = mine.sort((a, b) => entries[b].text.length - entries[a].text.length)[0];
    return k && { name, m, k, count: mine.length };
  }).filter(Boolean);
  return { count: keys.length, mood: best(moods), word: word && word[1] >= 3 ? word : null, months };
}

export function keepsake(entries) {
  const c = document.createElement('canvas');
  c.width = 1080; c.height = 1920;
  const ctx = c.getContext('2d');
  drawMeadow(ctx, 1080, 1920, 1, entries, { dark: false });
  const n = Object.keys(entries).length;
  ctx.fillStyle = '#17352f'; ctx.textAlign = 'center';
  ctx.font = '700 250px "Averia Serif"'; ctx.fillText(String(YEAR), 540, 480);
  ctx.font = '400 62px "Averia Serif"'; ctx.fillText(`${n} good thing${n === 1 ? '' : 's'}`, 540, 590);
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('no image'))), 'image/png'));
}
