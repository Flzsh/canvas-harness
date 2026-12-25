// Canvas Harness calendar (calendar.js): the planner's planned days and sessions in the .ics export, and the "Calendar feed" presses.
// Every file made here is read back by a small RFC 5545 reader of its own (not the code that wrote it): CRLF lines of at
// most 75 octets, unfolded, BEGIN/END nested, TEXT unescaped, and each event checked for UID, DTSTAMP, DTSTART and DTEND.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const Cal=require('../extension/calendar.js'),Core=require('../extension/core.js'),P=require('../extension/planner-model.js');

// ---- an independent reader ------------------------------------------------------------------------------------------------
function unfold(ics){
 assert.ok(ics.endsWith('\r\n'),'the file ends with CRLF');
 assert.equal(ics.replace(/\r\n/g,'').search(/[\r\n]/),-1,'no bare CR or LF');
 const physical=ics.slice(0,-2).split('\r\n'),logical=[];
 for(const line of physical){
  assert.ok(Buffer.byteLength(line,'utf8')<=75,`a line of ${Buffer.byteLength(line,'utf8')} octets: ${line}`);
  assert.doesNotMatch(line,/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/,'no character is split');
  if(/^[ \t]/.test(line)){assert.ok(logical.length,'a folded line follows a line');logical[logical.length-1]+=line.slice(1);}
  else logical.push(line);
 }
 return logical;
}
function read(ics){
 const root={name:'ROOT',props:[],children:[]},stack=[root];
 for(const line of unfold(ics)){
  const m=/^([A-Za-z0-9-]+)((?:;[A-Za-z0-9-]+=(?:"[^"]*"|[^";:,]*)(?:,(?:"[^"]*"|[^";:,]*))*)*):(.*)$/.exec(line);
  assert.ok(m,'a content line: '+line);
  const name=m[1].toUpperCase(),value=m[3],params=Object.fromEntries(m[2].split(';').slice(1).map(p=>{const i=p.indexOf('=');return [p.slice(0,i).toUpperCase(),p.slice(i+1)];}));
  if(name==='BEGIN'){const c={name:value,props:[],children:[]};stack[stack.length-1].children.push(c);stack.push(c);}
  else if(name==='END'){assert.equal(stack[stack.length-1].name,value,'END matches its BEGIN');stack.pop();assert.ok(stack.length>=1);}
  else{assert.ok(stack.length>1,'a property inside a component');stack[stack.length-1].props.push({name,params,value});}
 }
 assert.equal(stack.length,1,'every BEGIN has its END');
 return root.children;
}
// TEXT (RFC 5545 3.3.11): \\ \; \, \n are the only escapes, and a bare ; or , is not allowed
function text(value){
 let out='';
 for(let i=0;i<value.length;i++){const c=value[i];
  if(c==='\\'){const n=value[++i];if(n==='n'||n==='N')out+='\n';else if(n==='\\'||n===';'||n===',')out+=n;else assert.fail('a bad escape \\'+n+' in '+value);}
  else{assert.ok(c!==';'&&c!==',','an unescaped '+c+' in '+value);out+=c;}}
 return out;
}
const one=(ev,name)=>{const all=ev.props.filter(p=>p.name===name);assert.ok(all.length<=1,name+' once');return all[0];};
// The whole file, read and checked: its events as plain objects.
function calendar(ics){
 const top=read(ics);assert.equal(top.length,1);const cal=top[0];assert.equal(cal.name,'VCALENDAR');
 assert.equal(one(cal,'VERSION').value,'2.0');assert.ok(one(cal,'PRODID'));
 const uids=new Set();
 return cal.children.filter(c=>c.name==='VEVENT').map(ev=>{
  const uid=one(ev,'UID').value,stamp=one(ev,'DTSTAMP').value,start=one(ev,'DTSTART'),end=one(ev,'DTEND');
  assert.ok(uid&&!uids.has(uid),'a UID of its own: '+uid);uids.add(uid);
  assert.match(stamp,/^\d{8}T\d{6}Z$/);
  const allDay=start.params.VALUE==='DATE';
  if(allDay)assert.match(start.value,/^\d{8}$/);else assert.match(start.value,/^\d{8}T\d{6}Z$/);
  if(end){assert.equal(end.params.VALUE==='DATE',allDay,'DTEND is the kind DTSTART is');assert.ok(end.value>start.value,'it ends after it starts');}
  const summary=one(ev,'SUMMARY'),description=one(ev,'DESCRIPTION'),url=one(ev,'URL'),transp=one(ev,'TRANSP');
  return {uid,stamp,allDay,start:start.value,end:end?.value,summary:summary?text(summary.value):'',description:description?text(description.value):'',url:url?.value||'',transp:transp?.value||''};
 });
}
const iso=v=>new Date(Date.parse(v)).toISOString().replace(/[-:]/g,'').replace(/\.\d{3}Z$/,'Z');
const empty=(now)=>Core.exportICS([],{now});
const plans=(source,now,more={})=>calendar(Cal.withPlans(empty(now),source,{now,...more}).ics);

// ---- a made-up student's week (Monday 7 December 2026, 10:00 in New York) ---------------------------------------------------
const NOW=Date.parse('2026-12-07T15:00:00Z');
const items=[
 {id:'a1',courseId:'c1',courseName:'Biology',name:'Cell essay, part 2; draft',dueAt:'2026-12-10T04:59:00Z',url:'/courses/c1/assignments/a1',state:'unsubmitted'},
 {id:'t1',courseId:'',name:'Read chapter 4',personal:true,dueAt:null,url:''},
 {id:'a2',courseId:'c1',courseName:'Biology',name:'Lab sheet',dueAt:'2026-12-11T04:59:00Z',url:'/courses/c1/assignments/a2',state:'submitted'},
 {id:'a3',courseId:'c2',courseName:'History',name:'Map quiz',dueAt:'2026-12-12T04:59:00Z',url:'/courses/c2/assignments/a3',state:'unsubmitted'},
 {id:'a4',courseId:'c2',courseName:'History',name:'Old reading',dueAt:'2026-12-02T04:59:00Z',url:'/courses/c2/assignments/a4',state:'unsubmitted'},
 {id:'a5',courseId:'c2',courseName:'History',name:'Not planned yet',dueAt:'2026-12-14T04:59:00Z',url:'/courses/c2/assignments/a5',state:'unsubmitted'},
 {id:'r1',courseId:'',name:'Vocab review',personal:true,dueAt:null,url:'',repeat:{every:'week',interval:1,days:[1,3]}},
 {id:'x1',courseId:'c3',courseName:'Art',name:'Sketchbook',dueAt:'2026-12-16T04:59:00Z',url:'https://elsewhere.example.com/x',state:'unsubmitted'}
];
const local={
 a1:{plannedDate:'2026-12-08',estimate:45},
 t1:{plannedDate:'2026-12-09',plannedTime:'19:30',estimate:50},
 a2:{plannedDate:'2026-12-08',estimate:20},
 a3:{plannedDate:'2026-12-09',checkedOff:true},
 a4:{plannedDate:'2026-12-01'},
 r1:{plannedDate:'2026-12-07',plannedTime:'08:00',estimate:15},
 x1:{plannedDate:'2026-12-10'}
};
const week={items,local,zone:'America/New_York'};

test('a planned day is an all-day event the next day ends; a planned time is a timed event as long as the work',()=>{
 const list=plans(week,NOW),by=s=>list.filter(e=>e.summary===s);
 const essay=by('Work on: Cell essay, part 2; draft');assert.equal(essay.length,1);
 assert.deepEqual([essay[0].allDay,essay[0].start,essay[0].end,essay[0].transp],[true,'20261208','20261209','TRANSPARENT']);
 assert.match(essay[0].description,/^Biology\n45 min\nDue Wed, Dec 9, 11:59\sPM\nhttps:\/\/school\.instructure\.com\/courses\/c1\/assignments\/a1$/);
 assert.equal(essay[0].url,'https://school.instructure.com/courses/c1/assignments/a1');
 // the student's own session: 19:30 in New York is 00:30Z the next day, and 50 minutes long
 const read=by('Read chapter 4');assert.equal(read.length,1);
 assert.deepEqual([read[0].allDay,read[0].start,read[0].end,read[0].url,read[0].transp],[false,'20261210T003000Z','20261210T012000Z','','']);
 assert.equal(read[0].description,'50 min');
});

test('done, past, ticked-off and unplanned work stays out; a link to another site is not written',()=>{
 const list=plans(week,NOW),names=list.map(e=>e.summary);
 for(const gone of ['Lab sheet','Map quiz','Old reading','Not planned yet'])assert.ok(!names.some(n=>n.includes(gone)),gone);
 const art=list.find(e=>e.summary==='Work on: Sketchbook');assert.ok(art);assert.equal(art.url,'');assert.doesNotMatch(art.description,/elsewhere/);
});

test('a repeating session is written on exactly the days the planner calendar shows for it, eight weeks ahead',()=>{
 const list=plans(week,NOW).filter(e=>e.summary==='Vocab review');
 const today='2026-12-07',last=P.addDays(today,55);
 const entries=P.entries(items,local,{dayOf:v=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York'}).format(Date.parse(v)),isDone:(i,m)=>Core.isWorkComplete(i,m||{}),today});
 const shown=P.span(entries,today,today,56).days.filter(d=>d.all.some(e=>e.id==='r1')).map(d=>d.key);
 assert.equal(shown.length,16);assert.equal(shown[shown.length-1]<=last,true);
 assert.deepEqual(list.map(e=>e.start.slice(0,8)),shown.map(d=>d.replace(/-/g,'')));
 // every one at 08:00 in New York (13:00Z in winter), 15 minutes, each with a UID of its own day
 for(const e of list){assert.match(e.start,/T130000Z$/);assert.match(e.end,/T131500Z$/);assert.match(e.uid,new RegExp('^canvas-harness-plan-r1-'+e.start.slice(0,8)+'@'));}
 assert.equal(plans(week,NOW,{weeks:1}).filter(e=>e.summary==='Vocab review').length,2);
 // a series left undone on a past day: nothing is written in the past; it goes on from today, on its own days
 const late={zone:'America/New_York',items:[{id:'p1',name:'Every other day',personal:true,dueAt:null,repeat:{every:'day',interval:2}}],local:{p1:{plannedDate:'2026-12-03',plannedTime:'18:00'}}};
 assert.deepEqual(plans(late,NOW,{weeks:1}).map(e=>e.start.slice(0,8)),['20261207','20261209','20261211','20261213']);
});

test('a series whose day is ticked done keeps its coming days, exactly as the planner calendar shows them',()=>{
 // Biscuit's "done" (widgets.js completeLocal: checkedOff and progress done) and a plain tick (checkedOff) on today's day
 // of a daily series, and Biscuit's "done" on a day already past: the day itself is left out, every coming day the Planner shows stays in the file
 const today='2026-12-07',zone='America/New_York';
 const item={id:'v1',name:'Vocab',personal:true,dueAt:null,repeat:{every:'day',interval:1}};
 const shown=rec=>{const entries=P.entries([item],{v1:rec},{dayOf:()=>'',isDone:(i,m)=>Core.isWorkComplete(i,m||{}),today});
  return P.span(entries,today,today,56).days.filter(d=>d.all.some(e=>e.id==='v1'&&!e.done)).map(d=>d.key.replace(/-/g,''));};
 const range=rec=>{const entries=P.entries([item],{v1:rec},{dayOf:()=>'',isDone:(i,m)=>Core.isWorkComplete(i,m||{}),today});
  return P.range(entries,today,today,7).days.map(d=>d.all.some(e=>e.id==='v1'&&!e.done)?1:0).join('');};
 for(const rec of [{plannedDate:today,plannedTime:'08:00',checkedOff:true,progress:'done'},{plannedDate:today,plannedTime:'08:00',checkedOff:true},{plannedDate:'2026-12-05',plannedTime:'08:00',checkedOff:true,progress:'done'}]){
  const days=plans({zone,items:[item],local:{v1:rec}},NOW).map(e=>e.start.slice(0,8)),want=shown(rec);
  assert.equal(range(rec),'0111111',JSON.stringify(rec));
  assert.equal(days.length,55,JSON.stringify(rec));assert.deepEqual(days,want,JSON.stringify(rec));assert.ok(!days.includes('20261207'),'the day ticked done is left out');
 }
 // a weekly series ticked done on its Monday: next Wednesday and on, never the Monday itself
 const weekly={...item,repeat:{every:'week',interval:1,days:[1,3]}},rec={plannedDate:today,checkedOff:true,progress:'done'};
 const got=plans({zone,items:[weekly],local:{v1:rec}},NOW,{weeks:1}).map(e=>e.start);assert.deepEqual(got,['20261209']);
 // a one-off ticked done stays out
 assert.equal(plans({zone,items:[{id:'o1',name:'Once',personal:true,dueAt:null}],local:{o1:{plannedDate:'2026-12-09',checkedOff:true,progress:'done'}}},NOW).length,0);
});

test('a daily time keeps its wall-clock hour across the autumn change, and a skipped spring time is read as after the jump',()=>{
 const now=Date.parse('2026-10-30T12:00:00Z');
 const daily={zone:'America/New_York',items:[{id:'d1',name:'Practice',personal:true,dueAt:null,repeat:{every:'day',interval:1}}],local:{d1:{plannedDate:'2026-10-30',plannedTime:'09:00',estimate:30}}};
 const starts=plans(daily,now,{weeks:1}).map(e=>e.start);
 assert.deepEqual(starts.slice(0,4),['20261030T130000Z','20261031T130000Z','20261101T140000Z','20261102T140000Z']);
 const spring={zone:'America/New_York',items:[{id:'s1',name:'Night reading',personal:true,dueAt:null}],local:{s1:{plannedDate:'2027-03-14',plannedTime:'02:30',estimate:20}}};
 const e=plans(spring,Date.parse('2027-03-10T12:00:00Z'));assert.equal(e.length,1);assert.equal(e[0].start,'20270314T073000Z');assert.equal(e[0].end,'20270314T075000Z');
});

test('today and times are the student\'s own zone; a zone that does not exist reads as New York',()=>{
 // 15:30Z on 7 December is already 8 December in Tokyo: a plan for the 7th is past there
 const tokyo={zone:'Asia/Tokyo',items:[{id:'k1',name:'Kanji set',personal:true,dueAt:null},{id:'k2',name:'Essay plan',personal:true,dueAt:null}],local:{k1:{plannedDate:'2026-12-07'},k2:{plannedDate:'2026-12-08',plannedTime:'09:00',estimate:60}}};
 const list=plans(tokyo,Date.parse('2026-12-07T15:30:00Z'));
 assert.deepEqual(list.map(e=>[e.summary,e.start]),[['Essay plan','20261208T000000Z']]);
 const bad=plans({...tokyo,zone:'Not/AZone'},Date.parse('2026-12-07T15:30:00Z'));
 assert.deepEqual(bad.map(e=>e.summary).sort(),['Essay plan','Kanji set']);
 assert.equal(bad.find(e=>e.summary==='Essay plan').start,'20261208T140000Z');
});

test('UIDs are stable from one export to the next and never a deadline\'s; DTSTAMP is the time of the export',()=>{
 const first=plans(week,NOW),again=plans(week,NOW+3600000);
 assert.deepEqual(first.map(e=>e.uid),again.map(e=>e.uid));
 assert.ok(first.every(e=>e.stamp==='20261207T150000Z'));assert.ok(again.every(e=>e.stamp==='20261207T160000Z'));
 assert.ok(first.every(e=>/^canvas-harness-plan-[^@]+@school\.instructure\.com$/.test(e.uid)));
 // the deadlines and the plans in one file: every event read, every UID its own
 const deadlines=items.filter(i=>!Core.isWorkComplete(i,local[i.id])&&i.dueAt&&Date.parse(i.dueAt)>=NOW);
 const made=Cal.withPlans(Core.exportICS(deadlines,{now:NOW}),week,{now:NOW}),all=calendar(made.ics);
 assert.equal(made.plans,first.length);assert.equal(all.length,deadlines.length+first.length);
 assert.equal(all.filter(e=>e.uid.startsWith('reserve-')).length,deadlines.length);assert.equal(all.filter(e=>e.uid.startsWith('canvas-harness-plan-')).length,all.length-deadlines.length);
 // an id with characters a UID should not carry is written encoded, and still the same each time
 const odd={zone:'America/New_York',items:[{id:'own task/1@x;y',name:'Odd',personal:true,dueAt:null}],local:{'own task/1@x;y':{plannedDate:'2026-12-09'}}};
 const uid=plans(odd,NOW)[0].uid;assert.equal(uid,'canvas-harness-plan-own%20task%2F1%40x%3By@school.instructure.com');assert.equal(plans(odd,NOW+1)[0].uid,uid);
});

test('text is escaped and folded: backslash, semicolon, comma, line breaks, long titles, CJK and emoji read back exactly',()=>{
 const title='Notes \\ draft; part 1, 读书笔记 📚 '+'long title '.repeat(25);
 const odd={zone:'America/New_York',items:[{id:'e1',courseId:'c9',courseName:'Bio, Honors; A\\B',name:title,dueAt:'2026-12-20T04:59:00Z',url:'/courses/c9/assignments/e1',state:'unsubmitted'}],local:{e1:{plannedDate:'2026-12-09',estimate:95}}};
 const made=Cal.withPlans(empty(NOW),odd,{now:NOW}),[e]=calendar(made.ics);
 assert.equal(e.summary,'Work on: '+title.replace(/\s+/g,' ').trim().slice(0,200));
 assert.match(e.description,/^Bio, Honors; A\\B\n1 h 35 min\nDue /);
 assert.ok(made.ics.split('\r\n').some(l=>l.startsWith(' ')),'a long line is folded');
 // the helpers on their own
 assert.equal(Cal.escape('a\\b;c,d\r\ne\rf\u0007g'),'a\\\\b\\;c\\,d\\ne\\nfg');
 const folded=Cal.fold('X'.repeat(200)).split('\r\n');assert.deepEqual(folded.map(l=>l.length),[75,75,52]);assert.equal(folded.map((l,i)=>i?l.slice(1):l).join(''),'X'.repeat(200));
 const wide=Cal.fold('SUMMARY:'+'读'.repeat(40)+'📚'.repeat(10)).split('\r\n');assert.ok(wide.every(l=>Buffer.byteLength(l)<=75));
 assert.equal(wide.map((l,i)=>i?l.slice(1):l).join(''),'SUMMARY:'+'读'.repeat(40)+'📚'.repeat(10));
});

test('nothing planned leaves the export as it was; a session without a length is 30 minutes; one series is at most 60 events',()=>{
 const base=empty(NOW);
 assert.deepEqual(Cal.withPlans(base,{items:[],local:{}},{now:NOW}),{ics:base,plans:0});
 assert.deepEqual(Cal.withPlans(base,null,{now:NOW}),{ics:base,plans:0});
 assert.deepEqual(Cal.withPlans('not a calendar',week,{now:NOW}),{ics:'not a calendar',plans:0});
 const short={zone:'America/New_York',items:[{id:'s',name:'Quick look',personal:true,dueAt:null}],local:{s:{plannedDate:'2026-12-08',plannedTime:'16:00'}}};
 const [e]=plans(short,NOW);assert.equal(e.start,'20261208T210000Z');assert.equal(e.end,'20261208T213000Z');
 const daily={zone:'America/New_York',items:[{id:'d',name:'Daily',personal:true,dueAt:null,repeat:{every:'day',interval:1}}],local:{d:{plannedDate:'2026-12-07'}}};
 assert.equal(plans(daily,NOW,{weeks:26}).length,60);
 // a series planned beyond the eight weeks: only its planned day
 const later={zone:'America/New_York',items:[{id:'l',name:'Later',personal:true,dueAt:null,repeat:{every:'day',interval:1}}],local:{l:{plannedDate:'2027-06-01'}}};
 assert.deepEqual(plans(later,NOW).map(e=>e.start),['20270601']);
});

// ---- Canvas's own feed link --------------------------------------------------------------------------------------------------
const HOME='https://school.instructure.com',LINK=HOME+'/feeds/calendars/user_Zk3fakeTOKEN0000demo.ics';
test('a feed link is kept only when it is the student\'s own Canvas user feed',()=>{
 assert.equal(Cal.clean(LINK,HOME),LINK);
 assert.equal(Cal.clean('/feeds/calendars/user_Zk3fakeTOKEN0000demo.ics',HOME),LINK);
 for(const bad of ['https://evil.example.com/feeds/calendars/user_Zk3fakeTOKEN0000demo.ics','http://school.instructure.com/feeds/calendars/user_Zk3fakeTOKEN0000demo.ics',LINK+'?x=1',LINK+'#a','https://me:pw@school.instructure.com/feeds/calendars/user_Zk3fakeTOKEN0000demo.ics',HOME+'/feeds/calendars/course_Zk3fakeTOKEN.ics',HOME+'/feeds/calendars/user_ab.ics',HOME+'/feeds/calendars/../x/user_Zk3fakeTOKEN0000demo.ics','javascript:alert(1)','',null])
  assert.equal(Cal.clean(bad,HOME),'',String(bad));
 assert.equal(Cal.inPage('<a href="'+LINK+'">feed</a>',HOME),LINK);
 assert.equal(Cal.inPage('{"feed_url":"https:\\/\\/school.instructure.com\\/feeds\\/calendars\\/user_Zk3fakeTOKEN0000demo.ics"}',HOME),LINK);
 assert.equal(Cal.inPage('{"u":"https:\\u002F\\u002Fschool.instructure.com\\u002Ffeeds\\u002Fcalendars\\u002Fuser_Zk3fakeTOKEN0000demo.ics"}',HOME),LINK);
 assert.equal(Cal.inPage('x https://evil.example.com/feeds/calendars/user_AAAAAAAAAA.ics y '+LINK,HOME),LINK);
 assert.equal(Cal.inPage('<p>no feed here</p>',HOME),'');
});

test('the link comes from the profile first, else the Calendar page, and is kept in memory only once found',async()=>{
 Cal.forget();let asked=0,fetched=[];
 const client={profile:async()=>{asked++;return {calendar:{ics:LINK}};}},fetchImpl=async(...a)=>{fetched.push(a);return {ok:true,text:async()=>''};};
 assert.equal(await Cal.feedLink({origin:HOME,client,fetchImpl}),LINK);assert.equal(await Cal.feedLink({origin:HOME,client,fetchImpl}),LINK);
 assert.equal(asked,1);assert.equal(fetched.length,0);
 Cal.forget();
 const bare={profile:async()=>({name:'Sam Example'})},page=async(url,opts)=>{fetched.push([url,opts]);return {ok:true,text:async()=>'<a class="feed" href="'+LINK+'">Calendar feed</a>'};};
 assert.equal(await Cal.feedLink({origin:HOME,client:bare,fetchImpl:page}),LINK);
 assert.equal(fetched[0][0],HOME+'/calendar');assert.deepEqual([fetched[0][1].method,fetched[0][1].credentials],['GET','same-origin']);
 Cal.forget();
 const broken={profile:async()=>{throw Error('offline');}};let tries=0;
 assert.equal(await Cal.feedLink({origin:HOME,client:broken,fetchImpl:async()=>{tries++;return {ok:false};}}),'');
 assert.equal(await Cal.feedLink({origin:HOME,client:broken,fetchImpl:async()=>{tries++;return {ok:false};}}),'');
 assert.equal(tries,2,'a link not found is asked for again next time');
 Cal.forget();
});

test('the link is asked of the client\'s own feed read where it has one: the profile it hands on carries no feed address',async()=>{
 Cal.forget();let asked=0;
 const client={calendarFeed:async()=>{asked++;return LINK;},profile:async()=>assert.fail('the profile was asked')};
 assert.equal(await Cal.feedLink({origin:HOME,client,fetchImpl:async()=>assert.fail('the Calendar page was read')}),LINK);assert.equal(asked,1);
 Cal.forget();const other={calendarFeed:async()=>'https://elsewhere.example/feeds/calendars/user_abcdef123.ics',profile:async()=>assert.fail('the profile was asked')};
 assert.equal(await Cal.feedLink({origin:HOME,client:other,fetchImpl:async()=>({ok:true,text:async()=>''})}),'','an address of another site is not kept');
 Cal.forget();
});
test('Copy link copies; Google and Outlook copy and open their own add page with nothing in its address; Apple opens webcal on a Mac only',async()=>{
 const client={profile:async()=>({calendar:{ics:LINK}})};
 const run=async(kind,{clip=true,...more}={})=>{Cal.forget();const copied=[],opened=[];const clipboard={writeText:async t=>{if(!clip)throw Error('denied');copied.push(t);}};
  const done=await Cal.feedPress(kind,{origin:HOME,client,fetchImpl:async()=>({ok:false}),clipboard,open:(url,o)=>opened.push([url,o]),...more});return {done,copied,opened};};
 let r=await run('copy');assert.deepEqual(r.copied,[LINK]);assert.equal(r.opened.length,0);assert.deepEqual(r.done,{ok:true,status:'Feed link copied.'});
 for(const [kind,name] of [['google','Google Calendar'],['outlook','Outlook']]){
  r=await run(kind);assert.deepEqual(r.copied,[LINK]);assert.deepEqual(r.opened,[[Cal.PAGES[kind],{tab:true}]]);
  assert.equal(r.done.status,'Feed link copied. Paste it into '+name+'.');
  const u=new URL(r.opened[0][0]);assert.equal(u.protocol,'https:');assert.equal(u.search,'');assert.equal(u.hash,'');assert.ok(!r.opened[0][0].includes('Zk3fake'));
 }
 r=await run('apple',{apple:true});assert.deepEqual(r.copied,[LINK]);assert.deepEqual(r.opened,[['webcal://school.instructure.com/feeds/calendars/user_Zk3fakeTOKEN0000demo.ics',{tab:false}]]);
 assert.deepEqual(r.done,{ok:true,status:'Feed link copied.'});
 // Windows, ChromeOS, Android: no Apple Calendar to hand it to, so Apple copies the link and nothing more
 r=await run('apple',{apple:false});assert.deepEqual(r.copied,[LINK]);assert.equal(r.opened.length,0);assert.deepEqual(r.done,{ok:true,status:'Feed link copied.'});
 // the link came only after the browser stopped counting the press: nothing copied or opened, and the next press does it
 Cal.forget();{const copied=[],opened=[];let answer;const slow={profile:()=>new Promise(r=>{answer=()=>r({calendar:{ics:LINK}});})};
  const gone={isActive:false},pressing=Cal.feedPress('google',{origin:HOME,client:slow,fetchImpl:async()=>({ok:false}),clipboard:{writeText:async t=>{copied.push(t);}},open:u=>opened.push(u),activation:gone});
  answer();assert.deepEqual(await pressing,{ok:false,status:'Feed link found. Press again.'});assert.deepEqual([copied,opened],[[],[]]);
  const again=await Cal.feedPress('google',{origin:HOME,client:{profile:async()=>assert.fail('asked again')},clipboard:{writeText:async t=>{copied.push(t);}},open:u=>opened.push(u),activation:gone});
  assert.equal(again.ok,true,'a link in memory needs no fresh press');assert.deepEqual([copied,opened],[[LINK],[Cal.PAGES.google]]);
  // a press still counted when a slow link comes: it goes ahead
  Cal.forget();copied.length=0;opened.length=0;const live=await Cal.feedPress('copy',{origin:HOME,client:{profile:async()=>({calendar:{ics:LINK}})},clipboard:{writeText:async t=>{copied.push(t);}},open:u=>opened.push(u),activation:{isActive:true}});
  assert.deepEqual([live.ok,copied],[true,[LINK]]);}
 // no link: nothing copied, nothing opened; a clipboard that says no: nothing opened
 Cal.forget();const opened=[];const none=await Cal.feedPress('google',{origin:HOME,client:{profile:async()=>({})},fetchImpl:async()=>({ok:true,text:async()=>''}),clipboard:{writeText:async()=>opened.push('copy')},open:u=>opened.push(u)});
 assert.deepEqual(none,{ok:false,status:'Canvas gave no feed link here.'});assert.equal(opened.length,0);
 r=await run('outlook',{clip:false});assert.equal(r.done.ok,false);assert.equal(r.opened.length,0);assert.match(r.done.status,/could not be copied/);
 assert.deepEqual(await Cal.feedPress('other',{origin:HOME,client}),{ok:false,status:''});
 Cal.forget();
});

test('nothing is stored, logged or sent: the file reads only the student\'s own Canvas',()=>{
 const src=fs.readFileSync(path.join(__dirname,'../extension/calendar.js'),'utf8');
 for(const word of ['localStorage','sessionStorage','indexedDB','chrome.storage','browser.storage','sendMessage','XMLHttpRequest','sendBeacon','console.','postMessage','WebSocket'])assert.ok(!src.includes(word),word);
 assert.equal((src.match(/fetchImpl\(/g)||[]).length,1);assert.match(src,/fetchImpl\(new URL\('\/calendar',safeOrigin\(origin\)\)\.href/);
 for(const page of Object.values(Cal.PAGES))assert.ok(!/[?#]/.test(page),page);
});

test('the Calendar feed group: four presses, each a drawing and a name, nothing else',()=>{
 const html=Cal.pane({}),names=[...html.matchAll(/<span>([^<]*)<\/span><\/button>/g)].map(m=>m[1]);
 assert.deepEqual(names,['Copy link','Google','Apple','Outlook']);
 assert.equal((html.match(/<button /g)||[]).length,4);assert.equal((html.match(/<svg class="ch-cal-pic"/g)||[]).length,4);
 assert.match(html,/<h3>Calendar feed<\/h3>/);assert.doesNotMatch(html,/\stitle=|<p[\s>]|<small|placeholder/);
 assert.equal((Cal.pane({busy:true}).match(/ disabled/g)||[]).length,4);
 // a press's words stand in this group while they are the latest status; any other status is not shown here
 assert.match(Cal.pane({status:'Feed link copied.',feed:'Feed link copied.'}),/<\/div><p role="status">Feed link copied\.<\/p><\/section>$/);
 assert.doesNotMatch(Cal.pane({status:'Prepared 2 upcoming deadlines.',feed:'Feed link copied.'}),/role="status"/);
 assert.match(Cal.pane({status:'<b>&',feed:'<b>&'}),/<p role="status">&lt;b&gt;&amp;<\/p>/);
 for(const name of ['copy','google','apple','outlook']){const pic=Cal.ICON(name,'#123456');assert.match(pic,/stroke="#123456"/);assert.match(pic,/fill-opacity/);}
 // the marks inside a light wash (the page's dots and header, the envelope's flap) keep dark ink when the outline is chalk
 for(const name of ['google','outlook']){const pic=Cal.ICON(name,'#123456','#000001');assert.match(pic,/stroke="#000001"/);assert.match(pic,/stroke="#123456"/);}
 assert.equal((html.match(/stroke="#141413"/g)||[]).length,4,'the list draws those marks in #141413');
 assert.equal(Cal.ICON('nope'),'');
});

test('the link is read once when the group is first drawn on a page, and never from Node or a page that is not https',async()=>{
 Cal.forget();const g=globalThis,keep={fetch:g.fetch,document:g.document,location:g.location,ReserveAPI:g.ReserveAPI};let fetched=0,asked=0;
 try{
  g.fetch=async()=>{fetched++;return {ok:false};};
  Cal.pane({});Cal.pane({});await new Promise(r=>setTimeout(r,20));assert.equal(fetched,0,'Node: nothing fetched');
  Object.defineProperty(g,'document',{value:{createElement:()=>({})},configurable:true,writable:true});
  Object.defineProperty(g,'location',{value:{protocol:'http:',origin:'http://school.instructure.com'},configurable:true,writable:true});
  g.ReserveAPI={createClient:()=>({profile:async()=>{asked++;return {calendar:{ics:LINK}};}})};
  Cal.pane({});await new Promise(r=>setTimeout(r,20));assert.equal(asked+fetched,0,'not https: nothing read');
  g.location={protocol:'https:',origin:HOME};
  Cal.pane({});Cal.pane({});Cal.pane({busy:true});await new Promise(r=>setTimeout(r,20));
  assert.equal(asked,1,'read once');assert.equal(fetched,0);
  assert.equal(await Cal.feedLink({origin:HOME,client:{profile:async()=>assert.fail('read again')}}),LINK,'a press finds it in memory');
  // a page whose Canvas gives no link: read once, not again on every drawing
  Cal.forget();asked=0;g.ReserveAPI={createClient:()=>({profile:async()=>{asked++;return {};}})};
  for(let i=0;i<5;i++)Cal.pane({});await new Promise(r=>setTimeout(r,20));assert.equal(asked,1);assert.equal(fetched,1,'its Calendar page once');
 }finally{
  g.fetch=keep.fetch;g.ReserveAPI=keep.ReserveAPI;
  for(const k of ['document','location'])if(keep[k]===undefined)delete g[k];else Object.defineProperty(g,k,{value:keep[k],configurable:true,writable:true});
  Cal.forget();
 }
});

// ---- where it is used: the settings list's Export calendar and presses, and the studio bench ----------------------------
test('Export calendar carries the plan, a plan alone is enough to export, and a feed press reaches calendar.js',async t=>{
 const D=require('../extension/settings-dock.js');
 const zone='America/New_York',today=new Intl.DateTimeFormat('en-CA',{timeZone:zone}).format(Date.now()),soon=P.addDays(today,2);
 const store={update:async()=>{},get:()=>({settings:{timeZone:zone}})};
 const deadline={id:'17',name:'Latin',courseName:'Class',courseId:'7',dueAt:new Date(Date.now()+5*864e5).toISOString(),url:'https://school.instructure.com/courses/7/assignments/17'};
 const own={id:'own-1',name:'Flashcards',personal:true,courseId:'',dueAt:null,url:''};
 const downloads=[],c=D.createPreferences({store,calendar:()=>[deadline],plan:()=>({items:[deadline,own],local:{'17':{plannedDate:soon},'own-1':{plannedDate:soon,plannedTime:'17:00',estimate:25}},zone}),download:(value,name,type)=>downloads.push({value,name,type})});
 t.after(()=>c.destroy());
 await c.action('export-calendar');
 assert.equal(downloads[0].name,'Canvas Harness-deadlines.ics');assert.match(downloads[0].type,/text\/calendar/);
 const list=calendar(downloads[0].value);assert.deepEqual(list.map(e=>e.summary).sort(),['Flashcards','Latin','Work on: Latin']);
 assert.match(c.state.status,/^Prepared 1 upcoming deadline and 2 plans\./);
 const alone=[],c2=D.createPreferences({store,calendar:()=>[],plan:()=>({items:[own],local:{'own-1':{plannedDate:soon}},zone}),download:(v,n)=>alone.push({v,n})});t.after(()=>c2.destroy());
 await c2.action('export-calendar');assert.equal(alone.length,1);assert.equal(calendar(alone[0].v).length,1);
 assert.equal(c2.state.status,'Prepared 1 plan. Import the file into your calendar.');
 const none=[],c3=D.createPreferences({store,calendar:()=>[],download:v=>none.push(v)});t.after(()=>c3.destroy());
 await c3.action('export-calendar');assert.equal(none.length,0);assert.match(c3.state.status,/no upcoming deadlines/);
 // a press of the group's buttons goes to calendar.js and its words are the status
 const kit=globalThis.ReserveCalendar,before=kit.feedPress,asked=[];kit.feedPress=async kind=>{asked.push(kind);return {ok:true,status:'Feed link copied.'};};
 try{const c4=D.createPreferences({store});t.after(()=>c4.destroy());assert.equal(await c4.action('feed-google'),true);assert.deepEqual(asked,['google']);assert.equal(c4.state.status,'Feed link copied.');assert.equal(c4.state.busy,false);}
 finally{kit.feedPress=before;}
 // and the list's Daily page shows the group right after Export calendar
 const html=D.preferencesPane({customizeTab:'settings',s:{timeZone:zone},personal:{},preferences:{busy:false,status:''}});
 assert.ok(html.indexOf('data-art="Calendar feed"')>html.indexOf('preferences-export-calendar'));
 for(const kind of ['copy','google','apple','outlook'])assert.ok(html.includes('data-rd-action="preferences-feed-'+kind+'"'),kind);
 const where=preferences=>{const h=D.preferencesPane({customizeTab:'settings',s:{timeZone:zone},personal:{},preferences}),at=h.indexOf('role="status"');
  return [(h.match(/role="status"/g)||[]).length,at<0?'':[['daily','Daily preferences'],['feed','Calendar feed'],['backups','Backups']].sort((x,y)=>h.lastIndexOf('data-art="'+y[1],at)-h.lastIndexOf('data-art="'+x[1],at))[0][0]];};
 assert.deepEqual(where({status:'Feed link copied.',feed:'Feed link copied.'}),[1,'feed']);
 assert.deepEqual(where({status:'Prepared 2 upcoming deadlines. Import the file into your calendar.',at:'daily',feed:'Feed link copied.'}),[1,'daily']);
 assert.deepEqual(where({status:'Personal workspace exported.'}),[1,'backups']);
 assert.deepEqual(where({status:''}),[0,'']);
});

test('what a press said stands once, in the group of the button that was pressed: in the settings list and on the studio bench',async t=>{
 const {createDOM}=require('./addons-fixture.cjs'),Bench=require('../extension/studio-bench.js'),D=require('../extension/settings-dock.js'),zone='America/New_York';
 const deadline={id:'17',name:'Latin',courseName:'Class',courseId:'7',dueAt:new Date(Date.now()+5*864e5).toISOString(),url:'https://school.instructure.com/courses/7/assignments/17'};
 const store={update:async()=>{},get:()=>({settings:{timeZone:zone}}),exportBackup:async()=>({})},c=D.createPreferences({store,calendar:()=>[deadline],download(){}});t.after(()=>c.destroy());
 const home=Bench.DRAWERS.find(d=>d.id==='home'),more=Bench.DRAWERS.find(d=>d.sets.some(s=>s.name==='Backups'));
 const seen=()=>{
  const doc=createDOM('<html><body><div class="rd-appearance">'+D.preferencesPane({customizeTab:'settings',s:{timeZone:zone},personal:{},preferences:c.state})+'</div></body></html>'),node=doc.querySelector('.rd-appearance');
  const note=(drawer,name)=>Bench.build(drawer,drawer.sets.findIndex(s=>s.name===name),node,null,{dry:true}).filter(x=>x.kind==='note').map(x=>x.label);
  return {list:[...doc.querySelectorAll('p[role="status"]')].map(p=>[p.parentElement.dataset.art,p.textContent]),deadlines:note(home,'Deadlines'),backups:note(more,'Backups')};
 };
 assert.deepEqual(seen(),{list:[],deadlines:[],backups:[]});
 const made='Prepared 1 upcoming deadline. Import the file into your calendar.',saved='Personal workspace exported.';
 await c.action('export-calendar');assert.deepEqual(seen(),{list:[['Daily preferences',made]],deadlines:[made],backups:[]});
 await c.action('export-backup');assert.deepEqual(seen(),{list:[['Backups & portability',saved]],deadlines:[],backups:[saved]});
 await c.action('export-calendar');await c.change({size:0});assert.deepEqual(seen().list.map(x=>x[0]),['Backups & portability'],'a file that is no backup is answered there');assert.deepEqual(seen().deadlines,[]);
 await c.setting('timeZone','Nowhere/None');assert.deepEqual(seen().list.map(x=>x[0]),['Daily preferences'],'so is a time zone beside its own field');
});

test('the studio bench has Calendar feed beside Export calendar, its four presses each drawn',()=>{
 const Bench=require('../extension/studio-bench.js');
 const home=Bench.DRAWERS.find(d=>d.id==='home')||Bench.DRAWERS.find(d=>d.name==='Home');
 const things=home.sets.flatMap(s=>s.things),at=things.findIndex(t=>t.title==='Calendar feed');
 assert.ok(at>=0);const card=things[at];assert.equal(card.t,'acts');
 assert.deepEqual(card.items.map(i=>i[0]),['Copy link','Google','Apple','Outlook']);
 for(const [name,sel,pic] of card.items){assert.match(sel,/^\[data-rd-action="preferences-feed-(copy|google|apple|outlook)"\]$/);assert.match(pic(),/<path/,name);}
});

test('words pasted from Word leave no control character in the calendar file',()=>{
 const C=require('../extension/core.js'),text=C.exportICS([{id:'5',courseId:'101',courseName:'Chem',name:'Lab\u000breport\u0007',dueAt:'2026-11-05T04:59:59Z',description:'One\u000btwo\u000cthree\u007f\tfour'}],
  {now:Date.parse('2026-10-28T15:00:00Z'),origin:'https://school.instructure.com'}),lines=text.replace(/\r\n /g,'').split('\r\n');
 assert.doesNotMatch(text.replace(/\r\n/g,''),/[\u0000-\u0008\u000a-\u001f\u007f]/);
 assert.ok(lines.includes('SUMMARY:Lab\\nreport'));assert.ok(lines.includes('DESCRIPTION:Chem\\nOne\\ntwo\\nthree\tfour\\nSource: https://school.instructure.com/courses/101/assignments/5'));
});

test('an assignment\'s lines stay lines in the calendar file',()=>{
 const K=require('../extension/calendar.js'),words=html=>K.lines(html).replace(/<[^>]*>/g,'');
 assert.equal(words('<p>Due <b>Friday</b><br>Bring a pencil</p>\r\n<ul>\n<li>One</li><li class="x">Two</li></ul><h3>Then</h3>rest'),'Due Friday\nBring a pencil\nOne\nTwo\nThen\nrest');
 assert.equal(words('<div><div>Nested</div></div><table><tr><td>a</td></tr></table>'),'Nested\na');assert.equal(K.lines(null),'');assert.equal(K.lines('plain words'),'plain words');
 const dashboard=require('node:fs').readFileSync(require('node:path').join(__dirname,'../extension/dashboard.js'),'utf8');
 assert.match(dashboard,/text\.innerHTML=root\.ReserveCalendar\?\.lines\?\.\(item\.description\)/);
});
