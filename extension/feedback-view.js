/* Feedback: every piece of returned work across the courses, newest first, with what the teacher wrote (comments and
   rubric comments), and a mark where a file of it lives in Canvas (the handed-in file, where any annotations are; a
   file or recording the teacher attached). It is the second view of the Grades page (two drawn tags under the
   heading) and a Home module. Read only: it reads the student's own submission with the request api.js already makes
   for AI help (readSubmissionFeedback), ten at a time while the view or the module is on screen, and draws what came
   back. Scores stay hidden, in the words too, until the student presses Show grades, and again while the screen is
   shared (Screen sharing). Nothing is written to Canvas,
   nothing is kept beyond this page. The sorting and grouping are feedback-model.js; styles feedback.css. Creator: Flzsh. */
(function(root,factory){const api=factory(root);root.ReserveFeedback=api;if(typeof module==='object'&&module.exports)module.exports=api;})(globalThis,function(root){
 'use strict';
 const Model=()=>root.ReserveFeedbackModel||(typeof module==='object'&&module.exports?require('./feedback-model.js'):null);
 // Canvas's own address, as the rest of Canvas Harness has it (site.js); a link stays on this Canvas when that is not loaded.
 const origin=()=>{try{return String(root.ReserveSite?.origin?.()||'');}catch{return '';}};
 const on=id=>!root.ReserveFeatures||root.ReserveFeatures.enabled(id);
 // Screen sharing (demo-mode.js, when this build has it) hides the scores here too: a score shows only when the student
 // asked for it (Show grades) and the screen is not being shared. Any one of its own signals is enough: the mark on the
 // page, its state, or the flag it keeps on this device (already there before its first pass on a page load).
 function sharing(){
  try{
   if(root.document?.documentElement?.hasAttribute?.('data-rd-demo'))return true;
   const demo=root.ReserveDemoMode;if(!demo)return false;
   if(demo.state?.()?.on===true)return true;
   return typeof demo.FLAG==='string'&&root.localStorage?.getItem?.(demo.FLAG)==='1';
  }catch{return false;}
 }
 const scoresShown=c=>c?.s?.showGrades===true&&!sharing();
 // Finished reads, kept for this page only (account, work and the time it was graded make the key, so a new grade or
 // another account reads again). Bounded.
 const CACHE=new Map();
 function remember(id,value){CACHE.delete(id);CACHE.set(id,value);while(CACHE.size>400)CACHE.delete(CACHE.keys().next().value);}

 // ---- drawings: one pen (24 units), flat washes set a little off the ink, the menu bar's palette ----
 const svg=(cls,box,body)=>`<svg class="${cls}" viewBox="${box}" aria-hidden="true" focusable="false">${body}</svg>`;
 const ART={
  grades:svg('fb-art','0 0 24 24','<path class="fb-w fb-w-sky" d="M5.4 3.9c4.4-.3 8.9-.3 13.3 0l.3 16.4c-4.6.3-9.1.3-13.7 0z" transform="translate(1.1 1.3)"/><path class="fb-k" d="M7.6 3.7c3.7-.2 7.4-.2 11.1.1l.3 16.5c-4.6.3-9.1.3-13.7 0L5.2 3.9c1.5-.1 3-.2 4.7-.2"/><path class="fb-d" d="M8.2 8.6c1.4-.1 2.8-.1 4.2 0M8.2 12c2.6-.1 5.2-.1 7.8 0M8.2 15.4c1.9-.1 3.8-.1 5.6 0"/><path class="fb-g" d="M14.2 8.1l1.3 1.4 2.3-2.9"/>'),
  feedback:svg('fb-art','0 0 24 24','<path class="fb-w fb-w-gold" d="M4.4 5c5-.5 10-.5 15 0l.2 9.4c-2.6.3-5.3.4-7.9.4l-3.8 3.4.3-3.5c-1.3-.1-2.5-.2-3.8-.3z" transform="translate(1.1 1.3)"/><path class="fb-k" d="M6.8 4.8c4.2-.3 8.4-.3 12.6.2l.2 9.4c-2.6.3-5.3.4-7.9.4l-3.8 3.4.3-3.5c-1.3-.1-2.5-.2-3.8-.3L4.2 5.1c1.6-.2 3.3-.3 5-.4"/><path class="fb-d" d="M7.4 8.6c2.9-.2 5.8-.2 8.8 0M7.4 11.4c1.9-.1 3.8-.1 5.6 0"/>'),
  // the handed-in file, with a teacher's pen loop on it
  file:svg('fb-mark-art','0 0 24 24','<path class="fb-w fb-w-paper" d="M6 3.4c2.9-.1 5.8-.1 8.6 0l4 4.2.1 12.8c-4.2.3-8.4.3-12.6 0z" transform="translate(1 1.2)"/><path class="fb-k" d="M8.4 3.3c2.1-.1 4.2-.1 6.2.1l4 4.2.1 12.8c-4.2.3-8.4.3-12.6 0L6 3.5c1-.1 2-.1 3-.2"/><path class="fb-d" d="M14.5 3.6l.1 4.1 4 .1"/><path class="fb-r" d="M8.6 14.6c1.2-1.8 2.9-1.9 3.2-.6.3 1.5-2.1 2.5-1.5 3.6.6 1 2.7.2 4.4-1.6"/>'),
  // a file the teacher attached: a page under a paper clip
  clip:svg('fb-mark-art','0 0 24 24','<path class="fb-w fb-w-sky" d="M5.6 5.2c3.9-.2 7.8-.2 11.7 0l.2 14.6c-4 .3-8 .3-12 0z" transform="translate(1 1.2)"/><path class="fb-k" d="M8 5.1c3.1-.1 6.2-.1 9.3.1l.2 14.6c-4 .3-8 .3-12 0L5.4 5.3c1-.1 2-.2 3.1-.2"/><path class="fb-d" d="M7.8 13.6c2.4-.1 4.8-.1 7.2 0M7.8 16.4c1.6-.1 3.2-.1 4.8 0"/><path class="fb-k" d="M13.6 9.6V4.2c0-1.6 2.8-1.6 2.8 0v6.6c0 2.6-4.4 2.6-4.4 0V6.2"/>'),
  // a recorded comment
  voice:svg('fb-mark-art','0 0 24 24','<path class="fb-w fb-w-sage" d="M9.6 4.4c1.6-1 3.6-1 5 0l.2 7.6c-1.4 1.2-3.6 1.2-5.2 0z" transform="translate(1 1.2)"/><path class="fb-k" d="M9.6 4.4c1.6-1 3.6-1 5 0l.2 7.6c-1.4 1.2-3.6 1.2-5.2 0L9.5 5.4"/><path class="fb-k" d="M6.6 10.6c.2 3.4 2.6 5.4 5.6 5.4s5.4-2 5.6-5.4M12.2 16.2v3.6M9.2 20c2-.2 4-.2 6 0"/>'),
  rubric:svg('fb-rubric-art','0 0 24 24','<path class="fb-w fb-w-sage" d="M4 5c5.4-.3 10.8-.3 16.2 0l.2 13.8c-5.5.3-11 .3-16.4 0z" transform="translate(1 1.2)"/><path class="fb-k" d="M6.4 4.9c4.6-.2 9.2-.2 13.8.1l.2 13.8c-5.5.3-11 .3-16.4 0L3.8 5.1c1.4-.1 2.9-.2 4.4-.2"/><path class="fb-d" d="M4.2 9.6c5.4-.2 10.8-.2 16.2 0M4.2 14.2c5.4-.2 10.8-.2 16.2 0M9.8 5.2l.1 13.5"/>'),
  // a course whose comments Canvas keeps closed: a folder tied with string
  closed:svg('fb-closed-art','0 0 40 32','<path class="fb-w fb-w-manila" d="M3.6 8.2l9-.3 2.4 2.6 21-.1.4 17.4c-11 .5-21.9.5-32.8 0z" transform="translate(1.2 1.4)"/><path class="fb-k" d="M6.4 8.1l6.2-.2 2.4 2.6 21-.1.4 17.4c-11 .5-21.9.5-32.8 0L3.4 8.3c1.3-.1 2.8-.1 4.4-.2"/><path class="fb-d" d="M3.8 13.4c10.8-.4 21.6-.4 32.4 0"/><path class="fb-r" d="M19.6 10.6c.3 5.8.2 11.6-.1 17.4M19.5 17.6c-2.6-2.4-5.6-1.6-4.6.4 1 1.8 3.6.2 4.6-.4zM19.7 17.6c2.4-2.6 5.6-1.8 4.8.2-.8 1.8-3.6.4-4.8-.2zM19.4 18c-1.4 1.6-2.4 3.4-2.8 5.4M19.8 18c1.4 1.4 2.6 3 3.2 5"/>'),
  // nothing written yet: an empty note slip and a pencil laid beside it
  empty:svg('fb-empty-art','0 0 112 64','<path class="fb-s" d="M14 57.4c26-1.8 58-1.8 86-.2-.6 2.4-8 3.4-18 3.6-18 .6-40 .5-56-.2-7-.4-11.6-1.4-12-3.2z"/><path class="fb-w fb-w-paper" d="M26 10.6c17-.8 34-.8 51 .2l1.2 33.4c-6.4.6-12.8.8-19.2.8l-11.4 9.4.6-9.4c-7.2-.2-14.4-.5-21.6-1z" transform="translate(1.6 1.8)"/><path class="fb-k" d="M33 10.4c14.6-.6 29.2-.5 44 .4l1.2 33.4c-6.4.6-12.8.8-19.2.8l-11.4 9.4.6-9.4c-7.2-.2-14.4-.5-21.6-1L25.4 10.8c3-.2 6.2-.3 9.6-.4"/><path class="fb-d fb-faint" d="M34 20.6c4-.2 8-.2 12 0M34 27.4c2.6-.1 5.2-.1 7.8 0"/><path class="fb-h" d="M66.6 40.4l3.2-3.2M70.4 40.6l3.2-3.2M74 40.4l2.6-2.6"/><path class="fb-w fb-w-gold" d="M82.6 47.6l17.4-12.2 3.4 4.6-17.4 12.2z" transform="translate(1 1.2)"/><path class="fb-k" d="M82.6 47.6l17.4-12.2 3.4 4.6-17.4 12.2-4.8 1.6.3-5.2"/><path class="fb-d" d="M85.6 52.2l-3-4.6M97.4 37.2l3.4 4.8"/>'),
  // a course mark when course art is off: a course-colour wash under a hand-drawn ring
  dot:svg('fb-dot','0 0 14 14','<path class="fb-dot-w" d="M7.3 2.9c2.4-.1 4.1 1.8 4 4.2-.1 2.4-1.9 4.1-4.3 4C4.6 11 2.9 9.2 3 6.8c.1-2.3 1.9-3.9 4.3-3.9z"/><path class="fb-dot-k" d="M6.9 2.3c2.6-.1 4.6 1.9 4.5 4.5-.1 2.6-2.1 4.5-4.7 4.4C4.1 11.1 2.2 9.1 2.3 6.5 2.4 4.1 4.4 2.3 6.9 2.3c.9 0 1.7.3 2.3.7"/>'),
  // a comment still being read: two faint pen lines where its words will be
  wait:svg('fb-wait-art','0 0 160 16','<path class="fb-d" d="M2 4.6c22-1.4 46 .9 72-.4s54-.7 84 .2M2 12c18-.9 38 .7 58-.2"/>')
 };

 // ---- the controller: what is read, when, and the view's own state (which tag, how many) ----
 function create({client,user,container=null,snapshot=()=>null,onChange=()=>{},onAuthError=()=>{}}={}){
  const M=Model(),owner=String(user?.id??'');
  let view='grades',limit=M.PAGE,dead=false,authError='',paused='',context=null,queued=false;
  const running=new Map(),queue=[],facts=new WeakMap();
  const id=e=>owner+'|'+e.key+'|'+e.at;
  function changed(){if(dead||queued)return;queued=true;Promise.resolve().then(()=>{queued=false;if(!dead)onChange();});}
  const pageOn=c=>view==='feedback'&&c?.workspace==='grades';
  const moduleOn=c=>c?.workspace==='work'&&c.workPage!=='assignments'&&on('planner')&&!!root.ReserveWorkspaceArrange?.snapshot?.(c.s||{})?.order?.includes('feedback');
  const mine=c=>!!c&&!!owner&&String(c.user?.id??'')===owner&&!c.demo&&typeof client?.readSubmissionFeedback==='function';
  function entries(c,scope){return M.graded(c?.items,{courseId:scope==='page'?String(c?.state?.courseId||'all'):'all',courses:c?.courses});}
  // Read only what is on screen: the page's first `limit` pieces of work, or the module's newest few.
  function wanted(c){
    if(!mine(c)||authError||paused)return [];
    if(pageOn(c))return entries(c,'page').slice(0,limit);
    if(moduleOn(c))return entries(c,'all').slice(0,M.MODULE);
    return [];
  }
  function ensure(c){
   // leaving the Grades page puts its Grades tag back, so the toolbar's Grades always opens on grades
   if(c?.workspace!=='grades'&&context?.workspace==='grades')view='grades';
   context=c;if(dead)return;
   const want=wanted(c),ids=new Set(want.map(id));
   for(const [key,controller]of running)if(!ids.has(key))controller.abort();
   queue.length=0;for(const e of want){const key=id(e);if(!CACHE.has(key)&&!running.has(key))queue.push(e);}
   pump();
  }
  function pump(){while(!dead&&!authError&&!paused&&running.size<2&&queue.length)void read(queue.shift());}
  async function read(e){
   const key=id(e),controller=new AbortController();running.set(key,controller);changed();
   try{
    const data=await client.readSubmissionFeedback(e.item.courseId,e.item.id,{user:{id:owner},signal:controller.signal});
    if(!controller.signal.aborted&&!dead)remember(key,{state:'ready',data});
   }catch(error){
    const code=String(error?.code||'');
    if(controller.signal.aborted||dead||code==='cancelled')return;
    if(code==='auth'){authError=String(error?.message||'Sign in to Canvas again.').slice(0,200);for(const c of running.values())c.abort();queue.length=0;onAuthError(error);}
    else if(code==='403'||code==='404')remember(key,{state:'hidden'});
    else if(code==='rate'||code==='limit'){paused=String(error?.message||'Canvas asked to wait.').slice(0,200);queue.length=0;}
    else remember(key,{state:'error',error:String(error?.message||'Canvas did not answer.').slice(0,200)});
   }finally{if(running.get(key)===controller)running.delete(key);if(!dead){changed();pump();}}
  }
  // what the model needs to lay out the rows: every entry's read, a running one as loading
  function results(list){
    const map=new Map();
    for(const e of list){const key=id(e);if(running.has(key))map.set(e.key,{state:'loading'});else if(CACHE.has(key))map.set(e.key,CACHE.get(key));}
    return map;
  }
  // What was handed in and who teaches, from the snapshot as it stands (once per snapshot).
  function known(){
    const s=snapshot();
    if(!s||typeof s!=='object')return {handed:new Map(),staff:new Map()};
    let f=facts.get(s);
    if(!f){f={handed:M.handedIn(s.assignments),staff:M.staffOf(s.courses)};facts.set(s,f);}
    return f;
  }
  function digestOf(c){
    const {staff}=known(),show=scoresShown(c);
    return (e,data)=>
      M.digest(data,{selfId:owner,staff:staff.get(String(e.item.courseId))||null,showGrades:show,rubric:e.item.rubric,known:{score:e.item.score,grade:e.item.grade}});
  }
  // A press on a tag, on Older feedback or on Try again (heard before the dashboard's own handler, so a way in from
  // Home that also changes the page finds the Feedback tag chosen).
  function press(event){
   const el=event.target?.closest?.('[data-fb-view],[data-fb-more],[data-fb-retry]');
   if(!el||dead||container&&!container.contains(el))return;
   if(el.hasAttribute('data-fb-view'))view=el.getAttribute('data-fb-view')==='feedback'?'feedback':'grades';
   else if(el.hasAttribute('data-fb-more'))limit+=M.PAGE;
   else{paused='';for(const [key,value]of CACHE)if(key.startsWith(owner+'|')&&value.state==='error')CACHE.delete(key);}
   if(context)ensure({...context,...(el.hasAttribute('data-rd-action')&&el.dataset.tab==='grades'?{workspace:'grades'}:{})});
   changed();
  }
  container?.addEventListener?.('click',press,true);
  // Screen sharing turned on or off while the page is open: drawn again at once, with or without the scores.
  let shared=null;
  try{
    const page=root.document?.documentElement;
    if(page&&typeof root.MutationObserver==='function'){shared=new root.MutationObserver(()=>changed());shared.observe(page,{attributes:true,attributeFilter:['data-rd-demo']});}
  }catch{shared=null;}
  function destroy(){
    dead=true;
    for(const c of running.values())c.abort();
    running.clear();
    queue.length=0;
    container?.removeEventListener?.('click',press,true);
    shared?.disconnect?.();
    shared=null;
  }
  // Only the signed-in student's own Canvas is read: in the demo, or with no client, Feedback is not offered at all.
  return {
    ensure,
    destroy,
    press,
    usable:mine,
    showing:c=>pageOn(c)&&on('grades')&&mine(c),
    view:()=>view,
    limit:()=>limit,
    authError:()=>authError,
    paused:()=>paused,
    owner,
    entries,
    results,
    known,
    digestOf,
   // (tests) start on a view
   setView(v){view=v==='feedback'?'feedback':'grades';}};
 }

 // ---- drawing the words ----
 const number=v=>new Intl.NumberFormat('en-US',{maximumFractionDigits:2}).format(v);
 function scoreOf(item){if(Number.isFinite(item.score))return number(item.score)+(Number.isFinite(item.points)?' / '+number(item.points):'');return String(item.grade||'');}
 // words with the hidden spans drawn as a pencilled-over strip
 const words=(parts,E)=>parts.map(p=>p.t==='hidden'?'<span class="fb-hid" role="img" aria-label="Score hidden"></span>':E(p.v)).join('');
 const courseOf=(c,item)=>c.courseMap?.get?.(String(item.courseId))||(c.courses||[]).find(x=>String(x.id)===String(item.courseId))||null;
 const shortName=course=>course?.shortName||course?.name||'Course';
 function courseMark(course){const art=root.ReserveCourseArt;return course?.id&&on('course-art')&&typeof art?.mini==='function'?art.mini(course,{place:'row'})||ART.dot:ART.dot;}
 const tone=course=>`--rd-course:${String(course?.color||'#7c718d').replace(/[^#\w(),.% -]/g,'')}`;
 const day=(c,h,at)=>at?h.formatDate(at,c.s.timeZone,{month:'short',day:'numeric'}):'';

 function note(comment,c,h,url){
  const {E}=h,marks=[comment.files?`<a class="fb-mark" href="${E(url)}">${ART.clip}<span>${comment.files>1?'Teacher’s files':'Teacher’s file'}</span></a>`:'',comment.media?`<a class="fb-mark" href="${E(url)}">${ART.voice}<span>Recording</span></a>`:''].join('');
  return `<figure class="fb-note" data-who="${E(comment.who)}">${comment.text?`<blockquote>${words(comment.parts,E)}</blockquote>`:''}${marks?`<p class="fb-marks">${marks}</p>`:''}<figcaption>${comment.who==='peer'?'Peer review · ':''}${E(day(c,h,comment.at))}</figcaption></figure>`;
 }
 function card(row,c,h,f){
  const {E}=h,
    item=row.item,
    course=courseOf(c,item),
    M=Model(),
    url=M.submissionUrl(origin(),item,f.owner)||h.assignmentLink?.(item)||'',
    score=scoresShown(c)?scoreOf(item):'';
  const handed=M.fileToView(f.known().handed.get(row.key));
  const head=`<div class="fb-head">${courseMark(course)}<a class="fb-title" href="${E(url)}">${E(item.name||'Untitled work')}</a><small class="fb-meta"><span>${E(shortName(course))}</span><span>Returned ${E(day(c,h,row.at))}</span></small>${score?`<span class="fb-score">${E(score)}</span>`:''}</div>`;
  let body='';
  if(row.state==='queued'||row.state==='loading')body=`<p class="fb-reading">${ART.wait}<span>Reading…</span></p>`;
  else if(row.state==='error')body=`<p class="fb-trouble"><span>${E(row.error||'Canvas did not answer.')}</span><button type="button" class="rd-text-button" data-fb-retry>Try again</button></p>`;
  else if(row.digest){
   const d=row.digest;
   body=(d.comments.length?`<div class="fb-notes">${d.comments.map(x=>note(x,c,h,url)).join('')}</div>`:'')+
    (d.rubric.length?`<div class="fb-rubric"><p class="fb-rubric-head">${ART.rubric}<span>Rubric</span></p><dl>${d.rubric.map(r=>`<div><dt>${E(r.label)}</dt><dd>${words(r.parts,E)}</dd></div>`).join('')}</dl></div>`:'')+
    (handed?`<p class="fb-marks fb-marks-own"><a class="fb-mark" href="${E(url)}">${ART.file}<span>Your file</span></a></p>`:'');
  }
  return `<li class="fb-card" data-rd-key="fb-${E(row.key)}" data-state="${E(row.state)}" style="${tone(course)}">${head}${body}</li>`;
 }
 function quietRow(row,c,h,f){
  const {E}=h,
    item=row.item,
    course=courseOf(c,item),
    M=Model(),
    url=M.submissionUrl(origin(),item,f.owner)||'',
    visible=scoresShown(c),
    handed=M.fileToView(f.known().handed.get(row.key));
  return `<li class="fb-quiet-row" data-rd-key="fbq-${E(row.key)}" style="${tone(course)}">${courseMark(course)}<a href="${E(url)}">${E(item.name||'Untitled work')}</a><small>${E(shortName(course))} · ${row.state==='hidden'?'Closed in Canvas':E(day(c,h,row.at))}</small>${handed?`<a class="fb-mark fb-mark-small" href="${E(url)}">${ART.file}<span>Your file</span></a>`:''}${visible&&scoreOf(item)?`<span class="fb-score fb-score-small">${E(scoreOf(item))}</span>`:''}</li>`;
 }

 // The two tags under the Grades heading. A tag is a drawing and a name; the chosen one carries the clay line.
 function switcher(c,h){
  const f=c?.feedback;if(!f||!on('grades')||!f.usable(c))return '';const view=f.view();
  return `<div class="fb-switch" role="group" aria-label="Grades and feedback" data-rd-key="fb-switch"><button type="button" class="fb-tag" data-fb-view="grades" data-rd-key="fb-tag-grades" aria-pressed="${view==='grades'}">${ART.grades}<span>Grades</span></button><button type="button" class="fb-tag" data-fb-view="feedback" data-rd-key="fb-tag-feedback" aria-pressed="${view==='feedback'}">${ART.feedback}<span>Feedback</span></button></div>`;
 }
 function showing(c){return !!c?.feedback?.showing?.(c);}

 // The Feedback page.
 function render(c,h){
  // (the heading says what the setting is; the scores themselves follow scoresShown)
  const f=c.feedback,M=Model(),{E}=h,visible=c.s.showGrades===true,scope=String(c.state?.courseId||'all');
  const one=scope==='all'?null:courseOf(c,{courseId:scope});
  const heading=`<div class="rd-page-heading fb-heading"><div><h1>Feedback</h1><p class="rd-grade-privacy">${scope==='all'?'Your courses':E(shortName(one))} · From Canvas${visible?'':' · Grades are hidden'} <button type="button" class="rd-text-button" data-rd-action="grades-visibility">${visible?'Hide grades':'Show grades'}</button></p></div><a class="rd-button rd-button--outline" href="${E(origin())}${scope==='all'?'/grades':'/courses/'+E(scope)+'/grades'}">Canvas gradebook${scope==='all'?'s':''} <span aria-hidden="true">↗</span></a></div>`;
  const all=f.entries(c,'page'),shown=all.slice(0,f.limit()),res=f.results(shown),dayOf=v=>h.dayKey(v,c.s.timeZone);
  const L=M.layout(all,res,{limit:f.limit(),now:c.now,dayOf,digestOf:f.digestOf(c)});
  let body='';
  if(f.authError())body=`<div class="fb-state" data-rd-key="fb-auth">${ART.closed}<p><strong>${E(f.authError())}</strong></p></div>`;
  else if(!all.length)body=`<div class="fb-state fb-empty" data-rd-key="fb-empty">${ART.empty}<p><strong>No feedback yet</strong></p></div>`;
  else{
   const closed=L.closed.map(cid=>{
     const course=courseOf(c,{courseId:cid});
     return `<li class="fb-closed" data-rd-key="fb-closed-${E(cid)}" style="${tone(course)}">${ART.closed}<span><strong>${E(shortName(course))}</strong><small>Comments closed in Canvas</small></span><a class="rd-text-button fb-out" href="${E(origin())}/courses/${E(cid)}/grades">Open <span aria-hidden="true">↗</span></a></li>`;
   }).join('');
   // (a course whose comments are closed is said once, by its own note: "nothing written" is for work that came back)
   const listed=L.groups.reduce((n,g)=>n+g.entries.length,0),nothing=listed>0&&!L.written&&!L.waiting&&!L.errors&&!L.more;
   const groups=L.groups.map(g=>`<section class="fb-group" data-rd-key="fb-g-${E(g.key)}" aria-label="${E(g.label)}"><h2 class="fb-when">${E(g.label)}</h2>${g.cards.length?`<ol class="fb-cards">${g.cards.map(r=>card(r,c,h,f)).join('')}</ol>`:''}${g.quiet.length?`<details class="fb-quiet" data-rd-key="fb-q-${E(g.key)}"${nothing||!g.cards.length&&g.quiet.length<=3?' open':''}><summary><span>${g.quiet.length} without comments</span></summary><ul>${g.quiet.map(r=>quietRow(r,c,h,f)).join('')}</ul></details>`:''}</section>`).join('');
   body=(nothing?`<div class="fb-state fb-empty" data-rd-key="fb-empty">${ART.empty}<p><strong>No written feedback yet</strong></p></div>`:'')+
    (closed?`<ul class="fb-closed-list">${closed}</ul>`:'')+groups+
    (f.paused()?`<p class="fb-trouble" data-rd-key="fb-paused"><span>${E(f.paused())}</span><button type="button" class="rd-text-button" data-fb-retry>Try again</button></p>`:'')+
    (L.more?`<div class="fb-more-row"><button type="button" class="rd-button rd-button--outline fb-more" data-fb-more data-rd-key="fb-more">Older feedback</button></div>`:'');
  }
  // (on the same sheet as the Grades page, so the two tags change what lies on it and not the page)
  return `<div class="rd-grade-layout fb-page">${heading}${switcher(c,h)}<div class="fb" data-rd-key="feedback" data-scope="${E(scope)}">${body}</div></div>`;
 }

 // ---- Home's module: the newest written feedback, a line of each ----
 function moduleAvailable(){return on('grades');}
 function renderModule(c,h){
  const f=c?.feedback,M=Model(),{E}=h;if(!f)return '';
  const all=f.usable(c)?f.entries(c,'all'):[],res=f.results(all.slice(0,M.MODULE)),found=M.latest(all,res,{n:3,digestOf:f.digestOf(c)}),rows=found.rows;
  // (a pause Canvas asked for, or a sign-in to redo, stops the reads: no endless Reading…)
  const waiting=found.waiting&&!f.paused()&&!f.authError();
  const go=`data-rd-action="workspace" data-tab="grades" data-fb-view="feedback"`;
  if(rows.length)return `<ul class="fb fb-mod">${rows.map(r=>{const course=courseOf(c,r.item);return `<li data-rd-key="fbm-${E(r.key)}" style="${tone(course)}"><button type="button" class="feedback-row fb-mod-row" ${go}>${courseMark(course)}<strong>${E(r.item.name||'Untitled work')}</strong><span>${words(M.preview(r.digest),E)}</span></button></li>`;}).join('')}</ul>${waiting?'<p class="rd-widget-note">Reading…</p>':''}`;
  if(waiting)return `<p class="fb fb-mod-wait">${ART.wait}<span>Reading…</span></p>`;
  return `<div class="fb fb-mod-empty">${ART.empty}<p>No feedback yet</p></div>`;
 }
 function moduleOpener(c,h){return c?.feedback?.usable?.(c)?`<button type="button" class="rd-text-button rd-widget-link" data-rd-action="workspace" data-tab="grades" data-fb-view="feedback">All feedback</button>`:'';}

 return {create,render,switcher,showing,renderModule,moduleOpener,moduleAvailable,sharing,ART,CACHE};
});
