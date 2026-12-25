'use strict';
// Multitask (the desk): the panes drawn without a frame (desk-kinds.js). The interface of spec §7.1, the look
// rules of spec §2 / A18 / A19 that its CSS can break, the still's buttons (D9), and the reading view's acts row (§3.5).
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const FILE=path.join(__dirname,'../extension/desk-kinds.js');
const K=require(FILE);

test('the page gets ReserveDeskKinds with render, still and CSS',()=>{
 const env=vm.createContext({});vm.runInContext(fs.readFileSync(FILE,'utf8'),env);
 const k=env.ReserveDeskKinds;
 assert.equal(typeof k.render,'function');assert.equal(typeof k.still,'function');assert.equal(typeof k.CSS,'string');
 assert.ok(k.CSS.length>1000);
});

test('the CSS keeps the look: no clay, no gradients, no blurred shadows, no filters',()=>{
 const css=K.CSS;
 assert.ok(!/#A9522F|169,\s*82,\s*47/i.test(css),'clay is only for the focused tag and chosen things (S and the art)');
 assert.ok(!/gradient\(/i.test(css),'no gradients');
 assert.ok(!/(?:^|[;{\s])filter\s*:|backdrop-filter|blur\(/i.test(css),'no filters or blurs');
 for(const m of css.matchAll(/box-shadow\s*:\s*([^;}]+)/g)){
  for(const shadow of m[1].split(/,(?![^(]*\))/)){
   const lengths=shadow.trim().replace(/rgba?\([^)]*\)|#[0-9a-f]+|var\([^)]*\)|inset/gi,'').trim().split(/\s+/).filter(Boolean);
   assert.ok(lengths.length<=2||/^0(?:px)?$/.test(lengths[2]),'a drawn offset shadow has no blur: '+shadow);
  }
 }
 // (a transparent border is no box: it is the room a drawn frame is laid in, the shell's pen frame (-webkit-mask-box-image)
 //  or the title strip's paper (border-image); only a seen border is a CSS-border box)
 assert.ok(!/border\s*:\s*(?![^;}]*transparent)[^;}]*solid/i.test(css),'no CSS-border boxes (a pencil line under a field is border-bottom)');
 for(const m of css.matchAll(/border\s*:\s*[^;}]*solid\s+transparent[^}]*/gi))assert.match(m[0],/mask-box-image|border-image/,'a transparent border carries a drawn frame: '+m[0].slice(0,80));
 assert.match(css,/\.dk \[hidden\]\{display:none!important\}/,'a hidden part (the Break label, an absent timer) stays hidden over its display rule');
});

test('motion is the 140 ms lift and is off when the desk or the system says so',()=>{
 const css=K.CSS;
 const durations=[...css.matchAll(/animation\s*:\s*[\w-]+\s+(\d+)ms/g)].map(m=>Number(m[1]));
 assert.ok(durations.length>=1);for(const d of durations)assert.ok(d<=220,'at most 220 ms: '+d);
 assert.match(css,/:host\(\[data-desk-motion="off"\]\) \.dk-in/);
 assert.match(css,/\[data-desk-motion="off"\] \.dk-in/);
 assert.match(css,/@media \(prefers-reduced-motion:reduce\)\{\.dk-in\{animation:none\}\}/);
 assert.match(css,/@keyframes dk-lift\{from\{opacity:0;transform:translateY\(-3px\)\}/,'D1: opacity 0 to 1, -3 px to 0');
});

test('a still has one button by why (D9): Show when parked, Open in tab when refused or a quiz, Reading too for a refused assignment',()=>{
 assert.deepEqual(K._stillActs('parked','/courses/1/pages/a').map(a=>a[0]),['show']);
 assert.deepEqual(K._stillActs('quiz','/courses/1/quizzes/4').map(a=>a[0]),['open-tab']);
 assert.deepEqual(K._stillActs('refused','/courses/1/pages/a').map(a=>a[0]),['open-tab']);
 assert.deepEqual(K._stillActs('refused','/courses/1/assignments/9').map(a=>a[0]),['open-tab','reading']);
 assert.deepEqual(K._stillActs('quiz','/courses/1/assignments/9').map(a=>a[0]),['open-tab'],'a quiz still never offers Reading');
 for(const [,,label] of [...K._stillActs('parked',''),...K._stillActs('refused','/courses/1/assignments/9')])assert.ok(label.split(' ').length<=3);
});

test('render with nothing to draw into answers with a handle that does nothing',()=>{
 for(const kind of ['reading','tools','still','cover','nope']){
  const h=K.render(kind,null,{});
  assert.equal(typeof h.destroy,'function');assert.equal(typeof h.focus,'function');assert.equal(h.busy(),false);
 }
 const s=K.still(null,{title:'x',path:'/',why:'parked'});assert.equal(typeof s.destroy,'function');
});

test('the reading view: the dashboard reader\'s parts with Open live (or Open in tab) in place of its own acts row',()=>{
 const pure=require('../extension/multitask.js');
 // (ReserveUI out: in the one-process suite another test leaves ui-utils.js's ReserveUI behind with no document, and its
 //  safeRichHTML needs one; the page always has both, this test checks the reading view's parts)
 const prev=globalThis.ReserveMultitaskPure,prevArt=globalThis.ReserveDeskArt,prevUI=globalThis.ReserveUI;
 globalThis.ReserveMultitaskPure=pure;globalThis.ReserveDeskArt=require('../extension/desk-art.js');delete globalThis.ReserveUI;
 try{
  const item={name:'Lab 3 write-up',url:'/courses/101/assignments/10103',dueAt:'2026-12-10T05:59:00Z',points:20,submissionTypes:['online_upload'],description:'<p>Read <a href="/courses/101/pages/notes-unit-1">the notes</a>.</p>'};
  const live=K._readingBody(item,{status:'',course:'Chemistry',mode:'live'});
  assert.match(live,/data-desk-act="open-live"/);assert.match(live,/>Open live</);
  assert.ok(!/Open in Canvas|Pick another|data-mt="pick"/.test(live),'its own acts row is gone');
  assert.ok(!/id="mt-title"/.test(live),'each reading pane has its own title id');
  const ids=[...live.matchAll(/id="(dk-title-\d+)"/g)].map(m=>m[1]);assert.equal(ids.length,1);assert.match(live,new RegExp('aria-labelledby="'+ids[0]+'"'));
  const tab=K._readingBody(item,{status:'',course:'Chemistry',mode:'tab'});
  assert.match(tab,/data-desk-act="open-tab"/);assert.match(tab,/>Open in tab</);assert.ok(!/open-live/.test(tab));
  assert.ok(!/#A9522F/i.test(live+tab),'no clay in the reading view');
  assert.ok(!/\stitle="/.test(live),'no title attributes on controls');
 }finally{globalThis.ReserveMultitaskPure=prev;globalThis.ReserveDeskArt=prevArt;if(prevUI!==undefined)globalThis.ReserveUI=prevUI;}
});

test('Open live turns to Open in tab when refused or when the desk cannot take another live hand-in',()=>{
 assert.equal(K._liveLabel({}),'live');
 assert.equal(K._liveLabel({refused:true}),'tab');
 assert.equal(K._liveLabel({desk:{canLive:()=>false}}),'tab');
 assert.equal(K._liveLabel({desk:{canLive:()=>true}}),'live');
 assert.equal(K._liveLabel({desk:{canLive:()=>{throw Error('x');}}}),'live');
});

test('Open live only for a hand-in page: a New Quizzes assignment, a quiz or an outside tool offers only Open in tab',()=>{
 require('../extension/pane-path.js');require('../extension/multitask-bus.js');
 assert.equal(K._liveMode({submission_types:['online_upload']},{}),'live');
 assert.equal(K._liveMode({submission_types:['online_upload']},{refused:true}),'tab');
 assert.equal(K._liveMode({is_quiz_lti_assignment:true,submission_types:['external_tool']},{}),'tab','New Quizzes');
 assert.equal(K._liveMode({submission_types:['online_quiz']},{}),'tab');
 assert.equal(K._liveMode({submission_types:['external_tool']},{}),'tab');
 // (ReserveUI out, as in the reading view test above: in the one-process suite another test leaves it with no document)
 const prevUI=globalThis.ReserveUI;delete globalThis.ReserveUI;
 try{
  const html=K._readingBody({name:'Quiz 4',description:'<p>Unit 3.</p>',dueAt:null,pointsPossible:10},{status:'',course:'Chemistry',mode:K._liveMode({is_quiz_lti_assignment:true},{})});
  assert.match(html,/data-desk-act="open-tab"/);assert.doesNotMatch(html,/data-desk-act="open-live"/);
 }finally{if(prevUI!==undefined)globalThis.ReserveUI=prevUI;}
 // the reading view decides from the assignment it read, and tells the desk so its own Open live goes too
 const src=fs.readFileSync(FILE,'utf8');
 assert.match(src,/item\.liveOk=liveMode\(raw,\{\}\)==='live'/);assert.match(src,/if\(item\.liveOk!==true\)\{mode='tab';try\{ctx\?\.desk\?\.liveOff\?\.\(\);\}catch\{\}\}/);
});

// a reading view drawn into a made-up box; the account and Canvas's answer are the test's (raw: the assignment, or an Error)
// (the account is kept once per page, so its client reads Canvas's answer from here)
const canvas={raw:null};
async function readingOf(url,{raw,desk}){
 const keep={};for(const k of ['addEventListener','removeEventListener','ReserveAPI','ReserveStorage','ReserveCore','ReserveUI'])keep[k]=globalThis[k];
 const heard=[];globalThis.addEventListener=(type,fn)=>heard.push({type,fn});globalThis.removeEventListener=()=>{};delete globalThis.ReserveUI;
 canvas.raw=raw;
 globalThis.ReserveAPI={createClient:()=>({profile:async()=>({id:7}),readAssignment:async()=>{if(canvas.raw instanceof Error)throw canvas.raw;return canvas.raw;}})};
 globalThis.ReserveStorage={createStore:()=>({load:async()=>{},readCache:async()=>null,get:()=>({})})};
 globalThis.ReserveCore={normalizeAssignment:r=>({name:r?.name||'Lab'})};
 const b={dataset:{},html:'',acts:'',set innerHTML(v){b.html=v;b.acts='';},get innerHTML(){return b.html;},addEventListener(type,fn){if(type==='click')b.press=fn;},removeEventListener(){},remove(){},contains:()=>true,
  querySelector:sel=>sel==='[data-desk-acts]'?{set outerHTML(v){b.acts=v;}}:null};
 const el={ownerDocument:{createElement:()=>b},getRootNode:()=>null,appendChild(){}};
 try{
  const h=K.render('reading',el,{pane:{url,title:'Lab'},desk});
  for(let i=0;i<12;i++)await new Promise(r=>setImmediate(r));
  const shown=()=>b.acts||b.html;
  const changed=()=>{for(const l of heard)if(l.type==='chd-desk-change')l.fn();return shown();};
  // (a plain press on a link in the instructions)
  const press=href=>{const link={getAttribute:()=>href},e={target:{closest:s=>s==='a[href]'?link:null},button:0,defaultPrevented:false,preventDefault(){e.defaultPrevented=true;}};b.press(e);return e;};
  return {h,shown,changed,press};
 }finally{for(const [k,v] of Object.entries(keep))if(v===undefined)delete globalThis[k];else globalThis[k]=v;}
}

test('the notes beside a page are sent off as the page goes, and one event earlier for Firefox',()=>{
 // (with every test in one process another file's account would be opened here, and kept for the tests after this one)
 const keep={};for(const k of ['addEventListener','removeEventListener','ReserveAPI','ReserveStorage'])keep[k]=globalThis[k];
 delete globalThis.ReserveAPI;delete globalThis.ReserveStorage;
 const heard=new Map();globalThis.addEventListener=(type,fn)=>heard.set(type,fn);globalThis.removeEventListener=type=>heard.delete(type);
 const b={dataset:{},innerHTML:'',addEventListener(){},removeEventListener(){},remove(){},querySelector:()=>null,querySelectorAll:()=>[]};
 try{
  const h=K.render('tools',{ownerDocument:{createElement:()=>b},getRootNode:()=>null,appendChild(){}},{pane:{},desk:{}});
  assert.equal(typeof heard.get('pagehide'),'function');assert.equal(heard.get('beforeunload'),heard.get('pagehide'));
  h.destroy();assert.equal(heard.has('pagehide'),false);assert.equal(heard.has('beforeunload'),false);
 }finally{for(const [k,v] of Object.entries(keep))if(v===undefined)delete globalThis[k];else globalThis[k]=v;}
});

test('Open live only after the assignment was read and allowed it: a failed read, an upper-case address or a record that is no object stays Open in tab',async()=>{
 require('../extension/pane-path.js');require('../extension/multitask-bus.js');
 for(const [url,raw] of [['/courses/1/assignments/2',Object.assign(Error('no'),{code:'500'})],['/courses/1/ASSIGNMENTS/3',{submission_types:['online_upload']}],['/courses/1/assignments/4',null]]){
  const told=[],desk={canLive:()=>true,liveOn:()=>told.push('on'),liveOff:()=>told.push('off'),setTitle(){},openLive:()=>told.push('live')};
  const r=await readingOf(url,{raw,desk});
  assert.match(r.shown(),/data-desk-act="open-tab"/,url);assert.doesNotMatch(r.shown(),/open-live/,url);
  assert.doesNotMatch(r.changed(),/open-live/,url+': the desk changing later never offers it');
  assert.ok(!told.includes('on'),url+': nothing is granted');r.h.destroy();
 }
 // a hand-in page read as one is offered live as before, and the desk is told it may go live before it is asked
 const told=[],desk={canLive:()=>told.includes('on'),liveOn:()=>told.push('on'),liveOff:()=>told.push('off'),setTitle(){}};
 const r=await readingOf('/courses/1/assignments/5',{raw:{submission_types:['online_upload'],name:'Lab 5'},desk});
 assert.match(r.shown(),/data-desk-act="open-live"/);assert.deepEqual(told,['on']);r.h.destroy();
});

test('a Canvas link in the reading view is taken over only when the desk took it; refused, it is left to the browser',async()=>{
 require('../extension/pane-path.js');require('../extension/multitask-bus.js');
 const asked=[];let answer=false;
 const desk={canLive:()=>false,liveOn(){},liveOff(){},setTitle(){},open:(to,o)=>{asked.push([to,o.what]);return answer;}};
 const r=await readingOf('/courses/1/assignments/6',{raw:{submission_types:['online_upload']},desk});
 assert.equal(r.press('/courses/1/pages/notes').defaultPrevented,false,'refused: the browser follows it');
 answer=true;assert.equal(r.press('/courses/1/pages/notes').defaultPrevented,true,'taken: the desk has it');
 assert.deepEqual(asked,[['/courses/1/pages/notes','link'],['/courses/1/pages/notes','link']]);
 r.h.destroy();
});

test('the files never write to Canvas: no method other than GET in a request',()=>{
 for(const file of ['desk-kinds.js','desk-picker.js','mt-pdf-pane.js','desk-art.js']){
  const src=fs.readFileSync(path.join(__dirname,'../extension',file),'utf8');
  for(const m of src.matchAll(/method\s*:\s*'([A-Z]+)'/g))assert.equal(m[1],'GET',file);
  assert.ok(!/XMLHttpRequest|sendBeacon/.test(src),file);
 }
});

test('the files do not name a settings object the Biscuit scanner reads',()=>{
 for(const file of ['desk-kinds.js','desk-picker.js','mt-pdf-pane.js','desk-art.js']){
  const src=fs.readFileSync(path.join(__dirname,'../extension',file),'utf8');
  assert.ok(!/\bsettings\.[a-zA-Z]/.test(src),file);
 }
});
