'use strict';
// Multitask (the desk): the Picker (desk-picker.js) and the PDF pane (mt-pdf-pane.js). The interfaces of
// spec §7.1, the cases of spec §8 item 5, and the PDF pane's resolve (at most one GET of file metadata).
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const load=file=>{const env=vm.createContext({});vm.runInContext(fs.readFileSync(path.join(__dirname,'../extension',file),'utf8'),env);return env;};
const P=require('../extension/desk-picker.js');
const D=require('../extension/mt-pdf-pane.js');
const pure=require('../extension/multitask.js');
const NOW=Date.parse('2026-12-06T17:00:00Z'),DAY=864e5;
const entry=(id,days,extra={})=>({kind:'Assignments',assignmentId:String(id),courseId:'101',label:'Work '+id,dueAt:days==null?null:new Date(NOW+days*DAY).toISOString(),done:false,url:'https://school.instructure.com/courses/101/assignments/'+id,...extra});
const group=(groups,name)=>groups.find(g=>g.group===name);

test('the page gets ReserveDeskPicker with render and the pure rows',()=>{
 const p=load('desk-picker.js').ReserveDeskPicker;
 assert.equal(typeof p.render,'function');assert.equal(typeof p.rows,'function');
 assert.ok(Array.isArray(p.rows({},Date.now(),{course:null,recentPdfs:[],seen:[],refused:false})));
});

test('the page gets ReserveDeskPdf with resolve and open',()=>{
 const d=load('mt-pdf-pane.js').ReserveDeskPdf;
 assert.equal(typeof d.resolve,'function');assert.equal(typeof d.open,'function');
});

test('rows() leaves out empty groups',()=>{
 const none=P.rows([],NOW,{course:null,recentPdfs:[],seen:[],refused:false,tools:false});
 assert.deepEqual(none.map(g=>g.group),['Pages'],'only the fixed pages are left');
 for(const g of none)assert.ok(g.items.length>0);
 const all=P.rows([entry(1,2)],NOW,{course:'101',recentPdfs:[{file:'10119',name:'Slides 1.pdf',path:'/courses/101/files/10119',t:5}],seen:['/courses/101/pages/notes-unit-1'],refused:false});
 assert.deepEqual(all.map(g=>g.group),['Up next','This course','PDFs','This tab','Pages']);
 for(const g of all){assert.ok(g.items.length>0,g.group);for(const item of g.items)for(const k of ['title','kind','path','art'])assert.ok(k in item,g.group+' '+k);}
 assert.deepEqual(P.rows([],NOW,{query:'zzzz'}),[],'a search that matches nothing leaves no group');
});

test('Up next is at most 3, not done, within -7..+21 days, soonest first',()=>{
 const pool=[entry(1,-8),entry(2,-6),entry(3,22),entry(4,20),entry(5,1,{done:true}),entry(6,3),entry(7,0.5),entry(8,null),{kind:'Pages',label:'not work'}];
 for(const finderRows of [undefined,pure.finderRows]){
  const up=group(P.rows(pool,NOW,{finderRows,tools:false}),'Up next');
  assert.deepEqual(up.items.map(i=>i.title),['Work 2','Work 7','Work 6'],finderRows?'with multitask.js finderRows':'with its own rule');
  for(const item of up.items){assert.equal(item.kind,'assignment');assert.equal(item.what,'assignment');assert.equal(item.art,'kind-assignments');assert.match(item.path,/^\/courses\/101\/assignments\/\d+$/);}
 }
 const edge=group(P.rows([entry(9,-7),entry(10,21)],NOW,{}),'Up next');
 assert.deepEqual(edge.items.map(i=>i.title),['Work 9','Work 10'],'the ends of the window count');
 const quiz=group(P.rows([entry(11,1,{url:'/courses/101/quizzes/55'})],NOW,{}),'Up next').items[0];
 assert.equal(quiz.kind,'quiz');assert.equal(quiz.art,'kind-quizzes');
 const fromItems=group(P.rows({items:[{id:12,courseId:101,name:'From the store',dueAt:new Date(NOW+DAY).toISOString(),url:'/courses/101/assignments/12'}]},NOW,{}),'Up next');
 assert.equal(fromItems.items[0].title,'From the store','the account data works as the pool');
});

test('refused gives open-tab rows for pages that need a frame, and keeps the ones that need none',()=>{
 const groups=P.rows([entry(1,2)],NOW,{course:'101',recentPdfs:[{file:'10119',name:'Slides 1.pdf',path:'/courses/101/files/10119',t:5}],seen:['/courses/101/pages/notes-unit-1','/courses/101/assignments/1'],refused:true,courses:[]});
 for(const item of group(groups,'This course').items){assert.equal(item.art,'open-tab');assert.equal(item.tab,true);}
 const pages=group(groups,'Pages').items;
 for(const item of pages.filter(i=>i.kind!=='tools')){assert.equal(item.art,'open-tab',item.title);assert.equal(item.tab,true);}
 assert.equal(pages.find(i=>i.kind==='tools').art,'kind-tools','Tools needs no frame');
 assert.equal(group(groups,'Up next').items[0].art,'kind-assignments','an assignment opens as reading');
 assert.equal(group(groups,'PDFs').items[0].art,'kind-pdf','a PDF opens in the reader');
 const tab=group(groups,'This tab').items;
 assert.equal(tab.find(i=>i.kind==='page').art,'open-tab');assert.equal(tab.find(i=>i.kind==='assignment').art,'kind-assignments');
 const open=P.rows([],NOW,{course:'101',refused:false});
 for(const item of group(open,'This course').items){assert.notEqual(item.art,'open-tab');assert.ok(!item.tab);}
});

test('This course is the seven lists of the course; Pages are Home, Calendar, Inbox, Grades and Tools',()=>{
 const g=P.rows([],NOW,{course:{id:'101',name:'Chemistry'}});
 assert.deepEqual(group(g,'This course').items.map(i=>[i.title,i.path]),[['Modules','/courses/101/modules'],['Assignments','/courses/101/assignments'],['Files','/courses/101/files'],['Pages','/courses/101/pages'],['Discussions','/courses/101/discussion_topics'],['Grades','/courses/101/grades'],['Syllabus','/courses/101/assignments/syllabus']]);
 assert.deepEqual(group(g,'Pages').items.map(i=>[i.title,i.path,i.kind]),[['Home','/','home'],['Calendar','/calendar','page'],['Inbox','/conversations','page'],['Grades','/grades','page'],['Tools','','tools']]);
 assert.ok(!group(P.rows([],NOW,{tools:false}),'Pages').items.some(i=>i.kind==='tools'),'no Tools row when Tools is not offered');
 assert.equal(group(P.rows([],NOW,{course:'abc'}),'This course'),undefined,'no course, no group');
});

test('PDFs: the 3 most recent, each file once; This tab: newest first, each path once, at most 6',()=>{
 const pdfs=[{file:'1',name:'a.pdf',t:1},{file:'2',name:'b.pdf',t:4},{file:'3',name:'c.pdf',t:3},{file:'2',name:'b again',t:2},{file:'4',name:'d.pdf',t:2},{file:'x',name:'bad'},null];
 const got=group(P.rows([],NOW,{recentPdfs:pdfs}),'PDFs').items;
 assert.deepEqual(got.map(i=>i.file),['2','3','4']);for(const i of got){assert.equal(i.kind,'pdf');assert.equal(i.what,'pdf');}
 assert.deepEqual(got.map(i=>i.path),['/files/2','/files/3','/files/4'],'a PDF noted with no page opens at its file page');
 const seen=['/courses/101/modules','/courses/101/pages/notes-unit-1',{url:'/courses/101/modules'},{url:'/courses/101/assignments/10103',title:'Lab 3'},{kind:'tools',url:'/x'},'https://school.instructure.com/calendar','javascript:alert(1)','/a','/b','/c','/d'];
 const tab=group(P.rows([],NOW,{seen}),'This tab').items;
 assert.deepEqual(tab.map(i=>i.path),['/courses/101/modules','/courses/101/pages/notes-unit-1','/courses/101/assignments/10103','/calendar','/a','/b']);
 assert.deepEqual(tab.slice(0,4).map(i=>i.title),['Modules','Notes unit 1','Lab 3','Calendar']);
 assert.equal(tab[2].kind,'assignment');
});

test('poisoned Picker paths (saved seen items, recent PDFs): another site, "//x", "/\\x", a script address or an odd form are dropped',()=>{
 const O='https://canvas.example.test',had=Object.hasOwn(globalThis,'location'),before={location:globalThis.location,model:globalThis.ReserveDeskModel};
 require('../extension/pane-path.js');require('../extension/multitask-bus.js');
 globalThis.location={origin:O};globalThis.ReserveDeskModel=require('../extension/desk-model.js');
 try{
  for(const bad of ['https://x','//x','/\\x','javascript:alert(1)','https://x/courses/101/pages/a','/courses/101//pages/a','/courses/101/pages%2Fa','/courses/101/pages/a b','data:text/html,x','/\\x/courses'])
   assert.equal(P._pathOf(bad),'',bad);
  for(const [value,want] of [['/courses/101/pages/a','/courses/101/pages/a'],[O+'/courses/101/modules','/courses/101/modules'],['/courses/101/files/5?wrap=1','/courses/101/files/5?wrap=1']])
   assert.equal(P._pathOf(value),want,value);
  const seen=['//x',{url:'/\\x',title:'Bad'},{url:'https://x/a'},'javascript:alert(1)','/courses/101//pages/a','/courses/101/pages/notes-unit-1'];
  assert.deepEqual(group(P.rows([],NOW,{seen}),'This tab').items.map(i=>i.path),['/courses/101/pages/notes-unit-1']);
  const pdfs=[{file:'2',name:'b.pdf',path:'//x',t:3},{file:'3',name:'c.pdf',path:'https://x/files/3',t:2}];
  assert.deepEqual(group(P.rows([],NOW,{recentPdfs:pdfs}),'PDFs').items.map(i=>i.path),['/files/2','/files/3'],'a bad PDF page falls back to its own file page');
 }finally{
  if(had)globalThis.location=before.location;else delete globalThis.location;
  if(before.model===undefined)delete globalThis.ReserveDeskModel;else globalThis.ReserveDeskModel=before.model;
 }
});

test('search filters every group by title, case-insensitive',()=>{
 const g=P.rows([entry(1,1,{label:'Gas laws problem set'}),entry(2,2,{label:'Essay'})],NOW,{course:'101',query:'GAS',seen:['/courses/101/pages/gas-notes'],recentPdfs:[{file:'5',name:'Gas tables.pdf',t:1}]});
 assert.deepEqual(g.map(x=>x.group),['Up next','PDFs','This tab']);
 for(const x of g)for(const i of x.items)assert.match(i.title,/gas/i);
});

// a second Canvas Harness in this pane (Multitask is "another browser tab" of Canvas Harness), the first group
const HOME_TABS=require('../extension/desk-model.js').HOME_TABS.map(t=>[...t]);
const SHORT=JSON.parse(fs.readFileSync(path.join(__dirname,'../extension/manifest.json'),'utf8')).short_name;
test('first, under the product\'s name, one row per Home tab in the bar\'s order: its drawing and name, a second Canvas Harness on that tab',()=>{
 const work={kind:'Assignments',assignmentId:'1',courseId:'101',label:'Work 1',dueAt:new Date(NOW+2*DAY).toISOString(),done:false,url:'/courses/101/assignments/1'};
 const g=P.rows([work],NOW,{course:'101',harness:HOME_TABS,tools:false});
 assert.deepEqual(g.map(x=>x.group),[SHORT,'Up next','This course','Pages'],'above Up next, headed as the manifest names this build');
 assert.equal(P._product(),SHORT);
 const rows=g[0].items;
 assert.deepEqual(rows.map(i=>i.title),['Home','Assignments','Planner','Course hub','Materials','Messages','Grades','Review']);
 for(const [i,[id]] of HOME_TABS.entries())assert.deepEqual(rows[i],{title:HOME_TABS[i][1],kind:'home',path:'/?reserve=open&workspace='+id,art:'tab-'+id,what:'harness'},id);
 // Pages' Home row stays as it was
 assert.deepEqual(group(g,'Pages').items[0],{title:'Home',kind:'home',path:'/',art:'kind-home',what:'link'});
 // only the tabs given; none given or none on: no group
 assert.deepEqual(P.rows([],NOW,{harness:[['work','Home'],['grades','Grades']],tools:false})[0].items.map(i=>i.path),['/?reserve=open&workspace=work','/?reserve=open&workspace=grades']);
 assert.deepEqual(P.rows([],NOW,{harness:[],tools:false}).map(x=>x.group),['Pages']);
 assert.deepEqual(P.rows([],NOW,{harness:[['../x','Bad'],['plan',''],null],tools:false}).map(x=>x.group),['Pages'],'an odd tab is no row');
 // search finds them; refused, each opens Canvas Harness on that tab in a browser tab
 assert.deepEqual(P.rows([],NOW,{harness:HOME_TABS,query:'plan',tools:false}).map(x=>[x.group,x.items.map(i=>i.title)]),[[SHORT,['Planner']]]);
 for(const item of P.rows([],NOW,{harness:HOME_TABS,refused:true})[0].items){assert.equal(item.tab,true);assert.equal(item.art,'open-tab');assert.match(item.path,/^\/\?reserve=open&workspace=[a-z]+$/);}
 // the heading follows the build's own name
 const env=vm.createContext({chrome:{runtime:{getManifest:()=>({short_name:'Other build'})}}});
 vm.runInContext(fs.readFileSync(path.join(__dirname,'../extension/desk-picker.js'),'utf8'),env);
 assert.equal(env.ReserveDeskPicker.rows([],NOW,{harness:HOME_TABS})[0].group,'Other build');
});

test('the rows offered are the tabs Home\'s own bar shows on this page, with the bar\'s names; none when Home is off',()=>{
 const env=vm.createContext({});
 for(const file of ['desk-model.js','desk-picker.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,'../extension',file),'utf8'),env);
 const tabs=()=>JSON.parse(JSON.stringify(env.ReserveDeskPicker._harnessTabs()));
 assert.deepEqual(tabs(),[],'no Home on this page');
 env.ReserveDashboardView={workspaceEnabled:id=>id!=='review'&&id!=='plan'};
 assert.deepEqual(tabs(),[['work','Home'],['assignments','Assignments'],['hub','Course hub'],['materials','Materials'],['inbox','Messages'],['grades','Grades']]);
 env.ReserveFeatures={enabled:id=>id!=='dashboard'};
 assert.deepEqual(tabs(),[],'Home turned off');
 // the Picker asks for them each time it draws
 assert.match(fs.readFileSync(path.join(__dirname,'../extension/desk-picker.js'),'utf8'),/tools:toolsOffered\(\),harness:harnessTabs\(\)/);
});

test('Courses come only from the favourites, and only with no store data at all',()=>{
 const courses=[{id:'101',name:'Chemistry'},{id:'x',name:'bad'}];
 assert.deepEqual(group(P.rows([],NOW,{courses}),'Courses').items.map(i=>[i.title,i.path,i.kind]),[['Chemistry','/courses/101','course']]);
 assert.equal(group(P.rows([entry(1,1)],NOW,{courses}),'Courses'),undefined);
});

test('the recent PDFs list: newest first, at most 10, written by the PDF pane',()=>{
 const store=new Map(),storage={getItem:k=>store.has(k)?store.get(k):null,setItem:(k,v)=>store.set(k,String(v))};
 for(let i=0;i<12;i++)P.notePdf({file:String(100+i),name:'f'+i+'.pdf',path:'/files/'+(100+i)},storage,1000+i);
 P.notePdf({file:'105',name:'again.pdf',path:'/files/105'},storage,5000);
 const list=P.readPdfs(storage);
 assert.equal(list.length,10);assert.equal(list[0].file,'105');assert.equal(list[0].name,'again.pdf');
 assert.equal(list.filter(x=>x.file==='105').length,1);
 P.notePdf({file:'not-a-file',name:'x'},storage,6000);assert.equal(P.readPdfs(storage)[0].file,'105');
});

// ---------------------------------------------------------------- the PDF pane's resolve
function fakeEnv(answers){
 const calls=[];
 const env={location:{origin:'https://school.instructure.com'},crypto:globalThis.crypto,setTimeout,clearTimeout,
  fetch:async(url,opts)=>{calls.push({url:String(url),opts});const a=answers(String(url));if(a instanceof Error)throw a;
   return {ok:a.ok!==false,url:a.url||String(url),headers:{get:k=>k==='content-type'?(a.type||'application/json'):null},json:async()=>a.body,body:{cancel:async()=>{}}};}};
 return {env,calls};
}
test('resolve: a file known to be a PDF makes no request',async()=>{
 const {env,calls}=fakeEnv(()=>{throw Error('no request expected');});
 const got=await D.resolve({path:'/courses/101/files/10119',file:'10119',name:'Slides 1.pdf',what:'pdf'},env);
 assert.deepEqual(got,{kind:'pdf',file:'10119',name:'Slides 1.pdf',url:'https://school.instructure.com/files/10119/download',path:'/courses/101/files/10119'});
 const matcher=await D.resolve({fileId:'10119',name:'Slides 1.pdf',url:'https://school.instructure.com/files/10119/download',originalURL:'https://school.instructure.com/courses/101/files/10119'},env);
 assert.equal(matcher.kind,'pdf');assert.equal(matcher.path,'/courses/101/files/10119');
 assert.equal(calls.length,0);
});
test('resolve: a file of unknown type is one GET of its metadata (as fileMeta), PDF or page',async()=>{
 const {env,calls}=fakeEnv(url=>/\/api\/v1\/files\/10119$/.test(url)?{body:{id:'10119',display_name:'Slides 1.pdf','content-type':'application/pdf'}}:{body:{id:'10120',display_name:'Notes.docx','content-type':'application/msword'}});
 const pdf=await D.resolve({path:'/courses/101/files/10119'},env);
 assert.equal(calls.length,1);assert.equal(calls[0].url,'https://school.instructure.com/api/v1/files/10119');
 assert.equal(calls[0].opts.method,'GET');assert.equal(calls[0].opts.redirect,'error');assert.equal(calls[0].opts.headers.Accept,'application/json+canvas-string-ids');
 assert.deepEqual(pdf,{kind:'pdf',file:'10119',name:'Slides 1.pdf',url:'https://school.instructure.com/files/10119/download',path:'/courses/101/files/10119'});
 const page=await D.resolve({path:'/courses/101/files/10120',what:'file'},env);
 assert.equal(calls.length,2);assert.deepEqual(page,{kind:'page',url:'/courses/101/files/10120',title:'Notes.docx'});
 const meta=await D.resolve({fileId:'10119',name:'x',metadata:true},env);
 assert.equal(meta.kind,'pdf');assert.equal(calls.length,3,'a metadata:true matcher result asks once');
});
test('resolve: a remote PDF gets the reader\'s remote id and no request; nothing to resolve is null',async()=>{
 const {env,calls}=fakeEnv(()=>{throw Error('no request expected');});
 const got=await D.resolve({remote:'https://example.org/papers/a.pdf#page=3',name:'a.pdf',page:2},env);
 assert.equal(got.kind,'pdf');assert.match(got.file,/^remote-[a-f0-9]{64}$/);assert.equal(got.url,'https://example.org/papers/a.pdf');assert.equal(got.page,2);
 assert.equal(got.file,await D._remoteFileId('https://example.org/papers/a.pdf'));
 assert.equal(await D.resolve(null,env),null);
 assert.equal(await D.resolve({path:'/courses/101/pages/x'},env),null);
 assert.equal(await D.resolve({path:'https://elsewhere.example/files/9'},env),null,'another site\'s file is not ours');
 assert.equal(await D.resolve({remote:'http://insecure.example/a.pdf'},env),null);
 assert.equal(calls.length,0);
});
test('resolve: a module item is one GET of the item, then the file it lands on',async()=>{
 const {env,calls}=fakeEnv(url=>/modules\/items\/77$/.test(url)?{url:'https://school.instructure.com/courses/101/files/10119?module_item_id=77',type:'text/html'}:Error('only the item'));
 const got=await D.resolve({moduleURL:'https://school.instructure.com/courses/101/modules/items/77',name:'Slides 1.pdf'},env);
 assert.equal(calls.length,1);assert.equal(got.kind,'pdf');assert.equal(got.file,'10119');assert.equal(got.path,'/courses/101/files/10119');
});
test('resolve: Canvas not answering leaves the file\'s own page',async()=>{
 const {env}=fakeEnv(()=>Error('offline'));
 assert.deepEqual(await D.resolve({path:'/courses/101/files/10119'},env),{kind:'page',url:'/courses/101/files/10119',title:''});
});
test('open with nowhere to open answers a handle that does nothing',async()=>{
 const h=D.open(null,{file:'1'},{});for(const k of ['close','focus','destroy','size'])assert.equal(typeof h[k],'function');
 assert.equal(await h.close(),true);
});
// the PDF pane in a made-up page (the reader opens on Instructure's hosts only: a made-up one)
const PDF_ORIGIN='https://example.instructure.com',READER='chrome-extension://abcdefghijklmnopabcdefghijklmnop';
// (o.id: the extension's id; o.url: what getURL answers, the dynamic address; o.from: the origin the reader's messages carry)
function pdfPane(o={}){
 const timers=[],posted=[],to=[],heard=[],seen={closed:0};
 const frame={isConnected:true,style:{},setAttribute(){},focus(){},addEventListener(){},removeEventListener(){},remove(){frame.isConnected=false;},
  contentWindow:{postMessage:(m,origin)=>{posted.push(m);to.push(origin);}}};
 const box={dataset:{},style:{},appendChild(){},remove(){},addEventListener(){},removeEventListener(){}};
 const env={location:{origin:PDF_ORIGIN},crypto:globalThis.crypto,URL,AbortController,
  setTimeout:(fn,ms)=>{timers.push({fn,ms});return timers.length;},clearTimeout:id=>{if(timers[id-1])timers[id-1].fn=null;},
  chrome:{runtime:{id:o.id,getURL:p=>(o.url||READER)+'/'+p},storage:{local:{get:async()=>({})}}},
  ReservePdfHost:{readVerifiedPdf:async()=>new ArrayBuffer(4)},
  addEventListener:(type,fn)=>heard.push({type,fn}),removeEventListener(){}};
 const ctx=vm.createContext(env);vm.runInContext(fs.readFileSync(path.join(__dirname,'../extension/mt-pdf-pane.js'),'utf8'),ctx);
 const h=ctx.ReserveDeskPdf.open({ownerDocument:{createElement:tag=>tag==='iframe'?frame:box},appendChild(){}},{file:'7',name:'Notes.pdf'},{onClose:()=>seen.closed++});
 const token=new URL(frame.src).searchParams.get('token');
 const say=data=>{for(const l of heard)if(l.type==='message')l.fn({source:frame.contentWindow,origin:o.from||READER,data:{token,...data}});};
 const wait=ms=>{for(const t of timers.filter(t=>t.ms===ms&&t.fn)){const fn=t.fn;t.fn=null;fn();}};
 return {h,frame,posted,to,say,wait,seen,asks:()=>posted.filter(m=>m.type==='reserve-pdf-request-close')};
}
const settle=()=>new Promise(resolve=>setImmediate(resolve));

test('a PDF pane loaded from the dynamic URL takes the reader by the extension\'s real origin, as pdf-host.js does',async()=>{
 // (the public manifest lists pdf-reader.html with use_dynamic_url: getURL answers the dynamic address, the frame's
 //  messages carry the real chrome-extension://<id>; taken by the dynamic one, the ready was dropped and the pane fell
 //  back to Canvas's page after 20 s)
 const REAL='abcdefghijklmnopabcdefghijklmnop',DYN='chrome-extension://ponmlkjihgfedcbaponmlkjihgfedcba';
 const p=pdfPane({id:REAL,url:DYN,from:'chrome-extension://'+REAL});
 assert.match(p.frame.src,/^chrome-extension:\/\/ponmlkjihgfedcbaponmlkjihgfedcba\/pdf-reader\.html\?/,'the frame keeps the dynamic address');
 await settle();p.say({type:'reserve-pdf-ready'});await settle();
 const at=p.posted.findIndex(m=>m.type==='reserve-pdf-init');
 assert.ok(at>=0,'the reader is sent its file');assert.equal(p.to[at],'chrome-extension://'+REAL,'and only to the real origin');
 // a message from the dynamic origin is not the reader's: nothing is sent
 const d=pdfPane({id:REAL,url:DYN,from:DYN});await settle();d.say({type:'reserve-pdf-ready'});await settle();
 assert.equal(d.posted.filter(m=>m.type==='reserve-pdf-init').length,0);
 // Firefox: an add-on id is not 32 letters a-p, so the address's own host stays the origin
 const FF='moz-extension://0f6b9c3e-1111-2222-3333-444455556666';
 const f=pdfPane({id:'canvas-harness@example.org',url:FF,from:FF});await settle();f.say({type:'reserve-pdf-ready'});await settle();
 const fat=f.posted.findIndex(m=>m.type==='reserve-pdf-init');assert.ok(fat>=0);assert.equal(f.to[fat],FF);
 // no id at all (the made-up page above): the address's host, as before
 const n=pdfPane();await settle();n.say({type:'reserve-pdf-ready'});await settle();
 assert.equal(n.to[n.posted.findIndex(m=>m.type==='reserve-pdf-init')],READER);
});

test('the PDF pane\'s Close always settles: no answer in 2 s keeps a ready reader (false) and closes one not ready; a second press asks again',async()=>{
 const p=pdfPane();p.say({type:'reserve-pdf-ready'});
 const first=p.h.close();assert.equal(p.asks().length,1);
 const second=p.h.close();assert.equal(p.asks().length,2,'a second press sends the request again');assert.equal(p.asks()[1].requestId,p.asks()[0].requestId);
 p.wait(2000);assert.equal(await first,false,'no answer from a ready reader: it stays');assert.equal(await second,false);assert.equal(p.frame.isConnected,true);
 // its answer, late: the reader closed itself, so the pane goes too
 p.say({type:'reserve-pdf-close-result',requestId:p.asks()[0].requestId,ok:true});assert.equal(p.seen.closed,1);assert.equal(p.frame.isConnected,false);
 const q=pdfPane();const shut=q.h.close();assert.equal(q.asks().length,0,'not ready: nothing to ask yet');
 q.wait(2000);assert.equal(await shut,true,'not ready after 2 s: it closes');assert.equal(q.frame.isConnected,false);
 const r=pdfPane();r.say({type:'reserve-pdf-ready'});const kept=r.h.close();r.say({type:'reserve-pdf-close-result',requestId:r.asks()[0].requestId,ok:false});
 assert.equal(await kept,false,'the reader\'s own no keeps it');r.wait(2000);r.say({type:'reserve-pdf-close-result',requestId:r.asks()[0].requestId,ok:true});assert.equal(r.seen.closed,0,'an answer already given is not taken twice');
 // a slow save: the first press waited out, a press after it waits, then the first yes comes: that press closes
 const s=pdfPane();s.say({type:'reserve-pdf-ready'});const one=s.h.close();s.wait(2000);assert.equal(await one,false);
 let two='waiting';s.h.close().then(v=>{two=v;});assert.equal(s.asks().length,2);assert.notEqual(s.asks()[1].requestId,s.asks()[0].requestId);
 s.say({type:'reserve-pdf-close-result',requestId:s.asks()[0].requestId,ok:true});await Promise.resolve();await Promise.resolve();
 assert.equal(two,true,'the reader is gone: the waiting press closes the pane');assert.equal(s.frame.isConnected,false);
});

// told before the reader is in, the frame still holds its first document (of the page's origin): the browser
// dropped the message ("... does not match the recipient window's origin"), and a reader that filled the desk said not
test('the PDF pane tells its reader whether it fills the desk once the reader is in, and keeps telling it after',()=>{
 const full=p=>p.posted.filter(m=>m.type==='reserve-pdf-fullscreen-state');
 const p=pdfPane();p.h.setWide(true);
 assert.equal(full(p).length,0,'nothing sent to a reader that is not in yet');
 p.say({type:'reserve-pdf-ready'});
 assert.deepEqual(full(p).map(m=>m.on),[true],'in: told it fills the desk');
 p.h.setWide(false);assert.deepEqual(full(p).map(m=>m.on),[true,false],'after: at once');
 const q=pdfPane();q.say({type:'reserve-pdf-ready'});
 assert.deepEqual(full(q).map(m=>m.on),[false],'never told before: it does not fill the desk');
 assert.ok(full(p).every(m=>typeof m.token==='string'&&m.token.length>=16));
});

test('open off Canvas says why through onCanvas after open() returned, and not once destroyed',async()=>{
 const el={ownerDocument:{}},seen=[];
 const h=D.open(el,{file:'1',path:'/files/1'},{onCanvas:d=>seen.push(d)});
 assert.equal(seen.length,0,'not while the desk is still placing the handle');
 await Promise.resolve();await Promise.resolve();
 assert.equal(seen.length,1);assert.equal(seen[0].why,'error');assert.equal(seen[0].file,'1');assert.equal(seen[0].path,'/files/1');
 assert.equal(await h.close(),true);
 const later=[];D.open(el,{file:'1'},{onCanvas:d=>later.push(d)}).destroy();
 await Promise.resolve();await Promise.resolve();
 assert.equal(later.length,0);
});
