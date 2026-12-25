'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {randomUUID}=require('node:crypto');
const panelFile=path.join(__dirname,'../extension/ai-panel.js');
const api=()=>require(panelFile);
const scope=(key='assignment-a',active='a')=>({scopeKey:key,active:active?{id:active,title:'Assignment '+active,courseId:'c1'}:null,courseId:'c1',courses:[{id:'c1',name:'Biology'}],sources:[{id:'a',title:'Instructions A',kind:'assignment',courseId:'c1',loaded:true},{id:'b',title:'Reading B',kind:'page',courseId:'c1',loaded:false}],demo:false,theme:'light',motion:'standard'});
const tick=()=>new Promise(resolve=>setImmediate(resolve));
function deferred(){let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b;});return {promise,resolve,reject};}
function fixture(overrides={}){
 const calls=[];let connected=false;
 const transport={available:true,preview:false,abort(){},request(action,data={},options={}){
  const id=options.id||randomUUID();calls.push({action,...data,id});
  const promise=Promise.resolve().then(()=>{
   if(overrides[action])return overrides[action](data,options,id);
   if(action==='collect')return {scopeKey:'assignment-a',text:data.ids.length?'Selected reference':'',included:data.ids.map(id=>({id,title:id})),omitted:[]};
   if(action==='native'){
    if(data.op==='authenticate')connected=true;
    if(data.op==='signout')connected=false;
    if(data.op==='models')return {models:[{slug:'actual-model',display_name:'Actual model',visibility:'list'}]};
    if(data.op==='chat')return {text:'A real result from the test transport'};
    return {connected};
   }
   if(action==='web')return {status:data.op==='inject'?'injected':'opened',message:'Ready'};
   if(action==='catalog')return scope();
  });promise.id=id;return promise;
 }};
 const permissions={request:()=>Promise.resolve(true),contains:()=>Promise.resolve(true)};
 const controller=api().createController({transport,permissions,clipboard:{writeText:async()=>{}},onChange(){},env:{crypto:{randomUUID},btoa:value=>Buffer.from(value,'binary').toString('base64')}});
 controller.setCatalog(scope());return {controller,calls,transport,permissions};
}

test('a metadata-only catalog refresh during the first collection does not cancel Send',async()=>{
 const pending=deferred();const {controller:c,calls}=fixture({collect:()=>pending.promise});
 c.setDraft('Explain the reading');const first=c.inject();await tick();
 const refreshed=scope();refreshed.sources[0].title='Fresh assignment title';refreshed.sources[0].loaded=true;
 c.setCatalog(refreshed);
 pending.resolve({scopeKey:'assignment-a',text:'Fresh instructions',included:[{id:'a',title:'Fresh assignment title'}],omitted:[]});
 assert.equal(await first,true);assert.equal(calls.filter(x=>x.op==='inject').length,1);assert.equal(c.state.busy,'');
});

test('selection changes within a catalog scope still cancel pending Send',async()=>{
 const pending=deferred();const {controller:c,calls}=fixture({collect:()=>pending.promise});c.setDraft('Question');
 const first=c.inject();await tick();c.setCatalog({...scope(),selectedIds:['b']});
 pending.resolve({scopeKey:'assignment-a',text:'Old selection',included:[{id:'a',title:'a'}],omitted:[]});
 assert.equal(await first,false);assert.equal(calls.filter(x=>x.op==='inject').length,0);
});

test('assignment PDF inclusion is on by default, scoped to its selected parent, and can be disabled',async()=>{
 const {controller:c,calls}=fixture({collect:()=>({scopeKey:'assignment-a',text:'Instructions and PDF text',included:[{id:'a',title:'a'},{id:'file:c1:9',title:'Reading.pdf',kind:'file',courseId:'c1',attachmentOf:'a',mime:'application/pdf'}],omitted:[]})});
 c.setDraft('Explain');assert.equal(await c.inject(),true);assert.equal(calls.find(x=>x.action==='collect').includeAssignmentPdfs,true);
 c.setAssignmentPdfs(false);await c.inject();assert.equal(calls.filter(x=>x.action==='collect').at(-1).includeAssignmentPdfs,false);
 assert.equal(calls.filter(x=>x.op==='inject').length,1);assert.match(c.state.error,/unselected|unexpected/i);
});

test('PDF attachment provenance cannot admit a file from another course or a non-assignment parent',async()=>{
 for(const source of [{kind:'file',courseId:'c2',attachmentOf:'a',mime:'application/pdf'},{kind:'page',courseId:'c1',attachmentOf:'a',mime:'application/pdf'},{kind:'file',courseId:'c1',attachmentOf:'b',mime:'application/pdf'}]){
  const {controller:c,calls}=fixture({collect:()=>({scopeKey:'assignment-a',text:'Unexpected text',included:[{id:'a'},{id:'foreign',...source}],omitted:[]})});
  c.setDraft('Question');await c.inject();assert.equal(calls.filter(x=>x.op==='inject').length,0);
 }
});

test('Enter sends, Shift+Enter adds a line, and composition or repeated keys never send',()=>{
 const shouldSend=api().shouldSendKey;
 assert.equal(shouldSend({key:'Enter'}),true);assert.equal(shouldSend({key:'Enter',ctrlKey:true}),true);
 for(const event of [{key:'Enter',shiftKey:true},{key:'Enter',isComposing:true},{key:'Enter',keyCode:229},{key:'Enter',repeat:true},{key:'x'}])assert.equal(shouldSend(event),false);
});

test('panel ships as an external-script extension page with no persistence or HTML sinks',()=>{
 const js=fs.readFileSync(panelFile,'utf8');const html=fs.readFileSync(path.join(__dirname,'../extension/ai-panel.html'),'utf8');
 assert.match(html,/src="ai-panel\.js"/);assert.match(html,/src="ai-providers\.js"/);
 assert.doesNotMatch(js,/\.(?:innerHTML|outerHTML|insertAdjacentHTML|localStorage|sessionStorage|indexedDB)\b|chrome\.storage|eval\(/);
 assert.doesNotMatch(html,/<script[^>]*>\s*[^\s<]|\son\w+=/i);
});
test('only explicitly opened assignment is preselected; same scope preserves choices',()=>{
 const {controller:c}=fixture();assert.deepEqual([...c.state.selected],['a']);
 c.setSelection('a',false);c.setSelection('b',true);c.setCatalog(scope());assert.deepEqual([...c.state.selected],['b']);
 c.setCatalog(scope('home',null));assert.equal(c.state.selected.size,0);
});
test('scope changes erase former conversation and attachments while preserving an unsent draft',()=>{
 const {controller:c}=fixture();c.setDraft('My draft');c.state.history.push({role:'assistant',content:'Old assignment'});c.state.messages.push({role:'user',content:'old context'});c.state.pdfs.push({id:'p',text:'private',courseId:'c1'});
 c.setCatalog(scope('assignment-b','b'));assert.deepEqual([...c.state.selected],['b']);assert.equal(c.state.history.length,0);assert.equal(c.state.messages.length,0);assert.equal(c.state.pdfs.length,0);assert.equal(c.state.draft,'My draft');assert.equal(c.state.context,null);
});
test('omissions stop sharing until reviewed; changed omissions require another review',async()=>{
 let issue='Unreadable PDF';const {controller:c,calls}=fixture({collect:()=>({scopeKey:'assignment-a',text:'Available text',included:[{id:'a',title:'a'}],omitted:[{title:'Linked PDF',reason:issue}]})});
 c.setDraft('Explain');await c.inject();assert.equal(calls.filter(x=>x.op==='inject').length,0);assert.equal(c.state.draft,'Explain');assert.ok(c.state.context.issues.length);
 c.acceptIssues(true);issue='New unavailable source';await c.inject();assert.equal(calls.filter(x=>x.op==='inject').length,0);
 c.acceptIssues(true);await c.inject();assert.equal(calls.filter(x=>x.op==='inject').length,1);
});
test('a scope switch while collect is pending prevents injection and sending',async()=>{
 const pending=deferred();const {controller:c,calls}=fixture({collect:()=>pending.promise});c.setDraft('Draft');const work=c.inject();await tick();c.setCatalog(scope('other','b'));pending.resolve({scopeKey:'assignment-a',text:'Old context',included:[],omitted:[]});await work;
 assert.equal(calls.filter(x=>x.op==='inject').length,0);assert.equal(c.state.context,null);assert.equal(c.state.draft,'Draft');
});
test('collect returning another scope fails closed',async()=>{
 const {controller:c,calls}=fixture({collect:()=>({scopeKey:'wrong',text:'Wrong account',included:[],omitted:[]})});c.setDraft('Question');await c.inject();assert.equal(calls.filter(x=>x.op==='inject').length,0);assert.match(c.state.error,/changed|scope/i);
});
test('inject all is limited to the active assignment and its direct links',async()=>{
 const {controller:c,calls}=fixture();c.setSelection('b',true);c.setAll(true);await c.inject();const collect=calls.find(x=>x.action==='collect');assert.equal(collect.all,true);assert.deepEqual(collect.ids,['a']);
 c.setCatalog(scope('home',null));c.setAll(true);assert.equal(c.state.all,false);
});
test('failed injection preserves the composed text and draft for explicit copy/open fallback',async()=>{
 const {controller:c,calls}=fixture({web:()=>({status:'no-editor',message:'Open a conversation first'})});c.setDraft('Keep my question');await c.inject();assert.match(c.state.fallback,/Keep my question/);assert.match(c.state.fallback,/Selected reference/);assert.equal(c.state.draft,'Keep my question');assert.equal(calls.filter(x=>x.op==='inject').length,1);assert.equal(calls.some(x=>x.action==='native'),false);
});
test('empty home selection allows prompt-only chat without added hidden context',async()=>{
 const {controller:c,calls}=fixture({collect:()=>({scopeKey:'home',text:'',included:[],omitted:[]})});c.setCatalog(scope('home',null));c.setDraft('Hello');await c.inject();const chat=calls.find(x=>x.op==='inject');assert.equal(chat.text,'Hello\n\nLevel: high school');
});
test('PDF size is checked before reading bytes; warnings and text stay in memory',async()=>{
 const {controller:c,calls}=fixture({pdf:()=>({text:'Local PDF text',pages:1,totalPages:3,truncated:true,warnings:['Two pages omitted']})});let reads=0;
 await c.attach({name:'large.pdf',size:2*1024*1024+1,arrayBuffer(){reads++;throw Error('Must not read');}});assert.equal(reads,0);assert.equal(calls.filter(x=>x.action==='pdf').length,0);assert.match(c.state.error,/2 MiB/);
 await c.attach({name:'notes.pdf',size:5,arrayBuffer:async()=>Buffer.from('%PDF-')});assert.equal(c.state.pdfs.length,1);await c.preview();assert.match(c.state.context.text,/Local PDF text/);assert.ok(c.state.context.issues.some(x=>/pages|truncat/i.test(x.reason)));
});
test('oversized context is explicitly truncated and must be reviewed; oversized prompt is rejected',async()=>{
 const {controller:c,calls}=fixture({collect:()=>({scopeKey:'assignment-a',text:'x'.repeat(500100),included:[{id:'a',title:'a'}],omitted:[]})});await c.preview();assert.ok(c.state.context.text.length<=500000);assert.ok(c.state.context.issues.some(x=>/truncat|limit/i.test(x.reason)));
 c.setDraft('x'.repeat(20001));await c.inject();assert.equal(calls.filter(x=>x.op==='inject').length,0);assert.match(c.state.error,/20,000|20000/);
});
test('artificial preview cannot authenticate, inject or fabricate an answer',async()=>{
 const {controller:c,calls}=fixture();c.setCatalog({...scope(),demo:true});c.setDraft('Test');await c.inject();assert.equal(calls.filter(x=>x.action==='native'||x.action==='web').length,0);assert.match(c.state.error,/preview/i);
});

function transportEnv({extension=true,host='localhost'}={}){
 const listeners=new Map(),sent=[],messages=[],disconnects=[];const parent={postMessage:(...args)=>sent.push(args)};
 const port={postMessage:request=>sent.push(request),onMessage:{addListener:cb=>messages.push(cb),removeListener(){}},onDisconnect:{addListener:cb=>disconnects.push(cb),removeListener(){}},disconnect(){}};
 const env={location:{origin:`http://${host}:5173`,hostname:host,protocol:'http:'},parent,crypto:{randomUUID},setTimeout,clearTimeout,addEventListener:(name,cb)=>listeners.set(name,cb),removeEventListener:(name)=>listeners.delete(name)};
 if(extension)env.chrome={runtime:{id:'extension-id',connect:options=>{assert.equal(options.name,'ch-ai-panel');return port;}}};
 return {env,sent,listeners,messages,disconnects};
}
test('production uses only runtime port, handles deltas, and rejects all pending work on disconnect',async()=>{
 const e=transportEnv();const deltas=[];const t=api().createTransport(e.env);assert.equal(e.listeners.has('message'),false);const request=t.request('native',{op:'chat'},{onDelta:text=>deltas.push(text)});const id=e.sent[0].id;
 e.messages[0]({id,kind:'delta',text:'hello'});e.messages[0]({id,ok:true,result:{text:'hello'}});assert.deepEqual(await request,{text:'hello'});assert.deepEqual(deltas,['hello']);
 const second=t.request('catalog');const rejected=assert.rejects(second,/Reconnect/i);e.disconnects[0]();await rejected;assert.equal(e.sent.length,2);t.dispose();
});
test('localhost preview rejects another origin and non-parent messages',async()=>{
 const e=transportEnv({extension:false});const t=api().createTransport(e.env);const p=t.request('catalog');const request=e.sent[0][0].request;const receive=e.listeners.get('message');let resolved=false;p.then(()=>{resolved=true;});
 receive({source:{},origin:e.env.location.origin,data:{type:'ch-ai-reply',reply:{id:request.id,ok:true,result:'evil'}}});
 receive({source:e.env.parent,origin:'https://evil.test',data:{type:'ch-ai-reply',reply:{id:request.id,ok:true,result:'evil'}}});await tick();assert.equal(resolved,false);
 receive({source:e.env.parent,origin:e.env.location.origin,data:{type:'ch-ai-reply',reply:{id:request.id,ok:true,result:'safe'}}});assert.equal(await p,'safe');assert.equal(e.sent[0][1],e.env.location.origin);t.dispose();
});
test('ordinary websites cannot use the preview transport',async()=>{
 const e=transportEnv({extension:false,host:'example.com'});const t=api().createTransport(e.env);assert.equal(t.available,false);await assert.rejects(t.request('catalog'),/unavailable|extension/i);assert.equal(e.listeners.has('message'),false);t.dispose();
});

test('unrequested sources returned by collect never reach a provider',async()=>{
 const {controller:c,calls}=fixture({collect:()=>({scopeKey:'assignment-a',text:'Hidden source',included:[{id:'a',title:'a'},{id:'secret',title:'secret'}],omitted:[]})});c.setDraft('Explain');await c.inject();assert.equal(calls.filter(x=>x.op==='inject').length,0);assert.match(c.state.error,/unselected|unexpected/i);
 const home=fixture({collect:()=>({scopeKey:'home',text:'Stale home context',included:[],omitted:[]})});home.controller.setCatalog(scope('home',null));home.controller.setDraft('Hello');await home.controller.inject();assert.equal(home.calls.filter(x=>x.op==='inject').length,0);
});
test('closing during context collection prevents later sharing and closes immediately',async()=>{
 const pending=deferred();const {controller:c,calls}=fixture({collect:()=>pending.promise});c.setDraft('Draft');const injecting=c.inject();await tick();await c.close();assert.ok(calls.some(x=>x.action==='close'));pending.resolve({scopeKey:'assignment-a',text:'context',included:[{id:'a',title:'a'}],omitted:[]});await injecting;assert.equal(calls.filter(x=>x.op==='inject').length,0);assert.equal(c.state.draft,'Draft');
});

test('Inject requests only the chosen website permission directly from the click, then collects and opens',async()=>{
 const {controller:c,calls,permissions}=fixture();let permission;
 permissions.request=value=>{permission=value;assert.equal(calls.length,0);return Promise.resolve(true);};
 c.setProvider('claude');calls.length=0;c.setDraft('Explain this');const promise=c.inject();
 assert.deepEqual(permission,{permissions:['scripting'],origins:['https://claude.ai/*']});
 await promise;const request=calls.find(x=>x.op==='inject');assert.equal(request.provider,'claude');assert.ok(request.text.startsWith('Explain this'));assert.ok(request.text.includes('Selected reference'));
 assert.equal(calls.some(x=>x.action==='native'),false);
});
test('denied website permission preserves question and does not collect or open any tab',async()=>{
 const {controller:c,calls,permissions}=fixture();permissions.request=()=>Promise.resolve(false);c.setDraft('Keep my question');
 assert.equal(await c.inject(),false);assert.equal(c.state.draft,'Keep my question');assert.equal(calls.length,0);
});
test('main Canvas selection is authoritative and the panel has no source picker or connected account route',()=>{
 const {controller:c}=fixture();c.setCatalog({...scope(),selectedIds:['b']});assert.deepEqual([...c.state.selected],['b']);
 c.setCatalog({...scope(),selectedIds:[]});assert.equal(c.state.selected.size,0);
 const html=fs.readFileSync(path.join(__dirname,'../extension/ai-panel.html'),'utf8');
 assert.doesNotMatch(html,/id="(?:sources|source-fieldset|course|route-connected|connection-info)"/);
 assert.equal(c.connect,undefined);assert.equal(c.send,undefined);
});

test('a recovered catalog unlocks repeated injection and retains question and selection',async()=>{
 const {controller:c,calls}=fixture();c.setDraft('First question');await c.inject();assert.equal(c.state.busy,'');
 c.disconnected('Reconnecting');assert.equal(c.state.online,false);c.setCatalog(scope());assert.equal(c.state.online,true);
 assert.equal(c.state.draft,'First question');assert.deepEqual([...c.state.selected],['a']);assert.equal(c.state.error,'');
 c.setDraft('Second question');await c.inject();assert.equal(calls.filter(x=>x.op==='inject').length,2);assert.equal(c.state.busy,'');
 c.setProvider('claude');await c.inject();assert.equal(calls.filter(x=>x.op==='inject').at(-1).provider,'claude');
});
test('automatic send is optional and follows only the explicit injection click',async()=>{
 const {controller:c,calls}=fixture();c.setDraft('Question');await c.inject();assert.equal(calls.find(x=>x.op==='inject').autoSend,false);
 c.setAutoSend(true);assert.equal(calls.filter(x=>x.op==='inject').length,1);await c.inject();assert.equal(calls.filter(x=>x.op==='inject').at(-1).autoSend,true);
 c.setAutoSend(false);await c.inject();assert.equal(calls.filter(x=>x.op==='inject').at(-1).autoSend,false);
});
test('transport reconnects after a dropped port without replaying the interrupted request',async()=>{
 const e=transportEnv(),timers=new Map();let next=0,connects=0;
 e.env.setTimeout=f=>{const id=++next;timers.set(id,f);return id;};e.env.clearTimeout=id=>timers.delete(id);
 const original=e.env.chrome.runtime.connect;e.env.chrome.runtime.connect=o=>{connects++;return original(o);};
 let recovered=0;const t=api().createTransport(e.env,{connect:()=>recovered++});
 const request=t.request('web',{op:'inject',text:'Never replay'});const rejected=assert.rejects(request,/Reconnect/i);
 e.disconnects[0]();await rejected;assert.equal(t.available,false);assert.equal(e.sent.length,1);
 const retry=[...timers.values()][0];timers.clear();retry();assert.equal(t.available,true);assert.equal(connects,2);assert.equal(recovered,2);assert.equal(e.sent.length,1);
 const fresh=t.request('catalog');e.messages.at(-1)({id:e.sent.at(-1).id,ok:true,result:scope()});assert.equal((await fresh).scopeKey,'assignment-a');
 t.dispose();assert.equal(timers.size,0);
});

test('saved automatic-send preference is restored without storing any draft text',async()=>{
 const {controller:c,calls}=fixture();c.setCatalog({...scope(),autoSend:true});assert.equal(c.state.autoSend,true);
 c.setAutoSend(false);const pref=calls.find(x=>x.action==='preference');assert.equal(pref.autoSend,false);assert.equal(pref.text,undefined);
 c.setCatalog({...scope(),autoSend:true});assert.equal(c.state.autoSend,false,'late metadata cannot undo a newer choice');
});

const practiceSelection={origin:'https://school.instructure.com',accountId:'7',fileId:'42',name:'Chemistry.pdf',text:'Compare the rates of diffusion.',page:1,endPage:3};
function pdfPanelFixture(intent,metadata={}){
 const handoff=require('../extension/ai-source.js').createPdfHandoff({...practiceSelection,intent});
 const catalog={...handoff.summary(),...metadata};
 const f=fixture({collect:data=>handoff.collect(data),catalog:async()=>({...await handoff.catalog(),...metadata})});f.controller.setCatalog(catalog);return {...f,handoff,catalog};
}
for(const intent of ['practice','reading'])for(const autoSend of [false,true])test('PDF '+intent+' receipt/reconnect only prepare context; explicit Send honors autoSend='+autoSend,async t=>{
 const real=Date.now,at=real();Date.now=()=>at;t.after(()=>{Date.now=real;});// (the message names the minute)
 const {controller:c,calls,catalog,handoff}=pdfPanelFixture(intent,{autoSend});await tick();assert.equal(c.state.mode,intent);assert.equal(c.state.draft,'');
 assert.equal(calls.some(r=>r.action==='web'||r.action==='native'),false);assert.equal(c.state.autoSend,autoSend);
 c.disconnected('Reconnecting');await c.initialize();await tick();assert.equal(c.state.mode,intent);assert.equal(calls.some(r=>r.action==='web'),false);
 assert.equal(await c.inject(),true);const context=await handoff.collect({ids:catalog.selectedIds}),expected=require('../extension/study-prompts.js').build(intent,{level:'high school',course:'',item:'',due:'',sources:context.sources});
 const sent=calls.find(r=>r.op==='inject');assert.equal(sent.text,expected);assert.equal(sent.autoSend,autoSend);assert.equal(sent.scopeKey,catalog.scopeKey);
});
test('a minute that passes while the student reads the prepared message asks for no second look; a changed text still does',async t=>{
 const real=Date.now,at=Date.UTC(2026,9,20,15,4,50);let ahead=0;Date.now=()=>at+ahead;t.after(()=>{Date.now=real;});
 for(const intent of ['practice','reading']){
  ahead=0;const {controller:c,calls}=pdfPanelFixture(intent);await tick();const shown=c.state.context.message,clock=/^Current time: .*$/m;assert.match(shown,clock);
  ahead=61000;assert.equal(await c.inject(),true,intent);const sent=calls.find(r=>r.op==='inject').text;
  assert.notEqual(sent.match(clock)[0],shown.match(clock)[0],'it carries the time it is sent');assert.equal(sent.replace(clock,''),shown.replace(clock,''));
 }
 const {controller:c,calls}=pdfPanelFixture('practice');await tick();c.state.context.message+='\nOne more line';
 assert.equal(await c.inject(),false);assert.match(c.state.notice,/The message changed/);assert.equal(calls.some(r=>r.op==='inject'),false);
});
test('ordinary PDF Ask keeps a student question through refresh and reconnect',async()=>{
 const {controller:c,calls,catalog}=pdfPanelFixture(undefined);assert.equal(c.state.mode,'ask');assert.equal(c.state.draft,'');c.setDraft('Explain the diffusion example.');c.setCatalog({...catalog});c.disconnected('Reconnecting');await c.initialize();assert.equal(c.state.draft,'Explain the diffusion example.');assert.equal(calls.some(r=>r.action==='web'||r.action==='native'),false);
});
test('a new Canvas selection resumes automatic aid choice and ignores obsolete practice options',async()=>{
 const {controller:c}=fixture({collect:()=>({scopeKey:'assignment-a',text:'Text',included:[{id:'a',title:'A'}],sources:[{id:'a',label:'A',text:'Text'}],omitted:[]})});await c.setMode('practice');
 c.setCatalog({...scope('different-selection'),selectedIds:['b'],count:5,kind:'explain'});assert.equal(c.state.mode,'reading');assert.equal(c.state.draft,'');await tick();
});
test('in a scene drawn with straight lines the AI page is drawn so too: the tool sends the word with the colours, and the page keeps it only while they are worn',()=>{
 const panel=fs.readFileSync(panelFile,'utf8'),source=fs.readFileSync(path.join(__dirname,'../extension/ai-source.js'),'utf8'),css=fs.readFileSync(path.join(__dirname,'../extension/ai-panel.css'),'utf8');
 const part=(text,a,b)=>{const i=text.indexOf(a),j=text.indexOf(b,i);assert.ok(i>0&&j>i,a);return text.slice(i,j);};
 // the page: ai-panel.js wearLook
 const wear=new Function(part(panel,"const LOOK=['paper'",'const agentSettings=')+';return wearLook;')();
 const page={dataset:{},style:{set:{},setProperty(key,value){this.set[key]=value;},removeProperty(key){delete this.set[key];}}},look={paper:'#1a150d',surface:'#221b11',soft:'#2a2215',ink:'#f6eedb',muted:'#dbd2bd',line:'#695430',accent:'#e9b246'};
 wear(page,{look:{...look,shape:'square'}});assert.deepEqual({...page.dataset},{theme:'dark',shape:'square'});assert.equal(page.style.set['--accent'],'#e9b246');assert.equal(page.style.set['--accent-ink'],'#141413');
 wear(page,{look});assert.deepEqual({...page.dataset},{theme:'dark'});
 wear(page,{look:{...look,shape:'square'}});wear(page,{theme:'light'});assert.deepEqual({...page.dataset},{theme:'light'});assert.deepEqual(page.style.set,{});
 wear(page,{look:{...look,ink:'#2a2215',shape:'square'}});assert.equal('shape' in page.dataset,false,'colours that cannot be read are not worn, nor is their shape');
 // the tool: ai-source.js pageLook
 const sent=shape=>{
  const pen={px:[0,0,0],clearRect(){},fillRect(){const m=/^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(this.fillStyle);if(m)this.px=m.slice(1).map(x=>parseInt(x,16));},getImageData(){return {data:[...this.px,255]};}};
  const names={'--rd-surface':'#221b11','--rd-ink':'#f6eedb','--rd-muted':'#dbd2bd','--rd-line-strong':'#695430','--rd-accent':'#e9b246','--rd-nav-shape':shape};
  const root={document:{createElement:()=>({getContext:()=>pen})},getComputedStyle:()=>({backgroundColor:'#1a150d',getPropertyValue:name=>names[name]||''})},container={closest:s=>s==='.rd'?{hasAttribute:name=>name==='data-theme-kit'}:null};
  return new Function('root','container','pdfHandoff',part(source,"let lookRaw='',",'const withPrefill=')+';return pageLook();')(root,container,null);};
 assert.deepEqual(sent(' square'),{...look,soft:sent('').soft,shape:'square'});assert.equal('shape' in sent(''),false);
 assert.match(css,/\n:root\[data-shape=square\] \*:not\(\.connection-dot,\.ch-study-src\)\{border-radius:0!important/);
});

test('the "···" menu closes on Escape and on a press beside it, and stays for a press inside it',()=>{
 const source=require('node:fs').readFileSync(require('node:path').join(__dirname,'../extension/ai-panel.js'),'utf8'),at=source.indexOf("const more=document.querySelector?.('.composer-toolbar .more-menu');"),end=source.indexOf('\n    }\n',at);
 assert.ok(at>0&&end>at);
 const on={},inside={},summary={focused:0,focus(){this.focused++;}},menu={open:true,contains:node=>node===inside,querySelector:()=>summary};
 new Function('document',source.slice(at,end)+'\n}')({querySelector:selector=>selector==='.composer-toolbar .more-menu'?menu:null,addEventListener:(type,fn)=>{on[type]=fn;}});
 on.pointerdown({target:inside});assert.equal(menu.open,true);
 on.pointerdown({target:{}});assert.equal(menu.open,false);
 let stopped=0;const key=(name)=>on.keydown({key:name,preventDefault(){stopped++;}});
 key('Escape');assert.equal(stopped,0,'shut: Escape is the page\'s own');
 menu.open=true;key('a');assert.equal(menu.open,true);key('Escape');assert.equal(menu.open,false);assert.equal(stopped,1);assert.equal(summary.focused,1,'back on its button');
});
