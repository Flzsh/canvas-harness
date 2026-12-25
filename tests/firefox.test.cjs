'use strict';
// What Firefox answers differently, in the code Chrome and Firefox share. Firefox runs a content script in a world of its own
// beside the page's: its global is not the window, the page's locks, records, bytes and errors are the page's, and its own
// addresses are moz-extension:. Each test fails on 4.2.0's code; in Chrome nothing changes (the plain cases here).
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const EXT=path.join(__dirname,'../extension'),read=name=>fs.readFileSync(path.join(EXT,name),'utf8'),tick=()=>new Promise(setImmediate);
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const DENIED=/Permission denied to access property "then"/;

// The page's Web Locks as Firefox serves them to a content script. A function of the content script's is called, but what it
// returns may not be looked at: the request fails and the lock is let go at once. A function made the page's (exportFunction)
// that returns a promise of the page's holds the lock until that promise ends.
function firefox(extra={}){
 const pageWorld=vm.createContext({}),PagePromise=vm.runInContext('Promise',pageWorld),PageError=vm.runInContext('Error',pageWorld);
 const given=new WeakSet(),held=new Map(),calls=[];
 const locks={request(name,options,fn){
  if(typeof options==='function'){fn=options;options={};}
  calls.push({name,options,given:given.has(fn)});
  return new PagePromise((resolve,reject)=>{
   const run=lock=>{
    let answer;try{answer=fn(lock);}catch(error){reject(error);return Promise.resolve();}
    if(!given.has(fn)||answer!==undefined&&!(answer instanceof PagePromise)){reject(new PageError('Permission denied to access property "then"'));return Promise.resolve();}
    return Promise.resolve(answer).then(resolve,reject);
   };
   if(options.ifAvailable&&held.get(name)){run(null);return;}
   const last=(held.get(name)||Promise.resolve()),mine=last.then(()=>run({name})).then(()=>{if(held.get(name)===mine)held.delete(name);});
   held.set(name,mine);
  });
 }};
 const window={Promise:PagePromise};window.window=window.top=window.parent=window.self=window;
 const C=vm.createContext({console,URL,URLSearchParams,TextEncoder,TextDecoder,Blob,Uint8Array,ArrayBuffer,structuredClone,crypto:require('node:crypto').webcrypto,atob,btoa,setTimeout,clearTimeout,setImmediate,queueMicrotask,
  window,top:window,parent:window,self:window,navigator:{locks},exportFunction(fn,target){assert.equal(target,window,'a function is given to the page itself');const made=function(...args){return fn(...args);};given.add(made);return made;},...extra});
 C.load=(...names)=>{for(const name of names)vm.runInContext(`(function(require,module){${read(name)}\n})`,C,{filename:name})(id=>require(path.join(EXT,id)),{exports:{}});return C;};
 return {C,window,locks,calls,PagePromise};
}

test('a lock asked for from a Firefox content script is held while the work runs, and its answer and its error come back',async()=>{
 const {C,locks,calls}=firefox();C.load('site.js');
 const order=[],L=C.ReserveSite.locks(C.navigator);assert.notEqual(L,locks);
 const one=L.request('a',async()=>{order.push('in 1');await wait(30);order.push('out 1');return {n:1};}),two=L.request('a',async()=>{order.push('in 2');return {n:2};});
 assert.deepEqual([(await one).n,(await two).n],[1,2]);assert.deepEqual(order,['in 1','out 1','in 2']);
 await assert.rejects(L.request('a',async()=>{throw Error('mine');}),/^Error: mine$/);
 assert.equal(await L.request('a',()=>7),7,'the lock is free again after an error, and work need not be async');
 let over;const holding=L.request('b',()=>new Promise(resolve=>{over=resolve;}));await tick();
 assert.equal(await L.request('b',{ifAvailable:true},async lock=>lock===null),true,'not available: told so');
 over('done');assert.equal(await holding,'done');await tick();
 assert.equal(await L.request('b',{ifAvailable:true},async lock=>lock?.name),'b');
 assert.ok(calls.every(call=>call.given),'the page only ever gets functions of its own');
 // the plain way fails there, which is why
 await assert.rejects(locks.request('c',async()=>1),DENIED);
});

test('in Chrome, and on this extension’s own pages, the locks are the page’s own and a record is itself',()=>{
 const C=vm.createContext({console,URL,structuredClone,navigator:{locks:{request(){}}}});vm.runInContext(read('site.js'),C);
 assert.equal(C.ReserveSite.locks(C.navigator),C.navigator.locks);assert.equal(C.ReserveSite.locks({}),undefined);assert.equal(C.ReserveSite.locks(undefined),C.navigator.locks);
 const row={a:1};assert.equal(C.ReserveSite.ours(row),row);assert.equal(C.ReserveSite.ours(undefined),undefined);
});

test('a page object read in Firefox is copied before it is kept or changed',()=>{
 const {C}=firefox();C.load('site.js');
 const row=Object.freeze({id:1,holds:Object.freeze(['x'])}),copy=C.ReserveSite.ours(row);
 assert.notEqual(copy,row);assert.deepEqual(JSON.parse(JSON.stringify(copy)),{id:1,holds:['x']});copy.mine={};assert.equal(Object.isFrozen(copy.holds),false);
 const blob=new Blob(['x']),rows=C.ReserveSite.ours(Object.freeze([Object.freeze({key:'a',blob,asset:Object.freeze({name:'n'})})]));
 assert.equal(rows[0].blob,blob,'a file is never cloned there');rows.push({});rows[0].holds=[];rows[0].asset.mine=1;
 const bytes=new Uint8Array([1,2]).buffer,own=C.ReserveSite.ours(bytes);assert.notEqual(own,bytes);assert.deepEqual([...new Uint8Array(own)],[1,2]);
 for(const value of [undefined,null,5,'text',false])assert.equal(C.ReserveSite.ours(value),value);
});

test('the pieces of a download are ours before their checksum reads them byte by byte',()=>{
 const {C}=firefox();C.load('site.js');
 const piece=new Uint8Array([80,75,3,4]),own=C.ReserveSite.ours(piece);
 assert.notEqual(own,piece);assert.equal(ArrayBuffer.isView(own),true);assert.deepEqual([...own],[80,75,3,4]);
 own[0]=0;assert.equal(piece[0],80,'a copy, not the page’s own');
 assert.match(read('course-zip.js'),/const bytes=own\(value\);[^\n]*\n\s*crc=Z\(\)\.crc32\(bytes,crc\)/,'Save files takes each piece over first');
 // in Chrome the piece is the script's own already
 const D=vm.createContext({console,URL,structuredClone});vm.runInContext(read('site.js'),D);assert.equal(D.ReserveSite.ours(piece),piece);
});

const owner={accountId:'7',origin:'https://school.instructure.com'};
function memory(){const values=new Map();return {values,read:async key=>structuredClone(values.get(key)),write:async(key,value)=>{await wait(5);values.set(key,structuredClone(value));}};}
test('the saved data is written in Firefox, one change at a time',async()=>{
 const {C}=firefox();C.load('site.js','storage.js');
 const adapter=memory(),store=C.ReserveStorage.createStore({...owner,adapter});await store.load();
 await Promise.all([store.update(d=>{d.tasks['1']={notes:'one'};}),store.update(d=>{d.tasks['2']={notes:'two'};})]);
 assert.equal(store.get().tasks['1'].notes,'one');assert.equal(store.get().tasks['2'].notes,'two');
 await assert.rejects(store.update(()=>{throw Error('no');}),/no/);await store.sync();
});

test('course links and files, study aids, the prep folder and the pictures each ask for their lock that way',async()=>{
 const {C,calls}=firefox();C.load('site.js','storage.js','course-files.js');
 const store=C.ReserveStorage.createStore({...owner,adapter:memory()});await store.load();
 const files=C.ReserveCourseFiles.create({store,indexedDB:require('./fake-indexeddb.cjs').fakeIndexedDB()});
 const row=await files.addLink('101','https://example.org/notes','Notes');assert.equal(row.title,'Notes');assert.equal(files.list('101').length,1);
 assert.ok(calls.some(call=>call.name.startsWith('reserve-course-files:'))&&calls.every(call=>call.given));
 const saved={},env=firefox({chrome:{storage:{local:{async get(key){return {[key]:structuredClone(saved[key])};},async set(values){Object.assign(saved,structuredClone(values));}}}}});
 env.C.load('site.js','study-kind.js','study-prompts.js','study-writes.js','study-ui.js');
 const aids=env.C.CanvasHarnessStudyUI.createStore(env.C);await aids.setHelpPreference(owner.origin+'|7|course','a-key',Object.keys(env.C.CanvasHarnessStudyUI.LABELS||{ask:1})[0]).catch(error=>{assert.doesNotMatch(error.message,DENIED);});
 assert.ok(env.calls.length&&env.calls.every(call=>call.given));
 for(const name of ['overnight.js','media-store.js','storage.js','course-files.js','study-ui.js'])assert.doesNotMatch(read(name),/navigator\??\.locks\.request/,name+' asks through ReserveSite.locks');
});

test('the saved pictures are changed in Firefox, where the database answers the page’s own records',async()=>{
 const frozen=value=>{if(value&&typeof value==='object'&&!(value instanceof Blob)){Object.values(value).forEach(frozen);Object.freeze(value);}return value;};
 const rows={media:[],kits:[],meta:[]},indexedDB={open(){const request={};setImmediate(()=>{request.result={close(){},objectStoreNames:{contains:()=>true},transaction(){
  const tx={objectStore:name=>({index:()=>({getAll(){const q={};setImmediate(()=>{q.result=frozen(structuredClone(rows[name]));q.onsuccess();});return q;}}),put(row){rows[name]=[...rows[name].filter(r=>r.key!==row.key),structuredClone(row)];},delete(key){rows[name]=rows[name].filter(r=>r.key!==key);}})};
  setTimeout(()=>tx.oncomplete?.(),40);return tx;}};request.onsuccess();});return request;}};
 const {C}=firefox({indexedDB});C.load('site.js','media-reference.js','customization-model.js','media-store.js');
 const pool=C.ReserveMedia.createStore(owner,{shared:false}),mediaId='123e4567-e89b-42d3-a456-426614174000';
 const asset={mediaId,name:'Banner',type:'image/webp',kind:'image',width:100,height:50,palette:[]};
 await pool.putMany([{asset,blob:new Blob(['x'],{type:'image/webp'})}]);
 assert.equal(rows.media.length,1);assert.equal((await pool.get(mediaId)).asset.name,'Banner');
 const kit={id:'223e4567-e89b-42d3-a456-426614174000',name:'Mine',accent:'clay',font:'system',bannerSize:'standard',appearance:{}};
 await pool.saveKit(kit);assert.deepEqual(rows.kits.map(row=>row.kit.name),['Mine']);assert.equal((await pool.listKits()).length,1);
});

test('bytes to cut into pieces are ours in Firefox',async()=>{
 for(const [name,found]of [['media-store.js',4],['course-files.js',1],['custom-kits.js',1],['backup-media.js',2]]){
  const text=read(name);assert.equal((text.match(/\bours\(await /g)||[]).length+(text.match(/ours\(request\.result\)/g)||[]).length,found,name);
  assert.doesNotMatch(text,/new Uint8Array\(await [\w.]*(?:arrayBuffer\(|bounded\()/,name+': bytes read and cut go through ours()');
 }
 const {C}=firefox();C.load('site.js','storage.js','course-files.js');const asked=[];
 C.ReserveSite=Object.freeze({...C.ReserveSite,ours:value=>{asked.push(value);return value;}});
 const store=C.ReserveStorage.createStore({...owner,adapter:memory()});await store.load();const db=require('./fake-indexeddb.cjs').fakeIndexedDB();
 const files=C.ReserveCourseFiles.create({store,indexedDB:db});await files.addFiles('101',[Object.assign(new Blob(['notes'],{type:'text/plain'}),{name:'Notes.txt'})]);
 const out=await C.ReserveCourseFiles.exportFiles({data:store.get()},{store,indexedDB:db});assert.equal(out.courseFileBytes[0].base64,btoa('notes'));assert.equal(asked.length,1);
});

test('Canvas’s answers, the packaged data and the scenes’ files are read as text and parsed here',async()=>{
 const {createClient}=require('../extension/api.js'),body={id:9,name:'Student'},answer=value=>({ok:true,status:200,headers:{get:n=>n==='link'?'':'application/json'},text:async()=>JSON.stringify(value),json:async()=>{throw Error('the page’s objects');}});
 const client=createClient({origin:owner.origin,fetchImpl:async()=>answer(body)});assert.deepEqual(await client.profile({}),body);
 await assert.rejects(createClient({origin:owner.origin,fetchImpl:async()=>({...answer(body),text:async()=>'<html>'})}).profile({}),/unreadable data/);
 const C=vm.createContext({console,fetch:async()=>answer({schema:1}),chrome:{runtime:{getURL:f=>'moz-extension://test/'+f}}});
 for(const name of ['biscuit-language.js','biscuit-rules.js'])assert.doesNotMatch(read(name),/\b(?:r|response)\.json\(\)/,name);
 vm.runInContext(read('biscuit-rules.js'),C);
 const scene=read('scene-themes.js');assert.doesNotMatch(scene,/\b(?:r|response)\.json\(\)/);assert.match(scene,/const parsed=async response=>response\?\.ok\?JSON\.parse\(await response\.text\(\)\):null;/);
 assert.doesNotMatch(read('api.js'),/await response\.json\(\)/);
});

test('a PDF’s and a pack’s bytes, and a blocked download, are known whichever world they come from',async()=>{
 const Host=require('../extension/pdf-host.js'),other=vm.createContext({}),foreign=text=>vm.runInContext('bytes=>new Uint8Array(bytes)',other)([...Buffer.from(text)]);
 const chunks=[foreign('%PDF-1.7 made'),foreign(' up')],response={ok:true,status:200,type:'basic',url:owner.origin+'/files/42/download',headers:{get:()=>null},body:{getReader:()=>({read:async()=>chunks.length?{done:false,value:chunks.shift()}:{done:true},cancel:async()=>{},releaseLock(){}})}};
 const bytes=await Host.readVerifiedPdf({origin:owner.origin,fileId:'42',fetchImpl:async()=>response});assert.equal(Buffer.from(bytes).toString(),'%PDF-1.7 made up');
 const blocked=vm.runInContext('new TypeError("NetworkError when attempting to fetch resource.")',other);
 await assert.rejects(Host.readVerifiedPdf({origin:owner.origin,fileId:'42',fetchImpl:async()=>{throw blocked;}}),/inst-fs storage host/);
 for(const value of ['text',[1,2],{length:2}])await assert.rejects(Host.readVerifiedPdf({origin:owner.origin,fileId:'42',fetchImpl:async()=>({...response,body:{getReader:()=>({read:async()=>({done:false,value}),cancel:async()=>{},releaseLock(){}})}})}),/Invalid Canvas PDF byte stream/);
 // (the Market page's bridge reads its files in the same world)
 const sent=[],files={'packs.json':JSON.stringify([]) },page='https://flzsh.github.io/canvas-harness-packs/';let press=null;const posted=[];
 const button={nodeType:1,closest:()=>button,getAttribute:()=>'a-pack'};
 const M=vm.createContext({URL,TextDecoder,Uint8Array,ArrayBuffer,setTimeout,crypto:require('node:crypto').webcrypto,btoa,location:{href:page,origin:'https://flzsh.github.io'},window:{postMessage:m=>posted.push(m),addEventListener(){}},
  document:{readyState:'complete',contains:()=>true,addEventListener:(name,fn)=>{press=fn;}},chrome:{runtime:{getManifest:()=>({version:'4.3.0'}),sendMessage:async m=>{sent.push(m);return {ok:true,installed:[]};}}},
  fetch:async href=>{let left=[foreign(files[href.slice(page.length)])];return {ok:true,url:href,redirected:false,headers:{get:()=>null},body:{getReader:()=>({read:async()=>left.length?{done:false,value:left.shift()}:{done:true},cancel:async()=>{},releaseLock(){}})}};}});
 vm.runInContext(read('market-bridge.js'),M);await press({isTrusted:true,target:button,preventDefault(){}});await tick();
 assert.equal(posted.at(-1).reason,'Market pack not found','the catalogue was read');
});

test('"is this the page’s own window" holds in Firefox, where a content script’s global is not the window',()=>{
 const {resolve}=require('../extension/features.js'),manifest=JSON.parse(read('manifest.json'));
 for(const name of new Set([...resolve().js,...manifest.content_scripts.flatMap(group=>group.js)]))
  for(const [check]of read(name).matchAll(/\b(?:root|globalThis)\.(?:top|parent)(?:!==|===).{0,30}/g))assert.match(check,/^(?:root\.top(?:!==|===)\(root\.window\|\|root\)|globalThis\.top===globalThis\.self)/,name+': '+check);
 // page-switch.js starts on an assignment's page in both worlds, and not in a frame
 const start=world=>{const doc={documentElement:{},readyState:'loading',addEventListener(){},createElement(){return {};}},G=vm.createContext({console,URL,document:doc,location:{href:owner.origin+'/courses/1/assignments/2',origin:owner.origin,pathname:'/courses/1/assignments/2'},localStorage:{getItem:()=>null},...world});
  vm.runInContext(read('site.js'),G);try{vm.runInContext(read('page-switch.js'),G);}catch{}return !!G.ReservePageSwitch;};
 const window={};assert.equal(start({window,top:window}),true,'Firefox: the window is beside the global');assert.equal(start({window,top:{}}),false,'in a frame');
});

test('a window’s own methods are called on it: taken off it they throw in a Firefox content script',()=>{
 const {resolve}=require('../extension/features.js'),manifest=JSON.parse(read('manifest.json'));
 for(const name of new Set([...resolve().js,...manifest.content_scripts.flatMap(group=>group.js)]))
  for(const taken of [/=[\s]*(?:\w+\.)?win\??\.(?:atob|btoa|fetch|(?:set|clear)(?:Timeout|Interval)|(?:request|cancel)(?:AnimationFrame|IdleCallback)|matchMedia|getComputedStyle)\s*(?:\|\||\?\?|[,;])/,/\((?:\w+\.)?win\??\.(?:atob|btoa|fetch|(?:set|clear)(?:Timeout|Interval)|(?:request|cancel)(?:AnimationFrame|IdleCallback)|matchMedia|getComputedStyle)\s*(?:\|\||\?\?)[^()]*\)\s*\(/])assert.doesNotMatch(read(name),taken,name);
});

test('both studios can be drawn again on the same page: what they set on the page’s prototypes in Firefox can be set again',()=>{
 // (a plain assignment to a prototype of the page makes a property there that is neither writable nor configurable)
 const seen=native=>new Proxy({},{get:(own,k)=>(Object.hasOwn(own,k)?own:native)[k],set:(own,k,value)=>Reflect.defineProperty(own,k,{value})});
 class Rect{constructor(x,y,width,height){Object.assign(this,{x,y,width,height,left:x,top:y});}}
 const drawn={getBoundingClientRect(){return new Rect(...this.drawn);}};
 for(const name of ['studio-desk.js','first-run-studio.js']){
  const text=read(name),from=text.indexOf('const realRect='),to=text.indexOf('const remeasure=',from);assert.ok(from>0&&to>from,name);
  const Element={prototype:seen(drawn)},Range={prototype:seen(drawn)},body={drawn:[100,40,500,400],offsetWidth:1000,offsetLeft:0,offsetTop:0};
  const open=()=>vm.runInNewContext('"use strict";'+text.slice(from,to)+'\nlens;',{W:{Element,Range},Element,Range,DOMRect:Rect,document:{body},back:{},front:{}});
  const panel={drawn:[200,190,200,50],parentNode:body},words={drawn:panel.drawn,commonAncestorContainer:panel};
  const measured=()=>[[Element,panel],[Range,words]].map(([K,it])=>{const r=K.prototype.getBoundingClientRect.call(it);return [r.x,r.y,r.width,r.height];});
  for(const time of ['first','second','third']){
   const lens=open();lens(true);assert.deepEqual(measured(),[[200,300,400,100],[200,300,400,100]],name+': as laid out, the '+time+' time');
   lens(false);assert.deepEqual(measured(),[[200,190,200,50],[200,190,200,50]],name+': as drawn after it');
  }
 }
});

test('the package is asked for a downloaded file by reading it: Firefox answers 200 for a file it does not hold',async()=>{
 const load=answer=>{const E={addListener(){}},C=vm.createContext({console,URL,TextEncoder,TextDecoder,Uint8Array,setTimeout,clearTimeout,crypto:require('node:crypto').webcrypto,caches:{},fetch:answer,
  chrome:{runtime:{id:'x',getURL:f=>'moz-extension://x/'+f,onStartup:E,onInstalled:E,getManifest:()=>({version:'4.3.0'})},storage:{local:{get:async()=>({}),set:async()=>{},remove:async()=>{}},session:{get:async()=>({})}},alarms:{onAlarm:E}}});vm.runInContext(read('megapack.js'),C);return C.ReserveMegapack.bundled('soul-passage');};
 assert.equal(await load(async()=>({ok:true,status:200,text:async()=>{throw Error('The operation was aborted.');},body:{cancel:async()=>{}}})),false);
 assert.equal(await load(async()=>({ok:true,status:200,text:async()=>'{}',body:{cancel:async()=>{}}})),true);
 assert.equal(await load(async()=>{throw Error('not found');}),false);assert.equal(await load(async()=>({ok:false,status:404,text:async()=>''})),false);
});

test('a scene’s own pages and the PDF reader know this extension’s address in Firefox',async()=>{
 const text=read('scene-themes.js');
 assert.doesNotMatch(text+read('pdf-host.js'),/'(?:chrome|moz)-extension:'/,'no address is spelled out for one browser');
 assert.equal((text.match(/extensionPage\(\)/g)||[]).length,2);
 const check=vm.runInNewContext('global=>'+/const extensionPage=\(\)=>(.*);/.exec(text)[1]);
 assert.deepEqual(['chrome-extension:','moz-extension:','https:','x-moz-extension:',undefined].map(protocol=>check({location:{protocol}})),[true,true,false,false,false]);
 const host=/if\((!\/.*?)\|\|!readerURL\.host\)/.exec(read('pdf-host.js'))[1],refuses=vm.runInNewContext('readerURL=>'+host);
 assert.deepEqual(['chrome-extension://x/','moz-extension://x/','https://x/','data:text/html,x'].map(u=>refuses(new URL(u))),[false,false,true,true]);
});

test('the background is known by its address in both browsers, and nothing else is',()=>{
 const listen=(name,before,runtimeId,base)=>{const got=[],runtime={id:runtimeId,getURL:f=>base+f,onMessage:{addListener:fn=>got.push(fn)}},C=vm.createContext({console,URL,Blob,Uint8Array,crypto:require('node:crypto').webcrypto,atob,btoa,setTimeout,clearTimeout,chrome:{runtime,storage:{local:{get:async()=>({}),set:async()=>{},remove:async()=>{}}}}});
  for(const file of before)vm.runInContext(read(file),C);vm.runInContext(read(name),C);return {C,got};};
 for(const [id,base,own]of [['a'.repeat(32),'chrome-extension://'+'a'.repeat(32)+'/','background.js'],['canvas-harness@example','moz-extension://5f0c2b4e-7a1d-4c63-9a8e-2b1f4d6c8e01/','_generated_background_page.html']]){
  const media=listen('market-media.js',['media-reference.js','media-store.js'],id,base),answer=sender=>media.got.at(-1)({target:'ch-pack-media',data:'x'},sender,()=>{});
  assert.equal(answer({id,url:base+own}),true,own);
  for(const sender of [{id:'other',url:base+own},{id,tab:{id:1},url:base+own},{id,url:base+'popup.html'},{id,url:'https://example.org/'+own}])assert.equal(answer(sender),undefined);
  const {C,got}=listen('media-store.js',['media-reference.js'],id,base);C.ReserveMedia.createPackStore({...owner});
  const tokens=sender=>{let reply=null;got.at(-1)({target:'ch-market-holds-live',tokens:['t']},sender,r=>{reply=r;});return reply;};
  assert.deepEqual(JSON.parse(JSON.stringify(tokens({id,url:base+own}))),{tokens:[]},own);assert.equal(tokens({id,url:base+'popup.html'}),null);assert.equal(tokens({id,tab:{id:3},url:base+own}),null);
 }
});

test('where the browser has no offscreen documents the same hidden page is a frame in the background, made once and again when it is gone',async()=>{
 const frames=[],sent=[],body={append(node){frames.push(node);node.isConnected=true;setImmediate(()=>node.onload());}};
 const C=vm.createContext({console,URL,Blob,Uint8Array,atob,btoa,setTimeout,clearTimeout,importScripts(){},document:{body,createElement:tag=>({tag,isConnected:false,remove(){this.isConnected=false;}})},
  chrome:{runtime:{id:'x',getURL:f=>'moz-extension://x/'+f,async sendMessage(m){sent.push(m);return {ok:true,asset:{mediaId:'123e4567-e89b-42d3-a456-426614174000',name:'Image',type:'image/webp',kind:'image',width:100,height:50,palette:[]},data:btoa('clean')};}}}});
 for(const name of ['media-reference.js','media-store.js','market-media.js'])vm.runInContext(read(name),C);
 await Promise.all([C.ReservePackMedia.ensure(),C.ReservePackMedia.ensure()]);await C.ReservePackMedia.ensure();
 assert.equal(frames.length,1);assert.equal(frames[0].tag,'iframe');assert.equal(frames[0].src,'moz-extension://x/ai-offscreen.html');
 const prepared=await C.ReservePackMedia.prepare(new Blob(['input'],{type:'image/png'}),'banner','Image');assert.equal(await prepared.blob.text(),'clean');assert.equal(sent[0].target,'ch-pack-media');
 frames[0].remove();await C.ReservePackMedia.ensure();assert.equal(frames.length,2,'the background slept and woke');
});

test('the background loads where there is no importScripts: its files are listed for it',()=>{
 const E={addListener(){}},chrome={runtime:{id:'x',getURL:f=>'moz-extension://x/'+f,getManifest:()=>JSON.parse(read('manifest.json')),onConnect:E,onMessage:E,onInstalled:E,onStartup:E},storage:{local:{get:async()=>({}),set:async()=>{}},onChanged:E},tabs:{onRemoved:E},permissions:{contains:async()=>true}};
 const run=extra=>vm.runInNewContext(read('background.js'),{chrome,console,URL,setTimeout,clearTimeout,ReserveFeatures:require('../extension/features.js'),ReserveSite:require('../extension/site.js'),...extra});
 assert.doesNotThrow(()=>run({}));const asked=[];run({importScripts:(...files)=>asked.push(...files)});assert.ok(asked.includes('features.js')&&asked.includes('market-worker.js')&&asked.length>30,'Chrome’s worker imports them as before');
});
