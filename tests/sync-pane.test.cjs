const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
// The whole suite runs in one process: the browser's own navigator (its locks are used by other tests) is put back after each test.
const NAVIGATOR=Object.getOwnPropertyDescriptor(globalThis,'navigator');
function load({ua='Chrome/150',flag,reply=async()=>({ok:true})}={}){
 const listeners=[],store={},sent=[];if(flag)store['reserve:sync']=flag;
 globalThis.chrome={runtime:{id:'x',sendMessage:async m=>{sent.push(m);return reply(m,store);}},storage:{sync:{},local:{get:async k=>({[k]:store[k]})},onChanged:{addListener:f=>listeners.push(f)}}};
 Object.defineProperty(globalThis,'navigator',{value:{userAgent:ua},configurable:true});
 const file=path.join(__dirname,'../extension/sync-pane.js');delete require.cache[file];const P=require(file);
 return {P,sent,store,tell:v=>listeners.forEach(f=>f({'reserve:sync':{newValue:v}},'local')),done(){delete globalThis.chrome;if(NAVIGATOR)Object.defineProperty(globalThis,'navigator',NAVIGATOR);else delete globalThis.navigator;}};
}
const tick=()=>new Promise(r=>setImmediate(r));
test('off: one tick and nothing else; no sync storage: no group at all',()=>{
 const {P,done}=load(),h=P.pane({});assert.match(h,/My other computers/);assert.doesNotMatch(h,/checked|<p|Clear it/);delete globalThis.chrome.storage.sync;assert.equal(P.pane({}),'');done();
});
test('the first tick asks once and names the browser; nothing is sent before the yes',async()=>{
 const {P,sent,done}=load({ua:'Chrome/150 Edg/150',reply:async(m,s)=>{s['reserve:sync']={on:true,state:'ok',others:{}};return {ok:true};}});let told=0;P.watch(()=>told++);
 await P.press('ask');assert.match(P.pane({}),/Keep them in your Edge account\?/);assert.doesNotMatch(P.pane({}),/ checked/);assert.equal(sent.length,0);
 await P.press('cancel');assert.doesNotMatch(P.pane({}),/data-sync="ask"/);await P.press('ask');await P.press('on');assert.deepEqual(sent,[{type:'ch-sync',op:'on'}]);
 assert.match(P.pane({}),/ checked/);assert.match(P.pane({}),/Now turn it on there too\./);assert.ok(told>=4);done();
});
test('the line says who else has it, what waits, and what had no room',async()=>{
 const {P,tell,done}=load();P.pane({});await tick();const w=f=>P.words(P.clean({on:true,...f}));
 assert.equal(w({state:'ok',others:{a:{n:'Mac · Chrome',at:1},b:{n:'Chromebook · Chrome',at:2}}}),'Also on Chromebook · Chrome, Mac · Chrome.');
 assert.equal(w({state:'later'}),'Waiting for Chrome.');assert.match(w({state:'newer'}),/newer version/);
 assert.equal(w({state:'ok',others:{},short:['cards']}),'Now turn it on there too. No room for review cards.');
 let told=0;P.watch(()=>told++);tell({on:true,state:'ok',last:1,others:{}});tell({on:true,state:'ok',last:2,others:{}});assert.equal(told,1,'drawn again only when the words change');done();
});
test('off sends off; clearing everywhere asks first; a refused press says so',async()=>{
 const {P,sent,done}=load({flag:{on:true,state:'ok',others:{}},reply:async m=>({ok:m.op!=='clear'})});P.pane({});await tick();assert.match(P.pane({}),/Clear it everywhere…/);
 await P.press('clear');assert.equal(sent.length,0);assert.match(P.pane({}),/Each computer keeps what it has/);await P.press('wipe');assert.match(P.pane({}),/Could not clear it/);await P.press('off');assert.deepEqual(sent.map(m=>m.op),['clear','off']);done();
});
test('a name from another computer is written as text',async()=>{const {P,done}=load({flag:{on:true,state:'ok',others:{a:{n:'<img src=x>',at:1}}}});P.pane({});await tick();assert.ok(!P.pane({}).includes('<img'));done();});
test('restoring a backup says that the other computers change with it, while they are on',async()=>{
 const {tell,done}=load({flag:{on:true,state:'ok',others:{}}}),D=require('../extension/settings-dock.js');
 const summary={tasks:1,notes:2,packs:[],media:0,notice:''},ask=()=>D.preferencesPane({customizeTab:'settings',s:{timeZone:'UTC'},personal:{},preferences:{summary}});
 ask();await tick();assert.match(ask(),/This replaces your personal workspace, here and on your other computers\. A recovery copy/);
 tell(undefined);assert.match(ask(),/This replaces your personal workspace\. A recovery copy/);delete globalThis.ReserveSyncPane;done();
});
