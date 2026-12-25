'use strict';
// Home on Canvas's widget dashboard (a student can switch to it; offered to schools by default since August 2026). From Canvas's
// public source: its page is the ordinary layout with nothing in #content (users_controller.rb, `render html: "", layout: true`),
// and its script draws with React into #content itself (ui/features/widget_dashboard/index.tsx). React empties a box before its
// first drawing there, and later touches only its own nodes. Home stood in #content and was thrown out: an empty page, on every
// visit, with Canvas's own widgets hidden and no button left. The real site.js, startup.js, session.js, api.js and content.js run
// here; the page, the clock, Canvas's answers and the dashboard's own drawing are stand-ins.
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const extension=path.join(__dirname,'../extension');
const BASE=Date.parse('2026-12-24T17:00:00Z');

class Text{constructor(){this.parentElement=null;}get isConnected(){return !!this.parentElement?.isConnected;}get nextSibling(){return next(this);}}
const next=node=>{const list=node.parentElement?.nodes||[];return list[list.indexOf(node)+1]||null;};
class Element{
 constructor(tag='div',id=''){this.tagName=tag;this.id=id;this.nodes=[];this.parentElement=null;this.hidden=false;this.style={};this.events={};this.attrs={};this.dataset={};this.kept={};const names=new Set();this.classList={add:(...v)=>v.forEach(x=>names.add(x)),remove:(...v)=>v.forEach(x=>names.delete(x)),contains:x=>names.has(x),toggle:(x,on)=>{if(on)names.add(x);else names.delete(x);}};}
 get children(){return this.nodes.filter(n=>n instanceof Element);}
 put(at,items){for(const n of items){n.remove?.();n.parentElement=this;}this.nodes.splice(at,0,...items);for(const n of items)if(n.tagName==='link'&&n.rel==='stylesheet'||n.shadowRoot)dress(n);}
 append(...items){this.put(this.nodes.length,items);}
 after(...items){for(const n of items)n.remove?.();this.parentElement.put(this.parentElement.nodes.indexOf(this)+1,items);}
 remove(){if(this.parentElement)this.parentElement.nodes=this.parentElement.nodes.filter(n=>n!==this);this.parentElement=null;}
 set textContent(v){this.text=v;for(const n of this.nodes)n.parentElement=null;this.nodes=[];}get textContent(){return this.text||'';}
 attachShadow(){const root=this.shadowRoot=new Element('shadow');root.host=this;return root;}
 get isConnected(){let el=this;for(;;){if(el.root)return true;const up=el.parentElement||el.host;if(!up)return false;el=up;}}
 get nextSibling(){return next(this);}
 contains(el){return this===el||this.children.some(x=>x.contains(el));}
 setAttribute(k,v){this.attrs[k]=String(v);}getAttribute(k){return this.attrs[k]??null;}removeAttribute(k){delete this.attrs[k];}
 addEventListener(k,fn){(this.events[k]??=[]).push(fn);}removeEventListener(k,fn){this.events[k]=(this.events[k]||[]).filter(x=>x!==fn);}
 querySelector(key){return this.kept[key]||this.children.map(x=>x.querySelector(key)).find(Boolean)||null;}
 querySelectorAll(key){return key==='link[rel=stylesheet]'?this.children.filter(x=>x.tagName==='link'):[];}
 set innerHTML(v){this.html=v;for(const key of ['button','span','.dock-t','[data-native]','[data-rd-action="settings"]']){const el=new Element(key);el.parentElement=this;this.kept[key]=el;}}get innerHTML(){return this.html||'';}
 getBoundingClientRect(){return {height:0,width:0};}
}
// a stylesheet loads when it, or the box it stands in, comes into the page
function dress(node){for(const link of node.shadowRoot?node.shadowRoot.children.filter(x=>x.tagName==='link'):[node])if(link.isConnected)later(()=>link.isConnected&&link.onload?.());}
let later=fn=>Promise.resolve().then(fn);

// kind: 'widgets' (nothing in #content) or 'classic' (#dashboard in it); read: how much of the page the browser has read at the
// start; answerMs: how long Canvas takes to answer
function page({kind='widgets',read='all',answerMs=0,stylesMs=0}={}){
 let now=0,nextTimer=0,reloads=0,mounts=0;const timers=new Map(),events={},winEvents={},frames=[],requests=[],sizes=new Map(),seen=[],states=[];
 const listen=(target,key,fn)=>(target[key]??=[]).push(fn),fire=(list,event={})=>{for(const fn of [...(list||[])])fn(event);};
 const html=new Element('html'),head=new Element('head'),body=new Element('body');html.root=true;html.append(head,body);
 const application=new Element('div','application'),wrapper=new Element('div','content-wrapper'),content=new Element('div','content'),side=new Element('aside','right-side'),classic=new Element('div','dashboard');
 body.append(application);application.append(wrapper);wrapper.append(content);
 const observers=new Set(),mutated=()=>{for(const o of [...observers])o.fn();};
 // what the browser reads next: the first thing in #content, then what follows it
 const parser={inside(){if(kind==='classic')content.append(new Text(),classic);else content.append(new Text());mutated();},past(){wrapper.append(new Text());application.append(side);mutated();},done(){document.readyState='interactive';fire(events.DOMContentLoaded);}};
 const byId=(el,id)=>el.id===id?el:el.children.map(x=>byId(x,id)).find(Boolean);
 const document={documentElement:html,head,body,visibilityState:'visible',readyState:'loading',referrer:'',fonts:null,getElementById:id=>byId(html,id)||null,createElement:tag=>new Element(tag),querySelector:()=>null,
  addEventListener:(k,fn)=>listen(events,k,fn),removeEventListener:(k,fn)=>events[k]=(events[k]||[]).filter(x=>x!==fn)};
 const window={scrollY:0,scrollTo(){},innerWidth:1440,addEventListener:(k,fn)=>listen(winEvents,k,fn),removeEventListener(){}};window.top=window;
 const local=new Map([['reserve:enabled',true]]),session=new Map(),clone=v=>v===undefined?undefined:JSON.parse(JSON.stringify(v));
 const chrome={storage:{local:{get:async keys=>Object.fromEntries((keys==null?[...local.keys()]:[].concat(keys)).filter(k=>local.has(k)).map(k=>[k,clone(local.get(k))])),set:async values=>{for(const [k,v] of Object.entries(values))local.set(k,clone(v));},remove:async keys=>{for(const k of [].concat(keys))local.delete(k);}}},runtime:{id:'x',getURL:name=>'chrome-extension://fixture/'+name}};
 const answer=body=>({status:200,ok:true,redirected:false,type:'basic',headers:{get:n=>({'content-type':'application/json; charset=utf-8',link:''})[String(n).toLowerCase()]??null},json:async()=>clone(body),text:async()=>JSON.stringify(body)});
 const fetch=url=>{const p=new URL(url).pathname,body=answer(p==='/api/v1/users/self/profile'?{id:'7',name:'Sample Student'}:[]);requests.push(p);return answerMs?new Promise(done=>context.setTimeout(()=>done(body),answerMs)):Promise.resolve(body);};
 const store={load:async()=>{},readCache:async()=>null,writeCache:async()=>{},get:()=>({settings:{}}),destroy(){}};
 // the dashboard's own drawing: ready one frame later; the student's place in it is what it is given and gives back
 const dashboard={mount:(area,opts)=>{mounts++;let ready=false,state={workspace:'work',...opts.initialState};const view={destroy(){},getState:()=>state,go(workspace){state={...state,workspace};},updateSnapshot(){},setStatus(){},isReady:()=>ready,closePersonalFiles(){},resumePersonalFiles(){},area,opts};
  frames.push(()=>{ready=true;opts.onReady();});f.view=view;states.push(state.workspace);return view;}};
 const loc={origin:'https://school.instructure.com',pathname:'/',search:'',hash:'',href:'https://school.instructure.com/',reload(){reloads++;}};
 const context={window,document,location:loc,URL,URLSearchParams,AbortController,Event,TextEncoder,TextDecoder,console:{warn(){},log(){}},
  Date:class extends Date{constructor(...a){super(...(a.length?a:[BASE+now]));}static now(){return BASE+now;}},performance:{now:()=>now,getEntriesByType:()=>[{type:'navigate'}],getEntriesByName:()=>[]},navigator:{onLine:true},
  setTimeout:(fn,ms=0)=>{const id=++nextTimer;timers.set(id,{at:now+Math.max(0,ms),fn});return id;},clearTimeout:id=>timers.delete(id),requestAnimationFrame:fn=>{frames.push(fn);return frames.length;},cancelAnimationFrame(){},
  MutationObserver:class{constructor(fn){this.fn=fn;}observe(){observers.add(this);}disconnect(){observers.delete(this);}},
  // told in the frame in which a watched box changed its size; out of the page or hidden, its size is nothing
  ResizeObserver:class{constructor(fn){this.fn=fn;}observe(el){sizes.set(el,{by:this,was:null});}},
  getComputedStyle:()=>({getPropertyValue:()=>'1',animationName:''}),fetch,sessionStorage:{getItem:k=>session.get(k)??null,setItem:(k,v)=>session.set(k,String(v)),removeItem:k=>session.delete(k)},localStorage:{getItem:()=>null,setItem(){},removeItem(){}},chrome,
  ReserveStorage:{createStore:()=>store},ReserveDashboard:dashboard};
 later=stylesMs?fn=>context.setTimeout(fn,stylesMs):fn=>Promise.resolve().then(fn);
 vm.createContext(context);
 const run=name=>vm.runInContext(fs.readFileSync(path.join(extension,name),'utf8'),context,{filename:name});
 for(const name of ['site.js','startup.js','api.js','session.js'])run(name);
 const hidden=el=>!!el&&(el.hidden||!!el.parentElement&&el.parentElement!==html&&hidden(el.parentElement));
 // one picture: Canvas's own nodes also go by the rule Home's page style has for them (whatever stands in #content but Home)
 const look=()=>{const host=byId(html,'reserve-companion-host'),inline=html.classList.contains('reserve-inline-active');
  if(html.classList.contains('reserve-startup-active'))return 'cover';if(host&&!hidden(host))return 'home';return !inline&&content.isConnected&&content.children.some(n=>n!==host&&!hidden(n))?'canvas':'EMPTY';};
 async function frame(){for(let i=0;i<5;i++)await new Promise(setImmediate);while(frames.length){frames.shift()(now);await new Promise(setImmediate);}
  for(const [el,s] of [...sizes]){const is=el.isConnected&&!hidden(el);if(is!==s.was){s.was=is;s.by.fn();}}
  const v=look();if(seen.at(-1)!==v)seen.push(v);}
 const f={document,content,wrapper,classic,parser,requests,seen,states,view:null,look,
  async start(){if(read==='all')parser.inside();if(read==='all'){parser.past();parser.done();}run('content.js');await frame();return f;},
  async wait(ms){const end=now+ms;await frame();for(;;){const due=[...timers].filter(([,t])=>t.at<=end).sort((a,b)=>a[1].at-b[1].at||a[0]-b[0])[0];if(!due){now=end;await frame();return;}now=Math.max(now,due[1].at);timers.delete(due[0]);due[1].fn();await frame();}},
  // createRoot(#content).render(...): the first drawing empties the box, a later one changes only Canvas's own nodes
  draw(){const app=new Element('div','widgets');if(f.app?.parentElement===content)f.app.remove();else content.textContent='';content.append(app);f.app=app;return app;},
  press(key){const dock=byId(html,'reserve-companion-dock');fire(dock.shadowRoot.querySelector(key).events.click,{preventDefault(){}});},
  get host(){return byId(html,'reserve-companion-host');},get dock(){return byId(html,'reserve-companion-dock');},get mounts(){return mounts;},get reloads(){return reloads;},get steps(){return (local.get('reserve:startup-record')||[]).at(-1)?.steps.map(s=>s[1])||[];},
  get checks(){return requests.filter(p=>p==='/api/v1/users/self/profile').length;}};
 return f;
}

test('Home stands when Canvas draws its widgets into #content: before Home, under the cover and after it',async()=>{
 for(const at of ['before','cover','after']){
  const f=page({answerMs:400,read:at==='before'?'open':'all'});if(at==='before'){f.parser.inside();f.parser.past();f.parser.done();f.draw();}
  await f.start();assert.equal(f.look(),'cover');if(at==='cover')f.draw();const box=f.host;
  await f.wait(1500);assert.equal(f.look(),'home',at);
  if(at==='after'){f.draw();await f.wait(1500);}
  assert.equal(f.look(),'home',at);assert.equal(f.host,box,at+': the same box, never put back');assert.equal(f.mounts,1,at+': drawn once');
  assert.ok(!f.seen.includes('EMPTY')&&!f.seen.slice(f.seen.indexOf('home')).includes('canvas'),at+': '+f.seen.join(' > '));
  assert.equal(f.app.isConnected,true,"Canvas's own widgets are there, untouched");assert.equal(f.reloads,0);assert.equal(f.checks,1);
 }
});

test('"Canvas dashboard" shows Canvas\'s own widgets, the button brings Home back, as often as one likes',async()=>{
 const f=await page().start();await f.wait(800);const app=f.draw();await f.wait(500);
 for(let i=0;i<3;i++){
  f.view.opts.onNative();await f.wait(300);
  assert.equal(f.look(),'canvas');assert.equal(f.app,app);assert.equal(app.hidden,false);assert.equal(app.parentElement,f.content,'the very node Canvas drew, where Canvas drew it');assert.equal(f.dock.hidden,false);
  f.press('button');await f.wait(1500);assert.equal(f.look(),'home');assert.equal(f.dock.hidden,true);
 }
 f.view.opts.onNative();await f.wait(100);f.draw();await f.wait(100);assert.equal(f.look(),'canvas','and Canvas goes on drawing there');
});

test("beside Canvas's own dashboard Home stands in #content, as ever, and starts once #dashboard is read, before the rest of the page",async()=>{
 const f=page({kind:'classic',read:'open'});await f.start();await f.wait(50);
 assert.equal(f.requests.length,0,'#content is open and still empty: it cannot be told yet');
 f.parser.inside();await f.wait(50);assert.equal(f.checks,1,'#dashboard is read: started, without waiting for the rest of the page');
 f.parser.past();f.parser.done();await f.wait(1500);
 assert.equal(f.look(),'home');assert.equal(f.host.parentElement,f.content);assert.equal(f.classic.hidden,true);
 f.view.opts.onNative();await f.wait(100);assert.equal(f.look(),'canvas');assert.equal(f.classic.hidden,false);
});

test('an empty #content is told from one that is still being read',async()=>{
 const f=page({read:'open'});await f.start();await f.wait(50);assert.equal(f.requests.length,0);
 f.parser.past();await f.wait(50);assert.equal(f.checks,1,'the page has gone on past #content');assert.equal(f.host.parentElement,f.wrapper);
 f.draw();f.parser.done();await f.wait(1500);assert.equal(f.look(),'home');
});

test('thrown out all the same, Home is drawn again where the student was, without a new account check',async()=>{
 const f=await page().start();await f.wait(1500);f.draw();f.view.go('plan');const box=f.host;
 f.wrapper.textContent='';f.wrapper.append(f.content);await f.wait(600);
 assert.equal(f.look(),'home');assert.notEqual(f.host,box);assert.equal(f.mounts,2);assert.equal(f.states.at(-1),'plan');assert.equal(f.checks,1);assert.equal(f.reloads,0);
 // thrown out before it ever showed, with its styles there already or still on their way: the cover stays until Home stands
 for(const stylesMs of [0,150]){
  const g=await page({answerMs:400,stylesMs}).start();assert.equal(g.look(),'cover');g.host.remove();await g.wait(2000);
  assert.equal(g.look(),'home');assert.equal(g.seen.join(' > '),'cover > home');assert.equal(g.checks,1);
 }
});

test('no fight: thrown out each time, Home gives up after three returns and leaves Canvas usable; the button tries again',async()=>{
 const f=await page().start();await f.wait(1500);f.draw();
 let thrown=0;for(let i=0;i<12;i++){if(f.host&&!f.host.hidden){f.host.remove();thrown++;}await f.wait(500);}
 assert.equal(thrown,4);assert.equal(f.look(),'canvas');assert.equal(f.app.hidden,false);assert.equal(f.dock.hidden,false,'the way back to Home');
 const mounts=f.mounts;await f.wait(120000);assert.equal(f.look(),'canvas');assert.equal(f.mounts,mounts,'nothing tries again by itself');assert.equal(f.reloads,0);assert.ok(f.steps.includes('out 3'));
 f.press('button');await f.wait(1500);assert.equal(f.look(),'home');
});

test('a page that draws its boxes anew now and then all day is not a fight',async()=>{
 const f=await page().start();await f.wait(1500);
 for(let i=0;i<8;i++){f.host.remove();await f.wait(90000);assert.equal(f.look(),'home','time '+(i+1));}
});
