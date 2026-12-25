'use strict';
// Deterministic DOM/clock for the public pony controller; no browser, timers, or dependencies escape the VM.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
// a jump the other way starts with a turn on the spot (pets.js: .42 s)
const TURN=440;
const {standIn}=require('./pet-film-stand-in.cjs'),{CLIPS}=require('../extension/pet-film.js');
function fixture({hz=60,extra=false,observers=true,hidden=false,frame='pen',rule=null,paddock=false,roam='page',initialBlocker=false,motion='full',mediaReduced=false,shadow=false}={}){
 let clock=0,seq=0,random=[],pet={enabled:true,roam},trace=[],reads={rect:0,style:0,hit:0,range:0,offset:0},writes=[],rafCalls=0,enumerations=0,layoutEnumerations=0,scans=0,callbacks=0;const measured=new Set();
 // Document/ShadowRoot.getAnimations(): every animation whose target is a connected element of that tree, including a
 // target's ::before/::after (effect.pseudoElement set), as Chrome returns them. Element.getAnimations() below stays the
 // element's own list.
 function treeAnimations(root){layoutEnumerations++;const out=[],seen=new Set(),walk=n=>{if(seen.has(n)||!n.isConnected)return;seen.add(n);if(n.getRootNode()===root)out.push(...(n.layoutAnimations||(n.className==='pet'?animations:[])));for(const c of n.children)walk(c);};walk(host);walk(container);return out;}
 const timers=new Map(),resizes=[],mutations=[],listeners=new Map(),animations=[],box=(left,top,width,height)=>({left,top,width,height,right:left+width,bottom:top+height});
 const schedule=(fn,delay=0,repeat=0,kind='task')=>{const id=++seq;timers.set(id,{fn,at:clock+Math.max(0,delay),repeat,kind});return id;};
 const events=target=>{target.events=new Map();target.addEventListener=(key,fn)=>{if(!target.events.has(key))target.events.set(key,new Set());target.events.get(key).add(fn);};target.removeEventListener=(key,fn)=>target.events.get(key)?.delete(fn);target.emit=(key,event={})=>{for(const fn of [...target.events.get(key)||[]])fn({...event,type:key,target:event.target||target});};return target;};
 class Element{
  constructor(cls='',data={}){events(this);this.className=cls;this.dataset=new Proxy({...data},{set:(o,k,v)=>{if(o[k]!==v)writes.push({t:clock,el:this,key:'data-'+String(k),value:v});o[k]=v;return true;}});this.children=[];this.childNodes=[];this.parentNode=null;this.connected=false;this.rect=box(0,0,300,120);this.attrs={};this.borders={};this.style=new Proxy({setProperty:(k,v)=>{this.style[k]=v;}},{set:(o,k,v)=>{writes.push({t:clock,el:this,key:k,value:v});trace.push({kind:'write',el:this,key:k});o[k]=v;return true;}});}
  get ownerDocument(){return doc;}get nodeType(){return 1;}get parentElement(){return this.parentNode;}get firstElementChild(){return this.children[0]||null;}get isConnected(){return this.connected||!!this.parentNode?.isConnected;}get offsetWidth(){reads.offset++;trace.push({kind:'read',read:'offset'});return this.rect.width;}get offsetHeight(){reads.offset++;trace.push({kind:'read',read:'offset'});return this.rect.height;}
  append(el){el.remove();el.parentNode=this;this.children.push(el);this.childNodes.push(el);}remove(){if(this.parentNode){this.parentNode.children=this.parentNode.children.filter(n=>n!==this);this.parentNode.childNodes=this.parentNode.childNodes.filter(n=>n!==this);this.parentNode=null;}}
  contains(el){if(el!=null&&!(el instanceof Element)&&!el.nodeType)throw new TypeError("Failed to execute 'contains' on 'Node': parameter 1 is not of type 'Node'.");for(let n=el;n;n=n.parentNode)if(n===this)return true;return false;}getRootNode(){let n=this;while(n.parentNode)n=n.parentNode;return n.treeRoot||doc;}getBoundingClientRect(){reads.rect++;measured.add(this);trace.push({kind:'read',read:'rect'});return {...this.rect};}
  setAttribute(k,v){this.attrs[k]=String(v);}setPointerCapture(){}releasePointerCapture(){}focus(){}
  matches(sel){if(sel==='.rd-main > [data-arrange-key]')return this.kind==='panel';return sel.split(',').some(s=>{s=s.trim();if(s==='button')return this.control;if(s==='svg')return this.className==='pet-svg';if(s.startsWith('.'))return this.className.split(/\s+/).includes(s.slice(1));const data=/^\[data-([\w-]+)\]$/.exec(s);return !!data&&data[1].replace(/-([a-z])/g,(_,c)=>c.toUpperCase()) in this.dataset;});}
  closest(sel){for(let n=this;n;n=n.parentNode)if(n.matches(sel))return n;return null;}
  querySelectorAll(sel){if(this===container){if(sel==='[data-pet-ledge]'){scans++;return this.ledges||[];}if(sel==='.rd-main > [data-arrange-key]')return panels.filter(p=>p.isConnected);if(sel.includes(':is(section,'))return lines.filter(p=>p.isConnected);return [];}
   const classes={'.pet-up':['pet-up'],'.pet-neck':['pet-neck'],'.pet-head':['pet-head'],'.pet-leg.lf,.pet-leg.lh2':['lf','lh2'],'.pet-leg.lh,.pet-leg.lf2':['lh','lf2'],'.pet-legs':['pet-legs'],'.pet-tuck,.pet-tuck2':['pet-tuck','pet-tuck2'],'.pet-shadow':['pet-shadow']};return this.children.filter(n=>(classes[sel]||[]).includes(n.className));}
  querySelector(sel){return this.querySelectorAll(sel)[0]||null;}
  set innerHTML(html){this.html=html;this.children=[];this.childNodes=[];if(this.className==='pet-layer'){const n=new Element('pet',{pose:'stand',face:'right'});n.control=true;this.append(n);}else if(this.className==='pet'){for(const cls of ['pet-up','pet-neck','pet-head','lf','lh2','lh','lf2','pet-legs','pet-tuck','pet-tuck2','pet-shadow'])this.append(new Element(cls));}}
  getAnimations(){if(this.className==='pet')enumerations++;else layoutEnumerations++;return this.layoutAnimations||(this.className==='pet'?animations:[]);}
 }
 const motionMedia=events({matches:mediaReduced});
 const win=events({innerWidth:1800,innerHeight:1000,performance:{now:()=>clock},matchMedia:()=>motionMedia,requestAnimationFrame:fn=>{rafCalls++;return schedule(()=>{trace.push({kind:'raf'});fn(clock);trace.push({kind:'paint'});},1000/hz,0,'raf');},cancelAnimationFrame:id=>timers.delete(id),getComputedStyle:el=>{reads.style++;return {borderTopWidth:'0',borderBottomWidth:'0',borderTopStyle:'none',borderBottomStyle:'none',...el.borders};}});
 const doc=events({defaultView:win,hidden,createElement:tag=>{const el=new Element();if(tag==='canvas')el.getContext=()=>({});return el;},elementsFromPoint:(x,y)=>{reads.hit++;trace.push({kind:'read',read:'hit'});return blockers.filter(n=>x>=n.rect.left&&x<=n.rect.right&&y>=n.rect.top&&y<=n.rect.bottom);},createRange:()=>({selectNodeContents(n){this.text=n;},getClientRects(){reads.range++;return [this.text.rect];}}),fonts:events({}),getAnimations:()=>treeAnimations(doc)});
 const container=new Element('rd',{panelFrame:frame,motionStyle:motion}),host=new Element('host'),panels=[new Element('panel',{arrangeKey:'work'})],lines=[],blockers=[];host.connected=true;if(shadow){container.connected=true;container.treeRoot={host,getAnimations:()=>treeAnimations(container.treeRoot)};}else host.append(container);panels[0].kind='panel';panels[0].rect=box(100,300,1400,350);container.append(panels[0]);
 if(extra){const other=new Element('panel',{arrangeKey:'context'});other.kind='panel';other.rect=box(100,600,1400,150);panels.push(other);container.append(other);}
 if(rule){const line=new Element('line');line.rect=box(150,450,1000,40);line.borders=rule==='bottom'?{borderBottomWidth:'1px',borderBottomStyle:'solid',borderBottomColor:'rgb(20, 20, 20)'}:{borderTopWidth:'1px',borderTopStyle:'solid',borderTopColor:rule==='transparent'?'rgba(0, 0, 0, 0)':'rgb(20, 20, 20)'};lines.push(line);panels[0].append(line);}
 if(paddock){const pen=new Element('paddock',{petLedge:'inside'});pen.rect=box(100,700,1400,132);container.ledges=[pen];container.append(pen);}
 if(initialBlocker){const used=new Element('initial control');used.control=true;used.rect=box(130,930,100,70);blockers.push(used);container.append(used);}
 class ResizeObserver{constructor(fn){this.fn=fn;this.nodes=new Set();resizes.push(this);}observe(n){this.nodes.add(n);}unobserve(n){this.nodes.delete(n);}disconnect(){this.nodes.clear();}}
 class MutationObserver{constructor(fn){this.fn=fn;this.target=null;mutations.push(this);}observe(n,options){this.target=n;this.options=options;}disconnect(){this.target=null;}}
 if(observers){win.ResizeObserver=ResizeObserver;win.MutationObserver=MutationObserver;}
 const math=Object.create(Math);math.random=()=>random.length?random.shift():.5;
 const env=vm.createContext({console,Math:math,Date,Map,Set,WeakMap,setTimeout:(fn,ms)=>schedule(fn,ms),clearTimeout:id=>timers.delete(id),setInterval:(fn,ms)=>schedule(fn,ms,ms),clearInterval:id=>timers.delete(id),...win,document:doc});
 const player=standIn(()=>clock);env.ReservePetFilm=player.film;
 for(const file of ['pet-art.js','pets.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,'../extension',file),'utf8'),env,{filename:file});
 const controller=env.ReservePets.create({container,getPet:()=>pet,savePet:p=>{pet=p;},now:()=>clock});
 const advance=ms=>{const end=clock+ms;let count=0;for(;;){const ready=[...timers].filter(([,t])=>t.at<=end+1e-7).sort((a,b)=>a[1].at-b[1].at||a[0]-b[0])[0];if(!ready)break;if(++count>50000)throw Error('Timer loop');clock=Math.max(clock,ready[1].at);if(ready[1].repeat)ready[1].at=clock+ready[1].repeat;else timers.delete(ready[0]);callbacks++;ready[1].fn();}clock=end;};
 const stall=ms=>{clock+=ms;const due=[...timers].filter(([,t])=>t.at<=clock);for(const [id,t]of due){if(!timers.has(id))continue;if(t.repeat)t.at=clock+t.repeat;else timers.delete(id);t.fn();}};
 const node=()=>container.children.find(n=>n.className==='pet-layer')?.firstElementChild;
 const paint=()=>{const ready=[...timers].filter(([,t])=>t.kind==='raf').sort((a,b)=>a[1].at-b[1].at)[0];assert.ok(ready,'a postpaint geometry frame is pending');clock=Math.max(clock,ready[1].at);timers.delete(ready[0]);ready[1].fn();};
 const f={player,controller,container,host,panels,lines,blockers,win,doc,motionMedia,timers,resizes,mutations,animations,Element,box,advance,stall,paint,postpaint:()=>{paint();advance(0);},get node(){return node();},get clock(){return clock;},get reads(){return reads;},get writes(){return writes;},get trace(){return trace;},get rafCalls(){return rafCalls;},get enumerations(){return enumerations;},get layoutEnumerations(){return layoutEnumerations;},get scans(){return scans;},get callbacks(){return callbacks;},measured,random:(...r)=>{random=r;},clear:()=>{reads={rect:0,style:0,hit:0,range:0,offset:0};writes=[];trace=[];measured.clear();rafCalls=enumerations=layoutEnumerations=scans=callbacks=0;},mutate:(records)=>{for(const o of mutations)if(o.target)o.fn(records);},resize:(el=panels[0])=>{for(const o of resizes)if(o.nodes.has(el))o.fn([{target:el}]);},setPet:p=>{pet={...pet,...p};controller.sync();}};
 f.startWalk=(trot=false)=>{advance(1400);random=[.1,...Array(9).fill(trot?.98:.65)];advance(6000);assert.ok(timers.size,'a walk is scheduled');return node()._x;};return f;
}
const drawn=f=>[...new Set(f.writes.filter(w=>w.el===f.node&&w.key==='transform').map(w=>w.t))];
const nearly=(actual,expected,tolerance,message)=>assert.ok(Math.abs(actual-expected)<=tolerance,`${message}: ${actual} vs ${expected} (tolerance ${tolerance})`);
for(const hz of [60,144,240])test(`walk and trot draw at the 24fps film cadence on a ${hz}Hz display`,()=>{
 for(const trot of [false,true]){const f=fixture({hz});f.startWalk(trot);f.clear();f.advance(2000);const frames=drawn(f);assert.ok(frames.length>=46&&frames.length<=49,`${trot?'trot':'walk'} drew ${frames.length} frames in 2 s`);assert.ok(f.rafCalls<=49,'movement does not wake on every display frame');assert.equal(f.node.dataset.pose,trot?'trot':'walk');f.controller.destroy();}
});
test('walk/trot speeds follow elapsed seconds, including a delayed callback',()=>{
 for(const trot of [false,true]){const f=fixture(),start=f.startWalk(trot),v=trot?58:26;f.advance(1000);f.stall(240);f.advance(1760);nearly(f.node._x-start,v*3-v*v/(2*70),1.2,'distance after 3 real seconds');assert.ok(drawn(f).length<=73,'no burst of paints to catch up');f.controller.destroy();}
});
test('walks reuse cached geometry and collision checks between invalidations',()=>{
 const f=fixture();f.startWalk();f.clear();f.advance(1200);assert.deepEqual(f.reads,{rect:0,style:0,hit:0,range:0,offset:0});f.controller.destroy();
});
test('scroll, resize, ResizeObserver and layout mutations refresh geometry and follow the same ledge',()=>{
 const f=fixture();f.startWalk();for(const invalidate of [()=>f.win.emit('scroll'),()=>f.container.emit('scroll'),()=>f.win.emit('resize'),()=>f.doc.fonts.emit('loadingdone'),()=>f.resize(),()=>f.mutate([{type:'attributes',attributeName:'style',target:f.panels[0]}]),()=>f.mutate([{type:'childList',target:f.container,addedNodes:[],removedNodes:[]}])]){
  f.panels[0].rect.top+=13;f.panels[0].rect.bottom+=13;f.clear();invalidate();assert.equal(f.reads.rect,0);f.paint();assert.equal(f.reads.rect,0,'the click frame paints before measurement');f.advance(0);assert.equal(f.node._y,f.panels[0].rect.top+1,'the pony follows the changed ledge after paint');assert.ok(f.reads.rect>0,'invalidation measures geometry');f.clear();f.advance(150);assert.equal(f.reads.rect,0,'subsequent movement frames reuse the snapshot');
 }f.controller.destroy();
});
test('own rig/bubble events and mutations do not invalidate the page geometry cache',()=>{
 const f=fixture();f.startWalk();f.clear();f.container.emit('scroll',{target:f.node});f.mutate([{type:'attributes',attributeName:'style',target:f.node.children[0]},{type:'attributes',attributeName:'data-pose',target:f.node}]);f.advance(200);assert.equal(f.reads.rect,0);f.controller.destroy();
});
test('lying down goes through every drawing of it, evenly, at 24 a second at most',()=>{
 const f=fixture();f.advance(1600);f.player.drawn.length=0;f.controller.setFocus(true);f.advance(1500);
 const down=f.player.drawn.filter(d=>d.clip==='lie');assert.ok(down.length>=CLIPS.lie-3,down.length+' of '+CLIPS.lie+' drawings');
 for(let k=1;k<down.length;k++){const step=down[k].i-down[k-1].i;assert.ok(step===1||step===2,'drawing '+down[k-1].i+' to '+down[k].i);assert.ok(down[k].when-down[k-1].when>=1000/24-1,'one drawing a film frame');}
 const took=down.at(-1).when-down[0].when;assert.ok(took>700&&took<1000,'down in '+took+' ms');
 f.advance(1500);assert.equal(f.player.last().clip,'read');assert.equal(f.player.last().thing,'book');f.controller.destroy();
});
test('jump paths and duration are clocked in seconds without reading the target each frame',()=>{
 const f=fixture({extra:true});f.advance(1400);f.random(.22,...Array(9).fill(.5));f.advance(6000+TURN);const start={x:f.node._x,y:f.node._y};f.clear();f.advance(400);assert.equal(f.node.dataset.pose,'fall');assert.ok(f.node._y<start.y+400,'the jump is still in flight');assert.equal(f.reads.rect,0,'jump target is cached');assert.ok(drawn(f).length<=10,'jump is drawn at 24fps');f.advance(700);assert.equal(f.node._y,601,'the same destination is reached at the existing speed');f.controller.destroy();
});
test('an open bubble follows movement without offsetWidth/offsetHeight reads each frame',()=>{
 const f=fixture({extra:true});f.advance(1400);f.random(.22,...Array(9).fill(.5));f.advance(6000);f.controller.say('A synthetic reminder');f.clear();f.advance(500);assert.equal(f.reads.offset,0,'bubble size is cached');assert.equal(f.reads.rect,0,'movement stays layout-free');f.controller.destroy();
});
test('hidden tabs pause movement and resume without replaying hidden time',()=>{
 const f=fixture(),start=f.startWalk();f.advance(500);f.doc.hidden=true;f.doc.emit('visibilitychange');const x=f.node._x;f.clear();f.advance(5000);assert.equal(f.node._x,x);assert.equal(f.writes.length,0,'hidden movement and easing write nothing');f.doc.hidden=false;f.doc.emit('visibilitychange');f.advance(500);assert.ok(f.node._x>x&&f.node._x-x<16,'only visible elapsed time is simulated');assert.ok(f.node._x>start);f.controller.destroy();
});
test('unmount/destroy cancel movement, observers, geometry refreshes and held-pointer callbacks',()=>{
 const f=fixture();f.startWalk();f.resize();const old=f.node;old.emit('pointerdown',{button:0,pointerId:1,clientX:old._x,clientY:old._y});old.emit('pointermove',{pointerId:1,clientX:old._x+50,clientY:old._y});f.setPet({enabled:false});assert.equal(f.node,undefined);f.clear();f.advance(10000);assert.equal(f.writes.length,0);assert.equal(f.timers.size,0,'no callback survives unmount');assert.ok(f.resizes.every(o=>!o.nodes.size));assert.ok(f.mutations.every(o=>!o.target));f.setPet({enabled:true});const fresh=f.node,x=fresh._x;old.emit('pointermove',{pointerId:1,clientX:900,clientY:400});old.emit('pointerup',{pointerId:1,clientX:900,clientY:400});assert.equal(fresh._x,x,'detached pointer callbacks cannot move the new pony');f.controller.destroy();f.clear();f.advance(10000);assert.equal(f.timers.size,0);assert.equal(f.writes.length,0);
});

test('external invalidation promptly moves a resting pony off inserted controls or text, before any movement write',()=>{
 for(const kind of ['control','text']){const f=fixture();f.advance(1400);const x=f.node._x,y=f.node._y,used=new f.Element('used');used.rect=f.box(x-40,y-60,80,60);used.control=kind==='control';if(kind==='text')used.childNodes=[{nodeType:3,textContent:'Synthetic assignment title',rect:used.rect}];f.blockers.push(used);f.panels[0].append(used);f.random(...Array(9).fill(.8));f.clear();f.mutate([{type:'childList',target:f.panels[0],addedNodes:[used],removedNodes:[]}]);f.advance(150);assert.ok(f.reads.hit>0,'external layout invalidation rechecks occupancy');assert.ok(f.node._x>x+.1,'it leaves immediately, without waiting for the next decision');const firstWrite=f.trace.findIndex(t=>t.kind==='write'&&t.el===f.node&&t.key==='transform'),lastHit=f.trace.findLastIndex(t=>t.kind==='read'&&t.read==='hit');assert.ok(lastHit>=0&&firstWrite>lastHit,'collision reads precede movement writes');f.clear();f.advance(1000);assert.equal(f.reads.hit,0,'movement does not repeat collision hit tests');f.controller.destroy();}
});
test('reduced motion also clears a new obstruction promptly without starting a walk',()=>{
 const f=fixture();f.container.dataset.motionStyle='off';f.advance(1400);const x=f.node._x,used=new f.Element('control');used.control=true;used.rect=f.box(x-40,f.node._y-60,80,60);f.blockers.push(used);f.panels[0].append(used);f.random(...Array(9).fill(.8));f.mutate([{type:'childList',target:f.panels[0],addedNodes:[used],removedNodes:[]}]);f.postpaint();assert.ok(f.node._x>x+100,'the occupied spot is cleared immediately after paint');assert.notEqual(f.node.dataset.pose,'walk');f.controller.destroy();
});
test('a pony created in a hidden tab initializes safely and starts only after visibility returns',()=>{
 const f=fixture({hidden:true});f.clear();f.advance(3000);assert.equal(f.writes.length,0);f.doc.hidden=false;f.doc.emit('visibilitychange');f.advance(1000);assert.ok(Number.isFinite(f.node._x));assert.equal(f.node._y,301);f.controller.destroy();
});
test('geometry invalidation during a drag does not snap the released pony back before its drop',()=>{
 const f=fixture(),n=f.node;n.emit('pointerdown',{button:0,pointerId:7,clientX:n._x,clientY:n._y});n.emit('pointermove',{pointerId:7,clientX:1050,clientY:150});f.panels[0].rect.top+=50;f.panels[0].rect.bottom+=50;f.clear();f.win.emit('resize');n.emit('pointerup',{pointerId:7,clientX:1050,clientY:150});assert.equal(f.reads.rect,0,'drop selection uses the previous snapshot until paint');assert.equal(n._x,1050,'release starts at the held coordinates');f.advance(500);assert.equal(n._x,1050);assert.equal(n._y,351);f.controller.destroy();
});
test('the cached candidates retain framed modules, top/bottom rules, paddocks, and the viewport floor',()=>{
 for(const [options,y]of [[{},301],[{frame:'none'},995],[{frame:'none',rule:'top'},451],[{frame:'none',rule:'bottom'},490],[{frame:'none',rule:'transparent'},995],[{paddock:true,roam:'home'},823]]){const f=fixture(options);assert.equal(f.node._y,y,JSON.stringify(options));f.controller.destroy();}
});
test('cached ledges still reject destinations covering controls and text',()=>{
 for(const kind of ['control','text']){const f=fixture(),used=new f.Element('used');used.rect=f.box(950,235,100,80);used.control=kind==='control';if(kind==='text')used.childNodes=[{nodeType:3,textContent:'Synthetic assignment',rect:used.rect}];f.blockers.push(used);f.advance(1400);f.random(.1,.65,.8,...Array(7).fill(.65));f.advance(6000);f.advance(17000);nearly(f.node._x,1200.8,.01,'the blocked first destination is skipped');assert.ok(f.reads.hit>0);if(kind==='text')assert.ok(f.reads.range>0);f.controller.destroy();}
});
test('multiple external invalidations coalesce and an ancestor style change refreshes the same cache',()=>{
 const f=fixture();f.startWalk();f.panels[0].rect.top+=20;f.panels[0].rect.bottom+=20;f.clear();f.win.emit('scroll');f.win.emit('resize');f.resize();f.mutate([{type:'attributes',attributeName:'class',target:f.host}]);assert.equal(f.rafCalls,1,'one postpaint frame coalesces all invalidations');f.paint();f.resize();assert.equal(f.rafCalls,1,'invalidations between rAF and its task also coalesce');assert.equal(f.reads.rect,0);f.advance(0);assert.equal(f.reads.rect,1,'one rectangle measurement per changed element');assert.equal(f.node._y,321);f.clear();f.advance(250);assert.equal(f.reads.rect,0);f.controller.destroy();
});
test('detached initial event handlers and already queued observer deliveries cannot affect a remount',()=>{
 const f=fixture(),old=f.node,resize=f.resizes[0].fn,mutate=f.mutations[0].fn;f.setPet({enabled:false});assert.ok([...old.events.values()].every(s=>!s.size),'all detached pony handlers are removed');f.setPet({enabled:true});f.clear();resize([{target:f.panels[0]}]);mutate([{type:'attributes',target:f.panels[0]}]);f.advance(1);assert.equal(f.reads.rect,0,'old observer generations are ignored');f.controller.destroy();
});
test('he keeps the 24/12/6 cadence, and holds still after two minutes until the next input',()=>{
 const f=fixture(),asked=f.player.asked,rate=ms=>{asked.length=0;f.advance(ms);return asked.length;};f.controller.setFocus(true);f.advance(3500);
 const used=rate(1000);assert.ok(used>=23&&used<=25,'in use: '+used);f.advance(4000);
 const quiet=rate(2000);assert.ok(quiet>=23&&quiet<=25,'quiet: '+quiet);f.advance(18000);
 const idle=rate(2000);assert.ok(idle>=11&&idle<=13,'long idle: '+idle);f.advance(93000);
 assert.equal(rate(2000),0,'held after two minutes');f.doc.emit('pointermove');assert.ok(asked.length>0,'input moves him again');f.controller.destroy();
});

test('an initial floor obstruction cannot start an evacuation before home establishes the pony position',()=>{
 const f=fixture({initialBlocker:true}),x=f.node._x;assert.equal(f.node._y,301);f.advance(1200);assert.equal(f.node._x,x);assert.equal(f.node._y,301);assert.equal(f.node.dataset.pose,'stand');f.controller.destroy();
});
test('a jump revalidates an obstruction added mid-flight once at landing and moves off promptly',()=>{
 const f=fixture({extra:true});f.advance(1400);f.random(.22,...Array(9).fill(.5));f.advance(6000+TURN);f.advance(400);const used=new f.Element('target control');used.control=true;used.rect=f.box(760,541,80,60);f.blockers.push(used);f.panels[1].append(used);f.mutate([{type:'childList',target:f.panels[1],addedNodes:[used],removedNodes:[]}]);f.advance(1);f.random(...Array(9).fill(.8));f.clear();f.advance(150);assert.equal(f.reads.hit,0,'no per-frame collision tests during the flight');f.advance(750+TURN);assert.ok(f.reads.hit>0,'the landing is revalidated');assert.ok(f.node._x>800+1,'it does not rest on the newly occupied landing');f.clear();f.advance(200);assert.equal(f.reads.hit,0,'the evacuation walk has no per-frame hit tests');assert.equal(f.reads.rect,0);f.controller.destroy();assert.equal(f.timers.size,0,'landing recovery leaves no uncancelled clock');
});
test('appearing keeps its easing on the film clock, and the steps go by the ground he covers',()=>{
 const f=fixture({extra:true});f.panels[0].rect.top=-200;f.panels[0].rect.bottom=150;f.win.emit('scroll');f.advance(1400);f.clear();f.advance(500);nearly(Number(f.node.style.opacity),1-Math.pow(1-3.2/60,30),.02,'appearance alpha');assert.ok(new Set(f.writes.filter(w=>w.el===f.node&&w.key==='opacity').map(w=>w.t)).size<=12);f.controller.destroy();
 // the feet go by the ground he covers: the drawing is the one of the distance, one stride of the walk in .254 of his size
 const walk=fixture(),start=walk.startWalk();walk.advance(900);walk.player.drawn.length=0;const from=walk.node._x;walk.advance(1500);const steps=walk.player.drawn.filter(d=>d.clip==='walk');assert.ok(steps.length>20);let went=0;for(let k=1;k<steps.length;k++)went+=(steps[k].i-steps[k-1].i+CLIPS.walk)%CLIPS.walk;nearly(went/CLIPS.walk*.254*58,walk.node._x-from,1.6,'no hoof slides');assert.ok(walk.node._x>start);walk.controller.destroy();
});

test('a walk endpoint rechecks a control added after the destination was selected',()=>{
 const f=fixture();f.startWalk();f.advance(1000);const used=new f.Element('destination control');used.control=true;used.rect=f.box(960,241,80,60);f.blockers.push(used);f.panels[0].append(used);f.mutate([{type:'childList',target:f.panels[0],addedNodes:[used],removedNodes:[]}]);f.advance(1);f.random(...Array(9).fill(.8));f.clear();f.advance(5000);assert.equal(f.reads.hit,0,'there is no per-frame destination polling');f.advance(3000);assert.ok(f.reads.hit>0,'arrival is revalidated');assert.ok(f.node._x>1001,'the pony moves off instead of resting on the new control');f.controller.destroy();assert.equal(f.timers.size,0,'recovery owns only one cancellable film clock');
});
test('decisions and input follow checks cannot force dirty geometry before the postpaint task',()=>{
 for(const [observers,at]of [[true,1399],[false,499]]){const f=fixture({observers});if(!observers)f.doc.emit('pointermove');f.advance(at);f.panels[0].rect.top+=20;f.panels[0].rect.bottom+=20;f.clear();f.win.emit('resize');f.advance(1);assert.equal(f.reads.rect,0,'pending decisions/following use cached places');f.paint();assert.equal(f.reads.rect,0,'rAF itself does not measure');f.advance(0);assert.equal(f.reads.rect,1);assert.equal(f.node._y,321);f.controller.destroy();}
});
test('hidden, unmounted and destroyed ponies cancel both stages of the geometry refresh',()=>{
 for(const stage of ['frame','task'])for(const action of ['hidden','unmount','destroy']){const f=fixture();f.win.emit('resize');if(stage==='task')f.paint();const queued=[...f.timers.values()].find(t=>stage==='frame'?t.kind==='raf':t.at===f.clock);assert.ok(queued,'the cancellable '+stage+' stage is queued');const stale=queued.fn;f.clear();if(action==='hidden'){f.doc.hidden=true;f.doc.emit('visibilitychange');}else if(action==='unmount')f.setPet({enabled:false});else f.controller.destroy();f.clear();f.advance(1000);assert.equal(f.reads.rect,0,stage+' '+action);if(action==='hidden'){stale();assert.equal(f.reads.rect,0);f.doc.hidden=false;f.doc.emit('visibilitychange');assert.equal(f.reads.rect,0,'wake also yields until paint');f.postpaint();assert.equal(f.reads.rect,1);}else if(action==='unmount'){f.setPet({enabled:true});f.clear();stale();f.advance(1);assert.equal(f.reads.rect,0,'a stale refresh cannot measure the remounted pony');}f.controller.destroy();assert.equal(f.timers.size,0);}
});
test('drawing him looks for no animation and measures nothing, pose changes and wakes included',()=>{
 const f=fixture();f.advance(2500);f.clear();f.advance(1000);f.controller.setFocus(true);f.advance(3000);f.doc.hidden=true;f.doc.emit('visibilitychange');f.advance(500);f.doc.hidden=false;f.doc.emit('visibilitychange');f.advance(20);
 assert.equal(f.enumerations,0,'the pony has no animation of the browser to look for');f.controller.destroy();
});
test('a pony put away gives its frames back; one mounted again is dressed anew',()=>{
 const f=fixture();f.advance(2500);assert.equal(f.player.state.players,1);assert.equal(f.player.state.readAlls,1,'the movements are read once');const worn=f.player.dressed.length;assert.ok(worn>=1);
 f.setPet({});assert.equal(f.player.dressed.length,worn,'the same clothes are not put on twice');
 f.setPet({coat:'ink'});assert.equal(f.player.dressed.length,worn+1);assert.equal(f.player.dressed.at(-1).coat.label,'Ink');
 f.container.dataset.themeKit='starry';f.mutate([{type:'attributes',attributeName:'data-theme-kit',target:f.container}]);assert.equal(f.player.dressed.at(-1).hand,'strokes','the hand of the page he stands on');
 f.setPet({enabled:false});assert.equal(f.player.state.destroyed,1);f.setPet({enabled:true});assert.equal(f.player.state.players,2);f.advance(2500);assert.equal(f.player.state.readAlls,2);f.controller.destroy();assert.equal(f.player.state.destroyed,2);
});

function layoutAnimation(el){
 let finish,cancel;const finished=new Promise((yes,no)=>{finish=yes;cancel=no;}),a={playState:'running',finished,effect:{target:el,getTiming:()=>({duration:260,iterations:1})},finish(){this.playState='finished';finish();},cancel(){this.playState='idle';cancel(Error('cancelled layout animation'));}};finished.catch(()=>{});el.layoutAnimations=[a];return a;
}
for(const ancestor of [false,true])for(const end of ['finish','cancel'])test('a moving ledge refreshes after its finite WAAPI animation settles: '+JSON.stringify({ancestor,end}),async()=>{
 const f=fixture();f.startWalk();const a=layoutAnimation(ancestor?f.host:f.panels[0]);f.panels[0].rect.top=340;f.panels[0].rect.bottom=690;f.mutate([{type:'attributes',attributeName:'style',target:ancestor?f.host:f.panels[0]}]);f.postpaint();assert.equal(f.node._y,341);f.clear();f.advance(150);assert.equal(f.reads.rect,0,'movement frames retain their snapshot');f.panels[0].rect.top=390;f.panels[0].rect.bottom=740;a[end]();await Promise.resolve();await Promise.resolve();assert.equal(f.reads.rect,0,'animation completion only schedules measurement');f.postpaint();assert.equal(f.node._y,391,'a walking pony follows the final ledge geometry');assert.equal(f.reads.rect,1);assert.equal(f.layoutEnumerations,1,'the ledge tree\'s animations are read once per geometry refresh, not once per ledge/ancestor');f.clear();f.advance(200);assert.equal(f.reads.rect,0,'settled geometry is reused without polling');assert.equal(f.layoutEnumerations,0,'movement frames do not poll layout animations');f.controller.destroy();assert.equal(f.timers.size,0);
});
for(const event of ['transitionend','transitioncancel','animationend','animationcancel'])test('a moving ledge refreshes when its CSS motion settles: '+event,()=>{
 const f=fixture();f.startWalk();f.panels[0].rect.top+=70;f.panels[0].rect.bottom+=70;f.clear();f.container.emit(event,{target:f.panels[0]});assert.equal(f.reads.rect,0);f.postpaint();assert.equal(f.node._y,371);assert.equal(f.reads.rect,1);f.clear();f.advance(200);assert.equal(f.reads.rect,0);f.controller.destroy();
});
for(const jump of [false,true])test('each planned move rechecks current and destination ledges even without a resize or mutation: '+(jump?'jump':'walk'),()=>{
 const f=fixture({extra:jump});f.advance(7399);const ledge=f.panels[jump?1:0];ledge.rect.top+=jump?50:100;ledge.rect.bottom+=jump?50:100;f.random(jump?.22:.1,...Array(9).fill(jump?.5:.65));f.clear();f.advance(1001+(jump?TURN:0));assert.equal(f.node._y,jump?651:401,'the move uses the freshly measured ledge');assert.equal(f.reads.rect,jump?2:1,'geometry is rechecked once for the decision');f.clear();f.advance(200);assert.equal(f.reads.rect,0,'no movement frame measures layout');f.controller.destroy();
});
test('a planned move waits for dirty geometry to paint instead of starting from the stale ledge',()=>{
 const f=fixture({hz:1});f.advance(7399);f.panels[0].rect.top=410;f.panels[0].rect.bottom=760;f.random(.1,...Array(9).fill(.65));f.clear();f.win.emit('resize');f.advance(100);assert.equal(f.reads.rect,0);assert.notEqual(f.node.dataset.pose,'walk','the old snapshot cannot start a planned walk');assert.notEqual(f.node.dataset.pose,'trot');f.postpaint();assert.equal(f.node._y,411);f.clear();f.advance(100);assert.equal(f.node.dataset.pose,'walk','the postponed decision runs after refresh');assert.equal(f.reads.rect,0);f.controller.destroy();
});
test('settled animation callbacks from a previous mount cannot invalidate the replacement pony',async()=>{
 const f=fixture();const a=layoutAnimation(f.panels[0]);f.win.emit('resize');f.postpaint();f.setPet({enabled:false});f.panels[0].layoutAnimations=[];f.setPet({enabled:true});f.advance(100);f.clear();a.finish();await Promise.resolve();await Promise.resolve();f.advance(100);assert.equal(f.reads.rect,0,'the previous animation cannot schedule geometry work for the new mount');f.controller.destroy();
});

test('a jump launches from the current ledge after an unobserved source position change',()=>{
 const f=fixture({extra:true});f.advance(7399);f.panels[0].rect.top=400;f.panels[0].rect.bottom=750;f.random(.22,...Array(9).fill(.5));f.advance(1);assert.equal(f.node._y,401,'the source pose follows the ledge before takeoff');f.clear();f.advance(400);assert.equal(f.reads.rect,0,'takeoff does not remeasure layout');f.advance(700);assert.equal(f.node._y,601);f.controller.destroy();
});
test('finite animation completion cannot schedule geometry after destroy',async()=>{
 const f=fixture(),a=layoutAnimation(f.panels[0]);f.win.emit('resize');f.postpaint();f.controller.destroy();f.clear();a.finish();await Promise.resolve();await Promise.resolve();f.advance(100);assert.equal(f.reads.rect,0);assert.equal(f.timers.size,0);
});
// The previous read: Element.getAnimations() on every measured element and each ancestor up through shadow hosts. An
// element's own list is the animations whose target is that element, never its ::before/::after.
function perAncestorHooks(f,all){
 const own=el=>all.filter(a=>a.effect.target===el&&!a.effect.pseudoElement&&el.isConnected),checked=new Set(),out=new Set();
 for(const el of f.measured)for(let p=el;p&&!checked.has(p);p=p.parentElement||p.getRootNode?.().host){checked.add(p);for(const a of own(p))if(a.playState!=='idle'&&a.playState!=='finished'&&a.effect.getTiming().iterations!==Infinity)out.add(a);}
 return out;
}
test('ledge animations are read once per tree and hook exactly what per-ancestor reads hooked, across a shadow root and with pseudo-elements',async t=>{
 const f=fixture({shadow:true,rule:'top'});t.after(()=>f.controller.destroy());
 const [panel]=f.panels,[line]=f.lines,other=new f.Element('other'),outside=new f.Element('outside');f.container.append(other);f.host.append(outside);
 assert.equal(panel.getRootNode(),f.container.treeRoot,'the workspace is in a shadow root');assert.equal(f.host.getRootNode(),f.doc,'its host is in the document');
 const all=[],anim=(name,el,{pseudoElement,iterations=1,playState='running'}={})=>{let finish;const finished=new Promise(yes=>{finish=yes;}),then=finished.then.bind(finished),a={name,playState,hooks:0,finished,effect:{target:el,pseudoElement,getTiming:()=>({duration:260,iterations})},finish(){this.playState='finished';finish();}};finished.then=(...args)=>{a.hooks++;return then(...args);};(el.layoutAnimations||=[]).push(a);all.push(a);return a;};
 const hooked=[['ledge',panel],['rule',line],['workspace',f.container],['host',f.host]].map(([name,el])=>anim(name,el));
 anim('ledge::before',panel,{pseudoElement:'::before'});anim('host::after',f.host,{pseudoElement:'::after'});anim('unmeasured shadow element',other);anim('unrelated document element',outside);
 anim('endless workspace loop',f.container,{iterations:Infinity});anim('finished ledge',panel,{playState:'finished'});anim('idle rule',line,{playState:'idle'});
 f.clear();f.win.emit('resize');f.postpaint();
 assert.ok(f.measured.has(panel)&&f.measured.has(line),'the ledge and its rule were measured');
 assert.equal(f.layoutEnumerations,2,'one read of the shadow root and one of the document, not one per element');
 const now=all.filter(a=>a.hooks).map(a=>a.name).sort();
 assert.deepEqual(now,[...perAncestorHooks(f,all)].map(a=>a.name).sort(),'the same animations as the per-ancestor reads');
 assert.deepEqual(now,hooked.map(a=>a.name).sort());
 f.clear();f.win.emit('resize');f.postpaint();assert.ok(all.every(a=>a.hooks<=1),'an animation is hooked once');
 f.clear();hooked[3].finish();await Promise.resolve();await Promise.resolve();assert.equal(f.reads.rect,0,'completion only schedules measurement');
 f.postpaint();assert.ok(f.reads.rect>0,'the host animation settling, across the shadow boundary, measures again');
});

test('cosmetic workspace metadata and focus-clock ticks do not rescan pony geometry',t=>{
 const f=fixture();t.after(()=>f.controller.destroy());
 const row=new f.Element('rd-quick-row',{quickIndex:'0'}),clock=new f.Element('rd-focus-clock',{rdFocusClock:''});f.container.append(row);f.container.append(clock);
 f.clear();
 for(let i=0;i<20;i++){
  const text={nodeType:3,parentElement:clock,parentNode:clock,textContent:'24:59'};
  f.mutate([{type:'attributes',attributeName:'aria-selected',target:row},...['aria-label','aria-activedescendant','title','tabindex'].map(attributeName=>({type:'attributes',attributeName,target:f.panels[0]})),{type:'characterData',target:text,oldValue:'25:00'},{type:'childList',target:clock,addedNodes:[text],removedNodes:[{nodeType:3,textContent:'25:00'}]}]);
  f.advance(50);
 }
 t.diagnostic(`20 cosmetic deliveries / 1 s: scans=${f.scans}, rect reads=${f.reads.rect}, geometry frames=${f.rafCalls}`);
 assert.equal(f.scans,0);assert.equal(f.reads.rect,0);assert.equal(f.rafCalls,0);
});
test('geometry attributes, ordinary text, clock visibility and clock width changes still invalidate',t=>{
 const f=fixture();t.after(()=>f.controller.destroy());const clock=new f.Element('rd-focus-clock',{rdFocusClock:''});f.container.append(clock);
 const cases=[...['style','class','hidden','open','data-pet-ledge','data-arrange-key','aria-hidden','aria-expanded','aria-selected','role'].map(attributeName=>({type:'attributes',attributeName,target:f.panels[0]})),{type:'attributes',attributeName:'data-panel-frame',target:f.container},{type:'attributes',attributeName:'style',target:f.host},{type:'attributes',attributeName:'hidden',target:clock},{type:'characterData',oldValue:'Old title',target:{nodeType:3,parentElement:f.panels[0],parentNode:f.panels[0],textContent:'A longer title'}},{type:'characterData',oldValue:'99:59',target:{nodeType:3,parentElement:clock,parentNode:clock,textContent:'100:00'}},{type:'childList',target:clock,addedNodes:[{nodeType:3,textContent:'Done'}],removedNodes:[{nodeType:3,textContent:'00:00'}]}];
 for(const record of cases){f.panels[0].rect.top++;f.panels[0].rect.bottom++;f.clear();f.mutate([record]);assert.equal(f.reads.rect,0);f.postpaint();assert.equal(f.scans,1,record.attributeName||record.type);assert.equal(f.node._y,f.panels[0].rect.top+1);}
});
// The art film (motion.js) writes inline --rd-tf/--rd-op/transform/opacity on every SVG part as each stroke starts and
// frees; a course click's drawing-in made the pony re-measure ~80 times. A drawing's parts and the drawn frames cannot
// move an HTML ledge, so they do not invalidate; the outer <svg> box and any structural change still do.
function drawingParts(f){
 const svg=new f.Element('rd-banner-art'),part=new f.Element('art-stroke'),frame=new f.Element('rd-frame'),framePart=new f.Element('rd-frame-stretch'),nav=new f.Element('chn-frames'),navFrame=new f.Element('rd-frame');
 part.ownerSVGElement=svg;svg.append(part);f.panels[0].append(svg);frame.append(framePart);f.panels[0].append(frame);nav.append(navFrame);f.container.append(nav);
 return {svg,part,frame,framePart,nav,navFrame};
}
test('art-film style writes on SVG parts and inside drawn frames do not rescan pony geometry',t=>{
 const f=fixture();t.after(()=>f.controller.destroy());const d=drawingParts(f);f.clear();
 for(let i=0;i<20;i++){
  f.mutate([...['style','class','transform','d','stroke-dashoffset','opacity'].map(attributeName=>({type:'attributes',attributeName,target:d.part})),...['style','class','data-kind'].flatMap(attributeName=>[d.frame,d.framePart,d.nav,d.navFrame].map(target=>({type:'attributes',attributeName,target})))]);
  f.advance(1000/24);
 }
 t.diagnostic(`20 art-film deliveries: scans=${f.scans}, rect reads=${f.reads.rect}, geometry frames=${f.rafCalls}`);
 assert.equal(f.scans,0);assert.equal(f.reads.rect,0);assert.equal(f.rafCalls,0);
});
test('the outer drawing box, its structure and HTML around drawings still invalidate',t=>{
 const f=fixture();t.after(()=>f.controller.destroy());const d=drawingParts(f);
 const cases=[{type:'attributes',attributeName:'style',target:d.svg},{type:'attributes',attributeName:'viewBox',target:d.svg},{type:'childList',target:d.svg,addedNodes:[new f.Element('art-stroke')],removedNodes:[]},{type:'childList',target:d.frame,addedNodes:[],removedNodes:[new f.Element('rd-frame-stretch')]},{type:'attributes',attributeName:'style',target:f.panels[0]}];
 for(const record of cases){f.panels[0].rect.top++;f.panels[0].rect.bottom++;f.clear();f.mutate([record]);assert.equal(f.reads.rect,0);f.postpaint();assert.equal(f.scans,1,record.attributeName||record.type);assert.equal(f.node._y,f.panels[0].rect.top+1);}
});
for(const options of [{},{motion:'off'},{motion:'still'},{mediaReduced:true},{observers:false}])test('empty pony reels and ledge following stay asleep without input: '+JSON.stringify(options),t=>{
 const f=fixture(options);t.after(()=>f.controller.destroy());f.advance(300);f.clear();f.advance(1000);
 t.diagnostic(`empty pony / 1 s: callbacks=${f.callbacks}, scans=${f.scans}, rect reads=${f.reads.rect}`);
 assert.equal(f.callbacks,0,'no empty reel or 500 ms follow callback');assert.equal(f.scans,0);assert.equal(f.reads.rect,0);
});
test('a movement not read yet leaves him as he is, and he does not set off before his steps are here',()=>{
 const f=fixture();for(const name of ['walk','trot','lie'])f.player.late.add(name);f.startWalk();f.advance(400);assert.equal(f.node.dataset.pose,'stand','no walk without its drawings');
 assert.ok(f.player.drawn.every(d=>!['walk','trot','lie'].includes(d.clip)));f.player.late.clear();f.random(.1,...Array(9).fill(.65));f.advance(1500);assert.equal(f.node.dataset.pose,'walk');f.controller.destroy();
});
test('reduced motion shows one still drawing and both workspace and OS motion changes resume him',t=>{
 for(const mode of ['off','still','media']){const f=fixture(),asked=f.player.asked;t.after(()=>f.controller.destroy());f.advance(2500);assert.ok(asked.length>10);
  if(mode==='media'){f.motionMedia.matches=true;f.motionMedia.emit('change');}else{f.container.dataset.motionStyle=mode;f.mutate([{type:'attributes',attributeName:'data-motion-style',target:f.container}]);}
  f.advance(200);f.clear();const before=f.player.drawn.length;f.advance(1000);assert.equal(f.player.drawn.length,before,mode+' draws nothing new');assert.equal(f.callbacks,0,mode+' leaves no periodic reel or follow timer');assert.equal(f.node.dataset.still,'true');
  if(mode==='media'){f.motionMedia.matches=false;f.motionMedia.emit('change');}else{f.container.dataset.motionStyle='full';f.mutate([{type:'attributes',attributeName:'data-motion-style',target:f.container}]);}
  asked.length=0;f.advance(200);assert.ok(asked.length>=3,mode+' resumes');assert.equal(f.node.dataset.still,'false');
 }
});
for(const observers of [true,false])test('input wakes a single follow check and unobserved ledge movement is recovered: '+observers,t=>{
 const f=fixture({observers});t.after(()=>f.controller.destroy());f.panels[0].rect.top+=20;f.panels[0].rect.bottom+=20;f.clear();
 for(let i=0;i<100;i++)f.doc.emit('pointermove');f.doc.emit('input');f.advance(499);assert.equal(f.reads.rect,0,'input does not synchronously measure layout');f.advance(30);assert.equal(f.node._y,321);assert.equal(f.scans,1,'one postpaint scan serves the input burst');f.clear();f.advance(400);assert.equal(f.reads.rect,0,'no idle follow timer is rearmed');
});
test('hidden and unmounted ponies cancel input follow wakeups and dormant reel restarts',t=>{
 const f=fixture();t.after(()=>f.controller.destroy());const staleMedia=[...f.motionMedia.events.get('change')||[]][0];f.doc.emit('pointermove');f.node.emit('animationstart');f.setPet({enabled:false});assert.equal(f.timers.size,0);assert.equal(f.motionMedia.events.get('change')?.size||0,0);
 f.setPet({enabled:true});f.clear();staleMedia?.({type:'change'});f.advance(1);assert.equal(f.reads.rect,0);assert.equal(f.enumerations,0,'a detached media listener cannot restart the replacement pony');
 f.doc.emit('pointermove');f.doc.hidden=true;f.doc.emit('visibilitychange');f.clear();f.advance(1000);assert.equal(f.callbacks,0);f.doc.hidden=false;f.doc.emit('visibilitychange');f.postpaint();assert.equal(f.node._y,301);
});

test('over a room the companion keeps still but steps up onto the course strip when the strip appears under it', () => {
 // (the public tree spreads long lines over several, whitespace only: the code is read without the breaks)
 const source = require('node:fs').readFileSync(require('node:path').join(__dirname, '../extension/pets.js'), 'utf8').replace(/\n[ \t]*/g, '');
 assert.match(source, /if\(roomBusy\(\)\)\{if\(spot\.ledge&&underRoom\(spot\.ledge\)&&!grab&&!goal\)place\(\);else if\(!spot\.ledge&&geometry&&!grab&&!goal&&!\(Number\(container\.dataset\?\.chMoving\|\|0\)>Date\.now\(\)\)\)settleFloor\(\);refreshLater\(\);return;\}/);
 const settle = source.slice(source.indexOf('function settleFloor()'), source.indexOf('function scheduleFollow()'));
 assert.ok(settle.includes('floorNow()') && !/querySelectorAll|measurePlaces/.test(settle), 'one read of the strip, not a measure of every ledge');
 assert.match(source, /const floor=floorNow\(\);/, 'the full measure uses the same ground');
});

