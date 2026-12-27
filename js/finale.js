import { YEAR, longDate, dayOfYear, parts, seasonOf } from './dates.js';
import { MOODS } from './flower.js';
import { fit, drawJar, isStill } from './jar.js';
import { drawMeadow, yearFacts, keepsake } from './meadow.js';

const $ = (id) => document.getElementById(id);
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const ease = (v) => Math.min(1, Math.max(0, v));

export function openFinale(entries, climate, share) {
  const dialog = $('finale'), stage = $('stage'), caption = $('caption'), next = $('nextScene');
  const facts = yearFacts(entries);
  const still = isStill();
  const last = facts.months.at(-1);
  const lastJar = Object.fromEntries(Object.entries(entries).filter(([k]) => parts(k).m === last.m));
  const scenes = [
    { jar: true, title: `Your ${YEAR}`, body: 'Ready to open.', button: 'Lift the lid' },
    { bloom: true, title: plural(facts.count, 'good thing'), body: 'Every one of them happened to you.' },
    { only: (k) => entries[k].mood === facts.mood[0], title: MOODS[facts.mood[0]].label, body: `The feeling you planted most, ${plural(facts.mood[1], 'time')}.` },
    facts.word && {
      only: (k) => entries[k].text.toLowerCase().includes(facts.word[0]),
      title: `“${facts.word[0]}”`, body: `The word that kept coming back, on ${plural(facts.word[1], 'day')}.`,
    },
    ...facts.months.map((m) => ({ only: (k) => parts(k).m === m.m, title: m.name, body: entries[m.k].text })),
    { end: true, title: String(YEAR), body: 'Tap any flower to read it.', button: 'Save as a picture' },
  ].filter(Boolean);

  let at = 0, since = performance.now(), frame = 0, spots = [], lifting = 0;
  // Prepared ahead: iPhones only allow sharing straight after a tap, not after a slow render.
  let picture = null;

  const say = (title, body) => {
    const h = document.createElement('h2'), p = document.createElement('p');
    h.textContent = title; p.textContent = body;
    caption.replaceChildren(h, p);
  };
  const go = (i) => {
    at = i; since = performance.now();
    say(scenes[i].title, scenes[i].body);
    next.textContent = scenes[i].button || 'Next';
    if (scenes[i].end) {
      next.disabled = true;
      document.fonts.ready.then(() => keepsake(entries)).then((b) => { picture = b; next.disabled = false; })
        .catch(() => { next.textContent = 'Could not make the picture'; });
    }
  };
  const draw = (now) => {
    const { ctx, w, h, dpr } = fit(stage);
    const scene = scenes[at], t = still ? 0 : now / 1000, s = (now - since) / 1000;
    if (scene.jar) {
      const lift = lifting ? ease((now - lifting) / 900) : 0;
      ctx.translate(w * 0.08, h * 0.3);
      drawJar(ctx, w * 0.84, h * 0.52, dpr, { entries: lastJar, season: seasonOf(last.m, climate), t, lift });
      if (lift === 1) { lifting = 0; go(1); }
    } else {
      spots = drawMeadow(ctx, w, h, dpr, entries, {
        t,
        show: (k) => ({
          growth: scene.bloom && !still ? ease((s - dayOfYear(k) / 365 * 5) / 1.2) : 1,
          alpha: scene.only && !scene.only(k) ? 1 - 0.86 * ease(s * 2) : 1,
        }),
      });
    }
    if (dialog.open) frame = requestAnimationFrame(draw);
  };
  next.onclick = () => {
    if (scenes[at].end) share(picture, `my-${YEAR}-garden.png`);
    else if (scenes[at].jar && !still) { if (!lifting) lifting = performance.now(); }
    else go(at + 1);
  };
  stage.onclick = (e) => {
    if (!scenes[at].end) return;
    const hit = spots.map((p) => ({ k: p.k, d: Math.hypot(p.x - e.offsetX, p.y - e.offsetY) })).sort((a, b) => a.d - b.d)[0];
    if (hit && hit.d < 30) say(longDate(hit.k), entries[hit.k].text);
  };
  dialog.onclose = () => cancelAnimationFrame(frame);
  next.disabled = false;
  go(0);
  dialog.showModal();
  frame = requestAnimationFrame(draw);
}
