'use strict';
// Deadline alerts in the extension's worker (extension/deadline-alerts-worker.js), with the browser stood in for: storage,
// alarms, the optional notifications permission, notifications, tabs and the one request to Canvas before an alert.
const {test}=require('node:test'),assert=require('node:assert/strict');
const W=require('../extension/deadline-alerts-worker.js'),A=require('../extension/deadline-alerts.js');
const core=require('../extension/core.js'),personalWork=require('../extension/personal-work.js'),F=require('../extension/features.js'),site=require('../extension/site.js');
const ORIGIN='https://school.instructure.com',KEY='reserve:v1:'+ORIGIN+':7',MIN=60000,HOUR=60*MIN,Z=s=>Date.parse(s),iso=ms=>new Date(ms).toISOString();
const NOW=Z('2026-12-07T15:00:00Z');                              // 10:00 AM in New York
const assignment=(id,o={})=>({id,course_id:'1',name:'Lab report '+id,due_at:iso(NOW+3*HOUR-10*MIN),html_url:ORIGIN+'/courses/1/assignments/'+id,submission:{workflow_state:'unsubmitted',user_id:'7'},points_possible:100,...o});
const cache=(assignments=[assignment('10')])=>({origin:ORIGIN,user:{id:'7'},fetchedAt:iso(NOW-HOUR),courses:[{id:'1',name:'Chemistry'}],assignments});
const on=(o={})=>({[A.KEY]:{...A.defaults(),on:true,since:NOW-24*HOUR,when:['hours3','hours1'],quiet:{on:false,from:22*60,to:7*60},...o}});

// (zone: the computer's own, whatever computer runs the tests)
function browser({saved={},granted=true,notifications=true,fetch:reply,site:where=site,zone='America/New_York'}={}){
 const store=structuredClone(saved),alarms=new Map(),shown=[],cleared=[],opened=[],asked=[],L={};
 const ev=name=>({addListener:fn=>{L[name]=fn;}});
 const pick=keys=>keys==null?structuredClone(store):Object.fromEntries((Array.isArray(keys)?keys:[keys]).filter(k=>k in store).map(k=>[k,structuredClone(store[k])]));
 const chrome={
  runtime:{id:'ext',getURL:f=>'chrome-extension://ext/'+f,onMessage:ev('message'),onStartup:ev('startup'),onInstalled:ev('installed')},
  storage:{local:{get:async keys=>pick(keys),set:async v=>{Object.assign(store,structuredClone(v));},remove:async k=>{for(const key of [].concat(k))delete store[key];},getKeys:async()=>Object.keys(store)},onChanged:ev('changed')},
  alarms:{create:async(name,info)=>{alarms.set(name,info);},clear:async name=>alarms.delete(name),get:async name=>alarms.get(name),onAlarm:ev('alarm')},
  permissions:{contains:async p=>{assert.deepEqual(JSON.parse(JSON.stringify(p)),{permissions:['notifications']});return granted;},onAdded:ev('added'),onRemoved:ev('removed')},
  tabs:{create:async o=>{opened.push(o);return {id:3,windowId:4};}},windows:{update:async()=>{}}
 };
 if(notifications)chrome.notifications={create:async(id,o)=>{shown.push({id,...o});return id;},clear:async id=>{cleared.push(id);return true;},onClicked:ev('clicked')};
 const fetcher=async(url,options)=>{asked.push({url,options});if(typeof reply==='function')return reply(url);throw TypeError('offline');};
 let t=NOW,n=.5;
 const worker=W.create({chrome,now:()=>t,fetcher:()=>fetcher,features:()=>F,core:()=>core,personalWork:()=>personalWork,site:()=>({...where,timeZone:()=>zone}),random:()=>(n=(n+.37)%1)});
 return {worker,chrome,store,alarms,shown,cleared,opened,asked,L,at:v=>{t=v;}};
}
const json=body=>({ok:true,headers:{get:()=>'application/json; charset=utf-8'},text:async()=>'while(1);'+JSON.stringify(body)});

test('nothing is shown, and nothing wakes the worker, until the student turns alerts on and the browser allows them',async()=>{
 for(const [name,setup]of [['never turned on',{saved:{[KEY+':cache']:cache()}}],['turned on, permission not given',{saved:{[KEY+':cache']:cache(),...on()},granted:false}],['no notifications in this browser',{saved:{[KEY+':cache']:cache(),...on()},notifications:false}],
  ['the dashboard switched off',{saved:{[KEY+':cache']:cache(),...on(),[F.KEY]:{preset:'custom',custom:['math']}}}],['Canvas Harness switched off on Canvas',{saved:{[KEY+':cache']:cache(),...on(),[F.ON]:false}}]]){
  const b=browser(setup);b.alarms.set(W.ALARM,{when:1});b.alarms.set(W.TICK,{periodInMinutes:30});
  const r=await b.worker.run();assert.equal(r.active,false,name);assert.deepEqual(b.shown,[],name);assert.equal(b.alarms.size,0,name+': its alarms are gone');assert.deepEqual(b.asked,[],name+': Canvas is not asked');
 }
});

test('work due soon: asked about once, shown once, written down, and the next wake is set',async()=>{
 const b=browser({saved:{[KEY+':cache']:cache(),...on()},fetch:()=>json(assignment('10'))});
 const r=await b.worker.run();
 assert.equal(b.shown.length,1);const n=b.shown[0];
 assert.equal(n.title,'Lab report 10');assert.equal(n.message,'Due in 3 h, at 12:50 PM · Chemistry');assert.equal(n.type,'basic');assert.equal(n.iconUrl,'chrome-extension://ext/icons/icon-128.png');
 assert.doesNotMatch(JSON.stringify(n),/100|point|grade|score/i,'no points or grades');
 assert.equal(b.asked.length,1);assert.equal(b.asked[0].url,ORIGIN+'/api/v1/courses/1/assignments?assignment_ids[]=10&include[]=submission&include[]=checkpoints&include[]=sub_assignment_submissions&per_page=1','the school itself, about that one piece of work');
 assert.equal(b.asked[0].options.credentials,'include');assert.equal(b.asked[0].options.redirect,'error');
 assert.deepEqual(Object.keys(b.store[A.SENT]),['a:1:10|hours3|'+iso(NOW+3*HOUR-10*MIN)]);
 assert.equal(b.store[A.OPEN][n.id].url,ORIGIN+'/courses/1/assignments/10');
 assert.equal(b.alarms.get(W.ALARM).when,NOW+2*HOUR-10*MIN,'1 h before');assert.equal(b.alarms.get(W.TICK).periodInMinutes,30);
 assert.deepEqual(r.shown,[{title:n.title,message:n.message}]);
 await b.worker.run();assert.equal(b.shown.length,1,'not again');assert.equal(b.asked.length,1);
 b.at(NOW+2*HOUR-10*MIN);await b.worker.run();assert.equal(b.shown.length,2,'the 1 h alert at its time');assert.equal(b.shown[1].message,'Due in 1 h, at 12:50 PM · Chemistry');
 b.at(NOW+3*HOUR);await b.worker.run();assert.equal(b.shown.length,2);assert.equal(b.alarms.has(W.ALARM),false,'nothing left to wake for');assert.equal(b.alarms.has(W.TICK),true);
});

// A graded discussion can have two due dates and none of its own. The second one never got an alert, and a student who had
// done the first part on time was told of a "New due date" that nobody had set.
test('a discussion with two due dates: both are alerted, and a part handed in on time is not called a new due date',async()=>{
 const FIRST=NOW+4*HOUR,SECOND=NOW+76*HOUR,parts=(first,second,a=FIRST,b=SECOND)=>[{tag:'reply_to_topic',due_at:iso(a),submission:{workflow_state:first}},{tag:'reply_to_entry',due_at:iso(b),submission:{workflow_state:second}}];
 const debate=(checkpoints,o={})=>assignment('10',{name:'Debate',due_at:null,has_sub_assignments:true,checkpoints,...o}),U='unsubmitted',S='submitted';
 const story=async canvas=>{const b=browser({saved:{[KEY+':cache']:cache([debate(parts(U,U))]),...on({when:['hours1']})},fetch:()=>{const row=canvas();if(!row)throw TypeError('offline');return json(row);}});
  for(const t of [NOW,FIRST-HOUR,FIRST+HOUR,SECOND-HOUR,SECOND+HOUR]){b.at(t);await b.worker.run();}return b;};
 const first='Debate: Due in 1 h, at 2:00 PM · Chemistry',second='Debate: Due in 1 h, at 2:00 PM · Chemistry',said=b=>b.shown.map(n=>n.title+': '+n.message);
 assert.deepEqual(said(await story(()=>debate(parts(U,U)))),[first,second],'the first part missed: the second is still alerted');
 assert.deepEqual(said(await story(()=>null)),[first,second],'the same with no answer from Canvas');
 const onTime=await story(()=>debate(parts(S,U)));assert.deepEqual(said(onTime),[second],'the first part done in time: nothing about a new due date');
 assert.deepEqual(said(await story(()=>debate(parts(S,S),{submission:{workflow_state:S,user_id:'7'}}))),[],'all of it done');
 const moved=await story(()=>debate(parts(S,U,FIRST,SECOND+24*HOUR)));assert.equal(moved.shown.length,1);assert.match(said(moved)[0],/^New due date: Debate: Now .* was /,'a date a teacher did move is still told');
});

// Until a student has saved something (a setting, a check-off) there is no record of theirs, and the alerts took New York's
// clock: in California work due tonight at 11:59 PM was said to be "due tomorrow at 2:59 AM", three hours too early.
test('a student who has saved nothing yet is told the time on their own computer, as on Home',async()=>{
 const due=Z('2026-12-08T07:59:00Z'),of=async(zone,record={})=>{const b=browser({zone,saved:{[KEY+':cache']:cache([assignment('10',{due_at:iso(due)})]),...on({when:['evening','hours3'],since:NOW-48*HOUR}),...record}});
  const coming=(await b.worker.peek()).coming.map(c=>c.when);b.at(due-3*HOUR);await b.worker.run();return [coming,b.shown.map(n=>n.message)];};
 assert.deepEqual(await of('America/Los_Angeles'),[['Today 8:59 PM'],['Due in 3 h, at 11:59 PM · Chemistry']]);
 assert.deepEqual(await of('America/Los_Angeles',{[KEY]:{version:1,settings:{timeZone:'America/New_York'}}}),[['Today 7:00 PM','Today 11:59 PM'],['Due tomorrow at 2:59 AM · Chemistry']],'the zone the student chose wins');
});

test('handed in since the dashboard last looked: no alert, and it is not asked about again',async()=>{
 const b=browser({saved:{[KEY+':cache']:cache(),...on()},fetch:()=>json(assignment('10',{submission:{workflow_state:'submitted',user_id:'7'}}))});
 await b.worker.run();assert.deepEqual(b.shown,[]);assert.equal(b.asked.length,1);assert.equal(Object.keys(b.store[A.SENT]).length,1);
 await b.worker.run();assert.equal(b.asked.length,1);
 const excused=browser({saved:{[KEY+':cache']:cache(),...on()},fetch:()=>json(assignment('10',{submission:{excused:true,user_id:'7'}}))});await excused.worker.run();assert.deepEqual(excused.shown,[]);
 const moved=browser({saved:{[KEY+':cache']:cache(),...on()},fetch:()=>json(assignment('10',{due_at:iso(NOW+30*HOUR)}))});await moved.worker.run();
 assert.deepEqual(moved.shown.map(n=>[n.title,n.message]),[['New due date: Lab report 10','Now tomorrow 4:00 PM, was today 12:50 PM · Chemistry']],'moved since: the old time is not said, the new date is');
});

test('a teacher moved the due date earlier and the student has not opened Canvas: the new date is said, and the next alert comes on time for it',async()=>{
 // the snapshot: due 12:50 PM; Canvas now: 11:30 AM. Wakes every five minutes from 9:50 AM to past the real due time.
 const oldDue=NOW+3*HOUR-10*MIN,newDue=NOW+90*MIN;
 const b=browser({saved:{[KEY+':cache']:cache([assignment('10',{due_at:iso(oldDue)})]),...on()},fetch:()=>json(assignment('10',{due_at:iso(newDue)}))});
 b.at(oldDue-3*HOUR);const first=await b.worker.run();
 assert.deepEqual(b.shown.map(n=>[n.title,n.message]),[['New due date: Lab report 10','Now today 11:30 AM, was today 12:50 PM · Chemistry']],'at 9:50 the 3 h alert finds the move: the new date, at once');
 assert.equal(b.store[A.OPEN][b.shown[0].id].url,ORIGIN+'/courses/1/assignments/10','a press opens the work');
 assert.equal(first.next,newDue-HOUR,'the next wake is the 1 h alert for 11:30, not the half-hourly tick');assert.equal(b.alarms.get(W.ALARM).when,newDue-HOUR);
 assert.deepEqual(b.store[A.LIVE]['a:1:10'],{from:oldDue,to:newDue,at:oldDue-3*HOUR},'Canvas’s date kept beside the snapshot (the snapshot itself is not written)');
 assert.equal(b.store[KEY+':cache'].assignments[0].due_at,iso(oldDue));
 let t=oldDue-3*HOUR+5*MIN;
 for(;t<newDue-40*MIN;t+=5*MIN){b.at(t);await b.worker.run();}
 assert.deepEqual(b.shown.map(n=>n.message),['Now today 11:30 AM, was today 12:50 PM · Chemistry','Due in 1 h, at 11:30 AM · Chemistry'],'one note of the new date, then the 1 h alert at 10:30; the late 3 h alert of the new date is not said on top of the note');
 assert.equal(b.asked.length,2,'asked at 9:50 and at 10:30 only');
 // the student opens Canvas at 10:50: the snapshot has the new date and the dashboard records the move; nothing is said again
 const change={id:'1:10:x',courseId:'1',assignmentId:'10',title:'Lab report 10',course:'Chemistry',before:iso(oldDue),after:iso(newDue),observedAt:iso(newDue-40*MIN)};
 b.store[KEY+':cache']=cache([assignment('10',{due_at:iso(newDue)})]);b.store[KEY+':deadline-changes']={history:[change]};
 for(;t<=newDue+5*MIN;t+=5*MIN){b.at(t);await b.worker.run();}
 assert.equal(b.shown.length,2,'the dashboard’s record of the same move is not said again, nor anything late');
 assert.deepEqual(b.store[A.LIVE],{},'the snapshot caught up: the kept date goes');
});

test('moved a day later: said at once, then the alerts come for the new date, with no Canvas visit between',async()=>{
 const oldDue=NOW+3*HOUR-10*MIN,newDue=oldDue+24*HOUR;
 const b=browser({saved:{[KEY+':cache']:cache([assignment('10',{due_at:iso(oldDue)})]),...on()},fetch:()=>json(assignment('10',{due_at:iso(newDue)}))});
 for(let t=NOW-10*MIN;t<=newDue;t+=10*MIN){b.at(t);await b.worker.run();}
 assert.deepEqual(b.shown.map(n=>n.message),['Now tomorrow 12:50 PM, was today 12:50 PM · Chemistry','Due in 3 h, at 12:50 PM · Chemistry','Due in 1 h, at 12:50 PM · Chemistry']);
 assert.ok(b.asked.length<=4,'asked only at alert times ('+b.asked.length+')');
});

test('a due date moved to a time already past, or taken away',async()=>{
 const past=browser({saved:{[KEY+':cache']:cache(),...on()},fetch:()=>json(assignment('10',{due_at:iso(NOW+5*MIN)}))});await past.worker.run();
 assert.deepEqual(past.shown,[],'too close to be of use: nothing said');assert.ok(A.movedId('a:1:10',NOW+5*MIN) in past.store[A.SENT]);
 const none=browser({saved:{[KEY+':cache']:cache(),...on()},fetch:()=>json(assignment('10',{due_at:null}))});await none.worker.run();
 assert.deepEqual(none.shown.map(n=>n.message),['No due date now · Chemistry']);
 none.at(NOW+2*HOUR-10*MIN);await none.worker.run();assert.equal(none.shown.length,1,'no 1 h alert for a date that is gone');
});

test('more due at once than one wake asks about: nothing is said unasked; the rest are asked a minute later',async()=>{
 // eight pieces, all handed in since the last Canvas visit
 const as=Array.from({length:8},(_,i)=>assignment(String(20+i)));
 const b=browser({saved:{[KEY+':cache']:cache(as),...on()},fetch:url=>json(assignment(url.match(/assignment_ids\[\]=(\d+)/)[1],{submission:{workflow_state:'submitted',submitted_at:iso(NOW-HOUR),user_id:'7'}}))});
 const r=await b.worker.run();assert.equal(b.asked.length,6,'six asked in one wake');assert.deepEqual(b.shown,[]);assert.equal(r.held,2);
 assert.equal(b.alarms.get(W.ALARM).when,NOW+MIN,'the other two, a minute later');
 b.at(NOW+MIN);await b.worker.run();assert.equal(b.asked.length,8);assert.deepEqual(b.shown,[],'handed in: never said');
 // eight open ones: the first six are not asked again, and all eight go out together
 const open=browser({saved:{[KEY+':cache']:cache(as),...on()},fetch:url=>json(assignment(url.match(/assignment_ids\[\]=(\d+)/)[1]))});
 await open.worker.run();assert.deepEqual(open.shown,[]);open.at(NOW+MIN);await open.worker.run();
 assert.equal(open.asked.length,8,'each asked once');assert.deepEqual(open.shown.map(n=>n.title),['8 things due soon']);
 open.at(NOW+2*MIN);await open.worker.run();assert.equal(open.shown.length,1,'and not again');
});

test('a slow Canvas: the questions of one wake go out together, so the pass is over before the browser stops the worker',async()=>{
 // (an answer is waited for up to 8 s; six in a row were 48 s without a call to the browser, which stops a worker after 30)
 let answered=0,before=0;const as=Array.from({length:6},(_,i)=>assignment(String(20+i)));
 const b=browser({saved:{[KEY+':cache']:cache(as),...on()},fetch:async url=>{const id=url.match(/assignment_ids\[\]=(\d+)/)[1];await new Promise(r=>setTimeout(r,20));if(!answered++)before=b.asked.length;if(id==='22')throw TypeError('dropped');return json(assignment(id,id==='21'?{submission:{workflow_state:'submitted',user_id:'7'}}:{}));}});
 await b.worker.run();assert.equal(before,6,'all six asked before the first answer');assert.deepEqual(b.shown.map(n=>[n.title,n.message]),[['5 things due soon','Lab report 20 · Lab report 22 · Lab report 23 …']],'the order is kept, whatever came back first');
});
test('when Canvas cannot be asked, what the dashboard saved decides, as on Home',async()=>{
 const cases=[['offline',undefined],['signed out',()=>({ok:false,status:401,headers:{get:()=>'application/json'},text:async()=>'{}'})],['a sign-in page',()=>({ok:true,headers:{get:()=>'text/html'},text:async()=>'<html>'})],
  ['another account',()=>json(assignment('10',{submission:{workflow_state:'submitted',user_id:'8'}}))],['another assignment',()=>json(assignment('11'))],['not JSON',()=>({ok:true,headers:{get:()=>'application/json'},text:async()=>'{'})]];
 for(const [name,fetch]of cases){const b=browser({saved:{[KEY+':cache']:cache(),...on()},fetch});await b.worker.run();assert.equal(b.shown.length,1,name);}
 const done=browser({saved:{[KEY+':cache']:cache([assignment('10',{submission:{workflow_state:'graded',user_id:'7'}})]),...on()}});
 await done.worker.run();assert.deepEqual(done.shown,[]);assert.deepEqual(done.asked,[],'saved as handed in: never asked, never said');
 const ticked=browser({saved:{[KEY+':cache']:cache(),[KEY]:{tasks:{10:{checkedOff:true}}},...on()}});await ticked.worker.run();assert.deepEqual(ticked.shown,[],'checked off on Home');
});

test('a press on a notification opens that piece of work, and only on the school’s Canvas',async()=>{
 const b=browser({saved:{[KEY+':cache']:cache(),...on()}});await b.worker.run();const id=b.shown[0].id;
 await b.worker.clicked(id);assert.deepEqual(b.opened,[{url:ORIGIN+'/courses/1/assignments/10',active:true}]);assert.deepEqual(b.cleared,[id]);assert.equal(b.store[A.OPEN][id],undefined);
 await b.worker.clicked(id);await b.worker.clicked('someone-else');assert.equal(b.opened.length,1);
 b.store[A.OPEN]={'ch-alert-x':{url:'https://elsewhere.example/x',at:NOW}};await b.worker.clicked('ch-alert-x');assert.equal(b.opened.length,1,'never another site');
});

test('many at once are one notification, and it opens the dashboard',async()=>{
 const b=browser({saved:{[KEY+':cache']:cache(['10','11','12','13','14'].map(id=>assignment(id))),...on()}});
 await b.worker.run();assert.equal(b.shown.length,1);assert.equal(b.shown[0].title,'5 things due soon');
 assert.equal(Object.keys(b.store[A.SENT]).length,5);assert.equal(b.asked.length,5,'each still asked about first (offline here)');
 await b.worker.clicked(b.shown[0].id);assert.deepEqual(b.opened,[{url:ORIGIN+'/?reserve=open',active:true}]);
 // offline: nine pieces, six asked in the first wake (none said), three in the next, then all nine in one notification
 const most=browser({saved:{[KEY+':cache']:cache(Array.from({length:9},(_,i)=>assignment(String(20+i)))),...on()}});await most.worker.run();
 assert.equal(most.asked.length,6,'at most six asked in one wake');assert.deepEqual(most.shown,[]);
 most.at(NOW+MIN);await most.worker.run();assert.equal(most.asked.length,9);assert.deepEqual(most.shown.map(n=>n.title),['9 things due soon']);
});

test('work due soon and a moved deadline at once: the move is its own notification, with its new date',async()=>{
 const change={id:'c5',courseId:'1',assignmentId:'15',title:'Lab report 15',course:'Chemistry',before:iso(NOW+HOUR),after:iso(NOW+48*HOUR),observedAt:iso(NOW-MIN)};
 const as=['10','11','12','13'].map(id=>assignment(id)).concat(assignment('15',{due_at:iso(NOW+48*HOUR)}));
 const b=browser({saved:{[KEY+':cache']:cache(as),[KEY+':deadline-changes']:{history:[change]},...on()}});await b.worker.run();
 assert.deepEqual(b.shown.map(n=>[n.title,n.message]),[['4 things due soon','Lab report 10 · Lab report 11 · Lab report 12 …'],['New due date: Lab report 15','Now Wed 10:00 AM, was today 11:00 AM · Chemistry']]);
 assert.ok('moved|c5' in b.store[A.SENT]);
});

test('a deadline a teacher moved, as the dashboard saw it, is said once',async()=>{
 const change={id:'c9',courseId:'1',assignmentId:'10',title:'Lab report 10',course:'Chemistry',before:iso(NOW+3*HOUR-10*MIN),after:iso(NOW+51*HOUR),observedAt:iso(NOW-HOUR)};
 const b=browser({saved:{[KEY+':cache']:cache([assignment('10',{due_at:iso(NOW+51*HOUR)})]),[KEY+':deadline-changes']:{history:[change]},...on()}});
 await b.worker.run();assert.equal(b.shown.length,1);assert.equal(b.shown[0].title,'New due date: Lab report 10');assert.match(b.shown[0].message,/^Now Wed 1:00 PM, was today 12:50 PM · Chemistry$/);
 await b.worker.run();assert.equal(b.shown.length,1);
});

// a second school, and a second account at the first one
const NORTH='https://north.instructure.com',two={supported:u=>{try{return [ORIGIN,NORTH].includes(new URL(u).origin);}catch{return false;}}},key=(origin,id)=>'reserve:v1:'+origin+':'+id;
const at=(origin,id,o={})=>({[key(origin,id)+':cache']:{origin,user:{id},fetchedAt:iso(NOW-(o.ago||HOUR)),courses:o.courses||[{id:'1',name:'Chemistry'}],assignments:(o.work||[]).map(a=>({...a,html_url:origin+'/courses/'+a.course_id+'/assignments/'+a.id}))}});
test('every snapshot kept here is read, each with its own account; another site or a broken record is not',async()=>{
 const other='reserve:v1:https://elsewhere.example:7:cache',second=KEY.replace(':7',':8')+':cache';
 const b=browser({saved:{[other]:{...cache(),origin:'https://elsewhere.example'},[second]:{...cache([assignment('30')]),user:{id:'8'},fetchedAt:iso(NOW-5*HOUR)},[KEY+':cache']:cache(),...on()}});
 await b.worker.run();assert.deepEqual(b.shown.map(n=>n.title),['Lab report 10','Lab report 30']);
 const broken=browser({saved:{[KEY+':cache']:{...cache(),user:{id:'9'}},...on()}});await broken.worker.run();assert.deepEqual(broken.shown,[]);
});

test('two schools, the one opened last with nothing due: the other one’s work is still said, asked of its own Canvas and opened there',async()=>{
 const saved={...at(ORIGIN,'7',{ago:5*HOUR,work:[assignment('10')]}),...at(NORTH,'70',{ago:MIN,courses:[{id:'2',name:'History'}],work:[assignment('11',{course_id:'2',name:'Treaty essay',due_at:iso(NOW+2*HOUR+30*MIN)})]}),...on()};
 const b=browser({saved,site:two,fetch:url=>json(url.startsWith(NORTH)?assignment('11',{course_id:'2',due_at:iso(NOW+2*HOUR+30*MIN),submission:{workflow_state:'unsubmitted',user_id:'70'}}):assignment('10'))});
 await b.worker.run();assert.deepEqual(b.shown.map(n=>[n.title,n.message]),[['Treaty essay','Due in 3 h, at 12:30 PM · History'],['Lab report 10','Due in 3 h, at 12:50 PM · Chemistry']]);
 assert.deepEqual(b.asked.map(a=>a.url.split('&')[0]),[NORTH+'/api/v1/courses/2/assignments?assignment_ids[]=11',ORIGIN+'/api/v1/courses/1/assignments?assignment_ids[]=10']);
 assert.deepEqual(b.shown.map(n=>b.store[A.OPEN][n.id].url),[NORTH+'/courses/2/assignments/11',ORIGIN+'/courses/1/assignments/10']);assert.equal(b.alarms.get(W.ALARM).when,NOW+90*MIN,'the next wake is the soonest of both');
 await b.worker.run();assert.equal(b.shown.length,2,'each once');
 const p=await b.worker.peek();assert.deepEqual(p.coming.map(c=>c.title),['Treaty essay','Lab report 10']);assert.deepEqual(p.courses,[{id:'2',name:'History'},{id:'1',name:'Chemistry'}]);
});
test('the evening before, in two schools: each one’s work is said that evening, and not again',async()=>{
 const T=Z('2026-12-08T00:05:00Z'),due=iso(Z('2026-12-08T20:00:00Z')),north={course_id:'2',name:'Treaty essay',due_at:due}; // 7:05 PM; due 3 PM the next day
 const b=browser({site:two,saved:{...at(ORIGIN,'7',{ago:5*HOUR,work:[assignment('10',{due_at:due})]}),...at(NORTH,'70',{ago:MIN,courses:[{id:'2',name:'History'}],work:[assignment('11',north)]}),...on({when:['evening']})},
  fetch:url=>json(url.startsWith(NORTH)?assignment('11',{...north,submission:{workflow_state:'unsubmitted',user_id:'70'}}):assignment('10',{due_at:due}))});
 b.at(T);await b.worker.run();assert.deepEqual(b.shown.map(n=>n.title).sort(),['Lab report 10','Treaty essay']);
 for(const m of [1,30,55])b.at(T+m*MIN),await b.worker.run();assert.equal(b.shown.length,2);
});
test('four or more due in one school are one notification of that school and open its own dashboard',async()=>{
 const b=browser({site:two,saved:{...at(ORIGIN,'7',{ago:5*HOUR,work:['10','11','12','13'].map(i=>assignment(i))}),...at(NORTH,'70',{ago:MIN,courses:[{id:'2',name:'History'}],work:[assignment('21',{course_id:'2'})]}),...on()}});
 await b.worker.run();assert.deepEqual(b.shown.map(n=>n.title),['Lab report 21','4 things due soon']);assert.deepEqual(b.shown.map(n=>b.store[A.OPEN][n.id].url),[NORTH+'/courses/2/assignments/21',ORIGIN+'/?reserve=open']);assert.equal(b.asked.length,5);
});
test('more than one wake may ask, over two schools: six in all, and only the school that is not through waits',async()=>{
 const b=browser({site:two,saved:{...at(NORTH,'70',{ago:MIN,courses:[{id:'2',name:'History'}],work:[assignment('21',{course_id:'2'})]}),...at(ORIGIN,'7',{ago:HOUR,work:Array.from({length:7},(_,i)=>assignment(String(30+i)))}),...on()}});
 await b.worker.run();assert.equal(b.asked.length,6);assert.deepEqual(b.shown.map(n=>n.title),['Lab report 21']);assert.equal(b.alarms.get(W.ALARM).when,NOW+MIN);
 b.at(NOW+MIN);await b.worker.run();assert.equal(b.asked.length,8);assert.deepEqual(b.shown.map(n=>n.title),['Lab report 21','7 things due soon']);
});
test('the same Canvas under two addresses, and the same moved date in both: said once, by the one opened last',async()=>{
 const change=(o={})=>({id:'c1',courseId:'1',assignmentId:'15',title:'Lab report 15',course:'Chemistry',before:iso(NOW+HOUR),after:iso(NOW+48*HOUR),observedAt:iso(NOW-MIN),...o}),work=[assignment('10'),assignment('15',{due_at:iso(NOW+48*HOUR)})];
 const b=browser({site:two,saved:{...at(ORIGIN,'7',{ago:5*HOUR,work}),...at(NORTH,'7',{ago:MIN,work}),[key(ORIGIN,'7')+':deadline-changes']:{history:[change()]},[key(NORTH,'7')+':deadline-changes']:{history:[change({id:'c2'})]},...on()}});
 await b.worker.run();assert.deepEqual(b.shown.map(n=>n.title),['Lab report 10','New due date: Lab report 15']);assert.equal(b.store[A.OPEN][b.shown[0].id].url,NORTH+'/courses/1/assignments/10');
 b.at(NOW+HOUR);await b.worker.run();assert.equal(b.shown.length,2);assert.equal((await b.worker.peek()).courses.length,1);
 // handed in, says the newer one: the older snapshot does not say it is due
 const done=browser({site:two,saved:{...at(ORIGIN,'7',{ago:5*HOUR,work:[assignment('10')]}),...at(NORTH,'7',{ago:MIN,work:[assignment('10',{submission:{workflow_state:'submitted',user_id:'7'}})]}),...on()}});await done.worker.run();assert.deepEqual(done.shown,[]);
});
test('two students of one class on one computer: one notice for both; handed in by the one, still said for the other',async()=>{
 const saved={...at(ORIGIN,'7',{ago:MIN,work:[assignment('10')]}),...at(ORIGIN,'8',{ago:HOUR,work:[assignment('10',{submission:{workflow_state:'unsubmitted',user_id:'8'}})]}),...on()};
 const b=browser({saved,fetch:()=>json(assignment('10'))});await b.worker.run();assert.equal(b.shown.length,1);assert.deepEqual((await b.worker.peek()).coming.map(c=>c.kind),['hours1']);
 const one=browser({saved,fetch:()=>json(assignment('10',{submission:{workflow_state:'submitted',user_id:'7'}}))});await one.worker.run();assert.equal(one.shown.length,1);await one.worker.run();assert.equal(one.shown.length,1);
});
test('each account’s own time zone and hidden courses count; an account not opened for a month is left out, unless it is the only one',async()=>{
 const north=at(NORTH,'70',{ago:MIN,courses:[{id:'2',name:'History'},{id:'3',name:'Art'}],work:[assignment('21',{course_id:'2'}),assignment('22',{course_id:'3'})]});
 const b=browser({site:two,saved:{...at(ORIGIN,'7',{work:[assignment('10')]}),...north,[key(NORTH,'70')]:{settings:{timeZone:'America/Los_Angeles',hiddenCourses:['3']}},...on()}});await b.worker.run();
 assert.deepEqual(b.shown.map(n=>n.message),['Due in 3 h, at 12:50 PM · Chemistry','Due in 3 h, at 9:50 AM · History'].reverse());
 const DAY=24*HOUR,old={...at(ORIGIN,'7',{ago:31*DAY,work:[assignment('10')]})},left=browser({site:two,saved:{...old,...at(NORTH,'70',{ago:MIN}),...on()}});await left.worker.run();assert.deepEqual(left.shown,[]);
 const only=browser({site:two,saved:{...old,...on()}});await only.worker.run();assert.equal(only.shown.length,1);
});
test('Screen sharing with course names covered: an alert says no course; without that choice, or switched off, it does',async()=>{
 const change={id:'c5',courseId:'1',assignmentId:'15',title:'Lab report 15',course:'Chemistry',before:iso(NOW+HOUR),after:iso(NOW+48*HOUR),observedAt:iso(NOW-MIN)},saved={[KEY+':cache']:cache([assignment('10'),assignment('15',{due_at:iso(NOW+48*HOUR)})]),[KEY+':deadline-changes']:{history:[change]},...on()};
 for(const [demo,course]of [[{on:true,courses:true},false],[{on:true,courses:false},true],[{on:false,courses:true},true],[undefined,true]]){
  const b=browser({saved:{...saved,'reserve:demo':demo}});await b.worker.run();assert.equal(b.shown.length,2);
  assert.deepEqual(b.shown.map(n=>/Chemistry/.test(JSON.stringify(n))),[course,course],JSON.stringify(demo));assert.equal(b.shown[0].message,'Due in 3 h, at 12:50 PM'+(course?' · Chemistry':''));assert.equal(b.store[A.OPEN][b.shown[0].id].url,ORIGIN+'/courses/1/assignments/10');
 }
});
test('the browser’s answer finishes turning alerts on, even when the popup closed under it',async()=>{
 const b=browser({saved:{[KEY+':cache']:cache(),[A.ASK]:NOW-MIN}});await b.worker.given();
 assert.equal(b.store[A.KEY].on,true);assert.equal(b.store[A.KEY].since,NOW);assert.equal(b.store[A.ASK],undefined);assert.equal(b.shown.length,0,'nothing from before it was turned on');
 const old=browser({saved:{[A.ASK]:NOW-20*MIN}});await old.worker.given();assert.equal(old.store[A.KEY],undefined,'an old note does not turn anything on');
 const none=browser({});await none.worker.given();assert.equal(none.store[A.KEY],undefined,'a permission given elsewhere turns nothing on');
});

test('the popup can ask what is coming; no other page can',async()=>{
 const b=browser({saved:{[KEY+':cache']:cache([assignment('10',{due_at:iso(NOW+30*HOUR)})]),...on({when:['evening','hours1']})}});b.worker.start();
 const ask=sender=>new Promise(resolve=>{const keep=b.L.message({target:'ch-alerts',op:'peek'},sender,resolve);if(keep!==true)setTimeout(()=>resolve('no reply'),20);});
 const r=await ask({id:'ext',url:'chrome-extension://ext/popup.html'});
 assert.equal(r.ok,true);assert.equal(r.result.on,true);assert.equal(r.result.feature,true);assert.deepEqual(r.result.courses,[{id:'1',name:'Chemistry'}]);
 assert.deepEqual(r.result.coming.map(c=>[c.kind,c.when,c.title,c.course]),[['evening','Today 7:00 PM','Lab report 10','Chemistry'],['hours1','Tomorrow 3:00 PM','Lab report 10','Chemistry']]);
 for(const sender of [{id:'ext',url:ORIGIN+'/courses/1',tab:{id:1}},{id:'other',url:'chrome-extension://other/popup.html'},{id:'ext',url:'chrome-extension://ext/overnight.html'}])assert.equal((await ask(sender)).ok,false,JSON.stringify(sender));
 assert.equal(b.L.message({target:'something-else'},{id:'ext'},()=>{}),undefined,'other messages are left alone');
});

test('started in the worker: alarms, a permission given or taken, the browser starting and saved changes each bring a pass',async()=>{
 const b=browser({saved:{[KEY+':cache']:cache(),...on()}});b.worker.start();
 for(const name of ['alarm','clicked','added','removed','changed','startup','installed','message'])assert.equal(typeof b.L[name],'function',name);
 b.L.alarm({name:W.ALARM});await b.worker.run();assert.equal(b.shown.length,1);
 b.L.alarm({name:'someone-elses'});await b.worker.run();assert.equal(b.shown.length,1);
});

// ---- what the dashboard could save of its last look at Canvas (storage.js writeCache, session.js, deadline-changes.js)
const {createStore}=require('../extension/storage.js');
const saver=b=>createStore({accountId:'7',origin:ORIGIN,adapter:{read:async k=>structuredClone(b.store[k]),write:async(k,v)=>{b.store[k]=JSON.parse(JSON.stringify(v));}}});
test('a student with two thousand pieces of work and long instructions gets the alerts too',async()=>{
 const long='<p>'+'Read the chapter and answer the questions. '.repeat(100)+'</p>',b=browser({saved:on()}),old=Array.from({length:2000},(_,i)=>assignment(String(1000+i),{description:long,due_at:iso(NOW-40*24*HOUR)}));
 const look=cache([...old,assignment('10',{description:long})]);assert.ok(Buffer.byteLength(JSON.stringify(look))>8e6);
 await saver(b).writeCache(look);assert.equal((await b.worker.peek()).data,'ok');assert.equal((await b.worker.peek()).coming[0].title,'Lab report 10');
 await b.worker.run();assert.deepEqual(b.shown.map(n=>[n.title,n.message]),[['Lab report 10','Due in 3 h, at 12:50 PM · Chemistry']]);
 b.at(NOW+2*HOUR-10*MIN);await b.worker.run();assert.equal(b.shown.length,2,'and the one an hour before');
});
test('the popup hears when no look at Canvas is saved here, and when the last one could not be saved',async()=>{
 assert.equal((await browser({saved:on()}).worker.peek()).data,'none');
 const at=observedAt=>browser({saved:{[KEY+':cache']:cache(),[KEY+':deadline-changes']:{version:1,observedAt,baseline:[],history:[]},...on()}}).worker.peek().then(p=>p.data);
 assert.equal(await at(iso(NOW-HOUR)),'ok','the same look');assert.equal(await at(iso(NOW-3*HOUR)),'ok','Tools refreshed the copy since');assert.equal(await at(null),'ok');
 assert.equal(await at(iso(NOW-30*MIN)),'behind','the dashboard looked half an hour later, and the copy is still the old one');
 assert.equal(await at(iso(NOW-30000)),'ok','a look of this minute is still being saved');
});
test('a discussion in two halves: once the first post is sent its alert is not shown, and the replies\' date is no moved date',async()=>{
 const parts=[{tag:'reply_to_topic',due_at:iso(NOW+3*HOUR-10*MIN),points_possible:5},{tag:'reply_to_entry',due_at:iso(NOW+80*HOUR),points_possible:5}];
 const talk=(first,extra={})=>assignment('10',{name:'Debate',due_at:null,has_sub_assignments:true,checkpoints:parts,submission:{user_id:'7',workflow_state:first?'pending_review':'unsubmitted',submitted_at:first?iso(NOW-HOUR):null,
  sub_assignment_submissions:[{sub_assignment_tag:'reply_to_topic',submitted_at:first?iso(NOW-HOUR):null},{sub_assignment_tag:'reply_to_entry',submitted_at:null}]},...extra});
 const sent=browser({saved:{[KEY+':cache']:cache([talk(false)]),...on()},fetch:()=>json(talk(true))});await sent.worker.run();assert.deepEqual(sent.shown,[]);
 const open=browser({saved:{[KEY+':cache']:cache([talk(false)]),...on()},fetch:()=>json(talk(false))});await open.worker.run();assert.equal(open.shown.length,1);assert.match(JSON.stringify(open.shown),/Debate/);
});
