/* Feedback, the pure part: which graded work the Feedback view lists, in what order and under which heading, what a
   teacher's comment and a rubric comment say once scores are hidden, and how the read answers become the view's rows.
   No DOM, no Canvas reads, no clock of its own: feedback-view.js asks Canvas and draws; tests run this under a fixed
   clock. Nothing here writes anywhere. Creator: Flzsh. */
(function(root,factory){const api=factory(root);root.ReserveFeedbackModel=api;if(typeof module==='object'&&module.exports)module.exports=api;})(globalThis,function(){
 'use strict';
 // Ten pieces of work are read at a time (each read is three small GETs: account, submission, account), more on request.
 const PAGE=10,MODULE=6;
 const str=v=>typeof v==='string'?v:v==null?'':String(v);
 const digits=v=>/^\d+$/.test(str(v));
 // Only what the Grades page already counts as scored work: a posted score or grade (core.js blanks one the teacher has
 // not posted, so nothing held back is ever asked for), not excused, not the student's own task.
 function scored(item){
  if(!item||typeof item!=='object'||item.personal||item.state==='excused')return false;
  if(!digits(item.id)||!digits(item.courseId))return false;
  return Number.isFinite(item.score)||typeof item.grade==='string'&&item.grade.trim()!=='';
 }
 // When the work came back: graded, else last changed, else due.
 function when(item){for(const v of [item?.gradedAt,item?.updatedAt,item?.dueAt]){const t=Date.parse(v||'');if(Number.isFinite(t))return t;}return 0;}
 const keyOf=item=>str(item.courseId)+':'+str(item.id);
 // Every graded piece of work in the chosen course (or all visible courses), newest first; one row per assignment.
 function graded(items,{courseId='all',courses=null}={}){
  const allowed=Array.isArray(courses)?new Set(courses.map(c=>str(c?.id))):null,seen=new Set(),out=[];
  for(const item of Array.isArray(items)?items:[]){
   if(!scored(item))continue;
   const course=str(item.courseId);if(courseId!=='all'&&course!==str(courseId))continue;if(allowed&&!allowed.has(course))continue;
   const key=keyOf(item);if(seen.has(key))continue;seen.add(key);
   out.push({key,item,at:when(item)});
  }
  return out.sort((a,b)=>b.at-a.at||a.key.localeCompare(b.key));
 }
 // ---- headings: This week, Last week, then the month (with its year when it is not this year). Weeks start on Monday,
 // as everywhere else in Canvas Harness, so a Sunday-night return sits with the rest of its week.
 const dayNumber=key=>Math.round(Date.parse(key+'T12:00:00Z')/864e5);
 const MONTHS=['January','February','March','April','May','June','July','August','September','October','November','December'];
 function period(at,{today,dayOf}){
  if(!at)return {key:'undated',label:'Earlier'};
  const day=dayOf(at),n=dayNumber(day),t=dayNumber(today),weekday=(new Date(today+'T12:00:00Z').getUTCDay()+6)%7,monday=t-weekday;
  if(n>=monday)return {key:'week',label:'This week'};
  if(n>=monday-7)return {key:'last-week',label:'Last week'};
  const [y,m]=day.split('-'),[ty]=today.split('-');
  return {key:y+'-'+m,label:MONTHS[Number(m)-1]+(y===ty?'':' '+y)};
 }
 function group(entries,{now,dayOf}){
  const today=dayOf(now),groups=[],byKey=new Map();
  for(const entry of entries){
    const p=period(entry.at,{today,dayOf});
    let g=byKey.get(p.key);
    if(!g){g={...p,entries:[]};byKey.set(p.key,g);groups.push(g);}
    g.entries.push(entry);
  }
  return groups;
 }
 // ---- scores inside words. With Show grades off nothing numeric about the grade may show, and a teacher's comment often
 // carries one ("Score: 9/10", "18 out of 20", "-2 for late", "B+ work"). Each such span becomes a hidden part; the
 // words around it stay. (Cautious on purpose: a date written 12/5 is hidden too.)
 const SCORE=[
  /\b(?:score|grade|mark|marks|points?|pts|total)\s*[:=]\s*(?:[A-F][+\-−]?(?![\w'’])|\d+(?:\.\d+)?(?:\s*(?:\/|⁄|out\s+of)\s*\d+(?:\.\d+)?)?(?:\s*(?:%|pts?\b|points?\b))?)/gi,
  /\b\d+(?:\.\d+)?\s*(?:\/|⁄|∕|out\s+of)\s*\d+(?:\.\d+)?(?:\s*(?:%|pts?\b|points?\b|marks?\b))?/gi,
  /(?<![\w.])[-−+]\s?\d+(?:\.\d+)?(?:\s*(?:%|pts?\b|points?\b|marks?\b))?(?![\w/])/g,
  /\b\d+(?:\.\d+)?\s*(?:%|percent\b|pts?\b|points?\b|marks?\b)/gi,
  /(?<![\w'’])[A-F][+\-−](?![\w'’])/g,
  /(?<=\b(?:an?|grade|graded|score|scored|earned|received|got|gets|deserves?|is|was)\s)[A-F](?![\w'’+\-−])(?=\s*(?:[.!,;:)]|$|\s(?:on|for|in|grade|work|paper|essay|overall|again|this|here|so)\b))/g,
  // a grade word, then (a dash, a colon or up to three small words: "is", "of", "a") the value itself: "You scored 85",
  // "Grade 92", "a score of 85", "your grade is 85", "I gave you a 9", "Total 17", "deducted 5" (only the value is hidden)
  /(?<=\b(?:scored?|scores|grade[sd]?|marks?|points|pts|total|overall|earned|got|gets|received|gave\s{1,3}you|deducted|minus|lost|took\s{1,3}off)(?:\s{0,3}[:=\-–—]\s{0,3}|\s{1,3})(?:(?:is|was|of|a|an|you|your|it|now|at)\s{1,3}){0,3})\d+(?:\.\d+)?(?:\s{0,3}(?:\/|⁄|∕|out\s{1,3}of)\s{0,3}\d+(?:\.\d+)?)?(?:\s{0,3}(?:%|pts?\b|points?\b|marks?\b))?/gi,
  // the same for a letter: "Grade - B", "earned a B", "Overall: C" (the letter itself is matched as written)
  /(?<=\b(?:[Ss]core[sd]?|SCORE|[Gg]rade[sd]?|GRADE|[Ee]arned|[Gg]ot|[Gg]ets|[Rr]eceived|[Gg]ave\s{1,3}you|[Oo]verall|[Rr]esult)(?:\s{0,3}[:=\-–—]\s{0,3}|\s{1,3})(?:(?:is|was|of|a|an|you|your|it|now|at)\s{1,3}){0,3})[A-F][+\-−]?(?![\w'’])/g,
  // a pass/fail grade said as one: "Grade: Pass", "result was complete"; a letter after "=": "85/100 = B"
  /(?<=\b(?:grade[sd]?|score|result|mark)(?:\s{0,3}[:=\-–—]\s{0,3}|\s{1,3}(?:is|was)\s{1,3}))(?:pass(?:ed)?|fail(?:ed)?|complete|incomplete|no\s{1,3}credit|credit)\b/gi,
  /(?<==\s{0,3})[A-F][+\-−]?(?![\w'’])/g
 ];
 // A comment that is only a score or a grade ("92", "B+", "Pass.") is hidden whole.
 const BARE=/^\s*(?:[A-F][+\-−]?|[-−+]?\d+(?:\.\d+)?\s{0,2}%?|pass(?:ed)?|fail(?:ed)?|complete|incomplete)\s{0,2}[.!]?\s*$/i;
 // The work's own score and grade, when known, are hidden where they stand alone in the words ("92, well done", "B.").
 // A one-digit score or a single letter only at the end of a sentence, so "part 2 of" and "Plan B for" stay.
 const escRe=v=>v.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
 function own(known){
  const out=[];if(!known||typeof known!=='object')return out;
  const values=[Number.isFinite(known.score)?String(known.score):'',str(known.grade).trim().replace(/\s{0,2}%$/,'')];
  for(const v of new Set(values.filter(Boolean))){
   if(/^\d+(?:\.\d+)?$/.test(v))out.push(v.length>1?new RegExp(`(?<![\\w.])${escRe(v)}(?![\\w]|[.,]\\d)`,'g'):new RegExp(`(?<![\\w.])${v}(?=\\s{0,2}(?:[.!?)](?!\\d)|$))`,'g'));
   else if(/^[A-F]$/.test(v))out.push(new RegExp(`(?<![\\w'’])${v}(?=\\s{0,2}(?:[.!?)]|$))`,'g'));
  }
  return out;
 }
 function mask(text,known){
  const value=str(text),spans=[];
  if(value.trim()&&BARE.test(value))return [{t:'hidden'}];
  for(const re of [...SCORE,...own(known)]){
    re.lastIndex=0;
    let m;
    while((m=re.exec(value))){if(!m[0].length){re.lastIndex++;continue;}spans.push([m.index,m.index+m[0].length]);}
  }
  spans.sort((a,b)=>a[0]-b[0]||b[1]-a[1]);
  const merged=[];for(const s of spans){const last=merged[merged.length-1];if(last&&s[0]<=last[1])last[1]=Math.max(last[1],s[1]);else merged.push([...s]);}
  const parts=[];let at=0;for(const [a,b]of merged){if(a>at)parts.push({t:'text',v:value.slice(at,a)});parts.push({t:'hidden'});at=b;}
  if(at<value.length)parts.push({t:'text',v:value.slice(at)});
  return parts.length?parts:[{t:'text',v:''}];
 }
 // The same, as one string (tests, short previews): a hidden span reads "▒▒".
 const masked=text=>mask(text).map(p=>p.t==='hidden'?'▒▒':p.v).join('');
 // A comment as words: Canvas sends plain text; spaces are tidied, paragraphs kept, very long text cut.
 function clean(text,max=4000){
  const v=str(text).replace(/\r\n?/g,'\n').replace(/[ \t ]+/g,' ').replace(/ *\n */g,'\n').replace(/\n{3,}/g,'\n\n').trim();
  return v.length>max?v.slice(0,max-1).trimEnd()+'…':v;
 }
 // ---- whose comment it is. The read gives only an author id. The student's own replies are not feedback. When the
 // course's teachers are known, another student's comment (a peer review) is told apart; when they are not known,
 // every comment that is not the student's own is shown as feedback.
 function whose(comment,selfId,staff){
  const author=str(comment?.author_id??comment?.author?.id);
  if(!author)return 'other';
  if(selfId!=null&&author===str(selfId))return 'self';
  if(staff&&staff.size)return staff.has(author)?'teacher':'peer';
  return 'other';
 }
 // ---- what was handed in (the snapshot's own rows): a file Canvas's document viewer shows, where a teacher may have
 // written on it. Canvas does not say whether anything was written there, so the mark names the file, not marks on it.
 const VIEWER=new Set(['online_upload','student_annotation']);
 function handedIn(rawAssignments){
  const map=new Map();
  for(const a of Array.isArray(rawAssignments)?rawAssignments:[]){
   const s=a?.submission;if(!s||typeof s!=='object')continue;
   const type=str(s.submission_type),files=Array.isArray(s.attachments)?s.attachments.filter(f=>f&&digits(f.id)).length:0;
   if(type||files)map.set(str(a.course_id??a.courseId)+':'+str(a.id),{type,files});
  }
  return map;
 }
 const fileToView=info=>!!info&&(VIEWER.has(info.type)||info.files>0&&info.type!=='online_text_entry'&&info.type!=='online_url');
 // The teachers of each course, when the snapshot happens to carry them (course.teachers); empty otherwise.
 function staffOf(rawCourses){
  const map=new Map();
  for(const c of Array.isArray(rawCourses)?rawCourses:[]){
    const ids=new Set((Array.isArray(c?.teachers)?c.teachers:[]).map(t=>str(t?.id)).filter(Boolean));
    if(ids.size)map.set(str(c.id),ids);
  }
  return map;
 }
 // ---- one read made readable. `reading` is what api.js readSubmissionFeedback answers ({submission_comments,
 // rubric_assessment}); `rubric` the assignment's criteria (their names label the rubric comments, in the rubric's order).
 // `known` is the work's own {score, grade}: where they stand alone in the words they are hidden as well.
 function digest(reading,{selfId=null,staff=null,showGrades=false,rubric=[],known=null}={}){
  const parts=text=>showGrades?[{t:'text',v:text}]:mask(text,known);
  const comments=[];
  for(const c of Array.isArray(reading?.submission_comments)?reading.submission_comments:[]){
   const who=whose(c,selfId,staff);if(who==='self')continue;
   const text=clean(c?.comment),files=Array.isArray(c?.attachments)?c.attachments.length:0,media=c?.attachment===true&&!Array.isArray(c?.attachments);
   if(!text&&!files&&!media)continue;
   comments.push({text,parts:text?parts(text):[],at:Date.parse(c?.created_at||'')||0,files,media,who});
  }
  comments.sort((a,b)=>a.at-b.at);
  const criteria=new Map((Array.isArray(rubric)?rubric:[]).map((r,i)=>[str(r?.id),{label:clean(r?.description,80)||'Criterion '+(i+1),order:i}]));
  const rubricNotes=[];
  const assessment=reading?.rubric_assessment&&typeof reading.rubric_assessment==='object'?reading.rubric_assessment:{};
  for(const [id,row]of Object.entries(assessment)){
    const text=clean(row?.comments,1500);
    if(!text)continue;
    const c=criteria.get(str(id));
    rubricNotes.push({id:str(id),label:c?.label||'Rubric',order:c?c.order:1e6,text,parts:parts(text)});
  }
  rubricNotes.sort((a,b)=>a.order-b.order||a.id.localeCompare(b.id));
  return {comments,rubric:rubricNotes,files:comments.reduce((n,c)=>n+c.files,0),media:comments.some(c=>c.media),any:comments.length>0||rubricNotes.length>0};
 }
 // A short preview of the first comment (Home's module): one line of words, hidden spans kept hidden.
 function preview(d,max=140){
  const first=d?.comments?.find(c=>c.text)||null,source=first||d?.rubric?.[0]||null;if(!source)return [];
  const out=[];let left=max;
  for(const p of source.parts){
    if(left<=0)break;
    if(p.t==='hidden'){out.push(p);left-=2;continue;}
    const v=p.v.replace(/\s+/g,' ');
    if(v.length<=left){out.push({t:'text',v});left-=v.length;}
    else{let cut=v.slice(0,Math.max(0,left-1));const space=cut.lastIndexOf(' ');if(space>0&&space>cut.length-24)cut=cut.slice(0,space);out.push({t:'text',v:cut.trimEnd()+'…'});left=0;}
  }
  return out;
 }
 // ---- the rows. `results` maps an entry's key to its read: {state:'loading'|'ready'|'hidden'|'error', data}.
 // A course whose every read Canvas refused (403/404) is "closed": one line for it, not a row per piece of work.
 // Within each heading, work with something written stands as a card; read work with nothing written folds into one
 // quiet line at the heading's end; work still being read keeps its place.
 function layout(entries,results,{limit=PAGE,now=Date.now(),dayOf,digestOf}={}){
  const shown=entries.slice(0,limit),count=new Map(),refused=new Map();
  for(const e of shown){
    const course=str(e.item.courseId);
    count.set(course,(count.get(course)||0)+1);
    if(results.get(e.key)?.state==='hidden')refused.set(course,(refused.get(course)||0)+1);
  }
  const closed=[...refused].filter(([course,n])=>n===count.get(course)).map(([course])=>course),shut=new Set(closed);
  const rows=shown.filter(e=>!shut.has(str(e.item.courseId))).map(e=>{
    const r=results.get(e.key)||{state:'queued'};
    const d=r.state==='ready'?digestOf(e,r.data):null;
    return {...e,state:r.state,error:r.error||'',digest:d,quiet:r.state==='ready'&&!d.any||r.state==='hidden'};
  });
  const groups=group(rows,{now,dayOf}).map(g=>({...g,cards:g.entries.filter(r=>!r.quiet),quiet:g.entries.filter(r=>r.quiet)}));
  const read=rows.filter(r=>r.state==='ready'||r.state==='hidden').length,written=rows.filter(r=>r.digest?.any).length,waiting=rows.filter(r=>r.state==='queued'||r.state==='loading').length;
  return {groups,closed,more:entries.length>limit,total:entries.length,shown:shown.length,read,written,waiting,errors:rows.filter(r=>r.state==='error').length};
 }
 // What the Home module lists: the newest work with something written, up to `n`, and whether reading is still going.
 function latest(entries,results,{n=3,digestOf}={}){
  const out=[];let waiting=false;
  for(const e of entries.slice(0,MODULE)){
    const r=results.get(e.key);
    if(!r||r.state==='loading'||r.state==='queued'){waiting=true;continue;}
    if(r.state!=='ready')continue;
    const d=digestOf(e,r.data);
    if(d.any)out.push({...e,digest:d});
    if(out.length>=n)break;
  }
  return {rows:out,waiting:waiting&&out.length<n};
 }
 // Canvas's own place for one piece of returned work: the submission page (comments, rubric, and "View Feedback" on the
 // file, where any annotations are), the student's own.
 function submissionUrl(origin,item,selfId){
  if(!digits(item?.courseId)||!digits(item?.id))return '';
  return digits(selfId)?`${origin}/courses/${item.courseId}/assignments/${item.id}/submissions/${selfId}`:`${origin}/courses/${item.courseId}/assignments/${item.id}`;
 }
 return {PAGE,MODULE,scored,when,graded,period,group,mask,masked,clean,whose,handedIn,fileToView,staffOf,digest,preview,layout,latest,submissionUrl};
});
