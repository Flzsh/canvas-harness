'use strict';
// The plainest lines there are: a day asked for with or without a hello before it, a piece of work called by its whole title or
// by a part of it, the pages and settings by their everyday names, a small sum. Seven invented students, all names made up.
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const E=require('../extension/biscuit-engine.js'),C=require('../extension/biscuit-controls.js'),A=require('../extension/biscuit-answer.js'),Mind=require('../extension/biscuit-mind.js');
const M=require('../scripts/biscuit-42-eval.cjs'),K=require('./biscuit-46/everyday-check.cjs'),X=require('./biscuit-46/world-e.cjs');
const W={a:require('./biscuit-42/world.cjs'),c:require('./biscuit-42/world-c.cjs')};for(const k of 'efghi')W[k]=X[k]||X;
const engine=E.create({}),student=k=>K.world(W[k],k),run=(line,s)=>M.run(line,{Engine:E,Controls:C,Answer:A},engine,s);
const said=(line,s)=>{const {card:c={},answer:a={}}=run(line,s);return {act:c.next?.action,fields:c.next?.fields||{},ids:(c.items||[]).map(v=>String(v.id)),message:String(c.message||''),path:(c.ui?.path||[]).join(' > '),kind:a.kind,title:a.title,rows:(a.rows||[]).map(v=>v.name),c,a};};
const still=s=>s.assignments.filter(v=>!['submitted','graded','complete'].includes(String(v.state||''))&&!v.done&&!v.completed&&!v.submitted&&!v.checkedOff);

test('a hello or a filler in front of a question changes nothing in the answer',()=>{
 const s=student('a'),asks=['whats due tomorrow','what do i have tonight','do i have any tests this week','when is the essay due','bio hw','whats my bio grade','am i missing anything','start a 25 min timer','what should i do first'];
 const same=v=>[v.act,v.ids.join(),v.message,JSON.stringify(v.fields)].join('|');
 for(const ask of asks){const plain=same(said(ask,s));for(const hello of ['hey ','hi biscuit ','yo ','ok ','um ','wait ','hey, ','lol '])assert.equal(same(said(hello+ask,s)),plain,hello+ask);}
 // a hello alone, thanks and how the day is stay what they are
 for(const line of ['hey','hey biscuit','yo','hi there'])assert.equal(said(line,s).kind==='chat'||said(line,s).kind==='choose',true,line);
 assert.match(said('ok thanks',s).message,/welcome/i);assert.notEqual(said('well done',s).act,'complete');
 assert.equal(said('biscuit lite',s).fields.value,'lite');
});

test('what there is on a day, however it is asked',()=>{
 const s=student('a'),day={tomorrow:['a1','e1'],thursday:['a2','b2','h1','p1'],friday:['b3','e3']};
 for(const [d,ids] of Object.entries(day))for(const line of ['whats due D','what do i have D','hw for D','D hw','what do i need to do for D','what do i have to turn in D','anything due D','whats for D','what needs to be done D','stuff due D']){
  const v=said(line.replace('D',d),s),rows=(v.a.rows||[]).map(r=>String(r.itemId||r.id));assert.deepEqual([...new Set(rows)].sort(),ids,line.replace('D',d)+' -> '+v.act+' '+v.message.slice(0,90));}
 // up to a day is not on that day
 for(const line of ['what do i need to turn in before the weekend','everything til sunday','whats due by friday']){const rows=(said(line,s).a.rows||[]).map(r=>String(r.itemId||r.id));for(const id of ['b1','a1','b3'])assert.ok(rows.includes(id),line+' leaves out '+id);}
});

test('all there is to do, by every everyday name of it',()=>{
 const s=student('a'),want=said('what do i have to do',s);assert.equal(want.kind,'list');
 for(const line of ['whats coming up','upcoming','upcoming assignments','my to do list','todo list','full list pls','whole list','list everything','everything i have to do','any hw','any homework','what do i have','what needs to be done','show my list','whats due soon','give me my homework']){const v=said(line,s);assert.deepEqual([v.kind,v.title,v.rows],[want.kind,want.title,want.rows],line);}
 for(const line of ['now what','what do i do','what should i be working on'])assert.equal(said(line,s).kind,'next',line);
});

test('a whole title opens that work, asks for its day, moves it and marks it, for every piece of work of all seven',()=>{
 const wrong=[];let count=0;
 for(const k of 'acefghi'){const s=student(k);for(const v of still(s)){const x=String(v.title).toLowerCase(),id=String(v.id);
  for(const [line,act] of [['open the '+x,'show'],['when is the '+x+' due','show'],['move the '+x+' to friday','move'],['mark the '+x+' done','complete'],[x+' done','complete']]){count++;
   const c=run(line,s).card||{},got=c.next?.action,item=String(c.items?.[0]?.id??c.next?.fields?.itemId??'');if(item!==id||(act==='show'?!['open','find'].includes(got):got!==act))wrong.push(k+' '+line+' -> '+got+' '+item);}}}
 assert.ok(count>600);assert.deepEqual(wrong,[]);
});

test('a part of a title that one work alone has is that work',()=>{
 const s=student('a');
 for(const [line,act,id] of [['open collisions','x','p2'],['open logarithms','x','a1'],['when is reconstruction due','x','h2'],['move mi familia to monday','move','s2'],['gilded age done','complete','h3'],['open cell respiration','x','b1'],['quiz 7a done','complete','a2']]){const v=said(line,s);if(act!=='x')assert.equal(v.act,act,line);if(id!=='p2')assert.equal(v.ids[0]||v.fields.itemId,id,line);}
 // "act 2" is no ACT test, and a title that begins like a command is no command
 const t=student('a');t.assignments.push({...t.assignments[0],id:'z1',title:'Hamlet Act 2 Questions',name:'Hamlet Act 2 Questions',courseId:'303'},{...t.assignments[0],id:'z2',title:'Create Task Draft',name:'Create Task Draft',courseId:'303'});
 assert.equal(said('open hamlet act 2',t).ids[0],'z1');assert.notEqual(said('open hamlet act 2',t).act,'task');
 assert.equal(said('create task draft done',t).act,'complete');assert.equal(said('create a task called buy glue',t).act,'task');
});

test('put off without a day asks which one, and only offers days that still help',()=>{
 const s=student('a');
 for(const line of ['postpone the essay','put off the essay','move the essay','delay the essay','do the essay later','push back the essay']){const v=said(line,s);assert.equal(v.title,'Which day?',line);assert.deepEqual(v.rows,['Tomorrow','Thursday','Monday'],line);for(const r of v.a.rows)assert.equal(r.pick.fields.itemId,'e2');}
 // due Thursday: nothing after it is offered
 assert.deepEqual(said('postpone the lab report',s).rows,['Tomorrow','Thursday']);
 assert.equal(said('move the essay to friday',s).fields.date,'2026-12-11');
});

test('pages and settings by their everyday names',()=>{
 const s=student('a'),same=(line,like)=>{const a=said(line,s),b=said(like,s);assert.deepEqual([a.act,a.path,JSON.stringify(a.fields),a.message],[b.act,b.path,JSON.stringify(b.fields),b.message],line);};
 for(const line of ['open settings','settings','go to settings','change settings','open look','change the look'])same(line,'customize');
 for(const line of ['your settings','pet settings'])same(line,'biscuit settings');
 for(const line of ['tour','take a tour','start tour','show me around'])same(line,'welcome tour');
 for(const line of ['show me how this works','can you show me how it works','show me the ropes'])same(line,'how does this work');assert.equal(said('show me how this works',s).title,'Where do you want to start?');
 for(const line of ['choose courses','change which courses show','reorder courses','course nicknames','hide a course','add a class'])same(line,'rename a course');
 for(const line of ['files','my files','class files'])same(line,'open materials');
 for(const line of ['workspace','open workspace','main page'])same(line,'home');
 for(const line of ['next up','next assignment','what comes next'])same(line,'whats next');
 for(const line of ['did i do everything','is everything done','am i done','caught up','nothing left'])same(line,'am i caught up');
 for(const line of ['todays date','date','what day is today'])same(line,'what day is it');
 for(const line of ['new note','write this down','jot this down'])same(line,'take a note');
 for(const line of ['i wanna study','help me focus','study mode'])same(line,'start studying');
 for(const line of ['any grades back','did i get any grades','did my teacher grade anything'])same(line,'any new grades');
 for(const line of ['split screen','split view','side by side','open two pages'])assert.match(said(line,s).message,/^Press Split /,line);
 assert.equal(said('turn on split',s).fields.id,'desk');
 for(const line of ['class schedule','what classes do i have today','when is my next class'])assert.match(said(line,s).message,/class times/,line);
 assert.match(said('is there school tomorrow',s).message,/days off/);assert.match(said('what room is bio',s).message,/doesn’t say that about a class/);
});

test('his courses and his reminders are a press each',()=>{
 const s=student('a');
 for(const line of ['my classes','courses','what classes do i have','show my courses','course list']){const v=said(line,s);assert.equal(v.title,'Your courses',line);assert.equal(v.rows.length,s.courses.length,line);assert.deepEqual(v.a.rows.map(r=>r.pick.fields.courseId),s.courses.map(c=>String(c.id)),line);}
 for(const line of ['any reminders','my reminders','what reminders do i have','open reminders','reminder list'])assert.match(said(line,s).message,/^No reminders set/,line);
 s.reminders=[{id:'r2',text:'Call the dentist',at:s.now+2*864e5,createdAt:s.now-1},{id:'r1',text:'Bring goggles',at:s.now+36e5,createdAt:s.now-1},{id:'r0',text:'Long gone',at:s.now-36e5,createdAt:s.now-9e6}];
 const v=said('my reminders',s);assert.equal(v.title,'Your reminders');assert.deepEqual(v.rows,['Bring goggles','Call the dentist']);
 // to set one, to mute them and to ask for one still mean that
 assert.equal(said('remind me to call the dentist tomorrow at 5pm',s).act,'reminder');assert.equal(said('mute reminders for 30 minutes',s).act,'setting');
});

test('a page nobody named is not opened, and "files" is every course\'s, not the first one\'s',()=>{
 const s=student('a');
 for(const line of ['timer sounds good','mute the clock tower','open zebra']){const v=said(line,s);assert.notEqual(v.act,'navigate',line);assert.equal((v.c.items||[]).length,0,line+' -> '+v.message);}
 const files=said('files',s);assert.equal(files.title,'Materials');assert.deepEqual(files.rows,[]);
 // a guess that has the page's own word in it stays, with a slip in the word too
 assert.equal(Mind.strayPlace({action:'navigate',next:{fields:{tab:'grades'}},understanding:{reason:'linear-score'}},'all my averges',s),null);
 assert.equal(Mind.strayPlace({action:'navigate',next:{fields:{tab:'grades'}},understanding:{reason:'linear-score'}},'open split',s).card.message,'I am not sure about that one. Name the item and what to change.');
 assert.equal(Mind.strayPlace({action:'navigate',next:{fields:{tab:'grades'}},understanding:{reason:'mind:grade'}},'open split',s),null);
});

test('"show grades" opens them where they are shown and turns them on where they are not',()=>{
 const s=student('a');s.settings={...s.settings,showGrades:true};s.showGrades=true;assert.equal(said('show grades',s).act,'navigate');
 const hidden=student('a');hidden.settings={...hidden.settings,showGrades:false};hidden.showGrades=false;assert.equal(said('show grades',hidden).act,'setting');
 const unknown=student('a');delete unknown.showGrades;unknown.settings={...unknown.settings};delete unknown.settings.showGrades;assert.equal(said('show grades',unknown).act,'setting');
});

test('a small sum and a score as a percent; a day, a chapter and a number to ring stay what they are',()=>{
 const s=student('a');
 for(const [line,out] of [['5*7','5 × 7 = 35.'],['whats 12 x 15','12 × 15 = 180.'],['3+4*2','3 + 4 × 2 = 11.'],['(3+4)*2','(3 + 4) × 2 = 14.'],['whats 0.1+0.2','0.1 + 0.2 = 0.3.'],['9 squared','9² = 81.'],['20% of 45','20% of 45 is 9.'],['half of 30','Half of 30 is 15.'],
  ['18/20','18 out of 20 is 90%.'],['17 out of 20','17 out of 20 is 85%.'],['what percent is 31/40','31 out of 40 is 77.5%.'],['whats 1/0','You can’t divide by zero.'],['1200*1.5','1200 × 1.5 = 1,800.'],['whats 7 - 10','7 − 10 = −3.']])assert.equal(said(line,s).message.replace('= -','= −'),out,line);
 for(const line of ['12/9','4-5','2026-12-09','555-1234','25','quiz 7a','unit 5'])assert.doesNotMatch(said(line,s).message,/ = |%\.$/,line);
});

test('no function of the reading file is written twice: the second would quietly take the place of the first',()=>{
 const text=fs.readFileSync(path.join(__dirname,'../extension/biscuit-mind.js'),'utf8'),names=[...text.matchAll(/^\s*(?:async )?function ([A-Za-z0-9_]+)\(/gm)].map(m=>m[1]);
 assert.deepEqual(names.filter((n,i)=>names.indexOf(n)!==i),[]);
});

test('a plain question for the AI goes to it in the student’s own words, and nothing beside it',()=>{
 const s=student('a'),hand=line=>{const v=said(line,s);return [v.act,v.fields.handoff?.kind,v.fields.handoff?.wishes,v.fields.text,list(v.fields.handoff?.sources).length];},list=v=>Array.isArray(v)?v:[];
 for(const [line,words] of [['ask ai who wrote hamlet','who wrote hamlet'],['ask chatgpt what is mitosis','what is mitosis'],['?why is the sky blue','why is the sky blue'],['ask ai to explain gravity','explain gravity'],['who was napoleon','who was napoleon'],['When did the civil war end?','When did the civil war end'],['who won the world cup','who won the world cup']])
  assert.deepEqual(hand(line),['ai','ask',words,words,0],line);
 // a sum with an unknown is asked for the way to do it, not for the answer; a test's own question is not handed on
 assert.equal(said('solve 2x+3=7',s).fields.handoff.wishes,'how do i solve 2x+3=7');assert.notEqual(said('solve number 4 on the bio test',s).act,'ai');
 // what he knows himself he answers himself, and who is meant at school the AI cannot know
 assert.equal(said('ask ai what is due tomorrow',s).title,'Due tomorrow');assert.equal(said('when is the bio final',s).kind,'none');for(const line of ['who is absent','who is the principal','where is the library'])assert.notEqual(said(line,s).act,'ai',line);
 // help with the student's own work keeps its own way
 assert.equal(said('ask ai to quiz me on bio',s).fields.handoff.kind,'practice');
 // AI help off: no answer names it, and none is a grade instead
 const off={...s,ai:false};for(const line of ['who won the world cup','ask ai who wrote hamlet','ai','open ai','ai help','open the ai panel','use in ai','who was napoleon']){const v=said(line,off);assert.equal(v.act,'none',line);assert.doesNotMatch(v.message+' '+v.path+' '+v.title,/\bAI\b/,line);}
});

test('"ai" is the AI and not the letters of Algebra II; a class of that name comes first',()=>{
 const s=student('a');for(const line of ['ai','open ai','ai help','open the ai panel'])assert.equal(said(line,s).path,'Tools > AI',line);
 const t=student('a');t.courses.push({...t.courses[0],id:'399',name:'AI Ethics',shortName:'AI Ethics',nickname:''});assert.notEqual(said('ai',t).path,'Tools > AI');
 // the same for a student without an Algebra class; with AI help off it is not named
 const u=student('a');u.courses=u.courses.filter(c=>String(c.id)!=='302');u.assignments=u.assignments.filter(v=>String(v.courseId)!=='302');for(const line of ['ai','open ai','ai help']){assert.equal(said(line,u).path,'Tools > AI',line);assert.match(said(line,{...u,ai:false}).message,/^I can.t find that one/,line);}
});

test('to be told when something comes, the people of a class, and a bad mood',()=>{
 const s=student('a');
 for(const line of ['tell me when grades post','let me know when okafor grades the lab','can u tell me when a new score comes in'])assert.match(said(line,s).message,/every new one waits in What’s new/,line);
 assert.equal(said('tell me when the essay is due',s).ids[0],'e2');
 for(const line of ['class list','people','classmates','who is in my class']){const c=said(line,s);assert.match(c.message,/^Those are in the Course hub/,line);assert.deepEqual([c.title,c.a.acts[0].label],['Course hub','Open Course hub'],line);}
 for(const line of ['who is in bio','people in bio','bio classmates'])assert.equal(said(line,s).a.course?.id??said(line,s).fields.courseId,'301',line);
 for(const line of ['i hate math','bio sucks'])assert.match(said(line,s).message,/some days are like that/,line);
 // a room for a class he cannot know; the rooms of the page he can
 assert.match(said('where is my bio class',s).message,/doesn’t say that about a class/);assert.match(said('where is the focus room',s).path,/Focus room$/);
});

test('one slip of the pen in an everyday word changes nothing, and a real word stays what it is',()=>{
 const s=student('a'),same=(line,like)=>{const a=said(line,s),b=said(like,s);assert.deepEqual([a.act,a.path,JSON.stringify(a.fields),a.message],[b.act,b.path,JSON.stringify(b.fields),b.message],line+' = '+like);};
 for(const [like,...lines] of [['open the planner','opne the planner','opem the planner','oepn the plannner','open teh planner'],['start a timer','strat a timer','startt a timer','start a tiemr','start a timwr'],['pause the timer','puase the timer','pasue the timer','pause the tmer'],['show my grades','shiw my grades','shwo my grades','show my gradrs'],
  ['open settings','open settigns','opeen settings','open settingd'],['change the theme','chnage the theme','change the tehme'],['move the essay to friday','mvoe the essay to friday','move the essay to firday','move the essay to fridayy'],['mark the essay done','mrak the essay done','mark the essay doen'],['undo that','udno that','undo taht'],
  ['whats due tomorrow','whats sue tomorrow','whats deu tomorrow','whta due tomorrow','whast due tomorrow'],['which labs are left','wich labs r left','whcih labs are left','which lbas are left'],['any tests this week','any tesst this week','any tests thsi week','any tests this wekk'],['what should i do first','what shoulkd i do first','what shuold i do first']])for(const line of lines)same(line,like);
 // what is kept keeps its spelling, and a word that is one ("star", "snow", "time") is no slip
 assert.equal(said('add a task byu glue',s).fields.name,'Byu glue');assert.match(said('remind me to strat my essay tomorrow at 5pm',s).message,/strat my essay/i);
 const t=student('a');t.assignments.push({...t.assignments[0],id:'z3',title:'Snow Crash Essay Notes',name:'Snow Crash Essay Notes',courseId:'303'});assert.equal(said('open snow crash',t).ids[0],'z3');
 // a name of the student's own that looks like a slip is that name
 const u=student('a');u.courses.push({...u.courses[0],id:'398',name:'Strat Games',shortName:'Strat Games',nickname:''});assert.notEqual(said('strat games',u).act,'focus');
});

test('one kind of work, a day, a word of a title, how many: each said as short as people type it',()=>{
 const s=student('a'),rows=line=>said(line,s).a.rows.map(r=>String(r.itemId||r.id||r.pick?.fields?.itemId));
 for(const line of ['labs','labs?','my labs','lab stuff','which labs are left'])assert.deepEqual(rows(line),['b4','b2'],line);
 for(const line of ['show me my essays','essay stuff','essays?'])assert.equal(said(line,s).title,'Essays left',line);assert.equal(said('projects',s).message,'No open projects.');
 for(const line of ['whats thursday','what is thursday','whats on thursday'])assert.deepEqual(rows(line).sort(),['a2','b2','h1','p1'],line);assert.match(said('whats today',s).message,/^Today is /);
 for(const line of ['how many left today','how many due today','how many things today'])assert.deepEqual(rows(line).sort(),['b1','s1'],line);
 for(const line of ['next one after tonight','whats after tonight','whats due after today'])assert.equal(said(line,s).title,'Due tomorrow',line);assert.equal(said('first thing after tomorrow',s).title,'Due on Thursday');
 assert.equal(said('logarithms stuff',s).ids[0],'a1');assert.equal(said('math stuff',s).a.course?.id??'302','302');
 // a late one is still to be read, and a sheet called WS is a worksheet
 const t=student('a');for(const v of t.assignments)if(/reading|chapter|packet/i.test(v.title))v.dueAt=new Date(t.now-2*864e5).toISOString();t.assignments.push({...t.assignments[0],id:'z4',title:'Unit Circle Practice WS',name:'Unit Circle Practice WS',workKind:'',courseId:'302'});
 assert.match(said('reading hw',t).message,/to read: /);assert.ok(said('worksheets',t).rows.includes('Unit Circle Practice WS'));
});

test('a free hour, a busy evening, both done and a grumble',()=>{
 const s=student('a');
 for(const line of ['only 40 min tonight','40 min tn','i got 40 min tonight'])assert.equal(said(line,s).kind,'plan',line);assert.equal(said('40 min timer',s).fields.minutes,40);
 for(const line of ['busy til 8','babysitting until 8 then hw','at the gym until 8'])assert.equal(said(line,s).fields.after,'20:15',line);
 for(const line of ['both done','both for tonight r done','finished both'])assert.deepEqual(said(line,s).a.kind,'steps',line);
 // three due today: which two is not known
 const t=student('a');t.assignments.push({...t.assignments[0],id:'z5',title:'Third Thing',name:'Third Thing',courseId:'305',dueAt:new Date(t.now+36e5).toISOString()});assert.equal(said('both done',t).message,'Which one did you finish?');
 for(const line of ['this app sucks','this thing is so annoying','this is so dumb'])assert.match(said(line,s).message,/^Sorry\. /,line);for(const line of ['i hate mondays','ugh i hate mornings'])assert.match(said(line,s).message,/some days are like that/,line);
 assert.notEqual(said('this essay is so annoying',s).message,said('this app sucks',s).message);
});

test('the look of the page in everyday words: a scene by name, none, a colour, darker, or all of them',()=>{
 const s=student('a'),scene=line=>{const c=said(line,s);return c.act==='setting'&&c.fields.key==='sceneTheme'?c.fields.value:c.act+' '+c.message;};
 for(const [id,...lines] of [['starry','change the theme to starry night','theme starry night','starry nite theme','change scene to stary night'],['christmas','change theme to christmas','chrismas theme','is there a christmas theme','switch to christmas'],['newyear','set the theme to new year','newyear theme','can u put new years theme on'],['sea','change my theme to under the sea','i want the ocean background'],['train','use the train theme'],['stars','space theme','make it look like space'],['winter','winter theme pls','switch to maple frost'],['maple','fall theme'],['','no theme','turn off the theme','take the theme off','normal theme','go back to the normal theme']])for(const line of lines)assert.equal(scene(line),id,line);
 for(const line of ['themes','theme','scenes','change the scene','pick a scene','choose a theme','change the theme','can you change the theme','what themes are there','show me the themes','change the background','wallpaper']){const c=said(line,s);assert.deepEqual([c.kind,c.title,c.a.acts[0].fields.tab],['feature','Scenes','scenes'],line);}
 assert.equal(said('halloween theme',s).a.summary,'No Halloween theme yet');assert.equal(said('chinese new year theme',s).a.summary,'No Chinese New Year theme yet');
 for(const line of ['make it pink','pink theme'])assert.deepEqual(said(line,s).fields,{key:'pageTint',value:'blush'},line);for(const line of ['black theme','make it darker','darker','my eyes hurt'])assert.deepEqual(said(line,s).fields,{key:'theme',value:'dark'},line);
 // a theme nobody has is said so, never guessed to be the dark page; "cute" and "best" show the ones there are
 for(const [line,name] of [['dragon theme','Dragon'],['i want a dragon theme','Dragon'],['taylor swift theme','Taylor Swift'],['sunset wallpaper','Sunset']])assert.deepEqual([said(line,s).title,said(line,s).a.summary],['Scenes','No '+name+' theme yet'],line);
 for(const ai of [true,false])for(const line of ['dragon theme','cute theme','best theme'])assert.equal(engine.evaluate(line,{...s,ai},{courseId:'302',itemId:'a1'}).message,'Make it yours.',line+' after talk about a piece of work, AI help '+(ai?'on':'off'));
 for(const line of ['cute theme','best theme','random theme'])assert.deepEqual([said(line,s).title,said(line,s).a.summary],['Scenes',''],line);for(const line of ['central theme','class theme','city theme','marvel theme','auto theme'])assert.notDeepEqual(said(line,s).fields,{key:'theme',value:'dark'},line);
 // the theme of a book, a colour of a class and a day off are something else
 assert.equal(said('whats the theme of hamlet',s).act,'ai');assert.equal(said('whats the theme of hamlet',{...s,ai:false}).act,'none');assert.notEqual(said('make bio pink',s).fields.key,'pageTint');assert.notEqual(said('when is christmas break',s).act,'setting');assert.notEqual(said('turn on rain scene',s).title,'Scenes');
});

test('a class\u2019s papers: the one there is, or what else the class has and the way to its materials',()=>{
 const s=student('a');
 for(const line of ['study guide','english study guide','study guide english','review sheet for english']){const c=said(line,s);assert.deepEqual([c.kind,c.rows],['files',['Things Fall Apart study guide.pdf']],line);}
 for(const line of ['study guide algebra','algebra study guide','is there a study guide for algebra']){const c=said(line,s);assert.equal(c.title,'No study guide in Algebra II that I can see',line);assert.deepEqual(c.a.acts.map(v=>[v.label,v.fields]),[['Open materials',{tab:'materials',courseId:'302'}]],line);assert.ok(c.rows.includes('Logarithm rules sheet.pdf'),line);}
 assert.deepEqual(said('bio materials',s).rows,['Cellular Respiration slides.pdf']);assert.equal(said('slides from physics',s).title,'No slides in Physics that I can see');assert.deepEqual(said('physics slides',s).rows,[]);
 assert.equal(said('apush notes',s).ids[0],'h1');assert.equal(said('make me a study guide for bio',s).act,'ai');assert.equal(said('note bring calculator',s).act,'note');
 for(const line of ['chem study guide','chemistry slides'])assert.match(said(line,s).message,/^I don\u2019t see a chem\w* class in your Canvas\.$/,line);
 for(const line of ['gatsby study guide','french revolution study guide','vocab quiz study guide'])assert.deepEqual([said(line,s).title,said(line,s).rows,said(line,s).a.acts.map(v=>v.label)],['No '+line+' that I can see',['Things Fall Apart study guide.pdf'],['Open materials']],line);
 assert.deepEqual(said('things fall apart study guide',s).rows,['Things Fall Apart study guide.pdf']);assert.deepEqual(said('respiration slides',s).rows,['Cellular Respiration slides.pdf']);
 // (when-words and a teacher's name say which one is meant; they are no name of a paper)
 for(const line of ['new slides','latest slides','slides from monday','bio slides from monday','okafor slides'])assert.deepEqual(said(line,s).rows,['Cellular Respiration slides.pdf'],line);
 // (a list holds only what was asked for)
 for(const line of ['read the slides','study guide for tomorrow','formula sheet','algebra formula sheet'])assert.equal(said(line,s).rows.length,1,line);assert.equal(said('physics formula sheet',s).title,'No formula sheet in Physics that I can see');
 // (a class with papers of that kind shows them, whatever else is said: a deck, a lecture, a slip, a topic of it)
 for(const line of ['bio slide deck','bio lecture slides','i need the slides from bio lecture','todays bio slides','photosynthesis slides','bio unit 4 slides'])assert.deepEqual(said(line,s).rows,['Cellular Respiration slides.pdf'],line);
 // (a study guide comes before slides that only have "review" in their name)
 const two={...s,files:[...s.files,{id:'f8',title:'Judicial review slides.pdf',kind:'file',courseId:'304',url:'https://school.instructure.com/courses/304/files/8'},{id:'f9',title:'Civics study guide.pdf',kind:'file',courseId:'304',url:'https://school.instructure.com/courses/304/files/9'}]};
 assert.deepEqual(said('apush study guide',two).rows,['Civics study guide.pdf']);assert.deepEqual(said('apush slides',two).rows,['Judicial review slides.pdf']);
});

test('the scenes he knows by name are the scenes there are, no more and no fewer',()=>{
 const s=student('a'),text=fs.readFileSync(path.join(__dirname,'../extension/biscuit-mind.js'),'utf8'),names=[...text.match(/const SCENE_SAID=\[([\s\S]*?)\],\s*LOOK_ANY=/)[1].matchAll(/\['([a-z ]+)',\//g)].map(m=>m[1]);
 const there=require('../extension/customization-model.js').enums.sceneTheme.filter(Boolean),put=name=>{const {fields}=said('change the theme to '+name,s);return fields.key==='sceneTheme'?fields.value:name+': no scene';};
 assert.deepEqual(names.map(put).sort(),[...there].sort());
});

test('slow or restless: the setting that helps',()=>{
 const s=student('a');for(const line of ['its laggy','so laggy','why is this lagging','canvas is slow','make it faster'])assert.deepEqual(said(line,s).fields,{key:'graphics',value:'low'},line);
 assert.equal(said('its laggy',{...s,settings:{...s.settings,graphics:'low'}}).fields.preset,'lite');assert.deepEqual(said('biscuit is slow',s).fields,{key:'pet.knowledge',value:'lite'});assert.deepEqual(said('too much animation',s).fields,{key:'motion',value:'off'});
 for(const line of ['switch to lite','go lite'])assert.equal(said(line,s).fields.preset,'lite',line);
});

// the timer in its states: none, one stopped an hour ago, one that runs with 15 minutes left, one that stands paused with 15 left, a break with 3 left
const timers=()=>{const s=student('a'),now=+new Date(s.now),min=60000,base={minutes:25,remaining:900,elapsed:600,completedAt:0,stoppedAt:0,pausedAt:0,endsAt:null,chosen:25,running:false};
 return {none:{...s,focus:{}},used:{...s,focus:{...base,stoppedAt:now-60*min}},run:{...s,focus:{...base,remaining:1500,elapsed:0,endsAt:now+15*min,running:true}},paused:{...s,focus:{...base,pausedAt:now-min}},rest:{...s,focus:{...base,phase:'break',minutes:5,remaining:300,elapsed:0,endsAt:now+3*min,breakUntil:now+3*min,running:true}}};};
const pressed=(line,s)=>{const c=said(line,s),x=(c.a.acts||[]).find(v=>v.primary);return [c.title,c.a.summary||'',x?x.label:'',x?.fields.action||x?.intent||'',...(x?.fields.minutes?[x.fields.minutes]:[])].join(' | ');};

test('a paper that is to be made goes to the AI, in the student\u2019s own words; time for one is a plan',()=>{const s=student('a'),kind=line=>said(line,s).c.next?.fields?.handoff?.kind;
 for(const [line,want] of [['make a cheat sheet','notes'],['make a review sheet for bio','notes'],['give me a review sheet','notes'],['make a formula sheet','notes'],['make a quiz','practice'],['make a study guide','notes']]){const v=said(line,s);assert.equal(v.act,'ai',line);assert.equal(kind(line),want,line);assert.ok(v.c.next.fields.handoff.prompt.includes(line)||v.c.next.fields.handoff.wishes===line,line);}
 for(const line of ['make a poster','make a powerpoint','make a mind map','can you make me a cheat sheet pls'])assert.equal(said(line,s).act,'ai',line);
 assert.deepEqual(said('make a cheat sheet for the unit 4 test',s).c.next.fields.handoff.contextIds,['b3']);
 assert.equal(said('make time for the poster',s).act,'plan');assert.equal(said('i have to make a poster',s).act,'task');assert.equal(said('print the study guide',s).act,'task');
});
test('the timer by its words: what is left, and the one press that was asked for',()=>{
 const t=timers(),is=(lines,k,want)=>{for(const line of lines)assert.equal(pressed(line,t[k]),want,k+': '+line);};
 const pause=['pause','pause it','puase it','pause the timer','can you pause the timer pls','timer pause','stop the timer for a sec'],stop=['stop','stop it','stop the timer','end the timer','kill the timer'],go=['resume','resume it','unpause','continue the timer'],left=['how much time is left','time left','how much longer','whats left on the timer','is the timer on','when does the timer end'];
 is(pause,'run','15 min left | Until 4:25 PM | Pause | pause');is(pause,'paused','15 min left | Paused | Resume | resume');is(['pause it','pause the break'],'rest','3 min left | Break until 4:13 PM | Pause | pause');
 is(stop,'run','15 min left | Until 4:25 PM | Stop | stop');is(stop,'paused','15 min left | Paused | Stop | stop');
 is([...go,'im back','keep going','start the timer'],'paused','15 min left | Paused | Resume | resume');is([...go,...left,'start the timer','timer'],'run','15 min left | Until 4:25 PM | Pause | pause');
 // nobody can pause, stop or go on with a timer that is not there, or that was stopped an hour ago
 for(const k of ['none','used'])is([...pause,...stop,...go,...left,'reset the timer','extend the timer'],k,'No timer is running. |  |  | ');
 is(['im done focusing','done with the timer','finish the session'],'run','15 min left | Until 4:25 PM | Finish | finish');is(['reset the timer'],'run','Timer | 15 min → 25 min | Reset | reset');
 assert.equal(said('how long is my break',t.rest).title,'3 min left');assert.deepEqual(said('pause it',t.none).a.follow,['focus 25 min']);
 // "how much is left" without a word about time is the work, timer or not
 for(const line of ['how much is left','how much do i have left'])for(const k of ['none','run'])assert.equal(said(line,t[k]).title,'Where you stand',k+': '+line);
});

test('more time, less time, another length and a new session while one is there',()=>{
 const t=timers(),is=(lines,k,want)=>{for(const line of lines)assert.equal(pressed(line,t[k]),want,k+': '+line);};
 for(const k of ['run','paused']){
  is(['add 5 minutes','5 more minutes','give me 5 more min','+5','add 5 min to the timer','more time'],k,'Timer | 15 min → 20 min | Add 5 min | adjust | 5');is(['-5','5 min less','take 5 minutes off'],k,'Timer | 15 min → 10 min | Take off 5 min | adjust | -5');
  is(['make it 30 min','set the timer to 30'],k,'Timer | 15 min → 30 min | Change it | set-remaining | 30');
  for(const line of ['focus 20 min','timer 20','set a timer for 20 min']){assert.equal(pressed(line,t[k]),'Focus 20 min | Instead of the 15 min left | Start | focus | 20',line);assert.equal(said(line,t[k]).a.acts[0].fields.replace,true,line);}
  assert.equal(pressed('10 min break',t[k]),'Break 10 min | Instead of the 15 min left | Start | break | 10');}
 // "take a break" with no length is a pause of what runs
 assert.equal(pressed('take a break',t.run),'15 min left | Until 4:25 PM | Pause | pause');assert.equal(pressed('take a break',t.none),'Break 5 min | Until 4:15 PM | Start | break | 5');is(['take a break','10 min break','break'],'rest','3 min left | Break until 4:13 PM | Pause | pause');
 is(['5 more minutes','add 5 minutes'],'used','Focus 5 min | Until 4:15 PM | Start | focus | 5');assert.equal(said('focus 20 min',t.used).a.acts[0].fields.replace,undefined);
});

test('a timer that runs changes nothing in the answer to anything else',()=>{
 const t=timers(),same=v=>[v.act,v.ids.join(),v.title,v.a.summary||'',JSON.stringify(v.fields)].join('|');
 for(const line of ['physics grade','too bright','whats due tomorrow','bio hw','break up the lab report','what did i get on the dbq','tell maya heads up','am i missing anything','open planner','whats on my lsit','themes','when is the essay due','note bring calculator'])for(const k of ['run','paused','used'])assert.equal(same(said(line,t[k])),same(said(line,t.none)),k+': '+line);
});

test('a Canvas without any such paper says so and offers to have a guide made; what is allowed, and all the files of a class, are other questions',()=>{
 const s=student('a'),bare={...s,files:[],pages:[],materials:[],links:[],modules:[]},chips=(line,world)=>(said(line,world).a?.follow||[]).map(v=>typeof v==='string'?v:v.line);
 for(const [line,title] of [['study guide','No study guide that I can see'],['slides','No slides that I can see'],['cheat sheet','No cheat sheet that I can see'],['handout','No handout that I can see'],['study guide for the test','No study guide that I can see']]){
  const got=said(line,bare);assert.equal(got.title,title,line);assert.equal(got.act,'navigate',line);assert.equal(got.fields.tab,'materials',line);}
 assert.deepEqual(chips('study guide',bare),['make a study guide']);assert.deepEqual(chips('slides',bare),[],'slides are the teacher’s');
 assert.match(chips('bio study guide',s)[0]||'',/^make a study guide for /);assert.deepEqual(chips('study guide',{...bare,ai:false}),[],'only where AI help is on');
 assert.equal(said('wheres the study guide',bare).title,'No study guide that I can see');assert.equal(said('new deal slides',s).title,'No new deal slides that I can see');assert.equal(said('help me find the bio slides',s).act,'find');
 for(const line of ['can i use notes on the bio test','are we allowed slides','can we use a cheat sheet','biz handout help','help me with the study guide'])assert.doesNotMatch(said(line,s).title||'',/^No .* that I can see/,line);
 assert.equal(said('every bio pdf',s).fields.tab,'save-files');
});

test('a chip carries its whole line: every one that a card offers is understood when it is pressed, alone',()=>{
 const s=student('a'),line=v=>typeof v==='string'?v:v.line,label=v=>typeof v==='string'?v:v.label||v.line;
 const chips=(ask,world=s)=>(said(ask,world).a?.follow||[]);
 assert.deepEqual(chips('plan tonight').map(v=>[label(v),line(v)]),[['only 1 hour','plan tonight for 1 hour'],['plan tomorrow','plan tomorrow'],['only Bio','plan Bio tonight']]);
 assert.deepEqual(chips('plan saturday').map(line),['plan saturday for 1 hour','plan tomorrow','plan Studio Art saturday']);
 assert.deepEqual(chips('plan tonight for 1 hour').map(line),['plan tomorrow'],'an hour is not offered again');
 for(const world of [s,{...s,ai:false},{...s,files:[],pages:[],links:[],modules:[]}])for(const ask of ['plan tonight','plan tomorrow','plan saturday','plan monday','plan catch up','bio study guide','study guide','biology notes','what should i do','whats due tomorrow','bio grade','what can you do','asdfgh'])for(const v of chips(ask,world)){
  const got=said(line(v),world);assert.notEqual(got.kind,'unknown',ask+' > '+label(v));assert.doesNotMatch(got.message,/can.t write or explain/,ask+' > '+label(v));}
});

test('a plan of a set length keeps the class or the work it names',()=>{
 const s=student('a'),plan=line=>{const v=said(line,s);assert.equal(v.act,'plan',line);return [...new Set((v.a.rows||[]).filter(r=>r.type==='work').map(r=>r.itemId))];},of=id=>String([...s.assignments,...s.workItems].find(v=>String(v.id)===id).courseId);
 for(const [course,...lines] of [['301','plan bio 30 min','plan bio for 30 min tonight','plan 30 min of bio','plan bio 1 hour saturday','plan bio 2 hrs tomorrow','plan bio for half an hour','schedule bio 30 min'],['305','plan an hour of spanish','plan spanish tonight 45 minutes'],['303','plan English 10 monday','plan English 10 tonight','plan english 10 for 1 hour','plan english 10 30 min']])for(const line of lines){const ids=plan(line);assert.ok(ids.length,line);for(const id of ids)assert.equal(of(id),course,line+' plans '+id);}
 for(const [id,...lines] of [['b3','plan bio test 30 min'],['e2','plan essay 1 hour','plan the essay for 1 hour','schedule 1 hour for the essay','plan the essay tomorrow for 1 hour'],['r1','plan the sketch 30 min'],['a2','plan 45 min for quiz 7a tonight'],['b2','plan the lab report 45 min'],['h2','plan the dbq 20 min']])for(const line of lines)assert.deepEqual(plan(line),[id],line);
 // nothing named: whatever comes first, as before
 for(const line of ['plan 2 hours','plan 1 hour tonight','plan homework for 1 hour'])assert.equal(plan(line)[0],'b1',line);
 assert.equal(said('plan the essay tomorrow',s).act,'move');
});

test('slides, a poster or a mind map to be made never open the student\u2019s own Oral Presentation',()=>{
 const s=student('a'),bare={...s,files:[],pages:[],materials:[],links:[],modules:[]};
 for(const world of [s,bare])for(const line of ['make a poster','make a mind map','make a powerpoint','make slides','make posters','make me some slides pls','make a presentation','make a powerpoint about ww2']){const v=said(line,world),h=v.c.next?.fields?.handoff;assert.equal(v.act,'ai',line);assert.equal(h.mode,'ask',line);assert.equal(h.wishes,line);assert.deepEqual(h.contextIds,[],line);}
 // with material of the student's it is made from that
 assert.deepEqual(said('make a mind map for the bio test',bare).c.next.fields.handoff.contextIds,['b3']);assert.equal(said('make a mind map for the bio test',s).c.next.fields.handoff.wishes,'make a mind map for the bio test');
 for(const line of ['make a poster','make slides','make a mind map for the bio test','make a powerpoint about ww2']){const v=said(line,{...bare,ai:false});assert.equal(v.act,'none',line);assert.match(v.message,/can.t write or explain/,line);}
});

test('a theme by any name, in any wording: none is guessed, and its small words stay',()=>{
 const s=student('a'),none=line=>{const v=said(line,s);return [v.title,v.a.summary];};
 for(const line of ['put on the dragon theme','use the dragon theme','turn on the dragon theme','change the theme to dragon','set theme to dragon','switch to the dragon theme','wear the dragon theme'])assert.deepEqual(none(line),['Scenes','No Dragon theme yet'],line);
 for(const [line,name] of [['game of thrones theme','Game of Thrones'],['attack on titan theme','Attack on Titan'],['lord of the rings theme','Lord of the Rings'],['harry potter and the goblet of fire theme','Harry Potter and the Goblet of Fire'],['put on the harry potter theme','Harry Potter']])assert.deepEqual(none(line),['Scenes','No '+name+' theme yet'],line);
 // one the student has added from the Market is never said to be missing
 assert.doesNotMatch(String(said('use the dragon theme',{...s,catalogue:[{id:'dragon',name:'Dragon',kind:'theme'}]}).a.summary),/^No /);
 for(const [line,value] of [['change the theme to dark','dark'],['set theme to light','light'],['use the dark theme','dark']])assert.deepEqual(said(line,s).fields,{key:'theme',value},line);
 for(const line of ['focus room theme','planner theme','rings theme','review deck theme'])assert.notEqual(said(line,s).title,'Scenes',line);
 // after talk about a piece of work it is still a theme
 for(const ai of [true,false])for(const line of ['dragon theme','cute theme','best theme','make posters'].slice(0,ai?4:3))assert.equal(engine.evaluate(line,{...s,ai},{courseId:'302',itemId:'a1'}).message,line==='make posters'?'Your AI can help. You’ll see what it gets first.':'Make it yours.',line+' after talk about a piece of work, AI help '+(ai?'on':'off'));
});

test('the switch of AI help is named whole, and an id is never swapped inside a word',()=>{
 const s=student('a');for(const [line,on] of [['turn on ai help',true],['enable ai help',true],['turn off ai help',false],['disable ai help',false],['turn on ai',true]])assert.deepEqual([said(line,s).act,said(line,s).fields],['feature',{id:'ai',on}],line);
 // (the page has the list of features, and the switch is named as that list names it; the id "ai" stands inside other words too)
 const had=globalThis.ReserveFeatures;globalThis.ReserveFeatures={catalogue:[{id:'ai',name:'AI help'}]};
 try{for(const [line,title] of [['turn on ai','Enable AI help'],['turn off ai','Disable AI help'],['enable ai help','Turn on AI help']])assert.equal(said(line,s).title,title,line);}
 finally{if(had===undefined)delete globalThis.ReserveFeatures;else globalThis.ReserveFeatures=had;}
});
