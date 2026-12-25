'use strict';
// Where Biscuit says a setting is, when Make it yours opens as the studio: every drawer, tab and title it names must stand there, and
// with the panel (a smaller window) its words stay the panel's.
const {test}=require('node:test'),assert=require('node:assert/strict');
const Replies=require('../extension/biscuit-replies.js'),Bench=require('../extension/studio-bench.js'),Inventory=require('../scripts/biscuit-control-inventory.cjs');
const Eval=require('../scripts/biscuit-42-eval.cjs'),W=require('./biscuit-42/world.cjs');
const drawer=name=>Bench.DRAWERS.find(d=>d.name===name);
function titles(set){const out=new Set();for(const t of set.things){for(const v of [t.title,t.name])if(v)out.add(v);for(const key of ['rows','cells','items']){const rows=t[key];if(Array.isArray(rows))for(const row of rows)if(Array.isArray(row)){out.add(row[0]);out.add(row[1]);}}}return out;}

test('every way into the studio names a drawer, a tab and a title that stand there',()=>{
 for(const [leaf,[name,tab,title]] of Object.entries(Replies.WAYS)){
  const d=drawer(name);assert.ok(d,leaf+': no drawer '+name);if(!tab)continue;
  const set=d.sets.find(s=>s.name===tab);assert.ok(set,leaf+': '+name+' has no tab '+tab);
  if(title)assert.ok(titles(set).has(title),leaf+': '+name+' > '+tab+' has no '+title+' ('+[...titles(set)].join(', ')+')');
 }
 for(const [tab,name] of Object.entries(Replies.DRAWER))assert.ok(drawer(name),tab);
});

test('every place in the control list, said for the studio, opens a drawer that is there',()=>{
 const seen=new Set(),paths=[],walk=v=>{if(!v||typeof v!=='object'||seen.has(v))return;seen.add(v);if(Array.isArray(v)){if(v[0]==='Make it yours'&&typeof v[1]==='string')paths.push(v);v.forEach(walk);return;}Object.values(v).forEach(walk);};
 walk(Inventory.extract());assert.ok(paths.length>100);
 for(const p of paths){const way=Replies.studioPath(p);assert.ok(drawer(way[1]),p.join(' > ')+' -> '+way.join(' > '));}
});

test('asked where a setting is, Biscuit says the studio\'s words in a large window and the panel\'s in a small one',()=>{
 const mods=Eval.load(),engine=mods.Engine.create(),small=W.world(),large=W.world({extra:{studio:true}});
 for(const [line,panel,studio] of [
  ['sync my canvas calendar to my phone','Open Make it yours > Settings > Calendar feed.','Open Make it yours > Home > Deadlines > Calendar feed.'],
  ['export my calendar','Open Make it yours > Settings > Export calendar.','Open Make it yours > Home > Deadlines > Export calendar.'],
  ['change biscuits coat','Open Make it yours > Companion > Coat.','Open Make it yours > Biscuit > Looks.'],
  ['rename a course','Open Make it yours > Courses > Course list.','Open Make it yours > Courses.']]){
  assert.equal(Eval.run(line,mods,engine,small).card.message,panel);
  const {card,answer}=Eval.run(line,mods,engine,large);assert.equal(card.message,studio);
  if(answer?.path)assert.ok(drawer(answer.path[1]),answer.path.join(' > '));
 }
});

test('only the way is said anew: the sentence around it stays',()=>{
 const say=Replies.studioWords;
 assert.equal(say('Open Make it yours > Companion > Name and enter the name (up to 24 characters).'),'Open Make it yours > Biscuit > Name and enter the name (up to 24 characters).');
 assert.equal(say('Choose Light or Dark in Make it yours > Look > Light or dark. System is a legacy saved value.'),'Choose Light or Dark in Make it yours > Look > Colors > Dark. System is a legacy saved value.');
 assert.equal(say('Stand is required. Open Make it yours > Companion > Poses to review the poses.'),'Stand is required. Open Make it yours > Features > Backups > The full list… to review the poses.');
 assert.equal(say('Open Make it yours > Courses > Customize course > Banner.'),'Open Make it yours > Courses > Artwork.');
 assert.equal(say('Review deck is off. Turn it on in Make it yours, under Settings.'),'Review deck is off. Turn it on in Make it yours, under Features.');
 assert.equal(say('Open Make it yours > Settings > Grade impact.'),'Open Make it yours > Features > Grade impact.');
 assert.equal(say('Open Workspace > Grades > Feedback.'),'Open Workspace > Grades > Feedback.');
});

test('the studio is only named where it opens: a window large enough, and not after it failed to come',()=>{
 const had=globalThis.ReserveFirstRun;try{
  delete globalThis.ReserveFirstRun;assert.equal(Replies.studioOpens(),false);
  for(const [settings,want] of [[{fits:()=>true},true],[{fits:()=>false},false],[{fits:()=>true,broken:true},false],[{fits:()=>true,off:true},false]]){globalThis.ReserveFirstRun={settings};assert.equal(Replies.studioOpens(),want);}
 }finally{if(had===undefined)delete globalThis.ReserveFirstRun;else globalThis.ReserveFirstRun=had;}
});

test('an everyday word is never heard as a misspelt course, and a misspelt course still is one',()=>{
 const names=['AP Ethics','French 2','Creative Writing','Reading Seminar','World History','Physics','Spanish','Earth Science','AP Biology','Statistics'];
 const courses=names.map((name,i)=>({id:String(i+1),name})),mind=require('../extension/biscuit-mind.js'),of=line=>mind.courseOfLine(line,{courses})?.name||'';
 for(const line of ['what do i do this week','plan this','is this late','waiting for this','what is pending','story of my life','my physical is on friday','since when'])assert.equal(of(line),'',line);
 for(const [line,name] of [['etics hw','AP Ethics'],['ehtics','AP Ethics'],['hstory hw','World History'],['hisotry','World History'],['hstry','World History'],['spnsh','Spanish'],['spansh quiz','Spanish'],['phsyics lab','Physics'],['biolgy','AP Biology'],['statistcs','Statistics']])assert.equal(of(line),name,line);
});
