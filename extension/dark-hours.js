/*! @preserve Canvas Harness original creator: Flzsh. Project: org.flzsh.canvas-harness. */
// Dark hours: when the page is dark. By hand (the Light and Dark switch alone, as always: the default), with the
// computer's own setting, or by the clock between two times the student sets. It only ever presses the same Light or
// Dark switch the student has (the device's appearance record, through page-preferences.js), so a scene, a look, the
// colours and everything else stay as they were chosen. A press of Light or Dark by hand holds until the next change
// of the schedule (the next set time, or the computer's next change).
//   KEY            the device's record: {mode:'hand'|'system'|'clock', from:'HH:MM', to:'HH:MM', seen}
//                  (seen: the stretch of the schedule last acted on, so it acts once per stretch)
//   clean, wanted, epoch, decide, lastBoundary, nextBoundary, label   the schedule, worked out (no page needed)
//   panel(choices) the choice in the settings' "Light or dark" (customize-ui.js passes its own choices())
//   state()        what is chosen, as this page knows it now
(function(root){
 'use strict';
 const KEY='reserve:dark-hours',APPEARANCE='reserve:appearance',MODES=['hand','system','clock'],TIME=/^([01]\d|2[0-3]):([0-5]\d)$/;
 const DEFAULTS=Object.freeze({mode:'hand',from:'19:00',to:'07:00',seen:''});
 const E=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 function clean(value){
  const out={...DEFAULTS};
  if(value&&typeof value==='object'&&!Array.isArray(value)){
   if(MODES.includes(value.mode))out.mode=value.mode;
   if(TIME.test(value.from))out.from=value.from;
   if(TIME.test(value.to))out.to=value.to;
   if(typeof value.seen==='string')out.seen=value.seen.slice(0,80);
  }
  return out;
 }
 const minutes=time=>{const m=TIME.exec(String(time));return m?Number(m[1])*60+Number(m[2]):0;};
 // (the same from and until: never dark)
 function inWindow(cfg,date){
  const from=minutes(cfg.from),to=minutes(cfg.to),now=date.getHours()*60+date.getMinutes();
  if(from===to)return false;
  return from<to?now>=from&&now<to:now>=from||now<to;
 }
 const at=(date,day,m)=>new Date(date.getFullYear(),date.getMonth(),date.getDate()+day,Math.floor(m/60),m%60,0,0).getTime();
 function lastBoundary(cfg,date){
  let best=-Infinity;const now=date.getTime();
  for(const day of [-1,0])for(const m of [minutes(cfg.from),minutes(cfg.to)]){const b=at(date,day,m);if(b<=now&&b>best)best=b;}
  return best;
 }
 function nextBoundary(cfg,date){
  let best=Infinity;const now=date.getTime();
  for(const day of [0,1])for(const m of [minutes(cfg.from),minutes(cfg.to)]){const b=at(date,day,m);if(b>now&&b<best)best=b;}
  return best;
 }
 // what the schedule asks for now: 'dark', 'light', or null (by hand: nothing)
 function wanted(cfg,date,systemDark){
  cfg=clean(cfg);
  if(cfg.mode==='system')return systemDark?'dark':'light';
  if(cfg.mode==='clock')return inWindow(cfg,date)?'dark':'light';
  return null;
 }
 // which stretch of the schedule this is: it changes at each set time, and when the computer changes
 function epoch(cfg,date,systemDark){
  cfg=clean(cfg);
  if(cfg.mode==='system')return 'system:'+(systemDark?'dark':'light');
  if(cfg.mode==='clock')return `clock:${cfg.from}-${cfg.to}@${lastBoundary(cfg,date)}`;
  return '';
 }
 // What to do now, given the record, the theme as it is, the time and the computer's setting:
 // {theme: the theme to switch to, or null; seen: the stretch to remember, or null (nothing to do)}
 function decide(cfg,theme,date,systemDark){
  cfg=clean(cfg);
  if(cfg.mode==='hand')return {theme:null,seen:null};
  const stretch=epoch(cfg,date,systemDark);
  if(cfg.seen===stretch)return {theme:null,seen:null};
  const want=wanted(cfg,date,systemDark);
  return {theme:want!==(theme==='dark'?'dark':'light')?want:null,seen:stretch};
 }
 const hour=time=>{const m=minutes(time),h=Math.floor(m/60),mm=m%60;return `${h%12||12}${mm?':'+String(mm).padStart(2,'0'):''} ${h<12?'AM':'PM'}`;};
 // the clock's choice is named by its hours ("7 PM – 7 AM")
 function label(cfg=state){cfg=clean(cfg);return minutes(cfg.from)===minutes(cfg.to)?'By the clock':`${hour(cfg.from)} – ${hour(cfg.to)}`;}

 // ---- the settings' small drawings (72 x 48, as the list's other choices): a switch on its plate, a screen half
 //      dark, a clock
 const ART={
  hand:'<svg class="cz-on-paper" viewBox="0 0 72 48" width="72" height="48" aria-hidden="true"><path d="M25 7h22.4v34.4H25z" fill="#EBDBBC" transform="translate(1.4 1.7)"/><path d="M24.6 6.8c7.6-.3 15.2-.2 22.8.1.3 11.6.2 23.2-.1 34.8-7.6.3-15.2.2-22.8-.1-.2-11.6-.2-23.2.1-34.8z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M32 14.6c2.7-.1 5.4-.1 8 0 .1 6.3.1 12.6 0 18.9-2.7.1-5.4.1-8 0-.1-6.3-.1-12.6 0-18.9z" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/><path d="M33.4 16.2h5.2v7.6h-5.2z" fill="currentColor"/></svg>',
  system:'<svg viewBox="0 0 72 48" width="72" height="48" aria-hidden="true"><path d="M14 6h44v27H14z" fill="#C9D6DF" transform="translate(1.4 1.7)"/><path d="M36.4 7.4h20.4v24.4H36.4z" fill="#3E5586"/><path d="M13.8 5.8c14.8-.4 29.6-.3 44.4.1.3 9.1.2 18.1-.1 27.2-14.8.3-29.6.3-44.4-.1-.2-9-.2-18.1.1-27.2zM36 33.4v5.2M27 41.2c6-.7 12-.7 18 0" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M28.2 19.4a3.2 3.2 0 1 1-6.4 0a3.2 3.2 0 1 1 6.4 0z" fill="none" stroke="currentColor" stroke-width="1.2"/><path d="M48.6 14.6q-4.6 1-4.6 4.8t4.6 4.8q-2.6-1.6-2.6-4.8t2.6-4.8z" fill="#FAF9F5"/></svg>',
  clock:'<svg viewBox="0 0 72 48" width="72" height="48" aria-hidden="true"><path d="M52 24a16 16 0 1 1-32 0a16 16 0 1 1 32 0z" fill="#C9B6CC" transform="translate(1.4 1.7)"/><path d="M36.2 7.8c9.2-.2 16 7.2 15.9 16.4-.1 9-7.4 16-16.3 15.9-9-.1-16-7.4-15.9-16.4.1-8.6 7-15.8 16.6-15.7M36 24.2V13.6M36 24.2l7.2 4.2M36 9.6v2M50 24h-2M36 38.4v-2M22 24h2" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>'
 };

 // ---- this page
 let state=clean(null),started=false,timer=0,busy=Promise.resolve();
 const hooked=new WeakSet();
 const local=()=>root.chrome?.storage?.local||null;
 async function readRecord(){try{return clean((await local().get(KEY))[KEY]);}catch{return clean(state);}}
 async function readTheme(){try{const saved=(await local().get(APPEARANCE))[APPEARANCE];return saved?.theme==='dark'?'dark':'light';}catch{return 'light';}}
 function systemDark(){try{return !!root.matchMedia?.('(prefers-color-scheme: dark)')?.matches;}catch{return false;}}
 function plan(cfg,now){
  if(timer)clearTimeout(timer);timer=0;
  if(cfg.mode!=='clock')return;
  const next=nextBoundary(cfg,now);if(!Number.isFinite(next))return;
  // (a minute after the set time; never longer than an hour, so a computer that slept catches up)
  timer=setTimeout(tick,Math.max(1000,Math.min(next-now.getTime()+1500,3600000)));timer?.unref?.();
 }
 // Read the record afresh (another tab, or a press of Light or Dark, may have moved it), act once for this stretch.
 function tick(){
  busy=busy.catch(()=>{}).then(async()=>{
   if(!local())return;
   const cfg=await readRecord();state=cfg;
   const now=new Date(),todo=decide(cfg,await readTheme(),now,systemDark());
   if(todo.theme){
    const P=root.ReservePagePreferences;
    if(P){
     const store=local(),adapter={read:async key=>(await store.get(key))[key],write:(key,value)=>store.set({[key]:value}),remote:P.messenger?.()||null};
     await P.write(adapter,{theme:todo.theme});
    }
   }
   if(todo.seen!==null){
    const latest=await readRecord();
    if(latest.mode===cfg.mode&&latest.from===cfg.from&&latest.to===cfg.to){const next={...latest,seen:todo.seen};await local().set({[KEY]:next});state=next;}
   }
   plan(state,now);
  });
  return busy;
 }
 // A choice of the student's: known here at once (the page may draw the settings again before it is saved), then
 // saved, then acted on (a new choice acts now, whatever was done before).
 function save(patch){
  state=clean({...state,...patch,seen:''});
  busy=busy.catch(()=>{}).then(async()=>{if(!local())return;const latest=await readRecord();await local().set({[KEY]:clean({...latest,...patch,seen:''})});});
  return tick();
 }
 function onChange(event){
  const el=event.target,field=el?.dataset?.rdField;
  if(field==='dark-when'&&el.type==='radio'&&el.checked&&MODES.includes(el.value)){
   // (the hours show with the clock: shown here, as the next drawing of the settings will have them)
   const box=el.closest?.('.cz-group')?.querySelector?.('.cz-dark-hours');if(box)box.hidden=el.value!=='clock';
   void save({mode:el.value});
  }else if(field==='dark-hours'&&['from','to'].includes(el.dataset.end)&&TIME.test(el.value||'')){
   const patch={[el.dataset.end]:el.value},name=el.closest?.('.cz-group')?.querySelector?.('input[data-setting="darkWhen"][value="clock"]')?.closest?.('label')?.querySelector?.('strong');
   if(name)name.textContent=label({...state,...patch});
   void save(patch);
  }
 }
 // (the settings live in the page's own shadow root, which comes later, and again after a change of account)
 function hook(){
  const shadow=root.document?.getElementById?.('reserve-companion-host')?.shadowRoot;
  if(shadow&&!hooked.has(shadow)){hooked.add(shadow);shadow.addEventListener('change',onChange);}
 }
 function start(){
  if(started||!root.document||!local())return;
  // (Canvas's own assignment pages that Canvas Harness leaves as they are: nothing here either)
  if(root.ReserveSite?.vanillaPage?.(root.location))return;
  // (a pane of the desk, multitask: the page around it keeps the schedule and writes the theme, once)
  try{if(root.ReserveSite?.pane?.()===true)return;}catch{}
  started=true;
  local().get(KEY).then(saved=>{state=clean(saved?.[KEY]);return tick();}).catch(()=>{});
  root.chrome.storage.onChanged?.addListener?.((changes,area)=>{
   if(area!=='local'||!changes?.[KEY])return;
   const before=state,next=clean(changes[KEY].newValue);state=next;
   if(next.mode!==before.mode||next.from!==before.from||next.to!==before.to)void tick();
  });
  try{root.matchMedia?.('(prefers-color-scheme: dark)')?.addEventListener?.('change',()=>void tick());}catch{}
  root.document.addEventListener('visibilitychange',()=>{if(root.document.visibilityState==='visible')void tick();});
  root.addEventListener?.('focus',()=>void tick());
  hook();setInterval(hook,1500)?.unref?.();
 }

 // The choice in the settings' "Light or dark": its three ways, and the hours (shown with the clock).
 function panel(choices){
  if(typeof choices!=='function')return '';
  const s=state;
  return '<h4 class="cz-subhead">Dark</h4>'+
   choices('darkWhen','Dark',[['hand','By hand','',ART.hand],['system','With system','',ART.system],['clock',label(s),'',ART.clock]],{value:s.mode,cols:3,field:'dark-when'})
   +`<div class="cz-dark-hours"${s.mode==='clock'?'':' hidden'}><label class="rd-field"><span>From</span><input type="time" data-rd-field="dark-hours" data-end="from" value="${E(s.from)}" aria-label="Dark from"></label><label class="rd-field"><span>Until</span><input type="time" data-rd-field="dark-hours" data-end="to" value="${E(s.to)}" aria-label="Dark until"></label></div>`;
 }

 const api={KEY,MODES,DEFAULTS,clean,minutes,inWindow,wanted,epoch,decide,lastBoundary,nextBoundary,label,panel,ART,state:()=>({...state}),tick,save,onChange};
 root.ReserveDarkHours=api;
 if(typeof module==='object'&&module.exports)module.exports=api;
 // (start() asks site.js whether this page is left alone. Edge can run this file before the page-start group: then it waits a task,
 //  or for the page's own document, and nothing has been painted yet)
 else if(root.ReserveSite)start();
 else if(root.document)setTimeout(()=>{if(root.ReserveSite||root.document.readyState!=='loading')start();else root.document.addEventListener('DOMContentLoaded',start,{once:true});},0);
})(globalThis);
