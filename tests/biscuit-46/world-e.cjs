'use strict';
// Five more students for the everyday lines, built from world-e.json (all invented). "now" is Wednesday 13 January 2027, 3:40 PM in New York (UTC-5).
const DATA=require('./world-e.json'),DAY=864e5,wall=(y,mo,d,h,mi)=>Date.UTC(y,mo-1,d,h+5,mi),NOW=wall(2027,1,13,15,40);
const student=D=>function world({at=NOW,extra={}}={}){
 const now=at,iso=v=>new Date(v).toISOString(),due=(d,t)=>{const [h,m]=t.split(':').map(Number);return iso(wall(2027,1,13,h,m)+d*DAY);};
 const colors=['#B54B26','#2E6BA8','#7A4E9E','#A87A12','#0F7C8C','#3E7D5A','#9E4E6A'];
 const courses=D.courses.map((c,i)=>({id:c.id,name:c.name,shortName:c.short,course_code:c.code,color:colors[i%7],score:c.score})),cname=id=>courses.find(c=>c.id===id).name;
 const assignments=D.work.map(w=>({id:w.id,title:w.title,name:w.title,courseId:w.course,course:cname(w.course),courseName:cname(w.course),kind:'assignment',workKind:w.kind,dueAt:due(w.day,w.time),dueDay:'',points:w.points,
  url:`https://school.invalid/courses/${w.course}/assignments/${w.id}`,description:w.title+'.',missing:w.state==='missing',submitted:['submitted','graded'].includes(w.state),state:w.state==='graded'?'graded':w.state==='submitted'?'submitted':'unsubmitted',
  done:['submitted','graded'].includes(w.state),estimate:0,steps:0,stepsDone:0,pinned:false,submissionTypes:['online_upload'],...(Number.isFinite(w.score)?{score:w.score}:{})}));
 const files=D.files.map((f,i)=>({id:f.id,title:f.name,name:f.name,courseId:f.course,kind:'file',url:`https://school.invalid/courses/${f.course}/files/70${i}`,size:300000,updatedAt:iso(now-3*DAY)}));
 const pages=[{id:'syllabus:'+D.syllabus.course,title:cname(D.syllabus.course)+' syllabus',courseId:D.syllabus.course,body:'<p>'+D.syllabus.text+'</p>',url:`/courses/${D.syllabus.course}/assignments/syllabus`}];
 const announcements=D.announcements.map((a,i)=>({id:a.id,title:a.title,message:'<p>'+a.text+'</p>',courseId:a.course,postedAt:iso(now-a.daysAgo*DAY),unread:a.unread,url:`https://school.invalid/courses/${a.course}/discussion_topics/80${i}`}));
 const messages=D.messages.map(m=>({id:m.id,subject:m.subject,title:m.subject,lastMessage:m.text,participants:['Course Teacher'],workflowState:'unread',at:iso(now-.1*DAY),url:'https://school.invalid/conversations#/'+m.id}));
 return {now,timeZone:'America/New_York',ai:true,pet:{name:'Biscuit',knowledge:'most',roam:'page',nudges:'helpful'},companion:{name:'Biscuit'},settings:{showGrades:true,bedtime:'22:30',timeZone:'America/New_York'},showGrades:true,
  courses,assignments,workItems:assignments,planner:assignments,personalTasks:[],local:{},files,pages,modules:[],announcements,messages,unreadAnnouncements:announcements.filter(a=>a.unread).length,
  grades:[...courses.map(c=>({id:'course-grade-'+c.id,title:c.name,courseId:c.id,value:c.score,text:String(c.score)})),...assignments.filter(a=>Number.isFinite(a.score)).map(a=>({id:'grade-'+a.id,title:a.title,courseId:a.courseId,value:a.score,score:a.score,points:a.points}))],
  reminders:[],notes:[{id:'scratchpad',title:'Your notes',text:'call the orthodontist'}],bookmarks:[],links:[],features:[],homeModules:[],tabs:['home','assignments','planner','materials','messages','grades'],pageKind:'dashboard',pathname:'/',focus:{running:false},focusHistory:[],studyAids:{},newWork:[],...extra};
}
module.exports=Object.fromEntries(Object.entries(DATA).map(([key,D])=>[key,{world:student(D),wall,NOW,DAY}]));
