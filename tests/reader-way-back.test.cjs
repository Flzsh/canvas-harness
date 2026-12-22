'use strict';
// An opened assignment whose card stands below the list (a narrow page with the courses in a side list): the page goes down to
// it, and its close circle or Escape leads back to the row, at the place the list was left. A card beside the list moves nothing.
const {test}=require('node:test'),assert=require('node:assert/strict'),{mount,settle}=require('./audit-b1-fixture.cjs');
function home({top,phone=false}={}){
 const events={},keys={},went=[],focused=[],root={innerHeight:900,scrollY:240,scrollTo:o=>{went.push(o.top);root.scrollY=o.top;}};
 const panel={querySelector:()=>null,querySelectorAll:()=>[],getBoundingClientRect:()=>({top}),scrollIntoView(){went.push('card');root.scrollY=1100;}},column={scrollTop:0};
 const parts=new Map([['.rd-reader',panel],['.rd-shell > .rd-workspace',column],['[data-rd-action="preview"][data-id="17"]',{focus(o){focused.push(o?.preventScroll===true);}}]]);
 const element={className:'',dataset:{},style:{setProperty(){},getPropertyValue:()=>''},setAttribute(){},getAttribute:()=>null,removeAttribute(){},getClientRects:()=>[{}],contains:()=>false,addEventListener:(k,v)=>{events[k]=v;},removeEventListener(){},querySelector:s=>parts.get(s)||null,querySelectorAll:()=>[],remove(){},innerHTML:''};
 const f=mount({extra:{document:{createElement:()=>element,addEventListener:(k,v)=>{keys[k]=v;},removeEventListener(){}},matchMedia:q=>({matches:phone&&/max-width: 600px/.test(q)}),
  get innerHeight(){return root.innerHeight;},scrollTo:o=>root.scrollTo(o),scrollY:240}});
 const press=(action,id)=>events.click({detail:1,target:{closest:s=>s==='[data-rd-action]'?{dataset:{rdAction:action,id},getAttribute:()=>null}:null}});
 const escape=tag=>{let held=false;const node={tagName:tag||'DIV',dataset:{},closest:()=>null};keys.keydown({key:'Escape',target:node,composedPath:()=>[node],preventDefault(){held=true;},defaultPrevented:false});return held;};
 return {f,element,went,focused,press,escape};
}
test('an opened assignment below the list: the page goes to it, and its circle leads back to the row',async()=>{
 const h=home({top:1300});await settle();
 h.press('preview','17');await settle();
 assert.deepEqual(h.went,['card']);assert.equal('readerAway' in h.element.dataset,true,'its circle shows');
 h.press('close-preview');await settle();
 assert.deepEqual(h.went,['card',240],'back at the place the list was left');assert.deepEqual(h.focused,[true],'on the row it came from, with no second jump');
 assert.equal('readerAway' in h.element.dataset,false);assert.equal(h.element.dataset.readerOpen,'true','the row stays the chosen one');
 h.press('preview','17');await settle();assert.deepEqual(h.went,['card',240,'card'],'the same row opens it again');
 h.f.view.destroy();
});
test('Escape leads back too, but never out of a field',async()=>{
 const h=home({top:1300});await settle();h.press('preview','17');await settle();
 h.escape('INPUT');assert.deepEqual(h.went,['card'],'a field keeps its own Escape');
 assert.equal(h.escape(),true);assert.deepEqual(h.went,['card',240]);
 h.f.view.destroy();
});
test('a card beside the list moves nothing and shows no circle',async()=>{
 const h=home({top:180});await settle();h.press('preview','17');await settle();
 assert.deepEqual(h.went,[]);assert.equal('readerAway' in h.element.dataset,false);
 h.f.view.destroy();
});
