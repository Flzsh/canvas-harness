/*! @preserve Canvas Harness original creator: Flzsh. Project: org.flzsh.canvas-harness. */
// Multitask (the desk): the panes drawn in the desk's own shadow root, with no frame: 'reading', 'tools', 'still' and
// 'cover'.
//   render(kind, el, ctx) -> {destroy(), focus(), busy()}     kind: 'reading' | 'tools' | 'still' | 'cover'
//   still(el, {title, path, why}, {onAct, openTab}?) -> {destroy()}   why: 'parked' | 'refused' | 'quiz'
//   CSS: K's styles (kinds, Picker and PDF pane) for the desk's shadow root. A render adopts them into el's root when
//        they are not there yet, so S may add the string or leave it to K.
//   account() -> Promise<{client, user, store}>: the account's own store, opened once per page (Reading, Tools and the
//        Picker share it). Not in spec §7.1; the Picker reads it.
// Files after this one in the feature (dashboard.js, pdf-host.js ...) and the page-start models load after or beside it,
// so every other global is looked up when it is used, never at load.
// The desk never writes to Canvas: Reading is one GET of the assignment (and the profile check the API client makes);
// Tools writes only the account's own store on this device (the Home timer and the Home notes).
(function(root){
 'use strict';
 const E=value=>root.ReserveUI?.escapeHTML?.(value)??String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const art=(id,o)=>root.ReserveDeskArt?.svg?.(id,o)||'';
 const named=id=>root.ReserveDeskArt?.name?.(id)||'';
 const MARK='/* desk-kinds (K) */';
 // the shell's own button frame (desk-shell.js, the same constant: the dock button's pen frame, content.js), copied here
 // because this file's CSS is made before the shell's; a test holds the two equal. K's buttons are the shell's .btn:
 // paper, this pen line round it, the hard offset shadow. It is joined into the sheet with + as the shell joins it, the
 // one shape scripts/firefox-frames.cjs turns into a Firefox mask, and its name is written nowhere else in this file
 const PEN='url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 width=%2790%27 height=%2790%27 viewBox=%270 0 90 90%27%3E%3Cpath fill=%27none%27 stroke=%27%23000%27 stroke-width=%273%27 stroke-linecap=%27round%27 d=%27M24 6.2C34 5.4 56 6.6 66 5.8C77 5.6 84.6 12 84.4 24C85 36 83.8 54 84.6 66C84.8 77.6 78 84.6 66 84.4C54 85 36 83.8 24 84.6C12.4 84.8 5.4 78 5.6 66C5 54 6.2 36 5.4 24C5.2 12.6 11.6 6 21.4 6.4C24 6.3 27 5.6 29.6 4.8%27/%3E%3C/svg%3E") 30 30 30 30 stretch';
 // the reading view's facts on the shell's kraft title tag (desk-art.js 'title-strip'), each in its own wash: the
 // strip's kraft for a plain fact, the due and state colours they had. '' when the drawing is not there (the flat chips).
 // The strip is given its own 80 x 24 size, as the shell gives it (desk-art.js draws it with a viewBox only, and a
 // sizeless strip is fitted into each tag: a fact under 80 px wide drew it shorter than its slices, which met on the
 // eyelet and opened a seam through the middle). A fact is the second tag's size: 22 px, the slices at 10/11
 const strip=(()=>{try{const s=String(root.ReserveDeskArt?.svg?.('title-strip')||'');return s&&!/^<svg[^>]*\swidth=/.test(s)?s.replace(/^<svg /,'<svg width="80" height="24" '):s;}catch{return '';}})();
 const stripIn=wash=>strip.includes('fill="#EBD5B3"')?'url("data:image/svg+xml,'+encodeURIComponent(strip.replace('fill="#EBD5B3"','fill="'+wash+'"'))+'")':'';
 const FACT=stripIn('#EBD5B3'),FACT_DUE=stripIn('#F2DC8E'),FACT_STATE=stripIn('#DCE6CF');
 const FACTS=FACT&&FACT_DUE&&FACT_STATE?`
.dk-reading .facts span{display:inline-block;max-width:100%;height:22px;padding:0 8px 0 13px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;line-height:22px;border:0 solid transparent;border-radius:0;border-image:${FACT} 11 10 11 16 fill/10px 9px 10px 14.5px stretch;background:none}
.dk-reading .facts [data-tone="due"]{border-image-source:${FACT_DUE};background:none}
.dk-reading .facts [data-tone="state"]{border-image-source:${FACT_STATE};background:none}`:'';
 // ---------------------------------------------------------------- the look (spec §2: paper, kraft tags, pencil lines,
 // drawn offset shadows only; clay never, here: nothing K draws is chosen; motion: a 140 ms lift, none when motion is off)
 const CSS=MARK+`
.dk{--dk-paper:var(--mt-paper,#FFFDF6);--dk-ink:var(--mt-on,#2B2A27);--dk-muted:var(--mt-muted,#5E5D59);--dk-kraft:#ECC5A0;--dk-tag:#F4E3CC;--dk-shadow:rgba(43,42,39,.12);
 box-sizing:border-box;position:relative;height:100%;min-height:0;overflow:auto;background:var(--dk-paper);color:var(--dk-ink);
 font:13px/1.4 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;-webkit-font-smoothing:antialiased;overscroll-behavior:contain}
.dk *,.dk *::before,.dk *::after{box-sizing:border-box}
.dk-in{animation:dk-lift 140ms cubic-bezier(.2,.7,.3,1) both}
@keyframes dk-lift{from{opacity:0;transform:translateY(-3px)}to{opacity:1;transform:none}}
:host([data-desk-motion="off"]) .dk-in,[data-desk-motion="off"] .dk-in,.dk[data-desk-motion="off"]{animation:none}
@media (prefers-reduced-motion:reduce){.dk-in{animation:none}}
.dk svg{display:block;flex:none}
.dk-art{display:inline-grid;place-items:center;width:20px;height:20px;flex:none}
.dk-art svg{width:20px;height:20px}
.dk-btn{position:relative;display:inline-flex;align-items:center;gap:6px;min-height:28px;padding:3px 11px 3px 6px;border:0;border-radius:12px;background:#FAF9F5;color:var(--dk-ink);
 font:600 12.5px/1.2 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;cursor:pointer;box-shadow:2px 3px 0 #E3D9C6;text-decoration:none}
`+'.dk-btn::after{content:"";position:absolute;inset:-4px;border:13px solid transparent;pointer-events:none;background:var(--dk-ink);-webkit-mask-box-image:'+PEN+'}'+`
.dk-btn:hover{transform:translateY(-1px);background:#FFFDF8;box-shadow:2px 4px 0 #E3D9C6}
.dk-btn:active{transform:translateY(1px);box-shadow:0 1px 0 #E3D9C6}
.dk-btn:disabled{cursor:default;color:var(--dk-muted);background:#EFE8DA;transform:none;box-shadow:2px 3px 0 #E3D9C6}
.dk-btn:disabled::after{background:var(--dk-muted)}
.dk-btn.plain{padding:3px 10px}
.dk :focus-visible{outline:2px solid var(--dk-ink);outline-offset:2px}
.dk-quiet{color:var(--dk-muted);font-size:12px;margin:6px 0 0}
.dk-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
/* still and cover: the drawing in the middle of the pane, the title under it, one row of buttons */
.dk-still,.dk-cover{display:grid;place-items:center;align-content:center;gap:10px;padding:18px;text-align:center;overflow:hidden}
.dk-still .dk-pic svg,.dk-cover .dk-pic svg{width:180px;height:120px;max-width:70%}
.dk-cover .dk-pic svg{width:150px;height:100px}
.dk-still h2{margin:0;max-width:34ch;font:600 14px/1.3 Literata,Georgia,"Times New Roman",serif;overflow-wrap:anywhere}
.dk-acts{display:flex;flex-wrap:wrap;gap:8px;justify-content:center}
/* reading: the dashboard reader's parts (multitask.js readingHTML), restyled as paper and tags */
.dk-reading{padding:14px 16px 22px}
.dk-reading .read{max-width:72ch;margin:0 auto}
.dk-reading .course{margin:0;color:var(--dk-muted);font-size:11.5px;letter-spacing:.04em;text-transform:uppercase;min-height:1em}
.dk-reading h2{margin:2px 0 8px;font:600 18px/1.25 Literata,Georgia,"Times New Roman",serif;outline:none}
.dk-reading .facts{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 10px}
.dk-reading .facts span{padding:1px 8px;border-radius:2px;background:#F3E9D8;font-size:12px}
.dk-reading .facts [data-tone="due"]{background:#F2DC8E}
.dk-reading .facts [data-tone="state"]{background:#DCE6CF}${FACTS}
.dk-reading .acts-row{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 14px}
.dk-reading h3{margin:14px 0 6px;font:600 12px/1.3 system-ui,-apple-system,"Segoe UI",sans-serif;color:var(--dk-muted);letter-spacing:.03em;text-transform:uppercase}
.dk-reading h3 b{font-weight:600;color:var(--dk-ink)}
.dk-reading .links a{display:flex;align-items:center;gap:6px;padding:3px 0;color:var(--dk-ink);text-decoration:underline;text-decoration-thickness:1px;text-underline-offset:2px}
.dk-reading .links a svg{width:16px;height:16px}
.dk-reading .rich{font-size:14px;line-height:1.55;overflow-wrap:anywhere}
.dk-reading .rich a{color:var(--dk-ink);text-decoration:underline;text-underline-offset:2px}
.dk-reading .rich img{max-width:100%;height:auto}.dk-reading .rich iframe,.dk-reading .rich video{display:none}
.dk-reading .rich table{border-collapse:collapse;max-width:100%}
.dk-reading .rich td,.dk-reading .rich th{padding:3px 6px;border-bottom:1px solid rgba(43,42,39,.25);text-align:left}
.dk-reading .quiet{color:var(--dk-muted);font-size:12px}
.dk-reading .rubric{margin-top:14px;padding:8px 10px;background:#FBF6EA;box-shadow:3px 3px 0 var(--dk-shadow)}
.dk-reading .rubric summary{cursor:pointer;display:flex;align-items:center;gap:6px;font-weight:600}
.dk-reading .rubric summary svg{width:14px;height:14px}
.dk-reading .rubric div{padding:6px 0;border-top:1px solid rgba(43,42,39,.18);display:grid;grid-template-columns:1fr auto;gap:2px 10px}
.dk-reading .rubric p{grid-column:1/-1;margin:0;color:var(--dk-muted);font-size:12px}
.dk-reading .skel{height:12px;margin:9px 0;border-radius:2px;background:#EFE8DA}
.dk-state{margin:18px 0 10px;color:var(--dk-ink)}
/* tools: the Home timer and the Home notes, each on its own sheet */
.dk-tools{display:grid;gap:14px;padding:14px;align-content:start;grid-template-columns:repeat(auto-fit,minmax(240px,1fr))}
.dk-sheet{padding:10px 12px 12px;background:#FFFDF8;box-shadow:3px 3px 0 var(--dk-shadow)}
.dk-sheet h3{display:flex;align-items:center;gap:6px;margin:0 0 8px;font:600 13px/1.2 Literata,Georgia,serif}
.dk-dial{position:relative;width:132px;height:132px;margin:2px auto 8px}
.dk-dial svg{width:132px;height:132px}
.dk-dial .track{fill:none;stroke:rgba(43,42,39,.16);stroke-width:7;stroke-linecap:round}
.dk-dial .arc{fill:none;stroke:#E6C478;stroke-width:7;stroke-linecap:round;stroke-dasharray:1;stroke-dashoffset:calc(1 - var(--dk-left,1))}
.dk-dial output{position:absolute;inset:0;display:grid;place-items:center;font:600 24px/1 Literata,Georgia,serif;font-variant-numeric:tabular-nums}
.dk-phase{display:block;text-align:center;font-size:12px;color:var(--dk-muted)}
.dk [hidden]{display:none!important}
.dk-keys{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;margin:4px 0 8px}
.dk-lens{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;align-items:center;color:var(--dk-muted);font-size:12px}
.dk-lens .dk-btn{min-height:24px;padding:2px 8px;font-size:12px}
.dk-lens .dk-btn[aria-pressed="true"]{background:var(--dk-kraft);color:var(--dk-ink)}
.dk-notes textarea{display:block;width:100%;min-height:180px;resize:vertical;padding:6px 2px;border:0;border-bottom:1.5px solid rgba(43,42,39,.45);background:transparent;color:var(--dk-ink);font:14px/1.5 Literata,Georgia,serif}
.dk-notes textarea:focus-visible{outline:none;border-bottom-color:var(--dk-ink)}
/* the Picker (desk-picker.js) */
.dk-picker{padding:10px 12px 16px}
.dk-search{display:flex;align-items:center;gap:6px;padding:2px 0 6px;margin-bottom:4px;border-bottom:1.5px solid rgba(43,42,39,.45)}
.dk-search .dk-name{font-weight:600;font-size:12.5px}
.dk-search input{flex:1;min-width:0;border:0;background:transparent;color:var(--dk-ink);font:14px/1.3 system-ui,-apple-system,"Segoe UI",sans-serif;padding:4px 2px}
.dk-search input:focus-visible{outline:none}
.dk-search:focus-within{border-bottom-color:var(--dk-ink)}
.dk-search input::-webkit-search-cancel-button{display:none}
.dk-group h3{margin:12px 0 3px;font:600 11.5px/1.3 system-ui,-apple-system,"Segoe UI",sans-serif;color:var(--dk-muted);letter-spacing:.04em;text-transform:uppercase}
.dk-row{display:flex;align-items:center;gap:8px;width:100%;min-height:30px;padding:4px 6px;border:0;border-radius:3px;background:none;color:var(--dk-ink);font:13px/1.3 system-ui,-apple-system,"Segoe UI",sans-serif;text-align:left;cursor:pointer}
.dk-row:hover,.dk-row:focus-visible{background:var(--dk-tag)}
.dk-row:focus-visible{outline:2px solid var(--dk-ink);outline-offset:-2px}
.dk-row .dk-t{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dk-row .dk-when{flex:none;color:var(--dk-muted);font-size:11.5px}
.dk-none{margin:16px 4px;color:var(--dk-muted)}
/* a side on dark paper (desk-shell.js marks it data-night): the same parts on that paper, in its ink */
[data-night] .dk{--dk-paper:var(--side-paper,#1F1E1B);--dk-ink:var(--side-ink,#FFFDF6);--dk-muted:color-mix(in srgb,var(--dk-ink) 76%,var(--dk-paper));--dk-tag:color-mix(in srgb,var(--dk-ink) 14%,var(--dk-paper));--dk-kraft:color-mix(in srgb,#D4A27F 46%,var(--dk-paper));--dk-shadow:rgb(0 0 0/.35);--mt-on:var(--dk-ink);--mt-ink:var(--dk-ink)}
[data-night] .dk-btn{background:color-mix(in srgb,var(--dk-ink) 9%,var(--dk-paper));box-shadow:2px 3px 0 rgb(0 0 0/.35)}
[data-night] .dk-btn:hover{background:color-mix(in srgb,var(--dk-ink) 16%,var(--dk-paper));box-shadow:2px 4px 0 rgb(0 0 0/.35)}
[data-night] .dk-btn:disabled{background:color-mix(in srgb,var(--dk-ink) 4%,var(--dk-paper))}
[data-night] .dk-sheet,[data-night] .dk-reading .rubric{background:color-mix(in srgb,var(--dk-ink) 6%,var(--dk-paper))}
[data-night] .dk-reading .skel{background:color-mix(in srgb,var(--dk-ink) 14%,var(--dk-paper))}
[data-night] .dk-reading .facts span{color:#2B2A27}
[data-night] .dk-reading .rich *{color:inherit!important;background-color:transparent!important}
[data-night] .dk-reading .rich :is(td,th),[data-night] .dk-search,[data-night] .dk-notes textarea{border-bottom-color:color-mix(in srgb,var(--dk-ink) 45%,transparent)}
[data-night] .dk-dial .track{stroke:color-mix(in srgb,var(--dk-ink) 20%,transparent)}
/* the PDF pane (mt-pdf-pane.js): the reader fills the cell */
.dk-pdf{position:relative;width:100%;height:100%;overflow:hidden;background:var(--dk-paper)}
.dk-pdf iframe{display:block;width:100%;height:100%;border:0;background:var(--dk-paper)}
.dk-pdf .dk-cover{position:absolute;inset:0}
`;
 const sheets=new WeakMap();
 // the styles into el's root (a shadow root, or the document), once
 function ensureCSS(el){
  try{
   const r=el?.getRootNode?.();if(!r||r.nodeType!==9&&r.nodeType!==11)return;// a document or a shadow root, never a loose node
   if(sheets.has(r))return;
   const styles=r.querySelectorAll?.('style')||[];
   for(const s of styles)if(s.textContent.includes(MARK)){sheets.set(r,true);return;}
   const Sheet=r.ownerDocument?.defaultView?.CSSStyleSheet||root.CSSStyleSheet;
   if(Sheet&&'adoptedStyleSheets' in r){
    for(const s of r.adoptedStyleSheets)if(s.__dkKinds){sheets.set(r,true);return;}
    const sheet=new Sheet();sheet.replaceSync(CSS);sheet.__dkKinds=true;r.adoptedStyleSheets=[...r.adoptedStyleSheets,sheet];sheets.set(r,true);return;
   }
   const doc=el.ownerDocument,style=doc.createElement('style');style.setAttribute('data-desk-kinds','');style.textContent=CSS;
   (r.head||r).appendChild(style);sheets.set(r,true);
  }catch{}
 }
 function box(el,kind,extra=''){
  ensureCSS(el);
  const doc=el.ownerDocument,b=doc.createElement('div');
  b.className=`dk dk-${kind} dk-in${extra?' '+extra:''}`;b.dataset.deskKind=kind;
  el.appendChild(b);return b;
 }
 // ---------------------------------------------------------------- the account's own store, once per page
 let shared=null;
 function account(){
  if(shared)return shared;
  shared=(async()=>{
   const API=root.ReserveAPI,Storage=root.ReserveStorage;
   if(!API?.createClient||!Storage?.createStore){const e=Error('The account is not ready.');e.code='ready';throw e;}
   const client=API.createClient(),user=await client.profile({});
   const origin=root.ReserveSite?.origin?.()||root.location?.origin;
   const store=Storage.createStore({accountId:String(user.id),origin});
   await store.load();
   return {client,user,store};
  })();
  shared.catch(()=>{shared=null;});
  return shared;
 }
 // (a page always has its address; without one, as in a test, a made-up base: only the path of a link is used)
 const sameOrigin=path=>{
   try{const u=new URL(String(path||''),root.location?.origin||'https://canvas.invalid');return u.origin===(root.location?.origin||u.origin)&&/^https?:$/.test(u.protocol)?u:null;}catch{return null;}
 };
 // a new browser tab on a same-origin path (never a script or another site)
 function openTabAt(path){const u=sameOrigin(path);if(!u)return false;try{root.open?.(u.href,'_blank','noopener,noreferrer');return true;}catch{return false;}}
 const isAssignment=path=>/^\/courses\/\d+\/assignments\/\d+(?:[/?#]|$)/.test(String(path||''));
 const button=(act,id,label=named(id))=>`<button type="button" class="dk-btn" data-desk-act="${E(act)}">${id?`<span class="dk-art">${art(id)}</span>`:''}<span>${E(label)}</span></button>`;

 // ---------------------------------------------------------------- still (D9) and cover
 // why -> its buttons: parked "Show"; refused "Open in tab" (+ "Reading" for an assignment); quiz "Open in tab".
 function stillActs(why,path){
  if(why==='parked')return [['show','kind-pages','Show']];
  const acts=[['open-tab','open-tab',named('open-tab')||'Open in tab']];
  if(why==='refused'&&isAssignment(path))acts.push(['reading','kind-assignments','Reading']);
  return acts;
 }
 function still(el,{title='',path='',why='parked'}={},opts={}){
  if(!el?.ownerDocument)return {destroy(){}};
  const b=box(el,'still');b.dataset.deskStill=why;if(why==='parked')b.dataset.deskParked='1';
  b.innerHTML=`<div class="dk-pic">${art('still')}</div><h2>${E(title||'')}</h2><div class="dk-acts">${stillActs(why,path).map(([act,id,label])=>button(act,id,label)).join('')}</div>`;
  const press=event=>{
   const btn=event.target?.closest?.('[data-desk-act]');if(!btn||!b.contains(btn))return;
   const act=btn.dataset.deskAct;
   if(act==='open-tab'){if(typeof opts.openTab==='function')opts.openTab(path);else openTabAt(path);}
   try{opts.onAct?.(act,{why,path,title});}catch{}
   b.dispatchEvent(new CustomEvent('chd-desk-still',{bubbles:true,composed:true,detail:{act,why,path,title}}));
  };
  b.addEventListener('click',press);
  return {destroy(){b.removeEventListener('click',press);b.remove();},focus(){b.querySelector('button')?.focus({preventScroll:true});},busy:()=>false,el:b};
 }
 function cover(el){
  if(!el?.ownerDocument)return {destroy(){},focus(){},busy:()=>false};
  const b=box(el,'cover');b.setAttribute('aria-busy','true');
  b.innerHTML=`<div class="dk-pic">${art('cover')}</div><span class="dk-sr" role="status">Loading</span>`;
  return {destroy(){b.remove();},focus(){},busy:()=>false,el:b};
 }

 // ---------------------------------------------------------------- reading (§3.5, §3.6)
 const items=new Map();// path -> the normalised assignment, the last 8, for this page
 const STATUS={submitted:'Submitted',graded:'Graded',excused:'Excused',unsubmitted:'Not submitted'};
 const formats=new Map();
 function when(value,zone){
  try{
    const z=zone||root.ReserveSite?.timeZone?.()||'UTC';
    if(!formats.has(z))formats.set(z,new Intl.DateTimeFormat('en-US',{timeZone:z,weekday:'short',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}));
    return formats.get(z).format(new Date(value));
  }catch{return String(value);}
 }
 async function courseOf(a,cid){
  let snapshot=null;try{snapshot=await a.store.readCache();}catch{}
  let course=null;
  try{
    if(snapshot&&root.ReserveNativeTools?.context)
      course=(root.ReserveNativeTools.context(snapshot,a.store.get(),'/courses/'+cid).courses||[]).find(c=>String(c.id)===String(cid));
  }catch{}
  return {course:course||{id:String(cid),name:''},snapshot};
 }
 // the acts row of the reading view: "Open live", or "Open in tab" when this desk cannot take another live hand-in
 function liveLabel(ctx){
  if(ctx?.refused)return 'tab';
  try{if(typeof ctx?.desk?.canLive==='function'&&ctx.desk.canLive()===false)return 'tab';}catch{}
  return 'live';
 }
 // Open live only for a hand-in page (desk-model.js liveAllowed: never a quiz, an outside tool or New Quizzes), from the
 // assignment as Canvas's API gives it; without the model nothing goes live (Open in tab)
 function liveMode(raw,ctx){
  let allowed=false;
  try{const M=root.ReserveDeskModel||(typeof require==='function'?require('./desk-model.js'):null);allowed=typeof M?.liveAllowed==='function'&&M.liveAllowed(raw)===true;}catch{allowed=false;}
  return allowed?liveLabel(ctx):'tab';
 }
 let titles=0;
 const actsRow=mode=>`<div class="acts-row" data-desk-acts>${mode==='tab'?button('open-tab','open-tab'):button('open-live','open-live')}</div>`;
 function readingBody(item,{status,course,mode}){
  const P=root.ReserveMultitaskPure,rich=html=>root.ReserveUI?.safeRichHTML?root.ReserveUI.safeRichHTML(html):E(String(html||'').replace(/<[^>]*>/g,' '));
  const icon=name=>root.ReserveIcon?.(name,'ic')||'';
  if(P?.readingHTML){
   // its title id is fixed ("mt-title"): each reading pane gets its own, since several share the desk's shadow root
   const id='dk-title-'+(++titles),html=P.readingHTML(item,{E,rich,icon,when:value=>when(value),status,course});
   return html.replace(/<div class="acts-row">[\s\S]*?<\/div>/,actsRow(mode)).replace('aria-labelledby="mt-title"',`aria-labelledby="${id}"`).replace('id="mt-title"',`id="${id}"`);
  }
  return `<article class="read" aria-labelledby="dk-title"><p class="course">${E(course)}</p><h2 id="dk-title" tabindex="-1">${E(item.name)}</h2>${actsRow(mode)}<section class="text"><div class="rich">${rich(item.description||'')}</div></section></article>`;
 }
 function reading(el,ctx){
  const b=box(el,'reading');const path=String(ctx?.pane?.url||'');
  const m=path.match(/^\/courses\/(\d+)\/assignments\/(\d+)/);
  const ctl=typeof AbortController==='function'?new AbortController():null;
  // (allowed: the assignment was read and is a hand-in page; until then, and after a failed read, only Open in tab)
  let dead=false,mode='tab',allowed=false;
  // (an assignment that could not be read is never offered live: what kind it is was not seen)
  const say=text=>{mode='tab';allowed=false;b.innerHTML=`<div class="read"><p class="dk-state" role="status">${E(text)}</p>${actsRow(mode)}<button type="button" class="dk-btn plain" data-desk-act="retry">Try again</button></div>`;};
  const load=async()=>{
   if(!m){say('This is not an assignment.');return;}
   const [,cid,aid]=m;let item=items.get(cid+'/'+aid);
   if(!item){
    b.innerHTML=`<div class="read"><p class="course">&nbsp;</p><h2>${E(ctx?.pane?.title||'')}</h2><div class="skel"></div><div class="skel"></div><div class="skel" style="width:70%"></div></div>`;
    const a=await account();if(dead)return;
    const scope=a.client.createReadScope?.(a.user,ctl?.signal);
    let raw;try{raw=await a.client.readAssignment(cid,aid,{user:a.user,signal:ctl?.signal,authScope:scope,opened:true});}finally{a.client.endReadScope?.(scope);}
    if(dead)return;
    const {course,snapshot}=await courseOf(a,cid);
    item=root.ReserveCore.normalizeAssignment(raw,course);item.courseLabel=course.shortName||course.name||'';
    item.liveOk=liveMode(raw,{})==='live';
    try{
      const known=(snapshot?.assignments||[]).find(row=>String(row.id)===aid&&String(row.course_id??row.courseId)===cid);
      if(known)item.cachedState=root.ReserveCore.normalizeAssignment(known,course).state;
    }catch{}
    items.set(cid+'/'+aid,item);if(items.size>8)items.delete(items.keys().next().value);
   }
   if(dead)return;
   if(item.liveOk!==true){mode='tab';try{ctx?.desk?.liveOff?.();}catch{}}else{allowed=true;try{ctx?.desk?.liveOn?.();}catch{}mode=liveLabel(ctx);}
   b.innerHTML=readingBody(item,{status:STATUS[item.cachedState]||'',course:item.courseLabel||'',mode});
   if(item.name)try{ctx?.desk?.setTitle?.(item.name);}catch{}
  };
  const run=()=>load().catch(error=>{
    if(dead||error?.name==='AbortError')return;
    say(error?.code==='403'||error?.code==='404'?'This assignment is not open to you.':error?.code==='auth'?'Sign in to Canvas again, then try again.':'Canvas did not answer. Try again.');
  });
  const press=event=>{
   const btn=event.target?.closest?.('[data-desk-act]');
   if(btn&&b.contains(btn)){
    const act=btn.dataset.deskAct;
    if(act==='retry'){run();return;}
    if(act==='open-live'){let r;try{r=ctx?.desk?.openLive?.();}catch{r=false;}if(r===false){if(ctx?.desk?.openTab)ctx.desk.openTab(path);else openTabAt(path);}return;}
    if(act==='open-tab'){if(ctx?.desk?.openTab)ctx.desk.openTab(path);else openTabAt(path);return;}
    return;
   }
   // a Canvas link in the instructions opens in this desk (a plain press); other sites and modified presses as the link says
   const link=event.target?.closest?.('a[href]');
   if(!link||!b.contains(link)||event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
   const href=link.getAttribute('href')||'';
   // a "#part" link moves within the pane, never the page under the desk
   if(href.startsWith('#')){
    event.preventDefault();
    let id='';try{id=decodeURIComponent(href.slice(1));}catch{id=href.slice(1);}
    const to=id&&[...b.querySelectorAll('[id],a[name]')].find(n=>n.id===id||n.getAttribute('name')===id);
    try{to?.scrollIntoView?.({block:'start'});}catch{}
    return;
   }
   // relative links read from the assignment's own address, as on its Canvas page
   let u=null;try{const base=new URL(path||'/',root.location?.origin||'https://canvas.invalid');u=sameOrigin(new URL(href,base).href);}catch{u=null;}
   if(!u||typeof ctx?.desk?.open!=='function')return;
   const to=u.pathname+u.search+u.hash,what=/\/files\/\d+/.test(u.pathname)?'file':isAssignment(u.pathname)?'assignment':'link';
   // (taken over only when the desk took it: a link it refused is the browser's, as on Canvas's own page)
   let took=false;try{took=ctx.desk.open(to,{what})===true;}catch{}
   if(took)event.preventDefault();
  };
  b.addEventListener('click',press);
  // the live hand-in may move elsewhere on the desk: the button follows it
  const change=()=>{const next=allowed?liveLabel(ctx):'tab';if(next===mode)return;mode=next;const row=b.querySelector('[data-desk-acts]');if(row)row.outerHTML=actsRow(mode);};
  root.addEventListener?.('chd-desk-change',change);
  run();
  return {
   destroy(){dead=true;try{ctl?.abort();}catch{}b.removeEventListener('click',press);root.removeEventListener?.('chd-desk-change',change);b.remove();},
   focus(){(b.querySelector('h2')||b).focus?.({preventScroll:true});},
   busy:()=>false,el:b
  };
 }

 // ---------------------------------------------------------------- tools (Open beside's Tools: the Home timer + notes)
 const RING='M61 9C90 7 112 31 111 61C110 90 87 112 59 111C31 110 8 88 9 59C10 32 32 9 60 9C65 9 70 10 75 12';
 const mmss=seconds=>{const n=Math.max(0,Math.ceil(seconds));return `${String(Math.floor(n/60)).padStart(2,'0')}:${String(n%60).padStart(2,'0')}`;};
 function tools(el,ctx){
  const b=box(el,'tools');
  const glyph=key=>root.ReserveWidgets?.glyph?.(key)||'';
  b.innerHTML=`<section class="dk-sheet dk-timer" aria-label="Focus timer"><h3>${glyph('timer')}<span>Focus timer</span></h3><span class="dk-phase" data-dk-phase hidden>Break</span>
<div class="dk-dial"><svg viewBox="0 0 120 120" aria-hidden="true" focusable="false"><path class="track" d="${RING}"/><path class="arc" pathLength="1" d="${RING}"/></svg><output data-dk-clock>--:--</output></div>
<div class="dk-keys"><button type="button" class="dk-btn plain" data-dk="start">Start</button><button type="button" class="dk-btn plain" data-dk="stop">Stop</button><button type="button" class="dk-btn plain" data-dk="adjust" data-minutes="-5">−5</button><button type="button" class="dk-btn plain" data-dk="adjust" data-minutes="5">+5</button><button type="button" class="dk-btn plain" data-dk="reset">Reset</button></div>
<div class="dk-lens" role="group" aria-label="Minutes">${[15,25,45,60].map(n=>`<button type="button" class="dk-btn plain" data-dk="minutes" data-minutes="${n}" aria-pressed="false">${n}</button>`).join('')}<span>min</span></div></section>
<section class="dk-sheet dk-notes" aria-label="Notes"><h3>${glyph('notes')}<span>Notes</span></h3><label><span class="dk-sr">Notes</span><textarea data-dk="notes" maxlength="30000" spellcheck="true"></textarea></label><p class="dk-quiet" data-dk-saved role="status"></p></section>`;
  const q=s=>b.querySelector(s);
  for(const x of b.querySelectorAll('button,textarea'))x.disabled=true;
  let dead=false,store=null,unsubscribe=null,tick=0,noteTimer=0,draft,settling=null,busy=false;
  // (the field takes the saved text, its caret where it was)
  const follow=(field,value,on)=>{
   if(field.value===value)return;
   const from=field.selectionStart,to=field.selectionEnd;
   field.value=value;
   if(on)field.setSelectionRange?.(from,to);
  };
  const setBusy=on=>{if(busy===on)return;busy=on;try{ctx?.desk?.setBusy?.(on);}catch{}};
  const Core=()=>root.ReserveCore;
  function sync(){
   const C=Core();if(dead||!store||!C?.focusState)return;
   const data=store.get(),f=C.focusState(data.focus,Date.now());
   const clock=q('[data-dk-clock]');if(clock&&clock.textContent!==mmss(f.left))clock.textContent=mmss(f.left);
   q('.dk-dial')?.style.setProperty('--dk-left',(1-f.progress).toFixed(4));
   const phase=q('[data-dk-phase]');if(phase)phase.hidden=f.phase!=='break';
   const start=q('[data-dk="start"],[data-dk="pause"]');
   if(start){const t=f.running?'Pause':f.paused?'Resume':'Start';if(start.textContent!==t)start.textContent=t;start.dataset.dk=f.running?'pause':'start';}
   for(const x of b.querySelectorAll('[data-dk="stop"],[data-dk="adjust"]'))x.disabled=!f.active;
   const reset=q('[data-dk="reset"]');if(reset)reset.disabled=!(f.active||f.left!==f.total);
   for(const x of b.querySelectorAll('[data-dk="minutes"]')){x.setAttribute('aria-pressed',String(C.focusLength(data.focus).minutes===Number(x.dataset.minutes)));x.disabled=f.active;}
   // (also while it is the active field: in a window behind it stays active, and old text in it would be saved over newer)
   const notes=q('[data-dk="notes"]');
   if(notes&&draft===undefined)follow(notes,data.toolbox?.scratchpad??'',b.getRootNode?.()?.activeElement===notes);
   if(f.running&&!tick)tick=setInterval(()=>{const g=Core()?.focusState(store?.get().focus,Date.now());if(g?.running&&g.left<=0)settle();sync();},1000);
   else if(!f.running&&tick){clearInterval(tick);tick=0;}
  }
  function settle(){
    if(settling||!store)return;
    settling=store.update(data=>{Core().settleFocus?.(data,Date.now());}).catch(()=>{}).finally(()=>{settling=null;sync();});
  }
  function act(name,minutes){
   const change=root.ReserveMultitaskPure?.focusChange;if(!store||!change)return;
   store.update(data=>{change(data,name,{now:Date.now(),minutes});}).then(sync).catch(()=>{});
  }
  function flush(final=false){
   clearTimeout(noteTimer);noteTimer=0;
   if(draft===undefined||!store)return Promise.resolve();
   const value=draft;
   return store.update(data=>{data.toolbox={...data.toolbox,scratchpad:value};}).then(()=>{
     if(draft===value){draft=undefined;setBusy(false);}
     if(!final&&!dead){const s=q('[data-dk-saved]');if(s)s.textContent='Saved';}
   })
    .catch(()=>{if(!dead){const s=q('[data-dk-saved]');if(s)s.textContent='Not saved yet';}});
  }
  const onClick=event=>{
   const btn=event.target?.closest?.('button[data-dk]');if(!btn||!b.contains(btn)||btn.disabled)return;
   const k=btn.dataset.dk;
   if(k==='minutes'||k==='adjust')act(k,Number(btn.dataset.minutes));else act(k);
  };
  const onInput=event=>{
   if(event.target?.dataset?.dk!=='notes')return;
   draft=event.target.value;setBusy(true);
   const s=q('[data-dk-saved]');if(s)s.textContent='';
   clearTimeout(noteTimer);noteTimer=setTimeout(()=>flush(),700);
  };
  const onHide=()=>{if(store?.leaving)store.leaving(()=>flush(true));else flush(true);};
  // keys typed here stay here: Canvas's page shortcuts never see them; the desk's chords (Alt, Ctrl, Meta) and Escape pass
  const onKey=event=>{if(event.altKey||event.ctrlKey||event.metaKey||event.key==='Escape')return;event.stopPropagation();};
  const KEYS=['keydown','keyup','keypress'];
  b.addEventListener('click',onClick);b.addEventListener('input',onInput);root.addEventListener?.('pagehide',onHide);
  root.addEventListener?.('beforeunload',onHide);// (for Firefox: content.js, lastSaves)
  for(const type of KEYS)b.addEventListener(type,onKey);
  if(!root.ReserveCore?.focusState){
   const t=q('.dk-timer');if(t)t.hidden=true;
  }
  account().then(a=>{
   if(dead)return;store=a.store;
   for(const x of b.querySelectorAll('button,textarea'))x.disabled=false;
   const notes=q('[data-dk="notes"]');if(notes)notes.value=store.get().toolbox?.scratchpad??'';
   unsubscribe=store.subscribe?.(()=>{if(!dead)sync();})||null;
   sync();
  }).catch(error=>{
   if(dead)return;
   b.innerHTML=`<p class="dk-state" role="status">${E(error?.code==='auth'?'Sign in to Canvas again, then try again.':'Canvas did not answer. Try again.')}</p>`;
  });
  try{ctx?.desk?.setTitle?.('Tools');}catch{}
  return {
   destroy(){
     if(dead)return;
     flush(true);
     dead=true;
     clearInterval(tick);
     tick=0;
     try{unsubscribe?.();}catch{}
     b.removeEventListener('click',onClick);
     b.removeEventListener('input',onInput);
     root.removeEventListener?.('pagehide',onHide);
     root.removeEventListener?.('beforeunload',onHide);
     for(const type of KEYS)b.removeEventListener(type,onKey);
     setBusy(false);
     b.remove();
   },
   focus(){(q('[data-dk="start"],[data-dk="pause"]')||q('textarea')||b).focus?.({preventScroll:true});},
   busy:()=>draft!==undefined,el:b
  };
 }

 // ---------------------------------------------------------------- the one entry
 function render(kind,el,ctx={}){
  const none={destroy(){},focus(){},busy:()=>false};
  if(!el?.ownerDocument)return none;
  if(kind==='reading')return reading(el,ctx);
  if(kind==='tools')return tools(el,ctx);
  if(kind==='cover')return cover(el,ctx);
  if(kind==='still'){
   const why=['parked','refused','quiz'].includes(ctx?.why)?ctx.why:ctx?.refused?'refused':'parked';
   const h=still(el,{title:ctx?.pane?.title||'',path:ctx?.pane?.url||'',why},{openTab:ctx?.desk?.openTab?path=>ctx.desk.openTab(path):null,onAct:ctx?.onAct});
   return {destroy:h.destroy,focus:h.focus,busy:()=>false};
  }
  return none;
 }
 const api={render,still,CSS,account,ensureCSS,_stillActs:stillActs,_liveLabel:liveLabel,_liveMode:liveMode,_readingBody:readingBody};
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.ReserveDeskKinds=api;
})(globalThis);
