'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');

const View=require('../extension/dashboard-view.js');
const SettingsDock=require('../extension/settings-dock.js');
const {createDOM}=require('./addons-fixture.cjs');
const source=file=>fs.readFileSync(path.join(__dirname,'..','extension',file),'utf8');
// scripts/readable-lines.cjs spreads dense code over several lines (whitespace only); match the code without them.
const compact=text=>text.replace(/\n[ \t]*/g,'');

function dashboard(customizeOpen=false,customizeTab='look'){
 const courses=[{id:'7',name:'Honors Chemistry',color:'#367964'},{id:'8',name:'Latin',color:'#956821'}];
 const c={s:{theme:'dark',dashboardLayout:'split',density:'compact',accent:'forest',motion:'gentle',livingArt:'on',showCourseStrip:true,showRecentGrades:true,showGrades:false},
  state:{courseId:'all',query:'',mode:'actionable'},courses,allCourses:courses,courseMap:new Map(courses.map(course=>[course.id,course])),
  items:[],local:{},insights:{ready:[],recentGrades:[]},filtered:{items:[]},now:Date.parse('2026-10-09T16:00:00Z'),
  workspace:'materials',customizeOpen,customizeTab,user:{name:'Student'},status:'Ready',materialLibrary:'<button type="button">Materials stay usable</button>'};
 const h={E:String,icon:()=>'',assignmentLink:()=>'',formatDate:()=>'',dueText:()=>'',scoreText:()=>'',gradePeriodLabel:()=>'',dayKey:()=> '2026-10-09',complete:()=>false};
 return View.render(c,h);
}

function fixture(){
 let focused=null,otherDockOpen=true;
 const element=()=>({dataset:{},attrs:new Map(),inert:false,isConnected:true,visible:true,scrollTop:0,
  setAttribute(name,value){this.attrs.set(name,String(value));},removeAttribute(name){this.attrs.delete(name);},
  getClientRects(){return this.isConnected?[{}]:[];},closest(){return null;},
  checkVisibility(){return this.visible;},focus(){focused=this;}});
 const opener=element(),toolbarButton=element(),closeButton=element(),panel=element(),inner=element(),workspace=element(),host=element();
 panel.contains=el=>el===inner||el===closeButton;
 panel.querySelector=selector=>selector==='.t-acc-panel'?inner:selector==='[data-rd-action="settings-close"]'?closeButton:null;
 const container=element();
 container.querySelector=selector=>selector==='.rd-appearance.ch-settings-dock'?panel:selector==='.rd-toolbar [data-rd-action="settings"]'?toolbarButton:selector===':focus'?focused:null;
 host.toggleAttribute=(name,flag)=>flag?host.setAttribute(name,''):host.removeAttribute(name);
 container.getRootNode=()=>({host});
 const changes=[];
 const dock=SettingsDock.createDock({container,onOpen(){otherDockOpen=false;},onChange(value){changes.push(value);}});
 return {dock,opener,toolbarButton,closeButton,panel,inner,workspace,host,container,changes,
  get focused(){return focused;},get otherDockOpen(){return otherDockOpen;}};
}

test('the personal editor renders as an accessible, nonmodal settings dock',()=>{
 const closed=dashboard(false),open=dashboard(true);
 assert.match(closed,/<div class="rd-appearance t-acc ch-settings-dock"[^>]*data-open="false"[^>]*role="complementary"[^>]*aria-labelledby="rd-appearance-title"[^>]*inert aria-hidden="true"/);
 assert.match(open,/<div class="rd-appearance t-acc ch-settings-dock"[^>]*data-open="true"[^>]*role="complementary"/);
 assert.match(open,/<h2 id="rd-appearance-title">Make it yours<\/h2>/);
 assert.match(open,/data-rd-action="settings-close"[^>]*aria-label="Close customization"/);
 assert.doesNotMatch(open,/aria-modal|role="dialog"|showModal\(/);
 assert.match(open,/<main class="rd-workspace"[^>]*>[\s\S]*Materials stay usable/);
 assert.doesNotMatch(open,/<main[^>]*(inert|aria-hidden)/);
});

// 4.0: The 4.0 Make it yours redraws these controls; the ported 4.0 tests cover them.
test.skip('every original personal customization field, course editor, and grade control remains present across its panes',()=>{
 const html=['look','layout','courses','pet','settings'].map(tab=>dashboard(true,tab)).join('');
 // "Workspace columns" (dashboardLayout) was a second control for the panel order; its one-column choice now lives in deskOrder.
 for(const key of ['deskOrder','density','textSize','font','motion','livingArt','readingFont','greeting','showCourseStrip','showRecentGrades']){
  assert.ok(html.includes(`data-setting="${key}"`),`keep personal ${key} control`);
 }
 for(const field of ['course-visible','course-color','course-name']){
  assert.equal((html.match(new RegExp(`data-rd-field="${field}"`,'g'))||[]).length,2,`keep ${field} for both courses`);
 }
 for(const text of ['Accent color','Course list','Start over','Reset layout','Reset appearance','Living drawings','Iris accent','Honors Chemistry','Latin']){
  if(text==='Course names, colors &amp; visibility'||text==='All settings &amp; backups'){
   assert.ok(html.includes(text.replace('&amp;','&'))||html.includes(text),`keep ${text}`);
  }else assert.ok(html.includes(text),`keep ${text}`);
 }
 assert.match(html,/data-rd-action="accent"/);
 assert.doesNotMatch(html,/data-setting="accent"/,'one visible palette');
 // Dark mode is a choice in Look, light unless chosen; the night slider shows only in dark.
 {const ui=compact(require('node:fs').readFileSync(require('node:path').join(__dirname,'..','extension','customize-ui.js'),'utf8'));assert.match(ui,/choices\('theme','Theme',\[\['light','Light'[\s\S]*?\{value:s\.theme==='dark'\?'dark':'light',cols:2\}\)/);assert.match(ui,/\(s\.theme==='dark'\?group\('Artwork at night'/);}
 assert.equal((html.match(/class="rd-swatch ch-accent-choice"/g)||[]).length,6);
 assert.match(html,/data-rd-field="setting" data-setting="showGrades"/);
 const viewSource=source('dashboard-view.js');
 for(const token of ['ReserveCourseArt','art.frame','art.mini','art.scene','const Grades='])assert.ok(viewSource.includes(token),`retain course-art and grades behavior: ${token}`);
});

test('Planner is removed only from the top toolbar; drawer entry and focus clock remain',()=>{
 const html=dashboard(true),toolbar=html.match(/<header class="rd-toolbar">[\s\S]*?<\/header>/)?.[0];
 assert.ok(toolbar,'toolbar exists');
 assert.doesNotMatch(toolbar,/data-rd-action="planner"/);
 assert.match(toolbar,/data-rd-action="toolbox"/);
 assert.match(toolbar,/data-rd-action="settings"/);
 assert.match(toolbar,/data-rd-focus-clock/);
 assert.match(toolbar,/aria-expanded="true" aria-controls="rd-appearance-panel"/);
 assert.match(html,/data-rd-action="planner"/,'drawer keeps personal planner navigation');
});

test('open activates only settings, closes the other dock, and leaves the page interactive',()=>{
 const f=fixture();f.dock.sync();
 assert.equal(f.container.dataset.settings,'closed');
 assert.equal(f.panel.inert,true);assert.equal(f.inner.inert,true);
 f.dock.open(f.opener);
 assert.equal(f.otherDockOpen,false);assert.deepEqual(f.changes,[true]);
 assert.equal(f.container.dataset.settings,'open');assert.equal(f.panel.dataset.open,'true');
 assert.equal(f.panel.inert,false);assert.equal(f.inner.inert,false);assert.equal(f.workspace.inert,false);
 assert.equal(f.toolbarButton.attrs.get('aria-expanded'),'true');
 assert.ok(f.host.attrs.has('data-reserve-settings'));
 assert.equal(f.focused,f.closeButton);
 f.dock.sync();f.dock.open(f.opener);
 assert.deepEqual(f.changes,[true],'repeated open and sync do not reopen the other dock');
});

test('Escape closes and returns focus; Tab is never trapped',()=>{
 const f=fixture();f.dock.open(f.opener);
 assert.equal(f.dock.handleKeydown({key:'Tab'}),false);
 let prevented=0;
 assert.equal(f.dock.handleKeydown({key:'Escape',preventDefault(){prevented++;}}),true);
 assert.equal(prevented,1);assert.equal(f.focused,f.opener);
 assert.equal(f.panel.inert,true);assert.equal(f.inner.attrs.get('aria-hidden'),'true');
 assert.equal(f.toolbarButton.attrs.get('aria-expanded'),'false');
 assert.equal(f.workspace.inert,false);assert.equal(f.host.attrs.has('data-reserve-settings'),false);
 assert.deepEqual(f.changes,[true,false]);
 assert.equal(f.dock.handleKeydown({key:'Escape',preventDefault(){throw Error('unexpected');}}),false);
});

test('dock handoff skips focus restoration; hidden or detached openers use Settings',()=>{
 const f=fixture();f.dock.open(f.opener);f.toolbarButton.focus();
 f.dock.close({restoreFocus:false});assert.equal(f.focused,f.toolbarButton);
 f.dock.open(f.opener);f.opener.isConnected=false;f.dock.close();assert.equal(f.focused,f.toolbarButton);
 f.opener.isConnected=true;f.dock.open(f.opener);f.opener.visible=false;f.dock.close();assert.equal(f.focused,f.toolbarButton);
 f.opener.visible=true;f.dock.toggle(f.opener);assert.equal(f.container.dataset.settings,'open');
 f.dock.toggle();assert.equal(f.container.dataset.settings,'closed');
});

test('sync preserves the rendered panel and scroll; destroy safely cleans up',()=>{
 const f=fixture();f.dock.open(f.opener);f.panel.scrollTop=180;
 for(let i=0;i<3;i++)f.dock.sync();
 assert.equal(f.panel.scrollTop,180);assert.equal(f.focused,f.closeButton);
 assert.deepEqual(f.changes,[true]);
 f.dock.destroy();assert.equal(f.panel.inert,true);assert.equal(f.inner.inert,true);
 assert.equal(f.container.dataset.settings,'closed');assert.equal(f.host.attrs.has('data-reserve-settings'),false);
 f.dock.open(f.opener);assert.equal(f.container.dataset.settings,'closed');
});

test('dock CSS reserves desktop space, adapts to phone and respects reduced motion',()=>{
 const css=source('settings-dock.css');
 assert.match(css,/\.rd\[data-settings=['"]?open['"]?\][^{]*\{[^}]*padding-right:/);
 assert.match(css,/\.rd \.rd-appearance\.ch-settings-dock\s*\{[^}]*position:fixed/);
 assert.match(css,/\.rd \.ch-settings-dock \.rd-customize-grid/);
 assert.match(css,/\.rd \.ch-settings-dock \.rd-course-setting/);
 assert.match(css,/@media\s*\(max-width:\s*900px\)/);
 assert.match(css,/padding-bottom:\s*calc\(var\(--rd-settings-height\)/);
 assert.match(css,/prefers-reduced-motion:\s*reduce[\s\S]*ch-settings-dock/);
 assert.match(css,/data-motion-style=['"]?off['"]?[^\n]*ch-settings-dock/);
 assert.match(css,/data-motion-style=['"]?still['"]?[^\n]*ch-settings-dock/);
 assert.match(css,/data-input=['"]?keyboard['"]?[^\n]*ch-settings-dock/);
 assert.match(css,/\.rd-utility-dialog:not\(\[data-leaving="true"\]\)/,'a departing tool stays visible during handoff');
 assert.doesNotMatch(css,/\.rd\[data-settings=['"]?open['"]?\]\s*\{[^}]*pointer-events:\s*none/);
});
test('a control the keys come to is not left under the head and the tabs that stay put over the panel',()=>{
 const css=source('settings-dock.css').replace(/\/\*[\s\S]*?\*\//g,''),room=text=>Number(/\.ch-settings-dock > \.t-acc-panel\s*\{[^}]*scroll-padding-top:(\d+)px/.exec(text)?.[1]);
 const head=Number(/\.ch-settings-dock \.rd-section-heading\s*\{[^}]*position:sticky;[^}]*height:(\d+)px/.exec(css)[1]),tabs=Number(/\.ch-settings-dock \.cz-tabs\{position:sticky;top:(\d+)px/.exec(css)[1]);
 assert.equal(tabs,head);assert.ok(room(css)>=head+40,'the head and one row of tabs');assert.ok(room(css.slice(css.lastIndexOf('@media (max-height:599.98px)')))>=40,'a low window: the tabs alone stay');
});

// Focus after a control that leaves with its own press (Use default, a routine's Remove, an Undo). The page is the panel's
// markup; `draw` stands for a render: like patchUI it keeps the nodes in place and turns them into what comes next.
function panelPage(html){
 const document=createDOM('<html><body><main><input id="typing"><div class="t-acc-panel-inner">'+html+'</div></main></body></html>'),main=Object.assign(document.querySelector('main'),{ownerDocument:document}),keep=SettingsDock.createPanelFocus(main),inner=()=>document.querySelector('.t-acc-panel-inner');
 const at=()=>{const a=document.activeElement;return a===document.body?'':[a.dataset.rdAction||a.id||a.tagName.toLowerCase(),a.dataset.id,a.dataset.kind].filter(Boolean).join(' ');};
 const press=selector=>{const el=document.querySelector(selector);el.focus();keep.press(el);return el;};
 // reuse: the node that had focus has become this one, and keeps the focus, as an unkeyed patch does
 const draw=(html,{reuse}={})=>{keep.hold();inner().innerHTML=html;if(reuse)document.querySelector(reuse).focus();keep.settle();};
 return {document,at,press,draw,keep};
}
const group=(name,body)=>`<section class="cz-group" data-art="${name}"><h3>${name}</h3>${body}</section>`,act=(action,id='',kind='',more='')=>`<button data-rd-action="${action}"${id?` data-id="${id}"`:''}${kind?` data-kind="${kind}"`:''}${more}>x</button>`;
test('a control that leaves with its press hands focus to the Undo that comes for it',()=>{
 const slots=(banner,undo)=>`<section class="ch-art-controls"><div class="ch-art-slot" data-kind="banner">${act('art-clipboard','10','banner')}${banner?act('art-remove','10','banner'):''}${act('art-template','','banner')}</div><div class="ch-art-slot" data-kind="card">${act('art-clipboard','10','card')}${act('art-remove','10','card')}</div>${act('course-reset','10')}${undo?act('art-undo','10'):''}</section>`;
 let p=panelPage(slots(true,false));p.press('[data-rd-action="art-remove"][data-kind="banner"]');
 // the first render has the button gone and no Undo yet; its node has become "Get template": focus goes on within the row, and to the Undo once it stands
 p.draw(slots(false,false),{reuse:'[data-rd-action="art-template"]'});assert.equal(p.at(),'art-template banner');p.draw(slots(false,true));assert.equal(p.at(),'art-undo 10');
 // the second of two: the Undo was there already and now stands for this one
 p=panelPage(slots(true,true));p.press('[data-rd-action="art-remove"][data-kind="banner"]');p.draw(slots(false,true),{reuse:'[data-rd-action="art-template"]'});assert.equal(p.at(),'art-undo 10');
 // a routine's Remove
 const routines=(ids,undo)=>group('Routines',ids.map(id=>`<div class="cz-row"><span>${id}</span>${act('pet-routine-remove',id)}</div>`).join('')+(undo?act('pet-undo','routine'):''));
 p=panelPage(routines(['a','b'],false));p.press('[data-id="a"]');p.draw(routines(['b'],true),{reuse:'[data-id="b"]'});assert.equal(p.at(),'pet-undo routine');
 // that Undo, pressed in its turn, leaves: the next control of the list is the one before it
 p.press('[data-rd-action="pet-undo"]');p.draw(routines(['a','b'],false));assert.equal(p.at(),'pet-routine-remove b');
 // the only routine: nothing of the list as it was is left, so the first control that is there now
 p=panelPage(routines([],true));p.press('[data-rd-action="pet-undo"]');p.draw(routines(['a'],false));assert.equal(p.at(),'pet-routine-remove a');
 // nothing to press at all: the heading of that part
 p=panelPage(group('Scene',act('make-remove','pack:x')+act('make-reset','pack:x')));p.press('[data-rd-action="make-remove"]');p.draw(group('Scene',''));assert.equal(p.at(),'h3');
});
test('a control that stays keeps its focus, an Undo in a row goes back to its reset, and typing is never disturbed',()=>{
 const over=(undo,busy='')=>group('Start over',`<div class="cz-row">${act('preferences-reset-appearance','','',busy)}${undo?act('preferences-undo-appearance','','',busy):''}</div><div class="cz-row">${act('layout-reset')}</div>`);
 let p=panelPage(over(false));p.press('[data-rd-action="preferences-reset-appearance"]');p.draw(over(false,' disabled'));assert.equal(p.at(),'','nothing can have it while the save is under way');p.draw(over(true));assert.equal(p.at(),'preferences-reset-appearance','a reset that stays keeps it');
 p.press('[data-rd-action="preferences-undo-appearance"]');p.draw(over(true,' disabled'));p.draw(over(false));assert.equal(p.at(),'preferences-reset-appearance');
 // an Undo with more behind it stays where it is
 p=panelPage(over(true));p.press('[data-rd-action="preferences-undo-appearance"]');p.draw(over(true));assert.equal(p.at(),'preferences-undo-appearance');
 // the student went on: into a field, or to another control
 const row=on=>group('Banner',(on?act('art-remove','theme','banner'):act('art-undo','theme'))+act('make-get-more'));
 p=panelPage(row(true));p.press('[data-rd-action="art-remove"]');p.document.querySelector('#typing').focus();p.draw(row(false));assert.equal(p.at(),'typing');
 // a press that never had focus (the studio presses for its own slab) moves nothing
 p=panelPage(row(true));p.document.querySelector('#typing').focus();p.keep.press(p.document.querySelector('[data-rd-action="art-remove"]'));p.document.activeElement=p.document.body;p.draw(row(false));assert.equal(p.at(),'');
 // a render's own search for "the same action" may find another course's or slot's button: that is not the student's choice
 p=panelPage(row(true));p.press('[data-rd-action="art-remove"]');p.keep.hold();p.document.querySelector('.t-acc-panel-inner').innerHTML=group('Banner',act('art-remove','theme','card')+act('art-undo','theme'));p.document.querySelector('[data-kind="card"]').focus();p.keep.settle();assert.equal(p.at(),'art-undo theme');
});

// Look's Adjust centres the banner's place. With a picture chosen, a colour's unseen name hangs below the panel's frame, and a frame that
// only hides what is over can still be scrolled by a script: the head with Done went out of the top.
test('the panel itself cannot be scrolled, only what is in it',()=>{
 const css=source('settings-dock.css').replace(/\/\*[\s\S]*?\*\//g,''),frame=/\.rd \.rd-appearance\.ch-settings-dock\s*\{([^}]*)\}/.exec(css)[1];
 assert.deepEqual([...frame.matchAll(/overflow\s*:\s*([\w-]+)/g)].map(m=>m[1]),['hidden','clip']);
 assert.match(/\.rd \.ch-settings-dock > \.t-acc-panel\s*\{([^}]*)\}/.exec(css)[1],/overflow\s*:\s*auto/);
});
