// Home beside the PDF reader: the cards' share of a column the window holds (workspace-arrange.js railHeights) and a
// press on a heading (railPress). The column never scrolls: open cards share it, the rest fold to their headings.
// Which layout Home takes beside the reader, and when the column is held for Edit Home (railMode).
'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const A=require('../extension/workspace-arrange.js');
const CARDS=[{key:'help',head:44,natural:300},{key:'context',head:84,natural:900},{key:'work',head:46,natural:2000,cuts:[60,120,180,240,300,360]},{key:'reader',head:56,natural:480},{key:'week',head:52,natural:170},{key:'timer',head:52,natural:330},{key:'notes',head:52,natural:270}];
const total=(plan,gap=10)=>Object.values(plan.sizes).reduce((a,b)=>a+b,0)+gap*(Object.keys(plan.sizes).length-1);

test('the column is never taller than the window gives it; open cards get at least 180, folded ones their heading',()=>{
 for(const height of [852,720,552]){
  const plan=A.railHeights({height,cards:CARDS,open:['work']});
  assert.ok(plan.fits,'fits at '+height);assert.ok(total(plan)<=height,'within '+height+': '+total(plan));
  for(const key of plan.open){const card=CARDS.find(c=>c.key===key);assert.ok(plan.sizes[key]>=Math.min(card.natural,180)-40,key+' open at '+plan.sizes[key]);}
  for(const key of plan.folded)assert.equal(plan.sizes[key],CARDS.find(c=>c.key===key).head);
  assert.ok(plan.open.includes('work'),'the card asked for first stays open at '+height);
 }
 // six cards with these headings: three open at 900; at 600 at least the one asked for
 assert.ok(A.railHeights({height:852,cards:CARDS.slice(1),open:['work']}).open.length>=3);
 assert.ok(A.railHeights({height:552,cards:CARDS.slice(1),open:['work']}).open.includes('work'));
});

test('a short card takes only what it needs and hands the rest to the others',()=>{
 const plan=A.railHeights({height:740,cards:CARDS,open:['week','notes']});
 assert.equal(plan.sizes.week,170);
 assert.ok(plan.sizes.notes>=180&&plan.sizes.notes<=270);
});

test('a card cut short ends on a row: the lowest clean place its share reaches',()=>{
 const plan=A.railHeights({height:700,cards:CARDS,open:['work']});
 const work=CARDS.find(c=>c.key==='work'),body=plan.sizes.work-work.head;
 assert.ok(work.cuts.includes(body),'the visible part ends on a row: '+body);
});

test('one card can have the whole column; the others keep their headings',()=>{
 const plan=A.railHeights({height:700,cards:CARDS,full:'reader'});
 assert.deepEqual(plan.open,['reader']);assert.ok(total(plan)<=700);
 assert.equal(plan.sizes.reader,640-(44+84+46+52*3),'it has all the column but the other headings');
});

test('a press on a folded heading opens it first in line; on an open one folds it and keeps it folded',()=>{
 let state={open:['work'],shut:[],full:''};
 state=A.railPress(state,'notes',false);assert.deepEqual(state.open,['notes','work']);
 let plan=A.railHeights({height:552,cards:CARDS,...state});assert.ok(plan.open.includes('notes'));
 state=A.railPress(state,'help',true);assert.deepEqual(state.shut,['help']);
 plan=A.railHeights({height:900,cards:CARDS,...state});assert.ok(!plan.open.includes('help'),'a folded card stays folded while others fit');
 state=A.railPress({...state,full:'work'},'work',true);assert.equal(state.full,'');
});

test('with a tray, headings that do not fit wait in it by name; the column never runs on and the open card keeps its least',()=>{
 for(const height of [250,300,400,552]){
  const plan=A.railHeights({height,cards:CARDS,open:['work'],tray:34});
  assert.ok(plan.fits,'fits at '+height);assert.ok(plan.open.includes('work'));
  const shown=Object.keys(plan.sizes);assert.ok(total(plan)+(plan.tray?plan.tray+10:0)<=height,'with the tray within '+height);
  for(const key of plan.tucked)assert.ok(!shown.includes(key),key+' is in the tray, not the column');
  assert.equal(shown.length+plan.tucked.length,CARDS.length,'every card is somewhere');
  // (its least, less at most one of its rows when it is cut to end on a row: the test's rows are 60 apart)
  assert.ok(plan.sizes.work+60>=180,'the open card keeps its least at '+height+': '+plan.sizes.work);
  // the tray takes the last of the column first
  if(plan.tucked.length)assert.equal(plan.tucked[plan.tucked.length-1],'notes');
 }
 // tall enough: no tray at all
 assert.deepEqual(A.railHeights({height:852,cards:CARDS,open:['work'],tray:34}).tucked,[]);
 // a card pressed in the tray comes into the column, first in line
 const pressed=A.railPress({open:['work'],shut:[],full:''},'notes',false);
 const plan=A.railHeights({height:400,cards:CARDS,...pressed,tray:34});assert.ok(plan.open.includes('notes')&&!plan.tucked.includes('notes'));
});

test('a card with a composer or toolbar round its list opens only with room for its list too',()=>{
 // Up next: heading 84, a reminder box and count of 80 round the list; Help: heading 44, its toolbar 110
 const cards=[{key:'help',head:44,natural:600,chrome:-30,tools:110},{key:'work',head:84,natural:2000,chrome:80},{key:'notes',head:52,natural:270}];
 const plan=A.railHeights({height:420,cards,open:['work','help']});
 assert.ok(plan.open.includes('work'));
 assert.ok(plan.sizes.work>=84+80+160-60,'Up next shows rows of its list: '+plan.sizes.work);
 assert.ok(!plan.open.includes('help'),'Help waits folded rather than open with no room under its toolbar');
 // with room for both, both open, each with its list
 const tall=A.railHeights({height:760,cards,open:['work','help']});
 assert.ok(tall.open.includes('work')&&tall.open.includes('help'));assert.ok(tall.sizes.help>=44+110+160);
});

test('with a tray, a card in a very short column ends above the names, never under them',()=>{
 for(const height of [150,200,240]){
  const plan=A.railHeights({height,cards:CARDS,open:['context'],tray:64});
  assert.ok(plan.fits,'fits at '+height);
  assert.ok(total(plan)+plan.tray+10<=height,'column and tray within '+height+': '+total(plan)+'+'+plan.tray);
 }
});

test('a window too short for the headings keeps one card usable and says the column runs on',()=>{
 const plan=A.railHeights({height:300,cards:CARDS});
 assert.equal(plan.open.length,1);assert.equal(plan.fits,false);const card=CARDS.find(c=>c.key===plan.open[0]);assert.ok(plan.sizes[card.key]>=card.head+72);
});
test('Home beside the reader: one column on Home, the band along the bottom, and a page that scrolls while Edit Home is open',()=>{
 const M=o=>A.railMode({open:true,place:'right',home:true,...o}).next;
 assert.equal(A.railMode({open:false,home:true}).next,'');
 for(const place of ['right','left','float'])assert.equal(M({place}),'column');
 assert.equal(M({place:'bottom'}),'band');assert.equal(M({place:'bottom',editing:true}),'band');
 for(const place of ['right','left','float'])assert.equal(M({place,editing:true}),'page');
 assert.equal(M({home:false}),'page');assert.equal(M({home:false,editing:true}),'page');
});
test('the column gives way to Edit Home and comes back on Done; any other change lets go of it',()=>{
 const S=(mode,o)=>A.railMode({open:true,place:'right',home:true,mode,...o});
 assert.deepEqual(S('column',{editing:true}),{next:'page',hold:'out'});
 assert.deepEqual(S('page',{held:true}),{next:'column',hold:'back'});
 assert.deepEqual(S('page',{held:true,editing:true}),{next:'page',hold:''});
 // (not editing: another page of Home, or the column coming in for the first time)
 assert.deepEqual(S('column',{home:false}),{next:'page',hold:''});
 assert.deepEqual(S('page',{}),{next:'column',hold:''});assert.deepEqual(S('',{}),{next:'column',hold:''});
 // (the reader closed, or moved to the bottom, while Edit Home was open)
 assert.deepEqual(A.railMode({open:false,mode:'page',held:true,editing:true}),{next:'',hold:''});
 assert.deepEqual(S('page',{place:'bottom',held:true,editing:true}),{next:'band',hold:''});
});

// ---- the column itself (dashboard.js createPdfRail, lifted out of the file as it is) on a small stand-in of Home: what it
// leaves when the reader closes, Home put away behind Canvas's own page, a room over Home, a name pressed in the tray ----
const fs=require('node:fs'),path=require('node:path');
const RAIL_SRC=(()=>{const s=fs.readFileSync(path.join(__dirname,'../extension/dashboard.js'),'utf8'),a=s.indexOf('  const RAIL_ON='),b=s.indexOf("  // The course bar's fit");assert.ok(a>0&&b>a,'createPdfRail is in dashboard.js');return s.slice(a,b);})();
const makeRail=new Function('root',RAIL_SRC+'\nreturn createPdfRail;')({});
// (the few selectors the column uses: tag, .class, [attr], [attr="v"], :not(), :disabled, :scope, descendant and child)
function compound(src){
 const tests=[];let s=src.trim(),m=/^[a-zA-Z][\w-]*/.exec(s);
 if(m){const tag=m[0].toUpperCase();tests.push(e=>e.tagName===tag);s=s.slice(m[0].length);}
 while(s){
  if((m=/^\.([\w-]+)/.exec(s))){const c=m[1];tests.push(e=>e.classList.contains(c));}
  else if((m=/^\[([\w-]+)(?:=("?)([^"\]]*)\2)?\]/.exec(s))){const name=m[1],val=m[3],has=m[0].includes('=');tests.push(e=>{const v=e.getAttribute(name);return has?v===val:v!=null;});}
  else if((m=/^:not\(([^()]*)\)/.exec(s))){const inner=compound(m[1]);tests.push(e=>!inner(e));}
  else if((m=/^:disabled/.exec(s)))tests.push(e=>!!e.disabled);
  else throw Error('a selector the stand-in does not know: '+src);
  s=s.slice(m[0].length);
 }
 return e=>tests.every(t=>t(e));
}
const steps=sel=>{const out=[];let comb=' ';for(const t of sel.trim().replace(/\s*>\s*/g,' > ').split(/\s+/)){if(t==='>'){comb='>';continue;}out.push({scope:t===':scope',pred:t===':scope'?null:compound(t),comb});comb=' ';}return out;};
function fits(el,list,i,scope){
 const st=list[i];if(st.scope?el!==scope:!st.pred(el))return false;if(i===0)return true;
 if(st.comb==='>')return !!el.parentElement&&fits(el.parentElement,list,i-1,scope);
 for(let p=el.parentElement;p;p=p.parentElement)if(fits(p,list,i-1,scope))return true;return false;
}
const anyOf=(el,sel,scope)=>sel.split(',').some(one=>{const list=steps(one);return fits(el,list,list.length-1,scope);});
const camel=name=>name.slice(5).replace(/-([a-z])/g,(_,c)=>c.toUpperCase());
class El{
 constructor(tag){this.tagName=tag.toUpperCase();this.children=[];this.parentElement=null;this.dataset={};this.style={};this.attrs=new Map();this.hidden=false;this.className='';this.box={left:0,top:0,width:0,height:0};this.scrollTop=0;this.scrollHeight=0;this.clientHeight=0;this.clientTop=0;this.on=new Map();this.html='';this.textContent='';}
 get classList(){const el=this,list=()=>el.className.split(/\s+/).filter(Boolean);return {contains:c=>list().includes(c),add:(...c)=>{el.className=[...new Set([...list(),...c])].join(' ');},remove:(...c)=>{el.className=list().filter(x=>!c.includes(x)).join(' ');},toggle:(c,force)=>{const on=force===undefined?!list().includes(c):!!force;el.className=(on?[...new Set([...list(),c])]:list().filter(x=>x!==c)).join(' ');return on;}};}
 getAttribute(n){if(n==='hidden')return this.hidden?'':null;if(n==='class')return this.className;if(n.startsWith('data-'))return this.dataset[camel(n)]??null;return this.attrs.get(n)??null;}
 setAttribute(n,v){if(n==='hidden')this.hidden=true;else if(n==='class')this.className=String(v);else if(n.startsWith('data-'))this.dataset[camel(n)]=String(v);else this.attrs.set(n,String(v));}
 hasAttribute(n){return this.getAttribute(n)!=null;}
 removeAttribute(n){if(n==='hidden')this.hidden=false;else if(n.startsWith('data-'))delete this.dataset[camel(n)];else this.attrs.delete(n);}
 toggleAttribute(n,force){const on=force===undefined?!this.hasAttribute(n):!!force;if(on)this.setAttribute(n,'');else this.removeAttribute(n);return on;}
 append(...nodes){for(const n of nodes){n.remove();n.parentElement=this;this.children.push(n);}}
 appendChild(n){this.append(n);return n;}
 remove(){const p=this.parentElement;if(p){p.children=p.children.filter(x=>x!==this);this.parentElement=null;}}
 replaceChildren(...nodes){for(const c of this.children)c.parentElement=null;this.children=[];this.append(...nodes);}
 get firstElementChild(){return this.children[0]||null;}
 set innerHTML(v){this.html=v;this.replaceChildren();if(/rd-rail-thumb/.test(v)){const g=new El('g');g.className='rd-rail-thumb';this.append(g);}}
 get innerHTML(){return this.html;}
 getRootNode(){let e=this;while(e.parentElement)e=e.parentElement;return e;}
 get isConnected(){return !!this.getRootNode().isRoot;}
 addEventListener(t,fn){(this.on.get(t)||this.on.set(t,new Set()).get(t)).add(fn);}
 removeEventListener(t,fn){this.on.get(t)?.delete(fn);}
 count(t){return this.on.get(t)?.size||0;}
 fire(t,event){for(const fn of [...(this.on.get(t)||[])])fn(event);}
 getBoundingClientRect(){const b=this.box;return {left:b.left,top:b.top,width:b.width,height:b.height,right:b.left+b.width,bottom:b.top+b.height,x:b.left,y:b.top};}
 getClientRects(){for(let e=this;e;e=e.parentElement)if(e.hidden)return [];return [this.getBoundingClientRect()];}
 all(){const out=[];const walk=n=>{for(const c of n.children){out.push(c);walk(c);}};walk(this);return out;}
 querySelectorAll(sel){return this.all().filter(e=>anyOf(e,sel,this));}
 querySelector(sel){return this.querySelectorAll(sel)[0]||null;}
 matches(sel){return anyOf(this,sel,null);}
 closest(sel){for(let e=this;e;e=e.parentElement)if(e.isRoot!==true&&anyOf(e,sel,null))return e;return null;}
 focus(){this.getRootNode().activeElement=this;}
}
// Home with its four cards (the default layout) in a shadow root, the reader beside it on the right; `foot` is the room's
// foot (a short window gives the column a tray)
function railRig({foot=900}={}){
 const frames=new Map(),observers=[],watchers=[],winOn=new Map();let id=0;
 const shadow=new El('#shadow');shadow.isRoot=true;shadow.activeElement=null;
 const html=new El('html');html.isRoot=true;
 const panel=new El('div');panel.id='reserve-pdf-host';panel.dataset.place='right';panel.dataset.room='0,0,360,'+foot;
 const store=new Map();let reading=false;
 const win={innerWidth:1707,innerHeight:foot,scrollX:0,scrollY:0,scrollTo(x,y){win.scrollX=x;win.scrollY=y;},
  requestAnimationFrame:fn=>{frames.set(++id,fn);return id;},cancelAnimationFrame:n=>frames.delete(n),
  getComputedStyle:()=>({paddingBottom:'0px',borderBottomWidth:'0px',rowGap:'10px',lineHeight:'normal',overflowY:'visible',overflowX:'visible',visibility:'visible'}),
  addEventListener(t,fn){(winOn.get(t)||winOn.set(t,new Set()).get(t)).add(fn);},removeEventListener(t,fn){winOn.get(t)?.delete(fn);},
  ResizeObserver:class{constructor(cb){this.cb=cb;this.seen=new Set();observers.push(this);}observe(n){this.seen.add(n);}unobserve(n){this.seen.delete(n);}disconnect(){this.seen.clear();}},
  MutationObserver:class{constructor(cb){this.cb=cb;this.targets=[];watchers.push(this);}observe(t,o){this.targets.push({t,o});}disconnect(){this.targets=[];}},
  sessionStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,String(v))}};
 const doc={documentElement:html,defaultView:win,hidden:false,getElementById:x=>x==='reserve-pdf-host'&&reading?panel:null,createElement:t=>new El(t),
  createTreeWalker:()=>({nextNode:()=>null}),createRange:()=>({selectNodeContents(){},getClientRects:()=>[]})};
 const container=new El('div');container.className='rd';container.dataset.workspace='work';container.dataset.theme='light';container.ownerDocument=doc;container.box={left:0,top:50,width:360,height:foot-50};
 const shell=new El('div');shell.className='rd-shell';const ws=new El('div');ws.className='rd-workspace';const desk=new El('div');desk.className='rd-main rd-desk';desk.box={left:8,top:120,width:344,height:foot-140};
 const nodes={},bodies={};
 ['help','context','work','reader'].forEach((key,i)=>{
  const node=new El('section');node.dataset.arrangeKey=key;node.box={left:8,top:120+i*70,width:344,height:60};
  const head=new El('header');head.setAttribute('data-arrange-head','');head.box={left:8,top:120+i*70,width:344,height:40};
  const body=new El('div');body.className=key==='work'?'rd-assignment-list':'rd-widget-body';body.box={left:8,top:164+i*70,width:344,height:key==='work'?200:16};
  body.clientHeight=key==='work'?200:16;body.scrollHeight=key==='work'?2000:16;
  node.append(head,body);desk.append(node);nodes[key]=node;bodies[key]=body;
 });
 ws.append(desk);shell.append(ws);container.append(shell);shadow.append(container);
 const rail=makeRail(container,{env:win,Arrange:A,getSettings:()=>({}),onChange(){}});
 const flush=(most=60)=>{for(let n=0;frames.size&&n<most;n++){const [k,fn]=frames.entries().next().value;frames.delete(k);fn(16*n);}};
 const step=()=>{for(const [k,fn] of [...frames]){frames.delete(k);fn(0);}};
 const room=()=>{for(const fn of [...(winOn.get('reserve-pdf-room')||[])])fn();};
 return {rail,win,doc,html,shadow,container,shell,ws,desk,nodes,bodies,panel,flush,step,
  open(){reading=true;room();flush();},close(){reading=false;room();flush();},show(){reading=true;room();},
  layer:()=>shadow.children.find(n=>n.classList.contains('rd-rail-layer'))||null,
  sheet:()=>shadow.children.find(n=>n.tagName==='STYLE')?.textContent||'',
  watched:()=>observers.flatMap(o=>[...o.seen]).filter(n=>n!==container),
  sized:target=>{for(const o of observers)if(o.seen.has(target))o.cb([{target}]);},
  changed:()=>{for(const w of watchers)if(w.targets.some(x=>x.t===container))w.cb([{type:'attributes'}]);}};
}
test('closing the reader takes back every scroll watch the column gave the cards (F6)',()=>{
 const r=railRig();
 try{
  r.open();const list=r.bodies.work;
  assert.equal(r.html.classList.contains('reserve-pdf-rail'),true,'the column is in');
  assert.equal(list.count('scroll'),1,'the long list is watched once');
  for(let k=0;k<3;k++){
   r.close();assert.equal(list.count('scroll'),0,'closed: nothing is left on the list');
   r.open();assert.equal(list.count('scroll'),1,'open again: one watch, not one more each time');
  }
 }finally{r.rail.destroy();}
});
test('the cards are watched for size from the moment the reader opens, and no longer once it closes, with no render of Home in between (F6)',()=>{
 const r=railRig();
 try{
  r.open();assert.ok(r.watched().includes(r.bodies.work)&&r.watched().includes(r.desk),'open: the column and its lists are watched');
  r.close();assert.equal(r.watched().length,0,'closed: nothing is watched');
 }finally{r.rail.destroy();}
});
test('what was measured of the column is measured again when it comes back: a tray that took two rows does not keep them (F10)',()=>{
 const r=railRig({foot:462}),fresh=railRig({foot:462});
 // (the first layout after the reader opens, before the column's own second look has corrected anything)
 const first=rig=>{rig.show();rig.step();return rig.sheet();};
 try{
  r.open();const tray=r.layer().querySelector('.rd-rail-tray');assert.ok(tray&&!tray.hidden,'a short window puts cards in the tray');
  // the names took two rows as drawn (a larger font, longer names): the column gives the tray two rows
  tray.children.forEach((b,i)=>{b.box={left:8,top:400+i*30,width:160,height:26};});
  r.rail.sync();r.flush();const two=r.sheet();
  r.close();
  // at the same width, the names on one row again: the column that comes back is a column seen for the first time
  const once=first(fresh);assert.notEqual(two,once,'two rows of names change the column');
  assert.equal(first(r),once,'the reader opened again: the tray is measured again, not kept at two rows');
 }finally{r.rail.destroy();fresh.rail.destroy();}
});
test('a tray measured again and again while the reader was open measures again when it comes back (F10)',()=>{
 const r=railRig({foot:462});
 // (the names as drawn: side by side on one row, or one under another)
 const rows=n=>{r.layer().querySelector('.rd-rail-tray').children.forEach((b,i)=>{b.box={left:8+(n===1?i*110:0),top:400+(n===1?0:i*30),width:100,height:26};});r.rail.sync();r.flush();return r.sheet();};
 try{
  r.open();const more=rows(3),one=rows(1);assert.notEqual(more,one,'the rows the names take change the column');
  rows(3);rows(1);// (four tries: for this width the tray keeps what it has)
  r.close();r.open();
  assert.equal(rows(3),more,'opened again: names one under another give the tray its rows again');
 }finally{r.rail.destroy();}
});
test('what was measured of the column is measured again when it comes back: the line a list ends on is found again (F10)',()=>{
 // (a control in the long list crosses the card's foot as drawn, `d` above it: the card ends at the control's top)
 const rig=d=>{const r=railRig(),b=new El('button');b.box={left:16,top:504-d,width:80,height:20};r.bodies.work.append(b);return {r,b};};
 const a=rig(10),fresh=rig(15),plain=railRig();
 try{
  plain.open();fresh.r.open();a.r.open();const before=a.r.sheet();
  assert.notEqual(before,plain.sheet(),'a line across the foot trims the card');assert.notEqual(before,fresh.r.sheet(),'by as much as it crosses');
  // (between: the list changed and the control crosses higher up; the window and the column are as they were)
  a.r.close();a.b.box={left:16,top:489,width:80,height:20};a.r.open();
  assert.equal(a.r.sheet(),fresh.r.sheet(),'opened again: the card ends where its list now crosses, as a column seen for the first time');
  // (and when nothing crosses any more, nothing is trimmed)
  a.r.close();a.b.remove();a.r.open();assert.equal(a.r.sheet(),plain.sheet(),'nothing crossing: the card is not trimmed');
 }finally{plain.rail.destroy();fresh.r.rail.destroy();a.r.rail.destroy();}
});
test('Home put away behind Canvas\'s own page lets that page scroll beside the reader; shown again, the column is back (F2)',()=>{
 const r=railRig();
 try{
  r.win.scrollTo(0,400);r.open();assert.equal(r.html.classList.contains('reserve-pdf-rail'),true);assert.equal(r.win.scrollY,0);
  r.shadow.hidden=true;r.sized(r.container);r.flush();
  assert.equal(r.html.classList.contains('reserve-pdf-rail'),false,'Canvas\'s page is no longer held');
  assert.equal(r.container.dataset.pdfRail,undefined);assert.equal(r.layer().hidden,true);
  assert.equal(r.win.scrollY,0,'Canvas\'s page is not moved to where Home was');
  r.shadow.hidden=false;r.sized(r.container);r.flush();
  assert.equal(r.html.classList.contains('reserve-pdf-rail'),true,'shown again, the column is back');assert.equal(r.container.dataset.pdfRail,'column');assert.equal(r.layer().hidden,false);
  r.close();assert.equal(r.win.scrollY,400,'the reader closed gives Home its scroll from before the reader');
  // (the reader closed while Home is away: shown again, nothing of the column comes back)
  r.win.scrollTo(0,0);r.open();r.shadow.hidden=true;r.sized(r.container);r.close();r.shadow.hidden=false;r.sized(r.container);r.flush();
  assert.equal(r.html.classList.contains('reserve-pdf-rail'),false);assert.equal(r.container.dataset.pdfRail,undefined);
  // (and the scroll that opening kept is let go: the next reader gives back Home's scroll from just before it)
  r.win.scrollTo(0,250);r.open();assert.equal(r.win.scrollY,0);r.close();assert.equal(r.win.scrollY,250);
 }finally{r.rail.destroy();}
});
test('a room over Home (Review, Grade impact) has none of the column\'s presses over it; folded away, they are back (F3)',()=>{
 const r=railRig();
 try{
  r.open();const L=r.layer();assert.equal(L.hidden,false);assert.ok(L.querySelectorAll('.rd-rail-press').some(b=>!b.hidden),'the column\'s presses are shown');
  // (as dashboard.js makes it: the rooms' own place in the shell, .rd-roomhost, and the room's layer in it)
  const host=new El('div');host.className='rd-roomhost';r.shell.append(host);
  const room=new El('div');room.className='rd-roomlayer';room.dataset.state='spare';host.append(room);r.changed();r.flush();
  assert.equal(L.hidden,false,'a room built ahead of time, unseen, changes nothing');
  room.dataset.state='open';r.changed();
  assert.equal(L.hidden,true,'the room shown: the presses go at once');
  r.rail.sync();r.flush();assert.equal(L.hidden,true,'and stay away while the room is up');
  room.dataset.state='leaving';r.changed();r.flush();
  assert.equal(L.hidden,false,'the room folded: the presses are back');
  room.dataset.state='open';r.changed();room.remove();r.changed();r.flush();
  assert.equal(L.hidden,false,'the room taken away at once: the presses are back');
 }finally{r.rail.destroy();}
});
test('a name pressed in the tray from the keyboard leaves focus on the card it opened (F9)',()=>{
 const r=railRig({foot:462});
 try{
  r.open();const L=r.layer(),tuck=L.querySelector('.rd-rail-tray .rd-rail-tuck');
  assert.ok(tuck,'a short window puts cards in the tray');const key=tuck.dataset.key;
  tuck.focus();L.fire('click',{target:tuck});r.flush();
  const now=r.shadow.activeElement;
  assert.ok(now&&now.isConnected&&!now.closest('[hidden]'),'focus is on a control that is still there');
  assert.equal(now.dataset.key,key,'the press of the card that opened');assert.equal(now.classList.contains('rd-rail-press'),true);
 }finally{r.rail.destroy();}
});
test('with the courses across the top, closing the reader gives the shell back its scroll (F5)',()=>{
 const r=railRig();
 try{
  r.container.dataset.courseNavigation='topbar';r.shell.scrollTop=600;
  r.open();r.shell.scrollTop=0;// (beside the reader the shell does not scroll: responsive-layout.css)
  r.close();assert.equal(r.shell.scrollTop,600);
  assert.match(fs.readFileSync(path.join(__dirname,'../extension/responsive-layout.css'),'utf8'),/\.rd\[data-pdf-rail=column\]\[data-course-navigation=topbar\] \.rd-shell \{height:auto!important;overflow-y:visible!important;margin-bottom:0;padding-bottom:20px\}/,'and the last card\'s frame is not cut at the page\'s end');
 }finally{r.rail.destroy();}
});

// The layer with the tray, the presses and the scroll edges hangs beside .rd, where no scene's colours reach it: it is given them.
test('in a scene the cards\' tray, presses and scroll edges wear that scene; on the plain page they are the house paper again',()=>{
 const r=railRig({foot:462}),vars={'--rd-surface':'#1a150d','--rd-ink':'#f6eedb','--rd-line-strong':'rgba(214,172,98,.42)','--rd-accent':'#e9b246','--rd-pen-line':'url("data:,wire")','--rd-nav-shape':' square','--rd-bar-slip':'#c08f3c'};
 try{
  const plain=r.win.getComputedStyle;let kit={};r.win.getComputedStyle=el=>({...plain(el),getPropertyValue:name=>el===r.container?kit[name]||'':''});
  const style=layer=>{if(layer.style.setProperty)return;Object.defineProperties(layer.style,{setProperty:{value(k,v){this[k]=v;}},removeProperty:{value(k){delete this[k];}}});};
  r.open();const layer=r.layer(),edge=()=>layer.querySelectorAll('.rd-rail-edge').map(e=>e.html).join('');style(layer);
  assert.equal(layer.dataset.scene,undefined);assert.match(edge(),/stroke="#C9C5BA"/);assert.equal(layer.style['--rail-paper'],undefined);
  // a scene is put on: its sheet is not there yet, then it is (the attribute the scene sets when its sheet has come)
  r.container.dataset.themeKit='newyear';r.sized(r.desk);r.flush();assert.equal(layer.dataset.scene,undefined,'nothing to wear yet: the house paper');
  kit=vars;r.container.dataset.themeKitReady='';r.sized(r.desk);r.flush();
  assert.equal(layer.dataset.scene,'square');assert.equal(layer.style['--rail-paper'],'#1a150d');assert.equal(layer.style['--rail-ink'],'#f6eedb');assert.equal(layer.style['--rail-pen'],'url("data:,wire")');assert.equal(layer.style['--rail-wire'],undefined);
  assert.match(edge(),/stroke="#C9C5BA"/,'a scene without a scroll bar colour of its own keeps the page\'s');
  kit={...vars,'--rd-nav-shape':'','--rd-bar-line':'#887744'};r.container.dataset.themeKit='sea';r.sized(r.desk);r.flush();
  assert.equal(layer.dataset.scene,'pen');assert.match(edge(),/stroke="#887744"/);
  delete r.container.dataset.themeKit;delete r.container.dataset.themeKitReady;r.sized(r.desk);r.flush();
  assert.equal(layer.dataset.scene,undefined);assert.equal(layer.style['--rail-paper'],undefined);assert.match(edge(),/stroke="#C9C5BA"/);
  // a downloaded theme has its own paper too
  kit={'--rd-surface':'#222','--rd-ink':'#eee'};r.container.dataset.rdDataTheme='t1';r.sized(r.desk);r.flush();assert.equal(layer.dataset.scene,'pen');assert.equal(layer.style['--rail-paper'],'#222');
 }finally{r.rail.destroy();}
 const css=fs.readFileSync(path.join(__dirname,'../extension/responsive-layout.css'),'utf8').replace(/\r/g,'');
 for(const part of ['.rd-rail-tray {background:var(--rail-paper)','.rd-rail-tuck {color:var(--rail-ink)}','.rd-rail-press {color:var(--rail-ink);border-color:var(--rail-ink);border-image-source:var(--rail-pen);background-color:var(--rail-paper)'])assert.ok(css.includes('.rd-rail-layer[data-scene] '+part),part);
 assert.ok(css.indexOf('.rd-rail-layer[data-scene] .rd-rail-press {')>css.indexOf('.rd-rail-layer[data-theme=dark] .rd-rail-press {'),'after the dark page\'s own');
});

test('an open card that shows no more than its heading has no scroll grip hanging under its foot; with the dock the last card keeps its own foot',()=>{
 const r=railRig();
 try{
  r.open();const edge=()=>r.layer().querySelectorAll('.rd-rail-edge').find(e=>e.dataset.key==='work');assert.equal(edge().hidden,false,'a long list that shows 200px of itself');
  r.bodies.work.clientHeight=6;r.sized(r.desk);r.flush();assert.equal(edge().hidden,true);
  r.bodies.work.clientHeight=200;r.sized(r.desk);r.flush();assert.equal(edge().hidden,false);
 }finally{r.rail.destroy();}
 // (the dock's page is cut 16px above the window's foot; beside the reader the page is as tall as its cards)
 assert.match(fs.readFileSync(path.join(__dirname,'../extension/responsive-layout.css'),'utf8'),/\.rd\[data-pdf-rail=column\]\[data-course-navigation=dock\] \.rd-shell > \.rd-workspace \{clip-path:none!important\}/);
});

test('a short window beside the reader gives its height to the list: the greeting, Edit Home and the second reminder button step aside; the narrowest toolbar closes up',()=>{
 const css=fs.readFileSync(path.join(__dirname,'../extension/responsive-layout.css'),'utf8').replace(/\r/g,'');
 for(const [height,dock] of [[700,''],[780,'[data-course-navigation=dock]']]){
  const at=css.indexOf('@media (max-height:'+height+'px) {\n .rd[data-pdf-rail=column]'+dock);assert.ok(at>0,String(height));const block=css.slice(at,css.indexOf('\n}',at));
  for(const part of ['.rd-course-heading:not([data-titled])','.rd-course-heading[data-titled] > p','.rd-phone-composer','.rd-desk-toolbar > .rd-arrange-guide'])assert.ok(block.includes('.rd[data-pdf-rail=column]'+dock+'[data-workspace=work] ')&&block.includes(part),height+' '+part);
  assert.ok(!/capture|rd-work-heading\b/.test(block),'the reminder button in the card\'s heading stays');
 }
 // (both reminder buttons do the same)
 const view=fs.readFileSync(path.join(__dirname,'../extension/dashboard-view.js'),'utf8');assert.match(view,/action\('capture',icon\('plus'\)\+'Add reminder'/);assert.match(view,/action\('capture',`\$\{icon\('plus'\)\}<span>Add a reminder…<\/span>`,'aria-label="Add a reminder"','rd-phone-composer/);
 assert.match(css,/@container commands \(max-width:330px\) \{\n \.rd\[data-pdf-rail=column\] \.rd-toolbar > \.rd-tools \{gap:0!important;padding-inline:0!important\}/);
});

// Home as the narrow column beside the PDF reader has the drawer in a wide window: a pick or Escape closes it there too.
// The reading sheet's rules hold where it is a sheet: a narrow page (the window, or a side of Split), never Home beside the
// PDF reader; with the dock or the courses across the top it is a card in the page and covers nothing.
test('the drawer closes by the page\'s width; the reading sheet\'s rules hold only where it is a sheet',()=>{
 const fs=require('node:fs'),path=require('node:path'),src=fs.readFileSync(path.join(__dirname,'..','extension','dashboard.js'),'utf8');
 assert.ok(src.includes("const phone=()=>{if(container.dataset.pdfRail==='column')return false;const w=Number(root.ReservePageWidth?.())||0;return w>0?w<=600:"),'a narrow page, and not the column beside the PDF reader');
 assert.ok(src.includes("const sheet=()=>phone()&&!['dock','topbar'].includes(container.dataset.courseNavigation);"),'with the dock it is a card in the page');
 assert.ok(src.includes("readerOpen&&workspace==='work'&&sheet()&&!!workspaceNode.querySelector"),'only a sheet makes the rest of the page inert');
 assert.ok(src.includes("else if(readerOpen&&workspace==='work'&&sheet()&&"),'only a sheet closes when Tab leaves it');
 assert.ok(src.includes("const drawerWidth=()=>phone()||(w=>Number.isFinite(w)&&w>0&&w<=600)(root.ReservePageWidth?.());"),'the drawer follows the page\'s width');
 assert.ok(src.includes("const drawerOpen=()=>container.dataset.drawer==='open'&&drawerWidth();"));
 assert.equal(src.split('phone()').length-1,3,'phone() is asked by sheet(), Escape and the drawer\'s width, nowhere else');
});
