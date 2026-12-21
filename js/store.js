'use strict';
// Every item is one record: {id, kind, data, u: edited at (ms), d: deleted, p: waiting to sync}
const KINDS = ['event','task','habit','log','goal','day','month','settings'];
const Store = {
  owner:'guest', recs:{}, cursor:0, listeners:[], full:false,
  key(o=this.owner){ return 'planner27:data:'+o; },
  read(o){ try { return JSON.parse(localStorage.getItem(this.key(o))) || {}; } catch { return {}; } },
  load(o){
    this.owner=o; const x=DEMO?{}:this.read(o);
    this.recs=x.recs||{}; this.cursor=x.cursor||0; this._by=null;
    if(!DEMO) try{ localStorage.setItem('planner27:owner',o); }catch{}
  },
  save(){
    this._by=null;
    if(DEMO) return;
    try { localStorage.setItem(this.key(),JSON.stringify({recs:this.recs,cursor:this.cursor})); this.full=false; }
    catch { if(!this.full){ this.full=true; toast('This browser could not save your change. Export a backup in Settings.'); } }
  },
  changed(){ this.save(); this.listeners.forEach(f=>f()); },
  _write(id,kind,data,d=false){
    const old=this.recs[id];
    this.recs[id]={id,kind,data,u:Math.max(Date.now(),(old?.u||0)+1),d,p:1};
  },
  put(kind,data,id=uid()){ this._write(id,kind,data); this.changed(); return id; },
  patch(id,ch,kind){ const o=this.recs[id]; this._write(id,kind||o.kind,{...(o&&!o.d?o.data:{}),...ch}); this.changed(); },
  del(...ids){ for(const id of ids){ const o=this.recs[id]; if(o) this._write(id,o.kind,{},true); } this.changed(); },
  revive(recs){ for(const r of recs) this._write(r.id,r.kind,r.data); this.changed(); },
  get(id){ const r=this.recs[id]; return r&&!r.d?r.data:null; },
  all(kind){
    if(!this._by){ this._by={}; for(const r of Object.values(this.recs)) if(!r.d) (this._by[r.kind]??=[]).push({...r.data,id:r.id}); }
    return this._by[kind]||[];
  },
  dirty(){ return Object.values(this.recs).filter(r=>r.p); },
  live(o){ return Object.values(this.read(o).recs||{}).filter(r=>!r.d); },
  forget(o){ try{ localStorage.removeItem(this.key(o)); }catch{} },
};

// Turn untrusted data (an imported file) into a safe record, or null.
function cleanRecord(r){
  if(!r||typeof r!=='object'||typeof r.id!=='string'||!r.id||r.id.length>200||!KINDS.includes(r.kind)||!r.data||typeof r.data!=='object') return null;
  const x=r.data, s=(v,n=5000)=>typeof v==='string'?v.slice(0,n):'', num=(v,a,b,d)=>Number.isFinite(+v)?Math.min(b,Math.max(a,Math.round(+v))):d;
  const time=v=>/^\d\d:\d\d$/.test(v)?v:''; let data;
  switch(r.kind){
    case 'event': if(!inYear(x.date)) return null; data={title:s(x.title,200),date:x.date,endDate:inYear(x.endDate)&&x.endDate>x.date?x.endDate:'',time:time(x.time),end:time(x.end),cat:x.cat in CATS?x.cat:'fun',repeat:x.repeat in REPEAT?x.repeat:'none',notes:s(x.notes)}; break;
    case 'task': if(!inYear(x.date)) return null; data={title:s(x.title,200),date:x.date,pri:num(x.pri,1,3,2),cat:x.cat in CATS?x.cat:'home',done:!!x.done,made:num(x.made,0,9e15,0)}; break;
    case 'habit': { const days=Array.isArray(x.days)?[...new Set(x.days.filter(d=>Number.isInteger(d)&&d>=0&&d<7))]:[]; data={name:s(x.name,80),icon:s(x.icon,16)||'⭐',color:x.color in HCOL?x.color:'violet',days:days.length?days:[0,1,2,3,4,5,6],target:num(x.target,1,100,1),unit:s(x.unit,20),start:inYear(x.start)?x.start:FIRST,archived:!!x.archived,made:num(x.made,0,9e15,0)}; break; }
    case 'log': if(!inYear(x.date)||typeof x.h!=='string'||r.id!==`log_${x.h}_${x.date}`) return null; data={h:x.h,date:x.date,n:num(x.n,0,100,0)}; break;
    case 'goal': data={title:s(x.title,200),period:x.period in PERIODS?x.period:'year',cat:x.cat in CATS?x.cat:'growth',why:s(x.why),done:!!x.done,steps:(Array.isArray(x.steps)?x.steps:[]).slice(0,100).map(t=>({t:s(t?.t,200),done:!!t?.done})),made:num(x.made,0,9e15,0)}; break;
    case 'day': if(!inYear(r.id.slice(4))||!r.id.startsWith('day_')) return null; data={mood:num(x.mood,0,5,0),note:s(x.note,50000),good:s(x.good)}; break;
    case 'month': if(!/^month_([0-9]|1[01])$/.test(r.id)) return null; data={focus:s(x.focus,200)}; break;
    case 'settings': if(r.id!=='settings') return null; data={name:s(x.name,60),weekStart:x.weekStart===0?0:1}; break;
  }
  return {id:r.id,kind:r.kind,data};
}

/* ---------- questions the views ask ---------- */
const byMade=(a,b)=>(a.made||0)-(b.made||0);
const settings=()=>({name:'',weekStart:1,...Store.get('settings')});
const dayRec=s=>({mood:0,note:'',good:'',...Store.get('day_'+s)});
const habits=(archived=false)=>Store.all('habit').filter(h=>!!h.archived===archived).sort(byMade);
const logN=(h,s)=>Store.get(`log_${h.id}_${s}`)?.n||0;
const isDue=(h,s)=>s>=h.start&&h.days.includes(dow(s));
const isDone=(h,s)=>logN(h,s)>=h.target;
function dayPct(s,hs){ let due=0,done=0; for(const h of hs) if(isDue(h,s)){ due++; if(isDone(h,s)) done++; } return {due,done,pct:due?done/due:null}; }
function rangePct(from,to,hs){ let due=0,done=0; const end=to>today()?today():to; for(let s=from;s<=end;s=addDays(s,1)){ const r=dayPct(s,hs); due+=r.due; done+=r.done; } return {due,done,pct:due?done/due:null}; }
function streaks(h){
  let run=0,best=0; const t=today();
  for(let s=h.start;s<=t;s=addDays(s,1)){
    if(!isDue(h,s)) continue;
    if(isDone(h,s)) best=Math.max(best,++run);
    else if(s!==t) run=0; // today still counts as open
  }
  return {now:run,best};
}
function occurs(e,s){
  if(s<e.date) return false;
  if(s===e.date) return true;
  if(e.repeat==='daily') return true;
  if(e.repeat==='weekly') return dow(s)===dow(e.date);
  if(e.repeat==='monthly') return dOf(s)===Math.min(dOf(e.date),daysIn(mOf(s)));
  return !!e.endDate&&s<=e.endDate;
}
const eventsOn=s=>Store.all('event').filter(e=>occurs(e,s)).sort((a,b)=>(a.time||'').localeCompare(b.time||'')||a.title.localeCompare(b.title));
const tasksOn=s=>Store.all('task').filter(t=>t.date===s).sort((a,b)=>a.done-b.done||a.pri-b.pri||byMade(a,b));
const overdue=()=>Store.all('task').filter(t=>!t.done&&t.date<today());
const goalPct=g=>g.done?1:g.steps.length?g.steps.filter(s=>s.done).length/g.steps.length:0;
