'use strict';
// His answer carries its size, and so does the switch on it: only a press on the switch makes the card larger or smaller. A press
// on the words, or beside them, leaves it as it is.
const {test}=require('node:test'),assert=require('node:assert/strict'),{world}=require('../scripts/biscuit-46-eval.cjs');
const Engine=require('../extension/biscuit-engine.js'),Answer=require('../extension/biscuit-answer.js'),View=require('../extension/biscuit-view.js'),Mind=require('../extension/biscuit-mind.js'),Controls=require('../extension/biscuit-controls.js');
const {fixture}=require('./pony-fixture.cjs'),B=require('../extension/pony-brain.js'),Parse=require('../extension/biscuit-parse.js'),engine=Engine.create();
// what was pressed, from the innermost part outwards; `closest` answers the way a page does for "tag[attribute]" lists
const camel=k=>k.replace(/^data-/,'').replace(/-([a-z])/g,(_,c)=>c.toUpperCase());
function pressed(...path){
 const nodes=path.map(([tag,attrs={}])=>({tag,attrs,dataset:Object.fromEntries(Object.entries(attrs).filter(([k])=>k.startsWith('data-')).map(([k,v])=>[camel(k),v]))}));
 const fits=(n,sel)=>sel.split(',').some(one=>{const m=/^\s*([a-z]*)\[([a-z-]+)\]\s*$/.exec(one);return !!m&&(!m[1]||m[1]===n.tag)&&m[2] in n.attrs;});
 nodes.forEach((n,i)=>{n.closest=sel=>nodes.slice(i).find(v=>fits(v,sel))||null;});return nodes[0];
}
const size=box=>/<section class="ba"[^>]* data-ba-size="([sl])"/.exec(box.html)?.[1];
test('only the switch changes the size of his answer',async()=>{
 const s=world(),f=fixture({brain:B,parser:Parse,engine:{create:()=>engine},epoch:s.now,info:()=>s,initialPet:{nudges:'off'},globals:{ReserveBiscuitAnswer:Answer,ReserveBiscuitView:View,ReserveBiscuitControls:Controls,ReserveBiscuitMind:Mind}});
 f.node.emit('click');const b=f.bubble,input=b.slots['[data-pet-question]'],box=b.slots['[data-biscuit-answer]'];b.contains=()=>true;
 input.value='what is due this week';b.emit('input',{target:input});f.advance(400);
 assert.match(box.html,/<button type="button" class="ba-size" data-ba-size/,'an answer with a switch');const first=size(box);assert.ok(first);
 const press=async target=>{b.emit('click',{target,preventDefault(){},stopPropagation(){}});for(let i=0;i<20;i++)await Promise.resolve();f.advance(400);};
 const card=['section',{'data-ba-size':first}];
 await press(pressed(['h3'],card));assert.equal(size(box),first,'the title');await press(pressed(card));assert.equal(size(box),first,'the blank part of the card');
 await press(pressed(['path'],['svg'],['button',{'data-ba-size':''}],card));const other=size(box);assert.notEqual(other,first,'the switch');
 await press(pressed(['button',{'data-ba-size':''}],['section',{'data-ba-size':other}]));assert.equal(size(box),first,'and back');
});
