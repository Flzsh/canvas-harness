// Adapted from Gary Wu's pull request #47 to Canvas Harness.
'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),{webcrypto,createHash}=require('node:crypto');
const {worker,message}=require('./market-worker-fixture.cjs'),{read}=require('./market-fixture.cjs'),{bounded,indexedMemory}=require('./market-indexed-fixture.cjs');
const owner={origin:'https://school.instructure.com',accountId:'7'},key='reserve:v1:'+owner.origin+':7',sender={id:'test',frameId:0,tab:{id:9},url:owner.origin+'/dashboard'};
const plain=value=>JSON.parse(JSON.stringify(value)),png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/Zl8AAAAASUVORK5CYII=','base64');
function litePage(h,options={}){
 const env=vm.createContext({URL,Intl,Blob,Uint8Array,TextEncoder,TextDecoder,structuredClone,crypto:webcrypto,atob,btoa,chrome:{storage:h.chrome.storage,runtime:{id:'test',sendMessage:request=>h.request(request,sender)}}});
 for(const file of ['site.js','core.js','personal-work.js','custom-art.js','media-reference.js','backup-media.js','workspace-arrange.js','customization-model.js','gpa-model.js','page-preferences.js','storage.js'])vm.runInContext(read(file),env,{filename:file});
 return {env,store:env.ReserveStorage.createStore({...owner,...options})};
}
test('Lite exports complete media and account receipts offline, saves recovery, and restores through the worker',{timeout:15000},async()=>{
 const source=worker({indexedDB:indexedMemory()});source.env.ReservePackMedia={prepare:async()=>({asset:{mediaId:webcrypto.randomUUID(),name:'Pixel.png',type:'image/png',kind:'image',width:1,height:1,palette:[]},blob:new Blob([png],{type:'image/png'})})};
 const kit={version:1,name:'Portable kit',assets:{bannerArt:{name:'Pixel.png',type:'image/png',data:png.toString('base64'),sha256:createHash('sha256').update(png).digest('hex')}},accent:'clay',font:'system',bannerSize:'standard',bannerFit:'contain',bannerPosition:'right',titlePlacement:'separate'};
 assert.equal((await source.request(message('kit',kit,'portable-kit'))).ok,true);
 const page=litePage(source);assert.equal(page.env.ReservePacks,undefined);assert.equal(page.env.ReserveMedia,undefined);await page.store.load();await page.store.update(data=>{data.tasks['1']={notes:'Keep the note'};});
 source.env.fetch=async()=>{throw Error('Export must work offline.');};
 const backup=plain(await bounded(page.store.exportBackupWithPacks(),'Lite export'));assert.equal(backup.media.kits.length,1);assert.equal(backup.media.assets.length,1);assert.equal(backup.market.rows['portable-kit'].kind,'kit');
 await bounded(page.store.saveRecovery(),'Lite recovery');const recovery=plain(await page.store.readRecoveryBackup());assert.deepEqual(recovery.media,backup.media);assert.deepEqual(recovery.market,backup.market);
 const target=worker({indexedDB:indexedMemory(),saved:{'reserve:features':{preset:'lite',custom:['gpa']}}}),restored=litePage(target);await restored.store.load();await bounded(restored.store.importBackup(JSON.stringify(backup)),'Lite restore',5000);
 assert.equal(restored.store.get().tasks['1'].notes,'Keep the note');assert.equal(target.data[key].tasks['1'].notes,'Keep the note');assert.equal(target.data['reserve:features'].preset,'lite');
 const pool=target.env.ReserveMedia.createPackStore(owner),[savedKit]=await pool.listKits(),found=await pool.get(savedKit.appearance.bannerArt.mediaId);assert.deepEqual(Buffer.from(await found.blob.arrayBuffer()),png);pool.close();
 await bounded(target.client.remove('portable-kit'),'restored removal');assert.equal(target.media.kits.length,0);await bounded(restored.store.update(data=>{data.tasks['1'].notes='Saved after restore';}),'normal save after restore');assert.equal(target.data[key].tasks['1'].notes,'Saved after restore');
 page.store.destroy();restored.store.destroy();
});

for(const full of [false,true])for(const [place,kind,framed]of [['overviewArt','bannerArt',false],['overviewArt','cardArt',true],['themeArt','backgroundArt',true],['course','bannerArt',true]])test((full?'Full':'Lite')+' restore failure preserves original Canvas-only '+place+' '+kind+' and the previous account',{timeout:10000},async()=>{
 const oldAsset={mediaId:webcrypto.randomUUID(),name:'Original.png',type:'image/png',kind:'image',width:1,height:1,palette:[]},newAsset={...oldAsset,mediaId:webcrypto.randomUUID(),name:'Imported.png'},blob=new Blob([png],{type:'image/png'});
 const value=framed?{asset:oldAsset,focus:{x:.2,y:.8},zoom:2,fit:'cover',height:'tall'}:oldAsset,appearance={[kind]:value},settings={coursePrefs:{},overviewArt:{}};if(place==='course')settings.coursePrefs['10']=appearance;else settings[place]=appearance;
 const previous={version:1,settings,tasks:{'1':{notes:'Original note'}}},h=worker({indexedDB:indexedMemory(),saved:{[key]:previous}});
 const localStore={listKits:async()=>[],listAssets:async()=>[{asset:oldAsset,blob}],get:async id=>id===oldAsset.mediaId?{asset:oldAsset,blob}:null},page=litePage(h,{backupMediaStore:localStore});
 if(full)for(const file of ['market-site.js','packs.js'])vm.runInContext(read(file),page.env,{filename:file});
 await page.store.load();const pool=h.env.ReserveMedia.createPackStore(owner);assert.equal(await pool.get(oldAsset.mediaId),null,'the worker cannot initially read Canvas-origin bytes');
 const backup={format:'reserve-backup',version:1,owner,data:{settings:{theme:'dark',overviewArt:{bannerArt:newAsset}},tasks:{'1':{notes:'Imported note'}}},media:{version:1,assets:[{asset:newAsset,bytes:{type:'image/png',size:png.length,data:png.toString('base64'),sha256:createHash('sha256').update(png).digest('hex')}}],kits:[]}};
 const set=h.local.set;let failed=false;h.local.set=async values=>{await set(values);if(!failed&&values['reserve:appearance']?.theme==='dark'){failed=true;throw Error('Appearance publication interrupted');}};
 await assert.rejects(bounded(page.store.importBackup(backup),'rollback to original Canvas-only media',5000),/Appearance publication interrupted/);assert.ok(failed);await page.store.sync();
 assert.equal(page.store.get().tasks['1'].notes,'Original note');assert.deepEqual(plain((place==='course'?page.store.get().settings.coursePrefs['10']:page.store.get().settings[place])[kind]),value);assert.equal(page.store.get().settings.theme,'light');assert.equal(h.data[key].tasks['1'].notes,'Original note');
 assert.deepEqual(Buffer.from(await (await localStore.get(oldAsset.mediaId)).blob.arrayBuffer()),png);assert.equal(await pool.get(newAsset.mediaId),null);assert.ok(h.media.media.every(row=>!row.holds.length));
 await bounded(page.store.update(data=>{data.tasks['1'].notes='Saved after failure';}),'save after failed restore');assert.equal(h.data[key].tasks['1'].notes,'Saved after failure');pool.close();page.store.destroy();
});


test('portable backups keep course files alongside artwork, Market receipts and saved feature choices',async()=>{
 const {fakeIndexedDB}=require('./fake-indexeddb.cjs'),Files=require('../extension/course-files.js');
 const source=worker({indexedDB:indexedMemory()}),sourceDB=fakeIndexedDB(),page=litePage(source,{courseFilesIndexedDB:sourceDB});
 source.env.ReservePackMedia={prepare:async()=>({asset:{mediaId:webcrypto.randomUUID(),name:'Pixel.png',type:'image/png',kind:'image',width:1,height:1,palette:[]},blob:new Blob([png],{type:'image/png'})})};
 const kit={version:1,name:'Course kit',assets:{bannerArt:{name:'Pixel.png',type:'image/png',data:png.toString('base64'),sha256:createHash('sha256').update(png).digest('hex')}},accent:'clay',font:'system',bannerSize:'standard',bannerFit:'contain',bannerPosition:'right',titlePlacement:'separate'};
 assert.equal((await source.request(message('kit',kit,'course-kit'))).ok,true);await page.store.load();
 const files=Files.create({store:page.store,indexedDB:sourceDB}),[saved]=await files.addFiles('10',[Object.assign(new Blob(['Course notes']),{name:'notes.txt'})]);await files.addLink('10','https://docs.google.com/document/d/notes');
 vm.runInContext(read('course-files.js'),page.env);source.env.fetch=async()=>{throw Error('Export must be local');};
 const backup=plain(await page.store.exportBackupWithPacks());assert.equal(backup.courseFileBytes.length,1);assert.equal(backup.courseFilesOmitted,0);assert.equal(backup.media.assets.length,1);assert.ok(backup.market.rows['course-kit']);
 const target=worker({indexedDB:indexedMemory(),saved:{'reserve:features':{preset:'lite',custom:['gpa']}}}),targetDB=fakeIndexedDB(),restored=litePage(target,{courseFilesIndexedDB:targetDB});vm.runInContext(read('course-files.js'),restored.env);await restored.store.load();
 await bounded(restored.store.importBackup(backup),'combined course-file restore',5000);
 const targetFiles=Files.create({store:restored.store,indexedDB:targetDB});assert.equal(await (await targetFiles.getFile('10',saved.id)).text(),'Course notes');assert.equal(targetFiles.list('10').length,2);assert.equal(target.data['reserve:features'].preset,'lite');assert.equal(target.media.kits.length,1);
 files.destroy();targetFiles.destroy();page.store.destroy();restored.store.destroy();
});

test('the same backup restored twice still leaves Undo the student’s own work',async()=>{
 const h=worker({indexedDB:indexedMemory()}),{env,store}=litePage(h,{courseFilesIndexedDB:require('./fake-indexeddb.cjs').fakeIndexedDB()});vm.runInContext(read('course-files.js'),env,{filename:'course-files.js'});
 const notes=()=>plain(Object.fromEntries(Object.entries(store.get().tasks).map(([id,task])=>[id,task.notes]))),restore=async backup=>{await store.saveRecovery(backup);await store.importBackup(backup);};
 await store.load();await store.update(d=>{d.tasks['1']={notes:'In the file'};});const file=JSON.stringify(await store.exportBackupWithPacks());
 await store.update(d=>{d.tasks['1'].notes='Mine since';d.tasks['2']={notes:'A week of work'};});const own=notes();
 await restore(file);assert.deepEqual(notes(),{1:'In the file'});
 // (the timer and the look are no work: the file chosen again after them still keeps the copy)
 await store.update(d=>{d.focus.minutes=45;d.settings.density='compact';});await restore(file);await restore(JSON.stringify({...JSON.parse(file),exportedAt:'2026-12-24T12:00:00.000Z'}));
 await restore(await store.readRecoveryBackup());assert.deepEqual(notes(),own,'Undo brings back what the student had');
 await restore(await store.readRecoveryBackup());assert.deepEqual(notes(),{1:'In the file'},'and a second Undo changes places, as ever');
 await restore(await store.readRecoveryBackup());assert.deepEqual(notes(),own);
 // work done since the restore is what the next restore keeps
 await restore(file);await store.update(d=>{d.tasks['3']={notes:'New work'};});await restore(file);await restore(await store.readRecoveryBackup());assert.deepEqual(notes(),{1:'In the file',3:'New work'});store.destroy();
});
test('Undo of a restore adds no second copy of a picture or a kit',{timeout:15000},async()=>{
 const h=worker({indexedDB:indexedMemory()}),{env,store}=litePage(h,{courseFilesIndexedDB:require('./fake-indexeddb.cjs').fakeIndexedDB()});vm.runInContext(read('course-files.js'),env,{filename:'course-files.js'});
 h.env.ReservePackMedia={prepare:async()=>({asset:{mediaId:webcrypto.randomUUID(),name:'Pixel.png',type:'image/png',kind:'image',width:1,height:1,palette:[]},blob:new Blob([png],{type:'image/png'})})};
 const kit={version:1,name:'One kit',assets:{bannerArt:{name:'Pixel.png',type:'image/png',data:png.toString('base64'),sha256:createHash('sha256').update(png).digest('hex')}},accent:'clay',font:'system',bannerSize:'standard',bannerFit:'contain',bannerPosition:'right',titlePlacement:'separate'};
 assert.equal((await h.request(message('kit',kit,'one-kit'))).ok,true);await store.load();const file=JSON.stringify(await store.exportBackupWithPacks()),before=JSON.stringify(plain(h.media.kits));
 await store.saveRecovery(file);await store.importBackup(file);
 for(let n=1;n<=3;n++){const copy=await store.readRecoveryBackup();await store.saveRecovery(copy);await bounded(store.importBackup(copy),'Undo '+n,5000);assert.equal(h.media.kits.length,1,'one kit after Undo '+n);assert.equal(h.media.media.length,1);}
 assert.equal(JSON.stringify(plain(h.media.kits)),before);store.destroy();
});

test('a restore of a file with a picture whose page was left, done again on the next page, still leaves Undo the student’s own work',{timeout:20000},async()=>{
 const kitOf=name=>({version:1,name,assets:{bannerArt:{name:'Pixel.png',type:'image/png',data:png.toString('base64'),sha256:createHash('sha256').update(png).digest('hex')}},accent:'clay',font:'system',bannerSize:'standard',bannerFit:'contain',bannerPosition:'right',titlePlacement:'separate'});
 const device=async(...kits)=>{const h=worker({indexedDB:indexedMemory()});h.env.ReservePackMedia={prepare:async()=>({asset:{mediaId:webcrypto.randomUUID(),name:'Pixel.png',type:'image/png',kind:'image',width:1,height:1,palette:[]},blob:new Blob([png],{type:'image/png'})})};for(const id of kits)assert.equal((await h.request(message('kit',kitOf('Kit '+id),id))).ok,true);return h;};
 const open=h=>{const page=litePage(h,{courseFilesIndexedDB:require('./fake-indexeddb.cjs').fakeIndexedDB()});vm.runInContext(read('course-files.js'),page.env,{filename:'course-files.js'});return page;};
 const names=store=>plain(store.get().customTasks.map(t=>t.name)),task=(id,name)=>({id:'local-'+id,name,courseId:'personal',dueAt:null,createdAt:null});
 for(const own of [[],['own-kit']]){
  const other=open(await device('from-file')).store;await other.load();await other.update(d=>{d.customTasks.push(task('file','In the file'));});const file=JSON.stringify(await other.exportBackupWithPacks());other.destroy();assert.equal(JSON.parse(file).media.kits.length,1);
  const h=await device(...own),first=open(h);await first.store.load();await first.store.update(d=>{d.customTasks.push(task('mine','My own work'));});
  // the worker does the whole of it, the page never hears of it
  let wrote;const done=new Promise(resolve=>{wrote=resolve;}),send=first.env.chrome.runtime.sendMessage;first.env.chrome.runtime.sendMessage=async request=>{const reply=await send(request);if(request.op!=='restore')return reply;wrote(reply);return new Promise(()=>{});};
  await first.store.saveRecovery(file);void first.store.importBackup(file);assert.equal((await bounded(done,'the worker’s part',8000)).ok,true);first.store.destroy();
  const {store}=open(h);await store.load();assert.deepEqual(names(store),['In the file']);
  await store.saveRecovery(file);await bounded(store.importBackup(file),'the second try',8000);const copy=await store.readRecoveryBackup();await store.saveRecovery(copy);await bounded(store.importBackup(copy),'Undo',8000);
  assert.deepEqual(names(store),['My own work'],own.length?'with an own picture on the device':'no picture on the device');store.destroy();
 }
});
