// Where the PDF reader stands (pdf-model.js placeLayout): right (default), left, bottom, a floating window. Every place
// leaves the page a room the reader never covers, keeps Canvas's own menu out of the way, and remembers its sizes.
'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const M=require('../extension/pdf-model.js');
const VIEWS=[[1707,900],[1366,768],[1160,600]];
const overlap=(a,b)=>a.left<b.right&&b.left<a.right&&a.top<b.bottom&&b.top<a.bottom;
const box=p=>({left:p.left,top:p.top,right:p.left+p.width,bottom:p.top+p.height});

test('every place at every size: the reader stays in the window, the room is beside it and never under it',()=>{
 for(const [width,height] of VIEWS)for(const lead of [0,84])for(const home of [true,false])for(const place of M.PLACES){
  const g=M.placeLayout({place,viewport:{width,height},lead,home});
  const panel=box(g.panel),label=[width,height,lead,home,place].join(' ');
  assert.ok(panel.left>=lead-0.5&&panel.right<=width+0.5&&panel.top>=0&&panel.bottom<=height+0.5,'reader inside the window, right of the menu: '+label);
  assert.equal(overlap(panel,g.room),false,'the room is not under the reader: '+label);
  assert.ok(g.room.left>=lead&&g.room.right<=width&&g.room.top>=0&&g.room.bottom<=height,'room inside the window: '+label);
  const floor=home?M.PLACE.homeMin:Math.max(M.PLACE.homeMin,M.PLACE.pageMin-lead);
  assert.ok(g.room.right-g.room.left>=floor-1,'the page keeps its floor: '+label+' '+(g.room.right-g.room.left));
 }
});

test('defaults: right; beside Home the card column is 320/340/360 wide; beside a page the PDF reads at 12 px',()=>{
 const at=(width,height,home,lead=0)=>M.placeLayout({viewport:{width,height},lead,home});
 assert.equal(at(1707,900,true).place,'right');
 assert.equal(at(1707,900,true).room.right-at(1707,900,true).room.left,360);
 assert.equal(at(1366,768,true).room.right-at(1366,768,true).room.left,340);
 assert.equal(at(1160,600,true).room.right-at(1160,600,true).room.left,320);
 assert.equal(at(1707,900,false).width,854);
 assert.equal(at(1366,768,false).width,751);
 assert.equal(at(1160,600,false).width,696);
 // the page beside it keeps 450 with Canvas's menu (the PDF gives way at 1160)
 assert.equal(at(1160,600,false,84).room.right,1160-at(1160,600,false,84).width);
 assert.ok(at(1160,600,false,84).room.right>=450);
});

test('the bottom band needs a window 700 px tall; on a shorter one the reader stands on the right',()=>{
 const tall=M.placeLayout({place:'bottom',viewport:{width:1366,height:768},home:true});
 assert.equal(tall.place,'bottom');assert.equal(tall.bottomAllowed,true);
 assert.equal(tall.room.bottom,tall.panel.top);assert.equal(tall.panel.top+tall.panel.height,768);
 const short=M.placeLayout({place:'bottom',viewport:{width:1160,height:600},home:true});
 assert.equal(short.place,'right');assert.equal(short.wanted,'bottom');assert.equal(short.bottomAllowed,false);
});

test('left mirrors right after Canvas\'s menu; the window claims the wider side as the room',()=>{
 const left=M.placeLayout({place:'left',viewport:{width:1366,height:768},lead:84,home:false});
 assert.equal(left.panel.left,84);assert.equal(left.room.left,84+left.width);assert.equal(left.room.right,1366);
 const float=M.placeLayout({place:'float',viewport:{width:1366,height:768},lead:84,home:true});
 assert.equal(float.side,'left');assert.ok(float.room.right<=float.panel.left);
 // moved to the left edge, it gives the room on its right
 const moved=M.placeLayout({place:'float',viewport:{width:1366,height:768},lead:84,home:true,state:{float:{x:0,y:.1,w:.4,h:.8}}});
 assert.equal(moved.side,'right');assert.ok(moved.room.left>=moved.panel.left+moved.panel.width);
 // stood in the middle, it is pushed aside until one side keeps the page's floor
 const middle=M.placeLayout({place:'float',viewport:{width:1160,height:600},lead:0,home:false,state:{float:{x:.3,y:0,w:.4,h:1}}});
 assert.ok(middle.room.right-middle.room.left>=450);
});

test('a width set by the student is kept per window class and per Home or page; a double press forgets it',()=>{
 const vp={width:1366,height:768};
 let state=M.placeState(null);
 const set=M.placeLayout({viewport:vp,home:false,state:{...state,side:{home:{},page:{m:700}}}});
 assert.equal(set.width,700);assert.equal(set.set,true);
 state=M.rememberPlace(state,set,{viewport:vp,home:false});
 assert.deepEqual(state.side.page,{m:700});assert.deepEqual(state.side.home,{});
 // a 1707 window is another class: its own default, the 1366 width untouched
 assert.equal(M.placeLayout({viewport:{width:1707,height:900},home:false,state}).width,854);
 // opening again never changes it
 assert.equal(M.placeLayout({viewport:vp,home:false,state}).width,700);
 state=M.forgetSide(state,{viewport:vp,home:false});
 assert.equal(M.placeLayout({viewport:vp,home:false,state}).width,751);
 // the window remembers where it was put, as shares of the window
 const g=M.placeLayout({place:'float',viewport:vp,home:true,state:{float:{x:.1,y:.05,w:.4,h:.7}}});
 const kept=M.rememberPlace({place:'float'},g,{viewport:vp,home:true});
 for(const [k,v] of Object.entries({x:.1,y:.05,w:.4,h:.7}))assert.ok(Math.abs(kept.float[k]-v)<=.002,k+' '+kept.float[k]);
 assert.equal(kept.place,'float');
});

test('the divider rests at a third, a half and two thirds, and the keys step between them',()=>{
 assert.deepEqual(M.snapStops(1200),[400,600,800]);
 assert.equal(M.snap(590,1200),600);assert.equal(M.snap(570,1200),570);assert.equal(M.snap(811,1200),800);
 assert.equal(M.nextStop(500,1200,1),600);assert.equal(M.nextStop(600,1200,1),800);assert.equal(M.nextStop(600,1200,-1),400);
 assert.equal(M.nextStop(800,1200,1),800);
});

test('saved state from anywhere is cleaned: unknown places, bad sizes and stray keys are dropped',()=>{
 assert.deepEqual(M.placeState({place:'top',side:{page:{m:-5,s:'x',l:640},other:{s:1}},bottom:3,float:{x:2,y:0,w:.5,h:.5}}),{place:'right',side:{home:{},page:{l:640}},bottom:null,float:null});
 assert.deepEqual(M.placeState('nonsense'),{place:'right',side:{home:{},page:{}},bottom:null,float:null});
 assert.throws(()=>M.placeLayout({viewport:{width:0,height:900}}));
});
