'use strict';
const ICON = {
  home:'<path d="M3 13h4l3-8 4 14 3-6h4"/>', recovery:'<path d="M12 20S4 15 4 9a4.2 4.2 0 018-2 4.2 4.2 0 018 2c0 6-8 11-8 11z"/>', train:'<path d="M3 9v6M6.5 6v12M17.5 6v12M21 9v6M6.5 12h11"/>', fuel:'<path d="M12 3s6 6.5 6 11a6 6 0 01-12 0c0-4.5 6-11 6-11z"/>',
  today:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/><circle cx="12" cy="15.5" r="1.5" fill="currentColor"/>',
  year:'<rect x="3" y="3" width="7.5" height="7.5" rx="2"/><rect x="13.5" y="3" width="7.5" height="7.5" rx="2"/><rect x="3" y="13.5" width="7.5" height="7.5" rx="2"/><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="2"/>',
  month:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4M9 10v11M15 10v11M3 15.5h18"/>',
  habits:'<circle cx="12" cy="12" r="9"/><path d="M8 12.5l3 3 5.5-6"/>',
  goals:'<path d="M5 21V4M5 4h13l-3 4.5 3 4.5H5"/>',
  journal:'<path d="M5 4a2 2 0 012-2h12v20H7a2 2 0 01-2-2zM9 7h6M9 11h6"/>',
  stats:'<path d="M4 21V11M10 21V4M16 21v-7M21 21H3"/>',
  settings:'<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="3"/><circle cx="8" cy="17" r="3"/>',
  search:'<circle cx="11" cy="11" r="7"/><path d="M16.5 16.5L21 21"/>', sun:'<circle cx="12" cy="12" r="9"/><path d="M12 3v18a9 9 0 000-18z" fill="currentColor"/>',
  plus:'<path d="M12 5v14M5 12h14"/>', left:'<path d="M15 5l-7 7 7 7"/>', right:'<path d="M9 5l7 7-7 7"/>', x:'<path d="M6 6l12 12M18 6L6 18"/>', check:'<path d="M5 12.5l4.5 4.5L19 7"/>', edit:'<path d="M4 20l1-4L16 5l3 3L8 19z"/>', more:'<path d="M4 7h16M4 12h16M4 17h16"/>',
};
const ic = n => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${ICON[n]}</svg>`;
// The first four also sit in the phone's bottom bar.
const NAV = [['home','home','Dashboard'],['train','train','Train'],['fuel','fuel','Fuel'],['habits','habits','Habits'],['recovery','recovery','Recovery'],['day','today','Day'],['month','month','Month'],['year','year','Year'],['goals','goals','Goals'],['journal','journal','Journal'],['stats','stats','Stats'],['settings','settings','Settings']];

// Each month's emblem has as many petals as the month's number.
function emblem(m){
  const n=m+1; let p='';
  if(n===1) p='<circle cx="50" cy="50" r="34"/>';
  else for(let i=0;i<n;i++){
    const w=Math.min(17,Math.sin(Math.PI/n)*29), kind=m%4;
    const s= kind===0?`<ellipse cx="50" cy="26" rx="${w*.86}" ry="21"/>`:kind===1?`<path d="M50 48L${50-w} 22A${w} ${w} 0 0 1 ${50+w} 22Z"/>`:kind===2?`<circle cx="50" cy="${50-32}" r="${w*.95}"/><path d="M50 50L${50-w*.5} 24H${50+w*.5}Z"/>`:`<path d="M50 3L${50+w*.9} 27L50 48L${50-w*.9} 27Z"/>`;
    p+=`<g transform="rotate(${360/n*i} 50 50)">${s}</g>`;
  }
  return `<svg class="emblem" viewBox="0 0 100 100" aria-hidden="true">${p}</svg>`;
}
const mv = m => `--c:${THEME[m].c};--on:${THEME[m].on}`;
const btn = (act,arg,label,cls='') => `<button type="button" class="btn ${cls}" data-act="${act}" data-arg="${esc(arg)}">${label}</button>`;
const icon = (act,arg,label,i,cls='') => `<button type="button" class="ib ${cls}" data-act="${act}" data-arg="${esc(arg)}" aria-label="${esc(label)}" title="${esc(label)}">${ic(i)}</button>`;
const dows = () => { const w=settings().weekStart; return Array.from({length:7},(_,i)=>(i+w)%7); };
const lead = m => (dow(iso(m,1))-settings().weekStart+7)%7;
const empty = (t,b='') => `<div class="empty"><p>${t}</p>${b}</div>`;
const catDot = c => `<i class="dot" style="background:${pick(CATS,c,'fun').c}"></i>`;
const clock = t => { if(!t) return ''; const [h,m]=t.split(':'); return `${h%12||12}${m==='00'?'':':'+m} ${h<12?'am':'pm'}`; };
let overlay='plans';

function hero(m,title,sub,left='',right='',cls=''){
  return `<section class="hero ${cls}" style="${mv(m)}">${emblem(m)}<div class="hero-t">${left}<div><h1>${title}</h1>${sub?`<p>${sub}</p>`:''}</div>${right}</div></section>`;
}
function preNote(){
  const r=realToday();
  if(r<FIRST){ const n=Math.round((dt(FIRST)-dt(r))/864e5); return `<p class="note"><b>${n===1?'1 day':n+' days'} until 2027.</b> Add your habits, goals and dates now. You can start ticking habits on 1 January.</p>`; }
  return '';
}

/* ---------- year ---------- */
function vYear(){
  const hs=habits(), t=today(), order=dows();
  const marks={}; // event days, worked out once
  if(overlay==='plans') for(const s of ALL_DAYS){ const e=eventsOn(s), k=Store.all('task').some(x=>x.date===s&&!x.done); if(e.length||k) marks[s]={c:[...new Set([...e.map(x=>pick(CATS,x.cat,'fun').c),...(k?['var(--mute)']:[])])].slice(0,3),n:[...e.map(x=>x.title),...(k?['open tasks']:[])].join(', ')}; }
  const cards=MONTHS.map((name,m)=>{
    let d='<i></i>'.repeat(lead(m));
    for(let i=1;i<=daysIn(m);i++){
      const s=iso(m,i); let st='',cls='',tip='',mark='';
      if(overlay==='plans'&&marks[s]){ mark=`<u>${marks[s].c.map(c=>`<s style="background:${c}"></s>`).join('')}</u>`; tip=marks[s].n; }
      if(overlay==='habits'&&!isFuture(s)){ const r=dayPct(s,hs); if(r.due){ cls='h'+Math.ceil(r.pct*4); tip=`${r.done} of ${r.due} habits`; } }
      if(overlay==='mood'){ const x=dayRec(s).mood; if(MOODS[x]){ st=`background:${MOODS[x].c};color:${x===1||x===5?'#fff':'#1b1524'}`; tip=MOODS[x].n; } }
      d+=`<a href="#/day/${s}" class="${cls}${s===t?' now':''}" style="${st}" aria-label="${nice(s)}${tip?': '+esc(tip):''}" ${tip?`data-tip="${nice(s)}: ${esc(tip)}"`:''}>${i}${mark}</a>`;
    }
    const f=Store.get('month_'+m)?.focus;
    return `<section class="mcard" style="${mv(m)}"><a class="mhead" href="#/month/${m+1}"><h2>${name}</h2>${emblem(m)}${f?`<p>${esc(f)}</p>`:''}</a>
      <div class="mini"><div class="mdow" aria-hidden="true">${order.map(x=>`<b>${DOW[x][0]}</b>`).join('')}</div><div class="mdays">${d}</div></div></section>`;
  }).join('');
  const key=overlay==='mood'?MOODS.slice(1).map(x=>`<span><i class="sw" style="background:${x.c}"></i>${x.n}</span>`).join(''):
    overlay==='habits'?'<span>None done</span><i class="sw h0"></i><i class="sw h1"></i><i class="sw h2"></i><i class="sw h3"></i><i class="sw h4"></i><span>All done</span>':
    Object.values(CATS).map(c=>`<span><i class="dot" style="background:${c.c}"></i>${c.n}</span>`).join('')+'<span><i class="dot" style="background:var(--mute)"></i>Tasks</span>';
  const nm=settings().name;
  return `<div class="yhead"><h1>${nm?esc(nm)+(/s$/i.test(nm)?'’ ':'’s '):''}2027</h1><div class="seg" role="group" aria-label="Show on calendar">${[['plans','Plans'],['habits','Habits'],['mood','Mood']].map(([k,l])=>`<button type="button" data-act="overlay" data-arg="${k}" aria-pressed="${overlay===k}">${l}</button>`).join('')}</div></div>
    ${preNote()}<div class="key">${key}</div><div class="ygrid">${cards}</div>`;
}

/* ---------- month ---------- */
function vMonth(m){
  const t=today(); let c='<div class="cell off"></div>'.repeat(lead(m)); const hs=habits();
  for(let i=1;i<=daysIn(m);i++){
    const s=iso(m,i), ev=eventsOn(s), ts=tasksOn(s), all=[...ev.map(e=>`<button type="button" class="chip" style="--k:${pick(CATS,e.cat,'fun').c}" data-act="event" data-arg="${esc(e.id)}">${e.time?`<small>${clock(e.time)}</small> `:''}${esc(e.title)}</button>`),...ts.map(x=>`<span class="chip task${x.done?' done':''}">${esc(x.title)}</span>`)];
    const r=isFuture(s)?{due:0}:dayPct(s,hs), md=MOODS[dayRec(s).mood];
    c+=`<div class="cell${s===t?' now':''}"><div class="ctop"><a href="#/day/${s}" aria-label="${nice(s,1)}${all.length?', '+plural(all.length,'plan'):''}">${i}</a><span>${md?`<span title="${md.n}">${md.e}</span>`:''}${r.due?`<small title="Habits done">${r.done}/${r.due}</small>`:''}</span></div>
      <div class="chips">${all.slice(0,3).join('')}${all.length>3?`<a class="morel" href="#/day/${s}">${all.length-3} more</a>`:''}</div>${all.length?`<a class="dots" href="#/day/${s}" tabindex="-1" aria-hidden="true">${[...ev.map(e=>catDot(e.cat)),...ts.map(()=>'<i class="dot"></i>')].slice(0,4).join('')}</a>`:''}
      <button type="button" class="cadd" data-act="newEvent" data-arg="${s}" aria-label="Add event on ${nice(s)}">${ic('plus')}</button></div>`;
  }
  c+='<div class="cell off"></div>'.repeat((7-(lead(m)+daysIn(m))%7)%7);
  const f=Store.get('month_'+m)?.focus||'';
  return hero(m,MONTHS[m],'',m?`<a class="ib" href="#/month/${m}" aria-label="Previous month">${ic('left')}</a>`:'<span class="ib ghost"></span>',m<11?`<a class="ib" href="#/month/${m+2}" aria-label="Next month">${ic('right')}</a>`:'<span class="ib ghost"></span>')+
  `<div class="bar" style="${mv(m)}"><label class="focus">Focus this month<input data-save="focus" data-arg="${m}" maxlength="200" value="${esc(f)}" placeholder="One thing that matters most"></label>${btn('newEvent',m===mOf(t)?t:iso(m,1),ic('plus')+'Add event','pri')}</div>
  <div class="cal" style="${mv(m)}">${dows().map(x=>`<div class="cdow"><abbr title="${DOW[x]}">${DOW[x].slice(0,3)}</abbr></div>`).join('')}${c}</div>`;
}

/* ---------- day ---------- */
function habitRow(h,s){
  const n=logN(h,s), done=n>=h.target, future=isFuture(s), st=streaks(h).now;
  return `<li class="hrow${done?' done':''}" style="--k:${pick(HCOL,h.color,'violet')}"><span class="hico" aria-hidden="true">${esc(h.icon)}</span><span class="hname">${esc(h.name)}<small>${h.target>1?`${n} of ${h.target} ${esc(h.unit)}`:''}${st>1?`${h.target>1?', ':''}${st} in a row`:''}</small></span>
    ${h.target>1?`<button type="button" class="ib sm" data-act="logDown" data-arg="${esc(h.id)}|${s}" ${future||!n?'disabled':''} aria-label="One less ${esc(h.name)}">−</button>`:''}
    <button type="button" class="tick" data-act="log" data-arg="${esc(h.id)}|${s}" ${future?'disabled':''} aria-pressed="${done}" aria-label="${esc(h.name)}${h.target>1?`, add one, ${n} of ${h.target}`:''}" style="--p:${Math.min(1,n/h.target)}">${done?ic('check'):h.target>1?'+1':''}</button></li>`;
}
function taskRow(t,when){
  return `<li class="trow p${t.pri}${t.done?' done':''}"><button type="button" class="box" data-act="taskDone" data-arg="${esc(t.id)}" aria-pressed="${t.done}" aria-label="Done: ${esc(t.title)}">${t.done?ic('check'):''}</button>
    <button type="button" class="ttl" data-act="task" data-arg="${esc(t.id)}">${esc(t.title)}${when?`<small class="sub">${nice(t.date)}</small>`:''}</button>${t.pri===1?'<span class="tag">High</span>':t.pri===3?'<span class="tag low">Low</span>':''}</li>`;
}
const quickTask=(s,label='Add a task')=>`<form class="quick" data-form="quickTask" data-arg="${s}"><input name="title" maxlength="200" placeholder="${label}" aria-label="${label}" autocomplete="off" required><select name="pri" aria-label="Priority"><option value="1">High</option><option value="2" selected>Normal</option><option value="3">Low</option></select><button class="btn pri">Add</button></form>`;
function tasksPanel(s){
  const ts=tasksOn(s), od=s===today()?overdue():[];
  return `<section class="panel"><div class="ph"><h2>Tasks</h2>${ts.length?`<span>${ts.filter(t=>t.done).length} of ${ts.length} done</span>`:''}</div>
      ${od.length?`<div class="over"><span>${plural(od.length,'task')} left from earlier days</span>${btn('carry','','Move to today','sm')}</div>`:''}
      <ul class="list">${ts.map(t=>taskRow(t)).join('')}</ul>${quickTask(s)}</section>`;
}
const moodRow=(s,d)=>`<div class="moods" role="group" aria-label="Mood">${MOODS.slice(1).map((x,i)=>`<button type="button" data-act="mood" data-arg="${s}|${i+1}" aria-pressed="${d.mood===i+1}" style="--k:${x.c}"><span aria-hidden="true">${x.e}</span>${x.n}</button>`).join('')}</div>`;
function vDay(s){
  const m=mOf(s), ev=eventsOn(s), hs=habits().filter(h=>isDue(h,s)), r=isFuture(s)?{due:0}:dayPct(s,hs), d=dayRec(s), later=isFuture(s), any=habits().length;
  const nav=(x,l,i)=>inYear(x)?`<a class="ib" href="#/day/${x}" aria-label="${l}">${ic(i)}</a>`:'<span class="ib ghost"></span>';
  return hero(m,`<span class="big">${dOf(s)}</span> ${DOW[dow(s)]}`,`<a href="#/month/${m+1}">${MONTHS[m]} 2027</a>, day ${doy(s)} of 365${s===FIRST&&later?'. You are planning ahead.':''}`,nav(addDays(s,-1),'Previous day','left'),nav(addDays(s,1),'Next day','right'),'day')+(s===today()?preNote():'')+
  `<div class="cols" style="${mv(m)}"><div>
    ${tasksPanel(s)}
    <section class="panel"><div class="ph"><h2>Events</h2>${btn('newEvent',s,ic('plus')+'Add event','sm')}</div>
      ${ev.length?`<ul class="list">${ev.map(e=>`<li><button type="button" class="erow" style="--k:${pick(CATS,e.cat,'fun').c}" data-act="event" data-arg="${esc(e.id)}"><span class="when">${e.time?clock(e.time)+(e.end?`<small>to ${clock(e.end)}</small>`:''):'All day'}</span><span><b>${esc(e.title)}</b><small>${pick(CATS,e.cat,'fun').n}${e.repeat!=='none'?', '+pick(REPEAT,e.repeat,'none').toLowerCase():e.endDate?`, until ${nice(e.endDate)}`:''}</small>${e.notes?`<small>${esc(e.notes)}</small>`:''}</span></button></li>`).join('')}</ul>`:empty('Nothing planned.')}</section>
  </div><div>
    <section class="panel"><div class="ph"><h2>Habits</h2>${r.due?`<span>${r.done} of ${r.due} done</span>`:''}</div>
      ${hs.length?`<ul class="list">${hs.map(h=>habitRow(h,s)).join('')}</ul>${later?'<p class="hint">You can tick these when the day comes.</p>':''}`:any?empty('No habits are due on this day.'):empty('No habits yet.','<a class="btn pri" href="#/habits">Set up habits</a>')}</section>
    <section class="panel"><div class="ph">${later?'<h2>Notes for this day</h2>':'<h2>Mood and journal</h2>'}</div>
      ${later?'<p class="hint">Mood and journal open when the day comes. You can leave yourself a note now.</p>':moodRow(s,d)}
      ${later&&!d.good?'':`<label class="fld">One good thing<input data-save="good" data-arg="${s}" maxlength="500" value="${esc(d.good)}"></label>`}
      <label class="fld">Notes<textarea data-save="note" data-arg="${s}" rows="6" maxlength="50000">${esc(d.note)}</textarea></label></section>
  </div></div>`;
}

/* ---------- habits ---------- */
const STARTERS=[['🥗','Eat fruit and veg','blue',5,'portions'],['🚶','Walk 30 minutes','green',1,''],['📖','Read 10 pages','violet',1,''],['😴','In bed by 11','teal',1,''],['🧘','Meditate','pink',1,''],['🧹','Tidy for 10 minutes','orange',1,'']];
function vHabits(m){
  const hs=habits(), arch=habits(true), t=today(), n=daysIn(m);
  const have=new Set([...hs,...arch].map(h=>h.name));
  const st=STARTERS.map((x,i)=>have.has(x[1])?'':`<button type="button" class="btn" data-act="starter" data-arg="${i}">${x[0]} ${x[1]}</button>`).join('');
  const grid=hs.length?`<div class="hscroll" tabindex="0" role="region" aria-label="Habit grid for ${MONTHS[m]}"><table class="hgrid"><thead><tr><th scope="col" class="stick">Habit</th>${Array.from({length:n},(_,i)=>`<th scope="col" class="${iso(m,i+1)===t?'now':''}"><small>${DOW[dow(iso(m,i+1))][0]}</small>${i+1}</th>`).join('')}<th scope="col">Month</th><th scope="col">Streak</th><th scope="col">Best</th></tr></thead><tbody>
    ${hs.map(h=>{ const k=streaks(h), p=rangePct(iso(m,1),iso(m,n),[h]);
      return `<tr style="--k:${pick(HCOL,h.color,'violet')}"><th scope="row" class="stick"><button type="button" class="hedit" data-act="habit" data-arg="${esc(h.id)}"><span aria-hidden="true">${esc(h.icon)}</span><span>${esc(h.name)}</span></button></th>${Array.from({length:n},(_,i)=>{ const s=iso(m,i+1), v=logN(h,s), dn=v>=h.target;
        return `<td>${isDue(h,s)?`<button type="button" class="hc" data-act="log" data-arg="${esc(h.id)}|${s}" ${isFuture(s)?'disabled':''} aria-pressed="${dn}" aria-label="${esc(h.name)}, ${nice(s)}${h.target>1?`, ${v} of ${h.target}`:''}" style="--p:${Math.min(1,v/h.target)}">${dn?ic('check'):h.target>1&&v?v:''}</button>`:'<span class="rest" title="Not due"></span>'}</td>`; }).join('')}
        <td class="num">${p.pct===null?'–':Math.round(p.pct*100)+'%'}</td><td class="num">${k.now}</td><td class="num">${k.best}</td></tr>`; }).join('')}</tbody></table></div>`:'';
  return hero(m,'Habits',`${MONTHS[m]} 2027`,m?`<a class="ib" href="#/habits/${m}" aria-label="Previous month">${ic('left')}</a>`:'<span class="ib ghost"></span>',m<11?`<a class="ib" href="#/habits/${m+2}" aria-label="Next month">${ic('right')}</a>`:'<span class="ib ghost"></span>')+preNote()+
  `<div style="${mv(m)}"><div class="bar"><p>${hs.length?'Tap a square to tick it off. Tap the habit name to edit it.':'Pick a few habits to start with, or make your own.'}</p>${btn('newHabit','',ic('plus')+'New habit','pri')}</div>
  ${grid}${st?`<section class="panel starters"><h2>${hs.length?'More ideas':'Ideas to start with'}</h2><div class="row">${st}</div></section>`:''}
  ${arch.length?`<section class="panel"><h2>Paused habits</h2><div class="row">${arch.map(h=>btn('habit',h.id,`${esc(h.icon)} ${esc(h.name)}`)).join('')}</div></section>`:''}</div>`;
}

/* ---------- goals ---------- */
function vGoals(){
  const gs=Store.all('goal').sort(byMade), m=mOf(today());
  const card=g=>{ const p=goalPct(g), k=pick(CATS,g.cat,'growth').c;
    return `<article class="goal${g.done?' done':''}" style="--k:${k}"><div class="ph"><div><small>${catDot(g.cat)}${pick(CATS,g.cat,'growth').n}</small><h3>${esc(g.title)}</h3></div>${icon('goal',g.id,'Edit goal: '+g.title,'edit')}</div>${g.why?`<p class="why">${esc(g.why)}</p>`:''}
      <div class="meter" role="progressbar" aria-label="Progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(p*100)}"><i style="width:${p*100}%"></i></div>
      <ul class="list">${g.steps.map((s,i)=>`<li class="trow${s.done?' done':''}"><button type="button" class="box" data-act="step" data-arg="${esc(g.id)}|${i}" aria-pressed="${s.done}" aria-label="Done: ${esc(s.t)}">${s.done?ic('check'):''}</button><span class="ttl">${esc(s.t)}</span></li>`).join('')}</ul>
      <div class="ph"><span>${g.steps.length?`${g.steps.filter(s=>s.done).length} of ${plural(g.steps.length,'step')}`:g.done?'Finished':'No steps yet'}</span>${btn('goalDone',g.id,g.done?'Reopen':'Mark finished','sm')}</div></article>`; };
  return hero(m,'Goals',gs.length?`${gs.filter(g=>g.done).length} of ${gs.length} finished`:'What do you want from 2027?')+`<div style="${mv(m)}">
    ${Object.entries(PERIODS).map(([k,l])=>{ const x=gs.filter(g=>g.period===k); return `<section class="gsec"><div class="ph"><h2>${l}</h2>${btn('newGoal',k,ic('plus')+'Add goal','sm')}</div>${x.length?`<div class="ggrid">${x.map(card).join('')}</div>`:'<p class="hint">No goals here yet.</p>'}</section>`; }).join('')}</div>`;
}

/* ---------- journal ---------- */
function vJournal(){
  const t=today(), m=mOf(t), es=Store.all('day').map(d=>({...d,s:d.id.slice(4)})).filter(d=>inYear(d.s)&&(d.note||d.good)).sort((a,b)=>b.s.localeCompare(a.s));
  let px=`<span></span>${MONTHS.map(x=>`<b title="${x}">${x[0]}</b>`).join('')}`;
  for(let d=1;d<=31;d++){ px+=`<b>${d%5===0||d===1?d:''}</b>`; for(let k=0;k<12;k++){ if(d>daysIn(k)){ px+='<i></i>'; continue; } const s=iso(k,d), x=MOODS[dayRec(s).mood]; px+=`<a href="#/day/${s}" tabindex="${x?0:-1}" style="${x?'background:'+x.c:''}" aria-label="${nice(s)}: ${x?x.n:'no mood'}" data-tip="${nice(s)}: ${x?x.n:'no mood logged'}"></a>`; } }
  return hero(m,'Journal',es.length?plural(es.length,'entry').replace('entrys','entries'):'A few lines a day')+`<div class="cols jr" style="${mv(m)}"><div><div class="bar"><p></p>${isFuture(t)?'<span class="hint">Your journal opens on 1 January.</span>':`<a class="btn pri" href="#/day/${t}">Write today’s entry</a>`}</div>
    ${es.length?es.map(d=>`<a class="entry" href="#/day/${d.s}"><h3>${nice(d.s,1)}${MOODS[d.mood]?` <span title="${MOODS[d.mood].n}">${MOODS[d.mood].e}</span>`:''}</h3>${d.good?`<p class="good">${esc(d.good)}</p>`:''}${d.note?`<p class="body">${esc(d.note.length>400?d.note.slice(0,400)+'…':d.note)}</p>`:''}</a>`).join(''):empty('Your entries will be listed here, newest first.')}</div>
    <section class="panel"><h2>Year in colour</h2><div class="key">${MOODS.slice(1).map(x=>`<span><i class="sw" style="background:${x.c}"></i>${x.n}</span>`).join('')}</div><div class="pixels">${px}</div></section></div>`;
}

/* ---------- stats ---------- */
function vStats(){
  const t=today(), m=mOf(t), hs=habits(), all=rangePct(FIRST,t,hs), ts=Store.all('task'), moods=Store.all('day').filter(d=>MOODS[d.mood]&&inYear(d.id.slice(4)));
  const sk=hs.map(h=>({h,...streaks(h),...rangePct(FIRST,t,[h])})), top=[...sk].sort((a,b)=>b.now-a.now)[0];
  const tile=(l,v,s)=>`<div class="tile"><span>${l}</span><strong>${v}</strong><small>${s}</small></div>`;
  const pc=x=>x===null?'–':Math.round(x*100)+'%';
  const bars=(rows,label)=>`<div class="bars" role="img" aria-label="${label}: ${rows.map(r=>`${r.full} ${r.v===null?'no data':pc(r.v)}`).join(', ')}" style="--n:${rows.length}">${rows.map(r=>`<div class="bcol" data-tip="${r.full}: ${r.v===null?'no data yet':`${pc(r.v)} (${r.done} of ${r.due})`}"><div class="btrack">${r.v===null?'':`<i style="height:${r.v*100}%"></i>`}</div><b>${r.l}</b></div>`).join('')}</div>`;
  const mon=MONTHS.map((x,i)=>{ const r=rangePct(iso(i,1),iso(i,daysIn(i)),hs); return {l:x[0],full:x,v:r.pct,done:r.done,due:r.due}; });
  const days=ALL_DAYS.filter(s=>!isFuture(s)).map(s=>[s,dayPct(s,hs)]);
  const wk=dows().map(d=>{ let a=0,b=0; for(const [s,r] of days) if(dow(s)===d){ a+=r.done; b+=r.due; } return {l:DOW[d].slice(0,3),full:DOW[d],v:b?a/b:null,done:a,due:b}; });
  const by=Object.fromEntries(days); let heat='<i></i>'.repeat(lead(0));
  for(const s of ALL_DAYS){ const r=by[s]; heat+=`<a tabindex="-1" href="#/day/${s}" class="${r?.due?'h'+Math.ceil(r.pct*4):''}" data-tip="${nice(s)}: ${r?.due?`${r.done} of ${r.due} habits`:'nothing due'}"></a>`; }
  const mc=[5,4,3,2,1].map(i=>({...MOODS[i],k:moods.filter(d=>d.mood===i).length})), mx=Math.max(1,...mc.map(x=>x.k));
  return hero(m,'Stats',isFuture(FIRST)?'Starts on 1 January':`1 January to ${nice(t).slice(4)}`)+`<div style="${mv(m)}">
    <div class="tiles">${tile('Habits completed',pc(all.pct),all.due?`${all.done} of ${all.due} so far`:'No habits due yet')}${tile('Longest streak now',top?top.now:0,top&&top.now?esc(top.h.name):'Tick a habit to begin')}${tile('Tasks done',ts.filter(x=>x.done).length,`of ${ts.length} added`)}${tile('Goals finished',Store.all('goal').filter(g=>g.done).length,`of ${Store.all('goal').length} set`)}</div>
    ${!hs.length&&!moods.length?empty('Charts fill in as you tick habits and log moods.','<a class="btn pri" href="#/habits">Set up habits</a> <a class="btn" href="?demo#/stats">See a sample year</a>'):`
    <section class="panel"><h2>Habit completion by day</h2><div class="hscroll" tabindex="0" role="region" aria-label="Habit heatmap"><div class="heat"><div class="hm">${MONTHS.map((x,i)=>`<b style="grid-column:${Math.floor((lead(0)+doy(iso(i,1))-1)/7)+1}">${x.slice(0,3)}</b>`).join('')}</div><div class="hd">${heat}</div></div></div><div class="key"><span>None done</span><i class="sw h0"></i><i class="sw h1"></i><i class="sw h2"></i><i class="sw h3"></i><i class="sw h4"></i><span>All done</span></div></section>
    <div class="cols even"><section class="panel"><h2>Completion by month</h2>${bars(mon,'Habit completion by month')}<details><summary>Show as table</summary><table class="plain"><tr><th>Month</th><th>Done</th><th>Due</th><th>Rate</th></tr>${mon.map(r=>`<tr><td>${r.full}</td><td>${r.done}</td><td>${r.due}</td><td>${pc(r.v)}</td></tr>`).join('')}</table></details></section>
    <section class="panel"><h2>Completion by weekday</h2>${bars(wk,'Habit completion by weekday')}<details><summary>Show as table</summary><table class="plain"><tr><th>Day</th><th>Done</th><th>Due</th><th>Rate</th></tr>${wk.map(r=>`<tr><td>${r.full}</td><td>${r.done}</td><td>${r.due}</td><td>${pc(r.v)}</td></tr>`).join('')}</table></details></section>
    <section class="panel"><h2>Each habit</h2>${sk.length?`<table class="plain wide"><tr><th>Habit</th><th>Rate</th><th>Streak</th><th>Best</th></tr>${sk.map(x=>`<tr><td>${esc(x.h.icon)} ${esc(x.h.name)}<div class="meter" style="--k:var(--chart)"><i style="width:${(x.pct||0)*100}%"></i></div></td><td>${pc(x.pct)}</td><td>${x.now}</td><td>${x.best}</td></tr>`).join('')}</table>`:'<p class="hint">No habits yet.</p>'}</section>
    <section class="panel"><h2>Moods logged</h2>${mc.map(x=>`<div class="mrow"><span>${x.e} ${x.n}</span><div><i style="width:${x.k/mx*100}%;background:${x.c}"></i></div><b>${x.k}</b></div>`).join('')}</section></div>`}</div>`;
}

/* ---------- settings ---------- */
function vSettings(){
  const s=settings(), u=Sync.user;
  let acc;
  if(DEMO) acc='<p>You are looking at sample data. Nothing you change here is kept.</p><a class="btn pri" href="./">Leave the sample</a>';
  else if(!Sync.ready) acc='<p>Your planner is saved in this browser only. To use it on several devices, connect a free Supabase project. The steps are in README.md, and take about ten minutes.</p>';
  else if(u) acc=`<p>Signed in as <b>${esc(u.email)}</b>. ${STATUS[Sync.state]?.[1]||''}</p><div class="row">${btn('syncNow','','Sync now')}${btn('signOut','','Sign out')}</div>`;
  else acc=`<p>${Sync.state==='expired'?'Your sign-in has ended. Your changes are safe on this device and will sync once you sign in again.':'Sign in to use the same planner on your phone and computer.'}</p><div class="row">${btn('auth','in','Sign in','pri')}${btn('auth','up','Create account')}</div>`;
  const th=document.documentElement.dataset.theme||'';
  return hero(mOf(today()),'Settings','')+`<div class="narrow" style="${mv(mOf(today()))}"><section class="panel"><h2>Account and sync</h2>${acc}</section>${whoopPanel()}
    <section class="panel"><h2>Preferences</h2><label class="fld">Your name<input data-save="name" maxlength="60" value="${esc(s.name)}"></label>
      <label class="fld">Week starts on<select data-change="weekStart"><option value="1" ${s.weekStart?'selected':''}>Monday</option><option value="0" ${s.weekStart?'':'selected'}>Sunday</option></select></label>
      <label class="fld">Appearance<select data-change="theme"><option value="">Same as device</option><option value="light" ${th==='light'?'selected':''}>Light</option><option value="dark" ${th==='dark'?'selected':''}>Dark</option></select></label></section>
    <section class="panel"><h2>Backup</h2><p>Save everything to a file, or bring back an earlier backup.</p><div class="row">${btn('export','','Export backup')}<label class="btn">Restore backup<input type="file" accept=".json,application/json" data-change="import" class="vh"></label>${btn('print','','Print year')}</div></section>
    ${DEMO?'':'<section class="panel"><h2>Look around</h2><p>See how the planner looks after a few months of use. Your own data is not touched.</p><a class="btn" href="?demo#/home">Open sample year</a></section>'}
    <section class="panel"><h2>Keyboard shortcuts</h2><p class="keys"><span><kbd>O</kbd> Dashboard</span><span><kbd>R</kbd> Recovery</span><span><kbd>W</kbd> Training week</span><span><kbd>F</kbd> Fuel</span><span><kbd>T</kbd> Day</span><span><kbd>Y</kbd> Year</span><span><kbd>M</kbd> Month</span><span><kbd>H</kbd> Habits</span><span><kbd>N</kbd> New event</span><span><kbd>/</kbd> Search</span><span><kbd>←</kbd> <kbd>→</kbd> Previous or next</span></p></section></div>`;
}
const STATUS={off:['On this device','' ],guest:['Sign in to sync',''],expired:['Sign in again to sync',''],syncing:['Syncing…','Syncing now.'],synced:['Synced','Everything is synced.'],offline:['Offline','You are offline. Changes will sync later.'],error:['Sync problem','The last sync failed. It will try again within a minute.']};
