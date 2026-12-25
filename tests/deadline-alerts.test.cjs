'use strict';
// Deadline alerts: what goes off and when (extension/deadline-alerts.js). Pure: every time is given, nothing is stored.
const {test}=require('node:test'),assert=require('node:assert/strict');
const A=require('../extension/deadline-alerts.js'),core=require('../extension/core.js'),personalWork=require('../extension/personal-work.js');
const NY='America/New_York',Z=s=>Date.parse(s),MIN=60000,HOUR=60*MIN;
const NOW=Z('2026-12-07T15:00:00Z');                       // Monday 7 December 2026, 10:00 AM in New York
const DUE=Z('2026-12-09T04:59:00Z');                       // Tuesday 8 December, 11:59 PM in New York
const item=(o={})=>({key:'a:1:10',id:'10',courseId:'1',course:'Chem',title:'Lab report',due:DUE,url:'https://school.instructure.com/courses/1/assignments/10',done:false,hidden:false,check:true,...o});
const prefs=(o={})=>({...A.defaults(),on:true,quiet:{on:false,from:22*60,to:7*60},...o});
const plan=(o={})=>A.plan({items:[item()],changes:[],prefs:prefs(),zone:NY,now:NOW,sent:{},...o});
const iso=ms=>new Date(ms).toISOString();

test('the choices are made safe: unknown kinds, times and courses are dropped; alerts stay off unless turned on',()=>{
 assert.deepEqual(A.clean(null),A.defaults());assert.deepEqual(A.clean('on'),A.defaults());
 assert.equal(A.defaults().on,false,'nothing is shown until the student turns alerts on');
 const c=A.clean({on:'yes',since:-4,when:['hours1','soon','evening','hours1'],quiet:{on:false,from:1440,to:-1},off:['12',12,'abc','personal','12']});
 assert.equal(c.on,false);assert.equal(c.since,0);assert.deepEqual(c.when,['evening','hours1'],'in their own order, once');
 assert.deepEqual(c.quiet,{on:false,from:22*60,to:7*60});assert.deepEqual(c.off,['12','personal']);
 assert.deepEqual(A.clean({on:true,when:[]}).when,[],'no time chosen: none');
 assert.equal(A.zoneOf('Not/AZone'),NY);assert.equal(A.zoneOf('Asia/Kolkata'),'Asia/Kolkata');
});

test('a wall clock in a zone: ordinary days, the spring gap, the autumn repeat and a half-hour zone',()=>{
 assert.equal(iso(A.wall(2026,12,7,19*60,NY)),'2026-12-08T00:00:00.000Z');
 assert.equal(iso(A.wall(2026,7,1,19*60,NY)),'2026-07-01T23:00:00.000Z','summer time');
 assert.equal(iso(A.wall(2026,3,8,2*60+30,NY)),'2026-03-08T07:30:00.000Z','2:30 does not exist: read as 3:30 summer time');
 assert.equal(iso(A.wall(2026,3,8,7*60,NY)),'2026-03-08T11:00:00.000Z','7:00 on the morning of the change');
 assert.equal(iso(A.wall(2026,11,1,90,NY)),'2026-11-01T05:30:00.000Z','1:30 happens twice: the first one');
 assert.equal(iso(A.wall(2026,11,1,7*60,NY)),'2026-11-01T12:00:00.000Z');
 assert.equal(iso(A.wall(2026,12,7,19*60,'Asia/Kolkata')),'2026-12-07T13:30:00.000Z');
 assert.equal(iso(A.wall(2026,12,7,19*60,'Asia/Kathmandu')),'2026-12-07T13:15:00.000Z');
 const p=A.local(Z('2026-12-09T04:59:00Z'),NY);assert.deepEqual([p.y,p.m,p.d,p.min],[2026,12,8,23*60+59]);
});

test('evening before and morning of fall on the student’s own clock, whatever the computer’s zone',()=>{
 const p=plan({prefs:prefs({when:['evening','morning']})});
 assert.deepEqual(p.fire,[]);assert.deepEqual(p.coming.map(g=>[g.kind,iso(g.at)]),[['evening','2026-12-08T00:00:00.000Z'],['morning','2026-12-08T12:00:00.000Z']]);
 assert.equal(p.next,Z('2026-12-08T00:00:00Z'),'the worker wakes for the first');
 const k=plan({prefs:prefs({when:['evening','morning']}),zone:'Asia/Kolkata'});
 assert.deepEqual(k.coming.map(g=>iso(g.at)),['2026-12-08T13:30:00.000Z','2026-12-09T01:30:00.000Z'],'7 PM and 7 AM in Kolkata');
 // a deadline just after midnight: "the evening before" is the evening of the day before that day
 const late=plan({items:[item({due:Z('2026-12-09T05:30:00Z')})],prefs:prefs({when:['evening']})});
 assert.equal(iso(late.coming[0].at),'2026-12-09T00:00:00.000Z','due Wednesday 12:30 AM: Tuesday 7 PM');
});

test('hours before the work is due, and nothing that would come too late',()=>{
 const due=Z('2026-12-07T20:00:00Z'),p=plan({items:[item({due})],prefs:prefs({when:['hours3','hours1']})});
 assert.deepEqual(p.coming.map(g=>[g.kind,iso(g.at)]),[['hours3','2026-12-07T17:00:00.000Z'],['hours1','2026-12-07T19:00:00.000Z']]);
 // the evening before a deadline at 7:05 PM the same day... is yesterday: due today at 7:05 AM has no evening alert left
 const soon=plan({items:[item({due:Z('2026-12-07T15:20:00Z')})],prefs:prefs({when:['hours3','hours1']})});
 assert.deepEqual(soon.fire.length,1,'both were due to go off already: once, now');
 assert.deepEqual(soon.fire[0].ids.length,2);assert.equal(soon.fire[0].at,NOW);
 const gone=plan({items:[item({due:Z('2026-12-07T15:05:00Z')})],prefs:prefs({when:['hours3','hours1']})});
 assert.deepEqual([gone.fire,gone.coming],[[],[]],'ten minutes or less before the work is due: nothing');
 const past=plan({items:[item({due:Z('2026-12-07T14:00:00Z')})],prefs:prefs({when:['hours3','hours1','evening','morning']})});
 assert.deepEqual([past.fire,past.coming,past.next],[[],[],null],'never after the work is due');
});

test('quiet hours across midnight hold an alert to their end, or bring it before they begin when the end is too late',()=>{
 const q={on:true,from:22*60,to:7*60};
 // due 8:00 AM: 3 h before is 5:00 AM (quiet) -> 7:00 AM, and 1 h before is 7:00 AM: one alert at 7:00
 const held=plan({items:[item({due:Z('2026-12-08T13:00:00Z')})],prefs:prefs({when:['hours3','hours1'],quiet:q})});
 assert.equal(held.coming.length,1);assert.equal(iso(held.coming[0].at),'2026-12-08T12:00:00.000Z');assert.equal(held.coming[0].ids.length,2);
 // due 7:05 AM: 7:00 is too close, so the alert comes at 9:59 PM the night before
 const back=plan({items:[item({due:Z('2026-12-08T12:05:00Z')})],prefs:prefs({when:['hours3','hours1'],quiet:q})});
 assert.equal(back.coming.length,1);assert.equal(iso(back.coming[0].at),'2026-12-08T02:59:00.000Z');
 assert.equal(A.quietAt(Z('2026-12-08T03:00:00Z'),q,NY),true,'10 PM');assert.equal(A.quietAt(Z('2026-12-08T12:00:00Z'),q,NY),false,'7 AM: over');
 assert.equal(A.quietAt(Z('2026-12-08T02:59:00Z'),q,NY),false);assert.equal(A.quietAt(NOW,{...q,on:false},NY),false);
 // a daytime span (from < to) works too
 const day={on:true,from:9*60,to:15*60};assert.equal(A.quietAt(NOW,day,NY),true);assert.equal(A.quietAt(Z('2026-12-07T20:30:00Z'),day,NY),false);
 assert.equal(A.place(Z('2026-12-07T16:00:00Z'),Z('2026-12-08T04:00:00Z'),day,NY),Z('2026-12-07T20:00:00Z'),'11 AM -> 3 PM');
});

test('quiet hours in a zone with summer time: the morning after the clocks change',()=>{
 const q={on:true,from:22*60,to:7*60},due=Z('2026-03-08T13:30:00Z');   // Sunday 8 March, 9:30 AM summer time
 const p=A.plan({items:[item({due})],changes:[],prefs:prefs({when:['hours3'],quiet:q}),zone:NY,now:Z('2026-03-07T15:00:00Z'),sent:{}});
 assert.equal(iso(p.coming[0].at),'2026-03-08T11:00:00.000Z','6:30 AM is quiet: 7:00 AM summer time');
});

test('a browser that was closed or asleep says what it missed once, not after the work is due, and not in quiet hours',()=>{
 const both=prefs({when:['evening','morning']}),wake=Z('2026-12-08T13:00:00Z');        // 8 AM Tuesday: both passed
 const p=plan({prefs:both,now:wake});
 assert.equal(p.fire.length,1);assert.equal(p.fire[0].ids.length,2);assert.equal(p.fire[0].at,wake);
 const sent=Object.fromEntries(p.fire[0].ids.map(id=>[id,wake]));
 const again=plan({prefs:both,now:wake+5*MIN,sent});assert.deepEqual([again.fire,again.coming],[[],[]],'said once');
 // woken at 11 PM Monday (quiet): the evening alert waits for 7 AM and the morning one joins it
 const q={on:true,from:22*60,to:7*60},night=Z('2026-12-08T04:00:00Z');
 const held=plan({prefs:prefs({when:['evening','morning'],quiet:q}),now:night});
 assert.deepEqual(held.fire,[]);assert.equal(held.coming.length,1);assert.equal(iso(held.coming[0].at),'2026-12-08T12:00:00.000Z');assert.equal(held.coming[0].ids.length,2);
 // woken at 11 PM for work due at 6:50 AM: no time left outside quiet hours, so nothing
 const none=plan({items:[item({due:Z('2026-12-08T11:50:00Z')})],prefs:prefs({when:['evening'],quiet:q}),now:night});
 assert.deepEqual([none.fire,none.coming],[[],[]]);
});

test('an alert is known by its work, its kind and its due date: a moved deadline alerts again',()=>{
 const p=plan({prefs:prefs({when:['evening']}),now:Z('2026-12-08T00:00:00Z')});
 assert.equal(p.fire.length,1);assert.deepEqual(p.fire[0].ids,['a:1:10|evening|2026-12-09T04:59:00.000Z']);
 const sent={[p.fire[0].ids[0]]:Z('2026-12-08T00:00:00Z')};
 assert.deepEqual(plan({prefs:prefs({when:['evening']}),now:Z('2026-12-08T00:01:00Z'),sent}).fire,[]);
 const moved=plan({items:[item({due:DUE+24*HOUR})],prefs:prefs({when:['evening']}),now:Z('2026-12-08T00:01:00Z'),sent});
 assert.deepEqual(moved.coming.map(g=>g.ids[0]),['a:1:10|evening|2026-12-10T04:59:00.000Z']);
 // a time chosen after an alert went off joins what was said, quietly
 const later=plan({prefs:prefs({when:['evening','hours3']}),now:Z('2026-12-08T00:01:00Z'),sent});
 assert.deepEqual(later.fire,[]);assert.equal(later.coming[0].kind,'hours3');
});

test('handed-in, checked-off, undated, hidden and switched-off work never alerts',()=>{
 const all=prefs({when:['evening','morning','hours3','hours1']}),at=Z('2026-12-09T03:00:00Z');
 for(const [name,o,extra]of [['handed in',{done:true}],['no due date',{due:null}],['hidden course',{hidden:true}],['course switched off',{},{off:['1']}],['far away',{due:NOW+30*24*HOUR}]]){
  const p=plan({items:[item(o)],prefs:{...all,...extra},now:at});assert.deepEqual([p.fire,p.coming],[[],[]],name);
 }
 assert.equal(plan({prefs:all,now:at}).fire.length,1,'the same work, open, does');
 assert.deepEqual(plan({prefs:prefs({when:[]})}).coming,[],'no times chosen');
});

test('alerts set before alerts were turned on are never sent late',()=>{
 const on=Z('2026-12-08T10:00:00Z');                        // turned on at 5 AM Tuesday, after the evening alert's time
 const p=plan({prefs:prefs({when:['evening','morning'],since:on}),now:on+MIN});
 assert.deepEqual(p.fire,[]);assert.deepEqual(p.coming.map(g=>g.kind),['morning']);
});

test('a deadline a teacher moved: said once, while it is news, never for work handed in or hidden',()=>{
 const change=(o={})=>({id:'c1',courseId:'1',assignmentId:'10',title:'Lab report',course:'Chem',before:'2026-12-08T04:59:00Z',after:'2026-12-09T04:59:00Z',observedAt:iso(NOW-HOUR),...o});
 const p=plan({changes:[change()],prefs:prefs({when:[]})});
 assert.equal(p.fire.length,1);assert.equal(p.fire[0].kind,'moved');assert.deepEqual(p.fire[0].ids,['moved|c1']);
 const n=A.note(p.fire[0],{zone:NY,now:NOW});
 assert.equal(n.title,'New due date: Lab report');assert.equal(n.message,'Now tomorrow 11:59 PM, was today 11:59 PM · Chem','no capital in the middle of the line');
 assert.equal(A.note({...p.fire[0],moved:{before:DUE,after:Z('2026-12-11T20:00:00Z')}},{zone:NY,now:NOW}).message,'Now Fri 3:00 PM, was tomorrow 11:59 PM · Chem');
 for(const [name,o,extra]of [['said',{},{sent:{'moved|c1':NOW}}],['read on Home',{read:true}],['old news',{observedAt:iso(NOW-4*24*HOUR)}],['before alerts were on',{},{prefs:prefs({when:[],since:NOW-MIN})}],['now past',{after:iso(NOW-MIN)}],['course switched off',{},{prefs:prefs({when:[],off:['1']})}],['hidden course',{},{items:[item({hidden:true})]}]])
  assert.deepEqual(plan({changes:[change(o)],prefs:prefs({when:[]}),...extra}).fire,[],name);
 const done=plan({items:[item({done:true})],changes:[change()],prefs:prefs({when:[]})});
 assert.deepEqual(done.fire,[]);assert.deepEqual(done.covered,['moved|c1'],'handed in: written down, not said');
 const removed=plan({changes:[change({after:null})],prefs:prefs({when:[]})});assert.equal(A.note(removed.fire[0],{zone:NY,now:NOW}).message,'No due date now · Chem');
 const night=plan({changes:[change()],prefs:prefs({when:[],quiet:{on:true,from:22*60,to:7*60}}),now:Z('2026-12-08T04:00:00Z')});
 assert.deepEqual(night.fire,[]);assert.equal(iso(night.coming[0].at),'2026-12-08T12:00:00.000Z','quiet hours: the morning');
 assert.deepEqual(plan({changes:[change(),change(),{id:3},null,'x'],prefs:prefs({when:[]})}).fire.length,2,'one per change in the list; broken entries skipped');
});

test('the words: title, when it is due and the course; never points or grades',()=>{
 const g=d=>({kind:'hours3',ids:['x'],at:NOW,item:item({due:d,points:100,grade:'A',score:97})});
 const said=d=>A.note(g(d),{zone:NY,now:NOW});
 assert.deepEqual(said(Z('2026-12-07T17:00:00Z')),{title:'Lab report',message:'Due in 2 h, at 12:00 PM · Chem'});
 assert.equal(said(NOW+25*MIN).message,'Due in 25 min · Chem');
 assert.equal(said(NOW+59.6*MIN).message,'Due in 1 h, at 10:59 AM · Chem','59.6 min is said as an hour, not "60 min"');
 assert.equal(said(NOW+59.4*MIN).message,'Due in 59 min · Chem');
 assert.equal(said(NOW+11.6*HOUR).message,'Due today at 9:36 PM · Chem','11.6 h is not "12 h": the clock time');
 assert.equal(said(NOW+11.4*HOUR).message,'Due in 11 h, at 9:24 PM · Chem');
 assert.equal(said(DUE).message,'Due tomorrow at 11:59 PM · Chem');
 assert.equal(said(Z('2026-12-08T03:00:00Z')).message,'Due today at 10:00 PM · Chem','today, more than 12 hours on');
 assert.equal(said(Z('2026-12-11T20:00:00Z')).message,'Due Friday at 3:00 PM · Chem');
 assert.equal(said(Z('2026-12-20T20:00:00Z')).message,'Due Dec 20 at 3:00 PM · Chem');
 for(const d of [NOW+25*MIN,DUE,Z('2026-12-20T20:00:00Z')]){const n=said(d);assert.doesNotMatch(n.title+n.message,/100|97|\bA\b|point|pts|grade|score|%/i);}
 assert.equal(A.note({kind:'evening',item:item({title:'  Lab\nreport\u0007 ',course:''})},{zone:NY,now:NOW}).title,'Lab report','control characters and runs of space go');
 assert.equal(A.when(Z('2026-12-08T00:00:00Z'),{zone:NY,now:NOW}),'Today 7:00 PM');
 assert.equal(A.when(Z('2026-12-08T12:00:00Z'),{zone:NY,now:NOW}),'Tomorrow 7:00 AM');
 assert.equal(A.when(Z('2026-12-10T12:00:00Z'),{zone:NY,now:NOW}),'Thu 7:00 AM');
});

test('four or more at once are one notification that names them; a moved deadline is never counted as due soon',()=>{
 const gs=['A','B','C','D'].map((t,i)=>({kind:'hours1',ids:[t],at:NOW,item:item({key:'a:1:'+i,title:t})}));
 assert.equal(A.bundle(gs.slice(0,3),{zone:NY,now:NOW}).length,3);
 const [one]=A.bundle(gs,{zone:NY,now:NOW});assert.equal(one.title,'4 things due soon');assert.equal(one.message,'A · B · C …');assert.equal(one.groups.length,4);assert.equal(one.group,null);
 // three due soon and a deadline moved two days on: four notifications, the move with its new date
 const move=A.moved(item({key:'a:1:9',title:'Moved one',due:NOW+HOUR}),NOW+48*HOUR);
 const mixed=A.bundle([...gs.slice(0,3),move],{zone:NY,now:NOW});
 assert.deepEqual(mixed.map(n=>n.title),['A','B','C','New due date: Moved one']);assert.equal(mixed[3].message,'Now Wed 10:00 AM, was today 11:00 AM · Chem');assert.equal(mixed[3].group,move);
 // four due soon and one move: the bundle counts only the work due soon
 const both=A.bundle([...gs,move],{zone:NY,now:NOW});assert.deepEqual(both.map(n=>n.title),['4 things due soon','New due date: Moved one']);assert.equal(both[0].groups.length,4);
 // four moves at once: one note that names them (a press opens the dashboard, where Deadline changes lists the dates)
 const moves=['P','Q','R','S'].map((t,i)=>A.moved(item({key:'a:2:'+i,title:t}),DUE+i*HOUR));
 const [four]=A.bundle(moves,{zone:NY,now:NOW});assert.equal(four.title,'4 new due dates');assert.equal(four.message,'P · Q · R …');assert.equal(four.group,null);
});

test('a due date Canvas moved since the dashboard looked is laid over the snapshot until the snapshot catches up',()=>{
 const later=DUE+24*HOUR,live={'a:1:10':{from:DUE,to:later,at:NOW-HOUR}};
 const over=A.relive([item(),item({key:'a:1:11',id:'11'})],live,NOW);
 assert.equal(over.items[0].due,later,'the snapshot still says the old date: Canvas’s date is used');assert.equal(over.items[1].due,DUE,'other work as it was');assert.deepEqual(over.live,live);
 assert.notEqual(over.items[0],item(),'a copy: the snapshot’s own item is not changed');
 const caught=A.relive([item({due:later})],live,NOW);assert.equal(caught.items[0].due,later);assert.deepEqual(caught.live,{},'the snapshot caught up: the note goes');
 const again=A.relive([item({due:DUE+48*HOUR})],live,NOW);assert.equal(again.items[0].due,DUE+48*HOUR);assert.deepEqual(again.live,{},'moved again, seen by the dashboard: the snapshot knows better');
 assert.deepEqual(A.relive([item()],{'a:1:10':{from:DUE,to:later,at:NOW-22*24*HOUR}},NOW).live,{},'old notes go');
 assert.deepEqual(A.relive([],live,NOW).live,{},'work gone from the snapshot: the note goes');
 assert.equal(A.relive([item()],{'a:1:10':{from:DUE,to:null,at:NOW}},NOW).items[0].due,null,'its due date taken away: no alerts');
 assert.deepEqual(A.relive([item()],null,NOW).items,[item()]);
 // planned on the new date
 const p=A.plan({items:over.items,changes:[],prefs:prefs({when:['evening']}),zone:NY,now:NOW,sent:{}});
 assert.deepEqual(p.coming.map(g=>g.ids[0]),['a:1:11|evening|2026-12-09T04:59:00.000Z','a:1:10|evening|2026-12-10T04:59:00.000Z']);
});

test('a move said from Canvas before the dashboard saw it is not said again when the dashboard records it',()=>{
 const after=Z('2026-12-10T04:59:00Z'),change={id:'c7',courseId:'1',assignmentId:'10',title:'Lab report',course:'Chem',before:iso(DUE),after:iso(after),observedAt:iso(NOW-MIN)};
 assert.equal(A.movedId('a:1:10',after),'moved|a:1:10|2026-12-10T04:59:00.000Z');assert.equal(A.movedId('a:1:10',null),'moved|a:1:10|none');
 const said={[A.movedId('a:1:10',after)]:NOW-HOUR};
 const p=plan({items:[item({due:after})],changes:[change],prefs:prefs({when:[]}),sent:said});
 assert.deepEqual(p.fire,[]);assert.deepEqual(p.covered,['moved|c7']);
 assert.equal(plan({items:[item({due:after})],changes:[change],prefs:prefs({when:[]})}).fire.length,1,'not said before: said');
 assert.equal(plan({items:[item({due:after})],changes:[change],prefs:prefs({when:[]}),sent:{[A.movedId('a:1:10',after+24*HOUR)]:NOW}}).fire.length,1,'a different new date is a different move');
});

test('work whose new date was just said: what is late for it is written down, what is ahead stays',()=>{
 // due 11:30 AM, found at 9:50 AM: the 3 h alert (8:30) is late, the 1 h alert (10:30) is ahead, 40 min on
 const due=NOW+90*MIN,now=NOW-10*MIN,o={items:[item({due})],prefs:prefs({when:['hours3','hours1']}),now};
 const usual=plan(o);assert.equal(usual.fire.length,1,'without it, the late one goes now and takes the 10:30 one with it');assert.equal(usual.fire[0].ids.length,2);
 const told=plan({...o,fresh:['a:1:10']});
 assert.deepEqual(told.fire,[]);assert.deepEqual(told.covered,['a:1:10|hours3|'+iso(due)]);assert.deepEqual(told.coming.map(g=>[g.kind,g.at]),[['hours1',due-HOUR]]);assert.equal(told.next,due-HOUR);
});

test('what the worker asked lately is kept ten minutes',()=>{
 assert.deepEqual(A.recent({a:NOW-MIN,b:NOW-11*MIN,c:NOW+MIN,d:'x'},NOW),{a:NOW-MIN});assert.deepEqual(A.recent(null,NOW),{});
});

test('a discussion with two due dates: each date has its own alerts, also when the first part was missed',()=>{
 const part=(tag,due,state)=>({tag,due_at:due&&iso(due),points_possible:5,...(state?{submission:{workflow_state:state}}:{})}),THU=NOW+30*HOUR,SUN=NOW+102*HOUR;
 const items=(checkpoints,o={})=>A.collect({cache:{origin:'https://school.instructure.com',user:{id:'7'},courses:[{id:'1',name:'English'}],assignments:[{id:'10',course_id:'1',name:'Debate',due_at:null,has_sub_assignments:true,checkpoints,submission:{workflow_state:'unsubmitted',user_id:'7'},...o}]},personal:{},core,personalWork}).items;
 const both=items([part('reply_to_topic',THU),part('reply_to_entry',SUN)]);
 assert.deepEqual(both.map(i=>[i.key,i.id,i.part,i.due,i.done]),[['a:1:10:reply_to_topic','10',['reply_to_topic'],THU,false],['a:1:10:reply_to_entry','10',['reply_to_entry'],SUN,false]]);
 const plan=(list,now)=>A.plan({items:list,prefs:prefs({when:['hours3']}),zone:NY,now,sent:{}});
 assert.deepEqual(plan(both,NOW).coming.map(g=>g.at),[THU-3*HOUR,SUN-3*HOUR]);
 assert.deepEqual(plan(both,THU+HOUR).coming.map(g=>g.at),[SUN-3*HOUR],'the first part is past, handed in or not: the second still comes');
 assert.deepEqual(items([part('reply_to_topic',THU,'submitted'),part('reply_to_entry',SUN,'unsubmitted')]).map(i=>i.due),[SUN],'a part Canvas has is not alerted');
 const same=items([part('reply_to_topic',SUN,'submitted'),part('reply_to_entry',SUN,'unsubmitted')]);
 assert.deepEqual(same.map(i=>[i.key,i.part]),[['a:1:10:reply_to_topic',['reply_to_topic','reply_to_entry']]],'both parts on one date: one alert, known by the same key before and after a hand-in');
 assert.deepEqual(items([part('reply_to_topic',THU),part('reply_to_entry',SUN)],{due_at:iso(SUN)}).map(i=>[i.key,i.due]),[['a:1:10',SUN]],'a date of its own wins, as on Home');
 assert.deepEqual(items([part('reply_to_topic',THU),part('reply_to_entry',SUN)],{submission:{workflow_state:'submitted',user_id:'7'}}).map(i=>[i.key,i.done]),[['a:1:10',true]],'all of it handed in');
 assert.deepEqual(items([part('',THU),part('reply_to_entry',null)]).map(i=>i.key),['a:1:10'],'no part to tell apart: one alert, as before');
});

test('the work comes from what the dashboard already keeps on this device',()=>{
 const origin='https://school.instructure.com',sub=(state)=>state?{workflow_state:state,user_id:'7'}:null;
 const cache={origin,user:{id:'7'},fetchedAt:iso(NOW),courses:[{id:'1',name:'CHEM 101: Chemistry'},{id:'2',name:'History'},{id:'3',name:'Homeroom'}],assignments:[
  {id:'10',course_id:'1',name:'Lab report',due_at:iso(DUE),html_url:origin+'/courses/1/assignments/10',submission:sub('unsubmitted')},
  {id:'11',course_id:'1',name:'Quiz 4',due_at:iso(DUE),html_url:origin+'/courses/1/assignments/11',submission:sub('submitted')},
  {id:'12',course_id:'2',name:'Essay',due_at:iso(DUE),html_url:'https://elsewhere.example/courses/2/assignments/12'},
  {id:'13',course_id:'2',name:'Reading',due_at:null},
  {id:'quiz-5',course_id:'1',name:'Practice quiz',due_at:iso(DUE)},
  {id:'14',course_id:'3',name:'Form',due_at:iso(DUE)},
  {id:'15',course_id:'9',name:'Gone course',due_at:iso(DUE)},
  {id:'10',course_id:'1',name:'Lab report again',due_at:iso(DUE)}]};
 const personal={settings:{timeZone:'America/Chicago',hiddenCourses:['3'],coursePrefs:{2:{name:'World history'}}},tasks:{12:{checkedOff:true},'local-2':{progress:'done'}},
  customTasks:[{id:'local-1',name:'Flash cards',courseId:'personal',dueAt:iso(DUE)},{id:'local-2',name:'Done already',courseId:'1',dueAt:iso(DUE)},{id:'local-3',name:'Every day',courseId:'personal',dueAt:iso(DUE),repeat:{every:'day'}},{id:'local-4',name:'No date',courseId:'personal'}]};
 const out=A.collect({cache,personal,core,personalWork});
 assert.equal(out.zone,'America/Chicago');assert.equal(out.origin,origin);assert.equal(out.account,'7');
 const by=Object.fromEntries(out.items.map(i=>[i.key,i]));
 assert.deepEqual(Object.keys(by).sort(),['a:1:10','a:1:11','a:1:quiz-5','a:2:12','a:2:13','a:3:14','p:local-1','p:local-2'].sort(),'one per work; unknown courses, repeats and undated tasks left out');
 assert.equal(by['a:1:10'].done,false);assert.equal(by['a:1:11'].done,true,'handed in');assert.equal(by['a:2:12'].done,true,'checked off on Home');assert.equal(by['p:local-2'].done,true);
 assert.ok(by['a:2:12'].url.startsWith(origin+'/'),'a link to another site is never kept');assert.equal(by['a:1:10'].url,origin+'/courses/1/assignments/10');
 assert.equal(by['a:2:12'].course,'World history','the student’s own name for the course');assert.equal(by['a:3:14'].hidden,true);
 assert.equal(by['a:1:quiz-5'].check,false,'a quiz with no assignment cannot be asked about');assert.equal(by['a:1:10'].check,true);assert.equal(by['p:local-1'].check,false);
 assert.equal(by['a:2:13'].due,null);assert.equal(by['p:local-1'].course,'Personal');assert.equal(by['p:local-1'].url,origin+'/?reserve=open');
 assert.deepEqual(out.courses.map(c=>c.id),['1','2','personal'],'hidden courses are not offered');
 for(const i of out.items)assert.deepEqual(Object.keys(i).sort(),['check','course','courseId','done','due','hidden','id','key','title','url'].sort(),'no points, grades or scores carried');
 for(const [here,own,zone]of [['America/Denver',undefined,'America/Denver'],['America/Denver','Asia/Tokyo','Asia/Tokyo'],['America/Denver','','America/Denver'],[undefined,undefined,NY],['Not/AZone',undefined,NY]])
  assert.equal(A.collect({cache,personal:own===undefined?null:{settings:{timeZone:own}},core,zone:here}).zone,zone,'the student’s choice, else the computer’s own zone');
 assert.deepEqual(A.collect({cache:null,personal,core}).items,[]);assert.deepEqual(A.collect({cache:{...cache,courses:'x'},core}).items,[]);
 // and planned end to end in the student's zone
 const p=A.plan({items:out.items,prefs:prefs({when:['evening']}),zone:out.zone,now:NOW,sent:{}});
 assert.deepEqual(p.coming.map(g=>g.item.key).sort(),['a:1:10','a:1:quiz-5','p:local-1'].sort());
 assert.equal(iso(p.coming[0].at),'2026-12-08T01:00:00.000Z','7 PM in Chicago');
});

test('the sent log is kept short: three weeks, three thousand, nothing from the future',()=>{
 const sent={old:NOW-22*24*HOUR,keep:NOW-20*24*HOUR,future:NOW+2*24*HOUR,bad:'x',[('x').repeat(500)]:NOW};
 assert.deepEqual(Object.keys(A.prune(sent,NOW)),['keep']);
 const many=Object.fromEntries(Array.from({length:3100},(_,i)=>['k'+i,NOW-i*1000]));const kept=A.prune(many,NOW);
 assert.equal(Object.keys(kept).length,3000);assert.ok('k0' in kept&&!('k3099' in kept),'the newest stay');
 assert.deepEqual(A.prune(null,NOW),{});
});
