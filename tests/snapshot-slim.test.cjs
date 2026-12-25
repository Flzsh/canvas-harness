'use strict';
// The saved Canvas snapshot of a very large account (storage.js, slimmer). Over 4 MB it is kept without the long texts and the
// fields nothing reads, instead of not at all, so Deadline alerts, Tools, Split and the next visit have the student's work.
// The rows carry the fields Canvas documents for an assignment, with made-up values.
const {test}=require('node:test'),assert=require('node:assert/strict');
const {createStore}=require('../extension/storage.js'),{createSession}=require('../extension/session.js');
const core=require('../extension/core.js'),News=require('../extension/whatsnew-model.js'),Dates=require('../extension/deadline-model.js');
const Feedback=require('../extension/feedback-model.js'),Alerts=require('../extension/deadline-alerts.js'),personalWork=require('../extension/personal-work.js');
const ORIGIN='https://school.instructure.com',iso=h=>new Date(Date.now()+h*36e5).toISOString(),LONG='<p>'+'Read the chapter and answer the questions. '.repeat(40)+'</p>';
const part=(id,tag,extra)=>({id,sub_assignment_tag:tag,name:'Part '+id,required_count:null,due_at:iso(40),unlock_at:null,lock_at:iso(90),points_possible:5,submission:{id:'88',workflow_state:'unsubmitted',body:LONG},overrides:[],...extra});
const row=(n,extra={})=>({
 id:String(1000+n),course_id:'1',name:'Lab '+n,description:LONG,published:true,workflow_state:'published',due_at:iso(30+n%200),unlock_at:iso(-90),lock_at:iso(300),created_at:iso(-900),updated_at:iso(-9),points_possible:20,grading_type:'points',
 assignment_group_id:'4',assignment_group:{id:'4',name:'Homework',position:1,group_weight:30,sis_source_id:null,integration_data:{},rules:{drop_lowest:1}},html_url:ORIGIN+'/courses/1/assignments/'+(1000+n),submissions_download_url:ORIGIN+'/courses/1/assignments/'+(1000+n)+'/submissions?zip=1',
 submission_types:['online_upload'],allowed_extensions:['pdf','docx'],allowed_attempts:3,annotatable_attachment_id:null,group_category_id:'61',grade_group_students_individually:true,peer_reviews:true,peer_reviews_assign_at:iso(50),omit_from_final_grade:false,is_extra_credit:false,
 locked_for_user:false,lock_explanation:null,has_sub_assignments:false,reply_to_entry_required_count:0,require_initial_post:null,user_can_see_posts:null,quiz_id:null,secure_params:'x'.repeat(700),position:n,muted:false,all_dates:[{id:'1',base:true,due_at:iso(30)}],
 rubric_settings:{id:'5',title:'Rubric',points_possible:20},rubric:[1,2,3].map(c=>({id:'_'+c,points:5,description:'Criterion '+c,long_description:LONG,ratings:[5,3,0].map(p=>({id:'b'+p,points:p,description:'Level '+p,long_description:'What was asked for at this level.'}))})),
 submission:{id:String(9000+n),user_id:'7',assignment_id:String(1000+n),workflow_state:'graded',submission_type:'online_upload',submitted_at:iso(-30),graded_at:iso(-20),posted_at:iso(-19),attempt:2,score:18,grade:'18',entered_score:19,grade_matches_current_submission:true,excused:false,missing:false,late:true,
  seconds_late:3600,points_deducted:1,redo_request:false,body:LONG,preview_url:ORIGIN+'/courses/1/assignments/'+(1000+n)+'/submissions/7?preview=1',attachments:[{id:'70'+n,uuid:'u'.repeat(40),display_name:'homework.pdf',url:ORIGIN+'/files/70'+n+'/download'}]},
 ...extra});
const open={id:'9',user_id:'7',workflow_state:'unsubmitted',attempt:null,submitted_at:null,graded_at:null,posted_at:null,score:null,grade:null,missing:true,late:false,excused:false};
// one of every kind of work the readers tell apart
const KINDS=[
 row(1),row(2,{submission:{...open,grade:'5',score:5}}),row(3,{submission:{...open,excused:true},is_extra_credit:true,omit_from_final_grade:true}),row(4,{submission:undefined,description:null,rubric:undefined}),
 row(5,{due_at:null,discussion_topic:{id:'3',message:LONG,reply_to_entry_required_count:2,require_initial_post:true,user_can_see_posts:false,checkpoints:[part('a','reply_to_topic'),part('b','reply_to_entry')]},description:'',submission_types:['discussion_topic']}),
 row(6,{due_at:null,submission:{...open,workflow_state:'pending_review',submitted_at:iso(-3),sub_assignment_submissions:[{sub_assignment_tag:'reply_to_topic',submitted_at:iso(-3),excused:false,missing:false,score:null},{sub_assignment_tag:'reply_to_entry',submitted_at:null,excused:false,missing:false,score:null}]},has_sub_assignments:true,sub_assignments:[part('c','reply_to_topic'),part('d','reply_to_entry',{submission:{workflow_state:'graded'}})]}),row(7,{checkpoints:[part('e','reply_to_topic')]}),row(8,{checkpoints:[],sub_assignments:[]}),
 row(9,{quiz_id:'55',quiz:{id:'55',title:'Unit quiz',description:LONG,quiz_type:'assignment',time_limit:30,allowed_attempts:2,scoring_policy:'keep_highest',one_question_at_a_time:true,cant_go_back:true,require_lockdown_browser:true,due_at:iso(5),unlock_at:iso(1),lock_at:iso(9)},submission_types:['online_quiz']}),
 row(10,{id:'quiz-77',name:'Practice quiz',due_at:undefined,unlock_at:undefined,lock_at:undefined,quiz_id:'77',quiz:{id:'77',description:LONG,quiz_type:'practice_quiz',due_at:iso(6),unlock_at:null,lock_at:null},submission:undefined,grading_type:'not_graded',submission_types:['online_quiz']}),
 row(11,{external_tool_tag_attributes:{url:'https://www.tool.example/launch?'+'q'.repeat(900),new_tab:true},submission_types:['external_tool']}),row(12,{external_tool_tag_attributes:{url:'http://old.example/x'}}),row(13,{external_tool_tag_attributes:{url:'not an address'}}),
 row(14,{locked_for_user:true,lock_explanation:'<p>This work is locked until <b>Jan 5</b> at 8am.</p>',lock_info:{context_module:{id:'1',items:LONG}}}),row(15,{annotatable_attachment_id:'123',group_category_id:null,peer_reviews:false,allowed_attempts:-1}),
 row(16,{published:false}),row(17,{workflow_state:'deleted'}),row(18,{submission:{...open,workflow_state:'submitted',submitted_at:iso(-2),attempt:1,redo_request:true,submission_comments:[{author_id:'5',comment:LONG}]}}),
 row(19,{locked:true,due_at:null,reply_to_entry_required_count:undefined,discussion_topic:{message:'<p>Say hello.</p>',reply_to_entry_required_count:3,checkpoints:[part('f',undefined,{tag:'reply_to_entry'})]}})
];
const COURSES=[{id:'1',name:'Chemistry',apply_assignment_group_weights:true,myGroups:[{id:'3',name:'Lab group',groupCategoryId:'61'}]}];
const snapshot=(assignments,extra={})=>({origin:ORIGIN,user:{id:'7',name:'Sam'},courses:COURSES,assignments,errors:[],partial:false,fetchedAt:new Date().toISOString(),...extra});
const memory=()=>{const data=new Map();return {data,read:async k=>structuredClone(data.get(k)),write:async(k,v)=>{data.set(k,JSON.parse(JSON.stringify(v)));}};};
const store=(adapter=memory())=>createStore({accountId:'7',origin:ORIGIN,adapter});
const fill=n=>Array.from({length:n},(_,i)=>row(i+100));
const saved=async value=>{const s=store();await s.writeCache(value);return s.readCache();},size=v=>Buffer.byteLength(JSON.stringify(v));

test('a snapshot of ordinary size is saved whole, as it always was',async()=>{
 const value=snapshot([...KINDS,...fill(200)]);assert.ok(size(value)<4e6);
 assert.deepEqual(await saved(value),JSON.parse(JSON.stringify(value)));
});
test('two thousand and five thousand pieces of work with long instructions are saved, not refused',async()=>{
 for(const n of [2000,5000]){
  const value=snapshot(fill(n)),kept=await saved(value);
  assert.ok(size(value)>n*5000);assert.equal(kept.slim,true);assert.equal(kept.assignments.length,n);assert.ok(size(kept)/n<1700,'bytes for one: '+Math.round(size(kept)/n));
  assert.doesNotMatch(JSON.stringify(kept.assignments[0]),/Read the chapter|Criterion|xxxx|download/);
  assert.deepEqual([kept.user,kept.courses,kept.fetchedAt,kept.partial],[value.user,COURSES,value.fetchedAt,false]);
 }
});
test('every reader of the saved copy says the same of a slim one, but for the instructions and the rubric',async()=>{
 const value=snapshot([...KINDS,...fill(1000)]),kept=await saved(value),full=JSON.parse(JSON.stringify(value));assert.equal(kept.slim,true);
 for(const [i,a]of full.assignments.entries()){
  const {description,rubric,...was}=core.normalizeAssignment(a,COURSES[0]),{description:none,rubric:gone,slim,...is}=core.normalizeAssignment(kept.assignments[i],COURSES[0]);
  assert.deepEqual(is,was,a.name);assert.equal(none,'');assert.deepEqual(gone,[]);assert.equal(slim,description?true:undefined,a.name+': only work that has instructions is marked');
 }
 const news=s=>({...News.fromSnapshot(s),work:News.fromSnapshot(s).work.map(({teacher,...w})=>w)});assert.deepEqual(news(kept),news(full));
 assert.deepEqual(Dates.observe(null,kept),Dates.observe(null,full));
 assert.deepEqual([...Feedback.handedIn(kept.assignments)],[...Feedback.handedIn(full.assignments)]);
 const collect=cache=>Alerts.collect({cache,personal:{settings:{},tasks:{}},core,personalWork});assert.deepEqual(collect(kept),collect(full));
 assert.deepEqual(await saved({...kept,assignments:[...kept.assignments,...fill(1000)]}).then(s=>s.assignments.slice(0,20)),kept.assignments.slice(0,20),'slim work kept in a later look stays as it is');
});
test('a field that a reader of the saved copy uses is in the slim copy',async()=>{
 const used=new Set(),watch=(value,at)=>!value||typeof value!=='object'?value:new Proxy(value,{get(t,k){
  if(typeof k==='symbol'||k in Object.prototype||Array.isArray(t)&&k in Array.prototype)return Reflect.get(t,k);
  if(Array.isArray(t))return watch(t[k],at);used.add(at+k);return watch(t[k],at+k+'.');}});
 const value=snapshot([...KINDS,...fill(1000)]),kept=await saved(value),look=()=>({...value,assignments:KINDS.map(a=>watch(a,''))});
 for(const a of look().assignments)core.normalizeAssignment(a,COURSES[0]);
 News.fromSnapshot(look());Dates.observe(null,look());Feedback.handedIn(look().assignments);Alerts.collect({cache:look(),personal:{settings:{},tasks:{}},core,personalWork});
 const has=new Set(),walk=(o,at)=>{for(const [k,v]of Object.entries(o||{})){const list=Array.isArray(v)?v:[v];has.add(at+k);for(const x of list)if(x&&typeof x==='object')walk(x,at+k+'.');}};for(const a of kept.assignments.slice(0,KINDS.length))walk(a,'');
 // (left out on purpose: the texts themselves; and names a reader tries that Canvas's rows do not have)
 const left=new Set(['description','rubric','message','discussion_topic.message','submission.submission_comments','courseId','slim','checkpoints.tag','sub_assignments.tag']);
 assert.deepEqual([...used].filter(k=>!has.has(k)&&!left.has(k)),[],'add it to SLIM in storage.js');
});
test('Home waits for Canvas instead of opening from a slim copy, and a course that does not load then keeps its work',async()=>{
 const adapter=memory(),s=store(adapter);await s.writeCache(snapshot([...KINDS,...fill(1000)]));const asked=[],shown=[],lines=[];
 const next=snapshot([row(1)]),session=createSession({client:{origin:ORIGIN,profile:async()=>({id:'7',name:'Sam'}),loadSnapshot:async o=>{asked.push(o.last);return next;}},createStore:()=>store(adapter),onSnapshot:(v,_s,o)=>shown.push([v,o.stale]),onStatus:t=>lines.push(t)});
 await session.start();
 assert.equal(asked.length,1,'read again, though the saved copy is a second old');assert.equal(asked[0].slim,true);assert.equal(asked[0].assignments.length,1000+KINDS.length);
 assert.deepEqual(shown,[[next,false]],'never the slim copy');assert.equal((await s.readCache()).slim,undefined,'the next one is small enough to be kept whole');
 await session.refresh();assert.equal(asked[1],next,'later looks are compared with the one on the page');session.destroy();
});
test('the reader does not say that there are no instructions when they are only not here',()=>{
 const {fixture}=require('./dashboard-heading-fixture.cjs');
 const text=extra=>fixture({courseId:'10',assignments:[{id:'5',course_id:'10',name:'Essay',due_at:'2026-10-20T12:00:00Z',submission_types:['online_upload'],submission:{workflow_state:'unsubmitted'},...extra}],initialState:{selectedId:'5'}}).container.querySelector('.rd-instructions')?.textContent;
 assert.equal(text({}),'No instructions were included. Check the teacher’s course information or open the original.');
 assert.equal(text({slim:true}),'Open the original to read the instructions.');
});
test('Tools on a Canvas page has the work from a slim copy, and nothing is prepared from it',async()=>{
 const adapter=memory(),s=store(adapter),visits=[],open=async()=>{
  globalThis.CanvasHarnessAISource={visit:o=>visits.push(o)};
  try{const session=require('../extension/toolbox-session.js').create({client:{profile:async()=>({id:'7'})},createStore:()=>store(adapter),origin:ORIGIN}),r=await session.open();session.destroy();return r;}finally{delete globalThis.CanvasHarnessAISource;}
 };
 await s.writeCache(snapshot([...KINDS,...fill(1000)]));let r=await open();
 assert.equal(r.snapshot.assignments.length,1000+KINDS.length);assert.equal(visits[0].canPrepare,false);assert.deepEqual(visits[0].snapshot.assignments,[]);
 await s.writeCache(snapshot(KINDS));r=await open();assert.equal(visits[1].canPrepare,true);assert.equal(visits[1].snapshot,r.snapshot);
});
