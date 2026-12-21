'use strict';
// Local first: changes are saved on the device, then sent. The newest edit of a record wins.
const Sync = {
  sb:null, user:null, state:'off', busy:false, again:false, timer:0, recovering:false,
  ready:!!(window.PLANNER_CONFIG?.supabaseUrl && window.PLANNER_CONFIG?.supabaseKey) && !DEMO,

  init(){
    const last=(()=>{try{return localStorage.getItem('planner27:owner')}catch{return null}})()||'guest';
    Store.load(last);
    if(!this.ready||!window.supabase) return;
    this.sb=supabase.createClient(PLANNER_CONFIG.supabaseUrl,PLANNER_CONFIG.supabaseKey);
    this.state=last==='guest'?'guest':'expired';
    // Supabase advises against calling its client inside this callback, hence setTimeout.
    this.sb.auth.onAuthStateChange((ev,ses)=>setTimeout(()=>this.onAuth(ev,ses),0));
    Store.listeners.push(()=>this.soon());
    addEventListener('online',()=>this.run());
    addEventListener('offline',()=>this.set('offline'));
    document.addEventListener('visibilitychange',()=>{ this.run(); if(!document.hidden) Whoop.sync(); });
    setInterval(()=>{ if(!document.hidden) this.run(); },60000);
  },
  set(s){ if(!this.user&&s!=='guest'&&s!=='expired') return; this.state=s; renderTop(); },
  async onAuth(ev,ses){
    if(ev==='PASSWORD_RECOVERY'){ this.recovering=true; openAuth('newpass'); }
    if(!ses){
      this.user=null;
      // A lost session keeps the data on this device; only the Sign out button removes it.
      this.state=Store.owner==='guest'?'guest':'expired'; renderAll(); return;
    }
    const fresh=this.user?.id!==ses.user.id; this.user=ses.user;
    if(!fresh) return;
    const fromGuest=Store.owner==='guest';
    if(Store.owner!==ses.user.id){ Store.load(ses.user.id); Store.save(); }
    renderAll();
    const ok=await this.run(); if(ok) await Whoop.signedIn();
    if(fromGuest&&ok) this.offerGuest();
  },
  offerGuest(){
    const mine=Store.live('guest').filter(r=>r.kind!=='settings');
    if(!mine.length) return;
    confirmBox('Bring your plans with you?',`${plural(mine.length,'item')} made on this device before you signed in can move into your account.`,'Move into account',()=>{
      for(const r of Store.live('guest')){
        const have=Store.get(r.id);
        if(!have) Store._write(r.id,r.kind,r.data);
        else if(r.kind==='day') Store._write(r.id,'day',{mood:have.mood||r.data.mood,good:have.good||r.data.good,note:[have.note,r.data.note].filter(Boolean).join('\n\n')});
      }
      Store.forget('guest'); Store.changed(); renderAll(); toast('Moved into your account');
    });
  },
  soon(){ if(!this.user) return; clearTimeout(this.timer); this.timer=setTimeout(()=>this.run(),1200); },
  async run(){
    if(!this.user) return false;
    if(!navigator.onLine){ this.set('offline'); return false; }
    if(this.busy){ this.again=true; return false; }
    this.busy=true; this.set('syncing'); let ok=false;
    const me=this.user.id;
    try{
      await this.push(me); const got=await this.pull(me);
      ok=true; if(this.user?.id===me) this.set('synced');
      if(got) renderWhenIdle();
    }catch(e){ console.warn('Sync failed',e); this.error=e?.message||''; this.set('error'); }
    this.busy=false;
    if(this.again){ this.again=false; return this.run(); }
    return ok;
  },
  async push(me){
    const list=Store.dirty();
    for(let i=0;i<list.length;i+=200){
      const part=list.slice(i,i+200);
      const {error}=await this.sb.from('planner_records').upsert(part.map(r=>({user_id:me,id:r.id,kind:r.kind,data:r.data,updated_at:r.u,deleted:r.d})),{onConflict:'user_id,id'});
      if(error) throw error;
      if(Store.owner!==me) return;
      for(const r of part){ const c=Store.recs[r.id]; if(c&&c.u===r.u) c.p=0; }
      Store.save();
    }
  },
  async pull(me){
    const SIZE=500; let got=0, max=Store.cursor;
    // Look back a minute so that a write that was still landing last time is not missed.
    let from=new Date(Math.max(0,Store.cursor-60000)).toISOString();
    for(;;){
      const {data,error}=await this.sb.from('planner_records').select('id,kind,data,updated_at,deleted,synced_at').gte('synced_at',from).order('synced_at').order('id').limit(SIZE);
      if(error) throw error;
      if(Store.owner!==me) return 0;
      for(const r of data){
        max=Math.max(max,Date.parse(r.synced_at));
        const c=Store.recs[r.id];
        if(!KINDS.includes(r.kind)||(c&&c.u>=+r.updated_at)) continue;
        Store.recs[r.id]={id:r.id,kind:r.kind,data:r.data,u:+r.updated_at,d:r.deleted,p:0}; got++;
      }
      if(data.length<SIZE||data.at(-1).synced_at===from) break;
      from=data.at(-1).synced_at;
    }
    if(got||max!==Store.cursor){ Store.cursor=max; Store.save(); }
    return got;
  },
  async signOut(){
    await this.run();
    const left=Store.dirty().length, go=async()=>{
      const me=Store.owner;
      await this.sb.auth.signOut({scope:'local'});
      this.user=null; Whoop.state='unknown'; Whoop.msg=Whoop.err=''; Store.forget(me); Store.load('guest'); this.state='guest'; location.hash='#/year'; renderAll(); toast('Signed out');
    };
    if(left) confirmBox('Sign out with unsynced changes?',`${plural(left,'change')} could not be sent yet and will be lost if you sign out now.`,'Sign out anyway',go,true);
    else await go();
  },
};
