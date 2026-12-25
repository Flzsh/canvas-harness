/*! @preserve Canvas Harness original creator: Flzsh. Project: org.flzsh.canvas-harness. */
// The first run: a painter's studio drawn round the student's own page.
// The page itself (Canvas's <body>, live) is made small and set on the studio's canvas, covering its whole face: the
// room is drawn behind it; the canvas's inked edge, the clamp and the ledge, Biscuit, the bench and the looks before it. A press on a look changes the real page at once (the appearance
// record every page reads, page-preferences.js). "Keep" walks the view into the canvas until the page fills the
// window, and then everything of the studio is taken away: the student is on their page, nothing was reloaded.
// Loaded by the worker only while a first run is under way (first-run.js asks); first-run-art.js holds the drawing,
// first-run-layout.js says where it stands for a window.
(function(){
 'use strict';
 const A=globalThis.ReserveFirstRunArt,FR=globalThis.ReserveFirstRun,Layout=globalThis.ReserveFirstRunLayout;
 if(!A||!FR||!Layout||FR.studio||FR.state!=='loading')return;
 const html=document.documentElement,KEY=FR.KEY,DONE='reserve:first-run-done',LOOK_KEY='reserve:appearance',note=FR.note||{};
 const PAPER='#FFFEFA';
 const local=chrome.storage.local;
 let dead=false,leaving=false,shown=false,L=null,scene=null,theme='light',motion='gentle',frame=0,readyTimer=0,sweep=null;
 const reduced=()=>{try{return matchMedia('(prefers-reduced-motion: reduce)').matches;}catch{return false;}};
 const still=()=>motion!=='gentle'||reduced();
 const season=()=>{const m=new Date().getMonth();return m>=8&&m<=10?'maple':m===11||m<=1?'winter':m>=5&&m<=7?'sea':'starry';};
 const svg=(vb,body,extra='')=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb.join(' ')}" aria-hidden="true" focusable="false"${extra}>${body}</svg>`;

 // ---- what is put into the page
 const sheet=document.createElement('style');sheet.id='reserve-first-run-font';
 sheet.textContent=`@font-face{font-family:"Literata";src:url("${chrome.runtime.getURL('fonts/literata-latin.woff2')}") format("woff2");font-weight:200 900;font-style:normal;font-display:swap}`;
 const back=document.createElement('div');back.id='reserve-first-run-back';back.setAttribute('aria-hidden','true');
 back.style.cssText='position:fixed;inset:0;z-index:-1;pointer-events:none;overflow:hidden';
 const front=document.createElement('div');front.id='reserve-first-run';
 front.style.cssText='position:fixed;inset:0;z-index:2147483647;overflow:hidden';
 const CAM=`.cam{position:absolute;left:0;top:0;width:${A.W}px;height:${A.H}px;transform-origin:0 0;will-change:transform}.cam svg{display:block;width:100%;height:100%;overflow:visible}`;
 const backRoot=back.attachShadow({mode:'open'});
 backRoot.innerHTML=`<style>:host{all:initial}${CAM}</style><div class="cam">${svg([0,0,A.W,A.H],A.room)}</div>`;
 const root=front.attachShadow({mode:'open'});
 const lookButton=(l,i)=>`<button type="button" class="it look" role="radio" aria-checked="false" tabindex="-1" data-i="${i}" data-id="${l.id}" aria-label="${l.name}">${svg(l.vb,l.svg)}</button>`;
 root.innerHTML=`<style>
:host{all:initial}
.stage{position:absolute;inset:0;font:14px/1.3 "Segoe UI Variable Text","Segoe UI",system-ui,sans-serif;color:#141413;outline:0;user-select:none;-webkit-user-select:none}
${CAM}
.cam{pointer-events:none}
.veil{position:absolute;overflow:hidden;pointer-events:none;will-change:opacity}
.veil i{position:absolute;left:-4%;width:104.5%;background:${PAPER};will-change:transform}
.bench,.tier{position:absolute;pointer-events:none}.bench svg,.tier svg{display:block;width:100%;height:100%}
.tier[hidden]{display:none}
.it{position:absolute;margin:0;padding:0;border:0;background:none;appearance:none;font:inherit;color:inherit;-webkit-tap-highlight-color:transparent}
.it svg{position:absolute;top:0;height:100%;overflow:visible;pointer-events:none}
button{cursor:pointer;border-radius:10px}
button:focus{outline:0}
button:focus-visible{outline:3px solid #C96442;outline-offset:1px}
.sign{pointer-events:none}
.lift{transition:transform .2s cubic-bezier(.3,1.5,.5,1)}
.mark path{stroke-dasharray:1;stroke-dashoffset:1;opacity:0;transition:stroke-dashoffset .26s cubic-bezier(.3,0,.2,1),opacity .08s}
.look:hover .lift{transform:translateY(-5px)}
.look[aria-checked="true"] .lift{transform:translateY(-15px)}
[aria-checked="true"] .mark path,.mode[data-theme="light"] .row.light .mark path,.mode[data-theme="dark"] .row.dark .mark path{stroke-dashoffset:0;opacity:1}
.look[aria-checked="true"] .nm text,.mode[data-theme="light"] .row.light .nm text,.mode[data-theme="dark"] .row.dark .nm text{font-weight:700;fill:#141413}
.look .nm text{font-size:calc(14px*var(--nm,1))}
.look[aria-checked="true"] .edge path{stroke-width:3px}
.look[aria-checked="true"] .edge2 path{stroke-width:2px}
.mode{transition:opacity .16s ease-out,translate .22s cubic-bezier(.3,1.4,.5,1),visibility 0s}
.mode.off{opacity:0;translate:0 12px;visibility:hidden;pointer-events:none;transition:opacity .12s ease-in,translate .12s ease-in,visibility 0s .12s}
.mode button{position:absolute;margin:0;padding:0;border:0;background:none;appearance:none;border-radius:6px}
.keep:hover .lift{transform:translateY(-2px)}
.keep:active .lift{transform:translateY(2px);transition-duration:.06s}
.keep:hover .clay{fill:#B45A34}
.brush{animation:dab 2.1s ease-in-out infinite}
.busy .brush{animation-duration:.42s}
@keyframes dab{0%,100%{transform:rotate(0deg)}45%{transform:rotate(-5deg)}70%{transform:rotate(2deg)}}
.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.still .lift,.still .mark path,.still .mode{transition:none}.still .brush{animation:none}
@media (prefers-reduced-motion:reduce){.lift,.mark path,.mode,.mode.off{transition:none}.brush{animation:none}}
@media (forced-colors:active){button:focus-visible{outline:3px solid Highlight}}
</style>
<div class="stage" role="dialog" aria-modal="true" aria-label="Pick a look" tabindex="-1">
 <div class="veil"><i></i><i></i><i></i></div>
 <div class="cam">${svg([0,0,A.W,A.H],A.front+A.pony)}</div>
 <div class="tier" hidden>${svg([0,-14,A.W,204],A.tier,' preserveAspectRatio="xMidYMin slice"')}</div>
 <div class="bench">${svg([0,A.bt-14,A.W,A.H-A.bt+14],A.bench,' preserveAspectRatio="xMidYMin slice"')}</div>
 <h1 class="it sign" aria-label="Pick a look">${svg(A.sign.vb,A.sign.svg)}</h1>
 <div class="looks" role="radiogroup" aria-label="Look">${A.looks.map(lookButton).join('')}</div>
 <div class="it mode off" role="radiogroup" aria-label="Light or dark" data-theme="light">${svg(A.mode.vb,A.mode.svg)}<button type="button" role="radio" data-theme="light" aria-checked="true" aria-label="Light" tabindex="-1"></button><button type="button" role="radio" data-theme="dark" aria-checked="false" aria-label="Dark" tabindex="-1"></button></div>
 <button type="button" class="it keep" aria-label="Keep">${svg(A.keep.vb,A.keep.svg)}</button>
 <p class="sr" role="status" aria-live="polite"></p>
</div>`;
 const $=sel=>root.querySelector(sel),$$=sel=>[...root.querySelectorAll(sel)];
 const stage=$('.stage'),camBack=backRoot.querySelector('.cam'),camFront=$('.cam'),veil=$('.veil'),bench=$('.bench'),tier=$('.tier'),sign=$('.sign'),modeEl=$('.mode'),keepEl=$('.keep'),status=$('.sr');
 const bands=$$('.veil i'),looks=$$('.look'),modeButtons=$$('.mode button');
 const faces=[...backRoot.querySelectorAll('.cface,.cshade'),...$$('.cface')],ledges=[...backRoot.querySelectorAll('.cledge'),...$$('.cledge')];
 for(const path of $$('.mark path'))path.setAttribute('pathLength','1');

 // ---- the page's own measuring
 // The page is drawn small, but it is laid out as large as the window, and its own code measures what it has laid out
 // (a scene's band, the frames a scene draws round the panels, where the companion stands). While the studio is up,
 // what this extension's code measures on the page is given as it is laid out, not as it is drawn: without this a band
 // came out at two thirds of its width and a scene's drawn frames lay across the panels. Canvas's own scripts live in
 // another world and are not touched.
 const realRect=globalThis.Element?.prototype?.getBoundingClientRect,realRange=globalThis.Range?.prototype?.getBoundingClientRect;
 let lensOn=false;
 const onPage=node=>{
  const body=document.body;
  for(let n=node,i=0;n&&i<500;i++){if(n===body)return true;if(n===back||n===front)return false;n=n.parentNode||n.host||null;}
  return false;
 };
 function laidOut(r){
  const body=document.body;if(!body||!realRect)return r;
  const b=realRect.call(body),w=body.offsetWidth;if(!(b.width>0)||!(w>0))return r;
  const k=b.width/w,x0=body.offsetLeft||0,y0=body.offsetTop||0;
  if(Math.abs(k-1)<1e-4&&Math.abs(b.left-x0)<.01&&Math.abs(b.top-y0)<.01)return r;
  return new DOMRect(x0+(r.x-b.left)/k,y0+(r.y-b.top)/k,r.width/k,r.height/k);
 }
 // (Firefox gives a content script the page's prototypes through a wrapper: a plain assignment there makes a property
 //  that can never be changed again, and Make it yours could then be drawn once per page; so it is defined in full)
 const measureBy=(proto,value)=>Object.defineProperty(proto,'getBoundingClientRect',{value,writable:true,enumerable:true,configurable:true});
 function lens(on){
  if(!realRect||typeof DOMRect!=='function'||on===lensOn)return;lensOn=on;
  if(on){
   measureBy(Element.prototype,function(){const r=realRect.call(this);return lensOn&&onPage(this)?laidOut(r):r;});
   if(realRange)measureBy(Range.prototype,function(){const r=realRange.call(this);return lensOn&&onPage(this.commonAncestorContainer)?laidOut(r):r;});
  }else{
   measureBy(Element.prototype,realRect);if(realRange)measureBy(Range.prototype,realRange);
  }
 }
 // (the page's own code measures again: a new size is how it is told)
 const remeasure=()=>{try{window.dispatchEvent(new Event('resize'));}catch{}};

 // ---- where everything stands, for the window as it is now
 // (first-run-layout.js: the same numbers the welcome page walks up to)
 const measure=()=>Layout.near(A,window.innerWidth,window.innerHeight);
 const camT=(tx,ty,s)=>`translate(${tx.toFixed(2)}px,${ty.toFixed(2)}px) scale(${s.toFixed(5)})`;
 const bodyT=(x,y,s)=>`translate(${x.toFixed(2)}px,${y.toFixed(2)}px) scale(${s.toFixed(5)})`;
 // A thing's own box is as wide as its place on the bench (cell), so neighbours' boxes never lie over one another and
 // a press lands on the thing it is on; its drawing, a little wider than its place, is set over the box.
 const put=(el,it,[x,y],k,cell)=>{
  const art=el.firstElementChild;
  el.style.left=((x-cell/2)*k).toFixed(1)+'px';
  el.style.top=(y+it.vb[1]*k).toFixed(1)+'px';
  el.style.width=(cell*k).toFixed(1)+'px';
  el.style.height=(it.vb[3]*k).toFixed(1)+'px';
  art.style.left=((it.vb[0]+cell/2)*k).toFixed(1)+'px';
  art.style.width=(it.vb[2]*k).toFixed(1)+'px';
 };
 function place(){
  if(dead||leaving)return;
  L=measure();const {vw,vh,k,at,yb,yt,s,f,tx,ty,px,py,pw,ph,sigma,cut}=L,body=document.body;
  camBack.style.transform=camFront.style.transform=camT(tx,ty,s);
  // the canvas in the window's own shape, its ledge at its foot
  const form=Layout.shape(A,f);for(const el of faces)el.style.transform=form.face;for(const el of ledges)el.style.transform=form.ledge;
  const kb=Math.max(k,vw/A.W);
  for(const [el,y,h] of [[bench,yb,A.H-A.bt+14],[tier,yt,204]]){
   el.style.left=((vw-A.W*kb)/2).toFixed(1)+'px';
   el.style.width=(A.W*kb).toFixed(1)+'px';
   el.style.top=(y-14*kb).toFixed(1)+'px';
   el.style.height=(h*kb).toFixed(1)+'px';
  }
  tier.hidden=L.rows!==2;
  put(sign,A.sign,at.sign,k,A.sign.w);
  looks.forEach((el,i)=>put(el,A.looks[i],at.looks[i],k,L.pitch));
  put(modeEl,A.mode,at.mode,k,A.mode.w);
  put(keepEl,A.keep,at.keep,k,A.keep.w);
  stage.style.setProperty('--nm',L.nm.toFixed(3));
  modeButtons.forEach((b,i)=>{
   const [x,y,w,h]=A.mode.rows[i];
   b.style.left=((x+A.mode.w/2)*k).toFixed(1)+'px';
   b.style.top=((y-A.mode.vb[1])*k).toFixed(1)+'px';
   b.style.width=(w*k).toFixed(1)+'px';
   b.style.height=(h*k).toFixed(1)+'px';
  });
  veil.style.left=px.toFixed(1)+'px';veil.style.top=py.toFixed(1)+'px';veil.style.width=pw.toFixed(1)+'px';veil.style.height=ph.toFixed(1)+'px';
  if(body){
   const st=body.style;st.setProperty('transform-origin','0 0');st.setProperty('transform',bodyT(px,py,sigma));
   st.setProperty('height',vh+'px','important');st.setProperty('overflow','hidden','important');
   st.setProperty('clip-path',cut>0?`inset(0 0 ${cut.toFixed(1)}px 0)`:'none');st.setProperty('will-change','transform');
   if(!body.inert)body.inert=true;
  }
 }
 const replace=()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(place);};

 // ---- the brush pass that paints the page on, and paints it again when the look changes
 // The veil is bare canvas over the page (under the canvas's inked edge and the ledge's things): three bands, each
 // with a ragged left edge, that run off to the right one after another. Only their position moves, so the pass stays
 // even while the page behind is busy redrawing itself.
 const JIT=[1.6,.3,2.7,1,3.3,.6,2.2,3,.2,2.5,1.2,3.4,.5,2,.9];
 bands.forEach((el,b)=>{
  el.style.top=(b*100/3-.2)+'%';el.style.height=(100/3+.5)+'%';
  const pts=['100% 0%','100% 100%'];for(let j=4;j>=0;j--)pts.push(`${JIT[b*5+j].toFixed(2)}% ${(j*25).toFixed(0)}%`);
  el.style.clipPath=`polygon(${pts.join(',')})`;
 });
 const veilOff=()=>{veil.style.display='none';camFront.classList.remove('busy');};
 function paintOn(){
  for(const a of sweep||[])a.cancel();sweep=null;veil.style.display='block';
  if(still()||!veil.animate){veilOff();return;}
  camFront.classList.add('busy');
  const mine=sweep=bands.map((el,b)=>el.animate([{transform:'translateX(0)'},{transform:'translateX(104%)'}],{duration:430,delay:b*95,easing:'cubic-bezier(.45,0,.3,1)',fill:'both'}));
  Promise.all(mine.map(a=>a.finished)).then(()=>{if(sweep===mine){veilOff();for(const a of mine)a.cancel();sweep=null;}},()=>{});
 }
 // The look changes under cover: the canvas is wiped bare (a tenth of a second), the page is told its new look while
 // nothing of it shows, and then it is painted on again.
 let turn=0;
 function repaint(change){
  if(!shown||still()||!veil.animate){change();return;}
  const mine=++turn;for(const a of sweep||[])a.cancel();sweep=null;veil.style.display='block';camFront.classList.add('busy');
  veil.animate([{opacity:0},{opacity:1}],{duration:90,easing:'ease-out'});
  setTimeout(()=>{if(!dead)change();},200);
  setTimeout(()=>{if(!dead&&!leaving&&mine===turn)paintOn();},430);
 }

 // ---- the look: read, shown on the bench, and written
 // Light and Dark belong to Plain alone (a scene brings its own light), so their card stands on the bench only while
 // Plain is the look.
 function mark(){
  looks.forEach((el,i)=>{const on=A.looks[i].scene===scene;el.setAttribute('aria-checked',String(on));});
  const focusAt=looks.find(el=>el.getAttribute('aria-checked')==='true')||looks[0];
  looks.forEach(el=>el.tabIndex=el===focusAt?0:-1);
  const plain=scene==='';modeEl.classList.toggle('off',!plain);modeEl.dataset.theme=theme;
  modeButtons.forEach(b=>{const on=b.dataset.theme===theme;b.setAttribute('aria-checked',String(on));b.tabIndex=plain&&on?0:-1;b.disabled=!plain;});
 }
 async function write(value){
  let reply;try{reply=await chrome.runtime.sendMessage({target:'ch-appearance',op:'write',value});}catch{}
  if(reply?.ok===true)return true;
  // the worker did not answer: the record is changed here (the same merge the worker makes)
  try{
   const saved=(await local.get(LOOK_KEY))[LOOK_KEY],base=saved&&typeof saved==='object'?saved:{};
   await local.set({[LOOK_KEY]:{...base,...value,...(Array.isArray(base.chosen)?{chosen:[...new Set([...base.chosen,...Object.keys(value)])]}:{})}});
   return true;
  }catch{return false;}
 }
 function say(text){status.textContent='';status.textContent=text;}
 function choose(next){
  if(dead||leaving||next===scene)return;
  scene=next;mark();repaint(()=>write({sceneTheme:next}));
  say((A.looks.find(l=>l.scene===next)||{}).name||'');
 }
 function setTheme(next){
  if(dead||leaving||next===theme||scene!=='')return;
  theme=next;mark();repaint(()=>write({theme:next}));say(next==='dark'?'Dark':'Light');
 }

 // ---- Keep: into the canvas, and the studio is gone
 // (what is animated on the way out stays in force once it has ended, fill 'forwards', so each is noted and taken back:
  //  one left on the page held it at full size for as long as it was open, and Make it yours could not set it on its canvas)
 const mine=new Set();
 const run=(el,frames,timing)=>{const a=el.animate?.(frames,timing);if(a)mine.add(a);return a;};
 function restore(){
  const body=document.body;
  for(const a of mine)try{a.cancel();}catch{}mine.clear();
  if(body){
   for(const p of ['transform-origin','transform','height','overflow','clip-path','will-change'])body.style.removeProperty(p);
   body.inert=false;
   if(!body.getAttribute('style'))body.removeAttribute('style');
  }
  html.classList.remove('ch-first-run','ch-first-run-on','ch-first-run-shown');
  lens(false);
 }
 function teardown(){
  if(dead)return;dead=true;FR.state='done';
  clearTimeout(readyTimer);cancelAnimationFrame(frame);for(const a of sweep||[])a.cancel();
  window.removeEventListener('resize',replace);document.removeEventListener('keydown',keys,true);
  restore();back.remove();front.remove();sheet.remove();
  remeasure();
 }
 function keep(){
  if(dead||leaving)return;leaving=true;clearTimeout(readyTimer);cancelAnimationFrame(frame);
  // the note goes at once: whatever happens next, the studio does not come back by itself
  try{local.remove(KEY);if(note.fresh)local.set({[DONE]:{at:Date.now()}});}catch{}
  const body=document.body;
  if(!shown){html.classList.add('ch-first-run-shown');veil.style.display='none';}
  if(!L||!body||still()||!body.animate){
   // no walk: the page takes the window, and what stood in front of it fades
   restore();back.remove();
   const fade=front.animate?.([{opacity:1},{opacity:0}],{duration:reduced()?1:160,easing:'ease-out',fill:'forwards'});
   (fade?fade.finished:Promise.resolve()).then(teardown,teardown);return;
  }
  // The page grows from the canvas to the window, and the painting fades from round it as it does (a fade
  // between the real Canvas and the paint, so the change reads smoothly): the drawn room, grown large, is
  // never seen hard against the page.
  // (the fade is on the two layers that already move, the room and Biscuit's; the bench and its things drop away as
  //  before: fading a whole window-sized layer besides cost a third of the frames)
  const {tx,ty,s,px,py,sigma,cut,vh}=L,f=1/sigma,D=780,timing={duration:D,easing:'cubic-bezier(.6,0,.25,1)',fill:'forwards'};
  const to=camT((tx-px)*f,(ty-py)*f,s*f),from=camT(tx,ty,s),fading=[{transform:from,opacity:1},{opacity:0,offset:.62},{transform:to,opacity:0}];
  run(camBack,fading,timing);run(camFront,fading,timing);
  const walk=run(body,[{transform:bodyT(px,py,sigma)},{transform:bodyT(0,0,1)}],timing);
  if(cut>0)run(body,[{clipPath:`inset(0px 0px ${cut.toFixed(1)}px 0px)`},{clipPath:'inset(0px 0px 0px 0px)'}],timing);
  const drop=vh-(L.rows===2?L.yt:L.yb)+140*L.k;
  for(const el of [bench,tier,sign,modeEl,keepEl,...looks])
   run(el,[{transform:'translateY(0)'},{transform:`translateY(${drop.toFixed(0)}px)`}],{duration:380,easing:'cubic-bezier(.5,0,.9,.4)',fill:'forwards'});
  walk.finished.then(teardown,teardown);
 }

 // ---- keys: arrows move along the looks, Enter or Space takes one, Escape keeps what is there
 function keys(event){
  if(dead||leaving)return;
  if(event.key==='Escape'){event.preventDefault();event.stopPropagation();keep();return;}
  const at=root.activeElement;
  if(event.key==='Tab'){
   // focus stays in the studio: the page behind is not to be used yet
   const stops=[looks.find(el=>el.tabIndex===0),modeButtons.find(b=>b.tabIndex===0),keepEl].filter(Boolean),
    i=stops.indexOf(at),
    next=stops[(i+(event.shiftKey?-1:1)+stops.length)%stops.length]||stops[0];
   event.preventDefault();event.stopPropagation();next.focus();return;
  }
  const step={ArrowRight:1,ArrowDown:1,ArrowLeft:-1,ArrowUp:-1}[event.key];
  if(!step||!at)return;
  const group=at.classList.contains('look')?looks:modeButtons.includes(at)?modeButtons:null;if(!group)return;
  event.preventDefault();event.stopPropagation();
  const next=group[(group.indexOf(at)+step+group.length)%group.length];group.forEach(el=>el.tabIndex=el===next?0:-1);next.focus();
 }
 stage.addEventListener('click',event=>{
  const el=event.target.closest?.('button');if(!el)return;
  if(el.classList.contains('look'))choose(A.looks[+el.dataset.i].scene);
  else if(el.classList.contains('keep'))keep();
  else if(el.dataset.theme)setTheme(el.dataset.theme);
 });

 // ---- the page: painted on when the workspace has drawn it (or after fourteen seconds, whatever is there)
 const pageReady=()=>
  html.classList.contains('reserve-inline-active')&&
   !html.classList.contains('reserve-startup-active')&&
   !!document.getElementById('reserve-companion-host')?.shadowRoot?.querySelector('.rd-workspace-tab');
 function show(){
  if(dead||leaving||shown)return;shown=true;place();
  // (whatever the page measured before it stood on the canvas is measured again, as it is laid out)
  remeasure();
  html.classList.add('ch-first-run-shown');paintOn();
 }
 function waitForPage(since){
  if(dead||leaving||shown)return;
  if(pageReady()){readyTimer=setTimeout(show,320);return;}
  if(performance.now()-since>14000){show();return;}
  readyTimer=setTimeout(()=>waitForPage(since),120);
 }

 // ---- begin
 function mount(){
  // (the tests read where things stand and press through this; the page itself uses none of it)
  FR.studio={measure,choose,setTheme,keep,get look(){return {scene,theme,shown,leaving,dead};}};FR.state='on';
  (document.head||html).append(sheet);html.append(back,front);html.classList.add('ch-first-run','ch-first-run-on');
  try{
   const url=new URL(location.href);
   if(url.searchParams.get('reserve')==='welcome'){url.searchParams.delete('reserve');history.replaceState(history.state,'',url.pathname+url.search+url.hash);}
  }catch{}
  lens(true);place();stage.focus({preventScroll:true});
  // <body> may not be there yet at the page's very start: it is set on the canvas as soon as it is
  if(!document.body){const seen=new MutationObserver(()=>{if(document.body){seen.disconnect();place();}});seen.observe(html,{childList:true});}
  window.addEventListener('resize',replace);document.addEventListener('keydown',keys,true);
  if(!still()&&
   sign.animate)[sign,...looks,keepEl].forEach((el,i)=>
    el.animate([{transform:'translateY(-26px)',opacity:0},{opacity:1,offset:.5},{transform:'translateY(0)',opacity:1}],{duration:300,delay:120+i*34,easing:'cubic-bezier(.2,1.25,.4,1)',fill:'backwards'}));
  else stage.classList.toggle('still',still());
  local.get(LOOK_KEY).then(saved=>{
   if(dead)return;const v=saved?.[LOOK_KEY]||{};
   theme=v.theme==='dark'?'dark':'light';motion=['gentle','still','off'].includes(v.motion)?v.motion:'gentle';stage.classList.toggle('still',still());
   const has=typeof v.sceneTheme==='string'?v.sceneTheme:'';
   // a new install wears the season's look from the start; "Keep" keeps it. A look already chosen is left as it is.
   if(note.fresh&&!has&&!(Array.isArray(v.chosen)&&v.chosen.includes('sceneTheme'))){scene=season();write({sceneTheme:scene});}else scene=has;
   mark();
  }).catch(()=>{scene='';mark();});
  waitForPage(performance.now());
 }
 try{mount();}catch(error){try{console.warn('The first run could not be drawn.',error);}catch{}try{teardown();}catch{}try{restore();}catch{}}
})();
