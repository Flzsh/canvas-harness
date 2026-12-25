'use strict';
// Multitask (the desk): the desk's pure model (desk-model.js). The prep step checked the numbers it wrote from
// spec §3.8, §4 and §5; S adds the cases of spec §8 item 3 and the rest of the model's answers.
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const M=require('../extension/desk-model.js');
const Lay=require('../extension/multitask-layout.js');

test('the page gets it as globalThis.ReserveDeskModel, with no module system',()=>{
 const env=vm.createContext({});vm.runInContext(fs.readFileSync(path.join(__dirname,'../extension/desk-model.js'),'utf8'),env);
 assert.equal(typeof env.ReserveDeskModel,'object');
 // (no strip above the sides; what it held is Split's card under each side's Split button)
 assert.equal(env.ReserveDeskModel.SIZES.strip,0);
});

test('the sizes, least sizes, caps, keys and times are those of the spec',()=>{
 assert.deepEqual({...M.SIZES},{strip:0,tag:30,gap:16,grip:24,snap:12,zone:.22,zoneMin:60,edge:24});
 // (a side is at least the phone layout's width, so 1366 holds three sides and 1000 splits in two)
 assert.deepEqual({...M.MIN_W},{page:400,home:400,pdf:380,'*':300});
 assert.equal(M.MIN_H,290);
 assert.deepEqual(Object.fromEntries(Object.entries(M.CAPS).map(([k,v])=>[k,{...v}])),{low:{frames:2,pdfs:1},medium:{frames:2,pdfs:1},high:{frames:3,pdfs:2},xhigh:{frames:4,pdfs:2}});
 assert.deepEqual({...M.STORE},{record:'reserve:desk',send:'reserve:desk-send',pdfs:'reserve:desk-pdfs',framing:'reserve:desk-framing'});
 assert.equal(M.TIMES.restore,30*60*1000);assert.equal(M.TIMES.park,60*1000);assert.equal(M.TIMES.frameWait,12*1000);
 // (a framed pane with no hello about 6 s after it was made or loaded is looked at for refusal: the frames trial)
 assert.equal(M.TIMES.hello,6*1000);
 assert.ok(Object.isFrozen(M.SIZES)&&Object.isFrozen(M.CAPS.low));
});

// ---- helpers: a desk whose first pane is the tab pane
const TAB={p1:{tab:true}};
const D1707={width:1623,height:900},D1366={width:1282,height:768},D1160={width:1076,height:600};
const one=(kind='page',url='/courses/101/modules')=>Lay.create({limit:4,panes:[{kind,url}]});
const two=(kind='page',url='/courses/101/pages/a',base=one())=>Lay.open(base,'p1','right',{kind,url},{focus:false});
const overlap=(a,b)=>a.x<b.x+b.w&&b.x<a.x+a.w&&a.y<b.y+b.h&&b.y<a.y+a.h;

test('deskView: the whole height is the sides\' (no strip); the tab pane takes the page minimums, or Home\'s, and the full height when it must',()=>{
 const v=M.deskView({width:1623,height:900});
 assert.equal(v.width,1623);assert.equal(v.height,900);assert.equal(v.gap,16);assert.equal(v.snap,12);
 assert.equal(v.minW.tools,400);assert.equal(v.minH.tools,290);
 const home=M.deskView({width:1623,height:900,tabIsHome:true});assert.equal(home.minW.tools,400);assert.equal(home.minH.tools,900);
 assert.equal(M.deskView({width:1623,height:900,tabFixedSubmit:true}).minH.tools,900);
 assert.equal(M.tabIdOf(one(),TAB),'p1');assert.equal(M.tabIdOf(one(),{}),null);
});

test('placeFor: right at 1623x900 for a page beside a page; Home + page side by side at 1076, a tab below two phone widths',()=>{
 assert.deepEqual(M.placeFor(one(),TAB,'p1',{kind:'page'},D1707),{side:'right',share:.5});
 assert.equal(M.placeFor(one('home','/'),TAB,'p1',{kind:'page'},{...D1160,tabIsHome:true}).side,'right');
 // (two sides need 400 + 16 + 400 = 816: at 816 they stand side by side, at 800 the page is a tab)
 assert.equal(M.placeFor(one('home','/'),TAB,'p1',{kind:'page'},{width:816,height:600,tabIsHome:true}).side,'right');
 assert.equal(M.placeFor(one('home','/'),TAB,'p1',{kind:'page'},{width:800,height:600,tabIsHome:true}).side,'tab');
 // a PDF or Picker takes .4; a hint is used when it fits
 assert.equal(M.placeFor(one(),TAB,'p1',{kind:'pdf'},D1707).share,.4);
 assert.equal(M.placeFor(one(),TAB,'p1',{kind:'page'},D1707,{hint:'bottom'}).side,'bottom');
 assert.equal(M.placeFor(one(),TAB,'p1',{kind:'page'},D1707,{hint:'center'}).side,'tab');
 // too narrow for two pages side by side: below, when that fits
 assert.equal(M.placeFor(one(),TAB,'p1',{kind:'page'},{width:900,height:900}).side,'right');
 assert.equal(M.placeFor(one(),TAB,'p1',{kind:'page'},{width:780,height:900}).side,'bottom');
 // at the limit there is no side
 let s=one();for(let i=0;i<3;i++)s=Lay.open(s,'p1','right',{kind:'picker'},{focus:false});
 assert.equal(M.placeFor(s,TAB,'p1',{kind:'page'},D1707).side,null);
 assert.deepEqual(M.addPageOrder({w:800,h:400}),['right','bottom','tab']);
 assert.deepEqual(M.addPageOrder({w:400,h:800}),['bottom','right','tab']);
});

test('fitDesk: a Home tab pane is at least 400 wide and the full height; a real tools pane keeps 300',()=>{
 const s=Lay.open(one('home','/'),'p1','right',{kind:'tools'},{focus:false});
 const f=M.fitDesk(s,TAB,{...D1707,tabIsHome:true});
 assert.ok(f.fits);
 const tab=f.panes.find(p=>p.id==='p1'),tools=f.panes.find(p=>p.id==='p2');
 assert.ok(tab.w>=400,'Home tab pane width '+tab.w);assert.equal(tab.h,900);
 // the tools pane may be as narrow as 300: drag the divider all the way right
 const r=M.resizeDesk(s,TAB,f.dividers[0].id,100000,{...D1707,tabIsHome:true});
 const g=M.fitDesk(r,TAB,{...D1707,tabIsHome:true});
 assert.equal(g.panes.find(p=>p.id==='p2').w,300);
 assert.equal(r.panes.find(p=>p.id==='p2').kind,'tools','resizeDesk gives the real kinds back');
 assert.equal(r.panes.find(p=>p.id==='p1').kind,'home');
});

test('fitDesk at the spec sizes: two across at 1707, three across at 1366, Home + page across at 1160 and folded under 816',()=>{
 const f=M.fitDesk(two(),TAB,D1707);
 assert.deepEqual(f.panes.map(p=>[p.id,p.x,p.w,p.h]),[['p1',0,804,900],['p2',820,803,900]]);
 const three=Lay.preset(two(),'three',{fill:{kind:'page'}});
 // three sides of at least 400 fit the 1282 of a 1366 window: none is folded
 const g=M.fitDesk(three,TAB,D1366);assert.equal(g.hidden.length,0);
 assert.deepEqual(g.panes.map(p=>[p.id,p.x,p.w]),[['p1',0,417],['p2',433,417],['p3',866,416]]);
 const h=Lay.focus(two('page','/courses/101/pages/a',one('home','/')),'p2');
 const k=M.fitDesk(h,TAB,{...D1160,tabIsHome:true});
 assert.deepEqual(k.panes.map(p=>[p.id,p.w]),[['p1',530],['p2',530]]);
 // Home 400 + page 400 + 16 > 800: the focused page shows and Home is folded behind it (spec A9)
 const k2=M.fitDesk(h,TAB,{width:800,height:600,tabIsHome:true});
 assert.ok(k2.hidden.some(x=>x.id==='p1'),'Home is folded behind the page');
 assert.deepEqual(k2.panes.map(p=>p.id),['p2']);
 for(const a of g.panes)for(const b of g.panes)if(a!==b)assert.ok(!overlap(a,b),'no two shown panes overlap');
});

test('presetsFit: the Layout tray lists what fits at each size (spec §4)',()=>{
 const names=(d)=>M.presetsFit(two(),TAB,d).filter(p=>p.fits).map(p=>p.name);
 assert.deepEqual(names(D1707),['one','side','stack','big-left','big-right','big-top','three','grid','reading','reading-mirror']);
 assert.deepEqual(names(D1366),['one','side','stack','big-left','big-right','big-top','three','grid','reading','reading-mirror']);
 assert.deepEqual(names(D1160),['one','side','stack','big-left','big-right','big-top','grid','reading','reading-mirror']);
 assert.deepEqual(names({width:800,height:600}),['one','stack','big-top']);
 const list=M.presetsFit(two(),TAB,D1707);
 assert.equal(list.filter(p=>p.current).length,1,'one current arrangement');
 assert.equal(list.find(p=>p.current).name,'side');
 // a dragged divider keeps it Two across
 const s=two(),dragged={...s,root:{...s.root,sizes:[0.62,0.38]}};
 assert.equal(M.presetsFit(dragged,TAB,D1707).find(p=>p.current)?.name,'side');
 assert.equal(list.find(p=>p.name==='grid').add,2,'Four adds two Pickers to two pages');
 for(const p of list)assert.equal(p.art,M.PRESET_ART[p.name]);
});

test('zones: only places whose result fits are traced, never a no-op, and the edges are found first',()=>{
 const s=two(),f=M.fitDesk(s,TAB,D1707),z=M.zones(s,TAB,'p2',D1707,f);
 assert.ok(z.length>0);
 for(const zone of z){
  const next=zone.op.fn==='swap'?Lay.swap(s,...zone.op.args):Lay.move(s,...zone.op.args);
  assert.notEqual(next,s,zone.kind+' '+zone.side+' changes something');
  assert.ok(M.fitDesk(next,TAB,D1707).fits,zone.kind+' '+zone.side+' fits');
 }
 assert.ok(z.some(x=>x.kind==='swap'&&x.target==='p1'));
 assert.ok(z.some(x=>x.kind==='tab'&&x.target==='p1'));
 assert.ok(!z.some(x=>x.kind==='edge'&&x.side==='right'),'p2 is at the right edge already: no place');
 // the edge band of the desk wins over a pane's own band under it
 const left=z.find(x=>x.kind==='edge'&&x.side==='left');assert.ok(left);
 assert.equal(M.zoneAt(z,5,400),left);
 assert.equal(M.zoneAt(z,400,450).kind,'swap');
 assert.equal(M.zoneAt(z,-50,-50),null);
 // at 1076 x 560 two pages fit across (530/530) but not stacked (2 x 290 + 16 > 560): Beside is traced, Above and Below are not
 const D560={width:1076,height:560},narrow=M.zones(s,TAB,'p2',D560);
 assert.ok(narrow.some(x=>x.kind==='side'&&x.side==='left'));
 assert.ok(!narrow.some(x=>x.side==='top'||x.side==='bottom'));
 for(const zone of narrow){const next=zone.op.fn==='swap'?Lay.swap(s,...zone.op.args):Lay.move(s,...zone.op.args);assert.ok(M.fitDesk(next,TAB,D560).fits);}
 assert.deepEqual(M.zones(s,TAB,'p9',D1707),[]);
});

test('tagFit: Pin goes to More first, then Send to side, Back, Wide; Close never; the title keeps 96',()=>{
 const w={title:200,typing:24,back:60,follow:110,pin:80,wide:60,close:62,more:58};
 const all=M.tagFit(w,1000);assert.deepEqual(all.more,[]);assert.equal(all.title,200);
 assert.deepEqual(all.inline,['typing','back','follow','pin','wide','close']);
 // all inline need 96 + 396 = 492; without Pin, 96 + 316 + More 58 = 470
 const a=M.tagFit(w,480);assert.deepEqual(a.more,['pin']);assert.deepEqual(a.inline,['typing','back','follow','wide','close','more']);
 assert.equal(a.title,480-(316+58));
 const b=M.tagFit(w,400);assert.deepEqual(b.more,['pin','follow']);
 const c=M.tagFit(w,100);assert.deepEqual(c.more,['pin','follow','back','wide']);
 assert.ok(c.inline.includes('close'),'Close never goes');assert.equal(c.title,96);
 assert.ok(!c.more.includes('close')&&!c.more.includes('typing'));
});

test('shouldRestore: navigate, reload and back_forward within 30 min; not after; a left record only on back_forward',()=>{
 const now=1_000_000_000,rec={v:1,t:now-60_000,tab:{path:'/courses/101/modules',title:'Modules'}};
 for(const navType of ['navigate','reload','back_forward'])assert.equal(M.shouldRestore(rec,{path:'/courses/101/modules',now,navType}),true,navType);
 assert.equal(M.shouldRestore({...rec,t:now-30*60_000},{path:'/courses/101/modules',now,navType:'reload'}),false);
 assert.equal(M.shouldRestore({...rec,t:now-30*60_000+1},{path:'/courses/101/modules',now,navType:'reload'}),true);
 for(const navType of ['navigate','reload'])assert.equal(M.shouldRestore({...rec,left:true},{path:'/courses/101/modules',now,navType}),false,navType);
 assert.equal(M.shouldRestore({...rec,left:true},{path:'/courses/101/modules',now,navType:'back_forward'}),true);
 assert.equal(M.shouldRestore(rec,{path:'/courses/101/pages/a',now,navType:'reload'}),false,'another page');
 assert.equal(M.shouldRestore({...rec,v:2},{path:'/courses/101/modules',now,navType:'reload'}),false);
 assert.equal(M.shouldRestore({...rec,error:'x'},{path:'/courses/101/modules',now,navType:'reload'}),false);
 assert.equal(M.shouldRestore(null,{path:'/',now}),false);
});

test('cost caps: frames and readers by level; the one parked is hidden first, then the least recent, never busy, live or focused',()=>{
 assert.equal(M.frameCap('low'),2);assert.equal(M.frameCap('medium'),2);assert.equal(M.frameCap('high'),3);assert.equal(M.frameCap('xhigh'),4);
 assert.equal(M.pdfCap('low'),1);assert.equal(M.pdfCap('xhigh'),2);assert.equal(M.frameCap('nonsense'),3);
 assert.equal(M.levelOf('xhigh',false),'xhigh');assert.equal(M.levelOf('',true),'medium');assert.equal(M.levelOf('',false),'high');
 const f=(id,o={})=>({id,type:'frame',busy:false,live:false,shown:true,focused:false,...o});
 assert.deepEqual(M.parkChoice([f('a')],'frame',2),{load:true,park:null});
 assert.deepEqual(M.parkChoice([f('a',{focused:true}),f('b'),f('c')],'frame',3),{load:true,park:'c'});
 assert.deepEqual(M.parkChoice([f('a',{focused:true}),f('b',{shown:false}),f('c')],'frame',3),{load:true,park:'b'});
 assert.deepEqual(M.parkChoice([f('a',{focused:true}),f('b',{busy:true})],'frame',2),{load:false,park:null});
 assert.deepEqual(M.parkChoice([f('a',{focused:true}),f('b',{live:true})],'frame',2),{load:false,park:null});
 assert.deepEqual(M.parkChoice([f('a'),{...f('b'),type:'pdf'}],'pdf',1),{load:true,park:'b'});
 const now=200_000;
 assert.deepEqual(M.dueToPark([{id:'a',hiddenSince:now-60_000,loaded:true},{id:'b',hiddenSince:now-59_999,loaded:true},{id:'c',hiddenSince:0,loaded:true,busy:true},
  {id:'d',hiddenSince:0,loaded:true,live:true},{id:'e',hiddenSince:NaN,loaded:true},{id:'f',hiddenSince:0,loaded:false}],now),['a']);
});

test('room: the tab cell\'s insets from the window, the tag row in the top; zoom under 640, never below .8',()=>{
 const r=M.room({x:0,y:0,w:804,h:900},{l:84,t:0},{w:1707,h:900});
 assert.deepEqual(r,{l:84,r:1707-84-804,t:30,b:0,rect:{x:84,y:30,width:804,height:870}});
 const s=M.room({x:820,y:441,w:803,h:459},{l:84,t:40},{w:1707,h:940});
 assert.equal(s.l,904);assert.equal(s.t,40+441+30);assert.equal(s.b,940-(40+441+459));
 assert.equal(M.tabZoom(700),1);assert.equal(M.tabZoom(640),1);assert.equal(M.tabZoom(520),.812);assert.equal(M.tabZoom(300),.8);assert.equal(M.tabZoom(0),1);
});

test('contentFor and stillOf: what each address becomes (spec §3.6)',()=>{
 assert.deepEqual(M.contentFor({path:'/courses/101/assignments/10103',title:'Lab'}),{kind:'reading',url:'/courses/101/assignments/10103',title:'Lab',auto:true});
 assert.equal(M.contentFor({path:'/courses/101/quizzes/5'}).still,'quiz');
 assert.equal(M.contentFor({path:'/courses/101/quizzes/5/take'}).still,'quiz');
 const file=M.contentFor({path:'/courses/101/files/10119',title:'Slides 1.pdf'});
 assert.equal(file.kind,'file');assert.equal(file.info.file,'10119');
 assert.deepEqual(M.contentFor({path:'/courses/101/files/10119',what:'pdf',file:'10119',name:'Slides 1.pdf'}),
  {kind:'pdf',url:'/courses/101/files/10119',title:'Slides 1.pdf',info:{file:'10119',name:'Slides 1.pdf',path:'/courses/101/files/10119'}});
 assert.deepEqual(M.contentFor({path:'/'}),{kind:'home',url:'/?reserve=open',title:'Home'});
 assert.equal(M.contentFor({path:'/?reserve=open'},{tabIsHome:true}).kind,'tab');
 assert.equal(M.contentFor({path:'/courses/101/pages/notes-unit-1'}).kind,'page');
 assert.equal(M.stillOf({kind:'page',url:'/courses/101/quizzes/5'}),'quiz');
 assert.equal(M.stillOf({kind:'page',url:'/courses/101/pages/a'}),null);
 assert.equal(M.stillOf({kind:'reading',url:'/courses/101/quizzes/5'}),null);
 assert.ok(M.isHomePath('/')&&M.isHomePath('/?reserve=open')&&!M.isHomePath('/courses'));
});

// a second Canvas Harness in a pane (Multitask is "another browser tab" of Canvas Harness, not only assignments)
test('Home\'s tabs: the bar\'s order and names, held equal to dashboard-view.js\'s bar',()=>{
 const src=fs.readFileSync(path.join(__dirname,'../extension/dashboard-view.js'),'utf8');
 const m=src.match(/(\[\['work','Home'\][^.]*\])\.filter\(\(\[key\]\)=>workspaceEnabled\(key\)\)/);
 assert.ok(m,'the bar\'s list of tabs is found');
 assert.deepEqual(M.HOME_TABS.map(t=>[...t]),JSON.parse(m[1].replace(/'/g,'"')));
 assert.deepEqual(M.HOME_TABS.map(t=>t[0]),['work','assignments','plan','hub','materials','inbox','grades','review']);
 assert.ok(Object.isFrozen(M.HOME_TABS)&&M.HOME_TABS.every(Object.isFrozen));
});

test('a second Canvas Harness asked for (what:\'harness\') is a home pane on that tab, whether or not the tab is Home; other Home asks are as before',()=>{
 for(const [id,name] of M.HOME_TABS){
  const want={kind:'home',url:'/?reserve=open&workspace='+id,title:name};
  assert.deepEqual(M.contentFor({path:'/?reserve=open&workspace='+id,what:'harness'}),want,id);
  assert.deepEqual(M.contentFor({path:'/?reserve=open&workspace='+id,what:'harness'},{tabIsHome:true}),want,id+' beside a Home tab');
  assert.deepEqual(M.contentFor({path:'/',what:'harness',workspace:id,title:'Dashboard'},{tabIsHome:true}),want,id+' named by workspace');
 }
 // no tab, or one Home does not have: Home's own
 const home={kind:'home',url:'/?reserve=open&workspace=work',title:'Home'};
 assert.deepEqual(M.contentFor({path:'/?reserve=open',what:'harness'},{tabIsHome:true}),home);
 assert.deepEqual(M.contentFor({path:'/?reserve=open&workspace=nope',what:'harness'}),home);
 assert.deepEqual(M.contentFor({path:'/courses/101/pages/a',what:'harness',workspace:'settings'}),home);
 // every other Home ask keeps its answer
 assert.deepEqual(M.contentFor({path:'/'}),{kind:'home',url:'/?reserve=open',title:'Home'});
 assert.deepEqual(M.contentFor({path:'/?reserve=open&workspace=plan'}),{kind:'home',url:'/?reserve=open&workspace=plan',title:'Home'});
 assert.equal(M.contentFor({path:'/?reserve=open&workspace=plan'},{tabIsHome:true}).kind,'tab');
 assert.equal(M.harnessUrl('grades'),'/?reserve=open&workspace=grades');assert.equal(M.harnessUrl('x'),'/?reserve=open&workspace=work');
});

test('a home pane is named by the tab its address shows; no tab or an unknown one is Home',()=>{
 assert.equal(M.homeName('/?reserve=open&workspace=plan'),'Planner');
 assert.equal(M.homeName('/?reserve=open&workspace=inbox'),'Messages');
 assert.equal(M.homeName('/?reserve=open&workspace=hub'),'Course hub');
 assert.equal(M.homeName('/?reserve=open'),'Home');assert.equal(M.homeName('/'),'Home');
 assert.equal(M.homeName('/?reserve=open&workspace=bogus'),'Home');assert.equal(M.homeName(''),'Home');assert.equal(M.homeName(null),'Home');
 assert.equal(M.homeTab('/?reserve=open&workspace=assignments'),'assignments');
});

test('a press from a second Canvas Harness is taken by that pane; Home from it changes nothing; any other pane\'s, a pinned or a busy one\'s, routes',()=>{
 const harness={kind:'home',url:'/?reserve=open&workspace=plan',tab:false},page=M.contentFor({path:'/courses/101/assignments/10103'});
 assert.equal(M.pressFrom(harness,page),'here');
 assert.equal(M.pressFrom(harness,M.contentFor({path:'/courses/101/files/10119',what:'pdf',file:'10119'})),'here');
 assert.equal(M.pressFrom(harness,M.contentFor({path:'/'})),'none','Home asked from inside it');
 assert.equal(M.pressFrom(harness,M.contentFor({path:'/'},{tabIsHome:true})),'none','Home asked from inside it, beside a Home tab');
 assert.equal(M.pressFrom(harness,M.contentFor({path:'/?reserve=open&workspace=grades',what:'harness'}),true),'here','another tab of Canvas Harness asked for');
 assert.equal(M.pressFrom({...harness,pin:true},page),'route');assert.equal(M.pressFrom({...harness,busy:true},page),'route');
 assert.equal(M.pressFrom({kind:'home',url:'/?reserve=open',tab:true},page),'route','the tab pane');
 assert.equal(M.pressFrom({...harness,url:'/?reserve=open'},page),'here','on its Home tab');
 // a home pane that went on to a Canvas page in place is a page there: its presses route, and Home from it is not swallowed
 assert.equal(M.pressFrom({...harness,url:'/courses/101/modules'},page),'route');
 assert.equal(M.pressFrom({...harness,url:'/courses/101/modules'},M.contentFor({path:'/'})),'route');
 assert.equal(M.pressFrom({kind:'page'},page),'route');assert.equal(M.pressFrom({kind:'page'},M.contentFor({path:'/'})),'route');
 assert.equal(M.pressFrom(null,page),'route');
});

test('a second Canvas Harness moving between its tabs is a move of its own (no Back entry); leaving Home or coming to it is not',()=>{
 assert.equal(M.homeMove({kind:'home',url:'/?reserve=open'},'/?reserve=open&workspace=plan'),true);
 assert.equal(M.homeMove({kind:'home',url:'/?reserve=open&workspace=plan'},'/?reserve=open&workspace=grades'),true);
 assert.equal(M.homeMove({kind:'home',url:'/?reserve=open'},'/courses/101/assignments/10103'),false);
 assert.equal(M.homeMove({kind:'page',url:'/courses/101/modules'},'/?reserve=open'),false);
 assert.equal(M.homeMove(null,'/?reserve=open'),false);
});

test('the record keeps second Canvas Harness panes: one beside a Home tab, and more than one, each on its own tab, with their Back lists',()=>{
 let s=Lay.create({limit:4,panes:[{kind:'home',url:'/?reserve=open',title:'Home'}]});
 s=Lay.open(s,'p1','right',{kind:'home',url:'/?reserve=open&workspace=plan',title:'Planner'},{focus:false});
 s=Lay.open(s,'p2','bottom',{kind:'home',url:'/?reserve=open&workspace=grades',title:'Grades'},{focus:false});
 const extra={p1:{tab:true},p3:{back:[{kind:'home',url:'/?reserve=open&workspace=inbox',title:'Messages'}]}};
 const back=M.readRecord(JSON.stringify(M.makeRecord({s,extra,clips:[],tab:{path:'/',title:'Home'},now:5})),{origin:'https://canvas.invalid'});
 assert.equal(back.error,null);
 assert.deepEqual(back.state.panes.map(p=>[p.id,p.kind,p.url,p.title]),[['p1','home','/?reserve=open','Home'],['p2','home','/?reserve=open&workspace=plan','Planner'],['p3','home','/?reserve=open&workspace=grades','Grades']]);
 assert.deepEqual(back.extra.p3.back,[{kind:'home',url:'/?reserve=open&workspace=inbox',title:'Messages'}]);
 // (beside a tab that is a Canvas page, too)
 const t=Lay.open(one(),'p1','right',{kind:'home',url:'/?reserve=open&workspace=materials',title:'Materials'},{focus:false});
 assert.equal(M.readRecord(M.makeRecord({s:t,extra:TAB,clips:[],tab:{path:'/courses/101/modules'},now:1}),{origin:'https://canvas.invalid'}).state.panes[1].url,'/?reserve=open&workspace=materials');
});

test('routeLayout: the tab pane and pinned panes are pinned, busy is marked, clips become links',()=>{
 const s=Lay.open(two(),'p2','right',{kind:'page',url:'/c'},{focus:false});
 const r=M.routeLayout(s,{p1:{tab:true},p3:{pin:true}},[{lead:'p1',follower:'p2'}],new Set(['p2']));
 assert.deepEqual(r.panes.map(p=>[p.id,p.pinned,p.busy]),[['p1',true,false],['p2',false,true],['p3',true,false]]);
 assert.deepEqual(r.links,[{lead:'p1',follower:'p2'}]);assert.equal(r.limit,4);
 // a live hand-in is pinned too
 assert.equal(M.routeLayout(s,{p1:{tab:true},p2:{live:true}},[],new Set()).panes.find(p=>p.id==='p2').pinned,true);
});

test('clips: one follower per lead, one lead per follower; dropped with either pane; drawn on the divider between them',()=>{
 let c=M.addClip([],'p1','p2');assert.deepEqual(c,[{lead:'p1',follower:'p2'}]);
 c=M.addClip(c,'p1','p3');assert.deepEqual(c,[{lead:'p1',follower:'p3'}]);
 c=M.addClip(c,'p4','p3');assert.deepEqual(c,[{lead:'p4',follower:'p3'}]);
 assert.deepEqual(M.addClip(c,'p1','p1'),c);
 assert.deepEqual(M.dropClips([{lead:'p1',follower:'p2'},{lead:'p3',follower:'p4'}],'p2'),[{lead:'p3',follower:'p4'}]);
 assert.deepEqual(M.keepClips([{lead:'p1',follower:'p2'},{lead:'p1',follower:'p9'},{lead:'p2',follower:'p2'},7],['p1','p2']),[{lead:'p1',follower:'p2'}]);
 const f=M.fitDesk(two(),TAB,D1707);
 assert.equal(M.clipDivider(f,{lead:'p1',follower:'p2'}),f.dividers[0].id);
 const g=M.fitDesk(Lay.open(two(),'p2','bottom',{kind:'page',url:'/c'},{focus:false}),TAB,D1707);
 assert.equal(M.clipDivider(g,{lead:'p1',follower:'p3'}),null,'p1 and p3 are not the two sides of one divider');
});

test('back lists: at most 20, no repeat of the last',()=>{
 let b=[];for(let i=0;i<25;i++)b=M.pushBack(b,{kind:'page',url:'/p'+i});
 assert.equal(b.length,20);assert.equal(b[0].url,'/p5');
 assert.equal(M.pushBack(b,{kind:'page',url:'/p24'}).length,20);
 assert.deepEqual(M.pushBack([],{kind:'page',url:''}),[]);
});

test('the record: made and read back the same; repaired or refused when it cannot be used',()=>{
 const s=Lay.open(two(),'p2','bottom',{kind:'pdf',url:'/courses/101/files/10119',title:'Slides'},{focus:false});
 const extra={p1:{tab:true,scroll:{x:0,y:640}},p2:{pin:true,back:[{kind:'page',url:'/courses/101/pages/b'}],junk:1},p3:{info:{file:'10119',name:'Slides 1.pdf'}}};
 const rec=M.makeRecord({s,extra,clips:[{lead:'p1',follower:'p2'}],tab:{path:'/courses/101/modules',title:'Modules'},framing:'ok',now:5});
 assert.equal(rec.v,1);assert.equal(rec.t,5);assert.equal(rec.left,false);assert.equal(typeof rec.layout,'string');
 assert.ok(!('junk' in rec.extra.p2));
 const back=M.readRecord(JSON.stringify(rec));
 assert.equal(back.error,null);
 assert.deepEqual(back.state.panes.map(p=>[p.id,p.kind,p.url]),s.panes.map(p=>[p.id,p.kind,p.url]));
 assert.deepEqual(back.extra.p1,{tab:true,scroll:{x:0,y:640}});assert.equal(back.extra.p2.pin,true);
 assert.deepEqual(back.clips,[{lead:'p1',follower:'p2'}]);
 assert.ok(M.readRecord('{').error);assert.ok(M.readRecord({v:2}).error);
 assert.ok(M.readRecord({...rec,extra:{p1:{},p2:{},p3:{}}}).error,'no tab pane');
 const solo=M.makeRecord({s:one(),extra:TAB,clips:[],tab:{path:'/x'},now:1});
 assert.ok(M.readRecord(solo).error,'one pane is no desk');
 assert.equal(M.makeRecord({s:null}),null);
 assert.equal(M.makeRecord({s,extra,clips:[],tab:{path:'/x'},left:true,framing:'refused',now:1}).framing,'refused');
});

// (a security review, finding 5: a saved record cannot make a pane live; only the reading view's Open
// live can, after it has read what kind of assignment it is)
test('a pane saved live comes back as its reading view, never live',()=>{
 const rec=(url,kind='page')=>{
  const s=Lay.open(two('page','/courses/101/modules'),'p2','bottom',{kind,url,title:'Lab report'},{focus:false});
  return JSON.stringify(M.makeRecord({s,extra:{p1:{tab:true},p2:{},p3:{live:true,pin:true}},clips:[],tab:{path:'/courses/101/modules'},now:1}));
 };
 for(const opts of [undefined,{origin:'https://canvas.example.test'}]){
  const r=M.readRecord(rec('/courses/101/assignments/7'),opts),p3=r.state.panes.find(p=>p.id==='p3');
  assert.equal(r.error,null);
  assert.deepEqual([p3.kind,p3.url,p3.title],['reading','/courses/101/assignments/7','Lab report']);
  assert.equal(r.extra.p3.live,undefined);assert.equal(r.extra.p3.pin,true,'its other flags stay');
  // a pane that is no hand-in page only loses the flag
  const q=M.readRecord(rec('/courses/101/pages/a'),opts),q3=q.state.panes.find(p=>p.id==='p3');
  assert.deepEqual([q3.kind,q3.url],['page','/courses/101/pages/a']);assert.equal(q.extra.p3.live,undefined);
  // the live flag on the tab pane or on a reading view is dropped too, and nothing else changes
  const t=Lay.open(two('page','/courses/101/assignments/7'),'p2','bottom',{kind:'reading',url:'/courses/101/assignments/8'},{focus:false});
  const u=M.readRecord(JSON.stringify(M.makeRecord({s:t,extra:{p1:{tab:true,live:true},p2:{},p3:{live:true}},clips:[],tab:{path:'/courses/101/assignments/7'},now:1})),opts);
  assert.equal(u.error,null);
  assert.deepEqual(u.state.panes.map(p=>[p.id,p.kind,p.url]),t.panes.map(p=>[p.id,p.kind,p.url]));
  assert.equal(u.extra.p1.live,undefined);assert.equal(u.extra.p3.live,undefined);
 }
});

// (a security review, finding 6: saved state is checked before anything in it is framed or opened)
// Open in Canvas's own viewer put the PDF on the pane's Back list without its file info, and Back opened a PDF
// pane with nothing in it
test('Back brings a PDF back with its file: the entry keeps the info, the record keeps it, an entry without it reads its address',()=>{
 const info={file:'10119',name:'Slides 1.pdf',url:'https://x.example/files/10119/download',path:'/courses/101/files/10119'};
 const list=M.pushBack([],{kind:'pdf',url:'/courses/101/files/10119',title:'Slides 1.pdf',info});
 assert.deepEqual(list,[{kind:'pdf',url:'/courses/101/files/10119',title:'Slides 1.pdf',info}]);
 assert.deepEqual(M.pushBack([],{kind:'page',url:'/courses/101/pages/a',title:'A',info}),[{kind:'page',url:'/courses/101/pages/a',title:'A'}],'only a PDF keeps it');
 assert.deepEqual(M.pushBack([],{kind:'pdf',url:'/courses/101/files/1',info:{file:'1',name:'x'.repeat(3000)}}),[{kind:'pdf',url:'/courses/101/files/1'}],'too long: left out');
 assert.deepEqual(M.backContent(list[0]),{kind:'pdf',url:'/courses/101/files/10119',title:'Slides 1.pdf',info});
 // (an entry kept by an earlier version: the file its address names)
 assert.deepEqual(M.backContent({kind:'pdf',url:'/courses/101/files/10119',title:'Slides 1.pdf'}),{kind:'pdf',url:'/courses/101/files/10119',title:'Slides 1.pdf',info:{file:'10119',name:'Slides 1.pdf',path:'/courses/101/files/10119'}});
 // (no file at all: its own Canvas page, never an empty PDF pane)
 assert.deepEqual(M.backContent({kind:'pdf',url:'/courses/101/pages/notes',title:'Notes'}),{kind:'page',url:'/courses/101/pages/notes',title:'Notes'});
 assert.deepEqual(M.backContent({kind:'pdf',url:'/courses/101/pages/notes',info:{file:'',name:'x'}}),{kind:'page',url:'/courses/101/pages/notes',title:''});
 assert.deepEqual(M.backContent({kind:'page',url:'/courses/101/pages/a',title:'A'}),{kind:'page',url:'/courses/101/pages/a',title:'A'});
 assert.equal(M.backContent(null),null);assert.equal(M.backContent({kind:'pdf'}),null);
 // (the record: kept through makeRecord and readRecord; a path that is not this Canvas's is dropped with it)
 let s=Lay.create({limit:4,panes:[{kind:'page',url:'/courses/101/modules'}]});s=Lay.open(s,'p1','right',{kind:'page',url:'/courses/101/files/10119',title:'Slides 1.pdf'},{focus:false});
 const extra={p1:{tab:true},p2:{back:[{kind:'pdf',url:'/courses/101/files/10119',title:'Slides 1.pdf',info}]}};
 const back=M.readRecord(JSON.stringify(M.makeRecord({s,extra,clips:[],tab:{path:'/courses/101/modules'},now:1})),{origin:TEST_ORIGIN});
 assert.equal(back.error,null);assert.deepEqual(back.extra.p2.back,[{kind:'pdf',url:'/courses/101/files/10119',title:'Slides 1.pdf',info}]);
 const bad={p1:{tab:true},p2:{back:[{kind:'pdf',url:'/courses/101/files/10119',info:{...info,path:'//x'}}]}};
 const b2=M.readRecord(M.makeRecord({s,extra:bad,clips:[],tab:{path:'/courses/101/modules'},now:1}),{origin:TEST_ORIGIN});
 assert.deepEqual(b2.extra.p2.back,[{kind:'pdf',url:'/courses/101/files/10119'}]);
 assert.deepEqual(M.backContent(b2.extra.p2.back[0]).info,{file:'10119',name:'',path:'/courses/101/files/10119'});
});

// the room a PDF took from the side it opened beside is kept in the record: after a reload, closing it gives
// that side its room back
test('the record keeps the room each pane took: a PDF closed after a reload gives its side the room back',()=>{
 let s=Lay.create({limit:4});s=Lay.open(s,null,'right',{kind:'home',url:'/',title:'Home'});
 s=Lay.open(s,'p1','right',{kind:'page',url:'/courses/101/modules'},{share:.5,focus:false});
 s=Lay.open(s,'p2','right',{kind:'file',url:'/courses/101/files/10119'},{share:.4,focus:false});
 s=Lay.replace(s,'p3',{kind:'pdf',url:'/courses/101/files/10119',title:'Slides 1.pdf'});
 const back=M.readRecord(JSON.stringify(M.makeRecord({s,extra:TAB,clips:[],tab:{path:'/'},now:1})),{origin:TEST_ORIGIN});
 assert.equal(back.error,null);assert.deepEqual(back.state.took,[['p2','p1'],['p3','p2']]);
 assert.deepEqual(Lay.close(back.state,'p3').root.sizes,[.5,.5]);
});

// two PDFs pressed in one side, each placed where placeFor puts it. On the 1707 desk the second goes under the side:
// row(Home col(side P2) P1), and closing the first gives its room to the side's column (Home grew before:
// [.625,.375]). On the 1366 desk the first goes under the side and the second is its tab.
test('two PDFs pressed in the side, placed by placeFor on the 1707 and 1366 desks: closed in either order, the side ends with its room',()=>{
 const sz=n=>n.sizes.map(x=>Math.round(x*1000)/1000),sh=n=>n.t==='slot'?n.ids.join('+'):n.t+'('+n.kids.map(sh).join(' ')+')';
 for(const [name,D,sides,open3,close1,close2] of [
  ['1707',{...D1707,tabIsHome:true},'right right right','row(p1 p2 p4 p3)',[[.5,.3,.2],'row(p1 p2 p4)'],[[.5,.3,.2],'row(p1 p2 p3)']],
  ['1366',{...D1366,tabIsHome:true},'right right bottom','row(p1 col(p2 p4) p3)',[[.5,.5],'row(p1 col(p2 p4))'],[[.5,.3,.2],'row(p1 p2 p3)']],
  ['1000',{width:916,height:700,tabIsHome:true},'right bottom tab','row(p1 col(p2+p4 p3))',[[.5,.5],'row(p1 p2+p4)'],[[.5,.5],'row(p1 col(p2 p3))']]]){
  let s=Lay.create({limit:6,panes:[{kind:'home',url:'/'}]});const side=[];
  const open=(sender,c)=>{const pl=M.placeFor(s,TAB,sender,c,D);side.push(pl.side);const b=s.panes.map(p=>p.id);s=Lay.open(s,sender,pl.side,c,pl.side==='tab'?{focus:false}:{share:pl.share,focus:false});return s.panes.find(p=>!b.includes(p.id)).id;};
  const S1=open('p1',{kind:'page',url:'/courses/101/modules',title:'S1'}),P1=open(S1,{kind:'pdf',url:'/courses/101/files/10119',title:'P1'}),P2=open(S1,{kind:'pdf',url:'/courses/101/files/10129',title:'P2'});
  assert.equal(side.join(' '),sides,name);assert.equal(sh(s.root),open3,name);
  const a=Lay.close(s,P1);assert.equal(sh(a.root),close1[1],name);assert.deepEqual(sz(a.root),close1[0],name+' P1 closed first'); // before, 1707: [.625,.375]
  const a2=Lay.close(a,P2);assert.equal(sh(a2.root),'row(p1 p2)');assert.deepEqual(sz(a2.root),[.5,.5],name+' then P2');            // before, 1707: [.625,.375]
  const b=Lay.close(s,P2);assert.equal(sh(b.root),close2[1],name);assert.deepEqual(sz(b.root),close2[0],name+' P2 closed first'); // as before
  const b2=Lay.close(b,P1);assert.equal(sh(b2.root),'row(p1 p2)');assert.deepEqual(sz(b2.root),[.5,.5],name+' then P1');            // before, 1707: [.625,.375]
 }
});

const TEST_ORIGIN='https://canvas.example.test';
const POISON=['https://x','//x','/\\x','javascript:alert(1)','/courses/101//pages/a','/courses/101/pages/a%2Fb','/courses/101/pages/a.','data:text/html,x',' /courses/101/pages/a'];
test('a poisoned saved workspace: a pane, a back entry or a PDF\'s details that are not this Canvas are dropped, the rest is kept',()=>{
 // (a leading space is cut by the layout itself before anything is saved)
 for(const bad of POISON.filter(b=>b.trim()===b)){
  const s=Lay.open(one(),'p1','right',{kind:'page',url:bad,title:'X'},{focus:false});
  const extra={p1:{tab:true},p2:{live:true,back:[{kind:'page',url:bad},{kind:'page',url:'/courses/101/pages/b'}],info:{path:bad,file:'1',name:'a.pdf'}}};
  const rec=JSON.stringify(M.makeRecord({s,extra,clips:[],tab:{path:'/courses/101/modules'},now:1}));
  const r=M.readRecord(rec,{origin:TEST_ORIGIN});
  assert.equal(r.error,null,bad);
  const p2=r.state.panes.find(p=>p.id==='p2');
  assert.ok(p2.url===''&&(p2.kind==='picker'||s.panes[1].url===''),bad+': the pane is emptied ('+p2.kind+' '+p2.url+')');
  assert.deepEqual(r.extra.p2.back,[{kind:'page',url:'/courses/101/pages/b'}],bad+': the bad back entry goes');
  assert.equal(r.extra.p2.info,undefined,bad+': the PDF details go');
  if(s.panes[1].url)assert.equal(r.extra.p2.live,undefined,bad+': the emptied pane is not live');
  // a tab pane (the page itself) with such an address: the whole record is refused
  const t=Lay.open(Lay.create({limit:4,panes:[{kind:'page',url:bad}]}),'p1','right',{kind:'page',url:'/courses/101/pages/a'},{focus:false});
  if(t.panes[0].url)assert.ok(M.readRecord(JSON.stringify(M.makeRecord({s:t,extra:{p1:{tab:true}},clips:[],tab:{path:'/x'},now:1})),{origin:TEST_ORIGIN}).error,bad+' in the tab pane');
 }
 // good addresses, a quiz kept as its still, and the Picker are kept as they were
 const s=Lay.open(two('page','/courses/101/pages/a'),'p2','bottom',{kind:'page',url:'/courses/101/quizzes/5/take'},{focus:false});
 const r=M.readRecord(JSON.stringify(M.makeRecord({s,extra:{p1:{tab:true},p2:{back:[{kind:'page',url:'/courses/101/modules'}]}},clips:[],tab:{path:'/courses/101/modules'},now:1})),{origin:TEST_ORIGIN});
 assert.deepEqual(r.state.panes.map(p=>p.url),s.panes.map(p=>p.url));assert.deepEqual(r.extra.p2.back,[{kind:'page',url:'/courses/101/modules'}]);
 assert.equal(M.stillOf(r.state.panes[2]),'quiz','a quiz is never framed: it shows as its still');
 for(const bad of POISON)assert.equal(M.safeUrl(bad,TEST_ORIGIN),false,bad);
 for(const good of ['','/courses/101/pages/a','/courses/101/files/5?wrap=1','/courses/101/quizzes/5/take'])assert.equal(M.safeUrl(good,TEST_ORIGIN),true,good);
});

test('Open live is for a hand-in page only: a quiz, an outside tool or a New Quizzes assignment opens only in a tab',()=>{
 assert.equal(M.liveAllowed({submission_types:['online_upload','online_text_entry']}),true);
 assert.equal(M.liveAllowed({is_quiz_lti_assignment:true,submission_types:['external_tool']}),false,'New Quizzes');
 assert.equal(M.liveAllowed({is_quiz_lti_assignment:true}),false);assert.equal(M.liveAllowed({isQuizLtiAssignment:true}),false);
 assert.equal(M.liveAllowed({submission_types:['online_quiz']}),false);assert.equal(M.liveAllowed({submissionTypes:['external_tool']}),false);
});

test('Open live fails closed: an assignment record that is not an object (nothing read) never allows it',()=>{
 for(const raw of [undefined,null,'',0,true,'{"submission_types":["online_upload"]}',[{submission_types:['online_upload']}]])assert.equal(M.liveAllowed(raw),false,JSON.stringify(raw));
 assert.equal(M.liveAllowed({submission_types:['online_upload']}),true,'a hand-in page read as one still allows it');
});

test('a live pane stays live only on its own assignment: another assignment, another page, an odd form or no key ends it',()=>{
 assert.equal(M.liveStays('101/7','/courses/101/assignments/7'),true);
 assert.equal(M.liveStays('101/7','/courses/101/assignments/7/submissions/3?x=1'),true,'within its own assignment');
 assert.equal(M.liveStays('101/7','/courses/101/assignments/8'),false,'another assignment');
 assert.equal(M.liveStays('101/7','/courses/101/pages/notes'),false,'a page that is no assignment');
 assert.equal(M.liveStays('101/7','/courses/101/assignments//7'),false,'an odd form');
 assert.equal(M.liveStays('101/7','/courses/101/assignments/7?become_user_id=2'),false,'a blocked address');
 for(const key of ['',true,'101','101/7/1'])assert.equal(M.liveStays(key,'/courses/101/assignments/7'),false,String(key));
 assert.equal(M.liveStays('101/7',''),false);assert.equal(M.liveStays('101/7',null),false);
});

test('an outside tool is never framed: it opens as its still (Open in tab), and saved state keeps it as one',()=>{
 for(const p of ['/courses/101/external_tools/5','/courses/101/external_tools/retrieve?url=x','/accounts/1/external_tools/7']){
  assert.deepEqual(M.contentFor({path:p}),{kind:'page',url:p,title:'',still:'tool'},p);
  assert.equal(M.stillOf({kind:'page',url:p}),'tool',p);assert.equal(M.isToolPath(p),true,p);
 }
 assert.equal(M.stillOf({kind:'page',url:'/courses/101/pages/a'}),null);assert.equal(M.isToolPath('/courses/101/modules'),false);
 assert.equal(M.stillOf({kind:'page',url:'/courses/101/quizzes/5'}),'quiz','a quiz is still the quiz still');
 assert.equal(M.safeUrl('/courses/101/external_tools/5',TEST_ORIGIN),true,'kept in saved state, shown as its still');
});

test('the PDF view taking the page asks first, as Leave does, for every busy pane but the tab\'s and every live hand-in',()=>{
 assert.deepEqual(M.yieldList({tabId:'p1',busy:new Set(['p1','p2']),live:[]}),['p2']);
 assert.deepEqual(M.yieldList({tabId:'p1',busy:new Set(),live:['p3']}),['p3'],'a live hand-in: an upload may be under way');
 assert.deepEqual(M.yieldList({tabId:'p1',busy:new Set(['p3']),live:['p3','p1']}),['p3'],'each once; the tab page itself stays');
 assert.deepEqual(M.yieldList({tabId:'p1',busy:new Set(['p1'])}),[],'nothing to lose: the desk steps aside at once');
});

test('the dock room: Canvas Harness\'s page dock reserves its width only in a cell that has it (Quick open over a narrow pane)',()=>{
 assert.equal(M.DOCK_ROOM,1016);assert.equal(M.dockFits(1015),false);assert.equal(M.dockFits(635),false);assert.equal(M.dockFits(1016),true);assert.equal(M.dockFits(1623),true);
});

test('Leave lists what would be lost; Open live goes live, swaps a free live pane, or opens a tab',()=>{
 const busy=new Set(['p1','p2','p3']);
 assert.deepEqual(M.leaveList({from:'p1',tabId:'p1',busy}),['p2','p3']);
 assert.deepEqual(M.leaveList({from:'p2',tabId:'p1',busy}),['p1','p2','p3']);
 assert.deepEqual(M.liveDecision({id:'p2',panes:[{id:'p2'}],tabLive:false}),{action:'live'});
 assert.deepEqual(M.liveDecision({id:'p2',panes:[{id:'p2'},{id:'p3',live:true,framed:true}],tabLive:false}),{action:'swap',demote:'p3'});
 assert.deepEqual(M.liveDecision({id:'p2',panes:[{id:'p2'},{id:'p3',live:true,framed:true,busy:true}]}),{action:'tab'});
 assert.deepEqual(M.liveDecision({id:'p2',panes:[{id:'p2'}],tabLive:true}),{action:'tab'});
 // another page where something is typed: asked first; not when the side is at that page already, or nothing is typed
 const at='/courses/5/discussion_topics/9',to='/courses/5/assignments/77';
 assert.equal(M.turnAsks({busy:true,at,to}),true);assert.equal(M.turnAsks({busy:true,at,to:''}),true,'Back names no page');assert.equal(M.turnAsks({busy:true}),true);
 assert.equal(M.turnAsks({busy:false,at,to}),false);assert.equal(M.turnAsks({busy:true,at:to+'#content',to}),false);assert.equal(M.turnAsks(),false);
});

test('Rule T: a free framed page in the tab pane\'s place loads it; else a new tab there; else route',()=>{
 const s=Lay.open(one(),'p1','tab',{kind:'page',url:'/courses/101/pages/a'},{focus:false});
 assert.deepEqual(M.ruleT(s,TAB,new Set(),'p1'),{action:'load',pane:'p2'});
 assert.deepEqual(M.ruleT(s,TAB,new Set(['p2']),'p1'),{action:'open'});
 assert.deepEqual(M.ruleT(s,{...TAB,p2:{pin:true}},new Set(),'p1'),{action:'open'});
 assert.deepEqual(M.ruleT(two(),TAB,new Set(),'p1'),{action:'open'},'a neighbour beside is not in the tab pane\'s place');
 let full=one();for(let i=0;i<3;i++)full=Lay.open(full,'p1','right',{kind:'picker'},{focus:false});
 assert.deepEqual(M.ruleT(full,TAB,new Set(),'p1'),{action:'route'});
});

test('Home: focus Home where it is, open one under the limit, replace the least recent free pane, navigate when refused',()=>{
 assert.deepEqual(M.homeAction(one('home','/'),TAB,new Set(),{tabIsHome:true}),{action:'focus',pane:'p1'});
 assert.deepEqual(M.homeAction(two('home','/?reserve=open'),TAB,new Set()),{action:'focus',pane:'p2'});
 assert.deepEqual(M.homeAction(two(),TAB,new Set()),{action:'open'});
 assert.deepEqual(M.homeAction(two(),TAB,new Set(),{refused:true}),{action:'navigate'});
 let full=two();for(let i=0;i<2;i++)full=Lay.open(full,'p2','right',{kind:'picker'},{focus:false});
 full=Lay.focus(Lay.focus(Lay.focus(full,'p2'),'p4'),'p3');
 assert.deepEqual(M.homeAction(full,TAB,new Set()),{action:'replace',pane:'p2'});
 assert.deepEqual(M.homeAction(full,TAB,new Set(['p2'])),{action:'replace',pane:'p4'});
 assert.deepEqual(M.homeAction(full,{...TAB,p3:{pin:true},p4:{pin:true}},new Set(['p2'])),{action:'none'});
});

test('keys: Alt+W and Alt+Q by key or code, from a keydown or a forwarded key; the bus\'s chords win',()=>{
 const split=M.chordOf(null,'split'),next=M.chordOf({DESK_KEYS:{next:{alt:true,ctrl:true,key:'q'}}},'next');
 assert.equal(M.keyIs({altKey:true,key:'w'},split),true);assert.equal(M.keyIs({altKey:true,key:'W'},split),true);
 assert.equal(M.keyIs({altKey:true,key:'∑',code:'KeyW'},split),true,'a layout that types another letter');
 assert.equal(M.keyIs({alt:true,key:'w'},split),true,'a pane\'s forwarded key');
 assert.equal(M.keyIs({key:'w'},split),false);assert.equal(M.keyIs({altKey:true,ctrlKey:true,key:'w'},split),false);
 assert.equal(M.keyIs({altKey:true,metaKey:true,key:'w'},split),false);
 assert.equal(M.keyIs({altKey:true,key:'q'},next),false);assert.equal(M.keyIs({altKey:true,ctrlKey:true,key:'q'},next),true);
 assert.equal(M.keyIs(null,split),false);
});

test('Send to side: on per list kind sends links beside, missing means off; the Layout map is in fractions',()=>{
 assert.equal(M.linksFor('modules',{}),'in-place');assert.equal(M.linksFor('modules',{modules:false}),'in-place');assert.equal(M.linksFor('modules',{modules:true}),'auto');
 assert.equal(M.linksFor('page',{page:false}),'auto','not a list kind');
 const f=M.fitDesk(two(),TAB,D1707),m=M.miniRects(f);
 assert.equal(m.length,2);assert.equal(m[0].x,0);assert.ok(Math.abs(m[1].x-820/1623)<1e-9);assert.equal(m[0].h,1);
 assert.deepEqual(M.miniRects(null),[]);
});

test('a strap too narrow for the names shows every drawing before anything goes to More',()=>{
 const full={title:70,back:60,face:76,pin:64,wide:60,close:62,add:100,more:56},small=Object.fromEntries(Object.keys(full).filter(k=>k!=='title').map(k=>[k,27]));
 const wide=M.tagFit(full,700,small);assert.equal(wide.bare,false);assert.deepEqual(wide.more,[]);assert.ok(wide.inline.includes('face'));
 // (Add a side gives its word up first: the others keep their names)
 for(const w of [500,460]){const f=M.tagFit(full,w,small);assert.equal(f.bare,false,w+'');assert.equal(f.bareAdd,true,w+'');assert.deepEqual(f.more,[]);}
 for(const w of [432,400,380]){const f=M.tagFit(full,w,small);assert.equal(f.bare,true,w+'');assert.deepEqual(f.more,[],w+' px: nothing hidden');assert.deepEqual(f.inline,['back','face','pin','wide','close','add']);}
 const least=M.tagFit(full,220,small);assert.equal(least.bare,true);assert.ok(least.more.length&&!least.more.includes('close')&&least.inline.includes('more'),'only then More, and never Close');
 // (without the drawings' widths it answers as before)
 assert.equal(M.tagFit(full,432).bare,undefined);
});

test('closing the only other side in view: the page behind takes its room, and the last one closed ends Split',()=>{
 const mk=(front,dir='right')=>{   // the tab's page p1, a side beside it, a third page stacked with p1
  let s=Lay.create({panes:[{id:'p1',kind:'page',url:'/courses/1'}]});
  s=Lay.open(s,'p1',dir,{id:'p2',kind:'home',url:'/'},{share:.4});
  s=Lay.open(s,'p1','tab',{id:'p3',kind:'page',url:'/courses/1/pages/a'});
  return front?s:Lay.focus(s,'p1');
 };
 for(const front of [true,false]){
  const s=mk(front),n=M.closeSide(s,TAB,'p2');
  assert.deepEqual(n.root.kids.map(k=>k.ids),[['p1'],['p3']],'side by side again');
  assert.ok(Math.abs(n.root.sizes[1]-.4)<1e-5,'as wide as the one that closed');
  assert.equal(n.focus,front?'p3':'p1','what was in use stays in use');
  assert.equal(n.panes.length,2);
 }
 assert.deepEqual(M.closeSide(mk(true,'left'),TAB,'p2').root.kids.map(k=>k.ids),[['p3'],['p1']],'on the side the closed one stood');
 const c=M.closeSide(mk(true,'bottom'),TAB,'p2');assert.equal(c.root.t,'col');assert.deepEqual(c.root.kids.map(k=>k.ids),[['p1'],['p3']]);
 // another side is still in view: nothing moves out
 let three=mk(true);three=Lay.open(three,'p2','right',{id:'p4',kind:'page',url:'/courses/2'});
 const t=M.closeSide(three,TAB,'p4');assert.deepEqual(t.root.kids.map(k=>k.ids),[['p1','p3'],['p2']]);
 assert.deepEqual(M.closeSide(mk(true),TAB,'p3'),Lay.close(mk(true),'p3'),'a stacked page closing leaves the sides as they are');
 // all stacked in one place by hand: they stay stacked
 let one=mk(true);one=Lay.move(one,'p2','p1','tab');
 assert.deepEqual(M.closeSide(one,TAB,'p3').root.ids.sort(),['p1','p2']);
 // two sides only, or a pane it does not know: as the engine answers
 const two=Lay.close(mk(true),'p3');assert.deepEqual(M.closeSide(two,TAB,'p2'),Lay.close(two,'p2'));
 assert.equal(M.closeSide(two,TAB,'zz'),two);
 // wide does not outlive it
 assert.equal(M.closeSide(Lay.maximise(mk(true),'p2'),TAB,'p2').wide,false);
});
