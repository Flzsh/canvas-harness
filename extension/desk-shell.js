/*! @preserve Canvas Harness original creator: Flzsh. Project: org.flzsh.canvas-harness. */
// Multitask (the desk): the shell in the top document. Last of the desk feature's
// files, so it starts the desk (features.js early('desk')).
// The desk is a layer over the tab: the page the student was on stays where it is and becomes the first pane (its room
// is set by desk.css through --desk-l/r/t/b on html.chd-desk); every other pane is a sheet in this file's shadow root.
// Every decision with an answer that needs no page is desk-model.js's; this file measures, draws, listens and acts.
// The layout engine (multitask-layout.js) keeps the arrangement, the bus (multitask-bus.js) carries the panes' messages,
// K's files draw what is not a Canvas page (desk-kinds.js, desk-picker.js, mt-pdf-pane.js) and the controls (desk-art.js).
// Frames are made once per load and never moved in the document (a moved frame reloads); a frame changes page by
// location.replace, so nothing the desk does adds to the tab's history. The desk writes nothing to Canvas.
(function(root){
 'use strict';
 let life=null,armed=false;
 // (in Firefox a content script's global is not the window: the window is root.window)
 const isTop=(()=>{try{return root.top==null||root.top===(root.window||root);}catch{return false;}})();
 // a hand-in page (site.js vanillaPage, read here without page start): the desk sleeps there until Open beside wakes it
 const handIn=()=>{try{return /^\/courses\/\d+\/assignments\/\d+(?:\/|$)/.test(decodeURIComponent(root.location.pathname));}catch{return false;}};
 // ---- the interface (spec §7.1): "no desk" until a life has started
 const api={
  get active(){return !!life?.s;},
  // (asked only by what would reload the tab: the popup's On Canvas switch, a new version arriving. A live hand-in counts
  //  whether or not anything is typed in it now: what it sent may still be on its way)
  busy(){return !!life&&(busyAny(life)||liveAny(life));},
  hasToken(token){return !!life&&typeof token==='string'&&life.tokens.has(token);},
  // the desk's own frame element for a token it made (the worker binds the asking frame to it by its frame id), or null
  frameFor(token){
    const id=life&&typeof token==='string'?life.tokens.get(token):null,P=id?life.panes.get(id):null;
    return P&&P.token===token&&P.frame?.isConnected?P.frame:null;
  },
  route(href,opts){return !!life&&routeFrom(life,href,opts||{});},
  openPdf(info){return !!life&&openPdfInfo(life,info);},
  enter(opts){return life?enter(life,opts||{}):Promise.resolve(false);},
  besideOpen(tab){if(!life&&armed)start({wake:true});return !!life&&besideOpen(life,tab);},
  // (none while Make it yours is up, html.ch-studio: the page is laid out on its canvas as without Split, desk.css, so
  //  Home's width rules and its floating cards read the window then, as without Split)
  tabRoom(){const on=root.document?.documentElement?.classList;return life?.s&&life.room&&!on?.contains?.('ch-studio')&&!on?.contains?.('ch-panel')?{...life.room.rect}:null;},
  toolbarHTML(){return life?splitHTML(life):'';},
  leave(){return life?.s?leaveFrom(life,tabId(life)):Promise.resolve(false);},
  state(){return life?snapshot(life):{layout:null,extra:{},clips:[],framing:'ok',fit:null};}
 };
 const routeHook=(href,opts)=>!!life&&scriptRoute(life,href,opts||{});
 if(typeof module==='object'&&module.exports){module.exports={desk:api,route:routeHook};return;}
 if(!isTop)return;
 root.ReserveMultitaskDesk=api;root.ReserveDeskRoute=routeHook;
 const doc=root.document;if(!doc)return;

 // ---------------------------------------------------------------- what this file uses
 const M=()=>root.ReserveDeskModel,Lay=()=>root.ReserveMultitaskLayout,Bus=()=>root.ReserveMultitaskBus;
 const Art=()=>root.ReserveDeskArt,Kinds=()=>root.ReserveDeskKinds,Picker=()=>root.ReserveDeskPicker,Pdf=()=>root.ReserveDeskPdf;
 const F=()=>root.ReserveFeatures,on=id=>F()?.enabled?.(id)!==false;
 const html=()=>doc.documentElement;
 const E=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const ORIGIN=()=>root.location.origin;
 const abs=path=>{try{return new URL(path,ORIGIN()+'/').href;}catch{return ORIGIN()+'/';}};
 const pathOf=href=>{try{const u=new URL(href,ORIGIN()+'/');return u.origin===ORIGIN()?u.pathname+u.search+u.hash:'';}catch{return '';}};
 const here=()=>root.location.pathname+root.location.search;
 const kindOf=path=>Bus()?.pageKind?.(path)||'other';
 // what a path is (pane-path.js: the gate and the worker read paths with the same code), and the one assignment a live
 // pane may hand in on ('<course>/<assignment>' of its address)
 const PathOf=()=>root.ReservePanePath;
 const placed=path=>{try{const u=new URL(String(path||''),ORIGIN()+'/');return PathOf()?.classify?.(u.pathname,u.search)||null;}catch{return null;}};
 const liveKey=pane=>pane?PathOf()?.assignmentOf?.(pane.url)||'':'';
 // a path from saved or shared state, or a page's own word, before it is framed or opened (desk-model.js safeUrl)
 const safe=path=>typeof path==='string'&&!!M()?.safeUrl?.(path,ORIGIN());
 const NAMES={
   split:'Split',
   home:'Home',
   'add-page':'Add a side',
   layout:'Layout',
   leave:'Leave Split',
   back:'Back',
   pin:'Keep',
   wide:'Wide',
   'all-panes':'All panes',
   close:'Close',
   more:'More',
   swap:'Swap',
   turn:'Turn',
   even:'Even',
   'open-live':'Open live',
   'open-tab':'Open in tab'
 };
 const nameOf=id=>Art()?.name?.(id)||NAMES[id]||'';
 const draw=(id,chosen=false)=>{try{return Art()?.svg?.(id,{chosen})||'';}catch{return '';}};
 const motionOn=()=>{
  if(F()?.enabled?.('motion')===false)return false;
  const h=html();if(h.dataset.chnMotion==='off'||h.dataset.cnMotion==='off')return false;
  // (Home's own look: 'still' and 'off' move nothing; canvas-nav and course-nav fold 'still' into 'off' the same way)
  const style=doc.getElementById('reserve-companion-host')?.shadowRoot?.querySelector('.rd')?.dataset.motionStyle;if(style==='still'||style==='off')return false;
  try{return !root.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;}catch{return true;}
 };
 const SUBMIT_SELECTOR='#submit_assignment,.submit_assignment_link,#submit_file_button,[data-testid="submit-button"],button[type="submit"],input[type="submit"]';
 const UI='"Segoe UI",Lato,system-ui,sans-serif',READ='Literata,Georgia,"Palatino Linotype",serif';
 // the dock button's pen frame (content.js), as Open beside's chips and the page switch have it: a drawn edge
 const PEN='url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 width=%2790%27 height=%2790%27 viewBox=%270 0 90 90%27%3E%3Cpath fill=%27none%27 stroke=%27%23000%27 stroke-width=%273%27 stroke-linecap=%27round%27 d=%27M24 6.2C34 5.4 56 6.6 66 5.8C77 5.6 84.6 12 84.4 24C85 36 83.8 54 84.6 66C84.8 77.6 78 84.6 66 84.4C54 85 36 83.8 24 84.6C12.4 84.8 5.4 78 5.6 66C5 54 6.2 36 5.4 24C5.2 12.6 11.6 6 21.4 6.4C24 6.3 27 5.6 29.6 4.8%27/%3E%3C/svg%3E") 30 30 30 30 stretch';
 // the divider between panes: the PDF view's own stitched strap and brass grip (pdf-art.js ReservePdfArt.divider and
 // .grip, the same drawing copied here so the desk has it where the PDF reader is off; STRAP_H is the strap lying down).
 // A test holds the copies equal to pdf-art.js.
 const STRAP_V='<svg viewBox="0 0 14 100" preserveAspectRatio="none" aria-hidden="true" focusable="false"><path fill="#B07A54" stroke="#141413" stroke-width="1.6" d="M3 0H11V100H3Z" vector-effect="non-scaling-stroke"/><path fill="none" stroke="#F1E2C2" stroke-width="1.4" stroke-dasharray="4 4" d="M7 2V98" vector-effect="non-scaling-stroke"/></svg>';
 const STRAP_H='<svg viewBox="0 0 100 14" preserveAspectRatio="none" aria-hidden="true" focusable="false"><path fill="#B07A54" stroke="#141413" stroke-width="1.6" d="M0 3V11H100V3Z" vector-effect="non-scaling-stroke"/><path fill="none" stroke="#F1E2C2" stroke-width="1.4" stroke-dasharray="4 4" d="M2 7H98" vector-effect="non-scaling-stroke"/></svg>';
 const BRASS='<svg viewBox="0 0 14 40" aria-hidden="true" focusable="false"><path fill="#D9A84A" stroke="#141413" stroke-width="1.4" d="M2 4c3.3 .1 6.6 .1 9.9 .2c-.1 10.6 .1 21.3 .1 31.9c-3.4 .1-6.8 .2-10.2 .1Z"/><path stroke="#141413" stroke-width="1.2" stroke-linecap="round" d="M5 12H9"/><path stroke="#141413" stroke-width="1.2" stroke-linecap="round" d="M5 20H9"/><path stroke="#141413" stroke-width="1.2" stroke-linecap="round" d="M5 28H9"/></svg>';
 // the scroll rail at the tab cell's edge: Home's own drawn rail beside the PDF reader (dashboard.js createPdfRail:
 // RAIL_INK, wobble, edgeSVG and thumbSVG, copied here because Home is not on every page). A pencil hairline, one
 // quadratic segment every 24 px, and a kraft pill set a little off its ink outline with three ticks (two when short).
 // The track is drawn into the rail's <i>, the thumb into its <b> (which takes the press); edgeSVG's empty thumb group
 // is left out. A test holds the copies' drawings equal to dashboard.js's.
 const RAIL_INK={light:{ink:'#2B2A27',kraft:'#E4C79F',track:'#C9C5BA',paper:'#FFFDF8',clay:'#A9522F'},dark:{ink:'#D2C8B2',kraft:'#7A5C3E',track:'#5D5A50',paper:'#2C2E29',clay:'#D38B64'}};
 const wobble=n=>Math.sin(n*12.9898)*.7;
 function edgeSVG(h,ink){
  let track='M7 1';for(let y=24,i=1;y<h;y+=24,i++)track+=' Q'+(7+wobble(i)).toFixed(1)+' '+(y-12)+' '+(7+wobble(i+7)*.6).toFixed(1)+' '+Math.min(y,h-1);
  return '<svg viewBox="0 0 14 '+h+'" width="14" height="'+h+'" aria-hidden="true" focusable="false"><path d="'+track+'" fill="none" stroke="'+ink.track+'" stroke-width="1.3" stroke-linecap="round"/></svg>';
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
 // the place a dragged tag would go: a closed line round the place, in the manner of the studio's "drop here" marker
 // (studio-desk.js .mk: a wide soft-gold band under a thin dark-gold pen line, the band set a little off the pen). One
 // point every 24 px along each side with the rail's wobble, a gentle bow on a long side, smoothed through the points'
 // midpoints; the pen line runs on past its start, drifting out, as the house closes a drawn outline
 function ringPath(w,h,m,{dx=0,dy=0,k=0,over=0}={}){
  const l=m+dx,t=m+dy,r=w-m+dx,b=h-m+dy,pts=[];
  const side=(x0,y0,x1,y1,nx,ny,s)=>{
   const len=Math.hypot(x1-x0,y1-y0),n=Math.max(1,Math.round(len/24)),bow=len>=120?(1.5+Math.abs(wobble(s+k+3)))*(wobble(s+k)<0?-1:1):0,waves=s%2?3:2;
   for(let i=0;i<n;i++){const u=i/n,p=pts.length,j=wobble(p*7+k)*.6+wobble(p*3+k+1)*.5+bow*Math.sin(Math.PI*waves*u);pts.push([x0+(x1-x0)*u+nx*j,y0+(y1-y0)*u+ny*j]);}
  };
  side(l,t,r,t,0,-1,1);side(r,t,r,b,1,0,2);side(r,b,l,b,0,1,3);side(l,b,l,t,-1,0,4);
  const n=pts.length,f=v=>v.toFixed(1),mid=(p,q)=>[(p[0]+q[0])/2,(p[1]+q[1])/2],s0=mid(pts[n-1],pts[0]);
  let d='M'+f(s0[0])+' '+f(s0[1]);
  for(let i=0;i<n;i++){const e=mid(pts[i],pts[(i+1)%n]);d+=' Q'+f(pts[i][0])+' '+f(pts[i][1])+' '+f(e[0])+' '+f(e[1]);}
  if(!over)return d+'Z';
  // (on past the start, up the left side and a little out from it)
  const ux=pts[0][0]-s0[0],uy=pts[0][1]-s0[1],L=Math.hypot(ux,uy)||1;
  return d+' L'+f(s0[0]+ux/L*over-1.1)+' '+f(s0[1]+uy/L*over);
 }
 // the focused pane's mark under its title: desk-art.js's clay "chosen" stroke (the line drawn under a chosen drawing:
 // Send to side on, the Layout tray open), the same path, laid under the name at the underline's weight
 // the title strip at its own 80 x 24 (desk-art.js draws it with a viewBox only), so the 9-slice cuts the same in every tag
 const sized=s=>s&&!/^<svg[^>]*\swidth=/.test(s)?s.replace(/^<svg /,'<svg width="80" height="24" '):s;
 const UNDER='url("data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="4.2 20.4 15.6 3.2" preserveAspectRatio="none"><path d="M5.1 22.45q3.5-1.05 7-.3q3.4.75 6.8-.45" fill="none" stroke="#A9522F" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></svg>')+'")';
 // (strip 0: no strip above the sides, desk-model.js SIZES)
 const SIZE={strip:0,tag:30};
 // (for a scene that draws everything square: a bead on the divider's wire, and the three nicks in the rail's brass slip)
 const small=(w,h,d)=>'url("data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'" viewBox="0 0 '+w+' '+h+'">'+d+'</svg>')+'")';
 const BEAD=small(9,9,'<circle cx="4.5" cy="4.5" r="1.35" fill="#C99A3C"/>'),NICKS=small(4,9,'<path d="M0 .5H4M0 4.5H4M0 8.5H4" stroke="#1C1407"/>');

 // ---------------------------------------------------------------- the look (the desk's shadow root)
 const CSS=':host{all:initial}*{box-sizing:border-box}'
  +'.layer{position:fixed;inset:0;pointer-events:none;color:#2B2A27;font:12.5px/1.25 '+UI+';--mt-on:#2B2A27;--mt-ink:#2B2A27}'
  +'.ctl{position:relative;display:inline-flex;align-items:center;gap:5px;height:26px;margin:0;padding:0 8px 0 4px;border:0;border-radius:9px 7px 10px 6px/7px 10px 6px 9px;background:none;color:color-mix(in srgb,var(--side-ink,#2B2A27) 80%,var(--side-paper,#F3F1EA));font:600 12.5px/1 '+UI+';white-space:nowrap;cursor:pointer;text-decoration:none}'
  +'.ctl svg{width:20px;height:20px;flex:none;overflow:visible}.ctl.mini svg{width:24px;height:24px}.ctl:hover{background:color-mix(in srgb,#F6DE9A 38%,transparent);color:var(--side-ink,#2B2A27)}.ctl:active{transform:translateY(1px)}'
  +'.ctl:focus-visible,.title:focus-visible,.ftab:focus-visible,.pic:focus-visible,.btn:focus-visible,.clip:focus-visible{outline:2px solid var(--side-ink,#2B2A27);outline-offset:1px}'
  +'.ctl[aria-pressed=true]{color:#A9522F}.sheet[data-night] .ctl[aria-pressed=true]{color:color-mix(in srgb,#F0A987 78%,var(--side-ink,#F0EEE6))}.sheet[data-night] .ctl[aria-pressed=true] [stroke="#A9522F"]{stroke:currentColor}.ctl[aria-disabled=true]{opacity:.38;cursor:default;pointer-events:none}.ctl.icon{padding:0 3px}'
  +'.sheet{position:absolute;display:flex;flex-direction:column;background:#FFFDF8;pointer-events:auto;overflow:hidden}.sheet.off{visibility:hidden;pointer-events:none}'
  +'.sheet[data-desk-tab]{height:30px;background:none;overflow:visible}'
  // (each side's strap wears the paper and ink at that side's top, --side-paper and --side-ink on its sheet)
  +'.tag{position:relative;flex:none;display:flex;align-items:center;gap:1px;height:30px;min-width:0;padding:0 4px 0 2px;background:var(--side-paper,#F3F1EA);color:var(--side-ink,#2B2A27);--mt-on:var(--side-ink,#2B2A27);--mt-ink:var(--side-ink,#2B2A27)}'
  +'.tag .gap{flex:1 1 0;min-width:4px}'
  +'.title{position:relative;display:inline-flex;align-items:center;min-width:0;max-width:var(--title-w,320px);height:24px;margin:0 2px 0 0;padding:0 12px 0 17px;border:0 solid transparent;border-image:var(--strip-art) 11 10 11 16 fill/11px 10px 11px 16px stretch;background:var(--strip-bg,none);color:#2B2A27;font:500 13px/1 '+READ+';cursor:grab;touch-action:none;user-select:none}'
  +'.title span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;padding-bottom:3px;margin-bottom:-1px}'
  +'.sheet[data-desk-focused="1"] .title{font-weight:700}.sheet[data-desk-focused="1"] .title::after{content:"";position:absolute;left:17px;right:12px;bottom:3px;height:4px;background:'+UNDER+' no-repeat 0 0/100% 100%;pointer-events:none}'
  // (the second page of a slot: the title's own tag as an unfocused title wears it, without the clay mark, a size
  //  smaller: its 22 px box, the strip's slices drawn at 10/11, its padding clear of the eyelet)
  +'.ftab{position:relative;display:inline-flex;align-items:center;max-width:160px;height:22px;margin:0 2px;padding:0 8px 0 13px;border:0 solid transparent;border-image:var(--strip-art) 11 10 11 16 fill/10px 9px 10px 14.5px stretch;background:var(--strip-bg,none);color:#2B2A27;font:500 12px/1 '+READ+';cursor:pointer}'
  +'.ftab span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;padding-bottom:1px}.ftab:hover{transform:translateY(-1px)}.ftab:active{transform:translateY(1px)}'
  +'.mark{display:inline-grid;place-items:center;width:22px;height:22px;flex:none}.mark svg{width:20px;height:20px}'
  +'.body{position:relative;flex:1;min-height:0;background:#FFFDF8}'
  +'.body>iframe{position:absolute;inset:0;width:100%;height:100%;border:0;display:block;background:#FFFDF8}'
  +'.layer.held iframe,.layer.sizing iframe,.layer.pressing iframe{pointer-events:none}.layer.sizing{cursor:col-resize}.layer.sizing.y{cursor:row-resize}'
  +'.sh-cover,.sh-still{position:absolute;inset:0;z-index:2;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;padding:16px;background:#FFFDF8;text-align:center;overflow:auto}'
  // (the cover and the still wear the paper and ink of their strap; the cover goes as a short fade)
  +'.sh-cover,.sh-still{background:var(--side-paper,#FFFDF8);color:var(--side-ink,#2B2A27);--mt-on:var(--side-ink,#2B2A27);--mt-ink:var(--side-ink,#2B2A27)}.sheet[data-night] .body{background:var(--side-paper)}'
  +'.sh-cover{transition:opacity .2s ease}.sh-cover.off{opacity:0;pointer-events:none}'
  // (what is drawn on the cover lies on the cover's own paper: its box brought its own, a white column in the middle of it)
  +'.sh-cover .dk,.sh-still .dk{width:100%;background:none;color:inherit}'
  +'.sh-art{display:grid;place-items:center;max-width:100%}.sh-art svg{width:120px;height:80px;overflow:visible}.sh-name{max-width:90%;font:600 14px/1.3 '+READ+';overflow-wrap:anywhere}.sh-acts{display:flex;flex-wrap:wrap;justify-content:center;gap:8px}'
  +'.btn{position:relative;display:inline-flex;align-items:center;gap:6px;padding:6px 12px 6px 8px;border:0;border-radius:12px;background:#FAF9F5;color:#2B2A27;font:600 12.5px/1.2 '+UI+';cursor:pointer;box-shadow:2px 3px 0 #E3D9C6}'
  +'.btn::after{content:"";position:absolute;inset:-4px;border:13px solid transparent;pointer-events:none;background:#2B2A27;-webkit-mask-box-image:'+PEN+'}'
  +'.btn svg{width:20px;height:20px;flex:none}.btn:active{transform:translateY(1px);box-shadow:0 1px 0 #E3D9C6}.btn.clay{color:#A9522F}'
  +'.divider{position:absolute;pointer-events:auto;background:var(--desk-paper,#FAF9F5);touch-action:none;outline:none;cursor:col-resize}.divider[data-axis=y]{cursor:row-resize}'
  // (the PDF view's strap and grip drawn as they are, their ink the look's)
  +'.divider .strap svg path:first-child,.grip svg path{stroke:var(--desk-ink,#141413)}'
  +'.divider .strap{position:absolute;left:50%;top:0;bottom:0;width:14px;margin-left:-7px;pointer-events:none}.divider .strap svg{display:block;width:100%;height:100%}'
  +'.divider[data-axis=y] .strap{left:0;right:0;top:50%;bottom:auto;width:auto;height:14px;margin:-7px 0 0}'
  +'.grip{position:absolute;left:50%;top:50%;display:grid;place-items:center;width:24px;height:60px;margin:-30px 0 0 -12px;border-radius:12px;cursor:pointer}.grip svg{width:18px;height:52px;overflow:visible}'
  +'.divider[data-axis=y] .grip{width:60px;height:24px;margin:-12px 0 0 -30px}.divider[data-axis=y] .grip svg{position:absolute;left:50%;top:50%;margin:-26px 0 0 -9px;transform:rotate(90deg)}'
  +'.mat{position:absolute;z-index:3;pointer-events:none}.layer.sizing .divider{z-index:4;will-change:transform}.layer.sizing .clip{visibility:hidden}'
  +'.divider:focus-visible .grip{outline:3px solid #9d5635;outline-offset:1px;background:#fff9e9}'
  +'.clip{position:absolute;display:grid;place-items:center;width:24px;height:24px;padding:0;border:0;background:none;cursor:pointer;pointer-events:auto}.clip svg{width:22px;height:22px}'
  +'.rail{position:absolute;width:12px;pointer-events:auto;touch-action:none}.rail[hidden]{display:none}.rail i{position:absolute;left:-1px;top:0;bottom:0;width:14px;pointer-events:none}'
  +'.rail b{position:absolute;left:0;width:12px;cursor:grab}.rail svg{position:absolute;left:0;top:0;display:block;overflow:visible;pointer-events:none}.rail b svg{left:-1px}'
  +'.tray{position:absolute;z-index:5;display:grid;gap:4px;min-width:96px;max-width:min(520px,calc(100vw - 24px));padding:9px;border-radius:10px 8px 11px 7px/8px 11px 7px 10px;background:#EBDBBC;box-shadow:3px 3px 0 rgb(43 42 39/.12);pointer-events:auto}'
  +'.tray::after{content:"";position:absolute;inset:-4px;border:13px solid transparent;pointer-events:none;background:#2B2A27;-webkit-mask-box-image:'+PEN+'}'
  +'.tray .row{display:flex;flex-wrap:wrap;gap:3px}.tray .ctl{color:#2B2A27}.tray .ctl:hover{background:rgb(255 253 248/.55)}'
  // Split's card: the Due list's shell (widgets.css .rd-plan-addpop: the surface, the pen line round it, the
  // drawn offset), in the paper and ink of the side whose Split was pressed
  +'.tray.card{gap:6px;min-width:252px;padding:12px;border-radius:13px 11px 14px 12px/12px 14px 11px 13px;background:var(--card-paper,#FFFDF8);color:var(--card-ink,#2B2A27);box-shadow:3px 4px 0 rgb(20 20 19/.12);--mt-on:var(--card-ink,#2B2A27);--mt-ink:var(--card-ink,#2B2A27)}'
  +'.tray.card[data-dark]{box-shadow:3px 4px 0 rgb(0 0 0/.35)}.tray.card::after{background:var(--card-ink,#2B2A27)}'
  +'.tray.card .ctl,.tray.card .pic{color:var(--card-ink,#2B2A27)}.tray.card .ctl:hover,.tray.card .pic:hover{background:color-mix(in srgb,var(--card-ink,#2B2A27) 9%,transparent)}'
  +'.tray.card .pic[aria-pressed=true]{color:#A9522F}.tray.card[data-dark] .pic[aria-pressed=true]{color:color-mix(in srgb,#F0A987 78%,var(--card-ink,#F0EEE6))}.tray.card[data-dark] .pic [stroke="#A9522F"]{stroke:currentColor}.tray.card .row.pics{flex-wrap:nowrap;gap:2px}'
  +'.tray.card .ctl:focus-visible,.tray.card .pic:focus-visible{outline-color:var(--card-ink,#2B2A27)}'
  +'.pic{display:grid;justify-items:center;gap:3px;width:78px;padding:6px 4px 5px;border:0;border-radius:9px 7px 10px 6px/7px 10px 6px 9px;background:none;color:#2B2A27;font:600 12px/1.15 '+UI+';cursor:pointer;text-align:center}'
  +'.pic svg{width:40px;height:40px;overflow:visible}.pic:hover{background:rgb(255 253 248/.55)}.pic[aria-pressed=true]{color:#A9522F}'
  +'.busy-list{display:grid;gap:4px;margin:0 0 6px}.busy-list div{display:flex;align-items:center;gap:6px;font:500 13px/1.25 '+READ+'}.busy-list svg{width:18px;height:18px;flex:none}'
  +'.held-tag{position:absolute;z-index:6;display:inline-flex;align-items:center;height:24px;padding:0 12px 0 17px;border:0 solid transparent;border-image:var(--strip-art) 11 10 11 16 fill/11px 10px 11px 16px stretch;background:var(--strip-bg,none);font:700 13px/1 '+READ+';pointer-events:none;filter:none;box-shadow:none}'
  +'.held-tag span{max-width:220px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}'
  +'.place{position:absolute;z-index:4;pointer-events:none;overflow:visible}.place path{fill:none;stroke-linecap:round;stroke-linejoin:round}.place .fb{stroke:#F6C04A;stroke-width:5.5px}.place .fp{stroke:#9A6F12;stroke-width:1.6px}'
  +'.place-name{position:absolute;z-index:5;height:24px;padding:0 12px 0 17px;border:0 solid transparent;border-image:var(--strip-art) 11 10 11 16 fill/11px 10px 11px 16px stretch;background:var(--strip-bg,none);color:#2B2A27;font:600 13px/24px '+READ+';rotate:-1deg;pointer-events:none;white-space:nowrap}'
  +'.sheet.lifted .tag{opacity:.5}'
  // (2026-12-23) under a scene that draws everything square (New Year), these are too: a side's name, a card and a button are
  // plates in the scene's wire, the line under a name is straight, the divider is two wires with beads between them and the
  // rail a flat brass slip. The shape is the desk's: the sides that show a Canvas page have it with their own paper.
  +'.layer[data-square]{--wire:inset 0 1px 0 color-mix(in srgb,var(--desk-mark) 58%,#fff),inset 0 -1px 0 color-mix(in srgb,var(--desk-mark) 90%,#fff),inset 1px 0 0 color-mix(in srgb,var(--desk-mark) 68%,#000),inset -1px 0 0 color-mix(in srgb,var(--desk-mark) 68%,#000),inset 0 0 0 2px color-mix(in srgb,var(--desk-mark) 42%,#000)}'
  +'.layer[data-square] :is(.title,.ftab,.held-tag,.place-name){padding:0 12px;border-image:none;background:var(--side-paper,var(--desk-paper));color:var(--side-ink,var(--desk-ink));font-family:'+UI+';box-shadow:var(--wire);rotate:none}'
  +'.layer[data-square] .sheet[data-desk-focused="1"] .title::after{left:12px;right:12px;bottom:3px;height:2px;background:var(--desk-mark)}'
  +'.layer[data-square] :is(.ctl,.pic){border-radius:0}.layer[data-square] .ctl:hover{background:color-mix(in srgb,var(--desk-mark) 22%,transparent)}.layer[data-square] .tag .ctl[aria-pressed=true]{color:color-mix(in srgb,var(--desk-mark) 70%,var(--side-ink,#2B2A27))}'
  +'.layer[data-square] .tray{border-radius:0;background:var(--card-paper,var(--desk-paper));color:var(--card-ink,var(--desk-ink));box-shadow:var(--wire),4px 5px 0 rgb(0 0 0/.45)}.layer[data-square] :is(.tray,.btn)::after{content:none}'
  +'.layer[data-square] .tray :is(.ctl,.pic){color:var(--card-ink,var(--desk-ink))}.layer[data-square] .tray :is(.ctl,.pic):hover{background:color-mix(in srgb,var(--desk-mark) 16%,transparent)}.layer[data-square] .tray .pic[aria-pressed=true]{color:var(--desk-mark);box-shadow:var(--wire)}'
  +'.layer[data-square] .btn{border-radius:0;background:var(--side-paper,var(--desk-paper));color:var(--side-ink,var(--desk-ink));box-shadow:var(--wire)}'
  +'.layer[data-square] .divider .strap svg{display:none}.layer[data-square] .divider .strap{width:9px;margin-left:-4.5px;background:'+BEAD+' 50% 0/9px 9px repeat-y,#100e0a;box-shadow:inset 1px 0 0 var(--desk-mark),inset -1px 0 0 color-mix(in srgb,var(--desk-mark) 62%,#000)}'
  +'.layer[data-square] .divider[data-axis=y] .strap{width:auto;height:9px;margin:-4.5px 0 0;background:'+BEAD+' 0 50%/9px 9px repeat-x,#100e0a;box-shadow:inset 0 1px 0 var(--desk-mark),inset 0 -1px 0 color-mix(in srgb,var(--desk-mark) 62%,#000)}'
  +'.layer[data-square] .grip{border-radius:0}.layer[data-square] .grip svg path{stroke:#1c1407}'
  +'.layer[data-square] .rail b svg{display:none}.layer[data-square] .rail b{left:1px;width:10px;border:1.5px solid #1c1407;background:'+NICKS+' 50% 50%/4px 9px no-repeat,color-mix(in srgb,var(--desk-mark) 82%,#000)}.layer[data-square] .rail i svg path{stroke:color-mix(in srgb,var(--desk-mark) 44%,transparent)}'
  +'@media(prefers-reduced-motion:reduce){*{transition:none!important;animation:none!important}}';
 // the Split chip on Canvas pages: Open beside's chip (multitask.js CHIP_CSS), with the desk's drawing
 const CHIP_CSS=':host{all:initial;display:inline-flex;align-items:center;flex:0 0 auto;margin:0 0 0 auto;padding:6px 0 6px 10px;color:#141413;font:13px/1.3 '+UI+'}:host([hidden]){display:none}:host([data-place=content]){display:flex;margin:0 0 8px;padding:0;justify-content:flex-end}'
  +'.chip{position:relative;flex:none;display:inline-flex;align-items:center;gap:7px;margin:4px;padding:5px 11px 5px 8px;border:0;border-radius:12px;background:#FAF9F5;color:inherit;font:600 13px/1.2 '+READ+';white-space:nowrap;cursor:pointer;box-shadow:2px 3px 0 #E3D9C6;transition:transform 120ms cubic-bezier(.25,.1,.25,1),box-shadow 120ms cubic-bezier(.25,.1,.25,1),background-color 140ms}'
  +'.chip::after{content:"";position:absolute;inset:-4px;border:13px solid transparent;pointer-events:none;background:#2B2A27;-webkit-mask-box-image:'+PEN+'}'
  +'.chip:hover{transform:translateY(-1px);background:#FFFDF8;box-shadow:2px 4px 0 #E3D9C6}.chip:active{transform:translateY(1px);background:#F1ECE0;box-shadow:0 1px 0 #E3D9C6}.chip:focus-visible{outline:2px solid #2B2A27;outline-offset:5px}'
  +'.chip svg{width:22px;height:22px;flex:none;overflow:visible;--mt-on:#2B2A27;--mt-ink:#2B2A27}@media(prefers-reduced-motion:reduce){*{transition:none!important}}';

 // ---------------------------------------------------------------- start and stop (feature 'desk')
 function start(opts){
  if(life)return;
  if(!root.ReserveSite?.supported?.(root.location.href))return;
  // (a hand-in page: nothing listens or waits before a press on Open beside's chips, the desk's only way in there)
  if(!opts?.wake&&handIn()){armed=true;return;}
  armed=false;
  const L=life={dead:false,listeners:[],timers:new Set(),rafs:new Map(),s:null,extra:{},clips:[],framing:'ok',panes:new Map(),tokens:new Map(),
   bus:null,host:null,shadow:null,layer:null,strip:null,room:null,box:null,fit:null,tray:null,drag:null,held:null,loading:null,saveTimer:0,
   tabBusy:new Map(),tabScroll0:0,menuFolded:false,fixed:new Map(),split:null,sheet:null,lastTabCell:null,widths:null,lastChange:'',lastRoom:'',
   resizeQueued:false,parkTimer:0,fixedSubmit:false,fixedAt:0,sizing:null,inerted:[],covered:false,dialog:false,dialogTimer:0,
   drags:new Set(),looks:new Map(),faces:new Map(),tabLookAt:0,deskLook:'',cardShut:null};
  const listen=(target,type,fn,options)=>{target.addEventListener(type,fn,options);L.listeners.push([target,type,fn,options]);};
  L.listen=listen;
  linkSheet(L);
  listen(root,'click',event=>pdfClaim(L,event),true);
  listen(root,'click',event=>linkClick(L,event),false);
  listen(root,'keydown',event=>keyDown(L,event),true);
  listen(doc,'focusin',event=>typingSeen(L,event,'focus'),true);
  listen(doc,'input',event=>typingSeen(L,event,'input'),true);
  listen(doc,'change',event=>typingSeen(L,event,'input'),true);
  listen(doc,'submit',event=>submitted(L,event),true);
  listen(root,'pointerdown',event=>pagePress(L,event),true);
  listen(root,'resize',()=>resized(L));
  listen(root,'scroll',()=>raf(L,'rail',()=>paintRail(L)),{passive:true});
  listen(root,'pagehide',()=>{if(L.s)saveNow(L);});
  listen(root,'pageshow',event=>{if(event.persisted&&L.s&&L.leftMark){L.leftMark=false;saveNow(L);}});
  listen(root,'beforeunload',event=>{if(L.s&&!L.leaving&&[...busySet(L)].some(id=>id!==tabId(L))){event.preventDefault();event.returnValue='';}});
  // (entering a frame may give this document only a blur, with the frame as its active element: Canvas's editor is hooked)
  listen(root,'blur',()=>timer(L,()=>{frameFocused(L);const a=doc.activeElement;if(a?.tagName==='IFRAME')hookEditor(L,a);},0));
  // (the PDF view's reader opened a way the desk does not take (a course file from Home's hub, a file's own address, a
  //  file on another site): the desk keeps its record and steps aside, so the reader has the page as it has without the
  //  desk; when the reader closes, Split brings the same panes back)
  listen(root,'reserve-pdf-room',()=>{if(L.dead)return;if(L.s&&pdfAsideOpen())pdfRoom(L);else{L.pdfAsked=false;if(L.tray?.pdf)closeTray(L);syncSplit(L);}});
  const ready=()=>{if(L.dead)return;mountSplit(L);if(!opts?.wake)restore(L);};
  if(doc.readyState==='loading')listen(doc,'DOMContentLoaded',ready,{once:true});else ready();
  // (Canvas's layout attribute and the menu drawer change the desk box)
  if(root.MutationObserver){
    L.attrs=new root.MutationObserver(()=>{if(L.s){L.measured=false;schedulePaint(L);}else syncSplit(L);});
    L.attrs.observe(html(),{attributes:true,attributeFilter:['data-chn-layout']});
  }
 }
 function stop(){
  armed=false;
  if(!life)return;const L=life;
  endDrags(L);if(L.s)endDesk(L,{clear:false});L.back?.();L.away?.();
  life=null;L.dead=true;
  for(const [target,type,fn,options] of L.listeners)try{target.removeEventListener(type,fn,options);}catch{}
  L.listeners=[];for(const t of L.timers){clearTimeout(t);clearInterval(t);}L.timers.clear();
  for(const id of L.rafs.values())root.cancelAnimationFrame?.(id);L.rafs.clear();
  L.attrs?.disconnect();L.split?.remove();L.sheet?.remove();syncHomeSplit(L);
 }
 const timer=(L,fn,ms)=>{const t=setTimeout(()=>{L.timers.delete(t);if(!L.dead)fn();},ms);L.timers.add(t);return t;};
 const untimer=(L,t)=>{if(t){clearTimeout(t);L.timers.delete(t);}};
 // a drag puts its listeners on the window: each keeps its own end in L.drags, so the desk ending (or the feature's stop)
 // mid-drag ends it cleanly, with nothing laid, dropped or saved
 const endDrags=L=>{for(const end of [...L.drags])try{end();}catch{}L.drags.clear();};
 // one call per frame for each key
 function raf(L,key,fn){
  if(L.rafs.has(key))return;
  const id=root.requestAnimationFrame(()=>{L.rafs.delete(key);if(!L.dead)fn();});L.rafs.set(key,id);
 }
 // desk.css: the tab page's room (a document stylesheet, linked as pdf-host.js and modules-page.js link theirs)
 function linkSheet(L){
  try{
   if(doc.querySelector('link[data-chd-desk]'))return;
   const url=root.chrome?.runtime?.getURL?.('desk.css');if(!url)return;
   const link=doc.createElement('link');link.rel='stylesheet';link.href=url;link.dataset.chdDesk='';
   (doc.head||html()).append(link);L.sheet=link;
  }catch{}
 }

 // ---------------------------------------------------------------- the tab page
 const tabId=L=>L.s?M().tabIdOf(L.s,L.extra):null;
 const paneOf=(L,id)=>L.s?.panes.find(p=>p.id===id)||null;
 const homeHost=()=>doc.getElementById('reserve-companion-host');
 const tabIsHome=()=>root.location.pathname==='/'&&!!homeHost();
 // a Canvas document title is "Page: Course": the page's own name is the part before the course
 const pageTitle=raw=>{const t=String(raw||'').replace(/\s+/g,' ').trim();return (t.split(/\s*:\s+|\s+[|–—-]\s+/)[0]||t).slice(0,200);};
 // (Canvas Harness Home is "Home" everywhere in the build: Canvas's own title for that address is "Dashboard")
 const tabTitle=()=>tabIsHome()?'Home':pageTitle(doc.title)||'This page';
 const quizTaking=()=>/\/quizzes\/[^/]+\/(?:take|resume)(?:\/|$)|\/assessment_sessions(?:\/|$)/i.test(root.location.pathname);
 function pdfAsideOpen(){
  const c=root.ReservePdfHostController;if(!c)return false;
  try{return typeof c.active==='function'?!!c.active():c.active===true;}catch{return false;}
 }
 // the desk box: Canvas's lead (read without the desk's own rules), the top menu's foot, the window
 function measure(L){
  const h=html(),had=h.classList.contains('chd-desk');
  if(had)h.classList.add('chd-desk-measure');
  // (Canvas's menu as a drawer, canvas-nav.js: it waits off the left edge and pushes #wrapper aside only while it is
  //  out; the page's own lead is 0 then, whatever the drawer is doing when the desk measures)
  const drawer=h.classList.contains('chn-nav')&&h.dataset.chnLayout==='drawer';
  let lead=drawer?0:L.box?.l??0;
  if(!drawer)
    try{const w=doc.getElementById('wrapper');if(w){const m=parseFloat(root.getComputedStyle(w).marginLeft);if(Number.isFinite(m)&&m>=0&&m<=400)lead=Math.round(m);}}catch{}
  let top=0;
  try{if(h.dataset.chnLayout==='top'){const head=doc.getElementById('header');if(head)top=Math.max(0,Math.round(head.getBoundingClientRect().bottom));}}catch{}
  if(had)h.classList.remove('chd-desk-measure');
  const W=root.innerWidth||h.clientWidth||1280,H=root.innerHeight||h.clientHeight||800;
  L.box={l:Math.min(lead,Math.max(0,W-300)),t:Math.min(top,Math.max(0,H-200)),w:Math.max(0,W-lead),h:Math.max(0,H-top),W,H};
  L.measured=true;
  return L.box;
 }
 // a page whose Submit bar is fixed to the window: its tab pane takes the whole desk height (spec §1)
 function fixedSubmit(L){
  if(Date.now()-L.fixedAt<1500)return L.fixedSubmit;L.fixedAt=Date.now();
  let found=false;
  try{
   const sel=root.ReserveMultitaskPure?.SUBMIT_SELECTOR||SUBMIT_SELECTOR;
   const first=[...doc.querySelectorAll(sel)].find(el=>!L.host?.contains(el)&&el.getClientRects().length&&el.checkVisibility?.({visibilityProperty:true})!==false);
   for(let el=first;el&&el!==doc.body;el=el.parentElement)if(root.getComputedStyle(el).position==='fixed'){found=true;break;}
  }catch{}
  return L.fixedSubmit=found;
 }
 const deskOf=L=>({width:L.box.w,height:L.box.h,tabIsHome:tabIsHome(),tabFixedSubmit:fixedSubmit(L)});
 // the window fits the tab page and a Picker beside it, without folding
 function fitsTwo(L){
  const box=L.s&&L.box?L.box:measure(L);
  const s=Lay().open(Lay().create({limit:4,panes:[{kind:tabIsHome()?'home':'page',url:here()}]}),'p1','right',{kind:'picker'},{focus:false});
  const desk={width:box.w,height:box.h,tabIsHome:tabIsHome(),tabFixedSubmit:fixedSubmit(L)};
  if(M().fitDesk(s,{p1:{tab:true}},desk).fits)return true;
  const st=Lay().open(Lay().create({limit:4,panes:[{kind:tabIsHome()?'home':'page',url:here()}]}),'p1','bottom',{kind:'picker'},{focus:false});
  return !!M().fitDesk(st,{p1:{tab:true}},desk).fits;
 }
 function canEnter(L){
  if(L.dead||!on('desk')||!M()||!Lay()||!Bus())return false;
  if(!root.ReserveSite?.supported?.(root.location.href)||quizTaking()||pdfAsideOpen())return false;
  return fitsTwo(L);
 }

 // ---------------------------------------------------------------- entering (spec §3.2)
 async function enter(L,opts){
  const w=opts.with||{kind:'picker'};
  if(L.s)return openWith(L,w,{user:true});
  L.back?.();
  if(!canEnter(L))return false;
  // (after stepping aside for the PDF view's reader: Split brings the same panes back)
  if(L.yielded&&w.kind==='picker'){L.yielded=false;restore(L);if(L.s)return true;}
  L.yielded=false;
  if(L.framing!=='refused'&&framingCached())L.framing='refused';
  const s=Lay().create({limit:4,panes:[{kind:tabIsHome()?'home':'page',url:here(),title:tabTitle()}]});
  L.s=s;L.extra={[s.panes[0].id]:{tab:true}};L.clips=[];L.tabScroll0=root.scrollY||0;L.entering=true;
  // (the side first: its strap, its cover and the divider are drawn and slide in, and the page is fitted to its own side once that
  //  frame is out. Fitting Home is most of a second of styling on a full page, and nothing answered the press until it was over)
  L.staged=doc.visibilityState!=='hidden';
  build(L);
  const ok=await openWith(L,w,{user:true,entering:true});
  if(!ok||!L.s||L.s.panes.length<2){L.staged=false;if(L.s)endDesk(L,{clear:true});return false;}
  L.entering=false;
  paint(L,{enter:true});
  if(L.staged){const go=()=>{if(!L.staged)return;L.staged=false;if(L.s&&!L.dead){paint(L);barInSight(L);}};raf(L,'stage',()=>raf(L,'stage2',go));timer(L,go,250);}
  return true;
 }
 // a narrow side's bar scrolls with its page: a page a little way down, or one with an open assignment over it, would stand
 // with that bar cut in half or gone. It goes to its top for Split and back to its place after (endDesk).
 function barInSight(L){
  L.toTop=false;const y=root.scrollY||0,side=L.room?.rect;if(!y||!side||L.covered||!tabIsHome())return;
  let cut=false,open=false;
  try{const r=homeHost().shadowRoot;cut=r.querySelector('.rd-toolbar').getBoundingClientRect().top<side.y;open=side.width<=600&&!!r.querySelector('.rd[data-reader-open=true]');}catch{}
  if(cut&&(y<160||open)){L.toTop=true;root.scrollTo?.({top:0,behavior:'instant'});}
 }
 // Split's first pane (Multitask is "another browser tab" of Canvas Harness): a second Canvas Harness on Home,
 // at once. The Picker instead when panes that stepped aside for the PDF view's reader wait to come back (enter brings
 // them back for a Picker), when Canvas refuses framing (a still of Home would be the first thing seen), or when Home is
 // off; and when the second Canvas Harness could not be opened after all. Add page, with the desk up, is always the Picker.
 const splitWith=L=>L.yielded||L.framing==='refused'||framingCached()||F()?.enabled?.('dashboard')===false?{kind:'picker'}:{path:M().harnessUrl('work'),what:'harness'};
 async function splitEnter(L){
  if(L.s||!canEnter(L))return false;
  const w=splitWith(L);
  if(await enter(L,{with:w}))return true;
  return w.kind==='picker'||L.s||!canEnter(L)?false:enter(L,{with:{kind:'picker'}});
 }
 // open what an entry asks for: a kind (picker, tools, home), a path, or a PDF
 async function openWith(L,w,{user=false}={}){
  const tab=tabId(L);
  if(w.pdf)return openPdfInfo(L,w.pdf,{from:tab});
  // (a second Canvas Harness asked for by an entry, Split's: it takes the focus, as the Picker did)
  if(typeof w.path==='string'&&w.path)return routeReq(L,{path:w.path,what:w.what||'link',from:tab,title:w.title,focus:w.what==='harness'});
  const kind=['picker','tools','home'].includes(w.kind)?w.kind:'picker';
  if(kind==='picker'){const picker=L.s.panes.find(p=>p.kind==='picker');if(picker&&!L.entering){focusPane(L,picker.id,{keys:true});return true;}}
  // (with the desk up, Home is the strip's Home: focus, open, replace at the limit, or navigate when refused)
  if(kind==='home'&&!L.entering){homePress(L);return true;}
  const content=kind==='home'?{kind:'home',url:'/?reserve=open',title:'Home'}:{kind,url:'',title:kind==='tools'?'Tools':'Picker'};
  return !!openPane(L,content,{beside:L.s.focus??tab,focus:true,order:kind==='picker'&&!L.entering?M().addPageOrder(cellOf(L,L.s.focus)):undefined});
 }
 // Open beside's chips (multitask.js openColumn): Tools or Notes give a tools pane, Finder or Beside a Picker
 function besideOpen(L,tab){
  const kind=tab==='tools'||tab==='notes'?'tools':tab==='finder'||tab==='beside'?'picker':null;
  if(!kind)return false;
  if(L.s){const there=L.s.panes.find(p=>p.kind===kind);if(there){focusPane(L,there.id,{keys:true});return true;}void openWith(L,{kind},{user:true});return true;}
  if(!canEnter(L))return false;
  void enter(L,{with:{kind}});return true;
 }

 // ---------------------------------------------------------------- the host and its parts
 function build(L){
  if(L.host)return;
  const host=doc.createElement('div');host.id='chd-desk';
  host.style.cssText='position:fixed;inset:0;z-index:2147482000;contain:layout style;pointer-events:none;display:block';
  host.dataset.deskMotion=motionOn()?'on':'off';
  const shadow=host.attachShadow({mode:'open'});
  // (the strip is given its own 80 x 24 size: without one it is fitted into each tag, so a tag under 80 px wide drew it
  //  shorter than 24 and its 11 px slices met on the eyelet, a seam through the middle of every short "Home" tag)
  const strip=sized(Art()?.svg?.('title-strip')||'');
  const art=strip?'url("data:image/svg+xml,'+encodeURIComponent(strip)+'")':'none';
  shadow.innerHTML='<style>'+CSS+(Kinds()?.CSS||'')+'</style><div class="layer" style="--strip-art:'+E(art)+';--strip-bg:'+(strip?'none':'#EBDBBC')+'"></div>';
  L.host=host;L.shadow=shadow;L.layer=shadow.querySelector('.layer');
  html().append(host);
  shadow.addEventListener('click',event=>act(L,event));
  shadow.addEventListener('pointerdown',event=>press(L,event),true);
  shadow.addEventListener('pointerup',event=>release(L,event),true);
  shadow.addEventListener('keydown',event=>keyInDesk(L,event));
  shadow.addEventListener('dblclick',event=>{const d=event.composedPath().find(n=>isDivider(L,n));if(d)even(L,d.dataset.divider);});
  shadow.addEventListener('chd-desk-still',event=>stillAct(L,event));
  const B=Bus();
  L.bus=B.createHost({origin:ORIGIN(),transport:B.windowTransport(root)});
  // the worker's pane registration is asked for before the first frame of this life (at most 3 s; cheap after the first)
  if(!L.gateAsked){
   L.gateAsked=true;L.gateWait=true;const go=()=>{if(L.gateWait){L.gateWait=false;if(L.s)pump(L);}};
   try{Promise.resolve(root.chrome?.runtime?.sendMessage?.({type:'chd-pane-gate'})).then(go,go);}catch{go();}
   timer(L,go,3000);
  }
  wireBus(L);
  measure(L);
  L.parkTimer=setInterval(()=>{if(!L.dead&&L.s)parkHidden(L);},5000);L.timers.add(L.parkTimer);
  L.dialogTimer=setInterval(()=>{
   if(L.dead||!L.s)return;
   dialogCheck(L);homeCheck(L);tabLook(L);tabFace(L);paintLooks(L);
   if(L.tabBusy.size&&!tabTyping(L))schedulePaint(L);
  },400);L.timers.add(L.dialogTimer);
  if(root.MutationObserver&&doc.body){
    L.bodyWatch=new root.MutationObserver(()=>raf(L,'fixed',()=>{if(L.s)keepFixed(L);}));
    L.bodyWatch.observe(doc.body,{childList:true});
  }
 }
 function cellOf(L,id){
  const f=L.fit;if(!f)return null;
  return f.panes.find(p=>p.id===id)||null;
 }
 // a pane's own parts: its sheet (tag row and body) in the layer, made once and never moved
 function paneRec(L,id){
  let P=L.panes.get(id);if(P)return P;
  const sheet=doc.createElement('section');sheet.className='sheet';sheet.dataset.deskPane=id;
  const tag=doc.createElement('div');tag.className='tag';tag.setAttribute('role','toolbar');sheet.append(tag);
  let body=null;
  if(L.extra[id]?.tab)sheet.dataset.deskTab='1';
  else{body=doc.createElement('div');body.className='body';sheet.append(body);}
  L.layer.append(sheet);
  P={
    id,
    sheet,
    tag,
    body,
    frame:null,
    token:'',
    handle:null,
    bodyKind:'',
    bodyKey:'',
    state:'none',
    hello:false,
    ready:false,
    busy:false,
    busyDoc:null,
    kBusy:false,
    hiddenSince:NaN,
    shown:false,
   expect:'',sent:false,sentSize:'',waitTimer:0,helloTimer:0,gate:'',refused:false,capParked:false,cover:null,still:null,stillWhy:'',tagSig:'',rect:null,sentState:''};
  L.panes.set(id,P);
  return P;
 }
 function dropRec(L,id,{stays=false}={}){
  const P=L.panes.get(id);if(!P)return;
  destroyBody(L,P);if(!stays)P.sheet.remove();L.panes.delete(id);L.looks.delete(id);
 }

 // ---------------------------------------------------------------- painting
 function schedulePaint(L){raf(L,'paint',()=>{if(L.s)paint(L);});}
 function paint(L,{enter=false}={}){
  if(!L.s||!L.host)return;
  if(!L.measured||!L.box)measure(L);
  const desk=deskOf(L),M_=M();
  let fit=M_.fitDesk(L.s,L.extra,desk);
  // too small for even one pane: the focused one alone, as if Wide (spec D12)
  if(fit.under&&!L.s.wide)fit={...M_.fitDesk(Lay().maximise(L.s,L.s.focus),L.extra,desk),under:true};
  L.fit=fit;
  const box=L.box,shown=new Set(fit.panes.map(p=>p.id)),t=Date.now();
  paintLooks(L);
  for(const pane of L.s.panes){
   const P=paneRec(L,pane.id),cell=fit.panes.find(p=>p.id===pane.id),was=P.shown;
   P.shown=!!cell;
   if(cell){
    const x=box.l+cell.x,y=box.t+SIZE.strip+cell.y,h=L.extra[pane.id]?.tab?SIZE.tag:cell.h;
    const r=x+','+y+','+cell.w+','+h;
    if(P.rect!==r){
      P.rect=r;
      Object.assign(P.sheet.style,{left:x+'px',top:y+'px',width:cell.w+'px',height:h+'px'});
      if(P.bodyKind==='pdf')try{P.handle?.size?.(cell.w,cell.h-SIZE.tag);}catch{}
    }
    P.sheet.classList.remove('off');P.hiddenSince=NaN;
    if(!was&&P.state==='parked'&&!P.capParked&&loadable(L,pane))P.state='queued';
   }else{
    P.sheet.classList.add('off');if(!Number.isFinite(P.hiddenSince))P.hiddenSince=t;
   }
   P.sheet.dataset.deskKind=pane.kind;
   P.sheet.dataset.deskFocused=pane.id===L.s.focus?'1':'0';
   P.sheet.dataset.deskBusy=isBusy(L,pane.id)?'1':'0';
   if(L.extra[pane.id]?.live)P.sheet.dataset.deskLive='1';else delete P.sheet.dataset.deskLive;
   if(P.state==='parked')P.sheet.dataset.deskParked='1';else delete P.sheet.dataset.deskParked;
   if(P.gate)P.sheet.dataset.deskGate=P.gate;else delete P.sheet.dataset.deskGate;
   paintTag(L,pane,P,cell);
  }
  paintDividers(L);
  paintClips(L);
  if(L.staged){syncBodies(L);syncSplit(L);if(enter)entering(L);return;}
  applyRoom(L);
  paintRail(L);
  const host=L.host;host.dataset.deskCount=String(L.s.panes.length);host.dataset.deskWide=fit.wide?'1':'0';host.dataset.deskFraming=L.framing;
  host.dataset.deskMotion=motionOn()?'on':'off';
  // the PDF reader shows its "Fill the window" state
  for(const p of L.s.panes){
    const P=L.panes.get(p.id);
    if(P?.bodyKind!=='pdf'||!P.handle?.setWide)continue;
    const w=!!fit.wide&&p.id===L.s.focus;
    if(P.sentWide!==w){P.sentWide=w;try{P.handle.setWide(w);}catch{}}
  }
  syncBodies(L);
  sendStates(L);
  syncSplit(L);
  if(enter)entering(L);
  const change=JSON.stringify({active:true,panes:L.s.panes.length,focus:L.s.focus,wide:!!fit.wide});
  if(change!==L.lastChange){L.lastChange=change;tell('chd-desk-change',{active:true,panes:L.s.panes.length,focus:L.s.focus,wide:!!fit.wide});}
  scheduleSave(L);
 }
 const tell=(type,detail)=>{try{root.dispatchEvent(new CustomEvent(type,{detail}));}catch{}};
 // the entrance: the new side slides in from the desk's right edge with its divider and the tab's strap comes down (none when
 // motion is off); a side that does not stand at the right lifts in
 function entering(L){
  if(!motionOn())return;
  const cells=L.fit?.panes||[],tab=cells.find(c=>L.extra[c.id]?.tab),news=cells.filter(c=>!L.extra[c.id]?.tab);
  if(tab&&news.length&&news.every(c=>c.x>tab.x)){
   const from=Math.min(...news.map(c=>c.x)),far=L.box.w-from+16,o={duration:220,easing:'cubic-bezier(.2,.75,.25,1)'},slide=[{transform:'translateX('+far+'px)'},{transform:'none'}];
   for(const el of [...news.map(c=>L.panes.get(c.id)?.sheet),...(L.layer?.querySelectorAll?.('.divider')||[])])try{el?.animate(slide,o);}catch{}
   try{L.panes.get(tab.id)?.sheet.animate([{transform:'translateY(-100%)'},{transform:'none'}],o);}catch{}
   return;
  }
  const lift=[{opacity:0,transform:'translateY(-3px)'},{opacity:1,transform:'none'}],o={duration:140,easing:'cubic-bezier(.2,.65,.3,1)'};
  for(const p of L.s.panes)if(!L.extra[p.id]?.tab)try{L.panes.get(p.id)?.sheet.animate(lift,o);}catch{}
 }
 // ---------------------------------------------------------------- the look of each side
 // Each side's strap wears the paper and ink at that side's own top: a framed side says its own (chd-pane-look), the
 // tab's own side is read here (multitask-bus.js lookOf, the same reading), every 2 s with the dialog check and at each
 // paint, written only when it changes. The dividers and the frame of the desk take the tab side's.
 function tabLook(L){
  const t=Date.now();if(L.tabLookAt&&t-L.tabLookAt<1500)return L.looks.get(tabId(L))||null;L.tabLookAt=t;
  const look=Bus()?.lookOf?.(root)||null;if(look)L.looks.set(tabId(L),look);return look;
 }
 // what each side shows, for the way to the other face in its strap (multitask-bus.js faceOf): a framed side says it
 // (chd-pane-face), the tab's own is read here with its look. The page's floating buttons step aside for as long as Split
 // is up (data-chd-side: refresh.css, content.js); Home may be put in again meanwhile, so the mark is looked at each time.
 const SIDE_HOSTS=['reserve-companion-host','reserve-companion-dock'];
 function markSides(){for(const id of SIDE_HOSTS){const n=doc.getElementById(id);if(n&&!n.hasAttribute('data-chd-side'))n.setAttribute('data-chd-side','');}}
 function tabFace(L){
  if(L.staged)return;
  markSides();
  const now=Bus()?.faceOf?.(root);if(now)setFace(L,tabId(L),now);
 }
 function setFace(L,id,now){
  const was=L.faces.get(id);if(was&&was.face===now.face&&was.tools===now.tools)return;
  L.faces.set(id,{face:now.face,tools:!!now.tools});schedulePaint(L);
 }
 function pressFace(L,id,what){
  if(!L.extra[id]?.tab){try{L.bus.send(id,'chd-shell-press',{what});}catch{}return;}
  Bus()?.pressFace?.(root,what);
  for(const ms of [60,300,900])timer(L,()=>{if(L.s)tabFace(L);},ms);
 }
 // (a dark paper, whichever theme it comes from: a painting's night is one in the light theme too)
 const night=hex=>{const n=parseInt(String(hex||'').slice(1),16);return Number.isFinite(n)&&((n>>16&255)*3+(n>>8&255)*6+(n&255))/10<110;};
 function paintLooks(L){
  // (square for the whole desk as soon as one side's Home is drawn square: one shape, whichever side has the scene)
  const look=tabLook(L)||{paper:'#FAF9F5',ink:'#2B2A27',dark:false},mark=look.mark||[...L.looks.values()].find(l=>l.mark)?.mark||'',key=look.paper+look.ink+mark;
  if(L.deskLook!==key){
   L.deskLook=key;L.layer.style.setProperty('--desk-paper',look.paper);L.layer.style.setProperty('--desk-ink',look.ink);
   if(mark)L.layer.style.setProperty('--desk-mark',mark);else L.layer.style.removeProperty('--desk-mark');L.layer.toggleAttribute('data-square',!!mark);
  }
  for(const pane of L.s.panes){
   // (a side that has not said its own yet, or is still under its cover, wears the tab's: every side wears the one look)
   const P=L.panes.get(pane.id)||paneRec(L,pane.id);
   // (what it said under its cover was Canvas's bare page, before Home was in: read again as the cover goes, or the strap
   // turned white until the side said its next)
   if(P.cover)P.lookOld=true;
   else if(P.lookOld){P.lookOld=false;const now=Bus()?.lookOf?.(P.frame?.contentWindow);if(now)L.looks.set(pane.id,now);}
   // (a side with no page in it, drawn by the desk: the tab's look, never the one of the page that was there before)
   const l=!P.cover&&wantOf(L,pane,P)==='frame'&&L.looks.get(pane.id)||look;
   const k=l.paper+l.ink;if(P.lookKey===k)continue;P.lookKey=k;
   P.sheet.style.setProperty('--side-paper',l.paper);P.sheet.style.setProperty('--side-ink',l.ink);
   P.sheet.toggleAttribute('data-night',night(l.paper));
  }
 }
 // ---------------------------------------------------------------- tags (spec §3.4)
 function measureWidths(L){
  if(L.widths)return L.widths;
  const probe=doc.createElement('div');probe.className='tag';probe.style.cssText='position:absolute;left:-9999px;top:0;visibility:hidden';
  const ids=['back','pin','wide','all-panes','close','more','add-page','canvas','home','tools'];
  probe.innerHTML=ids.map(id=>'<button type="button" class="ctl" data-w="'+id+'">'+draw(id)+'<span>'+E(nameOf(id))+'</span></button>').join('')+'<span class="mark" data-w="typing"></span><span class="mark" data-w="clip"></span>';
  L.layer.append(probe);
  const w={};for(const el of probe.querySelectorAll('[data-w]'))w[el.dataset.w]=Math.ceil(el.getBoundingClientRect().width)+1;
  probe.remove();
  // (fonts that arrive later change these widths: one more measure when they are in. The wait is armed once: the
  //  promise stays resolved, so armed by every measure it cleared the widths again at once, and every tag was written
  //  again on every frame for as long as the desk stood)
  if(w.close>0){
    L.widths=w;
    if(!L.fontsAsked){
      L.fontsAsked=true;
      try{doc.fonts?.ready?.then(()=>{if(!L.dead){L.widths=null;for(const P of L.panes.values())P.tagSig='';schedulePaint(L);}});}catch{}
    }
  }
  return w;
 }
 let ruler=null;
 function textWidth(text,bold){
  try{ruler=ruler||doc.createElement('canvas').getContext('2d');ruler.font=(bold?'700':'500')+' 13px '+READ;return Math.ceil(ruler.measureText(text).width)+32;}catch{return 8*text.length+32;}
 }
 function paintTag(L,pane,P,cell){
  if(!cell){return;}
  const id=pane.id,ex=L.extra[id]||{},isTab=ex.tab===true,focused=id===L.s.focus,fit=L.fit;
  // (the strap is the page's name tag, Back, Keep, Wide and Close; Keep is what Send to side and Pin were)
  const follow=null,last=lastSide(L)===id;
  const clipLead=L.clips.find(c=>c.follower===id);
  const clipHere=clipLead&&!M().clipDivider(fit,clipLead);
  const tabs=(cell.tabs||[]).filter(t=>t!==id).map(t=>paneOf(L,t)).filter(Boolean);
  const backN=(ex.back||[]).length,back=backN>0||ex.ruleT===true;
  const wide=!!fit.wide,busy=isBusy(L,id);
  const W=measureWidths(L);
  // (Add a side only where one more side would show: a control that cannot work is not drawn)
  const add=last&&!wide&&sideFits(L);
  // (the way to this side's other face: Canvas's own page from Home, Home from a Canvas page; Tools on a Canvas page)
  const shows=pane.kind==='home'||pane.kind==='page'||isTab?L.faces.get(id)||null:null,face=shows?.face==='home'?'canvas':shows?.face==='canvas'?'home':null,tools=!!shows?.tools;
  // (measured bold, so focus never changes the tag's fit: a press that focuses a pane keeps the button it pressed)
  const widths={title:textWidth(titleOf(L,pane),true)};
  if(busy)widths.typing=W.typing||24;if(clipHere)widths.clip=W.clip||24;if(back)widths.back=W.back||60;if(follow!=null)widths.follow=W.follow||100;
  widths.pin=W.pin||56;widths.wide=wide?(W['all-panes']||80):(W.wide||56);if(!isTab)widths.close=W.close||60;if(add)widths.add=W['add-page']||96;widths.more=W.more||56;
  const tabsW=tabs.reduce((a,t)=>a+Math.min(160,textWidth(titleOf(L,t),false)-12)+4,0);
  if(face)widths.face=W[face]||72;if(tools)widths.tools=W.tools||66;
  // (the drawing alone: 20 px and its 3 px sides; the gap between two controls is in it)
  const small={};for(const k of ['back','face','tools','pin','wide','close','add','more'])if(widths[k])small[k]=27;
  const fitted=M().tagFit(widths,cell.w-12-tabsW,small),bare=!!fitted.bare,bareAdd=bare||!!fitted.bareAdd;
  const inMore=new Set(fitted.more);
  const sig=JSON.stringify([
    titleOf(L,pane),
    busy,
    clipHere&&clipLead.lead,
    tabs.map(t=>[t.id,titleOf(L,t)]),
    back,
    follow,
    !!ex.pin,
    wide,
    isTab,
    fitted.inline,
    fitted.title,
    !!fit.under,
    add,
    face,
    tools,
    bare,
    bareAdd
  ]);
  if(P.tagSig===sig)return;P.tagSig=sig;
  const ctl=(act,label,{art=null,pressed=null,off=false,bare:alone=bare}={})=>
    '<button type="button" class="ctl'+
      (alone?' icon':'')+
      '" data-act="'+
      act+
      '" data-pane="'+
      E(id)+
      '"'+
      (alone?' aria-label="'+E(label)+'"':'')+
      (pressed!=null?' aria-pressed="'+pressed+'"':'')+
      (off?' aria-disabled="true"':'')+
      '>'+
      (art??draw(act,!!pressed))+
      (alone?'':'<span>'+E(label)+'</span>')+
      '</button>';
  let out='';
  if(busy)out+='<span class="mark" role="img" aria-label="Typing">'+draw('typing')+'</span>';
  if(clipHere)out+='<button type="button" class="clip" data-act="unclip" data-lead="'+E(clipLead.lead)+'" data-follower="'+E(id)+'" aria-label="Unlink" style="position:relative">'+draw('clip')+'</button>';
  out+='<button type="button" class="title" data-act="title" data-pane="'+E(id)+'" style="--title-w:'+fitted.title+'px"><span>'+E(titleOf(L,pane))+'</span></button>';
  for(const t of tabs)out+='<button type="button" class="ftab" data-act="show" data-pane="'+E(t.id)+'"><span>'+E(titleOf(L,t))+'</span></button>';
  out+='<span class="gap"></span>';
  if(back&&!inMore.has('back'))out+=ctl('back',nameOf('back'));
  if(face&&!inMore.has('face'))out+=ctl('face',nameOf(face),{art:draw(face)});
  if(tools&&!inMore.has('tools'))out+=ctl('tools',nameOf('tools'));
  if(!inMore.has('pin'))out+=ctl('pin',nameOf('pin'),{pressed:!!ex.pin});
  if(!inMore.has('wide'))out+=wide?ctl('all-panes',nameOf('all-panes'),{off:!!fit.under}):ctl('wide',nameOf('wide'));
  if(!isTab)out+=ctl('close',nameOf('close'));
  if(add&&!inMore.has('add'))out+=ctl('add-side',nameOf('add-page'),{art:draw('add-page'),bare:bareAdd});
  if(fitted.more.length)out+=ctl('more',nameOf('more'));
  P.tag.setAttribute('aria-label',titleOf(L,pane));
  P.tag.dataset.more=fitted.more.map(k=>k==='face'?'face:'+face:k).join(' ');
  // (the same markup is not written again: a control written again loses its focus, and a press on it its click)
  if(P.tagDrawn===out)return;
  P.tagDrawn=out;P.tag.innerHTML=out;
  // a roving toolbar: one stop, arrows move along it
  const items=[...P.tag.querySelectorAll('button:not([aria-disabled=true])')];
  items.forEach((b,i)=>{b.tabIndex=i===0?0:-1;});
 }
 // the last strap (the top row's right end) also carries Add a side, for a side that shows a real Canvas page and so has
 // no Canvas Harness bar with Split on it
 function lastSide(L){
  let best=null;for(const c of L.fit?.panes||[])if(!best||c.y<best.y||c.y===best.y&&c.x+c.w>best.x+best.w)best=c;
  return best?.id??null;
 }
 // (a second Canvas Harness is named for the tab it shows, which its address follows: never the page's own "Dashboard")
 const secondHome=(L,pane)=>!!pane&&pane.kind==='home'&&!L.extra[pane.id]?.tab&&M().isHomePath(pane.url);
 const titleOf=(L,pane)=>{
  if(!pane)return '';
  // (Home's address with Canvas's own page showing is named for what shows)
  if(L.faces?.get(pane.id)?.face==='canvas'&&(secondHome(L,pane)||L.extra[pane.id]?.tab&&tabIsHome()))return 'Canvas';
  if(secondHome(L,pane))return M().homeName(pane.url);
  if(pane.title)return pane.title;
  if(L.extra[pane.id]?.tab)return tabTitle();
  return {home:'Home',tools:'Tools',picker:'Picker',pdf:'PDF',reading:'Assignment'}[pane.kind]||'Page';
 };

 // ---------------------------------------------------------------- dividers and clips
 function paintDividers(L){
  const fit=L.fit,box=L.box,keep=new Set();
  for(const d of fit.dividers){
   keep.add(d.id);
   let el=L.layer.querySelector('.divider[data-divider="'+cssId(d.id)+'"]');
   const axis=d.axis==='x'?'x':'y';
   if(!el||el.dataset.axis!==axis){
    el?.remove();el=doc.createElement('div');el.className='divider';el.dataset.divider=d.id;el.dataset.axis=axis;el.tabIndex=0;
    el.setAttribute('role','separator');el.setAttribute('aria-label','Divider');el.setAttribute('aria-orientation',axis==='x'?'vertical':'horizontal');
    el.innerHTML='<span class="strap" aria-hidden="true">'+(axis==='x'?STRAP_V:STRAP_H)+'</span><span class="grip" aria-hidden="true">'+BRASS+'</span>';
    L.layer.prepend(el);
   }
   if(L.sizing?.id===d.id)continue;
   Object.assign(el.style,{left:(box.l+d.x)+'px',top:(box.t+SIZE.strip+d.y)+'px',width:d.w+'px',height:d.h+'px',transform:''});
  }
  for(const el of L.layer.querySelectorAll('.divider'))if(!keep.has(el.dataset.divider))el.remove();
 }
 function paintClips(L){
  for(const el of L.layer.querySelectorAll(':scope>.clip'))el.remove();
  const fit=L.fit,box=L.box;
  for(const c of L.clips){
   const d=M().clipDivider(fit,c);if(!d)continue;
   const div=fit.dividers.find(x=>x.id===d);if(!div)continue;
   const b=doc.createElement('button');b.type='button';b.className='clip';b.dataset.act='unclip';b.dataset.lead=c.lead;b.dataset.follower=c.follower;b.setAttribute('aria-label','Unlink');
   b.innerHTML=draw('clip');
   const x=div.axis==='x'?div.x+div.w/2-12:div.x+div.w/3-12,y=div.axis==='x'?div.y+div.h/3-12:div.y+div.h/2-12;
   Object.assign(b.style,{left:(box.l+x)+'px',top:(box.t+SIZE.strip+y)+'px',zIndex:3});
   L.layer.append(b);
  }
 }

 // ---------------------------------------------------------------- the tab page's room (spec §3.1)
 // Canvas's menu as a drawer eases the page's left margin (canvas-nav.css), for the drawer's own coming and going. The desk
 // puts the page at once: with the left margin eased and the right one not, a page that changed halves was as wide as the
 // window at first and was laid out again on every frame of the ease.
 function putAtOnce(){
  const page=doc.getElementById('wrapper');if(!page||!root.requestAnimationFrame)return;
  page.style.transition='none';
  root.requestAnimationFrame(()=>root.requestAnimationFrame(()=>{page.style.removeProperty('transition');}));
 }
 const leftOf=h=>parseFloat(h.style.getPropertyValue('--desk-l'))||0;
 function applyRoom(L){
  const h=html(),tab=tabId(L),fit=L.fit;
  let cell=fit.panes.find(p=>p.id===tab),covered=false;
  if(!cell){covered=true;const hid=fit.hidden.find(x=>x.id===tab);cell=(hid&&fit.panes.find(p=>p.id===hid.behind))||L.lastTabCell||fit.panes[0];}
  else L.lastTabCell=cell;
  if(!cell)return;
  const r=M().room(cell,{l:L.box.l,t:L.box.t},{w:L.box.W,h:L.box.H});
  L.room=r;
  // (read before anything is written, and every mark of the side written together: each write after a read styled the whole page anew)
  keepFixed(L);markSides();
  const set=(k,v)=>{if(h.style.getPropertyValue(k)!==v)h.style.setProperty(k,v);};
  if(leftOf(h)!==r.l)putAtOnce();
  set('--desk-l',r.l+'px');set('--desk-r',r.r+'px');set('--desk-t',r.t+'px');set('--desk-b',r.b+'px');
  // narrow cells: Canvas's course menu folds below 900 px, the page zooms below 640 px (never under 80 %). Home has a narrow
  // layout of its own and is never zoomed: desk.css sees to that, by Home's own mark on the page. (2026-12-23: the zoom was
  // left out here while the tab is Home, but after a reload Split is back before Home is: the zoom of that moment stayed, and
  // Home stood in its half at 80 %, with an empty strip below it.)
  if(!tabIsHome()&&r.rect.width<900&&doc.body?.classList.contains('course-menu-expanded')){doc.body.classList.remove('course-menu-expanded');L.menuFolded=true;}
  const z=M().tabZoom(r.rect.width);
  if(z<1){set('--desk-zoom',String(z));h.classList.add('chd-desk-zoom');}else{h.classList.remove('chd-desk-zoom');h.style.removeProperty('--desk-zoom');}
  // a cell too narrow to give the Tools dock (Quick open) its room beside the page: the dock lies over the page instead
  // (native-tools.js reserves room only without this class), so the page keeps its layout
  h.classList.toggle('chd-desk-tight',!M().dockFits(r.rect.width));
  if(!h.classList.contains('chd-desk')){
   // (at once, not eased: every frame of an ease laid the whole page out again, with its bars half fitted in between)
   h.classList.add('chd-desk');
  }
  // what cannot be seen takes no keyboard focus (Canvas's page, and Home's host when the tab is Home)
  if(covered!==L.covered||covered&&!L.inerted.length){
   for(const el of L.inerted)el.inert=false;L.inerted=[];
   if(covered)for(const el of [doc.getElementById('application'),tabIsHome()?homeHost():null])if(el&&!el.inert){el.inert=true;L.inerted.push(el);}
  }
  L.covered=covered;h.classList.toggle('chd-desk-covered',covered);
  const key=JSON.stringify(r.rect);
  if(key!==L.lastRoom){L.lastRoom=key;tell('chd-desk-room',{...r.rect});}
 }
 // Canvas Harness's own fixed layers stay inside the tab cell (spec §3.1): each keeps the window corner it sits nearest to, moved
 // to the cell's corner by desk.css (`translate`, so the layer's own transform is untouched); a layer as wide as the
 // window takes the cell's width. (A computed left/right of a fixed layer is always a length, so the corner is read
 // from where it is drawn, once, before the desk moves it.)
 const OURS=/^(?:reserve-|rd-|pet-)/;
 function keepFixed(L){
  if(!doc.body)return;
  const W=L.box.W,H=L.box.H,found=[];
  for(const el of [...doc.body.children,...html().children]){
   if(el===L.host||L.fixed.has(el)||el.tagName==='SCRIPT'||el.tagName==='STYLE'||el.tagName==='LINK')continue;
   const id=el.id||'',cls=typeof el.className==='string'?el.className:'';
   if(!(OURS.test(id)||cls.split(/\s+/).some(c=>OURS.test(c))||el.tagName.startsWith('RESERVE-')))continue;
   let cs;try{cs=root.getComputedStyle(el);}catch{continue;}
   if(cs.position!=='fixed')continue;
   const r=el.getBoundingClientRect();if(!(r.width>0&&r.height>0))continue;
   const x=r.width>=W*.8?'w':r.left+r.width/2<W/2?'l':'r',y=r.top+r.height/2<H/2?'t':'b';
   found.push([el,x+' '+y]);
  }
  for(const [el,at] of found){el.dataset.deskX=at;el.classList.add('chd-desk-in-cell');L.fixed.set(el,at);}
 }
 function releaseFixed(L){
  for(const [el] of L.fixed){el.classList.remove('chd-desk-in-cell');delete el.dataset.deskX;}
  L.fixed.clear();
 }
 // D11: a Canvas dialog open in the tab page hides the desk until it closes (Canvas's dialogs sit over the page)
 const DIALOGS='.ui-dialog,[role="dialog"][aria-modal="true"],[role="alertdialog"]';
 // after a reload the desk is restored before Canvas Harness Home is put in the page, so the tab pane was read as a plain page
 // ("Dashboard"): once Home is there the pane is Home's, and the desk is fitted again for it
 function homeCheck(L){
  if(!L.s||!tabIsHome())return;
  const id=tabId(L),tp=paneOf(L,id);
  if(!tp||tp.kind==='home'&&tp.title==='Home')return;
  L.s=Lay().replace(L.s,id,{...tp,kind:'home',title:'Home'});L.measured=false;schedulePaint(L);scheduleSave(L);
 }
 function dialogCheck(L){
  if(!L.s||!L.host||!doc.body)return;
  let open=false;
  try{
    for(const el of doc.body.querySelectorAll(DIALOGS)){
      if(OURS.test(el.id||'')||el.closest('[id^="reserve-"]'))continue;
      if(el.getClientRects().length&&el.checkVisibility?.({visibilityProperty:true,opacityProperty:true})!==false){open=true;break;}
    }
  }catch{}
  if(open===!!L.dialog)return;
  L.dialog=open;html().classList.toggle('chd-desk-dialog',open);L.host.style.visibility=open?'hidden':'';
  if(open)closeTray(L,{restore:false});
 }
 // the pencil scroll rail at the tab cell's right edge, mapped to the document's scroll
 function paintRail(L){
  if(!L.s||!L.layer)return;
  let rail=L.layer.querySelector('.rail');
  const cell=L.room?.rect,max=Math.max(0,(doc.scrollingElement||html()).scrollHeight-L.box.H);
  if(!cell||L.covered||max<=0||cell.height<60){if(rail)rail.hidden=true;return;}
  if(!rail){
    rail=doc.createElement('div');
    rail.className='rail';
    rail.setAttribute('aria-hidden','true');
    rail.innerHTML='<i></i><b></b>';
    L.layer.append(rail);
    rail.addEventListener('pointerdown',event=>railDrag(L,event));
  }
  rail.hidden=false;
  const top=cell.y+4,hgt=cell.height-8,thumb=Math.max(24,Math.round(hgt*cell.height/(cell.height+max)));
  Object.assign(rail.style,{left:(cell.x+cell.width-12)+'px',top:top+'px',height:hgt+'px'});
  // (Home's drawn rail: the track drawn again only when the rail's length or the page's ink changes, the thumb only when
  //  its own length or the ink does; a scroll moves the thumb and draws nothing)
  const ink=railInk(),b=rail.querySelector('b');
  if(rail.drawnH!==hgt||rail.drawnInk!==ink){rail.drawnH=hgt;rail.drawnInk=ink;rail.firstChild.innerHTML=edgeSVG(hgt,ink);}
  if(b.drawnH!==thumb||b.drawnInk!==ink){
    b.drawnH=thumb;
    b.drawnInk=ink;
    b.style.height=thumb+'px';
    b.innerHTML='<svg viewBox="0 0 14 '+thumb+'" width="14" height="'+thumb+'" aria-hidden="true" focusable="false">'+thumbSVG(thumb,ink)+'</svg>';
  }
  b.style.top=Math.round((root.scrollY||0)/max*(hgt-thumb))+'px';
  L.railGeom={top,hgt,thumb,max};
 }
 // the rail lies over the tab's own page: Home's ink for Home's theme, as Home picks it for its own rail; a Canvas page's
 // dark look (dark-pages.js) takes the dark ink too
 function railInk(){
  try{
    const rd=tabIsHome()?homeHost()?.shadowRoot?.querySelector('.rd'):null;
    return (rd?rd.dataset.theme==='dark':html().classList.contains('ch-dark-pages'))?RAIL_INK.dark:RAIL_INK.light;
  }catch{return RAIL_INK.light;}
 }
 function railDrag(L,event){
  event.preventDefault();const g=L.railGeom;if(!g)return;
  const b=event.target.closest?.('b'),grab=b?event.clientY-b.getBoundingClientRect().top:g.thumb/2;
  const rail=event.currentTarget;try{rail?.setPointerCapture(event.pointerId);}catch{}
  L.layer.classList.add('pressing');
  const move=e=>{const y=e.clientY-g.top-grab;root.scrollTo({top:Math.max(0,Math.min(1,y/Math.max(1,g.hgt-g.thumb)))*g.max,behavior:'instant'});};
  move(event);
  const up=()=>{L.drags.delete(up);root.removeEventListener('pointermove',move,true);root.removeEventListener('pointerup',up,true);root.removeEventListener('pointercancel',up,true);
   try{rail?.releasePointerCapture(event.pointerId);}catch{}L.layer?.classList.remove('pressing');};
  L.drags.add(up);root.addEventListener('pointermove',move,true);root.addEventListener('pointerup',up,true);root.addEventListener('pointercancel',up,true);
 }

 // ---------------------------------------------------------------- bodies: frames, K's kinds, stills (spec §3.6, §3.8)
 const framed=pane=>(pane.kind==='page'||pane.kind==='home')&&!M().stillOf(pane);
 const loadable=(L,pane)=>!L.extra[pane.id]?.tab&&(framed(pane)&&L.framing!=='refused'||pane.kind==='pdf');
 function wantOf(L,pane,P){
  if(L.extra[pane.id]?.tab)return 'none';
  if(pane.kind==='page'||pane.kind==='home'){
   const why=M().stillOf(pane);if(why)return 'still:'+why;
   if(L.framing==='refused'||P.refused)return 'still:refused';
   return 'frame';
  }
  if(pane.kind==='pdf')return 'pdf';
  return 'k:'+pane.kind;
 }
 function syncBodies(L){
  for(const pane of L.s.panes){
   const P=L.panes.get(pane.id);if(!P||!P.body)continue;
   const want=wantOf(L,pane,P);
   if(want==='frame'||want==='pdf'){
    if(P.bodyKind!==want){destroyBody(L,P);P.bodyKind=want;P.state=P.shown?'queued':'parked';P.capParked=false;}
    if(P.state==='parked'&&P.shown)showStill(L,P,pane,'parked');
    else if(P.state!=='parked'&&P.stillWhy==='parked')hideStill(P);
    if((P.state==='queued'||P.state==='loading')&&!P.cover)showCover(L,P,pane);
   }else{
    const key=want+'|'+(want.startsWith('k:')?pane.url:pane.url+'|'+want);
    if(P.bodyKey!==key){destroyBody(L,P);P.bodyKind=want;P.bodyKey=key;mountOther(L,P,pane,want);}
   }
  }
  pump(L);
 }
 function ctxFor(L,id){
  const pane=paneOf(L,id)||{id,kind:'',url:'',title:''},cell=cellOf(L,id);
  return {pane:{id,kind:pane.kind,url:pane.url,title:pane.title},refused:L.framing==='refused',view:{width:cell?.w||0,height:Math.max(0,(cell?.h||0)-SIZE.tag)},
   desk:{open:(path,o)=>routeReq(L,{path,what:o?.what||'link',from:id}),replace:content=>replaceWith(L,id,content),close:()=>closePane(L,id),
    setTitle:text=>setTitle(L,id,text),setBusy:on=>setBusy(L,id,!!on,'k'),openLive:()=>openLive(L,id),openTab:path=>openTab(path),focus:()=>focusPane(L,id),
    // (the latest read of the address decides: a refusal or a failed read drops a grant, a read that allows it lifts both)
    canLive:()=>canLive(L,id),liveOff:()=>{
      const pane=paneOf(L,id);
      if(pane){const ex=L.extra[id]=L.extra[id]||{};ex.noLive=pane.url;delete ex.liveOk;delete ex.autoLive;}
    },
    liveOn:()=>{
      const pane=paneOf(L,id);
      if(pane){const ex=L.extra[id]=L.extra[id]||{};ex.liveOk=pane.url;delete ex.noLive;if(ex.autoLive===pane.url){delete ex.autoLive;autoLive(L,id,pane.url);}}
    }}};
 }
 function mountOther(L,P,pane,want){
  const el=doc.createElement('div');el.className='kind';el.style.cssText='position:absolute;inset:0;overflow:auto';P.body.append(el);P.kindEl=el;
  try{
   if(want==='k:picker')P.handle=Picker()?.render?.(el,ctxFor(L,pane.id))||null;
   else if(want.startsWith('k:'))P.handle=Kinds()?.render?.(want.slice(2),el,ctxFor(L,pane.id))||null;
   else if(want.startsWith('still:'))showStill(L,P,pane,want.slice(6));
  }catch{P.handle=null;}
  P.state='loaded';
 }
 function destroyBody(L,P){
  untimer(L,P.waitTimer);P.waitTimer=0;
  untimer(L,P.handTimer);P.handTimer=0;P.handing=false;P.handDoc=null;
  if(P.frame){try{L.bus?.remove(P.id);}catch{}L.tokens.delete(P.token);P.frame.remove();P.frame=null;P.token='';}
  try{P.handle?.destroy?.();}catch{}P.handle=null;
  P.kindEl?.remove();P.kindEl=null;hideStill(P);hideCover(P);
  P.bodyKind='';P.bodyKey='';P.hello=false;P.ready=false;P.state='none';P.busy=false;P.busyDoc=null;P.kBusy=false;
  // (a body made again is told again whether it fills the desk)
  delete P.sentWide;
  if(L.loading===P.id)L.loading=null;
 }
 // (the shell's holders are sh-cover and sh-still; what K draws goes inside them)
 function showCover(L,P,pane){
  if(P.cover)return;
  const el=doc.createElement('div');el.className='sh-cover';el.setAttribute('aria-hidden','true');P.body.append(el);P.cover=el;
  try{P.coverHandle=Kinds()?.render?.('cover',el,ctxFor(L,pane.id))||null;}catch{}
  if(!el.childElementCount)el.innerHTML='<div class="sh-art">'+draw('cover')+'</div>';
 }
 function hideCover(P){try{P.coverHandle?.destroy?.();}catch{}P.coverHandle=null;P.cover?.remove();P.cover=null;P.coverFrom=0;P.coverHome=0;}
 // A side that opens Home keeps its cover until Home is in it and, under a scene, until the scene's band is laid: it showed
 // Canvas's bare page, then the start's own cover, then the painting's day, one after the other. Canvas's own page is shown
 // as soon as it is there; a side that takes long is shown as it is (the start's cover in it has the way to Canvas).
 const HOME_URL=/^\/(?:dashboard\/?)?(?:[?#]|$)/,COVER={none:2000,start:5000,scene:2500,every:80};
 function homeNow(frame){
  try{
   const d=frame.contentDocument,host=d.getElementById('reserve-companion-host'),rd=host&&!host.hidden?host.shadowRoot?.querySelector('.rd'):null;
   if(rd&&rd.getClientRects().length){
    if(!rd.hasAttribute('data-theme-kit'))return rd.getAttribute('data-scene-theme')?'scene':'in';
    if(!rd.hasAttribute('data-theme-kit-ready'))return 'scene';
    const sky=[...rd.children].find(n=>n.classList?.contains('tk-sky')),band=sky?.querySelector('.tk-band');
    return !band||band.hasAttribute('data-ready')||sky.querySelector('.tk-poster:not([hidden])')?'in':'scene';
   }
   return d.getElementById('reserve-startup-shell')?'start':'none';
  }catch{return 'in';}
 }
 function uncover(L,P){
  if(!P.cover||P.coverFrom)return;
  const pane=paneOf(L,P.id),url=String(pane?.url||'');
  if(!P.frame||!HOME_URL.test(url)||/[?&]reserve=native\b/.test(url)){hideCover(P);return;}
  const el=P.cover,frame=P.frame;P.coverFrom=Date.now();
  const look=()=>{
   if(P.cover!==el||P.frame!==frame)return;
   const now=homeNow(frame),t=Date.now();if(now==='scene'&&!P.coverHome)P.coverHome=t;
   if(now!=='in'&&t-(now==='scene'?P.coverHome:P.coverFrom)<COVER[now]){timer(L,look,COVER.every);return;}
   if(!motionOn()){hideCover(P);paintLooks(L);return;}
   el.classList.add('off');timer(L,()=>{if(P.cover===el){hideCover(P);if(L.s)paintLooks(L);}},220);
  };
  look();
 }
 // the drawn still and the one press it offers (spec D9): Show (parked), Open in tab (refused, quiz), and Reading too
 // for a refused assignment. K's still draws its own buttons (data-desk-act, and a chd-desk-still event heard in
 // build()); when it draws none, the shell adds them.
 function showStill(L,P,pane,why){
  if(P.still&&P.stillWhy===why)return;
  hideStill(P);
  const el=doc.createElement('div');el.className='sh-still';el.dataset.pane=pane.id;P.body.append(el);P.still=el;P.stillWhy=why;
  try{P.stillHandle=Kinds()?.still?.(el,{title:titleOf(L,pane),path:pane.url,why})||null;}catch{P.stillHandle=null;}
  if(el.querySelector('[data-desk-act]'))return;
  el.innerHTML='';
  const btn=(act,id,label)=>'<button type="button" class="btn" data-act="'+act+'" data-pane="'+E(pane.id)+'">'+draw(id)+'<span>'+E(label)+'</span></button>';
  let acts=why==='parked'?btn('show','still','Show'):btn('open-tab','open-tab',nameOf('open-tab'));
  if(why==='refused'&&kindOf(pane.url)==='assignment')acts+=btn('reading','open-live','Reading');
  el.innerHTML='<div class="sh-art">'+draw('still')+'</div><div class="sh-name">'+E(titleOf(L,pane))+'</div><div class="sh-acts">'+acts+'</div>';
 }
 // a press in K's still: Show loads the parked pane, Reading turns it into a reading pane (K opened the tab itself)
 function stillAct(L,event){
  const holder=event.composedPath().find(n=>n?.classList?.contains('sh-still')),id=holder?.dataset.pane;
  const act=event.detail?.act;if(!id||!paneOf(L,id))return;
  if(act==='show')showPane(L,id);
  else if(act==='reading'){
    const pane=paneOf(L,id),path=event.detail?.path;
    toContent(L,id,{kind:'reading',url:typeof path==='string'&&safe(path)&&kindOf(path)==='assignment'?path:pane.url,title:pane.title},{push:false});
  }
 }
 function hideStill(P){try{P.stillHandle?.destroy?.();}catch{}P.stillHandle=null;P.still?.remove();P.still=null;P.stillWhy='';}

 // ---------------------------------------------------------------- loading under the caps (spec §3.8)
 function level(){
  let saved='';try{saved=root.localStorage.getItem('reserve:graphics')||'';}catch{}
  return M().levelOf(saved,!!root.ReserveMotion?.art?.weakMachine);
 }
 function loadedList(L){
  const out=[];
  for(const id of L.s.recent){
   const P=L.panes.get(id),pane=paneOf(L,id);if(!P||!pane)continue;
   if(P.state!=='loading'&&P.state!=='loaded'||P.bodyKind!=='frame'&&P.bodyKind!=='pdf')continue;
   out.push({id,type:P.bodyKind==='pdf'?'pdf':'frame',busy:isBusy(L,id),live:!!L.extra[id]?.live,shown:P.shown,focused:id===L.s.focus});
  }
  return out;
 }
 // one frame at a time, in focus recency; the next after the last one's hello (or its load), or after 12 s
 function pump(L){
  if(!L.s||L.gateWait)return;
  if(L.loading){const P=L.panes.get(L.loading);if(P&&P.state==='loading'&&!P.ready)return;L.loading=null;}
  for(const id of L.s.recent){
   const P=L.panes.get(id),pane=paneOf(L,id);
   if(!P||!pane||P.state!=='queued'||!P.shown)continue;
   const type=P.bodyKind==='pdf'?'pdf':'frame',cap=type==='pdf'?M().pdfCap(level()):M().frameCap(level());
   const choice=M().parkChoice(loadedList(L),type,cap);
   if(!choice.load){P.state='parked';P.capParked=true;hideCover(P);showStill(L,P,pane,'parked');paneFlags(L,P);continue;}
   if(choice.park)park(L,choice.park);
   if(type==='pdf')loadPdf(L,P,pane);else if(!loadFrame(L,P,pane))return;
   if(type==='frame'){L.loading=id;return;}
  }
 }
 function paneFlags(L,P){if(P.state==='parked')P.sheet.dataset.deskParked='1';else delete P.sheet.dataset.deskParked;}
 function park(L,id,{hidden=false}={}){
  const P=L.panes.get(id),pane=paneOf(L,id);if(!P||!pane)return;
  if(P.state!=='loaded'&&P.state!=='loading')return;
  if(P.frame&&P.hello)try{L.bus.send(id,'chd-shell-flush',{});}catch{}
  const kind=P.bodyKind;
  if(P.frame){try{L.bus.remove(id);}catch{}L.tokens.delete(P.token);P.frame.remove();P.frame=null;P.token='';}
  try{P.handle?.destroy?.();}catch{}P.handle=null;P.kindEl?.remove();P.kindEl=null;
  hideCover(P);P.bodyKind=kind;P.state='parked';P.capParked=!hidden&&P.shown;P.hello=false;P.ready=false;
  if(L.loading===id)L.loading=null;
  if(P.shown)showStill(L,P,pane,'parked');
  paneFlags(L,P);
 }
 function parkHidden(L){
  const t=Date.now(),list=[];
  for(const [id,P] of L.panes){
    const pane=paneOf(L,id);
    if(!pane)continue;
    list.push({id,hiddenSince:P.hiddenSince,loaded:(P.state==='loaded'||P.state==='loading')&&(P.bodyKind==='frame'||P.bodyKind==='pdf'),busy:isBusy(L,id),live:!!L.extra[id]?.live});
  }
  for(const id of M().dueToPark(list,t))park(L,id,{hidden:true});
 }
 function showPane(L,id){
  const P=L.panes.get(id),pane=paneOf(L,id);if(!P||!pane)return;
  focusPane(L,id);
  if(P.state==='parked'){P.capParked=false;P.state='queued';hideStill(P);showCover(L,P,pane);
   // (pressed: it goes first, the one parked to make room is another)
   pump(L);paneFlags(L,P);schedulePaint(L);}
 }
 function loadFrame(L,P,pane){
  // (only a Canvas path that may load in a pane is ever framed: anything else falls back as a refused page does)
  // (false: no frame was made; a refusal pumps the rest itself)
  if(!safe(pane.url||'/')||M().stillOf(pane)){refuse(L,P,{soft:true});return false;}
  const B=Bus(),token=B.newToken();if(!token)return false;
  L.tokens.set(token,P.id);
  const frame=doc.createElement('iframe');
  frame.name='chd-pane-'+P.id;frame.setAttribute('data-chd-pane',token);
  if(L.extra[P.id]?.live&&liveKey(pane))frame.setAttribute('data-chd-live',liveKey(pane));
  frame.title=titleOf(L,pane);frame.setAttribute('allow','fullscreen; clipboard-write');
  frame.src=abs(pane.url||'/');
  frame.addEventListener('load',()=>frameLoaded(L,P,frame));
  hideStill(P);showCover(L,P,pane);
  P.body.insertBefore(frame,P.body.firstChild);
  P.frame=frame;P.token=token;P.state='loading';P.hello=false;P.ready=false;P.expect=pane.url;P.sent=true;P.sentState='';P.sentSize='';P.gate='';P.refused=false;
  try{L.bus.add(P.id,token,frame.contentWindow);}catch{}
  untimer(L,P.waitTimer);P.waitTimer=timer(L,()=>{if(P.frame===frame&&!P.ready){P.ready=true;pump(L);}},M().TIMES.frameWait);
  // (a refused frame shows the browser's error page, which this page cannot read: found at its load, or here, about 6 s
  //  after the frame was made, when no load came; a page still loading is left to its load)
  untimer(L,P.helloTimer);P.helloTimer=timer(L,()=>{if(P.frame!==frame||P.hello||P.refused)return;if(!frameReadable(frame))refuse(L,P);},M().TIMES.hello);
  paneFlags(L,P);
  return true;
 }
 function frameReadable(frame){try{const d=frame.contentDocument,href=frame.contentWindow.location.href;return !!d&&!!href&&!/^chrome-error:/i.test(href);}catch{return false;}}
 function loadPdf(L,P,pane){
  const info=L.extra[P.id]?.info||{file:'',name:pane.title,path:pane.url};
  hideStill(P);hideCover(P);
  const el=doc.createElement('div');el.className='kind';el.style.cssText='position:absolute;inset:0';P.body.append(el);P.kindEl=el;
  const full={
    fileId:String(info.file||''),
    file:String(info.file||''),
    name:info.name||pane.title||'',
    url:info.url||ORIGIN()+'/files/'+info.file+'/download',
    path:info.path||pane.url,
    originalURL:abs(info.path||pane.url),
    metadata:true
  };
  // (the reader's own Fill the window button: the pane fills the desk, and pressed again, while it does, all panes come back)
  try{
    P.handle=Pdf()?.open?.(el,full,{
      onClose:()=>closePane(L,P.id,{read:true}),
      onTitle:t=>setTitle(L,P.id,t),
      onWide:()=>L.s?.wide&&L.s.focus===P.id?allPanes(L):wideOf(L,P.id),
      onCanvas:d=>pdfToCanvas(L,P.id,d?.why==='error'),
      onFocus:()=>focusPane(L,P.id)
    })||
      null;
  }catch{P.handle=null;}
  // (told at once whether it fills the desk, as paint tells it after (the same test), so a reader made where no
  //  paint follows, as by Back, is not left saying it does not; the handle keeps it until the reader is in)
  {const w=!!L.fit?.wide&&P.id===L.s?.focus;P.sentWide=w;try{P.handle?.setWide?.(w);}catch{}}
  P.state='loaded';P.ready=true;paneFlags(L,P);
  const cell=cellOf(L,P.id);if(cell)try{P.handle?.size?.(cell.w,cell.h-SIZE.tag);}catch{}
 }
 // a frame's document arrived (or a refusal): spec §6, and the desk's own backstops for hand-in and quiz pages
 function frameLoaded(L,P,frame){
  if(P.frame!==frame||!L.s)return;
  const pane=paneOf(L,P.id);if(!pane)return;
  let href='',d=null;
  try{d=frame.contentDocument;href=frame.contentWindow.location.href;}catch{d=null;}
  // (another document than the one the hand-in was sent from: what was sent has landed, or the pane left Canvas)
  if(P.handing&&d!==P.handDoc)dropSent(L,P);
  if(!d||!href||href==='about:blank'||/^chrome-error:/i.test(href)){refuse(L,P);return;}
  L.framedOk=true;P.ready=true;uncover(L,P);
  // (a new document: the hello that counts is its own, so one said by the page before it is forgotten)
  if(P.helloDoc!==d){P.hello=false;P.helloDoc=null;}
  const path=pathOf(href);
  if(path&&stopped(L,P,path))return;
  if(path)arrived(L,P,path,String(d.title||'').trim());
  if(P.state==='loading')P.state='loaded';
  if(!P.hello){
    untimer(L,P.waitTimer);
    P.waitTimer=timer(L,()=>{
      if(P.frame!==frame||P.hello)return;
      let app=false;
      try{app=!!frame.contentDocument?.getElementById('application');}catch{}
      refuse(L,P,{soft:app});
    },M().TIMES.hello);
  }
  pump(L);
 }
 // a framed pane is on `path` now: a page it went to by itself goes on its back list (not one the desk sent it to)
 // (P.sent: the desk itself gave the frame its address, so the first arrival after it, a redirect included, is no step)
 // where a framed pane must not stay, however it got there (its load, or Canvas's own routing that sends no load): a quiz
 // (its page or one being taken) becomes the quiz still, a hand-in page other than the pane's live one its reading view,
 // and an address that cannot be placed, or that never goes in a pane (sign-in, the API), a still with Open in tab.
 // -> true when the pane was changed
 function stopped(L,P,path){
  const pane=paneOf(L,P.id),c=placed(path);if(!pane)return false;
  const url=c?.path?(Bus().canvasPath(c.path+(()=>{try{return new URL(path,ORIGIN()+'/').search;}catch{return '';}})(),ORIGIN())||''):'';
  if(c&&c.quiz){try{P.frame?.contentWindow?.stop();}catch{}toContent(L,P.id,{kind:'page',url:url||pane.url,title:pane.title},{push:false});return true;}
  // (an outside tool: its still, as a quiz's)
  if(c&&c.tool){try{P.frame?.contentWindow?.stop();}catch{}toContent(L,P.id,{kind:'page',url:url||pane.url,title:pane.title},{push:false});return true;}
  if(c&&c.assignment&&(c.odd||!L.extra[P.id]?.live||c.assignment!==liveKey(pane))){
    try{P.frame?.contentWindow?.stop();}catch{}
    toContent(L,P.id,{kind:'reading',url:url||pane.url,title:pane.title},{push:true});
    return true;
  }
  if(!c||c.odd||c.block){
    try{P.frame?.contentWindow?.stop();}catch{}
    if(url&&url!==pane.url)L.s=Lay().replace(L.s,P.id,{...pane,url});
    refuse(L,P,{soft:true});
    return true;
  }
  return false;
 }
 function arrived(L,P,path,raw){
  const pane=paneOf(L,P.id);if(!pane||typeof path!=='string'||!path)return;
  if(stopped(L,P,path))return;
  const clean=Bus().canvasPath(path,ORIGIN());if(!clean)return;
  const title=secondHome(L,{...pane,url:clean})?M().homeName(clean):pageTitle(raw);
  if(clean!==pane.url&&!Bus().samePage(clean,pane.url)){
   // (another page: the last one's scroll is not this one's)
   const ex=L.extra[P.id]=L.extra[P.id]||{};delete ex.scroll;
   if(!P.sent&&!M().homeMove(pane,clean))ex.back=M().pushBack(ex.back,{kind:pane.kind,url:pane.url,title:pane.title});
   // (a live hand-in that went to a page that is not its assignment is live no more: its mark and the frame's go)
   if(ex.live&&!M().liveStays(liveKey(pane),clean)){delete ex.live;P.frame?.removeAttribute?.('data-chd-live');}
   // (a framed pane is what it shows: Home that walked to a Canvas page is a page, with Home one Back away, and a page
   //  that walked to "/" is a second Canvas Harness. Kept as 'home' it was neither: no Send to side, never reused, and the strip's
   //  Home focused it)
   const kind=!L.extra[P.id]?.tab&&(pane.kind==='home'||pane.kind==='page')?(M().isHomePath(clean)?'home':'page'):pane.kind;
   L.s=Lay().replace(L.s,P.id,{kind,url:clean,ref:pane.ref,title:(kind===pane.kind?title:kind==='home'?M().homeName(clean):pageTitle(raw))||pane.title});
  }else if(title&&title!==pane.title)L.s=Lay().replace(L.s,P.id,{...pane,title});
  P.sent=false;P.expect=clean;
  if(P.frame)P.frame.title=titleOf(L,paneOf(L,P.id));
  schedulePaint(L);
 }
 // soft: a Canvas page that came but never said hello (the gate refused it, or a sign-in page): this pane falls back as a
 // refused one does, and the tab is not marked as refusing frames (the next page may well be framed)
 // (L.framedOk: a Canvas document was read in a pane, so frames work here; a pane that then ends unreadable left Canvas, a
 //  session that ran out and went to sign in elsewhere: it falls back alone, and the tab is not marked for a day)
 function refuse(L,P,{soft=false}={}){
  P.refused=true;P.ready=true;
  if(!soft&&!L.framedOk&&L.framing!=='refused'){L.framing='refused';try{root.localStorage.setItem(M().STORE.framing,JSON.stringify({v:'refused',t:Date.now()}));}catch{}}
  const pane=paneOf(L,P.id);
  // (an assignment, a live hand-in included, falls back to its reading view: no frame, nothing to hand in from the side)
  if(pane&&kindOf(pane.url)==='assignment'){
    untimer(L,P.helloTimer);
    if(L.extra[P.id])delete L.extra[P.id].live;
    if(L.loading===P.id)L.loading=null;
    toContent(L,P.id,{kind:'reading',url:pane.url,title:pane.title},{push:false});
    schedulePaint(L);
    pump(L);
    return;
  }
  destroyBody(L,P);
  if(pane){P.bodyKind='still:refused';P.bodyKey='still:refused|'+pane.url+'|still:refused';showStill(L,P,pane,'refused');P.state='loaded';}
  if(L.loading===P.id)L.loading=null;
  schedulePaint(L);pump(L);
 }
 function framingCached(){
  try{
    const v=JSON.parse(root.localStorage.getItem(M().STORE.framing)||'null');
    return !!v&&v.v==='refused'&&Number.isFinite(v.t)&&Date.now()-v.t<M().TIMES.framing;
  }catch{return false;}
 }

 // ---------------------------------------------------------------- the bus (spec §3.3, §3.5, §7.2)
 function wireBus(L){
  const B=Bus(),bus=L.bus,has=type=>Object.prototype.hasOwnProperty.call(B.MESSAGES,type);
  const sub=(type,fn)=>{if(has(type))bus.on(type,(body,meta)=>{if(!L.dead&&L.s&&paneOf(L,meta.pane))fn(body,meta.pane,L.panes.get(meta.pane));});};
  sub('chd-pane-hello',(body,id,P)=>{
    if(!P.frame)return;
    L.framedOk=true;
    P.hello=true;
    try{P.helloDoc=P.frame.contentDocument||null;}catch{P.helloDoc=null;}
    P.ready=true;
    if(P.state==='loading')P.state='loaded';
    uncover(L,P);
    untimer(L,P.waitTimer);
    P.gate='';
    arrived(L,P,body.path,body.title);
    welcome(L,id);
    pump(L);
  });
  sub('chd-pane-nav',(body,id,P)=>arrived(L,P,body.path,body.title));
  sub('chd-pane-title',(body,id)=>setTitle(L,id,body.title));
  sub('chd-pane-open',(body,id)=>{routeReq(L,{path:body.path,what:body.what,side:body.side,file:body.file,name:body.name,from:id});});
  sub('chd-pane-focus',(body,id)=>focusPane(L,id));
  sub('chd-pane-typing',(body,id)=>setBusy(L,id,body.on,'frame'));
  sub('chd-pane-submit',(body,id,P)=>{setBusy(L,id,false,'frame');if(P?.frame&&L.extra[id]?.live===true)holdSent(L,P);});
  sub('chd-pane-key',(body,id)=>paneKey(L,id,body));
  sub('chd-pane-close',(body,id)=>closePane(L,id));
  // (a live pane keeps its own assignment only: the gate says 'handin' for any other)
  sub('chd-pane-handin',(body,id)=>{
    const pane=paneOf(L,id);
    if(L.extra[id]?.live&&placed(body.path)?.assignment===liveKey(pane)&&!placed(body.path)?.odd)return;
    askTurn(L,id,{to:body.path},()=>{toContent(L,id,{kind:'reading',url:body.path,title:body.title||'',auto:body.how==='click'},{push:true});});
  });
  // a quiz or an outside tool: its still; any other page a pane stopped (an address it could not place, a module item that
  // launches a tool): a still with Open in tab
  sub('chd-pane-full',(body,id,P)=>askTurn(L,id,{to:body.path},()=>goneFull(body,id,P)));
  const goneFull=(body,id,P)=>{try{P?.frame?.contentWindow?.stop();}catch{}const pane=paneOf(L,id);
   // (from a second Canvas Harness its Home stays one Back away, and the still is not named Home)
   if(M().isQuizPath(body.path)||M().isToolPath(body.path)){
     // (named by the link that was pressed; a page the desk itself opened keeps the name it was opened with. A page that was up
     //  here stays one Back away, as a second dashboard's Home does; a quiz the desk opened itself has none behind it)
     const home=secondHome(L,pane),up=P?.hello===true&&pane?.url!==body.path,named=body.title||(home||up?'':pane?.title)||(M().isQuizPath(body.path)?'Quiz':'Tool');
     toContent(L,id,{kind:'page',url:body.path,title:named},{push:home||up});
     return;
   }
   if(pane&&P){if(body.path!==pane.url&&safe(body.path))L.s=Lay().replace(L.s,id,{...pane,url:body.path});refuse(L,P,{soft:true});}};
  sub('chd-pane-scroll',(body,id)=>{const ex=L.extra[id]=L.extra[id]||{};ex.scroll={x:body.x,y:body.y};scheduleSave(L,M().TIMES.scroll);});
  // a side's own bar: its Split opens Split's card under that button, its Make it yours the tab's studio;
  // the paper and ink at its top paint its strap
  sub('chd-pane-split',(body,id,P)=>{
    const f=P?.frame?.getBoundingClientRect?.();
    if(!f||!P.shown)return;
    const x=f.left+body.x,y=f.top+body.y;
    splitCard(L,{left:x,top:y,right:x+body.w,bottom:y+body.h},id);
  });
  sub('chd-pane-studio',()=>openStudio(L));
  sub('chd-pane-face',(body,id)=>setFace(L,id,{face:body.face,tools:body.tools===true}));
  sub('chd-pane-look',(body,id)=>{
    const was=L.looks.get(id),now={paper:body.paper,ink:body.ink,dark:body.dark,card:body.card,cardInk:body.cardInk,...(body.mark?{mark:body.mark}:{})};
    if(was&&JSON.stringify(was)===JSON.stringify(now))return;
    L.looks.set(id,now);
    paintLooks(L);
  });
 }
 function welcome(L,id){
  const B=Bus(),pane=paneOf(L,id),cell=cellOf(L,id),P=L.panes.get(id);if(!pane||!P)return;
  const w=cell?.w||0,h=Math.max(0,(cell?.h||0)-SIZE.tag);
  const body={pane:id,size:B.sizeClass(w),width:Math.min(20000,w),height:Math.min(20000,h),focused:id===L.s.focus,visible:P.shown,links:linksOf(L,id)};
  const sc=L.extra[id]?.scroll;
  if(sc&&B.MESSAGES['chd-shell-welcome']?.body?.scroll)body.scroll={x:sc.x,y:sc.y};
  if(!L.bus.send(id,'chd-shell-welcome',body)&&body.scroll){delete body.scroll;L.bus.send(id,'chd-shell-welcome',body);}
  P.sentState=JSON.stringify([body.focused,body.visible]);P.sentSize=body.width+'x'+body.height;
  P.sentHome=tabIsHome();try{L.bus.send(id,'chd-shell-tab',{home:P.sentHome});}catch{}
 }
 // every frame hears when it is focused or shown (it pauses its clocks when not)
 function sendStates(L){
  for(const [id,P] of L.panes){
   if(!P.frame||!P.hello)continue;
   const st=JSON.stringify([id===L.s.focus,P.shown]);
   if(st!==P.sentState){P.sentState=st;try{L.bus.send(id,'chd-shell-state',{focused:id===L.s.focus,visible:P.shown});}catch{}}
   const home=tabIsHome();if(home!==P.sentHome){P.sentHome=home;try{L.bus.send(id,'chd-shell-tab',{home});}catch{}}
   const cell=cellOf(L,id);if(!cell)continue;
   const w=Math.min(20000,cell.w),h=Math.min(20000,Math.max(0,cell.h-SIZE.tag)),size=w+'x'+h;
   if(size!==P.sentSize){P.sentSize=size;try{L.bus.send(id,'chd-shell-size',{size:Bus().sizeClass(w),width:w,height:h});}catch{}}
  }
 }

 // ---------------------------------------------------------------- busy (spec §3.5)
 function isBusy(L,id){
  if(L.extra[id]?.tab)return tabTyping(L);
  const P=L.panes.get(id);if(!P)return false;
  let k=false;try{k=!!P.handle?.busy?.();}catch{}
  // (what was typed goes with the page it was typed in: the next page in this side starts without the mark)
  if(P.busy&&P.busyDoc&&docOf(P)!==P.busyDoc){P.busy=false;P.busyDoc=null;}
  return !!(P.busy||P.kBusy||P.handing||k);
 }
 // (typing in a page of Canvas's, or its form still being sent: that goes with the page. Notes in a side save themselves)
 const pageBusy=(L,id)=>{const P=L.panes.get(id);return !!P?.frame&&isBusy(L,id)&&!!(P.busy||P.handing);};
 const docOf=P=>{try{return P.frame?.contentDocument||null;}catch{return null;}};
 function busySet(L){const out=new Set();if(L.s)for(const p of L.s.panes)if(isBusy(L,p.id))out.add(p.id);return out;}
 // (a field taken out of the page, or an editor frame that is gone, was sent or given up: it no longer counts, as in a side)
 const tabTyping=L=>{
  for(const el of [...L.tabBusy.keys()])if(!el.isConnected||el.ownerDocument!==doc&&!el.ownerDocument?.defaultView)L.tabBusy.delete(el);
  return L.tabBusy.size>0;
 };
 const busyAny=L=>!!L.s&&busySet(L).size>0||tabTyping(L);
 const liveAny=L=>!!L.s&&L.s.panes.some(p=>L.extra[p.id]?.live===true);
 function setBusy(L,id,onNow,from){
  const P=L.panes.get(id);if(!P)return;
  if(from==='k')P.kBusy=onNow;else{P.busy=onNow;P.busyDoc=onNow?docOf(P):null;}
  P.tagSig='';schedulePaint(L);
 }
 // a live hand-in sent its form: typing is "off" from that moment (pane-client), but the upload may still be on its way.
 // The pane is held as busy by a mark of its own (typing's off does not lift it) until its next document arrives in
 // that frame (frameLoaded), its body goes (destroyBody), the desk ends, or SENT_HOLD passes: so it is asked about
 // before it is left, and a second hand-in opens in a tab instead of swapping it out
 const SENT_HOLD=180000;
 function holdSent(L,P){
  let now=null;try{now=P.frame?.contentDocument||null;}catch{}
  untimer(L,P.handTimer);P.handing=true;P.handDoc=now;P.handTimer=timer(L,()=>{P.handTimer=0;dropSent(L,P);},SENT_HOLD);
  P.tagSig='';schedulePaint(L);
 }
 function dropSent(L,P){if(!P.handing)return;untimer(L,P.handTimer);P.handTimer=0;P.handing=false;P.handDoc=null;P.tagSig='';schedulePaint(L);}
 // the tab page's own typing: a field changed since it was first seen (a chosen file: from none), until its form is sent or
 // it is back as it was
 const isFile=el=>el?.tagName==='INPUT'&&String(el.type||'').toLowerCase()==='file';
 const textField=el=>!!el&&(el.isContentEditable||el.tagName==='TEXTAREA'||el.tagName==='INPUT'&&/^(?:text|search|email|url|tel|number|password|file|)$/i.test(el.type||''));
 const valueOf=el=>isFile(el)?(el.files?.length?'files:'+[...el.files].map(f=>f.name).join('/'):''):el.isContentEditable?el.textContent:el.value;
 function typingSeen(L,event,how){
  const path=event.composedPath?.()||[];if(L.host&&path.includes(L.host))return;
  const el=path[0]||event.target;
  if(el?.tagName==='IFRAME'){hookEditor(L,el);return;}
  // (Home's own fields save as they go or are a draft of a few words, and a search is no work: as pane-client.js has it)
  if(!textField(el)||path.some(n=>n?.id==='reserve-companion-host'))return;
  if(String(el.type||'').toLowerCase()==='search'||el.closest?.('[role=search]'))return;
  if(!L.first)L.first=new WeakMap();
  if(!L.first.has(el)){L.first.set(el,isFile(el)?'':valueOf(el));if(how==='focus')return;}
  const changed=valueOf(el)!==L.first.get(el);
  if(L.tabBusy.get(el)!==changed){
    if(changed)L.tabBusy.set(el,true);else L.tabBusy.delete(el);
    if(L.s){const t=tabId(L);if(t){const P=L.panes.get(t);if(P)P.tagSig='';}schedulePaint(L);}
  }
 }
 // Canvas's rich editor is a same-origin frame: its typing never reaches this document, so its own document is watched once
 // it is entered (its editable body counts like any editable area). The desk's panes are in its shadow and never come here.
 function hookEditor(L,frame){
  try{
   const inner=frame.contentDocument;if(!inner)return;
   if(!L.hooked)L.hooked=new WeakSet();if(L.hooked.has(inner))return;L.hooked.add(inner);
   const body=inner.body;if(body?.isContentEditable){if(!L.first)L.first=new WeakMap();if(!L.first.has(body))L.first.set(body,valueOf(body));}
   L.listen(inner,'input',event=>typingSeen(L,event,'input'),true);
   L.listen(inner,'focusin',event=>typingSeen(L,event,'focus'),true);
  }catch{}
 }
 // (a sent form takes with it what was typed in it, and what the editor frames held: they write into it as it goes)
 function submitted(L,event){
  const form=event.target;for(const el of [...L.tabBusy.keys()])if(!el.isConnected||form?.contains?.(el)||el.ownerDocument!==doc)L.tabBusy.delete(el);
  if(L.s)schedulePaint(L);
 }

 // ---------------------------------------------------------------- where things go (spec §3.3, §3.6)
 // where a side's presses go: in that side, as Canvas Harness does without Split; a side on Keep keeps its page, and
 // what is pressed in it opens in the next side. (Keep took the place of Send to side, whose saved choice is not read.)
 const linksOf=(L,id)=>{const ex=L.extra[id]||{};if(ex.pin)return 'beside';return M().linksFor(kindOf(ex.tab?here():paneOf(L,id)?.url||''),{});};
 // a request {path, what, from, side, file, name, title} -> true when the desk took it
 function routeReq(L,req){
  if(!L.s)return false;
  const B=Bus(),path=req.what==='pdf'?req.path:B.canvasPath(String(req.path||''),ORIGIN())||'';
  if(!path)return false;
  const content=M().contentFor({...req,path},{tabIsHome:tabIsHome()});
  // a press in a second Canvas Harness (a home pane that is not the tab) stays in that pane, as in a browser tab; Home from it is
  // where it is already
  const from=req.from??null,fromPane=paneOf(L,from);
  const press=M().pressFrom(
    fromPane&&{kind:fromPane.kind,url:fromPane.url,tab:L.extra[from]?.tab===true,pin:L.extra[from]?.pin===true,busy:isBusy(L,from)},
    content,
    req.what==='harness');
  if(press==='none')return true;
  if(content.kind==='tab'){focusPane(L,tabId(L),{keys:true});return true;}
  // (refused: a Canvas file that is not a PDF would need a frame too; a PDF link is claimed before this)
  const needsFrame=content.kind==='page'&&!content.still||content.kind==='home'||content.kind==='file'&&req.what!=='pdf';
  if(L.framing==='refused'&&needsFrame)return false;
  if(press==='here'){toContent(L,from,content,{push:true,from});return true;}
  const what=req.what==='pdf'?'pdf':content.kind==='reading'?'assignment':content.kind==='file'?'file':'link';
  // (a second Canvas Harness asked for is looked for at its own address: Home on that tab)
  const r=B.route(M().routeLayout(L.s,L.extra,L.clips,busySet(L)),{from,path:req.what==='harness'?content.url:path,what,side:req.side,file:req.file||content.info?.file||''});
  const lead=fromPane&&listSender(L,fromPane)&&!Bus().LIST.has(kindOf(path))||what==='pdf'&&fromPane&&(fromPane.kind==='page'||L.extra[from]?.tab);
  let taker=null;
  if(r.action==='focus'){focusPane(L,r.pane);taker=r.pane;}
  else if(r.action==='load'||r.action==='replace'){taker=r.pane;toContent(L,r.pane,content,{push:true,from});}
  else if(r.action==='new'){taker=openPane(L,content,{beside:from??L.s.focus,hint:r.side,focus:!!req.focus,from});}
  else if(r.action==='tab'){openTab(path);return true;}
  if(taker&&lead&&from!==taker)L.clips=M().addClip(L.clips,from,taker);
  schedulePaint(L);
  return !!taker;
 }
 // a list page (or the tab pane on one) sends its items beside
 const listSender=(L,pane)=>{const path=L.extra[pane.id]?.tab?here():pane.url;return pane.kind==='page'||L.extra[pane.id]?.tab?Bus().LIST.has(kindOf(path)):false;};
 // a new pane beside `beside` (a pane id), placed by placeFor; -> its id
 function openPane(L,content,{beside,hint,focus=false,order,from}={}){
  if(!Lay().canOpen(L.s))return null;
  if(!L.measured||!L.box)measure(L);
  const c=engineContent(content);
  const place=M().placeFor(L.s,L.extra,beside,c,deskOf(L),{hint,order});
  if(!place.side)return null;
  const before=L.s,next=Lay().open(before,beside,place.side,c,place.side==='tab'?{focus:false}:{share:place.share,focus:false});
  if(next===before)return null;
  const id=next.panes.find(p=>!before.panes.some(q=>q.id===p.id))?.id;if(!id)return null;
  L.s=next;L.extra[id]={...(content.info?{info:content.info}:{}),...(content.kind==='reading'&&content.auto===true?{autoLive:c.url}:{})};
  // the pane takes focus when asked (Picker, Add page, Home, Split), or when it would not show otherwise
  const fit=M().fitDesk(L.s,L.extra,deskOf(L));
  if(focus||!fit.panes.some(p=>p.id===id))L.s=Lay().focus(L.s,id);
  if(content.kind==='file')resolveFile(L,id,content);
  paint(L);
  if(focus)focusContent(L,id);
  return id;
 }
 const engineContent=c=>({kind:c.kind==='file'?'page':c.kind,url:c.url||'',title:c.title||'',ref:null});
 // new content for a pane: the old one goes on its back list (spec §3.6)
 function toContent(L,id,content,{push=true}={}){
  const pane=paneOf(L,id),P=L.panes.get(id);if(!pane||!P)return;
  if(L.extra[id]?.tab){return;}
  // (a PDF's entry keeps its file info, which is replaced below, so Back brings the same reader back)
  if(push){const ex=L.extra[id]=L.extra[id]||{};ex.back=M().pushBack(ex.back,{kind:pane.kind,url:pane.url,title:pane.title,info:ex.info});}
  const c=engineContent(content),ex=L.extra[id]=L.extra[id]||{};
  if(content.kind==='reading'&&content.auto===true)ex.autoLive=c.url;else delete ex.autoLive;
  if(content.info)ex.info=content.info;else if(content.kind!=='pdf')delete ex.info;
  if(c.url!==pane.url)delete ex.scroll;
  // (live only on the assignment the pane went live on, never another one: Back included)
  if(content.kind!=='page'||ex.live&&!M().liveStays(liveKey(pane),c.url))delete ex.live;
  L.s=Lay().replace(L.s,id,c);
  // what was chosen in a Picker may need more room than the Picker did: it stands where everything shows, not
  // behind another pane as a tab (it may need more than one more screen)
  if(pane.kind==='picker'&&c.kind!=='picker'){if(!L.measured||!L.box)measure(L);L.s=M().resettle(L.s,L.extra,id,deskOf(L));}
  // a framed page that stays a framed page changes page in place (no history)
  if(P.frame&&P.bodyKind==='frame'&&framed(paneOf(L,id))&&L.framing!=='refused'&&(P.state==='loaded'||P.state==='loading')){
   P.expect=c.url;P.sent=true;P.ready=false;P.hello=false;P.helloDoc=null;showCover(L,P,paneOf(L,id));
   const key=ex.live?liveKey(paneOf(L,id)):'';
   if(key)P.frame.setAttribute('data-chd-live',key);else P.frame.removeAttribute('data-chd-live');
   if(!safe(c.url)){destroyBody(L,P);refuse(L,P,{soft:true});schedulePaint(L);return;}
   try{P.frame.contentWindow.location.replace(abs(c.url));}catch{destroyBody(L,P);}
   P.state='loading';L.loading=id;
   untimer(L,P.waitTimer);const frame=P.frame;P.waitTimer=timer(L,()=>{if(P.frame===frame&&!P.ready){P.ready=true;pump(L);}},M().TIMES.frameWait);
   untimer(L,P.helloTimer);P.helloTimer=timer(L,()=>{if(P.frame!==frame||P.hello||P.refused)return;if(!frameReadable(frame))refuse(L,P);},M().TIMES.hello);
  }else destroyBody(L,P);
  if(content.kind==='file')resolveFile(L,id,content);
  P.tagSig='';
  schedulePaint(L);
 }
 // a Canvas file: a PDF becomes a pdf pane, anything else its Canvas file page (ReserveDeskPdf.resolve)
 function resolveFile(L,id,content){
  const info=content.info||{},path=content.url;
  const ask={fileId:String(info.file||''),file:String(info.file||''),name:info.name||'',originalURL:abs(path),url:ORIGIN()+'/files/'+info.file+'/download',metadata:true,path};
  Promise.resolve().then(()=>Pdf()?.resolve?.(ask)).then(r=>{
   if(!L.s||!paneOf(L,id)||paneOf(L,id).url!==path)return;
   if(r&&r.kind==='pdf')toContent(L,id,{kind:'pdf',url:r.path||path,title:r.name||'',info:{file:String(r.file||''),name:r.name||'',url:r.url||'',path:r.path||path}},{push:false});
  }).catch(()=>{});
 }
 function replaceWith(L,id,content){
  if(!content||typeof content!=='object')return;
  // (what K's views hand over: a Canvas path only, else nothing happens)
  if(typeof content.path==='string'&&!safe(content.path)||typeof content.url==='string'&&content.url&&!safe(content.url))return;
  if(typeof content.path==='string'){const c=M().contentFor(content,{tabIsHome:tabIsHome()});if(c.kind==='tab'){focusPane(L,tabId(L),{keys:true});return;}
   if(L.framing==='refused'&&(c.kind==='page'&&!c.still||c.kind==='home')){openTab(c.url);return;}toContent(L,id,c,{push:true});return;}
  toContent(L,id,{kind:String(content.kind||'page'),url:String(content.url||''),title:String(content.title||''),info:content.info},{push:true});
 }
 function setTitle(L,id,text){
  const pane=paneOf(L,id);if(!pane||L.extra[id]?.tab||secondHome(L,pane))return;
  const t=String(text||'').replace(/\s+/g,' ').trim().slice(0,200);if(!t||t===pane.title)return;
  L.s=Lay().replace(L.s,id,{...pane,title:t});schedulePaint(L);
 }
 // (a same-origin Canvas path only: a page's word or saved state never opens another site)
 const openTab=path=>{const p=Bus()?.canvasPath?.(String(path||''),ORIGIN());if(!p)return;try{root.open(abs(p),'_blank','noopener');}catch{}};
 function openPdfInfo(L,info,{from}={}){
  if(!info||typeof info!=='object')return false;
  // the pane's address is the Canvas file page the press came from when it is one, else the file's own page
  const file=String(info.fileId||info.file||''),from0=pathOf(info.originalURL||'');
  const path=info.path||(from0&&kindOf(from0)==='file'?from0:file?'/files/'+file:from0);
  if(!L.s){if(!canEnter(L))return false;void enter(L,{with:{pdf:info}});return true;}
  return routeReq(L,{path,what:'pdf',from:from??tabId(L),file,name:info.name||''});
 }
 // (failed: the reader could not open it, so it leaves no Back entry: Back would open it, fail and come back here)
 function pdfToCanvas(L,id,failed=false){
  const pane=paneOf(L,id),info=L.extra[id]?.info||{};if(!pane)return;
  const page=info.path&&kindOf(info.path)==='file'?info.path:info.file?'/files/'+info.file:'';
  if(!page)return;
  if(L.framing==='refused'){openTab(page);return;}
  toContent(L,id,{kind:'page',url:page,title:pane.title},{push:!failed});
 }

 // ---------------------------------------------------------------- clicks in the top document (spec §3.2, §3.3)
 // a PDF press, before pdf-host's own (window capture runs before its document capture)
 function pdfClaim(L,event){
  if(event.defaultPrevented||!on('pdf')||pdfAsideOpen())return;
  try{if(root.sessionStorage.getItem('reserve:pdf-viewer')==='canvas')return;}catch{}
  const H=root.ReservePdfHost;if(!H?.matchPdfClick)return;
  const path=event.composedPath?.()||[];if(L.host&&path.includes(L.host))return;
  // (only while the desk is up: with it down a PDF press is the PDF view's (pdf-host.js), as it is without the desk)
  if(!L.s)return;
  let info=null;try{info=H.matchPdfClick(event,ORIGIN())||H.matchCanvasFile(event,ORIGIN());}catch{info=null;}
  if(!info||info.remote)return;
  event.preventDefault();event.stopPropagation();
  const resolve=Pdf()?.resolve;
  Promise.resolve(resolve?resolve(info):null).then(r=>{
   if(L.dead)return;
   if(r&&r.kind==='pdf'){
     const pdf={...info,fileId:String(r.file||info.fileId||''),file:String(r.file||info.fileId||''),name:r.name||info.name||'',url:r.url||info.url,path:r.path||''};
     openPdfInfo(L,pdf);
     return;
   }
   const page=r&&r.kind==='page'?pathOf(r.url):'';
   if(page){if(L.s)routeReq(L,{path:page,what:'link',from:tabId(L)});else void enter(L,{with:{path:page,what:'link'}});return;}
   const back=info.originalURL||info.url;if(!back)return;
   if(L.s)inPlace(L,pathOf(back));else root.location.assign(back);
  }).catch(()=>{});
 }
 function anchorOf(event){
  for(const n of event.composedPath?.()||[])if(n&&n.tagName==='A'&&n.hasAttribute?.('href'))return n;
  return null;
 }
 // (Canvas's header and canvas-nav's More menu or drawer; never html or body, which carry html.chn-nav on every page)
 const inChrome=path=>path.some(n=>n&&n.nodeType===1&&n!==doc.documentElement&&n!==doc.body&&(n.id==='header'||[...(n.classList||[])].some(c=>/^chn-(?:more|drawer|menu)/.test(c))));
 // Split off: the desk takes no click. A press on an assignment, a file or anything else does what it does without
 // Multitask; Split is entered by its own button only.
 function linkClick(L,event){
  if(!L.s||event.defaultPrevented)return;
  const path=event.composedPath?.()||[];if(L.host&&path.includes(L.host))return;
  if(path.some(n=>n?.tagName==='RESERVE-DESK-SPLIT'))return;
  const a=anchorOf(event);if(!a)return;
  const chrome=inChrome(path);
  if(chrome&&!L.s)return;
  const B=Bus();if(!B)return;
  const tabKind=kindOf(here());
  const click={
    href:a.href||a.getAttribute('href'),
    origin:ORIGIN(),
    from:here(),
    button:event.button,
    ctrl:event.ctrlKey,
    meta:event.metaKey,
    shift:event.shiftKey,
    alt:event.altKey,
   target:a.getAttribute('target')||'',download:a.hasAttribute('download'),method:a.getAttribute('data-method')||'',defaultPrevented:event.defaultPrevented};
  const answer=B.linkAction(click,{links:chrome?'in-place':linksOf(L,tabId(L))});
  if(answer.action==='browser')return;
  if(chrome){event.preventDefault();toFocused(L,answer.path,answer.what);return;}
  if(answer.action==='beside'){
   if(routeReq(L,{path:answer.path,what:answer.what,from:tabId(L)}))event.preventDefault();
   return;
  }
  if(answer.action==='in-place'&&L.s){event.preventDefault();inPlace(L,answer.path);}
 }
 // Canvas's global nav and the Canvas Harness menu go to the focused pane while the desk is up
 function toFocused(L,path,what){
  const id=L.s.focus,pane=paneOf(L,id);if(!pane)return;
  if(L.extra[id]?.tab){inPlace(L,path);return;}
  if((pane.kind==='page'||pane.kind==='picker')&&!isBusy(L,id)&&!L.extra[id]?.pin){
    const c=M().contentFor({path,what},{tabIsHome:tabIsHome()});
    if(c.kind==='tab'){focusPane(L,tabId(L),{keys:true});return;}
   // (frames refused: the tab goes there by the desk's own way out, which asks about work in panes and saves first)
   if(L.framing==='refused'&&(c.kind==='page'&&!c.still||c.kind==='home')){leaveTo(L,path);return;}toContent(L,id,c,{push:true});return;}
  routeReq(L,{path,what:what||'link',from:id});
 }
 // Rule T: the tab page never navigates while the desk is up (spec §3.3)
 function inPlace(L,path){
  if(!path)return;
  const tab=tabId(L),c=M().contentFor({path},{tabIsHome:tabIsHome()});
  if(c.kind==='tab'){focusPane(L,tab,{keys:true});return;}
  if(L.framing==='refused'&&(c.kind==='page'&&!c.still||c.kind==='home')){leaveTo(L,path);return;}
  const t=M().ruleT(L.s,L.extra,busySet(L),tab);
  if(t.action==='load'){toContent(L,t.pane,c,{push:true});L.s=Lay().focus(L.s,t.pane);schedulePaint(L);return;}
  if(t.action==='open'){
   const before=L.s,next=Lay().open(before,tab,'tab',engineContent(c));
   if(next!==before){
     const id=next.panes.find(p=>!before.panes.some(q=>q.id===p.id))?.id;
     L.s=next;
     L.extra[id]={ruleT:true,...(c.info?{info:c.info}:{}),...(c.kind==='reading'&&c.auto===true?{autoLive:c.url}:{})};
     if(c.kind==='file')resolveFile(L,id,c);
     paint(L);
     return;
   }
  }
  routeReq(L,{path,what:c.kind==='reading'?'assignment':'link',from:tab});
 }
 // the script hook (modules-page.js, the dock): linkAction as if the page itself was clicked
 function scriptRoute(L,href,opts){
  const B=Bus();if(!L.s||!B||!M())return false;
  const answer=B.linkAction({href:String(href||''),origin:ORIGIN(),from:here(),button:0},{links:linksOf(L,tabId(L))});
  if(answer.action==='beside')return routeReq(L,{path:answer.path,what:answer.what,from:tabId(L)});
  if(answer.action==='in-place'){inPlace(L,answer.path);return true;}
  return false;
 }
 // ReserveMultitaskDesk.route: from 'tab' | 'chrome' | 'script' | a pane id
 function routeFrom(L,href,{from,what}={}){
  const path=Bus()?.canvasPath?.(pathOf(href)||String(href||''),ORIGIN());if(!path)return false;
  if(from==='script')return scriptRoute(L,path,{});
  if(!L.s){if(!canEnter(L))return false;void enter(L,{with:{path,what:what||'link'}});return true;}
  if(from==='chrome'){toFocused(L,path,what);return true;}
  return routeReq(L,{path,what:what||'link',from:from==='tab'||from==null?tabId(L):from});
 }

 // ---------------------------------------------------------------- focus (spec §3.4)
 function focusPane(L,id,{keys=false}={}){
  if(!L.s||!paneOf(L,id))return;
  if(L.s.focus!==id){L.s=Lay().focus(L.s,id);paint(L);}
  if(keys)focusContent(L,id);
 }
 // the keyboard goes with the focus: the pane's own content, or its title on the tag
 function focusContent(L,id){
  const P=L.panes.get(id);if(!P)return;
  try{if(P.handle?.focus){P.handle.focus();return;}}catch{}
  P.tag.querySelector('.title')?.focus({preventScroll:true});
 }
 // a press in the tab page, inside the tab cell, focuses the tab pane
 function pagePress(L,event){
  if(!L.s)return;
  const path=event.composedPath?.()||[];if(L.host&&path.includes(L.host))return;
  const onSplit=path.some(n=>n?.tagName==='RESERVE-DESK-SPLIT'||n?.dataset&&'deskSplit' in n.dataset);
  if(L.tray&&!onSplit)closeTray(L,{restore:false});
  const r=L.room?.rect;if(!r||L.covered)return;
  if(event.clientX>=r.x&&event.clientX<r.x+r.width&&event.clientY>=r.y-SIZE.tag&&event.clientY<r.y+r.height)focusPane(L,tabId(L));
 }
 // a press inside a frame moves the window's focus into it: that pane is focused (a gate's chd-pane-focus says it too)
 function frameFocused(L){
  if(!L.s||!L.shadow)return;
  const active=L.shadow.activeElement;
  if(active?.tagName==='IFRAME'){if(L.tray)closeTray(L,{restore:false});const id=active.closest('[data-desk-pane]')?.dataset.deskPane;if(id&&id!==L.s.focus)focusPane(L,id);}
 }

 // ---------------------------------------------------------------- presses in the desk
 // (the shell's own parts only: what K draws inside a pane body may use any class, so nothing in .kind is ours)
 const isDivider=(L,n)=>!!n?.classList?.contains('divider')&&n.parentNode===L.layer;
 const isTitle=n=>n?.dataset?.act==='title'&&!!n.parentNode?.classList?.contains('tag');
 const isBar=(L,n)=>!!n?.classList?.contains('tray')&&n.parentNode===L.layer||!!n?.classList?.contains('tag')&&!!n.parentNode?.classList?.contains('sheet');
 const inKind=path=>path.some(n=>n?.classList?.contains('kind'));
 function press(L,event){
  const path=event.composedPath();
  const sheet=path.find(n=>n?.dataset?.deskPane&&n.classList?.contains('sheet'));
  if(L.tray&&!path.includes(L.tray.el)&&!path.some(n=>n?.dataset?.act===L.tray.opener))closeTray(L,{restore:false});
  const div=path.find(n=>isDivider(L,n));
  if(div&&event.button===0){dividerDown(L,event,div);return;}
  const title=path.find(isTitle);
  if(title&&event.button===0)titleDown(L,event,title.dataset.pane);
  // (a press on a tag's control focuses its pane at the click, not now: a repaint between the press and the click would
  //  take the button from under the pointer, and the click would land on the tag with no act)
  const ctl=!title&&!inKind(path)?path.find(n=>n?.dataset?.act&&n.dataset.pane&&n.parentNode?.classList?.contains('tag')):null;
  L.downAct=ctl?{act:ctl.dataset.act,pane:ctl.dataset.pane,t:Date.now(),el:ctl}:null;
  if(ctl)return;
  if(sheet&&sheet.dataset.deskPane!==L.s?.focus)focusPane(L,sheet.dataset.deskPane);
 }
 // a control written again between its press and its release gets no click from the browser (none is sent once the
 // pressed node has left the page): the release over the same control, as it is drawn now, is that click. A mouse or
 // a pen only: a finger's click is made at the lift, on what is there then
 function release(L,event){
  const down=L.downAct;
  if(!down?.el||down.el.isConnected||event.button!==0||event.pointerType==='touch')return;
  L.downAct=null;
  if(Date.now()-down.t>=1500)return;
  const b=event.composedPath().find(n=>n?.dataset?.act===down.act&&n.dataset.pane===down.pane&&n.parentNode?.classList?.contains('tag'));
  if(!b)return;
  L.upAct={act:down.act,pane:down.pane,t:Date.now()};
  act(L,null,{b,down});
 }
 function act(L,event,again=null){
  const path=again?[again.b]:event.composedPath();if(inKind(path))return;
  let b=path.find(n=>n?.dataset?.act);
  // (should a browser send a click after such a release all the same: the release already did it)
  if(!again){const up=L.upAct;L.upAct=null;if(up&&b&&Date.now()-up.t<300&&b.dataset.act===up.act&&b.dataset.pane===up.pane)return;}
  // the pressed control was drawn again before its click (fonts, a title from the pane): the same control, drawn now
  const down=again?again.down:L.downAct;L.downAct=null;
  if(!b&&down&&Date.now()-down.t<1500){const P=L.panes.get(down.pane);b=P?.tag.querySelector('[data-act="'+cssId(down.act)+'"][data-pane="'+cssId(down.pane)+'"]')||null;}
  if(!b||b.getAttribute('aria-disabled')==='true')return;
  const id=b.dataset.pane,a=b.dataset.act;
  if(L.justDragged){L.justDragged=false;if(a==='title')return;}
  if(down&&id&&down.pane===id&&L.s?.focus!==id&&a!=='close'&&paneOf(L,id)){
   focusPane(L,id);
   if(!b.isConnected)b=L.panes.get(id)?.tag.querySelector('[data-act="'+cssId(a)+'"][data-pane="'+cssId(id)+'"]')||b;
  }
  switch(a){
   case 'home':return homePress(L);
   // (Leave Split from the card: the tab keeps the page of the side whose Split was pressed)
   case 'leave':{const from=L.tray?.type==='split'&&paneOf(L,L.tray.from)?L.tray.from:L.s.focus;closeTray(L,{restore:false});return void leaveFrom(L,from);}
   case 'add-side':return void addSide(L);
   case 'swap-sides':return void swapSide(L);
   case 'title':return focusPane(L,id,{keys:false});
   case 'show':return showPane(L,id);
   case 'back':return goBack(L,id);
   case 'face':return pressFace(L,id,'face');
   case 'tools':return pressFace(L,id,'tools');
   case 'pin':return togglePin(L,id);
   case 'wide':return wideOf(L,id);
   case 'all-panes':return allPanes(L);
   case 'close':return closePane(L,id);
   case 'more':return L.tray?.type==='more'?closeTray(L):moreMenu(L,id,b);
   case 'unclip':L.clips=L.clips.filter(c=>!(c.lead===b.dataset.lead&&c.follower===b.dataset.follower));closeTray(L);schedulePaint(L);return;
   case 'open-tab':{const pane=paneOf(L,id);if(pane)openTab(pane.url);return;}
   case 'reading':{const pane=paneOf(L,id);if(pane)toContent(L,id,{kind:'reading',url:pane.url,title:pane.title},{push:false});return;}
   case 'preset':return applyPreset(L,b.dataset.preset);
   case 'confirm-yes':{const fn=L.tray?.yes;closeTray(L);fn?.();return;}
   case 'confirm-no':closeTray(L);return;
   case 'more-item':{const target=b.dataset.item;closeTray(L);const fake={dataset:{act:target,pane:id},getAttribute:()=>null};act(L,{composedPath:()=>[fake]});return;}
  }
 }
 function homePress(L){
  const r=M().homeAction(L.s,L.extra,busySet(L),{refused:L.framing==='refused',tabIsHome:tabIsHome()});
  if(r.action==='focus'){if(L.s.wide&&L.s.focus!==r.pane)L.s=Lay().unmaximise(L.s);focusPane(L,r.pane,{keys:true});paint(L);}
  else if(r.action==='open')openPane(L,{kind:'home',url:'/?reserve=open',title:'Home'},{beside:L.s.focus,focus:true});
  else if(r.action==='replace'){toContent(L,r.pane,{kind:'home',url:'/?reserve=open',title:'Home'},{push:true});focusPane(L,r.pane,{keys:true});}
  else if(r.action==='navigate')void leaveTo(L,'/');
 }
 function goBack(L,id){
  const ex=L.extra[id]||{},list=(ex.back||[]).filter(b=>b&&safe(b.url)),last=list.pop();
  if(!last){if(ex.ruleT){closePane(L,id);focusPane(L,tabId(L),{keys:true});}return;}
  // (yes: the page goes for good, so Canvas's own question about leaving it is not asked on top)
  const P=L.panes.get(id);if(pageBusy(L,id)){askTurn(L,id,{anchor:P.tag.querySelector('[data-act="back"]')},()=>{destroyBody(L,P);goBack(L,id);});return;}
  ex.back=list;
  // (an assignment's own page on the list comes back as itself, by way of its reading view: framed as a plain page the
  //  gate would stop it, it would show as a sheet and go on the list again, and Back would never get past it)
  const hand=last.kind==='page'&&!!placed(last.url)?.assignment&&!placed(last.url)?.odd;
  // (a PDF comes back with its file, kept on the list or read from its address; with neither, as its Canvas page)
  if(last.kind==='pdf'){toContent(L,id,M().backContent(last)||{kind:'page',url:last.url,title:last.title||''},{push:false});return;}
  toContent(L,id,{kind:hand?'reading':last.kind,url:last.url,title:last.title||'',...(hand?{auto:true}:{})},{push:false});
 }
 // Keep: this side keeps its page; what is pressed in it opens in the next side (a framed page hears where its links go
 // now; Home and the tab's own side are asked at each press)
 function togglePin(L,id){
  const ex=L.extra[id]=L.extra[id]||{};if(ex.pin)delete ex.pin;else ex.pin=true;
  const P=L.panes.get(id);if(P?.frame&&P.hello)try{L.bus.send(id,'chd-shell-settings',{links:linksOf(L,id)});}catch{}
  paint(L);
 }
 function wideOf(L,id){if(!L.s)return;L.s=Lay().maximise(L.s,id);paint(L);}
 function allPanes(L){if(!L.s||L.fit?.under)return;L.s=Lay().unmaximise(L.s);paint(L);}
 function even(L,divider){const node=String(divider||'').split('|')[0];L.s=Lay().equalise(L.s,node||undefined);paint(L);}
 function applyPreset(L,name){
  closeTray(L);
  // (a place the layout adds gets a second Canvas Harness, as Add a side gives)
  const before=L.s,next=Lay().preset(before,name,{fill:engineContent(sideContent(L))});if(next===before)return;
  for(const p of next.panes)if(!before.panes.some(q=>q.id===p.id)){L.extra[p.id]={};}
  L.s=next;paint(L);
 }
 // read: the reader already agreed (its own close asked, or its onClose)
 function closePane(L,id,{confirmed=false,read=false}={}){
  if(!L.s||L.extra[id]?.tab||!paneOf(L,id))return;
  const P=L.panes.get(id);
  if(isBusy(L,id)&&!confirmed){confirmTray(L,P?.tag.querySelector('[data-act="close"]')||P?.tag,{list:[id],yes:'Close',no:'Keep',onYes:()=>closePane(L,id,{confirmed:true})});return;}
  // a PDF reader closes itself first (it may keep its place or ask about its own notes): false keeps the pane
  if(!read&&P?.bodyKind==='pdf'&&typeof P.handle?.close==='function'){
   const handle=P.handle;
   Promise.resolve().then(()=>handle.close()).then(ok=>{if(ok!==false&&L.s&&L.panes.get(id)?.handle===handle)closePane(L,id,{confirmed:true,read:true});},()=>{});
   return;
  }
  // (the last side beside the page: it leaves as Leave Split's does)
  if(L.s.panes.length<=2){endDesk(L,{clear:true,away:true});return;}
  dropRec(L,id);
  L.s=M().closeSide(L.s,L.extra,id);delete L.extra[id];L.clips=M().dropClips(L.clips,id);
  paint(L);
 }

 // ---------------------------------------------------------------- Open live (spec §3.5)
 function liveOf(L,id){
  const panes=L.s.panes.map(p=>({id:p.id,live:!!L.extra[p.id]?.live,framed:!!L.panes.get(p.id)?.frame,busy:isBusy(L,p.id),key:liveKey(p)}));
  return M().liveDecision({id,panes,tabLive:kindOf(here())==='assignment',key:liveKey(paneOf(L,id)),tabKey:PathOf()?.assignmentOf?.(here())||''});
 }
 // the reading view's first button: "Open live" when this would go live in the pane, else "Open in tab"
 // (never for a quiz, an outside tool or New Quizzes: the reading view says so, liveOff, from the assignment it read; and
 //  only once it read this address and allowed it, liveOn: a read that failed or never came grants nothing)
 const noLive=(L,id)=>{const pane=paneOf(L,id),ex=L.extra[id];return !pane||ex?.noLive===pane.url||ex?.liveOk!==pane.url;};
 const canLive=(L,id)=>!!L.s&&!!paneOf(L,id)&&L.framing!=='refused'&&!noLive(L,id)&&!!liveKey(paneOf(L,id))&&liveOf(L,id).action!=='tab';
 // A pressed assignment goes on to its real page by itself, once its reading view has read it and allowed it (a
 // press on an assignment brings its page, not a sheet that asks for a second press). The sheet
 // stays where Open live would not go live in the pane: a quiz, an outside tool, New Quizzes, a hand-in under way in
 // another pane, a Canvas that refuses frames. Asked for only by a press or a pick: contentFor marks those auto. Never by the
 // strip's Reading view, a saved desk coming back, or a page the gate stopped.
 // It never takes a page away from another side: where Open live would swap (the same assignment is live in another
 // pane), the sheet stays and the swap waits for the student's own press.
 function autoLive(L,id,url){
  root.setTimeout(()=>{
    if(L.dead||!L.s)return;
    const pane=paneOf(L,id);
    if(pane&&pane.kind==='reading'&&pane.url===url&&canLive(L,id)&&liveOf(L,id).action==='live')openLive(L,id);
  },0);
 }
 function openLive(L,id){
  const pane=paneOf(L,id);if(!pane)return;
  const url=pane.url;
  if(L.framing==='refused'||noLive(L,id)||!liveKey(pane)){openTab(url);return;}
  const d=liveOf(L,id);
  if(d.action==='tab'){openTab(url);return;}
  if(d.action==='swap'){const other=paneOf(L,d.demote);delete L.extra[d.demote].live;toContent(L,d.demote,{kind:'reading',url:other.url,title:other.title},{push:false});}
  const ex=L.extra[id]=L.extra[id]||{};
  const P=L.panes.get(id);destroyBody(L,P);
  L.s=Lay().replace(L.s,id,{kind:'page',url,title:pane.title});ex.live=true;
  paint(L);
 }

 // ---------------------------------------------------------------- trays (spec D5)
 // restore: the keyboard goes back where it was (Escape, a choice); a press elsewhere keeps its own focus
 function closeTray(L,{restore=true}={}){
  if(!L.tray)return;const t=L.tray;L.tray=null;
  t.el.remove();
  if(t.type==='split')L.cardShut={from:t.from,t:Date.now()};
  if(restore)try{if(t.return?.isConnected)t.return.focus({preventScroll:true});}catch{}
 }
 function openTray(L,type,anchor,inner,{opener='',onKeys=null,cls='',vars=null}={}){
  closeTray(L);
  const el=doc.createElement('div');el.className='tray'+(cls?' '+cls:'');el.dataset.tray=type;el.setAttribute('role',type==='confirm'?'alertdialog':'menu');el.innerHTML=inner;
  for(const [k,v] of Object.entries(vars||{}))if(v!=null)el.style.setProperty(k,v);
  L.layer.append(el);
  const a=anchor?.getBoundingClientRect?.()||{left:L.box.l+8,bottom:L.box.t+SIZE.strip,top:L.box.t,right:L.box.l+8};
  const r=el.getBoundingClientRect(),W=L.box.W,H=L.box.H;
  let x=Math.min(Math.max(6,a.left),W-r.width-8),y=a.bottom+6;if(y+r.height>H-6)y=Math.max(6,a.top-r.height-6);
  Object.assign(el.style,{left:x+'px',top:y+'px'});
  L.tray={type,el,opener,return:L.shadow.activeElement};
  if(motionOn())try{el.animate([{opacity:0,transform:'translateY(-6px)'},{opacity:1,transform:'none'}],{duration:140,easing:'cubic-bezier(.2,.65,.3,1)'});}catch{}
  el.querySelector('button:not([aria-disabled=true])')?.focus({preventScroll:true});
  return el;
 }
 // ---------------------------------------------------------------- Split's card and Add a side
 // Split's card hangs under the Split button that was pressed, in any side's bar (rect: that button in the window), drawn
 // in the paper and ink of that side: Add a side, the layouts as small drawings (each only where it shows every side),
 // Leave Split. A second press on the same Split closes it.
 const SIDE_LAYOUTS=Object.freeze({side:'layout-side-by-side',three:'layout-three-columns',stack:'layout-stacked'});
 function sideContent(L){const w=splitWith(L);return w.kind==='picker'?{kind:'picker',url:'',title:'Picker'}:{kind:'home',url:w.path,title:'Home'};}
 // the desk with one more side, or null when none would show: a row of sides gets one more column at the right, all
 // even; any other arrangement, where Add page put a Picker
 function planSide(L){
  if(!L.s||!Lay().canOpen(L.s))return null;
  const base=L.s.wide?Lay().unmaximise(L.s):L.s,desk=deskOf(L),c=engineContent(sideContent(L));
  const shows=s=>{if(!s||s===base)return null;const f=M().fitDesk(s,L.extra,desk);return f.fits&&!f.under&&!f.wide&&f.panes.length===s.panes.length?s:null;};
  if(base.root?.t==='row'||base.root?.t==='slot'){const o=Lay().open(base,null,'right',c,{focus:false});const s=o!==base?shows(Lay().equalise(o)):null;if(s)return s;}
  // (the side with the focus first, then the others: the control stands whichever side was pressed last)
  for(const at of new Set([base.focus,...base.panes.map(p=>p.id)])){
   const place=M().placeFor(base,L.extra,at,c,desk,{order:M().addPageOrder(cellOf(L,at))});
   if(place.side&&place.side!=='tab'){const s=shows(Lay().open(base,at,place.side,c,{share:place.share,focus:false}));if(s)return s;}
  }
  return null;
 }
 function sideFits(L){return !!planSide(L);}
 function addSide(L){
  if(L.tray)closeTray(L,{restore:false});
  const next=planSide(L);if(!next)return false;
  const id=next.panes.find(p=>!L.s.panes.some(q=>q.id===p.id))?.id;if(!id)return false;
  L.s=Lay().focus(next,id);L.extra[id]={};paint(L);focusContent(L,id);
  return true;
 }
 // Swap (the card): the side its Split was pressed in trades places with the one after it, the last with the one before.
 // Both keep what they show and their widths; the same trade as a strap dropped on another side, for a press or a key.
 function neighbour(L,from){
  if(L.s?.wide||!L.fit||L.fit.wide)return null;
  const row=[...L.fit.panes].sort((a,b)=>a.y-b.y||a.x-b.x),i=row.findIndex(p=>p.id===(paneOf(L,from)?from:L.s.focus));
  const other=i<0?null:row[i+1]||row[i-1];return other?{id:row[i].id,other:other.id}:null;
 }
 function swapSide(L){
  const n=neighbour(L,L.tray?.type==='split'?L.tray.from:L.s?.focus);if(L.tray)closeTray(L,{restore:false});if(!n)return false;
  const next=Lay().swap(L.s,n.id,n.other);if(next===L.s)return false;
  L.s=Lay().focus(next,n.id);paint(L);focusContent(L,n.id);return true;
 }
 function splitCard(L,rect,from){
  if(!L.s||!rect)return;
  if(L.tray?.type==='split'&&L.tray.from===from){closeTray(L);return;}
  // (a press in a side first takes the focus there, which shuts an open card: that press was to shut it)
  if(L.cardShut&&L.cardShut.from===from&&Date.now()-L.cardShut.t<450){L.cardShut=null;return;}
  const look=L.looks.get(from)||L.looks.get(tabId(L))||{card:'#FFFDF8',cardInk:'#2B2A27',dark:false},desk=deskOf(L);
  const now=new Map(M().presetsFit(L.s,L.extra,desk).map(p=>[p.name,!!p.current]));
  const pics=Object.keys(SIDE_LAYOUTS).map(name=>{
   const next=Lay().preset(L.s,name,{fill:engineContent(sideContent(L))}),f=next?.root?M().fitDesk(next,L.extra,desk):null;
   return {name,current:now.get(name)===true,fits:!!f&&f.fits&&!f.under&&f.panes.length===next.panes.length};
  }).filter(p=>p.fits||p.current);
  const pic=p=>
    '<button type="button" class="pic" data-act="preset" data-preset="'+
      p.name+
      '" role="menuitemradio" aria-checked="'+
      p.current+
      '" aria-pressed="'+
      p.current+
      '">'+
      draw(SIDE_LAYOUTS[p.name],p.current)+
      '<span>'+
      E(nameOf(SIDE_LAYOUTS[p.name]))+
      '</span></button>';
  const item=(act,art)=>'<button type="button" class="ctl" role="menuitem" data-act="'+act+'">'+draw(art)+'<span>'+E(nameOf(art))+'</span></button>';
  const top=(sideFits(L)?item('add-side','add-page'):'')+(neighbour(L,from)?item('swap-sides','swap'):'');
  const inner=(top?'<div class="row">'+top+'</div>':'')+(pics.length>1?'<div class="row pics">'+pics.map(pic).join('')+'</div>':'')+'<div class="row">'+item('leave','leave')+'</div>';
  const box={left:rect.left,top:rect.top,right:rect.right??rect.left+rect.width,bottom:rect.bottom??rect.top+rect.height};
  openTray(L,'split',{getBoundingClientRect:()=>box},inner,{opener:'split',cls:'card',vars:{'--card-paper':look.card,'--card-ink':look.cardInk}});
  if(look.dark||night(look.card))L.tray.el.dataset.dark='';
  L.tray.from=from;L.tray.el.setAttribute('aria-label',nameOf('split'));
 }
 // Make it yours pressed in a side: the tab's one studio, opened by the tab's own Home (the side shows it only then)
 function openStudio(L){
  if(!tabIsHome())return;
  if(L.tray)closeTray(L,{restore:false});
  try{homeHost()?.shadowRoot?.querySelector('.rd-toolbar [data-rd-action="settings"]')?.click();}catch{}
 }
 function moreMenu(L,id,anchor){
  const P=L.panes.get(id);if(!P)return;
  const ex=L.extra[id]||{},wide=!!L.fit?.wide;
  const items=(P.tag.dataset.more||'').split(' ').filter(Boolean).map(k=>{
   const act=k==='wide'&&wide?'all-panes':k==='add'?'add-side':k.startsWith('face:')?'face':k,art=k==='add'?'add-page':k.startsWith('face:')?k.slice(5):act;
   const pressed=k==='pin'?!!ex.pin:null;
   return '<button type="button" class="ctl" role="menuitem" data-act="more-item" data-item="'+
     act+
     '" data-pane="'+
     E(id)+
     '"'+
     (pressed!=null?' aria-pressed="'+pressed+'"':'')+
     '>'+
     draw(art,!!pressed)+
     '<span>'+
     E(nameOf(art))+
     '</span></button>';
  });
  openTray(L,'more',anchor,'<div class="row" style="flex-direction:column;align-items:stretch">'+items.join('')+'</div>',{opener:'more'});
 }
 // A press that puts another page where something is typed and not sent: asked first, as Close asks. `to`: the page it
 // goes to; a side that is there already (Canvas's own routing) has nothing left to ask about.
 function askTurn(L,id,{to='',anchor=null},go){
  const P=L.panes.get(id);let at='';try{at=pathOf(P.frame.contentWindow.location.href)||'';}catch{}
  if(!M().turnAsks({busy:pageBusy(L,id),at,to})){go();return;}
  confirmTray(L,anchor||P?.tag,{list:[id],yes:'Leave page',no:'Stay',onYes:()=>{if(L.s&&paneOf(L,id))go();}});
 }
 // Leave and Close ask first when typing would be lost: each busy pane, then the clay word and the quiet one
 function confirmTray(L,anchor,{list,yes,no,onYes}){
  const rows=list.map(id=>{const pane=paneOf(L,id);return '<div>'+draw('typing')+'<span>'+E(titleOf(L,pane))+'</span></div>';}).join('');
  openTray(L,'confirm',anchor,'<div class="busy-list">'+rows+'</div><div class="row"><button type="button" class="btn clay" data-act="confirm-yes">'+E(yes)+'</button><button type="button" class="btn" data-act="confirm-no">'+E(no)+'</button></div>',{opener:'confirm'});
  L.tray.yes=onYes;
 }
 // ---------------------------------------------------------------- dividers (spec §3.4)
 // (the PDF view's divider: a drag resizes, a double press evens the sides, the arrow keys resize, Enter
 // evens; no tray)
 // The strap follows the hand on every frame and stops where the sides' smallest sizes stop it; the pages are laid out again
 // when the hand rests (GLIDE_REST) or lets go. Two whole pages laid out for each step of the hand held the strap at 5
 // frames a second. Between the edge the pages are laid to and the strap lies the paper of the side that grows.
 const GLIDE_REST=140;
 function glide(L,div){
  const id=div.dataset.divider,x=div.dataset.axis!=='y',desk=deskOf(L),at0=L.fit?.dividers.find(d=>d.id===id);
  if(!at0)return null;
  const place=fit=>{const d=fit?.dividers.find(d=>d.id===id);return d?(x?d.x:d.y):null;},thick=x?at0.w:at0.h,from=place(L.fit);
  let laid=from,pos=from,delta=0,want=L.s,last=0,wait=0,over=false,mat=null;
  // the paper of the side whose edge the pages are laid to (before: the side left of or above the strap)
  const paperOf=before=>{
   const near=p=>Math.abs(x?(before?p.x+p.w-laid:p.x-laid-thick):(before?p.y+p.h-laid:p.y-laid-thick))<=3;
   const meet=p=>x?Math.min(p.y+p.h,at0.y+at0.h)-Math.max(p.y,at0.y):Math.min(p.x+p.w,at0.x+at0.w)-Math.max(p.x,at0.x);
   const p=L.fit.panes.filter(near).sort((a,b)=>meet(b)-meet(a))[0];
   return p&&L.panes.get(p.id)?.sheet.style.getPropertyValue('--side-paper')||'var(--desk-paper,#FAF9F5)';
  };
  const cover=()=>{
   const d=pos-laid;
   if(!d||over){mat?.remove();mat=null;return;}
   if(!mat){mat=doc.createElement('div');mat.className='mat';mat.setAttribute('aria-hidden','true');L.layer.append(mat);}
   const a=d>0?laid:pos+thick/2,b=d>0?pos+thick/2:laid+thick,l=L.box.l,t=L.box.t+SIZE.strip;
   Object.assign(mat.style,x?{left:(l+a)+'px',top:(t+at0.y)+'px',width:(b-a)+'px',height:at0.h+'px'}:{left:(l+at0.x)+'px',top:(t+a)+'px',width:at0.w+'px',height:(b-a)+'px'});
   const paper=paperOf(d>0);if(mat.paper!==paper){mat.paper=paper;mat.style.background=paper;}
  };
  // (from the desk as it stands now: a side that opened another page meanwhile keeps it)
  const draw=()=>{
   if(over||!L.s)return;
   const next=M().resizeDesk(L.s,L.extra,id,from+delta-laid,desk),at=next===L.s?laid:place(M().fitDesk(next,L.extra,desk));
   if(at==null)return;
   want=next;if(at===pos)return;
   pos=at;div.style.transform=x?'translateX('+(pos-from)+'px)':'translateY('+(pos-from)+'px)';cover();
  };
  const lay=()=>{
   if(over||!L.s)return;
   draw();if(pos===laid)return;
   L.s=want;paint(L);const at=place(L.fit);laid=at==null?pos:at;pos=laid;want=L.s;
   div.style.transform=x?'translateX('+(pos-from)+'px)':'translateY('+(pos-from)+'px)';cover();
  };
  const rest=()=>{wait=0;if(over)return;const left=last+GLIDE_REST-Date.now();if(left>0)wait=timer(L,rest,left);else lay();};
  const stop=()=>{over=true;untimer(L,wait);wait=0;cover();L.sizing=null;L.layer?.classList.remove('sizing','y');div.style.transform='';};
  closeTray(L,{restore:false});L.sizing={id};L.layer.classList.add('sizing');L.layer.classList.toggle('y',!x);
  return {
   at:()=>pos-from,
   // (a hand that only trembles is at rest)
   move(to,now){if(over)return;if(!last||Math.abs(to-delta)>1)last=Date.now();delta=to;if(now)draw();else raf(L,'resize',draw);if(!wait)wait=timer(L,rest,GLIDE_REST);},
   // (a frame still due after the desk ended lays nothing: it would bring an ended desk's layout back)
   done(){if(over)return;draw();const next=want;stop();if(!L.s)return;L.s=next;paint(L);scheduleSave(L);},
   stop(){if(!over)stop();}
  };
 }
 function dividerDown(L,event,div){
  event.preventDefault();
  const axis=div.dataset.axis,start=axis==='x'?event.clientX:event.clientY;
  let g=null;
  // (the pointer stays with the divider, and frames take no events while it is down, so a fast move over a frame is kept)
  try{div.setPointerCapture(event.pointerId);}catch{}
  div.focus?.({preventScroll:true});// (a press takes the keys too: the arrows then move the strap, Enter evens)
  L.layer.classList.add('pressing');
  const move=e=>{
   const delta=Math.round((axis==='x'?e.clientX:e.clientY)-start);
   if(!g&&(Math.abs(delta)<4||!(g=glide(L,div))))return;
   g.move(delta);
  };
  const off=()=>{
   L.drags.delete(quit);root.removeEventListener('pointermove',move,true);root.removeEventListener('pointerup',up,true);root.removeEventListener('pointercancel',up,true);
   try{div.releasePointerCapture(event.pointerId);}catch{}
   L.layer?.classList.remove('pressing');
  };
  const quit=()=>{off();g?.stop();};
  // (the PDF view's divider: a press without a move does nothing; a double press evens the sides)
  const up=()=>{off();g?.done();};
  L.drags.add(quit);root.addEventListener('pointermove',move,true);root.addEventListener('pointerup',up,true);root.addEventListener('pointercancel',up,true);
 }
 // an arrow key held down glides the strap as the hand does; the pages are laid out when the key is let go
 function keyGlide(L,div){
  const g=glide(L,div);if(!g)return null;
  const off=()=>{L.drags.delete(quit);root.removeEventListener('keyup',end,true);div.removeEventListener('blur',end);if(L.keyGlide?.div===div)L.keyGlide=null;};
  const quit=()=>{off();g.stop();},end=()=>{off();g.done();};
  L.drags.add(quit);root.addEventListener('keyup',end,true);div.addEventListener('blur',end);
  return L.keyGlide={div,g};
 }
 function dividerKey(L,event,div){
  const id=div.dataset.divider,axis=div.dataset.axis,step=event.shiftKey?72:24;
  const back=axis==='x'?'ArrowLeft':'ArrowUp',fwd=axis==='x'?'ArrowRight':'ArrowDown';
  let delta=0;
  if(event.key===back||event.key===(axis==='x'?'ArrowUp':'ArrowLeft'))delta=-step;
  else if(event.key===fwd||event.key===(axis==='x'?'ArrowDown':'ArrowRight'))delta=step;
  else if(event.key==='Home')delta=-100000;else if(event.key==='End')delta=100000;
  else if(event.key==='Enter'||event.key===' '){event.preventDefault();even(L,id);L.layer.querySelector('.divider[data-divider="'+cssId(id)+'"]')?.focus({preventScroll:true});return;}
  else return;
  event.preventDefault();
  if(event.repeat||L.keyGlide){const k=L.keyGlide?.div===div?L.keyGlide:keyGlide(L,div);if(k){k.g.move(k.g.at()+delta,true);return;}}
  const next=M().resizeDesk(L.s,L.extra,id,delta,{...deskOf(L)});
  if(next!==L.s){L.s=next;paint(L);L.layer.querySelector('.divider[data-divider="'+cssId(id)+'"]')?.focus({preventScroll:true});}
 }
 function cssId(v){return root.CSS?.escape?root.CSS.escape(v):String(v).replace(/["\\]/g,'\\$&');}

 // ---------------------------------------------------------------- drag a tag to a place (spec §3.4, D6)
 function titleDown(L,event,id){
  const sx=event.clientX,sy=event.clientY;let lifted=false;
  const el=event.composedPath().find(isTitle);try{el?.setPointerCapture(event.pointerId);}catch{}
  L.layer.classList.add('pressing');
  const hold=timer(L,()=>{if(!lifted){lifted=true;lift(L,id,{x:sx,y:sy});}},180);
  const move=e=>{
   if(!lifted&&Math.hypot(e.clientX-sx,e.clientY-sy)>=4){lifted=true;untimer(L,hold);lift(L,id,{x:e.clientX,y:e.clientY});}
   if(lifted)heldMove(L,e.clientX,e.clientY);
  };
  const off=()=>{
    L.drags.delete(cancel);
    untimer(L,hold);
    root.removeEventListener('pointermove',move,true);
    root.removeEventListener('pointerup',up,true);
    root.removeEventListener('pointercancel',cancel,true);
   try{el?.releasePointerCapture(event.pointerId);}catch{}L.layer?.classList.remove('pressing');};
  const up=()=>{off();if(lifted){L.justDragged=true;timer(L,()=>{L.justDragged=false;},0);drop(L);}};
  // (also the drag's end when the desk ends under it: the tag is set down where it was)
  const cancel=()=>{off();if(lifted)setDown(L,false);};
  L.drags.add(cancel);root.addEventListener('pointermove',move,true);root.addEventListener('pointerup',up,true);root.addEventListener('pointercancel',cancel,true);
 }
 function lift(L,id,at,{keys=false}={}){
  if(!L.s||L.held||!paneOf(L,id))return;
  closeTray(L);
  const zones=M().zones(L.s,L.extra,id,deskOf(L),L.fit);
  const P=L.panes.get(id),pane=paneOf(L,id);
  const ghost=doc.createElement('div');ghost.className='held-tag';ghost.innerHTML='<span>'+E(titleOf(L,pane))+'</span>';L.layer.append(ghost);
  const outline=doc.createElementNS('http://www.w3.org/2000/svg','svg');outline.setAttribute('class','place');outline.style.display='none';L.layer.append(outline);
  const label=doc.createElement('div');label.className='place-name';label.style.display='none';L.layer.append(label);
  L.held={id,zones,ghost,outline,label,zone:null,index:-1,keys};
  L.layer.classList.add('held');P.sheet.classList.add('lifted');
  const t=P.tag.querySelector('.title')?.getBoundingClientRect();
  heldMove(L,at?.x??(t?t.left+20:L.box.l+40),at?.y??(t?t.top+12:L.box.t+48));
  if(motionOn())
    try{
      ghost.animate(
        [{transform:'translate(0,0)',boxShadow:'0 0 0 rgb(43 42 39/0)'},{transform:'translate(0,-3px)',boxShadow:'3px 4px 0 rgb(43 42 39/.18)'}],
        {duration:120,fill:'forwards',easing:'cubic-bezier(.2,.65,.3,1)'});
    }catch{}
  if(keys&&zones.length)pickZone(L,0);
 }
 function heldMove(L,x,y){
  const H=L.held;if(!H)return;
  Object.assign(H.ghost.style,{left:(x-24)+'px',top:(y-12)+'px'});
  const z=M().zoneAt(H.zones,x-L.box.l,y-L.box.t-SIZE.strip);
  traceZone(L,z);
 }
 function pickZone(L,i){
   const H=L.held;
   if(!H||!H.zones.length)return;
   H.index=(i+H.zones.length)%H.zones.length;
   const z=H.zones[H.index];
   traceZone(L,z);
   const o=z.outline;
   Object.assign(H.ghost.style,{left:(L.box.l+o.x+12)+'px',top:(L.box.t+SIZE.strip+o.y+3)+'px'});
 }
 // the place a drop would make, ringed in the studio's drop-here gold, with its name on the title's paper tag (drawn
 // once for each place the pointer comes to, never on every move)
 function traceZone(L,z){
  const H=L.held;if(!H||H.zone===z)return;H.zone=z;
  if(!z){H.outline.style.display='none';H.label.style.display='none';return;}
  const o=z.outline,x=L.box.l+o.x+3,y=L.box.t+SIZE.strip+o.y+3,w=Math.max(8,o.w-6),h=Math.max(8,o.h-6);
  Object.assign(H.outline.style,{display:'block',left:x+'px',top:y+'px',width:w+'px',height:h+'px'});
  H.outline.setAttribute('viewBox','0 0 '+w+' '+h);
  const m=Math.min(6,w/4,h/4);H.outline.innerHTML='<path class="fb" d="'+ringPath(w,h,m,{dx:1.2,dy:1.4})+'"/><path class="fp" d="'+ringPath(w,h,m,{k:7,over:4})+'"/>';
  // (the name stands under the slot's tag row, clear of the title tag there; a short place keeps it 12 px in)
  H.label.textContent=z.name;Object.assign(H.label.style,{display:'block',left:(x+12)+'px',top:(y+Math.max(12,Math.min(SIZE.tag+6,h-36)))+'px'});
 }
 function drop(L){
  const H=L.held;if(!H)return;const z=H.zone;
  if(!z){setDown(L,false);return;}
  const before=L.s,next=z.op.fn==='swap'?Lay().swap(before,...z.op.args):Lay().move(before,...z.op.args);
  setDown(L,true);
  if(next!==before){L.s=Lay().focus(next,H.id);paint(L);focusContent(L,H.id);}
 }
 function setDown(L,placed){
  const H=L.held;if(!H)return;L.held=null;
  L.layer.classList.remove('held');L.panes.get(H.id)?.sheet.classList.remove('lifted');
  H.outline.remove();H.label.remove();
  const g=H.ghost;
  if(motionOn()&&!placed)try{const a=g.animate([{opacity:1},{opacity:0,transform:'translateY(2px)'}],{duration:140,easing:'cubic-bezier(.2,0,.4,1)'});a.onfinish=()=>g.remove();return;}catch{}
  g.remove();
 }

 // ---------------------------------------------------------------- keys (spec §3.4)
 const typingIn=event=>{const t=event.composedPath?.()[0];return !!t&&(t.isContentEditable===true||/^(?:INPUT|TEXTAREA|SELECT)$/.test(t.tagName||''));};
 function keyDown(L,event){
  if(event.defaultPrevented&&event.key!=='Escape')return;
  const B=Bus(),split=M()?.chordOf(B,'split'),next=M()?.chordOf(B,'next');
  if(!split)return;
  if(event.key==='Escape'&&L.s){
   // (an Escape that clears a field K draws, the Picker's search, is that field's own: K clears it and stops it there)
   const at=event.composedPath?.()||[],field=at[0];
   if(!L.held&&!L.tray&&L.host&&at.includes(L.host)&&inKind(at)&&/^(?:INPUT|TEXTAREA)$/.test(field?.tagName||'')&&String(field.value||'')!=='')return;
   if(L.held){event.preventDefault();event.stopPropagation();setDown(L,false);return;}
   if(L.tray){event.preventDefault();event.stopPropagation();closeTray(L);return;}
   if(L.s.wide&&!L.fit?.under){const p=event.composedPath?.()||[];if(p[0]?.closest?.('[role=dialog]'))return;event.preventDefault();allPanes(L);return;}
   return;
  }
  if(M().keyIs(event,split)){
   // (with the desk down the chord is left to a field that is being typed in: on a Mac Option+W is a letter)
   if(!L.s&&typingIn(event))return;
   event.preventDefault();event.stopPropagation();
   if(L.s)addSide(L);else void splitEnter(L);
   return;
  }
  if(L.s&&M().keyIs(event,next)){event.preventDefault();event.stopPropagation();nextPane(L);}
 }
 function nextPane(L){
  const shown=L.fit?.panes.map(p=>p.id)||[];
  const s=Lay().focusNext(L.s,{among:shown});if(s===L.s)return;
  L.s=s;paint(L);focusContent(L,s.focus);
 }
 // a key from a pane (forwarded by its gate)
 function paneKey(L,id,body){
  const B=Bus(),ev={key:body.key,alt:body.alt,ctrl:body.ctrl,meta:body.meta,shift:body.shift};
  if(body.key==='Escape'){if(L.tray)closeTray(L);else if(L.held)setDown(L,false);else if(L.s.wide&&!L.fit?.under)allPanes(L);return;}
  if(M().keyIs(ev,M().chordOf(B,'split'))){addSide(L);return;}
  if(M().keyIs(ev,M().chordOf(B,'next'))){nextPane(L);return;}
  if((body.ctrl||body.meta)&&String(body.key).toLowerCase()==='k'){
   try{doc.dispatchEvent(new KeyboardEvent('keydown',{key:'k',code:'KeyK',ctrlKey:!!body.ctrl,metaKey:!!body.meta,bubbles:true,cancelable:true}));}catch{}
  }
 }
 function keyInDesk(L,event){
  const path=event.composedPath();
  if(inKind(path)&&!L.held)return;
  const div=path.find(n=>isDivider(L,n));
  if(div&&path[0]===div){dividerKey(L,event,div);return;}
  if(L.held&&L.held.keys){
   if(event.key==='ArrowRight'||event.key==='ArrowDown'){event.preventDefault();pickZone(L,L.held.index+1);return;}
   if(event.key==='ArrowLeft'||event.key==='ArrowUp'){event.preventDefault();pickZone(L,L.held.index-1);return;}
   if(event.key==='Enter'){event.preventDefault();drop(L);return;}
  }
  const title=path.find(isTitle);
  if(title&&path[0]===title&&event.key===' '&&!L.held){event.preventDefault();lift(L,title.dataset.pane,null,{keys:true});return;}
  // roving focus along a tag or a tray row
  const bar=path.find(n=>isBar(L,n));
  if(bar&&(event.key==='ArrowRight'||event.key==='ArrowLeft')){
   const items=[...bar.querySelectorAll('button:not([aria-disabled=true])')],i=items.indexOf(path[0]);
   if(i>=0){
     event.preventDefault();
     const n=items[(i+(event.key==='ArrowRight'?1:-1)+items.length)%items.length];
     items.forEach(b=>{if(bar.classList.contains('tag'))b.tabIndex=b===n?0:-1;});
     n.focus();
   }
  }
 }

 // ---------------------------------------------------------------- Leave and the end of the desk (spec §3.4, §5)
 async function leaveFrom(L,id){
  if(!L.s)return false;
  const tab=tabId(L),pane=paneOf(L,id)||paneOf(L,tab);
  // (Leave from the tab pane, a Picker or a tools pane ends the desk where the tab is: only the other panes unload)
  const ends=pane.id===tab||pane.kind==='picker'||pane.kind==='tools';
  const list=M().leaveList({from:ends?tab:pane.id,tabId:tab,busy:busySet(L)});
  const go=()=>{
   if(ends){endDesk(L,{clear:true,away:true});return;}
   const info=L.extra[pane.id]?.info||{};
   const target=pane.kind==='pdf'?(info.path&&kindOf(info.path)==='file'?info.path:info.file?'/files/'+info.file:pane.url):pane.url;
   leaveTo(L,target,{confirmed:true});
  };
  if(list.length){const anchor=L.panes.get(pane.id)?.tag||null;confirmTray(L,anchor,{list,yes:nameOf('leave'),no:'Stay',onYes:go});return true;}
  go();return true;
 }
 // the tab goes to a page; the record is kept, marked left, so the browser's Back brings the desk back
 function leaveTo(L,path,{confirmed=false}={}){
  if(!confirmed){
    const list=M().leaveList({from:null,tabId:tabId(L),busy:busySet(L)});
    if(list.length){confirmTray(L,L.panes.get(L.s.focus)?.tag||null,{list,yes:nameOf('leave'),no:'Stay',onYes:()=>leaveTo(L,path,{confirmed:true})});return;}
  }
  if(!Bus()?.canvasPath?.(String(path||''),ORIGIN()))return;
  L.leftMark=true;saveNow(L,{left:true});
  // (the Leave confirm already asked: the page's own beforeunload prompt is not asked again)
  L.leaving=true;timer(L,()=>{L.leaving=false;},1500);
  root.location.assign(abs(path));
 }
 // the PDF view takes the page: the desk keeps its record and steps aside. Work in a pane, or a live hand-in, is asked
 // about first with Leave's own tray (Stay: the desk stays under the reader, not asked again while it is open). The tray
 // stands at the desk's left unless the reader is there (it covers the right, where Leave is).
 function pdfRoom(L){
  const yieldNow=()=>{if(!L.s||!pdfAsideOpen())return;saveNow(L);L.yielded=true;endDesk(L,{clear:false});};
  const list=M().yieldList({tabId:tabId(L),busy:busySet(L),live:L.s.panes.filter(p=>L.extra[p.id]?.live).map(p=>p.id)});
  if(!list.length){yieldNow();return;}
  if(L.pdfAsked)return;L.pdfAsked=true;
  const left=doc.getElementById('reserve-pdf-host')?.dataset?.place==='left';
  confirmTray(L,left?L.panes.get(tabId(L))?.tag||null:null,{list,yes:nameOf('leave'),no:'Stay',onYes:yieldNow});
  if(L.tray)L.tray.pdf=true;
 }
 // the sides and their divider as they stand, taken out of the desk's hands: they go no further than their own slide out.
 // Returns what starts it, or null (motion off, a page not in sight, a desk not drawn yet).
 function slideAway(L){
  const host=L.host,cells=L.fit?.panes||[],tab=cells.find(c=>L.extra[c.id]?.tab),sides=cells.filter(c=>c!==tab);
  if(!host?.animate||!tab||!sides.length||L.staged||doc.visibilityState==='hidden'||!root.requestAnimationFrame||!motionOn())return null;
  const {w,h}=L.box,right=Math.min(...sides.map(c=>c.x)),low=Math.min(...sides.map(c=>c.y));
  const way=c=>c.x>tab.x?'translateX('+(w-right+16)+'px)':c.x<tab.x?'translateX(-'+(c.x+c.w+16)+'px)':c.y>tab.y?'translateY('+(h-low+16)+'px)':'translateY(-'+(c.y+c.h+16)+'px)';
  const parts=[[L.panes.get(tab.id)?.sheet,'translateY(-100%)']];
  for(const c of sides){
   const P=L.panes.get(c.id);if(!P)continue;parts.push([P.sheet,way(c)]);
   // (its page stays in its sheet, and a cover still over it)
   if(P.frame){try{L.bus?.remove(P.id);}catch{}L.tokens.delete(P.token);P.frame=null;P.token='';}P.cover=null;
  }
  for(const el of L.layer.querySelectorAll('.divider'))parts.push([el,way(sides[0])]);
  const rail=L.layer.querySelector('.rail');if(rail)rail.hidden=true;
  host.id='chd-desk-away';host.inert=true;host.setAttribute('aria-hidden','true');
  const end=()=>host.remove();setTimeout(end,1500);L.away=end;
  return ()=>{for(const [el,to] of parts)try{el?.animate([{transform:'none'},{transform:to}],{duration:220,easing:'cubic-bezier(.4,0,.6,1)',fill:'forwards'});}catch{}setTimeout(end,220);};
 }
 function endDesk(L,{clear=true,away=false}={}){
  endDrags(L);if(!L.s&&!L.host)return;
  closeTray(L,{restore:false});if(L.held)setDown(L,false);
  const go=away?slideAway(L):null;
  for(const id of [...L.panes.keys()])dropRec(L,id,{stays:!!go});
  try{L.bus?.close();}catch{}L.bus=null;L.tokens.clear();
  if(!go)L.host?.remove();L.host=L.shadow=L.layer=null;
  for(const k of ['parkTimer','dialogTimer'])if(L[k]){clearInterval(L[k]);L.timers.delete(L[k]);L[k]=0;}
  L.dialog=false;L.entering=false;L.staged=false;L.covered=false;
  L.bodyWatch?.disconnect();L.bodyWatch=null;
  const h=html(),y=L.toTop&&(root.scrollY||0)<4?L.tabScroll0:root.scrollY||0;L.toTop=false;
  if(clear)try{root.sessionStorage.removeItem(M().STORE.record);}catch{}
  L.s=null;L.extra={};L.clips=[];L.fit=null;L.room=null;L.loading=null;L.lastRoom='';
  untimer(L,L.saveTimer);L.saveTimer=0;
  // the page, whole again: at once, or under the sides that are about to slide away (the press is answered first: the card shuts)
  const page=()=>{
  L.back=null;if(leftOf(h))putAtOnce();
  h.classList.remove('chd-desk','chd-desk-zoom','chd-desk-tight','chd-desk-measure','chd-desk-covered','chd-desk-dialog');
  for(const k of ['--desk-l','--desk-r','--desk-t','--desk-b','--desk-zoom'])h.style.removeProperty(k);
  for(const el of L.inerted)el.inert=false;L.inerted=[];
  if(L.menuFolded){doc.body?.classList.add('course-menu-expanded');L.menuFolded=false;}
  // (Split is down: the page's own floating buttons are back where they stand without it)
  for(const id of SIDE_HOSTS)doc.getElementById(id)?.removeAttribute?.('data-chd-side');L.faces.clear();
  releaseFixed(L);
  root.scrollTo?.({top:y,behavior:'instant'});
  L.lastChange='';tell('chd-desk-change',{active:false,panes:0,focus:null,wide:false});
  syncSplit(L);
  };
  if(!go){page();return;}
  L.back=page;const frames=(n,fn)=>root.requestAnimationFrame(()=>n>1?frames(n-1,fn):fn());
  frames(2,()=>{if(L.back===page)page();frames(2,()=>setTimeout(go,120));});
 }
 function resized(L){
  if(L.resizeQueued)return;L.resizeQueued=true;
  raf(L,'resize-measure',()=>{L.resizeQueued=false;if(L.s){measure(L);paint(L);}else syncSplit(L);});
 }

 // ---------------------------------------------------------------- the record (spec §5)
 function scheduleSave(L,ms){untimer(L,L.saveTimer);L.saveTimer=timer(L,()=>saveNow(L),ms??M().TIMES.save);}
 function saveNow(L,{left=false}={}){
  if(!L.s)return;
  untimer(L,L.saveTimer);L.saveTimer=0;
  const tab=tabId(L);if(tab){const ex=L.extra[tab]=L.extra[tab]||{tab:true};ex.scroll={x:Math.round(root.scrollX||0),y:Math.round(root.scrollY||0)};}
  const rec=M().makeRecord({s:L.s,extra:L.extra,clips:L.clips,tab:{path:here(),title:tabTitle()},framing:L.framing,left:left||L.leftMark===true,now:Date.now()});
  if(!rec)return;
  try{root.sessionStorage.setItem(M().STORE.record,JSON.stringify(rec));}catch{}
 }
 function navType(){try{return root.performance?.getEntriesByType?.('navigation')?.[0]?.type||'navigate';}catch{return 'navigate';}}
 function restore(L){
  if(L.s||!on('desk')||!M()||!Lay()||!Bus())return;
  L.back?.();
  let raw=null;try{raw=root.sessionStorage.getItem(M().STORE.record);}catch{}
  if(!raw)return;
  let rec=null;try{rec=JSON.parse(raw);}catch{}
  if(!M().shouldRestore(rec,{path:here(),now:Date.now(),navType:navType()})){
    if(rec&&Date.now()-Number(rec.t)>=M().TIMES.restore)try{root.sessionStorage.removeItem(M().STORE.record);}catch{}
    return;
  }
  const r=M().readRecord(rec,{origin:ORIGIN()});if(r.error){try{root.sessionStorage.removeItem(M().STORE.record);}catch{}return;}
  if(!canEnter(L))return;
  let s=r.state;const extra=r.extra;
  L.framing=r.framing==='refused'||framingCached()?'refused':'ok';
  if(L.framing==='refused')for(const p of s.panes)if(!extra[p.id]?.tab&&(p.kind==='page'&&!M().stillOf(p)||p.kind==='home')){s=Lay().close(s,p.id);delete extra[p.id];}
  if(s.panes.length<2)return;
  const tab=M().tabIdOf(s,extra),tp=s.panes.find(p=>p.id===tab);
  s=Lay().replace(s,tab,{...tp,kind:tabIsHome()?'home':'page',url:here(),title:tabTitle()});
  L.s=s;L.extra=extra;L.clips=M().keepClips(r.clips,s.panes.map(p=>p.id));L.leftMark=false;L.tabScroll0=root.scrollY||0;
  build(L);
  // shown panes load in focus recency under the caps; hidden ones start parked
  const fit=M().fitDesk(L.s,L.extra,deskOf(L)),shown=new Set(fit.panes.map(p=>p.id));
  for(const p of L.s.panes){if(extra[p.id]?.tab)continue;const P=paneRec(L,p.id);if(!shown.has(p.id)&&loadable(L,p)){P.bodyKind=p.kind==='pdf'?'pdf':'frame';P.state='parked';}}
  paint(L);
  const sc=extra[tab]?.scroll;if(sc)timer(L,()=>root.scrollTo({top:sc.y,left:sc.x,behavior:'instant'}),60);
  saveNow(L);
 }
 function snapshot(L){
  const clone=v=>v==null?v:JSON.parse(JSON.stringify(v));
  return {layout:clone(L.s),extra:clone(L.extra),clips:clone(L.clips),framing:L.framing,fit:clone(L.fit),busy:L.s?[...busySet(L)]:[],
   panes:L.s?L.s.panes.map(p=>{
     const P=L.panes.get(p.id);
     return {id:p.id,state:P?.state||'',body:P?.bodyKind||'',hello:!!P?.hello,shown:!!P?.shown,gate:P?.gate||''};
   }):[],level:level(),room:L.room?{...L.room.rect}:null};
 }

 // ---------------------------------------------------------------- the Split control (spec §2.2 D0)
 // (shown while Split is up too, pressed: a press opens Split's card under it, in every side's bar)
 function splitShown(L){return !!L.s||canEnter(L);}
 // (always drawn while the feature is on, so it can come back after Leave without Home drawing again; hidden by style,
 // since Home's .rd-button sets its own display)
 function splitHTML(L){
  if(L.dead||!on('desk'))return '';
  const show=splitShown(L),up=!!L.s;
  timer(L,()=>syncHomeSplit(L,splitShown(L)),0);
  return '<button type="button" class="rd-button rd-desk-split" data-desk-split aria-label="'+E(nameOf('split'))+'"'+(up?' aria-pressed="true"':'')+(show?'':' style="display:none"')+'><span'+(up?' data-on="true"':'')+' style="display:inline-grid;width:20px;height:20px;--mt-on:currentColor;--mt-ink:currentColor" aria-hidden="true">'+draw('split',up)+'</span><span>'+E(nameOf('split'))+'</span></button>';
 }
 // a press on a Split button of the tab's own page: Split, or its card while Split is up
 function splitPress(L,el){
  if(life!==L||L.dead)return;
  if(L.s){splitCard(L,el.getBoundingClientRect(),tabId(L));return;}
  if(canEnter(L))void splitEnter(L);
 }
 function mountSplit(L){
  if(L.split||tabIsHome()||root.location.pathname==='/'||handIn())return;
  const crumbs=doc.querySelector('.ic-app-nav-toggle-and-crumbs');if(!crumbs)return;
  const host=doc.createElement('reserve-desk-split'),shadow=host.attachShadow({mode:'open'});
  shadow.innerHTML='<style>'+CHIP_CSS+'</style><button type="button" class="chip" data-desk-split>'+draw('split')+'<span>'+E(nameOf('split'))+'</span></button>';
  shadow.addEventListener('click',()=>splitPress(L,host));
  const sw=doc.querySelector('reserve-page-switch');
  if(sw?.parentNode===crumbs)crumbs.insertBefore(host,sw);else crumbs.append(host);
  L.split=host;syncSplit(L);
 }
 function syncSplit(L){
  if(L.dead)return;
  const show=splitShown(L);
  if(L.split)L.split.hidden=!show;else if(!L.s&&doc.readyState!=='loading')mountSplit(L);
  syncHomeSplit(L,show);
 }
 // Home's toolbar draws the control itself (dashboard-view.js toolbarHTML); a press on it is heard here
 function syncHomeSplit(L,show=false){
  const r=homeHost()?.shadowRoot;if(!r)return;
  const up=!!L.s&&!L.dead;
  // (written only when it changes: an idle page writes nothing)
  for(const b of r.querySelectorAll('[data-desk-split]')){
   const d=show?'':'none';if(b.style.display!==d)b.style.display=d;
   // (Split off: the button exactly as without Split, no pressed state)
   if(up&&b.getAttribute('aria-pressed')!=='true')b.setAttribute('aria-pressed','true');else if(!up&&b.hasAttribute('aria-pressed'))b.removeAttribute('aria-pressed');
   const art=b.querySelector('span[aria-hidden]'),was=art?.dataset.on==='true';if(art&&was!==up){if(up)art.dataset.on='true';else delete art.dataset.on;art.innerHTML=draw('split',up);}
  }
  // (through the desk's own listeners, so the feature's stop takes it away; a later start wires its own)
  if(!L.homeWired&&!L.dead){
    L.homeWired=true;
    L.listen(r,'click',event=>{const b=event.composedPath().find(n=>n?.dataset&&'deskSplit' in n.dataset);if(b&&life===L){event.preventDefault();splitPress(L,b);}});
  }
 }

 // ---------------------------------------------------------------- the feature's lifecycle
 // (joined a task after loading, never while loading, so an add-on Edge ran before page start finds features.js when it
 // is used; on a hand-in page nothing may wait or listen while it loads, so it joins at once, as Open beside does there,
 // and start only arms the desk for Open beside's chips)
 const join=()=>{const features=F();if(!features?.early)return false;features.early('desk',start,stop);return true;};
 if(handIn())join();
 else setTimeout(()=>{if(!join()&&doc.readyState==='loading')doc.addEventListener('DOMContentLoaded',join,{once:true});},0);
})(globalThis);
