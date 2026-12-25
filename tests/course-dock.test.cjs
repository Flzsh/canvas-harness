'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {fixture}=require('./dashboard-heading-fixture.cjs');
function setup({motion='gentle',reduced=false,narrow=false,motionEnabled=true,arrangeEnabled=true,dockSize='medium',resizeObserver=null,arranger=null}={}){
 const frames=new Map(),listeners=new Map(),media=new Map();let seq=0,reads=0,widthReads=0;
 const f=fixture({assignments:[{id:'1',course_id:'10',name:'Late lab',due_at:'2026-10-16T10:00:00Z'},{id:'2',course_id:'20',name:'Next reading',due_at:'2026-10-18T10:00:00Z'},{id:'3',course_id:'30',name:'Hidden',due_at:'2026-10-16T10:00:00Z'}],setup({env,store,snapshot}){
  env.ReserveWorkspaceArrange={...require('../extension/workspace-arrange.js'),controls:()=>''};
  vm.runInContext(fs.readFileSync(require.resolve('../extension/dashboard.js'),'utf8'),env,{filename:'dashboard.js'});
  env.ReserveCustomization={defaults:{courseNavigation:'sidebar',dockSize:'medium'}};env.ReserveFeatures={enabled:id=>(id!=='motion'||motionEnabled)&&(id!=='arrange'||arrangeEnabled)};env.ReserveMotion={create:()=>({syncTabs(){},cancel(){},reveal(){},destroy(){}})};
  env.requestAnimationFrame=fn=>{const id=++seq;frames.set(id,fn);return id;};env.cancelAnimationFrame=id=>frames.delete(id);
  env.addEventListener=(name,fn)=>listeners.set(name,fn);env.removeEventListener=(name,fn)=>{if(listeners.get(name)===fn)listeners.delete(name);};
  env.matchMedia=q=>{if(!media.has(q))media.set(q,{matches:/reduced-motion/.test(q)?reduced:narrow,events:new Map(),addEventListener(name,fn){this.events.set(name,fn);},removeEventListener(name){this.events.delete(name);}});return media.get(q);};
  if(resizeObserver)env.ResizeObserver=resizeObserver;if(arranger){env.ReserveWorkspaceArrange.createController=arranger;env.ReserveWorkspaceGestures={create(){}};}
  env.innerWidth=narrow?390:1400;store.update(data=>{Object.assign(data.settings,{courseNavigation:'dock',dockSize,motion,courseOrder:['20','30','10','40'],hiddenCourses:['30']});});
  snapshot.courses=[{id:'10',name:'Chemistry studio'},{id:'20',name:'History seminar'},{id:'30',name:'Hidden course'},{id:'40',name:'Ethics seminar'}];
  env.ReserveCourseArt.mini=(course,{place})=>`<svg class="rd-mini" data-place="${place}" data-course="${course.id}"></svg>`;
 }});
 const flush=()=>{const work=[...frames.values()];frames.clear();for(const fn of work)fn();};flush();f.tick(0);
 const dock=()=>f.container.querySelector('.rd-dock'),items=()=>Array.from(dock().querySelectorAll('.rd-dock-it'));
 for(const [i,it] of items().entries()){Object.defineProperty(it,'offsetWidth',{get(){reads++;widthReads++;return 54;}});it.getBoundingClientRect=()=>{reads++;return {left:100+i*62,width:54,right:154+i*62};};}
 const event=(name,extra={})=>dock().events.get(name)?.({pointerType:'mouse',clientX:127,target:items()[0],...extra});
 const key=(it,key,extra={})=>{const ev={target:it,key,preventDefault(){this.prevented=true;},...extra};f.events.get('keydown')(ev);return ev;};
 return {f,frames,flush,dock,items,event,key,listeners,media,get reads(){return reads;},get widthReads(){return widthReads;},get requestedFrames(){return seq;}};
}
test('dock renders ordered visible courses with the same counts/tones, full names, short labels and selected dot',t=>{
 const s=setup();t.after(()=>s.f.dashboard.destroy());assert.equal(s.f.container.dataset.courseNavigation,'dock');assert.equal(s.dock().tagName,'NAV');assert.equal(s.dock().getAttribute('aria-label'),'Courses');assert.equal(s.f.container.querySelector('.rd-course-rail'),null);
 assert.deepEqual(s.items().map(it=>it.dataset.id),['all','20','10','40']);assert.match(s.dock().getAttribute('style'),/--rd-dock-n:4/);const row=s.dock().querySelector(':scope > .rd-dock-row');assert.deepEqual(Array.from(s.dock().children,el=>el.className),['rd-dock-ink','rd-dock-more','rd-dock-row','rd-dock-more'],'the courses scroll in a row of their own between the two arrows (bar456)');assert.equal(row.children[1].className,'rd-dock-sep');for(const more of s.dock().querySelectorAll('.rd-dock-more'))assert.equal(more.hidden,true,'all courses fit: no arrow');
 const [all,history,chemistry,ethics]=s.items();assert.equal(all.querySelector('.rd-dock-seal').textContent,'2');assert.equal(all.querySelector('.rd-dock-seal').dataset.tone,'danger');assert.equal(history.querySelector('.rd-dock-seal').dataset.tone,'neutral');assert.equal(chemistry.querySelector('.rd-dock-seal').dataset.tone,'danger');assert.equal(ethics.querySelector('.rd-dock-seal'),null);
 assert.match(chemistry.getAttribute('aria-label'),/Chemistry studio, 1 open, 1 overdue/);assert.equal(chemistry.querySelector('.rd-dock-name').textContent,'Chemistry studio');assert.equal(chemistry.querySelector('.rd-mini').dataset.place,'dock');assert.equal(chemistry.classList.contains('on'),true);assert.equal(s.items().filter(it=>it.tabIndex===0).length,1);
});
test('dock uses shared course selection and switches all three placements without duplicating navigation',async t=>{
 const s=setup();t.after(()=>s.f.dashboard.destroy());const history=s.items()[1];s.f.click('course',{id:'20'});s.flush();assert.equal(s.f.dashboard.getState().courseId,'20');assert.equal(s.items()[1],history);assert.equal(history.getAttribute('aria-pressed'),'true');assert.equal(history.classList.contains('on'),true);
 for(const navigation of ['sidebar','topbar','dock']){await s.f.store.update(data=>{data.settings.courseNavigation=navigation;});s.flush();assert.equal(s.f.container.dataset.courseNavigation,navigation);assert.equal(s.f.container.querySelectorAll('.rd-course-rail,.rd-dock').length,1);assert.equal(!!s.dock(),navigation==='dock');assert.equal(s.f.dashboard.getState().courseId,'20');}
});
test('dock roves focus with arrows/Home/End; Enter and Space select; modified keys stay native',t=>{
 const s=setup();t.after(()=>s.f.dashboard.destroy());let [all,history,chemistry,ethics]=s.items();chemistry.focus();assert.ok(s.key(chemistry,'ArrowRight').prevented);assert.equal(s.f.document.activeElement,ethics);assert.equal(s.f.dashboard.getState().courseId,'10');assert.equal(s.items().filter(it=>it.tabIndex===0).length,1);
 s.key(ethics,'ArrowRight');assert.equal(s.f.document.activeElement,all);s.key(all,'End');assert.equal(s.f.document.activeElement,ethics);s.key(ethics,'Home');assert.equal(s.f.document.activeElement,all);s.key(all,'ArrowLeft');assert.equal(s.f.document.activeElement,ethics);
 s.key(ethics,'Enter');assert.equal(s.f.dashboard.getState().courseId,'40');s.key(history,' ');assert.equal(s.f.dashboard.getState().courseId,'20');assert.equal(s.key(history,'ArrowRight',{altKey:true}).prevented,undefined);
});
test('dock keyboard navigation follows the composed target through the extension shadow host',t=>{
 const s=setup();t.after(()=>s.f.dashboard.destroy());const chemistry=s.items()[2];s.key(chemistry,'End',{target:s.f.container,composedPath:()=>[chemistry,s.dock(),s.f.container]});assert.equal(s.f.document.activeElement,s.items()[3]);
});
test('pointer moves across the shelf and its edges never write styles, measure tiles or schedule frames',t=>{
 for(const options of [{},{reduced:true},{motion:'still'},{motion:'off'},{motionEnabled:false},{narrow:true}])for(const pointerType of ['mouse','touch','pen']){
  const s=setup(options);t.after(()=>s.f.dashboard.destroy());const writes=[],requested=s.requestedFrames;for(const el of [...s.items(),s.dock().querySelector('.rd-dock-sep'),s.dock()])el.style=new Proxy(el.style,{set(style,key,value){writes.push([el,key]);style[key]=value;return true;}});
  s.event('pointerenter',{pointerType});for(const clientX of [-1,0,100,127,189,480,1401])s.event('pointermove',{pointerType,clientX});s.event('pointerleave',{pointerType});assert.equal(s.requestedFrames,requested);assert.equal(s.frames.size,0);s.flush();assert.deepEqual(writes,[]);assert.equal(s.reads,0);assert.ok(s.items().every(it=>!it.style.transform));assert.ok(!s.dock().style.paddingInline);
 }
});
test('ordinary data refresh preserves the dock without tile measurements, transforms or padding',async t=>{
 const s=setup();t.after(()=>s.f.dashboard.destroy());s.event('pointerenter');s.event('pointermove');s.flush();const reads=s.reads,dock=s.dock(),it=s.items()[0],transform=it.style.transform,padding=dock.style.paddingInline;s.f.dashboard.updateSnapshot(s.f.snapshot);s.flush();assert.equal(s.dock(),dock);assert.equal(s.items()[0],it);assert.equal(s.reads,reads);assert.equal(it.style.transform,transform);assert.equal(dock.style.paddingInline,padding);
});
test('course dock placement stays over the dashboard without changing the toolbox width token',t=>{
 const s=setup();t.after(()=>s.f.dashboard.destroy());assert.equal(s.f.container.style.getPropertyValue('--rd-dock-width'),'');s.f.container.style.setProperty('--rd-dock-width','420px');s.listeners.get('resize')();assert.equal(s.f.container.style.getPropertyValue('--rd-dock-width'),'420px');assert.equal(s.dock().style.getPropertyValue('--rd-dock-center'),'240px');assert.equal(s.dock().style.getPropertyValue('--rd-dock-available'),'480px');
});
test('the same dock handles many courses and the empty course list with a single reachable All courses button',t=>{
 const s=setup();t.after(()=>s.f.dashboard.destroy());s.f.dashboard.updateSnapshot({...s.f.snapshot,courses:Array.from({length:60},(_,i)=>({id:String(i+100),name:'Course '+i}))});s.flush();assert.equal(s.items().length,61);assert.match(s.dock().getAttribute('style'),/--rd-dock-n:61/);assert.equal(s.items().filter(it=>it.tabIndex===0).length,1);
 s.f.dashboard.updateSnapshot({...s.f.snapshot,courses:[]});s.flush();assert.deepEqual(s.items().map(it=>it.dataset.id),['all']);assert.equal(s.items()[0].tabIndex,0);assert.equal(s.items()[0].querySelector('.rd-dock-seal'),null);assert.equal(s.items()[0].getAttribute('aria-label'),'All courses, 0 open');
});
test('dock size changes reach the dashboard token selector without replacing the dock or selected course',async t=>{
 const s=setup();t.after(()=>s.f.dashboard.destroy());const dock=s.dock(),it=s.items()[2];assert.equal(s.f.container.dataset.dockSize,'medium');for(const dockSize of ['small','medium','large']){await s.f.store.update(data=>{data.settings.dockSize=dockSize;});s.flush();assert.equal(s.f.container.dataset.dockSize,dockSize);assert.equal(s.dock(),dock);assert.equal(s.items()[2],it);assert.equal(s.f.dashboard.getState().courseId,'10');assert.equal(s.frames.size,0);}
});
test('the dock size radio change saves immediately and respects the Arrange feature gate',async t=>{
 for(const arrangeEnabled of [true,false]){const s=setup({arrangeEnabled});t.after(()=>s.f.dashboard.destroy());for(const value of ['small','large','medium']){s.f.container.events.get('change')({target:{dataset:{rdField:'setting',setting:'dockSize'},type:'radio',value}});for(let i=0;i<8;i++)await Promise.resolve();s.flush();assert.equal(s.f.store.get().settings.dockSize,arrangeEnabled?value:'medium');assert.equal(s.f.container.dataset.dockSize,arrangeEnabled?value:'medium');}}
});
test('layout presets and Reset layout choices restore medium dock size',async t=>{
 const s=setup({dockSize:'large'});t.after(()=>s.f.dashboard.destroy());const model=require('../extension/customization-model.js'),arrange=require('../extension/workspace-arrange.js');Object.assign(s.f.env.ReserveCustomization,model);Object.assign(s.f.env.ReserveWorkspaceArrange,{snapshot:arrange.snapshot,resetCore:arrange.resetCore});for(const action of ['layout-preset','layout-reset']){await s.f.store.update(data=>{data.settings.dockSize='large';});s.flush();const button=s.f.document.createElement('button');Object.assign(button.dataset,{rdAction:action,value:'studio'});s.f.container.events.get('click')({target:button,detail:0,preventDefault(){}});for(let i=0;i<8;i++)await Promise.resolve();s.flush();assert.equal(s.f.store.get().settings.dockSize,'medium');}
});
test('a layout tile and Reset layout can be undone, one press after the other: every choice they wrote, not one made since',async t=>{
 let arranger;const s=setup({dockSize:'large',arranger:options=>{arranger=options;return new Proxy({},{get:()=>()=>false});}});t.after(()=>s.f.dashboard.destroy());const model=require('../extension/customization-model.js'),arrange=require('../extension/workspace-arrange.js');Object.assign(s.f.env.ReserveCustomization,model);Object.assign(s.f.env.ReserveWorkspaceArrange,{...arrange,createController:s.f.env.ReserveWorkspaceArrange.createController});
 const mine={courseNavigation:'dock',dockSize:'large',deskOrder:'work-first',workspaceOrder:['work','reader','context'],surfaceStyle:'contrast',courseCardStyle:'minimal',bannerSize:'large',showCourseIcons:false,showBookmarks:false,showDeadlinePreview:false,sceneTheme:'train',makeYourOwn:{theme:null,pet:null,installed:{},adjustments:{'builtin:scene:train':{parts:{frames:true}}}}};
 await s.f.store.update(data=>{Object.assign(data.settings,structuredClone(mine));});s.flush();
 const press=async(action,value)=>{const button=s.f.document.createElement('button');Object.assign(button.dataset,{rdAction:action,value});s.f.container.events.get('click')({target:button,detail:0,preventDefault(){},stopPropagation(){}});for(let i=0;i<12;i++)await Promise.resolve();s.flush();};
 const keys=['courseNavigation','dockSize','deskOrder','surfaceStyle','courseCardStyle','bannerSize','showCourseIcons','showDeadlinePreview','showBookmarks','showCourseInformation','showCourseStrip'],now=()=>{const x=s.f.store.get().settings;return JSON.parse(JSON.stringify({...Object.fromEntries(keys.map(key=>[key,x[key]])),order:arrange.snapshot(x).order,parts:x.makeYourOwn.adjustments['builtin:scene:train'].parts,step:x.workspaceUndo??null}));};
 const before=now();await press('layout-undo');assert.deepEqual(now(),before,'nothing pressed: nothing to undo');
 // looking at one after the other, then back, a press at a time
 await press('layout-preset','focus');const focus=now();assert.equal(focus.bannerSize,'compact');assert.notDeepEqual(focus,before);
 await press('layout-reset');assert.equal(now().surfaceStyle,'paper');
 await press('layout-undo');assert.deepEqual(now(),focus);await press('layout-undo');assert.deepEqual(now(),before);await press('layout-undo');assert.deepEqual(now(),before);
 // Home's own Undo move, right after the press: the whole of it too
 await press('layout-reset');await arranger.onChange({type:'undo'});assert.deepEqual(now(),before);
 // what was chosen since stays as the student put it
 await press('layout-reset');await s.f.store.update(data=>{data.settings.bannerSize='compact';data.settings.showBookmarks=false;});s.flush();await press('layout-undo');
 assert.deepEqual(now(),{...before,bannerSize:'compact',showBookmarks:false});
});
test('layout switches and destruction remove dock listeners without installing bounce listeners',async t=>{
 const s=setup();t.after(()=>s.f.dashboard.destroy());const dock=s.dock();assert.equal(dock.events.has('animationend'),false);await s.f.store.update(data=>{data.settings.courseNavigation='sidebar';});s.flush();assert.equal(s.dock(),null);assert.equal(dock.events.size,0);assert.equal(s.listeners.has('resize'),false);s.f.dashboard.destroy();assert.equal(s.frames.size,0);
});
test('course clicks only rove focus and never bounce or force tile width reads, including on phones',t=>{
 for(const options of [{},{reduced:true},{motion:'still'},{motion:'off'},{motionEnabled:false},{narrow:true}]){const s=setup(options);t.after(()=>s.f.dashboard.destroy());const it=s.items()[1];s.event('click',{target:it});assert.equal(it.tabIndex,0);assert.equal(s.items().filter(item=>item.tabIndex===0).length,1);assert.equal(s.reads,0);assert.ok(s.items().every(item=>!item.classList.contains('go')));s.f.click('course',{id:'20'});assert.equal(s.items()[1],it);assert.equal(it.getAttribute('aria-pressed'),'true');assert.equal(s.widthReads,0);assert.ok(s.items().every(item=>!item.classList.contains('go')));}
});
test('draft stays outside both shipped archives',()=>{const build=fs.readFileSync(require.resolve('../scripts/build.cjs'),'utf8');assert.doesNotMatch(build,/DOCK-DRAFT/);assert.equal(fs.existsSync(require('node:path').join(__dirname,'../extension/DOCK-DRAFT.html')),false);});

// Beside a scene the Canvas menu drawer narrows the content column (.rd-shell) and not the dashboard, so the dock
// watches the column too and stays centred over it, as it did when the drawer pushed the whole page. A width change of the
// dashboard itself is handled exactly as before.
test('the dock stays centred over the content when only the content column narrows',t=>{
 const observers=[];class RO{constructor(fn){this.fn=fn;this.els=[];observers.push(this);}observe(el){this.els.push(el);}unobserve(){}disconnect(){this.els=[];}}
 const s=setup({resizeObserver:RO});t.after(()=>s.f.dashboard.destroy());
 const shell=s.f.container.querySelector('.rd-shell'),o=observers.findLast(x=>x.els.length===2&&x.els[0]===s.f.container);
 assert.ok(o,'the dock watches the dashboard, as before');assert.equal(o.els[1],shell,'and its content column');
 let rect={left:24,right:1376,width:1352,top:100,bottom:900};shell.getBoundingClientRect=()=>rect;
 o.fn([{target:s.f.container,contentRect:{width:1352}},{target:shell,contentRect:{width:1352}}]);s.flush();
 assert.equal(s.dock().style.getPropertyValue('--rd-dock-center'),'700px');
 rect={left:159,right:1376,width:1217,top:100,bottom:900};o.fn([{target:shell,contentRect:{width:1217}}]);s.flush();
 assert.equal(s.dock().style.getPropertyValue('--rd-dock-center'),'767.5px','re-centred over the narrowed column');
 assert.equal(s.dock().style.getPropertyValue('--rd-dock-available'),'1217px');
 const writes=s.dock().style.getPropertyValue('--rd-dock-center');o.fn([{target:shell,contentRect:{width:1217}}]);s.flush();
 assert.equal(s.dock().style.getPropertyValue('--rd-dock-center'),writes,'an unchanged width does nothing');
});

// Two sides of Split that trade places move the tab's own Home without changing its width.
test('the dock follows a page that moves and keeps its width',t=>{
 const s=setup();t.after(()=>s.f.dashboard.destroy());const shell=s.f.container.querySelector('.rd-shell'),css=name=>s.dock().style.getPropertyValue(name);
 let rect={left:0,right:690,width:690,top:0,bottom:900};shell.getBoundingClientRect=()=>rect;assert.equal(typeof s.listeners.get('chd-desk-room'),'function');s.listeners.get('chd-desk-room')();s.flush();assert.equal(css('--rd-dock-center'),'345px');
 rect={left:710,right:1400,width:690,top:0,bottom:900};s.listeners.get('chd-desk-room')();s.flush();assert.equal(css('--rd-dock-center'),'1055px');
});

// The place is written on the dock and its card, not on .rd (every element inherited it and each change restyled the page).
test('a render keeps the dock\'s place, the card takes it, and nothing of it is written on the page\'s root',async t=>{
 const s=setup();t.after(()=>s.f.dashboard.destroy());const shell=s.f.container.querySelector('.rd-shell');shell.getBoundingClientRect=()=>({left:100,right:1300,width:1200,top:0,bottom:900});
 s.listeners.get('resize')();s.flush();const at=name=>s.dock().style.getPropertyValue(name);assert.equal(at('--rd-dock-center'),'700px');
 const before=['--rd-dock-center','--rd-dock-available','--rd-dock-shift','--rd-dock-tt'].map(at);assert.ok(before.every(Boolean),String(before));
 await s.f.store.update(data=>{data.settings.dockLively=false;});s.flush();s.f.tick(0);
 assert.deepEqual(['--rd-dock-center','--rd-dock-available','--rd-dock-shift','--rd-dock-tt'].map(at),before,'a render leaves the place as it is');
 s.event('contextmenu',{preventDefault(){}});s.flush();s.f.tick(0);const card=s.f.container.querySelector('.rd-dock-menu');assert.ok(card,'the dock\'s card is open');
 assert.equal(card.style.getPropertyValue('--rd-dock-center'),'700px');assert.equal(card.style.getPropertyValue('--rd-dock-available'),before[1]);
 for(const name of ['center','available','shift','cw','tt','vis'])assert.equal(s.f.container.style.getPropertyValue('--rd-dock-'+name),'',name+' is not on .rd');
});

// Show grades on the dock (the grades were asked for there, where they did not show). Each course's grade is drawn in
// its own button, under its drawing, with the course list's mark; the course list's link to the course's Canvas grades lies
// over it from just before the button (a link cannot sit in a button). Nothing of a grade while grades are hidden, "All
// courses" has none, and switching grades on or off changes attributes only: every course button stays the same node.
test('dock shows each course grade in both looks only while Show grades is on, without replacing a course button',async t=>{
 for(const dockStyle of ['tiles','cards']){
  const s=setup();t.after(()=>s.f.dashboard.destroy());
  await s.f.store.update(data=>{data.settings.dockStyle=dockStyle;});s.flush();
  s.f.dashboard.updateSnapshot({...s.f.snapshot,courses:s.f.snapshot.courses.map(c=>c.id==='40'?c:{...c,enrollments:[{type:'student',computed_current_score:c.id==='10'?84:96.666}]})});s.flush();
  const dock=s.dock(),row=dock.querySelector('.rd-dock-row'),buttons=s.items(),count=row.children.length,links=()=>Array.from(dock.querySelectorAll('a.rd-dock-grade'));
  assert.equal(dock.getAttribute('data-look'),dockStyle);
  const off=()=>{
   assert.equal(dock.getAttribute('data-grades'),null);assert.equal(s.f.container.dataset.showGrades,'false');assert.equal(dock.querySelectorAll('.rd-dock-gm,.rd-grade').length,0,dockStyle);
   assert.equal(links().length,3);assert.ok(links().every(a=>a.hidden&&!a.hasAttribute('href')&&!a.hasAttribute('title')&&!a.hasAttribute('aria-label')));
   assert.doesNotMatch(dock.textContent,/%|—/);
   for(const el of dock.querySelectorAll('*'))for(const {name,value} of el.attributes)if(name!=='style')assert.doesNotMatch(value,/\d%|grades?:? [\d—]/,name);
  };
  off();
  await s.f.store.update(data=>{data.settings.showGrades=true;});s.flush();
  assert.ok(s.items().every((it,i)=>it===buttons[i]),'no course button was replaced');assert.equal(row.children.length,count,'the links were already there');
  assert.equal(dock.getAttribute('data-grades'),'true');assert.equal(s.f.container.dataset.showGrades,'true','the end of the page keeps room for the taller dock');
  const kids=Array.from(row.children),before=it=>kids[kids.indexOf(it)-1],[all,...courses]=s.items();
  assert.equal(all.querySelector('.rd-dock-gm'),null);assert.equal(kids.indexOf(all),0,'nothing before All courses');assert.equal(kids[1].className,'rd-dock-sep');assert.doesNotMatch(all.getAttribute('aria-label'),/grade/);
  for(const [it,id,score,mark] of [[courses[0],'20','96.67%',true],[courses[1],'10','84%',true],[courses[2],'40','—',false]]){
   assert.equal(it.dataset.id,id);
   const gm=it.querySelector(dockStyle==='cards'?'.rd-dock-card > .rd-dock-gm':'.rd-dock-gm');assert.ok(gm,dockStyle+' '+id);assert.equal(gm.getAttribute('aria-hidden'),'true');
   assert.equal(gm.querySelector('.rd-grade-n').textContent,score);assert.equal(!!gm.querySelector('svg.rd-grade-mark'),mark);
   const a=before(it);assert.equal(a.nodeName,'A');assert.equal(a.className,'rd-grade rd-dock-grade');assert.equal(a.hidden,false);assert.equal(a.getAttribute('data-rd-key'),'dock-grade-'+id);
   assert.equal(a.getAttribute('href'),`https://school.instructure.com/courses/${id}/grades`);assert.equal(a.getAttribute('title'),'Overall grade');assert.ok(a.getAttribute('aria-label').endsWith(' grades: '+score));
   assert.equal(a.getAttribute('tabindex'),'-1','the dock stays one stop for Tab; its buttons say the grade');
   if(mark)assert.ok(it.getAttribute('aria-label').endsWith(', grade '+score));else assert.doesNotMatch(it.getAttribute('aria-label'),/grade/);
  }
  // a press on a grade opens the link; it never grabs the shelf (the same press on the bare shelf does)
  const press=target=>{const ev={button:0,target,clientX:200,clientY:250,pointerId:1,preventDefault(){this.prevented=true;}};dock.events.get('pointerdown')(ev);const grabbed=dock.dataset.dragging;dock.events.get('pointerup')?.(ev);return [ev.prevented===true,grabbed];};
  assert.deepEqual(press(before(courses[1])),[false,undefined]);assert.deepEqual(press(dock.querySelector('.rd-dock-ink')),[true,'true'],'the test press does grab the bare shelf');
  await s.f.store.update(data=>{data.settings.showGrades=false;});s.flush();
  assert.ok(s.items().every((it,i)=>it===buttons[i]),'no course button was replaced');assert.equal(row.children.length,count);
  off();
 }
});
test('courses that cannot all show scroll in their row between arrows that count them; arrow, wheel and keys move it',async t=>{
 const s=setup();t.after(()=>s.f.dashboard.destroy());const {dockFit}=require('../extension/dashboard.js').helpers;
 const many={...s.f.snapshot,courses:Array.from({length:60},(_,i)=>({id:String(i+100),name:'Course '+i}))};s.f.dashboard.updateSnapshot(many);s.flush();
 const dock=s.dock(),row=dock.querySelector(':scope > .rd-dock-row'),[start,end]=dock.querySelectorAll(':scope > .rd-dock-more'),css=k=>dock.style.getPropertyValue(k);
 const room=parseFloat(css('--rd-dock-available')),fit=dockFit({room:Math.min(1400-28,room),n:61,look:'tiles',size:54});
 assert.equal(fit.over,true,'the fixture room cannot hold 61 icons');assert.equal(dock.getAttribute('data-over'),'true');
 assert.equal(css('--rd-dock-vis'),fit.vis+'px');assert.equal(css('--rd-dock-tt'),fit.size+'px');
 const say=()=>[start.hidden,start.getAttribute('aria-label'),start.querySelector('.rd-dock-more-n').textContent,end.hidden,end.getAttribute('aria-label'),end.querySelector('.rd-dock-more-n').textContent];
 row.scrollLeft=0;row.events.get('scrollend')();s.flush();
 assert.deepEqual(say(),[true,'0 more courses to the left','',false,`${61-fit.k} more courses to the right`,String(61-fit.k)]);
 // a course wholly out of view is clipped away, so nothing of it (a seal, a frame) peeks in at an edge
 const outAt=()=>s.items().map((el,i)=>el.hasAttribute('data-out')?i:-1).filter(i=>i>=0);
 assert.deepEqual(outAt(),Array.from({length:61-fit.k},(_,i)=>i+fit.k));
 // the row was scrolled (a swipe): the counts follow, once a frame
 row.scrollLeft=3*fit.pitch;row.events.get('scroll')();assert.equal(start.hidden,true,'not before the frame');s.flush();
 assert.deepEqual(say(),[false,'3 more courses to the left','3',false,`${58-fit.k} more courses to the right`,String(58-fit.k)]);
 assert.deepEqual(outAt(),[0,1,2,...Array.from({length:58-fit.k},(_,i)=>i+3+fit.k)]);
 assert.equal(dock.querySelector('.rd-dock-sep').hasAttribute('data-out'),true,'the separator goes with All courses');
 // a render draws them as they are: nothing to change, nothing replaced
 // (the view draws the clipped courses too, from dockState.out: a render neither strips them nor puts them back)
 const first=s.items()[0];let stripped=0;const strip=first.removeAttribute.bind(first);first.removeAttribute=name=>{if(name==='data-out')stripped++;return strip(name);};
 s.f.dashboard.updateSnapshot({...many,courses:[...many.courses]});s.flush();assert.equal(s.dock(),dock);assert.equal(stripped,0,'data-out is drawn by the view');assert.equal(dock.querySelectorAll('.rd-dock-more')[0],start);assert.deepEqual(say()[0],false);assert.equal(start.querySelector('.rd-dock-more-n').textContent,'3');
 assert.deepEqual(outAt(),[0,1,2,...Array.from({length:58-fit.k},(_,i)=>i+3+fit.k)]);assert.equal(dock.querySelector('.rd-dock-sep').hasAttribute('data-out'),true);
 // an arrow moves a page of whole courses (one stays in view); the wheel one course a notch, not the page
 dock.events.get('click')({target:end.querySelector('.rd-dock-more-art')});assert.equal(row.scrollLeft,(3+fit.k-1)*fit.pitch);
 const wheel={deltaX:0,deltaY:120,deltaMode:0,target:dock,preventDefault(){this.prevented=true;}};dock.events.get('wheel')(wheel);assert.equal(wheel.prevented,true);assert.equal(row.scrollLeft,(3+fit.k)*fit.pitch);
 dock.events.get('click')({target:start});assert.equal(row.scrollLeft,(3+fit.k-(fit.k-1))*fit.pitch);
 // the keyboard: End brings the last course in view whole; Home the first
 row.events.get('scrollend')();const last=s.items().at(-1);s.key(s.items()[0],'End',{target:s.f.container,composedPath:()=>[s.items()[0],dock,s.f.container]});assert.equal(s.f.document.activeElement,last);assert.equal(row.scrollLeft,(61-fit.k)*fit.pitch);
 row.events.get('scrollend')();s.key(last,'Home',{target:s.f.container,composedPath:()=>[last,dock,s.f.container]});assert.equal(row.scrollLeft,0);
 // a few courses fit again: no arrows, and the wheel scrolls the page
 s.f.dashboard.updateSnapshot({...s.f.snapshot,courses:s.f.snapshot.courses.slice(0,2)});s.flush();
 assert.equal(dock.hasAttribute('data-over'),false);assert.deepEqual([start.hidden,end.hidden],[true,true]);assert.deepEqual(outAt(),[]);
 const page={deltaX:0,deltaY:120,deltaMode:0,target:dock,preventDefault(){this.prevented=true;}};dock.events.get('wheel')(page);assert.equal(page.prevented,undefined);
 await s.f.store.update(data=>{data.settings.courseNavigation='sidebar';});s.flush();assert.equal(row.events.size,0,'the row lets go of its listeners');assert.equal(dock.events.size,0);
});
test('a shown course moves past the next shown one: a hidden course between the two never takes the step',async t=>{
 const s=setup();t.after(()=>s.f.dashboard.destroy());
 const shown=()=>s.items().map(it=>it.dataset.id).slice(1),order=()=>s.f.store.get().settings.courseOrder;
 const move=async(action,id)=>{const target={dataset:{rdAction:action,id},disabled:false,closest(sel){return /data-rd-action/.test(sel)?this:null;},matches(){return false;},getAttribute(){return null;},hasAttribute(){return false;},focus(){},contains(){return false;}};s.f.container.events.get('click')({detail:1,target,composedPath:()=>[target],preventDefault(){}});for(let i=0;i<8;i++)await Promise.resolve();s.flush();};
 assert.deepEqual(shown(),['20','10','40']);
 await move('course-up','10');assert.deepEqual(order(),['10','20','30','40']);assert.deepEqual(shown(),['10','20','40'],'past the shown course, not into the hidden one’s place');
 await move('course-up','10');assert.deepEqual(order(),['10','20','30','40'],'first of the shown: nowhere to go');
 await move('course-down','10');assert.deepEqual(shown(),['20','10','40']);
 await move('course-down','10');assert.deepEqual(order(),['20','30','40','10']);assert.deepEqual(shown(),['20','40','10']);
 await move('course-down','10');assert.deepEqual(order(),['20','30','40','10'],'last of the shown: nowhere to go');
 // (a hidden course keeps moving one place at a time, as it always did)
 await move('course-down','30');assert.deepEqual(order(),['20','40','30','10']);
});
