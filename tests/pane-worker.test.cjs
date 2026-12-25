'use strict';
// Multitask (the desk): the worker's side of the panes (pane-worker.js). The worker runs
// here with site.js and features.js as background.js imports them, against a made-up chrome: the top page's desk and the
// pane's gate answer the worker's two checks, and what it injects is recorded.
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),{createRequire}=require('node:module');
const source=file=>fs.readFileSync(path.join(__dirname,'../extension',file),'utf8');
// (school A is the tab's site; school B another Canvas school; ADDED a school site the student added, not on instructure.com)
const ORIGIN='https://school.instructure.com',OTHER='https://other.instructure.com',ADDED='https://canvas.example.edu',TOKEN='abcdefghijklmnop0123456789',KEY='reserve:pane-docs';
const manifest=JSON.parse(source('manifest.json'));
const plain=value=>JSON.parse(JSON.stringify(value));

test('the worker imports pane-worker.js, which gives ReservePaneFrames',()=>{
 assert.match(source('background.js'),/importScripts\([^)]*'pane-worker\.js'/);
 const env=vm.createContext({});vm.runInContext(source('pane-worker.js'),env);
 const P=env.ReservePaneFrames;
 for(const member of ['add','has','drop'])assert.equal(typeof P[member],'function',member);
 assert.equal(P.has({frameId:0,tab:{id:1},documentId:'a'}),false,'a top frame is never a pane');
});

// a worker life: session storage survives into the next life when it is passed on
// the desk's own frame for a token: its frame id in the tab (frameIdOf, chrome.runtime.getFrameId: Firefox has it, Chromium
// has not, so none by default), its data-chd-live (deskLive), and what the top page's desk names as that frame when the
// asking document looks (topDesk: 'own' its frame element, 'other' another element, 'none' no desk reachable)
// (sites: school sites the student added, trusted as background.js trusts them; topAt: where the tab's top page is now)
function worker({session=new Map(),registered=new Map(),tokens=[TOKEN],gate,frameDoc,deskLive='',frameIdOf=null,topDesk='own',sites=[],topAt=null,saved={}}={}){
 const calls=[],listeners=[],removed=[];
 const pane={token:TOKEN,verified:false,asked:true,stopped:false,verify(t){calls.push('verify');if(t!==this.token)return false;this.verified=true;return true;}};
 const frame={getAttribute:name=>name==='data-chd-pane'?TOKEN:null};
 const deskFrame=token=>({getAttribute:name=>name==='data-chd-pane'?token:name==='data-chd-live'?deskLive||null:null});
 const win={};win.top={};win.parent=win.top;win.frameElement=frame;
 if(topDesk!=='none')win.top.ReserveMultitaskDesk={frameFor:t=>topDesk==='own'&&tokens.includes(t)?win.frameElement:{getAttribute:()=>t}};
 const env={console,URL,TextEncoder,setTimeout,clearTimeout};
 env.chrome={
  runtime:{id:'ext',getManifest:()=>manifest,onMessage:{addListener:fn=>listeners.push(fn)},...(frameIdOf?{getFrameId:el=>{calls.push('frame-id');return frameIdOf(el);}}:{})},
  tabs:{onRemoved:{addListener:fn=>removed.push(fn)}},
  storage:{local:{get:async keys=>Object.fromEntries([].concat(keys).filter(k=>Object.hasOwn(saved,k)).map(k=>[k,structuredClone(saved[k])]))},session:{
   get:async key=>session.has(key)?{[key]:structuredClone(session.get(key))}:{},
   set:async value=>{for(const [k,v] of Object.entries(value))session.set(k,structuredClone(v));calls.push('session.set');},
   remove:async key=>{session.delete(key);calls.push('session.remove');}}},
  scripting:{
   executeScript:async({target,func,args,files,world,injectImmediately})=>{
    if(files){calls.push({inject:files,target:plain(target),world,injectImmediately});return [{result:undefined}];}
    // the worker's own function, run in the document it names
    // (the frame asked by its frame id which document it holds: frameDoc {href, documentId}, or 'throw')
    if(target.frameIds&&target.frameIds[0]!==0){calls.push('read-frame');if(frameDoc==='throw')throw Error('No frame');env.location=frameDoc?{href:frameDoc.href}:undefined;try{return [{result:func(...(args||[])),documentId:frameDoc?.documentId}];}finally{delete env.location;}}
    if(target.frameIds?.[0]===0){env.ReserveMultitaskDesk={hasToken:t=>tokens.includes(t),frameFor:t=>tokens.includes(t)?deskFrame(t):null};env.location={origin:topAt??lastTab};calls.push('check-top');}
    else{env.ReservePaneGate=gate===undefined?pane:gate;env.window=win;calls.push('check-frame');}
    try{return [{result:func(...args)}];}finally{delete env.ReserveMultitaskDesk;delete env.ReservePaneGate;delete env.window;delete env.location;}
   },
   insertCSS:async({target,files})=>{calls.push({css:files,target:plain(target)});},
   getRegisteredContentScripts:async({ids})=>{calls.push('getRegistered');return [...registered.values()].filter(s=>ids.includes(s.id)).map(plain);},
   registerContentScripts:async list=>{calls.push('register');for(const s of list){if(registered.has(s.id))throw Error('Duplicate');registered.set(s.id,plain(s));}},
   updateContentScripts:async list=>{calls.push('update');for(const s of list)registered.set(s.id,plain(s));}
  }};
 const ctx=vm.createContext(env);
 for(const file of ['site.js','features.js','pane-path.js','pane-worker.js'])vm.runInContext(source(file),ctx);
 env.ReserveSite.trustSites(sites);
 // (the top page's own origin, as its tab says, unless the test moved it)
 let lastTab=ORIGIN;
 const ask=(message,sender)=>new Promise(done=>{try{lastTab=new URL(sender?.tab?.url).origin;}catch{}let sync=true,answered=false;
  for(const fn of listeners){const r=fn(message,sender,value=>{answered=true;done(value);});if(r===true)sync=false;}
  if(sync&&!answered)done(undefined);});
 return {env,P:env.ReservePaneFrames,F:env.ReserveFeatures,calls,ask,session,registered,removed,pane,win};
}
const frameSender=(extra={})=>({id:'ext',tab:{id:7,url:ORIGIN+'/courses/1/modules'},frameId:3,documentId:'DOC-A',origin:ORIGIN,url:ORIGIN+'/courses/1/pages/notes',...extra});
const loadMessage=(extra={})=>({type:'chd-pane-load',token:TOKEN,url:ORIGIN+'/courses/1/pages/notes',...extra});

test('plan: the page-start files without the top page\'s chrome, then the pane\'s features, the bus and the client',()=>{
 const w=worker(),{F,P}=w;
 for(const selection of [F.resolve(undefined),F.resolve({preset:'full',enabled:F.catalogue.map(f=>f.id)})]){
  const {js,css}=plain(P.plan(manifest,selection,F));
  // (every page-start group of the manifest is a Canvas group: the same the worker registers on an added site)
  const statics=manifest.content_scripts.flatMap(g=>g.js||[]);
  const offFiles=F.catalogue.filter(f=>F.PANE_OFF.includes(f.id)).flatMap(f=>[...f.files.js,...f.files.css]).filter(file=>file!=='multitask-bus.js'&&file!=='pane-path.js'&&file!=='desk-art.js');
  for(const file of [...P.LEFT_OUT,...offFiles,'canvas-nav.js','course-nav-art.js','course-nav.js','first-run.js','page-switch.js'])assert.equal(js.includes(file)||css.includes(file),false,file);
  // (Help and the hand-in celebration work in a side; what they ask, the worker checks: side-ai.test.cjs)
  for(const id of ['ai','play'])for(const file of F.catalogue.find(f=>f.id===id).files.js)assert.equal(js.includes(file),selection.js.includes(file),file);
  assert.equal(js.includes('ai-prepare.js'),false,'the engine is the worker\'s alone');
  // (desk-art.js too, which draws the side's own Split button in its bar)
  assert.deepEqual(js.slice(-4),['pane-path.js','multitask-bus.js','desk-art.js','pane-client.js']);
  assert.equal(js.includes('custom-site.js'),false,'on instructure.com no added-site mark');
  assert.equal(new Set(js).size,js.length,'each file once');
  const kept=[...new Set(statics)].filter(file=>js.includes(file));
  assert.deepEqual(js.slice(0,kept.length),kept,'the static groups first, in their order');
  assert.ok(js.includes('feature-loader.js')&&js.includes('site.js')&&js.indexOf('site.js')<js.indexOf('feature-loader.js'));
  assert.equal(js.includes('desk-shell.js'),false,'the desk itself stays in the top page');
  assert.equal(css.at(-1),'pane.css');assert.ok(css.includes('startup.css'));
 }
});

test('a frame is put in only when the top page\'s desk made its token and the frame is that pane; refusals change nothing',async()=>{
 const w=worker({tokens:['another-token-0123456789']});
 const bad=[
  [loadMessage(),{...frameSender(),frameId:0}],
  [loadMessage(),{...frameSender(),id:'other'}],
  [loadMessage(),{...frameSender(),origin:'https://example.com',url:'https://example.com/'}],
  [loadMessage({token:'short'}),frameSender()],
  [{...loadMessage(),extra:1},frameSender()],
  [loadMessage({url:ORIGIN+'/courses/1/quizzes/2/take'}),frameSender()],
  [loadMessage(),frameSender({url:ORIGIN+'/courses/1/quizzes/2/take'})],
  [loadMessage({url:'https://example.com/x'}),frameSender()],
  [loadMessage(),frameSender()] // the token is not the desk's
 ];
 for(const [message,sender] of bad)assert.equal((await w.ask(message,sender)).ok,false,JSON.stringify(message)+JSON.stringify(sender));
 assert.equal(w.calls.some(c=>c.inject||c.css||c==='check-frame'),false);
 assert.equal(w.P.has(frameSender()),false);
 const v=worker({gate:{token:TOKEN,verified:false,asked:true,stopped:false,verify(){return true;}}});v.win.parent={};
 assert.deepEqual(plain(await v.ask(loadMessage(),frameSender())),{ok:false,why:'frame'},'a frame of a frame');
 assert.equal(v.calls.some(c=>c.inject),false);
});

test('the frame\'s own address decides its origin: each refusal names its own reason, and an origin Edge leaves out is no refusal',async()=>{
 const why=async sender=>plain(await worker().ask(loadMessage(),sender));
 assert.deepEqual(await why({...frameSender(),url:'https://example.com/x'}),{ok:false,why:'origin'});
 // (the frame's first document still named by the browser, its origin Canvas's: 'early', the gate asks again)
 assert.deepEqual(await why({...frameSender(),url:'about:blank'}),{ok:false,why:'early'});
 assert.deepEqual(await why({...frameSender(),url:'about:blank#x'}),{ok:false,why:'early'});
 // (the frame itself, asked by its frame id, still holds no Canvas document: 'early'; an executeScript that fails: 'early')
 for(const frameDoc of [{href:'about:blank',documentId:'DOC-0'},{href:ORIGIN+'/courses/1/pages/notes'},'throw']){
  const w=worker({frameDoc});assert.deepEqual(plain(await w.ask(loadMessage(),frameSender({url:'about:blank'}))),{ok:false,why:'early'},JSON.stringify(frameDoc));
  assert.equal(w.calls.some(c=>c.inject||c.css||c==='check-frame'),false);
 }
 assert.deepEqual(plain(await worker({frameDoc:{href:'https://example.com/x',documentId:'DOC-X'}}).ask(loadMessage(),frameSender({url:'about:blank'}))),{ok:false,why:'origin'});
 assert.deepEqual(await why({...frameSender(),url:'about:blank',origin:'https://other.invalid'}),{ok:false,why:'origin'});
 assert.deepEqual(await why({...frameSender(),url:'about:blankish'}),{ok:false,why:'origin'});
 assert.deepEqual(await why({...frameSender(),origin:'null'}),{ok:false,why:'opaque'});
 assert.deepEqual(await why({...frameSender(),url:'https://student:pw@'+ORIGIN.slice(8)+'/courses/1'}),{ok:false,why:'supported'});
 // (sender.origin missing, or not Canvas's: the address still decides, then both frame checks follow)
 const loose=worker(),{origin,...noOrigin}=frameSender();
 assert.deepEqual(plain(await loose.ask(loadMessage(),noOrigin)),{ok:true});
 assert.equal(loose.P.seen,undefined,'no address is kept for a look');
 {const w=worker();await w.ask(loadMessage(),frameSender({origin:'null'}));assert.deepEqual(Object.keys(w.P.last).sort(),['at','why'],'a refusal keeps its reason and time only');assert.equal(w.P.last.why,'opaque');}
 assert.deepEqual(plain(await worker().ask(loadMessage(),frameSender({origin:'https://other.invalid'}))),{ok:true});
});

test('an ask the browser still names as the frame\'s first document: the frame\'s own document is checked and put in',async()=>{
 const w=worker({frameDoc:{href:ORIGIN+'/courses/1/pages/notes',documentId:'DOC-REAL'}});
 assert.deepEqual(plain(await w.ask(loadMessage(),frameSender({url:'about:blank',documentId:'DOC-BLANK'}))),{ok:true});
 const order=w.calls.filter(c=>typeof c!=='string'||['read-frame','check-top','check-frame','verify'].includes(c)).map(c=>typeof c==='string'?c:c.inject?'inject':'css');
 assert.deepEqual(order,['read-frame','check-top','check-frame','verify','css','inject']);
 assert.deepEqual(w.calls.find(c=>c.inject).target,{tabId:7,documentIds:['DOC-REAL']});
 assert.equal(w.P.has(frameSender({documentId:'DOC-REAL'})),true,'the real document is the verified one');
 assert.equal(w.P.has(frameSender({documentId:'DOC-BLANK'})),false,'the first document is not');
 assert.equal(w.P.blankAsks,1);
 // a quiz being taken is refused there too, by the frame's own address
 const q=worker({frameDoc:{href:ORIGIN+'/courses/1/quizzes/2/take',documentId:'DOC-Q'}});
 assert.deepEqual(plain(await q.ask(loadMessage(),frameSender({url:'about:blank'}))),{ok:false,why:'full'});
});

test('a good pane: checked from both sides, marked verified before any file runs, then one injection by its document',async()=>{
 const w=worker();
 assert.deepEqual(plain(await w.ask(loadMessage(),frameSender())),{ok:true});
 const order=w.calls.filter(c=>typeof c!=='string'||['check-top','check-frame','verify'].includes(c)).map(c=>typeof c==='string'?c:c.inject?'inject':'css');
 assert.deepEqual(order,['check-top','check-frame','verify','css','inject']);
 const files=w.P.plan(manifest,w.F.resolve(undefined),w.F);
 const inject=w.calls.find(c=>c.inject),css=w.calls.find(c=>c.css);
 assert.deepEqual(inject.inject,files.js);assert.deepEqual(css.css,files.css);
 assert.deepEqual(inject.target,{tabId:7,documentIds:['DOC-A']});assert.equal(inject.injectImmediately,true);assert.equal(inject.world,'ISOLATED');
 assert.equal(w.calls.filter(c=>c.inject).length,1);
 assert.equal(w.P.has(frameSender()),true);
 assert.equal(w.P.has(frameSender({documentId:'DOC-B'})),false,'another document of that frame is not verified');
 assert.equal(w.P.has({...frameSender(),frameId:0}),false);
 // asked again by the same document (the gate's second ask after a lost answer): nothing is put in twice
 assert.deepEqual(plain(await w.ask(loadMessage(),frameSender())),{ok:true,again:true});
 assert.equal(w.calls.filter(c=>c.inject).length,1);
});

test('verified documents are kept in the session (a new worker life has them), at most 64 a tab, and go with their tab',async()=>{
 const w=worker();
 await w.ask(loadMessage(),frameSender());await new Promise(done=>setImmediate(done));
 assert.deepEqual(w.session.get(KEY),{7:['DOC-A']});
 const next=worker({session:w.session});
 assert.equal(next.P.has(frameSender()),false,'not before the session is read');
 await next.P.ready;assert.equal(next.P.has(frameSender()),true);
 for(let i=0;i<70;i++)next.P.add(7,'D'+i);
 await new Promise(done=>setImmediate(done));await new Promise(done=>setImmediate(done));
 assert.equal(next.session.get(KEY)[7].length,64);assert.equal(next.session.get(KEY)[7].at(-1),'D69');
 assert.equal(next.P.add(7,''),false);assert.equal(next.P.add('7','X'),false);
 for(const fn of next.removed)fn(7);
 await new Promise(done=>setImmediate(done));await new Promise(done=>setImmediate(done));
 assert.equal(next.P.has({...frameSender(),documentId:'D69'}),false);assert.equal(next.session.has(KEY),false,'nothing left: the key goes');
});

test('the pane registration: asked by a Canvas top page, made once, brought up to date, never duplicated',async()=>{
 const top={id:'ext',tab:{id:7},frameId:0,documentId:'TOP',url:ORIGIN+'/'};
 const w=worker();
 assert.equal(w.calls.includes('register'),false,'nothing at worker start');
 assert.deepEqual(plain(await w.ask({type:'chd-pane-gate'},{...top,frameId:2})),{ok:false,why:'sender'});
 assert.deepEqual(plain(await w.ask({type:'chd-pane-gate'},{...top,url:'https://example.com/'})),{ok:false,why:'sender'});
 assert.deepEqual(plain(await w.ask({type:'chd-pane-gate',x:1},top)),{ok:false,why:'sender'});
 assert.deepEqual(plain(await w.ask({type:'chd-pane-gate'},top)),{ok:true});
 assert.deepEqual(w.registered.get('ch-pane'),{id:'ch-pane',js:['pane-path.js','pane-gate.js'],allFrames:true,runAt:'document_start',persistAcrossSessions:true,matches:['https://*.instructure.com/*']});
 await w.ask({type:'chd-pane-gate'},top);
 assert.equal(w.calls.filter(c=>c==='register').length,1);assert.equal(w.calls.filter(c=>c==='getRegistered').length,1,'once a worker life');
 const same=worker({registered:w.registered});await same.ask({type:'chd-pane-gate'},top);
 assert.equal(same.calls.includes('register')||same.calls.includes('update'),false);
 w.registered.set('ch-pane',{...w.registered.get('ch-pane'),allFrames:false});
 const old=worker({registered:w.registered});await old.ask({type:'chd-pane-gate'},top);
 assert.deepEqual(old.calls.filter(c=>c==='register'||c==='update'),['update']);assert.equal(w.registered.get('ch-pane').allFrames,true);
});

// the account write server as background.js runs it (storage.js serveAccountWrites), beside this worker's verified panes
function accountServer(w){
 const local=new Map(),file=path.join(__dirname,'../extension/storage.js');
 const ctx=vm.createContext({module:{exports:{}},require:createRequire(file),URL,Intl,TextEncoder,structuredClone,ReserveSite:w.env.ReserveSite,ReservePaneFrames:w.P});
 vm.runInContext(source('storage.js'),ctx,{filename:'storage.js'});
 ctx.ReserveStorage.serveAccountWrites({runtime:w.env.chrome.runtime,local:{get:async key=>local.has(key)?{[key]:structuredClone(local.get(key))}:{},set:async value=>{for(const [k,v] of Object.entries(value))local.set(k,structuredClone(v));}}});
 return local;
}
test('account writes: a verified pane writes as its top page does; an unverified frame is refused',async()=>{
 const w=worker(),local=accountServer(w);
 await w.ask(loadMessage(),frameSender());
 const key='reserve:v1:'+ORIGIN+':42',write={target:'ch-account-write',key,value:{a:1},before:undefined};
 // (the browser names a pane's frame "about:blank" for its whole life, with its origin beside it)
 const blank=(extra={})=>frameSender({url:'about:blank',origin:ORIGIN,...extra});
 assert.deepEqual(plain(await w.ask(write,blank())),{ok:true},'a checked pane named about:blank, by its tab\'s origin');
 assert.deepEqual(local.get(key),{a:1});
 const refused=await w.ask({...write,value:{a:2},before:{a:1}},blank({documentId:'DOC-B'}));
 assert.equal(refused.ok,false);assert.match(refused.error,/Invalid account write/);
 assert.deepEqual(plain(await w.ask({...write,value:{a:3},before:{a:1}},{...frameSender(),frameId:0,documentId:'TOP',url:ORIGIN+'/'})),{ok:true},'the top page as before');
 for(const [why,bad] of [['an unchecked document',{documentId:'DOC-B'}],['another origin',{origin:'https://example.com'}],['no origin',{origin:undefined}],['an opaque origin',{origin:'null'}],
  ['a pane that names an address of another site',{url:'https://example.com/courses/1/pages/notes'}],
  ['a pane that names its address with another origin beside it',{url:ORIGIN+'/courses/1/pages/notes',origin:'https://example.com'}],
  ['a pane that names its address with a user name in it',{url:ORIGIN.replace('https://','https://student:pw@')+'/courses/1/pages/notes'}],
  ['an unchecked document that names its address',{url:ORIGIN+'/courses/1/pages/notes',documentId:'DOC-B'}]]){
  const no=await w.ask({...write,value:{a:5},before:{a:3}},blank(bad));assert.equal(no.ok,false,why);assert.match(no.error,/Invalid account write/,why);
 }
 const top=await w.ask({...write,value:{a:5},before:{a:3}},{...frameSender(),frameId:0,documentId:'TOP',url:'about:blank',origin:ORIGIN});assert.equal(top.ok,false,'a top page named about:blank is never taken by its origin');
 // (a browser that names a pane's frame by its address, Firefox: the checked pane writes by that address, on its tab's origin)
 assert.deepEqual(plain(await w.ask({...write,value:{a:4},before:{a:3}},blank({url:ORIGIN+'/courses/1/pages/notes'}))),{ok:true},'a checked pane named by its address');
 assert.deepEqual(plain(await w.ask({...write,value:{a:3},before:{a:4}},blank({url:ORIGIN+'/courses/1/pages/notes',origin:undefined}))),{ok:true},'and with no origin beside the address');
 assert.deepEqual(local.get(key),{a:3});
});

// (every side is the whole Canvas Harness. Off in a side are only what is once per tab: the Canvas menu
//  the desk puts beside the tab, the desk itself, the pet, the AI and the play tools; Tools, Make it yours, deadline
//  changes and the rest run in every side. The cascade is kept for a feature that needs one of those.)
test('in a pane, only the once-per-tab features are off, and a feature that needs one that is off is off too; the GPA calculator and screen sharing stay',()=>{
 const w=worker(),{F,P}=w;
 assert.deepEqual([...F.paneOffIds()].sort(),['canvas-nav','desk','pony']);
 for(const id of ['ai','play','tools','course-search','customization','deadline-changes','focus-room','scene-themes','quick-upload','developer'])assert.equal(F.paneOffIds().includes(id),false,id+' runs in every side');
 assert.deepEqual([...F.PANE_KEEP],['gpa','demo-mode']);
 assert.equal(F.paneOffIds().includes('gpa'),false,'gpa stays (its Home and Grades parts)');
 // made up here: features with the needs that would put them out of a side
 const added=[{id:'ai-search',name:'made up',group:'Study',files:{js:['ai-search.js'],css:[]},needs:['pony']},
  {id:'pet-tricks',name:'made up',group:'Personalize',files:{js:['pet-tricks.js'],css:[]},needs:['pony']},
  {id:'demo-mode',name:'Screen sharing',group:'Extras',files:{js:['demo-mode.js'],css:[]},needs:['pony']},
  {id:'search-helper',name:'made up',group:'Study',files:{js:['search-helper.js'],css:[]},needs:['ai-search']}];
 F.catalogue.push(...added);
 try{
  const off=F.paneOffIds();
  assert.ok(off.includes('ai-search'),'needs the pet');assert.ok(off.includes('search-helper'),'needs a feature that is off because of its own needs');
  assert.ok(off.includes('pet-tricks'));assert.equal(off.includes('demo-mode'),false,'screen sharing runs in panes');
  const selection={preset:'full',enabled:['dashboard','ai','pony','ai-search','pet-tricks','demo-mode','search-helper','gpa'],js:['dashboard.js','ai-search.js','pet-tricks.js','demo-mode.js','search-helper.js','gpa-ui.js'],css:[],startupJS:[]};
  const paned=F.paned(selection,true);
  assert.deepEqual([...paned.enabled],['dashboard','ai','demo-mode','gpa']);
  assert.deepEqual([...paned.js],['dashboard.js','demo-mode.js','gpa-ui.js']);
  const files=P.plan(manifest,selection,F);
  for(const file of ['ai-search.js','pet-tricks.js','search-helper.js'])assert.equal(files.js.includes(file),false,file);
  assert.ok(files.js.includes('demo-mode.js'),'the worker puts screen sharing into a pane');
 }finally{F.catalogue.splice(F.catalogue.length-added.length,added.length);}
 assert.equal(F.paned({enabled:['tools']},false).enabled[0],'tools','outside a pane nothing changes');
});

// ---------------------------------------------------------------- the security review
const injected=w=>w.calls.some(c=>c.inject||c.css||c==='check-frame');
test('a token copied onto a foreign frame: the desk\'s own frame for that token is another frame, so the asker is refused',async()=>{
 // Chromium (no getFrameId): the asking document checks that the desk's own frame for the token is its frame element
 const w=worker({topDesk:'other'});
 assert.deepEqual(plain(await w.ask(loadMessage(),frameSender())),{ok:false,why:'frame'});
 assert.equal(w.calls.some(c=>c.inject||c.css),false);assert.equal(w.P.has(frameSender()),false);assert.equal(w.pane.verified,false);
 const good=worker();assert.deepEqual(plain(await good.ask(loadMessage(),frameSender())),{ok:true});
 assert.deepEqual(plain(good.P.binds),{frame:0,el:1,none:0});
 // no binding at all (no getFrameId, no desk reachable from the frame): refused, nothing verified
 const none=worker({topDesk:'none'});assert.deepEqual(plain(await none.ask(loadMessage(),frameSender())),{ok:false,why:'bind'});
 assert.deepEqual(plain(none.P.binds),{frame:0,el:0,none:1});assert.equal(none.pane.verified,false);assert.equal(none.calls.some(c=>c.inject||c.css),false);
 // a browser with getFrameId (Firefox): the desk's element is named by its frame id
 const ff=worker({frameIdOf:()=>5});assert.deepEqual(plain(await ff.ask(loadMessage(),frameSender())),{ok:false,why:'frame'});
 assert.ok(ff.calls.includes('frame-id'));assert.equal(ff.calls.includes('check-frame'),false,'refused before the frame is asked');
 const ok3=worker({frameIdOf:()=>3,topDesk:'none'});assert.deepEqual(plain(await ok3.ask(loadMessage(),frameSender())),{ok:true});
 assert.deepEqual(plain(ok3.P.binds),{frame:1,el:0,none:0});
});

test('a stopped gate, or one that never asked, is not verified: the worker refuses and puts nothing in',async()=>{
 for(const gate of [{token:TOKEN,verified:false,asked:true,stopped:true,verify(){return true;}},{token:TOKEN,verified:false,asked:false,stopped:false,verify(){return true;}},
  {token:TOKEN,verified:false,verify(){return true;}}]){
  const w=worker({gate});
  assert.deepEqual(plain(await w.ask(loadMessage(),frameSender())),{ok:false,why:'frame'},JSON.stringify(gate));
  assert.equal(w.calls.some(c=>c.inject||c.css),false);assert.equal(w.P.has(frameSender()),false);
 }
});

test('a frame sent to sign-in (a /login redirect), the API or a download is refused; so is an odd or a quiz address in any spelling',async()=>{
 const why=async(url,at=url,opts={})=>plain(await worker(opts).ask(loadMessage({url:ORIGIN+url}),frameSender({url:ORIGIN+at})));
 assert.deepEqual(await why('/courses/1/pages/notes','/login/canvas'),{ok:false,why:'blocked'},'redirected to sign in');
 assert.deepEqual(await why('/login/canvas'),{ok:false,why:'blocked'});
 assert.deepEqual(await why('/api/v1/courses'),{ok:false,why:'blocked'});
 assert.deepEqual(await why('/courses/1/files/5/download'),{ok:false,why:'blocked'});
 assert.deepEqual(await why('/courses/1/pages/notes?become_user_id=2'),{ok:false,why:'blocked'});
 const w=worker({frameDoc:{href:ORIGIN+'/login/canvas',documentId:'DOC-L'}});
 assert.deepEqual(plain(await w.ask(loadMessage(),frameSender({url:'about:blank'}))),{ok:false,why:'blocked'},'the frame\'s own document after a redirect');
 for(const p of ['/courses/1/quizzes//5/take','/courses/1/QUIZZES/5/TAKE','/courses/1/quizzes/5./take','/courses/1/quizzes/5%2Ftake','/courses/1/quizzes/5.html'])
  assert.deepEqual(await why(p),{ok:false,why:'full'},p);
 for(const p of ['/courses/1//pages/notes','/courses/1/pages/notes.','/courses/1/pages%2Fnotes','/courses/1/pages/%ZZ'])assert.deepEqual(await why(p),{ok:false,why:'odd'},p);
 assert.deepEqual(await why('/courses/1/pages/notes','/courses/1//pages/notes'),{ok:false,why:'odd'},'the frame\'s own address decides too');
});

test('an outside tool (a course or account tool, its retrieve address) is refused as full, in any spelling',async()=>{
 const why=async(url,at=url)=>plain(await worker().ask(loadMessage({url:ORIGIN+url}),frameSender({url:ORIGIN+at})));
 for(const p of ['/courses/1/external_tools/5','/courses/1/external_tools/retrieve?url=x','/accounts/2/external_tools/7','/courses/1/EXTERNAL_TOOLS/5'])
  assert.deepEqual(await why(p),{ok:false,why:'full'},p);
 assert.deepEqual(await why('/courses/1/pages/notes','/courses/1/external_tools/5'),{ok:false,why:'full'},'the frame\'s own address decides too');
});

test('the live flag names one assignment: a hand-in page is put in only in the pane opened live on that assignment',async()=>{
 const ask=async(deskLive,url)=>plain(await worker({deskLive}).ask(loadMessage({url:ORIGIN+url}),frameSender({url:ORIGIN+url})));
 assert.deepEqual(await ask('1/2','/courses/1/assignments/2'),{ok:true});
 assert.deepEqual(await ask('1/2','/courses/1/assignments/2/submissions/9'),{ok:true});
 assert.deepEqual(await ask('1/3','/courses/1/assignments/2'),{ok:false,why:'handin'},'live on another assignment');
 assert.deepEqual(await ask('1','/courses/1/assignments/2'),{ok:false,why:'handin'},'a flag that is no key');
 assert.deepEqual(await ask('','/courses/1/assignments/2'),{ok:false,why:'handin'},'not live');
 assert.deepEqual(await ask('1/2','/courses/1/assignments//2'),{ok:false,why:'odd'},'an odd hand-in address is never live');
});

// ---------------------------------------------------------------- one school per tab
test('a pane on a school site the student added is put in, with that site\'s mark after site.js',async()=>{
 const at=(extra={})=>frameSender({tab:{id:7,url:ADDED+'/courses/1/modules'},origin:ADDED,url:ADDED+'/courses/1/pages/notes',...extra});
 const w=worker({sites:[ADDED]});
 assert.deepEqual(plain(await w.ask(loadMessage({url:ADDED+'/courses/1/pages/notes'}),at())),{ok:true});
 const inject=w.calls.find(c=>c.inject).inject;
 assert.equal(inject.indexOf('custom-site.js'),inject.indexOf('site.js')+1,'custom-site.js right after site.js');
 assert.equal(inject.filter(file=>file==='site.js').length,1);
 assert.equal(w.P.has(at()),true);
 // (the frame named about:blank at first: its own document is read and checked by the tab's origin)
 const blank=worker({sites:[ADDED],frameDoc:{href:ADDED+'/courses/1/pages/notes',documentId:'DOC-REAL'}});
 assert.deepEqual(plain(await blank.ask(loadMessage({url:ADDED+'/courses/1/pages/notes'}),at({url:'about:blank'}))),{ok:true});
 // not added, or the browser took its access away: not a Canvas site, so no pane there
 const gone=worker();
 assert.deepEqual(plain(await gone.ask(loadMessage({url:ADDED+'/courses/1/pages/notes'}),at())),{ok:false,why:'tab'});
 assert.equal(gone.calls.some(c=>c.inject||c.css||c==='check-top'),false);
});

test('a frame of school B inside a tab of school A is refused, though B is a Canvas site and the token is good',async()=>{
 const inA=(extra={})=>frameSender({tab:{id:7,url:ORIGIN+'/courses/1/modules'},...extra});
 const why=async(message,sender,opts={})=>{const w=worker({sites:[ADDED],...opts});const answer=plain(await w.ask(message,sender));
  assert.equal(w.calls.some(c=>c.inject||c.css||c==='check-frame'),false,'nothing checked in the frame, nothing put in');assert.equal(w.P.has(sender),false);return answer;};
 // the frame's document is school B's (another instructure.com school, or a site the student added)
 for(const B of [OTHER,ADDED]){
  assert.deepEqual(await why(loadMessage({url:B+'/courses/1/pages/notes'}),inA({origin:B,url:B+'/courses/1/pages/notes'})),{ok:false,why:'origin'},B);
  // (named about:blank with B's origin beside it)
  assert.deepEqual(await why(loadMessage(),inA({origin:B,url:'about:blank'})),{ok:false,why:'origin'},B+' blank');
  // (named about:blank with A's origin, but the document the frame holds is B's)
  assert.deepEqual(await why(loadMessage(),inA({url:'about:blank'}),{frameDoc:{href:B+'/courses/1/pages/notes',documentId:'DOC-B'}}),{ok:false,why:'origin'},B+' held');
  // a frame of A that asks for an address of B
  assert.deepEqual(await why(loadMessage({url:B+'/courses/1/pages/notes'}),inA()),{ok:false,why:'url'},B+' asked');
 }
 // the tab's top page is no longer on A (it went on to B), whatever the tab said when the frame asked
 assert.deepEqual(await why(loadMessage(),inA(),{topAt:OTHER}),{ok:false,why:'origin'},'top page moved');
 // a tab that is no Canvas site, or names a user and password
 for(const url of ['https://example.com/x','https://u:p@school.instructure.com/courses/1','about:blank',undefined])
  assert.deepEqual(await why(loadMessage(),frameSender({tab:{id:7,url}})),{ok:false,why:'tab'},String(url));
 // the same frame in a tab of its own school is put in (only the origin clause refused it above)
 const w=worker();assert.deepEqual(plain(await w.ask(loadMessage(),inA())),{ok:true});
});

test('account writes: a pane of school B in a tab of school A is refused, also for a document the worker verified',async()=>{
 const w=worker({sites:[ADDED]}),local=accountServer(w);
 await w.ask(loadMessage(),frameSender());assert.equal(w.P.has(frameSender()),true,'DOC-A is a verified pane of tab 7');
 const value={a:1};
 for(const B of [OTHER,ADDED]){
  // the verified document, named about:blank, with B's origin: neither A's key nor B's is written
  for(const key of ['reserve:v1:'+ORIGIN+':42','reserve:v1:'+B+':42']){
   const no=await w.ask({target:'ch-account-write',key,value},frameSender({url:'about:blank',origin:B}));
   assert.equal(no.ok,false,B+' '+key);assert.match(no.error,/Invalid account write/);
  }
  // A's own pane may not write B's key either
  const no=await w.ask({target:'ch-account-write',key:'reserve:v1:'+B+':42',value},frameSender({url:'about:blank',origin:ORIGIN}));assert.equal(no.ok,false,B+' key from A');
 }
 assert.equal(local.size,0);
 // a pane in a tab of an added site writes that site's key
 const v=worker({sites:[ADDED]}),saved=accountServer(v),inAdded=(extra={})=>frameSender({tab:{id:9,url:ADDED+'/courses/1'},origin:ADDED,url:ADDED+'/courses/1/pages/notes',...extra});
 assert.deepEqual(plain(await v.ask(loadMessage({url:ADDED+'/courses/1/pages/notes'}),inAdded())),{ok:true});
 assert.deepEqual(plain(await v.ask({target:'ch-account-write',key:'reserve:v1:'+ADDED+':42',value},inAdded({url:'about:blank'}))),{ok:true});
 assert.deepEqual(saved.get('reserve:v1:'+ADDED+':42'),value);
});

test('the gate registration matches instructure.com and the added sites, and follows the added sites at once',async()=>{
 const top={id:'ext',tab:{id:7,url:ORIGIN+'/'},frameId:0,documentId:'TOP',url:ORIGIN+'/'};
 const w=worker();w.env.ReserveMarketReady=async()=>[ADDED];
 assert.deepEqual(plain(await w.ask({type:'chd-pane-gate'},top)),{ok:true});
 assert.deepEqual(w.registered.get('ch-pane').matches,['https://*.instructure.com/*',ADDED+'/*']);
 // a site added (background.js registerSites calls sites() with the new list): the registration follows, not only at the next worker life
 await w.P.sites([ADDED,'https://lms.example.org']);
 assert.deepEqual(w.registered.get('ch-pane').matches,['https://*.instructure.com/*',ADDED+'/*','https://lms.example.org/*']);
 // and removed
 await w.P.sites([]);assert.deepEqual(w.registered.get('ch-pane').matches,['https://*.instructure.com/*']);
 // (an address that is no added site, an instructure.com one included, never joins: the manifest's pattern has those)
 await w.P.sites(['http://plain.example.edu','https://school.instructure.com','not a site']);assert.deepEqual(w.registered.get('ch-pane').matches,['https://*.instructure.com/*']);
 // a device that never used the desk gets no registration from a change of sites
 const none=worker();await none.P.sites([ADDED]);assert.equal(none.registered.has('ch-pane'),false);
 assert.equal(none.calls.includes('register'),false);
 // ...and the desk's first ask after it (registerSites runs first after an install or a browser start) makes it, with the sites
 none.env.ReserveMarketReady=async()=>[ADDED];
 assert.deepEqual(plain(await none.ask({type:'chd-pane-gate'},top)),{ok:true});
 assert.deepEqual(none.registered.get('ch-pane')?.matches,['https://*.instructure.com/*',ADDED+'/*']);
 // a change after it is followed, and the next ask finds it as it is
 await none.P.sites([]);assert.deepEqual(none.registered.get('ch-pane').matches,['https://*.instructure.com/*']);
 none.env.ReserveMarketReady=async()=>[];
 assert.deepEqual(plain(await none.ask({type:'chd-pane-gate'},top)),{ok:true});assert.deepEqual(none.registered.get('ch-pane').matches,['https://*.instructure.com/*']);
});

test('background.js brings the gate to the new sites after its own site registration',()=>{
 const text=source('background.js'),at=text.indexOf('async function registerSites(){'),end=text.indexOf('\n }\n',at);
 assert.ok(at>0&&end>at);assert.match(text.slice(at,end),/ReservePaneFrames\?\.sites\?\.\(sites\)/);
 assert.match(text,/importScripts\('megapack\.js','market-worker\.js','pane-path\.js','pane-worker\.js'\)/);
});

// ---------------------------------------------------------------- AI help in a pane
// AI help and every feature that needs it, and their files
function aiFiles(F){
 const locked=new Set(['ai']);for(let size=0;size!==locked.size;){size=locked.size;for(const f of F.catalogue)if(f.needs.some(id=>locked.has(id)))locked.add(f.id);}
 return {locked,files:new Set(F.catalogue.filter(f=>locked.has(f.id)).flatMap(f=>[...f.files.js,...f.files.css,...(f.files.assets||[])]))};
}
test('no AI file in a pane\'s plan while AI help is locked: the selection the plan is given has none either',async()=>{
 const w=worker(),{F,P}=w,{locked,files}=aiFiles(F);assert.ok(files.size>0,'AI help has files of its own');
 const everything=F.catalogue.map(f=>f.id);
 for(const prefs of [undefined,'full',{preset:'full'},{preset:'custom',custom:everything},{preset:'custom',custom:['ai','tools']},{preset:'custom',custom:everything,seen:everything,held:{tools:['ai']}}]){
  const selection=F.resolve(prefs),label=JSON.stringify(prefs);
  // (the selection handed to plan(): locked, it names no AI feature and lists no AI file)
  for(const id of selection.enabled)assert.equal(locked.has(id),false,label+' selects '+id);
  for(const file of [...selection.js,...selection.css,...selection.startupJS])assert.equal(files.has(file),false,label+' selects '+file);
  const plan=plain(P.plan(manifest,selection,F));
  for(const file of [...plan.js,...plan.css])assert.equal(files.has(file),false,label+' puts '+file+' in a pane');
 }
 // what the worker puts into a real pane from a saved list that names AI help without its record
 const real=worker({saved:{'reserve:features':{preset:'custom',custom:everything}}});
 assert.deepEqual(plain(await real.ask(loadMessage(),frameSender())),{ok:true});
 const inject=real.calls.find(c=>c.inject).inject,css=real.calls.find(c=>c.css).css;
 for(const file of [...inject,...css])assert.equal(files.has(file),false,'injected '+file);
 assert.ok(inject.includes('feature-loader.js'));
});

test('a side of Split has AI help when the tab has it, and not before: its add-on is in and its notice agreed to',async()=>{
 const w=worker(),{F,P}=w,{files}=aiFiles(F),open=F.unlockAI('full','2026-12-01T10:00:00.000Z'),selection=F.resolve(open);
 assert.ok(selection.enabled.includes('ai'),'unlocked, the tab has it');
 assert.equal(F.paned(F.resolve('full'),true).enabled.includes('ai'),false,'locked: in no side');
 assert.equal(F.paned(selection,true).enabled.includes('ai'),true);
 const ai=F.catalogue.find(f=>f.id==='ai').files.js,plan=plain(P.plan(manifest,selection,F));
 for(const file of ai)assert.equal(plan.js.includes(file),selection.js.includes(file),file);
 // (the engine is the worker's alone)
 assert.equal(plan.js.includes('ai-prepare.js'),false);
 const real=worker({saved:{'reserve:features':open}});
 assert.deepEqual(plain(await real.ask(loadMessage(),frameSender())),{ok:true});
});
