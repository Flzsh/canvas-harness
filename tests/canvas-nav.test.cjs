'use strict';
// Canvas's own menu bar drawn in the workspace's style (extension/canvas-nav.js and canvas-nav.css).
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const ext=path.join(__dirname,'../extension'),read=f=>fs.readFileSync(path.join(ext,f),'utf8');
// scripts/readable-lines.cjs spreads dense code over several lines (whitespace only); match the code without them.
const compact=text=>text.replace(/\n[ \t]*/g,'');
const Nav=require('../extension/canvas-nav.js'),manifest=JSON.parse(read('manifest.json'));

test('Canvas items are known by their link ids, Studio by its label; anything else keeps Canvas’s icon',()=>{
 const link=(id,label='')=>({id,querySelector:()=>({textContent:label})});
 for(const [id,kind] of [['global_nav_profile_link','account'],['global_nav_dashboard_link','dashboard'],['global_nav_courses_link','courses'],['global_nav_calendar_link','calendar'],['global_nav_conversations_link','inbox'],['global_nav_history_link','history'],['global_nav_help_link','help']])
  assert.equal(Nav.kindOf(link(id)),kind,id);
 assert.equal(Nav.kindOf(link('context_external_tool_9_menu_item',' Studio ')),'studio');
 assert.equal(Nav.kindOf(link('context_external_tool_12_menu_item','Commons')),'');
 assert.deepEqual(Object.keys(Nav.DRAWINGS).sort(),['account','calendar','courses','dashboard','help','history','inbox','studio']);
 for(const [kind,svg] of Object.entries(Nav.DRAWINGS))assert.doesNotMatch(svg,/<script|\son\w+=|href=|url\(/i,kind);
});

test('every school’s logo is shown well: light marks on nothing turn to ink, a logo with its own ground stays as drawn',()=>{
 const pixels=(w,h,paint)=>{const a=new Uint8ClampedArray(w*h*4);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const p=paint(x,y);a.set(p,(y*w+x)*4);}return a;};
 const white=pixels(40,20,(x,y)=>x>10&&x<30&&y>5&&y<15?[255,255,255,255]:[0,0,0,0]);
 const dark=pixels(40,20,(x,y)=>x>10&&x<30&&y>5&&y<15?[20,30,40,255]:[0,0,0,0]);
 const badge=pixels(40,20,(x,y)=>x>15?[18,74,140,255]:[240,190,40,255]);
 const photo=pixels(40,20,(x,y)=>[x*6,y*12,120,255]);
 assert.equal(Nav.logoKind(white),'ink');assert.equal(Nav.logoKind(dark),'dark');
 assert.equal(Nav.logoKind(badge),'framed');assert.equal(Nav.logoKind(photo),'framed');
 assert.equal(Nav.logoKind(new Uint8ClampedArray(16)),'framed','an empty logo is left alone');
 // A logo that cannot be read (no CORS) falls back to the plate in the school's own menu colour.
 assert.match(read('canvas-nav.js'),/catch\{done\('plate'\);\}/);
 const css=read('canvas-nav.css');
 assert.match(css,/\[data-chn-logo=plate\] \.ic-app-header__logomark \{ background-color: var\(--chn-school-logo, var\(--chn-school, #394B58\)\) !important;/);
 assert.match(css,/\[data-chn-logo=ink\] \.ic-app-header__logomark \{ filter: brightness\(0\);/);
});

test('it only ever touches Canvas’s menu bar, and only while it is switched on',()=>{
 const css=read('canvas-nav.css').replace(/\/\*[\s\S]*?\*\//g,'');
 const selectors=[...css.matchAll(/(^|\})\s*([^@{}][^{}]*)\{/g)].map(m=>m[2].trim()).filter(s=>s&&!/^(@|from|to|\d+%)/.test(s));
 for(const group of selectors)for(const one of group.split(/,(?![^(]*\))/))assert.match(one.trim(),/^html\.chn-nav(\[|:not\(|\s)/,one);
 const js=read('canvas-nav.js');assert.match(js,/if\(values\['reserve:enabled'\]===false\)\{apply\('original'\);return;\}\s*if\(values\[KEY\]!=='original'\)enable\(values\[KEY\]\);else apply\('original'\);/);
});

test('the copied frame rules match the workspace’s, and the files are wired in',()=>{
 const sync=require('../scripts/canvas-nav-css.cjs');assert.equal(sync.build(),read('canvas-nav.css'));
 const all=manifest.content_scripts.find(entry=>entry.js?.includes('canvas-nav.js'));assert.ok(all,'the static manifest loads the menu');
 assert.ok(all.js.includes('canvas-nav.js'));assert.ok(all.js.indexOf('course-art.js')<all.js.indexOf('canvas-nav.js'),'it draws with the course frames');
 for(const entry of manifest.web_accessible_resources)assert.ok(entry.resources.includes('canvas-nav.css'));
 const popup=read('popup.html');
 for(const value of ['drawn','shown','top','original'])assert.match(popup,new RegExp('data-nav="'+value+'"'));
 assert.match(read('popup.js'),/'reserve:canvasNav':button\.dataset\.nav/);
});

test('the bar sits against the window’s edge with its pen line on three sides, and keeps Canvas’s quirks tidy',()=>{
 const css=read('canvas-nav.css'),js=read('canvas-nav.js');
 assert.match(css,/#header::before \{ inset: var\(--chn-top, 12px\) 0 var\(--chn-bottom, 12px\) 0; background: var\(--chn-sidebar-c\); border-radius: 0 16px 16px 0; \}/,'flush against the left edge');
 assert.match(css,/M-4 6\.4C8 5\.8/,'the line starts off the left edge, so it reads as "]"');
 assert.match(css,/\.menu-item__badge:is\(:empty, \[data-chn-empty\]\) \{ display: none !important; \}/,'an empty badge stays hidden');
 assert.match(js,/badge\.dataset\.chnEmpty=''/);
 assert.match(css,/white-space: nowrap; overflow-wrap: normal; word-break: keep-all;/,'labels never break inside a word');
 assert.ok(!js.includes(''),'no control characters in the matchers');
 const link=(id,label)=>({id,querySelector:()=>({textContent:label})});
 assert.equal(Nav.kindOf(link('context_external_tool_3_menu_item','Canvas Studio')),'studio');assert.equal(Nav.kindOf(link('x','Studios of Art')),'');
 assert.doesNotMatch(js,/<span class="chn-logo-art"/,'a kept logo keeps its own picture: no drawn frame, no nail (2026-11-16)');
 assert.match(css,/\.ic-app-header__logomark \{\n display: block;[^}]*width: min\(100%, calc\(var\(--chn-logo-h\) \* var\(--chn-logo-aspect, 1\)\)\) !important; aspect-ratio: var\(--chn-logo-aspect, 1\);[^}]*border-radius: 9px 11px 8px 10px;/,'the logo sits at the items\' height in its own shape, with the bar\'s rounding');
 assert.match(css,/\.ic-app-header__secondary-navigation \{ background: none !important; padding-bottom: calc\(var\(--chn-bottom, 12px\) \+ 10px\); \}/,'the collapse arrow stays above the bar’s bottom line');
});

// The bar is used now and then, so it hides off the left edge, comes out as a shorter card in the
// middle of the edge when the pointer reaches the edge, and Canvas's page takes the whole width meanwhile.
// Three ways to have it. Full height; out from the left edge, moving the page aside so it covers
// nothing; or across the top, in the free stretch of the dashboard's toolbar (a strip across the page elsewhere).
test('the layouts: drawer by default (it moves the page aside), full height, or across the top',()=>{
 const css=read('canvas-nav.css'),js=read('canvas-nav.js');
 assert.match(js,/const LAYOUTS=\{drawn:'drawer',shown:'column',top:'top'\};/);
 assert.match(js,/html\.dataset\.chnLayout=LAYOUTS\[choice\]\|\|'drawer';/,'the drawer is the default');
 // drawer: hidden, centred, as tall as its items; the page moves aside by the bar's width, as one picture, then re-lays out once
 assert.match(css,/html\.chn-nav\[data-chn-layout=drawer\] #wrapper \{ margin-left: var\(--chn-push, 0px\) !important; transition: margin-left 260ms cubic-bezier\(\.25, \.8, \.3, 1\); \}/,'the page makes room beside the bar, easing (the user, 2026-10-16: nothing out of reach, nothing jumping)');
 assert.match(css,/html\.chn-nav\[data-chn-layout=drawer\] #header \{[^}]*top: 50% !important;[^}]*height: auto !important;[^}]*transform: translate\(calc\(-100% - 24px\), -50%\);/);
 assert.match(js,/html\.style\.setProperty\('--chn-push',by\+'px'\);/);
 assert.doesNotMatch(js,/page\.style\.transform/,'the page is never shifted past the window\u2019s edge');
 for(const hook of ["edge.addEventListener('pointerenter',open,{signal})","header.addEventListener('pointerleave',()=>close(),{signal})","header.addEventListener('focusin',open,{signal})",'trayOpen()'])assert.ok(js.includes(hook),hook);
 // across the top: in the toolbar while it fits (names beside, then under), else a strip that folds the last items
 // into More (one bar, one height; the logo is never dropped, a name only at the narrowest)
 assert.match(js,/for\(const kind of \['full','stack'\]\)/);assert.match(js,/for\(const kind of \['stack','icons'\]\)/);
 assert.match(js,/html\.dataset\.chnPlace='toolbar';/);assert.match(js,/html\.dataset\.chnPlace='strip';/);
 assert.match(css,/html\.chn-nav\[data-chn-layout=top\]\[data-chn-place=strip\] #wrapper \{ margin-top: 62px !important; \}/);
 assert.match(css,/html\.chn-nav\[data-chn-layout=top\] #header \{[^}]*flex-direction: row !important;[^}]*transform: none !important;/,'its own row, none of the column\u2019s slide');
 assert.doesNotMatch(css,/data-chn-fit=bare/,'the school\u2019s logo stays in every fit');
});

// A student could not find the choice in the toolbar popup: it is in Make it yours too, and any change
// applies to every open Canvas page at once, with no motion while it switches.
test('Make it yours offers the four menu bar choices, stored where the popup keeps it, and open pages switch at once',()=>{
 const ui=compact(read('customize-ui.js')),dash=compact(read('dashboard.js')),js=compact(read('canvas-nav.js')),css=read('canvas-nav.css');
 assert.match(ui,/choices\('canvasNav','Canvas menu bar',\[\['drawn','From the left edge'[\s\S]*?\['shown','Full height'[\s\S]*?\['top','Across the top'[\s\S]*?\['original','Canvas\u2019s own'[\s\S]*?\{value:c\.canvasNav\|\|'drawn',cols:2,field:'canvas-nav'\}\)/);
 assert.match(dash,/if\(field==='canvas-nav'\)\{const value=event\.target\.value;if\(!NAV_CHOICES\.includes\(value\)\)return;canvasNav=value;root\.chrome\?\.storage\?\.local\?\.set\?\.\(\{'reserve:canvasNav':value\}\)/);
 assert.match(dash,/root\.chrome\?\.storage\?\.onChanged\?\.addListener\?\.\(navChanged\)/);assert.match(dash,/removeListener\?\.\(navChanged\)/);
 assert.match(js,/for\(const step of undo\.splice\(0\)\)try\{step\(\);\}catch\{\}/,'each layout is undone before the next');
 assert.match(js,/if\(header\)undecorate\(header\);html\.classList\.remove\('chn-nav'\)/,'Canvas original takes every drawing off');
 assert.match(css,/html\.chn-nav\[data-chn-switching\] #header, html\.chn-nav\[data-chn-switching\] #header \*, html\.chn-nav\[data-chn-switching\] #wrapper \{ transition: none !important; animation: none !important; \}/);
});

// Seen on a real Canvas: Canvas makes the logo's container full width and lets the navigation grow, which in a
// row pushed the whole menu past the bar's end. Both take their own width across the top, and the fit counts any spill.
test('across the top, the logo and the navigation take only their own width, and the fit counts anything that spills',()=>{
 const css=read('canvas-nav.css'),js=read('canvas-nav.js');
 assert.match(css,/html\.chn-nav\[data-chn-layout=top\] #header \.ic-app-header__main-navigation \{[^}]*width: auto !important; flex: none !important;/);
 assert.match(css,/html\.chn-nav\[data-chn-layout=top\] #header \.ic-app-header__logomark-container \{ flex: none !important; width: auto !important;/);
 assert.match(js,/const wide=\(\)=>Math\.max\(header\.offsetWidth,header\.scrollWidth\);/);assert.match(js,/if\(wide\(\)<=width\)return true;/);
});

function storageFixture(){
 const listeners=new Set(),classes=new Set(),errors=[];let resolveRead,completion;
 const ready=new Promise(resolve=>{resolveRead=resolve;}),html={dataset:{},style:{setProperty(){},removeProperty(){}},classList:{add:name=>classes.add(name),remove:name=>classes.delete(name),contains:name=>classes.has(name)}};
 const local={get(keys){assert.deepEqual(Array.from(keys),['reserve:canvasNav','reserve:navPalette','reserve:navLogo','reserve:enabled']);return {then(fn){completion=ready.then(fn);completion.catch(error=>errors.push(error));return completion;}};}};
 const env=vm.createContext({chrome:{storage:{local,onChanged:{addListener:fn=>listeners.add(fn)}}},ReserveSite:{supported:()=>true},location:{href:'https://canvas.example.edu/'},document:{documentElement:html,getElementById:()=>null,addEventListener(){},removeEventListener(){}},MutationObserver:class{observe(){}disconnect(){}},addEventListener(){},requestAnimationFrame:()=>1});
 vm.runInContext('globalThis.top=globalThis;',env);
 vm.runInContext(read('canvas-nav.js'),env,{filename:'canvas-nav.js'});
 return {env,html,classes,errors,listeners,async finish(values={'reserve:canvasNav':'original'}){resolveRead(values);await completion.catch(()=>{});},change(changes,area='local'){for(const fn of listeners)fn(changes,area);}};
}

for(const [name,chrome] of [['chrome is gone',undefined],['storage is gone',{}],['onChanged is gone',{storage:{}}],['addListener is gone',{storage:{onChanged:{}}}]]){
 test('a tab open across an extension update finishes its storage read when '+name,async()=>{
  const f=storageFixture();f.env.chrome=chrome;await f.finish();assert.deepEqual(f.errors,[],'the late storage continuation does not throw');assert.equal(f.listeners.size,0);assert.equal(f.classes.has('chn-nav'),false);
 });
}

test('available storage listeners still switch the open page and ignore unrelated changes',async()=>{
 const f=storageFixture();await f.finish();assert.deepEqual(f.errors,[]);assert.equal(f.listeners.size,1);
 f.change({'reserve:canvasNav':{newValue:'shown'}},'sync');f.change({'reserve:unrelated':{newValue:'shown'}});assert.equal(f.classes.has('chn-nav'),false);
 f.change({'reserve:canvasNav':{newValue:'shown'}});assert.equal(f.classes.has('chn-nav'),true);assert.equal(f.html.dataset.chnLayout,'column');
 f.change({'reserve:canvasNav':{newValue:'top'}});assert.equal(f.html.dataset.chnLayout,'top');
 f.change({'reserve:canvasNav':{newValue:'original'}});assert.equal(f.classes.has('chn-nav'),false);assert.equal(f.html.dataset.chnLayout,undefined);
});

test('on the dashboard the bar’s two edges are both read before either is written, so the page restyles once, not twice',()=>{
 const src=read('canvas-nav.js'),from=src.indexOf('const sync=()=>{',src.indexOf('function followWorkspace'));
 assert.ok(from>0,'followWorkspace has its sync step');
 const body=src.slice(from,src.indexOf('const later=',from));
 const make=new Function('rd','root','html','stopped','readPalette','applyPalette','store','saved','PALETTE','lastPalette','header',body+'return sync;');
 const run=({top=62,bottom=786,scrollY=0,innerHeight=800,shown=true}={})=>{
  const log=[],box=(name,rect)=>({getClientRects:()=>{log.push('read '+name);return shown?[rect]:[];},getBoundingClientRect:()=>{log.push('read '+name);return rect;}});
  const parts={'.rd-toolbar':box('bar',{top,bottom:top+40}),'.rd-course-rail':box('rail',{top:120,bottom})};
  // (on the menu, which alone reads them: on <html> they would style every element of the page anew)
  const html={dataset:{},style:{setProperty:k=>log.push('write html '+k)}},kept={},header={style:{getPropertyValue:k=>kept[k]||'',setProperty:(k,v)=>{kept[k]=v;log.push('write '+k+' '+v);}}};
  const sync=make({querySelector:q=>parts[q]||null},{scrollY,innerHeight},html,false,()=>({}),()=>{},{set:()=>Promise.resolve()},{},'p','{}',header);
  sync();const once=log.length;if(once>4){sync();assert.ok(!log.slice(once).some(l=>l.startsWith('write')),'the same value is not written again');log.length=once;}
  return log;
 };
 const log=run(),firstWrite=log.findIndex(l=>l.startsWith('write'));
 assert.deepEqual(log.slice(firstWrite),['write --chn-top 62px','write --chn-bottom 14px'],'the same two values as before');
 assert.ok(log.slice(0,firstWrite).filter(l=>l.startsWith('read')).length>=4&&!log.slice(firstWrite).some(l=>l.startsWith('read')),'every layout read comes before the first write');
 assert.deepEqual(run({top:200,bottom:700}),['read bar','read bar','read rail','read rail'],'out-of-range edges are left alone');
 assert.deepEqual(run({scrollY:40}),[],'a scrolled page is not measured');
 assert.deepEqual(run({shown:false}),['read bar','read rail'],'a hidden bar is not measured');
});

// The dashboard now writes only attributes that changed, so its old same-value writes no longer re-sync the bar
// after every render. The bar must still follow a new font, surface, scene or kit, and a host shown late or a box replaced.
test('on the dashboard the bar follows the workspace’s font, surface, scene and kit, and measures again when its boxes show or change',()=>{
 const src=read('canvas-nav.js'),from=src.indexOf('function followWorkspace(){'),to=src.indexOf('\n  }\n',from)+4;
 assert.ok(from>0&&to>from,'followWorkspace is found');
 const timers=[],intervals=[],observers=[],sizes=[],events={},writes=[],applied=[];let font='Segoe UI',shown=false;
 const box=(rect)=>({getClientRects:()=>shown?[rect]:[],getBoundingClientRect:()=>rect});
 const parts={'.rd-toolbar':box({top:62,bottom:102}),'.rd-course-rail':box({top:120,bottom:786})};
 const rd={dataset:{},querySelector:q=>parts[q]||null};
 const root={scrollY:0,innerHeight:800,setInterval:fn=>{intervals.push(fn);return intervals.length;},clearInterval(){},setTimeout:fn=>{timers.push(fn);return timers.length;},
  ResizeObserver:class{constructor(fn){this.fn=fn;this.els=[];sizes.push(this);}observe(el){this.els.push(el);}disconnect(){this.els=[];this.off=true;}}};
 class MO{constructor(fn){this.fn=fn;observers.push(this);}observe(el,options){this.el=el;this.options=options;}disconnect(){}}
 const make=new Function('root','workspace','MutationObserver','listen','readPalette','applyPalette','store','saved','PALETTE','html','header',
  'let stopped=false,lastPalette="",workspaceTimer,workspaceObserver,workspaceSizes=null,workspaceClasses=null,workspaceQueued=0;'+src.slice(from,to)+'return followWorkspace;');
 make(root,()=>rd,MO,(target,type,fn)=>{events[type]=fn;},()=>({font}),p=>applied.push(p.font),{set:()=>Promise.resolve()},{},'p',{dataset:{},style:{setProperty:k=>writes.push('html '+k)}},{style:{getPropertyValue:()=>'',setProperty:(k,v)=>writes.push(k+' '+v)}})();
 const flush=()=>{while(timers.length)timers.shift()();};
 intervals[0]();assert.deepEqual(applied,['Segoe UI']);assert.deepEqual(writes,[],'a hidden host has nothing to measure yet');
 const filter=observers[0].options.attributeFilter;
 for(const name of ['data-font','data-surface-style','data-scene-theme','data-theme-kit','data-page-tint','data-theme'])assert.ok(filter.includes(name),name+' is followed');
 const watcher=sizes.at(-1);assert.deepEqual(watcher.els,[parts['.rd-toolbar'],parts['.rd-course-rail']],'both measured boxes are watched for size');
 shown=true;watcher.fn([]);flush();assert.deepEqual(writes,['--chn-top 62px','--chn-bottom 14px'],'shown later, the edges are measured then');
 font='Calibri';observers[0].fn([{attributeName:'data-font'}]);flush();assert.deepEqual(applied,['Segoe UI','Calibri'],'a new interface font reaches the bar');
 const rail=box({top:120,bottom:780});parts['.rd-course-rail']=rail;watcher.fn([]);flush();
 assert.ok(watcher.off&&sizes.at(-1).els.includes(rail),'a replaced rail is watched instead of the old one');assert.equal(writes.at(-1),'--chn-bottom 20px');
 root.scrollY=300;events.scroll();assert.equal(timers.length,0,'scrolling down does nothing');root.scrollY=0;events.scroll();assert.equal(timers.length,1,'back at the top it measures again');
});

// 2026-12-23: "Canvas dashboard" under a dark scene left Canvas's own page in the scene's near-black with its dark words on it,
// and Home shown again (a new .rd) was never read: the old one, off the page, emptied the menu's colours for every page.
test('Home put away gives Canvas its own page back at once, and a Home shown again is followed again',()=>{
 const src=read('canvas-nav.js'),from=src.indexOf('function followWorkspace(){'),to=src.indexOf('\n  }\n',from)+4;
 const timers=[],intervals=[],observers=[],applied=[],saved=[];
 const root={scrollY:0,innerHeight:800,setInterval:fn=>{intervals.push(fn);return intervals.length;},clearInterval(){},setTimeout:fn=>{timers.push(fn);return timers.length;},ResizeObserver:class{observe(){}disconnect(){}}};
 class MO{constructor(fn){this.fn=fn;observers.push(this);}observe(el,options){this.el=el;this.options=options;}disconnect(){this.off=true;}}
 const home=(name,kit)=>{const marks=new Set();return {name,dataset:kit?{themeKit:kit}:{},querySelector:()=>null,hasAttribute:k=>marks.has(k),mark:k=>marks.add(k)};};
 const classes=new Set(['reserve-inline-active']),vars={'--chn-dash':'#14110c','--chn-dash-image':'x'};
 const html={classList:{contains:c=>classes.has(c)},dataset:{chnDash:'',chnScene:''},style:{setProperty(k,v){vars[k]=v;},removeProperty(k){delete vars[k];}}};
 let now=home('first','newyear');now.mark('data-theme-kit-ready');const first=now;
 const make=new Function('root','workspace','MutationObserver','listen','readPalette','applyPalette','store','saved','PALETTE','html','header',
  'let stopped=false,lastPalette="",workspaceTimer,workspaceObserver,workspaceSizes=null,workspaceClasses=null,workspaceQueued=0;'+src.slice(from,to)+'return followWorkspace;');
 make(root,()=>now,MO,()=>{},rd=>({page:rd.name}),(p,rd)=>{applied.push(p.page);html.dataset.chnDash='';},{set:v=>{saved.push(v.p.page);return Promise.resolve();}},{},'p',html,null)();
 const flush=()=>{while(timers.length)timers.shift()();};
 intervals[0]();assert.deepEqual(applied,['first']);
 const watch=el=>observers.filter(o=>o.el===el&&!o.off).at(-1);
 classes.delete('reserve-inline-active');watch(html).fn([]);
 assert.deepEqual([Object.keys(vars),Object.keys(html.dataset)],[[],[]],'the page has its own paper again, with no wait');
 watch(first).fn([]);flush();assert.deepEqual(applied,['first'],'put away, it lends nothing');
 // shown again: a new Home, whose scene has marked the page but not brought its colours yet
 now=home('second','newyear');classes.add('reserve-inline-active');watch(html).fn([]);flush();
 assert.deepEqual(applied,['first'],'not read before the scene\'s own colours are in');
 assert.ok(watch(now)&&!watch(first),'the new one is watched, the old one no longer');
 assert.ok(watch(now).options.attributeFilter.includes('data-theme-kit-ready'));
 now.mark('data-theme-kit-ready');watch(now).fn([]);flush();
 assert.deepEqual(applied,['first','second']);assert.deepEqual(saved,['first','second'],'and only real colours are kept for the other pages');assert.equal(html.dataset.chnScene,'');
});

// Diagnosis of an earlier build (problem 6): with the drawer open beside a scene, Canvas's whole page was pushed right and a plain column
// showed where the scene could not reach. Now <html> is marked while the dashboard wears a theme kit; then the drawer leaves
// Canvas's page where it is and the dashboard's own content moves aside instead, the scene running on under the menu card.
test('beside a scene the drawer moves only the dashboard\'s content, and the scene runs on under the menu card',()=>{
 const src=read('canvas-nav.js'),from=src.indexOf('const sync=()=>{',src.indexOf('function followWorkspace'));
 const body=src.slice(from,src.indexOf('const later=',from));
 const make=new Function('rd','root','html','stopped','readPalette','applyPalette','store','saved','PALETTE','lastPalette','header',body+'return sync;');
 const html={dataset:{},style:{setProperty(){}}},writes=[];let kit='train';
 const marks=new Proxy(html.dataset,{set:(o,k,v)=>{writes.push('set '+k);o[k]=v;return true;},deleteProperty:(o,k)=>{writes.push('delete '+k);delete o[k];return true;}});html.dataset=marks;
 const rd={get dataset(){return kit?{themeKit:kit}:{};},querySelector:()=>null};
 const sync=make(rd,{scrollY:0,innerHeight:800},html,false,()=>({}),()=>{},{set:()=>Promise.resolve()},{},'p','{}',null);
 sync();assert.equal(html.dataset.chnScene,'','a dashboard in a scene marks the page');sync();assert.deepEqual(writes,['set chnScene'],'written once, not again while it stays');
 kit='';sync();assert.equal('chnScene' in html.dataset,false,'no scene, no mark');assert.deepEqual(writes,['set chnScene','delete chnScene']);
 // the stylesheets: Canvas's page stays when marked; the push reaches the dashboard's content, never the scene's layers
 const nav=read('canvas-nav.css').replace(/\s+/g,' '),scene=read('scene-themes.css').replace(/\/\*[\s\S]*?\*\//g,'').replace(/\s+/g,' ');
 assert.match(nav,/html\.chn-nav\[data-chn-layout=drawer\] #wrapper \{ margin-left: var\(--chn-push, 0px\) !important;/,'without a scene the page is pushed as before');
 assert.match(nav,/html\.chn-nav\[data-chn-layout=drawer\]\[data-chn-scene\] #wrapper \{ margin-left: 0 !important; \}/);
 assert.match(nav,/html\.chn-nav\[data-chn-layout=drawer\]\[data-chn-scene\] #header \{ z-index: 1000 !important; \}/,'the menu card lies over the scene, not under it');
 const rule=scene.match(/([^{}]*) \{ margin-left:var\(--chn-push,0px\);/);assert.ok(rule,'the dashboard content takes the push');
 const parts=rule[1].split(',').map(s=>s.trim());assert.ok(parts.every(p=>p.startsWith('.rd[data-theme-kit] > .rd-')),'only the dashboard\'s own parts, and only in a scene');
 for(const part of ['.rd-toolbar','.rd-shell'])assert.ok(parts.includes('.rd[data-theme-kit] > '+part),part+' moves aside');
 for(const part of parts)assert.doesNotMatch(part,/tk-|sky|page/,'the scene\'s layers stay under the card');
 assert.ok(!parts.some(part=>part.includes('rd-appearance')),'Make it yours is a fixed side panel: the push never moved it');
 assert.match(scene,/@media \(prefers-reduced-motion: reduce\) \{ \.rd\[data-theme-kit\] > \.rd-toolbar,[^{]* \{ transition:none; \} \}/);
});

// The bar across the top, and the bar in its other forms, looked wrong and broke at some display
// resolutions: one bar, one height; nothing leaves its outline; the current page is a pad and a
// stroke inside its item; a badge sits inside its item; items that do not fit fold into More.
test('a pointer that only touched the window’s edge puts the drawer away again; a finger leaves it out',()=>{
 const js=read('canvas-nav.js');
 assert.match(js,/edge\.addEventListener\('pointerleave',ev=>\{if\(ev\.pointerType!=='touch'\)close\(\);\},\{signal\}\);/);
 assert.match(js,/if\(header\.matches\(':hover'\)\|\|header\.contains\(doc\.activeElement\)\|\|trayOpen\(\)/,'it stays while the pointer went on to the bar');
 // in a narrow side of Split the page keeps its own width and slides aside whole
 assert.match(read('refresh.css'),/@media \(max-width: 620px\) \{\s*:host\(\[data-chd-side\]\) \.rd\.rd:not\(\[data-theme-kit\]\) \{ width: calc\(100% \+ var\(--chn-push, 0px\)\)/);
});

test('the current page is a tinted pad and a drawn stroke inside its item, and a badge sits inside its item',()=>{
 const css=read('canvas-nav.css'),js=read('canvas-nav.js');
 assert.doesNotMatch(js,/insertAdjacentHTML\('afterbegin',frame\)|class="chn-frames"/,'no frame is added to Canvas\'s links');
 assert.match(js,/for\(const old of header\.querySelectorAll\('\.chn-frames'\)\)old\.remove\(\);/,'a frame left by an older build is taken off');
 const px=v=>Number((/(-?[\d.]+)px/.exec(v)||[])[1]);
 const rail=/data-chn-current] > \.chn-more-link\)::after \{\n content: ""; position: absolute; z-index: -1; pointer-events: none; left: (\S+); top: (\S+); bottom: (\S+); width: (\S+);/.exec(css);
 assert.ok(rail,'the rail\'s stroke rule');for(const v of rail.slice(1))assert.ok(px(v)>=0,'the rail\'s stroke stays inside its item: '+v);
 const top=/\[data-chn-layout=top\] #header :is\([^)]*\)::after \{\n left: (\S+); right: (\S+); top: auto; bottom: (\S+);/.exec(css);
 assert.ok(top,'the top bar\'s stroke rule');for(const v of top.slice(1))assert.ok(px(v)>=0,'the top bar\'s stroke stays inside its item: '+v);
 assert.match(css,/#header :is\(\.ic-app-header__menu-list-item--active > \.ic-app-header__menu-list-link, \.chn-more\[data-chn-current\] > \.chn-more-link\) \{ background: var\(--chn-pad\) !important; \}/,'the pad');
 const badge=/#header \.menu-item__badge \{\n position: absolute !important; z-index: 2; top: (\S+) !important; right: (\S+) !important;/.exec(css);
 assert.ok(badge&&px(badge[1])>=0&&px(badge[2])>=0,'the badge is placed inside the item\'s box');
 assert.match(css,/#header \.menu-item-icon-container \{ position: static !important;/,'so it is placed against the item, not against the drawing');
 assert.doesNotMatch(css.slice(0,css.indexOf('frame rules copied')),/\.chn-frames > \.rd-frame/,'no rule draws the old frames');
});

test('across the top the bar is one height in every fit, and a narrower one folds the last items into More',()=>{
 const css=read('canvas-nav.css'),js=read('canvas-nav.js');
 assert.match(css,/html\.chn-nav\[data-chn-layout=top\] #header \{\n --chn-top: 0px !important; --chn-bottom: 0px !important; --chn-logo-h: 36px;\n position: absolute !important;[^}]* height: 48px !important;/);
 for(const rule of css.split('}'))if(/\[data-chn-fit=/.test(rule)&&/(^|\s)#header\s*\{/.test(rule))assert.doesNotMatch(rule,/height:/,'no fit changes the bar\'s height');
 assert.match(js,/for\(const kind of \['full','stack'\]\)\{header\.dataset\.chnFit=kind;fold\(header,0\);if\(wide\(\)<=width\)return true;\}/,'names beside, then names under');
 assert.match(js,/for\(const kind of \['stack','icons'\]\)\{header\.dataset\.chnFit=kind;for\(let k=1;k<=n-2;k\+\+\)\{fold\(header,k\);/,'then More, names dropped only at the narrowest');
 assert.match(js,/html\.dataset\.chnPlace='strip';fit\(root\.innerWidth-32,true\);/,'the strip may fold; the toolbar place never does');
 assert.match(css,/\[data-chn-place=strip\] #wrapper \{ margin-top: 62px !important; \}/,'the page starts under the 48 px strip set 7 px down');
});

test('More: the last items fold into it, it carries the current page\'s mark when that page is folded, and unfolds',()=>{
 const made=[];
 const node=(tag,cls='')=>{const n={tagName:tag.toUpperCase(),className:cls,dataset:{},hidden:false,style:{},attrs:{},children:[],
  classList:{contains:c=>String(n.className).split(' ').includes(c)},hasAttribute:k=>k in n.attrs,toggleAttribute(k,on){if(on)n.attrs[k]='';else delete n.attrs[k];},
  setAttribute(k,v){n.attrs[k]=String(v);},getAttribute:k=>n.attrs[k]??null,append(...k){n.children.push(...k);},set innerHTML(v){n.html=v;},
  querySelector:sel=>sel===':scope > .chn-more'?n.children.find(c=>c.className==='chn-more')||null:null};made.push(n);return n;};
 const list=node('ul','ic-app-header__menu-list'),nav=node('div','ic-app-header__main-navigation');
 list.children=['Account','Dashboard','Courses','Calendar','Inbox','History','Studio','Help'].map((name,i)=>{const li=node('li','ic-app-header__menu-list-item'+(name==='Help'?' ic-app-header__menu-list-item--active':''));li.name=name;return li;});
 const header={dataset:{},querySelector:sel=>sel==='.ic-app-header__main-navigation .ic-app-header__menu-list'?list:sel==='.ic-app-header__main-navigation'?nav:sel==='.chn-more'?nav.children.find(c=>c.className==='chn-more')||null:null};
 const before=globalThis.document;globalThis.document={createElement:tag=>node(tag),documentElement:{dataset:{}}};
 try{
  assert.equal(Nav.fold(header,3),3);
  assert.deepEqual(list.children.filter(li=>'chnFolded' in li.dataset).map(li=>li.name),['History','Studio','Help'],'the last three fold');
  const more=nav.children.find(c=>c.className==='chn-more');assert.ok(more&&!more.hidden,'More shows');assert.match(more.html,/class="chn-more-link"[^>]*aria-haspopup="menu" aria-expanded="false"[^>]*title="More"/);
  assert.match(more.html,/<svg class="chn-ic"[^>]*aria-hidden="true"[\s\S]*<span class="chn-more-text">More<\/span>/,'a drawing and its name');
  assert.ok(more.hasAttribute('data-chn-current'),'the current page (Help) is folded, so More wears the selected mark');assert.equal(header.dataset.chnFolded,'3');
  assert.equal(Nav.fold(header,1),1);assert.equal(more.hasAttribute('data-chn-current'),true);
  assert.equal(Nav.fold(header,99),7,'one item always stays beside More');
  assert.equal(Nav.fold(header,0),0);assert.ok(more.hidden&&!more.hasAttribute('data-chn-current'),'unfolded: More hides');
  assert.equal(list.children.some(li=>'chnFolded' in li.dataset),false);assert.equal('chnFolded' in header.dataset,false);
 }finally{globalThis.document=before;}
});

test('the page does not slide back under a pointer that is on its way to something, or pressing it',()=>{
 const js=read('canvas-nav.js'),a=js.indexOf('const REST=450'),b=js.indexOf("edge.addEventListener('pointerenter',open",a);assert.ok(a>0&&b>a);
 let now=1000,timer=null;const heard={},html={dataset:{chnDrawer:'open'}},pushes=[];
 const root={addEventListener:(type,fn)=>{heard[type]=fn;},clearTimeout:()=>{timer=null;},setTimeout:(fn,ms)=>{timer={fn,at:now+ms};return 1;}};
 const header={hover:false,matches(){return this.hover;},contains:()=>false,dataset:{}};
 const close=new Function('root','header','doc','html','trayOpen','push','signal','Date','let timer=0,pushed=97;'+js.slice(a,b)+';return close;')(
  root,header,{activeElement:null},html,()=>false,on=>pushes.push([now,on]),null,{now:()=>now});
 const until=t=>{while(timer&&timer.at<=t){const x=timer;now=Math.max(now,x.at);timer=null;x.fn();}now=t;};
 const reset=()=>{html.dataset.chnDrawer='open';pushes.length=0;timer=null;};
 // left alone, or by the keyboard: as before
 now=10000;close();until(10430);assert.deepEqual(pushes,[[10420,false]]);assert.equal(html.dataset.chnDrawer,'closed');
 // on the way for 700 ms, then a press of 150 ms: nothing moves until after it
 reset();now=20000;close();for(let t=20050;t<=20700;t+=50){until(t);heard.pointermove({type:'pointermove'});}
 until(20820);heard.pointerdown({type:'pointerdown'});until(20970);assert.deepEqual(pushes,[],'the press lands where it was aimed');heard.pointerup({type:'pointerup'});
 until(21300);assert.deepEqual(pushes,[],'and a second click too');until(21600);assert.equal(pushes.length,1);
 // resting on a tab for a second and a half before the press: still there; it goes a moment after the press, the pointer still on it
 const tab={matches:s=>s.includes('[role=tab]')},bare={matches:()=>false};
 reset();now=60000;close();until(60200);heard.pointermove({type:'pointermove',composedPath:()=>[{},tab,bare]});until(61700);assert.deepEqual(pushes,[],'the pointer rests on a tab');
 heard.pointerdown({type:'pointerdown'});until(61820);heard.pointerup({type:'pointerup'});until(62200);assert.deepEqual(pushes,[]);until(62500);assert.equal(pushes.length,1);
 // resting on bare page: it goes; resting on a tab for ever: four seconds
 reset();now=70000;close();until(70200);heard.pointermove({type:'pointermove',composedPath:()=>[bare]});until(70900);assert.equal(pushes.length,1);
 reset();now=80000;close();until(80200);heard.pointermove({type:'pointermove',composedPath:()=>[tab]});until(83900);assert.deepEqual(pushes,[]);until(84700);assert.equal(pushes.length,1);
 // a long press holds it; a pointer that never rests gets four seconds
 reset();now=30000;heard.pointerdown({type:'pointerdown'});close(120);until(32000);assert.deepEqual(pushes,[]);heard.pointerup({type:'pointerup'});until(32600);assert.equal(pushes.length,1);
 reset();now=40000;close();for(let t=40040;t<=46000&&!pushes.length;t+=40){until(t);heard.pointermove({type:'pointermove'});}
 assert.equal(pushes.length,1);assert.ok(pushes[0][0]<=44500,String(pushes[0][0]));
});

test('a scene lends Canvas’s menu its own colours whatever Light or Dark says; a plain dark page lends only its accent',()=>{
 const src=read('canvas-nav.js'),from=src.indexOf('function readPalette(rd,beside=false){'),to=src.indexOf('\n }\n',from)+3,vars=src.match(/const VARS=\{[^}]*\};/)[0],safe=src.match(/const safe=value=>[^\n]*/)[0];
 assert.ok(from>0&&to>from,'readPalette is found');
 const of=(data,image='none',beside=false)=>new Function('root',vars+safe+src.slice(from,to)+'return readPalette;')({getComputedStyle:()=>({getPropertyValue:name=>name==='--rd-bg'?' #14110c':name==='--rd-accent'?'#E9B44C':'#241c10',backgroundImage:image})})({dataset:data},beside);
 const line='linear-gradient(#14110c, #0b0906)';
 for(const theme of ['light','dark']){const p=of({theme,themeKit:'newyear'},line);assert.equal(p.page,'#14110c',theme);assert.equal(p.sidebar,'#241c10',theme);assert.equal(p.pageImage,line,theme);}
 const plain=of({theme:'dark'},line);assert.equal(plain.accent,'#E9B44C');for(const key of ['sidebar','sidebarSel','ink','ink2','page','pageImage'])assert.equal(plain[key],undefined,key);
 assert.equal(of({theme:'light'},line).pageImage,line);
 // beside the dashboard itself it wears all of them, dark ones too
 const worn=of({theme:'dark'},line,true);assert.deepEqual([worn.page,worn.sidebar,worn.pageImage],['#14110c','#241c10',line]);
});

// A scene taken off left its colours on Canvas's menu, and beside a plain dark dashboard the menu was a white card on a white strip.
test('a colour that is no longer lent comes off the menu; beside a dark dashboard the menu is dark, on Canvas’s own page it is light',()=>{
 const src=read('canvas-nav.js'),cut=(a,b)=>{const i=src.indexOf(a);assert.ok(i>0,a);return src.slice(i,src.indexOf(b,i)+b.length);};
 const vars={},root={document:{documentElement:{dataset:{},style:{setProperty:(k,v)=>{vars[k]=v;},removeProperty:k=>{delete vars[k];}}}}};
 const apply=new Function('root',src.match(/const NAMES=\{[^}]*\};/)[0]+src.match(/const safe=value=>[^\n]*/)[0]+cut('function applyPalette(palette,rd){','\n }\n')+'return applyPalette;')(root);
 apply({accent:'#e9b246',sidebar:'#17130d',ink:'#f6eedb',page:'#14110c'},{});assert.deepEqual([vars['--chn-sidebar'],vars['--chn-ink'],vars['--chn-dash']],['#17130d','#f6eedb','#14110c']);
 apply({accent:'#E08A6A'});assert.deepEqual([vars['--chn-accent'],vars['--chn-sidebar'],vars['--chn-ink']],['#E08A6A',undefined,undefined]);
 // the dashboard in the dark: it wears the dark colours, the other pages keep only the accent, and so does this one once Home is put away
 const observers=[],applied=[],kept=[],saved={},classes=new Set(['reserve-inline-active']);class MO{constructor(fn){this.fn=fn;observers.push(this);}observe(el){this.el=el;}disconnect(){}}
 const html={classList:{contains:c=>classes.has(c)},dataset:{},style:{setProperty(){},removeProperty(){}}},rd={dataset:{theme:'dark'},querySelector:()=>null},ticks=[];
 new Function('root','workspace','MutationObserver','listen','readPalette','applyPalette','store','saved','PALETTE','html','header','let stopped=false,lastPalette="",workspaceTimer,workspaceObserver,workspaceSizes=null,workspaceClasses=null,workspaceQueued=0;'+cut('function followWorkspace(){','\n  }\n')+'return followWorkspace;')(
  {scrollY:0,innerHeight:800,setInterval:fn=>{ticks.push(fn);return 1;},clearInterval(){},setTimeout(){}},()=>rd,MO,()=>{},(n,beside)=>beside?{accent:'a',page:'dark'}:{accent:'a'},(p,own)=>applied.push([p?.page,!!own]),{set:v=>{kept.push(v.p);saved.p=v.p;return Promise.resolve();}},saved,'p',html,null)();
 ticks[0]();assert.deepEqual(applied,[['dark',true]]);assert.deepEqual(kept,[{accent:'a'}]);
 classes.delete('reserve-inline-active');observers.find(o=>o.el===html).fn([]);assert.deepEqual(applied.at(-1),[undefined,false]);assert.equal(applied.length,2);
});
