'use strict';
// "Light mode in the morning" is said back light first; "lights off" is the page in the dark, now or from an hour. Ordinary lines
// with "light" or "off" in them stay with whoever had them.
const {test}=require('node:test'),assert=require('node:assert/strict'),{world}=require('../scripts/biscuit-46-eval.cjs');
const Engine=require('../extension/biscuit-engine.js'),Answer=require('../extension/biscuit-answer.js'),engine=Engine.create();
const ask=line=>{const s=world(),c=engine.evaluate(line,s,{});return {c,f:c.next.fields,a:Answer.build(c,s,{},{line})};},plain=v=>JSON.parse(JSON.stringify(v));
test('light by day: the same hours, light named first, on the card too',()=>{
 for(const line of ['light mode in the morning','light in the day','light during the day','light theme in the morning','lights on at 7','light after 7am']){const {c,f,a}=ask(line);
  assert.deepEqual(plain(f),{key:'darkHours',value:{mode:'clock',from:'19:00',to:'07:00'}},line);assert.equal(c.message,'Light from 7 AM, dark from 7 PM.',line);assert.equal(a.title,'Light',line);assert.equal(a.rows[0].to,'7 AM – 7 PM, then dark',line);}
});
test('lights off at an hour is dark from that hour; without one it is dark now',()=>{
 for(const [line,from,said] of [['lights off at 10','22:00','10 PM'],['lights out at 11','23:00','11 PM'],['turn the lights off at 10pm','22:00','10 PM'],['turn off the lights at 9:30pm','21:30','9:30 PM'],['dark after 9','21:00','9 PM']]){const {c,f,a}=ask(line);assert.deepEqual(plain(f),{key:'darkHours',value:{mode:'clock',from,to:'07:00'}},line);assert.equal(c.message,'Dark from '+said+' to 7 AM.',line);assert.equal(a.title,'Dark',line);}
 for(const line of ['lights off','lights out','turn off the lights','kill the lights','Lights off please'])assert.deepEqual(plain(ask(line).f),{key:'theme',value:'dark'},line);
 for(const line of ['lights on','turn the lights on','lights back on','light mode','light mode at night','lights on at night'])assert.deepEqual(plain(ask(line).f),{key:'theme',value:'light'},line);
});
test('an ordinary "light" or "off" keeps its old owner',()=>{
 for(const [line,want] of [['quick open off',{key:'quickOpen',value:'off'}],['greeting off',{key:'greeting',value:'off'}],['timer off',{action:'hide',key:'timer'}],['turn off light mode',{key:'theme',value:'dark'}],['dark mode',{key:'theme',value:'dark'}],['dark mode off',{key:'theme',value:'light'}],['too light',null],['day off tomorrow',null],['light reading in the morning',null],['traffic lights lab',null],['speed of light quiz',null],['light homework tonight',null],['turn off notifications at 10',null],['timer off at 10',null],['is the lab off monday',null],['highlight the morning ones',null]]){
  const {f,c}=ask(line);if(want)assert.deepEqual(plain(f),want,line);else {assert.notEqual(f.key,'darkHours',line+' '+c.message);assert.doesNotMatch(String(c.understanding?.reason),/mind:lights/,line);}}
 const S=world(),lab={...S.assignments[0],id:'z1',title:'Lights Out Reading Log',name:'Lights Out Reading Log'},s={...S,assignments:[...S.assignments,lab],workItems:[...S.workItems,lab]};
 assert.equal(engine.evaluate('open lights out reading log',s,{}).next.fields.itemId,'z1');assert.equal(engine.evaluate('lights out reading log',s,{}).next.fields.itemId,'z1','a title is a title');
});
