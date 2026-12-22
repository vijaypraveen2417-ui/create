'use strict';
const YEAR = 2027;
const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
const DOW = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
// c: poster colour, on: text on it
const THEME = [
  {c:'#2456E6',on:'#fff'},
  {c:'#FF6FA5',on:'#2B0A19'},
  {c:'#3CCB7F',on:'#04240F'},
  {c:'#7040E8',on:'#fff'},
  {c:'#FFC91F',on:'#2B2000'},
  {c:'#38BDF8',on:'#03202E'},
  {c:'#FF8A1F',on:'#2B1400'},
  {c:'#D81E5B',on:'#fff'},
  {c:'#C6DB3A',on:'#1E2400'},
  {c:'#C2410C',on:'#fff'},
  {c:'#8B2F8F',on:'#fff'},
  {c:'#0B6B4F',on:'#fff'},
];
const CATS = {
  health:{n:'Health',c:'#12A56A'}, home:{n:'Home',c:'#E07A00'}, people:{n:'Family & friends',c:'#E0457F'},
  money:{n:'Money',c:'#2F6FE4'}, growth:{n:'Self-improvement',c:'#7A4DF0'}, fun:{n:'Fun & travel',c:'#0E9FB5'},
};
const HCOL = {violet:'#7A4DF0',blue:'#2F6FE4',teal:'#0E9FB5',green:'#12A56A',orange:'#E07A00',pink:'#E0457F'};
const MOODS = [null,
  {n:'Rough',e:'😣',c:'#D9480F'},{n:'Low',e:'😕',c:'#F2A277'},{n:'Okay',e:'😐',c:'#B5B0A8'},
  {n:'Good',e:'🙂',c:'#62C2B6'},{n:'Great',e:'😄',c:'#0B8A7D'}];
const PERIODS = {year:'Whole year',q1:'January to March',q2:'April to June',q3:'July to September',q4:'October to December'};
const REPEAT = {none:'Does not repeat',daily:'Every day',weekly:'Every week',monthly:'Every month'};

const $ = (s,r=document) => r.querySelector(s);
const $$ = (s,r=document) => [...r.querySelectorAll(s)];
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad = n => String(n).padStart(2,'0');
const uid = () => crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36)+Math.random().toString(36).slice(2);
const pick = (o,k,d) => Object.hasOwn(o,k) ? o[k] : o[d];

// Dates are plain 'YYYY-MM-DD' strings; arithmetic is in UTC so clock changes cannot shift a day.
const iso = (m,d) => `${YEAR}-${pad(m+1)}-${pad(d)}`;
const dt = s => new Date(s+'T00:00:00Z');
const dow = s => dt(s).getUTCDay();
const addDays = (s,n) => { const x = dt(s); x.setUTCDate(x.getUTCDate()+n); return x.toISOString().slice(0,10); };
const daysIn = m => new Date(Date.UTC(YEAR,m+1,0)).getUTCDate();
const mOf = s => +s.slice(5,7)-1;
const dOf = s => +s.slice(8,10);
const doy = s => Math.round((dt(s)-dt(iso(0,1)))/864e5)+1;
const FIRST = iso(0,1), LAST = iso(11,31);
const isDate = s => typeof s==='string' && /^\d{4}-\d\d-\d\d$/.test(s) && !isNaN(dt(s)) && dt(s).toISOString().slice(0,10)===s;
const inYear = s => isDate(s) && s>=FIRST && s<=LAST;
const ALL_DAYS = Array.from({length:365},(_,i)=>addDays(FIRST,i));
const DEMO = new URLSearchParams(location.search).has('demo');
const realToday = () => { if (DEMO) return '2027-08-19'; const n=new Date(); return `${n.getFullYear()}-${pad(n.getMonth()+1)}-${pad(n.getDate())}`; };
// Outside 2027 the planner treats the nearest day of the year as today.
const isFuture = s => s>realToday();
const today = () => { const t=realToday(); return t<FIRST?FIRST:t>LAST?LAST:t; };
// Training data may start before 2027, so that WHOOP history and baselines are ready on day one.
const AFIRST = '2026-11-01';
const inSpan = s => isDate(s) && s>=AFIRST && s<=LAST;
const aToday = () => { const t=realToday(); return t>LAST?LAST:t<AFIRST?AFIRST:t; };
const WTYPE = {strength:{n:'Strength',e:'🏋️',c:'#7A4DF0'},cardio:{n:'Cardio',e:'🏃',c:'#12A56A'},sport:{n:'Sport',e:'🎾',c:'#E07A00'},mobility:{n:'Mobility',e:'🧘',c:'#E0457F'},other:{n:'Other',e:'⚡',c:'#2F6FE4'}};
const hm = m => `${Math.floor(m/60)}h ${pad(Math.round(m%60))}`;
const nice = (s,long) => `${long?DOW[dow(s)]:DOW[dow(s)].slice(0,3)} ${dOf(s)} ${long?MONTHS[mOf(s)]:MONTHS[mOf(s)].slice(0,3)}`;
const plural = (n,w) => `${n} ${w}${n===1?'':'s'}`;
