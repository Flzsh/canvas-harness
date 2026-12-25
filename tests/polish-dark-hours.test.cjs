'use strict';
// Dark hours (dark-hours.js): when the page is dark. By hand is the default and never switches anything; the clock and
// the computer switch only the Light or Dark choice (never the scene or the look), once for each stretch of the
// schedule, so a press of Light or Dark by hand holds until the next set time. The settings' choice and the bench's card.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
require('../extension/page-preferences.js');
const D=require('../extension/dark-hours.js');
const at=(h,m=0,day=6)=>new Date(2026,11,day,h,m,0,0);
const CLOCK={mode:'clock',from:'19:00',to:'07:00'};

test('a fresh record is by hand, and by hand nothing is ever switched',()=>{
 assert.deepEqual(D.clean(null),{mode:'hand',from:'19:00',to:'07:00',seen:''});
 assert.deepEqual(D.clean({mode:'auto',from:'25:00',to:'7:00',seen:5}),{mode:'hand',from:'19:00',to:'07:00',seen:''});
 for(const theme of ['light','dark'])for(const h of [0,7,12,19,23])for(const sys of [false,true])assert.deepEqual(D.decide(null,theme,at(h),sys),{theme:null,seen:null});
 assert.equal(D.wanted({mode:'hand'},at(23),true),null);
});

test('by the clock: dark from the first time until the second, across midnight or within a day; the same two times, never',()=>{
 const want=(cfg,h,m)=>D.wanted(cfg,at(h,m),false);
 for(const [h,m,w] of [[18,59,'light'],[19,0,'dark'],[23,30,'dark'],[0,0,'dark'],[3,0,'dark'],[6,59,'dark'],[7,0,'light'],[12,0,'light']])assert.equal(want(CLOCK,h,m),w,`${h}:${m}`);
 const day={mode:'clock',from:'09:00',to:'17:00'};
 for(const [h,m,w] of [[8,59,'light'],[9,0,'dark'],[16,59,'dark'],[17,0,'light'],[23,0,'light']])assert.equal(want(day,h,m),w,`${h}:${m}`);
 for(const h of [0,9,19])assert.equal(want({mode:'clock',from:'09:00',to:'09:00'},h,0),'light');
});

test('with the system: the computer’s own setting',()=>{
 assert.equal(D.wanted({mode:'system'},at(12),true),'dark');
 assert.equal(D.wanted({mode:'system'},at(23),false),'light');
 assert.notEqual(D.epoch({mode:'system'},at(12),true),D.epoch({mode:'system'},at(12),false));
});

test('it acts once in each stretch: a press of Light or Dark by hand holds until the next set time',()=>{
 let cfg={...CLOCK,seen:''};
 const first=D.decide(cfg,'light',at(20),false);
 assert.equal(first.theme,'dark');assert.ok(first.seen);cfg={...cfg,seen:first.seen};
 // the student presses Light at nine: nothing undoes it that evening, nor in the night
 for(const [h,day] of [[21,6],[23,6],[2,7],[6,7]])assert.deepEqual(D.decide(cfg,'light',at(h,30,day),false),{theme:null,seen:null},`${h}:30`);
 // seven in the morning: a new stretch (the page is light already: only remembered)
 const morning=D.decide(cfg,'light',at(7,1,7),false);
 assert.equal(morning.theme,null);assert.ok(morning.seen&&morning.seen!==cfg.seen);cfg={...cfg,seen:morning.seen};
 // seven in the evening: dark again
 assert.equal(D.decide(cfg,'light',at(19,5,7),false).theme,'dark');
 // new hours are a new choice: they act at once
 assert.equal(D.decide({...cfg,from:'20:00'},'dark',at(19,30,7),false).theme,'light');
});

test('the set times before and after now, and the clock named by its hours',()=>{
 assert.equal(D.lastBoundary(CLOCK,at(20)),at(19).getTime());
 assert.equal(D.lastBoundary(CLOCK,at(3,0,7)),at(19).getTime());
 assert.equal(D.nextBoundary(CLOCK,at(20)),at(7,0,7).getTime());
 assert.equal(D.nextBoundary(CLOCK,at(12)),at(19).getTime());
 assert.equal(D.label(CLOCK),'7 PM – 7 AM');
 assert.equal(D.label({mode:'clock',from:'21:30',to:'06:15'}),'9:30 PM – 6:15 AM');
 assert.equal(D.label({mode:'clock',from:'00:00',to:'12:00'}),'12 AM – 12 PM');
 assert.equal(D.label({mode:'clock',from:'08:00',to:'08:00'}),'By the clock');
});

// (a device's storage, as chrome.storage.local answers)
function device(saved){
 const data=structuredClone(saved),changes=[];
 globalThis.chrome={storage:{local:{get:async key=>{const keys=typeof key==='string'?[key]:Array.isArray(key)?key:Object.keys(data);return Object.fromEntries(keys.filter(k=>k in data).map(k=>[k,structuredClone(data[k])]));},set:async value=>{changes.push(Object.keys(value));Object.assign(data,structuredClone(value));}}}};
 return {data,changes};
}
const hhmm=d=>String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0');
const LOOK={theme:'light',motion:'still',nightArt:20,pet:true,sceneTheme:'train'};

test('on the device: a fresh install writes nothing; the clock switches the theme alone, the scene and the rest kept',async()=>{
 const {data,changes}=device({'reserve:appearance':LOOK});
 await D.tick();
 assert.deepEqual(changes,[],'nothing written without a choice');assert.deepEqual(data['reserve:appearance'],LOOK);
 // dark from an hour ago until an hour from now
 const now=new Date();data[D.KEY]={mode:'clock',from:hhmm(new Date(now-3600e3)),to:hhmm(new Date(+now+3600e3))};
 await D.tick();
 assert.deepEqual(data['reserve:appearance'],{...LOOK,theme:'dark'});
 assert.ok(data[D.KEY].seen,'the stretch is remembered');
 // a press of Light by hand: the next look at the clock leaves it
 data['reserve:appearance']={...data['reserve:appearance'],theme:'light'};
 await D.tick();
 assert.equal(data['reserve:appearance'].theme,'light');assert.equal(data['reserve:appearance'].sceneTheme,'train');
 // back to by hand: nothing moves
 await D.save({mode:'hand'});
 assert.equal(data['reserve:appearance'].theme,'light');assert.equal(data[D.KEY].mode,'hand');
 delete globalThis.chrome;
});

test('a choice is known to the page at once (before it is saved), so the settings drawn again keep it',async()=>{
 const {data}=device({'reserve:appearance':LOOK});
 const saving=D.save({mode:'system'});
 assert.equal(D.state().mode,'system');
 await saving;assert.equal(data[D.KEY].mode,'system');
 await D.save({mode:'hand'});delete globalThis.chrome;
});

// (the settings' own Look page, as the build draws it, with dark-hours.js in it)
function lookPage(mode='hand'){
 const {createDOM}=require('./addons-fixture.cjs'),Customization=require('../extension/customization-model.js');
 const env=vm.createContext({ReserveCustomization:Customization,ReserveFeatures:{enabled:()=>true},ReserveWidgets:{FRAMES:[['pen','Pen line','']]}});
 for(const file of ['dark-hours.js','make-your-own.js','customize-ui.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,'../extension',file),'utf8'),env);
 // (the page's state, as the record has it)
 env.ReserveDarkHours.onChange({target:{dataset:{rdField:'dark-when'},type:'radio',checked:true,value:mode,closest:()=>null}});
 const html=env.ReserveCustomizeUI.render({s:{...Customization.defaults},customizeOpen:true,customizeTab:'look',allCourses:[],courses:[],makeOwn:{theme:null,catalogue:[],busy:false}});
 const doc=createDOM('<html><body>'+html+'</body></html>');
 return {doc,node:doc.querySelector('.rd-appearance')||doc.body,env};
}

test('the settings: three ways in "Light or dark", a drawing and a name each; the hours only with the clock',()=>{
 const {doc}=lookPage('hand');
 const group=doc.querySelectorAll('.cz-group').find(g=>g.querySelector('h3')?.textContent==='Light or dark');
 assert.ok(group,'Light or dark');
 const radios=group.querySelectorAll('input[type="radio"][data-setting="darkWhen"]');
 assert.deepEqual(radios.map(r=>r.value),['hand','system','clock']);
 for(const r of radios){assert.equal(r.dataset.rdField,'dark-when');const label=r.closest('label');assert.ok(label.querySelector('.cz-choice-art svg'));assert.ok(label.querySelector('strong').textContent.length<=14);assert.equal(label.querySelector('small'),null);}
 assert.equal(radios.find(r=>r.checked).value,'hand');
 // the Light and Dark switch is still there, as it was
 assert.deepEqual(group.querySelectorAll('input[data-setting="theme"]').map(r=>r.value),['light','dark']);
 assert.equal(group.querySelector('.cz-dark-hours').hidden,true);
 const clock=lookPage('clock').doc;
 assert.equal(clock.querySelector('.cz-dark-hours').hidden,false);
 assert.deepEqual(clock.querySelectorAll('input[data-rd-field="dark-hours"]').map(i=>[i.dataset.end,i.getAttribute('type'),i.value]),[['from','time','19:00'],['to','time','07:00']]);
 assert.equal(clock.querySelector('input[data-setting="darkWhen"][value="clock"]').closest('label').querySelector('strong').textContent,'7 PM – 7 AM');
});

test('the bench: a "Dark" card beside Light and Dark, the clock named by its hours; its two hours are written on the bench only while the clock is chosen',()=>{
 const Bench=require('../extension/studio-bench.js');
 const colors=Bench.DRAWERS.find(d=>d.id==='look').sets.findIndex(s=>s.name==='Colors');
 const thingsOf=mode=>{const {node}=lookPage(mode);return Bench.build(Bench.DRAWERS.find(d=>d.id==='look'),colors,node,null,{dry:true});};
 const hand=thingsOf('hand'),card=hand.find(t=>t.label==='Dark');
 assert.ok(card,'a Dark card');assert.deepEqual(card.parts.map(p=>p.label),['By hand','With system','7 PM – 7 AM']);
 assert.equal(card.parts[0].find().value,'hand');assert.equal(Bench.pressed(card.parts[0].find()),true);
 const hours=list=>list.flatMap(t=>t.parts).filter(p=>/^Dark (from|until)$/.test(p.label));
 assert.deepEqual(hours(hand),[]);
 const clock=thingsOf('clock');assert.deepEqual(hours(clock).map(p=>[p.label,p.find().value]),[['Dark from','19:00'],['Dark until','07:00']]);
 // (the theme card stays first)
 assert.deepEqual(hand[0].parts.map(p=>p.label),['Light','Dark']);
 // every control of the Look page is on the bench
 const {node}=lookPage('clock'),reached=Bench.reach(node,null);
 for(const el of node.querySelectorAll('input[data-rd-field="dark-when"],input[data-rd-field="dark-hours"]')){
  assert.ok(reached.has(el),el.dataset.rdField+' '+(el.value||''));
 }
 assert.deepEqual(Bench.PLACE.setting.darkWhen,{});
 D.onChange({target:{dataset:{rdField:'dark-when'},type:'radio',checked:true,value:'hand',closest:()=>null}});
});

// dark-hours.js as a page starts it. In a pane of the desk (multitask: site.js pane()) it does nothing at all: the page
// around the pane keeps the schedule, so the theme is written once, not once for each pane.
async function startIn(pane){
 const reads=[],env=vm.createContext({setTimeout,clearTimeout,setInterval,clearInterval,addEventListener(){},matchMedia:()=>({matches:false,addEventListener(){}}),
  document:{visibilityState:'visible',addEventListener(){},getElementById:()=>null},location:{origin:'https://canvas.example',pathname:'/'},
  ReserveSite:{vanillaPage:()=>false,pane:()=>pane},
  chrome:{storage:{local:{get:async key=>{reads.push(key);return {};},set:async()=>{}},onChanged:{addListener(){}}}}});
 vm.runInContext(fs.readFileSync(path.join(__dirname,'../extension/dark-hours.js'),'utf8'),env);
 for(let i=0;i<8;i++)await new Promise(setImmediate);
 return reads;
}
test('in a pane of the desk it does nothing; on the page itself it reads the schedule',async()=>{
 assert.deepEqual(await startIn(true),[],'a pane: nothing read, nothing written, no timer');
 assert.ok((await startIn(false)).includes(D.KEY),'the page: the schedule is read');
});
