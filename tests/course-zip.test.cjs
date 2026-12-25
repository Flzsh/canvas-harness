// files- (Save course files): what goes into a course's ZIP, how it is cut and named, and the whole job (count, save,
// split, stop) against a made-up Canvas, with every archive read back.
'use strict';
const {test:nodeTest}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),zlib=require('node:zlib'),{resolveObjectURL}=require('node:buffer');
// (the whole run shares one process: what a test here puts on the page's globals is put back when it ends)
const test=(name,fn)=>nodeTest(name,async t=>{const had=Object.getOwnPropertyDescriptors(globalThis);Object.assign(globalThis,PAGE);
 try{return await fn(t);}finally{for(const k of Object.keys(had))if(!Object.hasOwn(globalThis,k))Object.defineProperty(globalThis,k,had[k]);for(const k of Object.getOwnPropertyNames(globalThis)){const now=Object.getOwnPropertyDescriptor(globalThis,k);if(!now.configurable)continue;if(!had[k])delete globalThis[k];else if(now.value!==had[k].value||now.get!==had[k].get)Object.defineProperty(globalThis,k,had[k]);}}});
const ZW=require('../extension/zip-writer.js');
// the Canvas this build serves comes from site.js, as in the page (no host is written here)
const SITE=require('../extension/site.js'),ORIGIN=SITE.origin(),RE=s=>s.replace(/[.*+?^${}()|[\]\\/]/g,'\\$&');
// the page this file wires itself to: a document whose clicks the tests send, and the browser's download (a link pressed)
const listeners={},saved=[];
const PAGE={document:{
 addEventListener:(type,fn)=>{listeners[type]=fn;},getElementById:()=>null,body:{append(){}},
 createElement:()=>{const a={click(){saved.push({name:a.download,blob:resolveObjectURL(a.href)});},remove(){}};return a;}
}};
const CZ=require('../extension/course-zip.js');
const press=(act,course='7')=>listeners.click({composedPath:()=>[{dataset:{zipAct:act,course},getAttribute:()=>null}]});
async function until(ok,what,ms=4000){const end=Date.now()+ms;while(!ok()){if(Date.now()>end)throw Error('waited for '+what+'; stage '+CZ.stage);await new Promise(r=>setTimeout(r,4));}}

function readZip(bytes){
 const buf=Buffer.from(bytes),dv=new DataView(buf.buffer,buf.byteOffset,buf.byteLength);
 let end=-1;for(let i=buf.length-22;i>=0;i--)if(dv.getUint32(i,true)===0x06054b50){end=i;break;}
 assert.ok(end>=0);const count=dv.getUint16(end+10,true);let at=dv.getUint32(end+16,true);const out={};
 for(let n=0;n<count;n++){
  const crc=dv.getUint32(at+16,true),size=dv.getUint32(at+24,true),nlen=dv.getUint16(at+28,true),offset=dv.getUint32(at+42,true),name=buf.subarray(at+46,at+46+nlen).toString('utf8');
  const lnlen=dv.getUint16(offset+26,true),data=buf.subarray(offset+30+lnlen,offset+30+lnlen+size);
  assert.equal(zlib.crc32(data)>>>0,crc,'CRC of '+name);out[name]=data.toString();at+=46+nlen;
 }
 return out;
}
const zipOf=async i=>readZip(new Uint8Array(await saved[i].blob.arrayBuffer()));

// ---------------------------------------------------------------- a made-up course (course 7, student 5)
const folders=[
 {id:'1',name:'course files',full_name:'course files',parent_folder_id:null,context_type:'Course',context_id:'7'},
 {id:'2',name:'Unit 1',full_name:'course files/Unit 1',parent_folder_id:'1',context_type:'Course',context_id:'7'},
 {id:'3',name:'Labs',full_name:'course files/Unit 1/Labs',parent_folder_id:'2',context_type:'Course',context_id:'7'},
 {id:'4',name:'Answer keys',full_name:'course files/Answer keys',parent_folder_id:'1',hidden:true,context_type:'Course',context_id:'7'},
 {id:'5',name:'Readings',full_name:'course files/Readings',parent_folder_id:'1',context_type:'Course',context_id:'7'},
 {id:'6',name:'Inside keys',full_name:'course files/Answer keys/Inside keys',parent_folder_id:'4',context_type:'Course',context_id:'7'}
];
const file=(id,name,folder,more={})=>({id,display_name:name,filename:name,folder_id:folder,size:('body of '+id).length,modified_at:'2026-09-14T13:37:00Z',...more});
const files=()=>[
 file('21','Lab sheet.pdf','3'),file('22','notes.pdf','2'),file('23','Notes.pdf','2'),
 file('24','Hidden quiz key.pdf','2',{hidden:true}),file('25','Locked.pdf','2',{locked_for_user:true}),file('26','Key 1.pdf','4'),
 file('27','Syllabus.pdf','1'),file('28','Draft.pdf','1',{published:false}),file('29','Chapter 2.pdf','5'),file('30','Week 1 reading.pdf','5'),
 file('31','Inside.pdf','6'),file('32','Later.pdf','1',{unlock_at:'2999-01-01T00:00:00Z'})
];
const modules=()=>[{id:'10',name:'Week 1',published:true,items:[
 {id:'11',type:'File',content_id:'30',title:'Week 1 reading.pdf',completion_requirement:{type:'must_view',completed:false}},
 {id:'12',type:'File',content_id:'22',title:'notes.pdf',completion_requirement:{type:'must_view',completed:true}}
]}];
function canvas({account='5',list={},fail=[],hang=[],read={},bodies={},status={},net=[],slow=0}={}){
 const asked=[],fetched=[],lookups=[];
 const client={
  profile:async()=>({id:account}),
  list:async path=>{asked.push(path);for(const [k,v] of Object.entries(list))if(path.includes(k)){if(v instanceof Error)throw v;return structuredClone(v);}
   if(path.includes('/files?'))return files();if(path.includes('/folders?'))return structuredClone(folders);if(path.includes('/modules?'))return modules();throw Object.assign(Error('Not found'),{code:'404'});},
  readFile:async(cid,fid)=>{lookups.push(fid);if(read[fid])return structuredClone(read[fid]);throw Object.assign(Error('Not available'),{code:'403'});},
  createReadScope:()=>({}),reserveRead:()=>{}
 };
 globalThis.ReserveAPI={createClient:()=>client};
 globalThis.fetch=async(url,{method,signal}={})=>{
  assert.equal(method,'GET');const id=String(url).match(/\/files\/(\d+)\/download$/)[1];fetched.push(id);
  if(hang.includes(id))return new Promise((resolve,reject)=>signal.addEventListener('abort',()=>reject(Object.assign(Error('Aborted'),{name:'AbortError'}))));
  if(slow)await new Promise(r=>setTimeout(r,slow));
  // (no answer at all, as when the browser refuses a read from Canvas's file store)
  if(net.includes(id))throw new TypeError('Failed to fetch');
  if(fail.includes(id))return new Response('Not found',{status:404});
  if(status[id])return new Response('{"status":"unauthenticated"}',{status:status[id]});
  return new Response(bodies[id]??'body of '+id,{status:200,headers:{'content-type':'application/pdf'}});
 };
 return {asked,fetched,lookups,client};
}
const course={id:'7',name:'Chemistry',shortName:'Chemistry'};
const raw=(more={})=>({accountId:'5',files:files(),modules:modules(),errors:[],...more});
function fresh(){CZ._reset();saved.length=0;delete globalThis.ReserveFeatures;}

// ---------------------------------------------------------------- the model
test('only files the student may open; a folder hidden at any level keeps its files out',()=>{
 const p=CZ.plan({courseId:'7',files:files(),folders,modules:modules()});
 assert.deepEqual(p.files.map(f=>f.id).sort(),['21','22','23','27','29']);
 const by=Object.fromEntries(p.files.map(f=>[f.id,f.folder.join('/')]));
 assert.deepEqual(by,{21:'Unit 1/Labs',22:'Unit 1',23:'Unit 1',27:'',29:'Readings'});
 assert.equal(p.files[0].link.startsWith(ORIGIN+'/courses/7/files/'),true);
 assert.equal(p.files.find(f=>f.id==='21').date,'2026-09-14T13:37:00.000Z');
});
test('a file its module asks the student to view is held back, shown as a link; a met requirement is not',()=>{
 const p=CZ.plan({courseId:'7',files:files(),folders,modules:modules()});
 assert.deepEqual(p.held,[{id:'30',name:'Week 1 reading.pdf',link:ORIGIN+'/courses/7/modules/items/11',shown:true}]);
 assert.ok(p.files.some(f=>f.id==='22'));
 // in a locked module the file is still held back, but not listed (the student cannot open it either)
 const locked=CZ.plan({courseId:'7',files:files(),folders,modules:[{...modules()[0],state:'locked'}]});
 assert.ok(!locked.files.some(f=>f.id==='30'));assert.deepEqual(locked.held,[]);
});
test('folders of another course, unlisted folders and closed folders are refused; with no folder list no file has a place',()=>{
 const at=CZ.folderIndex([...folders,{id:'9',name:'Other',full_name:'course files/Other',parent_folder_id:'1',context_type:'Course',context_id:'8'}],'7');
 assert.deepEqual(at('3'),['Unit 1','Labs']);assert.deepEqual(at('1'),[]);assert.equal(at('4'),null);assert.equal(at('6'),null);assert.equal(at('9'),null);assert.equal(at('77'),null);
 assert.equal(CZ.folderIndex([],'7')('3'),null);assert.equal(CZ.folderIndex(null,'7')('3'),null);assert.equal(CZ.folderIndex(folders,'7')(null),null);
 // the root left out of the list: a first-level folder still finds its place
 assert.deepEqual(CZ.folderIndex(folders.filter(f=>f.id!=='1'),'7')('3'),['Unit 1','Labs']);
 assert.equal(CZ.folderIndex([{...folders[1],lock_at:'2000-01-01T00:00:00Z'},folders[2]],'7')('3'),null);
});
test('the Files page closed: module files are asked of Canvas, never a held or closed one',()=>{
 const mods=[...modules(),{id:'40',name:'Draft unit',published:false,items:[{id:'41',type:'File',content_id:'50',title:'x.pdf'}]},
  {id:'42',name:'Week 2',items:[{id:'43',type:'File',content_id:'51',title:'Slides.pptx'},{id:'44',type:'File',content_id:'52',title:'Hidden',hidden:true},{id:'45',type:'Page',content_id:'53'}]}];
 const p=CZ.plan({courseId:'7',files:null,folders:null,modules:mods,filesReadable:false});
 assert.deepEqual(p.files,[]);assert.deepEqual(p.lookups.map(l=>[l.id,l.folder[0]]),[['22','Week 1'],['51','Week 2']]);
});
test('names: safe on every system, duplicates numbered, a file never takes a folder name, sorted',()=>{
 assert.equal(CZ.cleanSegment('a/b:c*?"<>|.'),'a_b_c______');assert.equal(CZ.cleanSegment('CON'),'_CON');assert.equal(CZ.cleanSegment('nul.txt',{file:true}),'_nul.txt');
 assert.equal(CZ.cleanSegment('  ..  '),'_');assert.equal(CZ.cleanSegment('trail. . '),'trail');assert.equal(CZ.cleanSegment('tab\there'),'tab_here');
 const long=CZ.cleanSegment('x'.repeat(150)+'.pdf',{file:true});assert.equal(long.length,100);assert.ok(long.endsWith('.pdf'));
 // (a name cut inside an emoji would end in half of it)
 for(const lead of ['','a'])for(const max of [64,100])assert.ok(CZ.cleanSegment(lead+'\u{1F9EA}'.repeat(80)+'.pdf',{file:true,max}).isWellFormed(),lead+max);
 assert.equal(CZ.nameOf({id:'1',display_name:'Week 3 slides',filename:'week%203%20slides.pptx'}),'Week 3 slides.pptx');
 assert.equal(CZ.nameOf({id:'1',filename:'lab+notes.pdf'}),'lab notes.pdf');assert.equal(CZ.nameOf({id:'12'}),'file-12');
 const list=[{id:'1',name:'notes.pdf',folder:['Unit 1']},{id:'2',name:'Notes.pdf',folder:['Unit 1']},{id:'3',name:'Unit 1',folder:[]},{id:'4',name:'a.pdf',folder:[]}];
 assert.deepEqual(CZ.arrange(list,'Chem').map(f=>f.path),['Chem/a.pdf','Chem/Unit 1 (2)','Chem/Unit 1/notes.pdf','Chem/Unit 1/Notes (2).pdf']);
});
test('a name that ends in a number is not taken for one with a type: it gets the stored one; a real type, or the stored one, stays',()=>{
 const name=(shown,stored)=>CZ.nameOf({id:'1',display_name:shown,filename:stored});
 for(const [shown,stored,want]of [
  ['Unit 2.1','unit2-1.pdf','Unit 2.1.pdf'],['Lab v1.2','lab.docx','Lab v1.2.docx'],['Reading no.4','Reading+no.4.PDF','Reading no.4.PDF'],['Notes 12.10.2026','notes.pdf','Notes 12.10.2026.pdf'],
  ['Syllabus','syllabus.pdf','Syllabus.pdf'],['Ch. 3.5 Notes','ch3.5notes.pdf','Ch. 3.5 Notes.pdf'],
  ['archive.7z','archive.7z','archive.7z'],['song.mp3','x1.mp3','song.mp3'],['clip.3gp','clip.mp4','clip.3gp'],['backup.001','backup.001','backup.001'],['Unit 2.1','Unit 2.1','Unit 2.1'],['Unit 2.1','upload','Unit 2.1'],['Unit 2.1','','Unit 2.1'],
 ])assert.equal(name(shown,stored),want);
 const long=name('Unit '+'long '.repeat(30)+'2.1','u.pdf');assert.equal(long.length,100);assert.match(long,/\.pdf$/);
 const two=['1','2'].map(id=>({id,name:CZ.nameOf({id,display_name:'Unit 2.1',filename:'u.pdf'}),folder:[]}));assert.deepEqual(CZ.arrange(two,'').map(f=>f.path),['Unit 2.1.pdf','Unit 2.1 (2).pdf']);
});
test('a big course is cut into ZIPs near the size; a file bigger than that is a ZIP of its own',()=>{
 const f=(id,size)=>({id,name:id+'.pdf',path:'C/'+id+'.pdf',size});
 const parts=CZ.split([f('a',400),f('b',400),f('c',5000),f('d',100)],{cap:2048});
 assert.deepEqual(parts.map(p=>p.files.map(x=>x.id)),[['a','b'],['c'],['d']]);
 assert.equal(CZ.split([],{cap:2048}).length,0);assert.equal(CZ.split([f('a',1)]).length,1);
});
test('sizes and archive names read plainly',()=>{
 assert.deepEqual([0,900,340*1024,4.24*1024*1024,142*1024*1024,1.34*1024**3].map(CZ.size),['0 B','900 B','340 KB','4.2 MB','142 MB','1.3 GB']);
 assert.equal(CZ.archiveName(course,0,1),'Chemistry files.zip');assert.equal(CZ.archiveName(course,1,3),'Chemistry files (2 of 3).zip');
 assert.equal(CZ.archiveName({name:'AP Bio: Unit/2'},0,1),'AP Bio_ Unit_2 files.zip');
});
test('the control: drawing and name, only when the course has files and the feature is on',()=>{
 fresh();
 const html=CZ.button(course,raw());assert.match(html,/data-rd-own="zip-open-7"/);assert.match(html,/<svg class="ch-zip-ico"/);assert.match(html,/<span>Save files<\/span>/);
 assert.doesNotMatch(html,/title=|placeholder=/);
 assert.equal(CZ.button(course,raw({files:[file('24','x.pdf','2',{hidden:true})]})),'');
 assert.match(CZ.button(course,raw({files:[],errors:[{source:'files'}]})),/Save files/,'Files closed, module files still reach');
 assert.match(CZ.sheet(course),/<div class="ch-zip-place" id="ch-zip-sheet-7"[^>]*data-rd-own="zip-sheet-7"[^>]*><\/div>/);
 globalThis.ReserveFeatures={enabled:id=>id!=='materials'};assert.equal(CZ.button(course,raw()),'');assert.equal(CZ.sheet(course),'');
 fresh();
});

// ---------------------------------------------------------------- the job against a made-up Canvas
test('count, then save: one ZIP with the course folders; held, hidden and failed files left out and listed',async()=>{
 fresh();const c=canvas({fail:['29']});CZ.button(course,raw());press('open');
 await until(()=>CZ.stage==='ready','ready');
 const ready=CZ.sheet(course);
 assert.match(ready,/data-stage="ready"/);assert.match(ready,/<span>5 files<\/span> <span class="ch-zip-dim">· 50 B<\/span>/);
 assert.match(ready,/Unit 1<\/span>&nbsp;· 3/);assert.match(ready,/Readings<\/span>&nbsp;· 1/);assert.match(ready,/1 file to open in Canvas/);
 assert.match(ready,new RegExp('href="'+RE(ORIGIN)+'/courses/7/modules/items/11"'));assert.match(ready,/>Save ZIP</);
 assert.equal(c.fetched.length,0,'nothing downloaded before the press');
 assert.ok(c.asked.some(p=>p.includes('/modules?include[]=items')),'modules read fresh');
 press('save');await until(()=>CZ.stage==='done','done');
 assert.deepEqual(c.fetched.slice().sort(),['21','22','23','27','29']);
 assert.equal(saved.length,1);assert.equal(saved[0].name,'Chemistry files.zip');
 const zip=await zipOf(0);
 assert.deepEqual(Object.keys(zip).sort(),['Chemistry/','Chemistry/Syllabus.pdf','Chemistry/Unit 1/','Chemistry/Unit 1/Labs/','Chemistry/Unit 1/Labs/Lab sheet.pdf','Chemistry/Unit 1/Notes (2).pdf','Chemistry/Unit 1/notes.pdf'].sort());
 assert.equal(zip['Chemistry/Unit 1/Labs/Lab sheet.pdf'],'body of 21');assert.equal(zip['Chemistry/Syllabus.pdf'],'body of 27');
 const done=CZ.sheet(course);assert.match(done,/Saved 4 of 5 files/);assert.match(done,/1 not saved/);assert.match(done,/Chapter 2\.pdf/);assert.match(done,/data-zip-act="close"/);
 press('close');assert.equal(CZ.stage,'');fresh();
});
test('a big course: the first ZIP saves at once, each later one on a press',async()=>{
 fresh();const big='x'.repeat(900),bodies={21:big,22:big,23:big};
 const c=canvas({bodies,list:{'/files?':[file('21','a.pdf','2',{size:900}),file('22','b.pdf','2',{size:900}),file('23','c.pdf','2',{size:900})]}});
 CZ.configure({partBytes:1100});CZ.button(course,raw());press('open');await until(()=>CZ.stage==='ready','ready');
 assert.match(CZ.sheet(course),/3 ZIPs/);assert.match(CZ.sheet(course),/>Save 3 ZIPs</);
 press('save');await until(()=>CZ.stage==='next','second ZIP');
 assert.equal(saved.length,1);assert.equal(saved[0].name,'Chemistry files (1 of 3).zip');assert.match(CZ.sheet(course),/ZIP 2 of 3 ready/);assert.match(CZ.sheet(course),/>Save ZIP 2</);
 press('next');await until(()=>saved.length===2&&/ZIP 3 of 3 ready/.test(CZ.sheet(course)),'third ZIP');
 press('next');await until(()=>CZ.stage==='done','done');
 assert.deepEqual(saved.map(s=>s.name),['Chemistry files (1 of 3).zip','Chemistry files (2 of 3).zip','Chemistry files (3 of 3).zip']);
 assert.deepEqual(Object.keys(await zipOf(1)),['Chemistry/','Chemistry/Unit 1/','Chemistry/Unit 1/b.pdf']);
 assert.match(CZ.sheet(course),/Saved 3 files/);assert.match(CZ.sheet(course),/3 ZIPs/);assert.equal(c.fetched.length,3);
 fresh();
});
test('Stop stops: nothing is saved and nothing more is asked of Canvas',async()=>{
 fresh();const c=canvas({hang:['21','22']});CZ.button(course,raw());press('open');await until(()=>CZ.stage==='ready','ready');
 press('save');await until(()=>c.fetched.length===2,'two files at once');
 assert.match(CZ.sheet(course),/role="progressbar"/);assert.match(CZ.sheet(course),/>Stop</);
 press('stop');assert.equal(CZ.stage,'stopped');await new Promise(r=>setTimeout(r,30));
 assert.equal(c.fetched.length,2,'two at a time, then nothing');assert.equal(saved.length,0);assert.match(CZ.sheet(course),/Stopped/);assert.match(CZ.sheet(course),/data-zip-act="again"[^>]*><svg class="ch-zip-bico"[\s\S]*?<\/svg><span>Start again<\/span>/);
 fresh();
});
test('another account in Canvas: nothing is counted or saved',async()=>{
 fresh();const c=canvas({account:'6'});CZ.button(course,raw());press('open');await until(()=>CZ.stage==='failed','failed');
 assert.match(CZ.sheet(course),/Your Canvas account changed/);assert.equal(c.asked.length,0);assert.equal(c.fetched.length,0);
 fresh();
});
test('the Files page closed: module files Canvas answers for are saved under their module',async()=>{
 fresh();const c=canvas({read:{51:file('51','Slides.pptx','2'),22:file('22','notes.pdf','2')},bodies:{51:'slides'}});
 const mods=[...modules(),{id:'42',name:'Week 2',items:[{id:'43',type:'File',content_id:'51',title:'Slides.pptx'},{id:'46',type:'File',content_id:'54',title:'Teacher only.pdf'}]}];
 const client=globalThis.ReserveAPI.createClient();client.list=async path=>{c.asked.push(path);if(path.includes('/files?'))throw Object.assign(Error('Unauthorized'),{code:'403'});if(path.includes('/modules?'))return structuredClone(mods);throw Object.assign(Error('Not found'),{code:'404'});};
 CZ.button(course,raw({files:[],errors:[{source:'files'}],modules:mods}));press('open');await until(()=>CZ.stage==='ready','ready');
 assert.deepEqual(c.lookups.sort(),['22','51','54']);assert.ok(!c.asked.some(p=>p.includes('/folders?')),'no folder list when Files is closed');
 press('save');await until(()=>CZ.stage==='done','done');
 assert.deepEqual(Object.keys(await zipOf(0)).sort(),['Chemistry/','Chemistry/Week 1/','Chemistry/Week 1/notes.pdf','Chemistry/Week 2/','Chemistry/Week 2/Slides.pptx']);
 assert.ok(!c.fetched.includes('30')&&!c.fetched.includes('54'));
 fresh();
});

// ---------------------------------------------------------------- the review's sequences (each failed before its fix)
const three=()=>[file('21','a.pdf','2',{size:900}),file('22','b.pdf','2',{size:900}),file('23','c.pdf','2',{size:900})];
const big3=()=>({bodies:{21:'x'.repeat(900),22:'y'.repeat(900),23:'z'.repeat(900)},list:{'/files?':three()}});
const sheetText=()=>CZ.sheet(course).replace(/<svg[\s\S]*?<\/svg>/g,'').replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').trim();
test('the folder list fails: the folders Materials holds are used; with none, nothing is saved without its folder',async()=>{
 fresh();let c=canvas({list:{'/folders?':Object.assign(Error('Canvas could not load this information (500).'),{code:'500'})}});
 CZ.button(course,raw());press('open');await until(()=>CZ.stage==='failed','failed');
 assert.match(sheetText(),/Canvas did not answer\. Try again/);assert.equal(c.fetched.length,0);
 fresh();c=canvas({list:{'/folders?':Object.assign(Error('timeout'),{code:'network'})}});
 CZ.button(course,raw({folders})).length;press('open');await until(()=>CZ.stage==='ready','ready');
 press('save');await until(()=>CZ.stage==='done','done');
 const zip=Object.keys(await zipOf(0));
 assert.ok(zip.includes('Chemistry/Unit 1/Labs/Lab sheet.pdf'),'the folders kept');assert.ok(!c.fetched.includes('26'),'a file of a hidden folder is never asked');
 fresh();
});
test('Modules refused (403): the "view this file" requirement Materials knows still holds the file back',async()=>{
 fresh();const c=canvas({list:{'/modules?':Object.assign(Error('Canvas did not allow this course to be read.'),{code:'403'})}});
 CZ.button(course,raw());press('open');await until(()=>CZ.stage==='ready','ready');
 assert.match(sheetText(),/1 file to open in Canvas/);
 press('save');await until(()=>CZ.stage==='done','done');assert.ok(!c.fetched.includes('30'),'the held file is never downloaded');
 fresh();
});
test('the progress line names the ZIP being filled, and it moves on with each ZIP',async()=>{
 fresh();const c=canvas({...big3(),hang:['22']});CZ.configure({partBytes:1100});CZ.button(course,raw());press('open');await until(()=>CZ.stage==='ready','ready');
 press('save');await until(()=>CZ.stage==='saving'&&c.fetched.includes('21')&&saved.length===1,'ZIP 1 saved');
 await until(()=>c.fetched.includes('22'),'ZIP 2 asked');
 assert.match(CZ.sheet(course),/<span class="ch-zip-part">ZIP 2 of 3<\/span>/);
 fresh();
});
test('Stop at "ZIP 2 of 3 ready", then Resume: ZIP 1 is not fetched again, the next ZIP is "2 of 3"',async()=>{
 fresh();const c=canvas(big3());CZ.configure({partBytes:1100});CZ.button(course,raw());press('open');await until(()=>CZ.stage==='ready','ready');
 press('save');await until(()=>CZ.stage==='next','ZIP 2 ready');assert.match(sheetText(),/ZIP 2 of 3 ready/);
 press('stop');assert.equal(CZ.stage,'stopped');assert.match(sheetText(),/Stopped · 1 of 3 ZIPs saved/);assert.match(CZ.sheet(course),/<span>Resume<\/span>/);
 press('again');await until(()=>CZ.stage==='next','ZIP 2 ready again');
 assert.match(sheetText(),/ZIP 2 of 3 ready/);assert.match(CZ.sheet(course),/>Save ZIP 2</);
 press('next');await until(()=>CZ.stage==='next'&&saved.length===2,'ZIP 3 ready');assert.match(sheetText(),/ZIP 3 of 3 ready/);
 press('next');await until(()=>CZ.stage==='done','done');
 assert.deepEqual(saved.map(s=>s.name),['Chemistry files (1 of 3).zip','Chemistry files (2 of 3).zip','Chemistry files (3 of 3).zip']);
 assert.equal(c.fetched.filter(id=>id==='21').length,1,'ZIP 1 asked once');
 assert.deepEqual(Object.keys(await zipOf(1)),['Chemistry/','Chemistry/Unit 1/','Chemistry/Unit 1/b.pdf']);
 assert.match(sheetText(),/Saved 3 files · 3 KB · 3 ZIPs/);
 fresh();
});
test('Stop while counting a resumed run keeps what was saved; Close forgets it',async()=>{
 fresh();canvas(big3());CZ.configure({partBytes:1100});CZ.button(course,raw());press('open');await until(()=>CZ.stage==='ready','ready');
 press('save');await until(()=>CZ.stage==='next','ZIP 2 ready');press('stop');
 globalThis.ReserveAPI.createClient().list=()=>new Promise(()=>{});press('again');assert.equal(CZ.stage,'counting');
 press('stop');assert.equal(CZ.stage,'stopped');assert.match(sheetText(),/Stopped · 1 ZIP saved/);assert.match(CZ.sheet(course),/<span>Resume<\/span>/);
 press('close');assert.equal(CZ.stage,'');fresh();
});
test('ZIPs are numbered as they are saved: a first part whose files all fail makes no "1 of 3" gap',async()=>{
 fresh();canvas({...big3(),fail:['21']});CZ.configure({partBytes:1100});CZ.button(course,raw());press('open');await until(()=>CZ.stage==='ready','ready');
 press('save');await until(()=>CZ.stage==='next','second ZIP');
 assert.deepEqual(saved.map(s=>s.name),['Chemistry files (1 of 2).zip']);assert.match(sheetText(),/ZIP 2 of 2 ready/);
 press('next');await until(()=>CZ.stage==='done','done');
 assert.deepEqual(saved.map(s=>s.name),['Chemistry files (1 of 2).zip','Chemistry files (2 of 2).zip']);
 assert.match(sheetText(),/Saved 2 of 3 files · 2 KB · 2 ZIPs/);assert.match(sheetText(),/1 not saved a\.pdf/);
 fresh();
});
test('a 401 on one file while signed in skips that file; the rest are saved',async()=>{
 fresh();const c=canvas({status:{29:401}});CZ.button(course,raw());press('open');await until(()=>CZ.stage==='ready','ready');
 press('save');await until(()=>CZ.stage==='done','done');
 assert.match(sheetText(),/Saved 4 of 5 files/);assert.match(sheetText(),/1 not saved Chapter 2\.pdf/);assert.equal(saved.length,1);assert.equal(c.fetched.length,5);
 fresh();
});
test('signed out during a save: one plain stop, and no more downloads than were already on their way',async()=>{
 fresh();const many=Array.from({length:8},(_,i)=>file(String(60+i),'f'+i+'.pdf','2'));
 const c=canvas({status:{21:401},slow:5,list:{'/files?':[file('21','a.pdf','2'),...many]}});
 CZ.button(course,raw());press('open');await until(()=>CZ.stage==='ready','ready');
 c.client.profile=async()=>{throw Object.assign(Error('Sign in'),{code:'auth',signedOut:true});};
 press('save');await until(()=>CZ.stage==='failed','failed');const at=c.fetched.length;await new Promise(r=>setTimeout(r,120));
 assert.match(sheetText(),/Sign in to Canvas again/);assert.ok(c.fetched.length-at<=1&&c.fetched.length<=3,'downloads: '+c.fetched.length);assert.equal(saved.length,0);
 fresh();
});
test('the browser refuses every read (no answer at all): one plain stop with Canvas\'s Files page, no ZIP',async()=>{
 fresh();const c=canvas({net:['21','22','23','27','29']});CZ.button(course,raw());press('open');await until(()=>CZ.stage==='ready','ready');
 press('save');await until(()=>CZ.stage==='failed','failed',6000);
 assert.match(sheetText(),/Canvas would not send the files/);assert.match(CZ.sheet(course),new RegExp('href="'+RE(ORIGIN)+'/courses/7/files"'));assert.match(sheetText(),/Files in Canvas/);
 assert.match(CZ.sheet(course),/<span>Try again<\/span>/);assert.equal(saved.length,0);assert.ok(c.fetched.length<=4,'each of two tried twice at most: '+c.fetched.length);
 fresh();
});
test('after files have come, one read with no answer only skips that file',async()=>{
 fresh();const c=canvas({net:['29']});CZ.button(course,raw());press('open');await until(()=>CZ.stage==='ready','ready');
 press('save');await until(()=>CZ.stage==='done','done',6000);
 assert.match(sheetText(),/Saved 4 of 5 files/);assert.equal(c.fetched.filter(id=>id==='29').length,2,'tried twice');
 fresh();
});
test('a deep course with long names is cut so the longest path stays unpackable on Windows; the same folder keeps one name',()=>{
 const deep=['A'.repeat(90),'B'.repeat(90),'C'.repeat(90)],list=[{id:'1',name:'x'.repeat(95)+'.pdf',folder:deep},{id:'2',name:'short.pdf',folder:deep},{id:'3',name:'top.pdf',folder:[deep[0]]}];
 const out=CZ.arrange(list,'Chemistry'),paths=out.map(f=>f.path);
 assert.ok(Math.max(...paths.map(p=>p.length))<=170,paths.join('\n'));
 const firsts=new Set(paths.map(p=>p.split('/')[1]));assert.equal(firsts.size,1,'one name for the same folder');
 assert.ok(paths.find(p=>p.endsWith('.pdf')&&p.includes('xxxx')).endsWith('.pdf'));
 assert.deepEqual(CZ.arrange([{id:'4',name:'a.pdf',folder:['Unit 1']}],'Chemistry').map(f=>f.path),['Chemistry/Unit 1/a.pdf'],'short paths stay as they are');
});
test('the control\'s drawing has its size before any style is in the page, and the code names no school',()=>{
 fresh();const html=CZ.button(course,raw());assert.match(html,/<svg class="ch-zip-ico" width="20" height="20"/);
 const src=fs.readFileSync(require.resolve('../extension/course-zip.js'),'utf8');assert.doesNotMatch(src,/instructure/i);assert.doesNotMatch(src,/https:\/\//);
 fresh();
});

// ---------------------------------------------------------------- the two places in Materials
test('Materials shows the control in the shelf head and the sheet right under it',async()=>{
 const context={URL,Date,Map,Set,AbortController,TextEncoder,Blob,
  ReserveMaterials:require('../extension/material-model.js'),ReserveUI:{escapeHTML:require('../extension/ui-utils.js').escapeHTML,safeRichHTML:h=>h},document:{createElement:()=>({content:{querySelectorAll:()=>[]}})}};
 for(const f of ['site.js','zip-writer.js','course-zip.js','materials-ui.js'])vm.runInNewContext(fs.readFileSync(require.resolve('../extension/'+f),'utf8'),context);
 const data={resourcePins:[],settings:{},tasks:{}},theRaw={origin:ORIGIN,accountId:'5',courseId:'7',modules:modules(),pages:[],files:files(),fetchedAt:new Date().toISOString(),errors:[]};
 const store={owner:{origin:theRaw.origin,accountId:'5'},get:()=>structuredClone(data),update:async fn=>fn(data),readResourceCache:async()=>null,writeResourceCache:async()=>{}};
 const ui=context.ReserveMaterialsUI.create({store,onCapture(){},user:{id:'5'},client:{loadCourseResources:async()=>structuredClone(theRaw)},onChange(){},onAuthError(){}});
 await ui.load('7');const html=ui.renderLibrary({id:'7',name:'Chemistry'});
 assert.match(html,new RegExp('<div class="rd-heading-actions"><span class="ch-zip-slot"[^>]*>.*?Save files.*?</span><a class="rd-button rd-button--outline" href="'+RE(ORIGIN)+'/courses/7">Course home'));
 assert.match(html,/<\/header><div class="ch-zip-place" id="ch-zip-sheet-7"/);
 ui.destroy();
});
