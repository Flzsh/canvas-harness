'use strict';
// A press keeps its button (dashboard.js pressGuard): controls that lift under the pointer or shrink while held lost a press
// let go at their edge, since the browser gives that click to what lies around both.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const SRC=fs.readFileSync(path.join(__dirname,'../extension/dashboard.js'),'utf8').replace(/\r\n/g,'\n');
const a=SRC.indexOf("  const PRESSABLE='"),z=SRC.indexOf('\n  }\n',SRC.indexOf('function pressGuard('))+5;
const pressGuard=vm.runInNewContext(SRC.slice(a,z)+'\n;pressGuard',{Date});
function setup({disabled=false,off=false}={}){
 const log=[];
 const node=(name,kids=[])=>({name,kids,isConnected:true,contains(x){return x===this||this.kids.some(k=>k.contains(x));}});
 const icon=node('icon'),button=node('button',[icon]),other=node('other'),row=node('row',[button,other]),scope=node('scope',[row]);
 button.disabled=disabled;button.getAttribute=k=>k==='aria-disabled'&&off?'true':null;button.getBoundingClientRect=()=>({left:100,right:180,top:40,bottom:70});button.click=()=>log.push('click');
 for(const n of [button,icon])n.closest=()=>button;for(const n of [row,scope,other])n.closest=()=>null;
 const ev=(target,x=100.5,y=69.6,extra={})=>{const e={button:0,detail:1,clientX:x,clientY:y,composedPath:()=>[target],stopped:false,stopImmediatePropagation(){this.stopped=true;},preventDefault(){this.defaultPrevented=true;},...extra};return e;};
 return {g:pressGuard(scope),log,icon,button,other,row,scope,ev};
}
test('let go at the edge the button moved away from: the click is the button\'s, once',()=>{
 const t=setup();t.g.down(t.ev(t.icon));const e=t.ev(t.row);assert.equal(t.g.click(e),true);assert.deepEqual(t.log,['click']);assert.equal(e.stopped,true);
 assert.equal(t.g.click(t.ev(t.row)),false);assert.deepEqual(t.log,['click'],'a second click without a press is nobody\'s');
});
test('an ordinary press is left alone',()=>{
 const t=setup();t.g.down(t.ev(t.icon));const e=t.ev(t.button);assert.equal(t.g.click(e),false);assert.equal(e.stopped,false);assert.deepEqual(t.log,[]);
});
test('let go elsewhere, on another control, with a modifier key or from the keyboard: as before',()=>{
 for(const make of [t=>t.ev(t.row,300,69),t=>t.ev(t.other),t=>t.ev(t.row,100.5,69.6,{ctrlKey:true}),t=>t.ev(t.row,100.5,69.6,{detail:0}),t=>t.ev(t.row,100.5,69.6,{defaultPrevented:true})]){
  const t=setup();t.g.down(t.ev(t.icon));assert.equal(t.g.click(make(t)),false);assert.deepEqual(t.log,[]);
 }
 const t=setup();t.g.down(t.ev(t.icon,120,50,{shiftKey:true}));assert.equal(t.g.click(t.ev(t.row)),false);
 const r=setup();r.g.down(r.ev(r.icon,120,50,{button:2}));assert.equal(r.g.click(r.ev(r.row)),false);
});
test('a control that is off, or gone from the page, gets nothing',()=>{
 for(const o of [{disabled:true},{off:true}]){const t=setup(o);t.g.down(t.ev(t.icon));assert.equal(t.g.click(t.ev(t.row)),false);assert.deepEqual(t.log,[]);}
 const t=setup();t.g.down(t.ev(t.icon));t.button.isConnected=false;assert.equal(t.g.click(t.ev(t.row)),false);assert.deepEqual(t.log,[]);
});
test('a slow page: the time the button was held counts, not the time the page took to hear of it',()=>{
 let clock=1000;const slow=vm.runInNewContext(SRC.slice(a,z)+'\n;pressGuard',{Date:{now:()=>clock}});
 const t=setup(),g=slow(t.scope);g.down(t.ev(t.icon,100.5,69.6,{timeStamp:5000}));clock=4300;assert.equal(g.click(t.ev(t.row,100.5,69.6,{timeStamp:5120})),true);assert.deepEqual(t.log,['click']);
 const l=setup(),h=slow(l.scope);h.down(l.ev(l.icon,100.5,69.6,{timeStamp:5000}));assert.equal(h.click(l.ev(l.row,100.5,69.6,{timeStamp:7100})),false,'held for more than two seconds: as before');
});
test('the dashboard asks it at every press, before its own click work',()=>{
 assert.match(SRC,/const onPointerdown=event=>\{guard\.down\(event\);pressMark\(event\);/);
 assert.match(SRC,/function onClick\(event\)\{\n      if\(guard\.click\(event\)\)return;/);
});
