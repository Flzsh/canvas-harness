/*! @preserve Canvas Harness original creator: Flzsh. Project: org.flzsh.canvas-harness. Third-party components retain their respective attribution. */
if(typeof module==='object'&&module.exports&&!globalThis.ReserveSite)require('./site.js');
// Adapted from Gary Wu's pull request #47 to Canvas Harness.
(function(root,factory){
  'use strict';
  const api=factory(root);
  root.ReserveDashboard=api;
  if(typeof module==='object'&&module.exports)module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(root){
  'use strict';
  // Speed: reading el.tabIndex makes Chrome bring the page's style up to date first (focusability depends on
  // style), so comparing a tab's tabIndex inside a render cost a whole style pass each time (8-11 ms on a large Home).
  // The tabindex attribute says the same without that. It is never read even when there is none yet: a render takes
  // the attribute off (the markup has none), so that read came every render and cost a style pass each time (measured
  // at 2x CPU: 22-53 ms of a tab click). Writing the attribute only queues a small restyle.
  const setTabIndex=(el,value)=>{
    if(!el)return;
    const want=String(value);
    if(el.getAttribute?.('tabindex')===want)return;
    if(typeof el.setAttribute==='function')el.setAttribute('tabindex',want);else el.tabIndex=value;
  };

  const CANVAS_ORIGIN=(globalThis.ReserveSite.origin());
  const DAY=86400000;
  const SVG_NS='http://www.w3.org/2000/svg';
  // Clay is the default (2.15). Light clay #A9522F carries text at 4.6:1 or better on every
  const COURSE_COLORS=['#286452','#315f8f','#76549a','#a05252','#9a6a24','#34737a','#6c7443','#8a5573'];
  // surface and white text on it at 5.3:1; dark clay #E08A6A reads at 5:1 or better.
  const ACCENTS={clay:'#A9522F',forest:'#367964',indigo:'#5f5ccc',rose:'#9e4c6c',ocean:'#2f7185',amber:'#956821'};
  const DARK_ACCENTS={clay:'#E08A6A',forest:'#9bd1b4',indigo:'#bec8ff',rose:'#efb0c0',ocean:'#a3d4e5',amber:'#e8c68b'};
  // Pointer actions whose render may animate: each takes a read-only snapshot first.
  const MOTION_STYLES=['gentle','still','off'];
  const MOTION_ACTIONS=new Set(['course','workspace','open-materials','open-hub','course-section','overview-view','overview-all','grades','reader-tab','preview','glance','view','day','check-off','undo-check-off']);
  const Model=root.ReserveDashboardModel||(typeof module==='object'&&module.exports?require('./dashboard-model.js'):null);
  const View=root.ReserveDashboardView||(typeof module==='object'&&module.exports?require('./dashboard-view.js'):null);
  const Work=root.ReserveWorkModel||(typeof module==='object'&&module.exports?require('./work-model.js'):null);
  const Arrange=root.ReserveWorkspaceArrange||(typeof module==='object'&&module.exports?require('./workspace-arrange.js'):null);
  const StudyUI=root.CanvasHarnessStudyUI||(typeof module==='object'&&module.exports?require('./study-ui.js'):null);
  const Band=root.CanvasHarnessStudyBand||(typeof module==='object'&&module.exports?require('./study-band.js'):null);

  const enabled=id=>!globalThis.ReserveFeatures||globalThis.ReserveFeatures.enabled(id);
  const workspaceEnabled=name=>View.workspaceEnabled(name);
  const resolveWorkspace=name=>workspaceEnabled(name)?name:'work';

  const stringValue=value=>value==null?'':String(value);
  function pinHomeCommand(data,command){
    const keys=command?.type==='restore-context'?
      ['context']:
      ['add','move','shift','dock','swap','size','reset-module'].includes(command?.type)?[command.key,...(command.type==='swap'?[command.target]:[])]:command?.type==='mode'?Arrange.PANELS:[];
    if(!keys.length)return;
    const pins=new Set(Array.isArray(data.toolbox?.agentPins)?data.toolbox.agentPins:[]);
    for(const key of keys)if(Arrange.isKey(key))pins.add(key);
    data.toolbox={...data.toolbox,agentPins:[...pins]};
  }
  const dateMs=value=>{if(value==null||value==='')return null;const ms=typeof value==='number'?value:Date.parse(value);return Number.isFinite(ms)?ms:null;};
  // dayKey answers by zone and instant (see dayKey in create)
  const DAY_KEYS=new Map();
  // Reconcile owned UI in place: focus, selection, scrolling and CSS transitions
  // belong to the existing nodes. Teacher HTML is an opaque, sanitized fragment.
  // Inside a preserved heading only the search field and the at-a-glance chips follow the state.
  function patchLive(heading,next){
    const search='label.rd-work-search',chips='[data-rd-key="glance"]',body=heading.querySelector(':scope>.rd-course-heading');
    for(const selector of [search,chips]){
      const now=heading.querySelector(selector),wanted=next.querySelector(selector);
      if(now&&wanted)patchUI(now,wanted);
      else if(now)now.remove();
      else if(wanted){
        if(selector===search)heading.append(wanted);
        else{const line=body?.querySelector(':scope>p');if(line)line.append(wanted);else body?.append(wanted);}
      }
    }
  }
  // A press keeps its button. Many controls lift under the pointer or shrink while held, so a press near an edge could be
  // let go just outside the button it began on: the browser then gives the click to what lies around both, and nothing
  // happened. When a press begins on a control and is let go inside the place that control had when it began, the click is
  // the control's. A press let go anywhere else, a drag, a press with a modifier key and a keyboard press are as before.
  const PRESSABLE='button,a[href],summary,[role="button"],[role="tab"],[role="switch"],[role="menuitem"]';
  function pressGuard(scope){
    let held=null;
    // (the hand's own time, not the page's: on a slow computer a press of a tenth of a second can take seconds to arrive)
    const when=event=>Number(event.timeStamp)>0?Number(event.timeStamp):Date.now();
    const plain=event=>event.button===0&&!event.ctrlKey&&!event.metaKey&&!event.shiftKey&&!event.altKey;
    return {
      down(event){
        held=null;if(!plain(event))return;
        const at=event.composedPath?.()[0]||event.target,el=at?.closest?.(PRESSABLE);
        if(!el||!scope.contains?.(el)||el.disabled||el.getAttribute?.('aria-disabled')==='true')return;
        held={el,box:el.getBoundingClientRect?.(),t:when(event)};
      },
      click(event){
        const h=held;held=null;if(!h||!h.box||!event.detail||!plain(event)||event.defaultPrevented||when(event)-h.t>2000)return false;
        const at=event.composedPath?.()[0]||event.target;
        if(!h.el.isConnected||h.el===at||h.el.contains?.(at)||!at?.contains?.(h.el))return false;
        const x=event.clientX,y=event.clientY,b=h.box;if(!(x>=b.left-1&&x<=b.right+1&&y>=b.top-1&&y<=b.bottom+1))return false;
        event.stopImmediatePropagation?.();event.preventDefault?.();h.el.click?.();return true;
      }
    };
  }
  // Same rule as storage.js same(): plain objects and arrays by value, anything else by its JSON; no JSON copies of
  // large notes or artwork.
  // What normalizeData (below) reads of the account's record: the settings, the student's marks and their own tasks.
  // A new input there needs its name here, or a save that changes it would show the old list.
  // (kept as text: the record may be edited in place before it is saved, and then old and new are the same object)
  const WORK_PARTS=['settings','tasks','customTasks'];
  const workKey=record=>{try{return JSON.stringify(WORK_PARTS.map(part=>record?.[part]??null));}catch{return '';}};
  function sameData(a,b){
    if(a===b)return true;
    if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false;
    if(Array.isArray(a)&&a.length!==b.length)return false;
    const kind=Object.prototype.toString.call(a);
    if(kind!==Object.prototype.toString.call(b))return false;
    if(kind!=='[object Object]'&&kind!=='[object Array]')return JSON.stringify(a)===JSON.stringify(b);
    const keys=Object.keys(a);return keys.length===Object.keys(b).length&&keys.every(key=>Object.hasOwn(b,key)&&sameData(a[key],b[key]));
  }
  // The AI engine rewrites the Prepare status on every visit (ai-prepare.js notify), often changing only its revision
  // counter. Nothing the dashboard draws reads that status, so a change confined to the counter needs no render
  // (perf interaction-2). Progress, state, phase or step changes differ here and go to prepareStatusOnly below; any
  // other change renders.
  function prepareRevisionOnly(before,after){
    const x=before?.toolbox?.agent?.prepareStatus,y=after?.toolbox?.agent?.prepareStatus;
    if(!x||!y||typeof x!=='object'||typeof y!=='object'||x.revision===y.revision)return false;
    const mask=d=>({...d,toolbox:{...d.toolbox,agent:{...d.toolbox.agent,prepareStatus:{...d.toolbox.agent.prepareStatus,revision:0}}}});
    return sameData(mask(before),mask(after));
  }
  // A running Prepare or Help question saves its progress, state, phase and step in the account record at every step
  // (ai-prepare.js notify). Only the AI panel's status line shows it (agent-client.js state(), refreshed by
  // toolbox.update()); the Help band follows the run through 'ch-ai-run'. So a change confined to that status refreshes
  // the toolbox instead of redrawing the whole dashboard (perf leaks-2). Keys may come back in any order.
  function prepareStatusOnly(before,after){
    const a=before?.toolbox?.agent,b=after?.toolbox?.agent;
    if(!a||!b||typeof a!=='object'||typeof b!=='object'||sameData(a.prepareStatus,b.prepareStatus))return false;
    const sameBut=(x,y,skip)=>{
      const keys=Object.keys(x).filter(key=>key!==skip);
      return keys.length===Object.keys(y).filter(key=>key!==skip).length&&keys.every(key=>Object.hasOwn(y,key)&&sameData(x[key],y[key]));
    };
    return sameBut(before,after,'toolbox')&&sameBut(before.toolbox,after.toolbox,'agent')&&sameBut(a,b,'prepareStatus');
  }
  // What createCourseDock writes on the dock and its card (their place and the fit): a render keeps it, as it keeps a panel's
  // place. --rd-dock-n (the count) is the view's own.
  const DOCK_PLACE=['--rd-dock-center','--rd-dock-available','--rd-dock-shift','--rd-dock-cw','--rd-dock-tt','--rd-dock-vis'];
  function patchUI(current,next){
    const nextValue=next.value;
    const key=node=>node.nodeType===1?(node.getAttribute('data-rd-key')||node.id||(node.getAttribute('data-rd-section')?'section:'+node.getAttribute('data-rd-section'):'')):'';
    const compatible=(a,b)=>a&&a.nodeType===b.nodeType&&a.nodeName===b.nodeName&&key(a)===key(b);
    if(current.nodeType!==1){if(current.nodeValue!==next.nodeValue)current.nodeValue=next.nodeValue;return;}
    // A drawing that already is the wanted one (same attributes, same children in order) would be walked to change
    // nothing: rail frames, minis and icons are most of a render's nodes (perf interaction-4). Any difference, including
    // one other code wrote on it, still takes the full patch below.
    if(current.localName==='svg'&&current.namespaceURI===SVG_NS&&current.isEqualNode?.(next))return;
    if(current.hasAttribute('data-help-band')&&next.hasAttribute('data-help-band'))return;
    // Only hydrated media owns its children; editor wrappers share the frame id attribute.
    // The placeholder retains the connected heading and its running art film.
    const framedMedia=current.hasAttribute('data-ch-frame')&&next.hasAttribute('data-ch-frame')&&current.dataset.chFrameId&&current.dataset.chFrameId===next.dataset.chFrameId;
    if(next.hasAttribute('data-rd-preserve-heading')&&current.classList.contains('rd-workspace-heading')){patchLive(current,next);return;}
    // Placement belongs to the layout controller; retain it on keyed nodes so unchanged renders need no layout pass.
    const desk=current.classList.contains('rd-desk')&&next.classList.contains('rd-desk'),panel=current.getAttribute('data-arrange-key');
    if(desk||panel&&panel===next.getAttribute('data-arrange-key')){
      for(const name of desk?['--rd-layout-columns','--rd-layout-rows']:['--rd-panel-column','--rd-panel-row','--rd-panel-grow']){
        const value=current.style?.getPropertyValue?.(name);
        if(value)next.style.setProperty(name,value);
      }
      if(desk&&current.hasAttribute('data-rows'))next.setAttribute('data-rows',current.getAttribute('data-rows'));
    }
    // A selection surface keeps the geometry motion.js wrote on it, so a render that leaves the selection in place
    // needs no new snap.
    // A drawing's part that motion.js moves through its custom properties (a living loop, a frame ornament's loop on the
    // film clock) keeps them the same way: the inline --rd-tf/--rd-op and the transform/opacity that read them. A render
    // that dropped them left the loop running on nothing, so the part stood still until something drew it again, and
    // whether it moved depended on when the last render happened.
    if(current.style?.length&&current.style.cssText.includes('--rd-')){
      if(current.classList.contains('rd-dock')||current.classList.contains('rd-dock-menu'))
        for(const name of Array.from(current.style))if(DOCK_PLACE.includes(name))next.style.setProperty(name,current.style.getPropertyValue(name));
      for(const name of Array.from(current.style))
        if((name.startsWith('--rd-sel-')||name.startsWith('--rd-echo-')||name==='--rd-tf'||name==='--rd-op')&&!next.style.getPropertyValue(name))
          next.style.setProperty(name,current.style.getPropertyValue(name));
      for(const [name,value] of [['transform','var(--rd-tf)'],['opacity','var(--rd-op)']])
        if(current.style.getPropertyValue(name)===value&&!next.style.getPropertyValue(name))next.style.setProperty(name,value);
    }
    // A part that already is the wanted one, attributes and every child (the toolbar, the dock, a row that did not change),
    // is left as it is: walking it changed nothing and was about half of a tab click's patch. Not where a
    // field lives: a typed value is not an attribute, so a field the render empties (a quick-add after it is sent) would
    // look the same and keep its text.
    if(current.firstElementChild&&current.localName!=='select'&&current.localName!=='textarea'&&current.isEqualNode?.(next)&&!current.querySelector?.('input,textarea,select'))return;
    for(const attr of Array.from(current.attributes)){
      if(attr.name==='data-motion'||current.tagName==='DETAILS'&&attr.name==='open')continue;
      if(['src','poster'].includes(attr.name)&&current.dataset?.chMedia&&current.dataset.chMedia===next.dataset?.chMedia)continue;
      if(!next.hasAttribute(attr.name))current.removeAttribute(attr.name);
    }
    for(const attr of Array.from(next.attributes)){
      if(current.tagName==='DETAILS'&&attr.name==='open')continue;
      if(current.getAttribute(attr.name)!==attr.value)current.setAttribute(attr.name,attr.value);
    }
    // Feature controls own their connected subtree across dashboard refreshes and tab changes.
    if(framedMedia)return;
    // A feature's own drawn place (data-rd-own) keeps the subtree it hung there; only its attributes follow the render.
    if(current.hasAttribute('data-rd-own')&&current.getAttribute('data-rd-own')===next.getAttribute('data-rd-own'))return;
    if(current.getAttribute('data-rd-key')==='features-pane'||current.hasAttribute('data-agent-viewer')&&current.getAttribute('data-agent-viewer')===next.getAttribute('data-agent-viewer'))return;
    if(current.tagName==='INPUT'){if(current.value!==next.value)current.value=next.value;current.checked=next.checked;return;}
    if(current.tagName==='TEXTAREA'){if(current.value!==next.value)current.value=next.value;return;}
    if(current.classList.contains('rd-rich-text')){if(current.innerHTML!==next.innerHTML)current.innerHTML=next.innerHTML;return;}
    const keyed=new Map(Array.from(current.childNodes).filter(key).map(node=>[key(node),node]));
    // A keyed part the render no longer has ("spent") used to stay in front until the end, and every keyed part after it was
    // taken out and put back before it: a new greeting replayed the fades of all of Home. Which nodes are kept and which
    // are drawn anew is as it was (past a spent part, a part without a key is always drawn anew); what will not be used
    // again leaves first, so the parts that stay are not moved.
    // (the list of what is wanted is made only when a part is out of its place: most renders never need it)
    let wanted=null;
    const unused=node=>{
      if(!key(node))return true;
      wanted=wanted||new Set(Array.from(next.childNodes).map(key).filter(Boolean));
      return !wanted.has(key(node));
    };
    let cursor=current.firstChild,spent=false;
    for(const desired of Array.from(next.childNodes)){
      if(!spent&&cursor&&key(cursor)&&key(cursor)!==key(desired)&&unused(cursor))spent=true;
      const existing=key(desired)?keyed.get(key(desired)):spent?null:cursor;
      if(compatible(existing,desired)){
        while(spent&&cursor&&cursor!==existing&&unused(cursor)){const rest=cursor.nextSibling;cursor.remove();cursor=rest;}
        if(existing!==cursor)current.insertBefore(existing,cursor);
        patchUI(existing,desired);cursor=existing.nextSibling;
      }else{current.insertBefore(desired,cursor);}
    }
    while(cursor){const rest=cursor.nextSibling;cursor.remove();cursor=rest;}
    if(current.tagName==='SELECT'&&current.value!==nextValue)current.value=nextValue;
  }

  // Home beside the PDF reader (pdf-host.js places it, pdf-model.js placeLayout). With the reader on the right, on the
  // left or as a window, Home's modules stand as cards in ONE column in the room it leaves. The column is held to the
  // window and never scrolls itself: the open cards share its height and each scrolls inside, with a drawn scroll edge
  // that is there while there is more, its visible part ending on a row; the cards that do not fit fold to their
  // headings (workspace-arrange.js railHeights). A press on a folded heading opens it (the card opened longest ago
  // folds); a press on an open one folds it; "Fill" gives one card the whole column and "Share" gives it back. Which
  // cards are open is kept for this tab. With the reader along the bottom, Home keeps its own grid in the band above it.
  // Closing the reader puts everything back as it was, scroll included. Home's renders patch the modules' own
  // attributes, so everything the column needs lives on .rd, in one sheet of its own and in one layer beside it.
  // (one step stronger than the arranged grid's own rules, customize.css: 0,6,0 on a module)
  const RAIL_ON='.rd[data-pdf-rail=column][data-pdf-rail][data-workspace=work]';
  const RAIL_BODY='.rd-widget-body,.rd-assignment-list,.rd-course-deck,.rd-reader-content,.ch-band-panel';
  const RAIL_INK={light:{ink:'#2B2A27',kraft:'#E4C79F',track:'#C9C5BA',paper:'#FFFDF8',clay:'#A9522F'},dark:{ink:'#D2C8B2',kraft:'#7A5C3E',track:'#5D5A50',paper:'#2C2E29',clay:'#D38B64'}};
  function createPdfRail(container,{env=root,Arrange=root.ReserveWorkspaceArrange,getSettings=()=>({}),onChange=()=>{}}={}){
    const doc=container.ownerDocument||env.document,win=doc?.defaultView||env,shadow=container.getRootNode?.()||container.parentNode;
    // (a window's own methods are called on it: taken off it they throw in a Firefox content script)
    const raf=fn=>win.requestAnimationFrame?win.requestAnimationFrame(fn):setTimeout(fn),
      caf=id=>win.cancelAnimationFrame?win.cancelAnimationFrame(id):clearTimeout(id);
    const KEY='reserve:pdf-cards',TRAY=34;
    // a card in the tray: a small folded sheet, kraft wash offset, ink line
    const TUCK_ART='<svg viewBox="0 0 16 16" aria-hidden="true"><path class="wash" d="M3.2 3.1C5.6 3 8 3.2 10.3 3.1L12.8 5.6C12.7 8 12.9 10.4 12.8 12.8C9.6 12.9 6.4 12.7 3.2 12.8C3.3 9.6 3.1 6.3 3.2 3.1Z" transform="translate(1.1 1.3)"/><path d="M3 2.8C5.6 2.7 8 2.9 10.4 2.8L13 5.4C12.9 7.9 13.1 10.4 13 13C9.7 13.1 6.3 12.9 3 13C3.1 9.6 2.9 6.2 3 2.8Z" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/><path d="M10.4 2.9V5.5H12.9" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linejoin="round"/></svg>';
    let column=null,
      settle=0,
      mode='',
      dead=false,
      frame=0,
      saved=null,
      sheet=null,
      layer=null,
      cards=new Map(),
      plan=null,
      watcher=null,
      lastSheet='',
      edges=new Map(),
      checking=false,
      passes=0,
      trayWant=0,
      trayTries=0,
      trims=new Map(),
      trimTries=0,
      tick=0,
      later=0,
      scroller=null,
      drawn='',
      held=null,
      restore=null,
      rooms=null,
      sight=null,
      seen=true;
    // the room's edges for Home's own fixed layers (responsive-layout.css)
    const roomVars=info=>{
      const vw=win.innerWidth||0,vh=win.innerHeight||0,[l,,r,b]=info.room;
      return '.rd[data-pdf-rail]{--rd-room-l:'+
        Math.round(l)+
        'px;--rd-room-r:'+
        Math.max(0,Math.round(vw-r))+
        'px;--rd-room-b:'+
        Math.max(0,Math.round(vh-b))+
        'px;--rd-room-w:'+
        Math.max(0,Math.round(r-l))+
        'px;--rd-room-h:'+
        Math.round(b)+
        'px}';
    };
    let memo={};try{memo=JSON.parse(env.sessionStorage?.getItem(KEY)||'null')||{};}catch{}
    const clean=list=>Array.isArray(list)?list.filter(k=>typeof k==='string'&&k.length<40).slice(0,24):[];
    let press={open:clean(memo.open),shut:clean(memo.shut),full:typeof memo.full==='string'?memo.full:''};
    const keep=()=>{try{env.sessionStorage?.setItem(KEY,JSON.stringify(press));}catch{}};
    const reader=()=>{
      const p=doc?.getElementById?.('reserve-pdf-host');if(!p||p.hidden||p.classList.contains('is-full'))return null;
      const room=String(p.dataset.room||'').split(',').map(Number);
      return room.length===4&&room.every(Number.isFinite)?{place:p.dataset.place||'right',room}:null;
    };
    const desk=()=>container.querySelector('.rd-main.rd-desk');
    // (a room over Home, Review or Grade impact, covers the cards: their presses are not over it; Home behind Canvas's own
    // page, "Canvas dashboard", is not beside the reader at all)
    const roomUp=()=>!!container.querySelector('.rd-roomlayer[data-state="open"]');
    const shown=()=>typeof container.getClientRects!=='function'||container.getClientRects().length>0;
    // (a card waiting in the tray is not drawn, and is still one of the column's cards)
    const modules=()=>
      Array.from(desk()?.children||[]).filter(node=>node.dataset?.arrangeKey&&(node.getClientRects().length||!!plan?.tucked?.includes(node.dataset.arrangeKey)));
    const headOf=node=>node.querySelector('[data-arrange-head]');
    const bodyOf=node=>node.querySelector(RAIL_BODY);
    const theme=()=>container.dataset.theme==='dark'?RAIL_INK.dark:RAIL_INK.light;
    // In a scene the layer wears that scene: its paper, ink, line and pen, and for the edges the colours of the page's own
    // scroll bars. It hangs beside .rd, where none of them reaches it by itself (a white tray stood at the foot of a black
    // page). They are read again when the scene, its sheet or the light and dark setting is another.
    const WEAR={'--rail-paper':'--rd-surface','--rail-ink':'--rd-ink','--rail-line':'--rd-line-strong','--rail-mark':'--rd-accent','--rail-pen':'--rd-pen-line','--rail-wire':'--tk-wire'};
    let worn='',wornInk=null;
    const lookKey=()=>{const d=container.dataset,id=d.themeKit||d.rdDataTheme;return id?[id,d.themeKitReady??'-',d.theme||''].join('|'):'';};// (a scene, or a downloaded theme)
    function wear(L){
      const key=lookKey();if(key===worn)return wornInk||theme();
      worn=key;wornInk=null;
      const css=key?win.getComputedStyle?.(container):null,read=name=>String(css?.getPropertyValue?.(name)||'').trim(),on=!!(read('--rd-surface')&&read('--rd-ink'));
      for(const [to,from] of Object.entries(WEAR)){const value=on?read(from):'';if(value)L.style.setProperty(to,value);else L.style.removeProperty(to);}
      if(!on){delete L.dataset.scene;return theme();}
      L.dataset.scene=read('--rd-nav-shape')==='square'?'square':'pen';
      const base=theme();return wornInk={...base,ink:read('--rd-bar-ink')||base.ink,kraft:read('--rd-bar-slip')||base.kraft,track:read('--rd-bar-line')||base.track};
    }
    function write(text){
      if(!sheet){sheet=doc.createElement('style');sheet.setAttribute('data-pdf-rail','');(shadow||container.parentNode)?.appendChild?.(sheet);}
      if(text!==lastSheet){sheet.textContent=text;lastSheet=text;}
    }
    function enter(next){
      if(!saved){
        // (with the courses across the top, the shell is what scrolls: its place is kept too)
        const ws=container.querySelector('.rd-workspace'),shell=container.querySelector('.rd-shell');
        saved={
          x:win.scrollX||0,
          y:win.scrollY||0,
          ws:ws?ws.scrollTop:0,
          shell:shell?shell.scrollTop:0,
          bodies:new Map(modules().map(node=>[node.dataset.arrangeKey,bodyOf(node)?.scrollTop||0]))
        };
      }
      mode=next;container.dataset.pdfRail=next;watchRooms(next==='column');
      doc.documentElement.classList.toggle('reserve-pdf-rail',next==='column');
      if(next==='column'&&(win.scrollY||win.scrollX))win.scrollTo?.(0,0);
    }
    // (hold: the column only gives way to Edit Home, or comes back from it: the scroll kept for the reader's close stays kept)
    function leave(hold){
      if(!mode)return;
      clearInterval(tick);tick=0;scroller?.removeEventListener('scroll',onDeskScroll);scroller=null;drawn='';
      mode='';delete container.dataset.pdfRail;doc.documentElement.classList.remove('reserve-pdf-rail');watchRooms(false);
      // (each card's list gives back the scroll watch it was given; the tray's rows and the lines the lists end on are measured
      // again the next time, as Home may have changed in between: cards added or taken away in Edit Home, a theme, what they hold)
      for(const e of edges.values())e.watching?.removeEventListener('scroll',e.onScroll);
      write('');layer?.replaceChildren();edges.clear();if(layer)layer.hidden=true;plan=null;
      trims.clear();trayWant=0;trayTries=0;trimTries=0;
      const back=hold?null:saved;if(!hold)saved=null;
      if(back){
        const ws=container.querySelector('.rd-workspace'),shell=container.querySelector('.rd-shell');
        for(const node of modules()){const body=bodyOf(node),top=back.bodies.get(node.dataset.arrangeKey);if(body&&Number.isFinite(top))body.scrollTop=top;}
        if(ws)ws.scrollTop=back.ws;if(shell&&back.shell)shell.scrollTop=back.shell;win.scrollTo?.(back.x,back.y);
      }
      onChange();
    }
    // the column's cards in reading order: the layout's own order, then any other drawn module
    function order(list){
      const keys=Arrange?.leaves&&Arrange?.drawn?Arrange.leaves(Arrange.drawn(getSettings()||{})):[];
      const rank=key=>{const i=keys.indexOf(key);return i<0?keys.length:i;};
      return list.slice().sort((a,b)=>rank(a.dataset.arrangeKey)-rank(b.dataset.arrangeKey));
    }
    // the clean places to end a card's visible part: the bottoms of its rows, and inside a block of text its lines
    // (measured from the top of the list, as the share is, whatever the list is scrolled to: a column laid out again while a
    // list is scrolled keeps the same heights)
    function cuts(body){
      const out=[],top=body.getBoundingClientRect().top+(body.clientTop||0)-body.scrollTop,limit=body.clientHeight*1.6;
      const walk=(node,depth)=>{
        for(const child of node.children){
          const r=child.getBoundingClientRect();if(!r.height)continue;
          const a=r.top-top,b=r.bottom-top;if(a>limit)break;
          if(b>body.clientHeight*.5&&child.children.length&&depth<4&&a<limit)walk(child,depth+1);
          out.push(Math.round(b));
          if(!child.children.length||/^(P|LI|H\d|BLOCKQUOTE)$/.test(child.tagName)){
            const lh=parseFloat(win.getComputedStyle(child).lineHeight);
            if(lh>8&&r.height>lh*1.5)for(let y=a+lh;y<b;y+=lh)out.push(Math.round(y));
          }
        }
      };
      walk(body,0);return out;
    }
    function measure(list,column){
      const out=[];
      for(const node of list){
        const key=node.dataset.arrangeKey,head=headOf(node),body=bodyOf(node),box=node.getBoundingClientRect();
        const known=cards.get(key)||{};
        if(!node.getClientRects().length){if(cards.has(key))out.push(known);continue;}
        if(!body||!head){out.push({key,head:Math.round(box.height),natural:Math.round(box.height)});continue;}
        // a folded card's heading is what it shows (its height as drawn); an open one's is read off its heading
        const shut=!!plan?.folded?.includes(key),folded=shut&&!!known.fold;
        // (Help's heading is its toolbar: folded, it keeps only its name, so its heading is read to the name's foot)
        const title=head.matches?.('.ch-band-toolbar')?head.querySelector(':scope > .ch-band-title'):null;
        const hb=(title&&title.getClientRects().length?title:head).getBoundingClientRect(),cs=win.getComputedStyle(node);
        const below=(parseFloat(cs.paddingBottom)||0)+(parseFloat(cs.borderBottomWidth)||0);
        const fold=folded?Math.round(box.height):known.fold||Math.round(hb.bottom-box.top+below+(key==='help'?8:0));
        let natural=known.natural||fold+200,chrome=known.chrome||0,list2=known.cuts||[],tools=known.tools||0;
        if(!shut&&body.getClientRects().length){
          // (the body's visible part is the card less everything above and below it; Help's heading is inside its body,
          // and so is its toolbar, which a card opened to its least still shows whole)
          const br=body.getBoundingClientRect(),around=(br.top-box.top)+(box.bottom-br.bottom);
          natural=Math.round(around+body.scrollHeight);chrome=Math.round(around-fold);list2=cuts(body);
          const bar=body.querySelector(':scope > .ch-band-toolbar');tools=bar?Math.max(0,Math.round(bar.getBoundingClientRect().bottom-(bar===head?hb.bottom:bar.getBoundingClientRect().top))):0;
        }
        const card={key,head:fold,fold:folded?fold:known.fold,natural:Math.max(fold,natural),chrome,tools,cuts:list2};cards.set(key,card);out.push(card);
      }
      return out;
    }
    function layout(){
      frame=0;if(dead||mode!=='column')return;
      const d=desk(),list=d?order(modules()):[];if(!d||!list.length){write('');return;}
      const info=reader();if(!info)return;
      // (Home lays itself out for the room a frame or two after the reader moves: until the desk stands in the room, wait;
      // a column of another width has cards of other heights, so all of them are measured again)
      const dr=d.getBoundingClientRect(),roomW=info.room[2]-info.room[0];
      if((dr.width<roomW*.45||dr.left<info.room[0]-2||dr.right>info.room[2]+2)&&settle++<12){frame=raf(layout);return;}
      settle=0;if(column&&Math.abs(column.width-dr.width)>2){cards.clear();trayWant=0;trayTries=0;trims.clear();trimTries=0;}
      // (a column that runs on scrolls the cards under the presses: they follow)
      if(scroller!==d){scroller?.removeEventListener('scroll',onDeskScroll);scroller=d;d.addEventListener('scroll',onDeskScroll,{passive:true});}
      // the column runs from where the cards start to the foot of the room, less the corner button and the course dock
      const top=Math.max(0,d.getBoundingClientRect().top);let bottom=info.room[3]-12;
      for(const sel of ['.rd-corner-button','.rd-dock']){
        const el=container.querySelector(sel),r=el?.getBoundingClientRect?.();
        if(r&&r.height>0&&r.width>0&&r.top>top+120&&win.getComputedStyle(el).visibility!=='hidden')bottom=Math.min(bottom,r.top-10);
      }
      const height=Math.max(120,Math.floor(bottom-top));
      const measured=measure(list,height);
      // (headings that do not fit wait in a tray of names along the column's foot: one row, or more when the names need
      // it: guessed from their length first, then as tall as the tray's rows were drawn, three at most)
      // (the gap between cards is the desk's own: wider where a theme's frames reach outside the cards)
      const gap=Math.max(0,Math.round(parseFloat(win.getComputedStyle(d).rowGap)))||10;
      const ask=tray=>Arrange.railHeights({height,cards:measured,open:press.open.length?press.open:['work','reader'],shut:press.shut,full:press.full,gap,tray});
      const names=list=>list.reduce((sum,key)=>sum+String(Arrange?.label?.(key)||key).length*7+40,0)+6*Math.max(0,list.length-1);
      plan=Arrange?.railHeights?ask(TRAY):null;
      if(!plan)return;
      if(plan.tucked?.length){const t=trayWant||(names(plan.tucked)>dr.width-8?TRAY*2-4:TRAY);if(t!==TRAY)plan=ask(t);}
      column={top,height,left:dr.left,width:dr.width};
      const keys=list.map(node=>node.dataset.arrangeKey),q=key=>RAIL_ON+' .rd-main.rd-desk>[data-arrange-key="'+String(key).replace(/["\\]/g,'')+'"]';
      // (folded, a card shows its heading only: Help, whose heading is its toolbar, its name; Course information its title)
      const folded=key=>
        ['.rd-widget-body','.rd-assignment-list','.rd-course-deck','.rd-reader-content','.ch-band-panel>:not(.ch-band-toolbar)','.ch-band-toolbar>:not(.ch-band-title):not(.rd-arrange-tools)','.ch-band-toolbar::before'].map(body=>q(key)+' '+body).join(',')+'{display:none!important}'+q(key)+' .ch-band-panel{min-height:0!important;padding-bottom:0!important}'+q(key)+' .ch-band-panel>.ch-band-toolbar{background:transparent!important}'+q(key)+' .rd-deck-header>.rd-heading-actions,'+q(key)+' .rd-deck-header>div>p{display:none!important}';
      let css=roomVars(info)+'.rd[data-pdf-rail=column]{--rd-rail-h:'+height+'px}'+RAIL_ON+' .rd-main.rd-desk{position:relative!important}';
      keys.forEach((key,i)=>{
        // (a card in the tray stays laid out, folded and out of sight, so its heading can still be measured)
        if(plan.tucked?.includes(key)){css+=q(key)+'{position:absolute!important;left:0!important;right:0!important;top:0!important;height:auto!important;visibility:hidden!important;pointer-events:none!important}'+folded(key);return;}
        const open=plan.open.includes(key);
        // (less the trim that brings its visible part's foot above a line it would cross, for this very share)
        const trim=trims.get(key),size=open?plan.sizes[key]-(trim&&trim.size===plan.sizes[key]?trim.d:0):0;
        css+=q(key)+'{order:'+i+';height:'+(open?size+'px':'auto')+'!important}';
        if(!open)css+=folded(key)+q(key)+' [data-arrange-head]{cursor:pointer}';
      });
      // (moving a card and its size and place wait while the reader is open beside: the grip and the size menu would be dead
      // controls here; Edit Home's remove stays, and while Edit Home is open Home is a page again, where they work)
      css+=RAIL_ON+' :is(.rd-arrange-grip,.rd-arrange-more){display:none!important}';
      if(!plan.fits)css+=RAIL_ON+' .rd-main.rd-desk{overflow-y:auto!important;max-height:'+(height-(plan.tray?plan.tray+gap:0))+'px}';
      write(css);
      paint();
      // a folded card is as tall as its heading as drawn: read once after this frame's layout, and shared again if that
      // differs from what was thought (twice at most)
      // and an open card's visible part ends on a line: when a line of text or a control crosses its foot as drawn, the card
      // ends at that line's top instead (a few tries)
      if(!checking){checking=true;raf(()=>{checking=false;if(dead||mode!=='column'||!plan)return;let off=false;
        for(const node of modules()){
          const key=node.dataset.arrangeKey,card=cards.get(key);
          if(!card||!plan.folded.includes(key))continue;
          const h=Math.round(node.getBoundingClientRect().height);
          if(Math.abs((card.fold||0)-h)>1){card.fold=h;off=true;}
        }
        if(!off&&trimTries<3)
          for(const node of modules()){
            const key=node.dataset.arrangeKey,body=bodyOf(node);
            if(!plan.open.includes(key)||!body||body.scrollHeight<=body.clientHeight+2||body.scrollTop>1)continue;
          const d=crossing(body);if(d>0&&d<120){const was=trims.get(key),size=plan.sizes[key];trims.set(key,{size,d:(was&&was.size===size?was.d:0)+d});off=true;trimTries++;}}
        if(off&&!frame&&passes++<4)frame=raf(layout);else if(!off)passes=0;
        // (back from Edit Home: once the column has settled, each list at its top as when the column first came in, each
        // card is scrolled as it was)
        if(restore&&!frame)putBack();});}
    }
    function putBack(){
      const r=restore;restore=null;if(!r)return;
      for(const node of modules()){const body=bodyOf(node),top=r.bodies.get(node.dataset.arrangeKey);if(body&&top>0)body.scrollTop=top;}
      const d=desk();if(d&&r.desk>0)d.scrollTop=r.desk;paint();
    }
    // the foot of what clips an element inside a card (a clamp of two lines hides the rest: those lines are not seen)
    function clipFoot(el,body){
      let foot=Infinity;
      for(let e=el;e&&e!==body;e=e.parentElement){
        const cs=win.getComputedStyle(e);
        if(cs.overflowY!=='visible'||cs.overflowX!=='visible')foot=Math.min(foot,e.getBoundingClientRect().bottom);
      }
      return foot;
    }
    // how far above a card's visible foot the highest line of text (or small control) that crosses it starts; 0 when none
    function crossing(body){
      const r=body.getBoundingClientRect(),edge=r.bottom-(parseFloat(win.getComputedStyle(body).borderBottomWidth)||0);let top=edge;
      const walker=doc.createTreeWalker(body,4),range=doc.createRange();
      for(let n=walker.nextNode(),k=0;n&&k<3000;n=walker.nextNode(),k++){
        if(!n.nodeValue.trim())continue;const p=n.parentElement?.getBoundingClientRect?.();if(!p||p.bottom<=edge+1||p.top>=edge-1)continue;
        const clip=clipFoot(n.parentElement,body);
        range.selectNodeContents(n);
        for(const q of range.getClientRects())if(q.height>0&&q.top<edge-2&&q.bottom>edge+2&&q.top<clip-1)top=Math.min(top,q.top);
      }
      for(const el of body.querySelectorAll('button,input,select,textarea,img,svg,[role=button]')){
        const q=el.getBoundingClientRect();
        if(q.height>0&&q.height<80&&q.top<edge-2&&q.bottom>edge+2&&q.top<clipFoot(el.parentElement,body)-1)top=Math.min(top,q.top);
      }
      return Math.max(0,Math.ceil(edge-top));
    }
    // the drawn layer: each scrolling card's edge (a pencil hairline and a kraft grip with three ticks, where the card is
    // scrolled to; drag it, or press the hairline to jump), and each heading's own press (Open, Fill, Share)
    function ensureLayer(){
      if(layer)return layer;
      layer=doc.createElement('div');layer.className='rd-rail-layer';layer.setAttribute('data-pdf-rail-layer','');
      (shadow||container.parentNode)?.appendChild?.(layer);
      layer.addEventListener('pointerdown',edgeDown);layer.addEventListener('wheel',edgeWheel,{passive:true});layer.addEventListener('click',layerClick);
      return layer;
    }
    const wobble=n=>Math.sin(n*12.9898)*.7;
    function edgeSVG(h,ink){
      let track='M7 1';for(let y=24,i=1;y<h;y+=24,i++)track+=' Q'+(7+wobble(i)).toFixed(1)+' '+(y-12)+' '+(7+wobble(i+7)*.6).toFixed(1)+' '+Math.min(y,h-1);
      return '<svg viewBox="0 0 14 '+h+'" width="14" height="'+h+'" aria-hidden="true"><path d="'+track+'" fill="none" stroke="'+ink.track+'" stroke-width="1.3" stroke-linecap="round"/><g class="rd-rail-thumb"></g></svg>';
    }
    function thumbSVG(th,ink){
      const x0=2.2,
        x1=11.8,
        y0=.6,
        y1=th-.6,
        pill=(dx,dy)=>
          'M'+
            (x0+dx+.4)+
            ' '+
            (y0+dy+4.4)+
            'C'+
            (x0+dx)+
            ' '+
            (y0+dy+1)+
            ' '+
            (x1+dx-1.2)+
            ' '+
            (y0+dy-.4)+
            ' '+
            (x1+dx-.2)+
            ' '+
            (y0+dy+3.6)+
            'L'+
            (x1+dx+.2)+
            ' '+
            (y1+dy-4)+
            'C'+
            (x1+dx)+
            ' '+
            (y1+dy-.2)+
            ' '+
            (x0+dx+1.4)+
            ' '+
            (y1+dy+.4)+
            ' '+
            (x0+dx+.2)+
            ' '+
            (y1+dy-3.8)+
            'Z';
      const mid=th/2,ticks=th>=40?[-6,0,6]:[-3,3];
      return '<path d="'+
        pill(1.1,1.3)+
        '" fill="'+
        ink.kraft+
        '"/><path d="'+
        pill(0,0)+
        '" fill="none" stroke="'+
        ink.ink+
        '" stroke-width="1.4" stroke-linejoin="round" stroke-linecap="round"/>'+
        ticks.map(t=>'<path d="M5.2 '+(mid+t)+'H8.8" stroke="'+ink.ink+'" stroke-width="1.1" stroke-linecap="round"/>').join('');
    }
    const ART={
      open:'<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.6 6.2C5.4 8 6.6 9.4 8.1 11.1C9.6 9.3 11 7.9 12.5 6" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>',
      fill:'<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 1.8V5.6M5.8 3.9C6.6 3.1 7.3 2.4 8 1.8C8.8 2.5 9.5 3.2 10.2 3.9M8 14.2V10.4M5.8 12.1C6.6 12.9 7.3 13.6 8 14.2C8.8 13.5 9.5 12.8 10.2 12.1M3 8.1C6.4 7.8 9.6 8.2 13 7.9" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>',
      share:'<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 5.8V2M5.8 3.9C6.6 4.7 7.3 5.3 8 5.8C8.8 5.2 9.5 4.6 10.2 3.9M8 10.2V14M5.8 12.1C6.6 11.3 7.3 10.7 8 10.2C8.8 10.8 9.5 11.4 10.2 12.1M3 8.1C6.4 7.8 9.6 8.2 13 7.9" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>'
    };
    function paint(){
      if(dead||mode!=='column'||!plan){return;}
      const L=ensureLayer(),ink=wear(L),list=modules(),seen=new Set();L.hidden=roomUp();L.dataset.theme=container.dataset.theme==='dark'?'dark':'light';
      // the layer is the room itself (nothing of it under the reader); what is in it stands in the room's own coordinates
      const room=reader()?.room||[0,0,win.innerWidth||0,win.innerHeight||0],ox=room[0],oy=room[1];
      L.style.inset='auto';
      L.style.left=Math.round(ox)+'px';
      L.style.top=Math.round(oy)+'px';
      L.style.width=Math.max(0,Math.round(room[2]-ox))+'px';
      L.style.height=Math.max(0,Math.round(room[3]-oy))+'px';
      for(const node of list){
        const key=node.dataset.arrangeKey,open=plan.open.includes(key),body=bodyOf(node),head=headOf(node);seen.add(key);
        let e=edges.get(key);
        if(plan.tucked?.includes(key)){if(e){e.edge.hidden=true;e.button.hidden=true;}continue;}
        if(!e){e={edge:doc.createElement('div'),button:doc.createElement('button'),h:0,th:0};e.edge.className='rd-rail-edge';e.edge.dataset.key=key;e.edge.setAttribute('aria-hidden','true');
          e.button.type='button';e.button.className='rd-rail-press';e.button.dataset.key=key;L.append(e.edge,e.button);edges.set(key,e);}
        // the press: Open on a folded card, Fill on an open one (when more than one card is open), Share on the filled one
        const word=!open?'open':press.full===key?'share':plan.open.length>1||list.length>1?'fill':'';
        if(head&&word){
          // (a paper tab on the card's top edge, at its right: always there, whatever the heading holds)
          const box=node.getBoundingClientRect(),label={open:'Open',fill:'Fill',share:'Share'}[word];
          if(e.button.dataset.word!==word){e.button.dataset.word=word;e.button.innerHTML=ART[word]+'<span>'+label+'</span>';e.button.setAttribute('aria-label',label+' '+(Arrange?.label?.(key)||key));}
          e.button.style.left=Math.round(box.right-30-ox)+'px';e.button.style.top=Math.round(box.top-oy)+'px';
          e.button.hidden=!column||box.top<column.top-2||box.top>column.top+column.height-24;
        }else e.button.hidden=true;
        // the drawn edge, while the card has more than it shows (and shows enough of it to hold the edge's own 30px grip: in a
        // very short window an open card can be its heading alone, and the grip hung out under its foot)
        if(open&&body&&body.clientHeight>=34&&body.scrollHeight>body.clientHeight+2){
          const br=body.getBoundingClientRect(),h=Math.max(30,Math.round(br.height-8)),th=Math.max(30,Math.round(h*body.clientHeight/body.scrollHeight));
          e.edge.hidden=false;e.edge.style.left=Math.round(br.right-16-ox)+'px';e.edge.style.top=Math.round(br.top+4-oy)+'px';e.edge.style.height=h+'px';
          if(e.h!==h||e.ink!==ink){e.edge.innerHTML=edgeSVG(h,ink);e.h=h;e.ink=ink;e.th=0;}
          if(e.th!==th){e.edge.querySelector('.rd-rail-thumb').innerHTML=thumbSVG(th,ink);e.th=th;}
          scrolled(key);
          if(!e.watching&&body){e.watching=body;body.addEventListener('scroll',e.onScroll=()=>scrolled(key),{passive:true});}
        }else e.edge.hidden=true;
        if(e.watching&&e.watching!==body){e.watching.removeEventListener('scroll',e.onScroll);e.watching=null;}
      }
      tuckTray(L,ox,oy);
      for(const [key,e] of edges)if(!seen.has(key)){e.edge.remove();e.button.remove();e.watching?.removeEventListener('scroll',e.onScroll);edges.delete(key);}
      drawn=where();
    }
    // where the desk and its cards stand: Home lays itself out again for the room after this layer is drawn (its media fit
    // follows its host's size a frame later) and a move changes no size a ResizeObserver sees; a light look twice a second
    // finds such a move and lays the column out again
    const where=()=>{
      const d=desk();
      if(!d)return '';
      const r=d.getBoundingClientRect();
      return [r.left,r.top,r.width,...modules().map(n=>n.getBoundingClientRect().top)].map(Math.round).join(',');
    };
    function look(){if(dead||mode!=='column'||frame||doc.hidden||!plan)return;if(where()!==drawn||lookKey()!==worn)frame=raf(layout);}
    let scrollFrame=0;
    function onDeskScroll(){if(mode!=='column'||scrollFrame)return;scrollFrame=raf(()=>{scrollFrame=0;paint();});}
    function scrolled(key){
      const e=edges.get(key),node=modules().find(n=>n.dataset.arrangeKey===key),body=node&&bodyOf(node);if(!e||!body||e.edge.hidden)return;
      const over=Math.max(1,body.scrollHeight-body.clientHeight),y=Math.round((e.h-e.th)*Math.min(1,body.scrollTop/over));
      e.edge.querySelector('.rd-rail-thumb')?.setAttribute('transform','translate(0 '+y+')');
    }
    let grab=null;
    function edgeDown(event){
      const edge=event.target.closest?.('.rd-rail-edge');if(!edge||event.button!==0)return;
      const key=edge.dataset.key,e=edges.get(key),node=modules().find(n=>n.dataset.arrangeKey===key),body=node&&bodyOf(node);if(!e||!body)return;
      event.preventDefault();
      const r=edge.getBoundingClientRect(),over=body.scrollHeight-body.clientHeight,y=(e.h-e.th)*body.scrollTop/Math.max(1,over),at=event.clientY-r.top;
      // a press on the hairline away from the grip moves there first
      if(at<y||at>y+e.th)body.scrollTop=Math.max(0,Math.min(over,(at-e.th/2)/Math.max(1,e.h-e.th)*over));
      grab={key,body,e,startY:event.clientY,startTop:body.scrollTop,id:event.pointerId};
      try{edge.setPointerCapture(event.pointerId);}catch{}
      edge.addEventListener('pointermove',edgeMove);edge.addEventListener('pointerup',edgeUp);edge.addEventListener('pointercancel',edgeUp);
    }
    function edgeMove(event){
      if(!grab||event.pointerId!==grab.id)return;
      const over=grab.body.scrollHeight-grab.body.clientHeight;
      grab.body.scrollTop=grab.startTop+(event.clientY-grab.startY)*over/Math.max(1,grab.e.h-grab.e.th);
    }
    function edgeUp(event){
      const edge=event.currentTarget;
      edge.removeEventListener('pointermove',edgeMove);
      edge.removeEventListener('pointerup',edgeUp);
      edge.removeEventListener('pointercancel',edgeUp);
      grab=null;
    }
    function edgeWheel(event){
      const edge=event.target.closest?.('.rd-rail-edge');if(!edge)return;const node=modules().find(n=>n.dataset.arrangeKey===edge.dataset.key),body=node&&bodyOf(node);
      if(body)body.scrollTop+=event.deltaY*(event.deltaMode===1?16:event.deltaMode===2?body.clientHeight:1);
    }
    function choose(key,word){
      if(word==='fill')press={...press,full:key,open:[key,...press.open.filter(k=>k!==key)]};
      else if(word==='share')press={...press,full:''};
      else press=Arrange?.railPress?Arrange.railPress(press,key,false):press;
      trayTries=0;trimTries=0;keep();layout();
    }
    // the tray: the cards whose headings do not fit, by name; a press opens one (it comes into the column, first in line)
    function tuckTray(L,ox,oy){
      let tray=L.querySelector('.rd-rail-tray');const keys=plan?.tucked||[];
      if(!keys.length||!column){if(tray)tray.hidden=true;return;}
      if(!tray){tray=doc.createElement('div');tray.className='rd-rail-tray';tray.setAttribute('role','group');tray.setAttribute('aria-label','More cards');L.append(tray);}
      tray.hidden=false;
      tray.style.left=Math.round(column.left-ox)+'px';
      tray.style.width=Math.round(column.width)+'px';
      tray.style.top=Math.round(column.top+column.height-plan.tray-oy)+'px';
      tray.style.height=plan.tray+'px';
      const sig=keys.join(',');if(tray.dataset.keys!==sig){tray.dataset.keys=sig;tray.replaceChildren();
        for(const key of keys){
          const b=doc.createElement('button');
          b.type='button';
          b.className='rd-rail-tuck';
          b.dataset.key=key;
          b.innerHTML=TUCK_ART;
          const name=doc.createElement('span');
          name.textContent=String(Arrange?.label?.(key)||key);
          b.append(name);
          tray.append(b);
        }}
      // (the rows the names took as drawn: the column gives the tray just that, three rows at most; a few tries a width)
      const tops=new Set([...tray.children].map(b=>b.getBoundingClientRect()).filter(r=>r.height>0).map(r=>Math.round(r.top/6)));
      if(tops.size){const rows=Math.min(3,tops.size),want=rows===1?TRAY:rows*26+(rows-1)*4+8;
        if(want!==plan.tray&&trayTries<4){trayTries++;trayWant=want;if(!frame)frame=raf(layout);}}
    }
    // (a name pressed in the tray leaves it: focus goes with the card, to its press in the column, or stays in the tray)
    function layerClick(event){const tuck=event.target.closest?.('.rd-rail-tuck');if(tuck){const key=tuck.dataset.key,had=tuck.getRootNode?.()?.activeElement===tuck;choose(key,'open');
      if(had&&(!tuck.isConnected||tuck.closest('[hidden]'))){
        const to=edges.get(key)?.button;
        (to&&!to.hidden?to:layer?.querySelector('.rd-rail-tray:not([hidden]) .rd-rail-tuck'))?.focus?.({preventScroll:true});
      }
      return;
    }
      const button=event.target.closest?.('.rd-rail-press');
      if(!button)return;
      choose(button.dataset.key,button.dataset.word);
    }
    // a press on a heading (not on one of its own controls) opens a folded card or folds an open one
    function headingPress(event){
      if(mode!=='column'||!plan||event.defaultPrevented||event.button)return false;
      const head=event.target.closest?.('[data-arrange-head]');if(!head||event.target.closest('a,button,input,textarea,select,label,summary,[role=button],[contenteditable="true"],.rd-arrange-tools'))return false;
      const node=head.closest('[data-arrange-key]');if(!node||node.parentElement!==desk())return false;
      const key=node.dataset.arrangeKey,isOpen=plan.open.includes(key);
      if(isOpen&&plan.open.length<=1&&!press.full)return false;
      press=Arrange?.railPress?Arrange.railPress(press,key,isOpen):press;trayTries=0;trimTries=0;keep();layout();return true;
    }
    // along the bottom: Home's own scrolling parts end at the room's foot (the window's own measures, refresh.css, would
    // reach under the band): the workspace (or the whole shell with the course dock or top bar) and the course rail
    function bandFit(info){
      const foot=info.room[3]-10,B='.rd[data-pdf-rail=band][data-pdf-rail][data-workspace]',fit=(node,sel,least)=>{
        if(!node||!node.getClientRects().length)return '';
        const h=Math.max(least,Math.floor(foot-node.getBoundingClientRect().top));
        return B+' '+sel+'{height:'+h+'px!important;min-height:0!important;max-height:'+h+'px!important}';
      };
      const shell=/^(dock|topbar)$/.test(container.dataset.courseNavigation||'');
      return (shell?fit(container.querySelector('.rd-shell'),'.rd-shell',160):fit(container.querySelector('.rd-shell > .rd-workspace'),'.rd-shell > .rd-workspace',160))+
        fit(container.querySelector('.rd-course-rail'),'.rd-course-rail',100);
    }
    function sync(){
      if(dead)return;
      const info=reader(),home=container.dataset.workspace==='work'&&!!desk();if(info)see();
      // (Home put away behind Canvas's own page: Canvas's page scrolls in the room beside the reader; the column steps aside,
      // keeping the scroll it will give back when the reader closes, and comes back when Home is shown again)
      if(info&&!shown()){if(mode)leave(true);return;}
      // while Edit Home's sheet of switches is open (above the cards, taller than the window) Home is a page that scrolls in
      // the room, as before the column; on Done the column comes back as it was, each card's own scroll included
      const editing=home&&container.dataset.boardEditing==='true'&&!!container.querySelector('.rd-gallery');
      const {next,hold}=Arrange?.railMode?Arrange.railMode({open:!!info,place:info?.place,home,editing,mode,held:!!held}):{next:!info?'':info.place==='bottom'?'band':'page',hold:''};
      if(!next){held=restore=null;leave();saved=null;return;}
      if(next!==mode){
        // (Edit Home opened again before the column had put its scroll back: what it was still waiting to put back is kept)
        if(hold==='out'){held=restore||{bodies:new Map(modules().map(node=>[node.dataset.arrangeKey,bodyOf(node)?.scrollTop||0])),desk:desk()?.scrollTop||0};restore=null;}
        else{restore=hold==='back'?held:null;held=null;}
        if(mode)leave(!!hold);enter(next);
        // (the sheet starts at the top of the room, where the column's cards began; on the way back each list starts at its
        // top, so the column measures as when it first came in, and layout puts each card's scroll back once it settles)
        if(hold==='out'){const ws=container.querySelector('.rd-workspace');if(ws)ws.scrollTop=0;}
        if(hold==='back'){for(const node of modules()){const body=bodyOf(node);if(body)body.scrollTop=0;}const d=desk();if(d)d.scrollTop=0;}
        onChange();
      }
      if(next!=='column'){write(roomVars(info)+(next==='band'?bandFit(info):''));return;}
      if(!tick)tick=setInterval(look,500);
      if(!frame)frame=raf(layout);
    }
    // (the room moved: once now, and once more when Home has laid itself out for it)
    // (the cards it watches follow the column: it comes and goes with the reader, without a render of Home in between)
    const onRoom=()=>{sync();rewatch();clearTimeout(later);later=setTimeout(()=>{if(mode){sync();rewatch();}},300);},onResize=()=>{if(mode){sync();rewatch();}};
    win.addEventListener?.('reserve-pdf-room',onRoom);win.addEventListener?.('resize',onResize,{passive:true});
    // a card whose content grows or shrinks (a list loads, a note is typed) shares the column again
    watcher=typeof win.ResizeObserver==='function'?new win.ResizeObserver(()=>{if(mode==='column'&&!frame)frame=raf(layout);}):null;
    let watched=[];
    const rewatch=()=>{
      if(!watcher)return;
      const next=mode==='column'?[desk(),...modules().flatMap(node=>[bodyOf(node)?.firstElementChild,bodyOf(node)])].filter(Boolean):[];
      if(next.length===watched.length&&next.every((n,i)=>n===watched[i]))return;
      watcher.disconnect();
      watched=next;
      for(const n of next)watcher.observe(n);
    };
    // Home put away and shown again (Canvas's own page, "Canvas dashboard", and the Canvas Harness button), and a room opened over
    // Home or folded away: the column follows at once
    // (made the first time a reader is found, so Home without one watches nothing more)
    function see(){
      if(sight||typeof win.ResizeObserver!=='function')return;
      seen=shown();
      sight=new win.ResizeObserver(()=>{const now=shown();if(now===seen)return;seen=now;sync();rewatch();});
      sight.observe(container);
    }
    // (watched only while the column is in)
    function watchRooms(on){
      if(on&&!rooms&&typeof win.MutationObserver==='function'){
        rooms=new win.MutationObserver(()=>{if(mode!=='column'||!layer)return;const up=roomUp();if(up)layer.hidden=true;else if(layer.hidden&&!frame)frame=raf(layout);});
        rooms.observe(container,{attributes:true,attributeFilter:['data-state','data-in-room'],subtree:true});
      }
      else if(!on&&rooms){rooms.disconnect();rooms=null;}
    }
    return {
      sync(){sync();rewatch();},
      active:()=>mode==='column',
      mode:()=>mode,
      headingPress,
      destroy(){
        dead=true;
        if(frame)caf(frame);
        clearTimeout(later);
        leave();
        watcher?.disconnect();
        sight?.disconnect();
        rooms?.disconnect();
        win.removeEventListener?.('reserve-pdf-room',onRoom);
        win.removeEventListener?.('resize',onResize);
        sheet?.remove();
        layer?.remove();
        sheet=layer=null;
      }
    };
  }

  // The course bar's fit (so the full course list shows). Pure: from the
  // room the bar may take (px), the shelf's own padding at each side (14px; a scene may pad it more: the train's rug
  // runner, 36px), the number of courses with All courses, the look and the full tile size: how wide each course is and
  // whether they all show. A card narrows from its own width (the tile and 126px) to a readable floor of 116px (its 40px
  // drawing, which the frames are drawn round, and a 53px name in 11px type; eight courses and All courses then fit
  // 1207px of room even inside the train's rug); a tile from its size to 36px. When the floor cannot hold them all, the bar
  // shows as many whole courses as fit (k, `vis` px of them) between its arrows (each with its gap and the row's inset:
  // 40px a side within the padding), so at rest no course is cut. Cards stand 8px apart with the separator drawn in a
  // gap; tiles keep theirs beside All courses while they all fit.
  const DOCK_FIT={gap:8,pad:14,sep:8,arrow:40,cardMin:116,cardMore:126,tileMin:36};
  function dockFit({room=0,n=1,look='tiles',size=54,pad=DOCK_FIT.pad}={}){
    const {gap,sep,arrow,cardMin,cardMore,tileMin}=DOCK_FIT,
      cards=look==='cards',
      count=Math.max(1,Math.floor(Number(n))||1),
      space=Math.max(0,Number(room)||0),
      tile=Math.max(1,Number(size)||54),
      side=Math.max(0,Number(pad)||0);
    const ideal=cards?Math.round(tile+cardMore):tile,min=cards?cardMin:tileMin;
    const each=cards?Math.floor((space-2*side-(count-1)*gap)/count):(space-2*side-sep-count*gap)/count;
    if(each>=min||count<2)return {over:false,k:count,size:Math.max(Math.min(min,ideal),Math.min(ideal,cards?each:Math.floor(each*100)/100)),pitch:0,width:0,vis:0};
    const end=side+arrow,
      inner=space-2*end,
      k=Math.max(1,Math.min(count-1,Math.floor((inner+gap)/(min+gap)))),
      one=Math.min(ideal,Math.max(min,Math.floor((inner-(k-1)*gap)/k))),
      vis=k*one+(k-1)*gap;
    return {over:true,k,size:one,pitch:one+gap,width:2*end+vis,vis};
  }

  function createCourseDock(container,{env=root,save=()=>{},menu=()=>{},redraw=()=>{}}={}){
    let dock=null,row=null,items=[],tabId='',observer=null,drag=null,nearFrame=0,scrollFrame=0,wheelSum=0,wheelTimer=0,aim=null,aimTimer=0,shownId='';
    // What the bar shows: the last fit (dockFit) and how many courses wait beyond each end of the row. The view
    // draws the same (view(), dashboard-view.js dock()), so a render leaves them as they are.
    let fit={over:false,k:0,size:0,pitch:0,width:0,vis:0,key:''},ends={start:0,end:0};
    // The shelf's own side padding: 14px, or what a scene gives it (themes/train: 36px by day). Read from its style when
    // the bar is new or re-measured, when the scene's marks on .rd change, and when the bar's own box does (a scene's
    // sheet arriving later), never on a pointer move.
    let padX=null,padMark='',padObserver=null,themeWatch=null,drawnNarrow=false;
    const readPad=()=>{
      if(!dock)return false;
      const cs=env.getComputedStyle?.(dock),
        l=parseFloat(cs?.paddingLeft),
        r=parseFloat(cs?.paddingRight),
        next=Number.isFinite(l)&&Number.isFinite(r)?Math.round((l+r)/2*10)/10:DOCK_FIT.pad;
      if(next===padX)return false;
      padX=next;
      return true;
    };
    // Is this page a side of Split (multitask: data-chd-side on the host)? There the corner button steps aside, so the dock
    // has its room; the mark comes and goes after the page's width does, so it is watched with the scene's marks.
    let sided=false;const sideNow=()=>container.getRootNode?.()?.host?.hasAttribute?.('data-chd-side')===true;
    const markOf=()=>[container.dataset.themeKit,container.dataset.pageLand,container.dataset.theme].join('|');
    const num=(v,d)=>{const n=Number(v);return Number.isFinite(n)?n:d;};
    // Its place: dockShift -1..1 of the room either side of the middle of the workspace.
    // The "Canvas dashboard" button stands in the window's bottom right corner: the dock gives up as much room on both
    // sides (it stays in the middle of the workspace) and so never reaches under it, at any size, place or course count.
    // When that leaves courses behind the arrows and the room up to the button holds more of them, the dock stands in the
    // middle of that room instead (at 984px it showed three of eight courses between two empty stretches).
    // (the page's own width: in a side of Split that is the side, not the window. ReservePageWidth, content.js)
    const pageW=()=>num(env.ReservePageWidth?.(),0)||num(env.innerWidth,0);
    // A page of 600px or less holds one or two cards between arrows, so there the courses stand as tiles: all of them show.
    const narrow=()=>{const w=pageW();return w>0&&w<=600;};
    const budgetFor=(available,look)=>{const view=pageW()||available;return view<=600?available:look==='cards'?Math.min(view-32,available-16):Math.min(view-28,available);};
    const dockHolds=available=>{
      const look=dock?.dataset?.look==='cards'?'cards':'tiles';
      return dockFit({room:budgetFor(available,look),n:items.length,look,size:Math.round(54*scaleNow()*100)/100,pad:padX??DOCK_FIT.pad});
    };
    const room=()=>{
      const r=(container.querySelector('.rd-shell')||container).getBoundingClientRect(),view=env.innerWidth||r.right,w=dock?.getBoundingClientRect?.().width||0;
      let left=Math.max(0,r.left),right=Math.min(view,r.right);
      const corner=container.querySelector(':scope > .rd-corner-button')?.getBoundingClientRect?.(),clear=corner&&corner.width>0&&corner.height>0?Math.max(0,right-(corner.left-12)):0;
      if(clear){
        const mid=dockHolds(right-left-2*clear),side=dockHolds(right-left-clear);
        if(mid.over&&(!side.over||side.k>mid.k))right=Math.max(left,right-clear);else{left+=clear;right=Math.max(left,right-clear);}
      }
      return {left,right,half:Math.max(0,(right-left-w)/2-8)};
    };
    // The dock's place lives in custom properties on the dock and on its card, the only two that read them (on .rd every
    // element inherited them, and each change restyled the whole page). A render keeps them (patchUI, DOCK_PLACE). A value
    // is written only when it changed, and the boxes are read once, before any write. A dock in the
    // middle (shift 0, the usual) needs no second read; one moved aside reads its own new width after the first write,
    // as before. (Measured: opening Make it yours at 2x CPU read the page's boxes again right after the
    // write, a whole style and layout pass of its own: 0.37 s in a profile.)
    const dockCard=()=>container.querySelector('.rd-dock-menu'),placeOf=name=>dock?.style?.getPropertyValue?.(name)||'';
    const dockVar=(name,value)=>{
      for(const node of [dock,dockCard()])
        if(node?.style&&node.style.getPropertyValue(name)!==value){if(value)node.style.setProperty(name,value);else node.style.removeProperty(name);}
    };
    // the card comes and goes with a render: it takes the dock's place as it stands
    const placeCard=()=>{
      const card=dockCard();
      if(card?.style)
        for(const name of DOCK_PLACE){
          const value=placeOf(name);
          if(card.style.getPropertyValue(name)!==value){if(value)card.style.setProperty(name,value);else card.style.removeProperty(name);}
        }
    };
    const place=shift=>{const {half}=room();dockVar('--rd-dock-shift',Math.round(shift*half)+'px');};
    // (a workspace not laid out yet, 0px wide, gets no fit: it would show one course between arrows for a frame;
    // the resize observer brings the real room right after.)
    const layout=()=>{
      if(!dock)return;
      readPad();
      const {left,right}=room();
      padMark=markOf();
      dockVar('--rd-dock-center',(left+right)/2+'px');
      dockVar('--rd-dock-available',Math.max(36,right-left)+'px');
      if(right-left>=1)refit();
      const shift=drag?.shift??num(container.dataset.dockShift,0);
      if(shift)place(shift);else dockVar('--rd-dock-shift','0px');
    };
    // The fit again from the room layout() last wrote, the course count, the look and the size (the slider's live value):
    // no box is read for it, and nothing is written when none of them changed. The card width, the bar's width while it
    // scrolls and the tile then go on the dock with its place; data-over and the arrows on the bar.
    const scaleNow=()=>{
      const live=parseFloat(container.style?.getPropertyValue?.('--rd-dock-scale'));
      return Math.max(.7,Math.min(1.5,Number.isFinite(live)&&live>0?live:num(container.dataset.dockScale,1)||1));
    };
    function refit(){
      if(!dock)return false;
      const look=dock.dataset.look==='cards'?'cards':'tiles',available=parseFloat(placeOf('--rd-dock-available'))||0;
      if(available<=0)return false;
      const budget=budgetFor(available,look),size=Math.round(54*scaleNow()*100)/100,pad=padX??DOCK_FIT.pad,key=[look,items.length,size,Math.round(budget),pad].join('|');
      if(key===fit.key)return false;
      fit={...dockFit({room:budget,n:items.length,look,size,pad}),key};
      dockVar(look==='cards'?'--rd-dock-cw':'--rd-dock-tt',fit.size+'px');
      dockVar('--rd-dock-vis',fit.over?fit.vis+'px':'');
      ends=counts();write();keepChosen(true);outs();
      return true;
    }
    // How many courses wait before and after the ones in view: whole courses from the row's scroll (it rests on a course).
    const counts=()=>{
      if(!fit.over||!row||!fit.pitch)return {start:0,end:0};
      const max=Math.max(0,items.length-fit.k),start=Math.max(0,Math.min(max,Math.round(Math.max(0,num(row.scrollLeft,0))/fit.pitch)));
      return {start,end:max-start};
    };
    // What the view draws for the same state, set only where it differs. An arrow that goes while it has the keyboard
    // hands it to the nearest course on its side.
    function write(){
      if(!dock)return;
      if(fit.over!==dock.hasAttribute('data-over')){if(fit.over)dock.setAttribute('data-over','true');else dock.removeAttribute('data-over');}
      const active=container.getRootNode?.()?.activeElement;
      for(const side of ['start','end']){
        const button=dock.querySelector(`.rd-dock-more[data-side="${side}"]`);if(!button)continue;
        const count=ends[side],show=fit.over&&count>0,label=View?.dockMore?.(side,count)||`${count} more courses`,text=count>0?String(count):'',n=button.querySelector('.rd-dock-more-n');
        if(button.getAttribute('aria-label')!==label)button.setAttribute('aria-label',label);
        if(n&&n.textContent!==text)n.textContent=text;
        if(show===button.hasAttribute('hidden')){
          if(show)button.removeAttribute('hidden');
          else{
            if(active===button){const it=items[side==='start'?ends.start:Math.min(items.length-1,ends.start+fit.k-1)];if(it){rove(it);it.focus?.({preventScroll:true});}}
            button.setAttribute('hidden','');
          }
        }
      }
    }
    // A course wholly outside the row's view is clipped away (data-out, customize.css), so its seal, or a frame that reaches
    // a few px past its box, never peeks in at an edge (with All courses goes the separator after it). It stays in the tab order (focus brings it in). From the fit and
    // the scroll alone: course i starts at the row's 8px inset and i pitches; no box is read.
    function outs(){
      if(!row)return;
      const left=num(row.scrollLeft,0),right=left+fit.vis+16,kids=Array.from(row.children||[]),is=(node,name)=>!!node?.classList?.contains?.(name);
      items.forEach((el,i)=>{
        const x=8+i*fit.pitch,
          out=fit.over&&(x+fit.size<=left+.5||x>=right-.5),
          at=kids.indexOf(el),
          before=kids[at-1],
          after=i===0?kids[at+1]:null,
          nodes=[el,...(is(before,'rd-dock-grade')?[before]:[]),...(is(after,'rd-dock-sep')?[after]:[])];
        for(const node of nodes)if(out!==node.hasAttribute('data-out')){if(out)node.setAttribute('data-out','');else node.removeAttribute('data-out');}
      });
    }
    // Moving the row: to a whole course (it rests there; scroll-snap holds it), smoothly unless motion is still or reduced.
    // `aim` is where a move is going, so a second press while the first still glides goes on from there.
    const smooth=()=>container.dataset.motionStyle==='gentle'&&!env.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    const first=()=>aim??Math.round(Math.max(0,num(row?.scrollLeft,0))/(fit.pitch||1));
    function goTo(index,animate){
      if(!fit.over||!row)return;
      const to=Math.max(0,Math.min(Math.max(0,items.length-fit.k),index)),left=to*fit.pitch;
      aim=to;
      env.clearTimeout?.(aimTimer);
      aimTimer=env.setTimeout?.(()=>{aim=null;},900)||0;
      if(typeof row.scrollTo==='function')row.scrollTo({left,behavior:animate?'smooth':'instant'});else row.scrollLeft=left;
    }
    function reveal(index,animate){
      if(!fit.over||!row||index<0)return;
      const at=first();
      if(index<at)goTo(index,animate);else if(index>at+fit.k-1)goTo(index-fit.k+1,animate);
    }
    const step=(by,animate)=>{if(fit.over&&row)goTo(first()+by,animate);};
    // The chosen course stays in view: when it changes, when it is moved to another place, and when the fit does.
    function keepChosen(again){
      if(!fit.over){shownId='';return;}
      const index=items.findIndex(el=>el.getAttribute('aria-pressed')==='true'),id=index>=0?items[index].dataset.id:'',mark=id+'@'+index;
      if(!id||!again&&mark===shownId)return;
      shownId=mark;
      reveal(index,false);
    }
    // The row scrolled (an arrow, the wheel, a swipe, the keyboard): the arrows' counts once a frame.
    const onScroll=()=>{
      if(scrollFrame)return;
      const run=()=>{
        scrollFrame=0;
        if(aim!==null&&row&&Math.abs(num(row.scrollLeft,0)-aim*fit.pitch)<1)aim=null;
        const next=counts();
        if(next.start!==ends.start||next.end!==ends.end){ends=next;write();}
        outs();
      };
      scrollFrame=env.requestAnimationFrame?.(run)||0;
      if(!scrollFrame)run();
    };
    // (a move that ended, wherever it ended: the next press goes on from there)
    const onSettle=()=>{aim=null;onScroll();};
    // A wheel turned over the bar moves it a course a notch while it scrolls (not the page under it); a sideways swipe
    // over the courses is the row's own scroll.
    const wheel=ev=>{
      if(!fit.over||!row||ev.ctrlKey)return;
      const dx=num(ev.deltaX,0),dy=num(ev.deltaY,0),across=Math.abs(dx)>Math.abs(dy);
      if(across&&row.contains?.(ev.target))return;
      const d=(across?dx:dy)*(ev.deltaMode===1?40:ev.deltaMode===2?400:1);
      if(!d)return;
      ev.preventDefault?.();
      wheelSum+=d;
      env.clearTimeout?.(wheelTimer);
      wheelTimer=env.setTimeout?.(()=>{wheelSum=0;},250)||0;
      if(Math.abs(wheelSum)<40)return;
      const by=Math.sign(wheelSum)*Math.max(1,Math.round(Math.abs(wheelSum)/120));
      wheelSum=0;
      step(by,smooth());
    };
    // Pressing the empty shelf moves the dock along the bottom (it settles in the middle when let go near it); the
    // shelf's top edge resizes it. Arrows show where the press would grab, only while the pointer is there.
    // (a course's grade link, Show grades, lies beside its button, not in it: it is pressed like the course, never as the shelf)
    const edgeOf=ev=>{
      if(!dock||ev.target.closest?.('.rd-dock-it,.rd-dock-grade,.rd-dock-menu,.rd-dock-more'))return '';
      const r=dock.getBoundingClientRect(),top=r.top+num(env.getComputedStyle?.(dock)?.getPropertyValue?.('--rd-dock-headroom')?.replace('px',''),80);
      return ev.clientY<top-2?'':ev.clientY<top+9?'size':'move';
    };
    const hover=ev=>{if(drag)return;const edge=edgeOf(ev);if(edge)dock.dataset.grab=edge;else delete dock.dataset.grab;};
    const down=ev=>{
      if(ev.button!==0)return;
      const edge=edgeOf(ev);
      if(!edge)return;
      ev.preventDefault();
      dock.setPointerCapture?.(ev.pointerId);
      drag={edge,x:ev.clientX,y:ev.clientY,shift:num(container.dataset.dockShift,0),scale:num(container.dataset.dockScale,1),half:room().half};
      dock.dataset.grab=edge;
      dock.dataset.dragging='true';
    };
    const move=ev=>{
      if(!drag)return;
      if(drag.edge==='move'){
        const s=drag.half?Math.max(-1,Math.min(1,(drag.shift*drag.half+ev.clientX-drag.x)/drag.half)):0;
        drag.shiftNow=Math.abs(s)<.06?0:Math.round(s*100)/100;
        place(drag.shiftNow);
      }
      else{const s=Math.max(.7,Math.min(1.5,drag.scale*(1+(drag.y-ev.clientY)/140)));drag.scaleNow=Math.round(s*100)/100;container.style.setProperty('--rd-dock-scale',String(drag.scaleNow));refit();}
    };
    const up=ev=>{
      if(!drag)return;
      const d=drag;
      drag=null;
      delete dock.dataset.dragging;
      dock.releasePointerCapture?.(ev.pointerId);
      if(d.edge==='move'&&d.shiftNow!=null){container.dataset.dockShift=String(d.shiftNow);save({dockShift:d.shiftNow});}
      if(d.edge==='size'&&d.scaleNow!=null){container.dataset.dockScale=String(d.scaleNow);save({dockScale:d.scaleNow});}
    };
    // A right-click on the dock opens its card; a click elsewhere or Escape closes it.
    const context=ev=>{if(!dock)return;ev.preventDefault();menu(true);};
    const outside=ev=>{
      if(!container.querySelector('.rd-dock-menu'))return;
      const path=ev.composedPath?.()||[];
      if(!path.some(n=>n?.classList?.contains?.('rd-dock-menu')||n?.classList?.contains?.('rd-dock')))menu(false);
    };
    const escape=ev=>{if(ev.key==='Escape'&&container.querySelector('.rd-dock-menu')){menu(false);dock?.querySelector('.rd-dock-it[tabindex="0"]')?.focus?.({preventScroll:true});}};
    // Hovering a course plays its drawing once (Lively); the parts move from rest back to rest.
    // (a course's grade link counts as the course)
    const play=ev=>{
      const it=ev.target.closest?.('.rd-dock-it')||ev.target.closest?.('.rd-dock-grade')?.nextElementSibling;
      if(!it||container.dataset.dockLively==='false'||container.dataset.motionStyle==='off'||env.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches)return;
      const M=root.ReserveMotion,svg=it.querySelector('svg.rd-mini');
      if(!M?.loopSpec||!svg||svg.dataset.playing)return;
      const C=M.cycleOf?.(svg)||6,rigs=M.rigsOf?.(svg);
      let longest=0;
      for(const g of svg.querySelectorAll('g.art-loop')){
        const spec=M.loopSpec(g,C,rigs),frames=M.loopFrames(spec,1,{node:g});
        if(!frames.length)continue;
        const t=Math.min(1600,spec.period*1000);
        longest=Math.max(longest,t);
        try{g.animate(frames,{duration:t,iterations:1,easing:'linear'});}catch{}
      }
      if(longest){svg.dataset.playing='true';env.setTimeout?.(()=>{delete svg.dataset.playing;},longest);}
    };
    // Hide until near: the dock waits below the window's edge until the pointer comes within reach of it.
    // (a grade under each course stands the dock up to 26px taller, so its reach grows by as much)
    const near=ev=>{
      if(container.dataset.dockHide!=='true'&&(env.innerHeight||0)>=560||!dock||nearFrame)return;
      nearFrame=env.requestAnimationFrame?.(()=>{
        nearFrame=0;
        const show=ev.clientY>(env.innerHeight||0)-110-(container.dataset.showGrades==='true'?26:0)||dock.contains?.(container.getRootNode?.().activeElement);
        if(show)dock.dataset.near='true';else delete dock.dataset.near;
      })||0;
    };
    const turned=()=>{if(dock&&narrow()!==drawnNarrow)redraw();};
    // (also when the room moves and keeps its width: two sides of Split that trade places)
    const resize=()=>{layout();turned();};
    const rove=el=>{if(!items.includes(el))return;tabId=el.dataset.id;for(const item of items)setTabIndex(item,item===el?0:-1);};
    // A course that takes the keyboard (Tab, the arrow keys) is brought into view whole.
    const focus=ev=>{const it=ev.target.closest?.('.rd-dock-it');rove(it);if(it&&fit.over)reveal(items.indexOf(it),smooth());};
    // An arrow moves the row a page of whole courses (all but one of those in view, so one stays for context).
    const click=ev=>{const more=ev.target.closest?.('.rd-dock-more');if(more){step((more.dataset.side==='start'?-1:1)*Math.max(1,fit.k-1),smooth());return;}rove(ev.target.closest?.('.rd-dock-it'));};
    const listeners={focusin:focus,click,pointermove:hover,pointerdown:down,pointerup:up,pointercancel:up,contextmenu:context,pointerover:play,wheel};
    // The size slider moves the dock as it slides; the setting is saved when it is let go (change).
    const slide=ev=>{
      const t=ev.target;
      if(t?.dataset?.setting!=='dockScale')return;
      const v=Math.max(.7,Math.min(1.5,Number(t.value)||1));
      t.style.setProperty('--v',String((v-.7)/.8));
      container.style.setProperty('--rd-dock-scale',String(v));
      refit();
    };
    const docListeners={pointermove:ev=>{move(ev);near(ev);},pointerdown:outside,keydown:escape,input:slide};
    function detach(){
      if(dock){
        for(const [name,fn] of Object.entries(listeners))dock.removeEventListener(name,fn);
        for(const [name,fn] of Object.entries(docListeners))container.removeEventListener(name,fn,true);
        env.removeEventListener?.('resize',resize);
        env.removeEventListener?.('chd-desk-room',resize);
      }
      row?.removeEventListener?.('scroll',onScroll);
      row?.removeEventListener?.('scrollend',onSettle);
      if(nearFrame)env.cancelAnimationFrame?.(nearFrame);
      if(scrollFrame)env.cancelAnimationFrame?.(scrollFrame);
      env.clearTimeout?.(wheelTimer);
      env.clearTimeout?.(aimTimer);
      nearFrame=scrollFrame=0;
      wheelSum=0;
      aim=null;
      drag=null;
      observer?.disconnect();
      observer=null;
      padObserver?.disconnect();
      padObserver=null;
      themeWatch?.disconnect();
      themeWatch=null;
      padX=null;
      padMark='';
      dock=row=null;
      items=[];
      fit={...fit,key:''};
      shownId='';
    }
    // The dock centres on the content column (.rd-shell, room()); it is re-measured when the dashboard's width changes and
    // when the column's does alone (the Canvas menu drawer beside a scene moves only the content aside, scene-themes.css).
    function sync(){
      const next=container.querySelector('.rd-dock'),fresh=next!==dock;
      if(fresh){
        detach();
        dock=next;
        tabId='';
        if(dock){
          for(const [name,fn] of Object.entries(listeners))dock.addEventListener(name,fn);
          for(const [name,fn] of Object.entries(docListeners))container.addEventListener(name,fn,true);
          env.addEventListener?.('resize',resize);
          env.addEventListener?.('chd-desk-room',resize);
          if(typeof env.ResizeObserver==='function'){
            const widths=new Map();
            observer=new env.ResizeObserver(entries=>{
              let moved=false;
              for(const e of entries){const w=e.contentRect?.width;if(widths.get(e.target)!==w){widths.set(e.target,w);moved=true;}}
              if(moved)resize();
            });
            observer.observe(container);
            const column=container.querySelector('.rd-shell');
            if(column)observer.observe(column);
            const boxes=new Map();
            padObserver=new env.ResizeObserver(entries=>{
              let moved=false;
              for(const e of entries){const w=e.borderBoxSize?.[0]?.inlineSize;if(boxes.get(e.target)!==w){boxes.set(e.target,w);moved=true;}}
              if(moved&&readPad())refit();
            });
            padObserver.observe(dock,{box:'border-box'});
            const inner=dock.querySelector('.rd-dock-row');
            if(inner)padObserver.observe(inner,{box:'border-box'});
          }
          if(typeof env.MutationObserver==='function'){
            themeWatch=new env.MutationObserver(()=>{
              if(sideNow()!==sided){sided=sideNow();layout();turned();return;}
              const mark=markOf();
              if(mark!==padMark){padMark=mark;if(readPad())refit();}
            });
            themeWatch.observe(container,{attributes:true,attributeFilter:['data-theme-kit','data-page-land','data-theme']});
            sided=sideNow();
            const host=container.getRootNode?.()?.host;
            if(host?.setAttribute)themeWatch.observe(host,{attributes:true,attributeFilter:['data-chd-side']});
          }
        }
      }
      if(!dock)return;
      items=Array.from(dock.querySelectorAll('.rd-dock-it'));
      const nextRow=dock.querySelector('.rd-dock-row');
      if(nextRow!==row){
        row?.removeEventListener?.('scroll',onScroll);
        row?.removeEventListener?.('scrollend',onSettle);
        row=nextRow;
        aim=null;
        row?.addEventListener?.('scroll',onScroll,{passive:true});
        row?.addEventListener?.('scrollend',onSettle,{passive:true});
      }
      // (a new course count, look or size is a new fit; the room is measured only for a new dock, as before)
      if(fresh){fit.key='';layout();}else refit();
      placeCard();
      const active=container.getRootNode?.()?.activeElement||env.document?.activeElement,chosen=items.find(el=>el.getAttribute('aria-pressed')==='true');
      rove(items.includes(active)?active:items.find(el=>el.dataset.id===tabId)||chosen||items[0]);
      keepChosen(false);outs();
    }
    function keydown(ev){
      const it=(ev.composedPath?.()[0]||ev.target)?.closest?.('.rd-dock-it');
      if(!items.includes(it)||ev.altKey||ev.ctrlKey||ev.metaKey)return false;
      const key=ev.key;
      if(['ArrowLeft','ArrowRight','Home','End'].includes(key)){
        ev.preventDefault();
        const index=items.indexOf(it),next=key==='Home'?0:key==='End'?items.length-1:(index+(key==='ArrowRight'?1:-1)+items.length)%items.length;
        rove(items[next]);
        items[next].focus({preventScroll:true});
        if(fit.over)reveal(next,smooth());else items[next].scrollIntoView?.({block:'nearest',inline:'nearest',behavior:'instant'});
        return true;
      }
      if(key==='Enter'||key===' '){ev.preventDefault();if(!ev.repeat)it.click();return true;}
      return false;
    }
    return {
      sync,
      keydown,
      destroy:detach,
      view:()=>({narrow:(drawnNarrow=narrow()),over:fit.over,start:ends.start,end:ends.end,out:items.filter(el=>el.hasAttribute?.('data-out')).map(el=>String(el.dataset.id))})
    };
  }

  function sameOriginLink(value,fallback='/'){
    try{
      const url=new URL(value||fallback,CANVAS_ORIGIN+'/');
      if(url.origin!==CANVAS_ORIGIN||url.username||url.password)return CANVAS_ORIGIN+fallback;
      return `${CANVAS_ORIGIN}${url.pathname}${url.search}${url.hash}`;
    }catch{return CANVAS_ORIGIN+fallback;}
  }

  function assignmentFallback(item){
    return `/courses/${encodeURIComponent(stringValue(item?.courseId))}/assignments/${encodeURIComponent(stringValue(item?.id))}`;
  }

  function assignmentLink(item){
    return sameOriginLink(item?.url,assignmentFallback(item));
  }

  function gradePeriodLabel(course){
    if(course?.scoreScope==='hidden')return 'Grade hidden';
    if(course?.scoreScope==='current-period')return course.gradingPeriodTitle?`${course.gradingPeriodTitle} grade`:'Current period grade';
    return 'Overall grade';
  }

  function complete(item){
    if(root.ReserveCore?.isComplete)return root.ReserveCore.isComplete(item);
    if(item?.state==='excused')return true;
    if(item?.missing===true||item?.redoRequested===true)return false;
    return item?.state==='submitted'||item?.state==='graded';
  }

  function safeCourseImage(value){
    if(typeof value!=='string'||!value.trim())return '';
    const text=value.trim();
    if(/^data:image\/(?:png|jpeg|webp);base64,[a-z0-9+/=]+$/i.test(text)&&text.length<400000)return text;
    try{
      const url=new URL(text,CANVAS_ORIGIN+'/');
      return url.protocol==='https:'&&!url.username&&!url.password?url.href:'';
    }catch{return '';}
  }

  function statusLabel(snapshot,externalStatus='',transientStatus='',now=Date.now()){
    if(transientStatus)return String(transientStatus);
    if(externalStatus)return String(externalStatus);
    const fetched=dateMs(snapshot?.fetchedAt);
    if(fetched===null)return 'Update time unavailable';
    const diff=Math.max(0,now-fetched);
    if(diff<60000)return 'Updated just now';
    if(diff<3600000)return `Updated ${Math.floor(diff/60000)} min ago`;
    if(diff<DAY)return `Updated ${Math.floor(diff/3600000)} hr ago`;
    return `Updated ${Math.floor(diff/DAY)} d ago`;
  }

  // onNative (content.js): shows Canvas's own dashboard; with it the command bar ends in a quiet
  // "Canvas dashboard" switch (the phone drawer lists it), so the host needs no row of its own.
  function mount(target,{
    snapshot,
    store,
    demo=false,
    personalVerified=true,
    onPlanner=()=>{},
    onNative=null,
    refresh=async()=>{},
    status='',
    initialState,
    materialClient,
    onAuthError=()=>{},
    onReady=()=>{},
    onRenderError=null
  }={}){
    if(!enabled('dashboard'))return null;
    if(!target||typeof target.append!=='function')throw Error('ReserveDashboard needs a shadow root or element target.');
    if(!snapshot||!Array.isArray(snapshot.courses)||!Array.isArray(snapshot.assignments))throw Error('ReserveDashboard needs a Canvas snapshot.');
    if(!store||typeof store.get!=='function')throw Error('ReserveDashboard needs the account-bound Canvas Harness store.');

    const C=root.ReserveCore;
    const U=root.ReserveUI;
    const E=U?.escapeHTML||((value)=>stringValue(value).replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char])));
    if(!C?.normalizeCourse||!C?.normalizeAssignment)throw Error('ReserveCore must be loaded before ReserveDashboard.');

    const container=document.createElement('section');
    container.className='rd';
    // (a mouse or a finger until a key says otherwise, from the start: the mark put on by the first press styled every element anew)
    container.dataset.input='pointer';
    // Keyboard input also marks the dashboard with a bare data-kb: the keyboard-only rules that reach every
    // element (.rd[data-kb] *, refresh.css 11.7) name an attribute only keyboard input puts there, so on every other visit
    // Chrome rules them out at once, as it does data-calm. Written as [data-input=keyboard] they were tried on every
    // element of every style pass (Chrome's selector stats: the costliest selectors on Home, 29 ms over three clicks).
    const inputMode=mode=>{
      container.dataset.input=mode;
      if(mode==='keyboard'){if(!('kb' in container.dataset))container.dataset.kb='';}else if('kb' in container.dataset)delete container.dataset.kb;
    };
    // A write of an unchanged value still queues a MutationRecord, and every observer of the dashboard wakes for it (the
    // pony re-measured the whole page after each render: 15-25 ms). A render writes only the values that change.
    const setAttr=(el,name,value)=>{value=String(value);if(el&&el.getAttribute(name)!==value)el.setAttribute(name,value);};
    const setData=(key,value)=>{value=String(value);if(container.dataset[key]!==value)container.dataset[key]=value;};
    const setVar=(name,value)=>{value=String(value);if(container.style.getPropertyValue?.(name)!==value)container.style.setProperty(name,value);};
    const setProp=(el,name,value)=>{if(el&&el[name]!==value)el[name]=value;};
    if(!personalVerified)container.dataset.chLinksPending='true';
    // One short staggered entrance per mount. CSS skips it for reduced motion.
    container.setAttribute('aria-label','Canvas Harness Canvas dashboard');
    container.dataset.entrance='true';
    const entranceTimer=setTimeout(()=>{delete container.dataset.entrance;},1200);
    target.append(container);

    let currentSnapshot=snapshot;
    let externalStatus=stringValue(status);
    let transientStatus='';
    let refreshing=false;
    let destroyed=false,rendering=false,mounted=false,sourceFrame=0,pendingRender=null,agentController=null,shownPage='';
    // When the last whole render read the clock, and the next moment the clock alone changes the page (updateFreshness).
    let renderedAt=0,timeBoundary=null;
    const studyScope=store.owner?store.owner.origin+'|'+store.owner.accountId:'';
    const studyStore=enabled('ai')&&enabled('tools')&&StudyUI&&root.chrome?.storage?.local?StudyUI.createStore(root):null;
    const studyKey=studyStore?.key(studyScope)||'';
    // studyBandSignature: the Help cards' content (no progress), made once per study read; render never stringifies cards.
    let studyAids={},studyRevision=0,studySignature='[]',studyBandSignature='',helpBand=null,helpBandHost=null,helpBandSignature='',askHelpNow=null,
      // Ask the AI about one assignment (and any selected text); Help shows the progress, then the cards.
      helpWithItem=context=>{
        if(!askHelpNow||!helpBand)return toolbox?.helpWith(context);
        const picked=String(context?.selectedText||'').replace(/\s+/g,' ').trim().slice(0,600);
        helpBand.setOpen?.(true);
        helpBand.element?.scrollIntoView?.({block:'nearest',behavior:'smooth'});
        return askHelpNow(picked?'Help me with this part: "'+picked+'"':'Make the help for this item.',context?.itemId?{itemId:String(context.itemId),...(picked?{}:{make:'auto'})}:{}).then(result=>{
          if(result?.run)helpBand?.prepare?.(result.run);else if(result?.ok===false){transientStatus=result.message;updateStatus();}
          return result?.ok===true;
        });
      };
    function readStudy(){
      if(destroyed||!studyKey)return;
      const revision=++studyRevision;
      studyStore.list(studyScope).then(aids=>{
        if(destroyed||revision!==studyRevision)return;
        const signature=JSON.stringify(Object.entries(aids).flatMap(([key,aid])=>{
          const label=StudyUI.tagLabel(aid),review=aid?.kind==='practice'&&aid.review;
          return [
            ...(Band&&aid?.data?[[key,{...aid,progress:undefined}]]:[]),
            ...(label&&(aid.itemId||review)?
              [
                [
                  key,
                  String(aid.itemId||''),
                  aid.courseId?String(aid.courseId):'',
                  label,
                  ...(review?[aid.title,review,Object.entries(aid.progress?.practice?.answers||{}).filter(([,a])=>a?.correct===false).map(([i])=>i)]:[])
                ]
              ]:
              [])
          ];
        }));
        studyAids=aids;studyBandSignature=Band?JSON.stringify(Object.entries(aids).filter(([,aid])=>aid?.data).map(([key,aid])=>[key,{...aid,progress:undefined}])):'';
        if(signature===studySignature)return;
        studySignature=signature;scheduleRender();
      }).catch(()=>{});
    }
    function studyChanged(changes,area){if(area==='local'&&studyKey&&Object.hasOwn(changes||{},studyKey))readStudy();}
    root.chrome?.storage?.onChanged?.addListener?.(studyChanged);
    const beforePaint=fn=>root.requestAnimationFrame?root.requestAnimationFrame(fn):root.setTimeout(fn,0);
    const cancelPaint=id=>root.requestAnimationFrame?root.cancelAnimationFrame?.(id):root.clearTimeout(id);
    // A failed visit only changes the status line (and the refresh button's title): written in place, no whole render.
    function visitAgent(){
      if(destroyed||!agentController)return;
      void agentController.visit().catch(error=>{if(!destroyed){transientStatus=error?.message||'Your AI could not run.';updateStatus();}});
    }
    function sourceChange(){scheduleRender();visitAgent();}
    // (a render asked for by data or a timer, not by the student's own press: while a room is up it waits, see below)
    let sourcing=false;
    // A save made elsewhere (another side, another tab) often changes nothing Home draws. When that save alone asked for
    // the render and the page comes out word for word the same, the page that stands is kept: not parsed, not patched.
    // Every other render (a press, new Canvas data, a control the store set back) patches the page as before.
    let fullRender=true,drawnPage=null;
    function scheduleRender(options=null,saved=false){
      if(destroyed)return;
      if(!saved||options)fullRender=true;
      if(options)pendingRender={...pendingRender,...options};
      if(!sourceFrame)
        sourceFrame=beforePaint(()=>{
          sourceFrame=0;
          sourcing=true;
          try{render();}catch(error){if(!mounted&&onRenderError){root.ReserveDeveloper?.caught(error);onRenderError(error);}else throw error;}finally{sourcing=false;}
        });
    }
    function consumeSources(){if(sourceFrame)cancelPaint(sourceFrame);sourceFrame=0;}
    // While the Focus room covers the dashboard (data-ch-room="open"), everything behind it is hidden: renders wait (the
    // widgets, and with them the room, still sync), and one render brings the page up to date a moment after the room
    // has folded away, when the browser is idle. A whole-dashboard render in the middle of the room's moves was each
    // move's longest frame.
    let roomHeld=false;
    // the Help band host's height, kept current by a ResizeObserver (never read in a render), for the hold above
    let bandHeight=0,bandWatch=null,bandWatched=null;
    // (one observer for the dashboard's life, moved to each new host: never one more per page swap)
    function watchBand(host){
      if(!host||host===bandWatched||typeof root.ResizeObserver!=='function')return;
      bandWatch??=new root.ResizeObserver(entries=>{
        for(const e of entries){
          if(e.target!==bandWatched||e.target.style?.minHeight)continue;
          const h=Math.round(e.borderBoxSize?.[0]?.blockSize??e.contentRect?.height??0);
          if(h>0)bandHeight=h;
        }
      });
      if(bandWatched)bandWatch.unobserve?.(bandWatched);bandWatched=host;bandWatch.observe(host,{box:'border-box'});
    }
    function holdBand(host){
      const free=()=>{if(!destroyed&&host.isConnected)host.style.removeProperty('min-height');};
      root.setTimeout(()=>{if(typeof root.requestIdleCallback==='function')root.requestIdleCallback(free,{timeout:1000});else free();},1500);
    }
    function holdForRoom(options){
      consumeSources();if(options)pendingRender={...pendingRender,...options};
      if(!roomHeld&&typeof root.MutationObserver==='function'){
        roomHeld=true;
        const watch=new root.MutationObserver(()=>{if(container.dataset.chRoom==='open')return;watch.disconnect();roomHeld=false;
        // (once the fold and the module's settle have played out, data-ch-moving: an idle moment inside a compositor-run
        // fold came at once, and the whole render landed in the middle of the settle)
        const later=()=>{
          if(destroyed)return;
          const until=Number(container.dataset.chMoving||0)-Date.now();
          if(until>0){root.setTimeout(()=>{if(typeof root.requestIdleCallback==='function')root.requestIdleCallback(later,{timeout:1500});else later();},until+40);return;}
          scheduleRender();
        };
        if(typeof root.requestIdleCallback==='function')root.requestIdleCallback(later,{timeout:1500});else root.setTimeout(later,600);});
        watch.observe(container,{attributes:true,attributeFilter:['data-ch-room']});
      }
      // the look the room follows (Motion, light or dark) still comes through at once
      // (read from the settings alone: building the whole page's context here cost each of the room's moves a long frame)
      try{
        const ctx={s:settings()};
        ctx.theme=pageTheme(ctx.s);
        container.dataset.theme=ctx.theme;
        container.dataset.motionStyle=MOTION_STYLES.includes(ctx.s.motion)?ctx.s.motion:'gentle';
        container.toggleAttribute?.('data-calm',container.dataset.motionStyle==='off');
        container.dataset.featureMotion=enabled('motion')?'on':'off';
        container.dataset.livingArt=ctx.s.livingArt==='off'?'off':'on';
      }catch{}
      // the room only: the timer and the room's own sync (the whole board's sync cloned the store several times and worked
      // out every day and date on Home, in each press in the room)
      try{if(board?.syncRoom)board.syncRoom();else board?.sync();}catch{}
    }
    // ---- The rooms over the page: the Review deck's reading room and Grade impact's weighing room ----
    // Each is a layer of its own over the workspace column (.rd-roomlayer, in the column's grid area of .rd-shell), never
    // a page in place of Home: swapping the page styled, laid out and painted Home's ~2,700 elements and ~3,000 drawn
    // paths in one task (0.45-1.3 s at 4x CPU). The page under a room stays laid out and painted, and data-workspace and
    // its markup never change while the room is up. Once the room has grown over it, the page goes see-through and is
    // hidden from assistive technology, as under the Focus room (opacity and aria-hidden, never inert), and the room keeps
    // Tab inside itself. While a room is up the dashboard's renders wait and the room alone is redrawn; what the page
    // missed is drawn once the room has folded away, when the browser is idle. A fold is the room shrinking into its
    // module on the compositor: the page is back from its first frame, and the layer goes behind the page once the fold
    // has played and out of it when the browser is idle. A pointer resting on (or the keyboard reaching) a way in builds
    // the room ahead of time, behind the page and see-through, its drawing going in a share per frame: the press only
    // shows it.
    const ROOM_NAMES={review:'Review deck',impact:'Grade impact'},drawn=new WeakMap();
    let room=null,roomStale=false,roomFrame=0,bootRoom=null,homeAria=null;const spares=new Map(),leavingRooms=new Set();
    // where the student is, as Biscuit and the saved state see it: a room that is up is the page it used to be
    const here=()=>room?.kind==='review'?'review':room?.kind==='impact'?'grades':workspace;
    const hereCourse=()=>room?.kind==='impact'?room.course:state.courseId;
    // how long the move under way still plays (a stamp further off than any move lasts is a clock that jumped: none)
    const movingLeft=()=>{const ms=Number(container.dataset.chMoving||0)-Date.now();return ms>0&&ms<8000?ms:0;};
    // The rooms' own place in the shell (.rd-roomhost, see-through to presses, in the column's grid area), made once with
    // the page: a room put straight into the shell, or taken out of it, restyled the whole shell (its :has() rule), a
    // quarter of a second at 4x CPU in the press.
    function roomShell(make=true){
      const shell=container.querySelector(':scope > .rd-shell');
      if(!shell)return null;
      let host=shell.querySelector(':scope > .rd-roomhost');
      if(!host&&make){host=document.createElement('div');host.className='rd-roomhost';host.dataset.rdKeep='true';shell.append(host);}
      return host;
    }
    const homeColumn=()=>container.querySelector(':scope > .rd-shell > .rd-workspace');
    function roomContext(course,ctx=buildContext()){
      return {
        ...ctx,
        state:{...state,courseId:String(course)},
        workspace:'grades',
        workPage:'',
        gradeImpact,
        gradeImpactRevision:currentSnapshot.fetchedAt,
        user:currentSnapshot.user
      };
    }
    function roomMarkup(kind,course,ctx=null){
      if(kind==='review')return reviewDeck?.renderReviewDeck()||'';
      if(kind==='impact'&&gradeImpact&&root.ReserveGradeImpact?.render)
        return root.ReserveGradeImpact.render(
          ctx||roomContext(course),
          {E,icon,assignmentLink,formatDate,dueText,scoreText,gradePeriodLabel,dayKey,complete},
          gradeImpact)||
          '';
      return '';
    }
    // A room's section that is a spare or on its way out is no room to anything that looks for one (the deck's and Grade
    // impact's own code, Biscuit, the keys): the deck's loses its name, Grade impact's is marked away, until it is shown.
    function setAway(section,kind,away){
      if(!section)return;
      if(kind==='review'){
        if(away&&section.hasAttribute('data-review-deck')){section.removeAttribute('data-review-deck');section.setAttribute('data-rv-away','');}
        else if(!away&&section.hasAttribute('data-rv-away')){section.removeAttribute('data-rv-away');section.setAttribute('data-review-deck','');}
      }
      else if(away)section.setAttribute('data-gi-away','');else section.removeAttribute('data-gi-away');
    }
    const firstLeaving=shell=>shell.querySelector(':scope > .rd-roomlayer[data-state="leaving"], :scope > .rd-roomlayer[data-state="gone"]');
    function makeLayer(kind,html=''){
      const layer=document.createElement('div');layer.className='rd-roomlayer';layer.dataset.rdKeep='true';layer.dataset.room=kind;layer.dataset.state='spare';
      layer.setAttribute('role','dialog');layer.setAttribute('aria-modal','true');layer.setAttribute('aria-label',ROOM_NAMES[kind]);layer.setAttribute('aria-hidden','true');
      layer.innerHTML=html;setAway(layer.firstElementChild,kind,true);return layer;
    }
    // a drawing that goes in a share per frame (a slow frame halves the next share), unseen; finish() puts the rest in
    function fillShares(svg){
      const rest=[...(svg?.children||[])];if(rest.length<2||!root.requestAnimationFrame)return null;for(const n of rest)n.remove();
      const size=n=>(n.getElementsByTagName?.('*').length||0)+1;let share=700,last=0,stop=false;
      const step=t=>{
        if(stop)return;
        const gap=last?t-last:16;
        last=t;
        share=gap>34?Math.max(250,share/2):gap<20?Math.min(1400,share*1.25):share;
        let spent=0;
        while(rest.length&&(spent===0||spent+size(rest[0])<=share)){const n=rest.shift();spent+=size(n);svg.append(n);}
        if(rest.length)root.requestAnimationFrame(step);else stop=true;
      };
      root.requestAnimationFrame(step);
      return {finish(){stop=true;for(const n of rest.splice(0))svg.append(n);},cancel(){stop=true;rest.length=0;}};
    }
    // A layer made and put in place, out of sight. Grade impact's drawing is made for the room's size: the layer goes in
    // first and is measured the way the room measures itself, so the room is not drawn again in the frame it is shown.
    function newLayer(kind,course,shell){
      const layer=makeLayer(kind,'');shell.insertBefore(layer,firstLeaving(shell));
      if(kind==='impact')
        try{
          const top=layer.getBoundingClientRect().top,w=layer.clientWidth;
          gradeImpact.presize?.(w,Math.round(Math.min(1100,Math.max(780,(root.innerHeight||900)-Math.max(0,top)-12))));
        }catch{}
      let html='';try{html=roomMarkup(kind,course);}catch{html='';}
      const t=document.createElement('template');t.innerHTML=html;if(!t.content.firstElementChild){layer.remove();return null;}
      setAway(t.content.firstElementChild,kind,true);layer.append(t.content);drawn.set(layer,html);return layer;
    }
    function dropSpare(kind){const s=spares.get(kind);if(!s)return;spares.delete(kind);root.clearTimeout(s.timer);s.fill?.cancel();s.layer.remove();}
    function buildSpare(kind,course=''){
      if(destroyed||!mounted||room||container.dataset.chRoom||(kind==='review'?!reviewDeck:!gradeImpact))return;course=String(course||'');
      const old=spares.get(kind);
      if(old&&old.course===course&&old.layer.isConnected){
        root.clearTimeout(old.timer);
        old.timer=root.setTimeout(()=>dropSpare(kind),30000);
        if(kind==='review')reviewDeck?.prebuild?.(old.layer.firstElementChild);
        return;
      }
      dropSpare(kind);const shell=roomShell(),column=homeColumn();if(!shell||!column)return;
      const layer=newLayer(kind,course,shell),section=layer?.firstElementChild;if(!section)return;
      const fill=kind==='impact'?fillShares(section.querySelector(':scope > svg')):null;
      // the page under it becomes a layer of its own now, so hiding it and showing it again are compositor-only
      column.style.setProperty('will-change','opacity');
      spares.set(kind,{kind,course,layer,fill,timer:root.setTimeout(()=>dropSpare(kind),30000)});
      if(kind==='review')reviewDeck?.prebuild?.(section);
    }
    // While a room is up the toolbar marks its tab (the Review deck's, Grades for Grade impact) and the course rail marks
    // its course (Grade impact's), as they did when the room was a page: only those few attributes change, never
    // data-workspace or the page's markup; when the room goes, the page's own marks come back.
    // Home as a pane of the desk (Multitask) is a second Canvas Harness: its address follows the tab it shows and the course it is
    // on (content.js reads both back: ?reserve=open&workspace=<tab>&course=<id>), so the desk names the pane by that tab and
    // a saved desk or Back brings that tab and course back. Home in a tab of its own never changes its address.
    const tabShown=()=>room?(room.kind==='review'?'review':'grades'):workspace==='work'&&workPage==='assignments'?'assignments':workspace;
    let paneAt=null;
    function followTab(){
      if(root.ReserveSite?.pane?.()!==true)return;
      const course=room?.kind==='impact'?String(room.course??''):String(state.courseId??''),at='/?reserve=open&workspace='+tabShown()+(/^\d+$/.test(course)?'&course='+course:'');
      try{
        if(paneAt===null){
          const q=String(root.location.search||'');
          paneAt='/?reserve=open&workspace='+(/[?&]workspace=([^&#]*)/.exec(q)?.[1]||'work')+(/[?&]course=(\d+)(?:[&#]|$)/.test(q)?'&course='+/[?&]course=(\d+)(?:[&#]|$)/.exec(q)[1]:'');
        }
        if(at===paneAt)return;
       // (the record follows only an address that was written: a browser that will not take the page's own state back gets none)
       let done=false;try{root.history.replaceState(root.history.state,'',at);done=true;}catch{}
       if(!done){root.history.replaceState(null,'',at);}
       paneAt=at;root.ReservePaneClient?.moved?.();}catch{}
    }
    function markRoom(){
      followTab();
      const shellNow=container.querySelector(':scope > .rd-shell');if(shellNow&&shellNow.hasAttribute('data-in-room')!==!!room)shellNow.toggleAttribute('data-in-room',!!room);
      const pageTab=workspace==='work'&&workPage==='assignments'?'assignments':workspace,
        tabNow=room?(room.kind==='review'?'review':'grades'):pageTab,
        courseNow=room?.kind==='impact'?room.course:state.courseId;
      for(const tab of container.querySelector(':scope > .rd-toolbar')?.querySelectorAll('.rd-workspace-tabs .t-tab')||[]){
        const on=tab.dataset.tab===tabNow;
        if(tab.getAttribute('aria-selected')!==String(on))tab.setAttribute('aria-selected',String(on));
        setTabIndex(tab,on?0:-1);
      }
      const rail=container.querySelector(':scope > .rd-shell > .rd-course-rail');if(!rail)return;
      for(const row of rail.querySelectorAll('.rd-rail-course[data-arrange-course]')){
        const on=String(row.dataset.arrangeCourse===String(courseNow));
        if(row.getAttribute('data-selected')!==on)row.setAttribute('data-selected',on);
      }
      const all=rail.querySelector('.rd-rail-all'),pressed=String(courseNow==='all');
      if(all&&all.hasAttribute('aria-pressed')&&all.getAttribute('aria-pressed')!==pressed)all.setAttribute('aria-pressed',pressed);
    }
    // (at a room's open and fold the marks change a frame after the move's busiest frame: 13-41 ms of style at 4x CPU)
    let markFrame=0;
    function markLater(){
      if(markFrame)return;
      const go=()=>{markFrame=0;if(!destroyed)markRoom();};
      if(root.requestAnimationFrame)markFrame=root.requestAnimationFrame(()=>root.setTimeout(go,0));else go();
    }
    function hideHome(){
      const column=homeColumn();
      if(!column||!room)return;
      column.style.setProperty('opacity','0');
      if(homeAria===null)homeAria=column.getAttribute('aria-hidden')||'';
      if(column.getAttribute('aria-hidden')!=='true')column.setAttribute('aria-hidden','true');
    }
    function showHome(){
      const column=homeColumn();
      if(!column)return;
      column.style.removeProperty('opacity');
      if(homeAria!==null){if(homeAria)column.setAttribute('aria-hidden',homeAria);else column.removeAttribute('aria-hidden');homeAria=null;}
    }
    // Shown: a room grown from its module (the sheet covers the column) hides the page at once; one opened by a tab or a
    // link fades in over the page, which is hidden once it is covered.
    function openRoom(kind,course='',{fade=false}={}){
      if(destroyed)return false;course=String(course||'');
      if(room){if(room.kind===kind&&room.course===course)return true;dropRoom();}
      const shell=roomShell(),column=homeColumn();if(!shell||!column)return false;
      for(const k of [...spares.keys()])if(k!==kind||spares.get(k).course!==course||!spares.get(k).layer.isConnected)dropSpare(k);
      const spare=spares.get(kind);let layer;
      if(spare){spares.delete(kind);root.clearTimeout(spare.timer);spare.fill?.finish();layer=spare.layer;}
      else{layer=newLayer(kind,course,shell);if(!layer)return false;}
      room={kind,course,layer};column.style.setProperty('will-change','opacity');
      // (with the courses across the top the page itself scrolls: the room stands where the window is)
      if(container.dataset.courseNavigation==='topbar'){
        const r=shell.getBoundingClientRect(),top=Math.max(0,-r.top);
        layer.style.top=top+'px';
        layer.style.bottom='auto';
        layer.style.height=`calc(100dvh - ${Math.round(Math.max(0,r.top))}px)`;
      }
      setAway(layer.firstElementChild,kind,false);layer.dataset.state='open';layer.removeAttribute('aria-hidden');
      renderRoomNow(true);markLater();
      const lvl=container.dataset.featureMotion==='off'?'off':container.dataset.motionStyle||'gentle',r=room;
      if(fade&&lvl!=='off'&&layer.animate&&!root.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches){
        const a=layer.animate([{opacity:0},{opacity:1}],{duration:200,easing:'ease-out'});
        a.finished.then(()=>{if(room===r)hideHome();},()=>{});
      }
      else hideHome();
      return true;
    }
    // the room alone is redrawn (the dashboard's own renders wait while it is up)
    function scheduleRoomRender(){if(roomFrame||destroyed)return;roomFrame=beforePaint(()=>{roomFrame=0;renderRoomNow();});}
    function renderRoomNow(shown=false){
      if(roomFrame){cancelPaint(roomFrame);roomFrame=0;}
      if(destroyed||!room)return;const r=room;let html='',ctx=null;
      try{if(r.kind==='impact')ctx=roomContext(r.course);html=roomMarkup(r.kind,r.course,ctx);}catch{html='';}
      // a room that can no longer be drawn (its feature turned off, a course Grade impact cannot weigh) gives way to its page
      if(!html){
        dropRoom();
        if(r.kind==='impact'&&workspaceEnabled('grades')){savedWorkspace=null;captureCourseView();workspace='grades';switchCourse(r.course,{rememberCurrent:false});}
        render();
        return;
      }
      // (a room drawn ahead of time that is still what it would be drawn as now is only shown)
      // (the room's own redraws in place, later, make what was drawn ahead of time no guide)
      const ahead=drawn.get(r.layer);drawn.delete(r.layer);if(shown&&ahead===html){if(r.kind==='impact')gradeImpact?.ensure(ctx);return;}
      const t=document.createElement('template');t.innerHTML=html;const next=t.content.firstElementChild,section=r.layer.firstElementChild;
      if(section&&next&&section.nodeName===next.nodeName&&section.getAttribute('data-rd-key')===next.getAttribute('data-rd-key'))patchUI(section,next);else r.layer.replaceChildren(t.content);
      if(r.kind==='impact')gradeImpact?.ensure(ctx);
    }
    // The room's own way out: it folds into its module (the deck's and Grade impact's code play the fold) while the page
    // under it is back at once; the module takes in what changed in the room.
    function foldRoom(){
      if(!room)return false;const r=room;room=null;if(roomFrame){cancelPaint(roomFrame);roomFrame=0;}
      r.layer.dataset.state='leaving';r.layer.setAttribute('aria-hidden','true');setAway(r.layer.firstElementChild,r.kind,true);leavingRooms.add(r);
      showHome();markLater();
      // (a module that could not be redrawn alone waits for the page's catch-up)
      try{if(r.kind==='review'){if(reviewDeck?.redrawModule?.()===false)roomStale=true;}else gradeImpact?.redraw?.();}catch{roomStale=true;}
      const left=movingLeft;
      const behind=()=>{if(destroyed)return;const ms=left();if(ms>0){root.setTimeout(behind,ms+20);return;}r.layer.dataset.state='gone';
        const gone=()=>{r.layer.remove();leavingRooms.delete(r);catchUp();};
        if(typeof root.requestIdleCallback==='function')root.requestIdleCallback(gone,{timeout:1500});else root.setTimeout(gone,300);};
      root.setTimeout(behind,Math.max(480,left()));
      return true;
    }
    // Any other way out (another page, a course, a tab): the room is gone at once.
    function dropRoom(){
      for(const k of [...spares.keys()])dropSpare(k);
      if(!room)return false;const r=room;room=null;if(roomFrame){cancelPaint(roomFrame);roomFrame=0;}
      r.layer.remove();showHome();markRoom();catchUp();return true;
    }
    // what the page missed while a room was up, drawn once the room has folded away and the browser is idle
    function catchUp(){
      if(!roomStale||destroyed||room)return;
      const later=()=>{
        if(destroyed||room||!roomStale)return;
        const until=movingLeft();
        if(until>0||leavingRooms.size){
          root.setTimeout(()=>{if(typeof root.requestIdleCallback==='function')root.requestIdleCallback(later,{timeout:1500});else later();},Math.max(until,0)+60);
          return;
        }
        roomStale=false;
        scheduleRender();
      };
      if(typeof root.requestIdleCallback==='function')root.requestIdleCallback(later,{timeout:1500});else root.setTimeout(later,600);
    }
    function holdForRooms(){
      consumeSources();roomStale=true;
      // the look the room follows (Motion, light or dark) still comes through at once
      try{
        const s=settings();
        container.dataset.theme=pageTheme(s);
        container.dataset.motionStyle=MOTION_STYLES.includes(s.motion)?s.motion:'gentle';
        container.toggleAttribute?.('data-calm',container.dataset.motionStyle==='off');
        container.dataset.featureMotion=enabled('motion')?'on':'off';
        container.dataset.livingArt=s.livingArt==='off'?'off':'on';
      }catch{}
      scheduleRoomRender();
    }
    // A change in a room is drawn in the room; one that lands while a room folds away waits for the page's catch-up.
    function roomChanged(kind){if(room?.kind===kind){scheduleRoomRender();return;}if(leavingRooms.size){roomStale=true;catchUp();return;}scheduleRender();}
    // the room keeps Tab inside itself
    function roomTab(event){
      if(event.key!=='Tab'||!room||event.defaultPrevented||container.dataset.chRoom)return false;const target=event.composedPath?.()[0]||event.target;
      const list=[...room.layer.querySelectorAll('button,a[href],input,select,textarea,summary,[tabindex]')].filter(n=>
        n.tabIndex>=0&&!n.disabled&&!n.hidden&&!n.closest('[hidden],[inert],[aria-hidden="true"]:not(.rd-roomlayer)')&&n.getClientRects().length);
      if(!list.length)return false;const first=list[0],end=list[list.length-1],inside=room.layer.contains(target)&&list.includes(target);
      if(inside&&!(event.shiftKey?target===first:target===end))return false;
      event.preventDefault();(event.shiftKey?end:first).focus({preventScroll:true});return true;
    }
    // A press on a room that is folding away lands on what is under it (the room let presses through without a rule on
    // each of its drawn shapes: pointer-events on the room restyled all of them in the fold's first frame).
    function throughRoom(event){
      const t=event.composedPath?.()[0]||event.target,layer=t?.closest?.('.rd-roomlayer');if(!layer||layer.dataset.state==='open'||!container.contains(layer))return;
      event.stopImmediatePropagation();if(event.cancelable)event.preventDefault();if(event.type!=='click')return;
      const under=(container.getRootNode?.()?.elementsFromPoint?.(event.clientX,event.clientY)||[]).find(n=>container.contains(n)&&!n.closest?.('.rd-roomlayer:not([data-state="open"])'));
      const node=under?.closest?.('button,a[href],summary,[data-rd-action],[data-gi-action],[data-gi-band]')||under;if(!node)return;node.focus?.({preventScroll:true});node.click?.();
    }
    // A pointer resting on a way into a room, or the keyboard reaching one, builds the room ahead of time; focus never goes
    // into a room that is not up (the keyboard passes over it).
    function roomWayIn(event){
      if(destroyed)return;const t=event.composedPath?.()[0]||event.target;if(!container.contains(t))return;
      const layer=t?.closest?.('.rd-roomlayer');
      if(layer){
        if(event.type==='focusin'&&layer.dataset.state!=='open'){
          const back=event.relatedTarget&&container.contains(event.relatedTarget)&&!event.relatedTarget.closest?.('.rd-roomlayer')?event.relatedTarget:null;
          if(back)back.focus({preventScroll:true});else t.blur?.();
        }
        return;
      }
      // (not while a move plays: focus put back on the opener by a fold is no student reaching for the room)
      if(room||movingLeft()>0)return;const way=t?.closest?.('[data-rv-grow],[data-rd-action="review-deck-open"],.rd-workspace-tab[data-tab="review"],[data-gi-open]');if(!way)return;
      if(way.hasAttribute('data-gi-open'))spareLater('impact',way.getAttribute('data-gi-open'));else spareLater('review');
    }
    // (built when the browser is idle, never in the pointer's own event: a press that comes first builds the room itself)
    let spareWait=0,spareAsk=null;
    function spareLater(kind,course=''){
      spareAsk={kind,course:String(course||'')};const old=spares.get(kind);if(old&&old.course===spareAsk.course&&old.layer.isConnected){buildSpare(kind,course);return;}
      // (never while a move plays: a room growing is built when it lands, and a spare made in the middle of the grow was
      // that move's longest frame)
      if(spareWait)return;const go=()=>{spareWait=0;const ask=spareAsk;spareAsk=null;if(ask&&!destroyed&&!room&&!movingLeft())buildSpare(ask.kind,ask.course);};
      spareWait=typeof root.requestIdleCallback==='function'?root.requestIdleCallback(go,{timeout:400}):root.setTimeout(go,60);
    }
    function render(options={}){
      if(destroyed)return;if(!sourcing)fullRender=true;if(rendering){scheduleRender(options);return;}
      if(mounted&&container.dataset.chRoom==='open'&&typeof root.MutationObserver==='function'&&container.querySelector(':scope > .fr-room')){holdForRoom(options);return;}
      // While a room is up, renders asked for by data or timers wait (the room alone is redrawn) and so does everything
      // during a room's move; a press on the page around the room (the toolbar: Make it yours, Show grades) still draws
      // the page, which then stays hidden under the room, and the room after it.
      if(mounted&&room&&(sourcing||movingLeft()>0)){holdForRooms();return;}
      consumeSources();const next={...pendingRender,...options};pendingRender=null;rendering=true;
      // The clock is read before buildContext reads its own, so a moment that passes during the render is drawn
      // again on the next minute tick, never skipped (updateFreshness). A render that throws leaves no time on record.
      const started=Date.now();renderedAt=0;timeBoundary=null;
      try{renderNow(next);renderedAt=started;}finally{rendering=false;}
      // The page has drawn its answer: the film skips its next tick so the frame that shows it carries it alone (motion.js).
      motion?.answered?.();
      megaSync();
      root.ReserveDeveloper?.rendered(Date.now()-started);
      if(!mounted){mounted=true;onReady();}
      // (the page's patch takes the hiding off the column: it goes back on at once, and the room follows the page)
      if(room){homeColumn()?.style.setProperty('will-change','opacity');hideHome();markRoom();renderRoomNow();}
      // a link to the Review deck opens its room over Home once Home is drawn
      if(bootRoom&&!destroyed){const kind=bootRoom;bootRoom=null;openRoom(kind,'',{fade:true});}
      if(!destroyed)followTab();
    }
    // syncFocus
    let focusTimer=0,focusSettling=false,focusDoneUntil=0;
    const stateKey=store.owner?`reserve:dashboard:${store.owner.origin}:${store.owner.accountId}`:'';
    let savedState;
    try{if(stateKey)savedState=JSON.parse(root.sessionStorage?.getItem(stateKey)||'null');}catch{}
    const bootState=initialState||savedState||{};
    let state=Model.cleanState(bootState);
    const courseMemory=Model.createCourseMemory(bootState.courseViews),restoredView=Model.cleanCourseView(bootState,state.courseId);
    let visibleLimit=state.limit;
    let personal=store.get()||{},personalRevision=0,companionPack=null,companionKey='',companionTurn=0;
    // Tools' size (toolbox-resize.js) lives on this root and every element inherits it; written first in the first Tools
    // press, it restyled the whole page inside that press. Written here it is part of the first paint (only an open
    // Tools reads it, so nothing looks different), and Tools' own write then finds the same value.
    try{
      const R=root.ReserveToolboxResize;
      if(R?.resolveSize&&enabled('tools')&&!root.ReserveSite?.vanillaPage?.(root.location)){
        const size=R.resolveSize(personal.toolbox?.dockSize,{width:root.ReservePageWidth?.()||root.innerWidth,height:root.innerHeight});
        if(size.width>0&&size.height>0){container.style.setProperty('--rd-dock-width',size.width+'px');container.style.setProperty('--rd-dock-height',size.height+'px');}
      }
    }catch{}
    let bandFactsMemo=[null,null,null],
      normalizedCache=null,
      normalizedKey='',
      gradeVisibilityOverride=(initialState?.gradeVisibilityOverride??savedState?.gradeVisibilityOverride)===false?false:null,
      gradeSaveVersion=0;
    let selectedId=restoredView.selectedId;
    let heldDock=null,
      readerTab=restoredView.readerTab,
      customizeTab='all',
      customizeOpen=false,
      canvasNav='drawn',
      firstRunDone=null,
      customizeCourseId='all',
      customizeStatus='',
      customizeBusy=false,
      customizeDrafts={},
      readerOpen=restoredView.readerOpen,
      gradeQuery='',
      gradeLimit=40;
    let quickPackDraft='',quickPackFileName='',quickPackError='',quickPackLoading=false,quickPackRead=0;
    let pendingReaderScroll={courseId:state.courseId,id:selectedId,top:restoredView.readerScroll};
    let listPlace=null;// where the list was left for a card below it (revealReader)
    const readerLayout=typeof root.ResizeObserver==='function'?new root.ResizeObserver(()=>{if(restoreReaderScroll())remember();}):null;
    // The reader's text and a Materials page keep the wheel inside them only while they have something to scroll
    // (refresh.css, data-scrolls): a box that fits lets the page scroll under the pointer.
    const markScroll=el=>{
      const scrolls=el.scrollHeight>el.clientHeight+1&&/(auto|scroll)/.test(root.getComputedStyle?.(el)?.overflowY||'');
      if(scrolls){if(el.dataset.scrolls!=='true')el.dataset.scrolls='true';}else if(el.dataset.scrolls)delete el.dataset.scrolls;
    };
    const scrollBoxes=typeof root.ResizeObserver==='function'?new root.ResizeObserver(entries=>{for(const entry of entries)markScroll(entry.target);}):null;
    const watchScrollBoxes=()=>{
      scrollBoxes?.disconnect();
      for(const el of container.querySelectorAll?.('.rd-reader-content,.rd-material-page,.rd-thread-pane')||[]){markScroll(el);scrollBoxes?.observe(el);}
    };
    const explicitWorkspace=initialState?.workspace||savedState?.workspace;
    // Keep an unavailable saved destination until the student chooses a different workspace.
    let workspace=resolveWorkspace(explicitWorkspace==='assignments'?'work':explicitWorkspace),workPage=explicitWorkspace==='assignments'?'assignments':'home';
    // The Assignments page opens on All, Home on Up next: each page's own first view, set on the way in (a view chosen on
    // the page stays while it is open)
    const pageDefault=()=>workspace==='work'&&workPage==='assignments'?'all':'actionable';
    function fitPageMode(){if(state.day)return;if(pageDefault()==='all'&&state.mode==='actionable')state.mode='all';else if(pageDefault()!=='all'&&state.mode==='all')state.mode='actionable';}
    fitPageMode();
    // the Review deck is a room over Home, never a page of its own: a link to it opens Home with the room over it
    if(workspace==='review'){bootRoom='review';workspace='work';workPage='home';}
    let savedWorkspace=['plan','materials','hub','inbox','grades','review'].includes(explicitWorkspace)&&workspace!==explicitWorkspace?explicitWorkspace:null;
    let deckCourseRequested='';
    const headingCache={};
    let overviewMode='actionable',overviewQuery='',checkOffNotice=null,dockMenu=false;
    // New since the last look: work Canvas added and grades that came back. The mark moves when the student opens the view.
    let seenCache=null,newShown=null,seenStarted=false;
    const gradedBack=x=>!x.personal&&x.state==='graded'&&Number.isFinite(x.score);
    const seenKey=()=>'reserve:seen-work:'+String(currentSnapshot.user?.id||'');
    function readSeen(){
      if(seenCache)return seenCache;
      let v=null;
      try{v=JSON.parse(root.localStorage?.getItem(seenKey())||'null');}catch{}
      return seenCache=v&&Array.isArray(v.ids)?{ids:new Set(v.ids),graded:new Set(v.graded)}:null;
    }
    function newWorkIds(items,s){
      if(!readSeen())return [];
      const out=[];
      for(const x of items){
        const id=String(x.id);
        if(x.personal)continue;
        if(!seenCache.ids.has(id)&&!root.ReserveCore?.isComplete?.(x))out.push(id);else if(s.showGrades===true&&gradedBack(x)&&!seenCache.graded.has(id))out.push(id);
      }
      return out;
    }
    // Marks the given work seen and keeps every earlier mark (another course's, or work this refresh could not load);
    // when the record is full the new marks and the work Canvas still lists are kept first.
    function markSeen(marked,items=marked){
      const old=readSeen(),
        listed=new Set(items.map(x=>String(x.id))),
        merge=(now,before)=>[...new Set([...now,...[...before||[]].filter(id=>listed.has(id)),...(before||[])])].slice(0,3000),
        ids=merge(marked.filter(x=>!x.personal).map(x=>String(x.id)),old?.ids),
        graded=merge(marked.filter(gradedBack).map(x=>String(x.id)),old?.graded);
      seenCache={ids:new Set(ids),graded:new Set(graded)};
      try{root.localStorage?.setItem(seenKey(),JSON.stringify({ids,graded}));}catch{}
    }
    function lateCostFor(ctx){
      const item=ctx.selected;
      if(!item||item.personal||!item.dueAt||!(Date.parse(item.dueAt)<ctx.now))return null;
      const past=Model.lateHistory(ctx.items,item.courseId);
      return past?.policy?Model.lateCost(item,past.policy,ctx.now):past?.clean?{clean:true}:null;
    }
    const checkingOff=new Set();
    const selectionIds=new Set();let archiveUndo=null,archiving=false;
    // The change note (selection.css): what Canvas Harness just changed on the list and how to take it back. Its own node at the
    // dashboard's root (kept through renders, like Biscuit's layer), so it never moves the page.
    const note={entries:[],phase:'',folded:false,putBack:0,node:null,live:null,body:null,foldTimer:0,leaveTimer:0,drawn:'',bump:0,returnTo:null,count:0};
    const selectionOptions={isSelected:id=>selectionIds.has(id)};
    const contentCache=new Map();
    const drafts=new Map();
    const stepDrafts=new Map();
    let draftTimer;
    const formatters=new Map();
    const reviewDeck=root.ReserveFeatures?.enabled('review-deck')===true?
      root.ReserveReviewDeck?.create({
        container,
        store,
        getContext:()=>({...buildContext(),user:currentSnapshot.user,origin:currentSnapshot.origin}),
        onChange:()=>roomChanged('review'),
        isEnabled:()=>enabled('review-deck'),
        isSelected:()=>room?.kind==='review',
        onAuthError,
        onRoom:tab=>tab==='review'&&openRoom('review','',{fade:!container.querySelector('.rv-fly .rv-flysheet')}),
        onGrow:()=>buildSpare('review')
      }):
      null;
    const resourceClient=materialClient||(!demo?root.ReserveAPI?.createClient():null);
    const gradeImpact=root.ReserveFeatures?.enabled('grade-impact')===true?
      root.ReserveGradeImpact?.create({
        client:resourceClient,
        user:currentSnapshot.user,
        container,
        navigate:request=>gradeImpactNavigate(request),
        onChange:()=>roomChanged('impact'),
        onAuthError,
        store,
        saved:()=>personal.gradeImpact
      }):
      null;
    const feedback=enabled('grades')?
      root.ReserveFeedback?.create({
        client:resourceClient,
        user:currentSnapshot.user,
        container,
        snapshot:()=>currentSnapshot,
        onChange:()=>scheduleRender(),
        onAuthError
      })||
        null:
      null;
    const materials=enabled('materials')?
      root.ReserveMaterialsUI?.create({
        store,
        user:snapshot.user,
        client:resourceClient,
        getAssignments:()=>currentSnapshot.assignments,
        getTimeZone:()=>personal.settings?.timeZone,
        ...selectionOptions,
        onChange:sourceChange,
        onAuthError,
        onCapture:draft=>toolbox?.capture(draft,container.querySelector(':focus'))
      }):
      null;
    const courseFiles=enabled('course-files')&&store.owner?root.ReserveCourseFiles?.create({store}):null;
    const courseFileOpen=courseFiles?root.ReserveCourseFileOpen?.create({store,files:courseFiles,container}):null;
    const ownFiles=courseFiles?
      root.ReserveCourseLinksUI?.create({files:courseFiles,onChange:sourceChange,onOpen:(course,id)=>courseFileOpen?.open(course,id,container.querySelector(':focus'))}):
      null;
    const hub=enabled('course-hub')?
      root.ReserveCourseHubUI?.create({
        store,
        user:snapshot.user,
        client:resourceClient,
        ...selectionOptions,
        materials,
        ownFiles,
        getTimeZone:()=>personal.settings?.timeZone,
        onChange:sourceChange,
        onAuthError,
        onCapture:draft=>toolbox?.capture(draft,container.querySelector(':focus'))
      }):
      null;
    // (petName: the companion's name while it is typed, saved when the field is left; until then every redraw shows it)
    let customKits=[],kitName='',petName=null,kitsLoaded=false,frameWrites=Promise.resolve(),makeWrites=Promise.resolve();
    const mediaStore=store.owner&&root.ReserveMedia?root.ReserveMedia.createStore(store.owner):null;
    const mediaController=mediaStore?root.ReserveMedia.createController(container,mediaStore,{motion:()=>enabled('motion')&&settings().motion==='gentle',onError:error=>{
      customizeStatus=error.message;
      scheduleRender();
    }}):null;
    const frameController=mediaStore?root.ReserveMediaFrame?.createController(container,mediaStore,{motion:()=>enabled('motion')&&settings().motion==='gentle',onError:error=>{
      customizeStatus=error.message;
      scheduleRender();
    }}):null;
    const frameEditor=root.ReserveFrameEditor?.create(container,{read:(id,kind)=>{
      const pref=id==='theme'?settings().themeArt:id==='all'?settings().overviewArt:settings().coursePrefs?.[id];
      return pref?.[kind+'Art'];
    },save:(...args)=>{
      const task=frameWrites.catch(()=>{}).then(()=>saveFraming(...args));
      frameWrites=task;
      return task;
    },shape:frameShape,onError:error=>{customizeStatus=error.message;scheduleRender();}});
    const quickUpload=enabled('quick-pack')&&enabled('customization')&&enabled('course-art')?
      root.CanvasHarnessQuickUpload?.create({store,getCourses:()=>normalizeData(settings()).allCourses,onChange:sourceChange}):
      null;
    // What's new (whatsnew.js): grades, comments, announcements, new work and files since the last look, and the due dates
    // that moved (deadline-changes.js, PR #52), behind one button. Optional; Lite leaves it out.
    const whatsNew=enabled('deadline-changes')?root.ReserveWhatsNew?.create({container,store,onChange:sourceChange,getTimeZone:()=>settings().timeZone}):null;
    const makeOwn=enabled('customization')?
      root.ReserveMakeYourOwn?.create({
        store,
        quickPack:quickUpload?file=>uploadQuickPack(file):null,
        kitImport:file=>runKit('kit-import',{dataset:{},files:[file]}),
        onChange:sourceChange
      }):
      null;
    const preferences=root.ReserveSettingsDock?.createPreferences?.({
      store,
      look:()=>root.ReserveMakeYourOwn?.activeLook?.(makeOwn?.state,personal.settings)?.key||'',
      flush:async()=>{
      const drafts=await flushDrafts();
      if(drafts.includes(false))return false;
      return board?.flush?.();
    },onChange:sourceChange,restored:()=>{kitsLoaded=false;},calendar:()=>{
      const c=buildContext();
      return c.items.filter(item=>!root.ReserveCore.isWorkComplete(item,c.local[item.id])&&item.dueAt&&Date.parse(item.dueAt)>=Date.now()).map(item=>{
        const text=document.createElement('template');
        text.innerHTML=root.ReserveCalendar?.lines?.(item.description)??item.description??'';
        return {...item,description:text.content?.textContent||'',url:item.personal?(root.ReservePersonalWork.safeSource(item.source)?.url||CANVAS_ORIGIN+'/'):item.url};
      });
        },
    // (Canvas Harness calendar: the planner's planned days and sessions for the same file, calendar.js)
    plan:()=>{const c=buildContext();return {items:c.items,local:c.local,zone:settings().timeZone};}});
    const motion=enabled('motion')?root.ReserveMotion?.create(container):null;
    // Make it yours as a panel (a window too small for the studio) does over Split what the studio does: the page has the
    // window while it is open, so the panel is never under another side, and the sides stand again on Done (desk.css).
    function panelOverSplit(on=customizeOpen&&container.dataset.studio!=='on'){
      const html=root.document?.documentElement,classes=html?.classList;
      if(!classes?.contains||classes.contains('ch-panel')===on||on&&root.ReserveMultitaskDesk?.active!==true)return;
      classes.toggle('ch-panel',on);try{root.dispatchEvent(new root.CustomEvent('chd-desk-room'));}catch{}
    }
    const courseDock=createCourseDock(container,{save:patch=>savePersonal(data=>{Object.assign(data.settings,patch);}),menu:open=>{
      if(dockMenu===open)return;
      dockMenu=open;
      render();
    },redraw:()=>render()});
    const panelFocus=root.ReserveSettingsDock?.createPanelFocus?.(container);
    const settingsDock=root.ReserveSite?.pane?.()===true?
      null:
      root.ReserveSettingsDock?.createDock({container,store,getCustomPet:()=>makeOwn?.state.pet||companionPack,
      onOpen:()=>{if(drawerOpen())setDrawer(false,{focus:false});toolbox?.close({restoreFocus:false});customizeCourseId=state.courseId;},
      // (the kits are read again with every opening: another window may have saved one)
      onChange:open=>{customizeOpen=open;panelOverSplit();if(open)kitsLoaded=false;makeOwn?.setOpen?.(open);if(!open)preferences?.cancel();render();}
    });
    const arrange=enabled('arrange')&&(!root.ReserveFeatures||root.ReserveWorkspaceGestures?.create)?
      Arrange?.createController({container,getSettings:settings,getCourseIds:()=>normalizeData(settings()).allCourses.map(course=>String(course.id)),
      onChange:command=>command?.type==='undo'&&layoutOwed(lastLayoutPress()).some(layoutStep)?undoLayout():savePersonal(data=>{
        Arrange.change(data.settings,command);
        pinHomeCommand(data,command);
      }),
      onModeChange:open=>{
        if(open){settingsDock?.close({restoreFocus:false});toolbox?.close({restoreFocus:false});workspace='work';}
        render();
      }
    // Added Home modules (week, timer, clock, notes...) and the companion: widgets.js draws and runs them.
    }):null;
    // Home beside the PDF reader: one column of cards in the room the reader leaves (createPdfRail above)
    const pdfRail=enabled('pdf')?createPdfRail(container,{env:root,Arrange,getSettings:settings,onChange:()=>arrange?.sync()}):null;
    const board=(enabled('planner')||enabled('ai')&&enabled('tools'))?
      root.ReserveWidgets?.create({
        container,
        store,
        previewSize:(key,size)=>arrange?.previewSize?.(key,size)===true,
        getCustomPet:()=>makeOwn?.state.pet||companionPack,
        getCatalogue:packCatalogue,
        loadCatalogue:async()=>{
      await makeOwn?.loadCatalogue?.();
      return packCatalogue();
    },installed:installedCommand,studyStore,studyScope,openHelp:()=>{
      goWorkspace('work');
      render();
      helpBand?.setOpen(true);
      container.querySelector('[data-help-band]')?.scrollIntoView?.({block:'nearest'});
      return !!helpBand;
    },
    notePlan:list=>notePlanned(list),
    noteDone:ids=>noteDone(ids),
    noteAdded:list=>noteAdded(list),
    noteGone:list=>noteGone(list),
    noteUndo:list=>noteUndo(list),
    save:change=>savePersonal(change),
    rerender:()=>render(),
    getContext:()=>{
      const c=buildContext();
      return {
        ...c,
        studyAids,
        pageKind:room?room.kind==='impact'?'course':'dashboard':readerOpen?'assignment':state.courseId!=='all'?'course':'dashboard',
        biscuitData:{
          ...(firstRunDone?{firstRun:{doneAt:firstRunDone}}:{}),
          news:whatsNew?.rows?.(),
          missed:c.unsure.size,
          courseId:hereCourse(),
          itemId:!room&&readerOpen?selectedId:null,
          files:c.courses.flatMap(course=>materials?.getItems(course.id)||[]),
          pages:[...(materials?.getPages?.()||[]),...c.courses.flatMap(course=>{
        const x=hub?.getCourse(course.id);
        const raw=materials?.getCourse(course.id)?.raw;
        return [
          ...(raw?.pages||[]).map(p=>({...p,id:p.page_id||p.url||p.title,courseId:course.id})),
          ...(raw?.frontPage?[{...raw.frontPage,id:'front:'+course.id,courseId:course.id}]:[]),
          ...(raw?.syllabusBody?[{id:'syllabus:'+course.id,title:course.name+' syllabus',body:raw.syllabusBody,courseId:course.id,url:'/courses/'+course.id+'/assignments/syllabus'}]:[])
        ];
      })],
      modules:c.courses.flatMap(course=>
        (materials?.getCourse(course.id)?.raw?.modules||[]).flatMap(m=>
          [{...m,courseId:course.id,text:(m.items||[]).map(i=>i.title).join(' ')},...(m.items||[]).map(i=>({...i,courseId:course.id}))])),
      announcements:c.courses.flatMap(course=>(hub?.getCourse(course.id)?.announcements||[]).map(a=>({...a,courseId:course.id}))),
      assignmentGroups:c.courses.flatMap(course=>
        (materials?.getCourse(course.id)?.raw?.assignmentGroups||[]).map(g=>({id:String(g.id),name:String(g.name||''),courseId:String(course.id)}))),
      messages:hub?.getMessages?.()||[]
        },
      unreadAnnouncements:c.courses.reduce((n,course)=>n+(hub?.getCourse(course.id)?.announcements||[]).filter(x=>x.unread).length,0)
      };
    },
      helpers:()=>({E,icon,assignmentLink,formatDate,dueText,scoreText,gradePeriodLabel,dayKey,complete}),
      appearance:({key,value})=>saveAppearance(key,value),
      layoutPreset:({preset})=>saveLayoutPreset(preset),
      navigate:request=>navigateBiscuit(request),
      bookmark:request=>bookmarkItem(request.itemId,true),
      openCourseFile:(course,id)=>courseFileOpen?.open(course,id,container.querySelector(':focus')),preview:id=>{
        const undo=rememberBiscuitView();
        workspace='work';
        showPreview(String(id),{detail:0,target:container,preventDefault(){}});
        return {ok:true,undo};
      },
      openSettings:tab=>{
        customizeTab=tab||'all';
        settingsDock?.open();
      },
      startTick:()=>syncFocus(),
      go:tab=>goWorkspace(tab),
      closeSettings:()=>settingsDock?.close({restoreFocus:false}),
      askAI:(question,handoff)=>toolbox?.askAI(question,handoff),
      helpWith:context=>helpWithItem(context),
      studyAI:(kind,itemId)=>toolbox?.studyAI(kind,itemId),
      openAid:(key,options)=>toolbox?.openAid(key,options),
      announcements:()=>{
        const course=buildContext().courses.find(c=>(hub?.getCourse(c.id)?.announcements||[]).some(x=>x.unread));
        if(!course||!workspaceEnabled('hub'))return false;
        switchCourse(String(course.id));
        goWorkspace('hub');
        hub?.loadCourse(course.id);
        return true;
      }}):null;
    // The Planner is a workspace of its own; older entry points that asked for the week land there.
    function selectWorkspace(action,button,event={},snapshot){
        const tabMotion=event.detail>0;
        const nextWorkspace=action==='open-materials'?'materials':action==='open-hub'?'hub':['plan','materials','hub','inbox','grades','review'].includes(button.dataset.tab)?button.dataset.tab:'work';
        // The Review deck is a room over the page: its tab (or the module's way in) shows it, the room's own way out folds
        // it away, and another page closes it first.
        // (the tab: the room grows out of it on a sheet, and the sheet stays over the room until its drawing is in)
        if(nextWorkspace==='review'){
          if(room?.kind!=='review'){
            const hook=!!button?.dataset?.rvGo;
            if(!hook&&!room&&reviewDeck?.growFromTab?.())return;
            if(openRoom('review','',{fade:!hook||!container.querySelector('.rv-fly .rv-flysheet')})&&!hook)reviewDeck?.shown?.();
          }
          return;
        }
        // (the Review room still growing out of its tab is taken back: another page was chosen before it opened)
        reviewDeck?.retreat?.();
        if(room){if(button?.dataset?.rvGo&&room.kind==='review'){foldRoom();return;}dropRoom();}
        const nextPage=action==='workspace'&&nextWorkspace==='work'?(button.dataset.tab==='assignments'?'assignments':'home'):workPage;
        if(action==='workspace'&&workspace===nextWorkspace&&workPage===nextPage)return;
        const order=['home','work','assignments','plan','hub','materials','inbox','grades','review'],
          place=(w,p)=>order.indexOf(w==='work'&&p==='assignments'?'assignments':w),
          direction=place(nextWorkspace,nextPage)>=place(workspace,workPage)?1:-1;
        savedWorkspace=null;captureCourseView();workspace=nextWorkspace;workPage=nextPage;fitPageMode();if(workPage==='assignments')board?.close();
        if(workspace==='inbox')hub?.setCourse?.('all');
        if(workspace==='materials'||workspace==='hub'){
          const ctx=buildContext();
          switchCourse(button.dataset.id||
            (state.courseId==='all'?String(ctx.courses.find(course=>course.id===String(ctx.selected?.courseId))?.id||ctx.courses[0]?.id||'all'):state.courseId));
          materials?.activate(state.courseId);
          render({tabMotion,motionTarget:'.rd-workspace',direction,snapshot,resetWorkspaceScroll:true});
          if(workspace==='materials')materials?.load(state.courseId);else hub?.loadCourse(state.courseId);
        }else{render({tabMotion,motionTarget:'.rd-workspace',direction,snapshot,resetWorkspaceScroll:true});if(workspace==='inbox')hub?.loadInbox();}
        if(action!=='workspace'||!button.classList?.contains('rd-workspace-tab')){
          container.querySelector('.rd-workspace-tab[aria-selected="true"]')?.focus({preventScroll:true});
          container.querySelector('.rd-workspace-heading')?.scrollIntoView({block:'nearest',behavior:'instant'});
        }

        return;
    }
    function selectDashboardCourse(id,event={},snapshot){
        // The snapshot only reads, so an early return needs no undo.
        // A switch from deep in a long list starts the new course at its heading.
        reviewDeck?.retreat?.();if(room)dropRoom();
        if(!switchCourse(id))return;
        if(state.courseId==='all'&&!['home','grades','inbox','review'].includes(workspace))workspace='work';
        if(workspace==='inbox')hub?.setCourse?.(state.courseId);
        materials?.activate(state.courseId);
        render({tabMotion:event.detail>0,motionTarget:'.rd-workspace',motionKind:'course',snapshot});
        // (by the keyboard, and the pressed control is not on the new page, nor its like in the course list: the page's own title has the focus)
        if(event.detail===0&&
          !container.querySelector(':focus'))[...(container.querySelectorAll?.('.rd-workspace :is(h1,h2)[tabindex="-1"]')||[])].find(n=>n.getClientRects().length)?.focus({preventScroll:true});
        const heading=container.querySelector('.rd-workspace-heading, .rd-page-heading, .rd-materials-header');
        if(heading&&above(heading.getBoundingClientRect()))heading.scrollIntoView({block:'start',behavior:'instant'});
        if(workspace==='materials')materials?.load(state.courseId);if(workspace==='hub')hub?.loadCourse(state.courseId);return;
    }
    // Grade impact grows a Home module or a Grades strip into the weighing room (one course opened on Grades) and folds
    // it back. No tab motion: the room plays its own, and places focus itself (Fold on opening, the opener on folding).
    function gradeImpactNavigate({to,courseId}={}){
      const id=String(courseId??'all');if(!['room','grades','home'].includes(to)||to==='room'&&!/^\d+$/.test(id))return false;
      if(to!=='home'&&!workspaceEnabled('grades'))return false;
      // the room is a layer over the page it grew from (Home's module, a course's strip on Grades); its way back folds it
      // away over that page (a course opened on Grades itself, from the rail or a link, is still that page)
      if(to==='room'&&mounted&&openRoom('impact',id))return true;
      if(to!=='room'&&room?.kind==='impact')return foldRoom();
      if(room)dropRoom();
      savedWorkspace=null;captureCourseView();workspace=to==='home'?'work':'grades';if(to==='home')workPage='home';
      if(state.courseId!==id&&!switchCourse(id,{rememberCurrent:false}))return false;
      materials?.activate(state.courseId);render({motionTarget:'.rd-workspace',resetWorkspaceScroll:true,preserveFocus:false});return true;
    }
    function bookmarkItem(id,on){
      id=String(id);if(!buildContext().items.some(item=>String(item.id)===id))return false;
      return savePersonal(data=>{data.tasks[id]={...data.tasks[id],pinned:on===undefined?!data.tasks[id]?.pinned:on};});
    }
    function syncCompanion(){
      const A=root.ReservePetArt;
      if(!enabled('pony')||!A?.identity||!A?.hydrate||container.dataset.chLinksPending)return;
      // A theme pack may bring its own companion: it walks while that theme is in use, no scene is on and the student
      // has not chosen a companion of their own (pet-art.js themePack).
      const selected=A.identity(personal),
        scene=personal.settings?.sceneTheme,
        themeId=personal.settings?.makeYourOwn?.theme?.id,
        gift=!selected.id&&!scene&&themeId&&enabled('customization')&&makeOwn?.state.theme?.companion||null,
        key=JSON.stringify(gift?['theme',themeId,gift.name]:[selected.id,selected.name]);
      if(key===companionKey)return;
      companionKey=key;
      companionPack=null;
      const turn=++companionTurn;
      if(gift){companionPack=A.themePack?.(themeId,gift)||null;if(companionPack)scheduleRender();return;}
      if(!selected.id||A.identity(personal,makeOwn?.state.pet).pack)return;
      Promise.resolve(A.hydrate(personal,{store})).then(pack=>{
        if(destroyed||turn!==companionTurn||container.dataset.chLinksPending)return;
        if(!pack){companionKey='';return;}
        companionPack=pack;
        scheduleRender();
      }).catch(()=>{
        if(!destroyed&&turn===companionTurn)companionKey='';
      });
    }
    function packCatalogue(){
      const s=settings(),data=store.get(),P=root.ReservePacks,rows=makeOwn?.state.catalogue||Object.values(s.makeYourOwn?.installed||{}),out=rows.map(row=>{
        const options={target:state.courseId},
          current=row.kind==='course-art'&&Array.isArray(row.pieces)?
            row.pieces.some(piece=>P?.isCurrent?.(row,data,{...options,piece:piece.id,slot:piece.slot})):
            P?.isCurrent?.(row,data,options)??(row.current||['pet','theme'].includes(row.kind)&&s.makeYourOwn?.[row.kind]?.id===row.id);
        return {id:row.key||row.id,name:row.name,kind:row.kind==='feature'&&row.sceneTheme?'scene':row.kind==='course-art'?'art':row.kind,current,installed:true};
      });
      const builtins=[
        {id:'builtin:pet',name:personal.pet?.name||'Biscuit',kind:'pet',current:!s.makeYourOwn?.pet},
        ...['light','dark'].map(id=>({id:'builtin:mode:'+id,name:({light:'Light',dark:'Dark'})[id],kind:'theme',current:!s.makeYourOwn?.theme&&!s.sceneTheme&&(s.theme==='dark'?'dark':'light')===id})),
        ...['starry','sea','stars','blueprint','maple','thanksgiving','christmas','train','winter','newyear'].map(id=>
          ({
            id:'builtin:scene:'+id,
            name:({
              starry:'Starry Night',
              sea:'Under the Sea',
              stars:'Starfield',
              blueprint:'Blueprint',
              maple:'Maple Wind',
              thanksgiving:'Thanksgiving',
              christmas:'Christmas',
              train:'Soul Passage',
              winter:'Maple Frost',
              newyear:'New Year'
            })[id],
            kind:'scene',
            current:!s.makeYourOwn?.theme&&s.sceneTheme===id
          })),
        ...['studio','study','focus'].map(id=>({id:'builtin:layout:'+id,name:id[0].toUpperCase()+id.slice(1)+' layout',kind:'preset'}))
      ];
      return [...out,...builtins.filter(row=>!out.some(item=>item.kind===row.kind&&item.name.toLowerCase()===row.name.toLowerCase()))];
    }
    async function installedCommand(request={}){
      const revision=personalRevision;if(destroyed||container.dataset.chLinksPending)return {ok:false,message:'Wait for Canvas to verify this account.'};
      if(makeOwn?.loadCatalogue)await makeOwn.loadCatalogue({previews:request.action==='use'});
      if(destroyed||revision!==personalRevision||container.dataset.chLinksPending)return {ok:false,message:'Wait for Canvas to verify this account.'};
      const rows=packCatalogue(),fits=row=>!request.kind||row.kind===request.kind||request.kind==='theme'&&row.kind==='scene';
      if(request.action==='list')return {ok:true,message:rows.filter(row=>row.installed&&fits(row)).map(row=>row.name).join(', ')||'No matching packs are installed. Use Get more in Make it yours.'};
      if(request.action==='name'){
        const active=rows.filter(row=>row.current&&fits(row));
        return {ok:true,message:request.kind==='pet'?(root.ReservePetArt?.identity?.(store.get(),makeOwn?.state.pet)?.name||'Biscuit'):active.map(row=>row.name).join(', ')||'The built-in choice is active.'};
      }
      if(!enabled('customization'))return {ok:false,message:'Appearance editor is off. Turn it on in Make it yours, under Settings.'};
      const row=rows.find(row=>row.id===request.id&&fits(row));if(request.action!=='use'||!row)return {ok:false,message:'That choice is no longer installed.'};
      const builtin=async pending=>{
        const ok=await pending;
        if(ok&&typeof ok==='object'&&typeof ok.message==='string')return ok;
        return {ok:!!ok,message:ok?'Using '+row.name+'.':'Could not change '+row.name+'.'};
      };
      if(row.id==='builtin:pet')return builtin(savePersonal(data=>{data.settings.makeYourOwn.pet=null;}));
      if(row.id.startsWith('builtin:mode:')){
        if(root.ReservePacks?.useInstalled)await root.ReservePacks.useInstalled('builtin:theme',{store});
        if(destroyed||revision!==personalRevision||container.dataset.chLinksPending)return {ok:false,message:'Wait for Canvas to verify this account.'};
        return builtin(savePersonal(data=>{data.settings.makeYourOwn.theme=null;data.settings.sceneTheme='';data.settings.theme=row.id.slice(13);}));
      }
      if(row.id.startsWith('builtin:scene:'))return builtin(saveAppearance('sceneTheme',row.id.slice(14)));
      if(row.id.startsWith('builtin:layout:'))return builtin(saveLayoutPreset(row.id.slice(15)));
      const pack=makeOwn?.state.catalogue?.find(item=>(item.key||item.id)===row.id);
      if(pack?.pack?.format==='chpreset'&&pack.pack.kind==='planner'&&!makeOwn.state.week){
        customizeTab='layout';
        settingsDock?.open();
        await makeOwn.action('use',row.id);
        return {ok:true,message:'Choose a week and review '+row.name+' in Make it yours before applying it.'};
      }
      if(!root.ReservePacks?.useInstalled)return {ok:false,message:'Pack selection is unavailable. Reload Canvas Harness.'};
      await root.ReservePacks.useInstalled(row.id,{store,target:state.courseId||'all',week:makeOwn?.state.week});
      makeOwn?.sync();
      if(makeOwn?.loadCatalogue)await makeOwn.loadCatalogue();
      render();
      return {ok:true,message:'Using '+row.name+'.'};
    }
    function navigateBiscuit(request){
      /* Biscuit opens a tool in the Tools drawer; nothing of the student's changes, so there is nothing to undo */
      if(request.tool){
        const names={calculator:{graphing:'the graphing calculator',scientific:'the scientific calculator','':'the calculator'},gpa:{'':'the GPA calculator'},quick:{'':'Quick open'}}[request.tool];
        if(!names||!toolbox?.openTool)return false;
        const opened=toolbox.openTool(request.tool,{mode:request.mode,query:request.query,courseId:request.courseId});
        if(opened&&request.query)return {ok:true};
        return opened?{ok:true,message:'Opened '+(names[request.mode||'']||names[''])+' in Tools.'}:{ok:false,message:'Tools could not open here.'};
      }
      /* Biscuit opens the Review deck room, Grade impact for a course, and the Assignments views; each undo puts the page back */
      if(request.tab==='review'){
        if(!workspaceEnabled('review'))return false;
        const had=room&&room.kind!=='review'?{kind:room.kind,course:room.course}:null;
        if(room?.kind!=='review'){if(!openRoom('review','',{fade:true}))return false;reviewDeck?.shown?.();}
        return {ok:true,undo:()=>{if(room?.kind==='review')dropRoom();if(had)openRoom(had.kind,had.course,{fade:true});return true;}};
      }
      if(request.tab==='impact'&&request.courseId){
        const had=room&&room.kind!=='impact'?{kind:room.kind,course:room.course}:null;
        if(!gradeImpactNavigate({to:'room',courseId:request.courseId}))return false;
        return {ok:true,undo:()=>{if(room?.kind==='impact')dropRoom();if(had)openRoom(had.kind,had.course,{fade:true});return true;}};
      }
      if(request.tab==='assignments'&&request.view){
        const mode={next:'actionable',all:'all',week:'week',today:'today',plan:'planned',late:'overdue',tomorrow:'tomorrow',new:'new'}[request.view];
        if(!mode||!workspaceEnabled('work'))return false;
        const undo=rememberBiscuitView();
        if(room)dropRoom();
        captureCourseView();
        workspace='work';
        workPage='assignments';
        board?.close();
        readerOpen=false;
        state.mode=mode;
        state.day='';
        visibleLimit=60;
        render();
        return {ok:true,undo};
      }
      /* 4.6: Feedback for one course or all, a course's Save files, What's new, and a panel of the popup */
      if(request.tab==='feedback'&&request.courseId){
        const id=String(request.courseId),ctx=buildContext();
        if(!workspaceEnabled('grades')||id!=='all'&&!ctx.courses.some(course=>String(course.id)===id)||!feedback?.usable({...ctx,user:currentSnapshot.user,demo}))return false;
        const undo=rememberBiscuitView(),was=feedback.view();feedback.setView('feedback');switchCourse(id);selectWorkspace('open-feedback',{dataset:{tab:'grades'}});
        return {ok:true,message:'Opened Feedback'+(id==='all'?'':' for '+(ctx.courses.find(course=>String(course.id)===id)?.shortName||'this course'))+'.',undo:()=>{feedback.setView(was);return undo();}};
      }
      if(request.tab==='save-files'){
        const id=request.courseId?String(request.courseId):'';if(!workspaceEnabled('materials')||id&&!buildContext().courses.some(course=>String(course.id)===id))return false;
        const undo=rememberBiscuitView();if(workspace!=='materials'||id&&id!==state.courseId)selectWorkspace('open-materials',{dataset:id?{id}:{}});
        const at=state.courseId,name=buildContext().courses.find(course=>String(course.id)===at)?.shortName||'this course';
        return showSaveFiles(at,!!id).then(found=>({ok:true,undo,message:found?'Opened Save files.':'No files to save in '+name+' yet.'}));
      }
      if(request.tab==='whats-new'){if(!whatsNew)return false;whatsNew.open(container.querySelector('.rd-toolbar [data-rd-action="deadline-changes"]')||undefined);return {ok:true};}
      if(request.tab==='alerts'||request.tab==='popup')return openPopupPanel(request.tab==='alerts'?'alerts':request.panel);
      const tab={planner:'plan',messages:'inbox','course-hub':'hub',assignments:'work',home:'work',materials:'materials',grades:'grades'}[request.tab];
      if(!request.courseId&&!tab||tab&&!workspaceEnabled(tab))return false;
      if(request.courseId&&!buildContext().courses.some(course=>String(course.id)===String(request.courseId)))return false;
      const undo=rememberBiscuitView();
      // (one course's grades: the Grades page, on that course)
      if(request.courseId&&request.tab==='grades')return gradeImpactNavigate({to:'grades',courseId:request.courseId})===false?false:{ok:true,undo};
      // (one course's hub, wherever its announcements are asked for)
      if(request.courseId&&request.tab==='course-hub'){selectWorkspace('open-hub',{dataset:{id:String(request.courseId)}});return {ok:true,undo};}
      if(request.courseId&&request.tab==='materials'){selectWorkspace('open-materials',{dataset:{id:String(request.courseId)}});return {ok:true,undo};}
      if(request.courseId)selectDashboardCourse(String(request.courseId));else selectWorkspace('workspace',{dataset:{tab:{planner:'plan',messages:'inbox','course-hub':'hub'}[request.tab]||request.tab}});
      return {ok:true,undo};
    }
    // Save files stands in the head of a course's shelf, once its materials are in: pressed when the course was named, else marked.
    // False when the shelf is in and has nothing to save.
    async function showSaveFiles(id,press){
      try{await Promise.race([materials?.load(id),new Promise(resolve=>setTimeout(resolve,8000))]);}catch{}
      for(let i=0;i<8&&!destroyed&&workspace==='materials'&&state.courseId===id;i++){
        const button=container.querySelector('[data-zip-act="open"][data-course="'+id+'"]');
        if(button?.getClientRects().length){
          button.scrollIntoView?.({block:'center',behavior:'instant'});
          if(press&&button.getAttribute('aria-expanded')!=='true'&&button.getAttribute('aria-disabled')!=='true')button.click();
          else{button.setAttribute('data-biscuit-point','');setTimeout(()=>button.removeAttribute('data-biscuit-point'),2600);}
          return true;
        }
        await new Promise(resolve=>setTimeout(resolve,150));
      }
      return false;
    }
    // The extension's popup, on one of its panels (market-worker.js). A browser that does not let a page open it: the way there, in words.
    async function openPopupPanel(panel){
      const name=root.ReserveBiscuitAnswer?.popupName?.(panel);
      try{const reply=await root.chrome.runtime.sendMessage({type:'open-popup',panel:panel||'main'});if(reply?.ok===true)return {ok:true};}catch{}
      return {ok:false,message:'Open the Canvas Harness extension popup'+(name?' and choose '+name:'')+'.'};
    }
    function rememberBiscuitView(){
      const before={
        state:JSON.parse(JSON.stringify(state)),
        workspace,
        workPage,
        selectedId,
        readerTab,
        readerOpen,
        visibleLimit,
        savedWorkspace,
        pendingReaderScroll,
        top:container.querySelector('.rd-workspace')?.scrollTop||0
      };
      return ()=>{
        state=before.state;
        workspace=before.workspace;
        workPage=before.workPage;
        selectedId=before.selectedId;
        readerTab=before.readerTab;
        readerOpen=before.readerOpen;
        visibleLimit=before.visibleLimit;
        savedWorkspace=before.savedWorkspace;
        pendingReaderScroll=before.pendingReaderScroll;
        if(workspace==='inbox')hub?.setCourse?.(state.courseId);
        materials?.activate(state.courseId);
        render();
        const node=container.querySelector('.rd-workspace');
        if(node)node.scrollTop=before.top;
        return true;
      };
    }

    function goWorkspace(tab){
      if(!workspaceEnabled(tab))return;
      if(tab==='review'){if(room?.kind!=='review'&&openRoom('review','',{fade:true}))reviewDeck?.shown?.();return;}
      reviewDeck?.retreat?.();
      if(room)dropRoom();
      savedWorkspace=null;
      if(destroyed||workspace===tab&&(tab!=='work'||workPage==='home'))return;
      captureCourseView();
      workspace=tab;
      if(tab==='work')workPage='home';
      fitPageMode();
      render({motionTarget:'.rd-workspace'});
      container.querySelector('.rd-workspace-tab[aria-selected="true"]')?.focus({preventScroll:true});
    }
    const aiContext=()=>{
      if(destroyed)return null;
      const ctx=buildContext();
      return {
        ...ctx,
        agentAssignments:currentSnapshot.assignments,
        agentCourses:currentSnapshot.courses,
        courseId:hereCourse(),
        aiAssignmentId:!room&&workspace==='work'&&readerOpen?selectedId:null,
        aiSelectedIds:selectionIds.size?[...selectionIds].slice(0,30):undefined,
        biscuitContext:board?.biscuitContext?.(),
        pageKind:room?here():readerOpen?readerTab==='plan'?'notes':'assignment':workspace,
        now:Date.now(),
        aiResources:ctx.courses.map(c=>materials?.getCourse(c.id)?.raw).filter(Boolean),
        aiUpdates:ctx.courses.map(c=>({courseId:c.id,announcements:hub?.getCourse(c.id)?.announcements||[]}))};
    };
    if(enabled('ai')&&enabled('tools'))agentController=root.CanvasHarnessAgentClient?.ensure({getContext:aiContext,store,client:resourceClient,user:snapshot.user,demo})||null;
    const toolbox=enabled('tools')?root.ReserveToolbox?.create({container,store,materials,aiConfig:{client:resourceClient,user:snapshot.user,demo},getContext:aiContext,
      onDockChange:({open,collapsed})=>{
        if(open)settingsDock?.close({restoreFocus:false});
        container.dataset.toolbox=open?(collapsed?'collapsed':'open'):'closed';
        container.getRootNode?.()?.host?.toggleAttribute('data-reserve-tools',open);
      },
      onNavigate:next=>{
        if(!workspaceEnabled(next))return;savedWorkspace=null;
        captureCourseView();workspace=next;
        if(['hub','materials'].includes(next)&&state.courseId==='all'){
          const ctx=buildContext();
          switchCourse(String(ctx.courses.find(course=>course.id===String(ctx.selected?.courseId))?.id||ctx.courses[0]?.id||'all'));
        }
        materials?.activate(state.courseId);render();
        if(next==='materials')materials?.load(state.courseId);if(next==='hub')hub?.loadCourse(state.courseId);if(next==='inbox')hub?.loadInbox();
      },
      onPreview:id=>{
        captureCourseView();
        workspace='work';
        const item=buildContext().items.find(x=>x.id===id);
        if(item&&state.courseId!=='all'&&state.courseId!==String(item.courseId))switchCourse('all');
        readerOpen=false;
        showPreview(id,{detail:0});
      },
      onPlanner:options=>openPlanner(options),
      getPet:()=>board?.petHere?.()||null,
      onPet:()=>board?.askPet?.(),
      onRefresh:()=>runRefresh({reportError:true}),
      onCustomize:()=>settingsDock?.open()
    // A running focus session turns "your week" into Home, where its card lives,
    }):null;
    // for the toolbar button and the Tools dock (Quick open's Planner) alike.
    function openPlanner(options){
      if(options?.page==='week'&&!enabled('planner')||options?.page==='grades'&&!enabled('grades')||options?.page==='settings'&&!enabled('customization'))return;
      if(options?.page==='week'&&root.ReservePlannerUI){goWorkspace('plan');return;}
      onPlanner({...options,...(options?.page==='week'&&personal.focus?.endsAt?{page:'home'}:{}),hideGrades:settings().showGrades!==true});
    }

    // Graphics: the student's choice, or what suits the machine. Every level draws the same page; lower ones leave out detail.
    function graphicsLevel(){const saved=personal.settings?.graphics;return ['low','medium','high','xhigh'].includes(saved)?saved:enabled('motion')&&root.ReserveMotion?.art?.weakMachine?'medium':'high';}
    function settings(){
      return {
        ...personal.settings,
        graphics:graphicsLevel(),
        graphicsPlan:root.ReserveCustomization?.graphicsPlan?.(graphicsLevel(),personal.settings?.graphicsDetail)||{},
        ...(gradeVisibilityOverride===null?{}:{showGrades:gradeVisibilityOverride}),
        ...(!enabled('grades')?{showGrades:false}:{}),
        ...(!enabled('motion')?{motion:'off',livingArt:'off'}:{}),
        ...(!enabled('course-hub')?{showCourseInformation:false}:{}),
        ...(!enabled('course-art')&&!(enabled('scene-themes')&&['starry','sea','stars','blueprint','maple','thanksgiving','christmas','train','winter','newyear'].includes(personal.settings.sceneTheme))?
          {courseCardStyle:'rounded',showCourseIcons:false}:
          {})
      };
    }

    // Saved dark/system preferences render in the original light palette.
    // Course drawings retain their authored colors.
    // Dark only when chosen in Make it yours (never from the system). 'system' from older saves is light.
    function effectiveTheme(s){
      const wanted=s.theme==='dark'?'dark':'light',colors=makeOwn?.state.theme?.colors,adjusted=s.makeYourOwn?.adjustments?.['pack:'+s.makeYourOwn?.theme?.id]?.colors;
      return colors&&!colors[wanted]&&!adjusted?.[wanted]?(colors.light?'light':'dark'):wanted;
    }
    // A scene painted only by day keeps its page light whatever Light or Dark says, so nothing on it is drawn for a dark page.
    function pageTheme(s){return ['maple','winter','christmas','thanksgiving'].includes(s.sceneTheme)&&enabled('scene-themes')&&root.ReserveSceneThemes?'light':effectiveTheme(s);}
    // ARTWORK AT NIGHT (dark theme): 0-49 the drawings are chalk on the dark page (brightest at 0), 50-100 they stay on
    // paper, dimmed (least at 100). Sets data-night and the numbers refresh.css reads; light mode carries none of it, nor
    // does a scene that is painted only by day: its page stays light whatever the setting, and chalk would be lost on it.
    const DAY_SCENES=['maple','winter','christmas','thanksgiving'];let dayScene=false;
    function applyNight(value){
      const v=Math.max(0,Math.min(100,Math.round(Number(value)||0))),style=container.style;
      if(container.dataset.theme!=='dark'||dayScene){
        delete container.dataset.night;
        for(const name of ['--rd-chalk','--rd-night-wash','--rd-night-b'])if(style.getPropertyValue?.(name)!=='')style.removeProperty?.(name);
        return;
      }
      const mix=(a,b,k)=>'#'+[0,2,4].map(i=>Math.round(parseInt(a.slice(1+i,3+i),16)*(1-k)+parseInt(b.slice(1+i,3+i),16)*k).toString(16).padStart(2,'0')).join('');
      if(v<50){const k=v/50;setData('night','chalk');setVar('--rd-chalk',mix('#D2C8B2','#8C8474',k));setVar('--rd-night-wash',String(+(0.78-0.2*k).toFixed(3)));}
      else{const k=(v-50)/50;const b=0.46+0.24*k;setData('night','paper');setVar('--rd-chalk','#A89F8C');setVar('--rd-night-b',String(+b.toFixed(3)));}
    }

    let sceneActive=false;

    function validColor(value,fallback){
      return /^#[0-9a-f]{6}$/i.test(value||'')?value:fallback;
    }

    let railTimer=0,railRetry=false,railSelectionFrame=0,railTop='',railBelow='',railDirty=true,railSignature='',railNodes=[],railStatusInline=true;
    const railWatched=new Set(),railSizes=new WeakMap();
    function queueRail(){
      if(destroyed)return;
      railDirty=true;
      if(railRetry&&railTimer){root.clearTimeout(railTimer);railTimer=0;}
      railRetry=false;
      if(!railTimer)railTimer=root.setTimeout(()=>{railTimer=0;measureRail();keepFocusVisible();sheetCover();},0);
    }
    // The rail fills the screen below the toolbar and Appearance panel, so measure
    // again whenever they or .rd resize: accordion frames, rewrapping, late fonts or
    // sheets, a revealed host. Always after the frame, so the write can never resize
    // an observed box inside its own callback.
    const railLayout=typeof root.ResizeObserver==='function'?new root.ResizeObserver(entries=>{
      if(destroyed)return;
      let changed=false;
      for(const entry of entries){
        const box=entry.borderBoxSize?.[0]||entry.borderBoxSize,
          size=[box?.inlineSize??entry.contentRect?.width,box?.blockSize??entry.contentRect?.height].join(','),
          old=railSizes.get(entry.target);
        if(old!==size){railSizes.set(entry.target,size);changed=true;}
      }
      if(changed)queueRail();
    }):null;
    function watchRail(){
      const nodes=[container.querySelector('.rd-course-rail'),container.querySelector('.rd-shell'),container.querySelector('.rd-shell > .rd-workspace')];
      if(nodes.some((node,i)=>node!==railNodes[i])){railNodes=nodes;railDirty=true;}
      if(!railLayout)return;
      const next=new Set([container,...(container.querySelectorAll?.('.rd-toolbar,.rd-appearance,.rd-shell,.rd-workspace,.rd-course-rail,.rd-course-name,.rd-rail-text,.rd-status')||[])]);
      for(let node=container.parentElement||container.getRootNode?.()?.host;node?.nodeType===1;node=node.parentElement||node.getRootNode?.()?.host)next.add(node);
      for(const node of railWatched)if(!next.has(node)){railLayout.unobserve?.(node);railWatched.delete(node);}
      for(const node of next)if(!railWatched.has(node)){railWatched.add(node);railLayout.observe(node);}
    }
    const railAncestors=typeof root.MutationObserver==='function'?new root.MutationObserver(records=>{
      if(records.some(record=>record.attributeName!=='class'||(record.oldValue||'').replace(/\breserve-fit\b/g,'').trim()!==(record.target.getAttribute('class')||'').replace(/\breserve-fit\b/g,'').trim()))
        queueRail();
    }):null;
    // THE BAR MEASURES ITSELF. refresh.css gives the command bar's words up at fixed widths: steps set for one
    // bar on one computer. A bar can hold more (Split, Due, Changes, a running clock) and another computer draws the
    // same words wider, so the bar also measures: while its tools would pass its edge it takes the next step
    // (data-fit="1 2 ..": refresh.css, "the bar measures itself"). Words fold first (steps 1 to 7); only then do the
    // clock's buttons and Due leave (8 to 10). The tabs' words are the widest thing on the bar, so step 7 can free far
    // more than was missing: while only words are folded, each earlier word that fits again is given back, the last one
    // folded first. Fitted after every render, when the bar's width changes, when a thing in it appears or goes (the
    // clock, Split, an open list), when a mark on its host shows or hides one of its buttons (a side of Split) and when the
    // page's fonts arrive: always before the frame is painted. Its writes change
    // what is inside the bar, never the bar's own box, so the observers cannot call each other.
    const BAR_STEPS=11,BAR_WORDS=8;let barNodes=[],barFitted='';
    const barWatch=typeof root.ResizeObserver==='function'?new root.ResizeObserver(()=>fitBar()):null;
    const barChanges=typeof root.MutationObserver==='function'?new root.MutationObserver(()=>fitBar()):null;
    const barFonts=()=>fitBar(true);
    function fitBar(again=false){
      if(destroyed)return;
      const bar=container.querySelector('.rd-toolbar'),tools=bar?.querySelector(':scope > .rd-tools')||null,tabs=bar?.querySelector(':scope > .rd-workspace-tabs')||null;
      // (a render may keep the bar and draw its tools or tabs again: each of the three is watched as it is now)
      const parts=[bar||null,tools,tabs];
      if(parts.some((node,i)=>node!==barNodes[i])){
        barWatch?.disconnect();barChanges?.disconnect();barNodes=parts;barFitted='';
        if(bar)barWatch?.observe(bar);
        if(tools)barChanges?.observe(tools,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['hidden','style','aria-expanded']});
        if(tabs)barChanges?.observe(tabs,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['hidden']});
        // (in a side of Split a mark on the host shows Make it yours, and another sets the side's own row: both come late,
        // from outside, with nothing in the bar changed)
        const host=container.getRootNode?.()?.host;if(bar&&host)barChanges?.observe(host,{attributes:true,attributeFilter:['data-chd-studio','data-chd-side']});
      }
      if(!bar||!tools||!bar.clientWidth)return;
      // The row as it stands: the bar's width, the tools' and the tabs' boxes, where the first tool stands and the last one ends,
      // how wide the tools are together, the steps taken. (In a side of Split the box is the whole row and the first tool stands at
      // its start whatever is on it: a clock that came pushed the last tools off the side, and the row seemed not to have changed.)
      // (the search field is not in it: on a tab without it its room is kept on the bar, refresh.css "the same on every tab")
      const shown=()=>Array.prototype.filter.call(tools.children,node=>node.offsetWidth>0),first=()=>shown()[0]||null;
      const ends=()=>{
        const row=shown();
        return row.length?[Math.round(row[row.length-1].getBoundingClientRect().right),row.reduce((sum,node)=>sum+node.offsetWidth,0)]:[];
      };
      const stands=()=>[bar.clientWidth,tools.offsetLeft,tools.offsetWidth,tabs?.offsetWidth||0,first()?.offsetLeft||0,...ends(),bar.getAttribute('data-fit')||''].join(' ');
      // (exactly as the last fit left it: a clock counting down, a render that changed nothing on the bar)
      if(!again&&barFitted&&stands()===barFitted)return;
      const right=parseFloat(root.getComputedStyle?.(bar)?.paddingRight)||0,taken=new Set();
      const write=()=>{
        const value=[...taken].sort((a,b)=>a-b).join(' ');
        if(!value){if(bar.hasAttribute('data-fit'))bar.removeAttribute('data-fit');}else if(bar.getAttribute('data-fit')!==value)bar.setAttribute('data-fit',value);
      };
      // The tools pass the bar's right edge (the wide row), or stand out of their own box on its left (the phone row
      // packs them to the right, so what does not fit leaves on that side). In a side of Split the tools' box is the bar's
      // whole row, spread from end to end: what does not fit there stands past its right (a running clock pushed the
      // light and dark switch and Make it yours off the side).
      const over=()=>{
        if(tools.offsetLeft+tools.offsetWidth>bar.clientWidth-right+1)return true;
        const row=shown();if(!row.length)return false;const box=tools.getBoundingClientRect();
        return row[0].getBoundingClientRect().left<box.left-1||row[row.length-1].getBoundingClientRect().right>box.right+1;
      };
      write();
      let last=0;for(let step=1;step<=BAR_STEPS&&over();step++){taken.add(last=step);write();}
      if(last>1&&last<=BAR_WORDS)for(let step=last-1;step>=1;step--){taken.delete(step);write();if(over()){taken.add(step);write();}}
      barFitted=stands();
    }
    // THE REVIEW DRAWER ON THE ROOT. While the Review deck's card files are open the dock steps aside
    // and the page's corner mark hides (refresh.css). That was asked of the root with :has(), which made Chrome re-check
    // the root, and restyle the whole page, for every node any animation put into it. The root now carries it itself:
    // the same test as that :has() (a Review room whose data-rv-drawer is neither false nor empty), kept by an observer
    // whatever draws the room (the dashboard, the room layer, a fold).
    const drawerMark=()=>{if(destroyed)return;const open=Array.from(container.querySelectorAll?.('.rv-room')||[]).some(n=>{const v=n.getAttribute?.('data-rv-drawer');return v!=='false'&&v!=='';});
      if(open!==(container.dataset.rvDrawer==='open')){if(open)container.dataset.rvDrawer='open';else delete container.dataset.rvDrawer;}};
    const drawerWatch=typeof root.MutationObserver==='function'?new root.MutationObserver(drawerMark):null;
    drawerWatch?.observe?.(container,{subtree:true,childList:true,attributes:true,attributeFilter:['data-rv-drawer']});
    if(railAncestors)
      for(let node=container.parentElement||container.getRootNode?.()?.host;node?.nodeType===1;node=node.parentElement||node.getRootNode?.()?.host)
        railAncestors.observe(node,{attributes:true,attributeOldValue:true,childList:true,attributeFilter:['class','style','hidden']});
    // Phones: the open reader sheet (refresh.css section 16) covers the workspace below the command bar.
    root.addEventListener?.('resize',queueRail);document.fonts?.addEventListener?.('loadingdone',queueRail);document.fonts?.addEventListener?.('loadingdone',barFonts);
    // What it covers is inert, so Tab never lands behind it; the sheet stays non-modal (the bar above it,
    // Esc and Back to list still work). Every render and every resize past 600px sets or clears it (patchUI
    // strips attributes the markup does not carry, so it is re-applied after each patch).
    function sheetCover(){
      const workspaceNode=container.querySelector?.('.rd-workspace');if(!workspaceNode?.children)return;
      const covered=!destroyed&&readerOpen&&workspace==='work'&&sheet()&&!!workspaceNode.querySelector?.('.rd-information > .rd-reader'),nodes=[];
      for(const node of workspaceNode.children){
        if(!node.classList?.contains('rd-main')){nodes.push(node);continue;}
        for(const part of node.children||[]){
          if(!part.classList?.contains('rd-information')){nodes.push(part);continue;}
          for(const piece of part.children||[])if(!piece.classList?.contains('rd-reader'))nodes.push(piece);
        }
      }
      for(const node of nodes){const has=node.hasAttribute?.('inert');if(covered){if(!has)node.setAttribute?.('inert','');}else if(has!==false)node.removeAttribute?.('inert');}
    }
    // Wide and narrow layouts each show their own copy of the course-information
    // header; when a resize or zoom hides the focused copy, focus follows to the shown one.
    // The browser drops focus from a copy that becomes display:none before any
    // callback runs, so remember the header control that last had focus and
    // forget it when focus leaves it on purpose (Tab, or a click while visible).
    let headerFocus=null;
    const onHeaderFocusin=event=>{headerFocus=event.target?.closest?.('.rd-deck-header')?event.target:null;};
    const onHeaderFocusout=event=>{if(event.target===headerFocus&&event.target.getClientRects?.().length)headerFocus=null;};
    function keepFocusVisible(){
      const lost=headerFocus,active=container.getRootNode?.()?.activeElement,header=lost?.closest?.('.rd-deck-header');
      if(!header||!lost.isConnected||(active&&active!==lost)||lost.getClientRects().length)return;
      const controls=el=>Array.from(el.querySelectorAll('a[href],button')),twin=Array.from(container.querySelectorAll('.rd-deck-header')).find(el=>el!==header&&el.getClientRects().length);
      if(twin)controls(twin)[controls(header).indexOf(lost)]?.focus({preventScroll:true});
    }
    function normalizeData(s){
      if(normalizedCache)return normalizedCache;
      const order=Array.isArray(s.courseOrder)?s.courseOrder.map(String):[];
      const prefs=s.coursePrefs&&typeof s.coursePrefs==='object'?s.coursePrefs:{};
      // Hidden by hand, or not a class (name tools, counseling groups) and never shown by hand (ReserveCore.hiddenCourseIds).
      const normalized=(currentSnapshot.courses||[]).map((raw,index)=>
        ({...C.normalizeCourse(raw),defaultView:raw.default_view||raw.defaultView||'',_index:index})).filter(course=>
        /^\d+$/.test(course.id));
      const hidden=C.hiddenCourseIds(normalized,s);
      normalized.sort((a,b)=>{
        const ai=order.indexOf(a.id),bi=order.indexOf(b.id);
        return (ai<0?order.length+a._index:ai)-(bi<0?order.length+b._index:bi);
      });
      const allCourses=normalized.map((course,index)=>{
        // ownColor: the student chose this colour (it tints the paint of the row's frame); the default goes by the course's
        // Canvas order, so moving a course never repaints it or the ones it passes.
        const pref=prefs[course.id]||{};
        // Short labels come from the Canvas name; a student's own name is shown as typed.
        const color=validColor(pref.color,COURSE_COLORS[(course._index??index)%COURSE_COLORS.length]),ownColor=validColor(pref.color,'')!=='';
        // A leading subject ("English: …") leads the line under the title ("Subject · Teacher").
        // (a stored name that is Canvas's own name again is no name of the student's: C.courseOwnName)
        const label=C.courseLabel?.(course.name)||{title:course.name,teacher:'',sub:'',tag:'',subject:''},
          custom=C.courseOwnName?C.courseOwnName(pref.name,[course.name,course.nickname]):(pref.name||'');
        const extra=value=>custom&&value&&String(custom).toLowerCase().includes(value.toLowerCase())?'':value;
        return {
          ...course,
          name:custom||course.name,
          originalName:course.name,
          shortName:custom||label.title||course.name,
          subject:extra(label.subject||''),
          teacher:extra(label.teacher),
          sub:extra(label.sub),
          tag:label.tag,
          courseSearch:[course.name,course.code].filter(Boolean).join(' '),
          color,
          ownColor,
          image:safeCourseImage(pref.image)||safeCourseImage(course.image),
          artPrefs:{...s.themeArt,...pref},
          artMotion:enabled('motion')&&s.motion==='gentle'&&s.livingArt!=='off'
        };
      });
      const courseMap=new Map(allCourses.map(course=>[course.id,course]));
      const courses=allCourses.filter(course=>!hidden.has(course.id));
      const items=(currentSnapshot.assignments||[]).map(raw=>{
        const courseId=String(raw?.course_id??raw?.courseId??'');
        const course=courseMap.get(courseId);
        if(!course||hidden.has(courseId))return null;
        return {...C.normalizeAssignment(raw,course),courseSearch:course.courseSearch};
      // Search keeps the full Canvas name (teacher, cohort) even after a rename.
      }).filter(Boolean);
      items.push(...(root.ReservePersonalWork?.normalize(personal,courses)||[]).map(item=>
        ({...item,courseSearch:courseMap.get(String(item.courseId))?.courseSearch||''})));
      normalizedKey=workKey(personal);
      return normalizedCache={courses,allCourses,courseMap,items};
    }

    // Canvas's menu bar choice (canvas-nav.js): shown in Make it yours, changed there or in the popup.
    const NAV_CHOICES=['drawn','shown','top','original'];
    function navChanged(changes,area){
      const next=area==='local'?changes?.['reserve:canvasNav']?.newValue:undefined;
      if(next===undefined)return;
      const value=NAV_CHOICES.includes(next)?next:'drawn';
      if(value!==canvasNav){canvasNav=value;if(customizeOpen&&!destroyed)sourceChange();}
    }
    // Canvas's pages in the dark (dark-pages.js keeps the choice): a change made elsewhere redraws an open panel
    let darkShown=root.ReserveDarkPages?.value?.();
    // (Grade impact draws from a made-up grade while Screen sharing is on: drawn again when that is switched)
    const sharingOff=root.ReserveDemoMode?.changed?.(()=>{if(!destroyed&&gradeImpact)roomChanged('impact');});
    const darkOff=root.ReserveDarkPages?.subscribe?.(value=>{if(value===darkShown)return;darkShown=value;if(customizeOpen&&!destroyed)sourceChange();});
    try{
      root.chrome?.storage?.local?.get?.('reserve:canvasNav')?.then?.(saved=>navChanged({'reserve:canvasNav':{newValue:saved?.['reserve:canvasNav']??'drawn'}},'local'))?.catch?.(()=>{});
      root.chrome?.storage?.onChanged?.addListener?.(navChanged);
    }catch{}
    // When the first week began: the first run's Keep writes it on this device (first-run-studio.js), on a new install
    // only and after this page has mounted, so it is read once here and then followed. Biscuit's first-week lines count from it
    // (getContext's biscuitData.firstRun); it is never written to the account record or a backup.
    function firstRunChanged(changes,area){
      if(area!=='local'||!Object.hasOwn(changes||{},'reserve:first-run-done'))return;
      const at=changes['reserve:first-run-done']?.newValue?.at;
      firstRunDone=Number.isFinite(at)?at:null;
    }
    try{
      root.chrome?.storage?.local?.get?.('reserve:first-run-done')?.then?.(saved=>{
        if(firstRunDone===null)firstRunChanged({'reserve:first-run-done':{newValue:saved?.['reserve:first-run-done']}},'local');
      })?.catch?.(()=>{});
      root.chrome?.storage?.onChanged?.addListener?.(firstRunChanged);
    }catch{}
    // (4.2) Soul Passage is a megapack (megapack engine 1): its pictures and data come down from the Market; the worker
    // fetches them (megapack.js). Make it yours shows where they are from the worker's answer to megapack-state: asked when
    // Scenes opens and twice a second while files come down, never while the panel is shut (megaSync, after every render).
    // A press on the choice sends megapack-get; a failed download is said on the status line a failed Market add uses.
    const Mega=enabled('scene-themes')&&root.ReserveMakeYourOwn?.megapack||null;
    let mega=null,megaPace=2,megaSight={land:'',time:''},megaTimer=0,megaTurn=0,megaLooked=false,megaSaid='',megaBusy=false,megaSince=-Infinity;
    const megaPercent=()=>mega?.state==='getting'&&mega.total>0?Math.max(0,Math.min(100,Math.floor(mega.done/mega.total*100))):0;
    const megaShape=v=>!v?'':v.state==='getting'?'getting':v.state==='here'?(v.bundled?'packaged':'here'):'none';
    function megaLooking(){
      if(!Mega||!customizeOpen||!enabled('customization')||destroyed)return false;
      const tab={all:'look',art:'courses',features:'settings'}[customizeTab]||customizeTab||'look';
      // (the scenes, Soul Passage among them, are on Scenes since 4.2)
      return tab==='scenes';
    }
    function megaView(){return Mega?{...(mega||{}),pace:megaPace,land:megaSight.land,time:megaSight.time,busy:megaBusy}:null;}
    // the panel alone is drawn again when the choice changes shape (focus stays on Soul Passage); while the line fills,
    // only the line and the name move
    function megaRedraw(){
      if(!customizeOpen||destroyed)return;const held=!!container.querySelector('.cz-mega:focus,.cz-mega :focus');
      if(!renderPanel()){scheduleRender();return;}
      if(held&&
        !container.querySelector('.cz-mega:focus,.cz-mega :focus'))(container.querySelector('button.cz-mega')||container.querySelector('input[data-setting="sceneTheme"][value="train"]'))?.focus({
          preventScroll:true
        });
    }
    function megaPaint(){
      const el=container.querySelector('.cz-mega[data-mp="getting"]');if(!el)return;const p=megaPercent();
      el.querySelector('.mp-line')?.style.setProperty('--mp-p',String(p));if(p>=100)el.setAttribute('data-mp-full','');
      // (its name carries the number, but is not rewritten while it has focus: a screen reader is not told every step)
      if(!el.matches(':focus'))el.setAttribute('aria-label','Soul Passage, '+p+' percent');
    }
    function megaTake(next){
      if(!next||destroyed)return;const was=mega;
      // (a download asked for here a moment ago may not have written its progress yet: "none" then is not believed for 3 s)
      if(next.state==='none'&&was?.state==='getting'&&Date.now()-megaSince<3000){
        root.clearTimeout(megaTimer);
        megaTimer=megaLooking()?root.setTimeout(()=>{megaTimer=0;void megaAsk();},500):0;
        return;
      }
      mega={state:next.state,done:Number(next.done)||0,total:Number(next.total)||0,bundled:next.bundled===true,reason:next.reason||'',at:next.at||0};
      // a failed download goes back to "not on this computer"; its reason is said once
      if(mega.state==='failed'&&mega.reason){const said=mega.at+'|'+mega.reason;if(said!==megaSaid){megaSaid=said;makeOwn?.say?.(mega.reason);}}
      if(megaShape(was)!==megaShape(mega))megaRedraw();else if(mega.state==='getting')megaPaint();
      root.clearTimeout(megaTimer);megaTimer=0;
      if(mega.state==='getting'&&megaLooking())megaTimer=root.setTimeout(()=>{megaTimer=0;void megaAsk();},500);
    }
    async function megaAsk(){
      if(!Mega||destroyed)return;const turn=++megaTurn;root.clearTimeout(megaTimer);megaTimer=0;
      const next=await Mega.state();if(destroyed||turn!==megaTurn)return;megaTake(next);
    }
    function megaSync(){
      const looking=megaLooking();if(looking&&!megaLooked)void megaAsk();
      if(!looking&&megaLooked){root.clearTimeout(megaTimer);megaTimer=0;megaTurn++;}
      megaLooked=looking;
    }
    async function megaGet(){
      if(!Mega||megaBusy||mega?.state==='getting'||container.dataset.chLinksPending)return;
      makeOwn?.say?.('');megaTake({state:'getting',done:0,total:0});megaSince=Date.now();
      const reply=await Mega.get(store.owner);if(destroyed)return;
      if(!reply||reply.ok!==true){megaSince=-Infinity;megaTake({state:'failed',reason:reply?.reason||'Could not reach the Market.',at:Date.now()});return;}
      megaSince=Date.now();void megaAsk();
    }
    // Remove: the files and their record go (the worker); every account wearing the scene goes to none
    async function megaRemove(){
      if(!Mega||megaBusy||container.dataset.chLinksPending)return;megaBusy=true;megaRedraw();let said='';
      try{const reply=await Mega.remove();said=!reply||reply.ok!==true?reply?.reason||'Could not remove Soul Passage.':'Removed';}
      finally{megaBusy=false;if(!destroyed){await megaAsk();if(!destroyed){makeOwn?.say?.(said);megaRedraw();}}}
    }
    // A scene asked for by name while its files are not here: the worker starts the download (it puts the scene on when it
    // ends) and the answer says so; when they are here after all, saveAppearance goes on as before (megaPass)
    let megaPass=false;
    const megaWanted=value=>!!Mega&&value===Mega.scene&&!megaPass&&mega?.state!=='here';
    function megaChoose(value){
      const again=()=>{megaPass=true;try{return saveAppearance('sceneTheme',value);}finally{megaPass=false;}};
      return Mega.choose(value,{owner:store.owner}).then(result=>{
        if(destroyed)return false;if(!result)return again();
        if(result.state==='getting'&&mega?.state!=='getting'){megaSince=Date.now();megaTake({state:'getting',done:0,total:0});}return result;
      },again);
    }
    // Adjust (Make it yours > Look > Use from Soul Passage): the speed is written where the scene hears it (it moves the lever and
    // the ride itself); the land and the light write the scene's own record of them, reserve:train-preview (the scene hears it at once)
    function megaSpeed(n){if(Mega?.speed(n))megaPace=n;}
    function megaAdjust(kind,value){
      if(!Mega)return;if(kind==='pace'){megaSpeed(Number(value));return;}
      if(!['land','time'].includes(kind))return;const next={...megaSight,[kind]:value};megaSight=Mega.sight(Mega.view(next.land,next.time));
    }
    // Reset ("Reset to how it came" and the choice's Reset chip, make-reset): the parts back as they came, Cruise, Today and Now
    function megaResetLook(){megaSpeed(Mega.cruise);if(megaSight.land||megaSight.time){Mega.view('','');megaSight={land:'',time:''};}}
    function megaResetting(id){if(!Mega||!id)return false;const s=settings();return id===Mega.look||s.sceneTheme===Mega.scene&&id===lookSelection(s).key;}
    function megaChanged(changes,area){
      if(area!=='local'||!Mega||!changes||destroyed)return;
      if(Object.hasOwn(changes,Mega.pace)){
        const n=Number(changes[Mega.pace].newValue);
        megaPace=Number.isInteger(n)&&n>=0&&n<=3?n:Mega.cruise;
        if(customizeOpen)scheduleRender();
      }
      if(Object.hasOwn(changes,Mega.preview)){megaSight=Mega.sight(changes[Mega.preview].newValue);if(customizeOpen)scheduleRender();}
      // the record came or went (a download ended, Remove from another page): asked again while Look shows, else noted
      if(Object.hasOwn(changes,Mega.key)){if(megaLooking())void megaAsk();else if(mega)mega={...mega,state:changes[Mega.key].newValue||mega.bundled?'here':'none',done:0,total:0};}
    }
    if(Mega){
      try{
        root.chrome?.storage?.local?.get?.([Mega.pace,Mega.preview])?.then?.(saved=>
          megaChanged({[Mega.pace]:{newValue:saved?.[Mega.pace]},[Mega.preview]:{newValue:saved?.[Mega.preview]}},'local'))?.catch?.(()=>{});
        root.chrome?.storage?.onChanged?.addListener?.(megaChanged);
      }catch{}
      // a first guess from this page alone (the engine: packaged, here or none), so the picker opens in its right shape
      try{
        Promise.resolve(root.ReserveSceneThemes?.megapack?.(Mega.scene)).then(at=>{
          if(destroyed||mega||!['packaged','here','none'].includes(at))return;
          mega={state:at==='none'?'none':'here',done:0,total:0,bundled:at==='packaged',reason:'',at:0};
          if(customizeOpen)scheduleRender();
        }).catch(()=>{});
      }catch{}
    }
    function buildContext(){
      const s=settings();
      const {courses,allCourses,courseMap,items}=normalizeData(s);
      // (a painted theme deals its pictures by this: one course, one picture, whatever is hidden or moved)
      const known=allCourses.map(course=>String(course.id)).filter(id=>/^\d+$/.test(id)).sort((x,y)=>x.length-y.length||(x<y?-1:1)).join(',');
      if(container.getAttribute?.('data-courses-known')!==known)container.setAttribute?.('data-courses-known',known);
      courseMemory.prune(courses.map(course=>course.id));
      if(state.courseId!=='all'&&!courses.some(x=>x.id===state.courseId))switchCourse('all',{rememberCurrent:false});
      const now=Date.now();
      const local=personal.tasks||{};
      // The New view only lives while it is open: a saved or restored view never comes back to it.
      if(state.mode==='new'&&!newShown)state.mode='actionable';if(state.mode!=='new')newShown=null;
      const newIds=newWorkIds(items,s),
        workCourse=state.courseId==='all'?null:new Map(items.map(x=>[String(x.id),String(x.courseId)])),
        here=id=>!workCourse||workCourse.get(String(id))===state.courseId;
      if(!seenStarted&&!readSeen()&&items.length&&currentSnapshot.partial!==true&&!demo){seenStarted=true;markSeen(items);}
      const filtered=Model.filterAssignments(items,{...state,now,timeZone:s.timeZone,local,prioritizePins:false,newIds:newShown||new Set(newIds)});
      // The New view moves the mark for what it shows: the chosen course's work only, so other courses' new work stays new.
      if(state.mode==='new'&&newShown?.size&&filtered.items.some(x=>newIds.includes(String(x.id))))markSeen(items.filter(x=>here(x.id)),items);
      const palette=pageTheme(s)==='dark'?DARK_ACCENTS:ACCENTS;
      const accent=/^#[\da-f]{6}$/i.test(s.accent)?s.accent:palette[s.accent]||palette.clay;
      const retained=readerOpen?items.find(x=>x.id===selectedId&&x.personal&&(state.courseId==='all'||state.courseId===x.courseId)):null;
      const selected=retained||filtered.items.find(x=>x.id===selectedId)||filtered.items[0]||null;
      if(workspace==='work'&&selectedId!==(selected?.id||null)){selectedId=selected?.id||null;readerTab=selected?.personal?'plan':'details';readerOpen=false;}
      // Rail badges and the heading summary reuse the Up next rules, so every
      const insights=Work.insights(items,local,{now,timeZone:s.timeZone,courseId:state.courseId});
      // number matches the list a student sees after choosing it.
      // (4.2: the greeting reads the same counts, and two more: open work gone overdue today or yesterday,
      // and an open test, quiz or exam due tomorrow; home-bits.js greeting)
      const courseLoad=new Map(),glance={overdue:0,today:0,tomorrow:0,slipped:0,testTomorrow:0},Bits=root.ReserveHomeBits||(typeof module==='object'&&module.exports?require('./home-bits.js'):null);
      for(const item of Model.filterAssignments(items,{mode:'actionable',courseId:'all',now,timeZone:s.timeZone,local}).items){
        const id=String(item.courseId),due=dateMs(item.dueAt),load=courseLoad.get(id)||{open:0,overdue:0,next:null,then:null};
        // The rail's two earliest items come from the same list, so they agree with the count.
        load.open++;if(due!==null&&due<now)load.overdue++;courseLoad.set(id,load);
        const sooner=other=>!other||due!==null&&(dateMs(other.dueAt)??Infinity)>due;
        if(sooner(load.next)){load.then=load.next;load.next=item;}else if(sooner(load.then))load.then=item;
        if(due===null||(state.courseId!=='all'&&state.courseId!==id))continue;
        const distance=dayDistance(due,now,s.timeZone);
        if(due<now)glance.overdue++;if(distance===0)glance.today++;if(distance===1)glance.tomorrow++;
        if(due<now&&distance!==null&&distance>=-1)glance.slipped++;if(distance===1&&Bits?.isTest(item))glance.testTomorrow++;
      }
      const overviewItems=workspace==='home'?Model.filterAssignments(items,{mode:overviewMode,query:overviewQuery,courseId:'all',now,timeZone:s.timeZone,local}).items:[];
      // Each view filter shows the count its list would show once chosen (the same rules, the same search).
      const deckCourse=courses.find(course=>course.id===(state.courseId==='all'?String(selected?.courseId||''):state.courseId))||courses[0]||null;
      const modeCounts=workspace==='work'?Object.fromEntries([...(workPage==='assignments'?['all']:[]),'actionable','today','week','planned'].map(mode=>
          [mode,mode===state.mode&&!state.day?filtered.items.length:Model.filterAssignments(items,{...state,mode,day:'',now,timeZone:s.timeZone,local}).items.length])):
        {};
      return {
        newWorkIds:newIds,
        newCount:[...(state.mode==='new'&&newShown||newIds)].filter(here).length,
        machineNotice:enabled('motion')&&root.ReserveMotion?.art?.weakMachine===true&&enabled('customization')&&!personal.settings?.graphics&&!personal.settings?.graphicsTold,
        dockMenu,
        dockState:courseDock.view(),
        s,
        courses,
        allCourses,
        courseMap,
        items,
        filtered,
        now,
        accent,
        local,
        deadlineChanges:whatsNew?.summary(courses),
        resourcePins:personal.resourcePins||[],
        insights,
        courseLoad,
        unsure:unsureCourses(),
        glance,
        modeCounts,
        unread:hub?.unreadCount?.()||0,
        selected,
        deckCourse,
        overviewItems,
        overviewMode,
        overviewQuery,
        checkOffNotice,
        selectionIds,
        archiveUndo,
        archiving,
        theme:pageTheme(s),
        focusClock:C.focusClock?.(personal.focus,now)||''
      };
    }

    // Every course row in the rail is as tall as the tallest one's content (refresh.css section 3:
    // flex-basis --rd-rail-row-h, growing by equal shares of any spare height), so a course whose name
    // wraps ("Subject: Example Course") sets the rhythm instead of standing out.
    // A row's content is what its course button holds, top-aligned: measured from the button's top to its
    // lowest child, so the row's own (grown) height never feeds back. offsetTop/offsetHeight are layout
    // coordinates: bounding client rects include the scale/translation of active rail-drag and FLIP motion,
    // which would temporarily corrupt the shared row height. Only write when the natural height changes.
    let railRowH='';
    function railRows(rail,css,top){
      const rows=rail?.querySelectorAll?.(':scope > .rd-rail-course');if(destroyed||!rows?.length||!root.getComputedStyle)return false;
      // Both the button and its children may be static-positioned under the row; their offsetParent can
      const px=(style,...names)=>names.reduce((sum,name)=>sum+(parseFloat(style[name])||0),0);let tallest=0;
      // be the row instead of the button. Accumulate offsets to the layout root and subtract them.
      const offsets=new Map(),layoutTop=node=>{
        if(offsets.has(node))return offsets.get(node);
        let top=0;
        for(let part=node;part;part=part.offsetParent){const y=part.offsetTop;if(!Number.isFinite(y))return null;top+=y;}
        offsets.set(node,top);
        return top;
      };
      for(const row of rows){
        const button=row.querySelector('.rd-course-name');if(!button?.getClientRects?.().length)continue;
        const rs=css(row),bs=css(button),top=layoutTop(button);if(top===null)continue;let bottom=top;
        for(const child of button.children){const cs=css(child);if(cs.position==='absolute'||!child.getClientRects().length)continue;
          const y=layoutTop(child),height=child.offsetHeight;if(y!==null&&Number.isFinite(height))bottom=Math.max(bottom,y+height+(parseFloat(cs.marginBottom)||0));}
        // A course set's rail inset (course-sets.js, --rd-set-inset: padding that keeps its text off its frame's drawing)
        // is that row's own: it never sets the height the rows share, nor whether they share one. The row holds it
        // itself (its floor is its own content, scripts/course-sets.cjs railCss).
        const content=bottom-top+px(bs,'paddingBottom','borderBottomWidth')-(parseFloat(bs.getPropertyValue?.('--rd-set-inset'))||0);
        tallest=Math.max(tallest,rs.boxSizing==='border-box'?content+px(rs,'paddingTop','paddingBottom','borderTopWidth','borderBottomWidth'):content);
      }
      // Rows share one height only while they all fit on the first screen. When they cannot, each row keeps
      if(!tallest)return false;
      // its own height ('auto'), so one long course name does not make every course tall and push the rest
      // out of view. Only content heights, the window and the rail's other rows are read: never the rows'
      // own (grown) height, so the choice cannot feed back into itself.
      const railStyle=css(rail);let others=0,gaps=0;
      for(const child of Array.from(rail.children||[])){
        if(child.matches?.('.rd-rail-course')){gaps+=px(css(child),'marginTop','marginBottom');continue;}
        if(child.getClientRects?.().length&&css(child).position!=='absolute')others+=child.offsetHeight||0;
      }
      const view=root.innerHeight||0,room=view-Math.min(parseFloat(top)||150,view*.45)-18-px(railStyle,'paddingTop','paddingBottom','borderTopWidth','borderBottomWidth')-others-12-gaps;
      return !view||Math.ceil(tallest)*rows.length<=room?Math.ceil(tallest)+'px':'auto';
    }
    // After a render settles, record the rail column's page offset on .rd (render
    // never patches its own style) so the course rows can fill the first screen.
    // A hidden host has no boxes and a loading rail is not yet a flex column:
    // neither is measured (a 0 or partial offset would stick); retry briefly.
    function measureRail(tries=0,syncSelection=true){
      // One read phase; even Canvas's document class waits until every style and box has been read.
      if(destroyed||!railDirty)return;if(railTimer)root.clearTimeout(railTimer);railTimer=0;railRetry=false;railDirty=false;
      const styles=new Map(),css=node=>{if(!styles.has(node))styles.set(node,root.getComputedStyle(node));return styles.get(node);};
      const fitted=['dock','topbar'].includes(container.dataset.courseNavigation),
        column=container.querySelector?.('.rd-shell > .rd-workspace'),
        fits=!!column&&typeof root.getComputedStyle==='function'&&(/(auto|scroll)/.test(css(column)?.overflowY||'')||fitted&&css(column)?.overflowY==='hidden'),
        classes=root.document?.documentElement?.classList;
      const rail=container.querySelector('.rd-shell .rd-course-rail'),display=rail&&typeof root.getComputedStyle==='function'?css(rail).display:'none';
      // (a side of Split hides the list of courses but its page still scrolls inside the window: measured from the shell)
      const hidden=!fitted&&fits&&display==='none',shell=fitted||hidden,anchor=shell?container.querySelector('.rd-shell'):rail;
      const status=container.querySelector('.rd-status');railStatusInline=!!status&&(typeof root.getComputedStyle!=='function'||css(status).position!=='absolute');
      let top='',rowHeight=false,below='',retry=false;
      if(anchor&&(shell||display!=='none')&&typeof anchor.getClientRects==='function'){
        if(!anchor.getClientRects().length||!shell&&display!=='flex')retry=true;
        else{
          top=Math.max(0,Math.round((shell?anchor:anchor.parentElement).getBoundingClientRect().top+(root.scrollY||0)))+'px';if(!shell)rowHeight=railRows(rail,css,top);
          const edge=(node,...sides)=>{const style=css(node);return sides.reduce((sum,side)=>sum+(parseFloat(style[side])||0),0);};
          let height=railStatusInline?status.getBoundingClientRect().height+edge(status,'marginTop','marginBottom'):0;
          for(let node=container;node?.nodeType===1;node=node.parentElement||node.getRootNode?.()?.host)height+=edge(node,'paddingBottom','borderBottomWidth','marginBottom');
          below=Math.ceil(height)+'px';
        }
      }
      // Writes never repeat for an unchanged value, and cannot interrupt the read phase.
      if(classes?.contains?.('reserve-fit')!==fits)root.document?.documentElement?.classList?.toggle?.('reserve-fit',fits);
      // ('auto' is written as no value: inside the max() of a row's floor (refresh.css) the word would void the whole floor)
      const rowsChanged=!!rowHeight&&rowHeight!==railRowH;if(rowsChanged){railRowH=rowHeight;container.style.setProperty('--rd-rail-row-h',rowHeight==='auto'?'':rowHeight);}
      if(top&&top!==railTop)container.style.setProperty('--rd-rail-top',railTop=top);
      if(status&&below&&below!==railBelow)container.style.setProperty('--rd-status-h',railBelow=below);
      // Ordinary renders leave a pending hidden/loading retry alone; only that retry or an invalidation reads again.
      if(rowsChanged&&syncSelection&&!railSelectionFrame)railSelectionFrame=beforePaint(()=>{railSelectionFrame=0;if(!destroyed)motion?.syncTabs(false);});
      if(retry&&tries<20){railRetry=true;railTimer=root.setTimeout(()=>{railTimer=0;railRetry=false;railDirty=true;measureRail(tries+1);},100);}
    }

    function readingContent(item){
      if(!item?.description)return {html:'',links:[]};
      if(contentCache.has(item.id))return contentCache.get(item.id);
      const sourceTemplate=document.createElement('template'),evidence=new Map();sourceTemplate.innerHTML=item.description;
      for(const anchor of sourceTemplate.content.querySelectorAll('a[href]')){
        try{
          const url=new URL(anchor.getAttribute('href'),CANVAS_ORIGIN+'/');
          if(url.username||url.password||!['https:','http:'].includes(url.protocol))continue;
          const names=['download','data-filename','data-file-name','data-pdf-name','title','aria-label'].map(name=>anchor.getAttribute(name)).concat(anchor.textContent.trim()),
            filename=names.find(name=>/\.pdf$/i.test(String(name||'').trim())),
            mime=['type','data-content-type','data-mime-type','data-mime','data-pdf-mime'].some(name=>/^application\/pdf(?:\s*;|$)/i.test(String(anchor.getAttribute(name)||'').trim())),
            download=anchor.hasAttribute('download')||
              ['title','aria-label'].map(name=>anchor.getAttribute(name)).concat(anchor.textContent).some(label=>/^\s*download(?:\s|$)/i.test(String(label||'')))||
              /(?:^|[\s_-])download(?:[\s_-]|$)/i.test(anchor.getAttribute('class')||'');
          const records=evidence.get(url.href)||[];
          records.push({name:filename||names.find(name=>String(name||'').trim())||'',pdf:!!filename||mime,download});
          evidence.set(url.href,records);
        }catch{}
      }
      const html=U.safeRichHTML(item.description);
      const template=document.createElement('template');template.innerHTML=html;
      const urls=new Set(),links=[];
      for(const anchor of template.content.querySelectorAll('a[href]')){
        try{
          const url=new URL(anchor.getAttribute('href'));
          if(url.username||url.password||!['https:','http:'].includes(url.protocol))continue;
          const source=evidence.get(url.href)?.shift(),
            label=anchor.textContent.trim()||url.pathname.split('/').filter(Boolean).pop()||url.hostname,
            file=url.origin===CANVAS_ORIGIN&&url.pathname.match(/^\/(?:courses\/(\d+)\/)?files\/(\d+)(?:\/(?:download|preview))?\/?$/),
            courseId=file?.[1]||String(item.courseId||''),
            pdf=file&&/^\d+$/.test(courseId)&&(source?.pdf||/\.pdf$/i.test(label))?{fileId:file[2],courseId,name:source?.name||label}:null;
          if(source?.download)anchor.setAttribute('data-pdf-download','true');
          if(pdf)for(const [name,value] of [['file-id',pdf.fileId],['course-id',pdf.courseId],['name',pdf.name],['mime','application/pdf']])anchor.setAttribute('data-pdf-'+name,value);
          if(urls.has(url.href)||links.length>=12)continue;
          urls.add(url.href);
          links.push({url:url.href,label,...(source?.download?{download:true}:{}),...(pdf?{pdf}:{})});
        }catch{}
      }
      // A stand-alone attachment paragraph is represented once in Linked materials.
      for(const paragraph of template.content.querySelectorAll('p')){
        const anchors=paragraph.querySelectorAll('a[href]');
        if(anchors.length===1&&urls.has(anchors[0].getAttribute('href'))&&paragraph.textContent.trim()===anchors[0].textContent.trim())paragraph.remove();
      }
      const content={html:template.innerHTML,links};contentCache.set(item.id,content);return content;
    }

    function formatDate(value,timeZone,options){
      const ms=dateMs(value);
      if(ms===null)return 'No due date';
      try{
        const key=JSON.stringify([timeZone,options]);
        if(!formatters.has(key))formatters.set(key,new Intl.DateTimeFormat('en-US',{timeZone:timeZone||'America/New_York',...options}));
        return formatters.get(key).format(new Date(ms));
      }
      catch{return new Intl.DateTimeFormat('en-US',options).format(new Date(ms));}
    }

    // One answer per instant and zone (bounded, as ReserveCore.dayKey; the map is the module's DAY_KEYS: a render can run
    // before this line): a render asks for many items' days, and each answer built a JSON key and formatted a date
    // (~13 ms of opening Tools at 2x CPU).
    function dayKey(value,timeZone){
      const ms=dateMs(value);if(ms===null)return null;
      const memo=String(timeZone)+'|'+ms;let key=DAY_KEYS.get(memo);
      if(key===undefined){
        key=formatDate(value,timeZone,{year:'numeric',month:'2-digit',day:'2-digit'}).replace(/(\d{2})\/(\d{2})\/(\d{4})/,'$3-$1-$2');
        if(DAY_KEYS.size>=5000)DAY_KEYS.clear();
        DAY_KEYS.set(memo,key);
      }
      return key;
    }

    function dayDistance(value,now,timeZone){
      const due=dayKey(value,timeZone),today=dayKey(now,timeZone);
      if(!due||!today)return null;
      return Math.round((Date.parse(`${due}T12:00:00Z`)-Date.parse(`${today}T12:00:00Z`))/DAY);
    }

    function dueText(item,ctx){
      const due=dateMs(item.dueAt);
      if(due===null)return 'No due date';
      const diff=dayDistance(due,ctx.now,ctx.s.timeZone);
      const time=formatDate(due,ctx.s.timeZone,{hour:'numeric',minute:'2-digit'});
      const olderYear=dayKey(due,ctx.s.timeZone)?.slice(0,4)!==dayKey(ctx.now,ctx.s.timeZone)?.slice(0,4);
      const date=formatDate(due,ctx.s.timeZone,{month:'short',day:'numeric',...(olderYear?{year:'numeric'}:{})});
      if(!C.isWorkComplete(item,ctx.local[item.id])&&due<ctx.now)return `Overdue · ${date}, ${time}`;
      if(diff===0)return `Today · ${time}`;
      if(diff===1)return `Tomorrow · ${time}`;
      return `${date} · ${time}`;
    }

    function scoreText(course){
      if(course.hideFinalGrades||course.scoreScope==='hidden')return '—';
      if(Number.isFinite(course.score))return `${new Intl.NumberFormat('en-US',{maximumFractionDigits:2}).format(course.score)}%`;
      return course.grade||'—';
    }

    function icon(name){return typeof root.ReserveIcon==='function'?root.ReserveIcon(name,'rd-icon'):'';}

    // The courses whose work did not come this time, as the notice names them: what is due in them is not known, so no part of
    // the page may say that nothing is due. (One that Canvas refuses has nothing to wait for.)
    function unsureCourses(){
      const errors=currentSnapshot.partial===true&&Array.isArray(currentSnapshot.errors)?currentSnapshot.errors:[];
      return new Set(errors.filter(e=>e?.kept!==true&&!/^(?:403|404)$/.test(String(e?.code||''))).map(e=>String(e?.courseId)));
    }

    function renderWarning(){
      const saveWarning=transientStatus.startsWith('Could not save:')?`<div class="rd-warning" role="alert"><span>${E(transientStatus)} ${drafts.size?'Your text is kept here.':'Your work has not been changed. Try the action again.'}</span>${drafts.size?'<button type="button" class="rd-button" data-rd-action="retry-save">Retry save</button>':''}</div>`:'';
      if(currentSnapshot.partial!==true)return saveWarning;
      // (a course that did not load but whose work still stands as it was today, api.js keepUnread, is not spoken of)
      const all=Array.isArray(currentSnapshot.errors)?currentSnapshot.errors:[],errors=all.filter(error=>error?.kept!==true);
      if(all.length&&!errors.length)return saveWarning;
      const names=errors.map(error=>error?.courseName).filter(Boolean).slice(0,3);
      return saveWarning+`<div class="rd-warning" role="note">${icon('warning')}<div><strong>Some Canvas data is incomplete.</strong><span>${errors.length} course${errors.length===1?'':'s'} did not fully load${names.length?`: ${E(names.join(', '))}`:''}. Refresh when Canvas is available.</span></div></div>`;
    }

    function captureCourseView(){
      const previous=courseMemory.recall(state.courseId),reader=container.querySelector('.rd-reader'),content=reader?.querySelector('.rd-reader-content');
      const same=container.dataset.courseId===state.courseId&&reader?.dataset.id===selectedId&&content?.getClientRects().length;
      const pending=pendingReaderScroll?.courseId===state.courseId&&pendingReaderScroll.id===selectedId?pendingReaderScroll:null;
      courseMemory.remember(state.courseId,{
        ...state,
        limit:visibleLimit,
        selectedId,
        readerTab,
        readerOpen,
        readerScroll:pending?pending.top:same?content.scrollTop:previous.selectedId===selectedId?previous.readerScroll:0
      });
    }
    function restoreReaderScroll(){
      if(destroyed||workspace!=='work'||!pendingReaderScroll)return false;
      if(pendingReaderScroll.courseId!==state.courseId||pendingReaderScroll.id!==selectedId){pendingReaderScroll=null;return false;}
      // First mount may precede stylesheet loading or Canvas revealing the host.
      const reader=container.querySelector('.rd-reader-content');
      // Keep the requested position until the pane has a real, styled layout.
      if(!reader?.getClientRects().length||!root.getComputedStyle(container).getPropertyValue('--rd-line').trim())return false;
      reader.scrollTop=pendingReaderScroll.top;pendingReaderScroll=null;
      readerLayout?.disconnect();return true;
    }
    function switchCourse(id,{rememberCurrent=true}={}){
      id=String(id);if(id===state.courseId)return false;
      if(id!=='all'&&!normalizeData(settings()).courses.some(course=>course.id===id))return false;
      if(rememberCurrent)captureCourseView();
      const next=courseMemory.recall(id,{...state,courseId:id,query:'',limit:60});
      state=Model.cleanState(next);fitPageMode();visibleLimit=next.limit;selectedId=next.selectedId;readerTab=next.readerTab;readerOpen=next.readerOpen;
      pendingReaderScroll={courseId:id,id:selectedId,top:next.readerScroll};return true;
    }
    function navigationState(preserveDisabled=false){
      captureCourseView();
      return {
        ...courseMemory.recall(state.courseId),
        ...(room?.kind==='impact'?{courseId:room.course}:{}),
        workspace:preserveDisabled&&savedWorkspace?savedWorkspace:room?here():workspace==='work'&&workPage==='assignments'?'assignments':workspace,
        overviewVersion:1,
        courseViews:courseMemory.serialize(),
        gradeVisibilityOverride:gradeVisibilityOverride===false?false:undefined
      };
    }
    function remember(){
      state=Model.cleanState({...state,limit:visibleLimit});
      // (Home in a pane of the desk never keeps its place: this tab's site storage is the top page's too, which would
      //  come back on the pane's page and course)
      try{if(stateKey&&root.ReserveSite?.pane?.()!==true)root.sessionStorage?.setItem(stateKey,JSON.stringify(navigationState(true)));}catch{}
    }

    // The view's arguments. The panel-only form (renderPanel) leaves out the page's own HTML parts, which it never shows.
    function viewArgs(ctx,assignmentContent,panel=false){
      return {
        ...ctx,
        lateCost:lateCostFor(ctx),
        state,
        workspace,
        workPage:workspace==='work'?workPage:'',
        gradeImpact,
        gradeImpactRevision:currentSnapshot.fetchedAt,
        feedback,
        reviewDeck,
        reviewDeckHTML:!panel&&workspace==='review'?reviewDeck?.renderReviewDeck()||'':'',
        gradeQuery,
        gradeLimit,
        arrangeOpen:!!arrange?.active(),
        boardEditing:!!board?.editing(),
        planUI:board?.planUI()||{},
        customizeTab,
        canvasNav,
        personal:{focus:personal.focus,pet:personal.pet,toolbox:personal.toolbox},
        studyAids,
        hasLayoutUndo:!!ctx.s.workspaceUndo,
        deckHeader:!panel&&workspace==='work'?hub?.renderDeckHeader?.(ctx.deckCourse,{arrange:enabled('arrange')})||'':'',
        deckContent:!panel&&workspace==='work'?hub?.renderDeck?.(ctx.deckCourse,{header:false})||'':'',
        hubContent:panel?'':workspace==='hub'?hub?.renderHub(ctx.courseMap.get(state.courseId),{sharedHeading:true}):workspace==='inbox'?hub?.renderInbox(ctx.courses):'',
        materialLibrary:!panel&&workspace==='materials'?materials?.renderLibrary(ctx.courseMap.get(state.courseId),{sharedHeading:true}):'',
        relatedMaterials:panel?'':materials?.renderRelated(ctx.selected,assignmentContent.links)||'',
        readerTab,
        customizeOpen,
        customizeCourseId,
        customizeStatus,
        customizeBusy,
        artUndo:artUndo(),
        kitUndo:!!kitOwed(),
        petUndo:{routine:!!petOwed('routine'),learned:!!petOwed('learned')},
        layoutUndo:!!lastLayoutPress(),
        customizeDrafts,
        customKits,
        kitName,
        petName,
        megapack:megaView(),
        preferences:preferences?.state,
        makeOwn:makeOwn?{...makeOwn.state,pet:makeOwn.state.pet||companionPack}:companionPack?{pet:companionPack}:null,
        quickUpload:quickUpload?.state,
        quickPackDraft,
        quickPackFileName,
        quickPackError,
        quickPackLoading,
        user:currentSnapshot.user,
        demo,
        nativeSwitch:typeof onNative==='function',
        refreshing,
        visibleLimit,
        noteStatus:drafts.has(`notes:${ctx.selected?.id}`)?
          transientStatus.startsWith('Could not save:')?'Not saved. Retry above.':'Saving note…':
          ctx.local[ctx.selected?.id]?.notes?'Note saved.':'Notes save automatically.',
        readerContent:assignmentContent,
        warning:panel?'':renderWarning(),
        status:statusLabel(currentSnapshot,externalStatus,transientStatus)
      };
    }
    // A Make it yours tab shows another page of the panel and changes nothing else on the page, so only the panel is
    // redrawn: a whole render patched and then measured about 3,000 nodes for it (0.2-0.3 s on a real Canvas page).
    // Anything else waiting to render, or a course that vanished (buildContext switches course), takes the whole render.
    function renderPanel(){
      if(destroyed||rendering||pendingRender||sourceFrame||!mounted||!View.renderCustomization)return false;
      const inner=container.querySelector('.rd-appearance .t-acc-panel-inner');if(!inner)return false;
      const course=state.courseId,ctx=buildContext();if(state.courseId!==course)return false;
      const template=document.createElement('template');template.innerHTML=View.renderCustomization(viewArgs(ctx,{html:'',links:[]},true));
      const next=template.content.querySelector('.rd-appearance .t-acc-panel-inner');if(!next)return false;
      const sections=new Map(Array.from(inner.querySelectorAll?.('details[data-rd-section]')||[]).map(el=>[el.dataset.rdSection,el.open]));
      panelFocus?.hold();rendering=true;try{patchUI(inner,next);}finally{rendering=false;}
      // What a whole render does for the panel after its patch: media and frame previews, saved kits, the Features
      // mount, unsaved text and open sections.
      mediaController?.sync();frameController?.sync();frameEditor?.sync();
      if(customizeOpen&&!kitsLoaded&&mediaStore){
        kitsLoaded=true;
        mediaStore.listKits().then(kits=>{if(!destroyed){customKits=kits;if(!renderPanel())scheduleRender();}}).catch(error=>{
          if(!destroyed){customizeStatus=error.message;scheduleRender();}
        });
      }
      settingsDock?.sync();
      for(const draft of drafts.values()){const field=container.querySelector(`[data-rd-field="${draft.field}"][data-id="${draft.id}"]`);if(field)field.value=draft.value;}
      for(const [id,value] of stepDrafts){const field=container.querySelector(`[data-rd-field="new-step"][data-id="${id}"]`);if(field)field.value=value;}
      for(const el of inner.querySelectorAll?.('details[data-rd-section]')||[])if(sections.has(el.dataset.rdSection))setProp(el,'open',sections.get(el.dataset.rdSection));
      megaSync();panelFocus?.settle();
      return true;
    }
    // A page swap (a room growing out of its module or folding back into it, Home and Assignments, a tab's page): the
    // control that started it (Fold, the module's opener) has focus and sits on the page that goes. Removed with focus
    // inside it, after the new page had gone in, the old page made the browser restyle the whole new page right there
    // to move focus (Chrome's focus fix-up): 0.4-0.6 s of the fold's long frame at 4x CPU, against 33 ms for the removal
    // itself. Focus is let go first, while the page is still as it was drawn; the swap's own focus code then places it
    // (the opener, Fold, the tab). Every other render leaves focus where it is.
    const pageOf=()=>workspace+'|'+(workspace==='work'?workPage:'')+'|'+(workspace==='grades'?state.courseId:'');
    function releasePageFocus(){
      const page=pageOf(),was=shownPage;shownPage=page;if(!mounted||!was||was===page)return false;
      const column=container.querySelector('.rd-shell > .rd-workspace'),active=container.getRootNode?.()?.activeElement;
      if(active&&active!==column&&column?.contains?.(active)&&!active.closest?.('.rd-workspace-heading'))active.blur?.();
      return true;
    }
    // What the bar shows besides its markup: the grade switch, the refresh ring, the unread numeral, the search, the sheet.
    function barState(toolbar,ctx){
        const tools=toolbar.querySelector('.rd-tools');
        const gradeSwitch=tools.querySelector('[data-setting="showGrades"]');if(gradeSwitch)gradeSwitch.checked=ctx.s.showGrades===true;
        // While syncing, the refresh glyph gives way to the dotted ring (CSS on aria-busy).
        setAttr(tools.querySelector('[data-rd-action="settings"]'),'aria-expanded',String(customizeOpen));
        {
          const refreshButton=tools.querySelector('[data-rd-action="refresh"]');
          for(const name of ['aria-disabled','aria-busy'])if(refreshing)setAttr(refreshButton,name,'true');else refreshButton.removeAttribute(name);
        }
        // Messages carries a muted unread numeral; the phone drawer button mirrors the drawer.
        {
          const unread=ctx.unread||0,badge=toolbar.querySelector('[data-rd-unread]'),said=toolbar.querySelector('[data-rd-unread-sr]');
          if(badge){setProp(badge,'textContent',unread?String(unread):'');setProp(badge,'hidden',!unread);}
          if(said)setProp(said,'textContent',unread?`, ${unread} unread`:'');
         // The command bar's search belongs to Assignments; it keeps the list's query (typed here or in the heading's copy).
         setAttr(toolbar.querySelector('.rd-drawer-button'),'aria-expanded',String(container.dataset.drawer==='open'));
         {const bar=toolbar.querySelector('.rd-bar-search'),field=bar?.querySelector('input');if(bar)setProp(bar,'hidden',workspace!=='work');if(field&&field.value!==state.query)field.value=state.query;}
         // The phone reader sheet (refresh.css section 16) covers Canvas's chrome, as the dock does.
         container.getRootNode?.()?.host?.toggleAttribute?.('data-reserve-sheet',readerOpen&&workspace==='work');}
    }
    function renderNow({preserveFocus=true,tabMotion=false,motionTarget='',motionKind='workspace',direction=1,snapshot=null,resetWorkspaceScroll=false}={}){
      if(destroyed)return;
      // whether a room's move is playing, read once as the render starts (a long render must not outlast its own answer)
      const moving=Number(container.dataset.chMoving||0)>Date.now();
      const oldReader=container.querySelector('.rd-reader-content'),previousCourse=container.dataset.courseId;
      const readerScroll=oldReader?.getClientRects().length?oldReader.scrollTop:courseMemory.recall(previousCourse).readerScroll;
      const oldMaterialPage=container.querySelector('.rd-material-page');
      if(oldMaterialPage)materials?.rememberPageScroll(oldMaterialPage.dataset.materialCourse,oldMaterialPage.dataset.materialResource,oldMaterialPage.scrollTop);
      const previousSelected=container.querySelector('.rd-reader')?.dataset?.id;
      const disclosures=new Map(Array.from(container.querySelectorAll?.('details[data-rd-section]')||[]).map(el=>[el.dataset.rdSection,el.open]));
      let focus=null;panelFocus?.hold();
      if(preserveFocus){
        const active=container.querySelector(':focus');
        if(active?.id==='rd-material-title')focus={materialTitle:true};
        if(active?.tagName==='SUMMARY'&&active.parentElement?.dataset.rdSection)focus={section:active.parentElement.dataset.rdSection};
        if(active?.dataset?.rdField){
          focus={
            course:active.dataset.course,
            place:active.dataset.place,
            file:active.dataset.file,
            field:active.dataset.rdField,
            id:active.dataset.id,
            step:active.dataset.step,
            setting:active.dataset.setting,
            message:active.dataset.message,
            value:active.value,
            start:active.selectionStart,
            end:active.selectionEnd
          };
        }
        else if(active?.dataset?.rdAction){
          focus={
            place:active.dataset.place,
            file:active.dataset.file,
            action:active.dataset.rdAction,
            id:active.dataset.id,
            mode:active.dataset.mode,
            day:active.dataset.day,
            accent:active.dataset.accent,
            tab:active.dataset.tab,
            resource:active.dataset.resource,
            course:active.dataset.course,
            message:active.dataset.message,
            choice:active.dataset.value,
            entry:active.dataset.entry
          };
        }
        // The control itself: patchUI keeps it, so when it is still the same control and still shown, focus stays on it
        // (siblings that differ only by data-value or data-entry, like All | Unread or two Read more buttons, never trade places).
        if(focus&&!focus.materialTitle&&!focus.section)focus.node=active;
      }
      syncCompanion();
      // Read synchronous deck/material state before markup. Notifications here are already represented below.
      const ctx=buildContext();
      const deckId=enabled('course-hub')&&hub&&workspace==='work'?ctx.deckCourse?.id||'':'';
      if(deckId!==deckCourseRequested){deckCourseRequested=deckId;if(deckId)hub?.loadDeck?.(deckId);ctx.unread=hub?.unreadCount?.()||0;}
      // Later notifications (including any microtask chain) share one rAF after the task, before paint.
      consumeSources();
      setData('featureMotion',enabled('motion')?'on':'off');setData('arrange',arrange?'on':'off');
      const dataTheme=enabled('customization')&&!ctx.s.sceneTheme?makeOwn?.state.theme:null;
      const scene=!dataTheme&&enabled('scene-themes')&&root.ReserveSceneThemes&&['starry','sea','stars','blueprint','maple','thanksgiving','christmas','train','winter','newyear'].includes(ctx.s.sceneTheme)?
        ctx.s.sceneTheme:
        '';
      setData('theme',ctx.theme);dayScene=DAY_SCENES.includes(scene);applyNight(ctx.s.nightArt);
      setData('density',ctx.s.density==='compact'?'compact':'comfortable');
      setData('font',['humanist','serif'].includes(ctx.s.font)?ctx.s.font:'system');
      setData('textSize',ctx.s.textSize||'standard');
      setData('layout',ctx.s.deskOrder==='stacked'?'list':'split');
      setData('workspaceMode',Arrange?.snapshot(ctx.s).mode||'side-by-side');
      setData('arranging',String(!!arrange?.active()));
      // (a scene's or a Market theme's own panel frame has its room inside, whatever outline was chosen before it: with
      // "None" the words stood on the frame. An outline chosen over the look is that look's own part and stays as it is)
      const lookParts=scene||dataTheme?.frames?.panel?lookSelection(ctx.s).layer?.parts||{}:null,
        ownFrames=!!lookParts&&lookParts.frames!==false&&lookParts.panel!==false;
      for(const [key,value] of Object.entries(root.ReserveCustomization?.defaults||{})){
        let shown=ctx.s[key]??value;
        if(ownFrames&&key==='panelFrame'&&shown==='none')shown='pen';
        if(shown===null||typeof shown!=='object')setData(key,String(shown));
      }
      setVar('--rd-dock-scale',String(Number(ctx.s.dockScale)||1));
      // Gentle (default), Still or Off; motion.js also treats a reduced-motion device as Off.
      setData('boardEditing',String(!!board?.editing()));
      // Living drawings (default On): the course drawings keep moving once drawn (Gentle only).
      setData('motionStyle',MOTION_STYLES.includes(ctx.s.motion)?ctx.s.motion:'gentle');
      // Teacher text, announcements and messages: the book serif (default) or the interface sans.
      const detail=ctx.s.graphicsPlan||{};
      if(container.dataset.graphics!==ctx.s.graphics)try{root.localStorage?.setItem('reserve:graphics',ctx.s.graphics);}catch{}
      setData('graphics',ctx.s.graphics);
      setData('gFilm',detail.film||'full');
      setData('gLife',detail.life||'full');
      setData('gFrames',detail.frames||'full');
      setData('gRooms',detail.rooms||'full');
      setData('gPanorama',detail.panorama||'on');
      setData('livingArt',ctx.s.livingArt==='off'||detail.film==='off'?'off':'on');
      setData('readingFont',['interface','easy'].includes(ctx.s.readingFont)?ctx.s.readingFont:'book');
      setData('readerOpen',String(readerOpen));
      if(listPlace&&(workspace!=='work'||!readerOpen||listPlace.id!==selectedId))forgetPlace();
      // (the dock is the course list of its own kind: a list switched off beside the page earlier does not count there)
      setData('courses',String(ctx.s.showCourseStrip!==false||ctx.s.courseNavigation==='dock'));
      // Show grades makes the course dock taller (a grade under each course); the end of the page keeps room for it.
      setData('showGrades',String(ctx.s.showGrades===true));
      if(scene||dataTheme){if(container.style.getPropertyValue?.('--rd-accent')!=='')container.style.removeProperty('--rd-accent');}else setVar('--rd-accent',ctx.accent);
      const assignmentContent=readingContent(ctx.selected);
       const markup=View.render(
         viewArgs(ctx,assignmentContent),
         {E,icon,assignmentLink,formatDate,dueText,scoreText,gradePeriodLabel,dayKey,complete},
         {headingCache,reuseHeading:!!container.querySelector('.rd-shell > .rd-workspace-heading, .rd-shell > .rd-workspace > .rd-workspace-heading')?.isConnected});
      const toolbar=container.querySelector('.rd-toolbar'),appearance=container.querySelector('.rd-appearance');
      // A swapped page starts at its top: the column's scroll is reset while the old page is still laid out. Read after
      // the swap, the offset laid the whole new page out inside the render, before the room's own measuring did it again.
      // The tab bar is set first, while the page is still the one already laid out (the tabs are kept, never rebuilt): a
      // new tabindex on the focused tab (the one just clicked) makes Chrome check there and then that it can still take
      // focus, a style and layout pass. After the patch that pass laid the whole new page out in the middle of the render
      // (32 ms of a Home click at 2x CPU); before it, there is nothing new to lay out.
      if(toolbar)
        for(const tab of toolbar.querySelectorAll('.t-tab')){
          const active=tab.dataset.tab===(workspace==='work'&&workPage==='assignments'?'assignments':workspace);
          setAttr(tab,'aria-selected',String(active));
          setTabIndex(tab,active?0:-1);
        }
      const swapped=releasePageFocus();let scrollReset=false;
      if(swapped&&resetWorkspaceScroll){const column=container.querySelector('.rd-shell > .rd-workspace');if(column?.scrollTop)column.scrollTop=0;scrollReset=true;}
      const asked=fullRender;fullRender=false;
      const same=!asked&&
        !swapped&&
        !customizeOpen&&
        !!toolbar&&
        !!drawnPage&&
        drawnPage.markup===markup&&
        drawnPage.aids===studyAids&&
        drawnPage.shell===container.querySelector(':scope > .rd-shell');
      if(same)barState(toolbar,ctx);
      else if(toolbar){
        // Keep the actual transitioning nodes connected through data renders.
        const template=document.createElement('template');template.innerHTML=markup;
        if(Object.keys(studyAids).length)StudyUI?.renderTags(template.content,studyAids,{env:root});
        const nextToolbar=template.content.querySelector('.rd-toolbar'),nextAppearance=template.content.querySelector('.rd-appearance');
        // The live region and its observed box stay connected across data renders too.
        const shell=container.querySelector('.rd-shell'),
          nextShell=template.content.querySelector('.rd-shell'),
          footer=container.querySelector('.rd-status'),
          nextFooter=template.content.querySelector('.rd-status');
        if(footer&&nextFooter){patchUI(footer,nextFooter);nextFooter.remove();}
        if(shell&&nextShell){
          const workspaceNode=shell.querySelector('.rd-workspace'),nextWorkspace=nextShell.querySelector('.rd-workspace');
          const heading=shell.querySelector('.rd-workspace-heading'),nextHeading=nextShell.querySelector('.rd-workspace-heading');
          if(nextHeading?.parentElement===nextShell){
            if(heading&&heading.getAttribute('data-rd-key')===nextHeading.getAttribute('data-rd-key')){
              patchUI(heading,nextHeading);
              if(heading.parentElement!==shell||shell.firstElementChild!==heading)shell.prepend(heading);
            }
            else{heading?.remove();shell.prepend(nextHeading);}
          }
          else if(heading?.parentElement===shell)workspaceNode.prepend(heading);
          patchUI(workspaceNode,nextWorkspace);
          const rail=shell.querySelector('.rd-course-rail,.rd-dock'),nextRail=nextShell.querySelector('.rd-course-rail,.rd-dock');
          if(rail&&nextRail&&rail.nodeName===nextRail.nodeName)patchUI(rail,nextRail);else{rail?.remove();if(nextRail)shell.insertBefore(nextRail,workspaceNode);}
          // The dock's card (right-click the dock) sits beside the dock.
          const dockCard=shell.querySelector(':scope > .rd-dock-menu'),nextDockCard=nextShell.querySelector(':scope > .rd-dock-menu');
          if(dockCard&&nextDockCard)
            patchUI(dockCard,nextDockCard);
          else{dockCard?.remove();if(nextDockCard)shell.insertBefore(nextDockCard,shell.querySelector(':scope > .rd-dock')||workspaceNode);}
          nextShell.remove();
        }
        // Stable controls retain focus and let the grade switch finish its tween.
        const tools=toolbar.querySelector('.rd-tools');
        const deadlineButton=tools.querySelector('[data-rd-action="deadline-changes"]'),nextDeadline=nextToolbar?.querySelector('[data-rd-action="deadline-changes"]');
        // (What's new comes in a moment after the page: behind "Add a task", as in the bar's own order, so that the two never change places)
        const addTask=tools.querySelector('[data-rd-action="plan-add-pop"]');
        if(deadlineButton&&nextDeadline)patchUI(deadlineButton,nextDeadline);
        else if(nextDeadline){if(addTask)addTask.after(nextDeadline);else tools.prepend(nextDeadline);}
        else deadlineButton?.remove();
        barState(toolbar,ctx);
        nextToolbar.remove();
        // The "Canvas dashboard" corner button (dashboard-view.js cornerButton) is kept like the bar: it stays right after it.
        const corner=container.querySelector(':scope > .rd-corner-button'),nextCorner=Array.from(template.content.children).find(node=>node.classList.contains('rd-corner-button'));
        if(corner&&nextCorner){nextCorner.remove();if(corner.previousElementSibling!==toolbar)toolbar.after(corner);}
        else if(nextCorner)toolbar.after(nextCorner);else corner?.remove();
        if(appearance&&nextAppearance){patchUI(appearance.querySelector('.t-acc-panel-inner'),nextAppearance.querySelector('.t-acc-panel-inner'));
        setAttr(appearance,'data-open',String(customizeOpen));
        const panel=appearance.querySelector('.t-acc-panel');setProp(panel,'inert',!customizeOpen);
        if(customizeOpen)panel.removeAttribute('aria-hidden');else setAttr(panel,'aria-hidden','true');
        nextAppearance.remove();}
        // The polite live region ("3 items shown.") stays connected and only its words follow the list: putting a new
        // copy in each render was a change every observer of the page woke for. It is known by its own marker.
        const isLive=node=>node?.nodeType===1&&node.hasAttribute?.('data-rd-list-live');
        const liveNode=Array.from(container.childNodes).find(isLive),
          nextLive=Array.from(template.content.childNodes).find(isLive),
          keptLive=liveNode&&nextLive?liveNode:null;
        if(keptLive){patchUI(keptLive,nextLive);nextLive.remove();}
        for(const node of Array.from(container.childNodes)){
          if(node!==toolbar&&
            !node.classList?.contains('rd-corner-button')&&
            node!==appearance&&
            node!==shell&&
            node!==footer&&
            node!==keptLive&&
            !node.classList?.contains('rd-utility-dialog')&&
            !node.classList?.contains('pet-layer')&&
            !node.hasAttribute?.('data-rd-keep'))
            node.remove();
        }
        if(shell)for(const warning of Array.from(template.content.querySelectorAll('.rd-warning')))container.insertBefore(warning,shell);
        container.append(template.content);
      }else{container.innerHTML=markup;if(Object.keys(studyAids).length)StudyUI?.renderTags(container,studyAids,{env:root});}
      drawnPage={markup,aids:studyAids,shell:container.querySelector(':scope > .rd-shell')};
      setData('courseId',state.courseId);setData('workspace',workspace);setData('workPage',workspace==='work'?workPage:'');
      if(enabled('review-deck')&&reviewDeck||gradeImpact)roomShell();
       if(scene){
         root.ReserveSceneThemes.apply(container.getRootNode?.()||
           target,container,scene,{motionStyle:container.dataset.motionStyle,theme:ctx.theme,adjustments:lookSelection(ctx.s).layer});
         sceneActive=true;
       }
      else if(sceneActive){root.ReserveSceneThemes?.remove(container);sceneActive=false;}
       if(dataTheme)
         root.ReserveDataTheme?.apply(container.getRootNode?.()||
           target,container,dataTheme,{theme:ctx.theme,motionStyle:container.dataset.motionStyle,adjustments:lookSelection(ctx.s).layer});
      else root.ReserveDataTheme?.remove(container);
      mediaController?.sync();frameController?.sync();frameEditor?.sync();
      // The saved kits are drawn only in the Make it yours panel: when they arrive, the panel alone is redrawn.
      if(customizeOpen&&!kitsLoaded&&mediaStore){
        kitsLoaded=true;
        mediaStore.listKits().then(kits=>{if(!destroyed){customKits=kits;if(!renderPanel())scheduleRender();}}).catch(error=>{
          if(!destroyed){customizeStatus=error.message;scheduleRender();}
        });
      }
      settingsDock?.sync();
      if(ctx.s.courseNavigation==='dock'&&container.dataset.drawer==='open')setDrawer(false,{focus:false});
      panelOverSplit();
      courseDock.sync();
      whatsNew?.place(ctx);
      // The Help band keeps its last height across a page swap: a new host (Home drawn again after a room folds) starts at
      // that height in its first frame, so the module row under it does not jump 24 px when the band's content comes in
      // a moment later; the hold is let go once the band has had time to fill (idle, after 1.5 s)
      {
        const host=container.querySelector('[data-help-band]');
        if(host&&host!==helpBandHost&&bandHeight>0&&!host.hidden&&!host.style?.minHeight){host.style.minHeight=bandHeight+'px';holdBand(host);}
        watchBand(host);
      }
      arrange?.sync();
      pdfRail?.sync();
      board?.sync();
      const bandHost=container.querySelector('[data-help-band]');
      // What the band ranks by: live items with the student's own done marks (checked off, progress done), kept while
      // neither the items nor the marks change.
      const bandFacts=()=>{
        const items=normalizeData(settings()).items,tasks=personal?.tasks||{};
        if(bandFactsMemo[0]===items&&bandFactsMemo[1]===tasks)return bandFactsMemo[2];
        const out=items.map(it=>{const t=tasks[it?.id];return t&&(t.checkedOff===true||t.progress==='done')?{...it,checkedOff:t.checkedOff===true,progress:t.progress}:it;});
        bandFactsMemo=[items,tasks,out];
        return out;
      };
      if(bandHost&&Band&&enabled('ai')){
        const agent=personal.toolbox?.agent,grades=ctx.s.showGrades===true&&agent?.settings?.grades===true;
        // The band's signature: the study read's (made once per read), whether grade cards show, and the agent runs' ids,
        // states and action outcomes. Card bodies are not stringified on every render.
        const runs=(agent?.runs||[]).filter(run=>grades||!run?.grades),
          cards={...Object.fromEntries(Object.entries(studyAids).filter(([,aid])=>grades||!aid?.gradeAccess)),...Band.agentAids({...agent,runs})},
          signature=(grades?'g':'')+'|'+studyBandSignature+'|'+runs.map(run=>String(run?.id)+':'+String(run?.status)+':'+(run?.actions||[]).map(e=>String(e?.outcome||'')).join(',')).join(';');
        setProp(bandHost,'hidden',ctx.s.showHelp===false);
        // One question, one answer: the engine reuses today's Canvas brief and saves the answer as Help cards.
        const askHelp=askHelpNow=async(text,extra={})=>{const runtime=root.chrome?.runtime;if(!runtime?.sendMessage||!studyScope)return {ok:false,message:'Help needs a signed-in Canvas page.'};
         const items=buildContext().items||[],
           open=workspace==='work'&&readerOpen&&selectedId?items.find(x=>String(x.id)===String(selectedId)):null,
           item=extra.itemId?items.find(x=>String(x.id)===String(extra.itemId))||null:open;
         const plain=v=>
           String(v||'').replace(/<(br|p|li|div|h\d|tr)\b[^>]*>/gi,'\n').replace(/<[^>]+>/g,' ').replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').replace(/[ \t]+/g,' ').replace(/\n\s*\n+/g,'\n').trim();
         let day;
         try{day=new Intl.DateTimeFormat('en-CA',{timeZone:settings().timeZone||undefined,year:'numeric',month:'2-digit',day:'2-digit'}).format(Date.now());}catch{day=new Date().toISOString().slice(0,10);}
         const card=extra.card?(String(extra.card.headline||'')+'\n'+String(extra.card.text||'')).trim().slice(0,6000):'',
           about=item?
             {itemId:String(item.id),courseId:String(item.courseId),itemTitle:String(item.name||'').slice(0,300),itemText:plain(item.description).slice(0,6000)}:
             extra.itemId?
               {itemId:String(extra.itemId),courseId:String(extra.courseId||''),itemTitle:String(extra.itemTitle||'').slice(0,300)}:
               state.courseId&&state.courseId!=='all'?{courseId:String(state.courseId)}:{};
         const reply=await Promise.resolve(runtime.sendMessage({
           target:'ch-ai-engine',
           op:'ask',
           scopeKey:studyScope,
           requestId:String(root.crypto?.randomUUID?.()||Date.now()).replace(/[^\w-]/g,''),
           day,
           question:text,
           ...about,
           ...(card?{card}:{}),
           ...(card&&/^[\w:.-]{1,120}$/.test(String(extra.card.key||''))?{cardKey:String(extra.card.key)}:{}),
           ...(typeof extra.pasted==='string'&&extra.pasted.trim()?{pasted:extra.pasted.slice(0,30000),pastedTitle:String(extra.pastedTitle||'').slice(0,160)}:{}),
           ...(['auto','test','reading','translate','examples'].includes(extra.make)&&(about.itemId||Array.isArray(extra.items)&&extra.items.length)?{make:extra.make}:{}),
           ...(extra.more===true?{more:true}:{}),
           ...(Array.isArray(extra.items)&&extra.items.length?
             {items:extra.items.slice(0,3).map(it=>({itemId:String(it.itemId||''),courseId:String(it.courseId||''),itemTitle:String(it.itemTitle||'').slice(0,300)}))}:
             {})
         })).catch(error=>
           ({ok:false,error:String(error?.message||error)}));
         return reply?.ok?{ok:true,status:'Asking your AI',run:reply.result||null}:{ok:false,message:reply?.error||'Help is unavailable here. Your question is kept.'};};
        // the band kept from the last Home moves into this one (study-band.js rehost) instead of being built again
        if(bandHost!==helpBandHost&&helpBand?.rehost&&helpBandHost?.isConnected===false&&helpBand.rehost(bandHost)){
          helpBandHost=bandHost;
          if(signature!==helpBandSignature){helpBandSignature=signature;helpBand.update(cards);}else helpBand.refresh?.();
        }
        else if(bandHost!==helpBandHost){
          helpBand?.destroy();
          helpBandHost=bandHost;
          helpBandSignature=signature;
          helpBand=Band.renderBand(bandHost,cards,{
            env:root,
            scope:studyScope,
            store:studyStore,
            planner:helpPlanner(),
            arrange:enabled('arrange')&&Arrange?.controls?{head:'help',tools:doc=>{
            const t=doc.createElement('template');
            t.innerHTML=Arrange.controls('help',Arrange.label?.('help')||'Help');
            return t.content?.firstElementChild||null;
          }}:null,timeZone:()=>settings().timeZone,itemFacts:bandFacts,onPrepare:()=>{
            if(!agentController?.prepareNow)throw Error('Turn on Your AI in Tools first.');
            return agentController.prepareNow();
          },onPrepareSettings:()=>toolbox?.open('ai'),aiChoice:()=>{
            const a=personal?.toolbox?.agent?.settings;
            return !agentController||demo||a?.on===false||(a?.way&&a.way!=='web')?'':a?.provider||'chatgpt';
          },effortChoice:()=>personal?.toolbox?.agent?.settings?.effort||'',onEffortChoice:async effort=>{
            if(!agentController?.settings)throw Error('Turn on Your AI in Tools first.');
            await agentController.settings({effort});
          },onAiChoice:async provider=>{
            if(!agentController?.settings)throw Error('Turn on Your AI in Tools first.');
            await agentController.settings({provider});
            await root.chrome?.runtime?.sendMessage?.({target:'ch-ai-engine',op:'ai-access',scopeKey:studyScope,provider});
          },onAiCheck:async()=>{
            let day;
            try{day=new Intl.DateTimeFormat('en-CA',{timeZone:settings().timeZone||undefined,year:'numeric',month:'2-digit',day:'2-digit'}).format(Date.now());}catch{day=new Date().toISOString().slice(0,10);}
            const reply=await root.chrome?.runtime?.sendMessage?.({target:'ch-ai-engine',op:'check',scopeKey:studyScope,requestId:root.crypto.randomUUID(),day});
            if(!reply?.ok)throw Error(reply?.error||'The test could not start.');
            return reply.result;
          },prepareChoice:()=>{
            const a=personal?.toolbox?.agent,can=!!agentController&&!demo&&a?.settings?.on!==false;
            return {show:can&&a?.everyDayChosen!==true,cap:a?.settings?.dailyCap??3,chosen:can&&a?.everyDayChosen===true,everyDay:a?.settings?.everyDay===true};
          },onPrepareChoice:everyDay=>{
            if(!agentController?.settings)throw Error('Turn on Your AI in Tools first.');
            return agentController.settings({everyDay});
          },onPrepareReply:run=>toolbox?.openPrepareReply(run),onAsk:(text,extra)=>askHelp(text,extra),helpItems:()=>{
            const s=settings(),{courses,items}=normalizeData(s),now=Date.now(),day=new Intl.DateTimeFormat('en-US',{weekday:'short',timeZone:s.timeZone||undefined});
            return Model.filterAssignments(items,{mode:'actionable',courseId:'all',now,timeZone:s.timeZone,local:personal.tasks||{}}).items.filter(i=>!i.personal&&/^[\w:.-]{1,60}$/.test(String(i.id))).slice(
              0,
              14).map(i=>
              ({
                id:String(i.id),
                courseId:String(i.courseId),
                title:String(i.name||''),
                course:String(courses.find(c=>String(c.id)===String(i.courseId))?.name||''),
                when:dateMs(i.dueAt)!==null?day.format(dateMs(i.dueAt)):''
              }));
          },onDocsAccess:()=>Promise.resolve(root.chrome?.runtime?.sendMessage({target:'ch-ai-engine',op:'docs-access',scopeKey:studyScope})).catch(()=>{}),onProgress:async(key,progress)=>{
            const saved=await studyStore.progress(studyScope,key,progress);
            if(saved)studyAids[key]=saved;
          },onTool:tool=>root.CanvasHarnessStudyTools.execute(tool,{scopeKey:studyScope,context:buildContext(),snapshot:buildContext()}),onError:error=>{
            transientStatus=String(error.message||error);
            updateStatus();
          }});
        }
        else if(signature!==helpBandSignature){helpBandSignature=signature;helpBand.update(cards);}else helpBand.refresh?.();
        helpBand?.setWeek?.(weekFindings(ctx));
      // a page without the band (another tab) keeps it aside for the next Home; with Help gone it is destroyed
      }else if(helpBand&&(!Band||!helpBand.rehost||!enabled('ai'))){helpBand.destroy();helpBand=null;helpBandHost=null;helpBandSignature='';}
      // Reset before motion measures the shared column.
      gradeImpact?.ensure({...ctx,workspace,workPage:workspace==='work'?workPage:'',state,user:currentSnapshot.user,gradeImpactRevision:currentSnapshot.fetchedAt});
      feedback?.ensure({...ctx,workspace,workPage:workspace==='work'?workPage:'',state,user:currentSnapshot.user,demo});
      if(resetWorkspaceScroll&&!scrollReset){const column=container.querySelector('.rd-shell > .rd-workspace');if(column?.scrollTop)column.scrollTop=0;}
      // Arrange has now installed the final layout. Measure its layout before motion paints a drag spring
      // and before the next timer/frame, so course rows cannot linger at a compressed intermediate size.
      const signature=JSON.stringify([
        ctx.courses,
        Array.from(ctx.courseLoad),
        ctx.s,
        workspace,
        workPage,
        readerOpen,
        customizeOpen,
        ctx.unread,
        container.dataset.arranging,
        container.dataset.boardEditing,
        container.dataset.drawer,
        renderWarning()
      ]);
      if(signature!==railSignature){railSignature=signature;railDirty=true;}
      watchRail();sheetCover();measureRail(0,false);
      updateStatus();toolbox?.update();syncFocus();fitBar();
      if(railSelectionFrame){cancelPaint(railSelectionFrame);railSelectionFrame=0;}
      // the tab bar's pill (it measures every surface) waits while a room's move plays (data-ch-moving): in the render that
      // swaps a room's page for Home it was a quarter of a second at 4x CPU in the middle of the fold. The swap itself
      // (a room growing out of its module or folding back: motionTarget set, no tab motion) waits too: its offsets were
      // read over the whole new page in the fold's long frame.
      if(!tabMotion&&moving)syncTabsLater();else motion?.syncTabs(tabMotion,false,snapshot);
      if(motionTarget)motion?.reveal(container.querySelector(motionTarget),{animate:tabMotion&&container.dataset.input==='pointer',kind:motionKind,direction,snapshot});
      pressClear();
      for(const draft of drafts.values()){const field=container.querySelector(`[data-rd-field="${draft.field}"][data-id="${draft.id}"]`);if(field)field.value=draft.value;}
      for(const [id,value] of stepDrafts){const field=container.querySelector(`[data-rd-field="new-step"][data-id="${id}"]`);if(field)field.value=value;}
      for(const el of container.querySelectorAll?.('details[data-rd-section]')||[]){if(disclosures.has(el.dataset.rdSection))setProp(el,'open',disclosures.get(el.dataset.rdSection));}
      const reader=container.querySelector('.rd-reader-content'),remembered=courseMemory.recall(state.courseId);
      if(workspace==='work'){
        const top=pendingReaderScroll?.courseId===state.courseId&&pendingReaderScroll.id===ctx.selected?.id?
          pendingReaderScroll.top:
          previousCourse===state.courseId&&previousSelected===ctx.selected?.id?readerScroll:remembered.selectedId===ctx.selected?.id?remembered.readerScroll:0;
        pendingReaderScroll=ctx.selected?{courseId:state.courseId,id:ctx.selected.id,top}:null;
        readerLayout?.disconnect();
        if(!restoreReaderScroll()&&reader&&pendingReaderScroll)readerLayout?.observe(reader);
      }
      watchScrollBoxes();remember();
      if(focus?.section){Array.from(container.querySelectorAll?.('details[data-rd-section]')||[]).find(el=>el.dataset.rdSection===focus.section)?.querySelector('summary')?.focus({preventScroll:true});}
      if(focus&&!focus.materialTitle&&!focus.section){
        const selector=(focus.field?`[data-rd-field="${focus.field}"]`:`[data-rd-action="${focus.action}"]`)+`${focus.id?`[data-id="${focus.id}"]`:''}${focus.setting?`[data-setting="${focus.setting}"]`:''}${focus.mode?`[data-mode="${focus.mode}"]`:''}${focus.day?`[data-day="${focus.day}"]`:''}${focus.accent?`[data-accent="${focus.accent}"]`:''}${focus.tab?`[data-tab="${focus.tab}"]`:''}${focus.choice!=null?`[data-value=${JSON.stringify(String(focus.choice))}]`:''}${focus.entry!=null?`[data-entry=${JSON.stringify(String(focus.entry))}]`:''}`;
        const ownFocus=String(focus.field||focus.action||'').startsWith('hub-own-'),
          ownSuffix=ownFocus?`[data-course="${focus.course}"][data-place="${focus.place}"]${focus.file?`[data-file="${focus.file}"]`:''}`:'';
        const kept=focus.node,
          same=kept?.isConnected!==false&&
            !!kept?.getClientRects?.().length&&
            (focus.field?kept.dataset?.rdField===focus.field:kept.dataset?.rdAction===focus.action)&&
            [['id','id'],['setting','setting'],['mode','mode'],['day','day'],['accent','accent'],['tab','tab'],['value','choice'],['entry','entry'],['step','step'],['message','message'],['resource','resource'],['course','course'],['place','place'],['file','file']].every(([key,was])=>
              (kept.dataset?.[key]??null)===(focus[was]??null));
        const active=same?
          kept:
          ownFocus?
            container.querySelector(selector+ownSuffix):
            focus.step||focus.resource||focus.message?
              Array.from(container.querySelectorAll?.(selector)||[]).find(el=>
                focus.message?
                  el.dataset.message===focus.message:
                  focus.step?el.dataset.step===focus.step:el.dataset.resource===focus.resource&&el.dataset.course===focus.course):
              (matches=>matches.find(el=>el.getClientRects?.().length)||container.querySelector(selector))(Array.from(container.querySelectorAll?.(selector)||[]));
        if(active){
          if(focus.field==='new-step')active.value=focus.value;
          active.focus({preventScroll:true});
          if(typeof active.setSelectionRange==='function'&&focus.start!=null)active.setSelectionRange(focus.start,focus.end);
        }
        else if(focus.action==='arrange-menu')container.querySelector('.rd-toolbar [data-rd-action="arrange"]')?.focus({preventScroll:true});
      }
      panelFocus?.settle();
      const materialPage=container.querySelector('.rd-material-page');
      if(materialPage)materialPage.scrollTop=materials?.pageScroll(materialPage.dataset.materialCourse,materialPage.dataset.materialResource)||0;
      const requested=materials?.takeFocusRequest();let materialFocus;
      if(requested?.type==='title'||focus?.materialTitle)materialFocus=container.querySelector('#rd-material-title');
      // Teacher-material lists (Materials, the Course hub and its deck copy): a chapter link lands on its
      if(requested?.type==='resource')
        materialFocus=Array.from(container.querySelectorAll?.('[data-rd-action="material-read"]')||[]).find(el=>el.dataset.resource===requested.id&&el.dataset.course===requested.courseId)||
          container.querySelector('[data-rd-field="material-query"]');
      // chapter's head, "Show all" on the first item it revealed, "Show fewer" back on its own control.
      const hubRequest=hub?.takeFocusRequest?.(),list=['chapter','row','more'].includes(requested?.type)?requested:hubRequest;
      if(list?.type==='chapter')materialFocus=Array.from(container.querySelectorAll?.('.rd-chapter-head[data-chapter]')||[]).find(el=>el.dataset.chapter===list.id&&el.dataset.course===list.courseId);
      if(list?.type==='row')materialFocus=Array.from(container.querySelectorAll?.('[data-rd-row]')||[]).find(el=>el.dataset.rdRow===list.id)?.querySelector?.('.rd-row-open');
      if(list?.type==='more')
        materialFocus=Array.from(container.querySelectorAll?.(`[data-rd-action="${list.action}"]`)||[]).find(el=>(el.dataset.resource??el.dataset.entry)===list.id&&el.dataset.course===list.courseId);
      if(list?.type==='own')
        materialFocus=Array.from(container.querySelectorAll?.(list.field?`[data-rd-field="${list.field}"]`:`[data-rd-action="${list.action}"]`)||[]).find(el=>
          el.dataset.course===list.courseId&&el.dataset.place===list.place&&(!list.file||el.dataset.file===list.file));
      // Messages: an opened conversation takes focus at its subject (its pane in view); a closed one gives it back to its row.
      if(hubRequest?.type==='thread'){materialFocus=container.querySelector('#rd-thread-title');materialFocus?.closest?.('.rd-thread-pane')?.scrollIntoView?.({block:'nearest',behavior:'instant'});}
      if(hubRequest?.type==='message-row'){
        materialFocus=Array.from(container.querySelectorAll?.('[data-rd-action="hub-open-message"]')||[]).find(el=>el.dataset.message===hubRequest.id);
        materialFocus?.scrollIntoView?.({block:'nearest',behavior:'instant'});
      }
      // The page glides to a chapter only for a pointer under Gentle motion; keyboard, Still, Off and reduced motion jump at once.
      if(materialFocus){
        materialFocus.focus({preventScroll:true});
        if(requested?.type==='title'&&(root.ReservePageWidth?.()??root.innerWidth)<=1200)materialFocus.scrollIntoView({block:'start',behavior:'instant'});
        if(list?.type==='chapter')
          materialFocus.scrollIntoView({
            block:'start',
            behavior:container.dataset.input==='pointer'&&container.dataset.motionStyle==='gentle'&&!root.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches?'smooth':'instant'
          });
        if(list?.type==='more')materialFocus.scrollIntoView({block:'nearest',behavior:'instant'});}
      // A render made while a room's move plays (the page swap of a room growing or folding) counts the move from its
      // own end: on a slow machine the swap alone outlasted the room's stamp, and the frame that drew it then measured
      // the tabs, the surfaces and the art film it was meant to leave for later.
      if(moving&&swapped){const t=Date.now()+400;if(!(Number(container.dataset.chMoving)>=t))container.dataset.chMoving=String(t);}
    }

    function updateStatus(){
      const text=statusLabel(currentSnapshot,externalStatus,transientStatus),line=container.querySelector('.rd-status [role="status"]');
      if(line&&line.textContent!==text){
        if(/^Updated (?!just now)/.test(text))line.setAttribute('aria-live','off');else line.removeAttribute('aria-live');
        line.textContent=text;
        if(railStatusInline)queueRail();
      }
      const button=container.querySelector('[data-rd-action="refresh"]'),
        synced=/^Updated (.+)$/.exec(text),
        failed=/^Refresh failed/.test(text),
        title=refreshing?'Syncing with Canvas…':synced?'Synced with Canvas · '+synced[1]:failed?text+' · click to try again':text||'Refresh Canvas data';
      if(button){
        if(button.getAttribute('title')!==title)button.setAttribute('title',title);
        if(failed&&!refreshing){if(button.getAttribute('data-tone')!=='danger')button.setAttribute('data-tone','danger');}else if(button.hasAttribute('data-tone'))button.removeAttribute('data-tone');
      }
    }

    // On Home and the course pages the clock alone changes what is drawn only at known moments: an hour turning in the
    // account's zone or this computer's (the greeting, and every calendar day: Today, Tomorrow, the week, plans, "Updated
    // yesterday"), 24 hours before a due time (Due within 24 hours), just after it (Overdue, Up next, the clock's next
    // due), 14 days after it (the work leaves the list) and a minute before an "Updated" date. Between those moments the
    // minute tick only rewrites the status line: a whole render there froze the banner for 0.3-0.7 s every minute on a
    // real Canvas page. The clock's time and countdown keep their own 15 s tick
    // (widgets.js) and the focus clock its 1 s tick (syncFocus). No page goes longer than FRESH_MS without a whole render,
    // for anything these moments miss; the other workspaces (Materials' "Saved 5 min ago", the Planner's two-minute undo
    // list) render every minute as before.
    const FRESH_MS=600000;
    // Zones sit whole minutes from UTC, so a local hour turns when the local minute count reaches 60. A minute that
    // cannot be read counts as now: the next tick renders, as before.
    function hourAfter(at,minute){return Number.isInteger(minute)&&minute>=0&&minute<60?Math.floor(at/60000)*60000+(60-minute)*60000:at+1;}
    function timeBoundaryAfter(after){
      const s=settings();let next=after+FRESH_MS;
      const take=at=>{if(at>after&&at<next)next=at;};
      take(hourAfter(after,Number(formatDate(after,s.timeZone,{minute:'numeric'}))));take(hourAfter(after,new Date(after).getMinutes()));
      for(const item of normalizeData(s).items){
        const due=dateMs(item.dueAt),updated=dateMs(item.updatedAt);
        if(due!==null){take(due-DAY);take(due+1);take(due+14*DAY+1);}
        if(updated!==null)take(updated-60000);
      }
      return next;
    }
    // True while a whole render would draw this Home or course page just as it stands.
    function timeSettled(){
      if(workspace!=='work'||!renderedAt||rendering||sourceFrame)return false;
      const now=Date.now();
      // A clock set back, or a page left this long, renders.
      if(now<renderedAt||now-renderedAt>=FRESH_MS)return false;
      if(timeBoundary===null)timeBoundary=timeBoundaryAfter(renderedAt);
      return now<timeBoundary;
    }
    // A whole render once a minute never lands in a move or in a room: while a move plays (data-ch-moving), a room is up
    // (the Focus room, the Review deck's or Grade impact's page) it waits, and then it runs when the browser is idle.
    let freshWait=0;
    function updateFreshness(){
      // Calendar boundaries and countdowns advance while the page stays open.
      if(destroyed||document.visibilityState==='hidden'||!container.getClientRects?.().length||freshWait)return;
      if(timeSettled()){updateStatus();return;}
      const busy=()=>Number(container.dataset.chMoving||0)>Date.now()||!!container.dataset.chRoom||!!room||!!container.querySelector('.gi-room:not([data-gi-away]), [data-review-deck]');
      if(busy()||typeof root.requestIdleCallback==='function'){
        const go=()=>{
          freshWait=0;
          if(destroyed||document.visibilityState==='hidden')return;
          if(Number(container.dataset.chMoving||0)>Date.now()||container.dataset.chRoom){freshWait=root.setTimeout(()=>{freshWait=0;updateFreshness();},2000);return;}
          if(room){holdForRooms();return;}
          render();
        };
        freshWait=typeof root.requestIdleCallback==='function'?root.requestIdleCallback(go,{timeout:5000}):root.setTimeout(go,1000);return;
      }
      render();
    }

    // A planner focus session keeps counting on the Planner button. The toolbar
    // is never re-rendered, so only the clock's text changes each second; the
    // session ends here through the planner's own rule (ReserveCore.settleFocus).
    function syncFocus(){
      if(destroyed||!enabled('planner'))return;const f=personal.focus,now=Date.now(),running=!!f?.endsAt,note='Focus session complete. Take a moment to breathe.';
      if(!running&&focusDoneUntil&&now>=focusDoneUntil){focusDoneUntil=0;if(transientStatus===note){transientStatus='';render();return;}}
      const text=running?C.focusClock?.(f,now)||'':focusDoneUntil?'Done':'',clock=container.querySelector('[data-rd-focus-clock]');
      if(clock&&clock.textContent!==text){clock.textContent=text;clock.hidden=!text;clock.parentElement?.setAttribute('aria-label',running?'Planner, focus session running':'Planner');}
      if(running&&now>=f.endsAt&&!focusSettling&&C.settleFocus){
        // A session that ended long before this page opened is recorded quietly.
        focusSettling=true;let settled=false;const ended=f.endsAt;
        store.update(data=>{settled=C.settleFocus(data,Date.now());}).then(()=>{
          if(settled&&!destroyed&&Date.now()-ended<60000){board?.finished('focus');focusDoneUntil=Date.now()+8000;if(!transientStatus){transientStatus=note;render();}else syncFocus();}
        }).catch(()=>{}).finally(()=>{
          focusSettling=false;
        });
      }
      const ticking=running||!!focusDoneUntil;
      if(ticking&&!focusTimer)focusTimer=setInterval(syncFocus,1000);else if(!ticking&&focusTimer){clearInterval(focusTimer);focusTimer=0;}
    }

    async function runRefresh({reportError=false}={}){
      if(refreshing){if(reportError)throw Error('Canvas is already refreshing. Try again when it finishes.');return;}
      refreshing=true;
      transientStatus='Refreshing Canvas…';
      render();
      try{
        const result=await refresh();
        if(result&&Array.isArray(result.courses)&&Array.isArray(result.assignments)){currentSnapshot=result;normalizedCache=null;contentCache.clear();visitAgent();}
        transientStatus='';
      }catch(error){
        transientStatus=`Refresh failed${error?.message?`: ${error.message}`:''}`;
        if(reportError)throw error;
      }finally{
        refreshing=false;
        render();
      }
    }

    function fieldEnabled(target){
      const field=target?.dataset?.rdField,key=target?.dataset?.setting;
      if(container.dataset.chLinksPending&&(field?.startsWith('preferences-')||field?.startsWith('make-')))return false;
      if(field?.startsWith('hub-own-'))return !container.dataset.chLinksPending&&enabled('course-files')&&enabled('course-hub');
      if(field?.startsWith('make-'))return enabled('customization');
      if(field==='megapack-adjust')return !container.dataset.chLinksPending&&enabled('customization')&&enabled('scene-themes');
      if(field==='legacy-image')return !container.dataset.chLinksPending&&enabled('customization')&&enabled('course-art');
      if(field==='setting'){if(key==='showGrades')return enabled('grades');if(!enabled('customization'))return false;
        const feature={
          sceneTheme:'scene-themes',
          motion:'motion',
          livingArt:'motion',
          nightArt:'course-art',
          bannerSize:'course-art',
          showCourseIcons:'course-art',
          courseCardStyle:'course-art',
          showCourseInformation:'course-hub',
          showRecentGrades:'grades',
          deskOrder:'arrange',
          dashboardLayout:'arrange',
          courseNavigation:'arrange',
          dockSize:'arrange'
        }[key];
        return !feature||enabled(feature);
      }
      if(field?.startsWith('quick-pack-'))return enabled('customization')&&enabled('course-art')&&enabled('quick-pack');
      if(field?.startsWith('kit-')||field?.startsWith('art-')||field==='customize-course')return enabled('customization')&&enabled('course-art');
      if(field==='pet')return enabled('customization')&&enabled('pony');
      if(field==='graphics-detail')return enabled('customization');
      if(['course-name','course-color','course-visible'].includes(field))return enabled('customization');
      if(field==='canvas-nav')return enabled('customization')&&enabled('canvas-nav');
      if(field?.startsWith('hub-'))return enabled('course-hub');
      if(field?.startsWith('material-'))return enabled('materials');
      if(field==='grade-query')return enabled('grades');
      return true;
    }
    function onInput(event){
      if(!fieldEnabled(event.target))return;
      if(event.target?.dataset?.setting==='nightArt'){
        applyNight(event.target.value);
        const out=event.target.closest?.('.cz-night')?.querySelector('output');
        if(out)out.textContent=event.target.value+'%';
        return;
      }
      const field=event.target?.dataset?.rdField;
      if(field==='hub-own-files')return;
      if(field==='make-week'){makeOwn?.week(event.target.value);return;}
      if(board?.input(event))return;
      if(field?.startsWith('review-deck-')){reviewDeck?.input(event);return;}
      if(field==='quick-pack-source'){quickPackDraft=event.target.value.slice(0,3145728);quickPackFileName='';quickPackError='';return;}
      if(field==='kit-name'){kitName=event.target.value.slice(0,40);return;}
      if(field==='pet'&&event.target.dataset.key==='name'){petName=event.target.value.slice(0,24);return;}
      if(field==='art-source'){
        const {course,kind}=event.target.dataset;
        if(validArtTarget(course)&&['banner','card','background','icon','border','title'].includes(kind))customizeDrafts[course+':'+kind]=event.target.value.slice(0,262144);
        return;
      }
      if(field?.startsWith('hub-')){hub?.input(field,field==='hub-unread'?event.target.checked:event.target.value,event.target.dataset);return;}
      if(field?.startsWith('material-')){materials?.input(field,event.target.value);return;}
      if(field==='new-step'&&/^(?:\d+|quiz-\d+|local-[\w-]+)$/.test(event.target.dataset.id||'')){stepDrafts.set(event.target.dataset.id,event.target.value.slice(0,300));return;}
      // A search keeps its query at once and draws the list before the next paint (focus and caret are restored then),
      // so keys that queued behind a long render share one render instead of one each (perf interaction-3).
      if(field==='overview-query'){overviewQuery=event.target.value.slice(0,200);scheduleRender();return;}
      if(field==='grade-query'){gradeQuery=event.target.value.slice(0,200);gradeLimit=40;scheduleRender();return;}
      if(field!=='query'){
        if(stageDraft(event.target)){
          if(field==='notes'){const label=container.querySelector('[data-rd-note-status]');if(label)label.textContent='Saving note…';}
          clearTimeout(draftTimer);
          draftTimer=setTimeout(flushDrafts,350);
        }
        return;
      }
      readerOpen=false;state.query=event.target.value.slice(0,200);
      visibleLimit=60;
      scheduleRender({preserveFocus:true});
    }

    // A file dialog can outlast the view of the page: another window over it, or the dialog itself as large as the window, has
    // the browser call the page hidden, so the panel comes down and the account is checked again on the way back. What was
    // picked meanwhile waits for that check, in the box the dialog was opened from (it may stand in the page no more).
    const fileBoxes=new WeakSet();
    let pickedIn=null;
    function watchFileBox(box){
      if(box?.type!=='file'||fileBoxes.has(box))return;
      fileBoxes.add(box);
      box.addEventListener('change',event=>{
        const pending=!!container.dataset.chLinksPending;
        if(destroyed||container.contains(box)&&(!pending||fieldEnabled(box)))return;
        event.stopPropagation();
        pickedIn=box;
        if(!pending)takePicked();
      });
    }
    function takePicked(){
      const box=pickedIn;
      pickedIn=null;
      if(box&&!destroyed)onChange({target:box});
    }

    function onChange(event){
      if(!fieldEnabled(event.target))return;
      const field=event.target?.dataset?.rdField;
      if(field==='preferences-backup'){const file=event.target.files?.[0];event.target.value='';void preferences?.change(file);return;}
      if(field==='preferences-sync'){void preferences?.action(event.target.checked?'sync-ask':'sync-off');return;}
      if(field==='preferences-timezone'){void preferences?.setting('timeZone',event.target.value);return;}
      if(field==='hub-own-files'){const files=Array.from(event.target.files||[]);event.target.value='';void hub?.input(field,files,event.target.dataset);return;}
      if(field==='make-file'){const file=event.target.files?.[0];event.target.value='';void makeOwn?.choose(file);return;}
      if(field==='make-week'){makeOwn?.week(event.target.value);return;}
      if(field==='megapack-adjust'){megaAdjust(event.target.dataset.adjust,event.target.value);return;}
      if(field==='legacy-image'){const file=event.target.files?.[0];event.target.value='';void replaceLegacyImage(event.target.dataset.id,file);return;}
      if(['make-color','make-part','make-motion','make-pose'].includes(field)){
        const node=event.target,
          patch=field==='make-color'?
            {colors:{[node.dataset.mode]:{[node.dataset.color]:node.value}}}:
            field==='make-part'?
              {
                parts:{
                  [node.dataset.part]:node.checked,
                  ...(node.dataset.part==='frames'?{panel:node.checked,card:node.checked}:['panel','card'].includes(node.dataset.part)&&node.checked?{frames:true}:{})
                }
              }:
              field==='make-pose'?{poses:{[node.dataset.pose]:node.checked}}:{motion:node.value},
          id=node.dataset.id;
        makeWrites=makeWrites.catch(()=>{}).then(()=>makeOwn?.action('adjust',id,{patch}));return;
      }
      if(field==='pet'&&event.target.dataset.key==='name'){const value=event.target.value;petName=null;void savePersonal(data=>{data.pet.name=value;},'name');return;}
      if((field==='pet'||field==='pet-skill')&&(!board||!enabled('planner'))){
        const key=event.target.dataset.key,value=event.target.type==='checkbox'?event.target.checked:event.target.value;
        if(field==='pet-skill'&&Object.hasOwn(root.ReservePonyBrain?.SKILLS||{},key))void savePersonal(data=>{data.pet.skills={...data.pet.skills,[key]:value===true};});
        else if(['enabled','name','knowledge','size','roam','nudges','coat','harness','gear'].includes(key))void savePersonal(data=>{data.pet[key]=value;});return;
      }
      if(board?.change(event))return;
      if(field?.startsWith('review-deck-')){reviewDeck?.change(event);return;}
      const id=event.target?.dataset?.id;
      if(/^local-[\w-]+$/.test(id||'')&&['progress','check-step','personal-name','personal-due','planned-date','estimate','notes'].includes(field)){selectedId=id;readerOpen=true;}
      if(field?.startsWith('hub-')){hub?.input(field,field==='hub-unread'?event.target.checked:event.target.value,event.target.dataset);return;}
      if(field?.startsWith('material-')){materials?.input(field,event.target.value);return;}
      if(field==='customize-course'){
        if(!validArtTarget(event.target.value))return;
        customizeCourseId=event.target.value;customizeStatus='';render();return;
      }
      if(field==='quick-pack-file'){void uploadQuickPack(event.target.files?.[0]);return;}
      if(field==='quick-pack-course'){try{quickUpload?.choose(event.target.dataset.group,event.target.value||null);}catch(error){quickPackError=error.message;render();}return;}
      if(field==='quick-pack-group'){quickUpload?.includeGroup(event.target.dataset.group,event.target.checked);return;}
      if(field==='quick-pack-part'){quickUpload?.includePart(Number(event.target.dataset.index),event.target.checked);return;}
      if(field==='kit-import'){void runKit('kit-import',event.target);return;}
      if(field==='art-upload'){void uploadArtwork(event.target);return;}
      if(field==='art-setting'){
        const key=event.target.dataset.setting,value=event.target.value;
        if(['bannerFit','bannerPosition','titlePlacement'].includes(key)&&validArtTarget(id))savePersonal(data=>{appearanceFor(data,id)[key]=value;});
        // A course's drawing (course-art.js choices); Automatic ('') goes back to the one its name picks.
        else if(key==='subjectArt'&&id!=='all'&&id!=='theme'&&validArtTarget(id)&&(value===''||root.ReserveCourseArt?.choices?.().some(x=>x.id===value)))
          savePersonal(data=>{const pref=appearanceFor(data,id);if(value)pref.subjectArt=value;else delete pref.subjectArt;});
        return;
      }
      // Canvas's menu bar is stored where canvas-nav.js and the popup read it; every open Canvas page follows at once.
      if(field==='canvas-nav'){
        const value=event.target.value;
        if(!NAV_CHOICES.includes(value))return;
        canvasNav=value;
        root.chrome?.storage?.local?.set?.({'reserve:canvasNav':value})?.catch?.(()=>{});
        return;
      }
      if(field==='dark-pages'){
        darkShown=event.target.value==='dark'?'dark':'light';
        root.ReserveDarkPages?.set?.(event.target.value)?.catch?.(()=>{});
        return;
      } // Canvas's pages in the dark (dark-pages.js keeps it)
      if(field==='graphics-detail'){
        const key=event.target.dataset.detail,value=event.target.value;
        void savePersonal(data=>{data.settings.graphicsDetail=root.ReserveCustomization.graphicsDetail({...data.settings.graphicsDetail,[key]:value});});
        return;
      }
      if(field==='setting'){
        const key=event.target.dataset.setting;
        if(![
          'theme',
          'accent',
          'motion',
          'graphics',
          'livingArt',
          'readingFont',
          'greeting',
          'font',
          'density',
          'textSize',
          'dashboardLayout',
          'showCourseStrip',
          'showGrades',
          'showRecentGrades',
          ...Object.keys(root.ReserveCustomization?.defaults||{})
        ].includes(key))
          return;
        const value=event.target.dataset.onoff==='true'?
          (event.target.checked?'on':'off'):
          event.target.type==='checkbox'?
            event.target.checked:
            key==='nightArt'?
              Math.max(0,Math.min(100,Math.round(Number(event.target.value)||0))):
              key==='dockScale'?Math.max(.7,Math.min(1.5,Math.round((Number(event.target.value)||1)*100)/100)):event.target.value;
        void saveAppearance(key,value);return;
      }
      if(/^(?:\d+|quiz-\d+|local-[\w-]+)$/.test(id||'')){
        if(['course-name','planned-date','estimate','notes','personal-name','personal-due'].includes(field)){const draft=stageDraft(event.target);if(draft)persistDraft(draft);return;}
        if(field==='course-color'&&/^\d+$/.test(id)){
          const value=event.target.value;
          savePersonal(data=>{const prefs=data.settings.coursePrefs||(data.settings.coursePrefs={});prefs[id]={...prefs[id],color:value};});
          return;
        }
        if(field==='course-visible'&&/^\d+$/.test(id)){const checked=event.target.checked;savePersonal(data=>{C.setCourseVisible(data.settings,id,checked);});return;}
        if(['progress','check-step'].includes(field)){
          const value=event.target.value,checked=event.target.checked,step=event.target.dataset.step;
          savePersonal(data=>{
            const task=data.tasks[id]||(data.tasks[id]={});
            if(field==='progress'){task.progress=value;if(value!=='done')task.checkedOff=false;}
            if(field==='check-step'){const entry=task.checklist?.find(x=>x.id===step);if(entry)entry.done=checked;}
          });
          return;
        }
      }
      // A pointer-chosen course (heading select, rail hidden) reads its snapshot before the switch.
      const snapshot=field==='course'&&container.dataset.input==='pointer'?motion?.snapshot?.(event.target)||null:null;
      if(field==='course'){switchCourse(event.target.value);if(workspace==='inbox')hub?.setCourse?.(state.courseId);}
      if(field==='mode'){readerOpen=false;state.mode=event.target.value;state.day='';visibleLimit=60;}
      // Keyboard select changes stay immediate.
      if(field==='course'||field==='mode'){
        render(snapshot?{tabMotion:true,motionTarget:'.rd-workspace',motionKind:'course',snapshot}:{});
        if(field==='course'){materials?.activate(state.courseId);if(workspace==='materials')materials?.load(state.courseId);if(workspace==='hub')hub?.loadCourse(state.courseId);}
      }
    }

    // when Tab was last pressed (onKeydown): a focus loss right after it is the student tabbing on
    let tabAt=0;
    function onFocusout(event){
      // Some input methods report input and blur without a change event.
      const left=event.target?.dataset;
      if(['course-name','estimate','planned-date','notes','personal-name','personal-due'].includes(left?.rdField)||petName!==null&&left?.rdField==='pet'&&left.key==='name')onChange(event);
      // Phones: Tab or Shift+Tab out of the open drawer closes it (it is non-modal), so focus never sits
      onHeaderFocusout(event);
      // under its scrim. Only a real destination counts: a lost window focus (no relatedTarget) keeps it open.
      const next=event.relatedTarget;
      // The reader sheet makes the Canvas Harness parts it covers inert, but Tab past its last control leaves Canvas Harness for the
      if(next&&drawerOpen()&&event.target?.closest?.('.rd-course-rail')&&!container.querySelector('.rd-shell .rd-course-rail')?.contains?.(next)&&!next.closest?.('.rd-drawer-button'))
        setDrawer(false,{focus:false});
      // page around it (Canvas's own links, which the sheet may cover) or for the browser: that closes the sheet, and
      // focus stays where Tab put it. Without a destination only a Tab counts (a lost window focus keeps it open).
      else if(readerOpen&&workspace==='work'&&sheet()&&event.target?.closest?.('.rd-reader')&&(next?!container.contains?.(next):Date.now()-tabAt<400)){
        readerOpen=false;
        render({preserveFocus:false});
      }
    }

    function stageDraft(target){
      const field=target?.dataset?.rdField,id=target?.dataset?.id;
      if(!['course-name','planned-date','estimate','notes','personal-name','personal-due'].includes(field)||!/^(?:\d+|quiz-\d+|local-[\w-]+)$/.test(id||''))return null;
      if(field==='course-name'&&!/^\d+$/.test(id))return null;
      if(field.startsWith('personal-')&&!personal.customTasks?.some(x=>x.id===id))return null;
      let value=String(target.value||'').slice(0,field==='notes'?20000:field==='course-name'?100:field==='personal-name'?200:30);const key=`${field}:${id}`,previous=drafts.get(key);
      // The name field starts filled with Canvas's name: that name (or one stored before this rule) is saved as none.
      if(field==='course-name'&&C.courseOwnName){
        const raw=(currentSnapshot.courses||[]).find(course=>String(course?.id)===id),canvas=raw?C.normalizeCourse(raw):{};
        value=C.courseOwnName(value,[canvas.name,canvas.nickname]);
      }
      if(previous?.value===value)return previous;
      const task=personal.tasks?.[id]||{},
        reminder=personal.customTasks?.find(x=>x.id===id),
        current=field==='personal-name'?
          reminder?.name:
          field==='personal-due'?reminder?.dueAt:field==='course-name'?personal.settings?.coursePrefs?.[id]?.name:field==='planned-date'?task.plannedDate:field==='notes'?task.notes:task.estimate;
      let unchanged=field==='estimate'?(current||0)===Math.min(1440,Math.max(0,Number(value)||0)):(current||'')===value;
      if(field==='personal-due'){try{unchanged=(current||null)===(value?U.wallTimeToISO(value,settings().timeZone||'America/New_York'):null);}catch{unchanged=false;}}
      if(!previous&&unchanged)return null;
      const draft={field,id,value,key,pending:null};drafts.set(key,draft);return draft;
    }

    function writeDraft(data,{field,id,value}){
        if(field==='personal-name'||field==='personal-due'){
          const reminder=data.customTasks.find(x=>x.id===id);
          if(!reminder)throw Error('This reminder is no longer available.');
          if(field==='personal-name'){if(!value.trim())throw Error('Give the reminder a title.');reminder.name=value.trim();}
          else reminder.dueAt=value?U.wallTimeToISO(value,settings().timeZone||'America/New_York'):null;
          return;
        }
        // (no name of their own: the key goes, and the course's preferences with it when nothing else is in them)
        if(field==='course-name'){
          const prefs=data.settings.coursePrefs||(data.settings.coursePrefs={});
          if(value)prefs[id]={...prefs[id],name:value};else if(prefs[id]){const {name,...rest}=prefs[id];if(Object.keys(rest).length)prefs[id]=rest;else delete prefs[id];}
          return;
        }
        const task=data.tasks[id]||(data.tasks[id]={});
        if(field==='planned-date')task.plannedDate=value;
        if(field==='estimate')task.estimate=Math.min(1440,Math.max(0,Number(value)||0));
        if(field==='notes')task.notes=value;
    }
    function persistDraft(draft){
      if(draft.pending)return draft.pending;
      draft.pending=savePersonal(data=>writeDraft(data,draft)).then(saved=>{
        draft.pending=null;
        if(saved&&drafts.get(draft.key)===draft)drafts.delete(draft.key);
        if(saved&&!drafts.size&&transientStatus.startsWith('Could not save:'))transientStatus='';
        render();return saved;
      });
      return draft.pending;
    }

    // The page is going (content.js, inside store.leaving): what is typed and not saved yet is sent off now, a save that waits for
    // its answer included.
    function keepTyped(){for(const draft of drafts.values())void store.update(data=>writeDraft(data,draft))?.catch?.(()=>{});void board?.flush?.()?.catch?.(()=>{});}
    function flushDrafts(){clearTimeout(draftTimer);return Promise.all([...drafts.values()].map(persistDraft));}

    async function addStep(id){
      if(!/^(?:\d+|quiz-\d+|local-[\w-]+)$/.test(id||''))return;
      const input=container.querySelector(`[data-rd-field="new-step"][data-id="${id}"]`),text=input?.value.trim().slice(0,300);
      if(!text){input?.focus?.();return;}
      if((personal.tasks?.[id]?.checklist?.length||0)>=100){stepDrafts.set(id,input.value);transientStatus='This plan already has 100 steps.';render();return;}
      // The field is free at once: a second Enter adds nothing twice, and the next step typed while this one is saved stays.
      stepDrafts.delete(id);input.value='';
      const saved=await savePersonal(data=>{
        const task=data.tasks[id]||(data.tasks[id]={});
        const steps=task.checklist||(task.checklist=[]);
        steps.push({id:root.crypto?.randomUUID?.()||`step-${Date.now()}-${steps.length}`,text,done:false});
      });
      const next=container.querySelector(`[data-rd-field="new-step"][data-id="${id}"]`);if(saved){next?.focus();return;}
      const back=[text,stepDrafts.get(id)||''].filter(s=>s.trim()).join(', ').slice(0,300);stepDrafts.set(id,back);if(next)next.value=back;
    }

    // A desktop preview stays beside the list. Only reveal an offscreen pane: where the page is one column its card stands
    // below the list, so the page goes down to it, the card gets its close circle, and that (or Escape) leads back to the
    // row at the place the list was left.
    const workColumn=()=>container.querySelector('.rd-shell > .rd-workspace');
    function forgetPlace(){listPlace=null;if('readerAway' in container.dataset)delete container.dataset.readerAway;}
    function revealReader(){
      const panel=container.querySelector('.rd-reader'),rect=panel?.getBoundingClientRect?.();
      if(!rect||!(rect.top<0||rect.top>root.innerHeight-100))return;
      const place={id:selectedId,y:root.scrollY||0,top:workColumn()?.scrollTop||0};
      panel.scrollIntoView({block:'start',behavior:'instant'});
      if(!sheet()){listPlace=place;container.dataset.readerAway='';}
    }
    function backToList(){
      const place=listPlace;forgetPlace();if(!place||place.id!==selectedId||workspace!=='work')return false;
      const column=workColumn();if(column)column.scrollTop=place.top;root.scrollTo?.({top:place.y,behavior:'instant'});
      container.querySelector(`[data-rd-action="preview"][data-id="${selectedId}"]`)?.focus({preventScroll:true});return true;
    }
    function showPreview(id,event,snapshot=null){
      let ctx=buildContext();const item=ctx.items.find(x=>x.id===String(id));
      if(!item)return;
      if(selectedId===String(id)&&readerOpen&&container.dataset.workspace==='work'){revealReader();return;}
      // Work of another course (a Planner card, the clock's next due) opens under All courses, as Quick open's does.
      if(state.courseId!=='all'&&state.courseId!==String(item.courseId)&&switchCourse('all'))ctx=buildContext();
      if(!ctx.filtered.items.some(x=>x.id===item.id)){
        state.query='';
        state.day='';
        state.mode=C.isWorkComplete(item,personal.tasks?.[item.id])?
          'completed':
          item.personal&&personal.tasks?.[item.id]?.plannedDate===dayKey(Date.now(),settings().timeZone)?'planned':item.dueAt?'dated':'undated';
      }
      selectedId=String(id);readerOpen=true;readerTab=item.personal?'plan':'details';
      render({tabMotion:event.detail>0,motionTarget:'.rd-reader-content',motionKind:'reader',snapshot});
      revealReader();
      if(!event.detail)container.querySelector('#rd-reader-title')?.focus({preventScroll:true});
    }

    function toggleSelection(id){
      if(archiving)return;
      if(selectionIds.has(id))selectionIds.delete(id);
      else if(selectionIds.size<200)selectionIds.add(id);
      else {transientStatus='Select up to 200 items at a time.';}
      render();toolbox?.update();syncSelectionDock();
    }
    // The bar with Archive sits in the desk's toolbar. Far down a long list that toolbar is out of sight, so a copy of the
    // bar follows the window instead (selection.css: .rd-selection-float).
    function syncSelectionDock(){
      if(destroyed)return;
      try{
        const slot=selectionIds.size?container.querySelector?.('.rd-selection-slot'):null,box=slot?.getBoundingClientRect?.();
        const away=!!box&&(box.bottom<56||box.top>(root.innerHeight||0)),had=typeof container.getAttribute?.('data-selection-away')==='string';
        if(away&&!had)container.setAttribute?.('data-selection-away','');else if(!away&&had)container.removeAttribute?.('data-selection-away');
      }catch{}
    }
    let selectionDockFrame=0;
    container.addEventListener?.('scroll',()=>{
      if(selectionDockFrame||!selectionIds.size)return;
      selectionDockFrame=root.requestAnimationFrame?.(()=>{selectionDockFrame=0;syncSelectionDock();})||0;
    },{capture:true,passive:true});
    // Archive puts the chosen work away in Canvas Harness only (checkedOff, never Canvas). The note lists each thing with its course;
    // Undo all puts every one back (each to the value it had, read inside the same save); Put back takes one.
    async function archiveSelection(undo=false){
      if(undo)return putBack(note.entries.map(x=>x.id));
      if(archiving)return;const ctx=buildContext();
      const chosen=ctx.items.filter(x=>selectionIds.has('assignment:'+x.courseId+':'+x.id)).map(x=>
        ({id:String(x.id),key:'assignment:'+x.courseId+':'+x.id,previous:undefined,kind:'archive',...noteFacts(x,ctx)}));
      if(!chosen.length)return;
      // (Archive goes away with the selection: focus that was on it moves to the note's Undo, not to the page's start)
      const fromArchive=container.getRootNode?.()?.activeElement?.dataset?.rdAction==='selection-archive';
      archiving=true;render();drawNote();
      let saved=false;
      try{
        saved=await savePersonal(data=>{for(const x of chosen){const task={...data.tasks[x.id]};x.previous=task.checkedOff;task.checkedOff=true;data.tasks[x.id]=task;}});
      }
      catch{saved=false;}
      finally{archiving=false;}
      if(!saved||destroyed){render();syncSelectionDock();drawNote();return;}
      for(const x of chosen)selectionIds.delete(x.key);
      noteAdd(chosen);
      render();toolbox?.update();syncSelectionDock();drawNote();
      if(fromArchive&&note.node)note.node.querySelector?.('[data-rd-action="selection-undo"]')?.focus?.({preventScroll:true});
    }
    // What the note says about one item: its name, its course and the course's colour, and the day it is due.
    function noteFacts(item,ctx=buildContext()){
      const course=ctx.courseMap?.get?.(String(item.courseId)),due=dateMs(item.dueAt);
      return {
        name:String(item.name||'Untitled'),
        course:String(course?.name||''),
        color:/^#[0-9a-f]{6}$/i.test(course?.color||'')?course.color:'',
        due:due===null?'':formatDate(due,ctx.s.timeZone,{weekday:'short',month:'short',day:'numeric'})
      };
    }
    // A second change while the note shows joins it, newest first; a thing already listed keeps the value it had first.
    function noteAdd(list){
      const old=new Map(note.entries.map(x=>[x.id,x]));
      const fresh=list.map(x=>old.has(x.id)?{...x,previous:old.get(x.id).previous}:x);
      note.entries=[...fresh,...note.entries.filter(x=>!fresh.some(y=>y.id===x.id))].slice(0,200);
      // It comes as one line: open, its list lay over the reader's buttons. Show opens the list;
      // a change while the list is open joins it there, a change while it is folded leaves it folded (its count ticks).
      const showing=note.phase==='open';note.phase='open';if(!showing)note.folded=true;note.putBack=0;note.bump++;
      clearTimeout(note.leaveTimer);note.leaveTimer=0;if(!note.folded)armFold();
      archiveUndo=note.entries.filter(x=>x.kind==='archive');if(!archiveUndo.length)archiveUndo=null;
    }
    // work the Planner gave days at once (a suggestion pressed, or Plan all): one note, one Undo for all of it; Undo
    // puts each back where it was, unless it has been moved again since
    function notePlanned(list){
      try{
        const ctx=buildContext(),byId=new Map(ctx.items.map(x=>[String(x.id),x])),rows=(Array.isArray(list)?list:[]).map(x=>{
          const item=byId.get(String(x?.id));
          const day=typeof x.day==='string'?x.day:'';
          if(!item||day&&!/^\d{4}-\d{2}-\d{2}$/.test(day))return null;
          return {
            ...noteFacts(item,ctx),
            id:'plan:'+String(x.id),
            taskId:String(x.id),
            kind:'plan',
            day,
            previous:x.previous&&typeof x.previous==='object'?{...x.previous}:{plannedDate:''},
            due:day?formatDate(Date.parse(day+'T12:00:00Z'),'UTC',{weekday:'short',month:'short',day:'numeric'}):'No date'
          };
        }).filter(Boolean);
        if(!rows.length)return false;noteAdd(rows);render();drawNote();return true;}catch{return false;}
    }
    // the Planner's Tick all on its overdue list: every one marked done (the Planner has saved it), one note, one Undo
    function noteDone(ids){
      try{
        const ctx=buildContext(),byId=new Map(ctx.items.map(x=>[String(x.id),x])),rows=(Array.isArray(ids)?ids:[]).map(id=>{
          const item=byId.get(String(id));
          return item?{id:String(id),key:'assignment:'+item.courseId+':'+item.id,previous:undefined,kind:'done',...noteFacts(item,ctx)}:null;
        }).filter(Boolean);
        if(!rows.length)return false;noteAdd(rows);render();drawNote();return true;}catch{return false;}
    }
    // a task added from the top bar on any tab: the note says where it went; its Undo takes the new task out again
    function noteAdded(list){
      try{
        const ctx=buildContext(),byId=new Map(ctx.items.map(x=>[String(x.id),x])),today=dayKey(Date.now(),ctx.s.timeZone),rows=(Array.isArray(list)?list:[]).map(x=>{
          const item=byId.get(String(x?.id));
          if(!item)return null;
          const day=typeof x.day==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x.day)?x.day:'';
          return {
            ...noteFacts(item,ctx),
            id:'add:'+String(x.id),
            taskId:String(x.id),
            kind:'add',
            due:!day?'No date':day===today?'Today':formatDate(Date.parse(day+'T12:00:00Z'),'UTC',{weekday:'short',month:'short',day:'numeric'})
          };
        }).filter(Boolean);
        if(!rows.length)return false;noteAdd(rows);render();drawNote();return true;}catch{return false;}
    }
    // an own task deleted from its sheet in the Planner: the note says so; its Undo puts the whole task back
    function noteGone(list){
      try{
        const ctx=buildContext(),
          rows=(Array.isArray(list)?list:[]).filter(x=>x?.task&&/^local-[\w-]+$/.test(String(x.id||''))).map(x=>({...noteFacts(x.task,ctx),id:'gone:'+x.id,taskId:String(x.id),kind:'gone',kept:x}));
        if(!rows.length)return false;
        // (what the note still offered for it, Added or Marked done, has nothing left to act on)
        const ids=new Set(rows.map(x=>x.taskId));note.entries=note.entries.filter(x=>!ids.has(String(x.taskId||x.id)));
        noteAdd(rows);render();drawNote();return true;}catch{return false;}
    }
    // a step taken out of a task, a repeating task's day skipped: the change that puts it back is given with it (undo). The
    // same task skipped again: one line in the note, and its Undo takes both back, the newer first
    function noteUndo(list){
      try{
        const ctx=buildContext(),byId=new Map(ctx.items.map(x=>[String(x.id),x])),rows=(Array.isArray(list)?list:[]).map(x=>{
          const item=byId.get(String(x?.taskId));
          return !item||typeof x.undo!=='function'?
            null:
            {
              ...noteFacts(item,ctx),
              ...(x.kind==='step'?{name:String(x.name||'Step'),course:String(item.name||'')}:{}),
              due:'',
              id:x.kind+':'+x.id,
              taskId:String(x.taskId),
              kind:x.kind,
              undo:x.undo
            };
        }).filter(Boolean);
        for(const x of rows){const before=note.entries.find(y=>y.id===x.id)?.undo,now=x.undo;if(before)x.undo=data=>{now(data);before(data);};}
        if(!rows.length)return false;noteAdd(rows);render();drawNote();return true;}catch{return false;}
    }
    // The reader's own list of steps: a step taken out goes back to its place in the list, once, with what it said.
    async function takeStepOut(id,step){
      if(!/^(?:\d+|quiz-\d+|local-[\w-]+)$/.test(id||''))return;
      let kept=null;
      const saved=await savePersonal(data=>{
        const list=data.tasks[id]?.checklist||[],at=list.findIndex(x=>x.id===step);
        if(at<0)return;
        kept={at,step:{...list[at]}};
        data.tasks[id].checklist=list.filter(x=>x.id!==step);
      });
      if(!saved||!kept||destroyed)return;
      noteUndo([{id:step,taskId:id,kind:'step',name:kept.step.text,undo:data=>{
        const task=data.tasks[id]||(data.tasks[id]={}),list=task.checklist||(task.checklist=[]);
        if(!list.some(x=>x.id===step))list.splice(Math.min(kept.at,list.length),0,kept.step);
      }}]);
    }
    async function putBack(ids){
      if(archiving)return;const chosen=note.entries.filter(x=>ids.includes(x.id));if(!chosen.length)return;
      archiving=true;render();drawNote();
      let saved=false;
      try{
        saved=await savePersonal(data=>{
          for(const x of chosen){
            if(typeof x.undo==='function'){x.undo(data);continue;}
            if(x.kind==='gone'){root.ReservePlanner?.restore?.(x.kept)(data);continue;}
            if(x.kind==='add'){if(/^local-[\w-]+$/.test(x.taskId||'')){data.customTasks=(data.customTasks||[]).filter(t=>t&&t.id!==x.taskId);delete data.tasks[x.taskId];}continue;}
            if(x.kind==='plan'){
              const t=data.tasks?.[x.taskId];
              if(t&&(t.plannedDate||'')===(x.day||'')){
                t.plannedDate=x.previous?.plannedDate||'';
                if(x.previous&&Object.hasOwn(x.previous,'plannedTime'))t.plannedTime=x.previous.plannedTime;else delete t.plannedTime;
              }
              continue;
            }
            const task={...data.tasks[x.id]};
            if(x.kind==='done')task.checkedOff=false;else if(x.previous===undefined)delete task.checkedOff;else task.checkedOff=x.previous;
            data.tasks[x.id]=task;
          }
        });
      }
      catch{saved=false;}
      finally{archiving=false;}
      if(!saved||destroyed){render();drawNote();return;}
      note.entries=note.entries.filter(x=>!ids.includes(x.id));archiveUndo=note.entries.filter(x=>x.kind==='archive');if(!archiveUndo.length)archiveUndo=null;
      if(!note.entries.length){note.phase='done';note.putBack=chosen.length;clearTimeout(note.foldTimer);note.leaveTimer=setTimeout(noteLeave,1800);note.leaveTimer?.unref?.();}
      else note.bump++;
      render();toolbox?.update();syncSelectionDock();drawNote();
    }
    // After a few quiet seconds the note folds to its head line (Undo all stays on it); a pointer or focus on it waits.
    function armFold(){
      clearTimeout(note.foldTimer);
      note.foldTimer=setTimeout(()=>{
        note.foldTimer=0;
        if(destroyed||note.phase!=='open'||note.folded)return;
        const n=note.node||null,active=container.getRootNode?.()?.activeElement;
        if(n&&(n.matches?.(':hover')||n.contains?.(active))){armFold();return;}
        note.folded=true;
        drawNote();
      },8000);
      note.foldTimer?.unref?.();
    }
    function noteLeave(){
      clearTimeout(note.foldTimer);clearTimeout(note.leaveTimer);note.foldTimer=note.leaveTimer=0;
      if(!note.phase)return;const n=note.node||null,hadFocus=!!n?.contains?.(container.getRootNode?.()?.activeElement);
      note.phase='';note.entries=[];note.putBack=0;note.folded=false;note.count=0;archiveUndo=null;
      if(n){
        n.setAttribute('data-state','leaving');
        n.removeAttribute('data-enter');
        const off=container.dataset.motionStyle==='off'||container.hasAttribute?.('data-kb')||!!root.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
        note.leaveTimer=setTimeout(()=>{note.leaveTimer=0;if(!note.phase){n.hidden=true;note.body.replaceChildren();note.drawn='';container.removeAttribute?.('data-note-on');}},off?0:240);
      }
      // focus goes back where it came from (or, when that has gone with the change, to the list's heading)
      if(hadFocus){
        const back=note.returnTo;
        note.returnTo=null;
        (back?.isConnected&&back.getClientRects?.().length?back:container.querySelector('#rd-work-title'))?.focus?.({preventScroll:true});
      }
    }
    function drawNote(){try{drawNoteNow();}catch{}}
    function drawNoteNow(){
      if(destroyed||note.node===false)return;
      if(!note.phase){
        if(note.node&&!note.leaveTimer&&!note.node.hidden){
          note.node.hidden=true;
          note.body.replaceChildren();
          note.live.textContent='';
          note.drawn='';
          container.removeAttribute?.('data-note-on');
        }
        return;
      }
      let n=note.node;
      if(!n){
        n=document.createElement('section');
        if(n===container||typeof n?.append!=='function'){note.node=false;return;}
        note.node=n;
        n.className='rd-note';
        n.setAttribute('data-rd-keep','');
        n.setAttribute('aria-label','Recent change');
        n.addEventListener('keydown',event=>{if(event.key==='Escape'){event.stopPropagation();noteLeave();}});
        n.addEventListener('focusin',event=>{if(event.relatedTarget&&!n.contains(event.relatedTarget))note.returnTo=event.relatedTarget;});
        // one polite live line that stays while the drawing under it is redrawn, so each change is read out once
        note.live=document.createElement('p');
        note.live.className='rd-sr-only';
        note.live.setAttribute('role','status');
        note.live.setAttribute('aria-live','polite');
        note.body=document.createElement('div');
        note.body.className='rd-note-body';
        n.append(note.live,note.body);
      }
      if(n.parentNode!==container)container.append(n);
      const state=note.phase==='done'?'done':note.folded?'folded':'open',key=JSON.stringify([state,note.entries.map(x=>x.id),note.putBack,archiving,note.bump]);
      if(note.drawn===key&&!n.hidden)return;
      const firstDraw=!note.drawn||n.hidden||n.getAttribute('data-state')==='leaving';
      const before=new Set(Array.from(n.querySelectorAll('[data-note-id]'),el=>el.getAttribute('data-note-id')));
      const focused=n.contains(container.getRootNode?.()?.activeElement)?container.getRootNode().activeElement:null,
        focusKey=focused?(focused.dataset.rdAction||'')+'|'+(focused.dataset.id||''):'';
      // (data-turn: it has just folded or opened, the one time the paper settles; a redraw in the same state stays still)
      // (data-note-on on the dashboard while the slip shows: Biscuit's layer then lies under it, selection.css)
      const was=n.getAttribute('data-state');n.hidden=false;n.setAttribute('data-state',state);if(!container.hasAttribute?.('data-note-on'))container.setAttribute?.('data-note-on','');
      if(!firstDraw&&was&&was!==state&&was!=='leaving'&&state!=='done')n.setAttribute('data-turn','');else n.removeAttribute('data-turn');
      const drawn=View.noteHTML?.({entries:note.entries,state,putBack:note.putBack,busy:archiving},{E,icon})||{said:'',html:''};
      note.body.innerHTML=drawn.html;if(note.live.textContent!==drawn.said)note.live.textContent=drawn.said;
      if(!firstDraw)for(const el of n.querySelectorAll('[data-note-id]'))if(!before.has(el.getAttribute('data-note-id')))el.setAttribute('data-new','');
      // (the entrance mark goes once it has played, so a later switch from the keyboard to the mouse never replays it
      //  under a press: the first click on Undo after a task added by Enter slid the slip away and missed)
      if(firstDraw){
        n.setAttribute('data-enter','');
        clearTimeout(note.enterTimer);
        note.enterTimer=setTimeout(()=>{if(n.hasAttribute?.('data-enter'))n.removeAttribute('data-enter');},320);
        note.enterTimer?.unref?.();
      }
      else n.removeAttribute('data-enter');
      if(!firstDraw&&state!=='done'&&note.count>0&&note.entries.length>note.count)n.querySelector('.rd-note-count')?.setAttribute('data-bump','');
      note.count=note.entries.length;
      if(focusKey){
        const [a,id]=focusKey.split('|');
        (n.querySelector(`[data-rd-action="${a}"]${id?`[data-id="${CSS.escape(id)}"]`:''}`)||n.querySelector('[data-rd-action="selection-undo"],[data-rd-action="note-close"]'))?.focus({preventScroll:true});
      }
      note.drawn=key;
    }
    async function checkOff(id,done,event,snapshot=null){
      const item=buildContext().items.find(item=>item.id===id);
      if(!item||checkingOff.has(id))return;
      // A pointer check-off that removes the row plays its exit first, because
      checkingOff.add(id);checkOffNotice=null;
      // the store update re-renders the list synchronously.
      const ctx=buildContext();
      const leaves=done&&
        !Model.filterAssignments(ctx.items,{...state,now:ctx.now,timeZone:ctx.s.timeZone,local:{...ctx.local,[id]:{...ctx.local[id],checkedOff:true}}}).items.some(x=>
          x.id===id);
      // The row that slides up under a resting cursor must not show a hover tick it never earned.
      const exit=leaves&&event.detail>0&&container.dataset.input==='pointer'?motion?.leave?.(container.querySelector(`.rd-assignment[data-preview-id="${id}"]`)):null;
      if(exit)container.dataset.hoverHold='true';
      if(exit)await exit.finished;
      const saved=await savePersonal(data=>{data.tasks[id]={...data.tasks[id],checkedOff:done};});
      checkingOff.delete(id);
      if(!saved||destroyed){exit?.cancel();return;}
      // Marked done joins the change note (it used to be a toast of its own); putting it back anywhere takes it off.
      checkOffNotice=null;
      if(done)noteAdd([{id:String(id),key:'assignment:'+item.courseId+':'+item.id,previous:undefined,kind:'done',...noteFacts(item,ctx)}]);
      else if(note.entries.some(x=>x.id===String(id))){
        note.entries=note.entries.filter(x=>x.id!==String(id));
        archiveUndo=note.entries.filter(x=>x.kind==='archive');
        if(!archiveUndo.length)archiveUndo=null;
        if(note.entries.length)note.bump++;else noteLeave();
      }
      drawNote();
      // A departed row already closed its gap; a row that stays or returns
      if(done)board?.finished('done',id);
      // gets a short entrance of its own instead of replaying the whole list.
      render(exit?{}:{tabMotion:event.detail>0,motionTarget:`.rd-assignment[data-preview-id="${id}"]`,motionKind:'filter',snapshot});
      exit?.cancel();
      // (from the keyboard, focus goes to what takes this one back: the row's own Undo where the row stays, else the note's
      //  Put back for it, or its Undo when it is the only thing; it used to be the Marked done toast's Undo)
      //  (folded with more than one thing: Show, which opens the list with this thing's Put back)
      const back=note.node?
        note.node.querySelector?.('[data-rd-action="note-undo"][data-id="'+id+'"]')||note.node.querySelector?.(note.entries.length===1?'[data-rd-action="selection-undo"]':'[data-rd-action="note-open"]'):
        null;
      const next=done?container.querySelector('[data-rd-action="undo-check-off"][data-id="'+id+'"]')||back:container.querySelector('[data-rd-action="check-off"][data-id="'+id+'"]');
      if(!event.detail)next?.focus({preventScroll:true});
    }

    // The phone drawer (refresh.css section 16): the course rail slides in over a scrim. It is
    // non-modal; Esc, the scrim, its close button and any pick close it. Focus moves into it
    // on open and back to its trigger on close.
    // (the page's own width, as the style sheets are fitted to it: in a side of Split the window is wider than the page)
    const phone=()=>{if(container.dataset.pdfRail==='column')return false;const w=Number(root.ReservePageWidth?.())||0;return w>0?w<=600:!!root.matchMedia?.('(max-width: 600px)')?.matches;};
    // With the courses in the dock or across the top the reading card stands in the page (responsive-layout.css), it covers
    // nothing: what is around it stays in use, and Tab goes on from it.
    const sheet=()=>phone()&&!['dock','topbar'].includes(container.dataset.courseNavigation);
    // (Home beside the PDF reader is narrower than the window: its width rules are fitted to the page's width,
    //  content.js ReservePageWidth, so the drawer is there in a wide window too and closes as on a phone. Only the
    //  drawer: the reading sheet's rules do not apply there, because beside the reader the reading card is a card of
    //  the column, not a sheet over the list)
    const drawerWidth=()=>phone()||(w=>Number.isFinite(w)&&w>0&&w<=600)(root.ReservePageWidth?.());
    const drawerOpen=()=>container.dataset.drawer==='open'&&drawerWidth();
    function setDrawer(open,{focus=true}={}){
      const trigger=container.querySelector('.rd-drawer-button'),within=container.querySelector('.rd-shell .rd-course-rail')?.contains?.(container.getRootNode?.()?.activeElement);
      // (shut: marked while it slides out, so a page that only got narrower does not slide it: refresh.css)
      if(!open&&container.dataset.drawer==='open'){container.dataset.drawerShut='';setTimeout(()=>{delete container.dataset.drawerShut;},400);}
      if(open){container.dataset.drawer='open';delete container.dataset.drawerShut;}else delete container.dataset.drawer;
      // Like the Tools dock, the open drawer lifts the host's paint isolation so it covers Canvas's own chrome.
      trigger?.setAttribute('aria-expanded',String(open));queueRail();
      container.getRootNode?.()?.host?.toggleAttribute?.('data-reserve-drawer',open);
      if(focus&&open)container.querySelector('.rd-drawer-close')?.focus({preventScroll:true});
      else if(focus&&(within||!container.contains?.(container.getRootNode?.()?.activeElement)))trigger?.focus({preventScroll:true});
    }
    // Back to the list: on a phone this closes the reader sheet; focus returns to the row it came from.
    // Scrolled past: on desktop the workspace column scrolls by itself (the page does not: refresh.css), so a heading
    // is out of sight once it is above the column's top; on phones, above the window's.
    function above(rect){
      const column=container.querySelector('.rd-shell > .rd-workspace'),scrolls=!!column&&column.scrollHeight>column.clientHeight+1;
      return rect.top<(scrolls?column.getBoundingClientRect().top:0)-1;
    }
    function closePreview(){
      readerOpen=false;
      render();
      const previous=container.querySelector(`[data-rd-action="preview"][data-id="${selectedId}"]`);
      previous?.scrollIntoView({block:'nearest',behavior:'instant'});
      previous?.focus({preventScroll:true});
    }

    function actionEnabled(action,button){
      if(container.dataset.chLinksPending&&(action?.startsWith('preferences-')||action?.startsWith('make-')))return false;
      if(action?.startsWith('hub-own-'))return !container.dataset.chLinksPending&&enabled('course-files')&&enabled('course-hub');
      if(action?.startsWith('make-'))return enabled('customization');
      if(action?.startsWith('megapack-'))return !container.dataset.chLinksPending&&enabled('customization')&&enabled('scene-themes');
      const feature={
        'deadline-changes':'deadline-changes',
        planner:'planner',
        grades:'grades',
        'more-grades':'grades',
        'grades-visibility':'grades',
        'hidden-courses':'customization',
        accent:'customization',
        theme:'customization',
        'course-up':'customization',
        'course-down':'customization',
        'layout-preset':'arrange',
        'layout-reset':'arrange',
        'layout-undo':'arrange',
        toolbox:'tools',
        capture:'tools',
        'selection-ai':'ai',
        'select-source':'ai',
        'open-hub':'course-hub',
        'open-materials':'materials'
      }[action];
      if(feature&&!enabled(feature))return false;
      if(action==='customize-tab')return ['features','settings'].includes(button?.dataset.value)||enabled('customization')&&(root.ReserveCustomizeUI?.tabs()||[]).some(([key])=>key===button?.dataset.value);
      if(action?.startsWith('layout-'))return enabled('customization')&&enabled('arrange');
      if(action?.includes('capture')&&!enabled('tools'))return false;
      if(['selection-ai','capture','toolbox'].includes(action)&&!enabled('tools'))return false;
      if(action?.startsWith('quick-pack-'))return enabled('customization')&&enabled('course-art')&&enabled('quick-pack');
      if(action?.startsWith('kit-')||action?.startsWith('art-')||action==='course-reset')return enabled('customization')&&enabled('course-art')&&!!root.ReserveCustomArt;
      if(action?.startsWith('hub-'))return enabled('course-hub');
      if(action?.startsWith('material-'))return enabled('materials');
      if(action?.startsWith('arrange-'))return enabled('arrange');
      if(action==='open-aid')return enabled('ai')&&enabled('tools');
      if(action==='workspace'||action==='course-section')return workspaceEnabled(button.dataset.tab);
      return true;
    }
    const guard=pressGuard(container);
    function onClick(event){
      if(guard.click(event))return;
      watchFileBox(event.target);
      const candidate=event.target.closest?.('[data-rd-action]');
      if(candidate&&!actionEnabled(candidate.dataset.rdAction,candidate))return;
      panelFocus?.press(candidate);
      if(candidate?.dataset.rdAction?.startsWith('preferences-')){void preferences?.action(candidate.dataset.rdAction.slice(12));return;}
      // (a tab opens at its top: the panel kept the last tab's place, so a tab opened halfway down, or at its end)
      // (a tab press can also pick the artwork it opens on, and the slot to show: Look's "Adjust" on your own banner)
      if(candidate?.dataset.rdAction==='customize-tab'){
        customizeTab=candidate.dataset.value||'layout';
        if(candidate.dataset.course&&validArtTarget(candidate.dataset.course))customizeCourseId=candidate.dataset.course;
        if(!renderPanel())render();
        const slot=['banner','card','background'].includes(candidate.dataset.slot)?container.querySelector(`.ch-art-slot[data-kind="${candidate.dataset.slot}"]`):null;
        if(slot){slot.scrollIntoView?.({block:'center'});slot.focus?.({preventScroll:true});}
        else{const tab=container.querySelector('.cz-tab[aria-selected="true"]');for(let n=tab;n&&n!==container;n=n.parentElement)if(n.scrollTop)n.scrollTop=0;tab?.focus({preventScroll:true});}
        return;
      }
      if(candidate?.dataset.rdAction==='hidden-courses')customizeTab='courses';
      if(!candidate&&pdfRail?.headingPress(event))return;
      if(arrange?.click(event))return;
      if(candidate&&/^pet-(?:routine-remove|reset-learning)$/.test(candidate.dataset.rdAction))keepPet(candidate);
      if(board?.click(event))return;
      // FIRST for pointer motion: a read-only snapshot of what is painted, taken
      const button=event.target.closest?.('[data-rd-action]');
      // before any state changes and handed to render. Keyboard clicks (detail 0) take none.
      // Phones: the rail is a drawer. A click outside it (on the scrim) only closes it; a pick
      const take=()=>event.detail>0?motion?.snapshot?.(event.target)||null:null;
      // inside closes it too and hands focus back to its trigger, never to a hidden tab.
      if(drawerOpen()){
        const inside=event.target.closest?.('.rd-course-rail');
        if(!inside&&!event.target.closest?.('.rd-drawer-button')){setDrawer(false);return;}
        if(inside&&['course','workspace','planner'].includes(button?.dataset?.rdAction)){
          setDrawer(false,{focus:false});
          Promise.resolve().then(()=>{if(!destroyed&&button.dataset.rdAction!=='planner')container.querySelector('.rd-drawer-button')?.focus({preventScroll:true});});
        }
      }
      if(!button){
        const row=event.target.closest?.('[data-preview-id]');
        if(row&&!event.target.closest?.('a,button,input,select,textarea,label,summary')&&!event.ctrlKey&&!event.metaKey&&!event.shiftKey&&!event.altKey&&!(event.button>0)&&!root.getSelection?.()?.toString())
          showPreview(row.dataset.previewId,event,take());
        return;
      }
      // Busy controls use aria-disabled so they keep keyboard focus while loading.
      if(!button||button.disabled||button.getAttribute?.('aria-disabled')==='true')return;
      // (the Review tab opens a room over the page: no page motion, so no snapshot of the page to read)
      const action=button.dataset.rdAction,snapshot=MOTION_ACTIONS.has(action)&&!room&&!(action==='workspace'&&button.dataset.tab==='review')?take():null;
      // a way to another page from outside a room closes the room first
      if(room&&!room.layer.contains(button)&&['open-materials','open-hub','overview-all','grades','preview','course-section','native'].includes(action))dropRoom();
      if(arrange?.action(button))return;
      if(action==='drawer'){setDrawer(!button.dataset.close&&container.dataset.drawer!=='open');return;}
      // Grades' inline "Show grades" runs the same path as the toolbar switch.
      if(action==='grades-visibility'){
        const value=settings().showGrades!==true,version=++gradeSaveVersion;
        gradeVisibilityOverride=value;
        motion?.cancel();
        render();
        savePersonal(data=>{data.settings.showGrades=value;}).then(saved=>{if(version===gradeSaveVersion){if(saved)gradeVisibilityOverride=null;render();}});
        return;
      }
      if(handleCustomizeAction(action,button))return;
      if(action.startsWith('review-deck-')){void reviewDeck?.action(action,button.dataset);return;}
      if(action.startsWith('hub-')){hub?.handle(action,button.dataset);return;}
      if(action.startsWith('material-')){materials?.handle(action,button.dataset);return;}
      if(action==='select-item'){const item=buildContext().items.find(x=>x.id===String(button.dataset.id));if(item)toggleSelection('assignment:'+item.courseId+':'+item.id);return;}
      if(action==='select-source'){const id=button.dataset.source;if(typeof id==='string'&&/^(?:assignment|page|file|home|syllabus|announcement):/.test(id))toggleSelection(id);return;}
      if(action==='selection-clear'){selectionIds.clear();render();toolbox?.update();syncSelectionDock();return;}
      if(action==='selection-ai'){toolbox?.open('ai',button);return;}
      if(action==='deadline-changes'){whatsNew?.open(button);return;}
      if(action==='help-this'){helpWithItem({itemId:button.dataset.id,page:readerTab==='plan'?'notes':'assignment',selectedText:root.getSelection?.()?.toString()||''});return;}
      if(action==='open-aid'){toolbox?.openAid(button.dataset.aidKey);return;}
      if(action==='selection-archive'||action==='selection-undo'){void archiveSelection(action==='selection-undo');return;}
      if(action==='note-undo'){void putBack([String(button.dataset.id)]);return;}
      if(action==='note-close'){noteLeave();return;}
      if(action==='note-open'){note.folded=false;drawNote();armFold();return;}
      if(action==='machine-low'||action==='machine-keep'){
        void savePersonal(data=>{data.settings.graphicsTold=true;if(action==='machine-low'){data.settings.graphics='low';delete data.settings.graphicsDetail;data.pet.knowledge='lite';}});
        return;
      }
      if(action==='check-off'||action==='undo-check-off'){checkOff(String(button.dataset.id),action==='check-off',event,snapshot);return;}
      if(action==='overview-view'){
        overviewMode=button.dataset.mode==='completed'?'completed':'actionable';
        render({tabMotion:event.detail>0,motionTarget:'.rd-overview-work',motionKind:'filter',snapshot});
        return;
      }
      if(action==='overview-all'){
        captureCourseView();
        switchCourse('all');
        workspace='work';
        state.mode=overviewMode;
        state.query=overviewQuery;
        state.day='';
        readerOpen=false;
        render({tabMotion:event.detail>0,motionTarget:'.rd-workspace',snapshot});
        return;
      }
      if(action==='course-section'){
        const id=String(button.dataset.id),next=button.dataset.tab;
        if(!normalizeData(settings()).courses.some(course=>course.id===id)||!['work','hub','materials','inbox'].includes(next))return;
        captureCourseView();switchCourse(id);workspace=next;
        if(next==='work'){state.query='';state.mode='actionable';state.day='';readerOpen=false;}
        materials?.activate(id);
        if(next==='inbox')hub?.setCourse?.(id);
        render({tabMotion:event.detail>0,motionTarget:'.rd-workspace',snapshot});
        if(next==='hub')hub?.loadCourse(id);if(next==='materials')materials?.load(id);if(next==='inbox')hub?.loadInbox();
        container.querySelector('.rd-workspace-tab[aria-selected="true"]')?.focus({preventScroll:true});
        const heading=container.querySelector('.rd-page-heading, .rd-workspace-heading'),rect=heading?.getBoundingClientRect?.();
        if(rect&&(above(rect)||rect.top>root.innerHeight-100))heading.scrollIntoView({block:'start',behavior:'instant'});
        return;
      }
      if(action==='workspace'||action==='open-materials'||action==='open-hub'){selectWorkspace(action,button,event,snapshot);return;}
      if(action==='capture'){toolbox?.open('plan',button);return;}
      if(action==='toolbox'){toolbox?.open(undefined,button);return;}
      if(action==='native'){if(drawerOpen())setDrawer(false,{focus:false});onNative?.();return;}
      if(action==='retry-save'){flushDrafts();return;}
      if(action==='add-step'){addStep(button.dataset.id);return;}
      if(action==='remove-step'){void takeStepOut(button.dataset.id,button.dataset.step);return;}
      if(action==='planner'){openPlanner({page:'week'});return;}
      if(action==='settings'){settingsDock?.toggle(button);return;}
      if(action==='settings-close'){settingsDock?.close();return;}
      // The rail's "2 hidden": Make it yours opens at "Course names, colors & visibility", where a hidden course can be shown again.
      if(action==='hidden-courses'){
        if(drawerOpen())setDrawer(false,{focus:false});
        settingsDock?.open(button);
        const section=Array.from(container.querySelectorAll?.('details[data-rd-section]')||[]).find(el=>el.dataset?.rdSection==='courses');
        if(section){section.open=true;section.querySelector?.('summary')?.focus?.();section.scrollIntoView?.({block:'nearest'});}
        return;
      }
       if(action==='accent'){const accent=button.dataset.accent;if(Object.hasOwn(ACCENTS,accent)||/^#[\da-f]{6}$/i.test(accent))void saveAppearance('accent',accent);return;}
      if(action==='grades'){workspace='grades';render({tabMotion:event.detail>0,motionTarget:'.rd-workspace',snapshot});return;}
      if(action==='more-grades'){gradeLimit+=40;render();return;}
      if(action==='course'){
        if(room?.kind==='impact'&&room.layer.contains(button)){
          dropRoom();
          savedWorkspace=null;
          captureCourseView();
          workspace='grades';
          switchCourse(String(button.dataset.id||'all'));
          render({motionTarget:'.rd-workspace',resetWorkspaceScroll:true});
          return;
        }
        selectDashboardCourse(button.dataset.id,event,snapshot);
        return;
      }
      if(action==='reader-tab'){
        const next=button.dataset.tab==='plan'?'plan':'details';
        if(readerTab===next)return;
        readerTab=next;
        render({tabMotion:event.detail>0,motionTarget:'.rd-reader-body',motionKind:'section',direction:next==='plan'?1:-1,snapshot});
        return;
      }
      if(action==='preview'){
        if(workspace==='home'){captureCourseView();switchCourse('all');workspace='work';}showPreview(button.dataset.id,event,snapshot);return;
      }
      if(action==='close-preview'){if(!backToList())closePreview();return;}
      if(action==='schedule'){
        const id=button.dataset.id,day=button.dataset.day;if(!/^(?:\d+|quiz-\d+|local-[\w-]+)$/.test(id||''))return;
        if(day&&Model.cleanState({day}).day!==day)return;
        savePersonal(data=>{data.tasks[id]={...data.tasks[id],plannedDate:day};});return;
      }
      if(action==='plan'){openPlanner({page:'assignments',id:String(button.dataset.id)});return;}
      if(action==='refresh'){runRefresh();return;}
      if(action==='theme'){
        const theme='light';
        savePersonal(data=>{data.settings.theme=theme;});return;
      }
      if(action==='bookmark-remove-resource'){
        const id=String(button.dataset.id),courseId=String(button.dataset.course);
        if(!buildContext().courses.some(course=>String(course.id)===courseId))return;
        savePersonal(data=>{data.resourcePins=(data.resourcePins||[]).filter(item=>!(String(item.id)===id&&String(item.courseId)===courseId));});return;
      }
      if(action==='pin'){
        const id=String(button.dataset.id);
        if(!/^(?:\d+|quiz-\d+|local-[\w-]+)$/.test(id))return;
        void bookmarkItem(id);return;
      }
      if(action==='reset'){
        captureCourseView();
        state=Model.cleanState({});
        selectedId=null;
        readerTab='details';
        readerOpen=false;
        pendingReaderScroll=null;
        visibleLimit=60;
        render();
        return;
      }
      if(action==='glance'){
        // A summary chip filters to its view; choosing it again returns to Up next.
        const mode=['overdue','today','tomorrow','new'].includes(button.dataset.mode)?button.dataset.mode:'actionable';
        const fromOtherWorkspace=workspace!=='work';
        if(fromOtherWorkspace){captureCourseView();workspace='work';workPage='assignments';board?.close();}
        readerOpen=false;state.mode=!fromOtherWorkspace&&state.mode===mode&&!state.day?pageDefault():mode;state.day='';visibleLimit=60;
        if(state.mode==='new'){newShown=new Set();const c=buildContext();newShown=new Set(c.newWorkIds);}
        render({tabMotion:event.detail>0,motionTarget:fromOtherWorkspace?'.rd-workspace':'.rd-work',motionKind:fromOtherWorkspace?'workspace':'filter',snapshot,resetWorkspaceScroll:fromOtherWorkspace});
        return;
      }
      if(action==='view'||action==='day'){readerOpen=false;
        if(action==='view'&&state.mode===button.dataset.mode&&!state.day)return;
        state.day=action==='day'?(state.day===button.dataset.day?'':button.dataset.day):'';
        state.mode=action==='view'?button.dataset.mode:pageDefault();visibleLimit=60;render({tabMotion:event.detail>0,motionTarget:'.rd-work',motionKind:'filter',snapshot});
        return;
      }
      if(action==='show-dated'){state.mode='dated';state.day='';visibleLimit=60;render();return;}
      if(action==='more'){visibleLimit+=60;render();}
    }

    // Personal appearance lives in the existing account-scoped store and shares
    // the private dock. Legacy course names, colors, images and art stay intact.
    function validArtTarget(id){return id==='all'||id==='theme'||/^\d+$/.test(id||'')&&normalizeData(settings()).allCourses.some(course=>course.id===id);}
    function appearanceFor(data,id){
      return id==='theme'?
        (data.settings.themeArt||(data.settings.themeArt={})):
        id==='all'?
          (data.settings.overviewArt||(data.settings.overviewArt={})):
          ((data.settings.coursePrefs||(data.settings.coursePrefs={}))[id]||(data.settings.coursePrefs[id]={}));
    }
    // What Use default and Reset this course's artwork took off, the newest last, each entry for one course (or the theme).
    // Undo gives a thing back where nothing newer stands in its place. An uploaded picture is held meanwhile
    // (media-store.js), as a later upload could drop it as unused; the hold ends with the page.
    const artTaken=[],sameArt=sameData,artNow=id=>(id==='theme'?settings().themeArt:id==='all'?settings().overviewArt:settings().coursePrefs?.[id])||{};
    const artOwed=entry=>{const now=artNow(entry.id);return Object.keys(entry.was).filter(key=>sameArt(now[key],entry.left[key]));};
    const letGo=entry=>void entry.held?.then(token=>token&&mediaStore.release(token)).catch(()=>{});
    async function takeArt(id,keys){
      const was=JSON.parse(JSON.stringify(artNow(id)));
      if(!await savePersonal(data=>{const pref=appearanceFor(data,id);for(const key of keys)delete pref[key];}))return;
      keepArt(id,keys,was);render();
    }
    // (`framing`: the drags, zooms and choices that frame one picture after another are one Undo, back to how it was before them)
    function keepArt(id,keys,was,framing=''){
      const now=artNow(id),last=artTaken[artTaken.length-1];if(destroyed)return;
      if(framing&&last?.framing===framing&&last.id===id&&keys.every(key=>sameArt(last.left[key],was[key]))){
        for(const key of keys)last.left[key]=now[key];
        if(keys.every(key=>sameArt(last.was[key],now[key])))letGo(artTaken.pop());
        return;
      }
      const entry={id,framing,was:{},left:{}};
      for(const key of keys)if(was[key]!==undefined&&!sameArt(was[key],now[key])){entry.was[key]=was[key];if(now[key]!==undefined)entry.left[key]=now[key];}
      if(!Object.keys(entry.was).length)return;
      const refs=mediaStore&&root.ReserveMedia.referenced({overviewArt:entry.was}),token=refs?.size?root.crypto.randomUUID():'';
      if(token)entry.held=mediaStore.reserve(refs,token).then(()=>token,()=>'');
      artTaken.push(entry);if(artTaken.length>20)letGo(artTaken.shift());
    }
    // (`key`: the Undo that stands for one thing, the picture an older build saved or your own banner, gives back that one; the
    //  other gives back the newest of the course's artwork)
    async function undoArt(id,key=''){
      const entry=artTaken.filter(x=>x.id===id&&artOwed(x).some(k=>key?k===key:k!=='image')).pop();if(!entry)return;
      const saved=await savePersonal(data=>{const pref=appearanceFor(data,id);for(const key of artOwed(entry))pref[key]=JSON.parse(JSON.stringify(entry.was[key]));});
      customizeStatus=saved?'Artwork put back.':transientStatus;
      if(saved){artTaken.splice(artTaken.indexOf(entry),1);letGo(entry);}
      if(!destroyed)render();
    }
    // For the panel: whose artwork an Undo would give back now, and which of it.
    const artUndo=()=>{
      const out={};
      for(const entry of artTaken){const keys=artOwed(entry);if(keys.length)out[entry.id]=[...new Set([...(out[entry.id]||[]),...keys])];}
      return out;
    };
    // A kit that is removed is kept the same way, its pictures held: Undo saves it again as it was, under its own id.
    const kitTaken=[],
      kitGone=kit=>!customKits.some(row=>row.id===kit.id),
      kitOwed=()=>kitTaken.filter(x=>kitGone(x.kit)).pop();
    async function takeKit(kit){
      const entry={kit:JSON.parse(JSON.stringify(kit))},
        refs=root.ReserveMedia.referenced({overviewArt:kit.appearance}),
        token=refs.size?root.crypto.randomUUID():'';
      if(token){await mediaStore.reserve(refs,token);entry.held=Promise.resolve(token);}
      try{await mediaStore.removeKit(kit.id);customKits=await mediaStore.listKits();}catch(error){letGo(entry);throw error;}
      if(destroyed||!kitGone(kit)){letGo(entry);if(!destroyed)throw Error('This kit could not be removed.');return;}
      kitTaken.push(entry);if(kitTaken.length>20)letGo(kitTaken.shift());
    }
    async function undoKit(){
      const entry=kitOwed();if(!entry||customizeBusy||!mediaStore)return;customizeBusy=true;customizeStatus='';render();
      try{
        await mediaStore.saveKit(entry.kit,mediaOptions());await root.ReservePacks?.registerKit?.(entry.kit.id,{store});
        kitTaken.splice(kitTaken.indexOf(entry),1);letGo(entry);customizeStatus='Kit put back.';
        if(!destroyed)customKits=await mediaStore.listKits();
      }catch(error){customizeStatus=error?.message||'This kit could not be put back.';}
      finally{customizeBusy=false;if(!destroyed)render();else mediaStore.close();}
    }
    // What a routine's Remove and "Reset what Biscuit learned" take off is kept here just before the press (widgets.js, or
    // handleCustomizeAction without it), the newest last; Undo gives it back. What was learned since is added to it.
    const petTaken=[],petNow=()=>({routines:personal?.pet?.routines||[],kinds:personal?.pet?.brain?.kinds||{}});
    function keepPet(button){
      const now=petNow(),at=now.routines.findIndex(row=>row.id===button.dataset.id),learned=button.dataset.rdAction==='pet-reset-learning';
      if(learned?!Object.keys(now.kinds).length:at<0)return;
      petTaken.push(JSON.parse(JSON.stringify(learned?{kind:'learned',kinds:now.kinds}:{kind:'routine',at,row:now.routines[at]})));if(petTaken.length>20)petTaken.shift();
    }
    const petOwed=kind=>
      petTaken.filter(x=>x.kind===kind&&(kind==='routine'?!petNow().routines.some(row=>row.id===x.row.id):Object.keys(x.kinds).some(key=>!petNow().kinds[key]))).pop();
    async function undoPet(kind){
      const x=petOwed(kind);if(!x)return;
      const saved=await savePersonal(data=>{const pet=data.pet;
        if(kind==='routine'){const rows=[...(pet.routines||[])];if(!rows.some(row=>row.id===x.row.id))rows.splice(Math.min(x.at,rows.length),0,x.row);pet.routines=rows;return;}
        const brain=root.ReservePonyBrain?.cleanLearning(pet.brain)||pet.brain||{},kinds={...brain.kinds};
        for(const [key,was] of Object.entries(x.kinds)){
          const now=kinds[key];
          kinds[key]=now?{shown:was.shown+now.shown,used:was.used+now.used,ignored:was.ignored+now.ignored,streak:now.used?now.streak:was.streak+now.streak}:was;
        }
        pet.brain={...brain,kinds};
      });
      if(saved&&!destroyed){petTaken.splice(petTaken.indexOf(x),1);render();}
    }
    async function uploadArtwork(input){
      const file=input.files?.[0],id=input.dataset.id,kind=input.dataset.kind;
      if(!enabled('customization')||!enabled('course-art')||!root.ReserveCustomArt||!file||customizeBusy||!validArtTarget(id)||!['banner','card','background','icon','border','title'].includes(kind))return;
      let hold=null;customizeBusy=true;customizeStatus='';render();
      try{
        const svg=file.type==='image/svg+xml'||(!file.type&&/\.svg$/i.test(file.name));let asset,framing;
        if(svg){if(file.size>root.ReserveCustomArt.limits.fileBytes)throw Error('Choose an SVG smaller than 256 KiB.');asset=root.ReserveCustomArt.importSVG(await file.text(),file.name);}
        else{
          if(!mediaStore)throw Error('Local media storage is unavailable.');
          const item=await root.ReserveMedia.prepare(file,kind,file.name);
          if(destroyed)return;
          hold=root.crypto.randomUUID();
          await mediaStore.putMany([item],{...mediaOptions(),hold});
          asset=item.asset;
          framing=item.framing;
        }
        if(destroyed)return;
        if(['banner','card','background'].includes(kind)&&root.ReserveMediaFrame)asset={...root.ReserveMediaFrame.resolve(asset,{bannerFit:'cover',bannerPosition:'center'}),...framing};
        const saved=await savePersonal(data=>{appearanceFor(data,id)[kind+'Art']=asset;});
        customizeStatus=saved?'':transientStatus;
      }catch(error){customizeStatus=error?.message||'This SVG could not be loaded.';}
      finally{if(hold)await mediaStore.release(hold).catch(()=>{});customizeBusy=false;if(!destroyed)render();else mediaStore?.close();}
    }
    function frameShape(id,kind,view,frame){
      const selector=kind==='banner'?'.rd-heading-art,.rd-banner-art':kind==='card'?'.rd-rail-art,.rd-dock-tile':'.rd-shell',
        target=Array.from(container.querySelectorAll(selector)).find(node=>(node.dataset.chArtId||node.closest?.('[data-ch-art-id]')?.dataset.chArtId)===id)||
          container.querySelector(kind==='background'?'.rd-shell':'.ch-art-preview'),
        box=target?.getBoundingClientRect?.();
      if(!box?.width||!box?.height)return null;
      if(kind==='banner')return {width:view==='narrow'?Math.min(360,box.width):Math.max(960,box.width),height:({small:90,medium:140,tall:220})[frame.height]};
      if(kind==='card')return {width:box.width,height:box.height};
      return view==='narrow'?{width:390,height:Math.max(600,Math.min(844,box.height))}:{width:Math.max(960,box.width),height:box.height};
    }
    async function saveFraming(id,kind,value){
      if(destroyed||!validArtTarget(id)||!['banner','card','background'].includes(kind))return;if(customizeBusy)throw Error('Artwork is busy. Try again.');
      const pref=id==='theme'?settings().themeArt:id==='all'?settings().overviewArt:settings().coursePrefs?.[id],before=pref?.[kind+'Art'];if(!before)return;
      const was={[kind+'Art']:JSON.parse(JSON.stringify(before))};let frame=root.ReserveMediaFrame.clean(value),hold=null;customizeBusy=true;
      try{const old=root.ReserveMediaFrame.resolve(before,pref),changed=old.still!==frame.still||JSON.stringify(old.loop)!==JSON.stringify(frame.loop);
        if(changed&&frame.asset.kind==='video'){
          const row=await mediaStore.get(frame.asset.mediaId);
          if(!row)throw Error('Saved media is missing.');
          const item=await root.ReserveMedia.prepare(row.blob,kind,row.asset.name,{loop:frame.loop,still:frame.still});
          if(destroyed)return;
          hold=root.crypto.randomUUID();
          await mediaStore.putMany([item],{...mediaOptions(),hold});
          frame={...frame,asset:item.asset,...item.framing};
        }
        if(destroyed)return;
        const saved=await savePersonal(data=>{appearanceFor(data,id)[kind+'Art']=frame;});
        customizeStatus=saved?'':transientStatus;
        if(saved)keepArt(id,[kind+'Art'],was,kind);
      }catch(error){customizeStatus=error.message;throw error;}finally{if(hold)await mediaStore.release(hold).catch(()=>{});customizeBusy=false;if(!destroyed)render();}
    }
    function artworkTarget(event){
      if(!enabled('customization')||!enabled('course-art')||customizeBusy)return null;
      const node=event.target?.closest?.('[data-ch-art-id],.ch-art-slot');
      if(node){
        const id=node.dataset.chArtId||node.querySelector?.('[data-rd-field="art-upload"]')?.dataset.id,kind=node.dataset.chArtKind||node.dataset.kind;
        if(validArtTarget(id)&&['banner','card','background'].includes(kind))return {id,kind};
      }
      const banner=event.target?.closest?.('.rd-course-heading,.rd-course-banner,.rd-heading-art,.rd-banner-art');if(banner&&validArtTarget(state.courseId))return {id:state.courseId,kind:'banner'};
      const card=event.target?.closest?.('.rd-rail-course,.rd-dock-it,.rd-rail-all');
      if(card){const id=card.dataset.arrangeCourse||card.dataset.id||(card.classList.contains('rd-rail-all')?'all':null);if(validArtTarget(id))return {id,kind:'card'};}
      if(event.type==='paste'&&!event.target?.closest?.('input,textarea,[contenteditable="true"]')&&customizeOpen&&['art','courses'].includes(customizeTab))return {id:customizeCourseId,kind:'banner'};
      return null;
    }
    function mediaFile(event){
      const transfer=event.clipboardData||event.dataTransfer,files=Array.from(transfer?.files||[]);
      if(files.length)return files;
      return Array.from(transfer?.items||[]).filter(item=>item.kind==='file').map(item=>item.getAsFile()).filter(Boolean);
    }
    function onArtworkPaste(event){
      const target=artworkTarget(event),files=mediaFile(event);
      if(!target||!files.length)return;
      event.preventDefault();
      if(files.length!==1){customizeStatus='Choose one picture or video.';render();return;}
      void uploadArtwork({files,dataset:target});
    }
    async function pasteArtwork(id,kind){
      if(customizeBusy||!validArtTarget(id)||!['banner','card','background'].includes(kind))return;
      try{
        if(!root.navigator?.clipboard?.read)throw Error('Paste a picture with Ctrl+V.');
        const items=await root.navigator.clipboard.read(),files=[];
        for(const item of items){const type=item.types.find(type=>/^image\/(?:png|jpeg|webp|avif|gif|svg\+xml)$|^video\/(?:mp4|webm)$/.test(type));if(type)files.push(await item.getType(type));}
        if(destroyed)return;
        if(files.length!==1)throw Error('Copy one picture or video first.');
        await uploadArtwork({files,dataset:{id,kind}});
      }catch(error){if(!destroyed){customizeStatus=error.message||'Paste a picture with Ctrl+V.';render();}}
    }
    function packBusy(){return makeOwn?.state.busy||quickPackLoading||['reviewing','applying','undoing'].includes(quickUpload?.state.phase);}
    async function reviewQuickPack(text){
      if(!quickUpload||packBusy())return;
      ++quickPackRead;quickPackError='';
      await quickUpload.review(text);
      if(!destroyed)container.querySelector('.ch-pack-review')?.scrollIntoView({block:'nearest',behavior:'smooth'});
    }
    async function uploadQuickPack(file){
      if(!file||!quickUpload||packBusy())return;
      const token=++quickPackRead;quickPackLoading=true;quickPackError='';quickPackFileName=file.name;render();
      try{
        if(file.size>3145728)throw Error('Choose a pack no larger than 3 MiB.');
        const text=await file.text();if(destroyed||token!==quickPackRead)return;
        quickPackDraft=text;quickPackLoading=false;await reviewQuickPack(text);
      }catch(error){if(!destroyed&&token===quickPackRead)quickPackError=error?.message||'The pack could not be read.';}
      finally{if(!destroyed){quickPackLoading=false;render();}}
    }
    function packDropTarget(event){
      if(!enabled('customization'))return null;
      return event.target?.closest?.('[data-make-drop]')||(enabled('course-art')&&enabled('quick-pack')?event.target?.closest?.('[data-quick-pack-drop]'):null);
    }
    function onPackDragover(event){
      const art=artworkTarget(event);if(art&&Array.from(event.dataTransfer?.types||[]).includes('Files')){event.preventDefault();event.dataTransfer.dropEffect='copy';return;}
      const node=packDropTarget(event);if(!node||!Array.from(event.dataTransfer?.types||[]).includes('Files'))return;
      event.preventDefault();event.dataTransfer.dropEffect=packBusy()?'none':'copy';node.dataset.over=String(!packBusy());
    }
    function onPackDragleave(event){const node=packDropTarget(event);if(node&&!node.contains(event.relatedTarget))delete node.dataset.over;}
    function onPackDrop(event){
      const art=artworkTarget(event);
      if(art){event.preventDefault();const files=mediaFile(event);if(files.length!==1){customizeStatus='Choose one picture or video.';render();return;}void uploadArtwork({files,dataset:art});return;}
      const node=packDropTarget(event);if(!node)return;event.preventDefault();delete node.dataset.over;
      const files=Array.from(event.dataTransfer?.files||[]);if(files.length!==1){quickPackError='Choose one artwork pack at a time.';render();return;}
      if(node.hasAttribute('data-make-drop'))void makeOwn?.choose(files[0]);else void uploadQuickPack(files[0]);
    }
    function mediaOptions(){return {usedIds:()=>root.ReserveMedia.referenced(settings()),confirm:async()=>!destroyed&&root.confirm('Remove oldest unused media?')};}
    function download(blob,name){
      const url=URL.createObjectURL(blob),a=document.createElement('a');
      a.href=url;
      a.download=name;
      a.click();
      setTimeout(()=>URL.revokeObjectURL(url),1000);
    }
    async function runKit(action,button){
      if(customizeBusy||!mediaStore||!root.ReserveCustomKits)return;
      const id=button.dataset.id||customizeCourseId,file=button.files?.[0];if(action==='kit-import'&&!file)return;
      if(['kit-save','kit-use'].includes(action)&&!validArtTarget(id))return;
      let hold=null;customizeBusy=true;customizeStatus='';render();
      try{
        if(action==='kit-save'){
          const s=settings(),appearance=id==='theme'?s.themeArt:id==='all'?s.overviewArt:s.coursePrefs?.[id];
          const selected=Object.fromEntries([...root.ReserveCustomization.artKeys,'bannerFit','bannerPosition','titlePlacement'].filter(key=>appearance?.[key]!==undefined).map(key=>[key,appearance[key]])),
            kit=await root.ReserveCustomKits.capture(kitName,selected,{accent:s.accent,font:s.font,bannerSize:s.bannerSize},mediaStore);
          if(destroyed)return;
          await mediaStore.saveKit(kit,mediaOptions());
          await root.ReservePacks?.registerKit?.(kit.id,{store});
          kitName='';
        }
        else if(action==='kit-import'){
          const imported=await root.ReserveCustomKits.importKit(file);
          if(destroyed)return;
          await mediaStore.putMany(imported.media,{...mediaOptions(),kit:imported.kit});
          await root.ReservePacks?.registerKit?.(imported.kit.id,{store});
        }
        else{const kit=customKits.find(k=>k.id===button.dataset.kit);if(!kit)return;
          if(action==='kit-remove')await takeKit(kit);
          if(action==='kit-export'){const blob=await root.ReserveCustomKits.exportKit(kit,mediaStore);if(!destroyed)download(blob,kit.name.replace(/[^\w -]/g,'_')+'.chkit');}
          if(action==='kit-use'){
            const refs=root.ReserveMedia.referenced({overviewArt:kit.appearance});
            if(refs.size){hold=root.crypto.randomUUID();await mediaStore.reserve(refs,hold);}
            if(destroyed)return;
            const saved=await savePersonal(data=>{
              const pref=appearanceFor(data,id);
              for(const key of [...root.ReserveCustomization.artKeys,'bannerFit','bannerPosition','titlePlacement'])delete pref[key];
              Object.assign(pref,structuredClone(kit.appearance));
              Object.assign(data.settings,{accent:kit.accent,font:kit.font,bannerSize:kit.bannerSize});
            });
            if(!saved)throw Error(transientStatus);
          }
        }
        if(!destroyed)customKits=await mediaStore.listKits();
      }catch(error){customizeStatus=error?.message||'This kit could not be read.';}
      finally{if(hold)await mediaStore.release(hold).catch(()=>{});customizeBusy=false;if(!destroyed)render();else mediaStore.close();}
    }
    async function replaceLegacyImage(id,file){
      if(!file||customizeBusy||!/^\d+$/.test(id||'')||!validArtTarget(id))return;customizeBusy=true;customizeStatus='';render();let bitmap;
      try{
        if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>12000000)throw Error('Choose a PNG, JPG or WebP image up to 12 MB.');
        bitmap=await root.createImageBitmap(file);
        if(destroyed||container.dataset.chLinksPending)return;
        const canvas=document.createElement('canvas'),ratio=Math.min(1,900/bitmap.width,600/bitmap.height);
        canvas.width=Math.max(1,Math.round(bitmap.width*ratio));
        canvas.height=Math.max(1,Math.round(bitmap.height*ratio));
        canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);
        let image=canvas.toDataURL('image/jpeg',.82);
        if(image.length>=400000)image=canvas.toDataURL('image/jpeg',.55);
        if(image.length>=400000)throw Error('This image is too detailed. Choose a smaller image.');
        await savePersonal(data=>{appearanceFor(data,id).image=image;});
      }
      catch(error){if(!destroyed)customizeStatus=error.message||'Could not save image.';}
      finally{bitmap?.close();customizeBusy=false;if(!destroyed)render();}
    }

    function handleCustomizeAction(action,button){
      if(action==='pet-undo'){if(enabled('customization')&&enabled('pony'))void undoPet(button.dataset.id);return true;}
      if(!board&&enabled('pony')&&action==='pet-routine-remove'){void savePersonal(data=>{data.pet.routines=(data.pet.routines||[]).filter(r=>r.id!==button.dataset.id);});return true;}
      if(!board&&enabled('pony')&&action==='pet-reset-learning'){void savePersonal(data=>{data.pet.brain=null;});return true;}
      if(!board&&action==='board-frame'){void saveAppearance('panelFrame',button.dataset.value);return true;}
      if(action==='legacy-image-remove'){
        if(!customizeBusy&&!container.dataset.chLinksPending&&enabled('customization')&&enabled('course-art')&&/^\d+$/.test(button.dataset.id||'')&&validArtTarget(button.dataset.id)){
          customizeStatus='Saved course image removed.';
          void takeArt(button.dataset.id,['image']);
        }
        return true;
      }
      if(action==='megapack-get'){void megaGet();return true;}
      if(action==='megapack-remove'){void megaRemove();return true;}
      if(action==='make-reset'&&megaResetting(button.dataset.id))megaResetLook();
      if(action.startsWith('make-')){
        void makeOwn?.action(action.slice(5),button.dataset.id,{target:button.dataset.target,piece:button.dataset.piece,slot:button.dataset.slot});
        return true;
      }
      if(action==='kit-undo'){void undoKit();return true;}
      if(action.startsWith('kit-')){void runKit(action,button);return true;}
      if(customizeBusy&&(action.startsWith('art-')||action==='course-reset'))return true;
      const id=button.dataset.id,kind=button.dataset.kind;
      if(action==='art-clipboard'){void pasteArtwork(id,kind);return true;}
      if(action==='quick-pack-review'){void reviewQuickPack(quickPackDraft);return true;}
      if(action==='quick-pack-apply'){if(!packBusy()){quickPackError='';void quickUpload?.apply();}return true;}
      if(action==='quick-pack-undo'){if(!packBusy()){quickPackError='';void quickUpload?.undo();}return true;}
      if(action==='quick-pack-reset'){if(!packBusy()){++quickPackRead;quickPackDraft='';quickPackFileName='';quickPackError='';quickUpload?.reset();}return true;}
      if(action==='art-paste'&&validArtTarget(id)&&['banner','card','background','icon','border','title'].includes(kind)){
        if(customizeBusy)return true;
        try{
          let asset=root.ReserveCustomArt.importSVG(customizeDrafts[id+':'+kind]||'','Pasted '+kind+'.svg');
          if(['banner','card','background'].includes(kind)&&root.ReserveMediaFrame)asset=root.ReserveMediaFrame.resolve(asset);
          customizeBusy=true;customizeStatus='Saving artwork…';render();
          savePersonal(data=>{appearanceFor(data,id)[kind+'Art']=asset;}).then(saved=>{
            customizeBusy=false;customizeStatus=saved?'Artwork saved. The page has updated.':transientStatus;
            if(saved)delete customizeDrafts[id+':'+kind];if(!destroyed)render();
          });
        }catch(error){customizeStatus=error.message;render();}return true;
      }
      if(action==='art-template'){
        if(!['banner','card','background','icon','border','title'].includes(kind))return true;
        const url=URL.createObjectURL(new Blob([root.ReserveCustomArt.template(kind)],{type:'image/svg+xml'}));
        const a=document.createElement('a');a.href=url;a.download='canvas-harness-'+kind+'.svg';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);return true;
      }
      if(action==='art-remove'&&(validArtTarget(id)||/^\d+$/.test(id||'')&&Object.hasOwn(personal.settings.coursePrefs||{},id))&&['banner','card','background','icon','border','title'].includes(kind)){
        customizeStatus='Custom artwork removed.';void takeArt(id,[kind+'Art']);return true;
      }
      if(action==='art-undo'){void undoArt(id,button.dataset.key);return true;}
      if(action==='course-reset'&&validArtTarget(id)){
        customizeStatus='Course artwork reset. Your name, color and other preferences are kept.';
        void takeArt(id,[...(root.ReserveCustomization?.artKeys||[]),'bannerFit','bannerPosition','titlePlacement','subjectArt']);return true;
      }
      if(action==='layout-undo'){if(lastLayoutPress())void undoLayout();return true;}
      if(action==='layout-preset'||action==='layout-reset'){
        void saveLayoutPreset(action==='layout-reset'?'studio':button.dataset.value);return true;
      }
      if(action==='course-up'||action==='course-down'){
        // (a shown course moves past the next shown one: a hidden course between the two would take the step, and
        //  nothing would be seen to move)
        const all=normalizeData(settings()),
          order=all.allCourses.map(course=>course.id),
          shown=new Set(all.courses.map(course=>course.id)),
          from=order.indexOf(id),
          step=action==='course-up'?-1:1;
        let to=from+step;if(from>=0&&shown.has(id))while(to>=0&&to<order.length&&!shown.has(order[to]))to+=step;
        if(from>=0&&to>=0&&to<order.length){order.splice(from,1);order.splice(to,0,id);void savePersonal(data=>{data.settings.courseOrder=order;});}return true;
      }
      return false;
    }

    function lookSelection(s=settings()){
      if(root.ReserveMakeYourOwn?.activeLook)return root.ReserveMakeYourOwn.activeLook(makeOwn?.state,s);
      const own=s.makeYourOwn||{},id=!s.sceneTheme&&own.theme?.id,key=id?'pack:'+id:s.sceneTheme?'builtin:scene:'+s.sceneTheme:null;return {key,layer:own.adjustments?.[key]||{}};
    }
    // (a build whose Make it yours keeps a look's own adjustments has activeLook; without it a choice made under a
    //  scene or a pack is saved as a plain setting. One branch of saveAppearance still asks Make it yours to adjust the
    //  look: Light or Dark asked for under a made theme with no colours for that mode, as the published version did. A
    //  build without activeLook has a Make it yours that takes no 'adjust', so nothing is written to
    //  makeYourOwn.adjustments there either, and that ask answers false.)
    function keepsLooks(){return typeof root.ReserveMakeYourOwn?.activeLook==='function';}
    function saveAppearance(key,value){
      if(!fieldEnabled({dataset:{rdField:'setting',setting:key}}))return Promise.resolve(false);
      // (4.2) Soul Passage asked for while its files are not on this computer (Biscuit, a Home module): the download
      // starts instead of a scene that could not show (megaChoose); with the files here, as before
      if(key==='sceneTheme'&&megaWanted(value))return megaChoose(value);
      if(key==='theme'&&['light','dark'].includes(value)&&makeOwn?.state.theme&&!makeOwn.state.theme.colors?.[value]){
        if(!makeOwn.action)return Promise.resolve(false);
        const look=lookSelection();
        makeWrites=makeWrites.catch(()=>{}).then(async()=>{
          if(!look.layer.colors?.[value])await makeOwn.action('adjust',look.key,{patch:{colors:{[value]:{bg:value==='dark'?'#1f1e1d':'#faf9f5',accent:value==='dark'?DARK_ACCENTS.clay:ACCENTS.clay}}}});
          if(!settings().makeYourOwn?.adjustments?.[look.key]?.colors?.[value])return false;
          return savePersonal(data=>{data.settings.theme=value;});
        });
        return makeWrites;
      }
      const look=lookSelection();
      // (with no keeper of looks the look in use keeps its own accent: nothing is written, and the asker is told so)
      if(key==='accent'&&look.key&&!keepsLooks())return Promise.resolve({ok:false,message:'The scene or theme in use keeps its own accent color.'});
      if(key==='accent'&&look.key){
        const mode=settings().theme==='dark'?'dark':'light',color=Object.hasOwn(ACCENTS,value)?(mode==='dark'?DARK_ACCENTS:ACCENTS)[value]:value;
        makeWrites=makeWrites.catch(()=>{}).then(()=>makeOwn?.action('adjust',look.key,{patch:{colors:{[mode]:{accent:color}}}}));
        return makeWrites;
      }
      if(key==='sceneTheme'&&root.ReservePacks?.useInstalled)
        return root.ReservePacks.useInstalled(value?'builtin:scene:'+value:'builtin:theme',{store}).then(()=>{makeOwn?.sync();render();return true;}).catch(error=>{
          transientStatus='Could not save: '+(error?.message||'Please try again.');
          render();
          return false;
        });
        if(key==='graphics')return savePersonal(data=>{data.settings.graphics=value;delete data.settings.graphicsDetail;});
        if(key==='showGrades'){
          const version=++gradeSaveVersion;gradeVisibilityOverride=value===true;motion?.cancel();render();
          return savePersonal(data=>{data.settings.showGrades=value===true;}).then(saved=>{
            if(version===gradeSaveVersion){if(saved)gradeVisibilityOverride=null;render();}
            return saved;
          });
        }
        return savePersonal(data=>{
          if(key==='sceneTheme'&&value&&data.settings.makeYourOwn)delete data.settings.makeYourOwn.theme;
          if(!Arrange){
            data.settings[key]=value;
            if(key==='deskOrder')data.settings.dashboardLayout=value==='stacked'?'list':'split';
            if(key==='dashboardLayout')data.settings.deskOrder=value==='list'?'stacked':'context-first';
            return;
          }
          const before=Arrange.snapshot(data.settings);
          if(key==='courseNavigation'){Arrange.change(data.settings,{type:'navigation',value});return;}
          if(key==='showCourseInformation'){const command={type:value?'restore-context':'hide-context'};Arrange.change(data.settings,command);pinHomeCommand(data,command);return;}
          data.settings[key]=value;
          if(key==='deskOrder'||key==='dashboardLayout'){
            if(key==='dashboardLayout')data.settings.deskOrder=value==='list'?'stacked':'context-first';
            data.settings.dashboardLayout=data.settings.deskOrder==='stacked'?'list':'split';
            Arrange.resetCore(data.settings,before.layout);
            pinHomeCommand(data,{type:'mode'});
            if(JSON.stringify(Arrange.snapshot(data.settings))!==JSON.stringify(before))
              data.settings.workspaceUndo=Arrange.undoCopy?Arrange.undoCopy(before,Arrange.snapshot(data.settings)):before;
          }
        });
    }
    function saveLayoutPreset(name){
      if(!enabled('customization')||!enabled('arrange'))return Promise.resolve(false);
        const model=root.ReserveCustomization;
        // Presets control layout only. Recent grades, spacing, AI and course art
        const preset=model?.presets[name];
        // remain the user's explicit choices until they edit those settings.
        const keys=model?.layoutKeys||[];
        let was=null,look='';
        if(preset)return savePersonal(data=>{
          was=JSON.parse(JSON.stringify(data.settings));look=lookSelection(data.settings).key||'';
          const before=Arrange?.snapshot(data.settings);
          for(const key of keys)if(fieldEnabled({dataset:{rdField:'setting',setting:key}})&&Object.hasOwn(preset,key))data.settings[key]=preset[key];
          data.settings.dashboardLayout=data.settings.deskOrder==='stacked'?'list':'split';
          if(Arrange){
            Arrange.resetCore(data.settings,before.layout);
            pinHomeCommand(data,{type:'mode'});
            if(JSON.stringify(Arrange.snapshot(data.settings))!==JSON.stringify(before))
              data.settings.workspaceUndo=Arrange.undoCopy?Arrange.undoCopy(before,Arrange.snapshot(data.settings)):before;
          }
        }).then(saved=>{
          // (the cards' style with the scene's own cards, which savePersonal puts away when a style is chosen; the panels'
          //  places as one; and the step Undo move goes back to)
          if(saved){
            const made=model.press(was,personal.settings,[
              ...keys.filter(key=>key!=='deskOrder').map(key=>key==='courseCardStyle'&&look?[[key],['makeYourOwn','adjustments',look,'parts','card']]:[[key]]),
              ['deskOrder','dashboardLayout','workspaceMode','workspaceOrder','workspaceLayout','helpLayout'].map(key=>[key]),
              [['workspaceUndo']]
            ]);
            if(made.length){layoutPresses.push(made);layoutPresses.splice(0,layoutPresses.length-20);}
            render();
          }
          return saved;
        });return Promise.resolve(false);
    }
    // Undo after a layout tile or Reset layout, the last press first: beside them in the settings, and Home's Undo move
    // while it is that press it would take back.
    const layoutPresses=[],layoutStep=group=>group[0].path[0]==='workspaceUndo',layoutOwed=(made,s=personal.settings)=>root.ReserveCustomization?.owed?.(s,made)||[];
    const lastLayoutPress=()=>layoutPresses.filter(made=>layoutOwed(made).some(group=>!layoutStep(group))).pop();
    function undoLayout(made=lastLayoutPress()){
      return savePersonal(data=>root.ReserveCustomization.giveBack(data.settings,layoutOwed(made,data.settings)),'',{parts:false}).then(saved=>{
        if(saved)layoutPresses.splice(layoutPresses.indexOf(made),1);
        if(!destroyed)render();
        return saved;
      });
    }

    // Help and the planner (4.2, help-plan.js): "Put it in my planner" on a help card and the check of the week read the
    // student's own planner and save like the Planner's own changes. Nothing is sent anywhere.
    function helpPlanner(){
      const HP=root.ReserveHelpPlan,W=root.ReserveWidgets;if(!enabled('planner')||!HP?.bridge||!W?.plan)return null;
      return HP.bridge({read:()=>{
        const c=buildContext();
        return {
          list:W.plan({...c,__plan:null},{dayKey,complete}).list,
          items:c.items,
          toolbox:personal.toolbox||{},
          customTasks:personal.customTasks||[],
          courses:c.courses,
          now:Date.now(),
          zone:c.s.timeZone
        };
      },
        save:change=>savePersonal(change),newId:()=>'local-'+(root.crypto?.randomUUID?.()||`${Date.now()}-${Math.random().toString(36).slice(2)}`)});
    }
    function weekFindings(ctx){
      const HP=root.ReserveHelpPlan,W=root.ReserveWidgets;
      if(!enabled('planner')||!HP?.weekCheck||!W?.plan)return [];
      try{
        return HP.weekCheck(W.plan({...ctx,__plan:null},{dayKey,complete}).list,{now:ctx.now,zone:ctx.s.timeZone,items:ctx.items,toolbox:personal.toolbox});
      }catch{return [];}
    }
    async function savePersonal(change,petField,{parts=true}={}){
      // The store stays silent when a save leaves the data as it was (storage.js update), so a control the store
      // cleaned back to the saved value still gets its redraw here: a fresh notify replaces `personal`.
      const personalBefore=personal;
      try{await store.update(data=>{
        const previous=JSON.parse(JSON.stringify(data.pet||{})),
          shownName=root.ReservePetArt?.identity?.(data,makeOwn?.state.pet)?.name||previous.name,
          s=data.settings,
          old={font:s.font,panelFrame:s.panelFrame,courseCardStyle:s.courseCardStyle},
          look=lookSelection(s),
          petId=s.makeYourOwn?.pet?.id;
        change(data);
        const layer=key=>{
          const own=data.settings.makeYourOwn||(data.settings.makeYourOwn={theme:null,pet:null,installed:{}});
          own.adjustments??={};
          return own.adjustments[key]??={};
        };
        // A pack can display a different name even when the personal name is unchanged.
        if(petId&&keepsLooks()&&data.settings.makeYourOwn?.pet?.id===petId)
          for(const key of ['name','size','roam','nudges','enabled','skills','routines','coat','harness','gear'])
            if(JSON.stringify(previous[key])!==JSON.stringify(data.pet?.[key])||key==='name'&&petField==='name'&&shownName!==data.pet?.name){
              const custom=layer('pack:'+petId);
              custom.pet??={};
              custom.pet[key]=data.pet[key];
            }
        if(parts&&look.key&&keepsLooks()&&lookSelection(data.settings).key===look.key)
          for(const [key,part]of [['font','title'],['panelFrame','panel'],['courseCardStyle','card']])if(old[key]!==data.settings[key]){const custom=layer(look.key);custom.parts??={};custom.parts[part]=false;}
      });
      if(personal===personalBefore&&typeof store.subscribe==='function')scheduleRender();
      if(!drafts.size&&transientStatus.startsWith('Could not save:')){transientStatus='';render();}
      return true;
      }
      catch(error){transientStatus=`Could not save: ${error?.message||'Please try again.'}`;render();return false;}
    }

    let tabsWait=0;
    function syncTabsLater(){
      if(tabsWait)return;const idle=fn=>typeof root.requestIdleCallback==='function'?root.requestIdleCallback(fn,{timeout:800}):root.setTimeout(fn,200);
      const go=()=>{
        if(destroyed){tabsWait=0;return;}
        const until=Number(container.dataset.chMoving||0)-Date.now();
        if(until>0){tabsWait=root.setTimeout(()=>{tabsWait=idle(go);},until+30);return;}
        tabsWait=0;
        motion?.syncTabs(false);
      };
      tabsWait=idle(go);
    }
    // Keyboard use marked a moment later: once any move on screen (data-ch-moving) has landed and the browser is idle.
    // A pointer press in between keeps the pointer look (onPointerdown sets it; the waiting mark then does nothing).
    let keyboardWait=0;
    function keyboardLater(){
      if(keyboardWait||container.dataset.input==='keyboard')return;const asked=container.dataset.input||'';
      const idle=fn=>typeof root.requestIdleCallback==='function'?root.requestIdleCallback(fn,{timeout:1500}):root.setTimeout(fn,400);
      const go=()=>{
        if(destroyed){keyboardWait=0;return;}
        const until=Math.max(container.dataset.chRoom?400:0,Number(container.dataset.chMoving||0)-Date.now());
        if(until>0){keyboardWait=root.setTimeout(()=>{keyboardWait=idle(go);},until+40);return;}
       keyboardWait=0;
       if((container.dataset.input||'')!==asked||container.dataset.input==='keyboard')return;
       inputMode('keyboard');
       motion?.cancel({preserveArt:true});
       motion?.syncTabs(false,true);
      };
      keyboardWait=idle(go);
    }
    function onKeydown(event){
      if(event.isComposing)return;// the key belongs to the word being composed (Chinese, Japanese, Korean)
      if(destroyed||!container.getClientRects?.().length)return;
      const input=event.composedPath?.()[0]||event.target;pointerTurn++;
      if(roomTab(event))return;
      if(input?.closest?.('.ch-band-drawer, .ch-band-sheet'))return;
      // The Focus room covers everything while it is open (data-ch-room): its keys are its own, and nothing under it
      // (the Review deck's Space and 1/2/3, its Escape) may hear them, even when a click on the scene left focus on the body.
      // Escape alone, the key that closes a room, never marks keyboard use: marking it restyles every element on the page
      // (.rd[data-input=keyboard] *), some 0.17 s on its own even once the fold has landed (0.67 s at 4x CPU). Tab and the
      // other keys still mark it, a moment later.
      if(container.dataset.chRoom){if(event.key==='Tab')tabAt=Date.now();if(event.key!=='Escape')keyboardLater();board?.keydown(event);return;}
      if(!container.dataset.chLinksPending&&hub?.keydown?.(event))return;
      motion?.activity?.();if(event.key==='Tab')tabAt=Date.now();
      // The first key after the mouse marks keyboard use and restyles the tabs (some five thousand elements). While a
      // full-page room (Grade impact, the Review deck) is up, its own key (Escape folds it) goes first and the restyle waits
      // until the browser is idle after the move.
      // A room still growing counts as up (Escape then takes its sheet back into the module), and Escape, the rooms' own
      // key, never marks keyboard use at all (as with the Focus room above).
      if(container.dataset.input!=='keyboard'){
        if(room||container.querySelector('.gi-room:not([data-gi-away]), [data-review-deck]')||Number(container.dataset.chMoving||0)>Date.now()){if(event.key!=='Escape')keyboardLater();}
        else{inputMode('keyboard');motion?.cancel({preserveArt:true});motion?.syncTabs(false,true);}
      }
      if(arrange?.keydown(event))return;
      if(reviewDeck?.keydown(event))return;
      if(board?.keydown(event))return;
      if(settingsDock?.handleKeydown(event))return;
      // Esc closes the phone drawer, then the phone reader sheet (focus returns to its row).
      if(courseDock.keydown(event))return;
      if(event.key==='Escape'&&drawerOpen()){event.preventDefault();setDrawer(false);return;}
      if(event.key==='Escape'&&listPlace&&!event.defaultPrevented&&!input?.isContentEditable&&!/^(?:INPUT|TEXTAREA|SELECT)$/.test(input?.tagName||'')&&backToList()){event.preventDefault();return;}
      if(event.key==='Escape'&&phone()&&readerOpen&&workspace==='work'&&(event.composedPath?.()[0]||event.target)?.dataset?.rdField!=='query'){
        event.preventDefault();
        closePreview();
        return;
      }
      if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='k'&&toolbox){event.preventDefault();toolbox.open('quick',container.querySelector(':focus'));return;}
      // Workspace tabs only: the Tools dock's tabs share .t-tab but handle their own keys.
      // Alt/Ctrl/Cmd chords stay the browser's (Alt+Left is Back).
      const tab=(event.composedPath?.()[0]||event.target)?.closest?.('.rd-workspace-tab');
      if(tab&&container.contains(tab)&&!event.altKey&&!event.ctrlKey&&!event.metaKey&&['ArrowLeft','ArrowRight','Home','End'].includes(event.key)){
        event.preventDefault();const tabs=Array.from(container.querySelectorAll('.rd-workspace-tab')),index=tabs.indexOf(tab);
        const next=event.key==='Home'?0:event.key==='End'?tabs.length-1:(index+(event.key==='ArrowRight'?1:-1)+tabs.length)%tabs.length;
        tabs[next]?.click();tabs[next]?.focus({preventScroll:true});return;
      }
      const target=event.composedPath?.()[0]||event.target;
      if(event.key==='Enter'&&target?.dataset?.rdField==='new-step'){event.preventDefault();addStep(target.dataset.id);return;}
      const typing=target?.isContentEditable||/^(INPUT|TEXTAREA|SELECT)$/.test(target?.tagName||'');
      if(event.key==='?'&&!typing&&!event.ctrlKey&&!event.metaKey&&!event.altKey){event.preventDefault();customizeTab='settings';settingsDock?.open();return;}
      if(event.key.toLowerCase()==='b'&&!typing&&!event.ctrlKey&&!event.metaKey&&!event.altKey&&board?.askPet?.()){event.preventDefault();return;}
      if((event.key==='/'&&!typing&&!event.ctrlKey&&!event.metaKey&&!event.altKey)||((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='k'&&!typing&&enabled('tools'))){
        // Assignments' search is rendered in the command bar and in the heading; the one on screen takes focus.
        event.preventDefault();
        const selector=workspace==='home'?'[data-rd-field="overview-query"]':workspace==='grades'?'[data-rd-field="grade-query"]':workspace==='materials'?'[data-rd-field="material-query"]':workspace==='inbox'?'[data-rd-field="hub-query"]':'[data-rd-field="query"]';
        const input=Array.from(container.querySelectorAll?.(selector)||[]).find(field=>field.getClientRects?.().length)||container.querySelector(selector);
        input?.focus();
        input?.select();
      }else if(event.key==='Escape'&&target?.dataset?.rdField==='query'&&state.query){event.preventDefault();state.query='';visibleLimit=60;render();}
    }

    // A revision-only change keeps `personal` as it is (equal in everything the dashboard reads), so savePersonal still
    // sees that no notify replaced it and redraws a control the store cleaned back. Any other Prepare-status-only change
    // does the same and refreshes the AI panel's status line instead; the refresh waits a microtask so every store
    // subscriber (the AI client clears its cached state in one) has run first.
    // A grade the reading room draws itself (it saves, then brings its own page up to date) needs no whole-page render.
    const unsubscribe=typeof store.subscribe==='function'?store.subscribe((data,elsewhere)=>{
      const next=data||store.get()||{};
      if(prepareRevisionOnly(personal,next))return;
      if(mounted&&prepareStatusOnly(personal,next)){Promise.resolve().then(()=>{if(!destroyed)toolbox?.update();});return;}
      if(normalizedCache&&(!normalizedKey||workKey(next)!==normalizedKey))normalizedCache=null;
      personal=next;
      const quietDeck=reviewDeck?.takeQuietSave?.(),quietImpact=gradeImpact?.takeQuietSave?.();
      if(quietDeck||quietImpact)return;
      scheduleRender(null,elsewhere===true);
    }):()=>{};
    container.addEventListener('dragover',onPackDragover);
    container.addEventListener('dragleave',onPackDragleave);
    container.addEventListener('drop',onPackDrop);
    container.addEventListener('paste',onArtworkPaste);
    container.addEventListener('input',onInput);
    container.addEventListener('change',onChange);
    container.addEventListener('focusout',onFocusout);container.addEventListener('focusin',onHeaderFocusin);
    container.addEventListener('click',onClick);
    // The rooms' own listeners sit on the dashboard's shadow root, ahead of every listener inside it (a press on a room
    // that is folding away is passed on before anything in the room hears it); the document's are left alone.
    const rootOf=container.getRootNode?.(),roomScope=rootOf&&rootOf.nodeType===11?rootOf:null,ROOM_PRESSES=['pointerdown','mousedown','pointerup','mouseup','click','dblclick'];
    for(const type of ROOM_PRESSES)roomScope?.addEventListener?.(type,throughRoom,true);
    roomScope?.addEventListener?.('pointerover',roomWayIn,{capture:true,passive:true});roomScope?.addEventListener?.('focusin',roomWayIn,true);
    const onDisclosure=event=>{if(event.target?.dataset?.message&&event.target.open)hub?.readMessage(event.target.dataset.message);};
    container.addEventListener('toggle',onDisclosure,true);
    // Pointer and key input also keep the living drawings going: after two minutes with none,
    // motion.js lets them rest where they stand until the next input (the idle rest).
    // The first press after the keyboard marks pointer use, which restyles every element on the page (.rd[data-input]):
    // a press on a way into a room, in a room, or while a move plays marks it once the move has played and the browser is
    // idle (half a second of the open's first frame at 4x CPU); a key pressed meanwhile keeps the keyboard's.
    let pointerTurn=0;
    function pointerLater(){
      const turn=++pointerTurn,idle=fn=>typeof root.requestIdleCallback==='function'?root.requestIdleCallback(fn,{timeout:1500}):root.setTimeout(fn,400);
      const go=()=>{
        if(destroyed||turn!==pointerTurn)return;
        const until=movingLeft();
        if(until>0){root.setTimeout(()=>idle(go),until+40);return;}
        if(container.dataset.input!=='pointer')inputMode('pointer');
      };
      idle(go);
    }
    function pointerUse(event){
      if(container.dataset.input==='pointer')return;const t=event.composedPath?.()[0]||event.target;
      if(room||movingLeft()>0||t?.closest?.('.rd-roomlayer,[data-rv-grow],[data-rd-action="review-deck-open"],[data-gi-open],[data-rd-action="room-open"],.rd-workspace-tab[data-tab="review"]'))
        pointerLater();
      else{pointerTurn++;inputMode('pointer');}
    }
    // INSTANT PRESS. The tab, view or dock course a press lands on is drawn chosen at once
    // (data-pressing, refresh.css), before the click that opens its page: a press lasts about a tenth of a second, so the
    // choice shows while the button is still held, and the page follows with the click as before. The render clears it,
    // or 0.9 s on when the press led nowhere (dragged away, let go elsewhere). What is chosen already is left alone.
    var pressed=null,pressTimer=0;// (var: the first render clears presses before these lines run)
    const PRESS='.rd-workspace-tab,.rd-filter,.rd-dock-it';
    function pressClear(){
      if(pressTimer){root.clearTimeout(pressTimer);pressTimer=0;}
      if(!pressed)return;
      const el=pressed,group=el.parentElement;
      pressed=null;
      if(el.dataset)delete el.dataset.pressing;
      if(group?.dataset)delete group.dataset.pressing;
    }
    function pressMark(event){
      if(event.button!==0||destroyed)return;const t=event.composedPath?.()[0]||event.target,el=t?.closest?.(PRESS);
      if(!el||
        !container.contains?.(el)||
        el.disabled||
        el.getAttribute?.('aria-disabled')==='true'||
        el.getAttribute?.('aria-selected')==='true'||
        el.getAttribute?.('aria-pressed')==='true'||
        el.classList?.contains('on'))
        return;
      pressClear();pressed=el;el.dataset.pressing='true';if(el.parentElement?.dataset)el.parentElement.dataset.pressing='true';pressTimer=root.setTimeout(pressClear,900);
    }
    const onPointerdown=event=>{guard.down(event);pressMark(event);pointerUse(event);motion?.activity?.();arrange?.pointerdown(event);};
    // Scrolling is input too, but it never holds the drawings: they keep playing while the page scrolls.
    const onWheel=()=>{motion?.activity?.();};
    container.addEventListener('pointerdown',onPointerdown);container.addEventListener('wheel',onWheel,{passive:true});
    const onArrangePointerUp=event=>arrange?.pointerup(event),
      onArrangePointerCancel=event=>arrange?.pointercancel(event),
      onArrangeContext=event=>arrange?.contextmenu(event);
    container.addEventListener('pointerup',onArrangePointerUp);
    container.addEventListener('pointercancel',onArrangePointerCancel);
    // Any real pointer movement ends the hover hold set by a check-off. (The course
    container.addEventListener('contextmenu',onArrangeContext);
    // drawings need no hover: they live on their own, motion.js.)
    // The first mouse movement (about 24 px of it) puts the page in pointer mode while the browser is idle (pointerLater),
    // so the whole-page restyle that switching modes costs is done before the click, not inside it. A press still switches
    // at once (pointerUse) when no movement came first; asked at most every two seconds.
    let moveFrom=null,pointerAskedAt=-Infinity;
    const askPointer=event=>{
      if(container.dataset.input==='pointer'||(event.pointerType&&event.pointerType!=='mouse')){moveFrom=null;return;}
      const t=root.performance?.now?.()??Date.now();if(t-pointerAskedAt<2000)return;
      if(!moveFrom){moveFrom=[event.clientX,event.clientY];return;}
      if(Math.hypot((event.clientX||0)-moveFrom[0],(event.clientY||0)-moveFrom[1])<24)return;
      moveFrom=null;pointerAskedAt=t;pointerLater();
    };
    const onPointermove=event=>{
      if(container.dataset.hoverHold)delete container.dataset.hoverHold;
      motion?.activity?.();
      arrange?.pointermove(event);
      askPointer(event);
    };
    container.addEventListener('pointermove',onPointermove);
    // Capture the last scroll on normal navigation/reload without saving on
    document.addEventListener('keydown',onKeydown);
    // every scroll event or delaying departure from the page.
    root.addEventListener?.('pagehide',remember);
    // Synchronous cache/loading notifications are already included in the first complete markup.
    const freshnessTimer=setInterval(updateFreshness,60000);
    readStudy();
    if(workspace==='materials')materials?.load(state.courseId);
    if(workspace==='hub')hub?.loadCourse(state.courseId);
    if(workspace==='inbox')hub?.loadInbox();
    // Startup notifications share one complete pre-paint frame.
    visitAgent();
    if(root.requestAnimationFrame)scheduleRender();else render();

    return {
      isReady(){return mounted;},keepTyped,
      getState(){return navigationState(true);},
      closePersonalFiles({forget=false}={}){
        heldDock=forget?null:customizeOpen?{top:container.querySelector('.ch-settings-dock .t-acc-panel')?.scrollTop||0}:heldDock;
        if(forget)pickedIn=null;
        personalRevision++;
        companionTurn++;
        companionKey='';
        companionPack=null;
        container.dataset.chLinksPending='true';
        preferences?.cancel(forget);
        settingsDock?.close({restoreFocus:false});
        makeOwn?.setOpen?.(false);
        courseFileOpen?.close();
      },
      resumePersonalFiles(){delete container.dataset.chLinksPending;makeOwn?.setOpen?.(customizeOpen);scheduleRender();
        // the same account came back: Make it yours is where the student left it
        const held=heldDock;
        heldDock=null;
        if(held&&!customizeOpen){settingsDock?.open();root.requestAnimationFrame?.(()=>{const panel=container.querySelector('.ch-settings-dock .t-acc-panel');if(panel)panel.scrollTop=held.top;});}
        takePicked();
      },
      destroy(){
        if(destroyed)return;
        remember();
        flushDrafts();
        destroyed=true;
        panelOverSplit(false);
        consumeSources();
        pendingRender=null;
        clearTimeout(note.foldTimer);
        clearTimeout(note.leaveTimer);
        root.chrome?.storage?.onChanged?.removeListener?.(navChanged);
        darkOff?.();
        sharingOff?.();
        root.chrome?.storage?.onChanged?.removeListener?.(firstRunChanged);
        root.chrome?.storage?.onChanged?.removeListener?.(studyChanged);
        root.clearTimeout(megaTimer);megaTimer=0;megaTurn++;root.chrome?.storage?.onChanged?.removeListener?.(megaChanged);
        if(sceneActive){root.ReserveSceneThemes?.remove(container);sceneActive=false;}
        personalRevision++;companionTurn++;root.ReserveDataTheme?.remove(container);makeOwn?.destroy();preferences?.destroy();
        readerLayout?.disconnect();
        scrollBoxes?.disconnect();
        railLayout?.disconnect();
        railAncestors?.disconnect();
        barWatch?.disconnect();
        barChanges?.disconnect();
        drawerWatch?.disconnect?.();
        root.clearTimeout(railTimer);
        if(railSelectionFrame)cancelPaint(railSelectionFrame);
        root.removeEventListener?.('resize',queueRail);document.fonts?.removeEventListener?.('loadingdone',queueRail);document.fonts?.removeEventListener?.('loadingdone',barFonts);
        frameEditor?.destroy();frameController?.destroy();mediaController?.destroy();courseDock.destroy();
        if(!customizeBusy)mediaStore?.close();
        for(const type of ROOM_PRESSES)roomScope?.removeEventListener?.(type,throughRoom,true);
        roomScope?.removeEventListener?.('pointerover',roomWayIn,true);
        roomScope?.removeEventListener?.('focusin',roomWayIn,true);
        for(const k of [...spares.keys()])dropSpare(k);if(roomFrame)cancelPaint(roomFrame);room=null;
        ++quickPackRead;
        reviewDeck?.destroy();
        gradeImpact?.destroy();
        feedback?.destroy();
        whatsNew?.destroy();
        quickUpload?.destroy();
        arrange?.destroy();
        pdfRail?.destroy();
        board?.destroy();
        settingsDock?.destroy();
        materials?.destroy();
        hub?.destroy();
        ownFiles?.destroy();
        courseFiles?.destroy();
        courseFileOpen?.destroy();
        motion?.destroy();
        toolbox?.destroy();
        clearInterval(freshnessTimer);clearInterval(focusTimer);clearTimeout(entranceTimer);
        // The Help band's runtime message listener would otherwise keep it, its host and this whole detached dashboard
        // alive (about 9,900 nodes per remount, perf leaks-7).
        helpBand?.destroy();helpBand=null;helpBandHost=null;helpBandSignature='';
        unsubscribe?.();
        container.removeEventListener('dragover',onPackDragover);
        container.removeEventListener('dragleave',onPackDragleave);
        container.removeEventListener('drop',onPackDrop);
        container.removeEventListener('paste',onArtworkPaste);
        container.removeEventListener('input',onInput);
        container.removeEventListener('change',onChange);
        container.removeEventListener('focusout',onFocusout);container.removeEventListener('focusin',onHeaderFocusin);
        container.removeEventListener('click',onClick);
        container.removeEventListener('toggle',onDisclosure,true);
        container.removeEventListener('pointerdown',onPointerdown);container.removeEventListener('wheel',onWheel,{passive:true});container.removeEventListener('pointermove',onPointermove);
        container.removeEventListener('pointerup',onArrangePointerUp);container.removeEventListener('pointercancel',onArrangePointerCancel);container.removeEventListener('contextmenu',onArrangeContext);
        document.removeEventListener('keydown',onKeydown);bandWatch?.disconnect();
        root.removeEventListener?.('pagehide',remember);
        container.remove();
      },
      updateSnapshot(next){
        if(destroyed)return;
        // The same snapshot again keeps its caches and AI visit; only the clock can have moved (updateFreshness).
        // A companion drawing whose first read failed is still asked for again here (it returns at once otherwise).
        if(next&&next===currentSnapshot){syncCompanion();if(!timeSettled())scheduleRender();return;}
        if(next&&Array.isArray(next.courses)&&Array.isArray(next.assignments)){currentSnapshot=next;normalizedCache=null;contentCache.clear();visitAgent();}
        scheduleRender();
      },
      setStatus(text){
        const next=stringValue(text);
        if(destroyed||next===externalStatus)return;
        const warning=!refreshing&&transientStatus.startsWith('Could not save:');
        externalStatus=next;
        if(!refreshing)transientStatus='';
        updateStatus();
        if(warning)scheduleRender();
      },
    };
  }

  return {
    mount,
    helpers:{
      patchUI,
      createCourseDock,
      dockFit,
      sameOriginLink,
      assignmentLink,
      gradePeriodLabel,
      filterAssignments:Model.filterAssignments,
      safeCourseImage,
      statusLabel,
      dateMs,
      pinHomeCommand
    }
  };
});
