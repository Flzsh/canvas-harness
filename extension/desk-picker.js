/*! @preserve Canvas Harness original creator: Flzsh. Project: org.flzsh.canvas-harness. */
// Multitask (the desk): the Picker, which chooses what fills a pane.
//   rows(data, now, {course, recentPdfs, seen, refused, query, courses, tools, finderRows, harness, product}) -> [{group, items:[...]}]
//     pure. data: the Quick open pool (an array, or {pool}), or the account data ({items}); items are
//     {title, kind, path, art, what, file?, due?, tab?}; kind: assignment, quiz, file, pdf, page, home, course, tools.
//     Groups, each only when it has rows: first the product's name (`product`, else the manifest's short name): a second
//     Canvas Harness in this pane on each of Home's tabs in `harness` ([[id, name]], the bar's order; what:'harness'), then
//     Up next (at most 3 not done, due -7..+21 days), This course, PDFs (the 3 most
//     recent), This tab (at most 6, newest first), Pages, and Courses (only from `courses`, given when there is no
//     store data at all). query filters every group by title. refused: rows that need a frame show the open-tab
//     drawing and open a new browser tab (tab:true).
//   render(el, ctx) -> {destroy(), focus()}: search plus the groups; arrows move through rows, Enter opens one. A press
//     loads the row's content into this pane through ctx.desk.replace (spec §3.6), or ctx.desk.openTab when refused.
// Typing in the search makes no request and never makes the pane busy. The data is the account's own store
// (ReserveDeskKinds.account), read once per page; with no store data at all, one GET of the favourite courses.
(function(root){
 'use strict';
 const DAY=864e5,PDFS='reserve:desk-pdfs';
 const E=value=>root.ReserveUI?.escapeHTML?.(value)??String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const art=id=>root.ReserveDeskArt?.svg?.(id)||'';
 // ---------------------------------------------------------------- paths
 // a Canvas path of this page's origin that may be framed or opened (desk-model.js safeUrl: the bus's canvasPath with load,
 // or a quiz shown as a still), else '': another site, "//x", "/\x" or a script address from saved or shared state (a
 // recent PDF, a seen item, the pool) is dropped without a word (a security review finding)
 function pathOf(value){
  const s=String(value??'').trim();if(!s)return '';
  const here=root.location?.origin;let origin=here,path='';
  if(s.startsWith('/'))path=s;
  else{try{const u=new URL(s);if(!/^https?:$/.test(u.protocol)||here&&u.origin!==here)return '';origin=origin||u.origin;path=u.pathname+u.search+u.hash;}catch{return '';}}
  if(!/^\/(?![/\\])[!-~]*$/.test(path)||path.includes('\\'))return '';
  const M=root.ReserveDeskModel,B=root.ReserveMultitaskBus;
  if(origin&&typeof M?.safeUrl==='function')return M.safeUrl(path,origin)?path:'';
  if(origin&&typeof B?.canvasPath==='function')return B.canvasPath(path,origin)===path?path:'';
  return path;
 }
 // what a path is, for its drawing and for how it opens (the bus's pageKind words, kept to what the Picker needs)
 function kindOfPath(path){
  const p=String(path||'').replace(/[?#].*$/,'').replace(/\/+$/,'')||'/';
  if(p==='/'||/^\/\?reserve=/.test(path||''))return 'home';
  if(p==='/calendar')return 'calendar';
  if(p==='/conversations')return 'inbox';
  if(p==='/grades')return 'grades';
  let m=p.match(/^\/courses\/\d+(\/.*)?$/);
  if(!m)return 'other';
  const rest=m[1]||'';
  if(!rest)return 'course';
  if(/^\/modules(?:\/items\/\d+)?$/.test(rest))return 'modules';
  if(rest==='/assignments/syllabus')return 'syllabus';
  if(/^\/assignments\/\d+/.test(rest))return 'assignment';
  if(rest==='/assignments')return 'assignments';
  if(/^\/quizzes\/\d+/.test(rest)||/^\/assessment_sessions/.test(rest))return 'quiz';
  if(rest==='/quizzes')return 'quizzes';
  if(/^\/discussion_topics\/\d+/.test(rest))return 'discussion';
  if(rest==='/discussion_topics')return 'discussions';
  if(rest==='/announcements')return 'announcements';
  if(/^\/pages\/./.test(rest)||rest==='/wiki')return 'page';
  if(rest==='/pages')return 'pages';
  if(/^\/files\/\d+/.test(rest))return 'file';
  if(rest==='/files'||rest.startsWith('/files/folder'))return 'files';
  if(rest==='/grades')return 'grades';
  if(rest==='/users'||rest==='/people')return 'people';
  return 'other';
 }
 const ART={home:'kind-home',calendar:'kind-calendar',inbox:'kind-inbox',grades:'kind-grades',course:'kind-courses',modules:'kind-modules',
  syllabus:'kind-syllabus',assignment:'kind-assignments',assignments:'kind-assignments',quiz:'kind-quizzes',quizzes:'kind-quizzes',
  discussion:'kind-discussions',discussions:'kind-discussions',announcements:'kind-announcements',page:'kind-pages',pages:'kind-pages',
  file:'kind-files',files:'kind-files',people:'kind-people',pdf:'kind-pdf',tools:'kind-tools',other:'kind-pages'};
 const WORDS={home:'Home',calendar:'Calendar',inbox:'Inbox',grades:'Grades',course:'Course',modules:'Modules',syllabus:'Syllabus',assignments:'Assignments',
  quizzes:'Quizzes',discussions:'Discussions',announcements:'Announcements',pages:'Pages',files:'Files',people:'People'};
 // the item's kind (how it opens) from the path's kind: assignments open as reading, quizzes as the still, files resolve
 const itemKind=pk=>pk==='assignment'?'assignment':pk==='quiz'?'quiz':pk==='file'?'file':pk==='home'?'home':pk==='course'?'course':'page';
 const whatOf=kind=>kind==='assignment'?'assignment':kind==='file'?'file':kind==='pdf'?'pdf':'link';
 // a title for a path seen without one: the list's own word, a page's slug as words, or the kind and number
 function titleOf(path,known){
  const pk=kindOfPath(path);
  if(known?.has?.(path))return known.get(path);
  if(WORDS[pk])return WORDS[pk];
  const p=String(path).replace(/[?#].*$/,'');
  let m=p.match(/\/pages\/([^/]+)/);if(m){let s;try{s=decodeURIComponent(m[1]);}catch{s=m[1];}s=s.replace(/[-_]+/g,' ').trim();return s?s[0].toUpperCase()+s.slice(1):'Page';}
  m=p.match(/\/(assignments|quizzes|discussion_topics|files)\/(\d+)/);
  if(m)return ({assignments:'Assignment',quizzes:'Quiz',discussion_topics:'Discussion',files:'File'})[m[1]]+' '+m[2];
  return p||'Page';
 }
 // ---------------------------------------------------------------- the pool and Up next
 const ms=value=>{const t=Date.parse(value);return Number.isFinite(t)?t:NaN;};
 function poolOf(data){
  const list=Array.isArray(data)?data:Array.isArray(data?.pool)?data.pool:Array.isArray(data?.items)?data.items.map(item=>item&&({
   kind:'Assignments',assignmentId:String(item.id??''),courseId:String(item.courseId??item.course_id??''),label:item.name??item.title??'',
   dueAt:item.dueAt??item.due_at??null,done:item.done===true||['submitted','graded','excused'].includes(item.state),url:item.url??item.html_url??''})):[];
  return list.filter(entry=>entry&&typeof entry==='object'&&entry.kind==='Assignments'&&entry.assignmentId!=null&&String(entry.assignmentId)!=='')
   .map(entry=>({...entry,assignmentId:String(entry.assignmentId),courseId:String(entry.courseId??'')}));
 }
 const within=(entry,now)=>{const t=ms(entry.dueAt);return !entry.done&&Number.isFinite(t)&&t>=now-7*DAY&&t<=now+21*DAY;};
 // multitask.js finderRows' own rule (not done, due -7..+21 days, soonest first); its function is used when there
 function soonRows(pool,now,finder){
  let list;
  if(typeof finder==='function'){
   try{list=finder(pool,{query:'',courseId:'',current:'',now,QuickOpen:null,limit:40});}catch{list=null;}
  }
  if(!Array.isArray(list))list=pool.filter(entry=>within(entry,now)).sort((a,b)=>ms(a.dueAt)-ms(b.dueAt));
  return list.filter(entry=>within(entry,now)).sort((a,b)=>ms(a.dueAt)-ms(b.dueAt)).slice(0,3);
 }
 function entryItem(entry){
  const path=pathOf(entry.url)||`/courses/${entry.courseId}/assignments/${entry.assignmentId}`,pk=kindOfPath(path);
  const kind=pk==='quiz'?'quiz':pk==='discussion'?'page':'assignment';
  return {title:String(entry.label||titleOf(path)),kind,path,art:ART[pk==='discussion'?'discussion':pk==='quiz'?'quiz':'assignment'],what:whatOf(kind),due:entry.dueAt||null};
 }
 // ---------------------------------------------------------------- recent PDFs (localStorage reserve:desk-pdfs)
 function cleanPdfs(list){
  const seen=new Set(),out=[];
  for(const entry of Array.isArray(list)?list:[]){
   if(!entry||typeof entry!=='object')continue;
   const file=String(entry.file??'').trim(),name=String(entry.name??'').trim().slice(0,200),path=pathOf(entry.path),t=Number(entry.t)||0;
   if(!/^(?:\d+|remote-[a-f0-9]{64})$/.test(file)||seen.has(file))continue;
   seen.add(file);out.push({file,name:name||'PDF',path,t});
  }
  return out.sort((a,b)=>b.t-a.t).slice(0,10);
 }
 function readPdfs(storage=root.localStorage){try{return cleanPdfs(JSON.parse(storage?.getItem(PDFS)||'[]'));}catch{return [];}}
 // the PDF pane calls this when a reader opened a file (newest first, at most 10)
 function notePdf(entry,storage=root.localStorage,now=Date.now()){
  try{const list=cleanPdfs([{...entry,t:now},...readPdfs(storage)]);storage?.setItem(PDFS,JSON.stringify(list));return list;}catch{return null;}
 }
 // ---------------------------------------------------------------- rows (pure)
 const COURSE_PAGES=[['Modules','modules'],['Assignments','assignments'],['Files','files'],['Pages','pages'],['Discussions','discussion_topics'],['Grades','grades'],['Syllabus','assignments/syllabus']];
 const PAGES=[['Home','/'],['Calendar','/calendar'],['Inbox','/conversations'],['Grades','/grades']];
 const courseIdOf=c=>{const v=c&&typeof c==='object'?c.id:c;const s=String(v??'').trim();return /^\d+$/.test(s)?s:'';};
 function rows(data,now=Date.now(),o={}){
  o=o||{};now=Number.isFinite(Number(now))?Number(now):Date.now();
  const refused=o.refused===true,query=String(o.query||'').trim().toLowerCase(),groups=[];
  const framed=item=>refused&&['page','home','course'].includes(item.kind)?{...item,art:'open-tab',tab:true}:item;
  const add=(group,items)=>{
   const shown=items.map(framed).filter(item=>item&&item.title&&(!query||String(item.title).toLowerCase().includes(query)));
   if(shown.length)groups.push({group,items:shown});
  };
  const pool=poolOf(data);
  // first: a second Canvas Harness in this pane, on one of Home's tabs (o.harness: [[tab id, its name]] in the bar's order)
  add(String(o.product||product()),(Array.isArray(o.harness)?o.harness:[]).filter(t=>Array.isArray(t)&&/^[a-z]+$/.test(t[0])&&t[1])
   .map(([id,title])=>({title:String(title),kind:'home',path:'/?reserve=open&workspace='+id,art:'tab-'+id,what:'harness'})));
  const finder=typeof o.finderRows==='function'?o.finderRows:root.ReserveMultitaskPure?.finderRows;
  add('Up next',soonRows(pool,now,finder).map(entryItem));
  const cid=courseIdOf(o.course);
  if(cid)add('This course',COURSE_PAGES.map(([title,part])=>{const path=`/courses/${cid}/${part}`,pk=kindOfPath(path);return {title,kind:'page',path,art:ART[pk],what:'link'};}));
  add('PDFs',cleanPdfs(o.recentPdfs).slice(0,3).map(p=>({title:p.name,kind:'pdf',path:p.path||(/^\d+$/.test(p.file)?'/files/'+p.file:''),file:p.file,art:'kind-pdf',what:'pdf'})));
  // this tab: newest first, each path once, at most 6; titles from what was seen, else from the pool, else from the path
  const known=new Map(pool.map(entry=>[pathOf(entry.url)||`/courses/${entry.courseId}/assignments/${entry.assignmentId}`,String(entry.label||'')]).filter(([,t])=>t));
  const seenItems=[],paths=new Set();
  for(const s of Array.isArray(o.seen)?o.seen:[]){
   const raw=typeof s==='string'?{url:s}:s;if(!raw||typeof raw!=='object')continue;
   if(['tools','picker'].includes(raw.kind))continue;
   const path=pathOf(raw.path??raw.url);if(!path||paths.has(path))continue;
   paths.add(path);
   const pk=kindOfPath(path);
   if(raw.kind==='pdf'||raw.what==='pdf'){
     const file=String(raw.file??raw.info?.file??(path.match(/\/files\/(\d+)/)||[])[1]??'');
     seenItems.push({title:String(raw.title||raw.name||titleOf(path,known)),kind:'pdf',path,file,art:'kind-pdf',what:'pdf'});
   }
   else{const kind=itemKind(pk);seenItems.push({title:String(raw.title||titleOf(path,known)),kind,path,art:ART[pk]||'kind-pages',what:whatOf(kind)});}
   if(seenItems.length>=6)break;
  }
  add('This tab',seenItems);
  const pages=PAGES.map(([title,path])=>{const pk=kindOfPath(path);return {title,kind:pk==='home'?'home':'page',path,art:ART[pk],what:'link'};});
  if(o.tools!==false)pages.push({title:'Tools',kind:'tools',path:'',art:'kind-tools',what:'tools'});
  add('Pages',pages);
  const courses=Array.isArray(o.courses)?o.courses:[];
  if(courses.length&&!pool.length)
    add('Courses',courses.map(c=>{
      const id=courseIdOf(c);
      return id?{title:String(c.name||c.course_code||'Course '+id),kind:'course',path:'/courses/'+id,art:'kind-courses',what:'link'}:null;
    }).filter(Boolean));
  return groups;
 }

 // ---------------------------------------------------------------- the page's data, once
 let poolCache=null,favCache=null;
 async function loadPool(path){
  const kinds=root.ReserveDeskKinds;if(!kinds?.account)return {pool:[],data:false};
  const a=await kinds.account();
  let snapshot=null;try{snapshot=await a.store.readCache();}catch{}
  const N=root.ReserveNativeTools,Q=root.ReserveQuickOpen,C=root.ReserveCore;
  if(!snapshot||!N?.context)return {pool:[],data:false};
  const c=N.context(snapshot,a.store.get(),path||'/');
  const items=(c.items||[]).map(item=>({...item,done:C?.isWorkComplete?.(item,a.store.get().tasks?.[item.id])===true}));
  const pool=Q?.entries?Q.entries({courses:c.courses||[],items}):poolOf({items});
  return {pool,data:true,courses:c.courses||[]};
 }
 function pagePool(path){
  if(!poolCache)poolCache=loadPool(path).catch(()=>({pool:[],data:false}));
  return poolCache;
 }
 // with no store data at all: the favourite courses, one GET
 function favourites(){
  if(favCache)return favCache;
  const F=root.fetch;if(typeof F!=='function')return Promise.resolve([]);
  const ctl=typeof AbortController==='function'?new AbortController():null,stop=setTimeout(()=>ctl?.abort(),15000);
  favCache=F('/api/v1/users/self/favorites/courses?per_page=50',{
    method:'GET',
    credentials:'same-origin',
    cache:'no-store',
    redirect:'error',
    signal:ctl?.signal,
    headers:{Accept:'application/json+canvas-string-ids, application/json'}
  })
   .then(r=>r.ok?r.json():[]).then(list=>
     (Array.isArray(list)?list:[]).filter(c=>c&&!c.access_restricted_by_date).map(c=>({id:String(c.id),name:String(c.name||c.course_code||'')})).filter(c=>
       /^\d+$/.test(c.id)))
   .catch(()=>{favCache=null;return [];}).finally(()=>clearTimeout(stop));
  return favCache;
 }
 // ---------------------------------------------------------------- what the desk knows (S's state(), read when drawn)
 function deskState(){try{return root.ReserveMultitaskDesk?.state?.()||null;}catch{return null;}}
 function deskCourse(st){
  const s=st?.layout,extra=st?.extra||{},panes=Array.isArray(s?.panes)?s.panes:[];
  const order=[];
  const focus=s?.focus??(Array.isArray(s?.recent)?s.recent[0]:null);
  if(focus!=null)order.push(panes.find(p=>p.id===focus));
  order.push(panes.find(p=>extra[p.id]?.tab===true));
  for(const p of order){const m=String(p?.url||'').match(/^\/courses\/(\d+)/);if(m)return m[1];}
  const m=String(root.location?.pathname||'').match(/^\/courses\/(\d+)/);return m?m[1]:'';
 }
 function deskSeen(st){
  const s=st?.layout,extra=st?.extra||{},panes=Array.isArray(s?.panes)?s.panes:[],recent=Array.isArray(s?.recent)?s.recent:[];
  const ranked=[...panes].sort((a,b)=>{const i=recent.indexOf(a.id),j=recent.indexOf(b.id);return (i<0?1e9:i)-(j<0?1e9:j);});
  const out=[];
  for(const p of ranked)if(p?.url)out.push({url:p.url,title:p.title,kind:p.kind});
  for(const p of ranked){const back=Array.isArray(extra[p?.id]?.back)?extra[p.id].back:[];for(let i=back.length-1;i>=0;i--)out.push(back[i]);}
  if(!out.length&&root.location?.pathname)out.push({url:root.location.pathname+root.location.search});
  return out;
 }
 const refusedNow=(ctx,st)=>{
  if(ctx?.refused===true||st?.framing==='refused')return true;
  try{const v=JSON.parse(root.localStorage?.getItem('reserve:desk-framing')||'null');return v?.v==='refused'&&Date.now()-Number(v.t||0)<864e5;}catch{return false;}
 };
 const toolsOffered=()=>root.ReserveFeatures?.enabled?.('planner')!==false&&!!root.ReserveCore?.focusState;
 // the product's name as this build writes it (the manifest's short name), the heading of the second-Canvas Harness rows
 function product(){try{return String(root.chrome?.runtime?.getManifest?.()?.short_name||'')||'Canvas Harness';}catch{return 'Canvas Harness';}}
 // Home's tabs this page can show, by its bar's own rule (dashboard-view.js workspaceEnabled), with the bar's names
 // (desk-model.js HOME_TABS); none when Home is off
 function harnessTabs(){
  const V=root.ReserveDashboardView,M=root.ReserveDeskModel;
  if(root.ReserveFeatures?.enabled?.('dashboard')===false||typeof V?.workspaceEnabled!=='function'||!Array.isArray(M?.HOME_TABS))return [];
  return M.HOME_TABS.filter(([id])=>{try{return !!V.workspaceEnabled(id);}catch{return false;}}).map(([id,name])=>[id,name]);
 }
 const shortDue=value=>{try{return new Intl.DateTimeFormat('en-US',{timeZone:root.ReserveSite?.timeZone?.()||'UTC',month:'short',day:'numeric'}).format(new Date(value));}catch{return '';}};

 // ---------------------------------------------------------------- render
 function render(el,ctx={}){
  if(!el?.ownerDocument)return {destroy(){},focus(){}};
  root.ReserveDeskKinds?.ensureCSS?.(el);
  const doc=el.ownerDocument,b=doc.createElement('div');
  b.className='dk dk-picker dk-in';b.dataset.deskKind='picker';
  b.innerHTML=`<label class="dk-search"><span class="dk-art">${art('search')}</span><span class="dk-name">Search</span><input type="search" autocomplete="off" spellcheck="false" data-dk="find"></label><div class="dk-groups" data-dk="groups"></div>`;
  el.appendChild(b);
  const input=b.querySelector('[data-dk="find"]'),list=b.querySelector('[data-dk="groups"]');
  let dead=false,query='',data=null,courses=[],flat=[],shown=null;
  function paint(){
   if(dead)return;
   if(held){pending=true;return;}
   const st=deskState();
   const groups=rows(data||[],Date.now(),{
    course:ctx.course??deskCourse(st),recentPdfs:readPdfs(),seen:Array.isArray(ctx.seen)?ctx.seen:deskSeen(st),
    refused:refusedNow(ctx,st),query,courses,tools:toolsOffered(),harness:harnessTabs()
   });
   const next=[];
   let html='';
   for(const g of groups){
    html+=`<section class="dk-group"><h3>${E(g.group)}</h3>`;
    for(const item of g.items){
     const i=next.push(item)-1,when=g.group==='Up next'&&item.due?shortDue(item.due):'';
     html+=`<button type="button" class="dk-row" data-i="${i}" tabindex="${i===0?0:-1}"><span class="dk-art">${art(item.art)}</span><span class="dk-t">${E(item.title)}</span>${when?`<span class="dk-when">${E(when)}</span>`:''}</button>`;
    }
    html+='</section>';
   }
   html=html||(query?`<p class="dk-none">No match</p>`:'');
   flat=next;
   if(html===shown)return;// the same rows: the list (and the row in focus) stays as it is
   shown=html;
   const active=b.getRootNode?.()?.activeElement,had=active&&list.contains(active)?Number(active.dataset?.i):-1;
   list.innerHTML=html;
   if(had>=0){const all=[...list.querySelectorAll('.dk-row')],to=all[Math.min(had,all.length-1)];if(to){for(const r of all)r.tabIndex=r===to?0:-1;to.focus({preventScroll:true});}}
  }
  function open(item){
   const d=ctx.desk||{};
   if(!item)return;
   if(item.tab){if(typeof d.openTab==='function')d.openTab(item.path);else{try{root.open?.(new URL(item.path,root.location.origin).href,'_blank','noopener,noreferrer');}catch{}}return;}
   if(item.kind==='tools'){if(typeof d.replace==='function')d.replace({kind:'tools',title:'Tools'});return;}
   const content={path:item.path,url:item.path,what:item.what,title:item.title};
   if(item.kind==='pdf'){content.file=item.file;content.name=item.title;}
   if(typeof d.replace==='function')d.replace(content);else d.open?.(item.path,{what:item.what});
  }
  const rowsNow=()=>[...list.querySelectorAll('.dk-row')];
  function move(from,step){
   const all=rowsNow();if(!all.length)return;
   let i=from?all.indexOf(from):-1;
   i=step==='first'?0:step==='last'?all.length-1:i+step;
   if(i<0){input.focus({preventScroll:false});return;}
   const next=all[Math.min(i,all.length-1)];
   for(const r of all)r.tabIndex=r===next?0:-1;
   next.focus();
  }
  const onClick=event=>{const btn=event.target?.closest?.('.dk-row');if(!btn||!b.contains(btn))return;open(flat[Number(btn.dataset.i)]);};
  const onKey=event=>{
   if(event.isComposing){event.stopPropagation();return;}
   if(event.altKey||event.ctrlKey||event.metaKey)return;// the desk's own chords (Alt+Q, Alt+W) pass
   if(event.key==='Escape'&&!(event.target===input&&input.value))return;// an Escape the search does not use passes on
   event.stopPropagation();// Canvas's page shortcuts do not see keys typed here
   if(event.type!=='keydown')return;
   const t=event.target;
   if(t===input){
    if(event.key==='ArrowDown'){event.preventDefault();move(null,'first');}
    else if(event.key==='Enter'){event.preventDefault();const first=rowsNow()[0];if(first)open(flat[Number(first.dataset.i)]);}
    else if(event.key==='Escape'&&input.value){event.preventDefault();input.value='';query='';paint();}
    return;
   }
   const row=t?.closest?.('.dk-row');if(!row)return;
   if(event.key==='ArrowDown'){event.preventDefault();move(row,1);}
   else if(event.key==='ArrowUp'){event.preventDefault();move(row,-1);}
   else if(event.key==='Home'){event.preventDefault();move(row,'first');}
   else if(event.key==='End'){event.preventDefault();move(row,'last');}
  };
  const onInput=event=>{event.stopPropagation();if(event.target!==input)return;query=input.value;paint();};
  // a press on a row holds the list still until its click: the desk's focus change (on pointerdown) may repaint it
  const win=doc.defaultView||root;
  let held=false,pending=false,holdTimer=0;
  function release(){win.clearTimeout?.(holdTimer);holdTimer=0;if(!held)return;held=false;if(pending){pending=false;paint();}}
  const onDown=event=>{
    if(dead)return;
    const p=event.composedPath?.()||[];
    if(!p.includes(b))return;
    held=true;
    win.clearTimeout?.(holdTimer);
    holdTimer=win.setTimeout?.(release,2000)||0;
  };
  const onUp=()=>{if(held)win.setTimeout?.(release,0);};
  const HOLD=[['pointerdown',onDown],['pointerup',onUp],['pointercancel',onUp]];
  for(const [type,fn] of HOLD)win.addEventListener?.(type,fn,true);
  b.addEventListener('click',onClick);
  for(const type of ['keydown','keyup','keypress'])b.addEventListener(type,onKey);
  b.addEventListener('input',onInput);
  const onChange=()=>paint();
  root.addEventListener?.('chd-desk-change',onChange);
  paint();
  const st=deskState(),cid=ctx.course??deskCourse(st);
  pagePool(cid?'/courses/'+cid:root.location?.pathname||'/').then(async got=>{
   if(dead)return;
   data=got.pool;
   if(!got.data&&!got.pool.length){courses=await favourites();if(dead)return;}
   paint();
  });
  return {
   destroy(){
     if(dead)return;
     dead=true;
     win.clearTimeout?.(holdTimer);
     for(const [type,fn] of HOLD)win.removeEventListener?.(type,fn,true);
     b.removeEventListener('click',onClick);
     for(const type of ['keydown','keyup','keypress'])b.removeEventListener(type,onKey);
     b.removeEventListener('input',onInput);
     root.removeEventListener?.('chd-desk-change',onChange);
     b.remove();
   },
   focus(){input?.focus({preventScroll:true});},
   busy:()=>false
  };
 }
 const api={render,rows,notePdf,readPdfs,_kindOfPath:kindOfPath,_titleOf:titleOf,_pathOf:pathOf,_harnessTabs:harnessTabs,_product:product,_reset(){
   poolCache=null;
   favCache=null;
 }};
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.ReserveDeskPicker=api;
})(globalThis);
