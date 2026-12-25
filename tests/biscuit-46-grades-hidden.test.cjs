'use strict';
// A question about grades while they are hidden: "Show grades", and pressing it goes on to what was asked, with Undo beside it.
const {test}=require('node:test'),assert=require('node:assert/strict'),{world}=require('../scripts/biscuit-46-eval.cjs');
const Engine=require('../extension/biscuit-engine.js'),Answer=require('../extension/biscuit-answer.js'),View=require('../extension/biscuit-view.js'),Controls=require('../extension/biscuit-controls.js'),engine=Engine.create();
const hidden=(on=false)=>{const s=world();return {...s,showGrades:on,settings:{...s.settings,showGrades:on}};};
const ask=(line,s)=>{const c=Controls.featureControl?.(line,s)||engine.evaluate(line,s,{});return {c,a:Answer.build(c,s,{},{line})};};
const SWAY=['what would change my bio grade','what could raise my bio grade','whats dragging my bio grade down','how do i raise my bio grade','how can i bring up my bio grade','how do i get my bio grade up','what would hurt my bio grade'];
test('what moves a grade is Grade impact, on the course named',()=>{
 for(const line of SWAY){const {c}=ask(line,hidden(true));assert.deepEqual([c.next.action,c.next.fields],['navigate',{tab:'impact',courseId:'301'}],line);}
 assert.deepEqual(ask('what would change my grade',hidden(true)).c.next.fields,{tab:'impact'});
 for(const line of ['how do i see my grades','can you change my grade','how do i change my grade display','what would change my mind','my bio grade','what changed in my grades','why did my bio grade change'])assert.notEqual(ask(line,hidden(true)).c.next.fields?.tab,'impact',line);
});
test('with grades hidden each of them asks for Show grades, and nothing of a grade is said',()=>{
 for(const line of [...SWAY,'my bio grade','grade impact','what do i need on the final']){const {c,a}=ask(line,hidden());assert.equal(a.kind,'blocked',line);assert.equal(a.title,'Grades are hidden',line);assert.deepEqual(a.acts.map(x=>[x.label,x.intent,x.fields]),[['Show grades','setting',{key:'showGrades',value:true}]],line);assert.doesNotMatch(JSON.stringify([c.message,a.rows]),/\d\d(?:\.\d)?%|88/,line);}
});
test('only Show grades, pressed on such an answer, asks the line again',()=>{
 const {a}=ask(SWAY[0],hidden()),on={key:'showGrades',value:true};assert.equal(Answer.again(a,'setting',on),SWAY[0]);
 assert.equal(Answer.again(a,'setting',{key:'showGrades',value:false}),'');assert.equal(Answer.again(a,'setting',{key:'theme',value:true}),'');assert.equal(Answer.again(a,'navigate',on),'');assert.equal(Answer.again(null,'setting',on),'');assert.equal(Answer.again(ask('hw',hidden()).a,'setting',on),'');
});
test('in the bubble: Show grades is saved, then the answer that was asked for, with Undo',async t=>{
 const {fixture}=require('./pony-fixture.cjs'),B=require('../extension/pony-brain.js'),Parse=require('../extension/biscuit-parse.js');
 for(const [line,see] of [[SWAY[0],/Grade impact/],['my bio grade',/88\.6/]]){let s=hidden();const saved=[];
  const f=fixture({brain:B,parser:Parse,engine:{create:()=>engine},epoch:s.now,info:()=>s,globals:{ReserveBiscuitAnswer:Answer,ReserveBiscuitView:View,ReserveBiscuitControls:Controls},actions:{setting:async v=>{saved.push(v.value);s=hidden(v.value);return {ok:true,message:'Grades show.',undo:async()=>{s=hidden();saved.push('undo');return true;}};}}});t.after(()=>f.controller.destroy());
  const slot=sel=>f.bubble.slots[sel],type=v=>{const input=slot('[data-pet-question]');input.value=v;f.bubble.emit('input',{target:input});f.advance(400);};
  f.node.emit('click');type(line);assert.match(slot('[data-biscuit-answer]').html,/Grades are hidden/,line);f.bubble.contains=()=>true;
  f.bubble.emit('click',{target:{dataset:{baAct:'show-grades'},closest(sel){return sel.includes('data-ba-act')?this:null;}},preventDefault(){},stopPropagation(){}});for(let i=0;i<60;i++)await Promise.resolve();f.advance(400);
  assert.deepEqual(saved,[true],line);assert.equal(slot('[data-pet-question]').value,line);const html=slot('[data-biscuit-answer]').html||'';assert.match(html,see,line);assert.match(html,/data-ba-undo/,line);
 }
});
