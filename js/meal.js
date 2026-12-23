'use strict';
// Snap a meal: a photo goes to the "meal" Edge Function, which returns foods with weights and nutrients per 100 g.
// The person checks the weights, then the totals are saved with the meal. The photo itself is not kept.
const Snap={day:'',img:'',items:[],name:'',note:'',sure:'',ask:'',run:0};
const nutFmt=(v,u)=>`${v>=100?Math.round(v).toLocaleString('en'):v>=10?Math.round(v):Math.round(v*10)/10} ${u}`;
const snapSum=()=>{ const t={kcal:0,p:0}; for(const [k] of NUTS) t[k]=0; for(const x of Snap.items) for(const k in t) t[k]+=(x.per[k]||0)*x.g/100; return t; };
const nutRows=(t,dv)=>`<table class="plain nuts">${NUTS.map(([k,l,u,d])=>`<tr><td>${l}</td><td>${nutFmt(t[k]||0,u)}</td>${dv?`<td>${d?Math.round((t[k]||0)/d*100)+'%':''}</td>`:''}</tr>`).join('')}</table>`;
const snapBtn=s=>`<button type="button" class="btn pri snapbtn" data-act="snap" data-arg="${s}"><span aria-hidden="true">📷</span> Snap a meal</button>`;

function snapDlg(s){
  Object.assign(Snap,{day:s,img:'',items:[],name:'',note:'',sure:'',ask:''}); Snap.run++;
  if(!Sync.user) return openDlg(`${head('Snap a meal')}<p>${DEMO?'This is the sample year. Open your own planner to use the camera.':'Sign in first. The photo reader works with your account.'}</p><div class="foot"><span class="sp"></span>${DEMO?'<a class="btn pri" href="./#/fuel">Go to my planner</a>':btn('auth','in','Sign in','pri')}</div>`);
  snapPick('');
}
const pickers=()=>`<div class="row snaprow"><label class="btn pri"><input type="file" accept="image/*" capture="environment" data-change="snapFile">📷 Take photo</label><label class="btn"><input type="file" accept="image/*" data-change="snapFile">Choose photo</label></div>`;
function snapPick(err){
  openDlg(`${head('Snap a meal')}<p>Take the photo from slightly above, with the whole plate in view. A spoon or your hand beside it helps to judge the size.</p>${pickers()}<p class="err" role="alert">${esc(err)}</p><p class="hint">Your photo is sent to Google’s free AI, and Google may use it to improve its products. Keep people and private papers out of the picture. This planner does not keep the photo.</p>`);
}
// Shrinks the photo: quicker to send, and it drops the location stored in the file.
async function shrink(file){
  const url=URL.createObjectURL(file);
  try{
    const im=new Image(); im.src=url; await im.decode();
    const k=Math.min(1,1280/Math.max(im.naturalWidth,im.naturalHeight)), c=document.createElement('canvas');
    c.width=Math.max(1,Math.round(im.naturalWidth*k)); c.height=Math.max(1,Math.round(im.naturalHeight*k));
    const x=c.getContext('2d'); x.fillStyle='#fff'; x.fillRect(0,0,c.width,c.height); x.drawImage(im,0,0,c.width,c.height);
    return c.toDataURL('image/jpeg',.85);
  } finally { URL.revokeObjectURL(url); }
}
async function snapFile(file){
  if(!file) return; const run=++Snap.run;
  try{ const img=await shrink(file); if(run!==Snap.run||!$('#dlg').open) return; Snap.img=img; snapReady(''); }
  catch{ if(run===Snap.run&&$('#dlg').open) snapPick('That photo could not be opened. Try another one.'); }
}
const snapNote=()=>`<label class="fld">Anything the photo can’t show? (optional)<input name="note" maxlength="300" value="${esc(Snap.note)}" placeholder="2 rotis, cooked in ghee, half eaten"></label>`;
function snapReady(err){
  openDlg(`<form data-form="snap">${head('Snap a meal')}<img class="shot" src="${Snap.img}" alt="Your meal photo">${snapNote()}<p class="err" role="alert">${esc(err)}</p><div class="foot">${btn('snap',Snap.day,'New photo')}<span class="sp"></span><button class="btn pri">Read this meal</button></div></form>`);
}
async function snapRead(note){
  Snap.note=note; const run=++Snap.run, back=Snap.items.length?snapResult:snapReady;
  if(!navigator.onLine) return back('You are offline. Connect to the internet and try again.');
  openDlg(`${head('Reading your meal')}<img class="shot busy" src="${Snap.img}" alt="Your meal photo"><p role="status">Finding the foods and weighing them up. This can take up to a minute.</p>`);
  let r=null, m='';
  try{
    const {data,error}=await Sync.sb.functions.invoke('meal',{body:{image:Snap.img.split(',')[1],note}});
    if(error){ try{ m=(await error.context.json()).error||''; }catch{} m||=error.context?.status===404?'The photo reader is not set up in Supabase yet.':'Could not reach the photo reader. Try again in a minute.'; }
    else r=data;
  }catch{ m='Could not reach the photo reader. Try again in a minute.'; }
  if(run!==Snap.run||!$('#dlg').open) return; // closed or replaced meanwhile
  if(m) return back(m);
  if(!r.food) return back('No food was found in this photo. Try another one, or add a note.');
  Object.assign(Snap,{items:r.items,name:r.name,sure:r.sure,ask:r.ask}); snapResult('');
}
const snapTotals=()=>{ const t=snapSum(); return `<div class="big4">${[['Calories',nutFmt(t.kcal,'kcal')],['Protein',nutFmt(t.p,'g')],['Carbs',nutFmt(t.c,'g')],['Fat',nutFmt(t.f,'g')]].map(([l,v])=>`<div><span>${l}</span><b>${v}</b></div>`).join('')}</div>`; };
function snapResult(err){
  const w={high:'Quite sure about this one.',medium:'Fairly sure. Check the weights.',low:'Not very sure. Please check the foods and weights.'}[Snap.sure];
  openDlg(`<form data-form="snapSave">${head('Check your meal')}<div class="snaphead"><img src="${Snap.img}" alt="Your meal photo"><label class="fld">Meal<input name="n" maxlength="80" required value="${esc(Snap.name)}"></label></div>
   <div id="snaptot" aria-live="polite">${snapTotals()}</div>
   <p class="hint">${w} Change a weight and everything updates.</p>
   <ul class="list foods">${Snap.items.map((x,i)=>`<li><span>${esc(x.n)}<small class="sub" id="fk${i}">${foodLine(x)}</small></span><label><input type="number" inputmode="numeric" min="0" max="3000" value="${x.g}" data-food="${i}" aria-label="${esc(x.n)}, grams"> g</label>${icon('snapDrop',i,'Remove '+x.n,'x')}</li>`).join('')}</ul>
   <details><summary>All nutrients</summary><div id="snapnuts">${nutRows(snapSum())}</div></details>
   <div class="again">${Snap.ask?`<p><b>${esc(Snap.ask)}</b></p>`:''}${snapNote()}${btn('snapAgain','','Read again with this note','sm')}</div>
   <p class="err" role="alert">${esc(err)}</p><div class="foot">${btn('snap',Snap.day,'New photo')}<span class="sp"></span><button class="btn pri">Add meal</button></div></form>`);
}
const foodLine=x=>`${Math.round(x.per.kcal*x.g/100)} kcal, ${nutFmt(x.per.p*x.g/100,'g')} protein`;
document.addEventListener('input',e=>{ const i=e.target.dataset.food; if(i===undefined) return; const x=Snap.items[i]; x.g=Math.min(3000,Math.max(0,+e.target.value||0)); $('#fk'+i).textContent=foodLine(x); $('#snaptot').innerHTML=snapTotals(); $('#snapnuts').innerHTML=nutRows(snapSum()); });

$('#dlg').addEventListener('close',()=>{ Snap.run++; Snap.img=''; }); // a late answer must not reopen it
const SNAP_ACT={
  snap:snapDlg,
  snapDrop(i){ keepName(); Snap.items.splice(+i,1); Snap.items.length?snapResult(''):snapReady('All foods were removed. Read the photo again or take a new one.'); },
  snapAgain(){ keepName(); snapRead($('#dlg [name=note]').value.trim()); },
};
const keepName=()=>{ const n=$('#dlg [name=n]'); if(n) Snap.name=n.value; const t=$('#dlg [name=note]'); if(t) Snap.note=t.value; };
const SNAP_FORM={
  snap(v){ snapRead(v('note')); return ''; },
  snapSave(v,d,id,err){
    const t=snapSum(); if(!t.kcal&&!t.p){ err('Enter a weight for at least one food.'); return ''; }
    const x={}; for(const [k] of NUTS) x[k]=Math.round(t[k]*10)/10;
    addMeal(Snap.day,{n:v('n')||'Meal',p:Math.round(t.p),k:Math.round(t.kcal),x}); Snap.img=''; Snap.items=[]; return 'Meal added';
  },
};
// The day's vitamins, minerals and the rest, from meals that came from a photo.
function nutPanel(f){
  const full=f.meals.filter(m=>m.x), t={}; if(!full.length) return `<section class="panel"><h2>Nutrients</h2><p class="hint">Snap a meal to see carbs, fat, fibre, vitamins and minerals here.</p></section>`;
  for(const [k] of NUTS) t[k]=full.reduce((a,m)=>a+(m.x[k]||0),0);
  const left=f.meals.length-full.length;
  return `<section class="panel"><div class="ph"><h2>Nutrients</h2><span>of a general daily guide</span></div>${nutRows(t,1)}<p class="hint">Estimated from ${plural(full.length,'photo')}.${left?` ${plural(left,'meal')} typed by hand ${left===1?'is':'are'} not included.`:''} Vitamins and minerals are rough. The guide is the US daily value for adults; for saturated fat and sodium it is a limit, not a goal.</p></section>`;
}
