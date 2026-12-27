export const YEAR = 2027;
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July',
  'August', 'September', 'October', 'November', 'December'];

const pad = (n) => String(n).padStart(2, '0');
export const key = (y, m, d) => `${y}-${pad(m + 1)}-${pad(d)}`;
// Local calendar date, never UTC: an entry at 11 pm belongs to that evening.
export const keyOf = (date) => key(date.getFullYear(), date.getMonth(), date.getDate());
export const parts = (k) => {
  const [y, m, d] = k.split('-').map(Number);
  return { y, m: m - 1, d };
};
export const toDate = (k) => { const { y, m, d } = parts(k); return new Date(y, m, d, 12); };
export const daysIn = (y, m) => new Date(y, m + 1, 0).getDate();
export const daysBetween = (a, b) => Math.round((toDate(b) - toDate(a)) / 864e5);
export const dayOfYear = (k) => daysBetween(key(parts(k).y, 0, 1), k);
export const longDate = (k) => {
  const { m, d } = parts(k);
  const wd = toDate(k).toLocaleDateString('en-GB', { weekday: 'long' });
  return `${wd} ${d} ${MONTHS[m]}`;
};
export const isRealDate = (k) => /^\d{4}-\d{2}-\d{2}$/.test(k) && keyOf(toDate(k)) === k;

const SOUTH = /^(Australia|Antarctica)\/|Auckland|Johannesburg|Sao_Paulo|Buenos_Aires|Santiago|Montevideo|Harare|Maputo/;
const MONSOON = /Kolkata|Calcutta|Dhaka|Colombo|Kathmandu|Yangon|Bangkok/;
export function guessClimate() {
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
  if (MONSOON.test(tz)) return 'monsoon';
  return SOUTH.test(tz) ? 'south' : 'north';
}
export function seasonOf(month, climate) {
  if (climate === 'monsoon') {
    return ['winter', 'spring', 'spring', 'summer', 'summer', 'rain', 'rain', 'rain', 'rain',
      'autumn', 'autumn', 'winter'][month];
  }
  const m = climate === 'south' ? (month + 6) % 12 : month;
  return ['winter', 'winter', 'spring', 'spring', 'spring', 'summer', 'summer', 'summer',
    'autumn', 'autumn', 'autumn', 'winter'][m];
}
