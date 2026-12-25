'use strict';
// Restore workspace: what the student confirmed is done, whatever they press next. The copy for Undo is saved first; Done, or
// another tab of the browser, in that moment gave the restore up without a word. Another account still stops it.
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),{fixture}=require('./dashboard-heading-fixture.cjs');
function page(t){
 const restored=[];let saved;
 const h=fixture({setup({env,store}){
  for(const file of ['workspace-arrange.js','customization-model.js','study-kind.js','pony-brain.js','pet-art.js','pets.js','settings-dock.js','customize-ui.js'])vm.runInContext(fs.readFileSync('extension/'+file,'utf8'),env,{filename:file});
  env.ReserveFeatures={enabled:id=>id!=='planner'};env.ReserveMakeYourOwn=undefined;const data=store.get();data.pet||={name:'Biscuit'};
  env.ReserveStorage={validateBackup:()=>({settings:{},tasks:{one:{}},customTasks:[]})};
  store.saveRecovery=()=>new Promise(done=>{saved=done;});store.importBackup=async file=>{restored.push(file);};
 }});
 t.after(()=>h.dashboard.destroy());
 const settle=async()=>{for(let i=0;i<3;i++){for(let n=0;n<8;n++)await new Promise(setImmediate);h.tick(100);}};
 const press=name=>h.container.querySelector('[data-rd-action="'+name+'"]').click(),text=()=>h.container.textContent;
 const settings=async()=>{h.click('settings');await settle();h.container.querySelector('[data-rd-action="customize-tab"][data-value="settings"]').click();await settle();};
 // the file is reviewed, Restore workspace is pressed, and the copy for Undo is still being saved
 const confirmed=async()=>{
  await settings();const field=h.container.querySelector('[data-rd-field="preferences-backup"]');field.files=[{size:20,text:async()=>'{"format":"reserve-backup"}'}];
  h.container.events.get('change')({target:field,stopPropagation(){}});await settle();assert.match(text(),/Review your backup/);
  press('preferences-confirm-import');await settle();assert.equal(typeof saved,'function');assert.equal(restored.length,0);
 };
 return {h,restored,settle,press,text,settings,confirmed,finish:async()=>{saved();await settle();}};
}
test('Done right after Restore workspace: the restore is finished, and the group says so',async t=>{
 const {restored,settle,press,text,settings,confirmed,finish}=page(t);await confirmed();
 press('settings-close');await settle();await finish();assert.equal(restored.length,1);
 await settings();assert.match(text(),/Workspace restored\. Undo last restore is available here\./);assert.doesNotMatch(text(),/Review your backup/);
});
test('another tab in front right after Restore workspace: the same',async t=>{
 const {h,restored,settle,text,confirmed,finish}=page(t);await confirmed();
 h.dashboard.closePersonalFiles();await settle();await finish();h.dashboard.resumePersonalFiles();await settle();
 assert.equal(restored.length,1);assert.match(text(),/Workspace restored\. Undo last restore is available here\./);
});
test('another account, or a page that is gone: nothing is restored',async t=>{
 const one=page(t);await one.confirmed();one.h.dashboard.closePersonalFiles({forget:true});await one.finish();assert.equal(one.restored.length,0);
 const two=page(t);await two.confirmed();two.h.dashboard.destroy();await two.finish();assert.equal(two.restored.length,0);
});
test('a review that was not confirmed is still put away with the panel',async t=>{
 const {h,restored,settle,press,text,settings}=page(t);await settings();const field=h.container.querySelector('[data-rd-field="preferences-backup"]');
 field.files=[{size:20,text:async()=>'{"format":"reserve-backup"}'}];h.container.events.get('change')({target:field,stopPropagation(){}});await settle();assert.match(text(),/Review your backup/);
 press('settings-close');await settle();await settings();assert.doesNotMatch(text(),/Review your backup/);assert.equal(restored.length,0);
});
