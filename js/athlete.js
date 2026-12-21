'use strict';
const ZONE=[{n:'Red, below 34%',c:'#D81E5B'},{n:'Yellow, 34 to 66%',c:'#D99A00'},{n:'Green, 67% and up',c:'#12A56A'}];
const chartKey=rows=>`<div class="key">${rows.map(([c,n])=>`<span><i class="sw" style="background:${c}"></i>${n}</span>`).join('')}</div>`;
// Bars: rows of {v, l, tip, c}. One measure per chart; missing days stay empty.
function barChart(label,rows,max,fmt){
  const top=max||Math.max(1,...rows.map(r=>r.v||0))*1.1;
  return `<div class="bars dense" role="img" aria-label="${esc(label)}. Latest: ${esc([...rows].reverse().find(r=>r.v)?.tip||'no data')}" style="--n:${rows.length}"><span class="axis">${fmt(top)}</span>${rows.map(r=>`<div class="bcol" data-tip="${esc(r.tip)}"><div class="btrack">${r.v?`<i style="height:${Math.min(100,r.v/top*100)}%${r.c?';background:'+r.c:''}"></i>`:''}</div><b>${r.l||''}</b></div>`).join('')}</div>`;
}
// Line: rows of {v, l, tip}. Gaps are bridged; every reading has its own hover column.
function lineChart(label,rows,fmt){
  const v=rows.map(r=>r.v).filter(Boolean); if(v.length<2) return '<p class="hint">Two or more readings are needed to draw this.</p>';
  let lo=Math.min(...v), hi=Math.max(...v); const g=Math.max((hi-lo)*.15,hi*.01); lo-=g; hi+=g;
  const n=rows.length, X=i=>(i+.5)/n*100, Y=x=>100-(x-lo)/(hi-lo)*100, pts=rows.map((r,i)=>r.v?[X(i),Y(r.v)]:null).filter(Boolean), end=pts.at(-1), last=rows.findLast(r=>r.v);
  return `<div class="line" role="img" aria-label="${esc(label)}. Latest: ${esc(last.tip)}"><div class="plot"><span class="axis">${fmt(hi)}</span><span class="axis low">${fmt(lo)}</span><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polyline points="${pts.map(p=>p.map(x=>x.toFixed(2)).join()).join(' ')}" vector-effect="non-scaling-stroke"/></svg><i class="end" style="left:${end[0]}%;top:${end[1]}%"></i>${rows.map((r,i)=>r.v?`<u data-tip="${esc(r.tip)}" style="left:${i/n*100}%;width:${100/n}%"><i style="top:${Y(r.v)}%"></i></u>`:'').join('')}</div><div class="xl" style="--n:${n}">${rows.map(r=>`<b>${r.l||''}</b>`).join('')}</div></div>`;
}
const lastDays=(n,end=aToday())=>Array.from({length:n},(_,i)=>addDays(end,i-n+1));
const tickLabel=(s,i,n)=>(n-1-i)%7===0?`${dOf(s)} ${MONTHS[mOf(s)].slice(0,3)}`:'';
const meterRow=(label,have,goal,unit)=>`<div class="mt"><div class="ph"><b>${label}</b><span>${have.toLocaleString('en')}${goal?` of ${goal.toLocaleString('en')}`:''} ${unit}</span></div>${goal?`<div class="meter" style="--k:var(--chart)"><i style="width:${Math.min(100,have/goal*100)}%"></i></div>`:''}</div>`;

function sessionCard(w,full){
  const t=pick(WTYPE,w.type,'other'), bits=[w.min?w.min+' min':'',w.km?w.km+' km':'',w.strain?'strain '+w.strain:'',w.rpe?'effort '+w.rpe:''].filter(Boolean).join(', ');
  return `<div class="ses${w.done?' done':''}" style="--k:${t.c}"><button type="button" class="box" data-act="wDone" data-arg="${esc(w.id)}" aria-pressed="${w.done}" aria-label="Done: ${esc(w.title||t.n)}">${w.done?ic('check'):''}</button>
    <button type="button" class="sbody" data-act="workout" data-arg="${esc(w.id)}"><b>${t.e} ${esc(w.title||t.n)}</b>${bits?`<small>${bits}</small>`:''}${full&&w.sets.length?`<small>${w.sets.map(e=>`${esc(e.ex)} ${e.sets}×${e.reps}${e.kg?` at ${e.kg} kg`:''}`).join('<br>')}</small>`:''}</button></div>`;
}

/* ---------- home ---------- */
function vHome(){
  const s=aToday(), b=bio(s), r=readiness(s), hb=baseline('hrv',s), rb=baseline('rhr',s), y=bio(addDays(s,-1)), ws=workoutsOn(s), open=ws.filter(w=>!w.done), f=fuel(s), tg=targets(), live=inYear(realToday());
  const st=(l,v,n)=>`<div><span>${l}</span><b>${v}</b><small>${n}</small></div>`, name=settings().name;
  const style=r?`--c:${r.c};--on:${r.on}`:mv(mOf(s));
  const stats=[b.rec||b.sleep||b.hrv?st('Sleep',b.sleep?hm(b.sleep):'–',b.need?`needed ${hm(b.need)}`:''):'',b.hrv?st('HRV',b.hrv+' ms',hb?`normal ${Math.round(hb)}`:'building your normal'):'',b.rhr?st('Resting heart rate',b.rhr+' bpm',rb?`normal ${Math.round(rb)}`:'building your normal'):'',b.strain?st('Strain so far',b.strain,y.strain?`yesterday ${y.strain}`:''):''].join('');
  const hero=`<section class="hero ready" style="${style}">${emblem(mOf(s))}<div class="hero-t"><div><p class="date">${nice(s,1)}${name?', '+esc(name):''}</p><h1>${r?r.t:'Ready when you are'}</h1>
     <p class="adv">${r?`${r.p} Suggested strain ${r.r}.`:Whoop.state==='on'?'Today’s recovery has not arrived from WHOOP yet.':'Connect WHOOP or enter this morning’s numbers to get today’s advice.'}</p>${r?.warn.length?`<p class="adv">${r.eased?'Eased by one level because ':'Worth knowing: '}${esc(r.warn.join(', and '))}.</p>`:''}
     ${r?'':`<div class="row">${btn('bio',s,'Enter numbers')}<a class="btn" href="#/settings">Connect WHOOP</a></div>`}</div>${r?`<div class="rec"><strong>${b.rec}<small>%</small></strong><span>Recovery</span></div>`:''}</div>${stats?`<div class="vit">${stats}</div>`:''}</section>`;
  const hs=live?habits().filter(h=>isDue(h,s)):[], from=live?s:FIRST;
  const mon=monday(s), wk=weekSum(mon), days=Array.from({length:7},(_,i)=>addDays(mon,i)), d14=lastDays(14);
  const hw=live?rangePct(addDays(s,-6)<FIRST?FIRST:addDays(s,-6),s,habits()):{pct:null}, top=live?habits().map(h=>({h,n:streaks(h).now})).sort((x,z)=>z.n-x.n)[0]:null;
  const bs=bodies().filter(x=>x.kg), kg=bs.at(-1), old=bs.findLast(x=>x.date<=addDays(s,-28)), gs=Store.all('goal').sort(byMade), openG=gs.filter(g=>!g.done).sort((x,z)=>goalPct(z)-goalPct(x));
  const tile=(href,l,v,n)=>`<a class="tile" href="#/${href}"><span>${l}</span><strong>${v}</strong><small>${n}</small></a>`;
  const next=[]; for(let i=0,d=from;i<14&&d<=LAST;i++,d=addDays(d,1)){ for(const e of eventsOn(d)) next.push([d,`<button type="button" class="erow" style="--k:${pick(CATS,e.cat,'fun').c}" data-act="event" data-arg="${esc(e.id)}"><span class="when">${d===s?'Today':nice(d)}</span><span><b>${esc(e.title)}</b>${e.time?`<small>${clock(e.time)}</small>`:''}</span></button>`]); }
  const ts=live?tasksOn(s):[], bars=(k,label,max,fmt,tip)=>d14.some(d=>bio(d)[k])?barChart(label,d14.map((d,i)=>({v:bio(d)[k],l:tickLabel(d,i,14),tip:`${nice(d)}: ${bio(d)[k]?tip(bio(d)):'no reading'}`})),max,fmt):empty(`${label} appears here once you have readings.`);
  return hero+(live?'':preNote())+`<div style="${style}">
   <div class="tiles six">${tile('train','Sessions this week',`${wk.done}<em>/${wk.plan}</em>`,wk.min?hm(wk.min)+' trained':'none finished yet')}${tile('habits','Habits, 7 days',hw.pct===null?'–':Math.round(hw.pct*100)+'%',hw.due?`${hw.done} of ${hw.due} done`:'none due yet')}${tile('habits','Best live streak',top?top.n:0,top?.n?esc(top.h.name):'tick a habit to begin')}${tile('fuel','Body weight',kg?`${kg.kg}<em> kg</em>`:'–',kg&&old&&old!==kg?`${(kg.kg-old.kg)>0?'+':''}${(kg.kg-old.kg).toFixed(1)} kg in 4 weeks`:kg?nice(kg.date):'not logged yet')}${tile('day/'+from,'Tasks today',ts.length?`${ts.filter(t=>t.done).length}<em>/${ts.length}</em>`:'–',ts.length?'done':'none for today')}${tile('goals','Goals finished',gs.length?`${gs.filter(g=>g.done).length}<em>/${gs.length}</em>`:'–',gs.length?'this year':'none set yet')}</div>
   <div class="dash">
    <section class="panel"><div class="ph"><h2>Training today</h2>${btn('newWorkout',s,ic('plus')+'Add','sm')}</div>
      ${ws.length?ws.map(w=>sessionCard(w,true)).join(''):empty('No session planned today.','<a class="btn" href="#/train">Plan the week</a>')}
      ${open.length&&s<LAST?`<div class="row">${r?.lvl===0?'<p class="hint">Recovery is low. You could move this to tomorrow.</p>':''}${btn('wMove',s,open.length>1?'Move all to tomorrow':'Move to tomorrow','sm')}</div>`:''}${ts.length?`<h2 class="sub2">Tasks</h2><ul class="list">${ts.slice(0,4).map(taskRow).join('')}</ul>${ts.length>4?`<a class="morel" href="#/day/${s}">${ts.length-4} more</a>`:''}`:''}</section>
    <section class="panel"><div class="ph"><h2>Habits today</h2>${hs.length?`<span>${hs.filter(h=>isDone(h,s)).length} of ${hs.length} done</span>`:''}</div>${hs.length?`<ul class="list">${hs.map(h=>habitRow(h,s)).join('')}</ul>`:empty(live?'No habits due today.':'Habit ticks open on 1 January.','<a class="btn" href="#/habits">Set up habits</a>')}</section>
    <section class="panel"><div class="ph"><h2>Fuel today</h2>${btn('meal',s,ic('plus')+'Add','sm')}</div>${meterRow('Protein',f.meals.reduce((x,m)=>x+m.p,0),tg.protein,'g')}${meterRow('Calories',f.meals.reduce((x,m)=>x+m.k,0),tg.kcal,'kcal')}${meterRow('Water',f.water,tg.water,'ml')}<div class="row">${btn('water',s+'|250','+250 ml','sm')}${btn('water',s+'|500','+500 ml','sm')}</div></section>
    <section class="panel"><div class="ph"><h2>Recovery</h2><a class="btn sm" href="#/recovery">Trends</a></div>${recBars(d14)}</section>
    <section class="panel"><h2>Sleep</h2>${bars('sleep','Sleep by night',600,v=>v/60+'h',x=>hm(x.sleep)+(x.need?`, needed ${hm(x.need)}`:''))}</section>
    <section class="panel"><h2>Day strain</h2>${bars('strain','Strain by day',21,v=>v,x=>x.strain)}</section>
    <section class="panel full"><div class="ph"><h2>This week</h2><a class="btn sm" href="#/train">Open training</a></div><div class="strip">${days.map(d=>{ const w=workoutsOn(d), x=bio(d).rec; return `<a href="#/train/${mon}" class="${d===s?'now':''}"><b>${DOW[dow(d)].slice(0,3)} ${dOf(d)}</b>${x?`<small><i class="dot" style="background:${ZONE[zone(x)].c}"></i>${x}%</small>`:'<small>–</small>'}<span>${w.map(k=>`<i class="wk${k.done?' done':''}" style="--k:${pick(WTYPE,k.type,'other').c}">${k.done?ic('check'):''}${esc(k.title||pick(WTYPE,k.type,'other').n)}</i>`).join('')||(wk.plan?'<em>Rest</em>':'<em>Not planned</em>')}</span></a>`; }).join('')}</div></section>
    <section class="panel"><div class="ph"><h2>Goals</h2><a class="btn sm" href="#/goals">Open</a></div>${openG.length?openG.slice(0,4).map(g=>`<div class="mt"><div class="ph"><b>${esc(g.title)}</b><span>${Math.round(goalPct(g)*100)}%</span></div><div class="meter" style="--k:${pick(CATS,g.cat,'growth').c}"><i style="width:${goalPct(g)*100}%"></i></div></div>`).join(''):empty(gs.length?'All goals finished.':'No goals yet.',btn('newGoal','year','Add a goal'))}</section>
    <section class="panel"><div class="ph"><h2>${live?'Next 14 days':'First two weeks'}</h2>${btn('newEvent',from,ic('plus')+'Add','sm')}</div>${next.slice(0,5).map(x=>x[1]).join('')||empty('Nothing planned.')}${next.length>5?`<a class="morel" href="#/month">${next.length-5} more</a>`:''}</section>
    <section class="panel"><div class="ph"><h2>Body weight</h2>${btn('body',s,'Log','sm')}</div>${kg?lineChart('Body weight',lastDays(42).map((d,i)=>{ const x=Store.get('body_'+d); return {v:x?.kg,l:i%14===13?`${dOf(d)} ${MONTHS[mOf(d)].slice(0,3)}`:'',tip:`${nice(d)}: ${x?.kg} kg`}; }),v=>v.toFixed(1)+' kg'):empty('Log your weight to see the trend.')}</section>
   </div></div><p class="hint">The daily advice comes from simple rules applied to your own numbers. It is not medical advice. If you feel ill or in pain, rest.</p>`;
}
function recBars(ds){ return ds.some(s=>bio(s).rec)?barChart('Recovery by day',ds.map((s,i)=>{ const v=bio(s).rec; return {v,l:tickLabel(s,i,ds.length),c:v?ZONE[zone(v)].c:'',tip:`${nice(s)}: ${v?v+'%':'no reading'}`}; }),100,v=>v+'%')+chartKey(ZONE.map(z=>[z.c,z.n])):empty('Recovery readings will appear here.'); }

/* ---------- recovery ---------- */
let span=30;
function vRecovery(){
  const s=aToday(), ds=lastDays(span), m=mOf(s), has=k=>ds.some(d=>bio(d)[k]);
  const line=(k,t,u)=>`<section class="panel"><h2>${t}</h2>${has(k)?lineChart(t,ds.map((d,i)=>({v:bio(d)[k],l:tickLabel(d,i,span),tip:`${nice(d)}: ${bio(d)[k]} ${u}`})),v=>Math.round(v)+' '+u):'<p class="hint">No readings in this period.</p>'}</section>`;
  const avg=k=>{ const v=ds.map(d=>bio(d)[k]).filter(Boolean); return v.length?v.reduce((a,b)=>a+b)/v.length:null; }, a=avg('rec'), sl=avg('sleep'), h=avg('hrv'), sr=avg('strain');
  const tile=(l,v)=>`<div class="tile"><span>${l}</span><strong>${v}</strong></div>`;
  const rows=[...ds].reverse().filter(d=>Object.keys(bio(d)).length>1);
  return hero(m,'Recovery',Whoop.state==='on'?'From your WHOOP':'')+`<div style="${mv(m)}"><div class="bar"><div class="seg" role="group" aria-label="Period">${[14,30,90].map(n=>`<button type="button" data-act="span" data-arg="${n}" aria-pressed="${span===n}">${n} days</button>`).join('')}</div>${btn('bio',s,'Enter numbers by hand')}</div>
   <div class="tiles">${tile('Average recovery',a?Math.round(a)+'%':'–')}${tile('Average sleep',sl?hm(sl):'–')}${tile('Average HRV',h?Math.round(h)+' ms':'–')}${tile('Average strain',sr?sr.toFixed(1):'–')}</div>
   <section class="panel"><h2>Recovery</h2>${recBars(ds)}</section><div class="cols even">${line('hrv','Heart rate variability','ms')}${line('rhr','Resting heart rate','bpm')}
   <section class="panel"><h2>Sleep</h2>${has('sleep')?barChart('Sleep by night',ds.map((d,i)=>{ const x=bio(d); return {v:x.sleep,l:tickLabel(d,i,span),tip:`${nice(d)}: ${x.sleep?hm(x.sleep)+(x.need?`, needed ${hm(x.need)}`:''):'no reading'}`}; }),600,v=>v/60+'h'):'<p class="hint">No readings in this period.</p>'}</section>
   <section class="panel"><h2>Day strain</h2>${has('strain')?barChart('Strain by day',ds.map((d,i)=>({v:bio(d).strain,l:tickLabel(d,i,span),tip:`${nice(d)}: ${bio(d).strain||'no reading'}`})),21,v=>v):'<p class="hint">No readings in this period.</p>'}</section></div>
   ${rows.length?`<details class="panel"><summary>Show as table</summary><div class="hscroll" tabindex="0" role="region" aria-label="Daily numbers"><table class="plain"><tr><th>Day</th><th>Recovery</th><th>HRV</th><th>Resting HR</th><th>Sleep</th><th>Strain</th><th>Steps</th></tr>${rows.map(d=>{ const x=bio(d); return `<tr><td><button type="button" class="lnk" data-act="bio" data-arg="${d}">${nice(d)}</button></td><td>${x.rec?x.rec+'%':'–'}</td><td>${x.hrv||'–'}</td><td>${x.rhr||'–'}</td><td>${x.sleep?hm(x.sleep):'–'}</td><td>${x.strain||'–'}</td><td>${x.steps?x.steps.toLocaleString('en'):'–'}</td></tr>`; }).join('')}</table></div></details>`:''}</div>`;
}

/* ---------- train ---------- */
function vTrain(mon){
  const m=mOf(addDays(mon,3)), k=weekSum(mon), days=Array.from({length:7},(_,i)=>addDays(mon,i)), t=aToday(), sv=days.map(d=>bio(d).strain).filter(Boolean), strain=sv.length?sv.reduce((a,b)=>a+b)/sv.length:0, pr=records();
  const nav=(x,l,i)=>inSpan(addDays(x,3))?`<a class="ib" href="#/train/${x}" aria-label="${l}">${ic(i)}</a>`:'<span class="ib ghost"></span>';
  const wk=Array.from({length:8},(_,i)=>addDays(mon,(i-7)*7)).map(x=>({x,...weekSum(x)}));
  const runs=Store.all('workout').filter(w=>w.done&&w.km>0).sort((a,b)=>b.km-a.km)[0];
  return hero(m,'Train',`${nice(mon).slice(4)} to ${nice(days[6]).slice(4)}`,nav(addDays(mon,-7),'Previous week','left'),nav(addDays(mon,7),'Next week','right'))+`<div style="${mv(m)}">
   <div class="tiles"><div class="tile"><span>Sessions done</span><strong>${k.done}</strong><small>of ${k.plan} planned</small></div><div class="tile"><span>Training time</span><strong>${hm(k.min)}</strong><small>this week</small></div><div class="tile"><span>Distance</span><strong>${+k.km.toFixed(1)}</strong><small>km</small></div><div class="tile"><span>Average day strain</span><strong>${strain?strain.toFixed(1):'–'}</strong><small>this week</small></div></div>
   ${k.plan?'':`<section class="panel"><h2>Plan this week</h2><div class="row">${btn('copyWeek',mon,'Copy last week')}${btn('starterWeek',mon,'Use a starter week')}</div><p class="hint">The starter week has three strength sessions, two cardio sessions and one for mobility. Change anything you like.</p></section>`}
   <div class="week">${days.map(d=>{ const ok=inSpan(d), b=bio(d).rec; return `<section class="wday${d===t?' now':''}"><div class="ph"><h3>${DOW[dow(d)].slice(0,3)} ${dOf(d)}</h3>${b?`<span class="rz" data-tip="Recovery ${b}%"><i class="dot" style="background:${ZONE[zone(b)].c}"></i>${b}%</span>`:''}</div>${workoutsOn(d).map(w=>sessionCard(w)).join('')}${ok?`<button type="button" class="addw" data-act="newWorkout" data-arg="${d}" aria-label="Add session on ${nice(d)}">${ic('plus')}</button>`:''}</section>`; }).join('')}</div>
   <div class="cols even"><section class="panel"><h2>Personal records</h2>${pr.length?`<table class="plain"><tr><th>Exercise</th><th>Best set</th><th>Est. 1 rep max</th><th>Date</th></tr>${pr.slice(0,12).map(p=>`<tr><td>${esc(p.ex)}</td><td>${p.kg} kg × ${p.reps}</td><td>${Math.round(p.one)} kg</td><td>${nice(p.date).slice(4)}</td></tr>`).join('')}</table>`:'<p class="hint">Log a strength session with weights to see your records.</p>'}${runs?`<p class="hint">Longest distance: ${runs.km} km on ${nice(runs.date)}.</p>`:''}</section>
   <section class="panel"><h2>Training time by week</h2>${wk.some(x=>x.min)?barChart('Training minutes by week',wk.map(x=>({v:x.min,l:`${dOf(x.x)} ${MONTHS[mOf(x.x)].slice(0,3)}`,tip:`Week of ${nice(x.x).slice(4)}: ${hm(x.min)}, ${plural(x.done,'session')}`})),0,v=>hm(v)):'<p class="hint">Finished sessions with a duration will show here.</p>'}</section></div></div>`;
}

/* ---------- fuel ---------- */
function vFuel(s){
  const m=mOf(s), f=fuel(s), tg=targets(), P=f.meals.reduce((a,x)=>a+x.p,0), K=f.meals.reduce((a,x)=>a+x.k,0), bs=bodies(), now=bs.findLast(b=>b.kg), t=aToday();
  const nav=(x,l,i)=>inSpan(x)&&x<=t?`<a class="ib" href="#/fuel/${x}" aria-label="${l}">${ic(i)}</a>`:'<span class="ib ghost"></span>';
  const often={}; for(const r of Store.all('fuel')) for(const x of r.meals){ const k=`${x.n}|${x.p}|${x.k}`; (often[k]??={...x,c:0}).c++; }
  const top=Object.values(often).sort((a,b)=>b.c-a.c).slice(0,5), days=lastDays(60,s).map((d,i)=>{ const b=Store.get('body_'+d); return {v:b?.kg,l:i%14===3?`${dOf(d)} ${MONTHS[mOf(d)].slice(0,3)}`:'',tip:`${nice(d)}: ${b?.kg} kg`}; });
  const pro=lastDays(14,s).map((d,i)=>{ const p=fuel(d).meals.reduce((a,x)=>a+x.p,0); return {v:p,l:tickLabel(d,i,14),tip:`${nice(d)}: ${p} g`}; });
  return hero(m,'Fuel',nice(s,1),nav(addDays(s,-1),'Previous day','left'),nav(addDays(s,1),'Next day','right'))+`<div class="cols" style="${mv(m)}"><div>
   <section class="panel"><div class="ph"><h2>Meals</h2>${btn('meal',s,ic('plus')+'Add meal','sm')}</div>${meterRow('Protein',P,tg.protein,'g')}${meterRow('Calories',K,tg.kcal,'kcal')}
    ${f.meals.length?`<ul class="list">${f.meals.map((x,i)=>`<li class="trow"><span class="ttl">${esc(x.n)}<small class="sub">${x.p} g protein${x.k?`, ${x.k.toLocaleString('en')} kcal`:''}</small></span>${icon('mealDel',s+'|'+i,'Remove '+x.n,'x')}</li>`).join('')}</ul>`:empty('No meals logged.')}
    ${top.length?`<p class="hint">Eat often? Tap to add again.</p><div class="row">${top.map(x=>btn('mealAgain',JSON.stringify([s,x.n,x.p,x.k]),esc(x.n),'sm')).join('')}</div>`:''}</section>
   <section class="panel"><h2>Water</h2>${meterRow('Drunk',f.water,tg.water,'ml')}<div class="row">${btn('water',s+'|250','+250 ml')}${btn('water',s+'|500','+500 ml')}${f.water?btn('water',s+'|-250','Take off 250 ml'):''}</div></section>
   <section class="panel"><h2>Protein, last 14 days</h2>${pro.some(x=>x.v)?barChart('Protein by day',pro,0,v=>Math.round(v)+' g'):'<p class="hint">Log meals to see this.</p>'}</section>
  </div><div><section class="panel"><div class="ph"><h2>Body</h2>${btn('body',s,'Log weight','sm')}</div>${now?`<p><b class="kg">${now.kg} kg</b> on ${nice(now.date)}</p>${lineChart('Body weight',days,v=>v.toFixed(1)+' kg')}`:empty('Log your weight to see the trend.')}</section>
   <section class="panel"><h2>Daily targets</h2><form data-form="targets"><div class="two"><label class="fld">Protein (g)<input type="number" name="protein" min="0" max="500" value="${tg.protein||''}"></label><label class="fld">Calories (kcal)<input type="number" name="kcal" min="0" max="15000" value="${tg.kcal||''}"></label><label class="fld">Water (ml)<input type="number" name="water" min="0" max="20000" step="50" value="${tg.water||''}"></label></div><button class="btn pri">Save targets</button></form>${now?`<p class="hint">A common starting point for people who train is 1.6 g of protein per kg of body weight. For you that is about ${Math.round(now.kg*1.6)} g.</p>`:''}</section></div></div>`;
}

/* ---------- settings panel ---------- */
function whoopPanel(){
  const cb=Whoop.redirect(); let x;
  if(DEMO) return '';
  if(!Sync.ready) x='<p>WHOOP connects through the same Supabase project as login and sync, so set that up first. Until then you can enter your recovery, sleep and strain by hand on the Recovery page.</p>';
  else if(!Sync.user) x='<p>Sign in first, then connect WHOOP here.</p>';
  else if(Whoop.state==='on') x=`<p>Connected.${Whoop.last()?` Last updated at ${new Date(Whoop.last()).toLocaleTimeString([],{hour:'numeric',minute:'2-digit'})}.`:''} New numbers arrive when you open the app.</p><div class="row">${btn('whoopSync','',Whoop.busy?'Updating…':'Update now')}${btn('whoopOff','','Disconnect')}</div>`;
  else x=`<p>Bring in your recovery, sleep, strain and workouts. WHOOP asks for your permission first, and this app can only read.</p><div class="row">${btn('whoopOn','','Connect WHOOP','pri')}</div><p class="hint">Redirect URL for your WHOOP app: <code>${esc(cb)}</code></p>`;
  return `<section class="panel"><h2>WHOOP</h2>${x}${Whoop.msg||Whoop.err?`<p class="err" role="alert">${esc(Whoop.msg||Whoop.err)}</p>`:''}</section>`;
}

/* ---------- dialogs ---------- */
const spanDate=(v,l='Date')=>`<label class="fld">${l}<input type="date" name="date" value="${v}" min="${AFIRST}" max="${LAST}" required></label>`;
const numIn=(n,l,v,a,b,st=1)=>`<label class="fld">${l}<input type="number" inputmode="decimal" name="${n}" min="${a}" max="${b}" step="${st}" value="${v||''}"></label>`;
const setRow=(e={ex:'',sets:3,reps:8,kg:0})=>`<div class="srow"><input name="ex" list="exs" maxlength="80" placeholder="Exercise" aria-label="Exercise" value="${esc(e.ex)}"><input type="number" name="sets" min="1" max="99" aria-label="Sets" value="${e.sets}"><input type="number" name="reps" min="1" max="999" aria-label="Reps" value="${e.reps}"><input type="number" name="kg" min="0" max="1000" step="0.25" aria-label="Weight in kg" value="${e.kg||''}"></div>`;
function workoutDlg(id,date){
  const w=id?Store.get(id):{date,type:'strength',title:'',done:date<aToday(),min:0,rpe:0,km:0,notes:'',sets:[]}; if(!w) return;
  const names=[...new Set(Store.all('workout').flatMap(x=>x.sets.map(e=>e.ex)))].sort();
  openDlg(`<form data-form="workout" data-arg="${esc(id||'')}">${head(id?'Edit session':'New session')}<div class="two"><label class="fld">Type<select name="type">${opts(WTYPE,w.type)}</select></label>${spanDate(w.date)}</div>
   <label class="fld">Name (optional)<input name="title" maxlength="120" placeholder="Upper body, easy run" value="${esc(w.title)}"></label>
   <label class="chk"><input type="checkbox" name="done" ${w.done?'checked':''}> I have done this session</label>
   <div class="two">${numIn('min','Minutes',w.min,0,1440)}${numIn('km','Distance (km)',w.km,0,1000,.01)}${numIn('rpe','Effort, 1 to 10',w.rpe,1,10)}</div>
   ${w.strain?`<p class="hint">From WHOOP: strain ${w.strain}, average heart rate ${w.hr}.</p>`:''}
   <fieldset class="sets"><legend>Exercises</legend><div class="srow lab" aria-hidden="true"><span>Name</span><span>Sets</span><span>Reps</span><span>kg</span></div><div id="srows">${(w.sets.length?w.sets:[undefined]).map(e=>setRow(e)).join('')}</div><datalist id="exs">${names.map(n=>`<option value="${esc(n)}">`).join('')}</datalist>${btn('addSet','',ic('plus')+'Add exercise','sm')}</fieldset>
   <label class="fld">Notes<textarea name="notes" rows="2" maxlength="5000">${esc(w.notes)}</textarea></label><p class="err" role="alert"></p>${foot(id,'wDel')}</form>`);
}
function bioDlg(s){ const b=bio(s);
  openDlg(`<form data-form="bio">${head('Daily numbers')}${spanDate(s)}<div class="two">${numIn('rec','Recovery (%)',b.rec,1,100)}${numIn('strain','Day strain',b.strain,0,21,.1)}${numIn('sh','Sleep, hours',b.sleep?Math.floor(b.sleep/60):'',0,23)}${numIn('sm','Sleep, minutes',b.sleep?b.sleep%60:'',0,59)}${numIn('hrv','HRV (ms)',b.hrv,1,400)}${numIn('rhr','Resting heart rate',b.rhr,20,200)}</div><p class="hint">You will find these on the WHOOP app’s home screen. Leave blank what you do not have.</p>${foot('')}</form>`); }
function bodyDlg(s){ const b=Store.get('body_'+s)||{}; openDlg(`<form data-form="body">${head('Log body')}${spanDate(s)}<div class="two">${numIn('kg','Weight (kg)',b.kg,20,400,.1)}${numIn('waist','Waist (cm, optional)',b.waist,30,300,.5)}</div><p class="err" role="alert"></p>${foot(Store.get('body_'+s)?'body_'+s:'','delOne')}</form>`); }
function mealDlg(s){ openDlg(`<form data-form="meal" data-arg="${s}">${head('Add meal')}<label class="fld">What<input name="n" required maxlength="80" autofocus></label><div class="two">${numIn('p','Protein (g)','',0,500)}${numIn('k','Calories (optional)','',0,10000)}</div>${foot('')}</form>`); }

/* ---------- actions and forms, used by app.js ---------- */
const addWater=(s,n)=>{ const f=fuel(s); Store.put('fuel',{...f,water:Math.max(0,f.water+n)},'fuel_'+s); render(); };
const addMeal=(s,m)=>{ const f=fuel(s); Store.put('fuel',{...f,meals:[...f.meals,m]},'fuel_'+s); };
const planned=(date,type,title,min,sets=[])=>({date,type,title,min,done:false,rpe:0,km:0,strain:0,hr:0,notes:'',sets,whoopId:'',made:Date.now()});
const ATHLETE_ACT={
  span(a){ span=+a; render(); }, bio:bioDlg, body:bodyDlg, meal:mealDlg, workout:a=>workoutDlg(a), newWorkout:a=>workoutDlg('',a),
  addSet(){ $('#srows').insertAdjacentHTML('beforeend',setRow()); $('#srows').lastElementChild.firstElementChild.focus(); },
  wDone(a){ Store.patch(a,{done:!Store.get(a).done}); render(); },
  wDel(a){ const w=Store.get(a), own=w.whoopId&&'whoop_'+w.whoopId; if(own&&own!==a) Store._write(own,'workout',{},true); remove([a],'Session deleted'); },
  wMove(s){ const o=workoutsOn(s).filter(w=>!w.done), to=addDays(s,1); if(to>LAST) return; const put=d=>{ for(const {id} of o) Store._write(id,'workout',{...Store.get(id),date:d}); Store.changed(); }; put(to); render(); toast(`${plural(o.length,'session')} moved to tomorrow`,()=>put(s)); },
  water(a){ const [s,n]=a.split('|'); addWater(s,+n); },
  mealDel(a){ const [s,i]=a.split('|'), f=fuel(s); Store.put('fuel',{...f,meals:f.meals.filter((_,k)=>k!==+i)},'fuel_'+s); render(); toast('Meal removed',()=>Store.put('fuel',f,'fuel_'+s)); },
  mealAgain(a){ const [s,n,p,k]=JSON.parse(a); addMeal(s,{n,p,k}); render(); toast(n+' added'); },
  copyWeek(mon){ let n=0; for(let i=0;i<7;i++) for(const w of workoutsOn(addDays(mon,i-7))) if(inSpan(addDays(mon,i))){ Store._write(uid(),'workout',{...planned(addDays(mon,i),w.type,w.title,w.min,w.sets),made:Date.now()+n++}); } if(n) Store.changed(); render(); toast(n?`${plural(n,'session')} copied`:'There were no sessions last week'); },
  starterWeek(mon){ const W=[[1,'strength','Full body A',50],[2,'cardio','Easy cardio',35],[3,'strength','Full body B',50],[4,'mobility','Mobility',25],[5,'strength','Full body C',50],[6,'cardio','Longer cardio',50]]; for(let i=0;i<7;i++){ const d=addDays(mon,i), x=W.find(k=>k[0]===dow(d)); if(x&&inSpan(d)) Store._write(uid(),'workout',planned(d,x[1],x[2],x[3])); } Store.changed(); render(); toast('Starter week added'); },
  whoopOn:()=>Whoop.connect(), whoopSync:()=>Whoop.sync(true), whoopOff:()=>confirmBox('Disconnect WHOOP?','New numbers will stop arriving. Everything already here stays.','Disconnect',()=>Whoop.disconnect(),true),
};
const ATHLETE_FORM={
  workout(v,d,id,err){
    const col=n=>d.getAll(n), sets=col('ex').map((ex,i)=>({ex:ex.trim(),sets:+col('sets')[i]||1,reps:+col('reps')[i]||1,kg:+col('kg')[i]||0})).filter(e=>e.ex);
    const done=d.has('done'); if(done&&v('date')>aToday()){ err('This day has not come yet, so it cannot be done already.'); return false; }
    const x={type:v('type'),date:v('date'),title:v('title'),done,min:+v('min'),km:+v('km'),rpe:+v('rpe'),notes:v('notes'),sets}, before=new Map(records().map(r=>[r.ex.toLowerCase(),r.one]));
    if(id) Store.patch(id,x); else Store.put('workout',{strain:0,hr:0,whoopId:'',made:Date.now(),...x});
    const pr=done&&records().find(r=>sets.some(e=>e.ex.toLowerCase()===r.ex.toLowerCase())&&before.has(r.ex.toLowerCase())&&r.one>before.get(r.ex.toLowerCase())+.01);
    return pr?`New record: ${pr.ex}, ${pr.kg} kg × ${pr.reps}`:'Saved';
  },
  bio(v){ const s=v('date'), o={...bio(s),date:s}, set=(k,x)=>{ if(x) o[k]=x; else delete o[k]; }; for(const k of ['rec','strain','hrv','rhr']) set(k,+v(k)); set('sleep',+v('sh')*60+ +v('sm')); Store.put('bio',o,'bio_'+s); return 'Saved'; },
  body(v,d,id,err){ if(!v('kg')&&!v('waist')){ err('Enter a weight or a waist measurement.'); return false; } Store.put('body',{date:v('date'),kg:+v('kg'),waist:+v('waist')},'body_'+v('date')); return 'Saved'; },
  meal(v,d,s){ addMeal(s,{n:v('n'),p:Math.round(+v('p')),k:Math.round(+v('k'))}); return 'Meal added'; },
  targets(v){ Store.put('athlete',{protein:+v('protein'),kcal:+v('kcal'),water:+v('water')},'athlete'); return 'Targets saved'; },
};

/* ---------- sample data ---------- */
function seedAthlete(add,rnd){
  const end=aToday(); let p=3;
  for(let s='2027-01-01';s<=end;s=addDays(s,1)){
    const i=doy(s), w=dow(s), easy=w===0||w===4, strain=easy?6+rnd()*4:10+rnd()*7, last=s===end;
    const rec=last?72:Math.max(18,Math.min(97,Math.round(62+rnd()*34-(p>14?26:0)-(rnd()<.1?25:0))));
    add('bio',{date:s,rec,hrv:last?66:Math.round(48+i*.05+rec*.12+rnd()*6),rhr:last?53:Math.round(60-i*.02-rec*.05+rnd()*3),sleep:last?448:Math.round(375+rnd()*110),need:Math.round(465+rnd()*30),strain:last?5.8:Math.round(strain*10)/10,kcal:Math.round(2100+strain*60),steps:last?3120:Math.round(5000+rnd()*7000)},'bio_'+s); p=strain;
    if(i%4===1||last) add('body',{date:s,kg:Math.round((78.4-i*.016+rnd()*.7)*10)/10,waist:0},'body_'+s);
    const wk=Math.floor(i/7), kg=(a,b)=>Math.round((a+wk*b)/2.5)*2.5;
    const plan={1:['strength','Lower body',55,[{ex:'Back squat',sets:4,reps:5,kg:kg(70,1.3)},{ex:'Romanian deadlift',sets:3,reps:8,kg:kg(60,1)}]],2:['cardio','Easy run',38,[]],3:['strength','Upper body',50,[{ex:'Bench press',sets:4,reps:6,kg:kg(50,.7)},{ex:'Pull-up',sets:3,reps:8,kg:0}]],4:['strength','Deadlift day',50,[{ex:'Deadlift',sets:3,reps:5,kg:kg(90,1.5)},{ex:'Overhead press',sets:3,reps:6,kg:kg(32,.5)}]],5:['mobility','Mobility flow',25,[]],6:['cardio','Long run',62,[]]}[w];
    if(plan&&(last||rnd()<.88)){ const run=plan[0]==='cardio'; add('workout',{date:s,type:plan[0],title:plan[1],min:plan[2]+(last?0:Math.round(rnd()*8)),done:!last,rpe:last?0:run?5:7,km:run?Math.round((w===6?8+wk*.12:5+rnd())*10)/10:0,strain:last?0:Math.round((6+rnd()*6)*10)/10,hr:last?0:Math.round(118+rnd()*30),notes:'',sets:plan[3],whoopId:'',made:i}); }
    if(s>'2027-06-20'){ const M=[['Eggs and toast',26,420],['Dal, rice and curd',28,640],['Paneer wrap',32,560],['Whey shake',25,160],['Chicken and vegetables',42,520]]; add('fuel',{date:s,water:last?1250:1750+Math.round(rnd()*5)*250,meals:M.filter((_,k)=>last?k<2||k===3:rnd()<.85).map(([n,p,k])=>({n,p,k}))},'fuel_'+s); }
  }
  for(let d=addDays(end,1);d<=addDays(monday(end),6);d=addDays(d,1)){ const x={5:['mobility','Mobility flow',25],6:['cardio','Long run',65]}[dow(d)]; if(x) add('workout',planned(d,...x)); }
  add('athlete',{protein:125,kcal:2500,water:2500},'athlete');
}
