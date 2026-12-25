'use strict';
// Progress (Home module): what week-rings.js draws from the count, how it sits on Home, and its styles.
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const R=require('../extension/week-rings.js'),Core=require('../extension/core.js'),Arrange=require('../extension/workspace-arrange.js'),Storage=require('../extension/storage.js');
const NY='America/New_York';
// Wednesday 2026-12-02, noon in New York; the week is Monday 30 November to Sunday 6 December
const now=Date.parse('2026-12-02T17:00:00Z');
const item=(id,dueAt,over={})=>({id:String(id),name:'Work '+id,courseId:'7',dueAt,state:'unsubmitted',submissionTypes:['online_upload'],...over});
const courses=[{id:'7',name:'Chemistry',shortName:'Chemistry',color:'#2E7D6B'},{id:'8',name:'Ethics',shortName:'Ethics',color:'#B5527A'},{id:'9',name:'Latin',shortName:'Latin',color:'#4A6FA5'}];
const context=(items,over={})=>({items,local:{},now,s:{timeZone:NY},courses,courseMap:new Map(courses.map(c=>[c.id,c])),state:{courseId:'all'},...over});
const E=value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const fmt=(value,timeZone,options)=>new Intl.DateTimeFormat('en-US',{timeZone,...options}).format(new Date(value));
const helpers={E,dayKey:Core.dayKey,complete:Core.isComplete,formatDate:fmt};
const action=(name,text,attrs='',cls='')=>`<button type="button" class="${cls}" data-rd-action="${name}" ${attrs}>${text}</button>`;
const draw=(c)=>R.render(c,helpers,{action});
const text=html=>html.replace(/<svg[\s\S]*?<\/svg>/g,'').replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').trim();
const thu='2026-12-04T04:59:00Z',fri='2026-12-05T04:59:00Z',mon='2026-12-01T04:59:00Z';

test('a ring is drawn by hand: two pen circles that run past their start, a wash off the line, the same for a course every time',()=>{
 const half=R.ring('7',1,2),full=R.ring('7',3,3),none=R.ring('7',0,4);
 assert.equal((half.match(/<path class="k" d="M[^"]*C/g)||[]).length,2,'two pen circles drawn as curves');
 assert.match(half,/<g transform="translate\(1\.1 1\.3\)"><path class="tr"[^>]*\/><path class="w"/,'the track and the course wash, laid a little off the pen');
 assert.doesNotMatch(none,/class="w"/,'nothing done: no course wash');assert.doesNotMatch(none,/class="t"/);
 assert.match(full,/class="t"/,'all done: a tick in the middle');assert.doesNotMatch(half,/class="t"/);
 assert.match(half,/<path class="k" d="M[^"]*Q/,'where the work stops, a pen tick across the band');assert.doesNotMatch(full,/<path class="k" d="M[^"]*Q/);
 assert.match(full,/class="h"/,'hatching in the lower right once the wash reaches there');assert.doesNotMatch(R.ring('7',1,4),/class="h"/);
 assert.equal(R.ring('7',1,2),half,'the same course draws the same ring');assert.notEqual(R.ring('8',1,2),half,'another course draws its own');
 assert.doesNotMatch(half+full,/<(circle|rect|line|ellipse)\b/,'nothing ruled: paths only');
 // the pen runs on past its start (an overshoot of more than three units)
 const d=half.match(/<path class="k" d="([^"]*)"/)[1],nums=d.match(/-?\d+(\.\d+)?/g).map(Number),start=[nums[0],nums[1]],end=nums.slice(-2),angle=([x,y])=>Math.atan2(y-32,x-32);
 let gap=angle(end)-angle(start);while(gap<0)gap+=2*Math.PI;assert.ok(gap*27>3&&gap*27<14,'overshoot '+(gap*27).toFixed(1));
});

const ids=html=>[...html.matchAll(/data-rd-action="preview" data-id="([^"]+)"/g)].map(m=>m[1]);
test('a week with work: a ring for each course, in the student\'s course order, and nothing under them until one is pressed',()=>{
 R.choose('');
 const html=draw(context([item(1,thu),item(2,thu,{courseId:'8',state:'graded'}),item(3,mon),item(4,fri,{courseId:'8'}),item(5,thu,{courseId:'9',state:'submitted'}),item(6,'2026-11-20T04:59:00Z',{courseId:'8'}),item('local-1',thu,{personal:true})]));
 assert.match(html,/<div class="wr" data-state="open">/);
 assert.match(text(html),/^This week 2 of 5 done /);
 assert.deepEqual([...html.matchAll(/data-rd-action="rings-course" data-value="(\d+)"/g)].map(m=>m[1]),['7','8','9']);
 assert.match(html,/aria-expanded="false" aria-label="Chemistry: 0 of 2 done"/);assert.match(html,/aria-label="Latin: 1 of 1 done"/);
 assert.match(html,/<span class="wr-count" aria-hidden="true"><b>1<\/b><i>\/2<\/i><\/span>/,'done out of due in the middle of the ring');
 assert.match(html,/style="--rd-course:#2E7D6B;--rd-course-ink:/,'each ring carries its course colour');
 assert.deepEqual(ids(html),[],'Up next lists the work; the rings do not list it again');assert.doesNotMatch(html,/<h3[^>]*>[^<]*<span>Chemistry|wr-open-work|wr-art/);
 assert.doesNotMatch(html,/<img|\son[a-z]+=|javascript:/i);
});

test('a press on a ring opens that course\'s unfinished work, soonest first and then what is late from before; a second press closes it',()=>{
 const c=context([item(1,thu),item(2,fri,{courseId:'8'}),item(3,mon,{courseId:'8'}),item(6,'2026-11-20T04:59:00Z',{courseId:'8'}),item(7,'2026-11-10T04:59:00Z',{courseId:'8'})]);
 R.choose('');assert.equal(R.choose('8'),'8');let html=draw(c);
 assert.match(html,/<div class="wr" data-state="open" data-picked="true">/);
 assert.match(html,/data-value="8" aria-expanded="true"/);assert.match(html,/data-value="7" aria-expanded="false"/);
 assert.deepEqual(ids(html),['3','2','6'],'only as far back as Up next lists late work');
 assert.match(html,/<h3 class="wr-label"><span>Ethics<\/span> <b>3 unfinished<\/b><\/h3>/,'the course is named once, over its rows');
 assert.match(text(html),/Work 3 Mon .* 2 days late/,'a row says when it was due and that it is late');assert.match(text(html),/Work 6 Nov 19, 11:59 PM 13 days late/);
 assert.doesNotMatch(html,/<details/,'three rows: nothing folded');
 assert.equal(R.choose('8'),'','the same ring again closes it');assert.doesNotMatch(draw(c),/data-picked|wr-row/);
 // a course whose week is done, pressed: its line says so
 R.choose('7');html=draw(context([item(1,thu,{state:'graded'}),item(2,thu,{courseId:'8'})]));
 assert.match(html,/<span>Chemistry<\/span> <b>All done<\/b>/);assert.deepEqual(ids(html),[]);R.choose('');
 // a ring pressed that has no ring now is let go
 R.choose('9');assert.doesNotMatch(draw(c),/data-picked/);R.choose('');
});

test('nothing due this week is a drawing with its name; everything done is a ticked ring for each course',()=>{
 R.choose('');
 const empty=draw(context([item(1,'2026-11-20T04:59:00Z',{state:'graded'}),item(2,'2026-11-21T04:59:00Z',{state:'excused'})]));
 assert.match(empty,/data-state="empty"/);assert.match(text(empty),/^This week Nothing due$/);
 assert.match(empty,/<div class="wr-art" role="img" aria-label="Nothing due this week"><svg/);assert.doesNotMatch(empty,/wr-rings|data-rd-action/);
 assert.match(empty,/class="pb"/,'a pencil lies across the week');assert.match(empty,/<text class="l on" x="[\d.]+" y="9.6">W<\/text>/,'today, a Wednesday, is marked');
 const done=draw(context([item(1,thu,{state:'graded'}),item(2,mon,{courseId:'8',state:'submitted'})]));
 assert.match(done,/data-state="done"/);assert.match(text(done),/^This week All 2 done /);assert.equal((done.match(/class="t"/g)||[]).length,2,'a tick in each ring');assert.doesNotMatch(done,/wr-art|wr-count/);
 // late work from before the week is Up next's to list, so a pile of it never hides the drawing
 const late=draw(context([item(1,'2026-11-20T04:59:00Z',{missing:true}),...Array.from({length:24},(_,i)=>item(50+i,new Date(Date.parse('2026-09-30T03:59:00Z')-i*864e5).toISOString(),{missing:true}))]));
 assert.match(late,/<div class="wr-art" role="img" aria-label="Nothing due this week">/);assert.doesNotMatch(late,/wr-row|unfinished/);
});

test('more than five rows fold behind "N more"; names are escaped; the course picked in the course list narrows it',()=>{
 const many=Array.from({length:8},(_,i)=>item(i+1,thu,{name:i===0?'<b>Lab</b> & "notes"':'Work '+(i+1)}));
 R.choose('');R.choose('7');const html=draw(context(many));
 assert.equal((html.match(/class="wr-row"/g)||[]).length,8);
 assert.match(html,/<details class="wr-more" data-rd-section="rings-more"><summary>3 more<\/summary>/);
 assert.match(html,/&lt;b&gt;Lab&lt;\/b&gt; &amp; &quot;notes&quot;/);assert.doesNotMatch(html,/<b>Lab<\/b>/);R.choose('');
 const scoped=draw(context([item(1,thu),item(2,thu,{courseId:'8'})],{state:{courseId:'8'}}));
 assert.deepEqual([...scoped.matchAll(/data-value="(\d+)"/g)].map(m=>m[1]),['8']);assert.match(text(scoped),/^This week 0 of 1 done/);
});

// a layout with Progress taken out (as the student had it before)
const without=tree=>typeof tree==='string'?(tree==='rings'?null:tree):(()=>{const k=tree.children.map(without).filter(Boolean).flatMap(n=>n?.axis===tree.axis?n.children:[n]);return k.length===1?k[0]:{axis:tree.axis,children:k};})();
test('on Home: appended after the modules already there, so nothing on the student\'s Home moves',()=>{
 const starts={
  'Home as it first comes':{},'stacked':{workspaceMode:'stacked'},'panels in the older order':{deskOrder:'work-first'},'Course information hidden':{showCourseInformation:false},
  'a row of added modules on top':(s=>{Arrange.change(s,{type:'add',key:'notes'});Arrange.change(s,{type:'add',key:'clock'});return s;})({}),
  'Help put under Assignment details':(s=>{Arrange.change(s,{type:'dock',key:'help',target:'reader',edge:'bottom'});return s;})({}),
  'Help put beside Course information':(s=>{Arrange.change(s,{type:'dock',key:'help',target:'context',edge:'left'});return s;})({}),
  'a module across the bottom':(s=>{Arrange.change(s,{type:'add',key:'notes'});Arrange.change(s,{type:'dock',key:'notes',target:Arrange.ROOT,edge:'bottom'});return s;})({}),
  'a moved arrangement':(s=>{Arrange.change(s,{type:'dock',key:'work',target:'context',edge:'bottom'});Arrange.change(s,{type:'add',key:'timer'});Arrange.change(s,{type:'dock',key:'timer',target:'reader',edge:'left'});return s;})({})
 };
 for(const [name,s] of Object.entries(starts)){
  const before=Arrange.snapshot(s),sizes=JSON.stringify(Arrange.sizes(s));
  assert.equal(R.place(s),true,name);const after=Arrange.snapshot(s);
  assert.equal(after.order.at(-1),'rings',name+': last in reading order');
  assert.deepEqual(without(after.layout),before.layout,name+': every module where it was');
  assert.deepEqual(after.order.slice(0,-1),before.order,name+': in the same order');
  assert.equal(JSON.stringify(Arrange.sizes(s)),sizes,name+': no width changed');
  assert.doesNotThrow(()=>Arrange.cleanSaved(s),name+': a valid saved setting');
 }
 const s={};assert.equal(R.place(s),true);
 assert.deepEqual(Arrange.snapshot(s).layout,{axis:'x',children:['context','work',{axis:'y',children:['reader','rings']}]},'under Assignment details');
 assert.equal(R.place(s),false,'never twice');assert.ok(s.workspaceUndo,'the student\'s own switch is a move Undo move takes back');
 // placed by Home itself: Undo move still takes back the student's own last move, and leaves Progress where it is
 const kept={};Arrange.change(kept,{type:'add',key:'notes'});R.place(kept,Arrange,{keepUndo:true});
 assert.ok(kept.workspaceUndo,'the student\'s Undo step is still there');
 assert.equal(Arrange.change(kept,{type:'undo'}),true);
 assert.equal(R.shown(kept),true,'Undo move never takes Progress away');assert.equal(Arrange.snapshot(kept).order.includes('notes'),false,'the student\'s move is taken back');
 assert.deepEqual(Arrange.snapshot(kept).layout,{axis:'x',children:['context','work',{axis:'y',children:['reader','rings']}]});
 // the Undo step keeps its course order, its widths and Help's own place (a student who once moved Help, then a module)
 const help={courseOrder:['8','7']};Arrange.change(help,{type:'dock',key:'help',target:'reader',edge:'bottom'});Arrange.setSize(help,'help','l');Arrange.change(help,{type:'add',key:'clock'});
 const step=JSON.parse(JSON.stringify(help.workspaceUndo));R.place(help,Arrange,{keepUndo:true});
 assert.equal(step.helpSize,'l');assert.deepEqual(help.workspaceUndo.helpSize,'l');
 const moved={courseOrder:['7','8','9']};Arrange.change(moved,{type:'course-move',key:'9',target:'7',position:'before'});R.place(moved,Arrange,{keepUndo:true});
 assert.deepEqual(moved.workspaceUndo.courseOrder,['7','8','9']);Arrange.change(moved,{type:'undo'});
 assert.deepEqual([moved.courseOrder,R.shown(moved)],[['7','8','9'],true],'a course moved, then Undo move: the course order comes back, Progress stays');
 assert.ok(Arrange.leaves(help.workspaceUndo.helpLayout).includes('rings'),'Help\'s place given back with Progress in it');
 assert.doesNotThrow(()=>Arrange.cleanSaved(help),'the kept step is a valid saved setting (backups)');
 Arrange.change(help,{type:'undo'});const back=Arrange.snapshot(help);
 assert.equal(back.order.includes('clock'),false);assert.equal(back.order.includes('rings'),true);assert.equal(back.order.includes('help'),true,'Help where the student had put it');
 // an Undo step that cannot be read is kept as it was
 const odd={workspaceUndo:{broken:true}};assert.deepEqual(R.withProgress(odd,Arrange),{broken:true});
 const fresh={};R.place(fresh,Arrange,{keepUndo:true});assert.equal(Object.hasOwn(fresh,'workspaceUndo'),false);
 const none={workspaceUndo:null};R.place(none,Arrange,{keepUndo:true});assert.equal(none.workspaceUndo,null);
 assert.match(R.settingsSwitch(s),/<label class="cz-toggle"><span><strong>Progress<\/strong><\/span><input type="checkbox" role="switch" data-rd-field="home-module" data-widget="rings" data-setting="showProgress" checked>/);
 assert.equal(R.toggle(s,false),true);assert.equal(R.shown(s),false);assert.doesNotMatch(R.settingsSwitch(s),/ checked>/);
 assert.equal(R.toggle(s,true),true);assert.equal(R.shown(s),true);
 assert.equal(Arrange.label('rings'),'Progress');assert.ok(Arrange.EXTRA.includes('rings'));
});

test('on by default: Home puts it in its place once for each student; taken off, it stays off',async()=>{
 const make=data=>{const saves=[];return {saves,store:{get:()=>data},save:fn=>{fn(data);saves.push(1);return Promise.resolve(true);},later:fn=>fn()};};
 const ready=()=>true;
 const data={settings:{},toolbox:{scratchpad:''}},a=make(data);
 assert.equal(R.arrive({store:a.store,save:a.save,later:a.later,ready}),true);
 assert.deepEqual(data.toolbox.placedOnce,['rings']);assert.equal(R.shown(data.settings),true);assert.equal(data.settings.workspaceUndo,undefined);
 assert.deepEqual(Arrange.snapshot(data.settings).layout,{axis:'x',children:['context','work',{axis:'y',children:['reader','rings']}]},'after the modules already there');
 // a student with an arrangement of their own: it arrives after it, and nothing of theirs moves
 const own={settings:{},toolbox:{}};Arrange.change(own.settings,{type:'add',key:'notes'});Arrange.change(own.settings,{type:'dock',key:'reader',target:'context',edge:'top'});
 const was=Arrange.snapshot(own.settings),o=make(own);R.arrive({store:o.store,save:o.save,later:o.later,ready});
 assert.deepEqual(without(Arrange.snapshot(own.settings).layout),was.layout);assert.equal(Arrange.snapshot(own.settings).order.at(-1),'rings');
 assert.equal(R.arrive({store:a.store,save:a.save,later:a.later,ready}),false,'once');
 Arrange.change(data.settings,{type:'remove',key:'rings'});assert.equal(R.arrive({store:a.store,save:a.save,later:a.later,ready}),false);assert.equal(R.shown(data.settings),false,'taken off stays off');
 const page={settings:{},toolbox:{}},p=make(page);assert.equal(R.arrive({store:p.store,save:p.save,later:p.later}),false,'outside the running extension (no chrome.runtime): no save nobody asked for');assert.equal(p.saves.length,0);
 const off={settings:{},toolbox:{}},b=make(off);R.arrive({store:b.store,save:b.save,later:b.later,ready,available:()=>false});assert.equal(b.saves.length,0,'nothing where the module cannot show');
 const gone={settings:{},toolbox:{}},g=make(gone);R.arrive({store:g.store,save:g.save,later:g.later,ready,alive:()=>false});assert.equal(g.saves.length,0,'nothing once Home is gone');
 // the mark is kept by the store and in backups (toolbox keeps fields it does not know)
 const mem=new Map(),adapter={read:async key=>structuredClone(mem.get(key)),write:async(key,value)=>mem.set(key,structuredClone(value))},store=Storage.createStore({accountId:'1',adapter});await store.load();
 await store.update(d=>{d.toolbox={...d.toolbox,placedOnce:['rings']};R.place(d.settings,Arrange,{keepUndo:true});});
 assert.deepEqual(store.get().toolbox.placedOnce,['rings']);assert.ok(Arrange.snapshot(store.get().settings).order.includes('rings'));
 assert.deepEqual(Storage.validateBackup(store.exportBackup()).toolbox.placedOnce,['rings']);store.destroy();
});

test('a Home module like the others: its own drawing in the heading and in Edit Home, label Progress, no description',()=>{
 const env={ReserveWorkspaceArrange:Arrange,ReserveWeekRings:R,ReserveCore:Core};vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../extension/widgets.js'),'utf8'),env);
 const W=env.ReserveWidgets,s={timeZone:NY};R.place(s);
 assert.notEqual(W.glyph('rings'),W.glyph('notes'));
 const module=W.render('rings',{...context([item(1,thu)]),s},helpers);
 assert.match(module,/<section class="rd-widget rd-widget-rings" data-rd-key="widget-rings" data-arrange-key="rings" data-widget="rings" aria-label="Progress">/);
 assert.match(module,/<h2>Progress<\/h2>/);assert.match(module,/<div class="rd-widget-body"><div class="wr" data-state="open">/);
 const card=W.gallery({s},{E}).match(/<li[^>]*data-rd-key="gallery-rings"[\s\S]*?<\/li>/)[0];
 assert.match(card,/<strong>Progress<\/strong><\/div>/,'a name and no hint');assert.match(card,/data-rd-action="widget-remove" data-widget="rings" aria-checked="true"/);
});

test('every way of turning it on puts it in the same place: the Edit Home card, Biscuit, the switches, Home itself',()=>{
 const env={ReserveWorkspaceArrange:Arrange,ReserveWeekRings:R,ReserveCore:Core,ReservePlanner:require('../extension/planner-model.js'),ReserveUI:require('../extension/ui-utils.js'),setTimeout,clearTimeout,setInterval,clearInterval,addEventListener(){},removeEventListener(){}};
 const source=fs.readFileSync(path.join(__dirname,'../extension/widgets.js'),'utf8');vm.runInNewContext(source,env);
 const data={settings:{},toolbox:{}},doc={addEventListener(){},removeEventListener(){},defaultView:env},container={ownerDocument:doc,querySelector:()=>null,querySelectorAll:()=>[]};
 const view=env.ReserveWidgets.create({container,store:{get:()=>data},save:async fn=>{fn(data);return true;},rerender(){},getContext:()=>({personal:data,s:{timeZone:'UTC'},items:[],local:{},courses:[],courseMap:new Map(),now}),helpers:()=>({E,formatDate:()=>'',dayKey:()=>'2026-12-02',complete:()=>false})});
 const click=(action,key)=>view.click({target:{closest:selector=>selector==='[data-rd-action]'?{dataset:{rdAction:action,widget:key}}:null}});
 click('widget-add','rings');
 const placed={};R.place(placed);
 assert.deepEqual(Arrange.snapshot(data.settings).layout,Arrange.snapshot(placed).layout,'the Edit Home card: after the modules already there, as Home places it');
 assert.ok(data.settings.workspaceUndo,'a move Undo move takes back');assert.deepEqual(Array.from(data.toolbox.agentPins),['rings']);
 click('widget-add','notes');assert.deepEqual(Arrange.snapshot(data.settings).layout.children[0],'notes','other modules still go across the top');
 view.destroy();
 // Biscuit's "show the Progress module" (moduleCommand) and the Edit Home card share one helper
 assert.equal((source.match(/\baddModule\(data\.settings,key\)/g)||[]).length,2);
 assert.doesNotMatch(source,/A\.change\(data\.settings,\{type:'add',key\}\)/,'no way of adding a module skips that helper');
});

test('counts stay inside the ring: three digits are set smaller, four or more show the done count only',()=>{
 assert.equal(R.middle(1,3),'<span class="wr-count" aria-hidden="true"><b>1</b><i>/3</i></span>');
 assert.equal(R.middle(3,10),'<span class="wr-count" data-fit="small" aria-hidden="true"><b>3</b><i>/10</i></span>');
 assert.equal(R.middle(12,14),'<span class="wr-count" data-fit="done" aria-hidden="true"><b>12</b></span>');
 const many=[...Array.from({length:14},(_,i)=>item(i+1,thu,{state:i<12?'graded':'unsubmitted'})),...Array.from({length:10},(_,i)=>item(30+i,thu,{courseId:'8',state:i<3?'graded':'unsubmitted'}))];
 const html=draw(context(many));
 assert.match(html,/aria-label="Chemistry: 12 of 14 done"[\s\S]*?<span class="wr-count" data-fit="done" aria-hidden="true"><b>12<\/b><\/span>/,'the press still says 12 of 14');
 assert.match(html,/aria-label="Ethics: 3 of 10 done"[\s\S]*?data-fit="small"/);
});

test('styles: drawn, not boxed; dark and scene papers; narrow and wide modules; motion off and reduced motion',()=>{
 const css=fs.readFileSync(path.join(__dirname,'../extension/widgets.css'),'utf8'),block=css.slice(css.indexOf('/* <progress>'),css.indexOf('/* </progress> */')).replace(/\/\*[\s\S]*?\*\//g,'');
 assert.ok(block.length>2000);
 assert.doesNotMatch(block,/gradient\(|blur\(|drop-shadow|text-shadow|border:\s*1px solid|box-shadow:(?!none)/,'no gradients, glows, blurs or plain boxes');
 assert.match(block,/\.rd\[data-theme=dark\]:not\(\[data-theme-kit\]\) \.wr\{/);assert.match(block,/\.rd\[data-theme-kit\] \.wr\{/);
 assert.match(block,/@container \(max-width:299px\)/);assert.match(block,/@container \(min-width:620px\)/);
 // each ring's wash is its own course's colour: --rd-course is set on the ring's cell, so it is read there (a variable
 // worked out on .wr would give every ring the fallback grey)
 assert.match(block,/\.wr-ring-art \.w\{fill:color-mix\(in srgb,var\(--rd-course,#69758b\) var\(--wr-mix\),var\(--rd-surface\)\)\}/);
 assert.doesNotMatch(block,/\.rd(\[[^\]]+\])*(:not\([^)]*\))? \.wr\{[^}]*var\(--rd-course/,'.wr itself never reads a course colour');
 assert.match(block,/\.wr-ring:focus-visible[^{]*\{outline:2px solid var\(--rd-accent\)/);
 assert.match(block,/\.rd\[data-feature-motion=off\] \.wr \*/);assert.match(block,/@media \(prefers-reduced-motion:reduce\)\{\.rd \.wr \*/);
 // the picked ring: a drawn clay underline and its name in clay, never a box of colour behind it
 assert.doesNotMatch(block,/aria-expanded=true\]\{[^}]*background/);assert.doesNotMatch(block,/--wr-pick/);
 assert.match(block,/\.wr-count\[data-fit=small\] b\{font-size:12px\}/);
 assert.match(block,/@container \(max-width:299px\)\{[^\n]*\.wr-count\[data-fit=small\] i\{display:none\}/,'a narrow module shows "3", not a "3/10" that crosses the pen');
 // clay (the accent) marks only the ring picked and focus
 const accent=[...block.matchAll(/([^{}]+)\{[^}]*var\(--rd-accent\)[^}]*\}/g)].map(m=>m[1].trim()).filter(sel=>!/^\.rd(\[data-theme-kit\])? \.wr$/.test(sel));
 for(const sel of accent)assert.match(sel,/aria-expanded=true|focus-visible/,sel);
});
