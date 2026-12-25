'use strict';
// Settings: the computer's own time zone in the list, and Undo after Reset appearance.
const {test}=require('node:test'),assert=require('node:assert/strict'),D=require('../extension/settings-dock.js'),S=require('../extension/storage.js');
const owner={origin:'https://school.instructure.com',accountId:'7'},copy=v=>structuredClone(v),defer=()=>{let resolve;const promise=new Promise(r=>resolve=r);return {promise,resolve};};
function fixture(t){
 let data=S.validateBackup({format:'reserve-backup',version:1,data:{}}),recovery=null;const calls=[],downloads=[],changes=[];data.tasks['17']={notes:'Keep me'};data.toolbox.scratchpad='Old writing';
 const envelope=()=>({format:'reserve-backup',version:1,owner,data:copy(data)}),store={owner,get:()=>copy(data),update:async fn=>{calls.push('update');fn(data);},exportBackupWithPacks:async()=>{calls.push('export');return envelope();},saveRecovery:async()=>{calls.push('recovery');recovery=envelope();},readRecoveryBackup:async()=>recovery,importBackup:async backup=>{calls.push('import');data=S.validateBackup(backup,owner);}};
 const controller=D.createPreferences({store,flush:async()=>{calls.push('flush');return [];},download:(value,name)=>downloads.push({value,name}),onChange:()=>changes.push(true)});t.after(()=>controller.destroy());
 return {controller,store,calls,downloads,changes,envelope,get data(){return data;}};
}
test('the computer’s own time zone stays in the list when another one is chosen',()=>{
 const had=process.env.TZ,pane=timeZone=>[...D.preferencesPane({customizeTab:'settings',s:{timeZone},personal:{},preferences:{}}).match(/preferences-timezone[\s\S]*?<\/select>/)[0].matchAll(/<option value="([^"]+)"( selected)?/g)].map(m=>m[1]+(m[2]?' *':''));
 try{process.env.TZ='America/Phoenix';for(const [zone,own] of [['America/Phoenix','America/Phoenix *'],['America/Denver','America/Phoenix'],['Asia/Tokyo','America/Phoenix']]){const list=pane(zone);assert.equal(list.filter(x=>x===own).length,1,zone);assert.ok(list.includes(zone+' *'),zone);}
  process.env.TZ='America/Chicago';assert.equal(pane('America/Denver').filter(x=>x.startsWith('America/Chicago')).length,1,'one that is in the list already stands once');}
 finally{if(had===undefined)delete process.env.TZ;else process.env.TZ=had;}
});
test('Reset appearance can be undone: the look on the way it was chosen, each choice that still stands, the later ones kept',async t=>{
 const f=fixture(t),before=globalThis.ReservePacks,calls=[],mine={theme:'dark',accent:'#123abc',density:'compact',font:'serif',sceneTheme:'maple',pageTint:'sky',surfaceStyle:'clean',textSize:'large',readingFont:'easy',courseCardStyle:'minimal',panelFrame:'none',bannerSize:'large',nightArt:40};
 // (as packs.js does: putting a look on may also set the light or dark of the page and the artwork at night)
 globalThis.ReservePacks={useInstalled:async(id,{store})=>{calls.push(id);if(id==='gone:pack')throw Error('Unknown pack.');await store.update(data=>{data.settings.sceneTheme=id.startsWith('builtin:scene:')?id.slice(14):'';if(id!=='builtin:theme'){data.settings.nightArt=0;data.settings.theme='light';}});}};
 try{
  let look='builtin:scene:maple';const c=D.createPreferences({store:f.store,look:()=>look,flush:async()=>[]});t.after(()=>c.destroy());
  await f.store.update(data=>{Object.assign(data.settings,mine);});const read=()=>Object.fromEntries(Object.keys(mine).map(key=>[key,f.data.settings[key]])),pane=()=>D.preferencesPane({customizeTab:'settings',s:f.data.settings,personal:f.data,preferences:c.state}),undo=/data-rd-action="preferences-undo-appearance">Undo</;
  assert.doesNotMatch(pane(),undo);assert.equal(await c.action('undo-appearance'),true);assert.deepEqual(read(),mine);
  await c.action('reset-appearance');assert.equal(f.data.settings.accent,'clay');assert.equal(f.data.settings.sceneTheme,'');assert.match(pane(),undo);
  await c.action('undo-appearance');assert.deepEqual(read(),mine);assert.deepEqual(calls,['builtin:theme','builtin:scene:maple']);assert.doesNotMatch(pane(),undo);assert.equal(c.state.status,'');
  // chosen since: kept, and the scene chosen since is not taken off again
  await c.action('reset-appearance');await f.store.update(data=>{data.settings.accent='forest';data.settings.sceneTheme='sea';});await c.action('undo-appearance');
  assert.deepEqual(read(),{...mine,accent:'forest',sceneTheme:'sea'});assert.equal(calls.length,3);
  // a look that is no longer there: the rest still comes back
  look='gone:pack';await c.action('reset-appearance');await c.action('undo-appearance');assert.deepEqual(read(),{...mine,accent:'forest',sceneTheme:''});
  // without a change there is nothing to undo, and an earlier Undo stays
  await c.action('reset-appearance');const kept=c.state.appearance.length;await c.action('reset-appearance');assert.equal(c.state.appearance.length,kept);
 }finally{globalThis.ReservePacks=before;}
});
test('Reset appearance and its Undo without a pack keeper: the scene, or the theme that was added, comes back by itself',async t=>{
 const before=globalThis.ReservePacks;delete globalThis.ReservePacks;
 try{for(const look of [{sceneTheme:'maple'},{sceneTheme:'',makeYourOwn:{theme:{id:'my-paper',name:'My paper'},pet:null,installed:{}}}]){
  const f=fixture(t),read=()=>({scene:f.data.settings.sceneTheme,own:f.data.settings.makeYourOwn?.theme??null,accent:f.data.settings.accent});
  await f.store.update(data=>{Object.assign(data.settings,structuredClone(look),{accent:'forest'});});const was=read();
  await f.controller.action('reset-appearance');assert.deepEqual(read(),{scene:'',own:null,accent:'clay'});
  await f.controller.action('undo-appearance');assert.deepEqual(read(),was);
 }}finally{if(before!==undefined)globalThis.ReservePacks=before;}
});
