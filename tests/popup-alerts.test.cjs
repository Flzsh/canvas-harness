'use strict';
// Deadline alerts in the popup (extension/popup-alerts.js): the row, the panel, and the permission asked for with the
// press that turns alerts on. The real popup scripts run in a small stand-in DOM (as tests/popup.test.cjs does).
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const extension=path.join(__dirname,'../extension'),html=fs.readFileSync(path.join(extension,'popup.html'),'utf8');
const A=require('../extension/deadline-alerts.js');
const settle=async()=>{for(let i=0;i<8;i++)await new Promise(setImmediate);};

function popup(storage={},{alerts,permissions}={}){
 let document;
 class Element{
  constructor(tag,attrs={}){this.tagName=tag.toUpperCase();this.attrs={...attrs};this.children=[];this.events=new Map();this.dataset={};this.hidden='hidden'in attrs;this.checked='checked'in attrs;this.disabled='disabled'in attrs;this.value=attrs.value||'';this.text='';this.style={};for(const [k,v]of Object.entries(attrs))if(k.startsWith('data-'))this.dataset[k.slice(5).replace(/-([a-z])/g,(_,c)=>c.toUpperCase())]=v;}
  get id(){return this.attrs.id;}set id(v){this.attrs.id=String(v);}
  get className(){return this.attrs.class||'';}set className(v){this.attrs.class=v;}
  get classList(){return {contains:n=>this.className.split(' ').includes(n),toggle:(n,on)=>{const s=new Set(this.className.split(' ').filter(Boolean));if(on??!s.has(n))s.add(n);else s.delete(n);this.className=[...s].join(' ');}};}
  get textContent(){return this.text+this.children.map(c=>c.textContent).join('');}set textContent(v){this.text=String(v);this.children=[];}
  get options(){return this.children.filter(c=>c.tagName==='OPTION');}
  set innerHTML(v){this.children=[];this.text='';this.append(...parse(v));}
  set outerHTML(v){const next=parse(v),at=this.parent.children.indexOf(this);for(const c of next)c.parent=this.parent;this.parent.children.splice(at,1,...next);}
  append(...cs){for(const c of cs){c.parent=this;this.children.push(c);}}
  replaceWith(...cs){const at=this.parent.children.indexOf(this);for(const c of cs)c.parent=this.parent;this.parent.children.splice(at,1,...cs);}
  querySelectorAll(sel){return all(this).filter(n=>sel.split(',').some(p=>matches(n,p.trim())));}
  querySelector(sel){return this.querySelectorAll(sel)[0]||null;}
  setAttribute(k,v){this.attrs[k]=String(v);if(k.startsWith('data-'))this.dataset[k.slice(5).replace(/-([a-z])/g,(_,c)=>c.toUpperCase())]=String(v);}
  getAttribute(k){return this.attrs[k]??null;}removeAttribute(k){delete this.attrs[k];}
  addEventListener(name,fn){this.events.set(name,fn);}
  dispatch(name,event={}){return this.events.get(name)?.({preventDefault(){},...event,target:this});}
  focus(){document.activeElement=this;}
 }
 const all=n=>n.children.flatMap(c=>[c,...all(c)]);
 const simple=(n,sel)=>{const tag=sel.match(/^[\w-]+/);if(tag&&n.tagName!==tag[0].toUpperCase())return false;return [...sel.matchAll(/([.#])([\w-]+)|\[([\w-]+)(?:="([^"]*)")?\]/g)].every(([,k,name,attr,value])=>k==='#'?n.id===name:k==='.'?n.classList.contains(name):attr in n.attrs&&(value===undefined||n.attrs[attr]===value));};
 function matches(n,sel){const parts=sel.split(/\s+/);if(!simple(n,parts.pop()))return false;while(parts.length){const p=parts.pop();do{n=n.parent;}while(n&&!simple(n,p));if(!n)return false;}return true;}
 function parse(markup){
  const root=new Element('fragment'),stack=[root];
  for(const t of markup.matchAll(/<!--[\s\S]*?-->|<![^>]*>|<\/?([a-z][\w-]*)\b([^>]*)>|([^<]+)/gi)){
   if(t[3]){stack.at(-1).text+=t[3];continue;}if(!t[1])continue;
   if(t[0].startsWith('</')){const at=stack.findLastIndex(n=>n.tagName===t[1].toUpperCase());if(at>0)stack.length=at;continue;}
   const attrs={};for(const a of t[2].matchAll(/([\w-]+)(?:="([^"]*)")?/g))attrs[a[1]]=a[2]??'';
   const e=new Element(t[1],attrs);stack.at(-1).append(e);if(!['meta','link','input','img','br','hr'].includes(t[1])&&!t[0].endsWith('/>'))stack.push(e);
  }
  return root.children;
 }
 const root=new Element('document');root.append(...parse(html));
 document={documentElement:root.querySelector('html'),body:root.querySelector('body'),getElementById:id=>root.querySelector('#'+id),querySelector:s=>root.querySelector(s),querySelectorAll:s=>root.querySelectorAll(s),createElement:tag=>new Element(tag),addEventListener(){},removeEventListener(){}};
 const listeners=new Set(),asked=[];
 const emit=(key,value)=>{if(value===undefined)delete storage[key];else storage[key]=value;for(const fn of listeners)fn({[key]:{newValue:value}},'local');};
 const chrome={runtime:{getManifest:()=>({name:'Canvas Harness',host_permissions:['https://school.instructure.com/*'],version:'9.8.7'}),getURL:f=>'chrome-extension://test/'+f,reload(){},
   async sendMessage(m){if(m.target==='ch-alerts'){asked.push(m);if(!alerts)throw Error('No worker');return alerts(m,storage);}if(m.type==='ch-companion')return {ok:true,data:{pet:{name:'Biscuit'},settings:{makeYourOwn:{pet:null,installed:{}}}},pack:null};if(m.type==='ch-look')return {ok:true,look:null};throw Error('Unexpected popup request');}},
  storage:{onChanged:{addListener:fn=>listeners.add(fn),removeListener:fn=>listeners.delete(fn)},local:{async get(keys){return JSON.parse(JSON.stringify(Object.fromEntries((Array.isArray(keys)?keys:[keys]).filter(k=>k in storage).map(k=>[k,storage[k]]))));},async set(v){for(const [k,x]of Object.entries(v))emit(k,structuredClone(x));},async remove(k){emit(k,undefined);}}},
  tabs:{async create(){}},...(permissions?{permissions}:{})};
 const context=vm.createContext({document,chrome,URL,structuredClone,console,matchMedia:()=>({matches:false,addEventListener(){},removeEventListener(){}}),setTimeout:()=>1,clearTimeout(){},addEventListener(){},removeEventListener(){}});
 context.window=context;
 for(const [,file]of html.matchAll(/<script\b[^>]*\bsrc="([^"]+)"/g))vm.runInContext(fs.readFileSync(path.join(extension,file),'utf8'),context,{filename:file});
 return {document,storage,asked,get:id=>document.getElementById(id),find:s=>document.querySelector(s),findAll:s=>document.querySelectorAll(s)};
}
const peek=(o={})=>(m,storage)=>({ok:true,result:{feature:true,on:false,granted:false,prefs:A.clean(storage[A.KEY]),courses:[{id:'1',name:'<b>Chem</b> & lab'},{id:'personal',name:'Personal'}],coming:[],data:'ok',...o}});

test('the row is a drawing, a name and its state, and stays away while the worker cannot say',async()=>{
 assert.ok(html.indexOf('src="popup.js"')<html.indexOf('src="popup-alerts.js"'),'after popup.js, which owns Back and the other rows');
 assert.match(html,/<link rel="stylesheet" href="popup-alerts\.css">/);
 let p=popup();await settle();assert.equal(p.get('alerts-row').hidden,true,'no worker reply: no row');assert.deepEqual(JSON.parse(JSON.stringify(p.asked)),[{target:'ch-alerts',op:'peek'}]);
 p=popup({},{alerts:peek({feature:false})});await settle();assert.equal(p.get('alerts-row').hidden,true,'the dashboard (or Canvas Harness on Canvas) switched off');
 p=popup({},{alerts:peek()});await settle();const row=p.get('alerts-row');
 assert.equal(row.hidden,false);assert.equal(row.querySelector('b').textContent,'Deadline alerts');assert.equal(p.get('alerts-value').textContent,'Off');assert.ok(row.querySelector('svg'),'a drawing');
 p=popup({},{alerts:peek({on:true,coming:[{at:1,when:'Today 7:00 PM',title:'Lab',course:'Chem',kind:'evening'}]})});await settle();assert.equal(p.get('alerts-value').textContent,'On · next Today 7:00 PM');
 // (on, but no look at Canvas is saved here, or the last one could not be: never "On" as if all were well)
 for(const data of ['none','behind'])for(const coming of [[],[{at:1,when:'Today 7:00 PM',title:'Lab',course:'Chem',kind:'evening'}]]){
  p=popup({},{alerts:peek({on:true,data,coming})});await settle();assert.equal(p.get('alerts-value').textContent,'On · waiting for Canvas');
 }
 p=popup({},{alerts:peek({on:true})});await settle();assert.equal(p.get('alerts-value').textContent,'On');p=popup({},{alerts:peek({data:'none'})});await settle();assert.equal(p.get('alerts-value').textContent,'Off');
 // the panel keeps to a real popup's height: the next two alerts, not more
 const three=[1,2,3].map(i=>({at:i,when:'Today '+(6+i)+':00 PM',title:'Work '+i,course:'Chem',kind:'evening'}));
 p=popup({},{alerts:peek({on:true,coming:three})});await settle();p.get('alerts-row').dispatch('click');await settle();
 assert.deepEqual(p.findAll('.al-coming-row').map(r=>r.querySelector('b').textContent),['Today 7:00 PM','Today 8:00 PM']);
});

test('the panel opens from the row with the switch, the four times, quiet hours and the courses',async()=>{
 const p=popup({},{alerts:peek()});await settle();p.get('alerts-row').dispatch('click');await settle();
 assert.equal(p.get('main-view').hidden,true);assert.equal(p.get('detail-view').hidden,false);assert.equal(p.get('detail-title').textContent,'Deadline alerts');
 for(const panel of p.findAll('[data-panel]'))assert.equal(panel.hidden,panel.dataset.panel!=='alerts',panel.dataset.panel);
 assert.deepEqual(p.findAll('[data-alert-kind]').map(b=>[b.dataset.alertKind,b.querySelector('b').textContent,b.getAttribute('aria-pressed')]),[['evening','Evening before','true'],['morning','Morning of','false'],['hours3','3 hours','true'],['hours1','1 hour','false']]);
 assert.equal(p.get('alerts-quiet').getAttribute('aria-pressed'),'true');assert.equal(p.get('alerts-from').value,String(22*60));assert.equal(p.get('alerts-to').value,String(7*60));
 const chips=p.findAll('.al-chip');assert.deepEqual(chips.map(c=>c.querySelector('b').textContent),['<b>Chem</b> & lab','Personal'],'course names are text, never markup');assert.equal(chips[0].querySelector('b').children.length,0);
 assert.equal(p.get('alerts-coming-box').hidden,true,'off: nothing coming is shown');
 for(const b of [...p.findAll('[data-alert-kind]'),p.get('alerts-quiet')])assert.ok(b.querySelector('svg')&&b.querySelector('b').textContent.split(' ').length<=2,'a drawing and a name of one or two words: '+b.querySelector('b').textContent);
 assert.equal(p.get('alerts-quiet').querySelector('b').textContent,'Quiet hours');
 for(const c of chips)assert.ok(c.querySelector('svg'),'each course chip has its drawn box');
});

test('turning alerts on asks the browser with the press itself, and only then',async()=>{
 let answer,granted=[];const permissions={request:p=>{granted.push(JSON.parse(JSON.stringify(p)));return new Promise(r=>{answer=r;});},onAdded:{addListener(){}},onRemoved:{addListener(){}}};
 const p=popup({},{alerts:peek(),permissions});await settle();assert.deepEqual(granted,[],'opening the popup asks nothing');
 const toggle=p.get('alerts-on');toggle.checked=true;toggle.dispatch('change');
 assert.deepEqual(granted,[{permissions:['notifications']}],'asked before anything is waited for');
 await settle();assert.ok(Number.isFinite(p.storage[A.ASK]),'a note for the worker, in case the popup closes');
 answer(true);await settle();assert.equal(p.storage[A.KEY].on,true);assert.ok(p.storage[A.KEY].since>0);assert.equal(p.storage[A.ASK],undefined);
 toggle.checked=false;toggle.dispatch('change');await settle();assert.equal(p.storage[A.KEY].on,false);assert.equal(granted.length,1,'turning off asks nothing');
 // refused
 const q=popup({},{alerts:peek(),permissions:{request:async()=>false}});await settle();const t=q.get('alerts-on');t.checked=true;t.dispatch('change');await settle();
 assert.equal(t.checked,false);assert.notEqual(q.storage[A.KEY]?.on,true);assert.equal(q.get('status').hidden,false);
});

test('the choices are saved as they are pressed, on top of what is saved',async()=>{
 const p=popup({[A.KEY]:{...A.defaults(),on:true,since:5}},{alerts:peek()});await settle();
 p.find('[data-alert-kind="morning"]').dispatch('click');await settle();assert.deepEqual(p.storage[A.KEY].when,['evening','morning','hours3']);assert.equal(p.storage[A.KEY].on,true,'a choice never turns alerts off');assert.equal(p.storage[A.KEY].since,5);
 p.find('[data-alert-kind="evening"]').dispatch('click');await settle();assert.deepEqual(p.storage[A.KEY].when,['morning','hours3']);
 p.find('[data-alert-kind="morning"]').dispatch('click');await settle();assert.deepEqual(p.storage[A.KEY].when,['hours3']);
 p.find('[data-alert-kind="hours3"]').dispatch('click');await settle();assert.deepEqual(p.storage[A.KEY].when,['hours3'],'the last time chosen stays chosen');assert.equal(p.find('[data-alert-kind="hours3"]').getAttribute('aria-pressed'),'true');
 p.find('[data-alert-kind="evening"]').dispatch('click');await settle();assert.deepEqual(p.storage[A.KEY].when,['evening','hours3']);
 p.get('alerts-quiet').dispatch('click');await settle();assert.equal(p.storage[A.KEY].quiet.on,false);
 const from=p.get('alerts-from');from.value=String(23*60);from.dispatch('change');await settle();assert.equal(p.storage[A.KEY].quiet.from,23*60);
 p.find('.al-chip[data-course="1"]').dispatch('click');await settle();assert.deepEqual(p.storage[A.KEY].off,['1']);
 p.find('.al-chip[data-course="1"]').dispatch('click');await settle();assert.deepEqual(p.storage[A.KEY].off,[]);
});

test('Biscuit\'s way in: the popup opens on Deadline alerts as soon as its row can be shown',async()=>{
 const p=popup({'reserve:popup-panel':{panel:'alerts',at:Date.now()}},{alerts:peek()});await settle();
 assert.equal(p.storage['reserve:popup-panel'],undefined);assert.equal(p.get('detail-view').hidden,false);assert.equal(p.get('detail-title').textContent,'Deadline alerts');
 const old=popup({'reserve:popup-panel':{panel:'alerts',at:Date.now()-60000}},{alerts:peek()});await settle();assert.equal(old.get('detail-view').hidden,true,'an old hint opens nothing');
 const none=popup({'reserve:popup-panel':{panel:'alerts',at:Date.now()}},{});await settle();assert.equal(none.get('detail-view').hidden,true,'no panel while the worker cannot say');
});
