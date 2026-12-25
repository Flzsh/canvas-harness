// Grade impact 4.3: Canvas's drop rules, weights that do not total 100 and grading periods (extension/grade-rules.js, and
// the model in grade-impact.js that uses it). Worked examples by hand, and a brute-force check of the drop rules.
'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const R=require('../extension/grade-rules.js'),G=require('../extension/grade-impact.js'),{createClient}=require('../extension/api.js');
// (the Canvas origin the extension serves, read from site.js in a sandbox of its own: no host written here)
const ORIGIN=(()=>{const box={};require('node:vm').runInNewContext(require('node:fs').readFileSync(require('node:path').join(__dirname,'../extension/site.js'),'utf8'),box);return box.ReserveSite.origin();})(),NOW=Date.parse('2026-10-20T15:00:00Z'),user={id:'9'};
const day=n=>new Date(NOW+n*864e5).toISOString(),close=(a,b,msg)=>assert.ok(Math.abs(a-b)<1e-9,`${msg||''} ${a} ~= ${b}`);
const graded=(id,score,points,extra={})=>({id,name:'Done '+id,course_id:'5',grading_type:'points',points_possible:points,submission:{assignment_id:id,user_id:'9',score,workflow_state:'graded',submitted_at:day(-5),posted_at:day(-4)},...extra});
const coming=(id,points,due,extra={})=>({id,name:'Coming '+id,course_id:'5',grading_type:'points',points_possible:points,due_at:due,submission:{assignment_id:id,user_id:'9',score:null,workflow_state:'unsubmitted',submitted_at:null},...extra});
const group=(id,weight,assignments,rules={})=>({id,group_weight:weight,rules,assignments});
function envelope(groups,{weighted=true,score=85,course={},enrollment={},...rest}={}){
 return {origin:ORIGIN,accountId:'9',courseId:'5',course:{id:'5',hide_final_grades:false,multiple_grading_periods_enabled:false,apply_assignment_group_weights:weighted,enrollments:[{type:'student',user_id:'9',computed_current_score:score,...enrollment}],...course},
  groups:groups.map(({assignments,...meta})=>structuredClone(meta)),assignments:groups.flatMap(g=>g.assignments.map(a=>({...structuredClone(a),assignment_group_id:g.id}))),...rest};
}
const model=data=>G.model(data,{showGrades:true});
const mark=(id,score,total)=>({id:String(id),score,total,key:Number(id)});
const pct=list=>{const s=list.reduce((t,m)=>t+m.score,0),p=list.reduce((t,m)=>t+m.total,0);return s/p;};

// ------------------------------------------------------------------------------------------------ reading the rules
test('rules are read as Canvas sends them; anything else is not read',()=>{
 assert.deepEqual(R.readRules(null),{ok:true,active:false,rules:{lowest:0,highest:0,never:[]}});
 assert.deepEqual(R.readRules({}),{ok:true,active:false,rules:{lowest:0,highest:0,never:[]}});
 assert.deepEqual(R.readRules({drop_lowest:2,never_drop:[3,'4']}),{ok:true,active:true,rules:{lowest:2,highest:0,never:['3','4']}});
 assert.deepEqual(R.readRules({drop_highest:'1'}).rules,{lowest:0,highest:1,never:[]});
 assert.equal(R.readRules({never_drop:['5']}).active,false,'never drop alone drops nothing');
 for(const bad of [[],'x',{drop_lowest:-1},{drop_lowest:1.5},{drop_highest:'two'},{never_drop:'1'},{never_drop:['x']},{never_drop:[-1]},{future_rule:true}])assert.equal(R.readRules(bad).ok,false,JSON.stringify(bad));
});

// ------------------------------------------------------------------------------------------------ dropping, by hand
test('drop lowest keeps the set with the best percentage, not the lowest percentages: a 65% goes before a 50%',()=>{
 // 65/100, 5/10, 90/100, drop lowest 1. Dropping the 50% leaves 155/200 = 77.5%; dropping the 65% leaves 95/110 = 86.36%.
 // Canvas (grade_calculator.rb) keeps the best share, so the 65% is the one dropped.
 const marks=[mark(1,65,100),mark(2,5,10),mark(3,90,100)];
 const {kept,dropped}=R.dropMarks(marks,{lowest:1,highest:0,never:[]});
 assert.deepEqual(dropped.map(m=>m.id),['1']);close(pct(kept),95/110);
 const t=R.groupTotals(marks,{lowest:1,highest:0,never:[]});assert.equal(t.score,95);assert.equal(t.possible,110);assert.deepEqual(t.dropped,['1']);
});
test('drop highest keeps the set with the lowest percentage; drop lowest goes first',()=>{
 // 10/10, 6/10, 9/10, 2/10: drop lowest 1 takes the 2; drop highest 1 then takes the 10 → 15/20.
 const marks=[mark(1,10,10),mark(2,6,10),mark(3,9,10),mark(4,2,10)];
 const {kept,dropped}=R.dropMarks(marks,{lowest:1,highest:1,never:[]});
 assert.deepEqual(dropped.map(m=>m.id).sort(),['1','4']);close(pct(kept),15/20);
});
test('never drop: the mark is kept and still weighs in the choice of what is dropped',()=>{
 // 50/100 never drop, 70/100, 90/100, drop lowest 1: the 70 goes (the 50 cannot) → 140/200.
 const {kept,dropped}=R.dropMarks([mark(1,50,100),mark(2,70,100),mark(3,90,100)],{lowest:1,highest:0,never:['1']});
 assert.deepEqual(dropped.map(m=>m.id),['2']);close(pct(kept),.7);
 // every mark never drop: nothing goes
 assert.deepEqual(R.dropMarks([mark(1,1,10),mark(2,9,10)],{lowest:1,highest:0,never:['1','2']}).dropped,[]);
});
test('more to drop than there are marks: one mark always stays, and drop highest is let go when both would empty the group',()=>{
 const marks=[mark(1,4,10),mark(2,9,10),mark(3,7,10)];
 let r=R.dropMarks(marks,{lowest:5,highest:0,never:[]});assert.deepEqual(r.kept.map(m=>m.id),['2']);
 r=R.dropMarks(marks,{lowest:2,highest:1,never:[]});assert.deepEqual(r.kept.map(m=>m.id),['2'],'drop highest is let go');
 r=R.dropMarks(marks,{lowest:0,highest:3,never:[]});assert.equal(r.kept.length,3,'drop highest that would take every mark is let go');
});
test('ties are broken by the assignment id, as Canvas does',()=>{
 const {dropped}=R.dropMarks([mark(7,5,10),mark(3,5,10),mark(9,8,10)],{lowest:1,highest:0,never:[]});
 assert.equal(dropped.length,1);assert.ok(['3','7'].includes(dropped[0].id));
 // the same marks in another order drop the same one
 const again=R.dropMarks([mark(9,8,10),mark(3,5,10),mark(7,5,10)],{lowest:1,highest:0,never:[]});assert.equal(again.dropped[0].id,dropped[0].id);
});
test('marks worth no points are rated by score alone',()=>{
 const {kept}=R.dropMarks([mark(1,2,0),mark(2,5,0),mark(3,1,0)],{lowest:1,highest:0,never:[]});assert.deepEqual(kept.map(m=>m.id).sort(),['1','2']);
});

// ------------------------------------------------------------------------------------------------ dropping, every case
// Brute force over every subset: keep the (n - lowest) marks with the best share (never-drop marks counted alongside),
// then of those the (kept - highest) with the worst. Compared by the share left, so two equal sets both pass.
function choose(list,k){const out=[];const go=(i,acc)=>{if(acc.length===k){out.push(acc.slice());return;}for(let j=i;j<list.length;j++){acc.push(list[j]);go(j+1,acc);acc.pop();}};go(0,[]);return out;}
function oracle(marks,{lowest,highest,never}){
 const cant=marks.filter(m=>never.includes(m.id)),free=marks.filter(m=>!never.includes(m.id));
 if(!free.length||!lowest&&!highest)return pct(marks);
 if(lowest>=free.length)lowest=free.length-1;if(lowest+highest>=free.length)highest=0;
 const share=set=>pct([...set,...cant]);
 let best=null;for(const s of choose(free,free.length-lowest))if(!best||share(s)>share(best))best=s;
 let worst=null;for(const s of choose(best,best.length-highest))if(!worst||share(s)<share(worst))worst=s;
 return share(worst);
}
test('the drop rules match a brute-force search on 600 random groups',()=>{
 let seed=20261206;const rnd=n=>{seed=(seed*1103515245+12345)%2147483648;return seed%n;};
 for(let run=0;run<600;run++){
  const n=1+rnd(7),marks=[];for(let i=0;i<n;i++){const total=1+rnd(40);marks.push(mark(100+rnd(900)*10+i,rnd(total+3),total));}
  const never=rnd(3)===0?[marks[rnd(n)].id]:[],rules={lowest:rnd(4),highest:rnd(3),never};
  const {kept}=R.dropMarks(marks,rules);
  close(pct(kept),oracle(marks,rules),JSON.stringify({marks,rules}));
 }
});

// ------------------------------------------------------------------------------------------------ groups and periods
test('weighted groups: weights under 100 are scaled up, over 100 are not scaled down, an empty group is left out',()=>{
 close(R.combineGroups([{score:40,possible:50,weight:40},{score:9,possible:10,weight:40}],true),85);
 close(R.combineGroups([{score:40,possible:50,weight:60},{score:9,possible:10,weight:60}],true),102);
 close(R.combineGroups([{score:40,possible:50,weight:50},{score:0,possible:0,weight:50}],true),80);
 assert.equal(R.combineGroups([{score:0,possible:0,weight:50}],true),null);
 assert.equal(R.combineGroups([{score:5,possible:10,weight:0}],true),null);
 close(R.combineGroups([{score:40,possible:50},{score:9,possible:10}],false),49/60*100);
});
test('weighted periods: periods with marks by weight, scaled up to 100 when those weights total less',()=>{
 close(R.combinePeriods([{grade:80,weight:50},{grade:90,weight:50}]),85);
 close(R.combinePeriods([{grade:80,weight:50},{grade:null,weight:50}]),80,'a period with no marks is left out');
 close(R.combinePeriods([{grade:80,weight:30},{grade:90,weight:30}]),85);
 close(R.combinePeriods([{grade:80,weight:60},{grade:90,weight:60}]),102);
 assert.equal(R.combinePeriods([{grade:null,weight:50}]),null);assert.equal(R.combinePeriods([{grade:80,weight:0}]),0);
});

// ------------------------------------------------------------------------------------------------ the model
test('a group with drop lowest: Canvas\'s grade is reproduced and a what-if at 0 is the mark dropped',()=>{
 // 8/10 and 9/10, drop lowest 1: Canvas shows 90 (the 8 is dropped). A coming 10-point quiz at 0 is dropped itself (85:
 // the 8 is back); at full marks the 8 stays dropped (95).
 const m=model(envelope([group('1',100,[graded('1',8,10),graded('2',9,10),coming('3',10,day(3))],{drop_lowest:1})],{score:90}));
 assert.equal(m.supported,true);close(m.current,90);
 const u=m.upcoming[0];assert.equal(u.drops,true);const imp=m.impact(u);close(imp.at(0),85);close(imp.at(1),95);close(imp.at(.5),85,'5/10 is dropped too');
 // the least score that gives 90: 9/10 (a straight line from 85 to 95 would say 5/10, which is dropped)
 const need=G.needFor(m,[u],new Map(),90);assert.equal(need.reach,true);close(need.f,.9);
 assert.equal(model(envelope([group('1',100,[graded('1',8,10),graded('2',9,10)],{drop_lowest:1})],{score:85})).reason,'mismatch','the sum without the drop is not Canvas\'s');
});
test('a group with drop highest and never drop is reproduced',()=>{
 const m=model(envelope([group('1',100,[graded('1',10,10),graded('2',6,10),graded('3',8,10),coming('4',10,day(2))],{drop_highest:1,never_drop:['1']})],{score:80}));
 // the 10 cannot go, so the 8 goes: 16/20 = 80
 assert.equal(m.supported,true);close(m.current,80);
});
test('weights that total less than 100 are read as Canvas scales them',()=>{
 const m=model(envelope([group('1',40,[graded('1',40,50),coming('2',50,day(3))]),group('2',40,[graded('3',9,10)])],{score:85}));
 assert.equal(m.supported,true);close(m.current,85);close(m.impact(m.upcoming[0]).at(0),(20/50*100*40+90*40)/80);
});
test('the current grading period: weighed against that period\'s grade, with only that period\'s work',()=>{
 const periodOf=(extra={})=>envelope([group('1',50,[graded('1',40,50),coming('2',50,day(3))]),group('2',50,[graded('3',9,10)])],{score:70,course:{multiple_grading_periods_enabled:true},enrollment:{current_grading_period_id:'7',current_grading_period_title:'Fall term',current_period_computed_current_score:85},period:{id:'7',title:'Fall term'},...extra});
 const m=model(periodOf());assert.equal(m.supported,true);close(m.current,85);assert.equal(m.scope,'period');assert.equal(m.periodId,'7');assert.equal(m.period,'Fall term');
 // the course total (70) is not the period's grade; another period's id is refused; a period with no reader is refused
 assert.equal(model(periodOf({period:{id:'8',title:'x'}})).reason,'period');
 const bare=periodOf();delete bare.period;assert.equal(model(bare).reason,'period');
 const over=periodOf();over.course.enrollments[0].current_period_override_score=90;assert.equal(model(over).supported,false);
 // the dashboard's course must be the same period for the model to be shown
 const ctx=(c)=>({s:{showGrades:true,timeZone:'America/New_York'},state:{courseId:'all'},workspace:'grades',user,courses:[{id:'5',name:'Chemistry',shortName:'Chem',score:85,scoreScope:'current-period',hideFinalGrades:false,gradingPeriodId:'7',color:'#3366aa',...c}],items:[],now:NOW,gradeImpactRevision:'snapshot-1'});
 const helpers={E:v=>String(v),formatDate:v=>v.slice(5,10),icon:()=>'',scoreText:c=>c.score+'%',gradePeriodLabel:()=>'Fall term',assignmentLink:item=>item.id};
 const ready={owner:'9',get:()=>({state:'ready',model:m})};
 assert.match(G.render(ctx({}),helpers,ready),/gi-strip/);
 // the room's head: the period's name in an element of its own, so the grade beside it is a piece of grade characters
 // only (Screen sharing makes up a letter grade only in such a piece; with the name in the same piece the letter stayed)
 const room=G.render({...ctx({grade:'B'}),state:{courseId:'5'}},helpers,ready),head=room.match(/<p class="gi-grade">(.*?)<\/p>/)?.[1]||'';
 assert.match(head,/^<span class="gi-term">Fall term<\/span>( · B · 85(?:\.\d+)?%)$/);assert.match(head.replace(/^<span[^>]*>[^<]*<\/span>/,''),/^[\sA-F+\-·\d.%]+$/);
 for(const c of [{gradingPeriodId:'8'},{scoreScope:'overall',gradingPeriodId:null}])assert.doesNotMatch(G.render(ctx(c),helpers,ready),/gi-strip-head/,JSON.stringify(c));
});
test('a total over weighted periods: each period\'s grade by its weight, held against the total Canvas shows',()=>{
 const whole=(score,list,extra={})=>envelope([group('1',0,[graded('1',40,50),coming('2',50,day(3)),graded('3',9,10),coming('4',10,day(4))])],{weighted:false,score,course:{multiple_grading_periods_enabled:true},enrollment:{totals_for_all_grading_periods_option:true},periods:{hidden:false,weighted:true,list},...extra});
 const two=[{id:'1',weight:50,ids:['1','2']},{id:'2',weight:50,ids:['3','4']}];
 // period 1 80%, period 2 90% → 85 (the plain sum would be 49/60 = 81.67)
 const m=model(whole(85,two));assert.equal(m.supported,true);close(m.current,85);assert.equal(m.pretendOk,false,'a pretend assignment has no period to go in');
 const u=m.upcoming.find(x=>x.id==='2');close(m.impact(u).at(0),(40*50+90*50)/100);close(m.impact(u).at(1),(90*50+90*50)/100);
 assert.equal(m.project([],[{group:0,points:10,f:1}]),null);
 // a total that is neither reading is refused; so is a total Canvas does not show the student
 assert.equal(model(whole(83,two)).supported,false);
 const shut=whole(85,two);shut.course.enrollments[0].totals_for_all_grading_periods_option=false;assert.equal(model(shut).reason,'hidden');
 assert.equal(model(whole(85,two,{periods:{hidden:true}})).reason,'hidden');
 // unweighted periods: the total is the whole course's work
 const plain=model(whole(49/60*100,[],{periods:{hidden:false,weighted:false,list:[]}}));assert.equal(plain.supported,true);assert.equal(plain.pretendOk,true);
 // Canvas's own word on weighted periods decides the reading: said weighted, the plain sum is not taken even if it fits
 const said=whole(85,two);said.course.has_weighted_grading_periods=true;close(model(said).current,85);
 const saidPlain=whole(49/60*100,two);saidPlain.course.has_weighted_grading_periods=true;assert.equal(model(saidPlain).supported,false);
 saidPlain.course.has_weighted_grading_periods=false;assert.equal(model(saidPlain).supported,true);
});

// ------------------------------------------------------------------------------------------------ reading periods
test('loadPeriods asks Canvas only for what the grade shown needs',async()=>{
 const run=async(enrollment,periods=[],extra={})=>{const calls=[];const list=async url=>{calls.push(['list',url]);return url.includes('grading_period_id=')?[{id:'1',assignments:[{id:url.includes('grading_period_id=2')?'31':'11',name:'x'}]}]:[];};const request=async url=>{calls.push(['request',url]);return {data:{grading_periods:periods}};};
  const out=await R.loadPeriods({course:{enrollments:[{type:'student',...enrollment}],...extra},id:'5',list,request});return {out,calls};};
 // a current period: that period's groups with their work and the student's marks, one request
 let {out,calls}=await run({current_grading_period_id:7,current_grading_period_title:'Fall'});
 assert.deepEqual(calls,[['list','/api/v1/courses/5/assignment_groups?include[]=assignments&include[]=submission&grading_period_id=7&scope_assignments_to_student=true&per_page=100']]);
 assert.deepEqual(out.period,{id:'7',title:'Fall'});assert.deepEqual(out.groups,[{id:'1'}]);assert.deepEqual(out.assignments,[{id:'11',name:'x',assignment_group_id:'1'}]);
 // no period current and the total hidden from the student: nothing is read
 ({out,calls}=await run({}));assert.deepEqual(calls,[]);assert.deepEqual(out,{groups:[],assignments:[],periods:{hidden:true}});
 // the total shown, periods not weighted: the periods, then the whole course
 ({out,calls}=await run({totals_for_all_grading_periods_option:true},[{id:'1',weight:null},{id:'2',weight:0}]));
 assert.deepEqual(calls.map(c=>c[1].split('?')[0]),['/api/v1/courses/5/grading_periods','/api/v1/courses/5/assignment_groups','/api/v1/courses/5/assignments']);assert.deepEqual(out.periods,{hidden:false,weighted:false,list:[]});
 // weighted periods: each period's work too
 ({out,calls}=await run({totals_for_all_grading_periods_option:true},[{id:'1',weight:40},{id:'2',weight:60}]));
 assert.equal(calls.length,5);assert.deepEqual(out.periods.list,[{id:'1',weight:40,ids:['11']},{id:'2',weight:60,ids:['31']}]);
 // Canvas's own word (has_weighted_grading_periods) wins over the periods' weights
 ({out,calls}=await run({totals_for_all_grading_periods_option:true},[{id:'1',weight:40},{id:'2',weight:60}],{has_weighted_grading_periods:false}));
 assert.deepEqual(calls.map(c=>c[1].split('?')[0]),['/api/v1/courses/5/assignment_groups','/api/v1/courses/5/assignments']);assert.equal(out.periods.weighted,false);
 // Canvas refuses the list of periods: nothing handed on (the model then refuses the course, as before)
 const refused=await R.loadPeriods({course:{enrollments:[{type:'student',totals_for_all_grading_periods_option:true}]},id:'5',list:async()=>[],request:async()=>{throw Object.assign(Error('403'),{name:'CanvasError'});}});
 assert.deepEqual(refused,{groups:[],assignments:[]});
 assert.equal(model(envelope([],{course:{multiple_grading_periods_enabled:true},enrollment:{totals_for_all_grading_periods_option:true},...refused})).reason,'period');
 // an abort is not swallowed
 await assert.rejects(R.loadPeriods({course:{enrollments:[{type:'student',totals_for_all_grading_periods_option:true}]},id:'5',list:async()=>[],request:async()=>{throw Object.assign(Error('stop'),{name:'AbortError'});}}),/stop/);
});
test('the grade impact API reads the current period through Canvas\'s own scoped groups, and the model weighs it',async()=>{
 const course={id:'5',hide_final_grades:false,multiple_grading_periods_enabled:true,apply_assignment_group_weights:false,enrollments:[{type:'student',user_id:'9',computed_current_score:60,current_grading_period_id:'7',current_grading_period_title:'Fall',current_period_computed_current_score:80}]};
 const rows=[{id:'1',name:'Tests',group_weight:0,rules:{drop_lowest:1},assignments:[graded('1',8,10),graded('2',6,10),graded('3',4,10),coming('4',10,day(3))]}];
 const seen=[];const response=body=>({ok:true,status:200,headers:{get:n=>n==='content-type'?'application/json':null},text:async()=>JSON.stringify(body)});
 const client=createClient({fetchImpl:async url=>{const u=new URL(url);seen.push(u.pathname+u.search);
  if(u.pathname.endsWith('/profile'))return response(user);if(u.pathname==='/api/v1/courses')return response([course]);
  if(u.pathname==='/api/v1/courses/5/assignment_groups'&&u.searchParams.get('grading_period_id')==='7'&&u.searchParams.get('scope_assignments_to_student')==='true')return response(rows);
  throw Error('Unexpected endpoint '+url);}});
 const data=await client.loadGradeImpact('5',{user});
 assert.deepEqual(data.period,{id:'7',title:'Fall'});assert.equal(data.assignments.length,4);assert.ok(seen.every(s=>!s.includes('grading_periods')));
 // 8, 6 and 4 of 10 with drop lowest 1: Canvas keeps 8 and 6, 14/20 = 70. A period grade of 80 is not that, so the
 // course is refused; at 70 it is weighed.
 assert.equal(model(data).supported,false);
 course.enrollments[0].current_period_computed_current_score=70;const again=model(await client.loadGradeImpact('5',{user}));assert.equal(again.supported,true);close(again.current,70);
});
