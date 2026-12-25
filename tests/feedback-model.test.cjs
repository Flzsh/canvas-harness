'use strict';
// Feedback view, pure part: which work is listed, its order and headings, scores hidden inside words, whose comment it
// is, what was handed in, and how read answers become rows.
const {test}=require('node:test'),assert=require('node:assert/strict');
const M=require('../extension/feedback-model.js'),Core=require('../extension/core.js');
const TZ='America/New_York',dayOf=v=>Core.dayKey(v,TZ);
// Wednesday 2 December 2026, noon in New York
const now=Date.parse('2026-12-02T17:00:00Z');
const item=(id,gradedAt,over={})=>({id:String(id),courseId:'10',name:'Work '+id,score:8,grade:'8',points:10,state:'graded',gradedAt,...over});

test('only scored, posted, own Canvas work is listed, newest first, once each',()=>{
 const items=[
  item(1,'2026-11-20T15:00:00Z'),
  item(2,'2026-12-01T15:00:00Z'),
  item(3,null,{score:null,grade:null,state:'submitted'}),          // not graded
  item(4,'2026-11-30T15:00:00Z',{score:null,grade:'complete'}),     // pass/fail counts
  item(5,'2026-11-29T15:00:00Z',{state:'excused'}),                 // excused
  item(6,'2026-11-28T15:00:00Z',{personal:true}),                   // the student's own task
  {...item(7,'2026-11-27T15:00:00Z'),id:'quiz-7'},                  // not an assignment Canvas can be asked about
  item(2,'2026-12-01T15:00:00Z'),                                   // the same row twice
  item(8,'2026-11-26T15:00:00Z',{courseId:'11'}),
  item(9,null,{score:null,grade:''})
 ];
 assert.deepEqual(M.graded(items).map(e=>e.key),['10:2','10:4','11:8','10:1']);
 assert.deepEqual(M.graded(items,{courseId:'11'}).map(e=>e.key),['11:8']);
 assert.deepEqual(M.graded(items,{courses:[{id:'11'}]}).map(e=>e.key),['11:8'],'a hidden course stays out');
 // no graded date: the last change, then the due date, order it
 assert.deepEqual(M.graded([item(1,null,{updatedAt:'2026-11-01T00:00:00Z'}),item(2,null,{dueAt:'2026-11-05T00:00:00Z'})]).map(e=>e.key),['10:2','10:1']);
 assert.deepEqual(M.graded(null),[]);
});

test('headings: this week (from Monday), last week, then months with the year only when it differs',()=>{
 const at=s=>Date.parse(s),g=M.group([
  {key:'a',at:at('2026-12-02T15:00:00Z')},{key:'b',at:at('2026-11-30T06:00:00Z')},  // Monday (New York)
  {key:'c',at:at('2026-11-30T03:00:00Z')},                                          // Sunday night in New York
  {key:'d',at:at('2026-11-23T15:00:00Z')},{key:'e',at:at('2026-11-10T15:00:00Z')},{key:'f',at:at('2026-10-10T15:00:00Z')},
  {key:'g',at:at('2025-12-10T15:00:00Z')},{key:'h',at:0}],{now,dayOf});
 assert.deepEqual(g.map(x=>[x.label,x.entries.map(e=>e.key).join('')]),[['This week','ab'],['Last week','cd'],['November','e'],['October','f'],['December 2025','g'],['Earlier','h']]);
 // a Sunday "today" still belongs to the week that began on Monday
 assert.equal(M.period(at('2026-11-30T03:00:00Z'),{today:'2026-11-29',dayOf}).key,'week');
});

test('scores inside words are hidden, the words around them stay',()=>{
 const cases=[
  ['Label each graph axis. Score: 9/10','Label each graph axis. ▒▒'],
  ['You got 18 out of 20 on this.','You got ▒▒ on this.'],
  ['Grade: B+ — strong thesis.','▒▒ — strong thesis.'],
  ['-2 for late, otherwise fine','▒▒ for late, otherwise fine'],
  ['Explain this example. 12 points','Explain this example. ▒▒'],
  ['Solid B+ work overall','Solid ▒▒ work overall'],
  ['This is an A paper.','This is an ▒▒ paper.'],
  ['You scored 95% on the lab','You scored ▒▒ on the lab'],
  ['Pages 3-5 need citations.','Pages 3-5 need citations.'],
  ['Plan A for the essay works.','Plan A for the essay works.'],
  ['Great use of evidence in part 2.','Great use of evidence in part 2.']
 ];
 for(const [input,want]of cases)assert.equal(M.masked(input),want,input);
 // parts: words and hidden spans, nothing numeric left in the words
 const parts=M.mask('Score: 9/10. Nice.');assert.deepEqual(parts,[{t:'hidden'},{t:'text',v:'. Nice.'}]);
 assert.deepEqual(M.mask(''),[{t:'text',v:''}]);
});

// (review, 2026-12-07) Plain phrasings a teacher uses, a comment that is only a grade, and the work's own score or grade
// standing alone; ordinary numbers and capitals stay; a long hostile comment is masked quickly.
test('scores said in plain words, a bare grade and the work’s own score are hidden; ordinary words stay',()=>{
 const hidden=[
  ['You scored 85 on this.','You scored ▒▒ on this.'],['Grade 92','Grade ▒▒'],['Final grade 88.','Final grade ▒▒.'],
  ['a score of 85','a score of ▒▒'],['your grade is 85','your grade is ▒▒'],['I gave you a 9 for this.','I gave you a ▒▒ for this.'],
  ['You earned a 92.','You earned a ▒▒.'],['a total of 17','a total of ▒▒'],['Rubric score 4','Rubric score ▒▒'],['deducted 5','deducted ▒▒'],
  ['Grade - B','Grade - ▒▒'],['Grade—B','Grade—▒▒'],['earned a B on this','earned a ▒▒ on this'],['Overall: C','Overall: ▒▒'],
  ['85/100 = B','▒▒ = ▒▒'],['Grade: Pass','Grade: ▒▒'],['Grade: Complete','Grade: ▒▒'],
  ['92','▒▒'],['  17 ','▒▒'],['Pass.','▒▒'],['B+','▒▒']
 ];
 for(const [input,want]of hidden)assert.equal(M.masked(input),want,input);
 for(const input of ['Pages 3-5 need citations.','Plan A for the essay works.','See slide 4','In 1945 the war ended','Look at question 4 again',
  'Use Plan B for the lab','Complete the lab report next time','A good start.','Section A needs work'])assert.equal(M.masked(input),input,input);
 // the work's own score or grade, where it stands alone
 const own=(text,known)=>M.mask(text,known).map(p=>p.t==='hidden'?'▒▒':p.v).join('');
 assert.equal(own('Nice work, 92 overall',{score:92}),'Nice work, ▒▒ overall');
 assert.equal(own('17.5 — nice',{score:17.5}),'▒▒ — nice');
 assert.equal(own('Well done. 9!',{score:9}),'Well done. ▒▒!');
 assert.equal(own('Check question 9 again',{score:9}),'Check question 9 again','a one-digit score only at a sentence end');
 assert.equal(own('Solid work. B.',{grade:'B'}),'Solid work. ▒▒.');
 assert.equal(own('Plan B for the lab',{grade:'B'}),'Plan B for the lab');
 assert.equal(own('You reached 88 here',{grade:'88%'}),'You reached ▒▒ here');
 // the digest passes the work's own values on; Show grades still shows the words as written
 const reading={submission_comments:[{author_id:'900',comment:'92, well done.'}],rubric_assessment:{c1:{comments:'Reached 92 here'}}};
 const d=M.digest(reading,{selfId:'7',known:{score:92,grade:'92'}});
 assert.ok(!JSON.stringify(d).replace(/"text":"[^"]*"/g,'').includes('92'),'no 92 in the parts that are drawn');
 assert.deepEqual(M.digest(reading,{selfId:'7',showGrades:true,known:{score:92}}).comments[0].parts,[{t:'text',v:'92, well done.'}]);
 // a long hostile comment (the 4000 characters clean() keeps) is masked in well under a frame
 for(const bad of ['score '.repeat(700),'1/'.repeat(2000),'gave you a '.repeat(380)+'1','a a a '.repeat(700)+'9','- '.repeat(2000)+'5','9'.repeat(4000)]){
  const t=process.hrtime.bigint();M.mask(bad.slice(0,4000),{score:9,grade:'B'});assert.ok(Number(process.hrtime.bigint()-t)/1e6<50,'slow on '+bad.slice(0,12));
 }
});

test('whose comment: own replies are not feedback; peers are told apart only when the teachers are known',()=>{
 const staff=new Set(['900']);
 assert.equal(M.whose({author_id:'7'},'7',staff),'self');
 assert.equal(M.whose({author_id:'900'},'7',staff),'teacher');
 assert.equal(M.whose({author_id:'55'},'7',staff),'peer');
 assert.equal(M.whose({author_id:'55'},'7',new Set()),'other');
 assert.equal(M.whose({author:{id:'7'}},'7',null),'self');
 assert.equal(M.whose({},'7',null),'other');
});

test('a read is digested: own replies dropped, scores hidden unless shown, rubric comments named and in rubric order',()=>{
 const reading={submission_comments:[
  {author_id:'900',comment:'Tighten paragraph three.\n\n\n\nScore: 9/10',created_at:'2026-12-01T15:00:00Z'},
  {author_id:'7',comment:'Thank you!',created_at:'2026-12-01T16:00:00Z'},
  {author_id:'900',comment:'',created_at:'2026-11-30T15:00:00Z',attachment:true,attachments:[{id:'5',filename:'marked.pdf'}]},
  {author_id:'900',comment:'',created_at:'2026-12-01T17:00:00Z',attachment:true},
  {author_id:'900',comment:'   ',created_at:'2026-12-01T18:00:00Z'},
  // a file the teacher hid: api.js keeps the list but empty; no mark, not taken for a recording
  {author_id:'900',comment:'',created_at:'2026-12-01T19:00:00Z',attachment:true,attachments:[]}
 ],rubric_assessment:{c2:{comments:'Cite two sources. 3 points'},c1:{comments:'Clear claim.'},c9:{comments:''},zz:{comments:'Kept.'}}};
 const rubric=[{id:'c1',description:'Thesis'},{id:'c2',description:'Evidence'}];
 const d=M.digest(reading,{selfId:'7',rubric});
 assert.equal(d.comments.length,3);
 assert.deepEqual(d.comments.map(c=>[c.files,c.media]),[[1,false],[0,false],[0,true]],'oldest first; a file; a recording');
 assert.equal(d.comments[1].text,'Tighten paragraph three.\n\nScore: 9/10');
 assert.ok(d.comments[1].parts.some(p=>p.t==='hidden'));
 assert.ok(!JSON.stringify(d.comments[1].parts).includes('9/10'));
 assert.deepEqual(d.rubric.map(r=>[r.label,r.text]),[['Thesis','Clear claim.'],['Evidence','Cite two sources. 3 points'],['Rubric','Kept.']]);
 assert.ok(!JSON.stringify(d.rubric.map(r=>r.parts)).includes('3 points'));
 assert.equal(d.files,1);assert.equal(d.media,true);assert.equal(d.any,true);
 const shown=M.digest(reading,{selfId:'7',rubric,showGrades:true});
 assert.deepEqual(shown.comments[1].parts,[{t:'text',v:'Tighten paragraph three.\n\nScore: 9/10'}]);
 const none=M.digest({submission_comments:[{author_id:'7',comment:'Submitted late, sorry'}],rubric_assessment:{}},{selfId:'7'});
 assert.equal(none.any,false);assert.deepEqual(M.digest(null),{comments:[],rubric:[],files:0,media:false,any:false});
 assert.deepEqual(M.preview(d,20).map(p=>p.t==='hidden'?'▒':p.v).join(''),'Tighten paragraph…');
});

test('what was handed in: only a file Canvas shows in its viewer earns the file mark',()=>{
 const map=M.handedIn([
  {id:'1',course_id:'10',submission:{submission_type:'online_upload',attachments:[{id:'4'}]}},
  {id:'2',course_id:'10',submission:{submission_type:'online_text_entry'}},
  {id:'3',course_id:'10',submission:{submission_type:'student_annotation'}},
  {id:'4',course_id:'10',submission:{}},
  {id:'5',course_id:'10'}
 ]);
 assert.deepEqual([...map.keys()],['10:1','10:2','10:3']);
 assert.equal(M.fileToView(map.get('10:1')),true);
 assert.equal(M.fileToView(map.get('10:2')),false);
 assert.equal(M.fileToView(map.get('10:3')),true);
 assert.equal(M.fileToView(undefined),false);
 assert.deepEqual([...M.staffOf([{id:'10',teachers:[{id:900}]},{id:'11'}]).entries()].map(([k,v])=>[k,[...v]]),[['10',['900']]]);
});

test('rows: cards for written feedback, a quiet fold for the rest, a closed course once, waiting rows keep their place',()=>{
 const entries=M.graded([
  item(1,'2026-12-02T15:00:00Z'),item(2,'2026-12-01T15:00:00Z'),item(3,'2026-11-24T15:00:00Z'),
  item(4,'2026-11-23T15:00:00Z',{courseId:'12'}),item(5,'2026-11-10T15:00:00Z',{courseId:'12'}),
  item(6,'2026-11-09T15:00:00Z'),item(7,'2026-11-08T15:00:00Z')
 ]);
 const results=new Map([
  ['10:1',{state:'ready',data:{submission_comments:[{author_id:'900',comment:'Good.'}]}}],
  ['10:2',{state:'ready',data:{submission_comments:[]}}],
  ['10:3',{state:'loading'}],
  ['12:4',{state:'hidden'}],['12:5',{state:'hidden'}],
  ['10:6',{state:'error',error:'Canvas took too long'}]
 ]);
 const digestOf=(e,data)=>M.digest(data,{selfId:'7'});
 const l=M.layout(entries,results,{limit:6,now,dayOf,digestOf});
 assert.deepEqual(l.closed,['12']);
 assert.deepEqual(l.groups.map(g=>[g.label,g.cards.map(r=>r.key+':'+r.state),g.quiet.map(r=>r.key)]),[
  ['This week',['10:1:ready'],['10:2']],
  ['Last week',['10:3:loading'],[]],
  ['November',['10:6:error'],[]]
 ]);
 assert.equal(l.more,true);assert.equal(l.total,7);assert.equal(l.written,1);assert.equal(l.waiting,1);assert.equal(l.errors,1);
 // one refused read in a course that answered others is a quiet row, not a closed course
 const mixed=M.layout(entries,new Map([...results,['12:5',{state:'ready',data:{}}]]),{limit:6,now,dayOf,digestOf});
 assert.deepEqual(mixed.closed,[]);
 assert.ok(mixed.groups.find(g=>g.label==='Last week').quiet.some(r=>r.key==='12:4'));
 // the module: newest written feedback first, waiting while the newest are still being read
 assert.deepEqual(M.latest(entries,results,{n:3,digestOf}).rows.map(r=>r.key),['10:1']);
 assert.equal(M.latest(entries,results,{n:3,digestOf}).waiting,true);
 assert.equal(M.latest([],new Map(),{digestOf}).waiting,false);
 // a failed or refused read is answered: it does not keep the module waiting
 assert.equal(M.latest(entries.slice(0,2),new Map([['10:1',{state:'error',error:'x'}],['10:2',{state:'hidden'}]]),{n:3,digestOf}).waiting,false);
});

test('the Canvas place for returned work is the student’s own submission page',()=>{
 const o='https://canvas.example.test'; // (any Canvas address: the page passes site.js's)
 assert.equal(M.submissionUrl(o,{courseId:'10',id:'4'},'7'),o+'/courses/10/assignments/4/submissions/7');
 assert.equal(M.submissionUrl(o,{courseId:'10',id:'4'},''),o+'/courses/10/assignments/4');
 assert.equal(M.submissionUrl(o,{courseId:'10',id:'quiz-4'},'7'),'');
});
