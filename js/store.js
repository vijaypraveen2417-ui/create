'use strict';
// Every item is one record: {id, kind, data, u: edited at (ms), d: deleted, p: waiting to sync}
const KINDS = ['event','task','habit','log','goal','day','month','settings','bio','workout','fuel','body','athlete'];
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

// Body numbers kept per day: name, lowest, highest
// Nutrients read from meal photos: key, label, unit, US daily value for adults
const NUTS=[['c','Carbs','g',275],['f','Fat','g',78],['fb','Fibre','g',28],['su','Sugars','g',0],['sf','Saturated fat','g',20],['na','Sodium','mg',2300],['k','Potassium','mg',4700],['ca','Calcium','mg',1300],['fe','Iron','mg',18],['mg','Magnesium','mg',420],['zn','Zinc','mg',11],['va','Vitamin A','µg',900],['vc','Vitamin C','mg',90],['vd','Vitamin D','µg',20],['b12','Vitamin B12','µg',2.4]];
const BIO=[['rec',0,100],['feel',0,3],['hrv',0,400],['rhr',0,200],['strain',0,21],['sleep',0,1440],['need',0,1440],['kcal',0,20000],['steps',0,200000]];
// Turn untrusted data (an imported file) into a safe record, or null.
function cleanRecord(r){
  if(!r||typeof r!=='object'||typeof r.id!=='string'||!r.id||r.id.length>200||!KINDS.includes(r.kind)||!r.data||typeof r.data!=='object') return null;
  const x=r.data, s=(v,n=5000)=>typeof v==='string'?v.slice(0,n):'', num=(v,a,b,d)=>Number.isFinite(+v)?Math.min(b,Math.max(a,Math.round(+v))):d;
  const dec=(v,a,b)=>Number.isFinite(+v)?Math.min(b,Math.max(a,Math.round(+v*100)/100)):0;
  const time=v=>/^\d\d:\d\d$/.test(v)?v:''; let data;
  switch(r.kind){
    case 'event': if(!inYear(x.date)) return null; data={title:s(x.title,200),date:x.date,endDate:inYear(x.endDate)&&x.endDate>x.date?x.endDate:'',time:time(x.time),end:time(x.end),cat:x.cat in CATS?x.cat:'fun',repeat:x.repeat in REPEAT?x.repeat:'none',notes:s(x.notes)}; break;
    case 'task': if(!inYear(x.date)) return null; data={title:s(x.title,200),date:x.date,pri:num(x.pri,1,3,2),cat:x.cat in CATS?x.cat:'home',done:!!x.done,made:num(x.made,0,9e15,0)}; break;
    case 'habit': { const days=Array.isArray(x.days)?[...new Set(x.days.filter(d=>Number.isInteger(d)&&d>=0&&d<7))]:[]; data={name:s(x.name,80),icon:s(x.icon,16)||'⭐',color:x.color in HCOL?x.color:'violet',days:days.length?days:[0,1,2,3,4,5,6],target:num(x.target,1,100,1),unit:s(x.unit,20),start:inYear(x.start)?x.start:FIRST,archived:!!x.archived,made:num(x.made,0,9e15,0)}; break; }
    case 'log': if(!inYear(x.date)||typeof x.h!=='string'||r.id!==`log_${x.h}_${x.date}`) return null; data={h:x.h,date:x.date,n:num(x.n,0,100,0)}; break;
    case 'goal': data={title:s(x.title,200),period:x.period in PERIODS?x.period:'year',cat:x.cat in CATS?x.cat:'growth',why:s(x.why),done:!!x.done,steps:(Array.isArray(x.steps)?x.steps:[]).slice(0,100).map(t=>({t:s(t?.t,200),done:!!t?.done})),made:num(x.made,0,9e15,0)}; break;
    case 'day': if(!inYear(r.id.slice(4))||!r.id.startsWith('day_')) return null; data={mood:num(x.mood,0,5,0),note:s(x.note,50000),good:s(x.good)}; break;
    case 'month': if(!/^month_([0-9]|1[01])$/.test(r.id)) return null; data={focus:s(x.focus,200)}; break;
    case 'bio': if(r.id!=='bio_'+x.date||!inSpan(x.date)) return null; data={date:x.date}; for(const [k,a,b] of BIO) if(Number.isFinite(x[k])) data[k]=Math.min(b,Math.max(a,x[k])); break;
    case 'workout': if(!inSpan(x.date)) return null; data={date:x.date,type:x.type in WTYPE?x.type:'other',title:s(x.title,120),done:!!x.done,min:num(x.min,0,1440,0),rpe:num(x.rpe,0,10,0),km:dec(x.km,0,1000),strain:dec(x.strain,0,21),hr:num(x.hr,0,250,0),notes:s(x.notes),whoopId:s(x.whoopId,64),made:num(x.made,0,9e15,0),
      sets:(Array.isArray(x.sets)?x.sets:[]).slice(0,60).map(e=>({ex:s(e?.ex,80),sets:num(e?.sets,1,99,1),reps:num(e?.reps,1,999,1),kg:dec(e?.kg,0,1000)})).filter(e=>e.ex)}; break;
    case 'fuel': if(r.id!=='fuel_'+x.date||!inSpan(x.date)) return null; data={date:x.date,water:num(x.water,0,20000,0),meals:(Array.isArray(x.meals)?x.meals:[]).slice(0,50).map(m=>({n:s(m?.n,80),p:num(m?.p,0,500,0),k:num(m?.k,0,10000,0),...(m?.x&&typeof m.x==='object'?{x:Object.fromEntries(NUTS.map(([k])=>[k,num(m.x[k],0,99999,0)]))}:{})}))}; break;
    case 'body': if(r.id!=='body_'+x.date||!inSpan(x.date)) return null; data={date:x.date,kg:dec(x.kg,0,400),waist:dec(x.waist,0,300)}; break;
    case 'athlete': if(r.id!=='athlete') return null; data={protein:num(x.protein,0,500,0),kcal:num(x.kcal,0,15000,0),water:num(x.water,0,20000,0)}; break;
    case 'settings': if(r.id!=='settings') return null; data={name:s(x.name,60),weekStart:x.weekStart===0?0:1,...(x.noSetup?{noSetup:true}:{})}; break;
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
function rangePct(from,to,hs){ let due=0,done=0; const end=isFuture(to)?realToday():to; for(let s=from;s<=end;s=addDays(s,1)){ const r=dayPct(s,hs); due+=r.due; done+=r.done; } return {due,done,pct:due?done/due:null}; }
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

/* ---------- training and recovery ---------- */
const bio=s=>Store.get('bio_'+s)||{date:s};
const fuel=s=>({water:0,meals:[],...Store.get('fuel_'+s),date:s});
const targets=()=>({protein:0,kcal:0,water:2500,...Store.get('athlete')});
const workoutsOn=s=>Store.all('workout').filter(w=>w.date===s).sort((a,b)=>a.done-b.done||byMade(a,b));
const bodies=()=>Store.all('body').filter(b=>b.kg||b.waist).sort((a,b)=>a.date.localeCompare(b.date));
const monday=s=>addDays(s,-((dow(s)-settings().weekStart+7)%7));
const zone=r=>r>=67?2:r>=34?1:0; // WHOOP's own green, yellow and red
const VERDICT=[
  {t:'Recover today',c:'#D81E5B',on:'#fff',r:'below 10',p:'Keep it light: easy walking, mobility and an early night.'},
  {t:'Maintain today',c:'#FFC91F',on:'#2B2000',r:'10 to 14',p:'Train as planned, but leave a little in reserve.'},
  {t:'Push today',c:'#3CCB7F',on:'#04240F',r:'14 to 18',p:'A good day for your hardest session.'}];
// Your own normal: the average of the 30 days before, once there are at least 7 readings.
function baseline(k,s){ const v=[]; for(let i=1;i<=30;i++){ const x=bio(addDays(s,-i))[k]; if(x) v.push(x); } return v.length<7?null:v.reduce((a,b)=>a+b,0)/v.length; }
// Recovery decides the level. Without it, how the person feels does.
function readiness(s){
  const b=bio(s); if(!b.rec&&!b.feel) return null;
  const hb=baseline('hrv',s), rb=baseline('rhr',s), y=bio(addDays(s,-1)).strain, y2=bio(addDays(s,-2)).strain, warn=[];
  if(hb&&b.hrv&&b.hrv<hb*.85) warn.push(`HRV is well below your normal of ${Math.round(hb)} ms`);
  if(rb&&b.rhr&&b.rhr>=rb+5) warn.push(`resting heart rate is ${Math.round(b.rhr-rb)} beats above normal`);
  if(b.sleep&&b.need&&b.sleep/b.need<.7) warn.push('you slept less than 70% of what you needed');
  else if(b.sleep&&!b.need&&b.sleep<330) warn.push(`you slept only ${hm(b.sleep)}`);
  if(y>=14&&y2>=14) warn.push('the last two days were both hard');
  // One warning is enough to hold back a hard day; an ordinary day needs two.
  let lvl=b.rec?zone(b.rec):b.feel-1; const eased=(lvl===2&&warn.length>0)||(lvl===1&&warn.length>1); if(eased) lvl--;
  return {lvl,warn,eased,...VERDICT[lvl]};
}
// Best sets per exercise, ranked by estimated one-rep max (Epley formula, sets of 12 or fewer).
function records(){
  const best={};
  for(const w of Store.all('workout')) if(w.done) for(const e of w.sets) if(e.kg>0&&e.reps<=12){
    const one=e.reps===1?e.kg:e.kg*(1+e.reps/30), k=e.ex.trim().toLowerCase();
    if(!best[k]||one>best[k].one) best[k]={ex:e.ex,kg:e.kg,reps:e.reps,one,date:w.date};
  }
  return Object.values(best).sort((a,b)=>b.one-a.one);
}
function weekSum(mon){ const o={plan:0,done:0,min:0,km:0}; for(let i=0;i<7;i++) for(const w of workoutsOn(addDays(mon,i))){ o.plan++; if(w.done){ o.done++; o.min+=w.min; o.km+=w.km; } } return o; }
