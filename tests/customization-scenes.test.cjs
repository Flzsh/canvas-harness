'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const storage=require('../extension/storage.js');
const {createDOM}=require('./addons-fixture.cjs');
const read=file=>fs.readFileSync(path.join(__dirname,'../extension',file),'utf8');
const ids=['','starry','sea','stars','blueprint','maple','thanksgiving','christmas','train','winter','newyear'];
// Look shows them sorted into packs (None, Holiday, Seasonal, Everyday), still one radio group.
// Christmas (4.1.0) joins the Holiday pack after Thanksgiving.
// Soul Passage (4.2) has a section of its own, Megapack, after the Everyday pack.
// Maple Frost (4.2.0, id winter) follows Maple Wind in the Seasonal pack.
const shown=['','thanksgiving','christmas','newyear','maple','winter','starry','sea','stars','blueprint','train'];
// Christmas (4.1.0): a built-in scene like Thanksgiving, in every list of scenes, the Holiday pack and Biscuit's words
test('Christmas is registered like the other built-in scenes, in every list of scenes',()=>{
 const S=require('../extension/scene-themes.js');assert.equal(S.names.christmas,'Christmas');
 const motifs=read('scene-themes.js').match(/christmas:\[([^\]]*)\]/);assert.ok(motifs,'its six small pictures');
 assert.deepEqual(motifs[1].split(',').map(v=>v.replace(/'/g,'')),['tree','gift','stocking','cane','flake','mug']);
 for(const motif of ['tree','gift','stocking','cane','flake','mug'])assert.ok(fs.statSync(path.join(__dirname,'../extension/themes/christmas/icon-'+motif+'.png')).isFile(),motif);
 // (4.2: Soul Passage, the scene train, follows Christmas in every list, and Maple Frost, the scene winter, follows it)
 const all=/'starry','sea','stars','blueprint','maple','thanksgiving'(,'christmas')?(?:,'train')?(?:,'winter')?(?:,'newyear')?\]/g,named=/maple:'Maple Wind',thanksgiving:'Thanksgiving'(,christmas:'Christmas')?(?:,train:'Soul Passage')?(?:,winter:'Maple Frost')?(?:,newyear:'New Year')?\}/g;
 for(const file of ['customize-ui.js','customization-model.js','dashboard-view.js','dashboard.js','page-preferences.js','biscuit-parse.js','scene-themes.js']){
  // (a list may be spread over lines: read without its line breaks)
  const source=read(file).replace(/\n[ \t]*/g,''),arrays=[...source.matchAll(all)],names=[...source.matchAll(named)];
  assert.ok(arrays.length+names.length,file+' lists the scenes');
  for(const m of arrays)assert.equal(m[1],",'christmas'",file+' lists Christmas with the others');
  for(const m of names)assert.equal(m[1],",christmas:'Christmas'",file+' names it Christmas');
 }
 assert.match(read('biscuit-controls.js'),/"sceneTheme":\["","starry","sea","stars","blueprint","maple","thanksgiving","christmas"(?:,"train")?(?:,"winter")?(?:,"newyear")?\]/,'a scene Biscuit may set');
 assert.match(read('biscuit-controls.js'),/\['Thanksgiving','thanksgiving'\],\['Christmas','christmas'\](?:,\['Soul Passage','train'\])?(?:,\['Maple Frost','winter'\])?(?:,\['New Year','newyear'\])?\]/,'a choice when Biscuit asks which scene');
 const ui=read('customize-ui.js');
 assert.match(ui,/\{head:'Holiday pack'\},\s*\['thanksgiving','Thanksgiving','',poster\('thanksgiving'\)\],\s*\['christmas','Christmas','',poster\('christmas'\)\],\s*(?:\['newyear','New Year','',poster\('newyear'\)\],\s*)?\{head:'Seasonal pack'\}/,'in the Holiday pack after Thanksgiving, its poster and its name, no description');
 assert.match(ui,/christmas:\{bg:'#EEF3FB',accent:'#B4283A'\}/,'scene colours from its theme.css');
 assert.match(read('themes/christmas/theme.css'),/--rd-bg:#EEF3FB;[^}]*--rd-accent:#B4283A/,'the same colours as its stylesheet');
 const resources=JSON.parse(read('manifest.json')).web_accessible_resources.map(group=>group.resources),assets=require('../extension/features.js').catalogue.find(f=>f.id==='scene-themes').files.assets;
 const files=fs.readdirSync(path.join(__dirname,'../extension/themes/christmas')).map(f=>'themes/christmas/'+f);
 assert.deepEqual(files.sort(),['christmas-card.png','christmas-panel.png','ground.png','icon-cane.png','icon-flake.png','icon-gift.png','icon-mug.png','icon-stocking.png','icon-tree.png','poster.jpg','sky.mp4','theme.css'].map(f=>'themes/christmas/'+f));
 for(const file of files){for(const group of resources.filter(list=>list.some(f=>f.startsWith('themes/thanksgiving/'))))assert.ok(group.includes(file),'Canvas may load '+file);assert.ok(assets.includes(file),'the scene feature owns '+file);}
 const refs=[...read('themes/christmas/theme.css').matchAll(/url\(\s*(['"]?)(.*?)\1\s*\)/g)].map(m=>m[2]).filter(ref=>!ref.startsWith('data:'));
 assert.deepEqual([...new Set(refs)].sort(),['christmas-card.png','christmas-panel.png','ground.png'],'every picture its stylesheet names is in its folder');
});
// New Year (id newyear): the last minutes of the year in black and gold, a built-in scene in the Holiday pack after
// Christmas, in every list of scenes and Biscuit's words
test('New Year is registered like the other built-in scenes, in every list of scenes',()=>{
 const S=require('../extension/scene-themes.js');assert.equal(S.names.newyear,'New Year');
 assert.equal(S.band('newyear'),null,'one loop and its poster, no band');
 const own=['clock','firework','glass','tower','horn','bell'],motifs=read('scene-themes.js').replace(/\n[ \t]*/g,'').match(/newyear:\[([^\]]*)\]/);assert.ok(motifs,'its six small pictures');
 assert.deepEqual(motifs[1].split(',').map(v=>v.replace(/'/g,'')),own);
 for(const motif of own)assert.ok(fs.statSync(path.join(__dirname,'../extension/themes/newyear/icon-'+motif+'.png')).isFile(),motif);
 const all=/'thanksgiving','christmas','train','winter'(,'newyear')?\]/g,named=/christmas:'Christmas',train:'Soul Passage',winter:'Maple Frost'(,newyear:'New Year')?\}/g;
 for(const file of ['customize-ui.js','customization-model.js','dashboard-view.js','dashboard.js','page-preferences.js','scene-themes.js']){
  const source=read(file).replace(/\n[ \t]*/g,''),arrays=[...source.matchAll(all)],names=[...source.matchAll(named)];
  assert.ok(arrays.length+names.length,file+' lists the scenes');
  for(const m of arrays)assert.equal(m[1],",'newyear'",file+' lists New Year with the others');
  for(const m of names)assert.equal(m[1],",newyear:'New Year'",file+' names it New Year');
 }
 const ui=read('customize-ui.js');
 assert.match(ui,/\['christmas','Christmas','',poster\('christmas'\)\],\s*\['newyear','New Year','',poster\('newyear'\)\],\s*\{head:'Seasonal pack'\}/,'in the Holiday pack after Christmas, its poster and its name, no description');
 assert.match(ui,/newyear:\{bg:'#14110c',accent:'#e9b246'\}/,'scene colours from its theme.css');
 assert.match(read('themes/newyear/theme.css'),/--rd-bg:#14110c;[^}]*--rd-accent:#e9b246/,'the same colours as its stylesheet');
 assert.match(read('biscuit-controls.js'),/\['Maple Frost','winter'\],\['New Year','newyear'\]\]/,'a choice when Biscuit asks which scene');
 assert.match(read('biscuit-controls.js'),/"train","winter","newyear"\]/,'a scene Biscuit may set');
 const resources=JSON.parse(read('manifest.json')).web_accessible_resources.flatMap(group=>group.resources),assets=require('../extension/features.js').catalogue.find(f=>f.id==='scene-themes').files.assets;
 const files=fs.readdirSync(path.join(__dirname,'../extension/themes/newyear')).map(f=>'themes/newyear/'+f);
 // (its painted rooms bring their own pictures: room-…, grades-…, focus-…; every one of them is in tests/painted-rooms.test.cjs)
 assert.deepEqual(files.filter(f=>!/\/(?:room|grades|focus)-[a-z0-9-]+\.webp$/.test(f)).sort(),['divider.png','frame-card.png','frame-panel.png','ground.png','icon-bell.png','icon-clock.png','icon-firework.png','icon-glass.png','icon-horn.png','icon-tower.png','plate-main.png','poster.jpg','sky.mp4','theme.css'].map(f=>'themes/newyear/'+f));
 for(const file of files){assert.ok(resources.includes(file),'Canvas may load '+file);assert.ok(assets.includes(file),'the scene feature owns '+file);}
 const refs=[...read('themes/newyear/theme.css').matchAll(/url\(\s*(['"]?)(.*?)\1\s*\)/g)].map(m=>m[2]).filter(ref=>!/^(?:data:|#)/.test(ref));
 assert.deepEqual([...new Set(refs)].filter(ref=>!/^(?:room|grades|focus)-/.test(ref)).sort(),['divider.png','frame-card.png','frame-panel.png','ground.png','plate-main.png','poster.jpg']);
 for(const ref of refs)assert.ok(files.includes('themes/newyear/'+ref),ref+': every picture its stylesheet names is in its folder');
});
// One frame language: the sheet makes every corner square but for what is round by nature,
// and Canvas's own menu, outside the sheet's reach, is told through the palette
test('New Year is square everywhere: the sheet, and the Canvas menu through its palette',()=>{
 const css=read('themes/newyear/theme.css'),nav=read('canvas-nav.js'),menu=read('canvas-nav.css');
 assert.match(css,/\*:not\([^{]*\)\{border-radius:0!important\}/);assert.match(css,/--rd-nav-shape:square/);
 for(const file of fs.readdirSync(path.join(__dirname,'../extension/themes')).filter(id=>id!=='newyear'&&fs.existsSync(path.join(__dirname,'../extension/themes',id,'theme.css'))))assert.doesNotMatch(read('themes/'+file+'/theme.css'),/--rd-nav-shape/,file+' keeps the drawn menu');
 assert.match(nav,/shape:'--rd-nav-shape'/);assert.match(nav,/if\(palette\?\.shape==='square'\)[^;]*dataset\.chnShape='square';else delete [^;]*dataset\.chnShape;/);
 assert.match(menu,/html\.chn-nav\[data-chn-shape=square\] #header::before[^{]*\{ border-radius: 0 !important; \}/);
});
// Maple Frost (4.2.0, id winter): the Autumn scene a season on, a built-in scene like Maple Wind, in every list of scenes,
// the Seasonal pack after Maple Wind and Biscuit's words
test('Winter is registered like the other built-in scenes, in every list of scenes',()=>{
 const S=require('../extension/scene-themes.js');assert.equal(S.names.winter,'Maple Frost');
 assert.equal(S.band('winter'),null,'one loop and its poster, no band');
 const dense=read('scene-themes.js').replace(/\n[ \t]*/g,''),motifs=dense.match(/winter:\[([^\]]*)\]/),maple=dense.match(/maple:\[([^\]]*)\]/);assert.ok(motifs,'its six small pictures');
 assert.deepEqual(motifs[1].split(',').map(v=>v.replace(/'/g,'')),['maple','acorn','pumpkin','pinecone','oak','apple']);assert.equal(motifs[1],maple[1],'Maple Wind\'s six, a season on: same names, same order');
 for(const motif of ['maple','acorn','pumpkin','pinecone','oak','apple'])assert.ok(fs.statSync(path.join(__dirname,'../extension/themes/winter/icon-'+motif+'.png')).isFile(),motif);
 const all=/'thanksgiving','christmas','train'(,'winter')?(?:,'newyear')?\]/g,named=/christmas:'Christmas',train:'Soul Passage'(,winter:'Maple Frost')?(?:,newyear:'New Year')?\}/g;
 for(const file of ['customize-ui.js','customization-model.js','dashboard-view.js','dashboard.js','page-preferences.js','biscuit-parse.js','scene-themes.js']){
  // (a list may be spread over lines: read without its line breaks)
  const source=read(file).replace(/\n[ \t]*/g,''),arrays=[...source.matchAll(all)],names=[...source.matchAll(named)];
  assert.ok(arrays.length+names.length,file+' lists the scenes');
  for(const m of arrays)assert.equal(m[1],",'winter'",file+' lists Winter with the others');
  for(const m of names)assert.equal(m[1],",winter:'Maple Frost'",file+' names it Maple Frost');
 }
 const ui=read('customize-ui.js');
 assert.match(ui,/\{head:'Seasonal pack'\},\s*\['maple','Maple Wind','',poster\('maple'\)\],\s*\['winter','Maple Frost','',poster\('winter'\)\],\s*\{head:'Everyday pack'\}/,'in the Seasonal pack after Maple Wind, its poster and its name, no description');
 assert.match(ui,/winter:\{bg:'#F3F6FB',accent:'#2F5E97'\}/,'scene colours from its theme.css');
 assert.match(read('themes/winter/theme.css'),/--rd-bg:#F3F6FB;[^}]*--rd-accent:#2F5E97/,'the same colours as its stylesheet');
 assert.match(read('biscuit-controls.js'),/"sceneTheme":\["","starry","sea","stars","blueprint","maple","thanksgiving","christmas","train","winter"(?:,"newyear")?\]/,'a scene Biscuit may set');
 assert.match(read('biscuit-controls.js'),/\['Christmas','christmas'\],\['Soul Passage','train'\],\['Maple Frost','winter'\](?:,\['New Year','newyear'\])?\]/,'a choice when Biscuit asks which scene');
 const resources=JSON.parse(read('manifest.json')).web_accessible_resources.map(group=>group.resources),assets=require('../extension/features.js').catalogue.find(f=>f.id==='scene-themes').files.assets;
 const files=fs.readdirSync(path.join(__dirname,'../extension/themes/winter')).map(f=>'themes/winter/'+f);
 assert.deepEqual(files.sort(),['ground.jpg','icon-acorn.png','icon-apple.png','icon-maple.png','icon-oak.png','icon-pinecone.png','icon-pumpkin.png','poster.jpg','sky.mp4','theme.css','winter-card.png','winter-panel.png'].map(f=>'themes/winter/'+f));
 assert.equal(resources.length,2);for(const file of files){for(const group of resources)assert.ok(group.includes(file),'Canvas may load '+file);assert.ok(assets.includes(file),'the scene feature owns '+file);}
 const refs=[...read('themes/winter/theme.css').matchAll(/url\(\s*(['"]?)(.*?)\1\s*\)/g)].map(m=>m[2]).filter(ref=>!ref.startsWith('data:'));
 assert.deepEqual([...new Set(refs)].sort(),['ground.jpg','winter-card.png','winter-panel.png'],'every picture its stylesheet names is in its folder');
 // the picker shows the maple and the low sun at the poster's right end (Maple Wind's too)
 assert.match(read('customize.css'),/\.cz-scene-poster:is\(\[src\*="themes\/maple\/"\],\[src\*="themes\/winter\/"\]\) \{object-position:95% 50%;\}/);
});
function makeStore(){
 const data={};return storage.createStore({accountId:'42',origin:'https://school.instructure.com',adapter:{read:async key=>structuredClone(data[key]),write:async(key,value)=>{data[key]=structuredClone(value);}}});
}
function editor({settings={},enabled,runtime=true}={}){
 const urls=[],env=vm.createContext({console});
 if(runtime)env.chrome={runtime:{getURL(file){urls.push(file);return 'chrome-extension://test/'+file;}}};
 if(enabled)env.ReserveFeatures={enabled};
 for(const file of ['workspace-arrange.js','customization-model.js','customize-ui.js'])vm.runInContext(read(file),env,{filename:file});
 // (4.2: the scenes are on Scenes, light or dark and the night artwork on Look: both are drawn here)
 let html='';for(const customizeTab of ['scenes','look']){const context={s:settings,allCourses:[],courses:[],customizeOpen:true,customizeTab},before=JSON.stringify(context);html+=env.ReserveCustomizeUI.render(context);assert.equal(JSON.stringify(context),before,'rendering preserves all stored settings');}
 const document=createDOM('<html><body>'+html+'</body></html>');
 return {html,document,urls};
}

test('scene defaults and every packaged choice survive save, reload and JSON backup restore',async()=>{
 const model=require('../extension/customization-model.js'),store=makeStore();await store.load();
 assert.deepEqual(model.enums.sceneTheme,ids);assert.equal(model.defaults.sceneTheme,'');assert.equal(store.get().settings.sceneTheme,'');
 await store.update(data=>{Object.assign(data.settings,{theme:'dark',nightArt:65,pageTint:'sage'});data.tasks['9']={notes:'Keep my notes'};});
 for(const sceneTheme of ids){
  await store.update(data=>{data.settings.sceneTheme=sceneTheme;});
  const saved=await store.load();assert.equal(saved.settings.sceneTheme,sceneTheme);
  assert.equal(saved.settings.theme,'dark');assert.equal(saved.settings.nightArt,65);assert.equal(saved.settings.pageTint,'sage');
  assert.equal(saved.tasks['9'].notes,'Keep my notes');
  const restored=storage.validateBackup(JSON.stringify(store.exportBackup()),store.owner);
  assert.deepEqual(restored,saved);await store.replace(restored);assert.deepEqual(await store.load(),saved);
 }
 const legacy=store.exportBackup();delete legacy.data.settings.sceneTheme;
 assert.equal(storage.validateBackup(legacy,store.owner).settings.sceneTheme,'','older backups use no scene');
});

test('unknown or malformed scenes reject backups and saves without changing existing data',async()=>{
 const store=makeStore();await store.load();await store.update(data=>{data.settings.sceneTheme='sea';data.tasks['9']={notes:'Saved work'};});
 const saved=store.get();
 for(const sceneTheme of ['ocean','Starry','../stars','themes/sea/poster.jpg',null,false,0,{},['sea']]){
  const backup=store.exportBackup();backup.data.settings.sceneTheme=sceneTheme;
  assert.throws(()=>storage.validateBackup(backup,store.owner),/Invalid sceneTheme setting in backup/);
  await assert.rejects(store.update(data=>{data.settings.sceneTheme=sceneTheme;}),/Invalid sceneTheme setting in backup/);
  assert.deepEqual(await store.load(),saved);
 }
});

test('Scenes offers eleven named native radio choices and only packaged decorative poster thumbnails',()=>{
 const {document,urls}=editor(),group=document.querySelector('[role="radiogroup"][aria-label="Scene"]');
 assert.ok(group,'Scene is a labeled radio group in Scenes');
 const radios=group.querySelectorAll('input');
 assert.deepEqual(radios.map(input=>input.value),shown);assert.deepEqual(group.querySelectorAll('h4').map(h=>h.textContent),['Holiday pack','Seasonal pack','Everyday pack','Megapack']);
 assert.deepEqual(radios.map(input=>input.closest('label').querySelector('strong').textContent),['None','Thanksgiving','Christmas','New Year','Maple Wind','Maple Frost','Starry Night','Under the Sea','Starfield','Blueprint','Soul Passage']);
 for(const input of radios){
  assert.equal(input.type,'radio');assert.equal(input.getAttribute('name'),'cz-sceneTheme');
  assert.equal(input.dataset.rdField,'setting');assert.equal(input.dataset.setting,'sceneTheme');
  assert.equal(input.disabled,false);assert.equal(input.hidden,false);assert.equal(input.hasAttribute('tabindex'),false,'native radio keyboard behavior stays available');
  assert.ok(input.closest('label').querySelector('.cz-choice-art'));
 }
 assert.deepEqual(radios.filter(input=>input.checked).map(input=>input.value),['']);
 assert.equal(radios[0].closest('label').querySelector('img'),null,'None keeps the plain page illustration');
 assert.deepEqual(urls,shown.slice(1).map(id=>'themes/'+id+'/poster.jpg'));
 const images=group.querySelectorAll('img');assert.equal(images.length,10);
 for(const [index,img]of images.entries()){
  assert.equal(img.getAttribute('src'),'chrome-extension://test/'+urls[index]);
  assert.equal(img.getAttribute('alt'),'');assert.equal(img.getAttribute('aria-hidden'),'true');
 }
});

test('each active scene hides night artwork and keeps Light/Dark editable with the saved choice',()=>{
 for(const sceneTheme of ids.slice(1))for(const theme of ['light','dark','system']){
  const {document}=editor({settings:{sceneTheme,theme,nightArt:70,themePack:'night-library'}});
  const scenes=document.querySelectorAll('input[data-setting="sceneTheme"]');
  assert.deepEqual(scenes.filter(input=>input.checked).map(input=>input.value),[sceneTheme]);
  assert.ok(scenes.every(input=>!input.disabled),'None remains available to restore saved appearance');
  assert.equal(document.querySelector('[data-setting="nightArt"]'),null);
  const themeChoices=document.querySelectorAll('input[data-setting="theme"]');assert.equal(themeChoices.length,2);
  assert.ok(themeChoices.every(input=>!input.disabled),'scene colors remain adjustable in either mode');
  assert.deepEqual(themeChoices.filter(input=>input.checked).map(input=>input.value),[theme==='dark'?'dark':'light']);
  assert.doesNotMatch(document.body.textContent,/Choose None/,'no standing explanation: the locked choices speak for themselves');
 }
 const {document}=editor({settings:{sceneTheme:'',theme:'dark',nightArt:70}});
 assert.ok(document.querySelectorAll('input[data-setting="theme"]').every(input=>!input.disabled));
 assert.equal(document.querySelector('[data-setting="nightArt"]').value,'70');
});

test('disabled scenes are absent and do not lock saved appearance or resolve posters',()=>{
 const {document,urls}=editor({settings:{sceneTheme:'sea',theme:'dark',nightArt:45},enabled:id=>id!=='scene-themes'});
 assert.equal(document.querySelector('[aria-label="Scene"]'),null);
 assert.equal(document.querySelector('[data-setting="sceneTheme"]'),null);assert.deepEqual(urls,[]);
 assert.ok(document.querySelectorAll('input[data-setting="theme"]').every(input=>!input.disabled));
 assert.equal(document.querySelector('[data-setting="nightArt"]').value,'45');
 const off=editor({settings:{sceneTheme:'stars'},enabled:id=>id!=='customization'});
 assert.ok(off.document.querySelector('[data-value="features"]'));assert.ok(off.document.querySelector('[data-value="settings"]'));assert.equal(off.document.querySelector('[data-setting="sceneTheme"]'),null);assert.deepEqual(off.urls,[]);
});

test('the picker remains usable without an extension runtime and avoids school-relative image requests',()=>{
 const {document}=editor({runtime:false}),group=document.querySelector('[aria-label="Scene"]');
 assert.ok(group);assert.equal(group.querySelectorAll('input[type="radio"]').length,11);
 assert.equal(group.querySelector('img'),null);
});
