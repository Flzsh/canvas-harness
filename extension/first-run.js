/*! @preserve Canvas Harness original creator: Flzsh. Project: org.flzsh.canvas-harness. */
// The first run begins on the student's own Canvas page. The welcome page (and an install of a one-school build) leaves a note in
// this device's storage ("reserve:first-run"); the next visit to the dashboard finds it here, and only then is the
// studio's drawing brought into the page (the worker puts first-run-art.js, first-run-layout.js and first-run-studio.js in). Without the
// note this file does one storage read and nothing else (and offers "Make it yours" its studio, below).
//   ?reserve=welcome on the address (the tab an install opens) hides Canvas and the start-up cover at once, so the
//   studio is the first thing seen; the note still decides. first-run.css lets the page show again by itself after six
//   seconds if anything here fails.
(function(){
 'use strict';
 const KEY='reserve:first-run',MIN_W=640,MIN_H=440;
 const dashboard=()=>location.pathname==='/'||/^\/dashboard\/?$/.test(location.pathname);
 let top=false;try{top=window.top===window;}catch{}
 if(!top||globalThis.ReserveFirstRun||!dashboard()||globalThis.ReserveSite?.vanillaPage?.(location))return;
 const html=document.documentElement,api={state:'checking',note:null,KEY};
 globalThis.ReserveFirstRun=api;
 // "Make it yours" on Home opens in the same studio (studio-desk.js) where the window is large enough for it. The
 // settings panel is then built whole and kept out of sight (customize-ui.js reads `every`), and the studio's bench
 // stands for its controls. The panel's own controller (settings-dock.js) calls these:
 //   claim(box)  before the panel opens: true if the studio will be used (box: the workspace's root, marked for the styles)
 //   show(o)     after every draw of the open panel;   hide()  when the panel has closed
 // If the studio cannot come (too small a window, its files do not load, it fails), the panel opens as it always did.
 const S=api.settings={every:false,off:false,broken:false,loading:null,box:null,last:null,
  fits:()=>window.innerWidth>=1160&&window.innerHeight>=600,
  claim(box){
   if(S.broken||S.off||!box||api.state==='loading'||api.state==='on'||!S.fits()||!globalThis.chrome?.runtime?.sendMessage)return false;
   // (Split, desk-shell.js: the place in Home at the top of the side's view, noted here before Settings or the studio
   //  change the page, for the studio to put back when it closes, studio-desk.js)
   try{S.place=globalThis.ReserveMultitaskDesk?.active===true?S.note(box):null;}catch{S.place=null;}
   S.every=true;S.box=box;box.dataset.studio='on';return true;
  },
  // (the place: the first work row at the top of the side's room, in view, else the first of Home's parts there that
  //  scrolls with the page, else the innermost one across the room's top, as a long announcement, else what stands at
  //  the room's top; how far down its list it stands, the box it scrolls in, Home's workspace column on wider sides, else
  //  the page, and that box's scroll. With none of them, that scroll alone)
  place:null,
  boxOf:n=>{
    for(let e=n?.parentElement;e;e=e.parentElement){const cs=getComputedStyle(e);if(/auto|scroll/.test(cs.overflowY)&&e.scrollHeight>e.clientHeight+1)return e;}
    return null;
  },
  // (with the place, every work row's height, width, top and padding as the page stands now, at the side's width: on the
  //  close the rows are given these heights back without being drawn, studio-desk.js sizes)
  note(r){const p=S.spot(r);if(p&&r)try{p.rows=[...r.querySelectorAll('.rd-assignment[data-rd-key]')].map(n=>{const b=n.getBoundingClientRect(),cs=getComputedStyle(n);
   return {
     key:n.dataset.rdKey,
     h:b.height,
     w:b.width,
     top:b.top,
     pad:(parseFloat(cs.paddingTop)||0)+(parseFloat(cs.paddingBottom)||0)+(parseFloat(cs.borderTopWidth)||0)+(parseFloat(cs.borderBottomWidth)||0)
   };});}catch{}
   return p;},
  spot(r){const y=globalThis.ReserveMultitaskDesk?.tabRoom?.()?.y??0;if(!r)return null;
   const pin=n=>{
     const b=n.getBoundingClientRect(),up=n.parentElement;
     if(!up)return null;
     const box=S.boxOf(n);
     return {key:n.dataset.rdKey,n,rel:b.top-up.getBoundingClientRect().top,box,base:box?box.scrollTop:window.scrollY};
   },
    shown=n=>{
      const b=n.getBoundingClientRect();
      return b.height>0&&b.top>=y&&b.top<innerHeight;
    },free=n=>{for(let s=n;s&&s!==r;s=s.parentElement)if(/sticky|fixed/.test(getComputedStyle(s).position))return false;return true;};
   for(const n of r.querySelectorAll('.rd-assignment[data-rd-key]'))if(shown(n)){const p=pin(n);if(p)return p;}
   let across=null;
   for(const n of r.querySelectorAll('[data-rd-key]')){if(shown(n)&&free(n)){const p=pin(n);if(p)return p;}const b=n.getBoundingClientRect();if(b.top<y&&b.bottom>y&&free(n))across=n;}
   const p=across&&pin(across);if(p)return p;
   const rb=r.getBoundingClientRect(),e=r.getRootNode().elementFromPoint?.(rb.left+rb.width/2,Math.max(y,rb.top)+16);
   const q=e&&e!==r&&r.contains(e)&&free(e)?pin(e):null;
   if(q)return q;
   const box=S.boxOf(r.querySelector('.rd-workspace > *'));return {key:null,n:null,rel:0,box,base:box?box.scrollTop:window.scrollY};},
  show(o){
   if(!S.every)return;S.last=o;
   if(globalThis.ReserveStudioDesk){S.go();return;}
   if(S.loading)return;
   S.loading=chrome.runtime.sendMessage({type:'first-run',op:'studio'}).then(reply=>{if(reply?.ok!==true||!globalThis.ReserveStudioDesk)throw Error('The studio did not load.');})
    .then(()=>{S.loading=null;S.go();},()=>{S.loading=null;S.broken=true;S.fall();});
  },
  go(){
   const o=S.last;if(!S.every||!o)return;
   let desk=null;try{desk=globalThis.ReserveStudioDesk.open({...o,fits:S.fits,fall:S.fall,gone:S.gone,place:S.place});}catch{}
   if(!desk)S.fall();
  },
  // the panel as it was: the studio comes down at once, and the panel draws its one page again
  fall(tab){
   const o=S.last,was=S.every;S.every=false;S.off=true;S.place=null;
   try{globalThis.ReserveStudioDesk?.live?.end();}catch{}
   S.unmark();if(was)try{o?.redraw?.(typeof tab==='string'?tab:'');}catch{}
  },
  hide(){
   S.every=false;S.off=false;S.last=null;S.place=null;
   const desk=globalThis.ReserveStudioDesk?.live;if(desk&&!desk.leaving)desk.leave();else if(!desk)S.unmark();
  },
  // (the studio has gone: the panel may be seen again, the next time it opens without it, one step later, once
  //  the close has emptied the panel, customize-ui.js clearContent, so its old insides are never laid out on the way out)
  gone(){if(S.every)return;const b=S.box;queueMicrotask(()=>{if(!S.every&&S.box===b)S.unmark();});},
  unmark(){if(S.box){delete S.box.dataset.studio;S.box=null;}}};
 let marked=false;try{marked=new URLSearchParams(location.search).get('reserve')==='welcome';}catch{}
 const off=()=>{api.state='none';html?.classList.remove('ch-first-run');};
 if(marked)html?.classList.add('ch-first-run');
 let local;try{local=globalThis.chrome?.storage?.local;}catch{}
 if(!local){off();return;}
 local.get([KEY,'reserve:enabled']).then(saved=>{
  const note=saved?.[KEY];
  // too small a window for the drawing: the page opens as it is, and the note waits for a larger one
  if(!note||typeof note!=='object'||saved['reserve:enabled']===false||window.innerWidth<MIN_W||window.innerHeight<MIN_H){off();return null;}
  api.note=note;api.state='loading';html.classList.add('ch-first-run');
  return chrome.runtime.sendMessage({type:'first-run',op:'load'});
 }).then(reply=>{if(api.state==='loading'&&reply?.ok!==true)off();}).catch(off);
})();
