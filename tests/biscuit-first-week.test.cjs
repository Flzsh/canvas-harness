'use strict';
// Biscuit's first-week lines: in the week after a new install's first run ("reserve:first-run-done", this device
// only), one short pressable line a day that leads to one thing, behind every offer that has a reason today.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const E=require('../extension/biscuit-engine.js'),B=require('../extension/pony-brain.js'),A=require('../extension/pony-ask.js'),S=require('../extension/storage.js'),{fixture}=require('./pony-fixture.cjs');
const MIN=60000,DAY=86400000,ZONE='America/Los_Angeles',KEY='reserve:first-run-done';
// Keep was pressed at 21:50 on Wednesday 2 December in Los Angeles: already 3 December in UTC, so the days are the student's
const at=(day,clock)=>Date.parse('2026-12-'+String(2+day).padStart(2,'0')+'T'+clock+':00-08:00'),DONE=at(0,'21:50');
const FEATURES=['focus-room','grade-impact','grades','planner','customization','scene-themes'];
const features=(...off)=>FEATURES.map(id=>({id,name:id,on:!off.includes(id)}));
const courses=n=>Array.from({length:n},(_,i)=>({id:String(i+1),name:'Course '+(i+1)}));
const world=(now,patch={})=>({now,timeZone:ZONE,settings:{bedtime:'22:30',showGrades:true},pageKind:'materials',features:features(),courses:courses(7),assignments:[{id:'w1',title:'Read chapter 4',courseId:'1',dueAt:new Date(DONE+5*DAY).toISOString()}],firstRun:{doneAt:DONE},...patch});
const ledger=(...keys)=>({nudges:{day:'',count:0,items:keys.map(k=>'biscuit:first-week-'+k+'-2026-11-30')}});
const ORDER=['plan','focus','impact','planner','scenes','courses','ask'];
// what pets.js does when a line is shown: the day's count and the offer's id
function shown(brain,offer,now){const day=A.calendar(ZONE)(now).day;if(brain.nudges.day!==day){brain.nudges.day=day;brain.nudges.count=0;}brain.nudges.count++;brain.nudges.items.push('biscuit:'+offer.id);}
const key=offer=>offer?.kind==='welcome'?offer.id.split('-')[2]:offer?.kind??null;
const pick=(patch,done=[],now=at(1,'09:00'),state={})=>key(E.offer(world(now,patch),state,{brain:ledger(...done)}));

test('the seven lines come in order, one a calendar day of the student\'s, never before 3 minutes or after day 6',()=>{
 const brain=B.cleanLearning(),said=[];let last=0;
 const checks=[[0,'21:52'],[0,'21:53'],[0,'22:25'],...[1,2,3,4,5,6,7].flatMap(d=>[[d,'09:00'],[d,'13:00'],[d,'17:00']]),[7,'21:49']];
 for(const [day,clock] of checks){const now=at(day,clock),offer=E.offer(world(now),{},{brain,lastOffer:last});if(!offer)continue;assert.equal(offer.kind,'welcome');assert.equal(offer.score,60);said.push([day,clock,offer.id,offer.label,offer.action,offer.data]);shown(brain,offer,now);last=now;}
 assert.deepEqual(said,[
  [0,'21:53','first-week-plan-2026-12-02','Want to give Read chapter 4 a time?','plan',{local:true,itemId:'w1'}],
  [1,'09:00','first-week-focus-2026-12-03','Want to see the Focus room?','navigate',{tab:'focus-room'}],
  [2,'09:00','first-week-impact-2026-12-04','Want to see what counts most for your grade?','navigate',{tab:'impact'}],
  [3,'09:00','first-week-planner-2026-12-05','Your week is in the Planner. Look?','navigate',{tab:'planner'}],
  [4,'09:00','first-week-scenes-2026-12-06','Want another look? Scenes has more.','find',{key:'sceneTheme',entryId:'sceneTheme',kind:'setting'}],
  [5,'09:00','first-week-courses-2026-12-07','Hide a course you never open?','make-it-yours',{tab:'courses'}],
  [6,'09:00','first-week-ask-2026-12-08','Ask me where anything is.','help',{}]
 ]);
 for(const [,,,label] of said)assert.doesNotMatch(label,/!|\p{Extended_Pictographic}/u);
 assert.equal(pick({},ORDER),null,'all seven said: nothing more');
 assert.equal(key(E.offer(world(DONE+3*MIN-1000),{},{brain:B.cleanLearning()})),null);assert.equal(key(E.offer(world(DONE+3*MIN),{},{brain:B.cleanLearning()})),'plan');
 assert.equal(pick({},[],at(7,'09:00')),null,'day 7 is past the first week');assert.equal(pick({},['plan'],at(6,'21:00')),'focus','day 6 still is');
 // what held the later checks back: the same check, with the line shown on an earlier day instead, brings the next one
 assert.equal(key(E.offer(world(at(0,'22:25')),{},{brain:B.cleanLearning(ledger('plan')),lastOffer:at(0,'21:53')})),'focus');
});

test('a line waits for its condition; with none left that day there is no line',()=>{
 assert.equal(pick({}),'plan');
 for(const work of [[],[{id:'w2',title:'Late',dueAt:new Date(at(1,'08:00')).toISOString()}],[{id:'w2',title:'Far',dueAt:new Date(at(1,'09:00')+7*DAY+MIN).toISOString()}],[{id:'w2',title:'Done',done:true,dueAt:new Date(at(3,'09:00')).toISOString()}],[{id:'w2',title:'Planned',planned:true,dueAt:new Date(at(3,'09:00')).toISOString()}]])assert.equal(pick({assignments:work}),'focus',JSON.stringify(work));
 assert.equal(pick({local:{w1:{plannedDate:'2026-12-04'}}}),'focus','planned on this device');
 const long='A very long assignment title that goes on well past sixty characters in all',soon=E.offer(world(at(1,'09:00'),{assignments:[{id:'far',title:'Later one',dueAt:new Date(at(5,'09:00')).toISOString()},{id:'near',title:long,dueAt:new Date(at(2,'09:00')).toISOString()}]}),{},{brain:B.cleanLearning()});
 assert.equal(soon.data.itemId,'near','the soonest');assert.equal(soon.label,'Want to give '+long.slice(0,57)+'... a time?');assert.equal((long.slice(0,57)+'...').length,60);
 assert.equal(E.offer(world(at(1,'09:00'),{assignments:[{id:'x',title:'x'.repeat(60),dueAt:new Date(at(2,'09:00')).toISOString()}]}),{},{brain:B.cleanLearning()}).label,'Want to give '+'x'.repeat(60)+' a time?');
 assert.equal(pick({features:features('focus-room')},['plan']),'impact');
 for(const patch of [{features:features('grade-impact')},{features:features('grades')},{settings:{bedtime:'22:30',showGrades:false}}])assert.equal(pick(patch,['plan','focus']),'planner',JSON.stringify(patch));
 assert.equal(pick({features:features('planner')},['plan','focus']),'scenes','Grade impact on Home and the Planner both need the Planner');
 assert.equal(pick({features:features('scene-themes')},['plan','focus','impact','planner']),'courses');
 assert.equal(pick({features:features('customization')},['plan','focus','impact','planner']),'ask','both Make it yours tabs need the appearance editor');
 assert.equal(pick({courses:courses(6)},['plan','focus','impact','planner','scenes']),'ask');
 assert.equal(pick({courses:courses(7)},['plan','focus','impact','planner','scenes']),'courses');
});

test('nothing without the first week\'s start, for a replay, at night or in the future',()=>{
 assert.equal(pick({}),'plan');
 for(const firstRun of [undefined,{},{doneAt:String(DONE)},{doneAt:NaN},{doneAt:at(1,'09:01')}])assert.equal(pick({firstRun}),null,JSON.stringify(firstRun));
 // a replay of the tour writes no start (first-run.test.cjs), so an older install's week has long ended or there is none
 assert.equal(pick({firstRun:{doneAt:at(-30,'21:50')}}),null);
 assert.equal(pick({},[],at(1,'23:00')),null,'night');assert.equal(pick({skills:{night:false}},[],at(1,'23:00')),'plan','Night owl guard off');
});

test('every switch and guard that quiets an offer quiets the line',()=>{
 const now=at(1,'09:00'),base=world(now),brain=()=>B.cleanLearning();assert.equal(key(E.offer(base,{},{brain:brain()})),'plan');
 for(const [name,patch] of Object.entries({offers:{settings:{...base.settings,biscuitOffers:false}},offersOff:{offers:false},quiet:{pet:{nudges:'quiet'}},nudgesOff:{pet:{nudges:'off'}},petOff:{pet:{enabled:false}},roamOff:{pet:{roam:'off'}},focus:{focus:{running:true}},focusEnds:{focus:{endsAt:now+MIN}},onBreak:{focus:{breakUntil:now+MIN}},quiz:{quizTaking:true},quizPage:{pathname:'/courses/1/quizzes/2/take'}}))assert.equal(E.offer({...base,...patch},{},{brain:brain()}),null,name);
 for(const state of ['typing','dragging','hidden','busy','editing','modalOpen','offerOpen','activeOffer'])assert.equal(E.offer(base,{[state]:true},{brain:brain()}),null,state);
 assert.equal(E.offer(base,{},{brain:{...brain(),hiddenUntil:now+MIN}}),null,'hidden for an hour');
 assert.equal(E.offer(base,{},{brain:brain(),ignored:3}),null,'ignored three times');
 assert.equal(E.offer(base,{},{brain:brain(),lastOffer:now-10*MIN}),null,'too soon after the last offer');
 assert.equal(E.offer(base,{},{brain:{nudges:{day:'2026-12-03',count:3,items:[]}}}),null,'three already today');
 // no switch of its own (it would be a setting nobody needs after a week): Biscuit's offers, on or off, cover it
 assert.equal(B.SKILLS.welcome,undefined);assert.equal(Object.hasOwn(B.cleanSkills(),'welcome'),false);
});

test('an offer with a reason today wins the slot and does not use up the line',()=>{
 const now=at(1,'09:00'),soon=new Date(now+2*60*MIN).toISOString();
 const urgent=world(now,{assignments:[{id:'u',title:'Quiz corrections',courseId:'1',dueAt:soon}]}),brain=B.cleanLearning(),first=E.offer(urgent,{},{brain});
 assert.equal(first.kind,'next');shown(brain,first,now);
 const later=E.offer({...urgent,now:now+40*MIN},{},{brain,lastOffer:now});assert.equal(later.id,'first-week-plan-2026-12-03','the line comes at a later check that day');assert.equal(later.data.itemId,'u');
 const ready=world(now,{ai:true,studyAids:{aid:{kind:'practice',itemId:'w1',overnight:true,savedAt:now-MIN}}});assert.equal(E.offer(ready,{},{brain:B.cleanLearning()}).kind,'ready');
 assert.equal(E.offer(world(at(1,'19:00'),{pageKind:'dashboard',assignments:[{id:'w1',title:'Read chapter 4',dueAt:new Date(at(2,'09:00')).toISOString()}]}),{},{brain:B.cleanLearning()}).id,'plan-evening-2026-12-03');
 assert.equal(E.offer(world(now,{lastAction:'submission'}),{},{brain:B.cleanLearning()}).id,'after-submission');
 assert.equal(E.offer(world(now),{pendingBreak:true},{brain:B.cleanLearning()}).kind,'break');
 const inbox=world(now,{unreadAnnouncements:2}),b2=B.cleanLearning(),news=E.offer(inbox,{},{brain:b2});assert.equal(news.kind,'inbox');shown(b2,news,now);
 assert.equal(E.offer({...inbox,now:now+40*MIN},{},{brain:b2,lastOffer:now}).kind,'welcome');
 // the next day the waiting line is still the first one
 assert.equal(pick({},[],at(2,'09:00')),'plan');
});

// ---- the companion: shown once into the ledger, and a press hands its intent and fields on
function pet({done=[],now=at(1,'09:00')}={}){
 const calls=[],acts=Object.fromEntries(['plan','navigate','find','make-it-yours'].map(name=>[name,data=>{calls.push([name,data]);return {ok:true,message:'Done.'};}]));
 const f=fixture({brain:B,ask:A,engine:E,epoch:now-62000,info:()=>{const {now:_,...rest}=world(0);return rest;},actions:acts,initialPet:{nudges:'helpful',brain:B.cleanLearning(ledger(...done)),skills:B.cleanSkills()}});
 f.advance(1000);f.advance(61000);return {f,calls,get button(){return f.bubble?.children.find(b=>String(b.dataset.petSuggestion||'').startsWith('first-week-'));}};
}
const settle=async()=>{for(let i=0;i<8;i++)await Promise.resolve();},plain=v=>v===undefined?v:JSON.parse(JSON.stringify(v));

test('the line is shown as one button, recorded once in the ledger, and the next one waits for the next day',t=>{
 const p=pet();t.after(()=>p.f.controller.destroy());
 assert.ok(p.button,'the line is shown');assert.equal(p.button.dataset.petSuggestion,'first-week-plan-2026-12-03');assert.equal(p.f.bubble.html.split('>Want to give Read chapter 4 a time?</button>').length,2,'once, as the button');
 const items=()=>p.f.pet.brain.nudges.items.filter(v=>v.startsWith('biscuit:first-week-'));assert.deepEqual(items(),['biscuit:first-week-plan-2026-12-03']);assert.equal(p.f.pet.brain.nudges.count,1);
 // left alone it goes after 11 seconds; the checks later that day bring no other line, and the same id is never written twice
 for(let i=0;i<4;i++){p.f.advance(31*MIN);p.f.controller.sync();}
 assert.equal(p.button,undefined);assert.deepEqual(items(),['biscuit:first-week-plan-2026-12-03']);
 // the next morning (night ends at 06:00) the next line comes, once
 for(let i=0;i<22;i++){p.f.advance(60*MIN);p.f.controller.sync();}
 assert.deepEqual(items(),['biscuit:first-week-plan-2026-12-03','biscuit:first-week-focus-2026-12-04']);
});

test('a press hands each line\'s intent and fields to the action that runs it',async()=>{
 const want={plan:['plan',{local:true,itemId:'w1'}],focus:['navigate',{tab:'focus-room'}],impact:['navigate',{tab:'impact'}],planner:['navigate',{tab:'planner'}],scenes:['find',{key:'sceneTheme',entryId:'sceneTheme',kind:'setting'}],courses:['make-it-yours',{tab:'courses'}]};
 for(const [i,line] of ORDER.entries()){
  const p=pet({done:ORDER.slice(0,i)});
  try{
   assert.equal(p.button?.dataset.petSuggestion,'first-week-'+line+'-2026-12-03',line);p.f.bubble.emit('click',{target:p.button});await settle();
   if(line==='ask'){assert.deepEqual(p.calls,[]);assert.match(p.f.bubble?.html||'',/Things to try:/);}
   else assert.deepEqual(plain(p.calls),[want[line]],line);
  }finally{p.f.controller.destroy();}
 }
});

// ---- where the start comes from: device storage, read once and followed, into the snapshot; never the account record
const {fixture:dashboardFixture}=require('./dashboard-heading-fixture.cjs');
function dashboard(saved={}){
 const listeners=new Set(),reads=[];let widgets;
 const f=dashboardFixture({setup({env}){
  env.chrome={storage:{local:{async get(k){reads.push(k);return typeof k==='string'&&Object.hasOwn(saved,k)?{[k]:structuredClone(saved[k])}:{};}},onChanged:{addListener:fn=>listeners.add(fn),removeListener:fn=>listeners.delete(fn)}}};
  env.ReserveWidgets={create:options=>{widgets=options;return {sync(){},editing:()=>false,planUI:()=>({}),click:()=>false,finished(){},destroy(){}};}};
 }});
 return {f,reads,listeners,get context(){return widgets.getContext();},change(changes,area='local'){for(const fn of [...listeners])fn(changes,area);}};
}
const flush=async()=>{for(let i=0;i<4;i++)await new Promise(setImmediate);};

test('the page reads the start once from this device and follows it; the snapshot carries it only while it exists',async t=>{
 const d=dashboard();t.after(()=>d.f.dashboard.destroy());await flush();
 assert.equal(d.reads.filter(k=>k===KEY).length,1,'one read at mount, none per render');assert.equal(d.context.biscuitData.firstRun,undefined);
 // Keep is pressed after the page mounted: the change brings it in, no reload
 d.change({[KEY]:{newValue:{at:DONE}}});assert.deepEqual(plain(d.context.biscuitData.firstRun),{doneAt:DONE});
 d.change({other:{newValue:1}});assert.deepEqual(plain(d.context.biscuitData.firstRun),{doneAt:DONE},'other keys leave it');
 d.change({[KEY]:{newValue:{at:DONE}}},'sync');assert.deepEqual(plain(d.context.biscuitData.firstRun),{doneAt:DONE},'only this device\'s storage');
 d.change({[KEY]:{oldValue:{at:DONE}}});assert.equal(d.context.biscuitData.firstRun,undefined,'removed: gone');
 d.change({[KEY]:{newValue:{at:'soon'}}});assert.equal(d.context.biscuitData.firstRun,undefined,'not a time: none');
 for(let i=0;i<3;i++)d.context;assert.equal(d.reads.filter(k=>k===KEY).length,1);
 const e=dashboard({[KEY]:{at:DONE}});await flush();assert.deepEqual(plain(e.context.biscuitData.firstRun),{doneAt:DONE},'already there at mount');
 const replay=dashboard({'reserve:first-run':{at:1,fresh:false}});await flush();assert.equal(replay.context.biscuitData.firstRun,undefined,'a replay\'s note is not a start');
 for(const x of [e,replay]){const before=x.listeners.size;x.f.dashboard.destroy();assert.ok(x.listeners.size<before);assert.equal(x.listeners.size,0,'every storage listener goes');}
});

// the real Make it yours tab finder, loaded apart so this process keeps no global of it
const tabFor=(()=>{const ui=vm.createContext({});vm.runInContext(fs.readFileSync(path.join(__dirname,'../extension/customize-ui.js'),'utf8'),ui);return ui.ReserveCustomizeUI.tabFor;})();
function widgets({store,save,biscuitData}){
 let options;const opened=[];class Clock extends Date{static now(){return at(1,'09:00');}}
 const doc={addEventListener(){},removeEventListener(){},defaultView:{addEventListener(){},removeEventListener(){}}},container={ownerDocument:doc,querySelector:()=>null,querySelectorAll:()=>[]};
 const env=vm.createContext({console,Date:Clock,Map,Set,Promise,Intl,ReservePonyBrain:B,ReservePonyAsk:A,ReserveBiscuitEngine:E,ReserveCustomizeUI:{tabFor},ReservePetArt:{},ReservePets:{DEFAULTS:{},clean:v=>structuredClone(v),create:o=>{options=o;return {sync(){},setFocus(){},destroy(){}};}},setInterval:()=>1,clearInterval(){},setTimeout(){},clearTimeout(){}});
 for(const file of ['planner-model.js','study-kind.js','widgets.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,'../extension',file),'utf8'),env,{filename:file});
 const items=[{id:'w1',courseId:'1',name:'Read chapter 4',dueAt:new Date(DONE+5*DAY).toISOString()}];
 const c=env.ReserveWidgets.create({container,store,save,rerender(){},getContext:()=>({s:store.get().settings,items,local:store.get().tasks,courses:courses(7),now:at(1,'09:00'),theme:'light',studyAids:{},...(biscuitData?{biscuitData}:{})}),helpers:()=>({dayKey:()=>'2026-12-03',complete:x=>!!x.done}),openSettings:tab=>opened.push(tab)});c.sync();
 return {c,opened,get options(){return options;}};
}

async function account(t,disk=new Map()){const store=S.createStore({accountId:'1',adapter:{read:async k=>structuredClone(disk.get(k)),write:async(k,v)=>{disk.set(k,structuredClone(v));}}});t.after(()=>store.destroy());await store.load();await store.update(data=>{data.settings.timeZone=ZONE;});return {store,save:async fn=>{await store.update(fn);return true;}};}

test('the companion snapshot carries the start only from the page; the account record and its backup never do',async t=>{
 const disk=new Map([[KEY,{at:DONE}]]),{store,save}=await account(t,disk);
 const without=widgets({store,save});t.after(()=>without.c.destroy());assert.equal(Object.hasOwn(without.options.info(),'firstRun'),false);
 const w=widgets({store,save,biscuitData:{firstRun:{doneAt:DONE}}});t.after(()=>w.c.destroy());
 const snapshot=w.options.info();assert.deepEqual(snapshot.firstRun,{doneAt:DONE});
 const offer=E.offer({...snapshot,now:at(1,'09:00'),pet:store.get().pet},{},{brain:B.cleanLearning(store.get().pet.brain)});assert.equal(offer.id,'first-week-plan-2026-12-03');
 const claimed=await w.options.claimEngineOffer(offer,snapshot,{});assert.ok(claimed,'claimed through the account record');
 assert.equal(await w.options.claimEngineOffer(offer,snapshot,{}),null,'the same id is claimed once');
 const record=store.get(),backup=store.exportBackup(),saved=[...disk].filter(([k])=>k!==KEY);
 assert.deepEqual(record.pet.brain.nudges.items,['biscuit:first-week-plan-2026-12-03']);assert.ok(JSON.stringify(backup).includes('first-week-plan-2026-12-03'),'the ledger itself is kept');
 for(const [name,value] of [['record',record],['backup',backup],['saved',saved]]){const text=JSON.stringify(value);assert.doesNotMatch(text,/firstRun|first-run-done|doneAt/,name);assert.ok(!text.includes(String(DONE)),name);}
});

test('pressed, the Scenes and Courses lines open those tabs of Make it yours through the page\'s own actions',async t=>{
 const {store,save}=await account(t),w=widgets({store,save});t.after(()=>w.c.destroy());
 for(const [done,tab] of [[['plan','focus','impact','planner'],'scenes'],[['plan','focus','impact','planner','scenes'],'courses']]){
  const offer=E.offer(world(at(1,'09:00')),{},{brain:ledger(...done)}),result=await w.options.actions[offer.action](offer.data);
  assert.ok(result===true||result?.ok===true,tab);assert.equal(w.opened.at(-1),tab);
 }
 assert.deepEqual(w.opened,['scenes','courses']);
});

test('while the studio of the first run stands round the page, the companion on the page offers nothing; afterwards the line comes',t=>{
 const now=at(1,'09:00'),acts={plan:()=>({ok:true})};
 const f=fixture({brain:B,ask:A,engine:E,epoch:now-62000,info:()=>{const {now:_,...rest}=world(0);return rest;},actions:acts,initialPet:{nudges:'helpful',brain:B.cleanLearning(ledger()),skills:B.cleanSkills()}});
 t.after(()=>f.controller.destroy());
 const doc=f.node.ownerDocument,marks=new Set(['ch-first-run']);doc.documentElement={classList:{contains:name=>marks.has(name)}};
 const line=()=>f.bubble?.children.find(b=>String(b.dataset.petSuggestion||'').startsWith('first-week-'));
 f.advance(1000);f.advance(61000);for(let i=0;i<3;i++){f.advance(31*MIN);f.controller.sync();}
 assert.equal(line(),undefined,'nothing while the studio is up');assert.deepEqual(f.pet.brain.nudges.items,[],'and nothing is counted as shown');
 // (a shown line goes by itself after 11 seconds, so what was shown is read from the ledger)
 marks.clear();for(let i=0;i<3;i++){f.advance(31*MIN);f.controller.sync();}
 assert.deepEqual(f.pet.brain.nudges.items,['biscuit:first-week-plan-2026-12-03'],'the line comes once the studio is gone');
});
