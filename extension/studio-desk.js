/*! @preserve Canvas Harness original creator: Flzsh. Project: org.flzsh.canvas-harness. */
// "Make it yours" in the studio: the same painter's studio as the first run (first-run-art.js), drawn round the
// student's own page while its settings are open. The page (Canvas's <body>, live) stands small on the studio's canvas;
// the bench's six drawers are the six kinds of setting; the open drawer's things stand on the bench (studio-bench.js),
// and a press on one changes the page at once. Nothing is kept here: every thing stands for a control of the settings
// panel itself, which is built whole and unseen while the studio is up, so each press is that control's own press.
// "Done" (or Escape, or anything else that closes the panel) walks the view back into the canvas until the page fills
// the window, and the studio is taken away.
// Put into the page by the worker the first time settings open on Home (first-run.js asks).
(function(){
 'use strict';
 const W=globalThis;if(W.ReserveStudioDesk)return;
 const A=W.ReserveFirstRunArt,Layout=W.ReserveFirstRunLayout,Kit=W.ReserveStudioKit,Bench=W.ReserveStudioBench;
 if(!A||!Layout?.desk||!Kit||!Bench)return;
 const html=document.documentElement,DRAWERS=Bench.DRAWERS,E=Kit.E,R=Kit.R;
 const svg=(vb,body,extra='')=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb.join(' ')}" aria-hidden="true" focusable="false"${extra}>${body}</svg>`;
 const camT=(tx,ty,s)=>`translate(${tx.toFixed(2)}px,${ty.toFixed(2)}px) scale(${s.toFixed(5)})`,bodyT=camT;
 const px=n=>n.toFixed(1)+'px';
 const reduced=()=>{try{return matchMedia('(prefers-reduced-motion: reduce)').matches;}catch{return false;}};
 const D=A.drawers||{x:28,y:A.bt+82,w:(A.W-106)/6,h:86,gap:10,n:6};
 const signIt=Kit.sign('Make it yours',103,25),doneIt=Kit.slab('Done',{clay:true}),outIt=Kit.drawerOut(D.w,D.h),slips=DRAWERS.map((d,i)=>Kit.slip(d.name,i));
 let live=null;

 // (Split) Home's rows given back the heights they had at the side's width when Settings was claimed (first-run.js
 //  note), not drawn: each row out of view keeps its noted height while it is not drawn (its own contain-intrinsic-height,
 //  over the height it kept from the canvas; on the row itself, so no sheet of Home's is changed and Home is not looked
 //  through again), and only the rows that stood in view are drawn, as they were. Null where the page is not the one noted
 //  (another list of rows), else {draw, check, off}: check() once the rows in view stand at their noted width again,
 //  before that frame is painted: true when each is of its noted height, false when one is not (a look, a text size
 //  changed in the studio: the heights are let go, and every row is to be drawn instead), null while the width is not
 //  back. A row's height is let go once the row has been drawn again, as it then keeps its own; all of them with a later
 //  resize, or the next close. A render of Home that takes a row's style off before that gets it back before it is drawn.
 let sizesOff=null;
 function sizes(r,h){
  sizesOff?.();sizesOff=null;
  const noted=h?.rows;
  if(!Array.isArray(noted)||!noted.length)return null;
  const now=[...r.querySelectorAll('.rd-assignment[data-rd-key]')];
  if(now.length!==noted.length||now.some((n,i)=>n.dataset.rdKey!==noted[i].key))return null;
  const by=new Map();
  for(const x of noted){const was=by.get(x.key);if(was&&(Math.abs(was.h-x.h)>=.5||Math.abs(was.w-x.w)>=.5))return null;by.set(x.key,x);}
  const vh=window.innerHeight,draw=[],held=new Map();
  now.forEach((n,i)=>{const x=noted[i];if(x.top<vh+64&&x.top+x.h>-64)draw.push(n);else held.set(n,Math.max(0,x.h-x.pad).toFixed(2)+'px');});
  const give=n=>{const v=held.get(n);if(v&&n.style.getPropertyValue('contain-intrinsic-height')!==v)n.style.setProperty('contain-intrinsic-height',v);};
  const free=n=>{if(held.delete(n))n.style.removeProperty('contain-intrinsic-height');};
  for(const n of held.keys())give(n);
  for(const n of draw)n.style.setProperty('content-visibility','visible');
  const at=performance.now();
  const mo=typeof MutationObserver==='function'?new MutationObserver(l=>{for(const m of l)give(m.target);}):null;
  if(mo)for(const n of held.keys())mo.observe(n,{attributes:true,attributeFilter:['style']});
  const off=()=>{
    mo?.disconnect();
    r.removeEventListener('contentvisibilityautostatechange',seen,true);
    window.removeEventListener('resize',sized);
    for(const n of [...held.keys()])free(n);
    if(sizesOff===off)sizesOff=null;
  };
  const seen=e=>{if(e.skipped===false&&held.has(e.target)){free(e.target);if(!held.size)off();}};
  const sized=()=>{if(performance.now()-at>1000)off();};
  r.addEventListener('contentvisibilityautostatechange',seen,true);window.addEventListener('resize',sized);sizesOff=off;
  const check=()=>{
    let wait=false;
    for(const n of draw){
      const x=by.get(n.dataset.rdKey),b=n.getBoundingClientRect();
      if(!x)continue;
      if(Math.abs(b.width-x.w)>=.5){wait=true;continue;}
      if(Math.abs(b.height-x.h)>=.5){off();return false;}
    }
    return wait?null:true;
  };
  return {draw,check,off};
 }

 // o: node() the settings panel's own element as it is now; close() closes the panel (its own way);
 //    tab the panel's tab it was opened at; fall(tab) asks for the panel as it was (the studio cannot go on)
 function open(o){
  if(live){if(!live.leaving){live.sync(o);return live;}live.end();}
  let dead=false,
    leaving=false,
    L=null,
    frame=0,
    syncFrame=0,
    di=0,
    si=0,
    page=-1,
    things=[],
    sig='',
    seen=null,
    scrollY=0,
    entered=false,
    dirty=true,
    avail=null,
    have=null,
    notes=new Set(),
    pack=-1,
    tell='',
    from=null,
    held=null,
    retab=false,
    haveDi=-1;
  const still=()=>reduced()||(o.node()?.querySelector?.('input[data-setting="motion"]:checked')?.value||'gentle')!=='gentle';

  // ---- what is put into the page
  const sheet=document.createElement('style');sheet.id='reserve-studio-font';
  sheet.textContent=`@font-face{font-family:"Literata";src:url("${chrome.runtime.getURL('fonts/literata-latin.woff2')}") format("woff2");font-weight:200 900;font-style:normal;font-display:swap}`;
  const back=document.createElement('div');back.id='reserve-studio-back';back.setAttribute('aria-hidden','true');
  back.style.cssText='position:fixed;inset:0;z-index:-1;pointer-events:none;overflow:hidden';
  const front=document.createElement('div');front.id='reserve-studio';
  front.style.cssText='position:fixed;inset:0;z-index:2147483647;overflow:hidden';
  // (the stool, what has spilled beside the cart and what lies loose on the canvas's ledge are put away here: each would
  //  stand half behind the sign, or over the page's foot)
  const CAM=`.cam{position:absolute;left:0;top:0;width:${A.W}px;height:${A.H}px;transform-origin:0 0;will-change:transform,opacity}.cam svg{display:block;width:100%;height:100%;overflow:visible}.rstool,.rspill,.cloose{display:none}`;
  const backRoot=back.attachShadow({mode:'open'});
  backRoot.innerHTML=`<style>:host{all:initial}${CAM}</style><div class="cam">${svg([0,0,A.W,A.H],A.room)}</div>`;
  const root=front.attachShadow({mode:'open'});
  root.innerHTML=`<style>
:host{all:initial}
.stage{position:absolute;inset:0;font:14px/1.3 "Segoe UI Variable Text","Segoe UI",system-ui,sans-serif;color:#141413;outline:0;user-select:none;-webkit-user-select:none}
${CAM}
.cam{pointer-events:none}
.bench,.gap{position:absolute;pointer-events:none}.bench svg{display:block;width:100%;height:100%}
.gap svg,.drawer svg,.tab svg{position:absolute;overflow:visible;pointer-events:none}
.it,.drawer,.tab,.part{position:absolute;margin:0;padding:0;border:0;background:none;appearance:none;font:inherit;color:inherit;-webkit-tap-highlight-color:transparent}
.it>svg{position:absolute;top:0;height:100%;overflow:visible;pointer-events:none}
.part svg{position:absolute;left:0;top:0;width:100%;height:100%;overflow:visible;pointer-events:none}
.things,.flow{display:contents}
.parts{position:absolute;width:0;height:0;transform-origin:0 0}
button{cursor:pointer;border-radius:8px}
button:focus{outline:0}
button:focus-visible{outline:2.5px solid #2B2A27;outline-offset:2px}
.fld{position:absolute}.fld svg{position:absolute;left:0;top:0;width:100%;height:100%;overflow:visible;pointer-events:none}
.fld .in{position:absolute;left:5%;top:8%;width:90%;height:78%;box-sizing:border-box;margin:0;padding:0;border:0;border-radius:0;background:none;outline:0;appearance:none;font:500 calc(15.5px*var(--k,1))/1.2 "Segoe UI Variable Text","Segoe UI",system-ui,sans-serif;color:#141413;caret-color:#141413;user-select:text;-webkit-user-select:text;cursor:text}
.fld .in::-webkit-calendar-picker-indicator{display:none}.fld .in::selection{background:#E9D9B8}
.fld .in:disabled{opacity:.36}
.fld .rule path{transition:stroke-width .12s}.fld:focus-within .rule path{stroke-width:2.6px;stroke-opacity:1}.fld:hover .paper path{fill:#ECE4D2}
button:disabled{cursor:default;opacity:.36}
.drawer:disabled{opacity:1}.drawer:disabled .nm text,.drawer:disabled:hover .nm text{fill:#9A968C}
.sign,.note{pointer-events:none}.sign[hidden]{display:none}
.tabs{position:absolute;left:0;top:0;width:0;height:0;z-index:0}
.hots{position:absolute;left:0;top:0;width:0;height:0}
.hot{position:absolute;margin:0;padding:0;border:0;background:none;border-radius:6px}.hot[hidden]{display:none}
.hot:focus-visible{outline:0}
.hot .hk{position:absolute;left:0;top:0;width:1px;height:1px;overflow:visible;pointer-events:none;opacity:0;transition:opacity .14s ease-out}
.hot:hover .hk,.hot:focus-visible .hk{opacity:1}
.zones{position:absolute;left:0;top:0;width:0;height:0;z-index:0}
.zone{position:absolute;margin:0;padding:0;border:0;background:none;appearance:none;border-radius:9px 12px 8px 13px/11px 8px 12px 9px;cursor:pointer;-webkit-tap-highlight-color:transparent}.zone[hidden]{display:none}
.zone:focus-visible{outline:0}
.mk{position:absolute;left:0;top:0;width:0;height:0;overflow:hidden;pointer-events:none;opacity:0;transition:opacity .14s ease-out}
.mk[data-on]{opacity:1}
.mk path{fill:none;stroke-linecap:round;stroke-linejoin:round}
.mk .fb{stroke:#F6C04A;stroke-width:5.5px}.mk .fp{stroke:#9A6F12;stroke-width:1.6px}
.mk[data-press] .fb,.mk[data-press] .fp{stroke:#A9522F}
.hot .hk path{fill:none;stroke-linecap:round;stroke-linejoin:round}
.hot .hk .fb{stroke:#F6C04A;stroke-width:5.5px}.hot .hk .fp{stroke:#9A6F12;stroke-width:1.6px}
.hot:active .hk .fb,.hot:active .hk .fp{stroke:#A9522F}
.rolling .zones,.rolling .ztags,.rolling .mk[data-on]{opacity:0;pointer-events:none;transition:none}
.ztags{position:absolute;left:0;top:0;width:0;height:0;pointer-events:none}
.ztag{position:absolute;left:0;top:0;box-sizing:border-box;height:24px;padding:0 9px;white-space:nowrap;background:none;border:2px solid transparent;font:600 16px/20px "Literata",Georgia,serif;color:#2b2a27;transform:rotate(-1.2deg);opacity:0;visibility:hidden;transition:opacity .14s ease-out,visibility 0s linear .14s}
.ztag[data-on]{opacity:1;visibility:visible;transition:opacity .14s ease-out}.ztag[hidden]{display:none}
.ztag .tp{position:absolute;left:-2px;top:-2px;width:1px;height:1px;overflow:visible;z-index:-1;pointer-events:none}
.tp .tk{fill:#E4C79F}.tp .ts{fill:#F6C04A}.tp .tl{fill:none;stroke:#9A6F12;stroke-width:1.2px;stroke-linecap:round;stroke-linejoin:round}
.lent .cz-fill{fill:#C9D6DF}
.lift{transition:transform .2s cubic-bezier(.3,1.5,.5,1)}
.mark path{stroke-dasharray:1;stroke-dashoffset:1;opacity:0;transition:stroke-dashoffset .26s cubic-bezier(.3,0,.2,1),opacity .08s}
[aria-checked="true"] .mark path,[aria-selected="true"] .mark path{stroke-dashoffset:0;opacity:1}
[aria-checked="true"] .nm text,[aria-selected="true"] .nm text{font-weight:700;fill:#141413}
[aria-checked="true"] .edge path{stroke-width:2.6px}
[aria-checked="true"] .edge2 path,[aria-selected="true"] .edge2 path{stroke-width:2.1px}
.easel:not(:disabled):hover .lift,.stack:hover .lift{transform:translateY(-5px)}
.easel[aria-checked="true"] .lift{transform:translateY(-15px)}
.part:not(:disabled):hover .lift{transform:translateY(-3px)}
.part:not(:disabled):hover .nm text,.tab:hover .nm text,.drawer:hover .nm text{fill:#141413}
.slab:hover .lift{transform:translateY(-2px)}
.slab:active .lift,.part:active .lift{transform:translateY(2px);transition-duration:.06s}
.slab:hover .clay{fill:#B45A34}.slab:hover .kr{fill:#F1E3C6}
.drawer span{position:absolute;inset:0;display:block;pointer-events:none}
.drawer .out{display:none}.drawer[aria-selected="true"] .out{display:block}
.drawer[aria-selected="true"]{pointer-events:none}
.drawer[aria-selected="true"]:focus-visible{outline:0}
.drawer[aria-selected="true"]:focus-visible::after{content:"";position:absolute;inset:11px -1px -1px;border-radius:4px;outline:2.5px solid #2B2A27;outline-offset:3px;pointer-events:none}
.drawer .sl{transition:translate .18s cubic-bezier(.3,1.4,.5,1)}
.drawer:not([aria-selected="true"]):not(:disabled):hover .sl{translate:0 -2px}
.tab{transition:translate .16s cubic-bezier(.3,1.4,.5,1)}
.tab.came{animation:tabcame .52s cubic-bezier(.3,1.4,.5,1) backwards}
@keyframes tabcame{0%{translate:0 14px;opacity:0}60%{translate:0 -6px;opacity:1}}
.tab:hover,.tab[aria-selected="true"]{translate:0 -3px}
.tab:not([aria-selected="true"]):hover::after{content:"";position:absolute;left:0;right:0;top:100%;height:3px} /* a lifted tab keeps the strip it rose from, so a press there still reaches it */
.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.still .lift,.still .mark path,.still .drawer .sl,.still .tab,.still .mk,.still .ztag,.still .hot .hk{transition:none}
.still .tab.came{animation:none}
@media (prefers-reduced-motion:reduce){.lift,.mark path,.drawer .sl,.tab,.mk,.ztag,.hot .hk{transition:none}.tab.came{animation:none}}
@media (forced-colors:active){button:focus-visible,.hot:focus-visible{outline:3px solid Highlight}.mk,.ztag .tp,.hot .hk{display:none}.zone[data-on],.zone[data-press]{outline:3px solid Highlight;outline-offset:-3px}.ztag{background:Canvas;color:CanvasText;border-color:CanvasText}.drawer[aria-selected="true"]:focus-visible::after{outline:3px solid Highlight}}
</style>
<div class="stage" role="dialog" aria-modal="true" aria-label="Make it yours" tabindex="-1">
 <div class="cam">${svg([0,0,A.W,A.H],A.front)}</div>
 <div class="zones" role="group" aria-label="Parts of the page"></div>
 <div class="hots" role="tablist" aria-label="Pages on the canvas"></div>
 <svg class="mk" aria-hidden="true" focusable="false"></svg>
 <div class="ztags" aria-hidden="true"></div>
 <div class="bench">${svg([0,A.bt-14,A.W,A.H-A.bt+14],A.bench,' preserveAspectRatio="xMidYMin slice"')}</div>
 <div class="gap">${svg(outIt.vb,outIt.gap)}</div>
 <div class="tabs" role="tablist"></div>
 <div class="fronts" role="tablist" aria-label="Drawers">${DRAWERS.map((d,i)=>`<button type="button" class="drawer" role="tab" aria-selected="false" tabindex="-1" data-i="${i}" aria-label="${E(d.name)}"><span class="out">${svg(outIt.vb,outIt.front)}</span><span class="sl">${svg(slips[i].vb,slips[i].svg)}</span></button>`).join('')}</div>
 <h1 class="it sign" aria-label="Make it yours">${svg(signIt.vb,signIt.svg)}</h1>
 <div class="things"></div>
 <button type="button" class="it slab done" aria-label="Done">${svg(doneIt.vb,doneIt.svg)}</button>
 <p class="sr" role="status" aria-live="polite"></p>
</div>`;
  const $=sel=>root.querySelector(sel),$$=sel=>[...root.querySelectorAll(sel)];
  const stage=$('.stage'),
    camBack=backRoot.querySelector('.cam'),
    camFront=$('.cam'),
    bench=$('.bench'),
    gapEl=$('.gap'),
    tabsEl=$('.tabs'),
    sign=$('.sign'),
    thingsEl=$('.things'),
    doneEl=$('.done'),
    status=$('.sr'),
    drawerEls=$$('.drawer'),
    hotEl=$('.hots');
  const faces=[...backRoot.querySelectorAll('.cface,.cshade'),...$$('.cface')],ledges=[...backRoot.querySelectorAll('.cledge'),...$$('.cledge')];
  const inked=()=>{for(const path of $$('.mark path'))path.setAttribute('pathLength','1');};
  const say=text=>{status.textContent='';status.textContent=text;};

  // ---- the page's own measuring (as in the first run: what this extension's code measures on the page while it is
  //      drawn small is given as it is laid out, not as it is drawn)
  const realRect=W.Element?.prototype?.getBoundingClientRect,realRange=W.Range?.prototype?.getBoundingClientRect;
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
  const remeasure=()=>{try{window.dispatchEvent(new Event('resize'));}catch{}};

  // ---- the place: which page of the workspace stands on the canvas. A set that belongs to one page shows that page
  //      when it is opened; a press whose change shows on another page shows that page first (with motion on or off:
  //      only the close look is a move); the page's own tabs can be pressed on the canvas. On the way out the page,
  //      the course and the place on the page are as the student left them.
  const rd=()=>document.getElementById('reserve-companion-host')?.shadowRoot?.querySelector('.rd')||null;
  const tabOn=()=>rd()?.querySelector('.rd-workspace-tab[aria-selected="true"]')?.dataset.tab||'';
  // (which course is on: '' = all of them. A row of the list, or a button of the dock.)
  const courseOn=()=>{
    const host=rd(),row=host?.querySelector('[data-arrange-course][data-selected="true"]');
    if(row)return row.dataset.arrangeCourse||'';
    const id=host?.querySelector('[data-rd-action="course"][data-id][aria-pressed="true"]')?.dataset.id||'';
    return id==='all'?'':id;
  };
  const scroller=()=>rd()?.querySelector('.rd-workspace')||null;
  // (in Split, desk-shell.js, the page is laid out at the window's width while the studio is up, html.ch-studio, and at
  //  the side's width again only with the close's resize: a scroll put back before that is cut short, and Home's rows off
  //  screen keep the heights they had on the canvas, content-visibility. The place in Home at the top of the side's view
  //  is noted when Settings claims the studio, before the page changes (first-run.js note, o.place); on the close the
  //  scroll goes back and moves by what the rows above that place changed.)
  const FR=()=>globalThis.ReserveFirstRun?.settings||null;
  const ROOMS=['review'];   // (a tab that opens a room, not a page: the studio never presses it)
  const showTab=tab=>{
    if(ROOMS.includes(tab))return false;
    const el=rd()?.querySelector(`.rd-workspace-tab[data-tab="${String(tab).replace(/[^\w-]/g,'')}"]`);
    if(!el||el.disabled)return false;
    if(el.getAttribute('aria-selected')==='true')return true;
    try{el.click();}catch{return false;}
    return true;
  };
  const showCourse=id=>{
   const host=rd(),safe=String(id||'').replace(/[^\w-]/g,'');if(!host)return false;
   const b=safe?host.querySelector(`[data-arrange-course="${safe}"] [data-rd-action="course"]`)||host.querySelector(`[data-rd-action="course"][data-id="${safe}"]`)
    :host.querySelector('[data-rd-action="course"][data-id="all"]')||host.querySelector('.rd-rail-all,.rd-dock-all')?.closest('[data-rd-action="course"]');
   if(!b)return false;try{b.click();}catch{return false;}return true;
  };
  // (true when the page had to change)
  function goTo(at){
   if(dead||leaving||!at||at.on)return false;
   let moved=false;const tabs=[].concat(at.tab||[]);
   if(tabs.length&&!tabs.includes(tabOn()))moved=tabs.some(showTab);
   if(at.course){
     const id=o.node()?.querySelector?.('select[data-rd-field="customize-course"]')?.value||'';
     if(/^\d+$/.test(id)?courseOn()!==id&&showCourse(id):id==='all'&&courseOn()&&showCourse(''))moved=true;
   }
   if(moved){lookOff();setPage();hot();setTimeout(hot,480);}
   return moved;
  }
  function homeward(){
   const was=from;from=null;if(!was)return;
   try{
     if(was.tab&&tabOn()!==was.tab)showTab(was.tab);
     if(courseOn()!==was.course)showCourse(was.course);
     const sc=scroller();
     if(sc&&was.top>=0&&sc.scrollTop!==was.top)sc.scrollTop=was.top;
   }catch{}
  }
  // the page's tabs as they are drawn on the canvas, each a press of the studio's own. Under the pointer or the keys a tab
  // is drawn round as a part is (drawFrame): the gold marker and the dark-gold pen line off it (Bench.INK.frame), kept
  // inside the canvas's face (INK.place); in clay while it is pressed. Drawn again only when its box changes. (It is drawn
  // round the tab's own box, 1px in: the press's 2px past it on each side would put the ring on the next tab's letters.)
  function hot(){
   if(dead||leaving||!realRect||!hotEl)return;
   const tabs=[...(rd()?.querySelectorAll('.rd-workspace-tab')||[])].filter(t=>!t.disabled&&!ROOMS.includes(t.dataset.tab)),
     names=tabs.map(t=>(t.textContent||'').replace(/\s+/g,' ').trim()),
     sigH=tabs.map((t,i)=>t.dataset.tab+':'+names[i]).join('|');
   if(hotEl.dataset.sig!==sigH){
     hotEl.dataset.sig=sigH;
     hotEl.innerHTML=tabs.map((t,i)=>`<button type="button" class="hot" data-tab="${E(t.dataset.tab)}" data-g="pages" role="tab" aria-selected="false" tabindex="-1" aria-label="${E('Show '+names[i]+' on the canvas')}"><svg class="hk" aria-hidden="true" focusable="false"></svg></button>`).join('');
   }
   const on=tabOn(),near=look.z>1.001;
   let F=null;try{F=L?faceBox():null;}catch{}
   [...hotEl.children].forEach((b,i)=>{
     const r=realRect.call(tabs[i]),h=Math.max(r.height,22),x=r.left-2,y=r.top-(h-r.height)/2;
     b.hidden=near||r.width<6;
     b.setAttribute('aria-selected',String(tabs[i].dataset.tab===on));
     b.style.left=px(x);
     b.style.top=px(y);
     b.style.width=px(r.width+4);
     b.style.height=px(h);
     const k=b.firstElementChild;if(b.hidden||!k)return;
     try{
       const p=INK.place([3,0,r.width+1,h],F?[F[0]-x,F[1]-y,F[2]-x,F[3]-y]:null),wh=p.box.map(n=>Math.round(n*10)/10).join();
       if(k.dataset.wh!==wh){k.dataset.wh=wh;k.innerHTML=paths(INK.frame(p.box,INK.seedOf(names[i])));}
     }catch{}
   });
   zones();
  }

  // ---- the page's parts on the canvas, each a press that opens the set it belongs to (Bench.PARTS), laid over the
  //      part as it is drawn there. Nothing is written on the page: the presses and their marks are the studio's own.
  //      At rest nothing marks any part. The one part under the pointer (or the keys, or just pressed) is drawn round
  //      once by hand, in gold marker with a dark-gold pen line a little off it (Bench.INK), and its name hangs on the
  //      frame's line on a kraft tag; one frame and one tag. Measured when the pointer comes onto the canvas and whenever
  //      the page's tabs are; Biscuit, who walks about, twice a second while the pointer is there, and at every frame
  //      while he is the part marked. None while the canvas is close to a part.
  const PARTS=Bench.PARTS||[],INK=Bench.INK,zoneEl=$('.zones'),tagEl=$('.ztags'),mkEl=$('.mk'),OFF=5;   // (OFF: how far a part's press stands off the part, so it is clear of the letters' tails)
  let zs=[],
    zSig='',
    tabBoxes=[],
    nearOn=false,
    pointOn=null,
    keyOn=null,
    lastOn=null,
    petT=0,
    petF=0,
    pressT=0,
    pressZ=null,
    restT=0,
    rest=false,
    restZ=null,
    rolling=false,
    rollT=0,
    rollers=[],
    lastXY=null,
    setsOk=null,
    mkSig='';
  const paths=list=>list.map(([c,d])=>`<path class="${c}" d="${d}"/>`).join('');
  const area=q=>Math.max(0,q[2]-q[0])*Math.max(0,q[3]-q[1]);
  const meet=(a,b,m=0)=>Math.min(a[2],b[2]+m)-Math.max(a[0],b[0]-m)>.5&&Math.min(a[3],b[3]+m)-Math.max(a[1],b[1]-m)>.5;
  const cut=(a,b)=>[Math.max(a[0],b[0]),Math.max(a[1],b[1]),Math.min(a[2],b[2]),Math.min(a[3],b[3])];
  const boxQ=q=>[q.left,q.top,q.right,q.bottom],grow=(q,d)=>[q[0]-d,q[1]-d,q[2]+d,q[3]+d];
  const setBox=(el,q)=>{el.style.left=px(q[0]);el.style.top=px(q[1]);el.style.width=px(q[2]-q[0]);el.style.height=px(q[3]-q[1]);};
  const faceBox=()=>cut([L.px,L.py,L.px+L.pw,L.py+L.ph],[0,0,window.innerWidth,window.innerHeight]);
  const shown=el=>{try{return el.checkVisibility?el.checkVisibility({opacityProperty:true,visibilityProperty:true}):true;}catch{return true;}};
  // (where to look: the workspace's own shadow root, the page, and any other of the page's own top-level shadow roots)
  function partRoots(){
   const mine=rd()?.getRootNode?.(),out=mine&&mine!==document?[mine,document]:[document];
   for(const e of [...(document.body?.children||[]),...html.children])if(e!==front&&e!==back&&e.shadowRoot&&e.shadowRoot!==mine)out.push(e.shadowRoot);
   return out;
  }
  // a part as it is drawn on the canvas: cut to the canvas's face, to the page's own scroller for what is inside it, and
  // to its trim where it has one (Bench.PARTS: the dock's shelf, seen or not, and not the room above it)
  // (one reckoning for every part, Biscuit's too, each time he is looked for again)
  function clip(el,F,trim){
   let box=cut(boxQ(realRect.call(el)),F);
   const sc=scroller();if(sc&&el!==sc&&sc.contains(el))box=cut(box,boxQ(realRect.call(sc)));
   const t=trim?el.querySelector(trim):null,tq=t?realRect.call(t):null;if(tq&&tq.width>2&&tq.height>2)box=cut(box,boxQ(tq));
   return box;
  }
  const big=box=>box[2]-box[0]>=10&&box[3]-box[1]>=10;
  // (the first of its list that is there)
  function partOn(sel,roots,F,trim){
   for(const one of sel.split(','))for(const r of roots){
    let list=[];try{list=r.querySelectorAll(one);}catch{}
    for(const el of list){
     const q=realRect.call(el);if(!(q.width>4&&q.height>4)||!shown(el))continue;
     const box=clip(el,F,trim);if(big(box))return {el,box};
    }
   }
   return null;
  }
  // its first line of words, as drawn (the words of that line that are there, end to end), and what that line says; or null
  function firstLine(el,box){
   try{
    const walk=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);let line=null,said='';
    const whole=()=>line&&area(cut(line,box))>0?{q:cut(line,box),said:said.replace(/\s+/g,' ').trim()}:null;
    for(let n=walk.nextNode(),i=0;n&&i<400;n=walk.nextNode(),i++){
     if(!/\S/.test(n.nodeValue||''))continue;
     const range=document.createRange();range.selectNodeContents(n);
     // (the words' own box is as tall as the letters' face; a heading's line is as tall as the line it stands in)
     const p=n.parentElement?realRect.call(n.parentElement):null;let took=false;
     for(const r of range.getClientRects()){
      const q=p?
        {left:r.left,right:r.right,top:Math.max(r.top,p.top),bottom:Math.min(r.bottom,p.bottom),width:r.width,height:Math.min(r.bottom,p.bottom)-Math.max(r.top,p.top)}:
        r;
      if(!(q.width>2&&q.height>4))continue;
      if(line&&q.top>=line[3]-1)return whole();          // (the next line: the first is whole)
      if(!line)
        line=boxQ(q);
      else if(q.bottom>line[1]+1)line=[Math.min(line[0],q.left),Math.min(line[1],q.top),Math.max(line[2],q.right),Math.max(line[3],q.bottom)];else continue;
      if(!took){took=true;said+=' '+n.nodeValue;}
     }
    }
    return whole();
   }catch{return null;}
  }
  const word=s=>String(s||'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
  // where a part's tag stands: hung on its frame's line, half above it and half below, so the line passes behind it and
  // the two read as one thing; at the first of these places where it is clear of everything it must not cover: the top
  // line at its left, at its right; the right line, the left line (each from the top down); the bottom line at its left,
  // at its right. Then the same places with the tag slid out from the part to its edge, the lines still behind it (a
  // heading, a small part: hung half and half it would cover them). Only where none of those is clear: on the part's own
  // first line, at its left, where that line says the tag's own name (the tag stands for it). Each place is tried as the
  // tag stands there, turned, with 3 px to spare (a slid tag against its own part: none to spare, it stands at its edge).
  const SPOTS=['top left','top right','right line','left line','bottom left','bottom right','on its line','top line','bottom line'],SPARE=3;
  // the page's words as they are drawn on the canvas (each run of letters, as tall as its letters' faces: the run's box
  // less the room above the capitals and below the tails; cut to its element, the face and the page's scroller),
  // measured with the parts, so a tag can be kept off them
  let inks=[];
  function pageInk(F){
   const out=[],page=rd();if(!page)return out;
   try{
    const sc=scroller(),scB=sc?boxQ(realRect.call(sc)):null,walk=document.createTreeWalker(page,NodeFilter.SHOW_TEXT),range=document.createRange();
    for(let n=walk.nextNode(),i=0;n&&i<3000;n=walk.nextNode(),i++){
     if(!/\S/.test(n.nodeValue||''))continue;
     range.selectNodeContents(n);const inSc=!!scB&&sc.contains(n),p=n.parentElement?boxQ(realRect.call(n.parentElement)):null;
     for(const r of range.getClientRects()){
      if(!(r.width>2&&r.height>4))continue;
      let q=[r.left,r.top+r.height*.18,r.right,r.bottom-r.height*.12];if(p)q=cut(q,p);q=cut(q,F);if(inSc)q=cut(q,scB);
      if(area(q)>4)out.push(q);
     }
    }
    // (and the fields one types in: their words are not the page's own text)
    for(const el of page.querySelectorAll('input:not([type=hidden]):not([type=checkbox]):not([type=radio]),textarea,select')){
     const r=realRect.call(el);if(!(r.width>4&&r.height>4))continue;let q=cut(boxQ(r),F);if(scB&&sc.contains(el))q=cut(q,scB);if(area(q)>4)out.push(q);
    }
   }catch{}
   return out;
  }
  function tagFor(z,F){
   const w=z.w,h=z.h,[l,t,,b]=z.ring;
   const keep=o=>o.small?[o.box,...(o.line?[o.line]:[])]:o.line?[o.line]:[];
   // (what may not be let go: the canvas's face and the window, and the page's own tabs; then, let go one by one from the
   //  last only where nothing is clear: the part's own first line (and a small part itself), the others' likewise)
   const rules=[
    T=>{const q=INK.turned(T);return q[0]>=F[0]-.5&&q[1]>=F[1]-.5&&q[2]<=F[2]+.5&&q[3]<=F[3]+.5;},
    T=>{const q=INK.turned(T,SPARE);return !tabBoxes.some(o=>meet(q,o));},
    (T,out)=>{const q=INK.turned(T,out?0:SPARE);return !keep(z).some(o=>meet(q,o));},
    // (another part's first line that lies in this part is this part's own: the banner's first line is its title)
    T=>{const q=INK.turned(T,SPARE);return !zs.some(o=>o!==z&&!o.z.hidden&&keep(o).some(k=>!meet(k,z.box)&&meet(q,k)));}];
   const at=INK.hangs(z.ring,w,h);
   // (on its line: over the line, as near the frame's top as covers it; a small part is never covered)
   if(z.line&&!z.small&&z.said&&word(z.said)===word(z.row.name))at.push([6,l+4,Math.max(t,Math.min(z.line[1]+(z.line[3]-z.line[1])/2-h/2,b-h)),0]);
   // (of the places clear by the rules, the first that covers none of the page's words, else the one that covers fewest;
   //  on its line, its own line is not counted)
   const near=inks.filter(k=>meet(k,grow(z.ring,Math.max(w,h)+8)));
   const cover=(T,c)=>{
     if(!near.length)return 0;
     const q=INK.turned(T,1);
     let s=0;
     for(const k of near)if(!(c===6&&z.line&&meet(k,z.line)))s+=area(cut(q,k));
     return s>30?Math.round(s):0;
   };
   const put=([c,x,y,out],loose,s)=>{z.at=[x,y];z.spot=SPOTS[c]+(out?', slid out':'');z.loose=loose;z.cover=s;z.kept=[c,!!out];};
   // (Biscuit's tag, which goes with him, keeps its place on his frame as he walks while that place is clear of all)
   if(z.row.roams&&z.kept)
     for(const a of at)if(a[0]===z.kept[0]&&!!a[3]===z.kept[1]){const T=[a[1],a[2],a[1]+w,a[2]+h];if(rules.every(f=>f(T,a[3]))&&!cover(T,a[0])){put(a,0,0);return;}}
   for(let n=rules.length;n>=2;n--){
    let best=null,least=Infinity;
    for(const a of at){
     const [c,x,y,out]=a,T=[x,y,x+w,y+h];
     if(!rules.every((f,i)=>i>=n||(c===6&&i===2)||f(T,out)))continue;
     const s=cover(T,c);if(s<least){best=a;least=s;if(!s)break;}
    }
    if(best){put(best,rules.length-n,least);return;}
   }
   // (nowhere clear of the tabs, in the face: the tag is not shown, and the frame alone says what can be pressed)
   z.at=null;z.spot='none';z.loose=rules.length;
  }
  // (a part's press, and where its frame and the frame's line stand: round the part, on every side well inside the face)
  function size(z,F){z.out=cut(grow(z.box,OFF),F);setBox(z.z,z.out);const p=INK.place(z.box,F);z.fbox=p.box;z.ring=p.ring;}
  // (a part whose drawer cannot be opened, or whose set has nothing in it just now, is not offered)
  const offered=row=>{
    const i=DRAWERS.findIndex(d=>d.id===row.drawer),j=i<0?-1:DRAWERS[i].sets.findIndex(s=>s.name===row.set);
    return j>=0&&built(i)&&(!avail||avail[i])&&(!setsOk?.[i]||!!setsOk[i][j]);
  };
  function zones(){
   if(dead||leaving||!realRect||!zoneEl||!L||!entered)return;
   stage.classList.toggle('still',still());
   if(look.z>1.001||lookAim>1.001){for(const z of zs){z.z.hidden=true;z.tag.hidden=true;}pointOn=null;marks();return;}
   const F=faceBox(),roots=partRoots();
   const found=PARTS.map((row,i)=>{if(!offered(row))return null;const p=partOn(row.part,roots,F,row.trim);return p?{row,i,...p}:null;}).filter(Boolean);
   const sig=found.map(f=>f.i).join();
   if(sig!==zSig){
    zSig=sig;const had=root.activeElement?.closest?.('.zone')?.dataset.z;
    zoneEl.innerHTML=found.map(f=>`<button type="button" class="zone" data-z="${f.i}" tabindex="-1" aria-label="${E(f.row.name)}"></button>`).join('');
    tagEl.innerHTML=found.map(f=>`<span class="ztag" data-z="${f.i}"><svg class="tp" aria-hidden="true" focusable="false"></svg>${E(f.row.name)}</span>`).join('');
    pointOn=keyOn=lastOn=pressZ=restZ=null;
    if(had!==undefined)(zoneEl.querySelector(`[data-z="${had}"]`)||stage).focus({preventScroll:true});
    roving();
   }
   tabBoxes=[...(rd()?.querySelectorAll('.rd-workspace-tab')||[])].map(t=>realRect.call(t)).filter(q=>q.width>2&&q.height>2).map(q=>{
     const h=Math.max(q.height,22),y=q.top-(h-q.height)/2;
     return [q.left-2,y,q.right+2,y+h];
   });
   zs=found.map(f=>{const fl=firstLine(f.el,f.box);return {...f,z:zoneEl.querySelector(`[data-z="${f.i}"]`),tag:tagEl.querySelector(`[data-z="${f.i}"]`),line:fl?.q||null,said:fl?.said||''};});
   // (the smaller over the larger: a part inside another is pressed for itself)
   [...zs].sort((a,b)=>area(b.box)-area(a.box)).forEach((z,n)=>{z.z.style.zIndex=String(n+1);});
   for(const z of zs){z.z.hidden=false;z.tag.hidden=false;size(z,F);}
   for(const z of zs){
    z.w=z.tag.offsetWidth;z.h=z.tag.offsetHeight;z.small=area(z.box)<4*z.w*z.h;
    // (the tag's paper, drawn to its size: again only when that changes, as when the tag's letters come in)
    const wh=z.w+'x'+z.h,tp=z.tag.firstElementChild;if(tp&&tp.dataset.wh!==wh){tp.dataset.wh=wh;tp.innerHTML=paths(INK.tag(z.w,z.h,INK.seedOf(z.row.name)));}
   }
   inks=pageInk(F);
   for(const z of zs)placeTag(z,F);
   hit();marks();
  }
  function placeTag(z,F){
    z.cover=0;
    tagFor(z,F);
    z.tag.dataset.spot=z.spot+(z.loose?' (let go '+z.loose+')':'');
    z.tag.dataset.cover=String(z.cover||0);
    if(z.at){z.tag.hidden=false;z.tag.style.left=px(z.at[0]);z.tag.style.top=px(z.at[1]);}else z.tag.hidden=true;
  }
  // Biscuit, as he is now (his frame and his tag go with him; the other tags keep clear of him). Looked for again while
  // the pointer is on the canvas, or while he has the keys, when he has walked off the canvas and back.
  const petRow=PARTS.find(r=>r.roams),petKeyed=()=>!!keyOn&&!!PARTS[+keyOn.dataset.z]?.roams,petMarked=()=>!!lastOn&&!!PARTS[+lastOn.dataset.z]?.roams;
  function petMove(){
   if(dead||leaving||!L||rolling||look.z>1.001||lookAim>1.001||!(nearOn||petKeyed()))return;
   const F=faceBox(),z=zs.find(o=>o.row.roams);
   if(!z){if(petRow&&offered(petRow)&&partOn(petRow.part,partRoots(),F))zones();return;}
   if(!z.el.isConnected||!shown(z.el)){zones();return;}
   const box=clip(z.el,F);if(!big(box)){zones();return;}
   if(box.every((v,i)=>Math.abs(v-z.box[i])<.5))return;
   const was=z.box;z.box=box;size(z,F);
   // (his tag goes with him; another's tag is placed again only where he has come onto it, or left it)
   const by=o=>o.at&&[was,box].some(q=>meet([o.at[0],o.at[1],o.at[0]+o.w,o.at[1]+o.h],grow(q,SPARE+2)));
   for(const o of zs)if(o===z||by(o))placeTag(o,F);
   hit();marks();
  }
  // (twice a second while the pointer is on the canvas or he has the keys; and while he is the part marked, at every
  //  frame, so his frame keeps up with him as he walks)
  function petClock(){
   const want=!dead&&!leaving&&(nearOn||petKeyed());
   if(want&&!petT)petT=setInterval(petMove,500);else if(!want&&petT){clearInterval(petT);petT=0;}
   if(!want&&petF){cancelAnimationFrame(petF);petF=0;}
   if(want&&petMarked()&&!petF){
     const step=()=>{if(dead||leaving||!petMarked()||!(nearOn||petKeyed())){petF=0;return;}petMove();petF=requestAnimationFrame(step);};
     petF=requestAnimationFrame(step);
   }
  }
  // (the part under a pointer that has not moved: what is under it may have moved)
  function hit(){
   if(!nearOn||!lastXY){pointOn=null;return;}
   let el=null;try{el=root.elementFromPoint(lastXY[0],lastXY[1]);}catch{}
   const z=el?.closest?.('.zone');pointOn=z&&!z.hidden?z:null;
  }
  // which part is marked: the part just pressed, for its moment; else the keys' part before the pointer's; after a
  // press, none once the pointer has rested a moment, so the page is seen as it is. Its frame, and its tag; nothing else.
  function marks(){
   const on=rest?null:pressZ&&pressZ.isConnected&&!pressZ.hidden?pressZ:keyOn||pointOn;
   if(on!==lastOn){lastOn=on;for(const z of zs){const it=z.z===on;z.z.toggleAttribute('data-on',it);z.tag.toggleAttribute('data-on',it);}petClock();}
   drawFrame();
  }
  // the one frame, round the part marked (in clay while it is the part just pressed); drawn again only when that part or
  // its place changes. Gone with a fade where there is motion, at once where there is none.
  function drawFrame(){
   if(!mkEl)return;
   const z=lastOn,it=z&&z.isConnected&&!z.hidden?zs.find(o=>o.z===z):null;
   if(!it||!it.fbox){
    if(mkEl.hasAttribute('data-on')){mkEl.removeAttribute('data-on');mkEl.removeAttribute('data-press');}
    if(mkSig&&still()){mkEl.replaceChildren();mkSig='';}
    return;
   }
   const F=faceBox(),sig=[it.i,...it.fbox,...F].map(n=>Math.round(n*10)/10).join();
   if(sig!==mkSig){
    mkSig=sig;const w=Math.max(1,F[2]-F[0]),h=Math.max(1,F[3]-F[1]);
    // (the layer is the canvas's face)
    mkEl.style.left=px(F[0]);mkEl.style.top=px(F[1]);mkEl.style.width=px(w);mkEl.style.height=px(h);mkEl.setAttribute('viewBox',[F[0],F[1],w,h].map(n=>Math.round(n*10)/10).join(' '));
    mkEl.innerHTML=paths(INK.frame(it.fbox,INK.seedOf(it.row.name)));
   }
   mkEl.toggleAttribute('data-press',!!pressZ&&z===pressZ);mkEl.setAttribute('data-on','');
  }
  // (once faded, the frame is taken away)
  mkEl?.addEventListener('transitionend',()=>{if(!mkEl.hasAttribute('data-on')&&mkSig){mkEl.replaceChildren();mkSig='';}});
  // (while the page scrolls on the canvas no mark is shown; they are measured again once it stops)
  function rolled(){
   if(dead||leaving||!entered)return;
   if(!rolling){rolling=true;stage.classList.add('rolling');}
   clearTimeout(rollT);rollT=setTimeout(()=>{rolling=false;stage.classList.remove('rolling');zones();},160);
  }
  const onFace=(x,y)=>!!L&&entered&&!dead&&!leaving&&look.z<=1.001&&lookAim<=1.001&&x>=L.px&&x<=L.px+L.pw&&y>=L.py&&y<=L.py+L.ph;
  stage.addEventListener('pointermove',event=>{
   const x=event.clientX,y=event.clientY,now=onFace(x,y),moved=!lastXY||Math.abs(x-lastXY[0])>1||Math.abs(y-lastXY[1])>1;lastXY=[x,y];
   if(moved){clearTimeout(restT);rest=false;}
   if(now!==nearOn){nearOn=now;petClock();if(now)zones();}
   const z=now?event.target.closest?.('.zone'):null;pointOn=z&&!z.hidden?z:null;
   if(moved&&restZ){if(pointOn===restZ)resting();else restZ=null;}
   marks();
  },{passive:true});
  // (Biscuit walking under the pointer, or away from it)
  stage.addEventListener('pointerover',event=>{if(!nearOn)return;const z=event.target.closest?.('.zone');pointOn=z&&!z.hidden?z:null;marks();});
  stage.addEventListener('pointerout',event=>{if(!nearOn)return;const z=event.relatedTarget?.closest?.('.zone');pointOn=z&&!z.hidden?z:null;marks();});
  stage.addEventListener('pointerleave',()=>{nearOn=false;pointOn=null;lastXY=null;petClock();marks();});
  stage.addEventListener('focusin',event=>{
   const z=event.target.closest?.('.zone');let keyed=false;try{keyed=!!z&&z.matches(':focus-visible');}catch{}
   if(z)for(const o of zoneEl.children)o.toggleAttribute('data-last',o===z);
   if(keyed&&z!==keyOn){rest=false;restZ=null;clearTimeout(restT);zones();const again=zoneEl.querySelector(`[data-z="${z.dataset.z}"]`);keyOn=again&&!again.hidden?again:null;}
   else if(!keyed)keyOn=null;
   petClock();marks();
  });
  stage.addEventListener('focusout',event=>{if(keyOn&&event.target===keyOn){keyOn=null;petClock();marks();}});
  // a press on a part: its drawer and its set, as their own presses open them; the page stays as it is. From the keys,
  // the keys go on to that set's tab on the bench (or its drawer, where it has one set).
  // (after a press the frame rests once the pointer has been still for a moment on the part pressed, so the page is
  //  seen as it is; it is back at the next move, and rests again after the next still moment there)
  const resting=()=>{clearTimeout(restT);restT=setTimeout(()=>{rest=true;marks();},1200);};
  function openPart(z,keyed){
   const row=PARTS[+z.dataset.z],i=DRAWERS.findIndex(d=>d.id===row?.drawer),j=i<0?-1:DRAWERS[i].sets.findIndex(s=>s.name===row.set);if(j<0)return;
   if(pressZ&&pressZ!==z)pressZ.removeAttribute('data-press');
   // (the part pressed is the part marked for its moment, its tag with its frame, whatever the pointer is on)
   pressZ=z;z.setAttribute('data-press','');clearTimeout(pressT);rest=false;restZ=z;resting();marks();
   // (the clay's moment counts from the frame after the bench has been drawn, so it is seen for that long)
   requestAnimationFrame(()=>{
     if(dead||pressZ!==z)return;
     clearTimeout(pressT);
     pressT=setTimeout(()=>{z.removeAttribute('data-press');if(pressZ===z)pressZ=null;if(!dead)marks();},200);
   });
   setDrawer(i,true,true);if(di!==i)return;
   if(j!==si&&(!have||have[j]))setSet(j,true);
   say(DRAWERS[di].name+', '+DRAWERS[di].sets[si].name);
   if(keyed){const to=$('.tab[aria-selected="true"]')||drawerEls[di];to?.focus({preventScroll:true});roving();}
  }

  // ---- the close look: a press whose effect shows in one part of the page brings the canvas close to that part (the
  //      page drawn larger on the canvas, cut to the canvas's face), stays while the pointer is on the thing pressed,
  //      and steps back. A setting that changes the whole page (a scene, the spacing, where the courses are) is seen
  //      as it is: nothing moves. Nor does anything move where motion is not "Gentle".
  // NEAR: the pressed control's setting -> the part of the page it shows in (the first of the list that is there)
  let look={z:1,cx:0,cy:0},
    lookFrame=0,
    lookWait=0,
    lookBack=0,
    lookAim=1,
    lookStay=null,
    lookHome=-1,
    lookHoming=false;   // (lookAim: how close the look is going: the parts are not pressed on the way; lookHome: where the page stood before a look brought a part up, lookHoming: it is on its way back there)
  function setPage(){
   const body=document.body;if(!body||!L)return;
   const vw=window.innerWidth,vh=window.innerHeight,{px:x0,py:y0,pw,ph,sigma,cut}=L,st=body.style;
   if(look.z<=1.001){st.setProperty('transform',bodyT(x0,y0,sigma));st.setProperty('clip-path',cut>0?`inset(0 0 ${cut.toFixed(1)}px 0)`:'none');return;}
   // the part looked at goes toward the middle of the canvas's face, and no side of the face is left bare
   const s=sigma*look.z,tx=Math.min(x0,Math.max(x0+pw-s*vw,x0+pw/2-s*look.cx)),ty=Math.min(y0,Math.max(y0+ph-s*(vh-cut),y0+ph/2-s*look.cy));
   st.setProperty('transform',bodyT(tx,ty,s));
   st.setProperty('clip-path',`inset(${((y0-ty)/s).toFixed(2)}px ${(vw-(x0+pw-tx)/s).toFixed(2)}px ${(vh-(y0+ph-ty)/s).toFixed(2)}px ${((x0-tx)/s).toFixed(2)}px)`);
  }
  function lookTo(to,stay){
   cancelAnimationFrame(lookFrame);clearTimeout(lookBack);lookAim=to.z;if(to.z>1.001){lookStay=stay||null;hot();}else markSeen('');
   const from=look.z<=1.001?{z:1,cx:to.cx,cy:to.cy}:{...look},t0=performance.now(),ease=u=>u<.5?2*u*u:1-Math.pow(-2*u+2,2)/2;
   // (stepping back: a page that was brought up for the look goes back to where it stood, in the same move. Going
   //  close again on the way stops that; where it stood is kept for the next step back.)
   let sc=null,y0=0;lookHoming=false;
   if(to.z<=1.001&&lookHome>=0){try{sc=scroller();y0=sc?sc.scrollTop:0;}catch{sc=null;}if(sc)lookHoming=true;else lookHome=-1;}
   const step=now=>{
    if(dead||leaving)return;
    const u=Math.min(1,(now-t0)/380),e=ease(u);look={z:from.z+(to.z-from.z)*e,cx:from.cx+(to.cx-from.cx)*e,cy:from.cy+(to.cy-from.cy)*e};
    if(sc&&lookHoming){try{sc.scrollTop=y0+(lookHome-y0)*e;}catch{}if(u>=1){lookHome=-1;lookHoming=false;}}
    setPage();
    if(u<1)lookFrame=requestAnimationFrame(step);else if(to.z>1.001){hot();stepBackIn(1700);}else hot();
   };
   lookFrame=requestAnimationFrame(step);
  }
  // (the step back, not while the pointer is still on the thing just pressed: the next press is likely there too)
  const stepBack=()=>{
   if(dead||leaving)return;
   let on=false;try{on=!!lookStay?.isConnected&&lookStay.matches(':hover');}catch{}
   if(on)stepBackIn(400);else lookTo({z:1,cx:look.cx,cy:look.cy});
  };
  const stepBackIn=ms=>{clearTimeout(lookBack);lookBack=setTimeout(stepBack,ms);};
  // (a part that hides itself until the pointer is near, the bar: while the canvas looks at a part the page's host
  //  says which, data-rd-look, and the page's own styles keep that part out for as long. The host is not of the
  //  page's drawing, so the mark is no change of the part. It names two parts: the one the canvas is close to,
  //  seen, and the one the newest press asks about, asked, until that press is answered. A step back from an
  //  earlier look takes off the first only: the part a newer press waits for stays out.)
  let litT=0,litSeen='',litAsked='';
  const litSet=()=>{
    try{
      const host=document.getElementById('reserve-companion-host');
      if(!host)return;
      const v=[...new Set([litSeen,litAsked].filter(Boolean))].join(' ');
      if(v)host.setAttribute('data-rd-look',v);else host.removeAttribute('data-rd-look');
    }catch{}
  };
  const markAsk=key=>{clearTimeout(litT);litAsked=key||'';litSet();},markSeen=key=>{litSeen=key||'';litSet();};
  const markOf=part=>String(part?.els?.[0]?.classList?.[0]||'').replace(/[^\w-]/g,'');
  const lookOff=()=>{
    cancelAnimationFrame(lookFrame);
    clearTimeout(lookWait);
    clearTimeout(lookBack);
    look={z:1,cx:0,cy:0};
    lookAim=1;
    lookHome=-1;
    lookHoming=false;
    litSeen='';
    markAsk('');
  };
  // ---- what a press changed. A part of the page has pieces: what the page keys in it (a course's card in the bar,
  //      a row of the list), else its children; of several parts found, each is one. Each piece is known by how it
  //      is drawn (its marks, the page's styles for it and for all inside it, its size: not its place), so that a
  //      press is answered by going close to the pieces that came, went or are drawn otherwise, and by nothing at
  //      all where nothing of the part changed (a feature that waits for Canvas to reload).
  const hashOf=s=>{let h=5381;for(let i=0;i<s.length;i++)h=((h<<5)+h+s.charCodeAt(i))|0;return h;};
  const DRAWN=['display','visibility','opacity','color','backgroundColor','backgroundImage','borderTopColor','borderTopWidth','borderTopStyle','borderRadius','borderImageSource','boxShadow','clipPath','fontFamily','fontSize','fontWeight','fontStyle','letterSpacing','textTransform','textDecorationLine','fill','stroke','strokeWidth'];
  // (what a frame or a mark is often drawn with: the element's own two extra layers)
  const extra=el=>{
    let out='';
    for(const p of ['::before','::after']){
      try{
        const cs=getComputedStyle(el,p);
        if(cs.content&&cs.content!=='none')out+='/'+p+cs.display+cs.opacity+cs.backgroundImage+cs.backgroundColor+cs.borderImageSource+cs.borderTopColor;
      }catch{}
    }
    return out;
  };
  const wide=q=>!!q&&q[2]-q[0]>4&&q[3]-q[1]>4,boxEl=e=>{try{const q=e.getBoundingClientRect();return [q.left,q.top,q.right,q.bottom];}catch{return null;}};
  const union=list=>{
    list=list.filter(wide);
    return list.length?[Math.min(...list.map(q=>q[0])),Math.min(...list.map(q=>q[1])),Math.max(...list.map(q=>q[2])),Math.max(...list.map(q=>q[3]))]:null;
  };
  // (deep: with all inside it. A drawing moves by itself, and that is not a change: of a drawing only what is in it
  //  and its colours count, not the figures of its marks, nor the size of anything inside it)
  const art=n=>!!n.ownerSVGElement||n.localName==='svg',THROUGH='.rd-dock-row';
  function drawn(el,left,deep){
   let out='';
   for(const n of deep?[el,...el.querySelectorAll('*')]:[el]){
    if(left.n--<=0)break;
    try{const cs=getComputedStyle(n);out+='/'+(art(n)?n.localName+','+cs.display+','+cs.visibility+','+cs.fill+','+cs.stroke:DRAWN.map(k=>cs[k]).join(','));}catch{}
   }
   const q=boxEl(el)||[0,0,0,0];let marks='';try{marks=art(el)?'':(deep?el.outerHTML:el.cloneNode(false).outerHTML).replace(/<svg[\s\S]*?<\/svg>/g,'<svg/>');}catch{}
   return hashOf(marks+out+extra(el))+(el.ownerSVGElement?'':':'+Math.round(q[2]-q[0])+'x'+Math.round(q[3]-q[1]));
  }
  // where a part of the page is and how it is drawn now (the page's own measuring is as laid out while the studio is up)
  // (cap: of several found, only the first so many are the part: the first rows of a long list)
  function partAt(sel,cap){
   const roots=[document,...[...document.body.querySelectorAll('*')].filter(e=>e.shadowRoot).map(e=>e.shadowRoot)];
   for(const [i,one] of sel.split(',').entries()){
    const els=roots.flatMap(r=>[...r.querySelectorAll(one)]).filter(e=>wide(boxEl(e))).slice(0,cap>0?cap:Infinity);
    if(!els.length)continue;
    const top=els[0],left={n:2600},names=new Map();
    // (a keyed row that only holds the part's pieces is looked through, so each piece keeps its own place: the course
    //  bar's courses stand in such a row, which scrolls inside the shelf)
    let kids=els.length>1?els:[...top.querySelectorAll('[data-rd-key]')].filter(e=>{
      if(e.matches(THROUGH))return false;
      let up=e.parentElement?.closest('[data-rd-key]');
      while(up&&up!==top&&up.matches(THROUGH))up=up.parentElement?.closest('[data-rd-key]');
      return !up||up===top||!top.contains(up);
    });
    if(els.length===1&&kids.length<2)kids=[...top.children];
    const bits=kids.length<2?[]:kids.map(e=>{
     let key=e.dataset?.rdKey||'';
     if(!key){
       key=e.localName+'.'+String(e.className?.baseVal??e.className??'').trim().split(/\s+/)[0]+':'+(e.textContent||'').replace(/\s+/g,' ').trim().slice(0,28);
       const n=(names.get(key)||0)+1;
       names.set(key,n);
       key+='#'+n;
     }
     return {key,el:e,sig:drawn(e,left,true),box:boxEl(e)||[0,0,0,0]};
    });
    return {i,els,bits,box:union(els.map(boxEl)),own:els.map(e=>drawn(e,left,!bits.length)).join('|')};
   }
   return null;
  }
  // which pieces came, went, or are drawn otherwise
  function changedOf(was,now){
   if(!now)return {kind:was?'gone':'absent',bits:[]};
   if(!was)return {kind:'new',bits:[]};
   const a=new Map(was.bits.map(x=>[x.key,x])),b=new Map(now.bits.map(x=>[x.key,x]));
   const came=now.bits.filter(x=>!a.has(x.key)&&wide(x.box)),went=was.bits.filter(x=>!b.has(x.key)&&wide(x.box));
   if(came.length)return {kind:'came',bits:came};
   if(went.length)return {kind:'went',bits:went};
   const other=now.bits.filter(x=>a.has(x.key)&&a.get(x.key).sig!==x.sig&&(wide(x.box)||wide(a.get(x.key).box)));
   if(other.length)return {kind:other.length*2<=Math.max(2,now.bits.length)?'some':'all',bits:other};
   // (the same pieces, each drawn as it was, in another order: the ones that are not where they were)
   const order=was.bits.map(x=>x.key),moved=now.bits.filter((x,i)=>order[i]!==x.key&&wide(x.box));
   if(moved.length)return {kind:'moved',bits:moved};
   return {kind:was.own!==now.own?'own':'none',bits:[]};
  }
  // (a piece out of sight in its own strip, a bar or a list that scrolls by itself: the strip is moved to it)
  function intoStrip(el){
   const page=scroller();
   for(let p=el.parentElement;p&&p!==page&&p!==document.body;p=p.parentElement){
    let cs=null;try{cs=getComputedStyle(p);}catch{}if(!cs)continue;
    const sx=/auto|scroll/.test(cs.overflowX)&&p.scrollWidth>p.clientWidth+1,sy=/auto|scroll/.test(cs.overflowY)&&p.scrollHeight>p.clientHeight+1;
    if(!sx&&!sy)continue;
    const a=el.getBoundingClientRect(),v=p.getBoundingClientRect();
    if(sx&&(a.left<v.left+4||a.right>v.right-4))p.scrollLeft+=a.left+a.width/2-(v.left+v.width/2);
    if(sy&&(a.top<v.top+4||a.bottom>v.bottom-4))p.scrollTop+=a.top+a.height/2-(v.top+v.height/2);
   }
  }
  // (is the part, as it is now, in the page's own scroller: only such a part can be brought up)
  const scrolls=sel=>{
    try{const sc=scroller(),host=rd();return !!sc&&sel.split(',').some(one=>{const e=host?.querySelector(one);return !!e&&sc.contains(e);});}catch{return false;}
  };
  // before the press: which part this control shows in, and that part as it is
  function lookFor(control,at){
   // (what waits for Canvas to reload, a feature, has changed nothing yet: its page is shown, and nothing closer)
   if(!L||!at||at.on||!at.part||at.waits)return null;
   const el=control&&control.el!==undefined?control.el:control,d=el?.dataset||{};
   // (a control that is one course's own, its name, its colour, its tick: that course's piece of the part)
   const id=/^course-/.test(d.rdField||d.rdAction||'')&&/^\d+$/.test(d.id||'')?d.id:'';
   // (woke: the part was waiting below the window, one short thing most of which is under the window's edge, the
   //  bar hidden until the pointer is near: it is given the time to come up before it is measured. A long list
   //  that runs on below the window is not waiting.)
   const was=partAt(at.part,at.first),q=was?.els?.length===1?was.box:null,woke=!!q&&q[3]-q[1]<window.innerHeight/2&&(q[1]+q[3])/2>window.innerHeight;
   markAsk(markOf(was));
   return {
     sel:at.part,
     else:at.else||null,
     was,
     still:still(),
     inner:scrolls(at.part),
     mine:id?['dock-'+id,'course-'+id]:null,
     sure:!!at.sure,
     whole:!!at.whole,
     woke,
     first:at.first||0,
     next:at.next?{sel:at.next,was:partAt(at.next)}:null
   };
  }
  // after it: close to what of that part changed, the whole of it in view (first-run-layout.js: lookAt). What came is
  // looked at where it is; what went from among others, where it was; of many pieces that all changed, the first ones,
  // each whole; a part that has gone altogether leaves the page as it is;
  // a part as wide as the page is seen as it is, unless the control is that part's own (the bar's): then the first
  // of its pieces; and where nothing of the part changed, nothing moves.
  const NEAR=1.25;
  function closeLook(want,stay,moved){
   if(!want)return;
   clearTimeout(lookWait);
   // (close already, from the press before: it stays so until this one is answered)
   if(lookAim>1.001)stepBackIn(1700);
   const go=last=>{            // (once the page has drawn the change)
    if(dead||leaving||!L)return;
    // (a place later in the list than the one that was there: the part itself was taken away, so where it was)
    let now=(()=>{const n=partAt(want.sel,want.first);return n&&want.was&&n.i>want.was.i?null:n;})(),sel=want.sel,was=want.was;
    // (rest: nothing is gone close to, so the part is no longer kept out; one that had come up for it stays a moment)
    const note=why=>{
      try{front.dataset.look=sel.split(',')[0]+': '+why;}catch{}
    },rest=why=>{
      note(why);
      try{delete front.dataset.lookPart;}catch{}
      if(lookHome>=0&&lookAim<=1.001&&!lookHoming){lookStay=stay||null;stepBackIn(1700);}
      if(want.woke||want.still){clearTimeout(litT);litT=setTimeout(()=>markAsk(''),1500);}else markAsk('');
    };
    // (not there, and the page gives the reason: the bench says it, with motion on or off)
    let why='';if(!now&&!want.was&&want.else){try{if(rd()?.querySelector(want.else[0]))why=want.else[1];}catch{}}
    if(why!==tell){tell=why;later();}
    if(why){rest('said: '+why);return;}
    let aim=changedOf(was,now);
    // (next: the part is not on this page, or nothing of it changed: the next part named, if that one did)
    if((aim.kind==='none'||aim.kind==='absent')&&want.next){
      const n2=partAt(want.next.sel),a2=changedOf(want.next.was,n2);
      if(['some','all','own','moved','came','went'].includes(a2.kind)){now=n2;was=want.next.was;aim=a2;sel=want.next.sel;}
    }
    // (the page may not have drawn it yet, or be drawing all of it afresh: once more, a little later)
    if(!last&&['none','all','absent'].includes(aim.kind)){lookWait=setTimeout(()=>go(true),420);return;}
    if(aim.kind==='absent'){rest('the part is not on the page');return;}
    // (sure: the control is that part's own, so the part is shown as it is even where no change of it is found)
    const same=aim.kind==='none';
    if(same&&!(want.sure&&now)){rest('nothing of it changed');return;}
    // (all of it has gone: where it stood there is nothing to look at, so the page is seen as it is)
    if(aim.kind==='gone'){rest('gone: the page as it is');if(lookAim>1.001)lookTo({z:1,cx:look.cx,cy:look.cy});return;}
    const own=want.mine&&now?now.bits.find(x=>want.mine.includes(x.key)&&wide(x.box)):null;
    if(own&&aim.kind!=='came'&&aim.kind!=='went')aim={kind:'its own',bits:[own]};
    // (whole: the part itself is what changed, so all of it)
    if(want.whole&&now&&!same)aim={kind:'all of it',bits:[]};
    const vw=window.innerWidth,vh=window.innerHeight-L.cut;
    // what is looked at: pieces that are there (measured afresh, since bringing them into view moves them), or a place
    let live=null,fixed=null;
    if(aim.kind==='went'){fixed=union(aim.bits.map(x=>x.box));
     // (the rest has closed up: the place is kept inside the part as it is now)
     if(fixed&&now?.box){
       const w=fixed[2]-fixed[0],h=fixed[3]-fixed[1],x=Math.max(now.box[0],Math.min(now.box[2]-w,fixed[0])),y=Math.max(now.box[1],Math.min(now.box[3]-h,fixed[1]));
       fixed=[x,y,x+w,y+h];
     }}
    else if(aim.kind==='new'||aim.kind==='own'||aim.kind==='all of it'||same)live=now.els;
    else{
      live=aim.bits.filter(x=>wide(x.box)).map(x=>x.el);
      if(!live.length){live=null;fixed=union(aim.bits.map(x=>was?.bits.find(y=>y.key===x.key)?.box).filter(Boolean));}
    }
    const box=()=>live?union(live.map(boxEl)):fixed;
    // a piece out of sight in its own strip is brought into it, and a part further down the page is brought up (the
    // page's own scroller); with motion off that is all
    try{if(live)for(const e of live.slice(0,1))intoStrip(e);}catch{}
    try{const sc=scroller(),at0=box();if(sc&&at0&&(want.inner||scrolls(sel))){const view=sc.getBoundingClientRect(),foot=Math.min(view.bottom,vh);
     // (cut: all of it would fit, yet the window's head, its foot or the bar across the bottom cuts it: brought up
     //  whole. Or it is too long to fit and little of it shows: brought up by its head.)
     let low=foot;try{const q=boxEl(rd()?.querySelector('.rd-dock'));if(q&&q[1]>window.innerHeight/2&&q[1]<foot)low=q[1];}catch{}
     const tall=at0[3]-at0[1],room=low-view.top-60,shows=Math.min(at0[3],low)-Math.max(at0[1],view.top);
     // (for the close look only: with motion off nothing steps back, so the page is moved only for a part out of sight)
     const cut=!want.still&&(tall<=room?(at0[3]>low+1||at0[1]<view.top-1):(at0[1]>view.top+40&&shows<.6*room));
     if(at0[1]>foot-70||at0[3]<view.top+24||cut){
       const y0=sc.scrollTop;
       sc.scrollTop+=at0[1]-view.top-36;
       const dy=sc.scrollTop-y0;
       if(fixed)fixed=[fixed[0],fixed[1]-dy,fixed[2],fixed[3]-dy];
      // (where it stood is kept, the first time; with motion off the part brought up is all there is to see: it stays)
      if(dy&&!want.still){lookHoming=false;if(lookHome<0)lookHome=y0;}}}}catch{}
    const what=(same?'unchanged, its own part':aim.kind)+(aim.bits.length?' '+aim.bits.slice(0,3).map(x=>x.key).join(' '):'');
    if(want.still){rest('motion is off: no close look ('+what+')');return;}
    let to=Layout.lookAt(vw,vh,box()),seen=what;
    if(!to){rest('outside the canvas ('+what+') '+(box()||[]).map(Math.round).join());return;}
    // (pieces too far apart to be seen together, or all of a long row: the first of them, as many as are seen whole.
    //  A part that is the control's own and as wide as the page, the bar: its pieces are such a row.)
    const row=live&&live.length>1?live:live&&now&&(same||aim.kind==='all of it')?now.bits.filter(x=>wide(x.box)).map(x=>x.el):null;
    if(to.z<NEAR&&row&&row.length>1){
     if(row!==live)try{intoStrip(row[0]);}catch{}
     for(let k=row.length-1;k>=1;k--){const t=Layout.lookAt(vw,vh,union(row.slice(0,k).map(boxEl)));if(t&&t.z>=1.7){to=t;seen+=', the first '+k;break;}}
    }
    if(to.z<NEAR){rest('seen whole ('+what+')');return;}
    markSeen(markOf(now)||markOf(was));markAsk('');
    try{front.dataset.lookPart=String(sel.split(',')[now?.i??0]||'').trim();}catch{}
    note('close x'+to.z.toFixed(2)+' '+seen);lookTo({z:to.z,cx:to.cx,cy:to.cy},stay);
   };
   lookWait=setTimeout(()=>go(false),moved?540:want.woke?460:220);
  }

  // ---- the open drawer's things, for the panel as it is now
  // A row of many alike (the scenes) that is too long for the bench keeps the rest in a stack at its end; a press on
  // the stack brings the next ones out.
  function gather(){
   const node=o.node(),drawer=DRAWERS[di];
   let list=Bench.build(drawer,si,node,A,{pack,tell,onPack:i=>{if(dead||leaving||i===pack)return;pack=i;page=-1;sig='';later();}});
   const flow=list.filter(t=>t.flow);
   if(flow.length>1){
    const first=list.indexOf(flow[0]),
      others=list.filter(t=>!t.flow),
      free=Layout.deskFree(window.innerWidth,{sign:signIt.w,done:doneIt.w}),
      ow=others.reduce((a,t)=>a+t.w+12,0),
      fw=flow[0].w+12;
    if(flow.length>Math.floor((free-ow+12)/fw)){
     const per=Math.max(3,Math.floor((free-ow-112)/fw)),pages=Math.ceil(flow.length/per);
     if(page<0){const at=flow.findIndex(t=>Bench.pressed(t.parts[0].find()));page=at<0?0:Math.floor(at/per);}
     page=((page%pages)+pages)%pages;
     // (the last lot is as full as the others: it starts further back)
     const from0=Math.max(0,Math.min(page*per,flow.length-per)),
       shown=flow.slice(from0,from0+per),
       rest=flow.length-shown.length,
       name=rest+' more',
       st=Kit.stack(331+page,name,rest);
     list=[
       ...list.slice(0,first),
       ...shown,
       {id:'stack:'+page,kind:'stack',label:name,w:st.w,vb:st.vb,svg:st.svg,parts:[{label:name,role:'button',whole:true,stack:true}]},
       ...list.slice(first+flow.length)
     ];
    }else page=0;
   }
   return list;
  }
  const signature=list=>di+'/'+si+'/'+list.map(t=>t.id+'['+t.parts.map(p=>p.label).join(',')+']'+(t.look||'')).join('|');
  function drawThings(){
   let html='',flowOpen=false;
   things.forEach((t,i)=>{
    const p0=t.parts[0],isFlow=!!t.flow;
    if(isFlow&&!flowOpen){html+='<div class="flow" role="radiogroup" aria-label="Scene">';flowOpen=true;}
    if(!isFlow&&flowOpen){html+='</div>';flowOpen=false;}
    if(p0?.whole)html+=`<button type="button" class="it thing ${t.kind}" data-t="${i}" data-p="0" data-g="${isFlow||t.kind==='stack'?'flow':'t'+i}" role="${p0.role||'button'}"${p0.role==='radio'?' aria-checked="false"':''} aria-label="${E(p0.label)}" tabindex="-1">${svg(t.vb,t.svg)}</button>`;
    else html+=`<div class="it thing ${t.kind}" data-t="${i}" role="${t.group||'group'}" aria-label="${E(t.label)}">${svg(t.vb,t.svg)}<div class="parts" style="rotate:${t.rot||0}deg">${t.parts.map((p,j)=>p.field?`<div class="part fld">${svg([0,0,R(p.w),R(p.h)],p.svg)}<input class="in" type="text"${p.type==='time'?' inputmode="numeric"':''} data-t="${i}" data-p="${j}" data-g="t${i}" maxlength="${+p.max||100}" aria-label="${E(p.label)}" tabindex="-1" spellcheck="false" autocomplete="off" autocapitalize="off"></div>`:`<button type="button" class="part" data-t="${i}" data-p="${j}" data-g="t${i}" role="${p.role}" aria-checked="false" aria-label="${E(p.label)}" tabindex="-1">${svg([0,0,R(p.w),R(p.h)],p.svg)}</button>`).join('')}</div></div>`;
   });
   if(flowOpen)html+='</div>';
   thingsEl.innerHTML=html;inked();
  }
  // (came: the tabs that were not there a moment ago in this same drawer; they rise into their place)
  function drawTabs(came){
   const sets=DRAWERS[di].sets,shown=sets.map((s,j)=>j).filter(j=>!have||have[j]);
   tabsEl.setAttribute('aria-label',DRAWERS[di].name);
   tabsEl.innerHTML=shown.length>1?shown.map(j=>{
     const t=Kit.tab(sets[j].name,j);
     return `<button type="button" class="tab${came?.[j]?' came':''}" role="tab" aria-selected="${j===si}" tabindex="-1" data-i="${j}" data-w="${t.w}" aria-label="${E(sets[j].name)}">${svg(t.vb,t.svg)}</button>`;
   }).join(''):'';
   drawerEls.forEach((el,i)=>{el.setAttribute('aria-selected',String(i===di));el.disabled=!!avail&&!avail[i];});inked();
  }

  // ---- where everything stands, for the window as it is now
  const put=(el,it,[x,y],k,cell)=>{
    const art=el.firstElementChild;
    el.style.left=px((x-cell/2)*k);
    el.style.top=px(y+it.vb[1]*k);
    el.style.width=px(cell*k);
    el.style.height=px(it.vb[3]*k);
    art.style.left=px((it.vb[0]+cell/2)*k);
    art.style.width=px(it.vb[2]*k);
  };
  const artAt=(art,vb,x,y,k)=>{art.style.left=px(x+vb[0]*k);art.style.top=px(y+vb[1]*k);art.style.width=px(vb[2]*k);art.style.height=px(vb[3]*k);};
  function place(){
   if(dead||leaving)return;
   const vw=window.innerWidth,vh=window.innerHeight,body=document.body;
   L=Layout.desk(A,vw,vh,{widths:things.map(t=>t.w),sign:signIt.w,done:doneIt.w,tall:136,late:things.filter(t=>t.late).length});
   const {k,kb,yb,at,s,f,tx,ty,sigma,cut}=L;
   camBack.style.transform=camFront.style.transform=camT(tx,ty,s);
   const form=Layout.shape(A,f);for(const el of faces)el.style.transform=form.face;for(const el of ledges)el.style.transform=form.ledge;
   bench.style.left='0px';bench.style.width=px(vw);bench.style.top=px(yb-14*kb);bench.style.height=px((A.H-A.bt+14)*kb);
   sign.hidden=!at.sign;if(at.sign)put(sign,signIt,at.sign,k,signIt.w);
   put(doneEl,doneIt,at.done,k,doneIt.w);
   thingsEl.style.setProperty('--k',String(k));
   $$('.thing').forEach(el=>{
    const i=+el.dataset.t,t=things[i];if(!t||!at.things[i])return;put(el,t,at.things[i],k,t.w);
    const parts=el.querySelector('.parts');if(!parts)return;
    parts.style.left=px(t.w/2*k);parts.style.top=px(-t.vb[1]*k);parts.style.translate=`0 ${px(-8*k)}`;
    [...parts.children].forEach((b,j)=>{const p=t.parts[j];b.style.left=px(p.x*k);b.style.top=px(p.y*k);b.style.width=px(p.w*k);b.style.height=px(p.h*k);});
   });
   // the drawers' fronts: each a press as large as its board; the open one a little lower and nearer
   L.drawers.forEach((d,i)=>{
    const el=drawerEls[i],on=i===di;el.style.left=px(d.x);el.style.top=px(d.y);el.style.width=px(d.w);el.style.height=px(Math.max(24,Math.min(d.h+16*kb,vh-d.y)));
    const [out,sl]=el.children;artAt(out.firstElementChild,outIt.vb,0,0,kb);artAt(sl.firstElementChild,slips[i].vb,d.w/2,(on?19:6)*kb,kb);
    if(on){gapEl.style.left=px(d.x);gapEl.style.top=px(d.y);artAt(gapEl.firstElementChild,outIt.vb,0,0,kb);}
   });
   // the open drawer's tabs: standing up out of it, as wide together as the drawer at most; four whose names are short
   // enough still stand in one row; more, or longer, stand in two rows, the later ones behind and higher, their names
   // clear of the row in front
   const tabs=$$('.tab'),d=L.drawers[di];
   if(tabs.length){
    const n=tabs.length,between=6,wide=row=>row.reduce((a,el)=>a+ +el.dataset.w,0)+between*(row.length-1);
    const one=n<=3||(n===4&&(d.w-8)/wide(tabs)>=.8*Math.max(kb,.9));
    const front=one?tabs:tabs.slice(0,Math.ceil(n/2)),behind=one?[]:tabs.slice(Math.ceil(n/2)),even=behind.length===front.length;
    const kt=Math.min(Math.max(kb,.9),...[front,behind].filter(row=>row.length).map(row=>(d.w-8)/wide(row)));
    const lay=(row,lift,shift,z)=>{
      let x=d.mid-wide(row)*kt/2+shift;
      for(const el of row){
        const j=+el.dataset.i,t=Kit.tab(DRAWERS[di].sets[j].name,j),w=+el.dataset.w*kt,h=34*kt;
        el.style.left=px(x);
        el.style.top=px(d.y+13*kb-h-lift);
        el.style.width=px(w);
        el.style.height=px(h+2);
        el.style.zIndex=z;
        artAt(el.firstElementChild,t.vb,w/2,h,kt);
        x+=w+between*kt;
      }
    };
    lay(behind,31*kt,even?9*kt:0,0);lay(front,0,even?-9*kt:0,1);
   }
   if(body){
    const st=body.style;st.setProperty('transform-origin','0 0');
    st.setProperty('height',vh+'px','important');st.setProperty('overflow','hidden','important');st.setProperty('will-change','transform');
    setPage();
    if(!body.inert)body.inert=true;
   }
   hot();
  }
  const replace=()=>{
    cancelAnimationFrame(frame);
    frame=requestAnimationFrame(()=>{if(dead||leaving)return;if(o.fits&&!o.fits()){o.fall?.();return;}sig='';sync();});
  };

  // ---- the bench follows the panel: what is there, what is chosen, what cannot be had
  const watcher=new MutationObserver(records=>{if(records.some(r=>r.type==='childList'))dirty=true;later();});
  const later=()=>{cancelAnimationFrame(syncFrame);syncFrame=requestAnimationFrame(sync);};
  // (the control the keys were on as it was pressed: where they go when it leaves with its press, studio-bench.js landing)
  let kept=null;const onBench=()=>$$('.things button,.things input.in'),nameOf=el=>el?.getAttribute?.('aria-label')||'',told=()=>onBench().map(el=>({name:nameOf(el),off:el.disabled}));
  const keep=(el,pressed)=>{
    const list=told();
    kept={name:nameOf(el),at:onBench().indexOf(el),undos:list.map(x=>x.name).filter(name=>/^Undo\b/.test(name)),on:'',pressed,until:Date.now()+4000};
  };
  function land(){
   const j=Bench.landing(kept,told());if(j===-2)return;const el=onBench()[j]||doneEl;kept.on=nameOf(el);if(root.activeElement!==el)el.focus({preventScroll:true});
  }
  function sync(next){
   if(next&&typeof next==='object')o=next;   // (a frame calls this with its time: only a real set of options replaces them)
   if(dead||leaving)return;
   const node=o.node();
   // (never a studio without the panel behind it)
   if(!node){o.fall?.();return;}
   if(node!==seen){watcher.disconnect();seen=node;watcher.observe(node,{subtree:true,childList:true,attributes:true,attributeFilter:['aria-pressed','disabled','hidden','aria-selected','src']});}
   // which drawers and which of the open drawer's sets have anything to show, for the panel as it is now: a drawer
   // whose kind of setting is switched off cannot be opened, and a set with nothing in it has no tab
   if(dirty||!avail){
    dirty=false;setsOk=DRAWERS.map((d,i)=>built(i)?Bench.sets(d,node,A):null);avail=setsOk.map(s=>!s||s.some(Boolean));
    if(built(di)&&!avail[di]){const next=avail.findIndex((a,i)=>a&&built(i));if(next>=0){di=next;si=0;page=-1;sig='';}}
    const before=JSON.stringify(have),was=haveDi===di?have:null;have=Bench.sets(DRAWERS[di],node,A);haveDi=di;
    if(!have[si]){const j=have.findIndex(Boolean);if(j>=0){si=j;page=-1;sig='';}}
    if(JSON.stringify(have)!==before||!sig){drawTabs(was?have.map((h,j)=>!!h&&!was[j]):null);retab=true;}else drawerEls.forEach((el,i)=>el.disabled=!avail[i]);
   }
   const list=gather(),now=signature(list),fresh=now!==sig;
   things=list;
   // (tabs drawn afresh are stood in their places even where the things on the bench are the ones that were there:
   //  a set that comes or goes with a setting, the bar's own, changes the tabs and nothing else)
   if(retab&&!fresh)place();
   retab=false;
   if(fresh){
    const act=root.activeElement,
      had=act?.closest?.('.things')?act.dataset.g||'':'',
      typed=act?.matches?.('input.in')?{value:act.value,a:act.selectionStart,b:act.selectionEnd,label:act.getAttribute('aria-label')}:null;
    if(had&&!typed&&(!kept||Date.now()>=kept.until||nameOf(act)!==kept.on&&nameOf(act)!==kept.name))keep(act);
    sig=now;drawThings();place();if(entered&&!still())arrive();
    if(typed){
      const to=$$('.things input.in').find(x=>x.getAttribute('aria-label')===typed.label&&x.dataset.g===had)||$$('.things input.in').find(x=>x.getAttribute('aria-label')===typed.label);
      if(to){to.value=typed.value;to.dataset.kept='1';to.focus({preventScroll:true});try{to.setSelectionRange(typed.a,typed.b);}catch{}}
      else doneEl.focus({preventScroll:true});
    }
    // (what the settings have just said is read out once)
    const said=list.filter(t=>t.kind==='note');for(const t of said)if(!notes.has(t.id))say(t.label);notes=new Set(said.map(t=>t.id));
   }
   for(const el of $$('.things [data-p]')){
    const p=things[+el.dataset.t]?.parts[+el.dataset.p];if(!p||p.stack)continue;
    const c=p.find?.();if(el.hasAttribute('aria-checked'))el.setAttribute('aria-checked',String(Bench.pressed(c)));el.disabled=Bench.gone(c);
    if(p.field&&(root.activeElement!==el||!el.dataset.kept)){const v=shownOf(p,c?.value);if(el.value!==v)el.value=v;el.dataset.kept='1';}
   }
   if(kept){
     const at=root.activeElement;
     if(!at&&Date.now()<kept.until)land();else if(at&&nameOf(at)!==kept.on&&nameOf(at)!==kept.name)kept=null;else if(!kept.pressed||Date.now()>=kept.until)kept=null;
   }
   roving();
  }
  function arrive(){
    $$('.thing').forEach((el,i)=>
      el.animate?.([{transform:'translateY(-20px)',opacity:0},{opacity:1,offset:.5},{transform:'translateY(0)',opacity:1}],{duration:260,delay:i*22,easing:'cubic-bezier(.2,1.25,.4,1)',fill:'backwards'}));
  }
  const built=i=>DRAWERS[i].sets.some(s=>s.things.length);
  // (stay: opened from a part of the page on the canvas, which stays the page it is)
  function setDrawer(i,quiet,stay){
   if(i===di&&sig)return;
   // (a drawer whose things are not on the bench yet opens the panel as it was, at its page)
   if(!built(i)){o.fall?.(DRAWERS[i].tabs[0]);return;}
   if(avail&&!avail[i])return;
   di=i;
   si=0;
   page=-1;
   pack=-1;
   tell='';
   sig='';
   dirty=true;
   have=null;
   sync();
   if(Bench.settle(DRAWERS[di].sets[si],o.node()))sync();
   if(!stay)goTo(DRAWERS[di].sets[si]?.at);
   if(!quiet)say(DRAWERS[i].name);
  }
  function setSet(j,stay){
    if(j===si)return;
    si=j;
    page=-1;
    pack=-1;
    tell='';
    sig='';
    for(const el of $$('.tab'))el.setAttribute('aria-selected',String(+el.dataset.i===j));
    sync();
    if(Bench.settle(DRAWERS[di].sets[j],o.node()))sync();
    if(!stay)goTo(DRAWERS[di].sets[j]?.at);
    say(DRAWERS[di].sets[j].name);
  }

  // ---- what is written in a strip: given to the panel's own box as if it had been typed there, and the canvas
  //      shows where it changed (a course's name: that course's card)
  // a time as a clock says it (10:30 PM) and as the settings keep it (22:30)
  const timeShown=v=>{const m=/^(\d{1,2}):(\d{2})/.exec(String(v??''));if(!m)return String(v??'');const h=+m[1];return ((h+11)%12+1)+':'+m[2]+' '+(h<12?'AM':'PM');};
  const timeKept=t=>{
    const m=/^\s*(\d{1,2})(?:[:.]?(\d{2}))?\s*(?:([ap])\.?\s*m?\.?)?\s*$/i.exec(String(t??''));
    if(!m)return null;
    let h=+m[1];
    const min=+(m[2]||0);
    if(m[3]){if(h<1||h>12)return null;h=h%12+(/p/i.test(m[3])?12:0);}
    return h>23||min>59?null:String(h).padStart(2,'0')+':'+String(min).padStart(2,'0');
  };
  const shownOf=(p,v)=>p?.type==='time'?timeShown(v):String(v??'');
  function write(el){
   if(dead||leaving)return;
   const thing=things[+el.dataset.t],p=thing?.parts[+el.dataset.p];let control=p?.find?.();if(!p?.field||Bench.gone(control))return;
   let v=el.value;
   // (a time is written loosely, 9:15p, 2130, 21:30, and kept as the settings keep it; anything else: what was there stays)
   if(p.type==='time'){const kept=timeKept(v);if(!kept){el.value=shownOf(p,control.value);return;}v=kept;el.value=timeShown(kept);}
   // (a colour is written as #RRGGBB; anything else: what was there stays)
   if(p.hex){const m=/^\s*#?([0-9a-f]{6})\s*$/i.exec(v);if(!m){el.value=String(control.value??'');return;}v='#'+m[1].toLowerCase();el.value=v;}
   if(String(control.value??'')===v)return;
   say(p.label+' '+v);
   const at=Bench.place(control,thing,DRAWERS[di].sets[si]);let moved=goTo(at);
   if(moved){sync();const now=things[+el.dataset.t]?.parts[+el.dataset.p]?.find?.();if(now&&!Bench.gone(now))control=now;}
   const want=lookFor(control,at);if(!want)tell='';
   try{control.value=v;Bench.fire(control);}catch(error){try{console.warn('What was written on the bench did not reach its box.',error);}catch{}}
   closeLook(want,el.closest('.thing'),moved);
   later();setTimeout(later,140);setTimeout(later,520);
  }
  stage.addEventListener('change',event=>{const el=event.target;if(el?.matches?.('input.in'))write(el);});

  // ---- presses
  stage.addEventListener('click',event=>{
   const el=event.target.closest?.('button');
   // (a press on the canvas that meets no part: nothing is marked; the parts are measured again)
   if(!el&&!dead&&!leaving&&lookAim>1.001&&L&&event.clientX>=L.px&&event.clientX<=L.px+L.pw&&event.clientY>=L.py&&event.clientY<=L.py+L.ph){
     lookTo({z:1,cx:look.cx,cy:look.cy});
     return;
   }
   if(!el&&!dead&&!leaving&&onFace(event.clientX,event.clientY)){zones();return;}
   if(!el||dead||leaving||el.disabled)return;
   if(el===doneEl){o.close?.();return;}
   if(el.classList.contains('drawer')){setDrawer(+el.dataset.i);return;}
   if(el.classList.contains('tab')){setSet(+el.dataset.i);return;}
   if(el.classList.contains('zone')){openPart(el,event.detail===0);return;}
   // (another page on the canvas: its parts, measured as on the way in; none marked)
   if(el.classList.contains('hot')){goTo({tab:el.dataset.tab});hot();say(el.getAttribute('aria-label')||'');return;}
   const p=things[+el.dataset.t]?.parts[+el.dataset.p];if(!p)return;
   if(p.stack){page++;sig='';sync();$('.stack')?.focus({preventScroll:true});return;}
   // (what has no place on the bench yet: the settings as a list, at this drawer's page)
   if(p.bridge){o.fall?.(DRAWERS[di].tabs[0]);return;}
   let control=p.find?.();const thing=things[+el.dataset.t];if(Bench.gone(control))return;
   if(root.activeElement===el)keep(el,true);else kept=null;
   say(p.label);
   // (where its change shows: that page first, then the press, then the part of the page)
   const at=control.el===null?null:Bench.place(control,thing,DRAWERS[di].sets[si]);let moved=goTo(at);
   // (the page may have drawn the panel afresh when it changed: the press goes to the control as it is now)
   if(moved){
     sync();
     const again=things[+el.dataset.t]?.parts[+el.dataset.p],now=again&&again.label===p.label?again.find?.():null;
     if(now&&!Bench.gone(now))control=now;
   }
   const want=lookFor(control,at);if(!want)tell='';   // (nothing of the page to look at: nothing to say about it)
   try{control.click();}catch(error){try{console.warn('A press on the bench did not reach its control.',error);}catch{}}
   // (a course chosen in Artwork: that course, once the choice is made)
   if(at?.course&&goTo({course:true}))moved=true;
   closeLook(want,el.closest('.thing'),moved);
   // (its answer comes in the list: the list is shown)
   if(thing.falls){o.fall?.(thing.falls);return;}
   // (what it opens is on the page: the visit ends, if the press has not ended it already)
   if(thing.leaves){from=null;setTimeout(()=>{if(!dead&&!leaving)o.close?.(true);},90);}
   later();setTimeout(later,140);setTimeout(later,520);
  });

  // ---- keys: Tab goes from group to group (the drawers, the open drawer's tabs, each thing, Done) and stays in the
  //      studio; arrows move inside a group; Escape closes
  function groups(){
   const by=new Map();for(const el of $$('.things [data-g]')){const g=el.dataset.g;if(!by.has(g))by.set(g,[]);by.get(g).push(el);}
   return [$$('.hot').filter(b=>!b.hidden),$$('.zone').filter(b=>!b.hidden),drawerEls,$$('.tab').sort((a,b)=>a.dataset.i-b.dataset.i),...by.values(),[doneEl]].filter(g=>g.length);
  }
  function roving(){
   const at=root.activeElement;
   // (a group's stop: the one with the keys, else the one chosen, else the last that had the keys, else the first)
   for(const g of groups()){
     const can=g.filter(el=>!el.disabled),
       stop=g.includes(at)?at:can.find(el=>el.getAttribute('aria-checked')==='true'||el.getAttribute('aria-selected')==='true')||can.find(el=>el.hasAttribute('data-last'))||can[0];
     g.forEach(el=>el.tabIndex=el===stop?0:-1);
   }
  }
  function keys(event){
   if(dead||leaving||event.isComposing)return;
   const strip=root.activeElement?.matches?.('input.in')?root.activeElement:null;
   if(strip&&event.key==='Escape'){
     event.preventDefault();
     event.stopPropagation();
     const p=things[+strip.dataset.t]?.parts[+strip.dataset.p];
     strip.value=shownOf(p,p?.find?.()?.value);
     stage.focus({preventScroll:true});
     return;
   }
   if(strip&&event.key==='Enter'){event.preventDefault();event.stopPropagation();write(strip);try{strip.select();}catch{}return;}
   // (a close look is stepped back from first; then the studio closes)
   if(event.key==='Escape'&&lookAim>1.001){event.preventDefault();event.stopPropagation();lookTo({z:1,cx:look.cx,cy:look.cy});return;}
   if(event.key==='Escape'){event.preventDefault();event.stopPropagation();o.close?.();return;}
   // (the page behind is not to be used while the studio is up: its own single-key shortcuts do not hear these)
   if(!event.ctrlKey&&!event.metaKey&&!event.altKey)event.stopPropagation();
   const at=root.activeElement,all=groups();
   if(event.key==='Tab'){
    const stops=all.map(g=>g.find(el=>el.tabIndex===0&&!el.disabled)||g.find(el=>!el.disabled)).filter(Boolean),
      i=stops.indexOf(at),
      next=stops[(i+(event.shiftKey?-1:1)+stops.length)%stops.length]||stops[0];
    event.preventDefault();event.stopPropagation();next?.focus({preventScroll:true});return;
   }
   const step={ArrowRight:1,ArrowDown:1,ArrowLeft:-1,ArrowUp:-1}[event.key];if(!step||!at||strip)return;
   const g=all.find(g=>g.includes(at))?.filter(el=>!el.disabled);if(!g||g.length<2)return;
   event.preventDefault();
   const next=g[(g.indexOf(at)+step+g.length)%g.length];for(const el of g)el.tabIndex=el===next?0:-1;next.focus({preventScroll:true});
  }

  // ---- in, and out again
  function restore(){
   const body=document.body;
   if(body){
     for(const a of body.getAnimations?.()||[])if(mine.has(a))a.cancel();
     for(const p of ['transform-origin','transform','height','overflow','clip-path','will-change'])body.style.removeProperty(p);
     body.inert=false;
     if(!body.getAttribute('style'))body.removeAttribute('style');
   }
   html.classList.remove('ch-studio');lens(false);
  }
  const mine=new Set();
  const run=(el,frames,timing)=>{const a=el.animate?.(frames,timing);if(a)mine.add(a);return a;};
  // (an animation that has ended and still holds the page, its fill 'forwards', is stronger than the place this studio
  //  gives the page: the page stood full size behind the easel. Whatever left it there, it is over: it is let go)
  const HOLDS=['transform','translate','scale','rotate','clipPath','height','overflow'];
  function letGo(){
   for(const a of document.body?.getAnimations?.()||[])try{
    if(!mine.has(a)&&a.playState==='finished'&&a.effect?.getKeyframes?.().some(k=>HOLDS.some(p=>p in k)))a.cancel();
   }catch{}
  }
  function end(){
   if(dead)return;dead=true;if(live===api)live=null;
   cancelAnimationFrame(frame);
   cancelAnimationFrame(syncFrame);
   lookOff();
   watcher.disconnect();
   homeward();
   clearInterval(petT);
   petT=0;
   cancelAnimationFrame(petF);
   petF=0;
   clearTimeout(pressT);
   clearTimeout(restT);
   clearTimeout(rollT);
   window.removeEventListener('resize',replace);document.removeEventListener('keydown',keys,true);
   for(const r of rollers)r.removeEventListener('scroll',rolled,true);
   restore();back.remove();front.remove();sheet.remove();
   // (Split: Home's width rules are put back to the side's room before anything reads the page, so the page is
   //  styled and laid out once at the side's width, not first with the canvas's rules and again with the side's
   //  (content.js fitWidth, on chd-desk-room; the side's room is known again once html.ch-studio is off, no layout read))
   try{const d=globalThis.ReserveMultitaskDesk,t=d?.active===true?d.tabRoom?.():null;if(t&&t.width>0)window.dispatchEvent(new CustomEvent('chd-desk-room',{detail:{...t}}));}catch{}
   try{if(scrollY>0)window.scrollTo(0,scrollY);}catch{}
   remeasure();
   // (Split only, noted by first-run.js; with no part noted, or the part gone by the close, the scroll alone. The
   //  rows get back the heights they had at the side's width when Settings was claimed, sizes(): none off screen keeps
   //  the canvas's height, and only the rows that stood in view are drawn, for two frames. Where the page is not the one
   //  noted, every row is drawn for two frames, as before. The place is put back after each layout of those
   //  frames, before it is painted (a ResizeObserver on Home and its rows); Home keeps the browser's scroll anchoring off,
   //  refresh.css. With nothing moved it does nothing.)
   if(held){const h=held;held=null;try{
    const r=rd(),rows=[...(r?.querySelectorAll('.rd-assignment')||[])],put=()=>{
      try{
        const n=!h.n?null:h.n.isConnected?h.n:rd()?.querySelector(`[data-rd-key="${CSS.escape(h.key)}"]`),
          up=n?.parentElement,
          d=up?n.getBoundingClientRect().top-up.getBoundingClientRect().top-h.rel:0,
          box=h.box?.isConnected?h.box:h.box?FR()?.boxOf?.(up?n:rd()?.querySelector('.rd-workspace > *'))||null:null,
          to=h.base+d;
        if(h.box&&!box)return;
     if(box){if(scrollY>0&&Math.abs(window.scrollY-scrollY)>=1)window.scrollTo(0,scrollY);if(Math.abs(box.scrollTop-to)>=1)box.scrollTop=to;}
     else if(Math.abs(window.scrollY-to)>=1)window.scrollTo(0,to);}catch{}};
    let k=null;try{k=sizes(r,h);}catch{k=null;}
    let drawn=k?.draw||null,sure=!k;
    const every=()=>{drawn=rows;for(const n of rows)n.style.setProperty('content-visibility','visible');};
    const look=()=>{if(sure)return;const v=k.check();if(v===null)return;sure=true;if(!v)every();};
    if(!drawn)every();
    const step=()=>{try{look();}catch{}put();};
    const ro=r&&typeof ResizeObserver==='function'?new ResizeObserver(step):null;if(ro)for(const n of [r,...rows])ro.observe(n);
    // (the first step comes with the frame's own layout, the ResizeObserver's first call: a step now would lay the page
    //  out at the canvas's width once more for nothing; every row to be drawn, as before, is put back at once)
    if(!k)step();
    // (the width never came back by the second frame: the noted heights are let go, the rows keep their own)
    requestAnimationFrame(()=>requestAnimationFrame(()=>{
      if(!sure){sure=true;k.off();}
      for(const n of drawn)n.style.removeProperty('content-visibility');
      put();
      setTimeout(()=>ro?.disconnect(),250);
    }));
   }catch{}}
   try{o.gone?.();if(closing)o.back?.();}catch{}
  }
  const benchParts=()=>[bench,gapEl,tabsEl,$('.fronts'),sign,doneEl,...$$('.thing')];
  function walk(inward){
   const body=document.body,{tx,ty,s,sigma,cut,vh,yb,k}=L,f=1/sigma,far=camT((tx-L.px)*f,(ty-L.py)*f,s*f),near=camT(tx,ty,s),drop=vh-yb+150*k;
   const timing={duration:inward?560:620,easing:inward?'cubic-bezier(.3,0,.2,1)':'cubic-bezier(.6,0,.25,1)',fill:inward?'backwards':'forwards'};
   const fade=inward?
     [{transform:far,opacity:0},{opacity:0,offset:.36},{transform:near,opacity:1}]:
     [{transform:near,opacity:1},{opacity:0,offset:.62},{transform:far,opacity:0}];
   run(camBack,fade,timing);run(camFront,fade,timing);
   const turn=inward?[{transform:bodyT(0,0,1)},{transform:bodyT(L.px,L.py,sigma)}]:[{transform:bodyT(L.px,L.py,sigma)},{transform:bodyT(0,0,1)}];
   const a=run(body,turn,timing);
   if(cut>0){const c=['inset(0px 0px 0px 0px)',`inset(0px 0px ${cut.toFixed(1)}px 0px)`];run(body,(inward?c:c.reverse()).map(clipPath=>({clipPath})),timing);}
   const down={transform:`translateY(${drop.toFixed(0)}px)`},up={transform:'translateY(0)'};
   for(const el of benchParts())
     run(el,inward?[down,up]:[up,down],inward?{duration:420,delay:150,easing:'cubic-bezier(.2,.9,.3,1)',fill:'backwards'}:{duration:340,easing:'cubic-bezier(.5,0,.9,.4)',fill:'forwards'});
   return a;
  }
  let closing=false;
  function leave(){
   if(dead||leaving)return;closing=true;homeward();
   nearOn=rest=false;pointOn=keyOn=null;clearInterval(petT);petT=0;cancelAnimationFrame(petF);petF=0;clearTimeout(restT);marks();
   const body=document.body;
   if(!L||!body||still()||!body.animate){end();return;}
   lookOff();setPage();
   leaving=true;cancelAnimationFrame(frame);cancelAnimationFrame(syncFrame);watcher.disconnect();
   // (nothing on the bench can be pressed once it starts down; the page stays out of reach until it is back in its place,
   //  so a press that misses the moving page lands on nothing)
   front.style.pointerEvents='none';
   const a=walk(false);if(a)a.finished.then(end,end);else end();
  }
  const api={sync,leave,end,get leaving(){return leaving;},
   // (the tests read where things stand and what is on the bench through these; the page itself uses none of them)
   measure:()=>L,goTo,get state(){return {drawer:DRAWERS[di].id,set:si,page,pack,tab:tabOn(),things:things.map(t=>t.id),sets:have,drawers:avail,leaving,dead,
    parts:zs.filter(z=>!z.z.hidden).map(z=>
      ({name:z.row.name,box:z.out.map(Math.round),tag:z.at&&[z.at[0],z.at[1],z.at[0]+z.w,z.at[1]+z.h].map(Math.round),spot:z.spot,loose:z.loose}))};},
    setDrawer,
    setSet
  };
  try{
   live=api;
   const body=document.body;
   // which drawer: the one that holds the panel's page it was opened at
   const want=DRAWERS.findIndex(d=>d.tabs.includes(o.tab));di=want>=0&&built(want)?want:0;
   try{scrollY=window.scrollY||0;}catch{}
   try{held=o.place||(globalThis.ReserveMultitaskDesk?.active===true?FR()?.note?.(rd()):null)||null;}catch{held=null;}
   try{from={tab:tabOn(),course:courseOn(),top:scroller()?.scrollTop??-1};}catch{}
   (document.head||html).append(sheet);html.append(back,front);html.classList.add('ch-studio');
   letGo();lens(true);sync();
   if(dead)return null;
   stage.classList.toggle('still',still());
   window.addEventListener('resize',replace);document.addEventListener('keydown',keys,true);
   // (the page's scrolling, in its own shadow root and in the document: a scroll is not heard outside its own tree)
   {const pr=rd()?.getRootNode?.();rollers=pr&&pr!==document?[pr,document]:[document];for(const r of rollers)r.addEventListener('scroll',rolled,{capture:true,passive:true});}
   // (once the page stands still on the canvas: its parts are measured; none is marked until the pointer or the keys are on one)
   const inside=()=>{entered=true;zones();try{document.fonts?.load?.('600 18px Literata').then(()=>{if(!dead&&!leaving)zones();},()=>{});}catch{}};
   if(L&&body&&!still()&&body.animate){const a=walk(true);(a?a.finished:Promise.resolve()).then(inside,inside);}else inside();
   stage.focus({preventScroll:true});
  }catch(error){try{console.warn('The studio could not be drawn.',error);}catch{}try{end();}catch{}try{restore();}catch{}live=null;return null;}
  return api;
 }
 W.ReserveStudioDesk={open,get live(){return live;}};
})();
