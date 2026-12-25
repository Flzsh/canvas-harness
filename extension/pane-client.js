/*! @preserve Canvas Harness original creator: Flzsh. Project: org.flzsh.canvas-harness. */
// Multitask (the desk): a pane's end of the bus (multitask-bus.js createPane), put into a verified pane by the worker last,
// after the pane's feature files.
//   - says hello (where it is, its title, what kind of page), and its title, its in-page moves, its scroll;
//   - a press on a link: linkAction decides. In place: location.replace (a pane never adds to the tab's history). Beside:
//     the desk opens it (chd-pane-open). A hand-in page in place: the desk shows it as a reading view (chd-pane-handin);
//     a quiz: the quiz still (chd-pane-full). Another site: a new browser tab. A PDF (pdf-host.js's matchers, before
//     Canvas sees the press): the desk's PDF pane;
//   - typing that is not saved (a text field, a text area, an editable area, Canvas's editor frame, a chosen file, a box or
//     a choice in a form) makes
//     the pane busy (chd-pane-typing); a hand-in or other written form sent clears it and says so (chd-pane-submit);
//   - a press or a key in the pane focuses it (chd-pane-focus); the desk's chords, Ctrl K and Escape go to the desk;
//   - the desk's words: go (location.replace), focus, state, size, links, flush (the scroll now), welcome (with the scroll
//     to come back to).
//   - ReserveDeskRoute(href, opts) for scripts that would navigate this page: true when the pane took it;
//     ReservePaneClient.moved() for a script that changed this page's address in place (history.replaceState).
(function(root){
 'use strict';
 const EDITABLE_INPUT=/^(?:text|email|url|tel|number|password|date|datetime-local|month|week|time|)$/i;
 // what a path is: pane-path.js (the gate's registration loads it first; the gate, the worker and the desk use it too)
 const Path=()=>{try{return root.ReservePanePath||(typeof require==='function'?require('./pane-path.js'):null);}catch{return null;}};

 // ---------------------------------------------------------------- pure parts (the tests call these)
 // the link a press is on (through shadow roots), or null
 function anchorOf(event){
  try{
   for(const node of event?.composedPath?.()||[event?.target]){const tag=String(node?.tagName||'').toUpperCase();if((tag==='A'||tag==='AREA')&&node.hasAttribute?.('href'))return node;}
  }catch{}
  return null;
 }
 // the linkAction click for a press on a link
 function clickOf(event,a,loc){
  return {
   href:String(a.href||''),
   origin:loc.origin,
   from:loc.pathname+loc.search,
   button:event.button??0,
   ctrl:!!event.ctrlKey,
   meta:!!event.metaKey,
   shift:!!event.shiftKey,
   alt:!!event.altKey,
   target:String(a.getAttribute?.('target')||''),download:!!a.hasAttribute?.('download'),method:String(a.getAttribute?.('data-method')||''),defaultPrevented:!!event.defaultPrevented};
 }
 // the assignment a path belongs to ('<course>/<assignment>'), or ''
 const assignmentOf=path=>Path()?.assignmentOf?.(path)||'';
 // an outside tool's address (external_tools, retrieve included)
 const toolOf=path=>{try{const u=new URL(String(path||''),'https://canvas.invalid/');return Path()?.classify?.(u.pathname,u.search)?.tool===true;}catch{return false;}};
 // what a pane does with a link: {do:'replace'|'open'|'handin'|'full'|'block'|'tab'|'none', path?, what?, href?}
 // here: this page's path; live: the one assignment this pane was opened live on ('<course>/<assignment>', the gate's
 // live): it may move within that assignment, any other hand-in page is a reading view
 function decide(B,click,links,{here='',live=''}={}){
  const r=B.linkAction(click,{links});
  if(r.action==='beside')return {do:'open',path:r.path,what:r.what};
  // a second Canvas Harness (Home in a pane, at "/"): a press asks the desk, which opens it in this pane with a Back step, or
  // beside when the pane is pinned or being typed in. A list page and an outside tool went past that rule. (A quiz
  // being taken is no page a pane may load, so it cannot be asked that way: it stays 'full', and the desk keeps Home
  // one Back away, desk-shell.js chd-pane-full.)
  const home=here==='/';
  if(r.action==='in-place'){
   const kind=B.pageKind(r.path);
   if(home)return {do:'open',path:r.path,what:kind==='assignment'?'assignment':kind==='file'?'file':'link'};
   // (an outside tool never loads in a pane either: the desk shows its still)
   if(kind==='quiz'||toolOf(r.path))return {do:'full',path:r.path};
   if(kind==='assignment'&&!(typeof live==='string'&&live&&assignmentOf(r.path)===live))return {do:'handin',path:r.path};
   return {do:'replace',path:r.path};
  }
  if(r.reason==='full-page'){try{const u=new URL(click.href,click.origin+'/'),path=B.canvasPath(u.pathname+u.search,click.origin);if(path)return {do:'full',path};}catch{}return {do:'none'};}
  // an address of this site that cannot be placed (an odd form: "//", an encoded slash, a dot at a segment's end): never
  // loaded here. As Canvas would read it, the desk shows a still with Open in tab; when even that cannot be read, nothing.
  if(r.reason==='invalid'){
   try{const u=new URL(String(click.href),click.origin+'/');
    if(u.origin===click.origin&&/^https?:$/.test(u.protocol)){
     const c=Path()?.classify(u.pathname,u.search),path=c?.path?B.canvasPath(c.path+u.search,click.origin):null;
     return path?{do:'full',path}:{do:'block'};
    }
   }catch{}
   return {do:'none'};
  }
  if(r.tab)return {do:'tab',href:String(click.href)};
  return {do:'none'};
 }
 // a desk chord in a keydown: the key letter, or ''. Letters by event.key when it is one, else by its place (event.code).
 function chordOf(event,deskKeys){
  if(!event||event.metaKey||event.isComposing||event.repeat)return '';
  const letter=/^[a-z]$/i.test(event.key||'')?event.key.toLowerCase():/^Key[A-Z]$/.test(event.code||'')?event.code.slice(3).toLowerCase():'';
  for(const k of Object.values(deskKeys||{}))if(letter===k.key&&!!event.altKey===!!k.alt&&!!event.ctrlKey===!!k.ctrl)return k.key;
  return '';
 }
 // a field whose typing counts (the editable root for an editable area), or null
 function fieldOf(node){
  let el=node;
  if(!el||el.nodeType!==1)el=el?.parentElement||null;
  if(!el)return null;
  const tag=String(el.tagName||'').toUpperCase();
  if(tag==='TEXTAREA')return el.disabled||el.readOnly?null:el;
  if(tag==='INPUT'){const type=String(el.type||'').toLowerCase();if(type==='file')return el;return EDITABLE_INPUT.test(type)&&!el.disabled&&!el.readOnly?el:null;}
  if(el.isContentEditable){while(el.parentElement?.isContentEditable)el=el.parentElement;return el;}
  return null;
 }
 function valueOf(el){
  if(String(el.tagName||'').toUpperCase()==='INPUT'&&String(el.type||'').toLowerCase()==='file')return el.files?.length?'files:'+el.files.length+':'+[...el.files].map(f=>f.name).join('/'):'';
  if(el.isContentEditable&&!('value' in el))return String(el.innerHTML??'');
  return String(el.value??'');
 }
 const firstOf=el=>
  String(el.tagName||'').toUpperCase()==='INPUT'&&String(el.type||'').toLowerCase()==='file'?
   '':
   el.isContentEditable&&!('value' in el)?String(el.innerHTML??''):String(el.defaultValue??el.value??'');
 // the path of a PDF match for chd-pane-open: the page it was pressed for, else the file's own page
 function pdfPath(B,info,origin){
  for(const value of [info?.originalURL,info?.moduleURL]){
   if(typeof value!=='string'||!value)continue;
   try{const u=new URL(value,origin+'/');if(u.origin!==origin)continue;const path=B.canvasPath(u.pathname+u.search,origin,{load:true});if(path)return path;}catch{}
  }
  return /^\d{1,20}$/.test(String(info?.fileId||''))?'/files/'+info.fileId:null;
 }
 const pure={anchorOf,clickOf,decide,chordOf,fieldOf,valueOf,pdfPath,assignmentOf};
 if(typeof module==='object'&&module.exports){module.exports=pure;return;}

 // ---------------------------------------------------------------- the pane
 const gate=root.ReservePaneGate,B=root.ReserveMultitaskBus,w=root.window,doc=root.document,loc=root.location;
 if(!gate?.verified||!B||!w||!doc||root.ReservePaneClient)return;
 const origin=loc.origin,MAX=B.LIMITS.scroll;
 let links='auto',focused=false,visible=true,id=gate.pane||'',sent={path:'',title:''};
 // until the desk's welcome, links is not yet what the desk says (a list page's presses stay in place unless Send
 // to side is on): a press whose way depends on it waits for the welcome, WAIT ms at most, then goes in place, as the
 // gate's own press handler does before this file is in. Home in a pane asks the desk either way.
 let welcomed=false,waiting=null;const WAIT=1500;
 let end;
 try{end=B.createPane({origin,token:gate.token,transport:B.windowTransport(w),parent:w.parent});}catch{return;}
 const send=(type,body)=>end.send(type,body);
 // a press that moves this pane leaves a mark for the document that follows in this frame, read once by the gate: where
 // the move ends on a hand-in page after Canvas's own redirect (a Modules item, Next under an assignment), the desk is
 // told the page was pressed, not merely landed on. A document that loaded as itself wipes the mark.
 const pressMark=on=>{try{const k='reserve:pane-press:'+String(root.name||'');if(on)root.sessionStorage.setItem(k,String(Date.now()));else root.sessionStorage.removeItem(k);}catch{}};
 // (not the mark this document's gate left a moment ago for a press it followed before this file was in)
 if(!gate.pressed)pressMark(false);
 const here=()=>B.canvasPath(loc.pathname+loc.search,origin);
 const title=()=>B.cleanText(doc.title||'');

 // a module item that launches an outside tool here (Canvas draws the launch into the page, its tool_content frame): never
 // live in a pane, so the desk is told this page stops, as a tool's own address is (its still, Open in tab)
 const launches=()=>{
  try{return /^\/courses\/\d+\/modules\/items\/\d+\/?$/i.test(loc.pathname)&&!!doc.querySelector?.('iframe#tool_content,iframe[name="tool_content"],form[target="tool_content"]');}catch{return false;}
 };
 function hello(){
  const path=here();
  if(!path)return;
  if(launches()){sent.stop=path;send('chd-pane-full',{path});return;}
  sent={path,title:title()};
  send('chd-pane-hello',{path,title:sent.title,kind:B.pageKind(path),...(id?{pane:id}:{})});
 }
 if(doc.readyState==='loading')doc.addEventListener('DOMContentLoaded',hello,{once:true});else hello();
 // an in-page move (Canvas's own routers) and a new title
 let titleTimer=0;
 function moved(){
  // (Canvas's own routing to a quiz, or to a hand-in page other than this pane's live one: the desk makes it a still or
  //  a reading view, as the gate does where a page lands)
  const why=Path()?.stopFor?.(loc.pathname,gate.live,loc.search)||'';
  if(why){const c=Path().classify(loc.pathname,loc.search),path=c.block?null:c.path?B.canvasPath(c.path+loc.search,origin):null;
   if(path&&path!==sent.stop){sent.stop=path;send(why==='handin'?'chd-pane-handin':'chd-pane-full',why==='handin'?{path,title:title(),how:'landed'}:{path});}return;}
  const path=here();if(!path)return;
  if(path!==sent.path){sent={path,title:title()};send('chd-pane-nav',{path,title:sent.title,kind:B.pageKind(path)});return;}
  const t=title();if(t!==sent.title){sent.title=t;send('chd-pane-title',{title:t});}
 }
 try{root.navigation?.addEventListener?.('currententrychange',()=>moved());}catch{}
 const watchTitle=()=>{
  try{
   const head=doc.head||doc.documentElement;
   new root.MutationObserver(()=>{
    root.clearTimeout(titleTimer);
    titleTimer=root.setTimeout(moved,300);
   }).observe(head,{childList:true,characterData:true,subtree:true});
  }catch{}
 };
 if(doc.readyState==='loading')doc.addEventListener('DOMContentLoaded',watchTitle,{once:true});else watchTitle();

 // ---------------------------------------------------------------- links and PDFs
 function act(d,a){
  if(d.do==='block')return true;
  if(d.do==='replace'){pressMark(true);loc.replace(d.path);return true;}
  if(d.do==='open'){const file=d.what==='file'||d.what==='pdf'?B.fileIdOf(d.path):'',name=a?B.cleanText(a.textContent||'',B.LIMITS.name):'';
   return send('chd-pane-open',{path:d.path,what:d.what,side:'auto',...(file?{file}:{}),...(name&&file?{name}:{})});}
  if(d.do==='handin')return send('chd-pane-handin',{path:d.path,title:a?B.cleanText(a.textContent||''):'',how:'click'});
  if(d.do==='full'){const title=a?B.cleanText(a.textContent||''):'';return send('chd-pane-full',{path:d.path,...(title?{title}:{})});}
  if(d.do==='tab'){try{root.open(d.href,'_blank','noopener');}catch{}return true;}
  return false;
 }
 // (only a press 'auto' would send beside can go another way once the welcome comes: the desk's links are 'auto' or
 //  'in-place'; every other press goes now, as before)
 const unsure=click=>!welcomed&&loc.pathname!=='/'&&B.linkAction(click,{links}).action==='beside';
 const go=(click,a,how)=>act(decide(B,click,how,{here:loc.pathname,live:gate.live}),a);
 function hold(click,a){
  if(waiting)root.clearTimeout(waiting.timer);
  const h={click,a,timer:0};waiting=h;
  h.timer=root.setTimeout(()=>{if(waiting!==h)return;waiting=null;go(click,a,'in-place');},WAIT);
 }
 w.addEventListener('click',event=>{
  const a=anchorOf(event);if(!a)return;
  const click=clickOf(event,a,loc);
  if(unsure(click)){event.preventDefault();hold(click,a);return;}
  const d=decide(B,click,links,{here:loc.pathname,live:gate.live});
  if(d.do==='none')return;
  // (a press that goes now is the last one: one still waiting goes no more)
  if(waiting){root.clearTimeout(waiting.timer);waiting=null;}
  event.preventDefault();act(d,a);
 });
 const pdfOn=()=>{try{return root.ReserveFeatures?.enabled?.('pdf')!==false&&root.sessionStorage?.getItem('reserve:pdf-viewer')!=='canvas';}catch{return true;}};
 // (a PDF press, by pdf-host.js's matchers: what the desk is asked to open, or null)
 const pdfOf=event=>{
  const H=root.ReservePdfHost;if(!H?.matchPdfClick||!pdfOn())return null;
  const info=H.matchPdfClick(event,origin);if(!info||info.remote)return null;
  const path=pdfPath(B,info,origin);if(!path)return null;
  const file=/^\d{1,20}$/.test(String(info.fileId||''))?String(info.fileId):'',name=B.cleanText(info.name||'',B.LIMITS.name);
  return {path,what:'pdf',side:'auto',...(file?{file}:{}),...(name?{name}:{})};
 };
 w.addEventListener('click',event=>{
  try{
   const body=pdfOf(event);if(!body)return;
   event.preventDefault();event.stopImmediatePropagation();
   send('chd-pane-open',body);
  }catch{}
 },true);
 root.ReserveDeskRoute=(href,opts={})=>{
  try{const click={href:new URL(String(href||''),loc.href).href,origin,from:loc.pathname+loc.search,button:0};
   if(unsure(click)){hold(click,null);return true;}
   const d=decide(B,click,links,{here:loc.pathname,live:gate.live});
   return d.do==='tab'?false:act(d,null)===true;}catch{return false;}
 };

 // ---------------------------------------------------------------- typing, hand-ins
 const first=new WeakMap(),dirty=new Set(),hooked=new WeakSet();let busy=false,pruneTimer=0;
 function settle(){
  // (a field taken out of the page, or an editor frame that is gone, was given up: it no longer counts)
  for(const el of [...dirty])if(!el.isConnected||el.ownerDocument!==doc&&!el.ownerDocument?.defaultView)dirty.delete(el);
  const now=dirty.size>0;
  if(now!==busy){busy=now;send('chd-pane-typing',{on:now});}
  // (under 5 s: pane-gate.js rests longer intervals while this side is not in use, and the mark would stay)
  root.clearInterval(pruneTimer);pruneTimer=busy?root.setInterval(settle,4000):0;
 }
 function remember(el){if(el&&!first.has(el))first.set(el,firstOf(el));}
 // (the dashboard's own fields, in its own shadow root, save as they go or are a draft of a few words (Add a task): a
 //  second copy of the dashboard in a pane is never "typing". It stayed busy after a task was added, the field emptied by
 //  the dashboard with no input event, and its next press opened beside it instead of in it)
 const ownUI=el=>{try{for(let r=el?.getRootNode?.();r&&r.host;r=r.host.getRootNode?.())if(String(r.host.id||'')==='reserve-companion-host')return true;}catch{}return false;};
 function typed(node){
  const el=fieldOf(node);if(!el||ownUI(el))return;
  if(String(el.type||'').toLowerCase()==='search'||el.closest?.('[role=search],form[role=search]'))return;
  if(!first.has(el))first.set(el,firstOf(el));
  if(valueOf(el)!==first.get(el))dirty.add(el);else dirty.delete(el);
  settle();
 }
 const at=event=>event.composedPath?.()[0]||event.target;
 // Canvas's editor is a same-origin frame: its typing never reaches this document, so its own document is watched once it
 // is entered (its editable body counts like any editable area)
 function hook(frame){
  try{
   const inner=frame.contentDocument;if(!inner||hooked.has(inner))return;hooked.add(inner);
   const body=inner.body;if(body?.isContentEditable)remember(body);
   inner.addEventListener('input',event=>typed(at(event)),true);
   inner.addEventListener('focusin',event=>remember(fieldOf(at(event))),true);
   inner.addEventListener('pointerdown',()=>focus(),true);
   inner.addEventListener('keydown',keys,true);
  }catch{}
 }
 doc.addEventListener('focusin',event=>{
  const node=at(event);
  if(String(node?.tagName||'').toUpperCase()==='IFRAME')hook(node);else remember(fieldOf(node));
 },true);
 // (entering a frame may give this document only a blur, with the frame as its active element)
 w.addEventListener('blur',()=>{const a=doc.activeElement;if(String(a?.tagName||'').toUpperCase()==='IFRAME')hook(a);});
 doc.addEventListener('input',event=>typed(at(event)),true);
 // a box ticked or a choice picked in a form is work not yet sent too, until it is back as it was (a radio's group is read
 // again on each change: the one it left sends no change of its own); one in no form (a filter, a view switch) is not
 const choice=el=>{const tag=String(el?.tagName||'').toUpperCase(),type=String(el?.type||'').toLowerCase();return tag==='SELECT'||tag==='INPUT'&&(type==='checkbox'||type==='radio');};
 const differs=el=>String(el.tagName).toUpperCase()==='SELECT'?[...(el.options||[])].some(o=>!!o.selected!==!!o.defaultSelected):!!el.checked!==!!el.defaultChecked;
 doc.addEventListener('change',event=>{const node=at(event);if(String(node?.type||'').toLowerCase()==='file'){typed(node);return;}
  if(!choice(node))return;
  if(node.form&&!node.disabled&&!node.closest?.('[role=search],form[role=search]')){if(differs(node))dirty.add(node);else dirty.delete(node);}
  for(const el of [...dirty])if(choice(el)&&!differs(el))dirty.delete(el);
  settle();
 },true);
 w.addEventListener('submit',event=>{
  const form=at(event);if(!form||String(form.tagName||'').toUpperCase()!=='FORM')return;
  for(const el of [...dirty])if(form.contains(el)||el.ownerDocument!==doc)dirty.delete(el);
  settle();
  if(String(form.getAttribute('method')||form.method||'get').toLowerCase()!=='get')send('chd-pane-submit',{});
 },true);

 // ---------------------------------------------------------------- focus and keys
 function focus(){if(!focused)send('chd-pane-focus',{});}
 w.addEventListener('pointerdown',focus,true);
 const editable=node=>{const el=node?.nodeType===1?node:node?.parentElement;return !!el&&(el.isContentEditable||/^(?:INPUT|TEXTAREA|SELECT)$/i.test(el.tagName||''));};
 function keys(event){
  const chord=chordOf(event,B.DESK_KEYS);
  if(chord){event.preventDefault();event.stopPropagation();send('chd-pane-key',{key:chord,ctrl:!!event.ctrlKey,shift:!!event.shiftKey,alt:!!event.altKey,meta:false});return;}
  if((event.ctrlKey||event.metaKey)&&!event.altKey&&!event.shiftKey&&(event.key==='k'||event.key==='K'||event.code==='KeyK')&&!editable(at(event))){
   event.preventDefault();event.stopPropagation();send('chd-pane-key',{key:'k',ctrl:!!event.ctrlKey,shift:false,alt:false,meta:!!event.metaKey});return;}
  if(!focused&&!event.repeat)focus();
 }
 w.addEventListener('keydown',keys,true);
 const dialogOpen=()=>{try{return [...doc.querySelectorAll('[role=dialog],[role=alertdialog],dialog[open]')].some(el=>el.getClientRects().length>0);}catch{return false;}};
 w.addEventListener('keydown',event=>{
  if(event.key!=='Escape'||event.defaultPrevented||dialogOpen())return;
  send('chd-pane-key',{key:'Escape',ctrl:!!event.ctrlKey,shift:!!event.shiftKey,alt:!!event.altKey,meta:!!event.metaKey});
 });

 // ---------------------------------------------------------------- scroll
 let scrollTimer=0,lastScroll='',restoring=null;
 function sendScroll(){
  root.clearTimeout(scrollTimer);scrollTimer=0;
  const x=Math.min(MAX,Math.max(0,Math.round(w.scrollX||0))),y=Math.min(MAX,Math.max(0,Math.round(w.scrollY||0))),key=x+','+y;
  if(key===lastScroll)return;lastScroll=key;send('chd-pane-scroll',{x,y});
 }
 w.addEventListener('scroll',()=>{if(!scrollTimer)scrollTimer=root.setTimeout(sendScroll,250);},{passive:true});
 w.addEventListener('pagehide',()=>sendScroll());
 // back to where the pane was: as soon as the page is long enough, else at its load and once more after it
 function restore(to){
  if(!to)return;restoring=to;
  const step=()=>{if(restoring!==to)return;w.scrollTo(to.x,to.y);if(Math.abs((w.scrollY||0)-to.y)<=2&&Math.abs((w.scrollX||0)-to.x)<=2)restoring=null;};
  step();
  if(doc.readyState==='loading')doc.addEventListener('DOMContentLoaded',step,{once:true});
  if(doc.readyState!=='complete')w.addEventListener('load',()=>{step();root.setTimeout(()=>{step();restoring=null;},700);},{once:true});
  else root.setTimeout(()=>{step();restoring=null;},700);
  // (the student scrolls first: theirs wins)
  w.addEventListener('wheel',()=>{restoring=null;},{once:true,passive:true});
 }

 // ---------------------------------------------------------------- the desk's words
 const mark=()=>{try{const html=doc.documentElement;html.setAttribute('data-chd-pane-focused',focused?'1':'0');html.setAttribute('data-chd-pane-shown',visible?'1':'0');}catch{}};
 const tell=(name,detail)=>{try{w.dispatchEvent(new root.CustomEvent(name,{detail}));}catch{}};
 end.on('chd-shell-welcome',body=>{
  id=body.pane;
  links=body.links;
  welcomed=true;
  focused=body.focused;
  visible=body.visible;
  mark();
  tell('chd-pane-state',{focused,visible});
  if(body.scroll)restore(body.scroll);
  // (a press that came before it goes now, the way the desk's links say)
  const h=waiting;if(h){waiting=null;root.clearTimeout(h.timer);go(h.click,h.a,links);}});
 end.on('chd-shell-go',body=>{if(B.canvasPath(body.path,origin,{load:true})===body.path)loc.replace(body.path);});
 end.on('chd-shell-focus',()=>{try{w.focus();}catch{}});
 end.on('chd-shell-state',body=>{focused=body.focused;visible=body.visible;mark();tell('chd-pane-state',{focused,visible});});
 end.on('chd-shell-size',body=>{tell('chd-pane-size',{...body});});
 end.on('chd-shell-settings',body=>{links=body.links;});
 end.on('chd-shell-flush',()=>sendScroll());

 // A press on a file that came before this file was in, held by the gate for it: it goes as this file's own press
 // handlers take it, a PDF to a PDF pane of its own, another file the way the desk's links say after its welcome; once
 // the desk has this page's hello (a page still loading says it at DOMContentLoaded)
 const early=gate.take?.();
 function taken(){
  try{
   const event={button:0,ctrlKey:false,metaKey:false,shiftKey:false,altKey:false,defaultPrevented:false,target:early.path[0]||early.a,composedPath:()=>early.path};
   const body=pdfOf(event);
   if(body){send('chd-pane-open',body);return;}
   const click=clickOf(event,early.a,loc);
   if(unsure(click)){hold(click,early.a);return;}
   const d=decide(B,click,links,{here:loc.pathname,live:gate.live});
   if(d.do==='none'){pressMark(true);loc.replace(early.href);}else act(d,early.a);
  }catch{try{pressMark(true);loc.replace(early.href);}catch{}}
 }
 if(early){if(doc.readyState==='loading')doc.addEventListener('DOMContentLoaded',taken,{once:true});else taken();}

 // ---------------------------------------------------------------- one product in every side
 // A side wears the tab's whole look and has the whole bar. What is one for the whole tab is reached from here over the
 // bus: the bar's Split opens Split's card under it (the desk draws it, over every side), and Make it yours opens the
 // tab's one studio while the tab's own side is Home (chd-shell-tab). Home's bar draws Split from this stand-in, since
 // the desk itself runs in the top page only: never active here, so Home lays itself out for this frame's own window.
 let tabHome=false;
 const homeHost=()=>doc.getElementById('reserve-companion-host');
 // (written only when it changes: an idle side writes nothing)
 const markHost=()=>{
  try{const h=homeHost();if(!h||h.hasAttribute('data-chd-studio')===tabHome)return;if(tabHome)h.setAttribute('data-chd-studio','');else h.removeAttribute('data-chd-studio');}catch{}
 };
 const Art=()=>root.ReserveDeskArt;
 const E=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 if(!root.ReserveMultitaskDesk)root.ReserveMultitaskDesk=Object.freeze({active:false,busy:()=>false,tabRoom:()=>null,state:()=>null,
  // (the desk's own button, desk-shell.js splitHTML, as it is drawn while Split is up: pressed)
  toolbarHTML(){const name=Art()?.name?.('split')||'Split',art=Art()?.svg?.('split',{chosen:true})||'';
   return '<button type="button" class="rd-button rd-desk-split" data-desk-split aria-label="'+E(name)+'" aria-pressed="true"><span style="display:inline-grid;width:20px;height:20px;--mt-on:currentColor;--mt-ink:currentColor" aria-hidden="true">'+art+'</span><span>'+E(name)+'</span></button>';}});
 const inHome=path=>path.some(n=>n?.id==='reserve-companion-host');
 const boxOf=el=>{const r=el.getBoundingClientRect(),n=v=>Math.max(0,Math.min(20000,Math.round(v)));return {x:n(r.left),y:n(r.top),w:n(r.width),h:n(r.height)};};
 w.addEventListener('click',event=>{
  const path=event.composedPath?.()||[];if(!inHome(path)||event.button!==0)return;
  const split=path.find(n=>n?.dataset&&'deskSplit' in n.dataset);
  if(split){event.preventDefault();event.stopImmediatePropagation();send('chd-pane-split',boxOf(split));return;}
  const studio=path.find(n=>n?.dataset?.rdAction==='settings'&&n.closest?.('.rd-toolbar'));
  if(studio&&tabHome){event.preventDefault();event.stopImmediatePropagation();send('chd-pane-studio',{});}
 },true);
 // the paper and ink at this side's top (multitask-bus.js lookOf), said when it changes: the desk paints this side's strap
 let lookSent='',lookTimer=0;
 function sayLook(){
  root.clearTimeout(lookTimer);lookTimer=0;
  const look=B.lookOf?.(w);if(!look)return;
  const key=look.paper+look.ink+look.dark+(look.mark||'');if(key===lookSent)return;lookSent=key;send('chd-pane-look',look);
 }
 const lookSoon=()=>{if(!lookTimer)lookTimer=root.setTimeout(sayLook,120);};
 try{new root.MutationObserver(lookSoon).observe(doc.documentElement,{attributes:true,attributeFilter:['class','data-theme','style'],subtree:false});}catch{}
 // (Home's own look changes on its .rd: watched once Home is in)
 let rdWatched=null;
 const watchRd=()=>{
  try{
   const rd=homeHost()?.shadowRoot?.querySelector('.rd');
   if(rd&&rd!==rdWatched){rdWatched=rd;new root.MutationObserver(lookSoon).observe(rd,{attributes:true,attributeFilter:['class','style','data-theme','data-theme-kit','data-scene','data-night']});}
  }catch{}
 };
 // what this side shows, said when it changes: its strap draws the way to the other face (multitask-bus.js faceOf)
 let faceSent='';
 const sayFace=()=>{const now=B.faceOf?.(w);if(!now)return;const key=now.face+now.tools;if(key===faceSent)return;faceSent=key;send('chd-pane-face',now);};
 // (after a press Home or Canvas's page takes its place within a moment: asked again then, not at the next 2 s)
 end.on('chd-shell-press',body=>{B.pressFace?.(w,body.what);for(const ms of [60,300,900])root.setTimeout(sayFace,ms);});
 const lookTick=root.setInterval(()=>{watchRd();markHost();sayLook();sayFace();},2000);
 for(const ms of [0,500,1200])root.setTimeout(()=>{watchRd();markHost();sayLook();sayFace();},ms);
 w.addEventListener('pagehide',()=>root.clearInterval(lookTick),{once:true});
 end.on('chd-shell-tab',body=>{tabHome=body.home===true;markHost();});

 // moved(): a script of this page changed its address in place (Canvas Harness Home in a pane, on another of its tabs) and says so
 // at once, whether or not the browser's navigation event comes; a move already told is not told again
 root.ReservePaneClient=Object.freeze({get busy(){
  return busy;
 },get links(){return links;},get focused(){return focused;},get visible(){return visible;},stats:()=>end.stats(),moved:()=>{moved();}});
})(globalThis);
