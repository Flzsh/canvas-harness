'use strict';
// A grade asked for is that grade: a course's, one piece of work's, the newest ones, or plainly that there is none yet. The numbers
// are the student's own record, never how well a search fitted; they are marked as grades, so Screen sharing makes them up; and
// with grades hidden no number leaves the pet.
const {test}=require('node:test'),assert=require('node:assert/strict'),{world}=require('../scripts/biscuit-46-eval.cjs');
require('../extension/core.js');
const Engine=require('../extension/biscuit-engine.js'),Answer=require('../extension/biscuit-answer.js'),View=require('../extension/biscuit-view.js'),Replies=require('../extension/biscuit-replies.js'),W=require('./fixtures/biscuit-answer-world.cjs'),engine=Engine.create();
const DAY=864e5,item=(id,title,courseId,points,extra={})=>({id,title,name:title,courseId,kind:'assignment',workKind:'assignment',points,submissionTypes:['online_upload'],url:'https://school.invalid/courses/'+courseId+'/assignments/'+id,description:title+'.',dueAt:'2026-12-04T04:59:00.000Z',submitted:true,done:true,state:'submitted',score:null,...extra});
// as the page hands it over: the score on the work, and in grades
function full({shown=true}={}){
 const s=world(),back=[['g1','Osmosis Lab Report','301',37,50,'2026-12-06T20:00:00Z'],['g2','Unit 3 Test: Cells','301',44,50,'2026-12-02T20:00:00Z'],['g3','Vocabulary Quiz 5','303',9,10,'2026-12-07T15:00:00Z'],['g4','DBQ Essay: Reform','304',82.5,100,'2026-11-20T15:00:00Z']].map(([id,title,c,score,points,at])=>item(id,title,c,points,{score,state:'graded',gradedAt:at,dueAt:new Date(Date.parse(at)-4*DAY).toISOString()}));
 const wait=[item('w1','Titration Lab','306',30),item('w2','Poetry Essay','303',60),item('w3','Field Trip Form','307',5,{state:'graded',gradedAt:'2026-12-01T15:00:00Z',grade:'complete'}),item('w4','Safety Contract','306',5,{state:'excused'})];
 const all=[...s.workItems,...back,...wait];Object.assign(s,{workItems:all,assignments:all,planner:all,grades:[...s.grades,...back.map(v=>({id:'grade-'+v.id,title:v.title,courseId:v.courseId,value:v.score,score:v.score,points:v.points}))]});
 if(!shown)Object.assign(s,{showGrades:false,settings:{...s.settings,showGrades:false}});return s;
}
// the shape on Home: the percent on the course, no grades list
function onCourses(){const s=W.world({at:W.wall(2026,11,16,16,30),extra:{pet:{knowledge:'lite'}}});s.showGrades=true;s.settings={...s.settings,showGrades:true};s.courses.forEach((c,i)=>{c.currentPercent=[84.37,71.62,93.18,88.4,79.9][i]??90;c.score=c.currentPercent;});return s;}
const ask=(line,s)=>{const c=engine.evaluate(line,s,{}),a=Answer.build(c,s,{},{line});return {c,a,html:View.render?.(a,{})||''};};
const told=(line,s,label,text)=>{const {c,a}=ask(line,s);assert.equal(a.kind,'grades',line+': '+c.message);assert.deepEqual([a.value?.label,a.value?.text],[label,text],line);return a;};

test('a course and a word for its grade is that grade, large, whoever holds the number',()=>{
 for(const line of ['bio grade','bio grade?','my bio grade','grade in bio','grade bio','bio avg','whats my bio grade','what is my grade in ap bio','how am i doing in bio','how did i do in bio','my score in bio','bio mark'])told(line,full(),'AP Bio grade','88.6%');
 for(const line of ['chem grade','whats my chem grade','what is my grade in chemistry','chemistry average']){const a=told(line,onCourses(),'Chemistry grade','84.37%');assert.deepEqual(a.acts.map(x=>x.label),['Open grades'],line);assert.ok(a.follow.some(f=>f.line==='what counts most in Chemistry'),line);}
 const none=full();none.grades=none.grades.filter(g=>g.id!=='course-grade-301');none.courses=none.courses.map(v=>({...v,score:null,currentPercent:null}));{const {c,a}=ask('bio grade',none);assert.equal(c.message,'No class grade in AP Bio yet. Osmosis Lab Report: 37 / 50 (74%).');assert.equal(a.value.text,'37 / 50 (74%)');assert.equal(a.summary,'No class grade yet');}
 none.grades=[];none.assignments=none.assignments.map(v=>({...v,score:null,grade:null}));if(none.workItems)none.workItems=none.workItems.map(v=>({...v,score:null,grade:null}));assert.equal(ask('bio grade',none).c.message,'No grade in AP Bio yet.');
 assert.equal(ask('chem grade',full()).c.message,'I don’t see a chem class in your Canvas.');
});
test('one piece of work: its own score out of its points',()=>{
 for(const line of ['osmosis score','osmosis lab grade','what did i get on the osmosis lab','what\'d i get on osmosis','did i get my osmosis lab back','how did i do on the osmosis lab','is my osmosis lab graded','grade on osmosis','my score on osmosis lab report'])told(line,full(),'Osmosis Lab Report','37 / 50 (74%)');
 told('dbq grade',full(),'DBQ Essay: Reform','82.5 / 100 (82.5%)');told('field trip form grade',full(),'Field Trip Form','Complete');
});
test('a kind of work: the newest one that has a score, the others under it',()=>{
 for(const line of ['lab grade','what\'d i get on the lab','grade on my last lab','my lab score']){const a=told(line,full(),'Osmosis Lab Report','37 / 50 (74%)');assert.deepEqual(a.rows.map(r=>[r.type,r.name,r.value]),[['grade','Lab: Collisions','31 / 40']],line);}
 told('bio test grade',full(),'Unit 3 Test: Cells','44 / 50 (88%)');told('how did i do on the quiz',full(),'Vocabulary Quiz 5','9 / 10 (90%)');told('did mr okafor grade my test',full(),'Unit 3 Test: Cells','44 / 50 (88%)');told('last grade',full(),'Vocabulary Quiz 5','9 / 10 (90%)');
});
test('no score yet is said so, with where the work stands',()=>{
 for(const [line,s,message] of [['poetry essay grade',full(),'Not graded yet. Poetry Essay is turned in.'],['is my essay graded',full(),'Not graded yet. Poetry Essay is turned in.'],['titration lab score',full(),'Not graded yet. Titration Lab is turned in.'],['self portrait score',full(),'Not graded yet. Self-Portrait Sketch is due Sat.'],['timeline graded yet',full(),'Not graded yet. Gilded Age Timeline was due Dec 5.'],['safety contract grade',full(),'Safety Contract is excused. It does not count.'],
  ['what is my score on titration lab',onCourses(),'Not graded yet. Titration Lab Report is turned in.'],['what did i get on the kinetics quiz',onCourses(),'Not graded yet. Kinetics Test is due Fri.'],['lab grade',onCourses(),'Not graded yet. Titration Lab Report is turned in.']]){const {c,a}=ask(line,s);assert.equal(c.message,message,line);assert.equal(a.kind,'fact',line);assert.equal(a.rows[0].type,'work',line);}
 assert.equal(ask('did i get any grades back',onCourses()).c.message,'Nothing is graded yet.');
});
test('the newest grades, however they are asked for, with What’s new one press away',()=>{
 for(const line of ['any new grades','new grades','did i get any grades back','any grades back','did anything get graded','anything graded today','any grades since monday','did my grades update']){const {c,a}=ask(line,full());assert.equal(c.next.fields.tab,'whats-new',line);assert.equal(a.kind,'grades',line);assert.deepEqual(a.rows.slice(0,3).map(r=>[r.type,r.name,r.value]),[['grade','Vocabulary Quiz 5','9 / 10'],['grade','Osmosis Lab Report','37 / 50'],['grade','Lab: Collisions','31 / 40']],line);assert.match(c.message,/^No new grades\. The last ones: /,line);assert.deepEqual(a.acts.map(x=>x.label),['Open grades','What’s new'],line);}
 const s={...full(),newWork:['g1']};for(const line of ['new grades','did i get any grades back']){const {c,a}=ask(line,s);assert.equal(c.message,'1 new grade: Osmosis Lab Report 37 / 50.',line);assert.equal(a.title,'1 new grade',line);}
});
test('every number of a grade is marked, so Screen sharing makes it up, and nothing else holds it',()=>{
 for(const [line,s,numbers] of [['bio grade',full(),['88.6']],['what did i get on the osmosis lab',full(),['37 /','74%']],['lab grade',full(),['37 /','31 /']],['any new grades',full(),['9 /','37 /','31 /','44 /']],['chem grade',onCourses(),['84.37']]]){
  const {html}=ask(line,s);assert.ok(html,line);const bare=html.replace(/<(p|span) class="(?:ba-value" data-ba-grade=""|ba-grade")>[^<]*<\/\1>/g,'');for(const n of numbers){assert.ok(html.includes(n),line+' '+n);assert.ok(!bare.includes(n),line+' '+n+' stands outside a marked place');}}
});
test('with grades hidden no number is said, and Show grades is the way in',()=>{
 for(const line of ['bio grade','what did i get on the osmosis lab','lab grade','osmosis score','did i get any grades back','any new grades','how did i do on the quiz','whats my grade']){const {c,a}=ask(line,full({shown:false}));assert.equal(a.kind,'blocked',line+': '+c.message);assert.deepEqual(a.acts.map(x=>x.label),['Show grades'],line);assert.doesNotMatch(JSON.stringify([c,a]),/88\.6|"?37\b|\b74%/,line);}
 assert.equal(ask('poetry essay grade',full({shown:false})).c.message,'Not graded yet. Poetry Essay is turned in.');
});
test('a search result’s own number is never a grade',()=>{
 for(const [line,s] of [['titration lab',onCourses()],['kinetics',onCourses()],['score a goal',full()],['osmosis',full()],['open titration lab report',onCourses()]]){const {c}=ask(line,s);assert.doesNotMatch(c.message,/\d+\.\d{3,}/,line);for(const v of c.items||[]){const real=Replies.record(v,s).score;assert.equal(v.score,real===undefined?undefined:real,line+' '+v.id);}}
});
test('words that only sound like it stay with whoever knows them',()=>{
 for(const line of ['grade 10 reading list','score a goal','grade 10 english essay','grade me on this','mark bio essay done','what grade do i need on the bio test','grade my essay with the rubric','did i get the bio extension','hide my grades','turn grades off','how do i get my bio grade up','worst grade rn','what feedback did i get in bio','fake score for art','grade calculator','first quarter grades']){const {c}=ask(line,full());assert.notEqual(c.understanding?.reason,'mind:grade',line+': '+c.message);assert.ok(!/^(?:grade 10|score a|grade me)/.test(line)||!['grade','course-grade'].includes(c.items?.[0]?.kind),line+': '+c.message);}
 assert.equal(ask('my grades',full()).a.rows.length,7);
});
test('the whole list of grades, however it is asked for; a course with none is left out, never 0%',()=>{
 const s=full();s.courses=s.courses.map(v=>String(v.id)==='307'?{...v,score:null,currentPercent:null,grade:null}:String(v.id)==='306'?{...v,score:null,currentPercent:null,grade:'B+'}:v);s.grades=s.grades.filter(g=>!['course-grade-307','course-grade-306'].includes(g.id));
 for(const line of ['what are my grades','what r my grades','whats my grades','my grades','grades','show my grades','see my grades','how are my grades','grade','check my grades','how r my grades looking']){const {c,a}=ask(line,s);assert.deepEqual([a.kind,a.title,c.next.action,c.next.fields],['grades','Grades','navigate',{tab:'grades'}],line+': '+c.message);assert.deepEqual(a.rows.map(r=>r.value),['88.6%','92.1%','95.3%','84%','90.7%','B+'],line);assert.deepEqual(a.acts.map(x=>[x.label,x.fields]),[['Open grades',{tab:'grades'}]],line);}
 assert.equal(ask('worst grade',s).c.message,'Lowest: APUSH, 84%.');assert.deepEqual(ask('best grade',s).c.next.fields,{tab:'grades'});
 assert.deepEqual(ask('show grades',full({shown:false})).c.next.fields,{key:'showGrades',value:true});
 for(const [line,tab] of [['what counts most','impact'],['what matters most for my grade','impact'],['what counts most in bio','impact'],['what do i need on the bio test','impact']])assert.equal(ask(line,s).c.next.fields.tab,tab,line);
});
test('in the bubble: Enter on a grade opens Grades and leaves nothing to undo; hidden, it shows them and goes on to the list',async t=>{
 const {fixture}=require('./pony-fixture.cjs'),B=require('../extension/pony-brain.js'),Parse=require('../extension/biscuit-parse.js'),Controls=require('../extension/biscuit-controls.js');
 for(const [line,shown] of [['what are my grades',true],['worst grade',true],['osmosis lab grade',true],['what are my grades',false],['show my grades',false]]){let s=full({shown});const calls=[];
  const f=fixture({brain:B,parser:Parse,engine:{create:()=>engine},epoch:s.now,info:()=>s,globals:{ReserveBiscuitAnswer:Answer,ReserveBiscuitView:View,ReserveBiscuitControls:Controls},actions:{find:async v=>{assert.equal(v.kind,'grade');calls.push({tab:'grades'});return {ok:true,undo:()=>{calls.push('undo');return true;}};},navigate:async v=>{calls.push(v);return {ok:true,undo:()=>{calls.push('undo');return true;}};},setting:async v=>{calls.push(v);s=full();return {ok:true,message:'Grades show.',undo:async()=>true};}}});t.after(()=>f.controller.destroy());
  const slot=sel=>f.bubble.slots[sel],type=v=>{const input=slot('[data-pet-question]');input.value=v;f.bubble.emit('input',{target:input});f.advance(400);},enter=async()=>{f.bubble.emit('keydown',{key:'Enter',target:slot('[data-pet-question]'),preventDefault(){},stopPropagation(){}});for(let i=0;i<60;i++)await Promise.resolve();f.advance(400);};
  f.node.emit('click');f.bubble.contains=()=>true;type(line);await enter();
  if(shown){assert.deepEqual(calls,[{tab:'grades'}],line);assert.doesNotMatch(f.bubble?.html||'',/Undo|Changes/,line);f.node.emit('click');type('undo');await enter();assert.deepEqual(calls,[{tab:'grades'}],line+': undo');}
  else{assert.deepEqual(calls,[{key:'showGrades',value:true}],line);assert.match(slot('[data-biscuit-answer]').html||'',/88\.6%/,line);}
 }
});
test('hidden, a question whose answer is only that: Enter leaves Show grades where it is',async t=>{
 const {fixture}=require('./pony-fixture.cjs'),B=require('../extension/pony-brain.js'),Parse=require('../extension/biscuit-parse.js'),Controls=require('../extension/biscuit-controls.js'),s=full({shown:false});
 const f=fixture({brain:B,parser:Parse,engine:{create:()=>engine},epoch:s.now,info:()=>s,globals:{ReserveBiscuitAnswer:Answer,ReserveBiscuitView:View,ReserveBiscuitControls:Controls},actions:{}});t.after(()=>f.controller.destroy());
 f.node.emit('click');const b=f.bubble,input=b.slots['[data-pet-question]'],box=b.slots['[data-biscuit-answer]'];b.contains=()=>true;input.value='what would change my bio grade';b.emit('input',{target:input});f.advance(400);assert.match(box.html,/Show grades/);const was=box.html;
 b.emit('keydown',{key:'Enter',target:input,preventDefault(){},stopPropagation(){}});for(let i=0;i<60;i++)await Promise.resolve();f.advance(400);assert.equal(f.bubble,b);assert.equal(box.html,was);
});
test('grades kept another way: a class total by its name or a current percent, points beside "possible", no class totals at all',()=>{
 const s={now:Date.parse('2026-12-08T21:10:00Z'),timeZone:'America/New_York',settings:{showGrades:true},courses:[{id:'1',name:'Biology 10',shortName:'BIO 10'},{id:'2',name:'Marine Biology',shortName:'MAR BIO'},{id:'3',name:'English 10',shortName:'ENG 10'}],assignments:[{id:'w',title:'Tide Pool Essay',courseId:'2',dueAt:'2026-12-01T21:00:00Z',submitted:true}],
  grades:[{id:'g1',kind:'grade',title:'Biology 10 grade',courseId:'1',currentScore:73.5,score:73.5},{id:'g2',kind:'grade',title:'Spectrum Check',courseId:'3',score:7,points:7,possible:10},{id:'g3',kind:'grade',title:'Tide Pool Essay returned',courseId:'2',itemId:'w',score:18,pointsPossible:20}]};
 assert.equal(ask('biology grade',s).c.message,'BIO 10 grade: 73.5%.');
 // (one short word for two classes: which one is asked)
 assert.match(ask('bio grade',s).c.message,/^Which course: Biology 10 or Marine Biology\?$/);
 // (out of what is possible, never out of what was earned; a title word is not taken for a mistyped other one)
 for(const line of ['spectrum check score','what did i get on spectrum check'])assert.equal(ask(line,s).c.message,'Spectrum Check: 7 / 10 (70%).',line);
 // (the grade is the work's own, found by the work it names, once)
 assert.equal(ask('what did i get on the tide pool essay',s).c.message,'Tide Pool Essay: 18 / 20 (90%).');
 const work={...s,grades:s.grades.slice(1)},mine=ask('my grades',work);assert.match(mine.c.message,/^No class grades yet\. The newest scores: /);assert.deepEqual(mine.a.rows.map(r=>[r.name,r.value]).sort(),[['Spectrum Check','7 / 10'],['Tide Pool Essay','18 / 20']]);assert.equal(mine.a.summary,'No class grades yet');assert.deepEqual(mine.c.next.fields,{tab:'grades'});
});
test('a line for AI help keeps its way there, a class total beside it or not',()=>{const out={route:'ai',next:{action:'ai',fields:{}},items:[{id:'total',title:'Chemistry 82%',kind:'course-grade'}],understanding:{reason:'linear-score'}};assert.equal(require('../extension/biscuit-mind.js').strayGrade(out,'prepare study notes',full()),null);});
test('after a card whose press had nothing to do, the next press is about the next card',async t=>{
 const {fixture}=require('./pony-fixture.cjs'),B=require('../extension/pony-brain.js'),Parse=require('../extension/biscuit-parse.js'),Controls=require('../extension/biscuit-controls.js');let s=full({shown:false});
 const f=fixture({brain:B,parser:Parse,engine:{create:()=>engine},epoch:s.now,info:()=>s,globals:{ReserveBiscuitAnswer:Answer,ReserveBiscuitView:View,ReserveBiscuitControls:Controls},actions:{setting:async v=>{if(v.value!==true)return {ok:true};s=full();return {ok:true,undo:async()=>true};}}});t.after(()=>f.controller.destroy());
 const slot=sel=>f.bubble?.slots?.[sel],ask1=async v=>{for(let n=0;n<3&&!slot('[data-pet-question]');n++){f.node.emit('click');f.advance(400);}f.bubble.contains=()=>true;const input=slot('[data-pet-question]');input.value=v;f.bubble.emit('input',{target:input});f.advance(400);f.bubble.emit('keydown',{key:'Enter',target:input,preventDefault(){},stopPropagation(){}});for(let i=0;i<60;i++)await Promise.resolve();f.advance(400);};
 await ask1('hide grades');await ask1('what are my grades');assert.match(slot('[data-biscuit-answer]')?.html||f.bubble?.html||'',/88\.6%/);
});
test('out of what was possible, however the points are asked for',()=>{
 for(const g of [{score:7,points:7,possible:10},{score:7,points:7,pointsPossible:10},{score:7,points:10}])for(const held of [false,true]){
  const s={now:Date.parse('2026-12-08T21:10:00Z'),timeZone:'America/New_York',settings:{showGrades:true},courses:[{id:'3',name:'English 10',shortName:'ENG 10'}],assignments:held?[{id:'w',title:'Spectrum Check',courseId:'3',dueAt:'2026-12-01T21:00:00Z',submitted:true}]:[],grades:[{id:held?'grade-w':'g',kind:'grade',title:'Spectrum Check',courseId:'3',...g}]};
  for(const line of ['spectrum check points','spectrum check score','spectrum check got','what did i get on spectrum check'])assert.doesNotMatch(ask(line,s).c.message,/7 \/ 7\b|out of 7\b/,line+' '+JSON.stringify(g));
 }
});
