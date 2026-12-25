'use strict';
// What's new: the record kept after each refresh (extension/whatsnew.js) and the sheet behind the bar's button.
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const W=require('../extension/whatsnew.js'),M=require('../extension/whatsnew-model.js');
const ORIGIN='https://school.instructure.com',T0=Date.parse('2026-12-01T15:00:00Z'),H=3600000,at=h=>new Date(T0+h*H).toISOString();
const store={owner:{origin:ORIGIN,accountId:'7'}};
const KEY=W.keyOf(store.owner);
function memory(){const values=new Map();return {values,read:async k=>structuredClone(values.get(k)),write:async(k,v)=>{values.set(k,structuredClone(v));},subscribe:()=>()=>{}};}
const snap=(h,assignments=[{id:'10',course_id:'1',name:'Lab',due_at:at(48)}],extra={})=>({origin:ORIGIN,user:{id:'7'},courses:[{id:'1',name:'Chemistry'},{id:'2',name:'History'}],assignments,fetchedAt:at(h),partial:false,errors:[],...extra});
// A client that can only read, and says what was asked.
function client({files={},folders={},subs={},anns=[],profile='7',fail=null}={}){
 const asked=[];
 return {asked,
  list:async(p,{signal}={})=>{const id=/^\/api\/v1\/courses\/(\d+)\/folders\?per_page=100$/.exec(p)?.[1];if(id){asked.push(['folders',id]);if(folders[id]?.refused)throw Object.assign(Error('x'),{code:folders[id].refused});return folders[id]||[];}
   asked.push(['list',p]);if(fail==='list')throw Object.assign(Error('x'),{code:'network'});return anns;},
  readRecentFiles:async(id,{limit})=>{asked.push(['files',id,limit]);if(fail==='files')throw Object.assign(Error('401'),{code:'401'});return files[id]||[];},
  readOwnSubmissions:async id=>{asked.push(['subs',id]);if(fail==='cancel')throw Object.assign(Error('stop'),{code:'cancelled'});return subs[id]||[];},
  profile:async()=>{asked.push(['profile']);return {id:profile};}};
}

test('after a refresh: one announcement read for every course, files and comments at most every 30 minutes, the account checked after',async()=>{
 const io=memory();let now=T0;
 const c=client({anns:[{id:'50',context_code:'course_1',title:'Lab moved',posted_at:at(-1),read_state:'unread'}],files:{1:[{id:'90',display_name:'Syllabus.pdf',course_id:'1'}]},subs:{1:[{assignment_id:'10',user_id:'7',submission_comments:[{author_id:'3'}]}]}});
 await W.record(store,snap(0),{client:c,adapter:io,now:()=>now});
 assert.deepEqual(c.asked.map(a=>a[0]).sort(),['files','files','folders','folders','list','profile','subs','subs']);
 assert.equal(c.asked[0][0],'list');assert.equal(c.asked.at(-1)[0],'profile');
 assert.ok(c.asked.filter(a=>a[0]==='files').every(a=>a[2]===10),'one page of the newest files');
 assert.match(c.asked[0][1],/^\/api\/v1\/announcements\?context_codes\[\]=course_1&context_codes\[\]=course_2&active_only=true&per_page=50$/);
 assert.ok(!c.asked.some(a=>/read_state|mark|PUT|POST/i.test(String(a[1]))),'nothing that marks anything read');
 const d=io.values.get(KEY);assert.deepEqual(d.items.map(i=>i.id),['announcement:1:50']);
 assert.deepEqual(d.baseline.files,{1:['90'],2:[]});assert.equal(d.baseline.work['1:10'].c,1,'the first count is the baseline: quiet');
 c.asked.length=0;now=T0+10*60000;
 await W.record(store,snap(.2),{client:c,adapter:io,now:()=>now});
 assert.deepEqual(c.asked.map(a=>a[0]),['list','profile'],'ten minutes later: only the announcement list');
 c.asked.length=0;now=T0+31*60000;
 await W.record(store,snap(.6),{client:c,adapter:io,now:()=>now});
 assert.deepEqual(c.asked.filter(a=>/folders|subs/.test(a[0])).map(a=>a.join(' ')).sort(),['folders 1','folders 2','subs 1','subs 2'],'thirty minutes on: folders and comments again');
});

test('a course’s file list, which Canvas counts as looked at, is read only when its folders hold another number of files, or once a day',async()=>{
 const io=memory();let now=T0,h=0;const files={1:[],2:[{id:'80',display_name:'Old.pdf',course_id:'2',created_at:at(-90)}]},folders={1:[{id:'5',files_count:0}],2:[{id:'7',files_count:1},{id:'6',files_count:0}]};
 const c=client({files,folders}),look=async hours=>{h=hours;now=T0+h*H;c.asked.length=0;await W.record(store,snap(h),{client:c,adapter:io,now:()=>now});return c.asked.filter(a=>a[0]==='files').map(a=>a[1]);},items=()=>io.values.get(KEY).items.map(i=>i.id);
 assert.deepEqual(await look(0),['1','2'],'the first look');assert.deepEqual(await look(1),[]);assert.deepEqual(c.asked.filter(a=>a[0]==='folders').map(a=>a[1]),['1','2']);
 folders[2].reverse();assert.deepEqual(await look(2),[],'the same folders in another order');
 folders[2][1].files_count=2;files[2].unshift({id:'81',display_name:'New.pdf',course_id:'2',created_at:at(2.5)});assert.deepEqual(await look(3),['2'],'one more file');assert.deepEqual(items(),['file:2:81']);assert.deepEqual(await look(4),[]);
 folders[1].push({id:'9',files_count:0});assert.deepEqual(await look(5),['1'],'one more folder');
 files[1]=[{id:'90',display_name:'Put in another’s place.pdf',course_id:'1',created_at:at(6)}];assert.deepEqual(await look(28.5),['2'],'a day after its last read');assert.deepEqual(await look(29.5),['1']);assert.ok(items().includes('file:1:90'));
 // Canvas does not tell the folders: once a day. No answer is no news: the files wait for the next time.
 folders[1]={refused:'403'};assert.deepEqual(await look(30.5),['1']);assert.deepEqual(await look(31.5),[]);folders[1]={refused:'network'};assert.deepEqual(await look(56),['2']);folders[1]={refused:'404'};assert.deepEqual(await look(57),['1']);
});

test('a course whose announcements Canvas refuses does not hide the others’: it is left out, and asked about again after a day',async()=>{
 // (Canvas refuses a whole group when the student may not read the announcements of one course in it)
 const io=memory();let now=T0,shut=true;const twelve=Array.from({length:12},(_,i)=>({id:String(i+1),name:'Course '+(i+1)})),refused=()=>Object.assign(Error('no'),{code:'403'});
 const said=[{id:'50',context_code:'course_1',title:'Lab moved',posted_at:at(-1),read_state:'unread'},{id:'51',context_code:'course_12',title:'Trip',posted_at:at(-1),read_state:'unread'},{id:'52',context_code:'course_3',title:'Welcome',posted_at:at(-1),read_state:'unread'}];
 const c=client(),news=()=>c.asked.filter(a=>a[0]==='list').map(a=>[...a[1].matchAll(/course_(\d+)/g)].map(m=>m[1]));
 c.list=async p=>{if(/\/folders/.test(p))return [];c.asked.push(['list',p]);const ids=[...p.matchAll(/course_(\d+)/g)].map(m=>'course_'+m[1]);if(shut&&ids.includes('course_3'))throw refused();return said.filter(a=>ids.includes(a.context_code));};
 const look=h=>W.record(store,snap(h,[],{courses:twelve}),{client:c,adapter:io,now:()=>now});
 await look(0);assert.deepEqual(io.values.get(KEY).items.map(i=>i.id).sort(),['announcement:12:51','announcement:1:50']);
 assert.deepEqual(news().map(g=>g.length),[10,...Array(10).fill(1),2],'its group once more, one by one');
 c.asked.length=0;now=T0+H/6;await look(1/6);assert.deepEqual(news(),[['1','2','4','5','6','7','8','9','10','11'],['12']],'known: left out');assert.equal(c.asked.filter(a=>a[0]==='files').length,0,'and files keep their 30 minutes');
 shut=false;c.asked.length=0;now=T0+25*H;await look(25);assert.equal(news().flat().length,12);assert.ok(io.values.get(KEY).items.some(i=>i.id==='announcement:3:52'),'open again: its news come');
 // refused later: what waits there stays until the student has seen it
 shut=true;c.asked.length=0;now=T0+26*H;await look(26);assert.ok(io.values.get(KEY).items.some(i=>i.id==='announcement:3:52'),'not asked about: it stays');
 // no connection is no refusal: nothing is asked one by one, and nothing is known
 const lost=memory(),d=client({fail:'list'});await W.record(store,snap(0,[],{courses:twelve}),{client:d,adapter:lost,now:()=>T0});assert.equal(d.asked.filter(a=>a[0]==='list').length,1);assert.equal(lost.values.get(KEY).baseline.announcementsRead,false);
 // every course refused: nothing is known either
 const none=memory(),e=client();e.list=async()=>{throw refused();};await W.record(store,snap(0),{client:e,adapter:none,now:()=>T0});assert.equal(none.values.get(KEY).baseline.announcementsRead,false);
});

test('work graded since the last look has its course’s comments read at once',async()=>{
 const io=memory();let now=T0;
 const c=client();
 await W.record(store,snap(0),{client:c,adapter:io,now:()=>now});
 c.asked.length=0;now=T0+5*60000;
 const gradedSnap=snap(.1,[{id:'10',course_id:'1',name:'Lab',due_at:at(48),submission:{workflow_state:'graded',graded_at:at(.05),score:9,posted_at:at(.05)}}]);
 const c2=client({subs:{1:[{assignment_id:'10',user_id:'7',graded_at:at(.05),posted_at:at(.05),submission_comments:[{author_id:'3',comment:'Nice'},{author_id:'7'}]}]}});
 await W.record(store,gradedSnap,{client:c2,adapter:io,now:()=>now});
 assert.deepEqual(c2.asked.map(a=>a[0]+(a[0]==='subs'?':'+a[1]:'')),['list','subs:1','profile'],'not yet time for files: only the graded course’s comments');
 const d=io.values.get(KEY);assert.deepEqual(d.items.map(i=>[i.kind,i.comment===true]),[['graded',true]]);
 assert.ok(!JSON.stringify(d).includes('Nice'),'comment words are never kept');
});

test('the snapshot is kept at once; a read that fails is unknown; a stopped refresh or another account keeps nothing it read',async()=>{
 const anns=[{id:'50',context_code:'course_1',title:'Lab moved',posted_at:at(-1),read_state:'unread'}];
 const io=memory();
 await W.record(store,snap(0),{client:client({fail:'list'}),adapter:io,now:()=>T0});
 assert.ok(io.values.get(KEY),'the rest of the look is kept');assert.equal(io.values.get(KEY).baseline.announcementsRead,false);
 // The first pass is written before any read answers (a page left a second later keeps the look).
 const slow=memory();let release;const hold=new Promise(r=>release=r);
 const pending=W.record(store,snap(0),{client:{...client(),list:async()=>{await hold;return anns;}},adapter:slow,now:()=>T0});
 await new Promise(r=>setTimeout(r,10));assert.equal(slow.values.get(KEY)?.observedAt,at(0),'kept before the reads');release();await pending;
 assert.deepEqual(slow.values.get(KEY).items.map(i=>i.id),['announcement:1:50'],'then the second pass adds what they found');
 const stopped=memory();
 await W.record(store,snap(0),{client:client({fail:'cancel',anns}),adapter:stopped,now:()=>T0});
 assert.equal(stopped.values.get(KEY).observedAt,at(0));assert.deepEqual(stopped.values.get(KEY).items,[],'stopped: nothing it read is kept');
 const other=memory();
 await W.record(store,snap(0),{client:client({profile:'8',anns}),adapter:other,now:()=>T0});
 assert.deepEqual(other.values.get(KEY).items,[],'another account answered: nothing it read is kept');assert.equal(other.values.get(KEY).baseline.announcementsRead,false);
 await assert.rejects(W.record(store,{...snap(0),user:{id:'8'}},{client:client(),adapter:memory()}),/another Canvas account/);
 const quiet=memory();assert.equal(await W.record(store,snap(0),{client:client(),adapter:quiet,current:()=>false}),null);assert.equal(quiet.values.size,0);
});

test('teacherCounts counts the teacher’s comments only, never drafts, never on a grade still held back',()=>{
 assert.deepEqual(W.teacherCounts([
  {assignment_id:'10',user_id:'7',submission_comments:[{author_id:'3'},{author_id:'7'},{author_id:'3',draft:true}]},
  {assignment_id:'11',user_id:'7',graded_at:at(0),posted_at:null,workflow_state:'graded',submission_comments:[{author_id:'3'}]},
  {assignment_id:'12',user_id:'8',submission_comments:[{author_id:'3'}]},
  {assignment_id:'13',user_id:'7',posted_at:null,workflow_state:'submitted',submission_comments:[{author_id:'3'}]},
  {assignment_id:'x',submission_comments:[]}],'1','7'),{'1:10':1,'1:13':1});
});

test('the feature switched off keeps nothing',async()=>{
 const saved=globalThis.ReserveFeatures;globalThis.ReserveFeatures={enabled:id=>id!=='deadline-changes'};
 try{const io=memory();assert.equal(await W.record(store,snap(0),{client:client(),adapter:io}),null);assert.equal(io.values.size,0);}
 finally{if(saved===undefined)delete globalThis.ReserveFeatures;else globalThis.ReserveFeatures=saved;}
});

test('the page code only reads: no writes to Canvas, no new permission, no tooltips',()=>{
 const src=['whatsnew.js','whatsnew-model.js'].map(f=>fs.readFileSync(path.join(__dirname,'../extension',f),'utf8')).join('\n');
 assert.ok(!/method\s*:\s*['"](?:PUT|POST|DELETE|PATCH)/i.test(src));
 assert.ok(!/\bfetch\(|XMLHttpRequest|sendBeacon/.test(src),'every Canvas read goes through api.js');
 assert.ok(!/\.title\s*=|setAttribute\('title'/.test(src),'no tooltips');
 // (no permission of its own)
 assert.ok(!/chrome\.(?:permissions|notifications|alarms|tabs\.query)\b/.test(src),'asks for no permission and uses none it lacks');
});

test('the reads pass api.js’s own allow list as GETs (announcements, folders, newest files, own submissions, the teacher list)',async()=>{
 const {createClient}=require('../extension/api.js'),SCHOOL='https://school.instructure.com',calls=[];
 const reply=body=>({ok:true,status:200,headers:{get:n=>n==='link'?'':'application/json'},text:async()=>JSON.stringify(body),json:async()=>body});
 const api=createClient({origin:SCHOOL,fetchImpl:async(url,options)=>{calls.push([new URL(url).pathname+new URL(url).search,options.method]);const p=new URL(url).pathname;
  if(p==='/api/v1/users/self/profile')return reply({id:'7'});if(p==='/api/v1/courses')return reply([{id:'1',teachers:[{id:'3'}]}]);return reply([]);}});
 const io=memory(),own={owner:{origin:SCHOOL,accountId:'7'}};
 await W.record(own,{...snap(0,[{id:'10',course_id:'1',name:'Group lab',group_category_id:'5'}]),origin:SCHOOL},{client:api,adapter:io,now:()=>T0});
 const asked=calls.map(c=>c[0]);
 assert.ok(calls.every(c=>c[1]==='GET'),'only GETs');
 for(const want of [/^\/api\/v1\/announcements\?context_codes\[\]=course_1&context_codes\[\]=course_2&active_only=true/,/^\/api\/v1\/courses\/1\/folders\?per_page=100$/,/^\/api\/v1\/courses\/1\/files\?sort=created_at&order=desc&per_page=10$/,/^\/api\/v1\/courses\/1\/students\/submissions\?include\[\]=submission_comments/,/^\/api\/v1\/courses\?enrollment_state=active&enrollment_type=student&include\[\]=teachers/,/^\/api\/v1\/users\/self\/profile$/])
  assert.ok(asked.some(a=>want.test(a)),'reached Canvas (the allow list let it through): '+want);
 assert.ok(io.values.get(W.keyOf(own.owner))?.observedAt,'the look is kept');
});

test('a refresh through the real session keeps the look at once, even when the page is left before the extra reads answer',async()=>{
 const saved=new Map(),old={chrome:globalThis.chrome,W:globalThis.ReserveWhatsNew,M:globalThis.ReserveWhatsNewModel};
 globalThis.chrome={storage:{local:{get:async k=>Object.fromEntries((Array.isArray(k)?k:[k]).filter(x=>saved.has(x)).map(x=>[x,structuredClone(saved.get(x))])),set:async o=>{for(const [k,v]of Object.entries(o))saved.set(k,structuredClone(v));},remove:async k=>{saved.delete(k);}},onChanged:{addListener(){},removeListener(){}}}};
 globalThis.ReserveWhatsNew=W;
 try{
  const {createSession}=require('../extension/session.js');let release;const hold=new Promise(r=>release=r);
  const s=snap(0);s.fetchedAt=new Date().toISOString();
  const session=createSession({client:{profile:async()=>({id:'7'}),loadSnapshot:async()=>s,list:async()=>{await hold;return [];},readRecentFiles:async()=>[],readOwnSubmissions:async()=>[]},
   createStore:()=>({owner:store.owner,load:async()=>{},readCache:async()=>null,writeCache:async()=>{},destroy(){}}),onSnapshot:()=>{}});
  await session.start();await new Promise(r=>setTimeout(r,20));
  session.destroy();release();await new Promise(r=>setTimeout(r,20));
  const rec=saved.get(KEY);assert.ok(rec?.observedAt,'kept before the reads answered');assert.deepEqual(Object.keys(rec.baseline.work),['1:10']);
  // Why it must be kept at once (the first browser run found no record): the next page, within five minutes, shows the
  // saved snapshot and does not refresh, so record() is not called again until the cache is old.
  let loads=0;const next=createSession({client:{profile:async()=>({id:'7'}),loadSnapshot:async()=>{loads++;return s;}},
   createStore:()=>({owner:store.owner,load:async()=>{},readCache:async()=>s,writeCache:async()=>{},destroy(){}}),onSnapshot:()=>{}});
  await next.start();await new Promise(r=>setTimeout(r,20));next.destroy();
  assert.equal(loads,0,'a fresh cache: no refresh, so no new look');assert.equal(saved.get(KEY).observedAt,rec.observedAt);
 }finally{if(old.chrome===undefined)delete globalThis.chrome;else globalThis.chrome=old.chrome;if(old.W===undefined)delete globalThis.ReserveWhatsNew;else globalThis.ReserveWhatsNew=old.W;}
});

// ---------------------------------------------------------------- the button and its sheet (create), on a small DOM
const {Document}=require('./whatsnew-dom.cjs');
const settle=(ms=15)=>new Promise(r=>setTimeout(r,ms));
function page({tools=true}={}){
 const doc=new Document(),container=doc.createElement('div');container.className='rd';doc.body.append(container);
 const toolbar=doc.createElement('header');toolbar.className='rd-toolbar';const bar=doc.createElement('div');bar.className='rd-tools';toolbar.append(bar);container.append(toolbar);
 const add=(tag,cls,attrs={})=>{const b=doc.createElement(tag);b.className=cls;for(const [k,v]of Object.entries(attrs))b.setAttribute(k,v);bar.append(b);return b;};
 add('button','rd-button rd-deadline-trigger',{'data-rd-action':'deadline-changes'});add('button','rd-text-button rd-tb-tool',{'data-rd-action':'room-open'});
 if(tools)add('button','rd-button rd-toolbox-trigger',{'data-rd-action':'toolbox'});
 add('label','rd-grade-switch');add('button','rd-icon-button',{'data-rd-action':'settings'});add('button','rd-icon-button rd-refresh-button',{'data-rd-action':'refresh'});
 return {doc,container,bar};
}
// A record with three waiting rows in two courses (dated an hour ago, so the 14-day window holds them).
function waiting(){
 const now=Date.now(),t=h=>new Date(now+h*H).toISOString(),s=(h,a,extra)=>({...snap(0,a),fetchedAt:t(h),...extra});
 let d=M.observe(null,M.fromSnapshot(s(-2,[{id:'10',course_id:'1',name:'Lab'},{id:'20',course_id:'2',name:'Essay'}])),now);
 d=M.observe(d,{...M.fromSnapshot(s(-1,[{id:'10',course_id:'1',name:'Lab',submission:{workflow_state:'graded',graded_at:t(-1.5),score:9}},{id:'20',course_id:'2',name:'Essay'},{id:'21',course_id:'2',name:'Map quiz',due_at:t(48)}])),announcements:M.announcementsFrom([{id:'50',context_code:'course_1',title:'Lab moved',posted_at:t(-1.2),read_state:'unread'}],['1','2'])},now);
 return d;
}
const ctxOf=(extra={})=>({courses:[{id:'1',name:'Chemistry'},{id:'2',name:'History'}],courseMap:new Map([['1',{id:'1',name:'Chemistry',shortName:'Chemistry'}],['2',{id:'2',name:'History',shortName:'History'}]]),
 items:[{courseId:'1',id:'10',score:9,points:10,grade:'9'}],s:{showGrades:false},...extra});

// The bar's button is drawn by dashboard-view.js from summary(); a press hands its button to open().
const DM=require('../extension/deadline-model.js');
function moving(){
 // Two due dates moved: one not read yet, one already seen; and one in a course the student hid.
 const now=Date.now(),at=h=>new Date(now+h*H).toISOString(),row=(id,course,read,title)=>({id:course+':'+id+':1',assignmentId:id,courseId:course,title,course:course==='1'?'Chemistry':'History',before:at(24),after:at(72),observedAt:at(-2),read});
 let data={version:1,observedAt:at(-2),baseline:[],history:[row('10','1',false,'Lab'),row('20','2',true,'Essay'),row('30','3',false,'Hidden')]};const subs=new Set();
 return {owner:store.owner,readDeadlineChanges:async()=>data,updateDeadlineChanges:async fn=>{data=fn(data);for(const f of subs)f();return data;},subscribeDeadlineChanges:f=>{subs.add(f);return()=>subs.delete(f);},read:()=>data,set:v=>{data=v;}};
}
test('the button counts what is new in the courses shown, and stays while a moved date can still be read',async()=>{
 const io=memory();io.values.set(KEY,waiting());let told=0;
 const {container}=page(),wn=W.create({container,store,adapter:io,onChange:()=>told++});assert.equal(wn.summary().loaded,false);await settle();
 assert.ok(told>0,'the page is drawn again once the record is read');
 const both=ctxOf().courses;assert.deepEqual(wn.summary(both),{loaded:true,error:'',count:3,total:3});
 assert.equal(wn.summary([{id:'2'}]).count,1,'a hidden course stays out of the count');wn.destroy();
 const moved=moving(),bare=page(),two=W.create({container:bare.container,store:moved,adapter:memory()});await settle();
 assert.deepEqual(two.summary(both),{loaded:true,error:'',count:1,total:2});two.destroy();
 const none=W.create({container:page().container,store,adapter:memory()});await settle();assert.equal(none.summary(both).total,0,'nothing at all: no button');none.destroy();
});
test('a moved due date: new with its course, then under Moved due dates once seen, never lost',async()=>{
 const moved=moving(),{container,bar}=page(),wn=W.create({container,store:moved,adapter:memory()});await settle();wn.place(ctxOf());
 wn.open(bar.querySelector('[data-rd-action="deadline-changes"]'));const dialog=container.querySelector('.wn-dialog');
 const names=sel=>dialog.querySelectorAll(sel+' .wn-title').map(n=>n.textContent);
 assert.deepEqual(names('.wn-course'),['Lab']);assert.deepEqual(names('.wn-seen'),['Essay']);
 assert.equal(dialog.querySelectorAll('.wn-seen .wn-drop').length,0,'what was seen has nothing left to press');
 assert.ok(dialog.querySelector('.wn-course .wn-from').textContent&&dialog.querySelector('.wn-course .wn-to').textContent);
 dialog.querySelector('.wn-course .wn-drop').click();await settle(40);
 assert.deepEqual(names('.wn-course'),[]);assert.deepEqual(names('.wn-seen').sort(),['Essay','Lab']);assert.equal(dialog.querySelector('.wn-empty'),null);
 assert.equal(moved.read().history.find(h=>h.title==='Hidden').read,false,'only what was shown is marked');
 dialog.close();wn.destroy();
});
test('moved dates that cannot be read say so with Try again, and nothing saved is touched',async()=>{
 const moved=moving(),bad={version:99,baseline:[],history:[]},good=moved.read();moved.set(bad);
 const io=memory();io.values.set(KEY,waiting());const {container}=page(),wn=W.create({container,store:moved,adapter:io});await settle();wn.place(ctxOf());
 assert.match(wn.summary().error,/could not be loaded/);wn.open();const dialog=container.querySelector('.wn-dialog');
 assert.match(dialog.querySelector('.wn-error').textContent,/could not be loaded/);assert.equal(dialog.querySelectorAll('.wn-row').length,3,'the rest still shows');
 assert.equal(moved.read(),bad);moved.set(good);dialog.querySelector('.wn-retry').click();await settle(40);
 assert.equal(dialog.querySelector('.wn-error'),null);assert.equal(dialog.querySelectorAll('.wn-seen .wn-row').length,1);wn.destroy();
});

test('the sheet: by course, grades hidden until Score, Dismiss and opening a row stay gone, Clear all',async()=>{
 const io=memory();io.values.set(KEY,waiting());
 const {doc,container,bar}=page(),wn=W.create({container,store,adapter:io});await settle();wn.place(ctxOf());
 wn.open(bar.querySelector('[data-rd-action="deadline-changes"]'));
 const dialog=container.querySelector('.wn-dialog');assert.ok(dialog.open);
 const kinds=()=>dialog.querySelectorAll('.wn-row').map(r=>r.dataset.kind).sort();
 assert.deepEqual(kinds(),['announcement','graded','work']);
 assert.deepEqual(dialog.querySelectorAll('.wn-course-name').map(n=>n.textContent).sort(),['Chemistry','History']);
 assert.equal(dialog.querySelector('.wn-tag').textContent,'3 new');
 assert.equal(dialog.querySelectorAll('.wn-score').length,0,'no grade at rest');
 assert.equal(doc.activeElement,dialog.querySelector('[data-wn-close]'),'focus starts on Close');
 const peek=dialog.querySelector('.wn-row[data-kind="graded"] .wn-peek');assert.equal(peek.getAttribute('aria-pressed'),'false');
 peek.click();assert.equal(dialog.querySelector('.wn-score').textContent,'9 / 10','Score shows it when asked');
 assert.equal(dialog.querySelector('.wn-peek').getAttribute('aria-pressed'),'true');
 dialog.querySelector('.wn-peek').click();assert.equal(dialog.querySelectorAll('.wn-score').length,0,'and hides it again');
 for(const a of dialog.querySelectorAll('.wn-title'))assert.ok(a.href.startsWith('https://school.instructure.com/courses/')&&a.rel.includes('noopener'));
 dialog.querySelector('.wn-row[data-kind="work"] .wn-drop').click();await settle(40);
 assert.deepEqual(kinds(),['announcement','graded']);assert.equal(wn.summary().count,2);
 dialog.querySelector('.wn-row[data-kind="announcement"] .wn-title').click();await settle(40);
 assert.deepEqual(kinds(),['graded'],'opened = seen');
 assert.deepEqual(io.values.get(KEY).items.map(i=>i.kind),['graded'],'kept on this device');
 dialog.querySelector('[data-wn-clear]').click();await settle(40);
 assert.equal(dialog.querySelectorAll('.wn-row').length,0);assert.match(dialog.querySelector('.wn-empty').textContent,/All caught up/);
 assert.equal(wn.summary().total,0);
 dialog.close();assert.equal(dialog.open,false);assert.equal(doc.activeElement.getAttribute('data-rd-action'),'deadline-changes','back to its button');
 // Show grades on: the score shows as Grades shows it, with no Score button.
 io.values.set(KEY,waiting());const two=page(),wn2=W.create({container:two.container,store,adapter:io});await settle();wn2.place(ctxOf({s:{showGrades:true}}));wn2.open();
 const d2=two.container.querySelector('.wn-dialog');assert.equal(d2.querySelector('.wn-score').textContent,'9 / 10');assert.equal(d2.querySelector('.wn-peek'),null);
 wn.destroy();wn2.destroy();
});

// ---------------------------------------------------------------- Undo in the sheet
// one device's storage under several tabs: each hears what the others write
function device(){const values=new Map(),subs=new Set();return {values,read:async k=>structuredClone(values.get(k)),write:async(k,v)=>{values.set(k,structuredClone(v));for(const [key,fn]of subs)if(key===k)fn(v);},subscribe:(k,fn)=>{const s=[k,fn];subs.add(s);return()=>subs.delete(s);}};}
async function sheetOn(io,own=store){
 const p=page(),wn=W.create({container:p.container,store:own,adapter:io});await settle();wn.place(ctxOf());wn.open(p.bar.querySelector('[data-rd-action="deadline-changes"]'));const dialog=p.container.querySelector('.wn-dialog');
 return {...p,wn,dialog,ids:()=>dialog.querySelectorAll('.wn-course .wn-row').map(r=>r.dataset.wnId),undo:()=>dialog.querySelector('.wn-undo'),row:kind=>dialog.querySelector(`.wn-row[data-kind="${kind}"]`),
  head:()=>dialog.querySelector('.wn-head-tools').children.map(b=>b.textContent+(b.disabled?' (off)':'')),focus:()=>p.doc.activeElement,press:async b=>{b.focus();b.click();await settle(40);}};
}
test('Undo: after Dismiss, Clear all or opening a row, one press brings it back, in the old order and with the count',async()=>{
 const io=device();io.values.set(KEY,waiting());const a=await sheetOn(io),order=a.ids(),before=io.values.get(KEY);assert.equal(order.length,3);
 assert.deepEqual(a.head(),['Clear all','Close'],'nothing to undo at rest');
 for(const kind of ['graded','announcement','work']){
  const id=a.row(kind).dataset.wnId;
  await a.press(a.row(kind).querySelector('.wn-drop'));assert.deepEqual(a.head(),['Undo','Clear all','Close']);assert.equal(a.wn.summary().count,2);assert.ok(a.dialog.contains(a.focus()));
  await a.press(a.undo());assert.deepEqual(a.ids(),order);assert.equal(a.wn.summary().count,3);assert.equal(a.dialog.querySelector('.wn-tag').textContent,'3 new');assert.deepEqual(a.head(),['Clear all','Close']);
  assert.equal(a.focus(),a.dialog.querySelector(`[data-wn-id="${id}"] .wn-drop`),'the focus is where it was');
  await a.press(a.row(kind).querySelector('.wn-title'));assert.equal(a.ids().length,2);assert.ok(a.dialog.contains(a.focus()));
  await a.press(a.undo());assert.deepEqual(a.ids(),order,'opened');assert.equal(a.focus(),a.dialog.querySelector(`[data-wn-id="${id}"] .wn-title`));
 }
 await a.press(a.dialog.querySelector('.wn-clear'));assert.equal(a.wn.summary().total,0);assert.match(a.dialog.querySelector('.wn-empty').textContent,/All caught up/);
 assert.deepEqual(a.head(),['Undo','Clear all (off)','Close'],'the empty sheet offers it, and nothing in the head has moved');assert.equal(a.focus(),a.dialog.querySelector('.wn-close'));
 await a.press(a.undo());assert.deepEqual(a.ids(),order);assert.deepEqual(io.values.get(KEY),before);assert.equal(a.focus(),a.dialog.querySelector('.wn-clear'));
 assert.equal(a.undo(),null);a.wn.destroy();
});
test('Undo is for the last change only, until Close',async()=>{
 const io=device();io.values.set(KEY,waiting());const a=await sheetOn(io),order=a.ids();
 for(const id of order)await a.press(a.dialog.querySelector(`[data-wn-id="${id}"] .wn-drop`));
 assert.deepEqual(a.ids(),[]);assert.deepEqual(a.head(),['Undo','Clear all (off)','Close']);await a.press(a.undo());assert.deepEqual(a.ids(),[order[2]]);assert.equal(a.undo(),null);
 await a.press(a.dialog.querySelector('.wn-drop'));a.dialog.close();a.wn.open();assert.equal(a.undo(),null,'closed: gone');assert.deepEqual(a.head(),['Close']);
 // the control is its drawing and its name
 a.wn.destroy();io.values.set(KEY,waiting());const d=await sheetOn(io);await d.press(d.dialog.querySelector('.wn-drop'));
 const u=d.undo();assert.equal(u.textContent,'Undo');assert.equal(u.className,'wn-tool wn-undo');assert.equal(u.children.length,2);assert.equal(u.getAttribute('title'),null);assert.equal(u.getAttribute('aria-label'),null);d.wn.destroy();
});
test('a sheet that scrolled keeps the room of its scrollbar while Undo is offered, so nothing in it moves sideways',async()=>{
 const io=device();io.values.set(KEY,waiting());const a=await sheetOn(io);assert.ok(!a.dialog.style.scrollbarGutter);await a.press(a.dialog.querySelector('.wn-drop'));assert.ok(!a.dialog.style.scrollbarGutter,'it did not scroll');
 Object.assign(a.dialog,{scrollHeight:900,clientHeight:700});await a.press(a.dialog.querySelector('.wn-drop'));a.dialog.scrollHeight=300;assert.equal(a.dialog.style.scrollbarGutter,'stable');await a.press(a.undo());assert.equal(a.dialog.style.scrollbarGutter,'stable');
 a.dialog.close();assert.equal(a.dialog.style.scrollbarGutter,'');a.wn.destroy();
});
test('the head of the sheet stays where it is when rows leave or come back; in the middle again when the window changes or the rows need the room',async()=>{
 const io=device();io.values.set(KEY,waiting());const p=page(),win={innerHeight:900,fns:[],addEventListener(type,fn){if(type==='resize')this.fns.push(fn);}};p.doc.defaultView=win;
 // a sheet as the browser lays it out: 100 px and 60 px a row, in the middle unless its margin says where
 let extra=0;const make=p.doc.createElement.bind(p.doc);p.doc.createElement=tag=>{const el=make(tag);if(tag==='dialog')Object.defineProperties(el,{offsetHeight:{get(){return Math.min(.8*win.innerHeight,100+extra+60*this.querySelectorAll('.wn-row').length);}},offsetTop:{get(){return this.style.marginTop?parseFloat(this.style.marginTop):(win.innerHeight-this.offsetHeight)/2;}}});return el;};
 const wn=W.create({container:p.container,store,adapter:io});await settle();wn.place(ctxOf());wn.open(p.bar.querySelector('[data-rd-action="deadline-changes"]'));const d=p.container.querySelector('.wn-dialog'),press=async sel=>{const b=d.querySelector(sel);b.focus();b.click();await settle(40);};
 assert.equal(d.offsetTop,310,'opened in the middle');await press('.wn-drop');assert.equal(d.offsetHeight,220);assert.equal(d.offsetTop,310);await press('.wn-clear');assert.equal(d.offsetTop,310);await press('.wn-undo');assert.equal(d.offsetTop,310);
 win.innerHeight=500;for(const fn of win.fns)fn();assert.equal(d.offsetTop,140,'another window: the middle of that one');await press('.wn-clear');assert.equal(d.offsetTop,140);
 extra=400;await press('.wn-undo');assert.equal(d.offsetTop,50,'too long to stand there: the middle again');assert.ok(d.offsetTop+d.offsetHeight<=500);
 extra=0;d.close();wn.open();assert.equal(d.offsetTop,(500-d.offsetHeight)/2,'opened again: the middle');wn.destroy();
});
test('Undo of a moved due date: new again with its course, no longer under Moved due dates; with other rows in one press',async()=>{
 const io=device(),moved=moving();io.values.set(KEY,waiting());const a=await sheetOn(io,moved),order=a.ids(),was=moved.read();assert.equal(order.length,4);
 await a.press(a.row('moved').querySelector('.wn-drop'));assert.equal(a.dialog.querySelectorAll('.wn-seen .wn-row').length,2);
 await a.press(a.undo());assert.deepEqual(a.ids(),order);assert.equal(a.dialog.querySelectorAll('.wn-seen .wn-row').length,1);
 await a.press(a.dialog.querySelector('.wn-clear'));assert.deepEqual(a.ids(),[]);await a.press(a.undo());assert.deepEqual(a.ids(),order);
 assert.deepEqual(moved.read(),was,'what had been read before stays read, the hidden course untouched');a.wn.destroy();
});
test('Undo with a second tab open: it brings back its own rows only and leaves what the other tab, or a newer look, has done',async()=>{
 const io=device();io.values.set(KEY,waiting());const a=await sheetOn(io),b=await sheetOn(io),order=a.ids();
 await a.press(a.row('work').querySelector('.wn-drop'));assert.equal(b.ids().length,2);assert.equal(b.undo(),null,'not pressed there');
 await b.press(b.row('graded').querySelector('.wn-drop'));
 const extra={id:'file:2:90',kind:'file',courseId:'2',ref:'90',title:'Notes.pdf',course:'History',at:new Date().toISOString()};await io.write(KEY,M.clean({...io.values.get(KEY),items:[extra,...io.values.get(KEY).items]}));await settle(40);
 await a.press(a.undo());const now=['file:2:90',...order.filter(id=>!id.startsWith('graded'))];assert.deepEqual(a.ids().sort(),now.slice().sort());assert.deepEqual(b.ids(),a.ids());
 await b.press(b.undo());assert.deepEqual(a.ids().sort(),['file:2:90',...order].sort());assert.deepEqual(b.ids(),a.ids());
 // both put the same row away; one takes it back: nothing is left to undo in the other
 await a.press(a.row('work').querySelector('.wn-drop'));const again=io.values.get(KEY);await io.write(KEY,M.restore(again,waiting().items.filter(i=>i.kind==='work')));await settle(40);assert.equal(a.undo(),null,'already back');
 a.wn.destroy();b.wn.destroy();
});
test('Undo that cannot be saved stays where it is and changes nothing',async()=>{
 const io=device();io.values.set(KEY,waiting());const a=await sheetOn(io);await a.press(a.row('work').querySelector('.wn-drop'));const write=io.write;io.write=async()=>{throw Error('full');};
 await a.press(a.undo());assert.equal(a.ids().length,2);assert.equal(a.undo().disabled,false);assert.ok(a.dialog.contains(a.focus()));io.write=write;await a.press(a.undo());assert.equal(a.ids().length,3);
 // a row whose putting away could not be saved: nothing to undo
 io.write=async()=>{throw Error('full');};await a.press(a.row('work').querySelector('.wn-drop'));assert.equal(a.ids().length,3);assert.equal(a.undo(),null);a.wn.destroy();
});

// Screen sharing (demo-mode.js, another add-on): its stand-in here, or the real one where the tree has it.
const DEMO=process.env.WN_DEMO_MODE||path.join(__dirname,'../extension/demo-mode.js');
async function sharingSheet(demo,{showGrades=false}={}){
 const saved=globalThis.ReserveDemoMode;globalThis.ReserveDemoMode=demo;
 const io=memory();io.values.set(KEY,waiting());
 const {container,bar}=page(),wn=W.create({container,store,adapter:io});await settle();wn.place(ctxOf({s:{showGrades}}));
 wn.open(bar.querySelector('[data-rd-action="deadline-changes"]'));const dialog=container.querySelector('.wn-dialog');
 return {dialog,wn,scores:()=>dialog.querySelectorAll('.wn-score').map(n=>n.textContent),peek:()=>dialog.querySelector('.wn-peek'),
  done(){wn.destroy();if(saved===undefined)delete globalThis.ReserveDemoMode;else globalThis.ReserveDemoMode=saved;}};
}
test('screen sharing: a score shows made up (Score pressed or Show grades on), one that cannot be made up not at all, the real one again when it ends',async()=>{
 let on=true;const asked=[];
 const demo={state:()=>({on,seed:5}),fakeGrade:(text,whole,seed)=>{asked.push([text,whole,seed]);return text==='9 / 10'?'7 / 10':text;}};
 const a=await sharingSheet(demo);
 try{
  assert.deepEqual(a.scores(),[],'nothing at rest, as always');
  a.peek().click();assert.deepEqual(a.scores(),['7 / 10'],'pressed: made up, never the real one');
  assert.deepEqual(asked.at(-1),['9 / 10','9 / 10',5],'made up by the sharing add-on, with its seed');
  on=false;a.wn.place(ctxOf());assert.deepEqual(a.scores(),['9 / 10'],'sharing ended: the real score, still because it was asked for');
  on=true;a.wn.place(ctxOf());assert.deepEqual(a.scores(),['7 / 10'],'sharing again: made up again');
 }finally{a.done();}
 const b=await sharingSheet(demo,{showGrades:true});
 try{assert.deepEqual(b.scores(),['7 / 10'],'Show grades on: made up too');}finally{b.done();}
 // A score the sharing add-on leaves as it is (it cannot make it up): no score and no Score button while sharing.
 const c=await sharingSheet({state:()=>({on:true,seed:5}),fakeGrade:text=>text});
 try{assert.equal(c.peek(),null);assert.deepEqual(c.scores(),[]);}finally{c.done();}
 const d=await sharingSheet({state:()=>({on:true,seed:5}),fakeGrade:()=>{throw Error('x');}},{showGrades:true});
 try{assert.deepEqual(d.scores(),[],'a failure shows nothing');}finally{d.done();}
 // Sharing off, or the add-on not there: as before.
 const e=await sharingSheet({state:()=>({on:false,seed:5}),fakeGrade:()=>'7 / 10'},{showGrades:true});
 try{assert.deepEqual(e.scores(),['9 / 10']);}finally{e.done();}
});
test('screen sharing with the real demo-mode.js: the score made up its way (where the tree has it)',{skip:!fs.existsSync(DEMO)&&'demo-mode.js is not in this tree'},async()=>{
 const D=require(DEMO);await D.set({on:true});
 const {seed}=D.state(),a=await sharingSheet(D);
 try{
  a.peek().click();const [got]=a.scores();
  assert.equal(got,D.fakeGrade('9 / 10','9 / 10',seed));assert.notEqual(got,'9 / 10');assert.match(got,/^\d+ \/ 10$/);
 }finally{a.done();await D.set({on:false});}
});
