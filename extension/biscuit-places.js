/* Biscuit's sense of place: which part of Canvas Harness a line is about, when the student does not know its name.
   "need physics files on usb" is Save files, "why 31 collisions lab" is the teacher's Feedback, "black screen after sunset"
   is the hours of the dark page. A line is read for its ideas (SAYS below: something to take away, many of them, a time of
   day …), and a place is meant when two or three of its ideas stand together. One idea alone is somebody else's line, and so
   is a line that names another job (a task to add, a personal reminder, one file, one piece of work).
     read(line, s, session)    {place, course, work, word, hours, …} or null; no page, no storage, no clock of its own
     reply(reading, s, card)   the card: the answer, with the door of the place itself
   He opens places and says what is there. Nothing is switched, linked, handed in or saved without the student's press. */
(function(root){
 'use strict';
 const load=(name,file)=>root[name]||(typeof module==='object'&&module.exports?require(file):null);
 const Mind=()=>load('ReserveBiscuitMind','./biscuit-mind.js');
 const list=v=>Array.isArray(v)?v:[],str=v=>v==null?'':String(v),words=t=>t.trim().split(/\s+/);
 // one test for a list of words and phrases ("due date, deadlines?"), anywhere in a spelled-out line
 // (a ~ between two words stands for up to three words of any kind)
 const says=t=>new RegExp(' (?:'+t.trim().split(/\s*,\s*/).join('|').replace(/ ~ /g,'(?: [^ ]+){0,3} ')+') ');

 // ---------------------------------------------------------------- the ideas
 const SAYS={
  // another job altogether, asked for in the first words
  job:'zzz',
  teacher:'teacher, mr, mrs, ms, miss, dr, coach',they:'she, he, they',
  somebody:'anyone, anybody, someone, somebody, teacher, she, he, they',
  work:'homework, assignment, assignments, essay, essays, lab, labs, quiz, quizzes, test, tests, exam, exams, project, projects, '+
   'paper, papers, report, reports, draft, worksheet, worksheets, problem set, reading response, timeline, sketch, drawing, '+
   'presentation, work, midterm, final, finals, dbq, outline, poster, portfolio, prelab, classwork, tasks?, stuff, assn',
  thing:'anything, something, everything, things, stuff, what, any, new, which, how many, how much',
  marks:'grades?, scores?, marks, gpa, percents?, percentages?, averages?',
  // the next thing due, and the flag he carries for it
  flag:'flags?',pet:'pony, horse, biscuit, companion, pet, him, he, his, she, her',
  due:'due, deadlines?, due dates?, turn in, hand in',
  soonest:'nearest, closest, soonest, earliest, most urgent, coming up soon',
  // a course's files taken away
  files:'files, pdfs, slides, slideshows?, slide decks?, powerpoints?, power points?, pptx?s?, docs, documents, handouts?, hand outs?, '+
   'materials, worksheets, readings, packets, attachments, resources, uploads, lecture notes, lectures, class notes, study guides',
  file:'file, pdf, slide, worksheet, reading, doc, document',
  loose:'stuff, things, content, everything, notes, all of it, all of them, work, it all, course, class',
  many:'all, every, everything, each, whole, entire, bulk, mass, batch, multiple, at once, one go, together, same time, one by one, '+
   'one at a time, one folder, full set, the lot, both',
  away:'download, downloads, downloading, downloaded, dl, export, exporting, backup, backups, back up, backed up, backing up, archive, offline',
  carry:'usb, usb stick, flash ?drive, thumb ?drive, memory stick, hard ?drive, external drive, no wifi, no internet, no wi fi, '+
   'no connection, no signal, without wifi, without internet, have no internet, has no internet, on the plane, on a plane, on the flight, '+
   'on the bus, on the train, (?:in|on|to|onto) my (?:computer|laptop|desktop|drive), to keep',
  zip:'zips?, zipped, zipping, unzip, zip files?',
  take:'save, saving, grab, copy, keep, pull, get, getting, have, put, give, need, want, store, collect, gather, take',
  look:'open, show, see, view, find, where, search, look, read',
  // what a teacher wrote on handed-in work
  comment:'comments?, commented, feedback, feed back, critiques?, remarks?, annotations?, corrections?',
  wrote:'left, wrote, write, written, said, say, says, marked, thought, think, thinks, responded?, response, replied, reply',
  // a notice before work is due
  alert:'alerts?, alerted, notifications?, notify, notifies, notified, notices, (?:due|deadline|homework|a|the|any|get|no) notice, heads up, warnings?, warn, warns, warned',
  noise:'pings?, beeps?, buzz, buzzes, nudges?, nag, nags, alarms?, pop ?ups?, popping up',
  remind:'remind, reminds, reminders?, reminding',
  before:'before, ahead, early, earlier, in advance, in time, on time, too late, its late, it is late, is late, last minute, beforehand, '+
   'morning of, until its due',
  // a word inside the course's pages
  // a grade that is only imagined
  suppose:'if, suppose, assuming, lets say, would, could, will, can, possible, worth it, still, how bad, how badly',
  grade:'grades?, averages?, overall, percent, class grade',
  // rings of the week
  ring:'rings?, circles?, donuts?, wheels?, round things?, progress, progress bars?',
  done:'done, finished, completed?, through, caught up',
  span:'week, today, weekly, daily, day, tonight, so far',
  // news
  newsy:'posted, added, graded, changed, moved, updated, put up, uploaded, assigned, released, published, pushed back, extended, rescheduled, postponed',
  // light and dark
  dark:'dark, darker, darkness, black, dims?, dimmer, dimmed',
  bright:'bright, brighter, blinding, light mode, too light, burns?, hurts? my eyes, eyes hurt, light',
  auto:'auto, automatic, automatically, schedule, scheduled, by itself, on its own, itself, timer, by the clock, clock, every ?night, '+
   'each night, nightly, every ?day, hours, by time, time based, on a schedule',
  sundown:'at night, nights?, evenings?, sunset, sundown, sun sets?, sun goes down, sun is down, dusk, bed ?time, after dinner, after dark, '+
   'when it is dark, gets dark, late at night, sunrise, in the morning, after school',
  // a screen other people see
  share:'screen ?shar(?:e|ing), shar(?:e|ing) (?:my |the |a |our )?screen, cast, casting, airplay, mirroring, projector, projecting, projected, '+
   'smart ?board, on the board, streaming, screenshots?, screen ?record(?:ing)?, recording, record my screen, demo mode, presentation mode, '+
   'presenter mode, on the tv, to the tv, on tv',
  presenting:'presenting, i present, we present, my presentation is, while presenting',
  call:'zoom, google meet, gmeet, meet, teams, teams call, discord, facetime, on a call, video call, zoom call',
  others:'others, other people, people, everyone, everybody, nobody, no one, anyone, anybody, someone, friends?, mom, dad, parents?, moms, dads, '+
   'classmates?, brother, sister, roommate, whole class, kids?, they, over my shoulder, behind me',
  seen:'see, sees, seeing, look, looks, looking, watch, watching, peek, coming, visible, showing',
  hide:'hide, hides, hiding, hidden, cover, covers, blur, blurs, blurred, censor, mask, faked, without, no, not show, not see, '+
   'do not want, remove, private, privacy, privately, secret, anonymous, black out, block, conceal, disguise, nobody sees',
  self:'names?, my info, personal info, personal information, personal details, personal stuff, identity, who i am, private stuff',
  // the same plans on a second computer
  device:'computers?, laptops?, chromebooks?, macbooks?, macs?, imac, pcs?, desktops?, devices?',
  machine:'machines?',
  another:'other, another, second, 2nd, different, new, old, both, two, 2, 3, three, multiple, every, each, next, loaner, borrowed, any',
  whose:'school, home, library, work, moms?, dads?, mothers?, fathers?, brothers?, sisters?, parents?, family, house, friends?, grandmas?, '+
   'roommates?, dorm, office, lab',
  link:'sync, syncs, synced, syncing, connect, connects, connected, connecting, pair, paired, pairing, link, linked, linking, unlink, '+
   'unpair, disconnect, join',
  same:'same, also, too, as well, transfer, move, moving, bring, bring over, carry, carries, copy, import, switch, switching, switched, '+
   'show up, shows up, showing, see, missing, gone, disappeared, not there, not here, is not there, empty, lost, works?, use, using, have, '+
   'get, access, set ?up, log ?in, sign ?in, where, follows?, start over, put, reach, go, goes',
  mine:'plans?, planner, list, lists, to ?dos?, to do lists?, tasks?, notes, stuff, things, everything, settings, it, this, account, homework, '+
   'reminders, study plan, data, progress',
  lost:'missing, gone, disappeared, empty, lost, not there, not here, is not there, not showing, not show up, still there, still here, still, '+
   'does not match, different',
  // another site
  site:'gradescope, google forms?, forms?, turnitin, turn it in, deltamath, delta math, webassign, google classroom, ap classroom, classroom, ixl, '+
   'khan(?: academy)?, desmos, mymathlab, my math lab, pearson, mcgraw(?: hill)?, edpuzzle, quizlet, padlet, flipgrid, flip, aleks, albert, vhl, '+
   'vista higher, noredink, membean, perusall, canva, kahoot, quizizz, nearpod, codehs, replit, google docs?, google drive, drive, drive folder, '+
   'dropbox, onedrive, shared folder, another (?:site|website|page|app), other (?:site|website), outside (?:site|link|tool), '+
   'different (?:site|website|app), on paper'
 };
 const IDEA=Object.fromEntries(Object.entries(SAYS).map(([k,v])=>[k,says(v)]));
 // a personal reminder, a note, a message, a plan, a study session: said in the first words
 IDEA.job=new RegExp('^ (?:can you |could you |i need to |i have to )?(?:remind me|set (?:me )?(?:a |an |the )?(?:reminder|alarm|timer)|add|'+
  'make (?:me )?(?:a |an )?(?:new )?(?:note|task|reminder|plan)|note|write (?:down|me|to|an?)|jot|create|plan|bookmark|pin|rename|name|call|text|'+
  'tell (?!me )|msg|message|email|e mail|start|begin|play|mark|undo|cancel|quiz me|test me|teach me|explain|summari[sz]e|'+
  'help me (?:study|with|write|understand)|study|draft|reply|respond|schedule|wake me) ');

 // ---------------------------------------------------------------- the line, spelled out
 // (after biscuit-mind.js's own list: im, dont, whats, tmrw, hw, pls, hrs)
 // "lights off at 10", "turn off the lights", "lights on at 7": the page, dark and light (a whole line of it, never a title's words)
 const LIGHTS='(?=(?:$|(?:at|after|by|from|until|till|til|every|tonight|when|now|please|pls|plz|around|past|automatically|\\d[\\d:apm-]*) ))',LIGHTS_ASK='^ ((?:please |pls |can you |could you |hey |ok |biscuit )*)';
 const SAY=[
  [new RegExp(LIGHTS_ASK+'(?:(?:(?:turn|switch|shut|put|cut) )?(?:the |my |all the )?lights (?:off|out)|(?:turn|switch|shut|put|cut) (?:off|out) (?:the |my |all the )?lights|(?:kill|dim) the lights) '+LIGHTS),' $1dark mode '],
  [new RegExp(LIGHTS_ASK+'(?:(?:(?:turn|switch|put) )?(?:the |my |all the )?lights (?:back )?on|(?:turn|switch|put) (?:back )?on (?:the |my |all the )?lights) '+LIGHTS),' $1light mode '],
  [/ (?:w\/ ?o|w\/out|wo) /g,' without '],[/ (?:w\/|w) /g,' with '],[/ (?:abt|bout|abot) /g,' about '],[/ (?:b4|be4|befor|bfore) /g,' before '],
  [/ (\d{1,2}) ?(?:hours?|hrs?|h) /g,' $1 hour '],[/ (\d{1,3}) ?(?:mins?|minutes?|m) /g,' $1 min '],
  [/ (?:tchrs?|teachers?|teachr|profs?|professors?|instructors?) /g,' teacher '],[/ (?:comp|comps|computers) /g,' computer '],
  [/ (?:n|&) /g,' and '],[/ (?:em|dem) /g,' them '],[/ (?:til|till|untill) /g,' until '],[/ (?:prez|preso) /g,' presentation '],
  [/ (?:assn|assns|asgmt|assgn|assgnment) /g,' assignment '],[/ (?:smth|sth) /g,' something '],[/ (?:notis|notifs|notif|noti) /g,' notifications '],
  [/ (?:pic) /g,' picture '],[/ (?:gradez) /g,' grades '],[/ night ?mode /g,' dark mode '],[/ (?:teh|hte) /g,' the '],[/ (?:wrok|wrk) /g,' work '],
  [/^ y /,' why '],[/ (?:darkmode) /g,' dark mode '],[/ calculaters? /g,' calculator '],[/ (?:thats) /g,' that is '],
  [/ (did|does|is|are|was|were|has|have|would|could|should)nt /g,' $1 not '],[/ wont /g,' will not '],[/ cant /g,' can not '],
  [/ (?:wich|witch|whch) /g,' which '],[/ (?:wen) /g,' when '],[/ (?:dis) /g,' this '],[/ (?:dat) /g,' that '],[/ (?:da|tha) /g,' the '],[/ (?:cuz|cus|coz|becuz|bcuz|b\/c) /g,' because '],
  [/ (?:lil|litle) /g,' little '],[/ anncs? /g,' announcement '],[/ lemme /g,' let me '],[/ (am|are|is) (i|we|you|he|she|they) ding /g,' $1 $2 doing '],[/ gimme /g,' give me '],[/ hafta /g,' have to '],[/ (?:kinda|sorta|hella|rlly|rly|ngl|tho|lmao|omg|bruh|dude|nvm|ig) /g,' '],
  [/ (every|some|any)1 /g,' $1one '],[/ (?:theyre) /g,' they are '],[/ youre /g,' you are '],[/ (he|she|when|where|who|there)s /g,' $1 is '],
  [/ (\d{1,2}(?::\d\d)?) ?([ap]) m /g,' $1 $2m '],[/ you are (?=(?:little )?(?:sign|flag|stick|banner|pole|board) )/g,' your '],
  // two words typed as one: unit4, vocab9, schoolpc
  [/ (unit|vocab|chapter|ch|quiz|test|lab|week|day|page|problem|set|period|part|section|lesson|hw|pset|act)(\d{1,3}[a-z]?)(?= )/g,' $1 $2'],
  [/ (school|home|work|other|new|old|moms?|dads?|library)(pc|laptop|computer|chromebook|mac|macbook)(s?)(?= )/g,' $1 $2$3'],
  [/ (what)-(if)(?=s? )/g,' $1 $2'],[/ (to)-(dos?)(?= )/g,' $1 $2'],[/ (pop|back|set|heads|make)-(ups?)(?= )/g,' $1 $2'],[/ re-?read(?=ing | )/g,' read again ']
 ];
 // The words the readings live on. A word nobody knows that is one slip from one of these is that word.
 const WORDS=words('everything anything something every files file pdfs slides handout handouts documents materials worksheets readings powerpoint powerpoints '+
  'attachments download downloads offline backup export zipped folder internet comments comment feedback critique remarks corrections response teacher '+
  'professor points wrong deducted alert alerts notification notifications notice notices reminder reminders warning warnings deadline deadlines before '+
  'forget syllabus search pages mention mentions mentioned mentioning anywhere somewhere instructions changed changes updates moved since latest happened '+
  'missed progress circle circles percent finished complete completed lowest worst highest dropped average possible raise lower affect dark darker bright '+
  'night evening sunset sunrise morning automatic automatically schedule windows system screen sharing share present presenting presentation projector '+
  'recording screenshot hide hides hidden cover blur private privacy names computer laptop chromebook macbook desktop device devices other others another '+
  'different library connect connected disconnect unlink transfer across missing sync synced same pair grades grade scores score gradescope classroom google '+
  'school homework assignment assignments quarter semester without between through together weekend yesterday calculator '+
  'urgent urgently damage damaged holding carrying pretend compare fraction worried pointing exported markups scribbled critique deducted wondering nightly sooner '+
  'switched presentations downstairs upstairs borrowed');
 // words which are right as they are, though one letter from one of those
 const COMMON=new Set(words('that this than then them they there these those with what when where which while will would were want went work well have has had here '+
  'help hear from form for five four fine find film first about after again also always ahead back been best both bring call came come copy cool class course '+
  'could does done down due each else even ever example essay easy exam fast feel give goes good great guess half hard hey hello hold home hope into just keep '+
  'kind know last late later learn least left less let like little long look lose lost love made make many maybe mean meet mind mine miss more most move much '+
  'must name need never next nice note notes nothing okay once one only open over page paper part past plan plans play please post practice print problem put '+
  'question quick quiz read ready real really right room save say seem seen send set shape shake sheet should show side some soon sound start stay still stop '+
  'study stuff submit such sure take talk task tell test text thank thanks thing things think time today tonight tomorrow too took topic turn two under until '+
  'upload use used very wait watch way write writing year yet your shore stage chapter lesson unit review draft story history science math notebook textbook '+
  'partner group project worksheet report outline theme scene music water light lights lighter phone phones table tables prints printer price prices place '+
  'places plane point paint paints material update updated slide teach teaches messed command commands sides sore calculate calculating calculation preset '+
  'alter charge charged charges chance chances compete compute correct corrected correction connection connections collection collections difference '+
  'differences surprise window mourning staring starring shading prevent regarding according clover devise stores store stories thorough throughout though '+
  'thought tough expert experts expect interest interests content contents forgot process processor profession grapes trades alignment literary primate '+
  'primates respond wander wonder attach attached online recent recently rate rating rates general genre poem poems prose copper otter earlier clocks '+
  'flashcard flashcards latin cousin margin protein cabin origin shelf shelves dock kraft'));
 const TARGETS=[...new Set([...WORDS,'prelab'])].filter(w=>w.length>=5),KNOWN=new Set(WORDS);
 // our short words, only with two letters swapped: "drak", "saev", "psot"
 const SWAPPED=new Map();
 for(const t of words('dark save file post hide plan list sync zero grab ring flag find dates same week home open show lost turn')){
  for(let i=1;i<t.length-1;i++){const v=t.slice(0,i)+t[i+1]+t[i]+t.slice(i+2);if(v!==t&&!COMMON.has(v)&&!KNOWN.has(v))SWAPPED.set(v,t);}
 }
 function distance(a,b){
  const m=a.length,n=b.length;if(Math.abs(m-n)>2)return 9;
  const d=[];
  for(let i=0;i<=m;i++){d[i]=[i];for(let j=1;j<=n;j++)d[i][j]=i?0:j;}
  for(let i=1;i<=m;i++)for(let j=1;j<=n;j++){
   d[i][j]=Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+(a[i-1]===b[j-1]?0:1));
   if(i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1])d[i][j]=Math.min(d[i][j],d[i-2][j-2]+1);
  }
  return d[m][n];
 }
 // one slip (two in a long word), the same first letter, and one word alone that fits
 function mended(w,own){
  const known=v=>KNOWN.has(v)||COMMON.has(v)||own.has(v);
  if(w.length<4||!/^[a-z]+$/.test(w)||known(w))return w;
  if(SWAPPED.has(w))return SWAPPED.get(w);
  // (lookin, savin, makin: the g is left out)
  if(w.length>=5&&w.endsWith('in')){
    const stem=w.slice(0,-2);
    if(known(stem)||known(stem+'e')||known(w+'g')||stem[stem.length-1]===stem[stem.length-2]&&known(stem.slice(0,-1)))return w+'g';
  }
  if(w.endsWith('eing')&&KNOWN.has(w.slice(0,-4)+'ing'))return w.slice(0,-4)+'ing';
  for(const end of ['s','es','ed','d','ing','er','ly'])if(w.endsWith(end)){
   const stem=w.slice(0,-end.length);if(stem.length>=3&&(known(stem)||known(stem+'e')))return w;
  }
  let best=9,hit=[];
  for(const t of TARGETS){
   if(t[0]!==w[0]||Math.abs(t.length-w.length)>2)continue;
   const k=distance(w,t);if(k<best){best=k;hit=[t];}else if(k===best)hit.push(t);
  }
  if(best>(w.length>=8?2:1))return w;
  // (a short word: a letter left out, one too many, or two swapped; never another letter, "shape" is not "share")
  if(w.length<6){const t=hit[0];if(t.length===w.length&&[...t].sort().join('')!==[...w].sort().join(''))return w;}
  // (the same letters in another order come first: "precent" is percent, not present)
  if(hit.length>1){const same=hit.filter(t=>t.length===w.length&&[...t].sort().join('')===[...w].sort().join(''));if(same.length===1)hit=same;}
  if(hit.length>1){const plural=hit.filter(t=>t.endsWith('s')===w.endsWith('s'));if(plural.length!==1)return w;hit=plural;}
  // (the plain form of a word of ours is a word: "change" is not "changed" with a letter missing)
  return hit[0].startsWith(w)&&/^(?:s|es|d|ed|ing|ly)$/.test(hit[0].slice(w.length))&&!hit[0].endsWith('ss')?w:hit[0];
 }
 // the student's own words (their courses, work and files) are never mended into ours
 const owned=new WeakMap();
 function ownWords(s){
  const keep=s&&typeof s==='object';if(keep&&owned.has(s))return owned.get(s);
  const out=new Set(),add=t=>{for(const w of words(str(t).toLowerCase().normalize('NFKD').replace(/[^a-z\s]+/g,' ')))if(w.length>=3)out.add(w);};
  for(const v of list(s?.courses)){add(v.name);add(v.shortName);add(v.nickname);}
  for(const k of ['assignments','workItems','files','pages','announcements','personalTasks'])for(const v of list(s?.[k]))add(v.title||v.name);
  if(keep)owned.set(s,out);
  return out;
 }
 const HELLO=/^ (?:(?:hey|hi|hello|ok|okay|so|um|umm|uh|yo|ugh|please|biscuit|also|and|wait|excuse me) )+(?=\S)/;
 const BYE=/(?: (?:please|thanks|thank you|lol|bro|right now|asap))+ $/;
 function spelled(line,s){
  const M=Mind(),own=ownWords(s);let q=M?M.spell(str(line)):' '+str(line).toLowerCase()+' ';
  for(let i=0;i<2;i++)for(const [a,b] of SAY)q=q.replace(a,b);
  // (our words first, then the student's own titles: "photosynthsis")
  const slip=w=>{
    const m=mended(w,own);
    if(m!==w||w.length<5||KNOWN.has(w)||own.has(w))return m;
    try{const t=str(M?.mend?.(w,s)||w).toLowerCase();return own.has(t)?t:w;}catch{return w;}
  };
  q=' '+words(q).map(w=>COMMON.has(w)?w:slip(w)).join(' ')+' ';
  for(const [a,b] of SAY)q=q.replace(a,b);
  return q.replace(HELLO,' ').replace(BYE,' ').replace(/\s+/g,' ');
 }

 // ---------------------------------------------------------------- the course and the work a line names
 const SMALL=new Set(words('a an the my our your his her their its it this that these those is are was were be do does did has have had can could would will should '+
  'may might i you he she we they me us in on of for to from at by with without into onto about and or but if so not no any some all every each what where when '+
  'which who why how there here just only really very please get got go need want see show tell give find look search know must thing things home going keep keeps'));
 const KIND=new Set(words('quiz quizzes test tests exam exams essay essays lab labs worksheet worksheets homework assignment assignments project projects report '+
  'reports reading readings notes draft paper problem problems set practice presentation questions chapter unit review response work'));
 // Words that stand in many titles and in many lines about something else ("Week 6 discussion", "Night, chapters 1-3", "Winter break packet"; "too
 // bright at night", "how much have i done this week"). They, and the words our own places go by, name no work by themselves.
 const DAYS=new Set(words('day days daily week weeks weekly weekend weekends month months monthly year years yearly morning noon afternoon evening night nights nightly '+
  'monday tuesday wednesday thursday friday saturday sunday winter spring summer fall autumn holiday holidays vacation break breaks final finals midterm midterms '+
  'video videos audio daily extra bonus new old big short online color light form statement check checked data log skill flag ring sign zip sync notif dark save file post hide list grab dates moved move '+
  'happened word words set sets half full free'));
 const single=w=>w.length>3&&/[^s]s$/.test(w)?w.slice(0,-1):w,everyday=w=>[w,single(w)].some(v=>DAYS.has(v)||COMMON.has(v)||KNOWN.has(v));
 // one word is the other, in one form or a shorter one ("photosynth", "timelines"); an everyday word only as it is
 const fits2=(t,w)=>
   t===w||
     t+'s'===w||
     w+'s'===t||
     !everyday(w)&&
       !everyday(t)&&
       (w.length>=4&&t.startsWith(w)||t.length>=4&&w.startsWith(t)&&w.length-t.length<=3||w.length===3&&/^[a-z]+$/.test(w)&&!KIND.has(w)&&t.startsWith(w));
 const parts=t=>words(str(t).toLowerCase().replace(/[^a-z0-9]+/g,' ')).filter(Boolean);
 const handed=v=>!!(v&&(v.submitted||v.done||v.score!=null));
 // Every piece of work, done or not: a grade or a comment is about work that is done. Own words of a title weigh most.
 function workOf(q,s,course,enough){
  // two fit as well: the one still to do, when it is the only one
  let best=worksOf(q,s,course,enough);if(best.length>1)best=best.filter(v=>!handed(v));return best.length===1?best[0]:null;
 }
 function worksOf(q,s,course,enough){
  const said=[...new Set(words(course?nameless(q,course,s).rest:q).map(w=>w.replace(/^[^a-z0-9]+|[^a-z0-9]+$/g,'')).filter(w=>w&&!SMALL.has(w)))],rows=[],seen=new Set();
  for(const v of [...list(s.assignments),...list(s.workItems)]){
   const id=str(v?.id);if(id&&!seen.has(id)&&(v.title||v.name)){seen.add(id);rows.push(v);}
  }
  let best=[],top=0;
  for(const v of rows){
   if(course&&str(v.courseId)!==str(course.id))continue;
   const name=parts(v.title||v.name),title=[...name,...name.slice(1).map((w,i)=>name[i]+w)],first=name.map(w=>w[0]).join('');let n=0,hits=0;
   said.forEach((w,i)=>{
    // (the title's first letters: "tfa" for Things Fall Apart)
    if(!title.some(t=>fits2(t,w))){if(/^[a-z]{3,5}$/.test(w)&&!everyday(w)&&!KIND.has(w)&&first.includes(w))n+=1;return;}
    hits++;n+=KIND.has(w)?.4:/^\d+$/.test(w)?(title.some(t=>fits2(t,said[i-1]||''))?.6:.2):everyday(w)?.3:1;
   });
   // (the whole title, word for word)
   if(name.length>1&&hits>=new Set(name.filter(w=>!SMALL.has(w))).size&&hits>1)n+=1;
   if(n>top){top=n;best=[v];}else if(n===top&&n>0)best.push(v);
  }
  return best.length&&top>=(enough||(course?.4:1))?best:[];
 }
 const SORT=/ (?:my|the|that|this|on|for) (?:\w+ )?(?:quiz|test|exam|essay|lab|worksheet|project|report|presentation|paper|draft|portfolio) /;
 // The course a line names: by its name, its subject or its topic. One of its titles that only shares an everyday word with the line
 // ("every comment i got" and "Comment on two posts") does not make it that course's.
 function courseSaid(line,q,s){
  const M=Mind(),c=M.courseOfLine(line,s);if(!c||M.courseNamed(line,s))return c;
  const mine=v=>str(v.courseId)===str(c.id);if(worksOf(q,s,null).some(mine))return c;
  // ("my essay", when all the essays there are belong to one course)
  const only=SORT.test(q)?worksOf(q,s,null,.4):[];return only.length&&only.every(mine)?c:M.misspeltCourse(line,s)||null;
 }
 // The line is a listed work's own name ("ring toss lab", "when is the feedback form due"): then it is about that work, whatever its
 // words sound like. A place's own plain word alone ("feedback", "alerts") stays the place's.
 const ASKED=new Set(words('due open start do help when date time today tonight tomorrow class assignment homework hw work please pls next week yet done'));
 const PLAIN=new Set(words('feedback comment comments alert alerts notification notifications notif notifs sync progress ring rings dark flag news new updates changes changed grade grades score scores'));
 const NAMED=new Set(['flag','feedback','alerts','rings','whats-new','grade-impact','screen-sharing','other-computers','dark-hours']);
 function named(q,s,course){
  const at=nameless(q,course,s).own,said=words(q).filter((w,i)=>!at.has(i)&&!SMALL.has(w)&&!ASKED.has(w));
  if(!said.length||said.length===1&&PLAIN.has(said[0])&&!/ due /.test(q))return false;
  // (everyday words name it when they stand in it side by side, "progress check", or when the line asks for its day)
  const own=said.some(w=>!everyday(w)&&!KIND.has(w))||
    said.length>1&&said.some(w=>/^(?:quiz|test|exam|essay|lab|worksheet|project|report|presentation|packet)$/.test(w))||
    / (?:due|open|start|do|submit|worth|points|when) /.test(q),
    run=said.length>1?' '+said.join(' ')+' ':'';
  return [...list(s.assignments),...list(s.workItems)].some(v=>{
    const title=parts(v?.title||v?.name);
    return title.length>0&&(own||run&&(' '+title.join(' ')+' ').includes(run)||title.filter(w=>!SMALL.has(w)).length<=said.length)&&said.every(w=>title.some(t=>fits2(t,w)));
  });
 }
 // the line with the course's name taken out ("us history", "alg 2" and "ap bio" are each one name): what is left is what is asked
 function nameless(q,course,s){
  const M=Mind(),w=words(q);if(!course||!w.length)return {own:new Set(),rest:q};
  const own=new Set(),hit=v=>v.length>1&&v!=='ai'&&!SMALL.has(v)&&!/^(?:\d+|ii+|iv|ap|ib|cp|hon|honors|class|course)$/.test(v)&&M?.courseWord?.(course,v,s);
  w.forEach((v,i)=>{if(hit(v))own.add(i);});
  w.forEach((v,i)=>{
   if(own.has(i-1)&&/^(?:\d{1,2}|i|ii|iii|iv|h|hon|honors|class|course)$/.test(v)||own.has(i+1)&&/^(?:us|u s|ap|ib|cp|hon|honors|world|intro|adv|advanced)$/.test(v))own.add(i);
  });
  return {own,rest:' '+w.filter((v,i)=>!own.has(i)).join(' ')+' '};
 }
 // one item named by its title ("enzyme prelab pdf")
 function titled(rows,q){
  for(const v of list(rows)){
   const t=parts(str(v.title||v.name).replace(/\.[a-z]{2,4}$/i,'')).filter(w=>w.length>=4);
   if(t.length&&t.filter(w=>q.includes(' '+w)).length>=Math.min(2,t.length))return v;
  }
  return null;
 }
 // a word of the line which is only part of a title (the unit "Portfolio critique" is no comment)
 function inTitle(s,q,re){
  for(const k of ['assignments','workItems','files','pages','announcements'])for(const v of list(s?.[k])){
   const t=parts(v.title||v.name);if(t.some(w=>re.test(' '+w+' '))&&t.filter(w=>w.length>3).every(w=>q.includes(' '+w+' ')))return true;
  }
  return false;
 }

 // ---------------------------------------------------------------- the readings: h('files') is "the line speaks of files"
 const R={};

 // The little flag he carries: something is due soon. And the line that asks the same without the flag.
 R.flag=(h,q,x)=>{
  if(h('flag')){
   if(h('job')||/ (?:flag football|flag day|red flags?|white flag|flag (?:it|this|that|for later)|the flag of|flags of|poses?|settings?|button) /.test(q))return null;
   return {};
  }
  if(h('pet')&&/ (?:what|why) .*(?:holding|carrying|waving) /.test(q)&&!x.course)return {};
  // (what he worries about, not what the student does)
  if(/ (?:are you|you are) (?:so |that )?(?:warning|worried|worrying|waving|telling) (?:me )?(?:about |for |at )?/.test(q)||/ you (?:warning|waving|worrying) /.test(q)&&x.n<=6)return {};
  // (picking between them is the planner's)
  if(h('job')||x.course||/ (?:pick|choose|decide|select|suggest|recommend|using|estimates?) /.test(q)||/ (?:quiz|quizzes|tests?|exam|month|class|period|grades?|step|unit|chapter|lesson|page|scene|song|meeting|game|break) /.test(q))return null;
  if(h('alert')||h('remind')||h('newsy')||/ (?:change|move|add) /.test(q))return null;
  if(/ (?:next|upcoming) /.test(q)&&h('due')&&!/ (?:week|after) /.test(q)||/ due first | first (?:thing )?due /.test(q))return {};
  if(h('soonest')&&(h('due')||/ (?:one|thing|assignment|homework|anything|something|task) /.test(q)))return {};
  return / (?:something|anything) (?:still |else |left )*(?:due|left) (?:tonight|today) /.test(q)&&x.n>5?{}:null;
 };

 // My other computers: the same plans and lists on a second one.
 const NOT_COMPUTERS=says('charge, charger, charging, print, printer, printing, crack, cracked, buy, bag, backpack, science, virus, battery, bluetooth, password, '+
  'essay on, dark, theme, bright, calendar, google docs?, projector, zoom, phones?, iphone, ipad, notifications?, alerts?, died, crashed, files?, pdfs?, slides, download, (?:tell|warn|remind|notify|nudge) me, let me know');
 R['other-computers']=(h,q,x)=>{
  if(/ (?:my )?other computers? $/.test(q)&&!h('job'))return {};
  if(h('job')||NOT_COMPUTERS.test(q)||h('share')&&h('marks'))return null;
  const second=h('another')||h('whose'),dev=h('device')||/ (?:other|another|second|new|old|both|two|school) machines? /.test(q);
  if(dev&&h('link')&&!h('file'))return {};
  if(/ (?:across|between|on both|on all|on two|on multiple|on different) (?:\w+ )*(?:computer|laptops?|devices?|machines?|pcs?) /.test(q))return {};
  if(dev&&second&&(h('same')||h('mine'))&&!(x.work&&h('due')))return {};
  if(dev&&h('mine')&&h('lost'))return {};
  if(dev&&x.n<=5&&!x.work&&!x.course&&/ (?:same|this|it) (?:on|to|onto) /.test(q)&&!/ (?:remind|bring|charge|due|dark|bright|theme) /.test(q))return {};
  if(dev&&/ same (?:planner|list|lists|notes?|plans?|stuff|things|settings?|set up|setup|look|page) /.test(q))return {};
  // (kept somewhere that is not this computer)
  if(/ (?:cloud|online|to my account|in my account) /.test(q)&&h('mine')&&!x.course&&/ (?:saved?|saving|stored?|backed up|synced|kept?|in the cloud) /.test(q))return {};
  if(!dev&&/ (?:sync|syncs|syncing|synced) /.test(q)&&!/ (?:calendar|cal|google|grades?|drive) /.test(q)&&x.n<=6)return {};
  // (done at school, still open at home)
  return / (?:at|from|on) (?:my )?school /.test(q)&&/ (?:at|when i get|from|got) (?:my )?home /.test(q)&&h('lost')&&!h('site')?{}:null;
 };

 // Screen sharing: grades and names hidden while others can see the screen.
 const over=q=>/ (?:off|stop|disable|end|over|done|finished|back|back to normal) /.test(q);
 // (what is said with no word for sharing: "in a zoom", "private mode", "is this safe to show", "show my real grades again")
 const OWN_THINGS='(?:names?|grades?|scores?|marks)';
 const LOOKED_AT=new RegExp('^ (?:i am |we are )?(?:in|on) (?:a |my |the )?(?:zoom|google meet|gmeet|teams|video|discord) ?(?:call|meeting|class)?(?: right now| now)? $|^ (?:turn on |go |go into |in |use )?(?:private|privacy|presentation|presenting|streamer|streaming|sharing) mode(?: on| please| right now)? $'+
  '| safe to (?:show|share|screenshot|screen ?shot|present|record) | (?:not|without) (?:to )?(?:show|showing) (?:my |the |any )?'+OWN_THINGS+' .* (?:to|with) (?:my |the |a )?(?:class|teacher|friends?|group|people|everyone)'+
  '| (?:show|showing|present|presenting) (?:this|it|my (?:page|screen|laptop|canvas)|the (?:page|screen)) (?:\\w+ )*?(?:to|with) .* (?:not|without) .*'+OWN_THINGS+' ');
 const MADE_UP=new RegExp(' why .* (?:fake|made up|different|wrong|random|another|someone else) (?:\\w+ )?names? | why (?:is|are|does|do) (?:my |the |everyone )*names? .*(?:fake|made up|different|wrong|random|changed|not mine) | why (?:is|are|do|does) (?:my |the )*(?:grades?|scores?|marks) (?:look |looking )?(?:so )?(?:fake|made up|not real|random) ');
 const REAL_AGAIN=new RegExp(' (?:show|bring|give|want|get|put|see) .*(?:real|own|actual) '+OWN_THINGS+' | (?:real|own|actual) '+OWN_THINGS+' (?:back|again|now|please) ');
 const WHO_PRESENTS=/^ (?:whos?|when|what (?:day|time)|which) .*(?:present|presenting|presents) /;
 const sharing=(h,q,x)=>{
  if(h('job')||/ (?:due|rubric|deadline|practice|rehearse|script|link|password|partner|timer) /.test(q))return null;
  // (who presents, and when: that is about the class)
  if(WHO_PRESENTS.test(q))return null;
  const marks=h('marks'),self=h('self'),hide=h('hide'),off=over(q);
  if(LOOKED_AT.test(q))return {off:false};if(MADE_UP.test(q))return {off:false,asks:true};if(REAL_AGAIN.test(q)&&!x.course&&!x.work)return {off:true};
  if((marks||self)&&/ (?:can|could|will|do|does|if) .*(?:people|ppl|call|class|zoom|they|them|others) .*see (?:my|the|our) /.test(q))return {off};
  // ("hide my grades" is the plain switch, whoever is looking)
  if(marks&&!self&&!off&&/ hide /.test(q)&&!/ (?:everything|names?|stuff|things) /.test(q))return null;
  if(h('share')&&(marks||self||hide||x.n<=5&&!x.work&&!x.course))return {off};
  if(h('presenting')&&!x.work&&(marks||self||hide||/ (?:when|while|if) (?:i am |i |we are )?present/.test(q)))return {off};
  if(h('call')&&(marks&&hide||self&&hide||/ (?:privacy|private) /.test(q)))return {off};
  if(/ presentation /.test(q)&&(hide||off)&&(marks||self))return {off};
  // (somebody is looking; a parent who wants to see the grades is another line)
  if(h('others')&&(marks||self)&&(hide||/ (?:can|could|will|do|does|if) (?:\w+ ){1,4}see /.test(q)))return {off};
  if(self&&hide&&!x.work&&!/ (?:files?|rename|course names?|class names?|nickname) /.test(q))return {off};
  // (cover, blur, fake: how somebody hides them in a hurry; "hide my grades" stays the plain switch)
  if(marks&&/ (?:cover|covers|blur|blurred|censor|mask|black out|conceal|disguise) | fake (?:grades|names|scores|data) /.test(q))return {off};
  if(marks&&/ (?:page|screen|home|dashboard|canvas|it) (?:without|with no) /.test(q))return {off:false};
  return /^ (?:are |is )?(?:my |the |all )*(?:grades|scores|marks|names?) (?:\w+ )?(?:hidden|visible|showing|covered|blurred) /.test(q)&&/^ (?:are|is) | (?:still|now|yet) /.test(q+(/\brn\b|\?/i.test(x.raw)?'now ':''))?{off:false,asks:true}:null;
 };

 R['screen-sharing']=(h,q,x)=>{
  if(/^ (?:am i|are we) (?:still |even )?(?:sharing|casting|showing) (?:my |the )?(?:screen|names?|grades)(?: \w+)? $|^ is (?:my |the )?screen (?:still |being )*(?:shared|sharing)(?: \w+)? $/.test(q))return {off:false,asks:true};
  const hit=sharing(h,q,x);
  return hit&&!hit.asks&&/^ (?:is|are|am|was|does|do|did|what|why) /.test(q)&&!/ (?:if|when|while|how|can|make|set|turn|start|stop|want) |^ do not /.test(q)?{...hit,asks:true}:hit;
 };

 // Dark by the clock, or with the computer.
 const NUMBER={one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,eleven:11,twelve:12},NUMBERS=Object.keys(NUMBER).join('|');
 const CLOCK='(?:\\d{1,2}(?::\\d\\d)?(?: ?(?:am|pm|a|p))?|noon|midnight|'+NUMBERS+'|half past \\w+|quarter (?:past|to) \\w+)';
 const AT_TIME=new RegExp(' (?:at|after|from|until|between|by|past|around|starting|start|to) '+CLOCK+' | \\d{1,2}(?::\\d\\d)? ?(?:am|pm) ');
 const NOT_DARK=says('art, artwork, banner, pdf, canvas pages?, matter, ages, history, lives, plague, death, hole, ink, pen, chocolate, horse, coffee, academia, romantic, '+
  'forest, forrest, traffic, red light, light bulb, speed of, highlight, lightning, dog, walk');
 const SYSTEM=/ (?:match|matches|matching|follow|follows|following|same as|like|with|copy|use|based on|when) (?:my |the |what(?:ever)? (?:my |the )?)?(?:\w+ )?(?:system|computer|laptop|device|windows|macbook|mac|os|pc|chromebook|desktop) | (?:system|windows|mac|os|computer|laptop) (?:dark|theme|settings?) | theme (?:to |as |from |is )?(?:my |the )?(?:system|computer|laptop|device|windows|mac|os) /;
 R['dark-hours']=(h,q,x)=>{
  // (the computer's own theme, "follow windows theme", is its light and dark)
  const theirs=/ themes? /.test(q)&&SYSTEM.test(q)&&!x.work&&!x.course&&!/ (?:scene|essay|chapter|story|book|poem|novel|of) /.test(q);
  // ("when does it go light again", "dark hrs", "stop it going dark")
  if(/^ (?:when|what time) .*(?:go|goes|get|gets|turn|turns|be|come|comes|is it) (?:back )?(?:to )?(?:being )?(?:light|bright) (?:again |mode |back )*$/.test(q))return {hours:null,system:false,off:false,asks:true};
  if(/^ (?:my |the |set |set up |change )?(?:dark|night|light) (?:hrs|hours|hour) (?:please )?$/.test(q))return {hours:null,system:false,off:false,asks:true};
  if(/ (?:stop|stopping|quit) (?:it |the page |this |canvas |my screen )?(?:from )?(?:going|turning|getting|switching to) dark /.test(q)||/ (?:do not|not) (?:let it |want it to |make it )?(?:go|turn|get) dark (?:by itself|on its own|automatically|anymore|any more|again) /.test(q))return {hours:null,system:false,off:true};
  const dark=h('dark');if(!dark&&!h('bright')&&!theirs||NOT_DARK.test(q)||/^ (?:remind me|add|note|plan|bookmark|email|message|tell (?!me )) /.test(q))return null;
  if(x.work&&!/ dark mode /.test(q))return null;
  const auto=h('auto'),sys=SYSTEM.test(q),sun=h('sundown'),hours=clockHours(q),clock=!!(hours.from||hours.to)||AT_TIME.test(q);
  const named=hours.from||hours.to?hours:null;
  // (it does not come on, or it should not: neither is a wish for more dark)
  const fails=!(named&&/ until | before /.test(q))&&/ (?:not|does not|is not|did not|will not|never) (?:\w+ )?(?:turn|turning|turned|work|works|working|switch|switching|come|coming|go|going|start|starting|change|changing) /.test(q);
  const stop=!named&&!fails&&/ (?:stop|stops|off|disable|cancel|remove|quit|kill|no|never|without|less|too|not|hate|annoying|get rid) /.test(q);
  // (a bright idea, a light lunch: only a light page or light hours are meant)
  const other=/ (?:bright|brighter|light) (?!(?:mode|theme|page|pages|screen|canvas|version|from|between|after|before|until|till|at|by|during|in|on|when|if|and|or|then|again|now|please|for|to|every|automatic|automatically|auto|like|with|as|follow|match|is|but|colors?|background|hurts?|burns?) |$)/.test(q);
  // (light in the morning, light in the day: the same hours, said the other way round. Light at night is the light page, now)
  const day=/ (?:(?:in|during) (?:the )?(?:day|day ?time|mornings?)|by day|day ?time|(?:every|each) morning) /.test(q);
  if(!dark&&!day&&!clock&&/ light(?: mode| theme| page| screen)? (?:at night|in the evenings?|after dark|every night) /.test(q)&&!/ (?:too|so|hurts?|burns?|blinding|not|no|stop|hate|off) /.test(q))return null;
  if(!dark)
    return !other&&(sun||clock||auto||sys||day&&/ light /.test(q))?
      {hours:named,system:sys,off:stop&&(auto||sys),lit:/ light /.test(q)&&!/ (?:too|so|hurts?|burns?|blinding|not|no|stop|hate|off) /.test(q)}:
      null;
  if(/ (?:scene|color|colour|accent|picture|wallpaper|background) /.test(q)&&!(auto||sun||clock||sys))return null;
  const asks=/ (?:when|why|what time) .*(?:dark|black) | (?:dark|black)(?: mode| theme| page| screen)? (?:kicks?|starts?|begins?|ends?|stops?|comes?|start|turns?|when|hours) /.test(q);
  if(!(auto||sys||sun||clock||asks))return null;
  const wonders=/^ (?:is|does|did|do|will|why|when|what|which) /.test(q)&&!/^ (?:do not|what if) /.test(q);
  return {hours:named,system:sys&&!clock&&!sun,off:stop,asks:fails||(asks||wonders)&&!/ (?:how do|make|set|turn it|start it|want|move|change) /.test(q)};
 };
 const two=n=>String(n).padStart(2,'0'),time=n=>two(Math.floor(n/60)%24)+':'+two(n%60);
 // The two times a line names ("9pm-6am", "8 to 7", "half past six … seven in the morning"): dark begins in the afternoon or
 // evening and ends in the morning unless the line says otherwise. "Light from 7, dark from 19:30" names each by its word.
 const TIME=new RegExp(' (?:(half past|quarter past|quarter to) )?(\\d{1,2}|'+NUMBERS+'|noon|midnight)(?::(\\d\\d))?(?: ?(am|pm|a|p|oclock))?(?= )'+
  '(?: (?:in the (morning|afternoon|evening)|at (night)))?','g');
 function clockHours(q){
  const found=[],text=q.replace(/(\d)(am|pm|a|p)?-(\d)/g,'$1$2 to $3').replace(/ (\d{1,2})(\d\d) ?(am|pm) /g,' $1:$2 $3 ').replace(/(\d)(am|pm) /g,'$1 $2 ');
  let m;TIME.lastIndex=0;
  while((m=TIME.exec(text))){
   const said=m[2],before=text.slice(0,m.index+1);TIME.lastIndex=m.index+m[0].length;
   const mark=(m[4]||'')[0]==='a'||m[5]==='morning'?'am':(m[4]||'')[0]==='p'||m[5]||m[6]?'pm':'';
   if(!/^\d/.test(said)&&!m[1]&&!mark&&!['noon','midnight'].includes(said)&&!/ (?:at|to|until|from|after|by|between|and) $/.test(before))continue;
   let h=said==='noon'?12:said==='midnight'?0:NUMBER[said]||+said,n=+(m[3]||0);if(h>23||n>59)continue;
   if(m[1]==='half past')n=30;else if(m[1]==='quarter past')n=15;else if(m[1]==='quarter to'){n=45;h=(h+11)%12||12;}
   const lit=/ (?:light|bright|white|normal)(?: mode)?(?: (?:from|at|after|between|until|by))? $/.test(before)&&!/ (?:too|so|still|very|really|super) \w+(?: \w+)? $/.test(before),dim=/ (?:dark|black)(?: mode)?(?: (?:from|at|after|between|by))? $/.test(before);
   found.push({h,n,mark:said==='noon'||said==='midnight'?'set':mark,lit,dim,before});if(found.length>2)return {};
  }
  if(found.length===1){
   const v=found[0],b=v.before,till=/ (?:until|to|till|before) $/.test(b);
   if(!till&&/ (?:not|no|never|without|disable) /.test(b))return {};
   const ends=till?!/ (?:not|no|never|wait|off|light|bright) .*(?:until|till|before) $/.test(b):v.lit||/ (?:off|ends?|stops?|stopped|over|kill)(?: \w+){0,3}(?: (?:at|by|around|after|from))? $/.test(b);
   return ends?{to:time(alone(v,false))}:{from:time(alone(v,true))};
  }
  if(found.length!==2)return {};
  const at=alone;
  const [p,r]=found;
  // (light from seven to eight, dark the rest: the hours named are the light ones)
  if(p.lit&&r.dim)return pair(at(r,true),at(p,false));if(p.dim&&r.lit)return pair(at(p,true),at(r,false));
  if(p.lit)return pair(at(r,true),at(p,false));
  // (midnight to 5, 1 to 6 at night: both after midnight)
  return pair(at(p,true),at(r,false));
 }
 // minutes of one named time; with no am or pm, dark begins in the evening and ends in the morning
 const alone=(v,evening)=>v.mark==='set'?v.h*60:v.mark==='pm'?(v.h%12+12)*60+v.n:v.mark==='am'?v.h%12*60+v.n:v.h>12||v.h===0?v.h*60+v.n:(evening?v.h%12+12:v.h%12)*60+v.n;
 const pair=(from,to)=>from===to?{}:{from:time(from),to:time(to)};

 // Feedback: what a teacher wrote on work that is handed in, and why points went.
 const NOT_FEEDBACK=says('announcements?, discussion, thread, bug, extension, canvas harness, developer, suggestion, classmates?, peers?, reply to, respond to, helper, '+
  'settings?, change, edit, toggle, switch on, switch off, turn on, turn off, enable, disable');
 const WRONG=new RegExp(' (?:points?|pts|marks?) (?:off|taken|lost|deducted|gone|missing) | (?:take|took|taken|taking) (?:\\w+ )?(?:points? |pts )?off '+
  '| (?:lose|lost|losing) (?:\\w+ )?(?:points?|pts|marks?) | marked (?:me |it )?down | docked | deducted | (?:what|where) (?:did )?i (?:did |do |get |got |go |went |mess(?:ed)? )(?:up )?wrong? '+
  '| my mistakes? | mistakes? (?:i made|on my) ');
 // ("write my essay": work asked to be done, not what a teacher wrote)
 const WRITE_IT=/^ (?:please |hey |biscuit |just )*(?:(?:can|could|will|would) (?:you |u ))?(?:please |just )?(?:write|draft|type) (?:me )?(?:my|this|the|an?|our) /;
 R.feedback=(h,q,x)=>{
  if(WRITE_IT.test(q)&&!/ (?:comments?|feedback|teacher|note|notes) /.test(q))return null;
  if(h('job')&&!/^ explain .*(?:comments?|feedback) /.test(q)||NOT_FEEDBACK.test(q)||/ (?:take|taking|accept|accepting|submit|upload) (?:my|the|this|it) /.test(q))return null;
  // (what to do about it is help with the work)
  if(/ (?:fix list|to do list|checklist|(?:fix|revise|rewrite|improve|redo|edit|correct) (?:my|this|the|it|them)|use (?:the|her|his|their|my) (?:\w+ )?(?:feedback|comments?)) /.test(q)&&!/ (?:what|where|see|show|did) /.test(q))return null;
  const teacher=h('teacher')||h('they')||!!x.course&&/ (?:from|by) /.test(q),work=!!x.work||h('work');if(/ canvas (?:says|said|thinks) /.test(q))return null;
  if(h('comment')){
   if(inTitle(x.s,q,IDEA.comment)||/ (?:leave|post|write|add|make|send|type|put|give (?:my |a )?(?:friend|partner)) (?:a |my |some |the )?(?:comments?|feedback|remarks?) /.test(q))return null;
   // (feedback asked of him on a draft is help with it, not what the teacher wrote)
   if(!teacher&&/ (?:give|gimme|get|want|need|can i (?:have|get)|could i (?:have|get)|some) (?:me )?(?:some |any |quick |your )?feedback (?:on|for|about) (?:my |this |the )/.test(q)&&!/ (?:did i get|do i have|have i got|any new) /.test(q))return null;
   if(!teacher&&x.work&&!handed(x.work)&&!/ (?:comments?|remarks?|corrections?) /.test(q)&&(/ feedback (?:on|for|about) (?:my|this|the) /.test(q)||x.asked))return null;
   return {};
  }
  // (on my work: "what my teacher thought" alone could be about anything)
  const about=q.replace(/ my (?:\w+ )?(?:teacher|class|course) /g,' teacher ');
  if((teacher||x.course)&&(h('wrote')||teacher&&/ put .*on my /.test(q))){
   if(/ (?:my|mistakes?|corrections?) /.test(about)&&(work||/ (?:note|something|on|about|of|mistakes?|drawing) /.test(about)))return {};
   if(x.work&&handed(x.work))return {};
   if(h('teacher')&&/ (?:response|reply) /.test(q)&&(work||x.course||x.n<=3))return {};
  }
  if(WRONG.test(q)&&!/ (?:late|policy|penalty|how many|how much|would|will|if) /.test(q)&&(work||x.course||/ (?:why|what|where) /.test(q)||h('teacher')))return {};
  const number=/ (?:\d{1,3}(?:\/\d{1,3}|%)?|\d{1,3} out of \d{1,3}|[a-f][+-]?(?: plus| minus)?|low|bad|so low|failed|zero) /.test(q);
  return / (?:why|how come) /.test(q)&&number&&work&&!/ (?:due|late|missing|locked|open|see|submit|if|would) /.test(q)?{}:null;
 };

 // Save files: a course's files taken away, many at once.
 const NOT_FILES=says('calendar, cal, ics, deadlines?, grades?, gradebook, settings, layout, theme, scene, highlights?, flash ?cards?, cards, canvas harness, planner, plans?, '+
  'my notes, receipt, submission, submit, turn in, hand in, upload, attach, money, time for, energy, zip code');
 R['save-files']=(h,q,x)=>{
  if(h('job')||NOT_FILES.test(q)||/ (?:pick|choose|from my (?:drive|computer|laptop)) /.test(q))return null;
  if(/^ (?:please |just |how (?:do|can) i |can (?:i|you) |i (?:want|need) to )?save (?:the |my |all |all the |all my )?files?(?: (?:from|in|of|for))? $| save files? $/.test(x.rest)||h('zip'))return {};
  const files=h('files'),many=h('many'),away=h('away')||h('carry')&&!/^ (?:open|show) /.test(q),one=titled(x.s.files,q);
  // (one file named by its title is that file)
  if(one&&!many&&!x.course)return null;
  if(h('look')&&!h('away')&&!h('carry'))return null;
  if(files&&(away||many))return {};
  if(h('file')&&/ (?:each|every|all|one by one|one at a time) /.test(q))return {};
  return h('loose')&&(h('away')||h('carry')&&h('take'))&&(many||x.course)?{}:null;
 };

 // Work that is handed in on another site: its page here holds the way there.
 R['handed-in-elsewhere']=(h,q,x)=>{
  const work=x.work||(h('site')||/ (?:hand|turn) in (?:tag|link|site|page|button|spot) /.test(q)?workOf(q,x.s,x.course,.4):null);
  if(h('job')||!work||handed(work)||/^ (?:i )?(?:already |just )?(?:turned|handed|submitted|did|finished|done|sent) /.test(q))return null;
  const there=/ (?:link|tag|site|page|place|button|spot) /.test(q)||/ (?:where|how) (?:do|can|should|am|is|are|does|to|i) /.test(q);
  return h('site')||there&&/ (?:turn|hand|submit|submission|upload) /.test(q)?{work}:null;
 };

 // A word inside the course's pages, its syllabus and the text of its assignments. ("course" stands where the line names one.)
 const PAGES='pages?|readings?|syllabus|syllabuses|syllabi|modules?|text|texts|textbook|instructions?|directions?|descriptions?|handouts?|files?|slides|'+
  'assignments?|docs|canvas|website|site|course|class|classes|courses|packets?|parts?|sections?|paragraph|spot|place|teacher';
 const DET='(?:(?:my|the|a|an|all|any|our|every|each|some|of|class|course|canvas|teacher|that|this|her|his|one) )*';
 const FIND='(?:find|search|search for|searching for|look|look for|looking for|look up|lookup|ctrl f|control f|cmd f|locate|scan|where is|where are|where was|where)';
 const TELLS='(?:say|says|said|saying|mention|mentions|mentioned|mentioning|talk about|talks about|talked about|talking about|cover|covers|covered|explain|explains|'+
  'explained|define|defines|discuss|discusses|go over|goes over|went over|write|wrote|written|writes|contain|contains|include|includes|bring up|brings up|'+
  'brought up|allow|allows|allowed|accept|accepts|let us use|ban|bans|require|requires|offer|offers|has|have|had|about|with|uses|used|state|states)';
 const TEXT=[
  '^ '+FIND+' (?:through |in |inside |within |on |thru )?'+DET+'(?:'+PAGES+'|materials|notes|pdfs?) (?:for|about|with|on|mentioning|that '+TELLS+'|where .*'+TELLS+')(?: about| the word| anything about)? (.+) $',
  '^ '+FIND+' (?:the word |the term |the phrase |the part about |anything (?:about|on) |everything (?:about|on) |something about |stuff about |info (?:about|on) |me )?(.+?) '+
   '(?:in|inside|on|within|across|throughout|through) '+DET+'(?:'+PAGES+')(?: .*)?$',
  '^ (?:where|which|what|when|how|does|do|did|is|was|has) (?:.* )?(?:'+PAGES+'|it|they|he|she|we) (?:ever |even |anywhere )?(?:do we )?'+TELLS+'(?: anything)?(?: about| on)?(?: the word)? (.+) $',
  '^ '+DET+'(?:'+PAGES+') (?:ever |even )?'+TELLS+'(?: anything)?(?: about)? (.+) $',
  '^ (?:is |was |where is |where was |did |does |any )?(.+?) (?:is |was |gets? |ever |even )?(?:mentioned|talked about|brought up|written about|come up|comes up|show up|shows up)'+
   '(?: (?:anywhere|somewhere|at all|in|on|by|ever).*)? $',
  '^ (?:is|was|where is|where was|did|does) (.+?) (?:covered|explained|defined)(?: .*)? $',
  '^ (.+?) (?:covered|explained|defined) (?:anywhere|somewhere|at all|in|on) (?:.*)?$',
  '^ '+DET+'(?:pages?|readings?|handouts?|assignments?|parts?|sections?|paragraph|slides) (?:mentioning|about|with|on|that '+TELLS+'|where .*'+TELLS+')(?: about| the word)? (.+) $',
  ' (?:read|saw|seen|heard|remember|reading) (?:about |something about |something on )?(.+?) (?:somewhere|anywhere|in|on|from) ',
  '^ ((?:(?!(?:can|set|change|put|turn|add|see|get|is|are|my|do|does|there) )\\w+ ){1,3})(?:anywhere|somewhere)(?: (?:in|on|at) .*)? $',
  '^ (.+?) (?:in|inside|within) '+DET+'(?:pages?|readings?|syllabus|modules?|text|textbook|instructions?|directions?|handouts?|slides) $',
  '^ (?:ctrl|control|cmd|command) f (.+) $',
  ' (?:the )?syllabus (?:for |about |on )?(.+) $',
  '^ (.+?) (?:on |from |per )?(?:the )?syllabus $'
 ].map(v=>new RegExp(v));
 const PLAIN_FIND=/^ (?:find|search|search for|look up|lookup|look for) (?:the word |anything about |everything about |something about |stuff about )?(.+) $/;
 const LEAD=new RegExp('^ (?:(?:can|could|would|will) (?:you|i|we) |(?:would|do) you mind |how (?:do|can|would|could) i |i (?:need|want|have|would like|am trying) to |trying to |(?:i |we )?(?:can|could) not (?=find )'+
  '|is there (?:a|any) way to |help me |let me |please |just |to |show me )+');
 // words nobody searches the text for on their own
 const DULL=new Set(words('homework work due today tonight tomorrow yesterday week weekend month grade grades score scores quiz quizzes test tests exam exams essay essays '+
  'lab labs assignment assignments project projects missing overdue late new next syllabus page pages reading readings module modules file files slides pdf pdfs '+
  'class classes course courses canvas home planner inbox message messages teacher email rubric link links zoom announcement announcements calendar schedule '+
  'anything something everything nothing thing things stuff it that this them one more time day date dates deadline deadlines help answer answers notes note text '+
  'word words info please again now anywhere somewhere mine my me i we you he she they open done finished start begin turn submit hand upload book textbook video '+
  'videos worksheet worksheets paper papers part first last best points point material materials handout handouts packet instructions directions unit chapter '+
  'section lesson most least highest lowest hardest easiest worst monday tuesday wednesday thursday friday saturday sunday mon tue tues wed thu thurs fri sat sun '+
  'left there here up out wrong right mistakes'));
 const EDGE=new Set(words('a an the my our your his her their any some all of for about in on at to is are was were be it its that this and or please anywhere somewhere again '+
  'now thing things stuff word term phrase anything something everything mentioned says say said do does did have has had we i you he she they teacher with from '+
  'right today really even ever how what why when where course'));
 // (a school subject with "syllabus" is that course's syllabus)
 const SUBJECTS=new Set(words('soc socio sociology chem chemistry bio biology phys physics apes geo geography geology geom geometry calc calculus precalc stats statistics trig '+
  'alg algebra orch orchestra band choir chorus theater theatre drama dance latin french spanish german chinese mandarin japanese psych psychology econ economics '+
  'gov government civics hist history apush whap euro lit literature english ela eng art ceramics photo photography pe gym health cs compsci coding programming '+
  'robotics engineering astro astronomy anat anatomy philo philosophy ethics religion journalism film music nutrition business marketing accounting '+
  'environmental forensics speech debate writing'));
const POLICY=says('late, late work, late homework, retakes?, phones?, calculators?, extra credit, attendance, absent, absences?, tardy, tardies, make ?ups?, corrections, grading, '+
  'weights?, weighting, participation, plagiarism, food, bathroom, dress code, supplies, office hours, curve, rounding, lowest, due dates, policy, rules?');
 const NOT_TEXT=says('my notes, my planner, my list, flash ?cards?, inbox, emails?, messages?, announcements?, bookmarks?, scene, theme, settings?, button, btn, toggle, widget, '+
  'click, take me, gadgets?, version, extension, helper, pose, font, reader, folder, on top, on the side, ai');
 function trim(v){
  const p=words(str(v)).filter(Boolean);while(p.length&&EDGE.has(p[0]))p.shift();while(p.length&&EDGE.has(p[p.length-1]))p.pop();
  return p.join(' ').replace(/^[^a-z0-9]+|[^a-z0-9%+]+$/g,'');
 }
 R['course-text']=(h,q,x)=>{
  if(h('job')||NOT_TEXT.test(q)||h('comment')||h('flag')||/^ (?:where|when) (?:do|can|should|could|am|did|will) i | (?:on|off) $/.test(q))return null;
  // (the course only when the line says it: one page called Syllabus does not make every syllabus that course's)
  const at=nameless(q,x.course,x.s).own,said=words(q),own=new Set([...at].map(i=>said[i])),course=at.size?x.course:null;
  const bare=(' '+said.map((w,i)=>at.has(i)?'course':w).join(' ')+' ').replace(/(?: course)+ /g,' course ').replace(LEAD,' ');
  let word='',place=false;
  for(const re of TEXT){const m=re.exec(bare);if(!m)continue;word=trim(m[1]);if(word){place=true;break;}}
  if(!word&&x.late){const m=PLAIN_FIND.exec(bare);if(m)word=trim(m[1]);}
  if(!word)return null;
  // ("tardy rule": the page says tardy)
  {const m=/^(.+) (?:rules?|policy|policies|stuff|thing|part|section|info)$/.exec(word);if(m&&m[1].split(' ').every(w=>!DULL.has(w)&&!COMMON.has(w)&&!KNOWN.has(w)))word=m[1];}
  // (a word typed in capitals is the one that counts: "how to cite in MLA")
  const loud=(x.raw.match(/\b[A-Z]{2,6}\b/g)||[]).filter(w=>!own.has(w.toLowerCase())&&word.split(' ').includes(w.toLowerCase()));
  if(loud.length===1&&x.raw!==x.raw.toUpperCase())word=loud[0].toLowerCase();
  const p=word.split(' '),syllabus=/ (?:syllabus|syllabuses|syllabi) /.test(bare);if(p.length>5)return null;
  const rule=syllabus&&/^(?:late (?:work|homework|assignments?)|missing (?:work|assignments?)|test dates?|grading|points|homework|extra credit)$/.test(word);
  if(!rule&&p.every(w=>DULL.has(w)||/^\d+$/.test(w)))return null;
  // ("design syllabus" is a course's syllabus, "late work syllabus" a rule in one)
  if(syllabus&&!course&&(p.length===1&&SUBJECTS.has(word)||/ syllabus $/.test(bare)&&!/ (?:in|on|from|per) (?:the |my |a )?syllabus $/.test(bare)&&!POLICY.test(' '+word+' ')))return null;
  if(/ (?:work|homework|assignment|quiz|test|lab|essay|project|worksheet|reading)$/.test(' '+word)&&!syllabus)return null;
  // (a piece of work, a file or a control of that name is opened as itself)
  const same=v=>{const t=' '+parts(v.title||v.name).join(' ')+' ';return p.every(w=>t.includes(' '+w)||w.length>4&&t.includes(' '+w.slice(0,-1)));};
  const told=x.late||/ (?:search|mention|mentions|mentioned|mentioning|say|says|said|talk|talks|talked|wrote|word|somewhere|anywhere|pages?|readings?|handouts?|slides|textbook) /.test(bare);
  if(!syllabus&&!told&&[...list(x.s.assignments),...list(x.s.workItems),...list(x.s.files),...list(x.s.pages)].some(same))return null;
  if(!place&&/ (?:course|class|teacher|calculator|timer|clock|biscuit|pony|paddock|dark|mode|tools?|planner|review|deck|room) /.test(' '+word+' '))return null;
  return {word,course};
 };

 // Grade impact: what a score would do, what still can be reached, and what the lowest one weighs.
 const GET='(?:get|got|getting|receive|score|scored|make|made|earn|fail|failed|failing|bomb|bombed|bombing|ace|aced|acing|skip|skipped|skipping|miss|missed|flunk|flunked|'+
  'tank|tanked|pass|passed|blow|mess up|messed up|screw up|do (?:not )?(?:do|turn in|submit|bad|badly|good|well|terrible|poorly|great|finish|hand in)|not do|leave|forget|'+
  'did (?:bad|badly|good|well)|redo|retake)';
 const MOVES='(?:raise|raises|lower|lowers|drop|drops|hurt|hurts|help|helps|change|changes|affect|affects|effect|bring up|brings? (?:my|it|the)|boost|tank|tanks|kill|kills|'+
  'ruin|ruins|save|move|moves|impact|pull (?:my|the) (?:\\w+ )?(?:grade|average) (?:up|down)|pull (?:up|down) my (?:grade|average)|sink|destroy|matter|matters|bump|happen|happens|do to|does to)';
 const IF_I=new RegExp(' (?:if|suppose|say|assuming|lets say) (?:i |we )?(?:only |just |still |totally |completely |do not )?'+GET+' ');
 const WOULD=new RegExp(' (?:would|will|does|do|can|could|did|how much|how bad|how badly|is|gonna|gon) .*'+MOVES+' ');
 const NUMBER_OF=/ (?:\d{1,3}(?:\/\d{1,3}|%)?|an? [a-f][+-]?|an? (?:zero|hundred)|zero|perfect|full (?:points|credit|marks)|half credit|[a-df][+-]?) /;
 // To be told of a new grade ("ping me when its graded", "grade alerts"): nothing pops up for grades, What's new has each new one.
 const PUT_OFF=/ what if i (?:do|start|finish|write|work on|study|turn in|hand in|submit) .*(?:tomorrow|tonight|later|in the morning|this weekend|next week|monday|tuesday|wednesday|thursday|friday|saturday|sunday) /;
 const GRADE_WORD='(?:grades?|graded|grading|scores?|marks?)';
 const TOLD_OF_GRADES=new RegExp(' (?:tell|let|ping|notify|alert|warn|buzz|message) me (?:\\w+ ){0,2}?(?:when|if|once|whenever|as soon as|about|abt|of|every time|on) (?:\\w+ ){0,8}?'+GRADE_WORD+' | (?:grades?|graded|scores?|marks) (?:alerts?|alarms?|notifications?|notifs?|notis?|popups?|pop ups?|pings?|reminders?) '+
  '| (?:alerts?|notifications?|notifs?|notis?|popups?|pop ups?|pings?|heads up) (?:\\w+ ){0,2}?(?:when|if|for|about|on|once|every time|whenever) (?:\\w+ ){0,6}?'+GRADE_WORD+' | how (?:do|will|would|can|could|should) i (?:know|find out|tell|see) (?:when|if|once) (?:\\w+ ){0,6}?(?:graded|grades?|scores?) '+
  '| (?:got|gets|get|is|are|been) graded (?:\\w+ ){0,5}?tell me ');
 R['grade-impact']=(h,q,x)=>{
  if(/^ (?:so )?what (?:counts|matters|weighs) (?:the )?most(?: (?:for|in|on|to) (?:my |the )?(?:final )?(?:grades?|class|classes|average|gpa))?(?: right now)? $/.test(q))return {};
  if(TOLD_OF_GRADES.test(q))return null;
  // (work put off to another day is a question for the plan, not for the grade)
  if(PUT_OFF.test(q)&&!/ (?:grades?|score|average|points|zero|impact) /.test(q))return null;
  // (its own name is read by the readers of names; what it leaves out is asked of it here)
  if(!h('job')&&/ grade impact /.test(q)&&/ (?:dropped|drops|lowest|worst) /.test(q)&&/ (?:ignores?|leaves? out|counts?|includes?|drops?|dropped|skips?|uses?|knows?) /.test(q))return {dropped:true};
  if(h('job')||/ (?:grade impact|due|late work|deadlines?|gpa|pretend assignments?|prompt|extension) /.test(q))return null;
  // (moved to a day: the planner's)
  if(/ (?:move|push|bump|shift|reschedule|switch|change|put) /.test(q)&&/ (?:to|until|till|for|on|by) (?:\w+ ){0,2}(?:mon|tue|tues|wed|thu|thurs|fri|sat|sun|monday|tuesday|wednesday|thursday|friday|saturday|sunday|tomorrow|today|tonight|next week|weekend|later|noon|\d{1,2}(?::\d\d)?(?: ?[ap]m)?) /.test(q)&&!h('grade'))return null;
  if(/ (?:what if (?:grade|calculator)|grade (?:calculator|predictor|simulator|predictions?)) /.test(q))return {};
  const grade=h('grade')||/ (?:score|scores|class) /.test(q)||!!x.course,work=!!x.work||h('work'),number=NUMBER_OF.test(q);
  if(IF_I.test(q)&&(work||number||grade)&&!/ (?:miss class|miss school|late) /.test(q))return {};
  if(WOULD.test(q)&&(number&&grade||work&&(grade||number)||/ (?:my|the) (?:whole )?(?:grade|average|score) /.test(q)&&(work||number)))return {};
  // (what is needed for an A, to pass, to keep a 90: it works that out)
  if(/ (?:what|how much|how many points|which grade|which score) (?:\w+ ){0,3}(?:do|would|will|did|can) i (?:\w+ ){0,2}(?:need|have to (?:get|score|make)|got to get|gotta get) /.test(q)&&
   / (?:for|get|keep|reach|have|end with|finish with|make|be at|stay at) (?:an? |the |my |at least |above |over )*(?:[a-d][+-]?|\d\d%?|\d\d percent|passing) (?!(?:page|day|week|minute|hour|question|problem|part|word)s? )| (?:to|and) (?:still )?pass(?:ing)? /.test(q)&&!/ (?:bring|study|know|read|buy|wear) /.test(q))return {};
  // (what moves it: "what would change my calc grade", "whats dragging my grade down", "how do i raise my bio grade")
  if(/ (?:what|which \w+|anything|something) (?:else )?(?:would|could|can|will|might|does) (?:\w+ )?(?:change|affect|raise|improve|boost|help|hurt|lower|fix|save|bring up|bring down|pull up|pull down) (?:my|the) (?:\w+ ){0,3}(?:grades?|average) $/.test(q)||
   / (?:what|which \w+) (?:is|was|keeps) (?:\w+ )?(?:pulling|bringing|dragging|hurting|killing|lowering|tanking|ruining) (?:down )?(?:my|the) (?:\w+ ){0,3}(?:grades?|average) /.test(q)||
   / how (?:do|can|could|would|should) i (?:\w+ )?(?:raise|improve|boost|fix|save|bring up|pull up) (?:my|the) (?:\w+ ){0,3}(?:grades?|average) /.test(q)||
   / how (?:do|can|could|would|should) i (?:\w+ )?(?:get|bring|pull) (?:my|the) (?:\w+ ){0,3}(?:grades?|average) (?:back )?(?:up|higher|better) /.test(q))return {};
  if(/ (?:best|highest|worst|lowest|max|maximum|most) (?:possible )?(?:grade|score|average|percent)? ?(?:i can|can i|i could|could i|possible|i will|end up|still)/.test(q)&&(grade||work))return {};
  if(/ (?:can|could|will|am) (?:i|we) (?:still )?(?:able to |going to )?(?:get|have|pass|end with|end up with|finish with|make|pull off|reach|keep|save) /.test(q)&&
   (/ (?:an?|the) [a-d][+-]? | (?:pass|passing) |\d\d%? /.test(q))&&(grade||work||x.n<=6)&&!/ answer /.test(q))return {};
  // (an A in English: still possible?)
  if(/ [a-d][+-]? (?:is |in \w+ )?(?:still )?(?:possible|reachable|doable|realistic) | (?:possible|realistic) (?:to (?:get|have) )?(?:an? )?[a-d][+-]? /.test(q))return {};
  if(/ (?:drop|drops|dropped|dropping|do not count|does not count|not counted) /.test(q)&&/ (?:lowest|worst|low|quiz|quizzes|tests?|scores?|grades?|homework) /.test(q)&&
   !/ (?:drop|dropping) (?:the |this |my |a )?(?:class|course) /.test(q))return {dropped:true};
  if(/ (?:lowest|worst) /.test(q)&&/ (?:count|counts|counted|matter|matters|replaced?|erased?|ignored?|go away|excluded?|crossing out|crossed out|crosses out|cross out|left out|leaves out) /.test(q))return {dropped:true};
  // ("how bad did the lab tank physics", "try 85 on unit 4")
  if(work&&/ how (?:bad|badly|much|far) .*(?:tank|tanks|tanked|hurt|hurts|killed|kills|ruined|ruins|dropped|drops|lowered|lowers|dragged|drags|sank|sinks|damaged?) /.test(q)||x.work&&/^ (?:please |can i |let me |i want to )?try (?:a |an |out )?(?:\d{2,3}|[a-d][+-]?) (?:on|for|in) /.test(q))return {};
  if(/ (?:how much|how heavy|how big) .*(?:count|counts|weigh|weighs|weighted|matter|matters) /.test(q)&&work)return {};
  if(work&&/ (?:is|are) .*worth (?:doing|it|finishing|turning in|my time|the effort|the time) /.test(q)&&!/ points? /.test(q))return {};
  if(work&&/ (?:can|could|if|what if|should) (?:i )?.*(?:fail|flunk|bomb|skip) .* (?:and|but) (?:still )?(?:pass|get|have|keep|be) /.test(q))return {};
  if(/ (?:zero|0|\d{2,3}) on /.test(q)&&work&&/ (?:what|how|would|does|happens) /.test(q)&&!/ (?:did i|i got|why) /.test(q))return {};
  if(/ (?:bring|get|pull|raise) (?:my |the )?(?:\w+ )?(?:grade|average|score) (?:up|back up|to|higher) /.test(q))return {};
  // (a made-up score; and one work skipped, failed or done again: how bad, is it worth it)
  if(/ (?:fake|pretend|made up|made-up|hypothetical|imaginary|imagine|try (?:out )?a) (?:a |an )?(?:score|grade|\d{2,3}) /.test(q))return {};
  if(work&&/ (?:skip|skipping|fail|failing|bomb|bombing|ace|acing|miss|missing|redo|redoing|retake|retaking|zero|not doing) /.test(q)&&
   / (?:how bad|worth it|hurt|hurts|matter|matters|ok|okay|what happens|bad idea|screwed|affect|damage) /.test(q))return {};
  return / (?:one|a|1|this) (?:bad|terrible|failed|low) (?:test|quiz|grade|score|exam|essay) /.test(q)&&/ (?:average|grade) .*(?:gone|ruined|dead|done|over|screwed|toast|tanked|down) /.test(q)?{}:null;
 };

 // Deadline alerts: a notice on the computer before work is due.
 const NOT_ALERTS=says('announcements?, inbox, messages?, emails?, graded, grades?, comments?, feedback, bookmarks?, alarm clock, preset, button, btn, deadline changes, website, ads?, '+
  'quiz me, laundry, dentist, canvas notif\\w+, you warning, you waving');
 R.alerts=(h,q,x)=>{
  if(/^ (?:can you |could you )?(?:tell (?!me )|msg |message |text (?!me )|email (?!me )|e mail |call |reply |respond |write )/.test(q)||/^ (?:open|find|read|where is) .*warnings? /.test(q))return null;
  if(NOT_ALERTS.test(q)||/ (?:my|show|list|see|view|clear|delete|cancel|remove|undo|what|which|open) (?:my |the |all |all my |that )?reminders? /.test(q))return null;
  const due=h('due')||h('work')||/ (?:things|everything|something|anything|class|classes) /.test(q),before=h('before')||/ (?:day|night) before /.test(q);
  // ("tell me when bio is due": a question, answered with the day)
  if(/^ (?:please |can you |could you )?(?:tell|let) me (?:know )?when (?!.*(?:stuff|things?|something|anything|work|homework|assignments?|everything|it|its|deadlines?) )(?:my |the |our )?(?:\w+ ){1,5}(?:is|are) due (?:please )?$/.test(q))return null;
  if(/ remind me (?:to|that|about) /.test(q)||/^ (?:set|add|make|create) (?:me )?(?:a |an )?(?:reminder|alarm|timer) /.test(q)&&!/ (?:everything|all|every|homework|deadlines?|due) /.test(q))return null;
  if(/ (?:remind|tell|ping|notify|alert|warn) me (?:to|about) (?:the |my |a )?\w/.test(q)&&!/ about (?:everything|homework|deadlines?|due dates?|assignments|due stuff|all) /.test(q))return null;
  // (in ten minutes, at five: a timer or a reminder of its own)
  if(/ in (?:\d+|an?|half an?) (?:min|hour|half) /.test(q)||/ (?:at|for) (?:\d|noon|midnight)/.test(q)&&!/ (?:hour|min|day|days) (?:before|ahead|early) /.test(q))return null;
  const loud=h('alert'),noise=h('noise'),told=/ (?:remind|tell|text|email|warn|notify|ping|alert|nudge|bug|let|poke|beep|buzz) me /.test(q)||h('remind');
  // (one piece of work he is asked to be reminded of is a reminder of its own; an alert for it is one of these)
  const pointed=x.work||x.lastItem||/ (?:it|that|this) /.test(q)&&!/ (?:it|this|that) (?:is |gets )?(?:too )?late /.test(q);
  if(told&&!loud&&!noise&&pointed&&!/ (?:everything|always|every|all) /.test(q))return null;
  if(x.lastItem&&before&&!due)return null;
  if(loud&&(due||before||x.work||x.course||x.n<=4||/ (?:on|off|get|want|how|working|nothing|never|stopped|enable|disable|computer|laptop|screen|browser|quiet|sound|chrome) /.test(q)))return {};
  if(noise&&(before&&(due||x.n<=6)||/ (?:deadlines?|due) /.test(q)))return {};
  if(told&&before&&(due||/ (?:\d+|a|one|1|the|couple|few) (?:hour|min|day|days|night) (?:before|ahead|early|in advance) /.test(q)||x.n<=6))return {};
  if((loud||noise||told)&&/ (?:when|if|whenever|that) .*(?:due|deadline|missing) /.test(q))return {};
  if(/ reminders /.test(q)&&!/ (?:to|about) \w+ing /.test(q)&&
   (due||/ (?:no|stop|over|only|after|during|every|all|too many|more|less|fewer|daily|weekends?|break|school|night|quiet|off|on) /.test(q)))return {};
  if(/ (?:keep|always|constantly|often|usually) (?:on )?(?:forget|forgetting|missing|miss|losing track) /.test(q)&&(due||/ (?:turn|hand|submit) /.test(q)))return {};
  return / (?:forget|forgetting|forgetful) /.test(q)&&due&&(loud||told||/ (?:help|stop) /.test(q))?{}:null;
 };

 // The rings of Progress: how much of this week is done, what a ring means, and taking them off Home.
 const NOT_RINGS=says('unit circle, circle graph, circle theorems?, boxing, telephone, phone, wedding, class ring, saturn, tree, ring in, ring me, ring at, progress report, '+
  'in progress, works? cited, ferris, steering, ring finger, bell, bells, timer');
 R.rings=(h,q,x)=>{
  if(NOT_RINGS.test(q)||h('job')&&!/ (?:explain|add) .*(?:rings?|circles?|progress) /.test(q))return null;
  const ring=h('ring'),plain=/ (?:rings?|circles?|donuts?|wheels?|round things?) /.test(q);if(x.work&&!plain)return null;
  if(ring){
   if(/ (?:hide|remove|get rid|turn off|switch off|delete|take (?:off|away|out)|do not want|disable|no more|off|without) /.test(q))return {show:false};
   if(/ (?:bring|add|put|turn on|enable|only want|want|where (?:did|are|is)|lost) /.test(q)&&!/ (?:what|why|how) /.test(q))return {show:true};
   if(!plain&&h('marks'))return null;
   if(plain&&/ (?:what|why|mean|means|how|does|do|is|are|fills?|full|empty|stuck|counts?|wrong|for|resets?|when|colors?|red|green|closes?|backwards|going|which|keeps) /.test(q))return {meaning:true};
   return {};
  }
  if(!x.course&&/ how (?:am i|are we) (?:doing|going) (?:so far )?(?:this|the) week /.test(q))return {};
  if(/ (?:grades?|averages?|scores?|left|remaining|long|time|until|points|due) /.test(q)||x.course&&!/ (?:percent|percentage|how far) /.test(q))return null;
  const much=/ (?:how (?:much|many|far)|percent|percentage|fraction|portion|most of|amount|half) |%/.test(q),done=h('done')||/ (?:along|behind|got done|checked off) /.test(q);
  if(much&&done&&(h('span')||h('work')||/ i /.test(q)||x.n<=4))return {};
  if(done&&/ (?:today|this week|the week|for the day) /.test(q)&&/ (?:am i|are we|yet|all) /.test(q)&&!/ (?:i am|mark) /.test(q))return {};
  return / (?:am i|are we) (?:almost |nearly |all |close to )?(?:done|finished|caught up|on track|on top) /.test(q)&&/ (?:week|today|work|homework|everything|track|caught up) /.test(q)?{}:null;
 };

 // What's new: work, grades, comments and moved dates since the last look.
 const SINCE=new RegExp(' (?:since (?:'+['monday','tuesday','wednesday','thursday','friday','saturday','sunday','mon','tue','tues','wed','thu','thurs','fri','sat','sun'].join('|')+
  '|yesterday|last|this|i|the|my|class|school|lunch|then|morning|break|noon)|after last time|after i (?:left|looked)|while i was|over the (?:weekend|break)|'+
  'when i was (?:gone|out|away|sick|asleep)|out sick|was (?:absent|gone|sick)|during (?:the )?(?:weekend|break)|from (?:yesterday|the weekend|last week)|'+
  'in the last (?:day|week|few days|couple days)) ');
 const NOT_NEWS=says('announcements?, announce, inbox, emails?, messages?, version, extension, canvas harness, scenes?, theme, market, password, flash ?cards?, cards?, files?, deadline changes, '+
  'missing work, overdue, missing assignments, timer, binder, layout, name, reply, replied, replies, my \\w+ post');
 const DID=/ (?:did|does|anyone|anybody|teacher|teachers) (?:\w+ ){0,3}(?:post|add|grade|change|move|update|put up|upload|assign|release|publish|push back|extend|reschedule|postpone) /;
 R['whats-new']=(h,q,x)=>{
  if(/^ (?:(?:any|my|the|see|show|show me|check|open|do i have|have i got|got|are there|is there) )*(?:new|latest|newest|recent) (?:grades?|scores?|marks)(?: yet| today| posted| please)* $|^ (?:new|news|new news|the news|updates?)(?: please)? $/.test(q))return {};
  if(TOLD_OF_GRADES.test(q)&&!/ remind me /.test(q))return {tell:true};
  if(/^ (?:are|is|did|have|has|do) (?:my |the |any )*(?:grades?|scores?|marks) (?:\w+ )?(?:in|out|up|posted|back|update|updated|change|changed|released|here) (?:yet |today |now )*$/.test(q))return {};
  if(h('job')||NOT_NEWS.test(q)||/ (?:my own|grade|average) .*(?:raise|lower) /.test(q))return null;
  // (what one teacher posted or said is an announcement; a grade on one work or in one course is that grade)
  const poster=/ (?:did|has|does) (\w+) (?:post|posted) (?:any|some|new|stuff|something)/.exec(q);if(poster&&x.course&&SUBJECTS.has(poster[1]))return {};
  if(/ (?:did|has|does) (?!any|the |my |they |she |he |course )(?:\w+ ){1,2}(?:post|say) | about the /.test(q)||/ (?:grade|graded) (?:my|the) | new (?:grades?|scores?) (?:in|for|from) /.test(q))return null;
  if(/ graded /.test(q)&&/ (?:my|the|that|this) (?:\w+ ){0,4}(?:quiz|test|exam|essay|lab|homework|project|paper|report|worksheet|assignment|draft|midterm|final) /.test(q))return null;
  if(x.course&&/^ (?:(?:what is|whats|anything|any|the|my|see|show|show me) )*new(?: (?:stuff|things?|updates?|posts?|work|assignments?))?(?: (?:in|for|from|on))? $/.test(x.rest))return {};
  const asks=/ (?:did|has|have|was|were|is|are|any|anything|something|what|which|got|gets?|who|how many|new|things|stuff) /.test(q),mine=/ (?:can i|how do i|i want|change my|move my|move it|change it|did i change|i moved|i changed) /.test(q);
  if(x.n<=6&&!mine&&/ (?:moved|changed|updated|shifted|different|new) (?:due |test |quiz )?(?:dates?|deadlines?) $/.test(q))return {};
  const told=h('newsy')||DID.test(q);
  if(SINCE.test(q)&&(/ (?:what|anything|any|something|new|happened|missed|miss|graded|grades|update|came|come) /.test(q)||told)&&!/ (?:study|sleep|late) /.test(q))return {};
  // (one piece of work: is it graded yet? that is its grade)
  if(/ (?:graded?|grading) /.test(q)&&(x.work||/ (?:my|the) .*yet /.test(q)))return null;
  if(told&&asks&&!mine&&!/ (?:policy|when is) /.test(q)&&(h('thing')||h('somebody')||x.course||h('work')||/ (?:dates?|deadlines?) /.test(q)))return {};
  if(/ (?:what (?:did i|have i|i)|did i|have i|anything i|everything i) (?:miss|missed|missing) (?:yesterday|today|at school|in class|friday|monday|last week|while|when|on|from) /.test(q))return {};
  if(/^ (?:what (?:did i|have i) (?:miss|missed) .+|catch me up|fill me in|update me|get me caught up|bring me up to speed) /.test(q)&&!/ (?:in|on) \w+ (?:quiz|test) /.test(q))return {};
  if(/ (?:latest|newest|most recent|recent|new) (?:stuff |things |updates? |activity |work |posts? |news )?(?:from|in|for|on|across|with) (?:all )?(?:my |the )?(?:class(?:es)?|courses?|teacher|canvas|school) /.test(q))return {};
  if(/ (?:anything|something|what is|what all is|any|how many) (?:else )?(?:new|recent)(?: stuff| things| updates?| activity)? /.test(q)&&(x.course||x.n<=5||/ (?:canvas|class|classes|courses|school|teacher) /.test(q)))return {};
  return /^ (?:any |the |my |see |show |show me )*(?:latest|recent|new) (?:updates?|activity|changes|stuff|news|things) $|^ (?:recent activity|class updates?|updates? (?:from|in|on) .*(?:class|classes|courses|canvas)) /.test(q)?{}:null;
 };

 const ORDER=['other-computers','screen-sharing','dark-hours','feedback','save-files','handed-in-elsewhere','course-text','grade-impact','alerts','rings','whats-new','flag'];
 // what each place needs switched on (features.js): without it, a place nobody else knows says it is off, and any other line goes on
 const NEEDS={'other-computers':'customization','screen-sharing':'demo-mode','dark-hours':'dark-hours',feedback:'grades','save-files':'materials','course-text':'course-search',
  'grade-impact':'grade-impact',rings:'planner','whats-new':'deadline-changes'};
 const isOn=(s,id)=>{const f=s?.features;if(!Array.isArray(f))return true;const row=f.find(v=>v&&v.id===id);return row?row.on!==false:f.length===0;};
 const ALONE=new Set(['other-computers','screen-sharing','dark-hours','save-files','feedback']);
 const lacking=(s,id)=>{const row=list(s?.features).find(v=>v&&v.id===id);return row&&row.on===false?str(row.name)||id:'';};
 function read(line,s={},session={},{late=false}={}){
  const raw=str(line);if(!raw.trim()||raw.length>260||/["“”;>]|https?|:(?!\d)/.test(raw))return null;
  const M=Mind();if(!M)return null;
  const q=spelled(raw,s),n=words(q).length;if(n>40)return null;
  const plain=t=>str(t).replace(/\bhis(?= (?:\w+ )?(?:flags?|sign|comments?|feedback|notes?|remarks?|corrections?|syllabus|pages?)\b)/gi,'the');
  const course=courseSaid(plain(raw),q,s)||courseSaid(plain(q),q,s)||null,work=workOf(q,s,course);
  const x={s,raw,n,course,work,late,rest:nameless(q,course,s).rest,lastItem:session?.lastItemId||session?.itemId||'',asked:/\b(?:please|pls|plz)\b/i.test(raw)},h=name=>IDEA[name].test(q);
  // (a course only guessed from the work named is that work's course)
  const of=work?list(s.courses).find(c=>str(c.id)===str(work.courseId)):null;
  // (two requests in one line are taken apart by the engine)
  if(/ then (?:show|hide|turn|set|open|make|add|move|put|remove|enable|disable|start|mark|go|back|on|off|switch) /.test(q)||
   / and (?:show|hide|open|set|add|move|put|remove|enable|disable|start|mark|switch (?:to|on|off)|go to) (?!(?:my |the |all )*(?:names?|grades?|scores?|marks?) )/.test(q))return null;
  // (a Home module, one of his skills, or a setting asked for by its name is that control's own)
  if(/ (?:modules?|widgets?|skills?) /.test(q)||/^ (?:where|how) (?:can|do) i (?:change|set) (?:the |my )?(?:teachers? )?feedback $/.test(q))return null;
  const about=!late&&named(q,s,course);
  for(const place of late?['course-text']:ORDER){
   if(about&&NAMED.has(place))continue;
   const shut=!!NEEDS[place]&&!isOn(s,NEEDS[place]),lacks=shut&&ALONE.has(place)?lacking(s,NEEDS[place]):'';if(shut&&!lacks)continue;
   let hit=null;try{hit=R[place](h,q,x);}catch{hit=null;}
   if(!hit)continue;
   const where=Object.hasOwn(hit,'course')?hit.course:course||(['feedback','grade-impact'].includes(place)?of:null);
   return {place,q,work,...hit,course:where||null,...(lacks?{lacks}:{})};
  }
  return null;
 }
 // ---------------------------------------------------------------- the second look
 // A line the engine could only guess at is weighed. Every row of hints that stands in it adds its weight once, what speaks against a place
 // takes away, and the place with the most wins, when it has enough and no other comes near. #work, #open, #course, #number, #hours: the line
 // names a piece of work (still to do), a course, a score, the two times of an evening.
 const ENOUGH=3,CLEAR=.75;
 const HINTS={
  flag:[[3,'flags?'],[2.5,'signs?, stick, pole, banner, board, placard'],[2,'waving, waves?, holding, holds?, carrying, carries, holding up, pointing, worried about, worrying, worries, telling me, tell me, warning me, trying to, want from me, '+
    'wants from me, showing me, bothering, jumping, staring, excited, mad'],[1.5,'urgent, soonest, nearest, closest, earliest, first, next up, coming up, right away, hurry'],[1,'you, your, him, he, his, pony, horse, biscuit, pet, little guy, buddy'],
   [1,'which, one, thing, assignment, homework, due, late, class'],[-3,'#course, settings?, size, bigger, smaller, name, rename, food, treat, sleep, hide, football, country, share, sharing']],
  'save-files':[[2.5,'zips?, zipped, zipping, bulk, mass download, download all, export, exports, exporting, backups?, back up, backing up, pack up, packed, pack, bundles?, bundled, offline, usb, flash drive, thumb drive, hard drive, extract'],
   [2.5,'downloads?, downloading, downloaded, dl'],[2,'save, saves, saving, saved, copies'],[1,'grab, keep, keeping, get, take, put, stash, collect, gather'],
   [1.5,'files, file, pdfs?, slides, slideshows?, powerpoints?, ppts?, handouts?, worksheets, readings, materials, docs, documents, lectures, packets, resources, attachments, teacher notes, class notes, folders?'],
   [1.5,'all, every, everything, whole, entire, each, at once, one by one, one at a time, together, multiple, many, full, complete, bunch, in one, one go'],[1,'#course, class, classes, course, courses, semester, unit'],
   [1,'before (?:break|the|school|summer|canvas|it|class|winter|spring|semester|finals), when canvas, for the (?:plane|flight|trip|bus|train|ride|break|summer), for (?:break|tutor|summer|later|good|myself), in case, to keep, computer, laptop, desktop, drive, phone'],
   [-1.5,'rubric, worksheet, pdf, slide, syllabus, essay, report, packet, reading, page'],[-3,'(?:save|saving|download|downloading|keep|get|take|put|grab) (?:this|that|it|these|those), link, spot, seat, draft, progress, grades?, scores?, planner, plans?, timer, calendar, layout, theme, scene, settings, money, energy, time, bookmark, submit, submission, turn, due, my notes, save me, saves me, app, extension, canvas harness, game, video, study guide, quiz, test, exam, emails?, notifications?, \\d+ ?(?:min|mins|minutes|hours?|hrs?)']],
  feedback:[[2.5,'(?:did|does) ~ write, mess up, messed up, screw up, screwed up, went wrong, go wrong, marked down, points off, lose points, lost points'],[3,'red pen, markups?, marked up, mark ups?, feedback, comments?, commented, remarks?, critiques?, annotations?, annotated, corrections, scribbled?, scribbles, sticky notes?'],
   [2,'wrote, written, typed, said, says, say, left ~ notes?, thinks?, thought, liked?, hate[sd]?'],[1,'left, leave, notes?, response, typing'],
   [2,'do wrong, did wrong, got wrong, get wrong, wrong, mistakes?, errors?, took off, take off, taken off, deducted, docked'],[.5,'why, how come'],
   [1.5,'teacher, she, he, they, grader, sub, ta'],[1,'my, #graded'],[1,'score, grade, essay, lab, quiz, test, paper, work, assignment, project, homework, drawing, dbq, draft, #work'],[.5,'read, see, find, show, open, look, where, again, #course'],
   [-3,'announcements?, announced, inbox, messages?, emails?, discussion, reply, classmates?, friends?, due, canvas says, syllabus, somewhere, anywhere, allowed, allow, page, before, posted, new, change, put, back, plan, attempts?, tries, retakes?, extension, how do i, how should i, how to, write up, write my, write the, help me, helper, late work, submit, accept']],
  alerts:[[2.5,'alerts?, notifications?, notify, notified, pings?, pinging, pinged, buzz, buzzes, buzzing, beeps?, beeping, dings?, dinging, chimes?, nudges?, pop ?ups?, popping up, pops up, reminders, deadline alerts'],
   [2,'warn, warns, warned, warnings?, heads up, remind me, tell me, tells me, let me know, yell at me, bug me, poke me, shout, wake me, reminds? me, bother me, spam, spamming, alarms?'],
   [2,'before, ahead, early, earlier, in time, too late, before late, until its late, forget, forgetting, in advance, last minute'],[1.5,'due, deadlines?, late, missing'],[1,'homework, work, assignments?, things, stuff, everything, class, classes, #course'],
   [1,'on, off, stop, stops, keeps, keep, enable, disable, mute, quiet, silent, computer, laptop, screen, desktop, chrome, browser, corner, windows, even, working, too many'],
   [-3,'timer, graded, grades?, scores?, announcements?, messages?, emails?, inbox, friend, mom, dad, my friend, dark, light, sharing, focus, break, tomorrow, tonight, at \\d+, in \\d+, \\d+ ?(?:min|mins|minutes|hours?|hrs?), about the']],
  'course-text':[[3,'mentions? of, which page, what page, what pages, ctrl f, control f, where does it say'],[2,'search, searching, searches, find, look up, look for, looking for, mentions?, mentioned, mentioning'],
   [1.5,'says?, said, talks? about, wrote, written, covers?, covered, explains?, explained, about, somewhere, anywhere, defined?, listed'],
   [1.5,'pages?, readings?, syllabus, modules?, handouts?, textbook, text, instructions, course, canvas, rules?, policy, policies'],[-4,'my notes, planner, scene, theme, settings, announcements?, inbox, messages?, emails?']],
  'handed-in-elsewhere':[[2,'turn ~ in, turned ~ in, turning in, hand ~ in, handed ~ in, where ~ goe?s?, where ~ put, submit, submitting, submission, upload, uploading, drop ?box, take my, accept, accepting, turnitin'],[1.5,'goes, go, put, drop, send, box, slot, spot, attach, answers?'],[2,'#site'],[1,'where, how, why, not, will not, can not, link, tag, page, site, website'],
   [1.5,'#open'],[-2,'late'],[-3,'#graded, wrote, comments?, feedback, wrong, grade, score, note, notes, remind, off, back, pose']],
  'whats-new':[[2.5,'new, newest, latest, recent, recently, updates?, updated, not seen, unseen, have not (?:seen|looked|read|opened|checked), since, last time, last looked, last checked, caught up, catch up, catch me up, fresh, changes'],
   [2,'changed, moved, moving, added, adds?, adding, posted, posting, posts, post, appeared, showed up, shows up, different, switched, dropped, uploaded, put up, pushed'],[1.5,'graded'],[1.5,'miss, missed, missing out, while i was, gone, away, absent, sick, asleep, today, yesterday, weekend'],
   [1,'stuff, things, anything, something, what, lists?, spot, due dates?, dates?, deadlines?, assignments, work, canvas, class, classes, courses, #course, teacher, teachers'],
   [-2,'#work'],[-3,'my, note, notes, theme, scene, version, extension, computer, laptop, password, announcements?, messages?, dark, card, cards, timer, move, missing, grade, score, essay, study, about the, discussions?, disc, need to post, laptops?, computers?, slides, pdf, i added, remove, delete, stop']],
  rings:[[3,'rings?, circles?, donuts?, doughnuts?, meters?, gauges?, dials?, wheels?, hoops?, pie chart, progress bars?, progress'],[2,'percent, percentage, how much, how far, fraction, round, bars?'],[1.5,'done, finished, complete, completed, along, through'],
   [1,'today, week, this week, weekly, day'],[1,'fill, fills, filling, filled, color, colors, hide, mean, means, close, closing, closed, full, empty, per class, each class, each course'],
   [-3,'grades?, scores?, average, clock, timer, battery, unit circle, theorem, story, phone, bell, minutes, due, geometry, report, music, band']],
  'grade-impact':[[2.5,'try ~ \\d+%?, compare ~ [0-9/%]+, zero damage'],[3,'what if (?:score|grade|i)?, hypothetical, pretend, imagine, imaginary, fake (?:score|grade|number|test|quiz), made up (?:score|grade|number), grade calculator, grade impact, simulate, simulator, predict, prediction'],
   [2,'hurts?, damage, damages, tanks?, tanked, tanking, ruins?, ruined, kills?, killed, affects?, affected, impact, impacts, lowers?, lowered, raises?, raised, brings? (?:me |it |my )?(?:up|down), drags?, sinks?, saves? me, saves? my, rescue, boosts?, helps? my, '+
    'worth, matters?, counts?, weighs?, weight, heavy, heaviest, swing'],[1,'changes?, change'],[1.5,'zero, fail, failed, failing, flunk, bomb, bombed, skip, skipped, skipping, ace, aced, perfect, #number, bad, worst, lowest, drop, drops, dropped, highest, best'],
   [1.5,'grade, grades, average, gpa, letter, percent, score, [a-d][+-]?, passing, pass'],[1,'#work, #course, test, quiz, final, exam, essay, lab, try, compare, test out, possible, still, chance, need, how bad, how much'],
   [-3,'why, comments?, feedback, wrote, teacher, due, study, turn, timer, minutes, remind, hide, show, dark, share, sharing, plan, help me, note, colou?rs?, art, icon, language, name, fake quiz, practice quiz, quiz me']],
  'dark-hours':[[2.5,'(?:light|dark) (?:sooner|earlier|later|longer|too early|too late), (?:mornings?|evenings?|nights?) (?:light|dark|bright), nightly switch, lights out'],[2,'dark, darker, darkness, black, dim, dims, dimmer, lights? out, lights? off, night mode, dark mode'],[1.5,'light, lights, bright, brighter, white, blinding, glare'],[2,'#hours, automatic, automatically, auto, schedule, scheduled, nightly, by itself, on its own, every night, itself, hours'],[.5,'clock'],
   [1.5,'sooner, earlier, later, too early, too late, longer, shorter, sunset, sunrise, sundown, night, nights, evening, evenings, morning, mornings, dusk, dawn'],[1,'switch, switches, switching, start, starts, stop, stops, cancel, keep, keeps, turn, turns, make, set, when, why, page, screen, canvas'],
   [-3,'art, essay, homework, due, chapter, remind, reminder, ages, matter, sharing, scene, color, plan, timer, focus, study, quiz, test, work, message, class, bedtime, my eyes']],
  'screen-sharing':[[3,'presenting, screen ?sharing, shar(?:e|ing) ~ screen, look(?:ing)? ~ screen, see(?:ing)? ~ screen'],[2.5,'screen ?share, sharing, present, casting, cast, projecting, projector, airplay, mirroring, screen ?record(?:ing)?, recording, smart ?board, on the board, zoom, on a call, on the tv, streaming, demo'],
   [2,'hide, hides, hiding, hidden, unhide, cover, blur, blurry, private, privacy, censor, mask, fake names?, fake grades?, not want ~ see, not see, not ~ look, stop ~ (?:seeing|looking), incognito, secret'],
   [1.5,'names?, grades?, scores?, points, marks, personal, info, real'],[1.5,'next to me, behind me, over my shoulder, everyone, people, somebody, someone, friends?, girl, guy, kid, boy, person, classmates?, tutor, mom, dad, parents, the class, teacher, looking, watching, peeking, sees?'],
   [1,'screen, now, done, over, whole, stuff, everything, off, stop, computer'],[-3,'rubric, slides, practice, due, essay, study, #work, #course, dark, remind, partner, script, module, clock, bookmarks, homework, note, files?']],
  'other-computers':[[2.5,'switched (?:laptops?|computers?|devices?), switching (?:laptops?|computers?|devices?), (?:second|2nd|other|new|another) (?:laptop|computer|pc|chromebook|macbook), lists? ~ at (?:school|home), plans? ~ at (?:school|home)'],[2,'computers?, laptops?, chromebooks?, macbooks?, macs?, pcs?, desktops?, devices?, imac'],[2,'syncs?, synced, syncing, connect, pair, transfer, follow me, follows me, come with me, carry over, everywhere, both'],[1.5,'copy, copies, link'],
   [1.5,'second, 2nd, other, another, new, old, school, home, library, dorm, downstairs, upstairs, switched, switching, swap, swapped, only, too, also, same, again, different, borrowed, loaner, moms?, dads?, brothers?, sisters?'],
   [1.5,'plans?, planner, lists?, to dos?, tasks?, notes, stuff, things, everything, settings, these, reminders, data'],[1,'show, shows, showing, gone, missing, lost, there, here, keep, have, see, move, use, using, type, retype, redo'],
   [-3,'charge, charger, dark, bright, alerts?, notifications?, before, homework, #work, #course, screen, sharing, files?, pdfs?, print, buy, broken, died, science, virus, battery, download, late, due, remind, overnight, yesterday, morning, block, cleanup']]
 };
 // a place is only guessed when the line speaks of its own matter at all
 const MUST={'dark-hours':says('dark, darker, darkness, black, dim, dims, dimmer, lights?, bright, brighter, white, nightly, sunset, sunrise, sundown')};
 const WEIGHED=Object.fromEntries(Object.entries(HINTS).map(([k,rows])=>[k,rows.map(([n,t])=>[n,says(t)])]));
 // what is left of a line once the words of asking are gone: the word to look for in the course's pages
 const ASKING=new Set(words('search searching searches find look looking lookup up for mention mentions mentioned mentioning mentionned where does do did it say says said ctrl control f which what page pages reading readings '+
  'syllabus module modules handout handouts textbook text instructions course courses class classes canvas rule rules policy policies talk talks talked about wrote written write cover covers covered explain explains explained somewhere '+
  'anywhere defined define listed word on its is but i do not know idk remember saw read seen teacher my the a an in of from any all why will would can could me'));
 function weigh(line,s={},session={}){
  const raw=str(line);if(!raw.trim()||raw.length>260||/["“”;>]|https?|:(?!\d)/.test(raw))return [];
  const M=Mind();if(!M)return [];
  const q=spelled(raw,s),n=words(q).length;if(n>40)return [];
  const course=courseSaid(raw,q,s)||courseSaid(q,q,s)||null,work=workOf(q,s,course),hours=clockHours(q),site=IDEA.site.test(q);
  const marks=(work?'#work '+(handed(work)?'#graded ':'#open '):'')+(course?'#course ':'')+(NUMBER_OF.test(q)?'#number ':'')+(hours.from||hours.to?'#hours ':'')+(site?'#site ':'');
  // (each word is given twice its space, so that two hints side by side both count)
  const t=' '+(q+marks).trim().split(/\s+/).join(' ')+' ',out=[];
  // (one real hint at least: small ones alone say nothing)
  for(const [place,rows] of Object.entries(WEIGHED)){
    let sum=0,strong=false;
    for(const [w,re] of rows)if(re.test(t)){sum+=w;strong||=w>=2;}
    if(MUST[place]&&!MUST[place].test(t))strong=false;
    out.push({place,sum:strong?sum:Math.min(sum,ENOUGH-1)});
  }
  return Object.assign(out.sort((a,c)=>c.sum-a.sum),{q,n,course,work,raw,marked:t});
 }
 // An answer stands when a rule of its own knew the line, or when what was found has to do with the words typed. A guess that does not
 // may be looked at again: this is how much the hints must weigh then.
 const LOST=/^(?:I am not sure about that one|I could not find that in your Canvas|I don.t know that one|I do not know that one|No matching |I am here\.|Choose a loaded assignment|Which course\?)/;
 const CONTROL=/ (?:buttons?|btn|settings?|prefs?|preferences|poses?|widgets?|modules?|shortcuts?|icons?|menu|tabs?|toggle|feature|helper|pin|csv|bookmarks?) /;
 const EVENING=/ (?:sooner|earlier|later|too (?:early|late)|nightly|automatic|automatically|auto|schedule|scheduled|by itself|on its own|every (?:night|evening|morning)|mornings|evenings|nights|sunset|sunrise|sundown) /;
 function fits(out,q,s,course){
  const next=out.next||{},f=next.fields||{},item=list(out.items)[0]||null,said=words(nameless(q,course,s).rest).filter(w=>!SMALL.has(w));
  if(!said.length)return true;
  if(item?.kind==='announcement'&&/ (?:announcements?|posts?|posted|said|say|says|updates?|news|latest) /.test(q)&&(!course||str(item.courseId)===str(course.id)))return true;
  const near=(w,t)=>t===w||w.length>=4&&t.length>=4&&(t.startsWith(w)||w.startsWith(t));
  // (a page of the workspace opened by its own name)
  if(str(next.action)==='navigate')return parts([f.tab,f.tool].map(str).join(' ')).some(t=>t.length>=3&&t!=='course'&&said.some(w=>near(w,t)));
  const title=parts(item?.title||item?.name),text=[...title,...parts(str(item?.text).slice(0,4000))];
  // (everyday words both happen to have prove nothing, unless they are all in its name)
  if(item&&!said.some(w=>!everyday(w)&&text.some(t=>near(w,t)))&&!said.every(w=>title.some(t=>near(w,t))))return false;
  return said.filter(w=>text.some(t=>near(w,t))).length>said.length/2;
 }
 const KIND_SAID=new RegExp(' (?:'+[...KIND].join('|')+') ');
 function weak(out,line,s={}){
  const next=out?.next||{},act=str(next.action),f=next.fields||{},why=str(out?.understanding?.reason||out?.routing?.reason),q=spelled(line,s);
  if(CONTROL.test(q))return null;
  if(act==='setting')return f.key==='theme'&&EVENING.test(q)?{enough:3,only:'dark-hours'}:null;
  if(!out||act==='chat'||LOST.test(str(out.message)))return {enough:3};
  if(why==='own-work')return {enough:4.5};
  if(!/^(?:linear-score|unsupported-input|workspace-action)?$/.test(why))return null;
  // (a fact asked of one piece of work: only where the line does not speak of that work at all)
  if(f.answerField)return fits(out,q,s,courseSaid(q,q,s))||workOf(q,s,courseSaid(q,q,s))||KIND_SAID.test(q)?null:{enough:6};
  if(act==='ai')return {enough:/^Ask your question/.test(str(out.message))?3.5:5};
  if(act==='find'||act==='open'||act==='navigate'&&why==='linear-score')return fits(out,q,s,courseSaid(q,q,s))?null:{enough:3};
  return why==='linear-score'&&['break','bookmark','focus-control','none'].includes(act)?{enough:4.5}:null;
 }
 // The place a guessed line most likely means, with what the answer needs. It only ever shows a place: nothing is changed on a guess.
 const DETAILS={
  'save-files':()=>({}),flag:()=>({}),alerts:()=>({}),'whats-new':()=>({}),'other-computers':()=>({}),feedback:()=>({}),
  rings:q=>/ (?:mean|means|what|why|fills?|filling|filled|colou?rs?|full|empty|how) /.test(q)?{meaning:true}:{},
  'grade-impact':q=>/ (?:drop|drops|dropped|lowest|worst|crossing out|crossed out) /.test(q)&&!/ (?:if|zero|fail) /.test(q)?{dropped:true}:{},
  'dark-hours':()=>({asks:true}),'screen-sharing':()=>({off:false,asks:true}),
  'handed-in-elsewhere':(q,x)=>x.work&&!handed(x.work)?{work:x.work}:null,
  'course-text':(q,x)=>{
   const at=nameless(q,x.course,x.s).own,left=words(q).filter((w,i)=>!at.has(i)&&!ASKING.has(w)&&!SMALL.has(w));
   return left.length&&left.length<=3&&!left.every(w=>DULL.has(w)||KNOWN.has(w)||COMMON.has(w)||/^\d+$/.test(w))?{word:left.join(' '),course:at.size?x.course:null}:null;
  }
 };
 function hunch(line,s={},session={},{enough=ENOUGH,only=''}={}){
  const found=weigh(line,s,session),[a,c]=found;if(!a||a.sum<enough||c&&a.sum-c.sum<CLEAR)return null;
  const {q,n,course,work,raw}=found,place=a.place;
  // (another job said in the first words, or one file or page opened by its name)
  if(IDEA.job.test(q)&&!(place==='dark-hours'&&/^ (?:cancel|stop|undo|end) /.test(q))||
    /^ (?:open|show|view|see|read|download|get|find|pull up|go to) /.test(q)&&!['course-text','flag'].includes(place)&&['files','pages','announcements'].some(k=>titled(s[k],q)))
    return null;
  if(place==='screen-sharing'&&WHO_PRESENTS.test(q)||place==='grade-impact'&&PUT_OFF.test(q))return null;
  if(place==='feedback'&&/\bfeedback (?:pls|plz|please)\b/i.test(raw))return null;
  if(only&&place!==only||NEEDS[place]&&!isOn(s,NEEDS[place])||NAMED.has(place)&&named(q,s,course))return null;
  const x={s,raw,n,course,work,late:true,rest:nameless(q,course,s).rest},hit=DETAILS[place]?.(q,x);if(!hit)return null;
  const of=work?list(s.courses).find(v=>str(v.id)===str(work.courseId)):null;
  return {place,q,work,...hit,course:(Object.hasOwn(hit,'course')?hit.course:course||(['feedback','grade-impact'].includes(place)?of:null))||null,guess:true};
 }
 // ---------------------------------------------------------------- the answers
 // One line that says it, the way there, and one button. The bubble shows `here` over the way (biscuit-answer.js):
 // {title, line, turn: a switch beside the button, news: rows}.
 const nameOf=c=>str(c?.nickname||c?.shortName||c?.name),oneLine=t=>str(t).replace(/\s+/g,' ').trim();
 const hourName=t=>{const m=/^(\d\d):(\d\d)$/.exec(str(t));if(!m)return '';const h=+m[1];return (h%12||12)+(m[2]==='00'?'':':'+m[2])+(h<12?' AM':' PM');};
 const nights=s=>{
   const D=load('ReserveDarkHours','./dark-hours.js'),d=s?.darkHours||D?.DEFAULTS||{};
   return {mode:str(d.mode)||'hand',from:hourName(d.from)?d.from:'19:00',to:hourName(d.to)?d.to:'07:00'};
 };
 const nightLine=n=>n.mode==='clock'?'Dark from '+hourName(n.from)+' to '+hourName(n.to)+'.':n.mode==='system'?'Dark when your computer is dark.':'Dark is switched by hand now.';
 const weekLine=s=>{const w=s?.weekWork;return !w?'':!w.due?'Nothing is due this week.':w.done>=w.due?'All '+w.due+' done this week.':w.done+' of '+w.due+' done this week.';};
 // the news as counts: "2 grades, 1 comment"
 const NEWS={graded:['grade','grades'],comment:['comment','comments'],work:['new assignment','new assignments'],announcement:['announcement','announcements'],file:['file','files'],moved:['moved date','moved dates']};
 // (a line about one kind of news is answered with that kind: "did any deadline move", "any new grades")
 const ONLY=[['moved',/ (?:deadlines?|due dates?|dates?|rescheduled|postponed|pushed|extended) /],['graded',/ (?:grades?|graded|scores?) /],['comment',/ (?:comments?|commented) /],
  ['announcement',/ announce(?:d|ments?) /],['file',/ (?:files?|slides?|handouts?) /],['work',/ new (?:\w+ )?(?:assignments?|homework|hw|tasks?|quiz|quizzes) /]];
 const counted=rows=>Object.entries(NEWS).map(([kind,[one,more]])=>{
   const n=rows.filter(v=>v.kind===kind).length;
   return n?n+' '+(n===1?one:more):'';
 }).filter(Boolean).join(', ');
 // What's new as the page has it (s.news, whatsnew.js); without it, the works that are new since the last look (s.newWork).
 function newsOf(s,id){
  const own=Array.isArray(s?.news)?s.news:null,ids=new Set(list(s?.newWork).map(String)),seen=new Set();
  const rows=own||[...list(s?.assignments),...list(s?.workItems)].filter(v=>{const k=str(v?.id);if(!ids.has(k)||seen.has(k))return false;seen.add(k);return true;})
   .map(v=>({id:'work:'+v.id,kind:handed(v)?'graded':'work',ref:str(v.id),courseId:str(v.courseId),title:v.title||v.name}));
  return rows.filter(v=>v&&(!id||str(v.courseId)===id));
 }
 // what is new just now, counted, for whoever offers it: null when What's new is switched off
 function fresh(s){if(!isOn(s,NEEDS['whats-new']))return null;const rows=newsOf(s,'');return {count:rows.length,said:counted(rows)||(rows.length?rows.length+' new':'')};}
 function reply(r,s,card){
  const c=r.course,id=c?str(c.id):'',on=id?{courseId:id}:{},title=r.work?oneLine(r.work.title||r.work.name):'',name=c?nameOf(c):'';
  // (message: the whole answer in one sentence; line: the same with the place's name already over it)
  const told=r.tell?'I can’t ping you about grades, but every new one waits here':'';
  const place=(path,fields,line,{label='Open',title:head='',message=line,...here}={})=>
    card('navigate',[],fields,message,{ui:{path},open:{label,intent:'navigate',fields},here:{title:head||path[path.length-1],line,...here}});
  const shown=(path,line,{message=line,...here}={})=>card('none',[],{},message,{ui:{path},here:{title:path[path.length-1],line,...here}});
  if(r.lacks)return card('none',[],{},r.lacks+' is off. Turn it on in Make it yours, under Settings.',{ui:{path:['Make it yours','Settings',r.lacks]}});
  switch(r.place){
   case 'flag':{
    const own=k=>Array.isArray(s?.[k])?{[k]:s[k].filter(v=>str(v?.courseId)===id)}:{};
    const out=Mind().nextUp(c?{...s,...own('assignments'),...own('workItems'),...own('planner'),...own('personalTasks')}:s,{card,s});
    if(out&&typeof out.message==='string')
      out.message=(/ flags? /.test(r.q)?out.message.replace(/^Next: /,'The flag is for '):out.message).replace(/^Nothing is due ahead right now\./,'Nothing is due ahead'+(c?' in '+name:'')+'.');
    if(out&&/ flags? /.test(r.q)&&list(out.items).length)out.here={title:'The flag is for'};
    return out;
   }
   case 'save-files':return place(['Workspace','Materials','Save files'],{tab:'save-files',...on},c?'The files of '+name+' in a ZIP.':'A course’s files in a ZIP.',{message:c?'Save files puts the files of '+name+' in a ZIP.':'Save files puts a course’s files in a ZIP.'});
   // (with no course named: every course's, so the door says so; the tab alone is Home's panel of that name)
   case 'feedback':
     {
       const of=title&&handed(r.work)?' on '+title:c?' for '+name:'';
       return place(['Workspace','Grades','Feedback'],{tab:'feedback',courseId:id||'all'},'What teachers wrote'+of+'.',{message:'What teachers wrote'+of+' is in Grades, under Feedback.'});
     }
   case 'alerts':return place(['Canvas Harness extension popup','Deadline alerts'],{tab:'alerts'},'A notice on this computer before work is due, while the browser is open.',{message:'Deadline alerts: a notice on this computer before work is due, while the browser is open. They are in the Canvas Harness extension popup.'});
   case 'course-text':
     {
       const where=c?'the pages of '+name:'your course pages';
       return place(['Tools','Quick open'],{tool:'quick',query:r.word,...on},'In '+where+'.',{label:'Search',title:'Find “'+r.word+'”',message:'Quick open looks for “'+r.word+'” in '+where+'.'});
     }
   case 'handed-in-elsewhere':{
    const v=r.work;if(!v)return null;const site=list(v.submissionTypes).includes('external_tool');
    return card(
      'find',
      [v],
      {itemId:str(v.id),...(v.courseId!=null?{courseId:str(v.courseId)}:{})},
      title+(site?' is handed in on another site. Its page has the link.':': its page says where to hand it in.'),
      {listRows:[v],here:{line:site?'Handed in on another site, from its page':'Its page says where to hand it in'}});
   }
   case 'whats-new':{
    const all=newsOf(s,id),only=ONLY.filter(([,said])=>said.test(r.q)).map(([kind])=>kind),part=only.length>0&&only.length<3;
    // (grades asked about, and shown on this page: the grades themselves, with What’s new a press away)
    if(!r.tell&&only.length===1&&only[0]==='graded'){const g=Mind()?.newGradesCard?.(s,c,all);if(g){const {route,routing,understanding,...out}=g;return out;}}
    const rows=part?all.filter(v=>only.includes(v.kind)):all,of=c?' in '+name:'';
    const said=counted(rows),
      none=part?'No '+only.map(k=>(k==='work'?'':'new ')+NEWS[k][1]).join(' or ').replace(/new moved/,'moved')+of:'Nothing new'+of,
      rest=part&&!rows.length&&all.length?all.length+' other thing'+(all.length>1?'s are':' is')+' new':'';
    return place(
      ['Top of the page','What’s new'],
      {tab:'whats-new'},
      told?told+'. '+(rows.length?said+of+' right now':none+' right now'):rows.length?said+of:none+(rest?'. '+rest:''),
      {news:rows.slice(0,4),more:Math.max(0,rows.length-4),
     message:told?
       told.replace('waits here','waits in What’s new')+'. '+(rows.length?said+of+' right now.':none+' right now.'):
       rows.length?
         rows.length+' new'+of+': '+(rows.length<4?rows.map(v=>oneLine(v.title||v.name)).filter(Boolean).join(', ')||said:said)+'.':
         none+'.'+(rest?' '+rest+'.':'')});
   }
   case 'rings':{
    if(r.show!==undefined)return card('module',[],{key:'rings',action:r.show?'show':'hide'},(r.show?'Show':'Hide')+' Progress on Home.');
    const count=weekLine(s),what='Each ring is one course. It fills as you finish this week’s work.';
    return place(['Home','Progress'],{tab:'rings'},r.meaning?what:'One ring for each course.',{title:r.meaning?'':count.replace(/\.$/,''),message:r.meaning?what+(count?' '+count:''):count||what});
   }
   // (with grades hidden Grade impact has nothing to show: Show grades first, and the line is asked again after it)
   case 'grade-impact':
     {
       if(s?.showGrades===false||s?.settings?.showGrades===false)return card('none',[],{},'Show grades is off.',{});
       const of=c?' in '+name:'',line=r.dropped?'It leaves out the scores your course drops.':'What a score would do to your grade'+of+'.';
       return place(c?['Workspace','Grades',name,'Grade impact']:['Home','Grade impact'],{tab:'impact',...on},line,{message:r.dropped?'Grade impact leaves out the scores your course drops.':'Grade impact shows what a score would do to your grade'+of+'.'});
     }
   case 'dark-hours':{
    const now=nights(s),path=['Make it yours','Look','Light or dark'],set=(value,line,more={})=>card('setting',[],{key:'darkHours',value},line,more);
    if(r.asks)return shown(path,nightLine(now));
    if(r.off)return now.mode==='hand'?shown(path,nightLine(now)):set({mode:'hand'},'Dark only when you switch it on.');
    if(r.system)return set({mode:'system'},'Dark when your computer is dark.');
    const from=r.hours?.from||now.from,to=r.hours?.to||now.to;
    if(from===to)return shown(path,nightLine(now));
    return r.lit?set({mode:'clock',from,to},'Light from '+hourName(to)+', dark from '+hourName(from)+'.',{lit:true}):set({mode:'clock',from,to},nightLine({mode:'clock',from,to}));
   }
   case 'screen-sharing':{
    const now=s?.screenSharing===true;
    if(r.asks)
      return shown(
        ['Make it yours','Settings','Screen sharing'],
        now?'On: your name and grades here are made up.':'Off: your own name and grades show.',
        {message:now?'Screen sharing is on: your name and grades here are made up.':'Screen sharing is off: your own name and grades show.',turn:{label:now?'Turn off':'Turn on',fields:{key:'demoMode',value:!now}}});
    return card('setting',[],{key:'demoMode',value:!r.off},r.off?'Your own name and grades show again.':'A made-up name and grades while others see your screen.');
   }
   case 'other-computers':return shown(['Make it yours','Settings','My other computers'],'The same plans, notes and list on each one where you turn it on.',{message:'My other computers keeps the same plans, notes and list on each one where you turn it on.'});
  }
  return null;
 }
 const api={read,reply,fresh,hunch,weak,weigh,spelled,clockHours,hourName,workOf,ORDER};
 root.ReserveBiscuitPlaces=api;
 if(typeof module==='object'&&module.exports)module.exports=api;
})(globalThis);
