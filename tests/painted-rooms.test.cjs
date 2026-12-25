'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const X=path.join(__dirname,'..','extension'),read=name=>fs.readFileSync(path.join(X,name),'utf8').replace(/\r\n/g,'\n');
const {create,grades,compose,painted,ruled:ruledOf,hourOf,KITS,GRADES}=require('../extension/painted-rooms.js');
// (a scene with hours has a set of pictures for each of its lights)
const lights=id=>KITS[id].hours?[...new Set(Object.values(KITS[id].hours))].map(h=>h+'-'):[''];

// a page small enough to hold: a dashboard with a scene, its banner's film, and a room with a window
function page(kit='starry'){
 const watchers=[],drawn=[],listeners={},asks=new Map();let n=0;
 const film={videoWidth:4096,requestVideoFrameCallback:fn=>{asks.set(++n,fn);return n;},cancelVideoFrameCallback:id=>asks.delete(id),matches:sel=>sel==='.tk-sky video'};
 const frame=()=>{const all=[...asks];asks.clear();for(const [,fn] of all)fn();};
 const node=()=>({children:[],isConnected:true,attrs:new Set(),setAttribute(k){this.attrs.add(k);},hasAttribute(k){return this.attrs.has(k);},remove(){this.isConnected=false;for(const list of [view.children,shadow.children]){const i=list.indexOf(this);if(i>=0)list.splice(i,1);}}});
 const view={children:[],prepend(x){this.children.unshift(x);}},shadow={children:[],append(x){this.children.push(x);}};
 const doc={createElement:tag=>{if(tag==='template')return {content:{},set innerHTML(html){this.content.firstElementChild=Object.assign(node(),{html});}};const c=node();c.getContext=()=>({drawImage:(...a)=>drawn.push(a.slice(1))});return c;}};
 const win={document:doc,MutationObserver:class{constructor(fn){this.fn=fn;watchers.push(this);}observe(){}disconnect(){this.fn=()=>{};}}};
 const container={dataset:{themeKit:kit},parentNode:shadow,querySelector:sel=>sel==='.tk-sky video'?container.film:null,film,addEventListener:(t,fn)=>{listeners[t]=fn;},removeEventListener:t=>{delete listeners[t];}};
 const world={attrs:new Set(),hasAttribute(k){return this.attrs.has(k);},querySelector:sel=>sel==='.rv-view'?view:null};
 const scene=id=>{container.dataset.themeKit=id;for(const w of watchers)w.fn();};
 return {container,win,doc,world,view,shadow,film,drawn,frame,asks,scene,listeners};
}

test('a painted scene gives its room the cloths and the banner\'s own sky at the window',()=>{
 const p=page(),r=create({container:p.container,win:p.win,doc:p.doc});
 assert.equal(r.dress(p.world),true);assert.equal(p.shadow.children.length,1);assert.equal(p.view.children.length,1);
 for(const name of Object.keys(KITS.starry.cloths))assert.match(p.shadow.children[0].html,new RegExp(`id="pr-${name}"`));
 p.frame();p.frame();assert.equal(p.drawn.length,2);assert.deepEqual(p.drawn[0],[...KITS.starry.part,0,0,312,512]);assert.ok(p.view.children[0].hasAttribute('data-on'));
 r.dress(p.world);assert.equal(p.view.children.length,1,'hung again: nothing twice');assert.equal(p.shadow.children.length,1);assert.equal(p.asks.size,1,'and one ask for the next frame');
});
test('it rests with the page, with the room\'s own life off, and when the banner\'s film stops there is nothing to run',()=>{
 const p=page(),r=create({container:p.container,win:p.win,doc:p.doc});r.dress(p.world);
 p.world.attrs.add('data-paused');p.frame();assert.equal(p.drawn.length,0);p.world.attrs.clear();
 p.container.dataset.gLife='off';p.frame();assert.equal(p.drawn.length,0);delete p.container.dataset.gLife;p.frame();assert.equal(p.drawn.length,1);
 assert.equal(p.win.requestAnimationFrame,undefined,'no loop of its own: only the film\'s frames call it');
});
test('another scene takes both away again, and coming back brings them',()=>{
 const p=page(),r=create({container:p.container,win:p.win,doc:p.doc});r.dress(p.world);
 p.scene('maple');assert.equal(p.shadow.children.length,0);assert.equal(p.view.children.length,0);assert.equal(p.asks.size,0);
 p.scene('starry');assert.equal(p.shadow.children.length,1);assert.equal(p.view.children.length,1);
 r.destroy();assert.equal(p.shadow.children.length,0);assert.equal(p.view.children.length,0);assert.equal(p.asks.size,0);assert.equal(p.listeners.play,undefined);
});
test('the card on Home has the cloths with no room open; other scenes load none of it',()=>{
 const p=page(),r=create({container:p.container,win:p.win,doc:p.doc});assert.equal(r.cloths(),true);assert.equal(p.shadow.children.length,1);assert.equal(p.view.children.length,0);
 const q=page('sea'),s=create({container:q.container,win:q.win,doc:q.doc});assert.equal(s.cloths(),false);assert.equal(s.dress(q.world),false);assert.equal(q.shadow.children.length,0);assert.equal(painted('sea'),false);assert.equal(painted('__proto__'),false);
});
test('a banner film made anew is followed; the old one is let go',()=>{
 const p=page(),r=create({container:p.container,win:p.win,doc:p.doc});r.dress(p.world);const asked=[];
 p.container.film={videoWidth:4096,matches:sel=>sel==='.tk-sky video',requestVideoFrameCallback:fn=>{asked.push(fn);return asked.length;},cancelVideoFrameCallback(){}};
 p.listeners.play({target:p.container.film});assert.equal(p.asks.size,0);assert.equal(asked.length,1);
});
test('every picture a painted scene names is in the package, may be shown on the page, and is in the feature\'s file list',()=>{
 const manifest=JSON.parse(read('manifest.json')),open=new Set(manifest.web_accessible_resources.flatMap(r=>r.resources)),features=read('features.js');
 for(const id of Object.keys(KITS)){
  const css=read(`themes/${id}/theme.css`),named=new Set([...css.matchAll(/url\((room-[\w-]+\.webp)\)/g)].map(m=>`themes/${id}/${m[1]}`));
  for(const name of Object.keys(KITS[id].cloths))named.add(KITS[id].base+name+'.webp');
  if(GRADES[id])for(const light of lights(id))for(const name of ['back','things'])named.add(GRADES[id].base+light+name+'.webp');
  assert.ok(named.size>8);
  for(const file of named){assert.ok(fs.existsSync(path.join(X,file)),file);assert.ok(open.has(file)||[...open].some(p=>p.endsWith('*')&&file.startsWith(p.slice(0,-1))),file+' in the manifest');assert.ok(features.includes(`"${file}"`),file+' in features.js');}
  const used=new Set([...css.matchAll(/url\(#pr-(\w+)(-d)?\)/g)].map(m=>(assert.ok(!m[2]||KITS[id].hours,m[0]),m[1])));for(const name of used)assert.ok(Object.hasOwn(KITS[id].cloths,name),name);
  for(const file of fs.readdirSync(path.join(X,'themes',id)).filter(f=>/^(room|grades)-/.test(f)))assert.ok(named.has(`themes/${id}/${file}`),file+' is used');
 }
});
// ---- the Grades room: one picture of the wall and the bench, and the things laid on it
const Art=require('../extension/grade-impact-art.js');
function pen(){
 const log=[],stack=[];let m=[1,0,0,1,0,0];const mul=(a,b)=>[a[0]*b[0],0,0,a[3]*b[3],a[0]*b[4]+a[4],a[3]*b[5]+a[5]];
 return {log,save(){stack.push(m);},restore(){m=stack.pop();},translate(x,y){m=mul(m,[1,0,0,1,x,y]);},scale(x,y){m=mul(m,[x,0,0,y,0,0]);},clearRect(...a){log.push({hole:a});},
  drawImage(image,sx,sy,sw,sh,x,y,w,h){log.push({image,sx,sy,sw,sh,w,h,x0:Math.min(m[0]*x+m[4],m[0]*(x+w)+m[4]),x1:Math.max(m[0]*x+m[4],m[0]*(x+w)+m[4]),y0:Math.min(m[3]*y+m[5],m[3]*(y+h)+m[5]),y1:Math.max(m[3]*y+m[5],m[3]*(y+h)+m[5])});}};
}
const SIZES=[[320,780],[520,780],[640,780],[728,800],[820,780],[936,780],[980,864],[1100,900],[1320,780],[1400,1000],[1864,780],[2200,1100],[2560,1300],[3000,1400]];
// a webp picture's own width and height, from its first bytes
function measure(name){
 const b=fs.readFileSync(path.join(X,name)),kind=b.toString('latin1',12,16);
 if(kind==='VP8X')return [1+b.readUIntLE(24,3),1+b.readUIntLE(27,3)];
 if(kind==='VP8L'){const n=b.readUInt32LE(21);return [1+(n&0x3fff),1+(n>>>14&0x3fff)];}
 return [b.readUInt16LE(26)&0x3fff,b.readUInt16LE(28)&0x3fff];
}
test('every cloth lies at half its picture\'s size or less, the same both ways, and each picture list knows its own size',()=>{
 for(const kit of Object.values(KITS))for(const [name,[w,h]] of Object.entries(kit.cloths)){const [W,H]=measure(kit.base+name+'.webp');assert.ok(W>=w*2&&Math.abs(W/w-H/h)<.02,`${name}: ${W}x${H} for ${w}x${h}`);}
 for(const [id,g] of Object.entries(GRADES))for(const light of lights(id)){
  assert.deepEqual(measure(g.base+light+'back.webp'),[g.back[0]*g.k,g.back[1]*g.k],'the wall and the bench');
  const [w,h]=measure(g.base+light+'things.webp');for(const [name,[x,y,tw,th]] of Object.entries(g.at))assert.ok((x+tw)*g.k<=w&&(y+th)*g.k<=h,name);
 }
});
test('at every size the painted Grades room covers its page, and nothing in it is stretched',()=>{
 for(const [W,H] of SIZES)for(const scale of [1,1.5,2]){
  const page=pen(),plan=GRADES.starry,L=Art.layout(W,H),at=`${W}x${H}@${scale}`;compose(page,L,plan,{back:'back',things:'things'},scale);
  const back=page.log.filter(d=>d.image==='back'),things=page.log.filter(d=>d.image==='things');
  // every row and column of the page has wall or bench on it
  for(let y=1;y<H;y+=9)for(const x of [1,W/2,W-1])assert.ok(back.some(d=>d.x0<=x&&d.x1>=x&&d.y0<=y&&d.y1>=y),`${at}: bare at ${x},${y}`);
  for(const d of back){assert.ok(d.sx>=0&&d.sy>=0&&d.sx+d.sw<=plan.back[0]*plan.k+.01&&d.sy+d.sh<=plan.back[1]*plan.k+.01,at+': outside the picture');assert.ok(Math.abs(d.sw/d.w-plan.k)<.01&&Math.abs(d.sh/d.h-plan.k)<.01,at+': wall stretched');}
  // a thing may be drawn smaller, always by the same amount both ways (to half a pixel of the page)
  for(const d of things)assert.ok(Math.abs(d.w/d.sw-d.h/d.sh)*Math.max(d.sw,d.sh)<=1.6*Math.max(d.sw/d.sh,d.sh/d.sw)/scale,`${at}: stretched ${JSON.stringify(d)}`);
  assert.equal(page.log.filter(d=>d.hole).length,1);assert.deepEqual(page.log.find(d=>d.hole).hole,[L.wx,L.wy,L.ww,L.wh]);
 }
});
test('the window\'s case meets itself where it is cut, at every height',()=>{
 for(let H=640;H<=1300;H+=20)for(const W of [728,936,1864]){
  const page=pen(),L=Art.layout(W,H),name=L.wide?'winW':L.mid?'winM':'winS',[sx,sy,,h]=GRADES.starry.at[name],k=GRADES.starry.k;compose(page,L,GRADES.starry,{back:'back',things:'things'},1);
  const parts=page.log.filter(d=>d.image==='things'&&Math.abs(d.sx-sx*k)<.01&&d.sy>=sy*k-.01&&d.sy<(sy+h)*k);
  assert.equal(parts.length,2,`${W}x${H}`);assert.ok(Math.abs(parts[0].y1-parts[1].y0)<=1.01,`${W}x${H}: a gap of ${parts[1].y0-parts[0].y1}`);
 }
});
test('every thing lies on its sheet, clear of the others',()=>{
 for(const plan of Object.values(GRADES)){const all=Object.entries(plan.at);
  for(const [a,[x,y,w,h]] of all)for(const [b,[X,Y,WW,HH]] of all)if(a<b)assert.ok(x+w<=X||X+WW<=x||y+h<=Y||Y+HH<=y,a+' and '+b);}
});
test('the Grades room is painted once for a size, moves back in after a render, and stays drawn when a picture is missing',async()=>{
 global.ReserveGradeImpactArt=Art;global.chrome={runtime:{getURL:p=>p}};
 const p=page(),asked=[];let fail=false,size=[936,780];
 const el=()=>{const kids=[];const n={kids,isConnected:true,parentNode:null,style:{},dataset:{},attrs:{},setAttribute(k,v){this.attrs[k]=v;},hasAttribute(k){return k in this.attrs;},addEventListener(){},
  append(x){x.remove?.();x.parentNode=n;kids.push(x);},prepend(x){x.parentNode=n;kids.unshift(x);},remove(){const q=n.parentNode;if(q)q.kids.splice(q.kids.indexOf(n),1);n.parentNode=null;},querySelector(sel){for(const c of kids){if('.'+c.className===sel)return c;const d=c.querySelector?.(sel);if(d)return d;}return null;},getContext:()=>({...pen(),scale(){},set imageSmoothingQuality(v){}})};return n;};
 p.doc.createElement=(make=>tag=>tag==='template'?make(tag):el())(p.doc.createElement);
 p.win.Image=class{set src(v){asked.push(v);queueMicrotask(()=>fail?this.onerror():this.onload());}};
 let place=el();const svg={getAttribute:k=>size[k==='width'?0:1]},room={isConnected:true,querySelector:sel=>sel==='.gi-painted'?place:sel==='.gi-svg'?svg:null};
 const r=grades({container:p.container,win:p.win,doc:p.doc}),settle=()=>new Promise(d=>setTimeout(d,5));
 assert.equal(r.dress(undefined),false);assert.equal(asked.length,0);p.container.dataset.workspace='grades';r.dress(undefined);assert.equal(asked.length,2,'fetched as Grades opens');
 assert.equal(r.dress(room),true);await settle();const box=place.kids[0],plate=box.querySelector('.pr-plate');assert.ok(plate);assert.equal(p.container.dataset.prGrades,'on');assert.equal(asked.length,2);
 r.dress(room);await settle();assert.equal(box.querySelector('.pr-plate'),plate,'the same size: not painted again');
 place=el();r.dress(room);assert.equal(place.kids[0],box,'a holder made anew gets the painting back');
 size=[1320,780];r.dress(room);assert.equal(box.querySelector('.pr-plate'),plate,'the old one stays up');await settle();assert.notEqual(box.querySelector('.pr-plate'),plate);assert.equal(box.kids.filter(k=>k.className==='pr-plate').length,1);
 p.scene('maple');assert.equal(place.kids.length,0);assert.equal(p.container.dataset.prGrades,undefined);
 r.destroy();const q=grades({container:p.container,win:p.win,doc:p.doc});p.container.dataset.themeKit='starry';fail=true;q.dress(room);await settle();assert.equal(place.kids.length,0,'a missing picture: the drawn room');q.destroy();
 delete global.ReserveGradeImpactArt;delete global.chrome;
});
test('both rooms share one set of cloths; the last one to leave takes it down',()=>{
 const p=page(),a=create({container:p.container,win:p.win,doc:p.doc}),b=grades({container:p.container,win:p.win,doc:p.doc});
 a.cloths();b.cloths();assert.equal(p.shadow.children.length,1);a.destroy();assert.equal(p.shadow.children.length,1);b.destroy();assert.equal(p.shadow.children.length,0);
});
// ---- a scene with hours, whose window is a window of the moving train
function train(){
 const p=page('train'),attrs={},panes=[];
 Object.assign(p.container,{getAttribute:k=>attrs[k]??null,setAttribute(k,v){attrs[k]=v;},removeAttribute(k){delete attrs[k];}});Object.assign(p.container.dataset,{theme:'light',pageLand:'peaks',bandStage:'noon'});
 global.ReserveSceneThemes={stageAt:(id,land,stage)=>land==='peaks'?({morning:'noon',dusk:'night'})[stage]||stage:stage,
  glass(rd,box){const pane={live:true,box,destroy(){this.live=false;}};panes.push(pane);return pane;}};
 return {...p,attrs,panes,pass(bandStage){Object.assign(p.container.dataset,{bandStage});p.scene('train');}};
}
test('on the train a room has the light of the hour the land outside is painted in, and night in Dark',()=>{
 const p=train();try{
  const at=(stage,land='citadel')=>{Object.assign(p.container.dataset,{bandStage:stage,pageLand:land});return hourOf(p.container,'train');};
  assert.deepEqual(['morning','noon','sunset','dusk','night'].map(s=>at(s)),['day','day','sunset','dusk','night']);
  assert.equal(at('dusk','peaks'),'night','a land with no dusk of its own shows its night, and so does the room');
  Object.assign(p.container.dataset,{bandStage:'',roomStage:'sunset'});assert.equal(hourOf(p.container,'train'),'sunset','the banner put away: the hour by the clock');delete p.container.dataset.roomStage;
  p.container.dataset.theme='dark';assert.equal(at('noon'),'night');assert.equal(hourOf(p.container,'starry'),'');
 }finally{delete global.ReserveSceneThemes;}
});
test('the train\'s room lays the land of the day in its window, and only the light changes with the hour',()=>{
 const p=train();try{
  const r=create({container:p.container,win:p.win,doc:p.doc});assert.equal(r.dress(p.world),true);
  assert.equal(p.panes.length,1);assert.equal(p.view.children[0],p.panes[0].box);assert.equal(p.asks.size,0,'no film is read');assert.equal(p.attrs['data-pr-hour'],'day');
  const html=()=>p.shadow.children[0].html;assert.doesNotMatch(html(),/multiply/,'by day the cloths are as they were painted');
  p.pass('sunset');assert.equal(p.attrs['data-pr-hour'],'sunset');const lit=name=>/mix-blend-mode:multiply/.test(html().match(new RegExp(`<pattern id="pr-${name}".*?</pattern>`))[0]);assert.equal(lit('oak'),true);assert.equal(lit('oak-d'),false,'a panel is not lit by the hour');assert.equal(p.shadow.children.length,1);assert.equal(p.panes.length,1,'the window is the same window');
  p.panes[0].live=false;p.pass('night');assert.equal(p.panes.length,2,'the scene made anew: the window is hung again');
  const one=p.shadow.children[0];p.pass('night');assert.equal(p.shadow.children[0],one,'nothing new: nothing laid again');
  p.container.dataset.theme='dark';p.pass('night');assert.equal(lit('oak-d'),true,'in Dark a panel is dark as well');p.container.dataset.theme='light';
  p.scene('maple');assert.equal(p.view.children.length,0);assert.equal(p.panes[1].live,false);assert.equal(p.attrs['data-pr-hour'],undefined);
  r.destroy();
 }finally{delete global.ReserveSceneThemes;}
});
test('every hour of a scene has its light in the sheet and in the cloths',()=>{
 for(const [id,kit] of Object.entries(KITS))if(kit.hours){
  const css=read(`themes/${id}/theme.css`);
  for(const light of new Set(Object.values(kit.hours))){for(const room of ['rv-room','gi-room'])assert.ok(css.includes(`[data-pr-hour=${light}] .${room}`),`${id} ${light} ${room}`);if(light!=='day')assert.ok(kit.light[light],light);}
 }
});

test('Low graphics keeps a painted room whole: its window and the middle of it are pictures too',()=>{
 for(const id of Object.keys(KITS)){
  const css=read('themes/'+id+'/theme.css');
  for(const part of ['mid','view'])assert.ok(css.includes(`.rd.rd[data-theme-kit] .rv-world>.rv-l-${part}{display:block}`),id+' '+part);
 }
});
test('the ruled hand cuts its things true, tells the page when it is wanted, and leaves the loose hand as it was',()=>{
 require('../extension/review-deck-art.js');const Art=globalThis.ReserveReviewDeckArt,counts=[3,2,2,1,0,4,0,1];
 const all=()=>[Art.cardBox(counts,{salt:2}),Art.cardFace('front',1),Art.cardFace('back',2),Art.frame('paper',3,480),Art.frame('tag',4,96),Art.pile(0,{salt:0}),Art.pile(4,{salt:0}),Art.newCard(),Art.drawer(),Art.riser(3)];
 const loose=all();Art.hand(true);const ruled=all();
 for(const svg of ruled)assert.doesNotMatch(svg,/NaN|undefined/);
 assert.ok(loose[0].includes('Q'));assert.ok(!ruled[0].includes('Q'),'no line of a box bows');assert.ok(!ruled[1].includes('Q')&&!ruled[3].includes('Q'));
 assert.equal((ruled[5].match(/<path /g)||[]).length,4,'the place of the first finished card: its four corners');
 for(const point of ['L10 42L','L130 42L','L130 90L','L10 90L'])assert.ok(ruled[5].includes(point),point);
 assert.match(ruled[6],/M10 42L130 42L130 90L10 90Z/,'and the first card lies on them');
 Art.hand(false);assert.deepEqual(all(),loose,'nothing of the ruled hand is kept');
 // the page draws its own things again only when the scene that has just come wants the other hand: it is told of every change
 const p=page(),seen=[],r=create({container:p.container,win:p.win,doc:p.doc,onScene:()=>seen.push(p.container.dataset.themeKit)});r.dress(p.world);
 p.scene('newyear');p.scene('');p.scene('newyear');p.scene('starry');assert.deepEqual(seen,['newyear','','newyear','starry']);
 assert.deepEqual(['newyear','starry','train','','toString'].map(ruledOf),[true,false,false,false,false]);
});
test('the Grades room has the ruled hand too: straight stems, no tilt, square corners, and the loose hand as it was',()=>{
 const name=t=>{const f=()=>t;f.lines=()=>[t.slice(0,6),t.slice(6)];return f;};
 const row=(key,wd,o={})=>({key,wd,points:20,stamp:'20',f:null,name:name('Quiz '+key+' on limits'),meta:'Sat, Jan 2',line:'moves 14.2',aria:'a',valueText:'v',url:'#',linkLabel:'l',removeLabel:'r',day:'Sat',pts:'20 pts',cat:'Quizzes 30%',catName:'Quizzes',...o});
 const vm=(o={})=>({W:917,H:850,hour:12,dark:false,lo:60,hi:100,state:'ready',hidden:false,course:{id:'102'},bands:[{letter:'F',lo:0,hi:60},{letter:'D',lo:60,hi:70},{letter:'C',lo:70,hi:80},{letter:'B',lo:80,hi:90},{letter:'A',lo:90,hi:101}],current:95,currentText:'95.0',letter:'A',ghost:null,need:null,whatIf:null,rows:[row('1',64),row('2',52,{f:.8})],gradebook:'#',gradebookLabel:'g',title:'Calculus',grade:'A · 95.0%',roomLabel:'Calculus',ledgerText:'As Canvas reports it',...o});
 const all=()=>[Art.room(vm()),Art.room(vm({W:1500,H:980,ghost:{value:88,label:'88.0'}})),Art.module(vm({kind:'module',W:420,size:'m'}),[]),Art.strip(vm({kind:'strip',W:420,size:'m',maxWd:70,box:{title:'For 90+ you need',text:'97%'}}),[]),...['add','eraser','tick','cross'].map(Art.icon),Art.chip(3)].map(v=>JSON.stringify(v));
 const loose=all();Art.hand(true);const ruled=all();
 for(const svg of ruled)assert.doesNotMatch(svg,/NaN|undefined/);
 ruled.slice(0,4).forEach((svg,i)=>assert.notEqual(svg,loose[i],'drawing '+i+' is made again by the other hand'));
 const lean=svg=>[...svg.matchAll(/rotate\((-?[0-9.]+)/g)].filter(m=>Math.abs(m[1])>.001&&Math.abs(m[1])<12).length;
 assert.equal(lean(ruled[0]),0,'nothing hangs or lies aslant');
 Art.hand(false);assert.deepEqual(all(),loose,'nothing of the ruled hand is kept');
 assert.ok(GRADES.newyear&&GRADES.newyear.at===GRADES.starry.at,'the same things at the same places as in the other painted rooms');
});
