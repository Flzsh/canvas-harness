'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),{fixture}=require('./pony-fixture.cjs'),B=require('../extension/pony-brain.js'),A=require('../extension/pony-ask.js');
// The little flag means something is due within three hours, or a day has three things due and more. Pressed, the pony
// says which, first and alone, even when its own offers are used up for the day.
const NOW=Date.parse('2026-10-19T16:00:00Z'),plan={id:'plan-evening',kind:'plan',label:'Want a plan for the time before bed?',action:'plan',data:{local:true},fields:{local:true},items:[],next:{action:'plan',fields:{local:true}},score:80};
const open=({assignments,offer=null,pet={},lines=[],actions={}}={})=>{const f=fixture({actions,brain:B,ask:A,engine:{create:()=>({offer:()=>offer,preview:line=>{lines.push(line);return null;}})},info:()=>({timeZone:'America/New_York',assignments}),initialPet:{nudges:'helpful',brain:B.cleanLearning(),skills:B.cleanSkills(),...pet}});f.node.emit('click');return f;};
const rows=f=>[...(f.bubble?.html||'').matchAll(/data-pet-suggestion="([^"]*)">([^<]*)</g)].map(m=>[m[1],m[2]]);
const soon=[{id:'7',courseId:'3',title:'Essay draft',dueAt:'2026-10-19T17:30:00Z'}],full=[1,2,3,4].map(i=>({id:'c'+i,courseId:'3',title:'Part '+i,dueAt:'2026-10-22T18:00:00Z'}));
test('something due soon: the flag is that work, by name and time, before any other offer',()=>{
 const f=open({assignments:soon,offer:plan});assert.deepEqual(rows(f),[['flag-due-7','Essay draft is due at 1:30 PM']]);f.controller.destroy();});
test('a full day: the flag is that day and how many, and the row lists them',()=>{
 const f=open({assignments:full,offer:plan});assert.deepEqual(rows(f),[['flag-day-2026-10-22','4 things due Thursday']]);f.controller.destroy();
 const g=open({assignments:full.slice(0,3).map(a=>({...a,dueAt:'2026-10-20T18:00:00Z'}))});assert.deepEqual(rows(g),[['flag-day-2026-10-20','3 things due tomorrow']]);g.controller.destroy();});
test('no flag, no such row: the offer stands as before, and with reminders off nothing is said of it',()=>{
 let f=open({assignments:[{id:'9',courseId:'3',title:'Later',dueAt:'2026-10-24T18:00:00Z'}],offer:plan});assert.deepEqual(rows(f),[['plan-evening',plan.label]]);f.controller.destroy();
 f=open({assignments:soon,offer:null,pet:{nudges:'off'}});assert.deepEqual(rows(f),[]);f.controller.destroy();});
test('opening and closing it does not count as waving the offer away',()=>{
 const f=open({assignments:soon});for(let i=0;i<4;i++){f.node.emit('click');f.node.emit('click');}
 const kind=f.pet?.brain?.kinds?.next;assert.ok(f.pet?.brain,'the saved pet is there to read');assert.ok(!kind||!kind.streak&&!kind.ignored,JSON.stringify(kind));f.controller.destroy();});
test('pressed, the row opens the work and the bubble goes, with nothing laid over the page; the opening can still be taken back',async()=>{
 const opened=[];let undone=0;const f=open({assignments:soon,actions:{checkpoint:()=>({}),changed:()=>()=>{undone++;return true;},open:data=>{opened.push({...data});return true;}}});
 const row=f.bubble.children.find(n=>n.dataset.petSuggestion==='flag-due-7');assert.ok(row);f.bubble.emit('click',{target:row});for(let i=0;i<12;i++)await Promise.resolve();
 assert.deepEqual(opened,[{itemId:'7',courseId:'3'}]);assert.equal(f.bubble,undefined);assert.equal(undone,0);f.controller.destroy();});
test('the reason comes from the same rule as the flag',()=>{
 const why=a=>B.evaluate({now:NOW,timeZone:'America/New_York',assignments:a},{}),s=why(soon),d=why(full),n=why([]);
 assert.deepEqual([s.mood,s.why.kind,s.why.id],['alert','due','7']);assert.deepEqual([d.mood,d.why],['alert',{kind:'day',day:'2026-10-22',count:4}]);assert.equal(n.why,null);});
