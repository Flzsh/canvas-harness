'use strict';
// Multitask (the desk): the shell in the top document (desk-shell.js). The prep step checked only the interface
// of spec §7.1; S adds the shell's own cases. The shell's decisions are desk-model.js's (desk-model.test.cjs); what is
// left here is the shell's contract with the page: where it defines itself, that it writes nothing to Canvas, and the
// house look of its shadow styles (spec A18).
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const FILE=path.join(__dirname,'../extension/desk-shell.js'),SRC=fs.readFileSync(FILE,'utf8');
// (the source with its line breaks and indents taken out: a statement may be spread over lines)
const FLAT=SRC.replace(/\r?\n\s*/g,'');

test('the top document gets ReserveMultitaskDesk and ReserveDeskRoute with every member of spec §7.1',()=>{
 const env=vm.createContext({});vm.runInContext(SRC,env);
 const desk=env.ReserveMultitaskDesk;
 assert.equal(typeof desk,'object');
 assert.ok('active' in desk);
 for(const member of ['busy','hasToken','route','openPdf','enter','besideOpen','tabRoom','toolbarHTML','leave','state'])assert.equal(typeof desk[member],'function',member);
 assert.equal(typeof env.ReserveDeskRoute,'function');
 assert.equal(typeof desk.toolbarHTML(),'string');
 assert.equal(typeof desk.busy(),'boolean');
 assert.equal(typeof env.ReserveDeskRoute('/courses/1/modules',{from:'script'}),'boolean');
 const state=desk.state();for(const key of ['layout','extra','clips','framing','fit'])assert.ok(key in state,key);
});

test('with no desk started, every member answers "no desk" and changes nothing',async()=>{
 const {desk,route}=require(FILE);
 assert.equal(desk.active,false);assert.equal(desk.busy(),false);assert.equal(desk.hasToken('abc'),false);
 assert.equal(desk.route('/courses/101/pages/a',{from:'tab'}),false);assert.equal(desk.openPdf({fileId:'1'}),false);
 assert.equal(await desk.enter({with:{kind:'picker'}}),false);assert.equal(desk.besideOpen('tools'),false);
 assert.equal(desk.tabRoom(),null);assert.equal(desk.toolbarHTML(),'');assert.equal(await desk.leave(),false);
 assert.deepEqual(desk.state(),{layout:null,extra:{},clips:[],framing:'ok',fit:null});
 assert.equal(route('/courses/101/pages/a',{from:'script'}),false);
});

test('inside a frame (a pane) it defines nothing: G\'s pane-client owns ReserveDeskRoute there',()=>{
 const win={};const env=vm.createContext({window:win,top:{}});
 vm.runInContext(SRC,env);
 assert.equal(env.ReserveMultitaskDesk,undefined);assert.equal(env.ReserveDeskRoute,undefined);
 // the top document: window === top
 const top=vm.createContext({});top.window=top;top.top=top;
 vm.runInContext(SRC,top);
 assert.equal(typeof top.ReserveMultitaskDesk,'object');
});

test('it joins the desk feature last, as early("desk") with a retry at DOMContentLoaded',()=>{
 assert.match(SRC,/features\.early\('desk',start,stop\)/);
 assert.match(SRC,/doc\.addEventListener\('DOMContentLoaded',join,\{once:true\}\)/);
 const feats=fs.readFileSync(path.join(__dirname,'../extension/features.js'),'utf8');
 const list=feats.match(/feature\('desk'[^\]]*\]/)[0];
 assert.ok(list.trim().endsWith("'desk-shell.js']"),'desk-shell.js is the last file of the feature');
});

test('it reads no page-start model while loading (a task later), and on a hand-in page it joins at once and only arms',()=>{
 // (no addEventListener anywhere: a start that listened would throw)
 const load=pathname=>{
  const timers=[],calls=[];let reads=0;
  const env={location:{href:'https://school.instructure.com'+pathname,origin:'https://school.instructure.com',pathname},document:{readyState:'complete'},
   setTimeout:fn=>{timers.push(fn);return timers.length;},ReserveSite:{supported:()=>true}};
  Object.defineProperty(env,'ReserveFeatures',{get(){reads++;return {early:(id,start,stop)=>calls.push({id,start,stop})};}});
  const ctx=vm.createContext(env);ctx.window=ctx;ctx.top=ctx;
  vm.runInContext(SRC,ctx);
  return {ctx,timers,calls,get reads(){return reads;}};
 };
 const page=load('/courses/101/modules');
 assert.equal(page.reads,0,'nothing is read while loading');assert.equal(page.calls.length,0);assert.equal(page.timers.length,1);
 page.timers[0]();assert.deepEqual(page.calls.map(c=>c.id),['desk']);
 for(const pathname of ['/courses/101/assignments/7','/courses/101/assignments/7/submissions/new','/courses/%31%30%31/assignments/7/']){
  const hand=load(pathname);
  assert.equal(hand.timers.length,0,'nothing waits on a hand-in page');assert.deepEqual(hand.calls.map(c=>c.id),['desk'],pathname);
  hand.calls[0].start();
  assert.equal(hand.ctx.ReserveMultitaskDesk.active,false,'armed, not started');assert.equal(hand.timers.length,0);
  hand.calls[0].stop();
  assert.equal(hand.ctx.ReserveMultitaskDesk.besideOpen('tools'),false,'stopped: a chip does not wake it');
 }
 for(const pathname of ['/courses/101/assignments','/courses/101/assignments/syllabus','/courses/101/pages/assignments/7'])assert.equal(load(pathname).timers.length,1,pathname);
});

test('nothing the desk does writes to Canvas: no requests at all, and storage only under its own keys',()=>{
 assert.doesNotMatch(SRC,/\bfetch\s*\(|XMLHttpRequest|sendBeacon|method\s*:\s*['"](?:POST|PUT|DELETE|PATCH)/i);
 assert.doesNotMatch(SRC,/\.submit\s*\(|requestSubmit/);
 const keys=[...SRC.matchAll(/(?:localStorage|sessionStorage)\.(?:setItem|removeItem)\((M\(\)\.STORE\.\w+|[^,)]*)/g)].map(m=>m[1].trim());
 assert.ok(keys.length>0);
 for(const key of keys)assert.match(key,/^M\(\)\.STORE\.(?:record|send|framing)$/,'storage key '+key);
 // a frame's address changes by location.replace (no history), never by setting src on an attached frame
 assert.match(SRC,/contentWindow\.location\.replace\(/);
 assert.equal((SRC.match(/\.src\s*=/g)||[]).length,1,'src is set once, on the new frame before it is appended');
 const make=SRC.slice(SRC.indexOf('function loadFrame'),SRC.indexOf('function loadPdf'));
 assert.ok(make.indexOf('frame.src=')<make.indexOf('P.body.insertBefore(frame'),'src before append');
 assert.ok(make.indexOf('L.tokens.set(token')<make.indexOf('P.body.insertBefore(frame'),'token registered before append');
 assert.ok(make.indexOf('P.body.insertBefore(frame')<make.indexOf('L.bus.add(P.id,token,frame.contentWindow)'),'added to the bus after append');
});

test('the look (A18): no blurred shadows, blur filters or gradients; clay only for the focused tag and chosen or pressed things',()=>{
 const css=SRC.slice(SRC.indexOf('const CSS='),SRC.indexOf('// ---------------------------------------------------------------- start and stop'));
 assert.ok(css.length>2000&&css.includes('const CHIP_CSS='));
 assert.doesNotMatch(css,/gradient\(/);
 assert.doesNotMatch(css,/filter\s*:\s*blur|backdrop-filter/);
 for(const m of css.matchAll(/box-shadow:([^;}']+)/g)){
  for(const part of m[1].split(',')){
   const lengths=part.trim().split(/\s+/).filter(t=>/^-?[\d.]+(?:px)?$/.test(t));
   assert.ok(lengths.length<3||parseFloat(lengths[2])===0,'a blurred shadow: '+m[1]);
  }
 }
 // every clay colour sits in a rule for the focused tag, a pressed or chosen control, or the clay confirm word
 for(const m of css.matchAll(/([^{}]*)\{[^{}]*#A9522F[^{}]*\}/gi)){
  const sel=m[1].replace(/^.*['+]/,'').trim();
  assert.match(sel,/data-desk-focused="1"|aria-pressed=true|\.clay/,'clay outside a chosen thing: '+sel);
 }
 // no title tooltips on the desk's controls (the pane frame's title is its accessible name, not a control's)
 assert.doesNotMatch(SRC,/<button[^>]*\stitle=/);
 assert.doesNotMatch(SRC,/\.title\s*=(?!=)\s*(?!titleOf)/,'only a frame gets a title');
 // motion: the entrances are short and skipped when motion is off
 for(const m of SRC.matchAll(/duration:(\d+)/g))assert.ok(Number(m[1])<=220,'an animation of '+m[1]+' ms');
 assert.match(SRC,/function entering\(L\)\{\n\s*if\(!motionOn\(\)\)return;/);
});

test('a security review: own frames named for the worker, every landing placed, saved state checked',()=>{
 // finding 2: the worker binds a token to the desk's own connected frame for it (not a copy on another frame)
 assert.match(SRC,/frameFor\(token\)\{\s*[^\n]*life\.tokens\.get\(token\)[^\n]*\s*[^\n]*P\.frame\?\.isConnected\?P\.frame:null;\s*\}/);
 // a new document must say its own hello: one said by the page before it is forgotten on every frame load
 assert.match(SRC,/if\(P\.helloDoc!==d\)\{P\.hello=false;P\.helloDoc=null;\}\n  const path=pathOf\(href\);\n  if\(path&&stopped\(L,P,path\)\)return;/);
 // finding 1: a load and Canvas's own routing (arrived) are placed by the shared reader before they count
 assert.match(SRC,/function arrived\(L,P,path,raw\)\{\n  const pane=paneOf\(L,P\.id\);if\(!pane\|\|typeof path!=='string'\|\|!path\)return;\n  if\(stopped\(L,P,path\)\)return;/);
 assert.match(SRC,/const PathOf=\(\)=>root\.ReservePanePath;/);
 assert.match(SRC,/if\(c&&c\.quiz\)\{/);assert.match(SRC,/if\(c&&c\.assignment&&\(c\.odd\|\|!L\.extra\[P\.id\]\?\.live\|\|c\.assignment!==liveKey\(pane\)\)\)/);
 assert.match(SRC,/if\(!c\|\|c\.odd\|\|c\.block\)\{/);
 // finding 5: the live flag names the assignment
 assert.match(SRC,/frame\.setAttribute\('data-chd-live',liveKey\(pane\)\)/);assert.doesNotMatch(SRC,/setAttribute\('data-chd-live','1'\)/);
 // finding 6: nothing unsafe or still is framed; the record, back lists and content paths are checked
 assert.match(SRC,/if\(!safe\(pane\.url\|\|'\/'\)\|\|M\(\)\.stillOf\(pane\)\)\{refuse\(L,P,\{soft:true\}\);return false;\}/);
 assert.match(SRC,/M\(\)\.readRecord\(rec,\{origin:ORIGIN\(\)\}\)/);
 assert.match(SRC,/\(ex\.back\|\|\[\]\)\.filter\(b=>b&&safe\(b\.url\)\)/);
 assert.match(SRC,/const safe=path=>typeof path==='string'&&!!M\(\)\?\.safeUrl\?\.\(path,ORIGIN\(\)\);/);
 // the narrow cell: Canvas Harness's page dock keeps no room it does not have (Quick open over a pane)
 assert.match(SRC,/h\.classList\.toggle\('chd-desk-tight',!M\(\)\.dockFits\(r\.rect\.width\)\)/);
});

test('a pane that ends off Canvas once frames were seen to work (a session that ran out, sent to sign in elsewhere) does not mark framing refused',()=>{
 // a Canvas document read in a pane, or its hello, is the proof that this tab's frames work
 assert.match(SRC,/if\(!d\|\|!href\|\|href==='about:blank'\|\|\/\^chrome-error:\/i\.test\(href\)\)\{refuse\(L,P\);return;\}\n  L\.framedOk=true;/);
 assert.match(SRC,/sub\('chd-pane-hello',\(body,id,P\)=>\{\s*if\(!P\.frame\)return;\s*L\.framedOk=true;/);
 // only an unreadable end with no such proof marks the tab refused and keeps it for a day; after it, that pane alone falls back
 assert.match(SRC,/if\(!soft&&!L\.framedOk&&L\.framing!=='refused'\)\{L\.framing='refused';try\{root\.localStorage\.setItem\(M\(\)\.STORE\.framing/);
});

test('the desk goes live only on an assignment its reading view read and allowed (liveOn), never by default',()=>{
 // (the latest read of the address decides: a refusal drops a grant, and a read that allows it again lifts the refusal)
 assert.match(FLAT,/liveOff:\(\)=>\{const pane=paneOf\(L,id\);if\(pane\)\{const ex=L\.extra\[id\]=L\.extra\[id\]\|\|\{\};ex\.noLive=pane\.url;delete ex\.liveOk;delete ex\.autoLive;\}\}/);
 assert.match(FLAT,/liveOn:\(\)=>\{const pane=paneOf\(L,id\);if\(pane\)\{const ex=L\.extra\[id\]=L\.extra\[id\]\|\|\{\};ex\.liveOk=pane\.url;delete ex\.noLive;if\(ex\.autoLive===pane\.url\)\{delete ex\.autoLive;autoLive\(L,id,pane\.url\);\}\}\}/);
 // (no grant for this address, or a refusal: no Open live, and openLive opens a tab)
 assert.match(SRC,/const noLive=\(L,id\)=>\{const pane=paneOf\(L,id\),ex=L\.extra\[id\];return !pane\|\|ex\?\.noLive===pane\.url\|\|ex\?\.liveOk!==pane\.url;\};/);
 assert.match(SRC,/const canLive=\(L,id\)=>[^\n]*&&!noLive\(L,id\)&&/);assert.match(SRC,/if\(L\.framing==='refused'\|\|noLive\(L,id\)\|\|!liveKey\(pane\)\)\{openTab\(url\);return;\}/);
});

test('a live pane that goes to a page that is not its assignment loses its live mark, and Back never makes another assignment live',()=>{
 // Canvas's own move or a press in the frame (arrived): the mark and the frame's data-chd-live go
 const arrived=SRC.slice(SRC.indexOf('function arrived('),SRC.indexOf('function refuse('));
 assert.match(arrived,/if\(ex\.live&&!M\(\)\.liveStays\(liveKey\(pane\),clean\)\)\{delete ex\.live;P\.frame\?\.removeAttribute\?\.\('data-chd-live'\);\}/);
 // new content (Back included) keeps live only on the assignment the pane went live on, read from the pane before it
 const to=SRC.slice(SRC.indexOf('function toContent('),SRC.indexOf('function resolveFile('));
 assert.match(to,/const pane=paneOf\(L,id\),P=L\.panes\.get\(id\);/);
 assert.match(to,/if\(content\.kind!=='page'\|\|ex\.live&&!M\(\)\.liveStays\(liveKey\(pane\),c\.url\)\)delete ex\.live;/);
 assert.doesNotMatch(SRC,/kindOf\(c\.url\)!=='assignment'\)delete ex\.live/);
});

test('an outside tool a pane lands on, or a pane stopped on, becomes the tool still (Open in tab), never a frame',()=>{
 assert.match(SRC,/if\(c&&c\.tool\)\{try\{P\.frame\?\.contentWindow\?\.stop\(\);\}catch\{\}toContent\(L,P\.id,\{kind:'page',url:url\|\|pane\.url,title:pane\.title\},\{push:false\}\);return true;\}/);
 // (from a second Canvas Harness the still keeps Home one Back away and is not named Home; any other pane as before: no Back step)
 assert.match(SRC,/if\(M\(\)\.isQuizPath\(body\.path\)\|\|M\(\)\.isToolPath\(body\.path\)\)\{[\s\S]{0,420}?toContent\(L,id,\{kind:'page',url:body\.path,title:named\},\{push:home\|\|up\}\);\s*return;\s*\}/);
 {const at=SRC.indexOf("const home=secondHome(L,pane),up="),line=SRC.slice(at,SRC.indexOf(';',at)+1);assert.ok(at>0);
  const of=(o,body)=>new Function('L','pane','P','body','M','secondHome',line+'return {named,push:home||up};')({},o.pane,{hello:o.hello},body,()=>({isQuizPath:p=>/quizzes/.test(p)}),()=>!!o.home);
  const q='/courses/1/quizzes/5';
  assert.deepEqual(of({pane:{url:'/courses/1/modules',title:'Modules'},hello:true},{path:q,title:'Unit 1 quiz'}),{named:'Unit 1 quiz',push:true},'a link pressed on a page: its own words, the page one Back away');
  assert.deepEqual(of({pane:{url:'/courses/1/modules',title:'Modules'},hello:true},{path:q}),{named:'Quiz',push:true},'never the name of the page before');
  assert.deepEqual(of({pane:{url:q,title:'Unit 1 quiz'},hello:false},{path:q}),{named:'Unit 1 quiz',push:false},'opened by the desk: its name, nothing behind it');
  assert.deepEqual(of({pane:{url:'/',title:''},hello:true,home:true},{path:'/courses/1/external_tools/5'}),{named:'Tool',push:true});}
 // (a still is never framed: wantOf asks stillOf first)
 assert.match(SRC,/const why=M\(\)\.stillOf\(pane\);if\(why\)return 'still:'\+why;/);
});

test('the PDF view opening over a desk with work in a pane, or a live hand-in, asks with the Leave tray before the desk steps aside',()=>{
 assert.match(SRC,/listen\(root,'reserve-pdf-room',\(\)=>\{if\(L\.dead\)return;if\(L\.s&&pdfAsideOpen\(\)\)pdfRoom\(L\);else\{/);
 const at=SRC.indexOf('function pdfRoom(');assert.ok(at>0);const fn=SRC.slice(at,SRC.indexOf('\n }\n',at));
 assert.match(fn,/const list=M\(\)\.yieldList\(\{tabId:tabId\(L\),busy:busySet\(L\),live:/);
 assert.match(fn,/if\(!list\.length\)\{yieldNow\(\);return;\}/);
 // the same tray and words as Leave; asked once while the reader stays open
 assert.match(fn,/confirmTray\(L,[^;]*,\{list,yes:nameOf\('leave'\),no:'Stay',onYes:yieldNow\}\)/);assert.match(fn,/if\(L\.pdfAsked\)return;L\.pdfAsked=true;/);
});

test('on the tab page, a chosen file and Canvas\'s rich editor (its same-origin frame) count as typing; a sent form clears them',()=>{
 assert.match(SRC,/listen\(doc,'change',event=>typingSeen\(L,event,'input'\),true\);/);
 assert.match(SRC,/const textField=el=>[^\n]*\|password\|file\|\)\$\/i/);
 // (a file input's first value is none: a file chosen counts at once, however it came)
 assert.match(SRC,/if\(!L\.first\.has\(el\)\)\{L\.first\.set\(el,isFile\(el\)\?'':valueOf\(el\)\);if\(how==='focus'\)return;\}/);
 // the editor frame is watched once it is entered, by focus or by blur; never a pane of the desk (those are in its shadow)
 assert.match(SRC,/if\(el\?\.tagName==='IFRAME'\)\{hookEditor\(L,el\);return;\}/);
 assert.match(SRC,/const a=doc\.activeElement;if\(a\?\.tagName==='IFRAME'\)hookEditor\(L,a\);/);
 const hook=SRC.slice(SRC.indexOf('function hookEditor('),SRC.indexOf('function submitted('));
 assert.match(hook,/L\.listen\(inner,'input',event=>typingSeen\(L,event,'input'\),true\);/);assert.match(hook,/L\.listen\(inner,'focusin',event=>typingSeen\(L,event,'focus'\),true\);/);
 assert.match(SRC,/if\(!el\.isConnected\|\|form\?\.contains\?\.\(el\)\|\|el\.ownerDocument!==doc\)L\.tabBusy\.delete\(el\);/);
});

test('framing refused: Canvas\'s menu pressed while a Picker or a page pane is focused leaves by the desk\'s own path (ask, save), never straight',()=>{
 const to=SRC.slice(SRC.indexOf('function toFocused('),SRC.indexOf('function inPlace('));
 assert.match(to,/if\(L\.framing==='refused'&&\(c\.kind==='page'&&!c\.still\|\|c\.kind==='home'\)\)\{leaveTo\(L,path\);return;\}/);
 assert.doesNotMatch(to,/location\.assign/,'never straight to the page');
});

test('a pane that goes to another page forgets the last page\'s scroll: the welcome never scrolls a new page to an old place',()=>{
 const arrived=SRC.slice(SRC.indexOf('function arrived('),SRC.indexOf('function refuse('));
 assert.match(arrived,/if\(clean!==pane\.url&&!Bus\(\)\.samePage\(clean,pane\.url\)\)\{\n(?: *\/\/[^\n]*\n)?   const ex=L\.extra\[P\.id\]=L\.extra\[P\.id\]\|\|\{\};delete ex\.scroll;/);
 const to=SRC.slice(SRC.indexOf('function toContent('),SRC.indexOf('function resolveFile('));
 assert.match(to,/if\(c\.url!==pane\.url\)delete ex\.scroll;/);
 // (what the welcome brings back is only ever this page's)
 assert.match(SRC,/const sc=L\.extra\[id\]\?\.scroll;/);
});

test('every listener the desk puts on the window for a drag is kept, and the end of the desk or its stop ends a drag under way',()=>{
 assert.match(SRC,/drags:new Set\(\)/);
 const adds=(SRC.match(/root\.addEventListener\('pointermove'/g)||[]).length;
 assert.equal(adds,3,'the rail, a divider, a tag');assert.equal((SRC.match(/L\.drags\.add\(/g)||[]).length,adds+1,'each drag is kept, and the strap\'s held arrow key');
 for(const name of ['railDrag','dividerDown','titleDown']){const at=SRC.indexOf('function '+name+'(');const fn=SRC.slice(at,SRC.indexOf('\n }\n',at));assert.match(fn,/L\.drags\.add\(/,name);assert.match(fn,/L\.drags\.delete\(/,name);}
 const end=SRC.slice(SRC.indexOf('function endDesk('),SRC.indexOf('function resized('));assert.match(end,/endDrags\(L\);/);
 const stop=SRC.slice(SRC.indexOf('function stop()'),SRC.indexOf('const timer=(L,fn,ms)'));assert.match(stop,/endDrags\(L\);/);
 // Home's Split press is heard through the desk's own listeners, so the feature's stop takes it away
 const home=SRC.slice(SRC.indexOf('function syncHomeSplit('),SRC.indexOf('\n }\n',SRC.indexOf('function syncHomeSplit(')));
 assert.match(home,/L\.listen\(r,'click',/);assert.doesNotMatch(home,/r\.addEventListener\('click'/);
});

// the desk's own functions, with stand-ins for the page around them: one side that shows a framed Canvas page
function side({typed=true,back=[],url='/courses/5/discussion_topics/9'}={}){
 const Bus=require('../extension/multitask-bus.js'),Path=require('../extension/pane-path.js'),Model=require('../extension/desk-model.js'),O='https://school.instructure.com';
 const names=['toContent','goBack','closePane','isBusy','setBusy','wireBus','askTurn','confirmTray','destroyBody'],lines=['const docOf=','const pageBusy='];
 const cut=name=>{const at=SRC.indexOf('\n function '+name+'(');return SRC.slice(at,SRC.indexOf('\n }\n',at)+3);},line=start=>{const at=SRC.indexOf('\n '+start);return SRC.slice(at,SRC.indexOf('\n',at+1));};
 const seen={asked:null,hears:{},framed:1},page=path=>({location:{href:O+path,replace(u){seen.sent=u;}},stop(){}});
 const frame={contentDocument:{},contentWindow:page(url),setAttribute(){},removeAttribute(){},remove(){seen.framed=0;}},el={dataset:{},innerHTML:''};
 const P={id:'b',frame,token:'t',bodyKind:'frame',state:'loaded',hello:true,busy:false,busyDoc:null,kBusy:false,handing:false,handle:null,tag:{querySelector:s=>({pressed:s})}};
 const L={dead:false,extra:{a:{tab:true},b:{back},c:{}},panes:new Map([['b',P]]),clips:[],framing:'ok',tokens:new Map(),looks:new Map(),bus:{on:(t,f)=>{seen.hears[t]=f;},remove(){}},
  s:{panes:[{id:'a',kind:'home',url:'/'},{id:'b',kind:'page',url,title:'Week 3 discussion'},{id:'c',kind:'home',url:'/?reserve=open'}],focus:'b',recent:['b','a','c']}};
 const nothing=['showCover','untimer','schedulePaint','paint','resolveFile','focusPane','refuse','dropRec','hideStill','hideCover','welcome','pump','arrived','uncover','setTitle','paneKey','holdSent','scheduleSave','splitCard','openStudio','setFace','paintLooks','routeReq'];
 const env={M:()=>Model,Bus:()=>Bus,Lay:()=>({replace:(s,id,c)=>({...s,panes:s.panes.map(p=>p.id===id?{...p,...c}:p)}),focus:s=>s}),ORIGIN:()=>O,abs:p=>O+p,safe:()=>true,
  pathOf:h=>h.slice(O.length),placed:p=>Path.classify(new URL(p,O).pathname,new URL(p,O).search),paneOf:(L,id)=>L.s.panes.find(p=>p.id===id)||null,engineContent:c=>({kind:c.kind,url:c.url||'',title:c.title||''}),
  framed:p=>p.kind==='page'&&!Model.stillOf(p),liveKey:()=>'',secondHome:()=>false,tabTyping:()=>false,tabId:()=>'a',timer:()=>0,frameReadable:()=>true,draw:()=>'',E:String,titleOf:(L,p)=>p.title,
  openTray:(L,type,anchor,html,o)=>{seen.asked={anchor,html};L.tray={el};},...Object.fromEntries(nothing.map(n=>[n,()=>{}]))};
 const F=new Function(...Object.keys(env),lines.map(line).join('\n')+names.map(cut).join('\n')+'\nreturn {'+names.join(',')+'};')(...Object.values(env));
 F.wireBus(L);if(typed)seen.hears['chd-pane-typing']({on:true},{pane:'b'});
 return {L,P,F,seen,frame,shows:()=>L.s.panes[1],hear:(type,body)=>seen.hears[type](body,{pane:'b'}),press:yes=>{const fn=L.tray.yes;L.tray=null;seen.asked=null;if(yes)fn();},words:()=>seen.asked?.html.replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').trim()};
}

test('a press that would take away the page something is typed in asks first; with nothing typed it goes on at once',()=>{
 const ways={'an assignment link':[f=>f.hear('chd-pane-handin',{path:'/courses/5/assignments/77',title:'Lab 2',how:'click'}),'/courses/5/assignments/77'],
  'a quiz link':[f=>f.hear('chd-pane-full',{path:'/courses/5/quizzes/4',title:'Quiz 4'}),'/courses/5/quizzes/4'],
  'Back to a reading view':[f=>f.F.goBack(f.L,'b'),'/courses/5/assignments/70',[{kind:'reading',url:'/courses/5/assignments/70',title:'Essay'}]],
  'Back to a Canvas page':[f=>f.F.goBack(f.L,'b'),'/courses/5/pages/a',[{kind:'page',url:'/courses/5/pages/a',title:'Notes'}]]};
 for(const [name,[press,to,back=[]]] of Object.entries(ways)){
  const f=side({back:structuredClone(back)});press(f);
  assert.equal(f.words(),'Week 3 discussion Leave page Stay',name);assert.equal(f.seen.framed,1,name+': the page is still there');assert.equal(f.seen.sent,undefined);
  assert.equal(f.shows().url,'/courses/5/discussion_topics/9');assert.deepEqual(f.L.extra.b.back,back,name+': its way back is as it was');
  f.press(false);assert.equal(f.F.isBusy(f.L,'b'),true);assert.equal(f.seen.framed,1);
  press(f);f.press(true);assert.equal(f.shows().url,to,name);assert.equal(f.seen.framed,0,'the page goes for good: Canvas asks nothing on top');assert.equal(f.seen.sent,undefined);
  assert.equal(f.F.isBusy(f.L,'b'),false);
  assert.equal(f.L.extra.b.back.length,name.startsWith('Back')?0:1,name+': one step on the way back');
  const plain=side({typed:false,back:structuredClone(back)});press(plain);assert.equal(plain.seen.asked,null,name+', nothing typed');assert.equal(plain.shows().url,to);
 }
 // Canvas's own routing is at the page already: what was typed is gone, and the page may not stay
 const landed=side();landed.frame.contentWindow.location.href='https://school.instructure.com/courses/5/quizzes/4';landed.hear('chd-pane-full',{path:'/courses/5/quizzes/4'});
 assert.equal(landed.seen.asked,null);assert.equal(landed.shows().url,'/courses/5/quizzes/4');
});

test('the typing mark goes with the page that was typed in, and typing in the next page marks it again',()=>{
 const f=side();assert.equal(f.F.isBusy(f.L,'b'),true);
 f.F.closePane(f.L,'b');assert.equal(f.words(),'Week 3 discussion Close Keep');f.press(false);
 f.frame.contentDocument={};assert.equal(f.F.isBusy(f.L,'b'),false,'another document is in the side');
 f.hear('chd-pane-typing',{on:true});assert.equal(f.F.isBusy(f.L,'b'),true);f.hear('chd-pane-typing',{on:false});assert.equal(f.F.isBusy(f.L,'b'),false);
 f.hear('chd-pane-typing',{on:true});f.F.destroyBody(f.L,f.P);assert.equal(f.P.busy,false,'its body gone, the mark is gone');
});

test('a live hand-in that sent its form is held as busy until its next document arrives, and what would reload the tab asks about live panes',()=>{
 // the hold is a mark of its own, set only for a live pane with a frame; typing's "off" (setBusy) does not touch it
 assert.match(SRC,/sub\('chd-pane-submit',\(body,id,P\)=>\{setBusy\(L,id,false,'frame'\);if\(P\?\.frame&&L\.extra\[id\]\?\.live===true\)holdSent\(L,P\);\}\);/);
 const set=SRC.slice(SRC.indexOf('function setBusy('),SRC.indexOf('const SENT_HOLD='));assert.doesNotMatch(set,/handing/);
 assert.match(SRC,/return !!\(P\.busy\|\|P\.kBusy\|\|P\.handing\|\|k\);/);
 // it remembers the document the form went from, and has a cap
 const hold=SRC.slice(SRC.indexOf('function holdSent('),SRC.indexOf('function dropSent('));
 assert.match(hold,/now=P\.frame\?\.contentDocument\|\|null/);assert.match(hold,/P\.handing=true;P\.handDoc=now;P\.handTimer=timer\(L,\(\)=>\{P\.handTimer=0;dropSent\(L,P\);\},SENT_HOLD\);/);
 assert.match(SRC,/const SENT_HOLD=180000;/);
 // it ends on ANOTHER document in that frame (a late load of the same one does not end it), and when the body goes
 const loaded=SRC.slice(SRC.indexOf('function frameLoaded('),SRC.indexOf('function arrived('));
 assert.match(loaded,/if\(P\.handing&&d!==P\.handDoc\)dropSent\(L,P\);/);
 assert.ok(loaded.indexOf('if(P.handing&&d!==P.handDoc)')<loaded.indexOf('refuse(L,P);return;'),'a refusal ends it too');
 const gone=SRC.slice(SRC.indexOf('function destroyBody('),SRC.indexOf('function destroyBody(')+260);
 assert.match(gone,/untimer\(L,P\.handTimer\);P\.handTimer=0;P\.handing=false;P\.handDoc=null;/);
 // the reloaders' question: busy panes, or any live hand-in
 assert.match(SRC,/busy\(\)\{return !!life&&\(busyAny\(life\)\|\|liveAny\(life\)\);\},/);
 assert.match(SRC,/const liveAny=L=>!!L\.s&&L\.s\.panes\.some\(p=>L\.extra\[p\.id\]\?\.live===true\);/);
 // (the second hand-in: liveOf reads isBusy, so a held pane is not swapped out; the model's rule is desk-model's test)
 assert.match(SRC,/busy:isBusy\(L,p\.id\),key:liveKey\(p\)\}\)\);\s*return M\(\)\.liveDecision\(\{id,panes,tabLive:kindOf\(here\(\)\)==='assignment',key:liveKey\(paneOf\(L,id\)\),tabKey:/);
});

// a second Canvas Harness in a pane: its presses stay in it, Home from it changes nothing, and its tag is its tab
test('a press from a second Canvas Harness is taken by that pane (desk-model pressFrom); Home from it changes nothing; other panes route as before',()=>{
 const route=SRC.slice(SRC.indexOf('function routeReq('),SRC.indexOf('const listSender='));
 assert.match(route,/const from=req\.from\?\?null,fromPane=paneOf\(L,from\);\n  const press=M\(\)\.pressFrom\(\s*fromPane&&\{kind:fromPane\.kind,url:fromPane\.url,tab:L\.extra\[from\]\?\.tab===true,pin:L\.extra\[from\]\?\.pin===true,busy:isBusy\(L,from\)\},\s*content,\s*req\.what==='harness'\);\n  if\(press==='none'\)return true;\n  if\(content\.kind==='tab'\)\{focusPane\(L,tabId\(L\),\{keys:true\}\);return true;\}/);
 // (after the refused check: framing refused, a press that needs a frame is left to the browser as before)
 assert.ok(route.indexOf("if(L.framing==='refused'&&needsFrame)return false;")<route.indexOf("if(press==='here'){toContent(L,from,content,{push:true,from});return true;}"));
 assert.ok(route.indexOf("if(press==='here')")<route.indexOf('B.route('),'taken before the routing rules');
 // a second Canvas Harness asked for is looked for at its own address
 assert.match(route,/B\.route\([^;]*path:req\.what==='harness'\?content\.url:path,what,/);
 // the entry and the strip's Home keep their way: a path with its what goes to routeReq, Home is the strip's Home
 // (a second Canvas Harness an entry asks for takes the focus, as the Picker did; any other path keeps the focus where it was)
 assert.match(SRC,/if\(typeof w\.path==='string'&&w\.path\)return routeReq\(L,\{path:w\.path,what:w\.what\|\|'link',from:tab,title:w\.title,focus:w\.what==='harness'\}\);/);
 assert.match(SRC,/else if\(r\.action==='new'\)\{taker=openPane\(L,content,\{beside:from\?\?L\.s\.focus,hint:r\.side,focus:!!req\.focus,from\}\);\}/);
 // a framed pane is recorded as what it shows: Home that walked to a Canvas page is a page, a page that walked to '/' is Home;
 // the tab pane and every other kind keep theirs
 assert.match(SRC,/const kind=!L\.extra\[P\.id\]\?\.tab&&\(pane\.kind==='home'\|\|pane\.kind==='page'\)\?\(M\(\)\.isHomePath\(clean\)\?'home':'page'\):pane\.kind;/);
 assert.match(SRC,/L\.s=Lay\(\)\.replace\(L\.s,P\.id,\{kind,url:clean,ref:pane\.ref,title:\(kind===pane\.kind\?title:kind==='home'\?M\(\)\.homeName\(clean\):pageTitle\(raw\)\)\|\|pane\.title\}\);/);
 assert.match(SRC,/if\(kind==='home'&&!L\.entering\)\{homePress\(L\);return true;\}/);
 assert.match(SRC,/else if\(r\.action==='open'\)openPane\(L,\{kind:'home',url:'\/\?reserve=open',title:'Home'\},\{beside:L\.s\.focus,focus:true\}\);/);
});

test('a second Canvas Harness\'s tag is the name of the tab its address shows, never the page\'s "Dashboard", and follows its tab without Back entries',()=>{
 assert.match(SRC,/const secondHome=\(L,pane\)=>!!pane&&pane\.kind==='home'&&!L\.extra\[pane\.id\]\?\.tab&&M\(\)\.isHomePath\(pane\.url\);/);
 const titles=SRC.slice(SRC.indexOf('const titleOf='),SRC.indexOf('// ---------------------------------------------------------------- dividers'));
 assert.ok(titles.indexOf('if(secondHome(L,pane))return M().homeName(pane.url);')>0&&titles.indexOf('if(secondHome(L,pane))')<titles.indexOf('if(pane.title)return pane.title;'),'named from its address before any stored title');
 const arrived=SRC.slice(SRC.indexOf('function arrived('),SRC.indexOf('function refuse('));
 assert.match(arrived,/const title=secondHome\(L,\{\.\.\.pane,url:clean\}\)\?M\(\)\.homeName\(clean\):pageTitle\(raw\);/);
 assert.match(arrived,/if\(!P\.sent&&!M\(\)\.homeMove\(pane,clean\)\)ex\.back=M\(\)\.pushBack\(/);
 // (the address the pane's Home writes comes as an ordinary in-page move, and the tag is drawn again for it)
 assert.match(SRC,/sub\('chd-pane-nav',\(body,id,P\)=>arrived\(L,P,body\.path,body\.title\)\);/);
 assert.match(SRC,/function setTitle\(L,id,text\)\{\n  const pane=paneOf\(L,id\);if\(!pane\|\|L\.extra\[id\]\?\.tab\|\|secondHome\(L,pane\)\)return;/);
});

// Split is another browser tab of Canvas Harness, not one assignment beside Home.
test('Split opens a second Canvas Harness on Home at once; the Picker when panes wait to come back, framing is refused or Home is off; with Split up, Split opens its card',()=>{
 assert.match(SRC,/const splitWith=L=>L\.yielded\|\|L\.framing==='refused'\|\|framingCached\(\)\|\|F\(\)\?\.enabled\?\.\('dashboard'\)===false\?\{kind:'picker'\}:\{path:M\(\)\.harnessUrl\('work'\),what:'harness'\};/);
 const enter=SRC.slice(SRC.indexOf('async function splitEnter('),SRC.indexOf('// open what an entry asks for'));
 assert.match(enter,/if\(L\.s\|\|!canEnter\(L\)\)return false;\n  const w=splitWith\(L\);\n  if\(await enter\(L,\{with:w\}\)\)return true;\n  return w\.kind==='picker'\|\|L\.s\|\|!canEnter\(L\)\?false:enter\(L,\{with:\{kind:'picker'\}\}\);/,'a second Canvas Harness that could not be opened falls back to the Picker');
 // the three ways into Split: its key, the chip on a Canvas page, Home's own bar (with Split up the key adds
 // a side, and a Split button opens Split's card under it)
 assert.match(SRC,/if\(M\(\)\.keyIs\(event,split\)\)\{\n[^\n]*\n   if\(!L\.s&&typingIn\(event\)\)return;\n   event\.preventDefault\(\);event\.stopPropagation\(\);\n   if\(L\.s\)addSide\(L\);else void splitEnter\(L\);/);
 assert.match(SRC,/shadow\.addEventListener\('click',\(\)=>splitPress\(L,host\)\);/);
 assert.match(SRC,/if\(b&&life===L\)\{event\.preventDefault\(\);splitPress\(L,b\);\}/);
 assert.match(SRC,/function splitPress\(L,el\)\{\n  if\(life!==L\|\|L\.dead\)return;\n  if\(L\.s\)\{splitCard\(L,el\.getBoundingClientRect\(\),tabId\(L\)\);return;\}\n  if\(canEnter\(L\)\)void splitEnter\(L\);/);
 // nothing else enters with a bare Picker but the fallback, Open beside's chips and the panes that stepped aside
 assert.equal((SRC.match(/enter\(L,\{with:\{kind:'picker'\}\}\)/g)||[]).length,1);
 assert.match(SRC,/if\(L\.yielded&&w\.kind==='picker'\)\{L\.yielded=false;restore\(L\);if\(L\.s\)return true;\}/,'Split after the PDF view brings the same panes back');
 // (Add a side gives what Split gives: a second Canvas Harness, or the Picker where Split would give one)
 assert.match(SRC,/function sideContent\(L\)\{const w=splitWith\(L\);return w\.kind==='picker'\?\{kind:'picker',url:'',title:'Picker'\}:\{kind:'home',url:w\.path,title:'Home'\};\}/);
 assert.doesNotMatch(SRC,/function addPage\(/);
});
test('a PDF pane\'s own Fill the window button fills the desk, and pressed again brings all panes back',()=>{
 assert.match(SRC,/onWide:\(\)=>L\.s\?\.wide&&L\.s\.focus===P\.id\?allPanes\(L\):wideOf\(L,P\.id\),/);
 // (the reader is told which way it stands, so its button reads pressed while the pane fills the desk)
 assert.match(SRC,/const w=!!fit\.wide&&p\.id===L\.s\.focus;\s*if\(P\.sentWide!==w\)\{P\.sentWide=w;try\{P\.handle\.setWide\(w\);\}catch\{\}\}/);
});
test('a PDF pane made again is told again whether it fills the desk; Back brings a PDF back with its file',()=>{
 // (the desk tells a pane only when the value changes; a body made again starts unknown)
 assert.match(SRC,/function destroyBody\(L,P\)\{[\s\S]{0,700}delete P\.sentWide;/);
 // (and a new reader is told at once, by the same test paint uses: after Back no paint may follow)
 assert.match(SRC,/function loadPdf\(L,P,pane\)\{[\s\S]{0,1400}\{const w=!!L\.fit\?\.wide&&P\.id===L\.s\?\.focus;P\.sentWide=w;try\{P\.handle\?\.setWide\?\.\(w\);\}catch\{\}\}/);
 // (the entry put on the list keeps the file info, read before it is replaced; Back asks the model what to bring)
 assert.match(SRC,/if\(push\)\{const ex=L\.extra\[id\]=L\.extra\[id\]\|\|\{\};ex\.back=M\(\)\.pushBack\(ex\.back,\{kind:pane\.kind,url:pane\.url,title:pane\.title,info:ex\.info\}\);\}\n  const c=engineContent\(content\)/);
 assert.match(SRC,/function goBack\(L,id\)\{[\s\S]{0,900}if\(last\.kind==='pdf'\)\{toContent\(L,id,M\(\)\.backContent\(last\)\|\|\{kind:'page',url:last\.url,title:last\.title\|\|''\},\{push:false\}\);return;\}\n  toContent\(L,id,\{kind:hand\?'reading':last\.kind/);
});
// (every side is the whole Canvas Harness, its dock, corner button and drawer included. Left out are the
//  machine notice, which the tab shows once, and Make it yours, which shows only while the tab is Home: it opens the
//  tab's one studio, over the bus)
test('Home in a pane keeps its own bar, search, course list, dock, corner button and Undo slips: only the machine notice, and Make it yours while the tab is not Home, are left out',()=>{
 const content=fs.readFileSync(path.join(__dirname,'../extension/content.js'),'utf8');
 const m=content.match(/if\(paneHome\)\{\s*const paneCSS=document\.createElement\('style'\);\s*paneCSS\.textContent='([^']*)';\s*root\.append\(paneCSS\);\s*\}/);
 assert.ok(m,'the pane rule');
 assert.equal(m[1],'.rd-machine-notice{display:none!important}:host(:not([data-chd-studio])) .rd-toolbar [data-rd-action="settings"]{display:none!important}');
 for(const kept of ['.rd-dock','.rd-corner-button','.rd-drawer-native'])assert.ok(!m[1].includes(kept),kept+' is not hidden in a pane');
 // (Make it yours is not built at all in a pane: no dock object, no markup. Drawn closed, its Calendar feed group read the feed link)
 const dash=fs.readFileSync(path.join(__dirname,'../extension/dashboard.js'),'utf8'),dock=fs.readFileSync(path.join(__dirname,'../extension/settings-dock.js'),'utf8');
 assert.match(dash,/const settingsDock=root\.ReserveSite\?\.pane\?\.\(\)===true\?\s*null:\s*root\.ReserveSettingsDock\?\.createDock\(/);
 assert.match(dock,/function render\(c\)\{\n(?:  \/\/[^\n]*\n)*  if\(root\.ReserveSite\?\.pane\?\.\(\)===true\)return '';/);
 for(const kept of ['.rd-search','.rd-tools','.rd-course-rail','.rd-drawer-button','.rd-mobile-course','.rd-toast-dock'])assert.ok(!m[1].includes(kept),kept+' is not hidden in a pane');
 // (customization runs in every side, so each wears the whole look; the studio is still one for the tab: the side's
 //  Make it yours asks the desk, and pane-client marks the host only while the tab is Home)
 const feats=fs.readFileSync(path.join(__dirname,'../extension/features.js'),'utf8');
 assert.match(feats,/const PANE_OFF=Object\.freeze\(\['canvas-nav','desk','pony'\]\);/);
 const client=fs.readFileSync(path.join(__dirname,'../extension/pane-client.js'),'utf8');
 assert.match(client,/end\.on\('chd-shell-tab',/);assert.match(client,/data-chd-studio/);
 assert.match(SRC,/sub\('chd-pane-studio',\(\)=>openStudio\(L\)\);/);
 assert.match(SRC,/function openStudio\(L\)\{\n  if\(!tabIsHome\(\)\)return;/);
});

test('the shadow root is open and the host lets presses through to the tab page except on its pieces',()=>{
 assert.match(SRC,/attachShadow\(\{mode:'open'\}\)/);
 assert.match(SRC,/host\.id='chd-desk'/);
 assert.match(SRC,/position:fixed;inset:0;z-index:2147482000;contain:layout style;pointer-events:none/);
 assert.match(SRC,/\.layer\{position:fixed;inset:0;pointer-events:none/);
 // (no strip; Split's card is a .tray)
 assert.doesNotMatch(SRC,/'\.strip\{/);
 for(const piece of ['.sheet{','.divider{','.tray{','.clip{','.rail{'])assert.ok(SRC.includes(piece)&&new RegExp(piece.replace(/[.{]/g,'\\$&')+'[^}]*pointer-events:auto').test(SRC),piece+' takes presses');
});

// ---------------------------------------------------------------- the Split revamp
// One product in every side, with no seam:
// no strip above the sides; each side's own bar carries Split, which opens Split's card under it; one slim strap a side.
test('Split revamp: with Split off the Split button is the markup it was; while Split is up it is shown and pressed, and opens the card',()=>{
 const html=SRC.slice(SRC.indexOf('function splitHTML('),SRC.indexOf('\n }\n',SRC.indexOf('function splitHTML(')));
 // (off: no aria-pressed, no data-on, the plain drawing: byte for byte the button without Split)
 assert.match(html,/'"'\+\(up\?' aria-pressed="true"':''\)\+\(show\?'':' style="display:none"'\)\+'><span'\+\(up\?' data-on="true"':''\)\+' style="display:inline-grid;width:20px;height:20px;--mt-on:currentColor;--mt-ink:currentColor" aria-hidden="true">'\+draw\('split',up\)\+'<\/span><span>'\+E\(nameOf\('split'\)\)\+'<\/span><\/button>';/);
 assert.match(SRC,/function splitShown\(L\)\{return !!L\.s\|\|canEnter\(L\);\}/);
 // (a side's own Split: the side says where its button is, the desk draws the card there in that side's card colours)
 assert.match(FLAT,/sub\('chd-pane-split',\(body,id,P\)=>\{const f=P\?\.frame\?\.getBoundingClientRect\?\.\(\);if\(!f\|\|!P\.shown\)return;const x=f\.left\+body\.x,y=f\.top\+body\.y;splitCard\(L,\{left:x,top:y,right:x\+body\.w,bottom:y\+body\.h\},id\);\}\);/);
 const card=SRC.slice(SRC.indexOf('function splitCard('),SRC.indexOf('function openStudio('));
 assert.match(card,/if\(L\.tray\?\.type==='split'&&L\.tray\.from===from\)\{closeTray\(L\);return;\}/,'a second press on the same Split closes it');
 assert.match(card,/const top=\(sideFits\(L\)\?item\('add-side','add-page'\):''\)\+\(neighbour\(L,from\)\?item\('swap-sides','swap'\):''\);/,'Add a side only where one more side shows, Swap only where another side stands beside');
 assert.match(SRC,/case 'swap-sides':return void swapSide\(L\);/);assert.match(SRC,/const next=Lay\(\)\.swap\(L\.s,n\.id,n\.other\);/);
 assert.match(card,/\.filter\(p=>p\.fits\|\|p\.current\)/,'a layout drawing only where it shows every side');
 assert.match(card,/item\('leave','leave'\)/);
 assert.match(card,/vars:\{'--card-paper':look\.card,'--card-ink':look\.cardInk\}/);
 assert.ok(SRC.includes("const SIDE_LAYOUTS=Object.freeze({side:'layout-side-by-side',three:'layout-three-columns',stack:'layout-stacked'});"),'Two columns, Three columns, Two rows');
});

test('Split revamp: one strap a side (name tag, Back, Keep, Wide, Close), the last one also Add a side; Keep sends presses beside',()=>{
 const tag=SRC.slice(SRC.indexOf('function paintTag('),SRC.indexOf('function lastSide('));
 assert.match(tag,/const add=last&&!wide&&sideFits\(L\);/,'Add a side on the last strap, only where it would show');
 assert.match(tag,/if\(!inMore\.has\('pin'\)\)out\+=ctl\('pin',nameOf\('pin'\),\{pressed:!!ex\.pin\}\);/,'Keep on every strap, the tab\'s too');
 assert.match(tag,/if\(!isTab\)out\+=ctl\('close',nameOf\('close'\)\);/,'no Close on the tab\'s own side');
 assert.doesNotMatch(tag,/'follow'/,'Send to side is gone from the strap');
 assert.match(SRC,/function togglePin\(L,id\)\{\n  const ex=L\.extra\[id\]=L\.extra\[id\]\|\|\{\};if\(ex\.pin\)delete ex\.pin;else ex\.pin=true;\n  const P=L\.panes\.get\(id\);if\(P\?\.frame&&P\.hello\)try\{L\.bus\.send\(id,'chd-shell-settings',\{links:linksOf\(L,id\)\}\);\}catch\{\}/);
 // the divider is the PDF view's: no tray; a double press and Enter even the sides
 assert.doesNotMatch(SRC,/function dividerTray\(|function hoverGrip\(|function layoutTray\(/);
 assert.match(SRC,/shadow\.addEventListener\('dblclick',event=>\{const d=event\.composedPath\(\)\.find\(n=>isDivider\(L,n\)\);if\(d\)even\(L,d\.dataset\.divider\);\}\);/);
});

test('Split revamp: a side wears its own look; the desk paints it only when it changes; Make it yours from a side opens the tab\'s studio',()=>{
 const client=fs.readFileSync(path.join(__dirname,'../extension/pane-client.js'),'utf8');
 assert.match(client,/const key=look\.paper\+look\.ink\+look\.dark\+\(look\.mark\|\|''\);if\(key===lookSent\)return;lookSent=key;send\('chd-pane-look',look\);/,'said only when it changes');
 assert.match(client,/if\(studio&&tabHome\)\{event\.preventDefault\(\);event\.stopImmediatePropagation\(\);send\('chd-pane-studio',\{\}\);\}/);
 assert.match(FLAT,/sub\('chd-pane-look',\(body,id\)=>\{const was=L\.looks\.get\(id\),now=\{paper:body\.paper,ink:body\.ink,dark:body\.dark,card:body\.card,cardInk:body\.cardInk,\.\.\.\(body\.mark\?\{mark:body\.mark\}:\{\}\)\};if\(was&&JSON\.stringify\(was\)===JSON\.stringify\(now\)\)return;/);
 // (a scene that draws everything square, New Year: one side's Home saying so gives the whole desk the shape)
 assert.match(SRC,/mark=look\.mark\|\|\[\.\.\.L\.looks\.values\(\)\]\.find\(l=>l\.mark\)\?\.mark\|\|''/);assert.match(SRC,/L\.layer\.toggleAttribute\('data-square',!!mark\)/);
 for(const part of ['.title','.tray','.btn','.divider .strap','.grip','.rail b'])assert.ok(SRC.includes(".layer[data-square]")&&new RegExp('\\.layer\\[data-square\\][^{]*'+part.replace(/[.]/g,'\\.')).test(SRC),part+' has its square form');
 // (the side's stand-in desk draws Split pressed, the desk's own button while Split is up)
 assert.match(client,/toolbarHTML\(\)\{const name=Art\(\)\?\.name\?\.\('split'\)\|\|'Split',art=Art\(\)\?\.svg\?\.\('split',\{chosen:true\}\)\|\|'';/);
 assert.match(client,/aria-pressed="true"/);
});

test('Split: no side has a button floating over its page; its strap carries Canvas, Home and Tools',()=>{
 const B=require('../extension/multitask-bus.js');
 // a page with Canvas Harness Home up, with Canvas's own page up, and with neither
 const pressed=[],btn=(name,hidden=false)=>({hidden,click(){pressed.push(name);}});
 const page=({home=false,corner=true,dock=null}={})=>{
  const rd={getClientRects:()=>home?[1]:[],querySelector:q=>q==='.rd-corner-button'&&corner?corner===true?(page.c=page.c||btn('corner')):corner:null};
  const host={hidden:!home,shadowRoot:{querySelector:q=>q==='.rd'?rd:q==='.rd-corner-button'?rd.querySelector(q):null}};
  const d=dock&&{hidden:false,shadowRoot:{querySelectorAll:()=>dock}};
  return {document:{getElementById:id=>id==='reserve-companion-host'?host:id==='reserve-companion-dock'?d:null}};
 };
 assert.deepEqual(B.faceOf(page({home:true})),{face:'home',tools:false});
 assert.deepEqual(B.faceOf(page({dock:[btn('ch'),btn('tools')]})),{face:'canvas',tools:true});
 assert.deepEqual(B.faceOf(page({dock:[btn('ch',true),btn('tools')]})),{face:'none',tools:true},'Home off: no way to it is drawn');
 assert.deepEqual(B.faceOf(page({})),{face:'none',tools:false});
 assert.equal(B.pressFace(page({home:true}),'face'),true);
 const canvas=page({dock:[btn('ch'),btn('tools')]});
 assert.equal(B.pressFace(canvas,'face'),true);assert.equal(B.pressFace(canvas,'tools'),true);
 assert.equal(B.pressFace(page({home:true}),'tools'),false,'Home has Tools in its own bar');
 assert.equal(B.pressFace(page({}),'face'),false);
 assert.deepEqual(pressed,['corner','ch','tools']);
 // the page's own buttons step aside in every side: a framed side from its first paint, the tab's own for as long as Split is up
 const content=fs.readFileSync(path.join(__dirname,'../extension/content.js'),'utf8'),css=fs.readFileSync(path.join(__dirname,'../extension/refresh.css'),'utf8');
 assert.match(content,/if\(globalThis\.ReserveSite\?\.pane\?\.\(\)===true\)dock\.setAttribute\('data-chd-side',''\);/);
 assert.match(content,/:host\(\[data-chd-side\]\) \.reserve-dock-button\{display:none!important\}/);
 assert.match(content,/if\(paneHome\)\{host\.setAttribute\('data-ch-pane',''\);host\.setAttribute\('data-chd-side',''\);\}/);
 assert.match(css,/:host\(\[data-chd-side\]\) \.rd\.rd > \.rd-corner-button \{ display: none; \}/);
 const end=SRC.slice(SRC.indexOf('function endDesk('),SRC.indexOf('function resized('));
 assert.match(end,/for\(const id of SIDE_HOSTS\)doc\.getElementById\(id\)\?\.removeAttribute\?\.\('data-chd-side'\);L\.faces\.clear\(\);/,'Split down: the buttons are back');
 // the strap: Canvas on Home, Home on a Canvas page, the drawing alone where the names do not fit
 const tag=SRC.slice(SRC.indexOf('function paintTag('),SRC.indexOf('function lastSide('));
 assert.match(tag,/face=shows\?\.face==='home'\?'canvas':shows\?\.face==='canvas'\?'home':null,tools=!!shows\?\.tools;/);
 assert.match(tag,/\(alone\?' aria-label="'\+E\(label\)\+'"':''\)/,'a drawing alone keeps its name');
});

test('Add a side stands whichever side was pressed last: in a 984 px window it goes under the right side from either',()=>{
 const at=SRC.indexOf(' function planSide(L){'),body=SRC.slice(at,SRC.indexOf(' function sideFits(L)',at));assert.ok(at>0);
 const M=require('../extension/desk-model.js'),Lay=require('../extension/multitask-layout.js'),X={p1:{tab:true}},desk={width:984,height:931,tabIsHome:true};
 const plan=new Function('M','Lay','deskOf','engineContent','sideContent','cellOf',body+';return planSide;')(()=>M,()=>Lay,()=>desk,x=>x,()=>({kind:'home',url:'/',title:'Home'}),(L,id)=>L.fit.panes.find(p=>p.id===id));
 let s=Lay.create({limit:4,panes:[{kind:'home',url:'/',title:'Home'}]});s=Lay.open(s,'p1','right',{kind:'home',url:'/',title:'Home'},{share:.5});assert.equal(s.panes.length,2);
 for(const id of s.panes.map(p=>p.id)){const now=Lay.focus(s,id),next=plan({s:now,extra:X,fit:M.fitDesk(now,X,desk)});assert.ok(next,'pressed last: '+id);assert.equal(next.panes.length,3);
  const f=M.fitDesk(next,X,desk);assert.equal(f.panes.find(p=>p.id==='p1').h,931,'Home in the tab keeps its whole height');}
});

test('Split answers at once and leaves whole: the side first, the page fitted once, what stood beside it slides away after',()=>{
 const part=(name,until)=>{const at=SRC.indexOf('function '+name+'(');assert.ok(at>0,name);return SRC.slice(at,SRC.indexOf(until,at));};
 const enter=part('enter','\n }\n'),paint=part('paint','\n }\n');
 assert.match(enter,/L\.back\?\.\(\);\n\s*if\(!canEnter\(L\)\)return false;/,'a page still being put right is put right first');
 assert.match(enter,/L\.staged=doc\.visibilityState!=='hidden';/);assert.match(enter,/timer\(L,go,250\)/,'the page is fitted even with no frames');
 assert.ok(paint.indexOf('if(L.staged)')<paint.indexOf('applyRoom(L);'),'the sheets are drawn before the page is touched');
 assert.doesNotMatch(SRC+require('node:fs').readFileSync(require.resolve('../extension/desk.css'),'utf8'),/chd-desk-ease/,'the page is not eased: every step of it laid the whole page out again');
 const room=part('applyRoom','\n }\n');
 assert.ok(room.indexOf('keepFixed(L);markSides();')<room.indexOf("set('--desk-l'"),'read first, then everything written together');
 // (the menu drawer's ease of the page's left margin is the drawer's own: the desk puts the page at once, coming and leaving)
 assert.match(room,/if\(leftOf\(h\)!==r\.l\)putAtOnce\(\);/);assert.ok(room.indexOf('putAtOnce()')<room.indexOf("set('--desk-l'"));
 assert.match(part('endDesk','\n }\n'),/if\(leftOf\(h\)\)putAtOnce\(\);\r?\n\s*h\.classList\.remove\(/);
 const end=part('endDesk','\n }\n');
 assert.match(end,/const go=away\?slideAway\(L\):null;/);assert.match(end,/if\(!go\)\{page\(\);return;\}/,'no motion, no wait');
 assert.ok(end.indexOf('L.s=null;')<end.indexOf('const page='),'the desk is over at once, whatever still slides');
 assert.equal((SRC.match(/away:true/g)||[]).length,2,'only Leave Split and the last Close');
 assert.match(part('stop','\n }\n'),/L\.back\?\.\(\);L\.away\?\.\(\);/,'the feature\'s stop leaves nothing behind');
 const slide=part('slideAway','\n }\n');assert.match(slide,/!motionOn\(\)\)return null;/);assert.match(slide,/host\.inert=true/);
 // (a cell's sizes are w and h: with another name the way of a side at the left is no number, and the browser drops it)
 const way=/const way=(c=>[^;]+);/.exec(slide)[1],go=new Function('tab','w','right','h','low','return '+way)({x:500,y:0},984,0,931,0);
 assert.equal(go({x:0,y:0,w:484,h:931}),'translateX(-500px)','a side at the left leaves by the left');
 assert.equal(new Function('tab','w','right','h','low','return '+way)({x:0,y:0},984,500,931,0)({x:500,y:0,w:484,h:931}),'translateX(500px)');
});
