'use strict';
// The first run (4.3.0). The welcome page (welcome.html, welcome.js) asks one thing, the school's Canvas address; on
// "Open my Canvas" it leaves a note on this device ("reserve:first-run") and goes to that Canvas in the same tab.
//   first-run.js (page start) finds the note on the dashboard and asks the worker (background.js) to put
//   first-run-art.js, first-run-layout.js and first-run-studio.js into that one page; the studio draws itself round the
//   live page, changes the look through the appearance record, and leaves no trace when kept.
// The pages run here in vm sandboxes with a small fake DOM (shadow roots, a selector subset, inline styles) and a fake
// clock; nothing touches a browser or the network.
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),crypto=require('node:crypto');
const read=file=>fs.readFileSync(path.join(__dirname,'../extension',file),'utf8');
const json=value=>value===undefined?undefined:JSON.parse(JSON.stringify(value));
const settle=async()=>{for(let i=0;i<20;i++)await new Promise(setImmediate);};
const KEY='reserve:first-run',DONE='reserve:first-run-done',ORIGIN='https://school.instructure.com',CANVAS=ORIGIN+'/?reserve=welcome';
const FILES=['first-run-art.js','first-run-layout.js','first-run-studio.js'];
const loadArt=()=>{const sandbox={};vm.runInNewContext(read('first-run-art.js'),sandbox,{filename:'first-run-art.js'});return sandbox.ReserveFirstRunArt;};
const loadLayout=()=>{const sandbox={};vm.runInNewContext(read('first-run-layout.js'),sandbox,{filename:'first-run-layout.js'});return sandbox.ReserveFirstRunLayout;};
const ART=loadArt(),Layout=loadLayout();
// the view's transform, written as both pages write it
const T=(x,y,s)=>`translate(${x.toFixed(2)}px,${y.toFixed(2)}px) scale(${s.toFixed(5)})`;

// ---- a small DOM: elements, shadow roots, an HTML parser for the pages' own markup, simple selectors, inline styles
function fakeDom(){
 const kebab=name=>name.startsWith('--')?name:name.replace(/[A-Z]/g,c=>'-'+c.toLowerCase());
 const camel=name=>name.replace(/-([a-z])/g,(_,c)=>c.toUpperCase());
 const decode=text=>text.replace(/&(amp|lt|gt|quot|#39);/g,(_,e)=>({amp:'&',lt:'<',gt:'>',quot:'"','#39':"'"})[e]);
 function styles(owner){
  const props=new Map(),api={
   setProperty(name,value,priority=''){if(value===''||value==null)props.delete(name);else props.set(name,{value:String(value),priority:priority||''});owner.styled=true;},
   removeProperty(name){const old=props.get(name);props.delete(name);return old?old.value:'';},
   getPropertyValue:name=>props.get(name)?.value??'',
   getPropertyPriority:name=>props.get(name)?.priority??'',
   get cssText(){return [...props].map(([key,{value,priority}])=>`${key}: ${value}${priority?' !'+priority:''};`).join(' ');},
   set cssText(text){props.clear();for(const part of String(text).split(';')){const at=part.indexOf(':');if(at>0)api.setProperty(part.slice(0,at).trim(),part.slice(at+1).trim());}owner.styled=true;},
   get names(){return [...props.keys()];}
  };
  return new Proxy(api,{get:(t,k)=>k in t?t[k]:typeof k==='string'?t.getPropertyValue(kebab(k)):undefined,set:(t,k,v)=>{if(k==='cssText')t.cssText=v;else t.setProperty(kebab(k),v);return true;}});
 }
 const compile=selector=>selector.split(',').map(s=>s.trim().split(/\s+/).map(part=>{const m={tag:null,id:null,classes:[],attrs:[]};part.replace(/^[a-zA-Z][\w-]*/,t=>{m.tag=t.toLowerCase();return '';}).replace(/\.([\w-]+)|#([\w-]+)|\[([\w-]+)(?:="([^"]*)")?\]/g,(_,c,id,a,v)=>{if(c)m.classes.push(c);else if(id)m.id=id;else m.attrs.push([a,v]);return '';});return m;}));
 const simple=(el,m)=>el instanceof Element&&(!m.tag||el.localName===m.tag)&&(!m.id||el.id===m.id)&&m.classes.every(c=>el.classList.contains(c))&&m.attrs.every(([a,v])=>{const got=el.getAttribute(a);return got!==null&&(v===undefined||got===v);});
 const matches=(el,chain)=>{if(!simple(el,chain.at(-1)))return false;let i=chain.length-2;for(let node=el.parent;i>=0&&node;node=node.parent)if(simple(node,chain[i]))i--;return i<0;};
 const queryAll=(root,selector)=>{const chains=compile(selector),out=[],walk=node=>{for(const child of node.children){if(chains.some(chain=>matches(child,chain)))out.push(child);walk(child);}};walk(root);return out;};
 class Element{
  constructor(tag){this.localName=tag.toLowerCase();this.tagName=tag.toUpperCase();this.attrs=new Map();this.children=[];this.parent=null;this.text='';this.listeners=new Map();this.dataset={};this.style=styles(this);this.styled=false;this.hidden=false;this.inert=false;this.tabIndex=-1;if(this.localName==='input')this.value='';}
  get id(){return this.attrs.get('id')??'';}
  set id(value){this.attrs.set('id',String(value));}
  get classList(){const names=()=>new Set((this.attrs.get('class')||'').split(/\s+/).filter(Boolean)),save=set=>this.attrs.set('class',[...set].join(' '));
   return {add:(...n)=>{const s=names();n.forEach(x=>s.add(x));save(s);},remove:(...n)=>{const s=names();n.forEach(x=>s.delete(x));save(s);},contains:n=>names().has(n),toggle:(n,force)=>{const s=names(),on=force===undefined?!s.has(n):!!force;if(on)s.add(n);else s.delete(n);save(s);return on;}};}
  setAttribute(name,value){value=String(value);if(name==='style'){this.style.cssText=value;return;}this.attrs.set(name,value);if(name.startsWith('data-'))this.dataset[camel(name.slice(5))]=value;if(name==='tabindex')this.tabIndex=Number(value);if(name==='hidden')this.hidden=true;}
  getAttribute(name){if(name==='style')return this.styled?this.style.cssText:null;return this.attrs.has(name)?this.attrs.get(name):null;}
  hasAttribute(name){return this.getAttribute(name)!==null;}
  removeAttribute(name){if(name==='style'){this.style.cssText='';this.styled=false;return;}this.attrs.delete(name);}
  toggleAttribute(name,force){const on=force===undefined?!this.attrs.has(name):!!force;if(on)this.attrs.set(name,'');else this.attrs.delete(name);return on;}
  append(...nodes){for(const node of nodes){node.remove();node.parent=this;this.children.push(node);}}
  remove(){if(!this.parent)return;const list=this.parent.children,at=list.indexOf(this);if(at>=0)list.splice(at,1);this.parent=null;}
  get firstElementChild(){return this.children[0]||null;}
  get parentNode(){return this.parent;}
  get textContent(){return this.text+this.children.map(child=>child.textContent).join('');}
  set textContent(value){this.children=[];this.text=String(value);}
  set innerHTML(html){this.children=[];this.text='';parse(html,this);}
  querySelectorAll(selector){return queryAll(this,selector);}
  querySelector(selector){return queryAll(this,selector)[0]||null;}
  closest(selector){const chains=compile(selector);for(let el=this;el instanceof Element;el=el.parent)if(chains.some(chain=>matches(el,chain)))return el;return null;}
  addEventListener(type,fn){if(!this.listeners.has(type))this.listeners.set(type,[]);this.listeners.get(type).push(fn);}
  removeEventListener(type,fn){const list=this.listeners.get(type)||[];if(list.includes(fn))list.splice(list.indexOf(fn),1);}
  dispatch(type,extra={}){const event={type,target:this,defaultPrevented:false,preventDefault(){event.defaultPrevented=true;},stopPropagation(){},...extra};for(let node=this;node;node=node.parent||node.host)for(const fn of [...(node.listeners?.get(type)||[])])fn.call(node,event);return event;}
  attachShadow(){this.shadowRoot=new ShadowRoot(this);return this.shadowRoot;}
  focus(){let top=this;while(top.parent)top=top.parent;(top instanceof ShadowRoot?top:document).activeElement=this;}
 }
 class ShadowRoot{
  constructor(host){this.host=host;this.children=[];this.activeElement=null;}
  set innerHTML(html){this.children=[];parse(html,this);}
  append(...nodes){for(const node of nodes){node.remove();node.parent=this;this.children.push(node);}}
  querySelectorAll(selector){return queryAll(this,selector);}
  querySelector(selector){return queryAll(this,selector)[0]||null;}
 }
 const VOID=new Set(['br','img','input','meta','link','hr','source','wbr']);
 function parse(html,parent){
  const stack=[parent],tokens=/<!--[\s\S]*?-->|<\/([a-zA-Z][\w:-]*)\s*>|<([a-zA-Z][\w:-]*)((?:\s+[^\s=>\/]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>"']+))?)*)\s*(\/?)>|([^<]+)/g;
  let m;
  while((m=tokens.exec(html))){
   const top=stack.at(-1);
   if(m[5]!==undefined){if(top instanceof Element)top.text+=decode(m[5]);continue;}
   if(m[1]){const name=m[1].toLowerCase(),at=stack.findLastIndex(node=>node.localName===name);if(at>0)stack.length=at;continue;}
   if(!m[2])continue;
   const el=new Element(m[2]);
   for(const a of m[3].matchAll(/([^\s=>\/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>"']+)))?/g))el.setAttribute(a[1],decode(a[2]??a[3]??a[4]??''));
   top.append(el);
   if(el.localName==='style'){const close=html.indexOf('</style>',tokens.lastIndex);el.text=html.slice(tokens.lastIndex,close<0?html.length:close);tokens.lastIndex=close<0?html.length:close+8;continue;}
   if(!m[4]&&!VOID.has(el.localName))stack.push(el);
  }
 }
 const html=new Element('html'),head=new Element('head'),body=new Element('body');html.append(head,body);
 const document={documentElement:html,head,body,activeElement:null,listeners:new Map(),
  createElement:tag=>new Element(tag),
  getElementById:id=>queryAll({children:[html]},'#'+id)[0]||null,
  querySelectorAll:selector=>queryAll({children:[html]},selector),
  querySelector:selector=>queryAll({children:[html]},selector)[0]||null,
  addEventListener(type,fn){if(!this.listeners.has(type))this.listeners.set(type,[]);this.listeners.get(type).push(fn);},
  removeEventListener(type,fn){const list=this.listeners.get(type)||[];if(list.includes(fn))list.splice(list.indexOf(fn),1);},
  key(key){const event={key,shiftKey:false,defaultPrevented:false,preventDefault(){event.defaultPrevented=true;},stopPropagation(){}};for(const fn of [...(this.listeners.get('keydown')||[])])fn(event);return event;}};
 return {document,html,head,body,Element,ShadowRoot};
}
// a window's own listeners (resize), shared by the fixtures below
function windowEvents(){
 const listeners=new Map();
 return {listeners,
  addEventListener:(type,fn)=>{if(!listeners.has(type))listeners.set(type,[]);listeners.get(type).push(fn);},
  removeEventListener:(type,fn)=>{const list=listeners.get(type)||[];if(list.includes(fn))list.splice(list.indexOf(fn),1);},
  dispatchEvent:event=>{for(const fn of [...(listeners.get(event.type)||[])])fn(event);return true;}};
}

// ---- the welcome page: welcome.html's markup in the fake DOM and its scripts in its own order. By default the school's
// address logic (school-address.js, tested in school-sites.test.cjs) and site.js are stood in for; real:true runs every
// script the page lists, with only the browser stood in for.
const WELCOME_SCRIPTS=['site.js','school-address.js','first-run-art.js','first-run-layout.js','welcome.js'];
function welcome({saved='',tabs=[],open,width=1366,height=650,motion,real=false,grant=true,setFails=false,queryFails=false,animate=false}={}){
 const dom=fakeDom(),{document,body}=dom,source=read('welcome.html');
 body.innerHTML=source.slice(source.indexOf('<body>')+6,source.indexOf('</body>')).replace(/<script\b[^>]*>\s*<\/script>/g,'');
 const store={},log=[],calls=[],queries=[],requests=[],assigned=[],animations=[],events=windowEvents();
 if(real&&saved)store['reserve:school']=saved;
 const chrome={
  runtime:{id:'test',getURL:file=>'chrome-extension://test/'+file,async sendMessage(message){log.push(['message',json(message)]);return {ok:true,origin:message.origin};}},
  storage:{local:{
   async get(keys){const list=typeof keys==='string'?[keys]:Array.isArray(keys)?keys:Object.keys(keys||{});return json(Object.fromEntries(list.filter(key=>key in store).map(key=>[key,store[key]])));},
   async set(values){if(setFails&&Object.hasOwn(values,KEY))throw Error('Storage unavailable');log.push(['set',json(values)]);Object.assign(store,json(values));},
   async remove(keys){for(const key of [].concat(keys))delete store[key];}}},
  tabs:{async query(query){queries.push(json(query));if(queryFails)throw Error('Tabs unavailable');return json(tabs);},async create(details){log.push(['tab',details.url]);return {id:3,...details};}},
  permissions:{request(query){requests.push(json(query));log.push(['request',json(query)]);return Promise.resolve(grant);},async contains(){return grant;},async remove(){return true;}}
 };
 const location={href:'chrome-extension://test/welcome.html',origin:'chrome-extension://test',protocol:'chrome-extension:',pathname:'/welcome.html',search:'',hash:'',assign(url){log.push(['assign',url]);assigned.push(url);}};
 const context=vm.createContext({document,location,chrome,URL,URLSearchParams,console,setTimeout,clearTimeout,innerWidth:width,innerHeight:height,
  matchMedia:()=>({matches:motion==='reduce',addEventListener(){},removeEventListener(){}}),...events});
 context.window=context;context.self=context;
 if(!real){
  context.ReserveSite={supported:url=>/^https:\/\/[a-z0-9-]+\.instructure\.com\//.test(url)&&!/^https:\/\/community\./.test(url)};
  context.ReserveSchool={
   async saved(){const value=await saved;if(value instanceof Error)throw value;return value;},
   open(text,options){calls.push({text,options});log.push(['open',text]);const r=typeof open==='function'?open(text,options):open;return r===undefined?Promise.resolve({ok:true,origin:new URL(text).origin}):Promise.resolve(r);}
  };
 }
 const $=id=>document.getElementById(id),cam=$('cam');
 let walked;const walk=new Promise(resolve=>{walked=resolve;});
 if(animate){
  const fake=(el,finished=Promise.resolve())=>{el.animate=(frames,options)=>{animations.push({id:el.id,frames:json(frames),options:json(options)});return {finished};};};
  for(const id of ['school-form','near-bench','near-tier'])fake($(id));fake(cam,walk);
 }
 const scripts=[...source.matchAll(/<script\b[^>]*\bsrc="([^"]+)"/g)].map(([,file])=>file);
 for(const file of scripts)if(real||!['site.js','school-address.js'].includes(file))vm.runInContext(read(file),context,{filename:file});
 return {dom,document,body,context,store,log,calls,queries,requests,assigned,animations,events,$,cam,walked,
  form:$('school-form'),field:$('school-url'),go:$('school-go'),status:$('school-status'),
  submit(){return $('school-form').dispatch('submit');},
  kinds:()=>log.map(([kind])=>kind)};
}
const gate=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b;});return {promise,resolve,reject};};

test('welcome.html: one form on the drawn studio, local scripts in their order and nothing inline',()=>{
 const html=read('welcome.html'),css=read('welcome.css');
 assert.deepEqual([...html.matchAll(/<script\b[^>]*\bsrc="([^"]+)"/g)].map(([,file])=>file),WELCOME_SCRIPTS);
 const scripts=[...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
 assert.equal(scripts.length,WELCOME_SCRIPTS.length,'every script is a file');
 for(const [,attrs,body] of scripts){assert.match(attrs,/\bsrc="/);assert.equal(body.trim(),'','no inline script');}
 assert.doesNotMatch(html,/\son[a-z]+\s*=/i,'no inline event handler');
 for(const [,value] of html.matchAll(/\b(?:src|href)\s*=\s*"([^"]*)"/gi)){
  assert.doesNotMatch(value,/^(?:[a-z][\w+.-]*:|\/\/)/i,'no remote or scripted reference: '+value);
  assert.ok(fs.existsSync(path.join(__dirname,'../extension',value)),'a file of the extension: '+value);
 }
 for(const [,value] of css.matchAll(/url\(\s*["']?([^"')]+)/gi)){assert.doesNotMatch(value,/^(?:[a-z][\w+.-]*:|\/\/)/i,value);assert.ok(fs.existsSync(path.join(__dirname,'../extension',value)),value);}
 assert.match(css,/:focus-visible\s*\{[^}]*outline\s*:/,'a keyboard focus ring');
 assert.match(css,/@media\s*\(prefers-reduced-motion\s*:\s*reduce\)\s*\{/,'motion is held for a reduced-motion setting');
 // the one form: a heading, a labelled field, a named submit button and a status line, all outside the drawing
 const h=welcome(),form=h.form;
 assert.equal(form.localName,'form');assert.equal(h.$('studio').getAttribute('aria-labelledby'),'school-title');
 assert.equal(h.$('school-title').localName,'h1');assert.equal(h.$('school-title').closest('#school-form'),form);
 assert.equal(h.field.localName,'input');assert.equal(h.field.closest('#school-form'),form);
 assert.ok(h.document.documentElement.querySelectorAll('label').some(label=>label.getAttribute('for')==='school-url'),'the field has a label');
 assert.match(h.field.getAttribute('aria-describedby'),/\bschool-status\b/);
 assert.equal(h.go.localName,'button');assert.equal(h.go.getAttribute('type'),'submit');assert.equal(h.go.getAttribute('aria-label'),'Open my Canvas');assert.equal(h.go.closest('#school-form'),form,'Go and Enter both submit the form');
 assert.equal(h.status.getAttribute('role'),'status');assert.equal(h.status.getAttribute('aria-live'),'polite');
 for(const id of ['room','pony','far-bench','sketchbook','tea','near-tier','near-bench','school-line','school-lock'])assert.equal(h.$(id).getAttribute('aria-hidden'),'true',id+' is drawing only');
 assert.equal(form.closest('[aria-hidden="true"]'),null);
});

test('welcome.js draws the room as far() places it for the window and follows a resize',async()=>{
 const h=welcome();await settle();
 const far=Layout.far(ART,1366,650);
 assert.equal(h.cam.style.transform,T(far.tx,far.ty,far.s));assert.equal(h.$('studio').classList.contains('ready'),true);
 assert.match(h.$('room').firstElementChild.getAttribute('viewBox'),/^0 0 1840 1040$/);
 assert.equal(h.go.firstElementChild.localName,'svg','the drawn button');
 assert.equal(h.form.style.left,(ART.can[0]+ART.first.at[0])+'px');assert.equal(h.form.style.top,(ART.can[1]+ART.first.at[1])+'px');
 for(const id of ['near-bench','near-tier'])assert.equal(h.$(id).style.transform,'translateY(650px)',id+' waits below the window');
 h.context.innerWidth=1920;h.context.innerHeight=970;h.context.dispatchEvent({type:'resize'});
 const wide=Layout.far(ART,1920,970);assert.equal(h.cam.style.transform,T(wide.tx,wide.ty,wide.s));
});

test('welcome: the field is filled from the saved school, else from the most recent open Canvas tab, else left empty',async()=>{
 const tabs=[{url:'https://old.instructure.com/courses/1',lastAccessed:5},{url:'https://community.instructure.com/t5/x',lastAccessed:50},{url:'https://new.instructure.com/',lastAccessed:9},{url:'https://example.com/',lastAccessed:70}];
 const saved=welcome({saved:'https://my-school.instructure.com',tabs});await settle();
 assert.equal(saved.field.value,'my-school.instructure.com','the host is shown, not the whole address');
 assert.deepEqual(saved.queries,[],'no tab is looked at when a school was chosen before');assert.equal(saved.document.activeElement,saved.go,'a known address is one press away');
 for(const failed of ['',Error('Storage unavailable')]){
  const open=welcome({saved:failed,tabs});await settle();
  assert.equal(open.field.value,'new.instructure.com','the Canvas tab used last (not another instructure.com site)');
  assert.deepEqual(open.queries,[{url:'https://*.instructure.com/*'}]);assert.equal(open.document.activeElement,open.go);
 }
 for(const options of [{},{tabs:[{url:'https://community.instructure.com/'}]},{queryFails:true}]){
  const none=welcome(options);await settle();
  assert.equal(none.field.value,'');assert.equal(none.document.activeElement,none.field,'nothing known: the field is ready for typing');
 }
});

test('welcome: an address typed before the saved one arrives is kept',async()=>{
 const late=gate(),h=welcome({saved:late.promise});await settle();
 h.field.value='typed.instructure.com';h.field.dispatch('input');late.resolve('https://saved.instructure.com');await settle();
 assert.equal(h.field.value,'typed.instructure.com');
});

test('welcome: an empty field shows the hint and opens nothing',async()=>{
 for(const value of ['','   ']){
  const h=welcome();await settle();h.field.value=value;
  const event=h.submit();await settle();
  assert.equal(event.defaultPrevented,true,'the form never navigates by itself');
  assert.equal(h.status.textContent,'Type your school’s Canvas address, such as school.instructure.com.');
  assert.deepEqual(h.calls,[]);assert.deepEqual(h.assigned,[]);assert.equal(h.store[KEY],undefined);
  assert.notEqual(h.go.getAttribute('aria-busy'),'true');assert.equal(h.document.activeElement,h.field);
  h.field.dispatch('input');assert.equal(h.status.textContent,'','typing clears the hint');
 }
});

test('welcome: "Open my Canvas" asks ReserveSchool in the submit itself, before any wait, and adds https:// to a bare host',async()=>{
 const pending=gate(),h=welcome({open:()=>pending.promise});await settle();
 h.field.value='  canvas.my-college.edu  ';
 const event=h.submit();
 assert.equal(h.calls.length,1,'called synchronously, so the browser can show its permission prompt for this press');
 assert.equal(h.calls[0].text,'https://canvas.my-college.edu');assert.equal(h.calls[0].options.defer,true,'the page goes to Canvas itself');
 assert.equal(event.defaultPrevented,true);assert.equal(h.go.getAttribute('aria-busy'),'true');
 h.calls[0].options.onAsk('canvas.my-college.edu');
 assert.equal(h.status.textContent,'Your browser is asking to allow Canvas Harness on canvas.my-college.edu.');
 h.submit();await settle();assert.equal(h.calls.length,1,'a second press while the first is asking does nothing');
 pending.resolve({ok:true,origin:'https://canvas.my-college.edu'});await settle();
 assert.deepEqual(h.assigned,['https://canvas.my-college.edu/?reserve=welcome']);
 for(const typed of ['https://school.instructure.com/courses/4','http://canvas.my-college.edu']){
  const again=welcome({open:{ok:false,message:'No.'}});await settle();again.field.value=typed;again.submit();
  assert.equal(again.calls[0].text,typed,'an address with its scheme goes as typed (ReserveSchool checks it)');
 }
});

test('welcome: a refused, failed or empty answer shows its message, leaves no note and stays on the page',async()=>{
 for(const [answer,message] of [
  [{ok:false,message:'Not allowed, so Canvas Harness stays off on that site.'},'Not allowed, so Canvas Harness stays off on that site.'],
  [{ok:false},'Could not open Canvas. Try again.'],
  [()=>{throw Error('Storage unavailable');},'Storage unavailable'],
  [()=>Promise.reject(Error('Could not register your school’s Canvas site. Try again.')),'Could not register your school’s Canvas site. Try again.'],
  [()=>null,'Could not open Canvas. Try again.']
 ]){
  let reply=answer;const h=welcome({open:(...args)=>typeof reply==='function'?reply(...args):reply});await settle();
  h.field.value='canvas.my-college.edu';h.submit();await settle();
  assert.equal(h.status.textContent,message);assert.equal(h.go.getAttribute('aria-busy'),'false');assert.equal(h.document.activeElement,h.field);
  assert.equal(h.store[KEY],undefined,'no note');assert.deepEqual(h.assigned,[]);assert.equal(h.cam.style.transform,T(...(f=>[f.tx,f.ty,f.s])(Layout.far(ART,1366,650))),'no walk');
  assert.equal(h.$('room').querySelector('.cface').style.transform,'','the canvas keeps its drawn shape');
  // the page is not stuck: the next press is asked again, and goes
  reply={ok:true,origin:'https://canvas.my-college.edu'};h.submit();await settle();
  assert.equal(h.calls.length,2);assert.deepEqual(h.assigned,['https://canvas.my-college.edu/?reserve=welcome']);
 }
});

test('welcome: a successful open leaves the note (fresh only when no school was saved before) and then goes to that Canvas in this tab',async()=>{
 for(const [options,fresh] of [[{tabs:[{url:ORIGIN+'/courses/1'}]},true],[{saved:ORIGIN},false],[{saved:Error('Storage unavailable'),tabs:[{url:ORIGIN+'/'}]},true]]){
  const h=welcome(options);await settle();assert.equal(h.field.value,'school.instructure.com');
  h.submit();await settle();
  assert.deepEqual(h.kinds(),['open','set','assign'],'the note is down before the page leaves; no new tab');
  assert.deepEqual(Object.keys(h.log[1][1]),[KEY]);
  const note=h.store[KEY];assert.deepEqual(Object.keys(note).sort(),['at','fresh']);assert.equal(note.fresh,fresh);assert.equal(typeof note.at,'number');
  assert.deepEqual(h.assigned,[CANVAS]);
  // gone: nothing more is asked, and the room no longer follows the window
  const view=h.cam.style.transform;h.submit();h.context.innerWidth=1920;h.context.dispatchEvent({type:'resize'});await settle();
  assert.equal(h.calls.length,1);assert.equal(h.assigned.length,1);assert.equal(h.cam.style.transform,view);
 }
 const custom=welcome({open:{ok:true,origin:'https://canvas.my-college.edu'}});await settle();custom.field.value='canvas.my-college.edu';custom.submit();await settle();
 assert.deepEqual(custom.assigned,['https://canvas.my-college.edu/?reserve=welcome'],'the address ReserveSchool approved');
 const unsaved=welcome({setFails:true,tabs:[{url:ORIGIN+'/'}]});await settle();unsaved.submit();await settle();
 assert.equal(unsaved.store[KEY],undefined);assert.deepEqual(unsaved.assigned,[CANVAS],'without the note Canvas still opens, as it is');
});

test('welcome after a first run has ended (its done record there): Canvas opens with no note and no flag',async()=>{
 for(const options of [{tabs:[{url:ORIGIN+'/courses/1'}]},{saved:ORIGIN}]){
  const h=welcome(options);h.store[DONE]={at:1};await settle();
  h.submit();await settle();
  assert.deepEqual(h.kinds(),['open','assign'],'no note is written');
  assert.equal(h.store[KEY],undefined);assert.deepEqual(h.store[DONE],{at:1});
  assert.deepEqual(h.assigned,[ORIGIN+'/'],'Canvas itself, without ?reserve=welcome');
 }
});

test('welcome: the walk up to the canvas ends in the view the studio on Canvas begins with',async()=>{
 for(const [width,height] of [[1366,650],[960,900],[1840,860]]){
  const h=welcome({width,height,motion:'reduce',tabs:[{url:ORIGIN+'/'}]});await settle();h.submit();await settle();
  const N=Layout.near(ART,width,height),at=width+'x'+height;
  assert.equal(h.cam.style.transform,T(N.tx,N.ty,N.s),at);assert.equal(h.form.style.visibility,'hidden');assert.equal(h.form.style.pointerEvents,'none');
  for(const id of ['near-bench','near-tier'])assert.equal(h.$(id).style.transform,'none',at+' '+id);
  assert.equal(h.$('near-tier').hidden,N.rows!==2,at+': the second tier only with two rows');
  // on the way the canvas took the window's own shape, at once under reduced motion: its face and shade, and its ledge
  const form=Layout.shape(ART,N.f),room=h.$('room');
  for(const name of ['cface','cshade','cledge']){
   const found=room.querySelectorAll('.'+name);assert.equal(found.length,({cface:2,cshade:1,cledge:1})[name],at+': .'+name);
   for(const el of found){assert.equal(el.style.transform,name==='cledge'?form.ledge:form.face,at+' .'+name);assert.equal(el.style.transition,'none',at+' .'+name);}
  }
  // the studio on the student's page stands exactly there
  const s=await studio({width,height}),back=s.root.querySelector('.cam'),bench=s.root.querySelector('.bench');
  assert.equal(back.style.transform,h.cam.style.transform,at+': the same view');
  for(const key of ['left','top','width','height'])assert.equal(bench.style[key],h.$('near-bench').style[key],at+': bench '+key);
  const backRoom=s.html.children.find(el=>el.id==='reserve-first-run-back').shadowRoot;
  // (the ledge stands before the page: in the studio it is in the front layer)
  for(const name of ['cface','cshade','cledge']){
   const mine=name==='cledge'?s.root.querySelector('.cam .cledge'):backRoom.querySelector('.'+name);
   assert.equal(mine.style.transform,room.querySelector('.'+name).style.transform,at+': the same canvas shape, .'+name);
  }
  assert.deepEqual(h.assigned,[CANVAS]);
 }
});

test('welcome: with motion the page leaves only when the walk is over',async()=>{
 const h=welcome({animate:true,tabs:[{url:ORIGIN+'/'}]});await settle();h.submit();await settle();
 assert.deepEqual(h.kinds(),['open','set'],'the note is down; the walk is under way');assert.deepEqual(h.assigned,[]);
 const far=Layout.far(ART,1366,650),near=Layout.near(ART,1366,650),walk=h.animations.find(a=>a.id==='cam');
 assert.deepEqual(walk.frames,[{transform:T(far.tx,far.ty,far.s)},{transform:T(near.tx,near.ty,near.s)}]);
 assert.deepEqual(h.animations.find(a=>a.id==='school-form').frames,[{opacity:1},{opacity:0}],'the words fade');
 // the canvas takes the window's own shape along the walk, in the walk's time
 const form=Layout.shape(ART,near.f);
 for(const name of ['cface','cshade','cledge']){
  const found=h.$('room').querySelectorAll('.'+name);assert.equal(found.length,({cface:2,cshade:1,cledge:1})[name],'.'+name);
  for(const el of found){assert.equal(el.style.transform,name==='cledge'?form.ledge:form.face,'.'+name);assert.equal(el.style.transition,'transform 780ms cubic-bezier(.6,0,.2,1)','.'+name);}
 }
 h.walked();await settle();assert.deepEqual(h.assigned,[CANVAS]);
});

test('welcome with its own scripts: a school\'s own address asks the browser in the submit itself and goes there once registered',async()=>{
 const h=welcome({real:true});await settle();assert.equal(h.field.value,'');
 h.field.value='canvas.my-college.edu';h.submit();
 assert.deepEqual(h.requests,[{origins:['https://canvas.my-college.edu/*']}],'the permission prompt belongs to this press');
 assert.equal(h.status.textContent,'Your browser is asking to allow Canvas Harness on canvas.my-college.edu.');
 await settle();
 assert.deepEqual(h.store['reserve:sites'],['https://canvas.my-college.edu']);
 assert.ok(h.log.some(([kind,message])=>kind==='message'&&message.type==='ch-school-ready'&&message.origin==='https://canvas.my-college.edu'),'registered before Canvas opens');
 assert.equal(h.store[KEY].fresh,true);assert.deepEqual(h.assigned,['https://canvas.my-college.edu/?reserve=welcome']);
 assert.ok(h.kinds().indexOf('assign')>h.kinds().lastIndexOf('set'));assert.equal(h.kinds().includes('tab'),false,'no second tab');
 const denied=welcome({real:true,grant:false});await settle();denied.field.value='canvas.my-college.edu';denied.submit();await settle();
 assert.equal(denied.status.textContent,'Not allowed, so Canvas Harness stays off on that site.');assert.equal(denied.store[KEY],undefined);assert.deepEqual(denied.assigned,[]);
 const known=welcome({real:true,saved:ORIGIN});await settle();assert.equal(known.field.value,'school.instructure.com');
 known.submit();await settle();assert.deepEqual(known.requests,[],'an instructure.com school needs no prompt');
 assert.equal(known.store[KEY].fresh,false);assert.deepEqual(known.assigned,[CANVAS]);
});

// ---- one Canvas page: site.js and first-run.js as the manifest runs them, a fake clock, chrome.storage and a worker
function page({href=ORIGIN+'/',saved={},width=1840,height=860,top=true,reply,month=11,gate=false,motion,measuring=false}={}){
 const dom=fakeDom(),{document,html,body}=dom,store=json(saved),messages=[],reads=[],warnings=[],replaced=[],events=windowEvents();
 const clock={start:Date.UTC(2026,month,15,17),now:Date.UTC(2026,month,15,17),seq:0,timers:new Map()};
 let open=null;const opened=new Promise(resolve=>{open=resolve;});
 const local={
  async get(keys){reads.push(json(keys));if(gate)await opened;const list=typeof keys==='string'?[keys]:keys;return json(Object.fromEntries(list.filter(key=>key in store).map(key=>[key,store[key]])));},
  async set(values){Object.assign(store,json(values));},
  async remove(keys){for(const key of [].concat(keys))delete store[key];}
 };
 const url=new URL(href),location={get href(){return url.href;},get pathname(){return url.pathname;},get search(){return url.search;},get hash(){return url.hash;},get origin(){return url.origin;}};
 let context;
 const respond=message=>{
  if(message?.type==='first-run'){
   if(reply!==undefined)return typeof reply==='function'?reply(message):reply;
   // the worker puts the drawing and the studio into the page (background.js, chrome.scripting.executeScript)
   for(const file of FILES)vm.runInContext(read(file),context,{filename:file});
   return {ok:true};
  }
  if(message?.target==='ch-appearance')return {ok:true};
  // (nothing else: the first run asks the worker about no download)
  throw Error('Unexpected page request');
 };
 const chrome={runtime:{id:'test',getURL:file=>'chrome-extension://test/'+file,async sendMessage(message){messages.push(json(message));return respond(message);}},storage:{local}};
 class FakeDate extends Date{constructor(...args){if(args.length)super(...args);else super(clock.now);}static now(){return clock.now;}}
 const setTimeout=(fn,ms=0)=>{const id=++clock.seq;clock.timers.set(id,{fn,at:clock.now+(Number(ms)||0)});return id;},clearTimeout=id=>{clock.timers.delete(id);};
 context=vm.createContext({document,location,chrome,URL,URLSearchParams,Date:FakeDate,Event:class{constructor(type){this.type=type;}},MutationObserver:class{observe(){}disconnect(){}},
  console:{log(){},info(){},warn:(...args)=>warnings.push(args.map(String).join(' ')),error:(...args)=>warnings.push(args.map(String).join(' '))},
  innerWidth:width,innerHeight:height,performance:{now:()=>clock.now-clock.start},setTimeout,clearTimeout,
  requestAnimationFrame:fn=>setTimeout(()=>fn(clock.now-clock.start),16),cancelAnimationFrame:clearTimeout,
  matchMedia:()=>({matches:motion==='reduce',addEventListener(){},removeEventListener(){}}),
  history:{state:null,replaceState(_state,_title,next){replaced.push(next);const to=new URL(next,url.href);url.href=to.href;}},...events});
 context.window=context;context.self=context;context.top=top?context:{};
 // (asked for by one test: elements and ranges that can be measured, each answering with the rect it is drawn at)
 if(measuring){class Rect{constructor(x=0,y=0,w=0,h=0){Object.assign(this,{x,y,width:w,height:h,left:x,top:y,right:x+w,bottom:y+h});}}
  dom.Element.prototype.getBoundingClientRect=function(){return new Rect(...(this.drawn||[]));};context.Element=dom.Element;context.DOMRect=Rect;
  context.Range=class{constructor(node,drawn){this.commonAncestorContainer=node;this.drawn=drawn;}getBoundingClientRect(){return new Rect(...(this.drawn||[]));}};}
 vm.runInContext(read('site.js'),context,{filename:'site.js'});
 const advance=async ms=>{const end=clock.now+ms;for(;;){let next=null;for(const entry of clock.timers)if(entry[1].at<=end&&(!next||entry[1].at<next[1].at))next=entry;if(!next)break;clock.timers.delete(next[0]);clock.now=next[1].at;next[1].fn();await settle();}clock.now=end;};
 return {dom,document,html,body,store,messages,reads,warnings,replaced,windowListeners:events.listeners,clock,context,location,advance,open,
  run:()=>vm.runInContext(read('first-run.js'),context,{filename:'first-run.js'}),
  get FR(){return context.ReserveFirstRun;},
  writes:()=>messages.filter(message=>message.target==='ch-appearance')};
}
// the page with the studio up: a note is on this device and the dashboard opened
async function studio(options={}){
 const p=page({...options,saved:{[KEY]:options.note||{at:1,fresh:true},...options.saved}});
 if(options.bodyStyle)p.body.style.setProperty(...options.bodyStyle);
 p.run();await settle();
 assert.equal(p.FR.state,'on','the studio mounted');assert.deepEqual(p.warnings,[]);
 const front=p.html.children.find(el=>el.id==='reserve-first-run'),root=front.shadowRoot;
 return Object.assign(p,{front,root,stage:root.querySelector('.stage'),looks:root.querySelectorAll('.look'),mode:root.querySelector('.mode'),modeButtons:root.querySelectorAll('.mode button'),keepButton:root.querySelector('.keep')});
}
const lookAt=(s,scene)=>s.looks[ART.looks.findIndex(look=>look.scene===scene)];

// ---- first-run.js: the page start
test('first-run.js without a note makes one storage read and nothing else',async()=>{
 const p=page();p.run();
 assert.equal(p.html.classList.contains('ch-first-run'),false,'an ordinary dashboard visit is not hidden for a moment');
 await settle();
 assert.deepEqual(p.reads,[[KEY,'reserve:enabled']]);assert.deepEqual(p.messages,[]);
 assert.equal(p.html.classList.contains('ch-first-run'),false);assert.equal(p.FR.state,'none');
});

test('first-run.js with a note on the dashboard marks <html> and asks the worker once for the studio',async()=>{
 for(const href of [ORIGIN+'/',ORIGIN+'/dashboard',ORIGIN+'/dashboard/?x=1','https://canvas.school.edu/']){
  const p=page({href,saved:{[KEY]:{at:1,fresh:true}},reply:{ok:true}});p.run();await settle();
  assert.equal(p.html.classList.contains('ch-first-run'),true,href);
  assert.deepEqual(p.messages,[{type:'first-run',op:'load'}],href);
  assert.deepEqual(json(p.FR.note),{at:1,fresh:true});assert.equal(p.FR.state,'loading');
  p.run();await settle();assert.equal(p.reads.length,1,'a second run of the file does nothing');assert.equal(p.messages.length,1);
 }
});

test('?reserve=welcome hides the page at once, before storage answers, and shows it again when there is no note',async()=>{
 const p=page({href:CANVAS,gate:true});p.run();
 assert.equal(p.html.classList.contains('ch-first-run'),true,'set synchronously, before any storage answer');
 await settle();assert.equal(p.html.classList.contains('ch-first-run'),true,'still waiting for storage');
 p.open();await settle();
 assert.equal(p.html.classList.contains('ch-first-run'),false);assert.deepEqual(p.messages,[]);assert.equal(p.FR.state,'none');
 const q=page({href:CANVAS,saved:{[KEY]:{at:1,fresh:true}},reply:{ok:true}});q.run();await settle();
 assert.equal(q.html.classList.contains('ch-first-run'),true);assert.deepEqual(q.messages,[{type:'first-run',op:'load'}]);
});

test('first-run.js does nothing off the dashboard, in a sub-frame, with Canvas Harness switched off on Canvas or in a small window',async()=>{
 const note={[KEY]:{at:1,fresh:true}};
 for(const href of [ORIGIN+'/courses/7',ORIGIN+'/courses/7/assignments/3?reserve=welcome',ORIGIN+'/calendar?reserve=welcome']){
  const p=page({href,saved:note,reply:{ok:true}});p.run();await settle();
  assert.deepEqual(p.reads,[],href);assert.deepEqual(p.messages,[],href);assert.equal(p.html.classList.contains('ch-first-run'),false,href);assert.equal(p.FR,undefined,href);
 }
 const frame=page({href:CANVAS,saved:note,top:false,reply:{ok:true}});frame.run();await settle();
 assert.deepEqual(frame.reads,[]);assert.deepEqual(frame.messages,[]);assert.equal(frame.html.classList.contains('ch-first-run'),false);assert.equal(frame.FR,undefined);
 const off=page({href:CANVAS,saved:{...note,'reserve:enabled':false},reply:{ok:true}});off.run();await settle();
 assert.deepEqual(off.messages,[]);assert.equal(off.html.classList.contains('ch-first-run'),false);assert.equal(off.FR.state,'none');
 for(const [width,height] of [[639,860],[1840,439],[600,400]]){
  const small=page({href:CANVAS,saved:note,width,height,reply:{ok:true}});small.run();await settle();
  assert.deepEqual(small.messages,[],width+'x'+height);assert.equal(small.html.classList.contains('ch-first-run'),false,width+'x'+height);
  assert.deepEqual(small.store[KEY],{at:1,fresh:true},'the note waits for a larger window');
 }
 const edge=page({saved:note,width:640,height:440,reply:{ok:true}});edge.run();await settle();assert.deepEqual(edge.messages,[{type:'first-run',op:'load'}],'640 by 440 is large enough');
});

test('a refused, failed or empty worker reply shows the page again',async()=>{
 for(const reply of [{ok:false,error:'No first run is under way.'},()=>{throw Error('Worker unavailable');},()=>undefined,{ok:'yes'}]){
  const p=page({href:CANVAS,saved:{[KEY]:{at:1,fresh:true}},reply});p.run();await settle();
  assert.equal(p.messages.length,1);assert.equal(p.html.classList.contains('ch-first-run'),false,String(reply));assert.equal(p.FR.state,'none');
 }
});

// ---- the worker (background.js), set up as school-sites.test.cjs sets it up
const ID='a'.repeat(32),manifest=JSON.parse(read('manifest.json'));
function emitter(){const listeners=[];return {listeners,addListener:fn=>listeners.push(fn),removeListener:fn=>{const i=listeners.indexOf(fn);if(i>=0)listeners.splice(i,1);},emit:(...args)=>listeners.map(fn=>fn(...args))};}
function worker({saved={},sites=[],granted=[],hold=false}={}){
 const store={'reserve:sites':sites,...json(saved)},perms=new Set(granted),executed=[],reads=[],log=[],opened=[];
 let release=()=>{};const held=hold?new Promise(resolve=>{release=resolve;}):null;
 const runtime={id:ID,onConnect:emitter(),onMessage:emitter(),onInstalled:emitter(),onStartup:emitter(),getURL:file=>'chrome-extension://'+ID+'/'+file,getManifest:()=>manifest};
 const chrome={runtime,
  storage:{onChanged:emitter(),local:{
   async get(keys){reads.push(json(keys));const list=keys==null?Object.keys(store):typeof keys==='string'?[keys]:Array.isArray(keys)?keys:Object.keys(keys);return json(Object.fromEntries(list.filter(key=>key in store).map(key=>[key,store[key]])));},
   async set(values){if(Object.hasOwn(values,KEY))log.push(['set',json(values)]);Object.assign(store,json(values));},
   async remove(keys){for(const key of [].concat(keys))delete store[key];}}},
  permissions:{async contains(query){if(held)await held;return query.origins.every(origin=>perms.has(origin));},onAdded:emitter(),onRemoved:emitter()},
  scripting:{getRegisteredContentScripts:async()=>[],unregisterContentScripts:async()=>{},registerContentScripts:async()=>{},async executeScript(options){executed.push(json(options));return [{frameId:0,result:null}];}},
  tabs:{async create(details){log.push(['open',details.url]);opened.push(details.url);return {id:9,...details};},get:async id=>({id})}};
 const fake={ReserveFeatures:require('../extension/features.js'),chrome,importScripts:()=>{},crypto:crypto.webcrypto,URL,Intl,setTimeout,clearTimeout,AbortSignal,TextEncoder,fetch:async()=>{throw Error('no network');}};
 fake.globalThis=fake;vm.runInNewContext(read('site.js'),fake,{filename:'site.js'});vm.runInNewContext(read('background.js'),fake,{filename:'background.js'});
 const ask=async(message,sender)=>{const replies=[],handled=runtime.onMessage.emit(message,sender,value=>replies.push(json(value)));await settle();return {replies,handled:handled.filter(value=>value===true).length};};
 const readNote=()=>reads.some(keys=>keys===KEY||(Array.isArray(keys)&&keys.includes(KEY))||(keys&&typeof keys==='object'&&!Array.isArray(keys)&&KEY in keys));
 return {store,executed,reads,readNote,log,opened,runtime,ask,release};
}
const SENDER={id:ID,tab:{id:7},frameId:0,url:CANVAS};

test('background: an install opens the welcome page and leaves no note (the page leaves it); an update does neither',async()=>{
 const w=worker();
 for(const reason of ['update','chrome_update','shared_module_update'])w.runtime.onInstalled.emit({reason});
 await settle();assert.deepEqual(w.log,[]);assert.equal(w.store[KEY],undefined);
 w.runtime.onInstalled.emit({reason:'install'});await settle();
 assert.deepEqual(w.log,[['open','chrome-extension://'+ID+'/welcome.html']],'the address is asked first; the first run follows on Canvas');
 assert.equal(w.store[KEY],undefined);
});

test('background: a first-run request from a trusted Canvas top frame gets exactly the three files in that frame',async()=>{
 const w=worker({saved:{[KEY]:{at:1,fresh:true}}});
 let r=await w.ask({type:'first-run',op:'load'},SENDER);
 assert.equal(r.handled,1);assert.deepEqual(r.replies,[{ok:true}]);
 assert.deepEqual(w.executed,[{target:{tabId:7,frameIds:[0]},files:FILES}]);
 r=await w.ask({type:'first-run',op:'load'},{...SENDER,documentId:'doc-1'});
 assert.deepEqual(r.replies,[{ok:true}]);assert.deepEqual(w.executed[1],{target:{tabId:7,documentIds:['doc-1']},files:FILES},'the very document that asked');
 for(const file of FILES)assert.ok(fs.existsSync(path.join(__dirname,'../extension',file)),file);
 // a school's own Canvas address counts once the student added it and the browser allows it
 const custom=worker({saved:{[KEY]:{at:1,fresh:true}},sites:['https://canvas.school.edu'],granted:['https://canvas.school.edu/*']});
 r=await custom.ask({type:'first-run',op:'load'},{...SENDER,url:'https://canvas.school.edu/?reserve=welcome'});
 assert.deepEqual(r.replies,[{ok:true}]);assert.deepEqual(custom.executed,[{target:{tabId:7,frameIds:[0]},files:FILES}]);
});

test('background: a first-run request waits for the school sites to load before it judges the page',async()=>{
 const w=worker({saved:{[KEY]:{at:1,fresh:true}},sites:['https://canvas.school.edu'],granted:['https://canvas.school.edu/*'],hold:true});
 const r=await w.ask({type:'first-run',op:'load'},{...SENDER,url:'https://canvas.school.edu/'});
 assert.deepEqual(r.replies,[]);assert.deepEqual(w.executed,[]);assert.equal(w.readNote(),false,'nothing is read before the sites are known');
 w.release();await settle();
 assert.deepEqual(r.replies,[{ok:true}]);assert.deepEqual(w.executed,[{target:{tabId:7,frameIds:[0]},files:FILES}]);
});

test('background: first-run requests from anything else, of any other shape, or with no note are refused before injecting',async()=>{
 const refused=[
  ['a foreign extension',{type:'first-run',op:'load'},{...SENDER,id:'b'.repeat(32)}],
  ['a sub-frame',{type:'first-run',op:'load'},{...SENDER,frameId:1}],
  ['no frame id',{type:'first-run',op:'load'},{...SENDER,frameId:undefined}],
  ['no tab',{type:'first-run',op:'load'},{...SENDER,tab:undefined}],
  ['a page off Canvas',{type:'first-run',op:'load'},{...SENDER,url:'https://example.com/?reserve=welcome'}],
  ['a lookalike address',{type:'first-run',op:'load'},{...SENDER,url:'https://school.instructure.com.evil.example/?reserve=welcome'}],
  ['plain http',{type:'first-run',op:'load'},{...SENDER,url:'http://school.instructure.com/?reserve=welcome'}],
  ['a school site never added',{type:'first-run',op:'load'},{...SENDER,url:'https://canvas.school.edu/?reserve=welcome'}],
  ['the welcome page itself',{type:'first-run',op:'load'},{...SENDER,url:'chrome-extension://'+ID+'/welcome.html'}],
  ['an extra key',{type:'first-run',op:'load',files:['evil.js']},SENDER],
  ['a wrong op',{type:'first-run',op:'run'},SENDER],
  ['no op',{type:'first-run'},SENDER]
 ];
 for(const [name,message,sender] of refused){
  const w=worker({saved:{[KEY]:{at:1,fresh:true}}}),r=await w.ask(message,sender);
  assert.equal(r.handled,1,name);assert.equal(r.replies.length,1,name);assert.equal(r.replies[0].ok,false,name);
  assert.deepEqual(w.executed,[],name);assert.equal(w.readNote(),false,name+': refused before the note is read');
 }
 const none=worker(),r=await none.ask({type:'first-run',op:'load'},SENDER);
 assert.equal(r.replies[0].ok,false);assert.match(r.replies[0].error,/No first run/);assert.deepEqual(none.executed,[]);
 const other=worker({saved:{[KEY]:{at:1,fresh:true}}}),ignored=await other.ask({type:'something-else'},SENDER);
 assert.equal(ignored.replies.some(reply=>reply?.error==='Invalid first run request.'),false,'other messages are not this listener\'s');
});

// ---- first-run-art.js: the drawing
test('first-run-art.js parses and holds the first screen\'s pieces, eight looks the appearance record accepts and only inert drawing markup',()=>{
 assert.doesNotThrow(()=>new vm.Script(read('first-run-art.js'),{filename:'first-run-art.js'}));
 const A=ART,Prefs=require('../extension/page-preferences.js');
 assert.equal(A.looks.length,8);assert.equal(new Set(A.looks.map(look=>look.id)).size,8);assert.equal(new Set(A.looks.map(look=>look.scene)).size,8);
 for(const look of A.looks){assert.equal(typeof look.scene,'string');assert.ok(look.name&&typeof look.name==='string');assert.doesNotThrow(()=>Prefs.patch({sceneTheme:look.scene}),look.id);}
 assert.equal(A.looks.some(look=>look.scene==='train'),false,'Soul Passage needs a 67 MB download: it is not offered in the first run');
 assert.equal(A.looks[0].scene,'','Plain comes first');
 for(const scene of ['maple','winter','sea','starry'])assert.doesNotThrow(()=>Prefs.patch({sceneTheme:scene}),'season '+scene);
 // the welcome page's own pieces: where its words stand on the canvas, the button, the line, the lock and two things on the bench
 assert.ok(Array.isArray(A.first?.at)&&A.first.at.length===2&&A.first.at.every(Number.isFinite),'first.at');
 assert.deepEqual(Object.keys(A.first).sort(),['at','line','lock','open','sketchbook','tea']);
 const first=Object.fromEntries(['open','line','lock','sketchbook','tea'].map(name=>['first '+name,A.first[name]]));
 const items={sign:A.sign,keep:A.keep,mode:A.mode,...first,...Object.fromEntries(A.looks.map(look=>['look '+look.id,look]))};
 for(const [name,item] of Object.entries(items)){assert.ok(Array.isArray(item.vb)&&item.vb.length===4&&item.vb.every(Number.isFinite),name+' vb');assert.ok(item.vb[2]>0&&item.vb[3]>0,name+' vb size');assert.equal(typeof item.svg,'string',name);}
 for(const row of A.mode.rows)assert.ok(row.length===4&&row.every(Number.isFinite));
 for(const box of [A.can,A.page])assert.ok(box.length===4&&box.every(Number.isFinite));
 const strings=[A.room,A.front,A.pony,A.bench,A.tier,...Object.values(items).map(item=>item.svg)];
 // the page covers the canvas's whole face; what lies on the face is drawn before the page (front), each part once
 assert.deepEqual([...A.page],[...A.can],'the page is the canvas\'s face');assert.equal(typeof A.front,'string');assert.equal(A.paint,undefined);
 const groups=s=>['cface','cshade','cledge'].map(group=>s.split('class="'+group+'"').length-1).join(' ');
 assert.equal(groups(A.room),'1 1 0','behind the page: the face and its shade');
 assert.equal(groups(A.front),'1 0 1','before the page: the inked edge and the ledge');
 assert.doesNotMatch(A.front,/Gradient|<rect|<defs/,'no band of bare canvas round the page');
 for(const s of strings){
  assert.doesNotMatch(s,/<script\b/i);assert.doesNotMatch(s,/\son[a-z]+\s*=/i);assert.doesNotMatch(s,/javascript:/i);
  assert.doesNotMatch(s,/<(?:foreignObject|iframe|object|embed|image)\b/i);assert.doesNotMatch(s,/(?:xlink:)?href\s*=\s*["'](?!#)/i,'only local references');
  for(const [address] of s.matchAll(/https?:\/\/[^\s"'<>)]*/gi))assert.match(address,/^http:\/\/www\.w3\.org\//,address);
 }
});

test('first-run and welcome files make no remote requests and evaluate no strings',()=>{
 for(const file of ['first-run.js','first-run-layout.js','first-run-studio.js','first-run.css','welcome.js','welcome.css']){
  const s=read(file);
  assert.doesNotMatch(s,/\beval\s*\(|\bnew\s+Function\b|\bfetch\s*\(|XMLHttpRequest|WebSocket|importScripts|@import/,file);
  const addresses=[...new Set([...s.matchAll(/https?:\/\/[^\s"'`<>)]*/gi)].map(([address])=>address))];
  // (welcome.js puts https:// before a bare host and looks for open Canvas tabs; neither is a request)
  const allowed=file==='welcome.js'?['http://www.w3.org/2000/svg','https://','https://*.instructure.com/*']:['http://www.w3.org/2000/svg'];
  for(const address of addresses)assert.ok(allowed.includes(address),file+': '+address);
 }
 assert.doesNotMatch(read('first-run.css'),/url\(/,'the page-start styles fetch nothing');
});

// ---- first-run-layout.js: where the studio stands for a window
const SIZES=[[1840,860],[1366,650],[1280,600],[1920,970],[2560,1300],[960,900],[700,860],[640,440]];
// where put() sets each bench thing: left (x+vb[0])*k, top y+vb[1]*k, width vb[2]*k, height vb[3]*k
// (a thing's own box is as wide as its place on the bench: the sign's, Light/Dark's and Keep's own widths, and for a look the
//  distance to the next one; the drawing, a little wider, is set over the box and takes no press)
const benchOf=(L,A=ART)=>[['sign',A.sign,L.at.sign,A.sign.w],...A.looks.map((look,i)=>['look '+look.id,look,L.at.looks[i],L.pitch]),['mode',A.mode,L.at.mode,A.mode.w],['keep',A.keep,L.at.keep,A.keep.w]].map(([name,item,[x,y],cell])=>({name,row:y,left:(x-cell/2)*L.k,width:cell*L.k,right:(x+cell/2)*L.k,top:y+item.vb[1]*L.k,height:item.vb[3]*L.k}));

test('near(): every bench thing stays in the window, one row from 1280 px wide and two at 1024 or less, and the page sits on the canvas',()=>{
 for(const [width,height] of SIZES){
  const L=Layout.near(ART,width,height),at=width+'x'+height;
  assert.equal(L.vw,width);assert.equal(L.vh,height);
  if(width>=1280)assert.equal(L.rows,1,at);if(width<=1024)assert.equal(L.rows,2,at);
  for(const item of benchOf(L)){assert.ok(item.left>=0,`${at}: ${item.name} starts at ${item.left.toFixed(1)}`);assert.ok(item.right<=width,`${at}: ${item.name} ends at ${item.right.toFixed(1)}`);}
  assert.ok(L.px>=0&&L.py>=0&&L.px+L.pw<=width&&L.py+L.ph<=height,`${at}: page ${[L.px,L.py,L.pw,L.ph].map(v=>v.toFixed(1))}`);
  assert.ok(L.pw>0&&L.ph>0);
  assert.ok(Math.abs(L.sigma*width-L.pw)<1e-9,at+': the page is the whole window made small');
 }
});

test('near(): the boxes of the bench things of one row never lie over one another',()=>{
 const overlaps=[];
 for(const [width,height] of SIZES){
  const items=benchOf(Layout.near(ART,width,height));
  for(const a of items)for(const b of items)if(a.name<b.name&&a.row===b.row){const over=Math.min(a.right,b.right)-Math.max(a.left,b.left);if(over>.06)overlaps.push(`${width}x${height}: ${a.name} / ${b.name} ${over.toFixed(1)} px`);}
 }
 assert.deepEqual(overlaps,[]);
});

test('near(): the canvas takes the window\'s own shape, so the page covers its whole face; only a much taller window shows its upper part',()=>{
 const A=ART,[cx,cy,cw,ch]=A.can,[gx,gy,gw,gh]=A.page;
 for(const [vw,vh] of [[1840,860],[1707,870],[2548,1351],[1920,940],[1366,650],[1280,720],[1536,864],[2560,950],[3440,1310]]){
  const n=Layout.near(A,vw,vh),name=vw+'x'+vh;
  assert.ok(n.f>.68&&n.f<1.24,name+': a shape the easel holds');assert.ok(Math.abs(gw/(gh*n.f)-vw/vh)<1e-9,name+': the page area has the window\'s shape');
  assert.equal(n.cut,0,name+': nothing of the page is cut');assert.ok(Math.abs(n.ph-vh*n.sigma)<.01,name+' whole height');
  // the page fills the area: full width, and all of its height
  assert.ok(Math.abs(n.px-(n.tx+gx*n.s))<.01&&Math.abs(n.pw-gw*n.s)<.01,name+' full width');
  assert.ok(Math.abs(n.py-(n.ty+(cy+(gy-cy)*n.f)*n.s))<.01&&Math.abs(n.ph-gh*n.f*n.s)<.02,name+' full height');
  // and the canvas, in that shape, stands clear of the window's top and of the bench's things
  assert.ok(n.ty+cy*n.s>=17.9&&n.ty+(cy+ch*n.f)*n.s<=(n.rows===2?n.yt:n.yb)-122*n.k,name+' canvas clear');
  assert.ok(n.tx+cx*n.s>=0&&n.tx+(cx+cw)*n.s<=vw,name+' canvas inside the window\'s width');
 }
 for(const [vw,vh] of [[960,900],[700,860]]){
  const n=Layout.near(A,vw,vh),name=vw+'x'+vh;
  assert.equal(n.f,1.24,name+': as tall as the easel holds');assert.ok(n.cut>0,name+': the page\'s upper part');
  assert.ok(Math.abs(n.pw-gw*n.s)<.01,name+' takes the full width');assert.ok(Math.abs(n.ph-gh*n.f*n.s)<.01,name+' fills the height');
 }
 const wide=Layout.near(A,3200,900);assert.equal(wide.f,.68);assert.equal(wide.cut,0);assert.ok(wide.ph<gh*wide.f*wide.s,'a very wide window: bare canvas under the page');
 assert.equal(Layout.far(A,1840,860).f,1,'the whole-room view keeps the canvas as drawn');
});

test('shape(): the canvas\'s face grows from its top edge and the ledge follows its foot',()=>{
 const A=ART,[,cy,,ch]=A.can;
 assert.deepEqual({...Layout.shape(A,1)},{face:`translate(0px,${cy}px) scale(1,1.00000) translate(0px,${-cy}px)`,ledge:'translate(0px,0.00px)'});
 assert.equal(Layout.shape(A,1.1).ledge,`translate(0px,${(ch*.1).toFixed(2)}px)`);assert.match(Layout.shape(A,.9).face,/scale\(1,0\.90000\)/);
});

test('near(): a row of any length gets a place for every look, in the window and clear of its neighbours',()=>{
 for(const count of [6,7,9]){
  const A={...ART,looks:Array.from({length:count},(_,i)=>ART.looks[i%ART.looks.length])};
  for(const [width,height] of SIZES){
   const L=Layout.near(A,width,height),at=count+' looks, '+width+'x'+height,items=benchOf(L,A);
   assert.equal(L.at.looks.length,count,at);
   for(const item of items)assert.ok(item.left>=0&&item.right<=width,`${at}: ${item.name}`);
   for(const a of items)for(const b of items)if(a!==b&&a.row===b.row)assert.ok(Math.min(a.right,b.right)-Math.max(a.left,b.left)<=.06,`${at}: ${a.name} / ${b.name}`);
  }
 }
});

test('far(): the whole room covers the window and the canvas stays inside it',()=>{
 const A=ART,[cx,,cw]=A.can;
 for(const [vw,vh] of SIZES){
  const f=Layout.far(A,vw,vh),name=vw+'x'+vh;
  assert.ok(f.s>=.73-1e-9&&f.s>=vw/A.W-1e-9&&f.s>=vh/A.H-1e-9,name+' size');
  assert.ok(f.tx<=1e-6&&f.tx+A.W*f.s>=vw-1e-6,name+' covers the width');assert.equal(f.ty,0,name);
  assert.ok(f.tx+cx*f.s>=0&&f.tx+(cx+cw)*f.s<=vw,name+' canvas inside the window');
 }
});

// ---- first-run-studio.js: the studio on the page
test('the studio mounts two hosts on <html>, sets the live page on its canvas and takes ?reserve=welcome off the address',async()=>{
 const s=await studio({href:CANVAS});
 const ids=s.html.children.map(el=>el.id);
 assert.deepEqual(ids.slice(-2),['reserve-first-run-back','reserve-first-run'],'the room behind, the studio in front');
 assert.ok(s.html.children[ids.length-2].shadowRoot&&s.front.shadowRoot);
 assert.ok(s.dom.head.children.some(el=>el.id==='reserve-first-run-font'));
 for(const name of ['ch-first-run','ch-first-run-on'])assert.equal(s.html.classList.contains(name),true,name);
 assert.equal(s.looks.length,8);assert.equal(s.modeButtons.length,2);assert.ok(s.keepButton);
 assert.equal(s.stage.getAttribute('role'),'dialog');assert.equal(s.stage.getAttribute('aria-modal'),'true');assert.equal(s.root.activeElement,s.stage);
 assert.equal(s.body.inert,true,'the page behind cannot be used yet');assert.match(s.body.style.getPropertyValue('transform'),/^translate\(.+\) scale\(.+\)$/);
 assert.deepEqual(s.replaced,['/']);assert.equal(s.location.href,ORIGIN+'/');
 // the boxes put() gave the bench's things are the ones near() describes
 const L=s.FR.studio.measure(),boxes=[s.root.querySelector('.sign'),...s.looks,s.mode,s.keepButton];
 benchOf(L).forEach((item,i)=>{for(const key of ['left','top','width','height'])assert.ok(Math.abs(parseFloat(boxes[i].style[key])-item[key])<.06,item.name+' '+key);});
 // the canvas in the window's shape: its face and shade in the room behind; before the page its inked edge and the ledge at its foot
 const backRoot=s.html.children[ids.length-2].shadowRoot,form=Layout.shape(ART,L.f),edge=s.root.querySelectorAll('.cam .cface');
 assert.equal(edge.length,1);assert.deepEqual(edge[0].children.map(el=>el.localName),['path'],'the canvas\'s inked edge, over the page\'s border');
 const faces=[...backRoot.querySelectorAll('.cface,.cshade'),...edge],ledges=s.root.querySelectorAll('.cam .cledge');
 assert.equal(backRoot.querySelectorAll('.cledge').length,0,'the ledge is drawn once, before the page');
 // (the wipe that paints the page on lies under them: the veil comes before the drawing in the stage)
 const order=s.stage.children.map(el=>el.getAttribute('class')||'');assert.ok(order.indexOf('veil')>=0&&order.indexOf('veil')<order.indexOf('cam'),order.join(' '));
 assert.equal(faces.length,3);assert.equal(ledges.length,1);
 for(const el of faces)assert.equal(el.style.transform,form.face);assert.equal(ledges[0].style.transform,form.ledge);
});

test('the studio measures the window it is in',async()=>{
 const s=await studio();
 for(const [width,height] of SIZES){
  s.context.innerWidth=width;s.context.innerHeight=height;
  assert.deepEqual(json(s.FR.studio.measure()),json(Layout.near(ART,width,height)),width+'x'+height);
 }
});

test('a press on a look writes its scene at once; Light and Dark stand on the bench, and write the theme, only while Plain is the look',async()=>{
 const s=await studio({note:{at:1,fresh:false},saved:{'reserve:appearance':{theme:'light',sceneTheme:'blueprint'}}});await settle();
 assert.deepEqual(s.writes(),[],'a replay writes nothing by itself');
 const dark=s.modeButtons.find(b=>b.dataset.theme==='dark'),light=s.modeButtons.find(b=>b.dataset.theme==='light'),off=()=>s.mode.classList.contains('off');
 assert.equal(off(),true,'a scene is on: no Light or Dark');assert.equal(dark.disabled,true);assert.equal(light.disabled,true);
 for(const look of ART.looks.filter(look=>look.scene!==''&&look.scene!=='blueprint')){
  const before=s.writes().length;lookAt(s,look.scene).dispatch('click');
  assert.deepEqual(s.writes().slice(before),[{target:'ch-appearance',op:'write',value:{sceneTheme:look.scene}}],look.id+' is written at once (no animate here)');
  assert.equal(lookAt(s,look.scene).getAttribute('aria-checked'),'true');assert.equal(s.looks.filter(el=>el.getAttribute('aria-checked')==='true').length,1);
  assert.equal(off(),true,look.id);assert.equal(dark.tabIndex,-1);assert.equal(light.tabIndex,-1);assert.equal(dark.disabled,true);assert.equal(light.disabled,true);
 }
 // under a scene a press on the card (it is not there to press) and the handle both change nothing
 let before=s.writes().length;dark.dispatch('click');s.FR.studio.setTheme('dark');assert.deepEqual(s.writes().slice(before),[]);
 // Plain: the card stands, and its two rows write the theme
 lookAt(s,'').dispatch('click');assert.equal(off(),false,'Plain: Light and Dark are offered');assert.equal(light.tabIndex,0);
 assert.equal(dark.disabled,false);assert.equal(light.disabled,false);
 before=s.writes().length;dark.dispatch('click');light.dispatch('click');
 assert.deepEqual(s.writes().slice(before),[{target:'ch-appearance',op:'write',value:{theme:'dark'}},{target:'ch-appearance',op:'write',value:{theme:'light'}}]);
 assert.equal(light.getAttribute('aria-checked'),'true');assert.equal(dark.getAttribute('aria-checked'),'false');
 lookAt(s,'sea').dispatch('click');assert.equal(off(),true,'and it leaves again with the next scene');assert.equal(dark.disabled,true);
 // with motion off the change is not held for the brush pass either
 const still=await studio({note:{at:1,fresh:false},saved:{'reserve:appearance':{motion:'off'}}});lookAt(still,'sea').dispatch('click');
 assert.deepEqual(still.writes(),[{target:'ch-appearance',op:'write',value:{sceneTheme:'sea'}}]);
});

test('a fresh install with no look chosen wears the season\'s look; a replay or a chosen look writes nothing at mount',async()=>{
 // (season(): December to February winter, March to May starry, June to August sea, September to November maple)
 for(const [month,scene] of ['winter','winter','starry','starry','starry','sea','sea','sea','maple','maple','maple','winter'].entries()){
  const s=await studio({month});await settle();
  assert.deepEqual(s.writes(),[{target:'ch-appearance',op:'write',value:{sceneTheme:scene}}],'month '+month);
  assert.equal(s.FR.studio.look.scene,scene);assert.equal(lookAt(s,scene).getAttribute('aria-checked'),'true');
 }
 for(const [name,options] of [['replay',{note:{at:1,fresh:false}}],['a look already worn',{saved:{'reserve:appearance':{sceneTheme:'sea'}}}],['plain chosen',{saved:{'reserve:appearance':{sceneTheme:'',chosen:['sceneTheme']}}}]]){
  const s=await studio(options);await settle();assert.deepEqual(s.writes(),[],name);
 }
});

async function assertGone(s,{fresh,bodyStyle}){
 assert.equal(s.store[KEY],undefined,'the note is gone');
 if(fresh){assert.equal(typeof s.store[DONE]?.at,'number');}else assert.equal(s.store[DONE],undefined,'a replay records no first run');
 assert.equal(s.html.children.some(el=>/^reserve-first-run/.test(el.id)),false,'both hosts are removed');
 assert.equal(s.dom.head.children.some(el=>el.id==='reserve-first-run-font'),false);
 for(const name of ['ch-first-run','ch-first-run-on','ch-first-run-shown'])assert.equal(s.html.classList.contains(name),false,name);
 for(const name of ['transform-origin','transform','height','overflow','clip-path','will-change'])assert.equal(s.body.style.getPropertyValue(name),'',name);
 if(bodyStyle)assert.equal(s.body.style.getPropertyValue(bodyStyle[0]),bodyStyle[1],'the page\'s own inline style stays');else assert.equal(s.body.getAttribute('style'),null);
 assert.equal(s.body.inert,false);assert.equal(s.FR.state,'done');assert.equal(s.FR.studio.look.dead,true);
 assert.equal((s.document.listeners.get('keydown')||[]).length,0);assert.equal((s.windowListeners.get('resize')||[]).length,0);
}
test('"Keep" ends a fresh first run: note gone, done recorded, the studio and every trace of it off the page',async()=>{
 const s=await studio();
 s.keepButton.dispatch('click');await settle();
 await assertGone(s,{fresh:true});
 const seeded=await studio({bodyStyle:['color','red']});seeded.FR.studio.keep();await settle();
 await assertGone(seeded,{fresh:true,bodyStyle:['color','red']});
});

// (elements that animate as a browser's do: an ended animation whose fill is 'forwards' goes on holding what it
//  animated, above the element's own style, until it is cancelled; getAnimations() gives those that still have an effect)
function animated(dom){
 const all=[];
 dom.Element.prototype.animate=function(frames,timing){
  const el=this,a={el,playState:'running',effect:{getKeyframes:()=>frames},cancel(){a.playState='idle';}};
  a.finished=Promise.resolve().then(()=>{if(a.playState==='running')a.playState='finished';return a;});a.fill=timing?.fill;all.push(a);return a;
 };
 dom.Element.prototype.getAnimations=function(){return all.filter(a=>a.el===this&&(a.playState==='running'||a.playState==='finished'&&/forwards|both/.test(a.fill||'')));};
 return all;
}
test('after the walk into the canvas nothing it animated still holds the page: Keep, Escape, and a look chosen first',async()=>{
 const s0=page();assert.ok(s0);
 for(const way of ['keep','escape','look then keep']){
  const s=await studio({note:{at:1,fresh:false}}),all=animated(s.dom);
  if(way==='look then keep'){lookAt(s,'sea').dispatch('click');await settle();await s.advance(2000);}
  if(way==='escape')s.document.key('Escape');else s.keepButton.dispatch('click');
  assert.ok(all.some(a=>a.el===s.body&&'transform' in a.effect.getKeyframes()[0]),way+': the page is walked out of the canvas');
  await settle();await s.advance(1000);
  assert.deepEqual(s.body.getAnimations().map(a=>Object.keys(a.effect.getKeyframes()[0])),[],way+': no animation is left on the page');
  await assertGone(s,{fresh:false});
 }
});

test('Escape keeps what is there; a replay leaves no done record',async()=>{
 const s=await studio({note:{at:1,fresh:false}});
 const event=s.document.key('Escape');await settle();assert.equal(event.defaultPrevented,true);
 await assertGone(s,{fresh:false});
});

test('Soul Passage is not part of the first run: no look for it, and the worker is asked nothing about its pack',async()=>{
 const s=await studio({note:{at:1,fresh:false},saved:{'reserve:appearance':{sceneTheme:'train'}}});await settle();await s.advance(3000);
 assert.equal(s.messages.some(m=>String(m.type||'').startsWith('megapack')),false);
 assert.deepEqual(s.messages.filter(m=>m.type!=='first-run'&&m.target!=='ch-appearance'),[],'no other request of the worker');
 assert.equal(s.looks.some(el=>el.dataset.id==='train'),false);
 // a page that already wears it keeps it: no look is marked, nothing is written, and Keep leaves it as it is
 assert.equal(s.looks.filter(el=>el.getAttribute('aria-checked')==='true').length,0);assert.equal(s.mode.classList.contains('off'),true);
 s.keepButton.dispatch('click');await settle();assert.deepEqual(s.writes(),[]);
});

test('while the studio is up, what the extension measures on the page is given as it is laid out; the studio\'s own things and the time after it are not touched',async()=>{
 const p=page({saved:{[KEY]:{at:1,fresh:false}},measuring:true});
 // the page is laid out 1000 wide at (0,0) and drawn at half size from (100,40); a panel laid out at (200,300), 400 x 100, is drawn at (200,190), 200 x 50
 p.body.offsetWidth=1000;p.body.offsetLeft=0;p.body.offsetTop=0;p.body.drawn=[100,40,500,400];
 const host=p.document.createElement('div'),panel=p.document.createElement('div');p.body.append(host);host.attachShadow().append(panel);panel.drawn=[200,190,200,50];
 const plain=r=>[r.x,r.y,r.width,r.height],range=new p.context.Range(panel,[200,190,200,50]);
 const own=[p.context.Element.prototype.getBoundingClientRect,p.context.Range.prototype.getBoundingClientRect];
 assert.deepEqual(plain(panel.getBoundingClientRect()),[200,190,200,50],'before the studio: as drawn');assert.deepEqual(plain(range.getBoundingClientRect()),[200,190,200,50]);
 p.run();await settle();assert.equal(p.FR.state,'on');
 assert.notEqual(p.context.Element.prototype.getBoundingClientRect,own[0]);assert.notEqual(p.context.Range.prototype.getBoundingClientRect,own[1]);
 assert.deepEqual(plain(panel.getBoundingClientRect()),[200,300,400,100],'inside a shadow root on the page: as laid out');
 assert.deepEqual(plain(range.getBoundingClientRect()),[200,300,400,100],'a range on the page too');
 assert.deepEqual(plain(p.body.getBoundingClientRect()),[0,0,1000,800]);
 const front=p.html.children.find(el=>el.id==='reserve-first-run'),keep=front.shadowRoot.querySelector('.keep');keep.drawn=[10,20,30,40];
 assert.deepEqual(plain(keep.getBoundingClientRect()),[10,20,30,40],'the studio\'s own things are measured as they are');
 const backBox=p.html.children.find(el=>el.id==='reserve-first-run-back').shadowRoot.querySelector('.cam');backBox.drawn=[5,6,7,8];
 assert.deepEqual(plain(backBox.getBoundingClientRect()),[5,6,7,8],'the room behind too');
 // drawn at full size again (the walk's end), nothing is changed; and after Keep the page's measuring is its own again
 p.body.drawn=[0,0,1000,800];panel.drawn=[200,300,400,100];assert.deepEqual(plain(panel.getBoundingClientRect()),[200,300,400,100]);
 p.body.drawn=[100,40,500,400];panel.drawn=[200,190,200,50];p.FR.studio.keep();await settle();
 assert.equal(p.FR.state,'done');assert.deepEqual(plain(panel.getBoundingClientRect()),[200,190,200,50],'after the studio: as drawn');
 assert.deepEqual(plain(range.getBoundingClientRect()),[200,190,200,50]);
 assert.equal(p.context.Element.prototype.getBoundingClientRect,own[0],'Keep puts the page\'s own measuring back');assert.equal(p.context.Range.prototype.getBoundingClientRect,own[1]);
});
