'use strict';
// "what can you do", "help", "?", "more", "who are you": what the student can press now, each row its own act, in a busy week, a
// quiet one, one with nothing due, late at night, and with parts switched off. Never a list of sayings, never a row that leads nowhere.
const {test}=require('node:test'),assert=require('node:assert/strict'),{world}=require('../scripts/biscuit-46-eval.cjs');
const Engine=require('../extension/biscuit-engine.js'),Answer=require('../extension/biscuit-answer.js'),View=require('../extension/biscuit-view.js'),Mind=require('../extension/biscuit-mind.js'),Controls=require('../extension/biscuit-controls.js');
const engine=Engine.create(),H=36e5,D=864e5,iso=v=>new Date(v).toISOString();
const card=(line,s,session={})=>Controls.featureControl?.(line,s)||engine.evaluate(line,s,session);
const ask=(line,s,previous=null)=>{const c=card(line,s);return {c,a:Answer.build(c,s,{},{line,previous})};};
const week=(rows,extra={})=>({...world(),assignments:rows,workItems:rows,planner:rows,...extra});
const busy=()=>world(),bare={announcements:[],messages:[],unreadAnnouncements:0};
const old=(s,skip)=>s.assignments.filter(v=>v.id!==skip).map((v,i)=>({...v,submitted:false,done:false,state:'unsubmitted',missing:true,dueAt:iso(s.now-(60+i)*D)}));
const sparse=()=>{const s=world();return week([s.assignments.find(v=>v.id==='e2'),...old(s,'e2')],bare);};
const empty=()=>week([],{...bare,grades:[],courses:world().courses.map(c=>({...c,score:undefined}))});
const WAYS=['what can you do','what do you do','what can u do','wat can you do','what can you help with','what can i ask you','how do you work','how does this work','commands','show commands','help','help pls','menu','ideas','?','??','what can i type','WHAT CAN YOU DO'];
const pressed=r=>r.line||r.pick;

test('every way of asking gives the student\'s own next things, a press each',()=>{
 const first=ask('what can you do',busy()).a;assert.deepEqual(first.rows.map(r=>r.name),['Cell Respiration Worksheet','Due today','Plan tonight','New announcement']);
 assert.equal(first.title,'Where do you want to start?');assert.deepEqual(first.rows.map(r=>r.choice),[1,2,3,4]);assert.deepEqual(first.follow,[{line:'what else can you do',label:'More'}]);
 for(const line of WAYS){const {a}=ask(line,busy());assert.equal(a.kind,'choose',line);assert.equal(a.stay,true,line);assert.deepEqual(a.rows.map(r=>r.name),first.rows.map(r=>r.name),line);}
 for(const line of ['who are you','who r u','what are you','what is your name','whats your name','who is biscuit']){const {a,c}=ask(line,{...busy(),companion:{name:'Mochi'}});assert.equal(a.lead,'I\u2019m Mochi.',line);assert.equal(a.rows.length,4,line);assert.match(c.message,/^I\u2019m Mochi\. I can open /,line);}
});
test('what the older labels say of these lines still holds: help is Help, the rest is a chat',()=>{
 const s=busy();assert.deepEqual([card('help',s).next.action,card('help',s).next.fields.tab],['navigate','help']);for(const line of ['what can you do','who are you','more','?'])assert.equal(card(line,s).next.action,'chat',line);
});
test('each row does what it says: a line it asks answers with something, a pick goes somewhere',()=>{
 for(const make of [busy,sparse,empty,()=>({...busy(),now:busy().now+7.6*H}),()=>({...busy(),now:busy().now+4*D-5*H})]){const s=make();
  for(const line of ['what can you do','what else can you do'])for(const r of ask(line,s).a.rows){assert.ok(pressed(r),r.name);
   if(r.line){const next=ask(r.line,s).a;assert.ok(next.rows.length,r.name+' > '+r.line+' has rows');assert.ok(['list','plan','messages'].includes(next.kind),r.line+' '+next.kind);}
   else assert.ok(['open','navigate','focus'].includes(r.pick.intent),r.name);}
 }
});
test('the count on a row is the count behind it, and the hours are the plan\'s own',()=>{
 for(const days of [0,1,2,3,4,5,6]){const s={...busy(),now:busy().now+days*D};for(const r of ask('what can you do',s).a.rows){
  if(r.offer==='due'){const behind=ask(r.line,s).a.rows.filter(v=>v.type==='work');assert.equal(Number.parseInt(r.when),behind.length,days+' '+r.name);}
  if(r.offer==='plan'){const plan=ask(r.line,s).a,clock=v=>v.replace(/^.*?, /,'').replace(/\s/g,' ');assert.equal(clock(plan.title),r.when.replace(/\s/g,' '),days+' '+plan.title);}}}
});
test('a quiet week shows what is there; a week with nothing due says so in one line and still offers a start',()=>{
 const s=ask('what can you do',sparse()).a;assert.deepEqual(s.rows.map(r=>r.name),['Literary Analysis Essay Draft','Plan tonight','Your grades','Focus for 25 min']);assert.deepEqual(s.follow,[]);assert.equal(s.lead,'');
 const e=ask('what can you do',empty()).a;assert.equal(e.lead,'Nothing is due this week.');assert.deepEqual(e.rows.map(r=>r.name),['Focus for 25 min','Your planner']);
 // work from long ago is not held up to anyone who only asked what he can do
 for(const w of [sparse(),empty()])for(const line of ['what can you do','what else can you do','more'])assert.doesNotMatch(JSON.stringify(ask(line,w).a.rows.map(r=>[r.name,r.when])),/late|missing|overdue|catch/i);
});
test('What\'s new is there when something is new, counted',()=>{
 const s={...busy(),news:[{id:'g',kind:'graded',ref:'p2',courseId:'306',title:'Lab'},{id:'m',kind:'moved',ref:'a2',courseId:'302',title:'Quiz 7A'}]},row=ask('what can you do',s).a.rows.find(r=>r.offer==='news');
 assert.equal(row.name,'What\u2019s new');assert.equal(row.when,'1 grade, 1 moved date');assert.deepEqual(row.pick,{intent:'navigate',fields:{tab:'whats-new'}});
 const off=ask('what can you do',{...s,features:[{id:'deadline-changes',on:false}]}).a.rows.find(r=>r.offer==='news');assert.equal(off.name,'New announcement');
});
test('a part that is switched off is not offered, and hidden grades stay hidden',()=>{
 const every=s=>['what can you do','what else can you do'].flatMap(line=>ask(line,s).a.rows.map(r=>r.offer));
 const s=busy();assert.ok(every(s).includes('grades'));assert.ok(!every({...s,settings:{...s.settings,showGrades:false}}).includes('grades'));
 const without=every({...s,features:[{id:'planner',on:false},{id:'course-hub',on:false},{id:'grades',on:false}]});for(const key of ['plan','late','focus','planner','messages','grades'])assert.ok(!without.includes(key),key);
 assert.ok(!every({...s,focus:{running:true,endsAt:s.now+H}}).includes('focus'));
});
test('"more": the next ones after his own list, the whole list after a cut one, else the first ones',()=>{
 const s=busy(),first=ask('what can you do',s).a,second=ask('more',s,first).a;assert.equal(second.title,'Or one of these');assert.deepEqual(second.rows.map(r=>r.offer),['late','test','messages','grades','focus']);assert.deepEqual(second.follow,[]);
 assert.deepEqual(ask('what else can you do',s).a.rows.map(r=>r.offer),second.rows.map(r=>r.offer));assert.deepEqual(ask('more',s).a.rows.map(r=>r.offer),first.rows.map(r=>r.offer));
 const list=ask('what is due this week',s).a;assert.equal(list.kind,'list');for(const line of ['more','show more']){const wide=ask(line,s,list).a;assert.equal(wide.kind,'list',line);assert.equal(wide.widened,true,line);assert.equal(wide.stay,true,line);assert.deepEqual(wide.rows.map(r=>r.id),list.rows.map(r=>r.id),line);}
});
test('lines that only look like it are left to whoever answers them',()=>{
 for(const line of ['help with bio','help me with my essay','can you help me start','help me plan tonight','what can you do about my grade','more time on problem set 7.3','add more time','one more day','more bio','what do you do in bio','who is my bio teacher','who are you in math','how does grade impact work','ideas for my essay','what can i do to raise my grade','note: what can you do','remind me to ask what can you do'])assert.ok(!/^mind:offers/.test(card(line,busy()).understanding?.reason||''),line);
 assert.equal(Mind.offerCard('',busy()),null);
});
test('drawn: a number key and a press on every row, no key hint where there is none, nothing unsafe',()=>{
 const s=busy();s.assignments=s.assignments.map(v=>v.id==='b1'?{...v,title:'Lab <b>"1"</b>',name:'Lab <b>"1"</b>'}:v);s.workItems=s.planner=s.assignments;
 const html=View.render(ask('what can you do',s).a,{});assert.equal((html.match(/data-ba-choice="/g)||[]).length,4);assert.match(html,/data-ba-choice="2" data-ba-follow="what is due today"/);assert.doesNotMatch(html,/<b>"1"/);assert.match(html,/data-ba-follow="what else can you do"/);
});

// ---- Enter: the picture stays, a row press acts
async function bubble(t,line){
 const {fixture}=require('./pony-fixture.cjs'),B=require('../extension/pony-brain.js'),Parse=require('../extension/biscuit-parse.js'),s=busy(),calls=[];
 const f=fixture({brain:B,parser:Parse,engine:{create:()=>engine},epoch:s.now,info:()=>s,globals:{ReserveBiscuitAnswer:Answer,ReserveBiscuitView:View,ReserveBiscuitControls:Controls},actions:{navigate:v=>{calls.push(['navigate',v.tab]);return true;},open:v=>{calls.push(['open',v.itemId]);return true;},focus:v=>{calls.push(['focus',v.minutes]);return true;}}});t.after(()=>f.controller.destroy());
 f.node.emit('click');const b=f.bubble,input=b.slots['[data-pet-question]'],box=b.slots['[data-biscuit-answer]'];b.contains=()=>true;
 const settle=async()=>{for(let i=0;i<20;i++)await Promise.resolve();},type=v=>{input.value=v;b.emit('input',{target:input});f.advance(400);},enter=async()=>{b.emit('keydown',{target:input,key:'Enter',preventDefault(){},stopPropagation(){}});await settle();};
 const press=async data=>{b.emit('click',{target:{dataset:data,closest(sel){return sel.includes('data-ba-choice')?this:null;}},preventDefault(){},stopPropagation(){}});await settle();f.advance(400);};
 type(line);return {f,b,box,input,calls,enter,press,type};
}
test('Enter on any of these lines leaves the rows where they are',async t=>{
 for(const line of ['what can you do','help','?','more','who are you']){const p=await bubble(t,line);assert.match(p.box.html||'',/data-ba-choice="1"/,line);const before=p.box.html;await p.enter();assert.equal(p.f.bubble,p.b,line+': the bubble is the same one');assert.equal(p.box.html,before,line);assert.deepEqual(p.calls,[],line);}
});
test('a row press acts: a line row shows its answer, a pick row goes there',async t=>{
 const p=await bubble(t,'what can you do');await p.press({baChoice:'2',baFollow:'what is due today'});assert.equal(p.input.value,'what is due today');assert.match(p.box.html,/Due today/);assert.match(p.box.html,/Preterite/);assert.deepEqual(p.calls,[]);
 const q=await bubble(t,'what can you do');await q.press({baChoice:'1'});assert.deepEqual(q.calls,[['open','b1']]);
});
