'use strict';
// A choice made in Make it yours under a scene is saved in a build whose Make it yours keeps no look of its own
// (no activeLook): the setting is saved as it is, and nothing is written to makeYourOwn.adjustments, which such a
// build's store refuses ("Invalid make-your-own pack references."). With a keeper present the look's layer is
// written as before.
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),{fixture}=require('./dashboard-heading-fixture.cjs');
const FILES=['workspace-arrange.js','customization-model.js','study-kind.js','pony-brain.js','pet-art.js','pets.js','settings-dock.js','customize-ui.js'];
function underScene(keeper){
 const h=fixture({setup({env,store}){
  for(const file of FILES.filter(file=>fs.existsSync('extension/'+file)))vm.runInContext(fs.readFileSync('extension/'+file,'utf8'),env,{filename:file});
  env.ReserveFeatures={enabled:id=>id!=='planner'};
  const data=store.get();data.pet||={name:'Biscuit'};data.settings.sceneTheme='maple';data.settings.font='system';
  const own={picker:()=>'',render:()=>'',create:()=>({state:{},destroy(){}})};
  if(keeper)own.activeLook=(state,s)=>({key:s.sceneTheme?'builtin:scene:'+s.sceneTheme:null,layer:s.makeYourOwn?.adjustments?.['builtin:scene:'+s.sceneTheme]||{}});
  env.ReserveMakeYourOwn=own;
  if(!keeper){
   // the store of a build without the keeper: makeYourOwn holds theme, pet and installed only
   const update=store.update;
   store.update=fn=>update(data=>{const next=structuredClone(data);fn(next);if(next.settings?.makeYourOwn&&Object.hasOwn(next.settings.makeYourOwn,'adjustments'))throw Error('Invalid make-your-own pack references.');fn(data);});
  }
 }});
 h.click('settings');
 return h;
}
async function chooseFont(h,value){
 const input=h.container.querySelector(`input[data-setting="font"][value="${value}"]`);assert.ok(input,'the '+value+' letters are offered');
 input.checked=true;h.container.events.get('change')({target:input});
 for(let i=0;i<8;i++)await new Promise(setImmediate);h.tick?.(1000);
}
const said=h=>(h.container.textContent||'').includes('Could not save');
test('under a scene, without a keeper of looks: a font change is saved and no adjustments are written',async t=>{
 const h=underScene(false);t.after(()=>h.dashboard.destroy());
 await chooseFont(h,'serif');
 const s=h.store.get().settings;
 assert.equal(s.font,'serif','the font is saved');
 assert.equal(Object.hasOwn(s.makeYourOwn||{},'adjustments'),false,'no adjustments key');
 assert.equal(said(h),false,'no "Could not save"');
});
// (an accent under a scene, or Dark under a theme pack with light colours only, is not offered in Make it yours without a
//  keeper of looks; asked for anyway, as Biscuit can ask, nothing is written and the answer says it was not done)
function asked({scene='',theme=null}){
 let host=null;
 const h=fixture({setup({env,store}){
  for(const file of ['workspace-arrange.js','customization-model.js','customize-ui.js'])vm.runInContext(fs.readFileSync('extension/'+file,'utf8'),env,{filename:file});
  env.ReserveFeatures={enabled:()=>true};
  const data=store.get();data.settings.sceneTheme=scene;if(theme)data.settings.makeYourOwn={installed:{[theme.id]:theme},theme,pet:null};
  env.ReserveMakeYourOwn={picker:()=>'',render:()=>'',create:()=>({state:{theme},action:async()=>undefined,destroy(){}})};
  env.ReserveWidgets={create:options=>{host=options;return new Proxy({},{get:()=>()=>''});}};
 }});
 return {h,host};
}
test('under a scene, without a keeper of looks: an accent asked for writes nothing and is answered as not done',async t=>{
 const {h,host}=asked({scene:'maple'});t.after(()=>h.dashboard.destroy());
 const answer=await host.appearance({key:'accent',value:'forest'});
 assert.equal(answer?.ok,false,'not done');assert.match(answer.message,/keeps its own accent/);
 const s=h.store.get().settings;
 assert.equal(s.accent,undefined,'no accent written');assert.equal(Object.hasOwn(s.makeYourOwn||{},'adjustments'),false,'no adjustments key');
});
test('a theme pack with light colours only, without a keeper of looks: Dark asked for writes nothing and is answered as not done',async t=>{
 const theme={id:'local-theme',kind:'theme',name:'Sample paper',colors:{light:{bg:'#fbf7ef',accent:'#2f7185'}}};
 const {h,host}=asked({theme});t.after(()=>h.dashboard.destroy());
 const answer=await host.appearance({key:'theme',value:'dark'});
 assert.equal(answer,false,'not done');
 const s=h.store.get().settings;
 assert.equal(s.theme,'light','the theme stays');assert.equal(Object.hasOwn(s.makeYourOwn||{},'adjustments'),false,'no adjustments key');
});
// (the one branch that still asks Make it yours to adjust a look, pinned as the published version had it: Light or Dark
//  asked for under a made theme with no colours for that mode asks for 'adjust' on the theme's own key with the mode's
//  plain colours; this build's Make it yours takes no 'adjust', so nothing is written and the ask answers false)
test('a theme pack with light colours only, without a keeper of looks: Dark asked for asks once for adjust, as published, and answers false',async t=>{
 const theme={id:'local-theme',kind:'theme',name:'Sample paper',colors:{light:{bg:'#fbf7ef',accent:'#2f7185'}}},calls=[];let host=null;
 const h=fixture({setup({env,store}){
  for(const file of ['workspace-arrange.js','customization-model.js','customize-ui.js'])vm.runInContext(fs.readFileSync('extension/'+file,'utf8'),env,{filename:file});
  env.ReserveFeatures={enabled:()=>true};
  store.get().settings.makeYourOwn={installed:{[theme.id]:theme},theme,pet:null};
  env.ReserveMakeYourOwn={picker:()=>'',render:()=>'',create:()=>({state:{theme},action:async(...args)=>{calls.push(structuredClone(args));},destroy(){}})};
  env.ReserveWidgets={create:options=>{host=options;return new Proxy({},{get:()=>()=>''});}};
 }});
 t.after(()=>h.dashboard.destroy());
 for(let i=0;i<8;i++)await new Promise(setImmediate);
 const before=JSON.stringify(h.store.get().settings);
 const answer=await host.appearance({key:'theme',value:'dark'});
 assert.equal(answer,false,'answered false');
 assert.deepEqual(calls,[['adjust','pack:local-theme',{patch:{colors:{dark:{bg:'#1f1e1d',accent:'#E08A6A'}}}}]],'one ask, for adjust');
 assert.equal(JSON.stringify(h.store.get().settings),before,'nothing written');
});
test('this build\'s Make it yours takes no adjust: nothing is written and nothing is said',async()=>{
 const writes=[],data={settings:{makeYourOwn:{installed:{},theme:null,pet:null}}};
 const store={get:()=>data,update:async fn=>{writes.push(fn);fn(data);},subscribe:()=>()=>{}};
 const env=vm.createContext({structuredClone,console,Promise,ReservePacks:{readLocal:async()=>({})}});env.root=env;env.globalThis=env;
 vm.runInContext(fs.readFileSync('extension/make-your-own.js','utf8'),env,{filename:'make-your-own.js'});
 const own=env.ReserveMakeYourOwn.create({store});
 const result=await own.action('adjust','pack:local-theme',{patch:{colors:{dark:{bg:'#1f1e1d',accent:'#E08A6A'}}}});
 assert.equal(result,undefined);assert.equal(writes.length,0,'no write');
 assert.equal(Object.hasOwn(data.settings.makeYourOwn,'adjustments'),false,'no adjustments key');
 assert.equal(own.state.status,'','nothing said');assert.equal(own.state.busy,false,'not left busy');
});
test('under a scene, with a keeper of looks: the font is saved and the look stops using its own title font',async t=>{
 const h=underScene(true);t.after(()=>h.dashboard.destroy());
 await chooseFont(h,'serif');
 const s=h.store.get().settings;
 assert.equal(s.font,'serif','the font is saved');
 assert.equal(s.makeYourOwn?.adjustments?.['builtin:scene:maple']?.parts?.title,false,'the layer is written as before');
});
