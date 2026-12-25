'use strict';
// Biscuit knows the twelve places new since 4.5 however a student asks for them (biscuit-places.js reads a line by its meaning, not
// by phrases), opens each one where it is, and takes no line that is about something else. The lines were written by people who had
// not seen the reader: tests/biscuit-46/open.json, practice.json (120 more, and 60 that only sound alike) and fresh.json (144 and 72).
// fourth.json: 60 more and 30 that only sound alike, for screen sharing, being told of grades, dark hours and Grade impact, written before any of
// them was read (the reader had 32 of the 60, and took 3 of the 30).
const {test}=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const E=require('../scripts/biscuit-46-eval.cjs'),Places=require('../extension/biscuit-places.js'),View=require('../extension/biscuit-view.js');
const mods=E.load(),engine=mods.Engine.create(),S=E.world(),file=name=>path.join(__dirname,'biscuit-46',name+'.json');
const ask=(line,extra={},session={})=>{const s={...S,...extra};return mods.Controls.featureControl(line,s)||engine.evaluate(line,s,session);};
const door=(line,extra)=>{const c=ask(line,extra);return {action:c.next?.action||c.action,fields:c.open?.fields||c.next?.fields||{},path:(c.ui?.path||[]).join(' > ')};};
const bubble=(line,extra={})=>{const s={...S,...extra},c=ask(line,extra),a=mods.Answer.build(c,s,{},{line});return {a,html:View.render(a,{size:'s',zone:'America/New_York'})};};
const without=id=>({features:S.features.map(v=>v.id===id?{...v,on:false}:v)});
const plain=v=>JSON.parse(JSON.stringify(v));

for(const [set,n] of [['open',78],['practice',120],['fresh',144],['fourth',60]])test('every line of the '+set+' set opens its place',()=>{
 const {rows,sum}=E.score(file(set));assert.deepEqual(rows.filter(r=>!r.ok).map(r=>r.id+' '+r.line+' -> '+r.message+' ('+r.why+')'),[]);assert.equal(sum.n,n);
});
for(const [set,n] of [['practice',60],['fresh',72],['fourth',30]])test('a line that only sounds like one of the places is left to whoever knows it ('+set+')',()=>{
 const own=['save-files','feedback','alerts','whats-new','impact','rings'],taken=[];
 for(const v of require(file(set)).not){const d=door(v.line);if(Places.read(v.line,S)||own.includes(d.fields.tab)||d.fields.query||['darkHours','demoMode'].includes(d.fields.key)||/My other computers|Deadline alerts/.test(d.path))taken.push(v.line+' -> '+JSON.stringify(d));}
 assert.deepEqual(taken,[]);assert.equal(require(file(set)).not.length,n);
});
test('an answer that fits the words typed stands; only a guess is looked at again, and it only ever shows a place',()=>{
 for(const [line,action,fields] of [
  ['how many attempts left on phys quiz','find',{answerField:'attemptsLeft'}],['how much is the phys essay worth','find',{answerField:'pointsPossible'}],
  ['nudge me later about the bio hw','reminder',{}],['ping me in 30 min about art hw','reminder',{}],['fake quiz for bio','ai',{}],['put my scene theme on starry','setting',{key:'sceneTheme'}],
  ['take me to my saved bookmarks','navigate',{tab:'bookmarks'}],['find workspace course hub','navigate',{tab:'course-hub'}],['can you change the dock shelf to kraft','setting',{key:'dockShelf'}],
  ['my eyes hurt make it dark','setting',{key:'theme',value:'dark'}],['can i get the lit study guide','find',{kind:'file'}],['can i get the geo study guide','navigate',{tab:'materials'}]
 ]){const d=door(line),got=plain(d.fields);assert.equal(d.action,action,line);for(const [k,v] of Object.entries(fields))assert.equal(got[k],v,line+' '+k);}
 // what the second look finds is only ever shown: no ring taken off, no hours set, no names hidden on a guess
 let looked=0;for(const set of ['open','practice','fresh','fourth'])for(const v of require(file(set)).lines){
  if(Places.read(v.line,S))continue;const guess=Places.hunch(v.line,S);if(!guess)continue;looked++;assert.equal('show' in guess,false,v.line);
  if(['dark-hours','screen-sharing'].includes(guess.place))assert.equal(guess.asks,true,v.line);
 }
 assert.ok(looked>=20,'lines only the second look can place: '+looked);
 // a guessed place that is switched off is not offered
 assert.equal(Places.hunch('copy my lists to the school laptop',without('customization')),null);
});
// titles.json: 49 ordinary titles of schoolwork (Night, Chapters 1-3; Week 6 Discussion; Winter Break Packet; Desmos Screen Recording), due weeks away
const crowded=()=>{const tpl=S.assignments.find(v=>v.id==='b1'),work=S.workItems.find(v=>v.id==='b1'),far=i=>new Date(new Date(S.now).getTime()+(35+i)*864e5).toISOString(),more=Object.entries(require(file('titles'))).flatMap(([courseId,names])=>names.map((title,i)=>({id:courseId+'9'+i,courseId,title,name:title,description:'',dueAt:far(i)})));
 return {...S,assignments:[...S.assignments,...more.map(v=>({...tpl,...v}))],workItems:[...S.workItems,...more.map(v=>({...work,...v}))]};};
test('in a Canvas full of ordinary titles the same lines open the same places: an everyday word shared with a title names no work and no course',()=>{
 const full=crowded(),lost=[];let n=0;assert.ok(full.assignments.length>60);
 for(const set of ['open','practice','fresh','fourth'])for(const l of E.lines(file(set),S)){n++;const {card,answer,error}=E.run(l.line,mods,engine,full);if(E.check(l,card,answer,error))lost.push(l.id);}
 // what is left can mean either of two things there: a second DBQ, a second timeline, a second practice, work that is called extra credit
 assert.equal(n,402);assert.ok(lost.length<=7,lost.join(' '));for(const id of lost)assert.match(id,/^(?:M055|M058|T049|T063|T066|T072|M057)$/);
 for(const [line,tab] of [['too bright at night',''],['how much have i done this week','rings'],['any comments this week','feedback'],['save everything before break','save-files']]){const f=ask(line,full).next?.fields||{},d=ask(line,full);assert.equal(f.tab||'',tab,line+' '+JSON.stringify(f));if(!tab)assert.equal(f.key,'darkHours',line);assert.ok(!f.courseId||f.courseId==='all',line);}
});
test('work named with everyday words is still that work: side by side, with its kind, or asked for by its day',()=>{
 const base=S.assignments.find(v=>v.id==='b1'),row=S.workItems.find(v=>v.id==='b1');
 for(const [title,courseId,lines] of [['Unit 4 Progress Check: MCQ','301',['progress check','when is the progress check due']],['Ring Toss Lab: Projectile Motion','306',['ring lab','ring toss']],['Alert Systems Lab','306',['alert lab']],['Portfolio Critique','307',['when is the critique']],['Peer Feedback Form','303',['feedback form']]])for(const line of lines){
  const own={id:'zz',courseId,title,name:title},s={...S,assignments:[...S.assignments,{...base,...own}],workItems:[...S.workItems,{...row,...own}]};const p=Places.read(line,s);assert.ok(!p||p.place==='handed-in-elsewhere'&&p.work.id==='zz',title+': '+line+' '+p?.place);
 }
});
test('every course goes by its short name in every place, also a name joined from two words, and one that stands in a title of work',()=>{
 const base=S.assignments.find(v=>v.id==='b1'),names=[['101','AP Chemistry-Section A',['chem']],['103','AP Ethics',['ethics']],['104','AP Latin Poetry Sem 1',['latin']],['106','AP English: Modern Fiction',['english']],['107','AstroBio 2',['bio','astrobio']]];
 const titles={101:'Titration lab report',103:'Reading quiz: Practical Ethics II',104:'Translate lines 1-20',106:'English vocabulary in context',107:'Plate count data sheet'};
 const work=names.map(([id])=>({...base,id:id+'00',courseId:id,title:titles[id],name:titles[id]})),world={courses:names.map(([id,name])=>({...S.courses[0],id,name,shortName:name.replace(/^AP /,''),nickname:'',teacher:'',course_code:''})),assignments:work,workItems:work,files:[],pages:[],grades:[],planner:[],personalTasks:[],announcements:[],messages:[],newWork:[]};
 for(const [id,,short] of names)for(const x of short){
  for(const [line,want] of [['save files X',{tab:'save-files',courseId:id}],['zip all X files',{tab:'save-files',courseId:id}],['teacher comments X',{tab:'feedback',courseId:id}],['X feedback',{tab:'feedback',courseId:id}],
   ['what would a 60 do to my X grade',{tab:'impact',courseId:id}],['what do i need for an A in X',{tab:'impact',courseId:id}],['whats new in X',{tab:'whats-new'}]])assert.deepEqual(plain(door(line.replace('X',x),world).fields),want,line.replace('X',x));
  assert.deepEqual(plain(door('find osmosis in '+x+' readings',world).fields),{tool:'quick',query:'osmosis',courseId:id});
 }
});
test('each place is opened itself, on the course the line names',()=>{
 for(const [line,fields,way] of [
  ['zip bio files',{tab:'save-files',courseId:'301'},'Workspace > Materials > Save files'],['download all my files',{tab:'save-files'},'Workspace > Materials > Save files'],
  ['teacher comments',{tab:'feedback',courseId:'all'},'Workspace > Grades > Feedback'],['teacher comments in bio',{tab:'feedback',courseId:'301'},'Workspace > Grades > Feedback'],
  ['notify me 1 hr before',{tab:'alerts'},'Canvas Harness extension popup > Deadline alerts'],['notifs',{tab:'alerts'},'Canvas Harness extension popup > Deadline alerts'],
  ['find osmosis in bio readings',{tool:'quick',query:'osmosis',courseId:'301'},'Tools > Quick open'],['i cant find mitosis in the readings',{tool:'quick',query:'mitosis'},'Tools > Quick open'],
  ['what changed since yesterday',{tab:'whats-new'},'Top of the page > What’s new'],['how much have i done this week',{tab:'rings'},'Home > Progress'],
  ['what if i get 90 on the bio test',{tab:'impact',courseId:'301'},'Workspace > Grades > AP Bio > Grade impact']
 ])assert.deepEqual(plain(door(line)),{action:'navigate',fields,path:way},line);
});
test('dark by the clock: the hours the line names, the computer, or by hand again; a question changes nothing',()=>{
 const hours=(line,extra)=>door(line,extra).fields.value;
 assert.deepEqual(plain(hours('dark mode from 8pm')),{mode:'clock',from:'20:00',to:'07:00'});assert.deepEqual(plain(hours('dark 9 to 6')),{mode:'clock',from:'21:00',to:'06:00'});
 assert.deepEqual(plain(hours('too bright after 9')),{mode:'clock',from:'21:00',to:'07:00'});assert.deepEqual(plain(hours('light from 7 to 8')),{mode:'clock',from:'20:00',to:'07:00'});
 assert.deepEqual(plain(hours('dark mode with my laptop')),{mode:'system'});
 // (the theme of the computer itself is its light and dark; a story's theme is not)
 for(const line of ['follow windows theme','system theme','set theme to system','theme like my laptop'])assert.deepEqual(plain(hours(line)),{mode:'system'},line);
 for(const line of ['what is the theme of the story','change theme','theme of the computer chapter'])assert.equal(Places.read(line,S),null,line);
 const on={darkHours:{mode:'clock',from:'20:00',to:'06:30'}};
 assert.deepEqual(plain(hours('stop auto dark',on)),{mode:'hand'});assert.equal(door('stop auto dark').action,'none','by hand already: only said');
 for(const line of ['is dark on at night','dark mode didnt turn on at 8']){assert.equal(door(line,on).action,'none',line);assert.match(ask(line,on).message,/^Dark from 8 PM to 6:30 AM\.$/,line);}
 assert.equal(door('dark at night').path,'');
});
test('screen sharing is switched from the line, and a question is answered with the switch beside it',()=>{
 for(const line of ['screen sharing','im sharing my screen','demo mode','screenshare'])assert.deepEqual(plain(door(line).fields),{key:'demoMode',value:true},line);
 assert.deepEqual(plain(door('turn off screen sharing',{screenSharing:true}).fields),{key:'demoMode',value:false});
 const {a}=bubble('is screen sharing on',{screenSharing:true});assert.equal(a.summary,'On: your name and grades here are made up.');
 assert.deepEqual(a.acts.map(v=>[v.label,v.intent]),[['Show me','point'],['Turn off','setting']]);
});
test('my other computers: the same plans on a second one, and nothing else about computers',()=>{
 for(const line of ['sync','does this sync','sync to my other laptop','use it on another computer','same on my chromebook','do my notes sync','move to my new laptop','can i see my tasks on my home computer too'])assert.equal(door(line).path,'Make it yours > Settings > My other computers',line);
 for(const line of ['sync my calendar','google calendar sync','remind me to charge my laptop','bring my laptop tomorrow','dark mode with my laptop','computer science homework','what is due in computer science'])assert.doesNotMatch(String(ask(line)?.message||''),/My other computers/,line);
});
test('in the studio the same places are named by its drawers',()=>{
 assert.equal(door('is dark on at night',{studio:true}).path,'Make it yours > Look > Colors > Dark');
 assert.equal(door('is screen sharing on',{studio:true}).path,'Make it yours > Features > Extras > Screen sharing');
 assert.equal(door('sync my laptops',{studio:true}).path,'Make it yours > Features > Backups > My other computers');
});
test('this week\'s work done is the same count Home\'s Progress shows',()=>{
 for(const [weekWork,want] of [[{due:9,done:6},'6 of 9 done this week.'],[{due:4,done:4},'All 4 done this week.'],[{due:0,done:0},'Nothing is due this week.']])
  for(const line of ['how much have i done this week','how am i doing this week','my progress','am i on track'])assert.equal(ask(line,{weekWork}).message,want,line);
 assert.equal(bubble('progress rings').a.title,'6 of 9 done this week');assert.equal(ask('turn off the progress ring').message,'Hide Progress on Home.');
 assert.match(ask('what do the rings mean').message,/^Each ring is one course\./);
});
test('grades: this quarter\'s are on Grades, and Grade impact says it leaves out dropped scores',()=>{
 for(const line of ['whats my grade this quarter','my grades for the semester','first quarter grades'])assert.equal(ask(line).message,'Grades.',line);
 for(const line of ['does it count dropped scores','does grade impact ignore the lowest quiz'])assert.equal(ask(line).message,'Grade impact leaves out the scores your course drops.',line);
});
test('what is new comes with the news itself: a row each, work with its details, and how many more',()=>{
 const news=[{id:'g1',kind:'graded',ref:'p2',courseId:'306',title:'Lab: Collisions'},{id:'c1',kind:'comment',ref:'e2',courseId:'303',title:'Literary Analysis Essay Draft'},{id:'f1',kind:'file',ref:'9',courseId:'302',title:'Unit 4.pdf'},
  {id:'a1',kind:'announcement',ref:'10',courseId:'307',title:'Bring your sketchbook'},{id:'m1',kind:'moved',ref:'a1',courseId:'302',title:'Problem Set 7.3'}],{a,html}=bubble('whats new',{news});
 assert.equal(a.title,'What’s new');assert.equal(a.summary,'1 grade, 1 comment, 1 announcement, 1 file, 1 moved date');assert.deepEqual(a.rows.map(r=>r.when),['Graded','Comment','File','Announcement']);
 assert.equal(a.rows[0].type,'work');assert.equal(a.rows[2].name,'Unit 4.pdf');assert.equal(a.more,1);assert.match(html,/1 more/);assert.doesNotMatch(html,/undefined|\[object/);
 assert.equal(bubble('whats new in bio',{news}).a.summary,'Nothing new in AP Bio');
 // (a question about one kind of news is answered with that kind; the rest is only counted)
 assert.equal(bubble('did any deadline move',{news}).a.summary,'1 moved date');
 // (asked about grades, with grades shown: the grade itself)
 {const {a:g}=bubble('did anything get graded',{news});assert.equal(g.title,'1 new grade');assert.deepEqual(g.rows.map(r=>[r.type,r.name,r.value]),[['grade','Lab: Collisions','31 / 40']]);}
 assert.equal(bubble('did any deadline move',{news:news.filter(v=>v.kind!=='moved')}).a.summary,'No moved dates. 4 other things are new');
 assert.equal(bubble('did any deadline move',{news:[]}).a.summary,'No moved dates');
});
test('the bubble says each place in its own words, with one way in',()=>{
 for(const [line,title,summary,label] of [
  ['deadline alerts','Deadline alerts','A notice on this computer before work is due, while the browser is open.','Open'],['zip bio files','Save files','The files of AP Bio in a ZIP.','Open'],
  ['teacher comments on my essay','Feedback','What teachers wrote for English 10.','Open'],['find osmosis in bio readings','Find “osmosis”','In the pages of AP Bio.','Search'],
  ['sync to my laptop','My other computers','The same plans, notes and list on each one where you turn it on.','Show me']
 ]){const {a,html}=bubble(line);assert.deepEqual([a.kind,a.title,a.summary,a.acts.map(v=>v.label).join()],['feature',title,summary,label],line);assert.doesNotMatch(html,/undefined|\[object|Off right now/,line);}
 const dark=bubble('dark after 8').a;assert.equal(dark.kind,'change');assert.deepEqual([dark.rows[0].from,dark.rows[0].to],['By hand','8 PM – 7 AM']);
 const share=bubble('screen share').a;assert.deepEqual([share.rows[0].from,share.rows[0].to,share.acts[0].label],['Off','On','Turn on']);
});
test('a place that is switched off says so, and how to turn it on',()=>{
 for(const [line,id] of [['screen sharing','demo-mode'],['dark from 8','dark-hours'],['zip bio files','materials'],['teacher comments','grades']]){
  const name=S.features.find(v=>v.id===id).name,c=ask(line,without(id));assert.equal(c.message,name+' is off. Turn it on in Make it yours, under Settings.',line);assert.equal(c.next.action,'none',line);
  assert.ok(bubble(line,without(id)).a.acts.some(v=>v.label==='Turn on'),line);
 }
 assert.notEqual(door('find osmosis in bio readings',without('course-search')).fields.query,'osmosis','with Course search off the pages are not searched');
});
test('work handed in somewhere else is marked done on the student\'s own list, and opened when they ask where',()=>{
 assert.equal(ask('i turned it in on another site').message,'Which one did you finish?');
 const card=ask('i turned it in on google classroom',{},{lastItemId:'b1'});assert.equal(card.action,'complete');assert.match(card.message,/Cell Respiration Worksheet/);
 const where=bubble('enzyme prelab hand in link').a;assert.equal(where.kind,'item');assert.equal(where.lead,'Handed in on another site, from its page');assert.equal(where.rows[0].id,'b4');
});
test('what is needed for a day is that day\'s work',()=>{
 for(const line of ['what do i need for tomorrow','what i need for tomorow'])assert.match(ask(line).message,/^2 things due tomorrow: Problem Set 7\.3/,line);
 assert.match(ask('what do i need to turn in friday').message,/^2 things due on Friday: Unit 4 Test/);assert.match(ask('what do i need to turn in by friday').message,/^10 things due through Friday: Cell Respiration/);assert.match(ask('what do i need to bring friday').message,/sketchbook/);
});
test('what he already did stays: the plain switch, one reminder, one file, one course\'s grade, the feature by its name',()=>{
 assert.equal(ask('dark mode').message,'Set theme to dark.');assert.equal(ask('dark').message,'Set theme to dark.');
 assert.equal(ask('hide my grades').message,'Hide grades.');
 assert.doesNotMatch(ask('remind me to bring my sketchbook friday').message,/Deadline alerts/);
 assert.doesNotMatch(ask('remind me 1 hour before',{},{lastItemId:'b1'}).message,/Deadline alerts/);
 assert.match(ask('cellular respiration slides').message,/Cellular Respiration slides/);
 assert.doesNotMatch(ask('whats my bio grade').message,/^Grades\.$/);
 assert.equal(ask('turn off quick open and study tools').action,'feature');
});
test('nothing a student may type breaks him: no snapshot, an empty one, odd lines',()=>{
 for(const s of [{},{courses:[],assignments:[]},{features:null},{darkHours:null,news:{}}])for(const line of ['','   ','?','dark from 8','whats new','whats the flag for','zip bio files','find osmosis in bio readings','is dark on at night','progress rings','x'.repeat(400),'<b>dark</b> at 9','💤 dark at night'])assert.doesNotThrow(()=>engine.evaluate(line,s,{}),line+' '+JSON.stringify(s));
});
