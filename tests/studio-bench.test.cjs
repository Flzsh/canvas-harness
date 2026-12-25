// "Make it yours" in the studio: the rules the bench is held to that need no page. How the drawers are divided, where
// each setting's change shows (the page the canvas goes to), how a card is drawn, and where an arrival stands. (That
// every control of the settings is on the bench or named as list-only, and that every place is really on the page, is
// checked on the real page.)
const test=require('node:test'),assert=require('node:assert/strict');
const Kit=require('../extension/studio-kit.js'),Bench=require('../extension/studio-bench.js'),Layout=require('../extension/first-run-layout.js');

const things=d=>d.sets.flatMap(s=>s.things);

test('six drawers, the scenes first; a drawer has at most three sets, so its tabs stand in one row (Courses a fourth, the bar’s, there only with the bar); every set has something in it',()=>{
 assert.deepEqual(Bench.DRAWERS.map(d=>d.name),['Scenes','Look','Home','Courses','Biscuit','Features']);
 for(const d of Bench.DRAWERS){
  assert.ok(d.sets.length>=1&&d.sets.length<=(d.id==='courses'?4:3),`${d.name}: ${d.sets.length} sets`);
  assert.equal(new Set(d.sets.map(s=>s.name)).size,d.sets.length,`${d.name}: a set's name is its own`);
  for(const s of d.sets){assert.ok(s.things.length>0,`${d.name} / ${s.name} is empty`);assert.ok(!/^(other|misc|more|general)$/i.test(s.name),`${d.name} / ${s.name}: a set is named for what is in it`);}
  assert.ok(d.tabs.length>0);
 }
});

test('the settings open at the drawer their tab belongs to, and every tab of the list has a drawer',()=>{
 for(const tab of ['scenes','look','layout','courses','pet','settings','features'])assert.ok(Bench.DRAWERS.some(d=>d.tabs.includes(tab)),tab);
 // (a tab of the list belongs to one drawer only)
 const all=Bench.DRAWERS.flatMap(d=>d.tabs);assert.equal(new Set(all).size,all.length);
});

test('the scenes stand in their packs, in the first set of the first drawer',()=>{
 const first=Bench.DRAWERS[0].sets[0];
 assert.equal(first.name,'Scenes');assert.equal(first.things[0].t,'scenes');
 assert.equal(Bench.DRAWERS.flatMap(things).filter(t=>t.t==='scenes').length,1);
});

// (the settings' own Scenes page, as the build draws it, with looks that were added)
const scenesPage=(added,current='')=>{
 const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),{createDOM}=require('./addons-fixture.cjs'),Customization=require('../extension/customization-model.js');
 const colors={light:{bg:'#ffffff',surface:'#f4f4f4',ink:'#111111',muted:'#666666',line:'#999999',accent:'#55ccff'}};
 const rows=added.map(([id,name,source])=>({id,name,kind:'theme',key:'pack:'+id,source,pack:{format:'chtheme',name,colors,assets:{}}}));
 const s={...Customization.defaults,makeYourOwn:{theme:current?{id:current,name:rows.find(r=>r.id===current).name,kind:'theme'}:null,pet:null,installed:Object.fromEntries(rows.map(r=>[r.id,{id:r.id,name:r.name,kind:r.kind}]))}};
 const env=vm.createContext({ReserveCustomization:Customization,ReserveFeatures:{enabled:()=>true},ReserveWidgets:{FRAMES:[['pen','Pen line','']]},ReservePacks:{isCurrent:row=>row.id===current}});
 for(const file of ['make-your-own.js','customize-ui.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,'../extension',file),'utf8'),env);
 const html=env.ReserveCustomizeUI.render({s,customizeOpen:true,customizeTab:'scenes',allCourses:[],courses:[],makeOwn:{theme:current?rows.find(r=>r.id===current).pack:null,catalogue:rows,busy:false}});
 const doc=createDOM('<html><body>'+html+'</body></html>');
 return {doc,node:doc.querySelector('.rd-appearance')||doc.body};
};
const scenesSet=(node,more={})=>Bench.build(Bench.DRAWERS[0],0,node,null,{dry:true,...more});
const labels=list=>list.map(t=>t.label);

test('every pack the list heads is a row of the Packs card, and a press of a row shows that pack’s scenes',()=>{
 const {doc,node}=scenesPage([]),heads=[...doc.querySelectorAll('.cz-scenes .cz-choice-head')].map(h=>h.textContent.trim());
 assert.ok(heads.length>=4,'the list has its packs');
 for(const name of ['Holiday pack','Seasonal pack','Everyday pack','Megapack'])assert.ok(heads.includes(name),name);
 const card=scenesSet(node).find(t=>t.label==='Packs');
 assert.deepEqual(card.parts.map(p=>p.label),heads);
 // each pack holds the scenes under its head, and no scene of the list is in none of them
 const seen=new Set();
 heads.forEach((name,i)=>{const list=scenesSet(node,{pack:i}).filter(t=>t.kind==='easel');assert.ok(list.length>=2,name);for(const t of list)seen.add(t.id);});
 for(const radio of doc.querySelectorAll('.cz-scenes input[type="radio"][data-setting="sceneTheme"]'))assert.ok(seen.has('scene:'+radio.value),'scene '+radio.value+' is in a pack');
 // a row of the card is the bench's own press: it tells which pack to show and changes nothing in the settings
 let asked=-1;const again=scenesSet(node,{onPack:i=>asked=i}).find(t=>t.label==='Packs');
 again.parts[2].find().click();assert.equal(asked,2);assert.equal(again.parts[2].find().el,null);
});

// (Added looks: the Scenes page lists them as rows with Preview, Use and Remove, which the bench does not reach yet,
// as in 4.3.0.)
test('what is only in the list is named for what it is: no rule that would hide a whole page of the settings',()=>{
 for(const [sel,why] of [...Bench.PANEL_ONLY,...Bench.NOT_YET]){
  assert.equal(typeof sel,'string');assert.ok(why&&why.length>2,sel);
  assert.ok(!/\*\s*$/.test(sel)&&!/^\[data-pane="[a-z]+"\]$/.test(sel),`too wide: ${sel}`);
 }
 // (one door is left to what is still only in the list: the full list, in Features. A course's name, colour and place,
 //  the companion's name and bedtime are written on the bench itself)
 for(const [id,n] of [['courses',0],['biscuit',0],['features',1]]){const d=Bench.DRAWERS.find(x=>x.id===id);assert.equal(things(d).filter(t=>t.t==='bridge').length,n,id);}
 assert.deepEqual(Bench.NOT_YET,[]);
});

test('only what answers a press arrives later: Reload Canvas, Retry and Undo',()=>{
 const late=Bench.DRAWERS.flatMap(things).filter(t=>t.late);
 assert.ok(late.length>=3);
 for(const t of late){assert.equal(t.t,'act');assert.ok(['Reload Canvas','Retry','Undo'].includes(t.name),t.name);}
});

test('a feature stands on one card only; the drawer whose things need a feature may also hold its switch while it is off',()=>{
 const cards=Bench.DRAWERS.flatMap(things).filter(t=>t.t==='features'&&Array.isArray(t.ids)),ids=cards.filter(t=>!t.off).flatMap(t=>t.ids);
 assert.ok(ids.length>20);assert.equal(new Set(ids).size,ids.length);
 // (a drawer's own switch: one feature, one the Features drawer names too, and only in the drawer that needs it)
 assert.deepEqual(Bench.DRAWERS.filter(d=>things(d).some(t=>t.t==='features'&&t.off)).map(d=>[d.id,things(d).filter(t=>t.off).map(t=>t.t==='features'?t.ids.join():t.off)]),[['biscuit',['pony','pony']]]);
 for(const t of cards.filter(t=>t.off))assert.ok(t.ids.length===1&&ids.includes(t.ids[0]));
 assert.equal(Bench.DRAWERS.flatMap(things).filter(t=>t.t==='features'&&t.rest).length,1,'one card for a feature no card names');
});

// (with Biscuit switched off its drawer was shut, and drawn see-through over the bench's own front)
test('the Biscuit drawer is never shut: while Biscuit is not running it holds Biscuit’s own switch, then the reload that switch asks for',()=>{
 const d=Bench.DRAWERS.find(x=>x.id==='biscuit'),was=globalThis.ReserveFeatures;
 const panel=({on=false,reload=false}={})=>{
  const el=more=>({hidden:false,closest:()=>null,matches:()=>false,getAttribute:()=>null,...more});
  const tick=el({dataset:{id:'pony'},getAttribute:n=>n==='aria-label'?'Companion':n==='aria-checked'?String(on):null}),again=el({hidden:!reload});
  return {querySelector:sel=>sel==='#features-panel button[data-id="pony"]'?tick:sel==='#features-reload'?again:null,querySelectorAll:sel=>sel==='#features-panel button[data-id]'?[tick]:[]};
 };
 const stands=node=>Bench.build(d,0,node,null,{dry:true}).map(t=>[t.kind,t.parts.map(p=>p.label+':'+p.role)]);
 try{
  globalThis.ReserveFeatures={enabled:()=>false};
  assert.deepEqual(Bench.sets(d,panel(),null),[true,false,false]);
  assert.deepEqual(stands(panel()),[['card',['Biscuit:checkbox']]]);
  // (a press on it is a press on the features list's own switch)
  assert.equal(Bench.build(d,0,panel(),null,{dry:true})[0].parts[0].find().dataset.id,'pony');
  // (ticked, it stays until Canvas is loaded again, with the slab that does it)
  assert.deepEqual(stands(panel({on:true,reload:true})),[['card',['Biscuit:checkbox']],['slab',['Reload Canvas:button']]]);
  // (running: the drawer's own things stand, not the switch, and not another feature's reload)
  globalThis.ReserveFeatures={enabled:()=>true};
  assert.deepEqual(stands(panel({on:true,reload:true})),[]);
  // (no features list on the page at all, as in a test page: nothing is added)
  delete globalThis.ReserveFeatures;
  assert.deepEqual(stands(panel()),[]);
 }finally{if(was===undefined)delete globalThis.ReserveFeatures;else globalThis.ReserveFeatures=was;}
});

// ---- the page on the canvas, pressed
test('a part of the page on the canvas opens a drawer and a set that are there; each has a name of its own',()=>{
 const want=[['.rd-workspace-heading','scenes','Banner','Banner'],['.rd-workspace-heading h1','look','Text','Text'],['.rd-course-rail,.rd-dock','courses','Courses','Courses'],
  ['.rd-course-information','home','On Home','On Home'],['.rd-work-column,.rd-plan','home','Deadlines','Deadlines'],['.pet-svg','biscuit','Biscuit','Biscuit'],
  ['.rd-toolbar .rd-toolbox-trigger,.rd-toolbar .rd-tools','features','Pages','Features']];
 assert.deepEqual(Bench.PARTS.map(p=>[p.part,p.drawer,p.set,p.name]),want);
 for(const p of Bench.PARTS){
  const d=Bench.DRAWERS.find(x=>x.id===p.drawer);assert.ok(d,`${p.name}: no drawer ${p.drawer}`);
  assert.ok(d.sets.some(s=>s.name===p.set),`${p.name}: ${d.name} has no set ${p.set}`);
  assert.ok(/^[A-Z][\w ]{1,14}$/.test(p.name),`${p.name}: the name is a short name, not a sentence`);
  assert.ok(Object.isFrozen(p));
 }
 assert.equal(new Set(Bench.PARTS.map(p=>p.name)).size,Bench.PARTS.length);
 assert.equal(new Set(Bench.PARTS.map(p=>p.part)).size,Bench.PARTS.length);
 // (only Biscuit walks about)
 assert.deepEqual(Bench.PARTS.filter(p=>p.roams).map(p=>p.name),['Biscuit']);
 // (the dock is framed at its shelf, not round the room above it that its tiles lift into)
 assert.deepEqual(Bench.PARTS.filter(p=>p.trim).map(p=>[p.name,p.trim]),[['Courses','.rd-dock-ink']]);
});

// ---- the one mark of a part, drawn by hand (Bench.INK)
const INK=Bench.INK;
// (a path's numbers as points, and the points it passes through: its start and the end of each curve)
const nums=d=>(d.match(/-?\d+(\.\d+)?/g)||[]).map(Number);
const ends=d=>{const out=[nums(d.match(/^M[^C]*/)[0])];for(const c of d.match(/C[^CZ]*/g)||[]){const n=nums(c);out.push([n[4],n[5]]);}return out;};
// (how far a path's line goes, as drawn: each curve followed in 24 steps)
const extent=d=>{
 const n=nums(d),p=[[n[0],n[1]]];let at=[n[0],n[1]];
 for(let i=2;i+5<n.length;i+=6){const c1=[n[i],n[i+1]],c2=[n[i+2],n[i+3]],e=[n[i+4],n[i+5]];for(let k=1;k<=24;k++){const t=k/24,u=1-t;p.push([0,1].map(j=>u*u*u*at[j]+3*u*u*t*c1[j]+3*u*t*t*c2[j]+t*t*t*e[j]));}at=e;}
 return [Math.min(...p.map(q=>q[0])),Math.min(...p.map(q=>q[1])),Math.max(...p.map(q=>q[0])),Math.max(...p.map(q=>q[1]))];
};
const HALF={fb:2.75,fp:.8};

test('a part is drawn round the same way each time it is measured, and each part its own way',()=>{
 const box=[100,80,520,300],a=INK.frame(box,INK.seedOf('Courses')),b=INK.frame(box,INK.seedOf('Courses')),c=INK.frame(box,INK.seedOf('Deadlines'));
 assert.deepEqual(a,b);assert.notDeepEqual(a,c);
 assert.deepEqual(a.map(([k])=>k),['fb','fp']);
 assert.deepEqual(INK.tag(90,24,7),INK.tag(90,24,7));assert.deepEqual(INK.tag(90,24,7).map(([k])=>k),['tk','ts','tl']);
});

test('the marker line closes on itself; the pen line runs on a few units past where it began',()=>{
 for(const name of ['Banner','Text','Courses','On Home','Deadlines','Biscuit','Features']){
  const [[,band],[,pen]]=INK.frame([200,150,640,420],INK.seedOf(name));
  assert.equal((band.match(/M/g)||[]).length,1);assert.ok(band.endsWith('Z'),`${name}: the marker is closed`);
  assert.equal((pen.match(/M/g)||[]).length,1);assert.ok(!pen.endsWith('Z'),`${name}: the pen is one stroke, not closed`);
  const p=ends(pen),[x0,y0]=p[0],[x1,y1]=p.at(-1),run=Math.hypot(x1-x0,y1-y0);
  assert.ok(run>=2.5&&run<=7,`${name}: the pen ends ${run.toFixed(1)} past its start`);
  // (it starts on the top, a little way along, and goes on along the top: never round a corner first)
  assert.ok(y0<155&&y1<155&&x1>x0,`${name}: the overrun is on the top line, going on`);
 }
});

test('a long side bows gently two or three times; a short side only wobbles',()=>{
 const top=(box,seed)=>{const [[,band]]=INK.frame(box,seed),[l,t,r]=box;return ends(band).filter(([x,y])=>Math.abs(y-t)<9&&x>l+16&&x<r-16).map(p=>p[1]);};
 for(let s=1;s<=12;s++){
  const long=top([100,100,560,400],s*7919),spread=Math.max(...long)-Math.min(...long);
  assert.ok(spread>=2.4&&spread<=7.5,`seed ${s}: a 460-unit side spreads ${spread.toFixed(2)}`);
  const short=top([100,100,190,400],s*7919),sp=Math.max(...short)-Math.min(...short);
  assert.ok(sp<=2.2,`seed ${s}: a 90-unit side spreads ${sp.toFixed(2)}`);
 }
});

test('a frame keeps paper between itself and the canvas’s edge: every stroke at least 6 units inside the face',()=>{
 const F=[180,60,1520,860];
 // (cut by the face at the bottom, at the right, at every side; a part as wide as the face; a small part at a corner)
 // (and the dock's shelf and Biscuit standing on the face's bottom edge)
 for(const part of [[400,300,700,860],[1200,200,1520,500],[180,60,1520,860],[180,120,1520,330],[1500,840,1520,860],[180,60,215,90],[698,487,1009,856],[910,820,953,860]])for(const name of ['Courses','Deadlines','Biscuit','Banner','On Home']){
  const {box}=INK.place(part,F);
  for(const [k,d] of INK.frame(box,INK.seedOf(name))){
   const e=extent(d),h=HALF[k];
   assert.ok(e[0]-h>=F[0]+INK.GAP-.01&&e[1]-h>=F[1]+INK.GAP-.01&&e[2]+h<=F[2]-INK.GAP+.01&&e[3]+h<=F[3]-INK.GAP+.01,`${name} ${part}: ${k} reaches ${e.map(n=>n.toFixed(1))} in ${F}`);
  }
 }
 // (a part well inside the face is drawn round as it is)
 assert.deepEqual(INK.place([400,300,700,600],F).box,[400,300,700,600]);
 // (its line, where a tag hangs, is between the marker and the pen)
 const {ring}=INK.place([400,300,700,600],F);assert.ok(ring[0]<400-3&&ring[0]>400-6&&ring[1]<300-3&&ring[1]>300-6);
});

test('a tag hangs on the frame’s line, half above and half below it, first at the top left; turned, it takes a little more room',()=>{
 const ring=[300,200,700,520],w=96,h=24,at=INK.hangs(ring,w,h),part=[304.5,204.5,695.5,515.5];   // (the ring stands 4.5 out from the part)
 assert.deepEqual(at[0],[0,314,188,0]);assert.deepEqual(at[1],[1,700-14-96,188,0]);
 // (every place hung half and half first, then each slid out)
 const firstOut=at.findIndex(a=>a[3]);assert.ok(firstOut>0&&at.slice(firstOut).every(a=>a[3]));
 // (the top line at its left, its right, along it; the right line, the left; the bottom line likewise)
 for(const set of [at.slice(0,firstOut),at.slice(firstOut)])assert.deepEqual([...new Set(set.map(a=>a[0]))],[0,1,7,2,3,4,5,8]);
 const side=spot=>[0,1,7].includes(spot)?0:spot===2?1:spot===3?2:3;   // (0 top, 1 right, 2 left, 3 bottom)
 for(const [spot,x,y,out] of at){
  const cx=x+w/2,cy=y+h/2,line=[200,700,300,520][side(spot)],mid=side(spot)===1||side(spot)===2?cx:cy;
  // (along a line the tag stays clear of the frame's corners)
  if(side(spot)===0||side(spot)===3)assert.ok(x>=314&&x+w<=686,`spot ${spot} at ${x}`);
  if(!out)assert.equal(mid,line);
  else{
   // (slid: just clear of the part, turned, and the line still behind the tag, a few units in from its inner edge)
   const q=INK.turned([x,y,x+w,y+h]),edge=[q[3]-part[1],part[2]-q[0],q[2]-part[0],part[3]-q[1]][side(spot)],into=[q[3]-200,700-q[0],q[2]-300,520-q[1]][side(spot)];
   assert.ok(edge<=-.4&&edge>=-.6,`spot ${spot}: ${edge.toFixed(2)} from the part's edge`);
   assert.ok(into>=3.5&&into<=4.5,`spot ${spot}: the line ${into.toFixed(2)} in from the tag's inner edge`);
  }
 }
 // (a side too short to hang on from the top down: one place at its middle)
 const short=INK.hangs([300,200,500,240],w,h).filter(a=>a[0]===2&&!a[3]);assert.equal(short.length,1);assert.equal(short[0][2]+h/2,220);
 const T=[100,100,196,124],q=INK.turned(T),m=INK.turned(T,3);
 assert.ok(q[0]<100&&q[1]<100&&q[2]>196&&q[3]>124,'the turned box holds the tag');
 assert.ok(100-q[1]<1.5&&q[0]>99.5,'and is only a little larger');
 assert.deepEqual(m.map((n,i)=>+(n-q[i]).toFixed(6)),[-3,-3,3,3]);
});

// ---- where a change shows
const TABS=['work','assignments','plan','hub','materials','inbox','grades'];   // (the pages of the workspace; Review is a room)
const places=()=>Object.entries(Bench.PLACE).flatMap(([kind,table])=>Object.entries(table).map(([key,at])=>[kind+' '+key,at]));
const control=(dataset,inside=[])=>({dataset,closest:sel=>inside.some(one=>sel.includes(one))?{}:null});

test('a place is a page of the workspace and a part of it, never a room; or it is said that there is nothing to see here',()=>{
 for(const [name,at] of [...places(),...Bench.DRAWERS.flatMap(d=>d.sets.map(s=>[d.name+' / '+s.name,s.at]))]){
  assert.ok(at&&typeof at==='object',`${name} has no place`);
  for(const tab of [].concat(at.tab||[]))assert.ok(TABS.includes(tab),`${name}: ${tab} is not a page of the workspace`);
  if(at.part!==undefined){assert.equal(typeof at.part,'string');assert.ok(at.part.length>3,name);assert.ok(!/data-tab="review"\]\s*$/.test(at.part)||!at.tab,name);}
  if(at.on!==undefined){assert.ok(['canvas','room','none'].includes(at.on),name);assert.ok(!at.tab&&!at.part,`${name}: nothing to go to`);}
  if(at.else!==undefined){assert.ok(at.part,`${name}: a reason needs a part`);assert.equal(at.else.length,2);assert.ok(at.else[1].length>3&&at.else[1].length<=40,`${name}: the page's own few words`);}
  // (sure, whole: how a part is looked at, so only where there is a part)
  for(const k of ['sure','whole'])if(at[k]!==undefined){assert.equal(at[k],true,name);assert.ok(at.part,`${name}: ${k} needs a part`);}
  // (next: the part looked at where nothing of the first changed)
  if(at.next!==undefined){assert.equal(typeof at.next,'string',name);assert.ok(at.next.length>3&&at.part&&at.next!==at.part,`${name}: next is another part`);}
  // (first: how many of the parts found are looked at)
  if(at.first!==undefined){assert.ok(Number.isInteger(at.first)&&at.first>=1&&at.first<=8,name);assert.ok(at.part,`${name}: first needs a part`);}
  assert.ok(Object.keys(at).every(k=>['tab','part','course','on','else','sure','whole','next','first'].includes(k)),`${name}: ${Object.keys(at)}`);
 }
});

test('every setting, feature and action the bench names has a place of its own in the table (none is left to its set)',()=>{
 const P=Bench.PLACE,miss=[];
 for(const d of Bench.DRAWERS)for(const s of d.sets)for(const t of s.things){
  const where=`${d.name} / ${s.name}`;
  if(t.key&&!(t.key in P.setting))miss.push(`${where}: setting ${t.key}`);
  if(t.t==='ticks')for(const [key] of t.items)if(!(key in P.setting))miss.push(`${where}: setting ${key}`);
  if(t.t==='features'&&t.ids)for(const id of t.ids)if(!(id in P.feature))miss.push(`${where}: feature ${id}`);
  if(t.press&&!(t.press[0] in P.action))miss.push(`${where}: action ${t.press[0]}`);
  // (a thing that finds its control by a selector: the action or the field the selector names)
  for(const sel of [t.sel,t.select,t.all,...(t.items||[]).map(i=>Array.isArray(i)?i[1]:'')].filter(x=>typeof x==='string'&&x)){
   const action=sel.match(/data-rd-action="([\w-]+)"/)?.[1],field=sel.match(/data-rd-field="([\w-]+)"/)?.[1],setting=sel.match(/data-setting="([\w-]+)"/)?.[1];
   if(t.t==='said'||t.t==='ask')continue;                                   // (a note is not a press)
   if(field==='art-upload'||action==='art-clipboard'||field==='pet'||field==='art-setting')continue;   // (placed by its kind, its key or its setting)
   if(action&&!(action in P.action))miss.push(`${where}: action ${action}`);
   else if(!action&&field&&!(field in P.field))miss.push(`${where}: field ${field}`);
   else if(!action&&!field&&setting&&!(setting in P.setting))miss.push(`${where}: setting ${setting}`);
  }
 }
 assert.deepEqual(miss,[]);
});

test('a control is placed by what it is: its setting, its feature, its action, its field; else its thing, else its set',()=>{
 const set={at:{tab:'work'}},thing={at:{part:'.thing'}};
 assert.deepEqual(Bench.place(control({setting:'showRecentGrades'}),thing,set).tab,'work');
 assert.equal(Bench.place(control({setting:'showRecentGrades'}),thing,set).else[1],'Grades are hidden');
 assert.deepEqual(Bench.place(control({id:'planner'},['#features-panel']),thing,set),{tab:'plan'});
 assert.deepEqual(Bench.place(control({id:'pdf'},['#features-panel']),thing,set),{on:'canvas'});
 assert.deepEqual(Bench.place(control({rdAction:'board-edit'}),thing,set),{tab:'work'});
 assert.deepEqual(Bench.place(control({rdField:'preferences-timezone'}),thing,set).tab,['work','assignments','plan']);
 // the companion: himself, except what is only a habit of his
 assert.equal(Bench.place(control({rdField:'pet',key:'coat'},['[data-pane="pet"]']),thing,set).part,'.pet-svg');
 assert.deepEqual(Bench.place(control({rdField:'pet',key:'nudges'},['[data-pane="pet"]']),thing,set),{on:'none'});
 assert.deepEqual(Bench.place(control({rdField:'pet-skill',key:'x'},['[data-pane="pet"]']),thing,set),{on:'none'});
 // a picture for one course: that course's page
 const art=Bench.place(control({rdField:'art-upload',kind:'banner'},['[data-pane="courses"]']),thing,set);
 assert.equal(art.course,true);assert.equal(art.tab,'work');assert.ok(art.part);
 assert.equal(Bench.place(control({rdField:'art-upload',kind:'banner'},['[data-pane="look"]']),thing,set).course,undefined);
 // one the table does not know: its thing's place, then its set's; a press of the bench's own (no control) the same
 assert.deepEqual(Bench.place(control({rdAction:'something-new'}),thing,set),{part:'.thing'});
 assert.deepEqual(Bench.place(control({rdAction:'something-new'}),{},set),{tab:'work'});
 assert.deepEqual(Bench.place({el:null},{},set),{tab:'work'});
});

test('what shows only on Canvas’s own pages stands on the card named for it, and nothing else does',()=>{
 const card=Bench.DRAWERS.flatMap(things).find(t=>t.t==='features'&&/Canvas’s own pages/.test(t.title));
 assert.ok(card);
 const only=Object.entries(Bench.PLACE.feature).filter(([,at])=>at.on==='canvas').map(([id])=>id).sort();
 assert.deepEqual([...card.ids].sort(),only);
});

test('a card of rows: three to a column, four stand two and two, and never taller than the room under the canvas',()=>{
 const rows=n=>Array.from({length:n},(_,i)=>({name:'Choice number '+i}));
 for(let n=1;n<=24;n++){
  for(const ticks of [false,true]){
   const c=Kit.card(7,{title:'A title',rows:rows(n),ticks});
   assert.ok(c.h<=136,`${n} rows: ${c.h} tall`);
   assert.equal(c.opt.length,n);
   const cols=new Set(c.opt.map(o=>o.x)).size,per=Math.max(...[...new Set(c.opt.map(o=>o.x))].map(x=>c.opt.filter(o=>o.x===x).length));
   if(n===4){assert.equal(cols,2);assert.equal(per,2);}
   else if(n<=12)assert.ok(per<=3,`${n} rows: ${per} in a column`);
   else assert.ok(per<=4);
   // (every row inside the card's own sheet)
   for(const o of c.opt){assert.ok(o.y>=-c.h-1&&o.y+o.h<=1,`${n} rows: a row outside the card`);assert.ok(Math.abs(o.x)<=c.w/2&&o.x+o.w<=c.w/2+1);}
  }
 }
});

test('a card can be made as tall as its neighbour: what is on it keeps its size and stands in the middle of the room',()=>{
 const low=Kit.card(9,{title:'Two',rows:[{name:'On'},{name:'Off'}]}),high=Kit.card(9,{title:'Two',rows:[{name:'On'},{name:'Off'}],minH:117});
 assert.equal(high.h,125);assert.ok(low.h<high.h);assert.equal(high.w,low.w);
 assert.equal(high.opt[1].y-high.opt[0].y,low.opt[1].y-low.opt[0].y);
 const above=high.opt[0].y+high.h,below=-(high.opt[1].y+high.opt[1].h);
 assert.ok(above>below,'the title has its room above');
 const cells=Kit.card(9,{title:'Pictures',cells:[{name:'One',pic:''},{name:'Two',pic:''}],minH:117});
 assert.equal(cells.h,125);for(const o of cells.opt)assert.ok(o.y+o.h<=1);
});

// ---- where things stand
const A=(()=>{const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path'),box={};vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../extension/first-run-art.js'),'utf8'),box);return box.ReserveFirstRunArt;})(),SIGN=Kit.sign('Make it yours',103,25).w,DONE=Kit.slab('Done',{clay:true}).w,RELOAD=Kit.slab('Reload Canvas').w;
const desk=(widths,late=0,vw=1840,vh=960)=>Layout.desk(A,vw,vh,{widths,sign:SIGN,done:DONE,tall:136,late});
const xs=L=>L.at.things.map(p=>Math.round(p[0]*10)/10);

test('an arrival that has room stands after the row; nothing that stood there moves',()=>{
 const before=desk([240,300]),after=desk([240,300,RELOAD],1);
 assert.deepEqual(xs(after).slice(0,2),xs(before));
 assert.ok(after.at.sign,'the sign stays');assert.ok(after.at.things[2][0]>after.at.things[1][0]);
 assert.ok(after.at.things[2][0]+RELOAD/2<=after.at.done[0]-DONE/2);
 assert.equal(after.k,before.k);
});

test('an arrival with no room after the row stands in the sign’s place; nothing that stood there moves',()=>{
 const free=Layout.deskFree(1840,{sign:SIGN,done:DONE}),wide=[240,free-240-22-60];
 const before=desk(wide),after=desk([...wide,RELOAD],1);
 assert.ok(before.at.sign);assert.equal(after.at.sign,null);
 assert.deepEqual(xs(after).slice(0,2),xs(before));
 const [x]=after.at.things[2];assert.ok(x-RELOAD/2>=0&&x+RELOAD/2<=before.at.things[0][0]-240/2);
 assert.equal(after.k,before.k);
});

test('a row already too wide for the sign draws aside for an arrival, and nothing leaves the bench or meets Done',()=>{
 const free=Layout.deskFree(1840,{sign:SIGN,done:DONE}),wide=[300,300,300,free-900+60];
 for(const vw of [1160,1366,1840,2560]){
  const L=Layout.desk(A,vw,900,{widths:[...wide,RELOAD],sign:SIGN,done:DONE,tall:136,late:1}),all=[...wide,RELOAD];
  const spans=L.at.things.map((p,i)=>[p[0]-all[i]/2,p[0]+all[i]/2]).sort((a,b)=>a[0]-b[0]);
  assert.ok(spans[0][0]>=0,`${vw}: off the left`);
  for(let i=1;i<spans.length;i++)assert.ok(spans[i][0]>=spans[i-1][1]-.5,`${vw}: two things overlap`);
  assert.ok(spans.at(-1)[1]<=L.at.done[0]-DONE/2+.5,`${vw}: a thing meets Done`);
 }
});

test('with nothing arriving the row is laid out as it always was: in the middle between the sign and Done',()=>{
 const L=desk([200,200,200]),left=L.at.sign[0]+SIGN/2,right=L.at.done[0]-DONE/2,first=L.at.things[0][0]-100,last=L.at.things[2][0]+100;
 assert.ok(Math.abs((first-left)-(right-last))<1);
});

test('a press that takes its own control off the bench hands the keys to its Undo, else to the next control, else to Done',()=>{
 const bench=(...names)=>names.map(name=>({name:name.replace(/^-/,''),off:name.startsWith('-')})),from=(name,at,more={})=>({name,at,undos:[],on:'',...more}),lands=(f,list)=>list[Bench.landing(f,list)]?.name;
 assert.equal(lands(from('Use default',1),bench('Upload','Undo','Reset')),'Undo');
 // the Undo comes a moment later: the next control has the keys until then
 const f=from('Use default',1);assert.equal(lands(f,bench('Upload','Reset')),'Reset');f.on='Reset';assert.equal(lands(f,bench('Upload','Reset')),'Reset');assert.equal(lands(f,bench('Upload','Reset','Undo')),'Undo');
 // it stays: it keeps them, and while it rests nothing else takes them
 assert.equal(lands(from('Reset layout',0),bench('Reset layout','Undo')),'Reset layout');assert.equal(Bench.landing(from('Reset layout',0),bench('-Reset layout','Spacing')),-2);
 // an Undo that was pressed leaves: the next one, else the last there is, else Done; an Undo of something else is not its own
 assert.equal(lands(from('Undo',1,{undos:['Undo']}),bench('Reset layout','Spacing')),'Spacing');assert.equal(lands(from('Undo',2,{undos:['Undo']}),bench('Reset layout','Spacing')),'Spacing');assert.equal(Bench.landing(from('Undo',0,{undos:['Undo']}),bench()),-1);
 assert.equal(lands(from('Remove Harbour',0,{undos:['Undo']}),bench('Paste','Undo')),'Paste');
});
