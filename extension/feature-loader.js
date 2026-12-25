/*! Small document bootstrap; early drawings self-check, remaining add-ons load through the worker. */
(function(){
 'use strict';
 if(window.top!==window&&globalThis.ReserveSite?.pane?.()!==true||globalThis.ReserveFeatureLoad||!globalThis.ReserveSite?.supported(location.href))return;
 // Multitask (the desk): a pane of the desk (site.js pane(), a frame the worker checked). The worker put this file and the
 // pane's add-ons into it in one go (pane-worker.js), so a pane never asks the worker: it reads the saved choice itself, as
 // the worker answers a page. It writes no first-frame hint: Canvas's site storage is the top page's too.
 const pane=globalThis.ReserveSite?.pane?.()===true;
 let revision=0;
 function hint(selection){
  // (switched off on Canvas the selection is empty: the hint keeps what the student chose, for the day it is on again)
  if(selection?.off||pane)return;
  try{
   localStorage.setItem('reserve:features-hint',JSON.stringify({preset:selection.preset,enabled:selection.enabled}));
   if(!selection.enabled.includes('canvas-nav'))localStorage.removeItem('reserve:navEarly');
  }catch{}
 }
 // "On Canvas" switched in the popup while this tab is open: the page in front of the student becomes the one they asked
 // for. Not while something has been typed here (a reply, a submission comment), nor while the focus is in a frame (Canvas's
 // text editor types in one, out of this page's hearing): then the page holds until its next load.
 // An assignment or submission page is never reloaded by Canvas Harness (typing there can sit inside Canvas's editor
 // frame, where this page cannot see it, and a chosen file would be lost): what it draws there follows the switch at once.
 const handIn=globalThis.ReserveSite?.vanillaPage?.(location)===true;
 let typed=false;
 if(!handIn)document.addEventListener?.('input',event=>{
  const at=event.composedPath?.()[0]||event.target;
  if(at&&(at.isContentEditable||/^(INPUT|TEXTAREA|SELECT)$/.test(at.tagName||'')))typed=true;
 },true);
 // (with the desk up, a pane with work in it holds the tab too: desk-shell.js busy)
 const holding=()=>handIn||typed||document.activeElement?.tagName==='IFRAME'||globalThis.ReserveMultitaskDesk?.busy?.()===true;
 // While Screen sharing is on (demo-mode.js leaves a mark of it in this Canvas's own storage) a page stays unseen from its
 // first frame until that file is here and has covered the name and the grades: else the real ones are painted until then.
 // It takes this sheet over. Five seconds at most, and not at all once nothing is to come. Home's own cover stays in view.
 const SHARING='reserve:demo-on';
 let unseen=null;
 function show(){
  if(unseen?.hasAttribute('data-rd-demo-wait'))unseen.remove();
  unseen=null;
 }
 function hold(){
  try{
   if(localStorage.getItem(SHARING)!=='1'||!document.documentElement)return;
   unseen=document.createElement('style');
   unseen.setAttribute('data-rd-demo-wait','');
   unseen.textContent='html:not(.reserve-startup-active){visibility:hidden!important}';
   document.documentElement.append(unseen);
   globalThis.setTimeout(show,5000);
  }catch{}
 }
 if(!handIn&&!pane)hold();
 // Keep the next document's prepaint selection current without changing this
 // document's snapshot. A pending worker reply must not restore an older hint.
 globalThis.chrome?.storage?.onChanged?.addListener((changes,area)=>{
  if(area!=='local')return;
  const on=changes['reserve:enabled'];
  if(on&&(on.newValue===false)!==(on.oldValue===false)){
   try{globalThis.ReserveFeatures?.setSwitch?.(on.newValue!==false);}catch{}
   if(!holding()){location.reload();return;}
  }
  if(changes['reserve:features']&&globalThis.ReserveFeatures){revision++;hint(globalThis.ReserveFeatures.resolve(changes['reserve:features'].newValue));}
 });
 // A worker that was stopped or restarted during the ask drops it (the message fails or comes back empty): two more
 // asks, 1 and 3 s apart, while the cover holds. An explicit refusal is final.
 async function ask(){
  for(let i=0;;i++){
   let reply,failed;
   try{reply=await chrome.runtime.sendMessage({target:'ch-features',op:'load'});}catch(error){failed=error;}
   if(reply||i>=2){if(!reply&&failed)throw failed;return reply;}
   await new Promise(done=>globalThis.setTimeout(done,i?3000:1000));
  }
 }
 // A pane's answer: the student's saved choice as the worker gives it to a Canvas page (background.js canvasPrefs and
 // loadFeatures): switched off on Canvas it selects nothing; AI help only with its record (and never in a pane: features.js).
 async function own(){
  const F=globalThis.ReserveFeatures,saved=await chrome.storage.local.get([F.KEY,F.ON]);
  const prefs=saved?.[F.ON]===false?F.forSwitch(saved?.[F.KEY],false):saved?.[F.KEY],selection=F.resolve(prefs);
  return {
   ok:true,
   preset:selection.preset,
   enabled:selection.enabled,
   ...(selection.off?{off:true}:{}),
   ...(selection.aiUnlocked?{aiUnlock:F.normalize(prefs).aiUnlock}:{})
  };
 }
 // The worker's pane registration (pane-worker.js 'chd-pane-gate'), asked for on each load while the desk is on (its shell
 // is in this document): the worker makes it, or brings it up to date, once a worker life.
 function paneGate(){try{Promise.resolve(chrome.runtime.sendMessage({type:'chd-pane-gate'})).catch(()=>{});}catch{}}
 // Edge runs an extension's content-script groups in the order of their internal ids compared as text ("_mc_10" before
 // "_mc_9"), not as the manifest lists them: this file, last in the second group, can run before features.js of the
 // first. Wait for it a task at a time, so the early drawings still confirm their hint first.
 if(!globalThis.ReserveFeatures)globalThis.ReserveFeatureOrderSwapped=true;// (for content.js's start-up record)
 const featuresReady=new Promise(done=>{
  let n=0;
  (function look(){if(globalThis.ReserveFeatures||++n>40)done(globalThis.ReserveFeatures);else globalThis.setTimeout(look,n<4?0:25);})();
 });
 // Static art must confirm its hint and reconcile before modules injected by
 // the worker capture it, including when this document has a stale hint.
 globalThis.ReserveFeatureLoad=featuresReady.then(features=>features?.earlyReady).then(async()=>{
  const reading=revision,reply=pane?await own():await ask();
  if(!reply?.ok)throw Error(reply?.error||'Canvas Harness could not load.');
  // Only the content world can write the Canvas origin's synchronous prepaint hint.
  if(revision===reading)hint(reply);
  // (Screen sharing or all of Canvas Harness was switched off since: the page shows, and the mark goes)
  if(unseen&&!reply.enabled?.includes('demo-mode')){
   show();
   try{localStorage.removeItem(SHARING);}catch{}
  }
  document.dispatchEvent(new Event('reserve:features-ready'));
  if(!pane&&globalThis.ReserveMultitaskDesk&&globalThis.ReserveFeatures?.enabled?.('desk'))paneGate();
  return reply;
 }).catch(error=>{
  globalThis.ReserveStartup?.release();
  show();
  console.warn('Canvas Harness:',error.message);
  return {ok:false,error:error.message};
 });
})();
