'use strict';
// A file dialog can outlast the view of the page: with another window over it, or the dialog itself as large as the window, the
// browser calls the page hidden. The panel comes down and the account is checked again on the way back; the file that was
// picked meanwhile is taken in then, from the box the dialog was opened from, instead of being dropped without a word.
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),{fixture}=require('./dashboard-heading-fixture.cjs');
function page(t){
 const seen=[];
 const h=fixture({setup({env,store}){
  for(const file of ['workspace-arrange.js','customization-model.js','study-kind.js','pony-brain.js','pet-art.js','pets.js','settings-dock.js','customize-ui.js'])vm.runInContext(fs.readFileSync('extension/'+file,'utf8'),env,{filename:file});
  env.ReserveFeatures={enabled:id=>id!=='planner'};env.ReserveMakeYourOwn=undefined;const data=store.get();data.pet||={name:'Biscuit'};
  env.ReserveStorage={validateBackup:source=>{seen.push(source);return {settings:{},tasks:{one:{}},customTasks:[]};}};
 }});
 t.after(()=>h.dashboard.destroy());
 const settle=async()=>{for(let i=0;i<3;i++){for(let n=0;n<8;n++)await new Promise(setImmediate);h.tick(100);}};
 const box=()=>h.container.querySelector('[data-rd-field="preferences-backup"]'),text=()=>h.container.textContent;
 // what a browser does with a picked file: the event at the box, then at everything it still stands in
 const pick=field=>{let on=true;field.files=[{size:20,text:async()=>'{"format":"reserve-backup"}'}];const event={target:field,stopPropagation(){on=false;}};field.events.get('change')?.(event);if(on&&h.container.contains(field))h.container.events.get('change')(event);};
 const open=async()=>{h.click('settings');await settle();h.container.querySelector('[data-rd-action="customize-tab"][data-value="settings"]').click();await settle();const field=box();field.click();return field;};
 return {h,seen,settle,box,text,pick,open};
}
test('a backup picked while the window is covered is reviewed once the account is checked',async t=>{
 const {h,seen,settle,text,pick,open}=page(t),field=await open();
 h.dashboard.closePersonalFiles();await settle();pick(field);await settle();assert.equal(seen.length,0,'nothing is read before the account is checked');
 h.dashboard.resumePersonalFiles();await settle();assert.equal(seen.length,1);assert.match(text(),/Review your backup/);
});
test('a backup picked once the window is back is reviewed, though the panel was drawn again meanwhile',async t=>{
 const {h,seen,settle,text,pick,open}=page(t),field=await open();
 h.dashboard.closePersonalFiles();await settle();h.dashboard.resumePersonalFiles();await settle();
 pick(field);await settle();assert.equal(seen.length,1);assert.match(text(),/Review your backup/);
});
test('a backup picked with the window in view is read once, as ever; one picked on a page that was let go is not read',async t=>{
 const {h,seen,settle,text,pick,open}=page(t),field=await open();
 pick(field);await settle();assert.equal(seen.length,1);assert.match(text(),/Review your backup/);
 h.dashboard.closePersonalFiles();await settle();pick(field);h.dashboard.closePersonalFiles({forget:true});h.dashboard.resumePersonalFiles();await settle();assert.equal(seen.length,1);
});
