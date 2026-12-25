'use strict';
// A name typed in Make it yours stays while the page redraws (another window, new work from Canvas) and is saved when the field is left.
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),{fixture}=require('./dashboard-heading-fixture.cjs');
const settle=async h=>{for(let i=0;i<5;i++)await new Promise(setImmediate);h.tick(1000);};
function companion(){
 const h=fixture({setup({env,store}){
  for(const file of ['workspace-arrange.js','customization-model.js','study-kind.js','pony-brain.js','pet-art.js','pets.js','settings-dock.js','customize-ui.js'])vm.runInContext(fs.readFileSync('extension/'+file,'utf8'),env,{filename:file});
  env.ReserveFeatures={enabled:id=>id!=='planner'};
  const data=store.get();data.pet||={name:'Biscuit'};
  env.ReserveMakeYourOwn={activeLook:()=>({key:null,layer:{}}),picker:()=>'',render:()=>'',create:()=>({state:{},destroy(){}})};
 }});
 h.click('settings');h.container.querySelector('[data-rd-action="customize-tab"][data-value="pet"]').click();
 const field=()=>h.container.querySelector('input[data-rd-field="pet"][data-key="name"]');
 const type=text=>{const f=field();f.focus();f.value=text;h.container.events.get('input')({target:f});};
 const elsewhere=()=>h.store.update(async data=>{data.settings.coursePrefs={...data.settings.coursePrefs,20:{name:'Seen in the other window '+Math.random()}};});
 return {h,field,type,elsewhere};
}
test('a half-typed companion name stays when the page redraws',async t=>{
 const {h,field,type,elsewhere}=companion();t.after(()=>h.dashboard.destroy());
 type('Clov');await elsewhere();await settle(h);
 assert.equal(field().value,'Clov','what is typed stays');
 type('Clover');h.container.events.get('change')({target:field()});await settle(h);
 assert.equal(h.store.get().pet.name,'Clover','saved when the field is left');assert.equal(field().value,'Clover');
});
test('a name that nobody is typing follows a change made in another window',async t=>{
 const {h,field,type,elsewhere}=companion();t.after(()=>h.dashboard.destroy());
 type('Clover');h.container.events.get('change')({target:field()});await settle(h);
 await h.store.update(async data=>{data.pet.name='Maple';});await settle(h);
 assert.equal(field().value,'Maple');
 await elsewhere();await settle(h);assert.equal(field().value,'Maple');
});
