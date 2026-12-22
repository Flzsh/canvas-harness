'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {fixture}=require('./dashboard-heading-fixture.cjs');
const featureSource=fs.readFileSync(path.join(__dirname,'../extension/features.js'),'utf8');
const fallback=({env})=>{vm.runInContext(featureSource,env,{filename:'features.js'});env.ReserveFeatures.apply({preset:'custom',custom:['dashboard']});};

test('getState preserves each disabled destination through a mount/destroy/remount cycle',()=>{
 for(const destination of ['materials','hub','inbox','plan','grades']){
  const f=fixture({courseId:'20',initialState:{workspace:destination},setup:fallback});
  assert.equal(f.container.dataset.workspace,'work',destination+' is visibly unavailable');
  const state=f.dashboard.getState();
  assert.equal(state.workspace,destination,'the exported destination must remain available to content.js');
  assert.equal(state.courseId,'20','course selection survives');
  f.dashboard.destroy();
  const again=f.env.ReserveDashboard.mount(f.document.body,{snapshot:f.snapshot,store:f.store,demo:true,initialState:state});
  assert.equal(again.getState().workspace,destination,'remount does not overwrite a disabled workspace');
  again.destroy();
 }
});

test('selecting an enabled workspace intentionally clears the remembered disabled destination',()=>{
 const f=fixture({initialState:{workspace:'materials'},setup:({env})=>{
  vm.runInContext(featureSource,env,{filename:'features.js'});
  env.ReserveFeatures.apply({preset:'lite'});
 }});
 try{
  assert.equal(f.dashboard.getState().workspace,'materials');
  f.click('workspace',{tab:'grades'});
  assert.equal(f.container.dataset.workspace,'grades');
  assert.equal(f.dashboard.getState().workspace,'grades');
 }finally{f.dashboard.destroy();}
});

// Home as a pane of the desk (Multitask) is a second Canvas Harness: its address follows the tab it shows, so the desk names the
// pane by that tab, and Back or a saved desk brings that tab back. Home in a tab of its own never changes its address.
// The address carries the pane's course too (&course=<id>, read back by content.js); All courses writes none.
function placed({inPane,tab='',course='all',at:courseAt=''}){
 const calls=[],at={pathname:'/',search:'?reserve=open'+(tab?'&workspace='+tab:'')+(courseAt?'&course='+courseAt:''),origin:'https://canvas.invalid'};let moves=0;
 const f=fixture({courseId:course,initialState:tab?{workspace:tab}:{},setup:({env})=>{
  env.location=at;env.history={state:null,replaceState(state,unused,url){calls.push(url);const u=new URL(url,at.origin);at.pathname=u.pathname;at.search=u.search;}};
  env.ReservePaneClient={moved:()=>{moves++;}};
  if(inPane)env.ReservePaneGate={verified:true};
 }});
 return {f,calls,at,moves:()=>moves};
}
test('in a pane, Home\'s address follows its tab (replaced, never added) and the pane is told; a tab already in the address is not written again',()=>{
 const {f,calls,at,moves}=placed({inPane:true});
 try{
  assert.equal(f.env.ReserveSite.pane(),true);
  assert.deepEqual(calls,[],'Home on Home: the address already says so');
  f.click('workspace',{tab:'plan'});
  assert.deepEqual(calls,['/?reserve=open&workspace=plan']);assert.equal(at.search,'?reserve=open&workspace=plan');assert.equal(moves(),1);
  f.click('workspace',{tab:'grades'});f.click('workspace',{tab:'assignments'});f.click('workspace',{tab:'work'});
  assert.deepEqual(calls,['/?reserve=open&workspace=plan','/?reserve=open&workspace=grades','/?reserve=open&workspace=assignments','/?reserve=open&workspace=work']);
  assert.equal(moves(),4);
  f.click('workspace',{tab:'work'});assert.equal(calls.length,4,'the same tab again writes nothing');
 }finally{f.dashboard.destroy();}
 // a pane opened on a tab shows it and writes nothing
 const on=placed({inPane:true,tab:'grades'});
 try{assert.equal(on.f.container.dataset.workspace,'grades');assert.deepEqual(on.calls,[]);}finally{on.f.dashboard.destroy();}
 // a pane whose Home is on one course says so in its address, once; with the course already there it writes nothing
 const one=placed({inPane:true,course:'10'});
 try{assert.deepEqual(one.calls,['/?reserve=open&workspace=work&course=10']);assert.equal(one.moves(),1);
  one.f.click('workspace',{tab:'plan'});assert.deepEqual(one.calls,['/?reserve=open&workspace=work&course=10','/?reserve=open&workspace=plan&course=10'],'the course goes with the pane to its next tab');
 }finally{one.f.dashboard.destroy();}
 const there=placed({inPane:true,course:'10',at:'10'});
 try{assert.deepEqual(there.calls,[]);assert.equal(there.moves(),0);}finally{there.f.dashboard.destroy();}
});
test('in a tab of its own, Home never touches the address when its tab changes',()=>{
 const {f,calls,moves}=placed({inPane:false,course:'10'});
 try{
  assert.equal(f.env.ReserveSite.pane(),false);
  for(const tab of ['plan','grades','assignments','work'])f.click('workspace',{tab});
  assert.equal(f.container.dataset.workspace,'work');
  assert.deepEqual(calls,[]);assert.equal(moves(),0);
 }finally{f.dashboard.destroy();}
});
