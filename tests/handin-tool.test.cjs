'use strict';
// Hand in at the tool (handin-tool.js): work handed in through an outside tool is tagged where it is listed, and has the
// local Mark done; Canvas's own tools (New Quizzes) and work with a Canvas dropbox are left alone.
const {test:nodeTest}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
// (the whole run shares one process: what a test here puts on the page's globals is put back when it ends)
const test=(name,fn)=>nodeTest(name,async t=>{const had=Object.getOwnPropertyDescriptors(globalThis);
 try{return await fn(t);}finally{for(const k of Object.keys(had))if(!Object.hasOwn(globalThis,k))Object.defineProperty(globalThis,k,had[k]);for(const k of Object.getOwnPropertyNames(globalThis)){const now=Object.getOwnPropertyDescriptor(globalThis,k);if(!now.configurable)continue;if(!had[k])delete globalThis[k];else if(now.value!==had[k].value||now.get!==had[k].get)Object.defineProperty(globalThis,k,had[k]);}}});
const ext=file=>path.join(__dirname,'..','extension',file),read=file=>fs.readFileSync(ext(file),'utf8');
const H=require('../extension/handin-tool.js'),Core=require('../extension/core.js');
const raw=(id,url,{types=['external_tool'],sub={workflow_state:'unsubmitted'},name='Problem set 4',due='2026-10-18T03:59:00Z',extra={}}={})=>({id,course_id:'10',name,due_at:due,points_possible:10,submission_types:types,...(url===undefined?{}:{external_tool_tag_attributes:{url,new_tab:false}}),html_url:'https://canvas.example.edu/courses/10/assignments/'+id,published:true,submission:{id:'s'+id,assignment_id:id,user_id:'1',...sub},...extra});
const item=(...args)=>Core.normalizeAssignment(raw(...args),{id:'10',name:'Chemistry'});
const E=v=>String(v??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const action=(name,label,extra='',cls='rd-button')=>`<button type="button" class="${cls}" data-rd-action="${name}" ${extra}>${label}</button>`;

test('detection: an outside tool by its link\'s host; Canvas\'s own tools, quizzes, mixed types, personal work and odd hosts are not tagged',()=>{
 assert.deepEqual(H.detect(item('1','https://www.gradescope.com/courses/5/assignments/9')),{host:'gradescope.com',name:'Gradescope'});
 assert.deepEqual(H.detect(item('2','https://connect.mheducation.com/lti/launch')),{host:'connect.mheducation.com',name:'McGraw Hill'});
 assert.deepEqual(H.detect(item('3','https://labs.example.org/launch?x=1')),{host:'labs.example.org',name:''},'an unknown tool is still a tool');
 assert.ok(H.detect({...item('4','https://www.webassign.net/x'),submissionTypes:['basic_lti_launch']}),'an LTI launch counts');
 assert.equal(H.detect(item('5','https://school.quiz-lti-iad-prod.instructure.com/lti/launch')),null,'New Quizzes are handed in inside Canvas');
 assert.equal(H.detect(item('6','https://school.instructure.com/courses/10/external_tools/retrieve')),null,'the school\'s Canvas itself');
 assert.equal(H.detect(item('7','https://media.instructuremedia.com/lti')),null,'Canvas Studio');
 assert.equal(H.detect(item('8','https://www.gradescope.com/x',{types:['external_tool','online_upload']})),null,'a Canvas dropbox beside it: handed in in Canvas');
 assert.equal(H.detect(item('9','https://www.gradescope.com/x',{types:['online_upload']})),null);
 assert.equal(H.detect(item('10','https://www.gradescope.com/x',{types:[]})),null);
 assert.equal(H.detect(item('11','http://www.gradescope.com/x')),null,'no https, no host');
 assert.equal(H.detect(item('12',undefined)),null,'no link, no tag');
 assert.equal(H.detect(item('13','javascript:alert(1)')),null);
 assert.equal(H.detect(item('14','https://www.gradescope.com/x',{extra:{quiz_id:'77'}})),null,'a quiz is never tagged');
 assert.equal(H.detect({...item('15','https://www.gradescope.com/x'),personal:true}),null);
 assert.equal(H.detect({...item('16','https://www.gradescope.com/x'),id:'local-16'}),null);
 assert.equal(H.detect(item('18','https://www.gradescope.com/x',{extra:{locked_for_user:true}})),null,'locked: what a teacher holds back is not named');
 assert.equal(H.detect({id:'17',submissionTypes:['external_tool'],externalTool:'ev"il.com<script>'}),null,'a host that is no host');
 assert.equal(H.detect(null),null);assert.equal(H.detect('x'),null);
 assert.equal(H.toolName('api.gradescope.com'),'Gradescope');assert.equal(H.toolName('notgradescope.com'),'');assert.equal(H.toolName('gradescope.com.evil.net'),'');
});

test('status: Canvas counts it (handed in and reported back, graded, excused); marked here; open while missing or asked to redo',()=>{
 const url='https://www.gradescope.com/x';
 assert.equal(H.status(item('1',url),{}),'open');
 assert.equal(H.status(item('1',url),{checkedOff:true}),'marked');
 assert.equal(H.status(item('1',url),{checkedOff:false}),'open');
 assert.equal(H.status(item('1',url,{sub:{workflow_state:'submitted'}}),{}),'canvas');
 assert.equal(H.status(item('1',url,{sub:{workflow_state:'graded',score:9}}),{checkedOff:true}),'canvas');
 assert.equal(H.status(item('1',url,{sub:{workflow_state:'unsubmitted',excused:true}}),{}),'canvas');
 assert.equal(H.status(item('1',url,{sub:{workflow_state:'unsubmitted',missing:true}}),{}),'open','missing in Canvas, handed in at the tool: Mark done');
 assert.equal(H.status(item('1',url,{sub:{workflow_state:'graded',redo_request:true}}),{}),'open');
 assert.equal(H.status(item('1',undefined),{}),'','not tool work');
});

test('the tag and Mark done: drawn, named, escaped; Mark done only while open; the Planner\'s tag is short; nothing while the feature is off',()=>{
 const open=item('31','https://www.gradescope.com/x',{name:'Lab <img src=x onerror=alert(1)>'}),h={E,action,local:{},complete:Core.isComplete};
 const html=H.row(open,h);
 assert.match(html,/^<span class="rd-handin"><span class="rd-handin-tag" data-place="row" data-done="false"><svg class="rd-handin-glyph"[^>]*aria-hidden="true"/);
 assert.match(html,/<span>Hand in at Gradescope<\/span><\/span><button type="button" class="rd-handin-done" data-rd-action="check-off" data-id="31" aria-label="Mark done: Lab &#60;img src=x onerror=alert\(1\)&#62;"><svg class="rd-handin-tick"[^]*<span>Mark done<\/span><\/button><\/span>$/);
 assert.doesNotMatch(html,/<img/);
 assert.doesNotMatch(html,/title=|data-tip|tooltip/,'no tooltips');
 assert.equal(H.markDone(open,{...h,local:{31:{checkedOff:true}}}),'','marked: the row\'s own Undo stands for it');
 assert.equal(H.markDone(item('32','https://www.gradescope.com/x',{sub:{workflow_state:'submitted'}}),h),'');
 assert.match(H.row(item('32','https://www.gradescope.com/x',{sub:{workflow_state:'submitted'}}),h),/data-done="true">[^]*<span>Handed in at Gradescope<\/span><\/span><\/span>$/,'done in Canvas: the tag alone, in the past');
 assert.match(H.row(open,{...h,local:{31:{checkedOff:true}}}),/data-done="true">[^]*<span>Handed in at Gradescope<\/span><\/span><\/span>$/,'marked here: the same');
 assert.match(H.tag(open,{E,local:{31:{checkedOff:true}},complete:Core.isComplete,place:'reader'}),/data-place="reader" data-done="true">[^]*Handed in at Gradescope/);
 assert.match(H.markDone(open,{...h,place:'reader'}),/class="rd-button rd-handin-done" data-rd-action="check-off"/);
 assert.equal(H.markDone(open,{E,local:{}}),'','no button helper, no button');
 const unknown=item('33','https://labs.example.org/a');
 assert.match(H.tag(unknown,{E}),/<span>Hand in at the tool<\/span>/);
 const c={items:[open,unknown]};
 assert.match(H.plan({id:'31'},c,{E}),/data-place="plan" data-done="false">[^]*<span class="rd-sr-only">Hand in at Gradescope<\/span><\/span>/);
 assert.match(H.plan({id:'33'},c,{E}),/<span class="rd-sr-only">Hand in at the tool<\/span><\/span>/);
 assert.equal(H.plan({id:'34'},c,{E}),'');assert.equal(H.plan({id:'31',personal:true},c,{E}),'');
 assert.equal(H.row(item('35','https://school.quiz-lti-iad-prod.instructure.com/lti/launch'),h),'');
 globalThis.ReserveFeatures={enabled:id=>id!=='dashboard'};
 try{assert.equal(H.row(open,h),'');assert.equal(H.tag(open,{E}),'');assert.equal(H.plan({id:'31'},c,{E}),'');}
 finally{delete globalThis.ReserveFeatures;}
});

test('part of the dashboard: on with it in Full, Lite and a list of one\'s own, with no switch of its own',()=>{
 const F=require('../extension/features.js');
 assert.equal(F.catalogue.some(f=>f.id==='handin-tool'),false);assert.ok(F.catalogue.find(f=>f.id==='dashboard').files.js.includes('handin-tool.js'));
 for(const prefs of [undefined,{preset:'full'},{preset:'lite'},{preset:'custom',custom:['dashboard']}])assert.ok(F.resolve(prefs).js.includes('handin-tool.js'),JSON.stringify(prefs));
 assert.ok(!F.resolve({preset:'custom',custom:['math']}).js.includes('handin-tool.js'),'no dashboard: not loaded');
 assert.ok(F.order.indexOf('handin-tool.js')>F.order.indexOf('storage.js')&&F.order.indexOf('handin-tool.js')>F.order.indexOf('api.js'));
 // no new permission, no host it may reach: the tool's site is never asked anything
 const manifest=JSON.parse(read('manifest.json')),src=read('handin-tool.js');
 assert.deepEqual(manifest.host_permissions,manifest.content_scripts[0].matches,'the school\'s Canvas only, as before');
 assert.doesNotMatch(src,/\bfetch\(|XMLHttpRequest|sendBeacon|WebSocket|chrome\.permissions|\.open\(/);
});

// ---- the dashboard: Up next, the reader -------------------------------------------------------------------------------
test('Up next: the tool\'s row carries the tag and Mark done; pressing it is the local check-off; New Quizzes and Canvas dropboxes are untouched; the reader shows both',async()=>{
 const {fixture}=require('./dashboard-heading-fixture.cjs');
 const assignments=[raw('801','https://www.gradescope.com/courses/1/assignments/2',{name:'Titration lab report'}),raw('802','https://school.quiz-lti-iad-prod.instructure.com/lti/launch',{name:'Unit quiz'}),raw('803',undefined,{types:['online_upload'],name:'Essay draft'}),raw('804','https://www.gradescope.com/x',{name:'Equilibrium worksheet',sub:{workflow_state:'submitted'}})];
 const h=fixture({assignments,initialState:{mode:'all'},setup({env,store}){store.get().tasks={};vm.runInContext(read('handin-tool.js'),env,{filename:'handin-tool.js'});}});
 for(let i=0;i<12;i++)await Promise.resolve();h.tick(25);
 const rowOf=id=>h.container.querySelector(`.rd-assignment[data-preview-id="${id}"]`);
 assert.ok(rowOf('801')&&rowOf('802')&&rowOf('803'),'the rows are there');
 assert.match(rowOf('801').querySelector('.rd-handin-tag').textContent,/Hand in at Gradescope/);
 assert.ok(rowOf('801').querySelector('[data-rd-action="check-off"][data-id="801"]'),'Mark done on the row');
 assert.equal(rowOf('802').querySelector('.rd-handin'),null,'New Quiz: nothing');
 assert.equal(rowOf('803').querySelector('.rd-handin'),null,'Canvas dropbox: nothing');
 if(rowOf('804')){assert.ok(rowOf('804').querySelector('.rd-handin-tag'));assert.equal(rowOf('804').querySelector('[data-rd-action="check-off"]'),null,'Canvas has it: no Mark done');}
 // the reader of an open one: the tag beside the facts and Mark done among its actions
 h.click('preview',{id:'801'},{pointer:false});for(let i=0;i<12;i++)await Promise.resolve();h.tick(400);
 const reader=h.container.querySelector('.rd-reader');
 assert.ok(reader,'the reader is open');
 assert.match(reader.querySelector('.rd-reader-facts .rd-handin-tag')?.textContent||'',/Hand in at Gradescope/);
 assert.ok(reader.querySelector('.rd-reader-actions [data-rd-action="check-off"][data-id="801"]'),'Mark done in the reader');
 h.click('check-off',{id:'801'},{pointer:false});
 for(let i=0;i<20;i++)await Promise.resolve();h.tick(400);for(let i=0;i<20;i++)await Promise.resolve();
 assert.equal(h.store.get().tasks['801'].checkedOff,true,'the student\'s own record, as every Mark done');
 assert.equal(h.container.querySelector('[data-rd-action="check-off"][data-id="801"]'),null,'marked: no second Mark done'); h.dashboard.destroy?.();
 assert.match(read('dashboard-view.js'),/\$\{root\.ReserveToolHandIn\?\.markDone\?\.\(item,\{E,action,local,complete,place:'reader'\}\)\|\|''\}/,'the reader\'s Mark done');
});

// ---- the Planner ------------------------------------------------------------------------------------------------------
test('the Planner\'s day: the tool\'s row carries the short tag beside its tick; other rows do not',()=>{
 const sandbox={console,Intl,Date,Math,JSON,Number,String,Object,Array,Set,Map,RegExp,Error,Promise,WeakMap,URL};sandbox.globalThis=sandbox;vm.createContext(sandbox);
 for(const file of ['site.js','core.js','personal-work.js','planner-model.js','widgets.js','planner-ui.js','handin-tool.js'])vm.runInContext(read(file),sandbox,{filename:file});
 const C=sandbox.ReserveCore,course={id:'101',name:'AP Chemistry',color:'#286452'},NOW=Date.parse('2026-11-22T15:00:00Z'),ZONE='America/New_York';
 const tool=C.normalizeAssignment({id:'901',name:'Gas laws problem set',due_at:'2026-11-23T03:59:00Z',submission_types:['external_tool'],external_tool_tag_attributes:{url:'https://www.gradescope.com/courses/1'},submission:{workflow_state:'unsubmitted'}},course);
 const other=C.normalizeAssignment({id:'902',name:'Lab notes',due_at:'2026-11-23T03:59:00Z',submission_types:['online_upload'],submission:{workflow_state:'unsubmitted'}},course);
 const h={E,dayKey:(v,tz)=>C.dayKey(v,tz),complete:C.isComplete,formatDate:(v,tz,o)=>new Intl.DateTimeFormat('en-US',{timeZone:tz,...o}).format(new Date(v))};
 const ctx={now:NOW,s:{timeZone:ZONE},local:{},courses:[course],courseMap:new Map([['101',course]]),items:[tool,other],personal:{toolbox:{}}};
 const html=sandbox.ReservePlannerUI.render(ctx,h,{});
 const rows=[...html.matchAll(/<div class="rd-plan-item"[^>]*data-plan-id="(\d+)"[^]*?<\/small>/g)].map(m=>[m[1],m[0]]);
 const toolRow=rows.find(([id])=>id==='901')?.[1],otherRow=rows.find(([id])=>id==='902')?.[1];
 assert.ok(toolRow&&otherRow,'both are on the day');
 assert.match(toolRow,/data-rd-action="check-off" data-id="901"/,'the Planner\'s own tick is the Mark done here');
 assert.match(toolRow,/<small class="rd-plan-meta"[^>]*>[^]*<span class="rd-handin"><span class="rd-handin-tag" data-place="plan" data-done="false">[^]*<span class="rd-sr-only">Hand in at Gradescope<\/span><\/span><\/span><span class="rd-plan-course">/);
 assert.doesNotMatch(otherRow,/rd-handin/);
});

// ---- the assignment's own page in Canvas ------------------------------------------------------------------------------
function fakeDoc(){
 const el=(localName)=>{const node={localName,attrs:{},children:[],parent:null,hidden:false,className:'',textContent:'',innerHTML:'',listeners:{},disabled:false,type:'',
  setAttribute(k,v){this.attrs[k]=String(v);},getAttribute(k){return this.attrs[k]??null;},addEventListener(t,fn){this.listeners[t]=fn;},
  append(...n){for(const x of n){x.parent=this;this.children.push(x);}},prepend(x){x.parent=this;this.children.unshift(x);},
  after(x){const p=this.parent,i=p.children.indexOf(this);x.parent=p;p.children.splice(i+1,0,x);},remove(){const p=this.parent;if(p)p.children.splice(p.children.indexOf(this),1);this.parent=null;},
  get firstElementChild(){return this.children[0]||null;},attachShadow(){this.shadowRoot=el('#shadow');return this.shadowRoot;}};return node;};
 const content=el('div'),doc={content,createElement:el,getElementById:id=>id==='content'?content:null,documentElement:el('html')};return doc;
}
function world({rawItem,cached=true,ids={courseId:'10',id:rawItem.id},accounts=['7','7','7','7']}={}){
 const data={tasks:{}},subs=new Set(),calls=[];let n=0;
 const client={profile:async()=>{calls.push('profile');return {id:accounts[Math.min(n++,accounts.length-1)]};},readAssignment:async(c,a,o)=>{calls.push('readAssignment:'+c+':'+a+':'+!!o?.user);return rawItem;}};
 const store={readCache:async()=>cached?{assignments:[rawItem]}:null,load:async()=>{calls.push('load');},get:()=>data,update:async fn=>{calls.push('update');fn(data);for(const s of subs)s();return data;},subscribe:fn=>{subs.add(fn);return()=>subs.delete(fn);},destroy:()=>calls.push('destroy')};
 const doc=fakeDoc(),view=H.page({doc,ids,api:()=>({createClient:()=>client}),storage:()=>({createStore:({accountId})=>{calls.push('store:'+accountId);return store;}})});
 return {view,doc,data,calls};
}
test('the assignment\'s page: the tag and Mark done at the top of its content; Mark done and back write only the student\'s own record, for the same account',async()=>{
 const w=world({rawItem:raw('1013','https://www.gradescope.com/courses/1/assignments/2',{name:'Titration lab report'})});await w.view.loading;
 const host=w.doc.content.children[0];assert.equal(host?.localName,'reserve-handin-tool');assert.equal(host.hidden,false);
 const [style,tagNode,button]=host.shadowRoot.children;assert.equal(style.localName,'style');
 assert.equal(tagNode.children[0].textContent,'Hand in at Gradescope');
 assert.equal(button.localName,'button');assert.equal(button.children[0].textContent,'Mark done');assert.equal(button.getAttribute('aria-pressed'),'false');assert.equal(button.getAttribute('aria-label'),'Mark done: Titration lab report');
 await button.listeners.click();
 assert.deepEqual(w.data.tasks['1013'],{checkedOff:true});assert.equal(button.children[0].textContent,'Marked done');assert.equal(tagNode.children[0].textContent,'Handed in at Gradescope');assert.equal(button.getAttribute('aria-pressed'),'true');
 await button.listeners.click();
 assert.deepEqual(w.data.tasks['1013'],{checkedOff:false},'pressed again: put back');assert.equal(button.children[0].textContent,'Mark done');assert.equal(tagNode.children[0].textContent,'Hand in at Gradescope');
 assert.deepEqual(w.calls.filter(x=>!['profile','update','load'].includes(x)),['store:7'],'nothing but the account record: Canvas is only read');
 assert.ok(!/<button/.test(read('handin-tool.js')),'its one button is built, not written as markup');
});
test('the assignment\'s page: another account signed in meanwhile writes nothing; New Quizzes and dropboxes get nothing; Canvas\'s record when nothing is saved; done in Canvas: the tag alone',async()=>{
 const other=world({rawItem:raw('1013','https://www.gradescope.com/x'),accounts:['7','8']});await other.view.loading;
 const button=other.doc.content.children[0].shadowRoot.children[2];await button.listeners.click();
 assert.deepEqual(other.data.tasks,{},'not written for another account');assert.equal(other.doc.content.children.length,0,'and nothing of ours is left');
 const quiz=world({rawItem:raw('1040','https://school.quiz-lti-iad-prod.instructure.com/lti/launch')});await quiz.view.loading;
 assert.equal(quiz.doc.content.children.length,0,'a New Quiz page: nothing of ours');assert.ok(quiz.calls.includes('destroy'));assert.ok(!quiz.calls.includes('load'));
 const box=world({rawItem:raw('1014',undefined,{types:['online_upload']})});await box.view.loading;assert.equal(box.doc.content.children.length,0);
 const fresh=world({rawItem:raw('1015','https://www.webassign.net/x'),cached:false});await fresh.view.loading;
 assert.ok(fresh.calls.includes('readAssignment:10:1015:true'),'Canvas\'s own record, for the verified account');assert.equal(fresh.doc.content.children[0].shadowRoot.children[1].children[0].textContent,'Hand in at WebAssign');
 const done=world({rawItem:raw('1016','https://www.gradescope.com/x',{sub:{workflow_state:'graded',score:9}})});await done.view.loading;
 const parts=done.doc.content.children[0].shadowRoot.children;assert.equal(parts[2].hidden,true,'Canvas has it: no Mark done');assert.equal(parts[1].children[0].textContent,'Handed in at Gradescope');assert.doesNotMatch(JSON.stringify(parts[1].children.map(x=>x.textContent)),/9/,'no grade shown');
 assert.deepEqual(H.pageIds({pathname:'/courses/10/assignments/1013'}),{courseId:'10',id:'1013'});
 assert.equal(H.pageIds({pathname:'/courses/10/assignments/1013/submissions/7'}),null,'its own page only');
 assert.equal(H.pageIds({pathname:'/courses/10/quizzes/5'}),null);
});

// ---- how it is drawn: whole at every height, never cut in the Planner, no stray dot in the reader, its own ink on a dark page
test('the drawings: the tag\'s paper has a middle to stretch; the Planner\'s tag is its drawing and never cut; the reader\'s tag stands under the facts; the page\'s words keep their ink',()=>{
 const src=read('handin-tool.js');
 // (the tag's paper and pen line are cut in nine from a 60 x 22 drawing: top and bottom must leave it a middle, or a tag
 //  taller than 22 px shows a seam through it, as the assignment page's 24 px tag did)
 const slices=[...src.matchAll(/^ const (?:WASH|LINE)='url\([^\n]*"\) (\d+) (\d+) (\d+) (\d+) stretch';$/gm)].map(m=>m.slice(1).map(Number));
 assert.equal(slices.length,2,'the paper and the pen line');
 for(const [top,right,bottom,left] of slices){assert.ok(top+bottom<22,'a middle row to stretch');assert.ok(left+right<60);}
 assert.match(src,new RegExp('border-width:'+slices[0].map((n,i)=>n+'px').join(' ')+';'),'drawn at the sizes it is cut at');
 const css=H.CSS;
 // the Planner: the drawing alone, its own width, never shrunk or cut, no dot before it, no name on view
 assert.match(css,/\.rd \.rd-plan-meta>\.rd-handin\{flex:none;[^}]*\}\.rd \.rd-plan-meta>\.rd-handin::before\{content:none\}/);
 assert.match(css,/\.rd \.rd-plan-meta \.rd-handin-tag\{width:34px;height:20px;/);
 assert.match(css,/\.rd \.rd-plan-meta:has\(>\.rd-handin\)\{min-width:min-content\}/,'a tagged quiet line keeps room for the due time and the drawing');
 // the words and the arrow keep their ink whatever a theme kit does to a line's spans
 assert.match(css,/\.rd \.rd-handin \.rd-handin-tag\{-webkit-text-fill-color:var\(--rd-ink\)\}\.rd \.rd-handin \.rd-handin-glyph\{color:var\(--rd-ink\)\}/);
 assert.doesNotMatch(H.plan({id:'1'},{items:[item('1','https://www.gradescope.com/x')]},{E}),/<span>|aria-hidden="true">G/,'only the drawing and the words for screen readers');
 // the reader: a line of its own where the words start, with no dot before it
 assert.match(css,/\.rd \.rd-reader-facts>\.rd-handin\{flex:0 0 calc\(100% - 18px\);margin:6px 0 0 18px\}\.rd \.rd-reader-facts>\.rd-handin::before\{content:none\}/);
 assert.match(read('refresh.css'),/\.rd-reader-facts \{ margin-left: -18px; clip-path: inset\(-4px -4px -4px 18px\); \}/,'the cut it keeps clear of');
 assert.match(read('refresh.css'),/\.rd-reader-facts > span::before \{ content: "·";/,'the dot it does without');
 // the assignment page: the tag and the button set their own ink and fill (Dark Canvas pages sets a fill on the page)
 const page=src.slice(src.indexOf('const PAGE_CSS'),src.indexOf('function page('));
 assert.match(page,/\.tag\{[^}]*color:#141413;-webkit-text-fill-color:currentcolor;/);
 assert.match(page,/\.done\{[^}]*color:#141413;-webkit-text-fill-color:currentcolor;/);
 // clay only while pressed
 for(const m of src.matchAll(/[^{}]*\{[^{}]*#A9522F[^{}]*\}/gi))assert.match(m[0],/:active|aria-pressed=true|\.rd-handin-tick \.t\{fill:none;stroke:#A9522F/,'clay: '+m[0].slice(0,80));
});

test('on the page: it starts on an assignment\'s own page of the school\'s Canvas only, when the selection starts it; the school is asked of site.js, not written here',()=>{
 const src=read('handin-tool.js');
 assert.doesNotMatch(src,/https?:\/\/[\w.*-]*instructure\.com/,'no school host in the code');
 const run=({path,school=true})=>{
  const started=[],env={URL,console,location:new URL(path,'https://canvas.example.edu'),document:{readyState:'complete',getElementById:()=>null,addEventListener(){started.push('wait');}},
   ReserveFeatures:{early(id,start,stop){started.push('early:'+id);env.__start=start;env.__stop=stop;}},ReserveSite:{supported:value=>{started.push('asked');return school&&new URL(value).pathname.startsWith('/courses/');}}};
  vm.createContext(env);vm.runInContext('window=globalThis;top=globalThis;',env);vm.runInContext(src,env,{filename:'handin-tool.js'});
  env.__start?.();return {started,view:env.ReserveToolHandIn.view?.()};
 };
 const own=run({path:'/courses/10/assignments/1013'});
 assert.deepEqual(own.started,['early:dashboard','asked']);assert.ok(own.view,'started on the school\'s assignment page');
 const elsewhere=run({path:'/courses/10/assignments/1013',school:false});
 assert.deepEqual(elsewhere.started,['early:dashboard','asked']);assert.equal(elsewhere.view,null,'not the school\'s Canvas: nothing');
 for(const path of ['/courses/10/assignments','/courses/10/assignments/1013/submissions/7','/courses/10/quizzes/5','/'])
  assert.deepEqual(run({path}).started,[],path+': not even joined');
});
