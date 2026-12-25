'use strict';
// Feedback view: what is read (only what is on screen, two at a time, never for the demo or another account), how a
// refused or failed read is drawn, that a hidden grade never reaches the markup, and the Grades page's two tags.
const {test:nodeTest}=require('node:test'),assert=require('node:assert/strict');
// (the whole run shares one process: what a test here puts on the page's globals is put back when it ends)
const test=(name,fn)=>nodeTest(name,async t=>{const had=Object.getOwnPropertyDescriptors(globalThis);
 try{return await fn(t);}finally{for(const k of Object.keys(had))if(!Object.hasOwn(globalThis,k))Object.defineProperty(globalThis,k,had[k]);for(const k of Object.getOwnPropertyNames(globalThis)){const now=Object.getOwnPropertyDescriptor(globalThis,k);if(!now.configurable)continue;if(!had[k])delete globalThis[k];else if(now.value!==had[k].value||now.get!==had[k].get)Object.defineProperty(globalThis,k,had[k]);}}});
const Core=require('../extension/core.js');
// (Canvas's address as Canvas Harness has it, from site.js: no host is written in this file)
const Site=require('../extension/site.js'),O=Site.origin(),esc=v=>v.replace(/[.*+?^${}()|[\]\\/]/g,'\\$&'),at=path=>new RegExp('href="'+esc(O+path)+'"');
require('../extension/feedback-model.js');
const F=require('../extension/feedback-view.js');
const TZ='America/New_York',now=Date.parse('2026-12-02T17:00:00Z');
const E=v=>String(v??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[ch]);
const h={E,formatDate:(v,tz,o)=>new Intl.DateTimeFormat('en-US',{timeZone:tz||'UTC',...o}).format(new Date(v)),dayKey:(v,tz)=>Core.dayKey(v,tz),assignmentLink:item=>O+'/courses/'+item.courseId+'/assignments/'+item.id};
const courses=[{id:'10',name:'Biology',shortName:'Biology',color:'#5a8a6a'},{id:'12',name:'History',shortName:'History',color:'#8a5a5a'}];
const item=(id,course,gradedAt,over={})=>({id:String(id),courseId:String(course),name:'Lab '+id,score:9,grade:'9',points:10,state:'graded',gradedAt,...over});
const flush=()=>new Promise(r=>setTimeout(r,0));
// what a drawing says (its words and labels), without the numbers it is drawn and timed with: a path or a beat may hold any digits
const said=html=>html.replace(/<svg\b[\s\S]*?<\/svg>/g,art=>art.replace(/<[^>]*>/g,tag=>' '+[...tag.matchAll(/\s(?:aria-label|title|alt)="([^"]*)"/g)].map(m=>m[1]).join(' ')+' '));
function world({items,answers={},showGrades=false,workspace='grades',user={id:'7'},demo=false,client}={}){
 F.CACHE.clear(); // finished reads are kept for the page; each world here is a fresh page
 const calls=[],pending=[];
 client=client||{readSubmissionFeedback(courseId,id,{user:who,signal}){calls.push([String(courseId),String(id),who?.id]);const a=answers[courseId+':'+id];
  return new Promise((resolve,reject)=>{const go=()=>{if(signal?.aborted)return reject(Object.assign(Error('stopped'),{code:'cancelled'}));if(a instanceof Error)reject(a);else resolve(a||{submission_comments:[],rubric_assessment:{}});};pending.push(go);});}};
 const snapshot={assignments:[{id:'1',course_id:'10',submission:{submission_type:'online_upload',attachments:[{id:'40'}]}}],courses:[]};
 const f=F.create({client,user:{id:'7'},snapshot:()=>snapshot,onChange:()=>{}});
 const c={user,demo,workspace,workPage:'',state:{courseId:'all'},s:{showGrades,timeZone:TZ},items,courses,courseMap:new Map(courses.map(x=>[x.id,x])),now,feedback:f};
 const settle=async()=>{for(let i=0;i<20&&pending.length;i++){while(pending.length)pending.shift()();await flush();f.ensure(c);}};
 return {f,c,calls,pending,settle};
}

test('the reading these checks use leaves out only what a drawing is drawn with',()=>{
 assert.equal(said('<svg viewBox="0 0 17 17" data-keys=".417:"><path d="M17 5"/></svg>').trim(),'');
 for(const kept of ['<p>17</p>','<b data-score="17">x</b>','<svg><text>17</text></svg>','<svg aria-label="17 of 20"></svg>','<svg><g><title>17</title></g></svg>'])assert.match(said(kept),/17/,kept);
});

test('the Grades page shows two drawn tags; Feedback reads only once chosen, two at a time, for the signed-in student only',async()=>{
 const items=Array.from({length:14},(_,i)=>item(i+1,'10',new Date(now-(i+1)*864e5).toISOString()));
 const w=world({items});
 const tags=F.switcher(w.c,h);
 assert.match(tags,/data-fb-view="grades"[^>]*aria-pressed="true"/);assert.match(tags,/data-fb-view="feedback"[^>]*aria-pressed="false"/);
 assert.match(tags,/<span>Grades<\/span>/);assert.match(tags,/<span>Feedback<\/span>/);assert.doesNotMatch(tags,/title=/);
 w.f.ensure(w.c);assert.equal(w.calls.length,0,'nothing is read while the Grades tag is chosen');
 w.f.setView('feedback');assert.equal(F.showing(w.c),true);
 w.f.ensure(w.c);assert.equal(w.calls.length,2,'two at a time');assert.deepEqual(w.calls[0],['10','1','7']);
 await w.settle();assert.equal(w.calls.length,10,'only the first ten on screen');
 // the demo, another account or no client: nothing is read
 for(const over of [{demo:true},{user:{id:'8'}}]){const x=world({items,...over});x.f.setView('feedback');x.f.ensure(x.c);assert.equal(x.calls.length,0,JSON.stringify(over));
  // and nothing is offered there: no tags, no page, no endless Reading… in the module
  assert.equal(F.switcher(x.c,h),'');assert.equal(F.showing(x.c),false);assert.doesNotMatch(F.renderModule({...x.c,workspace:'work'},h),/Reading/);assert.equal(F.moduleOpener(x.c,h),'');x.f.destroy();}
 // leaving the page puts the Grades tag back
 w.f.ensure({...w.c,workspace:'work'});assert.equal(w.f.view(),'grades');
 w.f.destroy();
});

test('a hidden grade never reaches the page, in the head or inside the words, until Show grades',async()=>{
 const items=[item(1,'10','2026-12-01T15:00:00Z',{score:17,points:20,grade:'17'})];
 const answers={'10:1':{submission_comments:[{author_id:'900',comment:'Clear method. Score: 17/20',created_at:'2026-12-01T15:00:00Z'},{author_id:'7',comment:'thanks'},{author_id:'900',comment:'Again: 17, nice.',created_at:'2026-12-01T16:00:00Z'}],rubric_assessment:{c1:{comments:'Good. 5 points'}}}};
 const w=world({items,answers});w.f.setView('feedback');w.f.ensure(w.c);await w.settle();
 const html=F.render(w.c,h);
 assert.match(html,/Again: <span class="fb-hid"/,'the work’s own score standing alone in the words is hidden too');
 assert.doesNotMatch(said(html),/17|5 points|fb-score/);assert.match(html,/Clear method\./);assert.match(html,/fb-hid/);assert.doesNotMatch(html,/thanks/,'own replies are left out');
 assert.match(html,/Grades are hidden/);assert.match(html,/Show grades/);
 assert.match(html,at('/courses/10/assignments/1/submissions/7'),'the work opens on the student’s own submission page in Canvas');
 assert.match(html,/Your file/,'an uploaded file earns the mark that opens it (and any annotations) in Canvas');
 const shown=F.render({...w.c,s:{...w.c.s,showGrades:true}},h);
 assert.match(shown,/fb-score">17 \/ 20</);assert.match(shown,/Score: 17\/20/);assert.match(shown,/Hide grades/);
 w.f.destroy();
});

test('designed states: no graded work, nothing written, a course that keeps comments closed, a read that failed',async()=>{
 const empty=world({items:[]});empty.f.setView('feedback');
 assert.match(F.render(empty.c,h),/No feedback yet/);
 const quiet=world({items:[item(1,'10','2026-12-01T15:00:00Z'),item(2,'10','2026-11-30T15:00:00Z')]});quiet.f.setView('feedback');quiet.f.ensure(quiet.c);await quiet.settle();
 const q=F.render(quiet.c,h);assert.match(q,/No written feedback yet/);assert.match(q,/2 without comments/);assert.match(q,/<details class="fb-quiet"[^>]* open>/);
 const refused=Object.assign(Error('no'),{code:'403'}),broken=Object.assign(Error('Canvas took too long.'),{code:'timeout'});
 const mixed=world({items:[item(1,'12','2026-12-01T15:00:00Z'),item(2,'12','2026-11-30T15:00:00Z'),item(3,'10','2026-11-29T15:00:00Z'),item(4,'10','2026-11-28T15:00:00Z')],answers:{'12:1':refused,'12:2':refused,'10:3':broken,'10:4':{submission_comments:[{author_id:'900',comment:'Well argued.'}]}}});
 mixed.f.setView('feedback');mixed.f.ensure(mixed.c);await mixed.settle();
 const m=F.render(mixed.c,h);
 assert.match(m,/History<\/strong><small>Comments closed in Canvas/);assert.match(m,at('/courses/12/grades'));
 assert.doesNotMatch(m,/Lab 1|Lab 2/,'a closed course’s work is not listed one by one');
 assert.match(m,/Canvas took too long\./);assert.match(m,/data-fb-retry/);assert.match(m,/Well argued\./);
 // the closed course alone: its note, not a "nothing written" state as well
 const one=F.render({...mixed.c,state:{courseId:'12'}},h);assert.match(one,/Comments closed in Canvas/);assert.doesNotMatch(one,/No written feedback yet|No feedback yet/);
 // a signed-out answer stops every read and says so
 const out=world({items:[item(1,'10','2026-12-01T15:00:00Z'),item(2,'10','2026-11-30T15:00:00Z')],answers:{'10:1':Object.assign(Error('Sign in to Canvas again.'),{code:'auth'})}});
 out.f.setView('feedback');out.f.ensure(out.c);await out.settle();assert.match(F.render(out.c,h),/Sign in to Canvas again\./);
 for(const x of [empty,quiet,mixed,out])x.f.destroy();
});

test('Home’s module: the newest written feedback, a line each, and the way to all of it; it reads only when on Home',async()=>{
 const items=[item(1,'10','2026-12-01T15:00:00Z'),item(2,'10','2026-11-30T15:00:00Z')];
 const answers={'10:1':{submission_comments:[{author_id:'900',comment:'Tighten the conclusion; it repeats the opening. Score: 8/10'}]}};
 const w=world({items,answers,workspace:'work'});
 globalThis.ReserveWorkspaceArrange={snapshot:()=>({order:['context','work','reader','feedback']})};
 try{
  w.f.ensure(w.c);assert.equal(w.calls.length,2);await w.settle();
  const html=F.renderModule(w.c,h);
  assert.match(html,/Lab 1/);assert.match(html,/Tighten the conclusion/);assert.doesNotMatch(html,/8\/10/);
  assert.match(html,/data-rd-action="workspace" data-tab="grades" data-fb-view="feedback"/);
  assert.match(F.moduleOpener(w.c,h),/All feedback/);
  const none=world({items:[],workspace:'work'});assert.match(F.renderModule(none.c,h),/No feedback yet/);none.f.destroy();
  // not on Home: nothing read
  const off=world({items,workspace:'work'});globalThis.ReserveWorkspaceArrange={snapshot:()=>({order:['context','work','reader']})};off.f.ensure(off.c);assert.equal(off.calls.length,0);off.f.destroy();
 }finally{delete globalThis.ReserveWorkspaceArrange;w.f.destroy();}
});

test('Feedback comes with Grades, with no switch of its own',()=>{
 const Features=require('../extension/features.js'),fs=require('node:fs'),path=require('node:path'),read=f=>fs.readFileSync(path.join(__dirname,'../extension',f),'utf8');
 // (it comes with Grades, with no switch of its own: nothing changes until its tag is pressed)
 assert.equal(Features.catalogue.some(f=>f.id==='feedback'),false);const entry=Features.catalogue.find(f=>f.id==='grades');
 for(const file of ['feedback-model.js','feedback-view.js'])assert.ok(JSON.stringify(entry).includes(file),file);
 const full=Features.resolve('full');for(const file of ['feedback-model.js','feedback-view.js'])assert.ok(full.js.includes(file),file);assert.ok(full.css.includes('feedback.css'));
 assert.ok(full.js.indexOf('feedback-view.js')<full.js.indexOf('dashboard.js'));
 assert.ok(!Features.resolve({preset:'custom',custom:['dashboard'],seen:Features.catalogue.map(f=>f.id)}).js.includes('feedback-view.js'),'Grades off: nothing of it loads');
 const Arrange=require('../extension/workspace-arrange.js');assert.ok(Arrange.EXTRA.includes('feedback'));assert.equal(Arrange.label('feedback'),'Feedback');
 const manifest=JSON.parse(read('manifest.json'));assert.ok(manifest.web_accessible_resources.some(r=>r.resources.includes('feedback.css')));
 assert.deepEqual(manifest.permissions.filter(p=>/feedback/i.test(p)),[]);
});

// Screen sharing (demo-mode.js, another part of the build): with it on, no score is drawn here even with Show grades on,
// in the head, in the words, in the quiet fold or on Home; its three signals each count; it is heard while the page is open.
test('screen sharing masks every score Feedback can show, even with Show grades on',async()=>{
 const items=[item(1,'10','2026-12-01T15:00:00Z',{score:17,points:20,grade:'17'}),item(2,'10','2026-11-30T15:00:00Z',{score:6,points:10,grade:'6'})];
 const answers={'10:1':{submission_comments:[{author_id:'900',comment:'Clear method. Score: 17/20',created_at:'2026-12-01T15:00:00Z'}],rubric_assessment:{c1:{comments:'Good. 5 points'}}}};
 const w=world({items,answers,showGrades:true});w.f.setView('feedback');w.f.ensure(w.c);await w.settle();
 const home={...w.c,workspace:'work'};
 globalThis.ReserveWorkspaceArrange={snapshot:()=>({order:['context','work','reader','feedback']})};
 const page=()=>F.render(w.c,h)+F.renderModule(home,h);
 const SCORE=/fb-score|17|6 \/ 10|5 points/;
 const signals=[
  ['the mark on the page',()=>{globalThis.document={documentElement:{hasAttribute:n=>n==='data-rd-demo'}};}],
  ['its state',()=>{globalThis.ReserveDemoMode={FLAG:'reserve:demo-on',state:()=>({on:true})};}],
  ['the flag kept on this device',()=>{globalThis.ReserveDemoMode={FLAG:'reserve:demo-on',state:()=>({on:false})};globalThis.localStorage={getItem:k=>k==='reserve:demo-on'?'1':null};}]];
 const clear=()=>{delete globalThis.document;delete globalThis.ReserveDemoMode;delete globalThis.localStorage;};
 try{
  const open=page();assert.match(open,/fb-score">17 \/ 20</);assert.match(open,/Score: 17\/20/,'not shared: Show grades shows them');
  for(const [name,set]of signals){
   clear();set();assert.equal(F.sharing(),true,name);
   const html=page();assert.doesNotMatch(said(html),SCORE,name);assert.match(html,/fb-hid/,name);assert.match(html,/Clear method\./,name);assert.match(html,/Hide grades/,name+': the setting itself is unchanged');
  }
  clear();globalThis.ReserveDemoMode={FLAG:'reserve:demo-on',state:()=>({on:false})};globalThis.localStorage={getItem:()=>null};
  assert.equal(F.sharing(),false,'off: the scores come back');assert.match(page(),/Score: 17\/20/);
 }finally{clear();delete globalThis.ReserveWorkspaceArrange;w.f.destroy();}
 // turned on or off while the page is open: drawn again at once; the watch ends with the view
 const made=[];let changes=0;
 globalThis.document={documentElement:{hasAttribute:()=>false}};
 globalThis.MutationObserver=class{constructor(cb){this.cb=cb;made.push(this);}observe(target,options){this.target=target;this.options=options;}disconnect(){this.off=true;}};
 try{
  const f=F.create({client:{readSubmissionFeedback:async()=>({})},user:{id:'7'},onChange:()=>{changes++;}});
  assert.equal(made.length,1);assert.equal(made[0].target,globalThis.document.documentElement);assert.deepEqual(made[0].options,{attributes:true,attributeFilter:['data-rd-demo']});
  made[0].cb([]);await flush();assert.equal(changes,1,'a change of screen sharing draws the page again');
  f.destroy();assert.equal(made[0].off,true);
 }finally{delete globalThis.document;delete globalThis.MutationObserver;}
});

test('a score is never shown by hover or focus: only the Show grades press shows one',async()=>{
 const fs=require('node:fs'),path=require('node:path'),css=fs.readFileSync(path.join(__dirname,'../extension/feedback.css'),'utf8').replace(/\/\*[\s\S]*?\*\//g,'');
 for(const rule of css.match(/[^{}]+\{[^{}]*\}/g)||[]){const selector=rule.slice(0,rule.indexOf('{'));if(/:hover|:focus|:active/.test(selector))assert.doesNotMatch(selector,/fb-hid|fb-score/,'no hover or focus rule touches a hidden or shown score: '+selector.trim());}
 const items=[item(1,'10','2026-12-01T15:00:00Z',{score:17,points:20,grade:'17'})];
 const w=world({items,answers:{'10:1':{submission_comments:[{author_id:'900',comment:'Score: 17/20, well done.'}]}}});w.f.setView('feedback');w.f.ensure(w.c);await w.settle();
 const html=F.render(w.c,h);
 assert.doesNotMatch(html,/\stitle="/,'no tooltip carries anything');assert.doesNotMatch(said(html),/17/);
 for(const strip of html.match(/<span class="fb-hid"[^>]*>[^<]*<\/span>/g)||[])assert.equal(strip,'<span class="fb-hid" role="img" aria-label="Score hidden"></span>','a hidden score keeps nothing of it in the page');
 assert.match(html,/data-rd-action="grades-visibility">Show grades</,'the one way to the scores is the Show grades button');
 w.f.destroy();
});

// (review, 2026-12-07) Canvas content is written by teachers and other students: none of it may reach the page as markup.
test('hostile Canvas words (names, comments, rubric, colour, an error) are drawn as text, never as markup',async()=>{
 const bad='<img src=x onerror=alert(1)>"\'',courses=[{id:'10',name:'<script>bad()</script>',shortName:'<script>bad()</script>',color:'red;"><img src=c onerror=1>'}];
 const items=[item(1,'10','2026-12-01T15:00:00Z',{name:'Lab '+bad,rubric:[{id:'c1',description:'<svg onload=alert(1)>Thesis'}]}),item(2,'10','2026-11-30T15:00:00Z',{name:'Quiet '+bad})];
 const answers={'10:1':{submission_comments:[{author_id:'900',comment:'<b onmouseover="x()">Look</b> & see <iframe src=//x></iframe>',created_at:'2026-12-01T15:00:00Z'}],rubric_assessment:{c1:{comments:'<a href="javascript:x()">here</a>'}}},
  '10:2':Object.assign(Error('<img src=e onerror=1>'),{code:'timeout'})};
 const w=world({items,answers});w.c.courses=courses;w.c.courseMap=new Map(courses.map(x=>[x.id,x]));
 w.f.setView('feedback');w.f.ensure(w.c);await w.settle();
 globalThis.ReserveWorkspaceArrange={snapshot:()=>({order:['feedback']})};
 try{
  const html=F.render(w.c,h)+F.renderModule({...w.c,workspace:'work'},h);
  for(const raw of ['<img','<script','<iframe','<b ','<a href="javascript','<svg onload','javascript:x()"'])assert.ok(!html.includes(raw),'raw '+raw);
  assert.match(html,/Lab &lt;img src=x onerror=alert\(1\)&gt;&quot;&#39;/);assert.match(html,/&lt;b onmouseover=&quot;x\(\)&quot;&gt;Look/);
  assert.match(html,/&lt;img src=e onerror=1&gt;/,'an error message is text');assert.match(html,/&lt;svg onload=alert\(1\)&gt;Thesis/);
  for(const style of html.match(/style="[^"]*"/g)||[])assert.match(style,/^style="--rd-course:[#\w(),.% -]*"$/,style);
 }finally{delete globalThis.ReserveWorkspaceArrange;w.f.destroy();}
});

test('the Home module never moves a student’s Home: it is listed after the modules already there and placed only when chosen',()=>{
 const Arrange=require('../extension/workspace-arrange.js');
 for(const key of ['handin','week','timer','clock','notes','bookmarks','grades','impact','messages','pet','review'])assert.ok(Arrange.EXTRA.indexOf(key)<Arrange.EXTRA.indexOf('feedback'),key+' comes before feedback');
 assert.ok(!Arrange.snapshot({}).order.includes('feedback'),'a new Home has no Feedback module until it is chosen');
 const layout={axis:'y',children:[{axis:'x',children:['review','impact']},{axis:'x',children:['context','work','reader']}]};
 assert.deepEqual(Arrange.snapshot({workspaceLayout:layout}).order,['review','impact','context','work','reader'],'a saved Home keeps its modules, in its order');
});
