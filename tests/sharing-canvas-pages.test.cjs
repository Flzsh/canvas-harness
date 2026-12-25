'use strict';
// Screen sharing (demo-mode.js) on Canvas's own pages: no real grade is left while it is on, as Canvas prints them. The
// shapes are those of Canvas's public source: the file and the line stand beside each. (The courses and grades are made up.)
const nodeTest=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
require('../extension/core.js');
const D=require('../extension/demo-mode.js');
const {createDOM}=require('./addons-fixture.cjs');
const test=(name,fn)=>nodeTest(name,async t=>{try{return await fn(t);}finally{D._restore();D._pass(createDOM('<html><body></body></html>').body,{on:false,courses:false,known:null});}});
const flat=el=>el.textContent.replace(/\s+/g,' ').trim(),SEEDS=[...Array(30)].map((_,i)=>i+1);
// (the made-up percents are whole ones from 66 to 98: the real ones here lie under them or between two of them)
// the page passed over with every seed: what `real` names is never there, a letter does not stay the same letter every time,
// and off it is Canvas's page again to the last character
function covered(html,{real,same=[],letters=[],check}){
 const kept=new Map(letters.map(s=>[s,new Set()]));
 for(const seed of SEEDS){
  const doc=createDOM('<html lang="en"><body>'+html+'</body></html>'),before=doc.body.outerHTML,was=new Map(letters.map(s=>[s,flat(doc.querySelector(s))]));
  D._pass(doc.body,{on:true,courses:false,seed,known:null});
  const now=flat(doc.body);
  for(const r of real)assert.ok(!now.includes(r),`seed ${seed}: "${r}" still in: ${now}`);
  for(const w of same)assert.ok(now.includes(w),`seed ${seed}: "${w}" is gone from: ${now}`);
  for(const s of letters){const text=flat(doc.querySelector(s));assert.match(text,/[A-F][+−-]?/);kept.get(s).add(text!==was.get(s));}
  check?.(doc,seed);
  const once=doc.body.outerHTML;D._pass(doc.body,{});assert.equal(doc.body.outerHTML,once,'a second pass changes nothing');
  D._restore();assert.equal(doc.body.outerHTML,before,'off: as Canvas printed it');
 }
 for(const [s,seen] of kept)assert.ok(seen.has(true),s+': the letter is made up');
}

// ui/features/grade_summary/react/GradeSummary/AssignmentTableRows/*.tsx, in <div id="grade-summary-react"> (grade_summary.html.erb:141)
const NEW_TABLE=`<div id="grade-summary-react"><table><tbody>
<tr data-testid="assignment-row"><td><span><a data-testid="assignment-link" href="#">Lab 3/4</a></span><span>Labs 25%</span></td><td>Sep 12 at 11:59pm</td><td>Graded</td><td><span><div><span tabindex="0" role="button"><span>18.5/20</span></span></div></span><span><div data-testid="grade-is-unread"><span>Your grade has been updated</span></div></span></td><td></td><td><button aria-expanded="false"><span>Assignment Statistics</span></button></td></tr>
<tr data-testid="assignment-row" class="letter"><td><a href="#">Essay</a></td><td></td><td></td><td><span class="b" role="button"><span>B−</span></span><div data-testid="grade-is-unread"><span>Your grade has been updated</span></div></td></tr>
<tr data-testid="assignment-row"><td><a href="#">Quiz</a></td><td></td><td></td><td><span role="button"><span>-/15</span></span></td></tr>
<tr data-testid="agtotal-Tests (40%)"><td colspan="3"><span>Tests (40%)</span></td><td><span>92.35%</span></td><td><span>46.18/50</span></td><td></td></tr>
<tr data-testid="gradingPeriod-4"><td colspan="3"><span>Term 1</span></td><td><span>N/A</span></td><td class="p"><span>A−</span></td><td></td></tr>
<tr data-testid="total_row"><td colspan="3"><span>Total</span></td><td><span>91.6%</span></td><td><span>1,224.5/1,336.7</span></td><td></td></tr>
</tbody></table></div>
<div id="student-grades-right-content"><div class="student_assignment final_grade">
          Total:
            <span class="grade">91.6%</span>
              (<span class="letter_grade" id="final_letter_grade_text">A-</span>)
        </div></div>`;
test('Canvas\'s new grades table: scores, groups, periods and the total are made up; names, dates and what is not graded stay',()=>{
 covered(NEW_TABLE,{real:['18.5','92.35','46.18','91.6','1,224.5'],same:['Lab 3/4','Labs 25%','Sep 12 at 11:59pm','-/15','Tests (40%)','N/A','/50','/1,336.7','Your grade has been updated'],letters:['.b','.p','.letter_grade'],
  check(doc,seed){
   // (the letter in brackets goes with the made-up percent beside it)
   const pct=flat(doc.querySelector('.final_grade .grade'));assert.equal(pct,D.fakeGrade('91.6%','91.6%',seed));
   assert.equal(flat(doc.querySelector('.letter_grade')),D.letterFor(D.fakePct(91.6,seed)));
  }});
});

// ui/features/widget_dashboard/react/components/widgets/CourseGradesWidget/CourseGradeCard.tsx:112-122, .../RecentGradesWidget/GradeDisplay.tsx:78-93, .../RubricSection.tsx:73-85
const WIDGETS=`<div id="content"><div role="listitem" aria-label="Chemistry" data-testid="course-grade-card-101"><span data-testid="course-101-grade">57%</span><button data-testid="hide-single-grade-button-101"><span>Hide grade for Chemistry</span></button><span data-testid="course-101-name">Chemistry</span><span data-testid="course-101-code">CHEM 101</span></div>
<div data-testid="course-grade-card-102"><span class="b" data-testid="course-102-grade">B+</span></div><div><span data-testid="course-103-grade">N/A</span><span data-testid="course-104-grade">•••</span></div>
<div data-testid="grade-item-7"><span data-testid="grade-timestamp-7">Graded 2 days ago</span><div data-testid="grade-display-7"><span data-testid="grade-percentage-7">18.5/20</span><span data-testid="course-grade-label-7">Course grade: 57%</span></div></div>
<div data-testid="grade-display-8"><span data-testid="grade-percentage-8">61%</span><span class="l" data-testid="course-grade-label-8">Course grade: B+</span></div>
<span data-testid="rubric-criterion-description-1">Reasoning</span><span data-testid="rubric-criterion-points-1">4/5 pts</span></div>`;
test('the new dashboard\'s grade widgets: a course\'s grade, a returned grade and its rubric are made up; a grade the student hid stays hidden',()=>{
 covered(WIDGETS,{real:['57%','18.5','61%','4/5'],same:['Chemistry','CHEM 101','N/A','•••','Graded 2 days ago','/20','Course grade: ','/5 pts'],letters:['.b','.l']});
});

// app/views/gradebooks/grade_summary.html.erb:36-54, 230-309, 479 and grade_summary/jquery/index.jsx:454-466, 556-577
const TIP='<span class="tooltip_wrap right"><span class="tooltip_text score_teaser">Click to test a different score</span></span>\n<span class="screenreader-only" role="button">Click to test a different score</span>\n';
const row=(grade,rest='')=>`<tr class="student_assignment assignment_graded"><th class="title"><a href="#">Lab report</a></th><td class="assignment_score" title="Click to test a different score"><div class="score_holder"><span class="tooltip"><span class="grade" tabindex="0">\n${TIP}${grade}\n</span>${rest}</span><div style="display: none;"><span class="submission_status">graded</span></div></div></td></tr>`;
const OLD_TABLE=`<table id="grades_summary"><tbody>${row('18.5','\n<span>/ 20</span>')}${row('','\n<span class="score_value">\n 17.25 B+\n</span>')}${row('88.5%')}${row('-','\n<span>/ 15</span>')}
<tr class="student_assignment hard_coded group_total"><th class="title">Labs</th><td class="assignment_score"><span class="tooltip"><span class="grade">92.35%</span></span></td><td class="details"><span class="possible points_possible">46.18 / 50.00</span></td></tr>
<tr class="student_assignment hard_coded final_grade"><th class="title">Total</th><td class="assignment_score"><span class="tooltip"><span class="grade">91.6%</span></span></td><td class="details"><span class="possible points_possible">1,224.50 / 1,336.70</span></td></tr></tbody></table>`;
test('the old grades page as Canvas prints it, the words for a screen reader inside each score: scores, letters and earned points are made up',()=>{
 covered(OLD_TABLE,{real:['18.5','17.25','88.5','92.35','46.18','91.6','1,224.50'],same:['Click to test a different score','/ 20','/ 15','/ 50.00','/ 1,336.70','Total'],letters:['.score_value']});
});

// users/grades.html.erb:20-30; assignment_index/jst/_assignmentListItemScore.handlebars; quizzes/_quiz_submission.html.erb:98-106, _submission_version_score.html.erb:19-24,
// _quiz_right_side.html.erb:50-60; courses/_recent_event.html.erb:78-97; planner/components/GradesDisplay/index.tsx:93
const OTHERS=`<table class="course_details student_grades"><tr><td class="course"><a href="#">Chemistry</a></td><td class="percent">\n      92.35%\n    </td></tr></table><div id="previous_courses"><table class="summary"><tr><td>Algebra II</td><td>87.4%</td></tr></table></div>
<div class="ig-details__item js-score"><span class="non-screenreader" aria-hidden="true"><span class="score-display"><b>18.5</b>/20 pts</span>&nbsp;|&nbsp;<span class="grade-display"><strong>B+</strong></span></span><span class="screenreader-only">Score: 18.5 out of 20 points. Grade: B+</span></div><div class="ig-details__item js-score"><span class="non-screenreader">15 pts</span></div>
<div class="quiz_score">\n  Score for this quiz:\n  <span class="score_value">18.5</span> out of 20\n</div><div id="quiz-submission-version-table"><table><tr><td>Attempt 2</td><td>12 minutes</td><td><span class="screenreader-only">Score:</span>\n<span>16.5 out of 20</span></td></tr></table></div>
<div id="right-side"><table class="summary"><tr><th>Time:</th><td>12 minutes</td></tr><tr><th>Kept Score:</th><td>18.5 out of 20</td></tr></table>
<ul class="right-side-list events"><li class="event"><a href="#"><div class="event-details"><b class="event-details__title">Lab 2/3</b><p>Chemistry</p><p>\n 18.5 out of 20\n &bullet;\n Dec 3 at 11:59pm\n</p></div></a></li><li class="event"><a href="#"><div class="event-details"><p class="l">\n B+\n \u2022\n Dec 4 at 11:59pm\n</p></div></a></li><li class="event"><div class="event-details"><p>15 points \u2022 Dec 9 at 8am</p></div></li></ul></div>
<div data-testid="my-grades-score">91.62%</div>`;
test('the other pages: all grades, the assignments, a quiz, the feedback beside the dashboard and the list view\'s grades',()=>{
 covered(OTHERS,{real:['92.35','87.4','18.5','16.5','91.62'],same:['Algebra II','/20 pts','15 pts','out of 20','Attempt 2','12 minutes','Lab 2/3','Dec 3 at 11:59pm','Dec 4 at 11:59pm','15 points \u2022 Dec 9 at 8am'],letters:['.grade-display','.l']});
});

test('what has no number to make up is out of sight, and so is a grade on a Canvas in another language; only while it is on',()=>{
 const css=D._css;
 assert.match(css,/html\[data-rd-demo\] :is\([^{}]*\.react-rubric[^{}]*\)[^{}]*\{visibility:hidden!important\}/);for(const s of ['.rubric_assessments','.user_points','.myScore'])assert.ok(css.includes(s),s);
 assert.match(css,/html\[data-rd-demo\]\[lang\]:not\(\[lang\^="en"\]\) :is\(#grades_summary \.grade,/);
 assert.match(css,/html\[data-rd-demo\] :is\(#grade_entry,\[data-testid\^="what_if_score_input_"\]\)\{-webkit-text-security:disc\}/);
 // (every rule for Canvas's own page asks for the mark that stands on the page only while it is on)
 const parts=text=>{let depth=0,from=0;const out=[];for(let i=0;i<=text.length;i++){const c=text[i];if(c==='(')depth++;else if(c===')')depth--;else if(i===text.length||c===','&&!depth){out.push(text.slice(from,i));from=i+1;}}return out;};
 let rules=0;for(const rule of css.split('}').filter(r=>/visibility:hidden|text-security/.test(r)))for(const part of parts(rule.slice(0,rule.indexOf('{')))){rules++;assert.match(part,/^html\[data-rd-demo\]/,part);}
 assert.ok(rules>=6,String(rules));
});

// The whole of demo-mode.js on such a page, as the browser runs it: what it does when it is off, and how it holds while Canvas (React) draws again.
async function page({on,html,path:pathname='/'}){
 const doc=createDOM('<html lang="en"><head></head><body>'+html+'</body></html>'),seen=[],timers=[];
 doc.nodeType??=9;doc.childNodes??=[doc.documentElement];
 class Observer{constructor(fn){this.fn=fn;seen.push(this);}observe(target,how){this.target=target;this.how=how;}disconnect(){this.target=null;}}
 const saved={'reserve:demo':{on,courses:false,seed:5,known:null}},env=vm.createContext({URL,WeakRef,JSON,console,document:doc,MutationObserver:Observer,location:{origin:'https://school.instructure.com',pathname},
  ReserveSite:{vanillaPage:()=>/\/assignments\/\d/.test(pathname)},setTimeout:()=>0,clearTimeout(){},setInterval:fn=>(timers.push(fn),timers.length),clearInterval(){},
  chrome:{storage:{local:{get:async k=>typeof k==='string'?{[k]:saved[k]}:{},set:async()=>{}},onChanged:{addListener(){}}}}});
 vm.runInContext('globalThis.window=globalThis;',env);vm.runInContext(fs.readFileSync(path.join(__dirname,'../extension/demo-mode.js'),'utf8'),env);
 for(let i=0;i<5;i++)await null;
 return {doc,env,watching:()=>seen.filter(o=>o.target),tell:records=>seen.filter(o=>o.target).forEach(o=>o.fn(records))};
}
test('while Canvas draws again and again the grade stays covered; off, the page is not read, watched or changed',async()=>{
 const off=await page({on:false,html:WIDGETS+NEW_TABLE}),as=createDOM('<html lang="en"><head></head><body>'+WIDGETS+NEW_TABLE+'</body></html>').body.outerHTML;
 assert.equal(off.watching().length,0);assert.equal(off.doc.body.outerHTML,as);assert.equal(off.doc.querySelector('[data-rd-demo-style]'),null);
 const on=await page({on:true,html:WIDGETS+NEW_TABLE}),find=s=>on.doc.querySelector(s),grade=()=>find('[data-testid="course-101-grade"]'),made=flat(grade());
 assert.equal(on.watching().length,1);assert.notEqual(made,'57%');assert.match(made,/^\d+%$/);
 // React writes the same words again into the same place, then other ones, then hides the grade and shows it again
 const say=(el,text)=>{const n=el.childNodes[0];n.nodeValue=text;on.tell([{type:'characterData',target:n}]);return flat(el);};
 assert.equal(say(grade(),'57%'),made);assert.notEqual(say(grade(),'95%'),'95%');assert.equal(say(grade(),'•••'),'•••');assert.equal(say(grade(),'57%'),made);
 // it takes the whole row away and draws a new one
 const body=find('#grade-summary-react tbody'),tr=on.doc.createElement('tr');tr.setAttribute('data-testid','total_row');tr.innerHTML='<td><span>Total</span></td><td><span>93.4%</span></td><td><span>187/200</span></td>';
 body.append(tr);on.tell([{type:'childList',target:body,addedNodes:[tr]}]);assert.ok(!/93\.4|187\//.test(flat(tr)),flat(tr));assert.match(flat(tr),/^Total\s*\d+\.\d%\s*\d+\/200$/);
});

test('Canvas\'s own assignment pages are left as they are, with it on as well: nothing is read, watched or covered there',async()=>{
 // (assignments_show_student/react/components/GradeDisplay.jsx:122-131)
 const at=await page({on:true,path:'/courses/7/assignments/12',html:'<span data-testid="grade-display"><span class="points-value"><strong>18.5/20</strong> Points</span></span>'});
 assert.equal(at.watching().length,0);assert.equal(flat(at.doc.body),'18.5/20 Points');
});

// From the page's first frame: feature-loader.js comes with the page, demo-mode.js only once the worker has answered.
function opened({mark='1',path:pathname='/courses/7/grades',on=true}={}){
 const doc=createDOM('<html lang="en"><head></head><body><b data-testid="course-101-grade">57%</b></body></html>'),site=new Map(mark?[['reserve:demo-on',mark]]:[]),read=[],clock=[];
 doc.nodeType??=9;doc.childNodes??=[doc.documentElement];doc.addEventListener=()=>{};doc.dispatchEvent=()=>true;let answer;
 const later=(fn,ms)=>{clock.push([ms||0,fn]);return clock.length;},store={'reserve:demo':{on,courses:false,seed:5,known:null}},env=vm.createContext({
  URL,WeakRef,JSON,console:{warn(){}},document:doc,MutationObserver:class{observe(){}disconnect(){}},Event:class{},setTimeout:later,clearTimeout(){},setInterval:()=>1,clearInterval(){},
  location:{origin:'https://school.instructure.com',href:'https://school.instructure.com'+pathname,pathname},ReserveSite:{supported:()=>true,vanillaPage:()=>/\/assignments\/\d/.test(pathname)},
  ReserveFeatures:{earlyReady:Promise.resolve(),resolve:()=>({enabled:[]}),enabled:()=>false},localStorage:{getItem:k=>(read.push(k),site.get(k)??null),setItem:(k,v)=>site.set(k,v),removeItem:k=>site.delete(k)},
  chrome:{runtime:{sendMessage:()=>new Promise((yes,no)=>{answer=v=>v instanceof Error?no(v):yes(v);})},storage:{local:{get:async k=>typeof k==='string'?{[k]:store[k]}:{},set:async()=>{}},onChanged:{addListener(){}}}}});
 const run=file=>vm.runInContext(fs.readFileSync(path.join(__dirname,'../extension',file),'utf8'),env),settle=async()=>{for(let i=0;i<20;i++)await new Promise(setImmediate);};
 vm.runInContext('globalThis.window=globalThis;globalThis.top=globalThis;',env);run('feature-loader.js');
 return {doc,site,read,run,settle,grade:()=>flat(doc.querySelector('b')),sheets:()=>[...doc.documentElement.children].filter(el=>el.tagName==='STYLE'&&/^html[^[]*\{visibility:hidden!important\}$/.test(el.textContent)),
  async say(v){await settle();answer(v);await settle();},pass(ms){for(const [at,fn] of clock.splice(0))if(at<=ms)fn();else clock.push([at-ms,fn]);}};
}
test('a page opened while it is on is unseen from its first frame until the grade on it is covered',async()=>{
 const p=opened();assert.equal(p.sheets().length,1,'before the worker has said anything');assert.equal(p.grade(),'57%');
 // (Home has its own cover over Canvas's page meanwhile, and that one is seen)
 assert.equal(p.sheets()[0].textContent,'html:not(.reserve-startup-active){visibility:hidden!important}');
 p.run('demo-mode.js');assert.equal(p.sheets().length,1,'the same sheet, taken over');assert.ok(!p.sheets()[0].hasAttribute('data-rd-demo-wait'));
 await p.settle();assert.equal(p.sheets().length,0);assert.notEqual(p.grade(),'57%');
 await p.say({ok:true,enabled:['demo-mode']});assert.equal(p.sheets().length,0);assert.equal(p.site.get('reserve:demo-on'),'1');
 // switched off in another tab in between: the page shows as it is
 const q=opened({on:false});q.site.delete('reserve:demo-on');q.run('demo-mode.js');await q.settle();assert.equal(q.sheets().length,0);assert.equal(q.grade(),'57%');
});
test('nothing holds a page when it is off, on an assignment page, or when nothing is to come; never longer than five seconds',async()=>{
 const off=opened({mark:'',on:false}),as=createDOM('<html lang="en"><head></head><body><b data-testid="course-101-grade">57%</b></body></html>').documentElement.outerHTML;assert.equal(off.doc.documentElement.outerHTML,as);
 const own=opened({path:'/courses/7/assignments/12'});assert.equal(own.sheets().length,0);assert.ok(!own.read.includes('reserve:demo-on'),'not even read there');
 const gone=opened();await gone.say({ok:true,enabled:[],off:true});assert.equal(gone.sheets().length,0);assert.equal(gone.site.has('reserve:demo-on'),false,'and the next page is not held');
 const failed=opened();await failed.say({ok:false,error:'refused'});assert.equal(failed.sheets().length,0);assert.equal(failed.site.get('reserve:demo-on'),'1');
 const silent=opened();silent.pass(4900);assert.equal(silent.sheets().length,1);silent.pass(200);assert.equal(silent.sheets().length,0);
});
