'use strict';
// "chem done", "did my latin", "turned in the essay", "finished everything": work told finished is offered to be marked, that
// piece of work or that class's nearest one with the others under it, never another class's. A question, a plan or a page that
// only sounds like it stays with whoever knows it.
const {test}=require('node:test'),assert=require('node:assert/strict'),{world}=require('../scripts/biscuit-46-eval.cjs');
const Engine=require('../extension/biscuit-engine.js'),Answer=require('../extension/biscuit-answer.js'),View=require('../extension/biscuit-view.js'),Controls=require('../extension/biscuit-controls.js'),engine=Engine.create();
const ask=(line,s=world(),session={})=>{const c=Controls.featureControl?.(line,s)||engine.evaluate(line,s,session);return {c,a:Answer.build(c,s,{},{line})};};
const marks=a=>a.kind==='steps'&&a.marks?a.rows.map(r=>r.itemId):(a.kind==='change'&&a.change.intent==='complete'?[...a.rows,...a.also||[]]:[]).map(r=>r.itemId||r.id);
const only=(s,ids)=>({...s,assignments:s.assignments.map(v=>ids.includes(String(v.id))?v:{...v,done:true}),workItems:(s.workItems||[]).map(v=>ids.includes(String(v.id))?v:{...v,done:true})});
const withChem=()=>{const s=world(),at=d=>new Date(s.now+d*864e5).toISOString(),chem=[{id:'c1',title:'Equilibrium Worksheet',courseId:'308',dueAt:at(1),state:'unsubmitted'},{id:'c2',title:'Kinetics Test',courseId:'308',dueAt:at(3),state:'unsubmitted'},{id:'c3',title:'Titration Lab Report',courseId:'308',dueAt:at(-3),state:'submitted',submitted:true}];return {...s,courses:[...s.courses,{id:'308',name:'Chemistry',shortName:'Chemistry'}],assignments:[...s.assignments,...chem],workItems:s.workItems?[...s.workItems,...chem]:undefined};};

test('a class: its nearest open work on the card, the others under it, however it is said',()=>{
 for(const line of ['bio done','did bio','i did bio','did my bio','finished bio','bio finished','bio is done','done with bio','im done with bio','im done w/ bio','ive finished bio','just finished bio','finally done with bio','finshed bio','doen with bio','done with my bio hw','finished all my bio work','handed in bio','turned in bio','submitted my bio']){
  // (homework finished is not a test: the test comes last)
  const order=/ hw$/.test(line)?['b1','b2','b4','b3']:['b1','b2','b3','b4'];
  const {c,a}=ask(line);assert.equal(a.kind,'change',line+': '+c.message);assert.equal(a.title,'Mark done',line);assert.equal(c.next.action,'complete',line);assert.deepEqual(marks(a),order,line);
  assert.deepEqual(a.choices.map(x=>[x.intent,x.fields]),order.slice(1).map(itemId=>['complete',{itemId}]),line);
 }
 for(const line of ['chem done','i finished chem','done with chem','did my chem']){const {a}=ask(line,withChem());assert.deepEqual(marks(a),['c1','c2'],line);}
 assert.match(View.render(ask('bio done').a,{}),/Or one of these/);
});
test('one piece of work is that work; a kind of work is that kind, in the class that was said',()=>{
 for(const [line,ids] of [['bio lab done',['b2','b4']],['finished the vocab quiz',['e3']],['i took the vocab quiz',['e3']],['cell respiration worksheet done',['b1']],['mark cell respiration worksheet done',['b1']],['turned in the essay',['e2']],['i turned my essay in',['e2']],['got my essay done',['e2']],['quiz done',['a2','b3','e3']],['finished ch 12',['h1']],['test done',['b3']],['took my bio test',['b3']],['done with vocab',['e3']],['finished 7.3',['a1']],['bio test done',['b3']]])assert.deepEqual(marks(ask(line).a),ids,line);
});
test('a class that is not theirs, or has nothing open, is said, and no other work is offered',()=>{
 for(const line of ['chem done','i finished chem','done with chem','im done with ethics','did my latin','chem lab done']){const {c,a}=ask(line);assert.equal(a.kind,'chat',line);assert.match(c.message,/^I don\u2019t see an? (?:chem|ethics|latin) class in your Canvas\.$/,line);assert.deepEqual(marks(a),[],line);}
 const s=only(world(),['e2']);const {c,a}=ask('bio done',s);assert.equal(a.kind,'none');assert.match(c.message,/^Nothing open in (?:AP )?Bio\. Nice work\. Next: Literary Analysis Essay Draft/);assert.deepEqual(a.rows.map(r=>r.id),['e2']);
 const none=ask('mark bio essay done');assert.equal(none.a.title,'No open essay in AP Bio');assert.ok(marks(none.a).every(id=>/^b/.test(id)));
 for(const line of ['finished dinner','done with the dishes']){const r=ask(line);assert.equal(r.c.message,'Nice work. I don\u2019t see that on your list.',line);assert.equal(r.c.next.action,'chat',line);}
});
test('their own tasks count as work, in a subject without a class too',()=>{
 const s=world();s.customTasks=[{id:'local-1',name:'Chem worksheet for tutoring',courseId:'personal',personal:true,dueAt:null},{id:'local-2',name:'Buy goggles',courseId:'personal',personal:true,dueAt:null}];
 assert.deepEqual(marks(ask('chem done',s).a),['local-1']);assert.deepEqual(marks(ask('finished buy goggles',s).a),['local-2']);
});
test('everything: what is due today, one press each; one thing is its card; nothing left says what comes next',()=>{
 for(const line of ['finished everything','all done','done for today','im done for the day','did all my homework','homework done','everything is done','did everything due today','im finally done']){const {c,a}=ask(line);assert.equal(a.kind,'steps',line);assert.deepEqual(marks(a),['b1','s1'],line);assert.equal(c.next.action,'none',line+': nothing is marked by Enter');assert.deepEqual(a.acts,[],line+': no button marks them all');assert.deepEqual(a.rows.map(r=>[r.intent,r.fields]),[['complete',{itemId:'b1'}],['complete',{itemId:'s1'}]],line);}
 assert.deepEqual(marks(ask('finished everything',only(world(),['b1','e2'])).a),['b1']);
 const {c,a}=ask('finished everything',only(world(),['e2']));assert.equal(a.kind,'none');assert.match(c.message,/^Nothing else is due today\. Nice work\. Next: Literary Analysis Essay Draft/);
 for(const line of ['finished bio and spanish','bio & spanish done','bio, spanish done'])assert.deepEqual(marks(ask(line).a).sort(),['b1','b2','b3','b4','s1','s2'],line);
});
test('turned in already: he says so',()=>{
 for(const line of ['turned in the titration lab','handed in my titration lab report','submitted titration lab','titration lab is done']){const {c,a}=ask(line,withChem());assert.equal(c.message,'Titration Lab Report is turned in.',line);assert.equal(a.kind,'fact',line);assert.notEqual(c.next.action,'complete',line);}
});
test('lines that only sound like it',()=>{
 for(const line of ['done list','what have i done','when is chem due','undo','finish chem tonight','help me finish chem','is chem done','is bio done','not done with chem','not done with bio','i haven\'t finished bio','almost done with bio','i need to finish bio','well done','submitted assignments','completed work','did my grade change','im done with school','done with focus','done studying','percent of week finished','did half of bio','finished half my essay','studied for bio','turned it in','got it done','submitted','msg mom im done','mark done'])for(const s of [world(),withChem()]){const {c,a}=ask(line,s);assert.deepEqual(marks(a),[],line+': '+c.message);assert.notEqual(c.next?.action,'complete',line);}
 for(const line of ['is bio done','not done with bio','i haven\'t finished bio','almost done with bio','did half of bio']){const {a}=ask(line);assert.equal(a.kind,'list',line);assert.ok(a.rows.every(r=>/^b/.test(r.id)),line);}
 assert.equal(ask('done list').a.title,'Done lately');assert.equal(ask('what have i done').a.title,'Done lately');
});
test('in the bubble: a press marks that one, the rest stay to press, and Undo is there',async t=>{
 const {fixture}=require('./pony-fixture.cjs'),B=require('../extension/pony-brain.js'),Parse=require('../extension/biscuit-parse.js');
 const open=line=>{let s=world();const calls=[],f=fixture({brain:B,parser:Parse,engine:{create:()=>engine},epoch:s.now,info:()=>s,globals:{ReserveBiscuitAnswer:Answer,ReserveBiscuitView:View,ReserveBiscuitControls:Controls},actions:{complete:async v=>{calls.push(v.itemId);return {ok:true,message:'Marked '+s.assignments.find(x=>String(x.id)===v.itemId).title+' done locally.',undo:async()=>{calls.push('undo '+v.itemId);return true;}};}}});t.after(()=>f.controller.destroy());
  f.node.emit('click');const b=f.bubble,input=b.slots['[data-pet-question]'],box=b.slots['[data-biscuit-answer]'];b.contains=()=>true;const settle=async()=>{for(let i=0;i<30;i++)await Promise.resolve();};
  input.value=line;b.emit('input',{target:input});f.advance(400);
  return {f,b,box,calls,enter:async()=>{b.emit('keydown',{target:input,key:'Enter',preventDefault(){},stopPropagation(){}});await settle();f.advance(400);},press:async(data,sel)=>{b.emit('click',{target:{dataset:data,closest(q){return q.includes(sel)?this:null;}},preventDefault(){},stopPropagation(){}});await settle();f.advance(400);}};};
 const p=open('finished everything');await p.enter();assert.deepEqual(p.calls,[],'Enter marks nothing unseen');await p.press({baRun:'done-s1'},'data-ba-run');assert.deepEqual(p.calls,['s1']);assert.equal(p.f.bubble,p.b);assert.match(p.box.html,/data-ba-run="done-b1"/);assert.match(p.box.html,/data-ba-undo/);
 await p.press({baRun:'done-b1'},'data-ba-run');assert.deepEqual(p.calls,['s1','b1']);await p.press({baUndo:''},'data-ba-undo');assert.deepEqual(p.calls,['s1','b1','undo b1']);
 const q=open('bio done');await q.press({baChoice:'2'},'data-ba-choice');assert.deepEqual(q.calls,['b3']);assert.match(q.f.bubble.html||'',/Unit 4 Test/);assert.doesNotMatch(q.f.bubble.html||'',/Cell Respiration/);
 const r=open('bio done');await r.enter();assert.deepEqual(r.calls,['b1']);
});
test('a class or a kind of work mistyped is still that one',()=>{
 for(const [line,id] of [['finished hstory reading','h1'],['done with the bio workshet','b1'],['finished the englsh essay','e2']]){const {c}=ask(line);assert.equal(c.next.fields.itemId,id,line+': '+c.message);}
});
