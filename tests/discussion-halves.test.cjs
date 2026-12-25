'use strict';
// A discussion with two due dates: the first post, then the replies. Canvas sums both into one state, "pending review" once the
// first post is in, so the replies still due stood nowhere. Each half's own state is asked for and decides.
const {test}=require('node:test'),assert=require('node:assert/strict');
const core=require('../extension/core.js'),{createStore}=require('../extension/storage.js');
const FRI='2026-11-07T04:59:00.000Z',TUE='2026-11-11T04:59:00.000Z',SENT='2026-11-05T20:00:00Z';
const talk=(first,second,submission={},extra={})=>({id:'40',course_id:'7',name:'Debate',due_at:null,points_possible:10,has_sub_assignments:true,submission_types:['discussion_topic'],
 checkpoints:[{tag:'reply_to_entry',due_at:TUE,points_possible:5},{tag:'reply_to_topic',due_at:FRI,points_possible:5}],
 submission:{user_id:'9',workflow_state:'unsubmitted',...submission,sub_assignment_submissions:[{sub_assignment_tag:'reply_to_topic',submitted_at:null,...first},{sub_assignment_tag:'reply_to_entry',submitted_at:null,...second}]},...extra});
const read=raw=>core.normalizeAssignment(raw,{id:'7'}),facts=i=>[core.isComplete(i),i.dueAt,i.openHalf];
test('nothing sent: open, dated by the first post',()=>{assert.deepEqual(facts(read(talk({},{}))),[false,FRI,'reply_to_topic']);});
test('the first post sent: still open, and dated by the replies',()=>{
 const item=read(talk({submitted_at:SENT},{},{workflow_state:'pending_review',submitted_at:SENT}));
 assert.deepEqual(facts(item),[false,TUE,'reply_to_entry']);assert.equal(item.state,'unsubmitted');assert.equal(item.missing,false);
 assert.deepEqual(item.checkpoints.map(c=>[c.tag,c.done]),[['reply_to_entry',false],['reply_to_topic',true]]);
});
test('the first post graded, the replies open: open, not overdue by the first date',()=>{
 const item=read(talk({submitted_at:SENT,score:5},{},{workflow_state:'unsubmitted',score:5}));assert.deepEqual(facts(item),[false,TUE,'reply_to_entry']);
 assert.equal(core.dueBucket(item,Date.parse('2026-11-09T12:00:00Z'),'America/New_York')==='overdue',false);
});
test('both sent or both graded: finished, with the last date',()=>{
 const sent=read(talk({submitted_at:SENT},{submitted_at:SENT},{workflow_state:'pending_review',submitted_at:SENT}));assert.deepEqual(facts(sent),[true,TUE,'']);assert.equal(sent.state,'submitted');
 const graded=read(talk({submitted_at:SENT,score:5},{submitted_at:SENT,score:4},{workflow_state:'graded',score:9}));assert.deepEqual(facts(graded),[true,TUE,'']);assert.equal(graded.state,'graded');
});
test('one half excused does not excuse the other; both excused does',()=>{
 assert.deepEqual(facts(read(talk({excused:true},{},{excused:true}))),[false,TUE,'reply_to_entry']);
 assert.deepEqual(facts(read(talk({excused:true},{excused:true},{excused:true}))),[true,TUE,'']);
});
test('a half that Canvas calls missing makes the discussion missing, and only while it is the open one',()=>{
 assert.equal(read(talk({missing:true},{})).missing,true);assert.equal(read(talk({missing:true,score:0},{})).openHalf,'reply_to_topic','no post, a zero by rule: not done');
 assert.equal(read(talk({submitted_at:SENT},{missing:true},{workflow_state:'pending_review'})).missing,true);
});
test('where Canvas does not send the halves, everything is as it was',()=>{
 const raw=talk({},{},{workflow_state:'pending_review',submitted_at:SENT});delete raw.submission.sub_assignment_submissions;
 assert.deepEqual(facts(read(raw)),[true,FRI,'']);
 const plain=core.normalizeAssignment({id:'41',name:'Essay',due_at:FRI,submission_types:['online_upload'],submission:{workflow_state:'submitted',submitted_at:SENT}},{id:'7'});assert.deepEqual(facts(plain),[true,FRI,'']);
 assert.equal(read({...raw,submission:{...raw.submission,sub_assignment_submissions:[]}}).openHalf,'');
});
test('the slim copy of a very large account keeps the halves',async()=>{
 const data={},adapter={read:async k=>data[k]??null,write:async(k,v)=>{data[k]=JSON.parse(JSON.stringify(v));}},store=createStore({origin:'https://school.instructure.com',accountId:'9',adapter});
 const raw=talk({submitted_at:SENT},{},{workflow_state:'pending_review',submitted_at:SENT}),fill=Array.from({length:1200},(_,i)=>({id:String(1000+i),course_id:'7',name:'Work '+i,description:'x'.repeat(4000),submission:{workflow_state:'unsubmitted'}}));
 await store.writeCache({user:{id:'9'},origin:'https://school.instructure.com',courses:[{id:'7',name:'Ethics'}],assignments:[raw,...fill],errors:[],partial:false,fetchedAt:new Date().toISOString()});
 const kept=await store.readCache();assert.equal(kept.slim,true);assert.deepEqual(facts(read(kept.assignments[0])),facts(read(raw)));
});
test('the row and the reader say which half is open',()=>{
 const {fixture}=require('./dashboard-heading-fixture.cjs'),text=raw=>{const {container}=fixture({courseId:'10',assignments:[{...raw,course_id:'10'}],initialState:{selectedId:'40'}});
  return [container.querySelector('[data-rd-key="assignment-40"]')?.textContent||'',container.querySelector('.rd-reader-facts')?.textContent||''];};
 const [row,facts2]=text(talk({submitted_at:SENT},{},{workflow_state:'pending_review',submitted_at:SENT}));assert.match(row,/Replies still due/);assert.match(facts2,/Replies still due/);assert.doesNotMatch(row+facts2,/Submitted|Not submitted/);
 const [row1,facts1]=text(talk({},{}));assert.match(row1,/First post due/);assert.match(facts1,/First post due/);
 const [row2]=text(talk({submitted_at:SENT},{submitted_at:SENT},{workflow_state:'pending_review',submitted_at:SENT}));assert.doesNotMatch(row2,/still due|First post/);
});
