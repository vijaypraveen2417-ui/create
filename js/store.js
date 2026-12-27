import { YEAR, isRealDate, guessClimate } from './dates.js';

// github.io sites share one origin per account, so the key has to be distinctive.
const KEY = 'gratitude-garden-2027';
const DRAFT = `${KEY}:draft`;
export const MAX_TEXT = 280;
export const MOOD_KEYS = ['joy', 'love', 'calm', 'pride', 'hope', 'wonder'];

const blank = () => ({ version: 1, entries: {}, settings: { climate: guessClimate(), reminder: '21:00' }, lastBackup: null });

export function cleanEntry(k, e) {
  if (!isRealDate(k) || !e || typeof e.text !== 'string' || !e.text.trim()) return null;
  return {
    text: e.text.trim().slice(0, MAX_TEXT),
    kind: e.kind === 'best' ? 'best' : 'grateful',
    mood: MOOD_KEYS.includes(e.mood) ? e.mood : 'joy',
    savedAt: Number.isFinite(e.savedAt) ? e.savedAt : 0,
  };
}

/** Merge a backup into existing entries. When both have a day, the later edit wins. */
export function mergeEntries(current, incoming) {
  const entries = { ...current };
  let added = 0;
  for (const [k, raw] of Object.entries(incoming)) {
    const e = cleanEntry(k, raw);
    if (!e) continue;
    if (!entries[k] || e.savedAt > entries[k].savedAt) { entries[k] = e; added++; }
  }
  return { entries, added };
}

export function parseBackup(text) {
  const data = JSON.parse(text);
  if (data?.app !== KEY || typeof data.entries !== 'object' || !data.entries) throw new Error('not a backup');
  return data.entries;
}

export class Store {
  constructor(sample) {
    this.sample = sample || null;
    this.data = blank();
    if (sample) this.data.entries = sample; else this.reload();
  }
  reload() {
    if (this.sample) return;
    const raw = localStorage.getItem(KEY);
    if (!raw) return;
    try {
      const d = JSON.parse(raw);
      const b = blank();
      this.data = { ...b, ...d, settings: { ...b.settings, ...d.settings }, entries: d.entries || {} };
    } catch {
      // Keep unreadable data aside instead of letting the next save overwrite it.
      localStorage.setItem(`${KEY}:damaged-${Date.now()}`, raw);
    }
  }
  /** Throws if the phone refuses the write; memory is rolled back so the screen never lies. */
  change(fn) {
    this.reload();
    const before = structuredClone(this.data);
    fn(this.data);
    if (this.sample) return;
    try { localStorage.setItem(KEY, JSON.stringify(this.data)); } catch (err) { this.data = before; throw err; }
  }
  get entries() { return this.data.entries; }
  get settings() { return this.data.settings; }
  yearKeys() { return Object.keys(this.entries).filter((k) => k.startsWith(`${YEAR}-`)).sort(); }
  put(k, e) { this.change((d) => { d.entries[k] = { ...e, savedAt: Date.now() }; }); }
  restore(k, e) { this.change((d) => { d.entries[k] = e; }); }
  remove(k) { this.change((d) => { delete d.entries[k]; }); }
  set(name, value) { this.change((d) => { d.settings[name] = value; }); }
  import(text) {
    const incoming = parseBackup(text);
    let added = 0;
    this.change((d) => { const r = mergeEntries(d.entries, incoming); d.entries = r.entries; added = r.added; });
    return added;
  }
  backupText() {
    return JSON.stringify({ app: KEY, version: 1, exportedAt: new Date().toISOString(), entries: this.entries }, null, 2);
  }
  markBackup() { this.change((d) => { d.lastBackup = Date.now(); }); }
  unsaved() {
    const since = this.data.lastBackup || 0;
    return Object.values(this.entries).filter((e) => e.savedAt > since).length;
  }
  get draft() { try { return this.sample ? null : JSON.parse(localStorage.getItem(DRAFT)); } catch { return null; } }
  set draft(d) {
    if (this.sample) return;
    try { if (d) localStorage.setItem(DRAFT, JSON.stringify(d)); else localStorage.removeItem(DRAFT); } catch { /* drafts are best effort */ }
  }
}
