'use strict';
// Make it yours in a build whose Make it yours keeps no look of its own (no activeLook): a control that could only write
// into a look's own layer is not offered (the parts a scene lends and its Reset, the scene's own motion, the colours
// under a scene, a mode a theme pack has no colours for, the outline of modules the look frames itself, a pack
// companion's name and poses). With a keeper of looks each is offered as before; with no scene they are as before.
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),{fixture}=require('./dashboard-heading-fixture.cjs');
const FILES=['workspace-arrange.js','customization-model.js','study-kind.js','pony-brain.js','pet-art.js','pets.js','settings-dock.js','customize-ui.js'];
const PET={id:'local-pet',kind:'pet',name:'Sample pony'},THEME={id:'local-theme',kind:'theme',name:'Sample paper'};
function open({scene='',keeper=false,theme=null,pet=false}={}){
 const h=fixture({setup({env,store}){
  for(const file of FILES.filter(file=>fs.existsSync('extension/'+file)))vm.runInContext(fs.readFileSync('extension/'+file,'utf8'),env,{filename:file});
  env.ReserveFeatures={enabled:()=>true};
  const data=store.get();data.pet||={name:'Biscuit'};data.settings.sceneTheme=scene;
  const own={installed:{},theme:null,pet:null};
  if(theme){own.installed[THEME.id]=THEME;own.theme=THEME;}
  if(pet){own.installed[PET.id]=PET;own.pet=PET;}
  data.settings.makeYourOwn=own;
  const make={picker:()=>'',render:()=>'',create:()=>({state:{theme:theme||null,pet:null},destroy(){}})};
  if(keeper)make.activeLook=(state,s)=>{const key=!s.sceneTheme&&s.makeYourOwn?.theme?.id?'pack:'+s.makeYourOwn.theme.id:s.sceneTheme?'builtin:scene:'+s.sceneTheme:null;return {key,layer:{}};};
  env.ReserveMakeYourOwn=make;
 }});
 h.click('settings');
 return h;
}
function tab(h,value){
 const target=h.container.querySelector(`[data-rd-action="customize-tab"][data-value="${value}"]`);assert.ok(target,'the '+value+' tab');
 h.container.events.get('click')({detail:1,target,preventDefault(){}});
}
const all=(h,selector)=>h.container.querySelectorAll(selector).length;
const OUTLINE='[role="radiogroup"][aria-label="Module outline"]';
for(const keeper of [false,true])test(`under a scene, ${keeper?'with':'without'} a keeper of looks: the parts, Reset, the scene's motion, its colours and the outline are ${keeper?'':'not '}offered`,t=>{
 const h=open({scene:'maple',keeper});t.after(()=>h.dashboard.destroy());
 tab(h,'look');
 assert.equal(all(h,'[data-rd-action="accent"]'),keeper?6:0,'the six accents');
 assert.equal(all(h,'input[data-rd-field="make-color"][data-color="accent"]'),keeper?2:0,'the accent colour boxes');
 assert.equal(all(h,'input[data-rd-field="make-color"][data-color="bg"]'),keeper?2:0,'Page color');
 assert.equal(all(h,'select[data-rd-field="make-motion"]'),keeper?1:0,'the scene\'s own motion');
 assert.equal(all(h,OUTLINE),keeper?1:0,'Module outline');
 assert.equal(all(h,'input[data-setting="theme"]'),2,'Light and Dark: a scene has both');
 tab(h,'scenes');
 assert.equal(all(h,'input[data-rd-field="make-part"]'),keeper?7:0,'the seven parts');
 assert.equal(all(h,'[data-rd-action="make-reset"]'),keeper?1:0,'Reset to how it came');
});
test('with no scene and no keeper of looks: the accents, Page color and the outline are offered as before',t=>{
 const h=open({});t.after(()=>h.dashboard.destroy());
 tab(h,'look');
 assert.equal(all(h,'[data-rd-action="accent"]'),6);
 assert.equal(all(h,'input[data-setting="pageTint"]'),8,'Page color');
 assert.equal(all(h,OUTLINE),1);
 assert.equal(all(h,'input[data-setting="theme"]'),2);
});
for(const keeper of [false,true])test(`a theme pack with light colours only, ${keeper?'with':'without'} a keeper of looks: ${keeper?'Light and Dark':'only Light'}, and the accents ${keeper?'':'not '}offered`,t=>{
 const h=open({theme:{...THEME,colors:{light:{bg:'#fbf7ef',accent:'#2f7185'}}},keeper});t.after(()=>h.dashboard.destroy());
 tab(h,'look');
 assert.deepEqual(h.container.querySelectorAll('input[data-setting="theme"]').map(x=>x.value),keeper?['light','dark']:['light']);
 assert.equal(all(h,'[data-rd-action="accent"]'),keeper?6:0);
 assert.equal(all(h,OUTLINE),1,'a pack with no module frame of its own leaves the outline offered');
});
test('a theme pack that frames the modules itself, without a keeper of looks: the outline is not offered',t=>{
 const h=open({theme:{...THEME,colors:{light:{bg:'#fbf7ef',accent:'#2f7185'}},frames:{panel:{asset:'frame'}}}});t.after(()=>h.dashboard.destroy());
 tab(h,'look');
 assert.equal(all(h,OUTLINE),0);
});
for(const keeper of [false,true])test(`a pack companion, ${keeper?'with':'without'} a keeper of looks: its name ${keeper?'is a field':'is plain text, no field'}`,t=>{
 const h=open({pet:true,keeper});t.after(()=>h.dashboard.destroy());
 tab(h,'pet');
 assert.equal(all(h,'input[data-rd-field="pet"][data-key="name"]'),keeper?1:0,'the name field');
 if(!keeper)assert.equal(h.container.querySelector('.cz-pet-name strong')?.textContent,'Sample pony','the pack\'s name, as text');
});
test('the built-in companion keeps its name field without a keeper of looks',t=>{
 const h=open({});t.after(()=>h.dashboard.destroy());
 tab(h,'pet');
 assert.equal(all(h,'input[data-rd-field="pet"][data-key="name"]'),1);
});
for(const keeper of [false,true])test(`Soul Passage worn, ${keeper?'with':'without'} a keeper of looks: its Speed, Land and Time and its Reset stay; the part switches ${keeper?'are':'are not'} offered`,()=>{
 const {createDOM}=require('./addons-fixture.cjs');
 const env=vm.createContext({console,ReserveFeatures:{enabled:()=>true},chrome:{runtime:{getURL:file=>'chrome-extension://test/'+file}}});
 for(const file of ['workspace-arrange.js','customization-model.js','make-your-own.js','customize-ui.js'])vm.runInContext(fs.readFileSync('extension/'+file,'utf8'),env,{filename:file});
 if(keeper)env.ReserveMakeYourOwn.activeLook=(state,s)=>({key:s.sceneTheme?'builtin:scene:'+s.sceneTheme:null,layer:{}});
 const page=sceneTheme=>createDOM('<html><body>'+env.ReserveCustomizeUI.render({s:{sceneTheme},allCourses:[],courses:[],customizeOpen:true,customizeTab:'scenes',megapack:{state:'here',bundled:true,pace:2}})+'</body></html>');
 const doc=page('train'),group=doc.querySelectorAll('.cz-group').find(g=>g.querySelector('h3')?.textContent==='Use from Soul Passage');
 assert.ok(group,'the group');
 assert.equal(group.querySelectorAll('[data-rd-field="megapack-adjust"]').length,18,'Speed 4, Land 8, Time 6');
 assert.equal(group.querySelectorAll('[data-rd-action="make-reset"]').length,1,'its Reset');
 assert.equal(group.querySelectorAll('input[data-rd-field="make-part"]').length,keeper?7:0,'the part switches');
 assert.equal(page('starry').querySelectorAll('input[data-rd-field="make-part"]').length,keeper?7:0,'another scene');
});
test('the Edit Home tray offers the Outline unless the look frames the modules itself and no look is kept',()=>{
 const src=fs.readFileSync('extension/widgets.js','utf8'),FEAT={enabled:()=>true};
 const tray=(ui,s)=>{
  const env=vm.createContext({console,ReserveFeatures:FEAT,ReserveCustomizeUI:ui,ReserveWorkspaceArrange:{snapshot:()=>({order:[]}),removable:()=>true,LABELS:{},EXTRA:[]}});
  vm.runInContext(src,env,{filename:'widgets.js'});
  return env.ReserveWidgets.gallery({s,makeOwn:null},{E:x=>String(x)});
 };
 const ui=keeps=>({keepsLooks:()=>keeps,ownModuleFrames:c=>c.s.sceneTheme==='maple'});
 assert.match(tray(ui(false),{sceneTheme:''}),/aria-label="Module outline"/,'no scene');
 assert.doesNotMatch(tray(ui(false),{sceneTheme:'maple'}),/aria-label="Module outline"/,'a scene, no keeper');
 assert.match(tray(ui(true),{sceneTheme:'maple'}),/aria-label="Module outline"/,'a scene, a keeper');
 assert.match(tray(undefined,{sceneTheme:'maple'}),/aria-label="Module outline"/,'without the Make it yours panel loaded: as before');
});
