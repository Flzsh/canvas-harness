// "Make it yours" in the studio: the rules that came of three faults (the course choice did not show the full course
// list, a press on the name or the bedtime went straight to the old settings, and a pointer pointed at nothing clear). How near the
// canvas goes to what a press changed; that a name on a card is never cut; and that what is written (a name, a time, a
// colour) is written on the bench itself. (That the canvas really goes to the piece that changed, and that typed keys
// reach the settings, is checked on the real page.)
const test=require('node:test'),assert=require('node:assert/strict');
const Kit=require('../extension/studio-kit.js'),Bench=require('../extension/studio-bench.js'),Layout=require('../extension/first-run-layout.js');

const VW=1707,VH=900;
// (what of the page the canvas shows at a look: a window of the page about the look's middle, kept inside the page)
const windowOf=(to,vw=VW,vh=VH)=>{const w=vw/to.z,h=vh/to.z,x=Math.max(0,Math.min(vw-w,to.cx-w/2)),y=Math.max(0,Math.min(vh-h,to.cy-h/2));return [x,y,x+w,y+h];};
const inside=(box,win)=>box[0]>=win[0]-.01&&box[1]>=win[1]-.01&&box[2]<=win[2]+.01&&box[3]<=win[3]+.01;

test('the close look shows the whole of what changed, wherever on the page it is',()=>{
 // a course's card at the far end of a bar along the bottom, one in its middle, a row of a list down the side, a pony
 for(const box of [[1420,810,1556,872],[700,810,836,872],[12,300,232,356],[900,520,972,584],[8,8,60,40],[1650,860,1700,896]]){
  const to=Layout.lookAt(VW,VH,box);assert.ok(to,String(box));
  assert.ok(to.z>=1.25,`${box}: gone close to (${to.z})`);
  assert.ok(inside(box,windowOf(to)),`${box}: whole in view at ${to.z.toFixed(2)}`);
  // (with air round it: never edge to edge)
  assert.ok((box[2]-box[0])*to.z<=VW*.76+.01&&(box[3]-box[1])*to.z<=VH*.76+.01,`${box}: air round it`);
 }
});

test('a small thing is gone closer to than a large one, never closer than 4.5 times; a card about 2.5',()=>{
 const z=(w,h)=>Layout.lookAt(VW,VH,[400,300,400+w,300+h]).z;
 assert.ok(z(64,64)>z(136,62)&&z(136,62)>z(600,90));
 assert.ok(z(20,20)<=4.5+1e-9&&z(64,64)>=3.4);
 assert.ok(z(136,62)>=2.3&&z(136,62)<=2.7,String(z(136,62)));
});

test('what is as wide as the page is not gone close to: the page is seen as it is',()=>{
 // (a banner across the page, a bar of nine cards, the whole of a tall list)
 for(const box of [[0,60,1707,300],[230,800,1480,880],[0,80,240,880]]){const to=Layout.lookAt(VW,VH,box);assert.ok(to&&to.z<1.25,`${box}: ${to?.z}`);}
});

test('nothing of it in view: no look at all',()=>{
 assert.equal(Layout.lookAt(VW,VH,[-200,300,-20,400]),null);
 assert.equal(Layout.lookAt(VW,VH,[300,950,500,1100]),null);
 assert.equal(Layout.lookAt(VW,VH,null),null);
 // (a part half out of view: what of it is in view is what is looked at)
 const to=Layout.lookAt(VW,VH,[1600,400,1900,500]);assert.ok(to&&to.cx<=VW&&to.cx>=1600);
});

// (the words a card draws, in order)
const wordsOf=svg=>[...svg.matchAll(/<text[^>]*>([^<]*)<\/text>/g)].map(m=>m[1].replace(/&amp;/g,'&'));
const LONG=['Geography','History: Ancient Trade & The Mediterranean Settlements','World Geography Semester 1','AP Statistics-Brookvale-Larkspur','Marine 3 30-31 Fall','Orientation Week - Class of 2031','WorldLab','Environmental Science','Photography'];

test('a name on a card is never cut: one too long for a line stands on two',()=>{
 const card=Kit.card(601,{title:'Your courses',ticks:true,rows:LONG.map(name=>({name}))});
 assert.equal(card.opt.length,LONG.length);
 card.opt.forEach((o,i)=>{
  const said=wordsOf(o.svg).join(' ');
  assert.equal(said,LONG[i],'the whole name, word for word');
  assert.ok(!said.includes('…'));
  assert.ok(wordsOf(o.svg).length<=2,'two lines at most');
 });
 // (the rows of one card are one height, and none meets its neighbour)
 assert.equal(new Set(card.opt.map(o=>o.h)).size,1);
 card.opt.forEach((a,i)=>card.opt.forEach((b,j)=>{if(j>i)assert.ok(!(Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x)>1&&Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y)>1),`${i} meets ${j}`);}));
});

test('fifteen courses with long names: still every name whole, every row on the card',()=>{
 const names=Array.from({length:15},(_,i)=>LONG[i%LONG.length]+(i>=LONG.length?' '+(i+1):'')),card=Kit.card(603,{title:'Your courses',ticks:true,rows:names.map(name=>({name,dot:'#286452'}))});
 card.opt.forEach((o,i)=>assert.equal(wordsOf(o.svg).join(' '),names[i]));
 const half=(card.w-8)/2;for(const o of card.opt)assert.ok(o.x>=-half-1&&o.x+o.w<=half+1,'inside the card');
});

test('only a name that two lines of the widest card cannot hold ends in a mark that it goes on',()=>{
 const name=Array.from({length:22},(_,i)=>'Word'+i).join(' '),card=Kit.card(605,{rows:[{name},{name:'Short'}]}),lines=wordsOf(card.opt[0].svg);
 assert.equal(lines.length,2);assert.ok(lines[1].endsWith('…'));assert.ok(name.startsWith(lines[0]));
});

test('a course’s own colour stands before its name',()=>{
 const card=Kit.card(607,{ticks:true,rows:[{name:'Chemistry',dot:'#76549a'},{name:'Ethics',dot:'#286452'}]});
 assert.ok(card.opt[0].svg.includes('#76549a'));assert.ok(card.opt[1].svg.includes('#286452'));
 const plain=Kit.card(607,{ticks:true,rows:[{name:'Chemistry'},{name:'Ethics'}]});
 assert.ok(card.w>plain.w,'the dab has room of its own');
});

test('a strip to write on: by itself on a card, or under a card’s choices; it is the card’s last part',()=>{
 const name=Kit.card(609,{title:'Name',field:{w:150}});
 assert.equal(name.opt.length,1);assert.equal(name.opt[0].field,true);assert.ok(name.opt[0].w>=150&&name.opt[0].h>=28);
 const colour=Kit.card(611,{title:'Colour',small:true,cells:Array.from({length:8},()=>({name:'',pic:''})),field:{w:104}}),strip=colour.opt[8];
 assert.equal(colour.opt.length,9);assert.equal(strip.field,true);assert.ok(colour.opt.slice(0,8).every(o=>!o.field));
 // (the strip stands under the dabs, clear of them, inside the card)
 for(const o of colour.opt.slice(0,8))assert.ok(strip.y>=o.y+o.h-1,'under the dabs');
 assert.ok(strip.y+strip.h<=-8+1,'inside the card');
 // (dabs with no names under them stand closer than named ones)
 const named=Kit.card(611,{title:'Colour',small:true,cells:Array.from({length:8},(_,i)=>({name:'Colour'+i,pic:''}))});
 assert.ok(colour.w<named.w);
 // (a card made as tall as its neighbour keeps its strip in it)
 const tall=Kit.card(609,{title:'Name',field:{w:150},minH:140});assert.ok(tall.h>=140&&tall.opt[0].y>-tall.h&&tall.opt[0].y+tall.opt[0].h<0);
});

const setOf=(drawer,name)=>Bench.DRAWERS.find(d=>d.id===drawer).sets.find(s=>s.name===name);

test('a course’s name, colour and place, the companion’s name and bedtime are written on the bench: no door to the list for them',()=>{
 assert.deepEqual(Bench.NOT_YET,[]);
 const each=setOf('courses','Each course');assert.ok(each,'Courses has a set for one course');
 assert.deepEqual(each.things.map(t=>t.t),['rows','field','colour','order','hidden']);
 assert.equal(each.things[0].title,'Course');assert.ok(each.things[0].only.test('101')&&!each.things[0].only.test('all')&&!each.things[0].only.test('theme'),'the chooser of this set lists courses only');
 assert.ok(each.first,'the set opens on a course');
 assert.match(each.things[1].course,/course-name/);
 const biscuit=setOf('biscuit','Biscuit'),fields=biscuit.things.filter(t=>t.t==='field');
 assert.deepEqual(fields.map(t=>t.title),['Name','Bedtime']);
 assert.match(fields[0].sel,/data-key="name"/);assert.match(fields[1].sel,/bedtime/);
 // (no thing of the bench is called by a name that ends in "…" but the one door that is left, and a file chooser's)
 const dots=Bench.DRAWERS.flatMap(d=>d.sets.flatMap(s=>s.things)).filter(t=>t.t==='bridge').map(t=>t.name);
 assert.deepEqual(dots,['The full list…']);
});

test('where a course’s name, colour and place show: its own card among the courses; the chooser itself goes close to nothing',()=>{
 const P=Bench.PLACE;
 for(const key of ['course-name','course-color','course-visible'])assert.ok(/rd-dock/.test(P.field[key].part)&&/rd-course-rail/.test(P.field[key].part),key);
 for(const key of ['course-up','course-down'])assert.ok(/rd-dock/.test(P.action[key].part),key);
 assert.equal(P.field['customize-course'].part,undefined);assert.equal(P.field['customize-course'].course,true);
 assert.deepEqual(P.setting.bedtime,{on:'none'});
 // (a part that is only a place kept for Home's editing is not what a setting shows in)
 assert.ok(P.action['board-frame'].part.includes(':not(.rd-arrange-placeholder)'));
 // (the courses' own graphics details show in the courses, the others in the banner)
 const control=d=>({dataset:d,closest:()=>null});
 assert.match(Bench.place(control({rdField:'graphics-detail',detail:'frames'}),{},{}).part,/rd-dock/);
 assert.match(Bench.place(control({rdField:'graphics-detail',detail:'film'}),{},{}).part,/rd-workspace-heading/);
});

test('a feature waits for Canvas to reload, so the canvas goes no closer; the companion’s own controls always show it',()=>{
 const control=(d,inside=[])=>({dataset:d,closest:sel=>inside.includes(sel)?{}:null});
 // (a feature with a part of the page: the page is shown, nothing closer)
 for(const id of ['deadline-changes','developer','pony','course-art','focus-room']){
  const at=Bench.place(control({id},['#features-panel']),{},{});assert.ok(at.part&&at.waits===true,id+' waits');
 }
 // (a feature with a page only stays as it was listed)
 assert.deepEqual(Bench.place(control({id:'planner'},['#features-panel']),{},{}),{tab:'plan'});
 // (the companion's own: its coat, where it goes)
 for(const key of ['coat','harness','roam','size']){const at=Bench.place(control({rdField:'pet',key}),{},{});assert.ok(/pet-svg/.test(at.part)&&at.sure===true,key+' is sure');}
 // (what the companion only knows or says has nothing to see)
 assert.deepEqual(Bench.place(control({rdField:'pet',key:'nudges'}),{},{}),{on:'none'});
 // (the table itself is not changed by asking)
 assert.equal(Bench.PLACE.feature.developer.waits,undefined);
});

// (the settings' own Layout page, as the build draws it, with the courses down the side or at the bottom)
const layoutPage=(nav,more={})=>{
 const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),{createDOM}=require('./addons-fixture.cjs'),Customization=require('../extension/customization-model.js');
 const s={...Customization.defaults,courseNavigation:nav,...more,makeYourOwn:{theme:null,pet:null,installed:{}}};
 const env=vm.createContext({ReserveCustomization:Customization,ReserveFeatures:{enabled:()=>true},ReserveWidgets:{FRAMES:[['pen','Pen line','']]},ReservePacks:{isCurrent:()=>false}});
 for(const file of ['make-your-own.js','customize-ui.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,'../extension',file),'utf8'),env);
 const doc=createDOM('<html><body>'+env.ReserveCustomizeUI.render({s,customizeOpen:true,customizeTab:'layout',allCourses:[],courses:[],makeOwn:{theme:null,catalogue:[],busy:false}})+'</body></html>');
 return {doc,node:doc.querySelector('.rd-appearance')||doc.body};
};

test('the bar along the bottom: its ten settings stand in a set of their own, there only while the courses are at the bottom',()=>{
 const courses=Bench.DRAWERS.find(d=>d.id==='courses'),j=courses.sets.findIndex(s=>s.name==='Bar');
 assert.ok(j>=0,'Courses has a set for the bar');
 assert.deepEqual(courses.sets[j].things.map(t=>t.t),['cells','cells','ticks','step']);
 for(const key of ['dockStyle','dockShelf','dockScale','dockNamesAlways','dockCounts','dockLively','dockHide'])assert.equal(Bench.PLACE.setting[key].part,'.rd-dock',key+' shows in the bar');
 // down the side: the list has no such settings, and the bench no such set (its tab is not drawn)
 const side=layoutPage('sidebar');
 assert.equal(Bench.build(courses,j,side.node,null,{dry:true}).length,0);assert.equal(Bench.sets(courses,side.node,null)[j],false);
 // at the bottom: four things, and every one of the list's ten controls reached by one of their parts
 const {doc,node}=layoutPage('dock'),things=Bench.build(courses,j,node,null,{dry:true});
 assert.deepEqual(things.map(t=>t.parts.length),[2,3,4,2]);assert.equal(Bench.sets(courses,node,null)[j],true);
 const ten=['dockStyle','dockShelf'].flatMap(key=>[...doc.querySelectorAll(`input[type="radio"][data-setting="${key}"]`)]).concat(['dockNamesAlways','dockCounts','dockLively','dockHide'].map(key=>doc.querySelector(`input[type="checkbox"][data-setting="${key}"]`)),[doc.querySelector('input[type="range"][data-setting="dockScale"]')]);
 assert.equal(ten.filter(Boolean).length,10,'the list draws ten controls for the bar');
 const reached=new Set(Bench.reach(node,null));for(const el of ten)assert.ok(reached.has(el),(el.dataset?.setting||'')+' '+(el.value||'')+' is on the bench');
});

test('what is the course list’s alone stands on the bench only while the courses are in a list, not with the bar',()=>{
 const courses=Bench.DRAWERS.find(d=>d.id==='courses'),j=courses.sets.findIndex(s=>s.name==='Courses');
 const names=nav=>{const {node}=layoutPage(nav);return Bench.build(courses,j,node,null,{dry:true}).flatMap(t=>t.parts.map(p=>p.label));};
 const side=names('sidebar'),top=names('topbar'),bar=names('dock');
 // (this page of the list draws the ticks; the cards' style is on another, and carries the same condition)
 for(const list of [side,top])for(const name of ['Course list','Course drawings','Next deadlines'])assert.ok(list.includes(name),name+' with the list');
 assert.ok(!bar.includes('Course list'),'Course list does nothing with the bar');
 for(const name of ['Down the side','Across the top','At the bottom','Course drawings','Next deadlines'])assert.ok(bar.includes(name),name+' with the bar');
 const style=courses.sets[j].things.find(t=>t.title==='Course cards'),ticks=courses.sets[j].things.find(t=>t.title==='What shows');
 assert.equal(typeof style.when,'function');assert.equal(style.when,ticks.items.find(([key])=>key==='showCourseStrip')[2],'one condition for both');
 // and nothing is lost from the bench's reach: the list's own control is still counted as reached
 const {doc,node}=layoutPage('dock'),reached=new Set(Bench.reach(node,null)),strip=doc.querySelector('input[data-setting="showCourseStrip"]');
 assert.ok(strip&&reached.has(strip),'Course list is reached');
 // Course drawings shows in the list, or with the bar beside the work's courses; the bar's shelf is all of the bar
 assert.equal(Bench.PLACE.setting.showCourseIcons.part,'.rd-course-rail,.rd-assignment-course');
 assert.equal(Bench.PLACE.setting.dockShelf.whole,true);
 // (a bar that hides is brought out while the canvas looks at it, customize.css: so its own tick is looked at too)
 assert.equal(Bench.PLACE.setting.dockHide.sure,true);
 assert.match(require('node:fs').readFileSync(require('node:path').join(__dirname,'../extension/customize.css'),'utf8'),/:host\(\[data-rd-look~=rd-dock\]\) \.rd\[data-dock-hide=true\] \.rd-dock\{translate:-50% 0\}/);
 // (the mark names the part the canvas is close to and the part the newest press asks about: a step back from an
 //  earlier look takes off the first only, so the bar a newer press waits for is not tucked away under it)
 const desk=require('node:fs').readFileSync(require('node:path').join(__dirname,'../extension/studio-desk.js'),'utf8');
 assert.match(desk,/\[\.\.\.new Set\(\[litSeen,litAsked\]\.filter\(Boolean\)\)\]\.join\(' '\)/,'the host names both parts');
 assert.match(desk,/lookAim=to\.z;if\(to\.z>1\.001\)\{lookStay=stay\|\|null;hot\(\);\}else markSeen\(''\);/,'a step back takes off the part seen, not the part asked about');
 assert.match(desk,/markAsk\(markOf\(was\)\);/,'a press asks for its part before it is measured');
 assert.match(desk,/markSeen\(markOf\(now\)\|\|markOf\(was\)\);markAsk\(''\);\s+try\{front\.dataset\.lookPart=.+\s+note\('close x'/,'going close: the part asked about is the part seen');
 assert.match(desk,/if\(lookAim>1\.001\)stepBackIn\(1700\);/,'a press while close keeps the look until it is answered');
 assert.doesNotMatch(desk,/\blit\(/,'no other hand on the mark');
 // (a part the window's foot or the bar cuts is brought whole into view for the look, and the page goes back with
 //  the step back: what these do on a page is st456-clock.mjs's to show; here only that neither is dropped)
 assert.match(desk,/const cut=!want\.still&&\(tall<=room\?\(at0\[3\]>low\+1\|\|at0\[1\]<view\.top-1\):\(at0\[1\]>view\.top\+40&&shows<\.6\*room\)\);/,'with motion off the page is not brought up for a part that is in sight');
 assert.match(desk,/if\(sc&&lookHoming\)\{try\{sc\.scrollTop=y0\+\(lookHome-y0\)\*e;\}catch\{\}if\(u>=1\)\{lookHome=-1;lookHoming=false;\}\}/);
 // a card always carries its name: "Names always" stands in the Bar set only while the bar shows icons
 const b=courses.sets.findIndex(s=>s.name==='Bar'),onBar=look=>Bench.build(courses,b,layoutPage('dock',{dockStyle:look}).node,null,{dry:true}).flatMap(t=>t.parts.map(p=>p.label));
 assert.ok(onBar('tiles').includes('Names always'));assert.ok(!onBar('cards').includes('Names always'));assert.ok(onBar('cards').includes('Counts'));
});

test('the bar’s size: a step smaller, a step larger, never past the slider’s own ends, each step told to the page',()=>{
 const courses=Bench.DRAWERS.find(d=>d.id==='courses'),j=courses.sets.findIndex(s=>s.name==='Bar'),{doc,node}=layoutPage('dock');
 const range=doc.querySelector('input[type="range"][data-setting="dockScale"]'),things=Bench.build(courses,j,node,null,{dry:true}),[smaller,larger]=things[3].parts.map(p=>p.find());
 const told=[];range.dispatchEvent=event=>{told.push(event.type);return true;};
 assert.equal(Number(range.value),1);assert.equal(smaller.disabled,false);assert.equal(larger.disabled,false);
 larger.click();assert.equal(Number(range.value),1.1);assert.deepEqual(told,['input','change']);
 for(let i=0;i<9;i++)larger.click();assert.equal(Number(range.value),1.5);assert.equal(larger.disabled,true);
 const n=told.length;larger.click();assert.equal(told.length,n,'at the end a press says nothing');
 for(let i=0;i<12;i++)smaller.click();assert.equal(Number(range.value),.7);assert.equal(smaller.disabled,true);assert.equal(larger.disabled,false);
});

test('a thing partly outside the page is measured by the whole of it: its sliver in view is not gone right up to',()=>{
 // a card 340 wide of which 40 are in view at the right edge of a 1000 x 600 page: about 2.2 times, not 4.5
 const cut=Layout.lookAt(1000,600,[960,100,1300,160]),whole=Layout.lookAt(1000,600,[600,100,940,160]);
 assert.ok(cut&&whole);assert.ok(Math.abs(cut.z-whole.z)<.01,'as near as to the same card wholly in view ('+cut.z+' / '+whole.z+')');assert.ok(cut.z<2.4);
 assert.equal(cut.cx,980,'and it looks at what of it is in view');
 // wholly in view: as before
 assert.equal(Layout.lookAt(1000,600,[100,100,160,160]).z,4.5);assert.equal(Layout.lookAt(1000,600,[1200,100,1300,160]),null);
});

test('a thing that would do nothing as the page stands is off the bench: frames with the bar, framed cards without its cards',()=>{
 const fs=require('node:fs'),path=require('node:path'),look=Bench.DRAWERS.find(d=>d.id==='look'),g=look.sets.findIndex(s=>s.name==='Graphics'),lists=look.sets[g].things.find(t=>t.t==='selects');
 assert.equal(lists.when,undefined,'a thing’s own condition is a function: the lists’ are each’s');assert.deepEqual(Object.keys(lists.each).sort(),['cards','frames']);
 // (the conditions read the settings' own page: where the courses are, and how the bar shows them)
 const at=(nav,more)=>layoutPage(nav,more).node,reader=node=>({q:sel=>node.querySelector(sel),qa:sel=>[...node.querySelectorAll(sel)]});
 assert.equal(lists.each.frames(reader(at('sidebar'))),true);assert.equal(lists.each.frames(reader(at('topbar'))),true);assert.equal(lists.each.frames(reader(at('dock'))),false,'the bar has no frames');
 assert.equal(lists.each.cards(reader(at('dock',{dockStyle:'cards'}))),true);assert.equal(lists.each.cards(reader(at('dock',{dockStyle:'tiles'}))),false);assert.equal(lists.each.cards(reader(at('sidebar'))),false,'only the bar has such cards');
 // the next deadline: the side list keeps its line at every height, so its tick stays on the bench in a short window too
 const courses=Bench.DRAWERS.find(d=>d.id==='courses'),j=courses.sets.findIndex(s=>s.name==='Courses'),names=nav=>Bench.build(courses,j,at(nav),null,{dry:true}).flatMap(t=>t.parts.map(p=>p.label));
 const had=globalThis.matchMedia;
 try{
  globalThis.matchMedia=q=>({matches:/max-height: 820px/.test(q)});
  assert.ok(names('sidebar').includes('Next deadlines'),'short window, side list: there');assert.ok(names('topbar').includes('Next deadlines'));assert.ok(names('dock').includes('Next deadlines'));
  assert.ok(names('sidebar').includes('Course drawings'));
  globalThis.matchMedia=()=>({matches:false});
  assert.ok(names('sidebar').includes('Next deadlines'),'a taller window: there');
 }finally{if(had===undefined)delete globalThis.matchMedia;else globalThis.matchMedia=had;}
 // and it is still within the bench's reach, whatever the window
 const {doc,node}=layoutPage('sidebar'),next=doc.querySelector('input[data-setting="showDeadlinePreview"]');assert.ok(next&&new Set(Bench.reach(node,null)).has(next));
});

test('where a control shows: letters in the rows of the work list or else the heading, size in those rows, the rooms’ life and detail in the rooms only',()=>{
 const P=Bench.PLACE;
 assert.equal(P.setting.font.part,'.rd-assignment');assert.match(P.setting.font.next,/rd-workspace-heading h1/);
 assert.equal(P.setting.textSize.part,'.rd-assignment');assert.equal(P.setting.textSize.next,undefined);
 // (a few rows are enough to read letters by: the whole list is not measured at every press)
 assert.equal(P.setting.font.first,4);assert.equal(P.setting.textSize.first,4);
 for(const key of ['life','rooms']){assert.deepEqual({...P.detail[key]},{on:'room'});
  assert.deepEqual({...Bench.place({dataset:{rdField:'graphics-detail',detail:key},closest:()=>null},null,null)},{on:'room'},key+': the canvas does not go to the banner');}
 for(const key of ['frames','cards'])assert.match(Bench.place({dataset:{rdField:'graphics-detail',detail:key},closest:()=>null},null,null).part,/rd-course-rail/);
 assert.match(Bench.place({dataset:{rdField:'graphics-detail',detail:'film'},closest:()=>null},null,null).part,/rd-workspace-heading/);
});
test('a tab lifted under the pointer keeps the strip it rose from as its own: a press on its foot is not lost',()=>{
 // (an unchosen tab's box reaches 2 px into the open drawer's front; under the pointer it rose 3 px off the
 //  point, so a press there often ended on the stage and the set did not change)
 const desk=require('node:fs').readFileSync(require('node:path').join(__dirname,'../extension/studio-desk.js'),'utf8');
 const lift=desk.match(/\.tab:hover,\.tab\[aria-selected="true"\]\{translate:0 -(\d+(?:\.\d+)?)px\}/);
 assert.ok(lift,'the hover lift');
 const strip=desk.match(/\.tab:not\(\[aria-selected="true"\]\):hover::after\{content:"";position:absolute;left:0;right:0;top:100%;height:(\d+(?:\.\d+)?)px\}/);
 assert.ok(strip,'an unchosen tab under the pointer has a strip under it');
 assert.equal(Number(strip[1]),Number(lift[1]),'as tall as the lift: no more than its box held at rest');
 // (the chosen tab stands lifted all the time: it gets no strip, so nothing under it changes)
 assert.doesNotMatch(desk,/\.tab(?:\[aria-selected="true"\])?:hover::after|\.tab\[aria-selected="true"\]::after/);
});

// (how wide the paper of a drawing is, and its words with the width each is drawn at)
const paper=svg=>Math.max(...[...svg.matchAll(/M(-?[\d.]+) (-?[\d.]+)H(-?[\d.]+)V/g)].map(m=>+m[3]-+m[1])),inked=svg=>[...svg.matchAll(/<text[^>]*font-size="([\d.]+)"[^>]*>([^<]*)<\/text>/g)].map(m=>({size:+m[1],text:m[2]}));
const WIDE='The Little Harbour In The Evening Rain',ONE='W'.repeat(120);

test('a name on a canvas’s slip is never wider than the canvas: two lines, then a mark that it goes on',()=>{
 for(const name of ['Harbour','Northern Light',WIDE,ONE,'Alpine_Village-Special-Edition','日本の冬の山と湖の静かな夜の長い名前と雪']){
  const it=Kit.easel(113,name,'',0),said=inked(it.svg);assert.equal(it.w,124);assert.ok(paper(it.svg.split('class="lift"').at(-1).split('rotate(').at(-1))<=124,name);
  assert.ok(said.length<=2,name);for(const l of said)assert.ok(Kit.tw(l.text,l.size,600)<=110,name+': '+l.text);
 }
 assert.deepEqual(inked(Kit.easel(113,'Harbour','',0).svg),[{size:14,text:'Harbour'}],'a short name stands as it did');
 const two=inked(Kit.easel(113,WIDE,'',0).svg);assert.equal(two.length,2);assert.ok(WIDE.startsWith(two[0].text));assert.ok(two[1].text.endsWith('…'));
 assert.deepEqual(inked(Kit.easel(113,'Alpine_Village-Special-Edition','',0).svg).map(l=>l.text).join(''),'Alpine_Village-Special-Edition','broken after its own hyphen');
});

test('one very long word makes no card, slab or note wider than its longest line may be',()=>{
 const card=Kit.card(605,{title:ONE,rows:[{name:ONE},{name:'Short'}]});assert.ok(card.w<=350,'card '+card.w);assert.equal(wordsOf(card.opt[0].svg).length,2);assert.ok(wordsOf(card.opt[0].svg)[1].endsWith('…'));
 const slab=Kit.slab('Remove '+WIDE,{seed:7}),long=Kit.slab('Remove '+ONE,{seed:7});assert.ok(slab.w<=246&&long.w<=246,'slab '+slab.w+' '+long.w);assert.equal(inked(slab.svg).length,2);assert.equal(slab.vb[3],Kit.slab('Undo',{seed:7}).vb[3],'as tall as its neighbours');
 const note=Kit.note(3,ONE+' could not be read.',{title:ONE,max:300,most:4});assert.ok(note.w<=342,'note '+note.w);assert.ok(inked(note.svg).length<=5);
 // a word of a course's name is not broken while the card can be made wider for it
 assert.deepEqual(wordsOf(Kit.card(601,{rows:[{name:'AP Chemistry-Alderwood-Bancroft'}]}).opt[0].svg),['AP','Chemistry-Alderwood-Bancroft']);
});
