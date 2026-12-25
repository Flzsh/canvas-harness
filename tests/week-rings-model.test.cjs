'use strict';
// Progress (Home module): the counting rules of week-rings-model.js, under a fixed clock and explicit time zones.
const {test}=require('node:test'),assert=require('node:assert/strict');
const M=require('../extension/week-rings-model.js'),Core=require('../extension/core.js');
const NY='America/New_York';
const item=(id,dueAt,over={})=>({id:String(id),name:'Work '+id,courseId:'7',dueAt,state:'unsubmitted',submissionTypes:['online_upload'],...over});
// Wednesday 2026-12-02, noon in New York
const now=Date.parse('2026-12-02T17:00:00Z');
const run=(items,over={})=>M.tally(items,{now,timeZone:NY,...over});
const ids=list=>list.map(x=>String((x.item||x).id));

test('a week runs Monday to Sunday, the Sunday included, across a month and a year',()=>{
 assert.deepEqual(M.weekOf('2026-12-02'),{start:'2026-11-30',end:'2026-12-06'});
 assert.deepEqual(M.weekOf('2026-11-30'),{start:'2026-11-30',end:'2026-12-06'},'a Monday starts its own week');
 assert.deepEqual(M.weekOf('2026-12-06'),{start:'2026-11-30',end:'2026-12-06'},'a Sunday ends its own week');
 assert.deepEqual(M.weekOf('2026-12-07'),{start:'2026-12-07',end:'2026-12-13'});
 assert.deepEqual(M.weekOf('2026-12-31'),{start:'2026-12-28',end:'2027-01-03'},'the week of New Year');
 assert.deepEqual(M.weekOf('2027-01-03'),{start:'2026-12-28',end:'2027-01-03'});
 assert.deepEqual(M.weekOf('2028-02-29'),{start:'2028-02-28',end:'2028-03-05'},'a leap day');
 for(const bad of ['',null,'2026-13-01','2026-02-30','12/02/2026'])assert.equal(M.weekOf(bad),null);
});

test('the week is the student\'s own: Sunday 23:59 in New York is still this week, though Monday in UTC',()=>{
 const sunday=item(1,'2026-12-07T04:59:00Z'),monday=item(2,'2026-12-07T05:00:00Z'),mondayStart=item(3,'2026-11-30T05:00:00Z'),sundayBefore=item(4,'2026-11-30T04:59:00Z');
 const t=run([sunday,monday,mondayStart,sundayBefore]);
 assert.deepEqual(t.week,{start:'2026-11-30',end:'2026-12-06'});
 assert.deepEqual(ids(t.unfinished),['3','1'],'Monday 00:00 and Sunday 23:59 local are in, the minutes either side are not');
 assert.deepEqual(ids(t.before),['4'],'Sunday 23:59 of the week before is from before');
 // the same work for a student in UTC: the Sunday 23:59 (NY) item is Monday there, next week
 const utc=M.tally([sunday,monday,mondayStart,sundayBefore],{now,timeZone:'UTC'});
 assert.deepEqual(ids(utc.unfinished),['4','3'],'in UTC the week starts five hours earlier');
 assert.equal(utc.due,2);
 // and in Tokyo (UTC+9) the Monday 00:00 NY item is Monday 14:00, the Sunday-night one Monday 13:59
 const tokyo=M.tally([sunday,mondayStart],{now,timeZone:'Asia/Tokyo'});
 assert.deepEqual(tokyo.week,{start:'2026-11-30',end:'2026-12-06'});
 assert.deepEqual(ids(tokyo.unfinished),['3']);assert.deepEqual(ids(tokyo.before),[]);
});

test('weeks that change the clock keep their own Sunday night (spring forward and fall back)',()=>{
 // 2026-03-08: clocks go forward in New York (EDT, UTC-4, from 2:00)
 const spring=Date.parse('2026-03-04T17:00:00Z'),sRun=items=>M.tally(items,{now:spring,timeZone:NY});
 const s=sRun([item(1,'2026-03-09T03:59:00Z'),item(2,'2026-03-09T04:00:00Z'),item(3,'2026-03-02T05:00:00Z'),item(4,'2026-03-02T04:59:00Z')]);
 assert.deepEqual(s.week,{start:'2026-03-02',end:'2026-03-08'});
 assert.deepEqual(ids(s.unfinished),['3','1'],'Sunday 23:59 EDT in, Monday 00:00 EDT out; Monday 00:00 EST in');
 assert.deepEqual(ids(s.before),['4']);
 // 2026-11-01: clocks go back (EST, UTC-5, from 2:00)
 const fall=Date.parse('2026-10-28T16:00:00Z'),f=M.tally([item(1,'2026-11-02T04:59:00Z'),item(2,'2026-11-02T05:00:00Z'),item(3,'2026-10-26T04:00:00Z'),item(4,'2026-10-26T03:59:00Z')],{now:fall,timeZone:NY});
 assert.deepEqual(f.week,{start:'2026-10-26',end:'2026-11-01'});
 assert.deepEqual(ids(f.unfinished),['3','1']);assert.deepEqual(ids(f.before),['4']);
});

test('excused work leaves both numbers, even when it is also marked missing',()=>{
 const t=run([item(1,'2026-12-03T04:59:00Z',{state:'excused'}),item(2,'2026-12-03T04:59:00Z',{state:'excused',missing:true}),item(3,'2026-12-03T04:59:00Z',{state:'graded'}),item(4,'2026-11-20T04:59:00Z',{state:'excused'})]);
 assert.equal(t.due,1);assert.equal(t.done,1);assert.deepEqual(t.unfinished,[]);assert.deepEqual(t.before,[],'excused work is never from before either');
});

test('work handed in on Canvas counts from the start; it is done when Canvas has it or the student ticked it',()=>{
 const due='2026-12-04T04:59:00Z';
 const t=run([
  item(1,due),                                          // open
  item(2,due,{state:'submitted'}),                      // done
  item(3,due,{state:'graded'}),                         // done
  item(4,due,{state:'graded',missing:true}),            // the teacher's missing mark wins (core.isComplete)
  item(5,due,{state:'submitted',redoRequested:true}),   // asked to redo: open
  item(6,due,{submissionTypes:['online_quiz']}),        // a quiz: open
  item(7,due,{submissionTypes:['discussion_topic']}),   // a discussion: open
  item(8,due),                                          // ticked off by the student
  item(9,due),                                          // done another way (To hand in)
  item(10,due,{submissionTypes:['external_tool']})      // an outside tool: open
 ],{local:{'8':{checkedOff:true},'9':{checkedOff:true,doneReason:'paper'}}});
 assert.equal(t.due,10);assert.equal(t.done,4);
 assert.deepEqual(ids(t.unfinished).sort(),['1','10','4','5','6','7'].sort());
 assert.deepEqual(t.courses,[{id:'7',due:10,done:4,open:6}]);
});

test('graded work handed in on paper or not at all counts from the start too, as Up next lists it; a tick never changes the total',()=>{
 const due='2026-12-04T04:59:00Z',paper={submissionTypes:['on_paper'],state:'unknown',gradingType:'points'};
 const list=[
  item(1,due,paper),                                    // nothing known yet: open
  item(2,due,{...paper,state:'graded'}),                // graded: done
  item(3,due,paper),                                    // ticked: done
  item(4,due,{...paper,missing:true}),                  // missing: open
  item(5,due,{submissionTypes:['none'],state:'unknown'}), // no submission (a talk in class, say): open until graded or ticked
  item(6,'2026-11-25T04:59:00Z',paper)                  // a worksheet five days before this week, still open: from before
 ];
 const t=run(list,{local:{'3':{checkedOff:true}}});
 assert.equal(t.due,5);assert.equal(t.done,2);
 assert.deepEqual(ids(t.unfinished),['1','4','5']);
 assert.deepEqual(ids(t.before),['6'],'open paper work piles up as overdue like any graded work, as it does in Up next');
 // the upload and the worksheet both due Wednesday (the reviewer's case): the ring counts both from the start
 const pair=[item(10,due),item(11,due,paper)],open=run(pair),ticked=run(pair,{local:{'11':{checkedOff:true}}});
 assert.deepEqual([open.due,open.done,ids(open.unfinished).join()],[2,0,'10,11'],'the worksheet is in Unfinished');
 assert.deepEqual([ticked.due,ticked.done],[2,1],'ticking it off makes it done, the total stays 2');
 assert.deepEqual(M.kind(item(1,due,paper),{},Core.isWorkComplete),{done:false});
});

test('ungraded work (practice quizzes, surveys, not graded) waits for a sign: the student\'s tick counts it done, a missing or redo mark open',()=>{
 const due='2026-12-04T04:59:00Z';
 // a practice quiz as api.js withQuizzes makes it and core.js normalizes it: no submission ever comes with it
 const practice=Core.normalizeAssignment({id:'quiz-55',course_id:'7',name:'Practice quiz',due_at:due,submission_types:['online_quiz'],quiz_id:55,quiz:{id:55,quiz_type:'practice_quiz'},grading_type:'not_graded'},{id:'7',name:'Chemistry'});
 const survey=Core.normalizeAssignment({id:'quiz-56',course_id:'7',name:'Survey',due_at:due,submission_types:['online_quiz'],quiz_id:56,quiz:{id:56,quiz_type:'survey'},grading_type:'not_graded'},{id:'7',name:'Chemistry'});
 assert.equal(practice.gradingType,'not_graded');assert.equal(practice.state,'unsubmitted');
 const list=[
  practice,                                             // taken or not, Canvas never says: left out
  survey,                                               // ticked: done
  item(3,due,{submissionTypes:['not_graded'],state:'unknown'}),          // an ungraded task: left out
  item(4,due,{submissionTypes:['online_upload'],gradingType:'not_graded'}), // an ungraded upload, nothing yet: left out
  item(5,due,{submissionTypes:['online_upload'],gradingType:'not_graded',state:'submitted'}), // handed in: done
  item(6,due,{submissionTypes:[]}),                     // no types at all: left out
  item(7,due,{submissionTypes:['not_graded'],state:'unknown',redoRequested:true}), // asked to redo: open
  item(8,'2026-11-25T04:59:00Z',{submissionTypes:['not_graded'],state:'unknown'})  // an old ungraded task nobody marked: never from before
 ];
 const t=run(list,{local:{'quiz-56':{checkedOff:true}}});
 assert.equal(t.due,3);assert.equal(t.done,2);
 assert.deepEqual(ids(t.unfinished),['7']);
 assert.deepEqual(t.before,[],'ungraded work never piles up as overdue');
 assert.equal(M.kind(practice,{},Core.isWorkComplete),null,'the practice quiz is not counted while nothing is known');
 assert.deepEqual(M.kind(practice,{checkedOff:true},Core.isWorkComplete),{done:true},'ticked off: counted, and done');
 // the practice quiz alone: no ring that can never close, and no row that stays late for good
 const alone=run([practice],{now:Date.parse('2026-12-06T17:00:00Z')});
 assert.deepEqual([alone.due,alone.unfinished.length,alone.before.length],[0,0,0]);
});

test('the student\'s own tasks and reminders are not Canvas work',()=>{
 const t=run([item('local-1','2026-12-03T04:59:00Z'),item(2,'2026-12-03T04:59:00Z',{personal:true,state:'open'})]);
 assert.equal(t.due,0);assert.deepEqual(t.courses,[]);assert.equal(M.state(t),'empty');
});

test('this week\'s open work is soonest first and says when it is late; work from before is kept apart, the latest first',()=>{
 const t=run([item(1,'2026-12-05T04:59:00Z'),item(2,'2026-12-01T04:59:00Z'),item(3,'2026-12-02T16:59:00Z'),item(4,'2026-12-02T17:01:00Z'),
  item(5,'2026-11-19T04:59:00Z'),item(6,'2026-11-28T04:59:00Z'),item(7,'2026-11-20T04:59:00Z',{state:'submitted'}),item(8,'2026-12-10T04:59:00Z'),item(9,null),item(10,'not a date')]);
 assert.deepEqual(t.unfinished.map(x=>[x.item.id,x.late]),[['2',true],['3',true],['4',false],['1',false]]);
 assert.deepEqual(ids(t.before),['6','5'],'open work from before, the latest first; done work and next week are left out');
 assert.equal(t.due,4);assert.equal(t.done,0);
});

test('work from before goes back only as far as Up next does (14 days); locked work and older work are left to Up next',()=>{
 const edge=now-M.RECENT;assert.equal(M.RECENT,14*864e5);
 const t=run([
  item(1,new Date(edge).toISOString()),                 // exactly 14 days ago: still listed (Up next keeps due >= cutoff)
  item(2,new Date(edge-60000).toISOString()),           // a minute older: left to Up next's "older dated items"
  item(3,'2026-10-01T03:59:00Z',{missing:true}),        // two months old, marked missing: left out too
  item(4,'2026-11-25T04:59:00Z',{locked:true}),         // its window closed: nothing left to do here
  item(5,'2026-11-25T04:59:00Z'),                       // open, five days before the week: listed
  item(6,'2026-12-01T04:59:00Z',{locked:true})          // locked but due this week: still counted in the week
 ]);
 assert.deepEqual(ids(t.before),['5','1']);
 assert.equal(t.due,1);assert.deepEqual(ids(t.unfinished),['6']);
 // a sparse week: two dozen pieces from August and September never handed in, nothing due this week.
 // Progress shows its quiet drawing; the old pile stays in Up next's archive line.
 const stale=Array.from({length:24},(_,i)=>item(100+i,new Date(Date.parse('2026-09-30T03:59:00Z')-i*864e5*2).toISOString(),{missing:i%2===0}));
 const quiet=run(stale);assert.equal(M.state(quiet),'empty');assert.deepEqual(quiet.before,[]);assert.deepEqual(quiet.unfinished,[]);
});

test('rings follow the student\'s course order; a course not in it comes after',()=>{
 const due='2026-12-04T04:59:00Z';
 const t=run([item(1,due,{courseId:'9'}),item(2,due,{courseId:'8',state:'graded'}),item(3,due,{courseId:'7'}),item(4,due,{courseId:'8'}),item(5,due,{courseId:'5'})],{order:['8','7','9']});
 assert.deepEqual(t.courses.map(c=>[c.id,c.done,c.due]),[['8',1,2],['7',0,1],['9',0,1],['5',0,1]]);
 assert.equal(t.due,5);assert.equal(t.done,1);
});

test('the three states: nothing due this week, all of it done, and open work',()=>{
 const due='2026-12-04T04:59:00Z';
 assert.equal(M.state(run([])),'empty');
 assert.equal(M.state(run([item(1,'2026-11-27T04:59:00Z')])),'empty','only work from before: nothing due this week');
 assert.equal(run([item(1,'2026-11-27T04:59:00Z')]).before.length,1);
 assert.equal(M.state(run([item(1,due,{state:'graded'}),item(2,due,{state:'submitted'})])),'done');
 assert.equal(M.state(run([item(1,due,{state:'graded'}),item(2,due)])),'open');
 assert.equal(M.state(null),'empty');
});

test('the day can be given; nothing is read from the clock or the page beyond what is passed in',()=>{
 const t=M.tally([item(1,'2026-12-10T04:59:00Z')],{now,timeZone:NY,today:'2026-12-09'});
 assert.deepEqual(t.week,{start:'2026-12-07',end:'2026-12-13'});assert.equal(t.due,1);
 const calls=[];M.tally([item(1,'2026-12-03T04:59:00Z')],{now,timeZone:NY,dayOf:v=>{calls.push(v);return Core.dayKey(v,NY);},isDone:()=>false});
 assert.ok(calls.length>=2);
 assert.deepEqual(M.tally('not a list',{now,timeZone:NY}).courses,[]);
});
