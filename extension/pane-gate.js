/*! @preserve Canvas Harness original creator: Flzsh. Project: org.flzsh.canvas-harness. */
// Multitask (the desk): the pane gate, the first script in every Canvas frame (the worker's 'ch-pane' registration, all
// frames, document_start). It returns at once unless this window is a pane of the desk: a same-origin direct child of the
// top page whose frame element carries the desk's token (data-chd-pane).
// In a pane, before Canvas paints:
//   - Canvas's menus, crumbs and footer and Canvas Harness's dock and update slip are hidden (the same rules as pane.css);
//   - the PDF host is claimed, so pdf-host.js keeps only its click matchers here (the desk opens PDFs beside);
//   - a quiz (its page or one being taken) and a hand-in page not opened live are stopped where they land, and the desk is
//     told (chd-pane-full, chd-pane-handin): a quiz never runs in a pane, a hand-in is shown as a reading view;
//   - the worker is asked to check the frame and put Canvas Harness in (chd-pane-load). Refused: the hiding rules go, and Canvas shows
//     as it is (the desk marks the pane data-desk-gate="none").
// The bus is not here yet, so the two stop messages go as its raw envelopes (spec §7.1). What a path is comes from
// pane-path.js (the registration loads it first): the worker and the desk read paths with the same code.
(function(root){
 'use strict';
 const TOKEN=/^[A-Za-z0-9_-]{16,64}$/,PANE=/^chd-pane-([A-Za-z0-9][A-Za-z0-9_-]{0,39})$/;
 // the chrome a pane leaves to the top page (pane.css is the same text)
 const CSS='#header,#left-side,.ic-app-nav-toggle-and-crumbs,#footer,#reserve-update-slip{display:none!important}\n#wrapper{margin-left:0!important}\n';
 const Path=()=>{try{return root.ReservePanePath||(typeof require==='function'?require('./pane-path.js'):null);}catch{return null;}};
 // where a pane must not stay: 'full' (a quiz, its page or one being taken), 'handin' (a hand-in page other than the one
 // assignment this pane was opened live on), 'odd' (an address that cannot be placed: never live in a pane), or ''.
 // live: '<course>/<assignment>' (the frame's data-chd-live). No pane-path.js: nothing can be placed, so every page stops.
 // (search: the query, where signing in as someone else and downloads show)
 function stopFor(pathname,live='',search=''){
  const P=Path();
  return P?P.stopFor(pathname,typeof live==='string'?live:'',search):'odd';
 }
 // The pause (a trial found: a pane the student is not using still reports visibilityState 'visible', so
 // nothing of Canvas Harness's pauses by itself). This content-script world's own timers are wrapped (Canvas's page scripts, in their
 // own world, are not touched): while the pane is not focused, or not shown,
 //   - an interval of SLOW ms or more (the 10 s update watch, Home's 15 s clock and 60 s "Updated" line, any polling)
 //     skips its ticks, and one skipped tick runs at once when the pane is focused again;
 //   - an animation loop (a frame asked for from a frame's callback, LOOP frames in a row) is slowed to one frame every
 //     250 ms (shown) or 1 s (not shown), so a loop that counts by time still ends where it should;
 //   - one-off frames and timers, and intervals shorter than SLOW (a running focus timer's second hand, screen sharing's
 //     look for new pages to mask), run as ever.
 // set(focused, shown) comes from the desk (pane-client.js 'chd-pane-state'); until then nothing is paused.
 const SLOW=5000,LOOP=3,SLOW_FRAME={shown:250,hidden:1000};
 function pace(win){
  const real={si:win.setInterval,ci:win.clearInterval,st:win.setTimeout,ct:win.clearTimeout,raf:win.requestAnimationFrame,caf:win.cancelAnimationFrame};
  let focused=true,shown=true,depth=-1,seq=0;
  const slow=new Map(),held=new Map();
  const paused=()=>!focused||!shown;
  if(typeof real.si==='function'&&typeof real.ci==='function'){
   win.setInterval=function(fn,ms,...args){
    if(typeof fn!=='function'||!(Number(ms)>=SLOW))return real.si.call(win,fn,ms,...args);
    const rec={fn,args,missed:false};
    const id=real.si.call(win,()=>{if(paused()){rec.missed=true;return;}rec.fn.apply(win,rec.args);},ms);
    slow.set(id,rec);return id;
   };
   win.clearInterval=function(id){slow.delete(id);return real.ci.call(win,id);};
  }
  const run=(fn,t,d)=>{const before=depth;depth=d;try{fn.call(win,t);}finally{depth=before;}};
  if(typeof real.raf==='function'&&typeof real.caf==='function'&&typeof real.st==='function'){
   win.requestAnimationFrame=function(fn){
    if(typeof fn!=='function')return real.raf.call(win,fn);
    const d=depth+1;
    if(!paused()||d<LOOP)return real.raf.call(win,t=>run(fn,t,d));
    // (the loop's next frames keep its depth: it stays slowed until the pane is in use again)
    const id=-(++seq),rec={id,fn,d,timer:0,frame:0};
    rec.timer=real.st.call(win,()=>{rec.timer=0;rec.frame=real.raf.call(win,t=>{held.delete(id);run(fn,t,d);});},shown?SLOW_FRAME.shown:SLOW_FRAME.hidden);
    held.set(id,rec);return id;
   };
   win.cancelAnimationFrame=function(id){
    const rec=held.get(id);
    if(rec){held.delete(id);if(rec.timer)real.ct.call(win,rec.timer);if(rec.frame)real.caf.call(win,rec.frame);return;}
    return real.caf.call(win,id);
   };
  }
  function set(nowFocused,nowShown){
   const was=paused();focused=nowFocused!==false;shown=nowShown!==false;
   if(!was||paused())return;
   // back in use: a skipped slow tick runs now, and a slowed loop takes its next frame at once
   for(const rec of slow.values())if(rec.missed){rec.missed=false;try{rec.fn.apply(win,rec.args);}catch(error){real.st.call(win,()=>{throw error;},0);}}
   for(const rec of held.values())if(rec.timer){real.ct.call(win,rec.timer);rec.timer=0;rec.frame=real.raf.call(win,t=>{held.delete(rec.id);run(rec.fn,t,rec.d);});}
  }
  // (a gate refused: nothing stays paused, and the window has its own timers again, unless the page put in its own since)
  const ours={
   setInterval:win.setInterval,
   clearInterval:win.clearInterval,
   requestAnimationFrame:win.requestAnimationFrame,
   cancelAnimationFrame:win.cancelAnimationFrame
  };
  function restore(){
   set(true,true);
   for(const [k,v] of [['setInterval',real.si],['clearInterval',real.ci],['requestAnimationFrame',real.raf],['cancelAnimationFrame',real.caf]])if(typeof v==='function'&&win[k]===ours[k])win[k]=v;
  }
  return {set,restore,get paused(){return paused();},get slow(){return slow.size;},get held(){return held.size;}};
 }
 if(typeof module==='object'&&module.exports){module.exports={stopFor,CSS,TOKEN,PANE,pace,SLOW,LOOP,SLOW_FRAME};return;}

 let frame=null,token='';
 try{
  if(root.top===(root.window||root)||root.parent!==root.top)return;
  frame=root.frameElement;
  if(!frame?.hasAttribute?.('data-chd-pane'))return;
  token=String(frame.getAttribute('data-chd-pane')||'');
 }catch{return;}
 if(!TOKEN.test(token)||root.ReservePaneGate)return;
 const doc=root.document,loc=root.location,origin=loc.origin;
 const id=PANE.exec(String(frame.getAttribute('name')||root.name||''))?.[1]||'';
 // (the one assignment this pane may hand in on: '<course>/<assignment>', or '')
 const live=Path()?.liveKey?.(String(frame.getAttribute('data-chd-live')||''))||'';
 const post=(type,body)=>{try{root.parent.postMessage({ns:'chd-mt',v:1,type,token,body},origin);return true;}catch{return false;}};
 // asked: this document asked the worker (only then may it be verified); stopped: it was stopped where it landed;
 // followed: this document's own press handler followed a press (its mark is for the next document: kept)
 let verified=false,pacer=null,asked=false,stopped=false,followed=false;
 // held: a press on a file waiting here for pane-client.js (its press handlers, and pdf-host.js's, come with it)
 let held=null;
 const gate={
  get verified(){return verified;},
  get asked(){return asked;},
  get stopped(){return stopped;},
  get pressed(){return followed;},
  // (the pause: true while the pane is not focused or not shown)
  get paused(){return !!pacer?.paused;},
  token,pane:id,live,
  get path(){return loc.pathname+loc.search;},
  get kind(){try{return root.ReserveMultitaskBus?.pageKind?.(loc.href)||(Path()?.classify?.(loc.pathname)?.assignment?'assignment':'other');}catch{return 'other';}},
  // (the worker, through its check in this document, before any Canvas Harness file runs here)
  verify(t){if(t!==token||stopped||!asked)return false;verified=true;return true;},
  // (pane-client.js, as it comes in, takes the file press held for it, once: {a, path, href}, or null)
  take(){const h=held;held=null;if(!h)return null;root.clearTimeout(h.timer);return Object.freeze({a:h.a,path:h.path,href:h.href});}
 };
 Object.defineProperty(root,'ReservePaneGate',{value:Object.freeze(gate),configurable:false,writable:false,enumerable:false});

 // (a press in this pane that Canvas redirected to this page left its mark in the document before this one: read once)
 const pressed=()=>{
  try{const k='reserve:pane-press:'+String(root.name||''),t=Number(root.sessionStorage.getItem(k)||0);root.sessionStorage.removeItem(k);return t>0&&Date.now()-t<10000;}catch{return false;}
 };
 const why=stopFor(loc.pathname,live,loc.search);
 if(why){
  stopped=true;
  try{root.stop();}catch{}
  // (the desk is told the address as Canvas reads it: an odd form would not pass the bus's path check; a blocked one never
  //  passes it, so the desk finds that at the frame's load)
  const c=Path()?.classify?.(loc.pathname,loc.search),path=c&&!c.block?c.path+loc.search:'';
  if(path&&path[0]==='/')post(why==='handin'?'chd-pane-handin':'chd-pane-full',why==='handin'?{path,title:'',how:pressed()?'click':'landed'}:{path});
  return;
 }

 // the pause, from the desk's word (pane-client.js tells this window 'chd-pane-state'); never in a stopped page
 const onState=event=>{const d=event?.detail;if(d&&typeof d==='object')pacer?.set(d.focused===true,d.visible!==false);};
 try{pacer=pace(root);root.addEventListener?.('chd-pane-state',onState);}catch{}

 // pdf-host.js starts only where no controller is: in a pane its matchers serve pane-client.js, and nothing opens here
 const claim=root.ReservePdfHostController?null:{active(){return false;},openLocal(){return Promise.reject(Error('The PDF reader is unavailable.'));},closeLocal(){},destroy(){}};
 if(claim)root.ReservePdfHostController=claim;

 let style=null;
 try{style=doc.createElement('style');style.setAttribute('data-chd-pane','');style.textContent=CSS;(doc.head||doc.documentElement).append(style);}catch{}

 // Until pane-client.js is here (a few tens of ms), a plain press on a same-origin link still stays in the pane and adds no
 // history; where it lands, this gate looks again. One that never goes in a pane (sign-in, the API, a download) is left to
 // the browser, as pane-client.js leaves it. A refused gate takes this away.
 // A press on a file waits for the client instead, WAIT ms at most: pdf-host.js, which knows a PDF, is not here
 // either, and followed here a PDF would become the side's own page. The client takes it as it comes in (gate.take()) and
 // it goes where the same press goes a moment later: a PDF to a PDF pane of its own (the side kept), another file the way
 // the desk's links say. The client never in: followed here, as any other. A file: the bus's file address (a file's page or preview), or a Modules
 // item whose row Canvas marks as a file (as pdf-host.js reads it).
 const WAIT=1500,FILE=/^\/(?:courses\/\d+\/)?files\/\d+(?:\/(?:preview|file_preview))?\/?$/i;
 const fileOf=(url,a)=>{
  if(FILE.test(url.pathname)||/^\/(?:courses\/\d+\/)?files\/?$/i.test(url.pathname)&&/^\d{1,20}$/.test(url.searchParams.get('preview')||''))return true;
  if(!/^\/courses\/\d+\/modules\/items\/\d+\/?$/i.test(url.pathname))return false;
  const row=a.closest?.('.context_module_item');
  return !!row&&(/^(?:file|attachment)$/i.test(String(row.getAttribute?.('data-module-type')||row.getAttribute?.('data-type')||''))||/\battachment\b/.test(String(row.className||'')));
 };
 function hold(event,a,url){
  if(held)root.clearTimeout(held.timer);
  const h={a,path:[...(event.composedPath?.()||[event.target])],href:url.href,timer:0};held=h;
  h.timer=root.setTimeout(()=>{if(held===h)follow();},WAIT);
 }
 // (the held press followed here, with the press mark, as below: its bound has come, or the gate was refused)
 function follow(){
  const h=held;held=null;if(!h)return;root.clearTimeout(h.timer);
  try{root.sessionStorage.setItem('reserve:pane-press:'+String(root.name||''),String(Date.now()));}catch{}
  followed=true;try{loc.replace(h.href);}catch{}
 }
 const early=event=>{
  try{
   if(root.ReservePaneClient||event.defaultPrevented||event.button!==0||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
   const a=(event.composedPath?.()||[event.target]).find(n=>(n?.tagName==='A'||n?.tagName==='AREA')&&n.hasAttribute?.('href'));
   if(!a||a.hasAttribute('download')||a.hasAttribute('data-method'))return;
   const target=String(a.getAttribute('target')||'').trim().toLowerCase();if(target&&!['_self','_top','_parent'].includes(target))return;
   const url=new URL(a.href,loc.href);
   if(url.origin!==origin||!/^https?:$/.test(url.protocol)||url.pathname===loc.pathname&&url.search===loc.search)return;
   if(Path()?.classify?.(url.pathname,url.search)?.block!=='')return;
   if(fileOf(url,a)){event.preventDefault();hold(event,a,url);return;}
   // (a press that goes now is the last one: a file press still waiting goes no more)
   if(held){root.clearTimeout(held.timer);held=null;}
   // (the same press mark pane-client.js leaves, so where Canvas redirects this press to a hand-in page (a Modules
   //  item) the desk is told the page was pressed, not merely landed on, as it is for the same press a moment later)
   try{root.sessionStorage.setItem('reserve:pane-press:'+String(root.name||''),String(Date.now()));}catch{}
   followed=true;event.preventDefault();loc.replace(url.href);
  }catch{}
 };
 root.addEventListener?.('click',early);

 // the worker checks this frame from both sides; no answer at all: two more asks, 1 and 3 s apart
 // (a refusal leaves its reason on this document's root, data-chd-pane-why, for the desk's checks and for tests: a reason word, never an address)
 // 'early': the browser still named this frame's first document (about:blank) for an ask sent this soon (seen in a test run,
 // every pane): not a refusal, asked again 60 ms later, then 120, 240... (six times, about 4 s in all)
 const note=why=>{try{doc.documentElement?.setAttribute('data-chd-pane-why',String(why||'none').replace(/[^a-z-]/gi,'').slice(0,24)||'none');}catch{}};
 const wait=ms=>new Promise(done=>root.setTimeout(done,ms));
 (async()=>{
  asked=true;
  for(let i=0,early=0;i<3;){
   let reply=null;
   try{reply=await root.chrome.runtime.sendMessage({type:'chd-pane-load',token,url:loc.href});}catch{}
   if(reply&&typeof reply==='object'){
    if(reply.ok===true)return true;
    if(reply.why==='early'&&early<6){await wait(60*2**early++);continue;}
    note(reply.why);return false;
   }
   if(++i<3)await wait(i===1?1000:3000);
  }
  note('silent');
  return false;
 })().then(ok=>{if(!ok&&!verified)undo();});
 // refused, or no answer: all the gate put in goes (the hiding rules, its press handler, the pause and its word, the PDF
 // host claim), and Canvas shows as it is; the gate object itself stays, so the worker's late check is still refused
 function undo(){
  style?.remove();
  try{root.removeEventListener?.('click',early);root.removeEventListener?.('chd-pane-state',onState);}catch{}
  // (a file press held for the client, which will not come now, goes at once)
  follow();
  try{pacer?.restore?.();}catch{}pacer=null;
  if(claim&&root.ReservePdfHostController===claim)try{delete root.ReservePdfHostController;}catch{}
 }
})(globalThis);
