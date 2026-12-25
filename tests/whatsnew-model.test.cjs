'use strict';
// What's new: the pure comparison (extension/whatsnew-model.js).
const {test}=require('node:test'),assert=require('node:assert/strict');
const M=require('../extension/whatsnew-model.js');
const ORIGIN='https://school.instructure.com',T0=Date.parse('2026-12-01T15:00:00Z'),H=3600000;
const at=h=>new Date(T0+h*H).toISOString();
const course=(id,name)=>({id,name});
const COURSES=[course('1','Chemistry'),course('2','History')];
// A posted grade (posted_at set) or one still held back by the teacher (posted_at present and empty).
const graded=(when,{posted=true,score=9}={})=>({workflow_state:'graded',graded_at:when,score:posted?score:null,grade:posted?String(score):null,posted_at:posted?when:null,submission_comments:undefined});
const work=(id,course_id,extra={})=>({id,course_id,name:'Lab '+id,due_at:at(48),submission:{workflow_state:'unsubmitted'},...extra});
function snap(h,assignments,extra={}){return {origin:ORIGIN,user:{id:'7'},courses:COURSES,assignments,fetchedAt:at(h),partial:false,errors:[],...extra};}
function look(h,assignments,extra={},more={}){return {...M.fromSnapshot(snap(h,assignments,extra)),...more};}
const ids=d=>d.items.map(i=>i.id);
const kinds=d=>d.items.map(i=>i.kind).sort();

test('the first look is quiet: it becomes the baseline, and only announcements still unread in Canvas are new',()=>{
 const anns=M.announcementsFrom([{id:'50',context_code:'course_1',title:'Lab moved',posted_at:at(-5),read_state:'unread'},{id:'51',context_code:'course_2',title:'Read already',posted_at:at(-6),read_state:'read'}],['1','2']);
 const d=M.observe(null,look(0,[work('10','1',{submission:graded(at(-2))}),work('11','2')],{},{announcements:anns,files:{1:{rows:[{id:'90',title:'Notes.pdf',createdAt:at(-1)}],complete:true}}}),T0);
 assert.deepEqual(ids(d),['announcement:1:50']);
 assert.equal(d.items[0].at,at(-5),'dated by Canvas when it falls before this look');
 assert.deepEqual(Object.keys(d.baseline.work).sort(),['1:10','2:11']);
 assert.deepEqual(d.baseline.files,{1:['90']});
 assert.equal(d.observedAt,at(0));
});

test('a posted grade is new; a grade the teacher still holds back is not shown, not counted and not kept',()=>{
 let d=M.observe(null,look(0,[work('10','1'),work('11','1')]),T0);
 d=M.observe(d,look(1,[work('10','1',{submission:graded(at(.5))}),work('11','1',{submission:graded(at(.5),{posted:false})})]),T0+H);
 assert.deepEqual(ids(d),['graded:1:10:'+at(.5)]);
 assert.equal(d.items[0].kind,'graded');assert.equal(d.items[0].path,'/courses/1/assignments/10');
 const saved=JSON.stringify(d);assert.ok(!/"score"|"grade"\s*:/.test(saved),'no score or grade is ever written to the record');
 assert.equal(d.baseline.work['1:11'].g,'','the held-back grade leaves no trace');
 d=M.observe(d,look(2,[work('10','1',{submission:graded(at(.5))}),work('11','1',{submission:graded(at(1.5))})]),T0+2*H);
 assert.deepEqual(ids(d).sort(),['graded:1:10:'+at(.5),'graded:1:11:'+at(1.5)].sort(),'posted later: then it is new');
});

test('the teacher taking a posted grade back removes its row',()=>{
 let d=M.observe(null,look(0,[work('10','1')]),T0);
 d=M.observe(d,look(1,[work('10','1',{submission:graded(at(.5))})]),T0+H);assert.equal(d.items.length,1);
 d=M.observe(d,look(2,[work('10','1',{submission:graded(at(.5),{posted:false})})]),T0+2*H);
 assert.deepEqual(d.items,[]);
});

test('new work is new only in a course seen before; a course that just appeared is quiet',()=>{
 let d=M.observe(null,{...look(0,[work('10','1')]),courses:[course('1','Chemistry')]},T0);
 d=M.observe(d,look(1,[work('10','1'),work('12','1'),work('quiz-5','1'),work('30','2')]),T0+H);
 assert.deepEqual(ids(d).sort(),['work:1:12','work:1:quiz-5']);
 const quiz=d.items.find(i=>i.ref==='quiz-5');assert.equal(quiz.path,'/courses/1/quizzes/5');assert.equal(quiz.dueAt,at(48));
 d=M.observe(d,look(2,[work('10','1'),work('12','1'),work('quiz-5','1'),work('30','2'),work('31','2')]),T0+2*H);
 assert.ok(ids(d).includes('work:2:31'),'the course is known from its first look on');
});

test('a course that failed to load, or an unexplained partial look, changes nothing',()=>{
 let d=M.observe(null,look(0,[work('10','1'),work('20','2')]),T0);
 d=M.observe(d,look(1,[work('10','1'),work('11','1')],{partial:true,errors:[{courseId:'2'}]}),T0+H);
 assert.deepEqual(ids(d),['work:1:11']);assert.ok(d.baseline.work['2:20'],'the failed course keeps its baseline');
 const before=JSON.stringify(d.baseline.work);
 d=M.observe(d,look(2,[],{partial:true,errors:[]}),T0+2*H);
 assert.equal(JSON.stringify(d.baseline.work),before);assert.deepEqual(ids(d),['work:1:11']);
});

test('ids come from the thing: two tabs seeing the same change find it once, and an old look cannot overwrite a newer one',()=>{
 const base=M.observe(null,look(0,[work('10','1')]),T0);
 const a=M.observe(base,look(1,[work('10','1'),work('11','1')]),T0+H);
 const b=M.observe(a,look(1.2,[work('10','1'),work('11','1')]),T0+1.2*H);
 assert.deepEqual(ids(b),['work:1:11']);
 assert.deepEqual(M.observe(b,look(.5,[]),T0+2*H),b,'stale');
 assert.deepEqual(M.observe(b,look(30,[]),T0+2*H),b,'from the future');
});

test('teacher comments: the first count is the baseline, more comments later are new, one row per piece of work',()=>{
 let d=M.observe(null,look(0,[work('10','1',{submission:graded(at(-24))})]),T0);
 d=M.observe(d,look(1,[work('10','1',{submission:graded(at(-24))})],{},{feedback:{'1:10':1}}),T0+H);
 assert.deepEqual(d.items,[],'first count: quiet');assert.equal(d.baseline.work['1:10'].c,1);
 d=M.observe(d,look(2,[work('10','1',{submission:graded(at(-24))})],{},{feedback:{'1:10':2}}),T0+2*H);
 assert.deepEqual(ids(d),['comment:1:10:2']);
 d=M.observe(d,look(3,[work('10','1',{submission:graded(at(-24))})]),T0+3*H);
 assert.deepEqual(ids(d),['comment:1:10:2'],'no count this time: nothing changes');assert.equal(d.baseline.work['1:10'].c,2);
 d=M.observe(d,look(4,[work('10','1',{submission:graded(at(-24))})],{},{feedback:{'1:10':3}}),T0+4*H);
 assert.deepEqual(ids(d),['comment:1:10:3'],'the newer comment row takes the older one’s place');
 // A grade with a comment at once: one row that says both.
 let e=M.observe(null,look(0,[work('10','1')]),T0);
 e=M.observe(e,look(1,[work('10','1',{submission:graded(at(.5))})],{},{feedback:{'1:10':1}}),T0+H);
 assert.deepEqual(e.items.map(i=>[i.kind,i.comment===true]),[['graded',true]]);
 // Comments the snapshot itself lists count the teacher's only.
 assert.equal(M.teacherComments({user_id:'7',submission_comments:[{author_id:'7'},{author_id:'3'},{author:{id:'4'}}]},'7'),2);
 assert.equal(M.teacherComments({user_id:'7'},'7'),null,'not listed: unknown');
});

test('needsFeedback asks only about work graded since the last look in a course seen before',()=>{
 const d=M.observe(null,look(0,[work('10','1'),work('11','1'),work('quiz-3','1')]),T0);
 const next=look(1,[work('10','1',{submission:graded(at(.5))}),work('11','1'),work('quiz-3','1',{submission:graded(at(.5))})]);
 assert.deepEqual(M.needsFeedback(d,next),[{courseId:'1',id:'10'}]);
 assert.deepEqual(M.needsFeedback(null,next),[],'nothing on the first look');
});

test('announcements: read in Canvas means gone; an unknown read changes nothing; hidden ones never count',()=>{
 const rows=(...list)=>M.announcementsFrom(list,['1','2']);
 let d=M.observe(null,look(0,[],{},{announcements:rows()}),T0);
 d=M.observe(d,look(1,[],{},{announcements:rows({id:'60',context_code:'course_1',title:'Quiz Friday',posted_at:at(.5)},{id:'61',context_code:'course_2',title:'Locked',posted_at:at(.5),locked_for_user:true},{id:'62',context_code:'course_9',title:'Other course',posted_at:at(.5)})}),T0+H);
 assert.deepEqual(ids(d),['announcement:1:60'],'after the first look a new one counts even without a read state');
 assert.equal(d.items[0].path,'/courses/1/discussion_topics/60');
 d=M.observe(d,look(2,[]),T0+2*H);assert.deepEqual(ids(d),['announcement:1:60'],'the list could not be read: kept');
 d=M.observe(d,look(3,[],{},{announcements:rows({id:'60',context_code:'course_1',title:'Quiz Friday',posted_at:at(.5),read_state:'read'})}),T0+3*H);
 assert.deepEqual(d.items,[],'read in Canvas');
 d=M.observe(d,look(4,[],{},{announcements:rows({id:'60',context_code:'course_1',title:'Quiz Friday',posted_at:at(.5),read_state:'unread'})}),T0+4*H);
 assert.deepEqual(d.items,[],'seen once: never new again');
 // A course that did not load this time was not asked about: its waiting announcement stays.
 d=M.observe(d,look(5,[],{},{announcements:rows({id:'63',context_code:'course_2',title:'Field trip',posted_at:at(4.5),read_state:'unread'})}),T0+5*H);
 assert.deepEqual(ids(d),['announcement:2:63']);
 d=M.observe(d,look(6,[],{partial:true,errors:[{courseId:'2'}]},{announcements:M.announcementsFrom([],['1'])}),T0+6*H);
 assert.deepEqual(ids(d),['announcement:2:63']);
 assert.deepEqual(M.announcementsFrom([{id:'70',context_code:'course_1',locked:true},{id:'71',context_code:'course_1',published:false},{id:'72',context_code:'course_1',user_can_see_posts:false},{id:'73',context_code:'course_1',workflow_state:'deleted'}],['1']),[],'what the teacher holds back never counts');
});

test('files: a course’s first answer is its baseline, new files are new, a refusal is unknown, gone files leave',()=>{
 const f=(...list)=>({rows:M.filesFrom(list),complete:true});
 let d=M.observe(null,look(0,[],{},{files:{1:f({id:'90',display_name:'Syllabus.pdf'})}}),T0);
 d=M.observe(d,look(1,[],{},{files:{1:f({id:'90'},{id:'91',display_name:'Week 3 notes.pdf',created_at:at(.5)},{id:'92',display_name:'Key',hidden:true},{id:'93',display_name:'Later',locked_for_user:true}),2:f({id:'95',display_name:'Map.png'})}}),T0+H);
 assert.deepEqual(ids(d),['file:1:91'],'hidden and locked files are left out; course 2’s first answer is quiet');
 assert.equal(d.items[0].title,'Week 3 notes.pdf');assert.equal(d.items[0].path,'/courses/1/files/91');
 d=M.observe(d,look(2,[],{},{files:{}}),T0+2*H);assert.deepEqual(ids(d),['file:1:91'],'refused: unknown, kept');
 d=M.observe(d,look(3,[],{},{files:{1:f({id:'90'})}}),T0+3*H);
 assert.deepEqual(d.items,[],'deleted in Canvas');assert.deepEqual(d.baseline.files[1],['90']);
});

test('files: an old file that moves up into the newest ten (a newer one deleted) is not new; one put up between two file reads is',()=>{
 // Twelve files; the reads list the newest ten. The teacher deletes one of them: the 11th-newest (41 days old) moves up.
 const file=(n,days)=>({id:String(900+n),display_name:'File '+n,created_at:new Date(T0-days*864e5).toISOString()});
 const all=Array.from({length:12},(_,n)=>file(n,n+30*(n>=10)));
 const top=list=>({rows:M.filesFrom(list.slice(0,10)),complete:false});
 let d=M.observe(null,look(0,[],{},{files:{1:top(all)}}),T0);
 d=M.observe(d,look(1,[],{},{files:{1:top(all.filter(f=>f.id!=='903'))}}),T0+H);
 assert.deepEqual(d.items,[],'the 11th file, 41 days old, is not news');assert.ok(d.baseline.files[1].includes('910'),'it joins the baseline quietly');
 // Files are read every 30 minutes, looks happen more often: a file put up after the last FILE read but before the last
 // look (which read no files) is still new at the next file read.
 let e=M.observe(null,look(0,[],{},{files:{1:{rows:M.filesFrom([file(0,1)]),complete:true}}}),T0);
 e=M.observe(e,look(.2,[]),T0+.2*H);
 e=M.observe(e,look(.6,[],{},{files:{1:{rows:M.filesFrom([file(0,1),{id:'950',display_name:'Week 8.pdf',created_at:at(.1)}]),complete:true}}}),T0+.6*H);
 assert.deepEqual(ids(e),['file:1:950']);assert.equal(e.items[0].at,at(.1),'dated when Canvas put it up');assert.equal(e.baseline.filesAt[1],at(.6));
 // A file put up long ago that opened to students only now (its unlock date) is new; one with no date cannot be told new.
 e=M.observe(e,look(1.2,[],{},{files:{1:{rows:M.filesFrom([file(0,1),{id:'950',created_at:at(.1)},{id:'951',display_name:'Answers.pdf',created_at:at(-40*24),unlock_at:at(1)},{id:'952',display_name:'Undated'}]),complete:true}}}),T0+1.2*H);
 assert.deepEqual(ids(e).sort(),['file:1:950','file:1:951']);
 // A record from before filesAt existed falls back to the last look.
 const old=JSON.parse(JSON.stringify(e));delete old.baseline.filesAt;assert.deepEqual(M.clean(old).baseline.filesAt,{});
});

test('comments on group work and peer-reviewed work count only the course’s listed teachers, never a classmate',()=>{
 const sub={user_id:'7',submission_comments:[{author_id:'3'},{author_id:'44'},{author_id:'7'}]};
 assert.equal(M.teacherComments(sub,'7'),2,'work of their own: anyone but the student is staff');
 assert.equal(M.teacherComments(sub,'7',{shared:true}),null,'group or peer work with no teacher list: not known');
 assert.equal(M.teacherComments(sub,'7',{shared:true,staff:new Set(['3'])}),1,'only the teacher');
 assert.ok(M.sharedWork({peer_reviews:true})&&M.sharedWork({group_category_id:'5'})&&!M.sharedWork({group_category_id:null,peer_reviews:false}));
 assert.deepEqual([...M.staffFrom([{id:'1',teachers:[{id:'3'},{id:'x'}]},{id:'9',teachers:[{id:'4'}]},{id:'2'}],['1','2']).entries()].map(([k,v])=>[k,[...v]]),[['1',['3']]]);
 // In the snapshot (no teacher list there) a group assignment's comments are not counted at all.
 const obs=look(0,[work('10','1',{group_category_id:'5',submission:{...graded(at(-1)),submission_comments:[{author_id:'44'}]}}),work('11','1',{submission:{...graded(at(-1)),submission_comments:[{author_id:'3'}]}})]);
 assert.deepEqual(obs.work.map(w=>[w.id,w.teacher,w.shared===true]),[['10',null,true],['11',1,false]]);
});

test('restore: rows put away come back in their old order, with what was found meanwhile; what changed since is left as it is',()=>{
 const base=[work('10','1'),work('11','1'),work('12','2')],start=M.observe(null,look(0,base,{},{announcements:[],files:{2:{rows:[],complete:true}}}),T0);
 const all=[work('10','1',{submission:graded(at(1))}),work('11','1'),work('12','2'),work('13','1',{name:'Reading'}),work('14','2',{name:'Map'})];
 const seen=M.observe(start,look(2,all,{},{announcements:M.announcementsFrom([{id:'50',context_code:'course_1',title:'Trip',posted_at:at(1.5),read_state:'unread'}],['1','2']),files:{2:{rows:[{id:'90',title:'Notes.pdf',createdAt:at(1.2)}],complete:true}}}),T0+2*H);
 const order=ids(seen);assert.equal(order.length,5);const away=M.dismissAll(seen);
 assert.deepEqual(ids(M.restore(away,seen.items)),order);assert.deepEqual(M.restore(away,seen.items),seen,'as if nothing had been pressed');
 assert.deepEqual(ids(M.restore(M.dismiss(seen,[order[2]]),seen.items.filter(i=>i.id===order[2]))),order);
 assert.deepEqual(M.restore(seen,seen.items),seen,'a row that is there is not doubled');
 // a look between: a newer grade, a piece of work and a file gone, one new row
 const later=M.observe(away,look(3,[work('10','1',{submission:graded(at(2.5),{score:7})}),work('11','1'),work('12','2'),work('14','2',{name:'Map'}),work('15','1',{name:'New one'})],{},{files:{2:{rows:[],complete:true}}}),T0+3*H);
 assert.deepEqual(ids(later).sort(),['graded:1:10:'+at(2.5),'work:1:15']);
 assert.deepEqual(ids(M.restore(later,seen.items)).sort(),['announcement:1:50','graded:1:10:'+at(2.5),'work:1:15','work:2:14']);
 assert.deepEqual(ids(M.restore(M.dismissAll(later),seen.items)).sort(),['announcement:1:50','work:2:14'],'the older grade does not come back for the newer one, put away or not');
 // an older comment does not come back beside a newer one or a newer grade
 const said=(n,at,o={})=>({id:'comment:1:11:'+n,kind:'comment',courseId:'1',ref:'11',title:'Lab 11',course:'Chemistry',at,...o}),c2={...later,items:[],baseline:{...later.baseline,work:{...later.baseline.work,'1:11':{g:'',c:2}}}};
 assert.deepEqual(ids(M.restore(c2,[said(1,at(1))])),[]);assert.deepEqual(ids(M.restore(c2,[said(2,at(1))])),['comment:1:11:2']);
 assert.deepEqual(M.restore(null,seen.items),M.empty(),'a record cleared meanwhile stays cleared');assert.throws(()=>M.restore({version:99},seen.items));
});
test('a dismissed row stays dismissed, and Clear all clears the list without forgetting what was seen',()=>{
 let d=M.observe(null,look(0,[work('10','1')]),T0);
 d=M.observe(d,look(1,[work('10','1'),work('11','1'),work('12','1')]),T0+H);
 d=M.dismiss(d,['work:1:11']);assert.deepEqual(ids(d),['work:1:12']);
 d=M.observe(d,look(2,[work('10','1'),work('11','1'),work('12','1')]),T0+2*H);
 assert.deepEqual(ids(d),['work:1:12']);
 d=M.dismissAll(d);assert.deepEqual(d.items,[]);
 d=M.observe(d,look(3,[work('10','1'),work('11','1'),work('12','1')]),T0+3*H);
 assert.deepEqual(d.items,[]);
});

test('rows leave after 14 days and the list is bounded',()=>{
 let d=M.observe(null,look(0,[work('1','1')]),T0);
 const many=Array.from({length:120},(_,i)=>work(String(100+i),'1'));
 d=M.observe(d,look(1,[work('1','1'),...many]),T0+H);
 assert.equal(d.items.length,M.ITEM_LIMIT);
 assert.equal(M.rows(d,{now:T0+15*24*H}).length,0);
 d=M.observe(d,look(15*24,[work('1','1'),...many]),T0+15*24*H);assert.deepEqual(d.items,[]);
});

test('moved work comes from deadline changes: unread ones only, and rows group by course for the student’s visible courses',()=>{
 const history=[{id:'h1',assignmentId:'10',courseId:'1',title:'Lab 10',course:'Chemistry',before:at(24),after:at(72),observedAt:at(.2),read:false},{id:'h2',assignmentId:'11',courseId:'1',title:'Lab 11',course:'Chemistry',before:at(24),after:at(48),observedAt:at(.1),read:true}];
 const moved=M.movedRows(history,T0+H);
 assert.deepEqual(moved.map(r=>[r.id,r.kind,r.changeId,r.path]),[['moved:h1','moved','h1','/courses/1/assignments/10']]);
 let d=M.observe(null,look(0,[work('10','1'),work('20','2')]),T0);
 d=M.observe(d,look(1,[work('10','1'),work('20','2'),work('21','2'),work('12','1')]),T0+H);
 const all=M.rows(d,{moved,now:T0+H});
 assert.deepEqual(all.map(r=>r.id).sort(),['moved:h1','work:1:12','work:2:21']);
 assert.deepEqual(M.rows(d,{moved,visible:['1'],now:T0+H}).map(r=>r.courseId),['1','1'],'a hidden course stays out of the list and the count');
 const groups=M.group(all);assert.deepEqual(groups.map(g=>g.courseId).sort(),['1','2']);
 assert.ok(groups.every(g=>g.rows.every(r=>r.courseId===g.courseId)));
});

test('a saved record that cannot be read is refused, never silently replaced; links are always paths inside the course',()=>{
 assert.throws(()=>M.clean({version:9,baseline:{},items:[]}));
 assert.throws(()=>M.clean({version:1,observedAt:null,baseline:{courses:['1'],work:{},announcements:[],files:{}},items:[]}),/no date/);
 const d=M.clean({version:1,observedAt:at(0),baseline:{courses:['1'],work:{'1:10':{g:'nope',c:-1},'x:1':{g:'',c:null}},announcements:['5','javascript:1'],files:{1:['9','..']}},items:[{id:'work:1:10',kind:'work',courseId:'1',ref:'10',title:'A',at:at(0),path:'https://evil.example/'},{id:'x',kind:'graded',courseId:'1',ref:'../10',at:at(0)},{id:'y',kind:'secret',courseId:'1',ref:'1',at:at(0)}]});
 assert.deepEqual(d.baseline.work,{'1:10':{g:'',c:null}});assert.deepEqual(d.baseline.announcements,['5']);assert.deepEqual(d.baseline.files,{1:['9']});
 assert.deepEqual(d.items.map(i=>[i.id,i.path]),[['work:1:10','/courses/1/assignments/10']]);
});

test('the second pass belongs to the same look only, and its comments join the Graded row the first pass found',()=>{
 let d=M.observe(null,look(0,[work('10','1')]),T0);
 const look1=look(1,[work('10','1',{submission:graded(at(.5))})]);
 assert.deepEqual(M.observe(null,{...look1,again:true}),M.empty(),'no first pass: nothing');
 d=M.observe(d,look1,T0+H);assert.deepEqual(d.items.map(i=>[i.kind,i.comment===true]),[['graded',false]]);
 assert.deepEqual(M.observe(d,{...look(2,[work('10','1',{submission:graded(at(.5))})]),again:true,feedback:{'1:10':1}},T0+2*H),d,'another look’s second pass: refused');
 d=M.observe(d,{...look1,again:true,since:at(0),graded:['1:10'],feedback:{'1:10':2}},T0+H);
 assert.deepEqual(d.items.map(i=>[i.kind,i.comment===true]),[['graded',true]]);assert.equal(d.baseline.work['1:10'].c,2);
});
