'use strict';
// Split (the desk) keeps the tab's own page in a room of the window: desk-shell.js sets --desk-l/r/t/b on html, the
// room's insets from the window's edges, and the rest of the window is under the other sides. What floats over Home
// (position:fixed in Home's shadow root, measured against the window) keeps to that room, so nothing that opens from
// Home's bar stands under the next side. The custom properties inherit into the shadow root; without the desk (and in a
// pane, a frame with no desk in it) they are not set and every rule reads 0, the numbers it had before.
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..','extension',f),'utf8');
// (the public tree spreads long lines, scripts/readable-lines.cjs: these pins read the code with its line breaks taken out)
const flat=s=>s.replace(/\r?\n\s*/g,'');
// the declarations of the first rule whose selector is exactly sel (it starts a rule: after a brace, a line or a comment)
const rule=(css,sel)=>{const m=new RegExp('(?:^|[{}\\n/]) ?'+sel.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+' ?\\{([^}]*)\\}').exec(css);assert.ok(m,'the rule '+sel+' stands');return m[1];};
// every block of that media query, one after another
const media=(css,query)=>{let out='',from=0;for(;;){const at=css.indexOf('@media'+query+'{',from);if(at<0)break;let depth=0,i=css.indexOf('{',at);for(;i<css.length;i++){if(css[i]==='{')depth++;else if(css[i]==='}'&&--depth===0)break;}out+=css.slice(at,i+1)+'\n';from=i+1;}assert.ok(out,'the block '+query+' stands');return out;};
const SIDE='calc(100vw - 16px - var(--desk-l,0px) - var(--desk-r,0px))';

test('the floating cards (Add a task, the day picker, the Due list) are as wide as the side at most, as they were the window\'s',()=>{
 const css=read('widgets.css');
 assert.match(rule(css,'.rd .rd-plan-picker,.rd .rd-plan-addpop'),new RegExp('^position:fixed;z-index:1660;box-sizing:border-box;max-width:'+SIDE.replace(/[()+.-]/g,'\\$&')+';'));
 assert.match(rule(css,'.rd .rd-plan-addpop'),new RegExp('width:min\\(300px,'+SIDE.replace(/[()+.-]/g,'\\$&')+'\\);padding:6px 8px;'));
 assert.match(rule(css,'.rd .rd-plan-addpop.rd-worklist'),new RegExp('^width:min\\(400px,'+SIDE.replace(/[()+.-]/g,'\\$&')+'\\);padding:5px;'));
 // no other window-wide cap is left on them
 for(const sel of ['.rd .rd-plan-picker,.rd .rd-plan-addpop','.rd .rd-plan-addpop.rd-worklist'])assert.doesNotMatch(rule(css,sel),/calc\(100vw - 16px\)/);
});

test('the Tools dock keeps to the side: its corner, its height and its width, wide and narrow, open and folded',()=>{
 const css=read('workspace.css');
 const wide=rule(css,'.rd .rd-utility-dialog[data-docked=true]');
 assert.match(wide,/^position:fixed;inset:auto calc\(16px \+ var\(--desk-r,0px\)\) calc\(16px \+ var\(--desk-b,0px\)\) auto;width:var\(--rd-dock-width\);/);
 assert.match(wide,/height:var\(--rd-dock-height,calc\(100dvh - 32px - var\(--desk-t,0px\) - var\(--desk-b,0px\)\)\);max-height:calc\(100dvh - 32px - var\(--desk-t,0px\) - var\(--desk-b,0px\)\);max-width:calc\(100vw - 32px - var\(--desk-l,0px\) - var\(--desk-r,0px\)\);/);
 assert.match(rule(css,'.rd .rd-utility-dialog[data-docked=true][data-collapsed=true]'),/^inset:auto calc\(16px \+ var\(--desk-r,0px\)\) calc\(16px \+ var\(--desk-b,0px\)\) auto;height:auto;width:260px$/);
 // the narrow rule (a side under 900 px switches it on: content.js fits Home's width rules to the side)
 const narrow=media(css,'(max-width:900px)');
 assert.match(narrow,/\.rd \.rd-utility-dialog\[data-docked=true\]\{inset:auto calc\(12px \+ var\(--desk-r,0px\)\) calc\(12px \+ var\(--desk-b,0px\)\) calc\(12px \+ var\(--desk-l,0px\)\);width:calc\(100vw - 24px - var\(--desk-l,0px\) - var\(--desk-r,0px\)\);height:var\(--rd-dock-height,46dvh\);max-height:75dvh;min-height:240px\}/);
 assert.match(narrow,/\.rd \.rd-utility-dialog\[data-docked=true\]\[data-collapsed=true\]\{min-height:0;width:240px;inset:auto calc\(12px \+ var\(--desk-r,0px\)\) calc\(12px \+ var\(--desk-b,0px\)\) auto\}/);
 // the later narrow rule that sizes the open dock (100% is the window's width for a fixed layer): the side's width less 24 px
 assert.match(narrow,/\.rd \.rd-utility-dialog\[data-docked=true\]:not\(\[data-collapsed=true\]\)\{width:calc\(100% - 24px - var\(--desk-l,0px\) - var\(--desk-r,0px\)\);max-width:none;min-height:min\(240px,75dvh\)\}/);
 assert.doesNotMatch(css,/utility-dialog[^{]*\{[^}]*width:calc\(100(?:%|vw) - (?:24|32)px\)/,'no window-wide width is left on the dock');
});

test('the desk sets the insets these rules read, on html, and takes them away when it is left',()=>{
 const shell=read('desk-shell.js');
 assert.match(shell,/set\('--desk-l',r\.l\+'px'\);set\('--desk-r',r\.r\+'px'\);set\('--desk-t',r\.t\+'px'\);set\('--desk-b',r\.b\+'px'\);/);
 for(const k of ['--desk-l','--desk-r','--desk-t','--desk-b'])assert.ok(shell.includes(`'${k}'`),'the desk names '+k);
 assert.match(shell,/removeProperty/,'the desk takes its properties away');
});

test('Home\'s own fixed slips keep to the side: the corner switch, the note after a selection, the slip while a module moves, What’s new',()=>{
 const refresh=read('refresh.css'),selection=read('selection.css'),customize=read('customize.css');
 // the corner switch to Canvas's dashboard: its corner is the side's corner
 assert.match(rule(refresh,'.rd > .rd-corner-button'),/^ position: fixed; right: calc\(16px \+ var\(--desk-r, 0px\)\); bottom: calc\(16px \+ var\(--desk-b, 0px\)\); z-index: 30;/);
 // the note slip (Added, Undo): its corner, its width, folded, over the course dock, and in a narrow side
 assert.match(rule(selection,'.rd .rd-note'),/^position:fixed;right:calc\(20px \+ var\(--desk-r,0px\)\);bottom:calc\(20px \+ var\(--desk-b,0px\)\);z-index:1090;width:min\(348px,calc\(100vw - 32px - var\(--desk-l,0px\) - var\(--desk-r,0px\)\)\);/);
 assert.equal(rule(selection,'.rd[data-course-navigation=dock] .rd-note'),'bottom:calc(122px + var(--desk-b,0px))');
 assert.equal(rule(selection,'.rd .rd-note[data-state=folded]'),'width:auto;max-width:min(540px,calc(100vw - 32px - var(--desk-l,0px) - var(--desk-r,0px)))');
 const phone=media(selection,' (max-width:600px) ');
 assert.match(phone,/\.rd \.rd-note \{left:calc\(12px \+ var\(--desk-l,0px\)\);right:calc\(12px \+ var\(--desk-r,0px\)\);width:auto;bottom:calc\(80px \+ env\(safe-area-inset-bottom\) \+ var\(--desk-b,0px\)\)\}/);
 assert.match(phone,/\.rd \.rd-note\[data-state=folded\] \{left:auto;max-width:calc\(100vw - 24px - var\(--desk-l,0px\) - var\(--desk-r,0px\)\)\}/);
 // the slip while a module moves: centred on the side (50% of the window plus half the difference of the insets)
 assert.match(rule(customize,'.rd .rd-move-hud'),/^position:fixed;left:calc\(50% \+ \(var\(--desk-l,0px\) - var\(--desk-r,0px\)\) \/ 2\);bottom:calc\(28px \+ var\(--desk-b,0px\)\);transform:translateX\(-50%\);z-index:1604;max-width:min\(630px,calc\(100vw - 32px - var\(--desk-l,0px\) - var\(--desk-r,0px\)\)\);/);
 assert.match(customize,/\.rd \.rd-move-hud\{bottom:calc\(16px \+ var\(--desk-b,0px\)\);font-size:13px\}/);
 // What's new, a modal card: centred in the box of the side's insets (margin:auto from the utility dialog), as wide as it allows
 assert.match(rule(read('whatsnew.js'),'.rd .rd-utility-dialog.wn-dialog'),/^inset:var\(--desk-t,0px\) var\(--desk-r,0px\) var\(--desk-b,0px\) var\(--desk-l,0px\);width:min\(620px,calc\(100vw - 32px - var\(--desk-l,0px\) - var\(--desk-r,0px\)\)\);/);
 assert.match(rule(read('workspace.css'),'.rd .rd-utility-dialog'),/margin:auto/);
});

test('every inset these rules read falls back to 0, so Split off and a pane read the numbers they had before',()=>{
 for(const f of ['widgets.css','workspace.css','refresh.css','selection.css','customize.css']){
  const uses=[...read(f).matchAll(/var\(--desk-([lrtb])\b([^)]*)\)/g)];
  for(const m of uses)assert.match(m[2],/^, ?0px$/,f+': var(--desk-'+m[1]+m[2]+') has a 0px fallback');
 }
});

// ---- a widget's menu, Make it yours over Split
test('a widget\'s menu ("...") stands inside the side on all four edges: never under Split\'s tag strip or the next side; no desk, the numbers it had',()=>{
 const W=require(path.join(__dirname,'..','extension','widgets.js'));
 const win={innerWidth:1366,innerHeight:768},rect=(l,t,w,h)=>({left:l,top:t,right:l+w,bottom:t+h,width:w,height:h});
 // the room: the window without the desk, or a desk that is not up; the tab's cell less its 12 px rail with it
 assert.deepEqual({...W.pageRoom(win,{})},{l:0,t:0,r:1366,b:768});
 assert.deepEqual({...W.pageRoom(win,{ReserveMultitaskDesk:{active:false,tabRoom:()=>({x:0,y:64,width:601,height:704})}})},{l:0,t:0,r:1366,b:768});
 assert.deepEqual({...W.pageRoom(win,{ReserveMultitaskDesk:{active:true,tabRoom:()=>{throw new Error('gone');}}})},{l:0,t:0,r:1366,b:768});
 const left=W.pageRoom(win,{ReserveMultitaskDesk:{active:true,tabRoom:()=>({x:0,y:64,width:601,height:704})}});
 assert.deepEqual({...left},{l:0,t:64,r:589,b:768});
 const right=W.pageRoom(win,{ReserveMultitaskDesk:{active:true,tabRoom:()=>({x:617,y:64,width:749,height:704})}});
 assert.deepEqual({...right},{l:617,t:64,r:1354,b:768});
 // a page in full screen (the Focus room) has the whole screen, desk or not
 assert.deepEqual({...W.pageRoom({...win,document:{fullscreenElement:{}}},{ReserveMultitaskDesk:{active:true,tabRoom:()=>({x:0,y:64,width:601,height:704})}})},{l:0,t:0,r:1366,b:768});
 const whole={l:0,t:0,r:1366,b:768},old=(r,w,h)=>{const below=r.bottom+6+h<=768-8;return {left:Math.max(10,Math.min(1366-w-10,r.right-w)),top:Math.max(10,below?r.bottom+6:r.top-h-6)};};
 // without the desk: what the old lines gave, under its button or above it, for buttons all over the window
 for(const [l,t] of [[20,30],[539,328],[1320,40],[1320,700],[700,420],[5,740]])assert.deepEqual(W.menuSpot(rect(l,t,32,38),252,359,whole),old(rect(l,t,32,38),252,359),'button at '+l+','+t);
 // Split, the 601 px side at 1366 x 768: a button at 370 px. Under it the menu would pass the window's foot, above it
 // it would reach 10 px, under the tag strip (64 px; measured before: [319,10,571,369]). It starts 10 px below the strip
 assert.deepEqual(W.menuSpot(rect(539,370,32,38),252,359,left),{left:319,top:74});
 // under its button when it fits there (as before), above it when it does not
 assert.deepEqual(W.menuSpot(rect(539,328,32,38),252,359,left),{left:319,top:372});
 assert.deepEqual(W.menuSpot(rect(539,120,32,38),252,359,left),{left:319,top:164});
 assert.deepEqual(W.menuSpot(rect(539,500,32,38),252,359,left),{left:319,top:135});
 // a button near the side's right edge: the menu ends 10 px left of the rail, never under the next side
 assert.deepEqual(W.menuSpot(rect(575,200,32,38),252,359,left),{left:327,top:244});
 // the page in the right-hand cell: never left of it
 assert.deepEqual(W.menuSpot(rect(630,200,32,38),252,359,right),{left:627,top:244});
 // the menu is placed by these, and closes when the side changes size (as it does when the window does)
 const src=read('widgets.js');
 // (the room is the side's, less what a docked PDF reader takes: readerRoom, below)
 assert.match(src,/const mw=menu\.offsetWidth\|\|252,room=pageRoom\(win,root\),q=readerRoom\(win\?\.document,mw\);\n[^\n]*\n\s*if\(q\)\{room\.l=Math\.max\(room\.l,q\.l\);room\.t=Math\.max\(room\.t,q\.t\);room\.r=Math\.min\(room\.r,q\.r\);room\.b=Math\.min\(room\.b,q\.b\);\}\n\s*const spot=menuSpot\(button\.getBoundingClientRect\(\),mw,menu\.offsetHeight\|\|240,room\);\n\s*menu\.style\.left=spot\.left\+'px';menu\.style\.top=spot\.top\+'px';/);
 assert.doesNotMatch(src,/menu\.style\.left=Math\.max\(10,Math\.min\(win\.innerWidth/,'the window-wide placing is gone');
 // (closed with no argument: the room event is not taken for closeMenu's refocus, so the focus is not moved)
 assert.match(src,/const sideMoved=\(\)=>closeMenu\(\);/);
 // (\s*: the public tree spreads long lines, scripts/readable-lines.cjs)
 assert.match(src,/win\.addEventListener\('resize',closeMenu\);\s*win\.addEventListener\('chd-desk-room',sideMoved\);/);
 assert.match(src,/win\.removeEventListener\('resize',closeMenu\);\s*win\.removeEventListener\('chd-desk-room',sideMoved\);/);
});

test('Make it yours (the studio) covers the whole window above Split while it is up; Split stands again when it closes',()=>{
 const css=read('desk.css');
 // the desk's host (its strip, tags, dividers and other sides, all in its shadow root) is not drawn while html has ch-studio
 assert.match(css,/\nhtml\.chd-desk:is\(\.ch-studio,\.ch-panel\)>#chd-desk\{visibility:hidden!important\}\n/);
 // ch-studio is the studio's own mark on html: put on when it opens, taken off when it ends
 const studio=read('studio-desk.js');
 assert.match(studio,/html\.append\(back,front\);html\.classList\.add\('ch-studio'\);/);
 assert.match(studio,/html\.classList\.remove\('ch-studio'\);/);
 // the desk's host is a child of html (the rule's ">"), and nothing in it sets its visibility back to visible
 const shell=read('desk-shell.js');
 assert.match(shell,/host\.id='chd-desk';/);assert.match(shell,/html\(\)\.append\(host\);/);
 assert.doesNotMatch(shell,/visibility:\s*visible/);
 // the studio itself stands above every layer of the desk
 assert.match(studio,/front\.style\.cssText='position:fixed;inset:0;z-index:2147483647;overflow:hidden';/);
 assert.match(shell,/host\.style\.cssText='position:fixed;inset:0;z-index:2147482000;/);
});

test('a Home in full screen (the Focus room) reads none of the desk\'s insets: its fixed layers keep the screen\'s corners',()=>{
 const css=read('refresh.css');
 assert.match(css,/\n\.rd:fullscreen \{ --desk-l: 0px; --desk-r: 0px; --desk-t: 0px; --desk-b: 0px; \}\n/);
 // the JS placers say the same: the window while the document has a full-screen element
 for(const f of ['focus-room.js','widgets.js'])assert.match(read(f),/if\(win\?\.document\?\.fullscreenElement\)return \{l:0,t:0,r:vw,b:vh\};/,f);
 assert.match(read('planner-ui.js'),/if\(g\?\.document\?\.fullscreenElement\)return \{l:0,t:0,r:vw,b:vh\};/);
});

// Canvas's menu as a drawer and Split's left edge; the studio over Split
test('the desk measures Canvas\'s lead at rest: the drawer\'s momentary push is never taken for it (no jump on resize)',()=>{
 const SRC=read('desk-shell.js'),at=SRC.indexOf(' function measure(L){'),end=SRC.indexOf('\n }\n',at);
 assert.ok(at>0&&end>at,'measure() is found');
 const make=new Function('html','doc','root',SRC.slice(at,end+3)+';return measure;');
 const page=({drawer=true,nav=true,scene=false,margin=0,layout='drawer',had=true}={})=>{
  const cls=new Set([...(had?['chd-desk']:[]),...(nav?['chn-nav']:[])]),seen=[];
  const h={classList:{contains:c=>cls.has(c),add:c=>{cls.add(c);seen.push('+'+c);},remove:c=>{cls.delete(c);seen.push('-'+c);}},dataset:{chnLayout:layout,...(scene?{chnScene:''}:{})},clientWidth:1707,clientHeight:900};
  const wrapper={},header={getBoundingClientRect:()=>({bottom:58})};
  const doc={getElementById:id=>id==='wrapper'?wrapper:id==='header'?header:null};
  const root={innerWidth:1707,innerHeight:900,getComputedStyle:()=>({marginLeft:margin+'px'})};
  return {measure:make(()=>h,doc,root),seen};
 };
 // the drawer out (its push 91 px on #wrapper) or away: the lead is 0 both times, first frame and every later one
 for(const margin of [0,91,45])for(const had of [false,true]){const p=page({margin,had}),L={};assert.equal(p.measure(L).l,0,'drawer, margin '+margin+(had?' (desk up)':''));assert.equal(L.box.w,1707);}
 {const p=page({margin:91}),L={box:{l:91}};assert.equal(p.measure(L).l,0,'an old 91 is not kept either');}
 // Canvas's own left menu (the drawer feature off): its real lead is read, as before
 {const p=page({nav:false,margin:84}),L={};assert.equal(p.measure(L).l,84);}
 // the menu across the top: the lead read (0), the top from the menu's foot, as before
 {const p=page({layout:'top',margin:0}),L={};const b=p.measure(L);assert.equal(b.l,0);assert.equal(b.t,58);}
 // the desk's own rules are still lifted for the moment of reading (chd-desk-measure on, then off)
 {const p=page({nav:false,margin:84}),L={};p.measure(L);assert.deepEqual(p.seen.filter(s=>/measure/.test(s)),['+chd-desk-measure','-chd-desk-measure']);}
});

test('the page in a cell at the window\'s left edge eases aside while Canvas\'s menu drawer is out, as without Split',()=>{
 const css=read('desk.css');
 assert.match(css,/\nhtml\.chd-desk\.chn-nav\[data-chn-layout=drawer\]:not\(\[data-chn-scene\]\):not\(\.chd-desk-measure\):not\(\.ch-studio,\.ch-panel\) #wrapper\{margin-left:max\(var\(--desk-l\),var\(--chn-push,0px\)\)!important\}\n/);
 // (it outranks the desk's own room rule and canvas-nav.css's drawer rule, both (1,2,1))
 assert.match(css,/\nhtml\.chd-desk:not\(\.chd-desk-measure\):not\(\.ch-studio,\.ch-panel\) #wrapper\{margin-left:var\(--desk-l\)!important;/);
 assert.match(read('canvas-nav.css'),/html\.chn-nav\[data-chn-layout=drawer\] #wrapper \{ margin-left: var\(--chn-push, 0px\) !important;/);
 assert.match(read('canvas-nav.css'),/html\.chn-nav\[data-chn-layout=drawer\]\[data-chn-scene\] #wrapper \{ margin-left: 0 !important; \}/);
});

test('the studio opened over Split lays the page out on its canvas as without Split; the cell comes back when it closes',()=>{
 const css=read('desk.css');
 assert.match(css,/\nhtml\.chd-desk:is\(\.ch-studio,\.ch-panel\)\{--desk-l:0px!important;--desk-r:0px!important;--desk-t:0px!important;--desk-b:0px!important;--desk-zoom:1!important\}\n/);
 // the page's own room rules wait while it is up, so Canvas's margins (its menu as a column, across the top, or a drawer)
 // stand as they do without Split; nothing else in the sheet sets #wrapper's or body's room
 assert.match(css,/\nhtml\.chd-desk:not\(\.chd-desk-measure\):not\(\.ch-studio,\.ch-panel\) #wrapper\{margin-left:var\(--desk-l\)!important;margin-right:var\(--desk-r\)!important;margin-top:var\(--desk-t\)!important\}\n/);
 assert.match(css,/\nhtml\.chd-desk:not\(\.chd-desk-measure\):not\(\.ch-studio,\.ch-panel\) body\{padding-bottom:var\(--desk-b\)!important\}\n/);
 // (the zoom stays while the desk measures, so setting chd-desk-measure restyles no element of the page)
 // (Home is never zoomed, whenever it comes: after a reload Split is back before Home is, so the mark is written for every page)
 assert.match(css,/\nhtml\.chd-desk\.chd-desk-zoom:not\(\.ch-studio,\.ch-panel,\.reserve-inline-active\) #wrapper>\*\{zoom:var\(--desk-zoom\)\}\n/);
 assert.match(read('content.js'),/document\.documentElement\.classList\.add\('reserve-inline-active'\)/);
 assert.match(read('desk-shell.js'),/\n  const z=M\(\)\.tabZoom\(r\.rect\.width\);\n  if\(z<1\)\{set\('--desk-zoom'/);
 assert.doesNotMatch(css,/^[^\n{}]*chd-desk-measure[^\n{}]*#wrapper>\*[^\n{}]*\{/m);
 for(const m of css.matchAll(/^([^{}\n]*)(?:#wrapper|body)[^{}\n]*\{[^}]*(?:margin|padding|zoom)[^}]*\}/gm))if(!/transition/.test(m[0]))assert.match(m[1],/:not\(\.ch-studio,\.ch-panel[,)]/,m[0].slice(0,90));
 // desk-shell.js writes the insets as plain inline values (an !important rule outranks them) and never reads them back
 const shell=read('desk-shell.js');
 assert.match(shell,/set\('--desk-l',r\.l\+'px'\);set\('--desk-r',r\.r\+'px'\);set\('--desk-t',r\.t\+'px'\);set\('--desk-b',r\.b\+'px'\);/);
 assert.match(shell,/const set=\(k,v\)=>\{if\(h\.style\.getPropertyValue\(k\)!==v\)h\.style\.setProperty\(k,v\);\};/);
 assert.doesNotMatch(shell,/setProperty\('--desk-[lrtb]',[^)]*'important'\)/);
 assert.doesNotMatch(shell,/getComputedStyle\([^)]*\)\.getPropertyValue\('--desk-/);
 // the studio takes ch-studio off before it scrolls back and sends its resize (studio-desk.js end())
 const st=read('studio-desk.js'),endAt=st.indexOf('function end(){');
 assert.ok(endAt>0);const body=st.slice(endAt,st.indexOf('\n  }',endAt));
 assert.ok(body.indexOf('restore()')>=0&&body.indexOf('restore()')<body.indexOf('scrollTo(0,scrollY)')&&body.indexOf('scrollTo(0,scrollY)')<body.indexOf('remeasure()'),'restore, then the scroll, then the resize');
});

test('a widget\'s menu ("...") keeps to the room a docked PDF reader leaves; full screen or no reader, as before',()=>{
 const W=require(path.join(__dirname,'..','extension','widgets.js'));
 const host=room=>({getElementById:id=>id==='reserve-pdf-host'?{hidden:false,classList:{contains:()=>false},dataset:{room}}:null});
 assert.equal(W.readerRoom({getElementById:()=>null},252),null);
 assert.equal(W.readerRoom({...host('0,0,1707,522'),fullscreenElement:{}},252),null);
 assert.equal(W.readerRoom(host('0,0,250,900'),252),null,'a room too narrow for the menu');
 assert.deepEqual({...W.readerRoom(host('0,0,1707,522'),252)},{l:0,t:0,r:1707,b:522});
 // the reader along the bottom at 1707 x 900 (Home 0..522): the menu stood at [758,336,1010,696] before,
 // under the reader. In the room that is left it stands inside 0..522 (from 10 px, as it does under Split's tag strip)
 const rect=(l,t,w,h)=>({left:l,top:t,right:l+w,bottom:t+h,width:w,height:h}),room={l:0,t:0,r:1707,b:522};
 const spot=W.menuSpot(rect(978,292,32,38),252,359,room);assert.deepEqual(spot,{left:758,top:10});assert.ok(spot.top+359<=522-8);
 // a button high enough: under it, as before
 assert.deepEqual(W.menuSpot(rect(978,90,32,38),252,359,room),{left:758,top:134});
});

test('while the studio is up the desk reports no room for the tab page: Home\'s width rules and floating cards read the window, as without Split',()=>{
 const shell=read('desk-shell.js');
 assert.match(shell,/\n  tabRoom\(\)\{const on=root\.document\?\.documentElement\?\.classList;return life\?\.s&&life\.room&&!on\?\.contains\?\.\('ch-studio'\)&&!on\?\.contains\?\.\('ch-panel'\)\?\{\.\.\.life\.room\.rect\}:null;\},\n/);
 // the four that read it fall back to the window when it is null (content.js pageWidth, and the three pageRoom)
 assert.match(read('content.js'),/tab=desk\?\.active===true\?desk\.tabRoom\?\.\(\):null;\s*if\(tab&&tab\.width>0\)return tab\.width;/);
 for(const f of ['focus-room.js','planner-ui.js','widgets.js'])assert.match(read(f),/c=d\?\.active===true\?d\.tabRoom\?\.\(\):null;\}catch\{c=null;\}\r?\n\s*if\(!c\|\|!\(c\.width>0&&c\.height>0\)\)return \{l:0,t:0,r:vw,b:vh\};/,f);
 // in a page with no document (the module, as the tests load it) it is null with no desk, as before
 const {desk}=require(path.join(__dirname,'..','extension','desk-shell.js'));assert.equal(desk.tabRoom(),null);
});
test('the studio over Split puts the part of Home at the top of the side\'s view back where it stood on the close; without Split nothing is noted',()=>{
 const fr=read('first-run.js'),s=read('studio-desk.js');
 // noted when Settings claims the studio, while the desk is up, before Settings or the studio change the page (first-run.js)
 const claim=fr.slice(fr.indexOf('  claim(box){'),fr.indexOf('  show(o){'));
 assert.ok(flat(claim).indexOf('try{S.place=globalThis.ReserveMultitaskDesk?.active===true?S.note(box):null;}catch{S.place=null;}')>0&&flat(claim).indexOf('try{S.place=')<flat(claim).indexOf("box.dataset.studio='on'"),'noted before the box is marked for the studio');
 // the first work row whose top is at or under the top of the side's room, in view, else the first of Home's parts there that scrolls with the page, else the innermost one across the room's top (a long announcement), else what stands at the room's top: how far down its list it stands, the box it scrolls in and that box's scroll; with none of them, that scroll alone
 assert.match(flat(fr),/spot\(r\)\{const y=globalThis\.ReserveMultitaskDesk\?\.tabRoom\?\.\(\)\?\.y\?\?0;if\(!r\)return null;const pin=n=>\{const b=n\.getBoundingClientRect\(\),up=n\.parentElement;if\(!up\)return null;const box=S\.boxOf\(n\);return \{key:n\.dataset\.rdKey,n,rel:b\.top-up\.getBoundingClientRect\(\)\.top,box,base:box\?box\.scrollTop:window\.scrollY\};\},shown=n=>\{const b=n\.getBoundingClientRect\(\);return b\.height>0&&b\.top>=y&&b\.top<innerHeight;\},free=n=>\{for\(let s=n;s&&s!==r;s=s\.parentElement\)if\(\/sticky\|fixed\/\.test\(getComputedStyle\(s\)\.position\)\)return false;return true;\};for\(const n of r\.querySelectorAll\('\.rd-assignment\[data-rd-key\]'\)\)if\(shown\(n\)\)\{const p=pin\(n\);if\(p\)return p;\}let across=null;for\(const n of r\.querySelectorAll\('\[data-rd-key\]'\)\)\{if\(shown\(n\)&&free\(n\)\)\{const p=pin\(n\);if\(p\)return p;\}const b=n\.getBoundingClientRect\(\);if\(b\.top<y&&b\.bottom>y&&free\(n\)\)across=n;\}const p=across&&pin\(across\);if\(p\)return p;const rb=r\.getBoundingClientRect\(\),e=r\.getRootNode\(\)\.elementFromPoint\?\.\(rb\.left\+rb\.width\/2,Math\.max\(y,rb\.top\)\+16\);const q=e&&e!==r&&r\.contains\(e\)&&free\(e\)\?pin\(e\):null;if\(q\)return q;const box=S\.boxOf\(r\.querySelector\('\.rd-workspace > \*'\)\);return \{key:null,n:null,rel:0,box,base:box\?box\.scrollTop:window\.scrollY\};\},/);
 assert.match(flat(fr),/boxOf:n=>\{for\(let e=n\?\.parentElement;e;e=e\.parentElement\)\{const cs=getComputedStyle\(e\);if\(\/auto\|scroll\/\.test\(cs\.overflowY\)&&e\.scrollHeight>e\.clientHeight\+1\)return e;\}return null;\},/);
 // handed to the studio, and let go when Settings closes or the studio cannot come
 assert.match(flat(fr),/ReserveStudioDesk\.open\(\{\.\.\.o,fits:S\.fits,fall:S\.fall,gone:S\.gone,place:S\.place\}\)/);
 // (the panel is let be seen again one step after the studio has gone, once the close has emptied it)
 assert.match(flat(fr),/gone\(\)\{if\(S\.every\)return;const b=S\.box;queueMicrotask\(\(\)=>\{if\(!S\.every&&S\.box===b\)S\.unmark\(\);\}\);\},/);
 assert.match(flat(fr),/S\.every=false;S\.off=true;S\.place=null;/);assert.match(flat(fr),/S\.every=false;S\.off=false;S\.last=null;S\.place=null;/);
 // the studio takes it at its open (or notes it then, opened another way, in Split only), before html.ch-studio goes on
 const at=flat(s).indexOf('try{held=o.place||(globalThis.ReserveMultitaskDesk?.active===true?FR()?.note?.(rd()):null)||null;}catch{held=null;}'),on=flat(s).indexOf("html.classList.add('ch-studio')");
 assert.ok(at>0&&on>at,'taken before the studio\'s mark goes on');
 // put back once the close's resize has given the page its side's width again: the scroll, moved by what the rows above the place changed (with no part noted, or the part gone by the close, the scroll alone)
 const end=s.slice(s.indexOf('function end(){'),s.indexOf('const benchParts'));
 assert.ok(flat(end).indexOf('window.scrollTo(0,scrollY)')>0&&flat(end).indexOf('window.scrollTo(0,scrollY)')<flat(end).indexOf('remeasure();')&&flat(end).indexOf('remeasure();')<flat(end).indexOf('if(held)'));
 // Home's width rules put back to the side's room before the page is first read on the close, so it is laid out once:
 // after html.ch-studio is off (the side's room known again) and before the scroll is put back, in Split only
 const fit="try{const d=globalThis.ReserveMultitaskDesk,t=d?.active===true?d.tabRoom?.():null;if(t&&t.width>0)window.dispatchEvent(new CustomEvent('chd-desk-room',{detail:{...t}}));}catch{}";
 assert.ok(flat(end).indexOf('restore();back.remove();front.remove();sheet.remove();')>0&&flat(end).indexOf('restore();back.remove();front.remove();sheet.remove();')<flat(end).indexOf(fit)&&flat(end).indexOf(fit)<flat(end).indexOf('window.scrollTo(0,scrollY)'),'the width rules are put back before the page is first read');
 assert.match(read('content.js'),/window\.addEventListener\('chd-desk-room',\(\)=>fitWidth\(\)\);/);
 assert.match(read('desk-shell.js'),/tabRoom\(\)\{const on=root\.document\?\.documentElement\?\.classList;return life\?\.s&&life\.room&&!on\?\.contains\?\.\('ch-studio'\)&&!on\?\.contains\?\.\('ch-panel'\)\?\{\.\.\.life\.room\.rect\}:null;\},/);
 assert.match(flat(end),/put=\(\)=>\{try\{const n=!h\.n\?null:h\.n\.isConnected\?h\.n:rd\(\)\?\.querySelector\(`\[data-rd-key="\$\{CSS\.escape\(h\.key\)\}"\]`\),up=n\?\.parentElement,d=up\?n\.getBoundingClientRect\(\)\.top-up\.getBoundingClientRect\(\)\.top-h\.rel:0,box=h\.box\?\.isConnected\?h\.box:h\.box\?FR\(\)\?\.boxOf\?\.\(up\?n:rd\(\)\?\.querySelector\('\.rd-workspace > \*'\)\)\|\|null:null,to=h\.base\+d;if\(h\.box&&!box\)return;if\(box\)\{if\(scrollY>0&&Math\.abs\(window\.scrollY-scrollY\)>=1\)window\.scrollTo\(0,scrollY\);if\(Math\.abs\(box\.scrollTop-to\)>=1\)box\.scrollTop=to;\}else if\(Math\.abs\(window\.scrollY-to\)>=1\)window\.scrollTo\(0,to\);\}catch\{\}\};/);
 // (the rows out of view given back the heights noted at the side's width, sizes(), only those that stood in view
 //  drawn, and only once the rows in view stand at their noted width and height again; else, or when one does not, every
 //  row drawn at the side's width for two frames, as before. The place put back after each layout of those frames
 //  before its paint, a ResizeObserver on Home and its rows; then as before)
 assert.match(flat(end),/let k=null;try\{k=sizes\(r,h\);\}catch\{k=null;\}let drawn=k\?\.draw\|\|null,sure=!k;const every=\(\)=>\{drawn=rows;for\(const n of rows\)n\.style\.setProperty\('content-visibility','visible'\);\};const look=\(\)=>\{if\(sure\)return;const v=k\.check\(\);if\(v===null\)return;sure=true;if\(!v\)every\(\);\};if\(!drawn\)every\(\);const step=\(\)=>\{try\{look\(\);\}catch\{\}put\(\);\};const ro=r&&typeof ResizeObserver==='function'\?new ResizeObserver\(step\):null;if\(ro\)for\(const n of \[r,\.\.\.rows\]\)ro\.observe\(n\);/);
 assert.match(flat(end),/if\(!k\)step\(\);/);
 assert.match(flat(end),/requestAnimationFrame\(\(\)=>requestAnimationFrame\(\(\)=>\{if\(!sure\)\{sure=true;k\.off\(\);\}for\(const n of drawn\)n\.style\.removeProperty\('content-visibility'\);put\(\);setTimeout\(\(\)=>ro\?\.disconnect\(\),250\);\}\)\);/);
 assert.doesNotMatch(flat(s),/performance\.mark\(/);
 // every work row's height, width, top and padding noted with the place, at the side's width (first-run.js note(); the place itself is spot())
 assert.match(flat(fr),/note\(r\)\{const p=S\.spot\(r\);if\(p&&r\)try\{p\.rows=\[\.\.\.r\.querySelectorAll\('\.rd-assignment\[data-rd-key\]'\)\]\.map\(n=>\{const b=n\.getBoundingClientRect\(\),cs=getComputedStyle\(n\);return \{key:n\.dataset\.rdKey,h:b\.height,w:b\.width,top:b\.top,pad:/);
 // the page must be the one noted (the same rows in the same order, one size a row) or every row is drawn; each row out of
 // view keeps its noted height on itself (no sheet of Home's changed), a render that takes its style off gives it back
 const z=s.slice(s.indexOf(' function sizes(r,h){'),s.indexOf(' // o: node() the settings panel'));
 assert.ok(z.length>200&&!/createElement\('style'\)|\.append\(st\)|adoptedStyleSheets/.test(z),'no sheet is put into Home on the close');
 assert.match(flat(z),/if\(now\.length!==noted\.length\|\|now\.some\(\(n,i\)=>n\.dataset\.rdKey!==noted\[i\]\.key\)\)return null;/);
 assert.match(flat(z),/if\(was&&\(Math\.abs\(was\.h-x\.h\)>=\.5\|\|Math\.abs\(was\.w-x\.w\)>=\.5\)\)return null;/);
 assert.match(flat(z),/now\.forEach\(\(n,i\)=>\{const x=noted\[i\];if\(x\.top<vh\+64&&x\.top\+x\.h>-64\)draw\.push\(n\);else held\.set\(n,Math\.max\(0,x\.h-x\.pad\)\.toFixed\(2\)\+'px'\);\}\);/);
 assert.match(flat(z),/n\.style\.setProperty\('contain-intrinsic-height',v\)/);
 assert.match(flat(z),/new MutationObserver\(l=>\{for\(const m of l\)give\(m\.target\);\}\)/);assert.match(flat(z),/mo\.observe\(n,\{attributes:true,attributeFilter:\['style'\]\}\)/);
 // check(): wait while a row in view is not at its noted width; a row in view of another height lets every noted height go
 assert.match(flat(z),/if\(Math\.abs\(b\.width-x\.w\)>=\.5\)\{wait=true;continue;\}if\(Math\.abs\(b\.height-x\.h\)>=\.5\)\{off\(\);return false;\}\}return wait\?null:true;/);
 // a row's height let go once it has been drawn again, all with a later resize or the next close
 assert.match(flat(z),/const seen=e=>\{if\(e\.skipped===false&&held\.has\(e\.target\)\)\{free\(e\.target\);if\(!held\.size\)off\(\);\}\};/);
 assert.match(flat(z),/r\.addEventListener\('contentvisibilityautostatechange',seen,true\);window\.addEventListener\('resize',sized\);sizesOff=off;/);
 assert.match(flat(z),/function sizes\(r,h\)\{sizesOff\?\.\(\);sizesOff=null;/);
 assert.match(read('refresh.css'),/\.rd \.rd-assignment \{ content-visibility: auto; contain-intrinsic-size: auto 92px; \}/);
});

test('Make it yours as a panel (a window too small for the studio) takes the window from Split as the studio does',()=>{
 const js=read('dashboard.js'),css=read('desk.css');
 assert.match(js,/onChange:open=>\{customizeOpen=open;panelOverSplit\(\);/,'on open and on Done');
 assert.match(js,/function panelOverSplit\(on=customizeOpen&&container\.dataset\.studio!=='on'\)/,'never beside the studio');
 assert.match(js,/on&&root\.ReserveMultitaskDesk\?\.active!==true\)return;/,'only with Split up');
 assert.match(js,/classes\.toggle\('ch-panel',on\);try\{root\.dispatchEvent\(new root\.CustomEvent\('chd-desk-room'\)\);\}catch\{\}/,'and Home reads its width again');
 assert.match(flat(js),/destroyed=true;panelOverSplit\(false\);/,'never left on when Home goes');
 assert.match(css,/html\.chd-desk:is\(\.ch-studio,\.ch-panel\)>#chd-desk\{visibility:hidden!important\}/);
});
