'use strict';
// The kits in Make it yours are read again after a restore and each time the panel opens: a kit that came back, or one saved in
// another window, is listed without a reload.
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),{fixture}=require('./dashboard-heading-fixture.cjs');
const kit=(id,name)=>({id,name,appearance:{},accent:'clay',font:'system',bannerSize:'standard'});
const settle=async h=>{for(let i=0;i<3;i++){for(let n=0;n<8;n++)await new Promise(setImmediate);h.tick(100);}};
function page(){
 const box={kits:[]};
 const h=fixture({setup({env,store}){
  for(const file of ['workspace-arrange.js','customization-model.js','study-kind.js','pony-brain.js','pet-art.js','pets.js','settings-dock.js','customize-ui.js'])vm.runInContext(fs.readFileSync('extension/'+file,'utf8'),env,{filename:file});
  env.ReserveFeatures={enabled:id=>id!=='planner'};env.ReserveMakeYourOwn=undefined;const data=store.get();data.pet||={name:'Biscuit'};
  store.owner={origin:'https://school.instructure.com',accountId:'1'};
  env.ReserveMedia={createStore:()=>({listKits:async()=>box.kits,close(){}}),referenced:()=>new Set(),createController:()=>({sync(){},destroy(){}})};env.ReserveCustomKits={};
  env.ReserveStorage={validateBackup:()=>({settings:{},tasks:{},customTasks:[]})};
  store.saveRecovery=async()=>{};store.importBackup=async()=>{box.kits=[kit('kit-1','Autumn desk')];await store.update(async d=>{d.settings.density='compact';});};
 }});
 const tab=name=>h.container.querySelector('[data-rd-action="customize-tab"][data-value="'+name+'"]').click(),listed=()=>h.container.querySelector('.ch-kit-list')?.textContent||'';
 return {h,box,tab,listed};
}
test('a kit that a restore brings back is listed on the page as it stands',async t=>{
 const {h,tab,listed}=page();t.after(()=>h.dashboard.destroy());
 h.click('settings');await settle(h);tab('courses');assert.doesNotMatch(listed(),/Autumn desk/);
 tab('settings');const field=h.container.querySelector('[data-rd-field="preferences-backup"]');field.files=[{size:20,text:async()=>'{"format":"reserve-backup"}'}];
 h.container.events.get('change')({target:field});await settle(h);
 h.click('preferences-confirm-import');await settle(h);
 assert.match(h.container.querySelector('[data-pane="settings"]')?.textContent||h.container.textContent,/Workspace restored/);
 tab('courses');assert.match(listed(),/Autumn desk/);
});
test('a kit saved in another window is listed when the panel is opened again',async t=>{
 const {h,box,tab,listed}=page();t.after(()=>h.dashboard.destroy());
 h.click('settings');await settle(h);tab('courses');assert.doesNotMatch(listed(),/From the other window/);
 h.click('settings');await settle(h);box.kits=[kit('kit-2','From the other window')];
 h.click('settings');await settle(h);tab('courses');assert.match(listed(),/From the other window/);
});
