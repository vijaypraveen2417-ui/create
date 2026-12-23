'use strict';
let route={v:'home',a:''}, saveT=0, pending=null;

/* ---------- drawing ---------- */
function readRoute(){
  const [v='',a='']=location.hash.replace(/^#\/?/,'').split('/'); const m=/^([1-9]|1[0-2])$/.test(a)?+a-1:mOf(today());
  if(v==='day') return {v,a:inYear(a)?a:today()};
  if(v==='train') return {v,a:monday(inSpan(a)?a:aToday())};
  if(v==='fuel') return {v,a:inSpan(a)&&a<=aToday()?a:aToday()};
  if(v==='month'||v==='habits') return {v,a:m};
  return {v:['year','recovery','goals','journal','stats','settings'].includes(v)?v:'home',a:''};
}
const VIEWS={home:vHome,recovery:vRecovery,train:vTrain,fuel:vFuel,year:vYear,month:vMonth,day:vDay,habits:vHabits,goals:vGoals,journal:vJournal,stats:vStats,settings:vSettings};
function renderNav(){
  const on=k=>k===route.v?' aria-current="page"':'';
  $('#nav').innerHTML=`<a class="logo" href="#/home" aria-label="Athlete OS 2027, dashboard">20<br>27</a><div class="links">${NAV.map(([k,i,l],n)=>`<a href="#/${k}"${on(k)} class="${n>3?'extra':''}">${ic(i)}<span>${l}</span></a>`).join('')}<button type="button" class="moreb" data-act="more"${NAV.slice(4).some(x=>x[0]===route.v)?' aria-current="page"':''}>${ic('more')}<span>More</span></button></div>`;
}
function renderTop(){
  const s=STATUS[Sync.state]||STATUS.off;
  $('#top').innerHTML=`${DEMO?'<div class="demo">Sample data. <a href="./">Go to my planner</a></div>':`<button type="button" class="stat s-${Sync.state}" data-act="status"><i></i>${s[0]}</button>`}<span class="sp"></span>${icon('search','','Search','search')}${icon('theme','','Switch light or dark','sun')}`;
}
function render(){
  flush(); const main=$('#main'), typed=$('.quick input',main)?.value, a=document.activeElement, k=a&&main.contains(a)&&a.dataset.act?[a.dataset.act,a.dataset.arg]:null, sx=$$('.hscroll',main).map(e=>e.scrollLeft);
  main.innerHTML=VIEWS[route.v](route.a);
  $$('.hscroll',main).forEach((e,i)=>{ if(sx[i]!==undefined) e.scrollLeft=sx[i]; });
  if(typed&&$('.quick input',main)) $('.quick input',main).value=typed;
  if(k) $$('[data-act]',main).find(e=>e.dataset.act===k[0]&&e.dataset.arg===k[1])?.focus({preventScroll:true});
}
function renderAll(){ flush(); renderNav(); renderTop(); render(); }
// After a sync, do not redraw under someone who is typing.
function renderWhenIdle(){
  const a=document.activeElement;
  if($('#dlg').open||(a&&$('#main').contains(a)&&/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName))) { pending=true; return; }
  pending=null; render();
}
document.addEventListener('focusout',()=>setTimeout(()=>{ if(pending) renderWhenIdle(); },50));
function go(){
  flush(); const p=route; route=readRoute(); renderNav(); 
  const main=$('#main'); main.innerHTML=''; render(); scrollTo(0,0);
  if(route.v==='habits'){ const n=$('.hgrid .now'), b=$('.hscroll'); if(n&&b) b.scrollLeft=Math.max(0,n.offsetLeft-b.clientWidth/2); }
  document.title=`${route.v==='day'?nice(route.a):route.v==='month'?MONTHS[route.a]:NAV.find(x=>x[0]===route.v)[2]} | Athlete OS`;
  if(p!==route&&document.activeElement===document.body) main.focus({preventScroll:true});
}
let toastT; function toast(msg,undo){
  const t=$('#toast'); t.innerHTML=`<span>${esc(msg)}</span>${undo?'<button type="button">Undo</button>':''}`; t.classList.add('on');
  if(undo) $('button',t).onclick=()=>{ undo(); render(); t.classList.remove('on'); };
  clearTimeout(toastT); toastT=setTimeout(()=>t.classList.remove('on'),undo?7000:3500);
}
function remove(ids,msg){ const keep=ids.map(i=>Store.recs[i]).filter(r=>r&&!r.d); Store.del(...ids); closeDlg(); render(); toast(msg,()=>Store.revive(keep)); }

/* ---------- dialogs ---------- */
function openDlg(html,after){ const d=$('#dlg'); d.style.cssText=mv(isDate(route.a)?mOf(route.a):typeof route.a==='number'?route.a:mOf(today())); d.innerHTML=html; if(!d.open) d.showModal(); after?.(d); }
function closeDlg(){ $('#dlg').close(); }
$('#dlg').addEventListener('click',e=>{ if(e.target===e.currentTarget){ const r=e.target.getBoundingClientRect(); if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom) closeDlg(); } });
$('#dlg').addEventListener('close',()=>{ if(pending) renderWhenIdle(); });
const head=t=>`<div class="ph"><h2>${t}</h2>${icon('close','','Close','x')}</div>`;
const opts=(o,v)=>Object.entries(o).map(([k,x])=>`<option value="${k}" ${k===v?'selected':''}>${x.n||x}</option>`).join('');
const dateIn=(n,v,l,req=true)=>`<label class="fld">${l}<input type="date" name="${n}" value="${v}" min="${FIRST}" max="${LAST}" ${req?'required':''}></label>`;
const foot=(id,del)=>`<div class="foot">${id?btn(del,id,'Delete','danger'):''}<span class="sp"></span>${btn('close','','Cancel')}<button class="btn pri">Save</button></div>`;
function confirmBox(t,p,yes,fn,danger){ openDlg(`${head(esc(t))}<p>${esc(p)}</p><div class="foot"><span class="sp"></span>${btn('close','','Not now')}<button type="button" class="btn ${danger?'danger':'pri'}" id="yes">${esc(yes)}</button></div>`,d=>{ $('#yes',d).onclick=()=>{ closeDlg(); fn(); }; }); }
function eventDlg(id,date){
  const e=id?Store.get(id):{title:'',date,endDate:'',time:'',end:'',cat:'people',repeat:'none',notes:''}; if(!e) return;
  openDlg(`<form data-form="event" data-arg="${esc(id||'')}">${head(id?'Edit event':'New event')}<label class="fld">Title<input name="title" required maxlength="200" value="${esc(e.title)}" autofocus></label>
   <div class="two">${dateIn('date',e.date,'Date')}${dateIn('endDate',e.endDate,'Last day (optional)',false)}<label class="fld">Starts (optional)<input type="time" name="time" value="${esc(e.time)}"></label><label class="fld">Ends (optional)<input type="time" name="end" value="${esc(e.end)}"></label>
   <label class="fld">Category<select name="cat">${opts(CATS,e.cat)}</select></label><label class="fld">Repeat<select name="repeat">${opts(REPEAT,e.repeat)}</select></label></div>
   <label class="fld">Notes<textarea name="notes" rows="2" maxlength="5000">${esc(e.notes)}</textarea></label>${e.repeat!=='none'?'<p class="hint">Changes apply to every repeat of this event.</p>':''}<p class="err" role="alert"></p>${foot(id,'delOne')}</form>`);
}
function taskDlg(id){ const t=Store.get(id); if(!t) return;
  openDlg(`<form data-form="task" data-arg="${esc(id)}">${head('Edit task')}<label class="fld">Task<input name="title" required maxlength="200" value="${esc(t.title)}"></label><div class="two">${dateIn('date',t.date,'Date')}<label class="fld">Priority<select name="pri">${opts({1:'High',2:'Normal',3:'Low'},String(t.pri))}</select></label></div>${foot(id,'delOne')}</form>`); }
function habitDlg(id){
  const h=id?Store.get(id):{name:'',icon:'⭐',color:'violet',days:[0,1,2,3,4,5,6],target:1,unit:'',start:today()}; if(!h) return;
  const em=['⭐','💧','🚶','🏃','🏋️','🧘','📖','✍️','😴','🥗','🍎','💊','🧹','🪴','🎨','🎸','💰','📵','🙏','❤️']; if(!em.includes(h.icon)) em.unshift(h.icon);
  openDlg(`<form data-form="habit" data-arg="${esc(id||'')}">${head(id?'Edit habit':'New habit')}<label class="fld">Name<input name="name" required maxlength="80" value="${esc(h.name)}" autofocus></label>
   <fieldset class="picks"><legend>Icon</legend>${em.map(x=>`<label><input type="radio" name="icon" value="${esc(x)}" ${x===h.icon?'checked':''}><span>${esc(x)}</span></label>`).join('')}</fieldset>
   <fieldset class="picks col"><legend>Colour</legend>${Object.entries(HCOL).map(([k,c])=>`<label title="${k}"><input type="radio" name="color" value="${k}" aria-label="${k}" ${k===h.color?'checked':''}><span style="background:${c}"></span></label>`).join('')}</fieldset>
   <fieldset class="picks days"><legend>Days</legend>${dows().map(d=>`<label><input type="checkbox" name="days" value="${d}" aria-label="${DOW[d]}" ${h.days.includes(d)?'checked':''}><span>${DOW[d].slice(0,2)}</span></label>`).join('')}</fieldset>
   <div class="two"><label class="fld">Times a day<input type="number" name="target" min="1" max="100" required value="${h.target}"></label><label class="fld">Counted in (optional)<input name="unit" maxlength="20" placeholder="glasses" value="${esc(h.unit)}"></label>${dateIn('start',h.start,'Start date')}</div>
   ${id?'<p class="hint">Changing the days, times or start date also changes past statistics.</p>':''}<p class="err" role="alert"></p>
   <div class="foot">${id?btn('delHabit',id,'Delete','danger')+btn('pause',id,h.archived?'Resume':'Pause'):''}<span class="sp"></span>${id?'':btn('close','','Cancel')}<button class="btn pri">Save</button></div></form>`);
}
function goalDlg(id,period){
  const g=id?Store.get(id):{title:'',period,cat:'growth',why:'',steps:[]}; if(!g) return;
  openDlg(`<form data-form="goal" data-arg="${esc(id||'')}">${head(id?'Edit goal':'New goal')}<label class="fld">Goal<input name="title" required maxlength="200" value="${esc(g.title)}" autofocus></label><div class="two"><label class="fld">When<select name="period">${opts(PERIODS,g.period)}</select></label><label class="fld">Category<select name="cat">${opts(CATS,g.cat)}</select></label></div>
   <label class="fld">Why it matters (optional)<input name="why" maxlength="500" value="${esc(g.why)}"></label><label class="fld">Steps, one per line<textarea name="steps" rows="5">${esc(g.steps.map(s=>s.t).join('\n'))}</textarea></label>${foot(id,'delOne')}</form>`);
}
function searchDlg(){
  openDlg(`${head('Search')}<input type="search" id="q" aria-label="Search plans, goals and journal" placeholder="Events, tasks, training, goals, journal" autofocus><div id="res" aria-live="polite"></div>`,d=>{
    $('#q',d).oninput=e=>{ const q=e.target.value.trim().toLowerCase(), hit=(...a)=>a.some(x=>x&&x.toLowerCase().includes(q)); if(q.length<2){ $('#res').innerHTML=''; return; }
      const out=[...Store.all('event').filter(x=>hit(x.title,x.notes)).map(x=>[x.date,x.title,'Event, '+nice(x.date),'#/day/'+x.date]),...Store.all('task').filter(x=>hit(x.title)).map(x=>[x.date,x.title,'Task, '+nice(x.date),'#/day/'+x.date]),...Store.all('day').filter(x=>hit(x.note,x.good)).map(x=>{ const s=x.id.slice(4), f=hit(x.note)?x.note:x.good, i=f.toLowerCase().indexOf(q); return [s,(i>30?'…':'')+f.slice(Math.max(0,i-30),i+60),'Journal, '+nice(s),'#/day/'+s]; }),...Store.all('workout').filter(x=>hit(x.title,x.notes,...x.sets.map(s=>s.ex))).map(x=>[x.date,x.title||pick(WTYPE,x.type,'other').n,'Training, '+nice(x.date),'#/train/'+x.date]),...Store.all('goal').filter(x=>hit(x.title,x.why,...x.steps.map(s=>s.t))).map(x=>['9',x.title,'Goal, '+pick(PERIODS,x.period,'year'),'#/goals'])].sort((a,b)=>a[0].localeCompare(b[0]));
      $('#res').innerHTML=out.length?`<ul class="list">${out.slice(0,50).map(r=>`<li><a class="hit" href="${esc(r[3])}" data-act="close"><b>${esc(r[1])}</b><small>${esc(r[2])}</small></a></li>`).join('')}</ul>`:'<p class="hint">Nothing found.</p>'; }; });
}
function openAuth(mode){
  const T={in:['Sign in','Sign in'],up:['Create account','Create account'],reset:['Reset password','Send reset link'],newpass:['Choose a new password','Save password']}[mode];
  openDlg(`<form data-form="auth" data-arg="${mode}">${head(T[0])}${mode!=='newpass'?'<label class="fld">Email<input type="email" name="email" autocomplete="email" required autofocus></label>':''}${mode!=='reset'?`<label class="fld">Password<input type="password" name="password" minlength="8" autocomplete="${mode==='in'?'current-password':'new-password'}" required></label>`:''}<p class="err" role="alert"></p>
   <div class="foot">${mode==='in'?btn('auth','reset','Forgot password','link')+btn('auth','up','Create account','link'):mode==='up'?btn('auth','in','I have an account','link'):''}<span class="sp"></span><button class="btn pri">${T[1]}</button></div></form>`);
}

/* ---------- actions ---------- */
const ACT={...ATHLETE_ACT,...SNAP_ACT,
  close:closeDlg, more(){ openDlg(`${head('More')}<div class="moregrid">${NAV.slice(4).map(([k,i,l])=>`<a href="#/${k}" data-act="close">${ic(i)}${l}</a>`).join('')}</div>`); },
  overlay(a){ overlay=a; render(); }, search:searchDlg, auth:openAuth, status(){ if(Sync.state==='guest'||Sync.state==='expired') openAuth('in'); else location.hash='#/settings'; },
  theme(){ const r=document.documentElement, dark=r.dataset.theme?r.dataset.theme==='dark':matchMedia('(prefers-color-scheme:dark)').matches; setTheme(dark?'light':'dark'); render(); },
  event:a=>eventDlg(a), newEvent:a=>eventDlg('',a), task:taskDlg, habit:habitDlg, newHabit:()=>habitDlg(), goal:a=>goalDlg(a), newGoal:a=>goalDlg('',a),
  delOne(a){ remove([a],'Deleted'); },
  delHabit(a){ remove([a,...Store.all('log').filter(l=>l.h===a).map(l=>l.id)],'Habit and its history deleted'); },
  pause(a){ const h=Store.get(a); Store.patch(a,{archived:!h.archived}); closeDlg(); render(); toast(h.archived?'Habit resumed':'Habit paused'); },
  log(a){ step(a,1); }, logDown(a){ step(a,-1); },
  taskDone(a){ Store.patch(a,{done:!Store.get(a).done}); render(); },
  carry(){ const o=overdue(); for(const t of o) Store._write(t.id,'task',{...Store.get(t.id),date:today()}); Store.changed(); render(); toast(`${plural(o.length,'task')} moved to today`,()=>{ for(const {id,...d} of o) Store._write(id,'task',d); Store.changed(); }); },
  mood(a){ const [s,n]=a.split('|'); if(isFuture(s)) return; flush(); Store.patch('day_'+s,{...dayRec(s),mood:dayRec(s).mood===+n?0:+n},'day'); render(); },
  starter(a){ const x=STARTERS[a]; Store.put('habit',{name:x[1],icon:x[0],color:x[2],target:x[3],unit:x[4],days:[0,1,2,3,4,5,6],start:today(),archived:false,made:Date.now()}); render(); },
  step(a){ const i=a.lastIndexOf('|'), id=a.slice(0,i), g=Store.get(id); Store.patch(id,{steps:g.steps.map((s,k)=>k===+a.slice(i+1)?{...s,done:!s.done}:s)}); render(); },
  goalDone(a){ Store.patch(a,{done:!Store.get(a).done}); render(); },
  syncNow:()=>Sync.run().then(()=>render()), signOut:()=>Sync.signOut(), print(){ location.hash='#/year'; setTimeout(()=>print(),200); },
  export(){ flush(); const b=new Blob([JSON.stringify({app:'planner-2027',version:1,exported:new Date().toISOString(),records:Object.values(Store.recs).filter(r=>!r.d).map(({id,kind,data})=>({id,kind,data}))},null,1)],{type:'application/json'}), l=document.createElement('a'); l.href=URL.createObjectURL(b); l.download=`planner-2027-${realToday()}.json`; l.click(); setTimeout(()=>URL.revokeObjectURL(l.href),5000); toast('Backup saved to your downloads'); },
};
function step(a,by){
  const i=a.lastIndexOf('|'), hid=a.slice(0,i), s=a.slice(i+1), h=Store.get(hid); if(!h||isFuture(s)) return;
  const n=logN({id:hid},s), v=by<0?Math.max(0,n-1):n>=h.target?0:n+1;
  Store.put('log',{h:hid,date:s,n:v},`log_${hid}_${s}`); render();
}
function setTheme(t){ const r=document.documentElement; if(t) r.dataset.theme=t; else delete r.dataset.theme; try{ t?localStorage.setItem('planner27:theme',t):localStorage.removeItem('planner27:theme'); }catch{} }

document.addEventListener('click',e=>{ const b=e.target.closest('[data-act]'); if(b&&!b.disabled) ACT[b.dataset.act]?.(b.dataset.arg); });

/* typed fields save themselves, shortly after the last key press */
let draft={};
function flush(){
  clearTimeout(saveT); const d=draft; draft={};
  for(const [k,v] of Object.entries(d)){ const [f,a]=k.split('|');
    if(f==='focus') Store.patch('month_'+a,{focus:v},'month');
    else if(f==='name') Store.patch('settings',{...settings(),name:v},'settings');
    else Store.patch('day_'+a,{...dayRec(a),[f]:v},'day'); }
}
document.addEventListener('input',e=>{ const f=e.target.dataset.save; if(!f) return; draft[f+'|'+(e.target.dataset.arg||'')]=e.target.value; clearTimeout(saveT); saveT=setTimeout(flush,500); });
addEventListener('pagehide',flush); document.addEventListener('visibilitychange',()=>{ if(document.hidden) flush(); });

document.addEventListener('change',async e=>{ const k=e.target.dataset.change, v=e.target.value; if(!k) return;
  if(k==='theme') setTheme(v);
  if(k==='wtype') sessionFields(v);
  if(k==='snapFile'){ const f=e.target.files[0]; e.target.value=''; snapFile(f); }
  if(k==='weekStart'){ flush(); Store.patch('settings',{...settings(),weekStart:+v},'settings'); }
  if(k==='import'){ const f=e.target.files[0]; e.target.value=''; if(!f) return; let rs;
    try{ const j=JSON.parse(await f.text()); if(j.app!=='planner-2027'||!Array.isArray(j.records)) throw 0; rs=j.records.map(cleanRecord).filter(Boolean); }catch{ toast('That file is not a backup from this planner'); return; }
    confirmBox('Restore this backup?',`${plural(rs.length,'item')} from the file will be added. Where you have a newer version of the same item, the backup replaces it.`,'Restore',()=>{ Store.revive(rs); renderAll(); toast('Backup restored'); }); }
});

document.addEventListener('submit',async e=>{
  const f=e.target, k=f.dataset.form; if(!k) return; e.preventDefault();
  const d=new FormData(f), v=n=>String(d.get(n)??'').trim(), id=f.dataset.arg, err=m=>{ $('.err',f).textContent=m; };
  if(k==='auth') return authSubmit(f,id,v,d,err);
  if(k==='quickTask'){ if(!v('title')) return; Store.put('task',{title:v('title'),date:id,pri:+v('pri'),cat:'home',done:false,made:Date.now()}); f.reset(); render(); $('.quick input').focus(); return; }
  const F=ATHLETE_FORM[k]||SNAP_FORM[k]; if(F){ const m=F(v,d,id,err); if(m){ if($('#dlg').open) closeDlg(); render(); toast(m); } return; }
  if((k==='habit'?v('name'):v('title'))===''){ return; }
  if(k==='event'){
    if(v('endDate')&&v('endDate')<v('date')) return err('The last day is before the first day.');
    if(v('endDate')>v('date')&&v('repeat')!=='none') return err('An event over several days cannot repeat. Clear the last day or the repeat.');
    if(v('end')&&!v('time')) return err('Add a start time as well.');
    if(v('end')&&v('end')<=v('time')&&!(v('endDate')>v('date'))) return err('The end time is not after the start time.');
    const x={title:v('title'),date:v('date'),endDate:v('endDate')>v('date')?v('endDate'):'',time:v('time'),end:v('end'),cat:v('cat'),repeat:v('repeat'),notes:v('notes')}; id?Store.patch(id,x):Store.put('event',x);
  }
  if(k==='task') Store.patch(id,{title:v('title'),date:v('date'),pri:+v('pri')});
  if(k==='habit'){ const days=d.getAll('days').map(Number); if(!days.length) return err('Choose at least one day.'); const x={name:v('name'),icon:v('icon'),color:v('color'),days,target:+v('target'),unit:v('unit'),start:v('start')}; id?Store.patch(id,x):Store.put('habit',{...x,archived:false,made:Date.now()}); }
  if(k==='goal'){ const old=id?Store.get(id).steps:[], used=new Set(), steps=v('steps').split('\n').map(s=>s.trim().slice(0,200)).filter(Boolean).slice(0,100).map(t=>{ const i=old.findIndex((o,n)=>o.t===t&&!used.has(n)); if(i>=0) used.add(i); return {t,done:i>=0&&old[i].done}; });
    const x={title:v('title'),period:v('period'),cat:v('cat'),why:v('why'),steps}; id?Store.patch(id,x):Store.put('goal',{...x,done:false,made:Date.now()}); }
  closeDlg(); render(); toast('Saved');
});
async function authSubmit(f,mode,v,d,err){
  const b=$('.btn.pri',f), sb=Sync.sb, email=v('email'), password=String(d.get('password')||''), back=location.origin+location.pathname; b.disabled=true; err('');
  try{
    const r=mode==='in'?await sb.auth.signInWithPassword({email,password}):mode==='up'?await sb.auth.signUp({email,password,options:{emailRedirectTo:back}}):mode==='reset'?await sb.auth.resetPasswordForEmail(email,{redirectTo:back}):await sb.auth.updateUser({password});
    if(r.error) throw r.error;
    if(mode==='up'&&!r.data.session) openDlg(`${head('Check your email')}<p>Open the link sent to ${esc(email)} to finish creating your account, then sign in.</p>`);
    else if(mode==='reset') openDlg(`${head('Check your email')}<p>If ${esc(email)} has an account, a reset link is on its way.</p>`);
    else { if($('form[data-form=auth]')) closeDlg(); toast(mode==='newpass'?'Password saved':'Signed in'); }
  }catch(x){ err(x.message==='Invalid login credentials'?'That email and password do not match an account.':x.name==='AuthRetryableFetchError'?'Could not reach the server. Check your connection and try again.':x.message||'Something went wrong. Try again.'); b.disabled=false; }
}

document.addEventListener('keydown',e=>{
  if(e.ctrlKey||e.metaKey||e.altKey||$('#dlg').open||/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
  const k=e.key.toLowerCase(), to={o:'home',r:'recovery',w:'train',f:'fuel',t:'day/'+today(),y:'year',m:'month',h:'habits'}[k];
  if(to) location.hash='#/'+to;
  else if(k==='n'){ e.preventDefault(); eventDlg('',route.v==='day'?route.a:today()); }
  else if(k==='/'){ e.preventDefault(); searchDlg(); }
  else if((k==='arrowleft'||k==='arrowright')&&!e.target.closest?.('.hscroll')){ const n=k==='arrowleft'?-1:1;
    if(route.v==='train'){ const s=addDays(route.a,7*n); if(inSpan(addDays(s,3))) location.hash='#/train/'+s; }
    else if(route.v==='fuel'){ const s=addDays(route.a,n); if(inSpan(s)&&s<=aToday()) location.hash='#/fuel/'+s; }
    else if(route.v==='day'){ const s=addDays(route.a,n); if(inYear(s)) location.hash='#/day/'+s; }
    else if(typeof route.a==='number'&&route.a+n>=0&&route.a+n<12) location.hash=`#/${route.v}/${route.a+n+1}`; }
});

/* tooltips for charts and calendar days */
function tip(e){ const t=$('#tip'), b=e.target.closest?.('[data-tip]'); if(!b){ t.hidden=true; return; } t.textContent=b.dataset.tip; t.hidden=false; const r=b.getBoundingClientRect(), w=t.offsetWidth; t.style.left=Math.max(6,Math.min(innerWidth-w-6,r.left+r.width/2-w/2))+'px'; t.style.top=(r.top>44?r.top-t.offsetHeight-6:r.bottom+6)+'px'; }
document.addEventListener('pointerover',tip); document.addEventListener('focusin',tip); addEventListener('scroll',()=>{ $('#tip').hidden=true; },true);

/* sample year, kept in memory only */
function seedDemo(){
  let q=7; const rnd=()=>(q=(q*16807)%2147483647)/2147483647, add=(k,d,id=uid())=>{ Store.recs[id]={id,kind:k,data:d,u:1,d:false,p:0}; return id; };
  const H=[['🥗','Eat fruit and veg','blue',5,'portions',.8],['🚶','Walk 30 minutes','green',1,'',.72],['📖','Read 10 pages','violet',1,'',.64],['🧘','Meditate','pink',1,'',.5],['🧹','Tidy for 10 minutes','orange',1,'',.6]];
  H.forEach((h,i)=>{ const id='demo'+i, days=i===4?[1,3,6]:i===1?[1,2,3,4,5]:[0,1,2,3,4,5,6]; add('habit',{icon:h[0],name:h[1],color:h[2],target:h[3],unit:h[4],days,start:FIRST,archived:false,made:i},id);
    for(const s of ALL_DAYS){ if(s>today()) break; const p=Math.min(.97,h[5]+mOf(s)*.025-(dow(s)%6?0:.15)), ok=s>='2027-08-10'&&s<today()?i<3:rnd()<p; const n=ok?h[3]:h[3]>1?Math.floor(rnd()*h[3]):0; if(n) add('log',{h:id,date:s,n},`log_${id}_${s}`); } });
  for(const s of ALL_DAYS){ if(s>today()) break; if(rnd()<.85){ const x=rnd()+mOf(s)*.02; add('day',{mood:x<.06?1:x<.18?2:x<.42?3:x<.8?4:5,note:s==='2027-08-18'?'Long evening walk by the lake. Finished the last chapter and started planning the September trip.':s==='2027-08-15'?'Quiet Sunday. Cooked for everyone and called two old friends.':'',good:s==='2027-08-18'?'The first cool evening in weeks':''},'day_'+s); } }
  [['Mum’s birthday','2027-08-21','people',''],['Dentist','2027-08-19','health','10:30'],['Dinner with Asha','2027-08-19','people','19:00'],['Pay rent','2027-01-01','money','','monthly'],['Yoga class','2027-01-06','health','18:00','weekly'],['Concert','2027-08-27','fun','20:00'],['Weekend in the hills','2027-09-10','fun','','none','2027-09-12'],['Cousin’s wedding','2027-11-20','people','','none','2027-11-22'],['Year-end trip','2027-12-23','fun','','none','2027-12-30'],['Spring clean','2027-03-20','home',''],['Photography course','2027-04-10','growth','11:00']].forEach(e=>add('event',{title:e[0],date:e[1],cat:e[2],time:e[3],end:'',repeat:e[4]||'none',endDate:e[5]||'',notes:''}));
  [['Book hotel for September',1,0,'2027-08-19'],['Buy birthday present',1,0,'2027-08-19'],['Water the plants',2,1,'2027-08-19'],['Sort old photos',3,0,'2027-08-19'],['Renew library card',2,0,'2027-08-17'],['Fix kitchen tap',2,1,'2027-08-16']].forEach((x,i)=>add('task',{title:x[0],pri:x[1],done:!!x[2],date:x[3],cat:'home',made:i}));
  [['Read 24 books','year','growth',['6 books','12 books','18 books','24 books'],2],['Save an emergency fund','year','money',['One month','Two months','Three months'],2],['Run a 10K','q3','health',['Run 3 km','Run 5 km','Run 8 km','Race day'],3],['Learn to swim','q2','health',['Find a class','Finish beginner level'],2],['Repaint the living room','q4','home',['Choose colour','Buy paint','Paint'],0]].forEach((g,i)=>add('goal',{title:g[0],period:g[1],cat:g[2],why:'',steps:g[3].map((t,n)=>({t,done:n<g[4]})),done:g[4]===g[3].length,made:i}));
  add('month',{focus:'Slow evenings, early mornings'},'month_7'); add('month',{focus:'Take the trip'},'month_8');
  seedAthlete(add,rnd);
  Store._by=null;
}

/* ---------- start ---------- */
if(DEMO){ Store.load('demo'); seedDemo(); } else { Whoop.capture(); Sync.init(); }
addEventListener('hashchange',go);
addEventListener('storage',e=>{ if(!DEMO&&e.key===Store.key()){ const x=Store.read(Store.owner); for(const r of Object.values(x.recs||{})){ const c=Store.recs[r.id]; if(!c||r.u>c.u||(r.u===c.u&&!r.p)) Store.recs[r.id]=r; } Store._by=null; renderWhenIdle(); } });
let shown=aToday(); setInterval(()=>{ if(shown!==aToday()){ shown=aToday(); renderWhenIdle(); } },30000);
renderNav(); renderTop(); go();
if('serviceWorker' in navigator&&location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(()=>{});
