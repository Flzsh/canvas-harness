'use strict';
// The students the everyday lines are asked about (two older weeks, their variants, and five in world-e.cjs), and what counts as right:
// items all shown, any one of them, only nothing else, none not shown, says one of the texts, act what the button does, alt one of the readings.
const M=require('../../scripts/biscuit-42-eval.cjs'),SAME={find:['find','open'],navigate:['navigate','open'],break:['break','stretch'],'focus-control':['focus-control','focus-status']},list=v=>Array.isArray(v)?v:[];
const GAVE=/^(?:I am not sure|I do not know that one|Say a bit more|Unavailable|I couldn.t find|I didn.t catch that|I don.t know that one|I couldn.t do that)/i;
const ids=r=>M.shownIds(r.card,r.answer).map(String).flatMap(x=>/^grade-/.test(x)?[x,x.slice(6)]:[x]);
function world(W,key,more){const s=W.world(),DAY=864e5,wall=W.wall;if(!more)return s;
 if(more==='pages'){const add=(id,title,courseId,at,description)=>{const c=s.courses.find(v=>v.id===courseId);s.assignments.push({id,title,name:title,courseId,course:c.name,courseName:c.name,kind:'assignment',workKind:'assignment',dueAt:new Date(at).toISOString(),dueDay:'',points:10,url:`https://school.invalid/courses/${courseId}/assignments/${id}`,description,missing:false,submitted:false,state:'unsubmitted',done:false,estimate:0,steps:0,stepsDone:0,pinned:false,submissionTypes:['online_upload']});};
  if(key==='c'){add('x1','Textbook reading','404',W.NOW+DAY,'<p>Read p. 212-219 and answer the review questions.</p>');add('x2','Homework 22','402',W.NOW+DAY*.5,'<p>Page 88: do #3-21 odd. Show your work.</p>');}}
 if(more==='rules'){if(key==='c')s.pages[0].body='<p>Labs are due Friday at 11:59 PM. You may bring one page of notes to the final. Bring a scientific calculator every day. Retakes are allowed within one week of the test, once per unit.</p>';else s.pages[0].body='<p>Homework is due at 11:59 PM. Late work loses 10% a day. Phones stay in the pocket chart during class.</p>';}
 if(more==='all'){const X='../../extension/',F=require(X+'features.js'),A=require(X+'workspace-arrange.js');s.features=list(F.catalogue||F.CATALOGUE).map(v=>({...v,on:true}));s.homeModules=list(A.ALL).map(id=>({id,title:A.LABELS?.[id]||id}));}
 if(more==='teachers')for(const c of s.courses)c.teacher={301:'Ms. Dana Okafor',303:'Mr. Lee Castellano',402:'Dr. Ines Brandt',403:'Ms. Joy Tully'}[c.id]||'';
 if(more==='names'){const to=key==='c'?{406:'AP Computer Science A - Section 02',403:'AP English Language & Composition',404:'AP World History: Modern (Osei)',401:'Honors Physical Science'}:{306:'Intro to Environmental Systems - Section 04',307:'Digital Photography I (Sem 1)',302:'Honors Precalculus - Rivera P2',304:'AP Human Geography'};for(const c of s.courses)if(to[c.id]){c.name=to[c.id];for(const k of ['shortName','nickname','code','courseCode','course_code'])if(k in c)c[k]=k==='code'||/ode/.test(k)?'':undefined;}for(const v of s.assignments)if(to[v.courseId]){v.course=v.courseName=to[v.courseId];}}
 return s;}
function check(w,r,s,not){if(Array.isArray(w.alt)){const {alt,...rest}=w;return alt.some(x=>!check({...rest,...x},r,s,not).length)?[]:['no reading holds'];}
 const WORK=new Map(s.assignments.map(a=>[a.id,a.courseId])),why=[],act=r.card?.next?.action||r.card?.action||'',f=r.card?.next?.fields||{},shown=ids(r),text=M.textOf(r.card,r.answer).toLowerCase();
 if(w.act&&![].concat(w.act).flatMap(a=>SAME[a]||[a]).includes(act))why.push('act '+act);if(w.notAct&&w.notAct.includes(act))why.push('wrong act '+act);
 for(const id of list(w.items))if(!shown.includes(id))why.push('missing '+id);if(w.any&&!w.any.some(id=>shown.includes(id)))why.push('none of any');
 if(w.only){const x=shown.filter(id=>WORK.has(id)&&!list(w.items).includes(id));if(x.length)why.push('extra '+x.join());}
 for(const id of list(w.none))if(shown.includes(id))why.push('wrong '+id);
 if(w.says&&!w.says.some(t=>text.includes(String(t).toLowerCase())))why.push('does not say');for(const t of list(w.notSays))if(text.includes(t.toLowerCase()))why.push('says '+t);
 if(w.minutes!==undefined&&Number(f.minutes)!==Number(w.minutes))why.push('minutes '+f.minutes);
 if(w.course){const of=shown.map(id=>WORK.get(id)||(/^course-grade-/.test(id)?id.slice(13):/^grade-/.test(id)?WORK.get(id.slice(6)):s.courses.some(c=>c.id===id)?id:null)).filter(Boolean);if(String(f.courseId||'')!==w.course&&!(of.length&&of.every(c=>c===w.course)))why.push('course '+(f.courseId||of.join()));}
 if(!not&&GAVE.test(String(r.card?.message||'')))why.push('gave up');return why;}
module.exports={world,check,ids};
