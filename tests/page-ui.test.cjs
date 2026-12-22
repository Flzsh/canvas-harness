'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=file=>fs.readFileSync(path.join(__dirname,'../extension',file),'utf8');
const settle=async()=>{for(let i=0;i<20;i++)await new Promise(resolve=>setImmediate(resolve));};
// The popup page. (The old welcome tour and its cases left in 4.3.0: the welcome page is one form now, and it and the
// first run on Canvas are tested in tests/first-run.test.cjs.)
function fixture({personal=false,reduced=false,savedValues={},grant=true,schoolRead=null,messageReply=null}={}){
 const nodes=[],ids=new Map(),handlers=new Map(),storageEvents=new Set(),timers=new Set(),writes=[],requests=[],opened=[];
 const saved={'reserve:school':'https://school.instructure.com',...savedValues};
 const classes=new WeakMap();
 const matches=(node,selector)=>{if(!node.attrs)return false;const attr=selector.match(/^\[([\w-]+)(?:="([^"]*)")?\]$/);if(attr)return attr[1] in node.attrs&&(attr[2]===undefined||node.attrs[attr[1]]===attr[2]);if(selector.startsWith('#'))return node.id===selector.slice(1);if(selector.startsWith('.'))return (node.attrs.class||'').split(' ').includes(selector.slice(1));return node.tagName?.toLowerCase()===selector;};
 const select=(pool,selector)=>pool.filter(node=>selector.split(',').some(part=>matches(node,part.trim())));
 const descendants=node=>node.children.flatMap(child=>[child,...descendants(child)]);
 class Element{
  constructor(tag,attrs={}){this.tagName=tag.toUpperCase();this.attrs=attrs;this.id=attrs.id;this.type=attrs.type||'';this.value=attrs.value||'';this.disabled='disabled'in attrs;this.hidden='hidden'in attrs;this.inert='inert'in attrs;this.checked='checked'in attrs;this.textContent='';this.dataset={};this.events=new Map();this.children=[];this.style={setProperty(key,value){this[key]=String(value);},getPropertyValue(key){return this[key]||'';}};classes.set(this,new Set((attrs.class||'').split(' ')));this.classList={add:(...names)=>names.forEach(name=>classes.get(this).add(name)),remove:(...names)=>names.forEach(name=>classes.get(this).delete(name)),contains:name=>classes.get(this).has(name),toggle:(name,on)=>{const set=classes.get(this);if(on??!set.has(name))set.add(name);else set.delete(name);}};for(const [key,value]of Object.entries(attrs))if(key.startsWith('data-'))this.dataset[key.slice(5).replace(/-([a-z])/g,(_,c)=>c.toUpperCase())]=value;}
  addEventListener(name,fn){this.events.set(name,fn);}
  setAttribute(name,value){this.attrs[name]=value;}
  getAttribute(name){return this.attrs[name]??null;}
  removeAttribute(name){delete this.attrs[name];}
  querySelectorAll(selector){return select(descendants(this),selector);}
  querySelector(selector){return this.querySelectorAll(selector)[0]||null;}
  closest(selector){return select([this],selector).length?this:this.parent?.closest?.(selector)??null;}
  get parentElement(){return this.parent||null;}
  get firstElementChild(){return this.children.find(n=>n.attrs)||this.firstChild||null;}
  append(...values){for(const value of values){if(value.parent){const siblings=value.parent.children,index=siblings.indexOf(value);if(index!==-1)siblings.splice(index,1);}value.parent=this;this.children.push(value);}}
  appendChild(value){this.append(value);return value;}
  replaceChildren(...values){for(const child of this.children)child.parent=null;this.children=[];this.append(...values);}
  set innerHTML(value){this.html=value;this.firstChild=value?{}:null;}
  insertAdjacentHTML(_position,value){this.insertedHTML=(this.insertedHTML||'')+value;}
  getBoundingClientRect(){return {left:0,top:0,width:440,height:220,right:440,bottom:220,x:0,y:0};}
  focus(){if(!this.disabled&&!this.inert)document.activeElement=this;}
  fire(name,event={}){if(name==='click'&&this.disabled)return;return this.events.get(name)?.({preventDefault(){},...event,target:this});}
 }
 const stack=[];
 for(const match of read('popup.html').matchAll(/<\/?([a-z][\w-]*)\b([^>]*)>/gi)){
  if(match[0].startsWith('</')){const index=stack.findLastIndex(node=>node.tagName===match[1].toUpperCase());if(index>=0)stack.length=index;continue;}
  const attrs={};for(const attr of match[2].matchAll(/([\w-]+)(?:="([^"]*)")?/g))attrs[attr[1]]=attr[2]??'';
  const element=new Element(match[1],attrs);nodes.push(element);if(element.id)ids.set(element.id,element);
  if(stack.length){element.parent=stack.at(-1);element.parent.children.push(element);}
  if(!['meta','link','input','img','br','hr','path','circle','rect'].includes(match[1])&&!match[0].endsWith('/>'))stack.push(element);
 }
 const document={documentElement:nodes.find(n=>n.tagName==='HTML'),body:nodes.find(n=>n.tagName==='BODY'),hidden:false,visibilityState:'visible',getElementById:id=>ids.get(id),querySelectorAll:selector=>select(nodes,selector),querySelector:selector=>select(nodes,selector)[0]||null,createElement:tag=>new Element(tag),createElementNS:(_ns,tag)=>new Element(tag),createTextNode:text=>({textContent:text,children:[]}),addEventListener:(name,fn)=>handlers.set(name,fn),removeEventListener:(name,fn)=>{if(handlers.get(name)===fn)handlers.delete(name);}};
 let firstSchoolRead=true;
 const chrome={runtime:{async sendMessage(message){return messageReply?messageReply(message):{ok:true,origin:message.origin};},getManifest:()=>({name:personal?'Another build':'Canvas Harness',version:'9.8.7',optional_host_permissions:personal?[]:['https://*/*']}),getURL:p=>'chrome-extension://test/'+p,reload(){}},storage:{onChanged:{addListener:fn=>storageEvents.add(fn),removeListener:fn=>storageEvents.delete(fn)},local:{async get(keys){if(keys==='reserve:school'&&firstSchoolRead){firstSchoolRead=false;await schoolRead;}return Object.fromEntries((Array.isArray(keys)?keys:[keys]).map(key=>[key,saved[key]]));},async set(values){writes.push(values);const changes={};for(const [key,value]of Object.entries(values)){saved[key]=value;changes[key]={newValue:value};}for(const fn of storageEvents)fn(changes,'local');},async remove(key){delete saved[key];}}},tabs:{async query(){return [{url:'https://school.instructure.com/'}];},async create(value){opened.push(value);}},permissions:{async contains(){return true;},request(value){requests.push(value);return Promise.resolve(grant);},async remove(){return true;}}};

 const context=vm.createContext({document,innerWidth:1280,innerHeight:800,addEventListener:(name,fn)=>handlers.set(name,fn),removeEventListener:(name,fn)=>{if(handlers.get(name)===fn)handlers.delete(name);},chrome,URL,Intl,structuredClone,console,matchMedia:()=>({matches:reduced,addEventListener(){},removeEventListener(){}}),setTimeout(fn,delay){const id={fn,delay};timers.add(id);return id;},clearTimeout:id=>timers.delete(id),requestAnimationFrame(fn){const id={fn,delay:1000/60,kind:'frame'};timers.add(id);return id;},cancelAnimationFrame:id=>timers.delete(id)});
 context.window=context;
 const scripts=[...read('popup.html').matchAll(/<script\b[^>]*\bsrc="([^"]+)"/g)].map(([,file])=>path.basename(file));
 for(const file of scripts)vm.runInContext(read(file),context,{filename:file});
 return {ids,nodes,personal,saved,writes,requests,opened,handlers,document,timers,chrome,cleanup(){handlers.get('pagehide')?.();}};
}
test('popup has six detail rows and manifest branding, and no way back to the first run',async()=>{
 const h=fixture();await settle();assert.equal(h.nodes.filter(n=>'detail'in n.dataset).length,6);assert.equal(h.ids.get('version').textContent,'9.8.7');assert.equal(h.ids.get('school-section').hidden,false);
 for(const name of ['features','look','menu','pony','native','addons'])assert.ok(h.nodes.some(n=>n.dataset.detail===name));
 assert.ok(h.ids.get('market-open'),'Market has its own first-use permission button');
 // (the first run comes once, with the install: the popup has no link back to the welcome page)
 assert.equal(h.ids.get('welcome-tour'),undefined);assert.ok(!h.nodes.some(n=>/welcome\.html/.test(n.attrs?.href||'')));
 await settle();assert.equal(h.opened.length,0);assert.equal(h.saved['reserve:first-run'],undefined);assert.doesNotMatch(read('popup.js'),/reserve:first-run|welcome\.html/);
 const row=h.nodes.find(n=>n.dataset.detail==='menu');row.fire('click');assert.equal(h.ids.get('main-view').hidden,true);assert.equal(h.ids.get('detail-title').textContent,'Canvas menu bar');h.handlers.get('keydown')({key:'Escape',preventDefault(){}});assert.equal(h.ids.get('main-view').hidden,false);assert.equal(h.document.activeElement,row);h.cleanup();
 const personal=fixture({personal:true});await settle();assert.equal(personal.ids.get('school-section').hidden,true);personal.cleanup();
});
test('popup controls write dashboard theme, exact motion values, night artwork and pet.enabled',async()=>{
 const h=fixture();await settle();const dark=h.nodes.find(n=>n.dataset.preference==='theme'&&n.value==='dark');await dark.fire('change');await settle();
 const key='reserve:appearance';assert.equal(h.saved[key].theme,'dark');assert.equal(h.ids.get('night-art-control').hidden,false);
 const motion=h.nodes.find(n=>n.dataset.preference==='motion'&&n.value==='still');await motion.fire('change');await settle();assert.equal(h.saved[key].motion,'still');
 const slider=h.ids.get('night-art');slider.value='64';await slider.fire('change');await settle();assert.equal(h.saved[key].nightArt,64);
 const pony=h.ids.get('pet-enabled');pony.checked=false;await pony.fire('change');await settle();assert.equal(h.saved[key].pet,false);assert.match(h.ids.get('pony-value').textContent,/Off.*Biscuit/);
 const enabled=h.ids.get('enabled');enabled.checked=false;await enabled.fire('change');assert.equal(h.saved['reserve:enabled'],false);h.cleanup();
});
test('popup picture choices save all four canvasNav values and native controls retain their storage key',async()=>{
 const h=fixture();await settle();for(const value of ['drawn','shown','top','original']){const choice=h.nodes.find(n=>n.dataset.nav===value);await choice.fire('click');assert.equal(h.saved['reserve:canvasNav'],value);assert.equal(choice.attrs['aria-pressed'],'true');}
 const accent=h.nodes.find(n=>n.dataset.native==='accent');accent.value='ocean';accent.fire('change');await settle();assert.equal(h.saved['folio:native-appearance'].accent,'ocean');h.cleanup();
});
test('popup requests custom-site permission within the original click, before yielding',async()=>{
 const h=fixture();await settle();h.ids.get('school-url').value='https://canvas.school.edu';const pending=h.ids.get('open').fire('click');assert.equal(h.requests.length,1);assert.equal(h.requests[0].origins[0],'https://canvas.school.edu/*');await pending;h.cleanup();
});
test('the two extension pages use local external scripts and explicitly respect reduced motion',()=>{
 for(const name of ['popup','welcome']){const html=read(name+'.html'),css=read(name+'.css');assert.doesNotMatch(html,/<script\b(?![^>]*\bsrc=)[^>]*>\s*\S/i);assert.doesNotMatch(html,/(?:src|href)="(?:https?:)?\/\//i);assert.doesNotMatch(html,/\son\w+=/i);assert.match(css,/@media\s*\(prefers-reduced-motion:\s*reduce\)/);}
 const popup=read('popup.html');assert.doesNotMatch(popup,/<option value="system"|class="intro"/);
});

test('popup appearance loads without a chosen school and responds to external preference changes',async()=>{
 const h=fixture({savedValues:{'reserve:school':''}});await settle();
 await h.chrome.storage.local.set({'reserve:appearance':{theme:'dark',motion:'off',nightArt:45,pet:false}});await settle();
 assert.match(h.ids.get('look-value').textContent,/Dark.*motion off/);
 assert.equal(h.ids.get('night-art').value,45);assert.equal(h.ids.get('pet-enabled').checked,false);
 assert.equal(h.writes.some(write=>Object.keys(write).some(key=>key.startsWith('reserve:v1:'))),false);h.cleanup();
});

test('quick keyboard steps on the night slider save the last value even while earlier saves finish',async()=>{
 const h=fixture({savedValues:{'reserve:appearance':{theme:'dark',motion:'gentle',nightArt:50,pet:true}}});await settle();
 const set=h.chrome.storage.local.set,gates=[];
 h.chrome.storage.local.set=values=>Object.hasOwn(values,'reserve:appearance')?new Promise(resolve=>gates.push(()=>resolve(set(values)))):set(values);
 const slider=h.ids.get('night-art');
 const press=async()=>{slider.value=String(Number(slider.value)+1);slider.fire('change');await settle();};
 await press();await press();
 gates.shift()();await settle();// the first save finishes while two more presses follow
 assert.equal(Number(slider.value),52,'a finishing save does not move the slider back');
 await press();while(gates.length){gates.shift()();await settle();}
 assert.equal(h.saved['reserve:appearance'].nightArt,53);assert.equal(Number(slider.value),53);assert.equal(h.ids.get('night-art-value').textContent,'53%');
 h.cleanup();
});
