/*! Canvas Harness · Deadline alerts · Original creator Flzsh · GPL-3.0-only. */
// What to alert and when, outside the Canvas tab (the worker shows them: deadline-alerts-worker.js). No storage, no
// clock and no browser here: everything comes in as arguments, so the rules can be tested on their own.
//   clean(prefs)                 the student's choices, made safe (KEY in chrome.storage.local)
//   collect({cache,personal,core,personalWork,zone})   the work the extension already keeps, as alert items; zone: the computer's
//   plan({items,changes,prefs,zone,now,sent})     what goes off now, what comes next, and when to wake
//   note(group,{zone,now})       the words of one notification (title, course and due time only; never points or grades)
//   when(at,{zone,now})          "Today 7:00 PM", for the list of what is coming
//   relive(items,live)           the due dates Canvas gave just before an alert, laid over a cache that has not caught up
// Times are the student's own zone (settings.timeZone, as Home shows deadlines). An alert is known by its work, its kind
// and the due date it was made for, so a deadline that moves gets its alerts again.
(function(root){'use strict';
 const KEY='reserve:alerts',SENT='reserve:alerts:sent',OPEN='reserve:alerts:open',ASK='reserve:alerts:asking',LIVE='reserve:alerts:live',CHECKED='reserve:alerts:checked';
 const MIN=60000,HOUR=60*MIN,DAY=24*HOUR;
 const KINDS=['evening','morning','hours3','hours1'];
 const EVENING=19*60,MORNING=7*60,LEAD={hours3:3*HOUR,hours1:HOUR};
 const BEFORE=10*MIN;        // an alert comes at least this long before the work is due
 const MERGE=45*MIN;         // two alerts for one piece of work closer than this are one
 const HORIZON=15*DAY;       // work due further away has nothing coming yet
 const MOVED_FOR=3*DAY;      // a moved deadline seen longer ago than this is old news
 const KEEP=21*DAY,KEEP_MAX=3000;
 const ZONE='America/New_York';
 const isRecord=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
 const words=(v,n)=>String(v??'').replace(/[\u0000-\u001f\u007f]/g,' ').replace(/\s+/g,' ').trim().slice(0,n);
 const minute=v=>Number.isInteger(v)&&v>=0&&v<1440;

 // ---------------------------------------------------------------- the choices
 function defaults(){return {version:1,on:false,since:0,when:['evening','hours3'],quiet:{on:true,from:22*60,to:7*60},off:[]};}
 function clean(value){
  const d=defaults();if(!isRecord(value))return d;
  const when=Array.isArray(value.when)?KINDS.filter(k=>value.when.includes(k)):d.when;
  const q=isRecord(value.quiet)?value.quiet:{};
  const off=Array.isArray(value.off)?[...new Set(value.off.map(String).filter(id=>/^(?:\d{1,20}|personal)$/.test(id)))].slice(0,500):[];
  return {version:1,on:value.on===true,since:Number.isFinite(value.since)&&value.since>0?value.since:0,when,
   quiet:{on:typeof q.on==='boolean'?q.on:d.quiet.on,from:minute(q.from)?q.from:d.quiet.from,to:minute(q.to)?q.to:d.quiet.to},off};
 }
 function zoneOf(zone){try{new Intl.DateTimeFormat('en-US',{timeZone:zone});return typeof zone==='string'&&zone?zone:ZONE;}catch{return ZONE;}}

 // ---------------------------------------------------------------- wall clocks in a zone
 const formats=new Map();
 function fmt(zone,options){
  const key=zone+JSON.stringify(options);
  let f=formats.get(key);
  if(!f){if(formats.size>40)formats.clear();f=new Intl.DateTimeFormat('en-US',{timeZone:zone,...options});formats.set(key,f);}
  return f;
 }
 // the local date and minute of the day of an instant
 function local(ms,zone){
  const o={};for(const p of fmt(zone,{hourCycle:'h23',year:'numeric',month:'numeric',day:'numeric',hour:'numeric',minute:'numeric',second:'numeric'}).formatToParts(new Date(ms)))o[p.type]=p.value;
  return {y:+o.year,m:+o.month,d:+o.day,min:(+o.hour%24)*60+ +o.minute,s:+o.second};
 }
 const offset=(ms,zone)=>{const p=local(ms,zone);return Date.UTC(p.y,p.m-1,p.d,0,p.min,p.s)-Math.floor(ms/1000)*1000;};
 // the instant a wall clock in the zone shows that date and minute (a minute that does not exist, when the clocks jump
 // forward, is read as the same time on the other side of the jump)
 function wall(y,m,d,min,zone){
  const guess=Date.UTC(y,m-1,d,0,min),first=guess-offset(guess,zone),second=guess-offset(first,zone);
  return offset(second,zone)===offset(first,zone)?second:Math.max(first,second);
 }
 function shift(y,m,d,n){const t=new Date(Date.UTC(y,m-1,d+n));return {y:t.getUTCFullYear(),m:t.getUTCMonth()+1,d:t.getUTCDate()};}
 const dayNumber=p=>Math.round(Date.UTC(p.y,p.m-1,p.d)/DAY);

 // ---------------------------------------------------------------- quiet hours
 function quietAt(ms,q,zone){if(!q?.on||q.from===q.to)return false;const t=local(ms,zone).min;return q.from<q.to?t>=q.from&&t<q.to:t>=q.from||t<q.to;}
 // where the quiet span that holds ms began and where it ends
 function quietSpan(ms,q,zone){
  const p=local(ms,zone),over=q.from>q.to,early=over&&p.min<q.to;
  const s=early?shift(p.y,p.m,p.d,-1):p,e=over&&!early?shift(p.y,p.m,p.d,1):p;
  return {start:wall(s.y,s.m,s.d,q.from,zone),end:wall(e.y,e.m,e.d,q.to,zone)};
 }
 // When an alert set for `at` really goes off: never in quiet hours. Held to the end of them while that is still in time,
 // else brought forward to the minute before they began.
 function place(at,due,q,zone){
  if(!quietAt(at,q,zone))return at;
  const span=quietSpan(at,q,zone);
  return span.end<=due-BEFORE?span.end:span.start-MIN;
 }

 // ---------------------------------------------------------------- the work, as alert items
 // cache: the Canvas snapshot the dashboard keeps; personal: the account's own record (local check-offs, the zone,
 // hidden courses, personal tasks with a due time). Hidden courses never alert.
 // (a student who has saved nothing yet has no record: the zone is then the computer's own, as on Home)
 function collect({cache,personal,core,personalWork,zone}={}){
  const out={items:[],courses:[],zone:zoneOf(personal?.settings?.timeZone||zone),origin:'',account:''};
  if(!isRecord(cache)||!Array.isArray(cache.courses)||!Array.isArray(cache.assignments)||!core?.normalizeAssignment)return out;
  const origin=typeof cache.origin==='string'&&/^https:\/\/[\w.-]+$/.test(cache.origin)?cache.origin:'';out.origin=origin;out.account=String(cache.user?.id??'');
  const settings=isRecord(personal?.settings)?personal.settings:{},prefs=isRecord(settings.coursePrefs)?settings.coursePrefs:{};
  const courses=cache.courses.filter(c=>isRecord(c)&&/^\d{1,20}$/.test(String(c.id))).map(c=>
   core.normalizeCourse?core.normalizeCourse(c):{id:String(c.id),name:String(c.name||'')});
  let hidden=new Set();try{hidden=core.hiddenCourseIds?core.hiddenCourseIds(courses,settings):new Set();}catch{}
  const named=new Map();
  for(const c of courses){
   const own=words(prefs[c.id]?.name,100),label=core.courseLabel?.(c.name);
   named.set(c.id,own||words(c.nickname,100)||words(label?.title,100)||words(c.name,100)||'Course');
  }
  out.courses=courses.filter(c=>!hidden.has(c.id)).map(c=>({id:c.id,name:named.get(c.id)}));
  const tasks=isRecord(personal?.tasks)?personal.tasks:{},byId=new Map(courses.map(c=>[c.id,c])),seen=new Set();
  const absolute=url=>{try{const u=new URL(url,origin||undefined);return u.protocol==='https:'&&(!origin||u.origin===origin)?u.href:'';}catch{return '';}};
  for(const raw of cache.assignments){
   if(!isRecord(raw))continue;const course=byId.get(String(raw.course_id));if(!course)continue;
   let a;try{a=core.normalizeAssignment(raw,course);}catch{continue;}
   if(!/^(?:\d{1,20}|quiz-\d{1,20})$/.test(a.id)||seen.has(course.id+':'+a.id))continue;seen.add(course.id+':'+a.id);
   const own=isRecord(tasks[a.id])?tasks[a.id]:null,
    done=(core.isWorkComplete?core.isWorkComplete(a,own):core.isComplete(a))||own?.checkedOff===true||own?.progress==='done';
   const due=Date.parse(a.dueAt||''),item={
    key:'a:'+course.id+':'+a.id,
    id:a.id,
    courseId:course.id,
    course:named.get(course.id),
    title:words(a.name,200)||'Assignment',
    due:Number.isFinite(due)?due:null,
    url:absolute(a.url),
    done:!!done,
    hidden:hidden.has(course.id),
    check:/^\d+$/.test(a.id)
   };
   // A discussion with two due dates (a reply by Thursday, two classmates answered by Sunday) has none of its own. Its row
   // carries the first one, and keeps it when that part was missed; here each date with a part still open has its own alerts.
   const dated=item.done||raw.due_at?[]:(a.checkpoints||[]).filter(c=>c.tag&&c.dueAt),
    parts=[...new Set(dated.map(c=>c.dueAt))].map(at=>dated.filter(c=>c.dueAt===at)).filter(list=>list.some(c=>!c.done));
   if(parts.length)for(const list of parts)out.items.push({...item,key:item.key+':'+list[0].tag,part:list.map(c=>c.tag),due:Date.parse(list[0].dueAt)});
   else out.items.push(item);
  }
  if(personalWork?.normalize&&isRecord(personal))try{
   for(const t of personalWork.normalize(personal,cache.courses)){
    if(t.repeat||!t.dueAt)continue;const due=Date.parse(t.dueAt);if(!Number.isFinite(due))continue;
    const own=isRecord(tasks[t.id])?tasks[t.id]:null;
    out.items.push({
     key:'p:'+t.id,
     id:t.id,
     courseId:t.courseId,
     course:t.courseId==='personal'?'Personal':named.get(t.courseId)||'Personal',
     title:words(t.name,200)||'Task',
     due,
     url:origin?origin+'/?reserve=open':'',
     done:t.state==='done'||own?.checkedOff===true||own?.progress==='done',
     hidden:t.courseId!=='personal'&&hidden.has(t.courseId),
     check:false
    });
   }
  }catch{}
  if(out.items.some(i=>i.courseId==='personal')&&!out.courses.some(c=>c.id==='personal'))out.courses.push({id:'personal',name:'Personal'});
  return out;
 }

 // ---------------------------------------------------------------- a due date Canvas moved since the dashboard looked
 const iso=ms=>new Date(ms).toISOString();
 // the id a moved deadline is said under, by the work and its new date, whoever saw the move first (the worker's check
 // before an alert, or the dashboard's Deadline changes): so it is said once
 const movedId=(key,due)=>'moved|'+key+'|'+(Number.isFinite(due)?iso(due):'none');
 const same=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)?Math.abs(a-b)<=MIN:a==null&&b==null;
 // live: {work key: {from, to, at}}, what Canvas said (to) when the cache said `from`. Laid over the work while the cache
 // still says `from`; once the cache says anything else it knows better (it caught up, or the date moved again) and the
 // entry goes. -> {items, live (what is still needed)}
 function relive(items,live,now=Date.now()){
  const keep={},rows=isRecord(live)?live:{},list=Array.isArray(items)?items:[];
  const out=list.map(item=>{
   const r=item&&rows[item.key];
   if(!isRecord(r)||!Number.isFinite(r.at)||now-r.at>KEEP||!same(item.due,r.from))return item;
   keep[item.key]=r;return {...item,due:Number.isFinite(r.to)?r.to:null};
  });
  return {items:out,live:keep};
 }
 // the notification group for a move Canvas showed just before an alert
 function moved(item,to,before=item?.due){
  return {
   ids:[movedId(item.key,to)],
   at:null,
   kind:'moved',
   moved:{before:Number.isFinite(before)?before:null,after:Number.isFinite(to)?to:null},
   item:{...item,due:Number.isFinite(to)?to:null}
  };
 }

 // ---------------------------------------------------------------- the plan
 function raw(item,kind,zone){
  const due=item.due,p=local(due,zone);
  if(kind==='evening'){const b=shift(p.y,p.m,p.d,-1);return wall(b.y,b.m,b.d,EVENING,zone);}
  if(kind==='morning')return wall(p.y,p.m,p.d,MORNING,zone);
  return due-LEAD[kind];
 }
 // items: from collect(); changes: the deadline-changes history; sent: {alert id: when it went off}; fresh: the keys of
 // work whose new due date was said just now (what would be late for it, that note has said).
 // -> {fire:[group], next:ms|null, coming:[group], covered:[ids to record as sent without a notification]}
 //    a group: {ids, at, kind, item, moved?}
 function plan({items=[],changes=[],prefs,zone,now=Date.now(),sent={},fresh=[]}={}){
  const told=new Set(fresh),p=clean(prefs),z=zoneOf(zone),q=p.quiet,off=new Set(p.off),since=p.since||0,done=new Set(),fire=[],coming=[],covered=[];let next=null;
  const was=id=>Object.prototype.hasOwnProperty.call(sent||{},id);
  const wake=at=>{if(next===null||at<next)next=at;};
  // the first moment from now an alert may go off, at least BEFORE ahead of `end`: now, or when quiet hours end (null: none)
  const slot=(t,end)=>{if(!quietAt(t,q,z))return t<=end-BEFORE?t:null;const e=quietSpan(t,q,z).end;return e<=end-BEFORE?e:null;};
  const live=new Map();
  for(const item of items){
   if(!item||item.hidden||off.has(String(item.courseId))){continue;}
   live.set(item.courseId+':'+item.id,item);
   if(item.done)done.add(item.courseId+':'+item.id);
   if(item.done||!Number.isFinite(item.due)||item.due<=now||item.due-now>HORIZON)continue;
   const list=[];
   for(const kind of p.when){
    const at=raw(item,kind,z);if(!Number.isFinite(at)||at>item.due-BEFORE)continue;
    if(at<since)continue;                                   // set before alerts were on: never sent late
    const placed=place(at,item.due,q,z);if(placed>item.due-BEFORE)continue;
    list.push({id:item.key+'|'+kind+'|'+iso(item.due),kind,at:placed});
   }
   list.sort((a,b)=>a.at-b.at);
   const groups=[];
   for(const a of list){const g=groups.at(-1);if(g&&a.at-g.at<MERGE){g.ids.push(a.id);g.kind=a.kind;}else groups.push({ids:[a.id],at:a.at,kind:a.kind,item});}
   // a group one of whose alerts already went off has been said (a choice added later joins it quietly)
   const open=[];for(const g of groups){if(g.ids.some(was))covered.push(...g.ids.filter(id=>!was(id)));else open.push(g);}
   // what is already due to go off (the browser was closed, the computer slept): only the latest of them, once
   let late=open.filter(g=>g.at<=now);const ahead=open.filter(g=>g.at>now);
   if(late.length&&told.has(item.key)){covered.push(...late.flatMap(g=>g.ids));late=[];}
   // (in quiet hours it waits for their end, the others then said with it; with no time left before the work is due,
   // nothing: a late alert is never sent after the work is due)
   if(late.length){
    const last=late.at(-1),at=slot(now,item.due);
    if(at!==null){
     if(at!==now)covered.push(...late.slice(0,-1).flatMap(g=>g.ids));
     const g={...last,ids:at===now?late.flatMap(g=>g.ids):[...last.ids],at};
     while(ahead.length&&ahead[0].at-at<MERGE){const n=ahead.shift();g.ids.push(...n.ids);g.kind=n.kind;}
     if(at===now)fire.push(g);else ahead.unshift(g);
    }
   }
   for(const g of ahead){coming.push(g);wake(g.at);}
  }
  // a deadline a teacher moved (seen by the dashboard): once for each change, while it is news
  for(const c of Array.isArray(changes)?changes:[]){
   if(!isRecord(c)||typeof c.id!=='string'||c.read===true)continue;
   const id='moved|'+c.id,seen=Date.parse(c.observedAt),after=c.after==null?null:Date.parse(c.after),item=live.get(String(c.courseId)+':'+String(c.assignmentId));
   if(was(id)||!Number.isFinite(seen)||seen<since||now-seen>MOVED_FOR||off.has(String(c.courseId)))continue;
   if(items.some(i=>i&&String(i.courseId)===String(c.courseId)&&String(i.id)===String(c.assignmentId)&&i.hidden))continue;
   if(done.has(String(c.courseId)+':'+String(c.assignmentId))){covered.push(id);continue;}
   // (already said by the worker, from Canvas itself, before the dashboard saw it)
   if(was(movedId('a:'+c.courseId+':'+c.assignmentId,after))){covered.push(id);continue;}
   if(after!==null&&!(after>now))continue;
   const end=after===null?now+HORIZON:after,at=slot(now,end);if(at===null)continue;
   const group={
    ids:[id],
    at,
    kind:'moved',
    moved:{before:c.before==null?null:Date.parse(c.before),after},
    item:item||
     {
      key:'a:'+c.courseId+':'+c.assignmentId,
      id:String(c.assignmentId),
      courseId:String(c.courseId),
      course:words(c.course,100)||'Course',
      title:words(c.title,200)||'Assignment',
      due:after,
      url:'',
      done:false,
      check:/^\d+$/.test(String(c.assignmentId))
     }
   };
   if(at<=now)fire.push(group);else{coming.push(group);wake(at);}
  }
  coming.sort((a,b)=>a.at-b.at);fire.sort((a,b)=>(a.item.due??Infinity)-(b.item.due??Infinity));
  return {fire,next,coming,covered};
 }

 // ---------------------------------------------------------------- the words
 const timeOf=(ms,zone)=>fmt(zone,{hour:'numeric',minute:'2-digit'}).format(new Date(ms)).replace(/[\u202f\u00a0]/g,' ');
 function dayWord(ms,zone,now,long=true){
  const diff=dayNumber(local(ms,zone))-dayNumber(local(now,zone));
  if(diff===0)return 'today';if(diff===1)return 'tomorrow';if(diff===-1)return 'yesterday';
  if(diff>1&&diff<7)return fmt(zone,{weekday:long?'long':'short'}).format(new Date(ms));
  return fmt(zone,{month:'short',day:'numeric'}).format(new Date(ms));
 }
 const cap=s=>s.charAt(0).toUpperCase()+s.slice(1);
 function dueWords(due,{zone,now}){
  // (rounded first, then said: 59.6 min is "1 h", 11.6 h is not "12 h" but the clock time)
  const z=zoneOf(zone),left=due-now,mins=Math.max(1,Math.round(left/MIN));
  if(mins<60)return 'Due in '+mins+' min';
  const day=dayWord(due,z,now),time=timeOf(due,z),hours=Math.round(left/HOUR);
  if(day==='today'&&hours<12)return 'Due in '+hours+' h, at '+time;
  return 'Due '+day+' at '+time;
 }
 function note(group,{zone,now=Date.now()}={}){
  const z=zoneOf(zone),item=group.item||{},course=words(item.course,100);
  if(group.kind==='moved'){
   const m=group.moved||{},at=v=>Number.isFinite(v)?dayWord(v,z,now,false)+' '+timeOf(v,z):'no due date';
   return {title:'New due date: '+words(item.title,120),message:(m.after==null?'No due date now':'Now '+at(m.after)+', was '+at(m.before))+(course?' · '+course:'')};
  }
  return {title:words(item.title,120),message:dueWords(item.due,{zone:z,now})+(course?' · '+course:'')};
 }
 // Several at once. A moved deadline is always its own kind of notification (its new date said), never counted as work
 // due soon; up to three of a kind are said one by one, four or more of a kind are one notification that names them.
 function bundle(groups,{zone,now=Date.now()}={}){
  const kind=(list,title)=>
   list.length<=3?
    list.map(g=>({...note(g,{zone,now}),group:g})):
    [{title:list.length+title,message:list.slice(0,3).map(g=>words(g.item?.title,40)).join(' · ')+' …',group:null,groups:list}];
  return [...kind(groups.filter(g=>g.kind!=='moved'),' things due soon'),...kind(groups.filter(g=>g.kind==='moved'),' new due dates')];
 }
 function when(at,{zone,now=Date.now()}={}){const z=zoneOf(zone);return cap(dayWord(at,z,now,false))+' '+timeOf(at,z);}
 // the sent log, kept short
 function prune(sent,now=Date.now()){
  const rows=Object.entries(isRecord(sent)?sent:{}).filter(([id,t])=>typeof id==='string'&&id.length<=400&&Number.isFinite(t)&&t>now-KEEP&&t<=now+DAY).sort((a,b)=>
   b[1]-a[1]).slice(
   0,
   KEEP_MAX);
  return Object.fromEntries(rows);
 }
 // what the worker asked Canvas lately (work + due date -> when), so a held wake does not ask again
 function recent(checked,now=Date.now(),span=10*MIN){
  return Object.fromEntries(Object.entries(isRecord(checked)?checked:{}).filter(([k,t])=>typeof k==='string'&&k.length<=400&&Number.isFinite(t)&&t<=now&&now-t<span).slice(-200));
 }
 const api=Object.freeze({
  KEY,
  SENT,
  OPEN,
  ASK,
  LIVE,
  CHECKED,
  KINDS,
  EVENING,
  MORNING,
  BEFORE,
  MERGE,
  defaults,
  clean,
  collect,
  plan,
  note,
  bundle,
  when,
  dueWords,
  prune,
  place,
  quietAt,
  local,
  wall,
  zoneOf,
  relive,
  moved,
  movedId,
  recent
 });
 root.ReserveDeadlineAlerts=api;if(typeof module==='object'&&module.exports)module.exports=api;
})(globalThis);
