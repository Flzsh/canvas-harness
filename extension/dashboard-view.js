/*! @preserve Canvas Harness original creator: Flzsh. Project: org.flzsh.canvas-harness. Third-party components retain their respective attribution. */
if(typeof module==='object'&&module.exports&&!globalThis.ReserveSite)require('./site.js');
(function(root,factory){const api=factory(root);root.ReserveDashboardView=api;if(typeof module==='object'&&module.exports)module.exports=api;})(globalThis,function(root){
 const Grades=root.ReserveGradesView||(typeof module==='object'&&module.exports?require('./grades-view.js'):null);
 // Home's small bits (4.2): the greeting table, the one chip component, the drawn controls' art slots.
 const Bits=()=>root.ReserveHomeBits||(typeof module==='object'&&module.exports?require('./home-bits.js'):null);
 if(typeof module==='object'&&module.exports){require('./customization-model.js');require('./customize-ui.js');}
 'use strict';
 const enabled=id=>!root.ReserveFeatures||root.ReserveFeatures.enabled(id);
 const WORKSPACES={work:'dashboard',assignments:'dashboard',plan:'planner',materials:'materials',hub:'course-hub',inbox:'course-hub',grades:'grades',review:'review-deck'};
 const workspaceEnabled=name=>
   (name!=='review'||root.ReserveFeatures?.enabled('review-deck')===true&&!!root.ReserveReviewDeck?.create)&&
     Object.hasOwn(WORKSPACES,name)&&
     enabled(WORKSPACES[name])&&
     (!root.ReserveFeatures||({
  plan:()=>!!root.ReservePlannerUI?.render&&!!root.ReserveWidgets?.plan,
  grades:()=>!!(root.ReserveGradesView||Grades)?.render,review:()=>!!root.ReserveReviewDeck?.create,
  materials:()=>!!root.ReserveMaterialsUI?.create,
  hub:()=>!!root.ReserveCourseHubUI?.create,inbox:()=>!!root.ReserveCourseHubUI?.create
 }[name]?.()??true));
 const resolveWorkspace=name=>workspaceEnabled(name)?name:'work';
 // Existing account-owned pins are the source of truth; no migration or second copy.
 function bookmarkItems(c){
  const visible=new Set(c.courses.map(x=>String(x.id))),scope=String(c.state.courseId),seen=new Set();
  const allowed=id=>visible.has(String(id))&&(scope==='all'||scope===String(id));
  const assignments=c.items.filter(x=>c.local[x.id]?.pinned&&(allowed(x.courseId)||(scope==='all'&&x.personal&&(!x.courseId||x.courseId==='personal')))).map(x=>
    ({kind:'assignment',id:String(x.id),courseId:String(x.courseId||''),title:x.name}));
  const resources=(enabled('materials')?c.resourcePins||[]:[]).filter(x=>allowed(x.courseId)).flatMap(x=>{
   const module=String(x.id).match(/^module:\d+:(\d+)$/);let url;
   try{
     url=new URL(module?`${globalThis.ReserveSite.origin()}/courses/${x.courseId}/modules/items/${module[1]}`:x.url);
     if(!['https:','http:'].includes(url.protocol)||url.username||url.password)return [];
   }catch{return [];}
   const key=String(x.courseId)+':'+String(x.id);if(seen.has(key))return [];seen.add(key);
   return [{kind:'resource',id:String(x.id),courseId:String(x.courseId),title:root.ReserveMaterials?.displayTitle?.(x.title)||x.title||'Course document',url:url.href,category:x.category||'Material'}];
  });
  return [...assignments,...resources];
 }
 // The width, in em, of the longest word of a name (letter widths of the house font at its boldest, in hundredths). From
 // 6 on, the word may be wider than the course list: widgets.css then makes the name's letters just small enough.
 const LETTER={a:57,b:66,c:54,d:66,e:56,f:40,g:62,h:67,i:35,j:33,k:65,l:35,m:98,n:67,o:63,p:66,q:65,r:53,s:48,t:40,u:66,v:60,
   w:88,x:60,y:57,z:52,A:72,B:69,D:79,E:62,F:59,H:84,I:42,J:58,L:62,M:97,P:65,S:60,W:102,Z:65};
 const wordEm=word=>[...word].reduce((sum,letter)=>sum+(LETTER[letter]||(/[a-z]/i.test(letter)?77:/[.,:;'()]/.test(letter)?32:63)),0)/100;
 const longWord=name=>{
   // (Chinese, Japanese and Korean lines break between any two letters: no long words there)
   const em=Math.max(...String(name||'').split(/[\s-]+|[\u2e80-\ud7ff\uf900-\uffef]/).map(wordEm));
   return em<6?'':em.toFixed(2);
 };
 function deadlineTone(item,now,done=false){const due=Date.parse(item.dueAt||'');return done?'done':!Number.isFinite(due)?'none':due<now?'overdue':due-now<=864e5?'soon':'later';}
 // A row's excerpt is plain text: mathematics in it reads in a plain form (a·b = ‖a‖ ‖b‖ cos θ), never as raw TeX
 // (math.js; an equation image gives its TeX first, before the tags go). Up next's rows and the Focus room's list of work
 // due (focus-room.js) both give an assignment's first lines this way.
 function plainExcerpt(html,max=170){
   const M=enabled('math')&&root.ReserveMath,
     text=String(M?M.equationTeX(html||''):html||'').replace(/<(script|style)[\s\S]*?<\/\1>/gi,'').replace(/<[^>]*>/g,' ').replace(/&nbsp;|&#160;/g,' ').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(
       /&amp;/g,
       '&').replace(
       /\s+/g,
       ' ').trim();
   return (M?M.plain(text).replace(/\s+/g,' '):text).slice(0,max);
 }
 // The due time in Up next's words: "2 days late", "11:59 PM", "Thu · 10:00 AM", "Oct 5 · 11:59 PM", "Overdue · Sep 30, 2024".
 // o: {now, today (its day key), timeZone, dayKey, formatDate, done, sayDay ("Today" / "Tomorrow" before the time, where no
 // Due today / Due tomorrow head stands over the row), sayLateDay ("Today · " before the time of work late since earlier today)}.
 function dueWords(item,o){
   const due=Date.parse(item.dueAt||'');
   if(!Number.isFinite(due))return '';
   const key=o.dayKey(item.dueAt,o.timeZone),
     days=Math.round((Date.parse(key+'T12:00:00Z')-Date.parse(o.today+'T12:00:00Z'))/864e5),
     time=o.formatDate(item.dueAt,o.timeZone,{hour:'numeric',minute:'2-digit'}),
     date=o.formatDate(item.dueAt,o.timeZone,{month:'short',day:'numeric',...(key.slice(0,4)!==o.today.slice(0,4)?{year:'numeric'}:{})});
   if(!o.done&&due<o.now)return days<-7?`Overdue · ${date}`:days<0?`${-days} day${days<-1?'s':''} late`:o.sayLateDay?`Today · ${time}`:time;
   if(days===0||days===1)return !o.sayDay?time:`${days===0?'Today':'Tomorrow'} · ${time}`;
   return `${days>1&&days<7?o.formatDate(item.dueAt,o.timeZone,{weekday:'short'}):date} · ${time}`;
 }
 // A frame for every subject (2.17; art/BORDERS.md): each rail row's pen-drawn frame, in its course's theme
 // (course-art.js frame(): 'home' for All courses, otherwise the kind the course's drawings have; a kind
 // without a frame takes the general one). The course id picks one of three pen lines, so two courses of a
 // kind differ. Decorative: aria-hidden, never a pointer target. Without the art module there is no frame.
 function courseOutline(course){
  const art=enabled('course-art')&&root.ReserveCourseArt;if(!art?.frame)return '';
  return course?art.frame(art.kind(course),course.id,course):art.frame('home','all');
 }
 // What every part of the page reads; the settings panel alone (renderCustomization) reads the same.
 function viewContext(c){
  const workspace=resolveWorkspace(c.workspace||'work');
  return {...c,workspace:workspace==='grades'&&!(root.ReserveGradesView||Grades)?.render||workspace==='plan'&&!root.ReservePlannerUI?.render?'work':workspace,
   s:{...c.s,...(!enabled('grades')?{showGrades:false}:{}),...(!enabled('course-hub')?{showCourseInformation:false}:{}),...(!enabled('motion')?{motion:'off',livingArt:'off'}:{})}};
 }
 // Make it yours on its own: a settings tab switch redraws only the panel (dashboard.js renderPanel).
 function renderCustomization(c){
   if(!enabled('dashboard'))return '';
   c=viewContext(c);
   return root.ReserveSettingsDock?.render(c)||(enabled('customization')?root.ReserveCustomizeUI?.render(c)||'':'');
 }
 // The drawn top bar's pictures, one per tab and tool. Hoisted out of toolbar()
 // so a page may stand its own tab's drawing at its head: drawing(key) is the same svg the tab wears.
 const TB={
  work:'<path d="M7.6 27.4a12.8 12.8 0 0 1 6-10.9l3 5.2a6.8 6.8 0 0 0-3 5.7z" fill="#B7CBA5"/><path d="M14.4 16.1a12.8 12.8 0 0 1 12.2 0l-3 5.2a6.8 6.8 0 0 0-6.2 0z" fill="#E6C478"/><path d="M27.4 16.5a12.8 12.8 0 0 1 6 10.9h-6a6.8 6.8 0 0 0-3-5.7z" fill="#DE9A7C"/><path class="k" d="M6.2 27.2c-.1-7.9 6.2-14 13.8-14.1 7.8-.1 14 6.1 14 14"/><path class="k" d="M12.6 27.2c0-4.2 3.2-7.4 7.4-7.4 4.3 0 7.4 3.3 7.4 7.4"/><path class="h" d="M8.4 20.6l2 1.2M13.2 15.4l1.2 2M20 13.6v2.2M26.8 15.4l-1.2 2M31.6 20.6l-2 1.2"/><path class="k" d="M4.6 27.6c10.2-.4 20.6-.4 30.8 0"/><path class="k" d="M8 27.8v4.4c8 .4 16 .4 24 0v-4.4"/><path class="h" d="M12 30.2h16"/><g class="x-needle"><path class="k" d="M20 27l7-8.6" style="stroke:#A9522F;stroke-width:2"/></g><circle cx="20" cy="27" r="2" fill="#2B2A27"/>',
  plan:'<path d="M8.2 10.6h25v6H8.2z" fill="#DE9A7C"/><path d="M8.2 16.6h25v18H8.2z" fill="#FFFDF6"/><g><path class="k" d="M7 9.6c8.8-.3 17.4-.3 26 0 .3 8.4.3 16.8 0 25.2-5.6.3-11.2.3-16.6.1-1.8 0-3.6-.1-5.4-.1L7 34.8c-.3-8.4-.3-16.8 0-25.2z"/><path class="k" d="M7.1 15.8c8.6-.2 17.2-.2 25.8 0"/><path class="h" d="M11 20h2.4M16 20h2.4M21 20h2.4M26 20h2.4M11 24.4h2.4M16 24.4h2.4M26 24.4h2.4M11 28.8h2.4M16 28.8h2.4M21 28.8h2.4"/><path class="x-circle" pathLength="1" d="M20.2 22.6c1.6-1.2 3.8-.6 4 1.2.2 1.8-1.8 2.8-3.4 2.2-1.4-.6-1.6-2.4-.2-3.4" fill="none" stroke="#A9522F" stroke-width="1.1" stroke-linecap="round"/></g><g class="x-rings"><path class="k" d="M13 6.4c-1.4 0-1.6 3.2 0 4.2M27 6.4c-1.4 0-1.6 3.2 0 4.2"/><path class="h" d="M12.6 6.6v3.6M26.6 6.6v3.6"/></g>',
  hub:'<path d="M7.4 30.6h27.2v5H7.4z" fill="#E6C478"/><path d="M9.6 9.6h6.6v21.4H9.6z" fill="#B7CBA5"/><path class="k" d="M6.4 30.2c9.4-.3 18.8-.3 28.2 0 .3 1.6.3 3.4 0 5-9.4.3-18.8.3-28.2 0-.3-1.6-.3-3.4 0-5z"/><path class="h" d="M9 32.6h22M30 30.4v4.6"/><path class="k" d="M8.8 8.8c2.2-.2 4.4-.2 6.6 0 .3 7.1.3 14.2 0 21.3-2.2.2-4.4.2-6.6 0-.3-7.1-.3-14.2 0-21.3z"/><path class="h" d="M8.9 12.4h6.4M8.9 26.4h6.4M10.6 15.6h3"/><g class="x-lean"><path d="M19 12.8l6.2-1.8 6.6 19-6.2 1.8z" fill="#DE9A7C"/><path class="k" d="M18.2 12.4l6.4-2 6.8 19.8-6.4 2z"/><path class="h" d="M19.4 16l6.2-2M23.6 28.4l6.2-2"/><path d="M27.4 10.6l1 4.2 1.4-1 .4 1.6" fill="none" stroke="#A9522F" stroke-width="1.2" stroke-linecap="round"/></g>',
  inbox:'<path d="M10.4 14.8c0-3.6 2.4-6 5.6-6h11.4c3.4 0 5.6 2.6 5.6 6v9.8H10.4z" fill="#9DB4C8"/><path d="M10.4 14.8c0-3.4 2.2-5.8 5.2-6 3.2.2 5.6 2.6 5.6 6v9.6H10.4z" fill="#B9CCDB"/><path class="k" d="M9.4 24.2V14c0-3.6 2.6-6.2 6-6.2h11.4c3.4 0 6 2.6 6 6.2v10.4c-7.8.2-15.6.2-23.4-.2z"/><path class="k" d="M15.4 7.8c3.4 0 6 2.6 6 6.2v10.2"/><path class="h" d="M12.4 16.4h6.2M12.4 19h6.2"/><circle class="d" cx="19.6" cy="21.6" r=".7"/><path class="h" d="M24.2 12.6h5.8M24.2 15.4h5.8M24.2 18.2h3.6"/><path class="k" d="M19.6 24.4v11.2M21.8 24.4v11.2"/><path class="h" d="M14.6 35.8c2-.6 3.4-1.8 4.2-3.4M27.2 35.8c-2-.6-3.4-1.8-4.4-3.4M12.4 36c5.4-.4 10.6-.4 16 0" style="stroke:#7E9A6A;opacity:1;stroke-width:1"/><g class="x-flag"><path class="k" d="M33 21.6V12.2"/><path d="M33.2 12.2h5.2v4h-5.2z" fill="#C96442" stroke="#2B2A27" stroke-width="1" stroke-linejoin="round"/></g>',
  assignments:'<path d="M10.6 9.8h19.6v26H10.6z" fill="#ECC5A0" class="w"/><path class="k" d="M9.4 8.8c7.2-.3 14.4-.3 21.6 0 .3 9.2.3 18.4 0 27.6-7.2.3-14.4.3-21.6 0-.3-9.2-.3-18.4 0-27.6z"/><path d="M15.4 6.2h9.6v5h-9.6z" fill="#9DB4C8" class="w"/><path class="k" d="M14.6 5.8c3.6-.2 7.2-.2 10.8 0 .2 1.8.2 3.6 0 5.4-3.6.2-7.2.2-10.8 0-.2-1.8-.2-3.6 0-5.4z"/><path d="M13.4 17.4l1.6 1.8 3-3.6M13.4 24.4l1.6 1.8 3-3.6" fill="none" stroke="#A9522F" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/><path class="h" d="M20.4 17.6h7M20.4 24.6h7M13.8 31h13.6"/>',
  materials:'<path d="M12.6 11.4l17.4-2.6 3 21-17.4 2.6z" fill="#B9CCDB" class="w"/><path class="k" d="M11.2 11.2c5.8-1 11.6-1.8 17.4-2.6 1 7 2 14 3 21-5.8.9-11.6 1.8-17.4 2.6-1-7-2-14-3-21z"/><path d="M8.6 14.6h17.6v21H8.6z" fill="#FFFDF6"/><path class="k" d="M7.6 13.8c5.9-.2 11.8-.2 17.6 0 .2 7.1.2 14.1 0 21.2-5.9.2-11.8.2-17.6 0-.2-7.1-.2-14.1 0-21.2z"/><path d="M11 19.2h11M11 22.6h11M11 26h8M11 29.4h10" fill="none" stroke="#2B2A27" stroke-width=".8" stroke-linecap="round" opacity=".7"/><path d="M19.6 13.8v7.4l2.4-1.6 2.4 1.6v-7.4z" fill="#C96442" stroke="#2B2A27" stroke-width=".9" stroke-linejoin="round"/>',
  grades:'<path d="M9.8 8.8h18.4v26.6H9.8z" fill="#FFFDF6"/><path class="k" d="M8.8 8c6.8-.3 13.6-.3 20.4 0 .3 9.2.3 18.4 0 27.6-6.8.3-13.6.3-20.4 0-.3-9.2-.3-18.4 0-27.6z"/><path d="M12 13h9M12 16.6h12M12 20.2h7" fill="none" stroke="#2B2A27" stroke-width=".8" stroke-linecap="round" opacity=".7"/><path d="M24.6 22.4l-2.6 11.2 3.6-2.2 2.6 3 1-11.4z" fill="#C96442" stroke="#2B2A27" stroke-width=".9" stroke-linejoin="round"/><circle cx="27" cy="22.6" r="5.6" fill="#E6C478"/><path d="M27.2 16.8c3.2 0 5.6 2.6 5.4 5.8-.2 3.2-2.8 5.6-5.8 5.4-3.2-.2-5.4-2.8-5.2-5.8.2-3 2.6-5.4 5.8-5.4z" fill="none" stroke="#2B2A27" stroke-width="1.3"/><path d="M25.2 24.4l1.8-4.6 1.8 4.6M25.8 23h2.4" fill="none" stroke="#2B2A27" stroke-width="1" stroke-linecap="round" stroke-linejoin="round"/>',
  review:'<g transform="rotate(-9 20 20)"><path d="M8.6 12.4h22.4v14.8H8.6z" fill="#FFFDF6"/><path class="k" d="M7.6 11.6c7.6-.3 15.2-.3 22.8 0 .3 5.2.3 10.4 0 15.6-7.6.3-15.2.3-22.8 0-.3-5.2-.3-10.4 0-15.6z"/></g><path d="M11.6 17.2h22.6v15H11.6z" fill="#FFFDF6"/><path class="k" d="M10.6 16.4c7.7-.3 15.4-.3 23 0 .3 5.2.3 10.4 0 15.6-7.6.3-15.3.3-23 0-.3-5.2-.3-10.4 0-15.6z"/><path d="M11.4 20.6c7.4-.2 14.8-.2 22.2 0" fill="none" stroke="#DE9A7C" stroke-width="1"/><path d="M14 24.6h14M14 28h9" fill="none" stroke="#9DB4C8" stroke-width=".9" stroke-linecap="round"/>',
  due:'<path d="M9 20.6l6.2-7.4c5.6-.5 11.2-.4 16.8.2.4 4.9.3 9.8-.2 14.6-5.6.5-11.2.4-16.8-.2z" fill="#ECC5A0"/><circle cx="15.4" cy="20.6" r="1.9" fill="#FFFDF6"/><path class="k" d="M9 20.6l6.2-7.4c5.6-.5 11.2-.4 16.8.2.4 4.9.3 9.8-.2 14.6-5.6.5-11.2.4-16.8-.2zM17.3 20.6a1.9 1.9 0 1 1-3.8 0 1.9 1.9 0 0 1 3.8 0"/><path class="h" d="M14 19.4C11.2 17 9 13.8 7.6 10.2M20.6 18.2h8M20.6 22.8h5.4"/>',
  focus:'<path d="M14 11.4h12c0 4.2-2.6 6.6-6 8.4-3.4-1.8-6-4.2-6-8.4z" fill="#FFFDF6"/><path d="M15.6 30.8c.8-3 2.4-4.8 4.4-5.6 2 .8 3.6 2.6 4.4 5.6z" fill="#E6C478"/><path class="k" d="M11 8.6c6-.3 12-.3 18 0M11 32.6c6 .3 12 .3 18 0M13.4 9c-.2 5.4 2.6 8.4 6.6 11-4 2.6-6.8 5.6-6.6 11.4M26.6 9c.2 5.4-2.6 8.4-6.6 11 4 2.6 6.8 5.6 6.6 11.4"/><path class="h" d="M20 20v4.4"/>',
  tools:'<path d="M17.6 9.6a8 8 0 1 1-.1 16 8 8 0 0 1 .1-16z" fill="#B9CCDB" class="w"/><path class="k" d="M17 8.4c4.8-.2 8.8 3.6 8.8 8.4 0 4.8-3.8 8.8-8.6 8.8-4.8.2-8.8-3.6-8.8-8.4-.2-4.8 3.8-8.8 8.6-8.8z"/><path d="M12.6 13.6c1-2 2.8-3 4.8-3" fill="none" stroke="#FFFDF6" stroke-width="1.6" stroke-linecap="round"/><path d="M24 24l7.4 7.6" fill="none" style="stroke:var(--rd-ink)" stroke-width="3.6" stroke-linecap="round"/><path d="M24.4 24.4l6.6 6.8" fill="none" stroke="#ECC5A0" stroke-width="1.6" stroke-linecap="round"/>',
  sliders:'<path class="k" d="M8 12.4h24M8 20h24M8 27.6h24"/><path d="M13.6 9.6h4.6v5.6h-4.6zM23 17.2h4.6v5.6H23zM16.4 24.8H21v5.6h-4.6z" fill="#E6C478" stroke="#2B2A27" stroke-width="1.2" stroke-linejoin="round"/>',
  refresh:'<path class="k" d="M29.6 14.2c-2-3.6-5.6-5.8-9.8-5.6-6 .2-10.6 5.2-10.4 11.2"/><path d="M30.6 8.6l-.8 6.2-6-1.4" fill="none" stroke="#A9522F" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/><path class="k" d="M10.4 25.8c2 3.6 5.6 5.8 9.8 5.6 6-.2 10.6-5.2 10.4-11.2"/><path d="M9.4 31.4l.8-6.2 6 1.4" fill="none" stroke="#A9522F" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>',
  canvas:'<path d="M9.4 9.4h9v9h-9zM21.6 9.4h9v9h-9zM9.4 21.6h9v9h-9zM21.6 21.6h9v9h-9z" fill="#DE9A7C" class="w"/><path class="k" d="M8.4 8.6c3-.2 6-.2 9 0 .2 3 .2 6 0 9-3 .2-6 .2-9 0-.2-3-.2-6 0-9zM20.8 8.6c3-.2 6-.2 9 0 .2 3 .2 6 0 9-3 .2-6 .2-9 0-.2-3-.2-6 0-9zM8.4 21c3-.2 6-.2 9 0 .2 3 .2 6 0 9-3 .2-6 .2-9 0-.2-3-.2-6 0-9zM20.8 21c3-.2 6-.2 9 0 .2 3 .2 6 0 9-3 .2-6 .2-9 0-.2-3-.2-6 0-9z"/>'
 };
 function drawing(key){return TB[key]?`<svg class="rd-tb-ic" viewBox="0 0 40 40" aria-hidden="true" focusable="false">${TB[key]}</svg>`:'';}
 // The course bar's card names: words wrap whole, two lines at most. A word too long for its card
 // breaks only where a soft hyphen offers it and shows the hyphen there: hyphens:auto broke nothing in Edge (no
 // dictionary), and a long word ran out of the card cut with no mark. Offered in words of 8+ letters: a camelCase seam
 // (Name-Guide), two consonants between vowels (Mul-tivariable; Pro-gramming before a blend), a common first part
 // (Bio-chemistry, Under-graduate) and a common ending (Engineer-ing, Technol-ogy, Mathe-matics, Human-ities; -ing and
 // -able never inside a doubled letter: Program-ming). A piece has three letters or more.
 const DOCK_HEAD=/^(?:aero|anthro|astro|auto|bio|electro|epi|geo(?!me)|inter(?!nship)|macro|meta(?!l)|micro|nano|neuro|photo|post|socio|thermo|trans(?=[^aeiouy])|trigo|under)(?=[a-z]{4})/i;
 const DOCK_END=new RegExp('(?:able|ible|ogy|omy|omies|ophy|thropy|prudence|ophical|etry|ism|ing|(?:ma)?tions?|tional|sions?|sional|ments?|mental|ness|tures?|ships?|hood|matics|matical|phony|phonic|'+
  '(?<=[aeiouy][^aeiouy])(?:ics|ical)|(?<=[aeiouy][^aeiouyn])ity|ities|[lnt]ary|tory|scape|care|rooms?|papers?|shops?|book|making|writing|working|lifting)$','i');
 function dockWords(text){
  return String(text??'').replace(/[A-Za-z]{8,}/g,word=>{
   const vowel=ch=>/[aeiouy]/i.test(ch||''),cuts=new Set(),n=word.length;
   for(let i=3;i<=n-3;i++){
     const a=word[i-1],b=word[i];
     if(/[a-z]/.test(a)&&/[A-Z]/.test(b)){cuts.add(i);continue;}
     if(!vowel(a)&&!vowel(b)&&vowel(word[i-2])&&vowel(word[i+1])&&!/^(?:ch|ck|gh|ph|qu|sh|th|wh)$/i.test(a+b))cuts.add(/^(?:bl|br|cl|cr|dr|fl|fr|gl|gr|pl|pr|tr)$/i.test(a+b)?i-1:i);
   }
   const first=DOCK_HEAD.exec(word);if(first)cuts.add(first[0].length);
   const end=DOCK_END.exec(word),at=end?n-end[0].length:0;
   if(end&&at>=3&&(!vowel(word[at])||word[at-1].toLowerCase()!==word[at-2].toLowerCase()))cuts.add(at);
   // (no first piece of two letters, nothing inside the ending; of two offers side by side the ending's stays, Comfort-able)
   const kept=[];
   for(const cut of [...cuts].filter(x=>x>2&&(!cuts.has(at)||x<=at)).sort((x,y)=>x-y)){
     const last=kept[kept.length-1];
     if(last!==undefined&&cut-last<2){if(cut===at)kept[kept.length-1]=cut;continue;}
     kept.push(cut);
   }
   let out='',from=0;for(const cut of kept){out+=word.slice(from,cut)+'\u00ad';from=cut;}return out+word.slice(from);
  });
 }
 // The bar's arrows when its courses do not all fit: how many courses wait on that side (dashboard.js writes the same).
 function dockMore(side,count){const n=Math.max(0,count|0);return `${n} more course${n===1?'':'s'} to the ${side==='start'?'left':'right'}`;}
 // Their drawing: a paper tab in the shelf's inks (stretched to the bar's height, its line keeping its weight) and a
 // hand-drawn chevron; the count stands above the chevron.
 const DOCK_TAB='<svg class="rd-dock-more-tab" viewBox="0 0 26 60" preserveAspectRatio="none" aria-hidden="true" focusable="false"><path class="shade" d="M7 2.4C11 1.8 16 2.6 19.4 2.1C23 2.4 24.3 4.6 24 8.2C24.4 22 23.6 38 24.2 51.8C24.3 55.8 22.5 57.9 19 58C15 58.4 10.8 57.6 7.2 58.1C3.6 58 1.9 56.2 2.1 52.4C1.6 38 2.4 22 1.9 8.4C2.1 4.6 3.7 2.6 7 2.4Z" transform="translate(1.4 1.8)"/><path class="wash" d="M7 2.4C11 1.8 16 2.6 19.4 2.1C23 2.4 24.3 4.6 24 8.2C24.4 22 23.6 38 24.2 51.8C24.3 55.8 22.5 57.9 19 58C15 58.4 10.8 57.6 7.2 58.1C3.6 58 1.9 56.2 2.1 52.4C1.6 38 2.4 22 1.9 8.4C2.1 4.6 3.7 2.6 7 2.4Z"/><path class="line" vector-effect="non-scaling-stroke" d="M7 2.4C11 1.8 16 2.6 19.4 2.1C23 2.4 24.3 4.6 24 8.2C24.4 22 23.6 38 24.2 51.8C24.3 55.8 22.5 57.9 19 58C15 58.4 10.8 57.6 7.2 58.1C3.6 58 1.9 56.2 2.1 52.4C1.6 38 2.4 22 1.9 8.4C2.1 4.6 3.7 2.6 7 2.4Z"/></svg>';
 const DOCK_CHEVRON={start:'<svg class="rd-dock-more-art" viewBox="0 0 14 16" aria-hidden="true" focusable="false"><path d="M9.8 2.4C8 4.3 6.2 6.1 4.2 8.1c1.9 1.8 3.8 3.7 5.7 5.5"/></svg>',end:'<svg class="rd-dock-more-art" viewBox="0 0 14 16" aria-hidden="true" focusable="false"><path d="M4.2 2.4c1.8 1.9 3.6 3.7 5.6 5.7-1.9 1.8-3.8 3.7-5.7 5.5"/></svg>'};
 function render(c,h,{headingCache=null,reuseHeading=false}={}){
  if(!enabled('dashboard'))return '';
  const workspace=resolveWorkspace(c.workspace||'work');
  c=viewContext(c);
  const {E,icon,assignmentLink,formatDate,dueText,scoreText,gradePeriodLabel,dayKey,complete}=h;
  const {state,local,insights,quickUpload,quickPackDraft,quickPackFileName,quickPackError,quickPackLoading}=c;
  // Course art is decorative (course-art.js): a small hand-drawn mini wherever a course appears and
  // its whole wide scene as the heading's banner. Without the art module the frames stay empty and the plain markup remains.
  const art=enabled('course-art')&&root.ReserveCourseArt,
    mini=(course,place)=>course?.id&&art?.mini?art.mini(course,{place}):'',
    scene=(course,place)=>course?.id&&art?.scene?art.scene(course,{crop:'wide',place}):'';
  // Course colour for fills and washes, and its text-safe ink for words, rings and strokes (ReserveCore.courseInk).
  const inkOf=color=>root.ReserveCore?.courseInk?.(color)||color,tone=color=>`--rd-course:${E(color)};--rd-course-ink:${E(inkOf(color))}`;
  // Short labels (normalizeData) where space is tight; the full Canvas name stays in tooltips, aria-labels and selects.
  // The line under a title leads with a subject moved out of it ("Subject · Teacher"), then the teacher or cohort.
  const short=course=>course?.shortName||course?.name||'',
    detail=course=>[course?.subject,course?.teacher,course?.sub].filter(Boolean).join(' · '),
    option=course=>[short(course),detail(course)].filter(Boolean).join(' — ');
  const full=course=>course?.originalName&&course.originalName!==course.name?`${course.name} · ${course.originalName}`:course?.name||'';
  const unbreak=text=>text.replace(/(\d)-(\d)/g,'$1\u2011$2');// a non-breaking hyphen keeps "26-27" on one line
  const online=item=>(item.submissionTypes||[]).some(type=>['online_upload','online_text_entry','online_url','media_recording'].includes(type));
  const doneLabel=item=>online(item)?'Ready to submit':'Done in my plan';
  const today=dayKey(c.now,c.s.timeZone),tomorrowDate=new Date(today+'T12:00:00Z');
  tomorrowDate.setUTCDate(tomorrowDate.getUTCDate()+1);
  const tomorrow=tomorrowDate.toISOString().slice(0,10);
  const action=(name,label,extra='',cls='rd-button')=>{
   const feature={
     toolbox:'tools',
     capture:'tools',
     'selection-ai':'ai',
     'open-hub':'course-hub',
     'open-materials':'materials',
     planner:'planner',
     settings:'customization',
     'hidden-courses':'customization',
     'board-edit':'planner',
     'arrange-undo':'arrange',
     'arrange-restore':'arrange',
     grades:'grades',
     'more-grades':'grades'
   }[name];
   if(feature&&!enabled(feature)||name==='selection-ai'&&!enabled('tools'))return '';
   if(root.ReserveFeatures&&
     (['toolbox','capture'].includes(name)&&!root.ReserveToolbox?.create||['settings','hidden-courses'].includes(name)&&(!root.ReserveCustomizeUI?.render||!root.ReserveSettingsDock?.createDock)))
     return '';
   return `<button type="button" class="${cls}" data-rd-action="${name}" ${extra}>${label}</button>`;};
  const checked=item=>local[item.id]?.checkedOff===true;
  // the Planner's day button: the same pill on every piece of work, a day planned or "Plan"; it opens the one shared
  // picker (planner-ui.js). Without the Planner the reader keeps its "Plan for today".
  const planUI=enabled('planner')&&root.ReservePlannerUI?.dayButton?root.ReservePlannerUI:null;
  const dayButton=item=>planUI?planUI.dayButton({id:String(item.id),planned:local[item.id]?.plannedDate||'',title:item.name},{E,today,formatDate}):'';
  const finished=item=>complete(item)||checked(item);
  const overviewArt={id:'folio-home',name:'All courses',color:'#C96442',artPrefs:{...c.s.themeArt,...c.s.overviewArt},artMotion:c.s.motion==='gentle'&&c.s.livingArt!=='off'},
    bookmarkArt={id:'folio-bookmarks',name:'Bookmarks',color:'#C96442'};
  const dueTone=item=>deadlineTone(item,c.now,finished(item));
  const linkedPDF=link=>{
   if(!enabled('pdf'))return '';
   const pdf=link.pdf,download=link.download===true?' data-pdf-download="true"':'';
   return download+(pdf&&/^\d+$/.test(pdf.fileId)&&/^\d+$/.test(pdf.courseId)?` data-pdf-file-id="${E(pdf.fileId)}" data-pdf-course-id="${E(pdf.courseId)}" data-pdf-name="${E(pdf.name)}" data-pdf-mime="application/pdf"`:'');
  };
  function checkButton(item,label=false){
   if(complete(item)&&!checked(item))return `<span class="rd-work-submitted" title="${item.personal?'Done in my plan':'Completed in Canvas'}">${icon('check')}</span>`;
   const done=checked(item),chosen=c.selectionIds?.has('assignment:'+item.courseId+':'+item.id),name=done?'Undo mark done':chosen?'Deselect':'Select';
   return action(done?'undo-check-off':'select-item',icon('check')+(label?`<span>${done?'Undo mark done':chosen?'Selected':'Select'}</span>`:''),`data-id="${E(item.id)}" aria-label="${name}: ${E(item.name)}" title="${done?'Put back in Up next':enabled('ai')&&enabled('tools')?'Select for AI context or archive':'Select for archive'}" aria-pressed="${done||!!chosen}" data-selected="${!!chosen}"`,label?'rd-button rd-check-label':'rd-check-off');
  }
  // A toast in a zero-height sticky dock at the end of the list: it takes no layout space, so the column never moves.
  function bookmarkButton(item,label=false){
    const saved=!!local[item.id]?.pinned;
    return action('pin',icon('bookmark')+(label?`<span>${saved?'Bookmarked':'Bookmark'}</span>`:''),`data-id="${E(item.id)}" aria-label="${saved?'Remove bookmark:':'Bookmark'} ${E(item.name)}" title="${saved?'Remove bookmark':'Bookmark in All courses and this course'}" aria-pressed="${saved}"`,label?'rd-button rd-bookmark-button':'rd-pin-button');
  }
  // The Bookmarks bar (4.2) keeps what it is and does; its look is refresh.css "Home bits": each bookmark a
  // paper slip with a soft pen edge (or the bookmark-slip art slot, once drawn), the count a kraft tag, a pen-line divider.
  function bookmarks(){
    const items=bookmarkItems(c),slip=Bits()?.frame('bookmark-slip')||'';
    return `<section class="rd-bookmarks" data-rd-key="bookmarks" aria-labelledby="rd-bookmarks-title"${slip?` data-slip-art="true" style="--bit-slip:${slip}"`:''}><div class="rd-bookmarks-heading">${(art=>art||enabled('scene-themes')&&['starry','sea','stars','blueprint','maple','thanksgiving','christmas','train','winter','newyear'].includes(c.s.sceneTheme)?`<span class="rd-bookmarks-art rd-rail-art" aria-hidden="true">${art}</span>`:'')(mini(bookmarkArt,'bookmarks'))}<h2 id="rd-bookmarks-title">Bookmarks</h2>${items.length?`<span class="rd-bookmarks-count">${items.length}</span>`:''}</div>${items.length?`<ul class="rd-bookmark-list">${items.map(item=>{const course=c.courseMap.get(item.courseId),label=`<small>${E(short(course)||'Personal')} · ${E(item.kind==='assignment'?'Assignment':item.category)}</small><strong>${E(item.title)}</strong>`;return `<li class="rd-bookmark" data-rd-key="bookmark-${E(item.kind+'-'+item.courseId+'-'+item.id)}" style="${tone(course?.color||'#C96442')}">${item.kind==='assignment'?action('preview',label,`data-id="${E(item.id)}" aria-label="Preview bookmarked assignment: ${E(item.title)}"`,'rd-bookmark-open'):`<a class="rd-bookmark-open" href="${E(item.url)}" target="_blank" rel="noopener noreferrer">${label}</a>`}${action(item.kind==='assignment'?'pin':'bookmark-remove-resource',icon('close'),`data-id="${E(item.id)}" data-course="${E(item.courseId)}" aria-label="Remove bookmark: ${E(item.title)}" title="Remove bookmark"`,'rd-icon-button rd-bookmark-remove')}</li>`;}).join('')}</ul>`:''}</section>`;
  }
  function selectionBar(k=''){
    const count=c.selectionIds?.size||0,assignments=c.items.filter(x=>c.selectionIds?.has('assignment:'+x.courseId+':'+x.id)).length;
    return count?`<section class="rd-selection-bar" data-rd-key="selection-bar${k}" aria-label="Selected items"><span role="status">${count} selected</span><div>${action('selection-ai','Use in AI','','rd-button')}${assignments?action('selection-archive','Archive'+(assignments!==count?' '+assignments:''),(c.archiving?'disabled aria-busy="true" ':'')+'title="Hide from your plan only; no Canvas submission or grade changes"','rd-button'):''}${action('selection-clear','Clear','','rd-text-button')}</div></section>`:'';
  }
  function machineNotice(){return c.machineNotice?`<div class="rd-machine-notice rd-toast" data-rd-key="machine-notice"><span role="status"><span>This laptop may run smoother on Low</span></span>${action('machine-low','Use Low','','rd-text-button')}${action('machine-keep','Keep','','rd-text-button')}</div>`:'';}
  function completionNotice(){return c.checkOffNotice?`<div class="rd-completion-notice rd-toast" data-rd-key="check-off-notice"><span role="status">${icon('check')}<span>Marked done <small>${E(c.checkOffNotice.name)}</small></span></span>${action('undo-check-off','Undo',`data-id="${E(c.checkOffNotice.id)}"`,'rd-text-button')}</div>`:'';}
  // The dotted clay ring says Canvas is syncing (static under Off and reduced motion).
  const syncRing='<span class="rd-sync-ring" aria-hidden="true"></span>';
  // The command bar is rendered once (dashboard.js syncs the unread numeral, the busy
  // refresh, the drawer state and the search field by hand). On phones the drawer button leads it.
  // One compact row, the page's only top chrome: the workspace tabs, the assignment search
  // (Assignments only; refresh.css shows it here where the bar has room and the heading's copy
  // elsewhere), then the tools, ending in the quiet switch to Canvas's own dashboard when the
  // host offers one (content.js onNative; it folds its own row away while the dashboard shows).
  // The switch keeps its whole name when a narrow bar shows only "Canvas".
  // Assignments is the Home workspace with only the list and the reader; it has its own tab.
  const tabHere=(c.workspace||'work')==='work'&&c.workPage==='assignments'?'assignments':(c.workspace||'work');
  function toolbar(baseIcon=icon){const unread=c.unread||0;
   // The drawn top bar: every control is a drawing. A tab is a small drawing in the
   // drawn Canvas menu bar's hand beside its word; the open tab is bold with the clay hand underline; Show grades is a
   // drawn switch; the keys are drawn caps (refresh.css "Drawn top bar"). The labels stay word for word because Biscuit
   // names each control by its label (scripts/biscuit-control-inventory.cjs); the drawings are added around them.
   const draw=(key,cls='')=>`<svg class="rd-tb-ic${cls?' '+cls:''}" viewBox="0 0 40 40" aria-hidden="true" focusable="false">${TB[key]}</svg>`;
   const icon=name=>({search:draw('tools'),calendar:draw('plan'),sliders:draw('sliders'),refresh:draw('refresh'),grid:draw('canvas')})[name]||baseIcon(name);
   const cap='<svg class="rd-tb-key" viewBox="0 0 30 20" preserveAspectRatio="none" aria-hidden="true" focusable="false"><path class="s" d="M3.2 3.4c8-.4 16-.4 24.4 0 .4 4.6.4 9.4 0 14-8.2.4-16.4.4-24.4 0-.4-4.6-.4-9.4 0-14z"/><path class="f" d="M1.8 1.8c8.2-.4 16.4-.4 24.8 0 .4 4.8.4 9.6 0 14.4-8.2.4-16.4.4-24.8 0-.4-4.8-.4-9.6 0-14.4z"/></svg>';
   const pen='<svg class="rd-tb-line" viewBox="0 0 270 5" preserveAspectRatio="none" aria-hidden="true" focusable="false"><path d="M1 3c40-1.6 90 .6 134-.4s100 1.2 134-.6"/></svg>';
   const knob='<svg viewBox="0 0 38 22" aria-hidden="true" focusable="false"><path class="wash" d="M10.4 4.6c6-.4 12-.4 18 0 3.8.2 6.8 3 6.8 6.6s-3 6.6-6.8 6.8c-6 .4-12 .4-18 0-3.8-.2-6.8-3.2-6.8-6.8s3-6.4 6.8-6.6z"/><path class="line" d="M9 3.6c6.2-.4 12.4-.4 18.6 0 4 .2 7 3.2 7 7s-3 6.8-7 7c-6.2.4-12.4.4-18.6 0-4-.2-7-3.2-7-7s3-6.8 7-7z"/><g class="knob"><path d="M5.6 10.6c-.1-2.6 1.9-4.7 4.6-4.6 2.5 0 4.5 2 4.4 4.6-.1 2.6-2.1 4.6-4.6 4.5-2.5 0-4.5-2-4.4-4.5z"/><path class="glint" d="M8.4 8.5c.7-.5 1.5-.5 2.2 0"/></g></svg>';
   const search=searchField(true).replace(baseIcon('search'),draw('tools','rd-icon rd-tb-mag')).replace('<kbd aria-hidden="true">/</kbd>','<kbd aria-hidden="true">'+cap+'/</kbd>').replace(
     /<\/label>$/,
     pen+'</label>');
   return `<header class="rd-toolbar">${action('drawer','<span class="rd-drawer-glyph" aria-hidden="true"></span>','aria-label="Menu: workspaces and courses" aria-expanded="false" aria-controls="rd-course-rail"','rd-icon-button rd-drawer-button')}<div class="rd-workspace-tabs t-tabs" role="tablist" aria-label="Workspace"><span class="t-tabs-pill" aria-hidden="true">`+
   `</span>${[['work','Home'],['assignments','Assignments'],['plan','Planner'],['hub','Course hub'],['materials','Materials'],['inbox','Messages'],['grades','Grades'],['review','Review']].filter(([key])=>workspaceEnabled(key)).map(([key,label])=>action('workspace',`<span>${label}</span>${key==='inbox'?`<span class="rd-n" data-rd-unread aria-hidden="true"${unread?'':' hidden'}>${unread||''}</span><span class="rd-sr-only" data-rd-unread-sr>${unread?`, ${unread} unread`:''}</span>`:''}`,`data-tab="${key}" title="${label}" role="tab" id="rd-tab-${key}" aria-controls="rd-workspace-panel" aria-selected="${tabHere===key}" tabindex="${tabHere===key?0:-1}"`,'rd-workspace-tab t-tab').replace(/>(<span>)/,'>'+draw(key)+'$1')).join('')}</div>${search}<div class="rd-tools">${enabled('planner')&&root.ReservePlannerUI?.create?action('plan-add-pop',root.ReservePlannerUI.plus||icon('plus'),'aria-label="Add a task" title="Add a task · N" aria-keyshortcuts="n" aria-haspopup="dialog" aria-expanded="false"','rd-icon-button rd-plan-add-pop'):''}${
    c.deadlineChanges?.total||c.deadlineChanges?.error?action('deadline-changes',(root.ReserveWhatsNew?.barArt?`<svg class="rd-tb-ic" viewBox="0 0 40 40" aria-hidden="true" focusable="false">${root.ReserveWhatsNew.barArt}</svg>`:icon('calendar'))+`<span>What’s new${c.deadlineChanges.count?`<span class="rd-n" aria-hidden="true">${c.deadlineChanges.count}</span>`:''}</span>`,`data-rd-key="deadline-changes" aria-label="What’s new${c.deadlineChanges.count?`, ${c.deadlineChanges.count} new`:''}" aria-haspopup="dialog" ${!c.deadlineChanges.loaded?'aria-disabled="true" aria-busy="true"':''}`,'rd-button rd-deadline-trigger'):''}${root.ReserveFeatures?.enabled('focus-room')===true&&root.ReserveFocusRoom?.create?action('room-open','Focus room','','rd-text-button rd-tb-tool').replace('>Focus room</button>','>'+draw('focus')+'<span>Focus room</span></button>')+`<button type="button" class="rd-text-button rd-tb-tool rd-tb-worklist" data-fr-act="due" data-rd-key="focus-due" aria-haspopup="dialog" aria-expanded="false" aria-label="Work due" title="Work due">${draw('due')}<span>Due</span></button>`:''}${root.ReserveMultitaskDesk?.toolbarHTML?.()||''}${action('toolbox',icon('search')+`<span>Tools</span><kbd aria-hidden="true">${mod} K</kbd>`,`aria-label="Tools" title="Tools · ${mod} K" aria-keyshortcuts="Control+K Meta+K"`,'rd-button rd-toolbox-trigger').replace('<kbd aria-hidden="true">','<kbd aria-hidden="true">'+cap)}${c.demo?'<span class="rd-demo">Sample data</span>':''}${enabled('planner')?`<span class="rd-focus-indicator" aria-label="${c.focusClock?'Planner, focus session running':'Planner'}"><span class="rd-focus-clock" data-rd-focus-clock ${c.focusClock?'':'hidden'}>${E(c.focusClock||'')}</span></span>`:''}${enabled('grades')?`<label class="rd-grade-switch"><input type="checkbox" role="switch" data-rd-field="setting" data-setting="showGrades" aria-label="Show grades" ${c.s.showGrades===true?'checked':''}><span class="rd-switch-track rd-tb-switch" aria-hidden="true">${knob}</span><span>Show grades</span></label>`:''}${action('settings',icon('sliders'),`aria-label="Make it yours" title="Make it yours" aria-expanded="${!!c.customizeOpen}" aria-controls="rd-appearance-panel"`,'rd-icon-button')}${(()=>{const sync=syncState();return action('refresh',icon('refresh')+syncRing,`aria-label="Refresh Canvas data" title="${E(sync.text)}"${sync.failed&&!c.refreshing?' data-tone="danger"':''} ${c.refreshing?'aria-disabled="true" aria-busy="true"':''}`,'rd-icon-button rd-refresh-button');})()}</div></header>`;}
  // Open-work counts; red when something is overdue. The visible number is
  // decorative, the screen-reader text carries the meaning.
  function railCount(load,place='rail'){return load?.open?`<span class="${place==='dock'?'rd-dock-seal':'rd-rail-count'}" data-tone="${load.overdue?'danger':'neutral'}" aria-hidden="true">${load.open}</span><span class="rd-sr-only">, ${load.open} open${load.overdue?`, ${load.overdue} overdue`:''}</span>`:'';}
  // The dock's card (right-click the dock): size, shelf, look and switches. Its controls save like Make it yours.
  function dockMenu(){
    if(!c.dockMenu)return '';
    const s=c.s,sw=(key,label)=>`<label class="rd-dock-switch"><span>${label}</span><input type="checkbox" role="switch" data-rd-field="setting" data-setting="${key}"${s[key]===true?' checked':''}><i aria-hidden="true"></i></label>`,pick=(key,value,label)=>`<label class="rd-dock-pick" data-value="${value}"><input type="radio" name="rd-dock-${key}" data-rd-field="setting" data-setting="${key}" value="${value}"${(s[key]||(key==='dockShelf'?'kraft':'tiles'))===value?' checked':''}><span class="rd-dock-pick-art" aria-hidden="true"></span><span>${label}</span></label>`;
   return `<section class="rd-dock-menu" role="dialog" aria-label="Course dock"><h3>Course dock</h3><label class="rd-dock-size"><span>Size</span><span class="rd-dock-slider"><input type="range" min="0.7" max="1.5" step="0.05" value="${E(String(Number(s.dockScale)||1))}" style="--v:${((Number(s.dockScale)||1)-.7)/.8}" data-rd-field="setting" data-setting="dockScale"></span></label><div class="rd-dock-picks" role="radiogroup" aria-label="Shelf">${pick('dockShelf','kraft','Kraft')}${pick('dockShelf','paper','Paper')}${pick('dockShelf','none','None')}</div><div class="rd-dock-picks" role="radiogroup" aria-label="Look">${pick('dockStyle','tiles','Icons')}${pick('dockStyle','cards','Cards')}</div>${(s.dockStyle||'tiles')==='tiles'?sw('dockNamesAlways','Names always'):''}${sw('dockCounts','Counts')}${sw('dockLively','Lively')}${sw('dockHide','Hide until near')}</section>`;}
  // A card's second line: what is due next for the course, short enough for the card. It is the course list's own next
  // item, so it agrees with the count on the card: work long past its date has left both.
  function dockNext(course){
    const open=c.courseLoad?.get(String(course.id))?.next;
    if(!open||!Number.isFinite(Date.parse(open.dueAt||'')))return {text:c.unsure?.has(String(course.id))?'No data':'None due',late:false};
    const days=daysFrom(dayKey(open.dueAt,c.s.timeZone)),
      late=Date.parse(open.dueAt)<c.now,
      when=late?'late':days===0?'today':days===1?'tmrw':days<7?formatDate(open.dueAt,c.s.timeZone,{weekday:'short'}):formatDate(open.dueAt,c.s.timeZone,{month:'short',day:'numeric'});
   // The title, short: dates and a "Type |" lead-in dropped, "Homework for Friday" said as Homework, then cut at a word.
   let name=String(open.name||'').replace(/\s+/g,' ').trim().replace(/\s*[,(–-]?\s*\b\d{1,2}\/\d{1,2}(?:\/\d{2,4})?\b\)?/g,'').replace(/^[^|]{2,30}\|\s*(?=\S{2})/,'').replace(
     /^([a-z]+)\s+(?:for|due)\s+(?:mon|tues|wednes|thurs|fri|satur|sun)day\b.*$/i,
     '$1').trim()||
     String(open.name||'').trim();
   if(name.length>24){const cut=name.slice(0,24).replace(/[\s·:,-]+\S*$/,'');name=(cut.length>=8?cut:name.slice(0,22))+'…';}
   return {text:name+' · '+when,what:name,when,late};
  }
  function dock(total){
    const cards=c.s.dockStyle==='cards'&&c.s.graphicsPlan?.cards!=='off'&&c.dockState?.narrow!==true,
      grades=c.s.showGrades===true,
      dockGrade=course=>grades&&course?`<span class="rd-dock-gm" aria-hidden="true">${gradeMark(course)}</span>`:'',
      item=(course,load)=>{
      const id=course?.id||'all',
        selected=state.courseId===id,
        name=course?full(course):'All courses',
        label=course?short(course):name,
        said=grades&&course&&scoreText(course)!=='—'?`, grade ${E(scoreText(course))}`:'',
        artwork=course?mini(course,'dock'):'<svg viewBox="0 0 28 28" width="30" height="30" aria-hidden="true"><g fill="#F6DE9A" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"><rect x="4.5" y="5" width="8.5" height="8.5" rx="2"/><rect x="15" y="5.4" width="8.5" height="8.5" rx="2" fill="#BFDDEA"/><rect x="4.8" y="15.3" width="8.5" height="8.5" rx="2" fill="#F7D6CF"/><rect x="15.2" y="15" width="8.5" height="8.5" rx="2" fill="#CFE5C4"/></g></svg>';
      if(cards){
        const next=course?dockNext(course):{text:c.unsure?.size&&!total?.open?'No data':(total?.open||0)+' open',late:false};
        return action('course',`<span class="rd-dock-card" aria-hidden="true">${courseOutline(course)}<span class="rd-dock-tile${course?'':' rd-dock-all'}">${artwork}</span><span class="rd-dock-words"><b>${E(dockWords(unbreak(label)))}</b><small${next.late?' data-late="true"':''}>${next.when?`<i class="rd-dock-what">${E(next.what)}</i><i class="rd-dock-when">${E(next.when)}</i>`:E(next.text)}</small></span>${railCount(load,'dock')}${dockGrade(course)}</span>`,`data-rd-key="dock-${E(id)}" data-id="${E(id)}"${outs.has(String(id))?' data-out=""':''} aria-pressed="${selected}" tabindex="${selected?0:-1}" aria-label="${E(name)}, ${load?.open||0} open${load?.overdue?`, ${load.overdue} overdue`:''}${said}" style="${tone(course?.color||'#9A8F7A')}"`,'rd-dock-it'+(selected?' on':''));
      }
      return action('course',`<span class="rd-dock-tile${course?'':' rd-dock-all'}" aria-hidden="true">${artwork}</span>${railCount(load,'dock')}<span class="rd-dock-name" aria-hidden="true">${E(label)}</span>${dockGrade(course)}`,`data-rd-key="dock-${E(id)}" data-id="${E(id)}"${outs.has(String(id))?' data-out=""':''} aria-pressed="${selected}" tabindex="${selected?0:-1}" aria-label="${E(name)}, ${load?.open||0} open${load?.overdue?`, ${load.overdue} overdue`:''}${said}" style="${tone(course?.color||'#9A8F7A')}"`,'rd-dock-it'+(selected?' on':''));
    };
   // Show grades: each course's grade is drawn in its own button, under its drawing (mark() above), so it lifts, tilts and
   // pops with it. A link cannot sit inside a button, so the link to the course's Canvas grades, the same one the course
   // panel gives, lies over that drawing from just before the button (customize.css). It is always there, empty and hidden
   // while grades are hidden: switching grades on or off then only changes attributes, and no course button is moved.
   const link=course=>`<a class="${grades?'rd-grade ':''}rd-dock-grade" data-rd-key="dock-grade-${E(course.id)}"${outs.has(String(course.id))?' data-out=""':''}${grades?` href="${E(globalThis.ReserveSite.origin())}/courses/${E(course.id)}/grades" title="${E(gradePeriodLabel(course))}" aria-label="${E(course.name)} grades: ${E(scoreText(course))}" tabindex="-1"`:' hidden'}></a>`;
   // The courses stand in a row of their own that scrolls sideways inside the shelf when they cannot all show;
   // the shelf stays whole. Its arrows say how many wait on each side, and a course wholly out of view is clipped
   // (data-out): what dashboard.js measured last (c.dockState),
   // so a render draws them as they already are.
   const st=c.dockState||{},
     over=st.over===true,
     outs=new Set(over?st.out||[]:[]),
     more=(side,count)=>`<button type="button" class="rd-dock-more" data-side="${side}" data-rd-key="dock-more-${side}" aria-label="${dockMore(side,count)}"${over&&count>0?'':' hidden'}>${DOCK_TAB}<span class="rd-dock-more-n" aria-hidden="true">${count>0?count:''}</span>${DOCK_CHEVRON[side]}</button>`;
   return `${dockMenu()}<nav class="rd-dock" aria-label="Courses" data-look="${cards?'cards':'tiles'}"${grades?' data-grades="true"':''}${over?' data-over="true"':''} style="--rd-dock-n:${c.courses.length+1}"><span class="rd-dock-ink" aria-hidden="true"></span>${more('start',st.start|0)}<div class="rd-dock-row" data-rd-key="dock-row">${item(null,total)}<span class="rd-dock-sep" aria-hidden="true"${outs.has('all')?' data-out=""':''}></span>${c.courses.map(course=>link(course)+item(course,c.courseLoad?.get(course.id))).join('')}</div>${more('end',st.end|0)}</nav>`;}
  // The day word for a rail due item, in the list's terms.
  function railDay(item){
    const tone=urgency(item),key=item.dueAt?dayKey(item.dueAt,c.s.timeZone):'',ahead=key?Math.round((Date.parse(key+'T12:00:00Z')-Date.parse(today+'T12:00:00Z'))/864e5):0;
    return tone==='overdue'?'Overdue':tone==='today'?'Today':tone==='tomorrow'?'Tomorrow':!key?'Planned':formatDate(item.dueAt,c.s.timeZone,ahead<7?{weekday:'short'}:{month:'short',day:'numeric'});
  }
  // A course's earliest open items, each dated in the list's tones; the second shows on tall screens.
  // The lines are aria-hidden so the button's name stays "title, N open"; railSay reads both once as its
  // description at any height, from a hidden span so browse mode does not read it a second time.
  function railDue(item,cls){return `<small class="${cls}" data-tone="${dueTone(item)}" aria-hidden="true">${dueTone(item)==='overdue'?'':`<b>${E(railDay(item))}</b> · `}${E(item.name)}</small>`;}
  const noWork=course=>c.unsure?.has(String(course?.id))?'Not loaded':'No open work';
  function railNext(load,course){
    return load?.next?railDue(load.next,'rd-rail-next')+(load.then?railDue(load.then,'rd-rail-next rd-rail-then'):''):`<small class="rd-rail-next" aria-hidden="true">${noWork(course)}</small>`;
  }
  function railSay(load,course){return load?.next?[load.next,load.then].filter(Boolean).map(item=>`${railDay(item)}, ${item.name}`).join('; then '):noWork(course);}
  // The full Canvas name leads that description once, unless the short title (and teacher line) already say it.
  const letters=text=>String(text||'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,'');
  function railFull(course){
    const name=course?.originalName||course?.name||'',said=letters(short(course));
    return name&&![said,said+letters(detail(course))].includes(letters(name))?name+'. ':'';
  }
  // The sync line at the foot of the rail. The live region itself stays in the page
  // footer (always rendered, visually hidden while the rail shows), so there is exactly
  // one role=status whether the rail is shown, hidden, or a closed phone drawer.
  // Hidden courses (by hand, or not a class: ReserveCore.hiddenCourseIds) leave one quiet line at the rail's
  // end, "2 hidden": a button that opens Make it yours at "Course names, colors & visibility".
  const shownIds=new Set(c.courses.map(course=>course.id)),hiddenCount=(c.allCourses||[]).filter(course=>!shownIds.has(course.id)).length;
  // The Canvas sync line is the refresh button's tooltip (with a red mark when a refresh failed); the rail's foot only
  // says how many courses are hidden, and is not there when none are. Screen readers hear the status line (.rd-status).
  function syncState(){
    const synced=/^Updated (.+)$/.exec(c.status||''),failed=/^Refresh failed/.test(c.status||'');
    return {failed,text:c.refreshing?'Syncing with Canvas…':synced?`Synced with Canvas · ${synced[1]}`:failed?`${c.status} · click to try again`:(c.status||'Refresh Canvas data')};
  }
  function railFoot(){return hiddenCount?`<div class="rd-rail-foot" data-rd-key="rail-foot">${action('hidden-courses',`${hiddenCount} hidden<span class="rd-sr-only"> course${hiddenCount===1?'':'s'}: choose which courses show</span>`,'','rd-text-button rd-rail-hidden')}</div>`:'';}
  // Canvas's own dashboard (in the bottom right corner, in step with the Canvas Harness button): the button stands
  // where the Canvas Harness button stands on Canvas's own pages (content.js #reserve-companion-dock: right 16, bottom 16, its height,
  // shape, pen frame and type), so going there and back never moves it from under the pointer. It follows the top bar in
  // the page's order (Tab reaches it right after the bar's last tool); the dock and Biscuit keep clear of it.
  function cornerButton(){return c.nativeSwitch?action('native',`${drawing('canvas')}<span>Canvas dashboard</span>`,'title="Show Canvas’s own dashboard"','rd-corner-button'):'';}
  // Phones: the rail is also the drawer; its head and the workspaces show only there (refresh.css section 16).
  // The switch to Canvas's own dashboard ends the list there (the corner's copy is hidden on phones, refresh.css).
  function drawerNav(total){const here=tabHere,unread=c.unread||0;return `<div class="rd-drawer-head"><strong>Canvas Harness</strong>${action('drawer',icon('close'),'aria-label="Close menu" data-close="true"','rd-icon-button rd-drawer-close')}</div><div class="rd-drawer-nav" role="group" aria-label="Workspaces">${[['work','Home',total.open?String(total.open):''],['assignments','Assignments',''],['hub','Course hub',''],['materials','Materials',''],['inbox','Messages',unread?`${unread} new`:''],['grades','Grades',''],['review','Review','']].filter(([key])=>workspaceEnabled(key)).map(([key,label,count])=>action('workspace',`<span>${label}</span>${count?`<small>${count}</small>`:''}`,`data-tab="${key}"${here===key?' aria-current="page"':''}`,'rd-drawer-row')).join('')}${action('planner','<span>Planner</span>','','rd-drawer-row')}${c.nativeSwitch?action('native','<span>Canvas dashboard</span>','','rd-drawer-row rd-drawer-native'):''}</div>`;}
  // The grade in the course panel: the number, and under it a pencil line inked in as far as the grade goes.
  function gradeMark(course){
   const text=E(scoreText(course)),known=Number.isFinite(course.score)&&text!=='—',fill=known?Math.max(0,Math.min(100,course.score)):0,d='M1.6 3.7C8 2.5 15 4.5 23 3.3C30 2.3 37 4.3 44.4 2.9';
   return `<span class="rd-grade-n">${text}</span>${known?`<svg class="rd-grade-mark" viewBox="0 0 46 7" width="46" height="7" aria-hidden="true" focusable="false"><path class="rd-grade-track" d="${d}"/><path class="rd-grade-ink" pathLength="100" stroke-dasharray="${Math.round(fill*10)/10} 100" d="${d}"/></svg>`:''}`;
  }
  // The room a card's last line keeps for its grade: as wide as the grade's own figure, so 85.25% never sits on the words.
  function railGradeW(course){const n=String(scoreText(course)??'').length;return n>4?`;--rd-rail-grade-w:${Math.round(n*8+10)}px`:'';}
  function courses(){
    const total=c.courses.reduce((sum,course)=>{
      const load=c.courseLoad?.get(course.id);
      return {open:sum.open+(load?.open||0),overdue:sum.overdue+(load?.overdue||0)};
    },{open:0,overdue:0});
    if(c.s.courseNavigation==='dock')return dock(total);
    return `<aside class="rd-course-rail" data-arrange-key="rail" id="rd-course-rail" aria-label="Course shortcuts" style="--rd-rail-n:${c.courses.length}">${drawerNav(total)}<div class="rd-rail-heading" data-arrange-head="rail"><span>Courses</span>${layoutTools('rail')}</div>${action('course',`${courseOutline(overviewArt)}<span class="rd-rail-art rd-rail-art--all" aria-hidden="true">${mini(overviewArt,'rail')}</span><span>All courses</span>${railCount(total)}`,`data-id="all" aria-pressed="${state.courseId==='all'}"`,'rd-rail-all')}${c.courses.map((course,index)=>{
      const href=(globalThis.ReserveSite.origin()+"/courses/")+course.id,load=c.courseLoad?.get(course.id),line=detail(course),wide=longWord(short(course));
      return `<div class="rd-rail-course" data-rd-key="course-${course.id}" data-arrange-course="${E(course.id)}" style="${tone(course.color)};--i:${index}${railGradeW(course)}${wide?`;--rd-long:${wide}`:''}"${wide?' data-wide-word="true"':''} data-selected="${state.courseId===course.id}"${course.ownColor?' data-own-color="true"':''}>${courseOutline(course)}<div class="rd-rail-title">${action('course',`<span class="rd-rail-art" aria-hidden="true">${mini(course,'rail')}</span><span class="rd-rail-text"><b class="rd-rail-name">${unbreak(E(short(course)))}</b>${line?`<small class="rd-rail-sub">${E(line)}</small>`:''}${railNext(load,course)}</span>${railCount(load)}`,`data-id="${course.id}" aria-pressed="${state.courseId===course.id}" aria-describedby="rd-rail-due-${E(course.id)}" aria-keyshortcuts="Alt+Space" title="${E(full(course))}"`,'rd-course-name')}<span id="rd-rail-due-${E(course.id)}" hidden>${E(railFull(course)+railSay(load,course))}</span></div>${enabled('arrange')?`<button type="button" class="rd-arrange-grip rd-course-drag" data-arrange-grip aria-label="Move ${E(short(course))}" aria-describedby="rd-move-help" title="Hold to move · Space for keyboard"><svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><circle cx="9" cy="5" r="1.4"/><circle cx="15" cy="5.5" r="1.4"/><circle cx="8.5" cy="12" r="1.4"/><circle cx="15.5" cy="12" r="1.4"/><circle cx="9" cy="19" r="1.4"/><circle cx="15" cy="18.5" r="1.4"/></svg></button>`:''}${c.s.showGrades===true?`<a class="rd-grade" href="${href}/grades" title="${E(gradePeriodLabel(course))}" aria-label="${E(course.name)} grades: ${E(scoreText(course))}">${gradeMark(course)}</a>`:''}</div>`;
    }).join('')}${railFoot()}</aside>`;
  }
  // Motion: Gentle (default), Still, or Off. A device that asks for reduced motion always gets Off.
  const motionStyles=[['gentle','Gentle','Your selection glides softly to what you pick, and new content settles into place.'],['still','Still','Nothing slides. Selections and new content fade in right where they are.'],['off','Off','Changes appear instantly, with no animation.']];
  function motionField(){
    const current=motionStyles.find(([value])=>value===c.s.motion)||motionStyles[0];
    return `<label class="rd-field rd-motion-field"><span>Motion</span><select data-rd-field="setting" data-setting="motion" aria-label="Motion" aria-describedby="rd-motion-hint">${motionStyles.map(([value,name,hint])=>`<option value="${value}" title="${hint}" ${current[0]===value?'selected':''}>${name}</option>`).join('')}</select><small class="rd-field-hint" id="rd-motion-hint">${current[2]} If your device asks for reduced motion, Canvas Harness always uses Off.</small></label>`;
  }
  // Living drawings: On (default) or Off. Once drawn, the course drawings keep moving (Gentle motion only).
  const livingStates=[['on','On','Once drawn, the course drawings keep moving gently.'],['off','Off','The course drawings rest once they are drawn.']];
  function livingField(){
    const current=livingStates.find(([value])=>value===c.s.livingArt)||livingStates[0],gentle=!c.s.motion||c.s.motion==='gentle';
    return `<label class="rd-field rd-living-field"><span>Living drawings</span><select data-rd-field="setting" data-setting="livingArt" aria-label="Living drawings" aria-describedby="rd-living-hint">${livingStates.map(([value,name])=>`<option value="${value}" ${current[0]===value?'selected':''}>${name}</option>`).join('')}</select><small class="rd-field-hint" id="rd-living-hint">${current[0]==='on'&&!gentle?'They move only with Gentle motion.':current[2]}</small></label>`;
  }
  function customization(){
    return enabled('customization')?root.ReserveCustomizeUI?.render({...c,quickUpload,quickPackDraft,quickPackFileName,quickPackError,quickPackLoading})||'':'';
  }
  function courseFilter(){return `<label class="rd-mobile-course rd-field"><span>Course</span><select data-rd-field="course" aria-label="Select course"><option value="all" ${state.courseId==='all'?'selected':''}>All courses</option>${c.courses.map(course=>`<option value="${E(course.id)}" ${state.courseId===course.id?'selected':''}>${E(option(course))}</option>`).join('')}</select></label>`;}
  const modeNames={all:'All assignments',new:'New since your last visit',actionable:'Up next',
    today:'Today',
    tomorrow:'Tomorrow',
    week:'This week',
    planned:'My plan',
    missing:'Missing / redo',
    ready:'Ready / check completion',
    completed:'Completed',
    pinned:'Bookmarks',
    dated:'All dated',
    undated:'No due date',
    overdue:'Overdue',
    upcoming:'Upcoming'
  };
  // When the rail is hidden this select is the visible title: the chosen course shows its short title
  // (the detail line beneath already names the teacher); the open list keeps "Title — Teacher".
  function workCourseFilter(){return `<label class="rd-course-select"><span class="rd-sr-only">Course filter</span><select aria-label="Course filter" data-rd-field="course"><option value="all">All courses</option>${c.courses.map(x=>`<option value="${x.id}" ${state.courseId===x.id?'selected':''}>${E(state.courseId===x.id?short(x):option(x))}</option>`).join('')}</select></label>`;}
  // One segmented control; each view shows how many items it holds (the same list rules, dashboard.js
  // modeCounts). "More views" is a quiet native select beside it, never squeezed inside the track.
  // Home's "My plan" is the Planner's own day page for today: what it counts is what that page shows open
  const homePlan=()=>enabled('planner')&&root.ReservePlannerUI?.dayPage&&root.ReserveWidgets?.plan&&root.ReservePlanner?.span&&!state.query&&!state.day;
  const planOpen=()=>{
    try{
      const {list,today:t}=root.ReserveWidgets.plan(c,h),mine=state.courseId==='all'?list:list.filter(e=>String(e.courseId)===String(state.courseId));
      return root.ReservePlanner.span(mine,t,t,1).days[0].open;
    }catch{return null;}
  };
  function filters(){
    const modes=[...(c.workPage==='assignments'?[['all','All']]:[]),['actionable','Up next'],['today','Today'],['week','Week'],['planned','My plan']],n={...(c.modeCounts||{})};
    if(homePlan()){const k=planOpen();if(Number.isFinite(k))n.planned=k;}
    return `<div class="rd-list-toolbar" data-rd-key="filters"><div class="rd-filter-group" role="group" aria-label="Assignment views">${modes.map(([mode,label])=>action('view',`${label}${Number.isFinite(n[mode])?` <span class="rd-n">${n[mode]}</span>`:''}`,`data-mode="${mode}" aria-pressed="${state.mode===mode&&!state.day}"`,'rd-filter')).join('')}</div><span class="rd-more-views rd-select-text"><select data-rd-field="mode" aria-label="More assignment views"><option value="actionable">More views</option>${Object.entries(modeNames).filter(([key])=>!['all','actionable','today','week','planned','new'].includes(key)).map(([value,label])=>`<option value="${value}" ${state.mode===value?'selected':''}>${label}</option>`).join('')}</select></span></div>`;
  }
  // "Tue 29": the weekday, a serif numeral and a muted count; today's weekday is ink. The strip always
  // follows the filters in the top row (not only in Week), so each day's count shows without a click.
  // It stays a direct child of the desk toolbar: motion.js snapshots that row's children, so an
  // unchanged strip never fades again when a filter is picked.
  function week(){
    const base=new Date(today+'T12:00:00Z');
    return `<div class="rd-week" data-rd-key="week" role="group" aria-label="Choose a due date">${Array.from({length:7},(_,i)=>{
      const day=new Date(base);
      day.setUTCDate(day.getUTCDate()+i);
      const key=day.toISOString().slice(0,10);
      const dayWork=c.items.filter(x=>!finished(x)&&x.dueAt&&(state.courseId==='all'||String(x.courseId)===state.courseId)&&dayKey(x.dueAt,c.s.timeZone)===key),
        count=dayWork.length,
        heavy=count>=3||dayWork.reduce((n,x)=>n+(Number(local[x.id]?.estimate)||30),0)>=150;
      return action('day',`<span>${E(formatDate(day.getTime(),'UTC',{weekday:'short'}))}</span><strong>${day.getUTCDate()}</strong><small>${count||''}</small>`,`data-day="${key}" ${i===0?'aria-current="date" ':''}${heavy?'data-heavy="true" ':''}aria-label="Show work for ${i===0?'today, ':''}${E(formatDate(day.getTime(),'UTC',{weekday:'long',month:'short',day:'numeric'}))}: ${count} due${heavy?', a heavy day':''}" aria-pressed="${state.day===key}"`,'rd-day-filter');
    }).join('')}</div>`;
  }
  // Tones give each deadline and status a consistent weight across the list,
  // the reader and the heading summary.
  const urgency=item=>{
    if(finished(item))return 'done';
    if(!item.dueAt)return 'none';
    if(Number(new Date(item.dueAt))<c.now)return 'overdue';
    const day=dayKey(item.dueAt,c.s.timeZone);
    return day===today?'today':day===tomorrow?'tomorrow':'later';
  };
  const stateTone=label=>/missing|redo|resubmission/i.test(label)?'danger':/^(Graded|Submitted|Done)/.test(label)?'success':'neutral';
  const groupTones={'Past due':'danger','Due today':'warn','Due tomorrow':'info','Planned for today':'accent','Completed work':'success','Waiting for a grade':'info','Done':'success'};
  // All: handed in and not graded yet (the teacher still has it), apart from the done work below it
  const waitingGrade=item=>!item.personal&&item.state==='submitted'&&!item.missing&&!item.redoRequested&&(item.score===null||item.score===undefined)&&!checked(item);
  // A row's excerpt is plain text: mathematics in it reads in a plain form (a·b = ‖a‖ ‖b‖ cos θ), never as raw TeX
  // (math.js; an equation image gives its TeX first, before the tags go).
  const excerpt=item=>plainExcerpt(item.description,170);
  // The due time, relative to the row's group: "2 days late", "11:59 PM", "Thu · 10:00 AM", "Oct 5 · 11:59 PM", "Overdue · Sep 30, 2024".
  // The full due text stays for assistive technology.
  const daysFrom=key=>Math.round((Date.parse(key+'T12:00:00Z')-Date.parse(today+'T12:00:00Z'))/864e5);
  // The row's due text: the time alone under Due today / Due tomorrow, "N days late" for work late by a week or less,
  // and otherwise the day (this week) or the date, always with its time, so a 10 AM deadline never reads as a night one.
  // Where no Due today / Due tomorrow head stands over the row (My plan, Completed work) it says "Today" or "Tomorrow" too.
  function dueShort(item){
    const done=finished(item);
    return dueWords(item,{now:c.now,today,timeZone:c.s.timeZone,dayKey,formatDate,done,sayDay:state.mode==='planned'||done,sayLateDay:state.mode==='all'});
  }
  // Row: check | title … due › / course · points · estimate · state · plan · progress / excerpt | quiet actions.
  // Help with this on the row: the reader's control, drawn as an empty tag; its drawing goes in after the label, so the
  // companion knows the two as one control.
  const helpTag=item=>
    enabled('ai')&&enabled('tools')&&!item.personal?'<span class="rd-help-slot">'+action('help-this','Help with this',`data-id="${E(item.id)}" aria-label="Help with this: ${E(item.name)}"`,'rd-help-tag').replace('>Help with this<','><span class="rd-study-glyph" aria-hidden="true"></span><span class="rd-help-words">Help with this</span><')+'</span>':'';
  const studySlot=item=>enabled('ai')&&enabled('tools')?`<span class="rd-study-tags" data-study-item="${E(item.id)}" data-study-course="${E(item.courseId)}" hidden></span>`:'';
  // The half of a two-part discussion that is still open (core.js), said where "Submitted" would stand.
  const openHalf=item=>item.openHalf==='reply_to_entry'?'Replies still due':item.openHalf?'First post due':'';
  function row(item){
    const course=c.courseMap.get(String(item.courseId))||{};
    const plan=local[item.id]||{};
    const chosen=c.selected?.id===item.id;
    const canvasState=item.personal?
      (complete(item)?'Done in my plan':'Personal reminder'):
      item.state==='excused'?'Excused':item.redoRequested?'Redo requested':item.missing?'Missing':complete(item)?item.state==='graded'?'Graded':'Submitted':openHalf(item);
    const progress=checked(item)?'Done in Canvas Harness':plan.progress==='in-progress'?'In progress':plan.progress==='done'?doneLabel(item):'';
    const urgent=!finished(item)&&item.dueAt&&Number(new Date(item.dueAt))<c.now;
   return `<article data-rd-key="assignment-${E(item.id)}" data-preview-id="${E(item.id)}" data-urgency="${urgency(item)}" class="rd-assignment${chosen?' rd-assignment--selected':''}${urgent?' rd-assignment--overdue':''}" style="${tone(course.color||'#69758b')}">${checkButton(item)}<div class="rd-assignment-main"><div class="rd-assignment-top">${item.personal?action('preview',E(item.name),`data-id="${E(item.id)}"`,'rd-assignment-title rd-personal-title'):`<a class="rd-assignment-title" href="${E(assignmentLink(item))}">${E(item.name)}</a>`}<time class="rd-due" data-tone="${dueTone(item)}"${item.dueAt?` datetime="${E(item.dueAt)}"`:''}><span aria-hidden="true">${E(dueShort(item))}</span><span class="rd-sr-only">${E(dueText(item,c))}</span><span class="rd-pick-mark" aria-hidden="true">›</span></time></div><div class="rd-assignment-meta"><span class="rd-assignment-course" title="${E(full(course)||item.courseName)}">${mini(course,'row')}${unbreak(E(short(course)||item.courseName))}</span>${Number.isFinite(item.points)?`<span>${item.points} pts</span>`:''}${plan.estimate?`<span>${E(plan.estimate)} min</span>`:''}${canvasState?`<span class="rd-state-tag" data-tone="${stateTone(canvasState)}">${E(canvasState)}</span>`:''}${root.ReserveToolHandIn?.row?.(item,{E,action,local,complete})||''}${plan.plannedDate&&!planUI?`<span class="rd-plan-date">Planned ${plan.plannedDate===today?'today':plan.plannedDate===tomorrow?'tomorrow':E(formatDate(plan.plannedDate+'T12:00:00Z','UTC',{month:'short',day:'numeric'}))}</span>`:''}${studySlot(item)}${helpTag(item)}${progress&&!complete(item)?`<span class="rd-progress">${E(progress)}</span>`:''}</div>${excerpt(item)?`<p class="rd-assignment-excerpt">${E(excerpt(item))}</p>`:''}</div><div class="rd-row-actions">${bookmarkButton(item)}${finished(item)?'':dayButton(item)}${action('preview',icon('book')+'<span>Preview</span>',`data-id="${E(item.id)}" aria-label="Preview ${E(item.name)}" aria-pressed="${chosen}"`,'rd-preview-button')}</div>${item.personal?'':root.ReserveGradeImpact?.door?.(c,item,{E})||''}</article>`;
  }
  // An empty view: the course's small drawing, one serif sentence, one plain one, at most two quiet actions.
  // The frame is keyed per course (a mini itself never is): another course's empty state gets a new drawing,
  // which the art film can draw, instead of the old svg patched into the next course's lines.
  const emptyArt=course=>`<span class="rd-empty-art" data-rd-key="empty-art-${E(course?.id||'all')}" aria-hidden="true">${mini(course||{id:'0',name:'Canvas Harness',color:c.accent||'#A9522F'},'empty')}</span>`;
  const emptyTitles={all:'No assignments yet',planned:'Nothing is planned for today',
    missing:'Nothing is missing or waiting for a redo',
    ready:'Nothing is waiting for a completion check',
    completed:'No completed work yet',
    pinned:'No bookmarked assignments',
    dated:'No dated work',
    undated:'No work without a due date',
    overdue:'Nothing is overdue',
    upcoming:'Nothing is coming up'
  };
  function emptyList(){const course=state.courseId==='all'?null:c.courseMap.get(state.courseId)||null,name=course?short(course):'';
   if(c.filtered.searching||state.query)return `<div class="rd-empty" data-rd-key="empty" style="${tone(course?.color||c.accent||'#A9522F')}">${emptyArt(course)}<div><h3>No matches for “${E(state.query)}”.</h3><p>Try a course name, or ${mod} K to search everything.</p></div></div>`;
   // Work that did not load is not "nothing due".
   const missed=!['planned','pinned','ready'].includes(state.mode)&&(course?c.unsure?.has(course.id):c.unsure?.size>0);
   const when=state.day?`on ${formatDate(state.day+'T12:00:00Z','UTC',{weekday:'long',month:'short',day:'numeric'})}`:{actionable:'today',today:'today',tomorrow:'tomorrow',week:'this week'}[state.mode];
   const title=missed?course?`Your work in ${name} did not load.`:c.unsure.size<c.courses.length?'Some of your work did not load.':'Your work did not load.':when?course?`Nothing due in ${name} ${when}.`:state.mode==='actionable'||state.mode==='today'?'Nothing due tonight.':`Nothing due ${when}.`:`${emptyTitles[state.mode]||'Nothing in this view'}${course?` in ${name}`:''}.`;
   const next=c.items.filter(x=>!finished(x)&&x.dueAt&&Date.parse(x.dueAt)>=c.now&&(!course||String(x.courseId)===course.id)).sort((a,b)=>
     Date.parse(a.dueAt)-Date.parse(b.dueAt))[0];
   const nextDay=next?
     (d=>d===0?'today':d===1?'tomorrow':formatDate(next.dueAt,c.s.timeZone,d<7?{weekday:'long'}:{weekday:'long',month:'short',day:'numeric'}))(daysFrom(dayKey(next.dueAt,c.s.timeZone))):
     '';
   const line=next&&state.mode!=='week'?`Next up is ${E(next.name)}, ${E(nextDay)} at ${E(formatDate(next.dueAt,c.s.timeZone,{hour:'numeric',minute:'2-digit'}))}.`:missed?'It is still in Canvas.':course?'Teacher updates are beside your work, in case anything was posted outside assignments.':'Enjoy the quiet. Teacher updates are beside your work, in case anything was posted outside assignments.';
   return `<div class="rd-empty" data-rd-key="empty" style="${tone(course?.color||c.accent||'#A9522F')}">${emptyArt(course)}<div><h3>${title}</h3><p>${line}</p>${missed?`<div class="rd-empty-actions">${action('refresh','Refresh','','rd-button rd-button--outline')}</div>`:state.mode!=='week'||course?`<div class="rd-empty-actions">${state.mode!=='week'?action('view','See this week','data-mode="week"','rd-button rd-button--outline'):''}${course?action('open-hub','Open course hub',`data-id="${E(course.id)}"`,'rd-text-button'):''}</div>`:''}</div></div>`;}
  // Group heads are keyed (by name and run), so a head that stays is the same node across a check-off or an Undo
  // and the list's rows and heads can glide from where they were (motion.js listRows) instead of trading text.
  // All puts every late item first (dashboard-model.js), so there work already late today heads Past due with the rest.
  function work(){
    const selected=c.filtered.items,visible=selected.slice(0,c.visibleLimit);
    let group='';
    const heading=state.day?formatDate(state.day+'T12:00:00Z','UTC',{weekday:'long',month:'short',day:'numeric'}):c.filtered.searching?'Search results':modeNames[state.mode]||'Your work';
    const groupOf=item=>state.mode==='planned'?'Planned for today':finished(item)?state.mode==='all'?waitingGrade(item)?'Waiting for a grade':'Done':'Completed work':
          item.dueAt?
            state.mode==='all'&&Number(new Date(item.dueAt))<c.now?
              'Past due':
              dayKey(item.dueAt,c.s.timeZone)===today?'Due today':dayKey(item.dueAt,c.s.timeZone)===tomorrow?'Due tomorrow':Number(new Date(item.dueAt))<c.now?'Past due':'Coming up':
            item.personal&&local[item.id]?.plannedDate===today?'Planned for today':'Without a due date';
    const keys=visible.map(groupOf),run=keys.map(()=>1),seen={};
    for(let i=keys.length-2;i>=0;i--)if(keys[i]===keys[i+1])run[i]=run[i+1]+1;
    const asPlan=state.mode==='planned'&&homePlan(),shownN=asPlan?planOpen()??selected.length:selected.length;
    const rows=asPlan?root.ReservePlannerUI.dayPage(c,h,c.planUI||{},{courseId:state.courseId}):visible.map((item,i)=>{
      const key=keys[i];
      const title=key!==group?`<h3 data-rd-key="group-${key.toLowerCase().replace(/\W+/g,'-')}-${seen[key]=(seen[key]||0)+1}" class="rd-date-group" data-tone="${groupTones[key]||'neutral'}"><span>${E(key)}</span><span class="rd-group-count">${run[i]}</span></h3>`:'';
      group=key;
      return title+row(item);
    }).join('');
    return `<section class="rd-work" data-rd-key="work" aria-labelledby="rd-work-title"><div class="rd-work-heading" data-rd-key="work-heading" data-arrange-head="work"><div><h2 id="rd-work-title" tabindex="-1">${E(heading)}</h2><span>${shownN} ${asPlan||selected.some(x=>x.personal)?'item':'assignment'}${shownN===1?'':'s'}</span></div><div class="rd-work-heading-actions"><small${!c.refreshing&&c.filtered.searching?' class="rd-sync-words"':''}>${c.refreshing?`${syncRing}<span class="rd-sync-words">Checking Canvas for new work…</span>`:c.filtered.searching?'All dates &amp; submission states':''}</small>${layoutTools('work')}${action('capture',icon('plus')+'Add reminder','','rd-text-button')}</div></div><div class="rd-assignment-list" data-rd-key="list">${rows||emptyList()}</div>${!asPlan&&selected.length>visible.length?action('more','Show more assignments','','rd-load-more'):''}${state.mode==='actionable'&&!state.query&&c.filtered.olderCount?action('show-dated',`${c.filtered.olderCount} older dated item${c.filtered.olderCount===1?'':'s'} · Browse archive`,'','rd-older'):''}<div class="rd-toast-dock" data-rd-key="toast-dock">${completionNotice()}</div>${action('capture',`${icon('plus')}<span>Add a reminder…</span>`,'aria-label="Add a reminder"','rd-phone-composer')}</section>`;
  }
  function plan(item){const l=local[item.id]||{},checklist=l.checklist||[];return `<section class="rd-inline-plan"><div class="rd-section-heading"><h3>Make a plan</h3><span>Just for you</span></div><div class="rd-field"><span>Work on this</span><div class="rd-plan-days">${action('schedule','Today',`data-id="${item.id}" data-day="${today}" aria-pressed="${l.plannedDate===today}"`)}${action('schedule','Tomorrow',`data-id="${item.id}" data-day="${tomorrow}" aria-pressed="${l.plannedDate===tomorrow}"`)}<input type="date" data-rd-field="planned-date" data-id="${item.id}" aria-label="Plan a work date" value="${E(l.plannedDate||'')}">${l.plannedDate?action('schedule',icon('close'),`data-id="${item.id}" data-day="" aria-label="Clear planned date"`,'rd-icon-button'):''}</div></div><div class="rd-plan-fields"><label class="rd-field"><span>My progress</span><select data-rd-field="progress" data-id="${item.id}" aria-label="My progress">${[['not-started','Not started'],['in-progress','In progress'],['done',checked(item)?'Done in Canvas Harness':doneLabel(item)]].map(([v,label])=>`<option value="${v}" ${(checked(item)?'done':l.progress||'not-started')===v?'selected':''}>${label}</option>`).join('')}</select></label><label class="rd-field"><span>My estimate · min</span><input type="number" min="0" max="1440" step="5" data-rd-field="estimate" data-id="${item.id}" aria-label="Estimated minutes" value="${l.estimate||''}" placeholder="e.g. 30"></label></div>${l.progress==='done'&&!complete(item)?`<p class="rd-submit-reminder">${online(item)?'Your work is marked ready. Open Canvas to submit it.':'Done in your plan. Check the teacher’s instructions for how to hand it in or confirm completion.'}</p>`:''}<div class="rd-checklist"><h4>Steps <span>${checklist.filter(x=>x.done).length}/${checklist.length}</span></h4>${checklist.map(step=>`<div class="rd-checklist-row"><label><input type="checkbox" data-rd-field="check-step" data-id="${item.id}" data-step="${E(step.id)}" ${step.done?'checked':''}><span>${E(step.text)}</span></label>${action('remove-step',icon('close'),`data-id="${item.id}" data-step="${E(step.id)}" aria-label="Remove step: ${E(step.text)}"`,'rd-icon-button')}</div>`).join('')}<div class="rd-add-step"><input type="text" maxlength="300" data-rd-field="new-step" data-id="${item.id}" aria-label="New checklist step" placeholder="Break this into a small step…">${action('add-step',icon('plus'),`data-id="${item.id}" aria-label="Add checklist step"`,'rd-icon-button')}</div></div><label class="rd-field rd-note-field"><span>My note</span><textarea data-rd-field="notes" data-id="${item.id}" aria-label="My assignment note" maxlength="20000" rows="3" placeholder="An idea, a reminder, a question for class…">${E(l.notes||'')}</textarea><small data-rd-note-status role="status">${E(c.noteStatus)}</small></label></section>`;}
  function personalReader(item){
   const source=root.ReservePersonalWork?.safeSource(item.source),l=local[item.id]||{};
   let due='';
   if(item.dueAt){
     const parts=new Intl.DateTimeFormat('en-CA',{
       timeZone:c.s.timeZone||'America/New_York',
       year:'numeric',
       month:'2-digit',
       day:'2-digit',
       hour:'2-digit',
       minute:'2-digit',
       hourCycle:'h23'
     }).formatToParts(new Date(item.dueAt)),
       v=Object.fromEntries(parts.map(p=>[p.type,p.value]));
     due=`${v.year}-${v.month}-${v.day}T${v.hour}:${v.minute}`;
   }
   return `<aside data-rd-key="reader" class="rd-reader rd-personal-reader" data-id="${E(item.id)}" aria-labelledby="rd-reader-title" style="${tone(item.color||'#69758b')}">${readerTop(c.courseMap.get(String(item.courseId)),item,'<small> · Personal reminder</small>')}<div class="rd-reader-content" data-rd-key="reader-content"><h2 id="rd-reader-title" tabindex="-1">${E(item.name)}</h2><p class="rd-reader-facts"><span${item.dueAt?` data-tone="${dueTone(item)}"`:''}>${item.dueAt?E(dueLong(item)):'No deadline set'}</span><span>${complete(item)?'Done in my plan':'Saved in your personal plan'}</span></p>${planUI&&!complete(item)?`<div class="rd-reader-actions rd-personal-plan-day">${dayButton(item)}</div>`:''}${source?`<a class="rd-capture-source" href="${E(source.url)}" target="_blank" rel="noopener noreferrer">${icon('external')}<span><small>Original ${E(source.kind.replace('-',' '))}</small><strong>${E(source.title)}</strong></span></a>`:''}<details class="rd-reminder-edit" data-rd-section="edit-${E(item.id)}"><summary>Edit reminder</summary><label class="rd-field"><span>Title</span><input type="text" maxlength="200" data-rd-field="personal-name" data-id="${E(item.id)}" aria-label="Reminder title" value="${E(item.name)}"></label><label class="rd-field"><span>Optional deadline · ${E(c.s.timeZone||'America/New_York')}</span><input type="datetime-local" data-rd-field="personal-due" data-id="${E(item.id)}" aria-label="Reminder deadline" value="${E(due)}"></label></details><div class="rd-reader-body" data-rd-key="reader-body">${plan(item)}</div></div></aside>`;
  }
  // The reader's top row: the course drawing and short name, the teacher, and two quiet circles
  // (a new tab for the original, and × back to the list where the list and reader share a column).
  function readerTop(course,item,extra='',href=''){return `<header class="rd-reader-heading" data-rd-key="reader-heading" data-arrange-head="reader"><p class="rd-reader-course" title="${E(full(course||{})||item.courseName||'')}">${mini(course,'reader')}<span>${unbreak(E(short(course)||item.courseName||'Personal'))}</span>${extra}</p>${item&&!item.personal?root.ReserveGradeImpact?.door?.(c,item,{E})||'':''}<div class="rd-reader-tools">${layoutTools('reader')}${href?`<a class="rd-icon-button rd-reader-open" href="${E(href)}" target="_blank" rel="noopener noreferrer" aria-label="Open the original in a new tab" title="Open the original in a new tab">${icon('external')}</a>`:''}${action('close-preview',icon('close'),'aria-label="Back to work list" title="Back to work list"','rd-icon-button rd-reader-back')}</div></header>`;}
  // "Due today at 11:59 PM"; overdue work keeps its date ("Overdue · Sep 29, 3:59 PM").
  function dueLong(item){
    const text=dueText(item,c),m=/^(Today|Tomorrow) · (.+)$/.exec(text);
    if(m)return `Due ${m[1].toLowerCase()} at ${m[2]}`;
    const d=/^(\w{3} \d+(?:, \d{4})?) · (.+)$/.exec(text);
    return d?`Due ${d[1]} at ${d[2]}`:text;
  }
  // "Updated yesterday" / "Updated Sep 12", when Canvas gives a date.
  function updated(value){
    const ms=Date.parse(value||'');
    if(!Number.isFinite(ms)||ms>c.now+60000)return '';
    const days=daysFrom(dayKey(value,c.s.timeZone));
    return days===0?'Updated today':days===-1?'Updated yesterday':`Updated ${formatDate(value,c.s.timeZone,{month:'short',day:'numeric'})}`;
  }
  function reader(){
    const item=c.selected;
    if(item?.personal)return personalReader(item);
    if(!item)return '';
    const course=c.courseMap.get(String(item.courseId))||{},
      l=local[item.id]||{},
      content=c.readerContent||{html:'',links:[]},
      steps=(l.checklist||[]).length,
      link=assignmentLink(item),
      changed=updated(item.updatedAt),
      points=(item.rubric||[]).reduce((sum,r)=>sum+(Number(r.points)||0),0),
      planned=l.plannedDate===today;
    const acts=`<div class="rd-reader-actions"><a class="rd-button rd-button--primary" href="${E(link)}">${l.progress==='done'&&!complete(item)?online(item)?'Open Canvas to submit':'Check completion in Canvas':'Open in Canvas'} ${icon('external')}</a>${enabled('ai')&&enabled('tools')?action('help-this','Help with this',`data-id="${E(item.id)}"`,'rd-button'):''}${checkButton(item,true)}${root.ReserveToolHandIn?.markDone?.(item,{E,action,local,complete,place:'reader'})||''}${bookmarkButton(item,true)}${planUI?dayButton(item).replace('class="rd-plan-daybtn"','class="rd-button rd-plan-daybtn"'):action('schedule',icon(planned?'check':'plus')+(planned?'In today’s plan':'Plan for today'),`data-id="${item.id}" data-day="${today}" aria-pressed="${planned}"`,'rd-button rd-plan-today')}</div>`;
    return `<aside data-rd-key="reader" class="rd-reader" data-id="${item.id}" aria-labelledby="rd-reader-title" style="${tone(course.color||'#69758b')}">${readerTop(course,item,detail(course)?`<small> · ${E(detail(course))}</small>`:'',link)}<div class="rd-reader-content" data-rd-key="reader-content"><h2 id="rd-reader-title" tabindex="-1">${E(item.name)}</h2>${studySlot(item)}<p class="rd-reader-facts"><span data-tone="${dueTone(item)}">${E(dueLong(item))}</span>${Number.isFinite(item.points)?c.s.showGrades===true&&item.score!==null&&Number.isFinite(item.score)?`<span class="rd-reader-score">${E(item.score)} / ${E(item.points)} points</span>`:`<span>${E(item.points)} points</span>`:''}${lateLine(item)}${(status=>`<span data-tone="${stateTone(status)}">${E(status)}</span>`)(item.state==='excused'?'Excused':item.redoRequested?'Resubmission requested':item.missing?'Marked missing in Canvas':complete(item)?item.state==='graded'?'Graded':'Submitted':item.state==='unknown'?'Check submission in Canvas':openHalf(item)||'Not submitted')}${root.ReserveToolHandIn?.tag?.(item,{E,local,complete,place:'reader'})||''}</p>${acts}<div class="rd-reader-sections"><div class="rd-reader-tabs" data-rd-key="reader-tabs" role="group" aria-label="Assignment preview sections">${action('reader-tab','Instructions',`data-tab="details" aria-pressed="${c.readerTab==='details'}"`,'rd-reader-tab')}${action('reader-tab',`My plan${steps?` <span class="rd-n">${steps} step${steps===1?'':'s'}</span>`:''}`,`data-tab="plan" aria-pressed="${c.readerTab==='plan'}"`,'rd-reader-tab')}</div>${changed?`<small>${E(changed)}</small>`:''}</div><div class="rd-reader-body" data-rd-key="reader-body">${c.readerTab==='plan'?plan(item):`${content.links.length?`<section class="rd-resources"><h3>Linked materials <span>${content.links.length}</span></h3>${content.links.map(link=>`<a href="${E(link.url)}" target="_blank" rel="noopener noreferrer"${linkedPDF(link)}>${icon('folder')}<span>${E(link.label)}</span>${icon('external')}</a>`).join('')}</section>`:''}<section class="rd-instructions" aria-label="Teacher instructions"><div class="rd-rich-text">${content.html.trim()||(content.links.length?'<p>Open the linked material to continue.</p>':item.slim?'<p>Open the original to read the instructions.</p>':'<p>No instructions were included. Check the teacher’s course information or open the original.</p>')}</div></section>${item.rubric?.length?`<details class="rd-rubric" data-rd-section="rubric"><summary>${icon('chevron')}<span>Grading rubric</span><small> · ${item.rubric.length} criteri${item.rubric.length===1?'on':'a'}${points?` · ${E(points)} points`:''}</small></summary>${item.rubric.map(r=>`<div><strong>${E(r.description)}</strong><span>${E(r.points??'—')} pts</span><p>${E(r.long_description||'')}</p></div>`).join('')}</details>`:''}`}</div></div></aside>`;
  }
  function grades(){return `<section class="rd-grades" data-rd-key="recent-grades" aria-label="Recent scored work"><div class="rd-section-heading"><h2>Recent scored work</h2>${action('grades','All grades '+icon('arrow'),'','rd-text-button')}</div><div class="rd-grade-results">${insights.recentGrades.map(item=>`<a href="${E(assignmentLink(item))}" class="rd-grade-result"><span>${unbreak(E(short(c.courseMap.get(String(item.courseId)))||item.courseName))}</span><strong>${E(item.name)}</strong><b>${E(item.score)}${Number.isFinite(item.points)?` <small>/ ${E(item.points)}</small>`:''}</b></a>`).join('')||'<p class="rd-muted">Scored assignments will appear when Canvas returns them.</p>'}</div></section>`;}
  const alerts=insights.ready.length?`<div class="rd-ready-note" data-rd-key="ready">${icon('upload')}<span>${insights.ready.length} assignment${insights.ready.length===1?' is':'s are'} done in your plan; completion still needs to be checked.</span>${action('view','Review',`data-mode="ready"`,'rd-text-button')}</div>`:'';
  // The most urgent counts sit beside the heading; each opens its own view.
  function lateLine(item){
    const v=!complete(item)&&item.state!=='excused'?c.lateCost:null;
    if(!v)return '';
    if(v.clean)return '<span>Earlier late work here had no automatic penalty</span>';
    return `<span data-tone="warn">Late cost now: about ${E(v.percent)}% off, best ${E(v.best)} / ${E(v.points)}${v.nextAt?`, ${E(v.nextPercent)}% off after ${E(formatDate(v.nextAt,c.s.timeZone,{weekday:'short',hour:'numeric',minute:'2-digit'}))}`:''}</span>`;
  }
  // (4.2: each chip is the one chip component of home-bits.js, a kraft punched tag with its kind's art slot)
  function glance(){
    const g=c.glance||{},
      chips=[['new','success',c.newCount,'New'],['overdue','danger',g.overdue,'Overdue'],['today','warn',g.today,'Due today'],['tomorrow','info',g.tomorrow,'Tomorrow']].filter(chip=>chip[2]>0);
    return chips.length?`<span class="rd-glance" data-rd-key="glance" role="group" aria-label="At a glance">${chips.map(([mode,tone,count,label])=>action('glance',`<span>${label}</span><b>${count}</b>`,`data-mode="${mode}" data-tone="${tone}" aria-pressed="${state.mode===mode&&!state.day}"${Bits()?.chipAttrs(mode)||''}`,Bits()?'rd-glance-chip rd-bit-chip':'rd-glance-chip')).join('')}</span>`:'';
  }
  // All courses opens with a greeting by the time of day in the student's time zone
  // (Make it yours: Greeting off keeps "Your work"). The first name comes from Canvas.
  // 4.2: a table of variants by the time of day and the day's situation (home-bits.js GREETINGS), one
  // line per visit (the heading cache keeps it), each variant naming its art slot. The situation is the chips' own counts.
  function greetingPick(memo){
    if(c.s.greeting==='off')return null;
    const B=Bits();
    if(!B)return null;
    const g=c.glance||{};
    return B.greeting({
      now:c.now,
      timeZone:c.s.timeZone,
      name:String(c.user?.short_name||c.user?.name||''),
      situation:{overdue:g.overdue||0,today:g.today||0,slipped:g.slipped||0,testTomorrow:g.testTomorrow||0,unsure:c.unsure?.size||0},
      memo
    });
  }
  // "/" searches this list; the hint on focus points to Tools for everything else.
  // The field is rendered twice with the same controls: in the command bar (on Assignments; hidden on the
  // other workspaces) and in the heading. refresh.css shows exactly one of them (--rd-search-at): the command
  // bar's where the bar has room (a 1240px window, 1720px with the Tools dock open), so the heading is left to
  // the title and the course's banner; the heading's on tablets, phones and beside the open dock. Either way
  // it comes where it stands in the reading order, and "/" focuses the one on screen (dashboard.js).
  const mod=/Mac|iPhone|iPad/.test(root.navigator?.platform||'')?'⌘':'Ctrl';
  function searchField(bar){const hint=bar?'rd-bar-search-hint':'rd-search-hint';return `<label class="rd-search rd-work-search${bar?' rd-bar-search':''}"${bar&&(c.workspace||'work')!=='work'?' hidden':''}>${icon('search')}<span class="rd-sr-only">Search courses and assignments</span><input type="search" data-rd-field="query" placeholder="Find work" value="${E(state.query)}" autocomplete="off" aria-keyshortcuts="/" aria-describedby="${hint}"><kbd aria-hidden="true">/</kbd><small class="rd-search-hint${enabled('tools')?'':' rd-sr-only'}" id="${hint}" aria-hidden="true">${enabled('tools')?`<kbd>${mod} K</kbd> searches everything`:'Search this assignment list'}</small></label>`;}
  const search=searchField(false);
  // A selected course tints the heading (--rd-course) and adds its teacher or cohort line.
  // The heading-art frame is always the first child (empty for All courses), so sibling positions never shift for patchUI.
  // A course fills it with its whole wide scene (data-place="heading"), which refresh.css stands at the right, like
  // the Materials and Course hub banners: beside the title block and the filters row below it where the work area
  // has room, beside the title block alone where it has less, and nowhere while the heading holds the search.
  // The course's Canvas pages sit quietly after the detail line (they used to grow the rail row).
  // Each part of the line (teacher, date, each link) wraps whole; refresh.css draws the dots after them.
  // The course name as artwork (2.17): where the course's subject has a title piece and its title is the name the
  // piece spells (course-art.js titled(): never a renamed course), the piece stands at the band's left, as tall as
  // the band, and the detail line and chips sit under its floor (refresh.css 4.2). Its frame is the heading's last
  // child and the h1 stays in the page, hidden only visually and only where the piece shows.
  // All courses keeps its time-based greeting unless the student explicitly supplies overview title artwork.
  function headingLinks(course){
    const href=(globalThis.ReserveSite.origin()+"/courses/")+course.id;
    return `<span class="rd-heading-links"><a class="rd-course-cover" href="${href}" title="${E(course.name)} in Canvas">Canvas home <span aria-hidden="true">↗</span></a><span aria-hidden="true"> · </span><a href="${href}/modules">Modules</a><span aria-hidden="true"> · </span><a href="${href}/assignments">Assignments</a></span>`;
  }
  function heading(){
   const course=state.courseId==='all'?null:c.courseMap.get(state.courseId)||null,line=detail(course),greet=course?null:greetingPick(headingCache),hello=greet?.text||'';
   // A greeting variant whose art slot holds a drawing shows it in place of the All courses scene (a banner the student
   // chose for All courses still wins); an empty slot keeps the All courses scene, the greeting's drawing today.
   const greetArt=greet&&enabled('course-art')&&art&&!overviewArt.artPrefs?.bannerArt&&Bits()?.scene(greet.slot,{place:'heading'})||'';
   const date=E(formatDate(c.now,c.s.timeZone,{weekday:'long',month:'short',day:'numeric'})),filter=workCourseFilter(),chips=glance();
   // Only heading inputs participate: changing a tab, a widget or arrangement does
   // not regenerate/parse the artwork. Date, greeting, course and appearance do.
   // Search and the at-a-glance chips are live controls: they ride along inside the
   // placeholder and are patched alone (dashboard.js), so typing never restarts the art.
   const signature=JSON.stringify([state.courseId,course||overviewArt,c.theme,c.accent,
    ['graphicsPlan','nightArt','bannerSize','font','textSize','density','motion','livingArt','pageTint','surfaceStyle'].map(key=>c.s[key]),line,hello,greetArt?greet.slot:'',date,filter]);
   const unchanged=headingCache?.signature===signature;
   if(headingCache&&!unchanged){headingCache.signature=signature;headingCache.revision=(headingCache.revision||0)+1;}
   const key=headingCache?`heading-${headingCache.revision}`:'heading';
   if(reuseHeading&&unchanged)return `<div class="rd-workspace-heading" data-rd-key="${key}" data-rd-preserve-heading>${chips}${search}</div>`;
   const overviewTitle=overviewArt.artPrefs?.titleArt||(overviewArt.artPrefs?.bannerArt&&overviewArt.artPrefs?.titlePlacement==='banner'),
     nameArt=course||(overviewTitle?overviewArt:null),
     named=nameArt&&art?.titleFrame?art.titleFrame(nameArt,{place:'heading'}):'';
   // "Use your own banner" on the banner itself (4.2): a picture, GIF or short video for this banner (this
   // course's, or All courses'), the same upload as Make it yours > Courses > Course artwork > Banner, where its framing is.
   // It is not part of the course heading (that holds the course's name and its pieces, the title piece last): it follows the
   // heading in the row and customize.css sets it on the banner's corner.
   const ownBanner=enabled('customization')&&enabled('course-art')&&c.s.graphicsPlan?.panorama!=='off'&&root.ReserveMediaFrame?
     `<label class="rd-banner-own" title="Use your own banner">${root.ReserveAddonsArt?.icons?.art?`<span class="rd-banner-own-art" aria-hidden="true">${root.ReserveAddonsArt.icons.art}</span>`:''}<span class="rd-banner-own-name">Your banner</span><input type="file" class="rd-sr-only" accept="image/svg+xml,.svg,image/png,image/jpeg,image/webp,image/avif,image/gif,video/mp4,video/webm,.png,.jpg,.jpeg,.webp,.avif,.gif,.mp4,.webm" data-rd-field="art-upload" data-kind="banner" data-id="${E(course?course.id:'all')}" aria-label="Use your own banner ${course?'for '+E(short(course)):'for All courses'}"></label>`:
     '';
   return `<div class="rd-workspace-heading" data-rd-key="${key}"${course?` style="${tone(course.color)}"`:''}><div class="rd-course-heading"${named?` data-titled="true" style="${art.titleStyle?.(nameArt)||''}"`:''}><span class="rd-heading-art" aria-hidden="true">${c.s.graphicsPlan?.panorama==='off'?'':greetArt||scene(course||overviewArt,'heading')}</span><h1${course?` title="${E(full(course))}"`:greet?` data-greet="${greet.id}"`:''}${!course&&hello?` style="--rd-chars:${[...hello].length}"`:''}>${course?unbreak(E(short(course))):hello?`${E(hello)}<span class="rd-sr-only"> — your work</span>`:'Your work'}</h1>${filter}<p>${line?`<span class="rd-heading-detail">${E(line)}</span><span aria-hidden="true"> · </span>`:''}<span class="rd-heading-date">${date}</span>${course?`<span aria-hidden="true"> · </span>${headingLinks(course)}`:''}${chips}</p>${named}</div>${search}${ownBanner}</div>`;
  }
  // These controls belong to pane headers. Teacher links and selected text remain untouched.
  function layoutTools(key){return enabled('arrange')?root.ReserveWorkspaceArrange?.controls(key)||'':'';}
  // Edit Home, Undo move and Show course information (4.2): not text links any more but drawn controls, a
  // drawing and a name like the top bar's Focus room and Tools, each drawing an art slot of home-bits.js (empty: an existing
  // drawing). Undo move is an arrow, the top bar's refresh drawing's upper arrow turned back, and is there only while a move
  // can be undone. The words stay word for word (Biscuit names each control by its label).
  const bitSVG=svg=>svg?svg.replace(/^<svg\b/,'<svg class="rd-bit-art rd-bit-paper" aria-hidden="true" focusable="false"'):'';
  function bitDrawing(name){const B=Bits();
   if(name==='edit')return B?.icon('ctl-edit-home')||bitSVG(root.ReserveAddonsArt?.icons?.arrange);
   if(name==='undo')return B?.icon('ctl-undo-move')||`<svg class="rd-bit-art" viewBox="0 0 40 40" aria-hidden="true" focusable="false"><g transform="translate(20 20) scale(-1.5 1.5) translate(-20 -14.2)">${TB.refresh.match(/^(?:<path\b[^>]*\/>){2}/)?.[0]||''}</g></svg>`;
   return B?.icon('ctl-show-info')||String(root.ReserveWidgets?.glyph?.('context')||'').replace('class="rd-widget-glyph"','class="rd-bit-art rd-bit-glyph"');}
  const drawn=(html,word,name)=>html?html.replace(`>${word}</button>`,`>${bitDrawing(name)}<span>${word}</span></button>`):'';
  function arrangeGuide(){const edit=enabled('planner')&&root.ReserveWidgets,word=c.boardEditing?'Done editing':'Edit Home';
   if(!enabled('arrange'))return edit?drawn(action('board-edit',c.boardEditing?'Done editing':'Edit Home','','rd-text-button rd-bit-ctl'),word,'edit'):'';
   return `<div class="rd-arrange-guide" data-rd-key="arrange-guide" data-open="${!!c.arrangeOpen}"><span id="rd-move-help" class="rd-sr-only">Hold a heading or course to move it. Move across another panel to swap; move to its top or bottom to stack. Space on a heading grip, or Alt+Space on a course, picks it up. Arrows choose a place. Tab chooses another panel. Enter places; Escape cancels. Shift with the left or right arrow on a grip makes the module narrower or wider; its right edge or corner can be pulled too.</span><div>${edit?drawn(action('board-edit',c.boardEditing?'Done editing':'Edit Home',`aria-pressed="${!!c.boardEditing}"`,'rd-text-button rd-board-edit rd-bit-ctl'),word,'edit'):''}${c.hasLayoutUndo?drawn(action('arrange-undo','Undo move','','rd-text-button rd-bit-ctl rd-bit-undo'),'Undo move','undo'):''}${c.s.showCourseInformation===false&&enabled('course-hub')?drawn(action('arrange-restore','Show course information','','rd-text-button rd-bit-ctl'),'Show course information','info'):''}</div></div>`;}
  // Keep the private assignment selection and reader intact in every arrangement.
  function desk(){
    const visible=enabled('course-hub')&&c.s.showCourseInformation!==false;
    const blocks={
      context:`<div class="rd-course-information${visible?'':' rd-arrange-placeholder'}" data-rd-key="course-information" data-arrange-key="context" aria-label="Course information">${!visible||!c.deckHeader?`<div class="rd-arrange-heading" data-arrange-head="context"><h2>Course information</h2>${layoutTools('context')}</div>`:''}${visible?`${c.deckHeader||''}${c.deckContent||`<section class="rd-deck-section rd-deck-empty"><p>Pick a course to see its updates here.</p></section>`}`:`<div class="rd-arrange-empty"><p>Course information is hidden for focus.</p>${action('arrange-restore','Restore course information','','rd-button')}</div>`}</div>`,
      work:`<div class="rd-work-column" data-rd-key="work-column" data-arrange-key="work">${alerts}${work()}</div>`,
      reader:`<div class="rd-information" data-rd-key="information" data-arrange-key="reader" aria-label="Assignment instructions">${c.selected?reader():`<section class="rd-assignment-empty"><div class="rd-arrange-heading" data-arrange-head="reader"><h2>Assignment details</h2>${layoutTools('reader')}</div><p>Choose an assignment to read its instructions here.</p></section>`}</div>`
    };
    if(c.workPage==='assignments')return `<div class="rd-main rd-desk" data-rd-key="main">${blocks.work}${blocks.reader}</div>`;
    const A=root.ReserveWorkspaceArrange,
      order=(A?.drawn&&A.leaves?A.leaves(A.drawn(c.s)):A?.snapshot?.(c.s)?.order)||[...(c.s.showHelp!==false?["help"]:[]),"context","work","reader"],
      modules=enabled('planner')&&root.ReserveWidgets;
    // Help (the daily AI help band) is one of the modules: the band draws itself into this host (study-band.js), with the
    // module's grip, size-and-place menu and remove button in its own bar. Only with Your AI added (as before).
    if(enabled('ai')&&c.s.showHelp!==false)blocks.help='<div class="ch-band-host rd-help-module" data-rd-key="help-band" data-help-band data-arrange-key="help" aria-label="Help"></div>';
    // Modules a student added sit in the same desk and are moved the same way.
    for(const key of order)if(!blocks[key]&&modules&&key!=='help')blocks[key]=modules.render(key,c,h);
    return `${c.boardEditing&&modules?modules.gallery(c,h):''}<div class="rd-main rd-desk" data-rd-key="main">${order.filter(key=>blocks[key]&&(key!=="context"||enabled('course-hub')&&(visible||c.arrangeOpen))).map(key=>blocks[key]).join("")}</div>`;
  }
  // The rail is always rendered: with "Course sidebar" off it still serves as the phone drawer (refresh.css).
  return `${toolbar()}${cornerButton()}${customization()}${c.warning||''}<div class="rd-shell">${enabled('course-art')&&root.ReserveMediaFrame&&(c.courseMap.get(state.courseId)?.artPrefs?.backgroundArt||c.s.overviewArt?.backgroundArt||c.s.themeArt?.backgroundArt)?root.ReserveMediaFrame.render(c.courseMap.get(state.courseId)?.artPrefs?.backgroundArt||c.s.overviewArt?.backgroundArt||c.s.themeArt.backgroundArt,{kind:'background',className:'ch-frame-background'}):''}${c.s.courseNavigation==='topbar'?heading():''}${courses()}<main class="rd-workspace" role="tabpanel" id="rd-workspace-panel" aria-labelledby="rd-tab-${tabHere}"${state.courseId!=='all'&&c.courseMap.get(state.courseId)?` style="${tone(c.courseMap.get(state.courseId).color)}"`:''}>${c.s.courseNavigation==='topbar'?'':heading()}${machineNotice()}${c.workspace&&c.workspace!=='work'?`<div class="rd-selection-other">${selectionBar()}</div>`:''}${c.workspace==='plan'&&root.ReservePlannerUI?root.ReservePlannerUI.render(c,h,c.planUI):c.workspace==='review'?c.reviewDeckHTML||'':c.workspace==='grades'?`<label class="rd-mobile-course rd-field"><span>Course</span><select data-rd-field="course" aria-label="Grades course"><option value="all">All courses</option>${c.courses.map(course=>`<option value="${E(course.id)}" ${state.courseId===course.id?'selected':''}>${E(option(course))}</option>`).join('')}</select></label>`+(root.ReserveGradesView||Grades).render(c,h):['hub','inbox'].includes(c.workspace)?`${c.workspace==='hub'?`${courseFilter()}`:''}${c.hubContent||''}`:c.workspace==='materials'?`${courseFilter()}${c.materialLibrary||'<p>Choose a course to browse its materials.</p>'}`:`<div class="rd-selection-other rd-selection-float" data-rd-key="selection-float">${selectionBar('-float')}</div><div class="rd-desk-toolbar" data-rd-key="desk-toolbar">${c.s.showBookmarks!==false?bookmarks():''}${filters()}${week()}<div class="rd-selection-slot" data-rd-key="selection-slot">${selectionBar()}</div>${arrangeGuide()}</div>${desk()}${c.s.showGrades===true&&c.s.showRecentGrades!==false?grades():''}`}</main></div><footer class="rd-status"><span role="status"${/^Updated (?!just now)/.test(c.status||'')?' aria-live="off"':''}>${E(c.status)}</span><span>Check course home and messages for work outside assignments.</span></footer><div class="rd-sr-only" aria-live="polite" data-rd-list-live>${!c.workspace||c.workspace==='work'?(n=>`${n} item${n===1?'':'s'} shown.`)((state.mode==='planned'&&homePlan()?planOpen():null)??c.filtered.items.length):''}</div>`;

 }
 // The change note (it replaces the "6 archived in Canvas Harness / Undo" pill: one button to click and undo a change was
 // too simple). One drawn slip for every change Canvas Harness
 // makes to the list on the student's word (Archive, Mark done): what changed, each thing with its course and day so it
 // can be checked, Put back for one, Undo all for every one. dashboard.js owns its node (an overlay at the dashboard's
 // root) and its timing; this only draws it. Undo all comes first in the tab order (it is drawn last on the slip).
 // (a step taken out of a task, a repeating task's day skipped: one, more, and the note's mark)
 const NOTE_WORDS={step:['Step taken out','Steps taken out','close'],skip:['Skipped','Skipped','calendar']};
 function noteHTML({entries=[],state='open',putBack=0,busy=false}={},{E,icon}){
  const n=entries.length,
    kinds=new Set(entries.map(x=>x.kind)),
    done=kinds.size===1&&kinds.has('done'),
    planned=kinds.size===1&&kinds.has('plan'),
    added=kinds.size===1&&kinds.has('add'),
    gone=kinds.size===1&&kinds.has('gone'),
    other=kinds.size===1&&NOTE_WORDS[entries[0].kind]||null,
    verb=kinds.size>1?(['plan','add','gone',...Object.keys(NOTE_WORDS)].some(k=>kinds.has(k))?'changed':'put away'):'archived';
  const names=entries.slice(0,3).map(x=>x.name).join(', ')+(n>3?`, and ${n-3} more`:'');
  const said=state==='done'?
    `Put back ${putBack} on your list`:
    other?(n===1?`${other[0]}: ${names}`:`${n} ${other[1].toLowerCase()}: ${names}`):gone?(n===1?`Deleted: ${names}`:`${n} deleted: ${names}`):added?(n===1?`Added: ${names}, ${entries[0].due||''}`:`${n} added: ${names}`):planned?(n===1?`Planned: ${names}`:`${n} planned: ${names}`):done?(n===1?`Marked done: ${names}`:`${n} marked done: ${names}`):`${n} ${verb} in Canvas Harness: ${names}`;
  const title=state==='done'?`<b class="rd-note-count">${putBack}</b> <span>back on your list</span>`:other?`<span>${other[n>1?1:0]}</span>${n>1?` <b class="rd-note-count">${n}</b>`:''}`:gone?`<span>Deleted</span>${n>1?` <b class="rd-note-count">${n}</b>`:''}`:added?`<span>Added</span>${n>1?` <b class="rd-note-count">${n}</b>`:''}`:planned?`<span>Planned</span>${n>1?` <b class="rd-note-count">${n}</b>`:''}`:done?`<span>Marked done</span>${n>1?` <b class="rd-note-count">${n}</b>`:''}`:`<b class="rd-note-count">${n}</b> <span>${verb}</span> <small>in Canvas Harness</small>`;
  // (folded with one thing: its name is on the line, as the Marked done toast had it)
  const one=state==='folded'&&n===1?` <span class="rd-note-one">${E(entries[0].name)}${added&&entries[0].due?` · ${E(entries[0].due)}`:''}</span>`:'';
  const mark=icon(state==='done'?'undo':other?other[2]:planned?'calendar':added?'plus':gone?'close':done?'check':'archive');
  const btn=(name,label,extra='',cls='')=>`<button type="button" class="${cls}" data-rd-action="${name}" ${extra}>${label}</button>`;
  // (one thing: its row needs no Put back of its own, the note's Undo is that)
  const row=x=>`<li class="rd-note-row" data-note-id="${E(x.id)}"${x.color?` style="--rd-note-c:${E(x.color)}"`:''}><span class="rd-note-what"><span class="rd-note-name">${E(x.name)}</span><span class="rd-note-meta">${x.course?`<span class="rd-note-course">${E(x.course)}</span>`:''}${x.due?`<span class="rd-note-day">${E(x.due)}</span>`:''}${kinds.size>1?`<span class="rd-note-kind">${x.kind==='done'?'Marked done':x.kind==='plan'?'Planned':x.kind==='add'?'Added':x.kind==='gone'?'Deleted':NOTE_WORDS[x.kind]?.[0]||'Archived'}</span>`:''}</span></span>${n<2?'':btn('note-undo',icon('undo')+'<span>Put back</span>',`data-id="${E(x.id)}" aria-label="Put back: ${E(x.name)}"${busy?' aria-disabled="true"':''}`,'rd-note-put')}</li>`;
  const acts=state==='done'?'':`<div class="rd-note-acts">${btn('selection-undo',icon('undo')+`<span>${n>1?'Undo all':'Undo'}</span>`,busy?'aria-disabled="true" aria-busy="true"':'','rd-button rd-button--primary rd-note-all')}${state==='folded'?btn('note-open',icon('chevron')+'<span>Show</span>','aria-expanded="false"','rd-note-open'):''}${btn('note-close',icon('close')+'<span>Close</span>','','rd-note-close')}</div>`;
  const list=state==='open'?`<ul class="rd-note-list" aria-label="${E(said)}">${entries.map(row).join('')}</ul>`:'';
  return {said,html:`<div class="rd-note-paper"><div class="rd-note-head"><span class="rd-note-mark" aria-hidden="true">${mark}</span><p class="rd-note-title">${title}${one}</p></div>${acts}${list}</div>`};
 }
 return {
   render,
   renderCustomization,
   bookmarkItems,
   deadlineTone,
   longWord,
   dueWords,
   plainExcerpt,
   workspaceEnabled,
   resolveWorkspace,
   noteHTML,
   drawing,
   dockWords,
   dockMore
 };
});
