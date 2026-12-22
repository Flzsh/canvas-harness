'use strict';
// Multitask (the desk): its drawn controls (desk-art.js). The art rules of spec §2.1 for every drawing the
// block carries (every control, its chosen or pressed variant, the Picker's row drawings), mini(), and that the block
// matches the drawings kept beside this tree (art/svg; skipped where they are not).
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),{spawnSync}=require('node:child_process');
const FILE=path.join(__dirname,'../extension/desk-art.js');
const A=require(FILE);
const SOURCE=fs.readFileSync(FILE,'utf8');
// every key of the generated block, read from the file (the block is one "id":"<svg ...>" per line)
const BLOCK=SOURCE.slice(SOURCE.indexOf('// GENERATED BEGIN'),SOURCE.indexOf('// GENERATED END'));
const DRAWN=Object.fromEntries([...BLOCK.matchAll(/^ {2}"([a-z0-9-]+)":(".*?"),?$/gm)].map(m=>[m[1],JSON.parse(m[2])]));
const BIG=new Set(['cover','still']),TAG=/^title-strip(?:-wash|-ink)?$/;
const INKED='var(--mt-on,#2B2A27)';
function rules(id,svg){
 assert.equal((svg.match(/<svg\b/g)||[]).length,1,id+': one svg');
 if(TAG.test(id))assert.match(svg,/viewBox="0 0 80 24"/,id);
 else if(BIG.has(id))assert.match(svg,/viewBox="0 0 120 80"/,id);
 else assert.match(svg,/viewBox="0 0 24 24"/,id);
 assert.ok(!/<linearGradient|<radialGradient/i.test(svg),id+': no gradients');
 assert.ok(!/<filter|\sfilter\s*=|blur/i.test(svg),id+': no filters or blurs');
 assert.ok(!/<animate|<set\b|animation|@keyframes|transition/i.test(svg),id+': nothing moves inside a drawing');
 assert.ok(!/<script|<style|\son\w+\s*=|href\s*=|url\(/i.test(svg),id+': nothing that runs or reaches out');
 if(!TAG.test(id)){
  assert.ok(!/#2B2A27/i.test(svg.split(INKED).join('')),id+': ink is '+INKED);
  assert.ok(!/--(?:mt-ink|cn-ink)\b/.test(svg),id+': ink is '+INKED);
 }
 if(!/-(?:chosen|pressed)$/.test(id))assert.ok(!/#A9522F/i.test(svg),id+': clay only in a chosen or pressed drawing');
}

test('the page gets it as globalThis.ReserveDeskArt, with no module system',()=>{
 const env=vm.createContext({});vm.runInContext(SOURCE,env);
 for(const member of ['svg','name','mini'])assert.equal(typeof env.ReserveDeskArt[member],'function',member);
 assert.ok(Array.isArray(env.ReserveDeskArt.ids)&&env.ReserveDeskArt.ids.length>0);
});

test('every control of spec §2.1 has its id, and a name of at most two words unless it carries none or it was fixed by hand',()=>{
 for(const id of ['split','home','add-page','layout','leave','back','follow','pin','wide','all-panes','close','more','swap','turn','even','clip','grip-v','grip-h','open-live','open-tab','typing','cover','still','layout-single','layout-side-by-side','layout-stacked','layout-big-left','layout-big-right','layout-big-top','layout-three-columns','layout-four','layout-big-three','layout-reading','layout-reading-left','search'])assert.ok(A.ids.includes(id),id);
 // ("Add a side" is its name)
 const wordless=new Set(['clip','grip-v','grip-h','typing','cover','still']),fixed=new Set(['Send to side','Open in tab','Add a side']);
 for(const id of A.ids){
  const name=A.name(id);
  if(wordless.has(id)){assert.equal(name,'',id);continue;}
  assert.ok(name,id+' has a name');
  if(!fixed.has(name))assert.ok(name.split(/\s+/).length<=2,id+': '+name);
 }
 assert.equal(A.name('follow'),'Send to side');assert.equal(A.name('open-tab'),'Open in tab');
 // (names say what happens; Keep is what Pin was)
 assert.equal(A.name('layout-side-by-side'),'Two columns');assert.equal(A.name('layout-three-columns'),'Three columns');assert.equal(A.name('layout-stacked'),'Two rows');
 assert.equal(A.name('add-page'),'Add a side');assert.equal(A.name('leave'),'Leave Split');assert.equal(A.name('pin'),'Keep');
});

test('every control has a drawing, and the ones with a chosen state have it',()=>{
 for(const id of A.ids)assert.ok(A.svg(id),id+' is drawn');
 for(const id of ['split','pin','follow','wide','layout-single','layout-big-right','layout-big-three','layout-reading-left']){
  assert.notEqual(A.svg(id,{chosen:true}),A.svg(id),id+' chosen');
  assert.match(A.svg(id,{chosen:true}),/#A9522F/,id+' chosen has the clay line');
 }
 for(const id of ['grip-v','grip-h'])assert.notEqual(A.svg(id,{chosen:true}),A.svg(id),id+' pressed');
 assert.equal(A.svg('swap',{chosen:true}),A.svg('swap'),'a control with no chosen drawing keeps its own');
 assert.equal(A.svg('no-such-control'),'');assert.equal(A.name('no-such-control'),'');
});

test('the art rules of spec §2.1 hold for every drawing the block carries',()=>{
 const ids=Object.keys(DRAWN);
 assert.ok(ids.length>=60,'the block was read ('+ids.length+')');
 for(const id of ids){rules(id,DRAWN[id]);assert.equal(A.svg(id),DRAWN[id],id+' is served as carried');}
 for(const id of A.ids)rules(id,A.svg(id));
 for(const id of ['title-strip','title-strip-wash','title-strip-ink'])assert.match(A.svg(id),/viewBox="0 0 80 24"/,id);
 assert.ok(!ids.some(id=>/^(?:pdf-|open-beside)/.test(id)),'build-pdf\'s drawings and Open beside are left out');
});

test('the Picker has a drawing for every kind of row',()=>{
 for(const kind of ['home','calendar','inbox','courses','tools','pdf','assignments','discussions','grades','pages','files','syllabus','modules','quizzes','announcements','people']){
  const svg=A.svg('kind-'+kind);
  assert.ok(svg,'kind-'+kind);rules('kind-'+kind,svg);
 }
});

test('the second-Canvas Harness rows draw Home\'s own bar drawings: the same shapes at 24 px, the desk\'s ink, no clay, nothing that moves',()=>{
 const env=vm.createContext({});vm.runInContext(SOURCE,env);
 assert.equal(env.ReserveDeskArt.svg('tab-plan'),'','no Home bar on this page: no drawing');
 const V=require('../extension/dashboard-view.js');
 assert.equal(globalThis.ReserveDashboardView,V);
 for(const key of ['work','assignments','plan','hub','materials','inbox','grades','review']){
  const bar=V.drawing(key),svg=A.svg('tab-'+key);
  assert.ok(bar&&svg,key);rules('tab-'+key,svg);
  assert.match(svg,/^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><g transform="scale\(\.6\)">[\s\S]*<\/g><\/svg>$/,key);
  // the same shapes, in the same order
  const shapes=s=>[...s.matchAll(/\s(?:d|cx|cy|r|transform)="([^"]*)"/g)].map(m=>m[1]).filter(v=>v!=='scale(.6)');
  assert.deepEqual(shapes(svg),shapes(bar),key);
  assert.equal((svg.match(/<(?:path|circle|g)\b/g)||[]).length,(bar.match(/<(?:path|circle|g)\b/g)||[]).length+1,key);
  // the bar's ink classes written out; no class or style left for the desk's sheet to miss
  assert.ok(!/\sclass=|\sstyle=/.test(svg),key);
  for(const m of bar.matchAll(/<path class="k"[^>]*\sd="([^"]*)"(?![^>]*style=)/g))assert.ok(svg.includes(`d="${m[1]}" fill="none" stroke="var(--mt-on,#2B2A27)" stroke-width="1.35"`),key+' k');
  for(const m of bar.matchAll(/<path class="h"[^>]*\sd="([^"]*)"(?![^>]*style=)/g))assert.ok(svg.includes(`d="${m[1]}" fill="none" stroke="var(--mt-on,#2B2A27)" stroke-width=".8" stroke-linecap="round" opacity=".7"`),key+' h');
 }
 // the bar's clay needle keeps its own weight, in the deeper red
 assert.match(A.svg('tab-work'),/<path d="M20 27l7-8\.6" fill="none" stroke="#C96442" stroke-width="2"/);
 assert.equal(A.svg('tab-nope'),'');
});

test('mini() draws the arrangement: one sheet per pane, the PDF as the kraft page, nothing for nothing',()=>{
 assert.equal(A.mini(null),'');assert.equal(A.mini([]),'');assert.equal(A.mini({width:100,height:100,panes:[]}),'');
 const two={width:1707,height:860,panes:[{id:'a',x:0,y:0,w:850,h:860},{id:'b',x:857,y:0,w:850,h:860}]};
 const svg=A.mini(two);
 rules('mini',svg);
 assert.equal((svg.match(/fill="#FFFDF6"/g)||[]).length,1);assert.equal((svg.match(/fill="#B9CCDB"/g)||[]).length,1);
 assert.equal(A.mini(two),svg,'the same arrangement draws the same lines');
 assert.match(svg,/width="24" height="24"/);
 assert.match(A.mini(two,{w:30,h:30}),/width="30" height="30"/);
 const withPdf={width:1707,height:860,panes:[{x:0,y:0,w:1060,h:860},{x:1067,y:0,w:640,h:860,kind:'pdf'}]};
 assert.match(A.mini(withPdf),/#ECC5A0/,'the PDF pane is kraft');
 assert.ok(!/#ECC5A0/.test(svg));
 const folded={width:1000,height:500,panes:[{x:0,y:0,w:1000,h:500},{x:0,y:0,w:0,h:0,folded:true}]};
 assert.equal((A.mini(folded).match(/stroke-width="\.81"/g)||[]).length,1,'a folded pane is not on the map');
 const four=A.mini([{x:0,y:0,w:1,h:1},{x:1,y:0,w:1,h:1},{x:0,y:1,w:1,h:1},{x:1,y:1,w:1,h:1}]);
 assert.equal((four.match(/stroke-width="\.81"/g)||[]).length,4,'a plain list of rects works too');
 const chosen=A.mini(two,{chosen:true});
 assert.match(chosen,/#A9522F/);assert.ok(!/#A9522F/.test(svg),'clay only when chosen');
 assert.ok(A.svg('layout'),'Layout asked for by name is a map of two sheets');
});

test('the block is current with the drawings beside this tree (art/svg)',()=>{
 const art=path.join(__dirname,'..','..','art','svg');
 if(!fs.existsSync(art))return;
 const run=spawnSync(process.execPath,[path.join(__dirname,'../scripts/desk-art.cjs'),'--check','--from',art],{encoding:'utf8'});
 assert.equal(run.status,0,run.stderr||run.stdout);
});
