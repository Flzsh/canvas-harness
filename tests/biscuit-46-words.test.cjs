'use strict';
// The two or three words a tired student types: a day alone, one course's late work, a plan for one course, a subject that is not
// taken, new grades, new announcements. Each read as what it says.
const {test}=require('node:test'),assert=require('node:assert/strict'),{world}=require('../scripts/biscuit-46-eval.cjs');
const Engine=require('../extension/biscuit-engine.js'),Answer=require('../extension/biscuit-answer.js'),engine=Engine.create(),D=864e5;
const ask=(line,s=world())=>{const c=engine.evaluate(line,s,{});return {c,a:Answer.build(c,s,{},{line})};},names=a=>a.rows.filter(r=>r.type==='work').map(r=>r.name);
const bare=()=>({...world(),assignments:[],workItems:[],planner:[],announcements:[]});

test('a day alone is what is due then',()=>{
 for(const line of ['today','Today','tdy','TDY','today?'])assert.deepEqual([ask(line).a.kind,ask(line).a.title,names(ask(line).a)],['list','Due today',['Cell Respiration Worksheet','Preterite vs Imperfect Practice']],line);
 for(const line of ['friday','fri','Friday','on friday','this friday'])assert.deepEqual([ask(line).a.title,names(ask(line).a)],['Due on Friday',['Unit 4 Test: Energy in Cells','Vocab Quiz 9']],line);
 for(const [line,first,n] of [['tomorrow','Problem Set 7.3: Logarithms',2],['tmrw','Problem Set 7.3: Logarithms',2],['monday','Literary Analysis Essay Draft',1],['sat','Self-Portrait Sketch',1],['weekend','Self-Portrait Sketch',1],['this weekend','Self-Portrait Sketch',1],['what is due this weekend','Self-Portrait Sketch',1],['next tuesday','DBQ Practice: Reconstruction',1],['whats due next tuesday','DBQ Practice: Reconstruction',1],['next week','Literary Analysis Essay Draft',3],['this week','Cell Respiration Worksheet',11]]){const {a}=ask(line);assert.equal(a.kind,'list',line);assert.equal(names(a)[0],first,line);assert.equal(names(a).length,n,line);}
 // a day with nothing: it says so, and what comes next
 const sun=ask('sunday');assert.match(sun.c.message,/^Nothing due on Sunday\. Next: /);for(const line of ['today','friday','weekend','next week'])assert.match(ask(line,bare()).c.message,/^Nothing due /,line);
 // no task called "Sat" is made, no announcement opened
 for(const line of ['sat','sun','mon','today','friday','weekend'])assert.equal(ask(line).c.next.action,'find',line);
 // a page about the day still opens as a place when a place is named
 assert.equal(ask('open today').c.next.action,'module');assert.equal(ask('plan today').c.next.action,'plan');
});
test('one course\'s late work is that course\'s, however it is put',()=>{
 for(const line of ['late bio work','missing bio work','bio late work','late work bio','late bio hw','bio missing','overdue bio','what am i missing in bio','what bio work is late','anything late in bio','bio stuff i missed']){const {c,a}=ask(line);assert.equal(c.next.action,'find',line);assert.deepEqual(names(a),['Enzyme Lab Pre-lab Questions'],line);assert.match(a.title,/^Late in /,line);}
 const none=ask('late art work');assert.equal(none.c.message,'Nothing late in Studio Art.');
 // all of it, the rules about it, and catching up stay what they were
 for(const [line,re] of [['late work',/Gilded Age/],['catch up on bio',/./],['is late work ok in bio',/./],['can i turn in bio late',/./],['how many points off for late bio work',/./]])assert.ok(!/late-course/.test(ask(line).c.understanding?.reason||''),line+' '+re);
});
test('a plan for one course has that course and no other',()=>{
 for(const line of ['plan bio hw','plan bio','plan my bio homework','plan bio tonight','can you plan bio','make a plan for bio']){const {c,a}=ask(line);assert.equal(c.next.action,'plan',line);assert.ok(names(a).length,line);assert.deepEqual([...new Set(a.rows.filter(r=>r.course).map(r=>r.course.id))],['301'],line);}
 assert.deepEqual([...new Set(ask('plan bio and spanish').a.rows.filter(r=>r.course).map(r=>r.course.id))].sort(),['301','305']);
 const t=ask('plan art homework tomorrow');assert.equal(t.c.next.fields.date,'2026-12-09');assert.deepEqual([...new Set(names(t.a))],['Self-Portrait Sketch']);
 // what may be planned is only that course's work, so nothing of another course can be saved with it
 const ids=ask('plan bio hw').c.next.fields.itemIds,own=new Set(world().assignments.filter(v=>String(v.courseId)==='301').map(v=>String(v.id)));assert.ok(ids.length&&ids.every(id=>own.has(id)));
 for(const line of ['plan tonight','plan my homework','plan','plan tomorrow','plan my week','plan everything except bio'])assert.ok(!ask(line).c.next.fields?.itemIds,line);
 const done=ask('plan art',{...world(),assignments:world().assignments.filter(v=>String(v.courseId)!=='307'),workItems:[],planner:[]});assert.match(done.c.message,/^Nothing to plan in Studio Art/);
});
test('a subject the student does not take: said, not guessed, not "Which course?"',()=>{
 for(const line of ['chem hw','chem homework','chem test','chem grade','chem','plan chem hw','late chem work','whats due in chem','my chem class','when is my chem test']){const {c}=ask(line);assert.equal(c.message,'I don\u2019t see a chem class in your Canvas.',line);assert.equal(c.next.action,'chat',line);assert.doesNotMatch(JSON.stringify(c.items),/course-grade|Collisions/,line);}
 assert.match(ask('econ hw').c.message,/^I don\u2019t see an econ class/);
 for(const line of ['bio hw','spanish hw','art hw','physics test','apush homework','explain chem bonds','note: chem hw','add chem hw to my list'])assert.doesNotMatch(ask(line).c.message,/I don\u2019t see/,line);
 // the subject is in the title of something they have: that is not a class they lack
 const s=world();s.assignments=[...s.assignments,{...s.assignments[0],id:'q1',title:'Chem review for physics',name:'Chem review for physics'}];assert.doesNotMatch(ask('chem hw',s).c.message,/I don\u2019t see/);
});
test('schoolwork is homework, and with nothing due either word says so',()=>{
 const same=ask('hw');for(const line of ['schoolwork','my schoolwork','school work','classwork','homework']){const {c,a}=ask(line);assert.equal(c.next.action,same.c.next.action,line);assert.deepEqual(names(a),names(same.a),line);}
 for(const line of ['hw','homework','schoolwork'])assert.equal(ask(line,bare()).c.message,'Nothing is due. You\u2019re free.',line);
});
test('"new grades" and "any new grades" are one question',()=>{
 const news={...world(),news:[{id:'g',kind:'graded',ref:'p2',courseId:'306',title:'Lab: Collisions'},{id:'w',kind:'work',ref:'a2',courseId:'302',title:'Quiz 7A'}]};
 for(const s of [world(),news]){const want=ask('any new grades',s).c;for(const line of ['new grades','newest grades','latest grades','recent grades','any new scores','show me new grades','do i have any new grades']){const {c}=ask(line,s);assert.deepEqual([c.next.action,c.next.fields,c.message],[want.next.action,want.next.fields,want.message],line);}}
 assert.equal(ask('new grades',news).c.message,'1 new grade: Lab: Collisions 31 / 40.');
 for(const line of ['new','news','updates'])assert.equal(ask(line,news).c.next.fields?.tab,'whats-new',line);
 for(const line of ['my grades','grades','hide recent grades','new york essay'])assert.notEqual(ask(line).c.next.fields?.tab,'whats-new',line);
});
test('new announcements are posts to read, not work to plan',()=>{
 for(const line of ['new announcements','any new announcements','unread announcements','latest announcements']){const {a}=ask(line);assert.equal(a.kind,'messages',line);assert.equal(a.title,'Announcements',line);{const act=a.acts.find(x=>x.primary)||a.acts[0];assert.equal(act.label,'Open course hub',line);assert.equal(act.fields.tab,'course-hub',line);assert.ok(act.fields.courseId,line);}assert.ok(a.rows.every(r=>r.type!=='work'),line);assert.ok(!a.acts.some(x=>x.intent==='plan'),line);assert.doesNotMatch(JSON.stringify(a.acts),/Plan these/,line);}
 // one post found by its words is a post too: no "Plan it", no "Mark done"
 const one=ask('bring your sketchbook').a;assert.equal(one.kind,'messages');assert.equal(one.rows[0].name,'Bring your sketchbook Friday');assert.doesNotMatch(JSON.stringify([one.acts,one.follow]),/plan|complete|focus/i);
 assert.equal(ask('new announcements',bare()).c.message,'No new announcements.');
});
test('a subject with no class here can still be studied, asked about with the AI, or put on the list',()=>{
 const S=world();for(const line of ['study chem','focus on chem','study for chem']){const c=engine.evaluate(line,S,{});assert.equal(c.next.action,'focus',line);assert.equal(c.next.fields.itemId,undefined,line);assert.equal(c.message,'25 minutes on chem.',line);}
 for(const line of ['quiz me chem','test me on anatomy'])assert.equal(engine.evaluate(line,S,{}).next.action,'ai',line);
 assert.equal(engine.evaluate('i still need to do the cs lab',S,{}).next.action,'task');assert.match(engine.evaluate('chem hw',S,{}).message,/^I don’t see a chem class/);
 assert.equal(engine.evaluate('study bio',S,{}).next.fields.itemId,'b1','and "study bio" starts on bio');
});
test('"study hall" goes to the Focus room and says so; a reminder about something is about it',()=>{
 const S=world(),c=engine.evaluate('study hall',S,{}),a=Answer.build(c,S,{},{line:'study hall'});assert.equal(a.title,'Focus room');assert.equal(a.rows.length,0);
 assert.match(engine.evaluate('remind me about bio lab at 5pm',S,{}).message,/^Remind you about /);assert.match(engine.evaluate('remind me to call mom at 5pm',S,{}).message,/^Remind you to call mom, /);
});
test('behind, missing and anything mistyped are still asked about the work left behind, never a grade',()=>{
 const want=ask('am i behind').c.message;for(const line of ['am i beihnd','am i behnd'])assert.equal(ask(line).c.message,want,line);
 const missed=ask('did i miss anything').c.message;for(const line of ['did i miss aything','did i miss anythng'])assert.equal(ask(line).c.message,missed,line);
});
test('what is owed for a lab is that lab, due or late; owed in a class stays in that class',()=>{
 assert.match(ask('what do i still owe for bio lab').c.message,/^Enzyme Lab Pre-lab Questions/);assert.equal(ask('what do i owe in physics').c.message,'Nothing late in Physics.');assert.match(ask('what do i owe in bio').c.message,/^1 thing late in AP Bio/);
});
