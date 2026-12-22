'use strict';
// Multitask (the desk): the pane gate (pane-gate.js) and a pane's end of the bus (pane-client.js). The gate and the client run here in a made-up pane: a window whose parent is the top page, whose frame
// element carries the desk's token, with the real bus (multitask-bus.js) between them.
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=file=>fs.readFileSync(path.join(__dirname,'../extension',file),'utf8');
const P=require('../extension/pane-path.js'),B=require('../extension/multitask-bus.js'),G=require('../extension/pane-gate.js'),C=require('../extension/pane-client.js');
const ORIGIN='https://school.instructure.com',TOKEN='abcdefghijklmnop0123456789';
const tick=()=>new Promise(done=>setImmediate(done));
const plain=value=>JSON.parse(JSON.stringify(value));

test('in a top page, or a frame that is not a pane, the gate returns at once and leaves nothing behind',()=>{
 const top={};top.top=top;const env=vm.createContext(top);
 vm.runInContext(source('pane-gate.js'),env);
 assert.equal(env.ReservePaneGate,undefined);
 const frame={top:{},frameElement:{hasAttribute:()=>false}};const other=vm.createContext(frame);
 vm.runInContext(source('pane-gate.js'),other);
 assert.equal(other.ReservePaneGate,undefined);
 assert.doesNotThrow(()=>vm.runInContext(source('pane-client.js'),vm.createContext({})));
});

// ---------------------------------------------------------------- a made-up pane
function loc(at){
 let url=new URL(at,ORIGIN);const replaced=[];
 // (go: Canvas's own router moves the page without a load)
 return {replaced,origin:url.origin,get href(){return url.href;},get pathname(){return url.pathname;},get search(){return url.search;},replace(to){replaced.push(String(to));},go(to){url=new URL(to,ORIGIN);}};
}
function element(tag,props={}){
 const attrs={...(props.attrs||{})};
 return {nodeType:1,tagName:tag.toUpperCase(),isConnected:true,parentElement:null,closest:()=>null,contains:()=>false,getClientRects:()=>[],...props,
  hasAttribute:name=>Object.hasOwn(attrs,name),getAttribute:name=>Object.hasOwn(attrs,name)?attrs[name]:null,setAttribute(name,value){attrs[name]=String(value);}};
}
// a window with capture and bubble listeners on itself and its document; fire() runs them in that order
// live: the frame's data-chd-live, the one assignment the pane was opened live on ('<course>/<assignment>')
function pane({at='/courses/1/pages/notes',token=TOKEN,id='p2',live='',reply={ok:true},attrs}={}){
 const posted=[],asks=[],styles=[],timers=[],listeners={w:[],d:[]};
 const parent={postMessage:(data,origin)=>posted.push({data,origin})};
 const frameAttrs=attrs||{'data-chd-pane':token,name:'chd-pane-'+id,...(live?{'data-chd-live':String(live)}:{})};
 const head={append:el=>{styles.push(el);el.remove=()=>{styles.splice(styles.indexOf(el),1);};}};
 const html=element('html');
 // (a listener taken away is gone: what the gate removes is checked by firing again)
 const off=list=>(type,fn,opts)=>{const capture=opts===true||!!opts?.capture,i=list.findIndex(l=>l.type===type&&l.fn===fn&&l.capture===capture);if(i>=0)list.splice(i,1);};
 const doc={readyState:'complete',title:'Notes for unit 1',head,documentElement:html,
  createElement:tag=>element(tag),querySelectorAll:()=>[],
  addEventListener:(type,fn,opts)=>listeners.d.push({type,fn,capture:opts===true||!!opts?.capture,once:!!opts?.once}),removeEventListener:off(listeners.d)};
 const env={parent,top:parent,frameElement:{hasAttribute:n=>Object.hasOwn(frameAttrs,n),getAttribute:n=>frameAttrs[n]??null},
  document:doc,location:loc(at),console,URL,
  scrollX:0,scrollY:0,stopped:0,stop(){env.stopped++;},opened:[],open(...a){env.opened.push(a);},
  scrollTo(x,y){env.scrollX=x;env.scrollY=y;},focus(){},
  setTimeout:(fn,ms)=>{timers.push({fn,ms});return timers.length;},clearTimeout(){},setInterval:()=>0,clearInterval(){},
  MutationObserver:class{observe(){}},CustomEvent:class{constructor(type,init){this.type=type;this.detail=init?.detail;}},
  dispatchEvent(event){(env.events??=[]).push(event);return true;},
  addEventListener:(type,fn,opts)=>listeners.w.push({type,fn,capture:opts===true||!!opts?.capture,once:!!opts?.once}),removeEventListener:off(listeners.w),
  chrome:{runtime:{sendMessage:async message=>{asks.push(message);return typeof reply==='function'?reply(message):reply;}}}};
 env.window=env;
 const ctx=vm.createContext(env);
 function fire(type,init={}){
  const target=init.target||html;let stop=false,now=false;
  if(target.nodeType===1&&!('ownerDocument' in target))target.ownerDocument=doc;
  const event={type,button:0,ctrlKey:false,metaKey:false,shiftKey:false,altKey:false,repeat:false,isComposing:false,...init,target,defaultPrevented:false,
   composedPath:()=>[target,html,doc,env],preventDefault(){event.defaultPrevented=true;},stopPropagation(){stop=true;},stopImmediatePropagation(){stop=true;now=true;}};
  const run=(list,capture)=>{for(const l of [...list])if(l.type===type&&l.capture===capture&&!now){if(l.once)list.splice(list.indexOf(l),1);l.fn(event);}};
  run(listeners.w,true);if(!stop)run(listeners.d,true);if(!stop)run(listeners.d,false);if(!stop)run(listeners.w,false);
  return event;
 }
 // a message from the desk (S's host), as the browser hands it to this window
 const shell=(type,body)=>fire('message',{data:B.build(type,body,{token,origin:ORIGIN}),origin:ORIGIN,source:parent});
 const sent=()=>posted.map(p=>B.read(p.data,{origin:ORIGIN,from:'pane',token})).map(r=>r.ok?r.msg:{bad:r.why});
 // (the registration loads pane-path.js before the gate; bare: the gate alone, as when that file is missing)
 const run=(file,{bare=false}={})=>{if(file==='pane-gate.js'&&!bare&&!env.ReservePanePath)vm.runInContext(source('pane-path.js'),ctx);vm.runInContext(source(file),ctx);};
 return {env,ctx,posted,asks,styles,timers,listeners,fire,shell,sent,html,run};
}

test('stopFor is the shared classifier: a quiz is full, a hand-in page is a reading view unless the pane is live on that one assignment',()=>{
 const want={'/courses/1/quizzes/2':'full','/courses/1/quizzes/2/take':'full','/courses/1/quizzes/2/take/questions/3':'full','/courses/1/quizzes/2/history':'full',
  '/courses/1/quizzes':'','/courses/1/assignments/2':'handin','/courses/1/assignments/2/submissions/9':'handin','/courses/1/assignments':'',
  '/courses/1/assignments/syllabus':'','/courses/1/pages/notes':'','/courses/1/assessment_sessions':'full','/':'','/courses/1/modules':'','/courses/1/files/5':''};
 for(const [p,why] of Object.entries(want)){
  assert.equal(G.stopFor(p),why,p);
  assert.equal(G.stopFor(p,'1/2'),why==='handin'?'':why,p+' (live on 1/2)');
  assert.equal(G.stopFor(p,'1/3'),why,p+' (live on another assignment)');
  assert.equal(G.stopFor(p,true),why,p+' (a bare flag names no assignment)');
  assert.equal(G.stopFor(p,'1'),why,p+' (a flag that is no key)');
  assert.equal(B.pageKind(p)==='quiz',why==='full',p+': the bus reads it the same');
 }
 // the gate, the worker and the bus share one classifier: the gate and the worker keep no pattern of their own
 for(const file of ['pane-gate.js','pane-worker.js'])assert.doesNotMatch(source(file),/take\|resume/,file);
 assert.equal(B.FULL,P.FULL,'the bus uses the shared pattern');
 assert.equal(G.stopFor('/courses/1/assignments/%ZZ'),'odd','an address that does not decode cannot be placed: it stops');
});

test('odd address forms are read as Canvas reads them: a quiz in any spelling is full, an odd hand-in is never live, an odd page stops',()=>{
 // ("//", a dot at a segment's end, an encoded slash or backslash, a backslash, upper case, a file extension)
 for(const p of ['/courses/1/quizzes//5/take','//courses/1/quizzes/5','/courses/1/quizzes/5.','/courses/1/quizzes/5./take','/courses/1/quizzes/5%2Ftake',
  '/courses/1/quizzes%2F5','/courses/1/quizzes/5%5Ctake','/courses/1/quizzes\\5\\take','/courses/1/QUIZZES/5/TAKE','/Courses/1/Quizzes/5','/courses/1/quizzes/5.html',
  '/courses/1/quizzes/5/take.json','/courses/1/Assessment_Sessions','/courses/1/quizzes/%35/take']){
  assert.equal(G.stopFor(p),'full',p);assert.equal(G.stopFor(p,'1/5'),'full',p+' (live)');assert.equal(P.classify(p).quiz,true,p);
 }
 for(const p of ['/courses/1/assignments//2','/courses/1/assignments/2.','/courses/1/assignments%2F2','/courses/1//assignments/2/submissions/9','/courses/1/assignments/2%5C']){
  assert.equal(P.classify(p).assignment,'1/2',p);assert.equal(P.classify(p).odd,true,p);assert.equal(G.stopFor(p,'1/2'),'handin',p+': odd, so never live');
 }
 for(const p of ['/courses/1/assignments/2.html','/courses/1/ASSIGNMENTS/2','/courses/1/assignments/2/']){
  assert.equal(G.stopFor(p),'handin',p);assert.equal(G.stopFor(p,'1/2'),'',p+' (live on it)');assert.equal(G.stopFor(p,'1/3'),'handin',p+' (live on another)');
 }
 for(const p of ['/courses/1//pages/notes','/courses/1/pages/notes.','/courses/1/pages%2Fnotes','/courses/1/modules/%ZZ','/courses/1/pages\\notes'])assert.equal(G.stopFor(p),'odd',p);
 assert.equal(G.stopFor('/courses/1/pages/notes.html'),'','a file extension alone is no odd form');
 // the query: signing in as someone else and downloads are blocked; the hash is never part of a pathname
 assert.equal(P.classify('/courses/1/pages/a','?become_user_id=3').block,'auth');
 assert.equal(P.classify('/courses/1/files/5','?download_frd=1').block,'download');
 assert.equal(P.classify('/login/canvas').block,'auth');assert.equal(P.classify('/api/v1/courses').block,'api');
 assert.equal(P.classify(new URL('/courses/1/quizzes/5/take?x=1#top',ORIGIN).pathname).full,true);
 assert.equal(P.classify('/courses/1/quizzes/5','?preview=1#x').quiz,true);
 assert.deepEqual([P.liveKey('1/2'),P.liveKey('1'),P.liveKey(true),P.liveKey('1/2/3'),P.liveKey(' 1/2')],['1/2','','','','']);
 // the bus reads an odd form as no Canvas address: it never names a pane's page
 for(const p of ['/courses/1/quizzes//5/take','/courses/1//pages/a','/courses/1/pages%2Fa','/courses/1/pages/a.'])assert.equal(B.canvasPath(p,ORIGIN),null,p);
});

test('no pane-path.js: the gate cannot place any address, so it stops every page and puts nothing in',()=>{
 const p=pane();p.run('pane-gate.js',{bare:true});
 assert.equal(p.env.stopped,1);assert.equal(p.asks.length,0);assert.equal(p.env.ReservePaneGate.verify(TOKEN),false);
});

test('the gate and pane.css hide the same chrome; the gate knows the bus tokens and pane names',()=>{
 const sheet=source('pane.css').replace(/\/\*[\s\S]*?\*\//g,'').trim();
 assert.equal(sheet,G.CSS.trim());
 for(const id of ['#header','#left-side','.ic-app-nav-toggle-and-crumbs','#footer','#reserve-update-slip'])assert.ok(G.CSS.includes(id),id);
 // (every side has its course list, so the dock is no longer hidden in one)
 assert.equal(G.CSS.includes('#reserve-companion-dock'),false,'the dock shows in a side');
 assert.match(G.CSS,/#wrapper\{margin-left:0!important\}/);
 for(let i=0;i<20;i++)assert.match(B.newToken(),G.TOKEN);
 assert.equal(G.PANE.exec('chd-pane-p2')[1],'p2');assert.equal(G.PANE.exec('chd-pane-'),null);assert.equal(G.PANE.exec('other'),null);
});

test('in a pane, before Canvas paints: the chrome is hidden, the PDF host is claimed, and the worker is asked once',async()=>{
 const p=pane();p.run('pane-gate.js');
 const gate=p.env.ReservePaneGate;
 assert.equal(gate.verified,false);assert.equal(gate.token,TOKEN);assert.equal(gate.pane,'p2');assert.equal(gate.live,'');
 assert.equal(gate.path,'/courses/1/pages/notes');
 assert.equal(p.styles.length,1);assert.equal(p.styles[0].textContent,G.CSS);assert.ok(p.styles[0].hasAttribute('data-chd-pane'));
 assert.equal(p.env.ReservePdfHostController.active(),false,'pdf-host.js finds a controller and does not start');
 await assert.rejects(p.env.ReservePdfHostController.openLocal());
 assert.deepEqual(plain(p.asks),[{type:'chd-pane-load',token:TOKEN,url:ORIGIN+'/courses/1/pages/notes'}]);
 assert.equal(gate.verify('another-token-0123456'),false);assert.equal(gate.verified,false);
 assert.equal(gate.verify(TOKEN),true);assert.equal(gate.verified,true);
 assert.equal(vm.runInContext('"use strict";try{globalThis.ReservePaneGate=null;"kept"}catch{"refused"}',p.ctx),'refused');
 assert.equal(Object.isFrozen(gate),true);
 await tick();assert.equal(p.styles.length,1,'answered yes: the chrome stays hidden');
 assert.equal(p.posted.length,0,'nothing is said to the desk by the gate on an ordinary page');
});

test('a gate the worker refuses takes its hiding rules away; no answer: asked three times, 1 and 3 s apart',async()=>{
 const p=pane({reply:{ok:false,why:'token'}});p.run('pane-gate.js');
 await tick();await tick();
 assert.equal(p.styles.length,0);assert.equal(p.asks.length,1,'a refusal is final');
 const q=pane({reply:()=>undefined});q.run('pane-gate.js');
 const gaps=[];
 for(let i=0;i<8;i++){await tick();const t=q.timers.shift();if(t){gaps.push(t.ms);t.fn();}}
 await tick();await tick();
 assert.equal(q.asks.length,3);assert.deepEqual(gaps,[1000,3000]);assert.equal(q.styles.length,0);
});

test('a gate refused, or with no answer, takes away all it put in: its press handler, the pause and its word, the PDF host claim, the hiding rules',async()=>{
 for(const reply of [{ok:false,why:'token'},()=>undefined]){
  const p=pane({reply}),si=p.env.setInterval,ci=p.env.clearInterval;p.run('pane-gate.js');
  assert.notEqual(p.env.setInterval,si,'the pause is in while the gate waits');assert.ok(p.env.ReservePdfHostController);
  for(let i=0;i<8;i++){await tick();const t=p.timers.shift();if(t)t.fn();}await tick();await tick();
  assert.equal(p.styles.length,0);
  assert.equal(p.env.setInterval,si,'the window\'s own timers again');assert.equal(p.env.clearInterval,ci);
  assert.equal(p.env.ReservePdfHostController,undefined,'no PDF host claimed in a page Canvas Harness is not in');
  assert.deepEqual(p.listeners.w.filter(l=>l.type==='click'||l.type==='chd-pane-state'),[]);
  assert.equal(p.env.ReservePaneGate.verified,false);
 }
 // a file press the gate holds for the client goes at once when the gate is refused: followed in the side
 const held=pane({at:'/courses/1/modules',reply:{ok:false,why:'token'}});held.run('pane-gate.js');
 held.fire('click',{target:element('a',{href:ORIGIN+'/courses/1/files/5',textContent:'handout.pdf',attrs:{href:'/courses/1/files/5'}})});
 assert.deepEqual(held.env.location.replaced,[]);
 await tick();await tick();await tick();
 assert.deepEqual(held.env.location.replaced,[ORIGIN+'/courses/1/files/5']);assert.equal(held.env.ReservePaneGate.take(),null);
 // answered yes: all of it stays
 const ok=pane();ok.run('pane-gate.js');await tick();await tick();
 assert.equal(ok.listeners.w.filter(l=>l.type==='click'||l.type==='chd-pane-state').length,2);assert.ok(ok.env.ReservePdfHostController);
});

test('"early" (the browser still named the frame\'s first document) is no refusal: asked again 60, 120, 240 ms... six times',async()=>{
 const drain=async p=>{const gaps=[];for(let i=0;i<16;i++){await tick();const t=p.timers.shift();if(t){gaps.push(t.ms);t.fn();}}await tick();await tick();return gaps;};
 let n=0;const p=pane({reply:()=>++n<3?{ok:false,why:'early'}:{ok:true}});p.run('pane-gate.js');
 assert.deepEqual(await drain(p),[60,120]);
 assert.equal(p.asks.length,3);assert.equal(p.styles.length,1,'the third ask is answered yes: the chrome stays hidden');
 assert.equal(p.html.getAttribute('data-chd-pane-why'),null);
 const q=pane({reply:{ok:false,why:'early'}});q.run('pane-gate.js');
 assert.deepEqual(await drain(q),[60,120,240,480,960,1920]);
 assert.equal(q.asks.length,7);assert.equal(q.styles.length,0);assert.equal(q.html.getAttribute('data-chd-pane-why'),'early');
});

test('a wrong token, a frame of a frame, or a frame without the token: no gate',()=>{
 for(const setup of [{attrs:{'data-chd-pane':'short',name:'chd-pane-p2'}},{attrs:{name:'chd-pane-p2'}}]){
  const p=pane(setup);p.run('pane-gate.js');
  assert.equal(p.env.ReservePaneGate,undefined);assert.equal(p.asks.length,0);assert.equal(p.styles.length,0);
 }
 const p=pane();p.env.parent={postMessage(){}};p.run('pane-gate.js');
 assert.equal(p.env.ReservePaneGate,undefined,'the parent is not the top page');
});

test('a hand-in page landed on in a pane is stopped and told to the desk as a raw bus envelope; a quiz likewise; live is let through',()=>{
 const a=pane({at:'/courses/1/assignments/2?x=1'});a.run('pane-gate.js');
 assert.equal(a.env.stopped,1);assert.equal(a.asks.length,0,'nothing of Canvas Harness goes into a stopped page');
 assert.equal(a.posted[0].origin,ORIGIN);
 assert.deepEqual(plain(a.sent()),[{ns:'chd-mt',v:1,type:'chd-pane-handin',token:TOKEN,body:{path:'/courses/1/assignments/2?x=1',title:'',how:'landed'}}]);
 for(const at of ['/courses/1/quizzes/2','/courses/1/quizzes/2/take']){
  const q=pane({at});q.run('pane-gate.js');
  assert.equal(q.env.stopped,1);assert.deepEqual(plain(q.sent()),[{ns:'chd-mt',v:1,type:'chd-pane-full',token:TOKEN,body:{path:at}}]);
 }
 const live=pane({at:'/courses/1/assignments/2',live:'1/2'});live.run('pane-gate.js');
 assert.equal(live.env.stopped,0);assert.equal(live.asks.length,1);assert.equal(live.env.ReservePaneGate.live,'1/2');
});

test('the live flag names one assignment: a pane live on one is stopped on another, and on a bare or copied flag',()=>{
 for(const [live,at] of [['1/3','/courses/1/assignments/2'],['1','/courses/1/assignments/2'],['true','/courses/1/assignments/2'],['2/2','/courses/1/assignments/2/submissions/9']]){
  const p=pane({at,live});p.run('pane-gate.js');
  assert.equal(p.env.stopped,1,live+' '+at);assert.equal(p.asks.length,0);
  assert.equal(p.sent()[0].type,'chd-pane-handin');
 }
});

test('odd addresses landed on in a pane are stopped and told to the desk as Canvas reads them; a stopped gate answers no worker',()=>{
 const q=pane({at:'/courses/1/quizzes//5/take'});q.run('pane-gate.js');
 assert.equal(q.env.stopped,1);assert.equal(q.asks.length,0);
 assert.deepEqual(plain(q.sent()),[{ns:'chd-mt',v:1,type:'chd-pane-full',token:TOKEN,body:{path:'/courses/1/quizzes/5/take'}}]);
 for(const at of ['/courses/1/QUIZZES/5/TAKE','/courses/1/quizzes/5./take','/courses/1/quizzes/5%2Ftake','/courses/1/quizzes/5.html']){
  const p=pane({at});p.run('pane-gate.js');assert.equal(p.env.stopped,1,at);assert.equal(p.sent()[0].type,'chd-pane-full',at);
 }
 const h=pane({at:'/courses/1/assignments//2?x=1',live:'1/2'});h.run('pane-gate.js');
 assert.equal(h.env.stopped,1,'an odd hand-in address is never live');
 assert.deepEqual(plain(h.sent()[0].body),{path:'/courses/1/assignments/2?x=1',title:'',how:'landed'});
 const o=pane({at:'/courses/1//pages/notes'});o.run('pane-gate.js');
 assert.equal(o.env.stopped,1);assert.equal(o.sent()[0].type,'chd-pane-full');assert.equal(o.sent()[0].body.path,'/courses/1/pages/notes');
 // the worker's check in a stopped document: refused, and nothing is verified
 for(const p of [q,h,o]){const g=p.env.ReservePaneGate;assert.equal(g.stopped,true);assert.equal(g.asked,false);assert.equal(g.verify(TOKEN),false);assert.equal(g.verified,false);}
 const good=pane();good.run('pane-gate.js');assert.equal(good.env.ReservePaneGate.asked,true);assert.equal(good.env.ReservePaneGate.stopped,false);
});

test('before pane-client.js is in, a plain press on a Canvas link stays in the pane without adding history',()=>{
 const p=pane();p.run('pane-gate.js');
 const link=element('a',{href:ORIGIN+'/courses/1/pages/two',attrs:{href:'/courses/1/pages/two'}});
 const e=p.fire('click',{target:link});
 assert.equal(e.defaultPrevented,true);assert.deepEqual(p.env.location.replaced,[ORIGIN+'/courses/1/pages/two']);
 const away=element('a',{href:'https://example.com/',attrs:{href:'https://example.com/'}});
 assert.equal(p.fire('click',{target:away}).defaultPrevented,false);
 const tab=element('a',{href:ORIGIN+'/courses/1/pages/three',attrs:{href:'/x',target:'_blank'}});
 assert.equal(p.fire('click',{target:tab}).defaultPrevented,false);
 assert.equal(p.fire('click',{target:link,ctrlKey:true}).defaultPrevented,false);
});

test('before pane-client.js is in, a press the gate follows leaves the press mark: Canvas\'s redirect of it to a hand-in page counts as pressed',()=>{
 const store=new Map(),ss={getItem:k=>store.has(k)?store.get(k):null,setItem:(k,v)=>{store.set(k,String(v));},removeItem:k=>{store.delete(k);}};
 const K='reserve:pane-press:chd-pane-p2';
 const p=pane({at:'/courses/1/modules'});p.env.sessionStorage=ss;p.env.name='chd-pane-p2';p.run('pane-gate.js');
 // a link the gate leaves to the browser leaves no mark
 p.fire('click',{target:element('a',{href:'https://example.com/',attrs:{href:'https://example.com/'}})});
 p.fire('click',{target:element('a',{href:ORIGIN+'/courses/1/pages/three',attrs:{href:'/x',target:'_blank'}})});
 assert.equal(store.size,0);
 // a Modules item pressed: followed in the pane, with the mark of the moment it was pressed
 const item=element('a',{href:ORIGIN+'/courses/1/modules/items/7',attrs:{href:'/courses/1/modules/items/7'}});
 const before=Date.now(),e=p.fire('click',{target:item});
 assert.equal(e.defaultPrevented,true);assert.deepEqual(p.env.location.replaced,[ORIGIN+'/courses/1/modules/items/7']);
 const t=Number(store.get(K));assert.ok(t>=before&&t<=Date.now(),'the mark is the time of the press');
 assert.equal(p.env.ReservePaneGate.pressed,true);
 // pane-client.js arriving in this same document before the move is done (verified, then run) keeps the mark: it wipes
 // only a mark a document that loaded as itself was left
 p.env.ReservePaneGate.verify(TOKEN);p.run('multitask-bus.js');p.run('pane-client.js');
 assert.ok(p.env.ReservePaneClient);assert.equal(store.get(K),String(t));
 const fresh=pane({at:'/courses/1/modules'});fresh.env.sessionStorage=ss;fresh.env.name='chd-pane-p9';
 store.set('reserve:pane-press:chd-pane-p9','1');fresh.run('pane-gate.js');fresh.env.ReservePaneGate.verify(TOKEN);fresh.run('multitask-bus.js');fresh.run('pane-client.js');
 assert.equal(fresh.env.ReservePaneGate.pressed,false);assert.equal(store.has('reserve:pane-press:chd-pane-p9'),false,'a stale mark is wiped as before');
 // where Canvas sends that press, a hand-in page: the next document's gate tells the desk it was pressed, and reads the mark once
 const q=pane({at:'/courses/1/assignments/3'});q.env.sessionStorage=ss;q.env.name='chd-pane-p2';q.run('pane-gate.js');
 assert.deepEqual(plain(q.sent()),[{ns:'chd-mt',v:1,type:'chd-pane-handin',token:TOKEN,body:{path:'/courses/1/assignments/3',title:'',how:'click'}}]);
 assert.equal(store.has(K),false);
 const r=pane({at:'/courses/1/assignments/3'});r.env.sessionStorage=ss;r.env.name='chd-pane-p2';r.run('pane-gate.js');
 assert.equal(plain(r.sent())[0].body.how,'landed','landed on again with no press: landed');
});

test('before pane-client.js is in, a press on a file waits for it and the client takes it as its own: a PDF to a PDF pane of its own, a file beside, the side kept; the client never in: followed after 1.5 s',()=>{
 const a=(href,text,more={})=>element('a',{href:new URL(href,ORIGIN).href,textContent:text,attrs:{href},...more});
 const welcome=links=>({pane:'p2',size:'medium',width:700,height:600,focused:true,visible:true,links});
 const store=new Map(),ss={getItem:k=>store.has(k)?store.get(k):null,setItem:(k,v)=>{store.set(k,String(v));},removeItem:k=>{store.delete(k);}};
 const K='reserve:pane-press:chd-pane-p2';
 // a PDF on the Modules page pressed while the gate is all the side has (pdf-host.js and the client not in yet): held, not
 // followed in the side (followed there, the PDF became the side's own page, and no PDF pane came)
 const p=pane({at:'/courses/1/modules'});p.env.sessionStorage=ss;p.env.name='chd-pane-p2';p.run('pane-gate.js');
 const pdf=a('/courses/1/files/5','handout.pdf');
 assert.equal(p.fire('click',{target:pdf}).defaultPrevented,true);
 assert.deepEqual(p.env.location.replaced,[],'not followed in the side');
 assert.equal(p.env.ReservePaneGate.pressed,false);assert.equal(store.size,0);
 const bound=p.timers.filter(t=>t.ms===1500);assert.equal(bound.length,1,'held 1.5 s at most');
 // the client comes in, pdf-host.js's matchers with it: the press goes to the desk's PDF pane, as the same press a moment later
 p.env.ReservePdfHost={matchPdfClick:event=>event.composedPath()[0]===pdf&&event.button===0&&!event.defaultPrevented?{fileId:'5',name:'handout.pdf',originalURL:ORIGIN+'/courses/1/files/5'}:null};
 p.env.ReservePaneGate.verify(TOKEN);p.run('multitask-bus.js');p.run('pane-client.js');
 assert.equal(p.sent()[0].type,'chd-pane-hello');
 assert.deepEqual(plain(p.sent().filter(m=>m.type==='chd-pane-open').map(m=>m.body)),[{path:'/courses/1/files/5',what:'pdf',side:'auto',file:'5',name:'handout.pdf'}]);
 assert.equal(p.env.ReservePaneGate.take(),null,'taken once');
 bound[0].fn();assert.deepEqual(p.env.location.replaced,[],'its bound, run late, follows nothing');assert.equal(store.size,0);
 // the client in while the page still loads: the press goes once the desk has the page's hello (at DOMContentLoaded)
 const l=pane({at:'/courses/1/modules'});l.run('pane-gate.js');
 l.fire('click',{target:a('/courses/1/files/5','handout.pdf')});
 l.env.document.readyState='loading';
 l.env.ReservePdfHost={matchPdfClick:()=>({fileId:'5',name:'handout.pdf',originalURL:ORIGIN+'/courses/1/files/5'})};
 l.env.ReservePaneGate.verify(TOKEN);l.run('multitask-bus.js');l.run('pane-client.js');
 const told=()=>l.sent().map(m=>m.type).filter(t=>t==='chd-pane-hello'||t==='chd-pane-open');
 assert.deepEqual(told(),[]);
 l.env.document.readyState='interactive';l.fire('DOMContentLoaded');
 assert.deepEqual(told(),['chd-pane-hello','chd-pane-open']);assert.deepEqual(l.env.location.replaced,[]);
 // a plain file link (no PDF): the client in, the desk's welcome not yet: it waits for the welcome and goes beside
 const q=pane({at:'/courses/1/modules'});q.run('pane-gate.js');
 q.fire('click',{target:a('/courses/1/files/6','Reading notes.docx')});
 q.env.ReservePaneGate.verify(TOKEN);q.run('multitask-bus.js');q.run('pane-client.js');
 assert.equal(q.sent().some(m=>m.type==='chd-pane-open'),false,'waits for the welcome');
 q.shell('chd-shell-welcome',welcome('auto'));
 assert.deepEqual(plain(q.sent().filter(m=>m.type==='chd-pane-open').map(m=>m.body)),[{path:'/courses/1/files/6',what:'file',side:'auto',file:'6',name:'Reading notes.docx'}]);
 assert.deepEqual(q.env.location.replaced,[]);
 // a PDF's Modules item in Canvas's own form (its row marked as a file) waits too; an assignment's item is followed at once,
 // and a press that goes now is the last one: the file press waiting before it goes no more
 const r=pane({at:'/courses/1/modules'});r.run('pane-gate.js');
 const row=element('li',{className:'context_module_item attachment'}),work=element('li',{className:'context_module_item assignment'});
 assert.equal(r.fire('click',{target:a('/courses/1/modules/items/8','handout.pdf',{closest:s=>s==='.context_module_item'?row:null})}).defaultPrevented,true);
 assert.deepEqual(r.env.location.replaced,[]);
 r.fire('click',{target:a('/courses/1/modules/items/7','Essay one',{closest:s=>s==='.context_module_item'?work:null})});
 assert.deepEqual(r.env.location.replaced,[ORIGIN+'/courses/1/modules/items/7']);
 for(const t of r.timers.filter(t=>t.ms===1500))t.fn();
 assert.deepEqual(r.env.location.replaced,[ORIGIN+'/courses/1/modules/items/7']);assert.equal(r.env.ReservePaneGate.take(),null);
 // the client never in: 1.5 s on, followed in the side as any press, with the press mark
 const s=pane({at:'/courses/1/modules'});s.env.sessionStorage=ss;s.env.name='chd-pane-p2';s.run('pane-gate.js');
 s.fire('click',{target:a('/courses/1/files/5','handout.pdf')});
 assert.deepEqual(s.env.location.replaced,[]);
 const before=Date.now();for(const t of s.timers.filter(t=>t.ms===1500))t.fn();
 assert.deepEqual(s.env.location.replaced,[ORIGIN+'/courses/1/files/5']);assert.equal(s.env.ReservePaneGate.pressed,true);assert.ok(Number(store.get(K))>=before);
 // a file's preview address is a file too; its download is never the gate's (left to the browser)
 const t=pane({at:'/courses/1/modules'});t.run('pane-gate.js');
 assert.equal(t.fire('click',{target:a('/courses/1/files?preview=9','x.pdf')}).defaultPrevented,true);assert.deepEqual(t.env.location.replaced,[]);
 assert.equal(t.fire('click',{target:a('/courses/1/files/9/download','x.pdf')}).defaultPrevented,false);
});

test('stopFor stops what classify blocks, the query too: signing in or out, acting as someone else, the API, a download',()=>{
 for(const [p,q] of [['/login/canvas',''],['/logout',''],['/login/saml',''],['/api/v1/courses',''],['/courses/1/files/5/download',''],
  ['/courses/1/pages/notes','?become_user_id=3'],['/courses/1/files/5','?download_frd=1'],['/courses/1/assignments/2','?download_frd=1']]){
  assert.equal(P.stopFor(p,'',q),'odd',p+q);assert.equal(G.stopFor(p,'',q),'odd',p+q+' (the gate)');assert.equal(G.stopFor(p,'1/2',q),'odd',p+q+' (live)');
 }
 assert.equal(G.stopFor('/courses/1/pages/notes','','?module_item_id=4'),'','an ordinary query is no stop');
 assert.equal(G.stopFor('/courses/1/quizzes/2','','?x=1'),'full');
});

test('a sign-in page, the API, a download or acting as someone else is stopped where it lands, before anything of Canvas Harness goes in',()=>{
 for(const at of ['/login/canvas','/api/v1/courses','/courses/1/files/5/download','/courses/1/pages/notes?become_user_id=3','/courses/1/files/5?download_frd=1']){
  const p=pane({at});p.run('pane-gate.js');
  assert.equal(p.env.stopped,1,at);assert.equal(p.asks.length,0,at);assert.equal(p.styles.length,0,at);assert.equal(p.env.ReservePaneGate.stopped,true,at);
  // (the bus never names such a page: the desk finds it at the frame's load and shows the still with Open in tab)
  assert.equal(p.posted.length,0,at);
  assert.equal(p.fire('click',{target:element('a',{href:ORIGIN+'/courses/1/pages/two',attrs:{href:'/courses/1/pages/two'}})}).defaultPrevented,false,at+': no press handler in a stopped page');
 }
});

test('before pane-client.js is in, a press on a link that never goes in a pane is left to the browser; a refused gate takes its press handler away',async()=>{
 const p=pane();p.run('pane-gate.js');
 for(const href of ['/login/canvas','/api/v1/courses','/courses/1/files/5/download','/courses/1/pages/two?become_user_id=3','/courses/1/files/5?download_frd=1']){
  const link=element('a',{href:ORIGIN+href,attrs:{href}});
  assert.equal(p.fire('click',{target:link}).defaultPrevented,false,href);
 }
 assert.deepEqual(p.env.location.replaced,[],'the gate never sends the pane there');
 const q=pane({reply:{ok:false,why:'token'}});q.run('pane-gate.js');await tick();await tick();
 const link=element('a',{href:ORIGIN+'/courses/1/pages/two',attrs:{href:'/courses/1/pages/two'}});
 assert.equal(q.fire('click',{target:link}).defaultPrevented,false);assert.deepEqual(q.env.location.replaced,[]);
});

test('an outside tool (a course or account tool, its retrieve address) is classified and stopped as full where it lands, never loaded in place',()=>{
 for(const p of ['/courses/1/external_tools/5','/courses/1/external_tools/retrieve','/accounts/2/external_tools/7','/courses/1/External_Tools/5','/courses/1/external_tools/5/resource_selection','/external_tools/retrieve']){
  assert.equal(P.classify(p).tool,true,p);assert.equal(G.stopFor(p),'full',p);assert.equal(G.stopFor(p,'1/2'),'full',p+' (live)');
 }
 assert.equal(P.classify('/courses/1/external_tools/retrieve','?url=https%3A%2F%2Ftool.example.test%2F').tool,true);
 for(const p of ['/courses/1/pages/external_tools','/courses/1/modules','/courses/1/assignments/2','/courses/1/quizzes/4'])assert.equal(P.classify(p).tool,false,p);
 const t=pane({at:'/courses/1/external_tools/5?display=borderless'});t.run('pane-gate.js');
 assert.equal(t.env.stopped,1);assert.equal(t.asks.length,0);
 assert.deepEqual(plain(t.sent()),[{ns:'chd-mt',v:1,type:'chd-pane-full',token:TOKEN,body:{path:'/courses/1/external_tools/5?display=borderless'}}]);
 // a press in place: the desk's still, never a load in the pane
 const click=href=>({href:new URL(href,ORIGIN).href,origin:ORIGIN,from:'/courses/1/pages/a',button:0});
 for(const links of ['auto','in-place'])assert.deepEqual(C.decide(B,click('/courses/1/external_tools/5'),links,{here:'/courses/1/pages/a'}),{do:'full',path:'/courses/1/external_tools/5'},links);
});

// ---------------------------------------------------------------- pane-client.js, its pure parts
test('decide: list to item beside, in place by replace, a hand-in as a reading view, a quiz as the still, another site in a tab',()=>{
 const click=(href,from,extra={})=>({href:new URL(href,ORIGIN).href,origin:ORIGIN,from,button:0,...extra});
 assert.deepEqual(C.decide(B,click('/courses/1/pages/a','/courses/1/modules'),'auto',{here:'/courses/1/modules'}),{do:'open',path:'/courses/1/pages/a',what:'link'});
 assert.deepEqual(C.decide(B,click('/courses/1/pages/b','/courses/1/pages/a'),'auto',{here:'/courses/1/pages/a'}),{do:'replace',path:'/courses/1/pages/b'});
 // on a second Canvas Harness (Home in a pane, at "/") nothing loads by itself: each press is asked of the desk, whatever Send to side says
 const H='/?reserve=open&workspace=work';
 for(const links of ['auto','in-place']){
  assert.deepEqual(C.decide(B,click('/courses/1/modules',H),links,{here:'/'}),{do:'open',path:'/courses/1/modules',what:'link'},'a list page, '+links);
  assert.deepEqual(C.decide(B,click('/courses/1',H),links,{here:'/'}),{do:'open',path:'/courses/1',what:'link'},'a course home, '+links);
  assert.deepEqual(C.decide(B,click('/courses/1/assignments/7',H),links,{here:'/'}),{do:'open',path:'/courses/1/assignments/7',what:'assignment'},'a hand-in page, '+links);
  assert.deepEqual(C.decide(B,click('/courses/1/external_tools/5',H),links,{here:'/'}),{do:'open',path:'/courses/1/external_tools/5',what:'link'},'an outside tool, '+links);
  // (a quiz being taken is not a page a pane may load: chd-pane-open would be refused by the bus, so it is 'full' as before)
  assert.deepEqual(C.decide(B,click('/courses/1/quizzes/5/take',H),links,{here:'/'}),{do:'full',path:'/courses/1/quizzes/5/take'},'a quiz being taken, '+links);
  assert.equal(B.canvasPath('/courses/1/quizzes/5/take','https://school.instructure.com',{load:true}),null,'not loadable');
 }
 // (a Canvas page's pane keeps its own way: a list link loads in it, a quiz being taken is its still)
 assert.deepEqual(C.decide(B,click('/courses/1/assignments','/courses/1/modules'),'auto',{here:'/courses/1/modules'}),{do:'replace',path:'/courses/1/assignments'});
 assert.deepEqual(C.decide(B,click('/courses/1/quizzes/5/take','/courses/1/modules'),'auto',{here:'/courses/1/modules'}),{do:'full',path:'/courses/1/quizzes/5/take'});
 assert.deepEqual(C.decide(B,click('/courses/1/assignments/7','/courses/1/pages/a'),'auto',{here:'/courses/1/pages/a'}),{do:'handin',path:'/courses/1/assignments/7'});
 assert.deepEqual(C.decide(B,click('/courses/1/assignments/7/submissions/3','/courses/1/assignments/7'),'auto',{here:'/courses/1/assignments/7',live:'1/7'}),{do:'replace',path:'/courses/1/assignments/7/submissions/3'},'a live hand-in moves within its own assignment');
 assert.deepEqual(C.decide(B,click('/courses/1/assignments/8','/courses/1/assignments/7'),'auto',{here:'/courses/1/assignments/7',live:'1/7'}),{do:'handin',path:'/courses/1/assignments/8'});
 assert.deepEqual(C.decide(B,click('/courses/1/assignments/7/submissions/3','/courses/1/assignments/7'),'auto',{here:'/courses/1/assignments/7',live:true}),{do:'handin',path:'/courses/1/assignments/7/submissions/3'},'a bare flag names no assignment');
 assert.deepEqual(C.decide(B,click('/courses/1/assignments/7','/courses/1/pages/a'),'in-place',{here:'/courses/1/pages/a',live:'1/8'}),{do:'handin',path:'/courses/1/assignments/7'},'live on another assignment');
 // an odd same-origin address is never followed in the pane: as Canvas reads it, a still; unreadable, nothing
 for(const [href,path] of [['/courses/1/quizzes//4/take','/courses/1/quizzes/4/take'],['/courses/1/quizzes/4./take','/courses/1/quizzes/4/take'],['/courses/1/quizzes/4%2Ftake','/courses/1/quizzes/4/take'],
  ['/courses/1/assignments//8','/courses/1/assignments/8'],['/courses/1//pages/b','/courses/1/pages/b']])
  for(const links of ['auto','in-place','beside'])assert.deepEqual(C.decide(B,click(href,'/courses/1/pages/a'),links,{here:'/courses/1/pages/a',live:'1/8'}),{do:'full',path},href+' '+links);
 assert.deepEqual(C.decide(B,click('/courses/1/pages/b%ZZ','/courses/1/pages/a'),'auto'),{do:'block'});
 assert.deepEqual(C.decide(B,click('/courses/1/QUIZZES/4/TAKE','/courses/1/pages/a'),'in-place'),{do:'full',path:'/courses/1/QUIZZES/4/TAKE'});
 assert.deepEqual(C.decide(B,click('/courses/1/quizzes/4','/courses/1/pages/a'),'auto',{here:'/courses/1/pages/a'}),{do:'full',path:'/courses/1/quizzes/4'});
 assert.deepEqual(C.decide(B,click('/courses/1/quizzes/4/take','/courses/1/pages/a'),'auto',{here:'/courses/1/pages/a'}),{do:'full',path:'/courses/1/quizzes/4/take'});
 assert.deepEqual(C.decide(B,click('https://example.com/x','/courses/1/pages/a'),'auto'),{do:'tab',href:'https://example.com/x'});
 assert.deepEqual(C.decide(B,click('/courses/1/pages/b','/courses/1/pages/a',{ctrl:true}),'auto'),{do:'none'});
 assert.deepEqual(C.decide(B,click('/courses/1/pages/b','/courses/1/pages/a'),'beside'),{do:'open',path:'/courses/1/pages/b',what:'link'});
 assert.deepEqual(C.decide(B,click('/courses/1/files/9','/courses/1/pages/a'),'auto'),{do:'open',path:'/courses/1/files/9',what:'file'});
 assert.deepEqual(C.decide(B,click('/courses/1/pages/a','/courses/1/modules'),'in-place'),{do:'replace',path:'/courses/1/pages/a'});
 assert.deepEqual(C.decide(B,click('/api/v1/courses','/courses/1/pages/a'),'auto'),{do:'none'},'the API is never a pane page');
});

test('chordOf: Alt+W and Alt+Q by letter or by key place; other chords and Meta are not the desk\'s',()=>{
 const k=init=>C.chordOf({key:'',code:'',altKey:false,ctrlKey:false,metaKey:false,...init},B.DESK_KEYS);
 assert.equal(k({key:'w',code:'KeyW',altKey:true}),'w');
 assert.equal(k({key:'Q',code:'KeyQ',altKey:true}),'q');
 assert.equal(k({key:'∑',code:'KeyW',altKey:true}),'w','a layout that turns Alt+W into another letter');
 assert.equal(k({key:'w',code:'KeyW'}),'');
 assert.equal(k({key:'w',code:'KeyW',altKey:true,ctrlKey:true}),'');
 assert.equal(k({key:'w',code:'KeyW',altKey:true,metaKey:true}),'');
 assert.equal(k({key:'w',code:'KeyW',altKey:true,repeat:true}),'');
 assert.equal(k({key:'e',code:'KeyE',altKey:true}),'');
});

test('fieldOf counts text fields, text areas, editable areas and chosen files, never boxes, read-only or disabled fields',()=>{
 const input=type=>element('input',{type});
 assert.ok(C.fieldOf(element('textarea')));assert.ok(C.fieldOf(input('text')));assert.ok(C.fieldOf(input('')));assert.ok(C.fieldOf(input('file')));
 assert.equal(C.fieldOf(input('checkbox')),null);assert.equal(C.fieldOf(input('submit')),null);
 assert.equal(C.fieldOf(element('textarea',{readOnly:true})),null);assert.equal(C.fieldOf(element('input',{type:'text',disabled:true})),null);
 const root=element('div',{isContentEditable:true}),inner=element('p',{isContentEditable:true,parentElement:root});
 assert.equal(C.fieldOf(inner),root);assert.equal(C.fieldOf({nodeType:3,parentElement:inner}),root);
 assert.equal(C.valueOf(element('input',{type:'file',files:[{name:'essay.docx'}]})),'files:1:essay.docx');
 assert.equal(C.pdfPath(B,{originalURL:ORIGIN+'/courses/1/files/5?wrap=1'},ORIGIN),'/courses/1/files/5?wrap=1');
 assert.equal(C.pdfPath(B,{fileId:'5'},ORIGIN),'/files/5');
 assert.equal(C.pdfPath(B,{originalURL:'https://example.com/a.pdf'},ORIGIN),null);
 assert.equal(C.assignmentOf('/courses/1/assignments/2/submissions/3'),'1/2');assert.equal(C.assignmentOf('/courses/1/pages/a'),'');
});

// ---------------------------------------------------------------- pane-client.js in the made-up pane
function client(opts={}){
 const p=pane(opts);p.run('pane-gate.js');p.env.ReservePaneGate.verify(opts.token||TOKEN);p.run('multitask-bus.js');p.run('pane-client.js');return p;
}

test('a verified pane says hello, and nothing runs in a pane the worker did not verify',()=>{
 const p=client();
 assert.ok(p.env.ReservePaneClient);
 assert.deepEqual(plain(p.sent()[0]),{ns:'chd-mt',v:1,type:'chd-pane-hello',token:TOKEN,body:{path:'/courses/1/pages/notes',title:'Notes for unit 1',kind:'page',pane:'p2'}});
 const q=pane();q.run('pane-gate.js');q.run('multitask-bus.js');q.run('pane-client.js');
 assert.equal(q.env.ReservePaneClient,undefined);assert.equal(q.posted.length,0);
});

test('links in a pane: in place by replace, list to item beside (with the file), a hand-in shown as reading, a quiz as the still',()=>{
 const p=client({at:'/courses/1/modules'});
 // (the desk's welcome first, Send to side on for this list: links 'auto'; a press before any welcome waits, tests below)
 p.shell('chd-shell-welcome',{pane:'p2',size:'medium',width:700,height:600,focused:true,visible:true,links:'auto'});
 const a=(href,text='Item')=>element('a',{href:new URL(href,ORIGIN).href,textContent:text,attrs:{href}});
 let e=p.fire('click',{target:a('/courses/1/pages/notes-unit-1','Notes, unit 1')});
 assert.equal(e.defaultPrevented,true);
 assert.equal(p.sent().at(-1).type,'chd-pane-open');
 assert.deepEqual(plain(p.sent().at(-1).body),{path:'/courses/1/pages/notes-unit-1',what:'link',side:'auto'});
 p.fire('click',{target:a('/courses/1/files/5','handout.pdf')});
 assert.deepEqual(plain(p.sent().at(-1).body),{path:'/courses/1/files/5',what:'file',side:'auto',file:'5',name:'handout.pdf'});
 p.shell('chd-shell-settings',{links:'in-place'});
 p.fire('click',{target:a('/courses/1/pages/two')});
 assert.deepEqual(p.env.location.replaced,['/courses/1/pages/two']);
 p.fire('click',{target:a('/courses/1/assignments/3','Essay one')});
 assert.equal(p.sent().at(-1).type,'chd-pane-handin');assert.deepEqual(plain(p.sent().at(-1).body),{path:'/courses/1/assignments/3',title:'Essay one',how:'click'});
 p.fire('click',{target:a('/courses/1/quizzes/4')});
 assert.equal(p.sent().at(-1).type,'chd-pane-full');
 e=p.fire('click',{target:a('https://example.com/read')});
 assert.equal(e.defaultPrevented,true);assert.deepEqual(plain(p.env.opened.at(-1)),['https://example.com/read','_blank','noopener']);
 assert.equal(p.sent().every(m=>!m.bad),true,'every message passes the bus check');
 assert.equal(p.env.ReserveDeskRoute('/courses/1/pages/three',{from:'script'}),true);
 assert.equal(p.env.location.replaced.at(-1),'/courses/1/pages/three');
 assert.equal(p.env.ReserveDeskRoute('https://example.com/',{from:'script'}),false,'another site: the caller goes on as before');
});

test('a press before the desk\'s welcome waits for it and goes the way it says; with no welcome, in place after 1.5 s',()=>{
 const a=(href,text='Item')=>element('a',{href:new URL(href,ORIGIN).href,textContent:text,attrs:{href}});
 const welcome=links=>({pane:'p2',size:'medium',width:700,height:600,focused:true,visible:true,links});
 // a Modules item on the Modules page before the welcome: taken, nothing done yet, no side asked for
 const p=client({at:'/courses/1/modules'}),n=p.sent().length;
 assert.equal(p.fire('click',{target:a('/courses/1/modules/items/7')}).defaultPrevented,true);
 assert.equal(p.sent().length,n);assert.deepEqual(p.env.location.replaced,[]);
 // the welcome (Send to side off: in place): the press goes in place in this pane; its timer then does nothing more
 p.shell('chd-shell-welcome',welcome('in-place'));
 assert.deepEqual(p.env.location.replaced,['/courses/1/modules/items/7']);
 assert.equal(p.sent().some(m=>m.type==='chd-pane-open'),false,'no side asked for');
 for(const t of p.timers.filter(t=>t.ms===1500))t.fn();
 assert.equal(p.env.location.replaced.length,1);
 // an assignment row before a welcome with Send to side on (links auto): beside, as the same press after it
 const q=client({at:'/courses/1/modules'});
 q.fire('click',{target:a('/courses/1/assignments/3','Essay one')});
 q.shell('chd-shell-welcome',welcome('auto'));
 assert.deepEqual(plain(q.sent().at(-1)),{ns:'chd-mt',v:1,type:'chd-pane-open',token:TOKEN,body:{path:'/courses/1/assignments/3',what:'assignment',side:'auto'}});
 // no welcome at all: 1.5 s on, the press goes in place (an assignment: the desk is told it was pressed)
 const r=client({at:'/courses/1/modules'});
 r.fire('click',{target:a('/courses/1/assignments/3','Essay one')});
 assert.equal(r.sent().some(m=>m.type==='chd-pane-handin'),false);
 const late=r.timers.filter(t=>t.ms===1500);assert.equal(late.length,1);late[0].fn();
 assert.deepEqual(plain(r.sent().at(-1).body),{path:'/courses/1/assignments/3',title:'Essay one',how:'click'});
 // a second press before the welcome takes the first one's place
 const s=client({at:'/courses/1/modules'});
 s.fire('click',{target:a('/courses/1/pages/one')});s.fire('click',{target:a('/courses/1/pages/two')});
 s.shell('chd-shell-welcome',welcome('in-place'));assert.deepEqual(s.env.location.replaced,['/courses/1/pages/two']);
 // a press that goes at once after one that waits: the waiting one goes no more
 const u=client({at:'/courses/1/modules'});
 u.fire('click',{target:a('/courses/1/assignments/3','Essay one')});
 u.fire('click',{target:a('/courses/1/modules?page=2')});assert.deepEqual(u.env.location.replaced,['/courses/1/modules?page=2']);
 u.shell('chd-shell-welcome',welcome('in-place'));for(const t of u.timers.filter(t=>t.ms===1500))t.fn();
 assert.deepEqual(u.env.location.replaced,['/courses/1/modules?page=2']);assert.equal(u.sent().some(m=>m.type==='chd-pane-handin'),false);
 // what never waits: a press that goes in place either way (a page's link on a page), another site, a press with a
 // modifier, Home in a pane (it asks the desk either way)
 const g=client({at:'/courses/1/pages/one'});
 assert.equal(g.fire('click',{target:a('/courses/1/pages/two')}).defaultPrevented,true);assert.deepEqual(g.env.location.replaced,['/courses/1/pages/two']);
 const t=client({at:'/courses/1/modules'});
 t.fire('click',{target:a('https://example.com/read')});assert.deepEqual(plain(t.env.opened.at(-1)),['https://example.com/read','_blank','noopener']);
 assert.equal(t.fire('click',{target:a('/courses/1/pages/x'),ctrlKey:true}).defaultPrevented,false);
 const h=client({at:'/'});h.fire('click',{target:a('/courses/1/assignments/3')});assert.equal(h.sent().at(-1).type,'chd-pane-open');
 // a script's route before the welcome waits likewise, and counts as taken
 assert.equal(t.env.ReserveDeskRoute('/courses/1/pages/three'),true);assert.deepEqual(t.env.location.replaced,[]);
 t.shell('chd-shell-welcome',welcome('in-place'));assert.deepEqual(t.env.location.replaced,['/courses/1/pages/three']);
});

test('an odd same-origin link is never followed in the pane: the press is stopped and the desk is told to show a still',()=>{
 const p=client({at:'/courses/1/modules'});
 const a=href=>element('a',{href:new URL(href,ORIGIN).href,textContent:'Quiz 5',attrs:{href}});
 for(const links of ['auto','in-place','beside']){
  p.shell('chd-shell-settings',{links});
  for(const href of ['/courses/1/quizzes//5/take','/courses/1/quizzes/5./take','/courses/1/quizzes/5%2Ftake']){
   const e=p.fire('click',{target:a(href)});
   assert.equal(e.defaultPrevented,true,href+' '+links);
   assert.deepEqual(plain(p.sent().at(-1)),{ns:'chd-mt',v:1,type:'chd-pane-full',token:TOKEN,body:{path:'/courses/1/quizzes/5/take',title:'Quiz 5'}},href+' '+links);
  }
 }
 const n=p.posted.length,e=p.fire('click',{target:a('/courses/1/pages/x%ZZ')});
 assert.equal(e.defaultPrevented,true,'an address that cannot be read is not followed either');
 assert.equal(p.posted.length,n);assert.deepEqual(p.env.location.replaced,[]);
});

test('Canvas\'s own routing to a quiz or to another hand-in page: the client tells the desk once, as the gate does where a page lands',()=>{
 let nav=null;
 const p=pane({at:'/courses/1/pages/a',live:'1/2'});
 p.env.navigation={addEventListener:(type,fn)=>{if(type==='currententrychange')nav=fn;}};
 p.run('pane-gate.js');p.env.ReservePaneGate.verify(TOKEN);p.run('multitask-bus.js');p.run('pane-client.js');
 assert.equal(typeof nav,'function');
 p.env.location.go('/courses/1/assignments/2/submissions/9');nav();
 assert.equal(p.sent().at(-1).type,'chd-pane-nav','its own live assignment: an ordinary move');
 p.env.location.go('/courses/1/assignments/3');nav();
 assert.deepEqual(plain(p.sent().at(-1)),{ns:'chd-mt',v:1,type:'chd-pane-handin',token:TOKEN,body:{path:'/courses/1/assignments/3',title:'Notes for unit 1',how:'landed'}});
 nav();assert.equal(p.sent().filter(m=>m.type==='chd-pane-handin').length,1,'told once');
 p.env.location.go('/courses/1/quizzes//5/take');nav();
 assert.deepEqual(plain(p.sent().at(-1)),{ns:'chd-mt',v:1,type:'chd-pane-full',token:TOKEN,body:{path:'/courses/1/quizzes/5/take'}});
 p.env.location.go('/courses/1/QUIZZES/6');nav();
 assert.deepEqual(plain(p.sent().at(-1).body),{path:'/courses/1/QUIZZES/6'});
 assert.equal(p.sent().every(m=>!m.bad),true,'every message passes the bus check');
});

test('Canvas Harness Home in a pane on another of its tabs (its address replaced in place) is told once as an in-page move, by its moved() or the browser\'s event',()=>{
 let nav=null;
 const p=pane({at:'/?reserve=open'});
 p.env.navigation={addEventListener:(type,fn)=>{if(type==='currententrychange')nav=fn;}};
 p.run('pane-gate.js');p.env.ReservePaneGate.verify(TOKEN);p.run('multitask-bus.js');p.run('pane-client.js');
 assert.deepEqual(plain(p.sent()[0].body),{path:'/?reserve=open',title:'Notes for unit 1',kind:'dashboard',pane:'p2'});
 p.env.location.go('/?reserve=open&workspace=plan');p.env.ReservePaneClient.moved();
 assert.deepEqual(plain(p.sent().at(-1)),{ns:'chd-mt',v:1,type:'chd-pane-nav',token:TOKEN,body:{path:'/?reserve=open&workspace=plan',title:'Notes for unit 1',kind:'dashboard'}});
 const n=p.posted.length;nav();p.env.ReservePaneClient.moved();
 assert.equal(p.posted.length,n,'a move already told is not told again');
 p.env.location.go('/?reserve=open&workspace=grades');nav();
 assert.equal(p.sent().at(-1).body.path,'/?reserve=open&workspace=grades','the browser\'s own event tells it too');
 assert.equal(p.sent().every(m=>!m.bad),true,'every message passes the bus check');
 assert.equal(Object.isFrozen(p.env.ReservePaneClient),true);
 // a work row or a page pressed in that Home goes to the desk (chd-pane-open), which keeps it in this pane (desk-shell routeReq)
 const a=(href,text)=>element('a',{href:new URL(href,ORIGIN).href,textContent:text,attrs:{href}});
 p.fire('click',{target:a('/courses/1/assignments/3','Essay one')});
 assert.deepEqual(plain(p.sent().at(-1)),{ns:'chd-mt',v:1,type:'chd-pane-open',token:TOKEN,body:{path:'/courses/1/assignments/3',what:'assignment',side:'auto'}});
 p.fire('click',{target:a('/courses/1/pages/notes','Notes')});
 assert.deepEqual(plain(p.sent().at(-1).body),{path:'/courses/1/pages/notes',what:'link',side:'auto'});
});

test('a module item that launches an outside tool in the pane is told to the desk as a stop (its still, Open in tab); other module items say hello',()=>{
 const launch=(at,found)=>{const p=pane({at});p.env.document.querySelector=sel=>found&&/tool_content/.test(sel)?element('iframe',{id:'tool_content'}):null;
  p.run('pane-gate.js');p.env.ReservePaneGate.verify(TOKEN);p.run('multitask-bus.js');p.run('pane-client.js');return p;};
 const p=launch('/courses/1/modules/items/9',true);
 assert.deepEqual(plain(p.sent()),[{ns:'chd-mt',v:1,type:'chd-pane-full',token:TOKEN,body:{path:'/courses/1/modules/items/9'}}]);
 assert.equal(launch('/courses/1/modules/items/9',false).sent()[0].type,'chd-pane-hello','an item that launches nothing');
 assert.equal(launch('/courses/1/pages/notes',true).sent()[0].type,'chd-pane-hello','only a module item is read this way');
});

test('a PDF press goes to the desk\'s PDF pane before Canvas sees it, unless the student chose Canvas\'s viewer',()=>{
 const p=client({at:'/courses/1/modules'});
 const link=element('a',{href:ORIGIN+'/courses/1/files/5',attrs:{href:'/courses/1/files/5'}});
 p.env.ReservePdfHost={matchPdfClick:()=>({fileId:'5',name:'handout.pdf',originalURL:ORIGIN+'/courses/1/files/5'})};
 p.env.sessionStorage={getItem:()=>null};
 const e=p.fire('click',{target:link});
 assert.equal(e.defaultPrevented,true);
 assert.deepEqual(plain(p.sent().at(-1).body),{path:'/courses/1/files/5',what:'pdf',side:'auto',file:'5',name:'handout.pdf'});
 assert.equal(p.sent().filter(m=>m.type==='chd-pane-open').length,1,'once, not also as a file link');
 p.env.sessionStorage={getItem:()=>'canvas'};
 const before=p.posted.length;p.fire('click',{target:link});
 assert.equal(p.sent().slice(before).every(m=>m.body.what!=='pdf'),true);
});

test('typing that is not saved makes the pane busy; back to the first text, or handed in, it is not',()=>{
 const p=client();
 const box=element('textarea',{value:'',defaultValue:''}),form=element('form',{attrs:{method:'post'},contains:el=>el===box});
 p.fire('focusin',{target:box});
 box.value='My answer';p.fire('input',{target:box});
 const typing=()=>p.sent().filter(m=>m.type==='chd-pane-typing').map(m=>m.body.on);
 assert.deepEqual(typing(),[true]);
 assert.equal(p.env.ReservePaneClient.busy,true);
 box.value='';p.fire('input',{target:box});
 assert.deepEqual(typing(),[true,false]);
 box.value='Again';p.fire('input',{target:box});
 p.fire('submit',{target:form});
 assert.deepEqual(typing(),[true,false,true,false]);
 assert.equal(p.sent().at(-1).type,'chd-pane-submit');
 const search=element('input',{type:'search',value:'x'});p.fire('input',{target:search});
 assert.equal(p.env.ReservePaneClient.busy,false,'a search box is not work');
 const file=element('input',{type:'file',files:[{name:'essay.docx'}]});p.fire('change',{target:file});
 assert.equal(p.env.ReservePaneClient.busy,true,'a chosen file counts');
});

test('a press on a second Canvas Harness (Home in a pane) always asks the desk: a list page, a quiz, an outside tool and a hand-in page too',()=>{
 const src=fs.readFileSync(path.join(__dirname,'../extension/pane-client.js'),'utf8');
 assert.match(src,/const home=here==='\/';/);
 assert.match(src,/if\(home\)return \{do:'open',path:r\.path,what:kind==='assignment'\?'assignment':kind==='file'\?'file':'link'\};/);
 assert.match(src,/if\(path\)return \{do:'full',path\};/);
 // (the home rule stands before the quiz, tool and hand-in answers of a Canvas page's pane)
 const at=s=>src.indexOf(s);
 assert.ok(at("if(home)return {do:'open'")>0&&at("if(home)return {do:'open'")<at("if(kind==='quiz'||toolOf(r.path))return {do:'full',path:r.path};"));
});
test('the dashboard\'s own fields never make a pane busy (a second copy of the dashboard saves as it goes); a Canvas field beside them still does',()=>{
 const p=client(),busy=()=>p.env.ReservePaneClient.busy;
 const root={host:{id:'reserve-companion-host',getRootNode:()=>({})}},inner={host:{id:'',getRootNode:()=>root}};
 const task=element('input',{type:'text',value:'',defaultValue:'',getRootNode:()=>root});
 p.fire('focusin',{target:task});task.value='Read chapter 3';p.fire('input',{target:task});
 assert.equal(busy(),false,'Add a task, typed in the dashboard');
 const nested=element('textarea',{value:'x',defaultValue:'',getRootNode:()=>inner});p.fire('input',{target:nested});
 assert.equal(busy(),false,'a field in a shadow root inside the dashboard');
 assert.deepEqual(p.sent().filter(m=>m.type==='chd-pane-typing'),[]);
 const canvas=element('textarea',{value:'My answer',defaultValue:'',getRootNode:()=>({})});p.fire('input',{target:canvas});
 assert.equal(busy(),true,'a field of the Canvas page itself');
 const other=element('textarea',{value:'y',defaultValue:'',getRootNode:()=>({host:{id:'some-widget',getRootNode:()=>({})}})});p.fire('input',{target:other});
 assert.equal(busy(),true,'a field in someone else\'s shadow root');
});

test('a box ticked, a choice picked or a file chosen in a form makes the pane busy; set back as it was, it is not',()=>{
 const p=client(),busy=()=>p.env.ReservePaneClient.busy,form=element('form');
 const box=element('input',{type:'checkbox',checked:false,defaultChecked:false,form});
 box.checked=true;p.fire('change',{target:box});assert.equal(busy(),true,'a ticked box');
 box.checked=false;p.fire('change',{target:box});assert.equal(busy(),false,'untouched again');
 const a=element('input',{type:'radio',checked:true,defaultChecked:true,form}),b=element('input',{type:'radio',checked:false,defaultChecked:false,form});
 a.checked=false;b.checked=true;p.fire('change',{target:b});assert.equal(busy(),true,'another choice');
 b.checked=false;a.checked=true;p.fire('change',{target:a});assert.equal(busy(),false,'the first choice again');
 const one={selected:true,defaultSelected:true},two={selected:false,defaultSelected:false},pick=element('select',{options:[one,two],form});
 one.selected=false;two.selected=true;p.fire('change',{target:pick});assert.equal(busy(),true,'another option');
 one.selected=true;two.selected=false;p.fire('change',{target:pick});assert.equal(busy(),false);
 const filter=element('input',{type:'checkbox',checked:true,defaultChecked:false,form:null});p.fire('change',{target:filter});
 assert.equal(busy(),false,'a box in no form (a filter, a view switch) is no work');
 const file=element('input',{type:'file',files:[{name:'essay.docx'}],form});p.fire('change',{target:file});assert.equal(busy(),true,'a chosen file');
});

test('the desk\'s chords and Ctrl K go to the desk; Escape too when no dialog has it; a press focuses the pane',()=>{
 const p=client();
 const e=p.fire('keydown',{key:'w',code:'KeyW',altKey:true});
 assert.equal(e.defaultPrevented,true);
 assert.deepEqual(plain(p.sent().at(-1).body),{key:'w',ctrl:false,shift:false,alt:true,meta:false});
 p.fire('keydown',{key:'k',code:'KeyK',ctrlKey:true});
 assert.deepEqual(plain(p.sent().at(-1).body),{key:'k',ctrl:true,shift:false,alt:false,meta:false});
 const before=p.posted.length;
 p.fire('keydown',{key:'k',code:'KeyK',ctrlKey:true,target:element('textarea')});
 assert.equal(p.sent().slice(before).some(m=>m.type==='chd-pane-key'),false,'Ctrl K in a text field is the field\'s');
 p.fire('keydown',{key:'Escape',code:'Escape'});
 assert.equal(p.sent().at(-1).type,'chd-pane-key');assert.equal(p.sent().at(-1).body.key,'Escape');
 p.shell('chd-shell-welcome',{pane:'p2',size:'medium',width:700,height:600,focused:true,visible:true,links:'auto'});
 assert.equal(p.html.getAttribute('data-chd-pane-focused'),'1');
 const n=p.posted.length;p.fire('pointerdown',{});assert.equal(p.posted.length,n,'already focused: nothing to say');
 p.shell('chd-shell-state',{focused:false,visible:true});
 p.fire('pointerdown',{});assert.equal(p.sent().at(-1).type,'chd-pane-focus');
});

test('the scroll is told (at most every 250 ms, and when the page goes), and the welcome brings it back',()=>{
 const p=client();
 p.env.scrollY=1500;p.fire('scroll',{});p.fire('scroll',{});
 assert.equal(p.timers.filter(t=>t.ms===250).length,1);
 p.timers.find(t=>t.ms===250).fn();
 assert.deepEqual(plain(p.sent().at(-1).body),{x:0,y:1500});
 p.env.scrollY=1600;p.fire('pagehide',{});assert.deepEqual(plain(p.sent().at(-1).body),{x:0,y:1600});
 p.shell('chd-shell-flush',{});assert.equal(p.sent().filter(m=>m.type==='chd-pane-scroll').length,2,'nothing new to say');
 const q=client();
 q.shell('chd-shell-welcome',{pane:'p2',size:'wide',width:1200,height:800,focused:false,visible:true,links:'beside',scroll:{x:0,y:2400}});
 assert.equal(q.env.scrollY,2400);assert.equal(q.env.ReservePaneClient.links,'beside');
 q.shell('chd-shell-go',{path:'/courses/1/pages/next',replace:true});
 assert.deepEqual(q.env.location.replaced,['/courses/1/pages/next']);
});

test('typing in Canvas\'s editor frame (same origin) counts: the frame is watched once it is entered, by focus or by blur',()=>{
 for(const how of ['focusin','blur']){
  const p=client(),inner={listeners:[],defaultView:{},addEventListener(type,fn,capture){this.listeners.push({type,fn,capture});}};
  const body=element('body',{isContentEditable:true,innerHTML:'',ownerDocument:inner});inner.body=body;
  const frame=element('iframe',{contentDocument:inner});
  if(how==='focusin')p.fire('focusin',{target:frame});else{p.env.document.activeElement=frame;p.fire('blur',{});}
  assert.deepEqual(inner.listeners.map(l=>l.type).sort(),['focusin','input','keydown','pointerdown'],how);
  body.innerHTML='<p>My reply</p>';
  for(const l of inner.listeners)if(l.type==='input')l.fn({target:body,composedPath:()=>[body]});
  assert.equal(p.env.ReservePaneClient.busy,true,how);
  body.innerHTML='';for(const l of inner.listeners)if(l.type==='input')l.fn({target:body,composedPath:()=>[body]});
  assert.equal(p.env.ReservePaneClient.busy,false,how);
  p.fire('focusin',{target:frame});p.env.document.activeElement=frame;p.fire('blur',{});
  assert.equal(inner.listeners.length,4,'watched once');
 }
});

// ---------------------------------------------------------------- the pause (frames trial: a pane not in use pauses)
// a window with a clock the test moves: intervals, timeouts and animation frames (16 ms) on it
function clockWindow(){
 let now=0,next=1;const jobs=new Map();
 const add=(fn,ms,every,frame)=>{const id=next++;jobs.set(id,{fn,at:now+(frame?16:Math.max(0,ms||0)),every:every?Math.max(1,ms):0,frame});return id;};
 const win={
  setInterval:(fn,ms)=>add(fn,ms,true),clearInterval:id=>{jobs.delete(id);},
  setTimeout:(fn,ms)=>add(fn,ms,false),clearTimeout:id=>{jobs.delete(id);},
  requestAnimationFrame:fn=>add(()=>fn(now),16,false,true),cancelAnimationFrame:id=>{jobs.delete(id);},
  advance(ms){const end=now+ms;for(;;){let id=0,job=null;for(const [k,j] of jobs)if(j.at<=end&&(!job||j.at<job.at)){id=k;job=j;}if(!job)break;now=job.at;if(job.every)job.at+=job.every;else jobs.delete(id);job.fn();}now=end;}
 };
 return win;
}
test('the pause: a pane not focused skips its slow ticks (one runs when it is focused again) and slows its animation loops',()=>{
 const win=clockWindow(),P=G.pace(win);
 assert.equal(G.SLOW,5000);assert.equal(P.paused,false,'nothing is paused until the desk says');
 let watch=0,second=0,once=0;
 win.setInterval(()=>watch++,10000);win.setInterval(()=>second++,1000);win.setTimeout(()=>once++,30000);
 win.advance(20000);assert.deepEqual([watch,second],[2,20]);
 P.set(false,true);assert.equal(P.paused,true);
 win.advance(60000);assert.equal(watch,2,'the 10 s watch skips while the pane is not focused');
 assert.equal(second,80,'a 1 s tick (a running timer, screen sharing\'s look) runs as ever');
 assert.equal(once,1,'a one-off timer runs as ever');
 P.set(true,true);assert.equal(watch,3,'one skipped tick runs at once when the pane is focused again');
 win.advance(10000);assert.equal(watch,4);
 // a loop of animation frames, and a one-off two-frame wait
 let frames=0,on=true,two=0;const loop=()=>{frames++;if(on)win.requestAnimationFrame(loop);};
 win.requestAnimationFrame(loop);win.advance(1000);const fast=frames;assert.ok(fast>=55,'about 60 frames a second in use ('+fast+')');
 P.set(false,true);frames=0;win.advance(1000);assert.ok(frames<=6,'shown, not focused: about 4 frames a second ('+frames+')');
 P.set(false,false);frames=0;win.advance(3000);assert.ok(frames<=4,'not shown: about 1 a second ('+frames+')');
 win.requestAnimationFrame(()=>win.requestAnimationFrame(()=>two++));win.advance(40);assert.equal(two,1,'a two-frame wait is no loop: it is never slowed');
 P.set(true,true);frames=0;win.advance(1000);assert.ok(frames>=55,'in use again: full speed ('+frames+')');
 on=false;win.advance(100);
 // cancelling a slowed frame
 P.set(false,true);let late=0;const ids=[];const chain=n=>{ids.push(win.requestAnimationFrame(()=>{late++;if(n)chain(n-1);}));};
 win.requestAnimationFrame(()=>win.requestAnimationFrame(()=>chain(3)));win.advance(60);
 assert.ok(ids[0]>0,'the first of the chain is an ordinary frame (two before it)');
 const last=ids.at(-1);assert.ok(last<0,'the third frame in a row is a slowed one');win.cancelAnimationFrame(last);
 const before=late;win.advance(2000);assert.equal(late,before,'a cancelled slowed frame never runs');
 assert.equal(P.held,0);
});

test('the pause in a pane: the gate wraps only its own world\'s timers, from the desk\'s word, and never in a stopped page',async()=>{
 const p=pane();Object.assign(p.env,{requestAnimationFrame:()=>1,cancelAnimationFrame(){}});const own=p.env.setInterval;p.run('pane-gate.js');
 const gate=p.env.ReservePaneGate;
 assert.notEqual(p.env.setInterval,own,'this world\'s setInterval is wrapped');
 assert.equal(gate.paused,false);
 const state=p.fire('chd-pane-state',{detail:{focused:false,visible:true}});void state;
 assert.equal(gate.paused,true,'a pane the desk says is not focused is paused');
 p.fire('chd-pane-state',{detail:{focused:true,visible:true}});assert.equal(gate.paused,false);
 p.fire('chd-pane-state',{detail:{focused:true,visible:false}});assert.equal(gate.paused,true,'focused but not shown (behind Wide) is paused too');
 const q=pane({at:'/courses/1/quizzes/2/take'});const qOwn=q.env.setInterval;q.run('pane-gate.js');
 assert.equal(q.env.setInterval,qOwn,'a stopped page gets no wrapping');
 assert.match(source('pane-client.js'),/tell\('chd-pane-state',\{focused,visible\}\)/,'pane-client.js tells the window what the desk said');
});
