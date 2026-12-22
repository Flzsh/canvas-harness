/*! @preserve Canvas Harness original creator: Flzsh. Project: org.flzsh.canvas-harness. */
// Canvas's pages in the dark (Look > Light or dark > Canvas's pages): a choice of this device, Canvas's own look until the
// student picks Dark. It is CSS only (dark-pages.css): one class on <html> and one stylesheet, nothing on the page moved,
// hidden, rewritten or sent anywhere. It reaches the reading pages only (an assignment and its submissions, the syllabus,
// a discussion, an announcement, a content page, a course's front page); never a quiz, never an editor, never a page that
// runs an external tool (a New Quiz is one), never paper.
// The first frame follows a hint kept on this site (the same pattern as the drawn menu's); every page that may confirm it
// reads the saved choice once and follows later changes. An assignment's own pages, which Canvas Harness otherwise leaves exactly as
// Canvas draws them, read nothing but that hint until the student has chosen Dark.
//   eligible(location)  a reading page this may darken
//   home(location)      a course's home (its id): dark only when it shows the front page or the syllabus
//   tool(document)      a page running an external tool (a New Quiz), which stays as Canvas draws it
//   value() / set(v)    'light' (Canvas's own) or 'dark'
//   art(mode)           the small picture of a Canvas page each choice shows
(function(root){
 'use strict';
 const KEY='reserve:dark-pages',HINT='reserve:dark-pages',HOMES='reserve:dark-pages:homes',CLASS='ch-dark-pages',FILE='dark-pages.css';
 // the item, then what follows it (its submissions; or an editor, a quiz, a tool launch, which are never darkened). The
 // words are looked for only after the item, so a page whose own name is "resume" or "take" is still a reading page.
 const READING=/^\/(?:courses|groups)\/\d+\/(?:assignments\/(?:\d+|syllabus)|discussion_topics\/\d+|announcements\/\d+|pages\/[^/]+|wiki(?:\/[^/]+)?)(\/.*)?$/i;
 const NEVER=/\/(?:quizzes|quiz_submissions|external_tools|lti|take|resume|edit|new)(?:\/|$)/i;
 // a course's home is dark only when it shows the course's front page or its syllabus (never the modules, which Canvas Harness draws)
 const HOME=/^\/courses\/(\d+)\/?$/,FRONT='#wiki_page_show,#course_syllabus';
 const TOOL='#tool_content,#tool_form,.tool_content_wrapper,iframe[src*="quiz-lti" i],form[action*="quiz-lti" i],iframe[src*="quiz_lti" i]';
 const clean=value=>value==='dark'?'dark':'light';
 function pathOf(value){
  try{
   const raw=typeof value==='string'?new URL(value,'https://canvas.invalid').pathname:value&&typeof value.pathname==='string'?value.pathname:'';
   return decodeURIComponent(raw);
  }catch{return '';}
 }
 function eligible(value=root.location){const m=READING.exec(pathOf(value));return !!m&&!NEVER.test(m[1]||'');}
 function home(value=root.location){return HOME.exec(pathOf(value))?.[1]||'';}
 function front(doc=root.document){try{return !!doc?.querySelector?.(FRONT)&&!doc.getElementById?.('context_modules');}catch{return false;}}
 function tool(doc=root.document){try{return !!doc?.querySelector?.(TOOL);}catch{return false;}}
 function readHint(){try{return root.localStorage?.getItem(HINT)??null;}catch{return null;}}
 function writeHint(next){
  const want=next==='dark'?'dark':null;
  try{if(readHint()===want)return;if(want)root.localStorage.setItem(HINT,want);else root.localStorage.removeItem(HINT);}catch{}
 }
 // the course homes that showed a front page last time (on this site, so the first frame of the next visit knows)
 function homes(){try{return String(root.localStorage?.getItem(HOMES)||'').split(' ').filter(Boolean);}catch{return [];}}
 function remember(id,yes){
  try{const was=root.localStorage.getItem(HOMES)||'',list=homes().filter(x=>x!==id);if(yes)list.unshift(id);const next=list.slice(0,40).join(' ');
   if(next===was)return;if(next)root.localStorage.setItem(HOMES,next);else root.localStorage.removeItem(HOMES);}catch{}
 }

 let value=clean(readHint()),
  started=false,
  blocked=false,
  painted=false,
  link=null,
  observer=null,
  waiting=null,
  confirmed=null,
  listening=null,
  busy=false,
  turn=0,
  joined=false;
 let course=null;   // this page as a course's home: {id, front: true / false / null (not known yet), settled}
 const listeners=new Set();
 function unwatch(){
  observer?.disconnect();observer=null;
  if(waiting){try{root.document.removeEventListener('DOMContentLoaded',waiting);}catch{}waiting=null;}
 }
 function homeNow(){
  const id=home(root.location);
  if(!id){course=null;return null;}
  if(course?.id!==id)course={id,front:homes().includes(id)?true:null,settled:false};
  return course;
 }
 // While the page arrives (and later): a New Quiz (or any tool frame) sends the page back to Canvas's own look at once;
 // on a course's home, the front page (or the syllabus) turns it dark and the modules leave it as it is.
 function check(){
  if(busy)return;busy=true;
  try{
   const doc=root.document;
   if(course&&!course.settled&&started&&value==='dark'){
    const ready=doc.readyState!=='loading',shows=front(doc);
    const next=shows?true:ready||doc.getElementById?.('context_modules')?false:course.front;
    if(ready)course.settled=true;
    if(next!==null&&(next!==course.front||ready))remember(course.id,next);
    course.front=next;
   }
   paint();
   // (after painting, so a page that turned dark in this very look is sent straight back when a tool is already on it)
   if(painted&&tool(doc)){blocked=true;paint();}
  }finally{busy=false;}
 }
 function watch(){
  const doc=root.document;
  // (for the page's whole life: one look per batch of changes, as long as the page may be dark)
  if(!observer){try{observer=new root.MutationObserver(check);observer.observe(doc.documentElement,{childList:true,subtree:true});}catch{observer=null;}}
  if(doc.readyState==='loading'){if(!waiting){waiting=()=>{waiting=null;check();};doc.addEventListener('DOMContentLoaded',waiting,{once:true});}}
  else check();
 }
 function paint(){
  const want=started&&value==='dark'&&!blocked,place=want?homeNow():null;
  // the stylesheet is there on a reading page, and on a course's home until it is known not to show its front page
  const page=want&&(eligible(root.location)||!!place&&place.front!==false),on=page&&(!place||place.front===true);
  if(on===painted&&!!link===page)return;
  const doc=root.document,html=doc?.documentElement;if(!html)return;
  if(page&&!link){
   // (the extension was reloaded under this page: its files are gone, and the page keeps Canvas's own look for good)
   let href='';try{href=root.chrome.runtime.getURL(FILE);}catch{}
   if(!href){blocked=true;paint();return;}
   link=doc.createElement('link');link.rel='stylesheet';link.href=href;link.dataset.reserveDarkPages='';
   // before Canvas's own page has a body, the first frame waits for these colours (no white flash)
   if(!doc.body)link.setAttribute('blocking','render');
   (doc.head||html).append(link);
  }
  painted=on;
  if(page){
   if(on)html.classList.add(CLASS);else html.classList.remove(CLASS);
   watch();
  }else{
   html.classList.remove(CLASS);link?.remove();link=null;unwatch();
  }
 }
 function receive(raw){
  const next=clean(raw);writeHint(next);
  if(next===value)return;
  value=next;paint();
  for(const fn of [...listeners]){try{fn(value);}catch{}}
 }
 function listen(){
  const events=root.chrome?.storage?.onChanged;if(listening||!events?.addListener)return;
  listening=(changes,area)=>{if(area==='local'&&Object.prototype.hasOwnProperty.call(changes,KEY)){turn++;receive(changes[KEY].newValue);}};
  events.addListener(listening);
 }
 // The saved choice, once per page, and its later changes (from the panel in another tab, the popup, a backup, a reset).
 function confirm(){
  if(confirmed)return confirmed;
  if(root.ReserveSite?.vanillaPage?.(root.location)===true&&value!=='dark')return null;
  const local=root.chrome?.storage?.local;if(!local?.get)return null;
  listen();
  // (a choice made here, or a change heard, while this read is on its way is the newer one: the read is dropped)
  const asked=turn;
  confirmed=Promise.resolve().then(()=>local.get(KEY)).then(saved=>{if(asked===turn)receive(saved?.[KEY]);},()=>{});
  return confirmed;
 }
 function join(){
  if(joined)return true;
  const features=root.ReserveFeatures;if(!features?.early)return false;
  joined=true;features.early('native-appearance',start,stop);return true;
 }
 // (features.js, when it comes in the same breath, calls ReserveDarkPagesLate: the first frame is dark in that order too)
 function wait(){const doc=root.document;if(!join()&&doc?.readyState==='loading'){root.ReserveDarkPagesLate=join;doc.addEventListener('DOMContentLoaded',join,{once:true});}}
 function start(){started=true;paint();confirm();}
 function stop(){started=false;paint();}
 function set(next){
  next=clean(next);writeHint(next);
  const changed=next!==value;value=next;
  // Dark chosen on this very page: from here on it follows the choice like any other page (an assignment's own page,
  // which until now read nothing but the hint), and it joins the feature list if it has not yet
  if(next==='dark'){join();listen();}
  // (counted after joining: a read that joining began was asked before this choice was saved, and is dropped)
  turn++;
  if(changed){paint();for(const fn of [...listeners]){try{fn(value);}catch{}}}
  const local=root.chrome?.storage?.local;
  try{return local?.set?Promise.resolve(local.set({[KEY]:next})):Promise.resolve();}catch(error){return Promise.reject(error);}
 }
 // The small picture beside each choice: Canvas's page (its menu, a title, lines of text, a teacher's picture), as it is
 // and in the dark; the teacher's picture keeps its own light sheet in both.
 function art(mode){
  const dark=mode==='dark',bg=dark?'#1F1E1D':'#FFFFFF',edge=dark?'#4A4844':'#C7CDD1',ink=dark?'#D2C8B2':'#2D3B45',menu=dark?'#30302E':'#F5F5F5';
  return `<svg viewBox="0 0 72 48" width="72" height="48" aria-hidden="true"><path d="M5.5 4.8C24 3.9 47 4.3 66.6 4.6c.7 12.6.4 25.4.1 38.6-20.3.5-41 .7-61.4.3-.5-13-.4-25.8.2-38.7z" fill="${bg}" stroke="${edge}" stroke-width="1.5" stroke-linejoin="round"/><path d="M5.6 5.2h11.2v38H5.6z" fill="${menu}"/><path d="M8.4 12h5.6M8.4 18h5.6M8.4 24h4.6" stroke="${ink}" stroke-width="1.6" stroke-linecap="round" opacity=".7"/><path d="M21.5 12.2h21" stroke="${ink}" stroke-width="2.8" stroke-linecap="round"/><path d="M21.5 20.5h24M21.5 26.5h21M21.5 32.5h23M21.5 38.2h14" stroke="${ink}" stroke-width="1.7" stroke-linecap="round" opacity=".85"/><path d="M50.6 19.4c4.1-.3 8.4-.2 12.4 0 .3 5.3.2 10.6 0 15.9-4.1.3-8.3.3-12.4 0-.3-5.3-.3-10.6 0-15.9z" fill="#FFFFFF" stroke="${edge}" stroke-width="1.1"/><path d="M52.2 33.3l3.6-5.1 2.6 3.2 1.9-2.2 2.1 4.1z" fill="#8FB3D9"/><path d="M58.9 23.6h.01" stroke="#E0B45A" stroke-width="3.2" stroke-linecap="round"/></svg>`;
 }
 const api={KEY,HINT,HOMES,CLASS,FILE,eligible,home,front,tool,value:()=>value,set,art,subscribe(fn){
  if(typeof fn!=='function')return()=>{};
  listeners.add(fn);
  return()=>listeners.delete(fn);
 },get painted(){return painted;}};
 root.ReserveDarkPages=api;
 if(typeof module==='object'&&module.exports)module.exports=api;
 // In the extension it starts and stops with "Native page appearance" (Canvas pages), with "On Canvas" and with the
 // page switch, like every early effect; without the feature list (tests) nothing starts.
 // The feature list is looked up when it is used and never kept from loading: where Edge ran this file before
 // features.js (it does after a restart), features.js joins it as it arrives, or the page once it is parsed. A page that may be dark joins at once (its
 // first frame waits for these colours); an assignment's own page in the light joins at once or not at all (nothing
 // waits and nothing listens there); every other page joins a moment after loading.
 if(root.document){
  const handIn=/^\/(?:courses|groups)\/\d+\/assignments\/\d+(?:\/|$)/i.test(pathOf(root.location));
  if(handIn&&value!=='dark')join();
  else if(handIn||eligible(root.location)||home(root.location))wait();
  else if(typeof root.setTimeout==='function')root.setTimeout(wait,0);
 }
})(globalThis);
