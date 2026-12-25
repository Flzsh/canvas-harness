'use strict';
// Screen sharing and the companion: while it is on he is told made-up grades, the same ones the page shows, so his answers and
// his "lowest" agree with the page and none of them is real. AI help is still told the student's own.
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const Core=require('../extension/core.js'),Storage=require('../extension/storage.js'),Plan=require('../extension/planner-model.js'),D=require('../extension/demo-mode.js');
const B=require('../extension/pony-brain.js'),A=require('../extension/pony-ask.js');
const source=file=>fs.readFileSync(path.join(__dirname,'../extension',file),'utf8'),plain=v=>JSON.parse(JSON.stringify(v));

test('a course and a piece of work made up: the very numbers the page makes of them, the rest as it is',()=>{
 for(const seed of [3,77,501]){
  const c=D.madeCourse({id:'1',name:'Chemistry',score:91.37,grade:'A-',overallScore:88,overallGrade:null},seed);
  assert.equal(D.fakeGrade('91%','91%',seed),c.score+'%');assert.equal(c.grade,D.letterFor(c.score));assert.equal(D.fakeGrade('88%','88%',seed),c.overallScore+'%');assert.equal(c.overallGrade,null);assert.deepEqual([c.id,c.name],['1','Chemistry']);
  assert.equal(D.madeCourse({score:null,grade:'B+'},seed).grade,D.fakeGrade('B+','B+',seed),'a letter alone');assert.deepEqual(D.madeCourse({score:null,grade:null},seed),{score:null,grade:null});
  const w=D.madeWork({id:'7',title:'Lab',score:18,points:20,grade:'18'},seed);assert.equal(w.score+'/20',D.fakeGrade('18/20','18/20',seed));assert.notEqual(w.score,18);assert.equal(w.grade,String(w.score));assert.equal(w.title,'Lab');
  assert.equal(D.madeWork({score:17.5,points:20},seed).score,Number(D.fakeGrade('17.5/20','17.5/20',seed).split('/')[0]));
  assert.equal(D.madeWork({score:18,points:20,grade:'A-'},seed).grade,D.letterFor(D.fakePct(90,seed)));assert.equal(D.madeWork({score:18,points:20,grade:'90%'},seed).grade,D.fakePct(90,seed)+'%');
  assert.equal(D.madeWork({score:20,points:20,grade:'complete'},seed).grade,'complete');assert.notEqual(D.madeWork({score:14,points:0},seed).score,14);assert.deepEqual(D.madeWork({score:null,grade:null,points:10},seed),{score:null,grade:null,points:10});
 }
});

async function world(t,{on=true,showGrades=true}={}){
 const disk=new Map(),adapter={read:async k=>structuredClone(disk.get(k)),write:async(k,v)=>{disk.set(k,structuredClone(v));}},store=Storage.createStore({accountId:'sharing',adapter});await store.load();
 await store.update(d=>{d.settings.showGrades=showGrades;d.tasks={'71':{pinned:true}};});
 const state={on,seed:77,courses:true};let captured;
 const doc={addEventListener(){},removeEventListener(){},defaultView:{addEventListener(){},removeEventListener(){}}},container={ownerDocument:doc,querySelector:()=>null,querySelectorAll:()=>[]};
 const env=vm.createContext({console,Date,Intl,Map,Set,Promise,URL,setTimeout:()=>1,clearTimeout(){},setInterval:()=>1,clearInterval(){},ReserveCore:Core,ReservePlanner:Plan,ReserveFeatures:{enabled:()=>true},ReservePetArt:{},
  ReservePets:{clean:v=>structuredClone(v),create:o=>{captured=o;return {sync(){},setFocus(){},destroy(){}};}},ReserveDemoMode:{...D,state:()=>({...state})}});
 vm.runInContext(source('widgets.js'),env,{filename:'widgets.js'});
 const courses=[{id:'1',name:'Chemistry',score:91.4,grade:'A-'},{id:'2',name:'Latin',score:78,grade:'C+'},{id:'3',name:'Ethics',score:null,grade:null}];
 const items=[{id:'71',courseId:'1',courseName:'Chemistry',name:'Titration lab',score:18,points:20,grade:'18',dueAt:new Date(Date.now()+864e5).toISOString()},{id:'72',courseId:'2',courseName:'Latin',name:'Proem commentary',score:null,points:25,dueAt:new Date(Date.now()+2*864e5).toISOString()}];
 const widgets=env.ReserveWidgets.create({container,store,save:fn=>store.update(fn).then(()=>true),rerender(){},getContext:()=>({s:{...store.get().settings,showGrades},personal:store.get(),items,courses,local:store.get().tasks,now:Date.now()}),helpers:()=>({dayKey:Core.dayKey,complete:Core.isComplete})});
 widgets.sync();t.after(()=>{widgets.destroy();store.destroy();});assert.equal(typeof captured?.info,'function');
 return {state,sees:()=>plain(captured.info()),real:()=>plain(widgets.biscuitContext())};
}
test('he is told the made-up grades while it is on, everywhere he reads one; AI help still gets the real ones',async t=>{
 const w=await world(t),seen=w.sees(),real=w.real(),pct=D.fakePct(91.4,77);
 assert.deepEqual(real.courses.map(c=>c.score),[91.4,78,null]);assert.equal(real.workItems.find(v=>v.id==='71').score,18);
 assert.deepEqual(seen.courses.map(c=>[c.score,c.grade]),[[pct,D.letterFor(pct)],[D.fakePct(78,77),D.letterFor(D.fakePct(78,77))],[null,null]]);
 const lab=Number(D.fakeGrade('18/20','18/20',77).split('/')[0]);for(const list of ['workItems','assignments','planner'])assert.equal(seen[list].find(v=>v.id==='71').score,lab,list);
 assert.deepEqual(seen.grades.map(g=>[g.id,g.value,g.currentPercent??g.score]),[['course-grade-1',pct,pct],['course-grade-2',D.fakePct(78,77),D.fakePct(78,77)],['grade-71',lab,lab]]);
 assert.ok(!/91\.4|"score":18\b|"value":18\b|"score":78\b/.test(JSON.stringify(seen)),'no real grade left in what he is told');
 // the rest is the same, to the letter
 const less=v=>{const out=plain(v);for(const c of out.courses){delete c.score;delete c.grade;}for(const l of ['workItems','assignments','planner','bookmarks'])for(const c of out[l]){delete c.score;delete c.grade;}delete out.grades;delete out.now;return out;};
 assert.deepEqual(less(seen),less(real));
 w.state.on=false;const off=w.sees(),now=w.real();delete off.now;delete now.now;assert.deepEqual(off,now,'switched off: his own again');
});
test('with grades hidden nothing of one is told, made up or real',async t=>{
 const w=await world(t,{showGrades:false}),seen=w.sees();assert.deepEqual(seen.grades,[]);assert.ok(seen.courses.every(c=>!('score' in c)&&!('grade' in c)));assert.ok(seen.workItems.every(c=>!('score' in c)&&!('grade' in c)));
});

function pony({on=false}={}){
 const told=new Set(),state={on},asked=[],file=path.join(__dirname,'pony-fixture.cjs'),module={exports:{}};
 const demo={changed:fn=>{told.add(fn);return ()=>told.delete(fn);},state:()=>({...state})};
 const injected={...vm,createContext:value=>vm.createContext({...value,ReserveDemoMode:demo})};
 vm.runInNewContext(fs.readFileSync(file,'utf8'),{module,exports:module.exports,__dirname,require:name=>name==='node:vm'?injected:require(name)},{filename:file});
 const engine={create:()=>({offer:()=>null,evaluate:(text,snapshot)=>{asked.push([text,snapshot.screenSharing===true]);return {message:'said',next:{action:'chat',fields:{}},items:[]};}})};
 const f=module.exports.fixture({brain:B,ask:A,engine,parser:{parse:()=>[]},initialPet:{nudges:'off'},info:()=>({screenSharing:state.on})});
 const open=line=>{f.node.emit('click');const input=new f.Element(),out=new f.Element(),more=new f.Element();input.value=line;input.setAttribute('data-pet-question','');input.parentNode=f.bubble;f.bubble.slots={'[data-pet-question]':input,'[data-pet-preview]':out,'[data-pet-suggestions]':more};if(line){f.bubble.emit('input',{target:input});f.advance(30);}return input;};
 return {f,told,asked,open,own:()=>!!f.bubble?.hasAttribute('data-rd-demo-own'),flip(to){state.on=to;for(const fn of [...told])fn();}};
}
test('his bubble is his own while it is on, so no grade in it is made up twice; switched, a typed line is read again',()=>{
 const p=pony(),input=p.open('my grades');assert.equal(p.own(),false);assert.deepEqual(p.asked.at(-1),['my grades',false]);const bubble=p.f.bubble;
 p.flip(true);assert.equal(p.f.bubble,bubble,'the line stays');assert.equal(input.value,'my grades');assert.deepEqual(p.asked.at(-1),['my grades',true],'read again');assert.equal(p.own(),true);
 p.flip(false);assert.deepEqual(p.asked.at(-1),['my grades',false]);assert.equal(p.own(),false);
});
test('switched while his bubble holds no line, it folds; opened again it is his own; gone, he hears nothing more',()=>{
 const p=pony();p.open('');assert.ok(p.f.bubble);p.flip(true);assert.ok(!p.f.bubble,'folded');p.open('');assert.equal(p.own(),true);
 assert.equal(p.told.size,1);p.f.controller.destroy();assert.equal(p.told.size,0);
});
