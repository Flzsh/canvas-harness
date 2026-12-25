'use strict';
// Everyday lines, most of them short: what is due and when, a class by its nickname, subject or period, work told finished,
// late work, grades, class rules, reminders and things of the student's own, the timer, small talk. Seven invented students.
// The rules of right and wrong are in biscuit-46/everyday-check.cjs; `not` holds the lines that only sound like one of these.
const {test}=require('node:test'),assert=require('node:assert/strict');
const E=require('../extension/biscuit-engine.js'),C=require('../extension/biscuit-controls.js'),A=require('../extension/biscuit-answer.js'),Mind=require('../extension/biscuit-mind.js');
const M=require('../scripts/biscuit-42-eval.cjs'),K=require('./biscuit-46/everyday-check.cjs'),D=require('./biscuit-46/everyday.json'),W={a:require('./biscuit-42/world.cjs'),c:require('./biscuit-42/world-c.cjs'),...require('./biscuit-46/world-e.cjs')},engine=E.create();
const run=(line,s)=>M.run(line,{Engine:E,Controls:C,Answer:A},engine,s),student=(w,more)=>K.world(W[w],w,more);
const misses=(rows,not)=>rows.flatMap(x=>{const s=student(x.world,x.with),r=run(x.line,s),why=r.error?[r.error]:K.check(x.want,r,s,not);return why.length?[`${x.id} ${x.line} -> ${r.card?.next?.action} ${r.card?.message} (${why.join('; ')})`]:[];});
const DAY=864e5,row=(id,title,courseId,dueAt,more={})=>({id,title,name:title,courseId,kind:'assignment',workKind:'assignment',dueAt:dueAt===null?null:new Date(dueAt).toISOString(),points:10,url:'https://school.invalid/courses/'+courseId+'/assignments/'+id,description:'',missing:false,submitted:false,state:'unsubmitted',done:false,submissionTypes:['online_upload'],...more});

for(const w of ['a','c','e','f','g','h','i'])test('every everyday line of student '+w+' is answered',()=>{assert.deepEqual(misses(D.lines.filter(v=>v.world===w),false),[]);});
test('a line that only sounds like one of them is left to whoever knows it',()=>{assert.deepEqual(misses(D.not,true),[]);});

test('nothing is marked, planned or saved by the line alone: the card waits for its press',()=>{
 for(const line of ['stoich done','scratch the nutrition log','teacher already took my nutrition log','everything for today is done except french']){const s=student('c'),before=JSON.stringify(s.assignments);const r=run(line,s);assert.equal(JSON.stringify(s.assignments),before,line);assert.ok(['complete','none'].includes(r.card.next.action),line);}
 // a question, a plan and a wish are never work told finished
 for(const line of ['is the prelab in','gonna finish the lab report tmrw','wish the essay was done','should i scratch the lab report','no quiz friday right'])assert.notEqual(run(line,student('a')).card.next.action,'complete',line);
});
test('a list starts with what still helps: late within 14 days and coming work by date, then no date, then late for longer, the newest first',()=>{
 const s=student('a'),now=s.now,at=n=>now+n*DAY;s.assignments=[row('o1','Lab write-up 3','301',at(-89)),row('o2','Problem set 2','301',at(-80)),row('o3','Vocabulary check 4','301',at(-15)),row('n1','Unit 2 notes','301',at(-12)),row('d1','Reading log','301',null),row('t1','Cell worksheet','301',at(.2)),row('t2','Final essay plan','301',at(9)),row('p1','Old quiz','302',at(-75)),row('p2','Problem set 9','302',at(-2))];s.workItems=[];s.planner=[];s.personalTasks=[];
 const ids=line=>{const a=run(line,s).answer;return {a,rows:a.rows.map(v=>v.id),shown:(a.groups||[]).flatMap(g=>g.rows)};};
 for(const line of ['what do i have in bio','still owe bio','what do we have for bio']){const {a,rows,shown}=ids(line);assert.deepEqual(rows,['n1','t1','t2','d1','o3','o2','o1'],line);assert.deepEqual(shown,rows,line+': the groups keep that order, so a cut falls on the old tail');assert.match(a.summary,/^7 things · 4 late/,line);assert.equal(a.groups.at(-1).label,'Late for longer',line);
  assert.deepEqual(a.acts.find(v=>v.id==='plan-these').fields.itemIds,rows,line);}
 for(const line of ["what's late",'late work','what am i missing','anything overdue','missing assignments','stuff i never turned in']){const {a,rows,shown}=ids(line);assert.deepEqual(rows,['p2','n1','o3','p1','o2','o1'],line);assert.deepEqual(shown,rows,line);assert.match(a.summary,/^6 things · 6 late/,line);assert.equal(a.groups.length,1,line);}
 for(const line of ['bio missing','late in bio','late bio work'])assert.deepEqual(ids(line).rows,['n1','o3','o2','o1'],line);
 // the one asked for by its age is still that one
 assert.equal(ids('oldest late one').rows[0],'o1');
});
test('his own things keep their class, their repeat and what kind of day it is, and the card says so before it is saved',()=>{
 const s=student('a'),card=line=>{const r=run(line,s);assert.equal(r.card.next.action,'task',line+': '+r.card.message);return {f:r.card.next.fields,to:r.answer.rows[0].to+' '+(r.answer.rows[0].sub||''),text:JSON.stringify(r.answer.rows[0])};};
 let c=card('robotics every monday at 4');assert.deepEqual(c.f.repeat,{every:'week',interval:1,days:[1]});assert.equal(c.f.at,'16:00');assert.equal(c.f.name,'Robotics');assert.match(c.text,/Every Monday/);
 c=card('add bio poster due friday');assert.equal(c.f.courseId,'301');assert.equal(c.f.due,true);assert.equal(c.f.day,'2026-12-11');assert.match(c.text,/due Friday/i);
 c=card('add read ch 5 friday');assert.equal(c.f.at,undefined);assert.match(c.f.name,/ch 5/i);
 for(const [line,name,part] of [['moms birthday jan 29','Moms birthday',/Jan 29/],['take vitamins 8am daily','Take vitamins',/Every day/],['guitar tues thurs 6pm','Guitar',/Every Tuesday and Thursday/],['robotics is every wednesday so put it in, 3 to 5','Robotics',/Every Wednesday 3:00 PM · 2 h/]]){c=card(line);assert.equal(c.f.name,name,line);assert.match(c.text,part,line);}
 // a thing with no time, a day alone, a class and a day: not his own thing
 for(const line of ['monday','8am','bio friday','chapter 12 friday','no school monday'])assert.notEqual(run(line,s).card.next.action,'task',line);
});
test('a reminder with no time asks when, and each answer is a press; nothing is saved by the question',()=>{
 const s=student('a');let r=run('dont forget my clarinet',s);assert.equal(r.answer.kind,'choose');assert.equal(r.answer.title,'When should I remind you?');assert.equal(r.answer.stay,true);assert.ok(r.answer.rows.length);
 for(const v of r.answer.rows){assert.equal(v.pick.intent,'reminder');assert.equal(v.pick.fields.operation,'create');assert.ok(v.pick.fields.at>s.now);}
 r=run('remind: flashcards b4 bio test',s);const due=Date.parse(s.assignments.find(v=>v.id==='b3').dueAt);assert.equal(r.answer.summary,'Flashcards');for(const v of r.answer.rows){assert.equal(v.pick.fields.title,'flashcards');assert.ok(v.pick.fields.at>s.now&&v.pick.fields.at<due);}
});
test('a slip put right in the same line: what comes after takes the place of what it corrects',()=>{
 const s=student('a'),again=line=>Mind.early(line,s)?.again||'';
 assert.equal(run('focus 20 no make it 30',s).card.next.fields.minutes,30);assert.equal(again('whats due today i mean friday'),'whats due friday');
 for(const line of ['what do you mean','what does no late work mean','no wait','i mean it'])assert.equal(again(line),'',line);
});
test('a graded work says its score; with grades hidden it does not',()=>{
 const s=student('c');assert.equal(run('algorithms quiz',s).answer.summary,'CSP · 27 / 30 (90%)');s.settings={...s.settings,showGrades:false};assert.match(run('algorithms quiz',s).answer.summary,/Was due/);
});
test('an ordinary word is no nickname of a class',()=>{
 const s={now:Date.now(),courses:[{id:'1',name:'Spanish Conversation IV'},{id:'2',name:'Statistics and Data'},{id:'3',name:'Business and Cooperatives'}],assignments:[]};
 for(const line of ['show me the hold move space button','turn off stand pose','band','sand','drawing'])assert.equal(Mind.mend(line,s),line);
});
test('a word that every plain object knows is a word like any other, for the reader and for quick add',()=>{
 const P=require('../extension/planner-model.js'),words=['constructor','toString','valueOf','hasOwnProperty','__proto__'],frames=['X','java X worksheet due friday','X done','remind me to read X at 5','add X friday 5pm','what is X','open X','turn on X','focus on X','X hw','set X to X','X every monday at 4',"X's worksheet",'quiz me on X'];
 for(const w of ['a','c']){const s=student(w);for(const x of words)for(const f of frames){const line=f.replaceAll('X',x);let r;assert.doesNotThrow(()=>{r=run(line,s);},line);assert.ok(!r.error,line+': '+r.error);assert.doesNotMatch(JSON.stringify([r.card,r.answer]),/native code|\[object/,line);}
  // the line keeps its meaning: it is read as with any word nobody knows
  for(const x of words){const same=line=>{const c=run(line.replaceAll('X',x),s).card,d=run(line.replaceAll('X','zorbium'),s).card;assert.equal(c.next.action,d.next.action,line+' with '+x);return [c,d];};same('java X worksheet due friday');const [c]=same('add java X worksheet friday');assert.match(c.next.fields.name,new RegExp('java '+x+' worksheet','i'));}}
 for(const x of words)for(const f of frames){const line=f.replaceAll('X',x);let r;assert.doesNotThrow(()=>{r=P.parseQuick(line,'2026-12-08',{courses:[{id:'1',name:'AP Computer Science A'}],now:600});},line);assert.doesNotMatch(JSON.stringify(r),/native code|\[object|NaN/,line);}
 for(const x of words){const r=P.parseQuick('java '+x+' worksheet due friday','2026-12-08',{courses:[],now:600});assert.deepEqual([r.name,r.day,r.due],['java '+x+' worksheet','2026-12-11',true]);}
});
test('a part of an hour is a length, and a date alone is a date',()=>{
 const P=require('../extension/planner-model.js'),read=(t)=>{const r=P.parseQuick(t,'2026-12-08',{courses:[],now:600});return [r.name,r.day,r.estimate];};
 for(const [line,name,min] of [['read 3/4 of an hour','read',45],['3/4 of an hour of reading','reading',45],['essay 1/2 an hour','essay',30],['stretch 1/4 hour','stretch',15],['3/4 hr piano','piano',45],['three quarters of an hour math','math',45],['quarter of an hour stretch','stretch',15],['2/3 of an hour art','art',40]])assert.deepEqual(read(line),[name,'',min],line);
 for(const line of ['essay 3/4','essay due 3/4'])assert.deepEqual(read(line),['essay','2027-03-04',0],line);
 assert.equal(run('focus 3/4 of an hour on bio',student('a')).card.next.fields.minutes,45);
});
test('a date, a stretch of days, and which day it is due',()=>{
 const s=student('a'),ids=line=>{const r=run(line,s),v=r.answer;return (v.rows||[]).map(x=>x.id);};
 const day=(from,to)=>s.assignments.filter(v=>!v.submitted&&v.dueAt&&Date.parse(v.dueAt)>=Date.parse(from)&&Date.parse(v.dueAt)<Date.parse(to)).map(v=>v.id).sort();
 for(const line of ['anything on 12/10','whats due the 10th','day after tmrw','anything due dec 10'])assert.deepEqual(ids(line).filter(x=>day('2026-12-10T05:00Z','2026-12-11T05:00Z').includes(x)).sort(),day('2026-12-10T05:00Z','2026-12-11T05:00Z'),line);
 assert.deepEqual(ids('is the vocab quiz thurs or fri'),['e3']);assert.match(run('is the vocab quiz thurs or fri',s).card.message,/due Fri/);
 assert.match(run('everything thru friday',s).card.message,/due through Friday/);assert.match(run('rest of the week',s).card.message,/due the rest of the week/);
 // a date in a title, a fraction and a grade are none of these
 for(const line of ['10th grade','save the date','3/4 done with the lab report'])assert.doesNotMatch(run(line,s).card.message,/things? due/,line);
});
test('reminders in other words, and one for tonight asks the hour',()=>{
 const s=student('a');for(const line of ['remember me about permission slip friday','rmnd me feed the cat tmrw','poke me b4 the bio test'])assert.equal(run(line,s).card.next.action,'reminder',line);
 const r=run('can you bug me about my retainer tn',s);assert.equal(r.answer.summary,'My retainer');assert.deepEqual(r.answer.rows.map(v=>v.pick.fields.title),r.answer.rows.map(()=>'my retainer'));for(const v of r.answer.rows)assert.ok(v.pick.fields.at>s.now&&v.pick.fields.at<s.now+DAY);
 for(const line of ['remember me?','what do you remember about me'])assert.notEqual(run(line,s).card.next.action,'reminder',line);
});
test('a reminder counts back from the work it names, and a reason said after it is no part of it',()=>{
 const s=student('a'),lab=s.assignments.find(v=>v.id==='b2'),r=run('tell me a day before the lab report is due',s),f=r.card.next.fields;assert.equal(r.card.next.action,'reminder');assert.equal(f.itemId,'b2');assert.equal(f.at,Date.parse(lab.dueAt)-DAY);
 assert.equal(run('hey can you uh remind me to charge my camera tonight cause the shoot is tomorrow',s).card.next.fields.title,'charge my camera');assert.equal(run('remind me to study cause and effect',s).card.next.fields.title,'study cause and effect');
 assert.match(run('ping me b4 bed',s).card.message,/What should I remind you about before bed\?/);assert.equal(run('ping me b4 bed',s).card.next.action,'chat');
});
test('two days in one ask, two works side by side, two classes side by side',()=>{
 const s=student('a'),ids=line=>{const r=run(line,s);return M.shownIds(r.card,r.answer).map(String);};
 const both=ids('whats due thursday and friday');for(const id of ['a2','b2','h1','b3','e3'])assert.ok(both.includes(id),id);for(const id of ['b1','e2'])assert.ok(!both.includes(id),id);
 const first=run('bio lab or bio test first',s).card;assert.deepEqual(first.items.map(v=>v.id),['b2']);assert.match(first.message,/first\. It is due/);assert.notEqual(first.next.action,'complete');
 assert.match(run('is my grade better in physics or english',s).card.message,/English 10 95\.3%, Physics 79\.5%/);
 assert.doesNotMatch(run('is it friday or saturday first',s).card.message,/first\. It is/);
 // a day named first and meant again after it; a work put in a study plan is that work, not one with its letters inside
 assert.deepEqual(ids('i have a game friday so whats due that day'),ids('whats due friday'));assert.deepEqual(ids('i have a game friday so what do i need finished before that'),ids('whats due before friday'));
 const plan=run('add the bio lab to my study plan',s).card;assert.equal(plan.next.action,'plan');assert.equal(plan.next.fields.itemId,'b2');
});
test('a class that carries a subject in its own name goes by it, also when it is filed under another',()=>{
 const s=student('h'),L=require('../extension/biscuit-language.js');assert.equal(L.resolveCourses('econ',s).courseId,'1003');assert.equal(L.resolveCourses('econ syllabus',s).courseId,'1003');
 // (no word that is only a part of a word in a name, and not beside a class that is filed under it)
 const c={...s.courses[0]},w=names=>({...s,courses:names.map((name,i)=>({...c,id:String(i+1),name,shortName:name,course_code:name})),assignments:[],workItems:[],planner:[],files:[],pages:[],announcements:[],grades:[]});
 assert.equal(L.resolveCourses('econ',w(['Home Economics Club','Biology'])).matches.length<=1,true);assert.deepEqual(L.resolveCourses('econ',w(['Econ/Pers Fin','AP Macroeconomics'])).matches.map(v=>v.id),['2']);
});
test('the length of a timer in words, and the second thought about it',()=>{
 const s=student('a'),min=line=>run(line,s).card.next.fields.minutes;for(const [line,n] of [['lock in for forty five minutes',45],['focus for twenty minutes no make it thirty',30],['set a timer for one hour and fifteen minutes',75],['set a timer for 1 hour and 15 minutes',75],['focus for two hours',120]])assert.equal(min(line),n,line);
});
test('still to do, wished, somebody else\'s, put off, begun or left out is never told finished, and none of it is a setting',()=>{
 const s=student('a','all'),go=line=>{const r=run(line,s);return {act:r.card.next.action,f:r.card.next.fields||{},msg:String(r.card.message),why:line+' -> '+r.card.next.action+' '+r.card.message,rows:(r.answer.rows||[]).map(v=>v.itemId||v.id)};},SET=['complete','setting','feature','module','preset','task'];
 // still to be done: it is planned, or its card is shown
 for(const line of ['i need to get the essay done tonight','i gotta finish the essay by tonight','essay needs to be done by 9']){const r=go(line);assert.equal(r.act,'plan',r.why);assert.deepEqual(r.f.itemIds,['e2'],r.why);}
 for(const line of ['i wish the essay was done','my friend did the essay already','everyone did the essay','i never got the essay done','start with the essay','start the essay','ready to hand in the essay','forget the essay','take the essay off my list','should i do the essay tonight','can i save the essay for the weekend','essay friday']){const r=go(line);assert.ok(!SET.includes(r.act)&&r.act!=='move',r.why);assert.ok(r.rows.includes('e2'),r.why);}
 assert.equal(go('my friend and i did the essay').act,'complete');assert.equal(go('i got the essay done tonight').act,'complete');
 // another day: the move card, and nothing else
 for(const [line,date] of [['ill do the essay tomorrow','2026-12-09'],['finish the essay tomorrow','2026-12-09'],['push the essay to tomorrow','2026-12-09'],['move essay to friday','2026-12-11'],['leave the essay for the weekend','2026-12-12']]){const r=go(line);assert.equal(r.act,'move',r.why);assert.equal(r.f.itemId,'e2',r.why);assert.equal(r.f.date,date,r.why);}
 for(const line of ['do the essay by friday','do the essay due friday','what if i do the essay tomorrow'])assert.notEqual(go(line).act,'move',line);
 // left out tonight: the evening without it
 for(const line of ['skip the lab report tonight','not doing the lab report tonight']){const r=go(line);assert.equal(r.act,'plan',r.why);assert.ok(r.f.itemIds.length&&!r.f.itemIds.includes('b2'),r.why);}
 // whether there is none is a question; nothing is added by it
 for(const line of ['i have no homework right','no homework tonight','i did nothing today']){const r=go(line);assert.ok(!SET.includes(r.act),r.why);assert.ok(r.rows.includes('b1'),r.why);}
 for(const line of ['add nothing','nothing to add'])assert.equal(go(line).msg,'Okay, nothing changed.',line);
 assert.equal(go('add nothing gold can stay reading').act,'task');assert.equal(go('note: lab goggles friday').act,'note');
});
test('the day, the time, the grades as a whole, who teaches a class and when a term ends are answered plainly',()=>{
 const s=student('a','all'),say=(line,x=s)=>String(run(line,x).card.message);
 assert.equal(say('is it friday'),'No, today is Tuesday, December 8.');assert.equal(say('is it tuesday'),'Yes, today is Tuesday, December 8.');assert.equal(say('is tomorrow wednesday'),'Yes, tomorrow is Wednesday, December 9.');assert.equal(say('what time is it'),'It is 4:10 PM.');assert.match(say('what time is the bio test'),/8:00 AM/);
 assert.match(say('are my grades ok'),/AP Bio 88\.6%/);const hidden=student('a');hidden.settings={...hidden.settings,showGrades:false};assert.doesNotMatch(say('are my grades ok',hidden),/\d/);assert.doesNotMatch(say('who is my bio teacher',hidden),/\d/);
 for(const line of ['who is my bio teacher','bio teacher name'])assert.equal(say(line),'The class is called AP Biology - Okafor. Canvas does not say more about the teacher here.',line);
 // a lone word in a class name is not called a person; a name with its title is
 const named=(name,line)=>{const x=student('a');x.courses=[{id:'301',name}];x.assignments=[];return say(line,x);};for(const name of ['Biology - Yearlong','Biology (Coed)','Biology - Cohort'])assert.doesNotMatch(named(name,'who is my bio teacher'),/teaches/,name);assert.match(named('Biology - Ms. Tully','who teaches bio'),/^Ms\. Tully teaches/);assert.equal(say('whos my english teacher'),'Canvas does not say it here. The class is called English 10: World Literature.');assert.equal(say('who teaches english',student('a','teachers')),'Mr. Lee Castellano teaches English 10.');
 for(const line of ['email my bio teacher','message my teacher','write to my english teacher'])assert.equal(run(line,s).card.next.fields.tab,'messages',line);
 for(const line of ['when does the semester end','how long till summer break','when does winter break start'])assert.match(say(line),/^I don’t see .+ in your Canvas\.$/,line);
 const r=run('remind me essay 8pm',s).card.next;assert.equal(r.action,'reminder');assert.equal(r.fields.title,'essay');assert.equal(new Date(r.fields.at).toISOString(),'2026-12-09T01:00:00.000Z');
});
