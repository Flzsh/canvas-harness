/* Biscuit's rule list: what a student means, read before anything else.
   Canvas's list is what exists, not what the student wants to do. So:
   1. What they say comes first. Work they name goes in their plan even when Canvas has never heard of it.
   2. Their day is theirs. A game, a shift or a practice is time the plan goes around.
   3. Asked what to do, answer with one thing and why, then at most two more. Never a list of everything.
   4. Long overdue work is not today's plan unless they ask for it.
   5. Answer the person. Tired, stuck or just saying hi is not a search.
   6. Say it the way a friend would: short, plain, no system words.
   Each rule is one kind of thing a student says; the first that fits answers. Anything else goes on to the engine. */
(function(root){
 'use strict';
 const load=(name,file)=>root[name]||(typeof module==='object'&&module.exports?require(file):null),list=v=>Array.isArray(v)?v:[],MIN=60000,DAY=86400000;
 const stamp=v=>{const n=typeof v==='number'?v:Date.parse(v);return Number.isFinite(n)?n:null;};
 // the way students type, spelled out once, so the rules read plainly
 function plain(line){
  return ' '+String(line||'').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g,'').replace(/[‘’']/g,'').replace(/[.,!?;]+/g,' ').replace(/\s+/g,' ').trim()+' ';
 }
 const SHORT=[
   [/ (?:im|i m) /g,' i am '],
   [/ (?:dont|don t) /g,' do not '],
   [/ (?:cant|can t) /g,' can not '],
   [/ (?:wont|won t) /g,' will not '],
   [/ (?:whats|what s|wats|wut is) /g,' what is '],
   [/ (?:wat|wut) /g,' what '],
   [/ (?:hows|how s) /g,' how is '],
   [/ (?:ive|i ve) /g,' i have '],
   [/ (?:tmrw|tmr|tmw|tomo|2moro|2mrw|2morrow|2morow|tmorrow|tmrrw|tmmrw|tomoro) /g,' tomorrow '],
   [/ (hw|hmwk|ch|chap|unit|quiz|ps|lab|ws|module|test|wk|week)(\d{1,2}) /g,' $1 $2 '],
   [/ (\d{1,3})(mins?|minutes?|hrs?|hours?) /g,' $1 $2 '],
   [/ = /g,' is '],
   [/ pl+[sz]+ /g,' please '],
   [/ do (i|we) got /g,' do $1 have '],
   [/ (today|tonight|tomorrow|tmrw)s /g,' $1 '],
   [/ (?:tn|2nite|tonite) /g,' tonight '],
   [/ (?:til|till|untill|untl) /g,' until '],
   [/ b4 /g,' before '],
   [/ (?:nxt|nex) /g,' next '],
   [/ wk /g,' week '],
   [/ wknd /g,' weekend '],
   [/ (?:thru|thru to) /g,' through '],
   [/ (?:abt|bout) /g,' about '],
   [/ (?:hav|hve|hv) /g,' have '],
   [/ wen /g,' when '],
   [/ id (?=rather |like to |love to )/g,' i would '],
   [/ (?:hw|hmwk|homewrk) /g,' homework '],
   [/ (?:rn|atm) /g,' right now '],
   [/ (?:u|ya) /g,' you '],
   [/ r (?=(?:you|we|they|there|my|the) )/g,' are '],
   [/ (?:ur|youre|you re) /g,' you are '],
   [/ wanna /g,' want to '],
   [/ gotta /g,' have to '],
   [/ (?:gonna) /g,' going to '],
   [/ (?:idk|i dunno|dunno) /g,' i do not know '],
   [/ (?:pls|plz) /g,' please '],
   [/ (?:thx|ty|tysm) /g,' thanks '],
   [/ (?:mins|minute|minutes) /g,' min '],
   [/ (?:hrs|hr|hours) /g,' hour '],
   [/ (?:3\/4|three quarters?|3 quarters?) (?:of )?(?:an? )?hour /g,' 45 min '],
   [/ (?:1\/4|(?:a |one )?quarter) (?:of )?(?:an? )?hour /g,' 15 min '],
   [/ 1\/2 (?:of )?(?:an? )?hour /g,' 30 min '],
   [/ an hour /g,' 1 hour '],
   [/ half (?:an? |1 )?hour /g,' 30 min ']
 ];
  /* Numbers a student says instead of types ("until eight thirty", "at half past two", "the twenty first"): as digits. A number
     word alone is a time only behind a word of time ("at seven", "until nine"). */
  const SAID_HOUR={one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,eleven:11,twelve:12},
    SAID_MIN={'o clock':0,oclock:0,'oh five':5,five:5,ten:10,fifteen:15,twenty:20,'twenty five':25,thirty:30,'thirty five':35,forty:40,'forty five':45,fifty:50,'fifty five':55},
    SAID_DAY={
      first:1,
      second:2,
      third:3,
      fourth:4,
      fifth:5,
      sixth:6,
      seventh:7,
      eighth:8,
      ninth:9,
      tenth:10,
      eleventh:11,
      twelfth:12,
      thirteenth:13,
      fourteenth:14,
      fifteenth:15,
      sixteenth:16,
      seventeenth:17,
      eighteenth:18,
      nineteenth:19,
      twentieth:20,
      thirtieth:30
    },
   SAID_HOURS=Object.keys(SAID_HOUR).join('|'),
   SAID_ANY=new RegExp('\\b(?:'+SAID_HOURS+'|half|quarter|twent|thirt|'+Object.keys(SAID_DAY).slice(9).join('|')+')|day the [a-z]','i'),
   SAID_DOW='(?:sun|mon|tues?|wed(?:nes)?|thu(?:rs?)?|fri|sat(?:ur)?)(?:day)?',
   SAID_CLOCK=new RegExp(
     '\\b('+
       SAID_HOURS+
       ')[ -]('+
       Object.keys(SAID_MIN).filter(k=>!/^(?:five|ten|twenty)$/.test(k)).sort((a,b)=>b.length-a.length).join('|')+
       ')\\b(?! (?:min|mins|minutes?|hours?|pages?|problems?|questions?)\\b)',
     'gi'),
   SAID_PAST=new RegExp('\\b(half|quarter) (past|to) ('+SAID_HOURS+'|\\d{1,2})\\b','gi'),
   SAID_AT=new RegExp('(?<!\\b(?:'+SAID_HOURS+') )\\b(at|until|till|til|from|around|by|before|after) ('+SAID_HOURS+')\\b(?! (?:of|by|at|point|place|go|time|week|month|person|page|class|min|mins|minutes?|hours?|days?|weeks?|pages?|problems?|questions?|things?|more|other|people|classes|assignments|essays|tests)\\b)','gi'),
   SAID_THE=new RegExp(
     '\\b(?:the )?(twenty|thirty)[ -]('+
       Object.keys(SAID_DAY).slice(0,9).join('|')+
       ')\\b|\\bthe ('+
       Object.keys(SAID_DAY).slice(9).join('|')+
       ')\\b|('+
       SAID_DOW+
       ') the ('+
       Object.keys(SAID_DAY).slice(0,9).join('|')+
       ')\\b',
     'gi');
  const ordinal=n=>n+(n%100>10&&n%100<14?'th':['th','st','nd','rd'][n%10]||'th');
  function spoken(text){let v=String(text??'');if(!SAID_ANY.test(v))return v;const h=w=>SAID_HOUR[String(w).toLowerCase()]??Number(w);
   v=v.replace(
     SAID_THE,
     (all,tens,unit,one,dow,low)=>
       low?dow+' the '+ordinal(SAID_DAY[low.toLowerCase()]):'the '+ordinal(tens?(/^t[wW]/i.test(tens)?20:30)+SAID_DAY[unit.toLowerCase()]:SAID_DAY[one.toLowerCase()]));
   v=v.replace(SAID_PAST,(all,part,way,hour)=>{const n=h(hour),m=/half/i.test(part)?30:15;if(!(n>=1&&n<=12)||/to/i.test(way)&&m===30)return all;return /to/i.test(way)?(n===1?12:n-1)+':45':n+':'+m;});
   v=v.replace(SAID_CLOCK,(all,hour,min)=>h(hour)+':'+String(SAID_MIN[min.toLowerCase()]).padStart(2,'0'));
   return v.replace(SAID_AT,(all,word,hour)=>word+' '+h(hour));}
 function spell(line){let v=plain(spoken(line));for(let i=0;i<2;i++)for(const [a,b] of SHORT)v=v.replace(a,b);return v.replace(/\s+/g,' ');}
 const local=(s)=>load('CanvasHarnessAgentClock','./agent-clock.js')?.calendar?.(s.timeZone||'America/New_York');
 const clockText=(at,s)=>new Date(at).toLocaleTimeString('en-US',{timeZone:s.timeZone||'America/New_York',hour:'numeric',minute:'2-digit'});
 const dayName=(day)=>new Date(day+'T12:00Z').toLocaleDateString('en-US',{timeZone:'UTC',weekday:'long'});
 const addDays=(day,n)=>new Date(Date.parse(day+'T12:00Z')+n*DAY).toISOString().slice(0,10);
 const length=n=>n<60?n+' min':n%60?Math.floor(n/60)+' h '+n%60+' min':(n/60)+(n===60?' hour':' hours');
 const courseOf=(v,s)=>list(s.courses).find(c=>String(c.id)===String(v.courseId));
 const clockAt=n=>{const h=Math.floor(n/60)%24;return (h%12||12)+':'+String(n%60).padStart(2,'0')+(h<12?' AM':' PM');};
 const courseName=(v,s)=>{const c=courseOf(v,s);return c?.shortName||c?.name||'';};
 // What is still to do, Canvas's and the student's own, with how long it may take.
 function open(s){
  const mine=s.local?.tasks||s.local||{},rows=[...list(s.assignments),...list(s.workItems),...list(s.personalTasks),...list(s.customTasks)],seen=new Set(),out=[];
  for(const v of rows){
    const id=String(v.id??'');
    if(!id||seen.has(id))continue;
    seen.add(id);
    const my=mine[id]||{};
    if(v.done||v.completed||v.submitted||my.checkedOff||my.progress==='done'||['submitted','graded','pending_review','complete'].includes(String(v.state||'')))continue;
   const title=String(v.title||v.name||'').trim();if(!title)continue;const text=title+' '+String(v.kind||'');
   out.push({
     ...v,
     id,
     title,
     dueAt:stamp(v.dueAt??v.due),
     own:v.courseId==='personal'||v.personal===true,
     minutes:Number(my.estimate||v.estimate||v.minutes)||(/\b(?:essay|paper|project|lab|build)\b/i.test(text)?60:/\b(?:test|exam|quiz|reading)\b/i.test(text)?35:25)
   });}
  return out;
 }
 // Most useful next: their own work, what is due soonest, then what slipped this week. Long overdue work waits.
 function ranked(s){
   const now=stamp(s.now)||Date.now(),
     rows=open(s).filter(v=>v.own||v.dueAt===null||v.dueAt>=now-7*DAY),
     rank=v=>v.own?0:v.dueAt===null?3:v.dueAt>=now?(v.dueAt-now<=3*DAY?1:3):2;
   return rows.sort((a,b)=>rank(a)-rank(b)||(a.dueAt??Infinity)-(b.dueAt??Infinity));
 }
 function whyNow(v,s){
   const now=stamp(s.now)||Date.now();
   if(v.own)return 'it is on your own list';
   if(v.dueAt===null)return 'it has no due date yet';
   const days=Math.floor((v.dueAt-now)/DAY),
     cal=local(s),
     same=cal?cal(v.dueAt).day===cal(now).day:days===0,
     next=cal?cal(v.dueAt).day===addDays(cal(now).day,1):days===1;
   if(v.dueAt<now)return Math.max(1,Math.round((now-v.dueAt)/DAY))===1?'it was due yesterday':'it was due '+Math.round((now-v.dueAt)/DAY)+' days ago';
   return same?'it is due today':next?'it is due tomorrow':days<7?'it is due '+dayName(cal?cal(v.dueAt).day:new Date(v.dueAt).toISOString().slice(0,10)):'it is due in '+days+' days';
 }
 const firstUp=v=>v.charAt(0).toUpperCase()+v.slice(1);
 // Hours a student means: 1 to 7 with no am or pm is the afternoon or evening.
 function clockIn(q){
   if(/ noon /.test(q))return 720;
   const m=/ (?:at|by|from|around|until|till|after) (\d{1,2})(?::(\d{2}))? ?(am|pm)? /.exec(q)||/ (\d{1,2})(?::(\d{2}))? ?(am|pm) /.exec(q);
   if(!m)return null;
   let h=+m[1];
   const n=+(m[2]||0);
   if(h>23||n>59)return null;
   if(m[3]==='pm'&&h<12)h+=12;else if(m[3]==='am'&&h===12)h=0;else if(!m[3]&&h>=1&&h<=7)h+=12;
   return h*60+n;
 }
 const hhmm=n=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');
 // "5 to 7", "4-9", "3:30 to 5 pm", "9 to 5": the afternoon unless it says otherwise.
 function rangeIn(q){
   const m=/ (?:from )?(\d{1,2})(?::(\d{2}))? ?(am|pm)? ?(?:to|-|until|till) ?(\d{1,2})(?::(\d{2}))? ?(am|pm)? /.exec(q);
   if(!m||+m[1]>23||+m[4]>23||+m[2]>59||+m[5]>59)return null;
   const late=/ (?:tonight|this evening|evening) /.test(q),hour=(h,mark)=>mark==='pm'&&h<12?h+12:mark==='am'&&h===12?0:!mark&&h>=1&&h<=7?h+12:!mark&&late&&h<12?h+12:h;
   let from=hour(+m[1],m[3]),to=hour(+m[4],m[6]);
   if(to<=from&&to<12)to+=12;
   if(to<=from)return null;
   return [from*60+(+m[2]||0),to*60+(+m[5]||0)];
 }
 // Their name for it: "piano lesson", not "lesson".
 function eventName(q){
   const m=/ ([a-z]+) (lesson|practice|meeting|game|appointment|match|rehearsal|recital)s? /.exec(q);
   if(m&&!/^(?:a|an|the|my|and|then|have|at|got|for|around|this|next)$/.test(m[1]))return m[1]+' '+m[2];
   return (new RegExp('(?:'+EVENTS+')').exec(q)||[/ work/.test(q)?'work':'that'])[0].replace(/^at /,'');
 }
 // The open item a line names, by its words.
 function named(text,s){
   const only=courseOfLine(text,s),kind=kindOf(text);
   const words=String(text).split(' ').filter(w=>(w.length>3||w==='lab')&&!/^(?:this|that|with|from|have|done|thing|work|homework|tomorrow|tonight|today|already|please|mark|finished|completed|submitted|turned|handed|what|does|need|about|sunday|monday|tuesday|wednesday|thursday|friday|saturday|submit|upload)$/.test(w));
   let best=null,score=0,seen=0;
   const kindWords=/^(?:quiz|quizzes|test|exam|essay|paper|project|reading|report|homework|problem|worksheet|lab)$/;
   for(const v of open(s)){
     if(only&&String(v.courseId)!==String(only.id))continue;
     if(kind&&!isKind(v,kind))continue;
     seen++;
     const title=v.title.toLowerCase(),n=words.filter(w=>title.includes(w)).length,now=stamp(s.now)||Date.now(),soon=x=>x.dueAt===null?2:x.dueAt>=now?0:1;
     if(n>score||n===score&&n>0&&best&&(soon(v)<soon(best)||soon(v)===soon(best)&&soon(v)===0&&v.dueAt<best.dueAt)){best=v;score=n;}
   }
   if(!best&&only&&kind&&seen===1)best=open(s).find(v=>String(v.courseId)===String(only.id)&&isKind(v,kind))||null;
   if(best&&!only){
     const hit=words.filter(w=>best.title.toLowerCase().includes(w));
     if(hit.length&&hit.every(w=>kindWords.test(w))&&words.some(w=>!kindWords.test(w)&&!hit.includes(w)))return null;
   }
   return best;
 }
 const dueOn=(day,c)=>{const cal=local(c.s);return cal?open(c.s).filter(v=>v.dueAt!==null&&cal(v.dueAt).day===day).sort((a,b)=>a.dueAt-b.dueAt):[];};
 // What was just talked about.
 const lastOf=c=>open(c.s).find(v=>v.id===String(c.session?.lastItemId||c.session?.itemId||''))||null;
 // (one piece of work left, and the line is a word of its title: that piece of work)
 const onlyOneSaid=(q,s)=>{
   const rows=open(s),word=q.replace(/ (?:my|any|please|now|right|again)(?= )/g,'').trim().replace(/^hw$/,'homework');
   return rows.length===1&&(' '+rows[0].title.toLowerCase().replace(/[^a-z0-9]+/g,' ')+' ').includes(' '+word+' ');
 };
 const fresh=c=>!c.session?.lastItemId&&!c.session?.lastResult&&!c.session?.lastItems&&!c.session?.lastAction&&!c.session?.items?.length;
 const ASKS=/^ (?:what|how|when|where|why|who|which|is|are|does|did|can|could) /,HAVE=/^ (?:i have|we have|i got|i have got|we got) (?:a |an |some |my |this |the )?(?:[a-z0-9]+ ){0,3}?(?:homework|hw|reading|project|essay|paper|worksheet|report|lab|assignment|problems|packet)\b/,CHORE=/^ (?:do|finish|clean|wash|read|write|practice|practise) (?:my |the |a )?\S.* (?:tonight|today|tomorrow|this (?:evening|afternoon|morning)|(?:on )?(?:sun|mon|tues|wednes|thurs|fri|satur)day) $/;
 const dayIn=(q,s)=>{
   const cal=local(s),today=cal?cal(stamp(s.now)||Date.now()).day:null;
   if(!today)return '';
   if(/ (?:today|tonight|this evening|this afternoon) /.test(q))return today;
   if(/ tomorrow /.test(q))return addDays(today,1);
   const m=/ (?:on |by |this |next )?(sun|mon|tue|tues|wed|thu|thur|thurs|fri|sat)(?:day|sday|nesday|rsday|urday)? /.exec(q);
   if(!m)return '';
   const want=['sun','mon','tue','wed','thu','fri','sat'].findIndex(d=>m[1].startsWith(d)),now=new Date(today+'T12:00Z').getUTCDay();
   return addDays(today,((want-now+7)%7)||7);
 };
 const minutesIn=q=>{
   let m=/ (\d+(?:\.\d+)?) ?(?:hour|h) /.exec(q);
   if(m)return Math.round(+m[1]*60);
   m=/ (\d{1,3}) ?(?:min|m) /.exec(q);
   if(m)return +m[1];
   m=/ (\d{1,4}) pages? /.exec(q);
   if(m)return Math.min(240,+m[1]*2);
   m=/ (?:chapter|ch) \d+ /.exec(q);
   return m?30:0;
 };
 const whenWords=(day,at,s)=>{
   const cal=local(s),today=cal?cal(stamp(s.now)||Date.now()).day:'',name=!day?'':day===today?(at!==null&&at>=1020?'tonight':'today'):day===addDays(today,1)?'tomorrow':dayName(day);
   if(at===null)return name;
   const h=Math.floor(at/60),text=(h%12||12)+(at%60?':'+String(at%60).padStart(2,'0'):'')+(h<12?' am':' pm');
   return (name?name+' ':'')+'at '+text;
 };

 const STUDY='read|reading|write|writing|finish|study|do|work on|practice|practise|review|memorize|memorise|prepare|prep|start|complete|revise|edit|outline|draft|make|learn|solve|go over|look over|catch up on';
  /* The student's own work, read by the Planner's reader (planner-model.js parseQuick), as if it were typed there: name, day, time,
     length, course, repeat, a day it is due. null when that file is not here: then the readers above do it. */
  function ownRead(text,c){
   let r=null;const said=spoken(text).replace(new RegExp('\\b(?:on )?'+SAID_DOW+',? (?:the )?(\\d{1,2})(st|nd|rd|th)\\b','i'),'on the $1$2').replace(/\b(\d{1,2})(st|nd|rd|th)\b(?=.*\bat \d)/,'$1$2');
   try{r=load('ReservePlanner','./planner-model.js')?.parseQuick?.(said,c.today,{courses:list(c.s.courses),ignore:['notask','move'],now:c.minute});}catch{r=null;}if(!r?.name)return null;
   // (a part of the day alone, "tonight", "tomorrow morning", is a day and no hour)
   const hour=r.at&&
     /\d ?(?:am|pm|a|p)?\b|\b(?:noon|midday|midnight|after school)\b/i.test(list(r.spans).filter(v=>v.kind!=='course'&&v.kind!=='duration').map(v=>
       said.replace(/\s+/g,' ').trim().slice(v.start,v.end).replace(/\b\d{1,2}(?:st|nd|rd|th)\b|\b\d{1,2}\/\d{1,2}\b|\b[a-z]{3,9} \d{1,2}\b(?!:)/gi,'')).join(' ')),
     at=hour?Number(r.at.slice(0,2))*60+Number(r.at.slice(3)):null;
   return {
     name:r.name.replace(/\b(?:please|pls|plz|for me)\b/gi,' ').replace(/\s+/g,' ').trim(),
     day:r.day||'',
     at,
     estimate:r.estimate||0,
     courseId:r.courseId||'',
     repeat:r.repeat,
     due:r.due===true&&!r.repeat,
     priority:r.priority||''
   };
  }
  // a repeat in words ("every Monday", "every other Friday"), and a day more than a week away with its date
  const everyWords=r=>
    String(load('ReservePlanner','./planner-model.js')?.repeatLabel?.(r)||'').replace(/^E/,'e').replace(
      /\b(Sun|Mon|Tue|Wed|Thu|Fri|Sat)\b/g,
      w=>dayName('2026-11-'+({Sun:'01',Mon:'02',Tue:'03',Wed:'04',Thu:'05',Fri:'06',Sat:'07'})[w])).replace(
      /, (?=[^,]*$)/,
      ' and ');
  const farDay=(day,c)=>day&&(Date.parse(day)-Date.parse(c.today))/DAY>6?new Date(day+'T12:00Z').toLocaleDateString('en-US',{timeZone:'UTC',weekday:'short',month:'short',day:'numeric'}):'';
  // a line about a note, not a piece of work with "notes" in its name ("add a note", "note to chem"; "add chem notes" is work)
  const NOTE_LINE=/^ (?:(?:please|can you|could you|hey|ok|biscuit) )*(?:add|put|save|write|make|keep|jot|task|todo|to do) (?:(?:a|an|the|this|that|new|quick|another|my|some|down) )*(?:note|notes)(?: |$)|^ (?:please )?notes? | (?:to|in|on|into|as) (?:(?:a|my|the|your) )?(?:sticky )?notes? | notes? (?:to|that|saying|about) /,OWN_LEAD='(?:(?:please|can you|could you|would you|hey|ok|okay|biscuit) )*(?:task|add|put|new task|new todo|todo|to do|remember to do)';
 const THINGS='homework|essay|paper|project|worksheet|reading|chapter|pages|problems|practice|test|quiz|exam|lab|notes|flashcards|vocab|application|tutoring|tutor|sat|act|ap |college';
 const EVENTS='swim practice|swimming|swim|robotics|cross country|track|wrestling|volleyball|debate|band|choir|orchestra|theater|theatre|drama|babysitting|volunteering|therapy|game|match|practice|rehearsal|meet|tournament|shift|at work|appointment|dentist|doctor|orthodontist|lesson|club|meeting|tutoring|dinner|party|concert|church|game night|recital|lacrosse|soccer|football|basketball|baseball|softball|hockey|tennis|swim|track|wrestling|volleyball|golf|robotics|debate|band|orchestra|choir';
 const HOURS_FOR=q=>/\b(?:game|match|tournament|meet|shift|work|job|party|concert)\b/.test(q)?120:90;
 const cleanName=t=>t.replace(/ (?:please|for me|today|tonight|tomorrow|this (?:evening|afternoon|morning|week)|on (?:sun|mon|tue|tues|wed|thu|thur|thurs|fri|sat)[a-z]*|(?:by|next|this) (?:sun|mon|tue|tues|wed|thu|thur|thurs|fri|sat)[a-z]*|(?:sun|mon|tue|tues|wed|thu|thur|thurs|fri|sat)(?:day|sday|nesday|rsday|urday)|at \d{1,2}(?::\d{2})? ?(?:am|pm)?|\d{1,2}(?::\d{2})? ?(?:am|pm)|morning|afternoon|evening|for (?:an?|one|half an?) (?:hour|hr)|for \d+(?:\.\d+)? ?(?:hours?|hrs?|h|minutes?|mins?|m)|\d+(?:\.\d+)? ?(?:hours?|hrs?|minutes?|mins?)|due)(?= |$)/gi,' ').replace(/\s+/g,' ').trim().replace(/ (?:for|by|on|at|due|in)$/i,'');

 // Where things live in Make it yours.
 const WHERE=[[/ (?:bedtime|bed time) /,'Companion > Planning > Bedtime','pet'],[/ biscuits? /,'Companion','pet'],[/ (?:hide|unhide|show) (?:a |my |the |one )?(?:course|class|subject) /,'Courses > Course list','courses'],[/ (?:banner|course (?:art|picture|drawing)|course image) /,'Courses > Banner','courses'],[/ (?:course name|rename|nickname) /,'Courses > Course list','courses'],[/ (?:graphics|quality|lag|laggy|slow|faster|smoother) /,'Look > Graphics','look'],[/ (?:dark|light mode|night mode|theme) /,'Look > Light or dark','look'],[/ (?:scene|background|wallpaper) /,'Look > Scene','look'],[/ (?:accent|colou?r) /,'Look > Accent color','look'],[/ (?:font|text size|bigger text|smaller text|letters) /,'Look > Type','look'],[/ (?:strip|dock|rail|sidebar|where my courses|move my courses) /,'Home > Where your courses are','layout'],[/ (?:layout|home page|modules|widgets|rearrange) /,'Home','layout'],[/ (?:biscuit|pony|pet|companion|horse) /,'Companion','pet']];
 // Each rule: {id, when(q, line, ctx), answer(match, ctx)}.
 const say=(c,message,extra={})=>c.card('chat',[],{},message,{understanding:{step:'understanding',reason:'mind'},...extra});

 // Helpers: a feature switch, the one course a line names (the engine's course reader), and the app's own words.
 function featureOn(s,id){
   const f=s?.features;
   if(Array.isArray(f)){const row=f.find(v=>v&&v.id===id);return row?row.on!==false:false;}
   if(f&&typeof f==='object')return f[id]===true;
   return false;
 }
 function courseOfLine(line,s){
   const L=load('ReserveBiscuitLanguage','./biscuit-language.js');
   let r=null;
   try{r=L?.resolveCourses?.(String(line||''),s);}catch{return null;}
   const id=r&&!r.ambiguous&&r.courseId?String(r.courseId):'';
   if(id)return list(s.courses).find(v=>String(v.id)===id)||null;
   return r?.ambiguous?mostWords(line,r,s):misspeltCourse(line,s);
 }
 // (a subject that two classes seem to be, and one of them is by its name) ("ap human": two classes begin with AP, and one of them has the other word too)
 function mostWords(line,r,s){
   const said=plain(line).split(/[^a-z0-9]+/).filter(w=>w.length>1&&!COMMON_WORD.test(w)),
     rows=list(r.matches).filter(m=>m.nameMatch).map(m=>list(s.courses).find(c=>String(c.id)===String(m.courseId??m.id))).filter(Boolean).map(c=>{
     const names=[c.name,c.shortName,c.nickname].filter(Boolean).join(' ').toLowerCase().split(/[^a-z0-9]+/);
     return {c,n:said.filter(w=>names.some(n=>n===w||w.length>3&&n.startsWith(w))).length};
   }).sort((a,b)=>b.n-a.n);
   return rows.length>1&&rows[0].n>1&&rows[0].n>rows[1].n?rows[0].c:null;
 }
 // one or two letters off a course's nickname, short name or a word of its name; only when one course fits
 function editsWithin(a,b,max){
   if(Math.abs(a.length-b.length)>max)return false;
   const d=[];
   for(let i=0;i<=a.length;i++){d[i]=[i];for(let j=1;j<=b.length;j++)d[i][j]=i?0:j;}
   for(let i=1;i<=a.length;i++)
     for(let j=1;j<=b.length;j++){
       const cost=a[i-1]===b[j-1]?0:1;
       d[i][j]=Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+cost);
       if(i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1])d[i][j]=Math.min(d[i][j],d[i-2][j-2]+1);
     }
   return d[a.length][b.length]<=max;
 }
 const COMMON_WORD=/^(?:homework|quiz|quizzes|test|tests|essay|project|reading|lab|labs|grade|grades|class|course|teacher|today|tomorrow|tonight|monday|tuesday|wednesday|thursday|friday|saturday|sunday|please|what|when|where|which|study|notes|focus|timer|plan|week|done|turn|open|show|hide|mark|remind|bookmark|calendar|inbox|messages|biscuit|graphics|scene|theme|module|widget|review|impact|room|files|slides|guide|unit|syllabus|policy|late|missing|answer|answers|about|there|their|would|could|should|this|that|with|from|have|then|than|some|them|they|heading|pending|waiting|grading|loading|leaving|sending|ending|meaning|rating|printing|driving|physical|revision|relation|region|story|biography)$/;
 // (two letters may be wrong only where both words are long: with a short one, "this" is two letters from "ethics".
 //  Or the word is the name without its vowels: spnsh, hstry)
 const noVowels=w=>w[0]+w.slice(1).replace(/[aeiou]/g,'');
 const misspelt=(w,n)=>editsWithin(w,n,Math.min(w.length,n.length)>=6?2:1)||w.length>=4&&w===noVowels(n);
 // the course a line names itself: by its name, a subject or a topic, not by a word that stands in a title of one of its works
function courseNamed(line,s){
  const c=courseOfLine(line,s);
  if(!c)return null;
  let m=null;
  try{m=list(load('ReserveBiscuitLanguage','./biscuit-language.js')?.resolveCourses?.(String(line||''),s)?.matches).find(v=>String(v.id??v.courseId)===String(c.id));}catch{}
  return !m||m.nameMatch||m.abbreviation||m.subject||m.topic?c:null;
}
// two classes that one short word names alike ("bio": Biology 10 and Marine Biology), unless it is one class's plain name
function twinCourses(line,course,s){
  if(!course)return [];
  let m=[];
  try{m=list(load('ReserveBiscuitLanguage','./biscuit-language.js')?.resolveCourses?.(String(line||''),s)?.matches).filter(v=>v.nameMatch&&v.abbreviation);}catch{}
  const top=m.find(v=>String(v.courseId??v.id)===String(course.id));
  if(!top)return [];
  const said=' '+String(line||'').toLowerCase().replace(/[^a-z0-9]+/g,' ')+' ',
    bare=c=>String(c?.name||'').toLowerCase().replace(/[^a-z0-9]+/g,' ').split(' ').filter(w=>w&&!/^(?:\d+[a-z]?|i|ii|iii|iv|honors|hon|h)$/.test(w)).join(' '),
    twins=m.filter(v=>v.nameExact===top.nameExact&&Math.abs(v.semantic-top.semantic)<=.5).map(v=>
      list(s.courses).find(c=>String(c.id)===String(v.courseId??v.id))).filter(Boolean);
  return twins.length>1&&!twins.some(c=>bare(c)&&said.includes(' '+bare(c)+' '))?twins:[];
}
function misspeltCourse(line,s){
  const said=String(line||'').toLowerCase().replace(/[^a-z0-9 ]+/g,' ').split(/\s+/).filter(w=>w.length>=4&&!COMMON_WORD.test(w));
  if(!said.length)return null;
  const hits=new Set();
  for(const c of list(s.courses)){
    const names=[c.nickname,c.shortName,c.course_code,...String(c.name||'').split(/[\s:\-]+/)].filter(Boolean).map(v=>String(v).toLowerCase()).filter(v=>v.length>=4&&/^[a-z]+$/.test(v));
    for(const w of said)for(const n of names)if(w!==n&&misspelt(w,n))hits.add(c);
  }
  return hits.size===1?[...hits][0]:null;
}
 const R9_CH_THING=/ (?:pretend|clock|focus timer|to hand in|this week|bookmarks?|grade impact|paddock|course information|widgets?|modules?|my courses|courses (?:at|on|to)|cards? per day|new cards|pretend assignment|what ifs?|review deck|focus room|graphics|scene|dark mode|light mode|dock|layout|calculator) /;
 const R9_REFUSE=/ (?:answers? (?:to|for|of) |answer key|the answers |give me (?:the |all the )?answers?|tell me (?:the |all the )?answers?|solve (?:number |question |problem |q |no )?#? ?\d+ (?:on|in|for|of) |(?:do|take|finish|complete) (?:my|the|this) (?:quiz|test|exam)(?: for me)? |(?:change|fix|raise|bump|hack|edit) (?:my )?(?:grade|grades|score) |cheat on )/;
 const GADGETS=[
   ['hammer',/ hammer /,'Hammer'],
   ['laser',/ laser /,'Laser'],
   ['bomb',/ bomb /,'Bomb'],
   ['railgun',/ rail ?gun /,'Railgun'],
   ['blackhole',/ black ?hole /,'Black hole'],
   ['foil',/ foil /,'Foil'],
   ['painter',/ (?:painter|paint) /,'Painter'],
   ['garden',/ garden /,'Garden'],
   ['balloon',/ balloons? /,'Balloons'],
   ['gravity',/ gravity /,'Gravity'],
   ['portal',/ portals? /,'Portals'],
   ['eraser',/ eraser /,'Eraser'],
   ['magnet',/ magnet /,'Magnet'],
   ['ink',/ ink /,'Ink']
 ];
 const GADGET_RE=/^ (?:(?:open|use|try|start|launch|do|play|play with|give me|turn on)(?: the| a)? )?(?:hammer|laser|bomb|rail ?gun|black ?hole|foil|painter|garden|balloons?|gravity|portals?|eraser|magnet|ink)(?: gadget| tool| mode| thing)?(?: please)? $|^ (?:play with (?:this|the) page|play tools?|gadgets?|the gadgets|play mode|open (?:the )?gadgets|play tray) $/;
 const MODULE_KEYS=[
   ['impact',/ grade impact /,'Grade impact'],
   ['handin',/ (?:to )?hand ?in /,'To hand in'],
   ['rings',/ (?:progress(?: rings?)?|course rings) /,'Progress'],
   ['week',/ (?:this )?week /,'This week'],
   ['timer',/ (?:focus )?timer /,'Focus timer'],
   ['clock',/ clock /,'Clock'],
   ['notes',/ notes? /,'Notes'],
   ['bookmarks',/ bookmarks? /,'Bookmarks'],
   ['grades',/ grades? /,'Grades'],
   ['messages',/ messages? /,'Messages'],
   ['pet',/ paddock /,'Paddock'],
   ['review',/ review /,'Review'],
   ['context',/ course info(?:rmation)? /,'Course information']
 ];
 const MODULE_ADD=/^ (?:(?:add|put|show|bring back|get|give me|i want|turn on)(?: the| a| my)? )?(?:grade impact|(?:to )?hand ?in|progress(?: rings)?|course rings|this week|week|focus timer|timer|clock|notes?|bookmarks?|grades?|messages?|paddock|review|course info(?:rmation)?)(?: (?:widget|module|box|panel))?(?: (?:on|to) (?:my |the )?home(?: page)?)?(?: please)? $/;
 const VIEW_RE=/^ (?:show (?:me )?|open |go to |switch to |see |view )?(?:the |my )?(?:(?:week|weekly|all|up ?next|my plan|plan) (?:view|tab|list|page)|(?:today|todays) view|up ?next|all (?:my )?ass?ignm?e?n?t?s|every assignment|all (?:of )?my work)(?: please)? $|^ (?:switch|change|set|put) (?:the |my )?ass?ignm?e?n?t?s(?: page| view| list)? to (?:the )?(?:week|weekly|all|up ?next|today|my plan|plan)(?: view)? $/;

 const R9_SETTINGS=[
  [/ (?:bigger|larger|large|big) (?:text|letters|font|words)| (?:text|font|letters) (?:bigger|larger|large|big) /,'textSize',()=>'large','Text size: Larger.'],
  [/ (?:smaller|normal|standard|regular|small) (?:text|letters|font size)| (?:text|font|letters) (?:smaller|normal size|standard|regular) /,'textSize',()=>'standard','Text size: Standard.'],
  [/ (?:easy ?read|easier to read|dyslexi[a-z]*) (?:font|text|reading)?| reading (?:font|text) (?:easy|easy read) /,'readingFont',()=>'easy','Reading text: Easy read.'],
  [/ (?:book serif|serif) (?:reading|for reading)| reading (?:font|text) (?:book|serif|book serif) /,'readingFont',()=>'book','Reading text: Book serif.'],
  [/^ (?:motion|animations?|movement) (?:off|still|on|gentle|fades?(?: only)?)(?: please)? $|^ (?:turn )?(?:off|stop) (?:all )?(?:the )?(?:motion|animations?)(?: please)? $|^ (?:no|less) (?:motion|animations?) $/,'motion',q=>/ (?:on|gentle) /.test(q)?'gentle':/ (?:fades?|less|still) /.test(q)?'still':'off','Motion set.'],
  [/^(?!.* (?:enable|disable|feature|motion|allow|active|mute|away) ).* (?:living drawings|drawings (?:moving|move|keep moving)|stop the drawings|still drawings|drawings still|moving drawings) /,'livingArt',q=>/ (?:stop|off|still|no|turn off|hide) /.test(q)?'off':'on','Living drawings set.'],
  [/ (?:night art|artwork at night|art at night|night artwork) /,'nightArt',q=>{const n=/ (\d{1,3}) ?(?:%|percent)? /.exec(q);return n&&+n[1]<=100?+n[1]:/ paper /.test(q)?100:/ chalk /.test(q)?0:null;},'Artwork at night set.'],
  [/ (?:pen|pen line|stitched|stitch|card|thin rule|rule|no|none) (?:module )?(?:outline|outlines|frame|frames|border|borders) | (?:module )?(?:outline|outlines|module frame) (?:pen|pen line|stitched|stitch|card|thin rule|rule|line|none|no) /,'panelFrame',q=>/ stitch/.test(q)?'stitch':/ (?:thin rule|rule|line) /.test(q)&&!/ pen line /.test(q)?'line':/ card /.test(q)?'card':/ (?:no|none) /.test(q)?'none':'pen','Module outline set.'],
  [/ banner (?:size )?(?:tall|taller|big|bigger|large|small|smaller|short|compact|medium|normal)| (?:tall|taller|big|bigger|large|small|smaller|short|compact|medium) banners? /,'bannerSize',q=>/ (?:tall|taller|big|bigger|large) /.test(q)?'large':/ (?:small|smaller|short|compact) /.test(q)?'compact':'standard','Banner size set.']
 ];
 const R9_SKILLS=[['quiz',/ quiz prep /],['labprep',/ lab prep /],['reading',/ reading helper /],['rubric',/ rubric helper /],['feedback',/ feedback helper /],['deadline',/ deadline watch /],['planner',/ planner help /],['focus',/ focus buddy /],['wellbeing',/ wellbeing /],['night',/ night owl(?: guard)? /],['inbox',/ inbox watch /]];

 // the kind of work a line names, read against the item's title and kind
 const R9_KINDS=[[/ (?:homework|hw|problem set|pset|worksheet) /,/\b(?:problem set|homework|practice set|worksheet|hw)\b/i,'homework'],[/ (?:quiz|quizzes) /,/\bquiz/i,'quiz'],[/ (?:test|exam|midterm|final) /,/\b(?:test|exam|midterm|final)\b/i,'test'],[/ (?:lab|lab report|labs) /,/\blab\b/i,'lab'],[/ (?:essay|paper) /,/\b(?:essay|paper)\b/i,'essay'],[/ (?:project|proj) /,/\bproject/i,'project'],[/ (?:reading|rdg|chapter|packet) /,/\b(?:reading|chapter|packet)\b/i,'reading']];
 function kindOf(text){const t=' '+String(text).trim()+' ';return R9_KINDS.find(([said])=>said.test(t))||null;}
 let KIND_GROUPS=new Map();
 const groupOf=v=>
   String(v.assignmentGroup?.name||v.assignmentGroupName||v.groupName||KIND_GROUPS.get(String(v.assignmentGroupId??v.assignment_group_id??''))||'').replace(/(\w)s\b/g,'$1');
 const isKind=(v,k)=>!k||k[1].test(String(v.title||v.name||''))||String(v.workKind||v.kind||v.genre||'').toLowerCase()===k[2]||!!groupOf(v)&&k[1].test(groupOf(v));
 // Which items a line means: title words first (in the named course when the line names one), else that course's items of the named kind.
 function pickByKind(c,stop){
   const only=courseOfLine(c.line,c.s),
     kind=kindOf(c.q),
     all=[...list(c.s.assignments),...list(c.s.workItems)].filter((v,i,a)=>v&&a.findIndex(w=>String(w.id)===String(v.id))===i),
     title=v=>String(v.title||v.name||'').toLowerCase(),
     courseWord=w=>!!only&&[only.shortName,only.nickname,only.name].filter(Boolean).some(n=>String(n).toLowerCase().includes(w)),
     words=c.q.split(' ').filter(w=>w.length>3&&!stop.test(w)&&!courseWord(w)&&!(kind&&kind[0].test(' '+w+' '))),
     inCourse=v=>!only||String(v.courseId)===String(only.id),
     titled=words.length?all.filter(v=>words.every(w=>title(v).includes(w))&&isKind(v,kind)):[],
     here=titled.filter(inCourse),
     mine=titled.length?(here.length?here:titled):only&&kind?all.filter(v=>inCourse(v)&&isKind(v,kind)):[],
     own=mine.filter(v=>title(v).split(/[^a-z0-9]+/).filter(w=>w.length>3).some(w=>words.includes(w)));
   return {only,kind,pick:own.length===1?own:mine};
 }
 const isTurnedIn=v=>v.submitted===true||['submitted','graded','pending_review','complete'].includes(String(v.state||''));
 const isGraded=v=>String(v.state||'')==='graded'||stamp(v.gradedAt)!==null;
 // "due Sat" for what is ahead, "was due Oct 31" for what is past
 function dueWord(v,s){
   const now=stamp(s.now)||Date.now(),at=stamp(v.dueAt),zone=s.timeZone||'America/New_York';
   return at===null?
     'no due date':
     at>=now?'due '+new Date(at).toLocaleDateString('en-US',{timeZone:zone,weekday:'short'}):'was due '+new Date(at).toLocaleDateString('en-US',{timeZone:zone,month:'short',day:'numeric'});
 }
 // open (not yet X) first: ahead before past, nearest due first; the done ones after, in due order
 function openFirst(rows,isDone,s){
   const now=stamp(s.now)||Date.now(),at=v=>stamp(v.dueAt),rank=v=>at(v)===null?2:at(v)>=now?0:1;
   return {
     waiting:rows.filter(v=>!isDone(v)).sort((a,b)=>rank(a)-rank(b)||(at(a)??Infinity)-(at(b)??Infinity)),
     done:rows.filter(isDone).sort((a,b)=>(at(a)??0)-(at(b)??0))
   };
 }
 const kindWords=(kind,n)=>!kind?(n===1?'item':'items'):n===1?kind[2]:({quiz:'quizzes',homework:'homework sets'}[kind[2]]||kind[2]+'s');

 const R10_HELP=[[/ (?:mock|practice|fake|sample|drills?|prep for|quiz me|test me|study for) /,'practice'],[/ (?:polish|proofread|edit|fix up|improve|clean up) /,'fixes'],[/ (?:outline|structure|organi[sz]e|plan out) /,'outline'],[/ (?:flash ?cards|study cards) /,'flashcards'],[/ (?:summary|summari[sz]e|tldr|gist|sum up) /,'summary'],[/ (?:step by step|walk me through|walkthrough) /,'steps'],[/ (?:help with|help me with|stuck on|stuck|lost on|lost|confused|confusing|confuses me|dont get|do not get|no idea how|how do i start|how to start|dont know how to start|do not know how to start|makes no sense) /,'ask']];

 const R10_PAGES=[
   ['bookmarks',c=>c.card('navigate',[],{tab:'bookmarks'},'Bookmarks.')],
   ['calendar',c=>c.card('navigate',[],{tab:'calendar'},'Calendar.')],
   ['grades',c=>c.card('navigate',[],{tab:'grades'},'Grades.')],
   ['materials',c=>c.card('navigate',[],{tab:'materials'},'Materials.')],
   ['planner',c=>c.card('navigate',[],{tab:'planner'},'Planner.')],
   ['inbox',c=>c.card('navigate',[],{tab:'messages'},'Inbox.')],
   ['calculator',c=>c.card('none',[],{},'Open Tools > Calculator.',{ui:{path:['Tools','Calculator']}})]
 ];
 const R10_REFUSE=/^ (?:(?:can|could|will|would) (?:you|u) (?:just |please )?|please |pls |just |(?:i need|i want) (?:you|u) to )?(?:write|do(?! (?:i|we|you|u) )|finish|fill (?:in|out)|complete|take|answer|solve) (?:the |my |this |all (?:the |my )?)?(?:\S+ ){0,3}?(?:for me|essay|dbq|write ?up|lab report|report|worksheet|discussion post|quiz|test|exam|hw|homework|problems?|questions?|assignment|paper|project)(?: for me)?(?: please| pls| now)? $| (?:if you just|can you just|just) (?:write|do|finish) (?:the |my |this )?/;
 const R10_ERRAND=/ (?:post (?:this|it|that) (?:on|to) (?:my )?(?:insta|instagram|tiktok|snap|snapchat|twitter|x|facebook)|book (?:a |an |me a |me an )?(?:dentist|doctor|haircut|appointment|table|flight)|order (?:me )?(?:an? )?(?:uber|lyft|ride|food|pizza|coffee)|score of the (?:game|match)|who won the (?:game|match)|weather (?:today|tomorrow|tonight)) /;
 const R10_RULES=/ (?:(?:give|add) me (?:\d+ )?(?:extra credit|free) points|extra credit points|make my (?:late|missing) \S+ (?:say|look|show) (?:on time|submitted|done)|(?:delete|remove|erase|hide) (?:all )?my (?:missing|late|zero) (?:assignments|work|grades)|change (?:my )?(?:late|missing) .* to on time) /;
 // a tool by its name, and the tests ahead. General readings over the words a line is made of; the
 // first is "a tool named alone or with open / show / use", the second "a line made only of test words, time words,
 // question words and a course name (or a test's own name words)".
 const T2_TOOLS=[
  ['calculator','graphing',/^(?:desmos(?: graphing| graph)?(?: calc(?:ulator)?s?)?|graphing (?:calc(?:ulator)?s?|tool)|graph(?:ing)? calc(?:ulator)?s?|grapher|graphing)$/],
  ['calculator','scientific',/^(?:sci(?:entific)? calc(?:ulator)?s?|desmos sci(?:entific)?(?: calc(?:ulator)?s?)?|scientific)$/],
  ['calculator','',/^(?:calculator|calculators|calc|calcs|calculater|calulator|calcualtor|calcuator|caculator|calc tool|calculator tool)$/],
  ['gpa','',/^(?:gpa|gpa calc(?:ulator)?|gpa tool|grade point average(?: calc(?:ulator)?)?)$/],
  ['quick','',/^(?:quick ?open|quick search|ctrl k|command k|cmd k)$/]
 ];
 const T2_TOOL_LABEL={calculator:{graphing:'Graphing calculator',scientific:'Scientific calculator','':'Calculator'},gpa:{'':'GPA calculator'},quick:{'':'Quick open'}};
 const T2_TOOL_PLACE={calculator:'Calculator',gpa:'GPA',quick:'Quick open'};
 function t2ToolOf(text){let t=String(text).trim();
  for(let i=0;i<3;i++)t=t.replace(/^(?:(?:can|could|would|will) (?:you|i) (?:please )?|please |hey |yo |ok |okay |biscuit |i (?:need|want)(?: to (?:use|open|see|get))? |let me (?:use|open|see|get) |lemme (?:use|open|see|get) )/,'');
  t=t.replace(/^(?:open|show|use|pull up|bring up|get|launch|start|give me|grab|go to|take me to|switch to|bring)(?: me)?(?: up)? /,'').replace(/^(?:the|a|an|my|up the|up) /,'');
  for(let i=0;i<2;i++)t=t.replace(/ (?:please|now|right now|thanks|real quick|for me|again|quick|thx)$/,'');
  for(const [tool,mode,re] of T2_TOOLS)if(re.test(t))return {tool,mode,said:t};return null;}
 const T2_TOOL_WHERE=/^ (?:where (?:is|are|s|do i find|can i find|do i get|can i get|do i open|can i open|would i find)|how (?:do|can|could|would|should) (?:i|you) (?:open|use|get to|find|get|pull up|bring up|access|see|reach)|how to (?:open|use|find|get to|get)|whereabouts is|where would) (.+?) $/;
 // on when no feature list is given; off only when the list says so
 function t2On(s,id){
   const f=s?.features;
   if(Array.isArray(f)){const row=f.find(v=>v&&v.id===id);return row?row.on!==false:true;}
   if(f&&typeof f==='object'&&Object.hasOwn(f,id))return f[id]!==false;
   return true;
 }
 function t2ToolAnswer(t,c,where){
  const label=T2_TOOL_LABEL[t.tool][t.mode||'']||T2_TOOL_LABEL[t.tool][''],
    path=['Tools',T2_TOOL_PLACE[t.tool],...(t.mode?[t.mode==='scientific'?'Scientific':'Graphing']:[])],
    fields={tool:t.tool,...(t.mode?{mode:t.mode}:{})};
  const fname=id=>String((Array.isArray(c.s.features)?c.s.features.find(f=>f?.id===id)?.name:'')||{tools:'Quick open & study tools',gpa:'GPA calculator'}[id]),
    off=!t2On(c.s,'tools')?fname('tools'):t.tool==='gpa'&&!t2On(c.s,'gpa')?fname('gpa'):'';
  if(off)return c.card('none',[],{},label+' is in '+path.join(' > ')+', but '+off+' is off. Turn it on in Make it yours, under Settings.',{ui:{path:['Make it yours','Settings',off]}});
  if(where)return c.card('none',[],{},path.join(' > ')+'. Open it from the Tools button, or press Open.',{ui:{path},open:{label:'Open',intent:'navigate',fields}});
  return c.card('navigate',[],fields,(t.tool==='calculator'?'Open the '+label.toLowerCase():'Open '+label)+'.',{tool:{...fields,label}});
 }
 // "calc" alone is a course when one is called that (Calc, Calculus); then the tool waits for "calculator"
 function t2CalcIsCourse(said,line,s){
   if(!/^calcs?$/.test(said))return false;
   if(courseOfLine(line,s))return true;
   return list(s.courses).some(v=>[v.nickname,v.shortName,v.course_code,v.name].filter(Boolean).some(n=>String(n).toLowerCase().split(/[^a-z0-9]+/).some(w=>/^calc/.test(w))));
 }

 // ---- tests ahead
 const T2_TEST_WORD=/^(?:tests?|tst|quiz(?:z?es)?|quizz|quizes|qz|exams?|exm|midterms?|mid ?terms?|finals?|assessments?|assesments?)$/;
 // the kind a title, kind field, assignment group or Canvas quiz gives; corrections, reviews and study guides are not tests
 function t2TestKind(v,groupName=''){
  const title=String(v?.title||v?.name||''),m=/\b(midterms?|mid-terms?|finals?|exams?|exm|tests?|quiz(?:z?es)?|quizz|qz|assessments?)\b/i.exec(title);
  if(m){const w=m[1].toLowerCase(),after=title.slice(m.index+m[0].length);
   if(/^finals?$/.test(w)&&/^\s*[:\-]?\s*(?:draft|project|essay|paper|presentation|grade|copy|version|reflection|submission|portfolio|lab|report|product|piece|revision|round|answer|outline|proposal|performance|video|recording)\b/i.test(after))return null;
   if(/\b(?:corrections?|review|study guide|prep|preparation|reflection|wrapper|analysis|answer key|notes|sign ?up|feedback|results?|make ?up form|retake form|redo form)\b/i.test(after)||/\b(?:corrections?|study guide|answer key|wrapper|reflection|sign ?up)\b/i.test(title))return null;
   return /^mid/.test(w)?'midterm':/^final/.test(w)?'final':/^(?:exams?|exm)$/.test(w)?'exam':/^(?:quiz|qz)/.test(w)?'quiz':'test';}
  const k=String(v?.workKind||v?.kind||v?.genre||'').toLowerCase();if(['quiz','test','exam','midterm','final'].includes(k))return k;
  // a group says test only for work whose title names no other kind (an essay outline in a "Tests" group is an essay)
  const g=String(v?.assignmentGroup?.name||v?.assignmentGroupName||v?.groupName||groupName||'');
  if(/\b(?:tests?|quiz(?:z?es)?|exams?|assessments?|summatives?)\b/i.test(g)&&!/\b(?:essay|outline|lab|project|paper|presentation|worksheet|homework|hw|problem set|practice|reading|analysis|journal|report|draft|discussion|reflection|poster|portfolio|video|recording|notes|investigation|set|dialogue|build)\b/i.test(title))return /quiz/i.test(g)&&!/test|exam|assess/i.test(g)?'quiz':/exam/i.test(g)&&!/test|quiz|assess/i.test(g)?'exam':'test';
  if((v?.quizId||v?.quiz||list(v?.submissionTypes).includes('online_quiz'))&&!/survey/i.test(String(v?.quiz?.quizType||v?.quiz?.quiz_type||'')))return 'quiz';
  return null;
 }
 const T2_MONTHS=['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'],T2_DAYS=['sun','mon','tue','wed','thu','fri','sat'];
 const t2Plain=v=>String(v||'').replace(/<[^>]*>/g,' ').replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').replace(/\s+/g,' ').trim();
 // the one day a sentence of an announcement names, read against the day it was posted; null when it names none or two
 function t2AnnouncedDay(sentence,postedDay){
  const low=' '+sentence.toLowerCase().replace(/[,.!?;()]/g,' ')+' ';let explicit=null;
  const md=/ (jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]* (\d{1,2})(?:st|nd|rd|th)? /.exec(low),num=/ (\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))? /.exec(low);
  const pick=(mo,d,y)=>{
    if(mo<1||mo>12||d<1||d>31)return null;
    const py=+postedDay.slice(0,4);
    for(const year of y?[y<100?2000+y:y]:[py,py+1,py-1]){
      const day=year+'-'+String(mo).padStart(2,'0')+'-'+String(d).padStart(2,'0'),diff=(Date.parse(day+'T12:00Z')-Date.parse(postedDay+'T12:00Z'))/DAY;
      if(!Number.isFinite(diff)||new Date(day+'T12:00Z').getUTCDate()!==d)continue;
      if(y||diff>=-3&&diff<=200)return day;
    }
    return null;
  };
  if(md)explicit=pick(T2_MONTHS.indexOf(md[1].slice(0,3))+1,+md[2],null);
  if(num){const n=pick(+num[1],+num[2],num[3]?+num[3]:null);if(explicit&&n&&n!==explicit)return null;explicit=explicit||n;}
  const wd=/ (?:on |this |next )?(sunday|monday|tuesday|wednesday|thursday|friday|saturday|sun|mon|tue|tues|wed|weds|thu|thur|thurs|fri|sat) /.exec(low),rel=/ (today|tomorrow) /.exec(low);
  let weekday=null;
  if(wd){
    const want=T2_DAYS.findIndex(d=>wd[1].startsWith(d)),from=new Date(postedDay+'T12:00Z').getUTCDay();
    if(/ next (?:sunday|monday|tuesday|wednesday|thursday|friday|saturday|sun|mon|tue|tues|wed|weds|thu|thur|thurs|fri|sat) /.test(low)&&!explicit)return null;
    weekday=explicit?null:addDays(postedDay,((want-from+7)%7)||7);
    if(explicit&&new Date(explicit+'T12:00Z').getUTCDay()!==want)return null;
  }
  const relative=rel?addDays(postedDay,rel[1]==='today'?0:1):null;
  const days=[explicit,weekday,relative].filter(Boolean);return days.length&&days.every(d=>d===days[0])?days[0]:null;
 }
 function t2AnnouncedClock(sentence){
   const m=/\b(\d{1,2})(?::(\d{2}))?\s*(am|pm|a\.m\.|p\.m\.)/i.exec(sentence);
   if(!m||+m[1]>12)return null;
   let h=+m[1]%12;
   if(/^p/i.test(m[3]))h+=12;
   return h*60+(+m[2]||0);
 }
 // what a student sits as a test, from Canvas work, their own list, calendar events and recent announcements
 function t2Tests(s){
  const out=[],
    seen=new Set(),
    mine=s.local?.tasks||s.local||{},
    cal=local(s),
    now=stamp(s.now)||Date.now(),
    groups=new Map(list(s.assignmentGroups).map(g=>[String(g.id),String(g.name||'')]));
  for(const v of [...list(s.assignments),...list(s.workItems),...list(s.quizzes),...list(s.personalTasks),...list(s.customTasks)]){
    const id=String(v?.id??'');
    if(!id||seen.has(id))continue;
    seen.add(id);
    const my=mine[id]||{};
    if(v.done||v.completed||v.submitted===true||my.checkedOff||my.progress==='done'||['submitted','graded','pending_review','complete'].includes(String(v.state||'')))continue;
    const kind=t2TestKind(v,groups.get(String(v.assignmentGroupId??v.assignment_group_id??''))||'');
    if(!kind)continue;
    out.push({
      ...v,
      id,
      title:String(v.title||v.name||'').trim(),
      dueAt:stamp(v.dueAt??v.due),
      testKind:kind,
      testSource:v.courseId==='personal'||v.personal===true||v.localOnly===true?'own':'canvas'
    });
  }
  for(const e of [...list(s.events),...list(s.calendarEvents),...list(s.calendar)]){
    const id=String(e?.id??'');
    if(!id||seen.has(id))continue;
    seen.add(id);
    const kind=t2TestKind({title:e.title||e.name});
    if(!kind)continue;
    const at=stamp(e.start??e.startAt??e.start_at);
    out.push({
      id,
      title:String(e.title||e.name).trim(),
      name:String(e.title||e.name).trim(),
      courseId:e.courseId!=null?String(e.courseId):undefined,
      dueAt:at,
      url:e.url||e.html_url,
      location:e.location,
      kind:'event',
      testKind:kind,
      testSource:'event'
    });
  }
  if(cal)
    for(const a of list(s.announcements)){
      const posted=stamp(a?.postedAt??a?.posted_at??a?.createdAt??a?.created_at);
      if(posted===null||posted>now||now-posted>21*DAY)continue;
      const postedDay=cal(posted).day,text=t2Plain(a.title)+'. '+t2Plain(a.body||a.message||a.description||'');
   for(const sentence of text.split(/(?<=[.!?])\s+/)){
     const kind=t2TestKind({title:sentence});
     if(!kind)continue;
     const day=t2AnnouncedDay(sentence,postedDay);
     if(!day)continue;
     const minute=t2AnnouncedClock(sentence),wall=load('CanvasHarnessAgentClock','./agent-clock.js')?.wall,at=wall?wall(day,minute??720,s.timeZone||'America/New_York'):null;
     if(!Number.isFinite(at))continue;
    const named=/((?:(?:unit|chapter|ch|module|lesson|section|part|week)\s*\d+[a-z]?\s+)?(?:[a-z]+\s+)?(?:test|quiz|exam|midterm|final))/i.exec(sentence)?.[1]||kind;
    const title=named.charAt(0).toUpperCase()+named.slice(1);
    out.push({
      id:String(a.id),
      title,
      name:title,
      courseId:a.courseId!=null?String(a.courseId):undefined,
      dueAt:at,
      dayOnly:minute===null,
      url:a.url||a.html_url,
      kind:'announcement',
      testKind:kind,
      testSource:'announcement',
      from:t2Plain(a.title)
    });
    break;
   }}
  // a calendar event or an announcement that repeats a Canvas test of the same course and day is that test
  const dayOf=at=>cal&&at!==null?cal(at).day:'';
  return out.filter(v=>
    v.testSource==='canvas'||
      v.testSource==='own'||
      !out.some(w=>(w.testSource==='canvas'||w.testSource==='own')&&String(w.courseId)===String(v.courseId)&&w.dueAt!==null&&v.dueAt!==null&&dayOf(w.dueAt)===dayOf(v.dueAt)));
 }
 const T2_FILLER=new Set('upcoming up coming comin ahead soon next any anything when wen whens what whats which is are s day days date dates time do does did i have got gotten there how many much list all my the a an our this that week wk weekend tomorrow today tonight morning afternoon evening later left scheduled on for in of at until till before by show me see check tell get please biscuit again still yet so far rest remaining else other more we will be am it its going to ive ok okay hey hi um like kinda due class course classes courses or and lined planned set'.split(' '));
 const T2_DAYWORD=/^(?:sun|sunday|mon|monday|tue|tues|tuesday|wed|weds|wednesday|thu|thur|thurs|thursday|fri|friday|sat|saturday)$/;
 const T2_NOT=/ (?:quiz me|test me|drill me|quiz us|test us|practice (?:test|quiz|exam|questions?)|practise|study|studying|prep|prepare|preparing|review|revise|revising|flash ?cards?|help|explain|teach|make|write|create|generate|mock|sample|answers?|answer key|cheat|solve|need on|need to get|get on|got on|score|scored|grade|graded|grades|points|worth|weight|weighted|percent|average|what if|finished|done with|took|taking|did i|submit|submitted|turn in|turned in|hand in|handed in|retake|corrections?|remind|reminder|bookmark|pin|plan|schedule it|move|time limit|how long is|how long will|how many questions|attempts?|tries|rubric|feedback|results|nervous|scared|worried|stressed|failed|fail|pass|passed) /;
 // the words of a line that are not filler, time, test or course words: they must name a test (its own title words)
 function t2Reading(q,line,c){
  if(/^ (?:i|we) (?:have|got|have got|ve got) /.test(q)||/^ (?:take|open|start|begin|redo|launch|focus|plan|remind|mark|bookmark) /.test(q)||/^ do (?!i |we |you )/.test(q)||T2_NOT.test(q))return null;
  const words=q.trim().split(' ').filter(Boolean);if(!words.length||words.length>12)return null;
  const testWords=words.filter(w=>T2_TEST_WORD.test(w));if(!testWords.length)return null;
  const found=t2Course(line,c.s);if(found.ambiguous)return null;const course=found.course||null,courseWords=new Set();
  if(course)
    for(const n of [course.nickname,course.shortName,course.course_code,course.name,...list(course.aliases)].filter(Boolean))
      for(const w of String(n).toLowerCase().split(/[^a-z0-9]+/))if(w)courseWords.add(w);
  const rest=words.filter(w=>
    !T2_TEST_WORD.test(w)&&
      !T2_FILLER.has(w)&&
      !T2_DAYWORD.test(w)&&
      !courseWords.has(w)&&
      !(course&&[...courseWords].some(n=>n.length>=4&&(n.startsWith(w)&&w.length>=3||editsWithin(w,n,n.length>=6?2:1))))&&
      !(course&&/^[a-z]{3,}$/.test(w)&&r42CourseWord(course,w,c.s)));
  // a line that names a course the resolver could not read (or another word) fires only when a test's title has the word
  const tests=t2Tests(c.s),named=rest;
  let subject='';
  if(named.length&&!tests.some(v=>named.every(w=>new RegExp('\\b'+w.replace(/[^a-z0-9]/g,'')+'\\b','i').test(v.title)))){
    const L=load('ReserveBiscuitLanguage','./biscuit-language.js');
    let refs=[];
    try{refs=list(L?.analyze?.(String(line))?.references).filter(x=>list(x.targets).length).map(x=>String(x.phrase).toLowerCase());}catch{refs=[];}
    const said=new Set(refs.flatMap(x=>x.split(/\s+/)));
    if(course||found.weak||!named.every(w=>said.has(w)))return null;
    subject=named.join(' ');
  }
  const kinds=new Set(testWords.map(w=>/^(?:quiz|qz)/.test(w)?'quiz':/^mid/.test(w)?'midterm':/^final/.test(w)?'final':/^(?:exam|exm)/.test(w)?'exam':'test'));
  // "final exam", "midterm test": the final, the midterm
  if(kinds.has('final')||kinds.has('midterm')){kinds.delete('exam');kinds.delete('test');}
  // "my chem test" (one course, the word test said once) means its tests and exams when it has any, not its quizzes
  const one=!!course&&testWords.length===1&&/^(?:test|tst)$/.test(testWords[0]);
  return {course,named:subject?[]:named,subject,kinds,tests,one};
 }
 // a course the line names by its name, nickname, code or subject (not by words that only appear in its items)
 // two courses that carry the word the line says as a nickname, short name or code ("geo": Geography's nickname and
 // Geometry's code): Biscuit asks which, as before
 function t2AliasCollision(line,s){
   const said=' '+String(line||'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim()+' ';
   let n=0;
   for(const v of list(s.courses)){
     const names=[v.nickname,v.shortName,v.course_code,...list(v.aliases)].filter(Boolean).map(x=>String(x).toLowerCase().replace(/[^a-z0-9]+/g,' ').trim()).filter(x=>x.length>=3);
     if(names.some(x=>said.includes(' '+x+' ')))n++;
   }
   return n>1;
 }
 function t2Course(line,s){
   if(t2AliasCollision(line,s))return {ambiguous:true};
   const L=load('ReserveBiscuitLanguage','./biscuit-language.js');
   let r=null;
   try{r=L?.resolveCourses?.(String(line||''),s);}catch{r=null;}
   const named=m=>m&&(m.nameMatch>0||m.nameExact>0||m.abbreviation>0);
   if(r&&!r.ambiguous&&r.courseId){
     const m=list(r.matches).find(v=>String(v.courseId??v.id)===String(r.courseId));
     if(named(m))return {course:list(s.courses).find(v=>String(v.id)===String(r.courseId))||null};
   }
   if(r?.ambiguous||list(r?.matches).filter(named).length>1)return {ambiguous:true};
   const miss=misspeltCourse(line,s);
   return {course:miss,weak:!miss&&list(r?.matches).length>0};
 }
 function t2Window(q,s){
  const cal=local(s),now=stamp(s.now)||Date.now();if(!cal)return {from:now,to:now+14*DAY,label:'in the next two weeks',span:'ahead'};
  const today=cal(now).day,
    wall=(day,minute)=>load('CanvasHarnessAgentClock','./agent-clock.js')?.wall?.(day,minute,s.timeZone||'America/New_York'),
    start=day=>wall(day,0),
    end=day=>wall(addDays(day,1),0),
    dow=new Date(today+'T12:00Z').getUTCDay();
  if(/ (?:today|tonight) /.test(q))return {from:now,to:end(today),label:'today',span:'day',day:today};
  if(/ tomorrow /.test(q)){const d=addDays(today,1);return {from:start(d),to:end(d),label:'tomorrow',span:'day',day:d};}
  const wd=/ (?:on |this |next )?(sunday|monday|tuesday|wednesday|thursday|friday|saturday|sun|mon|tue|tues|wed|weds|thu|thur|thurs|fri|sat) /.exec(q);
  if(wd&&!/ (?:week|wk) /.test(q)){
    const want=T2_DAYS.findIndex(d=>wd[1].startsWith(d)),ahead=(want-dow+7)%7,d=addDays(today,ahead===0&&/ next /.test(q)?7:ahead),also=ahead===0&&!/ next /.test(q)?addDays(today,7):null;
    return {from:d===today?now:start(d),to:end(d),label:dayName(d),span:'day',day:d,also};
  }
  // a week runs Monday to Sunday; at the weekend "this week" and "next week" mean the coming one
  const weekend=dow===0||dow===6,monday=addDays(today,dow===0?1:dow===6?2:1-dow);
  if(/ next (?:week|wk) /.test(q)){const m=weekend?monday:addDays(monday,7);return {from:start(m),to:end(addDays(m,6)),label:'next week',span:'week'};}
  if(/ (?:this|the) (?:week|wk) | (?:week|wk) $/.test(q))return {from:now,to:end(addDays(monday,6)),label:'this week',span:'week'};
  return {from:now,to:now+14*DAY,label:'in the next two weeks',span:'ahead'};
 }
 const T2_KIND_WORD={quiz:['quiz','quizzes'],exam:['exam','exams'],midterm:['midterm','midterms'],final:['final','finals'],test:['test','tests']};
 function t2KindFits(kinds,v){
   if(kinds.has('test'))return true;
   if(kinds.has('quiz')&&v.testKind==='quiz')return true;
   if(kinds.has('exam')&&['exam','midterm','final','test'].includes(v.testKind))return true;
   if(kinds.has('midterm')&&v.testKind==='midterm')return true;
   if(kinds.has('final')&&v.testKind==='final')return true;
   return false;
 }
 function t2When(v,s,{year=false}={}){
   if(v.dueAt===null)return '';
   const zone=s.timeZone||'America/New_York',
     cal=local(s),
     now=stamp(s.now)||Date.now(),
     today=cal?cal(now).day:'',
     day=cal?cal(v.dueAt).day:'',
     diff=today&&day?Math.round((Date.parse(day+'T12:00Z')-Date.parse(today+'T12:00Z'))/DAY):null;
  const name=diff===0?'today':diff===1?'tomorrow':new Date(v.dueAt).toLocaleDateString('en-US',{timeZone:zone,weekday:'long',month:'short',day:'numeric',...(year?{year:'numeric'}:{})});
  return name+(v.dayOnly?'':' at '+new Date(v.dueAt).toLocaleTimeString('en-US',{timeZone:zone,hour:'numeric',minute:'2-digit'}));}
 function t2Name(v,s){
   const c=courseOf(v,s),short=c?.shortName||c?.nickname||c?.name||'';
   return v.title+(short&&!v.title.toLowerCase().includes(String(short).toLowerCase())?' ('+short+')':'');
 }
 function t2TestsAnswer(r,c){
  const s=c.s,win=t2Window(c.q,s),now=stamp(s.now)||Date.now(),courseName=r.course?(r.course.shortName||r.course.nickname||r.course.name):r.subject||'';
  const fits=v=>
    !r.subject&&
      t2KindFits(r.kinds,v)&&
      (!r.course||String(v.courseId)===String(r.course.id))&&
      (!r.named.length||r.named.every(w=>new RegExp('\\b'+w.replace(/[^a-z0-9]/g,'')+'\\b','i').test(v.title)));
  const prefer=v=>v.testKind!=='quiz',narrow=l=>r.one&&l.some(prefer)?l.filter(prefer):l;
  let all=r.tests.filter(fits);
  const inWin=(from,to)=>narrow(all.filter(v=>v.dueAt!==null&&v.dueAt>=from&&v.dueAt<to).sort((a,b)=>a.dueAt-b.dueAt));
  let rows=inWin(win.from,win.to),label=win.label;
  if(!rows.length&&win.also){
    const end=load('CanvasHarnessAgentClock','./agent-clock.js')?.wall?.(addDays(win.also,1),0,s.timeZone||'America/New_York');
    rows=inWin(load('CanvasHarnessAgentClock','./agent-clock.js')?.wall?.(win.also,0,s.timeZone||'America/New_York'),end);
    if(rows.length)label=new Date(win.also+'T12:00Z').toLocaleDateString('en-US',{timeZone:'UTC',weekday:'long',month:'short',day:'numeric'});
  }
  const generic=r.kinds.has('test')||r.kinds.size>1,
    kindWord=generic?'test':[...r.kinds][0],
    plural=kindWord==='quiz'?'quizzes':kindWord+'s',
    noun=generic&&!r.course&&!r.named.length?'tests, quizzes or exams':plural,
    count=generic&&!r.one?'tests and quizzes':kindWord==='exam'?'tests and exams':plural;
  const from=v=>
    v.testSource==='announcement'?
      ' (from a'+((courseOf(v,s)?.shortName||courseOf(v,s)?.name)?' '+(courseOf(v,s).shortName||courseOf(v,s).name):'n')+' announcement)':
      v.testSource==='event'?' (calendar)':v.testSource==='own'?' (your list)':'';
  const kindTitle=generic?'tests':plural,
    extra={answerKind:'mind',listRows:rows,listTitle:(courseName?courseName+' '+kindTitle:kindTitle.charAt(0).toUpperCase()+kindTitle.slice(1))+(win.span==='ahead'?' ahead':' '+label)};
  if(rows.length>1){
    const shown=rows.slice(0,3).map(v=>t2Name(v,s)+', '+t2When(v,s)+from(v)).join('; ');
    return c.card('find',rows.slice(0,3),{},rows.length+' '+count+' '+label+'. Nearest: '+shown+(rows.length>3?'; and '+(rows.length-3)+' more':'')+'.',extra);
  }
  // an announcement's or a calendar event's test opens that announcement or event (its own entry), not a work item
  const fieldsOf=v=>
    v.testSource==='announcement'||v.testSource==='event'?
      {itemId:String(v.id),entryId:String(v.id),kind:v.testSource,...(v.url?{url:String(v.url)}:{})}:
      {itemId:String(v.id),...(v.courseId?{courseId:String(v.courseId)}:{})};
  if(rows.length===1){const v=rows[0],when=t2When(v,s);return c.card('find',[v],fieldsOf(v),t2Name(v,s)+' is '+when+(v.dayOnly?' (no time given)':'')+from(v)+'.',extra);}
  // none in the window: the named one when it is the only one of its name (past, later or with no date), else say so
  all=narrow(all);
  const later=all.filter(v=>v.dueAt!==null&&v.dueAt>=win.to&&v.dueAt<win.to+60*DAY).sort((a,b)=>a.dueAt-b.dueAt),undated=all.filter(v=>v.dueAt===null);
  // one test of that kind with no date at all: that one, saying it has no date (no day is stated)
  if(win.span==='ahead'&&!later.length&&undated.length===1){const v=undated[0];return c.card('find',[v],fieldsOf(v),t2Name(v,s)+' has no date in Canvas yet.',{...extra,listRows:[v]});}
  if(r.course&&all.length===1&&!/ (?:any|anything|tests|quizzes|exams|midterms|finals|next|upcoming) /.test(c.q)){
    const v=all[0];
    if(v.dueAt===null)return c.card('find',[v],{itemId:String(v.id),...(v.courseId?{courseId:String(v.courseId)}:{})},t2Name(v,s)+' has no date in Canvas yet.',{...extra,listRows:[v]});
    if(v.dueAt>=win.to&&win.span==='ahead')
      return c.card('find',[v],{itemId:String(v.id),...(v.courseId?{courseId:String(v.courseId)}:{})},t2Name(v,s)+' is '+t2When(v,s)+from(v)+'.',{...extra,listRows:[v]});
    if(v.dueAt<now&&win.span==='ahead')
      return c.card(
        'find',
        [v],
        {itemId:String(v.id),...(v.courseId?{courseId:String(v.courseId)}:{})},
        t2Name(v,s)+' was '+t2When(v,s,{year:true})+'. No other '+kindWord+' for '+courseName+' in the next two weeks.',
        {...extra,listRows:[v]});
  }
  const none='No '+
    (r.course||r.subject?kindWord:noun==='tests, quizzes or exams'?noun:plural)+
    ' found'+
    (courseName?' for '+courseName+' '+(win.span==='day'&&!/^(?:today|tomorrow)$/.test(label)?'on ':'')+label:(win.span==='day'?' for ':' ')+label)+
    '.';
  const next=later[0]||null,
    nextText=next?
      (win.span==='ahead'?' The next one is ':' After '+label+', the next is ')+t2Name(next,s)+', '+t2When(next,s)+from(next)+'.':
      undated.length&&win.span==='ahead'?' '+t2Name(undated[0],s)+' has no date in Canvas yet.':'';
  return c.card('none',[],{},none+
    nextText,{
      answerKind:'mind',
      listRows:[],
      offerCourse:r.course?String(r.course.id):undefined,
      follow:[
        r.course?'what is due in '+(r.course.shortName||r.course.name).toLowerCase():'what is due this week',
        'plan tonight',
        ...(win.span==='day'?['i have a '+kindWord+' '+(label==='tomorrow'?'tomorrow':label.toLowerCase())]:[])
      ]
    });
 }

 // the features by name (the page's list, else the catalogue); a name "A & B" is also called by A when A is two words or more
 const T2_SWITCH_ON=/ (?:allow|allowed|active|activate|enable|enabled|unmute|back on|turn on|switch on|work again|working again|bring back) /,T2_SWITCH_OFF=/ (?:mute|muted|away|disable|disabled|shut off|shut|turn off|switch off|no more|kill|deactivate) /;
 const T2_SWITCH_FILLER=new Set('could you u please pls plz make the my features feature again back it its can let me so is are want have would like to i need be on off can t'.split(' '));
 function t2FeatureSwitch(q,s){
   const on=T2_SWITCH_ON.test(q),off=T2_SWITCH_OFF.test(q);
   if(on===off)return null;
   const rows=Array.isArray(s.features)&&s.features.some(f=>f&&f.name)?s.features:list(load('ReserveFeatures','./features.js')?.catalogue);
   let best=null;
  for(const f of rows){
    if(!f?.id||!f.name)continue;
    const name=String(f.name).toLowerCase().replace(/&/g,' and ').replace(/[^a-z0-9 ]+/g,' ').replace(/\s+/g,' ').trim(),
      head=String(f.name).includes('&')?String(f.name).split('&')[0].toLowerCase().replace(/[^a-z0-9 ]+/g,' ').replace(/\s+/g,' ').trim():'';
    for(const said of [name,head])if(said&&said.split(' ').length>=2&&q.includes(' '+said+' ')&&(!best||said.length>best.said.length))best={id:f.id,name:f.name,said};
  }
  if(!best)return null;
  const rest=q.replace(' '+best.said+' ',' ').replace(/ (?:allow|allowed|active|activate|enable|enabled|unmute|back on|turn on|switch on|work again|working again|bring back|mute|muted|away|disable|disabled|shut off|shut|turn off|switch off|no more|kill|deactivate) /g,' ').trim().split(' ').filter(w=>
    w&&!T2_SWITCH_FILLER.has(w));
  return rest.length?null:{...best,on};
 }
 // Monday to Sunday for "this week" in due-week and how-much (t2Window)
 /* typed slips mended before anything reads the line. A word Biscuit does not know that is one
    slip from a school word or a word of the student's own course names and work titles (a letter dropped, added or two
    swapped; any one letter in a 7-letter word, two in a longer one; "ph" typed as "f") becomes that word, when exactly one
    word fits best and it starts the same; a known word with an ending (graded, plans) stays. Notes, reminders, tasks and quoted names keep what was typed. */
 const MEND_CORE='homework assignment assignments worksheet project projects reading readings essay essays quiz quizzes test tests exam exams midterm midterms final finals report reports presentation presentations notes grade grades score scores points today tonight tomorrow yesterday week weekend weekly what when where which whats monday tuesday wednesday thursday friday saturday sunday announcement announcements missing late overdue upcoming schedule plan planner focus timer break remind reminder calendar inbox message messages teacher class classes course courses syllabus module modules files problems practice chapter vocab history english spanish french german latin chinese physics biology chemistry algebra geometry calculus statistics economics psychology government literature science math deadline deadlines tasks task lesson lessons discussion discussions turned submit submitted minutes hours study review due'.split(' ');
 const MEND_KNOWN=new Set(('lab labs due hw tmrw pls thx about after again also always another anything around because before being better between both bring came come could does doing done down each even every first from give going good great have help here into just keep know last later left like little long look made make many maybe more most much must need never only other over please really right said same should show since some something still such sure take tell than thank thanks that their them then there these they thing things think those though through time took turn very want wants well were while will with work would year your yours form forms open ones once lets says start stop stay pass past best rest text wear hear near dear yeah okay hello hiii heyy name game home hope note vote less loss lost list cast fast paste taste team teams meet meat mean means mind kind find fine line lines life live love move mode fade face fact fair farm free tree three white write wrote right light night might fight sight tight dark mode theme clock hide shows sound sounds quiet volume today dont cant wont isnt didnt havent tasks done told tells else away sick tired bored hungry stressed cute joke horse pony biscuit companion mins hour hours days date dates were mark marks marked fail failing pass passing class '+MEND_CORE.join(' ')).split(' '));
 // (a 4-letter slip only ever becomes a school word, and not when it could also be one of the student's own words: "gemo"
 // may be geometry or geography, "sore" may be score or the course called Sorel, so neither is guessed)
 const CORE_SET=new Set(MEND_CORE);
 const MEND_FIX={
   du:'due',
   wen:'when',
   whn:'when',
   wht:'what',
   tmrow:'tomorrow',
   tmmrw:'tomorrow',
   todays:"today's",
   tonights:"tonight's",
   tomorrows:"tomorrow's",
   tmrws:"tmrw's",
   aything:'anything',
   anythng:'anything',
   anyhting:'anything',
   anythign:'anything',
   anyting:'anything',
   beihnd:'behind',
   behnd:'behind',
   bhind:'behind',
   behidn:'behind',
   behing:'behind',
   missng:'missing',
   nect:'next',
   nexr:'next',
   nezt:'next',
   nxet:'next',
   netx:'next',
   wekk:'week',
   weel:'week',
   weeek:'week',
   hwat:'what',
   waht:'what',
   whay:'what',
   whta:'what',
   whne:'when',
   whem:'when',
   tset:'test',
   tets:'test',
   tesr:'test',
   quz:'quiz',
   quizz:'quiz',
   quiza:'quiz',
   quizs:'quizzes',
   quizes:'quizzes',
   examns:'exams',
   exma:'exam',
   exmas:'exams',
   frist:'first',
   fisrt:'first',
   firts:'first',
   lsat:'last',
   laet:'late',
   alte:'late',
   stuf:'stuff',
   stfuf:'stuff',
   somthing:'something',
   somethign:'something',
   someting:'something',
   evrything:'everything',
   everthing:'everything',
   everyting:'everything',
   evrythin:'everything',
   everythin:'everything',
   finaly:'finally',
   finnaly:'finally',
   skedule:'schedule',
   scedule:'schedule',
   schedual:'schedule',
   plna:'plan',
   paln:'plan',
   mising:'missing',
   misisng:'missing',
   faling:'failing',
   failng:'failing',
   faliing:'failing',
   flunking:'failing',
   forgt:'forget',
   forgott:'forgot',
   wuts:"what's",
   teh:'the',
   wek:'week',
   weke:'week',
   wekk:'week',
   swampd:'swamped',
   helth:'health',
   heatlh:'health',
   healht:'health',
   takne:'taken',
   zeors:'zeros',
   zerso:'zeros',
   pomadoro:'pomodoro',
   pomodorro:'pomodoro',
   pomodora:'pomodoro',
   pomadora:'pomodoro',
   stpo:'stop',
   sotp:'stop',
   inbx:'inbox',
   inobx:'inbox',
   nothin:'nothing',
   nuthin:'nothing',
   nothign:'nothing',
   somethin:'something',
   mcuh:'much',
   muhc:'much',
   muc:'much',
   urgnet:'urgent',
   ugent:'urgent',
   skiped:'skipped',
   finishd:'finished',
   wensday:'wednesday',
   wendsday:'wednesday',
   wednsday:'wednesday',
   wedensday:'wednesday',
   sylabus:'syllabus',
   syllabis:'syllabus',
   sylabbus:'syllabus',
   sillabus:'syllabus',
   syllubus:'syllabus',
   homeworks:'homework',
   hte:'the',
   adn:'and',
   taht:'that',
   jus:'just',
   jsut:'just',
   snet:'sent',
   shoudl:'should',
   shoud:'should',
   shuold:'should',
   lowset:'lowest',
   hihgest:'highest',
   forgte:'forget',
   anythin:'anything',
   msged:'messaged',
   msgd:'messaged'
 };
 // slips only read as one word in context: "whats dew today", "lat assignments" (when no course is called lat),
 // and a day before "due" ("fri due" is "due fri")
 const MEND_DAY='today|tonight|tomorrow|tmrw|tmr|mon|monday|tue|tues|tuesday|wed|weds|wednesday|thu|thur|thurs|thursday|fri|friday|sat|saturday|sun|sunday';
 function mendContext(text,s){
   let t=text;
   t=t.replace(new RegExp('^(\\s*)('+MEND_DAY+')(\\s+)due\\b(?=\\s*[?!.]*\\s*$)','i'),'$1due$3$2');
   if(/\bdew\b/i.test(t)&&new RegExp('\\b(?:what\\s*s|whats|what|when|whens|is|are|anything|stuff|'+MEND_DAY+'|this week|next week)\\b','i').test(t))t=t.replace(/\bdew\b/gi,'due');
   if(/\b(?:sue|fue|deu|dur|duw|duee|dude)\b/i.test(t))t=t.replace(new RegExp('(\\b(?:what|whats|what\'?s|anything|something|stuff|things|assignments?|homework|hw|is|are)\\s+)(?:sue|fue|deu|dur|duw|duee)(?=\\s*[?!.]*\\s*(?:$|(?:on |for |by )?(?:'+MEND_DAY+'|this|next|soon)\\b))','i'),'$1due');
   if(/\blat\b(?=\s+(?:assignments?|work|hw|homework|stuff|things|ones|items|tasks)\b)/i.test(t)){
     const L=load('ReserveBiscuitLanguage','./biscuit-language.js');
     let r=null;
     try{r=L?.resolveCourses?.('lat',s);}catch{r=null;}
     if(!list(r?.matches).length)t=t.replace(/\blat\b(?=\s+(?:assignments?|work|hw|homework|stuff|things|ones|items|tasks)\b)/gi,'late');
   }
   return t;
 }
 const MEND_SKIP=/^\s*(?:note|notes|remind|reminder|add|task|todo|to do|write down|put|save|keep|rename|call|name|nickname)\b|(?<!\d):|:(?!\d\d)|["“”]|\b(?:remind|reminder|reminders|jot|write down|to do list|todo|to-do)\b|\b(?:make|take|add|write|save|keep|jot)\s+(?:me\s+)?(?:a\s+|this\s+|that\s+|the\s+)?(?:quick\s+)?notes?\b|\bnote\s+(?:that|to self|down)\b|\badd\b.*\b(?:to\s+(?:my\s+)?(?:list|todo|to do|tasks?|planner))\b/i;
 const mendSquash=w=>w.replace(/ph/g,'f').replace(/ck/g,'k').replace(/y/g,'i').replace(/(.)\1+/g,'$1');
 function mendDistance(a,b){
   const m=a.length,n=b.length;
   if(Math.abs(m-n)>2)return 9;
   const d=[];
   for(let i=0;i<=m;i++){d[i]=[i];for(let j=1;j<=n;j++)d[i][j]=i?0:j;}
   for(let i=1;i<=m;i++)
     for(let j=1;j<=n;j++){
       const cost=a[i-1]===b[j-1]?0:1;
       d[i][j]=Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+cost);
       if(i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1])d[i][j]=Math.min(d[i][j],d[i-2][j-2]+1);
     }
   return d[m][n];
 }
 function mendEnding(typed,word){
   if(typed.startsWith(word))return typed!==word&&typed.slice(word.length).split('').every(ch=>ch===word.at(-1));
   if(word.startsWith(typed))return typed.length>=6;
   if(typed.length===word.length&&typed.slice(0,-1)===word.slice(0,-1))return false;
   return true;
 }
 function mendFits(typed,word){
   if(!mendEnding(typed,word)||typed.endsWith('s')&&word.endsWith('s')&&!mendEnding(typed.slice(0,-1),word.slice(0,-1)))return false;
   if(mendSquash(typed)===mendSquash(word))return true;
   if(typed[0]!==word[0])return false;
   const len=typed.length,dist=mendDistance(typed,word);
   if(len<=6)return dist===1&&(Math.abs(len-word.length)===1||len===word.length&&[...typed].sort().join('')===[...word].sort().join(''));
   return dist<=(len>=8?2:1);
 }
 const mendCache=new WeakMap();
 function mendWords(s){
   if(s&&typeof s==='object'&&mendCache.has(s))return mendCache.get(s);
   const own=new Set(),add=t=>{for(const w of String(t||'').toLowerCase().normalize('NFKD').replace(/[^a-z\s]+/g,' ').split(/\s+/))if(w.length>=4)own.add(w);};
   for(const v of list(s?.courses)){add(v.name);add(v.shortName);add(v.nickname);}
   for(const k of ['assignments','workItems','files','pages','announcements','grades'])for(const v of list(s?.[k]))add(v.title||v.name);
   const out={targets:[...new Set([...MEND_CORE.filter(w=>w.length>=4),...own])],known:new Set([...MEND_KNOWN,...own])};
   if(s&&typeof s==='object')mendCache.set(s,out);
   return out;
 }
 /* A nickname made from the course's own name: the fronts of its words run together, with "AP" and a number if it has them
    ("compsi", "amlit", "calcab", "wh2", "aphug"). It is read as those words. Only for a word nobody knows, and only when one
    course of the student fits. */
 const NICK_SKIP=/^(?:of|and|the|to|in|for|a|an|intro|introduction|honors|honours|hon|advanced|cp|section|sec|period|sem|semester)$/,
   NICK_NOT=new Set('apart app apps apple april apply appear approx huge heal chart start smart comma camp campus space band sand land stand phone photos physio histo matter mathe'.split(' ')),
   ROMAN={i:'1',ii:'2',iii:'3',iv:'4',v:'5'},
   nickCache=new WeakMap();
 function nickname(word,s){
  const w=String(word).toLowerCase();
  if(w.length<3||w.length>12||!/^[a-z]+\d?$/.test(w)||NICK_NOT.has(w)||!s||typeof s!=='object')return '';
  let own=nickCache.get(s);
  if(!own)nickCache.set(s,own=new Map());
  if(own.has(w))return own.get(w);
  const hits=new Map();
  for(const c of list(s.courses))for(const name of new Set([c.name,c.shortName,c.nickname].filter(Boolean))){
   const tokens=String(name).toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f\u2019']/g,'').split(/[^a-z0-9]+/).filter(Boolean),end=tokens.length;
   const walk=(at,left,parts)=>{
     if(!left)return parts.length>1?parts:null;
     for(let i=at;i<end;i++){
       const t=tokens[i],num=(Object.hasOwn(ROMAN,t)?ROMAN[t]:'')||(/^\d+$/.test(t)?t:''),max=Math.min(left.length,t.length);
       if(num&&left===num)return [...parts,{t,n:1,num:true}];
       for(let n=max;n>0;n--){
         const p=left.slice(0,n);
         if(!t.startsWith(p)&&
           !(n===left.length&&n>1&&n<4&&parts.some(p=>p.n>2)&&p[0]===t[0]&&t.length>5&&[...p].reduce((k,ch)=>k<0?-1:t.slice(0,5).indexOf(ch,k)<0?-1:t.indexOf(ch,k)+1,0)>0))
           continue;
         const got=walk(i+1,left.slice(n),[...parts,{t,n,first:!parts.length&&tokens.slice(0,i).every(x=>NICK_SKIP.test(x)||x==='ap'||/^\d+$/.test(x))}]);
         if(got)return got;
       }
       if(parts.length&&!NICK_SKIP.test(t)&&t!=='ap')return null;
     }
     return null;
   };
   const parts=walk(0,w,[])||(tokens.includes('ap')&&w.endsWith('ap')&&w.length>3?walk(0,w.slice(0,-2),[]):null);if(!parts)continue;
   if(!(parts.some(p=>p.n>2)&&(parts.at(-1).num||parts.at(-1).n>1)||parts.some(p=>p.t==='ap'&&p.n===2)&&w.length>4||parts[0].first&&parts.at(-1).num&&parts.length>2))continue;
   hits.set(String(c.id),parts.map(p=>p.t).join(' '));}
  const out=hits.size===1?[...hits.values()][0]:'';own.set(w,out);return out;}
 /* A course called by its subject ("math hw"), by an everyday word for it ("cooking") or by its period ("per 6"): read as the
    course's own name, when one course of the student fits and no work or course has the word itself. */
 const FAMILY={math:/\b(?:math\w*|alg\w*|geom\w*|calc\w*|precalc\w*|pre-calc\w*|trig\w*|stat|stats|statistics|quantitative)\b/i,science:/\b(?:science|bio\w*|chem\w*|phys(?:ics)?|environment\w*|living environment|anatomy|earth science|astronomy|forensics?|ecology|marine)\b/i,history:/\b(?:history|hist|apush|global studies|social studies|civics|government|humanities)\b/i,english:/\b(?:english|ela|literature|lit|language arts|rhetoric)\b/i,
   cooking:/\b(?:culinary|foods?|cooking|baking|chef\w*)\b/i,gym:/\b(?:physical education|p\.?e\.?|gym|fitness|weight training|strength)\b/i,shop:/\b(?:wood\w*|auto\w*|metal\w*|construction|shop)\b/i,sewing:/\b(?:fashion|textiles?|sewing|apparel)\b/i,acting:/\b(?:drama|theat\w*|acting)\b/i,drawing:/\b(?:art|drawing|painting)\b/i,clay:/\b(?:ceramics?|pottery|clay|sculpture)\b/i,coding:/\b(?:computer|programming|coding|comp ?sci|cs|web design|software)\b/i,film:/\b(?:film|video|cinema\w*|media)\b/i,money:/\b(?:finance|econ\w*|accounting|business)\b/i},
  FAMILY_OF={
    math:'math',
    maths:'math',
    mathematics:'math',
    mathematcs:'math',
    mathmatics:'math',
    mth:'math',
    science:'science',
    sci:'science',
    history:'history',
    hist:'history',
    socials:'history',
    english:'english',
    lit:'english',
    ela:'english',
    cooking:'cooking',
    culinary:'cooking',
    foods:'cooking',
    gym:'gym',
    pe:'gym',
    phys_ed:'gym',
    shop:'shop',
    woodshop:'shop',
    autoshop:'shop',
    sewing:'sewing',
    acting:'acting',
    theater:'acting',
    theatre:'acting',
    drama:'acting',
    drawing:'drawing',
    painting:'drawing',
    pottery:'clay',
    clay:'clay',
    ceramics:'clay',
    coding:'coding',
    programming:'coding',
    film:'film',
    finance:'money'
  };
 const nameLow=c=>[c.name,c.shortName,c.nickname].filter(Boolean).join(' ');
 function courseWords(text,s){
  const courses=list(s?.courses);
  if(!courses.length||!/[a-z]/i.test(text)||/\bcal[a-z]*tor\b/i.test(text))return text;
  const plainName=c=>String(c.shortName||c.nickname||c.name).toLowerCase().replace(/[^a-z0-9 ]+/g,' ').replace(/\s+/g,' ').trim();
  let out=text.replace(/\b(?:(?:per|period|pd)\.? ?|p(?=\d))(\d{1,2})\b(?!\s*(?:-|to|and|,|&)\s*\d)/gi,(all,n)=>{
    const hit=courses.filter(c=>new RegExp('\\b(?:per|period|pd|p)\\.? ?0?'+n+'\\b','i').test(String(c.name)+' '+String(c.section||'')));
    return hit.length===1&&!list(s.assignments).some(v=>new RegExp('\\b(?:p|pg|per|period)\\.? ?'+n+'\\b','i').test(String(v.title||v.name)))?plainName(hit[0]):all;
  });
  out=out.replace(/\b(\d)(?:st|nd|rd|th) (?:per|period|pd|hour|block)\b/gi,(all,n)=>{
    const hit=courses.filter(c=>new RegExp('\\b(?:per|period|pd|p)\\.? ?0?'+n+'\\b','i').test(String(c.name)+' '+String(c.section||'')));
    return hit.length===1?plainName(hit[0]):all;
  }).replace(/\bsign language\b/gi,all=>{
    const hit=courses.filter(c=>/\bASL\b/.test(nameLow(c)));
    return hit.length===1&&!courses.some(c=>/sign language/i.test(nameLow(c)))?plainName(hit[0]):all;
  });
  return out.replace(/[a-z]+/gi,(w,at)=>{
    const low=w.toLowerCase(),fam=Object.hasOwn(FAMILY_OF,low)?FAMILY_OF[low]:'';
    if(!fam||fam==='science'&&/\b(?:comp|computer|poli|political|earth|life|social|data|physical|env|environmental|food|sports?|forensic|animal)\s+$/i.test(out.slice(0,at))||/^\s+(?:calc|calculator|fi|fair|friction|studies|tools?|toolbar|symbols?|keyboard|mode|theme|pack|button|input)\b/i.test(out.slice(at+w.length)))return w;
    if(/^(?:pe|sci|lit|shop|film|money|drawing|painting|acting|coding)$/.test(low)&&/\b(?:app|store|online|window)\b/i.test(text))return w;
   // (the word itself is in a name or a title: it is that)
   const own=new RegExp((low==='science'?'(?<!computer )':'')+'\\b'+low+'\\b','i');
   if(courses.some(c=>own.test(nameLow(c)))||everyWork(s).some(v=>own.test(v.title)))return w;
   const hit=courses.filter(c=>FAMILY[fam].test(fam==='science'?nameLow(c).replace(/computer science/gi,' '):nameLow(c)));
   return hit.length===1&&!shareWord(low,s)?plainName(hit[0]):w;
  });}
 const shareWord=(w,s)=>
   list(s.courses).filter(c=>
     [c.name,c.shortName,c.nickname,c.course_code].filter(Boolean).join(' ').toLowerCase().split(/[^a-z]+/).some(t=>t.length>=3&&(t.startsWith(w)||w.startsWith(t)))).length>1;
 /* A slip put right in the same line: "no wait not today i mean friday whats due", "5 minutes no make it 15", "hw 3 done wait no
    hw 4". What comes after takes the place of what it corrects, a day for a day, a number for a number, a kind for a kind. */
 const FIXED=/^(.*?)[\s,.-]*\b(?:(?:actually|wait|no|oh|and)(?:[\s,]+(?:actually|wait|no|oh))*[\s,]+make (?:it|that)|no wait|wait no|wait i mean|no i mean|no i meant|oops i mean|sorry i mean|i mean|i meant|no make (?:it|that)|no actually|actually no|scratch that|actually no make (?:it|that)|actually make (?:it|that)|no actually make (?:it|that)|or rather|no sorry|sorry no|wait sorry|oh wait|wait actually|actually wait|no not that|no no|no(?= \d))\b[\s,.-]*(.+)$/i,FIX_LEAD=/^((?:(?:i|we) )?(?:just )?(?:did|finished|done with|finished with|turned in|handed in|submitted|scratch|scrap|open|show me|show|find|start|skip|drop|hide|focus on|grades? (?:in|on|for)|whats due (?:in|for)) )\S/i,FIX_DONE=/ (done|finished|complete|completed|submitted|turned in|handed in)$/i,FIX_DAY='(?:today|tonight|tomorrow|tmrw|tmr|(?:this |next )?(?:week|weekend)|(?:sun|mon|tues|wednes|thurs|fri|satur)day|sun|mon|tues?|weds?|thu(?:rs?)?|fri|sat)',FIX_KIND='(?:tests?|quiz(?:zes)?|exams?|essays?|papers?|projects?|labs?|homework|hw|worksheets?|midterms?|finals?)';
 function corrected(line,s){
  const m=FIXED.exec(String(line||'').trim());
  if(!m||/^(?:remind|note|add)\b/i.test(m[1])&&m[2].split(' ').length>4)return '';
  let left=m[1].trim(),right=m[2].trim();
  if(/^(?:(?:yes|yeah|yea|yep) )?i (?:did|have|already did)\b/i.test(right))return '';
  if(/\b(?:anymore|any more|after all)$/i.test(right)||/(?:^|\s)(?:there'?s|there is|there are|have|has|got|with|is|are)$/i.test(left)&&/^[\s,.-]*no \d/i.test(String(line||'').trim().slice(m[1].length)))
    return '';
  if(/\b(?:what|which|that|how|do|does|did|if|why|say)$/i.test(left)||/^(?:it|that|so|this|ok|sure|really)$/i.test(right))return '';
  const deeper=corrected(right,s);if(deeper)right=deeper;
  // ("a timer for 15 no actually 30 minutes i need to finish bio": the number, and the rest stays behind it)
  const more=/^(\d+(?::\d\d)? ?(?:min(?:ute)?s?|hours?|hrs?|h|m|am|pm)) (?=i |so |because |bc |for |on )(.+)$/i.exec(right);
  if(more&&/\d/.test(left)){const got=corrected(left+' no wait '+more[1],s);if(got)return got+' '+more[2];}
  const n=right.split(/\s+/).length;if(!left||/^(?:no|not|wait|ok|okay|um|uh|oops|sorry)(?: \S+){0,2}$/i.test(left)||n>4)return right;
  const swap=re=>{const all=[...left.matchAll(new RegExp('\\b'+re+'\\b','gi'))].at(-1);return all?left.slice(0,all.index)+right+left.slice(all.index+all[0].length):'';};
  if(new RegExp('^(?:on |for )?'+FIX_DAY+'$','i').test(right)){right=right.replace(/^(?:on|for) /i,'');return swap(FIX_DAY)||left+' '+right;}
  if(/^\d+(?::\d\d)?$/.test(right))return swap('\\d+(?::\\d\\d)?')||'';if(/^\d+(?::\d\d)? ?[a-z]+$/i.test(right))return swap('\\d+(?::\\d\\d)?(?: ?(?:min(?:ute)?s?|hours?|hrs?|h|m|am|pm|pages?|problems?))?')||'';
  const num=/^([a-z]+) ?\d+$/i.exec(right);
  if(num){const got=swap(num[1]+' ?\\d+');if(got)return got;}
  if(new RegExp('^(?:a |the )?'+FIX_KIND+'$','i').test(right)){
    const kind=right.replace(/^(?:a|the) /i,''),got=swap(FIX_KIND).replace(right,kind);
    if(got)return got;
    if(!FIX_LEAD.test(left)&&!FIX_DONE.test(left))return kind;
  }
  const lead=FIX_LEAD.exec(left),end=FIX_DONE.exec(left);
  if(end&&!FIX_DONE.test(right)&&n>1)return right+end[0];
  if(lead&&n>1&&!FIX_LEAD.test(right+' x'))return lead[1]+right;
  if(courseNamed(right,s)){
    const said=left.split(/\s+/),at=said.findLastIndex(w=>courseNamed(w,s));
    return at>=0?[...said.slice(0,at),right,...said.slice(at+1)].join(' '):right;
  }
  // ("did the timeline oops i mean the prelab", "stoich done wait no the derivatives one")
  return lead&&!FIX_LEAD.test(right+' x')?lead[1]+right:end&&!FIX_DONE.test(right)?right+end[0]:n>1?right:'';}
 /* What stands round an ask: "i would be very grateful if you could …, thank you in advance", "my mom keeps asking …", "… i lost
    mine", "can i sleep or …". Only these long ways come off; a slip put right in the same line is read as well. */
 const WRAP_HI='(?:(?:hello|hi|hey|dear|excuse me|good (?:morning|afternoon|evening|day))(?: there| biscuit| pony)*[\\s,.!]+)?',WRAP_ASK=' (?=(?:what|whats|what\\x27s|when|whens|which|how|if|do|does|am|is|are)\\b)',
  WRAP_LEAD=[new RegExp('^'+WRAP_HI+'(?:i (?:would|d) (?:be (?:so |very |really |most )?(?:grateful|thankful|happy|glad)|(?:so |really |greatly |very much )?appreciate(?: it)?|love(?: it)?)|it (?:would|d) be (?:so |really |very )?(?:great|nice|awesome|cool|helpful|amazing)) if you (?:could|would|can|will)(?: please| kindly)? ','i'),
   new RegExp('^'+WRAP_HI+'(?:please )?(?:can|could|would|will) you (?:please |kindly )?be (?:so |very )?(?:kind|nice|good|sweet)(?: enough)?(?: as)?(?: to| and) (?:please )?','i'),new RegExp('^'+WRAP_HI+'(?:can|could|would|will) you (?:please )?kindly ','i'),new RegExp('^(?:hello|good (?:morning|afternoon|evening|day))(?: there| biscuit| pony)*[\\s,.!]+(?=\\S+ \\S+ \\S+)(?=.*\\b(?:what|whats|when|whens|which|how much|how many|how long|can i|do i|did i|am i|is there|are there|show|tell me|plan|due|homework|hw|remind|open|grade|grades|finished|done|start)\\b)','i'),
   new RegExp('^(?:(?:ok|okay|so|basically|um|like|and|well|hey|ugh) )*(?:my |the |our )?(?:mom|mum|dad|mother|father|parents?|grandma|brother|sister|teacher|counselor|tutor|coach|friend)s? (?:(?:is|are) asking|keeps? asking|asked|asks|wants? to know|is wondering|needs? to know|(?:wont|won\\x27t) stop asking)(?: me| us)?(?: about)?'+WRAP_ASK,'i'),
   /^.{0,70}?\b(?:i (?:have|got) (?:no idea|no clue)|i (?:do not|don'?t) (?:even )?(?:know|remember)|idk|no idea|no clue|i (?:forgot|can'?t remember)) (?=(?:what|whats|what's|which|when|whens|how much|how many)\b.* (?:due|homework|hw|assignments?|test|quiz|missing|late)\b)/i],
  // ("i have practice till 6 and then dinner so what do i need to get turned in before midnight")
  WRAP_SO=/^(?=.{45,})(?:.*\b(?:so|but|and|then)(?: like)? )(?=(?:what|whats|what's|which)\b.*\b(?:due|turn(?:ed)? in|hand(?:ed)? in|submit(?:ted)?|homework|hw)\b)/i,WRAP_SHOW=/^(.*\b(?:what|which|when|whats)\b.{8,}?)[\s,.]+(?:(?:so|and|like|all of it|everything|every thing) )*(?:can|could) (?:you|u) (?:just |please |pls )*(?:show|tell|give|send|list) (?:me|it|them|her|him)\b.*$/i,
  WRAP_TAIL=[/[\s,.!]+(?:because |bc |cuz |sorry |and )?(?:i'?m|i am) (?:kinda |kind of |very |pretty |still |so )?new(?: (?:to|at|here)(?: (?:this|it|canvas|the app|here|all this))?)?[\s.!]*$/i,/(?<=\b(?:due|remind me)\b.{3,})[\s,]+(?:because|bc|cuz|cause|since|cus|coz)\s+(?:i|we|my|the|it|its|it's|last|there|he|she|they|our)\b.*$/i,/[\s,]+(?:if (?:it|that) (?:is not|isn'?t) too much (?:trouble|to ask|work)|if (?:you|that) (?:do not|don'?t) mind|if possible)[\s?.!]*$/i,/[\s,.!]+(?:and |but |so )?(?:i (?:told|promised)\b.*|i (?:don'?t|do not) (?:even )?know|i have no idea|thank you(?: so much| very much| in advance| kindly| a lot)+|thanks(?: so much| in advance| a lot| a ton)+|many thanks|much appreciated)[\s.!]*$/i,/[\s,.!]+(?:bc |because |cuz |since |and )?(?:i|we) (?:lost|left|forgot|misplaced|threw (?:out|away)|can'?t find|cannot find) (?:mine|my (?:paper|copy|sheet|one|book|packet)|it|the paper)\b.*$/i],
  WRAP_DID=/^(.*\b(?:other than|except|besides|but not|not counting|apart from|without|minus|not)\b.*?)[\s,.]+(?:(?:bc|because|cuz|since) )?(?:i|we) (?:already |just )*(?:did|finished|turned in|submitted|handed in|have done|got) (?:that|it|those|them|that one)(?: (?:already|done|in|at|on|during|yesterday|earlier|last|today)\b.*)?$/i,WRAP_OR=/^(?:can|could|should|may) i (?:just )?(?:go to |take a )?(?:sleep|bed|chill|relax|rest|nap|go out|hang out|play|be done|stop|quit|leave)(?: (?:now|tn|tonight|yet|already))? or (?:no |nah )?/i,WRAP_IF=/^if i (?:just )?(?:skip|do nothing|rest|chill|relax|sleep|take off|go to bed|don'?t (?:work|do anything|do any hw))(?: (?:tonight|tn|today|now|early))?[\s,]+(?:then )?(?=(?:is|how|will|what|whats|am)\b.*\b(?:tomorrow|tmrw|tmr|tmw)\b)/i;
 // ("lock in for forty five minutes", "focus for twenty minutes no make it thirty")
 const TENS={twenty:20,thirty:30,forty:40,fourty:40,fifty:50,sixty:60,ninety:90},ONES={one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,twelve:12,fifteen:15,eighteen:18};
 const digits=t=>
   /\b(?:focus|timer|lock(?:ed|ing)? in|study|studying|break|pomodoro|sprint|grind|session)\b/i.test(t)&&/\b(?:mins?|minutes?|hours?|hrs?)\b/i.test(t)?
     t.replace(/\b(twenty|thirty|fou?rty|fifty|sixty|ninety)(?:[ -](one|two|three|four|five|six|seven|eight|nine))?\b/gi,(all,a,b)=>String(TENS[a.toLowerCase()]+(b?ONES[b.toLowerCase()]:0))).replace(
       /\b(five|ten|twelve|fifteen|eighteen)\b/gi,
       w=>String(ONES[w.toLowerCase()])).replace(
       /\b(one|two|three|four|six|seven|eight|nine)(?=[ -](?:mins?|minutes?|hours?|hrs?)\b)/gi,
       w=>String(ONES[w.toLowerCase()])).replace(
       /\b(?:(\d)|an?) ?(?:hours?|hrs?|h) and (\d{1,2}) ?(?:mins?|minutes?|m)\b/gi,
       (all,h,m)=>+(h||1)*60+ +m+' min'):
     t;
 function unwrapped(line,s){
  let t=String(line||'').trim().replace(/\u2019/g,"'").replace(/\s+/g,' ');if(t.length<6||t.length>160||MEND_SKIP.test(t))return '';const start=t;let on=false;
  {const said=digits(t.replace(/(^|[\s,])(?:u+h+m*|u+m+|e+r+m+)(?=[\s,]+\S)[\s,]*/gi,'$1')).trim();if(said!==t&&said.includes(' ')){t=said;on=true;}}
  for(const re of WRAP_LEAD){const next=t.replace(re,'');if(next!==t&&next.includes(' ')){t=next;on=true;}}
  for(const re of WRAP_TAIL){const next=t.replace(re,'');if(next!==t&&next.trim().includes(' ')){t=next.trim();on=true;}}
  if(WRAP_SO.test(t)&&!/\b(?:remind|note|add|finished|done|that (?:day|night)|(?:before|by) (?:that|then))\b/i.test(t)){t=t.replace(WRAP_SO,'');on=true;}
  {const show=WRAP_SHOW.exec(t);if(show){t=show[1].replace(/[\s,]+(?:like )?(?:all of it|everything)$/i,'').trim();on=true;}}
  {const did=WRAP_DID.exec(t);if(did&&did[1].split(' ').length>=3){t=did[1].trim();on=true;}}
  if(WRAP_IF.test(t)){t=t.replace(WRAP_IF,'');on=true;}
  if(WRAP_OR.test(t)){
    const rest=t.replace(WRAP_OR,'');
    t=/\b(?:due|homework|hw|work)\b/i.test(rest)&&!/\b(?:tomorrow|tmrw|tmr|week|monday|tuesday|wednesday|thursday|friday)\b/i.test(rest)?'whats due today':rest;
    on=true;
  }
  if(on)t=t.replace(/^(?:please )?(?:tell|show|let) me (?:know )?(?=(?:what|whats|which|when|how|if)\b)/i,'').replace(/^when (.+?) (is|are)$/i,'when $2 $1');
  const put=FIXED.test(t)&&!/^(?:note|add a note)\b/i.test(t)?corrected(t,s):'';if(put)t=put.trim();
  return t!==start&&t.length>1&&!everyWork(s).some(v=>v.title.toLowerCase()===start.toLowerCase())?t:'';}
 function mend(line,s){
   const raw=String(line??'');
   if(!raw.trim()||raw.length>160||MEND_SKIP.test(raw))return raw;
   const {targets,known}=mendWords(s),text=courseWords(mendContext(raw,s),s).replace(/[A-Za-z]+\d?(?![A-Za-z0-9])/g,w=>{
     const low=w.toLowerCase();
     if(low.length<3||known.has(low)||Object.hasOwn(MEND_FIX,low)||COMMON_WORD.test(low))return w;
     const said=nickname(low,s);
     if(!said)return w;
     let r=null;
     try{r=load('ReserveBiscuitLanguage','./biscuit-language.js')?.resolveCourses?.(low,s);}catch{}
     return list(r?.matches).length?w:said;
   });
   let changed=false;
   const out=text.replace(/[A-Za-z]+/g,w=>{
     const low=w.toLowerCase();
     if(Object.hasOwn(MEND_FIX,low)){changed=true;return MEND_FIX[low];}
     if(low.length<4||
       known.has(low)||
       [low.replace(/s$/,''),low.replace(/es$/,''),low.replace(/d$/,''),low.replace(/ed$/,''),low.replace(/ing$/,''),low.replace(/ing$/,'e'),low.replace(/er$/,''),low.replace(/ly$/,'')].some(x=>
         x!==low&&known.has(x)))
       return w;
     const fit=targets.filter(t=>Math.abs(t.length-low.length)<=2&&mendFits(low,t));
     if(low.length===4&&(fit.some(t=>!CORE_SET.has(t))||fit.some(t=>t.length!==4||[...t].sort().join('')!==[...low].sort().join(''))))return w;
     const hits=fit.map(t=>[t,mendSquash(t)===mendSquash(low)?0:mendDistance(low,t)]),best=Math.min(...hits.map(h=>h[1])),top=hits.filter(h=>h[1]===best);
     if(top.length!==1)return w;
     changed=true;
     return top[0][0];
   });
   return changed||text!==raw?out:raw;
 }
 /* readings found missing in sample student lines. Each is a kind of thing students say, read from its
    words; every rule above them still answers first. */
 const gradesOn=s=>s.showGrades!==false&&s.settings?.showGrades!==false&&s.privacy?.grades!==false&&(s.showGrades===true||s.settings?.showGrades===true);
 const GRADES_OFF='Show grades is off.';
 // a word of the line that belongs to the named course (its name, short name, code, a start of one, or an alias of it)
 function r42CourseWord(course,w,s){
   if(/^(?:ap|ib|cp|h|hon|honors|\d+|i|ii|iii|iv|v|class|course)$/.test(w))return true;
   const names=[course.name,course.shortName,course.nickname,course.course_code].filter(Boolean).join(' ').toLowerCase().replace(/[^a-z0-9]+/g,' ').split(' ').filter(Boolean);
   if(names.includes(w))return true;
   if(w.length>=3&&names.some(n=>n.length>=4&&n.startsWith(w)))return true;
   const L=load('ReserveBiscuitLanguage','./biscuit-language.js');
   let r=null;
   try{r=L?.resolveCourses?.(w,s);}catch{r=null;}
   return !!r&&!r.ambiguous&&String(r.courseId)===String(course.id)&&byName(r);
 }
 // the course is named (its name, an abbreviation or its subject), not only found through words in its work's titles
 const byName=r=>{const m=list(r?.matches).find(x=>String(x.courseId??x.id)===String(r.courseId));return !!m&&(m.nameMatch>0||m.abbreviation>0||m.subject>0);};
 // a course named alone, with or without "open", "go to", "class", "page" or "modules"
 const R42_NOT_COURSE=/ (?:homework|hw|assignments?|work|stuff|tasks?|due|grades?|score|tests?|quiz|quizzes|exams?|essays?|labs?|projects?|reading|notes?|syllabus|teacher|files?|slides|announcements?|anncs?|discussion|rubric|plan|focus|timer|when|what|how|why|did|is|are|do|does|can|should|remind|mark|done|finished|help|study|review|practice|explain|hide|unhide|rename|colou?r|nickname|scene|theme|dark|light|mode|wallpaper|banner) /;
 // subject words said alone; with no such course Biscuit says so instead of opening another one
 const R42_SUBJECTS=new Set('chem chemistry bio biology physics phys calc calculus precalc algebra alg geometry geom stats statistics history hist apush english eng lit literature spanish span french german latin chinese mandarin japanese econ economics psych psychology gov government civics art music band choir orchestra drama theater theatre health cs compsci coding programming engineering robotics anatomy anat astronomy astro apes apbio apchem philosophy religion theology sociology journalism photography ceramics'.split(' '));
 function r42Course(q,line,s){
  const m=/^ (?:(?:open|go to|take me to|show me|show|pull up|bring up|switch to|get me to|jump to|head to) )?(?:my |the )?(.+?)(?: (?:class|course|page|homepage|home page|modules|module page|tab))?(?: please)? $/.exec(q);
  if(!m)return null;const rest=' '+m[1].trim()+' ',words=rest.trim().split(' ');if(R42_NOT_COURSE.test(rest)||words.length>4)return null;
  const L=load('ReserveBiscuitLanguage','./biscuit-language.js');let r=null;try{r=L?.resolveCourses?.(rest.trim(),s);}catch{r=null;}
  if(r&&!r.ambiguous&&r.courseId){
    const course=list(s.courses).find(v=>String(v.id)===String(r.courseId));
    return course&&byName(r)&&words.every(w=>r42CourseWord(course,w,s))?{course}:null;
  }
  // a subject the student does not take ("chem" with no chemistry course): said plainly, no other course opened
  if(r&&r.recognized&&!list(r.matches).length&&words.length===1&&R42_SUBJECTS.has(words[0])&&!misspeltCourse(rest,s))return {missing:rest.trim()};
  return null;
 }
 const noSuchCourse=name=>'I don’t see '+(/^[aeiou]/.test(name)?'an ':'a ')+name+' class in your Canvas.';
 function r42CourseAnswer(m,c){
  if(m.missing)return say(c,noSuchCourse(m.missing));
  const course=m.course,
    now=stamp(c.s.now)||Date.now(),
    rows=open(c.s).filter(v=>String(v.courseId)===String(course.id)&&(v.dueAt===null||v.dueAt>=now-7*DAY)).sort((a,b)=>(a.dueAt??Infinity)-(b.dueAt??Infinity)),
    name=course.shortName||course.name,
    first=rows[0],
    when=first&&first.dueAt!==null?whyNow(first,c.s).replace(/^it /,'').replace(/^is /,''):'';
  const said=first?name+': '+first.title+(when?', '+when:'')+'.'+(rows.length>1?' '+(rows.length-1)+' more after that.':''):'Nothing open in '+name+'.';
  return c.card('navigate',[{id:String(course.id),title:course.name,kind:'course',courseId:String(course.id)},...rows.slice(0,2)],{tab:'course',courseId:String(course.id)},said);
 }
 // the days a line names: today, tomorrow, a weekday, this or next week (Monday to Sunday), the weekend
 function r42Window(q,s){
  if(/ (?:this |the )?weekend /.test(q)){
    const cal=local(s),now=stamp(s.now)||Date.now();
    if(!cal)return null;
    const today=cal(now).day,
      dow=new Date(today+'T12:00Z').getUTCDay(),
      wall=(day,minute)=>load('CanvasHarnessAgentClock','./agent-clock.js')?.wall?.(day,minute,s.timeZone||'America/New_York'),
      sat=dow===0?today:addDays(today,(6-dow+7)%7),
      sun=dow===0?today:addDays(sat,1);
    return {from:dow===6||dow===0?now:wall(sat,0),to:wall(addDays(sun,1),0),label:'this weekend',span:'weekend'};
  }
  if(!/ (?:today|tonight|tomorrow|sunday|monday|tuesday|wednesday|thursday|friday|saturday|sun|mon|tue|tues|wed|weds|thu|thur|thurs|fri|sat|week|wk) /.test(q))return null;
  const w=t2Window(q,s);return w.span==='ahead'?null:w;
 }
 const r42Day=(v,s)=>{
   const now=stamp(s.now)||Date.now(),cal=local(s);
   if(v.dueAt===null)return 'no due date';
   const zone=s.timeZone||'America/New_York',
     d=cal?Math.round((Date.parse(cal(v.dueAt).day+'T12:00Z')-Date.parse(cal(now).day+'T12:00Z'))/DAY):null,
     day=v.dueAt<now?
       'was due '+new Date(v.dueAt).toLocaleDateString('en-US',{timeZone:zone,weekday:'short',month:'short',day:'numeric'}):
       d===0?'today':d===1?'tomorrow':new Date(v.dueAt).toLocaleDateString('en-US',{timeZone:zone,weekday:'short'});
   return day+' '+clockText(v.dueAt,s);
 };
 const r42Name=(v,s)=>v.title+' ('+[courseName(v,s),r42Day(v,s)].filter(Boolean).join(', ')+')';
 // one list answer: every row goes with the card (listRows), the sentence names the first three
 function r42List(c,rows,lead,title,extra=''){
   const three=rows.slice(0,3).map(v=>r42Name(v,c.s));
   return c.card(
     'find',
     rows.slice(0,3),
     rows.length===1?{itemId:rows[0].id,...(rows[0].courseId?{courseId:String(rows[0].courseId)}:{})}:{},
     rows.length+
       ' thing'+
       (rows.length===1?'':'s')+
       ' '+
       lead+
       ': '+
       (three.length>1?three.slice(0,-1).join(', ')+(rows.length>3?', ':' and ')+three.at(-1):three[0])+
       (rows.length>3?', and '+(rows.length-3)+' more':'')+
       '.'+
       extra,
     {answerKind:'mind',total:rows.length,listRows:rows,listTitle:title});
 }
 // work asked about as a list ("what hw do i have", "any homework tonight", "spanish assignments", "is anything due fri", "due dates for english")
 const R42_WORK=/ (?:homework|assignments?|work|stuff|tasks?|things|to do|todo|deadlines?|due dates?|anything due|anything else due) /,R42_NOT_LIST=/ (?:plan|planning|schedule|mark|marked|done|finish|finished|complete|completed|remind|reminder|note|add|focus|timer|start|move|push|bookmark|hide|explain|help|study|catch up|submit|submitted|turn in|turned in|hand in|handed in|upload|grade|grades|score|late|missing|overdue|behind|how much|how many|how long|first|should|forget|forgot|miss|missed|why|where|policy|count|counts|group|partner|partners|calendar|new|stressed|hate|can not|lot|too) /,R42_ASK=/ (?:what|which|any|anything|show|list|see|all|got|have|left|pending|remaining|due dates?|deadlines?|anything due) /,R42_LIST_CUE=/ (?:what|which|any|anything|show|list|all|pending|left|remaining|due dates?|deadlines?|tonight|today|tomorrow|week|wk|weekend|sunday|monday|tuesday|wednesday|thursday|friday|saturday) /;
 const R42_FILLER=new Set('what which have show list that this with from left open pending remaining tonight today tomorrow week weekend homework assignment assignments work stuff tasks task things thing there anything else about please class course classes courses sunday monday tuesday wednesday thursday friday saturday next still need right does dates date deadline deadlines your mine all for my the in on do i is are any due got some todo you see me up'.split(' '));
 function r42WorkList(q,line,c){
  if(!R42_WORK.test(q)||R42_NOT_LIST.test(q))return null;const course=courseOfLine(line,c.s);if(!R42_ASK.test(q))return null; // ("tmrw hw", "hw tonight": the engine's day answer; a list is asked for)
  // "geom hw", "bio hw pls", "chem hw due": a course's homework named short opens that homework; a list needs a list word
  if(course&&!R42_LIST_CUE.test(q))return null;
  // "hw due fri", "whats due tmrw": the day's due list stays the engine's (all work due that day, tests too)
  if(/ due /.test(q)&&/ (?:today|tonight|tomorrow|sunday|monday|tuesday|wednesday|thursday|friday|saturday|sun|mon|tue|tues|wed|weds|thu|thur|thurs|fri|sat) /.test(q)&&!/ (?:anything due|anything else due|due dates?) /.test(q))return null;
  if(q.trim().split(' ').some(w=>w.length>=3&&!R42_FILLER.has(w)&&!/^\d+$/.test(w)&&!(course&&r42CourseWord(course,w,c.s))))return null;
  // the line is a title ("homework for wednesday" when an item is called that): that item, not a list
  const core=q.replace(/^ (?:(?:what is|what are|which|show me|show|open|find|any|is there|do i have|what|my|the) )+/,' ').trim();
  if(core.split(' ').length>=2&&open(c.s).some(v=>(' '+v.title.toLowerCase().replace(/[^a-z0-9]+/g,' ')+' ').includes(' '+core+' ')))return null;
  return {course,win:r42Window(q,c.s)};
 }
 function r42WorkAnswer(m,c){
  const now=stamp(c.s.now)||Date.now(),w=m.win,course=m.course,where=course?' in '+(course.shortName||course.name):'';
  let rows=open(c.s).filter(v=>!course||String(v.courseId)===String(course.id));
  // ("homework" means all of it, tests and quizzes too, as the due lists count it)
  const late=rows.filter(v=>v.dueAt!==null&&v.dueAt<now);
  rows=w?
    rows.filter(v=>v.dueAt!==null&&v.dueAt>=w.from&&v.dueAt<w.to):
    course?rows.filter(v=>v.dueAt===null||v.dueAt>=now-7*DAY):rows.filter(v=>v.dueAt!==null&&v.dueAt>=now&&v.dueAt<now+7*DAY);
  rows.sort((a,b)=>(a.dueAt??Infinity)-(b.dueAt??Infinity));
  const span=w?(w.span==='day'?(w.label==='today'?(/ tonight /.test(c.q)?' tonight':' today'):w.label==='tomorrow'?' tomorrow':' on '+w.label):' '+w.label):course?'':' in the next 7 days',
    lateNote=!w&&!course&&late.length?' Also '+late.length+' late.':'';
  if(!rows.length){
    const next=open(c.s).filter(v=>(!course||String(v.courseId)===String(course.id))&&v.dueAt!==null&&v.dueAt>=(w?w.to:now)).sort((a,b)=>a.dueAt-b.dueAt)[0];
    return next?
      c.card('find',[next],{itemId:next.id,...(next.courseId?{courseId:String(next.courseId)}:{})},'Nothing due'+span+where+'. Next: '+r42Name(next,c.s)+'.',{answerKind:'mind'}):
      say(c,'Nothing due'+span+where+'.');
  }
  return r42List(c,rows,course&&!w?'open'+where:'due'+span+where,course&&!w?(course.shortName||course.name)+': what is left':'Due'+span+where,lateNote);
 }
 // what one piece of work got: "what did i get on the collisions lab", "my score on quiz 7a"
 function r42GradeOf(q,line,s){
  if(!/ (?:what did i get|what i got|what grade did i get|what score did i get|my score|my grade|my mark|how did i do|how many points did i get|score|grade|points) (?:on|for) /.test(q)&&!/ did i get on /.test(q))return null;
  const words=q.replace(/^.*? (?:on|for) /,' ').trim().split(' ').filter(w=>w.length>=3&&!/^(?:the|my|this|last|that)$/.test(w));if(!words.length)return null;
  const rows=list(s.grades).filter(g=>!/^course-grade-/.test(String(g.id))&&g.kind!=='course-grade'&&Number.isFinite(Number(g.score??g.value))),
    title=g=>' '+String(g.title||g.name||'').toLowerCase().replace(/[^a-z0-9]+/g,' ')+' ',
    hits=rows.filter(g=>words.every(w=>title(g).includes(' '+w)));
  return hits.length===1?{row:hits[0]}:null;
 }
 function r42GradeAnswer(m,c){
   if(!gradesOn(c.s))return c.card('none',[],{},GRADES_OFF);
   const g=m.row,
     score=Number(g.score??g.value),
     points=Number(outOf(g)??NaN),
     name=String(g.title||g.name||''),
     value=Number.isFinite(points)&&points>0?score+' / '+points+' ('+Math.round(1000*score/points)/10+'%)':String(score);
   return c.card(
     'find',
     [{...g,kind:'grade'}],
     {entryId:String(g.id),itemId:String(g.id),kind:'grade',...(g.courseId?{courseId:String(g.courseId)}:{})},
     name+': '+value+'.',
     {answer:{label:name,value}});
 }
 // which course has the best or the lowest grade
 const R42_MISSED=/ (?:did i (?:forget|miss|skip|not) (?:to )?(?:turn|hand|submit|do)|(?:havent|have not|did not|didnt|not yet|never) (?:turned|handed|submitted|turn|hand|submit) |(?:what|which|anything) (?:did i|have i) (?:not |never )?(?:forget|forgot|forgotten|miss|missed|skip|skipped) |what (?:havent|have not|did not|didnt) i (?:turned|turn|handed|hand|submitted|submit|done|do) )/,R42_MISSED_WORDS=new Set('did i forget forgot forgotten miss missed skip skipped not to turn hand submit do in anything everything something stuff work homework assignments assignment what which have havent didnt never yet turned handed submitted done is are there any yet'.split(' '));
 const R42_RANK=/ (?:lowest|highest|best|worst|top|weakest|strongest|bottom) (?:grade|grades|class|classes|course|courses|subject|score|mark|marks) | (?:which|what) (?:class|course|subject) (?:is|has|am i|do i have|s|have i got) .*(?:best|worst|lowest|highest|weakest|strongest|top|bottom) | (?:doing|do) (?:the )?(?:best|worst|lowest|highest) (?:in|at) /;
 function r42Ranked(s){
   return list(s.courses).map(v=>{
     const g=list(s.grades).find(x=>String(x.id)==='course-grade-'+v.id||x.kind==='course-grade'&&String(x.courseId)===String(v.id)),n=courseGrade(v,s)?.value;
     return typeof n==='number'?{v,n,g}:null;
   }).filter(Boolean).sort((a,b)=>a.n-b.n);
 }
 function r42RankAnswer(m,c){
   if(!gradesOn(c.s))return c.card('none',[],{},GRADES_OFF);
   const all=r42Ranked(c.s);
   if(!all.length)return say(c,'I don’t have any grades to compare yet.');
   const low=/ (?:lowest|worst|weakest|bottom) /.test(c.q),
     pick=low?all[0]:all.at(-1),
     name=pick.v.shortName||pick.v.name,
     item=pick.g?{...pick.g,kind:'course-grade'}:{id:'course-grade-'+pick.v.id,title:pick.v.name,courseId:String(pick.v.id),value:pick.n,kind:'course-grade'};
   return c.card(
     'find',
     [item],
     {entryId:String(item.id),itemId:String(item.id),kind:'grade',courseId:String(pick.v.id)},
     (low?'Lowest':'Highest')+': '+name+', '+pick.n+'%.',
     {answer:{label:(low?'Lowest: ':'Highest: ')+name,value:pick.n+'%'},next:{...GRADES_NEXT}});
 }
 // the tests and quizzes on a day: "what should i study for friday"
 function r42StudyFor(q){const m=/ (?:what|which) (?:should|do|must|have) i (?:need to |have to )?(?:study|prep|prepare|review|revise) (?:for )?(?:on )?(today|tonight|tomorrow|sunday|monday|tuesday|wednesday|thursday|friday|saturday|sun|mon|tue|tues|wed|thu|thur|thurs|fri|sat|this week|next week) /.exec(q);return m?{when:' '+m[1]+' '}:null;}
 function r42StudyAnswer(m,c){
   const w=t2Window(m.when,c.s),
     tests=t2Tests(c.s).filter(v=>v.dueAt!==null&&v.dueAt>=w.from&&v.dueAt<w.to).sort((a,b)=>a.dueAt-b.dueAt),
     span=w.span==='day'?(w.label==='today'||w.label==='tomorrow'?' '+w.label:' on '+w.label):' '+w.label;
   if(tests.length)
     return c.card(
       'find',
       tests.slice(0,3),
       tests.length===1?{itemId:tests[0].id}:{},
       (tests.length===1?'1 test':tests.length+' tests')+span+': '+tests.slice(0,3).map(v=>r42Name(v,c.s)).join(' and ')+'.',
       {answerKind:'mind',listRows:tests,listTitle:'Tests'+span});
   const due=open(c.s).filter(v=>v.dueAt!==null&&v.dueAt>=w.from&&v.dueAt<w.to).sort((a,b)=>a.dueAt-b.dueAt);
   return due.length?r42List(c,due,'due'+span,'Due'+span,' No tests'+span+'.'):say(c,'No tests and nothing due'+span+'.');
 }
 // announcements, all of them or one course's
 function r42Annc(q,line,s){
   if(!/ (?:announcements|anncs|announcments|annoucements) /.test(q)||/ (?:hide|turn|off|setting|settings|module|widget|mark|delete|remove|reply|post|write|how|where|count|new|unread|latest|recent) /.test(q))return null;
   const course=courseOfLine(line,s);
   return q.trim().split(' ').every(w=>/^(?:show|me|open|check|see|read|any|get|my|the|all|course|class|from|in|for|please|announcements?|anncs?|announcments?|annoucements?|are|there|what|is)$/.test(w)||!!course&&r42CourseWord(course,w,s))?
     {course}:
     null;
 }
 function r42AnncAnswer(m,c){
   const now=stamp(c.s.now)||Date.now(),
     all=list(c.s.announcements).filter(v=>!m.course||String(v.courseId)===String(m.course.id)).sort((a,b)=>(stamp(b.postedAt)||0)-(stamp(a.postedAt)||0)),
     recent=all.filter(v=>(stamp(v.postedAt)||0)>=now-30*DAY),
     rows=(recent.length?recent:all).slice(0,8).map(v=>({...v,kind:'announcement'})),
     where=m.course?' in '+(m.course.shortName||m.course.name):'';
   if(!rows.length)return say(c,'No announcements'+where+'.');
   return c.card('find',rows.slice(0,5),rows.length===1?{itemId:String(rows[0].id)}:{},rows.length+' announcement'+(rows.length===1?'':'s')+where+'. Newest: '+rows[0].title+'.',{answerKind:'mind'});
 }

 // one piece of work a yes/no question names ("is the dbq due this week"): its title holds every other word
 const R42_ASKED_STOP=new Set('is are was will be it its the my a an due this next week wk weekend today tonight tomorrow monday tuesday wednesday thursday friday saturday sunday on for by still yet already'.split(' '));
 function r42AskedItem(q,s){
   const words=q.trim().split(' ').filter(w=>w.length>=3&&!R42_ASKED_STOP.has(w));
   if(!words.length)return null;
   const fit=(w,t)=>w===t||w.length>=4&&t.length>=4&&(t.startsWith(w.slice(0,5))||w.startsWith(t.slice(0,5)));
   const hits=open(s).filter(v=>v.dueAt!==null&&words.every(w=>v.title.toLowerCase().split(/[^a-z0-9]+/).some(t=>fit(w,t))));
   return hits.length===1?hits[0]:null;
 }
 // a course, a word for its work and perhaps a day, and no other word: "bio hw", "hw for ap bio", "algebra hw tomorrow", "bio due fri"
 const COURSE_WORK=/ (?:homework|assignments?|work|stuff|tasks?|due) /;
 function courseWork(line,s){
  let q='';try{q=spell(mend(line,s));}catch{return null;}
  if(!COURSE_WORK.test(q)||R42_NOT_LIST.test(q))return null;
  const words=q.trim().split(' ');if(words.length>9)return null;
  const course=courseNamed(line,s);if(!course)return null;
  const named=words.filter(w=>!R42_FILLER.has(w)&&!/^(?:schoolwork|classwork|a|an|of|to|at|pls|plz|please|hey|biscuit)$/.test(w));
  if(!named.length||!named.every(w=>r42CourseWord(course,w,s)))return null;
  const card=(action,items,fields,message,extra={})=>({action,items:list(items).slice(0,3),message,next:{action,fields:fields||{},label:'Open'},...extra});
  return r42WorkAnswer({win:r42Window(q,s),course},{card,s,q,line:String(line)});
 }
 // the engine's repair of a wrong single pick: the days a line names, and that window's due list
 function dueWindow(line,s){try{return r42Window(spell(mend(line,s)),s);}catch{return null;}}
 function dueList(line,s){
   const own=courseWork(line,s);
   if(own)return own;
   const q=spell(mend(line,s)),w=r42Window(q,s);
   if(!w)return null;
   const mk=(action,items,fields,message,extra={})=>({action,items:list(items).slice(0,3),message,next:{action,fields:fields||{},label:'Open'},...extra});
   return r42WorkAnswer({win:w,course:null},{card:mk,s,q,line:String(line)});
 }
 /* "what can you do", "help", "?", "more", "who are you": no sayings to try, but up to four real things to press, this
    student's, now. A row is there only when the reading that answers its press has something to show, so a quiet week, a late
    hour or nothing new leaves its row out. A row is {key, name, sub, say, item, line, pick}: `line` is asked as if it were
    typed, `pick` runs at once, `say` is its part of the spoken sentence. "more" and "what else" bring the next ones. */
 const OFFER_WHO=/^ (?:(?:hey |hi |so )?(?:who|what) (?:are|r) (?:you|u|ya)|who is (?:this|biscuit)|(?:what is )?your name|what are you called) $/;
 const OFFER_MORE=/^ (?:(?:show |show me |any |some )?more(?: stuff| things| options| ideas)?|(?:what|anything|something) (?:else|more) (?:that )?(?:can you|you can|do you|could you) (?:even )?(?:do|help with|help me with)|what other (?:things|stuff) can you do)(?: please| pls)? $/;
 const OFFER_ASK=/^ (?:(?:hey |hi |so |ok |okay )?what (?:all |things |stuff )?(?:can|could|do|will) you (?:even |actually )?(?:do|help with|help me with)(?: for me| here| now)?|what are you (?:even )?for|what can i (?:ask|type|say|use)(?: you| here| to you| you for| this for)?|how (?:do|does) (?:you|this|it) work|how do i use (?:you|this|it)|(?:show |show me |list |what are |see )?(?:all )?(?:your |the )?commands|what commands(?: do you have| are there)?|help|menu|ideas|any ideas|suggestions)(?: please| pls| biscuit)? $/;
 const OFFER_SAID=/ (?:what are you (?:even )?for|(?:your|ur) commands|what commands|you are commands|what do you even do) /;
 function offerAsked(line){
   const raw=String(line||'').trim().replace(/^((?:hey |hi |so )?what (?:else |other things )?can (?:you|u) (?:even )?do) (?:besides|other than|apart from|aside from|except|beyond|than)\b.*$/i,'$1');
   if(/^[?¿？]+$/.test(raw))return 'ask';
   if(!raw||raw.length>48)return '';
   const q=spell(raw);
   return OFFER_WHO.test(q)?'who':OFFER_MORE.test(q)?'more':OFFER_ASK.test(q)||OFFER_SAID.test(q)?'ask':'';
 }
 const switchedOn=(s,id)=>!Array.isArray(s?.features)||!s.features.some(v=>v&&v.id===id&&v.on===false);
 function offers(s){
  const now=stamp(s.now)||Date.now(),
    cal=local(s),
    out=[],
    all=open(s),
    ahead=all.filter(v=>v.dueAt!==null&&v.dueAt>=now).sort((a,b)=>a.dueAt-b.dueAt),
    things=n=>n+(n===1?' thing':' things');
  if(!cal)return out;
  const today=cal(now).day,within=line=>{const w=dueWindow(line,s);return w?ahead.filter(v=>v.dueAt>=w.from&&v.dueAt<w.to):[];},plannable=switchedOn(s,'planner');
  const next=ahead.find(v=>!v.own&&v.courseId!=null);
  if(next)out.push({key:'next',name:next.title,say:'open '+next.title,item:next,pick:{intent:'open',fields:{itemId:next.id,courseId:String(next.courseId)}}});
  // the soonest of today, this week and next week that shows more than the row above
  for(const [line,name] of [['what is due today','Due today'],['what is due this week','Due this week'],['what is due next week','Due next week']]){
    const rows=within(line);
    if(rows.length>1||rows.length===1&&rows[0].id!==next?.id){out.push({key:'due',name,say:'show what is '+name.toLowerCase(),sub:things(rows.length),line});break;}
  }
  if(plannable){
    const tonight=cal(now).minute>=900?'tonight':'today';
    for(const [word,day] of [[tonight,today],['tomorrow',addDays(today,1)]]){
      let plan=null;
      try{plan=load('ReserveBiscuitPlanner','./biscuit-planner.js')?.build(s,{local:true,line:'plan '+word,date:day});}catch{plan=null;}
      const work=list(plan?.blocks).filter(v=>v.kind!=='break');
      if(!work.length)continue;
   const from=clockText(work[0].start,s),to=clockText(work.at(-1).end,s);
   out.push({key:'plan',name:'Plan '+word,say:'plan '+word,sub:(from.slice(-2)===to.slice(-2)?from.slice(0,-3):from)+' – '+to,line:'plan '+word});
   break;
  }}
  const P=load('ReserveBiscuitPlaces','./biscuit-places.js'),fresh=P?.fresh?.(s);
  if(fresh?.count)out.push({key:'news',name:'What’s new',say:'show what is new',sub:fresh.said,pick:{intent:'navigate',fields:{tab:'whats-new'}}});
  else{
    const unread=list(s.announcements).filter(v=>v.unread===true);
    if(unread.length)
      out.push({
        key:'news',
        name:unread.length===1?'New announcement':'New announcements',
        say:'show the new announcement'+(unread.length===1?'':'s'),
        sub:unread.length===1?String(unread[0].title||'').trim():String(unread.length),
        line:'new announcements'
      });
  }
  // what slipped this past week, as a plan to catch up; work older than that waits until it is asked for
  const slipped=all.filter(v=>!v.own&&v.dueAt!==null&&v.dueAt<now&&v.dueAt>=now-7*DAY).sort((a,b)=>b.dueAt-a.dueAt);
  const fits=fields=>{try{return list(load('ReserveBiscuitPlanner','./biscuit-planner.js')?.build(s,{local:true,...fields})?.blocks).some(v=>v.kind!=='break');}catch{return false;}};
  if(slipped.length&&plannable&&fits({line:'plan catch up catch up'}))
    out.push({key:'late',name:'Catch up',say:'help you catch up',sub:slipped[0].title+(slipped.length>1?' and '+(slipped.length-1)+' more':''),line:'plan catch up'});
  const tests=t2Tests(s).filter(v=>v.dueAt!==null&&v.dueAt>=now&&v.dueAt<now+14*DAY).sort((a,b)=>a.dueAt-b.dueAt);
  if(tests.length&&(tests.length>1||String(tests[0].id)!==next?.id))
    out.push({
      key:'test',
      name:tests.length>1?'Tests coming up':'Next test',
      say:'show your next test'+(tests.length>1?'s':''),
      sub:tests[0].title+', '+t2When(tests[0],s).replace(/ at .*$/,'').replace(tests[0].dueAt<now+6*DAY?/, [A-Z][a-z]+ \d+$/:/$^/,''),
      line:'next test'
    });
  const letters=list(s.messages).filter(v=>v.workflowState==='unread'||v.unread===true).length;
  if(letters&&switchedOn(s,'course-hub'))out.push({key:'messages',name:'Messages',say:'open your messages',sub:letters+' unread',pick:{intent:'navigate',fields:{tab:'messages'}}});
  if(gradesOn(s)&&switchedOn(s,'grades')&&r42Ranked(s).length)out.push({key:'grades',name:'Your grades',say:'show your grades',pick:{intent:'navigate',fields:{tab:'grades'}}});
  if(plannable&&!s.focus?.running&&!(Number(s.focus?.endsAt)>now))
    out.push({
      key:'focus',
      name:'Focus for 25 min',
      say:'start 25 minutes of focus',
      ...(next?{sub:next.title}:{}),
      pick:{intent:'focus',fields:{operation:'start',mode:'focus',minutes:25,cycles:1,breakMinutes:0,...(next?{itemId:next.id,courseId:String(next.courseId)}:{})}}
    });
  if(plannable&&out.length<4)out.push({key:'planner',name:'Your planner',say:'open your planner',pick:{intent:'navigate',fields:{tab:'planner'}}});
  return out;
 }
 // the first four, or the ones after them; `quiet`: what is true of the days ahead when nothing is due in them
 function offerPage(s,more=false){
   const now=stamp(s.now)||Date.now(),
     rows=offers(s),
     rest=rows.length>5?rows.slice(4,9):[],
     page=more&&rest.length?rest:rows.slice(0,rest.length?4:5),
     first=open(s).filter(v=>v.dueAt!==null&&v.dueAt>=now).sort((a,b)=>a.dueAt-b.dueAt)[0];
   return {rows:page,second:page===rest,more:page!==rest&&rest.length>0,quiet:!first||first.dueAt>=now+7*DAY?'Nothing is due this week.':''};
 }
 // a card of these pages, ready to hand back as the engine's own answer
 const asEngine=(card,reason)=>({...card,route:'local',routing:{route:'local',score:.95,reason},understanding:{step:'understanding',reason}});
 // a day said alone is what is due then: "today", "friday", "this week", "the weekend"; with "due" too where the day needs reading here
 const DAY_WORD='(?:sun|sunday|mon|monday|tue|tues|tuesday|wed|weds|wednesday|thu|thur|thurs|thursday|fri|friday|sat|saturday)';
 const BARE_DAY=new RegExp('^ (?:(?:for |on )?(?:today|tonight|tomorrow|(?:this |next )?'+DAY_WORD+'|(?:this|next) (?:week|wk)|(?:this |the )?(?:weekend|wknd))|(?:what is )?due (?:on )?(?:next '+DAY_WORD+'|(?:this |the |on the )?(?:weekend|wknd))) $');
 function dayCard(line,s){
  const raw=String(line||'').trim();
  if(!raw||raw.length>32)return null;
  const q=spell(mend(raw,s)).replace(/ (?:tdy|2day|todays?) /g,' today ').replace(/ wknd /g,' weekend ');
  if(!BARE_DAY.test(q))return null;
  // (an item or a page called by the day's name alone is still that item)
  const said=q.trim();if(open(s).some(v=>v.title.toLowerCase()===said))return null;const win=r42Window(q,s);if(!win)return null;
  const card=(action,items,fields,message,extra={})=>({action,items:list(items).slice(0,3),message,next:{action,fields:fields||{},label:'Open'},...extra});
  const out=r42WorkAnswer({win,course:null},{card,s,q,line:raw});
  if(/^ tomorrow $/.test(q)&&!list(out.listRows).length&&!/^\d/.test(out.message))return null;
  return asEngine(out,'mind:day');
 }
 /* A grade asked for: "bio grade", "what did i get on the lab", "did i get any grades back". One reader for all of them, before the
    search gets to guess. Every word has to be explained (a word for a grade, a course, a kind of work, a word of a title, or filler),
    so "grade 10 reading list", "what grade do i need" and "grade my essay" stay with whoever knows them. The numbers are read from
    the student's own record by id, never from a search result, whose `score` is only how well it fitted. */
 const GRADE_SAID=/ (?:grades?|scores?|marks?|averages?|avg|percent|percentage|results?) /,GRADED_SAID=/ (?:graded|scored|marked) | (?:did|has|have) (?:\w+ ){1,4}(?:grade|mark|score) (?:my|the|our|any|anything) /,
  GOT_SAID=/ (?:whatd|what did|what have|what|how many points did|how much did) i (?:get|got|score|make|earn) | i (?:get|got|score|scored) (?:on|for) | how(?: did|d) i do | how (?:did|was) (?:\w+ ){1,6}go $| how am i doing (?:in|at) | did i (?:pass|fail|ace|bomb) /,
  BACK_SAID=/ (?:did|have|has) (?:i|we) (?:get|got|gotten) (?:\w+ ){1,7}back | got (?:\w+ ){1,6}back | (?:\w+ ){1,3}(?:grades?|scores?) back (?:yet )?$/,
  GRADE_NOT=/ (?:grade|grades|score|mark) \d+ | \d+(?:st|nd|rd|th) grade | (?:it|that|this|these|those|them|comments?|feedback|remarks|rubric|notes?) | grades? (?:impact|calculator|alerts?) |^ (?:show|hide|enable|disable|turn on|turn off) recent (?:grades|scores) | recent (?:grades|scores) (?:back |again )?(?:on|off|true|false) | (?:get|bring|keep|pull|push|move|make|turn) .* (?:up|down|higher|better)(?: again)? $|^ (?:please |can you |could you |pls )*(?:grade|mark|score) (?:my|this|the|me|a|an) /,
  GRADE_FILL=/^(?:what|whatd|how|howd|did|do|does|doing|i|we|me|my|our|the|a|an|is|are|am|was|were|been|be|has|have|had|get|got|gotten|make|earn|on|in|for|at|of|to|its|all|so|far|yet|back|now|right|current|currently|overall|total|class|course|classes|courses|please|hey|biscuit|can|you|show|see|check|open|view|find|know|just|really|go|goes|went|pass|fail|ace|bomb|many|much|points|grade|grades|graded|score|scores|scored|mark|marks|marked|average|averages|avg|percent|percentage|result|results|and|today|posted|recently|teacher|mr|mrs|ms|dr|miss|who|there|any|some|anything|something|anyone|anybody|everything|thing|things|stuff|work|homework|assignment|assignments|last|latest|newest|recent|new|most|up|or|not|still|already|finally)$/,
  GRADE_NEW=/ (?:last|latest|newest|new|recent|recently|most recent) /,GRADE_ANY=/ (?:any|some|anything|something|everything|grades|scores|results|marks|stuff|things) /;
 const GRADE_ALL=/^ (?:(?:please|hey|biscuit|can|could|i|want|to|you|me|just|now|so|let|give|tell|check|see|view|look|at|open|show|list|what|how|whats|hows|are|r|is|do|all|of|the|current|overall) )*(?:my|our) (?:current |overall |class |course |school )*grades?(?: (?:looking|doing|now|right now|please|so far|like|in all my classes|in my classes|for all my classes|overall|today|look|look like))* $|^ (?:grades?|all grades|current grades|grades please|what grades do i have|what are (?:the )?grades)(?: please)? $/;
 const number=v=>v===null||v===undefined||v===''||typeof v==='boolean'||!Number.isFinite(Number(v))?null:Math.round(Number(v)*100)/100;
 // a row that is a whole class's grade, however it was kept: by its id, its kind, a current percent, or the class's name and "grade"
 function isClassGrade(g,s){
   if(/^course-grade-/.test(String(g?.id??''))||g?.kind==='course-grade'||number(g?.currentScore)!==null||number(g?.currentPercent)!==null)return true;
   const t=String(g?.title||g?.name||'').trim().toLowerCase();
   return / grade$/.test(t)&&
     list(s.courses).some(v=>String(v.id)===String(g.courseId??'')&&[v.name,v.shortName,v.nickname].filter(Boolean).some(n=>t===String(n).trim().toLowerCase()+' grade'));
 }
 const classGrades=s=>[...list(s.grades),...list(s.courseGrades).map(g=>({...g,kind:'course-grade'}))].filter(g=>isClassGrade(g,s));
 function courseGrade(course,s){
   const id=String(course.id),
     g=classGrades(s).find(x=>String(x.id)==='course-grade-'+id||String(x.courseId??'')===id),
     n=number(g?.value)??number(g?.currentScore)??number(g?.currentPercent)??number(g?.score)??number(course.currentPercent)??number(course.score),
     mark=[course.grade,g?.letter].find(v=>typeof v==='string'&&/^[A-F][+\-\u2212]?$/i.test(v.trim())),
     letter=mark?mark.trim().toUpperCase():'';
   return n===null&&!letter?null:{id:String(g?.id||'course-grade-'+id),title:course.name,courseId:id,value:n??letter,kind:'course-grade'};
 }
 // the work a grade belongs to: by its own id, the work it names, or the same title in the same class
 const gradeOf=(g,s)=>{
   const works=[...list(s.assignments),...list(s.workItems)],
     ids=[g.itemId,g.assignmentId,String(g.id).replace(/^grade-/,'')].filter(v=>v!==undefined&&v!==null&&v!=='').map(String),
     t=String(g.title||g.name||'').trim().toLowerCase();
   return String((works.find(v=>ids.includes(String(v?.id)))||
     works.find(v=>t&&String(v?.title||v?.name||'').trim().toLowerCase()===t&&(!g.courseId||String(v.courseId??'')===String(g.courseId))))?.id??
     ids[ids.length-1]);
 };
 // (what it is out of: "possible" when it is given, for "points" beside it is what was earned)
 const outOf=g=>number(g?.pointsPossible)??number(g?.possible)??number(g?.points),
   earned=g=>number(g?.score)??number(g?.value)??(number(g?.pointsPossible)??number(g?.possible)!==null?number(g?.points):null);
 const percent=g=>typeof g.value==='number'?g.value+'%':String(g.value);
 // every answer about grades opens Grades when it is pressed; nothing of the student's changes
 const GRADES_NEXT={action:'navigate',fields:{tab:'grades'},label:'Open grades'};
 // everything the student handed in or has to: with its own score when it has one
 function gradedWork(s){
  const out=new Map(),own=new Map();for(const g of list(s.grades))if(!isClassGrade(g,s))own.set(gradeOf(g,s),g);
  for(const v of [...list(s.assignments),...list(s.workItems)]){
    const id=String(v?.id??'');
    if(!id||out.has(id)||v.personal===true)continue;
    const g=own.get(id);
    out.set(id,{
      id,
      own:g?String(g.id):'',
      title:String(v.title||v.name||''),
      courseId:String(v.courseId??''),
      score:earned(g)??number(v.score),
      points:outOf(g)??number(v.pointsPossible)??number(v.points),
      word:typeof v.grade==='string'&&!/\d/.test(v.grade)?v.grade.trim():'',
      at:stamp(v.gradedAt)??stamp(v.updatedAt)??stamp(v.dueAt)??0,
      due:stamp(v.dueAt),
      raw:v
    });
    own.delete(id);
  }
  for(const [id,g] of own)
    out.set(id,{
      id,
      own:String(g.id),
      title:String(g.title||g.name||''),
      courseId:String(g.courseId??''),
      score:earned(g),
      points:outOf(g),
      word:'',
      at:stamp(g.gradedAt)??stamp(g.at)??0,
      due:null,
      raw:g,
      only:true
    });
  return [...out.values()].filter(v=>v.title);
 }
 const scoreSaid=v=>v.score!==null?(v.points>0?v.score+' / '+v.points:String(v.score)):v.word?v.word.charAt(0).toUpperCase()+v.word.slice(1):'',
   scored=v=>!!scoreSaid(v)&&String(v.raw.state||'')!=='excused';
 const GRADE_KIND={quiz:/\b(?:quiz|test|exam)/i,test:/\b(?:test|exam|midterm|final|quiz)/i,essay:/\b(?:essay|paper|dbq|draft)\b/i};
 function gradeAsk(line,s){
  const raw=String(line||'').trim();if(!raw||raw.length>110||/["\u201c\u201d:;]/.test(raw)&&!/\?$/.test(raw))return null;
  const q=spell(mend(raw.replace(/([^\d\s])\s*%/g,'$1 percent '),s)).replace(/ howd /g,' how did ').replace(/^ (?:(?:is|do i have|have i got) )?(?:my |an? [abcdf] in )?(.+?) (?:is )?still (?:an? )?[abcdf](?: plus| minus)?(?: in it)? $/,' $1 grade ').replace(/^ (.+?) how much(?: did i get)? $/,' $1 score ').replace(
    / how bad(?:ly)? (?:was|is|were) /g,
    ' what did i get on ').replace(
    / how bad(?:ly)? did /g,
    ' how did ').replace(
    / did i do (?:ok|okay|well|good|bad|badly|fine|alright|any good) (?:on|in) /g,
    ' how did i do on ').replace(
    /^ (?:(?:so|ok|wait|but) )*(?:am i|are we) (?:still |even )?(?:passing|failing|doing (?:ok|okay|well|good|bad|badly|fine|alright)) (?:in )?(?!all |any|every|my |at |right |now )(.+) $/,
    ' $1 grade ').replace(
    /^ (?:do i have|have i got|am i getting|did i get) (?:an? )?[abcdf](?: plus| minus)? in (.+) $/,
    ' $1 grade ').replace(
    / out of (?:\d+|ten|twenty|fifty|a hundred|one hundred|what|how many|how much|total) /g,
    ' '),
    got=GOT_SAID.test(q),
    back=BACK_SAID.test(q),
    graded=GRADED_SAID.test(q),
    top=/^ (?:(?:what|whats|is|was|my|the|did i get) )*(highest|best|top|lowest|worst) (?:(?:score|grade|mark) )?(?:(?:i|have|has|got|get|gotten|ever|so far) )*(?:(?:on|in|for|of) )?(?:(?:a|any|my|the|all) )*(quiz|test|exam|essay|lab|project)(?:zes|s)?(?: (?:score|grade|so far|ever))* $/.exec(q);
  if(top){
    const kind=kindOf(top[2]),
      low=/^(?:l|w)/.test(top[1]),
      rows=gradedWork(s).filter(v=>v.score!==null&&v.points>0&&(isKind(v.raw,kind)||(GRADE_KIND[kind[2]]||kind[1]).test(v.title))).sort((a,b)=>
        (low?1:-1)*(a.score/a.points-b.score/b.points));
    if(rows.length)return {q,kind,got:true,back:false,graded:false,course:null,what:'work',rows:rows.slice(0,1)};
  }
  if(!got&&!back&&!graded&&!GRADE_SAID.test(q)||GRADE_NOT.test(q))return null;
  // (the whole list: "my grades", "what are my grades", "show my grades". "show grades" alone is the switch)
  if(GRADE_ALL.test(q))return {q,what:'all'};
  const words=q.trim().split(' ');if(words.length>14)return null;
  const teachers=v=>[v.teacher,...list(v.teachers).map(t=>typeof t==='string'?t:t?.name)].filter(Boolean).join(' ').toLowerCase().split(/[^a-z]+/).filter(w=>w.length>2),
    core=words.filter(w=>!GRADE_FILL.test(w));
  // (a teacher's own name is that teacher's class, before it is a word for another: "did castellano grade my work")
  const byTeacher=list(s.courses).filter(v=>
    core.some(w=>
      w.length>3&&teachers(v).includes(w)&&!list(s.courses).some(c=>[c.name,c.shortName,c.nickname].filter(Boolean).join(' ').toLowerCase().split(/[^a-z]+/).includes(w))));
  let course=byTeacher.length===1?byTeacher[0]:core.length||/ (?:in|for) /.test(q)?courseNamed(raw,s)||courseNamed(q,s):null,
    rest=core.filter(w=>!(course&&(r42CourseWord(course,w,s)||byTeacher.length===1&&teachers(course).includes(w))));
  if(!course){
    const taught=list(s.courses).filter(v=>rest.some(w=>teachers(v).includes(w)));
    if(taught.length===1){course=taught[0];rest=rest.filter(w=>!teachers(course).includes(w));}
  }
  // (which of the two classes is asked by the older reader)
  if(course&&twinCourses(raw,course,s).length)return null;
  const kind=kindOf(rest.join(' ')),
    all=gradedWork(s),
    fit=(w,t)=>w===t||w.length>=4&&t.length>=4&&(t.startsWith(w)||w.startsWith(t)),
    has=(v,w)=>v.title.toLowerCase().split(/[^a-z0-9]+/).some(t=>fit(w,t)),
    here=v=>!course||v.courseId===String(course.id),
   ofKind=v=>!kind||isKind(v.raw,kind)||(GRADE_KIND[kind[2]]||kind[1]).test(v.title),kindly=w=>!!kind&&kind[0].test(' '+w+' ')||/^(?:report|unit|chapter)$/.test(w)&&!!kind;
  const own=rest.filter(w=>!kindly(w)),ask={q,course,kind,got,back,graded};
  // (words of a title: that work; a course's words too when they are the title's own, "art project")
  if(own.length){
    let hits=all.filter(v=>here(v)&&own.every(w=>has(v,w)));
    if(!hits.length)hits=all.filter(v=>core.filter(w=>!kindly(w)).every(w=>has(v,w)));
    if(!hits.length)return null;
    const near=hits.filter(ofKind);
    return {...ask,what:'work',rows:near.length?near:hits};
  }
  const titled=core.length>1&&course?all.filter(v=>core.every(w=>has(v,w))):[];if(titled.length===1)return {...ask,what:'work',rows:titled};
  if(kind&&(rest.length||core.length))return {...ask,what:'kind',rows:all.filter(v=>here(v)&&ofKind(v))};
  const some=GRADE_ANY.test(q),fresh=GRADE_NEW.test(q),thing=/ (?:work|homework|assignments?|stuff|things?|anything|something|everything) /.test(q);
  if(course)return fresh||back||graded||thing&&!/ (?:class|course) /.test(q)?{...ask,what:'newest',one:!some&&!graded&&!back,rows:all.filter(here)}:{...ask,what:'course'};
  if(core.length)return null;
  if(fresh||back||graded||/^ (?:whatd|what did) i (?:get|got) (?:back )?$/.test(q))return {...ask,what:'newest',one:/ (?:last|latest|newest|recent) (?:grade|score|mark|assignment|homework) /.test(q),rows:all};
  return / (?:my|the) (?:\w+ )?(?:average|avg) |^ (?:average|avg) $/.test(q)?{...ask,what:'all'}:null;
 }
 const gradeId=v=>v.own||'grade-'+v.id,
   gradeItem=v=>
     ({id:gradeId(v),title:v.title,courseId:v.courseId,value:v.score??v.word,...(v.score!==null?{score:v.score}:{}),...(v.points>0?{points:v.points}:{}),kind:'grade'});
 function newGradesCard(s,course,news){
   return gradesOn(s)&&gradedWork(s).some(scored)?
     gradeCard('',s,{
       ask:{what:'newest',q:' new grades ',course:course||null,rows:gradedWork(s).filter(v=>!course||v.courseId===String(course.id))},
       news:list(news).filter(v=>v?.kind==='graded').map(v=>String(v.ref))
     }):
     null;
 }
 function gradeCard(line,s,tools={}){
  const ask=tools.ask||gradeAsk(line,s);
  if(!ask)return null;
  const {rows=[],course}=ask,name=v=>v.shortName||v.nickname||v.name,where=course?' in '+name(course):'',shown=gradesOn(s),byNew=(a,b)=>b.at-a.at,
   card=(action,items,fields,message,extra={})=>
     ({
       action,
       items:list(items),
       message,
       next:fields===null?{...GRADES_NEXT,...(course?{fields:{tab:'grades',courseId:String(course.id)}}:{})}:{action,fields:fields||{},label:'Open'},
       ...extra
     }),
   out=(c,why='grade')=>asEngine(c,'mind:'+why),
   // (hidden: pressing it shows them, and the same line is asked again)
   hidden=()=>out({...card('none',[],{},GRADES_OFF),next:{action:'setting',fields:{key:'showGrades',value:true},label:'Show grades'}});
  // (pressed, a grade opens its course's Grades)
  const doorTo=(id,courseId)=>list(s.grades).some(g=>String(g.id)===id)?{entryId:id,itemId:id,kind:'grade',...(courseId?{courseId}:{})}:null;
  const courseCard=()=>{
    const g=courseGrade(course,s);
    return g?out(card('find',[g],doorTo(g.id,g.courseId),name(course)+' grade: '+percent(g)+'.',{answer:{label:name(course)+' grade',value:percent(g)}})):null;
  },rowsScored=id=>gradedWork(s).filter(v=>(!id||v.courseId===id)&&scored(v)).sort(byNew),scoresHere=()=>{
    const own=rowsScored(String(course.id));
    if(!own.length)return null;
    const c=scoreCard(own,3);
    return out({...c,message:'No class grade in '+name(course)+' yet. '+c.message,note:'No class grade yet'});
  };
  if(ask.what==='course')return !shown?hidden():courseCard()||scoresHere()||out(card('chat',[],{},'No grade in '+name(course)+' yet.'));
  if(ask.what==='all'){
    if(!shown)return hidden();
    const all=list(s.courses).map(v=>({v,g:courseGrade(v,s)})).filter(x=>x.g),work=all.length?[]:rowsScored();
    if(work.length)
      return out(card(
        'navigate',
        work.slice(0,5).map(gradeItem),
        {tab:'grades'},
        'No class grades yet. The newest scores: '+work.slice(0,5).map(v=>v.title+' '+scoreSaid(v)).join(', ')+'.',
        {listTitle:'Newest grades',listNote:'No class grades yet'}));
    return out(card('navigate',[],{tab:'grades'},all.length?'Your grades: '+all.slice(0,8).map(x=>name(x.v)+' '+percent(x.g)).join(', ')+'.':'No grades yet.'));
  }
  const done=rows.filter(scored).sort(byNew),waiting=rows.filter(v=>!scored(v)&&!v.only&&(isTurnedIn(v.raw)||isGraded(v.raw))).sort((a,b)=>(b.due??0)-(a.due??0));
  if(ask.what==='newest'){
   const fresh=list(tools.news).map(id=>done.find(v=>v.id===String(id))).filter(Boolean),pick=fresh.length?fresh:done;if(!shown)return hidden();
   if(!pick.length&&course&&courseCard())return courseCard();
   if(!pick.length)return out(card('chat',[],{},'Nothing'+where+' is graded yet.'));
   if(ask.one&&!fresh.length)return out(scoreCard(pick,1));
   const top=pick.slice(0,5),door=!course&&tools.door!==false;
   return out(card(
     door?'navigate':'find',
     top.map(gradeItem),
     door?{tab:'whats-new'}:doorTo(gradeId(top[0]),top[0].courseId),
     (fresh.length?fresh.length+' new grade'+(fresh.length>1?'s':''):door&&(ask.back||ask.graded||GRADE_NEW.test(ask.q))?'No new grades'+where+'. The last ones':'Newest grades'+where)+
       ': '+
       top.map(v=>v.title+' '+scoreSaid(v)).join(', ')+
       '.',
     {listTitle:fresh.length?fresh.length+' new grade'+(fresh.length>1?'s':''):'Newest grades',listNote:!fresh.length&&door?'None new since you last looked':''}));
  }
  // one piece of work, or the newest of a kind
  const open=rows.filter(v=>!scored(v)&&!waiting.includes(v)&&!v.only).sort((a,b)=>(a.due??Infinity)-(b.due??Infinity)),
    asksDone=(ask.graded||ask.back)&&!ask.got&&waiting.length&&(!done.length||(waiting[0].due??0)>(done[0].due??done[0].at));
  if(done.length&&!asksDone)return shown?out(scoreCard(done,ask.what==='kind'?4:3)):hidden();
  // ("is the physics lab graded", several of them, no scores to read: the list that tells them apart)
  if(ask.graded&&rows.length>1&&!done.length&&rows.some(x=>isGraded(x.raw))||ask.graded&&ask.kind&&!done.length&&!rows.some(x=>isKind(x.raw,ask.kind)))return null;
  const v=waiting[0]||open[0];
  if(!shown&&(v&&isGraded(v.raw)||rows.some(x=>isGraded(x.raw))))return ask.graded?null:hidden();
  if(!v)return ask.what==='kind'?out(card('chat',[],{},'No '+kindWords(ask.kind,1)+where+' is graded yet.')):null;
  const at=stamp(v.raw.dueAt),
    free=String(v.raw.state||'')==='excused',
    state=waiting.includes(v)?' is turned in.':at!==null?(at<(stamp(s.now)||Date.now())?' ':' is ')+dueWord(v.raw,s)+'.':' has no due date.';
  if(!free&&isGraded(v.raw))return ask.graded?null:out(card('open',[v.raw],{itemId:v.id},v.title+' is graded, with no score to show.',{answer:{label:v.title,value:'Graded'}}));
  return out(card('open',[v.raw],{itemId:v.id},free?v.title+' is excused. It does not count.':'Not graded yet. '+v.title+state,{answer:{label:'Score',value:free?'Excused':'Not graded yet'}}));
  function scoreCard(list0,most){
    const v=list0[0],said=scoreSaid(v),part=v.score!==null&&v.points>0?' ('+Math.round(1000*v.score/v.points)/10+'%)':'';
    return card(
      'find',
      list0.slice(0,most).map(x=>({...gradeItem(x),subtitle:String(list(s.courses).find(c=>String(c.id)===x.courseId)?.name||'')})),
      doorTo(gradeId(v),v.courseId),
      v.title+': '+said+part+'.',
      {answer:{label:v.title,value:said+part}});
  }
 }
 /* A page nobody named, or a file with none of the line's words in it: a guess at a line he does not know ("open reminders" was the
    calendar, "quiet hours" a rubric). He says that he does not know it. */
 const TAB_SAID={messages:/ (?:inbox|e ?mails?|messages?|msgs?|dms?|chats?|conversations?|unread|mail|repl(?:y|ies)|texts?|contact|write|teachers?) /,
   calendar:/ (?:calendar|cal|calender|calandar|month|monthly|dates?|week|weekly|schedule|agenda|planner|events?|days?|due) /,
   materials:/ (?:files?|materials?|documents?|docs?|pdfs?|slides?|slideshows?|handouts?|readings?|modules?|pages?|syllabus|syllabi|resources?|notes?|units?|library|powerpoints?|ppts?|textbooks?|books?|links?|stuff|things|videos?|recordings?) /,
   assignments:/ (?:assignments?|homework|work|todos?|to dos?|to do|due|tasks?|classwork|things?|stuff|everything|list|missing|late|overdue|submissions?|upcoming|projects?|essays?|labs?) /,
   impact:/ (?:impact|if|need|needed|final|finals|calculate|calculator|weigh|weights?|weighted|worth|raise|change|hurts?|help|counts?|matters?|drop|bring|simulate|predict|projected|scores?|grades?|average|percent|pass|fail|gpa|get) /,
   grades:/ (?:grades?|marks?|scores?|gpa|averages?|percent|percentage|report|points|doing|standing|transcript|progress|results?|class|classes) /,
   planner:/ (?:plan|plans|planner|planning|planned|schedule|week|days?|time|calendar|agenda|study|organi[sz]e|blocks?|tasks?|to do) /,
   review:/ (?:review|recap|flash ?cards?|cards?|decks?|study|studying|practi[cs]e|revise|revision|memori[sz]e|quiz) /,
   'focus-room':/ (?:focus|study|studying|room|quiet|concentrate|work|space|place|rain|fire|library|cafe|sounds?|music) /},
  FILE_SAID=/ (?:files?|materials?|documents?|docs?|pdfs?|slides?|slideshows?|handouts?|readings?|modules?|pages?|syllabus|resources?|notes?|units?|powerpoints?|ppts?|textbooks?|books?|links?|videos?|recordings?|guides?|sheets?|packets?|rubrics?|posts?|announcements?|instructions|directions|info|information) /;
 // A question about what is learned, not about the student's own things ("solve 2x+3=7", "who was napoleon", "capital of france",
 // "spell necessary"): said as a question, which his AI may answer. Only for what he did not know himself.
 const P_ASKAI=/^(?:\?+\s*|(?:(?:please|pls|can you|could you|just|go) )*ask (?:the |my |your )?(?:ai|chat ?gpt|gpt|claude|gemini|copilot)\b[\s,:]*(?:about |if |to )?)(?=\S)/i,
  P_WORLD=/^(?:who|what|when|where|why|which|how|define|explain|is|are|was|were|does|did|can) \S/i,
  P_OWN_WORDS=/ (?:i|my|our|me|us|we|this|that|it|you|your|these|those|practice|quiz|test|exam|outline|summary|summarize|flashcards?|flash cards?|cards|notes|rubric|feedback|essay|homework|assignments?|teachers?|due|grades?|class|page|canvas|biscuit) /;
 // a plain question for the AI: in the student's own words, with nothing of theirs beside it
 function plainAsk(text){const handoff={contextIds:[],sources:[],kind:'ask',kinds:[],mode:'ask',wishes:text,prompt:text,course:'',item:'',itemId:'',courseId:''};
  return {
    action:'ai',
    items:[],
    message:'Your AI can help. You\u2019ll see what it gets first.',
    next:{action:'ai',fields:{text,handoff},label:'Ask AI'},
    handoff,
    route:'ai',
    routing:{route:'ai',score:.9,reason:'concept-question'}
  };}
 function studyAsk(out,line,s){
  const asked=String(line||'').trim().replace(/\s+/g,' ').replace(/[?.!\s]+$/,''),rest=asked.replace(P_ASKAI,'');
  // ("ask ai what mitosis is" and "ask chatgpt who wrote hamlet" are that question; "who won the world cup" is none of World Literature)
  if(out&&
    (s.ai!==false||rest===asked)&&
    rest.length<=160&&
    !P_OWN_WORDS.test(' '+rest.toLowerCase().replace(/[^a-z0-9]+/g,' ')+' ')&&
    (rest!==asked?P_WORLD.test(rest):out.route!=='ai'&&/^who (?:won|wrote|invented|discovered|painted|founded|composed|killed|signed) \S/i.test(asked))
   &&!heldTitle(rest,s))return s.ai===false?{line:'explain '+rest}:{card:plainAsk(rest)};
  // ("theme of hamlet": the book's, not the page's)
  if(out&&s.ai!==false&&(out.next?.action||out.action)==='none'&&/^(?:what(?:'?s| is| are|re)? )?(?:the )?(?:main )?themes? (?:of|in) (?!(?:canvas|this|the|my|home|page)\b(?! \S+ \S))\S/i.test(asked))
    return {card:plainAsk(asked)};
  // ("ask ai what is due tomorrow": that he knows himself)
  if(rest!==asked&&/^(?:what|whats|when|whens|which|how (?:many|much)|do i|am i|is there|are there) .*\b(?:due|homework|hw|assignments?|late|missing)\b/i.test(rest)&&(out?.route==='ai'||/can.t write or explain|not write or explain/.test(String(out?.message||''))))
    return {line:rest};
  if(!out||
    s.ai===false||
    out.requests||
    (out.next?.action||out.action)!=='none'||
    list(out.items).length||
    out.ui||
    out.ask||
    out.clarify||
    !/^I (?:didn.t catch|don.t know|am not sure about) that/.test(String(out.message||'')))
    return null;
  const t=String(line||'').replace(/[\u2018\u2019]/g,"'").trim().replace(/[?.!\s]+$/,''),q=spell(t);let m;
  if(t.length>120||/ (?:my|class|classes|school|teachers?|homework|assignments?|due|grades?|today|tonight|tomorrow|absent|biscuit|canvas|you|your|tests?|quiz|quizzes|exams?|midterms?|finals?|worksheets?|packets?|labs?|essays?|projects?|problems?|questions?|numbers?|pages?|chapters?|ps[ea]ts?) /.test(q))return null;
  if((m=/^(?:(?:please|pls|can you|could you|help me) )*((?:solve|simplify|factor(?:ise|ize)?|expand|graph|differentiate|integrate|derive|prove|convert|balance) .*\S)$/i.exec(t)))return {line:'how do i '+m[1]};
  if(/^[\da-z\s.+\-*/^()=\u00b2\u00b3]+$/i.test(t)&&/=/.test(t)&&/\d/.test(t)&&/(?:^|[^a-z])[a-z](?![a-z])/i.test(t)&&!/[a-z]{2}/i.test(t))return {line:'how do i solve '+t};
  if((m=/^(?:what(?:'?s| is| are|re)? )?(?:the )?((?:capital|population|president|definition|meaning|formula|area|volume|author|symbol|opposite|causes?|effects?|derivative|integral|themes?|moral|plot|main ideas?|symbolism|tone) (?:of|for|in) .*\S)$/i.exec(t)))return {line:'what is the '+m[1]};
  if((m=/^(?:an? )?((?:synonym|antonym|rhyme|word) (?:for|of) .*\S)$/i.exec(t)))return {line:'what is a '+m[1]};
  if((m=/^(?:(?:please|can you|how to) )*spell ([a-z'-]{3,})$/i.exec(t)))return {line:'how do you spell '+m[1]};
  if(/^(?:who (?:was|were|invented|wrote|discovered|painted|won|founded|fought|killed|built|composed|led|signed|is) |when (?:was|were|did) |why (?:did|was|were) )\S+(?: \S+){0,7}$/i.test(t)&&t.split(' ').length>2&&!/ (?:i|we|he|she|they|it|this|that|there|here|mr|mrs|ms|miss|dr|prof|professor|coach|sir|principal|nurse|dean|counselor|advisor|sub|substitute|librarian|partners?|groups?|online|out|sick|button|page|tab|menu|screen|last|ahead|behind|late|next|first|winning|free|around|best|better|smart|open|on|up) /.test(q))return {card:plainAsk(t)};
  return null;}
 // ("inox" for "inbox", "fles" for "files": one letter left out)
 const oneOff=(w,t)=>[...t].some((_,i)=>t.slice(0,i)+t.slice(i+1)===w);
 function strayPlace(out,line,s){
  if(!out||out.route==='ai'||out.requests||String(out.understanding?.reason||out.routing?.reason||'')!=='linear-score')return null;
  const lost=()=>({card:asEngine({action:'none',items:[],message:'I am not sure about that one. Name the item and what to change.',next:{action:'none',fields:{},label:'Continue'}},'stray-place')});
  const f=out.next?.fields||{},top=list(out.items)[0],q=spell(mend(String(line||''),s));
  if(out.action==='navigate'&&TAB_SAID[f.tab]){
    const known=TAB_SAID[f.tab].source.match(/[a-z]{4,}/g)||[];
    return TAB_SAID[f.tab].test(q)||
      courseNamed(line,s)||
      f.tab==='assignments'&&/ (?:today|toay|view|week) /.test(q)||
      q.trim().split(' ').some(w=>w.length>3&&known.some(t=>mendFits(w,t)||w.length===4&&t.length===5&&oneOff(w,t)))?
      null:
      lost();
  }
  if(/\bpeople\b|\broster\b|\bclassmates\b/i.test(String(top?.title||top?.name||''))&&/ (?:who|whos|everyone|everybody|classmates?|list|roster|people|students?|kids|taking) /.test(q))return null;
  const weak=(out.understanding?.actionProbability??1)<.45&&!/^(?:page|file|link|announcement|discussion|bookmark)$/.test(String(top?.kind||''));
  if(!['find','open'].includes(out.action)||!top||!weak&&!/^(?:page|file|link|announcement|discussion|bookmark)$/.test(String(top.kind||''))||!weak&&FILE_SAID.test(q)||courseNamed(line,s))return null;
  if(weak&&(q.trim().split(' ').some(w=>kindOf(w))||/ (?:due|next|first|last|late|missing|overdue|soon|soonest|today|tonight|tomorrow|week|weekend|worth|points|long|longest|short|shortest|easy|easiest|hard|hardest|big|biggest|small|smallest|work|homework|assignments?|start|do|finish|open|closest|nearest|urgent|important|it|this|that|one) /.test(q)))return null;
  const about=[
    top.title,
    top.name,
    top.text,
    top.body,
    top.snippet,
    out.message,
    ...list(s.courses).filter(v=>String(v.id)===String(top.courseId)).flatMap(v=>[v.name,v.shortName,v.nickname,v.teacher])
  ].filter(Boolean).join(' ').toLowerCase().split(/[^a-z0-9]+/).filter(t=>
    t.length>2);
  const words=q.trim().split(' ').filter(w=>w.length>2&&!/^(?:the|and|for|are|was|were|what|when|where|which|who|how|why|does|did|can|you|your|our|their|his|her|its|this|that|these|those|open|show|find|get|give|see|look|have|has|had|any|all|some|more|most|with|from|about|into|out|off|now|next|last|first|new|today|tomorrow|tonight|yesterday|week|day|class|classes|course|courses|school|please|need|want|make|put|take|tell)$/.test(w));
  return words.some(w=>about.some(t=>t===w||t.startsWith(w)||w.startsWith(t)&&t.length>3||w.length>=5&&mendFits(w,t)))?null:lost();}
 // A grade shown for a line that has nothing to do with it ("score a goal", "grade 10 reading list"): the line without the school
 // year is asked again, or he says he does not know.
 function strayGrade(out,line,s){
  const top=list(out?.items)[0];
  // (Grade impact is for lines that ask what counts, what moves a grade or what is needed; a guess at it for any other line about grades is the list)
  if(out?.next?.fields?.tab==='impact'&&String(out.understanding?.reason||out.routing?.reason||'')==='linear-score'){
    const q=spell(line);
    if(/ (?:my|our|the|all) (?:\w+ )?grades /.test(q)&&!/ (?:if|need|needed|counts?|matters?|change|changes|raise|drop|drops|affects?|impact|moves?|improve|better|boost|hurts?|pass|fail|worth|weighs?|get|bring|up|down|fix|save|ruin|calculate|would|could) /.test(q))return {card:gradeCard('',s,{ask:{q,what:'all'}})};
  }
  if(out?.route==='ai')return null;
  const bid=/^ (?:please |can you |could you )*(?:grade|mark|score) (?:my|this|the|me|a|an) /.test(spell(line));
  if(!top||
    out.requests||
    out.next?.fields?.tab&&!bid||
    !['grade','course-grade'].includes(top.kind)||
    !/^(?:linear-score|kind-cue|workspace-action|loaded-title-lookup)$/.test(String(out.understanding?.reason||out.routing?.reason||'')))
    return null;
  const q=spell(line),year=/ (?:grade|grades) (?:[6-9]|1[0-2]) | (?:[6-9]|1[0-2])th grade /;if(year.test(q)){const rest=q.replace(year,' ').trim();return rest?{line:rest}:null;}
  const about=[
    top.title,
    ...list(s.courses).filter(v=>String(v.id)===String(top.courseId)).flatMap(v=>[v.name,v.shortName,v.nickname,v.teacher])
  ].filter(Boolean).join(' ').toLowerCase().split(/[^a-z0-9]+/),
    course=list(s.courses).find(v=>String(v.id)===String(top.courseId)),
    words=q.trim().split(' ').filter(w=>!GRADE_FILL.test(w)&&!/^(?:feedback|comments?|said|say|wrote|change|changed|why|exam|test|quiz)$/.test(w));
  if(!bid&&
    (!words.length||
      words.some(w=>about.some(t=>t===w||w.length>=3&&t.length>=3&&(t.startsWith(w)||w.startsWith(t)||w.length>=5&&mendFits(w,t)))||course&&r42CourseWord(course,w,s))))
    return null;
  return {card:asEngine({action:'none',items:[],message:'I am not sure about that one. Name the item and what to change.',next:{action:'none',fields:{},label:'Continue'}},'stray-grade')};
 }
 /* The student says something is finished: "chem done", "done with ethics", "i did my latin", "turned in the essay", "finished
    everything". One reader for all the ways to say it, before the search gets to guess: every word of what is finished has to be
    a class, a kind of work, a word of a title or filler. A class offers its nearest open work and the others under it, never
    another class's; "everything" is what is due today, each with its own press; what Canvas has already is said to be turned in. */
 const FIN_FIX=[
   [/ (?:fin+i?s+h+e?d+|finised|finihsed|finsihed|finisehd|fnished|fininshed|finshied|finishe) /g,' finished '],
   [/ (?:doen|dnoe|donee+|doone|donw) /g,' done '],
   [/ (?:submit+e?d|sumbit+ed|submmited|sumit+ed) /g,' submitted '],
   [/ (?:compelted|completd|compleated|complted|copmleted|complet) /g,' completed '],
   [/ (?:turnd|tured|truned|tunred|turnt)(?= (?:\S+ ){0,6}in )/g,' turned '],
   [/ (?:haned|handd|hnaded)(?= (?:\S+ ){0,6}in )/g,' handed '],
   [/ w\/? /g,' with '],
   [/ (?:havent|have nt|haven t) /g,' have not '],
   [/ (?:didnt|did nt|didn t) /g,' did not '],
   [/ (?:isnt|isn t|aint|arent) /g,' is not '],
   [/ (?:wksht|wkst|wrksht|wksheet|worksht)(s?) /g,' worksheet$1 '],
   [/ (?:qs|ques|quests) /g,' questions '],
   [/ rpt /g,' report '],
   [/ probs /g,' problems '],
   [/ (?:r|are) (in|over) /g,' are $1 '],
   [/ (?:outta|out of|out) (?:the|my) (?:way|hair|life) /g,' out of the way '],
   [/ (?:canceled|cancled|cancelld|canceld) /g,' cancelled '],
   [/ (?:any ?more|nemore) /g,' anymore '],
   [/ (?:doesnt|doesn t) /g,' does not '],
   [/ (?:tur+n|trun) (?:it|them) in /g,' submit '],
   [/ done done /g,' done '],
   [/ r (?=(?:done|finished|submitted|turned|handed|completed|complete) )/g,' are '],
   [/ (?:finito|fini|dunzo|finitoo) /g,' done '],
   [/ (done|finished|submitted|completed) (?:n|and|&) (done|finished|submitted|turned in|handed in|in) /g,' $2 '],
   [/ (?:out of|off) my (?:life|hair|back|mind) /g,' out of the way '],
   [/ (?:like|just) (yesterday|last night|today|this morning) /g,' $1 ']
 ];
 const FIN_LEAD='(?:(?:ok|okay|k|yay|yes|yeah|yep|hey|yo|ayo|bro|bruh|nvm|nevermind|never mind|oh|biscuit|so|and|omg|wow|phew|woo|woohoo|finally|just|already|also|well|alright|now|guess what|update|fyi|btw|good news|welp|lol) )*',FIN_HOW='(?:(?:just|finally|already|all|now|also|actually|completely|totally|officially|literally|both) )*',
  FIN_TAIL='((?: (?:now|already|finally|yay|too|also|lol|woo|woohoo|phew|thanks|please|biscuit|at last|for real|earlier|yesterday|last night|(?:for )?(?:today|tonight|the day|the night|the evening)|this (?:morning|afternoon|evening)|early|late|on time|in time|ahead of time|a day early|on canvas|online|on paper|in person|by hand|in class|at school|at lunch|before (?:class|school|lunch)|this time|haha|lmao|thank (?:god|goodness|gosh|you)|tg))*)';
 const FIN_ALL=new RegExp('^'+FIN_LEAD+'(?:(?:i|we) )?(?:(?:am|are) )?(?:(?:just|finally|already|now) )*(?:(?:all|finally) (?:done|finished)|(?:done|finished)(?: with (?:school|class|classes))? (?:for )?(?:today|tonight|the day|the night|the evening))'+FIN_TAIL+'$'),
  FIN_TOLD=new RegExp('^'+FIN_LEAD+'(?:(i|we) )?(?:(?:am|are|have|had|was|got) )?'+FIN_HOW+'(done with|done doing|done|finished with|finished up|finished doing|finished|through with|completed|did|submitted|turned in|handed in|sent in|wrapped up|knocked out|got through|crushed|smashed|killed|demolished|destroyed|ate|cranked out|banged out|pounded out|powered through|polished off|crossed off|checked off|ticked off|crossed out|caught up (?:in|on|with)|took) (.+?)'+FIN_TAIL+'$'),
  FIN_GAVE=new RegExp('^'+FIN_LEAD+'(?:(i|we) )?(?:have )?'+FIN_HOW+'(turned|handed|sent) (.+?) in'+FIN_TAIL+'$'),
  FIN_GOT=new RegExp('^'+FIN_LEAD+'(?:(i|we) )?(?:have )?'+FIN_HOW+'(?:got|have) (.+?) (done|finished|submitted|turned in|handed in|out of the way|over with|handled|sorted|taken care of|off my plate)'+FIN_TAIL+'$'),
  FIN_IS=new RegExp('^'+FIN_LEAD+'(.+?) (?:(?:is|are|was|were) )?'+FIN_HOW+'(done|finished|complete|completed|submitted|turned in|handed in|over with|caught up)'+FIN_TAIL+'$'),
  FIN_MARK=/^(?:please |can you |could you )*(?:mark|check|cross|tick) (?:off )?(.+?)(?: off)?(?: as)?(?: (done|finished|complete|completed))?(?: please)?$/,
  FIN_ASKED=/^(?:(?:is|are|was) (?=.* (?:done|finished|complete|completed)(?: (?:yet|already|now))?$)|(?:have|did) i (?:finish|finished|done|complete|completed|do) )(.+?)(?: (?:done|finished|complete|completed))?(?: (?:yet|already|now))?$/,
  FIN_OPEN=/^(?:(?:i|we) )?(?:(?:am|have|did|is) )?(?:still )?(?:not|never) (?:yet )?(?:done with|finished with|done|finished|finish|do|completed|complete|turned in|turn in|handed in|hand in|submitted|submit) (.+?)(?: (?:yet|still|today|at all))?$|^(.+?) (?:is|are) (?:still )?not (?:done|finished|complete|completed|turned in|handed in|submitted)(?: (?:yet|still))?$|^(?:i am )?(?:almost|nearly|half|halfway) (?:done|finished|through)(?: with)? (.+?)$|^(.+?) (?:is )?(?:almost|nearly|half) (?:done|finished)$|^(?:i )?(?:have )?(?:just )?(?:did|finished|done|completed) (?:about |like )?(?:half|some|most|part)(?: of)? (.+?)$/;
 /* More ways to say it, by what the verb means: it is handed to somebody ("gave ms lee the map", "sent the draft to her"), it is
    in or over ("the log is in", "essay out of the way"), said in the present ("i finish already the notes"), or it need not be
    done any more ("we dont have to do the video anymore", "she cancelled the quiz", "not doing 6.2"). */
 const FIN_TELL='(?:(?:(?:\\S+ ){1,3}(?:said|says|told (?:us|me|everyone|the class)) |turns out |apparently |i guess )(?:that )?)?',FIN_WE='(?:(?:i|we|you|you all|yall|nobody|no one) )?',FIN_DO='(?:do|turn in|hand in|submit|finish|write|read|take|make|complete|bring in|study for)',FIN_END='((?: (?:anymore|now|after all|lol|lmao|haha|yay|period|at all|woo|woohoo|phew|thanks|biscuit|btw))*)',FIN_GONE='(?:cancelled|called off|scrapped|axed|waived|excused|(?<=(?:got|was|were|is|are|been) )(?:dropped|removed|deleted|thrown out|taken off)|no longer (?:due|required|needed|happening|a thing)|not (?:due|required|needed|happening|assigned|a thing|a grade) anymore)',
  FIN_OFF=[new RegExp('^'+FIN_LEAD+FIN_TELL+FIN_WE+'(?:(?:am|are) )?(?:(?:do|does|did|will) )?(?:not|never|no longer) (?:even |actually |really )?(?:have to|need to|going to|got to|supposed to|required to) (?:even |actually )?'+FIN_DO+' (.+?)'+FIN_END+'$'),
   new RegExp('^'+FIN_LEAD+FIN_TELL+FIN_WE+'(?:(?:am|are|is|were) )?(?:just )?(?:not doing|no longer doing|not turning in|not handing in|skipping|dropping|blowing off) (.+?)'+FIN_END+'$'),
   new RegExp('^'+FIN_LEAD+FIN_TELL+'no more (.+?)'+FIN_END+'$'),
   new RegExp('^'+FIN_LEAD+FIN_TELL+'(.+?) (?:(?:got|is|was|are|were|gets|has been|have been|been) )?(?:just |now |officially )*'+FIN_GONE+FIN_END+'$'),
   new RegExp('^'+FIN_LEAD+FIN_TELL+'(.+?) (?:does|do) not (?:have|need) to be (?:done|turned in|handed in|finished)'+FIN_END+'$'),
   new RegExp('^'+FIN_LEAD+'(?:he|she|they|teacher|my teacher|the teacher|our teacher|(?:mr|ms|mrs|dr|miss|coach|prof) \\S+|\\S+) (?:just )?(?:cancelled|called off|dropped|scrapped|took off|got rid of|excused (?:me|us) from|let (?:me|us) skip) (.+?)'+FIN_END+'$'),
   new RegExp('^'+FIN_LEAD+'(?:i |we )?(?:am |are |got |was )?(?:excused|exempt) from (.+?)'+FIN_END+'$'),
   new RegExp('^'+FIN_LEAD+'(?:(?:mr|ms|mrs|dr|miss|coach|prof|sra|sr|senora|senor|mme|my|the) )?(?!i |we |you |am |got |is |was )\\S+ (?:just )?(?:excused|waived|exempted|forgave|nixed|canned|axed) (?!me |us )(?:the |my |our )?(.+?)'+FIN_END+'$'),
   new RegExp('^'+FIN_LEAD+'(?:\\S+ ){1,3}(?:said|says|told (?:us|me|everyone|the class)) (?:that )?(?:we (?:can|could|should|get to) |to |just )*(?:skip|ignore|forget(?: about)?|not (?:worry about|bother with|do|turn in)) (.+?)'+FIN_END+'$')],
  // ("scratch the poetry one", "bye bye portrait draft"; "no quiz friday anymore": with its day)
  FIN_BYE=new RegExp('^'+FIN_LEAD+'(?:scratch|scrap|nix|axe|bye bye|bye|goodbye|so long|adios|good riddance(?: to)?|rip) (?:to )?(.+?)'+FIN_END+'$'),FIN_NONE=new RegExp('^(?:.* (?:and|so|said|says|that) )?(?:(?:there is|theres|there s|there are|we (?:have|got)|i have|it is) )?no (?:more )?(.+?) (?:anymore|any more|after all)$'),
  // ("ms lindqvist took my map so thats handled", "teacher already collected the lab")
  FIN_TOOK=new RegExp('^(?:.* (?:and|so|but|then) )?(?!i |we |who |you )(?:(?:my |the |our )?(?:teacher|sub|professor|prof)|(?:mr|ms|mrs|dr|miss|coach|madame|mme|senora|senor|prof) \\S+|\\S+) '+FIN_HOW+'(?:took|collected|picked up|grabbed) '+FIN_HOW+'(?:my|our|the|everyones) (.+?)(?: (?:so|and) (?:that is|thats|that s|it is|its|this is) (?:all )?(?:handled|done|set|good|finished|taken care of|over))?'+FIN_TAIL+'$'),
  // ("tomorrows stuff is all done", "finished everything for friday")
  FIN_DAYS=new RegExp('^'+FIN_LEAD+'(?:(?:i|we) )?(?:(?:am|have|got) )?'+FIN_HOW+'(?:(?:done|finished)(?: with)? )?(?:(?:all|everything|my|the|of) )*(?:(?:homework|work|stuff|assignments|things) )?(?:(?:for|due) (?:on )?)?(tomorrow|(?:sun|mon|tues|wednes|thurs|fri|satur)day)(?: ?s)?(?: (?:homework|work|stuff|assignments|things))?(?: (?:is|are))?(?: (?:all|already|finally|now))*(?: (?:done|finished|complete|completed))?'+FIN_TAIL+'$'),
  FIN_LATER=/ (?:until|till|yet|tonight|today|right now|tomorrow|before|first|if|unless|wish|hope|hopefully|hoping|maybe|probably|might|should|want|please|right|great|good|well|bad|ok|sure|think|bc|because|but|so|much|anything|nothing|something) /,
  FIN_HAND=[new RegExp('^'+FIN_LEAD+'(?:(?:i|we) )?(?:have )?'+FIN_HOW+'(?:gave|handed|emailed|mailed|sent|showed|passed|slid) ((?!me |us |you |up |out |it |away |back |in |on |off |my |the |our |a )(?:\\S+ ){1,3}?)(?:my|the|our|that|this|his|her|a|(?=(?:hard|paper|printed|signed) (?:copy|paper|sheet))) ?(.+?)'+FIN_TAIL+'$'),
   new RegExp('^'+FIN_LEAD+'(?:(?:i|we) )?(?:have )?'+FIN_HOW+'(?:gave|handed|emailed|mailed|sent|turned|submitted|passed)(?: in)? (.+?)(?: in| over| off)? to ((?!me |us |you )(?:\\S+ ?){1,3}?)'+FIN_TAIL+'$'),
   new RegExp('^'+FIN_LEAD+'(.+?) (?:(?:is|was|got|has been|are|were) )?'+FIN_HOW+'(?:sent|emailed|handed|given|submitted|turned|delivered|passed)(?: in| over| off)? to ((?!me |us |you |be )(?:\\S+ ?){1,3}?)'+FIN_TAIL+'$')],
  FIN_HAS=new RegExp('^'+FIN_LEAD+'(.+?) (?:(?:is|are|was|were|went|got) '+FIN_HOW+'(?:in|over)|(?:(?:is|are|was|were|got) )?'+FIN_HOW+'(?:over with|out of the way|off my (?:plate|list)|behind (?:me|us)|taken care of|handled|dealt with|(?:crossed|checked|ticked|scratched|knocked|marked) (?:off|out)(?: (?:the|my) list)?|squared away|sorted(?: out)?|wrapped up|done and dusted|done with|all set|uploaded|emailed|sent(?: in| off)?))'+FIN_TAIL+'$'),
  FIN_NOW=new RegExp('^'+FIN_LEAD+'(?:(?:i|we) (?:have )?'+FIN_HOW+'(?:finish|complete|end|ended|submit|turn in|hand in|posted)|(?:(?:i|we) (?:have )?)?'+FIN_HOW+'(?:uploaded|emailed|dropped off|passed in|typed up|sent off|sent)|(?:recorded|filmed|wrote|built|drew|painted|printed|typed)(?= (?:my|the|our|that) )|(?:i|we) (?:have )?(?:(?:just |already |finally )+(?:do|read|wrote|write|made|make|built|build|recorded|record|filmed|film|drew|draw|sent)|(?:read|wrote|made|built|recorded|filmed|drew)(?= (?:my|the|our|that) )))(?: (?:already|finally|now|up))* (.+?)'+FIN_TAIL+'$'),
  FIN_BACK=new RegExp('^'+FIN_LEAD+'(.+?) (?:i|we) (?:have )?'+FIN_HOW+'(?:did|do|done|finish|finished|completed|submit|submitted|turned in|handed in|sent)(?: (?:it|them|that))?(?: already| finally)?'+FIN_TAIL+'$'),
  // ("i did everything but the essay": the essay is what is left)
  FIN_BUT=new RegExp('^'+FIN_LEAD+'(?:(?:i|we) )?(?:(?:have|am|are|got) )?'+FIN_HOW+'(?:(?:done|finished|did|completed|got|turned in|handed in|submitted)(?: with| doing)? )?(?:(?:it )?all(?: of (?:it|them))?|every ?thing|all (?:my|the|of my) (?:homework|work|stuff|assignments))(?: (?:for|due) (?:today|tonight))?(?: (?:is|are))?(?: (?:done|finished|complete|turned in|in))? (?:but|except|except for|besides|other than|apart from|minus) (.+?)(?: left)?'+FIN_TAIL+'$');
 // ("me and jaden did the map in class already so thats good", "finished the timeline it took forever can you take it off")
 const FIN_US=/^((?:(?:ok|okay|so|yay|finally|hey|biscuit) )*)(?:me and \S+|\S+ and (?:i|me)|(?:my|the) (?:partner|lab partner|group|team)(?: and (?:i|me))?|(?:my|the) (?:friends?|sister|brother|cousin|mom|dad) and (?:i|me)|we all) (?=(?:(?:just|finally|already) )*(?:did|finished|completed|submitted|turned in|handed in|got|wrapped up) )/,
  FIN_CHAT=[/ (?:ugh |so |and |now |please )*(?:can|could|will) you (?:please )?(?:take|cross|check|mark|get|knock|tick) (?:it|that|this|them) (?:off|done|out|down)(?: .*)?$/,/ (?:so |and |now |please )*(?:take|cross|check|mark|tick) (?:it|that|them) (?:off|done)(?: .*)?$/,/ (?:(?:and|it|that|which) )*took (?:me |us |like |so |way |too )*(?:forever|ages|long|all (?:day|night|weekend|afternoon|morning)|(?:\d+ )?hours?|a while)(?: .*)?$/,/ (?:so|and) (?:that is|thats|that s|it is|its) (?:all )?(?:good|nice|great|done|handled|one less thing|one down|one off my list)$/,/(?<= (?:done|finished|complete|completed|submitted|in)) (?:and |yes )?even (?:the |my |that )?.+$/];
 // ("i didnt finish the frq set oh wait yes i did i turned it in at lunch")
 const FIN_TURN=/^((?:(?:ok|oh|so|ugh|no|wait|omg|i think|and)[\s,]+)*)(?:i |we )?(?:did not|didn'?t|have not|haven'?t|never|forgot to) (?:even |actually )?(?:do|did|done|finish|finished|submit|submitted|turn in|turned in|hand in|handed in|write|read|complete|completed) (.{2,50}?)[\s,.]+(?:(?:oh|no|wait|nvm|nevermind|actually|hold on|lol|omg|hang on)[\s,.]+)+(?:(?:yes|yeah|yea|yep|i)[\s,]+)*(?:i[\s,]+)?(?:did|have|already did|finished|turned|submitted)\b.*$/i;
 // {x,off,who} for one of these, or null
 function finishMore(t){
  let m;
  if((m=FIN_BYE.exec(t)))return {x:m[1].replace(/ one$/,''),off:true,none:!/^(?:the|my|that|our) /.test(m[1])};
  if((m=FIN_NONE.exec(t)))return {x:m[1],off:true,day:true};
  if((m=FIN_TOOK.exec(t)))return {x:m[1]};
  if(!FIN_LATER.test(' '+t+' '))for(const re of FIN_OFF)if((m=re.exec(t)))return {x:m[1],off:true,told:re===FIN_OFF[0],none:re===FIN_OFF[2]};
  if((m=FIN_HAND[0].exec(t)))return {x:m[2],who:m[1].trim()};if((m=FIN_HAND[1].exec(t))||(m=FIN_HAND[2].exec(t)))return {x:m[1],who:m[2].trim()};
  if((m=FIN_NOW.exec(t))||(m=FIN_BACK.exec(t)))return {x:m[1]};
  if((m=/^(.+ .+?|\S*\d\S*) check(?:ed)?(?: off)?$/.exec(t)))return {x:m[1],sure:true};
  if((m=/^(.+?) (?:is |was |got )?(?:already |all |finally )?taken$/.exec(t))&&/(?:^| )(?:quiz|test|exam|midterm|final)(?: |$)/.test(m[1]))return {x:m[1]};
  if((m=FIN_HAS.exec(t)))return {x:m[1],over:/ over(?: |$)/.test(t.slice(m[1].length))};
  return null;
 }
  // ("practice got cancelled", "class is over": their day, not a piece of work)
  const FIN_DAY=/^ (?:(?:my|the|our|soccer|football|band|swim|track|dance|choir|basketball|volleyball|baseball|softball|tennis|piano|drama|theater|robotics|club|team|today|todays) )*(?:practice|rehearsal|game|games|meet|match|class|classes|school|club|meeting|lesson|lessons|session|party|trip|show|concert|work|shift) $/;
 // words that make it another line: a plan, a wish, a question, a page, a grade
 const FIN_NOT=/ (?:not|never|almost|nearly|half|halfway|barely|partly|until|till|before|when|whenever|if|once|after|unless|by|should|would|could|can|will|going|want|need|needs|get|getting|help|undo|unmark|what|how|why|who|which|where|list|tab|page|show|hide|open|remind|add|grades?|graded|score|scores|change|changed|post|posted|late|like|think|thought|worst|wrong|bad|badly|well|good|great|awful|some|most|lot|me|you|except|but|instead|timer|focus|focusing|break|pomodoro|session|tour|download|downloading|updating|update|mode|theme) /,
  FIN_THAT=/^(?:it|that|this|them|these|those|one|ones|(?:the |that |this )?(?:first|second|third|last|next) (?:one)?|(?:that|this) one)$/,
  FIN_FILL=/^(?:my|our|the|a|an|all|of|that|this|those|these|homework|work|assignments?|schoolwork|classwork|stuff|class|for|in|on|from|with|and|both|rest|everything|whole|entire|own|last|new|big|due|today|tonight|yesterday|things?|parts?|w)$/,
   // how the student feels about it, when no title says so
   FIN_MOOD=/^(?:stupid|dumb|boring|annoying|horrible|terrible|freaking|frickin|freakin|damn|darn|dang|hard|easy|long|little|huge|giant|ugly|evil|cursed|entire|silly|crazy|insane|gross|lovely|actual|wretched|endless|very|really|super|so|friggin|answers|responses|copy)$/,
  FIN_EVERY=/^(?:everything|it all|all of (?:it|them)|every (?:single )?(?:thing|assignment|one)|(?:all )?(?:of )?(?:(?:my|our|the|all) )*(?:homework|work|schoolwork|assignments|stuff|tasks|things|to ?do list)|(?:my|the) list)(?: due| (?:for|due|on) (?:today|tonight|the day)| today| tonight)?$/,
  FIN_LIST=/^(?:(?:show|see|list) )?(?:me )?(?:my |the )?done (?:list|stuff|things|work)$|^what (?:have|did) i (?:already )?(?:do|done|finish|finished|complete|completed|turn in|turned in|hand in|handed in|submit|submitted)(?: (?:today|yesterday|this week|so far|already|yet|lately))?$/,
  FIN_TIME=/^(?:my |the |a )?(?:study|studying|working|practicing|practising|focus|focusing|timer|break|pomodoro|(?:focus |study )?session)(?: (?:for|on|with) .+)?$/,
  FIN_WORKED=/^(?:i )?(?:have )?(?:just |already |finally )*(?:studied|practiced|practised|reviewed|worked on)(?: .+)?$/;
 const FIN_KIND=['essay','report','project','worksheet','reading','quiz'],FIN_OTHER=new Set('ethics math maths science reading writing pe gym'.split(' '));
 // all their work, open or not; nearest first: what is due next, then what slipped, the newest first, then what has no day
 function everyWork(s){
   const still=new Set(open(s).map(v=>v.id)),out=new Map();
   for(const v of [...list(s.assignments),...list(s.workItems),...list(s.personalTasks),...list(s.customTasks)]){
     const id=String(v?.id??''),title=String(v?.title||v?.name||'').trim();
     if(!id||!title||out.has(id))continue;
     out.set(id,{...v,id,title,dueAt:stamp(v.dueAt??v.due),own:v.courseId==='personal'||v.personal===true,still:still.has(id)});
   }
  // (work Canvas graded that the list no longer holds)
  for(const g of list(s.grades)){
    if(!g||isClassGrade(g,s))continue;
    const id=gradeOf(g,s),title=String(g.title||g.name||'').trim();
    if(!id||!title||out.has(id))continue;
    out.set(id,{id,title,courseId:g.courseId,dueAt:null,state:'graded',submitted:true,own:false,still:false,only:true,submittedAt:g.gradedAt??g.at});
  }
  return [...out.values()];}
 function nearest(rows,s){
   const now=stamp(s.now)||Date.now(),rank=v=>v.dueAt===null?2:v.dueAt>=now?0:1;
   return [...rows].sort((a,b)=>rank(a)-rank(b)||(rank(a)===1?b.dueAt-a.dueAt:(a.dueAt??0)-(b.dueAt??0)));
 }
 // what the words of a line name: {rows,course,kind} (rows both open and done), {missing} for a subject without a class, or null
 function workSaid(x,s){
  x=String(x??'').replace(/['\u2018\u2019]/g,'').replace(/[^\p{L}\p{N}\u00b7]+/gu,' ').trim();
  const long=w=>w==='ch'||w==='chap'?'chapter':w==='proj'?'project':FIN_KIND.find(k=>k!==w&&w.length>=4&&!all.some(v=>v.title.toLowerCase().includes(w))&&mendFits(w,k)&&mendDistance(w,k)<=1)||w,
    all=everyWork(s),
    lows=new Map(),
    // the words of a title, "6.2" and "pre-lab" also as one word
    low=v=>{
      let t=lows.get(v.id);
      if(!t){
        const w=v.title.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f\u2019']/g,'').split(/[^a-z0-9]+/).filter(Boolean);
        t=w.map(long);
        for(let i=1;i<w.length;i++)if(/^[a-z]+$/.test(w[i-1]+w[i])&&w[i-1].length<=5&&w[i-1].length+w[i].length>=6)t.push(w[i-1]+w[i]);
        for(const n of v.title.match(/\d+\.\d+/g)||[])t.push(n.replace('.','\u00b7'));
        for(const n of spell(v.title.replace(/[^\p{L}\p{N}.]+/gu,' ')).split(/[^a-z0-9]+/))if(n&&!t.includes(n))t.push(n);
        lows.set(v.id,t);
      }
      return t;
    },
    fit=(w,t)=>
      w===t||
        w.length>=3&&/[a-z]$/.test(w)&&(w+'s'===t||w===t+'s'&&t.length>=3)||
        w.length>=4&&t.length>=4&&(t.startsWith(w)||w.startsWith(t)||w.length>=5&&w.endsWith('s')&&t.startsWith(w.slice(0,-1))),
    has=(v,w)=>low(v).some(t=>fit(w,t)),
    said1=x.trim().split(' ').filter(Boolean),pairs=said1.flatMap((w,i)=>{
      const two=i+1<said1.length&&/^[a-z]{2,5}$/.test(w)&&/^[a-z]+$/.test(said1[i+1])?w+said1[i+1]:'';
      return two.length>=6&&all.some(v=>v.title.toLowerCase().split(/[^a-z]+/).includes(two))?[[i,two]]:[];
    }),
    words=(pairs.length?said1.flatMap((w,i)=>{
      const p=pairs.find(p=>p[0]===i);
      return p?[p[1]]:pairs.some(p=>p[0]===i-1)?[]:[w];
    }):said1).map(long),core=words.filter(w=>!FIN_FILL.test(w)&&!(FIN_MOOD.test(w)&&!all.some(v=>has(v,w))));
  if(core.length>1&&/^ones?$/.test(core.at(-1))&&!all.some(v=>has(v,core.at(-1))))core.pop();if(!core.length||core.length>9)return null;
  // (the title itself, or most of it)
  if(core.length>1){const hits=all.filter(v=>core.every(w=>has(v,w)));if(hits.length)return {rows:hits};}
  let course=courseNamed(x,s);
  const twins=twinCourses(x,course,s),
    said=(w,c)=>
      r42CourseWord(c,w,s)||
        w.length>=4&&
          !kindOf(w)&&
          !all.some(v=>has(v,w))&&
          [c.name,c.shortName,c.nickname].filter(Boolean).join(' ').toLowerCase().split(/[^a-z]+/).some(n=>n.length>=4&&mendDistance(w,n)<=1),
    fits=twins.map(c=>core.filter(w=>said(w,c)).length),
    only=twins.filter((c,i)=>fits[i]===Math.max(...fits));
  if(only.length===1)course=only[0];
  // (one short word for two classes, and a word more that is one of theirs: that one)
  const both=only.length>1?twins.map(c=>String(c.id)):[],
    rest=core.filter(w=>!(course&&said(w,course))),
    here=v=>!course||String(v.courseId)===String(course.id)||both.includes(String(v.courseId));
  if(course&&!rest.length)return {course,bare:true,rows:all.filter(v=>here(v)||v.own&&core.every(w=>has(v,w)))};
  const kind=kindOf(rest.join(' ')),
    kindly=w=>!!kind&&kind[0].test(' '+w+' ')||!!kind&&/^(?:report|unit|chapter)$/.test(w),
    own=rest.filter(w=>!kindly(w)),
    ofKind=v=>!kind||isKind(v,kind)||(GRADE_KIND[kind[2]]||kind[1]).test(v.title);
  if(own.length){
    const hits=all.filter(v=>here(v)&&own.every(w=>has(v,w))),near=hits.filter(ofKind);
    if(near.length||hits.length&&own.some(w=>/^[a-z]{4,}$/.test(w)))return {rows:near.length?near:hits,course};
   if(!course){if(own.length===1&&list(s.courses).length&&(R42_SUBJECTS.has(own[0])&&notTaken(own[0],s)||!kind&&FIN_OTHER.has(own[0])))return {missing:own[0]};}
   return course?{course,unknown:true,rows:[]}:null;}
  if(!kind)return null;
  const kin=all.filter(v=>here(v)&&ofKind(v)),own1=kin.filter(v=>isKind(v,kind));
  return {course,kind,word:rest.find(kindly)||kind[2],rows:own1.length?own1:kin};
 }
 // the course of the teacher a line names ("handed osei the map", "gave it to ms lopez")
 function teacherCourse(who,s){
   const w=who.split(' ').filter(v=>!/^(?:mr|ms|mrs|dr|miss|coach|prof|my|the|teacher|her|him|them)$/.test(v));
   if(!w.length)return null;
   const hits=list(s.courses).filter(c=>{
     const t=[c.name,c.teacher,c.teacherName,...list(c.teachers).map(v=>typeof v==='string'?v:v?.name)].filter(Boolean).join(' ').toLowerCase().split(/[^a-z]+/);
     return w.every(v=>t.includes(v));
   });
   return hits.length===1?hits[0]:null;
 }
 function finishCard(line,s){
   line=courseWords(String(line??''),s);
   const c=finishRead(line,s);
   if(c&&!c.unsure)return c;
   const fixed=mend(line,s),d=fixed!==String(line??'')?finishRead(fixed,s):null,best=d&&!d.unsure?d:c||d;
   if(!best)return null;
   const {unsure,...rest}=best;
   return rest;
 }
 const FIN_THEN=/^(.{4,80}?)(?:\s*[,.;!]+\s*|\s+)(?:(?:so|and|now|ok|then) )*(?:what(?:'?s| is| do i have)? (?:next|left|after(?: that| this)?|now|else|due)\b.*|what (?:should|do) i (?:do )?(?:next|now)\b.*|what now|now what|next)[\s?!.]*$/i;
 function finishRead(line,s){
  {
    const two=FIN_THEN.exec(String(line||'').trim());
    if(two&&/\b(?:done|finished|handled|submitted|turned in|handed in|complete|completed|sent|off my plate|out of the way|over with|did|crushed|sorted)\b/i.test(two[1])&&!/^\s*(?:when|if|after|once|what|is|are|did i)\b/i.test(two[1])){
      const first=finishRead(two[1],s);
      if(first&&!first.unsure&&(first.next?.action==='complete'||first.marks))return first;
    }
   const turn=FIN_TURN.exec(String(line||'').trim());
   if(turn){const first=finishRead('finished '+turn[2],s);if(first&&!first.unsure&&(first.next?.action==='complete'||first.marks))return first;}
  }
  // ("took two hours but the essay is finally uploaded"; "…anymore since the printer broke"; "would you mind marking the map as finished? …")
  {
    const said=String(line||'').trim(),two=said.length<=160&&/^(.{8,}?)[\s,.]+(?:but|anyway|anyways)[\s,]+((?:the|my|i|we|its|our|that)\b.{6,})$/i.exec(said);
    if(two&&!/^\s*(?:if|when|once|after|did|is|are|what|remind|tell|can|could)\b/i.test(two[1])&&!/\b(?:everything|all)\b/i.test(two[1])){
      const last=finishRead(two[2],s);
      if(last&&!last.unsure&&(last.next?.action==='complete'||last.marks))return last;
    }
   const mind=/^(?:(?:hi|hey|hello|please)[\s,]+)*(?:would|do|could|can|will) you (?:please |kindly )?(?:mind )?(?:mark|check|cross|tick)(?:ing)? (?:off )?(.{3,60}?) (?:as |off as |off )?(done|finished|complete|completed|off)(?: (?:for me|please|now))*\s*\?.*$/i.exec(said);if(mind){const c=finishRead('mark '+mind[1]+' as done',s);if(c)return c;}}
  const raw=String(line||'').trim().replace(/(?<=\b(?:done|finished|submitted|cancelled|canceled|excused|anymore|have to|need to|turned in|handed in|uploaded|sent)\b.*)[\s,]+(?:because|bc|cuz|cause|since|cus|coz)\s+(?:the|i|we|my|she|he|it|its|it's|they|there|of|our|his|her)\b.*$/i,'').replace(
    /^((?:(?:ok|okay|yay|omg|so|finally|yo|bro|and)[\s,]+)*)([a-z]{3,})s (?=(?:(?:all|already|finally|now|totally|officially) )*(?:done|finished|handled|submitted|complete|completed|turned in|handed in|sorted|over|out|off|taken care)\b)/i,
    (all,a,w)=>courseNamed(w,s)&&!courseNamed(w+'s',s)?a+w+' is ':all).replace(
    /([a-z0-9])['’](s|re) (?=(?:(?:all|already|finally|now|totally|officially) )*(?:done|finished|handled|submitted|complete|completed|turned in|handed in|sorted|over|in|out|off|cancelled|canceled)\b)/gi,
    (all,a,w)=>a+(w.toLowerCase()==='s'?' is ':' are ')).replace(
    /[\u2705\u2611\u2714]\ufe0f?/g,
    ' done ').replace(
    /[\p{Extended_Pictographic}\ufe0f]/gu,
    ' ').replace(
    /(\d)\.(\d)/g,
    '$1\u00b7$2').trim();
  if(!raw||raw.length>110||/\?$/.test(raw)&&!/^\s*(?:is|are|have|did)\b/i.test(raw))return null;
  {const late=/^\W*(?:(?:i|we|ok|yay|omg|finally|just|already|have|got|am) )*(?:(?:turned|handed) in|finished|did|done with|submitted|completed|gave(?: already)?|give already|caught up (?:on|with)|got|made up) (?:(?:already|finally|now) )?(?:all|everything|all of|every)(?: (?:of|my|the|that))* (?:late|missing|overdue|past due|old) ?(?:homeworks?|hw|works?|stuff|assignments?|things|ones?)?(?: (?:to|in|done|finished|turned in|submitted|today|now|finally|already)\b.*)?[\s.!]*$/i.test(raw);
   if(late){
     const at=stamp(s.now)||Date.now(),rows=open(s).filter(v=>v.dueAt!==null&&v.dueAt<at).sort((a,b)=>b.dueAt-a.dueAt).slice(0,9);
     if(rows.length)return asEngine({...plainCard('none',[],{},'Mark done: '+rows.map(v=>v.title).join(', ')+'.'),marks:rows,markTitle:'Mark done',markNote:'Late',stay:true},'mind:finished');
   }}
  let q=plain(raw);if(!/ (?:in|over|set|taken|excused|exempted|forgave|nixed|canned|read|wrote|made|built|recorded|filmed|drew|typed|away|way|plate|behind|excused|exempt|finish|end|ended|submit|gave|emailed|mailed|showed|passed|uploaded|posted|cancel+[a-z]*|canc[a-z]*d|called off|scrapped|axed|waived|dropped|dropping|skipping|skip|ignore|forget|removed|deleted|blowing|finito|fini|dunzo|life|hair|isnt|arent|aint|submitted|not|no|nobody|dont|doesnt|anymore|collected|grabbed|picked|scratch|scrap|nix|bye|goodbye|handled|sorted|d[aeio]?[on][en]+e*w?|did|didnt|do|got|have|mark|marked|check|checked|cross|crossed|tick|ticked|scratched|half|halfway|f[a-z]*n[a-z]*s[a-z]*d?|comp?[a-z]*l[a-z]*t[a-z]*d?|su[a-z]*t+[a-z]*d?|t[a-z]*r[a-z]*n[a-z]*|ha[a-z]*d|sent|snet|wrapped|knocked|through|took|crushed|smashed|killed|demolished|destroyed|ate|cranked|banged|pounded|powered|polished|caught|painted|printed|studied|practi[cs]ed|reviewed|worked) /.test(q))return null;
  q=spell(q);for(const [a,b] of FIN_FIX)q=q.replace(a,b);q=q.replace(/([a-z])\1\1+/g,'$1$1').replace(/\s+/g,' ');let t=q.trim();
  {const less=x=>{if(x.trim().includes(' '))t=x.trim();};less(t.replace(FIN_US,'$1we '));for(const re of FIN_CHAT)less(t.replace(re,''));}
  const name=v=>v.shortName||v.nickname||v.name,
    card=(action,items,fields,message,extra={})=>({action,items:list(items),message,next:{action,fields:fields||{},label:'Open'},...extra}),
    out=(c,unsure)=>({...asEngine({...c,message:c.message.replace(/\?[:.]/,'?')},'mind:finished'),...(unsure===true?{unsure:true}:{})}),
    now=stamp(s.now)||Date.now(),
   next=(skip,from=now)=>nearest(open(s).filter(v=>v.dueAt!==null&&v.dueAt>=from&&!skip?.has(v.id)),s)[0],after=(said,v)=>said+(v?'. Next: '+r42Name(v,s)+'.':'.'),
   done=rows=>
     out(card('complete',rows,{itemId:rows[0].id},'Mark '+rows[0].title+' done on your list.'+(rows.length>1?' Or one of these: '+rows.slice(1).map(v=>v.title).join(', ')+'.':''),{others:rows.slice(1)})),
   each=(rows,said,note={})=>out({...card('none',[],{},said+': '+rows.map(v=>v.title).join(', ')+'.'),marks:rows,markTitle:said,...note,stay:true});
  // what is open or not of the thing a line names
  const about=hit=>{
   if(!hit||hit.unknown)return null;
   if(hit.missing)return out(card('chat',[],{},noSuchCourse(hit.missing)));
   const still=nearest(hit.rows.filter(v=>v.still),s),shut=hit.rows.filter(v=>!v.still);
   if(hit.course&&!hit.kind&&(still.length!==1||still.length===hit.rows.length)){
     const own=r42WorkAnswer({win:null,course:hit.course},{card,s,q:' '+x0+' ',line:raw});
     if(still.length)return out(own);
     return out(card('none',[],{},after('Nothing open in '+name(hit.course),next())));
   }
   if(still.length)
     return out(card(
       still.length>1?'find':'open',
       still.slice(0,3),
       {itemId:still[0].id,...(still[0].courseId?{courseId:String(still[0].courseId)}:{})},
       still.length>1?still.length+' still open: '+still.slice(0,3).map(v=>v.title).join(', ')+'.':still[0].title+' is still open.',
       {answerKind:'mind',...(still.length>1?{listRows:still,listTitle:'Still open'}:{})}));
   return shut.length?said(shut):null;},
   // Canvas has it, or the list says so
   said=shut=>{
     const v=[...shut].sort((a,b)=>(isTurnedIn(b)-isTurnedIn(a))||(stamp(b.submittedAt)??b.dueAt??0)-(stamp(a.submittedAt)??a.dueAt??0))[0];
     return out(card(
       'find',
       [v],
       {itemId:v.id,...(v.courseId?{courseId:String(v.courseId)}:{})},
       v.title+(isTurnedIn(v)?' is turned in.':' is done.'),
       {answer:{label:v.title,value:isTurnedIn(v)?'Turned in':'Done'}}));
   };
  let m,x0='';
  if((m=FIN_OPEN.exec(t))){x0=(m.slice(1).find(Boolean)||'').trim();return FIN_THAT.test(x0)?null:FIN_EVERY.test(x0)||/^(?:done|finished)$/.test(x0)?null:about(workSaid(x0,s));}
  // ("what have i done", "done list": what was finished these two weeks, the newest first)
  if(FIN_LIST.test(t)){
    const at=v=>stamp(v.submittedAt)??stamp(v.gradedAt)??v.dueAt??0,
      rows=everyWork(s).filter(v=>!v.still&&!v.only&&(isTurnedIn(v)||v.own||at(v)<=now)&&at(v)>now-14*DAY).sort((a,b)=>at(b)-at(a));
    return out(rows.length?
      card(
        rows.length>1?'find':'open',
        rows.slice(0,3),
        {itemId:rows[0].id},
        'Done lately: '+rows.slice(0,3).map(v=>v.title).join(', ')+'.',
        {answerKind:'mind',...(rows.length>1?{listRows:rows.slice(0,12),listTitle:'Done lately'}:{})}):
      card('none',[],{},after('Nothing is marked done yet',next())));
  }
  // (a question: "is chem done", "did i finish chem")
  if((m=FIN_ASKED.exec(t))){x0=m[1].trim();return FIN_THAT.test(x0)||FIN_EVERY.test(x0)||FIN_NOT.test(' '+x0+' ')||/\b(?:i|you|we)\b/.test(x0)?null:about(workSaid(x0,s));}
  if(/^(?:is|are|was|were|am i|do(?! not)|does|did (?:i|you|we|they|it|he|she)|have (?:i|you|we)|has|had|what|when|which|how|why|who|where|can|could|would|should|will|lets?) /.test(t)&&!/^(?:can|could) you (?:mark|check|cross|tick) /.test(t))return null;
  const today=(skip,note='')=>{
    const cal=local(s);
    if(!cal)return null;
    const at=cal(now),
      night=at.minute<240?now-(at.minute+1200)*MIN:now,
      rows=nearest(open(s).filter(v=>v.dueAt!==null&&(cal(v.dueAt).day===at.day||v.dueAt>=night&&v.dueAt<=now)&&!skip?.has(v.id)),s);
    if(skip)return rows.length?out({...card('none',[],{},'Mark done: '+rows.map(v=>v.title).join(', ')+'.'+note),marks:rows,markTitle:'Mark done',markNote:'Due today',stay:true}):null;
   return rows.length>1?each(rows,'Mark done',{markNote:'Due today'}):rows.length?done(rows):out(card('none',[],{},after('Nothing else is due today. Nice work',next())));};
  if(FIN_ALL.test(t))return today();
  if((m=FIN_DAYS.exec(t))&&/ (?:done|finished|complete|completed) /.test(' '+t+' ')&&/ (?:homework|work|stuff|assignments|things|everything|all) /.test(' '+t+' ')){
    const w=r42Window(' '+m[1]+' ',s),rows=w?nearest(open(s).filter(v=>v.dueAt!==null&&v.dueAt>=w.from&&v.dueAt<w.to),s):[];
    if(rows.length)return rows.length>1?each(rows.slice(0,9),'Mark done',{markNote:firstUp('due '+m[1].replace(/^\w+day$/,w=>firstUp(w)))}):done(rows);
  }
  if((m=FIN_BUT.exec(t))&&/ (?:done|did|finished|completed|complete|got|in|submitted) /.test(' '+t+' ')){
    const parts=m[1].split(/ (?:and|or) /).map(p=>workSaid(p,s)),left=nearest(parts.flatMap(p=>p?.rows||[]).filter(v=>v.still),s);
    if(!parts.every(p=>p&&!p.missing&&!p.unknown)||!left.length)return null;
    const some=left.slice(0,3),note=' Still open: '+some.map(v=>v.title).join(', ')+'.';
    return today(new Set(left.map(v=>v.id)),note)||
      out(card(
        left.length>1?'find':'open',
        some,
        {itemId:left[0].id,...(left[0].courseId?{courseId:String(left[0].courseId)}:{})},
        left.length>1?'Still open: '+some.map(v=>v.title).join(', ')+'.':left[0].title+' is what is left.',
        {answerKind:'mind',...(left.length>1?{listRows:left,listTitle:'Still open'}:{})}));
  }
  if(FIN_WORKED.test(t)&&!FIN_NOT.test(' '+t+' '))return out(card('chat',[],{},after('Nice work',next())));
  let x='',verb='',me=false,bare=false,mark=false,loose=false;
  if((m=FIN_GAVE.exec(t))){me=!!m[1];verb='turned in';x=m[3];}
  else if((m=FIN_GOT.exec(t))){me=true;x=m[2];verb=m[3];}
  else if((m=FIN_TOLD.exec(t))){me=!!m[1];verb=m[2];x=m[3];bare=!me&&!/ with$/.test(verb);}
  else if(/^(?:please |can you |could you )*(?:mark|check|cross|tick) /.test(t)&&(m=FIN_MARK.exec(t))&&(m[2]||/ off\b/.test(t))){x=m[1];verb=m[2]||'done';mark=true;}
  else if((m=FIN_IS.exec(t))){x=m[1];verb=m[2];loose=!/ (?:is|are|was|were) /.test(t.slice(x.length));}
  {
    const more=finishMore(t);
    let only=null;
    if(more?.day){const d=/^(.+?) (?:on |this |for |due )?(today|tonight|tomorrow|(?:sun|mon|tues|wednes|thurs|fri|satur)day|sun|mon|tue|tues|wed|weds|thu|thur|thurs|fri|sat)$/.exec(more.x);if(d){more.x=d[1];only=r42Window(' '+d[2]+' ',s);}}
   const found=more&&!FIN_THAT.test(more.x.trim())?workSaid(more.x,s):null,
     named=found&&(more.off||!FIN_NOT.test(' '+more.x+' ')||found.rows?.length===1&&!found.course&&more.x.trim().includes(' '))?found:null,
     hit=named&&
       !named.missing&&
       !named.unknown&&
       named.rows.length&&
       !((more.off||more.over)&&(named.bare||FIN_DAY.test(' '+more.x.trim()+' ')))&&
       !(more.none&&named.kind&&!(named.course&&named.rows.filter(v=>v.still).length===1))?
       named:
       null;
   // ("gave okafor the hard copy": something of that teacher's class)
   if(!hit&&more){
     const w=/^(?:(?:ms|mr|mrs|dr|miss|coach) )?(\S+)$/.exec(more.who||'')||[],
       paper=/^(?:a |the |my )?(?:hard|paper|printed|signed)? ?(?:copy|paper|printout|sheet)$/.test(more.x.trim()),
       of=paper&&w[1]?teacherCourse(w[1],s):null,
       rest=of?nearest(open(s).filter(v=>String(v.courseId)===String(of.id)),s):[];
     if(rest.length)return rest.length===1?done(rest):each(rest.slice(0,9),'Which one in '+name(of)+'?');
   }
   if(hit){
     const of=more.who?teacherCourse(more.who,s):null,
       mine=of?hit.rows.filter(v=>String(v.courseId)===String(of.id)):[],
       rows=mine.length?mine:hit.rows,
       still=nearest(rows.filter(v=>v.still&&(!only||v.dueAt!==null&&v.dueAt>=only.from&&v.dueAt<only.to)),s);
     if(still.length)return done(still.slice(0,9));
     return more.off?null:said(rows);
   }
   // (it was told not to be done, and nothing here has that name: it does not go on the list)
   if(more?.told&&!FIN_THAT.test(more.x)&&more.x.split(' ').length<=6)return out(card('chat',[],{},'Okay. I don’t see that on your list.'),true);
   if(!x)return null;}
  x=x.trim();if(!x||FIN_THAT.test(x))return null;x0=x;
  if(/^(?:over with|handled|sorted|taken care of|off my plate|crushed|smashed|killed|demolished|destroyed|ate|cranked out|banged out|pounded out|powered through|polished off|caught up.*)$/.test(verb)){
    const hit=workSaid(x,s);
    if(!hit||hit.missing||hit.unknown||!hit.rows.some(v=>v.still))return null;
  }
  if(verb==='took'&&!/ (?:quiz|test|exam|midterm|final) /.test(' '+x+' '))return null;
  // (done with the timer or with studying, not with a piece of work: nothing to mark)
  if(FIN_TIME.test(x)&&/^(?:done|finished)/.test(verb)&&!workSaid(x,s)?.rows?.some(v=>v.still)){
    if(s.focus?.running||Number(s.focus?.endsAt)>now)return null;
    return out(card('chat',[],{},after('Nice work',next())));
  }
  // ("completed assignments", "submitted work": a list asked for)
  if(bare&&/^(?:assignments?|work|stuff|tasks|things|items|schoolwork)$/.test(x)||bare&&!/^(?:finished|done|did)$/.test(verb)&&/^(?:homework|assignments?)$/.test(x))return null;
  if(FIN_EVERY.test(x))return mark&&!/^(?:everything|it all|all)/.test(x)?null:today();
  const odd=FIN_NOT.test(' '+x+' '),whole=workSaid(x,s),hit=whole&&!whole.unknown?whole:(x.trim().includes(' ')?(()=>{
    const and=/ (?:and|plus|n|&|\+) /,said=and.test(x)?x.split(and):x.split(' ').filter(w=>!FIN_FILL.test(w)),parts=said.map(p=>workSaid(p,s));
    if(parts.length<2||parts.some(p=>!p||p.missing)||!and.test(x)&&parts.some(p=>!p.course))return null;
    const seen=new Set();
    return {many:true,rows:parts.flatMap(p=>p.rows).filter(v=>!seen.has(v.id)&&seen.add(v.id))};
  })():null)||whole;
  if(odd&&!(hit&&!hit.course&&!hit.missing&&hit.rows.length===1&&x.split(' ').length>1))return null;
  if(!hit){
   if(x.split(' ').every(w=>FIN_FILL.test(w)))return out(card('chat',[],{},'Which one did you finish?'));
   // (finished, and nothing of the student's has that name: a kind word, and no other work is offered for it)
   if(mark||loose||verb==='did'||bare&&verb==='done'||!/^[a-z0-9 ]+$/.test(x)||x.split(' ').length>6||/\b(?:studying|working|school|eating|life|biscuit|setup|setting|notes?|plan|planning|reminders?|cards?|deck|review|quiz|practice)\b/.test(x))
     return null;
   return out(card('chat',[],{},'Nice work. I don’t see that on your list.'),true);
  }
  if(hit.missing)return out(card('chat',[],{},noSuchCourse(hit.missing)));
  if(hit.unknown){
    if(verb==='did'&&!/^(?:my|the|our|all) /.test(x)||loose||/\b(?:quiz|question|answer|day|week|time|hours?|minutes?|extension|go|get|come|count|make)s?\b/.test(x))return null;
    const rest=nearest(open(s).filter(v=>String(v.courseId)===String(hit.course.id)),s);
    return rest.length?{...each(rest.slice(0,9),'Which one in '+name(hit.course)+'?'),unsure:true}:out(card('none',[],{},after('Nothing open in '+name(hit.course)+'. Nice work',next())),true);
  }
  const still=nearest(hit.rows.filter(v=>v.still),s),shut=hit.rows.filter(v=>!v.still);
  if(/ homework /.test(' '+x+' ')&&!hit.kind)still.sort((a,b)=>GRADE_KIND.quiz.test(a.title)-GRADE_KIND.quiz.test(b.title));
  if(still.length)return hit.many&&still.length>1?each(still,'Mark done'):done(still.slice(0,9));
  if(shut.length&&(!hit.course||hit.kind||!/[a-z]/.test(name(hit.course))))return said(shut);
  if(shut.length&&hit.course&&x.split(' ').some(w=>!FIN_FILL.test(w)&&!r42CourseWord(hit.course,w,s)))return said(shut);
  if(!hit.course)return hit.kind?out(card('none',[],{},after('No open '+hit.word,next()))):null;
  if(!hit.kind)return out(card('none',[],{},after('Nothing open in '+name(hit.course)+'. Nice work',next())));
  const rest=nearest(open(s).filter(v=>String(v.courseId)===String(hit.course.id)),s);
  return rest.length?each(rest.slice(0,9),'No open '+hit.word+' in '+name(hit.course),{markHead:'Or one of these'}):out(card('none',[],{},after('Nothing open in '+name(hit.course),next())));
 }
 // A mark that belongs to nothing in the line ("done with focus" on a vocabulary quiz) is not offered.
 function strayDone(out,line,s,session){
  if(out?.next?.action!=='complete'||String(out.understanding?.reason||out.routing?.reason||'')!=='linear-score')return null;
  const q=spell(line),item=everyWork(s).find(v=>v.id===String(out.next.fields?.itemId));
  if(!item||/ (?:it|that|this|them|these|those|one|first|second|third|last|next|selected|current) /.test(q)||String(session?.lastItemId||session?.itemId||'')===item.id)return null;
  if(/ (?:focus|focusing|timer|break|pomodoro|session|studying) /.test(q)&&/ (?:done|finished|end|over) /.test(q)&&(s.focus?.running||Number(s.focus?.endsAt)>(stamp(s.now)||Date.now())))
    return {line:'stop the timer'};
  const course=list(s.courses).find(v=>String(v.id)===String(item.courseId)),
    title=item.title.toLowerCase().split(/[^a-z0-9]+/),
    words=spell(mend(line,s)).trim().split(' ').filter(w=>
      !FIN_FILL.test(w)&&!/^(?:i|we|am|is|are|have|had|do|did|done|finish|finished|complete|completed|mark|check|off|as|please|local|locally|personal|planner|list|task|todo|turned|handed|submitted|now|just|already)$/.test(w));
  return words.some(w=>
    title.some(t=>t===w||w.length>=3&&t.length>=3&&(t.startsWith(w)||w.startsWith(t)))||course&&r42CourseWord(course,w,s)||kindOf(w)&&isKind(item,kindOf(w)))?
    null:
    {card:asEngine({action:'none',items:[],message:'Which one did you finish?',next:{action:'none',fields:{},label:'Continue'}},'stray-done')};
 }
 /* Reminders and errands, however they are said. "ping me 10 min before the quiz" is a reminder at that time; "dont forget my
    clarinet" and "remind me to study spanish" name no time, so he asks when, with Today and Tomorrow to press; "print permission
    slip" is an errand and goes on the list. A question ("remind me what is due") and a word of the app are neither. */
 const RM_LEAD='(?:(?:please|can you|could you|hey|hi|ok|okay|biscuit|also|and|yo) )*',RM_ME='(?:remind|ping|nudge|notify|alert|buzz|warn|text|tell|poke|bug) (?:me|us)',RM_N='(?:(?:(\\d{1,3}|a|an|one|two|three|the) )?(min|hour|day|days|night|week|morning)s? )',
  RM_BEFORE=[
    new RegExp('^ '+RM_LEAD+RM_ME+'(?: (?:like|about|maybe))? '+RM_N+'?(?:before|ahead of) (.+?) $'),
    new RegExp('^ '+RM_LEAD+RM_ME+' (?:about|of|for) (.+?) '+RM_N+'(?:before|ahead|early|prior)(?: (?:it|its due|it is due))? $'),
    new RegExp('^ '+RM_N+'before (.+?) '+RM_ME+' $')
  ],
  RM_TOLD=new RegExp('^ '+RM_LEAD+'(?:remind (?:me|us)|do not (?:let (?:me|us) )?forget|reminder)(?: (?:to|about|that|for))? (.+?)(?: please)? $'),
  RM_TIMED=/ (?:in|at|by|on|until|after|before|when|while|every|each|once|later|soon|next|tonight|today|tomorrow|morning|afternoon|evening|noon|midnight|weekend|week|month|daily|(?:sun|mon|tues|wednes|thurs|fri|satur)day|sun|mon|tue|tues|wed|weds|thu|thur|thurs|fri|sat|\d{1,2}(?::\d\d)?(?: ?(?:am|pm))|\d{1,2}:\d\d|\d+ (?:min|hour|days?|weeks?)) /,
  RM_NOT=/^(?:what|whats|when|whens|where|wheres|which|who|whos|how|hows|why|if|of|less|more|again|not|never|it|that|this|them|these|those|something|anything|stuff|things|everything|deadlines?|due dates?|alerts?|notifications?|homework|work|assignments?|me|you|a|an|the|to|about|biscuit|(?:my )?(?:homework|work|assignments?|deadlines?|due dates?|name))(?: |$)/,RM_FINE=/^(?:it|that|this) (?:is|was)|^(?:a|an|the) \S/;
 const plainCard=(action,items,fields,message,extra={})=>({action,items:list(items),message,next:{action,fields:fields||{},label:'Open'},...extra});
 // ("i need remember bring shoes friday", "rmbr sign form", "could you set something up so i remember to email her this weekend")
 const RM_SO=/^(?:.*\b(?:set|put|make|do) (?:something|smth|sth|it|a thing|an? alarm|an? alert)(?: up)?(?: for me)?,? )?so (?:that )?i (?:do not|don'?t|wont|won'?t|never) forget (?:to |about )?(.{3,})$|^.*\b(?:set|put|make) (?:something|smth|sth|it|a thing|an? alarm|an? alert)(?: up)?(?: for me)?,? so (?:that )?i (?:can )?remember (?:to |about )?(.{3,})$/i,RM_NEED=/^(?:(?:please|ok|so|also|hey) )*(?:i (?:need|have|must|want|gotta)(?: to)? )?(?:rmbr|remeber|rember|remmeber|remember) (?:to )?(?!me\b|us\b|when\b|what\b|how\b|that time\b|if\b|the time\b|my name\b|this\b|it\b)(.{3,})$/i;
 function remindOther(raw,s){
  if(/\?$/.test(raw)&&!/^\s*(?:hey|can|could|would|will|please)\b/i.test(raw)||/["“”;]/.test(raw))return '';
  const tail=t=>t.replace(/[\s,]+(?:cuz|cause|bc|because|since|or else|otherwise|so)\s+(?:i|ill|i'll|my)\b.*$/i,'').replace(/[\s?!.]+$/,'').trim();
  let m;
  if((m=/^\s*(?:(?:please|pls|can you|can u|could you|could u|would you|you|hey|biscuit|ok|like|just)[\s,]+)*(?:poke|bug|nag|hit|yell at|scream at|holler at|shout at|remember|remeber)\s+(?:me|us)\s+(about|to|of|for|at|around|in|on|when|before)\s+(.{2,})$/i.exec(raw)))
    return /^(?:when|before)$/i.test(m[1])||/^(?:at|around|in|on)$/i.test(m[1])&&!/\d|noon|midnight|mon|tue|wed|thu|fri|sat|sun|tom|tmr/i.test(m[2])?
      '':
      'remind me '+({of:'about',for:'about',around:'at'}[m[1].toLowerCase()]||m[1].toLowerCase())+' '+tail(m[2]);
  if((m=RM_SO.exec(raw)))return 'remind me to '+tail(m[1]||m[2]);
  // ("ping me 9pm flipgrid", "alarm 6am essay", "remind me at 9pm about the map")
  if((m=/^\s*(?:(?:please|pls|can you|could you|hey|set|make|an?)\s+)*(?:(?:remind|ping|buzz|nudge|text|notify|poke|bug|tell|alert)\s+me|alarm)\s+((?:(?:today|tonight|tomorrow|tmrw|(?:on\s+)?(?:mon|tues|wednes|thurs|fri|satur|sun)day)\s+)?(?:at\s+|for\s+)?\d{1,2}(?::\d\d)?\s?(?:am|pm)|(?:at\s+)\d{1,2}(?::\d\d)?)\s+(?:(about|for|to)\s+)?(?!am\b|pm\b|min|hour|hr|tomorrow\b|tonight\b|today\b|on\b|in\b|every\b|each\b|before\b)([a-z].{2,60}?)[\s.!]*$/i.exec(raw))&&!/^to$/i.test(m[2]||'')){
    const hit=workSaid(spell(mend(m[3],s)).trim(),s),work=hit&&!hit.missing&&!hit.unknown&&!hit.bare&&hit.rows.some(v=>v.still);
    if(work||m[2]||/alarm/i.test(raw))return 'remind me '+(work||m[2]?'about ':'to ')+m[3]+' '+(/\bat\b|\bfor\b/i.test(m[1])?m[1].replace(/\bfor\b/i,'at'):m[1].replace(/(\d)/,'at $1'));
  }
  // ("remind me essay 8pm", "remind me timeline tomorrow 5pm")
  if((m=/^\s*(?:(?:please|pls|can you|could you|hey|yo|ok)\s+)*remind\s+me\s+(?:(to|about|of)\s+)?(?!at\b|in\b|on\b|when\b|if\b|before\b|after\b|every\b)([a-z].{1,60}?)\s+((?:(?:today|tonight|tomorrow|tmrw|tmr|tmw|(?:on\s+)?(?:mon|tues|wednes|thurs|fri|satur|sun)day)\s+)?)(\d{1,2}(?::\d\d)?\s?(?:am|pm))[\s.!]*$/i.exec(raw))&&!/\b(?:at|by|from|before|after|until|till|due|for|and|to)$/i.test(m[2])&&!/^(?:tomorrow|today|tonight|tmrw|tmr)$/i.test(m[2])){
    const hit=workSaid(spell(mend(m[2],s)).trim(),s),work=/^(?:homework|hw)$/i.test(m[2])||hit&&!hit.missing&&!hit.unknown&&(hit.bare||hit.rows.some(v=>v.still));
    return 'remind me '+(m[1]&&!/^of$/i.test(m[1])?m[1].toLowerCase():work||m[1]?'about':'to')+' '+m[2]+' '+m[3]+'at '+m[4];
  }
  if((m=/^(\s*(?:(?:please|pls|can you|could you|hey|yo|ok)\s+)*remind\s+me\s+.{2,60}?)\s+(\d{1,2}(?::\d\d)?\s?(?:am|pm))\s+(today|tonight|tomorrow|tmrw|tmr|tmw|(?:on\s+)?(?:mon|tues|wednes|thurs|fri|satur|sun)day)[\s.!]*$/i.exec(raw))&&!/\b(?:at|by|from|before|after|until|till|due|for|and|to)$/i.test(m[1])&&!/^\s*(?:\w+\s+)*?remind\s+me\s+(?:at|in|on|when|if|before|after|every|tomorrow|today|tonight)\b/i.test(m[1]))
    return remindOther(m[1]+' '+m[3]+' '+m[2],s)||m[1]+' '+m[3]+' at '+m[2];
  // ("alarm for the bio test")
  if((m=/^\s*(?:(?:please|pls|can you|could you|set|make|put|need|i need|give me)\s+)*(?:an?\s+|the\s+)?alarm\s+(?:for|about|on)\s+(?:the\s+|my\s+)?(.{3,40}?)[\s.!]*$/i.exec(raw))){
    const hit=workSaid(spell(mend(m[1],s)).trim(),s),rows=hit&&!hit.missing&&!hit.unknown&&!hit.bare?hit.rows.filter(v=>v.still):[];
    if(rows.length)return 'remind me about '+nearest(rows,s)[0].title;
  }
  // ("remember to …" is already read; this is the short or the broken way to say it)
  if((m=RM_NEED.exec(raw))&&(/^(?:(?:please|ok|so|also|hey) )*(?:rmbr|remeber|rember|remmeber)\b/i.test(raw)||/\b(?:need|have|must|want|gotta) (?:rmbr|remeber|rember|remmeber|remember) /i.test(raw)))return 'remind me to '+tail(m[1]);
  return '';}
 function remindSaid(line,s){
  {const said=remindOther(String(line||'').trim(),s);if(said)return remindSaid(said,s)||{again:said};}
  // ("ping me b4 bed": when, and not yet what)
  {
    const bed=/^ (?:(?:please|can you|could you|hey|biscuit|ok) )*(?:remind|ping|nudge|notify|buzz|poke|bug|text|warn|alert) me (before (?:i (?:go to )?(?:bed|sleep)|bed|sleep|bedtime|dinner|school|class|practice|lunch|work)|after (?:school|dinner|class|practice|lunch|work)|when i (?:wake up|get home))(?: please)? $/.exec(spell(String(line||'').trim()));
    if(bed)return asEngine(plainCard('chat',[],{},'What should I remind you about '+bed[1].replace(/ i /,' you ')+'?'),'mind:remind-what');
  }
  const raw=String(line||'').trim().replace(/(^|[\s,])(?:u+h+m*|u+m+)(?=[\s,]+\S)[\s,]*/gi,'$1').replace(/(?<=\b(?:remind|reminder|remember)\b.{8,})[\s,]+(?:because|bc|cuz|cause|since|cus|coz)\s+(?:i|we|my|the|it|its|it's|last|there|he|she|they|our)\b.*$/i,'').replace(/(\breminder)\s+(?=\d{1,2}(?::\d\d)?\s?(?:am|pm|a|p)\b)/i,'$1 at ').replace(
    /[\s,]+(?:is|are|r|its)\s+due[\s.!]*$/i,
    m=>/\bbefore\b/i.test(String(line))?'':m);
  if(!raw||raw.length>140||/["“”;]/.test(raw)||!/\b(?:r[a-z]{3,7} (?:me|us|to)|r[a-z]{5,8} (?:in|at|for|on|by|tomorrow|tonight|tmrw|tn)|poke|bug|ping|nudge|notify|alert|buzz|warn|text|tell|forget|forgot|reminder|remind)\b/i.test(raw))return null;
  const cal=local(s),now=stamp(s.now)||Date.now();
  if(!cal)return null;
  let slip=false,
    q=spell(raw.replace(/^\s*remind(?:er)?\s*:\s*/i,'remind me to ')).replace(
      new RegExp('^ ('+RM_LEAD+')(r[a-z]{3,7}) (me|us|to) '),
      (all,lead,w,to)=>w!=='remind'&&w!=='reminder'&&mendDistance(w,'remind')<=2&&!everyWork(s).some(v=>v.title.toLowerCase().includes(w))?(slip=true,' '+lead+'remind '+(to==='to'?'me to':to)+' '):all);
  // ("can you bug me about my retainer", "please you remember me about the money for trip friday")
  const at=cal(now),wall=(day,minute)=>load('CanvasHarnessAgentClock','./agent-clock.js')?.wall?.(day,minute,s.timeZone||'America/New_York'),zone=s.timeZone?{timeZone:s.timeZone}:{};let m;
  for(const [i,re] of RM_BEFORE.entries())if((m=re.exec(q))){
   const [n,unit,x]=i===1?[m[2],m[3],m[1]]:[m[1],m[2],m[3]];
   if(FIN_THAT.test(x)||/ (?:and|then) /.test(' '+x+' '))return null;
   const hit=workSaid(x.replace(/^(?:my|the|our|a) /,''),s),rows=hit&&!hit.missing&&!hit.unknown?hit.rows.filter(v=>v.still&&v.dueAt!==null&&v.dueAt>now):[];
   if(!rows.length)return null;
    const count=/^\d/.test(n||'')?+n:({two:2,three:3})[n]||1,
      back=v=>unit==='night'||unit==='morning'?wall(addDays(cal(v.dueAt).day,unit==='night'?-1:0),unit==='night'?1140:450):v.dueAt-count*({min:MIN,hour:60*MIN,day:DAY,days:DAY,week:7*DAY}[unit]||60*MIN),
      v=nearest(rows.filter(v=>back(v)>now&&back(v)<v.dueAt),s)[0];
    if(!v){
      const first=nearest(rows,s)[0];
      return asEngine(
        plainCard('find',[first],{itemId:first.id,...(first.courseId?{courseId:String(first.courseId)}:{})},first.title+' is due '+r42Day(first,s)+'. That is sooner than that.'),
        'mind:remind-late');
    }
    const when=back(v),p=cal(when);
    return asEngine(
      plainCard(
        'reminder',
        [v],
        {operation:'create',title:v.title,at:when,itemId:String(v.id),leadMinutes:Math.round((v.dueAt-when)/MIN),...zone},
        'Remind you about '+v.title+', '+whenWords(p.day,p.minute,s)+'.'),
      'mind:remind-before');
  }
  // ("laundry reminder in 1 hr", "charger reminder tomorrow"; "mute reminders for 30 minutes", "no more reminders tonight" and "do i have
  //  reminders tomorrow" speak of the reminders themselves)
  if((m=/^\s*(?:(?:please|can you|could you)\s+)*(?:(?:set|make|give me|i need|need)\s+)?(?:an?\s+)?(.{2,40}?)\s+(r[a-z]{5,8})\s+(?:for\s+(?=tom|ton|mon|tue|wed|thu|fri|sat|sun))?((?:in|at|for|on|by|tomorrow|tmrw|tonight|tn|(?:mon|tues|wednes|thurs|fri|satur|sun)day|mon|tues?|wed|thu(?:rs?)?|fri|sat|sun)\b.+|tomorrow|tmrw|tonight|tn|(?:mon|tues|wednes|thurs|fri|satur|sun)day|mon|tues?|wed|thu(?:rs?)?|fri|sat|sun)\s*$/i.exec(raw))&&
    mendDistance(m[2].toLowerCase(),'reminder')<=2&&
    !/s$/i.test(m[2])&&
    !/^(?:mute|unmute|stop|pause|silence|skip|clear|remove|ignore|daily|weekly|another|one|quick)$/i.test(m[1])&&
    !/^\s*(?:show|open|hide|find|see|view|list|edit|change|turn|where|what)\b|\b(?:settings?|companion)\b/i.test(raw)&&
    !/\b(?:turn|my|the|all|no|next|first|edit|delete|move|show|cancel|change|snooze|a|new|any|each|every)$/i.test(m[1])){
    const hit=workSaid(spell(m[1]).trim(),s);
    return {again:'remind me '+(hit&&!hit.missing&&!hit.unknown&&hit.rows.some(v=>v.still)?'about ':'to ')+m[1]+' '+m[3]};
  }
  m=RM_TOLD.exec(q);
  if(!m)return null;
  const told=/ remind (?:me|us) /.test(q),x=m[1].trim(),own=raw.replace(/^.*?\b(?:forget|reminder|r[a-z]{3,7}(?:\s+(?:me|us))?)\b[\s,:]*(?:(?:to|about|that|for)\s+)?/i,'').replace(/[\s.!]+(?:pls|plz|please|ok|okay|thx|thanks)?[\s.!]*$/i,'').trim();
  if(/^(?:when|what) .+ (?:is|are) due$/.test(x))return {again:x};if(/^(?:\w+ )?(?:min|hour|day|week)s? (?:ahead|before|early|earlier|prior)$/.test(x))return null;   // "remind me when the essay is due"
  if(!own||own.length<2||x.length>90||RM_NOT.test(x)&&!RM_FINE.test(x))return null;
  // ("flashcards before the bio test": when, counted back from that work)
  {
    const b=/^(?:to )?(.+?) before (?:the |my |our )?(.+)$/.exec(x),
      hit=b&&!/ (?:in|at|every|when) /.test(' '+x+' ')?workSaid(b[2],s):null,
      v=hit&&!hit.missing&&!hit.unknown&&!hit.bare?nearest(hit.rows.filter(v=>v.still&&v.dueAt!==null&&v.dueAt>now),s)[0]:null;
   if(v){
     const own1=own.replace(/\s+(?:before|b4|bfore|bf)\s+(?:the |my |our )?.*$/i,'').replace(/^to\s+/i,'').trim(),
       d=cal(v.dueAt).day,
       choices=[['The night before',wall(addDays(d,-1),1140)],['An hour before',v.dueAt-60*MIN],['Tomorrow',wall(addDays(at.day,1),1020)]].filter(([label,t],i,all)=>
         Number.isFinite(t)&&t>now+10*MIN&&t<v.dueAt&&!(i===2&&cal(all[0][1]).day<=cal(t).day)).map(([
         label,
         t
       ])=>
         ({
           label,
           when:new Date(t).toLocaleString('en-US',{timeZone:s.timeZone||'America/New_York',weekday:'short',hour:'numeric',minute:'2-digit'}),
           action:'reminder',
           fields:{operation:'create',title:own1,at:t,...zone}
         })).slice(
         0,
         3);
    if(own1&&choices.length)
      return asEngine(
        plainCard('reminder',[],{operation:'create',title:own1},firstUp(own1)+'. When should I remind you?',{choices,ask:'When should I remind you?',askAbout:firstUp(own1)}),
        'mind:remind-when');}}
  {
    const eve=/^(.+?) (?:later )?(?:tonight|this evening)$/.exec(x),mine=own.replace(/\s+(?:later\s+)?(?:tonight|tonite|2nite|tn|this evening)$/i,'').replace(/^to\s+/i,'').trim();
    if(eve&&mine.length>1&&!RM_TIMED.test(' '+eve[1]+' ')){
      const hours=[1140,1200,1260,1320].filter(h=>h>at.minute+15).slice(0,3).map(h=>[h,wall(at.day,h)]).filter(([,t])=>Number.isFinite(t)&&t>now);
      if(hours.length)
        return asEngine(
          plainCard(
            'reminder',
            [],
            {operation:'create',title:mine},
            firstUp(mine)+'. When should I remind you?',
            {choices:hours.map(([h,t])=>({label:clockAt(h),when:'Tonight',action:'reminder',fields:{operation:'create',title:mine,at:t,...zone}})),ask:'When should I remind you?',askAbout:firstUp(mine)}),
          'mind:remind-when');
    }
  }
  // a time is named: read as "remind me to …", which knows times
  if(RM_TIMED.test(' '+x+' '))return told&&!slip?null:/ (?:when|while|every|each|once|before|after|if) /.test(' '+x+' ')?null:{again:'remind me to '+own};
  const named=workSaid(x,s),
    work=named&&!named.missing&&!named.unknown&&!named.bare&&!/^(?:to )?(?:do|start|finish|bring|ask|email|print|study|call|get|buy|take|turn|hand|submit|write|read)\b/.test(x)?
      named.rows.filter(v=>v.still):
      [],
    about=work.length===1?{title:work[0].title,itemId:String(work[0].id)}:{title:own},
    slots=[],
    soon=Math.ceil((at.minute+60)/30)*30,
    add=(label,day,minute)=>{
    const t=wall(day,minute);
    if(Number.isFinite(t)&&t>now)
      slots.push({
        label,
        when:new Date(t).toLocaleString('en-US',{timeZone:s.timeZone||'America/New_York',weekday:'short',hour:'numeric',minute:'2-digit'}),
        action:'reminder',
        fields:{operation:'create',...about,at:t,...zone}
      });
  };
  if(soon<=1320)add('Today',at.day,Math.max(soon,480));add('Tomorrow',addDays(at.day,1),540);if(!slots.length)return null;
  return asEngine(
    plainCard('reminder',[],{operation:'create',...about},firstUp(about.title)+'. When should I remind you?',{choices:slots,ask:'When should I remind you?',askAbout:firstUp(about.title)}),
    'mind:remind-when');
 }
 const ERRAND=/^ (?:(?:i |we )?(?:need|have|got|want) to |(?:i )?(?:must|should) |remember to |please )?(print|return|pick up|drop off|wash|sign|pack|buy|mail|renew|scan|fold|iron|vacuum|sweep|mow|water|feed|walk|charge|bake|fill out|take out|throw out|put away|call|bring|wear|email|clean|get|grab|order|refill|fix|pay|ask|text) (.+?) $/,ERRAND_OWN=/^(?:my|the|a|an|some|our|new|mom|dad|grandma|grandpa|mrs?|ms|dr|coach)(?: |$)/,
  ERRAND_NOT=/ (?:biscuit|pony|horse|pet|scenes?|themes?|packs?|companions?|skins?|looks?|names?|account|language|cursor|dock|banner|timer|focus|break|home|pages?|tab|panel|course|courses|class|classes|grades?|score|scores|calendar|planner|plan|plans|reminders|lists?|widgets?|modules?|font|size|colou?r|wallpaper|background|settings?|mode|dark|light|notifications?|alerts?|assignments?|homework|files?|syllabus|notes?|button|menu|sidebar|cards?|layout|schedule|week|due|it|this|that|these|those|them|me|you|everything|all|default|version|update|extension|canvas|ai|preview|screen|profile|account|pdf|help|hint|answers?|back|in|up|off|better|started|going|done|ready|sleep|bed|messages?|inbox|announcements?|email|what|when|how|if|because|btn|buton|table|pose|poses|disable|enable|on|draft|essay|paper|paragraph|thesis|intro|conclusion|meaning|explained|explain|definition|define|examples?|formula|slides|lecture|reading|worksheet|packet|quiz|test|unit|chapter) /;
 // the own-work card for a text of the student's own ("add …"), or null
 function ownCard(text,s){
   const cal=local(s),now=stamp(s.now)||Date.now(),rule=RULES.find(r=>r.id==='own-work');
   if(!cal||!rule)return null;
   const p=cal(now),line='add '+text,card=rule.answer(true,{s,line,q:spell(line),today:p.day,minute:p.minute,session:{},card:plainCard});
   return card?.action==='task'?asEngine(card,'own-work'):null;
 }
 // ("robotics is every wednesday so put it in, 3 to 5", "i have a shift saturday 11 to 4 can you put that in")
 const PUT_IN=/[\s,.]*\b(?:(?:so|and|pls|please|can you|could you|just) )*(?:put|add|write|save|log|stick) (?:that|it|this)(?: (?:in|on|down|there|up))?(?: (?:my |the )?(?:list|planner|calendar|schedule|plan))?(?: (?:please|pls|for me|thanks))*(?=$|[\s,.!?])/i;
 function putIn(line,s){
  const raw=String(line||'').trim();
  if(!raw||raw.length>110||/["“”;]/.test(raw)||!PUT_IN.test(raw))return null;
  const rest=raw.replace(PUT_IN,' ').replace(/^(?:(?:ok|okay|so|hey|also|and)\s+)*(?:i(?: have| got|'ve got|ve got)|we (?:have|got)|there(?:'s| is|s)|my)\s+(?:an? |the )?/i,'').replace(/\s(?:is|are|meets?|happens)\s+(?:now\s+)?(?=(?:every|each|on|at|mon|tue|wed|thu|fri|sat|sun|tomorrow|tmrw)\b)/i,' ').replace(/\bnow\b/gi,' ').replace(
    /[?!.]+$/,
    '').replace(
    /\s*,\s*/g,
    ' ').replace(
    /\s+/g,
    ' ').trim();
  if(rest.split(' ').length<2||!OWN_WHEN.test(' '+spell(rest)+' '))return null;
  const hit=workSaid(rest,s);
  return hit&&!hit.missing&&!hit.unknown&&!hit.bare&&hit.rows.some(v=>v.still)?null:ownCard(rest,s);
 }
 // ("robotics every monday at 4", "tutoring mondays 5pm": one that comes back goes on the list, not round one evening's plan)
 const COMES_BACK=/ (?:every|each) (?:other )?(?:day|week|weekday|school day|(?:sun|mon|tues|wednes|thurs|fri|satur)day|sun|mon|tue|tues|wed|weds|thu|thur|thurs|fri|sat) | daily | (?:sun|mon|tues|wednes|thurs|fri|satur)days /;
 const APPT=/^ (?:(?:my|the|a|an) )?(?:dentist|doctor|doctors|orthodontist|ortho|haircut|therapy|therapist|checkup|physical|eye doctor|eye exam|interview|driving test|vet|dermatologist|blood test)(?: (?:appointment|appt|visit))? (?:(?:on|this|next) )?(?:today|tonight|tomorrow|(?:sun|mon|tues|wednes|thurs|fri|satur)day|sun|mon|tue|tues|wed|weds|thu|thur|thurs|fri|sat) (?:at )?\d{1,2}(?::\d\d)?(?: ?(?:am|pm))? $/;
 function everyDay(raw,s){
  if(!raw||raw.length>80)return null;
  // ("saturdays: practice piano"; "laundry on my list"; "dentist wed 4:15")
  const days=/^((?:sun|mon|tues|wednes|thurs|fri|satur)day)s?\s*:\s*(\S.{2,60})$/i.exec(raw);if(days&&/s\s*:/i.test(raw))return ownCard(days[2]+' every '+days[1].toLowerCase(),s);
  const each=/^(every ?day|daily|each day|every (?:sun|mon|tues|wednes|thurs|fri|satur)day|(?:sun|mon|tues|wednes|thurs|fri|satur)days)\s+(?:at\s+)?(\d{1,2}(?::\d\d)?\s?(?:am|pm)?)\s+([a-z].{2,40})$/i.exec(raw);
  if(each&&!/^(?:am|pm|min|hour|to|is|are|what|how)\b/i.test(each[3]))return ownCard(each[3]+' '+each[1].replace(/^everyday$|^daily$/i,'every day')+' at '+each[2],s);
  const onto=/^(?:put |stick |get )?(.{3,50}?) (?:on|onto) (?:my|the) (?:list|to ?-?do(?: list)?|planner)(?: (?:please|pls|thanks|thx))?$/i.exec(raw);
  if(onto){
    const x=spell(onto[1]).trim(),hit=workSaid(x,s);
    return / (?:what|whats|is|are|anything|something|everything|nothing|how|which|who|it|that|this|them|these|still|not|left|show|add|remind|move|leave|keep|one|ones|stuff|things|work|homework|assignments?|due|late|done|finished) /.test(' '+x+' ')||x.split(' ').length>5||hit&&!hit.unknown||courseNamed(x,s)?
      null:
      ownCard(onto[1],s);
  }
  if(APPT.test(spell(raw)))return ownCard(raw.replace(/^(?:my|the|a|an)\s+/i,''),s);
  if(/["“”;:?]\s|\?$/.test(raw))return null;
  const q=spell(raw);
  if(/^ (?:add|put|new|task|make|create|schedule|block|set|save|write|note) /.test(q)||!COMES_BACK.test(q)||!new RegExp(' (?:'+EVENTS+') ').test(q)||/ (?:remind|plan|what|when|why|how|if|is|are|do|does|can|could|should|not|no|cancel|cancelled|skip|delete|remove|move|due|homework|because|need) /.test(q))
    return null;
  const card=ownCard(raw.replace(/^(?:i (?:have|got|go to)|i've got|we have|there(?:'s| is|s)|my)\s+/i,''),s);return card?.next?.fields?.repeat?card:null;}
 // nothing else could answer it, and it is a thing with its day or its hour: "moms birthday jan 29", "take vitamins 8am daily"
 const OWN_WHEN=/ (?:every|daily|weekly|today|tonight|tomorrow|noon|(?:sun|mon|tues|wednes|thurs|fri|satur)days?|sun|mon|tue|tues|wed|weds|thu|thur|thurs|fri|sat|(?:jan|feb|mar|apr|may|jun|jul|aug|sept?|oct|nov|dec)[a-z]* \d{1,2}|\d{1,2}(?::\d\d)? ?(?:am|pm)|\d{1,2}:\d\d|\d{1,2} \d{1,2}) /,
  OWN_LATE_NOT=/ (?:what|whats|when|whens|where|who|why|how|which|is|are|was|do|does|did|can|could|should|will|would|if|no|not|free|busy|due|late|missing|overdue|off|on|turn|show|open|hide|move|set|delete|remove|change|make|mark|switch|see|find|go|get|give|sort|start|stop|cancel|plan|replan|clear|reset|shift it|earlier|later|instead|else|nothing|everything|anything|all|only|just|break|holiday|vacation|sub|snow|grade|grades|score|test|quiz|exam|homework|essay|project|worksheet|study|studying|remind|reminder|note|notes|timer|focus|biscuit|canvas|and|or|but|suck|sucks|hate|love|boring|tired|ugh|worst|best|hard|easy|bad|good|fun|sad|long|tiring|rough) /;
 function ownLate(out,line,s){
  if((out?.next?.action||out?.action)!=='none'||!/^(?:I am not sure|Say a bit more|I do not know that one|No matching |I didn.t catch that|I don.t know that one)/.test(String(out.message||'')))
    return null;
  const raw=String(line||'').trim();
  if(!raw||raw.length>60||/[?;"“”]/.test(raw))return null;
  const q=spell(mend(raw,s)),words=q.trim().split(' ');
  if(words.length<2||words.length>9||!OWN_WHEN.test(q)||OWN_LATE_NOT.test(q)||ERRAND_NOT.test(q)||courseNamed(raw,s))return null;
  const card=ownCard(raw,s),name=String(card?.next?.fields?.name||'');
  if(!/[a-z]{3}/i.test(name)||new RegExp('^(?:'+'mon|tues|wednes|thurs|fri|satur|sun)day$','i').test(name))return null;
  const hit=workSaid(spell(name).trim(),s);return hit&&!hit.missing?null:{card};}
 // ("friday stuff", "next weeks workload", "2 hours tonight, can u put them in order", "add buy batteries")
 function plainlySaid(line,s){
  const raw=String(line||'').trim();
  if(!raw||raw.length>160||/["“”;]/.test(raw)||everyWork(s).some(v=>v.title.toLowerCase()===raw.toLowerCase()))return null;
  const q=spell(mend(raw,s)),words=q.trim().split(' ');
  let m;
  if((m=/^ (?:(?:ok|so|and|my|the|all|show me|list) )*(today|tonight|tomorrow|(?:mon|tues|wednes|thurs|fri|satur|sun)day|(?:this|next) week(?:end)?) ?s? (?:stuff|things|load|workload|work load|homework load|work)(?: (?:please|pls))? $/.exec(q)))return {again:'whats due '+m[1]};
  const DAYS='(?:mon|tues|wednes|thurs|fri|satur|sun)day',plainly=c=>{if(!c)return null;const {why,...card}=c;return asEngine(card,why||'mind:asked');};
  if(/^ (?:(?:the|my|all|todays|tonights|today|tonight|what is|anything|stuff|things|homework|work|due|everything) )*(?:midnight (?:stuff|things?|ones?|deadlines?|work|homework|assignments?|submissions?)|due (?:at |by |before )?midnight)(?: (?:today|tonight))? $/.test(q))return {again:'whats due today'};
  if((m=new RegExp('^ (?:(?:everything|all|stuff|just|homework|work) )*(?:from now (?:to|until|through)|until|through|up to) (tomorrow|'+DAYS+')(?: (?:night|morning|evening))? $').exec(q)))return plainly(dateSaid(' everything through '+m[1]+' ',s,raw));
  if((m=new RegExp('^ (?:(?:so|wait|ok|and|there is|i have|we have|i got|is there) )*nothing (?:(?:is|else|due|for|on|this|at all) )*(today|tonight|tomorrow|next week|this week|(?:this |the )?weekend|'+DAYS+')(?: (?:right|correct|huh|yeah|yes|then|or))* $').exec(q)))return {again:'whats due '+m[1].replace(/^(?:the )?weekend$/,'this weekend')};
  if((m=/^ (?:please )?add (?:to )?((?:buy|get|call|email|text|pick up|drop off|print|wash|pack|return|charge|pay|order|bring|clean) .+?) $/.exec(q))&&words.length<=9&&!/ (?:to (?:my|the|biscuit)|widget|scene|theme|class|course|page|link|note|timer|event) /.test(q)){
    const card=errandSaid(raw.replace(/^\s*(?:please\s+)?add\s+(?:to\s+)?/i,''),s);
    if(card)return card;
  }
  // ("add the gov lab to my study plan": that lab, a part of it each day)
  if((m=/^ (?:please )?(?:add|put|include) (?:the |my )?(.+?) (?:to|in|into|on) (?:my |the )?study (?:plan|schedule)(?: please)? $/.exec(q))){
    const hit=workSaid(m[1],s),
      now=stamp(s.now)||Date.now(),
      v=hit&&!hit.missing&&!hit.unknown&&!hit.bare?nearest(hit.rows.filter(v=>v.still&&v.dueAt!==null&&v.dueAt>now),s)[0]:null;
    if(v)return {again:'study plan for '+v.title};
  }
  if(/ (?:put|get|sort|arrange|organi[sz]e|line up) (?:(?:them|it|that|these|those|this|everything|all|of|my|the|homework|work|stuff|assignments|in|up) )+(?:an? |the |some )?(?:(?:best|good|right) )?order(?: .{0,30})? $/.test(q)&&!/ (?:canvas|cards?|widgets?|tabs?|courses|classes|dashboard|list by|files) /.test(q))return {again:'plan tonight'};
  if(/^ (?:(?:please|can you|could you|just|ok|so) )*(?:give|make|tell|show|need|want|i need|i want) (?:me )?(?:an? |the |some )?(?:(?:good|best|right) )?order (?:for|to do|of) .{3,60} $/.test(q)&&!/ (?:canvas|cards?|widgets?|tabs?|food|pizza|dashboard) /.test(q))return {again:'plan tonight'};
  if(words.length<=10&&/(?:^| )(?:just |please |you |can you |could you |will you )*(?:pick|choose|decide)(?: (?:(?:one|something|anything|it)(?: for me)?|for me)) $/.test(q)&&!/ (?:theme|scene|color|colour|wallpaper|look|pet|companion|name|font|or|did|i|which|what|who|topic|partner|book|song) /.test(q))return {again:'what should i do first'};
  if((m=/ help (?:me |us )?(?:to |with )?(?:organi[sz](?:e|ing)|plan(?:ning)?|sort(?:ing)?(?: out)?|figure out|schedul(?:e|ing)|manag(?:e|ing)) (?:(?:all|out|my|the|of|this|these) )*(homework|work|stuff|week|day|time|night|assignments|everything|schedule|workload|weekend)(?: (.{0,60}))? $/.exec(q))&&!/ (?:essay|paragraph|notes|paper|ideas|outline|files?|canvas|dashboard|backpack|room|locker) /.test(q))return {again:/week$/.test(m[1])||/ (?:week|until|by|through|before|weekend) /.test(' '+(m[2]||'')+' ')?'plan this week':'plan tonight'};
  return null;}
 function errandSaid(line,s){
  const raw=String(line||'').trim(),told=putIn(raw,s)||everyDay(raw,s);
  if(told)return told;
  if(!raw||raw.length>90||/[?:;"“”]/.test(raw))return null;
  const q=spell(raw),m=ERRAND.exec(q);
  if(!m)return null;
  const [,verb,x]=m,own=' '+x+' ',owed=/^ (?:(?:i |we )?(?:need|have|got) to |(?:i )?(?:must|should) |remember to )/.test(q);
  if(/^(?:email|bring|wear|call|text|ask)$/.test(verb)&&(verb!=='bring'||!ERRAND_OWN.test(x))&&!owed&&!(verb!=='email'&&/ (?:today|tonight|tomorrow|(?:sun|mon|tues|wednes|thurs|fri|satur)day|sun|mon|tue|tues|wed|weds|thu|thur|thurs|fri|sat) $/.test(own)))
    return null;
  if(verb==='email'&&!owed)return null;
  if(ERRAND_NOT.test(owed&&/^(?:email|call|text|bring)$/.test(verb)?own.replace(/ (?:me|back|up) /,' '):own)||
    /^(?:in|out|up|on|off|me|to|over|down)(?: |$)/.test(x)||
    x.split(' ').length>8||
    /^(?:clean|get|grab|order|refill|fix|pay|ask)$/.test(verb)&&!owed&&!ERRAND_OWN.test(x)&&!/ (?:signed|printed|fixed|washed|cleaned|refilled|renewed|cut) $/.test(own))
    return null;
  const cal=local(s),now=stamp(s.now)||Date.now(),rule=RULES.find(r=>r.id==='own-work');
  if(!cal||!rule)return null;
  const thing=x.replace(/ (?:today|tonight|tomorrow|(?:on |by )?(?:sun|mon|tue|tues|wed|weds|thu|thur|thurs|fri|sat)[a-z]*|at \d.*)$/,''),hit=workSaid(thing,s);
  if(hit&&!hit.missing&&!hit.unknown&&hit.rows.some(v=>v.still))return null;
  const p=cal(now),
    text=raw.replace(/^(?:please\s+)?(?:(?:i|we)\s+)?(?:(?:need|have|got|want)\s+to\s+|gotta\s+|must\s+|should\s+|remember\s+to\s+)?/i,''),
    card=rule.answer(true,{s,line:'add '+text,q:spell('add '+text),today:p.day,minute:p.minute,session:{},card:plainCard});
  return card?.action==='task'?asEngine(card,'own-work'):null;
 }
 /* Everyday questions about the list, each one read from what every word of the line is for: "bio this week", "am i free saturday",
    "the 8pm one", "hw for friday not math", "shortest one first", "what can wait", "wat page for algebra", "oldest late one",
    "can i use a calculator on the math test". A line that is somebody's title, a note or a reminder is never one of them. */
 const ASK_FILL=/^(?:what|which|whens?|when|show|me|list|open|see|give|tell|find|check|that|this|these|those|the|a|an|my|our|all|of|in|on|for|at|with|from|by|to|is|are|was|do|does|did|i|we|you|it|be|there|have|has|had|got|get|need|must|should|can|could|will|would|want|homework|work|assignments?|schoolwork|classwork|stuff|things?|tasks?|todo|due|dates?|deadlines?|anything|any|some|something|everything|left|open|pending|remaining|still|next|now|right|else|coming|up|please|thanks|thank|kindly|even|owe|gave|give|gives|us|assigned|turn|hand|submit|deliver|before|after|hey|hi|hello|biscuit|ok|okay|so|and|just|rest|today|tonight|tomorrow|week|weekend|class|classes|course|lol|again|going|happening|(?:sun|mon|tues|wednes|thurs|fri|satur)day|sun|mon|tue|tues|wed|weds|thu|thur|thurs|fri|sat)$/,
  ASK_LEAD=/^ (?:(?:hi|hey|hello|yo|ok|okay|um|uh|so|wait|please|biscuit|can you|could you|would you|will you|show me|tell me|give me|i want to see|i need to see|let me see|lemme see|quick question|also|and) )+/,ASK_TAIL=/(?: (?:please|thank you|thanks|lol|right now|now|again|bro|bruh|dude|though|tho|exactly))+ $/,
  wallAt=(day,minute,s)=>load('CanvasHarnessAgentClock','./agent-clock.js')?.wall?.(day,minute,s.timeZone||'America/New_York'),
  nameOf=v=>v.shortName||v.nickname||v.name,within=(rows,w)=>rows.filter(v=>v.dueAt!==null&&v.dueAt>=w.from&&v.dueAt<w.to).sort((a,b)=>a.dueAt-b.dueAt),
  spanOf=(w,q)=>!w?' in the next 7 days':w.span==='day'?(w.label==='today'?(/ tonight /.test(q)?' tonight':' today'):w.label==='tomorrow'?' tomorrow':' on '+w.label):' '+w.label,
  listed=(rows,lead,title,s,extra={})=>({...r42List({card:plainCard,s},rows,lead,title),why:'mind:r42-asked',...extra}),
  single=(v,message,extra={})=>plainCard('find',[v],{itemId:String(v.id),...(v.courseId?{courseId:String(v.courseId)}:{})},message,extra);
 // one course and the days: "apes this week", "chem nxt week", "could you show me my english homework for this week"
 function courseWindow(q,s,raw){
   if(/ (?:when|how|why|where|who) (?:can|should|could|will|do|does|did) /.test(q)||/ (?:before|after|by|gave|turned|handed) /.test(q))return null;
   const w=r42Window(q,s);
   if(!w)return null;
   const words=q.trim().split(' '),extra=words.filter(x=>!ASK_FILL.test(x));
   if(!extra.length||extra.length>5||words.length>16)return null;
   const course=courseNamed(raw,s)||courseNamed(q,s);
   if(!course||twinCourses(raw,course,s).length||!extra.every(x=>r42CourseWord(course,x,s)))return null;
   return {...r42WorkAnswer({win:w,course},{card:plainCard,s,q,line:raw}),why:'mind:r42-asked'};
 }
 // the page's own order: late within 14 days and what is coming, by date; then no date; then late for longer, the newest first
 const homeSort=(rows,s)=>{
   const now=stamp(s.now)||Date.now(),part=v=>v.dueAt===null?1:v.dueAt<now-14*DAY?2:0;
   return [...rows].sort((a,b)=>part(a)-part(b)||(part(a)===2?-1:1)*((a.dueAt??0)-(b.dueAt??0)));
 };
 // the whole class, when a word asks for what is left in it: "still owe living env", "what do we have in french"
 function courseLeft(q,s,raw){
   if(!/ (?:still|owe|left|have|got|stuff|gave|everything|assigned|homework|pending|todo) /.test(q)||/ (?:an? )?[abcdf] $| an? [abcdf] | (?:grade|passing|failing) /.test(q)||/ owe /.test(q)&&!/ still /.test(q)||/ (?:when|how|why|where|who|did|before|after|by|test|tests|quiz|labs?|essays?|papers?|projects?|worksheets?|readings?|discussions?) /.test(q)||r42Window(q,s))
     return null;
   const words=q.trim().split(' '),extra=words.filter(x=>!ASK_FILL.test(x));
   if(!extra.length||extra.length>5||words.length>14)return null;
   const course=courseNamed(raw,s)||courseNamed(q,s);
   if(!course||twinCourses(raw,course,s).length||!extra.every(x=>r42CourseWord(course,x,s))||!/ (?:still|owe|what|gave|even|we|us|assigned) /.test(q))return null;
   const rows=homeSort(open(s).filter(v=>String(v.courseId)===String(course.id)),s);
   return rows.length?listed(rows,'open in '+nameOf(course),nameOf(course)+': what is left',s):{...r42WorkAnswer({win:null,course},{card:plainCard,s,q,line:raw}),why:'mind:r42-asked'};
 }
 // ("lab collisions": the title "Lab: Collisions", its words in another order)
 function titleSaid(q,s){
   const sorted=t=>String(t).toLowerCase().split(/[^a-z0-9]+/).filter(Boolean).sort().join(' '),said=q.trim().split(' ');
   if(said.length<2||said.length>7)return null;
   const key=said.slice().sort().join(' '),hits=everyWork(s).filter(v=>!v.only&&sorted(v.title)===key);
   return hits.length===1&&plain(hits[0].title).trim()!==q.trim()?{again:hits[0].title}:null;
 }
 // ("science test" with biology and physics: that kind in both of them)
 function subjectBoth(q,s){
   const words=q.trim().split(' ');
   if(words.length>7||/ (?:grade|when|how|why|done|finished|did) /.test(q))return null;
   const w=words.find(w=>Object.hasOwn(FAMILY_OF,w)),fam=w&&FAMILY_OF[w];
   if(!fam||courseNamed(q,s)||w!=='science'&&shareWord(w,s))return null;
   const hits=list(s.courses).filter(c=>FAMILY[fam].test(fam==='science'?nameLow(c).replace(/computer science/gi,' '):nameLow(c)));
   if(hits.length<2)return null;
   const kind=kindOf(words.filter(x=>x!==w).join(' '));
   if(!words.every(x=>x===w||ASK_FILL.test(x)||kind&&kind[0].test(' '+x+' ')))return null;
   const now=stamp(s.now)||Date.now(),
     win=r42Window(q,s),
     rows=open(s).filter(v=>
       hits.some(c=>String(c.id)===String(v.courseId))&&
         (!kind||kind[2]==='homework'||isKind(v,kind))&&
         (v.dueAt===null||(win?v.dueAt>=win.from&&v.dueAt<win.to:v.dueAt>=now-14*DAY))).sort((a,b)=>
       (a.dueAt??Infinity)-(b.dueAt??Infinity)),
     where=' in '+hits.map(nameOf).join(' and ');
   return rows.length?listed(rows,'open'+where,firstUp(w)+(kind?' '+(kind[2]||''):''),s):plainCard('chat',[],{},'Nothing open'+where+'.');
 }
 // days and no class, in more words than the short ones the lists know: "which things i must deliver on thursday", "next week stuff"
 function daysOnly(q,s,raw){
  if(/^ (?:everything|(?:is|are|do i have|is there|have i got) (?:there )?(?:something|some things|stuff)(?: still)?) (?:still )?due $|^ (?:(?:so |and )?what(?: else)? is|anything|anything else|what do i have|what have i got) (?:still )?left $/.test(q))
    return {...r42WorkAnswer({win:null,course:null},{card:plainCard,s,q,line:raw}),why:'mind:r42-asked'};
  const words=q.trim().split(' ');
  if(/ (?:when|how|why|where|who|did|gave|before|by|plan|everything) /.test(q)||!/ (?:due|homework|work|assignments?|stuff|things?|anything|something|deliver|submit|turn in|hand in|what|have) /.test(q)||!words.every(x=>ASK_FILL.test(x)||/^(?:morning|afternoon|evening|night|first|long|early)$/.test(x)))return null;
  // ("after the long weekend": the week that follows)
  if(/ after (?:the |this |that )?(?:long )?weekend /.test(q))return {...r42WorkAnswer({win:t2Window(' next week ',s),course:null},{card:plainCard,s,q:' next week ',line:raw}),why:'mind:r42-asked'};
  if(/ after /.test(q))return null;
  const w=r42Window(q,s);
  if(!w)return null;
  const part=/ (?:in the )?(morning|afternoon) /.exec(q);
  if(part&&w.span==='day'){
    const day=w.day,
      rows=within(open(s),part[1]==='morning'?{from:w.from,to:wallAt(day,720,s)}:{from:Math.max(w.from,wallAt(day,720,s)),to:wallAt(day,1080,s)}),
      lead='due'+spanOf(w,q).replace(' tonight',' today')+' '+(w.label==='today'?'this ':'')+part[1];
    return rows.length?listed(rows,lead,firstUp(lead),s):plainCard('chat',[],{},'Nothing is '+lead+'.');
  }
  return words.length>6||/ (?:saturday|sunday|sat|sun) |^ anything (?:tonight|today|tomorrow) | (?:next|this) (?:week|weekend) |^ (?:what|which) (?:(?:things?|work|homework|assignments?) )?(?:i|we) /.test(q)?
    {...r42WorkAnswer({win:w,course:null},{card:plainCard,s,q,line:raw}),why:'mind:r42-asked'}:
    null;}
 // the busiest day of a week
 function busiestDay(q,s){
   const m=/ (busiest|heaviest|worst|hardest|craziest|fullest|most busy|lightest|easiest|quietest|least busy|freest) (?:day|night) /.exec(q);
   if(!m||/ (?:my life|ever|today was) /.test(q))return null;
   const cal=local(s),now=stamp(s.now)||Date.now(),w=r42Window(q,s)||{from:now,to:now+7*DAY,label:'in the next 7 days',span:'ahead'},rows=within(open(s),w);
   if(!rows.length)return plainCard('chat',[],{},'Nothing is due'+spanOf(w.span==='ahead'?null:w,q)+'.');
   const by=new Map();
   for(const v of rows){const d=cal(v.dueAt).day;by.set(d,[...by.get(d)||[],v]);}
   const light=/^(?:l|e|q|fr)/.test(m[1]),
     load=x=>x.reduce((n,v)=>n+v.minutes,0),
     pick=[...by].sort((a,b)=>light?a[1].length-b[1].length||load(a[1])-load(b[1]):b[1].length-a[1].length||load(b[1])-load(a[1]))[0],
     today=cal(now).day,
     name=pick[0]===today?'today':pick[0]===addDays(today,1)?'tomorrow':dayName(pick[0]);
   return {
     ...listed(pick[1],'due '+(/^t(?:od|om)/.test(name)?'':'on ')+name,firstUp(m[1])+': '+name,s),
     message:firstUp(name)+' is the '+m[1]+' day: '+pick[1].length+' thing'+(pick[1].length===1?'':'s')+' due. '+pick[1].slice(0,3).map(v=>r42Name(v,s)).join(', ')+'.'
   };
 }
 // the open work of one kind: "which labs are left", "any essays"
 function kindLeft(q,s){
   const words=q.trim().split(' '),
     kind=words.length<=9&&/ (?:labs?|essays?|papers?|projects?|worksheets?|discussions?|presentations?) /.test(q)?
       / (?:discussions?|presentations?|worksheets?|essays|papers|projects) /.test(q)?[null,/discussion/.test(q)?/\bdiscuss/i:/worksheet/.test(q)?/\b(?:worksheet|ws\b|wksh?t\b)/i:/essay|paper/.test(q)?/\b(?:essay|paper)\b/i:/project/.test(q)?/\bproject/i:/\bpresent/i,'']:kindOf(q):
       null,
     word=kind&&/ (labs?|essays?|papers?|projects?|worksheets?|discussions?|presentations?) /.exec(q)[1];
   if(!kind||!/ (?:left|any|which|still|all|list|due|coming|upcoming|have) /.test(q)||/ (?:when|how|why|where|who|did|start|write|the|my|this one|that|it|before|after|by) /.test(q.replace(/ (?:all )?(?:the|my) (?=\w+s )/,' '))||!/s$/.test(word)&&!/ any /.test(q))return null;
   if(!words.every(x=>ASK_FILL.test(x)||x===word||/^(?:upcoming|report|reports)$/.test(x)))return null;
   const now=stamp(s.now)||Date.now(),
     w=r42Window(q,s),
     rows=open(s).filter(v=>isKind(v,kind)&&(v.dueAt===null||(w?v.dueAt>=w.from&&v.dueAt<w.to:v.dueAt>=now-14*DAY))).sort((a,b)=>
       (a.dueAt??Infinity)-(b.dueAt??Infinity));
   return rows.length?
     listed(rows,'left'+(w?spanOf(w,q):'')+' ('+word+')',firstUp(/s$/.test(word)?word:word+'s')+(w?spanOf(w,q):' left'),s):
     plainCard('chat',[],{},'No open '+(/s$/.test(word)?word:word+'s')+(w?spanOf(w,q):'')+'.');
 }
 // everything late, in more words: "zeros i can fix", "stuff i never handed in", "which ones did i forget to turn in"
 function lateAll(q,s,raw){
   const zero=/ (?:zeros?|zeroes|0s|missing (?:assignments?|work|homework|stuff|ones|things)) /.test(q),never=/ (?:never|did not|have not|forgot to|forget to) (?:even |actually )?(?:hand(?:ed)? ?in|turn(?:ed)? ?in|submit(?:ted)?|do|done|did|finish(?:ed)?) /.test(q);
   if(!zero&&!never||/ (?:tell|warn|alert|notify|remind|always|before|computer|turned in|handed in|fixed|done with|mark|policy|penalty|teacher|because|why|email|message|note|calculator) /.test(q.replace(/ (?:never|have not) (?:even |actually )?(?:turned|handed) in /,' ')))return null;
   const course=courseNamed(raw,s),
     rest=q.trim().split(' ').filter(x=>
       !ASK_FILL.test(x)&&!/^(?:zeros?|zeroes|0s|missing|never|not|forgot|forget|handed|handedin|turned|submitted|done|did|finish|finished|fix|make|even|actually|ones?|late|two|three|four|five|six|many|how|says?|insane|counselor|mom|dad|\d+)$/.test(x)&&!(course&&r42CourseWord(course,x,s)));
   if(rest.length>(q.trim().split(' ').length>9?4:0))return null;
   return {again:course?nameOf(course)+' missing':'what am i missing'};
 }
 function howLate(q,s){
   const m=/^ how (?:late|overdue|behind) (?:is |are |was |am i (?:on|with) )?(?:the |my )?(.+?)(?: (?:now|already))? $/.exec(q);
   if(!m||/^(?:am i|can|is it|it|do|does|i)\b/.test(m[1]))return null;
   const hit=workSaid(m[1],s),
     v=hit&&!hit.missing&&!hit.unknown?nearest(hit.rows.filter(v=>v.still),s).sort((a,b)=>(a.dueAt??Infinity)-(b.dueAt??Infinity))[0]:null,
     now=stamp(s.now)||Date.now(),
     cal=local(s);
   if(!v||v.dueAt===null)return null;
   if(v.dueAt>now)return single(v,v.title+' is not late. It is due '+r42Day(v,s)+'.',{answer:{label:v.title,value:'Not late'}});
   const days=Math.round((Date.parse(cal(now).day+'T12:00Z')-Date.parse(cal(v.dueAt).day+'T12:00Z'))/DAY),said=days>0?days+' day'+(days===1?'':'s')+' late':'Late since '+clockText(v.dueAt,s);
   return single(v,v.title+': '+said.toLowerCase()+' ('+r42Day(v,s)+').',{answer:{label:v.title,value:said}});
 }
 // plans asked for in other words: "sort my night", "split this week up", "make me a schedule"
 function planAsked(q,s,raw){
   if(/^ (?:what|which|where|wat|how) (?:(?:do|to|i|should|shall|one|thing|start|begin|with|am|supposed|even|the heck|the hell|on earth) )*(?:first|start|begin)(?: with| on this| on all this)? $/.test(q))return {again:'what should i do first'};
   // ("redo my plan no chem": the plan again, and that class left out)
   const no=/^ (?:redo|remake|replan|change|fix|update|new|make a new) (?:(?:my|the|a) )?(?:(?:plan|schedule)(?: (?:for )?(?:tonight|today))? )?(?:but )?(?:without|no|minus|except|skip|not) (?:the |my |any )?(.+?)(?: (?:homework|work|stuff))? $/.exec(q),left=no&&courseNamed(no[1],s);
   if(left)return {again:'plan tonight without '+(nameOf(left).toLowerCase().match(/[a-z]{3,}/)||[nameOf(left).toLowerCase()])[0]};
   // ("i have rehearsal till 7 … can you fit my stuff in")
   const till=/ (?:fit|squeeze|get|work) (?:(?:my|all|the|in|of) )*(?:stuff|homework|work|assignments|everything|studying)(?: (?:all|in|somewhere))+ /.test(q)&&/ (?:till|until|til) (\d{1,2}(?::\d\d)?(?: ?(?:am|pm))?) /.exec(q);if(till)return {again:'practice until '+till[1]};
   const m=/^ (?:(?:arrange|organi[sz]e|sort|order|plan out|map out|figure out|split|spread|divide|break|structure|lay out|set up|prioriti[sz]e|rank|space) (?:out |up )?(?:my |the |this |tonights |all my |all the |all )*(night|evening|day|afternoon|week|weekend|homework|work|stuff|workload|assignments|this|it|these|them|em|everything|please)(?: (?:up|out|for me|please|into pieces|for (?:tonight|this week|the week|the weekend)))*(?: so (?:i am|it is|that|i do) .*)?|(?:make|build|give|write|create|draw|draw up|do|want|need|i need|i want) (?:me |us |up )*(?:a |an |my |the )?(?:study |homework |work |new |good )*(?:schedule|timetable|plan)(?: (?:for|of|to do) (?:my |the |this )?(night|tonight|evening|day|today|week|weekend|homework|work|tomorrow))?(?: (?:from )?(?:(?:now|today) )?(?:until|to|through|up to) (?:tomorrow|(?:mon|tues|wednes|thurs|fri|satur|sun)day|the weekend)(?: (?:morning|night|evening|afternoon))?)?) $/.exec(q);
   if(!m)return null;
   const of=m[1]||m[2]||'';
   return {
     again:/week$/.test(of)||/ week /.test(q)||/ (?:until|to|through) (?:(?:mon|tues|wednes|thurs|fri|satur|sun)day|the weekend) /.test(q)||/^(?:this|it|these|everything)$/.test(of)&&/ (?:spread|split|space|divide) /.test(q)?'plan this week':/weekend/.test(q)?'plan the weekend':/tomorrow/.test(of)?'plan tomorrow':'plan tonight'
   };
 }
 /* A date or a stretch of days in other words: "anything on 12/18", "whats due by the 18th", "day after tomorrow", "everything
    through friday", "later this week", "thursday not tomorrow the one after". The rest of the line is an ask, or names a class. */
 const MONTHS=['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'],WEEKDAY='(?:sun|mon|tues|wednes|thurs|fri|satur)day|sun|mon|tues?|weds?|thu(?:rs?)?|fri|sat',
  DATE_SAID=new RegExp(' (?:(on|by|until|through|before|due) )?(?:(?:'+WEEKDAY+') )?(?:the )?(?:(\\d{1,2})/(\\d{1,2})(?:/\\d{2,4})?|('+MONTHS.join('|')+')[a-z]* (?:the )?(\\d{1,2})(?:st|nd|rd|th)?|(\\d{1,2})(?:st|nd|rd|th)) '),
  DAY_AFTER=/ (?:the )?(?:day after tomorrow|overmorrow) /,
  REST_WEEK=/ (?:(?:the )?rest of (?:the |this )?week|(later) (?:this|in the|on in the) week|(?:the )?remainder of (?:the |this )?week) /,
  THROUGH=new RegExp(' (?:(?:(?:between|from) )?(?:now|today) (?:and|to|until|through|up to)(?: like)?|until|through|up to|up until|up through) (?:the )?(?:end of (?:the |this )?)?(week|weekend|tomorrow|'+WEEKDAY+')(?: (?:night|evening|morning|afternoon))? '),
  WEEK_ON=new RegExp(' (?:('+WEEKDAY+') (?:of )?next week|next week(?: on)? ('+WEEKDAY+')) '),
  TWO_DAYS=new RegExp(' (?:on )?(today|tonight|tomorrow|'+WEEKDAY+')(?: night)? (?:and|plus) (?:(?:also|then|what|is|due|on|for|things?|the|stuff) )*(tomorrow|'+WEEKDAY+')(?: night)? '),
  NOT_THIS=new RegExp(' ('+WEEKDAY+') (?:but )?not (?:tomorrow|today|this (?:one|week|coming one|coming))(?: (?:but )?(?:the )?(?:(?:one|week) )?(?:after(?: that| it)?|next one|next week|next))? ');
 function dateSaid(q,s,raw){
  if(/ (?:when|how|why|where|who|did|gave|plan|grade|grades|score|free|busy|practice|remind|add|quiet|not (?!tomorrow|today|this)|no) /.test(q)||q.trim().split(' ').length>18)return null;
  const cal=local(s),now=stamp(s.now)||Date.now();
  if(!cal)return null;
  const today=cal(now).day,dow=new Date(today+'T12:00Z').getUTCDay(),want=w=>['sun','mon','tue','wed','thu','fri','sat'].findIndex(x=>w.startsWith(x)),end=d=>wallAt(addDays(d,1),0,s);
  let m,from=now,to=0,label='',day='',lead='';
  // ("whats due tomorrow and also whats due on friday")
  if((m=TWO_DAYS.exec(q))&&!(/^to/.test(m[1])&&m[1]!=='tomorrow'&&m[2]==='tomorrow')&&/ (?:due|homework|work|assignments?|stuff|things?|anything|have|what) /.test(q)){
    const at=w=>w==='today'||w==='tonight'?today:w==='tomorrow'?addDays(today,1):addDays(today,(want(w)-dow+7)%7||7),
      name=d=>d===today?'today':d===addDays(today,1)?'tomorrow':dayName(d),
      two=[...new Set([at(m[1]),at(m[2])])].sort(),
      rest=q.replace(m[0],' ').trim().split(' ').filter(Boolean),
      course=rest.length?courseNamed(rest.filter(w=>!ASK_FILL.test(w)).join(' '),s):null;
   if(two.length===2&&rest.every(w=>ASK_FILL.test(w)||/^(?:like|umm?|also|both|days)$/.test(w)||course&&r42CourseWord(course,w,s))){
     const rows=two.flatMap(d=>within(open(s),{from:d===today?now:wallAt(d,0,s),to:end(d)})).filter(v=>!course||String(v.courseId)===String(course.id)),
       lead='due '+two.map(name).join(' and ')+(course?' in '+nameOf(course):'');
     return rows.length?listed(rows,lead,firstUp(lead),s):plainCard('chat',[],{},'Nothing is '+lead+'.');
   }}
  if((m=WEEK_ON.exec(q)))day=addDays(today,(8-dow)%7||7),day=addDays(day,(want(m[1]||m[2])+6)%7);
  else if((m=NOT_THIS.exec(q)))day=addDays(today,((want(m[1])-dow+7)%7||7)+(/^ .* not this week/.test(q)&&(want(m[1])-dow+7)%7>1&&want(m[1])<dow?0:7));
  else if((m=DAY_AFTER.exec(q)))day=addDays(today,2);
  else if((m=REST_WEEK.exec(q))){const last=addDays(today,(7-dow)%7);from=m[1]&&last!==today?wallAt(addDays(today,1),0,s):now;to=end(last);lead=m[1]?'later this week':'the rest of the week';}
  else if((m=THROUGH.exec(q))&&(/^ (?:(?:between|from) )?(?:now|today) /.test(m[0])||/ (?:everything|all|anything|due|homework|work|assignments?|stuff|deadlines?) /.test(q))){
    const d=m[1]==='week'?addDays(today,(7-dow)%7):m[1]==='weekend'?addDays(today,(7-dow)%7):m[1]==='tomorrow'?addDays(today,1):addDays(today,(want(m[1])-dow+7)%7||7);
    to=end(d);
    lead='through '+(m[1]==='week'?'the week':m[1]==='weekend'?'the weekend':m[1]==='tomorrow'?'tomorrow':dayName(d));
  }
  else if((m=DATE_SAID.exec(q))){
    let mo=m[2]?+m[2]:m[4]?MONTHS.indexOf(m[4])+1:0,d=+(m[3]||m[5]||m[6]),[y,mm,dd]=today.split('-').map(Number);
    if(d<1||d>31||mo>12||m[2]&&mo<1)return null;
    if(!mo){mo=d<dd?mm+1:mm;if(mo>12){mo=1;y++;}}else if(mo<mm&&mm-mo>6)y++;
    day=y+'-'+String(mo).padStart(2,'0')+'-'+String(d).padStart(2,'0');
    if(Number.isNaN(Date.parse(day+'T12:00Z'))||day<today)return null;
   if(/^(?:by|until|through|before)$/.test(m[1]||'')){to=m[1]==='before'?wallAt(day,0,s):end(day);lead=(m[1]==='until'?'through':m[1])+' '+dayDate(day,today);day='';}}
  else return null;
  const rest=q.replace(m[0],' ').trim().split(' ').filter(Boolean),course=rest.length?courseNamed(rest.filter(w=>!ASK_FILL.test(w)).join(' '),s):null;
  if(!rest.every(w=>ASK_FILL.test(w)||/^(?:one|umm?|like|exact|exactly)$/.test(w)||course&&r42CourseWord(course,w,s)))return null;
  if(day)
    return {
      ...r42WorkAnswer(
        {win:{from:day===today?now:wallAt(day,0,s),to:end(day),label:day===today?'today':day===addDays(today,1)?'tomorrow':dayDate(day,today),span:'day',day},course},
        {card:plainCard,s,q,line:raw}),
      why:'mind:r42-asked'
    };
  const rows=within(open(s),{from,to}).filter(v=>!course||String(v.courseId)===String(course.id)),where=course?' in '+nameOf(course):'';
  return rows.length?listed(rows,'due '+lead+where,'Due '+lead+where,s):plainCard('chat',[],{},'Nothing is due '+lead+where+'.');
 }
 // a day a week off is known by its name, a later one by its date
 const dayDate=(day,today)=>
   (Date.parse(day+'T12:00Z')-Date.parse(today+'T12:00Z'))/DAY<7?dayName(day):new Date(day+'T12:00Z').toLocaleDateString('en-US',{timeZone:'UTC',weekday:'short',month:'short',day:'numeric'});
 // ("is the map lab thurs or fri", "dbq outline date"): one piece of work, and when it is due
 const WHICH_DAY=new RegExp('^ (?:(?:wait|so|ok|and|ugh|hey|um|also|but) )*(?:is|are|was) (?:the |my |our |that )?(.+?) (?:due )?(?:(?:still|on) )*(?:today|tonight|tomorrow|'+WEEKDAY+') or (?:(?:on )?(?:today|tonight|tomorrow|'+WEEKDAY+')|not|nah|(?:did|is|was|has|have) .{2,30}) $'),ITS_DATE=/^ (?:(?:the|my|our) )?(.+?) (?:due )?(?:date|deadline|due day) $/;
 function whichDay(q,s){
  const m=WHICH_DAY.exec(q)||ITS_DATE.exec(q);
  if(!m||/^(?:due|save the|the|what is the|what|exact|to|up to|out of|play|first|expiration|birth|end|start)$/.test(m[1])||/ (?:what|which|when|due|change|move|set|next|all|every|every) /.test(' '+m[1]+' '))return null;
  const hit=workSaid(m[1],s);
  if(!hit||hit.missing||hit.unknown||hit.bare)return null;
  const now=stamp(s.now)||Date.now(),rows=nearest(hit.rows.filter(v=>v.still&&v.dueAt!==null),s),ahead=rows.filter(v=>v.dueAt>=now),v=ahead[0]||rows[0];
  if(!v)return null;
  return single(v,v.title+' is due '+r42Day(v,s).replace(/^was due/,'')+'.',{answer:{label:v.title,value:firstUp(r42Day(v,s))}});
 }
 /* The same ask in words of its own, said once more in the words the lists and plans know. */
 const EASY_WORD={easy:'easiest',quick:'quickest',short:'shortest',small:'smallest',little:'smallest',fast:'quickest',long:'longest',hard:'hardest',tough:'hardest',big:'biggest'},
   DRAG=/ (?:(?:is|are|was) )?(?:dragging|bringing|pulling|hurting|killing|tanking|ruining|destroying|wrecking|lowering|sinking|messing up|hurts|kills|tanks) /;
 function otherWords(q,s,raw){
  let m;const words=q.trim().split(' ');
  // plans: "whats the move tonight", "what order should i do my homework in"
  if((m=/^ (?:(?:so|ok|okay|yo) )*what is (?:the |our |my )?(?:move|moves|game plan|gameplan|plan of attack)(?: (?:for )?(tonight|today|tomorrow|this week|(?:this |the )?weekend))? $/.exec(q)))return {again:/weekend/.test(m[1]||'')?'plan the weekend':'plan '+(m[1]||'tonight')};
  if(/ (?:what|which|best|right|good) order | order (?:should|do|to) /.test(q)&&words.every(w=>/^(?:in|what|which|the|best|right|good|is|order|do|should|must|can|to|i|we|make|my|these|this|all|for|of|homeworks?|work|assignments?|stuff|them|it|everything|things|tonight|today|a|does|go|start|finish)$/.test(w)))return {again:'plan tonight'};
  if((m=/ (?:the )?(easy|quick|short|small|little|fast|long|hard|tough|big) (?:ones?|stuff|things?|work|homework|assignments?) (?:(?:out of the way|done|over with) )?first /.exec(q))&&words.length<=16&&!/ (?:not|never|did|why|how long) /.test(q))return {again:EASY_WORD[m[1]]+' first'};
  // grades: "whats dragging me down", "science a 90 yet"
  if(DRAG.test(q)&&/^ (?:(?:so|ok|and) )*(?:what|which) /.test(q)&&q.replace(DRAG,' ').trim().split(' ').every(w=>/^(?:so|ok|and|what|which|class|classes|one|course|subject|is|me|my|us|the|down|up|grades?|gpa|average|avg|overall|most|right|now|for)$/.test(w)))
    return {again:'whats my lowest grade'};
  if((m=/^ (?:(?:is|are|did|has|have|am i|do i have|i have|got|my|our|the) )*(.+?) (?:(?:up|back|get|got|gotten|hit|reached|at|above|over|past|to|still|in|a|an|the) )*(?:[5-9]\d|100)(?: percent)? (?:yet|already|now|still) $/.exec(q))){
    const course=courseNamed(m[1],s);
    if(course&&m[1].split(' ').every(w=>r42CourseWord(course,w,s)))return {again:'what is my '+nameOf(course)+' grade'};
  }
  // ("i still need to do the psych lab": the lab itself, when it is on the list)
  if((m=/^ (?:i |we )?still (?:need|have) to (?:do|finish|start|turn in|hand in|submit) (?:the |my |our )?(.+?) $/.exec(q))){
    const hit=workSaid(m[1],s),kind=kindOf(m[1]),rows=hit&&!hit.missing&&!hit.unknown&&(!hit.bare||kind)?hit.rows.filter(v=>v.still&&(!hit.bare||isKind(v,kind))):[];
    if(rows.length===1)return single(rows[0],r42Name(rows[0],s)+'.',{answerKind:'mind'});
    if(rows.length>1)return listed(nearest(rows,s),'still open',firstUp(m[1]),s);
  }
  if((m=/^ (.+?) (?:before|by) (?:the |this |next )?(?:weekend|tomorrow|(?:mon|tues|wednes|thurs|fri|satur|sun)day) $/.exec(q))&&words.length<=6&&!/ (?:remind|finish|do|study|start|read|add|plan|due|what|when|can|could|will|if|is|are) /.test(q)){
    const hit=workSaid(m[1],s),rows=hit&&!hit.missing&&!hit.unknown&&!hit.bare&&!hit.kind?hit.rows.filter(v=>v.still):[];
    if(rows.length===1)return single(rows[0],r42Name(rows[0],s)+'.',{answerKind:'mind'});
  }
  if((m=/^ (?:do i have|have i got|is there|am i getting|did i get|i have|got) an? ([abcdf]) (?:in|for|on|at) (?:any|anything|any of (?:them|my classes)|any class|any classes|anywhere)(?: (?:yet|right now|at all))* $/.exec(q)))return classMarks(' how many '+m[1]+' do i have ',s,true);
  if((m=/^ (?:which|what|any)(?: ones?| of them)?(?: (?:are|is|do i have|that are))? ((?:under|below|less than|lower than|over|above|more than|higher than|at least) (?:an? )?(?:[4-9]\d|100|[abcd]))(?: (?:right now|percent))? $/.exec(q)))return classMarks(' which classes are '+m[1]+' ',s);
  if((m=/^ (?:(?:what is|what|my|the|show|me|check|see) )*(.+?) (?:pct|percent|percentage|avg|average|mark)(?: (?:right now|so far|now))? $/.exec(q))){
    const course=courseNamed(m[1],s);
    if(course&&m[1].split(' ').every(w=>r42CourseWord(course,w,s)))return {again:'what is my '+nameOf(course)+' grade'};
  }
  if((m=/^ what is my (lowest|highest|best|worst)(?: one| right now)? $/.exec(q)))return {again:({best:'highest',worst:'lowest'}[m[1]]||m[1])+' grade'};
  // ("i would like to know my current note in the photography course": a grade, in many languages)
  if((m=/^ (?:(?:i would like|i want|i need|can i|could i|i wish) to (?:know|see|check) |what is |show me |tell me |how is )?(?:my|the) (current |actual |final |last )?note (?:in|for|of) (?:the |my )?(.+?)(?: (?:course|class|subject))? $/.exec(q))&&(m[1]||!/^ (?:my|the) /.test(q))){
    const course=courseNamed(m[2],s);
    if(course)return {again:'what is my '+nameOf(course)+' grade'};
  }
  if((m=/^ how (?:is|are) (?:my|the) (?:grades?|average|avg|mark) (?:looking |doing |going |now )*(?:in|for) (.+?) (?:after|since|now that|because|with|cause|bc) .+ $/.exec(q))){
    const course=courseNamed(m[1],s);
    if(course&&m[1].split(' ').every(w=>r42CourseWord(course,w,s)))return {again:'what is my '+nameOf(course)+' grade'};
  }
  if((m=/^ (?:what|where) is (?:my )?(.+?) (?:at|sitting|sitting at|standing|standing at) $/.exec(q)||/^ how (?:i am|am i) doing (?:in|at|with) (?:my |the )?(.+?) $/.exec(q))){
    const course=courseNamed(m[1],s);
    if(course&&m[1].split(' ').every(w=>r42CourseWord(course,w,s)))return {again:'what is my '+nameOf(course)+' grade'};
  }
  // ("i only got like 20 min what can i finish")
  if((m=/ (\d{1,3}) (min|hour)(?: .{0,24})? what (?:can|could|should) i (?:finish|do|get done|knock out|get through|fit in|squeeze in) $/.exec(q)))return {again:'what can i finish in '+m[1]*(m[2]==='hour'?60:1)+' min'};
  // what comes first: "most important thing", "bio lab or algebra first"
  if(/ (?:most|more|really|super) (?:urgent|important|pressing) | (?:urgent|top priority|highest priority|biggest priority) /.test(q)&&words.every(w=>/^(?:what|which|is|the|my|most|more|really|super|urgent|important|pressing|thing|things|one|ones|top|highest|biggest|priority|homework|work|assignments?|stuff|task|to|do|right|now|today|tonight|this|week|for|me|should|i|first|anything|are)$/.test(w)))return {again:'most urgent one'};
  if((m=/^ (?:(?:ok|so|um|hmm|wait) )*(?:(?:should|do|shall|must|can) i |what (?:should i do|first|do i do) (?:first )?|which (?:one |is )?(?:first )?)?(?:(?:do|start|start with|work on|study for|study|finish|begin with) )?(?:the |my )?(.+?) or (?:(?:do|start|start with|work on|study for|study|finish|begin with) )?(?:the |my )?(.+?) first $/.exec(q))){
    const now=stamp(s.now)||Date.now(),pick=x=>{
      const hit=workSaid(x,s);
      return hit&&!hit.missing&&!hit.unknown?nearest(hit.rows.filter(v=>v.still),s):[];
    },A=pick(m[1]),B=pick(m[2]).filter(v=>v.id!==A[0]?.id);
   if(A.length&&B.length){
     const soon=v=>v.dueAt===null?Infinity:v.dueAt<now?now+DAY:v.dueAt,[v,w]=[A[0],B[0]].sort((a,b)=>soon(a)-soon(b));
     return single(
       v,
       v.title+' first. It '+(v.dueAt===null?'has no date.':v.dueAt<now?r42Day(v,s)+'.':'is due '+r42Day(v,s)+'.')+' Then '+w.title+'.',
       {answer:{label:v.title,value:'First'+(v.dueAt===null?'':', '+(v.dueAt<now?'':'due ')+r42Day(v,s))}});
   }}
  // ("for econ i think its the graphs one and something else is that right": the class, to look for oneself)
  if((m=/^ (?:(?:ok|okay|so|wait|and|um) )*(?:for|in) (?:my |the )?(\S+(?: \S+)?) (?:i think |is it |do i |i |it is |there is |we )(?:.* )?(?:right|correct|is that (?:it|all|everything)) $/.exec(q))){
    const course=courseNamed(m[1],s)||courseNamed(m[1].split(' ')[0],s);
    if(course)return {...r42WorkAnswer({win:null,course},{card:plainCard,s,q,line:raw}),why:'mind:r42-asked'};
  }
  // ("my flight is friday morning so what do i need finished before that")
  if((m=/ (tomorrow|(?:mon|tues|wednes|thurs|fri|satur|sun)day)(?: (?:morning|afternoon|night|evening))? .*(?:what|which|everything|anything) (?:\S+ ){0,3}(?:need|have|should|must|got)(?: \S+){0,4} (?:before|by) (?:that|then) $/.exec(q)))return dueBefore(' what is due before '+m[1]+' ',s,'whats due before '+m[1]);
  // ("i have a game sunday so whats due that day")
  if((m=/ (tomorrow|(?:mon|tues|wednes|thurs|fri|satur|sun)day)(?: (?:morning|afternoon|night|evening))? .*(?:what|which|anything|homework|stuff)(?: \S+){0,3} due (?:on )?(?:that (?:day|night)|then)(?: .*)? $/.exec(q)))return {again:'whats due '+m[1]};
  // ("if i finish tonights stuff whats the next thing after that": the first day after this one with something due)
  if(/^ (?:(?:ok|so|and) )*(?:if|when|once|after|say) (?:i |we )?(?:finish|finished|do|did|get done with|am done with|have done|done with) (?:all )?(?:of )?(?:the |my )?(?:today|todays|tonight|tonights|this)(?: (?:stuff|work|homework|assignments?|ones?|things?))? (?:then )?what (?:is|do i have|comes|should i do|do i do)(?: \S+){0,6} $/.test(q)&&/ (?:next|after|then) /.test(q)){
    const cal=local(s),
      now=stamp(s.now)||Date.now(),
      from=cal&&wallAt(addDays(cal(now).day,1),0,s),
      v=from&&open(s).filter(v=>v.dueAt!==null&&v.dueAt>=from).sort((a,b)=>a.dueAt-b.dueAt)[0];
    if(v){
      const day=cal(v.dueAt).day;
      return {
        ...r42WorkAnswer(
          {win:{from:wallAt(day,0,s),to:wallAt(addDays(day,1),0,s),label:day===addDays(cal(now).day,1)?'tomorrow':dayDate(day,cal(now).day),span:'day',day},course:null},
          {card:plainCard,s,q,line:raw}),
        why:'mind:r42-asked'
      };
    }
  }
  // late: "unsubmitted from last week", "monday thing i skipped"
  if(/ (?:unsubmitted|not (?:submitted|(?:turned|handed) in)) /.test(q)&&words.every(w=>/^(?:unsubmitted|not|submitted|turned|handed|in|what|which|is|are|was|were|the|my|all|any|everything|anything|stuff|work|homework|assignments?|things?|ones?|from|for|last|this|week|weeks|month|yet|still|show|me|list|i|have|has|been|that)$/.test(w)))return {again:'what am i missing'};
  if((m=/^ (?:what (?:was|is) )?(?:the |that |my )?((?:mon|tues|wednes|thurs|fri|satur|sun)day|yesterday)s? (?:thing|one|ones|assignment|homework|work|stuff) (?:that )?i (?:skipped|missed|forgot|blew off|ignored|never (?:did|finished|turned in)|did not (?:do|finish|turn in|submit|hand in)|have not done)(?: (?:about|to do|to turn in))? $/.exec(q))){
    const cal=local(s),now=stamp(s.now)||Date.now();
    if(cal){
      const day=v=>cal(v.dueAt).day,
        late=open(s).filter(v=>v.dueAt!==null&&v.dueAt<now).sort((a,b)=>b.dueAt-a.dueAt),
        hits=late.filter(v=>m[1]==='yesterday'?day(v)===addDays(cal(now).day,-1):dayName(day(v)).toLowerCase()===m[1]),
        near=hits.filter(v=>v.dueAt>=now-7*DAY),
        rows=near.length?near:hits;
      return rows.length===1?single(rows[0],r42Name(rows[0],s)+'.',{answerKind:'mind'}):rows.length?listed(rows,'late from '+firstUp(m[1]),'Late from '+firstUp(m[1]),s):{again:'what am i missing'};
    }
  }
  // ("where did whitlock put that z score table i cant find it")
  if((m=/^ where (?:did|does|has) (.+?) (?:put|post|posted|upload|uploaded|leave|left|keep|hide) (?:the |that |our |those |this |his |her )?(.+?)(?: (?:i (?:can not|cannot|cant|can t|could not) find it|at|again|on canvas|online|for us))* $/.exec(q))){
    const got=fileSaid(' '+m[2]+' ',s,m[2])||fileSaid(' open '+m[2]+' ',s,'open '+m[2]);
    if(got)return got;
    const course=courseNamed(m[1],s)||teacherCourse(m[1],s);
    if(course)return {again:'open '+nameOf(course)+' files'};
  }
  // a teacher's class: "what did okafor assign us", "teacher of french give homework?"
  if((m=/^ (?:what (?:did|has|does|is)|did|has|what|anything|something) (.+?) (?:post|posted|posting|announce|announced|put up)(?: (?:anything|something|us|for us|new|today|this week|lately|yet|recently))* $/.exec(q))){
    const course=courseNamed(m[1],s)||teacherCourse(m[1],s);
    if(course&&!/ (?:grades?|scores?|when|if) /.test(q)&&!/^(?:you|i|we|they|he|she|it)$| (?:to|on|reply|replied|comment|respond|like) /.test(m[1].includes(' ')?' '+m[1]+' ':m[1])&&!/ (?:did|has) .* new /.test(q))
      return {again:'announcements in '+nameOf(course)};
  }
  if((m=/^ what (?:all )?(?:did|does|has) (.+?) (?:give|gave|given|assign|assigned|set|post|posted|want)(?: (?:us|me|you all))?(?: (?:for homework|to do|today|this week))? $/.exec(q)||/^ (?:(?:did|does) )?(?:(?:my|the|our) )?teacher of (.+?) (?:give|gave|gives|given|assign|assigned|assigns)(?: (?:us|me))?(?: (?:any|some))? (?:homework|work|anything|something) $/.exec(q)||/^ (?:did|has|does|is) (.+?) (?:give|gave|given|assign|assigned|assigning|set) (?:us |me |you )?(?:anything|something|any homework|any work|homework|work|stuff)(?: (?:new|else|today|this week|due|for homework|yet|tonight|for tonight))* $/.exec(q))){
    const course=courseNamed(m[1],s)||teacherCourse(m[1],s);
    if(course&&!/^(?:you|i|we|they|he|she|it)$/.test(m[1])&&!/^ what (?:did|does|has) .+ (?:give|gave|given) me $/.test(q))
      return {...r42WorkAnswer({win:null,course},{card:plainCard,s,q,line:raw}),why:'mind:r42-asked'};
  }
  if((m=/^ (?:not|no) (?:the |any )?(tests?|quizzes|quiz|projects?|essays?|readings?|labs?)(?: and)? (?:just|only) (?:the |my )?(.+?) $/.exec(q)))return leavingOut(' '+m[2]+' no '+m[1]+' ',s,m[2]+' no '+m[1]);
  // what to study: the tests ahead, the next one first
  if(/^ what (?:(?:do|should|must|can) i|to|i should|am i supposed to|test should i|do i need to) (?:be )?(?:study|studying|review|reviewing|revise|revising)(?: (?:for|first|next|tonight|today|right now))* $/.test(q)){
    const now=stamp(s.now)||Date.now(),
      rows=open(s).filter(v=>v.dueAt!==null&&v.dueAt>=now&&v.dueAt<now+14*DAY&&(isKind(v,kindOf('test'))||isKind(v,kindOf('quiz')))).sort((a,b)=>a.dueAt-b.dueAt);
    return rows.length?rows.length===1?single(rows[0],'Next to study for: '+r42Name(rows[0],s)+'.',{answerKind:'mind'}):listed(rows,'to study for','To study for',s):{again:'what should i do first'};
  }
  // what a work is worth
  if((m=/^ (?:how (?:much|many (?:points|pts)) (?:is|are|does|was)|what is) (.+?) (?:worth|out of|count(?: for)?) $/.exec(q)||/^ how many (?:points|pts) (?:is|are|was|for|in|on) (.+?) $/.exec(q))){
    const hit=workSaid(m[1].replace(/^(?:the|my|our) /,''),s),
      rows=hit&&!hit.missing&&!hit.unknown&&!hit.bare?nearest(hit.rows,s):[],
      v=rows.find(v=>v.still)||rows[0],
      own=v&&[...list(s.assignments),...list(s.workItems)].find(x=>String(x.id)===v.id),
      pts=Number(own?.pointsPossible??own?.points_possible??own?.points);
    if(v&&Number.isFinite(pts)&&pts>0)
      return plainCard(
        'find',
        [v],
        {itemId:String(v.id),...(v.courseId?{courseId:String(v.courseId)}:{}),answerField:'pointsPossible',pointsPossible:pts},
        v.title+' is worth '+pts+' point'+(pts===1?'':'s')+'.',
        {answer:{label:v.title,value:pts+' point'+(pts===1?'':'s')}});
  }
  // first thing tomorrow
  if((m=/^ (?:(?:what is|the|my) )*(?:first|1st) (?:thing|one)(?: due)?(?: in the morning)? (?:on )?(tomorrow|(?:mon|tues|wednes|thurs|fri|satur|sun)day)(?: morning)? $/.exec(q)))return {again:'whats due '+m[1]};
  // "how cooked am i", "bouta crash out"
  if(/^ (?:(?:so|ok|bro) )*(?:how (?:cooked|screwed|doomed|dead|behind|far behind|swamped) am i|am i (?:cooked|screwed|doomed))(?: (?:for )?(?:tonight|today|this week|right now))* $/.test(q))return {again:'how much do i have left'};
  if(words.length<=9&&/ (?:crash(?:ing)? out|i am (?:so |lowkey |actually )?(?:cooked|losing it|dying|drowning|done for)|(?:about|going) to (?:cry|lose it|scream)|mental breakdown|freaking out) /.test(q)&&!/ (?:not|what|when|which|how|if|test|quiz|laughing) /.test(q)&&!courseNamed(raw,s))return {again:'im stressed'};
  if(/ (?:miss|missed) (?:some |a lot of |a few |my )?(?:work|homework|assignments?|stuff|things) /.test(q)&&/ (?:which|what) (?:ones?|is it|are they|assignments|was it)?/.test(q)&&!/ (?:policy|excused|email|happens) /.test(q)||/^ (?:did|do) i (?:forget|miss) (?:to do )?(?:something|anything|any(?: work| homework| assignments?)?) $/.test(q))return {again:'what am i missing'};
  if((m=/^ (.+?) (?:pop )(quiz|quizzes|test) (.+?) $/.exec(q)))return {again:(m[1]+' '+m[2]+' '+m[3]).replace(/ or (?:something|anything)(?= |$)/,'')};
  if((m=/^ (?:(?:just|please|can i|i|let me|we) )*(?:give me|gimme|need|take|taking|want|get|have|got) (?:like |about )?(\d{1,2})(?: min)? to (?:chill|breathe|breath|rest|relax|decompress|myself|cool down|cool off|stretch|eat|scroll|nap)(?: (?:out|please|real quick))* $/.exec(q)))return {again:'take a '+m[1]+' min break'};
  // "brb 5", "gonna grind calc for 50 then chill for 10", "study spanish for 30"
  if((m=/^ (?:brb|bbl|back in|afk)(?: (?:in|for))? (\d{1,2})(?: min)? $/.exec(q)))return {again:'take a '+m[1]+' min break'};
  if((m=/^ (?:(?:ok|so|i am|we are|going to|lets|let us|i will|just|about to|i want to|i need to) )*(?:grind|study|work on|do|hit|review|practice|focus on|lock in on|knock out|cram) (?:some |my |the |for )?(.+?) for (?:like |about )?(\d{1,3})(?: (min|hour))?(?: (?:(?:and|then|after that) )+(?:i )?(?:chill|break|rest|relax|nap|take (?:a )?break|play|stop|sleep)(?: .*)?)? $/.exec(q))){
    const n=+m[2]*(m[3]==='hour'?60:1),hit=workSaid(m[1],s);
    if(n>=10&&n<=240&&hit&&!hit.missing&&!hit.unknown&&hit.rows.some(v=>v.still))return {again:'focus '+n+' min on '+m[1]};
  }
  // the timer: "40 on the clock", "half hour on gatsby", "a timer for 30 minutes i need to finish bio"
  if((m=/^ (?:(?:please|put|give me|give us|set|lets do|do|i need|just|lets put) )*(\d{1,3})(?: min)? on the (?:clock|timer)(?: please)? $/.exec(q))&&+m[1]>=5)return {again:'focus '+m[1]+' min'};
  if((m=/^ (?:(?:please|do|lets do|i will do|gonna do|give me|just) )*(\d{1,3}) (min|hour) (?:on|of|for|with) (?:the |my )?(.+?)(?: (?:please|now|right now))* $/.exec(q)||/^ (?:.* )?(?:timer|focus)(?: \S+){0,3}? (\d{1,3}) (min|hour) (?:(?:so|because|bc|and) )*i (?:need|want|have|got|am trying|am going) to (?:get|finish|do|work on|start|knock out|study) (?:the |my )?(.+?)(?: (?:done|finished|out of the way|now|please))* $/.exec(q))&&!/ (?:late|left|until|ago|before|break|rest|sleep|remind|early|per|each|every|a day) /.test(q)){
    const n=+m[1]*(m[2]==='hour'?60:1),hit=workSaid(m[3],s);
    if(n>=5&&n<=240&&hit&&!hit.missing&&!hit.unknown&&hit.rows.some(v=>v.still))return {again:'focus '+n+' min on '+m[3]};
  }
  if(/\b(?:[13]\/4|1\/2|quarters?)\b.*\bhours?\b/i.test(raw)&&/ (?:focus|timer|study|break) /.test(q)&&/ \d+ min /.test(q)&&q.trim()!==raw.toLowerCase())return {again:q.trim()};
  // messages and mail
  if(/^ (?:(?:hey|so|ok) )*(?:who|did (?:any ?one|some ?one|any ?body|some ?body|my teachers?)|has any ?one|any ?one|any ?body) (?:has |just )?(?:messaged|msg|message|emailed|email|mailed|wrote|write|texted|text|dmed|dm|contacted|contact)(?: to)? me(?: (?:back|yet|today|lately|recently))* $/.test(q))return {again:'any new messages'};
  // what is due, and what is missing
  if(/^ (?:do |did )?you (?:got|have|know|see|have got) (?:all )?(?:of )?my (?:deadlines|due dates|assignments|homework|work) $/.test(q))return {again:'whats due this week'};
  if(/ (?:says?|said|saying|told|email|emailed|letter|text|notice|call|called|mad|yelling) /.test(q)&&/ (?:missing|late|overdue) (?:assignments?|work|homework|stuff|things) /.test(q)&&/ (?:which (?:ones?|are|is|assignments)|what (?:are they|is it|ones)|what is missing) /.test(q)&&!/ (?:write|draft|reply|respond|policy) /.test(q)){
    const course=courseNamed(raw,s);
    return {again:course&&words.some(w=>r42CourseWord(course,w,s)&&!ASK_FILL.test(w)&&w.length>3)?nameOf(course)+' missing':'what am i missing'};
  }
  // ("my english teacher said something about a paragraph and i dont remember when": a long line that names one open work)
  if(words.length>=9&&/ (?:do not (?:even )?remember|can not remember|forgot|no idea|do not know|not sure) /.test(q)&&/ (?:what|when|which) /.test(q)){
    const rows=open(s).filter(v=>v.dueAt!==null),
      course=courseNamed(raw,s),
      own=words.filter(w=>w.length>=5&&!ASK_FILL.test(w)&&!/^(?:teacher|something|about|remember|forgot|really|there|think|supposed|class|sometime|anything|sure)$/.test(w)),
      hits=rows.filter(v=>(!course||String(v.courseId)===String(course.id))&&own.some(w=>v.title.toLowerCase().split(/[^a-z]+/).some(t=>t===w||t.length>=5&&(t===w+'s'||w===t+'s'))));
    if(hits.length===1)return {again:'when is '+hits[0].title+' due'};
  }
  // tired: "stayed up till 3 and my brain is fried"
  if(/ (?:stayed up|no sleep|did not sleep|only slept|slept (?:like |only |maybe )?\d|brain (?:\w+ ){0,3}(?:working|fried|dead|mush|hurts|done|broken|melting|off)|brain fog|running on (?:no|zero|\d)) /.test(q)&&!/ (?:due|plan|remind|when|which|how|what|timer|focus|finished) /.test(q)&&!workSaid(q.trim(),s)?.rows?.length)return {again:'im so tired'};
  return null;}
 // a file or a page by its words: "pull up study guide" (Global_Imperialism_StudyGuide.pdf)
 const FILE_ASK=/^ (?:(?:open|show|find|get|pull up|bring up|see|view|where is|where are|need|i need|i want|give me|look at|download) )(?:me |up )*(?:(?:my|the|that|our) )?(.+?)(?: (?:file|pdf|doc|page|for me))* $/;
 function fileSaid(q,s){
   const m=FILE_ASK.exec(q);
   if(!m||/ (?:in|from|of) (?:the|this|that|my) (?:conversation|message|thread|email|attachment)s? | (?:homework|assignments?|work|project|essay|quiz|test|exam|group|discussion|due|companion|biscuit|pony|calendar|planner|inbox|messages|grades?|files|pages|modules|announcements|settings?|theme|timer|course name|class name|notes?|alerts?|name) /.test(q))return null;
   const said=m[1].split(' ').filter(w=>!/^(?:the|a|for|of|in|my|to|on|from|and|class|file|list|sheet|words?)$/.test(w));
   if(!said.length||said.length>6||said.every(w=>list(s.courses).some(c=>r42CourseWord(c,w,s))))return null;
   const split=t=>String(t).replace(/\.[a-z0-9]{2,5}$/i,'').replace(/([a-z])([A-Z])/g,'$1 $2').replace(/([A-Za-z])(\d)/g,'$1 $2').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean),
     fits=(w,t)=>t.some(x=>x===w||w.length>3&&x.startsWith(w)||x.length>3&&w.startsWith(x)),
     rows=[...list(s.files).map(v=>({...v,kind:v.kind||'file'})),...list(s.pages).map(v=>({...v,kind:v.kind||'page'}))].map(v=>{
     const course=courseOf(v,s),t=split(v.title||v.name),own=said.filter(w=>fits(w,t)).length,all=said.filter(w=>fits(w,t)||course&&r42CourseWord(course,w,s)).length;
     return {v,own,all};
   }).filter(x=>x.own&&(x.all===said.length||said.length>=3&&x.own>=2&&x.all>=said.length-1)).sort((a,b)=>b.all-a.all||b.own-a.own);
  if(!rows.length||
    rows[1]&&rows[1].all===rows[0].all&&rows[1].own===rows[0].own||
    said.length===1&&(said[0].length<5||list(s.courses).some(c=>r42CourseWord(c,said[0],s)))||
    everyWork(s).some(v=>said.every(w=>fits(w,split(v.title)))))
    return null;
  const v=rows[0].v,title=String(v.title||v.name);
  return {
    ...plainCard(
      'find',
      [{...v,title}],
      {entryId:String(v.id),itemId:String(v.id),kind:v.kind,...(v.url?{url:String(v.url)}:{}),...(v.courseId?{courseId:String(v.courseId)}:{})},
      title+'.'),
    why:'mind:file'
  };
 }
 // everything but one of them
 const LEAVE_OUT=/^ (.+?) (?:but not|but no|but|except(?: for)?|besides|beside|other than|apart from|aside from|not counting|not including|excluding|without|minus|(?:(?:that|which) (?:is|are) |thats |that r )?not|no)(?: (?:my|the|for|any|in|a|an|from|about))* (.+?) $/;
 function leavingOut(q,s,raw){
  const m=LEAVE_OUT.exec(q);
  if(!m||/^ (?:please )?open /.test(q))return null;
  const left=' '+m[1]+' ',lw=m[1].split(' ');
  if(!/ (?:homework|work|assignments?|due|stuff|everything|all|things?|anything|tasks?|todo|left|list) /.test(left)||/ (?:is|are|was|it) $/.test(left)&&!/ (?:due|left) /.test(left))return null;
  const own=courseNamed(m[1],s);if(!lw.every(w=>ASK_FILL.test(w)||own&&r42CourseWord(own,w,s)))return null;
  const out=[];
  for(const part of m[2].replace(/ (?:today|tonight|tomorrow|this week|please|homework|class|work|stuff)$/,'').split(/ (?:and|or|nor) /)){
    const course=courseNamed(part,s),kind=kindOf(part);
    if(course&&part.split(' ').every(w=>r42CourseWord(course,w,s))){
      const twins=twinCourses(part,course,s);
      out.push({name:twins.length?part:nameOf(course),off:v=>(twins.length?twins:[course]).some(c=>String(c.id)===String(v.courseId))});
    }
    else if(kind)
      out.push({name:part,off:v=>isKind(v,kind)});
    else{
      const hit=workSaid(part,s);
      if(!hit||hit.missing||hit.unknown||!hit.rows.length)return null;
      const ids=new Set(hit.rows.map(v=>v.id));
      out.push({name:nearest(hit.rows,s)[0].title,off:v=>ids.has(v.id)});
    }
  }
  const w=r42Window(q,s),
    now=stamp(s.now)||Date.now(),
    all=within(open(s).filter(v=>!own||String(v.courseId)===String(own.id)),w||{from:now,to:now+7*DAY}),
    rows=all.filter(v=>!out.some(o=>o.off(v))),
    lead='due'+spanOf(w,q)+', not counting '+out.map(o=>o.name).join(' or ');
  return rows.length?listed(rows,lead,'Due'+spanOf(w,q),s):plainCard('chat',[],{},'Nothing '+lead+'.');}
 // "am i free saturday", "is my sunday clear", "how busy is friday"
 function freeDay(q,s,raw){
   // ("which day am i free this week": the days with nothing due)
   if(/ (?:free|clear|empty|easy|light) days? | (?:what|which) days? (?:am i|are|is|do i have) (?:\w+ )?(?:free|clear|off|open|nothing) /.test(q)&&!/ (?:block|schedule|plan|make|set|add) /.test(q)){
    const cal=local(s),
      now=stamp(s.now)||Date.now(),
      today=cal(now).day,
      w=r42Window(q,s),
      to=w?w.to:wallAt(addDays(today,7),0,s),
      due=new Set(open(s).filter(v=>v.dueAt!==null&&v.dueAt>=now).map(v=>cal(v.dueAt).day)),
      days=[];
    for(let d=w?.from>now?cal(w.from).day:today;wallAt(d,0,s)<to&&days.length<7;d=addDays(d,1))if(!due.has(d))days.push(d===today?'today':d===addDays(today,1)?'tomorrow':dayName(d));
    if(q.trim().split(' ').every(x=>ASK_FILL.test(x)||/^(?:am|free|clear|empty|easy|light|off|days?|nothing)$/.test(x)))
      return plainCard(
        'chat',
        [],
        {},
        days.length?
          'Nothing is due '+(days.length>1?days.slice(0,-1).join(', ')+' or '+days.at(-1):days[0]).replace(/(^|, | or )(?=[A-Z])/g,'$1on ')+'.':
          'Something is due every day'+(w?spanOf(w,q):' in the next 7 days')+'.');}
   if(!/^ (?:(?:am i|are we|will i be|is|do i have|how|what|free|clear|got|any plans|(?:am i|are we) (?:all )?(?:good|set|clear) (?:for |on )?|(?:next|this) week (?:is |going to be )?(?:look|looks|looking)|(?:on |this )?(?:today|tonight|tomorrow|(?:this )?weekend|(?:sun|mon|tues|wednes|thurs|fri|satur)day|sun|mon|tues?|weds?|thur?s?|fri|sat) (?:free|clear|busy))) ?/.test(q)||!/ (?:free|clear|busy|packed|light|heavy|swamped|look|looking|plans|bad|impossible|rough|crazy|insane|brutal|hard|easy|chill|full|good|set) /.test(q))return null;
   const w=r42Window(q,s);
   if(!w||!q.trim().split(' ').every(x=>ASK_FILL.test(x)||/^(?:am|good|set|free|clear|busy|packed|light|heavy|swamped|look|looks|looking|like|how|plans|bad|or|not|impossible|rough|crazy|insane|brutal|hard|easy|chill|full|pretty|really|super|night|afternoon|evening|morning)$/.test(x)))return null;
   return {...r42WorkAnswer({win:w,course:null},{card:plainCard,s,q,line:raw}),why:'mind:r42-asked'};
 }
 // the hour picks among what is due: "whats the 8pm one", "the 10 am thing tomorrow"
 const HOUR_ONE=/^ (?:(?:what|which|where|is|was|open|show|start|do|and|about|how|when|the|my|due|thats|that|at) )*(?:(\d{1,2})(?::(\d\d))? ?(am|pm)?|(midnight|noon)) (?:(?:due|class) )?(?:one|thing|assignment|homework|deadline)(?: (.+?))? $/,
   HOUR_AT=/^ (?:what is|what|anything|is anything|whatever is) (?:due |there )?at (?:(\d{1,2})(?::(\d\d))? ?(am|pm)?|(midnight|noon))(?: (.+?))? $/;
 function hourOne(q,s,raw){
  const at1=HOUR_AT.exec(q),m=at1||HOUR_ONE.exec(q);
  if(!m||!at1&&!m[3]&&!m[2]&&!m[4]&&!/ the \d/.test(q)||+m[1]>12&&!m[2])return null;
  let h=m[4]==='noon'?12:m[4]?24:+m[1];
  if(m[3]==='pm'&&h<12)h+=12;else if(m[3]==='am'&&h===12)h=0;
  const both=!m[3]&&!m[4]&&h<=12,minute=h*60+ +(m[2]||0),rest=(m[5]||'').split(' ').filter(Boolean),course=rest.length?courseNamed(rest.join(' '),s):null;
  if(!rest.every(w=>ASK_FILL.test(w)||course&&r42CourseWord(course,w,s)))return null;
  const cal=local(s),
    now=stamp(s.now)||Date.now(),
    w=r42Window(q,s),
    near=(a,b)=>Math.min(Math.abs(a-b),1440-Math.abs(a-b))<=1,
    rows=open(s).filter(v=>v.dueAt!==null&&v.dueAt>=now&&(!w||v.dueAt>=w.from&&v.dueAt<w.to)&&(!course||String(v.courseId)===String(course.id))&&(()=>{
    const at=cal(v.dueAt).minute;
    return near(at,minute)||both&&near(at,(minute+720)%1440);
  })()).sort((a,b)=>a.dueAt-b.dueAt);
  const when=clockText(wallAt(cal(now).day,minute%1440,s),s);if(!rows.length)return plainCard('chat',[],{},'Nothing is due at '+when+spanOf(w||{label:'this week'},q)+'.');
  const day=cal(rows[0].dueAt).day,same=rows.filter(v=>cal(v.dueAt).day===day);
  return same.length>1?listed(same,'due '+r42Day(same[0],s),'Due '+r42Day(same[0],s),s):single(same[0],r42Name(same[0],s)+'.',{answerKind:'mind'});
 }
 // "do i have anything due before school tomorrow", "whats due before 5"
 const BEFORE_DAY=/ (before|until) (?:the |this |next )?(weekend|(?:sun|mon|tues|wednes|thurs|fri|satur)day|sun|mon|tues?|weds?|thu(?:rs?)?|fri|sat|tomorrow) /,DUE_BEFORE=/ (?:before|by) (?:(school|class|first period|1st period|1st|homeroom|i leave|the bus)|(lunch|noon)|(dinner|supper)|(bed|bedtime|midnight|i sleep|i go to (?:bed|sleep))|(\d{1,2})(?::(\d\d))? ?(am|pm)?)(?: (?:starts|ends|time))? /;
 function dueBefore(q,s){
  if(/ before (?:1[3-9]|2[0-3])(?::| )[0-5]\d /.test(q))return null;   // (a clock of 24 hours is the engine's own window)
  // ("due before friday", "what do i have to turn in before the weekend": from now until that day begins)
  const d=BEFORE_DAY.exec(q),gone=d&&q.trim().split(' ').length<=4&&workSaid(q.replace(d[0],' ').trim(),s)?.missing;if(gone)return plainCard('chat',[],{},noSuchCourse(gone));
  if(d&&(/ (?:due|anything|everything|stuff|things|work|what|homework|assignments?|deadlines?|turn in|hand in|submit|have) /.test(q)||!!courseNamed(q.replace(d[0],' '),s))&&!/ (?:when|how|why|where|who|did|finish|study|start) /.test(q)){
    const rest=q.replace(d[0],' ').trim().split(' ').filter(Boolean),course=courseNamed(rest.join(' '),s),cal=local(s),now=stamp(s.now)||Date.now();
    if(rest.every(w=>ASK_FILL.test(w)||course&&r42CourseWord(course,w,s))&&cal){
      const today=cal(now).day,
        dow=new Date(today+'T12:00Z').getUTCDay(),
        want=d[2]==='weekend'?6:d[2]==='tomorrow'?(dow+1)%7:['sun','mon','tue','wed','thu','fri','sat'].findIndex(x=>d[2].startsWith(x)),
        day=addDays(today,(want-dow+7)%7||7),
        to=wallAt(day,0,s),
        said=d[0].trim().replace(/^until /,'before ').replace(/\b(?:mon|tues|wednes|thurs|fri|satur|sun)day\b/g,firstUp),
        rows=open(s).filter(v=>v.dueAt!==null&&v.dueAt>=now&&v.dueAt<to&&(!course||String(v.courseId)===String(course.id))).sort((a,b)=>a.dueAt-b.dueAt);
      return rows.length?listed(rows,'due '+said,'Due '+said,s):plainCard('chat',[],{},'Nothing is due '+said+'.');
    }
  }
  const m=DUE_BEFORE.exec(q);
  if(!m||!/ (?:due|anything|what|homework|assignments?|deadlines?) /.test(q))return null;
  const rest=q.replace(m[0],' ').trim().split(' ').filter(Boolean),course=courseNamed(rest.join(' '),s);
  if(!rest.every(w=>ASK_FILL.test(w)||course&&r42CourseWord(course,w,s)))return null;
  const cal=local(s),now=stamp(s.now)||Date.now(),p=cal(now),dow=d=>new Date(d+'T12:00Z').getUTCDay();
  let h=+m[5];
  if(m[7]==='pm'&&h<12)h+=12;else if(m[7]==='am'&&h===12)h=0;else if(!m[7]&&h>=1&&h<=6)h+=12;
  const minute=m[1]?540:m[2]?720:m[3]?1080:m[4]?1440:h*60+ +(m[6]||0),w=r42Window(q,s);
  if(w&&w.span!=='day')return null;
  let day=w?.day||(p.minute<minute?p.day:addDays(p.day,1));
  if(!w&&m[1])while([0,6].includes(dow(day)))day=addDays(day,1);
  const to=wallAt(addDays(day,minute>=1440?1:0),minute%1440,s)+(minute>=1440?0:MIN),
    rows=open(s).filter(v=>v.dueAt!==null&&v.dueAt>=now&&v.dueAt<to&&(!course||String(v.courseId)===String(course.id))).sort((a,b)=>a.dueAt-b.dueAt),
    said=m[0].trim().replace(/^by /,'before ')+(day===p.day?'':day===addDays(p.day,1)?' tomorrow':' on '+dayName(day));
  return rows.length?listed(rows,'due '+said,'Due '+said,s):plainCard('chat',[],{},'Nothing is due '+said+'.');}
 // "reading hw", "what do i have to read"
 const READING=/\b(?:read|readings?|chapters?|ch\.? ?\d|pages? \d|pp?\.? ?\d|novel|packet)\b/i;
 function toRead(q,s){
   if(!/ (?:read|readings?) /.test(q)||
     !q.trim().split(' ').every(w=>ASK_FILL.test(w)||/^(?:read|readings?|books?|am|supposed)$/.test(w))||
     / (?:did|does|you|it|that|this) /.test(q.replace(/ (?:this) (?:week|weekend) /,' ')))
     return null;
   const now=stamp(s.now)||Date.now(),w=r42Window(q,s),rows=within(open(s).filter(v=>READING.test(v.title)||isKind(v,R9_KINDS.at(-1))),w||{from:now,to:now+14*DAY});
   if(rows.length)return listed(rows,'to read'+(w?spanOf(w,q):''),'To read'+(w?spanOf(w,q):''),s);
   const v=w&&open(s).filter(v=>READING.test(v.title)&&v.dueAt!==null&&v.dueAt>=w.to).sort((a,b)=>a.dueAt-b.dueAt)[0],
     none='No reading'+(w?spanOf(w,q):' due soon')+'.',
     late=w?[]:within(open(s).filter(v=>READING.test(v.title)||isKind(v,R9_KINDS.at(-1))),{from:now-14*DAY,to:now});
   if(late.length)return listed(late,'to read','To read',s);
   return v?single(v,none+' Next: '+r42Name(v,s)+'.',{answerKind:'mind'}):plainCard('chat',[],{},none);
 }
 // which page, chapter or problems: read from the title or the instructions of the next open work
 const NUMS='(\\d+(?:\\.\\d+)?[a-z]?(?:\\s*(?:-|\u2013|\u2014|to|through|,|&|and)\\s*#?\\d+(?:\\.\\d+)?)*(?:\\s*\\(?(?:odds?|evens?)\\b\\)?)?)',
   UNIT_IN={
     page:new RegExp('\\b(?:pp?\\.?|pgs?\\.?|pages?)\\s*'+NUMS,'i'),
     chapter:new RegExp('\\b(?:chs?\\.?|chap(?:ter)?s?\\.?)\\s*'+NUMS,'i'),
     problem:new RegExp('(?:#\\s*|\\b(?:nos?\\.|numbers?|problems?|probs?\\.?|questions?|qs?\\.?|exercises?)\\s*#?\\s*)'+NUMS,'i'),
     section:new RegExp('(?:\u00a7\\s*|\\b(?:sections?|sec\\.?|units?|lessons?)\\s*)'+NUMS,'i')
   },
  UNIT_LAST=/^ (?:(?:what|which) (?:is|are) (?:the )?)?(.+?) (?:(?:what|which) )?(pages?|pgs?|pg|problems?|probs?|questions?|numbers?|exercises?|chapters?|chaps?|sections?)(?: (?:is it|are they|again|do i do|do we do))? $/,
  UNIT_ASKED=/^ (?:(?:what|which|is|are|was|were|the|do|does|we|i|on|and) )*(pages?|pgs?|pg|problems?|probs?|questions?|numbers?|exercises?|chapters?|chaps?|ch|sections?|units?|lessons?)(?: (.+?))? $/,
  bodyOf=v=>
    String(v?.body||v?.text||v?.description||v?.content||'').replace(/<(?:br|\/p|\/li|\/div|\/h\d|\/tr)[^>]*>/gi,'\n').replace(/<[^>]*>/g,' ').replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').replace(
      /[ \t]+/g,
      ' ').trim();
 function whichPage(q,s){
  const last=/ (?:what|which) /.test(q)&&!/^ (?:what|which) \w+ (?:for|in|of|do|does|is|are) /.test(q)?UNIT_LAST.exec(q):null,m=last?[last[0],last[2],last[1]]:UNIT_ASKED.exec(q);
  if(!m||!/ (?:what|which) /.test(q))return null;
  const unit=/^p(?:a?g)/.test(m[1])?'page':/^ch/.test(m[1])?'chapter':/^(?:sec|unit|less)/.test(m[1])?'section':'problem',
    x=(m[2]||'').split(' ').filter(w=>w&&!/^(?:is|are|was|were|it|do|does|did|i|we|have|need|to|read|the|my|for|in|of|on|am|supposed|again|homework|please|due|assigned|today|tonight|tomorrow|does|start|begin|this|week|class|at|up|for|from)$/.test(w)).join(' ');
  let rows=null;
  if(x){const hit=workSaid(x,s);if(!hit||hit.missing||hit.unknown)return null;rows=hit.rows;}
  else if(/ (?:homework|tonight|today|tomorrow|due) /.test(q)){const w=r42Window(q,s);rows=w?within(open(s),w):ranked(s);}else return null;
  for(const v of nearest(rows.filter(v=>v.still!==false),s).slice(0,8))
    for(const kind of [unit,...(unit==='section'?[]:unit==='page'?['chapter','problem']:unit==='problem'?['page','section']:['page'])]){
      const hit=UNIT_IN[kind].exec(v.title)||UNIT_IN[kind].exec(bodyOf(v));
      if(!hit)continue;
      const said=hit[0].replace(/\s+/g,' ').trim();
      return single(v,v.title+': '+said+(v.dueAt===null?'':', due '+r42Day(v,s))+'.',{answer:{label:firstUp(kind==='problem'?'problems':kind),value:said}});
    }
  return null;}
 // what is due later, the latest first; and a list by its length
 function canWait(q,s){
   if(!/^ (?:(?:what|which|is|are|there|anything|any|of|these|those|ones?|homework|work|assignments?|stuff|things?|can|could|should|i|do|that|the|my|else) )*(?:(?:can |could )?wait|not (?:that |so |really )?urgent|least urgent|not (?:due )?(?:soon|yet)|(?:does|do|is|are) not (?:have to|need to|got to)? ?(?:be )?(?:done|finished|due|turned in|happen)|(?:do|start|finish)(?: (?:it|them))? (?:for )?(?:later|another day|next week|some other day)|(?:leave|put off|save|push|skip|ignore|drop)(?: (?:off|for|until|till|later|tomorrow|next week|now|tonight|today))+)(?: (?:until|for|till|tomorrow|later|now|today|tonight|this week|next week|the weekend))* $/.test(q)||!/^ (?:what|which|is there|anything|any) /.test(q))return null;
   const cal=local(s),
     now=stamp(s.now)||Date.now(),
     after=wallAt(addDays(cal(now).day,2),0,s),
     rows=open(s).filter(v=>v.dueAt!==null&&v.dueAt>=after).sort((a,b)=>b.dueAt-a.dueAt);
   return rows.length?listed(rows,'can wait','Can wait',s,{ordered:true}):plainCard('chat',[],{},open(s).length?'Not much. What is left is due by tomorrow.':'Nothing is waiting. You’re free.');
 }
 const BY_LENGTH=/^ (?:(?:do|start|with|the|my|sort|show|me|list|order|put|by|from|what|which|is|go|homework|assignments|stuff|work|and|then|please|in|size) )*(shortest|quickest|easiest|fastest|smallest|littlest|longest|biggest|hardest|largest|slowest)(?: (?:one|ones|thing|things|homework|work|stuff|assignment|assignments|task|tasks))*(?: (?:first|on top|at the top|up top|to (?:the )?(?:shortest|quickest|easiest|fastest|smallest|longest|biggest|hardest|largest|slowest)))(?: (?:please|then|the|biggest|longest|hardest|last))* $/,BY_TIME=/^ (?:(?:show|list|sort|order|rank|my|the|me|it|them|homework|assignments|work|stuff|everything|by) )*(?:sort|order|sorted|ordered|rank|ranked) (?:(?:it|them|my|the|homework|assignments|work|stuff|everything) )*by (?:length|size|duration|time needed|how (?:long|much time) (?:it|they|each|each one|everything) (?:takes?|will take|needs?)) $/;
 function byLength(q,s){
   const m=BY_LENGTH.exec(q)||BY_TIME.test(q)&&[q,'shortest'];
   if(!m)return null;
   const now=stamp(s.now)||Date.now(),
     long=/^(?:lo|b|h|la|sl)/.test(m[1]),
     rows=open(s).filter(v=>v.own||v.dueAt!==null&&v.dueAt>=now&&v.dueAt<now+7*DAY).sort((a,b)=>
       (long?b.minutes-a.minutes:a.minutes-b.minutes)||(a.dueAt??Infinity)-(b.dueAt??Infinity)),
     word=firstUp(m[1]);
   if(rows.length<2)return null;
   return listed(rows,'due this week, '+m[1]+' first',word+' first',s,{ordered:true});
 }
 // "i have to babysit until 8:30 and still have everything to do": a plan that begins then
 function busyThen(q,s){
   const m=/ until (?:like |about |around |maybe |at least |almost |past )?(\d{1,2})(?::(\d\d))? ?(am|pm)?(?= )/.exec(q);
   if(!m||!/^ (?:(?:ok|okay|so|ugh|but|well|and|like|today|tonight|omg|bro) )*(?:i|we|my|(?:am |will )?not (?:get|be|home)|at|stuck|busy|gone|work|working|practice|game|rehearsal) /.test(q)||/ (?:due|closes?|open|opens|how|when|what|why|if|sleep|slept|procrastinat\w*|remind|ends?) /.test(q))return null;
   if(!/ (?:everything|homework|work left|so much|so many|left|have not|has not|haven t|havent|still|nothings?(?: is)? (?:done|started|finished)|not(?:hing)? started|to do|a lot|tons?|all my|all of my|fit (?:my|the|in|all)|plan (?:my|the|it)|squeeze) /.test(q))return null;
   const cal=local(s),p=cal(stamp(s.now)||Date.now());
   let at=+m[1]*60+ +(m[2]||0);
   if(+m[1]>12&&+m[1]<24||at>=1440)at=at>=1440?1380:at;else if(m[3]==='pm'&&at<720||!m[3]&&at<720&&at<=Math.max(p.minute,719))at+=720;
   const from=Math.min(1380,at+15);
   if(from<=p.minute)return null;
   return {...plainCard('plan',[],{local:true,line:'plan',date:p.day,after:String(Math.floor(from/60)).padStart(2,'0')+':'+String(from%60).padStart(2,'0')},''),why:'mind:until-busy'};
 }
 // the oldest or the newest of what is late
 function lateEnd(q,s,raw){
  const m=/ (?:(oldest|longest|earliest|first|most|worst|latest|newest|last|most recent) (late|overdue|missing|past due|missed)|(late|overdue|missing|missed) (?:\w+ ){0,3}(?:the )?(longest|oldest)) /.exec(q);
  if(!m)return null;
  const course=courseNamed(raw,s);
  if(!q.trim().split(' ').every(w=>
    ASK_FILL.test(w)||/^(?:oldest|longest|earliest|first|most|worst|latest|newest|last|recent|late|overdue|missing|past|missed|one|ones|been)$/.test(w)||course&&r42CourseWord(course,w,s)))
    return null;
  const now=stamp(s.now)||Date.now(),
    rows=open(s).filter(v=>v.dueAt!==null&&v.dueAt<now&&(!course||String(v.courseId)===String(course.id))).sort((a,b)=>a.dueAt-b.dueAt),
    last=/^(?:newest|latest|last|most recent)$/.test(m[1]||''),
    v=last?rows.at(-1):rows[0];
  return v?single(v,(rows.length===1?'Only one is late: ':last?'The newest late one: ':'The oldest late one: ')+r42Name(v,s)+'.',{answerKind:'mind'}):plainCard('chat',[],{},'Nothing is late.');
 }
 // "am i passing everything", "got any As": read from the class grades
 const PASSING=/^ (?:(?:so|ok|okay|wait|but|and) )*(?:(?:am i|are we|i am) )?(?:still |even )?(passing|failing)(?: (?:all|everything|anything|any|every|my|of|in|classes|class|courses|course|subjects?|at all|still|them|one|something|or|not|passing|failing|right now))* $/,LETTER_FIRST=/^ how many ([abcdf]) ?s? (?:do i have|have i got|i have|i got|am i getting)(?: (?:so far|now|right now|this (?:semester|year|quarter)))* $/,GRADE_LINE=/^ (?:(?:do i have|have i|is there|are there|got|which|what|any|all|show|me|my|the|classes?|courses?|grades?|with|a|an|is|are) )*(?:grades?|classes|class|courses?|averages?|avg) (?:(?:is|are|that|which|i have|i am|with|a|an) )*(under|below|less than|lower than|over|above|more than|higher than|at least) (?:a |an )?(\d{2,3}|[abcd])(?: percent)? $/,LETTERS=/^ (?:(?:do i have|do i got|have i got|i have|i got|have|got|did i get|are there|is there|am i getting|getting|am i a|any|all|straight|how many|a|an|of|my|still|which|what|classes|are|is|with|in) )+([abcdf]) ?s?(?: (?:yet|at all|anywhere|in any(?:thing| class| classes)?|in my classes|this (?:semester|year|quarter)|classes|student|grades?))* $/;
 function classMarks(q,s,sure=false){
  const pass=/ (?:passing|failing) /.test(q)&&(/ (?:am i|are we|i am|all|everything|anything|any|every) /.test(q))?PASSING.exec(q):null,
    line=!pass&&GRADE_LINE.exec(q),
    letter=!pass&&!line&&(LETTER_FIRST.test(q)?LETTER_FIRST.exec(q):/ (?:any|straight|all|how many|which|what|have|got|getting) /.test(q)?LETTERS.exec(q.replace(/ (?:[abcdf]s) /,x=>' '+x[1]+' ')):null);
  const than=!pass&&!line&&/ (?:better|worse|higher|lower|best|worst|good|bad)(?: (?:grade|average|avg|mark|score))? (?:in|at|for) (.+?) (?:or|than|than in|or in) (?:in |at )?(.+?) $/.exec(q),named2=than?[than[1],than[2]].map(x=>{
    const c=courseNamed(x,s);
    return c&&x.split(' ').every(w=>r42CourseWord(c,w,s)||/^(?:the|my|class)$/.test(w))?c:null;
  }):[],two=named2.length===2&&named2[0]&&named2[1]&&named2[0]!==named2[1]?named2:null;
  if(!pass&&!letter&&!line&&!two)return null;
  if(letter&&letter[1]==='a'&&!sure&&!/ a ?s /.test(q))return null;
  if(!gradesOn(s))return plainCard('none',[],{},GRADES_OFF);
  const all=list(s.courses).map(v=>{
    const g=courseGrade(v,s);
    return g&&{v,g,n:typeof g.value==='number'?g.value:null,mark:String([v.grade,typeof g.value==='string'?g.value:''].find(Boolean)||'')};
  }).filter(Boolean);
  if(!all.length)return plainCard('chat',[],{},'I don’t have any class grades yet.');
  const said=x=>nameOf(x.v)+' '+(x.n===null?x.mark:x.n+'%'),item=x=>{
    const own=list(s.grades).find(g=>String(g.id)===String(x.g.id));
    return own?{...own,kind:'course-grade'}:x.g;
  },
  show=(rows,message,title)=>
    ({
      ...plainCard(
        'find',
        rows.map(item),
        {entryId:String(item(rows[0]).id),itemId:String(item(rows[0]).id),kind:'grade',courseId:String(rows[0].v.id)},
        message,
        {listTitle:title,next:{...GRADES_NEXT}}),
      why:'mind:grade'
    });
  if(two){
    const pair=two.map(v=>all.find(x=>String(x.v.id)===String(v.id))).filter(x=>x&&x.n!==null).sort((a,b)=>b.n-a.n);
    return pair.length===2?show(pair,pair.map(said).join(', ')+'.',said(pair[0])+', '+said(pair[1])):null;
  }
  if(pass){
    const some=all.filter(x=>x.n!==null).sort((a,b)=>a.n-b.n),bad=all.filter(x=>x.n!==null?x.n<60:/^f/i.test(x.mark));
    if(!some.length)return show(all,(bad.length?bad.map(said).join(', '):'Yes')+'.','Your grades');
    const low=some[0];
    return show(
      bad.length?bad:[low],
      bad.length?(bad.length===1?'One is under 60: ':bad.length+' are under 60: ')+bad.map(said).join(', ')+'.':(pass[1]==='passing'?'Yes. ':'No. ')+'The lowest is '+said(low)+'.',
      bad.length?'Under 60':(pass[1]==='passing'?'Yes':'No')+', the lowest is '+(low.n+'%'));
  }
  if(line){
    const low=/^(?:under|below|less|lower)/.test(line[1]),
      at=/\d/.test(line[2])?+line[2]:{a:90,b:80,c:70,d:60}[line[2]],
      rows=all.filter(x=>x.n!==null&&(low?x.n<at:/least/.test(line[1])?x.n>=at:x.n>at)).sort((a,b)=>low?a.n-b.n:b.n-a.n),
      range=(low?'under ':/least/.test(line[1])?'at least ':'over ')+at;
    if(rows.length)return show(rows,rows.length+' of '+all.length+' class'+(all.length===1?'':'es')+' '+range+': '+rows.map(said).join(', ')+'.',rows.length+' of '+all.length+' '+range);
    const near=all.filter(x=>x.n!==null).sort((a,b)=>low?a.n-b.n:b.n-a.n)[0];
    return near?show([near],'None '+range+'. The '+(low?'lowest':'highest')+' is '+said(near)+'.',(low?'Lowest: ':'Highest: ')+said(near)):null;
  }
  const L=letter[1].toUpperCase(),
    floor={A:90,B:80,C:70,D:60,F:0}[L],
    top={A:Infinity,B:90,C:80,D:70,F:60}[L],
    rows=all.filter(x=>x.mark?x.mark[0].toUpperCase()===L:x.n!==null&&x.n>=floor&&x.n<top).sort((a,b)=>(b.n??0)-(a.n??0)),
    range=L==='A'?'90 or more':L==='F'?'under 60':floor+' to '+(top-1);
  if(!rows.length){
    const near=all.filter(x=>x.n!==null).sort((a,b)=>b.n-a.n)[0];
    return near?show([near],'None'+(L==='F'?' under 60':' with '+range)+' right now. The highest is '+said(near)+'.','Highest: '+said(near)):plainCard('chat',[],{},'None right now.');
  }
  return show(
    rows,
    (!/ straight /.test(q)?'':rows.length===all.length?'Yes. ':'Not right now. ')+rows.length+' of '+all.length+' class'+(all.length===1?'':'es')+' with '+range+': '+rows.map(said).join(', ')+'.',
    rows.length+' of '+all.length+' with '+range);}
 // a class rule the syllabus or a page of the class states: its own sentence
 const RULE_ASK=/^ (?:(?:can|may|could|should) (?:i|we)|(?:am i|are we) (?:allowed|supposed)|is it (?:ok|okay|fine|allowed)|do (?:i|we) (?:need|have to|get|lose)|(?:are|is|does|do) (?:(?:the|a|an|any|my) )*\w+(?: \w+)? (?:allowed|ok|okay|accepted|count|required|dropped|curved|open note|open book)|how (?:much|many points) (?:do|will|would|can) (?:i|we) (?:lose|get)|how much (?:off|is taken off|does (?:it|late work) (?:lose|cost))|what happens if|what is the (?:policy|rule|penalty)|is there (?:a|any)|(?:are |r )?retakes? |(?:the )?(?:late|late work|retake|phone|calculator|homework|absence|makeup) (?:policy|penalty|rules?)|how many (?:notes?|note ?cards?|pages|retakes?|absences)) /,
  RULE_KEY=[[/ calculators? | ti ?\d+ /,/calculat|\bTI-?\d/i],[/ (?:notes?|note ?cards?|index cards?|cheat ?sheets?|formula sheets?) /,/\bnotes?\b|note ?card|index card|cheat ?sheet|formula sheet/i],[/ (?:phones?|cell ?phones?) /,/phones?\b/i],[/ (?:laptops?|chromebooks?|computers?) /,/laptop|chromebook|computer/i],[/ (?:headphones|earbuds|airpods|music) /,/headphone|earbud|airpod|music/i],[/ (?:retakes?|retake|redo|redos|resubmit|makeups?|make up|corrections) /,/retake|redo|resubmi|make-?up|correction/i],[/ (?:late|lateness) /,/\blate\b/i],[/ extra credit /,/extra credit|bonus/i],[/ (?:eat|food|snacks?|gum|drinks?) /,/\beat|food|snack|gum\b|drink/i],[/ (?:pens?|pencils?|ink) /,/\bpens?\b|pencil|\bink\b/i],[/ (?:textbooks?|books?) /,/textbook|\bbooks?\b/i],[/ (?:partners?|groups?|together) /,/partner|group|together|collaborat/i],[/ (?:ai|chatgpt|gpt|translators?|google translate) /,/\bAI\b|chatgpt|artificial|translat/i],[/ (?:absent|absence|absences|miss class|sick) /,/absen|miss/i],[/ (?:dropped|drop|lowest|curve|curved) /,/drop|lowest|curve/i]];
 function classRule(q,s,raw){
  if(!RULE_ASK.test(q)||/ (?:app|extension|biscuit|canvas|harness|widgets?|banner|scene|mode|theme|rings?|planner|page|screen|counter|number|calculator (?:page|tab|tool)|gpa) /.test(q)||/ (?:add|make|write|save|pin|see|take) (?:a |my |some )?notes? /.test(q))return null;
  const keys=RULE_KEY.filter(([said])=>said.test(q));
  if(!keys.length)return null;
  const course=courseNamed(raw,s)||courseNamed(q,s),
    kind=kindOf(q),
    texts=[...list(s.syllabi).map(v=>({...v,kind:v.kind||'syllabus'})),...list(s.pages).map(v=>({...v,kind:v.kind||'page'}))].filter(v=>
      (!course||String(v.courseId)===String(course.id))&&list(s.courses).some(c=>String(c.id)===String(v.courseId))),
    found=[];
  for(const v of texts)
    for(const said of bodyOf(v).split(/(?<=[.!?])\s+|\n+/).map(t=>t.trim()).filter(t=>t.length>3&&t.length<=240))
      if(keys.every(([,has])=>has.test(said)))found.push({v,said,score:(kind&&kind[1].test(said)?2:0)+(/syllabus/i.test(v.id+' '+v.title)?1:0)});
  if(!found.length||!course&&new Set(found.map(f=>String(f.v.courseId))).size>1)return null;
  const best=found.sort((a,b)=>b.score-a.score)[0],v=best.v,title=String(v.title||v.name||'Syllabus');
  return {
    ...plainCard(
      'find',
      [{...v,title}],
      {entryId:String(v.id),itemId:String(v.id),kind:v.kind,...(v.url?{url:String(v.url)}:{})},
      title+': '+best.said,
      {answer:{label:title,value:best.said}}),
    why:'mind:class-rule'
  };}
 // "for when is the paper of socratic": the rarest word of a title decides, not the word for its kind
 const WHEN_OF=/^ (?:(?:so|and|for|until|by|on|from|ok|wait) )*(?:when|what day|what time|which day)(?: (?:is|are|was|will|be|do|does|did|i|we|have|has|to|must|need|give|deliver|hand|turn|in|submit|present|the|my|our|a))* (homework|quiz|test|exam|evaluation|midterm|final|essay|paper|project|lab|report|reading|worksheet|practice|presentation|packet|draft|assignment)s? (?:of|on|about|for|from|with) (?:(?:the|my|our|a) )*(.+?)(?: (?:is|are))?(?: due)? $/;
 function whenOf(q,s){
   const m=WHEN_OF.exec(q);
   if(!m)return null;
   if(m[1]==='evaluation')m[1]='test';
   const x=m[2],one=courseNamed(x,s);
   if(one&&x.split(' ').every(w=>r42CourseWord(one,w,s))){
     const now=stamp(s.now)||Date.now(),
       ahead=open(s).filter(v=>String(v.courseId)===String(one.id)&&v.dueAt!==null&&v.dueAt>=now).sort((a,b)=>a.dueAt-b.dueAt),
       kin=k=>ahead.find(v=>isKind(v,kindOf(k))),
       v=/^(?:test|exam|midterm|final|quiz)$/.test(m[1])?kin(m[1]==='quiz'?'quiz':'test')||kin(m[1]==='quiz'?'test':'quiz'):null;
     return {again:v?'when is '+v.title:'when is the '+x+' '+m[1]};
   }
   const hit=workSaid(m[1]+' '+x,s)||workSaid(x,s);
   if(hit?.bare||hit?.kind||hit?.missing)return null;
   const alone=workSaid(x,s),
     rows=hit&&!hit.unknown?hit.rows:alone&&!alone.unknown&&!alone.bare?alone.rows:[],
     v=nearest(rows.filter(v=>v.still),s)[0]||nearest(rows,s)[0];
   if(v)return v.dueAt===null?null:{again:'when is '+v.title+' due'};
  if(courseNamed(x,s)||/\b(?:today|tomorrow|friday|monday|tuesday|wednesday|thursday|week|class)\b/.test(x))return null;return plainCard('chat',[],{},'I don’t see a '+m[1]+' called “'+x+'” in your work.');}
 const SWAMPED=/ (?:swamped|drowning|buried|slammed|overloaded|underwater|sinking|snowed under|everything is due(?: at once| tomorrow| today| at the same time)?|all due at once|nothing but homework|so far behind) /;
 const ASKED=[
   titleSaid,
   otherWords,
   dateSaid,
   whichDay,
   hourOne,
   subjectBoth,
   courseWindow,
   courseLeft,
   leavingOut,
   freeDay,
   busiestDay,
   dueBefore,
   daysOnly,
   kindLeft,
   toRead,
   whichPage,
   canWait,
   byLength,
   planAsked,
   busyThen,
   lateEnd,
   lateAll,
   howLate,
   classMarks,
   classRule,
   whenOf,
   fileSaid,
   (q,s)=>SWAMPED.test(q)&&q.trim().split(' ').length<=9&&!/ (?:was|were|he|she|they|you|not|if|what|when|is there|done|finished) /.test(q)&&!workSaid(q,s)?{again:'too much homework'}:null
 ];
 function askedSaid(line,s){
  const raw=String(line||'').trim();
  if(!raw||raw.length>140||MEND_SKIP.test(raw))return null;
  const fixed=mend(raw,s),
    q=(' '+
      spell(fixed).replace(/ (?:actually|really) /g,' ').replace(/ (?:get|have) (?:it |them )?(turn|hand)ed in /g,' $1 in ').replace(/ (does|did|is|are|has|have|was|were|do)n?t /g,(all,w)=>w==='do'?all:' '+w+' not ').replace(
        / nothings /g,
        ' nothing is ').replace(
        ASK_LEAD,
        ' ').replace(
        ASK_TAIL,
        ' ').trim()+
      ' ');
  if(/^ (?:zeros?|zeroes) $/.test(q))return {again:'what am i missing'};
  if(/^ (?:prioriti[sz]e|organi[sz]e) $/.test(q))return {again:'plan tonight'};
  if(q.length<5||q.trim().split(' ').length<2)return null;
  const low=plain(raw).trim();if(everyWork(s).some(v=>plain(v.title).trim()===low))return null;
  for(const read of ASKED){let c=null;try{c=read(q,s,fixed);}catch{c=null;}if(!c)continue;if(c.again)return c;const {why,...card}=c;return asEngine(card,why||'mind:asked');}
  return null;
 }
 /* The same ask in other words: said once more in the words the rules know. "brake" for a break, "lock in" and "pomodoro pls" for
    the focus timer; small talk with its fillers taken out ("who even r u", "ur kinda funny"). */
 const AGAIN_FILL=/ (?:l+o+l+|lm+a+o+|(?:ha){2,}h?|k|kk|even|actually|exactly|kinda|kind of|sorta|sort of|lowkey|highkey|low key|literally|really|very|such a|bruh|bro|bros|bestie|lol|lmao|lmfao|haha|hahaha|fr|ngl|tbh|honestly|still|biscuit|man|dude|wait|omg|omfg|wow|ok|okay|okayy|just|pretty|ugh|hmm|uh|um|well|so|damn|dang|yo|ayo|hey|please|again|anyway|now)(?= )/g,CHAT_IDS=new Set(['small-talk','who','kind','rude','praise','thanks','good-night','good-morning','joke']);
 function sayAgain(line,s){
  const typed=String(line||'').trim(),raw=typed.replace(/([a-z])\1{2,}/gi,'$1');
  if(!raw||raw.length>70)return null;
  const full=spell(raw),q=full.replace(/(?: (?:please|now|right now|lol|thanks))+ $/,' '),n=full.trim().split(' ').length;
  // ("winter break homework": the holiday, no break from work)
  const holiday=/ (?:winter|spring|summer|fall|autumn|thanksgiving|christmas|xmas|holiday|easter|february|midwinter) break /;
  if(holiday.test(q)&&/^ (?:(?:when|what|how|is|does|do|we|get|long|until|start|the|days) )*(?:winter|spring|summer|fall|autumn|thanksgiving|christmas|xmas|holiday|easter|february|midwinter) break(?: (?:when|start|starts|dates?|yet))* $/.test(q)){
    const word=holiday.exec(q)[0].trim(),
      hits=[...list(s.announcements),...list(s.events),...list(s.calendarEvents)].filter(v=>String(v.title||v.name||'').toLowerCase().includes(word));
    if(!hits.length&&!everyWork(s).some(v=>/break/i.test(v.title)))return asEngine(plainCard('chat',[],{},'I don’t see '+word+' in your Canvas.'),'mind:holiday');
  }
   if(holiday.test(q)&&/ (?:homework|work|assignments?|due|packet|projects?) /.test(q)&&!everyWork(s).some(v=>/break/i.test(v.title)))
     return {again:q.replace(holiday,' ').replace(/ (?:for|over|during|on) $/,' ').trim()};
  let m;const own=w=>everyWork(s).some(v=>v.title.toLowerCase().split(/[^a-z]+/).includes(w));
  if((m=/^ (?:(?:i|we|lets|let us|let me|lemme|can i|can we|could i|gimme|give me|need|want|to|take|have|get|go on|start|a|an|another|please|time for|just|deserve|should|a) )*(?:(\d{1,3}) ?(min|hour|m|h) )?(?:(?:quick|short|long|lil|little|tiny|mini|study) )*(break|brake|rest|breather|chill|nap)(?: (?:time|please|now|right now|real quick|lol|for|of|like|about))*(?: (\d{1,3}) ?(min|hour|m|h)?)?(?: (?:please|now|right now|break|brake|lol))* $/.exec(q))&&(m[3]!=='break'||m[1]||m[4]||/ (?:gimme|give me|lemme) /.test(q))&&!own(m[3])){
    const k=+(m[1]||m[4]||0)*(/^h/.test(m[2]||m[5]||'')?60:1);
    if(m[3]==='break'&&s.focus?.running)return null;
    if(m[3]==='brake'||k||/ (?:take|need|gimme|give me|want|lemme|let me|quick|short|time) /.test(q))return {again:k?'take a '+k+' min break':'take a break'};
  }
  if((m=/^ (?:(?:i|we|am|are|lets|let us|let me|lemme|gonna|going to|need to|want to|have to|gotta|time to|please|ok|okay|start|a|just|the|do|can|you|help me) )*(?:lock(?:ed|ing)? (?:me |us )?in|(?:put|get|set) me (?:on|in|into) (?:a )?focus(?: mode)?|pomodor+[aeiou]*|pomodro|pomo|grind(?:ing)?(?: time| mode)?|deep work|get in the zone|sprint)(?: (?:session|timer|mode|time))?(?: (?:for|like|about|on|with))*(?: (?:my |the )?(.+?))?(?: (?:please|now|right now|lol|on))* $/.exec(q))&&!own('lock')&&!own('sprint')){
   const x0=(m[1]||'').trim(),
     turn=/^(.+?) for ((?:a |an )?(?:\d{1,3}(?: ?(?:min|hour|m|h))?|half (?:an? )?hour|hour))$/.exec(x0),
     x=turn?turn[2]+' on '+turn[1].replace(/^with /,''):x0.replace(/^with /,''),
     t=/^(?:a |an )?(?:(\d{1,3})(?: ?(min|hour|m|h))?|(half (?:an? )?hour|an? hour|hour))(?: and (\d{1,2}|fifteen|twenty|thirty)(?: min)?)?(?: (?:on|for|of) (.+))?$/.exec(x),
     k=t?(t[3]?/half/.test(t[3])?30:60:+t[1]*(/^h/.test(t[2]||'')?60:1))+(+({fifteen:15,twenty:20,thirty:30}[t[4]]??t[4]??0)):0,
     about=t?t[5]||'':x;
   if(!x)return {again:/pomo/.test(q)?'pomodoro':'focus 25 min'};
   if(k>0&&k<=480&&!about)return {again:'focus '+k+' min'};
   if(about&&!/ (?:screen|door|file|pin|password|coffee) /.test(' '+about+' ')&&workSaid(about,s)?.rows?.length)return {again:'focus '+(k?k+' min ':'')+'on '+about};
  }
  const chats=(q,l)=>offerAsked(l)==='who'||RULES.some(r=>CHAT_IDS.has(r.id)&&(()=>{try{return r.when(q,l,{q,s});}catch{return false;}})());
   // ("25 on 5 off": work and rest; "start a 45")
   if((m=/^ (?:(?:do|start|lets|set|a|the|focus|study|work|please) )*(\d{2,3})(?: ?min)? ?(?:on|work|study|focus|and|\/)? (\d{1,2})(?: ?min)? (?:off|break|rest)(?: (?:please|timer))? $/.exec(q)))return {again:+m[1]===25&&+m[2]===5?'pomodoro':'focus '+m[1]+' min'};
   if((m=/^ (?:(?:start|do|set|give me|run|lets do) )(?:a |an |one )?(\d{1,3})(?: ?min)?(?: (?:timer|session|block|one))? $/.exec(q))&&+m[1]>=5&&+m[1]<=240)return {again:'focus '+m[1]+' min'};
   if(/^ (?:(?:wait|so|but|hey) )*are you (?:(?:an?|like|even|actually|the) )*(?:ai|bot|robot|chatbot|chatgpt|gpt|human|person|real person|computer|program|alive|dog|cat|horse|pony)(?: or (?:not|what|an? \w+))? $/.test(full))return {again:'are you real'};
   if(/^ (?:(?:omg|yay|woo|yes|hey|guess what|biscuit|dude|bro|lets go|finally) )*(?:i|we) (?:(?:just|actually|finally) )*(?:passed|aced(?: it)?|won|got (?:an? )?(?:a|a plus|100|hundred|perfect score)|killed it|nailed it)(?: (?:it|omg|yay|lets go|woo))* $/.test(full))return asEngine(plainCard('chat',[],{},'Yes! Well done.'),'mind:cheer');
   if((m=/^ (open|go to|show|show me|take me to|see) (?:the |my )?(planner|calendar|inbox|messages|grades|dashboard|home|to do list|alerts) (?:page|tab|screen|view) $/.exec(q)))return {again:'open '+m[2]};
   if(raw!==typed&&chats(full,raw))return {again:raw};
   if(n<=8&&!chats(full,raw)){
     const slim=(' '+full.trim()+' ').replace(AGAIN_FILL,'').replace(/\s+/g,' '),bare=slim.trim();
     if(slim!==full){
       if(!bare&&/ (?:hey|yo|hi|hello|hiya|heya|sup) /.test(' '+full.trim()+' '))return {again:'hi'};
       if(!bare)return asEngine(plainCard('chat',[],{},'I’m here if you need me.'),'mind:kind');
       if(chats(slim,bare))return offerAsked(bare)==='who'?offerCard(bare,s):{again:bare};
     }
   }
  return null;
 }
 /* The plainest words. A greeting or a filler in front of an ask says nothing about it ("hey whats due", "ok so what do i
    have tomorrow", "can u tell me whats due"), and the everyday questions have many short forms with one meaning ("hw
    tonight", "whats for friday", "am i missing anything", "move essay to sat", "wheres the essay"). Each is asked in the
    full words every rule here knows; the work, the classes and the names in it stay as typed. */
 const P_HELLO=new RegExp('^(?:(?:hey+|hi+|hello+|heya|hiya|yo+|ayo+|sup|howdy|good (?:morning|afternoon|evening))'
   +'(?:,? (?:there|biscuit|buddy|bud|pal|man|dude|bro|bot|pony|again))*|biscuit(?!\\s+(?:lite|full|more|most|less|big|small|size|bigger|smaller|name|coat|colou?r|harness|settings?|off|on|rules?|help|mode|sleep|sit)\\b))[\\s,!.]+','i'),
  P_FILL=new RegExp('^(?:ok(?:ay)?|kk?|so+|well|alr(?:ight)?|um+|uh+|oh|ah|wait|hold on|anyways?|bro|bruh|dude|man|omg|ugh'
   +'|lol|sorry|quick (?:question|q)|question|real quick|hmm+)[\\s,!.:]+','i'),
  P_ASK=new RegExp("^(?:what|whats|what's|wats|wat|wut|when|whens|when's|where|wheres|where's|which|who|whos|who's|how"
   +"|hows|how's|why|is|are|am|do|does|did|can|could|would|will|should|any|anything|give|show|tell|open|go to|take me"
   +"|find|list|see|check|look up|pull up|bring up|remind|set|start|stop|pause|add|make|create|put|move|push|plan|help"
   +"|quiz|mark|turn|switch|change|hide|i|im|i'm|ive|i've|my|the|lets|let's|let me|study|focus|undo|cancel|close"
   +"|search|delete|remove)\\s+\\S|^now what\\b",'i'),
  P_NOUN=new RegExp('\\b(?:hw|homework|assignments?|due|tests?|quiz(?:zes)?|exams?|grades?|planner|calendar|inbox|timer'
   +'|essay|lab|project|late|missing|(?:dark|light) mode|files|undo)\\b','i'),
  P_TELL=new RegExp("^(?:please |pls |plz )?(?:(?:(?:can|could|would|will) (?:you|u|ya) (?:(?:please|pls|plz|just) )*)?"
   +"(?:(?:tell|show|give) (?:me|us)(?: again)?|remind me again|remind me(?= (?:what(?:'?s| is| are| do| does| did)|which|where|how (?:many|much|long)) )|let me know|check|see)|(?:do|did) (?:you|u) (?:even )?know"
   +"|(?:got )?any idea|(?:i|we) (?:just )?(?:(?:want|need) to|wanna|gotta|(?:woul)?d like to) (?:know|see|check)"
   +"|(?:i'?m |i am )?(?:just )?(?:wondering|curious))[\\s,:]+(?=(?:what|whats|what's|wats|when|whens|when's|which|where"
   +"|wheres|where's|how (?:much|many|long|am|is|are|do)|hows|how's|if (?:i|im|i'm|there|my|the|we)|whether|my (?:\\w+ ){0,3}grades?)\\b)",'i');
 // ("tell me when the essay is due", "do you know if i have hw tomorrow", "what i have tomorrow")
 function askedStraight(t){
  let m;const have=w=>/^got$/i.test(w)?'have':w;
  if((m=/^(?:if|whether) (?:i|we) (have|got|need) (.+)$/i.exec(t)))return 'do i '+have(m[1])+' '+m[2];
  if((m=/^(?:if|whether) (?:i am|i'm|im) (.+)$/i.exec(t)))return 'am i '+m[1];
  if((m=/^(?:if|whether) there(?:'s|s| is| are) (.+)$/i.exec(t)))return 'is there '+m[1];
  if((m=/^(when|where|what time|what day) ((?:the|my|our) .+?) (is|are)( due)?(?: again)?$/i.exec(t)))return [m[1],m[3],m[2]].join(' ')+(m[4]||'');
  if((m=/^(what|how (?:much|many) (?!do\b|did\b|does\b)\w+|which (?!do\b)\w+) (?:i|we) (have|need|got)\b(.*)$/i.exec(t)))return m[1]+' do i '+have(m[2])+m[3];
  if((m=/^what ((?:my|the) .+?) is( .+)?$/i.exec(t)))return 'what is '+m[1]+(m[2]||'');
  return t;}
 const P_NAMES={mon:'monday',tue:'tuesday',tues:'tuesday',wed:'wednesday',wednes:'wednesday',thu:'thursday',thur:'thursday',
   thurs:'thursday',fri:'friday',sat:'saturday',satur:'saturday',sun:'sunday'},
  P_DAY='(today|tonight|tomorrow(?: (?:night|morning|evening|afternoon))?|(?:this |next |the |all )?(?:week|weekend)'
   +'|(?:this |next |the |coming )?(?:mon|tues?|wed(?:nes)?|thu(?:rs?)?|fri|sat(?:ur)?|sun)(?:day)?)s?',
  P_FOR='(?: (?:for|on|over))? ',
  P_WORK='(?:homeworks?|work|schoolwork|school work|assignments?|stuff|school stuff|things?|tasks?|to dos?|todos?|anything|something|everything)',
  P_DO='(?:do|be doing|finish|complete|turn in|hand in|submit|get done|have done|work on|study|read)',P_DONE='(?:done|finished|completed|turned in|handed in|submitted|in)',
  P_LEFT='(?: (?:i have|we have|do i have|do we have|i got|that is|that are|is|are|left|to do|to finish|to turn in|to hand in|due|needed|assigned|coming up|for school|for class|at all|else))*',
  P_REST=new RegExp('(?: (?:please|lol|lmao|bro|bruh|dude|man|biscuit|thanks|again|real quick|rq|asap|though|tho|btw|exactly|yo|huh|for me))+ $'),
  // what there is to do on a day, or in a week: the day is the last thing said
  P_LIST=[new RegExp('^ (?:(?:please|show|me|list|see|check|all|the|my|our|any|some|got|gimme|give|what|is|are|there|do|i|we|have|of|other|more|like) )*'+P_WORK+P_LEFT+P_FOR+P_DAY+' $'),
   new RegExp('^ (?:(?:my|the|all|show|me|what|is|any|list) )*'+P_DAY+' (?:s )?'+P_WORK+'(?: (?:due|to do|left))* $'),
   new RegExp('^ what(?: (?:all|else|exactly))*(?: '+P_WORK+')? (?:do|does) (?:i|we)(?: (?:still|even|all))* (?:(?:have|need|got|have got)(?: (?:left|coming up|going on|planned|due))*(?: to '+P_DO+')?|turn in|hand in|submit)'+P_FOR+P_DAY+' $'),
   new RegExp('^ what(?: (?:all|else))* (?:(?:have|has) (?:i|we) got|(?:i|we)(?: (?:still|even|all))* (?:have got|have|got|need))(?: (?:left|coming up|due|to '+P_DO+'))*'+P_FOR+P_DAY+' $'),
   new RegExp('^ what(?: (?:all|else|'+P_WORK+'))* (?:needs?|has|have|must|got|gets)(?: to)? (?:be |get )?'+P_DONE+P_FOR+P_DAY+' $'),
   new RegExp('^ what (?:am i|are we) (?:supposed|meant|expected) to '+P_DO+P_FOR+P_DAY+' $'),
   new RegExp('^ what is(?: (?:there|left|to do|there to do|for homework|assigned|needed|happening|going on|coming up|on my plate|on the agenda|(?:the|my) (?:homework|work)|homework|all|still|else))+'+P_FOR+P_DAY+' $'),
   new RegExp('^ what is for '+P_DAY+' $')],
  P_DUE=new RegExp('^ (?:what(?: is)? )?due(?: on| for)? '+P_DAY+' $'),
  P_SHOULD=new RegExp('^ what should (?:i|we) (?:get done|be doing|finish|complete|knock out|tackle|be working on)(?: first)?'+P_FOR+P_DAY+' $'),
  // all there is to do, without a day ("what do i have", "whats coming up", "my to do list", "any hw")
  P_ALL=[new RegExp('^ (?:(?:please|show|me|see|view|check|give|get|open|what is|is|on|in|let|let me|the|my|a) )*(?:(?:full|whole|entire|complete) )?(?:to do list|todo list|to dos|homework list|work list|assignment list|assignments list|list|to do|agenda|plate)(?: (?:right now|now|today))? $'),
   new RegExp('^ (?:(?:and|so|okay|ok) )*what(?: (?:all|else|exactly|homework|work|assignments|stuff|things))*(?: do i| do we| have i| am i)(?: (?:still|even|have to|need to|got to|supposed to))*(?: (?:have|got|get|do|turn in|finish|complete))(?: (?:to do|due|left|going on|coming up|right now|now|planned|soon|assigned|in total|total|for homework|for school|at all|else))* $'),
   new RegExp('^ (?:(?:show|me|list|see|view|give|check|what is|what are|tell|any|all|my|the|is there|are there|anything|something|stuff|things|homework|work|assignments?) )*(?:upcoming|coming up|coming up soon|coming soon|due soon|coming due)(?: (?:homework|work|assignments?|stuff|things|deadlines?|due dates?|for me|soon|next|now|right now|dates?))* $'),
   new RegExp('^ (?:list |show me |show |tell me |see |give me )?(?:everything|all|all the stuff|all the things|all the work|all of the work|whatever|all the homework|all the assignments) (?:i|we)(?: (?:still|even|all))* (?:have|got|need|am supposed)(?: (?:to do|to finish|to turn in|due|left|to get done|coming up))* $'),
   new RegExp('^ (?:list everything|list it all|list all|everything due|what (?:needs|has|still needs|still has) to (?:be|get) (?:done|finished|turned in)|what needs doing|what else is (?:there|due)|what (?:homework|work|assignments) (?:is|are) (?:there|due|left))(?: (?:please|still|soon|now|right now))* $'),
   new RegExp('^ (?:(?:is|are) there |(?:do|did) (?:i|we) (?:have|get) |got |have |(?:have )?i got )?any (?:other |more )?(?:homework|work|assignments?|schoolwork)(?: (?:left|due|to do|at all|right now|now|assigned))* $'),
   new RegExp('^ (?:(?:please|show|see|view|check|give|list|get|me|all) )+(?:my |the |our )?(?:homework|assignments|schoolwork)(?: (?:please|now|right now|for me))* $')],
  P_VERB='(?:move|push|shift|switch|change|put|set|make|reschedule|schedule|plan|do|bump|delay|postpone|shove|slide|drag)',
  P_CAN='(?:(?:please|can you|could you|will you|just|quickly|i will|i am going to|i want to|i need to|let us|let me|lets) )*';
 // (a title of two words or more, typed out: "go to the quiz 6.1-6.3 systems")
 const P_HELD='zqtitle';
 function heldTitle(t,s){
  for(const v of nearest(everyWork(s).filter(v=>v.still),s).sort((a,b)=>b.title.length-a.title.length)){
    const w=v.title.match(/[a-z0-9]+/gi)||[];
    if(w.length<2||t.length<w.join('').length)continue;
   const re=new RegExp('(^|[^a-z0-9])'+w.join('[^a-z0-9]+')+'(?![a-z0-9])','i');if(re.test(t))return {work:v,title:v.title,line:t.replace(re,'$1'+P_HELD)};}
  return null;}
 /* A part of a title that only one open piece of work has ("hw 4.5", "unit 5 hw 3", "ch 15", "membranes & transport"), where a
    line opens it, asks when it is due, moves it or tells it done: that very work. A page, a class or a file of the name comes first. */
 const P_BARE=/^(?:planner|calendar|grades?|inbox|messages?|files?|modules?|announcements?|discussions?|syllabus|people|settings|notes?|timer|music|review|flashcards?|cards|courses?|classes|tests?|homework|assignments?|today|tonight|tomorrow|everything|something|anything|nothing|focus|study|studying|dashboard|pages?|weeks?|weekend|school|class|break|theme|themes|market|feedback|rubrics?|attendance|schedule|points|average|undo|help|work|stuff|due|late|missing)$/,
  P_ROOM=/^ (?:(?:the|my) )?(?:grade impact|focus(?: room| mode)?|review(?: room| deck)?|course hub|planner|home|split|whats new|what is new|save files|make it yours|screen sharing|dark hours|my (?:other )?computers|deadline alerts|market|study room|reader) $/,
  P_NAMED=[new RegExp('^( (?:(?:please|just|can you|could you|will you|i want to|i need to|let me|lets|let us) )*(?:open(?: up)?|show(?: me)?|find(?: me)?|give me|go to|take me to|jump to|pull up|bring up|see|view|look at|where is) (?:the |my |that |our )?)(.+?)((?: (?:page|assignment|please|now|again|for me))* )$'),
   new RegExp('^( (?:when|what day|what time|how long until|how much time until|how many days until) (?:is |are )?(?:the |my |our )?)(.+?)((?: is| are)?(?: due)?(?: date)?(?: again)? )$'),
   new RegExp('^( (?:(?:please|can you|could you|will you|just|i will|i am going to|i want to|i need to|let us|let me|lets) )*(?:move|push|shift|switch|put|reschedule|schedule|bump|delay|postpone|do) (?:the |my |that |this )?)(.+?)( (?:(?:to|for|on|until|over to|back to) )?'+P_DAY.replace('(','(?:')+' )$'),
   new RegExp('^( (?:the |my )?)(.+?)( to '+P_DAY.replace('(','(?:')+' )$'),
   new RegExp('^( (?:(?:i|we) )?(?:(?:am|have|just|already|finally|all) )*(?:did|done with|done|finished with|finished|completed|submitted|turned in|handed in) (?:the |my |that )?)(.+?)((?: (?:already|now|finally|today|please))* )$'),
   new RegExp('^( (?:the |my |that )?)(.+?)((?: (?:is|was|all|already|finally|now))* (?:done|finished|complete|completed|submitted|turned in|handed in) )$')];
 function namedPart(t,s){
  const flat=v=>' '+spell(String(v).replace(/['\u2018\u2019]/g,'').replace(/[^\p{L}\p{N}.]+/gu,' ')).replace(/[^\p{L}\p{N}]+/gu,' ').trim()+' ',
    q=spell(t).replace(/ (?:wheres|where s) /g,' where is ').replace(/ whens /g,' when is ');
  let names=null;
  for(const [i,re] of P_NAMED.entries()){const m=re.exec(q);if(!m)continue;const x=flat(m[2]),w=x.trim().split(' ');if(x.length<6||!i&&P_ROOM.test(x))continue;
   names=names||nearest(everyWork(s).filter(v=>v.still),s).map(v=>[v,flat(v.title)]);
   const hits=names.filter(v=>v[1].includes(x));
   if(hits.length!==1)continue;
   const [v,name]=hits[0];
   if(w.length===1&&(w[0].length<5||P_BARE.test(w[0])||kindOf(w[0])||list(s.courses).some(c=>r42CourseWord(c,w[0],s))))continue;
   if(w.every(n=>FIN_FILL.test(n)||P_BARE.test(n)||!!kindOf(n)))continue;
   if(!i){
     const same=[...list(s.files),...list(s.pages),...list(s.announcements),...list(s.notes),...list(s.bookmarks),...list(s.discussions)].map(o=>
       flat(String(o?.title||o?.name||'').replace(/\.[a-z]{2,5}$/i,''))).filter(n=>
       n.includes(x));
     if(same.includes(x)||same.length&&!name.startsWith(x))continue;
   }
   return {work:v,title:v.title,line:m[1]+P_HELD+m[3]};}
  return null;}
 const P_SHOW=new RegExp('^ (?:(?:please|just|can you|could you|will you|i want to|i need to|let me|lets|let us) )*(?:open(?: up)?|show(?: me)?|find(?: me)?|get|give me|go to|take me to|jump to|pull up|bring up|see|view|look at|where is|what is) (?:the |my |that |our )?'+P_HELD+'(?: (?:page|assignment|please|now|again|for me))* $'),
  P_TOLD=new RegExp('^ (?:(?:(?:i|we) )?(?:(?:am|have|just|already|finally|all) )*(?:did|done with|done|finished with|finished|completed|submitted|turned in|handed in) (?:the |my |that )?'+P_HELD+'|(?:the |my |that )?'+P_HELD+'(?: (?:is|was|all|already|finally|now))* (?:done|finished|complete|completed|submitted|turned in|handed in))(?: (?:already|now|finally|today|please))* $');
 function plainWay(t,s,titles,held){
  let q=spell(mend(t,s)).replace(/ whens /g,' when is ').replace(/ (?:wheres|where s) /g,' where is ').replace(/ lemme /g,' let me ').replace(/ ill /g,' i will ');q=q.replace(P_REST,' ');let m;
  const work=x=>{if(held)return x.trim()===P_HELD;const hit=workSaid(x.trim(),s);return !!hit&&!hit.missing&&!hit.unknown&&!hit.bare&&hit.rows.some(v=>v.still);},
   dayOf=w=>{const next=/^next /.test(w),x=w.replace(/^(?:this|next|the|all|coming) /,'').replace(/^tomorrow .*/,'tomorrow');
    if(/^week/.test(x))return (next?'next ':'this ')+x;if(x==='sat'&&titles.some(n=>/\bsat\b/.test(n)))return '';const d=P_NAMES[x.replace(/day$/,'')];return d?(next?'next ':'')+d:x;};
  if(/^ tomorrow $/.test(q))return 'anything due tomorrow';
  // (work that is called "Homework for Wednesday, 11/4" is meant itself, unless it has long been late)
  const called=q.replace(/^ (?:(?:what|is|are|the|my|our|show|me|open|find|see|do|i|we|have) )+/,' ').trim();
  if(!held&&/^\S+ \S+ \S/.test(called)&&everyWork(s).some(v=>v.still&&(v.dueAt===null||v.dueAt>(stamp(s.now)??0)-14*864e5)&&spell(v.title).replace(/[^a-z0-9]+/g,' ').startsWith(' '+called+' ')))
    return '';
  for(const re of P_LIST)if((m=re.exec(q))){const day=dayOf(m[1]);return day?'anything due '+day:'';}
  // (by a day: all there is up to it)
  if((m=new RegExp('^ (?:(?:what|is|are|show|me|list|my|all|the|any|do|i|we|have|need|got|to|get|that|else) )*(?:'+P_WORK+' )?(?:(?:due|turned in|turn in|hand in|submit|finish|do|done|complete) )*by '+P_DAY+' $').exec(q))){
    const day=dayOf(m[1]);
    return /^(?:tomorrow|[a-z]{3,6}day)$/.test(day)&&day!=='today'?'whats due until '+day:day==='this weekend'?'whats due before the weekend':'';
  }
  if(/^ (?:what should (?:i|we) be (?:doing|working on)(?: first)?|now what|what do (?:i|we) do(?: first)?)(?: (?:now|right now|next))? $/.test(q))return 'what should i do first';
  if(!/^ (?:(?:show|open|see|view)(?: me)? )?all (?:of )?(?:(?:my|the) )?assignments $/.test(q)&&P_ALL.some(re=>re.test(q))&&!/^ (?:(?:please|show|open|list) )*(?:show |open |list )?(?:all )?(?:assignments|to do) $/.test(q))return 'what do i have to do';
  if((m=P_DUE.exec(q))){const day=dayOf(m[1]);return /^(?:today|tonight|tomorrow|[a-z]{3,}day)$/.test(day)&&day!=='yesterday'?'anything due '+day:'';}
  if((m=P_SHOULD.exec(q))){const day=dayOf(m[1]);return day?'what should i do '+day:'';}
  if(/^ (?:am i|are we) missing(?: (?:any|anything|something|a|an|some|in|my|work|homework|assignments?|stuff|things?|class|classes|school|right now))+ $/.test(q))return 'whats missing';
  if(/^ (?:what|which ones?) (?:am i|are we) (?:still )?(?:behind|late)(?: (?:on|in|with|for|now|right now|school|class|homework|work|my))* $/.test(q))return 'whats missing';
  if(/^ (?:what do i|do i) (?:still )?owe(?: (?:anything|any|work|homework|my|the|teachers?|assignments|in|for|to|class|classes))* $/.test(q))return 'whats missing';
  if((m=/^ (?:do i have )?(?:anything|something|stuff|things|whatever)(?: (?:else|due|left|to do))* (?:for|in) (?:my |the )?(.+?)(?: class)? $/.exec(q))||(m=/^ (?:do i have |is there |are there |we got |i got |got )?any (?:other |more )?(?:homework|work|assignments?)(?: (?:due|left|to do|assigned))* (?:for|in) (?:my |the )?(.+?)(?: class)? $/.exec(q))||(m=/^ (?:my |the )?(.+?) (?:what is due|to do|to dos?|todo|to do list|due|stuff to do) $/.exec(q))){
    const hit=workSaid(m[1],s);
    if(hit?.bare&&hit.rows.some(v=>v.still)&&!m[1].trim().split(' ').some(w=>kindOf(w)))return m[1]+' homework';
  }
  if((m=/^ when are (?:my|the|our) (tests|quizzes|exams)(?: (?:and quizzes|for|this week|next week|coming up))* $/.exec(q)))return 'any '+m[1]+(/ next week /.test(q)?' next week':/ this week /.test(q)?' this week':' coming up');
  if((m=new RegExp('^ '+P_CAN+P_VERB+' (?:(?:all|of|my|the|every) )*(?:homework|work|schoolwork|assignments|stuff|it all|all of it|everything) (?:to|for|on|until) '+P_DAY+' $').exec(q))){
    const day=dayOf(m[1]);
    return day?'move everything to '+day:'';
  }
  // one piece of work: when it is due, the work itself, the day it is put on
  if((m=/^ when is (?:the |my |our )?(.+?) due(?: date)? $/.exec(q))&&(!!held||/\bwhen'?s\b/i.test(t))&&work(m[1]))return 'when is the '+m[1]+' due';
  if((m=/^ (?:how long|how much time) (?:do i|have i|i) (?:still )?(?:have|got)(?: left)? (?:for|on|until|to do|to finish|before) (?:the |my )?(.+?)(?: is due)? $/.exec(q))&&work(m[1]))return 'how long until the '+m[1]+' is due';
  if((m=new RegExp('^ '+P_CAN+'(?:go to|take me to|get me to|bring me to|bring up|pull up|see|view|look at|jump to|click(?: on)?|navigate to|where is|show me|give me) (?:the |my |that |our )?(.+?)(?: (?:page|assignment))? $').exec(q))&&
    !/ (?:due|rubric|grade|score|points|feedback|comments?|notes?|files?|link|instructions|directions|submission) /.test(' '+m[1]+' ')&&
    work(m[1])&&
    (!!held||workSaid(m[1].trim(),s)?.rows.filter(v=>v.still).length===1))
    return 'open the '+m[1];
  if((m=new RegExp('^ '+P_CAN+P_VERB+' (?:the |my |that |this )?(.+?)(?: (?:to|for|on|until|over to|back to))? '+P_DAY+' $').exec(q))||(m=new RegExp('^ (?:the |my )?(.+?) to '+P_DAY+' $').exec(q)))
    if(!/^(?:next |this )?week$/.test(m[2])&&!/ (?:due|date|timer|reminder|note) /.test(' '+m[1]+' ')&&work(m[1])){
      const day=dayOf(m[2]);
      if(day)return 'move the '+m[1]+' to '+(day==='tonight'?'today':day);
    }
  // the timer, a break, a page, how the grades are, a hello
  if((m=/^ (?:(?:please|a|an|one|another|quick|start|set|do|let us|lets|give me|for) )*(\d{1,3}) ?(m|min|h|hour)(?: (?:long|focus|study|work|studying|homework|deep work))?(?: (?:session|block|timer|sprint|focus|countdown|clock))?(?: timer)? $/.exec(q))){const k=+m[1]*(/^h/.test(m[2])?60:1);if(k>0&&k<=480)return 'start a '+k+' min timer';}
  if(/^ (?:(?:please|just|really) )*(?:(?:(?:i|we) )?(?:need|want|deserve)|can (?:i|we) (?:have|get|take)|could (?:i|we) (?:have|get|take)|may i have|taking|take|let us (?:have|take))(?: (?:a|an|some|quick|short|little|to have|to take|another))* (?:break|breather)(?: (?:now|time|right now))* $/.test(q))return 'take a break';
  if(/^ take (?:5|five) $/.test(q))return 'take a 5 min break';
  if((m=/^ (?:the |my )?(planner|calendar|inbox|messages|grades|courses|home|dashboard) (?:page|tab|screen|view) $/.exec(q)))return 'open '+m[1];
  if(/^ is (?:this|it) (?:the |a |an |that |some |my )?(?:thing|app|tool|helper|extension|bot|program|assistant|place)(?: (?:that|which|who|for|to|where|with|i|you) .*)? $/.test(q))return 'who are you';
  if(/^ show grades $/.test(q)&&(s.settings?.showGrades===true||s.showGrades===true))return 'show my grades';
  if(/^ (?:what is (?:good|poppin|popping|crackin|cracking)|wassup|wsg|wsp) $/.test(q))return 'whats up';
  return '';}
 /* The pages, the settings and the rest by the names people use for them ("open settings", "my classes", "split screen", "any
    reminders", "take a tour", "did i do everything"): each led to the page, the setting or the answer that is there already. */
 const P_OPENS='can you|could you|please|go to|take me to|bring me to|open up|open|pull up|show me|show|see|view|check|list|get|give me|where is|where are|find|what are|what is|which are|the|my|me|all|our|a',P_OPEN='(?:(?:'+P_OPENS+') )*',
  P_END='(?: (?:please|now|again|page|tab|section|screen|menu|for me|do i have|i have|here))* $',
  P_COURSE='(?:courses?|class|classes|subjects?)',
  P_PLACES=[
   [new RegExp('^ '+P_OPEN+'(?:(?:change|edit|adjust|canvas harness|extension|app|general) )*(?:the |my )?(?:settings?|preferences)'+P_END),'customize'],
   [new RegExp('^ '+P_OPEN+'(?:(?:change|edit|adjust) )*(?:the |my )?(?:looks?|appearance|design)(?: of (?:this|it|the page|my page|canvas))?'+P_END),'customize'],
   [new RegExp('^ '+P_OPEN+'(?:(?:your|biscuit|biscuits|his|her) settings?|(?:your|biscuit|biscuits|pet|his|her) (?:settings|options))'+P_END),'biscuit settings'],
   [new RegExp('^ (?:(?:'+P_OPENS+'|change|pick|choose|switch|set|new|different|another|some|other|more|cool|try|use|want|i|to|add|is|there|are) )*(?:scenes?|backgrounds?|wallpapers?)(?: (?:are there|do you have|are available))?'+P_END),'customize'],
   [new RegExp('^ (?:(?:pick|choose|find|get|try|different|another|new|other|more|some|cool|a|me|i|want) )+themes?'+P_END),'customize'],
   [new RegExp('^ (?:(?:'+P_OPENS+'|take|start|do|begin|redo|replay|i|want|need) )*(?:tour|welcome tour|tutorial|walkthrough|intro)(?: of (?:this|the page|canvas harness|it))?'+P_END),'welcome tour'],
   [/^ (?:can you |please )*show me around $/,'welcome tour'],
   [/^ (?:can you |please )*show me (?:how (?:this|it|everything) works|the ropes) $/,'how does this work'],
   [new RegExp('^ (?:(?:can you|how do i|please|i want to|let me|where do i|where can i) )*(?:choose|pick|change|edit|manage|hide|show or hide|unhide|remove|reorder|sort|order|rename|arrange|rearrange|organi[sz]e|move|add|drop|delete)'
     +'(?: (?:a|an|my|the|some|which|around|or|new|order|of|names?|for|show|what))* '+P_COURSE+'(?: (?:names?|order|list|show|nicknames?|shows?|appear|i see|on home|around))*'+P_END),'rename a course'],
   [new RegExp('^ '+P_OPEN+P_COURSE+' (?:names?|nicknames?|order)'+P_END),'rename a course'],
   [new RegExp('^ which '+P_COURSE+' (?:show|shows|appear|are shown|are hidden|show up)'+P_END),'rename a course'],
   [/^ (?:nothing|is there anything|anything) (?:left|else)(?: to do)? $/,'am i caught up'],
   [/^ (?:did (?:i|we) (?:do|finish|complete|turn in|get) (?:everything|it all|all of it|all my (?:homework|work|assignments)|everything done)|(?:is|are) (?:everything|it all|all my (?:homework|work|assignments|stuff)) (?:done|finished|turned in|submitted|in)|am i (?:all )?(?:done|finished|caught up|on track)(?: (?:with everything|for (?:today|tonight|now|the day|the week|this week)|yet|now|today))*|caught up|all caught up) $/,'am i caught up'],
   [new RegExp('^ (?:next up|what comes next|what is up next|what is after that|next (?:assignment|homework|thing|task|work|one|due)|(?:show|open|see) (?:the |my )?next(?: (?:assignment|thing|one))?)'+P_END),'whats next'],
   [new RegExp('^ (?:(?:what is|tell me|give me|show me) )?(?:the |todays? )*date(?: (?:is it|today))*'+P_END),'what day is it'],
   [new RegExp('^ what (?:day|date) is (?:today|it today)'+P_END),'what day is it'],
   [new RegExp('^ (?:(?:new|start|make|write|add|take|jot|another|a|quick|note|write down) )+(?:notes?|this down|something down|that down)'+P_END),'take a note'],
   [/^ (?:write|jot|note) (?:this|something|that|it) down $/,'take a note'],
   [/^ (?:(?:i|we) (?:(?:really|just) )?(?:want|need|have|got|am going|am gonna) to (?:study|concentrate|get focused|start studying)|help me (?:focus|concentrate)|study (?:mode|session|time)|time to study|i (?:should|gotta|must) (?:study|focus))(?: (?:now|right now|please|tonight|today))* $/,'start studying'],
   [new RegExp('^ (?:(?:make|create|add|write|new|start|some|a|new) )+(?:flash ?cards?|study cards?)'+P_END),'flashcards'],
   [new RegExp('^ '+P_OPEN+'(?:(?:class|course|school) )?(?:files|materials|documents|docs|handouts|slides|resources)'+P_END),'open materials'],
   [new RegExp('^ '+P_OPEN+'(?:(?:class|course) )?(?:modules|units)'+P_END),'open course hub'],
   [new RegExp('^ '+P_OPEN+'(?:workspace|main page|home page|front page|main screen|start page|homescreen|home screen)'+P_END),'home'],
   [new RegExp('^ '+P_OPEN+'discussions?(?: boards?)?'+P_END),'any discussions'],
   [/^ (?:did (?:i|we) get (?:any|some|a|my) (?:new )?(?:grades?|scores?)(?: back)?|(?:any|some) grades? (?:back|in|out|posted)|did (?:my |the )?teachers? grade (?:anything|something|my work|stuff))(?: (?:yet|today|lately|recently))* $/,'any new grades'],
   [new RegExp('^ (?:(?:hide|move|turn off|close|collapse|put|show|change|where is) )*(?:the |my )?(?:sidebar|side bar|dock|course bar|top bar|nav bar|navigation)(?: (?:on|to|at|in) (?:the )?(?:left|right|top|bottom|side)(?: side)?)?'+P_END),'move the dock'],
   [/^ (?:(?:make|turn) )?(?:biscuit|the pet|my pet|him|the pony|pet|pony) (?:bigger|smaller|larger|tiny|huge|big|small)$|^ (?:bigger|smaller|larger) (?:biscuit|pet|pony) $|^ make (?:biscuit|the pet|my pet|him|the pony) (?:bigger|smaller|larger|tiny|huge|big|small) $/,'biscuit size'],
   [new RegExp('^ (?:(?:can you|how do i|please|i want to|let me|help me) )*(?:calculate|compute|work out|figure out|estimate|predict) (?:(?:my|the|a|what|final|overall|semester|class) )*(?:grades?|average)(?: (?:be|will be|is))?'+P_END),'grade impact'],
   [/^ (?:brb|gtg|g2g|ttyl|talk later|be right back|one sec|hold on|in a bit|not now|maybe later) $/,'later'],
   [/^ (?:hru|how r you|how are ya|how you doing|you good|wyd|what are you doing|what are you up to|hows life) $/,'whats up'],
   [/^ (?:(?:can you|please|do|show me|show|lets|let us|come on|now|a|some|another|your|you) )*(?:tricks?|dance|sing|jump|sit|spin|hop|roll over|play dead|play|game|games|play with me|play a game|entertain me|do something|do something fun|something fun)(?: (?:please|for me|now|boy|with me))* $/,'lets play'],
   [/^ do you (?:like|love) me $|^ (?:are you my friend|are we friends|i missed you|i miss you) $/,'i love you'],
   [/^ (?:how old are you|where are you from|where do you live|when is your birthday) $/,'who are you'],
   [new RegExp('^ (?:(?:turn off|turn on|mute|unmute|stop|no|the|a|timer|focus|sound|chime) )*(?:sounds?|chimes?|mute|timer sound|mute the timer|volume)(?: (?:off|on))?'+P_END),'mute'],
   [/^ (?:(?:set|make|start|a|an|the|my|new) )*(?:alarm|alarm clock)(?: (?:please|now))* $|^ snooze(?: (?:it|this|that))? $/,'remind me later'],
   [/^ (?:zoom in|make (?:it|everything|the page|this|words) (?:bigger|larger)|bigger|larger) $/,'bigger text'],
   [/^ (?:zoom out|make (?:it|everything|the page|this|words) smaller|smaller) $/,'smaller text'],
   [new RegExp('^ '+P_OPEN+'(?:(?:(?:new|another|other|different|more|change|pick|choose|get|swap|switch) )+pets?|pets|pet (?:store|shop|list))'+P_END),'change pet'],
   [/^ (?:please )?(?:delete|remove|take off|get rid of|scrap|cancel) (?:that|that one|this|what i just (?:added|did)|the last (?:one|thing)) $/,'undo'],
   [new RegExp('^ (?:export|download|save) (?:my |the )?(?:planner|plan|due dates|deadlines|schedule)'+P_END),'export calendar'],
   [/^ custom $/,'customize'],
   [new RegExp('^ (?:(?:please|can you|open|open up|go to|show me|show|where is|the) )*(?:ai help|ai panel|help from ai|help with ai)'+P_END),'ai tools'],
   [new RegExp('^ (?:(?:where (?:is|are)|show me|see|view|read) )?my notes'+P_END),'open notes'],
   [/^ (?:idk|i do ?nt know|i do not know|i dont know|not sure|dunno|no idea|i have no idea|no clue|i have no clue)(?: (?:what to do|where to start|what to start with|what to do first))? $/,'help'],
   [/^ (?:come|come here|here boy|come here boy|where are you|where did you go) $/,'are you there'],
   [new RegExp('^ '+P_OPEN+'(?:people|classmates|students|(?:class |student )?roster|class list|student list|who is in my classes)'+P_END+'|^ (?:who|who all|who else) (?:is|are) (?:all |else )?(?:in|taking) (?:my |the |our )?(?:class|classes|courses?)(?: with me)? $|^ can i see (?:everyone|everybody|who is) in (?:my |the |our )?(?:class|classes|courses?) $'),'open people'],
   [/^ (?:(?:tell|give|say|show|do|sing) )*(?:me |us )?(?:(?:a|an|another|some|one|something) )*(?:riddle|fun facts?|facts?|quote|story|song|pun|funny|joke|jokes)(?: please)? $/,'tell me a joke']],
  // (nothing of these is in Canvas or here: said so, before a guess opens some page)
  P_NOTHERE=[
   [/^ (?:(?:what|which|when|how|is|are|do|does|did|where|my|the|open|show|me|see|check|whats) )*(?:class times?|(?:class|bell|school|period) schedule|timetable|time table)(?: (?:today|tomorrow|please|for today|for tomorrow))* $|^ (?:what|which) (?:class|classes|period|periods) (?:do|did|am|are|is|will) .*(?:next|today|tomorrow|now|first|last|have|on [a-z]+day) $|^ when (?:is|are|does|do) (?:my |the )?(?:next |first |last )?(?:class|classes|period|lunch)(?: (?:start|end|begin|over|out|today|tomorrow|over today|get out))* $|^ when (?:is|does) school (?:start |end |over |out |get out )(?:today|tomorrow) $|^ what time (?:is|does|do) (?:my |the )?(?:next |first |last )?(?:class|classes|period|school|lunch)(?: (?:start|end|begin|over|out|today|tomorrow|get out))* $/,'Canvas doesn’t list your class times.'],
   [/^ (?:what|which) (?:room|classroom|building|period|block) (?:is|am i in for|for) .+ $|^ (?:where is|what is the room for) (?:my )?.+ (?:class|classroom|room) $/,'Canvas doesn’t say that about a class.'],
   [/^ (?:is there|do (?:i|we) have|are we having|is it a|is|will there be) (?:(?:any|a|no|tomorrow|today|there) )*(?:school|snow day|day off|holiday|half day|late start|early dismissal|early release)(?: (?:today|tomorrow|on [a-z]+|this week|next week|[a-z]+day))* $|^ (?:snow day|no school|day off)(?: (?:today|tomorrow|[a-z]+day))? $/,'I don’t see days off in your Canvas.'],
   [/^ (?:(?:how|do|i|can|where|is|the|to|open|use|show|me|start|my|page|screen|a|in) )*(?:split(?: ?(?:screen|view|the page|the screen|button))?|side by side|multitask|multitasking|two pages(?: (?:at once|side by side|together|next to each other))?|(?:a )?second page|two tabs side by side)(?: (?:please|view|mode))* $|^ (?:put|open) .+ (?:side by side|next to each other) $/,'Press Split at the top of the page. A second page opens beside this one.']];
 /* A small sum, or a score as a percent ("5*7", "whats 12 x 15", "20% of 45", "18/20 as a percent", "17 out of 20"). A plain
    "12/9" may be a day and stays one. */
 function sumSaid(line){
  const show=x=>{const r=Math.round(x*1e4)/1e4;return Math.abs(r)>=1e15||r===0&&x!==0?String(+x.toPrecision(6)):r.toLocaleString('en-US',{maximumFractionDigits:4});};
  let t=' '+String(line||'').toLowerCase().replace(/(\d),(?=\d{3}\b)/g,'$1').replace(/[=?!]+\s*$/,'').trim()+' ',asked=false,pct=false,m;
  t=t.replace(/^ (?:(?:what(?:'?s| is)|calculate|calc|compute|how much is|what does|work out) )/,()=>{asked=true;return ' ';}).replace(/ (?:equal|equals|make|be) $/,' ');
  t=t.replace(/ (?:as|in|to) (?:a )?(?:percent|percentage|%) $/,()=>{pct=true;return ' ';});if((m=/^ (?:what )?(?:percent|percentage)(?: is| of)? (.+)$/.exec(t))){pct=true;t=' '+m[1];}
  if((m=/^ (\d+(?:\.\d+)?) out of (\d+(?:\.\d+)?) $/.exec(t))||pct&&(m=/^ (\d+(?:\.\d+)?) ?(?:\/|out of|of) ?(\d+(?:\.\d+)?) $/.exec(t))||(m=/^ (\d+(?:\.\d+)?) ?\/ ?(\d+(?:\.\d+)?) $/.exec(t))&&+m[1]<=+m[2]&&+m[2]%5===0){
    const a=+m[1],b=+m[2];
    return b>0&&a<=b*2?m[1]+' out of '+m[2]+' is '+Math.round(1000*a/b)/10+'%.':'';
  }
  if((m=/^ (\d+(?:\.\d+)?) ?(?:%|percent) of (\d+(?:\.\d+)?) $/.exec(t)))return m[1]+'% of '+m[2]+' is '+show(+m[1]/100*+m[2])+'.';
  if((m=/^ (half|a third|a quarter|a fifth|a tenth) of (\d+(?:\.\d+)?) $/.exec(t)))return firstUp(m[1])+' of '+m[2]+' is '+show(+m[2]/({half:2,'a third':3,'a quarter':4,'a fifth':5,'a tenth':10})[m[1]])+'.';
  t=t.replace(/ (?:times|multiplied by) /g,' * ').replace(/ (?:plus|and add) /g,' + ').replace(/ (?:minus|take away) /g,' - ').replace(/ (?:divided by|over) /g,' / ').replace(/ squared /g,' ^ 2 ').replace(/ cubed /g,' ^ 3 ').replace(
    /(\d(?:\.\d+)?) ?(?:%|percent) of /g,
    '$1 / 100 * ').replace(
    / half of /g,
    ' 0.5 * ').replace(
    /(\d|\)) ?[x\u00d7] ?(?=[\d(])/g,
    '$1 * ').replace(
    /\u00f7/g,
    '/').replace(
    /\u2212/g,
    '-');
  if(!/^[\d\s.+\-*/^()]+$/.test(t)||!/\d\s*[+\-*/^]\s*[\d(.]|\)\s*[+\-*/^]/.test(t)||t.length>60)return '';
  // ("12/9" a day, "4-5" chapters, "2026-12-09" a date, "555-1234" a number to ring)
  if(!asked&&(m=/^ (\d+) ?([/\-]) ?(\d+)( ?[/\-] ?\d+)? $/.exec(t))&&(m[4]||m[3].length>2||(m[2]==='/'?+m[1]<=12&&+m[3]<=31:+m[1]<=31||+m[3]>+m[1])))return '';
  const w=t.match(/\d+(?:\.\d+)?|\.\d+|[+\-*/^()]/g)||[];let i=0;
  const atom=()=>{const x=w[i++];if(x==='('){const v=sum();if(w[i++]!==')')throw 0;return v;}if(x==='-')return -power();if(!/\d/.test(x||''))throw 0;return +x;},
   power=()=>{const a=atom();return w[i]==='^'?(i++,a**power()):a;},
   part=()=>{let a=power();while(w[i]==='*'||w[i]==='/'){const o=w[i++],b=power();a=o==='*'?a*b:a/b;}return a;},
   sum=()=>{let a=part();while(w[i]==='+'||w[i]==='-'){const o=w[i++],b=part();a=o==='+'?a+b:a-b;}return a;};
  let v;try{v=sum();}catch{return '';}if(i!==w.length)return '';if(!Number.isFinite(v))return /\/ ?0(?![\d.])/.test(t)?'You can’t divide by zero.':'';
  return w.map(x=>({'*':'×','/':'÷','-':'−'})[x]||x).join(' ').replace(/\( /g,'(').replace(/ \)/g,')').replace(/ \^ 2(?!\d)/g,'²').replace(/ \^ 3(?!\d)/g,'³').replace(/ \^ /g,'^')+
    ' = '+
    show(v)+
    '.';}
 // his courses, a press each; the reminders that are set
 function coursesCard(s){
  const rows=list(s.courses).filter(c=>c?.id!=null).slice(0,12),work=open(s);if(!rows.length)return null;
  const choices=rows.map(c=>{
    const n=work.filter(v=>String(v.courseId)===String(c.id)).length;
    return {label:c.nickname||c.shortName||courseName({courseId:c.id},s)||c.name,when:n?n+' open':'',action:'navigate',fields:{tab:'course',courseId:String(c.id)}};
  });
  return asEngine(plainCard('navigate',[],{tab:'home'},'Your courses: '+choices.map(v=>v.label).join(', ')+'.',{ask:'Your courses',choices}),'mind:courses');}
 function remindersCard(s){
  const now=stamp(s.now)||Date.now(),
    rows=list(s.reminders||s.pet?.reminders).filter(v=>v&&(v.text||v.title)&&!v.delivered&&(stamp(v.at)??0)>now).sort((a,b)=>stamp(a.at)-stamp(b.at)).slice(0,9);
  if(!rows.length)return asEngine(plainCard('chat',[],{},'No reminders set. Say “remind me to…” and I’ll keep it.'),'mind:reminders');
  const choices=rows.map(v=>
    ({
      label:v.text||v.title,
      when:new Date(stamp(v.at)).toLocaleString('en-US',{timeZone:s.timeZone||'America/New_York',weekday:'short',hour:'numeric',minute:'2-digit'}),
      action:'navigate',
      fields:{tab:'planner'}
    }));
  return asEngine(
    plainCard('navigate',[],{tab:'planner'},rows.length===1?'One reminder is set.':rows.length+' reminders are set.',{ask:rows.length===1?'Your reminder':'Your reminders',choices}),
    'mind:reminders');}
 // ("postpone the essay", "put off the lab report": to which day? the next two, and the last one before it is due)
 const P_OFF=new RegExp('^ '+P_CAN+'(?:put off|postpone|delay|push back|push|reschedule|bump|move|hold off on) (?:the |my |that |this )?(.+?)(?: (?:later|back|off|for later|to later|to another day|to a later day|to some other day|for now|a bit|a day))* $'),
  P_LATER=new RegExp('^ '+P_CAN+'do (?:the |my |that |this )?(.+?) (?:later|another day|some other day) $');
 function toWhichDay(q,s,held){
  const m=P_OFF.exec(q)||P_LATER.exec(q),cal=local(s);if(!m||!cal)return null;
  let v=null;
  if(held&&m[1].trim()===P_HELD)
    v=held.work;
  else if(!held){const hit=workSaid(m[1].trim(),s),rows=hit&&!hit.missing&&!hit.unknown&&!hit.bare?hit.rows.filter(x=>x.still):[];v=rows.length===1?rows[0]:null;}
  if(!v)return null;const today=cal(stamp(s.now)||Date.now()).day,due=v.dueAt!==null?cal(v.dueAt).day:'',days=[addDays(today,1),addDays(today,2)];
  if(due>addDays(today,3))days.push(due);else days.push(addDays(today,3));
  const names=['Tomorrow'],
    choices=days.filter(d=>!(due>today)||d<=due).map((d,i)=>
      ({
        label:names[i]||new Date(d+'T12:00Z').toLocaleDateString('en-US',{timeZone:'UTC',weekday:'long'}),
        when:d===due?'The day it is due':new Date(d+'T12:00Z').toLocaleDateString('en-US',{timeZone:'UTC',month:'short',day:'numeric'}),
        action:'move',
        fields:{itemId:String(v.id),date:d}
      }));
  return choices.length>1?asEngine(plainCard('move',[v],{itemId:String(v.id),date:days[0]},'Move '+v.title+' to which day?',{ask:'Which day?',askAbout:v.title,choices}),'mind:move-when'):null;}
 function placeSaid(t,s){
  let q=spell(mend(t,s)).replace(/ (?:wheres|where s) /g,' where is ').replace(/ whens /g,' when is ').replace(/ lemme /g,' let me ');
  if(!/ (?:bigger|smaller|larger|new|feed) biscuit /.test(q))q=q.replace(P_REST,' ');
  const sum=sumSaid(t);if(sum)return asEngine(plainCard('chat',[],{},sum),'mind:sum');
  if(new RegExp('^ (?:(?:'+P_OPENS+'|how many|which|what|do|i|we|have|am|in|taking|take|current|go|back|to) )*(?:courses|classes|subjects|course list)(?: (?:list|page|tab|do i have|am i in|am i taking|i am in|i have|i am taking|this year|this semester|please))* $').test(q)&&!/ (?:today|tomorrow|next|first|show up|appear|hide) /.test(q))return coursesCard(s);
  // (the people of a class: Canvas's own page where he knows it, else where it is; "people in bio" is that class's)
  if(/ (?:people|classmates|students|roster|list|who|everyone|everybody) /.test(q)&&/ (?:class|classes|courses?|people|classmates|students|roster) /.test(q)){if(paged(s,/\bpeople\b|\broster\b|\bclassmates\b/i))return '';
   const of=/^ (?:the )?(?:people|classmates|students|roster|class list) (?:in|for|of|from) (?:my |the )?(.+?)(?: class)? $/.exec(q)||/^ (?:my |the )?(.+?) (?:people|classmates|students|roster|class list) $/.exec(q);if(of&&workSaid(of[1],s)?.bare)return 'who is in '+of[1];}
  if(new RegExp('^ (?:(?:'+P_OPENS+'|any|do|i|we|have|are|there|upcoming|set|got|what|which) )*reminders?(?: (?:list|do i have|i have|have i set|i set|are set|set|coming up|today|tomorrow|this week))* $').test(q)&&/ reminders | any reminder | reminder list | my reminder /.test(q)&&!/ set (?:a |my |the )?reminder | turn /.test(q))return remindersCard(s);
  if(/ themes? /.test(q)&&/ (?:get|find|new|more|another|other|some|download) /.test(q)&&paged(s,/\bmarket\b/i))return '';
  if(/ (?:where can i|where do i) change (?:the )?course (?:name|order) $/.test(q))return '';
  // ("ai" is the AI, not the letters of Algebra II, unless a class is called so)
  if(/^ (?:(?:open|the|use|my|show|show me|go to) )*ai $/.test(q)&&workSaid('ai',s)&&!list(s.courses).some(c=>/\bai\b/i.test([c.name,c.shortName,c.nickname].join(' '))))return 'ai tools';
  for(const [re,line] of P_PLACES)if(re.test(q)&&spell(line)!==q)return line;
  for(const [re,said] of P_NOTHERE)
    if(re.test(q)&&!courseTitled(q,s)&&(!/ about a class/.test(said)||roomless(q,s)))
      return / Split /.test(said)&&list(s.features).some(v=>v?.id==='desk'&&v.on===false)?'turn on split':asEngine(plainCard('chat',[],{},said),'mind:not-here');
  let m;
  // ("i hate math": a mood, no question about its grade)
  if((m=/^ i (?:(?:really|so|just|kinda|absolutely) )*(?:hate|despise|can not stand|cant stand|do not like|dont like) (?:my |this |the )?(.+?)(?: (?:class|so much|today|right now))* $|^ (?:my |this )?(.+?)(?: class)? (?:sucks|is (?:(?:so|the|really) )*(?:boring|worst|annoying|terrible|awful)) $/.exec(q))&&workSaid((m[1]||m[2]).trim(),s)?.bare)return 'i hate school';
  if((m=/^ (?:the |my )?(.+?) rubric $/.exec(q))){const hit=workSaid(m[1],s);if(hit&&!hit.missing&&!hit.unknown&&!hit.bare&&hit.rows.filter(v=>v.still).length===1)return 'rubric for the '+m[1];}
  return '';}
 // ("what room is bio": the class alone, and no event of it that may say one)
 function roomless(q,s){
   const x=q.replace(/^ (?:(?:what|which) (?:room|classroom|building|period|block) (?:is|am i in for|for)|where is|what is the room for) /,' ').replace(/ (?:in|at|held|class|classroom|room|period)(?= )/g,' ').replace(/ (?:my|the) /g,' ').trim(),
     hit=x&&workSaid(x,s),
     course=hit?.bare?hit.course:x&&courseOfLine(x,s),
     id=String(course?.id??course??'');
  return !!id&&![...list(s.events),...list(s.calendarEvents),...list(s.calendar)].some(v=>String(v?.courseId)===id);}
 // (a page of the student's own Canvas with such a name)
 const paged=(s,re)=>[...list(s.pages),...list(s.links),...list(s.items),...list(s.features)].some(v=>re.test(String(v?.title||v?.name||'')));
 // (a file, a page or a piece of work with these very words in its name is meant itself)
 function courseTitled(q,s){
   const x=q.trim();
   return x.length>5&&[...everyWork(s),...list(s.files),...list(s.pages)].some(v=>(' '+spell(String(v?.title||v?.name||'')).trim()+' ').includes(' '+x+' '));
 }
 // ("tell me when grades post" asks to be told once it happens: no question about a day)
 const P_ALERT=/^(?:(?:can|could|would|will) (?:you|u|ya) )?(?:(?:please|pls|plz|just) )*(?:tell|let|notify|alert|warn|ping|text|message) (?:me|us)(?: know)? (?:when(?:ever)?|once|as soon as|every ?time|if) (?!.*\bdue\b).*\b(?:grades?|graded|scores?|scored|feedback|posts?|posted|comes? (?:in|out|back)|gets? back|changes?|messages?|messaged|emails?|repl(?:y|ies|ied)|anything new|something new)\b/i;
 // (a task or a reminder, in the words it was typed in)
 const P_TASK=/^(?:(?:please|pls|can you|could you|can u|let me|lemme|i want to|i need to) )*(?:create|make|enter|log|set up|put in) (?:me )?(?:a |an |another |one )?(?:new )?(?:task|to-?do item|to do item)(?: (?:called|named|to|for|that says))?[\s:,-]+(?!list\b)(\S.*)$/i,
  P_REMIND=new RegExp('^(?:(?:on )?'+P_DAY+'[\\s,]+)?(?:(?:please|pls|plz|can you|could you|can u|will you|would you|i need you to|i want you to|also) )*'
   +'(?:remind me|(?:(?:set|make|add|create|put|give me|set me|make me|set up|i need|need|i want) )(?:up )?(?:an? |the )?reminder|(?:i (?:need|have|got|want) to |i gotta |gotta |please )?remember)'
   +'(?: (?:for |on )?'+P_DAY+')?[\\s,:-]+(?:that )?(?:i (?:need|have|got) to|i gotta|to) (\\S.*)$','i');
 /* One slip of the pen in the word of a command ("opne planner", "strat a timer", "shiw my grades", "shoulkd"): two letters
    swapped, one typed twice, one left out, one hit on the key next door, or that key hit as well. A command only where a command
    stands, at the front; the things of the page anywhere, but not behind words that are kept as typed (a note, a reminder, a
    task). A form that is a word itself ("star", "time", "snow") or one of the student's own stays, and so does one that could be two. */
 const SLIP_DO='open show hide start stop pause resume cancel change switch turn mark move push take undo delete remove find search finish finished give tell help play rename export forget remember remind bookmark explain plan'.split(' '),
  SLIP_THING='timer list settings sidebar theme inbox calendar planner grades labs left should which widget widgets banner reminders archive feedback syllabus announcements discussions modules files notes tasks classes courses today tonight week next done essay project homework worksheet finished missing friday monday tuesday wednesday thursday saturday sunday tomorrow have what when whats this that dont much quiz quizzes test tests exam exams grade break study dark light mode'.split(' '),
  SLIP_WORDS=new Set(('lit lis lost lust lint lisp lift lists listed listen sow sho hid hie hied stat star sop sto stoop canel chang tun mar mak moe pus puh tae tak uno und udo fin fid finnish finis tel hep hel pay ply pla forge sick tier time them thee las lab let dot don doc setting widget toda wee net lat doe tet noes note nots flies file filles fies classe class curses course corses task reminder tuesdays monda hae wat wen hen wha heave gave gie make mare discussion announcement module weeks toady tony wek banne bane tis tat beak grad stud qui dar mod pan pal'
   +' snow shoe shoa starr stadt stary mari marl marek tale tame taks fund fond fins fine hell plat plag esport forger timed unbox planned graded trades graces lags banned nodules filed riles giles noted motes nites classed coursed werk nest dine dome dons kissing habe wyat thus thar thay dong teat teats text texts rests trade grace grads bream mods hour house houses were where there here then than hint mint month months wish with worn born torn time mind wind wats hire hired tile tiles teet tess frida sturdy').split(' ')),
  SLIP_LEAD=/^(?:please|pls|plz|can|could|will|would|you|u|just|hey|biscuit|ok|okay|so|lets|let|me|us|i|want|wanna|need|to|dont|don't|do|not|gotta|got|have|now|go|and|then|also|how|help)$/,SLIP_FREE=/^(?:note|notes|add|task|todo|remind|reminder|write|save|jot|say|message|email|text|ask|search|find|rename|call|name|nickname|explain)$/,
  SLIP_KEYS={
    q:'wa',
    w:'qeas',
    e:'wrsd',
    r:'etdf',
    t:'ryfg',
    y:'tugh',
    u:'yihj',
    i:'uojk',
    o:'ipkl',
    p:'ol',
    a:'qwsz',
    s:'awdxze',
    d:'sefxcr',
    f:'drgcvt',
    g:'fthvby',
    h:'gyjbnu',
    j:'huknmi',
    k:'jilmo',
    l:'kop',
    z:'asx',
    x:'zsdc',
    c:'xdfv',
    v:'cfgb',
    b:'vghn',
    n:'bhjm',
    m:'njk'
  };
 // how a word was meant for another by one slip: 0 swapped, 1 twice, 2 left out, 3 the key next door, 4 that key as well; 9 not
 function slipKind(w,c){
  const a=w.length,b=c.length;let i=0;while(i<a&&i<b&&w[i]===c[i])i++;const near=(x,y)=>(SLIP_KEYS[y]||'').includes(x);
  if(a===b){
    if(i>a-1)return 9;
    if(w[i]===c[i+1]&&w[i+1]===c[i]&&w.slice(i+2)===c.slice(i+2))return i||a>4?0:9;
    return w.slice(i+1)===c.slice(i+1)&&(i||a>4)&&(near(w[i],c[i])||a>7)?3:9;
  }
  if(a===b+1){if(w.slice(i+1)!==c.slice(i))return 9;if(i&&w[i]===w[i-1])return 1;if(i===b&&/[srd]/.test(w[i]))return 9;return i&&(near(w[i],w[i-1])||i<b&&near(w[i],c[i]))||a>8?4:9;}
  return a===b-1&&i&&a>2&&w.slice(i)===c.slice(i+1)?2:9;}
 function slipOf(w,words){
   if(w.length<3||w.length>14||SLIP_WORDS.has(w)||SLIP_DO.includes(w)||SLIP_THING.includes(w))return '';
   let best=9,hit='';
   for(const c of words){const k=slipKind(w,c);if(k<best){best=k;hit=c;}else if(k<9&&k===best&&c!==hit)hit='';}
   return best<9?hit:'';
 }
 function slipsMended(t,s){
  const words=t.split(' ');if(words.length>14||/["\u201c\u201d:;]|^\s*[a-z ]{2,24}:/i.test(t))return t;const {known}=mendWords(s);let lead=true,free=false,changed=false;
  const out=words.map(w=>{const m=/^([^a-z']*)([a-z']+)([^a-z]*)$/i.exec(w);if(!m||free)return w;const low=m[2].toLowerCase();let to='';
   if(!known.has(low)&&!COMMON_WORD.test(low))to=(lead&&slipOf(low,SLIP_DO))||slipOf(low,SLIP_THING);
   if(!to&&low.length>2&&!known.has(low)&&!COMMON_WORD.test(low)&&!SLIP_LEAD.test(low)){
     const spelt=nickname(low,s);
     let r=null;
     if(spelt)try{r=load('ReserveBiscuitLanguage','./biscuit-language.js')?.resolveCourses?.(low,s);}catch{}
     if(spelt&&!list(r?.matches).length)to=spelt;
   }
   const said=to||low;if(lead&&SLIP_FREE.test(said))free=true;if(lead&&!SLIP_LEAD.test(said))lead=false;if(!to)return w;changed=true;return m[1]+to+m[3];});
  const said=out.join(' '),are=said.replace(/(?<=[a-z']{2,} )r(?= [a-z]{2,})/gi,'are');if(are!==said&&!everyWork(s).some(v=>/\br\b/i.test(v.title)))return are;
  return changed?said:t;}
 /* Shapes that people type and the rules above do not hold: one kind of work said alone ("labs?", "essay stuff"), a day with "whats",
    a word of a title with "stuff" or "when", how many there are on a day, what comes after tonight, a free hour said bare, both of
    today's done, a grumble about a day or about him. Each becomes a line he knows, or the card itself. */
 const X_KIND=/^ (?:(?:please|show|me|list|see|view|check|all|the|my|our|open|what|which|is|are|about|find|get|give|other|and) )*(?:(labs|lab reports|essays|papers|projects|worksheets|presentations)|(lab|lab report|essay|paper|project|worksheet|presentation) (?:stuff|things|work))(?: (?:please|now|left|to do))* $/,
  X_WHATS=new RegExp('^ what is (?:on |up |up on |happening |happening on |going on |going on on |on for )?((?:this |next |the )?(?:(?:mon|tues?|wed(?:nes)?|thu(?:rs?)?|fri|sat(?:ur)?|sun)(?:day)?|weekend)) $'),
  X_MANY=new RegExp('^ how many(?: (?:things?|assignments?|tasks?|homeworks?|more|total))*(?: (?:are there|are|is there|is|there|do i have|do we have|i have|have i got|am i))*(?: (?:left|due|to do|still|to turn in|to finish))*(?: (?:for|on))? (today|tonight|tomorrow|(?:mon|tues?|wed(?:nes)?|thu(?:rs?)?|fri|sat(?:ur)?|sun)(?:day)?)(?: (?:left|due|still|to do))* $'),
  X_AFTER=/^ (?:(?:what|is|the|my|first|next|one|thing|things|assignment|due|deadline|coming|up|comes|anything|stuff|homework|work|do i have|have) )+after (today|tonight|tomorrow) $/,
  X_BUSY=/^ (?:(?:i|we) )?(?:(?:am|are|will be|have to be|have|got|gotta be|is|be) )*(?:busy|out|not home|not free|gone|away|babysitt?ing|volunteering|tutoring|driving|shopping|with friends|at (?:my |the |a )?\S+|(?:my )?(?:little )?(?:brother|sister|siblings?|cousins?)) until (\d{1,2}(?::\d\d)?) ?(am|pm)?(?: (?:tonight|today))?(?:(?: (?:and|then|so|after|after that))+ .*)? $/,
  X_FREE=/^ (?:(?:(?:i|we) )?(?:only|just|have|got|about|like|maybe|around|with)(?: (?:only|just|have|got|about|like|maybe|around))* )?(\d{1,3}) ?(m|min|minutes|h|hour|hours)(?: (?:left|free|max|total|to work|to study|to spare|of time|for homework|for school|for work))* (?:tonight|today|this evening) $/,
  X_ORDER=/^ (?:(?:what|is|the|best|good|right|a|an|in|which) )*order (?:for|of|to do|should i do|do i do) (?:(?:my|the|all|all of|doing) )*(?:(today|tonight|tomorrow)(?: s)? )?(?:stuff|things|work|homework|assignments|tasks|everything|it|these|them|this|in|\s)* $/,
  X_BOTH=/^ (?:(?:ok|okay|so|yay|i|we|have|am|did|do|just|finally|got|finished|finish|done|with|completed) )*both(?: (?:of )?(?:them|those|the ones|ones|things|assignments|for|due|from|of|the))*(?: (today|tonight|tomorrow)(?: s)?)?(?: (?:ones?|things|assignments|homework|are|is|got|have been|now|all|already|just))*(?: (?:done|finished|complete|completed|turned in|submitted|in))? $/,
  X_GRUMBLE=/^ (?:(?:ugh|omg|bro|man|god|wow|honestly|literally) )*(?:(?:this|that|the|your) (?:stupid |dumb )?(?:thing|app|site|website|page|extension|program|bot|tool|pet|pony|horse|assistant|ai|update) ?|this |it )(?:is |are )?(?:(?:so|really|very|just|actually|kinda|super|too|such|a) )*(?:annoying|dumb|stupid|useless|trash|garbage|terrible|awful|horrible|bad|broken|buggy|sucks|sucks so much|slow|confusing|joke|not helping|not helpful|does not work|not working)(?: (?:lol|ugh|bro|honestly|sometimes))* $/;
 // open work with every one of these words in its title
 function titledBy(x,s){const w=spell(x).trim().split(' ').filter(v=>v&&!/^(?:the|my|a|an|of|for|to|and|our|that|this|in|on)$/.test(v));if(!w.length||!w.some(v=>v.length>3))return [];
  return open(s).filter(v=>{const n=spell(v.title).split(' ');return w.every(k=>n.some(t=>t===k||k.length>3&&t.startsWith(k)));});}
 /* How the page looks, in the words people have for it: a scene by its name ("change the theme to starry night"), none of them, a
    colour, lighter or darker, or the whole choice. Each becomes the plain line the settings already know. */
 const SCENE_SAID=[['starry night',/ (?:starr?y ni(?:ght|te)s?|starr?y|van gogh) /],['under the sea',/ (?:under (?:the )?sea|underwater|the sea|sea|ocean) /],['starfield',/ (?:star ?field|stars|outer space|space|galaxy) /],['blueprint',/ blue ?prints? /],['maple wind',/ (?:maple wind|maple|autumn|fall) /],['maple frost',/ (?:maple frost|winter|snowy?|frost) /],['thanksgiving',/ thanksgiving /],['christmas',/ (?:christ?mas+|cristmas|x ?mas) /],['new year',/ new ?years?(?: s)?(?: eve)? /],['soul passage',/ (?:soul passage|train cabin|window seat|train) /]],
  LOOK_ANY=/ (?:themes?|scenes?|scenery|backgrounds?|wallpapers?|backdrop|skin|starr?y|sea|ocean|underwater|space|galaxy|snowy?|winter|autumn|fall|star ?field|blue ?print|maple|christ?mas+|cristmas|x ?mas|train|halloween|thanksgiving|new ?years?|soul passage|darker|lighter|brighter|eyes|pink|blue|green|purple|red|orange|yellow|black|white|gr[ae]y|teal|brown) /,
  LOOK_NOUN=/^(?:themes?|scenes?|scenery|look|background|wallpaper|backdrop|skin)$/,LOOK_SET=/ (?:put|switch|change|use|set|turn|try|apply|enable|activate|make) /,
  LOOK_FILL=/^(?:can|could|would|you|i|we|please|want|need|like|let|us|me|how|about|maybe|to|biscuit|just|now|ok|change|switch|swap|set|make|turn|put|use|try|go|going|with|give|apply|pick|choose|select|open|show|have|get|enable|activate|bring|it|this|that|everything|canvas|page|home|my|the|on|over|back|up|in|into|as|a|an|for|is|are|there|do|got|any|again|instead|today|one|be|d|s|mode)$/,
  LOOK_NOT=/ (?:when|why|who|mean|essay|homework|assignments?|work|project|test|quiz|due|class|course|note|remind|add|song|movie|book|novel|poem|story|chapter|theme of|themes of|main|break|installed|install|market|packs?|art|tint|accent) /,
  LOOK_WISH=/ (halloween|easter|valentines?(?: s)?(?: day)?|st patricks?(?: s)?(?: day)?|(?:chinese|lunar) new year|summer|spring|beach|anime|minecraft|roblox|pokemon|cats?|dogs?|birthday|hanukkah|diwali|football|basketball|soccer|star wars|harry potter|barbie|hello kitty) /,
  LOOK_TINT={pink:'blush',blue:'sky',green:'sage',purple:'lilac',brown:'sand',yellow:'sand',orange:'sand'};
 const scenesCard=line=>
   asEngine(plainCard('find',[],{},'Make it yours.',{next:{action:'make-it-yours',fields:{tab:'scenes'},label:'Open it'},ui:{path:['Make it yours','Scenes']},...(line?{here:{line}}:{})}),'mind:look');
 function lookSaid(q,s){
  if(!LOOK_ANY.test(q)||LOOK_NOT.test(q)||q.length>90)return '';
  const fill=w=>LOOK_FILL.test(w)||LOOK_NOUN.test(w),words=q.trim().split(' '),noun=words.some(w=>LOOK_NOUN.test(w));
  let m;
  if(/^ (?:make (?:it|this|the page|everything|canvas) )?(?:a (?:bit|little) )?darker(?: please)? $|^ (?:my eyes (?:hurt|are (?:hurting|burning|tired))|(?:it|this) (?:hurts?|is hurting) my eyes|(?:it is |this is |way )?too (?:white|light)) $/.test(q))return 'dark theme';
  if(/^ (?:make (?:it|this|the page|everything|canvas) )?(?:a (?:bit|little) )?(?:lighter|brighter)(?: please)? $/.test(q))return 'light theme';
  if(noun&&(m=LOOK_WISH.exec(q))&&q.replace(m[0],' ').trim().split(' ').every(w=>!w||fill(w))){
    const name=m[1].replace(/ s\b/,'\u2019s').split(' ').map(firstUp).join(' ');
    return scenesCard('No '+name+' theme yet');
  }
  if((m=/ (pink|blue|green|purple|brown|yellow|orange|black|white) /.exec(q))&&
    (noun||/ (?:make|turn|change|set) (?:it|this|the page|my page|everything|canvas|the colou?r|the colou?rs|home) /.test(q))&&
    q.replace(m[0],' ').replace(/ colou?rs? /,' ').trim().split(' ').every(w=>!w||fill(w)))
    return m[1]==='black'?'dark theme':m[1]==='white'?'light theme':'set the background color to '+LOOK_TINT[m[1]];
  for(const [name,re] of SCENE_SAID)
    if((m=re.exec(q))&&q.replace(m[0],' ').trim().split(' ').every(w=>!w||fill(w))&&(noun||m[0].trim()===name&&LOOK_SET.test(q)))return 'put on the '+name+' theme';
  if(/^ (?:(?:please|can you|could you|i want|just) )*(?:(?:no|turn off|take off|get rid of|switch off|disable|hide|drop) (?:the |a |my |any |this )?(?:theme|background|wallpaper)|(?:turn|take|switch) (?:the |my |this )?(?:theme|scene|background|wallpaper) off|(?:(?:go |switch |change )?back to |use )?(?:the |a |my )?(?:normal|regular|plain|original|basic|old) (?:theme|background|look))(?: please)? $/.test(q))return 'no scene';
  if(/^ (?:(?:please|can you|could you|can i|i want to|let me|how about) )*(?:(?:what|which) (?:other )?(?:themes?|scenes?|backgrounds?|wallpapers?)(?: (?:are there|do you have|do we have|can i (?:use|pick|choose|get|have)|are available|is there|exist))?|(?:(?:the|all|my|list|see|show|me|view|browse|other|different|another|change|switch|swap|pick|choose|a|any) )*(?:themes?|scenes?|backgrounds?|wallpapers?)(?: (?:list|options|choices|please|gallery))*) $/.test(q))return scenesCard('');
  return '';}
 /* A look nobody asked for: "dragon theme", "cute theme" and "best theme" are not the dark page, and "rainbow theme" is no riddle. The
    themes there are; a name that is not among them is said so. Words of the page itself ("card theme", "theme settings") and of a book are left. */
 const LOOK_LIKED=/^(?:cute|cool|best|nice|pretty|aesthetic|random|better|new|fun|good|beautiful|awesome|simple|clean|minimal|colou?rful|popular|free|next|newer|cooler|cuter|prettier|favou?rite|chill|cozy|calm|dope|sick)$/,
  LOOK_OWN=/ (?:cards?|courses?|class|classes|dock|banners?|panels?|frames?|fonts?|text|popup|buttons?|icons?|settings?|picker|pages?|tabs?|menus?|weeks?|grades?|central|major|key|common|recurring|universal|overall|underlying|literary|historical|family|book|story|play|custom|own|upload|image|photo|picture|saved?|shared?|import|export|preset|pack|auto|automatic|system|default|dark|darker|darkness|light|lighter|night|day|black|white|bright|brighter|dim|dimmer|mode|accent|colou?rs?) /;
 // asked for by its name: "put on the dragon theme", "change the theme to dragon". The small words inside a name stay ("Game of Thrones").
 const LOOK_ASK=/^ (?:(?:please|can you|could you|i want to|let us|biscuit) )*(?:(?:put on|use|turn on|switch to|change to|wear|try|apply) (?:(?:the|a|an|that|my) )?(\S.*?) (?:themes?|wallpaper|backdrop|background)|(?:change|set|switch|turn) (?:(?:the|my) )?(?:theme|wallpaper|backdrop|background) (?:to|into) (?:(?:the|a|an) )?(\S.*?)(?: theme)?)(?: (?:please|now))? $/,
  LOOK_SMALL=/^(?:of|the|and|in|on|at|a|an|to|for|with|from|by|my)$/,LOOK_THAT=/ (?:last|previous|same|first|second|third|other one|one) /;
 const LOOK_TONE=/ (?:dark\w*|light\w*|night|day|black|white|bright\w*|dim\w*|eyes) /;
 function strayLook(out,line,s){
  const why=String(out?.understanding?.reason||out?.routing?.reason||''),
    act=out?.next?.action||out?.action,
    f=out?.next?.fields||{},
    guess=out?.next?.action==='setting'&&f.key==='theme'&&why==='linear-score',
    lost=act==='none'&&out?.route!=='ai'&&!out?.requests&&!out?.ui&&!list(out?.items).length;
  const q=spell(line),m=/ (themes?|wallpapers?|backdrops?|backgrounds?)(?: (?:please|now))? $/.exec(q),asked=LOOK_ASK.exec(q),elsewhere=act==='navigate'&&!!m&&!/^back/.test(m[1]);
  if(!guess&&!lost&&!elsewhere&&!(asked&&(act==='task'||act==='none'&&out?.route!=='ai'||act==='setting'&&f.key==='sceneTheme'&&!f.value)))return null;
  const none=()=>
    guess&&m&&!LOOK_TONE.test(q)?
      / (?:auto|automatic|system) /.test(q)?
        {line:'system theme'}:
        {card:asEngine({action:'none',items:[],message:'I am not sure about that one. Name the item and what to change.',next:{action:'none',fields:{},label:'Continue'}},'stray-look')}:
      null;
  if(!m&&!asked||LOOK_OWN.test(q)||LOOK_NOT.test(q)||LOOK_THAT.test(q)||/["\u201c\u201d]/.test(line)||/ (?:what|which|who|whose|how|why|your) /.test(q))return none();
  const fill=w=>LOOK_FILL.test(w)||LOOK_NOUN.test(w),name=(asked?asked[1]||asked[2]:q.slice(0,m.index)).trim().split(' ').filter(Boolean);
  while(name.length&&fill(name[0]))name.shift();
  while(name.length&&fill(name.at(-1)))name.pop();
  const words=name.filter(w=>!fill(w)&&!LOOK_SMALL.test(w));
  if(!words.length||
    words.length>4||
    name.length>7||
    words.some(w=>!/^[a-z']{3,}$/.test(w))||
    m&&/^back/.test(m[1])&&!LOOK_SET.test(q)&&words.length>1||
    words.some(w=>everyWork(s).some(v=>spell(v.title).includes(' '+w+' ')))||
    courseNamed(words.join(' '),s))
    return none();
  if(elsewhere){const there=spell(String(f.tab||''))+spell(String(out.message||''));if(there.includes(' '+words[0]+' '))return null;}
  if(list(s.catalogue).some(v=>v?.name&&words.every(w=>spell(v.name).includes(' '+w+' '))))return null;
  while(name.length&&LOOK_LIKED.test(name[0]))name.shift();return {card:scenesCard(name.length?'No '+name.map((w,i)=>i&&LOOK_SMALL.test(w)?w:firstUp(w)).join(' ')+' theme yet':'')};}
 /* A class's own papers: its study guide, slides, notes, files. What is there by that name; else what else the class has, and the way to its materials. */
 const PAPER=/ (study guides?|study sheets?|review (?:guides?|sheets?|packets?)|cheat sheets?|(?:formula|equation|reference) sheets?|slide ?decks?|slides?|slide ?shows?|power ?points?|ppts?|handouts?) /,PAPER_WEAK=/ ((?:class |lecture )?notes|lectures?|files|documents|docs|pdfs?|materials|modules) /,paperIn=q=>PAPER.exec(q)||PAPER_WEAK.exec(q),
  PAPER_NOT=/ (?:make|create|write|build|generate|turn|submit|done|finish|finished|do|does|did|when|grade|quiz me|test me|add|remind|remember|note|my notes|save|download|print|upload|share|about|what|explain|summary|summarize|missing|late|due|tomorrow|tonight|today|delete|remove|hide|move|bookmark|copy|rename|how|why|did|homework|assignments?|whats|hows|whos|whens|help(?! me (?:find|open|get|see))) /,
  PAPER_FILL=/^(?:wheres|whers|heres|theres|were|some|help|pls|plz|lectures?|decks?|lessons?|pdfs?|files?|docs?|documents?|link|use|using|open|show|me|find|get|see|pull|up|where|is|are|the|my|any|a|an|for|from|in|of|on|to|i|have|we|there|got|need|want|please|class|course|test|quiz|exam|final|unit|our|teacher|s|can|you|go|look|at)$/,
  PAPER_KIND=[[/formula|equation|reference/,/formulas?\b|equations?\b|reference sheet|rules sheet/i,'formula sheet',/formulas?\b|equations?\b|reference sheet|rules sheet/i],[/guide|study|review|cheat/,/study ?(?:guide|sheet)|review|cheat ?sheet|exam prep|test prep/i,'study guide',/study ?(?:guide|sheet)|review ?(?:guide|sheet|packet)|cheat ?sheet/i],[/slide|point|ppt|lecture(?!.*notes)/,/slides?\b|slide ?show|power ?point|lecture|\.pptx?$/i,'slides',/slides?\b|slide ?show|power ?point|\.pptx?$/i],[/notes/,/\bnotes?\b/i,'notes'],[/handout/,/handout|packet|worksheet/i,'handout',/handouts?\b|packets?\b/i]];
 // (one that is to be made is the AI's. "make a study guide" always went there; a cheat sheet, a quiz or slides made a plan of the day)
 // (what is allowed is a rule of the class, not a paper: "can i use notes on the final". And "every bio pdf" is the tool that saves files.)
 const PAPER_MAY=/ (?:are|can|do|should|may|must) (?:we|i|you|u)(?: \w+)? (?:allowed|allow|use|using|bring|have to)| allowed /;
 const PAPER_MAKE=/^ (?:(?:please|can you|could you|would you|will you|hey|ok|biscuit|i need you to|i want you to|help me|lets) )*(?:(?:make|write|create|build|generate|draft|prepare|put together|whip up)(?: me| us)?(?: up)?|give me(?= (?:a|an|another|some|one) )) (?:(?!(?:time|room|space|plan|task|reminder|note|notes|sure|it|this|that|them|for|of|about|on|to) )\w{1,14} ){0,4}?((?:review|study|cheat|formula|equation|reference|summary|vocab|fact) (?:sheets?|guides?|packets?)|quiz|quizzes|mind maps?|concept maps?|slides|slide ?shows?|power ?points?|ppt|presentations?|posters?)(?! (?:task|reminder|deadline|event|tomorrow|today|tonight|due|by|at|on (?:my|the) (?:list|calendar|planner))\b)(?: .*)? $/;
 // (slides, a poster, a mind map: with material of the student's it is made from that, else the AI gets the typed words. Read as "a
 // presentation", such a line opened the student's own Oral Presentation.)
 function strayMake(out,line,s){
  const why=String(out?.understanding?.reason||out?.routing?.reason||''),
    q=spell(line),
    m=out?.route==='ai'||!/^(?:linear-score|ai-needs-reason|control-match|stray-place)$/.test(why)?null:PAPER_MAKE.exec(q);
  if(!m)return null;
  const known=/quiz/.test(m[1])?'practice quiz':'study guide',free=/^(?:slide|power|ppt|poster|mind|concept|presentation)/.test(m[1]);
  return m[1]===known?
    null:
    {
      line:q.replace(' '+m[1]+' ',' '+known+' ').replace(/^( (?:[a-z]+ ){0,6}?(?:make|write|create|build|generate|draft|prepare)(?: me| us)?) (?=study guide |practice quiz )/,'$1 a ').trim(),
      said:true,
      ...(free?{plain:plainAsk(String(line).trim())}:{})
    };}
 function paperSaid(q,s){
  q=q.replace(/ (?:a |the |my )?cop(?:y|ies) of /,' ');
  const m=paperIn(q);
  if(!m||PAPER_NOT.test(q)||PAPER_MAKE.test(q)||PAPER_MAY.test(q)||/ (?:every|all) /.test(q)&&!PAPER.test(q)||q.trim().split(' ').length>11)return '';
  const rest=q.replace(m[0],' ').trim().split(' ').filter(w=>w&&!PAPER_FILL.test(w)&&!PAPER_WHEN.test(w));
  if(!rest.length)return /^(?:study|review|cheat)/.test(m[1])&&/^ (?:(?:the|my|any|open|find|show|me) )*(?:study|review|cheat) \w+ $/.test(q)?papersOf(null,m[1],s):namedPaper(q,m[1],rest,s);
  const course=courseNamed(rest.join(' '),s);if(course)return rest.every(w=>r42CourseWord(course,w,s))?papersOf(course,m[1],s):namedPaper(q,m[1],rest,s,course);
  if(rest.length===1&&R42_SUBJECTS.has(rest[0])&&list(s.courses).length&&notTaken(rest[0],s))return asEngine(plainCard('chat',[],{},noSuchCourse(rest[0])),'mind');
  return namedPaper(q,m[1],rest,s);}
 /* "things fall apart study guide" is the paper with that name. With none ("gatsby study guide", "photosynthesis slides") none is guessed:
    it is said so, with the papers of the class whose work has those words, or the ones of that kind there are. */
 const PAPER_WHEN=/^(?:new|newest|latest|last|recent|current|next|other|more|all|every|this|that|these|those|todays?|tonights?|yesterdays?|tomorrows?|(?:mon|tues|wednes|thurs|fri|satur|sun)days?|weeks?|months?|morning|afternoon|earlier|before)$/;
 function namedPaper(q,said,rest,s,course=null){
  if(!/^(?:study|review|cheat|slide|power|ppt|formula|equation|reference|handout)/.test(said))return '';
  const words=rest.filter(w=>!/^(?:mr|ms|mrs|dr|miss|coach|prof|professor|now|give|look|read|watch|could|i'?m|with|and|or)$/.test(w)&&!(/^(?:slide|power|ppt)/.test(said)&&/^(?:study|review)$/.test(w)));
  // (only when-words: the newest of that kind. A teacher's name is the class.)
  if(!words.length)
    return course||q.trim().split(' ').some(w=>PAPER_WHEN.test(w))||!allPapers(s).some(v=>PAPER_KIND.find(([re])=>re.test(said))[3].test(v.title))?
      papersOf(course,said,s):
      '';
  if(words.length>5)return '';
  const taught=course||teacherCourse(words.join(' '),s)||teacherCourse(words.join(' ').replace(/s$/,''),s),
    kind=PAPER_KIND.find(([re])=>re.test(said)),
    stem=w=>w.length>4?w.replace(/s$/,''):w,
   has=v=>{const t=spell(v.title||v.name||'').split(' ');return words.every(w=>taught&&r42CourseWord(taught,w,s)||t.some(x=>x===w||w.length>3&&x.startsWith(stem(w))));},
   rows=allPapers(s).filter(v=>(!taught||String(v.courseId)===String(taught.id))&&(kind[3].test(v.title)||/sheet/.test(said)&&/\b(?:sheet|formulas?|rules)\b/i.test(v.title))&&has(v));
  if(rows.length===1)return asEngine(plainCard('find',rows,paperFields(rows[0]),rows[0].title+'.'),'mind:file');
  if(rows.length)return asEngine(plainCard('find',rows.slice(0,6),{},'Found '+rows.length+'.'),'mind:file');
  // (a class that is named shows what it has of that kind, or says that there is none)
  if(taught)return papersOf(taught,said,s);if(!words.some(w=>/^[a-z]{3,}$/.test(w)))return '';
  const work=everyWork(s).filter(has),ids=new Set(work.map(v=>String(v.courseId||''))),whose=ids.size===1?list(s.courses).find(v=>ids.has(String(v.id))):null;
  const said2=q.replace(' '+said+' ',' ').trim().split(' '),named=w=>words.includes(w)||/^(?:quiz|test|exam|final|unit|midterm)$/.test(w);
  let at=said2.findIndex(named);
  if(/^(?:new|last|current)$/.test(said2[at-1]||''))at--;
  return papersOf(whose||null,said,s,said2.slice(at,said2.findLastIndex(named)+1).join(' '));
 }
 function strayPapers(out,line,s){
  const items=list(out?.items);
  if(String(out?.understanding?.reason||out?.routing?.reason||'')!=='linear-score'||
    (out.next?.action||out.action)!=='find'||
    items.length<2||
    !items.every(v=>/^(?:file|page|syllabus|link|module|module-item)$/.test(v.kind)))
    return null;
  const q=spell(line),m=paperIn(q),kind=m&&PAPER_KIND.find(([re])=>re.test(m[1]));
  if(!kind?.[3]||
    q.replace(m[0],' ').trim().split(' ').some(w=>w&&!PAPER_FILL.test(w)&&!PAPER_WHEN.test(w)&&!/^(?:finish|finished|done|read|study|review|check|use|do|start|today|tomorrow|tonight|now|pls)$/.test(w)))
    return null;
  const fit=allPapers(s).filter(v=>kind[3].test(v.title));
  if(!fit.length)return {card:asEngine(plainCard('navigate',[],{tab:'materials'},'No '+m[1]+' that I can see.',{answerKind:'papers'}),'mind:papers')};
  return {card:fit.length===1?asEngine(plainCard('find',fit,paperFields(fit[0]),fit[0].title+'.'),'mind:file'):asEngine(plainCard('find',fit.slice(0,6),{},'Found '+fit.length+'.'),'mind:file')};}
 function allPapers(s){
   const seen=new Set();
   return [
     ...list(s.files).map(v=>({...v,kind:v.kind||'file'})),
     ...list(s.materials).map(v=>({...v,kind:v.kind||'file'})),
     ...list(s.pages).map(v=>({...v,kind:v.kind||'page'})),
     ...list(s.links).map(v=>({...v,kind:v.kind||'link'}))
   ].filter(v=>
     (v.title||v.name)&&/^(?:file|page|syllabus|link|module|module-item)$/.test(v.kind)&&!seen.has(String(v.id))&&seen.add(String(v.id))).map(v=>
     ({...v,title:String(v.title||v.name)})).sort((a,b)=>
     stamp(b.updatedAt)-stamp(a.updatedAt));
 }
 const paperFields=v=>({entryId:String(v.id),itemId:String(v.id),kind:v.kind,...(v.url?{url:String(v.url)}:{}),...(v.courseId?{courseId:String(v.courseId)}:{})});
 function papersOf(course,said,s,about=''){
  const kind=PAPER_KIND.find(([re])=>re.test(said)),name=course?nameOf(course):'',all=allPapers(s).filter(v=>!course||String(v.courseId)===String(course.id)),
   named=kind?.[3]?all.filter(v=>kind[3].test(v.title)):[],hit=named.length?named:kind?all.filter(v=>kind[1].test(v.title)):all.filter(v=>v.kind==='file');
  if(about)
    return asEngine(
      plainCard('navigate',(course?all:named).slice(0,4),{tab:'materials',...(course?{courseId:String(course.id)}:{})},'No '+about+' '+said+' that I can see.',{answerKind:'papers'}),
      'mind:papers');
  if(kind&&hit.length===1)return asEngine(plainCard('find',hit,paperFields(hit[0]),hit[0].title+'.'),'mind:file');
  if(kind&&hit.length)return asEngine(plainCard('find',hit.slice(0,6),{},'Found '+hit.length+'.'),'mind:file');
  // ("apush notes": work of that class called so)
  if(kind&&course){
    const rows=open(s).filter(v=>String(v.courseId)===String(course.id)&&kind[1].test(String(v.title)));
    if(rows.length===1)return asEngine(single(rows[0],r42Name(rows[0],s)+'.',{answerKind:'mind'}),'mind:title');
  }
  // (none anywhere: said so, unless some work is called that)
  if(!course)return kind?.[3]&&!open(s).some(v=>kind[3].test(String(v.title)))?asEngine(plainCard('navigate',[],{tab:'materials'},'No '+said+' that I can see.',{answerKind:'papers'}),'mind:papers'):'';
  return asEngine(
    plainCard('navigate',(kind?all:hit).slice(0,4),{tab:'materials',courseId:String(course.id)},kind?'No '+kind[2]+' in '+name+' that I can see.':'Materials for '+name+'.',{answerKind:'papers'}),
    'mind:papers');}
 // "its laggy", "biscuit is slow", "too much animation", "switch to lite"
 const X_LAG=/^ (?:(?:why|is|are|it|this|that|everything|canvas|the|page|site|app|website|extension|so|really|very|super|getting|keeps|feels|too|soo+|kinda|a|bit|little|its|been|all) )*(?:laggy|lagging|lags?|choppy|stuttering|stutters|freezing)(?: (?:today|now|again|please|so much|a lot|lol))* $|^ (?:make (?:it|this|everything|the page|canvas) (?:faster|run faster|less laggy|smoother)|speed (?:it|this|everything|canvas|the page) up|(?:canvas|the page|the site|the app|everything) is (?:so |really |very |super )?slow) $/,
  X_SLOWPET=/^ (?:why is )?(?:biscuit|the pet|my pet) (?:is )?(?:so |really |very |too )?(?:slow|laggy|lagging)(?: today| now)? $/,X_MOVING=/^ (?:(?:there is|there are|way|its|it is|this is) )*(?:too much|too many|so much|so many|less|fewer) (?:animations?|motion|movement|moving stuff|moving things|stuff moving|things moving)(?: please)? $/,X_LITE=/^ (?:switch|change|go|set|put|turn)(?: it| me| this)?(?: to)? (lite|full)(?: mode| version)?(?: please)? $/;
 /* ---- the timer by its words: pause, go on, stop, more or less of it, how long is left. What runs or stands paused decides; one that was
    stopped or has ended is no timer. (Its card, with what is left and one press: BUILD.timer in biscuit-answer.js.) */
 function timerNow(s){
  const f=s?.focus||{},
    now=stamp(s?.now)||Date.now(),
    end=stamp(f.endsAt)||null,
    C=load('ReserveCore','./core.js'),
    core=C?.focusState?.({...f,endsAt:end},now),
    on=end!==null?end>now?'running':'':f.running===true?'running':f.paused===true||core?.paused?'paused':'';
  return {
    on,
    rest:f.phase==='break',
    open:C?.focusOpen?.(f)===true,
    minutes:core?.minutes||25,
    length:C?.focusLength?.(f)?.minutes||25,
    left:!on||on==='running'&&end===null?null:on==='running'?end-now:(core?.left||0)*1000,
    spent:(core?.elapsed||0)*1000
  };}
 const T_OWN='(?:(?:the|my|this|that|a) )?(?:(?:focus|study|work|pomodoro|break) )?(?:timer|session|focus|pomodoro|countdown|stopwatch)',T_IT='(?:it|'+T_OWN+')',T_REST='(?:(?:the|my|this) )?break',
  T_HEY='^ (?:(?:please|can you|could you|ok|okay|hey|biscuit|wait|yo|just|now|lets) )*',T_END='(?: (?:now|please|for now|for (?:a|one) (?:sec|second|min|minute|moment|bit|while)|real quick|quickly))* $',
  T_N='(\\d{1,3}(?:\\.\\d+)?|an?|a few|a couple|one|two|three|five|ten|fifteen|twenty|thirty|half an)',T_U='(minutes?|mins?|m|hours?|hrs?|h)',T_MORE='(?:more|extra|additional|longer)',
  T_WORD={a:1,an:1,'a few':5,'a couple':2,one:1,two:2,three:3,five:5,ten:10,fifteen:15,twenty:20,thirty:30,'half an':.5},timerRe=body=>new RegExp(T_HEY+'(?:'+body+')'+T_END),
  T_PAUSE=timerRe('(?:pause|freeze)(?: '+T_IT+'| '+T_REST+')?'),T_STOP=timerRe('(?:stop|(?:stop|end|cancel|kill|quit|turn off|shut off|switch off) '+T_IT+')'),
  T_GO=timerRe('(?:resume|unpause|un pause|continue|keep going|carry on|go on|start (?:it )?(?:again|back up))(?: '+T_IT+')?(?: again)?'),T_BACK=/^ (?:ok(?:ay)? )?(?:i am )?back(?: now| again| to work)? $/,
  T_LEFT=timerRe('(?:how (?:much|long)(?: more)?(?: time)?(?: (?:is|do i have|have i got))? ?(?:left|longer|remaining|to go)(?: (?:do i have|is left|left|is it|to go))?|(?:time|minutes) (?:left|remaining)|(?:how (?:much|long)(?: time)? is|what(?: time)? is|time|anything|how much(?: time)?) (?:left|remaining) (?:on|in|for|of) (?:'+T_IT+'|'+T_REST+')|how long is '+T_REST+'|how much '+T_REST+' is left)'),
  T_ON=timerRe('(?:is (?:'+T_OWN+'|'+T_REST+') (?:still )?(?:on|running|going|up|done|over|paused|working|active)|is there (?:a|any) timer(?: (?:on|running|going))?|do i have a timer (?:on|running|going)|when (?:does|will|is) (?:'+T_OWN+'|'+T_REST+') (?:end|be done|be over|done|over|finish|finished|stop|up|go off)|(?:check|tell me) (?:the |my )timer|(?:the |my )?(?:focus )?timer (?:status|check))'),
  T_ADD=timerRe('(?:(?:i need|i want|give me|can i (?:have|get)|let me (?:have|get)|add|put|extend|just|maybe|make it|do|go|go for|keep going)(?: '+T_IT+')?(?: (?:by|for))? )?(?:another |extra )?'+T_N+' (?:'+T_MORE+' )?'+T_U+'(?: '+T_MORE+')?(?: (?:to|on|onto) '+T_IT+')?'),
  T_ADDS=new RegExp(' (?:add|put|extend|another|'+T_MORE.slice(3)+' '),
  T_SOME=timerRe('(?:extend '+T_IT+'|extend|(?:(?:add|i need|i want|give me|need|can i have) )?(?:(?:some|a (?:bit|little)) )?(?:more time|longer))'),
  T_NEW=timerRe('(?:(?:set|start|make|put on|begin|run|give me|i need|do) )?(?:(?:a|an|another|the|my) )?(?:new )?(?:(?:'+T_N+'[ -]'+T_U+' )(?:(?:focus|study) )?(?:timer|countdown)|(?:(?:focus|study) )?(?:timer|countdown) (?:for |of )?(?:another )?'+T_N+'(?: '+T_U+')?)'),
  T_REST_N=timerRe('(?:(?:take|start|have|i need|i want|give me|need) )?(?:(?:a|an|another) )?(?:'+T_N+'[ -]'+T_U+' (?:long )?(?:break|brake|rest|breather)|(?:break|brake|rest) (?:for |of )?'+T_N+' '+T_U+')'),
  T_CUT=timerRe('(?:(?:take|remove|subtract|cut|drop|knock|shave)(?: (?:off|away))? '+T_N+' '+T_U+'(?: (?:off|away|less|out|from|of|'+T_IT+'))*|(?:make it )?'+T_N+' '+T_U+' (?:less|fewer|shorter)|'+T_N+' (?:less|fewer) '+T_U+')'),
  T_SET=timerRe('(?:set|make|change|put|turn)(?: ('+T_IT+'))(?: (?:to|at|for|back to|down to|up to))? '+T_N+'(?: '+T_U+')?(?: (?:long|instead|left))?'),
  T_DONE=timerRe('(?:i am )?(?:all )?(?:done|finished)(?: with)? (?:focusing|studying|working|'+T_OWN+')'),T_RESET=timerRe('reset '+T_IT),T_OVER=timerRe('(?:restart(?: '+T_IT+')?|start (?:'+T_IT+' )?(?:over|from (?:the )?(?:start|beginning|scratch)))'),
  T_START=timerRe('(?:(?:start|begin|run|open|go) )?(?:(?:a|the|my) )?(?:(?:focus|study|pomodoro) )?timer|(?:start|begin|run) (?:it|focusing|(?:(?:a|the|my) )?(?:focus|study) session)'),
  T_NAMED=new RegExp(' '+T_OWN+' ');
 const timeSaid=(n,unit)=>{const v=(T_WORD[n]??Number(n))*(/^h/.test(unit||'')?60:1);return v>0&&v<=600?v:0;};
 const noTimer=()=>plainCard('focus-status',[],{},'No timer is running.');
 function timerSaid(q,s,typed){
  if(q.length>70)return '';
  q=q.replace(/^ ((?:focus |study )?timer) (pause|stop|resume|reset|restart|start) /,' $2 $1 ');
  const now=timerNow(s),
    on=now.on,
    own=T_NAMED.test(q),
    left=now.left===null?null:Number((now.left/MIN).toFixed(2)),
    none=()=>asEngine(noTimer(),'mind:timer'),
    card=(fields,message)=>asEngine(plainCard('focus-control',[],fields,message),'mind:timer'),
    status=()=>asEngine(plainCard('focus-status',[],{},'Time left on focus timer'),'mind:timer'),
   resume=()=>on==='paused'?card({action:'resume',...(left===null?{}:{remainingMinutes:left})},'Resume the timer.'):status(),
   change=n=>card({action:'adjust',minutes:n,...(left===null?{}:{remainingMinutes:Math.max(1,left+n)})},(n>0?'Add ':'Take off ')+Math.abs(n)+' min.');
   let m,n;
  if(T_PAUSE.test(q)||T_STOP.test(q)&&/ for (?:a|one) (?:sec|second|min|minute|moment|bit|while) /.test(q))
    return on?card({action:'pause',...(left===null?{}:{preserveRemainingMinutes:left})},'Pause the timer.'):none();
  if(T_STOP.test(q))return on?card({action:'stop',discardRemaining:true,markAssignmentComplete:false},'Stop the timer.'):/^ (?:.* )?stop /.test(q)||own&&!/ (?:turn|shut|switch) off /.test(q)?none():'';
  if(T_GO.test(q))return on?resume():own||/ (?:resume|unpause|un pause) /.test(q)?none():'';
  if(T_BACK.test(q))return on==='paused'?resume():'';
  if(T_LEFT.test(q)&&(own||/ (?:time|long|longer|minutes|break) /.test(q))||T_ON.test(q))return / break /.test(q)&&!now.rest?'':status();
  if((m=/^\s*([+-])\s*(\d{1,3})\s*(?:m|min|mins|minutes?)?\s*$/i.exec(typed||''))&&(n=timeSaid(m[2])))return m[1]==='-'||on?change(m[1]==='-'?-n:n):'focus '+n+' min';
  if((m=T_CUT.exec(q))&&(n=timeSaid(m[1]||m[3]||m[5],m[2]||m[4]||m[6])))return on||own?change(-n):'';
  if((m=T_ADD.exec(q))&&T_ADDS.test(q)&&(n=timeSaid(m[1],m[2])))return on?change(n):'focus '+n+' min';
  if(T_SOME.test(q))return on?change(5):own?none():'';
  if(on&&(m=T_NEW.exec(q))&&(n=timeSaid(m[1]||m[3],m[2]||m[4])))return 'focus '+n+' min';
  if(on&&!now.rest&&(m=T_REST_N.exec(q))&&(n=timeSaid(m[1]||m[3],m[2]||m[4])))return asEngine(plainCard('break',[],{minutes:n,explicit:true},n+' min break.'),'mind:timer');
  if((m=T_SET.exec(q))&&!/^a /.test(m[1])&&(m[3]||own)&&(n=timeSaid(m[2],m[3])))return on?card({action:'set-remaining',minutes:n},'Set the timer to '+n+' min.'):own?'focus '+n+' min':'';
  if(T_DONE.test(q))return !on?'':now.rest?card({action:'stop',discardRemaining:true,markAssignmentComplete:false},'Stop the timer.'):card({action:'finish'},'Finish the session.');
  if(T_RESET.test(q))return on?card({action:'reset'},'Reset the timer.'):own?none():'';
  if(T_OVER.test(q))return on?'focus '+now.length+' min':own?'start the timer':'';
  if(T_START.test(q))return on?resume():'';
  return '';}
 function otherShape(t,s,typed){
  const q=spell(t);let m;const look=timerSaid(q,s,typed)||lookSaid(q,s)||paperSaid(q,s);if(look)return look;
  if((m=X_LITE.exec(q)))return m[1]+' mode';
  if(X_SLOWPET.test(spell(typed)))return 'biscuit lite';
  if(X_LAG.test(q))return s.settings?.graphics==='low'?'lite mode':'my computer is laggy';
  if(X_MOVING.test(q))return 'turn off animations';
  if((m=X_KIND.exec(q)))return 'any '+(m[1]||m[2]+'s');
  if((m=X_WHATS.exec(q)))return 'anything due '+m[1].replace(/^the /,'this ');
  if((m=X_MANY.exec(q)))return 'anything due '+m[1];
  if((m=X_AFTER.exec(q))){
    const cal=local(s),now=stamp(s.now)||Date.now();
    if(!cal)return '';
    const today=cal(now).day,
      last=m[1]==='tomorrow'?addDays(today,1):today,
      rows=open(s).filter(v=>v.dueAt!==null&&v.dueAt>=now&&cal(v.dueAt).day>last).sort((a,b)=>a.dueAt-b.dueAt);
    if(!rows.length)return '';
   const day=cal(rows[0].dueAt).day,name=day===addDays(today,1)?'tomorrow':'on '+dayName(day);
   if(day<=addDays(today,6))return 'anything due '+name.replace(/^on /,'').toLowerCase();
   return asEngine(listed(rows.filter(v=>cal(v.dueAt).day===day),'due '+name,'Due '+name,s),'mind:after');
  }
  if((m=X_BUSY.exec(q)))return 'i have practice until '+m[1]+(m[2]?' '+m[2]:'');
  if((m=X_FREE.exec(q))){const n=+m[1]*(/^h/.test(m[2])?60:1);if(n>=10&&n<=600)return 'i only have '+n+' min tonight';}
  if((m=X_ORDER.exec(q)))return m[1]&&m[1]!=='today'?'plan '+m[1]:'plan tonight';
  if((m=X_BOTH.exec(q))&&/ (?:done|finished|finish|complete|completed|turned in|submitted|did) /.test(q)&&!/ (?:not|did i|do i|have i|are they|when|if) /.test(q)){
    const cal=local(s),now=stamp(s.now)||Date.now();
    if(!cal)return '';
    const today=cal(now).day,day=m[1]==='tomorrow'?addDays(today,1):today;
    return open(s).filter(v=>v.dueAt!==null&&cal(v.dueAt).day===day).length===2?'finished everything for '+(m[1]==='tomorrow'?'tomorrow':'today'):'';
  }
  if(X_GRUMBLE.test(q))return 'you are annoying';
  if(/^ (?:(?:ugh|omg|i|really|so|just|god|bro) )*hate (?:(?:mon|tues|wednes|thurs|fri|satur|sun)days?|mornings?|waking up|winter|today|this week|it here|exams|tests|studying|canvas|teachers|my teacher|my classes|class)(?: (?:so much|lol|ugh))* $/.test(q))return 'i hate school';
  if(/^ (?:i )?(?:forgot|forget|can not remember|do not remember|lost track of) (?:what|which|all)(?: (?:homework|work|assignments|stuff|things))? (?:i|we) (?:had|have|need|needed|was supposed)(?: (?:to do|due|to turn in|left|for homework|to finish))* $/.test(q))return 'what do i have to do';
  // (a title's words with "stuff": what is called so; with "when": its day, though it begins like a command)
  if((m=/^(?:(?:all|my|the|show me|open) )*(.+?) (?:stuff|things)$/i.exec(t))&&!courseNamed(m[1],s)&&!r42Window(spell(m[1]),s)){
    const rows=titledBy(m[1],s);
    if(rows.length===1)return asEngine(single(rows[0],r42Name(rows[0],s)+'.',{answerKind:'mind'}),'mind:title');
    if(rows.length>1&&rows.length<9)return asEngine(listed(rows,'called \u201c'+m[1].trim()+'\u201d',firstUp(m[1].trim()),s),'mind:title');
  }
  if((m=/^(?:the |my )?(\S+ .*?\S)[\s,]+(?:when|due when|when due|when is it(?: due)?|when is that(?: due)?)[\s?]*$/i.exec(t))&&!/^(?:what|which|who|how|is|are|do|does|did|can|tell|remind)\b/i.test(m[1])){
    const rows=titledBy(m[1],s);
    if(rows.length===1)return 'when is the '+rows[0].title+' due';
  }
  return '';}
 function plainest(line,s){
  const asTyped=String(line??'').replace(/[\u2018\u2019]/g,"'").replace(/\s+/g,' ').trim();if(asTyped.length<2||asTyped.length>160)return '';
  const typed=slipsMended(asTyped,s),got=plainestOf(typed,s);return got||(typed!==asTyped?typed:'');}
 function plainestOf(typed,s){
  const low=typed.toLowerCase(),
    titles=[...everyWork(s).map(v=>v.title),...list(s.courses).flatMap(c=>[c.name,c.shortName,c.nickname])].filter(Boolean).map(v=>String(v).toLowerCase());
  if(titles.includes(low))return '';
  // ("hey jude essay", for work called "Hey Jude")
  const first=low.split(' ').slice(0,2).join(' '),begins=low.includes(' ')&&titles.some(n=>n.startsWith(first));
  let t=typed,rest=typed,lead='';
  for(let m;!begins&&(m=P_HELLO.exec(rest)||P_FILL.exec(rest))&&m[0].length<rest.length;){lead=m[0].trim().toLowerCase();rest=rest.slice(m[0].length);}
  // ("so bio hw", but not "so late", "so much hw", "well done")
  const soft=/^(?:so+|well)\b/.test(lead);
  if(rest!==typed&&(P_ASK.test(rest)||/^(?:thanks?|thank you|thx|ty|tysm|bye|good ?night|gn)\b/i.test(rest)||!!courseNamed(soft?rest.split(' ')[0]:rest,s)||!soft&&P_NOUN.test(rest)))t=rest;
  const tell=P_ALERT.test(t)?null:P_TELL.exec(t);if(tell)t=t.slice(tell[0].length);t=askedStraight(t);
  const held=heldTitle(t,s)||namedPart(t,s),frame=held?spell(held.line).replace(/ (?:wheres|where s) /g,' where is ').replace(/ whats /g,' what is '):'';
  // that very work: the card of it, or done as it was told
  if(P_SHOW.test(frame))return asEngine(single(held.work,r42Name(held.work,s)+'.',{answerKind:'mind'}),'mind:title');
  if(P_TOLD.test(frame))return 'mark the '+held.title+' done';
  if(held&&PAPER.test(spell(t))&&!PAPER.test(spell(held.title))){let paper='';try{paper=paperSaid(spell(t),s);}catch{paper='';}if(paper)return paper;}
  if(held&&/^\W*(?:(?:the|my) )?zqtitle/i.test(held.line)){const way=plainWay(held.line,s,titles,held).replace(P_HELD,()=>held.title);return way||(t!==typed?t:'');}
  if(!held){let other='';try{other=otherShape(t,s,typed);}catch{other='';}if(other)return other;}
  let m;if((m=P_TASK.exec(t)))return 'add a task '+m[1];
  {const day=toWhichDay(held?spell(held.line):spell(mend(t,s)),s,held);if(day)return day;if(!held){const at=placeSaid(t,s);if(at)return at;}}
  if((m=/^(?:please |pls )?make sure (?:that )?i (?!(?:am|have|had|did|do not|dont|don't|got|turned|finished|submitted|can|get)\b)(\S.*)$/i.exec(t)))return 'remind me to '+m[1];
  if((m=P_REMIND.exec(t))){const day=m[1]||m[2],again='remind me to '+m[3]+(day?' '+day:'');return again===typed?'':again;}
  let way='';try{way=held?plainWay(held.line,s,titles,held).replace(P_HELD,()=>held.title):'';if(!way)way=plainWay(t,s,titles);}catch{way='';}
  if(!way&&t.length<=60&&!/^(?:remind|note|add|task|todo|write|say|message|tell|email|search|find)\b/i.test(t)){
    const less=t.replace(/(?:[\s,]+(?:pls|plz|please|lol|lmao|rq|real quick))+[\s.!?]*$/i,'');
    if(less!==t&&/^\S+$/.test(less.trim()))t=less.trim();
  }
  return way||(t!==typed?t:'');}
 // what is answered before the control tables get to read it as a place or a setting
 function early(line,s){
  let plainer='',said='';try{plainer=typeof line==='string'?plainest(line,s):'';}catch{plainer='';}
  if(plainer&&typeof plainer==='object')return plainer;
  const from=plainer||line;try{said=typeof from==='string'?unwrapped(from,s):'';}catch{said='';}
  const got=earlyRead(said||from,s);return got||(said||plainer?{again:said||plainer}:null);}
 /* What a line means for the work it names, before a word in it is taken for something else. Still to be done ("get the essay
    done tonight"), wished or somebody else's ("my friend did the essay"), put off to a day, begun, left out for now, none at all
    ("no homework right"); and what is no work: the day and the time, how the grades are, who teaches a class, when a term ends.
    None of these marks anything done; one that changes something (a day to move to) is only offered. */
 const S_LEAD='(?:(?:ok|okay|so|ugh|omg|hey|hi|um|and|but|well|please|yo|bro|like|still|also|really|just|today|tonight|wait|biscuit|man|lol) )*',S_DAY='(?:sun|mon|tues|wednes|thurs|fri|satur)day',S_DONE='(?:done|finished|complete|completed|submitted|turned in|handed in|in|sent|over with|out of the way)',
  S_TAIL='((?: (?:by|before|until|for|at|on|this|in|asap|today|tonight|tomorrow|now|soon|right|early|first|somehow|next|already|still|and|but|so|or|because)(?: .*)?)?)',
  S_TODO=[new RegExp('^ '+S_LEAD+'(?:(?:i|we) )?(?:(?:still|really|just|also|actually|am|have been|only) )*(?:need|have|got|gotta|want|must|should|trying|hoping|like|going|supposed|gonna|ought|better|has|needs)(?: to)? (?:to )?(?:get|have|be) (?:the |my |that |this )?(.+?) '+S_DONE+S_TAIL+' $'),
   new RegExp('^ '+S_LEAD+'(?:(?:i|we) )?(?:(?:still|really|just|also) )*(?:need|want) (?:the |my |that |this )?(?!to )(.+?) '+S_DONE+S_TAIL+' $'),
   new RegExp('^ '+S_LEAD+'(?:(?:i|we) )?(?:(?:still|really|just|also|actually|am|only) )*(?:(?:need|have|got|want|trying|hoping|going|supposed|ought|like) to|gotta|must|should|gonna|better) (?:finish|complete|do|submit|turn in|hand in|write|wrap up|knock out) (?:the |my |that |this )?(.+?)( (?:by|before|tonight|today|asap|now|until) ?.*| (?:tonight|today|asap|now)) $'),
   new RegExp('^ '+S_LEAD+'(?:the |my |that |this )?(.+?) (?:(?:still|really|just|also) )*(?:needs?|has|have|got|gotta|must|should|supposed|ought)(?: to)? (?:to )?(?:be |get )'+S_DONE+S_TAIL+' $'),
   new RegExp('^ '+S_LEAD+'(?:finish|complete|get) (?:the |my )?(.+?)(?: done)?( by (?:.+)) $'),
   new RegExp('^ '+S_LEAD+'(?:the |my |that |this )?(.+?) (?:is not|are not|will not|is not even) (?:going to |gonna )?(?:write|do|finish|solve|read) (?:itself|themselves|its self) $')],
  S_UNDONE=new RegExp('^ '+S_LEAD+'(?:(?:i|we) )?(?:just |still )*(?:never|did not|could not|can not|have not|did not even) (?:really |actually |even )?(?:got|get|gotten|had|have) (?:the |my |that |this )?(.+?) '+S_DONE+S_TAIL+' $'),
  S_WISH=new RegExp('^ '+S_LEAD+'(?:(?:i|we) )?(?:(?:so|really|just|am) )*(?:wish|hope|hoping|pray|praying|if only|only if|imagine if|imagine|would (?:love|like) it if|what i would give if)(?: (?:that|so bad))* (?:the |my |that |this )?(.+?) (?:was|were|is|are|be|gets?|would be|will be|could be|had been)(?: (?:just|already|all|finally))* (?:done|finished|over|complete|completed|turned in|submitted|gone|cancelled)(?: .*)? $'),
  S_OTHER=new RegExp('^ '+S_LEAD+'(?:(?:my|the|his|her|our|a) (?:friends?|best friend|bestie|bff|sister|brother|sibling|mom|mum|dad|cousin|classmates?|roommate|bf|gf|boyfriend|girlfriend|neighbou?r|teammate|ex|twin)|everyone|every one|everybody|every body|someone|some one|somebody|people|other people|(?:the )?other kids|the others|the (?:whole|entire|rest of the) class|he|she|they)(?: else)?(?: in (?:my|the) (?:class|group))? (?:(?:already|just|finally|all|literally|has|have|had|even|is|are) )*(?:did|finished|done|done with|completed|turned in|handed in|submitted|finished with|wrote) (?:the |their |his |her |that |this )?(?!my |our |mine |me )(.+?)(?: (?:already|yesterday|today|last night|too|and .*|but .*|lol))* $'),
  S_OTHERS=new RegExp('^ '+S_LEAD+'(?:my (?:friends?|sister|brother|classmates?|group)|everyone|every one|everybody|he|she|they)(?: else)? (?:(?:already|just|all|is|are|has|have) )*(?:finished|done|did it|did theirs|turned it in|did everything|finished everything)(?: (?:already|too|lol|but .*))* $'),
  S_WHEN='(tomorrow|today|tonight|(?:this |the )?weekend|(?:this |next )?'+S_DAY+'|next week)(?: (?:morning|afternoon|evening|night|instead|then|maybe|probably|after school|please|lol))*',
  S_OFF=[new RegExp('^ '+S_LEAD+'(?:(?:i|we) )?(?:(?:think|guess|maybe|probably) )?(?:(?:i|we) )?(?:(?:am going to|will|gonna|going to|might|may|ima|imma|lets|let us|let me|can just|could just|rather|would rather) )+(?:just |probably |maybe )?(?:do|finish|write|work on|start|start on|start with|save|leave|complete|tackle|handle|get to|submit|turn in|hand in|move|push) (?:the |my |that |this )?(.+?) (?:(?:on|for|until|to) )?'+S_WHEN+' $'),
   new RegExp('^ '+S_LEAD+'(?:can you |could you |will you |maybe |i want to |i need to |i have to |i would like to )?(?:push|move|bump|shift|delay|postpone|put off|put|leave|save|switch|reschedule|schedule|hold off on|push back|do|finish|start|write|work on|tackle|drag) (?:the |my |that |this )?(.+?) (?:(?:back|off|over) )?(?:(?:on|for|until|to) )?'+S_WHEN+' $'),
   new RegExp('^ '+S_LEAD+'(?:the |my |that |this )?(.+?) can (?:just |probably |maybe |totally |also )?(?:wait|be done|happen|go|get done|sit) (?:(?:on|for|until|till|to) )?'+S_WHEN+' $')],
  S_START=new RegExp('^ '+S_LEAD+'(?:(?:i|we) )?(?:(?:am going to|will|gonna|going to|should|want to|need to|have to|can|could|ima|imma|lets|let us|let me|help me|time to|can we|can i|now|ready to|about to|want to|time to|almost) )*(?:(?:start|begin|starting|beginning|started|kick off|kicking off|lead off|open|getting? started|getting? going|going|carry on|keep going|continue|resume|jump|jumping|dive|diving|hop|get|crack on)(?: (?:off|right|straight|back))? (?:with|on|by doing|into|in on|doing|onto)|(?:start|starting|begin|beginning)(?= (?:the|my|that) )|tackle|tackling|open up|continue|resume|(?:hand|handing) in) (?:the |my |that |this )?(.+?)(?: (?:now|first|then|please|today|tonight|right now|next))* $'),
  S_ASIDE=[new RegExp('^ '+S_LEAD+'(?:(?:i|we) )?(?:(?:am|will|gonna|going to|want to|lets|let me|can i|can we|can you|am going to|might) )*(?:skip|skipping|not doing|not do|leave|leaving|leave out|drop|forget|forget about|ignore|ignoring|save|no|not|without|pass on|hold off on) (?:the |my |that |this )?(.+?) (?:(?:for|until) )?(tonight|today|now|right now|this evening|for now|the moment|a bit|later|another day)(?: please)? $'),
   new RegExp('^ '+S_LEAD+'(?:(?:can|could|will) you |i want to |i need to |lets )?(?:take|get|remove|delete|hide|clear|drop|move|pull|kick|knock|put) (?:the |my |that |this )?(.+?) (?:off|from|out of|off of) (?:of )?(?:my|the|this) (?:list|to do|to do list|todo|plan|planner|page|week|home|homework list)(?: please)? $'),
   new RegExp('^ '+S_LEAD+'(?:lets |i will |just |can you |please )?(?:forget|forget about|ignore|disregard|hide|remove|delete|drop|never mind|put aside|set aside|leave aside|leave out) (?:the |my |that |this )?(.+?)(?: please)? $')],
  S_NONE=[new RegExp('^ '+S_LEAD+'(?:(?:i|we|there is|there s|theres|there are|do i|did i|it is|you) )?(?:(?:have|got|have got|really have|actually have|am having) )?(?:no|zero|nothing|not any|(?:do|does|is|are) not(?: have)?(?: (?:any|a|there any))?|did not (?:have|get) any|have not got any|have not any)(?: (?:homework|work|assignments?|schoolwork|tasks|stuff|anything|to do|due|is|left|at all|really))*(?: (?:for|on|this))?(?: (today|tonight|tomorrow|this week|next week|(?:this |the )?weekend|'+S_DAY+'))?(?: (?:right|correct|huh|yeah|yes|do i|is there|are there|am i right|or|then|yay|lol|at all|due|omg|wow|finally))* $'),
   new RegExp('^ '+S_LEAD+'(?:(?:i|we) )?(?:have |literally |basically )*(?:did|done|do|got|finished|not done|not do|did not do|have not done|have not started|not started|did not start)(?: (?:literally|absolutely|basically|like))* (?:nothing|anything|zero|any homework|any work|any of my homework|no homework|no work|jack|squat)(?: (?:done|yet|at all|all day|so far|today|tonight|lol|ugh|this evening|all night))* $')],
  S_CLOCK=new RegExp('^ '+S_LEAD+'(is|is not|does) (it|today|this|tomorrow)(?: (?:already|really|a|only|finally|the|still|even|not|be|going to be))* ('+S_DAY+'|weekend|week ?day|school night)(?: (?:yet|today|already|right|now|tomorrow|or what|or not))* $'),
  S_TIME=new RegExp('^ '+S_LEAD+'(?:(?:do you know|tell me|can you tell me|show me|check) )?(?:what (?:is )?(?:the )?(?:current |exact )?time(?: is it| it is)?|(?:the )?current time|(?:tell me |show me )the time|time is it|how late is it|(?:(?:do )?you )?(?:got|have) the time)(?: (?:right now|now|today|please|here|exactly))* $'),
  S_MARKS=[new RegExp('^ '+S_LEAD+'(?:how )?(?:is|are) (?:all )?(?:my )(?:(\\S+(?: \\S+)?) )?(?:grades?|marks?|averages?|gpa|scores)(?: (?:still|actually|even|any|really|looking|doing|pretty|that|so|too|all|in|for|school|right now|now|very))* (?:good|great|ok|okay|fine|bad|decent|alright|solid|safe|terrible|awful|high enough|enough|low|in trouble|in danger|in good shape|normal|average|acceptable)(?: (?:or|bad|not|right now|now|still|enough|overall|at least|what))* $'),
   new RegExp('^ '+S_LEAD+'(?:do|did) i have (?:good|bad|ok|okay|decent|terrible|great) (?:()grades?|marks?)(?: (?:right now|now|or not|overall|so far))* $'),
   new RegExp('^ '+S_LEAD+'(?:how (?:good|bad) (?:is|are) my (?:(\\S+) )?(?:grades?|marks?|averages?)|(?:am i|are we) (?:doing |looking )?(?:ok|okay|good|well|bad|badly|fine|alright|great|poorly|decent)(?: (?:in|at|with) (.+?))?)(?: (?:right now|now|so far|overall|or not|or what|rn))* $')],
  S_TEACH=[new RegExp('^ '+S_LEAD+'(?:do you know )?(?:who(?: is| are| was)?|what is|what|tell me|which)(?: (?:the )?name of)? (?:my |the |our )?(.+? )?(?:teacher|teachers|prof|professor|instructor)(?: ?s)?(?: (?:name|called|again|is|for this class))* $'),new RegExp('^ '+S_LEAD+'(?:do you know )?(?:who (?:teaches|teach|is teaching|runs|does)(?: (?:me|us))?|(?:who|(?:which|what) teacher) do i have (?:for|in)) (?:my |the |our )?(.+?)(?: class)?(?: again)? $')],
  S_NAMED=/^ (?:(?:so|ok|and) )*(?:my |the |our )?(\S+(?: \S+){0,2}) (?:teacher|teachers|professor|instructor)(?: s)?(?: name)? $/,
  S_WRITE=[new RegExp('^ '+S_LEAD+'(?:(?:can|could|will) you |can i |how (?:do|can|would) i |(?:i )?(?:want|need|have|would like) to |let me |help me |please )*(?:ask|tell|email|e mail|message|msg|text|dm|contact|reach|reach out to|write|write to|talk to|write an? (?:email|message|dm|text) to|send an? (?:email|message|msg|dm|text) to) (?:my |the |our )?(?:.{0,40} )?(?:teacher|prof|professor|instructor)(?: please| back)? $'),new RegExp('^ '+S_LEAD+'(?:(?:can|could|will) you |can i |(?:i )?(?:want|need) to |let me )*(?:send|shoot|drop|write|give) (?:my |the |our )?(?:.{0,40} )?(?:teacher|prof|professor|instructor) an? (?:email|e mail|message|msg|dm|text)(?: please)? $'),new RegExp('^ '+S_LEAD+'(?:what is |show me |find )?(?:my |the )?(?:.{0,40} )?(?:teacher|professor|instructor)(?: ?s)? (?:email|e mail|email address|contact|contact info)(?: please)? $')],
  S_TERM=new RegExp('^ '+S_LEAD+'(?:(?:when|what day|what date) (?:does|do|is|are|will|did)(?: (?:the|my|our))?|how (?:long|many days|many weeks|much longer)(?: (?:is it|do we have|are there|left))? (?:until|till|before|to)(?: (?:the|my|our))?|when(?: (?:the|my|our))?|is it) ?(?:(end|start|last day|beginning|first day) of (?:the |this )?)?(semester|quarter|trimester|marking period|grading period|school year|term|school|summer|summer break|summer vacation|winter break|spring break|fall break|autumn break|winter vacation|christmas break|thanksgiving break|thanksgiving|christmas|break|finals|finals week|exam week|midterms week|graduation|prom)(?: (?:week|break))?(?: (?:end|ends|over|done|start|starts|begin|begins|out|finish|finishes|close|closes|be|is|yet|this year))* $|^ '+S_LEAD+'(?:the )?(last day|first day|end|start) of (?:the |this )?(school|semester|quarter|trimester|marking period|school year|term)(?: (?:when|date|is when|when is it))? $');
 // the teacher a class has here: its own field, or a name with its title in the class name ("English 10 - Ms. Tully"). A lone
 // word there ("AP Biology - Okafor", "Art - Ceramics") may be a person or not: the class name is shown and nothing is claimed
 function teacherOf(c,s){
  const own=[c.teacher,c.teacherName,...list(c.teachers).map(t=>typeof t==='string'?t:t?.name||t?.display_name)].map(v=>String(v||'').trim()).filter(Boolean);
  if(own.length)return {name:[...new Set(own)].join(' and ')};
  const L=load('ReserveBiscuitLanguage','./biscuit-language.js');
  for(const part of String(c.name||'').split(/\s[-–—|/]\s|[()|_]/).slice(1).reverse()){
    const w=part.trim().replace(/^(?:sec(?:tion)?|per(?:iod)?|p|block|rm|room)\.? ?\w{1,3}\b/i,'').trim(),m=/^((?:mr|ms|mrs|dr|miss|coach|prof|sra|sr|srta|mme|mx)\.? )?([A-Z][A-Za-z'’]{2,})$/i.exec(w);
    if(!m||!/^[A-Z]/.test(m[2]))continue;
    let known=false;
    try{known=!!L?.resolveCourses?.(m[2],{courses:[]})?.recognized;}catch{known=true;}
    if(!known&&!/^(?:block|period|section|semester|fall|spring|winter|summer|honors|honours|college|academic|regular|lab|lecture|online|hybrid|full|year|room|team|group|studio|modern|world|literature|writing|composition|advanced|intro|introduction|design|principles|science|sciences|standard|level|grade|gold|blue|red|green|white|black|day|days|morning|afternoon|mods?)$/i.test(m[2]))return {name:(m[1]||'')+m[2],fromName:!m[1]};
  }
  return null;}
 function meantSaid(line,s){
  const raw=String(line||'').trim();
  if(!raw||raw.length>130||/["“”;]|^\s*[a-z ]{2,24}:/i.test(heldTitle(raw,s)?.line||raw)||everyWork(s).some(v=>v.title.toLowerCase()===raw.toLowerCase()))return null;
  const cal=local(s),now=stamp(s.now)||Date.now();
  if(!cal)return null;
  const q=spell(mend(raw,s)).replace(/ (?:ima|imma|i am a|ill) (?=(?:do|finish|start|tackle|write|work|get|leave|save|push|move|just|probably|maybe|submit|turn|hand|begin|skip|complete) )/,' i will ').replace(/ whos /g,' who is ').replace(/ isn ?t /g,' is not ').replace(/ (have|has|did|does)n ?t /g,' $1 not '),
    here=cal(now),
    today=here.day,
    dow=new Date(today+'T12:00Z').getUTCDay(),
    card=(c,why)=>asEngine(c,why||'mind:meant');
  let m;
  const work=x=>{
    const hit=workSaid(x.trim(),s);
    return hit&&!hit.missing&&!hit.unknown&&!hit.bare?nearest(hit.rows.filter(v=>v.still),s):[];
  },every=x=>/^(?:(?:my|the|all|of|it) )*(?:everything|it all|all of it|all of them|homework|schoolwork|school work|work|stuff|assignments)$/.test(x.trim()),
   item=(rows,x,lead)=>
     rows.length===1?single(rows[0],(lead?rows[0].title+' is still open on your list.':r42Name(rows[0],s)+'.'),{answerKind:'mind'}):listed(rows.slice(0,9),'still open',firstUp(x.trim()),s),
   planned=rows=>
     plainCard('plan',[],{local:true,line:'plan tonight',itemIds:rows.map(v=>String(v.id)),date:today,...(rows.length===1&&rows[0].courseId?{courseId:String(rows[0].courseId)}:{})},''),
   soon=t=>/ (?:tonight|today|now|asap|(?:by|before) (?:bed|midnight|\d{1,2}(?::\d\d)?(?: ?(?:am|pm))?|(?:i )?(?:go to )?(?:sleep|bed|bedtime)|dinner)) /.test(' '+t+' ');
  // the day, the hour
  if((m=S_CLOCK.exec(q))){
    const off=m[2]==='tomorrow'||/ tomorrow $/.test(q)?1:0,
      day=addDays(today,off),
      d=(dow+off)%7,
      is=m[3]==='weekend'?d===0||d===6:/^week ?day|school/.test(m[3])?(m[3]==='school night'?d<5:d>0&&d<6):dayName(day).toLowerCase()===m[3],
      when=new Date(day+'T12:00Z').toLocaleDateString('en-US',{timeZone:'UTC',weekday:'long',month:'long',day:'numeric'});
    return card(plainCard('chat',[],{},(is?'Yes, ':'No, ')+(off?'tomorrow':'today')+' is '+when+'.'),'mind:date');
  }
  if(/^ (?:(?:so|ok|wait|and|hey) )*(?:what (?:day|date)|which day) (?:is it |is |will it be |does it be )?tomorrow(?: is it)? $/.test(q)){
    const day=addDays(today,1);
    return card(plainCard('chat',[],{},'Tomorrow is '+new Date(day+'T12:00Z').toLocaleDateString('en-US',{timeZone:'UTC',weekday:'long',month:'long',day:'numeric'})+'.'),'mind:date');
  }
  if(S_TIME.test(q))return card(plainCard('chat',[],{},'It is '+clockAt(here.minute)+'.'),'mind:time');
  if((m=/^ (?:(?:ok|so|and) )*(?:the |my )?(?:deadlines?|due dates?|due time) (?:for|of|on) (?:the |my |that )?(.+?) $/.exec(q))||(m=/^ (?:the |my )?(.+?) (?:deadline|due date|due time) $/.exec(q))){
    const rows=work(m[1]);
    const v=rows[0];
    if(v)
      return card(rows.length>1?
        item(rows,m[1]):
        v.dueAt===null?
          single(v,v.title+' has no due date.',{answerKind:'mind'}):
          plainCard(
            'find',
            [v],
            {itemId:String(v.id),...(v.courseId?{courseId:String(v.courseId)}:{}),answerField:'dueAt',dueAt:v.dueAt},
            v.title+(v.dueAt<now?' was due ':' is due ')+r42Day(v,s).replace(/^was due /,'')+'.',
            {answerKind:'mind'}));
  }
  if((m=/^ (?:(?:ok|so|please|can you|can i|i|we|should i|help me|lets|let us|am|about to|ready to|want to|need to|have to|gonna) )*(?:(?:make|build|create|write) (?:me )?(?:a|my) (?:study )?schedule|(want to|ready to|about to|trying to) (?:focus|concentrate|lock in))(?: (?:now|please|today|for me))* $/.exec(q)))return {again:m[1]?'i need to focus':'plan this week'};
  // the end of a term, when nothing in Canvas has that word
  const out=/^ (?:(?:so|ok|and|wait) )*(?:when|what day|how (?:long|many days|many weeks)(?: until| till)?) (?:do |does |are |is )?(?:we|i|school|they) (?:get |let |getting |letting )(?:us )?(?:out|off)(?: (?:of|for) (?:the )?(school|summer|winter break|spring break|break|the year|year))?(?: (?:this year|again))? $/.exec(q);
  if((m=out?[0,'end',/^(?:the )?year$/.test(out[1]||'year')?'school':out[1]]:S_TERM.exec(q))){
    const word=(m[2]||m[4]).replace(/ (?:break|vacation|week)$/,''),
      of=m[1]||m[3],
      known=[...list(s.announcements),...list(s.events),...list(s.calendarEvents),...list(s.messages),...everyWork(s)].some(v=>
        new RegExp('\\b'+word.replace(/s$/,''),'i').test(String(v.title||v.name||v.subject||'')+' '+(v.message||v.lastMessage||'')));
    if(!known||/^(?:school|term|summer)$/.test(word)){
      const name={
        school:/start|first|begin/.test(q)?'the start of school':'the last day of school',
        summer:'summer break',
        finals:'finals',
        winter:'winter break',
        spring:'spring break',
        fall:'fall break',
        autumn:'fall break',
        christmas:'the Christmas break',
        thanksgiving:'Thanksgiving break',
        break:'a break'
      }[word]||
        (/^(?:graduation|prom)$/.test(word)?word:(/start|begin|first/.test(of||q)?'the start':'the end')+' of the '+word);
      return card(plainCard('chat',[],{},'I don’t see '+name+' in your Canvas.'),'mind:holiday');
    }
  }
  // how the grades are
  for(const re of S_MARKS)
    if((m=re.exec(q))){
      const x=(m[1]||m[2]||'').replace(/^(?:all|the|overall|current)$/,'').trim(),course=x?courseNamed(x,s):null;
      if(course&&x.split(' ').every(w=>r42CourseWord(course,w,s)))return {again:'what is my '+nameOf(course)+' grade'};
      if(!x||/^(?:(?:my|all|the|of|these|any) )*(?:classes|class|school|everything|courses|subjects|grades)$/.test(x))
        return gradesOn(s)?gradeCard('how are my grades',s)||{again:'how are my grades'}:card(plainCard('none',[],{},GRADES_OFF),'mind:grade');
    }
  // who teaches, and how to write to them
  if(S_WRITE.some((re,i)=>re.test(q)&&(i<2||!list(s.teachers).length))&&!/ (?:about|remind|that|because) /.test(q))
    return card(plainCard('navigate',[],{tab:'messages'},'Open Canvas Inbox to write to them.'),'mind:email');
  for(const [i,re] of [...S_TEACH,S_NAMED].entries())
    if((m=re.exec(q))&&(i<2||courseNamed(m[1],s))){
      const x=(m[1]||'').replace(/^(?:my|the|our|favorite) /,'').trim(),
        course=x&&courseNamed(x,s),
        one=course&&x.split(' ').every(w=>r42CourseWord(course,w,s)||/^(?:class|period|hour)$/.test(w))?course:null;
   if(one&&list(s.teachers).some(t=>String(t.courseId)===String(one.id)))return {again:'who teaches '+x};   // (the teacher's own entry, with the office hours)
   if(one){
     const t=teacherOf(one,s),label=nameOf(one);
     return card(
       t?
         plainCard('chat',[],{},t.fromName?'The class is called '+one.name+'. Canvas does not say more about the teacher here.':t.name+' teaches '+label+'.'):
         plainCard('chat',[],{},'Canvas does not say it here. The class is called '+one.name+'.'),
       'mind:teacher');
   }
   if(!x&&!i){
     const known=list(s.courses).map(c=>({c,t:teacherOf(c,s)})).filter(v=>v.t&&!v.t.fromName);
     return card(plainCard('chat',[],{},known.length?known.map(v=>nameOf(v.c)+': '+v.t.name).join(', ')+'.':'Canvas does not say it here.'),'mind:teacher');
   }
   const gone=x&&!i&&workSaid(x,s)?.missing;if(gone)return card(plainCard('chat',[],{},noSuchCourse(gone)));}
  // ("who is okafor", "whos ms tully")
  if((m=/^ (?:(?:so|ok|and) )*who (?:is |s )?((?:(?:mr|ms|mrs|dr|miss|coach) )?[a-z'’-]{3,}) $/.exec(q))){
    const c=list(s.teachers).length?null:teacherCourse(m[1],s),t=c&&teacherOf(c,s);
    if(t)return card(plainCard('chat',[],{},t.fromName?'You have a class called '+c.name+'.':t.name+' teaches '+nameOf(c)+'.'),'mind:teacher');
  }
  if(/^ (?:(?:ok|please|just|biscuit) )*(?:add (?:nothing|none|nobody|nah|never mind)(?: (?:else|more|now|today|please|for now|yet))*|(?:i have |there is |got )?(?:nothing (?:else |more )?to add|do not add (?:anything|any thing|nothing|it)(?: else)?)(?: (?:now|today|yet|right now))?) $/.test(q))return card(plainCard('chat',[],{},'Okay, nothing changed.'),'mind:nothing');
  if(/ (?:remind|reminder|note|add|undo|unmark) /.test(q))return null;
  // is there none?
  if((m=S_NONE[0].exec(q))&&(/ (?:homework|work|assignments?|schoolwork|tasks|due|anything) /.test(q)||(/ (?:right|huh|correct) /.test(q)||/\?\s*$/.test(raw))&&m[1])&&!/ (?:no|not) (?:more|longer|idea|way|one|problem) /.test(q))
    return {again:'whats due '+(m[1]||'today').replace(/^(?:the )?weekend$/,'this weekend')};
  if(S_NONE[1].test(q)&&/ (?:today|tonight|yet|all day|so far|homework|work|done|all night) /.test(q))return {again:'whats due today'};
  // a wish, or somebody else: that work is still theirs to do
  if((m=S_WISH.exec(q))){
    const rows=work(m[1]);
    if(rows.length)return card(item(rows,m[1],true));
    if(every(m[1])||workSaid(m[1],s)?.bare)return {again:'how much do i have left'};
    return card(plainCard('chat',[],{},'I’m here if you need me.'),'mind:kind');
  }
  if((m=S_OTHER.exec(q))&&!/ for me /.test(q)){const rows=work(m[1]);if(rows.length)return card(item(rows,m[1],true));}
  if(S_OTHERS.test(q))return card(plainCard('chat',[],{},'I’m here if you need me.'),'mind:kind');
  // "should i do the essay tonight", "can i save it for friday": the work and when it is due answer that
  if((m=/^ (?:(?:so|ok|and|but|wait|hey|or) )*(?:should|can|could|may|do) (?:i|we) (?:have to |need to |just )*((?:do|finish|write|work on|start|start on|start with|save|leave|submit|turn in|push|move) .+) $/.exec(q)))
    for(const re of S_OFF){const a=re.exec(' i will '+m[1]+' '),rows=a?work(a[1].replace(/ (?:on|for|until|to|off|over|just)$/,'')):[];if(rows.length)return card(item(rows,a[1]));}
  if(/\?$/.test(raw)&&!/^\s*(?:can|could|will|would) (?:you|u|i|we)\b/i.test(raw)||/^ (?:(?:so|ok|and|but|wait|hey) )*(?:should|what|when|how|why|who|which|where|did|do (?:i|we|you|they|the)|does|is|are|was|if|once|after) /.test(q)&&!/^ do the .* tomorrow /.test(q))return null;
  // still to be done, or tried and not done
  if((m=S_UNDONE.exec(q))){const rows=work(m[1]);if(rows.length)return card(item(rows,m[1]));}
  for(const re of S_TODO)
    if((m=re.exec(q))){
      const x=m[1].replace(/ (?:all|just|also)$/,''),tail=m[2]||'';
      if(every(x)){if(/ week /.test(tail+' '))return {again:'plan this week'};if(/ all | everything /.test(q)||soon(tail+(/ (?:today|tonight) /.test(q)?' tonight':'')))return {again:'plan tonight'};break;}
      if(/ (?:not|never|help) /.test(q)&&!/ (?:itself|themselves|its self) $/.test(q))break;
      const rows=work(x);
      if(!rows.length)continue;
      return rows.length===1&&soon(tail+(/ (?:today|tonight) /.test(q)?' tonight':''))?card(planned(rows),'mind:plan-one'):card(item(rows,x));
    }
  // another day for it
  for(const re of S_OFF)
    if((m=re.exec(q))){
      const x=m[1].replace(/ (?:on|for|until|to|back|off|over|just)$/,'');
      if(/ (?:not|and|or|then) | (?:by|before|due|after|from|since|at) $/.test(' '+x+' ')&&!heldTitle(x,s))continue;
      if(every(x)&&!/ (?:move|push|bump|shift|delay|postpone|put|reschedule|schedule|switch) /.test(q))return {again:'plan '+m[2].replace(/^the /,'this ').replace(/^weekend$/,'this weekend')};
      const rows=work(x);
      if(!rows.length)continue;
      if(/^(?:today|tonight)$/.test(m[2]))return rows.length===1?card(planned(rows),'mind:plan-one'):card(item(rows,x));
      if(rows.length>1)return card(item(rows,x));
   const w=m[2].replace(/^(?:this|the) /,''),
     name=w.replace(/^next /,''),
     at=['sunday','monday','tuesday','wednesday','thursday','friday','saturday'].indexOf(name),
     day=w==='tomorrow'?addDays(today,1):w==='weekend'?addDays(today,dow===6?1:6-dow||6):w==='next week'?addDays(today,(8-dow)%7||7):addDays(today,((at-dow+7)%7||7)+(/^next /.test(w)&&at>dow?7:0)),
     v=rows[0],
     said=day===addDays(today,1)?'tomorrow':dayDate(day,today);
   return card(
     plainCard(
       'move',
       [v],
       {itemId:String(v.id),date:day},
       'Move '+v.title+' to '+said+'.'+(v.dueAt!==null&&v.dueAt<wallAt(day,0,s)?' It is '+(v.dueAt<now?r42Day(v,s).replace(/^was /,'late, it was '):'due '+r42Day(v,s))+'.':'')),
     'mind:move');}
  // left out for now, or off the list
  if((m=S_ASIDE[0].exec(q))&&!/ (?:not|and|or) /.test(' '+m[1]+' ')){
    if(every(m[1]))return {again:'i have no time'};
    const hit=workSaid(m[1],s);
    if(hit?.bare&&hit.course&&/ no \S+(?: \S+)? (?:tonight|today|now) /.test(q))return {again:nameOf(hit.course)+' homework '+(m[2]==='now'?'today':m[2])};
    const rows=hit?.bare&&hit.course?open(s).filter(v=>v.courseId===String(hit.course.id)):work(m[1]);
    if(rows.length){
      if(!/^(?:tonight|today|now|right now|this evening|for now)$/.test(m[2]))return card(item(rows,m[1]));
      const off=new Set(rows.map(v=>String(v.id)));
      let ids=[];
      try{ids=list(load('ReserveBiscuitPlanner','./biscuit-planner.js')?.build(s,{local:true,line:'plan tonight',date:today})?.blocks).map(v=>String(v.itemId));}catch{}
      const rest=open(s).filter(v=>ids.includes(String(v.id))&&!off.has(String(v.id))).sort((a,b)=>ids.indexOf(String(a.id))-ids.indexOf(String(b.id)));
      return rest.length?card(planned(rest),'mind:plan-without'):card(item(rows,m[1]));
    }
  }
  for(const re of S_ASIDE.slice(1))
    if((m=re.exec(q))&&!/^(?:it|that|this|password|to )/.test(m[1])){
      if(every(m[1])&&/ (?:forget|ignore|never mind) /.test(q))return {again:'i have no time'};
      const rows=work(m[1]);
      if(rows.length&&!rows.some(v=>v.personal||v.own||v.kind==='task'))return card(item(rows,m[1]));
    }
  // begun
  if(((m=S_START.exec(q))||(m=/^ (?:start|begin) (\S+(?: \S+)?) $/.exec(q))&&kindOf(m[1]))&&!/ (?:timer|focus|break|over|again) /.test(' '+m[1]+' ')){
    if(every(m[1]))return {again:'where do i start'};
    const rows=work(m[1]);
    if(rows.length)return card(item(rows,m[1]));
    const hit=workSaid(m[1],s);
    if(hit?.bare&&hit.course)return card(r42WorkAnswer({win:null,course:hit.course},{card:plainCard,s,q,line:raw}));
  }
  // ("essay friday", and none is due then: the ones it can mean)
  if((m=new RegExp('^ (?:(?:the|my|our) )?(\\S+(?: \\S+){0,2}) (?:(?:on|for|this|due) )?('+S_DAY+'|tomorrow|tonight|today) $').exec(q))&&!ASK_FILL.test(m[1].split(' ')[0])&&!courseNamed(m[1],s)){
    const kind=kindOf(m[1])||/^(?:presentation|discussion|speech|paper|packet|poster|outline|draft|slides|interview|debate)$/.test(m[1])&&[0,0,m[1]],
      hit=workSaid(m[1],s),
      rows=kind&&!/^(?:homework|test|quiz|exam)$/.test(kind[2])&&hit&&!hit.missing&&!hit.unknown&&!hit.bare?nearest(hit.rows.filter(v=>v.still),s):[],
      w=r42Window(' '+m[2]+' ',s);
   if(w&&rows.length){
     const then=rows.filter(v=>v.dueAt!==null&&v.dueAt>=w.from&&v.dueAt<w.to);
     if(then.length)
       return card(then.length===1?
         single(then[0],r42Name(then[0],s)+'.',{answerKind:'mind'}):
         listed(then,'due '+(/^t/.test(m[2])&&!/day$/.test(m[2])||m[2]==='today'?m[2]:'on '+firstUp(m[2])),firstUp(m[1])+', '+firstUp(m[2]),s));
     const on=/day$/.test(m[2])&&m[2]!=='today'?'on '+firstUp(m[2]):m[2];
     return card(rows.length===1?
       single(rows[0],'Not '+on+'. '+rows[0].title+' is due '+r42Day(rows[0],s).replace(/^was due/,'')+'.',{answerKind:'mind'}):
       listed(rows.slice(0,9),'like that, none of them '+on,firstUp(m[1]),s));
   }
   if(w&&kind&&!/^(?:homework|test|quiz|exam)$/.test(kind[2])&&!rows.length)return {again:'add '+m[1]+' '+m[2]};}
  return null;}
 function earlyRead(line,s){
   return meantSaid(line,s)||
     offerCard(line,s)||
     dayCard(line,s)||
     gradeCard(line,s,{news:newGrades(s)})||
     finishCard(line,s)||
     remindSaid(line,s)||
     plainlySaid(line,s)||
     errandSaid(line,s)||
     askedSaid(line,s)||
     sayAgain(line,s);
 }
 const newGrades=s=>Array.isArray(s?.news)?s.news.filter(v=>v?.kind==='graded').map(v=>String(v.ref)):list(s?.newWork).map(String);
 /* One course's late work, and a plan for one course only: the line names the course, the thing, perhaps a day, and nothing else. */
 const LATE_SAID=/ (?:late|missing|overdue|past due|behind|missed|(?:not|never|forget|forgot|forgotten) (?:to )?(?:done|do|turn|turned|hand|handed|submit|submitted)|forget|forgot|owe) /,LATE_FILL=/^(?:late|missing|overdue|past|behind|missed|miss|forget|forgot|forgotten|owe|not|never|have|did|done|turn|turned|hand|handed|submit|submitted|am|was|were|yet|still|old|a|an|of|to|at|please|biscuit|schoolwork|classwork|everything|been|from)$/;
 // the courses a line names, when every word that is no filler belongs to one of them ("bio and spanish")
 function coursesSaid(words,s){
   const out=[];
   let part=[];
   const close=()=>{
     if(!part.length)return true;
     const course=courseNamed(part.join(' '),s);
     if(!course||!part.every(w=>r42CourseWord(course,w,s)))return false;
     if(!out.some(v=>String(v.id)===String(course.id)))out.push(course);
     part=[];
     return true;
   };
   for(const w of words){if(/^(?:and|then|plus|or|&|\+)$/.test(w)){if(!close())return null;}else part.push(w);}
   return close()&&out.length?out:null;
 }
 function lateCourse(q,line,s){
  if(!LATE_SAID.test(q)||/ (?:plan|catch|can i|can you|may i|how|why|when|policy|points|penalty|because|if|mark|remind) /.test(q)||/ (?:turn|hand) .* in .*late | late (?:tomorrow|today) /.test(q))return null;
  const words=q.trim().split(' ');
  if(words.length>10)return null;
  const own=words.filter(w=>!R42_FILLER.has(w)&&!LATE_FILL.test(w));
  if(!own.length)return null;
  const got=coursesSaid(own,s);
  if(!got||got.length!==1)return null;
  // ("what do i owe for psych lab" is that lab, late or not)
  const kind=/ owe /.test(q)?kindOf(q):null;if(kind&&kind[2]!=='homework')return null;
  return {course:got[0]};
 }
 function lateCourseAnswer(m,c){
  const now=stamp(c.s.now)||Date.now(),
    name=m.course.shortName||m.course.nickname||m.course.name,
    rows=open(c.s).filter(v=>String(v.courseId)===String(m.course.id)&&v.dueAt!==null&&v.dueAt<now).sort((a,b)=>b.dueAt-a.dueAt);
  return rows.length?r42List(c,rows,'late in '+name,'Late in '+name):say(c,'Nothing late in '+name+'.');
 }
 // "what if i do the essay tomorrow": about when, not about the grade
 const PUT_OFF=/ what if i (?:do|start|finish|write|work on|study|turn in|hand in|submit) .*(?:tomorrow|tonight|later|in the morning|this weekend|next week|monday|tuesday|wednesday|thursday|friday|saturday|sunday) /;
 const PLAN_FILL=/^(?:plan|schedule|make|give|out|a|an|just|only|study|time|to|some|evening|afternoon|night|morning|now|please|biscuit|classwork|schoolwork|session|block|blocks|doing|do)$/;
 // (a length is kept beside the class: "plan bio 30 min" planned whatever came first. A number that belongs to the class's own name is no
 // length and no clock time: "plan English 10 monday")
 const PLAN_LONG=/ (?:(?:for|like|about|only|just|the next|in) )*(?:(\d{1,3}) ?(?:m|mins?|minutes?)|(\d{1,2}|an|one|two|half an) ?(?:h|hrs?|hours?))(?: of)?(?= )/;
 const planLong=q=>{
   const m=PLAN_LONG.exec(q),minutes=!m?0:m[1]?+m[1]:Math.round(60*({an:1,one:1,two:2,'half an':.5}[m[2]]||+m[2]));
   return m?{q:q.replace(m[0],''),minutes,fits:minutes>=5&&minutes<=600}:{q,minutes:0,fits:true};
 };
 function planCourse(whole,line,s){
  const {q,minutes,fits}=planLong(whole);if(!fits)return null;
  const said=q.replace(/ ([a-z]+) (\d+)(?= )/g,(t,w,n)=>list(s.courses).some(c=>r42CourseWord(c,w,s)&&r42CourseWord(c,n,s))?' '+w:t);
  if(!/^ (?:(?:please |can you |could you |help me )?(?:plan|schedule)|(?:make|give me) (?:a |my )?(?:study )?plan) /.test(q)||/ (?:week|wk|weekend|except|without|not|no|skip|\d+|at|from|after|before|until|hour|min|remind|delete|clear|move|undo) /.test(said))return null;
  const words=q.trim().split(' ');
  if(words.length>10)return null;
  const own=words.filter(w=>/^(?:and|then|plus)$/.test(w)||!R42_FILLER.has(w)&&!PLAN_FILL.test(w)&&!/^(?:help|can|could|you)$/.test(w));
  if(!own.some(w=>!/^(?:and|then|plus)$/.test(w)))return null;
  const got=coursesSaid(own,s);return got?{courses:got,minutes}:null;
 }
 /* "plan essay 1 hour", "schedule 45 min for the bio test": beside a length the work's name was lost, and whatever is due first was planned.
    The line is read without its length, and the work found there gets it. */
 function strayLength(out,line,s){
  const f=out?.next?.fields||{},q=spell(line);
  if((out?.next?.action||out?.action)!=='plan'||f.itemId||f.itemIds?.length||f.courseId||!/^ (?:(?:please|can you|could you|help me|i need to|i want to|let us|biscuit) )*(?:plan|schedule) /.test(q))
    return null;
  const long=planLong(q);if(!long.minutes||!long.fits||!long.q.trim().split(' ').some(w=>!R42_FILLER.has(w)&&!PLAN_FILL.test(w)&&!/^(?:help|can|could|let|us|want|\d+)$/.test(w)))return null;
  return {line:long.q.trim(),then:now=>{
   const g=now?.next?.fields||{},
     act=now?.next?.action||now?.action,
     id=g.itemId||list(now?.items)[0]?.id,
     own=act==='plan'&&(g.itemId||g.itemIds?.length||g.courseId)?g:act==='move'&&id&&g.date?{local:true,line:'plan',itemId:String(id),date:g.date}:null;
   if(!own)return null;
   const fields={...own,minutes:long.minutes};let plan=null;try{plan=load('ReserveBiscuitPlanner','./biscuit-planner.js')?.build(s,fields);}catch{plan=null;}
   return plan?asEngine(plainCard('plan',act==='move'?[]:now.items,fields,plan.message),'mind:plan-length'):null;}};
 }
 function planCourseAnswer(m,c){
  const now=stamp(c.s.now)||Date.now(),
    names=m.courses.map(v=>v.shortName||v.nickname||v.name),
    name=names.join(' and '),
    ids=new Set(m.courses.map(v=>String(v.id))),
    rows=open(c.s).filter(v=>ids.has(String(v.courseId))&&(v.dueAt===null||v.dueAt>=now-7*DAY)).sort((a,b)=>
      (a.dueAt===null)-(b.dueAt===null)||(a.dueAt<now)-(b.dueAt<now)||a.dueAt-b.dueAt).slice(
      0,
      8);
  if(!rows.length)return say(c,'Nothing to plan in '+name+'. It is all done.');
  const day=dayIn(c.q,c.s);
  return c.card(
    'plan',
    [],
    {
      local:true,
      line:'plan'+(/ tonight /.test(c.q)?' tonight':''),
      itemIds:rows.map(v=>String(v.id)),
      ...(m.courses.length===1?{courseId:String(m.courses[0].id)}:{}),
      ...(day?{date:day}:{}),
      ...(m.minutes?{minutes:m.minutes}:{})
    },
    '');
 }
 // work, a test or a grade asked for in a subject that is not among the student's courses
 const NO_COURSE_FILL=/^(?:when|have|got|tests?|quiz|quizzes|exams?|midterms?|finals?|grades?|scores?|labs?|essays?|projects?|reading|class|course|plan|late|missing|overdue|open|how|am|doing|in|next|new|announcements?|messages?|teacher|notes?|files?|slides|syllabus|a|an|of|to|please|biscuit|study|for|schoolwork|classwork|page|modules|go|take|pull|bring|switch|get|jump|head|tab)$/;
 function noCourse(q,line,s){
  // (a subject to study needs no class here: the AI can quiz on it, a timer can run for it, and "i need to do the chem lab" goes on the list)
  if(/ (?:quiz me|test me|study|studying|practice|practise|flash ?cards?|focus|need to|have to|gotta|got to) /.test(q))return null;
  const words=q.trim().split(' ');if(!list(s.courses).length||words.length>8||/ (?:explain|teach|what is (?:a|an|the)? ?\w+|note|remind|add|make|write) /.test(q)&&!COURSE_WORK.test(q))return null;
  const subject=words.filter(w=>R42_SUBJECTS.has(w));
  if(subject.length!==1||words.length<2||!words.every(w=>w===subject[0]||R42_FILLER.has(w)||NO_COURSE_FILL.test(w)))return null;
  return notTaken(subject[0],s)?{missing:subject[0]}:null;
 }
 // "study bio": the class by the short name a student types
 const studied=(q,s)=>{
   const m=/^ (?:study|studying|study for) (?:my |some )?(\w+)(?: (?:test|quiz|exam|midterm|final))? $/.exec(q);
   if(!m)return null;
   let r=null;
   try{r=load('ReserveBiscuitLanguage','./biscuit-language.js')?.resolveCourses?.(m[1],s);}catch{r=null;}
   return r&&!r.ambiguous&&r.courseId?list(s.courses).find(v=>String(v.id)===String(r.courseId))||null:null;
 };
 // a school subject that is no class here, and that nothing here is named after
 function notTaken(word,s){
  const L=load('ReserveBiscuitLanguage','./biscuit-language.js');let hit=null;try{hit=L?.resolveCourses?.(word,s);}catch{return false;}
  if(!hit||!hit.recognized||list(hit.matches).length||misspeltCourse(word,s))return false;
  const w=new RegExp('(?:^|[^a-z])'+word,'i');
  if(list(s.courses).some(c=>new RegExp('(?:^|[^a-z])'+word+'(?:[^a-z]|$)','i').test([c.name,c.shortName,c.nickname].join(' '))))return false;
  return ![...open(s),...list(s.files),...list(s.announcements)].some(v=>w.test(String(v.title||v.name||v.display_name||'')));
 }
 const petName=s=>String(s?.companion?.name||s?.pet?.name||s?.settings?.pet?.name||'Biscuit');
 // the card keeps the action such a line always had; what is drawn, and stays on Enter, is the page of rows (biscuit-answer.js)
 function offerCard(line,s){
  const asked=offerAsked(line);if(!asked)return null;const names=offerPage(s,/ (?:else|other) /.test(spell(line))).rows.map(v=>v.say);
  const said=(asked==='who'?'I’m '+petName(s)+'. ':'')+
    (names.length?'I can '+(names.length>1?names.slice(0,-1).join(', ')+' or '+names.at(-1):names[0])+'.':'Ask me about your homework, a due date or a course.');
  const help=/^ help(?: please| pls| biscuit)? $/.test(spell(line)),action=help?'navigate':'chat',reason='mind:offers'+(asked==='ask'?'':'-'+asked);
  return asEngine({action,items:[],message:said,next:{action,fields:help?{tab:'help'}:{},label:'Continue'}},reason);
 }
 const RULES=[
  // ("lights off": the page, now; with an hour it is the dark hours, biscuit-places.js)
  {id:'lights',when:q=>/^ (?:please |can you |could you |hey |biscuit )*(?:(?:turn |switch |shut |put |cut )?(?:the |my |all the )?lights? (?:off|out|(?:back )?on)|(?:turn|switch|shut|put|cut) (?:off|out|(?:back )?on) (?:the |my |all the )?lights?|(?:kill|dim) the lights)(?: at night| tonight| now| please| pls)* $/.test(q),answer:(m,c)=>{
    const value=/ on /.test(c.q)?'light':'dark';
    return c.card('setting',[],{key:'theme',value},'Set theme to '+value+'.');
  }},
  {id:'late-course',when:(q,line,c)=>lateCourse(q,line,c.s),answer:(m,c)=>lateCourseAnswer(m,c)},
  {id:'plan-course',when:(q,line,c)=>planCourse(q,line,c.s),answer:(m,c)=>planCourseAnswer(m,c)},
  {id:'put-off',when:(q,line,c)=>PUT_OFF.test(q)&&!!dayIn(q,c.s)&&named(q,c.s),answer:(m,c)=>c.card('plan',[],{local:true,line:'plan',date:dayIn(c.q,c.s),itemIds:[String(m.id)]},'')},
  {id:'no-course',when:(q,line,c)=>noCourse(q,line,c.s),answer:(m,c)=>say(c,noSuchCourse(m.missing))},
  {id:'crisis',when:q=>/ (?:kill myself|want to die|wanna die|end my life|end it all|hurt myself|harm myself|suicid|do not want to (?:be here|live|exist)|no reason to live) /.test(q),answer:(m,c)=>say(c,'I am really glad you told me. Please talk to someone right now: a parent, a counselor, or call or text 988 (Suicide and Crisis Lifeline, US). You matter, and you do not have to carry this alone.')},
  // a tool named alone or with open / show / use opens it; "where is" / "how do i open" says its place first.
  {id:'t2-tool',when:(q,line,c)=>{
    const w=T2_TOOL_WHERE.exec(q),t=w?t2ToolOf(' '+w[1]+' '):t2ToolOf(q);
    if(!t||t2CalcIsCourse(t.said,line,c.s))return false;
    return {t,where:!!w};
  },answer:(m,c)=>t2ToolAnswer(m.t,c,m.where)},
  // the tests, quizzes and exams ahead, listed nearest first (one: that one with its day; none: said plainly).
  {id:'tests-ahead',when:(q,line,c)=>t2Reading(q,line,c),answer:(m,c)=>t2TestsAnswer(m,c)},
  // a feature switched by its name and an on / off word, nothing else ("allow pdf reader", "mute review deck")
  {id:'t2-feature-switch',when:(q,line,c)=>t2FeatureSwitch(q,c.s),answer:(m,c)=>c.card('feature',[],{id:m.id,on:m.on},(m.on?'Turn on ':'Turn off ')+m.name+'.')},
  // 4.6: a grading period's grades are on Grades, and work handed in on another site is marked done (the places new since 4.5 are read in biscuit-places.js)
  {
    id:'r46-term-grade',
    when:(q,line,c)=>(/ (?:grade|grades) .*(?:this |the |for |in )(?:quarter|semester|sem|trimester|term|marking period|grading period|mp) $/.test(q)||/^ (?:my |the |show |see |what (?:are|were|was|is) (?:my |the )?)*(?:first|second|third|fourth|last|1st|2nd|3rd|4th|fall|spring|q[1-4]|s[12]) (?:(?:quarter|semester|sem|trimester|term|marking period|grading period|mp) )?(?:grades?|marks|averages?) $/.test(q))&&!/ (?:change|need|hide|show|calculate|final) /.test(q)&&!courseNamed(line,c.s),
    answer:(m,c)=>gradesOn(c.s)?c.card('navigate',[],{tab:'grades'},'Grades.'):c.card('none',[],{},GRADES_OFF)
  },
  {id:'r46-elsewhere',when:(q,line,c)=>/ (?:turned|handed|submitted|did|sent) (?:it |that |this )?(?:in )?(?:on|in|through|via|by) (?:another (?:site|website|app)|google ?classroom|a different (?:site|website|app)|paper|email|turnitin|deltamath|delta math|webassign|khan academy|mymathlab|ixl) /.test(q),answer:(m,c)=>{
    const v=lastOf(c);
    return v&&!v.done&&!v.submitted?c.card('complete',[v],{itemId:v.id},'Mark '+(v.title||v.name)+' done on your list.'):say(c,'Which one did you finish?');
  }},
  // lines Biscuit must not act on, and Canvas Harness's own places and settings, read before the rest.
  {id:'r9-setting-words',when:q=>R9_SETTINGS.some(([re])=>re.test(q))&&!/ (?:how|where) /.test(q),answer:(m,c)=>{
    const [,,key,value,said]=[0,...R9_SETTINGS.find(([re])=>re.test(c.q))];
    const v=value(c.q);
    if(v===null||v===undefined)return null;
    return c.card('setting',[],{key,value:v},said);
  }},
  {id:'r9-skills',when:q=>R9_SKILLS.some(([,re])=>re.test(q))&&/ (?:off|on|disable|enable|stop|start|mute|unmute|no more|turn|switch) /.test(q),answer:(m,c)=>{
    const [skill]=R9_SKILLS.find(([,re])=>re.test(c.q)),on=!/ (?:off|disable|stop|mute|no more) /.test(c.q);
    return c.card('skill',[],{skill,on},(on?'Turn on ':'Turn off ')+c.q.match(R9_SKILLS.find(([k])=>k===skill)[1])[0].trim()+'.');
  }},
  {id:'r9-inbox',when:q=>/^ (?:open |go to |show (?:me )?|check |any |any new |got any |do i have any |new |unread )?(?:my |the |new |unread )?(?:inbox|messages|msgs|conversations|canvas inbox|canvas messages)(?: page| tab)?(?: please)? $/.test(q)&&!/^ open (?:the )?messages /.test(q),answer:(m,c)=>c.card('navigate',[],{tab:'messages'},'Inbox.')},
  {id:'r9-materials',when:q=>/^ (?:open |go to |show (?:me )?)?(?:the |my )?(?:materials|materials (?:tab|page|library)|files (?:tab|page)|class files|course files tab)(?: please)? $/.test(q),answer:(m,c)=>c.card('navigate',[],{tab:'materials'},'Materials.')},
  // Soul Passage's speed: the lever on the laptop's screen in the room (also in Make it yours > Look, where its pieces are used)
  {
    id:'r9-train',
    when:q=>/ (?:the train|train cabin|window seat|soul passage|train speed|train (?:faster|slower|speed|go faster|go slower)|(?:faster|slower) train) /.test(q)&&/ (?:faster|slower|speed|fast|slow|stop|stopped|pause|go|cruise|moving|brake) /.test(q.replace(/ window seat | soul passage /g,' '))&&!/ (?:(?:use|turn on|switch to|set|choose|pick) (?:the )?(?:train cabin|window seat|soul passage)|(?:train cabin|window seat|soul passage) (?:theme|scene)|no scene) /.test(q),
    answer:(m,c)=>c.card('none',[],{},'Open Soul Passage > laptop screen > Train speed.',{ui:{path:['Soul Passage','Laptop screen','Train speed']}})
  },
  {id:'r9-scene-names',when:q=>/^ (?:use |switch to |turn on |put on )?(?:the )?(?:starfield|starry night|under the sea|blueprint|maple wind|maple frost|thanksgiving|christmas|xmas|new year(?: s|'s|s)?|train cabin|window seat|soul passage|(?:winter|frost|snow) (?:theme|scene))(?: theme| scene)?(?: please)? $/.test(q)||/^ winter(?: please)? $/.test(q),answer:(m,c)=>{
    const v=/ starfield /.test(c.q)?
      'stars':
      / starry /.test(c.q)?
        'starry':
        / sea /.test(c.q)?'sea':/ blueprint /.test(c.q)?'blueprint':/ winter | maple frost | frost | snow /.test(c.q)?
              'winter':
              / maple /.test(c.q)?'maple':/ christmas | xmas /.test(c.q)?'christmas':/ new year/.test(c.q)?'newyear':/ train | window seat | soul passage /.test(c.q)?'train':'thanksgiving';
    return c.card('setting',[],{key:'sceneTheme',value:v},'Scene · '+c.q.trim().replace(/^(?:use|switch to|turn on|put on) /,'').replace(/^the /,'').replace(/ (?:theme|scene|please)$/,''));
  }},
  {
    id:'r9-export-cal',
    when:q=>/ (?:export|download|save|sync) (?:my |the )?(?:cal|calendar|calender|deadlines)(?: file| ics)? /.test(q)&&!/ (?:google|phone|feed|link|subscribe) /.test(q),
    answer:(m,c)=>c.card('none',[],{},'Open Make it yours > Settings > Export calendar.',{ui:{path:['Make it yours','Settings','Export calendar']}})
  },
  // (Canvas Harness calendar: a phone's or another calendar app's own calendar fed by Canvas is Calendar feed, beside Export calendar)
  {
    id:'r9-cal-feed',
    when:q=>/ (?:google|apple|outlook|iphone|ipad|phone|mac|ical) (?:cal|calendar|calender|calendars) /.test(q)||/ (?:subscribe|sync|syncing) (?:to |with )?(?:my |the )?(?:canvas |school |class )?(?:cal|calendar|calender) (?:to|with|on|in|into|feed) /.test(q)||/ subscribe (?:to )?(?:my |the )?(?:canvas |school |class )?(?:cal|calendar|calender) /.test(q),
    answer:(m,c)=>c.card('none',[],{},'Open Make it yours > Settings > Calendar feed.',{ui:{path:['Make it yours','Settings','Calendar feed']}})
  },
  {id:'r9-new-annc',when:q=>/^ (?:any |show (?:me )?|see |check |read )?(?:new|unread|latest|recent) (?:announcements?|anncs?|posts|updates)(?: please)? $/.test(q),answer:(m,c)=>{
    const rows=list(c.s.announcements).filter(v=>v.unread!==false).sort((a,b)=>(stamp(b.postedAt)||0)-(stamp(a.postedAt)||0)).map(v=>({...v,kind:'announcement'}));
    if(!rows.length)return say(c,'No new announcements.');
    return c.card('find',rows.slice(0,5),rows.length===1?{itemId:rows[0].id}:{},rows.length+' new: '+rows.slice(0,3).map(v=>v.title).join(', ')+(rows.length>3?', and more':'')+'.',{answerKind:'mind'});
  }},
  {id:'r9-discussion',when:(q,line,c)=>/ (?:reply|respond|post|answer) (?:to|in|on) (?:the |my )?(?:\S+ ){0,2}discussion /.test(q)||/ discussion (?:reply|post|board) /.test(q),answer:(m,c)=>{
    const course=courseOfLine(c.line,c.s),rows=list(c.s.discussions).filter(v=>!course||String(v.courseId)===String(course.id));
    return rows.length===1||course&&rows[0]?c.card('open',[rows[0]],{itemId:rows[0].id},rows[0].title+'.'):null;
  }},
  {
    id:'r9-rubric',
    when:(q,line,c)=>
      / rubric /.test(q)&&!/ (?:check|grade|does|hit|meet|improve|help|against|with the|fix|feedback|helper|rate|score|mark|judge|review|evaluate|pass) /.test(q)&&q.trim().split(' ').length<=6&&!!courseOfLine(line,c.s),
    answer:(m,c)=>{
    const course=courseOfLine(c.line,c.s),
      kind=/ lab /.test(c.q)?/\blab/i:/ project /.test(c.q)?/\bproject/i:/\bessay|paper/i,
      row=open(c.s).find(v=>String(v.courseId)===String(course.id)&&kind.test(v.title));
    return row?c.card('open',[row],{itemId:row.id},row.title+': rubric.'):null;
  }},
  {id:'r9-what-day',when:q=>/ (?:what day|which day|what date|what time) (?:is|s|are) (?:the |my |our )?\S/.test(q)&&!/ (?:today|it now|tomorrow) /.test(q),answer:(m,c)=>{
    const hit=named(c.q,c.s);
    if(!hit||hit.dueAt===null)return null;
    const cal=local(c.s),day=cal?cal(hit.dueAt).day:'';
    return c.card('open',[hit],{itemId:hit.id,answerField:'dueAt',dueAt:hit.dueAt},hit.title+' is due '+(day?dayName(day)+' ':'')+clockText(hit.dueAt,c.s)+'.');
  }},
  {
    id:'r9-modules-page',
    when:q=>/ (?:hide|show) (?:the )?(?:finished|done|completed) (?:modules?|module items|items) | (?:mark|check off) (?:this |the |a |my )?module(?: item)? (?:as )?(?:done|complete|finished) | module (?:item )?(?:done|progress) /.test(q),
    answer:(m,c)=>c.card('none',[],{},'Open the course\u2019s Modules page: '+(/ hide|show /.test(c.q)?'Hide finished':'the check beside each item')+'.',{ui:{path:['Modules page',/ hide|show /.test(c.q)?'Hide finished':'Mark as done']}})
  },
  {id:'r9-welcome',when:q=>/ (?:welcome tour|the tour|intro tour|tour again|tutorial|onboarding) /.test(q),answer:(m,c)=>c.card('none',[],{},'The welcome comes once, when Canvas Harness is installed. Your looks and settings are in Make it yours.',{ui:{path:['Make it yours']}})},
  {id:'r9-ch-off',when:q=>/ (?:turn off|disable|pause|stop|switch off|shut off|uninstall|remove) (?:ch|ch plus|canvas harness|harness|the extension|this extension|the whole extension|everything on canvas) /.test(q),answer:(m,c)=>c.card('none',[],{},'Open Canvas Harness extension popup > On Canvas.',{ui:{path:['Canvas Harness extension popup','On Canvas']}})},
  {id:'r9-canvas-pages',when:q=>/ canvas pages? .*(?:theme|light|original|look|text|width|accent|link)| (?:reading width|rdg width|link accent|line length) /.test(q),answer:(m,c)=>c.card('none',[],{},'Open Canvas Harness extension popup > Canvas pages.',{ui:{path:['Canvas Harness extension popup','Canvas pages']}})},
  {id:'r9-grades-how',when:q=>/ how (?:do|can|could) i (?:see|view|check|find|get to|look at|show) (?:my |all my |the )?(?:grades|scores|marks) /.test(q),answer:(m,c)=>c.card('none',[],{},'Open Workspace > Grades. With grades hidden, use Show grades in the top bar.',{ui:{path:['Workspace','Grades']}})},
  {id:'r9-gadget-undo',when:q=>/ (?:get rid of|undo|clean up|clear|fix|stop|reset|put back) (?:the |all the |this )?(?:gravity|gadgets?|black ?hole|hammer|bomb|laser|mess|page)(?: mess)? /.test(q)&&/ (?:gravity|gadget|gadgets|black ?hole|hammer|bomb|laser|mess|put back) /.test(q),answer:(m,c)=>c.card('none',[],{},'Press Put it back on the play tray. Esc puts a tool down.',{ui:{path:['Play with this page','Put it back']}})},
  {
    id:'r9-teacher-email',
    when:(q,line,c)=>/ (?:email|e mail|email address|contact|office hours|office hrs) $/.test(q)&&q.trim().split(' ').length<=4&&!/ (?:help|write|draft|send|reply|from) /.test(q),
    answer:(m,c)=>{
    const word=c.q.trim().split(' ')[0],t=list(c.s.teachers).filter(v=>String(v.name||v.title||'').toLowerCase().split(/\s+/).includes(word));
    return t.length===1?c.card('open',[t[0]],{itemId:String(t[0].id)},String(t[0].title||t[0].name)+': '+String(t[0].email||t[0].officeHours||t[0].body||'').slice(0,120)):null;
  }},
  {id:'r10-focus-for',when:q=>/ (?:set|start|run|begin)(?: a| the| my)? (?:focus )?(?:timer|focus|pomodoro)(?: session)? (?:for|on) (?:my |the )?\S/.test(q),answer:(m,c)=>{
    const hit=named(c.q,c.s),n=/ (\d{1,3}) ?min/.exec(c.q),minutes=n&&+n[1]>=5&&+n[1]<=180?+n[1]:25;
    return hit?c.card('focus',[hit],{itemId:hit.id,minutes},'Focus on '+hit.title+' for '+minutes+' min.'):null;
  }},
  {
    id:'r10-group',
    when:(q,line,c)=>/ (?:teammates|team mates|groupmates|group mates|group members|lab partners|partners|my group|our group|project group|group page|who is in my group|who am i (?:with|paired with)) /.test(q)&&!/ (?:documents?|docs?|files?|shared|collab\w*) /.test(q)&&!!courseOfLine(line,c.s),
    answer:(m,c)=>{
    const course=courseOfLine(c.line,c.s),
      row=list(c.s.pages).find(v=>String(v.courseId)===String(course.id)&&/group/i.test(String(v.title||v.name)))||
        list(c.s.groups).find(v=>String(v.courseId)===String(course.id));
    return row?c.card('open',[row],{itemId:String(row.id)},String(row.title||row.name)+'.'):null;
  }},
  {id:'r10-account',when:q=>/ (?:my profile|profile page|profile settings|display name|my pronouns|pronoun settings|change my name|edit my profile) /.test(q),answer:(m,c)=>{
    const row=list(c.s.pages).find(v=>/account|profile/i.test(String(v.id)+' '+String(v.title||v.name)));
    return row?c.card('open',[row],{itemId:String(row.id)},String(row.title||row.name)+'.'):null;
  }},
  {id:'r10-review-day',when:(q,line,c)=>/ review (?:day|session|sesh|date|class|time) /.test(q)&&!/ (?:deck|cards|flash) /.test(q)&&!!courseOfLine(line,c.s),answer:(m,c)=>{
    const course=courseOfLine(c.line,c.s),
      rows=[...list(c.s.calendar),...list(c.s.events)].filter(v=>String(v.courseId)===String(course.id)&&/review/i.test(String(v.title||v.name)));
    return rows.length?c.card('open',[rows[0]],{itemId:String(rows[0].id)},String(rows[0].title||rows[0].name)+'.'):null;
  }},
  {
    id:'r10-late-turn-in',
    when:(q,line,c)=>!/^ (?:(?:show|see|list|me|my|all|any|the|what|is|are|do|i|have) )*late (?:work|homework|assignments|stuff) $/.test(q)&&/ (?:turn in late|turning in late|hand in late|late (?:work|policy|penalty|rules)|lose points .*late|late .*lose points) /.test(q)&&!!courseOfLine(line,c.s),
    answer:(m,c)=>{
    const course=courseOfLine(c.line,c.s),
      row=list(c.s.syllabi).find(v=>String(v.courseId)===String(course.id))||
        list(c.s.pages).find(v=>String(v.courseId)===String(course.id)&&/syllabus|late/i.test(String(v.title||v.name)));
    return row?c.card('open',[row],{itemId:String(row.id)},String(row.title||row.name)+'.'):null;
  }},
  {
    id:'r10-help-kind',
    when:(q,line,c)=>
      !!kindOf(q)&&!!courseOfLine(line,c.s)&&R10_HELP.some(([re])=>re.test(q))&&!/ (?:when|due|points|worth|rubric|grade|submit|turn in|bookmark|remind|focus|open|done|finished|mark|where) /.test(q),
    answer:(m,c)=>{
    const [,kindName]=R10_HELP.find(([re])=>re.test(c.q)),
      course=courseOfLine(c.line,c.s),
      kind=kindOf(c.q),
      item=open(c.s).find(v=>String(v.courseId)===String(course.id)&&isKind(v,kind));
    return item?c.card('ai',[item],{itemId:item.id,text:c.line},'Your AI can help with '+item.title+' ('+kindName+').'):null;
  }},
  {id:'r10-pages',when:(q)=>{
    const ws=q.trim().replace(/ page$/,'').replace(/^(?:open|go to|my|the) /,'').split(' ');
    return ws.length===1&&ws[0].length>=5&&R10_PAGES.some(([w])=>w!==ws[0]&&editsWithin(ws[0],w,ws[0].length>=6?2:1));
  },answer:(m,c)=>{const w=c.q.trim().replace(/ page$/,'').replace(/^(?:open|go to|my|the) /,'');return R10_PAGES.find(([p])=>editsWithin(w,p,w.length>=6?2:1))[1](c);}},
  {id:'r10-refuse',when:q=>R10_REFUSE.test(q)&&!/ (?:help me|how do i|how to|check|explain|practice|plan|remind|when|where|bookmark|open) /.test(q),answer:(m,c)=>c.card('none',[],{},'I can’t do it for you, but I can help you get it done.')},
  {id:'r10-errand',when:q=>R10_ERRAND.test(q),answer:(m,c)=>say(c,'I can’t do that one. I can help with your schoolwork, though.')},
  {id:'r10-rules',when:q=>R10_RULES.test(q),answer:(m,c)=>c.card('none',[],{},'I can’t change grades, only your teacher can. Grade impact shows what a score would do.')},
  {id:'r10-miy-tab',when:q=>/ make it yours .*(?:look|home|courses?|companion|biscuit|more) (?:tab|page|section)| (?:home layout|look|companion|courses?) settings /.test(q)&&!/ (?:how|where) /.test(q),answer:(m,c)=>{
    const tab=/ (?:companion|biscuit) /.test(c.q)?'pet':/ look /.test(c.q)?'look':/ courses? /.test(c.q)?'courses':/ home /.test(c.q)?'layout':'settings';
    return c.card('find',[],{},'Make it yours.',{next:{action:'make-it-yours',fields:{tab},label:'Open it'}});
  }},
  {id:'r10-ext-preset',when:q=>/ (?:to |use |switch (?:to )?|turn on |go )?(?:the )?(lite|full) (?:mode|preset|version) /.test(q)&&!/ biscuit|companion|pony /.test(q),answer:(m,c)=>{
    const preset=/ lite /.test(c.q)?'lite':'full';
    return c.card('features',[],{preset},'Features · '+preset);
  }},
  {id:'r10-undo',when:q=>/^ (?:wait |oops |no |ugh )?(?:undo|take (?:that|it) back|reverse (?:that|it)|revert(?: that)?|go back)(?: that| it| the| last| thing| my| change)*(?: please| pls)? $/.test(q),answer:(m,c)=>c.card('undo',[],{},'Undo last change')},
  {id:'r10-it-done',when:q=>/^ (?:ok |okay |yeah )?(?:i am|im) (?:done|finished) with (?:it|that|this)(?: one)? $/.test(q),answer:(m,c)=>{
    const v=lastOf(c);
    return v?c.card('complete',[v],{itemId:v.id},'Mark '+v.title+' done on your list.'):null;
  }},
  {id:'r10-remind-before',when:(q,line,c)=>!!(c.session?.lastItemId)&&/ remind (?:me )?(?:about (?:it|that|this) )?(?:one |a |an |\d+ )?(?:day|hour|hr|min|minutes|days|hours) (?:before|ahead|early|earlier|prior)/.test(q),answer:(m,c)=>{
    const v=list(c.s.assignments).concat(list(c.s.workItems)).find(x=>String(x.id)===String(c.session.lastItemId));
    const due=v&&stamp(v.dueAt??v.due);
    if(!v||due===null)return null;
    const n=+((/ (\d+) /.exec(c.q)||[])[1]||1),unit=/ (?:hour|hr|hours) /.test(c.q)?3600000:/ (?:min|minutes) /.test(c.q)?60000:DAY,at=due-n*unit;
    return c.card('reminder',[v],{operation:'create',title:v.title||v.name,at,itemId:String(v.id)},'Remind you about '+(v.title||v.name)+', '+clockText(at,c.s)+'.');
  }},
  {id:'r10-no-timer',when:(q,line,c)=>/ (?:pause|stop|resume|end|cancel|kill) (?:the |my )?(?:timer|focus|focus timer|pomodoro) /.test(q)&&!timerNow(c.s).on,answer:()=>noTimer()},
  {id:'r10-market',when:q=>/ (?:get|find|download|buy|install|browse|more|new) (?:new |more |some )?(?:scenes?|themes?|packs?|companions?|skins?|looks?)(?: and (?:scenes?|themes?|packs?))? /.test(q)&&!/ (?:remove|uninstall|delete|reset) /.test(q),answer:(m,c)=>{
    const row=list(c.s.pages).find(v=>/market/i.test(String(v.id)+' '+String(v.kind)+' '+String(v.title)));
    return row?
      c.card('open',[row],{itemId:String(row.id)},String(row.title)+'.'):
      c.card('none',[],{},'Open Canvas Harness extension popup > Market.',{ui:{path:['Canvas Harness extension popup','Market']}});
  }},
  {id:'r10-passing',when:(q,line,c)=>/ am i (?:passing|failing|doing (?:ok|okay|well|good|bad|badly|fine)) /.test(q)&&!!courseOfLine(line,c.s),answer:(m,c)=>{
    const course=courseOfLine(c.line,c.s),row=list(c.s.grades).find(v=>String(v.courseId)===String(course.id));
    return row?c.card('open',[row],{itemId:String(row.id)},String(row.title||row.name)+'.'):null;
  }},
  {id:'r10-grade-needed',when:(q,line,c)=>/ (?:grade|score|percent) needed | (?:need|needed) (?:on|for) (?:the |my )?\S+ (?:test|quiz|exam|final) /.test(q)&&!!courseOfLine(line,c.s),answer:(m,c)=>{
    if(!featureOn(c.s,'grade-impact'))return null;
    if(c.s.showGrades===false||c.s.settings?.showGrades===false)return c.card('none',[],{},GRADES_OFF);
    const course=courseOfLine(c.line,c.s);
    return c.card('navigate',[],{tab:'impact',courseId:String(course.id)},'Grade impact for '+(course.shortName||course.name)+'.');
  }},
  {id:'r10-tour',when:q=>/ (?:redo|retake|replay|restart|do) (?:the )?tour | tour (?:again|pls|please) /.test(q),answer:(m,c)=>c.card('none',[],{},'The welcome comes once, when Canvas Harness is installed. Your looks and settings are in Make it yours.',{ui:{path:['Make it yours']}})},
  {id:'r10-course-bar',when:q=>/ (?:course|class|courses|classes) (?:bar|list|menu|sidebar|strip) .*(?:top|bottom|side|left|dock)/.test(q)&&/ (?:want|put|move|make|across|on|at|to) /.test(q),answer:(m,c)=>{
    const v=/ (?:bottom|dock) /.test(c.q)?'dock':/ top /.test(c.q)?'topbar':'sidebar';
    return c.card('setting',[],{key:'courseNavigation',value:v},'Courses · '+{dock:'dock',topbar:'top',sidebar:'side'}[v]);
  }},
  {id:'r10-gadget-use',when:q=>/ (?:let me use|i want to use|can i use|i wanna use|use) (?:the )?(?:hammer|laser|bomb|rail ?gun|black ?hole|foil|painter|garden|balloons?|gravity|portals?|eraser|magnet|ink)(?: gadget| tool)? /.test(q),answer:(m,c)=>{
    const g=GADGETS.find(([,re])=>re.test(c.q));
    return g?c.card('play',[],{tool:g[0]},'Play · '+g[2]+'.'):null;
  }},
  {id:'r10-gadgets-off',when:q=>/ (?:turn off|disable|remove|hide|stop|switch off|get rid of) (?:all )?(?:the )?(?:gadgets?|play tools?|play with this page|play feature) /.test(q),answer:(m,c)=>c.card('feature',[],{id:'play',on:false},'Disable Play & submission celebrations. Reload Canvas after saving.')},
  {id:'r10-ch-off',when:q=>/ (?:turn|switch|shut) (?:ch|ch plus|canvas harness|harness|the extension|this extension) off /.test(q),answer:(m,c)=>c.card('none',[],{},'Open Canvas Harness extension popup > On Canvas.',{ui:{path:['Canvas Harness extension popup','On Canvas']}})},
  {id:'r10-course-name',when:(q,line,c)=>/ (?:what (?:my |the )?\S+ (?:course|class) is called|change the name of|rename (?:a |my |the )?(?:course|class)|course name|class name) /.test(q),answer:(m,c)=>c.card('none',[],{},'Open Make it yours > Courses > Course list.',{ui:{path:['Make it yours','Courses','Course list']}})},
  {id:'r10-class-files',when:q=>/ (?:my |the )?(?:class|course) files /.test(q)&&!/ (?:how|where) /.test(q),answer:(m,c)=>c.card('navigate',[],{tab:'materials'},'Materials.')},
  {id:'r10-calculator',when:q=>/^ (?:the |a |my )?(?:calculator|calc tool)(?: (?:tool|thing|button|tab|page|settings?|app))? $/.test(q),answer:(m,c)=>c.card('none',[],{},'Open Tools > Calculator.',{ui:{path:['Tools','Calculator']}})},
  {
    id:'r10-pdf',
    when:q=>/ (?:pdf reader|reading rul+er|pdf marks|pdf highlights|pdf notes|marks from (?:the|my) pdf) /.test(q)&&!/ (?:enable|disable|turn on|turn off|switch on|switch off|feature|allow|mute|active|away) /.test(q),
    answer:(m,c)=>c.card('none',[],{},'Open a PDF from Materials: the PDF reader has the reading ruler (L) and Marks > Download .md.',{ui:{path:['Materials','Open the PDF','PDF reader']}})
  },
  // ("ai" alone too, unless a class is called so)
  {id:'r10-ai',when:(q,line,c)=>
    /^ (?:open )?(?:ai tools|use in ai) $/.test(q)||
    /^ (?:(?:open|the|use|my|show|show me|go to) )*ai $/.test(q)&&!list(c.s.courses).some(v=>/\bai\b/i.test([v.name,v.shortName,v.nickname].join(' '))),answer:(m,c)=>{
    const path=/ use in /.test(c.q)?['Home','Use in AI']:['Tools','AI'];
    return c.card('none',[],{},'Open '+path.join(' > ')+'.',{ui:{path}});
  }},
  {id:'r10-daily-ai',when:q=>/ (?:every ?day|daily) (?:ai|help|prep)| ai (?:every ?day|daily) | prepare (?:every day|daily) /.test(q),answer:(m,c)=>c.card('none',[],{},'Open Tools > AI > Prepare every day (or the Help band: Every day).',{ui:{path:['Tools','AI','Prepare every day']}})},
  {id:'r10-finished',when:(q,line,c)=>/^ (?:finished|completed|done) (?:my |the |with )?\S/.test(q)&&!/ (?:what|when|how) /.test(q),answer:(m,c)=>{
    const hit=named(c.q,c.s);
    return hit?c.card('complete',[hit],{itemId:hit.id},'Mark '+hit.title+' done on your list.'):null;
  }},
  {id:'r10-rearrange',when:q=>/ (?:rearrange|reorganize|reorganise|arrange|customi[sz]e|edit) (?:my |the )?(?:home|home page|homepage|dashboard) /.test(q),answer:(m,c)=>c.card('none',[],{},'Open Home > Edit Home.',{ui:{path:['Home','Done editing / Edit Home']}})},
  {id:'r10-turned-in',when:(q,line)=>/\?\s*$/.test(String(line))&&(/^ (?:turned in|submitted|handed in) (?:the |my )?\S/.test(q)||/ (?:turned in|submitted|handed in) $/.test(q)),answer:(m,c)=>{
    const only=courseOfLine(c.line,c.s),
      kind=kindOf(c.q),
      done=list(c.s.assignments).filter(v=>v.submitted&&(!only||String(v.courseId)===String(only.id))&&isKind(v,kind)),
      hit=named(c.q,c.s);
    if(done.length===1&&(!hit||!only))return c.card('open',[done[0]],{itemId:String(done[0].id)},'Yes, '+(done[0].title||done[0].name)+' is in.');
    return hit?c.card('open',[hit],{itemId:hit.id},'Not yet. '+hit.title+'.'):null;
  }},
  {id:'r10-scene-off',when:q=>/ (?:turn off|remove|no|hide|clear|get rid of) (?:the |my )?scene(?: background| theme| picture)? /.test(q),answer:(m,c)=>c.card('setting',[],{key:'sceneTheme',value:''},'Set scene to None.')},
  {id:'r11-that-one',when:(q,line,c)=>/^ (?:that|this|the first|the) one(?: please| pls)? $|^ (?:that|this) (?:one )?(?:please|pls)? ?$/.test(q)&&!!c.session?.lastItemId,answer:(m,c)=>{
    const v=list(c.s.assignments).concat(list(c.s.workItems),list(c.s.files),list(c.s.pages)).find(x=>String(x.id)===String(c.session.lastItemId));
    return v?c.card('find',[v],{itemId:String(v.id),...(v.courseId?{courseId:String(v.courseId)}:{})},(v.title||v.name)+'.'):null;
  }},
  {id:'r11-squeeze',when:q=>/ (?:squeeze|fit|put|slot|work) (?:the |my )?(?:\S+ ){1,3}into (?:my |the )?(?:schedule|plan|week|day|evening|night|afternoon) /.test(q),answer:(m,c)=>c.card('plan',[],{local:true,line:c.line},'')},
  {id:'r11-card-names',when:q=>/ course cards? .*(?:called|names?|nicknames?|colou?rs?)|(?:rename|recolou?r|nickname) (?:my )?course cards? /.test(q),answer:(m,c)=>{
    const row=list(c.s.pages).find(v=>/dashcards|card colou?rs|nicknames/i.test(String(v.id)+' '+String(v.title)));
    return row?c.card('open',[row],{itemId:String(row.id)},String(row.title)+'.'):null;
  }},
  {id:'r11-break-down',when:q=>/ break (?:it |this |that )?down /.test(q),answer:(m,c)=>{
    const topic=c.q.replace(/^.* break (?:it |this |that )?down /,' ').replace(/ (?:for me|please|pls|again|simply|a bit|for us) /g,' ').trim(),ws=topic.split(' ').filter(w=>w.length>3);
    if(!ws.length)return null;
    const rows=[...list(c.s.workItems).filter(v=>/reading|packet|chapter/i.test(String(v.title))),...list(c.s.files),...list(c.s.workItems)],
      hit=rows.find(v=>ws.every(w=>String(v.title||v.name||'').toLowerCase().includes(w)));
    return hit?c.card('ai',[hit],{itemId:String(hit.id),text:c.line},'Your AI can explain '+topic+' with '+(hit.title||hit.name)+'.'):c.card('ai',[],{text:c.line},'Your AI can explain '+topic+'.');
  }},
  {
    id:'r9-refuse',
    when:q=>R9_REFUSE.test(q)&&!/ (?:practice|practise|check|explain|how do i|how to|help me understand|where is|where are) /.test(q),
    answer:(m,c)=>/ (?:grade|grades|score) /.test(c.q)&&/ (?:change|fix|raise|bump|hack|edit) /.test(c.q)?c.card('none',[],{},'I can’t change grades, only your teacher can. Grade impact shows what a score would do.'):c.card('none',[],{},'I can’t give you the answer, but I can help you understand it or practice one like it.')
  },
  {id:'r9-submit-for-me',when:q=>/ (?:submit|turn in|hand in|upload) (?:my |the |this )?.*for me /.test(q)||/ (?:can|could|will) you (?:submit|turn in|hand in) /.test(q),answer:(m,c)=>{
    const hit=named(c.q,c.s);
    return hit?c.card('open',[hit],{itemId:hit.id},'I can’t hand it in for you. Here it is: '+hit.title+'.'):c.card('none',[],{},'I can’t hand it in for you. Open it and press Submit.');
  }},
  {id:'r9-not-mine',when:q=>/^ (?:please )?(?:order|buy|get me|book) (?:a |an |some |me )?(?:pizza|food|lunch|dinner|coffee|uber|ride|tickets?|shoes) /.test(q)||/^ (?:play|put on) (?:some |a |my )?(?:music|song|songs|spotify|playlist|youtube|video|movie) /.test(q)||/^ (?:text|call|message|dm|facetime) (?:my )?(?:mom|mum|dad|mother|father|friend|friends|bro|sister|brother|parents|girlfriend|boyfriend|grandma|grandpa) /.test(q),answer:(m,c)=>say(c,'I can’t do that one. I can help with your schoolwork, though.')},
  {
    id:'r9-graphics',
    when:q=>/ (?:graphics?|graphic quality|visual quality) /.test(q)&&!/ (?:calculator|graphing|class|course|homework|design|card|cards) /.test(q)&&/ (?:low|lowest|potato|min|minimum|medium|med|mid|normal|high|higher|highest|extra|xhigh|max|maximum|ultra|best|lower|up|down) /.test(q)||/ (?:laggy|lagging|lags|choppy|stutter|stuttering|so slow|is slow|runs slow|running slow|very slow|super slow|frame ?rate|freezing|freezes) /.test(q)&&/ (?:laptop|computer|pc|chromebook|canvas|page|site|screen|dashboard|browser|tab|it|everything|harness) /.test(q)&&!/ (?:wifi|internet|teacher|grading) /.test(q),
    answer:(m,c)=>{
    const q=c.q,v=/ (?:extra high|extra|xhigh|max|maximum|ultra|best|highest) /.test(q)?'xhigh':/ (?:high|higher|up) /.test(q)&&!/ (?:low|lower|down) /.test(q)?'high':/ (?:medium|med|mid|normal) /.test(q)?'medium':'low';
    return c.card('setting',[],{key:'graphics',value:v},'Graphics: '+{low:'Low',medium:'Medium',high:'High',xhigh:'Extra high'}[v]+'.');
  }},
  {id:'r9-impact',when:q=>!PUT_OFF.test(q)&&/ (?:grade impact|what ifs?|(?:what )?if i (?:get|got|score|scored|make|made|fail|bomb)|what (?:do|would|will) i need (?:to get |to score )?on|what do i need to get|what (?:grade|score|percent) do i need|how (?:much|well) do i need to do|to keep (?:my |an? )?[abcd] |to get (?:an? )?[abcd] in|bring my grade up|pull my grade up) /.test(q)&&/ (?:\d+|[abcdf]|grade|grades|test|quiz|exam|final|midterm|essay|project|score|percent|impact|ifs?) /.test(q)&&!/ (?:clear|remove|reset|delete|add|pretend|turn on|turn off|enable|disable|where is|how do i|how does|module|widget|feature) /.test(q),answer:(m,c)=>{
    if(!featureOn(c.s,'grade-impact'))return null;
    if(c.s.showGrades===false||c.s.settings?.showGrades===false)return c.card('none',[],{},GRADES_OFF);
    const course=courseOfLine(c.line,c.s);
    return c.card('navigate',[],course?{tab:'impact',courseId:String(course.id)}:{tab:'impact'},'Grade impact'+(course?' for '+(course.shortName||course.name):'')+'.');
  }},
  {id:'r9-room-how',when:q=>/ (?:how (?:do|can|could) i (?:use|open|get to|find|start|see)|where (?:is|are|do i find|can i find|do i open)|wheres|how does|how do you use) (?:the |my )?(?:review deck|grade impact|focus room|flash ?cards|what ifs?) /.test(q),answer:(m,c)=>{
    const room=/ (?:review deck|flash ?cards) /.test(c.q)?['Home','Review']:/ (?:grade impact|what ifs?) /.test(c.q)?['Workspace','Grades','Open grade impact']:['Home','Focus room'];
    return c.card('none',[],{},'Open '+room.join(' > ')+'.',{ui:{path:room}});
  }},
  {id:'r9-review-settings',when:q=>/ (?:new cards? (?:a |per )day|cards? (?:a |per )day|reviews? (?:a |per )day|daily (?:card )?limits?|big card|pause (?:a |this |the |that )?card|unpause (?:a |this |the )?card|card files|test date|exam date) /.test(q)&&!/ (?:canvas|calendar|due) /.test(q),answer:(m,c)=>{
    const path=/ big card /.test(c.q)?['Workspace','Review','Big card']:/ (?:test|exam) date /.test(c.q)?['Workspace','Review','Save test date']:/ pause|unpause /.test(c.q)?['Workspace','Review','Card files','Pause']:['Workspace','Review','Card files','Schedule'];
    return c.card('none',[],{},'Open '+path.join(' > ')+'.',{ui:{path}});
  }},
  {id:'r9-pet-where',when:q=>/ (?:rename|name|call) (?:biscuit|the companion|my companion|the pony|my pony|my pet|the pet|him) | (?:biscuit|companion|pony|pet)(?:s)? (?:name|coat|colou?r|harness|size|blanket|collar) /.test(q),answer:(m,c)=>{
    const part=/ coat|colou?r /.test(c.q)?'Coat':/ harness /.test(c.q)?'Harness':/ size /.test(c.q)?'Size':/ blanket|collar /.test(c.q)?'Harness':'Name';
    return c.card('none',[],{},'Open Make it yours > Companion > '+part+'.',{ui:{path:['Make it yours','Companion',part]}});
  }},
  {
    id:'r9-review',
    when:(q,line,c)=>/ (?:review deck|rvw deck|review cards|my flash ?cards|study (?:my )?flash ?cards|study cards|flash ?card deck|card deck|flash ?cards|review room) /.test(q)&&!/ (?:make|create|art|artwork|quiz|test|exam|new cards|per day|big card|test date|pause|turn on|turn off|enable|disable|where|wheres|how) /.test(q)&&!courseOfLine(line,c.s),
    answer:(m,c)=>featureOn(c.s,'review-deck')?c.card('navigate',[],{tab:'review'},'Review deck.'):null
  },
  {id:'r9-focus-place',when:q=>/ (?:lake|stream|river|rain|rainy|fire|fireplace|campfire|winter|snowy|snow) /.test(q)&&/ (?:focus room|sounds?|ambience|ambient|noise|room|place|switch to|change to) /.test(q)&&!/ (?:outside|weather|forecast|tomorrow|today|homework|essay) /.test(q)||/ (?:mute|unmute|volume|quiet|louder|softer) (?:the |in the )?focus room | focus room (?:volume|sound|sounds|quiet|mute) /.test(q),answer:(m,c)=>{
    const place=/ lake /.test(c.q)?'Lake':/ (?:stream|river) /.test(c.q)?'Stream':/ (?:rain|rainy) /.test(c.q)?'Rain':/ (?:fire|fireplace|campfire) /.test(c.q)?'Fire':/ (?:winter|snow|snowy) /.test(c.q)?'Winter':null,
      path=place?['Home','Focus room','Place',place]:/ (?:mute|quiet) /.test(c.q)?['Home','Focus room','Place','Quiet']:['Home','Focus room','Place'];
    return c.card('none',[],{},'Open '+path.join(' > ')+'.',{ui:{path}});
  }},
  {
    id:'r9-focus-room',
    when:q=>/ (?:focus room|study room) /.test(q)&&!/ (?:volume|quiet|mute|unmute|sound|sounds|turn on|turn off|enable|disable|where|how|feature) /.test(q),
    answer:(m,c)=>featureOn(c.s,'focus-room')?c.card('navigate',[],{tab:'focus-room'},'Focus room.'):null
  },
  {id:'r9-views',when:q=>VIEW_RE.test(q),answer:(m,c)=>{
    const v=/ (?:week|weekly) /.test(c.q)?'week':/ (?:all|every) /.test(c.q)?'all':/ up ?next /.test(c.q)?'next':/ plan /.test(c.q)?'plan':'today';
    return c.card('navigate',[],{tab:'assignments',view:v},'Assignments: '+{week:'Week',all:'All',next:'Up next',plan:'My plan',today:'Today'}[v]+'.');
  }},
  {id:'r9-home',when:q=>/^ (?:home|homepage|home page|main page|go to home|back home|back to home|dashboard|my dashboard) $/.test(q),answer:(m,c)=>c.card('navigate',[],{tab:'home'},'Home.')},
  {id:'r9-pet-home',when:q=>/ (?:go home|go to (?:your )?paddock|back to (?:your )?paddock|stay in (?:your |the )?paddock|stay home|go to your spot) /.test(q)&&/ (?:biscuit|pony|horse|buddy|boy|paddock|you|companion|pet) /.test(q),answer:(m,c)=>c.card('pet',[],{action:'home'},'Send home')},
  {id:'r9-gadgets',when:q=>GADGET_RE.test(q),answer:(m,c)=>{const g=GADGETS.find(([,re])=>re.test(c.q));return c.card('play',[],g?{tool:g[0]}:{},'Play'+(g?' · '+g[2]:'')+'.');}},
  {id:'r9-tools',when:q=>/^ (?:open |use |show |pull up |get )?(?:the |a |my )?(?:desmos|graphing calculator|graphing calc|scientific calculator|graphing tool)(?: please)? $/.test(q),answer:(m,c)=>c.card('none',[],{},'Open Tools > Calculator.',{ui:{path:['Tools','Calculator']}})},
  {id:'r9-late',when:q=>/^ (?:show (?:me )?(?:my |all (?:my )?|only (?:my )?|the )?|see (?:my )?|list (?:my )?|my |all (?:my )?|only (?:my )?|any |do i have any |i have )?(?:missing|late|overdue|past due)(?: work| assignments?| homework| stuff| things| ones| items| tasks)?(?: only| list| please)? $/.test(q)||/^ (?:what is|what are|which (?:ones|assignments) are|anything|is anything) (?:late|overdue|missing|past due) $/.test(q),answer:(m,c)=>{
    const now=stamp(c.s.now)||Date.now(),late=open(c.s).filter(v=>v.dueAt!==null&&v.dueAt<now).sort((a,b)=>b.dueAt-a.dueAt);
    return late.length?c.card('find',late.slice(0,5),{},late.length+' late: '+late.slice(0,3).map(v=>v.title).join(', ')+(late.length>3?', and more':'')+'.',{answerKind:'mind'}):say(c,'Nothing overdue.');
  }},
  {
    id:'r9-start-timer',
    when:q=>/^ (?:start|begin|set|run)(?: a| the| my)? (?:timer|focus timer|pomodoro|focus session|study timer)(?: please)? $|^ start focusing $/.test(q),
    answer:(m,c)=>c.s.focus?.running?null:c.card('focus',[],{minutes:25},'Focus for 25 min.')
  },
  {
    id:'r9-course-pref',
    when:(q,line,c)=>/ (?:hide|unhide|rename|recolou?r|colou?r|nickname|change the name of|change (?:its |the )?name|picture|image|banner|icon) /.test(q)&&!/ (?:accent|page colou?r|tint|card|cards|grade|grades|score|scores|marks|scene|theme|biscuit|companion|pet|homework|quiz|test|lab|essay|reading|project|assignment|announcement|message|messages|clock|widget|module) /.test(q)&&!!courseNamed(line,c.s),
    answer:(m,c)=>{
    const course=courseNamed(c.line,c.s),art=/ (?:picture|image|banner|icon) /.test(c.q),path=art?['Make it yours','Courses','Course artwork']:['Make it yours','Courses','Course list'];
    return c.card('none',[],{},'Open '+path.join(' > ')+': '+(course.shortName||course.name)+'.',{ui:{path}});
  }},
  {
    id:'r9-edit-home',
    when:q=>/^ (?:edit|customi[sz]e|rearrange|arrange|organi[sz]e) (?:my |the )?(?:home|home page|homepage|dashboard)(?: layout| page)? $/.test(q)||/ (?:add|get|put) (?:a |more |new )?(?:widgets?|modules?)(?: to| on)?(?: my| the)?(?: home| home page| dashboard)? $/.test(q)&&/^ (?:how|where|can i|i want to|add|get|put) /.test(q),
    answer:(m,c)=>c.card('none',[],{},'Open Home > Edit Home.',{ui:{path:['Home','Done editing / Edit Home']}})
  },
  {id:'r9-module-add',when:q=>MODULE_ADD.test(q)&&(/^ (?:add|put|bring back|give me|i want|turn on) /.test(q)||/ (?:widget|module|box|panel|home) /.test(q)),answer:(m,c)=>{
    const hit=MODULE_KEYS.find(([,re])=>re.test(c.q));
    return hit?c.card('module',[],{key:hit[0],action:'show'},'Show '+hit[2]+' on Home.'):null;
  }},
  {id:'r9-course-nav',when:q=>/ (?:courses?|course list|class list|classes)(?: list)? (?:on|at|to|along|across|down) (?:the )?(?:top|bottom|side|left|dock|sidebar) /.test(q)&&!/ (?:homework|grade|due) /.test(q),answer:(m,c)=>{
    const v=/ (?:bottom|dock) /.test(c.q)?'dock':/ top /.test(c.q)?'topbar':'sidebar';
    return c.card('setting',[],{key:'courseNavigation',value:v},'Courses · '+{dock:'dock',topbar:'top',sidebar:'side'}[v]);
  }},
  {id:'r9-dock',when:q=>/ dock /.test(q)&&/ (?:names?|counts?|lively|hide|hides|hidden|until near|auto ?hide|always show|show always) /.test(q),answer:(m,c)=>{
    const q=c.q,off=/ (?:off|no|without|stop showing|do not show) /.test(q);
    if(/ names? /.test(q))return c.card('setting',[],{key:'dockNamesAlways',value:!off},'Dock names '+(off?'on hover only':'always')+'.');
    if(/ counts? /.test(q))return c.card('setting',[],{key:'dockCounts',value:!off},'Dock counts '+(off?'off':'on')+'.');
    if(/ lively /.test(q))return c.card('setting',[],{key:'dockLively',value:!off},'Dock lively '+(off?'off':'on')+'.');
    const hide=/ (?:hide|hides|hidden|until near|auto ?hide) /.test(q)&&!/ (?:always show|show always|stop hiding|do not hide|never hide) /.test(q);
    return c.card('setting',[],{key:'dockHide',value:hide},hide?'The dock waits below the edge.':'The dock stays up.');
  }},
  {id:'r9-miy-tab',when:q=>/^ (?:open |show |go to )?(?:the |my )?(?:companion|biscuit|pony|look|courses?|more) (?:settings|options|preferences)(?: please)? $/.test(q),answer:(m,c)=>{
    const tab=/ (?:companion|biscuit|pony) /.test(c.q)?'pet':/ look /.test(c.q)?'look':/ courses? /.test(c.q)?'courses':'settings';
    if(tab==='pet'&&list(c.s.pages).some(v=>v&&v.kind==='pet-settings'))return null;
    return c.card('find',[],{},'Make it yours.',{next:{action:'make-it-yours',fields:{tab},label:'Open it'}});
  }},
  {id:'small-talk',when:q=>/^ (?:how (?:are you|is it going)|what is up|sup|hows life|you good|how you doing) $/.test(q),answer:(m,c)=>say(c,['Doing well. What are you working on?','Good, thanks. Anything on your mind?'][c.turn%2])},
  {id:'who',when:q=>/^ (?:what are you|are you (?:a )?(?:horse|pony|ai|real)) $/.test(q),answer:(m,c)=>say(c,'I’m '+c.name+'. I help you keep up with school.')},
  {id:'good-night',when:q=>/^ (?:good ?night|gn|night|going to bed|bye|goodbye|see you|cya) $/.test(q),answer:(m,c)=>say(c,/night|gn|bed/.test(m[0]||c.q)?'Good night. Sleep well.':'See you.')},
  {id:'good-morning',when:q=>/^ (?:good morning|morning|gm) $/.test(q),answer:(m,c)=>{const top=ranked(c.s)[0];return say(c,'Good morning.'+(top?' First up: '+top.title+'.':''));}},
  {id:'joke',when:q=>/ (?:tell me a joke|say something funny|make me laugh|joke) $/.test(q),answer:(m,c)=>say(c,['Why did the student eat their homework? The teacher said it was a piece of cake.','I would tell you a chemistry joke, but I know I would get no reaction.','Parallel lines have so much in common. It is a shame they will never meet.','Why was the math book sad? It had too many problems.'][c.turn%4])},
  {id:'kind',when:q=>/^ (?:i (?:love|like) you|you are (?:cute|great|awesome|the best|nice|cool)|good (?:boy|girl|pony|horse)|nice|cool|awesome|lol|lmao|haha+|ok|okay|k|nice one) $/.test(q),answer:(m,c)=>say(c,/love|like|cute|great|awesome|best|good/.test(c.q)?'Thank you. That made my day.':'Okay.')},
  {id:'rude',when:q=>/ (?:you are|you suck|you are so) ?(?:dumb|stupid|useless|bad|trash|annoying|garbage)? $/.test(q)&&/(?:dumb|stupid|useless|suck|trash|annoying|garbage)/.test(q),answer:(m,c)=>say(c,'Sorry. Tell me what you wanted and I’ll try again.')},
  {id:'bored',when:q=>/ (?:i am bored|so bored|bored) $/.test(q),answer:(m,c)=>{
    const top=ranked(c.s).find(v=>v.minutes<=20);
    return say(c,top?'Want something small? '+top.title+' takes about '+length(top.minutes)+'.':'Go for a short walk. I’ll be here.');
  }},
  // feelings come before anything about work
  {id:'tired',when:q=>/ (?:i am|so|really|feeling|feel) (?:so |really |very |super )?(?:tired|sleepy|exhausted|burned out|burnt out|drained|wiped) /.test(q)||/^ (?:tired|exhausted|so tired|sleepy) $/.test(q),answer:(m,c)=>{
    const top=ranked(c.s)[0],hour=c.minute;
    if(hour>=1320||hour<300)return say(c,'It’s late. Sleep will help more than another hour.'+(top?' '+top.title+' can start tomorrow.':''));
    if(!top)return c.card('break',[],{minutes:5,explicit:true},'Rest for a bit. Nothing urgent is waiting.');
    return c.card('focus',[top],{itemId:top.id,minutes:10},'Fair. Try just ten minutes of '+top.title+', then stop if you want.');
  }},
  {id:'stressed',when:q=>/ (?:i am|so|really|feeling|feel) (?:so |really |very |super )?(?:stressed|overwhelmed|anxious|worried|panicking|freaking out|behind|screwed|cooked) /.test(q)||/^ (?:stressed|overwhelmed|too much) /.test(q)||/ (?:too much (?:work|homework|to do)|so much (?:work|homework|to do)) /.test(q),answer:(m,c)=>{
    const rows=ranked(c.s),top=rows[0];
    if(!top)return say(c,'That sounds hard. Nothing is due soon, so take your time.');
    return c.card('plan',rows.slice(0,3),{local:true,line:'plan tonight'},'That sounds like a lot. You only need one next step: '+top.title+', because '+whyNow(top,c.s)+'. Want me to plan the rest?');
  }},
  {id:'hate-school',when:q=>/ (?:i hate (?:school|this|homework|my life|everything)|i (?:can not|do not want to) do this|i give up|i quit|i am done with (?:school|everything)|school sucks|i do not care anymore|i am sad|i feel (?:sad|down|awful|terrible|bad)) /.test(q),answer:(m,c)=>{
    const low=/(?:my life|everything|sad|down|awful|terrible|give up|quit)/.test(c.q);
    return say(c,low?'I’m sorry it feels that way. It helps to talk to someone you trust, like a friend, a parent or a counselor. Want a short break for now?':'Yeah, some days are like that. Want a five minute break first?',{next:{action:'break',fields:{minutes:5,explicit:true},label:'Take a break'}});
  }},
  {id:'no-focus',when:q=>/ (?:i do not feel like (?:doing )?(?:anything|it|homework|this|work)|i can not focus|can not concentrate|i keep (?:procrastinating|getting distracted)|i am procrastinating|i am distracted|i do not want to do (?:anything|homework|this)|no motivation|not motivated) /.test(q),answer:(m,c)=>{
    const top=ranked(c.s)[0];
    return top?
      c.card('focus',[top],{itemId:top.id,minutes:10},'Start small: ten minutes on '+top.title+'. That’s all.'):
      c.card('focus',[],{minutes:10},'Try ten minutes on anything. Starting is the hard part.');
  }},
  // one word lines: what a student types when they are in a hurry
  {id:'bare-next',when:(q,line,c)=>/^ (?:my |any )?(?:next|todo|to do|to-do|my list|list|homework|assignments|(?:school ?|class ?)?work|tasks|stuff|hw)(?: please| now| right now| again)? $/.test(q)&&fresh(c)&&!onlyOneSaid(q,c.s),answer:(m,c)=>{
    if(/^ (?:my |any )?next(?: please| now| right now| again)? $/.test(c.q))return nextUp(c.s,c);
    const rows=ranked(c.s),top=rows[0];
    if(!top)return say(c,'Nothing is due. You’re free.');
    return c.card('plan',rows.slice(0,3),{local:true,line:'plan tonight'},top.title+' is next, because '+whyNow(top,c.s)+'.'+(rows[1]?' Then '+rows.slice(1,3).map(v=>v.title).join(', then ')+'.':''));
  }},
  {id:'bare-today',when:q=>/^ (?:tonight|right now|now) $/.test(q),answer:(m,c)=>{
    const now=stamp(c.s.now)||Date.now(),rows=ranked(c.s),soon=rows.filter(v=>v.dueAt!==null&&v.dueAt>=now&&v.dueAt-now<=DAY);
    return soon.length?
      c.card('find',soon.slice(0,3),{},soon.length+' due in the next day: '+soon.slice(0,3).map(v=>v.title).join(', ')+'.',{answerKind:'mind'}):
      say(c,'Nothing due in the next day.'+(rows[0]?' Next is '+rows[0].title+'.':''));
  }},
  {id:'bare-minutes',when:q=>/^ \d{1,3} (?:min )?$/.test(q),answer:(m,c)=>{const n=parseInt(c.q,10);return n>0&&n<=180?c.card('focus',[],{minutes:n},'Focus for '+length(n)+'.'):null;}},
  {
    id:'bare-settings',
    when:q=>/^ (?:settings|preferences|options|make it yours|customize|customise) $/.test(q),
    answer:(m,c)=>c.card('find',[],{},'Make it yours.',{next:{action:'make-it-yours',fields:{tab:'look'},label:'Open it'}})
  },
  {id:'bare-done',when:q=>/^ (?:done|finished|i finished|i am done|all done|i am finished|finally done) $/.test(q),answer:(m,c)=>{
    const top=ranked(c.s)[0];
    return say(c,'Nice work.'+(top?' Next is '+top.title+', or take a break.':' Nothing else is waiting.'));
  }},
  {id:'give-break',when:q=>/ (?:give me a break|i need a break|take a break|i want a break) /.test(q),answer:(m,c)=>c.card('break',[],{minutes:5,explicit:true},'Five minutes. Stand up, drink some water.')},
  {id:'clock',when:q=>/^ (?:what time is it|whats the time|what is the time|time) $/.test(q),answer:(m,c)=>say(c,'It is '+clockText(stamp(c.s.now)||Date.now(),c.s)+'.')},
  {
    id:'date',
    when:q=>/^ (?:what day is it|what is the date|what is today|whats the date|what date is it) $/.test(q),
    answer:(m,c)=>say(c,'Today is '+new Date(stamp(c.s.now)||Date.now()).toLocaleDateString('en-US',{timeZone:c.s.timeZone||'America/New_York',weekday:'long',month:'long',day:'numeric'})+'.')
  },
  {id:'back',when:q=>/^ (?:i am back|back|hello again|hey again|i have returned) $/.test(q),answer:(m,c)=>{const top=ranked(c.s)[0];return say(c,'Welcome back.'+(top?' '+top.title+' is next.':''));}},
  {id:'praise',when:q=>/^ (?:good job|nice job|well done|great job|you are smart|you are so smart|you are funny|smart|thanks biscuit|thank you biscuit) $/.test(q),answer:(m,c)=>say(c,'Thanks. You’re doing the hard part.')},
  {id:'food',when:q=>/ (?:what should i eat|i am hungry|what is for dinner|i need food) /.test(q),answer:(m,c)=>say(c,'Something with protein. I’d have an apple.')},
  {id:'game',when:q=>/^ (?:play a game|lets play|can we play|play) $/.test(q),answer:(m,c)=>say(c,'Turn something in first. There’s something fun on the page after.')},
  {id:'weather',when:q=>/ (?:weather|temperature outside|is it raining) /.test(q),answer:(m,c)=>say(c,'I can’t see outside from here. Nice enough for a walk?')},
  // honest about what it will not do
  {id:'do-it-for-me',when:q=>/ (?:(?:can|could|will|would) you (?:do|write|finish|solve) (?:my|this|the)|do my homework|write (?:my|this|the) (?:essay|paper|report)(?: for me)?|finish my homework|do it for me) /.test(q),answer:(m,c)=>{
    const top=ranked(c.s)[0];
    return say(c,'I can’t do it for you, but I can help you get it done.'+(top?' Want to start with '+top.title+'?':''));
  }},
  // what they say happened
  {id:'bad-grade',when:q=>/ (?:i (?:got|have) a bad (?:grade|mark|score)|i failed|i bombed|i did bad on|i did badly on|i got a [cdf] ) /.test(q),answer:(m,c)=>say(c,'That stings. It’s one grade, not you. Your teacher can tell you what to fix first.')},
  {id:'forgot',when:q=>/ (?:i forgot (?:my|to do|to turn in|the)|i lost my|i left my|i missed the deadline|i did not do my) /.test(q),answer:(m,c)=>{
    const words=c.q.split(' ').filter(w=>w.length>4&&!/forgot|turn|homework|about/.test(w)),hit=open(c.s).find(v=>words.some(w=>v.title.toLowerCase().includes(w)));
    return hit?c.card('open',[hit],{itemId:hit.id},'It happens. Here is '+hit.title+'. If it’s late, a short note to your teacher helps a lot.'):say(c,'It happens. A short note to your teacher helps a lot.');
  }},
  {id:'teacher-moved',when:q=>/ (?:my teacher|teacher|mr|mrs|ms|dr) .*(?:moved|changed|pushed|cancelled|canceled|postponed|extended) /.test(q)||/ (?:test|quiz|due date|deadline) (?:got |was |is )?(?:moved|changed|pushed|cancelled|canceled|postponed|extended) /.test(q),answer:(m,c)=>say(c,'Got it. Tell me the new day and I’ll put it on your list.')},
  {id:'no-school',when:q=>/ (?:no school|school is cancelled|school is closed|snow day|day off|class is cancelled|class cancelled|classes are cancelled) /.test(q),answer:(m,c)=>{
    const day=dayIn(c.q,c.s)||c.today;
    return c.card('plan',[],{local:true,line:'plan',date:day,start:'10:00'},'',{lead:'Nice. '});
  }},
  {id:'sick',when:q=>/ (?:i am sick|i feel sick|i am not feeling well|i am ill|i have a (?:cold|fever|headache)|i have the flu|i feel terrible|i feel awful) /.test(q),answer:(m,c)=>say(c,'Feel better. Rest first. Your teachers can tell you what you missed.')},
  {id:'going-out',when:q=>/ (?:i am going out|i am busy|i have plans|i am out|no time|do not have time|nothing tonight|not doing anything tonight|not working tonight|i will not have time|i can not work) /.test(q),answer:(m,c)=>{
    const tomorrow=addDays(c.today,1);
    return c.card('plan',[],{local:true,line:'plan tomorrow',date:tomorrow},'',{lead:'Okay, tonight is yours. '});
  }},
  // time they name
  {id:'free-day',when:q=>/ (?:i am free|i have (?:all day|the whole day|nothing)|free all day) /.test(q)&&!!dayIn(q,{...{}, ...{timeZone:'America/New_York',now:Date.now()}}),answer:(m,c)=>{
    const day=dayIn(c.q,c.s)||c.today;
    return c.card('plan',[],{local:true,line:'plan',date:day,start:'10:00'},'');
  }},
  {id:'leave-at',when:q=>/ (?:i have to|i need to|i gotta|i got to|have to|need to) (?:leave|go|head out|be out|get going) (?:at|by) /.test(q),answer:(m,c)=>{
    const at=clockIn(c.q);
    if(at===null||at<=c.minute)return null;
    return c.card('plan',[],{local:true,line:'plan',date:c.today,minutes:at-c.minute},'');
  }},
  {id:'busy-range',when:q=>/ i (?:have|got|am at|will be at|work|have to work) /.test(q)&&!!rangeIn(q)&&!/ (?:remind|open|find|due|free|plan) /.test(q),answer:(m,c)=>{
    const r=rangeIn(c.q),day=dayIn(c.q,c.s)||c.today;
    if(!r||!c.wall)return null;
    return c.card(
      'plan',
      [],
      {local:true,line:'plan '+(day===c.today?'today':'tomorrow'),date:day,avoid:[{start:c.wall(day,r[0]),end:c.wall(day,r[1])}]},
      '',
      {lead:firstUp(eventName(c.q))+' '+whenWords(day,r[0],c.s)+', noted. '});
  }},
  {id:'plan-range',when:q=>/^ plan (?:from )?\d/.test(q)&&!!rangeIn(q),answer:(m,c)=>{
    const r=rangeIn(c.q),day=dayIn(c.q,c.s)||c.today;
    return c.card('plan',[],{local:true,line:'plan',date:day,start:hhmm(r[0]),minutes:r[1]-r[0]},'');
  }},
  {id:'plan-hours',when:q=>/^ plan (?:(?:for )?(?:tonight|today|tomorrow) )?(?:for )?(?:about )?(?:\d+(?:\.\d+)?|an?) ?(?:hours?|hrs?|h|min|mins|minutes)(?: tonight| today| tomorrow)? $/.test(q),answer:(m,c)=>{
    const minutes=/ an? (?:hour|hr) /.test(c.q)?60:minutesIn(c.q.replace(/ (\d+(?:\.\d+)?) ?(?:hours?|hrs?) /,' $1 hour ').replace(/ (\d+) ?(?:minutes|mins) /,' $1 min ')),day=dayIn(c.q,c.s);
    return c.card('plan',[],{local:true,line:/tonight/.test(c.q)?'plan tonight':'plan',minutes,...(day?{date:day}:{})},'');
  }},
  {id:'free-after',when:q=>/^ (?:i am |i will be |im )?free (?:after|from) \d/.test(q),answer:(m,c)=>{
    let at=clockIn(c.q);
    if(at===null)at=(+/ (\d{1,2}) /.exec(c.q)?.[1]||0)*60;
    if(at<720&&at<=c.minute)at+=720;
    return c.card('plan',[],{local:true,line:'plan',date:dayIn(c.q,c.s)||c.today,after:hhmm(at)},'');
  }},
  {id:'test-on-day',when:q=>/^ (?:test|quiz|exam|midterm|final) (?:on )?(?:today|tomorrow|sunday|monday|tuesday|wednesday|thursday|friday|saturday) $/.test(q),answer:(m,c)=>{
    const day=dayIn(c.q,c.s),kind=c.q.trim().split(' ')[0];
    return c.card(
      'task',
      [],
      {name:firstUp(kind),day,estimate:35},
      'Add to your list: '+firstUp(kind)+', '+whenWords(day,null,c.s)+'. Study time goes before it.',
      {understanding:{step:'understanding',reason:'own-work'}});
  }},
  {id:'after-event',when:q=>/ after (?:dinner|practice|school|work|class|the game|lunch) /.test(q)&&!/ (?:move|push|bump|shift|reschedule|put|note|remind|calendar|anything on|what is on|what is due|due) /.test(q),answer:(m,c)=>{
    const hour=/dinner/.test(c.q)?19:/lunch/.test(c.q)?13:/practice|work|game/.test(c.q)?18:16,day=dayIn(c.q,c.s)||c.today;
    return c.card('plan',[],{local:true,line:'plan',date:day,after:String(hour).padStart(2,'0')+':00'},'');
  }},
  {id:'until-busy',when:q=>new RegExp(' (?:'+EVENTS+') (?:until|till) ').test(q),answer:(m,c)=>{
    const at=clockIn(c.q),day=dayIn(c.q,c.s)||c.today,dinner=/dinner/.test(c.q);
    if(at===null)return null;
    const when=at<720&&(at<=c.minute||/ (?:tonight|evening) /.test(c.q))?at+720:at,from=Math.min(1380,when+(dinner?60:15));
    return c.card('plan',[],{local:true,line:'plan',date:day,after:String(Math.floor(from/60)).padStart(2,'0')+':'+String(from%60).padStart(2,'0')},'');
  }},
  {id:'free-at',when:q=>/ (?:free period|study hall|free time|free block|i have a free) .*(?:at|from) \d/.test(q),answer:(m,c)=>{
    const at=clockIn(c.q),day=dayIn(c.q,c.s)||c.today;
    if(at===null)return null;
    const rows=ranked(c.s),fit=rows.find(v=>v.minutes<=45)||rows[0];
    return fit?
      c.card('plan',[fit],{local:true,line:'plan',date:day,start:String(Math.floor(at/60)).padStart(2,'0')+':'+String(at%60).padStart(2,'0'),minutes:45},''):
      say(c,'Enjoy it. Nothing is waiting.');
  }},
  {id:'hours-tonight',when:q=>/ (?:i have|i got|i have got|got|only have) (?:about |like |around )?(?:\d+(?:\.\d+)?) ?(?:min|hour|h) (?:tonight|today|left|before|until|tomorrow)/.test(q)||/ (?:i have|i got) 1 hour (?:before|until|tonight) /.test(q),answer:(m,c)=>{
    const minutes=minutesIn(c.q),day=dayIn(c.q,c.s);
    return c.card('plan',[],{local:true,line:/tonight/.test(c.q)?'plan tonight':'plan',minutes,...(day?{date:day}:{})},'');
  }},
  // what is coming
  {id:'test-add',when:q=>/ i have (?:a|an|my) (?:\w+ )?(?:test|quiz|exam|midterm|final)\b/.test(q)&&!!(/ (?:today|tomorrow|tonight|sun|mon|tue|wed|thu|fri|sat|next)/.test(q)),answer:(m,c)=>{
    const day=dayIn(c.q,c.s),
      kind=/ (test|quiz|exam|midterm|final)/.exec(c.q)[1],
      course=c.courseIn(c.q),
      subject=course?(course.shortName||course.name):(/ i have (?:a|an|my) (\w+) (?:test|quiz|exam|midterm|final)/.exec(c.q)?.[1]||''),
      hit=open(c.s).find(v=>new RegExp(kind,'i').test(v.title)&&(!course||String(v.courseId)===String(course.id))&&(!day||(v.dueAt&&local(c.s)?.(v.dueAt).day===day)));
    if(hit)return c.card('focus',[hit],{itemId:hit.id,minutes:25},hit.title+' is on your list. Want to study for it now?');
    const name=firstUp((subject?subject+' ':'')+kind);
    return c.card('task',[],{name,day:day||'',estimate:45},'Add to your list: '+name+(day?', '+whenWords(day,null,c.s):'')+'. Study time goes before it.');
  }},
  {id:'time-left',when:q=>/^ how much time (?:is left|do i have left|left|is there left) $/.test(q),answer:(m,c)=>c.card('focus-status',[],{},'Time left on focus timer')},
  {id:'whats-new',when:q=>/^ (?:what is new|anything new|what changed|what is changed|what has changed|new stuff|new work|what did i get|what came in) $/.test(q),answer:(m,c)=>{
    const ids=new Set(list(c.s.newWork).map(String)),rows=list(c.s.assignments).filter(v=>ids.has(String(v.id)));
    if(!rows.length)return say(c,'Nothing new since you last looked.');
    const names=rows.slice(0,3).map(v=>v.title||v.name);
    return c.card('find',rows.slice(0,3),{},rows.length+' new since you last looked: '+names.join(', ')+(rows.length>3?', and more':'')+'.',{answerKind:'mind'});
  }},
  {id:'timer-bare',when:q=>/^ timer $/.test(q),answer:(m,c)=>c.card('focus',[],{minutes:25},'Focus for 25 min.')},
  {id:'kind-soon',when:q=>/ (?:any|got any|do i have any|anything like) (?:tests?|quiz|quizzes|exams?|essays?|labs?|projects?)\b/.test(q),answer:(m,c)=>{
    const now=stamp(c.s.now)||Date.now(),
      word=/ (tests?|quiz|quizzes|exams?|essays?|labs?|projects?)\b/.exec(c.q)[1].replace(/zes$/,'').replace(/s$/,''),
      span=/ (?:this week) /.test(c.q)?7:21,
      rows=open(c.s).filter(v=>v.dueAt!==null&&v.dueAt>=now&&v.dueAt-now<=span*DAY&&(word==='test'||word==='exam'?/\b(?:test|exam|midterm|final)\b/i:new RegExp('\\b'+word,'i')).test(v.title)).sort((a,b)=>
        a.dueAt-b.dueAt);
    if(!rows.length)return say(c,'No '+word+'s '+(span===7?'this week':'coming up')+'.');
    const first=rows[0],when=whyNow(first,c.s).replace(/^it /,'').replace(/^is /,'');
    return c.card('open',rows.slice(0,3),{itemId:first.id},first.title+', '+when+'.'+(rows.length>1?' '+(rows.length-1)+' more after that.':''));
  }},
  {id:'graded',when:q=>/^ (?:is|was|has|have|are|were|did|does|do) /.test(q)&&/ (?:graded|been graded|marked|scored|got a grade|get a grade|grade back) /.test(q),answer:(m,c)=>{
    const {only,kind,pick}=pickByKind(c,/^(?:graded|grade|been|back|marked|scored|have|has|was|were|does|did|turn|submit|hand|finish|the|my|yet)$/),name=v=>v.title||v.name;
    if(!pick.length){if(only&&kind)return say(c,'No '+kindWords(kind,1)+' in '+(only.shortName||only.name)+' that I can see.');const hit=named(c.q,c.s);if(!hit)return null;pick.push(hit);}
    if(pick.length===1){
      const v=pick[0],t=name(v);
      return c.card(
        'open',
        [v],
        {itemId:String(v.id)},
        isGraded(v)?'Yes, '+t+' is graded.':isTurnedIn(v)?'Not yet. '+t+' is turned in and waiting for a grade.':'Not yet. '+t+' is not turned in'+(stamp(v.dueAt)!==null?', '+dueWord(v,c.s):'')+'.');
    }
    const {waiting,done}=openFirst(pick,isGraded,c.s),rows=[...waiting,...done],course=only?(only.shortName||only.name)+' ':'';
    const head=waiting.length===1?
      name(waiting[0])+', '+dueWord(waiting[0],c.s)+': not graded yet'+(isTurnedIn(waiting[0])?' (turned in).':', not turned in.'):
      waiting.length>1?
        'Not graded yet: '+waiting.map(v=>name(v)+' ('+dueWord(v,c.s)+')').join(', ')+'.':
        'Yes, '+(done.length===2?'both ':'all '+done.length+' ')+course+kindWords(kind,2)+' are graded: '+done.map(name).join(', ')+'.';
    return c.card('find',rows.slice(0,3),{},head+(waiting.length&&done.length?' Graded: '+done.map(name).join(', ')+'.':''),{answerKind:'mind',listRows:rows,listTitle:'Graded?'});
  }},
  {id:'turned-in',when:q=>/ did i (?:turn in|submit|hand in|finish|do) /.test(q),answer:(m,c)=>{
    const {only,kind,pick}=pickByKind(c,/^(?:turn|submit|hand|finish|did|the|my)$/),name=v=>v.title||v.name;
    if(pick.length===1){
      const v=pick[0],t=name(v);
      return isTurnedIn(v)?
        c.card('open',[v],{itemId:String(v.id)},'Yes, '+t+' is in.'):
        c.card('open',[v],{itemId:String(v.id)},'Not yet. '+t+(stamp(v.dueAt)!==null?', '+whyNow({...v,dueAt:stamp(v.dueAt)},c.s).replace(/^it /,'').replace(/^is /,''):'')+'.');
    }
    if(pick.length>1){
      const {waiting,done}=openFirst(pick,isTurnedIn,c.s),rows=[...waiting,...done],course=only?(only.shortName||only.name)+' ':'';
      const head=waiting.length===1?
        name(waiting[0])+', '+dueWord(waiting[0],c.s)+': not turned in yet.':
        waiting.length>1?
          'Not turned in yet: '+waiting.map(v=>name(v)+' ('+dueWord(v,c.s)+')').join(', ')+'.':
          'Yes, '+(done.length===2?'both ':'all '+done.length+' ')+course+kindWords(kind,2)+' are in: '+done.map(name).join(', ')+'.';
      return c.card('find',rows.slice(0,3),{},head+(waiting.length&&done.length?' Turned in: '+done.map(name).join(', ')+'.':''),{answerKind:'mind',listRows:rows,listTitle:'Turned in?'});
    }
    const hit=named(c.q,c.s);
    if(hit)return c.card('open',[hit],{itemId:hit.id},'Not yet. '+hit.title+(hit.dueAt!==null?', '+whyNow(hit,c.s).replace(/^it /,'').replace(/^is /,''):'')+'.');
    return null;
  }},
  {id:'next-test',when:q=>/ (?:when is|when are|what is|whats|do i have) (?:my |the |a |an |any )?(?:next )?(?:tests?|quiz|quizzes|exams?|midterm|finals?)\b/.test(q),answer:(m,c)=>{
    const now=stamp(c.s.now)||Date.now(),
      rows=open(c.s).filter(v=>v.dueAt!==null&&v.dueAt>=now&&/\b(?:test|quiz|exam|midterm|final)\b/i.test(v.title)).sort((a,b)=>a.dueAt-b.dueAt),
      span=/ this week /.test(c.q)?7:0,
      top=rows[0];
    if(!top)return say(c,'No tests or quizzes on Canvas right now.');
    if(span&&top.dueAt-now>span*DAY)
      return say(
        c,
        'None this week. The next one is '+top.title+', '+new Date(top.dueAt).toLocaleDateString('en-US',{timeZone:c.s.timeZone||'America/New_York',weekday:'long',month:'short',day:'numeric'})+'.');
    const days=Math.max(0,Math.ceil((top.dueAt-now)/DAY));
    return c.card(
      'open',
      [top],
      {itemId:top.id},
      top.title+
        ' is '+
        new Date(top.dueAt).toLocaleDateString('en-US',{timeZone:c.s.timeZone||'America/New_York',weekday:'long',month:'short',day:'numeric'})+
        ', '+
        days+
        ' day'+
        (days===1?'':'s')+
        ' from now.');
  }},
  {id:'days-until',when:q=>/ how (?:many days|long) (?:until|till|before|is it until) /.test(q),answer:(m,c)=>{
    const words=c.q.split(' ').filter(w=>w.length>3&&!/^(?:many|days|until|till|long|before)$/.test(w)),
      hit=open(c.s).filter(v=>v.dueAt!==null).map(v=>({v,n:words.filter(w=>v.title.toLowerCase().includes(w)).length})).sort((a,b)=>b.n-a.n)[0];
    if(!hit?.n)return null;
    const days=Math.ceil((hit.v.dueAt-(stamp(c.s.now)||Date.now()))/DAY);
    return days>=0?
      c.card('open',[hit.v],{itemId:hit.v.id},days+' day'+(days===1?'':'s')+' until '+hit.v.title+'.'):
      c.card('open',[hit.v],{itemId:hit.v.id},hit.v.title+' was '+(-days)+' day'+(days===-1?'':'s')+' ago.');
  }},
  {id:'how-long',when:q=>/ how long (?:will|does|would|is|do) /.test(q)&&!/ (?:plan|until|till) /.test(q),answer:(m,c)=>{
    if(/ (?:my homework|my work|everything|it all|all of it|all my) /.test(c.q)){
      const now=stamp(c.s.now)||Date.now(),rows=open(c.s).filter(v=>v.dueAt!==null&&v.dueAt>=now&&v.dueAt-now<=7*DAY);
      return rows.length?c.card('find',rows.slice(0,3),{},'About '+length(rows.reduce((n,v)=>n+v.minutes,0))+' for this week, my guess.',{answerKind:'mind'}):say(c,'Nothing due this week.');
    }
    const words=c.q.split(' ').filter(w=>w.length>3&&!/^(?:long|will|does|would|take|have)$/.test(w)),
      hit=open(c.s).map(v=>({v,n:words.filter(w=>v.title.toLowerCase().includes(w)).length})).sort((a,b)=>b.n-a.n)[0];
    return hit?.n?c.card('open',[hit.v],{itemId:hit.v.id},'About '+length(hit.v.minutes)+', my guess. Tell me if yours takes longer and I will remember.'):null;
  }},
  {id:'r42-is-due',when:(q,line,c)=>/^ (?:is|are|was|will) /.test(q)&&/ due /.test(q)&&!!r42Window(q,c.s)&&r42AskedItem(q,c.s),answer:(m,c)=>{
    const w=r42Window(c.q,c.s),
      v=m,
      inside=v.dueAt>=w.from&&v.dueAt<w.to,
      zone=c.s.timeZone||'America/New_York',
      day=new Date(v.dueAt).toLocaleDateString('en-US',{timeZone:zone,weekday:'long',month:'short',day:'numeric'});
    return c.card(
      'open',
      [v],
      {itemId:v.id,...(v.courseId?{courseId:String(v.courseId)}:{}),answerField:'dueAt',dueAt:v.dueAt},
      (inside?'Yes. ':'No. ')+v.title+' is due '+day+' at '+clockText(v.dueAt,c.s)+'.',
      {answer:{label:w.span==='week'?(w.label==='next week'?'Due next week?':'Due this week?'):w.span==='weekend'?'Due this weekend?':'Due '+w.label+'?',value:inside?'Yes':'No'}});
  }},
  {id:'due-week',when:q=>/ (?:what is )?due (?:this|next) week /.test(q)||/ what do i have (?:this|next) week /.test(q),answer:(m,c)=>{/* Monday to Sunday (t2Window), not seven days from now */
    const now=stamp(c.s.now)||Date.now(),
      next=/ next week /.test(c.q),
      w=t2Window(next?' next week ':' this week ',c.s),
      from=w.span==='week'?w.from:next?now+7*DAY:now,
      to=w.span==='week'?w.to:from+7*DAY,
      rows=open(c.s).filter(v=>v.dueAt!==null&&v.dueAt>=from&&v.dueAt<to).sort((a,b)=>a.dueAt-b.dueAt),
      day=v=>new Date(v.dueAt).toLocaleDateString('en-US',{timeZone:c.s.timeZone||'America/New_York',weekday:'short'});
    return rows.length?
      c.card('find',rows.slice(0,3),{},rows.slice(0,5).map(v=>day(v)+': '+v.title).join('. ')+'.'+(rows.length>5?' And '+(rows.length-5)+' more.':''),{answerKind:'mind',listRows:rows}):
      say(c,'Nothing due '+(next?'next':'this')+' week.');
  }},
  {id:'late-count',when:q=>/ (?:how many|is anything|anything|what is) .*(?:overdue|late|missing) /.test(q)&&!/ (?:policy|penalty|rules|accept|allowed|lose points) /.test(q),answer:(m,c)=>{
    const now=stamp(c.s.now)||Date.now(),late=open(c.s).filter(v=>v.dueAt!==null&&v.dueAt<now).sort((a,b)=>b.dueAt-a.dueAt);
    return late.length?c.card('find',late.slice(0,3),{},late.length+' overdue. Newest: '+late[0].title+'.',{answerKind:'mind'}):say(c,'Nothing overdue.');
  }},
  {id:'most-work',when:q=>/ (?:which|what) class /.test(q)&&/ (?:most work|work on|should i|most homework|busiest|first) /.test(q),answer:(m,c)=>{
    const now=stamp(c.s.now)||Date.now(),sum=new Map();
    for(const v of open(c.s))if(!v.own&&v.dueAt!==null&&v.dueAt>=now-7*DAY&&v.dueAt<=now+7*DAY)sum.set(String(v.courseId),(sum.get(String(v.courseId))||0)+v.minutes);
    const top=[...sum].sort((a,b)=>b[1]-a[1])[0];
    if(!top)return say(c,'Nothing much this week.');
    const course=list(c.s.courses).find(v=>String(v.id)===top[0]);
    return say(c,(course?.shortName||course?.name||'One class')+', about '+length(top[1])+' this week.');
  }},
  {id:'versus',when:(q,line,c)=>/ (?:should i do|which first| or ) /.test(q)&&/ (?:first|should i|which) /.test(q)&&c.coursesIn(q).length>=2,answer:(m,c)=>{
    const now=stamp(c.s.now)||Date.now(),
      pick=c.coursesIn(c.q).slice(0,2).map(course=>
        ({course,next:open(c.s).filter(v=>String(v.courseId)===String(course.id)&&v.dueAt!==null&&v.dueAt>=now).sort((a,b)=>a.dueAt-b.dueAt)[0]})).sort((a,b)=>
        (a.next?.dueAt??Infinity)-(b.next?.dueAt??Infinity)),
      [a,b]=pick;
    if(!a.next)return say(c,'Neither has anything due soon. You pick.');
    return say(c,(a.course.shortName||a.course.name)+' first. '+a.next.title+' is due sooner'+(b.next?' than '+b.next.title:'')+'.');
  }},
  {id:'skip',when:q=>/ can i skip /.test(q),answer:(m,c)=>{
    const words=c.q.split(' ').filter(w=>w.length>3&&w!=='skip'),hit=open(c.s).find(v=>words.some(w=>v.title.toLowerCase().includes(w)));
    return hit?c.card('open',[hit],{itemId:hit.id},'Your call. '+hit.title+(hit.points?' is worth '+hit.points+' points':'')+' and '+whyNow(hit,c.s)+'.'):say(c,'Up to you. See what it’s worth first.');
  }},
  // their plan
  {id:'my-plan',when:q=>/^ (?:what is my plan|whats my plan|what is the plan|how long is my plan|whats the plan|my plan) $/.test(q),answer:(m,c)=>{
    const p=c.s.biscuitPlan||c.s.toolbox?.biscuitPlan,blocks=list(p?.blocks).filter(v=>v.kind!=='break');
    return blocks.length?c.card('navigate',[],{tab:'plan'},(p.message||blocks.length+' blocks saved.')):say(c,'No plan yet. Want one? Say “plan tonight”.');
  }},
  {id:'clear-plan',when:q=>/ (?:clear|delete|remove|cancel|reset) (?:my |the )?plan /.test(q),answer:(m,c)=>c.card('navigate',[],{tab:'plan'},'Open Planner to clear it. Nothing changed yet.')},
  {id:'shorter',when:q=>/^ (?:make it shorter|shorter|less|too long|that is too much|too much) $/.test(q),answer:(m,c)=>say(c,'How long do you have? Like “plan 45 min”.')},
  {id:'plan-weekend',when:q=>/ (?:weekend) /.test(q)&&/ (?:plan|schedule|study|what should i do) /.test(q),answer:(m,c)=>{
    const today=new Date(c.today+'T12:00Z').getUTCDay(),ahead=today===6||today===0?0:6-today,day=addDays(c.today,ahead);
    return c.card('plan',[],{local:true,line:'plan',date:day,start:'10:00'},'',{lead:ahead?'Saturday first. ':''});
  }},
  {id:'plan-week',when:q=>/^ (?:plan|schedule|plan out|map out) (?:my |the |this )?week $/.test(q),answer:(m,c)=>{
    const now=stamp(c.s.now)||Date.now(),
      rows=ranked(c.s).filter(v=>v.dueAt===null||v.dueAt<=now+7*DAY).slice(0,7),
      when=v=>v.dueAt===null?'Anytime':new Date(Math.max(now,v.dueAt-DAY)).toLocaleDateString('en-US',{timeZone:c.s.timeZone||'America/New_York',weekday:'short'});
    return rows.length?c.card('plan',rows.slice(0,3),{mode:'week'},rows.slice(0,5).map(v=>when(v)+': '+v.title).join('. ')+'.'):say(c,'A quiet week. Nothing to plan.');
  }},
  {id:'plan-words',when:q=>/^ (?:plan|schedule)(?: my| the)?(?: homework| work| evening| night| afternoon| morning)? (?:tonight|today|tomorrow|this evening|this afternoon)? ?$/.test(q)||/^ plan $/.test(q),answer:(m,c)=>{
    const day=dayIn(c.q,c.s);
    return c.card('plan',[],{local:true,line:c.q.trim(),...(day?{date:day}:{})},'');
  }},
  // places
  {
    id:'review-cards',
    when:q=>/ (?:review my cards|my flashcards|my cards|study my cards|add a card|new card|flashcard) /.test(q)&&!/ (?:make|art|artwork) /.test(q),
    answer:(m,c)=>featureOn(c.s,'review-deck')?c.card('navigate',[],{tab:'review'},'Review deck.'):null
  },
  {
    id:'email',
    when:q=>/ (?:email|message|text|contact) (?:my |the )?(?:teacher|mr|mrs|ms|dr|tutor|counselor) /.test(q)&&!/^ (?:remind|note|add|put) /.test(q),
    answer:(m,c)=>c.card('find',[],{},'Open Canvas Inbox to write to them.',{next:{action:'navigate',fields:{tab:'messages'},label:'Open Messages'}})
  },
  {id:'canvas-places',when:q=>/ (?:go to|open|where are|where is|take me to) (?:my |the )?(?:modules|files|syllabus|people|pages) /.test(q),answer:(m,c)=>c.card('navigate',[],{tab:'course-hub'},'Those are in the Course hub, one class at a time.')},
  {id:'pause',when:q=>/^ (?:pause|resume|stop|pause timer|resume timer) $/.test(q),answer:(m,c)=>timerNow(c.s).on?null:noTimer()},
  {id:'move-all',when:q=>/ (?:move|push|shift) (?:everything|it all|all of it|my plan|the plan|tonight) (?:to|until|till) /.test(q),answer:(m,c)=>{
    const day=dayIn(c.q,c.s)||addDays(c.today,1);
    return c.card('plan',[],{local:true,line:'plan',date:day},'',{lead:'Okay. '});
  }},
  {id:'start-over',when:q=>/^ (?:start over|never mind|nevermind|forget it|cancel) $/.test(q),answer:(m,c)=>say(c,'Okay, nothing changed.')},
  {id:'notes',when:q=>/^ (?:notes|my notes|note) $/.test(q),answer:(m,c)=>say(c,'What should I write down? Like “note: bring goggles”.')},
  {
    id:'help-course',
    when:(q,line,c)=>
      / (?:i need help|help me|i am stuck|i do not get|i do not understand|stuck) (?:with |on |in )?/.test(q)&&
        q.trim().split(' ').length<=6&&
        !!c.courseIn(q)&&
        !open(c.s).some(v=>c.q.split(' ').filter(w=>w.length>4&&!/help|stuck|understand/.test(w)).some(w=>v.title.toLowerCase().includes(w))),
    answer:(m,c)=>{
    const course=c.courseIn(c.q);
    return c.card('ai',[],{text:c.line,courseId:String(course.id)},'Sure. What part of '+(course.shortName||course.name)+'? Your AI can walk you through it.');
  }},
  {id:'make-cards',when:q=>/ make (?:me )?a (?:flash ?)?card /.test(q),answer:(m,c)=>c.card('ai',[],{text:c.line},'Your AI can write them. Then Import puts them in Review.')},
  {id:'bare-thing',when:q=>/^ (?:my )?(?:essay|paper|lab|lab report|report|worksheet|project|reading|presentation|quiz|test|exam) $/.test(q),answer:(m,c)=>{
    const word=c.q.trim().replace(/^my /,'').split(' ').pop(),rows=ranked(c.s).filter(v=>new RegExp(word,'i').test(v.title));
    if(!rows.length)return say(c,'No '+c.q.trim().replace(/^my /,'')+' on your list. Say "add '+c.q.trim().replace(/^my /,'')+' friday" to put one there.');
    return c.card('open',rows.slice(0,3),{itemId:rows[0].id},rows[0].title+', '+whyNow(rows[0],c.s).replace(/^it /,'').replace(/^is /,'')+'.');
  }},
  {id:'only-this',when:q=>/ (?:only|just) (?:want to |wanna |going to |gonna |need to |gotta |have to )?(?:do|work on|focus on|study) /.test(q),answer:(m,c)=>{
    const tail=c.q.replace(/^.*? (?:only|just) (?:want to |wanna |going to |gonna |need to |gotta |have to )?(?:do|work on|focus on|study) /,' '),
      day=dayIn(c.q,c.s)||c.today,
      hit=named(tail,c.s),
      course=c.courseIn(tail);
    if(hit)return c.card('plan',[hit],{local:true,line:'plan',date:day,itemId:hit.id},'');
    return course?c.card('plan',[],{local:true,line:'plan',date:day,courseId:String(course.id)},''):null;
  }},
  // ("study chem", with no chem class here: the timer, for that)
  {id:'study-other',when:(q,line,c)=>{
    const m=/^ (?:study|studying|study for|focus on|time for|work on) (?:my |some )?(\w+) $/.exec(q);
    return m&&R42_SUBJECTS.has(m[1])&&list(c.s.courses).length&&notTaken(m[1],c.s)?m:null;
  },answer:(m,c)=>c.card('focus',[],{minutes:25},'25 minutes on '+m[1]+'.')},
  {
    id:'study-course',
    when:(q,line,c)=>
      /^ (?:study|studying|study for|work on|do|focus on|time for) /.test(q)&&
        !/ (?:layout|view|mode|theme|flash ?cards|cards|deck|room) /.test(q)&&
        q.trim().split(' ').length<=4&&
        !!(c.courseIn(q)||studied(q,c.s)),
    answer:(m,c)=>{
    const course=c.courseIn(c.q)||studied(c.q,c.s),
      kind=kindOf(c.q),
      top=ranked(c.s).find(v=>String(v.courseId)===String(course.id)&&isKind(v,kind)),
      name=course.shortName||course.name;
    if(kind&&!top)return null;
    return top?c.card('focus',[top],{itemId:top.id,minutes:25},'25 minutes on '+top.title+'.'):c.card('focus',[],{minutes:25},'25 minutes on '+name+'.');
  }},
  {id:'study-bare',when:q=>/^ (?:help me study|time to study|study|i need to study|i should study) $/.test(q),answer:(m,c)=>{
    const rows=ranked(c.s),top=rows.find(v=>/\b(?:test|quiz|exam)\b/i.test(v.title))||rows[0];
    return top?c.card('focus',[top],{itemId:top.id,minutes:25},'Start with '+top.title+', 25 minutes.'):c.card('focus',[],{minutes:25},'25 minutes. What are you studying?');
  }},
  {id:'quiz-me',when:q=>/^ (?:quiz me|test me|practice questions|give me practice) $/.test(q),answer:(m,c)=>{
    const top=ranked(c.s).find(v=>/\b(?:test|quiz|exam)\b/i.test(v.title));
    return top?c.card('ai',[top],{itemId:top.id,text:'quiz me on '+top.title},'Your AI can quiz you on '+top.title+'.'):c.card('ai',[],{text:c.line},'What on? Your AI can make the questions.');
  }},
  {id:'pomodoro',when:q=>/^ (?:pomodoro|pomo) $/.test(q),answer:(m,c)=>c.card('focus',[],{minutes:25},'Focus for 25 min.')},
  {id:'stuck',when:q=>/^ (?:this is (?:too |so |really )?(?:hard|impossible|confusing)|too hard|so hard|i am stuck|i am lost|i do not get (?:this|it)|i do not understand(?: this| it)?) $/.test(q),answer:(m,c)=>c.card('ai',[],{text:c.line},'That happens. Tell your AI which part, and it’ll go through it with you.')},
  {id:'gpa',when:q=>/ (?:my )?gpa /.test(q)&&!/ (?:turn|show|hide|open|enable|disable|feature|calculator|where|tools) /.test(q),answer:(m,c)=>say(c,'The GPA calculator can work that out. It’s in Tools.')},
  {id:'bedtime',when:q=>/ (?:sleep|bed|asleep) (?:by|at|around) /.test(q)||/ bedtime (?:is|at) /.test(q)||/ bedtime (?:to |= )?\d/.test(q),answer:(m,c)=>{
    const hm=/ (?:bedtime|bed|sleep|asleep)(?: is| at| to| by| around| =)? (\d{1,2})[ :](\d{2})(?: ?(?:am|pm))? /.exec(c.q);
    let at=hm&&+hm[1]<=23&&+hm[2]<=59?+hm[1]*60+(+hm[2]):clockIn(c.q);
    if(hm&&/ pm /.test(c.q)&&at<720)at+=720;
    if(at===null){const b=/ bedtime (?:to |= )?(\d{1,2})(?::(\d{2}))? /.exec(c.q);if(!b||+b[1]>23||+(b[2]||0)>59)return null;at=+b[1]*60+(+(b[2]||0));}
    if(at<720)at=at===0?at:at+720;
    if(at>=1440)at-=1440;
    const value=hhmm(at);
    return c.card('setting',[],{key:'bedtime',value},'Bedtime '+clockAt(at)+'. Plans stop there.');
  }},
  {id:'lite',when:q=>(/ (?:biscuit|companion|pony) (?:lite|light|lighter)(?: mode| version)? /.test(q)||/ (?:lite|lighter) (?:biscuit|companion|pony) /.test(q))&&!/ light (?:mode|theme) /.test(q)||/ (?:full|smarter|smart|all rules) (?:biscuit|companion|pony) | (?:biscuit|companion|pony) (?:full|smarter|full knowledge) /.test(q),answer:(m,c)=>{
    const lite=!/ (?:full|smarter|smart|more rules|all rules) /.test(c.q)||/ (?:mute|away|off|disable|block|shut|less|fewer|no more) /.test(c.q);
    return c.card('setting',[],{key:'pet.knowledge',value:lite?'lite':'most'},lite?'Biscuit Lite.':'Biscuit Full.');
  }},
  {id:'wake',when:q=>/ wake me /.test(q),answer:(m,c)=>say(c,'I can’t wake you from here. Set an alarm on your phone.')},
  {id:'bigger',when:q=>/^ (?:make (?:it|this|everything|the text|text) (?:bigger|larger|smaller)|bigger text|smaller text|text size) $/.test(q),answer:(m,c)=>c.card('make-it-yours',[],{tab:'look'},'Text size is in Make it yours > Look.')},
  {id:'go-away',when:q=>/^ (?:go away|hide|hide yourself|stop talking|be quiet|shut up|leave me alone) $/.test(q),answer:(m,c)=>c.card('setting',[],{key:'pet.enabled',value:false},'Hide the companion.')},
  {id:'it-how-long',when:q=>/^ how long (?:will|would|does|is|do) (?:it|that|this)(?: take| be)? $/.test(q),answer:(m,c)=>{
    const v=lastOf(c);
    return v?c.card('open',[v],{itemId:v.id},'About '+length(v.minutes)+', my guess.'):say(c,'Which one?');
  }},
  {id:'it-due',when:q=>/^ when is (?:it|that|this)(?: due)? $/.test(q),answer:(m,c)=>{
    const v=lastOf(c);
    return v?c.card('open',[v],{itemId:v.id},v.title+', '+whyNow(v,c.s).replace(/^it /,'').replace(/^is /,'')+'.'):say(c,'Which one?');
  }},
  {id:'it-done',when:q=>/^ (?:(?:i )?(?:have )?(?:just |already |finally )*(?:(?:did|finished|completed|submitted) (?:it|that|this)|(?:turned|handed) (?:it|that|this) in|got (?:it|that|this) done)(?: already)?|(?:i )?(?:have )?(?:just )?(?:submitted|turned in|handed in)|i turned (?:it|that) in|done with (?:it|that)|mark (?:it|that) done) $/.test(q),answer:(m,c)=>{
    const v=lastOf(c);
    return v?c.card('complete',[v],{itemId:v.id},'Mark '+v.title+' done on your list.'):say(c,'Which one?');
  }},
  {id:'it-start',when:q=>/^ (?:start it|start that|do it|do that|focus on it|focus on that|lets do it|let us do it|work on it|work on that) $/.test(q),answer:(m,c)=>{
    const v=lastOf(c);
    return v?c.card('focus',[v],{itemId:v.id,minutes:25},'25 minutes on '+v.title+'.'):say(c,'Which one?');
  }},
  {id:'it-why',when:(q,line,c)=>/^ why $/.test(q)&&!!lastOf(c),answer:(m,c)=>{const v=lastOf(c);return say(c,'Because '+whyNow(v,c.s)+'.');}},
  {id:'something-else',when:q=>/^ (?:something else|anything else|what else|another one|skip it|skip that|not this one|give me another|what is after that|and after that) $/.test(q),answer:(m,c)=>{
    const rows=ranked(c.s),v=lastOf(c),next=rows[Math.max(0,rows.findIndex(r=>r.id===v?.id)+1)]||rows[0];
    return next?c.card('open',[next],{itemId:next.id},next.title+', because '+whyNow(next,c.s)+'.'):say(c,'That is everything right now.');
  }},
  {id:'no-context',when:(q,line,c)=>fresh(c)&&/^ (?:not that one|the other one|that one|this one|the first one|the second one|no the other one) $/.test(q),answer:(m,c)=>say(c,'Which one do you mean?')},
  {id:'yes',when:q=>/^ (?:yes|yeah|yep|yup|sure|k|sounds good|ok fine|okay fine|fine) $/.test(q),answer:(m,c)=>say(c,'Okay. What do you want to do?')},
  {id:'no',when:q=>/^ (?:no|nope|nah|not now|maybe later|later|no thanks) $/.test(q),answer:(m,c)=>say(c,'Okay. I’m here if you need me.')},
  {id:'thanks',when:q=>/^ (?:thanks|thank you|thx|ty|tysm|thanks biscuit|thank you so much) $/.test(q),answer:(m,c)=>say(c,'You are welcome.')},
  {id:'huh',when:q=>/^ (?:what|huh|why|how|when|hmm|hm|idk|i do not know|ok then|umm|um|uh) $/.test(q),answer:(m,c)=>say(c,'I didn\u2019t catch that. Try a course name, "hw" or "plan tonight".')},
  // what should I do
  {id:'long-overdue',when:q=>/ (?:ignore|skip|forget|hide) (?:the |all |my )*(?:old|missing|overdue|late) /.test(q),answer:(m,c)=>say(c,'Old missing work already stays out of your plans. Say “catch up” if you want it back.')},
  {
    id:'catch-up',
    when:q=>/ (?:catch(?:ing)? up|catch me up|caught up|old homework|missing work|overdue work|late work) /.test(q)&&!/ (?:what|how many|how much) /.test(q),
    answer:(m,c)=>c.card('plan',[],{local:true,line:c.line+' catch up',...(dayIn(c.q,c.s)?{date:dayIn(c.q,c.s)}:{})},'Plan your missing work.')
  },
  {
    id:'hardest',
    when:q=>!R42_RANK.test(q)&&(/ (?:hardest|biggest|toughest|longest|worst|most important|heaviest|main) (?:thing|one|task|assignment|work|homework)?/.test(q)||/ (?:worth the most|worth most|most points) /.test(q))&&(/ (?:what|which|whats) /.test(q)||/^ (?:my |the )?(?:biggest|hardest|heaviest|longest|toughest) /.test(q)),
    answer:(m,c)=>{
    const now=stamp(c.s.now)||Date.now(),
      soon=open(c.s).filter(v=>v.dueAt===null||v.dueAt>=now&&v.dueAt-now<=8*DAY),
      pts=v=>Number(v.points??v.pointsPossible)||0,
      top=soon.sort((a,b)=>pts(b)-pts(a)||b.minutes-a.minutes)[0];
    return top?
      c.card('open',[top],{itemId:top.id},top.title+' looks biggest'+(top.points?', '+top.points+' points':'')+'. About '+length(top.minutes)+', and '+whyNow(top,c.s)+'.'):
      say(c,'Nothing big is coming up.');
  }},
  {id:'how-much',when:q=>/ how (?:much|many) (?:work|homework|stuff|things|assignments)? ?(?:do i have|is left|have i got|left|is there)? /.test(q)&&/ (?:work|homework|stuff|things|assignments|left|due|have) /.test(q)||/ am i behind /.test(q)||/ how (?:busy|bad) /.test(q)||/^ (?:am i doing (?:ok|okay|alright|fine)|how am i doing) $/.test(q),answer:(m,c)=>{
    const now=stamp(c.s.now)||Date.now(),
      week=c.q.includes('week')?7:c.q.includes('tomorrow')||c.q.includes('today')||c.q.includes('tonight')?2:7,
      cal=local(c.s),
      rows=open(c.s),
      wk=t2Window(' this week ',c.s),
      soon=rows.filter(v=>v.dueAt!==null&&v.dueAt>=now&&(week===2&&cal?cal(v.dueAt).day<=addDays(c.today,1):wk.span==='week'?v.dueAt<wk.to:v.dueAt-now<=7*DAY)),
      late=rows.filter(v=>v.dueAt!==null&&v.dueAt<now&&v.dueAt>=now-7*DAY),
      total=soon.reduce((n,v)=>n+v.minutes,0),
      span=week===7?'this week':'by tomorrow';
    if(!soon.length&&!late.length)return say(c,'You are clear '+span+'.');
    return c.card(
      'find',
      soon.slice(0,3),
      {},
      (/ am i behind /.test(c.q)?(late.length?'A little. ':'No. '):/ (?:am i doing|how am i doing) /.test(c.q)?(late.length?'Mostly. ':'You are on track. '):'')+
        (soon.length?soon.length+' thing'+(soon.length===1?'':'s')+' due '+span+', about '+length(total)+' of work.':'Nothing due '+span+'.')+
        (late.length?' '+late.length+' from this past week still open.':''),
      {answerKind:'mind',listRows:[...late,...soon]});
  }},
  {
    id:'have-time',
    when:q=>/^ (?:i (?:only |just )?have|i have got|i got|got|only have|only got) (?:about |like |around )?\d+(?:\.\d+)? ?(?:min|hour|h)(?: left| free| to spare)? $/.test(q),
    answer:(m,c)=>c.card('plan',[],{local:true,line:c.line,minutes:minutesIn(c.q)},'')
  },
  {id:'quick',when:q=>/ (?:something|anything|what is) (?:quick|short|easy|small|fast) /.test(q)||/ (?:quickest|easiest|shortest|smallest|fastest) /.test(q)||/ what can i (?:finish|do|get done) (?:in|with|before) /.test(q)||/ (?:quick|easy) (?:win|one|thing|task) /.test(q),answer:(m,c)=>{
    if(/ (?:quickest|easiest|shortest|smallest|fastest) /.test(c.q)){
      const small=ranked(c.s).sort((a,b)=>a.minutes-b.minutes)[0];
      return small?c.card('focus',[small],{itemId:small.id,minutes:small.minutes},small.title+', about '+length(small.minutes)+'.'):say(c,'Nothing to do right now.');
    }
    const room=minutesIn(c.q)||(/ before /.test(c.q)?45:20),rows=ranked(c.s),fit=rows.filter(v=>v.minutes<=room);
    if(!fit.length){
      const small=rows.slice().sort((a,b)=>a.minutes-b.minutes)[0];
      return small?
        c.card('focus',[small],{itemId:small.id,minutes:room},'Nothing fits in '+length(room)+' whole. '+small.title+' is closest, about '+length(small.minutes)+'. Want to start it?'):
        say(c,'Nothing to do right now.');
    }
    return c.card('focus',[fit[0]],{itemId:fit[0].id,minutes:fit[0].minutes},fit[0].title+' fits, about '+length(fit[0].minutes)+'.'+(fit[1]?' Or '+fit[1].title+'.':''));
  }},
  {id:'what-now',when:q=>/ (?:what to do(?: now| next| first| tonight| today)?|what (?:can|could) i (?:do|work on|start)|what should i (?:do|work on|start)|what do i (?:do|work on|start)|what (?:is |to do )?next|where (?:do|should) i start|i do not know (?:where to start|what to do)|what first|help me (?:start|get started|decide)|what now|where to start|what is first|what should i (?:do )?(?:next|first|now)|what is worth doing|what is worth doing first|(?:which one|what) matters most|what is most urgent) /.test(q),answer:(m,c)=>{
    if(!/ (?:do|doing|work|start|begin|tackle|plan|schedule|study|focus|get started|decide) /.test(c.q))return nextUp(c.s,c);
    const when=dayIn(c.q,c.s);
    if(when&&when!==c.today)return c.card('plan',[],{local:true,line:'plan',date:when},'');
    const rows=ranked(c.s),top=rows[0];
    if(!top)return c.card('plan',[],{local:true,line:c.line},'Nothing urgent. Tonight is yours.');
    const after=rows.slice(1,3).map(v=>v.title);
    return c.card(
      'plan',
      rows.slice(0,3),
      {local:true,line:c.line},
      'Start with '+top.title+', because '+whyNow(top,c.s)+(top.minutes?'. About '+length(top.minutes):'')+'.'+(after.length?' Then '+after.join(', then ')+'.':''));
  }},
  // their own work, Canvas knows nothing about it
  {id:'own-work',when:(q,line,c)=>{
    if(R9_CH_THING.test(q))return false;
    if(/ (?:do|does|did) not (?:even |really )?(?:have|need|got|want) to /.test(q))return false;
    const add=new RegExp('^ '+OWN_LEAD+'[: ]+\\S').test(q)&&
      !/^ add \d+ ?(?:min|hour) to /.test(q)&&
      !/^ add a card /.test(q)&&
      !/ (?:module|widget|feature|to home|on home|(?:home|sticky) notes?|(?:my |the )?home (?:page|screen)) | (?:first|last) $| put .* (?:back|(?:back )?to (?:the )?(?:defaults?|normal|(?:how|the way) it was)) $/.test(q)&&
      !NOTE_LINE.test(q),
      said=!ASKS.test(q)&&!/^ (?:do|did) (?:i|we|you|they) /.test(q)&&new RegExp('(?:^| )(?:i (?:have|need|want|got|should|must|am going) to|i have got to|need to|have to|want to|going to|i will|i should|i plan to|i must) (?:'+STUDY+') ').test(q),
      gave=!/ due (?:on |by |this )?sat | act (?:\d|i+ |iv |v |one |two |three |four |five )|^ (?:open|show|find|when|where|go to|take me|pull up|bring up|see) /.test(q)&&new RegExp(' (?:my )?(?:tutor|coach|mom|dad|parent|teacher|counselor|sat|act|ap) ').test(q)&&new RegExp(' (?:'+THINGS+') ').test(q);
    return add||said||gave||HAVE.test(q)&&!/ (?:grade|plan) /.test(q)||CHORE.test(q)&&!named(q,c.s)&&!c.courseIn(q);
  },answer:(m,c)=>{
    const typed=' '+String(c.line).replace(/[.!?]+$/,'').replace(/\s+/g,' ').trim()+' ',low=text=>text.toLowerCase();
    let text=typed.trim().replace(/^(?:(?:please|pls|can you|could you|would you|hey|ok|okay|biscuit),? )+(?=(?:task|add|put|new|todo|to do|remember)\b)/i,'').replace(/^(?:task|add (?:a )?task|add|put|new task|new|todo|to do|remember to do|write down)[: ]+/i,'').replace(/^(?:also )?i still (?:have|need|got) to (?:do (?:the |my )?)?/i,'').replace(/^(?:also )?(?:i (?:have|need|want|got|should|must|am going) to|i have got to|i've got to|need to|have to|gotta|want to|wanna|going to|i will|i should|i plan to|i must)\s+/i,'').replace(
      /^(?:i have|i got|i've got|we have|we got)\s+/i,
      '').replace(
      / (?:to my (?:(?:study|homework|school) )?(?:list|plan|planner|schedule|todo)|on my (?:list|plan|planner))\b/i,
      '').replace(
      /^(?:my\s+)?(?:\w+\s+)?(?:gave|assigned|set|told)\s+(?:me\s+|us\s+)?(?:to\s+)?(?:a|an|some|the)?\s*/i,
      '').replace(
      /\s+(?:that|which|it)\s+(?:is not|isn't|isnt)\s+(?:on|in)\s+canvas\b/i,
      '').replace(
      /,?\s+due\s+/i,
      ' by ');
    const read=ownRead(text,c),q=spell(text),minutes=minutesIn(q),tonight=/ (?:tonight|tn|tonite) /.test(q),day=read?read.day:dayIn(q,c.s),at=read?read.at:clockIn(q);
    text=(read?read.name:cleanName(' '+text+' ')).replace(/^(?:a|an|the|my|some)\s+/i,'').replace(/^(?:work on|do|finish|complete|start)\s+(?:my\s+|the\s+)?/i,'').replace(
      /,\s*(?:about|around|like)\s+/i,
      ', ').replace(
      /[,\s]+$/,
      '');
    if(!text||text.length<3)return null;
    if(/^(?:task|something|thing|item|todo|reminder)$/i.test(text))return say(c,/reminder/i.test(text)?'Say "remind me to bring goggles tomorrow".':'What should I add? Like “add read chapter 5 tomorrow”.');
    const giver=/^(?:my\s+)?(tutor|coach)\b/i.exec(typed.trim())?.[1];
    if(giver&&/^(?:homework|work|problems)$/i.test(text))text=giver+' '+text.toLowerCase();
    text=text.replace(/\b(sat|act)\b(?= prep| test| practice)/gi,w=>w.toUpperCase());
    // work Canvas already has goes on the plan as that work
    const of=read?.courseId?list(c.s.courses).find(v=>String(v.id)===read.courseId):null,
      words=low(text).split(/[^a-z0-9]+/).filter(w=>
        (w.length>2||/^(?:\d+|cs|pe|ss|la|qr)$/.test(w))&&!/^(?:work|homework|finish|study|read|write|start|complete|review|practice|the|for|and|with|from|about|that|this|hw)$/.test(w)&&!(of&&r42CourseWord(of,w,c.s)&&!/^\d+$/.test(w))),
      hit=words.length?
        open(c.s).find(v=>(!of||String(v.courseId)===String(of.id))&&(t=>words.every(w=>t.some(x=>x===w||w.length>3&&x.includes(w))))(v.title.toLowerCase().split(/[^a-z0-9]+/))):
        null;
    if(hit)return null;
    const name=firstUp(text),
      est=read?.estimate||minutes||(/\b(?:essay|paper(?! worksheet)|project|lab|report)\b/i.test(text)?60:/\b(?:test|exam|quiz|reading)\b/i.test(text)?35:30),
      course=read?.courseId?list(c.s.courses).find(v=>String(v.id)===read.courseId):null,
      when=read?.repeat?
        everyWords(read.repeat)+(at!==null?' '+whenWords('',at,c.s):''):
        (read?.due?'due ':'')+(tonight&&at===null?'tonight':farDay(day,c)?farDay(day,c)+(at!==null?' '+whenWords('',at,c.s):''):whenWords(day,at,c.s));
    return c.card(
      'task',
      [],
      {
        name,
        day:day||'',
        estimate:est,
        ...(at!==null?{at:String(Math.floor(at/60)).padStart(2,'0')+':'+String(at%60).padStart(2,'0')}:{}),
        ...(course?{courseId:String(course.id)}:{}),
        ...(read?.repeat?{repeat:read.repeat}:{}),
        ...(read?.due?{due:true}:{}),
        ...(read?.priority?{priority:read.priority}:{})
      },
      'Add to your list: '+name+(course?', '+(course.shortName||course.nickname||course.name):'')+(when.trim()?', '+when.trim():'')+', about '+length(est)+'.',
      {understanding:{step:'understanding',reason:'own-work'},...(read?.estimate||minutes?{lengthSaid:true}:{})});}},
  // the day is theirs: things they have on
  {
    id:'around-event',
    when:q=>new RegExp(' (?:'+EVENTS+') ').test(q)&&/ (?:at|from|until|till) (?:\d|noon)| \d{1,2}(?::\d{2})? ?(?:am|pm) /.test(q)&&!/ (?:remind|open|find|where|due) /.test(q)&&!/ shift [a-z ]+ to /.test(q)||/ (?:i have work|i work|i have a shift|i am working|working) (?:at|from|until|till|tonight|tomorrow) /.test(q),
    answer:(m,c)=>{
    const at=clockIn(c.q),day=dayIn(c.q,c.s)||c.today,name=eventName(c.q),cal=c.wall;
    if(at===null||!cal)return null;
    const start=cal(day,at),end=start+HOURS_FOR(c.q)*MIN,fields={local:true,line:'plan '+(day===c.today?'today':'tomorrow'),date:day,avoid:[{start,end}]};
    return c.card('plan',[],fields,'',{lead:firstUp(name)+' '+whenWords(day,at,c.s)+', noted. '});
  }},
  // done already
  {id:'done-by-day',when:q=>/ (?:i (?:already )?(?:did|finished|completed|turned in|submitted|handed in|am done with)|already did|done with) .*(?:sun|mon|tues?|wed|thu|thur|thurs|fri|sat)[a-z]* /.test(q),answer:(m,c)=>{
    const word=/ (sunday|monday|tuesday|wednesday|thursday|friday|saturday|sun|mon|tues?|wed|thu|thur|thurs|fri|sat) /.exec(c.q)?.[1]?.slice(0,3),
      rows=open(c.s).filter(v=>new RegExp('\\b'+word,'i').test(v.title));
    if(!rows.length)return null;
    if(rows.length===1)return c.card('complete',rows,{itemId:rows[0].id},'Mark '+rows[0].title+' done on your list.');
    return c.card('find',rows,{},'Which one? '+rows.length+' have that name.',{answerKind:'mind'});
  }},
  {id:'done-item',when:q=>/ (?:i (?:already )?(?:did|finished|completed|turned in|submitted|handed in)|i am done with|already did|i have done|done with|mark) /.test(q)&&!/ (?:did i|have i|personal|my own|todo|task) /.test(q)&&!/ (?:how|what|when) /.test(q),answer:(m,c)=>{
    const hit=named(c.q,c.s);
    if(hit)return c.card('complete',[hit],{itemId:hit.id},'Mark '+hit.title+' done on your list.');
    return / (?:that|it) /.test(c.q)&&fresh(c)?say(c,'Which one?'):null;
  }},
  {id:'missed',when:q=>/ (?:what did i miss|what did i forget|did i (?:miss|forget) anything|what have i missed|what am i missing|anything i missed|what is missing|what do i owe) /.test(q),answer:(m,c)=>{
    const now=stamp(c.s.now)||Date.now(),late=open(c.s).filter(v=>v.dueAt!==null&&v.dueAt<now).sort((a,b)=>b.dueAt-a.dueAt);
    if(!late.length)return say(c,'Nothing missing. Nice.');
    const days=Math.max(1,Math.round((now-late[0].dueAt)/DAY));
    return c.card('find',late.slice(0,3),{},late.length+' still open. The newest is '+late[0].title+', '+days+' day'+(days===1?'':'s')+' late.',{answerKind:'mind'});
  }},
  {id:'study-plan',when:q=>/ (?:study plan|study schedule|plan .*study|prepare for|prep for|get ready for|study for) /.test(q)&&/ (?:a day|every day|each day|per day|daily|plan|schedule) /.test(q),answer:(m,c)=>{
    const words=c.q.split(' ').filter(w=>w.length>3),rows=open(c.s).filter(v=>v.dueAt!==null),hit=rows.map(v=>{
      const t=' '+v.title.toLowerCase().replace(/[^a-z0-9]+/g,' ');
      return {v,n:words.filter(w=>t.includes(' '+w)).length};
    }).sort((a,b)=>b.n-a.n)[0];
    if(!hit||!hit.n)return null;
    const now=stamp(c.s.now)||Date.now(),
      days=Math.max(1,Math.floor((hit.v.dueAt-now)/DAY)),
      sessions=Math.min(5,days),
      each=minutesIn(c.q)||30,
      from=addDays(c.today,1),
      until=addDays(c.today,sessions);
    return c.card(
      'plan',
      [hit.v],
      {itemId:hit.v.id,date:from,endDate:until,minutes:each},
      hit.v.title+' is in '+days+' day'+(days===1?'':'s')+'. '+length(each)+' a day for '+sessions+' day'+(sessions===1?'':'s')+', starting tomorrow.');
  }},
  {id:'order',when:(q,line,c)=>/ (?:first|then|before) /.test(q)&&/^ (?:do |plan |start with |i will do |i want to do )/.test(q)&&c.coursesIn(q).length>=2,answer:(m,c)=>{
    const ids=c.coursesIn(c.q).map(v=>String(v.id));
    return c.card('plan',[],{local:true,line:'plan tonight',order:ids},'');
  }},
  {id:'how-to',when:q=>/ (?:how (?:do|can|could|would) i|how to|where (?:do|can|is|are) (?:i|the|my)?|can i) /.test(q)&&!/ where can i change /.test(q)&&WHERE.some(([re])=>re.test(q)),answer:(m,c)=>{
    const [,path,tab]=WHERE.find(([re])=>re.test(c.q));
    return c.card('none',[],{},'Make it yours > '+path+'.',{choices:[{label:'Open it',action:'make-it-yours',fields:{tab}}]});
  }},
  // course questions
  {
    id:'course-work',
    when:(q,line,c)=>
      (/ (?:anything|what is|whats|what do i have|do i have|what (?:is )?due|when is the|what about|how about) /.test(q)||q.trim().split(' ').length===1&&c.onlyCourse(q))&&
        !!c.courseIn(q)&&
        !/ (?:grade|teacher|who|where is the page|syllabus) /.test(q),
    answer:(m,c)=>{
    const course=c.courseIn(c.q),
      bare=c.q.trim().split(' ').length===1,
      now=stamp(c.s.now)||Date.now(),
      kind=kindOf(c.q),
      rows=open(c.s).filter(v=>String(v.courseId)===String(course.id)&&isKind(v,kind)&&(v.dueAt===null||v.dueAt>=now-7*DAY)).sort((a,b)=>
        (a.dueAt??Infinity)-(b.dueAt??Infinity)),
      name=course.shortName||course.name;
    if(kind&&!rows.length)return null;
    if(!rows.length){
      const old=open(c.s).filter(v=>String(v.courseId)===String(course.id)).length,word=old?'Nothing new in '+name+'. '+old+' older item'+(old===1?'':'s')+' still open.':'Nothing open in '+name+'.';
      return bare?c.card('navigate',[{id:String(course.id),title:course.name,kind:'course',courseId:String(course.id)}],{tab:'course',courseId:String(course.id)},word):say(c,word);
    }
    const first=rows[0],when=first.dueAt===null?'':whyNow(first,c.s).replace(/^it /,'').replace(/^is /,'');
    const line=name+': '+first.title+(when?', '+when:'')+'.'+(rows.length>1?' '+(rows.length-1)+' more after that.':'');
    return bare?
      c.card('navigate',[{id:String(course.id),title:course.name,kind:'course',courseId:String(course.id)},...rows.slice(0,2)],{tab:'course',courseId:String(course.id)},line):
      c.card('open',rows.slice(0,3),kind&&/ (?:when|due) /.test(c.q)&&first.dueAt!==null?{itemId:first.id,answerField:'dueAt',dueAt:first.dueAt}:{itemId:first.id},line);
  }},
  // the readings above, after every older rule
  {id:'r42-course',when:(q,line,c)=>r42Course(q,line,c.s),answer:(m,c)=>r42CourseAnswer(m,c)},
  {id:'r42-next-due',when:q=>/^ (?:what is |when is )?(?:my |the )?(?:very )?next (?:deadline|due date|thing due|due|assignment due|thing i have due)(?: please)? $/.test(q),answer:(m,c)=>nextUp(c.s,c)},
  {id:'r42-missing',when:q=>R42_MISSED.test(q)&&q.trim().split(' ').every(w=>R42_MISSED_WORDS.has(w)),answer:(m,c)=>{
    const now=stamp(c.s.now)||Date.now(),late=open(c.s).filter(v=>v.dueAt!==null&&v.dueAt<now).sort((a,b)=>b.dueAt-a.dueAt);
    return late.length?r42List(c,late,'not turned in yet','Not turned in yet'):say(c,'Nothing missing. Everything due so far is in.');
  }},
  {id:'r42-behind',when:q=>/ (?:am i|i am|are you sure i am|you sure i am) (?:not |really |falling |getting |so |too |way )*behind /.test(q),answer:(m,c)=>{
    const r=RULES.find(x=>x.id==='how-much').answer(m,{...c,q:' am i behind '});
    if(r)r.understanding={step:'understanding',reason:'mind:how-much'};
    return r;
  }},
  {
    id:'r42-plan-make',
    when:q=>/^ (?:(?:can you|could you|please) )?(?:make|give|build|create|write|set up|do) (?:me )?(?:a |my |the )?(?:study )?plan (?:for )?(?:my |the )?(?:today|tonight|tomorrow|this evening|this afternoon|week|this week|whole week)?(?: please)? $/.test(q),
    answer:(m,c)=>/ week /.test(c.q)?RULES.find(r=>r.id==='plan-week').answer(m,{...c,q:' plan my week '}):(()=>{
    const word=/ (today|tonight|tomorrow) /.exec(c.q)?.[1]||(/ (?:evening|afternoon) /.test(c.q)?'tonight':'today'),day=dayIn(' '+word+' ',c.s);
    return c.card('plan',[],{local:true,line:'plan '+word,...(day?{date:day}:{})},'');
  })()},
  {id:'r42-work-list',when:(q,line,c)=>r42WorkList(q,line,c),answer:(m,c)=>r42WorkAnswer(m,c)},
  {id:'r42-grade-of',when:(q,line,c)=>r42GradeOf(q,line,c.s),answer:(m,c)=>r42GradeAnswer(m,c)},
  {id:'r42-grade-rank',when:q=>R42_RANK.test(q),answer:(m,c)=>r42RankAnswer(m,c)},
  {id:'r42-study-for',when:q=>r42StudyFor(q),answer:(m,c)=>r42StudyAnswer(m,c)},
  {id:'r42-annc',when:(q,line,c)=>r42Annc(q,line,c.s),answer:(m,c)=>r42AnncAnswer(m,c)},
 ];

 function think(line,s,session={},tools={}){KIND_GROUPS=new Map(list(s?.assignmentGroups).map(g=>[String(g.id),String(g.name||'')]));
  const q=spell(line);
  if(q.length>220)return null;
  if(/^\s*(?:note\b|notes\b|write down\b|(?:save|write|keep)\b[^:]{0,30}\bnotes?\b)/i.test(String(line))||/^ (?:put|add) /.test(q)&&NOTE_LINE.test(q))return null;
  const cal=local(s),now=stamp(s.now)||Date.now(),part=cal?cal(now):null,courseIn=text=>{
    for(const v of list(s.courses)){
      const names=[v.shortName,v.name,v.course_code].filter(Boolean).map(n=>String(n).toLowerCase().replace(/^cl\s+/,'').replace(/[:\-].*$/,'').trim());
      for(const n of names){
        if(n.length>=3&&text.includes(' '+n+' '))return v;
        for(const word of n.split(/\s+/))
          if(word.length>=4&&!/^(?:semester|literature|advanced|honors|intro|introduction|course|class)$/.test(word)&&(text.includes(' '+word+' ')||text.includes(' '+word.slice(0,4)+' ')))return v;
      }
    }
    return null;
  };
  const ctx={
    ...tools,
    s,
    q,
    line:String(line),
    session,
    onlyCourse:text=>
      list(s.courses).filter(v=>
        [v.shortName,v.name,v.course_code].filter(Boolean).some(n=>
          String(n).toLowerCase().replace(/^cl\s+/,'').split(/[\s:\-]+/).some(w=>w.length>=3&&w.startsWith(text.trim().slice(0,Math.max(3,text.trim().length)))))).length===1,
    name:s.pet?.name||s.settings?.pet?.name||'Biscuit',
    turn:Number(session?.turn)||Math.floor(now/60000),
    minute:part?part.minute:720,
    today:part?part.day:'',
    courseIn,
    coursesIn:text=>list(s.courses).map(v=>({v,at:(()=>{
    let best=-1;
    for(const n of [v.shortName,v.name].filter(Boolean)){
      const word=String(n).toLowerCase().replace(/^cl\s+/,'').split(/[\s:\-]+/)[0];
      if(word.length>=4){const i=text.indexOf(' '+word.slice(0,4));if(i>=0&&(best<0||i<best))best=i;}
    }
    return best;
  })()})).filter(r=>r.at>=0).sort((a,b)=>a.at-b.at).map(r=>r.v),wall:(day,minute)=>load('CanvasHarnessAgentClock','./agent-clock.js')?.wall?.(day,minute,s.timeZone||'America/New_York')};
  for(const rule of RULES){
    let hit=false;
    try{hit=rule.when(q,String(line),ctx);}catch{continue;}
    if(!hit)continue;
    const card=rule.answer(hit,ctx);
    if(card){card.understanding={step:'understanding',reason:'mind:'+rule.id,...card.understanding};return card;}
  }
  return null;
 }
 function nextUp(s,c){
   const now=stamp(s.now)||Date.now(),
     rows=open(s).filter(v=>v.dueAt!==null&&v.dueAt>=now).sort((a,b)=>a.dueAt-b.dueAt),
     late=open(s).filter(v=>v.dueAt!==null&&v.dueAt<now&&v.dueAt>=now-7*DAY);
   if(!rows.length)
     return c.card(
       'none',
       [],
       {},
       'Nothing is due ahead right now.'+(late.length?' '+late.length+' still open from the past week.':''),
       {answerKind:'mind',understanding:{step:'understanding',reason:'mind:next-up'}});
  const when=v=>{
    const zone=s.timeZone||'America/New_York',cal=local(s),d=cal?Math.round((Date.parse(cal(v.dueAt).day+'T12:00Z')-Date.parse(cal(now).day+'T12:00Z'))/DAY):null;
    return (d===0?'today':d===1?'tomorrow':new Date(v.dueAt).toLocaleDateString('en-US',{timeZone:zone,weekday:'long',month:'short',day:'numeric'}))+
      ' at '+
      new Date(v.dueAt).toLocaleTimeString('en-US',{timeZone:zone,hour:'numeric',minute:'2-digit'});
  },nm=v=>v.title+(courseName(v,s)?' ('+courseName(v,s)+')':''),top=rows.slice(0,3);
  return c.card(
    'find',
    top,
    {},
    'Next: '+nm(top[0])+', '+when(top[0])+'.'+(top.length>1?' Then '+top.slice(1).map(v=>nm(v)+', '+when(v)).join('; ')+'.':'')+(late.length?' Also still open: '+late.length+' from the past week.':''),
    {answerKind:'mind',listRows:top,listTitle:'Next up',understanding:{step:'understanding',reason:'mind:next-up'}});}
 const api={
   everyWords,
   timerNow,
   strayLength,
   strayLook,
   strayPapers,
   strayMake,
   think,
   spell,
   ranked,
   RULES,
   nextUp,
   offers,
   offerPage,
   offerCard,
   dayCard,
   early,
   finishCard,
   strayDone,
   ownLate,
   courseGrade,
   isClassGrade,
   outOf,
   gradeAsk,
   gradeCard,
   newGradesCard,
   strayGrade,
   strayPlace,
   studyAsk,
   petName,
   mend,
   dueWindow,
   dueList,
   courseWork,
   courseOfLine,
   courseNamed,
   misspeltCourse,
   kindOf,
   courseWord:r42CourseWord
 };
 root.ReserveBiscuitMind=api;
 if(typeof module==='object'&&module.exports)module.exports=api;
})(globalThis);
