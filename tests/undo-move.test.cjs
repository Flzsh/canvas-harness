'use strict';
// Undo move must really work. Undo move takes Home back to the arrangement
// before the last move: every module's place AND its width (Narrow / Normal / Wide), after a reload too.
const test=require('node:test'),assert=require('node:assert/strict');
const M=require('../extension/workspace-arrange.js'),G=require('../extension/workspace-gestures.js'),{fixture}=require('./gesture-fixture.cjs');
const customization=require('../extension/customization-model.js'),storage=require('../extension/storage.js');
const home=s=>({layout:M.snapshot(s).layout,sizes:{...(s.moduleSize||{})},info:s.showCourseInformation!==false});
// A width choice from the module menu, as widgets.js saves it (module-size).
const resize=(s,key,size)=>{const sizes={...(s.moduleSize||{})};if(size==='m')delete sizes[key];else sizes[key]=size;s.moduleSize=sizes;};
function store(){const raw=new Map(),adapter={read:async key=>structuredClone(raw.get(key)),write:async(key,value)=>raw.set(key,structuredClone(value))};return {accountId:'37',origin:'https://school.instructure.com',adapter};}

test('a move then Undo move gives back the exact earlier layout, widths included',()=>{
 const s={...customization.defaults};M.change(s,{type:'add',key:'notes'});resize(s,'notes','l');resize(s,'work','s');
 const before=home(s);assert.equal(M.change(s,{type:'dock',key:'notes',target:'reader',edge:'bottom'}),true);assert.notDeepEqual(home(s),before);
 assert.equal(M.change(s,{type:'undo'}),true);assert.deepEqual(home(s),before);assert.equal(s.workspaceUndo,null,'one step: the undo is used up');
});
test('Undo move after several moves takes back only the last one',()=>{
 const s={};M.change(s,{type:'swap',key:'context',target:'reader'});const afterFirst=home(s);
 M.change(s,{type:'dock',key:'work',target:'reader',edge:'bottom'});M.change(s,{type:'undo'});
 assert.deepEqual(home(s),afterFirst);assert.equal(M.change(s,{type:'undo'}),false);
});
test('a width changed after the move is taken back with it: Home returns to the arrangement it had before the move',()=>{
 const s={};M.change(s,{type:'add',key:'clock'});const before=home(s);
 M.change(s,{type:'dock',key:'clock',target:'work',edge:'bottom'});resize(s,'clock','l');resize(s,'reader','s');
 assert.equal(M.change(s,{type:'undo'}),true);assert.deepEqual(home(s),before,'places and widths both as before the move');
});
test('a width changed before the move stays: Undo move only takes back the move',()=>{
 const s={};M.change(s,{type:'add',key:'clock'});resize(s,'clock','s');const before=home(s);
 M.change(s,{type:'swap',key:'clock',target:'reader'});M.change(s,{type:'undo'});assert.deepEqual(home(s),before);
});
test('Undo move works after a reload, widths included',async()=>{
 const account=store(),first=storage.createStore(account);await first.load();let before;
 await first.update(data=>{M.change(data.settings,{type:'add',key:'week'});resize(data.settings,'week','l');before=home(data.settings);M.change(data.settings,{type:'dock',key:'week',target:'context',edge:'bottom'});resize(data.settings,'week','s');});
 const again=storage.createStore(account),data=await again.load();assert.ok(data.settings.workspaceUndo);
 await again.update(record=>{assert.equal(M.change(record.settings,{type:'undo'}),true);});
 assert.deepEqual(home(again.get().settings),before);first.destroy();again.destroy();
});
test('backups: an undo record without widths (made by an older build) still loads and undoes the places only',()=>{
 const s={};M.change(s,{type:'swap',key:'context',target:'work'});const old={...s,workspaceUndo:{...s.workspaceUndo}};delete old.workspaceUndo.moduleSize;old.moduleSize={work:'l'};
 const clean=customization.cleanSettings(old);assert.equal(M.change(clean,{type:'undo'}),true);assert.deepEqual(M.snapshot(clean).layout,M.DEFAULT.layout);assert.deepEqual(clean.moduleSize,{work:'l'});
 assert.throws(()=>customization.cleanSettings({...s,workspaceUndo:{...s.workspaceUndo,moduleSize:{work:'huge'}}}),/Invalid moduleSize/);
});
test('widths given back belong only to modules in the layout given back (an expired AI module leaves no width behind)',()=>{
 const s={};M.change(s,{type:'add',key:'ai-old'});resize(s,'ai-old','l');M.change(s,{type:'swap',key:'context',target:'work'});
 // the AI module expires: agent-home.js expire() removes it, its width and its place in the undo copy
 M.change(s,{type:'remove',key:'ai-old'});delete s.moduleSize['ai-old'];s.workspaceUndo.layout=M.prune(s.workspaceUndo.layout,'ai-old');s.workspaceUndo.order=M.leaves(s.workspaceUndo.layout);
 assert.equal(M.change(s,{type:'undo'}),true);assert.equal(Object.hasOwn(s.moduleSize,'ai-old'),false);
});
// The Undo move button itself (gestures action -> save -> layout drawn).
test('the Undo move button lays the earlier columns out again at once, even right after a width was picked',async()=>{
 const f=fixture(),desk=f.container.querySelector('.rd-main');for(const n of [desk,...Object.values(f.panels)])n.style.getPropertyValue=k=>n.style[k]||'';
 f.controller.sync();const columns=desk.style['--rd-layout-columns'];
 M.change(f.settings,{type:'swap',key:'context',target:'reader'});f.controller.previewSize('work','l');resize(f.settings,'work','l');f.controller.sync();
 assert.notEqual(desk.style['--rd-layout-columns'],columns);
 assert.equal(f.controller.action({dataset:{rdAction:'arrange-undo'}}),true);await Promise.resolve();await Promise.resolve();
 assert.deepEqual(f.calls.at(-1),{type:'undo'});assert.equal(desk.style['--rd-layout-columns'],columns,'the earlier widths are drawn, not the width picked a moment ago');
 assert.equal(f.panels.context.style['--rd-panel-column'],'1 / 2');f.controller.destroy();
});

// (4.6: until then Undo move also wrote back every setting its copy held, so a course list switched off after a move came
// back with it. The places and widths are one arrangement and still come back together.)
test('Undo move puts back what that move changed and leaves what the student set since',async()=>{
 const since=s=>Object.assign(s,{showCourseStrip:false,dockSize:'large',courseNavigation:'dock',showCourseInformation:false}),side=s=>({strip:s.showCourseStrip!==false,size:s.dockSize||'medium',nav:s.courseNavigation||'sidebar',info:s.showCourseInformation!==false,help:s.showHelp!==false});
 for(const move of [{type:'dock',key:'reader',target:'work',edge:'bottom'},{type:'swap',key:'context',target:'reader'},{type:'reset'},{type:'mode',value:'stacked'}]){
  const s={...customization.defaults};if(move.type==='reset')M.change(s,{type:'swap',key:'context',target:'work'});const places=home(s).layout;assert.equal(M.change(s,move),true,move.type);since(s);const now=side(s);
  assert.equal(M.change(s,{type:'undo'}),true);assert.deepEqual(M.snapshot(s).layout,places,move.type);assert.deepEqual(side(s),now,move.type+': the settings changed since stay');
 }
 // what the move itself changed does come back
 for(const [move,key]of [[{type:'navigation',value:'topbar'},'nav'],[{type:'hide-context'},'info'],[{type:'help',value:false},'help'],[{type:'remove',key:'help'},'help']]){
  const s={...customization.defaults},was=side(s);assert.equal(M.change(s,move),true);assert.notEqual(side(s)[key],was[key]);s.showCourseStrip=false;s.moduleSize={work:'s'};assert.equal(M.change(s,{type:'undo'}),true);assert.equal(side(s)[key],was[key],move.type);assert.equal(s.showCourseStrip,false);
  if(key==='nav')assert.deepEqual(s.moduleSize,{work:'s'},'a width is no part of a change of the course list');
 }
 const courses={...customization.defaults,courseOrder:['7','8','9']};M.change(courses,{type:'course-move',key:'9',target:'7',position:'before'});courses.showCourseStrip=false;courses.moduleSize={work:'l'};M.change(courses,{type:'undo'});assert.deepEqual(courses.courseOrder,['7','8','9']);assert.equal(courses.showCourseStrip,false);assert.deepEqual(courses.moduleSize,{work:'l'});
 // it is kept with the saved record, and a record from before this still gives back all it holds
 const account=store(),first=storage.createStore(account);await first.load();await first.update(d=>{M.change(d.settings,{type:'swap',key:'context',target:'reader'});d.settings.showCourseStrip=false;});first.destroy();
 const again=storage.createStore(account);await again.load();await again.update(d=>{M.change(d.settings,{type:'undo'});});assert.equal(again.get().settings.showCourseStrip,false);assert.deepEqual(M.snapshot(again.get().settings).layout,M.DEFAULT.layout);again.destroy();
 const old={...customization.defaults};M.change(old,{type:'swap',key:'context',target:'reader'});delete old.workspaceUndo.changed;old.showCourseStrip=false;M.change(old,{type:'undo'});assert.equal(old.showCourseStrip,true);
 // Help taken off since stays off, with no place of its own kept for it
 const helped={...customization.defaults};M.change(helped,{type:'dock',key:'help',target:'work',edge:'bottom'});M.change(helped,{type:'swap',key:'context',target:'reader'});helped.showHelp=false;delete helped.helpLayout;M.change(helped,{type:'undo'});assert.equal(helped.showHelp,false);assert.equal(helped.helpLayout,undefined);assert.equal(M.leaves(M.drawn(helped)).includes('help'),false);
});
