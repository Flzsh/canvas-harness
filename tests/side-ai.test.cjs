'use strict';
// Help (the AI features) and the hand-in celebration in a side of Split: who the worker takes for a side, which source a
// panel talks to, and what happens once a tab. The worker's own files run here against a made-up browser: a tab's own page,
// its sides by document, and what is asked of each. No AI website, no network.
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),crypto=require('node:crypto');
const EXT=path.join(__dirname,'../extension'),source=file=>fs.readFileSync(path.join(EXT,file),'utf8'),load=file=>require(path.join(EXT,file));
const Unlocked=require('./ai-unlocked.cjs'); // (AI help's add-on is in and its notice agreed to, unless a test says otherwise)
const SITE='https://school.instructure.com',ID='a'.repeat(32),PAGE='chrome-extension://'+ID+'/',PANEL=PAGE+'ai-panel.html';
const plain=value=>value===undefined?undefined:JSON.parse(JSON.stringify(value)),tick=async(n=12)=>{for(let i=0;i<n;i++)await new Promise(done=>setImmediate(done));};
const NAME_A='side-a-'+'x'.repeat(24),NAME_B='side-b-'+'y'.repeat(24);
function event(){const list=[];return {addListener:f=>list.push(f),removeListener:f=>{const i=list.indexOf(f);if(i>=0)list.splice(i,1);},emit:(...a)=>[...list].map(f=>f(...a)),get size(){return list.length;}};}
// a port as both ends see it: disconnect() from the worker's end is not told back to the worker (as in the browser)
function port(name,sender){const p={name,sender,sent:[],gone:false,onMessage:event(),onDisconnect:event(),postMessage(m){if(!p.gone)p.sent.push(plain(m));},disconnect(){p.gone=true;},leave(){p.gone=true;p.onDisconnect.emit();}};return p;}

// docs: the documents of the tabs. {doc, tab, frame, href, live, pane, verified, stopped, dead}; `known`: in the worker's list
function worker({docs=[],prefs=Unlocked.prefs(),session=new Map(),me='7',selection}={}){
 const did=[],web=[],forgot=[],timers=new Map();let timer=0;
 const frames=new Map(docs.map(d=>[d.doc,{tab:1,frame:3,href:SITE+'/',live:'',pane:'p2',verified:true,stopped:false,...d}]));
 const tabs=new Map([[1,{id:1,index:0,url:SITE+'/'}],[2,{id:2,index:1,url:SITE+'/'}]]);
 const store=new Map(Object.entries({...Unlocked.packs(),...prefs?{[Unlocked.KEY]:prefs}:{}}));
 const area=map=>({get:async keys=>{if(keys===null)return Object.fromEntries(map);return Object.fromEntries((Array.isArray(keys)?keys:[keys]).filter(k=>map.has(k)).map(k=>[k,structuredClone(map.get(k))]));},set:async o=>{for(const [k,v]of Object.entries(o))map.set(k,structuredClone(v));},remove:async keys=>{for(const k of [].concat(keys))map.delete(k);}});
 const runtime={id:ID,onConnect:event(),onMessage:event(),getURL:f=>PAGE+f,getManifest:()=>JSON.parse(source('manifest.json')),sendMessage:async m=>{did.push(['runtime',m.target]);return {ok:true,result:'PDF text'};}};
 const env={console,URL,TextEncoder,AbortController,AbortSignal,structuredClone,crypto:crypto.webcrypto,
  setTimeout:(fn,ms)=>{timers.set(++timer,{fn,ms});return timer;},clearTimeout:id=>timers.delete(id),
  fetch:async url=>{did.push(['profile',String(url)]);return {ok:true,headers:{get:()=>'application/json'},json:async()=>({id:env.me})};},me,
  CanvasHarnessWeb:{handle:async(m,s,o)=>{web.push({m:plain(m),s,o});return {status:m.action==='inject'?'sent':'answer',text:'Reply'};},forget:o=>forgot.push(o)},
  CanvasHarnessOvernight:{create:()=>({status:async()=>({enabled:true,folder:'Prep'}),visit:async(scope,o)=>{did.push(['overnight',plain(o)]);return {prepared:true};},configure:async()=>({})})},
  CanvasHarnessProviders:load('ai-providers.js'),ReservePackMedia:{ensure:async()=>{}}};
 env.chrome={runtime,permissions:{contains:async()=>true},storage:{local:area(store),session:area(session),onChanged:event()},
  tabs:{get:async id=>{if(!tabs.has(id))throw Error('No tab');return {...tabs.get(id)};},query:async()=>[...tabs.values()],create:async o=>{did.push(['open-tab',o.url]);return {id:9};},reload:async id=>{did.push(['reload-tab',id]);},update:async()=>{},sendMessage:async()=>{},onRemoved:event()},
  scripting:{executeScript:async({target,func,args,files})=>{
   const id=target.documentIds?.[0],d=id?frames.get(id):[...frames.values()].find(f=>f.tab===target.tabId&&f.frame===(target.frameIds?.[0]??0));
   if(files){did.push(['files',[...files],plain(target)]);return [{}];}
   did.push(['look',plain(target)]);if(!d||d.dead||d.tab!==target.tabId)throw Error('No such document');
   env.location={href:d.href};env.ReservePaneGate=d.gate===null?undefined:{verified:d.verified,stopped:d.stopped,live:d.live,pane:d.pane};env.ReserveFeatureLoad=d.features?Promise.resolve(d.features):undefined;
   try{const out=func(...(args||[]));return [{result:await out,documentId:d.answers||d.doc,frameId:d.frame}];}finally{delete env.location;delete env.ReservePaneGate;delete env.ReserveFeatureLoad;}},
   insertCSS:async({target,files})=>{did.push(['css',[...files],plain(target)]);}}};
 const ctx=vm.createContext(env);env.globalThis=env;
 for(const file of ['site.js','features.js','pane-path.js','pane-worker.js','background.js'])vm.runInContext(source(file),ctx,{filename:file});
 if(selection)store.set(env.ReserveFeatures.REGISTERED,selection);
 for(const d of docs)if(d.known!==false)env.ReservePaneFrames.add(d.list||d.tab||1,d.doc);
 const ask=(message,sender)=>new Promise(done=>{let open=false,said=false;const reply=v=>{said=true;done(plain(v));};for(const r of runtime.onMessage.emit(message,sender,reply))if(r===true)open=true;if(!open&&!said)done(undefined);});
 const connect=(name,sender)=>{const p=port(name,sender);runtime.onConnect.emit(p);return p;};
 return {env,did,web,forgot,frames,tabs,store,session,timers,ask,connect,runtime};
}
// the browser's sender for a side: its address can stay the frame's first one for good
const side=(doc='DOC-S',extra={})=>({id:ID,tab:{id:1},frameId:3,documentId:doc,origin:SITE,url:'about:blank',...extra}),top=(extra={})=>({id:ID,tab:{id:1},frameId:0,documentId:'DOC-T',origin:SITE,url:SITE+'/',...extra});
const panelIn=(extra={})=>({id:ID,tab:{id:1},frameId:8,documentId:'PANEL',origin:'chrome-extension://'+ID,url:PANEL,...extra});
const PLAY={target:'ch-play',op:'load'},SCOPE=SITE+'|7',PDF={type:'ch-ai-pdf',base64:'AAAA',agent:true,scopeKey:SCOPE};
const catalog=(extra='10|1',account='7')=>({kind:'catalog',data:{scopeKey:SITE+'|'+account+'|'+extra,sources:[],courses:[]}});

// ---------------------------------------------------------------- 1, 2: who is a side
const ASKS=[['play',PLAY,w=>w.did.some(c=>c[0]==='files')],['the agent',{target:'ch-agent',op:'connections',scopeKey:SCOPE},()=>false],
 ['the prep folder',{target:'ch-overnight',op:'folder',scopeKey:SCOPE},w=>w.did.some(c=>c[0]==='open-tab')],['a PDF for the agent',PDF,w=>w.did.some(c=>c[0]==='runtime')]];
for(const [name,message,acted]of ASKS){
 test(name+': a verified side is answered as the tab\'s own page is, with the browser still giving about:blank for its address',async()=>{
  const w=worker({docs:[{doc:'DOC-S'}]}),reply=await w.ask(message,side());assert.equal(reply.ok,true,reply.error);
  const own=worker(),same=await own.ask(message,top());assert.equal(same.ok,true,same.error);
 });
 test(name+': refused, and nothing done, for every frame that is not a side of this tab on a page AI and play may be on',async()=>{
  const cases=[
   ['a frame the worker never checked',[{doc:'DOC-S',known:false}],side()],
   ['a side of another tab',[{doc:'DOC-S',tab:2}],side()],
   ['a side of this tab, asked for from another',[{doc:'DOC-S'}],side('DOC-S',{tab:{id:2}})],
   ['a side whose document has been replaced',[{doc:'DOC-OLD',dead:true},{doc:'DOC-S',known:false}],side()],
   ['a replaced document that asks late',[{doc:'DOC-S',dead:true}],side()],
   ['no document id',[{doc:'DOC-S'}],side(undefined,{documentId:undefined})],
   ['another extension',[{doc:'DOC-S'}],side('DOC-S',{id:'b'.repeat(32)})],
   ['the top frame number with a frame\'s address',[{doc:'DOC-S'}],side('DOC-S',{frameId:0})],
   ['another document answered',[{doc:'DOC-S',answers:'DOC-X'}],side()],
   ['an address that cannot be read',[{doc:'DOC-S',href:undefined}],side()],
   ['still on its first blank page',[{doc:'DOC-S',href:'about:blank'}],side()],
   ['another site',[{doc:'DOC-S',href:'https://example.com/'}],side()],
   ['a gate that is not there',[{doc:'DOC-S',gate:null}],side()],
   ['a gate that never let it in',[{doc:'DOC-S',verified:false}],side()],
   ['a page the gate stopped',[{doc:'DOC-S',stopped:true}],side()],
   ['a quiz being taken',[{doc:'DOC-S',href:SITE+'/courses/5/quizzes/6/take'}],side()],
   ['a quiz being taken, with a Canvas address from the browser',[{doc:'DOC-S',href:SITE+'/courses/5/quizzes/6/take'}],side('DOC-S',{url:SITE+'/'})],
   ['a quiz\'s own page',[{doc:'DOC-S',href:SITE+'/courses/5/quizzes/6'}],side()],
   ['a New Quizzes assessment',[{doc:'DOC-S',href:SITE+'/assessment_sessions/44'}],side()],
   ['an outside tool',[{doc:'DOC-S',href:SITE+'/courses/5/external_tools/9'}],side()],
   ['a sign-in page',[{doc:'DOC-S',href:SITE+'/login/canvas'}],side()],
   ['a hand-in page the side was not opened on',[{doc:'DOC-S',href:SITE+'/courses/5/assignments/6'}],side()],
   ['a hand-in page of another assignment',[{doc:'DOC-S',href:SITE+'/courses/5/assignments/6',live:'5/7'}],side()]
  ];
  for(const [why,docs,sender]of cases){const w=worker({docs}),reply=await w.ask(message,sender);assert.equal(reply?.ok,false,why);assert.equal(acted(w),false,why+': nothing was done');assert.equal(w.did.some(c=>['files','css','open-tab','overnight','runtime'].includes(c[0])),false,why);}
  const taking=worker({docs:[{doc:'DOC-S'}]});taking.tabs.get(1).url=SITE+'/courses/5/quizzes/6/take';assert.equal((await taking.ask(message,side())).ok,false,'the tab\'s own page is taking a quiz');
 });
}
test('a side is asked about again for each request: the same document that moves on to a quiz is refused from then on',async()=>{
 const w=worker({docs:[{doc:'DOC-S'}]});assert.equal((await w.ask(PLAY,side())).ok,true);
 w.frames.get('DOC-S').href=SITE+'/courses/5/quizzes/6/take';assert.equal((await w.ask(PLAY,side())).ok,false);
 w.frames.get('DOC-S').href=SITE+'/courses/5/pages/notes';assert.equal((await w.ask(PLAY,side())).ok,true);
});
test('a worker that has just woken reads its list of sides back before it answers',async()=>{
 const session=new Map([['reserve:pane-docs',{1:['DOC-S']}]]),w=worker({docs:[{doc:'DOC-S',known:false}],session});
 assert.equal((await w.ask(PLAY,side())).ok,true);
 const none=worker({docs:[{doc:'DOC-S',known:false}],session:new Map([['reserve:pane-docs',{2:['DOC-S']}]])});assert.equal((await none.ask(PLAY,side())).ok,false);
});
test('the tab\'s own page never goes through the list of sides, and is asked nothing it was not asked before',async()=>{
 const w=worker();w.env.ReservePaneFrames=new Proxy({},{get(){throw Error('The top page must not need the list of sides');}});
 assert.equal((await w.ask(PLAY,top())).ok,true);assert.equal((await w.ask({target:'ch-agent',op:'connections',scopeKey:SCOPE},top())).ok,true);
 const s=w.connect('ch-ai-source',top()),p=w.connect('ch-ai-panel',panelIn());await tick();s.onMessage.emit(catalog());await tick();assert.equal(p.sent.at(-1).kind,'catalog');
 p.onMessage.emit({id:'send-1',action:'web',op:'inject',provider:'chatgpt',text:'Context',scopeKey:SCOPE+'|10|1'});await tick();
 assert.equal(w.web.length,1);assert.deepEqual(plain(w.web[0].s),top());
});

// ---------------------------------------------------------------- 7: play
test('play: its files go into the asking side only, and play switched off still refuses there',async()=>{
 const w=worker({docs:[{doc:'DOC-S'},{doc:'DOC-R',frame:5,pane:'p3'}]});assert.deepEqual(await w.ask(PLAY,side()),{ok:true});
 const target={tabId:1,documentIds:['DOC-S']};
 assert.deepEqual(w.did.filter(c=>c[0]==='files'||c[0]==='css'),[['files',['submit-scenes.js','play-art.js','play-space.js','play-physics.js','play-tools.js'],target],['css',['play-tools.css'],target]]);
 const live=worker({docs:[{doc:'DOC-S',href:SITE+'/courses/5/assignments/6?submitted=1',live:'5/6'}]});assert.equal((await live.ask(PLAY,side())).ok,true,'on the assignment the side was opened live on');
 const off=worker({docs:[{doc:'DOC-S'}],prefs:{preset:'custom',custom:['dashboard','desk']}}),reply=await off.ask(PLAY,side());assert.equal(reply.ok,false);assert.match(reply.error,/add-on is off/);assert.equal(off.did.some(c=>c[0]==='files'),false);
});

// ---------------------------------------------------------------- 3: a source for each side
async function three(extra={}){
 const w=worker({docs:[{doc:'DOC-S'},{doc:'DOC-R',frame:5,pane:'p3',href:SITE+'/courses/5'}],...extra});
 const T={source:w.connect('ch-ai-source',top()),panel:w.connect('ch-ai-panel',panelIn())};
 const A={source:w.connect('ch-ai-source/'+NAME_A,side()),panel:w.connect('ch-ai-panel/'+NAME_A,panelIn({frameId:9,documentId:'PANEL-A'}))};
 const B={source:w.connect('ch-ai-source/'+NAME_B,side('DOC-R',{frameId:5})),panel:w.connect('ch-ai-panel/'+NAME_B,panelIn({frameId:10,documentId:'PANEL-B'}))};
 await tick();return {w,T,A,B};
}
test('three sources of one tab stand side by side, and each panel talks to its own page\'s source',async()=>{
 const {T,A,B}=await three();for(const x of [T,A,B]){assert.equal(x.source.gone,false);assert.equal(x.panel.gone,false);}
 T.source.onMessage.emit(catalog('10|1'));A.source.onMessage.emit(catalog('20|2'));B.source.onMessage.emit(catalog('30|3'));await tick();
 for(const [x,key]of [[T,'10|1'],[A,'20|2'],[B,'30|3']])assert.deepEqual(x.panel.sent.filter(m=>m.kind==='catalog').map(m=>m.data.scopeKey),[SCOPE+'|'+key]);
 A.panel.onMessage.emit({id:'pick-a',action:'collect',ids:['assignment:20:2']});T.panel.onMessage.emit({id:'pick-t',action:'collect',ids:['assignment:10:1']});await tick();
 const a=A.source.sent.at(-1),t=T.source.sent.at(-1);assert.deepEqual([a.kind,a.ids],['source-request',['assignment:20:2']]);assert.deepEqual([t.kind,t.ids],['source-request',['assignment:10:1']]);assert.equal(B.source.sent.length,0);
 // (a source answers only what was asked of it)
 T.source.onMessage.emit({id:a.id,ok:true,result:{text:'not yours'}});assert.equal(A.panel.sent.some(m=>m.id==='pick-a'),false);
 A.source.onMessage.emit({id:a.id,ok:true,result:{text:'From side A'}});assert.equal(A.panel.sent.at(-1).result.text,'From side A');assert.equal(T.panel.sent.some(m=>m.id==='pick-a'),false);
});
test('a side that closes takes its own panel and its own requests, and leaves the others as they are',async()=>{
 const {w,T,A,B}=await three();for(const [x,k]of [[T,'10|1'],[A,'20|2'],[B,'30|3']])x.source.onMessage.emit(catalog(k));await tick();
 A.panel.onMessage.emit({id:'pick-a',action:'collect',ids:['assignment:20:2']});B.panel.onMessage.emit({id:'pick-b',action:'collect',ids:['assignment:30:3']});await tick();
 A.source.leave();assert.equal(A.panel.gone,true);assert.match(A.panel.sent.find(m=>m.id==='pick-a').error,/closed/);for(const x of [T,B]){assert.equal(x.source.gone,false);assert.equal(x.panel.gone,false);}
 B.source.onMessage.emit({id:B.source.sent.at(-1).id,ok:true,result:{text:'Still here'}});assert.equal(B.panel.sent.at(-1).result.text,'Still here');
 T.source.leave();assert.equal(T.panel.gone,true);assert.equal(B.panel.gone,false,'the tab\'s own page gone from AI leaves a side alone too');
 const again=w.connect('ch-ai-source/'+NAME_B,side('DOC-R',{frameId:5}));await tick();assert.equal(B.source.gone,true,'one document, one line a name');assert.equal(again.gone,false);
});
test('an account switch ends the conversations of the source that saw it, and of no other',async()=>{
 const {T,A,B}=await three();for(const [x,k]of [[T,'10|1'],[A,'20|2'],[B,'30|3']])x.source.onMessage.emit(catalog(k));await tick();
 A.source.onMessage.emit(catalog('20|2','8'));assert.equal(A.panel.gone,true);assert.equal(T.panel.gone,false);assert.equal(B.panel.gone,false);
 T.source.onMessage.emit(catalog('10|1','8'));assert.equal(T.panel.gone,true);assert.equal(B.panel.gone,false);
});
test('nothing is sent for a side while its account, its view or its page is not the one that was reviewed',async()=>{
 const send={id:'send-1',action:'web',op:'inject',provider:'chatgpt',text:'Context',scopeKey:SCOPE+'|20|2'};
 const ready=async()=>{const r=await three();r.A.source.onMessage.emit(catalog('20|2'));await tick();return r;},said=x=>x.panel.sent.find(m=>m.id==='send-1')?.error;
 const other=await ready();other.w.env.me='8';other.A.panel.onMessage.emit(send);await tick();assert.equal(other.w.web.length,0);assert.match(said(other.A),/account changed/);
 const view=await ready();view.A.panel.onMessage.emit({...send,scopeKey:SCOPE+'|10|1'});await tick();assert.equal(view.w.web.length,0);assert.match(said(view.A),/view changed/);
 const quiz=await ready();quiz.w.frames.get('DOC-S').href=SITE+'/courses/5/quizzes/6/take';quiz.A.panel.onMessage.emit(send);await tick();assert.equal(quiz.w.web.length,0);assert.ok(said(quiz.A));
 const good=await ready();good.A.panel.onMessage.emit(send);await tick();assert.equal(good.w.web.length,1,said(good.A));assert.ok(good.w.did.some(c=>c[0]==='profile'&&c[1]===SITE+'/api/v1/users/self/profile'));
 // (what the website code is given: the tab, a page of its own standing, and the side's own name for its chat tab)
 const s=good.w.web[0].s;assert.deepEqual([s.tab.id,s.frameId,s.url,s.side,s.slot],[1,0,SITE+'/',true,'p2']);
});
test('a panel in a side waits for its own source, and never takes the tab\'s or another tab\'s',async()=>{
 const w=worker({docs:[{doc:'DOC-S'}]}),T=w.connect('ch-ai-source',top());await tick();T.onMessage.emit(catalog());
 const p=w.connect('ch-ai-panel/'+NAME_A,panelIn({documentId:'PANEL-A'})),far=w.connect('ch-ai-panel/'+NAME_A,panelIn({tab:{id:2},documentId:'PANEL-F'}));p.onMessage.emit({id:'cat-1',action:'catalog'});await tick();
 assert.deepEqual(p.sent,[]);assert.equal(p.gone,false);assert.equal(T.sent.length,0,'the tab\'s own source was asked nothing');
 const s=w.connect('ch-ai-source/'+NAME_A,side());await tick();assert.equal(s.gone,false);s.onMessage.emit(catalog('20|2'));await tick();
 assert.ok(p.sent.some(m=>m.kind==='catalog'&&m.data.scopeKey===SCOPE+'|20|2'));assert.deepEqual(far.sent,[]);
 for(const t of [...w.timers.values()].filter(t=>t.ms===20000))t.fn();await tick();assert.equal(far.gone,true,'twenty seconds and it is let go, to ask again by itself');assert.equal(p.gone,false);
});
test('a source is taken only from a checked side, and its name from one document only',async()=>{
 for(const [why,docs,sender]of [['unchecked',[{doc:'DOC-S',known:false}],side()],['a quiz',[{doc:'DOC-S',href:SITE+'/courses/5/quizzes/6/take'}],side()],['the top page with a side\'s name',[],top()],['a panel page as a source',[{doc:'DOC-S'}],panelIn()]]){
  const w=worker({docs}),p=w.connect('ch-ai-source/'+NAME_A,sender);await tick();assert.equal(p.gone,true,why);}
 const w=worker({docs:[{doc:'DOC-S'},{doc:'DOC-R',frame:5}]}),first=w.connect('ch-ai-source/'+NAME_A,side());await tick();const second=w.connect('ch-ai-source/'+NAME_A,side('DOC-R',{frameId:5}));await tick();
 assert.equal(first.gone,false);assert.equal(second.gone,true);
 // a side that asks on the tab's own line is turned away, so it can never push the tab's own source out
 const own=w.connect('ch-ai-source',top());await tick();const plainName=w.connect('ch-ai-source',side());await tick();assert.equal(plainName.gone,true);assert.equal(own.gone,false);
 const wrongPage=w.connect('ch-ai-panel/'+NAME_A,panelIn({url:PAGE+'popup.html'}));await tick();assert.equal(wrongPage.gone,true);
});
test('while AI help is locked no source stands, the tab\'s or a side\'s, and the agent is refused in both',async()=>{
 const w=worker({docs:[{doc:'DOC-S'}],prefs:'full'}),T=w.connect('ch-ai-source',top()),s=w.connect('ch-ai-source/'+NAME_A,side());await tick();assert.equal(T.gone,true);assert.equal(s.gone,true);
 for(const from of [top(),side()]){const reply=await w.ask({target:'ch-agent',op:'connections',scopeKey:SCOPE},from);assert.equal(reply.ok,false);assert.match(reply.error,/add-on is off/);}
});
test('a side\'s PDF is read for its own open context; another side\'s or the tab\'s does not stand for it',async()=>{
 const ask={type:'ch-ai-pdf',base64:'AAAA'},w=worker({docs:[{doc:'DOC-S'},{doc:'DOC-R',frame:5}]});w.connect('ch-ai-source',top());w.connect('ch-ai-source/'+NAME_B,side('DOC-R',{frameId:5}));await tick();
 const no=await w.ask(ask,side());assert.equal(no.ok,false);assert.match(no.error,/active Canvas context/);
 w.connect('ch-ai-source/'+NAME_A,side());await tick();assert.equal((await w.ask(ask,side())).ok,true);
});

// ---------------------------------------------------------------- the agent's own runs
const KEY='reserve:v1:'+SITE+':7',agentOn={toolbox:{agent:{settings:{on:true,way:'web',provider:'chatgpt'}}}};
test('an agent run begun in a side goes on only while that side stands, and ends when it closes',async()=>{
 const w=worker({docs:[{doc:'DOC-S'},{doc:'DOC-R',frame:5}]});w.store.set(KEY,agentOn);const s=w.connect('ch-ai-source/'+NAME_A,side());await tick();
 const begin={target:'ch-agent',op:'begin',scopeKey:SCOPE,runId:'run-1'},turn={target:'ch-agent',op:'turn',scopeKey:SCOPE,runId:'run-1',turn:0,kind:'agent',text:'Question'};
 assert.deepEqual(await w.ask(begin,side()),{ok:true,result:{started:true}});assert.deepEqual(await w.ask({...begin,runId:'run-2'},top()),{ok:true,result:{skipped:'running'}},'one run an account, as ever');
 assert.equal((await w.ask(turn,side('DOC-R',{frameId:5}))).ok,false,'another side cannot speak in it');assert.equal((await w.ask(turn,top())).ok,false);
 const said=await w.ask(turn,side());assert.equal(said.ok,true,said.error);assert.deepEqual([w.web[0].s.frameId,w.web[0].s.url,w.web[0].s.slot],[0,SITE+'/','p2']);
 w.frames.get('DOC-S').href=SITE+'/courses/5/quizzes/6/take';assert.equal((await w.ask({...turn,turn:1},side())).ok,false);w.frames.get('DOC-S').href=SITE+'/';
 s.leave();assert.deepEqual(await w.ask({...begin,runId:'run-3'},top()),{ok:true,result:{started:true}},'the closed side\'s run does not hold the account');
 const other=w.connect('ch-ai-source/'+NAME_B,side('DOC-R',{frameId:5}));await tick();other.leave();assert.deepEqual(await w.ask({...begin,runId:'run-4'},top()),{ok:true,result:{skipped:'running'}},'another side closing ends nothing');
});
test('what runs by itself is refused from a side: the agent\'s own start and the look at the prep folder',async()=>{
 const w=worker({docs:[{doc:'DOC-S'}]});w.store.set(KEY,{toolbox:{agent:{settings:{on:true,way:'web',everyDay:true}}}});const begin={target:'ch-agent',op:'begin',scopeKey:SCOPE,runId:'run-1',automatic:true};
 assert.deepEqual(await w.ask(begin,side()),{ok:true,result:{skipped:'once-a-tab'}});assert.deepEqual(await w.ask(begin,top()),{ok:true,result:{started:true}});
 const visit={target:'ch-overnight',op:'visit',scopeKey:SCOPE};assert.equal((await w.ask(visit,side())).ok,false);assert.equal(w.did.some(c=>c[0]==='overnight'),false);
 assert.equal((await w.ask({...visit,force:true},side())).ok,true,'Prepare now is the student\'s own press');assert.equal((await w.ask(visit,top())).ok,true);
});

// ---------------------------------------------------------------- 4: Daily AI help, the runs and the study store (ai-prepare.js)
async function engine({runs=[],allowed=()=>true}={}){
 const did=[],onMessage=event(),started=[];const store=new Map([[KEY,{toolbox:{agent:{settings:{on:true,way:'web'}}}}]]);
 const env=vm.createContext({URL,URLSearchParams,console,structuredClone,indexedDB:{},setTimeout,clearTimeout,crypto:crypto.webcrypto});env.globalThis=env;
 env.chrome={runtime:{id:ID,onMessage,getURL:f=>PAGE+f},alarms:{onAlarm:event(),clear:async()=>{},create:async()=>{}},storage:{onChanged:event(),local:{get:async k=>Object.fromEntries([].concat(k).filter(x=>store.has(x)).map(x=>[x,structuredClone(store.get(x))])),set:async o=>{for(const [k,v]of Object.entries(o))store.set(k,v);},remove:async k=>store.delete(k)}},
  tabs:{get:async id=>({id,index:0,url:SITE+'/'}),query:async()=>[],reload:async id=>{did.push(['reload',id]);},create:async o=>{did.push(['open',o.url]);},sendMessage:async()=>{}},permissions:{contains:async o=>allowed(o)}};
 for(const file of ['site.js','study-writes.js'])vm.runInContext(source(file),env,{filename:file});
 env.CanvasHarnessAgentActions={quiz:u=>/quizzes\/\d+\/take/.test(u||'')};env.CanvasHarnessStudyUI={storageKey:s=>'reserve:study:'+s.replace('|',':')};env.CanvasHarnessProviders=load('ai-providers.js');
 env.CanvasHarnessRunStore={create:()=>({all:async()=>runs,get:async id=>runs.find(r=>r.id===id),mutate:async(id,e,fn)=>{const r=runs.find(r=>r.id===id);fn(r);return r;}}),terminal:r=>['cards-ready','cancelled','failed'].includes(r.state)};
 env.CanvasHarnessAIEngine={create:()=>({recover:async()=>{},start:async input=>{started.push(plain(input));return {id:input.id,state:'queued',turns:[]};},execute:async id=>{did.push(['go on',id]);},cancel:async id=>{did.push(['stop',id]);return {id,state:'cancelled',turns:[]};}}),settingsKey:()=>''};
 env.CanvasHarnessAICanvas={createFetch:()=>async()=>({ok:true,status:200,json:async()=>({id:'7'})})};env.ReserveAccountWrites={run:(k,fn)=>fn()};
 vm.runInContext(source('ai-prepare.js'),env,{filename:'ai-prepare.js'});
 const checked=new Set(['DOC-S']),gates=[],as=s=>checked.has(s.documentId)&&s.frameId>0?{...s,url:SITE+'/',side:true,slot:'p2'}:null;
 env.CanvasHarnessPrepare.serve({api:null,pdf:null,requireFeature:async(id,s)=>{gates.push(plain({id,doc:s.documentId,frameId:s.frameId,side:s.side}));},verifyAccount:async()=>{},canvasSender:s=>s.id===ID&&s.frameId===0&&s.url?.startsWith(SITE),sideDocument:async s=>as(s),sidePanel:async(s,name)=>name===NAME_A&&s.url===PANEL?as(side()):null});await tick();
 const ask=(m,s)=>new Promise(done=>{let open=false;for(const r of onMessage.emit({scopeKey:SCOPE,...m},s,v=>done(plain(v))))if(r===true)open=true;if(!open)done(undefined);});
 return {ask,did,started,store,gates,checked,runs};
}
const START={target:'ch-ai-engine',op:'start',requestId:'run-abc',triggerKey:'d:1',day:'2026-12-15'};
test('Daily AI help starts by itself from the tab\'s own page only; pressed in a side it starts there as it does on the tab\'s page',async()=>{
 const e=await engine();const refused=await e.ask(START,side());assert.equal(refused.ok,false);assert.match(refused.error,/own page only/);assert.deepEqual(e.started,[]);
 for(const entry of ['visit','',1]){const r=await e.ask({...START,entry},side());assert.equal(r.ok,false,String(entry));}
 assert.deepEqual(e.started,[]);
 assert.equal((await e.ask(START,top())).ok,true);assert.equal((await e.ask({...START,requestId:'run-b',entry:'manual'},side())).ok,true);
 assert.deepEqual(e.started.map(s=>[s.id,s.sourceTab]),[['run-abc',1],['run-b',1]]);
 for(const s of [side('DOC-X'),side('DOC-S',{frameId:0}),panelIn()])assert.notEqual((await e.ask({...START,requestId:'run-c',entry:'manual'},s))?.ok,true);
 assert.equal((await e.ask({target:'ch-ai-engine',op:'get',scopeKey:'https://example.com|7'},side())).ok,false,'another site\'s account');assert.equal(e.started.length,2);
});
test('Refresh Canvas pressed in a side carries the run on without reloading the tab; on the tab\'s own page it reloads as before',async()=>{
 const waiting=()=>({id:'run-a',scope:SCOPE,state:'needs-you',flow:'one-shot',sourceTab:1,createdAt:1,updatedAt:Date.now(),turns:[],lease:{epoch:1},needsYou:{action:'Refresh Canvas',canvas:true,resumeState:'gathering'}}),open={target:'ch-ai-engine',op:'open',runId:'run-a'};
 const a=await engine({runs:[waiting()]}),r=await a.ask(open,side());assert.equal(r.ok,true,r.error);assert.equal(r.result.state,'gathering');assert.deepEqual(a.did.filter(c=>c[0]==='reload'),[]);assert.ok(a.did.some(c=>c[0]==='go on'));
 const b=await engine({runs:[waiting()]});assert.equal((await b.ask(open,top())).ok,true);assert.deepEqual(b.did.filter(c=>c[0]==='reload'),[['reload',1]]);
});
test('help that waits for leave to use the AI\'s website: its button opens that AI\'s access page, and the help goes on once the leave is there',async()=>{
 const waiting=()=>({id:'run-a',scope:SCOPE,provider:'claude',state:'needs-you',flow:'one-shot',sourceTab:1,createdAt:1,updatedAt:Date.now(),turns:[],lease:{epoch:1},needsYou:{reason:'Claude is not allowed yet',action:'Allow access',resumeState:'gathering'}}),open={target:'ch-ai-engine',op:'open',runId:'run-a'};
 const a=await engine({runs:[waiting()],allowed:()=>false}),r=await a.ask(open,top());assert.equal(r.ok,true,r.error);assert.equal(r.result.state,'needs-you');
 assert.deepEqual(a.did.map(c=>c[0]),['open']);assert.match(a.did[0][1],/ai-permission\.html\?provider=claude$/);
 const b=await engine({runs:[waiting()]});assert.equal((await b.ask(open,top())).result.state,'gathering');assert.ok(b.did.some(c=>c[0]==='go on'));assert.ok(!b.did.some(c=>c[0]==='open'),'no page opens when the leave is there');
 // said by its name, whole, with that button; and the AI tool may ask for the same thing
 assert.match(source('ai-delivery-web.js'),/provider\.label\|\|'Your AI'\)\+' is not allowed yet','Allow access'/);
 assert.equal((source('background.js').match(/'study-tool','help-access'\]\.includes\(message\.action\)/g)||[]).length,2);
 assert.match(source('ai-panel.html'),/id="notice-action"[^>]*hidden>Allow access</);assert.match(source('ai-panel.js'),/click\('notice-action',\(\)=>controller\.helpAccess\(\)\)/);
});
test('a tick or an answer saved in a side, or in the panel inside it, is written once the worker knows that side',async()=>{
 const key='reserve:study:'+SITE+':7',write={target:'ch-study-write',key,before:{},value:{a:{kind:'notes'}},remove:false},e=await engine();
 const r=await e.ask(write,side());assert.equal(r.ok,true,r.error);assert.deepEqual(plain(e.store.get(key)),{a:{kind:'notes'}});assert.deepEqual(e.gates.at(-1),{id:'ai',doc:'DOC-S',frameId:3,side:true});
 const next={...write,before:{a:{kind:'notes'}},value:{a:{kind:'notes'},b:{kind:'notes'}}};assert.equal((await e.ask({...next,side:NAME_A},panelIn())).ok,true);assert.equal(e.gates.at(-1).doc,'DOC-S','the side\'s add-ons decide for its panel');
 assert.equal((await e.ask({...next,side:NAME_B},panelIn())).ok,false,'a panel of a side that is gone');assert.equal((await e.ask(next,side('DOC-X'))).ok,false,'an unchecked frame');
 e.checked.clear();assert.equal((await e.ask({...next,side:NAME_A},panelIn())).ok,false,'its side has gone on to a page without AI');
});
test('in a side a visit starts nothing by itself; the student\'s own press there does',async t=>{
 const {createStore}=load('storage.js'),Actions=load('agent-actions.js'),Client=load('agent-client.js'),saved=new Map(),store=createStore({origin:SITE,accountId:'7',adapter:{read:async k=>structuredClone(saved.get(k)),write:async(k,v)=>saved.set(k,structuredClone(v))}});await store.load();
 await store.update(d=>{const s=Actions.state(d);s.settings={...s.settings,everyDay:true};s.everyDayChosen=true;});const asked=[],before=globalThis.ReserveSite,ctx={courses:[],items:[]};
 const client=Client.create({store,user:{id:'7'},engine:true,getContext:()=>ctx,client:{},url:()=>SITE+'/',request:async m=>{asked.push(m);return {ok:true,result:{id:m.requestId,state:'queued'}};}});
 t.after(()=>{globalThis.ReserveSite=before;client.destroy();store.destroy();});globalThis.ReserveSite={...before,pane:()=>true};
 await client.visit();assert.deepEqual(asked,[]);await client.prepareNow();assert.deepEqual(asked.filter(m=>m.op==='start').map(m=>m.entry),['manual']);
 globalThis.ReserveSite={...before,pane:()=>false};await client.visit();assert.equal(asked.filter(m=>m.op==='start').length,2);assert.notEqual(asked.filter(m=>m.op==='start')[1].entry,'manual');
});

// ---------------------------------------------------------------- Canvas reads (ai-canvas-bridge.js): once, by one document
function reader({pane=false,account='7'}={}){
 const Bridge=load('ai-canvas-bridge.js'),read=[];let hear;const env={chrome:{runtime:{id:ID,onMessage:{addListener:f=>{hear=f;},removeListener(){}}}},document:{},location:{origin:SITE,href:SITE+'/'},setTimeout,clearTimeout,btoa:v=>Buffer.from(v,'latin1').toString('base64'),ReserveSite:{pane:()=>pane}};
 Bridge.serve({env,scope:SITE+'|'+account,fetchImpl:async url=>{read.push(url);return {status:200,url,type:'basic',headers:{get:()=>null},text:async()=>'{"id":"7"}'};}});
 return {read,ask:m=>new Promise((done,no)=>{const kept=hear(m,{id:ID},done);if(kept!==true)setImmediate(()=>no(Error('No answer')));})};
}
test('a Canvas read is made once: the tab\'s own page answers, its sides keep quiet, and a side reads only when that page has no reader',async()=>{
 const Bridge=load('ai-canvas-bridge.js'),own=reader(),inside=reader({pane:true}),other=reader({pane:true,account:'8'}),sent=[],before=globalThis.ReservePaneFrames;let topHere=true,list=['DOC-GONE','DOC-8','DOC-S'];
 // (a message to the tab goes to every frame in it, the first answer wins; one with a document goes to that document)
 const chrome={tabs:{query:async()=>[{id:1}],get:async id=>({id,url:SITE+'/'}),sendMessage:(id,m,...rest)=>{sent.push([m.op,...rest]);if(rest.length){const d={'DOC-S':inside,'DOC-8':other}[rest[0].documentId];return d?d.ask(m):Promise.reject(Error('No such document'));}return Promise.any([...(topHere?[own.ask(m)]:[]),inside.ask(m),other.ask(m)]);}}};
 const fetchOnce=()=>Bridge.createFetch({chrome,run:{scope:SCOPE,sourceTab:1},atob:v=>Buffer.from(v,'base64').toString('latin1')})(SITE+'/api/v1/users/self/profile').then(r=>r.json());
 try{
  globalThis.ReservePaneFrames={ready:Promise.resolve(),list:()=>list};
  assert.deepEqual(await fetchOnce(),{id:'7'});assert.equal(own.read.length,1);assert.equal(inside.read.length,0);assert.equal(sent.every(s=>s.length===1),true,'asked as it always was');
  topHere=false;sent.length=0;assert.deepEqual(await fetchOnce(),{id:'7'});assert.equal(inside.read.length,1);assert.equal(other.read.length,0);assert.deepEqual(sent.at(-1),['read',{documentId:'DOC-S'}]);
  list=[];sent.length=0;await assert.rejects(fetchOnce());assert.equal(sent.every(s=>s.length===1),true,'no side: the same messages as ever');
 }finally{globalThis.ReservePaneFrames=before;}
});

test('the worker reads the school the run names, whichever it is, and no other address',async()=>{
 const asked=[],real='https://lakeside.instructure.com',box={URL,TextEncoder,TextDecoder,AbortController,Error,Promise,setTimeout,clearTimeout,atob:v=>Buffer.from(v,'base64').toString('latin1'),
  location:{origin:'chrome-extension://'+ID},chrome:{tabs:{query:async()=>[{id:1}],get:async id=>({id,url:real+'/'}),sendMessage:async(id,m)=>{asked.push([m.op,m.url]);
   return m.op==='probe'?{ok:true,result:{origin:real,accountId:'7'}}:{ok:true,result:{status:200,url:m.url,type:'basic',headers:{},base64:Buffer.from('{"id":"7"}').toString('base64')}};}}}};
 box.globalThis=box;vm.createContext(box);for(const f of ['site.js','ai-canvas-bridge.js'])vm.runInContext(source(f),box);
 const read=origin=>box.CanvasHarnessCanvasBridge.createFetch({run:{scope:origin+'|7',sourceTab:1}});
 const r=await read(real)(real+'/api/v1/users/self/profile');assert.equal(r.status,200);assert.deepEqual(asked,[['probe',undefined],['read',real+'/api/v1/users/self/profile']]);asked.length=0;
 for(const [own,to]of [[real,'https://other.instructure.com/api/v1/courses'],['https://example.com','https://example.com/api/v1/courses'],[real,real+'/login']])await assert.rejects(read(own)(to),/Only Canvas GET reads/);
 assert.deepEqual(asked,[],'nothing is asked for a refused address');
});

// ---------------------------------------------------------------- the line of a side's panel (ai-source.js, ai-panel.js)
function sourcePage({pane}){
 const heard=event(),posts=[],ports=[],frame={style:{},handlers:new Map(),addEventListener(){},checkVisibility:()=>true,isConnected:true,remove(){},contentWindow:{postMessage:(m,to)=>posts.push([plain(m),to])}};
 const box={URL,JSON,Date,Promise,crypto:crypto.webcrypto,document:{hidden:false,createElement:()=>frame,addEventListener(){},removeEventListener(){}},location:{origin:SITE,href:SITE+'/'},ReserveSite:{pane:()=>pane},CanvasHarnessContext:load('ai-context.js'),matchMedia:()=>({matches:false}),setInterval:()=>1,clearInterval(){},
  addEventListener:(type,fn)=>{if(type==='message')heard.addListener(fn);},removeEventListener:(type,fn)=>heard.removeListener(fn),
  chrome:{runtime:{id:ID,getURL:p=>PAGE+p,connect:o=>{const p=port(o.name,{});ports.push(p);return p;}}}};
 vm.runInNewContext(source('ai-source.js'),box);const store={owner:{origin:SITE,accountId:'7'},get:()=>({toolbox:{}}),update:async()=>{}},ctx={courseId:'10',s:{},courses:[],items:[]};
 const view=box.CanvasHarnessAISource.mount({container:{append(){},isConnected:true},getContext:()=>ctx,store,user:{id:'7'},client:{profile:async()=>({id:'7'})}});return {view,heard,posts,ports,frame};
}
test('in a side the source names its line and tells only its own panel; on the tab\'s page nothing is named and nothing is listened for',()=>{
 const own=sourcePage({pane:false});assert.deepEqual(own.ports.map(p=>p.name),['ch-ai-source']);assert.equal(own.heard.size,0);own.view.destroy();
 const a=sourcePage({pane:true}),b=sourcePage({pane:true}),name=p=>/^ch-ai-source\/([A-Za-z0-9_-]{22,64})$/.exec(p.ports[0].name)?.[1];assert.ok(name(a));assert.notEqual(name(a),name(b));assert.equal(a.frame.src,PANEL,'never in the frame\'s address');
 const panelWindow=a.frame.contentWindow,origin='chrome-extension://'+ID,ask={type:'ch-ai-side-ask'};
 for(const e of [{source:{},origin,data:ask},{source:panelWindow,origin:SITE,data:ask},{source:panelWindow,origin,data:{type:'other'}},{source:panelWindow,origin}])a.heard.emit(e);assert.deepEqual(a.posts,[]);
 a.heard.emit({source:panelWindow,origin,data:ask});assert.deepEqual(a.posts,[[{type:'ch-ai-side',name:name(a)},origin]]);a.view.destroy();assert.equal(a.heard.size,0);b.view.destroy();
});
test('a panel inside a side speaks on that side\'s line only: it asks for the name, holds what it has to say, then goes',async()=>{
 const heard=event(),ports=[],asked=[],parent={postMessage:(m,to)=>asked.push([plain(m),to])};
 const make=extra=>({chrome:{runtime:{id:ID,connect:o=>{const p=port(o.name,{});ports.push(p);return p;}}},crypto:crypto.webcrypto,location:{origin:'chrome-extension://'+ID,ancestorOrigins:[SITE,SITE]},setTimeout,clearTimeout,addEventListener:(t,f)=>heard.addListener(f),removeEventListener:(t,f)=>heard.removeListener(f),...extra});
 const env=make({parent,top:{}}),t=load('ai-panel.js').createTransport(env,{});assert.deepEqual(ports,[],'no line before the name');assert.ok(asked.length);assert.ok(asked.every(a=>a[0].type==='ch-ai-side-ask'&&a[1]===SITE),'asked of the Canvas page only');
 const first=t.request('catalog');const say=(from,origin,name)=>heard.emit({source:from,origin,data:{type:'ch-ai-side',name}});
 say({},SITE,NAME_A);say(parent,'https://example.com',NAME_A);say(parent,SITE,'short');assert.deepEqual(ports,[]);
 say(parent,SITE,NAME_A);assert.deepEqual(ports.map(p=>p.name),['ch-ai-panel/'+NAME_A]);assert.deepEqual(ports[0].sent.map(m=>[m.id,m.action]),[[first.id,'catalog']]);assert.equal(env.CanvasHarnessSideName,NAME_A);
 ports[0].onMessage.emit({id:first.id,ok:true,result:'x'});assert.equal(await first,'x');say(parent,SITE,NAME_B);assert.equal(ports.length,1,'one name for good');t.dispose();
 ports.length=0;asked.length=0;const same={postMessage:parent.postMessage},flat=load('ai-panel.js').createTransport(make({parent:same,top:same}),{});assert.deepEqual(ports.map(p=>p.name),['ch-ai-panel']);assert.deepEqual(asked,[]);flat.dispose();
});
test('a panel inside a side asks the page it stands in, at any school\'s address',()=>{
 for(const [named,school] of [['https://lincoln.instructure.com','https://lincoln.instructure.com'],['https://canvas.example.edu','https://canvas.example.edu'],[undefined,'https://lincoln.instructure.com']]){
  const heard=event(),ports=[],asked=[],parent={postMessage:(m,to)=>asked.push([plain(m),to])};
  const env={chrome:{runtime:{id:ID,connect:o=>{const p=port(o.name,{});ports.push(p);return p;}}},crypto:crypto.webcrypto,location:{origin:'chrome-extension://'+ID,...(named?{ancestorOrigins:[named]}:{})},setTimeout,clearTimeout,addEventListener:(t,f)=>heard.addListener(f),removeEventListener:(t,f)=>heard.removeListener(f),parent,top:{}};
  const t=load('ai-panel.js').createTransport(env,{});assert.deepEqual(asked,[[{type:'ch-ai-side-ask'},named||'*']]);
  const say=(from,origin)=>heard.emit({source:from,origin,data:{type:'ch-ai-side',name:NAME_A}});
  say({},school);say(parent,'http://lincoln.instructure.com');if(named)say(parent,'https://example.com');assert.deepEqual(ports,[]);
  say(parent,school);assert.deepEqual(ports.map(p=>p.name),['ch-ai-panel/'+NAME_A]);t.dispose();
 }
});
test('a side keeps a chat tab of its own on the AI website',async()=>{
 const session=new Map(),box={URL,console,setTimeout,clearTimeout,CanvasHarnessProviders:load('ai-providers.js')};let id=40;
 box.chrome={runtime:{id:ID,getURL:f=>PAGE+f},permissions:{contains:async()=>true},windows:{get:async i=>({id:i,type:'normal'}),update:async()=>{}},storage:{session:{get:async k=>session.has(k)?{[k]:session.get(k)}:{},set:async o=>{for(const [k,v]of Object.entries(o))session.set(k,v);}}},tabs:{get:async i=>({id:i,windowId:1,url:'https://chatgpt.com/'}),create:async()=>({id:++id,windowId:1}),update:async i=>({id:i,windowId:1})}};
 vm.runInNewContext(source('ai-web.js'),box);const open=sender=>box.CanvasHarnessWeb.handle({type:'ch-ai-web',action:'open',provider:'chatgpt'},sender);
 for(const s of [top(),{...top(),side:true,slot:'p2'},{...top(),side:true,slot:'p3'}]){const r=await open(s);assert.equal(r.status,'opened',JSON.stringify(r));}
 assert.deepEqual([...session.keys()],['ch-ai-web:v1:1:chatgpt','ch-ai-web:v1:1/p2:chatgpt','ch-ai-web:v1:1/p3:chatgpt']);assert.equal(new Set([...session.values()].map(v=>v.tabId)).size,3);
 assert.equal((await open(side())).status,'error','a frame by itself is still refused');
});
test('only the bar at the left, the desk and the pony stay out of a side',()=>{assert.deepEqual([...load('features.js').paneOffIds()].sort(),['canvas-nav','desk','pony']);});

// ---------------------------------------------------------------- 5: what one side saves shows in the others (study-band.js)
test('in Split a card put away, a tick and a note saved in one side show in the others, and a later save writes nothing old over them; alone, the band takes over nothing',async()=>{
 const Band=load('study-band.js'),UI=load('study-ui.js'),{dom,descendants}=require('./study-fixture.cjs'),scope=SITE+'|7',key='reserve:study:'+scope.replace('|',':'),now=Date.parse('2026-10-28T16:00:00Z');
 const saved=new Map(),told=event(),card=t=>({v:1,kind:'ask',title:t,headline:t,size:'m',importance:2,points:[{text:t+' first.',src:'Canvas'}],next:'',gaps:[]}),aid=t=>({v:1,kind:'ask',title:t,itemId:'',courseId:'',savedAt:now-6e4,day:'2026-10-28',progress:{},prepare:true,data:card(t)});
 saved.set(key,{a:aid('Alpha'),b:aid('Beta')});
 // (the browser gives a saved record back with its names in order, to every page at once)
 const ordered=v=>Array.isArray(v)?v.map(ordered):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,ordered(v[k])])):v;
 const local={get:async k=>({[k]:structuredClone(saved.get(k))}),set:async o=>{for(const [k,v]of Object.entries(o)){saved.set(k,ordered(structuredClone(v)));told.emit({[k]:{newValue:structuredClone(saved.get(k))}},'local');}}};
 const page=(pane,split)=>{const d=dom(),host=new d.Element('div');Object.defineProperty(d.document.documentElement,'classList',{value:{contains:c=>split&&c==='chd-desk',toggle(){},add(){},remove(){}}});
  const env={document:d.document,chrome:{storage:{local,onChanged:{addListener:told.addListener,removeListener:told.removeListener}}},matchMedia:()=>({matches:false}),ReserveSite:{pane:()=>pane}},store=UI.createStore(env);
  const view=Band.renderBand(host,structuredClone(saved.get(key)),{env,scope,store,timeZone:'America/New_York',now:()=>now,onProgress:(k,p)=>store.progress(scope,k,p)});
  const all=c=>descendants(host).filter(n=>String(n.className||'').split(' ').includes(c)),press=(text,i=0)=>{const b=descendants(host).filter(n=>n.tagName==='BUTTON'&&String(n.textContent).trim()===text)[i];assert.ok(b,'a button '+text);b.fire('click');};
  return {view,env,store,press,done:()=>view.pages.flat().flatMap(s=>s.cards).filter(c=>c.done).map(c=>c.key).sort(),words:()=>all('ch-band-note-text').map(n=>n.textContent),remembered:()=>descendants(host).filter(n=>n.tagName==='BUTTON').map(n=>String(n.textContent)).find(t=>t.startsWith('Remembered'))};};
 const top=page(false,true),side=page(true,false),alone=page(false,false);for(const p of [top,side,alone])await p.view.loaded;
 side.press('Done');await tick(30);const first=side.done();assert.equal(first.length,1);assert.deepEqual(top.done(),first,'put away in side 1 too');assert.deepEqual(alone.done(),[],'a page without Split is as it was');
 top.press('Done');await tick(30);assert.deepEqual(side.done(),['a','b']);assert.deepEqual(top.done(),['a','b']);assert.equal(saved.get(key)[first[0]].progress.archived,true,'the first one is still put away in the store');
 await side.store.addNote(scope,{scope:'all',text:'Use shorter steps'});await tick(30);assert.equal(top.remembered(),'Remembered · 1');top.press('Remembered · 1');assert.deepEqual(top.words(),['Use shorter steps']);assert.equal(alone.remembered(),'Remembered');
 // two presses of one's own, fast: the first one's echo never takes the second back
 side.press('Done');side.press('Done');await tick(40);assert.deepEqual(side.done(),top.done());assert.deepEqual(side.done(),Object.entries(saved.get(key)).filter(([,v])=>v?.progress?.archived).map(([k])=>k).sort());
 const before=told.size;for(const p of [top,side,alone])p.view.destroy();assert.equal(told.size,before-3,'nothing is left listening');
});
test('in Split the AI and the effort chosen in one side are the ones the others show; alone, the lists are read on a press as before',()=>{
 const Band=load('study-band.js'),{dom,descendants}=require('./study-fixture.cjs');
 for(const split of [true,false]){const d=dom(),host=new d.Element('div');Object.defineProperty(d.document.documentElement,'classList',{value:{contains:c=>split&&c==='chd-desk',toggle(){},add(){},remove(){}}});let ai='chatgpt',effort='';
  const view=Band.renderBand(host,{},{env:{document:d.document,matchMedia:()=>({matches:false}),CanvasHarnessProviders:load('ai-providers.js')},scope:SITE+'|7',aiChoice:()=>ai,onAiChoice:async()=>{},effortChoice:()=>effort,onEffortChoice:async()=>{}});
  const lists=()=>descendants(host).filter(n=>n.tagName==='SELECT').map(n=>n.value);assert.deepEqual(lists(),['chatgpt','']);
  ai='claude';effort='high';view.refresh();assert.deepEqual(lists(),split?['claude','high']:['chatgpt',''],split?'in Split':'alone');view.destroy();}
});
