/*! Canvas Harness · What's new since you last looked: the record kept on this device, the toolbar button and its panel. */
// record(): after each Canvas refresh (session.js), one look compared with the last one (whatsnew-model.js), kept in two
// passes: the snapshot at once, then what the extra reads found. Besides the refresh's own snapshot it reads, as the student, only: Canvas's announcement list (one read for every course), and at
// most every 30 minutes each course's folders and the student's own submissions with their comments (a course whose work was
// just graded at once). Canvas counts a look at a course's file list as "Course Files" viewed, one at its folders not. The
// folders say how many files each holds, so the newest files are asked for only when that changed, and else once a day (a file
// put in another's place changes no number). Every read is a GET: nothing is marked read or done, nothing is written there.
// Grades are never kept here: a graded row says only "Graded"; the score is read from the page's own data when the
// student presses Score (or shown as the page shows grades when Show grades is on).
// create(): the sheet behind the bar's What's new button (dashboard-view.js draws the button). It holds what is new, course by
// course, a moved due date among it, and under that the moved dates already seen, until their new day has passed.
(function(root){'use strict';
 const need=name=>typeof module==='object'&&module.exports?require(name):null;
 const M=root.ReserveWhatsNewModel||need('./whatsnew-model.js');
 const deadlines=()=>root.ReserveDeadlineModel||(typeof module==='object'&&module.exports?need('./deadline-model.js'):null);
 const EVERY=30*60000,DAY=24*60*60000,FILES=10;
 // (part of Deadline changes: one switch, one button)
 const enabled=()=>!root.ReserveFeatures||!!root.ReserveFeatures.enabled('deadline-changes');
 const keyOf=owner=>'reserve:v1:'+owner.origin+':'+owner.accountId+':whatsnew';
 const stopped=error=>error?.code==='cancelled'||error?.code==='auth';
 const queues=new Map();
 function lock(key,fn){
  const locks=root.ReserveSite?.locks?.(root.navigator)??root.navigator?.locks;if(locks)return locks.request(key,fn);
  const run=(queues.get(key)||Promise.resolve()).catch(()=>{}).then(fn);
  queues.set(key,run);
  run.finally(()=>{if(queues.get(key)===run)queues.delete(key);}).catch(()=>{});
  return run;
 }
 // This device's storage (chrome.storage.local), or the one a test hands in.
 function local(adapter){
  if(adapter)return adapter;
  const area=root.chrome?.storage?.local;if(!area)return null;
  return {read:async key=>(await area.get(key))[key],write:(key,value)=>area.set({[key]:value}),remove:key=>area.remove(key),
   subscribe:(key,fn)=>{
     const on=(changes,where)=>{if(where==='local'&&changes[key])fn(changes[key].newValue);};
     root.chrome.storage.onChanged?.addListener(on);
     return()=>root.chrome.storage.onChanged?.removeListener(on);
   }};
 }
 const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 function change(io,key,fn){
   return lock(key,async()=>{
     const previous=await io.read(key),next=fn(previous);
     if(next===undefined)return previous;
     if(!same(previous,next))await io.write(key,next);
     return next;
   });
 }
 async function each(list,width,fn){
   let at=0;
   await Promise.all(Array.from({length:Math.min(width,list.length)},async()=>{while(at<list.length)await fn(list[at++]);}));
 }
 // The teacher's comments on each of the student's own submissions in one course, as Canvas lists them to the student.
 // A graded submission whose grade is still hidden (posted_at empty) says nothing: what the teacher holds back stays out.
 // `shared`: the keys (course:assignment) of group and peer-reviewed work, where only `staff` (course -> teacher ids) count.
 function teacherCounts(rows,courseId,self,{shared=null,staff=null}={}){
  const out={};
  for(const sub of Array.isArray(rows)?rows:[]){
   if(!sub||typeof sub!=='object'||!/^\d{1,20}$/.test(String(sub.assignment_id))||sub.user_id!=null&&String(sub.user_id)!==String(self))continue;
   if(Object.prototype.hasOwnProperty.call(sub,'posted_at')&&!sub.posted_at&&(sub.graded_at||String(sub.workflow_state)==='graded'))continue;
   const key=courseId+':'+sub.assignment_id;
   const n=M.teacherComments(
     {...sub,submission_comments:Array.isArray(sub.submission_comments)?sub.submission_comments.filter(c=>c&&c.draft!==true):sub.submission_comments},
     self,
     {shared:!!shared?.has?.(key),staff:staff?.get?.(String(courseId))||null});
   if(n!=null)out[key]=n;
  }
  return out;
 }
 // How many files each folder of a course holds for the student; '' where Canvas does not tell them.
 async function held(client,id,signal){
  try{return (await client.list('/api/v1/courses/'+id+'/folders?per_page=100',{signal})).map(f=>f.id+':'+f.files_count).sort().join();}
  catch(error){if(error?.code==='403'||error?.code==='404')return '';throw error;}
 }
 async function record(store,snapshot,{client,current=()=>true,signal,adapter,now=()=>Date.now(),every=EVERY}={}){
  const io=local(adapter);
  if(!M||!enabled()||!current()||!io||!store?.owner||!snapshot)return null;
  if(store.owner.origin!==snapshot.origin||String(store.owner.accountId)!==String(snapshot.user?.id))throw Error('These changes belong to another Canvas account.');
  const key=keyOf(store.owner),self=String(snapshot.user.id),look=M.fromSnapshot(snapshot);
  if(!look.at)return null;
  const failed=new Set(look.failed),ids=look.courses.map(c=>c.id).filter(id=>!failed.has(id));
  let before;try{before=await io.read(key);}catch{return null;}
  let since=null;try{since=M.clean(before).observedAt;}catch{}
  const fresh=M.needsFeedback(before,look,100),graded=new Set(fresh.map(w=>w.courseId));
  // First pass: the snapshot alone, kept at once (a page the student leaves a second later still keeps this look).
  const saved=await change(io,key,previous=>current()&&enabled()?M.observe(previous,look,now()):undefined);
  if(!client||!current())return saved;
  // Second pass, the same look: what the extra reads find.
  const more={...look,again:true,since,graded:fresh.map(w=>w.courseId+':'+w.id)};
  let asked=false,halt=false;
  let reads={};try{reads=await io.read(key+'-reads')||{};}catch{}
  // Announcements: one list for all the courses (ten to a read). Any read failing leaves them unknown for this look. Canvas
  // refuses the whole group when the student may not read those of one course in it: that group is asked once more course by
  // course, and a refused course is left out for a day (`shut`, the time of the refusal).
  const shut=Object.fromEntries(Object.entries(reads.shut||{}).filter(([,t])=>now()-Date.parse(t)<DAY)),refused=error=>error?.code==='403'||error?.code==='404';
  let learnt=false;
  const open=ids.filter(id=>!shut[id]);
  if(client.list&&open.length){
   const news=group=>{
     asked=true;
     return client.list('/api/v1/announcements?'+group.map(id=>'context_codes[]=course_'+id).join('&')+'&active_only=true&per_page=50',{signal});
   },close=id=>{shut[id]=new Date(now()).toISOString();learnt=true;};
   try{
    const rows=[];
    for(let i=0;i<open.length;i+=10){
     const group=open.slice(i,i+10);
     try{rows.push(...await news(group));}
     catch(error){
      if(!refused(error))throw error;
      if(group.length===1)close(group[0]);
      else for(const id of group)try{rows.push(...await news([id]));}catch(error){if(!refused(error))throw error;close(id);}
     }
    }
    if(open.some(id=>!shut[id])){more.announcements=M.announcementsFrom(rows,ids);more.unasked=ids.filter(id=>shut[id]);}
   }
   catch(error){if(stopped(error))return saved;}
  }
  if(!current())return saved;
  // Files and comments: every course at most every 30 minutes; a course with newly graded work at once (its comments).
  // (looked: what each course's folders held when its files were last read, and when that was)
  const due=!(now()-Date.parse(reads.at)<every),courses=ids.filter(id=>due||graded.has(id));
  const looked=Object.fromEntries(look.courses.filter(c=>reads.looked?.[c.id]).map(c=>[c.id,reads.looked[c.id]]));
  if(courses.length&&(client.readRecentFiles||client.readOwnSubmissions)){
   more.files={};more.feedback={};
   // Group and peer-reviewed work: its comments count only from the course's listed teachers, read once for every
   // course (the course list with include[]=teachers). Not read: those comments stay unknown.
   const shared=new Set(look.work.filter(w=>w.shared).map(w=>w.courseId+':'+w.id));let staff=null;
   if(client.readOwnSubmissions&&client.list&&look.work.some(w=>w.shared&&courses.includes(w.courseId))){
    try{
      asked=true;
      staff=M.staffFrom(await client.list('/api/v1/courses?enrollment_state=active&enrollment_type=student&include[]=teachers&per_page=100',{signal}),ids);
    }catch(error){if(stopped(error))return saved;}
   }
   await each(courses,2,async id=>{
    if(halt||signal?.aborted)return;
    if(due&&client.readRecentFiles){
      try{
        asked=true;
        const holds=await held(client,id,signal);
        if(looked[id]?.holds!==holds||!(now()-Date.parse(looked[id].at)<DAY)){
          const rows=await client.readRecentFiles(id,{signal,limit:FILES});
          more.files[id]={rows:M.filesFrom(rows),complete:Array.isArray(rows)&&rows.length<FILES};
          looked[id]={at:new Date(now()).toISOString(),holds};
        }
      }catch(error){if(stopped(error))halt=true;}
    }
    if(!halt&&client.readOwnSubmissions){
      try{
        asked=true;
        Object.assign(more.feedback,teacherCounts(await client.readOwnSubmissions(id,{signal}),id,self,{shared,staff}));
      }catch(error){if(stopped(error))halt=true;}
    }
   });
   if(halt||signal?.aborted||!current())return saved;
  }
  if(!asked)return saved;
  // The same account still signed in after the reads (they do not check it themselves).
  if(client.profile){try{const me=await client.profile({signal});if(String(me?.id)!==self)return saved;}catch{return saved;}}
  if(!current())return saved;
  const done=await change(io,key,previous=>current()&&enabled()?M.observe(previous,more,now()):undefined);
  // (stamped only once the second pass is kept: a page left before then reads them again next time)
  const read=due&&more.files;if(read||learnt)try{await io.write(key+'-reads',{at:read?new Date(now()).toISOString():reads.at,shut,looked});}catch{}
  return done;
 }

 // ---- drawings (house ink: .k outline, .h detail, flat washes set off the line) ----
 const ART={
  bar:'<path d="M11.2 11.2h18.6v23.2H11.2z" fill="#B9CCDB" class="w"/><path class="k" d="M9.4 10c6.4-.3 12.8-.3 19.2 0 .3 7.8.3 15.6 0 23.4-6.4.3-12.8.3-19.2 0-.3-7.8-.3-15.6 0-23.4z"/><path class="h" d="M12.8 16.8h9M12.8 21h12M12.8 25.2h7.6M12.8 29.4h10"/><g class="wn-spark"><path d="M30.2 3.6c.7 3.2 2 4.5 5.2 5.2-3.2.7-4.5 2-5.2 5.2-.7-3.2-2-4.5-5.2-5.2 3.2-.7 4.5-2 5.2-5.2z" fill="#E6C478"/><path class="k" d="M30.2 3.4c.6 3.2 2 4.6 5.4 5.3-3.3.6-4.7 2-5.4 5.4-.6-3.3-2-4.7-5.2-5.3 3.2-.7 4.6-2.1 5.2-5.4z"/></g>',
  graded:'<path d="M10.6 9.2h17.6v25.4H10.6z" fill="#FFFDF6"/><path class="k" d="M9.4 8.2c6.4-.3 12.8-.3 19.2 0 .3 8.7.3 17.4 0 26.1-6.4.3-12.8.3-19.2 0-.3-8.7-.3-17.4 0-26.1z"/><path class="h" d="M12.8 13.6h9M12.8 17.2h11M12.8 20.8h6.4"/><circle cx="27.8" cy="27" r="6.2" fill="#E6C478"/><path class="k" d="M27.9 20.6c3.5 0 6.2 2.9 6 6.4-.2 3.4-3 6.1-6.4 6-3.5-.2-6-3.1-5.8-6.4.2-3.3 2.9-6 6.2-6z"/><path class="k" d="M25 27.2l2 2.1 3.7-4.6"/>',
  comment:'<path d="M9.6 11h23.4v14.6H20.4l-5.4 4.8v-4.8H9.6z" fill="#B9CCDB" class="w"/><path class="k" d="M8 9.6c8-.3 16-.3 24 0 .3 5.1.3 10.3 0 15.4-3.9.2-7.9.2-11.8.1l-6.2 5.5.3-5.5c-2.1 0-4.2-.1-6.3-.1-.3-5.1-.3-10.3 0-15.4z"/><path class="h" d="M12.4 14.8h15.2M12.4 19.2h10"/>',
  announcement:'<path d="M11 11.6h20.2v21.6H11z" fill="#F2DC8E" class="w"/><path class="k" d="M9.4 10.4c6.8-.3 13.6-.3 20.4 0 .3 7.3.3 14.7 0 22-6.8.3-13.6.3-20.4 0-.3-7.3-.3-14.7 0-22z"/><path class="h" d="M13 17.6h13M13 21.6h13M13 25.6h8.4"/><circle cx="19.6" cy="10.6" r="2.7" fill="#DE9A7C"/><path class="k" d="M19.7 7.8c1.6 0 2.8 1.3 2.7 2.9-.1 1.5-1.3 2.7-2.9 2.6-1.5-.1-2.7-1.3-2.6-2.9.1-1.5 1.3-2.6 2.8-2.6z"/>',
  work:'<path d="M10.8 9.6h19.6v25.4H10.8z" fill="#ECC5A0" class="w"/><path class="k" d="M9.4 8.6c7-.3 14-.3 21 0 .3 8.8.3 17.6 0 26.4-7 .3-14 .3-21 0-.3-8.8-.3-17.6 0-26.4z"/><path class="h" d="M13 13.8h12.4M13 17.6h8.6"/><path class="k" d="M20.1 22.2c-.1 2.9-.1 5.8 0 8.8M15.6 26.7c3-.1 6-.1 9 0" style="stroke-width:1.9"/>',
  moved:'<path d="M8.8 12.4h23.6v5.2H8.8z" fill="#DE9A7C"/><path d="M8.8 17.6h23.6v15.6H8.8z" fill="#FFFDF6"/><path class="k" d="M7.6 11.4c8.3-.3 16.5-.3 24.8 0 .3 7.4.3 14.8 0 22.2-8.3.3-16.5.3-24.8 0-.3-7.4-.3-14.8 0-22.2z"/><path class="k" d="M7.8 17.4c8.1-.2 16.2-.2 24.4 0M13.6 8.4v5.2M26.4 8.4v5.2"/><path class="k" d="M12.2 25.8c4.6-.3 9.2-.3 14.4-.1M23 22l3.8 3.8-3.7 3.7"/>',
  file:'<path d="M11.6 9h12.6l6.4 6.4v19.8H11.6z" fill="#B9CCDB" class="w"/><path class="k" d="M10 8c4.6-.2 9.2-.2 13.8-.1l6.6 6.6c.2 6.6.2 13.2 0 19.8-6.8.3-13.6.3-20.4 0-.3-8.8-.3-17.5 0-26.3z"/><path class="k" d="M23.6 8.2c-.2 2.2-.2 4.4 0 6.6 2.2.1 4.4.1 6.6 0"/><path class="h" d="M13.8 20h12.4M13.8 24h12.4M13.8 28h8"/>',
  eye:'<path d="M6 20c3.6-5.6 8.4-8.4 14-8.4s10.4 2.8 14 8.4c-3.6 5.6-8.4 8.4-14 8.4S9.6 25.6 6 20z" fill="#FFFDF6"/><circle cx="20" cy="20" r="4.8" fill="#E6C478"/><path class="k" d="M5.6 20.2c3.8-5.8 8.6-8.8 14.4-8.8 5.8.1 10.6 3 14.4 8.6-3.8 5.8-8.6 8.8-14.4 8.8-5.8 0-10.6-3-14.4-8.6z"/><path class="k" d="M20.2 15.2c2.7 0 4.7 2.3 4.5 4.9-.2 2.6-2.3 4.5-4.9 4.4-2.6-.2-4.5-2.3-4.4-4.9.2-2.5 2.2-4.4 4.8-4.4z"/><circle class="d" cx="20" cy="20" r="1.5"/>',
  x:'<path class="k" d="M12.4 12.6c5.1 4.9 10.1 9.9 15 15.1M27.8 12.2c-5.1 5-10.1 10.1-15.3 15.5" style="stroke-width:2.4"/>',
  clear:'<path d="M8.6 26.4c5.8-.6 16.8-.6 23.6 0l-1.4 6.6c-7 .4-13.8.4-20.8 0z" fill="#ECC5A0" class="w"/><path class="k" d="M7.6 25.8c8.2-.3 16.4-.3 24.8 0l-1.6 7.6c-7.2.4-14.4.4-21.6 0z"/><path class="k" d="M9.6 15.4l4.2 4.4 8-9.6M17.6 18.2l1.6 1.6 11.8-13.4" style="stroke-width:1.9"/>',
  again:'<path class="k" d="M30.6 14.2c-2.6-3.9-6.2-5.8-10.7-5.7-6.6.2-11.4 5.1-11.4 11.6.1 6.6 5 11.3 11.6 11.4 5.3 0 9.4-2.7 11.2-7.6" style="stroke-width:2"/><path class="k" d="M31.4 7.4c.2 2.5.1 4.9-.4 7.3-2.4.3-4.8.3-7.2-.1" style="stroke-width:2"/>',
  undo:'<path class="k" d="M14.6 8.2c-2.8 2.2-5.4 4.6-7.8 7.3 2.5 2.6 5.2 5 8.1 7.2" style="stroke-width:2"/><path class="k" d="M7.4 15.6c5.6-.4 11.2-.5 16.8-.2 5.9.4 9.6 3.8 9.5 9-.1 5.4-3.8 8.7-9.8 8.9-2.8.1-5.6.1-8.4-.1" style="stroke-width:2"/>',
  empty:'<path d="M13.6 38.4h52.8l-4.8 13H18.4z" fill="#ECC5A0" class="w"/><path class="k" d="M11.4 36.8c19.1-.4 38.1-.4 57.2 0l-5.4 13.6c-15.5.5-31 .5-46.4 0z"/><path class="h" d="M17.6 43.2c15-.3 30-.3 45 0"/><path d="M27 12.6h24v22.6H27z" fill="#FFFDF6"/><path class="k" d="M25.6 11.6c9.3-.3 18.5-.3 27.8 0 .3 8 .3 16.1 0 24.1"/><path class="k" d="M25.6 11.6c-.3 8-.3 16.1 0 24.1"/><path class="h" d="M30 18h18M30 22.4h14"/><circle cx="54.6" cy="12.4" r="7" fill="#B7CBA5"/><path class="k" d="M54.8 5.2c4 0 7.1 3.3 6.9 7.3-.2 3.9-3.4 7-7.4 6.8-3.9-.2-6.9-3.5-6.7-7.4.2-3.8 3.4-6.8 7.2-6.7z"/><path class="k" d="M51.6 12.6l2.2 2.3 4.2-5.1" style="stroke-width:1.8"/>'
 };
 const STYLE=`
.rd .rd-deadline-trigger .wn-spark{transform-box:fill-box;transform-origin:50% 50%;transition:rotate 260ms var(--rd-fade,ease)}
.rd .rd-deadline-trigger:hover .wn-spark{rotate:24deg}
.rd .rd-utility-dialog.wn-dialog{inset:var(--desk-t,0px) var(--desk-r,0px) var(--desk-b,0px) var(--desk-l,0px);width:min(620px,calc(100vw - 32px - var(--desk-l,0px) - var(--desk-r,0px)));max-height:min(80vh,720px);padding:20px 22px 18px;border:2px solid color-mix(in srgb,var(--rd-ink) 60%,transparent);border-image:var(--rd-pen-line) 30 / 14px / 0 stretch;border-radius:14px;background:var(--rd-surface) padding-box;color:var(--rd-ink);box-shadow:none;filter:drop-shadow(6px 7px 0 rgb(43 42 39 / .16));overflow:auto;overscroll-behavior:contain}
.rd:not([data-theme-kit]) .wn-dialog{scrollbar-width:thin;scrollbar-color:color-mix(in srgb,var(--rd-ink) 26%,transparent) transparent}
.rd .wn-dialog::backdrop{background:rgb(20 20 19/.3)}
.rd .wn-dialog .wn-ic{width:18px;height:18px;flex:none;overflow:visible}
.rd .wn-dialog .wn-ic .k{fill:none;stroke:var(--rd-ink);stroke-width:1.5;stroke-linecap:round;stroke-linejoin:round}
.rd .wn-dialog .wn-ic .h{fill:none;stroke:var(--rd-ink);stroke-width:.9;stroke-linecap:round;opacity:.7}
.rd .wn-dialog .wn-ic .d{fill:var(--rd-ink)}
.rd[data-theme=dark] .wn-dialog .wn-ic .w{opacity:.82}
.rd .wn-dialog .wn-head{display:flex;align-items:center;gap:10px;margin:0 0 14px 2px}
.rd .wn-dialog .wn-head h2{margin:0;font:600 22px/1.25 var(--rd-display,Literata,Georgia,serif);letter-spacing:-.012em;color:var(--rd-ink);white-space:nowrap}
.rd .wn-dialog .wn-tag{display:inline-flex;align-items:center;height:22px;padding:0 9px;border-radius:4px;background:#B5532F;color:#FFFDF8;font:600 11.5px/1 var(--rd-ui-font,system-ui,sans-serif);letter-spacing:.02em;white-space:nowrap;rotate:-2.5deg;box-shadow:2px 2px 0 rgb(43 42 39 / .2)}
.rd .wn-dialog .wn-head-tools{display:flex;align-items:center;gap:2px;margin-left:auto}
.rd .wn-dialog .wn-tool{display:inline-flex;align-items:center;gap:5px;min-height:30px;padding:0 8px;border:0;border-radius:6px 9px 5px 8px;background:none;color:var(--rd-ink);font:500 12.5px/1 var(--rd-ui-font,system-ui,sans-serif);white-space:nowrap;cursor:pointer}
.rd .wn-dialog .wn-tool:not([aria-pressed=true]):hover{background:color-mix(in srgb,#F6DE9A 38%,transparent)}
.rd[data-theme=dark] .wn-dialog .wn-tool:not([aria-pressed=true]):hover{background:color-mix(in srgb,#F6DE9A 14%,transparent)}
.rd .wn-dialog .wn-tool[aria-pressed=true]{background:#A9522F;color:#FFF8EC}
.rd .wn-dialog .wn-tool[aria-pressed=true] .wn-ic .k{stroke:#FFF8EC}
.rd .wn-dialog .wn-tool[aria-pressed=true] .wn-ic .d{fill:#FFF8EC}
.rd .wn-dialog .wn-tool:disabled{opacity:.55;cursor:default}
.rd .wn-dialog .wn-course{margin:0 0 14px}
.rd .wn-dialog .wn-course:last-of-type{margin-bottom:2px}
.rd .wn-dialog .wn-course-head{display:flex;align-items:center;gap:8px;min-width:0;margin:0 0 7px 2px;font:600 13.5px/1.3 var(--rd-ui-font,system-ui,sans-serif);color:var(--rd-ink)}
.rd .wn-dialog .wn-course-head .rd-mini,.rd .wn-dialog .wn-course-head .ch-custom-icon,.rd .wn-dialog .wn-course-head .ch-frame-card{width:auto;height:24px;max-width:56px;flex:none}
.rd .wn-dialog .wn-course-name{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;padding:1px 5px;border-radius:2px 6px 3px 5px;background:color-mix(in srgb,var(--wn-course,#E6C478) 22%,transparent)}
.rd .wn-dialog .wn-course-head small{flex:none;font:600 12px/1 var(--rd-ui-font,system-ui,sans-serif);color:var(--rd-muted)}
.rd .wn-dialog .wn-rows{list-style:none;margin:0;padding:0;display:grid;gap:8px}
.rd .wn-dialog .wn-row{display:grid;grid-template-columns:28px minmax(0,1fr) auto;align-items:center;gap:4px 10px;margin:0;padding:8px 8px 8px 11px;border:2px solid color-mix(in srgb,var(--rd-ink) 30%,transparent);border-image:var(--rd-pen-soft) 30 / 11px / 0 stretch;border-radius:10px;background:var(--rd-surface) padding-box}
.rd .wn-dialog .wn-kind{display:grid;place-items:center}
.rd .wn-dialog .wn-kind .wn-ic{width:26px;height:26px}
.rd .wn-dialog .wn-main{min-width:0}
.rd .wn-dialog .wn-title{display:block;font:600 15px/1.3 var(--rd-display,Literata,Georgia,serif);color:var(--rd-ink);text-decoration:none;overflow-wrap:anywhere}
.rd .wn-dialog .wn-title:hover{text-decoration:underline;text-decoration-thickness:1px;text-underline-offset:3px}
.rd .wn-dialog .wn-meta{display:flex;flex-wrap:wrap;align-items:baseline;gap:1px 6px;margin:2px 0 0;font:450 12.5px/1.35 var(--rd-ui-font,system-ui,sans-serif);color:var(--rd-muted)}
.rd .wn-dialog .wn-meta>span+span::before{content:'·';margin-right:6px;color:var(--rd-faint,var(--rd-muted))}
.rd .wn-dialog .wn-word{font-weight:650;color:var(--rd-ink-2,var(--rd-ink))}
.rd .wn-dialog .wn-score{font-weight:700;color:var(--rd-ink);font-variant-numeric:lining-nums tabular-nums}
.rd .wn-dialog .wn-move{display:inline-flex;flex-wrap:wrap;align-items:center;gap:2px 8px}
.rd .wn-dialog .wn-from{text-decoration:line-through;text-decoration-color:color-mix(in srgb,var(--rd-muted) 75%,transparent)}
.rd .wn-dialog .wn-from[data-none]{text-decoration:none}
.rd .wn-dialog .wn-to{color:var(--rd-ink);font-weight:600}
.rd .wn-dialog .wn-to[data-none]{color:var(--rd-deadline-soon,#A9522F)}
.rd .wn-dialog .wn-arrow{flex: none; width: 26px; height: 12px; background: var(--rd-accent, #A9522F); -webkit-mask: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 52 24'%3E%3Cpath fill='none' stroke='%23000' stroke-width='3' stroke-linecap='round' stroke-linejoin='round' d='M3 13.4C14.2 11.7 27.8 12.8 45.6 11.7M36.8 4.6C40.6 7.9 44.2 10.3 47.6 11.8C44 13.9 40.4 16.7 37.6 20.2'/%3E%3C/svg%3E") center / 100% 100% no-repeat; mask: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 52 24'%3E%3Cpath fill='none' stroke='%23000' stroke-width='3' stroke-linecap='round' stroke-linejoin='round' d='M3 13.4C14.2 11.7 27.8 12.8 45.6 11.7M36.8 4.6C40.6 7.9 44.2 10.3 47.6 11.8C44 13.9 40.4 16.7 37.6 20.2'/%3E%3C/svg%3E") center / 100% 100% no-repeat;}
.rd .wn-dialog .wn-seen{margin:0}
.rd .wn-dialog .wn-seen .wn-row{border-color:transparent;border-image:none;padding-block:5px}
.rd .wn-dialog .wn-seen .wn-title{font-weight:500}
.rd .wn-dialog .wn-course+.wn-seen{margin-top:18px;padding-top:14px;border-top:1px dashed color-mix(in srgb,var(--rd-line,#c9beab) 80%,transparent)}
.rd .wn-dialog .wn-error{display:flex;flex-wrap:wrap;align-items:center;gap:6px 12px;margin:0 0 12px 2px;font:500 13.5px/1.4 var(--rd-ui-font,system-ui,sans-serif);color:var(--rd-ink)}
.rd .wn-dialog .wn-row-tools{display:flex;align-items:center;gap:0}
.rd .wn-dialog .wn-row-tools .wn-tool{padding:0 7px;font-size:12px}
.rd .wn-dialog .wn-empty{display:grid;justify-items:center;gap:6px;margin:6px 0 4px;padding:14px 0 10px;font:600 16px/1.3 var(--rd-display,Literata,Georgia,serif);color:var(--rd-ink)}
.rd .wn-dialog .wn-empty .wn-ic{width:104px;height:auto}
.rd .wn-dialog .wn-empty p{margin:0}
@media (max-width:640px){.rd .wn-dialog .wn-row{grid-template-columns:24px minmax(0,1fr)}.rd .wn-dialog .wn-row-tools{grid-column:2;justify-self:start;margin-left:-7px}.rd .wn-dialog .wn-head-tools .wn-tool>span{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}}
@media (prefers-reduced-motion:reduce){.rd .rd-deadline-trigger .wn-spark{transition:none}}
`;
 const WORDS={graded:'Graded',comment:'Comment',announcement:'Announcement',work:'New work',moved:'Moved',file:'File'};

 function create({container,store,getTimeZone=()=>undefined,adapter,onChange=()=>{}}={}){
  // (without this device's storage the moved dates still show: they come from the store)
  const io=local(adapter)||{read:async()=>undefined,write:async()=>{}};
  if(!M||!enabled()||!container||!store?.owner)return null;
  const doc=container.ownerDocument||root.document,off=new AbortController(),key=keyOf(store.owner);
  let dead=false,turn=0,loaded=false,data=M.empty(),history=[],error='',ctx=null,dialog=null,trigger=null,busy=false,taken=null;
  const peeked=new Set(),escape=v=>root.CSS?.escape?root.CSS.escape(v):String(v).replace(/["\\]/g,'\\$&');
  const listen=(node,type,fn)=>node.addEventListener(type,fn,{signal:off.signal});
  function node(tag,cls,text){const el=doc.createElement(tag);if(cls)el.className=cls;if(text!==undefined)el.textContent=text;return el;}
  function art(name,cls='wn-ic',box=name==='empty'?'0 0 80 56':'0 0 40 40'){
    const t=doc.createElement('template');
    t.innerHTML=`<svg class="${cls}" viewBox="${box}" aria-hidden="true" focusable="false">${ART[name]}</svg>`;
    return t.content.firstChild;
  }
  function tool(name,label,cls=''){const b=node('button','wn-tool'+(cls?' '+cls:''));b.type='button';b.append(art(name),node('span','',label));return b;}
  // One stylesheet, in the dashboard's own shadow root (or the page, outside one).
  const sheetRoot=container.getRootNode?.()?.host?container.getRootNode():doc.head;
  let sheet=sheetRoot?.querySelector?.('style[data-wn-style]');
  if(!sheet&&sheetRoot){sheet=node('style');sheet.dataset.wnStyle='';sheet.textContent=STYLE;sheetRoot.append(sheet);}
  const tz=()=>{try{return getTimeZone()||undefined;}catch{return undefined;}};
  const fmt=(d,opts)=>{
    try{return new Intl.DateTimeFormat(undefined,{timeZone:tz(),...opts}).format(d);}catch{return new Intl.DateTimeFormat(undefined,opts).format(d);}
  };
  const dayOf=d=>{try{return new Intl.DateTimeFormat('en-CA',{timeZone:tz(),year:'numeric',month:'2-digit',day:'2-digit'}).format(d);}catch{return d.toISOString().slice(0,10);}};
  function when(iso){
    const d=new Date(iso),now=new Date(),day=dayOf(d),time=fmt(d,{hour:'numeric',minute:'2-digit'});
    if(day===dayOf(now))return 'Today '+time;
    if(day===dayOf(new Date(now-864e5)))return 'Yesterday '+time;
    return fmt(d,{weekday:'short',month:'short',day:'numeric'});
  }
  const due=iso=>iso==null?'No due date':fmt(new Date(iso),{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
  async function reload(){
   const revision=++turn;let next=M.empty(),moved=[],failed='';
   try{next=M.clean(await io.read(key));}catch{}
   try{const D=deadlines();if(D&&store.readDeadlineChanges)moved=D.current(D.clean(await store.readDeadlineChanges()).history);}catch{failed='Moved due dates could not be loaded.';}
   if(dead||revision!==turn)return;
   data=next;history=moved;error=failed;loaded=true;
   // (all of it back already, by another tab: nothing is left to undo)
   if(taken&&taken.items.every(i=>data.items.some(x=>x.id===i.id))&&taken.moved.every(id=>history.some(h=>h.id===id&&!h.read)))taken=null;
   sync();onChange();
  }
  const unsubscribe=[io.subscribe?.(key,()=>void reload()),store.subscribeDeadlineChanges?.(()=>void reload())].filter(f=>typeof f==='function');
  // (worked out again only when the record, the deadline changes or the visible courses change: the bar asks every render)
  let made={};
  function work(courses=ctx?.courses){const visible=courses?courses.map(c=>String(c.id)):null,seen=visible?visible.join():'*',minute=Math.floor(Date.now()/60000);
   if(made.data!==data||made.history!==history||made.seen!==seen||made.minute!==minute)
     made={
       data,
       history,
       seen,
       minute,
       rows:M.rows(data,{moved:M.movedRows(history),visible}),
       seenMoves:M.movedRows(history,Date.now(),true).filter(r=>!visible||visible.includes(r.courseId))
     };
   return made;
  }
  const list=()=>work().rows,moves=()=>work().seenMoves;
  // What the bar's button shows: how many are new, and whether there is anything to open at all.
  const summary=courses=>{const w=work(courses);return {loaded,error,count:w.rows.length,total:w.rows.length+w.seenMoves.length};};
  // The open panel is drawn again only when what it lists changes (the dashboard draws itself often).
  let drawn='';
  const shape=rows=>JSON.stringify([rows.map(r=>r.id),moves().map(r=>r.id),error,!!taken,ctx?.s?.showGrades===true,ctx?.courses?.length||0,sharing()?.seed||0]);
  function sync(){if(dialog?.open&&!busy&&shape(list())!==drawn)fill();}
  function place(next){if(dead)return;ctx=next||ctx;if(loaded)sync();}
  const courseOf=id=>ctx?.courseMap?.get?.(String(id))||ctx?.allCourses?.find?.(c=>String(c.id)===String(id))||null;
  function courseName(row){
    const c=courseOf(row.courseId);
    if(c)return c.shortName||c.name||row.course;
    const l=root.ReserveCore?.courseLabel?.(row.course);
    return l?.title||row.course||'Course';
  }
  function itemOf(row){return (ctx?.items||[]).find(i=>String(i.courseId)===String(row.courseId)&&String(i.id)===String(row.ref))||null;}
  function score(row){
   const it=itemOf(row);if(!it)return '';
   if(it.excused===true||it.state==='excused')return 'Excused';
   const n=v=>Number.isInteger(v)?String(v):String(Math.round(v*100)/100),g=typeof it.grade==='string'?it.grade.trim():'';
   if(Number.isFinite(it.score)&&Number.isFinite(it.points)&&it.points>0)return n(it.score)+' / '+n(it.points)+(g&&!/^[\d.]+%?$/.test(g)?' · '+g:'');
   if(g)return g;if(Number.isFinite(it.score))return n(it.score);return '';
  }
  // Screen sharing (demo-mode.js): while it is on, a score shows made up, as every grade on the page does (its own
  // fakeGrade and seed: the same real score, the same made-up one); a score it cannot make up is not shown at all.
  function sharing(){
   const D=root.ReserveDemoMode;let s=null;try{s=D?.state?.()||null;}catch{}
   return s?.on===true||!!doc.documentElement?.hasAttribute?.('data-rd-demo')?{D,seed:Number.isInteger(s?.seed)?s.seed:1}:null;
  }
  function asShared(text,share=sharing()){
   if(!share||!text||text==='Excused')return text;
   let out='';try{out=String(share.D?.fakeGrade?.(text,text,share.seed)??'');}catch{}
   return out&&out!==text?out:'';
  }
  // `from`: the control that was pressed. What the press took away (only that: another tab may have been first) is kept until
  // the next change or Close, for Undo.
  async function dismiss(rows,from){
   const own=rows.filter(r=>r.kind!=='moved').map(r=>r.id),moved=rows.filter(r=>r.kind==='moved').map(r=>r.changeId),gone={items:[],moved:[],from};
   try{
    if(own.length){
      let was=[];
      await change(io,key,previous=>{was=M.clean(previous).items.filter(i=>own.includes(i.id));return M.dismiss(previous,own);});
      gone.items=was;
    }
    if(moved.length&&store.updateDeadlineChanges){
      const D=deadlines();
      if(D){
        let was=[];
        await store.updateDeadlineChanges(raw=>{was=D.clean(raw).history.filter(h=>!h.read&&moved.includes(h.id)).map(h=>h.id);return D.acknowledge(raw,moved);});
        gone.moved=was;
      }
    }
   }finally{if(dialog?.open&&(gone.items.length||gone.moved.length))taken=gone;}
   await reload();
  }
  async function undo(){
   const back=taken;if(!back)return;
   if(back.items.length)await change(io,key,previous=>M.restore(previous,back.items));
   if(back.moved.length){const D=deadlines();if(D)await store.updateDeadlineChanges(raw=>D.unread(raw,back.moved));}
   if(taken===back)taken=null;await reload();
  }
  // A moved due date: the old day struck through, a drawn arrow, the new one.
  function moveNode(row){
   const move=node('span','wn-move'),from=node('span','wn-from',due(row.before)),arrow=node('span','wn-arrow'),to=node('span','wn-to',due(row.after));
   arrow.setAttribute('role','img');arrow.setAttribute('aria-label','changed to');if(row.before==null)from.dataset.none='true';if(row.after==null)to.dataset.none='true';
   move.append(from,arrow,to);return move;
  }
  function rowNode(row,seen=false){
   const li=node('li','wn-row'),at=`[data-wn-id="${escape(row.id)}"] `;li.dataset.kind=row.kind;li.dataset.wnId=row.id;
   const kind=node('span','wn-kind');kind.append(art(row.kind in ART?row.kind:'work'));
   const main=node('div','wn-main'),link=node('a','wn-title',row.title);link.href=store.owner.origin+row.path;link.target='_blank';link.rel='noopener noreferrer';
   // Opening it is seeing it: the row leaves (Canvas itself is not told anything).
   if(!seen)listen(link,'click',()=>{void dismiss([row],at+'.wn-title').catch(()=>{});});
   const meta=node('p','wn-meta');meta.append(node('span',seen?'':'wn-word',seen?courseName(row):WORDS[row.kind]||'New'));
   const tools=node('div','wn-row-tools');
   const text=row.kind==='graded'?asShared(score(row)):'',visible=!!text&&(ctx?.s?.showGrades===true||peeked.has(row.id));
   if(visible)meta.append(node('span','wn-score',text));
   if(row.kind==='graded'&&row.comment)meta.append(node('span','','with a comment'));
   if(row.kind==='moved')meta.append(moveNode(row));
   else if(row.kind==='work'&&row.dueAt)meta.append(node('span','','due '+due(row.dueAt)));
   else meta.append(node('span','',when(row.at)));
   main.append(link,meta);
   if(row.kind==='graded'){
    const open=visible;
    if(text&&ctx?.s?.showGrades!==true){
      const peek=tool('eye','Score','wn-peek');
      peek.setAttribute('aria-pressed',String(open));
      listen(peek,'click',()=>{if(peeked.has(row.id))peeked.delete(row.id);else peeked.add(row.id);fill(at+'.wn-peek');});
      tools.append(peek);
    }
   }
   if(seen){li.append(kind,main);return li;}
   const drop=tool('x','Dismiss','wn-drop');drop.setAttribute('aria-label','Dismiss '+row.title);
   listen(drop,'click',async()=>{
     const all=[...dialog.querySelectorAll('.wn-row')],nth=all.indexOf(li);
     busy=true;
     drop.disabled=true;
     try{await dismiss([row],at+'.wn-drop');}catch{drop.disabled=false;}
     busy=false;
     if(dead)return;
     fill();
     const rest=[...dialog.querySelectorAll('.wn-drop')];
     (rest[Math.min(nth,rest.length-1)]||dialog.querySelector('[data-wn-close]'))?.focus();
   });
   tools.append(drop);
   li.append(kind,main,tools);return li;
  }
  function fill(focus){
   if(!dialog)return;
   const rows=list(),groups=M.group(rows),scroll=dialog.scrollTop;drawn=shape(rows);
   // What had focus keeps it when it is still there (the same row's same control).
   const active=container.getRootNode?.()?.activeElement||doc.activeElement,inside=active&&dialog.contains(active)?active:null;
   const again=inside?(()=>{
     const row=inside.closest('.wn-row'),cls=['wn-peek','wn-drop','wn-title','wn-undo','wn-clear','wn-close'].find(c=>inside.classList.contains(c));
     return cls?(row?`[data-wn-id="${escape(row.dataset.wnId)}"] .${cls}`:'.'+cls):null;
   })():null;
   // (a sheet that scrolled keeps the room of its scrollbar when rows leave: nothing moves sideways)
   if(taken&&dialog.scrollHeight>dialog.clientHeight)dialog.style.scrollbarGutter='stable';
   dialog.replaceChildren();
   const head=node('div','wn-head'),title=node('h2','','What’s new');title.setAttribute('id','wn-title');head.append(title);
   if(rows.length)head.append(node('span','wn-tag',rows.length+' new'));
   const tools=node('div','wn-head-tools');
   // Undo stands to the left of the others, so they stay where they are when it comes and goes. With nothing left to clear,
   // Clear all keeps its place for as long as Undo is there.
   const back=taken;
   if(back){
     const again=tool('undo','Undo','wn-undo');
     listen(again,'click',async()=>{busy=true;again.disabled=true;let done=true;try{await undo();}catch{done=false;}busy=false;if(!dead)fill(done?back.from:'.wn-undo');});
     tools.append(again);
   }
   if(rows.length||back){
     const clear=tool('clear','Clear all','wn-clear');
     clear.dataset.wnClear='';
     clear.disabled=!rows.length;
     listen(clear,'click',async()=>{
       busy=true;
       clear.disabled=true;
       try{await dismiss(rows,'.wn-clear');}catch{clear.disabled=false;}
       busy=false;
       if(dead)return;
       fill();
       dialog.querySelector('[data-wn-close]')?.focus();
     });
     tools.append(clear);
   }
   const close=tool('x','Close','wn-close');close.dataset.wnClose='';listen(close,'click',()=>dialog.close());tools.append(close);
   head.append(tools);dialog.append(head);
   if(error){
     const p=node('p','wn-error');
     p.setAttribute('role','alert');
     p.append(node('span','',error));
     const retry=tool('again','Try again','wn-retry');
     listen(retry,'click',async()=>{retry.disabled=true;await reload();if(!dead){fill();dialog.querySelector('[data-wn-close]')?.focus();}});
     p.append(retry);
     dialog.append(p);
   }
   const past=moves();
   if(!rows.length&&!past.length&&!error){const empty=node('div','wn-empty');empty.append(art('empty'),node('p','','All caught up'));dialog.append(empty);}
   for(const g of groups){
    const section=node('section','wn-course'),h=node('h3','wn-course-head'),c=courseOf(g.courseId);
    if(c?.color)section.style.setProperty('--wn-course',c.color);
    const mini=c&&root.ReserveFeatures?.enabled?.('course-art')!==false?root.ReserveCourseArt?.mini?.(c,{place:'row'}):'';
    if(mini){const t=doc.createElement('template');t.innerHTML=mini;const svg=t.content.firstElementChild;if(svg){svg.setAttribute('aria-hidden','true');h.append(svg);}}
    h.append(node('span','wn-course-name',courseName(g.rows[0])),node('small','',String(g.rows.length)));
    const ul=node('ul','wn-rows');for(const row of g.rows)ul.append(rowNode(row));
    section.append(h,ul);dialog.append(section);
   }
   if(past.length){
    const section=node('section','wn-seen'),h=node('h3','wn-course-head');h.append(node('span','','Moved due dates'),node('small','',String(past.length)));
    const ul=node('ul','wn-rows');for(const row of past)ul.append(rowNode(row,true));section.append(h,ul);dialog.append(section);
   }
   dialog.scrollTop=scroll;if(dialog.offsetTop+dialog.offsetHeight>(doc.defaultView||root).innerHeight-12)hold();
   const want=focus||again;if(want)(dialog.querySelector(want)||dialog.querySelector('[data-wn-close]'))?.focus();
  }
  // The sheet stands in the middle of the window as it opens, and its head stays there: when rows leave or come back only its
  // foot moves. It is set in the middle again when the window changes, or when more rows came than there is room for below.
  function hold(){
   const s=dialog?.style;if(!dialog?.open)return;s.marginTop=s.marginBottom='';const top=dialog.offsetTop;
   if(Number.isFinite(top)){s.marginTop='0px';s.marginBottom='auto';s.marginTop=top-dialog.offsetTop+'px';}
  }
  if(doc.defaultView)listen(doc.defaultView,'resize',hold);
  function open(button){
   if(dead)return;trigger=button||trigger;
   if(!dialog){
    dialog=node('dialog','rd-utility-dialog wn-dialog');dialog.setAttribute('aria-labelledby','wn-title');
    listen(dialog,'keydown',event=>event.stopPropagation());listen(dialog,'cancel',event=>event.stopPropagation());
    listen(dialog,'close',()=>{
      peeked.clear();
      taken=null;
      dialog.style.scrollbarGutter='';
      const back=container.querySelector('.rd-toolbar [data-rd-action="deadline-changes"]')||container.querySelector('.rd-toolbar .rd-toolbox-trigger')||(trigger?.isConnected?trigger:null);
      back?.focus?.();
    });
    // A click on the dimmed page around the sheet closes it.
    listen(dialog,'click',event=>{
      if(event.target===dialog){
        const r=dialog.getBoundingClientRect();
        if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)dialog.close();
      }
    });
   }
   if(!dialog.isConnected)container.append(dialog);if(!dialog.open)taken=null;
   fill();if(!dialog.open){dialog.showModal();hold();}
   dialog.querySelector('[data-wn-close]')?.focus();
  }
  // Screen sharing switched on or off (demo-mode.js marks the page): an open sheet is drawn again at once.
  const sharingWatch=typeof root.MutationObserver==='function'&&doc.documentElement?new root.MutationObserver(()=>{if(loaded&&!dead)sync();}):null;
  sharingWatch?.observe(doc.documentElement,{attributes:true,attributeFilter:['data-rd-demo']});
  void reload();
  return {place,open,summary,rows:list,destroy(){
    dead=true;
    turn++;
    sharingWatch?.disconnect();
    for(const u of unsubscribe)try{u();}catch{}
    off.abort();
    if(dialog?.open)dialog.close();
    dialog?.remove();
  }};
 }
 const api={record,create,keyOf,teacherCounts,barArt:ART.bar};
 root.ReserveWhatsNew=api;if(typeof module==='object'&&module.exports)module.exports=api;
})(globalThis);
