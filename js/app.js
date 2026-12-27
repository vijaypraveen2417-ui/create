import { YEAR, MONTHS, key, keyOf, parts, daysIn, daysBetween, longDate, seasonOf } from './dates.js';
import { Store } from './store.js';
import { MOODS, flowerSpec, drawFlower, headSprite } from './flower.js';
import { fit, drawJar, isStill, HUES } from './jar.js';
import { openFinale } from './finale.js';
import { sampleYear } from './sample.js';

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const FIRST = key(YEAR, 0, 1), LAST = key(YEAR, 11, 31);
const PRACTICE = -1;
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

const sample = new URLSearchParams(location.search).has('sample');
const store = new Store(sample ? sampleYear() : null);
const readToday = () => (sample ? LAST : keyOf(new Date()));
let today = readToday();
const homeMonth = () => (today < FIRST ? PRACTICE : today > LAST ? 11 : parts(today).m);
let month = homeMonth(), view = 'jar', spots = [], wind = 0, sprouting = null;

/* Small helpers */
let toastTimer;
function toast(message, action, run) {
  const box = $('toast');
  box.replaceChildren(el('span', { textContent: message }));
  if (action) box.append(el('button', { textContent: action, onclick: () => { box.classList.remove('on'); run(); } }));
  box.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => box.classList.remove('on'), action ? 7000 : 4000);
}
function attempt(fn) {
  try { fn(); return true; } catch {
    toast('Could not save. Your phone may be out of storage.');
    return false;
  }
}
async function share(blob, name) {
  const file = new File([blob], name, { type: blob.type });
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return true; } catch (e) { if (e.name === 'AbortError') return false; }
  }
  const a = el('a', { href: URL.createObjectURL(blob), download: name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  return true;
}

/* Month data */
const calendarMonth = (m) => (m === PRACTICE ? parts(today).m : m);
const inMonth = (m) => Object.fromEntries(Object.entries(store.entries).filter(([k]) => {
  if (m === PRACTICE) return k < FIRST;
  return k.startsWith(`${YEAR}-`) && parts(k).m === m;
}));
const season = (m) => seasonOf(calendarMonth(m), store.settings.climate);

/* Jar view */
function renderJar() {
  const entries = inMonth(month), n = Object.keys(entries).length;
  const left = daysBetween(today, FIRST);
  $('monthName').textContent = month === PRACTICE ? 'Practice jar' : MONTHS[month];
  $('monthNote').textContent = month === PRACTICE ? `Your ${YEAR} garden opens in ${plural(left, 'day')}.`
    : key(YEAR, month, 1) > today ? 'Waiting for its first flower.' : `${plural(n, 'flower')} planted`;
  $('prev').disabled = month <= (today < FIRST ? PRACTICE : 0);
  $('next').disabled = month === 11;
  $('jar').setAttribute('aria-label', `${$('monthName').textContent} jar with ${plural(n, 'flower')}. Each day is listed below.`);

  const card = $('todayCard');
  card.replaceChildren();
  const mine = store.entries[today];
  if (month === homeMonth() && today <= LAST) {
    if (mine) {
      card.append(el('button', { className: 'planted', onclick: () => openReader(today) },
        el('span', { textContent: today < FIRST ? "Today's practice flower" : "Today's flower" }), mine.text));
    } else {
      card.append(el('button', { className: 'ask', textContent: today < FIRST ? 'Try it: what was good today?' : 'What was good today?', onclick: () => openWriter(today) }));
    }
    if (month === PRACTICE) card.append(el('p', { className: 'small nudge', textContent: `Practice flowers stay in this jar and do not count towards ${YEAR}.` }));
    else if (mine && today === LAST) card.append(el('p', { className: 'nudge' }, el('button', { textContent: 'The year is complete. Open your jars.', onclick: () => show('year') })));
    else if (!sample && store.unsaved() >= 14) card.append(el('p', { className: 'nudge' }, el('button', { textContent: `${store.unsaved()} flowers are not backed up yet. Save a backup.`, onclick: backup })));
  }
  renderCalendar(entries);
  tint();
}

function renderCalendar(entries) {
  const box = $('calendar');
  box.replaceChildren();
  box.hidden = month === PRACTICE;
  if (box.hidden) return;
  const locale = new Intl.Locale(navigator.language);
  const start = ((locale.getWeekInfo?.() || locale.weekInfo)?.firstDay ?? 7) % 7;
  for (let i = 0; i < 7; i++) box.append(el('span', { textContent: 'SMTWTFS'[(start + i) % 7], ariaHidden: 'true' }));
  const lead = (new Date(YEAR, month, 1).getDay() - start + 7) % 7;
  for (let d = 1; d <= daysIn(YEAR, month); d++) {
    const k = key(YEAR, month, d), e = entries[k];
    const b = el('button', { className: 'day', disabled: k > today });
    if (d === 1) b.style.gridColumnStart = lead + 1;
    if (k === today) b.classList.add('today');
    if (e) {
      const c = headSprite(flowerSpec(e), 48);
      const copy = el('canvas', { width: c.width, height: c.height });
      copy.getContext('2d').drawImage(c, 0, 0);
      b.append(copy);
    } else {
      b.textContent = d;
      if (k <= today) b.classList.add('open');
    }
    b.ariaLabel = `${longDate(k)}, ${e ? 'read entry' : k > today ? 'not yet' : 'add an entry'}`;
    b.onclick = () => (e ? openReader(k) : openWriter(k));
    box.append(b);
  }
}

function tint() {
  const m = view === 'jar' ? calendarMonth(month) : calendarMonth(homeMonth());
  document.documentElement.style.setProperty('--h', HUES[m]);
  const dark = matchMedia('(prefers-color-scheme: dark)').matches;
  document.querySelector('meta[name=theme-color]').content = dark ? `hsl(${HUES[m]}, 32%, 12%)` : `hsl(${HUES[m]}, 48%, 87%)`;
}

/* One loop draws whichever canvas is on screen. */
const GROW_MS = 1900;
function loop(now) {
  requestAnimationFrame(loop);
  if ($('finale').open) return;
  const t = isStill() ? 0 : now / 1000;
  if ($('writer').open) return drawSeedling(t);
  if ($('reader').open) return drawBloom(t);
  if (!$('install').hidden) {
    const { ctx, w, h, dpr } = fit($('installJar'));
    drawJar(ctx, w, h, dpr, { entries: installFlowers, season: 'spring', t });
  } else if (view === 'jar') {
    wind *= 0.95;
    const { ctx, w, h, dpr } = fit($('jar'));
    spots = drawJar(ctx, w, h, dpr, {
      entries: jarEntries(), season: season(month), t, wind,
      growth: (k) => (sprouting?.k === k && !isStill() ? Math.min(1, (now - sprouting.at) / GROW_MS) : 1),
    });
  }
}
let jarCache = {};
function jarEntries() {
  if (jarCache.month !== month || jarCache.source !== store.entries) jarCache = { month, source: store.entries, value: inMonth(month) };
  return jarCache.value;
}

$('jar').addEventListener('pointermove', (e) => { wind = Math.max(-1.6, Math.min(1.6, wind + e.movementX * 0.02)); });
$('jar').addEventListener('click', (e) => {
  const hit = spots.map((p) => ({ k: p.k, d: Math.hypot(p.x - e.offsetX, p.y - e.offsetY) - p.r })).sort((a, b) => a.d - b.d)[0];
  if (hit && hit.d < 12) openReader(hit.k);
});
$('prev').onclick = () => { month--; renderJar(); };
$('next').onclick = () => { month++; renderJar(); };

/* Writing */
let writing = null, seed = 0;
const form = $('writeForm'), words = $('words');
for (const [name, m] of Object.entries(MOODS)) {
  const label = el('label', {}, el('input', { type: 'radio', name: 'mood', value: name }), el('i'), el('b', { textContent: m.label }));
  label.style.setProperty('--c', m.base); label.style.setProperty('--d', m.deep);
  $('moods').append(label);
}
const formEntry = () => ({ text: words.value.trim(), kind: form.elements.kind.value, mood: form.elements.mood.value });
function syncForm() {
  $('plant').disabled = !words.value.trim();
  words.placeholder = form.elements.kind.value === 'best' ? 'The best thing today was…' : "I'm grateful for…";
}
function openWriter(k) {
  const old = store.entries[k];
  const draft = store.draft?.k === k ? store.draft : null;
  const from = draft || old || { text: '', kind: 'grateful', mood: 'joy' };
  writing = k; seed = 0;
  $('writerDate').textContent = longDate(k);
  $('plant').textContent = old ? 'Save' : 'Plant it';
  words.value = from.text;
  form.elements.kind.value = from.kind; form.elements.mood.value = from.mood;
  syncForm(); trackKeyboard();
  $('writer').showModal();
  words.focus();
}
form.addEventListener('input', () => {
  syncForm();
  store.draft = words.value.trim() ? { k: writing, ...formEntry(), text: words.value } : null;
});
form.addEventListener('submit', (e) => {
  e.preventDefault();
  const entry = formEntry(), k = writing;
  if (!entry.text) return;
  const isNew = !store.entries[k];
  if (!attempt(() => store.put(k, entry))) return;
  store.draft = null;
  navigator.storage?.persist?.();
  $('writer').close();
  if (isNew) sprouting = { k, at: performance.now() + 250 };
  jarCache = {};
  view = 'jar'; month = k < FIRST ? PRACTICE : parts(k).m;
  show('jar');
});
function drawSeedling(t) {
  const { ctx, w, h, dpr } = fit($('seedling'));
  const e = formEntry(), s = flowerSpec(e);
  // Writing makes it grow: the bud opens at around a dozen letters.
  const goal = e.text ? Math.min(1, 0.4 + e.text.length / 22) : 0.12;
  seed = isStill() ? goal : seed + (goal - seed) * 0.09;
  const height = h * (0.56 + s.size * 0.14);
  ctx.strokeStyle = getComputedStyle(document.body).getPropertyValue('--line');
  ctx.lineWidth = 2; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(w * 0.3, h - 6); ctx.quadraticCurveTo(w / 2, h - 16, w * 0.7, h - 6); ctx.stroke();
  drawFlower(ctx, s, { x: w / 2, y: h - 10, height, radius: Math.min(h * 0.24, 74), growth: seed, sway: Math.sin(t * 1.2) * 3, dpr });
}
function trackKeyboard() {
  const v = window.visualViewport;
  if (!v) return;
  document.documentElement.style.setProperty('--vv-height', `${v.height}px`);
  document.documentElement.style.setProperty('--vv-top', `${v.offsetTop}px`);
}
window.visualViewport?.addEventListener('resize', trackKeyboard);
window.visualViewport?.addEventListener('scroll', trackKeyboard);

/* Reading */
let reading = null;
function openReader(k) {
  const e = store.entries[k];
  if (!e) return;
  reading = k;
  $('readerDate').textContent = k < FIRST ? `Practice, ${longDate(k)}` : longDate(k);
  $('readerKind').textContent = `${e.kind === 'best' ? 'Best thing that day' : 'Grateful for'}, ${MOODS[e.mood].label.toLowerCase()}`;
  $('readerText').textContent = e.text;
  $('reader').showModal();
}
function drawBloom(t) {
  const e = store.entries[reading];
  if (!e) return;
  const { ctx, w, h, dpr } = fit($('bloom'));
  drawFlower(ctx, flowerSpec(e), { x: w / 2, y: h, height: h * 0.64, radius: 66, sway: Math.sin(t * 1.2) * 3, dpr });
}
$('editEntry').onclick = () => { $('reader').close(); openWriter(reading); };
$('removeEntry').onclick = () => {
  const k = reading, old = store.entries[k];
  if (!attempt(() => store.remove(k))) return;
  $('reader').close(); jarCache = {}; render();
  toast('Flower removed.', 'Undo', () => { if (attempt(() => store.restore(k, old))) { jarCache = {}; render(); } });
};
for (const b of document.querySelectorAll('[data-close]')) b.onclick = () => b.closest('dialog').close();
$('reader').addEventListener('click', (e) => { if (e.target === $('reader') && e.offsetY < 0) $('reader').close(); });

/* Year */
function renderYear() {
  const n = store.yearKeys().length, box = $('shelves');
  $('yearNote').textContent = `${plural(n, 'flower')} so far, across twelve jars.`;
  box.replaceChildren();
  const jars = MONTHS.map((name, m) => {
    const c = el('canvas');
    const b = el('button', { onclick: () => { month = m; show('jar'); } }, c, el('span', { textContent: name }));
    const entries = inMonth(m);
    b.ariaLabel = `${name}, ${plural(Object.keys(entries).length, 'flower')}`;
    if (m === homeMonth()) b.className = 'now';
    box.append(b);
    return { c, m, entries };
  });
  for (const { c, m, entries } of jars) {
    const { ctx, w, h, dpr } = fit(c);
    drawJar(ctx, w, h, dpr, { entries, season: season(m), small: true });
  }
  const open = sample || today > LAST || (today === LAST && store.entries[LAST]);
  $('opening').replaceChildren(
    el('h2', { textContent: open && n ? 'Your year is ready' : 'Opens 31 December' }),
    el('p', { textContent: open && n ? 'Lift the lid and watch all twelve jars become one meadow.'
      : `When you plant the last flower of ${YEAR}, all twelve jars open into one meadow and play your year back.` }),
    ...(open && n ? [el('button', { className: 'button', textContent: 'Open the jars', onclick: () => {
      const year = Object.fromEntries(store.yearKeys().map((k) => [k, store.entries[k]]));
      openFinale(year, store.settings.climate, share);
    } })] : []));
}

/* Settings */
for (let i = 0; i < 48; i++) {
  const v = `${String(i >> 1).padStart(2, '0')}:${i % 2 ? '30' : '00'}`;
  $('time').append(el('option', { value: v, textContent: new Date(2027, 0, 1, i >> 1, (i % 2) * 30).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) }));
}
function renderSettings() {
  const { reminder, climate } = store.settings;
  $('time').value = reminder; $('climate').value = climate;
  $('addReminder').href = `reminders/${reminder.replace(':', '')}.ics`;
  const n = store.unsaved(), last = store.data.lastBackup;
  $('backupNote').textContent = (last ? `Last backup ${new Date(last).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}. ` : '')
    + (n ? `${plural(n, 'flower')} not backed up.` : last ? 'Everything is backed up.' : 'Nothing to back up yet.');
  $('backup').disabled = !Object.keys(store.entries).length;
  $('sampleSection').hidden = $('backupSection').hidden = sample;
}
$('time').onchange = (e) => { attempt(() => store.set('reminder', e.target.value)); renderSettings(); };
$('climate').onchange = (e) => { attempt(() => store.set('climate', e.target.value)); renderSettings(); };
async function backup() {
  const done = await share(new Blob([store.backupText()], { type: 'text/plain' }), `gratitude-garden-${keyOf(new Date())}.txt`);
  if (done && attempt(() => store.markBackup())) { render(); toast('Backup saved.'); }
}
$('backup').onclick = backup;
$('restore').onchange = async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  let text;
  try { text = await file.text(); } catch { text = ''; }
  e.target.value = '';
  try {
    const n = store.import(text);
    jarCache = {}; render();
    toast(n ? `${plural(n, 'flower')} restored.` : 'Everything in that backup is already here.');
  } catch (err) {
    toast(err.name === 'QuotaExceededError' ? 'Could not save. Your phone may be out of storage.' : 'That file is not a Gratitude Garden backup.');
  }
};

/* Navigation and time */
function render() { ({ jar: renderJar, year: renderYear, settings: renderSettings })[view](); tint(); }
function show(name) {
  view = name;
  for (const v of ['jar', 'year', 'settings']) $(`${v}View`).hidden = v !== name;
  for (const b of document.querySelectorAll('.tabs button')) {
    if (b.dataset.view === name) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  }
  scrollTo(0, 0);
  render();
}
for (const b of document.querySelectorAll('.tabs button')) {
  b.onclick = () => { if (b.dataset.view === 'jar') month = homeMonth(); show(b.dataset.view); };
}
// The app can stay open for days, so check the date each time it comes back and once a minute.
function checkDay() {
  const now = readToday();
  if (now === today) return;
  const wasHome = month === homeMonth();
  today = now;
  if (wasHome) month = homeMonth();
  render();
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) checkDay(); });
setInterval(checkDay, 60000);
window.addEventListener('storage', () => { store.reload(); jarCache = {}; render(); });
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', render);
let width = innerWidth;
window.addEventListener('resize', () => { if (innerWidth !== width && view === 'year') { width = innerWidth; render(); } });

/* Start */
const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const installed = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
const installFlowers = Object.fromEntries(Object.entries(sampleYear()).slice(60, 84));
$('sampleBar').hidden = !sample;
if (ios && !installed && !sample) {
  $('install').hidden = false;
  for (const n of document.querySelectorAll('main, .tabs')) n.inert = true;
}
show(today > LAST ? 'year' : 'jar');
requestAnimationFrame(loop);
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
