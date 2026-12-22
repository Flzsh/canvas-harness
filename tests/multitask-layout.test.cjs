// Multitask's layout engine: every operation, every preset, the fit and how it degrades, restoring bad input, and a
// property test over random operations and window sizes. Pure: no page. Run: node --test multitask-layout.test.cjs
const test=require('node:test'),assert=require('node:assert/strict');
const L=require('../extension/multitask-layout.js');

// ---------------------------------------------------------------- helpers
const deepFreeze=o=>{if(o&&typeof o==='object'&&!Object.isFrozen(o)){Object.freeze(o);for(const v of Object.values(o))deepFreeze(v);}return o;};
const desk=(ids,opts={})=>L.create({limit:opts.limit??4,panes:ids.map(x=>typeof x==='string'?{id:x,kind:'page',title:x}:x)});
const rects=(r)=>Object.fromEntries(r.panes.map(p=>[p.id,p]));
const shape=n=>!n?null:n.t==='slot'?(n.ids.length>1?`[${n.ids.join(',')}]`:n.ids[0]):`${n.t}(${n.kids.map(shape).join(' ')})`;
const sharesOf=n=>n.sizes.map(x=>Math.round(x*1000)/1000);
const roundTrip=s=>{const back=L.load(L.save(s));assert.equal(back.error,null);assert.deepEqual(back.fixes,[]);assert.deepEqual(back.state,s);};
// (an independent check of a fit: whole pixels, inside the desk, no overlaps, the areas add up to the desk, the
// minimums hold or `under` says why, every pane is shown once or hidden behind a shown one)
function check(r,s,W,H,minW,minH){
 const all=[...r.panes,...r.dividers];
 for(const q of all){
  for(const k of ['x','y','w','h'])assert.ok(Number.isInteger(q[k])&&q[k]>=0,`${q.id} ${k}=${q[k]}`);
  assert.ok(q.x+q.w<=W&&q.y+q.h<=H,`${q.id} leaves the desk`);
 }
 for(let i=0;i<all.length;i++)for(let j=i+1;j<all.length;j++){
  const a=all[i],b=all[j],ox=Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x),oy=Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y);
  assert.ok(ox<=0||oy<=0,`${a.id} overlaps ${b.id}`);
 }
 if(!s.root){assert.equal(r.panes.length,0);assert.ok(r.empty);return;}
 assert.equal(all.reduce((n,q)=>n+q.w*q.h,0),W*H,'the areas add up to the desk');
 const kindOf=id=>s.panes.find(p=>p.id===id).kind,minOf=(m,k)=>typeof m==='object'?(m[k]??m['*']):m;
 if(r.under)assert.equal(r.panes.length,1,'under: one pane fills the desk');
 else for(const p of r.panes){assert.ok(p.w>=minOf(minW,kindOf(p.id)),`${p.id} is ${p.w} wide`);assert.ok(p.h>=minOf(minH,kindOf(p.id)),`${p.id} is ${p.h} high`);}
 const shownIds=r.panes.map(p=>p.id),hiddenIds=r.hidden.map(h=>h.id);
 assert.deepEqual([...shownIds,...hiddenIds].sort(),s.panes.map(p=>p.id).sort(),'every pane once');
 for(const h of r.hidden)assert.ok(shownIds.includes(h.behind));
 assert.ok(shownIds.includes(s.focus),'the focused pane shows');
 assert.equal(new Set(r.dividers.map(d=>d.id)).size,r.dividers.length);
 if(r.fits)assert.ok(!r.collapsed.length&&!r.turned.length&&!r.under);
 // (no needless degrade: the saved tree is shown as it is exactly when its own minimum fits the window)
 if(!s.wide){
  const least=n=>{if(n.t==='slot')return [minOf(minW,kindOf(n.on)),minOf(minH,kindOf(n.on))];const m=n.kids.map(least),g=r.gap*(m.length-1);
   return n.t==='row'?[m.reduce((a,x)=>a+x[0],0)+g,Math.max(...m.map(x=>x[1]))]:[Math.max(...m.map(x=>x[0])),m.reduce((a,x)=>a+x[1],0)+g];};
  const [w,h]=least(s.root);assert.equal(r.fits,w<=W&&h<=H,`fits: the tree needs ${w}x${h} in ${W}x${H}`);
 }
 // (the fold order: never the focused pane, and every place still shown was focused more recently than any folded)
 const age=ids=>Math.min(...ids.map(id=>s.recent.indexOf(id)));
 for(const c of r.collapsed)assert.ok(!c.ids.includes(s.focus),'the focused pane never folds');
 if(r.collapsed.length){
  const oldest=Math.min(...r.collapsed.map(c=>age(c.ids)));
  for(const p of r.panes){const own=p.tabs.filter(id=>!p.folded.includes(id));if(!own.includes(s.focus))assert.ok(age(own)<oldest,`${p.id} shows though a more recent place folded`);}
 }
}
function invariants(s){
 const ids=s.panes.map(p=>p.id);
 assert.deepEqual([...s.recent].sort(),[...ids].sort(),'recent holds every pane once');
 assert.deepEqual([...L.order(s)].sort(),[...ids].sort(),'every pane has one place');
 assert.ok(s.panes.length<=s.limit);
 if(ids.length){assert.ok(L.shown(s).includes(s.focus),'the focused pane shows');assert.equal(s.recent[0],s.focus);}
 else{assert.equal(s.root,null);assert.equal(s.focus,null);}
 // the room a pane took names two different panes that are both here, and is left out when there is none
 if(s.took!==undefined){assert.ok(Array.isArray(s.took)&&s.took.length>0,'took is a list, never empty');const seen=new Set();for(const e of s.took){assert.ok(Array.isArray(e)&&e.length===2&&ids.includes(e[0])&&ids.includes(e[1])&&e[0]!==e[1],`took ${JSON.stringify(e)}`);assert.ok(!seen.has(e[0]),'one taking a pane');seen.add(e[0]);}}
}
const PLAN={minW:{page:520,pdf:380,'*':300},minH:290,gap:16};

// ---------------------------------------------------------------- the page's copy
test('the page gets it as globalThis.ReserveMultitaskLayout, with no module system',()=>{
 const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
 const env=vm.createContext({});vm.runInContext(fs.readFileSync(path.join(__dirname,'../extension/multitask-layout.js'),'utf8'),env);
 const api=env.ReserveMultitaskLayout;assert.equal(typeof api?.fit,'function');
 const f=api.fit(api.preset(api.create({panes:[{id:'A'},{id:'B'}]}),'side'),1366,768);
 assert.equal(JSON.stringify(f.panes.map(p=>[p.id,p.x,p.w])),'[["A",0,675],["B",691,675]]');
});

// ---------------------------------------------------------------- create, open
test('a new desk is empty, versioned and plain JSON; create can open panes in a row',()=>{
 const s=L.create();
 assert.deepEqual(s,{v:1,limit:4,panes:[],root:null,focus:null,recent:[],wide:false,next:1});
 assert.equal(L.create({limit:99}).limit,12);assert.equal(L.create({limit:0}).limit,1);assert.equal(L.create({limit:'x'}).limit,4);
 const d=desk(['A','B']);
 assert.equal(shape(d.root),'row(A B)');assert.equal(d.focus,'B');invariants(d);roundTrip(d);
 assert.deepEqual(L.fit(L.create(),800,600),{width:800,height:600,gap:16,panes:[],dividers:[],hidden:[],collapsed:[],turned:[],fits:true,under:false,wide:false,empty:true});
});

test('open beside another pane on every side; a split of the same direction takes the new pane in',()=>{
 let s=desk(['A']);
 s=L.open(s,'A','right',{id:'B'});assert.equal(shape(s.root),'row(A B)');assert.deepEqual(sharesOf(s.root),[.5,.5]);
 s=L.open(s,'B','bottom',{id:'C'});assert.equal(shape(s.root),'row(A col(B C))');
 s=L.open(s,'A','left',{id:'D'});assert.equal(shape(s.root),'row(D A col(B C))');
 assert.deepEqual(sharesOf(s.root),[.25,.25,.5],'D takes half of A’s share');
 assert.deepEqual(L.order(s),['D','A','B','C']);
 assert.equal(s.focus,'D');assert.deepEqual(s.recent.slice(0,2),['D','C']);
 // (the stable order puts a new pane just after the one it opened beside)
 assert.deepEqual(s.panes.map(p=>p.id),['A','D','B','C']);
 let t=desk(['A']);t=L.open(t,'A','top',{id:'B'});assert.equal(shape(t.root),'col(B A)');
 invariants(s);roundTrip(s);
});

test('open: a share, the desk’s own edge, a tab, without focus; refusals give back the same state',()=>{
 let s=desk(['A','B']);
 const w=L.open(s,'B','right',{id:'C'},{share:.25});assert.deepEqual(sharesOf(w.root),[.5,.375,.125]);
 const edge=L.open(s,null,'bottom',{id:'C'});assert.equal(shape(edge.root),'col(row(A B) C)');
 const edge2=L.open(s,null,'left',{id:'C'});assert.equal(shape(edge2.root),'row(C A B)');assert.deepEqual(sharesOf(edge2.root),[.333,.333,.333]);
 const tab=L.open(s,'A','tab',{id:'C'});assert.equal(shape(tab.root),'row([A,C] B)');assert.equal(tab.root.kids[0].on,'C');
 const quiet=L.open(s,'A','tab',{id:'C'},{focus:false});assert.equal(quiet.root.kids[0].on,'A');assert.equal(quiet.focus,'B');assert.equal(quiet.recent.at(-1),'C');
 // (an id is made when none is given or the given one is taken)
 const made=L.open(s,'A','right',{id:'A',kind:'pdf'});assert.equal(made.focus,'p1');assert.equal(L.pane(made,'p1').kind,'pdf');
 const made2=L.open(made,'p1','right',{});assert.equal(made2.focus,'p2');
 // refusals
 const full=desk(['A','B','C','D']);
 assert.equal(L.canOpen(full),false);assert.equal(L.open(full,'A','right',{}),full);
 assert.equal(L.open(s,'Z','right',{}),s);assert.equal(L.open(s,'A','middle',{}),s);assert.equal(L.open(null,'A','right',{}),null);
 // (content is cleaned: a script address never reaches a frame)
 const c=L.open(s,'A','right',{id:'C',kind:'Not A Kind',url:' javascript:alert(1)',title:'  T\nitle ',ref:{fileId:7}});
 assert.deepEqual(L.pane(c,'C'),{id:'C',kind:'page',url:'',ref:{fileId:7},title:'T itle'});
 for(const x of [w,edge,edge2,tab,quiet,made2,c]){invariants(x);roundTrip(x);}
});

// ---------------------------------------------------------------- close, swap, move, replace
test('close: the neighbours take the room, a split of one goes, the focus goes to the pane focused before',()=>{
 let s=desk(['A']);s=L.open(s,'A','right',{id:'B'});s=L.open(s,'B','bottom',{id:'C'});s=L.focus(s,'A');s=L.focus(s,'C');
 const a=L.close(s,'C');assert.equal(shape(a.root),'row(A B)');assert.equal(a.focus,'A','A was focused before C');
 const b=L.close(s,'A');assert.equal(shape(b.root),'col(B C)');assert.equal(b.focus,'C');
 const one=L.close(L.close(s,'A'),'B');assert.equal(shape(one.root),'C');
 const none=L.close(one,'C');assert.deepEqual(none,L.create());
 assert.equal(L.close(s,'Z'),s);
 // (closing the pane that shows in a place of tabs shows the most recently focused of the others)
 let t=desk(['A']);t=L.open(t,'A','tab',{id:'B'});t=L.open(t,'A','tab',{id:'C'});t=L.focus(t,'B');t=L.focus(t,'C');
 const u=L.close(t,'C');assert.equal(u.root.on,'B');assert.equal(u.focus,'B');
 // (a three-way row: the closed pane's share goes to the others by their shares)
 let r=desk(['A','B','C']);r=L.resize(r,'r|0|1',-200,{width:1216,height:600,minW:100,minH:100});
 const before=sharesOf(r.root),after=L.close(r,'B');
 assert.ok(Math.abs(after.root.sizes[0]/after.root.sizes[1]-before[0]/before[2])<.01);
 for(const x of [a,b,one,none,u,after]){invariants(x);roundTrip(x);}
});

// the everyday path: a PDF opened from a side (beside it, its room taken from that side alone), read, closed. The
// closed pane's share went to every other pane by their shares, so the side shrank each time ([.5,.5] -> [.625,.375] ->
// [.735,.265] -> [.822,.178]); the pane it was taken from now gets it back
test('close: a pane opened beside a pane gives that pane its room back, as it has it then',()=>{
 const two=()=>{let s=L.create({limit:4});s=L.open(s,null,'right',{id:'H',kind:'home',title:'Home'});s=L.open(s,'H','right',{id:'S',kind:'page',url:'/courses/1/modules'},{share:.5,focus:false});return s;};
 let s=two();assert.deepEqual(sharesOf(s.root),[.5,.5]);
 for(let i=1;i<=3;i++){
  const o=L.open(s,'S','right',{id:'P'+i,kind:'pdf',url:'/courses/1/files/'+i},{share:.4,focus:false});
  assert.deepEqual(sharesOf(o.root),[.5,.3,.2]);assert.deepEqual(o.took,[['S','H'],['P'+i,'S']]);invariants(o);roundTrip(o);
  s=L.close(o,'P'+i);assert.deepEqual(sharesOf(s.root),[.5,.5],'closed '+i);assert.deepEqual(s.took,[['S','H']]);invariants(s);
 }
 assert.deepEqual(s,L.close(L.open(two(),'S','right',{id:'P3',kind:'pdf'},{share:.4,focus:false}),'P3'),'nothing of it is left behind');
 // (pressed in Home: the room comes from Home, and back to Home)
 const h=L.open(two(),'H','right',{id:'P',kind:'pdf'},{share:.4,focus:false});
 assert.equal(shape(h.root),'row(H P S)');assert.deepEqual(sharesOf(h.root),[.3,.2,.5]);
 assert.deepEqual(sharesOf(L.close(h,'P').root),[.5,.5]);
 // (its share as it is when it closes, the divider dragged: all of it to S)
 const d=L.resize(L.open(two(),'S','right',{id:'P',kind:'pdf'},{share:.4,focus:false}),'r|1|2',-100,{width:1232,height:600,minW:100,minH:100});
 const ds=d.root.sizes;assert.ok(ds[2]>.2);
 assert.ok(Math.abs(L.close(d,'P').root.sizes[1]-(ds[1]+ds[2]))<1e-5);assert.ok(Math.abs(L.close(d,'P').root.sizes[0]-ds[0])<1e-5);
 // (its kind or title changed: still the same pane, still remembered)
 const r=L.replace(L.open(two(),'S','right',{id:'P',kind:'file'},{share:.4,focus:false}),'P',{kind:'pdf',url:'/courses/1/files/9',title:'Slides.pdf'});
 assert.deepEqual(r.took,[['S','H'],['P','S']]);assert.deepEqual(sharesOf(L.close(r,'P').root),[.5,.5]);
 // (along the desk's edge, target null: it took room from every pane, and the old rule already gives it back)
 const e=L.open(two(),null,'right',{id:'P',kind:'pdf'},{focus:false});
 assert.deepEqual(e.took,[['S','H']]);assert.deepEqual(sharesOf(L.close(e,'P').root),[.5,.5]);
 // (below the side: a split of its own, which goes as it came)
 const b2=L.open(two(),'S','bottom',{id:'P',kind:'pdf'},{share:.4,focus:false});
 assert.deepEqual(L.close(b2,'P').root,two().root);
 for(const x of [h,d,r,e,b2]){invariants(x);roundTrip(x);}
});

test('the room a pane took: where it is forgotten, and the old rule stands',()=>{
 const three=()=>{let s=L.create({limit:5});s=L.open(s,null,'right',{id:'H',kind:'home'});s=L.open(s,'H','right',{id:'S'},{share:.5,focus:false});return L.open(s,'S','right',{id:'P',kind:'pdf'},{share:.4,focus:false});};
 const prop=t=>sharesOf(t.root);
 // (a tab that shares a place: closing it changes no share; the last one of that place, who took nothing, goes as before)
 let t=L.open(three(),'P','tab',{id:'Q'});assert.deepEqual(t.took,[['S','H'],['P','S']]);
 const t1=L.close(t,'P');assert.deepEqual(prop(t1),[.5,.3,.2]);assert.deepEqual(t1.took,[['S','H']]);
 assert.deepEqual(prop(L.close(t1,'Q')),[.625,.375]);
 const t2=L.close(t,'Q');assert.deepEqual(prop(L.close(t2,'P')),[.5,.5],'P alone again: it gives S its room');
 // (a pane still here took its room from the one that goes: the others share it by their shares, as before;
 //  and what named it is forgotten)
 const g=L.close(three(),'S');assert.equal(g.took,undefined);assert.deepEqual(prop(g),[.714,.286]);assert.equal(shape(L.close(g,'P').root),'H');
 const g2=L.close(L.equalise(L.open(L.equalise(three()),'H','tab',{id:'Q'})),'S');assert.deepEqual(prop(g2),[.5,.5],'nothing remembered: by their shares');
 // (that pane split downward since: the column that holds it is credited, the pane below it took from it later)
 const n=L.open(three(),'S','bottom',{id:'C'},{focus:false});assert.equal(shape(n.root),'row(H col(S C) P)');assert.deepEqual(n.took,[['S','H'],['P','S'],['C','S']]);
 assert.deepEqual(prop(L.close(n,'P')),[.5,.5]);
 const m=L.move(three(),'S','H','bottom');assert.ok(!(m.took||[]).some(e=>e[0]==='P'),'S moved: what P took from it is forgotten');
 // (moved: it gives its room back where it was, and takes it from its new neighbour)
 const v=L.move(three(),'P','H','left');assert.equal(shape(v.root),'row(P H S)');assert.deepEqual(v.took,[['S','H'],['P','H']]);
 assert.deepEqual(prop(v),[.25,.25,.5]);assert.deepEqual(prop(L.close(v,'P')),[.5,.5]);
 const vt=L.move(three(),'P','H','tab');assert.deepEqual(vt.took,[['S','H']]);assert.deepEqual(prop(vt),[.5,.5]);
 const ve=L.move(three(),'P',null,'left');assert.deepEqual(ve.took,[['S','H']]);
 // (a swap: the shares stay where the panes were, so what either took is forgotten)
 const w=L.swap(three(),'P','H');assert.equal(shape(w.root),'row(P S H)');assert.equal(w.took,undefined);
 assert.deepEqual(prop(L.close(w,'P')),[.6,.4]);
 assert.equal(L.swap(three(),'r|0|1').took,undefined);
 const tabs=L.swap(L.open(three(),'P','tab',{id:'Q'}),'P','Q');assert.deepEqual(tabs.took,[['S','H'],['P','S']],'two tabs of one place trade turns: nothing forgotten');
 // (Equal and a preset set the shares anew: forgotten; Equal in another split leaves it)
 const q=L.equalise(three());assert.equal(q.took,undefined);assert.deepEqual(prop(L.close(q,'P')),[.5,.5]);
 assert.equal(L.equalise(three(),'r').took,undefined);
 const deep=L.open(L.open(three(),'H','bottom',{id:'D'},{focus:false}),'H','right',{id:'E'},{focus:false});
 assert.equal(shape(deep.root),'row(col(row(H E) D) S P)');assert.deepEqual(deep.took,[['S','H'],['P','S'],['D','H'],['E','H']]);
 assert.deepEqual(L.equalise(deep,'r.0').took,[['S','H'],['P','S'],['E','H']],'Equal in the left column forgets what its own places took, and what was taken between its children');
 // (Equal on the row: S took from H across it, P1 from S across it: forgotten; P2 below S took within one child: kept.
 //  Closing P2 and then S gives what it gave before, not a half memory sending S's room to H alone)
 {let x=L.create({limit:5});x=L.open(x,null,'right',{id:'H',kind:'home'});x=L.open(x,'H','right',{id:'S'},{share:.5,focus:false});x=L.open(x,'S','right',{id:'P1',kind:'pdf'},{share:.4,focus:false});x=L.open(x,'S','bottom',{id:'P2',kind:'pdf'},{share:.4,focus:false});
  assert.equal(shape(x.root),'row(H col(S P2) P1)');const e=L.equalise(x,'r');assert.deepEqual(e.took,[['P2','S']]);
  const e1=L.close(e,'P2');assert.deepEqual(prop(e1),[.333,.333,.333]);assert.deepEqual(prop(L.close(e1,'S')),[.5,.5],'as before: [.5,.5]');invariants(e);roundTrip(e);}
 assert.equal(L.preset(three(),'three').took,undefined);
 // (turning a split, a divider drag, Fill the window: kept)
 assert.deepEqual(L.turn(three(),'r').took,[['S','H'],['P','S']]);assert.deepEqual(L.maximise(three(),'P').took,[['S','H'],['P','S']]);
 // (made with create: equal shares, nothing remembered)
 assert.equal(L.create({panes:[{},{},{}]}).took,undefined);
 for(const x of [t,t1,t2,g,g2,n,m,v,vt,ve,w,tabs,q,deep]){invariants(x);roundTrip(x);}
});

test('restore: the room each pane took comes back; one naming a pane not there is dropped; a desk saved before it closes as before',()=>{
 let s=L.create({limit:4});s=L.open(s,null,'right',{id:'H',kind:'home'});s=L.open(s,'H','right',{id:'S'},{share:.5,focus:false});s=L.open(s,'S','right',{id:'P',kind:'pdf'},{share:.4,focus:false});
 const saved=JSON.parse(L.save(s));assert.deepEqual(saved.took,[['S','H'],['P','S']]);
 const back=L.load(L.save(s));assert.deepEqual(back.fixes,[]);assert.deepEqual(sharesOf(L.close(back.state,'P').root),[.5,.5]);
 const old={...saved};delete old.took;const o=L.load(old);assert.deepEqual(o.fixes,[]);assert.equal(o.state.took,undefined);
 assert.deepEqual(sharesOf(L.close(o.state,'P').root),[.625,.375],'saved before it was kept: as before');
 // (a list of [pane, the pane it took from]; an object, an empty list, a pane named twice:
 //  dropped, and said)
 for(const took of [[['P','Z']],[['Z','S']],[['P','P']],[['P',7]],'P',[],[['bad id','S']],{P:'S'},[['P','S','H']],[{0:'P',1:'S'}]]){
  const r=L.load({...saved,took});assert.equal(r.error,null);assert.ok(r.fixes.includes('a pane\'s remembered room was dropped'),JSON.stringify(took));
  assert.equal(r.state.took,undefined);invariants(r.state);
 }
 const some=L.load({...saved,took:[['P','S'],['H','Z']]});assert.deepEqual(some.state.took,[['P','S']]);assert.ok(some.fixes.includes('a pane\'s remembered room was dropped'));
 const twice=L.load({...saved,took:[['S','H'],['P','S'],['P','H']]});assert.deepEqual(twice.state.took,[['S','H'],['P','S']]);assert.ok(twice.fixes.includes('a pane\'s remembered room was dropped'));
 // (too many panes for the limit: the ones closed give their room as a close does, and what names them goes)
 const lim=L.load(saved,{limit:2});invariants(lim.state);assert.equal(lim.state.panes.length,2);
});

// a table: Home, the side S1 that Split opened beside it, and panes opened beside one of them. Where a close changes
// no pane that was not opened in this desk, the numbers are the ones from before (written beside).
const sideDesk=()=>{let s=L.create({limit:6});s=L.open(s,null,'right',{id:'H',kind:'home',title:'Home'});return L.open(s,'H','right',{id:'S1',kind:'page',url:'/courses/1/modules'},{share:.5,focus:false});};
const beside=(s,target,id,kind,share,side='right')=>L.open(s,target,side,{id,kind,url:'/x/'+id,title:id},{share,focus:false});
const table=()=>({one:beside(sideDesk(),'S1','P','pdf',.4),two:beside(beside(sideDesk(),'S1','P1','pdf',.4),'S1','P2','pdf',.4),
 s2:beside(sideDesk(),'S1','S2','page',.5),h2:beside(sideDesk(),'H','S2','page',.5),hp:beside(sideDesk(),'H','P','pdf',.4)});
test('closing a pane others took room from, or Home: the numbers as before',()=>{
 const {one,two,s2,h2,hp}=table();
 assert.equal(shape(one.root),'row(H S1 P)');assert.deepEqual(sharesOf(one.root),[.5,.3,.2]);
 // (the side closed with its PDF open: the PDF took its room from the side, so the side's room is shared by shares)
 assert.deepEqual(sharesOf(L.close(one,'S1').root),[.714,.286]);   // before: [.714,.286]
 assert.deepEqual(sharesOf(L.close(one,'H').root),[.6,.4]);        // before: [.6,.4]
 assert.equal(shape(two.root),'row(H S1 P2 P1)');assert.deepEqual(sharesOf(two.root),[.5,.18,.12,.2]); // as before
 assert.deepEqual(sharesOf(s2.root),[.5,.25,.25]);                 // as before
 assert.deepEqual(sharesOf(L.close(s2,'S1').root),[.667,.333]);    // before: [.667,.333]
 assert.deepEqual(sharesOf(L.close(s2,'H').root),[.5,.5]);         // before: [.5,.5]
 assert.equal(shape(h2.root),'row(H S2 S1)');assert.deepEqual(sharesOf(h2.root),[.25,.25,.5]); // as before
 assert.deepEqual(sharesOf(L.close(h2,'S1').root),[.5,.5]);        // before: [.5,.5]
 assert.deepEqual(sharesOf(L.close(h2,'H').root),[.333,.667]);     // before: [.333,.667]
 assert.equal(shape(hp.root),'row(H P S1)');
 assert.deepEqual(sharesOf(L.close(hp,'S1').root),[.6,.4]);        // before: [.6,.4]
 assert.deepEqual(sharesOf(L.close(hp,'H').root),[.286,.714]);     // before: [.286,.714]
 for(const x of [one,two,s2,h2,hp]){invariants(x);roundTrip(x);}
});
test('a pane nobody took room from closes: the panes it took its room from have it back as before it opened',()=>{
 const {one,two,s2,h2,hp}=table();
 assert.deepEqual(sharesOf(L.close(one,'P').root),[.5,.5]);        // before: [.625,.375]
 const a=L.close(two,'P1');assert.equal(shape(a.root),'row(H S1 P2)');assert.deepEqual(sharesOf(a.root),[.5,.3,.2]); // before: [.625,.225,.15]
 assert.deepEqual(sharesOf(L.close(a,'P2').root),[.5,.5]);         // before: [.735,.265]
 const b=L.close(two,'P2');assert.equal(shape(b.root),'row(H S1 P1)');assert.deepEqual(sharesOf(b.root),[.5,.3,.2]); // before: [.568,.205,.227]
 assert.deepEqual(sharesOf(L.close(b,'P1').root),[.5,.5]);         // before: [.735,.265]
 assert.deepEqual(sharesOf(L.close(s2,'S2').root),[.5,.5]);        // before: [.667,.333]
 assert.deepEqual(sharesOf(L.close(h2,'S2').root),[.5,.5]);        // before: [.333,.667]
 assert.deepEqual(sharesOf(L.close(hp,'P').root),[.5,.5]);         // before: [.375,.625]
 let x=sideDesk();for(let i=1;i<=3;i++)x=L.close(beside(x,'S1','P'+i,'pdf',.4),'P'+i);
 assert.deepEqual(sharesOf(x.root),[.5,.5]);                       // before: [.822,.178]
 for(const y of [a,b,x]){invariants(y);roundTrip(y);}
});
test('two PDFs pressed in one side, the second beside it or under it: closed in either order, the side ends with its room',()=>{
 // (beside it: the table above. Under it, where placeFor puts the second on the 1707 desk: row(H col(S1 P2) P1))
 const u=beside(beside(sideDesk(),'S1','P1','pdf',.4),'S1','P2','pdf',.4,'bottom');
 assert.equal(shape(u.root),'row(H col(S1 P2) P1)');assert.deepEqual(sharesOf(u.root),[.5,.3,.2]);assert.deepEqual(sharesOf(u.root.kids[1]),[.6,.4]);
 // (the first closed: the side's column is credited, the PDF under the side took from it later)
 const a=L.close(u,'P1');assert.equal(shape(a.root),'row(H col(S1 P2))');assert.deepEqual(sharesOf(a.root),[.5,.5]); // before: [.625,.375]
 assert.deepEqual(sharesOf(a.root.kids[1]),[.6,.4]);
 const a2=L.close(a,'P2');assert.equal(shape(a2.root),'row(H S1)');assert.deepEqual(sharesOf(a2.root),[.5,.5]);       // before: [.625,.375]
 const b=L.close(u,'P2');assert.equal(shape(b.root),'row(H S1 P1)');assert.deepEqual(sharesOf(b.root),[.5,.3,.2]);   // as before
 const b2=L.close(b,'P1');assert.equal(shape(b2.root),'row(H S1)');assert.deepEqual(sharesOf(b2.root),[.5,.5]);       // before: [.625,.375]
 for(const x of [u,a,a2,b,b2]){invariants(x);roundTrip(x);}
});
test('the order of taking is a list, whatever the ids look like: kept through save and restore, a move (the newest), a forget',()=>{
 // (ids of digits only: the keys of an object would put '3' before '20' and lose which PDF took from the side later)
 let s=L.create({limit:6});s=L.open(s,null,'right',{id:'1',kind:'home'});s=L.open(s,'1','right',{id:'2'},{share:.5,focus:false});
 s=beside(beside(s,'2','20','pdf',.4),'2','3','pdf',.4);
 assert.deepEqual(s.took,[['2','1'],['20','2'],['3','2']]);assert.equal(shape(s.root),'row(1 2 3 20)');assert.deepEqual(sharesOf(s.root),[.5,.18,.12,.2]);
 const back=L.load(L.save(s));assert.deepEqual(back.fixes,[]);assert.deepEqual(back.state.took,s.took);
 // (two PDFs from one side, saved, restored, the first closed: the side and the second PDF get its room, Home does not)
 const c=L.close(back.state,'20');assert.equal(shape(c.root),'row(1 2 3)');assert.deepEqual(sharesOf(c.root),[.5,.3,.2]); // before: [.625,.225,.15]
 // (a move takes anew, so it is the newest: the first PDF moved under the side now took after the second)
 const m=L.move(s,'20','2','bottom');assert.equal(shape(m.root),'row(1 col(2 20) 3)');assert.deepEqual(m.took,[['2','1'],['3','2'],['20','2']]);
 assert.deepEqual(sharesOf(m.root),[.5,.3,.2]);assert.deepEqual(sharesOf(L.close(m,'3').root),[.5,.5]);
 const mb=L.load(L.save(m));assert.deepEqual(mb.state.took,m.took);
 // (what is forgotten leaves the rest in its order)
 assert.deepEqual(L.swap(s,'1','20').took,[['3','2']]);
 for(const x of [s,c,m]){invariants(x);roundTrip(x);}
});
test('property: panes opened beside random panes (right or bottom), closed in any order in which the closing pane has no taker left: after each close the desk is the one built with only the panes still open, and at the end the desk it began as',()=>{
 const rng=seed=>{let x=(seed*2654435761>>>0)||1;return ()=>{x^=x<<13;x>>>=0;x^=x>>>17;x^=x<<5;x>>>=0;return x/4294967296;};};
 const flat=n=>!n||n.t==='slot'?[]:[...n.sizes,...n.kids.flatMap(flat)];
 const same=(a,b)=>shape(a.root)===shape(b.root)&&flat(a.root).length===flat(b.root).length&&flat(a.root).every((v,i)=>Math.abs(v-flat(b.root)[i])<1e-4);
 let runs=0,closes=0;
 for(let seed=1;seed<=600;seed++){
  const R=rng(seed),pick=a=>a[Math.floor(R()*a.length)],n0=1+Math.floor(R()*3);
  let s=L.create({limit:12,panes:Array.from({length:n0},(_,i)=>({id:'B'+i,kind:'page'}))});
  if(n0>1&&R()<.5){const v={width:1700,height:900,minW:100,minH:100},f=L.fit(s,v);s=L.resize(s,pick(f.dividers).id,Math.round((R()-.5)*400),v);}
  const start=s,took={},steps=[];
  for(let i=0,k=1+Math.floor(R()*5);i<k;i++){
   // (ids of digits only now and then: the order of taking must not depend on them)
   const target=pick(s.panes.map(p=>p.id)),side=pick(['right','bottom']),id=(R()<.5?'':'N')+String(10-i),share=R()<.3?undefined:.2+R()*.5,focus=R()<.5;
   const t=L.open(s,target,side,{id,kind:'pdf'},{share,focus});assert.notEqual(t,s);s=t;took[id]=target;steps.push([target,side,id,share,focus]);
  }
  let left=steps.map(x=>x[2]);
  while(left.length){
   const c=pick(left.filter(x=>!left.some(y=>took[y]===x)));s=L.close(s,c);left=left.filter(x=>x!==c);closes++;
   let ref=start;for(const [tg,sd,id,sh,fo] of steps)if(left.includes(id))ref=L.open(ref,tg,sd,{id,kind:'pdf'},{share:sh,focus:fo});
   assert.ok(same(s,ref),`seed ${seed}: closed ${c}, ${shape(s.root)} ${flat(s.root).map(v=>v.toFixed(3))} against ${shape(ref.root)} ${flat(ref.root).map(v=>v.toFixed(3))}`);
   invariants(s);
  }
  assert.ok(same(s,start),`seed ${seed}: back to the start`);runs++;
 }
 assert.equal(runs,600);assert.ok(closes>1500);
});
test('the pane that fills the desk closes: every pane comes back; another pane closing, or the focus moving, keeps the desk filled',()=>{
 const v={width:1366,height:768},m=L.maximise(desk(['A','B','C']),'B');
 const c=L.close(m,'B');assert.equal(c.wide,false,'before: still wide, and the next pane filled the desk');assert.equal(L.fit(c,v).panes.length,2);
 const o=L.close(m,'C');assert.equal(o.wide,true);assert.equal(o.focus,'B');assert.deepEqual(L.fit(o,v).panes.map(p=>p.id),['B']);
 const n=L.focusNext(m);assert.equal(n.wide,true);assert.equal(n.focus,'C');
 assert.equal(L.close(n,'C').wide,false);
 for(const x of [c,o,n]){invariants(x);roundTrip(x);}
});

test('swap two panes, or the two sides of a divider; the shares stay where they are and the stable order follows',()=>{
 let s=desk(['A','B','C']);s=L.resize(s,'r|0|1',200,{width:1232,height:600,minW:100,minH:100});
 const sizes=sharesOf(s.root),x=L.swap(s,'A','C');
 assert.equal(shape(x.root),'row(C B A)');assert.deepEqual(sharesOf(x.root),sizes);assert.deepEqual(x.panes.map(p=>p.id),['C','B','A']);
 assert.equal(x.focus,'C','the focus stays on its pane');
 assert.equal(L.swap(s,'A','A'),s);assert.equal(L.swap(s,'A','Z'),s);
 let t=desk(['A']);t=L.open(t,'A','right',{id:'B'});t=L.open(t,'B','bottom',{id:'C'});
 const y=L.swap(t,'r|0|1');assert.equal(shape(y.root),'row(col(B C) A)');assert.deepEqual(y.panes.map(p=>p.id),['B','C','A']);
 assert.equal(L.swap(t,'r|0|5'),t);assert.equal(L.swap(t,'r.9|0|1'),t);
 // (tabs of one place trade their order; the one showing stays)
 let u=desk(['A']);u=L.open(u,'A','tab',{id:'B'});u=L.open(u,'A','tab',{id:'C'});
 assert.deepEqual(u.root.ids,['A','C','B']);
 const z=L.swap(u,'A','C');assert.deepEqual(z.root.ids,['C','A','B']);assert.equal(z.root.on,'C');
 for(const q of [x,y,z]){invariants(q);roundTrip(q);}
});

test('move a pane to any side of another, into its place as a tab, out of a tab, or to the desk’s edge',()=>{
 const s=desk(['A','B','C']);
 assert.equal(shape(L.move(s,'A','C','right').root),'row(B C A)');
 assert.equal(shape(L.move(s,'A','C','left').root),'row(B A C)');
 assert.equal(shape(L.move(s,'A','C','top').root),'row(B col(A C))');
 assert.equal(shape(L.move(s,'A','C','bottom').root),'row(B col(C A))');
 const tab=L.move(s,'A','B','tab');assert.equal(shape(tab.root),'row([B,A] C)');assert.equal(tab.focus,'A');
 const out=L.move(tab,'B','A','bottom');assert.equal(shape(out.root),'row(col(A B) C)');
 const edge=L.move(s,'B',null,'top');assert.equal(shape(edge.root),'col(B row(A C))');
 assert.equal(L.move(s,'A','A','left'),s);assert.equal(L.move(s,'A','Z','left'),s);assert.equal(L.move(s,'A',null,'tab'),s);assert.equal(L.move(s,'A','B','up'),s);
 for(const q of [tab,out,edge]){invariants(q);roundTrip(q);}
});

test('replace a pane’s content: same id, same place',()=>{
 const s=desk(['A','B']),r=L.replace(s,'A',{kind:'pdf',url:'/courses/1/files/2',title:'Notes',ref:{fileId:2}});
 assert.deepEqual(L.pane(r,'A'),{id:'A',kind:'pdf',url:'/courses/1/files/2',ref:{fileId:2},title:'Notes'});
 assert.deepEqual(r.root,s.root);assert.equal(L.replace(s,'Z',{}),s);
 assert.equal(L.replace(s,'A',{kind:'page',title:'A'}),s,'nothing changed');
 roundTrip(r);
});

// ---------------------------------------------------------------- resize, equalise, turn
test('resize a divider by whole pixels: it moves exactly, stops at both minimums, and can snap',()=>{
 const view={width:1366,height:768,minW:360,minH:260};
 const s=desk(['A','B']),f0=L.fit(s,view);assert.equal(f0.dividers[0].x,675);
 const r=L.resize(s,'r|0|1',100,view),f1=L.fit(r,view);
 assert.equal(f1.dividers[0].x,775);assert.equal(rects(f1).A.w,775);assert.equal(rects(f1).B.w,575);
 const back=L.resize(r,'r|0|1',-37,view);assert.equal(L.fit(back,view).dividers[0].x,738);
 assert.equal(rects(L.fit(L.resize(s,'r|0|1',5000,view),view)).B.w,360,'the other side keeps its minimum');
 assert.equal(rects(L.fit(L.resize(s,'r|0|1',-5000,view),view)).A.w,360);
 assert.equal(L.resize(s,'r|0|1',0,view),s);assert.equal(L.resize(s,'r|0|7',10,view),s);assert.equal(L.resize(s,'r|0|1',10),s);
 // (snap: near a third of the split it lands on the third)
 const snapped=L.resize(s,'r|0|1',-216,{...view,snap:12});assert.equal(rects(L.fit(snapped,view)).A.w,450);
 // (a three-way split: only the two sides of the divider change)
 const t=L.equalise(desk(['A','B','C'])),v3={width:1216,height:600,minW:100,minH:100},t1=L.resize(t,'r|1|2',50,v3),q=rects(L.fit(t1,v3));
 assert.deepEqual([q.A.w,q.B.w,q.C.w],[395,445,344]);
 for(const x of [r,back,snapped,t1]){invariants(x);roundTrip(x);}
});

test('resizing a split the small window turned keeps its own shares; the wide window gets its arrangement back',()=>{
 const s=L.preset(desk(['A','B']),'stack'),small={width:1160,height:566,...PLAN},wide={width:1707,height:866,...PLAN};
 const f=L.fit(s,small);assert.deepEqual(f.turned,['r']);assert.equal(f.dividers[0].axis,'x');assert.ok(f.dividers[0].turned);
 const r=L.resize(s,f.dividers[0].id,40,small);
 assert.equal(L.fit(r,small).dividers[0].x,f.dividers[0].x+40);
 assert.deepEqual(r.root.sizes,s.root.sizes,'the stacked shares are untouched');assert.ok(Array.isArray(r.root.alt));
 assert.deepEqual(L.fit(r,wide),L.fit(s,wide));
 roundTrip(r);
});

test('resizing beside a folded place: the shown panes move exactly and the folded one keeps its share',()=>{
 let s=desk(['A','B','C','D'].map(id=>({id,kind:'page'})));s=L.focus(s,'A');
 assert.deepEqual(sharesOf(s.root),[.25,.25,.25,.25],'create stands its panes in equal shares');
 const v={width:1160,height:566,...PLAN},f=L.fit(s,v);
 assert.deepEqual(f.panes.map(p=>p.id),['A','D']);const d=f.dividers[0];assert.equal(d.id,'r|0|3');
 const r=L.resize(s,d.id,-30,v),g=L.fit(r,v);
 assert.equal(g.dividers[0].x,d.x-30);
 assert.deepEqual(r.root.sizes.slice(1,3),s.root.sizes.slice(1,3),'the folded places keep their shares');
 // (what is saved is the shown pair as it now stands, 542:602 of their half; a wide window shows that too)
 assert.deepEqual(sharesOf(r.root),[.237,.25,.25,.263]);
 const wide=rects(L.fit(r,{width:2048,height:900,...PLAN}));assert.ok(wide.D.w>wide.A.w);
 invariants(r);roundTrip(r);
});

test('equalise every split, or only one; turn a split side by side <-> stacked',()=>{
 const v={width:1366,height:768,minW:100,minH:100};
 let s=desk(['A']);s=L.open(s,'A','right',{id:'B'},{share:.2});s=L.open(s,'B','bottom',{id:'C'},{share:.3});
 const e=L.equalise(s);assert.deepEqual(sharesOf(e.root),[.5,.5]);assert.deepEqual(sharesOf(e.root.kids[1]),[.5,.5]);
 const one=L.equalise(s,'r.1|0|1');assert.deepEqual(sharesOf(one.root),sharesOf(s.root));assert.deepEqual(sharesOf(one.root.kids[1]),[.5,.5]);
 const empty=L.create();assert.equal(L.equalise(e),e);assert.equal(L.equalise(s,'r.0'),s);assert.equal(L.equalise(empty),empty);
 const t=L.turn(s,'r.1');assert.equal(shape(t.root),'row(A B C)','turned into the row it sits in, it joins it');
 assert.deepEqual(sharesOf(t.root),[.8,.14,.06]);
 const t2=L.turn(s,L.fit(s,v).dividers[0].id);assert.equal(shape(t2.root),'col(A B C)');
 assert.equal(L.turn(s,'r.0'),s);assert.equal(L.turn(s,'nonsense'),s);
 for(const x of [e,one,t,t2]){invariants(x);roundTrip(x);}
});

// ---------------------------------------------------------------- maximise, focus
test('maximise one pane and restore; the wide pane follows the focus',()=>{
 const v={width:1366,height:768},s=desk(['A','B','C']),m=L.maximise(s,'A'),f=L.fit(m,v);
 assert.deepEqual(f.panes.map(p=>[p.id,p.x,p.y,p.w,p.h]),[['A',0,0,1366,768]]);assert.equal(f.dividers.length,0);assert.ok(f.wide);
 assert.deepEqual(f.hidden.map(h=>[h.id,h.behind,h.why]),[['B','A','wide'],['C','A','wide']]);
 check(f,m,1366,768,360,260);
 const n=L.focusNext(m);assert.equal(n.focus,'B');assert.equal(L.fit(n,v).panes[0].id,'B');
 const back=L.unmaximise(n);assert.equal(back.wide,false);assert.deepEqual(back.root,s.root);assert.equal(L.fit(back,v).panes.length,3);
 assert.equal(L.unmaximise(s),s);assert.equal(L.maximise(s,'Z'),s);assert.equal(L.maximise(m,'A'),m);
 assert.ok(L.fit(m,300,200).under);
 assert.equal(L.open(m,'A','right',{id:'D'}).wide,false,'opening a pane leaves the wide view');
 for(const x of [m,n,back]){invariants(x);roundTrip(x);}
});

test('focus, and focus next and previous in reading order (wrapping; only some panes; tabs too)',()=>{
 let s=desk(['A']);s=L.open(s,'A','right',{id:'B'});s=L.open(s,'B','bottom',{id:'C'});s=L.open(s,'A','tab',{id:'T'});s=L.focus(s,'A');
 assert.deepEqual(L.shown(s),['A','B','C']);assert.deepEqual(L.order(s),['A','T','B','C']);
 const seq=[];let x=s;for(let i=0;i<4;i++){x=L.focusNext(x);seq.push(x.focus);}assert.deepEqual(seq,['B','C','A','B']);
 assert.equal(L.focusPrev(s).focus,'C');
 assert.equal(L.focusNext(s,{among:['A','C']}).focus,'C');
 const t=L.focusNext(s,{tabs:true});assert.equal(t.focus,'T');assert.equal(t.root.kids[0].on,'T','a tab focused is shown');
 assert.equal(L.focus(s,'A'),s);assert.equal(L.focus(s,'Z'),s);assert.equal(L.focusNext(L.create()).focus,null);
 for(const q of [t]){invariants(q);roundTrip(q);}
});

// ---------------------------------------------------------------- presets
const BIG={width:2000,height:1200,minW:100,minH:100};
const kinds=(list)=>list.map(([id,kind])=>({id,kind,title:id}));
test('every preset has its shape',()=>{
 const four=desk(['A','B','C','D']),three=desk(['A','B','C']),two=desk(['A','B']);
 const R=(s,name)=>{const st=L.preset(s,name),f=L.fit(st,BIG);check(f,st,2000,1200,100,100);assert.ok(f.fits);return rects(f);};
 let r=R(two,'one');assert.deepEqual([r.B.w,r.B.h],[2000,1200]);
 r=R(two,'side');assert.ok(r.A.y===r.B.y&&r.A.x<r.B.x&&r.A.w===r.B.w&&r.A.h===1200);
 r=R(two,'stack');assert.ok(r.A.x===r.B.x&&r.A.y<r.B.y&&r.A.w===2000);
 r=R(three,'big-left');assert.ok(r.A.x===0&&r.A.h===1200&&r.B.x>r.A.w&&r.B.x===r.C.x&&r.B.y<r.C.y&&r.A.w>r.B.w);
 r=R(three,'big-right');assert.ok(r.A.x>0&&r.A.h===1200&&r.B.x===0&&r.C.x===0&&r.B.y<r.C.y&&r.A.w>r.B.w);
 r=R(three,'big-top');assert.ok(r.A.y===0&&r.A.w===2000&&r.B.y===r.C.y&&r.B.x<r.C.x&&r.A.h>r.B.h);
 r=R(three,'three');assert.ok(r.A.y===r.B.y&&r.B.y===r.C.y&&r.A.x<r.B.x&&r.B.x<r.C.x&&r.A.h===1200);
 r=R(four,'grid');assert.ok(r.A.y===r.B.y&&r.C.y===r.D.y&&r.A.x===r.C.x&&r.B.x===r.D.x&&r.A.y<r.C.y&&r.A.x<r.B.x);
 r=R(four,'big-three');assert.ok(r.A.x===0&&r.A.h===1200&&[r.B,r.C,r.D].every(q=>q.x===r.B.x&&q.x>r.A.w)&&r.B.y<r.C.y&&r.C.y<r.D.y);
 const rd=desk(kinds([['P','pdf'],['A','page']]));
 r=R(rd,'reading');assert.ok(r.A.x===0&&r.P.x>r.A.w&&r.A.w>r.P.w,'the page wide on the left, the PDF narrow on the right');
 r=R(rd,'reading-mirror');assert.ok(r.P.x===0&&r.A.x>r.P.w&&r.A.w>r.P.w);
 assert.deepEqual(L.PRESETS,['one','side','stack','big-left','big-right','big-top','three','grid','big-three','reading','reading-mirror']);
 const empty=L.create();
 assert.equal(L.preset(two,'nope'),two);assert.equal(L.preset(two,'constructor'),two);assert.equal(L.preset(empty,'side'),empty);
});

test('presets fill their places in a stable order: switching back and forth gives the same arrangement',()=>{
 let s=desk(['A','B','C']);s=L.swap(s,'A','C');s=L.focus(s,'B');
 const a=L.preset(s,'big-left'),b=L.preset(a,'big-right'),c=L.preset(b,'big-left');
 assert.deepEqual(c.root,a.root);assert.equal(a.root.kids[0].on,'C','the first in the stable order takes the large place');
 assert.equal(b.root.kids[1].on,'C');
 assert.equal(L.preset(a,'big-left'),a,'applying it again changes nothing');
 const rd=desk(kinds([['P','pdf'],['A','page']]));
 const r1=L.preset(rd,'reading'),r2=L.preset(r1,'reading-mirror'),r3=L.preset(r2,'reading');
 assert.deepEqual(r3.root,r1.root);assert.equal(shape(r1.root),'row(A P)');assert.equal(shape(r2.root),'row(P A)');
 // (two pages and no PDF: the PDF's place takes the next page)
 assert.equal(shape(L.preset(desk(['A','B']),'reading').root),'row(A B)');
 for(const x of [a,b,c,r1,r2]){invariants(x);roundTrip(x);}
});

test('presets with fewer or more panes than places: extra places are left out or filled; extra panes become tabs',()=>{
 const three=desk(['A','B','C']);
 assert.equal(shape(L.preset(three,'grid').root),'col(row(A B) C)');
 assert.equal(shape(L.preset(desk(['A','B']),'big-left').root),'row(A B)');
 const one=L.preset(three,'one');assert.equal(shape(one.root),'[A,B,C]');assert.equal(one.root.on,'C','the focused pane shows');
 const side=L.preset(three,'side');assert.equal(shape(side.root),'row(A [B,C])');
 const filled=L.preset(desk(['A']),'grid',{fill:{kind:'picker'}});
 assert.equal(shape(filled.root),'col(row(A p1) row(p2 p3))');assert.ok(['p1','p2','p3'].every(id=>L.pane(filled,id).kind==='picker'));
 const capped=L.preset(desk(['A'],{limit:2}),'grid',{fill:{kind:'picker'}});assert.equal(capped.panes.length,2);
 // (a PDF beyond the places joins the PDF's place)
 const rd=L.preset(desk(kinds([['A','page'],['P','pdf'],['Q','pdf']])),'reading');assert.equal(shape(rd.root),'row(A [P,Q])');
 const w=L.preset(L.maximise(three,'A'),'three');assert.equal(w.wide,false);
 for(const x of [one,side,filled,capped,rd,w]){invariants(x);roundTrip(x);}
});

test('presets() says which arrangements show without folding at the plan’s window sizes',()=>{
 const pages=desk(kinds([['A','page'],['B','page'],['C','page'],['D','page']]));
 const at=(w,h)=>Object.fromEntries(L.presets(pages,{width:w,height:h,...PLAN}).map(p=>[p.name,p.fits]));
 const big=at(1707,866),mid=at(1366,734),small=at(1160,566);
 assert.ok(big.three&&big.grid&&big['big-left']&&big.stack);
 assert.ok(!mid.three&&mid.grid&&mid['big-left']&&mid.stack);
 assert.ok(small.side&&!small.stack&&!small.grid&&!small['big-left']&&!small.three&&small.one);
 assert.equal(L.presets(desk(['A'],{limit:2}),{width:1707,height:866}).find(p=>p.name==='grid').fits,false,'more places than the limit');
 assert.deepEqual(L.presets(pages,{width:1707,height:866}).map(p=>p.slots),[1,2,2,3,3,3,3,4,4,2,2]);
});

// ---------------------------------------------------------------- fit and the degrade order
test('fit covers the desk exactly in whole pixels at odd sizes, with or without a divider gap',()=>{
 const s=L.preset(desk(['A','B','C','D']),'big-three');
 for(const [w,h,gap] of [[1366,768,16],[1161,601,16],[1707,900,0],[2000,1001,7],[1000.7,700.2,16]]){
  const f=L.fit(s,w,h,200,100,{gap});check(f,s,Math.floor(w),Math.floor(h),200,100);
  assert.equal(f.dividers.every(d=>(d.axis==='x'?d.w:d.h)===gap),true);
 }
 assert.deepEqual(L.fit(s,NaN,-5).panes.map(p=>[p.w,p.h]),[[0,0]]);assert.ok(L.fit(s,NaN,-5).under);
});

test('the plan’s table: Canvas pages (520 wide, 290 high with the label) on the desk at the three window sizes',()=>{
 const pages=n=>{let s=desk(kinds(['A','B','C','D'].slice(0,n).map(id=>[id,'page'])));return L.focus(s,'A');};
 const at=(s,w,h)=>{const f=L.fit(s,{width:w,height:h,...PLAN});check(f,s,w,h,PLAN.minW,PLAN.minH);return f;};
 // 2 side by side everywhere; 2 stacked fit at 1707 and 1366, and turn side by side at 1160x600
 const side=pages(2),stack=L.preset(pages(2),'stack');
 assert.ok(at(side,1160,566).fits);assert.ok(at(stack,1366,734).fits);
 const turned=at(stack,1160,566);assert.deepEqual(turned.turned,['r']);assert.equal(turned.collapsed.length,0);assert.equal(turned.panes.length,2);
 // a Canvas page and a PDF at 1160: 520 + 380 fits
 const pdf=L.replace(pages(2),'B',{kind:'pdf'});assert.ok(at(pdf,1160,566).fits);
 // 3: three columns at 1707; big plus two stacked at 1366; two shown plus one tab at 1160
 assert.ok(at(L.preset(pages(3),'three'),1707,866).fits);
 assert.ok(at(L.preset(pages(3),'big-left'),1366,734).fits);
 const three=at(L.preset(pages(3),'big-left'),1160,566);assert.equal(three.panes.length,2);assert.equal(three.collapsed.length,1);
 // 4: two by two at 1366; two shown plus two tabs at 1160
 assert.ok(at(L.preset(pages(4),'grid'),1366,734).fits);
 const four=at(L.preset(pages(4),'grid'),1160,566);assert.equal(four.panes.length,2);assert.equal(four.collapsed.length,2);
 assert.ok(four.panes.some(p=>p.id==='A'),'the focused pane never folds');
});

test('degrade order: rows turn into columns first, then the least recently focused places fold, and it is reported',()=>{
 const v=(w,h)=>({width:w,height:h,minW:360,minH:260});
 // four in a row at 1366x768: 4x360 is too wide, four stacked too high: fold the place focused longest ago
 let s=desk(['A','B','C','D']);s=L.focus(L.focus(L.focus(L.focus(s,'D'),'B'),'C'),'A');
 const f=L.fit(s,v(1366,768));check(f,s,1366,768,360,260);
 assert.deepEqual(f.collapsed,[{id:'D',ids:['D'],behind:'C'}]);assert.deepEqual(f.panes.map(p=>p.id),['A','B','C']);
 assert.deepEqual(rects(f).C.tabs,['C','D']);assert.deepEqual(rects(f).C.folded,['D']);
 assert.deepEqual(f.hidden,[{id:'D',behind:'C',why:'fold'}]);assert.equal(f.fits,false);
 // (the saved tree is untouched, and a wide window shows it again)
 assert.equal(shape(s.root),'row(A B C D)');assert.ok(L.fit(s,v(1707,900)).fits);
 // two side by side in a narrow tall window: the row turns into a column, nothing folds
 const two=desk(['A','B']),g=L.fit(two,v(700,900));assert.deepEqual(g.turned,['r']);assert.equal(g.collapsed.length,0);assert.equal(g.dividers[0].axis,'y');
 // big plus three at 1160x600: both splits turn, rows first (the large one on top, three side by side below)
 const b3=L.preset(desk(['A','B','C','D']),'big-three'),h=L.fit(b3,v(1160,600));check(h,b3,1160,600,360,260);
 assert.deepEqual(h.turned.sort(),['r','r.1']);const q=rects(h);assert.ok(q.A.y===0&&q.A.w===1160&&q.B.y===q.C.y&&q.C.y===q.D.y);
 // folding follows `recent`, focused longest ago first; a fold goes behind its neighbour across the divider
 let n=desk(['A','B','C','D']);n=L.focus(n,'B');assert.deepEqual(n.recent,['B','D','C','A']);
 const k=L.fit(n,v(1000,560));check(k,n,1000,560,360,260);assert.deepEqual(k.panes.map(p=>p.id),['B','D']);
 assert.deepEqual(k.collapsed,[{id:'A',ids:['A'],behind:'B'},{id:'C',ids:['C'],behind:'B'}]);
 // a pane opened without the focus is the least recent, so it folds first
 let m=desk(['A','B']);m=L.open(m,'B','right',{id:'C'},{focus:false});
 const j=L.fit(m,v(800,600));check(j,m,800,600,360,260);assert.deepEqual(j.collapsed,[{id:'C',ids:['C'],behind:'B'}]);
 // the focused pane is never folded, even when it was opened last
 const last=L.focus(desk(['A','B','C','D']),'D');assert.ok(L.fit(last,v(800,600)).panes.some(p=>p.id==='D'));
});

test('a window smaller than one pane: that pane fills it and `under` says so',()=>{
 const s=desk(['A','B','C']),f=L.fit(s,300,200,360,260);
 check(f,s,300,200,360,260);assert.ok(f.under);assert.equal(f.panes.length,1);
 const p=f.panes[0];assert.deepEqual([p.id,p.x,p.y,p.w,p.h],['C',0,0,300,200],'the focused pane');assert.deepEqual([...p.tabs].sort(),['A','B','C']);
 assert.equal(f.hidden.length,2);assert.equal(f.fits,false);
 const z=L.fit(s,0,0);check(z,s,0,0,360,260);assert.ok(z.under);
});

test('saved tabs show as tabs of their place; folded panes join them after',()=>{
 let s=desk(['A']);s=L.open(s,'A','tab',{id:'T'});s=L.open(s,'T','right',{id:'B'});s=L.open(s,'B','right',{id:'C'});s=L.focus(s,'A');
 assert.equal(shape(s.root),'row([A,T] B C)');
 const f=L.fit(s,1000,700,360,260);check(f,s,1000,700,360,260);
 assert.deepEqual(f.panes.map(p=>[p.id,p.tabs,p.folded]),[['A',['A','T','B'],['B']],['C',['C'],[]]]);
 assert.deepEqual(f.hidden,[{id:'T',behind:'A',why:'tab'},{id:'B',behind:'A',why:'fold'}]);
});

// ---------------------------------------------------------------- restore
test('save and restore: a desk comes back exactly, with nothing to repair',()=>{
 let s=L.preset(desk(kinds([['A','page'],['P','pdf'],['B','reading']])),'big-top');
 s=L.resize(s,'r|0|1',33,{width:1366,height:768,minW:100,minH:100});s=L.open(s,'A','tab',{id:'T',ref:{fileId:9,name:'x'}});s=L.maximise(s,'P');
 const text=L.save(s);assert.equal(typeof text,'string');
 const back=L.load(text);assert.equal(back.error,null);assert.deepEqual(back.fixes,[]);assert.deepEqual(back.state,s);
 assert.deepEqual(L.load(JSON.parse(text)).state,s,'the parsed object too');
 roundTrip(L.create());
});

test('restore rejects what cannot be a desk, and never throws',()=>{
 for(const bad of [undefined,null,'',' ','{','[]','42','"desk"','null',42,true,[],[{}],()=>1,'{"v":2,"panes":[]}',{v:'1'},{v:2},{v:null},'x'.repeat(600000)]){
  let r;assert.doesNotThrow(()=>{r=L.load(bad);});
  assert.equal(r.state,null,String(bad).slice(0,40));assert.equal(typeof r.error,'string');
 }
});

test('restore repairs a damaged desk and names each repair',()=>{
 const fixesOf=o=>{const r=L.load(o);assert.equal(r.error,null);invariants(r.state);roundTrip(r.state);return r;};
 // no version, no tree: the panes come back as tabs of one place
 let r=fixesOf({panes:[{id:'A'},{id:'B'}]});assert.ok(r.fixes.includes('version was missing'));assert.equal(shape(r.state.root),'[A,B]');
 // bad panes are dropped, duplicate ids too; a script url is emptied; odd fields go
 r=fixesOf({v:1,panes:[{id:'A',kind:'page',url:'javascript:alert(1)',ref:null,title:''},{id:'A'},{id:'__proto__'},{id:'no spaces'},null,7,{id:'constructor',kind:'pdf',url:'',ref:null,title:'',extra:1}],root:{t:'row',kids:[{t:'slot',ids:['A'],on:'A'},{t:'slot',ids:['constructor'],on:'constructor'}],sizes:[.5,.5]},focus:'A',recent:['A','constructor'],wide:false,next:1,limit:4});
 assert.deepEqual(r.state.panes.map(p=>p.id),['A','constructor']);assert.equal(L.pane(r.state,'A').url,'');
 assert.ok(r.fixes.includes('a pane was dropped'));assert.ok(r.fixes.includes('pane A was repaired'));assert.ok(r.fixes.includes('pane constructor was repaired'));
 assert.equal(L.pane(r.state,'toString'),null);
 // a tree naming unknown panes, a pane twice, bad sizes, an unknown node, a split of one, a slot showing no pane
 r=fixesOf({v:1,limit:4,panes:[{id:'A'},{id:'B'},{id:'C'}],root:{t:'row',kids:[{t:'slot',ids:['A','Z'],on:'Z'},{t:'col',kids:[{t:'slot',ids:['B','A'],on:'B'}],sizes:[1]},{t:'box'},{t:'slot',ids:['C'],on:'C'}],sizes:[-1,'x',null,2]},focus:'Q',recent:'no',next:-3});
 assert.equal(shape(r.state.root),'row(A B C)');assert.deepEqual(sharesOf(r.state.root),[.333,.333,.333]);
 for(const m of ['sizes were reset','a place lost a pane it did not have','a place showed no pane','an unknown part of the tree was dropped','the tree was tidied','recent was repaired','next was repaired','focus was repaired'])assert.ok(r.fixes.includes(m),m);
 // a split of the same direction inside another is merged; shares that do not add up are scaled
 r=fixesOf({v:1,limit:4,panes:[{id:'A'},{id:'B'},{id:'C'}],root:{t:'row',kids:[{t:'slot',ids:['A'],on:'A'},{t:'row',kids:[{t:'slot',ids:['B'],on:'B'},{t:'slot',ids:['C'],on:'C'}],sizes:[1,1]}],sizes:[2,2]},focus:'A',recent:['A','B','C'],wide:false,next:1});
 assert.equal(shape(r.state.root),'row(A B C)');assert.deepEqual(sharesOf(r.state.root),[.5,.25,.25]);
 // a pane with no place joins the focused pane's place as a tab
 r=fixesOf({v:1,limit:4,panes:[{id:'A'},{id:'B'},{id:'C'}],root:{t:'row',kids:[{t:'slot',ids:['A'],on:'A'},{t:'slot',ids:['B'],on:'B'}],sizes:[.5,.5]},focus:'B',recent:['B','A','C'],wide:false,next:1});
 assert.equal(shape(r.state.root),'row(A [B,C])');assert.ok(r.fixes.includes('panes without a place were put back as tabs'));
 // focus on a tab: it is brought to show
 r=fixesOf({v:1,limit:4,panes:[{id:'A'},{id:'B'}],root:{t:'slot',ids:['A','B'],on:'A'},focus:'B',recent:['B','A'],wide:false,next:1});assert.equal(r.state.root.on,'B');
 // over the limit: the least recently focused panes close (never the focused one); a limit given to load wins
 const five={v:1,limit:6,panes:['A','B','C','D','E'].map(id=>({id,kind:'page',url:'',ref:null,title:''})),root:{t:'row',kids:['A','B','C','D','E'].map(id=>({t:'slot',ids:[id],on:id})),sizes:[.2,.2,.2,.2,.2]},focus:'E',recent:['E','A','B','C','D'],wide:false,next:1};
 assert.deepEqual(fixesOf(five).fixes,[]);
 r=L.load(five,{limit:3});assert.deepEqual(r.state.panes.map(p=>p.id),['A','B','E']);assert.ok(r.fixes.includes('panes beyond the limit were closed'));invariants(r.state);
 // turned shares of the wrong length go; wide must be true or false
 r=fixesOf({v:1,limit:4,panes:[{id:'A'},{id:'B'}],root:{t:'row',kids:[{t:'slot',ids:['A'],on:'A'},{t:'slot',ids:['B'],on:'B'}],sizes:[.5,.5],alt:[1]},focus:'A',recent:['A','B'],wide:'yes',next:1});
 assert.equal(r.state.root.alt,undefined);assert.equal(r.state.wide,false);assert.ok(r.fixes.includes('turned sizes were reset'));assert.ok(r.fixes.includes('wide was repaired'));
 // a huge ref is dropped; a long title is cut; a numeric ref is kept
 r=fixesOf({v:1,panes:[{id:'A',ref:{x:'y'.repeat(5000)},title:'t'.repeat(500)},{id:'B',ref:12}]});assert.equal(L.pane(r.state,'A').ref,null);assert.equal(L.pane(r.state,'A').title.length,200);assert.equal(L.pane(r.state,'B').ref,12);
});

test('restore survives hostile shapes: very deep trees, huge lists, cycles',()=>{
 let deep={t:'slot',ids:['A'],on:'A'};for(let i=0;i<5000;i++)deep={t:i%2?'row':'col',kids:[deep],sizes:[1]};
 let r;assert.doesNotThrow(()=>{r=L.load({v:1,panes:[{id:'A'}],root:deep});});assert.equal(r.error,null);invariants(r.state);
 assert.ok(r.fixes.includes('the tree was too deep'));
 const wide={t:'row',kids:Array.from({length:100000},()=>({t:'slot',ids:['A'],on:'A'})),sizes:[]};
 assert.doesNotThrow(()=>{r=L.load({v:1,panes:[{id:'A'}],root:wide});});invariants(r.state);
 const many={v:1,panes:Array.from({length:5000},(_,i)=>({id:'p'+i}))};assert.doesNotThrow(()=>{r=L.load(many);});assert.equal(r.state.panes.length,4);invariants(r.state);
 const cyc={v:1,panes:[{id:'A'}]};cyc.root={t:'row',kids:[]};cyc.root.kids.push(cyc.root,{t:'slot',ids:['A'],on:'A'});cyc.panes[0].ref=cyc;
 assert.doesNotThrow(()=>{r=L.load(cyc);});invariants(r.state);assert.equal(L.pane(r.state,'A').ref,null);
 assert.doesNotThrow(()=>{r=L.load('['.repeat(100000));});assert.equal(r.state,null);
});

// ---------------------------------------------------------------- the property test
// mulberry32: a small seeded generator, so a failure can be replayed from its seed
const rng=seed=>()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296;};
test('property: random operations and window sizes never overlap, never leave a gap, keep the minimums or report a fold',()=>{
 const seed0=Number(process.env.MT_SEED)||20261206,SEQS=Number(process.env.MT_SEQS)||250,OPS=30;
 const KINDS=['page','pdf','reading','home','tools','picker'],SIDES=['left','right','top','bottom','tab'];
 const WINDOWS=[[1366,768],[1160,600],[1707,900],[1160,566],[1366,734]];
 let checks=0;
 for(let n=0;n<SEQS;n++){
  const seed=seed0+n,R=rng(seed),pick=a=>a[Math.floor(R()*a.length)],int=(a,b)=>a+Math.floor(R()*(b-a+1));
  const views=()=>{const [w,h]=R()<.6?pick(WINDOWS):[int(0,2200),int(0,1300)];const mins=R()<.5?{minW:360,minH:260}:{minW:{page:520,pdf:380,'*':300},minH:R()<.5?290:{pdf:200,'*':260}};return {width:w,height:h,...mins,gap:R()<.8?16:int(0,24)};};
  let s=L.create({limit:R()<.8?4:int(1,6)});
  const log=[];
  try{
   for(let k=0;k<OPS;k++){
    const before=L.save(s);deepFreeze(s);
    const ids=s.panes.map(p=>p.id),any=()=>ids.length?pick(ids):null,v=views(),f0=L.fit(s,v);
    const op=pick(['open','open','open','close','swap','sides','move','resize','resize','equalise','turn','max','unmax','preset','replace','focus','next','prev']);
    let t=s;
    switch(op){
     case 'open':t=L.open(s,R()<.15?null:any(),pick(SIDES),{kind:pick(KINDS),title:'T'+k,url:'/x/'+k},{share:R()<.3?R():undefined,focus:R()<.85});break;
     case 'close':t=L.close(s,any());break;
     case 'swap':t=L.swap(s,any(),any());break;
     case 'sides':t=f0.dividers.length?L.swap(s,pick(f0.dividers).id):s;break;
     case 'move':t=L.move(s,any(),R()<.15?null:any(),pick(SIDES));break;
     case 'resize':{
      if(!f0.dividers.length)break;
      const d=pick(f0.dividers),delta=int(-600,600),snap=R()<.3?10:0;t=L.resize(s,d.id,delta,{...v,snap});
      if(!snap){
       const d2=L.fit(t,v).dividers.find(x=>x.id===d.id),at=q=>q.axis==='x'?q.x:q.y;assert.ok(d2,'the divider is still there');
       const moved=at(d2)-at(d);assert.ok(moved===0||Math.sign(moved)===Math.sign(delta),'it moves the way it was dragged');assert.ok(Math.abs(moved)<=Math.abs(delta),'never further');
       if(moved===0)assert.equal(t,s,'a drag that moves nothing changes nothing');
      }
      break;
     }
     case 'equalise':t=L.equalise(s,R()<.5||!f0.dividers.length?undefined:pick(f0.dividers).id);break;
     case 'turn':t=f0.dividers.length?L.turn(s,pick(f0.dividers).id):s;break;
     case 'max':t=L.maximise(s,any());break;
     case 'unmax':t=L.unmaximise(s);break;
     case 'preset':t=L.preset(s,pick(L.PRESETS),R()<.3?{fill:{kind:'picker'}}:{});break;
     case 'replace':t=L.replace(s,any(),{kind:pick(KINDS),title:'R'+k});break;
     case 'focus':t=L.focus(s,any());break;
     case 'next':t=L.focusNext(s,R()<.3?{tabs:true}:R()<.5?{among:f0.panes.map(p=>p.id)}:{});break;
     case 'prev':t=L.focusPrev(s);break;
    }
    log.push(op);
    assert.equal(L.save(s),before,'the state given is never changed');
    invariants(t);
    const back=L.load(L.save(t));assert.deepEqual(back.fixes,[],'a saved desk needs no repair');assert.deepEqual(back.state,t);
    for(const view of [v,views()]){
     const snap=L.save(t),f=L.fit(t,view);check(f,t,view.width,view.height,view.minW,view.minH);checks++;
     assert.equal(L.save(t),snap,'fit never changes the state');
    }
    const huge=L.fit(t,{width:9000,height:9000,minW:{page:520,pdf:380,'*':300},minH:290});
    assert.ok(!huge.collapsed.length&&!huge.turned.length&&!huge.under,'a big window shows the desk as saved');
    s=t;
   }
  }catch(error){error.message=`seed ${seed} after ${log.join(' ')}: ${error.message}`;throw error;}
 }
 assert.ok(checks>=SEQS*OPS*2);
});
