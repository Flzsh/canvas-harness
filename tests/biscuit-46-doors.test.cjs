'use strict';
// The doors behind Biscuit's answers for the places new since 4.5: the page opens Feedback, a course's Save files, What's new and the
// popup's own panels; Dark hours and Screen sharing are switched where they keep their records, and Undo puts back what was there.
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {fixture}=require('./dashboard-heading-fixture.cjs'),Core=require('../extension/core.js'),Storage=require('../extension/storage.js'),Plan=require('../extension/planner-model.js'),Controls=require('../extension/biscuit-controls.js'),Answer=require('../extension/biscuit-answer.js');
const source=file=>fs.readFileSync(path.join(__dirname,'../extension',file),'utf8'),plain=v=>JSON.parse(JSON.stringify(v));
// whatever else the page asks of a part it holds, a stand-in answers with nothing
const quiet=own=>new Proxy(own,{get:(o,k)=>k in o?o[k]:typeof k==='symbol'||k==='then'?undefined:()=>undefined});
function page({reply,shelf}={}){
 let navigate=null;const calls=[],fb={view:'grades',usable:true};
 const f=fixture({setup:({env})=>{
  vm.runInContext(source('features.js'),env,{filename:'features.js'});env.ReserveFeatures.apply({preset:'full'});const noop=()=>{};
  env.ReserveWidgets={create:o=>{navigate=o.navigate;return {sync:noop,close:noop,keydown:()=>false,finished:noop,editing:()=>false,syncRoom:noop,read:noop,planUI:()=>null,input:()=>false,flush:()=>Promise.resolve(true),destroy:noop,click:()=>false,change:()=>false,biscuitContext:()=>({}),askPet:noop};}};
  env.ReserveFeedback={create:()=>quiet({usable:()=>fb.usable,view:()=>fb.view,setView:v=>{fb.view=v;}})};
  env.ReserveMaterialsUI={create:()=>quiet({load:async id=>{calls.push(['load',id]);},activate:noop,renderLibrary:c=>shelf??'<div class="shelf"><button data-zip-act="open" data-course="'+c.id+'">Save files</button></div>',getCourse:()=>null})};
  env.ReserveWhatsNew={create:()=>quiet({open:button=>calls.push(['news',button?.getAttribute?.('data-rd-action')||null]),rows:()=>[{id:'g',kind:'graded',ref:'1',courseId:'10',title:'Lab'}],button:()=>''})};
  env.ReserveBiscuitAnswer=Answer;env.chrome={runtime:{sendMessage:async m=>{calls.push(['message',plain(m)]);if(!reply)throw Error('no worker');return reply;}}};
 }});
 return {f,calls,fb,navigate:r=>navigate(r),state:()=>f.dashboard.getState()};
}
test('Feedback opens on the course named, or on all of them, and undo goes back to the page and the view that were there',()=>{
 for(const [courseId,message] of [['10','Opened Feedback for Chemistry.'],['all','Opened Feedback.']]){
  const {f,fb,navigate,state}=page();try{
   const before=state();assert.equal(before.workspace,'work');const r=navigate({tab:'feedback',courseId});assert.equal(r.ok,true);assert.equal(r.message,message);
   assert.deepEqual([state().workspace,state().courseId,fb.view],['grades',courseId,'feedback']);assert.equal(r.undo(),true);
   assert.deepEqual([state().workspace,state().courseId,fb.view],[before.workspace,before.courseId,'grades']);
  }finally{f.dashboard.destroy();}
 }
});
test('Feedback is refused for a course that is not here, or where grades cannot be read',()=>{
 const {f,fb,navigate,state}=page();try{assert.equal(navigate({tab:'feedback',courseId:'999'}),false);fb.usable=false;assert.equal(navigate({tab:'feedback',courseId:'10'}),false);assert.equal(state().workspace,'work');assert.equal(fb.view,'grades');}finally{f.dashboard.destroy();}
});
test('Save files opens the shelf of the course named and presses its Save files; undo goes back',async()=>{
 const {f,calls,navigate,state}=page();try{
  const going=navigate({tab:'save-files',courseId:'10'});assert.deepEqual([state().workspace,state().courseId],['materials','10']);
  const button=f.container.querySelector('[data-zip-act="open"]');assert.ok(button);button.click=()=>calls.push(['press']);
  const r=await going;assert.equal(r.ok,true);assert.equal(r.message,'Opened Save files.');assert.ok(calls.some(c=>c[0]==='load'&&c[1]==='10'),'its materials are asked for');assert.equal(calls.filter(c=>c[0]==='press').length,1);
  // no course named: the button is only marked, and the student presses it
  const marked=navigate({tab:'save-files'}),same=f.container.querySelector('[data-zip-act="open"]');same.click=()=>calls.push(['press']);assert.equal((await marked).ok,true);assert.equal(calls.filter(c=>c[0]==='press').length,1);assert.equal(same.hasAttribute('data-biscuit-point'),true);
  assert.equal(r.undo(),true);assert.equal(state().workspace,'work');assert.equal(navigate({tab:'save-files',courseId:'999'}),false,'no such course');
 }finally{f.dashboard.destroy();}
});
test('a course with nothing to save yet: he says that, not that it is open',async()=>{
 const {f,navigate,state}=page({shelf:''});try{
  const going=navigate({tab:'save-files',courseId:'20'});for(let i=0;i<12;i++){await new Promise(setImmediate);f.tick(150);}
  const r=await going;assert.equal(r.ok,true);assert.equal(r.message,'No files to save in History yet.');assert.equal(state().workspace,'materials');assert.equal(r.undo(),true);assert.equal(state().workspace,'work');
 }finally{f.dashboard.destroy();}
});
test('What\'s new opens at its own button',()=>{const {f,calls,navigate}=page();try{assert.deepEqual(plain(navigate({tab:'whats-new'})),{ok:true});assert.equal(calls.filter(c=>c[0]==='news').length,1);}finally{f.dashboard.destroy();}});
test('a place in the popup is opened there; where the browser refuses, the way is said in words',async()=>{
 const yes=page({reply:{ok:true}});try{assert.deepEqual(plain(await yes.navigate({tab:'alerts'})),{ok:true});assert.deepEqual(plain(await yes.navigate({tab:'popup',panel:'addons'})),{ok:true});assert.deepEqual(plain(await yes.navigate({tab:'popup'})),{ok:true});
  assert.deepEqual(yes.calls.filter(c=>c[0]==='message').map(c=>c[1]),[{type:'open-popup',panel:'alerts'},{type:'open-popup',panel:'addons'},{type:'open-popup',panel:'main'}]);
 }finally{yes.f.dashboard.destroy();}
 for(const reply of [null,{ok:false}]){const no=page({reply});try{const r=await no.navigate({tab:'alerts'});assert.equal(r.ok,false);assert.match(r.message,/^Open the .*popup and choose Deadline alerts\.$/);assert.match((await no.navigate({tab:'popup'})).message,/popup\.$/);}finally{no.f.dashboard.destroy();}}
});

// ---- the two settings with a record of their own
async function settings(t,{hours={mode:'hand',from:'21:00',to:'07:00'},sharing=false,theme='light',disabled=[]}={}){
 const disk=new Map(),adapter={read:async k=>structuredClone(disk.get(k)),write:async(k,v)=>{disk.set(k,structuredClone(v));}},store=Storage.createStore({accountId:'doors',adapter});await store.load();await store.update(d=>{d.settings.theme=theme;});
 const saved=[],shared=[];let dark={...hours},on=sharing,captured;
 const doc={addEventListener(){},removeEventListener(){},defaultView:{addEventListener(){},removeEventListener(){}}},container={ownerDocument:doc,querySelector:()=>null,querySelectorAll:()=>[]},save=fn=>store.update(fn).then(()=>true);
 const label=v=>{const one=s=>{const [h,m]=s.split(':').map(Number);return (h%12||12)+(m?':'+String(m).padStart(2,'0'):'')+(h<12?' AM':' PM');};return one(v.from)+' \u2013 '+one(v.to);};
 const env=vm.createContext({console,Date,Intl,Map,Set,Promise,URL,setTimeout:()=>1,clearTimeout(){},setInterval:()=>1,clearInterval(){},ReserveCore:Core,ReservePlanner:Plan,ReserveBiscuitControls:Controls,ReserveFeatures:{enabled:id=>!disabled.includes(id)},ReservePetArt:{},
  ReservePets:{clean:v=>structuredClone(v),create:o=>{captured=o;return {sync(){},setFocus(){},destroy(){}};}},
  ReserveDarkHours:{MODES:['hand','clock','system'],state:()=>({...dark}),label,save:async p=>{saved.push(plain(p));dark={...dark,...p};}},ReserveDemoMode:{state:()=>({on}),set:async p=>{shared.push(plain(p));on=p.on;}}});
 vm.runInContext(source('widgets.js'),env,{filename:'widgets.js'});
 const looks=[],widgets=env.ReserveWidgets.create({container,store,save,rerender(){},getContext:()=>({s:store.get().settings,personal:store.get(),items:[],courses:[],local:store.get().tasks,now:Date.now()}),helpers:()=>({dayKey:Core.dayKey,complete:Core.isComplete}),appearance:({key,value})=>{looks.push([key,value]);return save(d=>{d.settings[key]=value;});}});
 widgets.sync();t.after(()=>{widgets.destroy();store.destroy();});assert.equal(typeof captured?.actions?.setting,'function');
 return {store,saved,shared,looks,setting:v=>captured.actions.setting(v),dark:()=>dark,on:()=>on,light:v=>store.update(d=>{d.settings.theme=v;})};
}
test('dark by the clock is kept with its hours, and undo puts back the choice and the light the page had',async t=>{
 const f=await settings(t),r=await f.setting({key:'darkHours',value:{mode:'clock',from:'20:00',to:'06:30'}});
 assert.equal(r.ok,true);assert.equal(r.message,'Dark from 8 PM to 6:30 AM.');assert.deepEqual(f.saved,[{mode:'clock',from:'20:00',to:'06:30'}]);
 // the clock turned the page dark meanwhile: undo brings the light back too
 await f.light('dark');assert.equal(await r.undo(),true);assert.deepEqual(f.saved.at(-1),{mode:'hand',from:'21:00',to:'07:00'});assert.deepEqual(f.looks,[['theme','light']]);assert.equal(f.store.get().settings.theme,'light');
 assert.equal((await f.setting({key:'darkHours',value:{mode:'system'}})).message,'Dark when your computer is dark.');assert.equal((await f.setting({key:'darkHours',value:{mode:'hand'}})).message,'Dark only when you switch it on.');
});
test('hours that are no hours are refused and nothing is written',async t=>{
 const f=await settings(t);for(const value of [null,'clock',{},{mode:'sunset'},{mode:'clock'},{mode:'clock',from:'25:00',to:'07:00'},{mode:'clock',from:'21:00',to:'21:00'},{mode:'clock',from:'9 PM',to:'6 AM'}]){const r=await f.setting({key:'darkHours',value});assert.equal(r.ok,false,JSON.stringify(value));}
 assert.deepEqual(f.saved,[]);for(const value of ['on',1,null,undefined])assert.equal((await f.setting({key:'demoMode',value})).ok,false);assert.deepEqual(f.shared,[]);
});
test('screen sharing goes on and off from Biscuit, and undo puts it back as it was',async t=>{
 const f=await settings(t),r=await f.setting({key:'demoMode',value:true});assert.equal(r.ok,true);assert.equal(r.message,'Your name and grades here are made up now.');assert.equal(f.on(),true);assert.equal(await r.undo(),true);assert.equal(f.on(),false);
 const g=await settings(t,{sharing:true}),off=await g.setting({key:'demoMode',value:false});assert.equal(off.message,'Your own name and grades show again.');await off.undo();assert.equal(g.on(),true);
});
test('a part that is switched off says so instead of changing anything',async t=>{
 for(const [disabled,name] of [[['customization'],'Appearance editor'],[['dark-hours'],'Dark hours']]){const f=await settings(t,{disabled}),r=await f.setting({key:'darkHours',value:{mode:'system'}});assert.equal(r.ok,false);assert.ok(r.message.startsWith(name+' is off.'),r.message);assert.deepEqual(f.saved,[]);}
 const f=await settings(t,{disabled:['demo-mode']}),r=await f.setting({key:'demoMode',value:true});assert.ok(r.message.startsWith('Screen sharing is off.'),r.message);assert.deepEqual(f.shared,[]);
});
test('every panel the bubble names is one the popup has, and one the worker lets through',()=>{
 const html=source('popup.html'),worker=source('market-worker.js'),panels=JSON.parse(/const PANELS=(\[[^\]]+\])/.exec(worker)[1].replace(/'/g,'"'));
 for(const p of panels.filter(v=>!['main','alerts'].includes(v)))assert.match(html,new RegExp('data-detail="'+p+'"'),p);
 for(const p of panels.filter(v=>v!=='main'))assert.ok(Answer.popupName(p),p+' has a name in the bubble');
 assert.equal(Answer.popupName('main'),'');assert.equal(Answer.popupName('nonsense'),'');
});
test('One class\u2019s materials: its Materials page, and undo goes back',()=>{
 const {f,calls,navigate,state}=page();try{
  const before=state(),r=navigate({tab:'materials',courseId:'10'});assert.equal(r.ok,true);assert.deepEqual([state().workspace,state().courseId],['materials','10']);assert.ok(calls.some(c=>c[0]==='load'&&c[1]==='10'),'they are asked for');
  assert.equal(r.undo(),true);assert.deepEqual([state().workspace,state().courseId],[before.workspace,before.courseId]);assert.equal(navigate({tab:'materials',courseId:'999'}),false,'no such course');
 }finally{f.dashboard.destroy();}
});
test('Show me opens every tab of Make it yours by its own name',()=>{
 const fs=require('node:fs'),read=name=>fs.readFileSync(require.resolve('../extension/'+name),'utf8'),tabs=[...read('customize-ui.js').match(/const TABS=\[(\[.*?\])\];/)[1].matchAll(/\['(\w+)','/g)].map(m=>m[1]),known=read('widgets.js').match(/settingsTab=\[([^\]]*)\]\.includes\(named\)/)[1];
 assert.ok(tabs.length>5&&tabs.includes('scenes'));for(const tab of tabs)assert.ok(known.includes("'"+tab+"'"),tab);
});
