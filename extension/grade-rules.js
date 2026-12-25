// Canvas's own grade arithmetic for what Grade impact used to refuse: an assignment group's drop rules (drop lowest, drop
// highest, never drop), weighted assignment groups whose weights are not 100 in all, and grading periods (the current
// period's grade, and the total over weighted periods). Pure arithmetic: nothing here reads Canvas or the page.
//
// Followed (Canvas's public source and guides):
//  - lib/grade_calculator.rb (the server's score, which Grade impact must reproduce before it shows anything) and
//    ui/shared/grading/AssignmentGroupGradeCalculator.ts / CourseGradeCalculator.ts (the Grades page's own maths).
//  - Drop rules: only marks that count for the current score take part (excused, unposted and ungraded work never do).
//    Never-drop work is kept and still counts in the search. Drop lowest is at most (droppable marks - 1); drop highest
//    is let go when both together would drop every droppable mark. Which marks go is the set that leaves the group's
//    highest (drop lowest) or lowest (drop highest) percentage: Kane & Kane's search on q (each mark rated score - q x
//    points), not "the lowest percentages", so with unequal points Canvas can drop a 65% before a 50%.
//  - Weighted groups: a group with no points counted is left out; the weights left are scaled up to 100 when they total
//    less, and are never scaled down when they total more (a grade over 100 stays over 100). Points: earned / possible.
//  - Grading periods: a period's grade is its own groups over its own work. Weighted periods: the current total is the
//    periods with marks, each by its weight, scaled up to 100 when those weights total less (never down).
(function(root){
 'use strict';
 const num=v=>typeof v==='number'?(Number.isFinite(v)?v:null):typeof v==='string'&&/^\s*-?\d+(?:\.\d+)?\s*$/.test(v)?Number(v):null;
 const idOf=v=>typeof v==='string'&&/^\d+$/.test(v)||typeof v==='number'&&Number.isSafeInteger(v)&&v>=0?String(v):null;
 const record=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);

 // A group's rules as Canvas sends them ({drop_lowest, drop_highest, never_drop}, or null / {} for none). Anything else
 // (an unknown rule, a negative or broken count, a never-drop id that is not an id) is not read: {ok:false}.
 function readRules(raw){
  if(raw==null)return {ok:true,active:false,rules:{lowest:0,highest:0,never:[]}};
  if(!record(raw))return {ok:false};
  let lowest=0,highest=0,never=[];
  for(const [key,value]of Object.entries(raw)){
   if(key==='drop_lowest'||key==='drop_highest'){if(value==null)continue;const n=num(value);if(n===null||n<0||!Number.isInteger(n))return {ok:false};if(key==='drop_lowest')lowest=n;else highest=n;}
   else if(key==='never_drop'){
     if(value==null)continue;
     if(!Array.isArray(value))return {ok:false};
     never=[];
     for(const v of value){const i=idOf(v);if(i===null)return {ok:false};never.push(i);}
   }
   else return {ok:false};
  }
  return {ok:true,active:lowest>0||highest>0,rules:{lowest,highest,never}};
 }

 // ---------------------------------------------------------------- dropping marks (a mark: {id, score, total, key})
 // key orders two marks that rate the same (Canvas's own tie-break: the assignment's id, as a number).
 const sum=(list,f)=>list.reduce((t,x)=>t+f(x),0);
 function bigF(q,marks,cant,keep,best){
  const rated=marks.map(m=>[m.score-q*m.total,m]);
  rated.sort((a,b)=>(best?b[0]-a[0]:a[0]-b[0])||a[1].key-b[1].key);
  const kept=rated.slice(0,keep);
  return [sum(kept,r=>r[0])+sum(cant,m=>m.score-q*m.total),kept.map(r=>r[1])];
 }
 function estimateQHigh(pointed,unpointed,grades){
  if(unpointed.length){const possible=sum(pointed,m=>m.total),best=Math.max(possible,sum(pointed,m=>m.score));return (best+sum(unpointed,m=>m.score))/possible;}
  return grades[grades.length-1];
 }
 // keep the `keep` marks that leave the best (best=true) or worst share, the never-drop marks counted alongside
 function keepHelper(marks,cant,keep,maxTotal,best){
  keep=Math.max(1,keep);
  if(marks.length<=keep)return marks;
  const all=[...marks,...cant],unpointed=all.filter(m=>m.total===0),pointed=all.filter(m=>m.total!==0);
  // (no mark with points left to rate: by score alone)
  if(!pointed.length){const sorted=[...marks].sort((a,b)=>a.score-b.score||a.key-b.key);return best?sorted.slice(-keep):sorted.slice(0,keep);}
  const grades=pointed.map(m=>m.score/m.total).sort((a,b)=>a-b);
  let qHigh=estimateQHigh(pointed,unpointed,grades),qLow=grades[0],qMid=(qLow+qHigh)/2;
  let [x,kept]=bigF(qMid,marks,cant,keep,best);
  const threshold=1/(2*keep*maxTotal**2);
  for(let guard=0;!(qHigh-qLow<threshold)&&guard<4000;guard++){
   if(x<0)qHigh=qMid;else qLow=qMid;
   qMid=(qLow+qHigh)/2;
   if(qMid===qHigh||qMid===qLow)break;
   [x,kept]=bigF(qMid,marks,cant,keep,best);
  }
  return kept;
 }
 // The marks a group keeps under its rules: {kept, dropped} (never-drop marks are always kept).
 function dropMarks(marks,rules){
  const list=Array.isArray(marks)?marks:[],r=rules||{};let lowest=r.lowest||0,highest=r.highest||0;
  if(!lowest&&!highest)return {kept:list.slice(),dropped:[]};
  const never=new Set((r.never||[]).map(String)),cant=list.filter(m=>never.has(String(m.id))),free=list.filter(m=>!never.has(String(m.id)));
  if(!free.length)return {kept:cant,dropped:[]};
  if(lowest>=free.length)lowest=free.length-1;
  if(lowest+highest>=free.length)highest=0;
  const keepHighest=free.length-lowest,keepLowest=keepHighest-highest;
  const sorted=free.slice().sort((a,b)=>a.key-b.key);
  let kept;
  if([...sorted,...cant].some(m=>m.total>0)){
   const maxTotal=Math.max(...sorted.map(m=>m.total),...cant.map(m=>m.total));
   kept=keepHelper(keepHelper(sorted,cant,keepHighest,maxTotal,true),cant,keepLowest,maxTotal,false);
  }else{
   const byScore=sorted.slice().sort((a,b)=>a.score-b.score||a.key-b.key);
   kept=byScore.slice(byScore.length-keepHighest).slice(0,keepLowest);
  }
  const keptSet=new Set(kept);
  return {kept:[...kept,...cant],dropped:sorted.filter(m=>!keptSet.has(m))};
 }
 // A group's counted score and points under its rules.
 function groupTotals(marks,rules){
   const {kept,dropped}=dropMarks(marks,rules);
   return {score:sum(kept,m=>m.score),possible:sum(kept,m=>m.total),dropped:dropped.map(m=>m.id)};
 }

 // ---------------------------------------------------------------- groups into a grade, periods into a total
 // groups: [{score, possible, weight}] → the grade in per cent, or null when nothing counts yet.
 function combineGroups(groups,weighted){
  const list=Array.isArray(groups)?groups:[];
  if(weighted){
   const counted=list.filter(g=>g.possible>0),full=sum(counted,g=>g.weight||0);
   if(!counted.length||!(full>0))return null;
   const grade=sum(counted,g=>g.score/g.possible*(g.weight||0));
   return full<100?grade*100/full:grade;
  }
  const possible=sum(list,g=>g.possible);
  return possible>0?100*sum(list,g=>g.score)/possible:null;
 }
 // periods: [{grade (per cent, or null with no marks), weight}] → the weighted total, or null when no period has marks.
 function combinePeriods(periods){
  const counted=(Array.isArray(periods)?periods:[]).filter(p=>Number.isFinite(p?.grade));
  if(!counted.length)return null;
  const full=sum(counted,p=>p.weight>0?p.weight:0);
  if(!(full>0))return 0;
  return sum(counted,p=>p.grade*(p.weight>0?p.weight:0))/Math.min(full,100);
 }

 // ---------------------------------------------------------------- reading a course with grading periods
 // (api.js hands its own request and list; the student's own enrollment says which period is current)
 // A course whose grading period is current: that period's groups and work, as Canvas scopes them to the student
 // (GET assignment_groups with grading_period_id and scope_assignments_to_student). With no period current: the whole
 // course's groups and work (the total when the periods are not weighted), and, when any period has a weight, each
 // period's work (the total when they are). A total Canvas does not show the student is not read at all.
 function studentEnrollment(course){return (Array.isArray(course?.enrollments)?course.enrollments:[]).find(e=>record(e)&&['StudentEnrollment','student'].includes(e.type))||null;}
 function split(rows){
   const groups=[],assignments=[];
   for(const g of Array.isArray(rows)?rows:[]){
     if(!record(g))continue;
     const {assignments:inner,...meta}=g;
     groups.push(meta);
     for(const a of Array.isArray(inner)?inner:[])if(record(a))assignments.push({...a,assignment_group_id:a.assignment_group_id??g.id});
   }
   return {groups,assignments};
 }
 async function loadPeriods({course,id,list,request,signal}){
  const enrollment=studentEnrollment(course),current=idOf(enrollment?.current_grading_period_id);
  const scoped=pid=>list(`/api/v1/courses/${id}/assignment_groups?include[]=assignments&include[]=submission&grading_period_id=${pid}&scope_assignments_to_student=true&per_page=100`,{signal});
  if(current){
    const {groups,assignments}=split(await scoped(current));
    return {groups,assignments,period:{id:current,title:typeof enrollment.current_grading_period_title==='string'?enrollment.current_grading_period_title.slice(0,80):''}};
  }
  if(enrollment?.totals_for_all_grading_periods_option!==true)return {groups:[],assignments:[],periods:{hidden:true}};
  // (Canvas says whether the course's periods are weighted, has_weighted_grading_periods, with the same include; then the
  // periods are read only when they are weighted. An older answer without it: any period with a weight. Should Canvas
  // refuse the student the list of periods, nothing is handed on and the course is refused, as before 4.3.)
  const said=typeof course?.has_weighted_grading_periods==='boolean'?course.has_weighted_grading_periods:null;let listed=[];
  if(said!==false){
    try{
      const {data}=await request(`/api/v1/courses/${id}/grading_periods?per_page=100`,{signal});
      listed=(Array.isArray(data?.grading_periods)?data.grading_periods:[]).filter(p=>record(p)&&idOf(p.id));
    }catch(e){if(signal?.aborted||e?.name==='AbortError')throw e;return {groups:[],assignments:[]};}
  }
  const groups=await list(`/api/v1/courses/${id}/assignment_groups?per_page=100`,{signal}),assignments=await list(`/api/v1/courses/${id}/assignments?include[]=submission&per_page=100`,{signal});
  const weighted=said??listed.some(p=>(num(p.weight)||0)>0);let buckets=null;
  if(weighted){
    buckets=[];
    for(const p of listed){
      const rows=await scoped(idOf(p.id));
      buckets.push({id:idOf(p.id),weight:num(p.weight)||0,ids:split(rows).assignments.map(a=>idOf(a.id)).filter(Boolean)});
    }
  }
  return {groups,assignments,periods:{hidden:false,weighted,list:buckets||[]}};
 }

 const api={readRules,dropMarks,groupTotals,combineGroups,combinePeriods,loadPeriods,studentEnrollment};
 root.ReserveGradeRules=api;
 if(typeof module==='object'&&module.exports)module.exports=api;
})(globalThis);
