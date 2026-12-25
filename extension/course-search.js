/*! @preserve Canvas Harness original creator: Flzsh. Project: org.flzsh.canvas-harness. */
// Course search: type a word in Quick open (Ctrl K) and see every page, assignment, announcement, discussion and file
// of a course that holds it, with the matching line; a press opens it in Canvas.
//
// Where the words come from (only what the student can already open, through the extension's own Canvas reads):
//   free     the dashboard's saved assignments (their instructions), the Materials list of the course (pages, files,
//            module items, the front page and syllabus), the Course hub's announcements
//   asked    while that course is open (selected in Canvas Harness, or a Canvas page of it): the Materials list and the
//            announcements when they are not on hand, then each page's text and each discussion's prompt (never the
//            replies), one read every 1.6 s, at most 40 pages and 10 prompts a round, a full round at most every
//            12 hours; nothing while the tab is hidden, while a quiz is being taken, or in another tab doing the same.
// Saved on this device only (chrome.storage.local, its own keys "reserve:search:<school>:<account>:..."), capped by
// course-search-index.js (LIMITS); "Clear" under the results forgets all of it.
// Hooks: toolbox.js creates it (create), adds its rows to Quick open's typed results (find), draws them (decorate),
// and wakes it when Quick open opens (wake). Pure index and ranking: course-search-index.js.
(function(root){
 'use strict';
 const X=()=>root.ReserveCourseSearchIndex||(typeof module!=='undefined'&&typeof require==='function'?require('./course-search-index.js'):null);
 const site=()=>{
   try{const o=root.ReserveSite?.origin?.();return typeof o==='string'&&/^https?:\/\/[^/]+$/.test(o)?o:'';}catch{return '';}
 }; // this school's Canvas (site.js), or '' (then nothing is taken)
 const feature=id=>!root.ReserveFeatures||root.ReserveFeatures.enabled(id);
 const TIMING=Object.freeze({forget:30*864e5,first:4000,gap:1600,stale:12*3600e3,poll:20000,retry:10*60e3,again:2*60e3,courseCheck:5000,scope:4000,reads:40,prompts:10,touch:3600e3});
 const KIND_NAME={page:'Page',assignment:'Assignment',quiz:'Quiz',announcement:'Announcement',discussion:'Discussion',file:'File',syllabus:'Syllabus'};
 // The course menu's own drawings (course-nav-art.js) for each kind; Quick open's line icons when that menu is off.
 const NAV_ART={page:'pages',assignment:'assignments',quiz:'quizzes',announcement:'announcements',discussion:'discussions',file:'files',syllabus:'syllabus'};
 const LINE_ICON={page:'book',assignment:'list',quiz:'list',announcement:'mail',discussion:'mail',file:'folder',syllabus:'book'};
 const quizTaking=location=>/\/quizzes\/[^/?#]+\/(?:take|resume)(?:[/?#]|$)/i.test(String(location?.href||location?.pathname||''));
 const escape=value=>root.ReserveUI?.escapeHTML?root.ReserveUI.escapeHTML(value):String(value==null?'':value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
 // An address inside this course on this school's Canvas, or ''.
 function canvasLink(value,courseId){
  try{
    const base=site();
    if(!base)return '';
    const u=new URL(String(value||''),base);
    if(u.origin!==base||u.protocol!=='https:'||u.username||u.password)return '';
    const m=u.pathname.match(/^\/courses\/(\d+)\/./);
    if(!m||courseId&&m[1]!==String(courseId))return '';
    return u.href;
  }catch{return '';}
 }
 const linkKey=value=>{try{const base=site();if(!base)return '';const u=new URL(String(value||''),base);return u.origin===base?u.pathname.replace(/\/+$/,''):'';}catch{return '';}};
 const isoOf=value=>{const at=Date.parse(value||'');return Number.isFinite(at)?new Date(at).toISOString():'';};
 const itemsOf=catalog=>Array.isArray(catalog)?catalog:Array.isArray(catalog?.items)?catalog.items:[];

 // ---- the course's documents, from what is on hand (pure: the tests call it)
 // bodies: page slug -> HTML read now; texts: document key -> text kept from an earlier read; prompts: topic id -> HTML.
 function sourceDocs({courseId,assignments=[],raw=null,catalog=null,announcements=[],bodies={},texts={},prompts={}}={}){
  const I=X(),cid=String(courseId||''),out=new Map(),M=root.ReserveMaterials,ORIGIN=site();
  if(!I||!ORIGIN||!/^\d+$/.test(cid))return [];
  const add=doc=>{if(doc&&doc.u&&!out.has(doc.k))out.set(doc.k,doc);};
  const work=new Set(),topics=new Set();
  for(const a of Array.isArray(assignments)?assignments:[]){
   if(!a||typeof a!=='object'||String(a.course_id??a.courseId??'')!==cid)continue;
   if(a.published===false||a.workflow_state==='deleted'||a.workflow_state==='unpublished')continue;
   const id=String(a.id??'');if(!/^(?:quiz-)?\d+$/.test(id))continue;
   const types=Array.isArray(a.submission_types)?a.submission_types:[],topic=a.discussion_topic&&typeof a.discussion_topic==='object'?a.discussion_topic:null;
   const kind=/^quiz-/.test(id)||types.includes('online_quiz')?'quiz':topic||types.includes('discussion_topic')?'discussion':'assignment';
   const url=canvasLink(kind==='discussion'&&topic?.html_url||a.html_url,cid)||(/^\d+$/.test(id)?`${ORIGIN}/courses/${cid}/assignments/${id}`:'');
   const locked=a.locked_for_user===true||a.locked===true;
   if(topic?.id!=null)topics.add(String(topic.id));if(a.quiz_id!=null)work.add('q'+String(a.quiz_id));
   work.add(I.fold(a.name||''));
   add(I.makeDoc({key:'a:'+id,kind,title:a.name,url,html:locked?'':String(a.description||topic?.message||''),at:a.updated_at,assignmentId:id,courseId:cid}));
  }
  const items=Array.isArray(catalog)||catalog?.items?itemsOf(catalog):raw&&M?.normalizeCatalog?itemsOf(M.normalizeCatalog(raw)):[];
  const pages=new Map();
  for(const p of [...(Array.isArray(raw?.pages)?raw.pages:[]),...(raw?.frontPage&&typeof raw.frontPage==='object'?[raw.frontPage]:[])])
    if(p&&(p.url||p.page_url))pages.set(String(p.url||p.page_url),p);
  const files=new Map((Array.isArray(raw?.files)?raw.files:[]).filter(f=>f&&f.id!=null).map(f=>[String(f.id),f]));
  for(const item of items){
   if(!item||String(item.courseId)!==cid)continue;
   const where=String(item.moduleName||''),locked=item.locked===true;
   if(item.kind==='Page'||item.kind==='FrontPage'){
    const slug=String(item.pageUrl||'');
    if(!slug)continue;
    const key='p:'+slug,page=pages.get(slug)||(item.kind==='FrontPage'&&raw?.frontPage&&typeof raw.frontPage==='object'?raw.frontPage:null);
    const html=locked?'':typeof bodies[slug]==='string'?bodies[slug]:typeof page?.body==='string'?page.body:null;
    add(I.makeDoc({
      key,
      kind:'page',
      title:item.title,
      url:canvasLink(item.url,cid),
      ...(html!=null?{html}:{body:locked?'':texts[key]||''}),
      where,
      at:item.updatedAt,
      courseId:cid
    }));
   }else if(item.kind==='Syllabus')add(I.makeDoc({key:'s:'+cid,kind:'syllabus',title:item.title||'Course syllabus',url:canvasLink(item.url,cid),html:String(raw?.syllabusBody||''),courseId:cid}));
   else if(item.kind==='File'){
    const fileId=String(item.contentId||'');if(!/^\d+$/.test(fileId))continue;
    const file=files.get(fileId),name=String(file?.display_name||file?.filename||item.title||''),title=M?.displayTitle?.(item.title)||item.title;
    const folder=String(file?.folderPath||'');
    add(I.makeDoc({
      key:'f:'+fileId,
      kind:'file',
      title,
      url:locked?canvasLink(item.url,cid):`${ORIGIN}/courses/${cid}/files/${fileId}`,
      body:[name&&name!==title?name:'',folder&&!/^course files$/i.test(folder)?folder.replace(/^course files\//i,''):''].filter(Boolean).join('\n'),
      where,
      at:item.updatedAt,
      courseId:cid
    }));
   }else if(item.kind==='Discussion'){
    const id=String(item.contentId||'');if(topics.has(id)||work.has(I.fold(item.title||'')))continue;const key='d:'+(id||item.id);
    add(I.makeDoc({
      key,
      kind:'discussion',
      title:item.title,
      url:canvasLink(item.url,cid),
      ...(typeof prompts[id]==='string'&&!locked?{html:prompts[id]}:{body:locked?'':texts[key]||''}),
      where,
      courseId:cid
    }));
   }else if(item.kind==='Quiz'||item.kind==='Assignment'){
    const id=String(item.contentId||'');if(work.has('q'+id)||work.has(I.fold(item.title||''))||out.has('a:'+id)||out.has('a:quiz-'+id))continue;
    add(I.makeDoc({key:(item.kind==='Quiz'?'q:':'a:')+(id||item.id),kind:item.kind==='Quiz'?'quiz':'assignment',title:item.title,url:canvasLink(item.url,cid),body:'',where,courseId:cid}));
   }
  }
  for(const n of Array.isArray(announcements)?announcements:[]){
   if(!n||typeof n!=='object'||n.published===false||n.locked_for_user===true||n.workflow_state==='deleted'||n.user_can_see_posts===false)continue;
   if(n.context_code&&String(n.context_code)!=='course_'+cid)continue;
   const id=String(n.id??'');if(!/^\d+$/.test(id))continue;
   add(I.makeDoc({
     key:'n:'+id,
     kind:'announcement',
     title:n.title,
     url:canvasLink(n.html_url||n.url,cid)||`${ORIGIN}/courses/${cid}/discussion_topics/${id}`,
     html:String(n.message??n.body??''),
     at:n.posted_at||n.postedAt||n.created_at,
     courseId:cid
   }));
  }
  return [...out.values()];
 }

 // ---- drawings (the drawn menu bar's hand: ink #2B2A27, 1.35 lines, flat washes set a little off the line)
 const SVG=(body,label='')=>`<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"${label}>${body}</svg>`;
 const INK='var(--cs-ink,#2B2A27)';
 // Saved text: two sheets, the front one with a marked line.
 const SAVED_ART=SVG(`<path d="M8.6 4.4c3.4-.1 6.8-.1 10.2 0c.1 4.6 .1 9.2 0 13.8c-3.4 .1-6.8 .1-10.2 0c-.1-4.6-.1-9.2 0-13.8z" fill="#ECC5A0"/><path d="M7.6 3.3c3.6-.3 7.2-.3 10.8-.1c.2 4.9 .2 9.8 .1 14.7c-3.6 .2-7.2 .2-10.8 0c-.2-4.9-.2-9.8-.1-14.6c1-.1 2-.1 3-.1" fill="none" stroke="${INK}" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round"/><path d="M5.4 7.6c3.5-.1 7-.1 10.5 0c.1 4.7 .1 9.4 0 14.1c-3.5 .1-7 .1-10.5 0c-.1-4.7-.1-9.4 0-14.1z" fill="#FFFDF6"/><path d="M5.6 12.7c2.9-.2 5.8-.2 8.6 0c.1 .8 .1 1.5 0 2.3c-2.9 .2-5.8 .2-8.6 0c-.1-.8-.1-1.5 0-2.3z" fill="#F2DC8E"/><path d="M4.3 6.4c3.7-.2 7.4-.3 11.1-.1c.2 5 .3 10 .1 15c-3.7 .2-7.4 .2-11.1 0c-.2-5-.2-10-.1-14.9c1 0 2 0 3-.1" fill="none" stroke="${INK}" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round"/><path d="M6.6 10.6c2.3-.1 4.6-.1 6.9 0M6.6 13.8c2.5-.1 5-.1 7.4 0M6.6 17c1.8-.1 3.6-.1 5.3 0" fill="none" stroke="${INK}" stroke-width=".8" stroke-linecap="round" opacity=".7"/>`);
 // Clear: an eraser in its blue sleeve, a few crumbs.
 const ERASER_ART=SVG(`<g class="cs-eraser"><g transform="rotate(-24 12 12)"><path d="M5.4 10.4c4.8-.2 9.6-.2 14.4 0c.1 1.6 .1 3.2 0 4.8c-4.8 .2-9.6 .2-14.4 0c-.1-1.6-.1-3.2 0-4.8z" fill="#F7D6CF"/><path d="M13 10.3c2.3-.1 4.6-.1 6.8 0c.1 1.7 .1 3.3 0 5c-2.3 .1-4.6 .1-6.8 0c-.1-1.7-.1-3.3 0-5z" fill="#9DB4C8"/><path d="M4.2 9.2c5.2-.3 10.4-.3 15.6-.1c.2 2 .2 4 .1 6c-5.2 .3-10.4 .3-15.6 .1c-.2-2-.2-4-.1-6c1.1-.1 2.2-.1 3.4-.1" fill="none" stroke="${INK}" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round"/><path d="M12.2 9.3c.2 2 .2 4 .1 6" fill="none" stroke="${INK}" stroke-width="1.1" stroke-linecap="round"/></g></g><path d="M3.4 19.4c.6-.2 1.2-.3 1.8-.3M6.6 20.8c.5-.1 1-.1 1.5 0" fill="none" stroke="${INK}" stroke-width=".9" stroke-linecap="round" opacity=".6"/>`);
 function kindArt(kind){
  const nav=root.ReserveCourseNavArt?.icons?.[NAV_ART[kind]];
  if(typeof nav==='string'&&nav.startsWith('<svg'))return nav;
  return root.ReserveIcon?.(LINE_ICON[kind]||'book','rd-icon')||'';
 }
 // The text with its marked words: each piece escaped, the words in a <mark>.
 function marked(text,marks){
  const s=String(text==null?'':text),list=(Array.isArray(marks)?marks:[]).filter(m=>Array.isArray(m)&&m[0]>=0&&m[1]>m[0]&&m[1]<=s.length).sort((a,b)=>a[0]-b[0]);
  let out='',at=0;for(const [a,b] of list){if(a<at)continue;out+=escape(s.slice(at,a))+'<mark class="cs-mark">'+escape(s.slice(a,b))+'</mark>';at=b;}
  return out+escape(s.slice(at));
 }
 function rowInner(entry){
  const hit=entry.textHit||{},icon=root.ReserveIcon?.('external','rd-icon')||'';
  return `<span class="rd-quick-art cs-art" aria-hidden="true">${kindArt(hit.kind)}</span><span class="cs-text"><strong>${marked(entry.label,hit.titleMarks)}</strong>${hit.line?`<span class="cs-line">${marked(hit.line,hit.marks)}</span>`:''}</span><span class="cs-kind">${escape(KIND_NAME[hit.kind]||'')}</span><span class="rd-quick-go" aria-hidden="true">Open in Canvas ${icon}</span>`;
 }

 // ---- storage: one small list and one record per course, under the account's own keys
 function chromeAdapter(){
  const local=root.chrome?.storage?.local;if(!local?.get)return null;
  return {read:keys=>local.get(keys),write:values=>local.set(values),remove:keys=>local.remove(keys),
   subscribe:fn=>{
     const on=root.chrome.storage.onChanged,handler=(changes,area)=>{if(area==='local')fn(changes);};
     on?.addListener?.(handler);
     return ()=>on?.removeListener?.(handler);
   }};
 }
 const wait=(ms,signal,setTimer,clearTimer)=>new Promise(resolve=>{
   if(signal?.aborted)return resolve();
   const done=()=>{clearTimer(timer);signal?.removeEventListener?.('abort',done);resolve();},timer=setTimer(done,ms);
   signal?.addEventListener?.('abort',done,{once:true});
 });
 const fatal=error=>error?.code==='auth'||error?.code==='account';
 const busy=error=>/^(?:rate|limit|timeout|5\d\d)$/.test(error?.code||'');
 // Canvas's own answer about one page: the student may not open it, or it is not there (or its address is none Canvas can be
 // asked). Anything else says nothing about the page: it is not read yet.
 const refused=error=>/^(?:403|404|endpoint)$/.test(error?.code||'');
 const LATER='later'; // in `got`: asked for, no answer yet

 function create({
   store,
   getContext,
   client=null,
   user=null,
   demo=false,
   alive=()=>true,
   onChange=()=>{},
   adapter=chromeAdapter(),
   locks=root.navigator?.locks,
   setTimer=(fn,ms)=>root.setTimeout(fn,ms),
   clearTimer=id=>root.clearTimeout(id),
   now=()=>Date.now(),
   location=root.location,
   doc=root.document
 }={}){
  const I=X();
  if(!I||!store?.owner?.accountId||!(store.owner.origin||site())||!adapter||typeof getContext!=='function'||!feature('course-search'))return null;
  const owner={origin:String(store.owner.origin||site()),accountId:String(store.owner.accountId)},base=`reserve:search:${owner.origin}:${owner.accountId}`,LIST=base+':list',courseKey=id=>base+':c:'+id;
  const canRead=!demo&&!!client?.readCoursePage&&!!user&&/^\d+$/.test(String(user.id??''));
  let list={v:1,courses:{}},loaded=false,loading=null,dead=false,paused=false,cleared=false,building=null,pending=false,pollTimer=0,notifyTimer=0,seen={id:null,at:0};
  const memory=new Map(),revs=new Map();
  const cleanList=value=>{
    const out={v:1,courses:{}};
    if(value?.v===1&&value.courses&&typeof value.courses==='object')
      for(const [id,e] of Object.entries(value.courses))
        if(/^\d+$/.test(id)&&e&&typeof e==='object')
          out.courses[id]={
            bytes:Math.max(0,Number(e.bytes)||0),
            usedAt:Number(e.usedAt)||0,
            checkedAt:Number(e.checkedAt)||0,
            complete:e.complete===true,
            ...(Number(e.retryAt)?{retryAt:Number(e.retryAt)}:{})
          };
    return out;
  };
  // A saved record is read back through makeDoc again: its own course's Canvas addresses only.
  // got: the pages and prompts already read, each with the page's change date at that read ('' when Canvas gives none), or
  // LATER. A record without r:2 is from a build that also counted a read without an answer: there, what has no words is read again.
  function cleanCourse(value,id){
   if(!value||value.v!==1||value.origin!==owner.origin||String(value.accountId)!==owner.accountId||String(value.courseId)!==String(id)||!Array.isArray(value.docs))
     return null;
   const docs=[];
   for(const d of value.docs.slice(0,I.LIMITS.docs)){
     const url=canvasLink(d?.u,id);
     if(!url)continue;
     const doc=I.makeDoc({key:d.k,kind:d.t,title:d.n,url,body:typeof d.x==='string'?d.x:'',where:d.m,at:d.at,assignmentId:d.a,courseId:id});
     if(doc)docs.push(doc);
   }
   const got={};if(value.got&&typeof value.got==='object')for(const d of docs)if(typeof value.got[d.k]==='string'&&(value.r===2||d.x))got[d.k]=value.got[d.k];
   return {docs,got};
  }
  // Another tab saved, evicted or cleared: follow it (a Clear anywhere stops reading here too).
  const unsubscribe=adapter.subscribe?.(changes=>{
   if(dead)return;let changed=false;
   for(const [key,change] of Object.entries(changes||{})){
    if(key===LIST){
      if(!change.newValue&&change.oldValue){paused=true;cleared=true;building?.controller.abort();memory.clear();revs.clear();}
      list=cleanList(change.newValue);
      changed=true;
      continue;
    }
    if(!key.startsWith(base+':c:'))continue;const id=key.slice((base+':c:').length);if(!/^\d+$/.test(id))continue;
    if(change.newValue&&change.newValue.rev===revs.get(id))continue;
    const record=change.newValue?cleanCourse(change.newValue,id):null;
    if(record){memory.set(id,record.docs);revs.set(id,change.newValue.rev);}else{memory.delete(id);revs.delete(id);}
    changed=true;
   }
   if(changed)notify();
  });
  // Saved text changed: Quick open draws its results again. Only the reading count changed: just the foot.
  let needFull=false,lastList=null,lastQuery='';
  function notify(full=true){
    if(dead)return;
    if(full)needFull=true;
    if(notifyTimer)return;
    notifyTimer=setTimer(()=>{
      notifyTimer=0;
      const all=needFull;
      needFull=false;
      if(dead||!alive())return;
      try{if(all)onChange();else if(lastList?.isConnected)foot(lastList,lastQuery);}catch{}
    },0);
  }
  // The small list is read when the toolbox is made (to know what still needs reading); the saved text itself only
  // once Quick open is opened or typed in.
  let listReady=null;
  function ensureList(){
    return listReady||(listReady=Promise.resolve().then(()=>adapter.read([LIST])).then(saved=>{if(dead||cleared)return;list=cleanList(saved?.[LIST]);
   // A course not opened for 30 days is forgotten (its text may have changed or been hidden since).
   const old=Object.entries(list.courses).filter(([,e])=>now()-e.usedAt>TIMING.forget).map(([id])=>id);
   if(old.length){
     for(const id of old)delete list.courses[id];
     list={v:1,courses:{...list.courses}};
     return Promise.all([adapter.write({[LIST]:list}),adapter.remove(old.map(courseKey))]);
   }
  }).catch(()=>{}));}
  function ensureLoaded(){
   if(loaded||loading||dead)return loading;
   loading=(async()=>{
    try{
     await ensureList();
     const ids=Object.keys(list.courses).filter(id=>!memory.has(id));
     if(ids.length){
       const records=await adapter.read(ids.map(courseKey));
       for(const id of ids){
         if(memory.has(id))continue;
         const record=cleanCourse(records?.[courseKey(id)],id);
         if(record){memory.set(id,record.docs);revs.set(id,records[courseKey(id)].rev);}
       }
     }
    }catch{}finally{loaded=true;loading=null;notify();}
   })();
   return loading;
  }
  function courseNow(fresh=false){
   if(!fresh&&now()-seen.at<TIMING.courseCheck)return seen.id;
   let id='';try{id=String(getContext()?.courseId??'');}catch{}
   seen={id:/^\d+$/.test(id)?id:null,at:now()};return seen.id;
  }
  const visible=()=>doc?.visibilityState!=='hidden';
  const courseOf=(ctx,id)=>(ctx?.courses||[]).find(c=>String(c.id)===String(id));
  const shortName=course=>root.ReserveQuickOpen?.courseNames?.(course)?.short||course?.shortName||course?.name||'this course';
  function owned(value,id){
    return !!value&&typeof value==='object'&&value.origin===owner.origin&&String(value.accountId)===owner.accountId&&String(value.courseId)===String(id);
  }

  async function save(cid,docs,{complete=false,checkedAt,retryAt,got={}}={}){
   if(dead||paused)return;
   const rev=now()+':'+Math.random().toString(36).slice(2,8),fitted=I.fitCourse(docs,I.LIMITS.courseBytes),size=I.bytes(fitted),prev=list.courses[cid]||{};
   const kept={};for(const d of fitted)if(typeof got[d.k]==='string')kept[d.k]=got[d.k];
   const next={v:1,courses:{...list.courses,[cid]:{bytes:size,usedAt:now(),checkedAt:checkedAt??prev.checkedAt??0,complete:!!complete,...(retryAt?{retryAt}:{})}}};
   const drop=I.evict(Object.entries(next.courses).map(([courseId,e])=>({courseId,bytes:e.bytes,usedAt:e.usedAt})),{keep:cid});
   for(const id of drop)delete next.courses[id];
   revs.set(cid,rev);memory.set(cid,fitted);for(const id of drop){memory.delete(id);revs.delete(id);}list=next;notify();
   // A save that fails (the device is out of room) stops reading for this visit: nothing would be kept.
   try{
     await adapter.write({[courseKey(cid)]:{v:1,r:2,rev,origin:owner.origin,accountId:owner.accountId,courseId:cid,docs:fitted,got:kept},[LIST]:next});
     if(drop.length)await adapter.remove(drop.map(courseKey));
   }
   catch{paused=true;throw Object.assign(new Error('Course text could not be saved.'),{code:'storage'});}
  }
  async function mark(cid,patch){
    if(dead||paused)return;
    const e=list.courses[cid]||{bytes:0,usedAt:now(),checkedAt:0,complete:false};
    list={v:1,courses:{...list.courses,[cid]:{...e,...patch}}};
    try{await adapter.write({[LIST]:list});}catch{}
  }
  async function readSaved(cid){
    try{const record=(await adapter.read([courseKey(cid)]))?.[courseKey(cid)];return cleanCourse(record,cid)||{docs:[],got:{}};}catch{return {docs:[],got:{}};}
  }

  // One round for the open course: what is on hand first, then the pages and prompts not read yet (or changed since).
  // network false (Home, no course open): only what is on hand, no Canvas request at all.
  async function build(cid,{network=true}={}){
   const net=network&&canRead,controller=new AbortController(),signal=controller.signal,state={courseId:cid,done:0,total:0,controller,network:net};
   building=state;
   if(net)notify(false);
   const open=()=>!dead&&alive()&&!paused&&!signal.aborted&&visible()&&!quizTaking(location)&&courseNow()===cid;
   let scope=null,scopeAt=0,stopped=false;
   try{
    const ctx=getContext()||{},assignments=(ctx.agentAssignments||[]).filter(a=>String(a?.course_id??a?.courseId??'')===cid);
    let raw=(ctx.aiResources||[]).find(r=>owned(r,cid))||null;
    if(!raw){try{raw=await store.readResourceCache?.(cid)||null;}catch{raw=null;}}
    if(!owned(raw,cid))raw=null;
    // The Materials list is fetched only when none is on hand or the saved one is over 12 hours old. It is saved back
    // for Materials and Quick open only where the course's assignments are on hand (Canvas Harness Home): Materials follows the
    // links in them too, and a list made without them would be the poorer one.
    if(net&&client.loadCourseResources&&!(raw&&now()-Date.parse(raw.fetchedAt)<TIMING.stale)){
      if(!open())return;
      const fresh=await client.loadCourseResources(cid,{user,signal,assignments});
      if(owned(fresh,cid)){raw=fresh;if(assignments.length)try{await store.writeResourceCache?.(fresh);}catch{}}
    }
    let news=(ctx.aiUpdates||[]).find(u=>String(u?.courseId)===cid)?.announcements;
    if(!Array.isArray(news)&&net&&client.loadCourseUpdates){
      if(!open())return;
      const updates=await client.loadCourseUpdates(cid,{user,signal});
      news=owned(updates,cid)?updates.announcements:[];
    }
    const prior=await readSaved(cid),old=new Map(prior.docs.map(d=>[d.k,d])),got={};
    const catalog=raw&&root.ReserveMaterials?.normalizeCatalog?itemsOf(root.ReserveMaterials.normalizeCatalog(raw)):[];
    const inRaw=new Set((Array.isArray(raw?.pages)?raw.pages:[]).filter(p=>typeof p?.body==='string').map(p=>String(p.url||p.page_url)));
    const bodies={},texts={},prompts={},needPages=[],needPrompts=[],dates={};
    // (a page a module still asks the student to view is left to them, api.js: its name is found, its words once they opened it)
    const waiting=root.ReserveAPI?.pagesToView?.(raw?.modules)||new Set();
    for(const item of catalog){
     if(String(item.courseId)!==cid||item.locked)continue;
     if(item.kind==='Page'||item.kind==='FrontPage'){
      const slug=String(item.pageUrl||''),key='p:'+slug;if(!slug||inRaw.has(slug)||item.kind==='FrontPage'&&typeof raw?.frontPage?.body==='string')continue;
      dates[slug]=isoOf(item.updatedAt);
      // (a changed page keeps its old words until the new ones are read)
      texts[key]=old.get(key)?.x||'';if(waiting.has(slug))continue;if(prior.got[key]===LATER)got[key]=LATER;
      if(typeof prior.got[key]==='string'&&prior.got[key]===dates[slug]){got[key]=dates[slug];continue;}
      if(!needPages.includes(slug))needPages.push(slug);
     }else if(item.kind==='Discussion'){
      const id=String(item.contentId||''),key='d:'+id;if(!/^\d+$/.test(id))continue;
      texts[key]=old.get(key)?.x||'';if(prior.got[key]===LATER)got[key]=LATER;else if(typeof prior.got[key]==='string'){got[key]='';continue;}
      if(!needPrompts.includes(id))needPrompts.push(id);
     }
    }
    const docs=()=>sourceDocs({courseId:cid,assignments,raw,catalog,announcements:news||[],bodies,texts,prompts});
    const first=docs();if(!net&&!first.length)return;
    await save(cid,first,{got});
    // What gave no answer last time comes last, so it keeps nothing else waiting.
    const lastly=(list,at)=>list.sort((a,b)=>(prior.got[at+a]===LATER)-(prior.got[at+b]===LATER));
    const pages=lastly(needPages,'p:').slice(0,net?TIMING.reads:0),topics=lastly(needPrompts,'d:').slice(0,net&&client.readDiscussionPrompt?TIMING.prompts:0);
    state.total=pages.length+topics.length;if(net)notify(false);
    const scoped=async()=>{
      if(!scope||now()-scopeAt>TIMING.scope){
        client.endReadScope?.(scope);
        scope=null;
        const found=await client.profile({signal});
        scope=client.createReadScope?.(found,signal)||null;
        scopeAt=now();
      }
      return scope;
    };
    let since=0;
    for(const [kind,id] of [...pages.map(s=>['page',s]),...topics.map(t=>['topic',t])]){
     await wait(TIMING.gap,signal,setTimer,clearTimer);if(!open()){stopped=true;break;}
     const key=(kind==='page'?'p:':'d:')+id;let authScope;
     // Canvas says who is signed in before it is asked for a page. No answer to that is no fault of the page's: the round ends.
     try{authScope=await scoped();}catch(error){if(!fatal(error)&&error?.code!=='cancelled'&&!signal.aborted)await save(cid,docs(),{got});throw error;}
     try{
      if(kind==='page')bodies[id]=await client.readCoursePage(cid,id,{user,signal,authScope});
      else{const topic=await client.readDiscussionPrompt(cid,id,{user,signal,authScope});prompts[id]=typeof topic?.message==='string'?topic.message:'';}
      got[key]=kind==='page'?dates[id]||'':'';
     }catch(error){
      if(fatal(error)||error?.code==='cancelled'||signal.aborted)throw error;
      if(error?.code==='view')continue;
      // Refused: a locked or missing page is not asked for again until it changes.
      if(refused(error)){texts[key]='';got[key]=kind==='page'?dates[id]||'':'';}
      // No answer (no connection, Canvas in trouble): the round ends here and is tried again later. Only what had its turn
      // last, and fails by itself once more, is left for the next full round.
      else{const again=got[key]===LATER;got[key]=LATER;if(!again||/^(?:network|rate|limit)$/.test(error?.code||'')){await save(cid,docs(),{got});throw error;}}
     }
     state.done++;since++;if(since>=10){since=0;await save(cid,docs(),{got});}notify(false);
    }
    const complete=net&&!stopped&&pages.length===needPages.length&&topics.length===needPrompts.length;
    await save(cid,docs(),complete?{complete:true,checkedAt:now(),got}:{retryAt:stopped||!network?0:now()+TIMING.again,got});
   }catch(error){
    if(fatal(error)||error?.code==='storage')paused=true;
    else if(net&&error?.code!=='cancelled'&&!signal.aborted)await mark(cid,{retryAt:now()+(busy(error)?TIMING.retry:TIMING.again)});
   }finally{client?.endReadScope?.(scope);if(building===state)building=null;if(net)notify(false);}
  }
  // Home (no course open): each shown course with nothing saved yet gets what is on hand (its assignments' instructions,
  // a Materials list and announcements already on this device), with no request, never pushing out a saved course.
  let gathering=false;const gathered=new Set();
  async function gather(){
   if(gathering||building||pending||paused||dead||demo)return;gathering=true;
   try{
    const ctx=getContext()||{};
    for(const c of Array.isArray(ctx.courses)?ctx.courses:[]){
     const id=String(c?.id??'');if(!/^\d+$/.test(id)||list.courses[id]||gathered.has(id))continue;
     if(Object.keys(list.courses).length>=I.LIMITS.courses||dead||paused||building||courseNow())break;
     gathered.add(id);await build(id,{network:false});
    }
   }catch{}finally{gathering=false;}
  }
  function refresh(cid){
   if(building||pending||paused||dead||demo)return;
   const e=list.courses[cid],t=now();
   if(e?.retryAt&&t<e.retryAt)return;
   if(e?.complete&&t-e.checkedAt<TIMING.stale){if(t-e.usedAt>TIMING.touch)mark(cid,{usedAt:t});return;}
   pending=true;
   const run=async()=>{pending=false;if(!building&&!paused&&!dead)await build(cid);};
   // One tab at a time reads (the others keep searching what is saved).
   if(locks?.request)Promise.resolve(locks.request('ch-course-search:'+owner.accountId,{ifAvailable:true},lock=>lock?run():(pending=false,undefined))).catch(()=>{pending=false;});
   else run().catch(()=>{});
  }
  function check(){
   if(dead)return;if(!alive()){destroy();return;}
   if(paused||demo||!visible()||quizTaking(location))return;
   const cid=courseNow(true);
   ensureList().then(()=>{if(dead)return;if(cid&&courseNow()===cid)refresh(cid);else if(!cid&&!courseNow())gather();});
  }
  function poll(){if(pollTimer||dead)return;pollTimer=setTimer(()=>{pollTimer=0;check();poll();},TIMING.poll);}
  function stop(){if(pollTimer)clearTimer(pollTimer);pollTimer=0;if(notifyTimer)clearTimer(notifyTimer);notifyTimer=0;building?.controller.abort();}
  // The toolbox was made: look at once, then every 20 s. Quick open opened: the saved text is read too.
  // Once the toolbox is gone, this ends.
  function start(){if(dead)return;if(!alive()){destroy();return;}check();poll();}
  function wake(){if(dead)return;ensureLoaded();start();}

  // ---- Quick open: rows for a typed query
  function find(query,{courseId='all',courses=[],results=[]}={}){
   if(dead||!alive()||!feature('course-search')||quizTaking(location))return [];
   if(!loaded){ensureLoaded();return [];}
   const shown=new Map((Array.isArray(courses)?courses:[]).map(c=>[String(c.id),c]));
   const docs=[];for(const [cid,saved] of memory)if(shown.has(cid))for(const d of saved)docs.push(d);
   if(!docs.length)return [];
   const here=String(courseId),
     already=new Set((Array.isArray(results)?results:[]).map(r=>linkKey(r?.url)).filter(Boolean)),
     titled=new Set((Array.isArray(results)?results:[]).filter(r=>r?.courseId&&r.kind!=='Courses').map(r=>String(r.courseId)+'|'+I.fold(r.label)));
   const groups=new Map();
   for(const hit of I.search(docs,query,{courseId:here,limit:120,now:now()})){
    const d=hit.doc,cid=d.c;if(already.has(linkKey(d.u))||titled.has(cid+'|'+I.fold(d.n))&&!hit.marks.length)continue;
    const group=groups.get(cid)||[];if(group.length>=(cid===here?12:5))continue;
    group.push({
      id:'text:'+cid+':'+d.k,
      label:d.n,
      detail:hit.line||KIND_NAME[d.t],
      kind:'Inside '+shortName(shown.get(cid)),
      courseId:cid,
      url:d.u,
      ...(d.a&&/^\d+$/.test(d.a)?{assignmentId:d.a}:{}),
      textHit:{kind:d.t,line:hit.line,marks:hit.marks,titleMarks:hit.titleMarks,score:hit.score}
    });
    groups.set(cid,group);
   }
   const order=[...groups.keys()].sort((a,b)=>(b===here)-(a===here)||groups.get(b)[0].textHit.score-groups.get(a)[0].textHit.score);
   return order.flatMap(id=>groups.get(id)).slice(0,24);
  }
  // Quick open drew its rows: this draws ours (the kind's drawing, the title, the matching line) and the foot.
  function decorate(list,results=[],query=''){
   if(!list||dead)return;
   for(const row of list.querySelectorAll?.('[data-quick-index]')||[]){
    const entry=results[Number(row.dataset.quickIndex)];if(!entry?.textHit)continue;
    const main=row.querySelector('.rd-quick-main');if(!main)continue;
    row.dataset.csHit=entry.textHit.kind;main.innerHTML=rowInner(entry);
    const group=row.parentElement;if(group?.classList?.contains('rd-quick-group'))group.dataset.csGroup='';
   }
   lastList=list;lastQuery=String(query||"");foot(list,query);
  }
  function savedCourses(){return Object.keys(list.courses).length;}
  function foot(list,query){
   const panel=list.parentElement;if(!panel)return;
   let node=[...(panel.children||[])].find(n=>n.dataset?.csFoot!==undefined)||null;
   const reading=building?.network?building:null,n=savedCourses(),ctx=reading?(()=>{
     try{return getContext();}catch{return null;}
   })():null,show=!dead&&loaded&&(!!reading||cleared||n>0)&&(String(query).trim()||reading);
   if(!show){node?.remove();return;}
   if(!node){
     node=(list.ownerDocument||doc).createElement('div');
     node.className='cs-foot';
     node.dataset.csFoot='';
     node.addEventListener('click',event=>{if(!event.target.closest?.('[data-cs-clear]'))return;clear();panel.querySelector?.('[data-ui-field="quick"]')?.focus?.();});
     panel.insertBefore(node,list.nextSibling);
   }
   const state=reading?`Reading ${shortName(courseOf(ctx,reading.courseId))}${reading.total?` · ${reading.done}/${reading.total}`:'…'}`:cleared?'Cleared':`${n} course${n===1?'':'s'}`;
   node.innerHTML=`<span class="cs-saved">${SAVED_ART}<span>Saved text</span><small role="status">${escape(state)}</small></span>${!cleared&&n?`<button type="button" class="cs-clear" data-cs-clear aria-label="Clear saved course text">${ERASER_ART}<span>Clear</span></button>`:''}`;
  }
  // Forget everything saved; reading starts again on the next visit to a course (or a reload).
  async function clear(){
   if(dead)return;paused=true;cleared=true;building?.controller.abort();
   const keys=[LIST,...new Set([...Object.keys(list.courses),...memory.keys()])].map((k,i)=>i===0?k:courseKey(k));
   list={v:1,courses:{}};memory.clear();revs.clear();
   try{await adapter.remove(keys);}catch{}
   notify();
  }
  function destroy(){if(dead)return;dead=true;stop();if(firstTimer)clearTimer(firstTimer);unsubscribe?.();memory.clear();}
  // The page settles first.
  let firstTimer=setTimer(()=>{firstTimer=0;start();},TIMING.first);
  return {
    find,
    decorate,
    wake,
    clear,
    destroy,
    status:()=>
      ({
        loaded,
        paused,
        cleared,
        courses:savedCourses(),
        building:building?{courseId:building.courseId,done:building.done,total:building.total}:null,
        docs:[...memory.values()].reduce((n,l)=>n+l.length,0)
      })
  };
 }
 const api={create,sourceDocs,canvasLink,marked,rowInner,TIMING,KIND_NAME,SAVED_ART,ERASER_ART};
 root.ReserveCourseSearch=api;
 if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(globalThis);
