/*! Canvas Harness · What's new since you last looked: the pure comparison (no Canvas reads, no storage, no page). */
// One record per account on this device: what Canvas showed at the last look (the baseline) and what changed since
// (the items, until the student dismisses or opens them). A change's id is made from the thing itself (the course, the
// assignment and its graded time, the announcement, the file), so two tabs looking at once find the same change once.
// Moved work is not compared here: deadline-model.js already finds it, and movedRows() reads its unread changes.
(function(root){'use strict';
 // (SKEW: Canvas's clock and this computer's may differ a little; a file dated within an hour before a read still counts)
 const VERSION=1,ITEM_LIMIT=80,KEEP=14*864e5,BASE_LIMIT=10000,SEEN_LIMIT=1500,FILE_LIMIT=300,SKEW=36e5;
 const ID=/^\d{1,20}$/,WORK_ID=/^(?:quiz-)?\d{1,20}$/,KINDS=['graded','comment','announcement','work','file'];
 const text=(v,n)=>String(v??'').replace(/[\u0000-\u001f\u007f]/g,' ').replace(/\s+/g,' ').trim().slice(0,n);
 const instant=v=>typeof v==='string'&&v&&Number.isFinite(Date.parse(v))?new Date(v).toISOString():null;
 const own=(o,k)=>!!o&&Object.prototype.hasOwnProperty.call(o,k);
 const plain=o=>!!o&&typeof o==='object'&&!Array.isArray(o);
 // Paths only, always inside the course (the page adds the school's address): nothing from Canvas is followed as a link.
 const workPath=(c,id)=>/^quiz-/.test(id)?'/courses/'+c+'/quizzes/'+id.slice(5):'/courses/'+c+'/assignments/'+id;
 const PATHS={
   graded:i=>workPath(i.courseId,i.ref),
   comment:i=>workPath(i.courseId,i.ref),
   work:i=>workPath(i.courseId,i.ref),
   announcement:i=>'/courses/'+i.courseId+'/discussion_topics/'+i.ref,
   file:i=>'/courses/'+i.courseId+'/files/'+i.ref
 };
 const empty=()=>({version:VERSION,observedAt:null,baseline:{courses:[],work:{},announcements:[],announcementsRead:false,files:{},filesAt:{}},items:[]});
 function cleanItem(i){
  if(!plain(i)||!KINDS.includes(i.kind)||!ID.test(String(i.courseId))||typeof i.id!=='string'||i.id.length>160||!instant(i.at))return null;
  const ref=String(i.ref??'');if(!(i.kind==='announcement'||i.kind==='file'?ID:WORK_ID).test(ref))return null;
  const out={id:i.id,kind:i.kind,courseId:String(i.courseId),ref,title:text(i.title,250)||({announcement:'Announcement',file:'File'}[i.kind]||'Assignment'),course:text(i.course,180),at:instant(i.at)};
  if(i.kind==='work'&&instant(i.dueAt))out.dueAt=instant(i.dueAt);
  if(i.kind==='graded'&&i.comment===true)out.comment=true;
  out.path=PATHS[i.kind](out);return out;
 }
 function clean(value){
  if(value==null)return empty();
  if(!plain(value)||value.version!==VERSION||!plain(value.baseline)||!Array.isArray(value.items))throw Error('Saved changes could not be read.');
  const b=value.baseline,observedAt=instant(value.observedAt);
  const courses=[...new Set((Array.isArray(b.courses)?b.courses:[]).map(String).filter(id=>ID.test(id)))].slice(0,500);
  const work={};let n=0;
  for(const [key,v]of Object.entries(plain(b.work)?b.work:{})){
    const [c,a]=key.split(':');
    if(!ID.test(c||'')||!WORK_ID.test(a||'')||key.split(':').length!==2||!plain(v))continue;
    if(++n>BASE_LIMIT)break;
   work[key]={g:instant(v.g)||'',c:Number.isInteger(v.c)&&v.c>=0&&v.c<100000?v.c:null};}
  const announcements=[...new Set((Array.isArray(b.announcements)?b.announcements:[]).map(String).filter(id=>ID.test(id)))].slice(-SEEN_LIMIT);
  const files={};
  for(const [c,ids]of Object.entries(plain(b.files)?b.files:{}))
    if(ID.test(c)&&Array.isArray(ids))files[c]=[...new Set(ids.map(String).filter(id=>ID.test(id)))].slice(-FILE_LIMIT);
  // (when each course's files were last read: a file is new only when Canvas dates it after that)
  const filesAt={};for(const [c,v]of Object.entries(plain(b.filesAt)?b.filesAt:{}))if(own(files,c)&&instant(v))filesAt[c]=instant(v);
  const seen=new Set(),items=[];
  for(const raw of value.items){const i=cleanItem(raw);if(!i||seen.has(i.id))continue;seen.add(i.id);items.push(i);if(items.length>=ITEM_LIMIT)break;}
  if((courses.length||items.length)&&!observedAt)throw Error('Saved changes have no date.');
  // (`quizless`: known courses whose quiz list has never come)
  const quizless=(Array.isArray(b.quizless)?b.quizless:[]).map(String).filter(id=>courses.includes(id));
  return {
    version:VERSION,
    observedAt,
    baseline:{courses,work,announcements,announcementsRead:b.announcementsRead===true,files,filesAt,...(quizless.length?{quizless}:{})},
    items
  };
 }
 // What the student can see of a submission: graded only when the teacher has posted it (posted_at present and empty means
 // the grade is still hidden: it is neither shown nor counted), and the teacher's comments only when Canvas listed them.
 function gradedAt(sub){
  if(!plain(sub)||own(sub,'posted_at')&&!sub.posted_at)return null;
  const at=instant(sub.graded_at);if(!at)return null;
  return String(sub.workflow_state||'').toLowerCase()==='graded'||sub.excused===true||sub.score!=null||sub.grade!=null?at:null;
 }
 // Who wrote a comment on the student's own work. On work of their own only the student and the course's staff can
 // comment. On group work and peer-reviewed work classmates can too (a group member, a reviewer), so there only the course's
 // listed teachers count (`staff`: a Set of their ids; not known, the count is not known). Never a classmate's comment.
 const sharedWork=a=>a?.peer_reviews===true||a?.group_category_id!=null&&a?.group_category_id!=='';
 function teacherComments(sub,self,{shared=false,staff=null}={}){
  if(!plain(sub)||!Array.isArray(sub.submission_comments))return null;
  if(shared&&typeof staff?.has!=='function')return null;
  const me=String(sub.user_id??self??'');
  return sub.submission_comments.filter(c=>{const a=c?.author_id??c?.author?.id;return a!=null&&String(a)!==me&&(!shared||staff.has(String(a)));}).length;
 }
 // The course list read with its teachers (include[]=teachers): course id -> the ids of its listed teachers.
 function staffFrom(rows,courseIds){
  const ok=new Set((courseIds||[]).map(String)),out=new Map();
  for(const c of Array.isArray(rows)?rows:[])
    if(c&&ok.has(String(c.id))&&Array.isArray(c.teachers))out.set(String(c.id),new Set(c.teachers.map(t=>String(t?.id??'')).filter(id=>ID.test(id))));
  return out;
 }
 // The snapshot as one look: courses, which failed, and each assignment's graded time and teacher comments.
 function fromSnapshot(snapshot){
  const s=plain(snapshot)?snapshot:{},self=s.user?.id;
  const courses=(Array.isArray(s.courses)?s.courses:[]).filter(c=>ID.test(String(c?.id))).map(c=>({id:String(c.id),name:text(c.nickname||c.name,180)||'Course'}));
  const work=(Array.isArray(s.assignments)?s.assignments:[]).filter(a=>
    a&&a.published!==false&&a.workflow_state!=='deleted'&&ID.test(String(a.course_id))&&WORK_ID.test(String(a.id))).map(a=>
    ({
      courseId:String(a.course_id),
      id:String(a.id),
      title:text(a.name,250),
      dueAt:instant(a.due_at),
      graded:gradedAt(a.submission),
      teacher:teacherComments(a.submission,self,{shared:sharedWork(a)}),
      ...(sharedWork(a)?{shared:true}:{})
    }));
  return {
    at:instant(s.fetchedAt),
    courses,
    failed:(Array.isArray(s.errors)?s.errors:[]).map(e=>String(e?.courseId)),
    unread:(Array.isArray(s.courses)?s.courses:[]).filter(c=>c?.quizzes_unread===true).map(c=>String(c.id)),
    partial:s.partial===true,
    work
  };
 }
 // Canvas's announcement list (one read for every course): only courses on the list, only what the student may read.
 function announcementsFrom(rows,courseIds){
  const ok=new Set((courseIds||[]).map(String));
  return (Array.isArray(rows)?rows:[]).map(a=>{
    const m=/^course_(\d+)$/.exec(String(a?.context_code||''));
    return m&&ok.has(m[1])&&ID.test(String(a?.id))&&a.published!==false&&a.workflow_state!=='deleted'&&a.locked!==true&&a.locked_for_user!==true&&a.user_can_see_posts!==false?
      {id:String(a.id),courseId:m[1],title:text(a.title,250),postedAt:instant(a.posted_at),unread:a.read_state==='unread'?true:a.read_state==='read'?false:null}:
      null;
  }).filter(Boolean);
 }
 // A course's newest files as Canvas lists them to the student; hidden or locked ones are left out. `unlockAt`: the day a
 // file the teacher put up early opened to students.
 function filesFrom(rows){
   return (Array.isArray(rows)?rows:[]).filter(f=>
     f&&ID.test(String(f.id))&&!f.hidden&&!f.hidden_for_user&&!f.locked&&!f.locked_for_user&&f.published!==false).map(f=>
     ({id:String(f.id),title:text(f.display_name||f.filename,200)||'File',createdAt:instant(f.created_at),...(instant(f.unlock_at)?{unlockAt:instant(f.unlock_at)}:{})}));
 }
 // When a file reached the student: put up, or opened on its unlock date (one not yet open is not counted). null: Canvas
 // gave no date, so it cannot be told new.
 function fileTime(f,stamp){
   const c=instant(f?.createdAt)?Date.parse(f.createdAt):NaN,
     u=instant(f?.unlockAt)?Date.parse(f.unlockAt):NaN,
     t=[c,...(u<=stamp+SKEW?[u]:[])].filter(Number.isFinite);
   return t.length?Math.max(...t):null;
 }
 // Assignments graded since the last look whose comments Canvas did not list: the page may read up to `limit` of them.
 function needsFeedback(value,obs,limit=4){
  let prev;try{prev=clean(value);}catch{return [];}if(!prev.observedAt)return [];
  const known=new Set(prev.baseline.courses),failed=new Set(obs?.failed||[]),out=[];
  for(const w of obs?.work||[]){
    if(out.length>=limit)break;
    const key=w.courseId+':'+w.id,old=prev.baseline.work[key];
    if(!old||!known.has(w.courseId)||failed.has(w.courseId)||/^quiz-/.test(w.id))continue;
    if(w.graded&&w.graded!==old.g&&w.teacher==null)out.push({courseId:w.courseId,id:w.id});
  }
  return out;
 }
 const current=(items,now=Date.now())=>items.filter(i=>Date.parse(i.at)>=now-KEEP);
 // A look is recorded in two passes (whatsnew.js): the snapshot at once, then what the extra reads found (announcements,
 // files, comments) with `again: true` and the same time. `graded`: the work the first pass found newly graded, so its
 // teacher comments go on that same Graded row.
 function observe(value,obs,now=Date.now()){
  const prev=clean(value),at=instant(obs?.at),stamp=Date.parse(at),again=obs?.again===true;
  if(!at||stamp>now+300000)return prev;
  if(again?!prev.observedAt||stamp!==Date.parse(prev.observedAt):prev.observedAt&&stamp<=Date.parse(prev.observedAt))return prev;
  const justGraded=new Set(again&&Array.isArray(obs.graded)?obs.graded:[]),withComment=new Set();
  const first=!prev.observedAt,b=prev.baseline,courses=new Map((obs.courses||[]).map(c=>[c.id,c]));
  const failed=new Set(obs.failed||[]),unasked=new Set(obs.unasked||[]);
  // A quiz list that did not come (`unread`) says nothing about the course's quizzes: none is gone, and the ones that come
  // with its first answer were there before (`quizless`), so they are no news.
  const unread=new Set(obs.unread||[]),quizless=new Set(b.quizless||[]),quiz=key=>/:quiz-/.test(key);
  // An unexplained partial look cannot say anything about any course (as deadline-model.js).
  const safe=new Set(obs.partial&&(!failed.size||failed.has('undefined'))?[]:[...courses.keys()].filter(id=>!failed.has(id)));
  const known=new Set(b.courses),found=[],gone=new Set(),feedback=plain(obs.feedback)?obs.feedback:{};
  const name=c=>courses.get(c)?.name||'Course';
  // (`when`: the thing's own time when Canvas gives one that falls between the last look and this one: "posted yesterday"
  // reads truer than "seen today". An older one (a grade posted today but given last month) is dated by this look.)
  // (the second pass dates by the look before the first one: `since`, none on the very first look)
  const since=again?(instant(obs.since)?Date.parse(obs.since):-Infinity):first?-Infinity:Date.parse(prev.observedAt);
  const add=(item,when,after=since)=>{const w=instant(when),t=w?Date.parse(w):NaN,i=cleanItem({...item,at:t<=stamp&&t>after?w:at});if(i)found.push(i);};
  // Work: new assignments in a course already known, grades the teacher posted, teacher comments Canvas counted.
  const work={...b.work},seen=new Set(),ungraded=new Set();
  for(const w of obs.work||[]){
   if(!safe.has(w.courseId))continue;const key=w.courseId+':'+w.id;if(seen.has(key))continue;seen.add(key);
   const old=b.work[key],fed=Number.isInteger(feedback[key])?feedback[key]:null,count=w.teacher??fed;
   if(!old){
     if(!first&&known.has(w.courseId)&&!(quiz(key)&&quizless.has(w.courseId)))
       add({id:'work:'+key,kind:'work',courseId:w.courseId,ref:w.id,title:w.title,course:name(w.courseId),dueAt:w.dueAt});
   }
   else{
    const just=justGraded.has(key),newGrade=!!w.graded&&w.graded!==old.g,more=count!=null&&count>(old.c??(newGrade||just?0:Infinity));
    if(newGrade)add({id:'graded:'+key+':'+w.graded,kind:'graded',courseId:w.courseId,ref:w.id,title:w.title,course:name(w.courseId),comment:more&&count>0},w.graded);
    else if(more&&just&&prev.items.some(i=>i.kind==='graded'&&i.courseId===w.courseId&&i.ref===w.id))withComment.add(key);
    else if(more)add({id:'comment:'+key+':'+count,kind:'comment',courseId:w.courseId,ref:w.id,title:w.title,course:name(w.courseId)});
    // The teacher took a posted grade back (hid it again): its "Graded" row goes with it.
    if(old.g&&!w.graded)ungraded.add(key);
   }
   work[key]={g:w.graded||'',c:count??old?.c??null};
  }
  // Gone from a course that answered (deleted, unpublished): its baseline and its changes go too. A course no longer listed
  // at all (the term ended) leaves with it, unless the look was partial.
  for(const key of Object.keys(work)){
    const c=key.split(':')[0];
    if(safe.has(c)&&!seen.has(key)){if(!(unread.has(c)&&quiz(key))){delete work[key];gone.add(key);}}else if(!obs.partial&&!courses.has(c))delete work[key];
  }
  // Announcements: one read for every course. Unknown (the read failed) changes nothing. On the very first look the unread
  // ones are new; after it, any not seen before that the student has not already read in Canvas.
  let announcements=b.announcements,announcementsRead=b.announcementsRead;const listed=new Map();
  if(Array.isArray(obs.announcements)){
   const old=new Set(b.announcements);
   for(const a of obs.announcements){if(!courses.has(a.courseId))continue;listed.set(a.id,a);
    if(!old.has(a.id)&&(announcementsRead?a.unread!==false:a.unread===true))
      add({id:'announcement:'+a.courseId+':'+a.id,kind:'announcement',courseId:a.courseId,ref:a.id,title:a.title,course:name(a.courseId)},a.postedAt);}
   announcements=[...new Set([...b.announcements,...listed.keys()])].slice(-SEEN_LIMIT);announcementsRead=true;
  }
  // Files: per course, only where the read answered (a refusal means unknown, never removed). A course's first answer is
  // its baseline. `complete`: the whole list came back, so a file missing from it is gone.
  // A file not seen before is new only when Canvas dates it after the course's last file read (files are read less often
  // than the page looks): an old file that only moved up into the newest few, because a newer one was deleted, is not.
  const files={...b.files},filesAt={...b.filesAt},filesGone=new Set();
  for(const [c,read]of Object.entries(plain(obs.files)?obs.files:{})){
   if(!ID.test(c)||!courses.has(c)||!plain(read)||!Array.isArray(read.rows))continue;
   const before=b.files[c],ids=read.rows.map(f=>f.id),last=instant(b.filesAt[c])?Date.parse(b.filesAt[c]):since;
   if(before&&!first){
     const had=new Set(before);
     for(const f of read.rows){
       if(had.has(f.id))continue;
       const t=fileTime(f,stamp);
       if(t!==null&&t>last-SKEW)add({id:'file:'+c+':'+f.id,kind:'file',courseId:c,ref:f.id,title:f.title,course:name(c)},new Date(t).toISOString(),last);
     }
   }
   if(read.complete===true){const now2=new Set(ids);for(const id of before||[])if(!now2.has(id))filesGone.add(c+':'+id);}
   files[c]=[...new Set([...(before||[]).filter(id=>!filesGone.has(c+':'+id)),...ids])].slice(-FILE_LIMIT);filesAt[c]=at;
  }
  for(const c of Object.keys(files))if(!obs.partial&&!courses.has(c)){delete files[c];delete filesAt[c];}
  // Changes still waiting: the ones whose thing is gone, or that the student read in Canvas, leave. A newer grade or
  // comment on the same work takes the place of the older row (one row per piece of work and kind, never a pile).
  const newer=new Set(found.flatMap(i=>i.kind==='graded'?['graded:'+i.courseId+':'+i.ref,'comment:'+i.courseId+':'+i.ref]:i.kind==='comment'?['comment:'+i.courseId+':'+i.ref]:[]));
  const fresh=new Set(found.map(i=>i.id));
  const keep=i=>{
   if((i.kind==='graded'||i.kind==='comment')&&!fresh.has(i.id)&&newer.has(i.kind+':'+i.courseId+':'+i.ref))return false;
   // (an announcement in a course that did not load this time, or whose announcements Canvas refused, was not asked about: it stays)
   if(i.kind==='announcement'){
     if(Array.isArray(obs.announcements)&&safe.has(i.courseId)&&!unasked.has(i.courseId)){const a=listed.get(i.ref);return !!a&&a.unread!==false;}
     return obs.partial||courses.has(i.courseId);
   }
   if(i.kind==='file')return !filesGone.has(i.courseId+':'+i.ref)&&(obs.partial||courses.has(i.courseId));
   if(i.kind==='graded'&&ungraded.has(i.courseId+':'+i.ref))return false;
   return !gone.has(i.courseId+':'+i.ref)&&(obs.partial||courses.has(i.courseId));
  };
  const have=new Set(prev.items.map(i=>i.id)),
    items=current(
      [...found.filter(i=>!have.has(i.id)),...prev.items.filter(keep).map(i=>i.kind==='graded'&&withComment.has(i.courseId+':'+i.ref)?cleanItem({...i,comment:true}):i)],
      now)
   .sort((x,y)=>Date.parse(y.at)-Date.parse(x.at)||x.id.localeCompare(y.id)).slice(0,ITEM_LIMIT);
  const nextCourses=[...new Set([...b.courses.filter(c=>obs.partial||courses.has(c)),...safe])];
  if(Object.keys(work).length>BASE_LIMIT)throw Error('There are too many assignments to compare.');
  const noQuizzes=nextCourses.filter(c=>safe.has(c)?unread.has(c)&&(quizless.has(c)||!known.has(c)):quizless.has(c));
  return clean({version:VERSION,observedAt:at,baseline:{courses:nextCourses,work,announcements,announcementsRead,files,filesAt,quizless:noQuizzes},items});
 }
 function dismiss(value,ids){const next=clean(value),drop=new Set(ids||[]);next.items=next.items.filter(i=>!drop.has(i.id));return next;}
 // Rows put away a moment ago (`items`, as they stood in the record) back in it, each at its old place. What has changed since
 // is left as it is: a row that is there already, the older row of work with a newer grade or comment, a thing that is gone.
 function restore(value,items){
  const next=clean(value),b=next.baseline,have=new Set(next.items.map(i=>i.id)),known=new Set(b.courses);
  const still=i=>{
   if(have.has(i.id)||!known.has(i.courseId))return false;
   if(i.kind==='announcement')return true;
   if(i.kind==='file'){const ids=b.files[i.courseId];return !ids||ids.length>=FILE_LIMIT||ids.includes(i.ref);}
   const key=i.courseId+':'+i.ref,w=b.work[key];if(!w)return false;
   if(i.kind==='graded')return i.id==='graded:'+key+':'+w.g;
   if(i.kind==='comment')return !(w.c>Number(i.id.split(':').pop()))&&!next.items.some(x=>x.courseId===i.courseId&&x.ref===i.ref&&(x.kind==='comment'||x.kind==='graded'&&x.at>i.at));
   return true;
  };
  const back=(items||[]).map(cleanItem).filter(i=>i&&still(i));if(!back.length)return next;
  return clean({...next,items:[...next.items,...back].sort((x,y)=>Date.parse(y.at)-Date.parse(x.at)||x.id.localeCompare(y.id))});
 }
 function dismissAll(value){const next=clean(value);next.items=[];return next;}
 // Deadline changes (deadline-model.js) the student has not read (or, with `read`, the ones already seen): the "moved" rows.
 // `history` is that record's own list.
 function movedRows(history,now=Date.now(),read=false){
  const M=root.ReserveDeadlineModel||(typeof module==='object'&&module.exports?require('./deadline-model.js'):null);
  const list=Array.isArray(history)?(M?M.current(history,now):history):[];
  return list.filter(h=>h&&!!h.read===read&&ID.test(String(h.courseId))&&ID.test(String(h.assignmentId))&&typeof h.id==='string').map(h=>
    ({
      id:'moved:'+h.id,
      kind:'moved',
      courseId:String(h.courseId),
      ref:String(h.assignmentId),
      changeId:h.id,
      title:text(h.title,250)||'Assignment',
      course:text(h.course,180),
      at:instant(h.observedAt),
      before:h.before??null,
      after:h.after??null,
      path:'/courses/'+h.courseId+'/assignments/'+h.assignmentId
    })).filter(r=>
    r.at);
 }
 // Every row, grouped by course: the course with the newest change first, its rows newest first. `visible`: only these
 // course ids (the student's hidden courses stay out of the list and out of the count).
 function rows(value,{moved=[],visible=null,now=Date.now()}={}){
  let items;try{items=current(clean(value).items,now);}catch{items=[];}
  const ok=visible?new Set([...visible].map(String)):null;
  return [...items,...moved].filter(r=>!ok||ok.has(String(r.courseId))).sort((x,y)=>Date.parse(y.at)-Date.parse(x.at)||x.id.localeCompare(y.id));
 }
 function group(list){
   const map=new Map();
   for(const r of list){if(!map.has(r.courseId))map.set(r.courseId,{courseId:r.courseId,course:r.course,rows:[]});map.get(r.courseId).rows.push(r);}
   return [...map.values()];
 }
 const api=Object.freeze({
   empty,
   clean,
   fromSnapshot,
   announcementsFrom,
   filesFrom,
   fileTime,
   needsFeedback,
   observe,
   dismiss,
   dismissAll,
   restore,
   movedRows,
   rows,
   group,
   current,
   gradedAt,
   teacherComments,
   sharedWork,
   staffFrom,
   KINDS,
   ITEM_LIMIT,
   KEEP
 });
 root.ReserveWhatsNewModel=api;if(typeof module==='object'&&module.exports)module.exports=api;
})(globalThis);
