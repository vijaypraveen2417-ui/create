'use strict';
// Talks to the "whoop" Edge Function. Results become ordinary records, so they sync like everything else.
const Whoop = {
  state:'unknown', msg:'', err:'', busy:false, code:'',
  redirect:()=>location.origin+location.pathname.replace(/index\.html$/,''),
  mark:()=>'planner27:whoop:'+Store.owner,
  last(){ try{ return +localStorage.getItem(this.mark())||0; }catch{ return 0; } },

  // WHOOP sends people back to the site with ?code=...&state=...
  capture(){
    const q=new URLSearchParams(location.search); if(!q.has('state')||!(q.has('code')||q.has('error'))) return;
    let want=''; try{ want=localStorage.getItem('planner27:whoopstate'); localStorage.removeItem('planner27:whoopstate'); }catch{}
    history.replaceState(null,'',location.pathname+'#/settings');
    if(q.has('error')) this.msg='The WHOOP connection was cancelled.';
    else if(!want||q.get('state')!==want) this.msg='The WHOOP connection could not be confirmed. Please connect again from this browser.';
    else this.code=q.get('code');
  },
  async call(body){
    const {data,error}=await Sync.sb.functions.invoke('whoop',{body});
    if(!error) return data;
    let m=''; try{ m=(await error.context.json()).error||''; }catch{}
    throw new Error(m||(error.context?.status===404?'The WHOOP function is not set up in Supabase yet.':'Could not reach the WHOOP connection. Try again later.'));
  },
  async connect(){
    const A='ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789', state=[...crypto.getRandomValues(new Uint32Array(8))].map(n=>A[n%A.length]).join('');
    try{
      const {url}=await this.call({action:'start',state,redirect:this.redirect()});
      localStorage.setItem('planner27:whoopstate',state); location.href=url;
    }catch(e){ this.msg=e.message; render(); }
  },
  async signedIn(){
    if(this.code){
      const code=this.code; this.code='';
      try{ await this.call({action:'connect',code,redirect:this.redirect()}); toast('WHOOP connected'); await this.sync(true,60); }
      catch(e){ this.msg=e.message; render(); }
    } else this.sync();
  },
  async sync(force,days){
    if(!Sync.user||this.busy||!navigator.onLine) return;
    if(!force&&(Date.now()-this.last()<15*60000||this.state==='off')) { if(this.state==='unknown'&&this.last()) this.state='on'; return; }
    this.busy=true; this.err=''; if(force) this.msg=''; if(route.v==='settings') renderWhenIdle();
    const me=Sync.user.id;
    try{
      await Sync.run(); // see what other devices already imported
      const gap=this.last()?Math.ceil((Date.now()-this.last())/864e5)+3:60;
      const r=await this.call({action:'sync',days:days||Math.max(7,gap)});
      if(Sync.user?.id===me){
        this.state=r.connected?'on':'off';
        if(r.connected){ this.take(r); try{ localStorage.setItem(this.mark(),Date.now()); }catch{} }
      }
    }catch(e){ this.err=e.message; }
    this.busy=false; renderWhenIdle();
  },
  take({days,workouts}){
    let n=0; const put=(id,kind,data)=>{ const o=Store.recs[id]; if(o&&!o.d&&Object.entries(data).every(([k,v])=>o.data[k]===v)) return; Store._write(id,kind,{...(o&&!o.d?o.data:{}),...data}); n++; };
    for(const d of days){ const c=cleanRecord({id:'bio_'+d.date,kind:'bio',data:d}); if(c) put(c.id,'bio',c.data); }
    for(const w of workouts){
      if(!inSpan(w.date)) continue;
      const own='whoop_'+w.whoopId, live=Object.values(Store.recs).filter(r=>r.kind==='workout'&&!r.d);
      const facts={whoopId:w.whoopId,min:w.min,strain:w.strain,hr:w.hr,...(w.km?{km:w.km}:{})}, type=sportType(w.sport);
      const have=live.filter(r=>r.data.whoopId===w.whoopId), kept=have.find(r=>r.id!==own)||have[0];
      if(kept){ put(kept.id,'workout',facts); if(have.length>1&&kept.id!==own) Store._write(own,'workout',{},true); continue; }
      if(Store.recs[own]?.d) continue; // removed by the user
      const plan=live.find(r=>r.data.date===w.date&&!r.data.whoopId&&r.data.type===type);
      if(plan) put(plan.id,'workout',{...facts,done:true});
      else put(own,'workout',{date:w.date,type,title:w.sport.replace(/[_-]+/g,' ').replace(/^./,c=>c.toUpperCase()).slice(0,120),done:true,rpe:0,km:0,notes:'',sets:[],made:Date.now(),...facts});
    }
    if(n) Store.changed();
  },
  async disconnect(){ try{ await this.call({action:'disconnect'}); this.state='off'; try{ localStorage.removeItem(this.mark()); }catch{} toast('WHOOP disconnected'); }catch(e){ this.msg=e.message; } render(); },
};
function sportType(s){
  s=s.toLowerCase().replace(/[_-]+/g,' ');
  if(/weight|strength|powerlift|functional|crossfit|hiit|box fit/.test(s)) return 'strength';
  if(/yoga|pilates|stretch|mobility|meditat|barre/.test(s)) return 'mobility';
  if(/run|cycl|spin|swim|row|walk|hik|elliptical|stair|ski|jump rope|cardio|rucking/.test(s)) return 'cardio';
  if(/activity|other/.test(s)) return 'other';
  return 'sport';
}
