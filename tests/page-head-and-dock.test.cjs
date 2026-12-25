'use strict';
// The head of Home where the course list is away (a window of 601 to 900px, or Course list off), and the dock on dark looks.
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {fixture}=require('./dashboard-heading-fixture.cjs');
const DIR=path.join(__dirname,'..','extension'),read=file=>fs.readFileSync(path.join(DIR,file),'utf8');
const DARK=['blueprint','sea','starry','stars','newyear'],DAY=['maple','winter','christmas','thanksgiving'];
function parse(text){
 const out=[],stack=[];let buf='';
 for(const ch of text.replace(/\/\*[\s\S]*?\*\//g,'')){
  if(ch==='{'){stack.push(buf.replace(/\s+/g,' ').trim());buf='';}
  else if(ch==='}'){const sel=stack.pop();if(sel&&!sel.startsWith('@')&&buf.trim())out.push({sel,at:stack.filter(s=>s.startsWith('@')).join(' '),body:buf.replace(/\s+/g,' ').trim()});buf='';}
  else buf+=ch;
 }
 return out;
}
const refresh=parse(read('refresh.css')),customize=parse(read('customize.css')),responsive=parse(read('responsive-layout.css')),scenes=parse(read('scene-themes.css'));
const SIDE=':not([data-course-navigation=topbar], [data-course-navigation=dock])';

test('from 801px the page runs to the foot of the window, and its status line is for screen readers',()=>{
 const at='@media (min-width: 801px)',column=refresh.find(r=>r.at===at&&r.sel===`.rd${SIDE} .rd-shell > .rd-workspace`),status=refresh.find(r=>r.at===at&&r.sel===`.rd${SIDE} .rd-status`);
 assert.match(column.body,/height: calc\(100dvh - min\(var\(--rd-rail-top, 150px\), 45dvh\)\)/);assert.match(column.body,/margin-bottom: calc\(-1 \* var\(--rd-status-h, 56px\)\)/);
 for(const part of ['position: absolute','width: 1px','height: 1px','clip-path: inset(50%)'])assert.ok(status.body.includes(part),part);
 assert.doesNotMatch(status.body,/display: none|visibility: hidden/,'it is still read aloud');
});
test('with the courses across the top the page runs to the foot of the window too',()=>{
 const TOP='.rd[data-course-navigation=topbar]',shared=responsive.findIndex(r=>r.sel===`${TOP} .rd-shell`&&/(?:^|;)\s*height:\s*max\([^;]*--rd-status-h/.test(r.body)),own=responsive.findIndex(r=>r.sel===`${TOP} .rd-shell`&&/margin-bottom/.test(r.body));
 assert.ok(shared>=0&&own>shared,'it stands after the rule that leaves room for the status line: the two weigh the same');
 assert.match(responsive[own].body,/height:max\(0px,calc\(100dvh - var\(--rd-rail-top,150px\)\)\)/);assert.match(responsive[own].body,/margin-bottom:calc\(-1 \* var\(--rd-status-h,56px\)\)/);
 const status=responsive.find(r=>r.sel===`${TOP} .rd-status`).body;for(const part of ['position:absolute','width:1px','height:1px','clip-path:inset(50%)'])assert.ok(status.includes(part),part);
 assert.doesNotMatch(status,/display:none|visibility:hidden/,'it is still read aloud');
 // The corner button never lies on the last controls: on five pages at every width, on all of them in a narrow window; a side of Split has no such button.
 const room=responsive.filter(r=>r.sel.includes(TOP)&&/(?:^|;)padding-bottom:64px/.test(r.body));assert.deepEqual(room.map(r=>r.at),['','@media (max-width:800px)']);
 for(const r of room)assert.ok(r.sel.startsWith(':host(:not([data-chd-side]))'),r.sel);
 for(const tab of ['plan','hub','materials','inbox','grades'])assert.ok(room[0].sel.includes(`[data-workspace=${tab}]`),tab);
});
test('with the courses across the top the frames keep both their sides',()=>{
 // Frames are drawn 18px outside their panels, and there the scroller is the shell.
 const shell=scenes.find(r=>r.sel==='.rd.rd[data-theme-kit][data-course-navigation=topbar] .rd-shell');assert.match(shell.body,/margin-inline:-26px -20px/);assert.match(shell.body,/padding-inline:26px 20px/);
});
test('a subject keeps its own drawing on a dark scene, drawn there in pale ink',()=>{
 const pale=scenes.filter(r=>r.body.includes('var(--rd-scene-chalk,var(--rd-ink-2))'));assert.equal(pale.length,2);assert.ok(pale.some(r=>/^stroke:/.test(r.body))&&pale.some(r=>/^fill:/.test(r.body)));
 for(const r of pale){
  for(const id of DARK)assert.ok(r.sel.includes(`[data-theme-kit=${id}]`),id);for(const id of [...DAY,'train'])assert.ok(!r.sel.includes(`[data-theme-kit=${id}]`),id);
  for(const place of ['.rd-course-rail','.rd-heading-art','.rd-assignment-course','.rd-reader-course'])assert.ok(r.sel.includes(place),place);
  assert.ok(!/rd-dock|gi-|rv-/.test(r.sel),'the dock and the painted rooms lay it on light paper');
 }
});
test('the course menu stands at the head of the date line, and never on the greeting or on "Your work"',()=>{
 const at='@container work-area style(--rd-course-menu: line)',line=refresh.filter(r=>r.at===at),area=end=>line.filter(r=>r.sel.endsWith(end)).map(r=>r.body.match(/grid-area: ([^;]+)/)?.[1]).find(Boolean);
 assert.ok(line.length>=7);
 for(const r of line)assert.ok(r.sel.includes('> h1:not([title])'),'a heading without a title attribute is a greeting or "Your work": '+r.sel);
 assert.equal(area('> h1:not([title])'),'1 / 1 / 2 / 3');assert.equal(area('~ .rd-course-select'),'2 / 1');assert.equal(area('~ p'),'2 / 2');
 // The places it is asked for: a window without the list, and Course list off; never a side of Split, the dock or a phone.
 const asked=refresh.filter(r=>/--rd-course-menu: line/.test(r.body));assert.deepEqual(asked.map(r=>r.at).sort(),['@media (min-width: 601px)','@media (min-width: 601px) and (max-width: 900px)']);
 for(const r of asked)assert.ok(r.sel.startsWith(':host(:not([data-chd-side]))'),r.sel);
 assert.ok(asked.find(r=>r.at.includes('900px')).sel.includes(SIDE));
 assert.match(refresh.find(r=>r.sel.endsWith('.rd[data-course-navigation=dock] .rd-course-heading > .rd-course-select')).body,/display: none/);
});
function home(t,settings){
 const frames=new Map();let seq=0;
 const f=fixture({assignments:[{id:'1',course_id:'10',name:'Lab',due_at:'2026-10-18T10:00:00Z'}],setup({env,store,snapshot}){
  env.ReserveCustomization={defaults:{courseNavigation:'sidebar',dockSize:'medium',dockStyle:'tiles',dockLively:true}};
  env.ReserveMotion={create:()=>({syncTabs(){},cancel(){},reveal(){},destroy(){}})};
  env.ReserveSceneThemes={apply(){},remove(){}};
  env.requestAnimationFrame=fn=>{const id=++seq;frames.set(id,fn);return id;};env.cancelAnimationFrame=id=>frames.delete(id);
  store.update(data=>{Object.assign(data.settings,{motion:'gentle',nightArt:30},settings);});
  snapshot.courses=[{id:'10',name:'Chemistry'},{id:'20',name:'History'}];
 }});
 const flush=()=>{for(let i=0;i<5&&frames.size;i++){const work=[...frames.values()];frames.clear();for(const fn of work)fn();}};
 flush();f.tick(0);flush();t.after(()=>f.dashboard.destroy());
 return {c:f.container,set:async next=>{await f.store.update(data=>{Object.assign(data.settings,next);});flush();}};
}
test('the dock is a course list: Course list off says nothing about it',async t=>{
 const {c,set}=home(t,{courseNavigation:'dock',showCourseStrip:false});assert.equal(c.dataset.courses,'true');
 await set({courseNavigation:'sidebar'});assert.equal(c.dataset.courses,'false');
 await set({showCourseStrip:true});assert.equal(c.dataset.courses,'true');
});
test('a scene painted only by day keeps the course drawings in ink under the dark setting',async t=>{
 const {c,set}=home(t,{theme:'dark',sceneTheme:'starry'});assert.equal(c.dataset.night,'chalk');
 for(const scene of DAY){await set({sceneTheme:scene});assert.equal(c.dataset.night,undefined,scene);assert.equal(c.style.getPropertyValue('--rd-chalk'),'',scene);}
 for(const scene of [...DARK,'train','']){await set({sceneTheme:scene});assert.equal(c.dataset.night,'chalk',scene||'no scene');}
 // The course sets take their chalk from the same mark, not from the setting alone.
 assert.ok(refresh.some(r=>r.sel.includes('.rd[data-theme=dark][data-night] .cs-art')));
 // The pony's eyes are drawn with his pen: his still picture keeps its dark line in the dark, as the moving one does.
 assert.ok(!refresh.some(r=>/\.pet(?![\w-])/.test(r.sel)&&r.body.includes('--pet-ink')));
});
test("under a dark scene the page tabs and Edit Home light with the scene's own accent, as the tools beside them do, and Edit Home's light fills its slip",()=>{
 for(const end of [' .t-tab:not([aria-selected=true]):hover',' .rd-bit-ctl:hover']){const r=refresh.find(x=>x.sel.endsWith(end)&&x.body.includes('var(--rd-accent) 12%'));assert.ok(r,end);for(const id of DARK)assert.ok(r.sel.includes(`[data-theme-kit=${id}]`),id);}
 const fill=refresh.find(r=>r.sel.endsWith(' .rd-arrange-guide > div > .rd-bit-ctl:only-child'));assert.match(fill.body,/margin-inline: ?-8px/);assert.match(fill.body,/border-radius: ?inherit/);
});
test("the dock's own menu lies on the page's paper on every dark look, and its little pictures on light paper",()=>{
 const paper=customize.find(r=>r.sel.endsWith(' .rd-dock-menu')&&r.body.includes('--rd-dock-card:')),art=customize.find(r=>r.sel.endsWith(' .rd-dock-pick-art')&&r.body.includes('#EFE6D4'));
 for(const r of [paper,art])for(const look of ['[data-theme=dark]',...DARK.map(id=>`[data-theme-kit=${id}]`)])assert.ok(r.sel.includes(look),look);
 assert.match(paper.body,/--rd-dock-card:color-mix\(in srgb,#D4A27F 9%,var\(--rd-surface\)\)/);
 assert.match(customize.find(r=>r.sel==='.rd .rd-dock-menu::before').body,/background:var\(--rd-dock-card,#F3E9DA\)/);
});
test("the dock's icons, drawn in dark ink, stand on light paper on every scene",()=>{
 const tiles=customize.filter(r=>r.sel.endsWith(' .rd-dock[data-look=tiles]')&&r.body.includes('--rd-dock-paper:#FFFDF8'));assert.equal(tiles.length,1);
 assert.equal(tiles[0].sel,'.rd[data-theme-kit]:is([data-dock-shelf=kraft],[data-theme-kit=train]):not([data-theme=dark]) .rd-dock[data-look=tiles]');
});
test('a rule for the dark scenes names every one of them',()=>{
 for(const file of fs.readdirSync(DIR).filter(f=>f.endsWith('.css')))for(const r of parse(read(file)))for(const [group] of r.sel.matchAll(/:(?:is|where|not)\([^()]*(?:\([^()]*\)[^()]*)*\)/g)){
  const named=DARK.filter(id=>group.includes(`[data-theme-kit=${id}]`));if(named.length<4||/gi-(?:lamp-pool|flame|lamp-smoke)/.test(r.sel))continue;// (no lamp burns under the sea or on a blueprint)
  assert.deepEqual(DARK.filter(id=>!named.includes(id)),[],file+': '+r.sel.slice(0,160));
 }
});
test("in a scene the bar's search is a plate with the same round ends as its neighbours; New Year's stay square, the train's by day are its own labels",()=>{
 const rules=parse(read('scene-themes.css')).filter(r=>r.sel.includes('.rd-bar-search'));
 const who='.rd.rd[data-theme-kit]:not([data-theme-kit=newyear],[data-theme-kit=train]:not([data-theme=dark])) .rd-toolbar > .rd-bar-search';
 assert.deepEqual(rules.map(r=>r.sel.slice(who.length)),[' input',' input:focus',' > .rd-tb-line']);for(const r of rules)assert.ok(r.sel.startsWith(who));
 assert.match(rules[0].body,/border-radius:\s*999px/);assert.match(rules[1].body,/border-color:\s*var\(--rd-mark\)\s*!important/);assert.match(rules[2].body,/display:\s*none/);
 // (its neighbours' ends, and the plain page's field, which is the drawn line itself)
 assert.match(read('scene-themes.css'),/\.rd\[data-theme-kit\] \.rd-toolbar > \.rd-drawer-button \{ border-radius:999px!important; \}/);
 assert.match(read('refresh.css'),/\n\.rd \.rd-toolbar > \.rd-bar-search input \{ border-radius: 0; background: transparent; box-shadow: none; \}/);
});

// A longer name ("Good luck tomorrow, Alexandra") went under the toolbar on ten looks: the words stand on the date line and grow upwards.
test('the greeting on a scene is as large as one line holds, and one of two lines stays below the toolbar',()=>{
 const f=fixture({courseId:'all'});f.tick(0);const h1=f.container.querySelector('.rd-workspace-heading h1'),said=[...h1.childNodes].find(n=>n.nodeType===3)?.data||h1.textContent.replace(/ — your work$/,'');
 assert.match(said,/, Student$/);assert.equal(h1.getAttribute('style'),'--rd-chars:'+[...said].length);f.dashboard.destroy();
 const rule=parse(read('scene-themes.css')).filter(r=>r.sel.includes('h1[style*="--rd-chars"]'));assert.equal(rule.length,1);assert.equal(rule[0].at,'@container work-area (min-width:640px)');
 assert.match(rule[0].body,/font-size:min\(var\(--tk-hello,44px\),max\(var\(--tk-one\),min\(34px,calc\(var\(--tk-one\)\*1\.45\)\)\)\)!important/);
 // every look says how large its greeting is at most and how wide its letters are; the row between toolbar and date holds two lines of 34px
 for(const id of [...DARK,...DAY,'train'].filter(id=>fs.existsSync(path.join(DIR,'themes',id)))){
  const css=read('themes/'+id+'/theme.css'),m=css.match(/\.rd\[data-theme-kit\]\{--tk-hello:(\d+)px;--tk-letter:(\.\d+)/);assert.ok(m,id);
  assert.ok(+m[2]>=.45&&+m[2]<=.8,id);assert.match(css,new RegExp('h1\\{[^}]*font-size:'+m[1]+'px!important'),id+': the same size as its other headings');
 }
});
