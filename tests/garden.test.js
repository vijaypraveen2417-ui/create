import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { mergeEntries, parseBackup, cleanEntry } from '../js/store.js';
import { daysBetween, dayOfYear, longDate, isRealDate } from '../js/dates.js';
import { flowerSpec } from '../js/flower.js';

const root = new URL('../', import.meta.url);
const e = (text, savedAt) => ({ text, kind: 'best', mood: 'calm', savedAt });

test('restoring keeps the later edit and never drops existing days', () => {
  const now = { '2027-01-01': e('new', 5), '2027-01-02': e('kept', 1) };
  const { entries, added } = mergeEntries(now, { '2027-01-01': e('old', 2), '2027-01-03': e('back', 1) });
  assert.equal(entries['2027-01-01'].text, 'new');
  assert.equal(entries['2027-01-02'].text, 'kept');
  assert.equal(entries['2027-01-03'].text, 'back');
  assert.equal(added, 1);
});
test('backups with bad data are refused or cleaned', () => {
  assert.throws(() => parseBackup('hello'));
  assert.throws(() => parseBackup('{"entries":{}}'));
  assert.throws(() => parseBackup('null'));
  assert.equal(cleanEntry('2027-02-30', e('x', 1)), null);
  assert.equal(cleanEntry('2027-02-03', e('  ', 1)), null);
  assert.equal(cleanEntry('2027-02-03', { text: 'x', mood: 'constructor' }).mood, 'joy');
});
test('dates', () => {
  assert.equal(daysBetween('2026-12-27', '2027-01-01'), 5);
  assert.equal(dayOfYear('2027-12-31'), 364);
  assert.equal(longDate('2027-01-01'), 'Friday 1 January');
  assert.equal(isRealDate('2027-02-29'), false);
});
test('the same words always grow the same flower, in any script', () => {
  for (const text of ['Rain on the roof', 'அம்மா அழைத்தார்', '🌧️', '']) {
    assert.deepEqual(flowerSpec({ text }), flowerSpec({ text }));
    assert.ok(flowerSpec({ text }).petals > 0);
  }
});
test('the offline copy lists every file the app uses', () => {
  const sw = readFileSync(new URL('sw.js', root), 'utf8');
  const files = ['js', 'css', 'fonts', 'icons'].flatMap((d) => readdirSync(new URL(d, root)).map((f) => `${d}/${f}`)).filter((f) => !f.endsWith('.txt'));
  for (const f of files) assert.ok(sw.includes(`'${f}'`), `${f} missing from sw.js`);
  for (const [, f] of sw.matchAll(/'([\w-]+\/[\w.-]+)'/g)) assert.ok(existsSync(new URL(f, root)), `${f} does not exist`);
});
test('reminders cover every half hour', () => {
  const files = readdirSync(new URL('reminders', root));
  assert.equal(files.length, 48);
  assert.match(readFileSync(new URL('reminders/2130.ics', root), 'utf8'), /DTSTART:20270101T213000\r\n[\s\S]*COUNT=365/);
});
