'use strict';
// What he says is said to a tired student: short, plain, and in none of the workspace's own terms ("No matching lab is loaded for
// that course", "Choose a valid command value"). The rules keep their own sentences; biscuit-replies.js `plain` is the last step.
const {test}=require('node:test'),assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const V=require('../scripts/biscuit-46-eval.cjs'),Replies=require('../extension/biscuit-replies.js'),Answer=require('../extension/biscuit-answer.js');
const mods=V.load(),engine=mods.Engine.create(),S=V.world(),say=(line,s=S)=>engine.evaluate(line,s,{}),card=(line,s=S)=>Answer.build(say(line,s),s,{},{line});
const TERMS=/\b(?:is|are) loaded\b|\bloaded (?:item|course|work|assignment|source|unfinished|study)|\bvalid\b|unambiguous|\bName (?:the|its|a) |preferences are|settings are unchanged|Say it as|cannot safely|proven|local sources|selected material|Review what is sent|required Home panel|\bstable\b|salt\b|\bwill not\b|\bcan not\b|\bcannot\b/;
test('the odd sentences, each as a friend would say it',()=>{
 for(const [line,said] of [
  ['room?','I don’t know that one yet. Try a class name, “hw” or “plan tonight”.'],['join call','I don’t know that one yet. Try a class name, “hw” or “plan tonight”.'],
  ['earth sci announcement','I don’t see an announcement like that.'],['bio disc','I don’t see a discussion in that class.'],['bio lab','Which lab do you mean?'],
  ['density reset','What should I change it to?'],['remind me after school about pe hw','What time? Like “at 4pm”.'],['note','What should I write down? Like “note: bring goggles”.'],
  ['asgn details widget on','Assignment details always stays on Home. You can move it with Size and place.'],['set accent oecan','Accent can be clay, forest, indigo, rose, ocean or amber.'],
  ['do my hw','I can’t do it for you, but I can help you get it done.'],['write my essay for me','I can’t do it for you, but I can help you get it done.'],['hi','Hi. What can I do for you?'],['are you a horse','I’m Biscuit. I help you keep up with school.'],
  ['raise my grade','I can’t change grades, only your teacher can. Grade impact shows what a score would do.'],['lol ok','I’m here if you need me.'],['im hungry','Something with protein. I’d have an apple.']
 ])assert.equal(say(line).message,said,line);
});
test('over every practice line and a plain handful more: no term of the workspace, and nothing longer than a breath',()=>{
 const lines=['open','practice','fresh','fourth'].flatMap(n=>{const d=JSON.parse(fs.readFileSync(path.join(__dirname,'biscuit-46',n+'.json'),'utf8'));return [...(d.lines||[]),...(d.not||[])].map(v=>v.line);});
 lines.push('hey','thanks','bored','im tired','im stressed','tell me a joke','good night','who made you','what is this','fix it','the thing','change it','set it','remind me','add','move it','delete it','plan','plan 26 to 40','focus','bookmark','undo','show my notes','open the lab','bio syllabus','art quiz','latin quiz','my gpa','play a game','weather','is it raining','wake me at 7','no','idk','ugh','why','which one first','can you help me','i failed my test','i forgot my homework','do it for me','give me the answer','turn it in for me','stop','quiet','bedtime','banner','greeting back to how it was');
 let n=0;for(const line of lines){const c=say(line),m=String(c.message||'');n++;assert.doesNotMatch(m,TERMS,line+' » '+m);if(['none','chat'].includes(c.action)&&!c.ui&&!/^\d+ things due/.test(m))assert.ok(m.length<=170,line+' » '+m.length+' letters: '+m);}
 assert.ok(n>450,String(n));
});
test('a name in a title is never touched: only his own sentences are',()=>{
 for(const t of ['No matching socks.','Valid Arguments Worksheet.','Which course?','Loaded Words Essay is due Friday.','Open grades.','',null,undefined,42])assert.equal(Replies.plainText(t),t);
 const r={action:'none',message:'Which course?'};assert.equal(Replies.plain(r),r,'the same object when nothing changes');assert.equal(Replies.plain(null),null);
});
test('the card still knows what kind of answer it is, and shows the choices when there are some',()=>{
 assert.equal(card('room?').kind,'unknown');assert.equal(card('bio disc').kind,'none');assert.equal(card('bio lab').kind,'choose');
 const a=card('set accent oecan');assert.equal(a.kind,'chat');assert.match(a.title,/^Accent can be /);
 const hidden={...S,showGrades:false,settings:{...S.settings,showGrades:false}},g=card('whats my bio grade',hidden);assert.equal(g.kind,'blocked');assert.equal(g.acts[0].label,'Show grades');
 assert.match(card('bedtime 10:30').summary||card('bedtime 10:30').rows[0].to,/10:30 pm/i,'a time is said as a clock says it');
});
test('two asks in one line: each is said plainly, and so is each step',()=>{
 const r=Replies.plain({action:'none',message:'x',requests:[{message:'No matching lab is loaded for that course.'},{message:'Open grades.'}],next:{action:'batch',fields:{steps:[{message:'No matching lab is loaded for that course.'},{message:'Open grades.'}]}}});
 assert.equal(r.message,'I don’t see a lab in that class. Open grades.');assert.equal(r.next.fields.steps[0].message,'I don’t see a lab in that class.');
});
test('a feature other things need: said plainly, by the name this build has',()=>{
 for(const line of ['turn off the planner feature','disable planner feature']){
  const m=say(line).message;assert.equal(m,'Other things need Planner & home widgets. You can still turn it off in Make it yours, under Settings.',line);
 }
});
test('a moment is said in words, on the card before the press and on the one after it',()=>{
 const View=require('../extension/biscuit-view.js');
 for(const [line,to] of [['remind me at 4pm to study','Tomorrow, 4:00 PM'],['dont let me forget my cleats tmrw','Tomorrow, 9:00 AM'],['mute reminders for 30 minutes','4:40 PM']]){
  const before=card(line),after=Answer.result(before.source?.action,{},{ok:true,message:'Done.'},S,before);
  assert.equal(before.rows[0].to,to,line);for(const c of [before,after])assert.doesNotMatch(View.render(c,{}).replace(/<[^>]*>/g,' '),/\d{6}|undefined|NaN/,line);
 }
 const set=card('remind me at 4pm to study');assert.match(View.render(Answer.result('reminder',{},{ok:true,message:'Reminder set.'},S,set),{}).replace(/<[^>]*>/g,' '),/Reminder set\.\s+study\s+Tomorrow, 4:00 PM/);
});
test('what a press answers with is said by him: no sentence of the widgets keeps the terms of the code',()=>{
 const INSIDE=/\b(?:local(?:ly)?|loaded|selected|existing|valid|unambiguous|receipt|workspace|operation|delivery|linked|personal task|IDs?|proven|stored?|command|timestamps?|whole milliseconds)\b/;
 const source=fs.readFileSync(path.join(__dirname,'../extension/widgets.js'),'utf8'),left=[];let n=0;
 for(const m of source.matchAll(/(?:clarify\(|message:)([^;]{0,600})/g))for(const q of m[1].matchAll(/'((?:[^'\\\n]|\\.){6,220})'/g)){
  const said=q[1].replace(/\\u([0-9a-f]{4})/gi,(_,h)=>String.fromCharCode(parseInt(h,16)));if(!/^[A-Z]/.test(said)||!/ .*[.?]$/.test(said))continue;
  n++;if(INSIDE.test(Replies.plainText(said)))left.push(said);
 }
 assert.ok(n>150,String(n));assert.deepEqual(left,[]);
 for(const [from,to] of [['Created the local reminder.','Reminder set.'],['Deleted the selected local reminder.','Reminder deleted.'],['Bookmarked the selected item locally.','Bookmarked.'],
  ['Removed the local plan for Problem Set 7.3.','Took Problem Set 7.3 off your plan.'],['Choose a valid value for theme.','What should I change it to?']])assert.equal(Replies.plainText(from),to);
});
