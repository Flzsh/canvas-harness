'use strict';
// AI plan step 6: no run hangs and every stop button works. A sleeping AI tab is waited for only while the AI's own record
// can still answer; a closed tab splits by what was sent; nothing is sent twice on its own; a usage limit ends Help with
// what is made; Canvas signed out or silent asks for Canvas; coming back from the AI's tab looks once.
const {test}=require('node:test'),assert=require('node:assert/strict');
const Delivery=require('../extension/ai-delivery-web.js'),Runner=require('../extension/ai-runner.js'),turnId='turn-5c0a1b2d-e3f4';
const URLS={chatgpt:'https://chatgpt.com/',gemini:'https://gemini.google.com/app'},CHAT='https://chatgpt.com/c/6adff4f1-c5cc-83ea';
const inspectTurn=()=>{},readStudyBlock=()=>{};
async function deliver({tab,receipt,provider='chatgpt',now=100000,exec}={}){
 const calls=[],chrome={permissions:{contains:async()=>true},storage:{session:{get:async()=>({}),set:async()=>{}},local:{get:async()=>({})}},tabs:{get:async id=>{if(!tab)throw Error('No tab with id: '+id);return {id,status:'complete',...tab};},update:async()=>({})},scripting:{executeScript:async o=>{calls.push(o.func===readStudyBlock?'read':o.args?.[0]?.mode||'inspect');return exec?exec(o):[{result:{status:'ready'}}];}}};
 const url=URLS[provider],d=Delivery.create({chrome,fetch:async()=>({ok:false}),inject:{inspectTurn,readStudyBlock},providers:{get:()=>({url,origins:[new URL(url).origin+'/*']})},now:()=>now,scriptTimeout:20});
 const saved=[],run={provider,kind:'ask',scope:'s',sourceTab:1,turns:[{id:turnId,text:'x',expectedKind:'prepare',deliveryReceipt:receipt}],turnIndex:0,lease:{epoch:1}};
 const result=await d.deliver(run.turns[0],async r=>{saved.push(r);},{run,guard:async()=>{},claimProvider:async()=>{}});return {result,calls,saved};
}
const at=(status,extra={})=>({v:1,tabId:5,origin:'https://chatgpt.com',conversationURL:CHAT,status,at:1000,...extra});

test('a frozen tab with no record CH can read stops at once, without running a page script',async()=>{
 const {result,calls}=await deliver({provider:'gemini',tab:{url:URLS.gemini,frozen:true},receipt:{v:1,tabId:5,origin:'https://gemini.google.com',conversationURL:URLS.gemini,status:'staged',at:99000}});
 assert.equal(result.status,'needs-you');assert.equal(result.needsYou.action,'Open chat');assert.equal(result.needsYou.asleep,true);assert.match(result.needsYou.reason,/asleep/);assert.deepEqual(calls,[]);
});

test('a frozen ChatGPT tab after the send keeps waiting for the chat record, then asks to read the reply after 30 minutes',async()=>{
 const sent=at('sent',{sentAt:50000});
 assert.equal((await deliver({tab:{url:CHAT,frozen:true},receipt:sent,now:200000})).result.status,'waiting');
 const late=await deliver({tab:{url:CHAT,frozen:true},receipt:sent,now:50000+31*60000});assert.equal(late.result.needsYou.action,'Read reply');
});

test('a page that never answers is waited for 60 s before the send, then the student is asked to open it',async()=>{
 const never=()=>new Promise(()=>{}),first=await deliver({tab:{url:URLS.chatgpt},receipt:at('target',{conversationURL:URLS.chatgpt,at:99000}),exec:never});
 assert.equal(first.result.status,'waiting');const since=first.saved.at(-1).asleepSince;assert.equal(since,100000);
 const later=await deliver({tab:{url:URLS.chatgpt},receipt:{...first.saved.at(-1)},exec:never,now:100000+61000});
 assert.equal(later.result.needsYou?.asleep,true);
 const awake=await deliver({tab:{url:URLS.chatgpt},receipt:at('staged',{conversationURL:URLS.chatgpt,asleepSince:5000,at:1000}),now:300000});
 assert.equal(awake.saved[0].asleepSince,0);assert.equal(awake.saved[0].at,300000,'awake again: the composer limits start over');assert.ok(awake.calls.includes('click'),'and the draft is sent');
});

test('a closed chat tab: before the send it is tried once more; after it the record is waited for a while; otherwise the student decides',async()=>{
 const before=await deliver({tab:null,receipt:at('target',{conversationURL:URLS.chatgpt})});assert.equal(before.result.needsYou.action,'Try again');assert.notEqual(before.result.needsYou.manual,true);
 assert.equal((await deliver({tab:null,receipt:at('sent',{sentAt:50000}),now:50000+4*60000})).result.status,'waiting');
 const quiet=await deliver({tab:null,receipt:at('sent',{sentAt:50000}),now:50000+6*60000});assert.deepEqual([quiet.result.needsYou.reason,quiet.result.needsYou.action,quiet.result.needsYou.manual],['The AI tab was closed','Try again',true]);
 assert.equal((await deliver({tab:null,receipt:at('sent',{sentAt:50000,begunAt:60000}),now:50000+20*60000})).result.status,'waiting','the AI had begun');
 assert.equal((await deliver({tab:null,receipt:at('send-intent',{intentAt:99000})})).result.needsYou.manual,true,'unsure whether it was sent: never resent on its own');
});

// One question on the road, from the opening of its temporary chat: `page` is what the tab's page shows of it.
function road({kind='ask'}={}){
 const START='https://chatgpt.com/?temporary-chat=true',asked=[],made=[],session={},w={page:'box',tab:null,now:1000000,asked,made,session,START};
 const chrome={permissions:{contains:async()=>true},storage:{session:{get:async k=>({[k]:session[k]}),set:async v=>Object.assign(session,v),remove:async k=>{delete session[k];}},local:{get:async()=>({})}},windows:{get:async()=>({type:'normal'})},
  tabs:{get:async id=>{if(id===1)return {id:1,windowId:1,url:'https://canvas.example/'};if(!w.tab||w.tab.id!==id)throw Error('No tab with id: '+id);return {status:'complete',...w.tab};},create:async o=>{w.tab={id:40+made.push(o.url),url:o.url};return w.tab;},update:async(id,o)=>Object.assign(w.tab,o)},
  scripting:{executeScript:async o=>[{result:o.func===inspectTurn?(o.args[0].mode==='click'?(w.page='chat',{status:'waiting',clicked:true}):{chat:{status:'sent'},box:{status:'ready'},empty:{status:'waiting',message:'Waiting for the matching student turn'},own:{status:'needs-you',message:'Review the existing draft'}}[w.page]):o.func===readStudyBlock?(w.reply?{status:'answer',text:w.reply}:{status:'waiting'}):{status:'injected'}}]}};
 const d=Delivery.create({chrome,fetch:async url=>{asked.push(String(url));return {ok:true,json:async()=>url.endsWith('/api/auth/session')?{accessToken:'t'}:{items:[{id:'their-own-chat-1',create_time:w.now/1000,update_time:w.now/1000}],mapping:{}}};},inject:{inspectTurn,readStudyBlock,insertDraft:()=>{},setEffort:()=>{}},providers:{get:()=>({url:URLS.chatgpt,label:'ChatGPT',origins:['https://chatgpt.com/*']})},now:()=>w.now,scriptTimeout:20});
 const run={provider:'chatgpt',kind,scope:'s',sourceTab:1,turns:[{id:turnId,text:'x',expectedKind:'prepare'}],turnIndex:0,lease:{epoch:1}};w.run=run;
 w.step=async(ms=2000)=>{w.now+=ms;const turn=run.turns[run.turnIndex];return d.deliver(turn,async r=>{turn.deliveryReceipt=r;},{run,guard:async()=>{},claimProvider:async()=>{}});};
 w.until=async(limit=60)=>{for(let i=0;i<limit;i++){const r=await w.step();if(r.status!=='waiting')return r;}return {status:'still waiting'};};
 w.send=async()=>{for(let i=0;i<6&&run.turns[run.turnIndex].deliveryReceipt?.status!=='sent';i++)await w.step();assert.equal(run.turns[run.turnIndex].deliveryReceipt.status,'sent');};
 return w;
}
const ending=r=>[r.status,r.needsYou?.reason,r.needsYou?.action,r.needsYou?.manual];

test('a temporary chat is read in its own tab and nowhere else; lost, it ends with plain words and Try again',async()=>{
 const fine=road();await fine.send();assert.deepEqual(fine.made,[fine.START]);assert.equal(fine.run.turns[0].deliveryReceipt.passing,true);
 await fine.step(4*60000);fine.reply='{"cards":[]}';assert.equal((await fine.step()).reply,'{"cards":[]}');assert.ok(!fine.asked.some(u=>/backend-api/.test(u)),'no list and no chat is asked for');
 const lost={'the tab reloaded, its box empty':w=>{w.page='empty';},'the tab reloaded, the student typing in it':w=>{w.page='own';},'the tab taken to another chat':w=>{w.tab.url='https://chatgpt.com/c/their-own-chat-1';w.page='empty';},'the tab taken to another website':w=>{w.tab.url='https://example.com/';w.page='empty';}};
 for(const [name,lose] of Object.entries(lost))for(const after of [3000,6*60000]){
  const w=road();await w.send();await w.step(after);lose(w);const from=w.now,r=await w.until();
  assert.deepEqual(ending(r),['needs-you','The chat with your question was closed','Try again',true],name);assert.ok(w.now-from<=20000,name+': said within 20 s');assert.ok(!w.asked.some(u=>/backend-api/.test(u)),name);
  // Try again: the next chat has its own tab, what that tab shows now stays
  const url=w.tab.url;w.run.turns.push({id:turnId+'0',text:'x',expectedKind:'prepare',fresh:true});w.run.turnIndex=1;const old=w.tab;w.page='box';await w.step();assert.equal(old.url,url);assert.equal(w.made.length,2,name);
 }
 const closed=road();await closed.send();closed.tab=null;assert.deepEqual(ending(await closed.until()),['needs-you','The AI tab was closed','Try again',true]);
 // asleep: opened again it carries on, or, if the browser had to load it anew, ends as above
 const asleep=road();await asleep.send();asleep.tab.discarded=true;assert.deepEqual(ending(await asleep.until()).slice(1,3),['Your AI\'s tab is asleep. Open it and this carries on.','Open chat']);
 asleep.tab.discarded=false;asleep.page='empty';assert.equal((await asleep.until()).needsYou.action,'Try again');
 // a page slow to draw itself is no lost chat
 const slow=road();await slow.send();slow.page='empty';assert.equal((await slow.step()).status,'waiting');await slow.step();slow.page='chat';slow.reply='late';assert.equal((await slow.step()).reply,'late');
 // the page went away before the send could be seen: said as that, and nothing is sent twice on its own
 const unsure=road();await unsure.step();await unsure.step();unsure.page='empty';assert.equal(unsure.run.turns[0].deliveryReceipt.status,'send-intent');assert.deepEqual(ending(await unsure.until()),['needs-you','Send could not be confirmed','Try again',true]);
 // the follow-up of a chat that is gone meanwhile
 const next=w=>{w.run.turns.push({id:turnId+'1',text:'y',expectedKind:'prepare'});w.run.turnIndex=1;};
 const f=road();await f.send();next(f);f.page='empty';f.tab.url='https://chatgpt.com/c/their-own-chat-1';assert.deepEqual(ending(await f.step()),['needs-you','The chat with your question was closed','Try again',true]);
 const g=road();await g.send();next(g);g.tab=null;assert.deepEqual(ending(await g.step()),['needs-you','The AI tab was closed','Try again',true]);
});

test('the AI site\'s words: a passing fault gets the fresh try, a usage limit stops with the AI\'s own sentence',async()=>{
 const said=reply=>o=>o.func===readStudyBlock?[{result:reply}]:[{result:{status:'sent'}}];
 const fault=await deliver({tab:{url:CHAT},receipt:at('sent',{sentAt:99000}),exec:said({status:'provider-error',message:'Something went wrong'})});
 assert.equal(fault.result.needsYou.action,'Try again');assert.notEqual(fault.result.needsYou.manual,true);
 const limit=await deliver({tab:{url:CHAT},receipt:at('sent',{sentAt:99000}),exec:said({status:'provider-error',message:'You\'ve reached',limit:true,text:'You\'ve reached your limit. Try again after 5:00 PM.'})});
 assert.deepEqual([limit.result.needsYou.limit,limit.result.needsYou.manual,limit.result.needsYou.said],[true,true,'You\'ve reached your limit. Try again after 5:00 PM.']);
});

function runner(needsYou,{made=[]}={}){
 const r=Runner.create({canvas:{reader:()=>({cache:new Map(),read:async x=>({id:x.id,text:'x'})}),validate:async()=>{}},results:{saveCards:async(run,cards)=>cards.length},account:{get:()=>({settings:{timeZone:'UTC'},toolbox:{}}),sync:async()=>{}},adapter:{deliver:async()=>({status:'needs-you',receipt:{status:'sent'},needsYou})},now:()=>0,uuid:()=>'u'});
 const run={id:'run-h',kind:'ask',provider:'chatgpt',mode:'prepare',phase:'deliver',state:'awaiting-reply',picks:[{ref:'A1',make:'auto'},{ref:'A2',make:'auto'}],pickIndex:made.length,made,retries:0,refs:{A1:{id:'1',courseId:'2',title:'Essay'},A2:{id:'3',courseId:'2',title:'Lab report'}},snapshot:{index:[],brief:{text:''}},turns:[{id:'t1',text:'p',messages:[]}],turnIndex:0,messages:[{role:'user',content:'p'}],errors:[],settings:{}};
 return {r,run,ctx:{save:async x=>x,guard:async()=>{},signal:new AbortController().signal}};
}

test('a closed tab never sends again on its own: the pick is left out with its reason and the next one is made',async()=>{
 const f=runner({reason:'The AI tab was closed',action:'Try again',manual:true});await f.r.step(f.run,f.ctx);
 assert.equal(f.run.turns.length,1,'no automatic fresh chat');assert.equal(f.run.pickIndex,1);assert.deepEqual(f.run.notMade,[{title:'Essay',reason:'The AI tab was closed.'}]);
});

test('a usage limit ends Help with the cards made and says why in the AI\'s words; with nothing made the student decides',async()=>{
 const limit={reason:'You\'ve reached',action:'Try again',manual:true,limit:true,said:'You\'ve reached your limit.'};
 const some=runner(limit,{made:[{card:{kind:'outline'},pick:{ref:'A1'}}]});await some.r.step(some.run,some.ctx);
 assert.equal(some.run.stopNote,'ChatGPT stopped: You\'ve reached your limit.'.replace('ChatGPT',(globalThis.CanvasHarnessProviders?.get?.('chatgpt')?.label)||'Your AI'));assert.equal(some.run.pickIndex,2);
 await some.r.step(some.run,some.ctx);assert.equal(some.run.state,'publishing');assert.equal(some.run.cardCount,1);
 const none=runner(limit);await none.r.step(none.run,none.ctx);assert.equal(none.run.state,'needs-you');assert.equal(none.run.needsYou.action,'Try again');assert.equal(none.run.turns.length,1);
});

test('Canvas silent for 2 minutes, or signed out, asks the student to refresh Canvas, and the run can go on from there',async()=>{
 const Store=require('../extension/ai-run-store.js'),Engine=require('../extension/ai-engine.js'),{fakeIndexedDB}=require('./fake-indexeddb.cjs');let clock=Date.parse('2026-11-02T16:00:00Z'),code='canvas-page-unavailable';
 const store=Store.create({indexedDB:fakeIndexedDB(),now:()=>clock}),engine=Engine.create({store,authorize:async()=>{throw Object.assign(Error('Canvas is not answering.'),{code});},runnerFor:async()=>({step:async()=>({waiting:true})}),now:()=>clock,schedule:()=>{},notify:async()=>{}});
 const start=id=>store.start({scope:'https://canvas.example|7',day:'2026-11-02',sourceTab:1,settings:{dailyCap:3},id,triggerKey:'ask:'+id.slice(-6),kind:'ask',question:'Help'});
 const a=await start('run-wait1');await engine.execute(a.id);let r=await store.get(a.id);assert.equal(r.progress,'Waiting for Canvas');assert.equal(r.state,'queued');
 clock+=3*60e3;await engine.execute(a.id);r=await store.get(a.id);assert.deepEqual([r.state,r.needsYou.action,r.needsYou.canvas],['needs-you','Refresh Canvas',true]);
 code='canvas-signed-out';const b=await start('run-wait2');await engine.execute(b.id);r=await store.get(b.id);assert.deepEqual([r.state,r.progress,r.needsYou.action],['needs-you','Canvas signed you out','Refresh Canvas']);
});

test('after Open chat, coming back to Canvas looks at the chat once; a click the worker cannot act on says why',async()=>{
 const Band=require('../extension/study-band.js'),UI=require('../extension/study-ui.js'),{dom,storage,descendants}=require('./study-fixture.cjs');
 const d=dom(),host=new d.Element('div'),sent=[],doc=d.document,heard=new Map();doc.addEventListener=(name,fn)=>heard.set(name,fn);doc.removeEventListener=()=>{};let reply={ok:true};const env={document:doc,chrome:{runtime:{sendMessage:async m=>{if(m.op!=='subscribe')sent.push(m);return reply;},onMessage:{addListener(){},removeListener(){}}},storage:{local:storage()}},matchMedia:()=>({matches:false})};
 const view=Band.renderBand(host,{},{env,scope:'https://canvas.test|7',store:UI.createStore(env),timeZone:'UTC',now:()=>0,onProgress:()=>{},onPrepare:async()=>null});await view.loaded;
 const button=descendants(host).find(n=>String(n.className||'').includes('ch-prepare-action'));
 view.prepare({id:'run-1',state:'needs-you',revision:1,entry:'band',needsYou:{reason:'Review the chat composer',action:'Review draft',at:Date.now()}});
 button.fire('click');await new Promise(r=>setImmediate(r));assert.deepEqual(sent.map(m=>m.op),['open']);
 doc.visibilityState='visible';const back=()=>heard.get('visibilitychange')();back();await new Promise(r=>setImmediate(r));
 assert.deepEqual(sent.map(m=>[m.op,m.look===true]),[['open',false],['resume',true]],'one look on return');
 back();await new Promise(r=>setImmediate(r));assert.equal(sent.length,2,'once per click');
 reply={ok:false,error:'Open the chat from your AI\'s site.'};button.fire('click');await new Promise(r=>setImmediate(r));
 assert.match(descendants(host).find(n=>String(n.className||'').includes('ch-prepare-status')).textContent,/Open the chat from your AI's site\./);
});
