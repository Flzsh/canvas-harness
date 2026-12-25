/*! @preserve Canvas Harness original creator: Flzsh. Project: org.flzsh.canvas-harness. */
// Demo mode ("Screen sharing"): one switch, and the pages this add-on restyles show made-up values in place of the
// student's own: their name and picture, their grades and scores, and (when asked) the names of their courses. The
// same real value always becomes the same made-up one, on every page. A small drawn tag hangs at the top of the page
// while it is on. Nothing saved is changed: only what the page shows, and all of it comes back when it is switched off.
// Anything that takes typing (an input, a text box, an editable page) is never touched: a draft is never rewritten.
// What it knows of the student (their names, their courses' names) it asks Canvas for, on this same Canvas, only while
// it is on, and keeps on this device for the next page's first frame, until it is switched off. Their email and login
// it never writes down. Nothing leaves the browser.
// A part of the page that makes up its own grades (Grade impact draws from a made-up one) says so with
// data-rd-demo-own: only the names are swapped in there. It hears of a change through changed(fn).
//   KEY                 the device's record: {on, courses, seed, known:{user, courses}}
//   table(known,seed,withCourses)   real -> made-up, longest first (no page needed)
//   fakeGrade(text,whole,seed)      a grade's text, made up the same way wherever it stands
//   said(text,seed), fakeGpa(text,seed)   "grade 84%" said in words anywhere; a GPA said as a number
//   panel(toggle,group) the switches in the settings (customize-ui.js passes its own toggle() and group())
(function(root){
 'use strict';
 const KEY='reserve:demo',FLAG='reserve:demo-on';
 const PEOPLE=[['Alex','Rivera'],['Jordan','Ellis'],['Casey','Morgan'],['Riley','Quinn'],['Avery','Lane'],['Rowan','Hale'],['Emery','Stone'],['Parker','Reid']];
 // [name, the short word it goes by, its code, its teacher]
 const COURSES=[
   ['Marine Biology','Biology','BIO 210','Okafor'],
   ['World History','History','HIS 140','Lindqvist'],
   ['Statistics','Statistics','STA 120','Moreau'],
   ['Studio Art','Art','ART 105','Tanaka'],
   ['Spanish III','Spanish','SPA 301','Delgado'],
   ['Economics','Economics','ECO 201','Whitfield'],
   ['Physics','Physics','PHY 150','Haddad'],
   ['Creative Writing','Writing','ENG 230','Fairbanks'],
   ['Geography','Geography','GEO 110','Nakamura'],
   ['Music Theory','Music','MUS 120','Albrecht'],
   ['Computer Science','Computing','CSC 160','Petrov'],
   ['Astronomy','Astronomy','AST 101','Castellanos']
 ];
 // words a course's name may be cut into that are no name of anyone's: never replaced on their own
 const COMMON=new Set(['home','course','courses','grades','grade','section','class','notes','lab','labs','honors','sem','semester','term','fall','spring','summer','winter','ap','ib','cl','the','and','of','unit','period','group','teacher','student']);
 const str=(v,n=200)=>typeof v==='string'?v.replace(/\s+/g,' ').trim().slice(0,n):'';
 function knownOf(v){
  if(!v||typeof v!=='object')return null;
  const u=v.user&&typeof v.user==='object'?v.user:{};
  const user={id:str(u.id,40),name:str(u.name),short:str(u.short),sortable:str(u.sortable),email:str(u.email),login:str(u.login)};
  const courses=(Array.isArray(v.courses)?v.courses:[]).slice(0,120).map(c=>
    ({id:str(String(c?.id??''),40),names:(Array.isArray(c?.names)?c.names:[]).map(n=>str(n)).filter(Boolean).slice(0,12),code:str(c?.code)})).filter(c=>
    c.id&&(c.names.length||c.code));
  return {user,courses};
 }
 // (what is written down of it: never the email or the login)
 const written=known=>known?{user:{...known.user,email:'',login:''},courses:known.courses}:null;
 function clean(v){
  const out={on:false,courses:false,seed:1,known:null};
  if(v&&typeof v==='object'&&!Array.isArray(v)){
   out.on=v.on===true;out.courses=v.courses===true;
   if(Number.isInteger(v.seed)&&v.seed>0&&v.seed<1e6)out.seed=v.seed;
   out.known=knownOf(v.known);
  }
  return out;
 }
 // FNV-1a, 32 bits: the same input, the same number, everywhere
 function hash(text){let h=0x811c9dc5;for(const ch of String(text)){h^=ch.codePointAt(0);h=Math.imul(h,0x01000193)>>>0;}return h>>>0;}

 // ---- names: real -> made-up
 const label=name=>{try{return root.ReserveCore?.courseLabel?.(name)||null;}catch{return null;}};
 const firstWord=name=>str(name).split(' ')[0]||'';
 // (what the companion calls a course: its words without the level, the term or the subject before a colon)
 function calls(name){
  const out=[];let short='';try{short=str(root.ReserveBiscuitLanguage?.shortName?.({name}));}catch{}
  for(const n of [short,label(name)?.title,name]){const cut=str(n).replace(/^(?:CL|CP|AP|IB)\s+/,'');if(cut)out.push(cut,cut.split(/\s*:\s+/).pop());}
  return [...new Set(out)];
 }
 function table(known,seed=1,withCourses=false){
  const map=new Map(),k=knownOf(known);if(!k)return map;
  const u=k.user,courses=withCourses?[...k.courses].sort((a,b)=>String(a.id).localeCompare(String(b.id),'en',{numeric:true})):[];
  // every real value, so that no made-up one holds one of them
  const reals=[u.name,u.short,u.sortable,u.email,u.login,...courses.flatMap(c=>[...c.names,c.code])].filter(Boolean).map(x=>x.toLowerCase());
  const clash=fake=>{const f=fake.toLowerCase();return reals.some(r=>r.length>=2&&(f.includes(r)||r.includes(f)));};
  const add=(real,fake,min=2)=>{
    real=str(real);
    if(!real||!fake||real.length<min||map.has(real)||/^[\d\s.,:/-]*$/.test(real)||COMMON.has(real.toLowerCase())||real===fake)return;
    map.set(real,fake);
  };
  // the student
  if(u.name||u.short||u.sortable){
   let i=seed%PEOPLE.length,n=0;while(n<PEOPLE.length&&clash(PEOPLE[i].join(' '))){i=(i+1)%PEOPLE.length;n++;}
   const [first,last]=PEOPLE[i],full=first+' '+last,mail=(first+'.'+last).toLowerCase();
   add(u.name,full);add(u.sortable,last+', '+first);
   add(u.short,u.short===u.name?full:first);
   add(u.email,mail+'@example.com');add(u.login,u.login.includes('@')?mail+'@example.com':mail);
   // the first name alone (the short name is often it): only a name of three letters or more
   for(const word of [firstWord(u.name),firstWord(u.short)])add(word,first,3);
  }
  // the courses: each its own made-up course, in the order of their ids
  const used=new Set();
  courses.forEach((c,j)=>{
   let i=(seed+j)%COURSES.length,n=0;while(n<COURSES.length&&(used.has(i)||clash(COURSES[i][0]))){i=(i+1)%COURSES.length;n++;}used.add(i);
   const [name,word,code,teacher]=COURSES[i];
   for(const real of c.names)add(real,name,3);
   add(c.code,code,3);
   for(const real of c.names){const l=label(real);if(!l)continue;add(l.title,name,3);add(l.subject,word,3);add(l.sub,word,3);add(l.teacher,teacher,3);}
   for(const real of c.names)for(const said of calls(real))add(said,name,3);
  });
  return map;
 }
 const esc=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
 // one pattern for the whole table, the longest first, never inside a longer word
 function patternOf(map){
  if(!map.size)return null;
  const keys=[...map.keys()].sort((a,b)=>b.length-a.length).map(esc);
  try{return new RegExp(`(?<![\\p{L}\\p{N}_])(?:${keys.join('|')})(?![\\p{L}\\p{N}_])`,'gu');}catch{return null;}
 }
 // (and a name cut short, "AP Multivar…": what stands before the dots is the beginning of one)
 function cutShort(text,map){
  let at=text.indexOf('…');
  while(at>=0){
   for(const [real,fake] of map){
    let n=Math.min(real.length-1,at);while(n>=4&&text.slice(at-n,at)!==real.slice(0,n))n--;
    if(n<4||/[\p{L}\p{N}_]/u.test(text[at-n-1]||''))continue;
    const made=fake.length>n?fake.slice(0,n).trimEnd()+'…':fake;text=text.slice(0,at-n)+made+text.slice(at+1);at=at-n+made.length-1;break;
   }
   at=text.indexOf('…',at+1);
  }
  return text;
 }
 // (the course dock and the Planner write soft hyphens into a long word, Multi-vari-able: a name is looked for without them)
 const swap=(text,map,rx)=>{
  if(!rx)return text;const plain=text.replace(/\u00ad/g,'');rx.lastIndex=0;
  let out=plain.replace(rx,m=>map.get(m)??m);if(out.includes('…'))out=cutShort(out,map);
  return out===plain?text:out;
 };

 // ---- grades: one made-up percent for each real one, the rest of the text kept to its shape
 const MID={'A+':98,A:95,'A-':91,'B+':88,B:85,'B-':81,'C+':78,C:75,'C-':71,'D+':68,D:65,'D-':61,F:50};
 // (Canvas writes a big total as 1,234.50 and a quiz's score as 18 out of 20)
 const NUM='(?:\\d{1,3}(?:,\\d{3})+|\\d+)(?:\\.\\d+)?',OF='\\s*(?:\\/|out of)\\s*',plain=s=>Number(String(s).replace(/,/g,''));
 const PCT=new RegExp(`(${NUM})\\s*%`),FRAC=new RegExp(`(${NUM})${OF}(${NUM})`),LETTER=/(?:^|[\s(·|])([A-F][+\-−]?)(?=$|[\s)·|,])/;
 const PCTS=new RegExp(`(${NUM})(\\s*%)`,'g'),FRACS=new RegExp(`(${NUM})(${OF})(${NUM})`,'g'),NUMS=new RegExp(NUM,'g');
 function basePct(text){
  text=String(text||'');
  let m=PCT.exec(text);if(m)return plain(m[1]);
  m=FRAC.exec(text);if(m&&plain(m[2])>0)return plain(m[1])/plain(m[2])*100;
  m=LETTER.exec(text);if(m)return MID[m[1].replace('−','-')]??null;
  return null;
 }
 // (never the real one: a made-up grade that happened to be the real one would show it)
 const fakePct=(p,seed=1)=>{const r=Math.max(0,Math.min(150,Math.round(p))),f=66+hash(seed+':'+r)%33;return f===r?(f===98?66:f+1):f;};
 function letterFor(p){for(const [l,min] of [['A',93],['A-',90],['B+',87],['B',83],['B-',80],['C+',77],['C',73],['C-',70],['D+',67],['D',63],['D-',60]])if(p>=min)return l;return 'F';}
 const num=(v,decimals)=>{const d=Math.min(2,decimals?decimals.length:0);return d?v.toFixed(d):String(Math.round(v));};
 const decimals=n=>n.split('.')[1];
 // a score out of its total, made up (and, like the percent, never the real score)
 function score(real,den,f,decimals){
  const total=plain(den),n=plain(real);if(!(total>0))return real;
  let v=num(total*f/100,decimals);
  if(Number(v)===n){const step=decimals?Math.pow(10,-Math.min(2,decimals.length)):1;v=num(n+step<=total?n+step:n-step,decimals);}
  return den.includes(',')?v.replace(/\B(?=(\d{3})+(?!\d))/g,','):v;
 }
 // a score said alone, no total and no percent beside it: another number near it, never the real one, to its decimals
 const BARE=new RegExp(`^\\s*(${NUM})\\s*$`);
 function bare(real,seed=1){
  const d=decimals(real)||'',n=plain(real);
  if(!(n>0))return num(1+hash(seed+':z')%9,d);
  let v=num(n*(0.7+hash(seed+':n:'+real)%41/100),d);
  if(Number(v)===n)v=num(n+(d?Math.pow(10,-Math.min(2,d.length)):1),d);
  return v;
 }
 // text: this piece of the grade; whole: the grade's whole text, as it really is; letters: whether a letter grade
 // standing in it is made up too (only in a piece that is nothing but a grade: never the A of "Section A")
 const ONLY=/^[\sA-F+\-−·|()\d.,%/]*$/;
 function fakeGrade(text,whole=text,seed=1,letters=true){
  const real=String(text),all=String(whole).replace(/\s+/g,' ').trim(),p=basePct(all);
  if(p===null||!Number.isFinite(p)){const m=BARE.exec(real);return m&&BARE.test(all)?real.replace(m[1],bare(m[1],seed)):text;}
  const f=fakePct(p,seed),fr=FRAC.exec(all);
  let out=real.replace(PCTS,(m,n,sp)=>num(f,decimals(n))+sp);
  out=out.replace(FRACS,(m,n,sep,den)=>score(n,den,f,decimals(n))+sep+den);
  // (a score on its own, its "/ 20" beside it in another piece)
  if(fr&&!real.includes('/')&&real.trim()===fr[1])out=real.replace(fr[1],score(fr[1],fr[2],f,decimals(fr[1])));
  if(!letters)return out;
  // (Canvas's list of feedback: the letter, a bullet, the day)
  out=out.replace(/^(\s*)[A-F][+\-−]?(?=\s*•)/,(m,pre)=>pre+letterFor(f));
  // (a letter after the words that name it, "Course grade: A-": the words kept; and a score said beside its letter, "18.5 B+")
  const at=out.lastIndexOf(':')+1,tail=real.slice(real.lastIndexOf(':')+1);
  if(all.length<=40&&ONLY.test(tail)){
   let end=out.slice(at);
   if(LETTER.test(tail)&&!/[%/]/.test(tail))end=end.replace(NUMS,n=>bare(n,seed));
   out=out.slice(0,at)+end.replace(/(^|[\s(·|])([A-F][+\-−]?)(?=$|[\s)·|,])/g,(m,pre)=>pre+letterFor(f));
  }
  return out;
 }
 // a course's row and a piece of work's row with their grades made up, for a part that reckons with them (Biscuit's answers,
 // which then carry data-rd-demo-own): the same made-up numbers as the page shows for them
 const finite=v=>typeof v==='number'&&Number.isFinite(v);
 function madeCourse(row,seed=1){
  if(!row||typeof row!=='object')return row;
  const out={...row};
  for(const [s,g] of [['score','grade'],['overallScore','overallGrade'],['currentScore','currentGrade'],['finalScore','finalGrade'],['currentPercent',''],['percent','']]){
   const p=finite(row[s])?row[s]:typeof row[g]==='string'?basePct(row[g]):null;
   if(finite(row[s]))out[s]=fakePct(row[s],seed);
   if(g&&typeof row[g]==='string'&&row[g].trim())out[g]=p===null?row[g]:fakeGrade(row[g],p+'%',seed);
  }
  return out;
 }
 function madeWork(row,seed=1){
  if(!row||typeof row!=='object')return row;
  const out={...row},real=finite(row.score)?String(row.score):'',total=Number(row.points);
  const whole=real&&total>0?real+'/'+total:real;
  if(real)out.score=Number(fakeGrade(real,whole,seed));
  if(typeof row.grade==='string'&&row.grade.trim()){
   const g=row.grade.trim(),of=whole.includes('/')?whole:g;
   out.grade=real&&Number(g)===row.score?String(out.score):fakeGrade(g,of,seed);
  }
  return out;
 }
 // a grade said in words anywhere else ("…, grade 84%", "Canvas grade: B+ · 88%."): the grade made up, the words kept
 const SAID=/(\b[Gg]rades?:?\s+)([A-F][+\-−]?(?:\s*·\s*\d+(?:\.\d+)?\s*%)?|\d+(?:\.\d+)?\s*%|\d+(?:\.\d+)?\s*\/\s*\d+(?:\.\d+)?)(?![\p{L}\p{N}_])/gu;
 const said=(text,seed=1)=>String(text).replace(SAID,(m,pre,v)=>pre+fakeGrade(v,v,seed,true));
 // a grade point average said as a number (the GPA tool's results, a course's points): another one, never the real one.
 // (not a table's or a scale's name, "4.0 table", "4.3:", and not a bonus, "+0.5")
 const GPA=/(?<![+\d.])(\d\.\d{1,2})(?![\d.]|\s*(?:table|scale|:))/g;
 const fakeGpa=(text,seed=1)=>String(text).replace(GPA,(m,v)=>{
  if(Number(v)>5.5)return m;
  const d=v.split('.')[1].length,f=(250+hash(seed+':gpa:'+v)%146)/100;let out=f.toFixed(d);
  if(out===v)out=(f>=3.9?f-.2:f+.1).toFixed(d);
  return out;
 });

 // ---- the page
 // Canvas's own pages: the grades page (its table, the total beside it, and the new table that schools can switch on), every
 // course's grade (/grades), the assignments, a quiz, the feedback beside the dashboard, the list view's grades, and the
 // widgets of the new dashboard. (Canvas's newer parts carry no class of their own, only the marks its tests go by.)
 const NEW='#grade-summary-react ',PLACES='#grades_summary .grade,#grades_summary .score_value,#grades_summary .points_possible,#student-grades-final,.student_grades .final_grade,.final_grade .grade,.final_grade .letter_grade,'
  +`${NEW}[data-testid="assignment-row"] [role="button"],${NEW}[data-testid^="agtotal-"]>:not(:first-child),${NEW}[data-testid^="gradingPeriod-"]>:not(:first-child),${NEW}[data-testid="total_row"]>:not(:first-child),`
  +'.course_details .percent,#previous_courses td,.js-score span,.quiz_score,#right-side .summary td,#quiz-submission-version-table td span,.event-details p,[data-testid="my-grades-score"],'
  +'[data-testid^="course-"][data-testid$="-grade"],[data-testid^="grade-percentage-"],[data-testid^="course-grade-label-"],[data-testid^="rubric-criterion-points-"]';
 // (a score stands in one of these with the total or the letter that goes with it; and the words Canvas keeps inside a score for
 // a tip or a screen reader, "Click to test a different score", are no part of it)
 const AROUND='#grades_summary .tooltip,.final_grade,.group_total',ASIDE='.tooltip_wrap,.screenreader-only';
 // (not to be seen while it is on: an assessed rubric, a quiz question's points, the student's place in a drawing of the class)
 const UNSEEN='.react-rubric,.rubric_assessments,.user_points,.myScore',TYPED='#grade_entry,[data-testid^="what_if_score_input_"]';
 // where a grade or a score stands: this add-on's own, and Canvas's (PLACES, above). The dock's grade (.rd-dock-gm), a
 // course's grade mark wherever it is put (.rd-grade-n), the returned work's score (.fb-score), a new grade's score
 // (.wn-score), the companion's answer (.ba-grade), the reader's score (.rd-reader-score) and the GPA tool's letter for a
 // course (.ch-gpa__course-grade) are among them.
 const GRADE='.rd-grade,.ba-grade,[data-ba-grade],.rd-reader-score,.rd-grade-value,.rd-scored-value,.rd-grade-result b,.rd-grade-list strong,.rd-dock-gm,.rd-grade-n,.fb-score,.wn-score,.gi-grade,.gi-strip-grade,.gi-mod-grade,.gi-ans-n,.ch-gpa__course-grade,'+PLACES;
 // the GPA tool: its results, and what a course's details say of its grade and points
 const GPA_NUM='.ch-gpa__number',GPA_HINT='.ch-gpa__course-editor .ch-gpa__hint';
 const SKIP=new Set(['SCRIPT','STYLE','NOSCRIPT','TEXTAREA','INPUT','TEMPLATE']);
 const ATTRS=['title','alt','aria-label','aria-valuetext','aria-description'];
 // a part that makes up its own grades, and where the student is greeted (a first name of two letters stands alone there)
 const OWN='[data-rd-demo-own]',HELLO='h1[data-greet]';
 const EDITABLE='[contenteditable]:not([contenteditable="false"]),[data-rd-demo-mark]';
 let state=clean(null),map=new Map(),rx=null,brief=null,live=false,asked=false,askAgain=0,wait4=3e3,started=false,discoverTimer=0;
 // The table made again. (A first name of two letters is no word to swap everywhere, "An" or "Bo": only where the student is greeted.)
 function remake(){
  map=table(state.known,state.seed,state.courses);rx=patternOf(map);
  const u=state.known?.user,first=[firstWord(u?.short),firstWord(u?.name)].find(w=>w.length===2)||'';
  let person='';if(first)for(const [real,fake] of map)if(real===u.name||real===u.short){person=fake.split(' ')[0];break;}
  brief=first&&person?{rx:new RegExp(`(?<![\\p{L}\\p{N}_])${esc(first)}(?![\\p{L}\\p{N}_])`,'u'),fake:person}:null;
 }
 // (told only when it was switched, never for a page that opens with it off)
 const told=new Set();let toldAs='';
 function tell(){const as=state.on?'on '+state.seed:'';if(as===toldAs)return;toldAs=as;for(const fn of [...told])try{fn();}catch{}}
 const texts=new WeakMap(),attrs=new WeakMap(),filled=new WeakMap(),watched=new Map(),hooked=new WeakSet();
 let kept=[];
 const keep=node=>{kept.push(typeof WeakRef==='function'?new WeakRef(node):{deref:()=>node});if(kept.length>4000)kept=kept.filter(r=>r.deref()?.isConnected!==false);};
 const value=n=>n.nodeValue;
 // a grade's whole text as it really is (each piece as it was before it was made up)
 function realText(el){
  let out='';
  const walk=node=>{
    for(const n of node.childNodes||[]){
     if(n.nodeType===3){const r=texts.get(n);out+=r&&value(n)===r.fake?r.real:value(n);}
     else if(n.nodeType===1&&!n.matches?.(ASIDE))walk(n);
    }
  };
  walk(el);return out;
 }
 function fillOf(g){
  // (the element that holds the drawn mark: the rail's link, the dock's grade, a widget's row)
  const target=g.closest?.('.rd-grade,.rd-dock-gm,li')||g,p=basePct(realText(g));
  if(p===null){if(filled.has(target)){target.removeAttribute('data-rd-demo-fill');filled.delete(target);}return;}
  const f=String(fakePct(p,state.seed));
  if(target.getAttribute('data-rd-demo-fill')!==f){if(!filled.has(target)){filled.set(target,true);keep(target);}target.setAttribute('data-rd-demo-fill',f);}
 }
 function maskText(n){
  const el=n.parentElement??(n.parentNode?.nodeType===1?n.parentNode:null);if(!el||SKIP.has(el.tagName))return;
  try{if(el.closest(EDITABLE))return;}catch{}
  const rec=texts.get(n),cur=value(n),left=!!rec?.left&&cur===rec.fake;if(rec&&cur===rec.fake&&!left)return;
  let out=cur,g=null,gpa=false,hint=false,own=false;
  try{own=!!el.closest(OWN);g=own?null:el.closest(GRADE);gpa=!own&&!!el.closest(GPA_NUM+','+GPA_HINT);hint=gpa&&!!el.closest(GPA_HINT);}catch{}
  if(g)out=fakeGrade(cur,realText(g.closest(AROUND)||g),state.seed);
  else if(!own){out=said(cur,state.seed);if(hint&&out===cur)out=fakeGrade(cur,cur,state.seed,false);}
  if(gpa)out=fakeGpa(out,state.seed);
  const grade=out!==cur;
  out=swap(out,map,rx);
  // (a made-up name on the course bar breaks where a real one may: Astron-omy)
  if(out!==cur&&el.closest?.('.rd-dock-words'))out=root.ReserveDashboardView?.dockWords?.(out)??out;
  if(brief&&brief.rx.test(out)&&el.closest?.(HELLO))out=out.replace(brief.rx,brief.fake);
  if(out!==cur){texts.set(n,{real:left?rec.real:cur,fake:out,grade:grade||left});if(!rec)keep(n);n.nodeValue=out;}
  else if(left)rec.left=false;else if(rec)texts.delete(n);
  // (the drawn mark beside a grade is this add-on's own: Canvas's pages have none)
  if(g&&!g.matches?.(PLACES))fillOf(g);
 }
 function maskAttr(el,name){
  let g=null,gpa=false,own=false;try{if(el.closest('[data-rd-demo-mark]'))return;own=!!el.closest(OWN);g=own?null:el.closest(GRADE);gpa=!own&&el.matches(GPA_NUM);}catch{}
  const v=el.getAttribute(name);if(v==null)return;
  let recs=attrs.get(el);const rec=recs?.[name],left=!!rec?.left&&v===rec.fake;if(rec&&v===rec.fake&&!left)return;
  // (a grade said in a label: its percent and its score made up, its words left; "grade 84%" in any label too; the GPA
  // tool's own; names as everywhere)
  let out=g?fakeGrade(v,v,state.seed,false):own?v:said(v,state.seed);
  if(gpa)out=fakeGpa(out,state.seed);
  const grade=out!==v;
  out=swap(out,map,rx);
  if(out!==v){if(!recs){recs={};attrs.set(el,recs);keep(el);}recs[name]={real:left?rec.real:v,fake:out,grade:grade||left};el.setAttribute(name,out);}
  else if(left)rec.left=false;else if(recs&&rec)delete recs[name];
 }
 // every piece of text and every named attribute under a node, and the open shadow roots it holds
 function walk(node){
  if(!node)return;
  if(node.nodeType===3){maskText(node);return;}
  if(node.nodeType===1){
   if(SKIP.has(node.tagName)&&node.tagName!=='INPUT')return;
   for(const a of ATTRS)if(node.hasAttribute?.(a))maskAttr(node,a);
   if(node.shadowRoot)watch(node.shadowRoot);
  }
  for(const n of [...(node.childNodes||[])])walk(n);
 }
 function onRecords(list){
  for(const r of list){
   if(r.type==='characterData')maskText(r.target);
   else if(r.type==='attributes')maskAttr(r.target,r.attributeName);
   else for(const n of r.addedNodes||[])walk(n);
  }
 }
 // (each root is watched once, while it is on; what changes is made up in the same breath, before it is painted)
 function watch(target){
  if(!target||watched.has(target))return;
  let mo=null;
  if(typeof root.MutationObserver==='function'){
    mo=new root.MutationObserver(onRecords);
    mo.observe(target,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:ATTRS});
  }
  watched.set(target,mo);dress(target);walk(target);
 }

 // ---- what it looks like: the tag, a drawn face for the student's picture, the grade marks drawn to the made-up grade
 const TAG='<svg viewBox="0 0 104 50" width="104" height="50" aria-hidden="true" focusable="false"><path d="M52 0c-.8 3 .9 5.4-.2 8.6" fill="none" stroke="#141413" stroke-width="1.3" stroke-linecap="round"/><path d="M16 15.6L44 9.8h16l28 5.8 1.4 28.4-74.6.8z" fill="#D4A27F" transform="translate(1.6 1.9)"/><path d="M15.8 15.4c9.3-2.1 18.7-3.9 28-5.7 5.4.1 10.7 0 16.1.1 9.3 1.9 18.7 3.7 28 5.9.6 9.5.9 19 1.3 28.4-24.8.4-49.7.7-74.5.9-.2-9.9-.4-19.7 1.1-29.6z" fill="none" stroke="#141413" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M54.3 14.2a2.3 2.3 0 1 1-4.6 0a2.3 2.3 0 1 1 4.6 0z" fill="#FAF9F5" stroke="#141413" stroke-width="1.2"/><path d="M22.6 25.4c3.4-1.6 7-1.4 9.4.4 2.4-1.8 6-2 9.4-.4.4 3.4-1 6.6-4.4 7.2-2.2.4-3.8-.8-5-2.2-1.2 1.4-2.8 2.6-5 2.2-3.4-.6-4.8-3.8-4.4-7.2z" fill="#6F7F8C" transform="translate(1 1.2)"/><path d="M22.4 25.2c3.4-1.7 7.1-1.5 9.6.3 2.5-1.8 6.1-2 9.5-.3.4 3.5-1 6.8-4.5 7.4-2.2.4-3.8-.9-5-2.3-1.2 1.4-2.8 2.7-5 2.3-3.5-.6-4.9-3.9-4.6-7.4z" fill="none" stroke="#141413" stroke-width="1.3" stroke-linejoin="round"/><path d="M26.4 27.8c1-.5 2-.5 3 .1M34.4 27.9c1-.6 2-.6 3-.1" fill="none" stroke="#141413" stroke-width="1.6" stroke-linecap="round"/><text x="46" y="33.6" font-family="Literata,Georgia,serif" font-size="13.5" font-weight="600" textLength="35" lengthAdjust="spacingAndGlyphs" fill="#141413">Demo</text></svg>';
 const FACE="data:image/svg+xml,"+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><path d="M0 0h40v40H0z" fill="#E3DACC"/><path d="M20 9.2a6.8 6.8 0 1 1 0 13.6a6.8 6.8 0 1 1 0-13.6z" fill="#C9D6DF" transform="translate(1 1.2)"/><path d="M20.2 9c3.9 0 6.9 3.1 6.8 7-.1 3.8-3.1 6.8-7 6.8-3.8-.1-6.8-3.2-6.7-7 .1-3.7 3-6.8 6.9-6.8zM8.6 38c.6-7.4 5.4-11.6 11.4-11.6s10.8 4.2 11.4 11.6" fill="none" stroke="#141413" stroke-width="1.6" stroke-linecap="round"/></svg>');
 const FILLS=Array.from({length:33},(_,i)=>66+i).map(f=>`[data-rd-demo-fill="${f}"] .rd-grade-ink{stroke-dasharray:${f} 100!important}[data-rd-demo-fill="${f}"] .rd-grade-bar i{width:${f}%!important}`).join('');
 const NAME_FIELDS='input#user_name,input#user_short_name,input#user_sortable_name';
 const PAGE_CSS=`[data-rd-demo-mark]{position:fixed;top:0;left:50%;z-index:2147483000;width:104px;height:50px;margin:0 0 0 -52px;padding:0;pointer-events:none;line-height:0}[data-rd-demo-mark] svg{display:block;width:104px;height:50px}`
  +`html[data-rd-demo] .ic-avatar img,html[data-rd-demo] img.avatar,html[data-rd-demo] .avatar img,html[data-rd-demo] img[src*="avatar"],html[data-rd-demo] img[src*="/images/thumbnails/"]{content:url("${FACE}")!important}`
  +`html[data-rd-demo] span.avatar,html[data-rd-demo] a.avatar,html[data-rd-demo] div.avatar{background-image:url("${FACE}")!important;background-size:cover!important}`
  +`html[data-rd-demo] ${NAME_FIELDS.split(',').join(',html[data-rd-demo] ')}{-webkit-text-security:disc}`+FILLS
  // (Canvas in another language writes its numbers its own way, 92,35 % or 18 de 20: there a grade is not made up but out of sight)
  +`html[data-rd-demo] :is(${TYPED}){-webkit-text-security:disc}html[data-rd-demo] :is(${UNSEEN}),html[data-rd-demo][lang]:not([lang^="en"]) :is(${PLACES}){visibility:hidden!important}`;
 // (with course names too: the names typed for the courses dotted out, and a course's name drawn as artwork, the title
 // piece of its banner, put out of sight in its place)
 const COURSE_FIELDS='input[data-rd-field="course-name"]{-webkit-text-security:disc}.rd-title-art{visibility:hidden!important}';
 // (a sheet of its own, straight inside the page's head or the shadow root)
 const sheetIn=into=>[...(into?.children||[])].find(el=>el.tagName==='STYLE'&&el.hasAttribute('data-rd-demo-style'))||null;
 function dress(target){
  const doc=root.document;if(!doc)return;
  const into=target===doc?doc.head||doc.documentElement:target;if(!into)return;
  let sheet=sheetIn(into);
  if(!sheet){sheet=doc.createElement('style');sheet.setAttribute('data-rd-demo-style','');into.append(sheet);}
  const css=(target===doc?PAGE_CSS:FILLS)+(state.courses?COURSE_FIELDS:'');
  if(sheet.textContent!==css)sheet.textContent=css;
 }
 let mark=null;
 // (a pane of the desk, multitask: the page around it wears the tag, so a pane hangs none of its own)
 const inPane=()=>{try{return root.ReserveSite?.pane?.()===true;}catch{return false;}};
 function markOn(){
  const doc=root.document;if(!doc||inPane())return;
  if(mark?.isConnected)return;
  if(!doc.body){doc.addEventListener('DOMContentLoaded',()=>{if(live)markOn();},{once:true});return;}
  mark=doc.createElement('div');mark.setAttribute('data-rd-demo-mark','');mark.setAttribute('role','status');mark.setAttribute('aria-label','Demo mode is on');mark.innerHTML=TAG;
  doc.body.append(mark);
 }
 // (shadow roots that came after: the page's own host, the studio, anything put straight into the page)
 function discover(){
  const doc=root.document;if(!doc||!live)return;
  if(!watched.has(doc))watch(doc);
  if(doc.documentElement&&!doc.documentElement.hasAttribute('data-rd-demo'))doc.documentElement.setAttribute('data-rd-demo','');
  if(doc.head&&!sheetIn(doc.head)){sheetIn(doc.documentElement)?.remove();dress(doc);}
  for(const el of doc.querySelectorAll('#reserve-companion-host,#reserve-studio,body > *'))if(el.shadowRoot)watch(el.shadowRoot);
  markOn();
  if(!asked&&askAgain&&Date.now()>=askAgain&&!doc.hidden)void learn();
 }
 // (`stay`: it goes on. A grade made up before its part began to draw a made-up one itself is that part's own by now: it is
 // left standing, or the real one would be there again. What was real is still remembered for when it is switched off.)
 function restoreAll(stay=false){
  const on=[],theirs=(el,r)=>{let own=false;try{own=stay&&r.grade&&!!el?.closest?.(OWN);}catch{}if(own)r.left=true;return own;};
  for(const ref of kept){
   const node=ref.deref();if(!node)continue;
   if(node.nodeType===3){
     const r=texts.get(node);
     if(r&&value(node)===r.fake){if(theirs(node.parentElement??node.parentNode,r)){on.push(ref);continue;}node.nodeValue=r.real;}
     texts.delete(node);
     continue;
   }
   const recs=attrs.get(node);
   if(recs){
     let some=false;
     for(const [name,r] of Object.entries(recs)){
       if(node.getAttribute(name)===r.fake){if(theirs(node,r)){some=true;continue;}node.setAttribute(name,r.real);}
       delete recs[name];
     }
     if(some)on.push(ref);else attrs.delete(node);
   }
   if(filled.has(node)){node.removeAttribute('data-rd-demo-fill');filled.delete(node);}
  }
  kept=on;
 }
 function begin(){
  const doc=root.document;if(!doc||live)return;
  live=true;doc.documentElement?.setAttribute('data-rd-demo','');
  watch(doc);discover();
  if(!discoverTimer){discoverTimer=setInterval(discover,1500);discoverTimer?.unref?.();}
 }
 function end(){
  const doc=root.document;live=false;
  if(discoverTimer){clearInterval(discoverTimer);discoverTimer=0;}
  for(const mo of watched.values())mo?.disconnect();
  for(const target of watched.keys()){const into=target===doc?doc?.head||doc?.documentElement:target;sheetIn(into)?.remove();}
  watched.clear();restoreAll();
  mark?.remove();mark=null;doc?.documentElement?.removeAttribute('data-rd-demo');
 }
 // the table changed (Canvas answered, course names switched): everything is made up again from what it really is
 function again(){
  remake();
  if(!live)return;
  restoreAll(true);
  for(const target of watched.keys()){dress(target);walk(target);}
 }

 // ---- what it knows of the student: asked of this Canvas while it is on, kept on this device
 const local=()=>root.chrome?.storage?.local||null;
 async function canvas(path){
  const response=await root.fetch(new URL(path,root.location.origin).href,{
    method:'GET',
    credentials:'same-origin',
    cache:'no-store',
    redirect:'error',
    headers:{Accept:'application/json+canvas-string-ids'}
  });
  if(!response.ok)throw Error('Canvas answered '+response.status);
  return JSON.parse((await response.text()).replace(/^while\(1\);/,''));
 }
 // (the names the student gave their courses in this add-on, from their record on this device)
 async function given(id){if(!id||!local())return {};try{const k=`reserve:v1:${root.location.origin}:${id}`;return (await local().get(k))?.[k]?.settings?.coursePrefs||{};}catch{return {};}}
 const namesOf=(c,own)=>[c?.name,c?.original_name,c?.originalName,c?.friendly_name,own?.[String(c?.id)]?.name].filter(x=>typeof x==='string'&&x.trim());
 // Until Canvas has said, what the dashboard last saved of this Canvas on this device tells the names.
 async function fromHome(){
  // (a browser that cannot list the names of its records would have to read them all, pictures and films too: it waits for Canvas)
  const s=local();if(typeof s?.getKeys!=='function'||state.known)return;
  try{
   const mine=(await s.getKeys()).filter(k=>k.startsWith(`reserve:v1:${root.location.origin}:`)&&k.endsWith(':cache'));
   if(!mine.length)return;
   const last=Object.values(await s.get(mine)).filter(v=>v?.user&&Array.isArray(v.courses)).sort((x,y)=>(Date.parse(y.fetchedAt)||0)-(Date.parse(x.fetchedAt)||0))[0];
   if(!last)return;
   const u=last.user,own=await given(str(String(u.id??''),40));if(state.known||!state.on)return;
   state={
     ...state,
     known:knownOf({
       user:{id:String(u.id??''),name:u.name,short:u.short_name,sortable:u.sortable_name},
       courses:last.courses.map(c=>({id:String(c?.id??''),code:c?.course_code||c?.code,names:namesOf(c,own)}))
     })
   };
   again();
  }catch{}
 }
 // Canvas's own pages about the student show the email and the login, which are never written down.
 const about=()=>/^\/profile(?:\/|$)/.test(root.location?.pathname||'');
 async function learn(){
  if(asked||!root.location?.origin||typeof root.fetch!=='function')return;asked=true;
  try{
   if(!state.known)await fromHome();
   const [profile,courses]=await Promise.all([canvas('/api/v1/users/self/profile').catch(()=>canvas('/api/v1/users/self')),canvas('/api/v1/courses?per_page=100').catch(()=>null)]);
   const id=str(String(profile?.id??''),40),own=await given(id);
   const known=knownOf({user:{id,name:profile?.name,short:profile?.short_name,sortable:profile?.sortable_name,email:profile?.primary_email,login:profile?.login_id},
    courses:(Array.isArray(courses)?courses:[]).map(c=>({id:String(c?.id??''),code:c?.course_code,names:namesOf(c,own)}))});
   // (the list of courses did not come: the ones known stay, and it is asked again)
   if(!Array.isArray(courses)){if(state.known?.user.id===id)known.courses=state.known.courses;later();}
   if(!state.on)return;
   const news=JSON.stringify(written(known))!==JSON.stringify(written(state.known));state={...state,known};
   if(news&&local()){const saved=clean((await local().get(KEY))?.[KEY]);if(saved.on)await local().set({[KEY]:{...saved,known:written(known)}});}
   if(news||about())again();else remake();
  }catch{later();}
  finally{if(heldForNames)reveal();}
 }
 // asked again after three seconds, then six, twelve, up to two minutes apart
 function later(){asked=false;askAgain=Date.now()+wait4;wait4=Math.min(wait4*2,12e4);}

 // ---- on and off
 const flag=on=>{try{if(on)root.localStorage?.setItem(FLAG,'1');else root.localStorage?.removeItem(FLAG);}catch{}};
 function apply(){
  flag(state.on);
  if(state.on){remake();if(live)again();else begin();void learn();}
  else{asked=false;askAgain=0;wait4=3e3;if(live)end();}
  // (those pages wait for Canvas's answer, a second and a half at most)
  heldForNames=state.on&&about()&&!state.known?.user.email;
  if(!heldForNames)reveal();
  tell();
 }
 function set(patch){
  if(patch.on===true&&!state.known&&state.seed===1)patch={...patch,seed:1+Math.floor(Math.random()*997)};
  // (switched off, the names it knew are forgotten: they are asked for again the next time)
  if(patch.on===false)patch={...patch,known:null};
  state={...state,...patch};apply();
  const store=local();if(!store)return Promise.resolve();
  return store.get(KEY).then(saved=>store.set({[KEY]:{...clean(saved?.[KEY]),...patch,...(state.known?{known:written(state.known)}:{})}})).catch(()=>{});
 }
 function onChange(event){
  const el=event.target;if(el?.dataset?.rdField!=='demo'||el.type!=='checkbox')return;
  if(el.dataset.setting==='demoMode')void set({on:el.checked});
  else if(el.dataset.setting==='demoCourses')void set({courses:el.checked});
 }
 function hook(){
  const shadow=root.document?.getElementById?.('reserve-companion-host')?.shadowRoot;
  if(shadow&&!hooked.has(shadow)){hooked.add(shadow);shadow.addEventListener('change',onChange);}
 }
 // The first frame: a page opened while it is on stays unseen until its first pass is done (a moment; never more than
 // a second and a half), so the real names are never painted.
 // (On a page of Canvas's own this file comes after the page: feature-loader.js, which comes with it, has held it so far.)
 let waitSheet=null,waitTimer=0,heldForNames=false;
 const held=()=>[...(root.document?.documentElement?.children||[])].find(el=>el.tagName==='STYLE'&&el.hasAttribute('data-rd-demo-wait'));
 function wait(){
  const doc=root.document,into=doc?.documentElement;if(!into)return;
  waitSheet=held();
  if(waitSheet)waitSheet.removeAttribute('data-rd-demo-wait');
  else{waitSheet=doc.createElement('style');waitSheet.textContent='html{visibility:hidden!important}';into.append(waitSheet);}
  waitTimer=setTimeout(reveal,1500);waitTimer?.unref?.();
 }
 function reveal(){
  heldForNames=false;
  if(waitTimer){clearTimeout(waitTimer);waitTimer=0;}
  if(waitSheet){waitSheet.remove();waitSheet=null;try{root.document?.documentElement?.setAttribute('data-rd-demo-at',String(Math.round(root.performance?.now?.()||0)));}catch{}}
 }
 function start(){
  if(started||!root.document||!local())return;
  // (Canvas's own assignment pages that Canvas Harness leaves as they are: nothing here either)
  if(root.ReserveSite?.vanillaPage?.(root.location))return;
  started=true;
  let early=false;try{early=root.localStorage?.getItem(FLAG)==='1';}catch{}
  if(early||held())wait();
  local().get(KEY).then(saved=>{state=clean(saved?.[KEY]);apply();}).catch(()=>reveal());
  root.chrome.storage.onChanged?.addListener?.((changes,area)=>{
   if(area!=='local'||!changes?.[KEY])return;
   const next=clean(changes[KEY].newValue);
   // (what is written down has no email and no login: this page's own answer from Canvas, which has them, stays)
   const same=next.known&&JSON.stringify(next.known)===JSON.stringify(written(state.known));
   if(next.on!==state.on||next.courses!==state.courses||next.seed!==state.seed){
     state={...next,known:next.on?same||!next.known?state.known:next.known:null};
     apply();
   }
   else if(next.known&&!same){state={...state,known:next.known};again();}
  });
  hook();setInterval(hook,1500)?.unref?.();
 }

 // The switches in the settings (Settings > Screen sharing).
 function panel(toggle,group){
  if(typeof toggle!=='function'||typeof group!=='function')return '';
  return `<div class="cz-pane" data-pane="demo">${group('Screen sharing','',`<div class="cz-toggles">${toggle('demoMode','Demo mode','',{checked:state.on,field:'demo'})}${toggle('demoCourses','Course names too','',{checked:state.courses,field:'demo'})}</div>`)}</div>`;
 }

 const api={KEY,FLAG,PEOPLE,COURSES,GRADE,clean,knownOf,hash,table,patternOf,swap,basePct,fakePct,letterFor,fakeGrade,madeCourse,madeWork,said,fakeGpa,panel,TAG,
  state:()=>({...state}),set,onChange,changed(fn){told.add(fn);return ()=>told.delete(fn);},
  // (for the tests: a page's own pass, without waiting for the page)
  _pass(node,s){state=clean({...state,...s,known:s?.known??state.known});remake();walk(node);},
  _restore(){restoreAll();},
  _css:PAGE_CSS};
 root.ReserveDemoMode=api;
 if(typeof module==='object'&&module.exports)module.exports=api;
 // (start() asks site.js whether this page is left alone. Edge can run this file before the page-start group: then it waits a task,
 //  or for the page's own document, and nothing has been painted yet)
 else if(root.ReserveSite)start();
 else if(root.document)setTimeout(()=>{if(root.ReserveSite||root.document.readyState!=='loading')start();else root.document.addEventListener('DOMContentLoaded',start,{once:true});},0);
})(globalThis);
