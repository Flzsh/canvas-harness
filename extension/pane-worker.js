/*! @preserve Canvas Harness original creator: Flzsh. Project: org.flzsh.canvas-harness. */
// Multitask (the desk): the worker's side of the panes, imported by background.js.
//   'chd-pane-gate'  asked by a Canvas top page with the desk on (feature-loader.js on each load, the desk before a frame): the
//                    'ch-pane' registration (pane-gate.js in every Canvas frame at document_start) is made, or brought up to
//                    date, once per worker life. Not at worker start: a device that never uses the desk never gets it. Its
//                    sites are the ones the worker registers its other page scripts on: the manifest's instructure.com
//                    pattern and every school site the student added and the browser allowed (background.js
//                    registerSites, which calls sites() after each change, so an added or removed site is in it at once).
//   'chd-pane-load'  asked by the gate in a frame: the frame is checked from both sides, then Canvas Harness is put into that one
//                    document (by its documentId, so a frame that went on to another page gets nothing).
//   ReservePaneFrames {add(tabId, documentId), has(sender), list(tabId), drop(tabId), ready}: the verified pane documents of each tab, kept
//                    in chrome.storage.session (a worker woken by a pane's first message has them back before it answers).
// A pane gets the manifest's page-start files without the chrome add-ons of the top page (features.js PANE_OFF, the drawn
// menus, the first run, the page switch), its features through ReserveFeatures.paned(), then the bus and pane-client.js.
// All its JavaScript goes in one injection, so the loader never has to ask the worker for the add-ons of a pane: in a pane
// feature-loader.js reads the saved choice itself, as the worker does here.
// ONE SCHOOL PER TAB: a pane, the document it holds and the address it asks for must all be on the origin of the tab the
// pane is in (sender.tab.url, itself a Canvas site: ReserveSite.supported). A frame of another Canvas site in that tab is
// refused, also when that site is one the student added.
(function(root){
 'use strict';
 const KEY='reserve:pane-docs',CAP=64,GATE_ID='ch-pane';
 const TOKEN=/^[A-Za-z0-9_-]{16,64}$/;
 // what a path is (pane-path.js, imported first by background.js; the gate and the desk read paths with the same code):
 // never Canvas Harness in a quiz, its page or one being taken, a sign-in or other blocked page, an address that cannot be placed, or
 // a hand-in page other than the one the pane was opened live on
 const Path=()=>root.ReservePanePath||(typeof require==='function'?require('./pane-path.js'):null);
 // page-start files a pane leaves out besides the PANE_OFF features' own: the drawn course menu (the pane hides Canvas's
 // course menu), the first run and the page switch (the top page has them once)
 const LEFT_OUT=Object.freeze(['course-nav-art.js','course-nav.js','first-run.js','page-switch.js','first-run.css','course-nav.css']);
 const GATE=Object.freeze({id:GATE_ID,js:Object.freeze(['pane-path.js','pane-gate.js']),allFrames:true,runAt:'document_start',persistAcrossSessions:true});
 const chrome=root.chrome;
 // (Firefox answers a manifest's files with their whole addresses: only their names are compared and given)
 const names=list=>{
   const base=chrome?.runtime?.getURL?.('')||'';
   return (Array.isArray(list)?list:[]).map(file=>typeof file==='string'&&base&&file.startsWith(base)?file.slice(base.length):file);
 };
 // The Canvas sites of the manifest's page scripts (its instructure.com pattern), and the sites the student added: what the
 // gate's registration matches. sites: the added origins as background.js has them (granted by the browser).
 function gateMatches(manifest,sites){
  const own=(Array.isArray(manifest?.content_scripts)?manifest.content_scripts:[]).flatMap(g=>Array.isArray(g?.matches)?g.matches:[]);
  const added=(Array.isArray(sites)?sites:[]).map(origin=>root.ReserveSite?.customSite?.(origin)||'').filter(Boolean).map(origin=>origin+'/*');
  return [...new Set([...own,...added])];
 }

 // ---------------------------------------------------------------- what a pane gets
 // manifest: chrome.runtime.getManifest(); selection: ReserveFeatures.resolve(...) for this device. -> {js, css}
 // The page-start groups are all of the manifest's Canvas groups, as background.js registers them on an added site.
 // custom: the tab is on a school site the student added: custom-site.js follows site.js there, as in registerSites, so
 // the pane counts its own origin as a Canvas site.
 function plan(manifest,selection,F=root.ReserveFeatures,{custom=false}={}){
  const groups=(Array.isArray(manifest?.content_scripts)?manifest.content_scripts:[]).filter(g=>Array.isArray(g?.matches)&&g.matches.length>0)
   .map(g=>({js:names(g.js).flatMap(file=>custom===true&&file==='site.js'?[file,'custom-site.js']:[file]),css:names(g.css)}));
  const off=new Set(F.paneOffIds?.()||F.PANE_OFF),owned=file=>F.catalogue.some(f=>off.has(f.id)&&(f.files.js.includes(file)||f.files.css.includes(file)));
  const keep=file=>typeof file==='string'&&!LEFT_OUT.includes(file)&&!owned(file);
  const unique=list=>[...new Set(list)];
  const paned=F.paned(selection,true);
  const features=[...(paned.startupJS||[]),...(paned.js||[])].filter(file=>!F.staticJS.includes(file));
  // (desk-art.js: the desk's drawings, for the Split button a side's own bar draws, pane-client.js)
  const js=unique([...groups.flatMap(g=>g.js||[]).filter(keep),...features.filter(keep),'pane-path.js','multitask-bus.js','desk-art.js','pane-client.js']);
  // (feature style sheets are not put into the document: each feature links its own, as on the top page)
  const css=unique([...groups.flatMap(g=>g.css||[]).filter(keep),'pane.css']);
  return {js,css};
 }

 // ---------------------------------------------------------------- the verified documents
 const docs=new Map();let hydrated=null,writes=Promise.resolve();
 const docOk=id=>typeof id==='string'&&id.length>0&&id.length<=128;
 function hydrate(){
  return hydrated??=(async()=>{
   try{
    const saved=(await chrome?.storage?.session?.get?.(KEY))?.[KEY];
    if(saved&&typeof saved==='object'&&!Array.isArray(saved))for(const [key,list]of Object.entries(saved)){
     const tab=Number(key);if(!Number.isSafeInteger(tab)||!Array.isArray(list))continue;
     docs.set(tab,[...new Set([...list.filter(docOk),...(docs.get(tab)||[])])].slice(-CAP));
    }
   }catch{}
  })();
 }
 function persist(){
  writes=writes.then(()=>hydrate()).then(async()=>{
   const area=chrome?.storage?.session;if(!area)return;
   const value=Object.fromEntries([...docs].filter(([,list])=>list.length));
   if(Object.keys(value).length)await area.set({[KEY]:value});else await area.remove?.(KEY);
  }).catch(()=>{});
  return writes;
 }
 function add(tabId,documentId){
  if(!Number.isSafeInteger(tabId)||!docOk(documentId))return false;
  const list=(docs.get(tabId)||[]).filter(id=>id!==documentId);list.push(documentId);
  docs.set(tabId,list.slice(-CAP));persist();return true;
 }
 function has(sender){
  const list=docs.get(sender?.tab?.id);
  return Number.isInteger(sender?.frameId)&&sender.frameId>0&&docOk(sender?.documentId)&&!!list&&list.includes(sender.documentId);
 }
 // (this tab's verified documents, newest last; one that has gone answers nothing: ai-canvas-bridge.js)
 const list=tabId=>[...(docs.get(tabId)||[])];
 function drop(tabId){return hydrate().then(()=>{if(docs.delete(tabId))return persist();});}

 // ---------------------------------------------------------------- the registration
 let gateTask=null;
 const sameList=(a,b)=>JSON.stringify([...(a||[])].sort())===JSON.stringify([...(b||[])].sort());
 const sameGate=(found,matches)=>
   JSON.stringify([names(found?.js),found?.allFrames===true,found?.runAt,found?.persistAcrossSessions!==false])===JSON.stringify([GATE.js,true,GATE.runAt,true])&&
     sameList(found?.matches,matches);
 // sites: the added sites as background.js just registered them; without it, as the worker has them (ReserveMarketReady)
 async function writeGate(sites,make=true){
  const s=chrome?.scripting;
  if(!s?.registerContentScripts||!s.updateContentScripts||!s.getRegisteredContentScripts)throw Error('Content script registration is unavailable.');
  const list=Array.isArray(sites)?sites:await root.ReserveMarketReady?.();
  const script={...GATE,js:[...GATE.js],matches:gateMatches(chrome.runtime.getManifest(),list)};
  const [found]=await s.getRegisteredContentScripts({ids:[GATE_ID]});
  if(!found){if(make)await s.registerContentScripts([script]);}
  else if(!sameGate(found,script.matches))await s.updateContentScripts([script]);
  return true;
 }
 function ensureGate(){return gateTask??=writeGate().catch(error=>{gateTask=null;throw error;});}
 // The added sites changed (background.js registerSites, after its own registrations): a gate this device has is brought
 // to the new list at once; a device that never used the desk still gets none. The next ask from a page checks it again
 // (a run that made nothing is no gate: registerSites runs first after an install or a browser start).
 function sites(list){gateTask=null;return writeGate(list,false);}

 // ---------------------------------------------------------------- a pane asks
 const no=why=>({ok:false,why});
 const topFrame=sender=>sender?.id===chrome?.runtime?.id&&sender.frameId===0&&Number.isInteger(sender.tab?.id)&&root.ReserveSite?.supported?.(sender.url)===true;
 async function load(message,sender){
  const keys=message&&typeof message==='object'?Object.keys(message):[];
  if(keys.length!==3||!['type','token','url'].every(key=>keys.includes(key))||typeof message.token!=='string'||!TOKEN.test(message.token)||typeof message.url!=='string'||message.url.length>4096)
    return no('shape');
  const tab=sender?.tab?.id,doc=sender?.documentId;
  if(sender?.id!==chrome.runtime.id||!Number.isInteger(tab)||!Number.isInteger(sender.frameId)||sender.frameId<=0||!docOk(doc))return no('sender');
  // THE ORIGIN OF THE TAB the pane is in: every origin below is compared with it. The tab must be a Canvas site (one the
  // student added counts once the worker has read its sites) with no user name or password in its address.
  await root.ReserveMarketReady?.();
  let ORIGIN='';try{const u=new URL(String(sender.tab?.url||''));if(!u.username&&!u.password&&root.ReserveSite?.supported?.(u.href)===true)ORIGIN=u.origin;}catch{}
  if(!ORIGIN||ORIGIN==='null')return no('tab');
  // (the frame's own address, as the browser reports it, decides; where the browser gives none, the checks below do.
  //  An opaque origin ('null', a sandboxed document) never passes: such a frame cannot read its frame element either,
  //  see 'frame' below.)
  // (Edge answered the gate's ask, sent at document_start, with the frame's first document: url "about:blank", origin
  //  Canvas's (seen in a test run, every pane): the new document's commit was still on its way. The frame is
  //  asked then, by its frame id, which document it holds and where that is; that document is the one checked and put in
  //  below. When the frame still holds no such document: 'early', not a refusal, and the gate asks again a moment later.)
  let address=String(sender.url||''),docId=doc;
  if(/^about:blank(?:[?#]|$)/i.test(address)){
   if(sender.origin!==ORIGIN)return no('origin');
   let held=null;
   try{
     [held]=await chrome.scripting.executeScript({target:{tabId:tab,frameIds:[sender.frameId]},world:'ISOLATED',injectImmediately:true,func:()=>{
       try{return String(globalThis.location.href);}catch{return '';}
     }});
   }catch{held=null;}
   const href=typeof held?.result==='string'?held.result:'';
   if(!href||/^about:/i.test(href)||!docOk(held?.documentId))return no('early');
   address=href;docId=held.documentId;blankAsks++;
  }
  let from='';try{from=new URL(address).origin;}catch{}
  if(from!==ORIGIN)return no('origin');
  if(sender.origin==='null')return no('opaque');
  if(root.ReserveSite?.supported?.(address)!==true)return no('supported');
  let url,at;try{url=new URL(message.url);at=new URL(address);}catch{return no('url');}
  if(url.origin!==ORIGIN||url.username||url.password)return no('url');
  const P=Path();if(!P)return no('path');
  for(const u of [url,at]){const c=P.classify(u.pathname,u.search);if(c.block)return no(c.block==='invalid'?'odd':'blocked');if(c.quiz||c.tool)return no('full');if(c.odd)return no('odd');}
  await hydrate();
  // the desk of this tab's top page made this token, and its own frame for it is the asking frame (a security review
  // finding: a copy of its token on another frame passes no check). Two bindings, either is enough:
  //   - by frame id: chrome.runtime.getFrameId on the desk's element (where the browser has it: Firefox; Chromium has not);
  //   - by element: in the asking document, the desk's own frame for the token (the top page's ReserveMultitaskDesk, the
  //     same extension world across same-origin frames) must be this document's frame element.
  // Neither: refused ('bind'); counted in binds.
  // (the top page answers with its own origin too: it must still be the tab's, or the tab went on to another site)
  const [top]=await chrome.scripting.executeScript({target:{tabId:tab,frameIds:[0]},world:'ISOLATED',injectImmediately:true,func:token=>{
   try{
    const desk=globalThis.ReserveMultitaskDesk;if(desk?.hasToken?.(token)!==true)return null;
    const el=desk.frameFor?.(token);if(!el||el.getAttribute?.('data-chd-pane')!==token)return null;
    const get=globalThis.chrome?.runtime?.getFrameId,id=typeof get==='function'?get(el):undefined;
    return {frameId:Number.isInteger(id)?id:null,live:String(el.getAttribute('data-chd-live')||''),origin:String(globalThis.location?.origin||'')};
   }catch{return null;}
  },args:[message.token]});
  const bound=top?.result;
  if(!bound||typeof bound!=='object')return no('token');
  if(bound.origin!==ORIGIN)return no('origin');
  if(bound.frameId!==null){if(bound.frameId!==sender.frameId)return no('frame');binds.frame++;}
  if([url,at].some(u=>P.stopFor(u.pathname,bound.live)))return no('handin');
  // the asking document is that frame: a direct child of the top page whose frame element carries the token, with the gate
  // in it, which asked and was not stopped where it landed. It is marked verified here, before any Canvas Harness file runs in it
  // (site.js pane() and features.js read it at once).
  const [own]=await chrome.scripting.executeScript({target:{tabId:tab,documentIds:[docId]},world:'ISOLATED',injectImmediately:true,func:(token,needEl)=>{
   try{
    const gate=globalThis.ReservePaneGate,w=globalThis.window;
    if(!gate||gate.token!==token||gate.asked!==true||gate.stopped!==false||w.top===w||w.parent!==w.top||w.frameElement?.getAttribute?.('data-chd-pane')!==token)return 'no';
    let how='none';
    try{const desk=w.top.ReserveMultitaskDesk;if(desk&&typeof desk.frameFor==='function'){if(desk.frameFor(token)!==w.frameElement)return 'no';how='el';}}catch{}
    if(needEl&&how!=='el')return 'nobind';
    if(gate.verified)return 'again:'+how;
    return gate.verify(token)===true?'fresh:'+how:'no';
   }catch{return 'no';}
  },args:[message.token,bound.frameId===null]});
  const said=String(own?.result||''),[res,how]=said.split(':');
  if(said==='nobind'){binds.none++;return no('bind');}
  if(how==='el')binds.el++;
  if(res==='again'){add(tab,docId);return {ok:true,again:true};}
  if(res!=='fresh')return no('frame');
  add(tab,docId);
  // the student's saved choice, as the worker gives it to a Canvas page (background.js canvasPrefs: switched off on Canvas,
  // nothing is selected); AI help stays locked here as there, and a pane never has it (features.js PANE_OFF)
  const F=root.ReserveFeatures,saved=await chrome.storage.local.get([F.KEY,F.ON]),prefs=saved?.[F.ON]===false?F.forSwitch(saved?.[F.KEY],false):saved?.[F.KEY];
  const files=plan(chrome.runtime.getManifest(),F.resolve(prefs),F,{custom:!!root.ReserveSite?.customSite?.(ORIGIN)}),target={tabId:tab,documentIds:[docId]};
  await chrome.scripting.insertCSS({target,files:files.css});
  await chrome.scripting.executeScript({target,world:'ISOLATED',injectImmediately:true,files:files.js});
  return {ok:true};
 }
 function listen(){
  if(!chrome?.runtime?.onMessage?.addListener)return;
  chrome.runtime.onMessage.addListener((message,sender,reply)=>{
   const type=message?.type;
   if(type==='chd-pane-load'){
     load(message,sender).then(answer=>{
       if(answer?.ok!==true)last={why:answer?.why||'',at:Date.now()};
       reply(answer);
     },()=>{last={why:'error',at:Date.now()};reply({ok:false,why:'error'});});
     return true;
   }
   if(type==='chd-pane-gate'){
    if(!topFrame(sender)||Object.keys(message).length!==1){reply({ok:false,why:'sender'});return;}
    ensureGate().then(()=>reply({ok:true}),()=>reply({ok:false,why:'registration'}));return true;
   }
  });
  chrome.tabs?.onRemoved?.addListener?.(id=>{drop(id);});
  hydrate();
 }

 // (why the last pane was refused and when, and how panes were bound: a reason word and counts, no address; never sent)
 let last=null,blankAsks=0;const binds={frame:0,el:0,none:0};
 const api={add,has,list,drop,sites,get ready(){
   return hydrate();
 },get last(){return last;},get blankAsks(){return blankAsks;},get binds(){return {...binds};},plan,gateMatches,GATE,LEFT_OUT};
 if(typeof module==='object'&&module.exports)module.exports=api;
 else{root.ReservePaneFrames=api;listen();}
})(globalThis);
