'use strict';
// Canvas counts a read of one page's text, or of one assignment, as the student having viewed it: the teacher sees it, and it ticks a
// module's "View" off. (canvas-lms, public source: app/controllers/wiki_pages_api_controller.rb show, lib/api/v1/wiki_page.rb
// wiki_page_json, app/controllers/assignments_api_controller.rb show.) What Canvas Harness reads for the student must count nowhere: a
// page's words come from its newest revision (show_revision), and only when a list shows the page open, for that read does not look at
// locks. What the student opens counts, as it does in Canvas.
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {createClient,pagesToView}=require('../extension/api.js');
const user={id:'9'},view=completed=>({type:'must_view',completed}),refused=status=>({refused:status});
const answer=body=>({ok:!body?.refused,status:body?.refused||200,headers:{get:n=>n==='content-type'?'application/json':null},text:async()=>JSON.stringify(body?.refused?{errors:[]}:body)});
// A course with one module: `waits` is a page to view and not opened yet, `seen` one already opened, `free` one nobody asks for.
const open={content_details:{locked_for_user:false}},shut={content_details:{locked_for_user:true}};
const modules=[{id:'1',name:'Unit 1',items_count:4,items:[{id:'11',type:'Page',title:'Waits',page_url:'waits',...open,completion_requirement:view(false)},{id:'12',type:'Page',title:'Seen',page_url:'seen',...open,completion_requirement:view(true)},
 {id:'13',type:'Page',title:'Free',page_url:'free',...open},{id:'14',type:'Assignment',title:'Lab',content_id:'40',completion_requirement:view(false)}]}];
const row=(url,own={})=>({page_id:{waits:'911',seen:'912',free:'913',home:'914'}[url],url,title:'The page '+url,updated_at:'2026-12-01T10:00:00Z',published:true,locked_for_user:false,front_page:url==='home',...own});
const pages=['waits','seen','free','home'].map(url=>row(url));
const links=['waits','seen','free'].map(p=>`<a href="https://school.instructure.com/courses/7/pages/${p}">${p}</a>`).join('');
// The names Canvas finds a page by besides today's: an earlier one, another spelling, its number (app/models/wiki.rb find_page).
const aka={'old-name':'waits','Waits':'waits','page_id:911':'waits','911':'waits','was-free':'free'};
function canvas(own={}){
 const asked=[],client=createClient({retryDelays:[],fetchImpl:async href=>{
  const u=new URL(href),p=decodeURIComponent(u.pathname).replace('/api/v1',''),given=Object.entries(own).find(([k])=>p===k)?.[1],one=u.searchParams.get('assignment_ids[]')||u.searchParams.get('asset_id');asked.push(p+(one?'?'+one:''));
  if(p==='/users/self/profile')return answer({id:'9',name:'Student'});if(given!==undefined)return answer(given);
  if(p==='/courses/7/modules')return answer(modules);if(p==='/courses/7/pages')return answer(pages);if(p==='/courses/7/front_page')return answer({url:'home',title:'Home',body:links});
  const [,name,quiet]=p.match(/^\/courses\/7\/pages\/([\w:-]+)(\/revisions\/latest)?$/)||[],body=name==='home'?links:'<p>Words</p>';
  if(name)return answer(quiet?{revision_id:'3',latest:true,url:name,title:'Of the revision',body,updated_at:'2026-12-02T10:00:00Z',edited_by:{display_name:'Teacher'}}:row(name,{body}));
  if(p==='/courses/7/assignments')return answer(u.searchParams.has('assignment_ids[]')?[{id:u.searchParams.get('assignment_ids[]'),course_id:'7',name:'Lab',published:true}]:[]);if(p==='/courses/7/assignments/40')return answer({id:'40',course_id:'7',name:'Lab',published:true});
  if(p==='/courses/7/module_item_sequence')return answer({items:aka[one]?[{prev:null,current:{type:'Page',page_url:aka[one]},next:{type:'Page',page_url:'seen'}}]:[],modules:[]});
  if(p==='/courses')return answer([{id:'6',syllabus_body:'<p>Six</p>'},{id:'7',syllabus_body:'<p>From the list</p>'}]);if(p==='/courses/7')return answer({id:'7',syllabus_body:'<p>Of its own</p>'});return answer([]);
 }});
 return {client,asked,read:re=>asked.filter(p=>re.test(p)).sort()};
}
const PAGE=/\/pages\/|front_page/,ONE=/\/assignments/,words=(...names)=>names.map(n=>'/courses/7/pages/'+n+'/revisions/latest');
test('which pages wait for the student',()=>{
 assert.deepEqual([...pagesToView(modules)],['waits']);assert.deepEqual([...pagesToView(null)],[]);assert.deepEqual([...pagesToView([{items:[{type:'Page',page_url:'x',completion_requirement:{type:'must_mark_done',completed:false}},{type:'File',completion_requirement:view(false)}]}])],[]);
});
test('a course read for the student leaves the page a module asks them to view, wherever it is linked',async()=>{
 const c=canvas(),raw=await c.client.loadCourseResources('7',{user}),of=url=>raw.pages.find(p=>p.url===url);
 assert.deepEqual(c.read(PAGE),words('free','home','seen'));assert.equal(raw.frontPage.body,links);assert.deepEqual(of('waits'),row('waits'));
 assert.deepEqual(of('free'),row('free',{body:'<p>Words</p>'}),'the words alone are new: the list says the rest');assert.deepEqual(raw.errors,[]);
});
test('a front page that is itself such a page is left too, and so is one that cannot be told from it',async()=>{
 const front=[{id:'1',items:[{id:'11',type:'Page',page_url:'home',completion_requirement:view(false)}]}];
 const c=canvas({'/courses/7/modules':front}),raw=await c.client.loadCourseResources('7',{user});assert.deepEqual(c.read(PAGE),[]);assert.equal(raw.frontPage,null);assert.deepEqual(raw.errors,[]);
 const d=canvas({'/courses/7/pages':refused(404)});await d.client.loadCourseResources('7',{user,opened:true});assert.deepEqual(d.read(PAGE),[],'which page is the front page is not known');
 const e=canvas({'/courses/7/pages':refused(404),'/courses/7/modules':[]});await e.client.loadCourseResources('7',{user,opened:true});assert.deepEqual(e.read(PAGE),['/courses/7/front_page'],'nothing waits, so nothing is held back');
});
test('the home page: Materials shows it to the student, so it counts there; for Course search, help and the agent it does not',async()=>{
 const c=canvas(),quiet=await c.client.loadCourseResources('7',{user});assert.deepEqual(c.read(/home|front_page/),words('home'));assert.deepEqual(quiet.frontPage,row('home',{body:links}));
 const shown=await c.client.loadCourseResources('7',{user,opened:true});assert.deepEqual(c.read(/home|front_page/),['/courses/7/front_page',...words('home')],'what was read for them does not stand for it');assert.equal(shown.frontPage.body,links);
 const so=c.asked.length;await c.client.loadCourseResources('7',{user});assert.deepEqual(c.read(PAGE).filter(p=>/front_page/.test(p)).length,1);assert.ok(c.asked.slice(so).every(p=>p==='/users/self/profile'),'and what the student opened stands for the others');
 const closed=canvas({'/courses/7/pages':[row('home',{locked_for_user:true})]}),raw=await closed.client.loadCourseResources('7',{user});assert.deepEqual(closed.read(PAGE),[]);assert.deepEqual(raw.frontPage,row('home',{locked_for_user:true}));
 // A course that hides its Pages list: which page is the home page is not known, and the list says that it was left out.
 const hidden=canvas({'/courses/7/pages':refused(404),'/courses/7/modules':[]}),left=await hidden.client.loadCourseResources('7',{user});assert.deepEqual(hidden.read(PAGE),[]);assert.equal(left.frontPage,null);
 assert.deepEqual(left.errors.map(e=>[e.source,e.code,!!e.hidden]),[['pages','404',true],['frontPage','view',false]]);assert.equal((await hidden.client.loadCourseResources('7',{user,opened:true})).frontPage.body,links);
 assert.deepEqual((await canvas({'/courses/7/pages':[]}).client.loadCourseResources('7',{user})).errors,[],'a course without a home page has none to leave out');
});
// Home shows the course that is picked there on a card, by itself: the real card, Materials and Canvas client together.
const HOME='https://school.instructure.com';
function home(own){
 let saved=null;const c=canvas(own),files=['materials-ui.js','course-hub-ui.js'],context={URL,Date,Map,Set,AbortController,ReserveSite:{...require('../extension/site.js'),origin:()=>HOME},ReserveUI:{...require('../extension/ui-utils.js'),safeRichHTML:body=>body},
  ReserveMaterials:require('../extension/material-model.js'),ReserveCourseHubModel:require('../extension/course-hub-model.js'),ReserveWorkspaceArrange:require('../extension/workspace-arrange.js'),document:{createElement:()=>({content:{querySelectorAll:()=>[]}})}};
 for(const file of files)require('node:vm').runInNewContext(fs.readFileSync(path.join(__dirname,'../extension',file),'utf8'),context);
 const store={owner:{origin:HOME,accountId:'9'},get:()=>({resourcePins:[],settings:{},tasks:{}}),update:async()=>{},readResourceCache:async()=>saved,writeResourceCache:async v=>{saved=v;}},part={store,user,client:c.client,onChange(){},onAuthError(){},onCapture(){}};
 const materials=context.ReserveMaterialsUI.create(part);return {...c,materials,hub:context.ReserveCourseHubUI.create({...part,materials})};
}
const COURSE={id:'7',name:'Chemistry',defaultView:'wiki'},COUNTED=/^\/courses\/7(\/(front_page|files|pages\/[^/]+|discussion_topics\/.+|assignments\/.+))?$/;
test('Home by itself: of all that its card asks for, for the course that is picked, Canvas counts only the list of files as looked at',async()=>{
 const h=home();await h.hub.loadDeck('7');
 assert.deepEqual([...new Set(h.asked)].sort(),['/announcements','/conversations','/courses',...['assignment_groups','files','folders','late_policy','modules','pages','pages/free/revisions/latest','pages/home/revisions/latest','pages/seen/revisions/latest','quizzes','tabs'].map(p=>'/courses/7/'+p),'/users/self/profile'].sort());
 assert.deepEqual(h.read(COUNTED),['/courses/7/files']);assert.ok(h.hub.renderDeck(COURSE).includes(links),'the teacher’s home page is on the card');assert.equal(h.materials.getCourse('7').raw.syllabusBody,'<p>From the list</p>');
 const open=home();await open.hub.loadCourse('7');assert.deepEqual(open.read(COUNTED),['/courses/7','/courses/7/files','/courses/7/front_page'],'the Course hub is opened by the student');
 const shelf=home();await shelf.materials.load('7');assert.deepEqual(shelf.read(COUNTED),['/courses/7','/courses/7/files','/courses/7/front_page'],'and so is Materials');
});
test('where a course hides its list of pages, or is not in the list of courses, the card still shows its home page and syllabus',async()=>{
 const h=home({'/courses/7/pages':refused(404),'/courses/7/modules':[],'/courses':[]});await h.hub.loadDeck('7');assert.deepEqual(h.read(COUNTED),['/courses/7','/courses/7/files','/courses/7/front_page']);
 assert.ok(h.hub.renderDeck(COURSE).includes(links));assert.equal(h.materials.getCourse('7').raw.syllabusBody,'<p>Of its own</p>');assert.deepEqual(h.materials.getCourse('7').raw.errors.filter(e=>!e.hidden),[]);
 const waits=home({'/courses/7/pages':refused(404)});await waits.hub.loadDeck('7');assert.deepEqual(waits.read(PAGE),[],'but never a page that may be the one a module waits for');
 // What the card read is whole, so it stands for Course search and help; what the student opens is asked for as before.
 const c=canvas();await c.client.loadCourseResources('7',{user,whole:true});const so=c.asked.length;await c.client.loadCourseResources('7',{user});assert.ok(c.asked.slice(so).every(p=>p==='/users/self/profile'));
 await c.client.loadCourseResources('7',{user,opened:true});assert.deepEqual(c.read(COUNTED),['/courses/7','/courses/7/files','/courses/7/files','/courses/7/front_page']);
 const quiet=canvas({'/courses/7/pages':refused(404),'/courses/7/modules':[]});await quiet.client.loadCourseResources('7',{user});assert.equal((await quiet.client.loadCourseResources('7',{user,whole:true})).frontPage.body,links,'what search left out does not stand for the card');
});
test('modules that did not load: no page is read this time; modules a student may not see: the Pages list says enough',async()=>{
 const c=canvas({'/courses/7/modules':refused(500)});await c.client.loadCourseResources('7',{user});assert.deepEqual(c.read(PAGE),[]);
 const d=canvas({'/courses/7/modules':refused(404)});await d.client.loadCourseResources('7',{user});assert.deepEqual(d.read(PAGE),words('free','home','seen','waits'));
});
test('the words of a page are asked for only when a list shows the page open to the student',async()=>{
 const only=(own,mods=[])=>canvas({'/courses/7/pages':own,'/courses/7/modules':mods}),item=own=>[{id:'1',items:[{id:'13',type:'Page',title:'Free',page_url:'free',...own}]}],hidden=refused(404);
 for(const [name,c]of Object.entries({locked:only([row('free',{locked_for_user:true})]),'not published':only([row('free',{published:false})]),'the list does not say':only([{url:'free',title:'Free'}]),
  'its module says locked':only([row('free')],item(shut)),'no Pages list, its module says locked':only(hidden,item(shut)),'no Pages list, its module does not say':only(hidden,item({})),
  'no Pages list, one of two modules says locked':only(hidden,[...item(open),...item(shut)])})){
  await assert.rejects(c.client.readCoursePage('7','free',{user}),e=>e.code==='403',name);await c.client.loadCourseResources('7',{user,assignments:[{id:'1',course_id:'7',description:links}]});assert.deepEqual(c.read(PAGE),[],name);
 }
 for(const [name,c]of Object.entries({'in no list':only([row('home')]),'no list at all':only(hidden),'no list, no modules':only(hidden,refused(404))})){
  await assert.rejects(c.client.readCoursePage('7','free',{user}),e=>e.code==='view'&&e.unlisted&&e.message==='Open this page in Canvas to read it.',name);assert.deepEqual(c.read(PAGE),[],name);
 }
 await assert.rejects(only(refused(500)).client.readCoursePage('7','free',{user}),e=>e.code==='500','a list that did not come says nothing about the page');
 // A course that hides its Pages list still shows its modules: they say of each page whether it is open.
 const c=only(hidden,item(open));assert.equal(await c.client.readCoursePage('7','free',{user}),'<p>Words</p>');const raw=await c.client.loadCourseResources('7',{user,assignments:[{id:'1',course_id:'7',description:links}]});assert.deepEqual([...new Set(c.read(PAGE))],words('free'));
 assert.deepEqual(raw.pages,[{url:'free',title:'Free',html_url:'https://school.instructure.com/courses/7/pages/free',published:true,locked_for_user:false,body:'<p>Words</p>'}]);
});
test('a school that does not hand out the revision: the page has no words here, and the read that counts is not made instead',async()=>{
 for(const [status,code]of [[401,'403'],[403,'403'],[404,'404'],[500,'500']]){
  const c=canvas({'/courses/7/pages/free/revisions/latest':refused(status)});await assert.rejects(c.client.readCoursePage('7','free',{user}),e=>e.code===code);
  const raw=await c.client.loadCourseResources('7',{user});assert.equal(raw.pages.find(p=>p.url==='free').body,undefined);assert.deepEqual(c.read(PAGE).filter(p=>!/revisions\/latest$/.test(p)),[]);
 }
});
test('one page: read for the student only when no module waits for it; opened by the student, always',async()=>{
 const c=canvas();await assert.rejects(c.client.readCoursePage('7','waits',{user}),e=>e.code==='view');assert.deepEqual(c.read(PAGE),[]);
 assert.equal(await c.client.readCoursePage('7','free',{user}),'<p>Words</p>');assert.equal(await c.client.readCoursePage('7','seen',{user}),'<p>Words</p>');assert.equal(c.read(/\/modules/).length,1,'the modules are asked for once');
 assert.deepEqual(c.read(PAGE),words('free','seen'));assert.equal(await c.client.readCoursePage('7','waits',{user,opened:true}),'<p>Words</p>');assert.deepEqual(c.read(PAGE).filter(p=>!/revisions/.test(p)),['/courses/7/pages/waits'],'opened: the read that Canvas counts');
 const d=canvas({'/courses/7/modules':refused(500)});await assert.rejects(d.client.readCoursePage('7','free',{user}),e=>e.code==='500');assert.deepEqual(d.read(PAGE),[]);
});
test('a page that waits is left to the student under every name Canvas finds it by',async()=>{
 const linked=['old-name','Waits','page_id:911','911','was-free','loose'].map(p=>`<a href="https://school.instructure.com/courses/7/pages/${p}">${p}</a>`).join('');
 const c=canvas({'/courses/7/front_page':{url:'home',title:'Home',body:linked}}),raw=await c.client.loadCourseResources('7',{user,opened:true});
 assert.deepEqual(c.read(PAGE),['/courses/7/front_page',...words('free')],'one that does not wait is read by its name of today; what the name in no list stands for is not known');assert.equal(raw.pages.length,4);
 const d=canvas();for(const name of ['old-name','Waits','page_id:911','911','old-name'])await assert.rejects(d.client.readCoursePage('7',name,{user}),e=>e.code==='view'&&!e.unlisted,name);
 assert.equal(await d.client.readCoursePage('7','was-free',{user}),'<p>Words</p>');assert.equal(await d.client.readCoursePage('7','913',{user}),'<p>Words</p>');assert.deepEqual(d.read(PAGE),words('free','free'));
 assert.equal(d.read(/sequence\?old-name$/).length,1,'each name is looked up once');assert.deepEqual(d.read(/sequence\?.*911/),[],'the Pages list gives the numbers');assert.equal(d.read(/\/modules$/).length,1);
 const e=canvas({'/courses/7/pages':refused(404)});for(const name of ['911','page_id:911'])await assert.rejects(e.client.readCoursePage('7',name,{user}),e=>e.code==='view'&&!e.unlisted,name);assert.deepEqual(e.read(PAGE),[]);
});
test('a name is looked up only when no list gives it; no answer means that nothing is known of the page',async()=>{
 const c=canvas();await c.client.readCoursePage('7','free',{user});await c.client.loadCourseResources('7',{user});assert.deepEqual(c.read(/sequence/),[]);
 for(const own of [refused(404),refused(403),refused(500),{},{items:[],modules:[]}]){
  const d=canvas({'/courses/7/module_item_sequence':own});await assert.rejects(d.client.readCoursePage('7','old-name',{user}),e=>e.code==='view'&&e.unlisted);assert.deepEqual(d.read(PAGE),[]);
 }
});
test('a course is not asked for by its own address, which counts as its home page viewed, but for Materials that the student opened',async()=>{
 const HOME=/^\/courses(\/\d+)?$/,c=canvas();assert.equal((await c.client.loadCourseResources('7',{user})).syllabusBody,'<p>From the list</p>');assert.equal((await c.client.loadCourseResources('6',{user})).syllabusBody,'<p>Six</p>');
 assert.deepEqual(c.read(HOME),['/courses'],'one read for every course');await c.client.loadCourseResources('7',{user,force:true});assert.deepEqual(c.read(HOME),['/courses','/courses'],'read again when asked to');
 assert.equal((await c.client.loadCourseResources('7',{user,opened:true})).syllabusBody,'<p>Of its own</p>');assert.deepEqual(c.read(HOME),['/courses','/courses','/courses/7']);
 const gone=canvas({'/courses':[]}),raw=await gone.client.loadCourseResources('7',{user});assert.deepEqual(gone.read(HOME),['/courses']);assert.equal(raw.syllabusBody,'');assert.deepEqual(raw.errors.map(e=>[e.source,e.code,!!e.hidden]),[['syllabus','view',false]],'said, so that Materials reads the course itself when it is opened');
 const d=canvas({'/courses':[{id:'7',hide_final_grades:true,enrollments:[]}]});assert.equal((await d.client.loadGradeImpact('7',{user})).course.id,'7');assert.deepEqual(d.read(HOME),['/courses'],'Grade impact');
 await assert.rejects(canvas({'/courses':[{id:'6'}]}).client.loadGradeImpact('7',{user}),e=>e.code==='data');
});
test('the words of a discussion come from the course’s list; a list that did not come says nothing about any of them',async()=>{
 const topic=(id,own={})=>({id,title:'Talk '+id,message:'<p>Question '+id+'</p>',published:true,locked_for_user:false,...own}),path='/courses/7/discussion_topics',DISCUSSION=/discussion_topics/;
 const c=canvas({[path]:[topic('55'),topic('56',{locked_for_user:true}),topic('57',{is_announcement:true}),topic('58',{require_initial_post:true,user_can_see_posts:false})]}),read=id=>c.client.readDiscussionPrompt('7',id,{user});
 assert.equal((await read('55')).message,'<p>Question 55</p>');assert.equal((await read('58')).message,'<p>Question 58</p>','answers are hidden until the student has written; the question is not');
 for(const id of ['56','57','59'])await assert.rejects(read(id),e=>e.code==='403',id);assert.deepEqual(c.read(DISCUSSION),[path]);
 const d=canvas({[path]:refused(500)});await assert.rejects(d.client.readDiscussionPrompt('7','55',{user}),e=>e.code==='500');await assert.rejects(d.client.readDiscussionPrompt('7','55',{user}),e=>e.code==='500');assert.deepEqual(d.read(DISCUSSION),[path,path],'asked again, and no topic by itself instead');
});
// The same course with two files in its module: the reading is one to view, the slides are not.
const about=(id,name)=>({id,display_name:name,'content-type':'application/pdf',size:100}),work={id:'1',course_id:'7',name:'Lab',published:true,description:'<a href="/courses/7/files/50">Reading.pdf</a> <a href="/courses/7/files/51">Slides.pdf</a>'};
const withFiles=(completed=false)=>({'/courses/7/modules':[{id:'1',name:'Unit 1',items:[{id:'15',type:'File',title:'Reading.pdf',content_id:'50',completion_requirement:view(completed)},{id:'16',type:'File',title:'Slides.pdf',content_id:'51'}]}],
 '/courses/7/files/50':about('50','Reading.pdf'),'/courses/7/files/51':about('51','Slides.pdf'),'/courses/7/assignments':[work]});
test('a file that a module asks the student to view is left to them (Canvas: files#show, a download is a view)',async()=>{
 const c=canvas(withFiles());await assert.rejects(c.client.readFile('7','50',{user}),e=>e.code==='view'&&e.message==='Open this file once, then it can be read here.');
 assert.equal((await c.client.readFile('7','51',{user})).display_name,'Slides.pdf');assert.equal(c.read(/\/modules$/).length,1,'the modules are asked for once');
 assert.equal((await c.client.readFile('7','50',{user,opened:true})).id,'50');assert.equal((await canvas(withFiles(true)).client.readFile('7','50',{user})).id,'50','opened before');
 await assert.rejects(canvas({...withFiles(),'/courses/7/modules':refused(500)}).client.readFile('7','51',{user}),e=>e.code==='500','modules that did not load: not known, so not read');
 assert.equal((await canvas({...withFiles(),'/courses/7/modules':refused(404)}).client.readFile('7','50',{user})).id,'50');
});
test('AI help and the agent download only the files that wait for nobody, and say why the other was not read',async()=>{
 const origin='https://school.instructure.com',said='Open this file once, then it can be read here.',parsePDF=async()=>({text:'Slide words',pages:1,totalPages:1,pageTexts:[{page:1,text:'Slide words'}]});
 const got=[],file=url=>{got.push(url.replace(origin,''));return Object.defineProperty(new Response('%PDF-1.7',{headers:{'content-type':'application/pdf'}}),'url',{value:url});},fetchImpl=async url=>file(url);
 const ctx={courses:[{id:'7',name:'Chemistry'}],courseId:'7',aiAssignmentId:'1',items:[{id:'1',courseId:'7',name:'Lab',courseName:'Chemistry',description:work.description}],s:{}};
 require('../extension/ai-context.js');const help=await require('../extension/ai-source.js').create({getContext:()=>ctx,store:{owner:{origin,accountId:'9'}},client:canvas(withFiles()).client,user,fetchImpl,parsePDF}).collect({ids:['assignment:7:1']});
 assert.deepEqual(got,['/files/51/download']);assert.match(help.text,/Slide words/);assert.ok(JSON.stringify(help.omitted).includes(said),JSON.stringify(help.omitted));
 got.length=0;const index=new Map(['50','51'].map(id=>['file:7:'+id,{id:'file:7:'+id,what:'pdf',courseId:'7',canvasId:id,title:'A file'}]));
 const agent=require('../extension/agent-data.js').createReader({index,client:canvas(withFiles()).client,user,origin,fetchImpl,parsePDF});
 const [held,read]=[await agent.read({what:'pdf',id:'file:7:50'}),await agent.read({what:'pdf',id:'file:7:51'})];
 assert.deepEqual(got,['/files/51/download']);assert.ok(held.error);assert.match(read.text,/Slide words/);
});
test('told to open it, the student opens it and asks again: it is read at once, not after five minutes',async t=>{
 const real=Date.now;let later=0;t.mock.method(Date,'now',()=>real()+later);
 const mine=structuredClone(modules);mine[0].items.push({id:'15',type:'File',title:'Reading.pdf',content_id:'50',completion_requirement:view(false)});
 const c=canvas({'/courses/7/modules':mine,'/courses/7/files/50':about('50','Reading.pdf')}),asked=()=>c.read(/\/modules$/).length,held=e=>e.code==='view';
 await assert.rejects(c.client.readCoursePage('7','waits',{user}),held);await assert.rejects(c.client.readFile('7','50',{user}),held);await assert.rejects(c.client.readCoursePage('7','old-name',{user}),held);
 assert.equal(asked(),1,'an answer just given is not asked for again');
 later=60e3;await assert.rejects(c.client.readCoursePage('7','waits',{user}),held);assert.equal(asked(),2,'still not opened: asked once more, and still refused');
 for(const it of mine[0].items)if(it.completion_requirement)it.completion_requirement.completed=true;
 later=120e3;assert.equal(await c.client.readCoursePage('7','waits',{user}),'<p>Words</p>');assert.equal((await c.client.readFile('7','50',{user})).id,'50');assert.equal(await c.client.readCoursePage('7','old-name',{user}),'<p>Words</p>');
 assert.equal(asked(),3);later=180e3;await c.client.readCoursePage('7','free',{user});assert.equal(asked(),3,'what may be read asks nothing more');
});
test('the agent says what to do about a page or file that waits, in the words AI help uses',async()=>{
 const D=require('../extension/agent-data.js'),c=canvas({...withFiles(),'/courses/7/modules':[...modules,...withFiles()['/courses/7/modules']]});require('../extension/ai-context.js');
 const index=new Map([['page:7:11',{id:'page:7:11',what:'page',courseId:'7',canvasId:'11',slug:'waits',title:'Waits'}],['page:7:99',{id:'page:7:99',what:'page',courseId:'7',canvasId:'99',slug:'loose',title:'Loose'}],['file:7:50',{id:'file:7:50',what:'pdf',courseId:'7',canvasId:'50',title:'Reading.pdf'}]]);
 const agent=D.createReader({index,client:c.client,user,origin:'https://school.instructure.com',fetchImpl:async()=>assert.fail('nothing is downloaded')});
 assert.equal((await agent.read({what:'page',id:'page:7:11'})).error,'Waits: Open this page once, then it can be read here.');assert.equal((await agent.read({what:'pdf',id:'file:7:50'})).error,'Reading.pdf: Open this file once, then it can be read here.');
 const unsure=canvas({'/courses/7/module_item_sequence':refused(500)});assert.equal((await D.createReader({index,client:unsure.client,user,origin:'https://school.instructure.com'}).read({what:'page',id:'page:7:99'})).error,'Loose: Open this page in Canvas to read it.');assert.deepEqual(unsure.read(PAGE),[]);
});
test('a page that no list knows: AI help reads it as opened, but only when Canvas says that no module holds it, so that nothing is ticked off',async()=>{
 const c=canvas();assert.equal(await c.client.readCoursePage('7','loose',{user,whole:true}),'<p>Words</p>');assert.deepEqual(c.read(PAGE),['/courses/7/pages/loose']);
 const search=canvas();await assert.rejects(search.client.readCoursePage('7','loose',{user}),e=>e.code==='view'&&e.unlisted===true,'Course search leaves it');assert.deepEqual(search.read(PAGE),[]);
 for(const name of ['waits','old-name','Waits','911'])await assert.rejects(c.client.readCoursePage('7',name,{user,whole:true}),/Open this page once/,name);assert.equal(await c.client.readCoursePage('7','free',{user,whole:true}),'<p>Words</p>');assert.deepEqual(c.read(PAGE),[...words('free'),'/courses/7/pages/loose'],'one that a list knows is read as before');
 // Both lists hidden: Canvas's own lookup still says that a module holds the page, and what that module asks is not known.
 const hidden=canvas({'/courses/7/modules':refused(404),'/courses/7/pages':refused(404)});await assert.rejects(hidden.client.readCoursePage('7','old-name',{user,whole:true}),e=>e.code==='view');assert.deepEqual(hidden.read(PAGE),[]);
 const shut=canvas({'/courses/7/pages/loose':row('loose',{locked_for_user:true})});await assert.rejects(shut.client.readCoursePage('7','loose',{user,whole:true}),e=>e.code==='403','a page Canvas calls locked stays shut');
});
test('a page or file that waits for the student does not stop a prepare run that names it; one that closed or is gone does',async()=>{
 const listed=[row('waits'),row('seen',{locked_for_user:true}),row('free')],c=canvas({...withFiles(),'/courses/7/modules':[...modules,...withFiles()['/courses/7/modules']],'/courses/7/pages':listed,'/courses/7/pages/gone':refused(404)});
 const run={snapshot:{index:[['page:7:11',{what:'page',courseId:'7',canvasId:'11',slug:'waits'}],['file:7:50',{what:'pdf',courseId:'7',canvasId:'50'}],['page:7:13',{what:'page',courseId:'7',canvasId:'13',slug:'free'}],['page:7:12',{what:'page',courseId:'7',canvasId:'12',slug:'seen'}],['page:7:14',{what:'page',courseId:'7',canvasId:'14',slug:'gone'}]]}};
 const reader=require('../extension/ai-canvas.js').create({client:c.client,scope:'https://school.instructure.com|9',store:{get:()=>({customTasks:[]})},run,local:{get:async()=>({})},fetchImpl:async()=>assert.fail('only the client reads')});
 await reader.validate(run,['page:7:11','file:7:50','page:7:13']);assert.deepEqual(c.read(PAGE),words('free'));
 await assert.rejects(reader.validate(run,['page:7:12']),/not available/,'closed since');await assert.rejects(reader.validate(run,['page:7:14']),e=>e.code==='404','in no list any more, and gone');
});
test('one assignment: read for the student from the list, opened by the student on its own',async()=>{
 const c=canvas();assert.equal((await c.client.readAssignment('7','40',{user})).name,'Lab');assert.deepEqual(c.read(ONE),['/courses/7/assignments?40']);
 assert.equal((await c.client.readAssignment('7','40',{user,opened:true})).name,'Lab');assert.deepEqual(c.read(ONE),['/courses/7/assignments/40','/courses/7/assignments?40'],'opening it counts, though it was read before');
 for(const own of [refused(400),[],[{id:'41',course_id:'7'}]])await assert.rejects(canvas({'/courses/7/assignments':own}).client.readAssignment('7','40',{user}),e=>/^40[34]$/.test(e.code));
});
test('only the reader that knows who opened it reads one page, one assignment or one course',()=>{
 const dir=path.join(__dirname,'../extension'),reads=[];
 for(const f of fs.readdirSync(dir).filter(f=>f.endsWith('.js')))for(const m of fs.readFileSync(path.join(dir,f),'utf8').matchAll(/api\/v1\/courses\/\$\{[^}]+\}(?:\?[^`]*|\/(?:(?:pages|assignments)\/\$\{[^}]+\}(?![\w/])|front_page|pages\?[^`]*body))/g))reads.push(f+' '+m[0].replace(/\$\{[^}]+\}/g,'N'));
 assert.deepEqual(reads.sort(),['api.js api/v1/courses/N/front_page','api.js api/v1/courses/N/pages/N','api.js api/v1/courses/N?include[]=syllabus_body']);
});
