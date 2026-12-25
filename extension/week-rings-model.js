/* Progress (a Home module): this week's work, counted per course. Pure functions only: no DOM, no storage, no clock of
   its own (the caller gives now, today and the time zone). week-rings.js draws what this counts.
   The week is Monday to Sunday in the student's own time zone (the Planner's week, planner-model.js mondayOf; the
   To hand in module's "due this week" ends on the same Sunday).
   What counts (each rule is pinned in tests/week-rings-model.test.cjs):
   - Canvas work only: the student's own tasks and reminders (personal, local-...) are left out.
   - Excused work is left out of both numbers: it is no longer work to do.
   - Graded work counts from the start, however it is handed in (an upload, a quiz, a discussion, an outside tool, on
     paper, no submission): it is done when Canvas has it (submitted or graded) or the student ticked it off, the same
     work Up next lists, so a tick never changes the total.
   - Ungraded work (grading type or submission type not_graded: practice quizzes, surveys, ungraded tasks) can never be
     seen to be handed in (Canvas sends no submission for a practice quiz), so it is left out until there is a sign: the
     student's tick (done), or the teacher's missing / redo mark (not done). Work with no submission type at all likewise.
   - Work due before this week that is still open is "from before": kept apart, never counted in the week, and only as
     far back as Up next's own list goes (14 days, dashboard-model.js filterAssignments `cutoff`); older work is left to
     Up next's "older dated items" line. Locked work (its window closed) is not listed from before. */
(function(root){
 'use strict';
 const core=()=>root.ReserveCore||(typeof module==='object'&&module.exports?require('./core.js'):null);
 const ONLINE=Object.freeze(['online_upload','online_text_entry','online_url','media_recording','student_annotation','online_quiz','discussion_topic','external_tool','basic_lti_launch']);
 const DAY=/^\d{4}-\d{2}-\d{2}$/;
 const validDay=key=>{if(typeof key!=='string'||!DAY.test(key))return false;const d=new Date(key+'T12:00:00Z');return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===key;};
 function addDays(key,n){const d=new Date(key+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);}
 const weekdayOf=key=>new Date(key+'T12:00:00Z').getUTCDay();
 // The week a day is in: its Monday and its Sunday (both as YYYY-MM-DD).
 function weekOf(day){if(!validDay(day))return null;const start=addDays(day,-((weekdayOf(day)+6)%7));return {start,end:addDays(start,6)};}
 const online=item=>Array.isArray(item?.submissionTypes)&&item.submissionTypes.some(type=>ONLINE.includes(type));
 // Up next's reach into the past (dashboard-model.js filterAssignments: `cutoff = now - 14 * DAY`)
 const RECENT=14*864e5;
 // Work that counts from the start: it has a way of being handed in and is graded (see the rules above).
 const counted=item=>{const types=Array.isArray(item?.submissionTypes)?item.submissionTypes:[];return types.length>0&&!types.includes('not_graded')&&item.gradingType!=='not_graded';};
 // How an item counts: null (left out of the week), or {done}. `mine` is the student's own record of it (data.tasks[id]).
 function kind(item,mine,isDone){
  if(!item||typeof item!=='object'||item.personal===true||String(item.id).startsWith('local-'))return null;
  if(item.state==='excused')return null;
  const done=isDone(item,mine||{})===true;
  if(counted(item))return {done};
  if(done||item.missing===true||item.redoRequested===true)return {done};
  return null;
 }
 const byDue=(a,b)=>(Date.parse(a.dueAt||'')||0)-(Date.parse(b.dueAt||'')||0)||String(a.id).localeCompare(String(b.id));
 // Count the week. items: normalized Canvas work (core.normalizeAssignment); local: data.tasks; order: course ids in the
 // order the student keeps them (rings follow it; a course not in it comes after, in the order its work came).
 // Returns {week:{start,end}, today, courses:[{id,due,done,open}], unfinished:[{item,late}], before:[item], due, done}.
 //   courses     one entry for each course with work counted this week (a course with none has no ring)
 //   unfinished  this week's counted work not done, soonest first (late: its due time has passed)
 //   before      counted work due before this week and still open, not locked, due within Up next's 14 days; the latest first
 function tally(items,{now=Date.now(),timeZone,today,local={},dayOf,isDone,order=[]}={}){
  const C=core();
  dayOf=dayOf||(value=>C.dayKey(value,timeZone));
  isDone=isDone||((item,mine)=>C.isWorkComplete(item,mine));
  today=validDay(today)?today:dayOf(now);
  const week=weekOf(today);
  const empty={week,today,courses:[],unfinished:[],before:[],due:0,done:0};
  if(!week)return empty;
  const courses=new Map(),unfinished=[],before=[];
  for(const item of Array.isArray(items)?items:[]){
   const due=Date.parse(item?.dueAt||'');if(!Number.isFinite(due))continue;
   const mine=local&&typeof local==='object'&&Object.prototype.hasOwnProperty.call(local,String(item.id))?local[String(item.id)]:{};
   const k=kind(item,mine,isDone);if(!k)continue;
   const day=dayOf(due);if(!validDay(day))continue;
   if(day>=week.start&&day<=week.end){
    const id=String(item.courseId||'');
    const row=courses.get(id)||{id,due:0,done:0,open:0};
    row.due++;if(k.done)row.done++;else{row.open++;unfinished.push({item,late:due<now});}
    courses.set(id,row);
   }else if(day<week.start&&!k.done&&due>=now-RECENT&&item.locked!==true)before.push(item);
  }
  unfinished.sort((a,b)=>byDue(a.item,b.item));before.sort((a,b)=>byDue(b,a));
  const rank=new Map((Array.isArray(order)?order:[]).map((id,i)=>[String(id),i]));
  const list=[...courses.values()].map((row,i)=>({row,i})).sort((a,b)=>
   (rank.has(a.row.id)?rank.get(a.row.id):1e6+a.i)-(rank.has(b.row.id)?rank.get(b.row.id):1e6+b.i)).map(x=>
   x.row);
  return {week,today,courses:list,unfinished,before,due:list.reduce((n,r)=>n+r.due,0),done:list.reduce((n,r)=>n+r.done,0)};
 }
 // What the module shows, from a tally: 'empty' (nothing due this week), 'done' (all of it done), or 'open'.
 const state=t=>!t||!t.due?'empty':t.done>=t.due?'done':'open';
 const api={ONLINE,RECENT,weekOf,addDays,kind,tally,state,online,counted};
 root.ReserveWeekRingsModel=api;if(typeof module==='object'&&module.exports)module.exports=api;
})(globalThis);
