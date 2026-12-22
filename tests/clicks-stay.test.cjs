'use strict';
// Everyday clicks stay as they are. With Split off the desk takes no click: a press on an
// assignment, a file or any other link does what it does without Multitask, and Split is entered by its own button only.
// With Split on, a press stays in the pane it was made in unless the student put that side on Keep, and a pressed
// assignment goes on to its real page by itself (its reading view is only the wait while Canvas is asked what it is).
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const M=require('../extension/desk-model.js');
const SRC=fs.readFileSync(path.join(__dirname,'../extension/desk-shell.js'),'utf8');
// (line breaks and indents taken out: a statement may be spread over lines)
const flat=s=>s.replace(/\r?\n\s*/g,''),FLAT=flat(SRC);
const startOf=name=>{const m=new RegExp('\\n (?:async )?function '+name+'\\(').exec(SRC);assert.ok(m,name);return m.index;};
const body=name=>{const at=startOf(name),next=/\n (?:async )?function /g;next.lastIndex=at+12;const m=next.exec(SRC);return SRC.slice(at,m?m.index:undefined);};

test('with Split off a click on the page is left to the browser: the desk reads it only while a desk is up',()=>{
 const click=body('linkClick');
 assert.match(click,/function linkClick\(L,event\)\{\r?\n  if\(!L\.s\|\|event\.defaultPrevented\)return;/,'the first thing linkClick does');
 assert.doesNotMatch(click,/enter\(/,'a click never enters Split');
 assert.doesNotMatch(click,/canEnter\(/);
});

test('the script hook (module rows, the dock) hands nothing to the desk with Split off',()=>{
 const hook=body('scriptRoute');
 assert.match(hook,/const B=Bus\(\);if\(!L\.s\|\|!B\|\|!M\(\)\)return false;/);
 assert.doesNotMatch(hook,/enter\(/,'a scripted move never enters Split');
});

test('Split is entered by its own controls only: no click handler is among the functions that call enter',()=>{
 // splitEnter: the bar's Split. besideOpen: Tools' "Open beside" chips. routeFrom, openPdfInfo: the desk's own API
 // (ReserveMultitaskDesk.route / openPdf), asked for by name. pdfClaim: a PDF pressed while the desk is up (it returns
 // first with the desk down). enter itself is not counted.
 const callers=[...SRC.matchAll(/\n (?:async )?function ([A-Za-z]+)\(/g)].map(m=>m[1]).filter(name=>name!=='enter'&&/(?:^|[^A-Za-z.])enter\(L,/.test(body(name)));
 assert.deepEqual(callers.sort(),['besideOpen','openPdfInfo','pdfClaim','routeFrom','splitEnter'],'functions that call enter(L, …): '+callers.join(', '));
 assert.match(body('pdfClaim'),/\/\/ \(only while the desk is up[^\n]*\n  if\(!L\.s\)return;/,'a PDF press with the desk down is the PDF view\'s own');
});

test('a press stays in its side until the student puts the side on Keep (Send to side\'s list kinds are no longer read)',()=>{
 assert.equal(M.linksFor('modules',{}),'in-place','nothing stored: a press stays in its own pane');
 assert.equal(M.linksFor('modules',undefined),'in-place');
 assert.equal(M.linksFor('modules',{modules:false}),'in-place','an older stored "off" still reads as off');
 assert.equal(M.linksFor('modules',{modules:true}),'auto','switched on: a list sends its links beside');
 assert.equal(M.linksFor('modules',{home:true}),'in-place','another list\'s switch does not count');
 // (Keep took the place of Send to side: a side on Keep sends its presses beside, any other asks the
 //  model with nothing switched on, so a press stays where it was made)
 assert.match(FLAT,/const linksOf=\(L,id\)=>\{const ex=L\.extra\[id\]\|\|\{\};if\(ex\.pin\)return 'beside';return M\(\)\.linksFor\(kindOf\(ex\.tab\?here\(\):paneOf\(L,id\)\?\.url\|\|''\),\{\}\);\};/);
 assert.doesNotMatch(FLAT,/sendMap|toggleSend|STORE\.send/,'the old switch is not read or written');
});

test('a pressed assignment asks for its real page: contentFor marks it, the strip\'s Reading view and a stopped page do not',()=>{
 const c=M.contentFor({path:'/courses/101/assignments/10103',title:'Lab'});
 assert.deepEqual(c,{kind:'reading',url:'/courses/101/assignments/10103',title:'Lab',auto:true});
 assert.equal(M.contentFor({path:'/courses/101/modules'}).auto,undefined,'only an assignment');
 assert.equal(M.contentFor({path:'/courses/101/quizzes/5'}).kind,'page','a quiz is a still, never live');
 // the three places that put a reading view there without a press keep it a reading view
 assert.match(FLAT,/case 'reading':\{const pane=paneOf\(L,id\);if\(pane\)toContent\(L,id,\{kind:'reading',url:pane\.url,title:pane\.title\},\{push:false\}\);return;\}/);
 assert.match(FLAT,/toContent\(L,d\.demote,\{kind:'reading',url:other\.url,title:other\.title\},\{push:false\}\)/);
 assert.match(FLAT,/sub\('[a-z]+-pane-handin',[\s\S]{0,600}?toContent\(L,id,\{kind:'reading',url:body\.path,title:body\.title\|\|'',auto:body\.how==='click'\},\{push:true\}\);/);
});

test('it goes live only through the same gate as the Open live button, once, and only for the address that was pressed',()=>{
 assert.match(FLAT,/if\(content\.kind==='reading'&&content\.auto===true\)ex\.autoLive=c\.url;else delete ex\.autoLive;/,'any other content clears the wish');
 assert.match(FLAT,/liveOn:\(\)=>\{const pane=paneOf\(L,id\);if\(pane\)\{const ex=L\.extra\[id\]=L\.extra\[id\]\|\|\{\};ex\.liveOk=pane\.url;delete ex\.noLive;if\(ex\.autoLive===pane\.url\)\{delete ex\.autoLive;autoLive\(L,id,pane\.url\);\}\}\}/);
 assert.match(FLAT,/liveOff:\(\)=>\{const pane=paneOf\(L,id\);if\(pane\)\{const ex=L\.extra\[id\]=L\.extra\[id\]\|\|\{\};ex\.noLive=pane\.url;delete ex\.liveOk;delete ex\.autoLive;\}\}/,'a quiz, an outside tool: the wish is dropped');
 const auto=body('autoLive');
 assert.match(auto,/pane\.kind==='reading'&&pane\.url===url&&canLive\(L,id\)&&liveOf\(L,id\)\.action==='live'\)openLive\(L,id\);/,'canLive: frames allowed, read and allowed, no hand-in under way elsewhere');
 assert.equal((SRC.match(/[^ ]autoLive\(L,id,/g)||[]).length,1,'one caller: the reading view\'s own "allowed"');
});

test('the wish is not saved with the desk: a saved desk never comes back live by itself',()=>{
 const out=M.cleanExtra({a:{tab:true},b:{autoLive:'/courses/1/assignments/2',live:true,pin:true}},['a','b']);
 assert.equal('autoLive' in out.b,false);
 assert.equal(out.b.pin,true);
});

test('the Split chord (Alt+W) is not taken from a field being typed in while the desk is down',()=>{
 const keys=body('keyDown');
 assert.match(keys,/if\(M\(\)\.keyIs\(event,split\)\)\{\r?\n[^\n]*\r?\n   if\(!L\.s&&typingIn\(event\)\)return;\r?\n   event\.preventDefault\(\);event\.stopPropagation\(\);/,'the check comes before the key is taken');
 assert.match(FLAT,/const typingIn=event=>\{const t=event\.composedPath\?\.\(\)\[0\];return !!t&&\(t\.isContentEditable===true\|\|\/\^\(\?:INPUT\|TEXTAREA\|SELECT\)\$\/\.test\(t\.tagName\|\|''\)\);\};/);
});

test('two different assignments stand live side by side; the same one is never live twice',()=>{
 const A='/courses/1/assignments/2',B='/courses/1/assignments/3';
 const other=[{id:'p2',key:B},{id:'p3',live:true,framed:true,key:A}];
 assert.deepEqual(M.liveDecision({id:'p2',panes:other,tabLive:false,key:B,tabKey:''}),{action:'live'},'another assignment is live in p3: this one goes live too, p3 is left alone');
 assert.deepEqual(M.liveDecision({id:'p2',panes:[{id:'p2',key:A},{id:'p3',live:true,framed:true,key:A}],tabLive:false,key:A,tabKey:''}),{action:'swap',demote:'p3'},'the same assignment: Open live moves it here');
 assert.deepEqual(M.liveDecision({id:'p2',panes:[{id:'p2',key:A},{id:'p3',live:true,framed:true,busy:true,key:A}],key:A,tabKey:''}),{action:'tab'},'the same assignment with typed work there: a tab');
 assert.deepEqual(M.liveDecision({id:'p2',panes:[{id:'p2',key:B}],tabLive:true,key:B,tabKey:A}),{action:'live'},'the tab shows another assignment: live in the pane');
 assert.deepEqual(M.liveDecision({id:'p2',panes:[{id:'p2',key:A}],tabLive:true,key:A,tabKey:A}),{action:'tab'},'the tab shows this very assignment: never twice');
 assert.deepEqual(M.liveDecision({id:'p2',panes:[{id:'p2'},{id:'p3',live:true,framed:true}],tabLive:false}),{action:'swap',demote:'p3'},'no keys given: the older answer');
 assert.match(FLAT,/key:liveKey\(p\)\}\)\);/,'the shell gives each pane its assignment');
});

// (sides of at least 400 put three across from 1232 px of desk; between that and 1132 a Picker still fits
//  beside the second and a third Canvas Harness does not, which is the case here)
test('a third whole Canvas Harness shows: chosen in a Picker, it goes below where beside no longer fits',()=>{
 const Lay=require('../extension/multitask-layout.js');
 const TAB={p1:{tab:true}},desk={width:1180,height:700,tabIsHome:true};
 // Split: the tab's Home and a second Canvas Harness; Add page: a Picker beside the second (it fits: 300 px)
 let s=Lay.create({limit:4,panes:[{kind:'home',url:'/'}]});
 s=Lay.open(s,'p1','right',{kind:'home',url:'/?reserve=open'},{focus:true});
 const second=s.focus;
 s=Lay.open(s,second,'right',{kind:'picker',url:''},{focus:true});
 const third=s.focus;
 assert.equal(M.fitDesk(s,TAB,desk).fits,true,'the Picker fits beside');
 // the choice: a third Canvas Harness. Beside, three of them need 1232 px: fit() would fold one into tabs
 const chosen=Lay.replace(s,third,{kind:'home',url:'/?reserve=open&workspace=plan'});
 const folded=M.fitDesk(chosen,TAB,desk);
 assert.equal(folded.fits,false);assert.equal(folded.panes.length,2,'before: only two of the three show');
 const next=M.resettle(chosen,TAB,third,desk),fit=M.fitDesk(next,TAB,desk);
 assert.equal(fit.fits,true);assert.equal(fit.panes.length,3,'all three show');
 const cell=id=>fit.panes.find(p=>p.id===id);
 assert.ok(cell(third).y>cell(second).y&&Math.abs(cell(third).x-cell(second).x)<=1,'the third stands below the second');
 assert.ok(cell(third).w>=400&&cell(third).h>=290&&cell(second).h>=290&&cell('p1').h===700,'each keeps its least size; the tab side keeps the whole height');
 // it fits already: nothing moves. Nothing can fit (a small window): nothing moves either
 assert.equal(M.resettle(s,TAB,third,desk),s);
 assert.equal(M.resettle(chosen,TAB,third,{width:900,height:500,tabIsHome:true}),chosen);
 assert.equal(M.resettle(chosen,TAB,'nobody',desk),chosen);
 assert.match(FLAT,/if\(pane\.kind==='picker'&&c\.kind!=='picker'\)\{if\(!L\.measured\|\|!L\.box\)measure\(L\);L\.s=M\(\)\.resettle\(L\.s,L\.extra,id,deskOf\(L\)\);\}/,'the shell asks after a Picker\'s choice only');
});

// (at 1366 three sides now stand across; the case of a Picker in the tab side's place comes at 1100)
test('at 1100 px too: what was chosen in a Picker that sat in the tab side\'s place stands below the second, and the tab side shows',()=>{
 const Lay=require('../extension/multitask-layout.js');
 const TAB={p1:{tab:true}},desk={width:1100,height:700,tabIsHome:true};
 const added=(a,b)=>b.panes.find(p=>!a.panes.some(q=>q.id===p.id)).id;
 const one=Lay.create({limit:4,panes:[{kind:'home',url:'/'}]});
 const two=Lay.open(one,'p1','right',{kind:'home',url:'/?reserve=open'},{focus:false}),second=added(one,two);
 // Add page from the tab side: below it and beside it nothing fits, so the Picker is a tab in the tab side's place
 assert.equal(M.placeFor(two,TAB,'p1',{kind:'picker'},desk,{order:M.addPageOrder({w:542,h:700})}).side,'tab');
 const three=Lay.open(two,'p1','tab',{kind:'picker',url:''},{focus:true}),third=added(two,three);
 const chosen=Lay.replace(three,third,{kind:'home',url:'/?reserve=open&workspace=plan'});
 const before=M.fitDesk(chosen,TAB,desk);
 assert.equal(before.fits,true);assert.equal(before.panes.length,2,'before: the tab side waits behind it');
 const next=M.resettle(chosen,TAB,third,desk),fit=M.fitDesk(next,TAB,desk);
 assert.equal(fit.fits,true);assert.equal(fit.panes.length,3,'all three show');
 const cell=id=>fit.panes.find(p=>p.id===id);
 assert.ok(cell(third).y>cell(second).y&&cell(third).w>=400&&cell(third).h>=290&&cell(second).h>=290&&cell('p1').w>=400);
 // a desk shown wide (one pane fills it) is left alone
 const wide=Lay.maximise(chosen,third);assert.equal(M.resettle(wide,TAB,third,desk),wide);
});

test('a press that Canvas redirects to a hand-in page counts as a press: the pane leaves a mark, the gate reads it once',()=>{
 const C=fs.readFileSync(path.join(__dirname,'../extension/pane-client.js'),'utf8'),G=fs.readFileSync(path.join(__dirname,'../extension/pane-gate.js'),'utf8');
 assert.match(C,/if\(d\.do==='replace'\)\{pressMark\(true\);loc\.replace\(d\.path\);return true;\}/);
 assert.match(C,/const pressMark=on=>\{try\{const k='reserve:pane-press:'\+String\(root\.name\|\|''\);/);
 // (the wipe at load skips the mark this same document's gate left for a press it followed before the client was in;
 //  the gate's own press handler leaves the same mark, pane-gate.test.cjs)
 assert.match(C,/\n if\(!gate\.pressed\)pressMark\(false\);/);
 assert.match(G,/try\{root\.sessionStorage\.setItem\('reserve:pane-press:'\+String\(root\.name\|\|''\),String\(Date\.now\(\)\)\);\}catch\{\}\n   followed=true;event\.preventDefault\(\);loc\.replace\(url\.href\);/);
 assert.match(G,/how:pressed\(\)\?'click':'landed'/);
 assert.match(G,/const k='reserve:pane-press:'\+String\(root\.name\|\|''\),t=Number\(root\.sessionStorage\.getItem\(k\)\|\|0\);root\.sessionStorage\.removeItem\(k\);return t>0&&Date\.now\(\)-t<10000;/);
});

test('Back to an assignment\'s own page brings the page, not a sheet that goes on the list again',()=>{
 const b=body('goBack');
 assert.match(b,/const hand=last\.kind==='page'&&!!placed\(last\.url\)\?\.assignment&&!placed\(last\.url\)\?\.odd;/);
 assert.match(b,/toContent\(L,id,\{kind:hand\?'reading':last\.kind,url:last\.url,title:last\.title\|\|'',\.\.\.\(hand\?\{auto:true\}:\{\}\)\},\{push:false\}\);/);
});
