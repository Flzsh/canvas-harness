/* Plain answer values and safe presentation hints; no HTML enters the engine. */
(function(root){
 'use strict';
 const load=(name,file)=>root[name]||(typeof module==='object'&&module.exports?require(file):null),
  list=v=>Array.isArray(v)?v:[],
  stamp=v=>typeof v==='number'?v:Date.parse(v),
  grades=s=>s.showGrades!==false&&s.settings?.showGrades!==false&&s.privacy?.grades!==false&&(s.showGrades===true||s.settings?.showGrades===true),
  format=(at,s)=>new Date(at).toLocaleString('en-US',{timeZone:s.timeZone||'America/New_York',weekday:'short',hour:'numeric',minute:'2-digit'});
 // (a search result's `score` is how well it fitted the words. A grade is read from the student's own record, by its id)
 const own=v=>v===null||v===undefined||v===''||typeof v==='object'?undefined:v;
 function record(row,s){
   const id=String(row?.id??''),
     bare=id.replace(/^grade-/,''),
     g=list(s.grades).find(v=>String(v.id)===id||String(v.id)==='grade-'+bare),
     w=[...list(s.assignments),...list(s.workItems)].find(v=>String(v?.id)===bare),
     c=row?.kind==='course'||/^course-grade-/.test(id)?list(s.courses).find(v=>String(v.id)===id.replace(/^course-grade-/,'')):null;
   return {
     score:own(g?.score)??own(g?.value)??own(w?.score)??own(c?.currentPercent)??own(c?.score),
     points:own(g?.pointsPossible)??own(g?.possible)??own(w?.pointsPossible)??own(g?.points)??own(w?.points)
   };
 }
 function ownScores(result,s){
   if(!result||typeof result!=='object')return result;
   const fix=v=>{
     if(!v||typeof v!=='object'||typeof v.score!=='number')return v;
     const {score,...rest}=v,real=grades(s)?record(v,s).score:undefined;
     return real===undefined?rest:{...rest,score:real};
   };
   const out={...result};
   if(Array.isArray(out.items))out.items=out.items.map(fix);
   if(Array.isArray(out.requests))out.requests=out.requests.map(r=>ownScores(r,s));
   return out;
 }
 // ("remind me essay 8pm": about a piece of work or a class, not to do a thing)
 const aThing=title=>{
   const t=String(title||'').trim();
   if(!t||t.split(/\s+/).length>3||/^(?:read|write|do|finish|start|submit|turn|hand|study|review|practi[cs]e|print|email|ask|bring|check|grab|go|call|take|make|get|buy|pack|open|work|look|send|post|type|draw|learn|prep|email|text)\b/i.test(t))return false;
   try{
     return !!load('ReserveBiscuitMind','./biscuit-mind.js')?.kindOf?.(t.toLowerCase())||!!load('ReserveBiscuitLanguage','./biscuit-language.js')?.resolveCourses?.(t,{courses:[]})?.recognized;
   }catch{return false;}
 };
 function decorate(result,input,s){
  if(!result)return result;
  if(result.answerKind==='due'&&result.total!==undefined){result.answer={label:'Due items',value:String(result.total),courseFullName:''};return result;}
  const row=result.items?.[0],query=String(input),read=result.action==='find'||result.action==='open';
  if(!grades(s)&&/\b(?:grades?|scores?|marks?|average|percent)\b/i.test(query)&&result.action==='none'){result.message='Show grades is off. Say “show grades” to turn it on.';return result;}
  if(!read||!row)return result;
  const course=list(s.courses).find(v=>String(v.id)===String(row.courseId||row.id)),
   language=load('ReserveBiscuitLanguage','./biscuit-language.js'),
   short=(course?.nickname?String(course.nickname):language?.shortName?.(course)?.split(/\s*[:\u2013\u2014]\s*/)[0])||
    String(course?.nickname||course?.name||row.title).replace(/^(?:(?:CL|CP|AP|IB|HL|SL|Honors?)\s+)+/i,'').split(/\s*[:–—]|\s+-\s+/)[0].trim();
  let label,value;
  if(/\b(?:grades?|average|total|percent|marks?)\b/i.test(query)&&grades(s)&&['course-grade','grade','course'].includes(row.kind)){
   const mine=record(row,s),
    raw=row.currentPercent??row.percent??row.value??row.grade??mine.score,
    possible=Number(row.pointsPossible??row.possible??row.points??mine.points),
    earned=Number(raw),
    own=row.kind==='grade'&&!/^course-grade-/.test(String(row.id||''))&&row.currentPercent==null&&row.percent==null,
    percent=row.currentPercent??row.percent??(row.kind==='grade'&&possible>0&&Number.isFinite(earned)?Math.round(earned/possible*10000)/100:raw);
   if(raw!==undefined){/* one piece of work's score is its points (31 / 40, 77.5%), named by the work, never a course percent */
    if(own){label=String(row.title||row.name||short+' score');value=possible>0&&Number.isFinite(earned)?earned+' / '+possible+' ('+Math.round(earned/possible*1000)/10+'%)':String(raw);}
    else{label=short+' grade';value=String(percent)+(/^\s*\d+(?:\.\d+)?\s*$/.test(String(percent))?'%':'');}
   }
  }
  if(!value&&/\b(?:score|points earned|got|out of)\b/i.test(query)&&grades(s)){
   const mine=record(row,s),
    raw=mine.score??(row.kind==='grade'?own(row.value)??own(row.grade):undefined),
    out=row.pointsPossible??row.possible??mine.points,
    whole=row.kind==='course'||/^course-grade-/.test(String(row.id||''));
   if(raw!==undefined&&['grade','course-grade','course','assignment','quiz','discussion','submission'].includes(row.kind)){
    label=whole?short+' grade':String(row.title||row.name||short+' score');
    value=String(raw)+(whole?'%':out!==undefined?' / '+out:'');
   }
  }
  if(!value&&!/\b(?:time left|how long.*left|remaining)\b/i.test(query)&&/\b(?:due|deadline|when.*submit)\b/i.test(query)&&Number.isFinite(stamp(row.dueAt))){
   label=row.title+' due';
   value=format(stamp(row.dueAt),s);
  }
  if(!value&&/\b(?:time left|how long.*left|remaining)\b/i.test(query)&&Number.isFinite(Number(row.dueAt))){
   label=row.title+' time left';
   const minutes=Math.ceil((stamp(row.dueAt)-s.now)/60000);
   value=minutes<0?'Overdue':minutes<60?minutes+' min':Math.floor(minutes/60)+' h '+minutes%60+' min';
  }
  if(course?.name&&result.items?.length)result.items[0]={...row,subtitle:course.name};
  if(value){
   result.answer={label,value,courseFullName:course?.name||''};
   result.message=label+': '+value+'.';
   if(course?.name&&result.items?.length)result.items[0]={...row,subtitle:course.name};
  }
  else if(result.total!==undefined){result.answer={label:'Due items',value:String(result.total),courseFullName:''};}
  return result;
 }
 // ---- where a setting is, in the studio
 // Make it yours opens as the studio in a window large enough (first-run.js `fits`), and as the panel in a smaller one. The panel's
 // tabs are the names used everywhere in Biscuit's rules; the studio keeps the same settings in drawers of its own. WAYS says
 // where each one is there: [drawer, tab of the drawer, its title when that is another word]. tests/biscuit-studio-ways.test.cjs
 // holds every line against the studio's own list.
 const DRAWER={Look:'Look',Scenes:'Scenes',Home:'Home',Courses:'Courses',Companion:'Biscuit',Settings:'Features'};
 const WAYS={
  'light or dark':['Look','Colors','Dark'],'screen sharing':['Features','Extras','Screen sharing'],
  'theme':['Look','Colors'],'default theme':['Look','Colors'],'canvas’s pages':['Look','Colors','Canvas’s pages'],
  'accent color':['Look','Colors','Accent color'],'page color':['Look','Colors','Page color'],'page style':['Look','Colors','Paper'],
  'reset appearance':['Look','Colors','Reset appearance'],'interface type':['Look','Text','Letters'],'text size':['Look','Text','Size'],
  'reading text':['Look','Text','Reading text'],'graphics':['Look','Graphics'],
  'scene theme':['Scenes'],'scene':['Scenes'],'soul passage':['Scenes'],'use default theme':['Scenes','Scenes','Use default theme'],
  'banner size':['Scenes','Banner'],'reset to how it came':['Scenes','Banner','Reset to how it came'],'motion':['Scenes','Motion'],
  'living art':['Scenes','Motion','Living drawings'],'living drawings':['Scenes','Motion','Living drawings'],
  'layout presets':['Home','Layout','Start from a layout'],'panel order':['Home','Layout','Order of the three panels'],'spacing':['Home','Layout','Spacing'],
  'canvas menu bar':['Home','Layout','Canvas’s menu bar'],'reset layout':['Home','Layout','Reset layout'],
  'module outlines':['Home','On Home','Module outline'],'bookmarks shelf':['Home','On Home','Bookmarks shelf'],
  'course information':['Home','On Home','Course information'],'recent scored work':['Home','On Home','Recent scored work'],
  'greeting':['Home','On Home','Greeting'],'open at once':['Home','On Home','Open at once'],'edit home…':['Home','On Home','Edit Home…'],
  'display deadlines in':['Home','Deadlines','Display deadlines in'],'export calendar':['Home','Deadlines','Export calendar'],
  'calendar feed':['Home','Deadlines','Calendar feed'],
  'course list':['Courses'],'course visible':['Courses'],'course navigation':['Courses','Courses','Where your courses are'],
  'course frames':['Courses','Courses','Course cards'],'course drawings':['Courses','Courses','Course drawings'],
  'next deadlines on courses':['Courses','Courses','Next deadlines'],'course name':['Courses','Each course','Name'],
  'course color':['Courses','Each course','Color'],'customize course':['Courses','Artwork'],'course artwork':['Courses','Artwork'],
  'course title':['Courses','Artwork'],'banner fit':['Courses','Artwork'],'banner position':['Courses','Artwork'],'banner':['Courses','Artwork'],
  'shelf':['Courses','Bar','Shelf'],'names always':['Courses','Bar','Names always'],'counts':['Courses','Bar','Counts'],'lively':['Courses','Bar','Lively'],
  'hide until near':['Courses','Bar','Hide until near'],'dock scale':['Courses','Bar','Size'],
  'coat':['Biscuit','Looks'],'harness color':['Biscuit','Looks'],'harness':['Biscuit','Looks'],'tack':['Biscuit','Looks'],
  'name':['Biscuit','Biscuit','Name'],'bedtime':['Biscuit','Biscuit','Bedtime'],'size':['Biscuit','Biscuit'],'how much biscuit knows':['Biscuit','Biscuit'],
  'where your companion goes':['Biscuit','Biscuit'],'where it goes':['Biscuit','Biscuit'],
  'reminders':['Biscuit','Helps'],'skills':['Biscuit','Helps'],'biscuit offers':['Biscuit','Helps'],
  'export my backup':['Features','Backups'],'my other computers':['Features','Backups','My other computers'],
  'restore workspace':['Features','Backups'],'undo last restore':['Features','Backups'],
  'poses':['Features','Backups','The full list…'],'installed items':['Features','Backups','The full list…'],'night art':['Features','Backups','The full list…'],
  'artwork at night':['Features','Backups','The full list…'],'save as kit':['Features','Backups','The full list…'],
  'get template':['Features','Backups','The full list…'],'clear scratchpad':['Features','Backups','The full list…']
 };
 const LEAVES=Object.keys(WAYS).sort((a,b)=>b.length-a.length);
 // (a drawer's first tab has the drawer's own name, and is the one that opens: it is said once)
 const said=way=>way.filter((v,i)=>i===0||v!==way[i-1]);
 const plainLeaf=v=>String(v||'').toLowerCase().replace(/['‘]/g,'’').replace(/\.\.\.$/,'…');
 // ['Make it yours', tab, setting, ...] as the studio has it; any other path comes back as it was
 function studioPath(path){
  if(!Array.isArray(path)||path[0]!=='Make it yours'||!Object.hasOwn(DRAWER,path[1]))return path;
  if(path.length<3)return [path[0],DRAWER[path[1]]];
  const way=WAYS[plainLeaf(path[2])];
  return [path[0],...(way?said(way):[DRAWER[path[1]],path[2]])];
 }
 function studioWords(text){
  return String(text).replace(/Make it yours, under Settings\b/g,'Make it yours, under Features').replace(/Make it yours > (Look|Scenes|Home|Courses|Companion|Settings)(?![A-Za-z])((?: > [^>.;]*[^>.;\s])*)/g,(all,tab,rest)=>{
   if(!rest)return 'Make it yours > '+DRAWER[tab];
   const after=rest.slice(3),low=plainLeaf(after),leaf=LEAVES.find(v=>low.startsWith(v)&&!/[a-z]/.test(low[v.length]||''));
   // (what follows the setting's name stays, but not a deeper step: the studio has no such step)
   return leaf?'Make it yours > '+said(WAYS[leaf]).join(' > ')+after.slice(leaf.length).replace(/^(?: > [A-Z][^>.;,]*?(?=[.;,]| (?:to|and|or) |$))+/,''):'Make it yours > '+DRAWER[tab]+rest;
  });
 }
 function studioWays(result,s){
  if(s?.studio!==true||!result||typeof result!=='object')return result;
  if(typeof result.message==='string')result.message=studioWords(result.message);
  if(Array.isArray(result.ui?.path))result.ui={...result.ui,path:studioPath(result.ui.path)};
  return result;
 }
 // whether Make it yours opens as the studio here and now (first-run.js; settings-dock.js asks the same before it opens)
 function studioOpens(){
  const S=root.ReserveFirstRun?.settings;
  return !!S&&S.broken!==true&&S.off!==true&&S.fits?.()===true;
 }
 // ---- the words a student reads
 // The rules and the learned tables speak in the workspace's own terms ("No matching lab is loaded for that course"), and some
 // of them know each other's sentences, so they keep them. This is the last step before a sentence is shown: the same thing said
 // short and plain. tests/biscuit-46-plain.test.cjs holds what he says over the practice lines against a list of such terms.
 const NOTHING='Okay, nothing changed.',WHICH='Which one do you mean?',LOST='I don’t know that one yet. Try a class name, “hw” or “plan tonight”.',NOT_HERE='I can’t find that in your Canvas.',HIDDEN='Your grades are hidden. Say “show grades” to see them.',WHEN='What time? Like “at 4pm”.',LONG='For how long? Like “25 min”.',NO_COMMENTS='Your AI can’t see teacher comments. You can share them in the AI panel.';
 const PLAIN={
  'I am not sure about that one. Name the item and what to change.':LOST,'No matching words or item are loaded. Name a course, item or action.':LOST,'I cannot safely choose that from the loaded workspace. Open Canvas or name the item and the change you want.':LOST,
  'I didn’t catch that. Try a course name, "hw" or "plan tonight".':'I didn’t catch that. Try a class name, “hw” or “plan tonight”.','I don’t know that one yet. Try a course name, "what’s due" or "plan tonight".':LOST,'Open a saved note or show the Notes module?':'Open a note, or show Notes on Home?','You are not on a break.':'You’re not on a break.','You are on a break already.':'You’re already on a break.',
  'I could not find that in your Canvas.':NOT_HERE,'No matching item is loaded. Open Canvas to load your course data.':NOT_HERE,'No matching course item is loaded. Name a loaded item or open Canvas.':NOT_HERE,'No matching item is loaded in this workspace.':NOT_HERE,
  'No matching course is loaded.':'I don’t see that class in your Canvas.','No courses or Canvas items are loaded. Open Canvas to load your course data.':'I don’t have anything from your Canvas yet.',
  'I could not find that feature in this workspace.':'I can’t find that one.','I could not find that here.':'I can’t find that one.','That installed choice is not available. Open Market to inspect your installed items.':'You don’t have that one yet. The market might.',
  'Nothing changed. Say it as a request to change it.':'Nothing changed. What should I do?','Your settings are unchanged.':NOTHING,'Your preferences are unchanged.':NOTHING,'Your preferences are unchanged. Name the control to inspect it.':'Nothing changed. What would you like to change?','Your preferences are unchanged. What would you like to change?':'Nothing changed. What would you like to change?','Your preferences are unchanged. Open Companion or Appearance to inspect them.':NOTHING,'I left that unchanged.':NOTHING,'I left that request alone.':NOTHING,'I will leave that alone.':NOTHING,'Your plan is unchanged.':'Okay, your plan stays as it is.','The timer is unchanged.':'Okay, the timer stays as it is.',
  'Choose a valid command value.':'What should I change it to?','Which control and panel do you mean?':'Which button do you mean?','Name the feature or setting to change.':'What would you like to change?','None of which choices?':'None for what?',
  'Choose a valid future clock time.':WHEN,'Choose a valid future reminder time.':WHEN,'Choose a reminder time after now.':WHEN,'Choose a valid reminder time.':WHEN,'Choose a valid future study-block time.':WHEN,'Choose a valid duration or reminder time.':LONG,'Choose a positive duration and a valid time.':LONG,'Choose a positive duration.':LONG,'Choose a positive duration up to 1440 minutes.':LONG,'Choose a positive study-block duration.':LONG,'Choose a positive reminder delay.':'When? Like “in 20 min”.',
  'Choose a valid planning time.':'What time? Like “plan 4 to 6”.','Choose a valid planning window.':'What time? Like “plan 4 to 6”.','Choose a valid start time.':'What time do you want to start?','Choose a valid future start time.':'That time is over. When do you want to start?','Choose a valid end time.':'What time do you want to stop?','Choose a valid end date.':'Until what day?','Choose a valid date within the next year.':'What day?','Choose a bedtime, such as bedtime 22:30.':'What time? Like “bedtime 10:30”.','Choose a valid bedtime.':'What time? Like “bedtime 10:30”.',
  'Choose a loaded assignment and a valid focus duration.':'What do you want to focus on, and for how long?','Choose one loaded assignment or course for focus.':'What do you want to focus on?','Choose one loaded assignment, file or page to bookmark.':'Which one should I bookmark?','Choose one loaded work item to mark done locally.':'Which one should I mark done?',
  'Choose one loaded source for the plan.':'Which one should I plan?','Choose one loaded assignment for the plan.':'Which one should I plan?','Choose one unambiguous loaded source for the plan.':'Which one should I plan?','Choose one loaded source for the reminder.':'What should I remind you about?','Choose one loaded study block to change.':'Which study time do you mean?','Choose one loaded study block to replan.':'Which study time do you mean?','Which local study block do you mean?':'Which study time do you mean?','Choose one saved reminder to change.':'Which reminder do you mean?','Which reminder and change do you mean?':'Which reminder do you mean?','Which saved reminder do you mean?':'Which reminder do you mean?','Which saved note do you mean?':'Which note do you mean?','Choose the reminder cancellation to undo.':'Which reminder do you want back?','Choose the study-block change to undo.':'Which change should I undo?',
  'Which loaded item do you mean?':WHICH,'Choose one unambiguous loaded source.':WHICH,'Which displayed result should I continue from? There is no proven neighbour in the current list.':WHICH,'Which loaded course do you mean? Name its course or code.':'Which course?','Which course or item do you mean?':WHICH,
  'Choose two unambiguous loaded calendar events with valid start and end times.':'Which two events do you mean?','No loaded coursework to compare. Open Canvas to load courses before comparing assignments.':'There is nothing to compare yet.','No loaded unfinished task has a known estimate that fits that time.':'Nothing fits in that time.','No work fits in the available window.':'Nothing fits in that time.',
  'What exact text should I save? Use note: followed by your words.':'What should I write down? Like “note: bring goggles”.','How long should reminders stay quiet?':'Quiet for how long?','Use pause, resume, stop, or a number of minutes.':'Pause it, stop it, or add some minutes?','Turn the Companion off, or only its nudges?':'Turn me off, or just my reminders?',
  'I am here. We can take things one step at a time.':'I’m here if you need me.','That sounds like a lot. I am here. If it helps, I can show what is due next or start a short break.':'That sounds like a lot. Let’s look at just the next thing, or take a short break.','That sounds frustrating. Take a moment; we can choose one small next step.':'That sounds frustrating. Take a minute. Then we’ll pick one small thing.','You sound tired. A short rest is an option.':'You sound tired. Want a short break?','That sounds like a long day. I am here when you need a hand.':'That sounds like a long day. I’m here if you need me.','Hi. I am here.':'Hi. What can I do for you?','Hi. What would help?':'Hi. What can I do for you?','I am keeping you company.':'Just keeping you company.','You are welcome.':'You’re welcome.','Ask about anything in your workspace.':'Ask me about your homework.','That sounds like a good step forward.':'Nice. That’s a good step.',
  'Show grades is off.':HIDDEN,'Show grades is off. Say “show grades” to turn it on.':HIDDEN,'Show grades in settings to use them here.':HIDDEN,'Grade access is disabled. Open your private visibility settings to review it.':HIDDEN,
  'Teacher feedback sharing is off.':NO_COMMENTS,'Teacher feedback sharing is off. Turn it on in the AI panel to use those comments.':NO_COMMENTS,'These local sources may help.':'This might help.','This needs explanation, feedback or new practice.':'Your AI can help with that.','This needs writing or explaining.':'Your AI can help with that.','This needs explanation.':'Your AI can explain that.','Choose the help that fits this material.':'What kind of help do you want?','I will fit the unfinished work into your time.':'I’ll fit your work into that time.','I will fit the loaded unfinished work into your available time.':'I’ll fit your work into that time.',
  'I can find and open your Canvas work, but not write or explain it.':'I can find and open your work, but I can’t write or explain it.','I can’t give you the answer, but I can help you understand the question or practise one like it.':'I can’t give you the answer, but I can help you understand it or practice one like it.',
  'Unavailable':'I couldn’t do that just now.','Could not undo. Try again.':'I couldn’t undo that. Try again.','No break started: a break comes after a focus session ends.':'Your break comes after a focus session.',
  // (what a press answers with, from widgets.js: the same said by him)
  'Created the local reminder.':'Reminder set.',
  'Rescheduled the selected reminder.':'Reminder moved.',
  'Saved the selected reminder.':'Reminder saved.',
  'Deleted the selected local reminder.':'Reminder deleted.',
  'Cancelled reminder delivery. Its personal task is kept.':'Reminder off. It’s still on your list.',
  'Saved the selected local note.':'Note saved.',
  'Deleted the selected local note.':'Note deleted.',
  'Added the local study block.':'Added to your plan.',
  'Moved the selected local study block.':'Moved.',
  'Resized the selected local study block.':'Length changed.',
  'Removed the selected local study block.':'Taken off your plan.',
  'Bookmarked the selected item locally.':'Bookmarked.',
  'Removed the selected bookmark.':'Bookmark removed.',
  'Saved the local bookmark title.':'Bookmark renamed.',
  'Scheduled the practice review.':'Review planned.',
  'The local change could not save. Try again.':'That didn’t save. Try again.',
  'The local change could not save. Your saved data is kept.':'That didn’t save. Nothing of yours is lost.',
  'The local change could not be prepared. Your saved data is kept.':'That didn’t save. Nothing of yours is lost.',
  'The local plan could not save. Your saved plan is kept.':'That didn’t save. Your plan is as it was.',
  'The plan could not save. Try again.':'Your plan didn’t save. Try again.',
  'The plan Undo could not save. Try again.':'I couldn’t undo that. Try again.',
  'Undo could not save. Try again.':'I couldn’t undo that. Try again.',
  'Notes could not save. Try again.':'Your note didn’t save. Try again.',
  'The timer could not save. Try again.':'The timer didn’t start. Try again.',
  'The timer could not save. Your saved timer is kept.':'That didn’t work. Your timer is as it was.',
  'There is no saved Undo for that selected block or plan.':'There is nothing to undo there.',
  'There is no saved Undo for that entry in this session.':'There is nothing to undo there.',
  'Those restoration times do not match the saved Undo receipt. Your current plan is kept.':'I can’t take that back anymore. Your plan is as it is.',
  'Open its course to view this loaded item.':'Open its course to see it.',
  'That action is unavailable in this workspace.':'I can’t do that here.',
  'Reload Canvas Harness to use the local planner.':'Reload Canvas first, then ask me again.',
  'Reload Canvas Harness to schedule saved practice reviews.':'Reload Canvas first, then ask me again.',
  'Reload Canvas Harness to use explicit planning windows and per-item estimates.':'Reload Canvas first, then ask me again.',
  'Pack selection is unavailable. Reload Canvas Harness.':'Reload Canvas first, then ask me again.',
  'Features are unavailable. Reload Canvas.':'Reload Canvas first, then ask me again.',
  'The account clock is unavailable. Reload Canvas.':'Reload Canvas first, then ask me again.',
  'Wait for Canvas to verify this account.':'Canvas is still loading. Try again in a moment.',
  'What future date and time should the reminder use?':'What time? Like “at 4pm”.',
  'What reminder title or time should change?':'What should change, the time or the words?',
  'That reminder time has passed. Choose a future time.':'That time is over. Pick a later one.',
  'Choose a reminder title of 1 to 200 characters.':'What should I remind you about?',
  'The linked personal task has changed. Open this reminder to review it first.':'That reminder has changed since then. Look at it first.',
  'Remove this reminder task from its local study plan before deleting it.':'It’s in your plan. Take it off there first.',
  'That reminder ID is already in use. Try again.':'That didn’t work. Try again.',
  'Choose one existing reminder ID.':'Which one do you mean?',
  'Choose an existing course for this reminder.':'Which class is it for?',
  'That reminder belongs to another course. Choose its current course.':'That reminder is for another class.',
  'What should the bookmark title be?':'What should the bookmark be called?',
  'Choose a bookmark title of 1 to 300 characters.':'What should the bookmark be called?',
  'A bookmark stores a local title and its existing link. Which title should I use?':'What should the bookmark be called?',
  'That loaded item has no valid link to bookmark.':'That one has no link to bookmark.',
  'Which existing item or bookmark should I use?':'Which one do you mean?',
  'Which course and bookmark ID should I change?':'Which one do you mean?',
  'Choose an existing saved bookmark ID.':'Which one do you mean?',
  'Choose an existing local note ID.':'Which one do you mean?',
  'Choose the local entry to change.':'Which one do you mean?',
  'Which local entry should I restore?':'Which one do you mean?',
  'Which course has the entry to restore?':'Which one do you mean?',
  'Local notes have no separate title field. Choose the note ID and its text.':'Which one do you mean?',
  'What text should the note contain?':'What should I write down? Like “note: bring goggles”.',
  'Choose create, edit, delete, or Undo for Notes.':'What should I do with that note?',
  'Choose create, edit, delete, or Undo for a bookmark.':'What should I do with that bookmark?',
  'Choose create, edit, reschedule, delete, cancel, or Undo for a reminder.':'What should I do with that reminder?',
  'The planner is full. Remove a personal task first.':'Your list is full. Take something off it first.',
  'That task would exceed the local duration limit.':'That’s too long for one task.',
  'Choose a title, a current or future day, and 1 to 1440 whole minutes.':'What is it, which day, and how long?',
  'Choose a whole study duration from 1 to 1440 minutes.':'For how long? Like “25 min”.',
  'How many positive minutes should the timer use?':'For how long? Like “25 min”.',
  'How many minutes should the selected block last?':'How long should it be? Like “25 min”.',
  'What date or time should the selected block move to?':'When should I move it to?',
  'What valid date and time should this local block use?':'Which day, and what time?',
  'Which existing work item should I schedule?':'Which one do you mean?',
  'Which local Biscuit block should I change?':'Which one do you mean?',
  'Choose an existing local Biscuit study block.':'Which one do you mean?',
  'Choose one work item ID to schedule.':'Which one do you mean?',
  'Choose an existing course to plan.':'Which class?',
  'Choose one existing incomplete work item and its course.':'Which one do you mean?',
  'Choose one current work item and its course.':'Which one do you mean?',
  'Choose valid existing work item and course IDs.':'Which one do you mean?',
  'Choose the study block in that work item course.':'Which one do you mean?',
  'Choose the current local Biscuit plan.':'Which one do you mean?',
  'That work is already complete. Choose an incomplete study block.':'That one is already done.',
  'That block has a newer manual schedule. Your edits are kept.':'You moved that one yourself. It stays where you put it.',
  'Only local study blocks can change. Canvas assignments, notes, commitments, and deadlines are kept.':'I can only move your own study times.',
  'Only local study blocks can change. Canvas deadlines are kept.':'I can only move your own study times.',
  'That time overlaps a saved task, reminder, or focus session. Choose another time.':'Something is already there then. Pick another time.',
  'That change falls outside the plan or overlaps another block. Choose another time.':'That doesn’t fit there. Pick another time.',
  'That exact planning window is unavailable. Choose another window.':'That doesn’t fit there. Pick another time.',
  'That exact start timestamp is unavailable. Choose another time.':'That doesn’t fit there. Pick another time.',
  'That exact time is unavailable. Choose another start time.':'That doesn’t fit there. Pick another time.',
  'That exact study duration does not fit. Choose another duration or time.':'That doesn’t fit there. Pick another time, or make it shorter.',
  'The complete selected block does not fit that window. Your saved plan is kept.':'That doesn’t fit in that time. Your plan is as it was.',
  'That block would end after the existing deadline. Choose an earlier time.':'That would end after it’s due. Pick an earlier time.',
  'That local time does not exist. Choose another time.':'That time doesn’t exist on that day. Pick another.',
  'That length needs a new plan with suitable focus breaks.':'That doesn’t work with your breaks. “new plan” makes a fresh one.',
  'That change removes a needed focus break. Replan this local schedule.':'That doesn’t work with your breaks. “new plan” makes a fresh one.',
  'Removing that block would leave an isolated break. Replan this local schedule.':'That doesn’t work with your breaks. “new plan” makes a fresh one.',
  'That plan has an invalid focus limit. Replan this local schedule.':'That doesn’t work with your breaks. “new plan” makes a fresh one.',
  'That block has inconsistent stored timing. Replan before changing it.':'That doesn’t work with your breaks. “new plan” makes a fresh one.',
  'Moving a block keeps its duration. Use resize to change its length.':'Moving keeps the length. Say a new length to change it.',
  'Resizing keeps the start time. Use move-block to change it.':'A new length keeps the start. Say a new time to move it.',
  'Use move-block to change the block start time.':'Say a new time to move it.',
  'The date, time, and timestamp disagree. Choose one exact start.':'Which day and time exactly?',
  'The date, time, and timestamp disagree. Which exact start should I use?':'Which day and time exactly?',
  'Choose valid numeric timestamps or dated times with a timezone offset.':'Which day and time exactly?',
  'Use matching startAt and endAt timestamps for this local block.':'Which day and time exactly?',
  'Use an explicit window with matching start and end timestamps.':'Which day and time exactly?',
  'Choose a valid local planning window.':'What time? Like “plan 4 to 6”.',
  'Choose one numeric start and end for the planning window.':'What time? Like “plan 4 to 6”.',
  'Use pause or resume to start or pause an existing timer.':'Pause it, or start it again?',
  'Choose an existing timer to change.':'There is no timer to change.',
  'Choose the focus timer or break timer.':'The focus timer, or the break?',
  'Choose an existing practice set and a future review time.':'Which practice, and when?',
  'Use replan to schedule another item alongside the existing local Biscuit plan.':'“new plan” puts it in with the rest.',
  'The action could not finish.':'I couldn’t do that just now.',
  'Choose a supported local study plan request.':'I couldn’t do that just now.',
  'Choose a supported local study plan operation.':'I couldn’t do that just now.',
  'That plan field is not supported here. Use explicit work IDs, times, and per-item estimates.':'I couldn’t do that just now.',
  'Block IDs need move, resize, remove, Undo, or an explicitly scoped replan.':'I couldn’t do that just now.',
  'The planning window and timestamps must agree.':'Which day and time exactly?',
  'Choose positive minutes up to 1440 that resolve to whole milliseconds.':'For how long? Like “25 min”.',
  'Schedule-study needs one work item. Use build-plan for several selected items.':'I couldn’t do that just now.'
 };
 // (a kind of thing as a student says it, with its "a")
 const KIND_SAID={
   annc:'an announcement',
   anncs:'any announcements',
   inbox:'any messages',
   conversation:'a message',
   conversations:'any messages',
   ppt:'a presentation',
   rdg:'a reading',
   hw:'any homework',
   homework:'any homework',
   feedback:'any feedback',
   vocabulary:'any vocabulary',
   vocab:'any vocabulary'
 };
 const aKind=v=>{
   const k=String(v).trim(),low=k.toLowerCase();
   return Object.hasOwn(KIND_SAID,low)?KIND_SAID[low]:(/(?:[^s]s|classes|quizzes)$/.test(low)&&low!=='syllabus'?'any ':/^[aeiou]/.test(low)?'an ':'a ')+k;
 };
 const orList=v=>{
   const a=v.split(/,\s*/).filter(Boolean);
   return a.length<2?a.join(''):a.slice(0,-1).join(', ')+' or '+a.at(-1);
 },SETTING_SAID={'companion knowledge':'How much I know','companion nudges':'My reminders','companion gear':'What I wear','companion roam':'Where I go','companion enabled':'I'};
 const SHAPES=[
  [/^Removed the local plan for (.+)\.$/,(_,k)=>'Took '+k+' off your plan.'],
  [/^Choose a valid value for .+\.$/,()=>'What should I change it to?'],
  [/^Marked (.+) done locally\.$/,(_,k)=>'Marked '+k+' done.'],
  [/^Mark done locally: (.+)\.$/,(_,k)=>'Mark '+k+' done on your list.'],
  [/^No matching (.+?) (?:is|are) loaded for that course\.$/,(_,k)=>'I don’t see '+aKind(k)+' in that class.'],
  [/^No matching (.+?) (?:is|are) loaded\.$/,(_,k)=>'I don’t see '+aKind(k)+' like that.'],
  [/^Which (.+?) in that course do you mean\?$/,(_,k)=>'Which '+k+' do you mean?'],
  [/^(.+?) is a required Home panel\. Use its Size and place menu to arrange it\.$/,(_,k)=>k+' always stays on Home. You can move it with Size and place.'],
  [/^Choose ((?:[\w-]+, )+[\w-]+) for (.+)\.$/,(_,all,k)=>{const name=SETTING_SAID[k]||k[0].toUpperCase()+k.slice(1);return name+' can be '+orList(all)+'.';}],
  [/^Choose\s+for .+\.$/,()=>'On or off?'],
  [/^Other parts of Canvas Harness need (.+?)\. Turn it off in Make it yours, under (\w+), where you can see them\.$/,(_,k,tab)=>'Other things need '+k+'. You can still turn it off in Make it yours, under '+tab+'.'],
  [/^(.*?)(Ask your question[^.]*\.|Prepare .+? help\.|Choose between .+?\.)? ?Review what is sent in the AI panel\.$/,(_,k,ask)=>(ask||!k?k+'Your AI can help.':k)+' You’ll see what it gets first.'],
  [/^Apply this change manually after the requested condition; it has not been scheduled\. (.+?)\.?$/,(_,what)=>'I can’t save that for later. When it’s time: '+what.charAt(0).toLowerCase()+what.slice(1)+'.'],
  [/^AI (?:must|returned|moved|removed|blocks|changed|is unavailable|timed out|planning was cancelled)\b.*$/,()=>'Your AI’s plan didn’t work out, so yours stays as it is.'],
  [/^Choose (?:one|two|a|an|the)\b.*\bloaded\b.*$/,()=>WHICH]
 ];
 function plainText(text){
  if(typeof text!=='string'||!text)return text;
  const key=text.replace(/'/g,'’');if(Object.hasOwn(PLAIN,text))return PLAIN[text];if(Object.hasOwn(PLAIN,key))return PLAIN[key];
  for(const [shape,say] of SHAPES){const m=shape.exec(text);if(m)return say(...m);}
  return text;
 }
 function plain(result,line=''){
  if(!result||typeof result!=='object')return result;
  let message=plainText(result.message);
  // ("remind me about bio lab": about it, not "to bio lab")
  if(result.action==='reminder'&&
    typeof message==='string'&&
    (/\b(?:remind(?:er)?|ping|nudge)(?: me)? (?:about|of|for) /i.test(String(line))||/\bremind me (?!to )/i.test(String(line))&&aThing(result.next?.fields?.title)))
    message=message.replace(/^Remind you to /,'Remind you about ');
  const requests=Array.isArray(result.requests)?result.requests.map(v=>plain(v)):null;
  if(message===result.message&&!requests)return result;
  const out={...result,message};if(!requests)return out;
  out.requests=requests;out.message=[...new Set(requests.map(v=>v?.message||'').filter(Boolean))].join(' ')||message;
  if(Array.isArray(result.next?.fields?.steps))
    out.next={...result.next,fields:{...result.next.fields,steps:result.next.fields.steps.map(v=>({...v,message:plainText(v.message)}))}};
  return out;
 }
 const api={decorate,record,ownScores,plain,plainText,studioOpens,studioWays,studioPath,studioWords,WAYS,DRAWER};
 root.ReserveBiscuitReplies=api;
 if(typeof module==='object'&&module.exports)module.exports=api;
})(globalThis);
