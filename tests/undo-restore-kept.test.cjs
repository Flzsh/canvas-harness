'use strict';
// Undo last restore changes places with the copy it brings back. Until the student's own work is really back, the kept copy
// is the only one there is. A restore can fail before the account is written or after it, so the kept copy follows what the
// account holds: nothing the student made may end up in neither.
const {test}=require('node:test'),assert=require('node:assert/strict');
globalThis.ReserveSite=require('../extension/site.js');
const S=require('../extension/storage.js'),origin='https://school.instructure.com',KEY='reserve:v1:'+origin+':9';
const task=name=>({id:'local-'+name.length,name,courseId:'personal',dueAt:null,createdAt:null}),names=data=>data.customTasks.map(row=>row.name).join(',');
async function restored(t,compareWrite){
 const kept=new Map();
 const adapter={read:async key=>{const value=kept.get(key);return value===undefined?undefined:structuredClone(value);},write:async(key,value)=>{if(adapter.full?.test(key))throw Error('The disk is full.');kept.set(key,structuredClone(value));},subscribe:()=>()=>{}};
 if(compareWrite)adapter.compareWrite=(...args)=>compareWrite(kept,...args);
 const store=S.createStore({accountId:'9',origin,adapter,courseFilesIndexedDB:null});t.after(()=>store.destroy());await store.load();
 await store.update(data=>{data.customTasks.push(task('My own work'));});
 const file=structuredClone(await store.exportBackupWithPacks());file.data.customTasks=[task('From the file, long ago')];
 await store.saveRecovery(file);await store.importBackup(file);
 const copy=async()=>names((await store.readRecoveryBackup()).data);
 assert.equal(names(store.get()),'From the file, long ago');assert.equal(await copy(),'My own work');
 return {store,copy,adapter,undo:async()=>{const back=await store.readRecoveryBackup();await store.saveRecovery(back);return back;}};
}
test('Undo brings the own work back and keeps what it took away; a second Undo changes them again',async t=>{
 const {store,copy,undo}=await restored(t);
 await store.importBackup(await undo());assert.equal(names(store.get()),'My own work');assert.equal(await copy(),'From the file, long ago');
 await store.importBackup(await undo());assert.equal(names(store.get()),'From the file, long ago');assert.equal(await copy(),'My own work');
});
test('an Undo cut short after its first step: the own work is still the kept copy',async t=>{
 const {store,copy,undo}=await restored(t);await undo();
 assert.equal(names(store.get()),'From the file, long ago');assert.equal(await copy(),'My own work');
 await store.importBackup(await undo());assert.equal(names(store.get()),'My own work');
});
test('an Undo refused because another tab saved in that moment: pressed again, it brings the own work back',async t=>{
 let clash=0;
 const {store,copy,undo}=await restored(t,async(kept,key,value,before)=>{
  if(clash&&key===KEY){clash--;const now=kept.get(key);kept.set(key,{...structuredClone(now),focus:{...now.focus,sessions:(now.focus?.sessions||0)+1}});}
  if(JSON.stringify(kept.get(key)??null)!==JSON.stringify(before??null))throw Object.assign(Error('Account changed. Try again.'),{code:'storage-conflict'});
  kept.set(key,structuredClone(value));
 });
 const back=await undo();clash=1;await assert.rejects(store.importBackup(back),/Account changed/);assert.equal(await copy(),'My own work');
 await store.importBackup(await undo());assert.equal(names(store.get()),'My own work');assert.equal(await copy(),'From the file, long ago');
});
// how the other tab's work, or a lost answer, comes in between: the write of the account itself
const between=(plan)=>async(kept,key,value,before)=>{
 const act=key===KEY?plan.act:'';if(act)plan.act='';
 if(act==='refused')throw Error('Backup is refused.');
 if(act==='other tab'){const now=structuredClone(kept.get(key));now.tasks={...now.tasks,'77':{notes:'Typed in another tab'}};kept.set(key,now);}
 if(JSON.stringify(kept.get(key)??null)!==JSON.stringify(before??null))throw Object.assign(Error('Account changed. Try again.'),{code:'storage-conflict'});
 kept.set(key,structuredClone(value));if(act==='answer lost')throw Error('The message channel closed.');
};
async function another(t,plan){
 const page=await restored(t,between(plan)),{store}=page;await store.update(data=>{data.customTasks.push(task('Added since'));});
 const file=structuredClone(await store.exportBackupWithPacks());file.data.customTasks=[task('From another file')];await store.saveRecovery(file);
 assert.equal(await page.copy(),'From the file, long ago,Added since');return {...page,file};
}
for(const act of ['refused','other tab'])test('another file, and nothing came of it ('+act+'): Undo still gives the own work back, not what the file before it brought',async t=>{
 const plan={},{store,copy,undo,file}=await another(t,plan);plan.act=act;await assert.rejects(store.importBackup(file));
 await store.sync();assert.equal(names(store.get()),'From the file, long ago,Added since');assert.equal(await copy(),'My own work');
 await store.importBackup(await undo());assert.equal(names(store.get()),'My own work');
});
test('another file that was written, but the answer was lost: the newest work is the kept copy',async t=>{
 const plan={},{store,copy,file}=await another(t,plan);plan.act='answer lost';await assert.rejects(store.importBackup(file),/channel closed/);
 await store.sync();assert.equal(names(store.get()),'From another file');assert.equal(await copy(),'From the file, long ago,Added since');
});
test('another file whose answer was lost, restored once more: the newest work is still the kept copy, not what the first try brought',async t=>{
 const plan={},{store,copy,undo,file}=await another(t,plan);plan.act='answer lost';await assert.rejects(store.importBackup(file),/channel closed/);
 for(let again=0;again<2;again++){await store.saveRecovery(file);await store.importBackup(file);assert.equal(await copy(),'From the file, long ago,Added since');}
 await store.importBackup(await undo());assert.equal(names(store.get()),'From the file, long ago,Added since');assert.equal(await copy(),'From another file');
});
test('a refused file is no work that was brought: what the student makes afterwards is kept, even where it is just what that file held',async t=>{
 const plan={},{store,copy,file}=await another(t,plan);plan.act='refused';await assert.rejects(store.importBackup(file));
 await store.update(data=>{data.customTasks=[task('From another file')];});const next=structuredClone(file);next.data.customTasks=[task('A third file')];
 await store.saveRecovery(next);await store.importBackup(next);assert.equal(await copy(),'From another file');
});
test('another file that goes through: what it replaced is kept, as before',async t=>{
 const {store,copy,file}=await another(t,{});await store.importBackup(file);assert.equal(names(store.get()),'From another file');assert.equal(await copy(),'From the file, long ago,Added since');
});
test('an Undo that was written, but the answer was lost: it still changed places with the newest work',async t=>{
 const plan={},{store,copy,undo}=await restored(t,between(plan));await store.update(data=>{data.customTasks.push(task('Added since'));});
 const back=await undo();plan.act='answer lost';await assert.rejects(store.importBackup(back),/channel closed/);
 await store.sync();assert.equal(names(store.get()),'My own work');assert.equal(await copy(),'From the file, long ago,Added since');
});
test('the copy to change places with cannot be saved: the own work is back all the same, and stays kept',async t=>{
 const {store,copy,adapter,undo}=await restored(t);const back=await undo();adapter.full=/:recovery$/;
 await store.importBackup(back);assert.equal(names(store.get()),'My own work');adapter.full=null;assert.equal(await copy(),'My own work');
});
