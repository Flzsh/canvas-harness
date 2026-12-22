/*! @preserve Canvas Harness original creator: Flzsh. Project: org.flzsh.canvas-harness. */
// Multitask: the layout engine of the desk (several Canvas pages, PDFs and tools side by side, as a split screen).
// Pure: no page, no DOM, no storage, no clock, no requires. The pane UI, the desk shell and the tests all use it.
//
// The state is plain JSON, saved whole and restored by load():
//   {v:1, limit, panes:[{id,kind,url,ref,title}], root, focus, recent:[ids], wide, next[, took]}
//   panes    every open pane, in the desk's stable order (the order a preset fills its places in; open puts a new pane
//            just after the one it opened beside, swap trades two panes' turns)
//   root     the split tree. A split is {t:'row'|'col', kids, sizes, alt?}: row = side by side, col = stacked; sizes are
//            shares summing to 1; alt = the shares used while a small window has turned this split the other way.
//            A leaf is a place, {t:'slot', ids, on}: one or more panes as tabs, `on` the one showing.
//   focus    the focused pane, always the one showing in its place. recent = every pane, most recently focused first.
//   wide     the focused pane fills the desk (maximised); the tree is kept as it was. Closing that pane ends it.
//   took     [[pane id, the pane whose room it took], ...], in the order they were taken (a move takes anew, so
//            it is last; the order never depends on what an id looks like). A pane opened or moved beside a pane took
//            its share from that one pane. When a pane alone in its place leaves it (closed, or moved), in split q:
//            1. a pane still here took its room from it: the others in q share its room by their shares, as before;
//            2. else, if it remembers the pane it took from: its share goes to the panes standing where it took it,
//               that pane and every pane that took room from one of those after it took its own; each through the
//               child of q that holds its place (a side split downward since is credited as its column), the children
//               by their shares. One of them not under q: as before;
//            3. else as before.
//            Left out when empty. Forgotten wherever it is in doubt: Equal (everywhere; on one split, what its own
//            places took and every taking between two of its children) and a preset (they set the shares anew), a swap
//            (the shares stay where the panes were), a pane that moves or goes.
// Splits and places are named by their path in the tree ('r' the root, 'r.1.0' the first child of the second child);
// a divider by 'path|a|b' (its split, and the two children it stands between).
// Every operation returns a new state, or the very same object when nothing changed. That is also how a refusal shows
// (the limit is reached, an id is not known): next===state means nothing happened.
//
//   create({limit,panes})            a new desk (limit = the most panes, tabs included: default 4, at most 12); the
//                                    panes given stand side by side in equal shares
//   open(s,target,side,content,o)    a new pane beside `target` (a pane id; null = the desk's own edge) on 'left',
//                                    'right','top','bottom', or 'tab' (into target's place). o: {share:.1-.9, focus:false}.
//                                    The new pane is focused, so its id is next.focus.
//   close(s,id) . swap(s,a,b) . swap(s,dividerId) . move(s,id,target,side,o) . replace(s,id,content)
//   resize(s,dividerId,deltaPx,view) . equalise(s,ref?) . turn(s,ref) . maximise(s,id?) . unmaximise(s)
//   preset(s,name,{fill}) . presets(s,view) . focus(s,id) . focusNext(s,o) . focusPrev(s,o)
//   fit(s,width,height,minW,minH,{gap}) or fit(s,view)   the rectangles of every pane and divider, in whole pixels
//   save(s) -> text . load(text|object,{limit}) -> {state, fixes, error}
// view = {width, height, minW, minH, gap, snap}. minW and minH are a number or a map by kind ({page:520, pdf:380,
// '*':300}). gap is the divider's thickness (16).
//
// When the window is too small for the tree, fit() degrades in this order and says what it did. It never changes the
// state, so a wider window brings the arrangement back:
//   1. turn splits the other way: the fewest turns first; with as many, turning rows into columns before columns
//      into rows; then the outer split first;
//   2. if no set of turns fits, fold the place focused longest ago (never the focused pane's) into tabs behind its
//      neighbour across the divider, and try 1 again with what is left;
//   3. one place left that is still too small: it fills the desk and `under` is set.
(function(root){
 'use strict';
 const VERSION=1,LIMIT=4,MOST=12,GAP=16,MIN_W=360,MIN_H=260,DEPTH=24,NODES=200,BIG=100000;
 const SIDES=['left','right','top','bottom'],TABS=['tab','center'],KINDS=['page','pdf','reading','home','tools','picker'];
 const SNAPS=[1/3,1/2,2/3],FIELDS=['id','kind','url','ref','title'];
 const ID=/^[A-Za-z0-9][A-Za-z0-9_-]{0,39}$/,KIND=/^[a-z][a-z0-9-]{0,23}$/,PATH=/^r(\.\d{1,2})*$/;
 const tok=(re,v)=>typeof v==='string'&&re.test(v);
 const isObj=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
 const isSlot=n=>isObj(n)&&n.t==='slot',isSplit=n=>isObj(n)&&(n.t==='row'||n.t==='col');
 const other=t=>t==='row'?'col':'row';
 const sum=a=>a.reduce((x,y)=>x+y,0);
 const clone=v=>JSON.parse(JSON.stringify(v));
 const r6=n=>Math.round(n*1e6)/1e6;
 const int=(n,low=0,high=BIG)=>{n=Number(n);return Number.isNaN(n)?low:Math.min(high,Math.max(low,Math.floor(n)));};
 const lim=n=>n==null||Number.isNaN(Number(n))?LIMIT:int(n,1,MOST);
 const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
 const same=(a,b)=>{try{return JSON.stringify(a)===JSON.stringify(b);}catch{return false;}};
 const ok=s=>isObj(s)&&Array.isArray(s.panes)&&Array.isArray(s.recent);
 // (an operation that changed nothing gives back the state it was given)
 const done=(s,t)=>same(s,t)?s:t;

 // ---------------------------------------------------------------- a pane's content
 const text=(v,max)=>typeof v==='string'?v.replace(/[\u0000-\u001f\u007f]/g,' ').trim().slice(0,max):'';
 function url(v){
  if(typeof v!=='string')return '';const u=v.trim();if(u.length>4096)return '';
  // (never a script address: the UI puts urls in frames)
  return /^(javascript|vbscript|data):/i.test(u.replace(/[\u0000- \u007f]/g,''))?'':u;
 }
 function ref(v){
  if(v==null)return null;
  if(typeof v==='string')return v.slice(0,512);
  if(typeof v==='number')return Number.isFinite(v)?v:null;
  if(typeof v==='boolean')return v;
  if(typeof v==='object')try{const t=JSON.stringify(v);return t.length<=2048?JSON.parse(t):null;}catch{return null;}
  return null;
 }
 // kind: any short token ('page', 'pdf', 'reading', 'home', 'tools', 'picker' are the ones the plan names)
 const content=c=>(c=isObj(c)?c:{},{kind:tok(KIND,c.kind)?c.kind:'page',url:url(c.url),ref:ref(c.ref),title:text(c.title,200)});

 // ---------------------------------------------------------------- reading the tree
 function walk(node,fn,path='r',parent=null,index=-1){
   if(!node)return;
   fn(node,path,parent,index);
   if(isSplit(node))node.kids.forEach((k,i)=>walk(k,fn,path+'.'+i,node,i));
 }
 function places(tree){const out=[];walk(tree,(n,path,parent,index)=>{if(isSlot(n))out.push({slot:n,path,parent,index});});return out;}
 const placeOf=(s,id)=>places(s.root).find(p=>p.slot.ids.includes(id))||null;
 const paneOf=(s,id)=>s.panes.find(p=>p.id===id)||null;
 const order=s=>ok(s)?places(s.root).flatMap(p=>p.slot.ids):[];
 const shown=s=>ok(s)?places(s.root).map(p=>p.slot.on):[];
 const mostRecent=(s,ids)=>s.recent.find(id=>ids.includes(id))??ids[0];
 function nodeAt(tree,where){
  if(typeof where!=='string')return null;const path=where.split('|')[0];if(!PATH.test(path))return null;
  let n=tree;for(const part of path.split('.').slice(1)){if(!isSplit(n))return null;n=n.kids[+part];}
  return n||null;
 }

 // ---------------------------------------------------------------- shares and the tidy tree
 // shares that are all above 0 and sum to 1 (to the sixth place; the rounding goes to the largest)
 function unit(a){
  const n=a.length;if(!n)return [];
  let v=a.map(x=>Number.isFinite(x)&&x>0?x:0);const s=sum(v);
  v=s>0?v.map(x=>Math.max(x/s,1e-4)):v.map(()=>1/n);
  const s2=sum(v);v=v.map(x=>r6(x/s2));
  let big=0;v.forEach((x,i)=>{if(x>v[big])big=i;});v[big]=r6(v[big]+1-sum(v));
  return v;
 }
 function norm(sizes,n){
  if(!Array.isArray(sizes)||sizes.length!==n||!sizes.every(x=>Number.isFinite(x)&&x>0))return unit(Array(n).fill(1));
  return Math.abs(sum(sizes)-1)<=1e-5?sizes.slice():unit(sizes);
 }
 // empty places and splits go, a split of one is its child, a split inside one of its own direction is merged into it
 function tidy(node){
  if(!node)return null;
  if(isSlot(node)){if(!node.ids.length)return null;if(!node.ids.includes(node.on))node.on=node.ids[0];return node;}
  const shares=norm(node.sizes,node.kids.length),kids=[],sizes=[];let changed=false;
  node.kids.forEach((k,i)=>{
   const t=tidy(k);if(!t){changed=true;return;}
   if(t.t===node.t){changed=true;const inner=norm(t.sizes,t.kids.length);t.kids.forEach((kk,j)=>{kids.push(kk);sizes.push(shares[i]*inner[j]);});}
   else{kids.push(t);sizes.push(shares[i]);}
  });
  if(!kids.length)return null;if(kids.length===1)return kids[0];
  const out={t:node.t,kids,sizes:changed?unit(sizes):sizes};
  if(!changed&&Array.isArray(node.alt)&&node.alt.length===kids.length)out.alt=norm(node.alt,kids.length);
  return out;
 }
 // the invariants every operation ends on: a tidy tree, `recent` holds every pane once with the focused one first, the
 // focused pane is the one showing in its place
 function settle(t){
  t.root=tidy(t.root);
  const ids=t.panes.map(p=>p.id);
  t.recent=[...new Set(t.recent.filter(id=>ids.includes(id)))];
  for(const id of ids)if(!t.recent.includes(id))t.recent.push(id);
  const at=t.focus!=null?placeOf(t,t.focus):null;
  if(at)at.slot.on=t.focus;
  else{const on=shown(t);t.focus=t.recent.find(id=>on.includes(id))??null;}
  if(t.focus!=null)t.recent=[t.focus,...t.recent.filter(id=>id!==t.focus)];
  else t.wide=false;
  // (the room a pane took names two panes that are both still here, or it is forgotten; one taking a pane, the last)
  if(t.took!==undefined){
   const list=Array.isArray(t.took)?t.took:[],seen=new Set(),kept=[];
   for(let i=list.length-1;i>=0;i--){
     const e=list[i];
     if(Array.isArray(e)&&e.length===2&&e[0]!==e[1]&&ids.includes(e[0])&&ids.includes(e[1])&&!seen.has(e[0])){seen.add(e[0]);kept.unshift([e[0],e[1]]);}
   }
   keepTook(t,kept);
  }
  return t;
 }
 // the room each pane took, in the order taken
 const tookList=t=>Array.isArray(t.took)?t.took:[];
 function keepTook(t,list){if(list.length)t.took=list;else delete t.took;}
 function newId(t,c){
  if(isObj(c)&&tok(ID,c.id)&&!paneOf(t,c.id))return c.id;
  let n=int(t.next,1,1e9);while(paneOf(t,'p'+n))n++;t.next=n+1;return 'p'+n;
 }
 const shareOf=v=>Number.isFinite(v)&&v>=.1&&v<=.9?v:null;
 // the room each pane took: forget what these panes took, and what was taken from them
 function forget(t,ids){
  if(t.took===undefined)return;const set=new Set(ids);
  keepTook(t,tookList(t).filter(([a,b])=>!set.has(a)&&!set.has(b)));
 }
 // a new place for `id` beside the place of `target` (or along the desk's edge when target is null); beside a pane, it
 // takes its room from that pane, and remembers it (took, as the newest taking)
 function put(t,target,side,id,share){
  const leaf={t:'slot',ids:[id],on:id};
  if(target!=null)t.took=[...tookList(t).filter(e=>e[0]!==id),[id,target]];else forget(t,[id]);
  if(!t.root){t.root=leaf;return;}
  const dir=side==='left'||side==='right'?'row':'col',first=side==='left'||side==='top',part=shareOf(share);
  if(target==null){
   const r=t.root;
   if(r.t===dir){
    const p=part??1/(r.kids.length+1),sizes=norm(r.sizes,r.kids.length).map(x=>x*(1-p));
    if(first){r.kids.unshift(leaf);sizes.unshift(p);}else{r.kids.push(leaf);sizes.push(p);}
    r.sizes=unit(sizes);delete r.alt;
   }else{const p=part??.5;t.root={t:dir,kids:first?[leaf,r]:[r,leaf],sizes:unit(first?[p,1-p]:[1-p,p])};}
   return;
  }
  const at=placeOf(t,target),p=part??.5;
  if(at.parent&&at.parent.t===dir){
   const q=at.parent,sizes=norm(q.sizes,q.kids.length),whole=sizes[at.index],k=first?at.index:at.index+1;
   sizes[at.index]=whole*(1-p);q.kids.splice(k,0,leaf);sizes.splice(k,0,whole*p);q.sizes=unit(sizes);delete q.alt;
  }else{
   const split={t:dir,kids:first?[leaf,at.slot]:[at.slot,leaf],sizes:unit(first?[p,1-p]:[1-p,p])};
   if(at.parent)at.parent.kids[at.index]=split;else t.root=split;
  }
 }
 // take a pane out of its place (its place keeps its other tabs, the most recently focused of them showing)
 // a pane alone in its place, that no pane here took room from and that remembers the pane it took its own
 // from (took): its share goes to the panes standing where it took it (that pane, and each that took room from one of
 // those after it took its own), through the children of its split that hold them, by their shares. Otherwise, or
 // when one of them stands outside that split, the place goes and the others there share its room by their shares (tidy).
 function detach(t,id){
  const at=placeOf(t,id);if(!at)return;const sl=at.slot,q=at.parent,list=tookList(t),mine=list.findIndex(e=>e[0]===id);
  if(sl.ids.length===1&&q&&mine>=0&&!list.some(e=>e[1]===id)){
   const there=new Set([list[mine][1]]);
   for(const [a,b] of list.slice(mine+1))if(there.has(b))there.add(a);
   const kids=new Set();let all=true;
   for(const x of there){const i=q.kids.findIndex((k,n)=>n!==at.index&&places(k).some(p=>p.slot.ids.includes(x)));if(i<0){all=false;break;}kids.add(i);}
   if(all){
    const sizes=norm(q.sizes,q.kids.length),give=sizes[at.index],of=sum([...kids].map(i=>sizes[i]));
    for(const i of kids)sizes[i]+=give*sizes[i]/of;
    q.kids.splice(at.index,1);sizes.splice(at.index,1);q.sizes=unit(sizes);delete q.alt;
    t.root=tidy(t.root);return;
   }
  }
  sl.ids=sl.ids.filter(x=>x!==id);if(sl.on===id&&sl.ids.length)sl.on=mostRecent(t,sl.ids);
  t.root=tidy(t.root);
 }
 // the given panes take their turns in the stable order as they now stand in the tree
 function reorder(t,ids){
  const set=new Set(ids),spots=[],byId=new Map(t.panes.map(p=>[p.id,p]));
  t.panes.forEach((p,i)=>{if(set.has(p.id))spots.push(i);});
  const seq=order(t).filter(id=>set.has(id));spots.forEach((i,k)=>{t.panes[i]=byId.get(seq[k]);});
 }

 // ---------------------------------------------------------------- operations
 function create(opts){
  opts=isObj(opts)?opts:{};
  let s={v:VERSION,limit:lim(opts.limit),panes:[],root:null,focus:null,recent:[],wide:false,next:1};
  if(Array.isArray(opts.panes)){for(const c of opts.panes)s=open(s,s.focus,'right',c);s=equalise(s);}
  return s;
 }
 const canOpen=s=>ok(s)&&s.panes.length<s.limit;
 function open(s,target,side,c,opts){
  opts=isObj(opts)?opts:{};
  if(!canOpen(s))return s;
  const tab=TABS.includes(side);if(!tab&&!SIDES.includes(side))return s;
  if(target!=null&&!placeOf(s,target))return s;
  const t=clone(s),id=newId(t,c),at=target!=null?t.panes.findIndex(p=>p.id===target):-1;
  t.panes.splice(at>=0?at+1:t.panes.length,0,{id,...content(c)});
  const host=target??t.focus,into=tab&&t.root?placeOf(t,host):null;
  if(into)into.slot.ids.splice(into.slot.ids.indexOf(host)+1,0,id);
  else put(t,target,side,id,opts.share);
  if(opts.focus!==false){t.focus=id;t.recent.unshift(id);}else t.recent.push(id);
  t.wide=false;
  return settle(t);
 }
 function close(s,id){
  if(!ok(s)||!paneOf(s,id))return s;
  const t=clone(s);
  t.panes=t.panes.filter(p=>p.id!==id);t.recent=t.recent.filter(x=>x!==id);
  // (the pane that fills the desk closes: every pane comes back, the next one does not fill it)
  detach(t,id);if(t.focus===id){t.focus=null;t.wide=false;}
  return settle(t);
 }
 // two panes trade places (the shares stay where they are); or, given a divider, the two sides of it trade places
 function swap(s,a,b){
  if(!ok(s))return s;
  if(b===undefined&&typeof a==='string'&&a.includes('|'))return swapSides(s,a);
  if(a===b||!placeOf(s,a)||!placeOf(s,b))return s;
  const t=clone(s),A=placeOf(t,a),B=placeOf(t,b);
  if(A.slot===B.slot){const ids=A.slot.ids,i=ids.indexOf(a),j=ids.indexOf(b);ids[i]=b;ids[j]=a;}
  else{
   forget(t,[a,b]);
   A.slot.ids[A.slot.ids.indexOf(a)]=b;B.slot.ids[B.slot.ids.indexOf(b)]=a;
   if(A.slot.on===a)A.slot.on=b;if(B.slot.on===b)B.slot.on=a;
  }
  reorder(t,[a,b]);
  return done(s,settle(t));
 }
 function swapSides(s,divider){
  const [path,a,b]=divider.split('|'),i=Number(a),j=Number(b),n0=nodeAt(s.root,path);
  if(!isSplit(n0)||!Number.isInteger(i)||!Number.isInteger(j)||i===j||!n0.kids[i]||!n0.kids[j])return s;
  const t=clone(s),n=nodeAt(t.root,path);
  [n.kids[i],n.kids[j]]=[n.kids[j],n.kids[i]];
  const both=[n.kids[i],n.kids[j]].flatMap(k=>places(k).flatMap(p=>p.slot.ids));
  forget(t,both);reorder(t,both);
  return done(s,settle(t));
 }
 // a pane goes to a side of another pane (or of the desk, target null), or into its place as a tab; it is focused
 function move(s,id,target,side,opts){
  if(!ok(s)||!paneOf(s,id)||id===target)return s;
  const tab=TABS.includes(side);if(!tab&&!SIDES.includes(side))return s;
  if(target==null?tab:!placeOf(s,target))return s;
  const t=clone(s);detach(t,id);forget(t,[id]);
  if(tab){const at=placeOf(t,target);at.slot.ids.push(id);at.slot.on=id;}
  else put(t,target,side,id,isObj(opts)?opts.share:null);
  t.focus=id;t.wide=false;
  return done(s,settle(t));
 }
 function replace(s,id,c){
  if(!ok(s))return s;const i=s.panes.findIndex(p=>p.id===id);if(i<0)return s;
  const t=clone(s);t.panes[i]={id,...content(c)};return done(s,t);
 }
 // drag a divider by whole pixels, as the window shows it now (turned or folded too); both sides keep their minimum.
 // view.snap (px): a divider that ends this near a third, a half or two thirds of its split lands on it.
 function resize(s,divider,delta,view){
  if(!ok(s))return s;
  const v=viewOf(view),{out,splits}=compute(s,v),d=out.dividers.find(x=>x.id===divider);if(!d)return s;
  const sp=splits.get(d.node),j=sp.idx.indexOf(d.a),px=sp.px.slice(),pair=px[j]+px[j+1];
  const low=sp.lows[j],high=pair-sp.lows[j+1];if(high<low)return s;
  let want=px[j]+Math.round(Number(delta)||0);
  if(v.snap>0){const before=sum(px.slice(0,j));for(const f of SNAPS){const at=Math.round(f*sp.avail)-before;if(Math.abs(want-at)<=v.snap){want=at;break;}}}
  const size=Math.min(high,Math.max(low,want));if(size===px[j])return s;
  px[j]=size;px[j+1]=pair-size;
  const t=clone(s),n=nodeAt(t.root,d.node),key=sp.turned?'alt':'sizes';
  const shares=Array.isArray(n[key])&&n[key].length===n.kids.length?n[key].slice():unit(n.kids.map(()=>1));
  const seen=sum(sp.idx.map(i=>shares[i])),all=sum(px);
  if(all>0)sp.idx.forEach((i,k)=>{shares[i]=px[k]/all*seen;});
  n[key]=unit(shares);
  return done(s,t);
 }
 // equal shares everywhere, or in one split (a path or a divider id)
 function equalise(s,where){
  if(!ok(s)||!s.root)return s;
  const t=clone(s),even=n=>{if(isSplit(n)){n.sizes=unit(n.kids.map(()=>1));delete n.alt;}};
  // (the room a pane took is forgotten where the shares are set anew: everywhere; or in that one split, what its own
  //  places took and what was taken from them, and every taking between two of its children)
  if(where==null){walk(t.root,even);delete t.took;}
  else{
   const n=nodeAt(t.root,where);if(!isSplit(n))return s;even(n);
   if(t.took!==undefined){
    const kid=id=>n.kids.findIndex(k=>places(k).some(p=>p.slot.ids.includes(id))),own=i=>i>=0&&isSlot(n.kids[i]);
    keepTook(t,tookList(t).filter(([a,b])=>{const i=kid(a),j=kid(b);return !own(i)&&!own(j)&&!(i>=0&&j>=0&&i!==j);}));
   }
  }
  return done(s,t);
 }
 // side by side <-> stacked, for one split (a path or a divider id)
 function turn(s,where){
  if(!ok(s)||!isSplit(nodeAt(s.root,where)))return s;
  const t=clone(s),n=nodeAt(t.root,where);n.t=other(n.t);delete n.alt;t.wide=false;
  return done(s,settle(t));
 }
 function focus(s,id){
  if(!ok(s)||!placeOf(s,id))return s;
  const t=clone(s);t.focus=id;t.recent=[id,...t.recent.filter(x=>x!==id)];
  return done(s,settle(t));
 }
 // the next (or previous) showing pane in reading order; o.tabs: every pane, tabs too; o.among: only these ids (the
 // ones fit() shows, say)
 function step(s,by,opts){
  if(!ok(s))return s;opts=isObj(opts)?opts:{};
  let list=opts.tabs?order(s):shown(s);
  if(Array.isArray(opts.among))list=list.filter(id=>id===s.focus||opts.among.includes(id));
  if(!list.length)return s;
  const i=list.indexOf(s.focus);
  return focus(s,list[i<0?(by>0?0:list.length-1):(i+by+list.length)%list.length]);
 }
 const focusNext=(s,o)=>step(s,1,o),focusPrev=(s,o)=>step(s,-1,o);
 // the focused pane (or id) fills the desk; it stays wide while the focus moves, until unmaximise or until the pane
 // filling it closes
 function maximise(s,id){
  if(!ok(s))return s;id=id??s.focus;if(!placeOf(s,id))return s;
  const t=clone(s);t.focus=id;t.recent=[id,...t.recent.filter(x=>x!==id)];t.wide=true;
  return done(s,settle(t));
 }
 function unmaximise(s){if(!ok(s)||!s.wide)return s;const t=clone(s);t.wide=false;return t;}

 // ---------------------------------------------------------------- presets
 // each place has a rank (the order it is filled in: the large place first) and may want a kind
 const P=(rank,want)=>({t:'place',rank,want}),row=(kids,sizes)=>({t:'row',kids,sizes}),col=(kids,sizes)=>({t:'col',kids,sizes});
 const PRESETS={
  one:P(0),
  side:row([P(0),P(1)]),
  stack:col([P(0),P(1)]),
  'big-left':row([P(0),col([P(1),P(2)])],[.6,.4]),
  'big-right':row([col([P(1),P(2)]),P(0)],[.4,.6]),
  'big-top':col([P(0),row([P(1),P(2)])],[.6,.4]),
  three:row([P(0),P(1),P(2)]),
  grid:col([row([P(0),P(1)]),row([P(2),P(3)])]),
  'big-three':row([P(0),col([P(1),P(2),P(3)])],[.6,.4]),
  reading:row([P(0,'page'),P(1,'pdf')],[.62,.38]),
  'reading-mirror':row([P(1,'pdf'),P(0,'page')],[.38,.62]),
 };
 const spotsOf=tpl=>{const out=[];(function find(n){if(n.t==='place')out.push(n);else n.kids.forEach(find);})(tpl);return out.sort((a,b)=>a.rank-b.rank);};
 // The panes fill the places in the stable order: first a place that wants a kind takes the first pane of that kind,
 // then the rest in rank order. Panes beyond the places become tabs (of a place wanting their kind, else of the last
 // place); places beyond the panes are left out, or given new panes of o.fill's content.
 function preset(s,name,opts){
  if(!ok(s)||typeof name!=='string'||!own(PRESETS,name))return s;
  opts=isObj(opts)?opts:{};
  const t=clone(s),tpl=clone(PRESETS[name]),spots=spotsOf(tpl);
  if(opts.fill!=null)while(t.panes.length<Math.min(t.limit,spots.length)){const id=newId(t,null);t.panes.push({id,...content(opts.fill)});t.recent.push(id);}
  if(!t.panes.length)return s;
  const ids=t.panes.map(p=>p.id),kind=id=>paneOf(t,id).kind,used=new Set();
  const take=test=>{const id=ids.find(x=>!used.has(x)&&test(x));if(id!==undefined)used.add(id);return id;};
  for(const p of spots)if(p.want){const id=take(x=>kind(x)===p.want);if(id!==undefined)p.ids=[id];}
  for(const p of spots)if(!p.ids){const id=take(()=>true);if(id!==undefined)p.ids=[id];}
  for(const id of ids)if(!used.has(id)){const home=spots.find(p=>p.ids&&p.want===kind(id))||[...spots].reverse().find(p=>p.ids);home.ids.push(id);used.add(id);}
  const build=n=>n.t==='place'?(n.ids?{t:'slot',ids:n.ids,on:n.ids[0]}:null):{t:n.t,kids:n.kids.map(build),sizes:n.sizes};
  t.root=tidy(build(tpl));t.wide=false;delete t.took;
  return done(s,settle(t));
 }
 // every preset, how many places it has, and whether it shows without folding or turning in this view (filled with
 // pickers up to its places)
 function presets(s,view){
  return Object.keys(PRESETS).map(name=>{
   const slots=spotsOf(PRESETS[name]).length;
   if(!ok(s)||slots>s.limit)return {name,slots,fits:false};
   const r=fit(preset(s,name,{fill:{kind:'picker'}}),view);
   return {name,slots,fits:r.fits&&!r.empty};
  });
 }

 // ---------------------------------------------------------------- fit: the rectangles
 function viewOf(a,b,c,d,e){
  const v=isObj(a)?a:{width:a,height:b,minW:c,minH:d,...(isObj(e)?e:{})};
  return {W:int(v.width),H:int(v.height),minW:v.minW??MIN_W,minH:v.minH??MIN_H,gap:v.gap==null?GAP:int(v.gap,0,200),snap:int(v.snap,0,200)};
 }
 function minOf(spec,kind,dflt){
  if(isObj(spec))spec=own(spec,kind)?spec[kind]:spec['*'];
  if(spec==null||typeof spec==='object'||Number.isNaN(Number(spec)))return dflt;
  return int(spec);
 }
 // the smallest [width,height] a part of the shown tree can take, with some splits turned
 function least(n,turned,need,gap){
  if(n.t==='slot')return need.get(n.on);
  const dir=turned.has(n.path)?other(n.t):n.t,ms=n.kids.map(k=>least(k,turned,need,gap)),g=gap*(ms.length-1);
  return dir==='row'?[sum(ms.map(m=>m[0]))+g,Math.max(...ms.map(m=>m[1]))]:[Math.max(...ms.map(m=>m[0])),sum(ms.map(m=>m[1]))+g];
 }
 // the order sets of turns are tried in (cached by the splits' directions in reading order)
 const TRIES=new Map();
 function tries(types){
  const key=types.join(',');if(TRIES.has(key))return TRIES.get(key);
  const n=types.length,list=[];
  for(let m=0;m<(1<<n);m++){const b=[];for(let i=0;i<n;i++)if(m&(1<<i))b.push(i);list.push({m,b,rows:b.filter(i=>types[i]==='row').length});}
  list.sort((x,y)=>x.b.length-y.b.length||y.rows-x.rows||(()=>{for(let i=0;i<x.b.length;i++)if(x.b[i]!==y.b[i])return x.b[i]-y.b[i];return 0;})());
  if(TRIES.size>64)TRIES.clear();
  const masks=list.map(x=>x.m);TRIES.set(key,masks);return masks;
 }
 // whole pixels for the children of a split: by share, none under its minimum, the rest by largest remainder
 function deal(avail,shares,lows){
  const n=shares.length;let f=shares.map(x=>Number.isFinite(x)&&x>0?x:0);if(f.every(x=>x===0))f=f.map(()=>1);
  if(sum(lows)>avail)lows=lows.map(()=>0);
  const fixed=Array(n).fill(false),out=Array(n).fill(0);
  for(;;){
   const free=avail-sum(lows.filter((_,i)=>fixed[i])),weight=sum(f.filter((_,i)=>!fixed[i])),open=fixed.filter(x=>!x).length;
   let again=false;
   for(let i=0;i<n;i++)if(!fixed[i]){out[i]=weight>0?free*f[i]/weight:free/open;if(out[i]<lows[i]){fixed[i]=true;again=true;}}
   if(!again||fixed.every(Boolean))break;
  }
  for(let i=0;i<n;i++)if(fixed[i])out[i]=lows[i];
  const whole=out.map(Math.floor);let rest=avail-sum(whole);
  const byPart=out.map((x,i)=>[x-Math.floor(x),i]).sort((a,b)=>b[0]-a[0]||a[1]-b[1]);
  for(let k=0;rest>0;k=(k+1)%n){whole[byPart[k][1]]++;rest--;}
  return whole;
 }
 const copy=(n,path)=>n.t==='slot'?{t:'slot',path,ids:n.ids,on:n.on}:{t:n.t,path,src:n,kids:n.kids.map((k,i)=>copy(k,path+'.'+i)),idx:n.kids.map((_,i)=>i)};
 const slotsIn=n=>n.t==='slot'?[n]:n.kids.flatMap(slotsIn);
 function parentOf(tree,node){
  let found=null;
  (function visit(n){if(n.t==='slot'||found)return;n.kids.forEach((k,i)=>{if(k===node)found={p:n,i};else visit(k);});})(tree);
  return found;
 }
 function lay(n,x,y,w,h,c){
  if(n.t==='slot'){const folded=(c.folded.get(n.path)||[]).slice();c.out.panes.push({id:n.on,x,y,w,h,place:n.path,tabs:[...n.ids,...folded],folded});return;}
  const turned=c.turned.has(n.path),dir=turned?other(n.t):n.t,count=n.kids.length;
  const avail=Math.max(0,(dir==='row'?w:h)-c.gap*(count-1));
  const shares=turned?(Array.isArray(n.src.alt)&&n.src.alt.length===n.src.kids.length?n.src.alt:null):n.src.sizes;
  const lows=n.kids.map(k=>least(k,c.turned,c.need,c.gap)[dir==='row'?0:1]);
  const px=deal(avail,n.idx.map(i=>shares?shares[i]:1),lows);
  c.splits.set(n.path,{turned,dir,idx:n.idx.slice(),px,lows,avail});
  let at=dir==='row'?x:y;
  n.kids.forEach((k,i)=>{
   if(dir==='row')lay(k,at,y,px[i],h,c);else lay(k,x,at,w,px[i],c);
   at+=px[i];
   if(i<count-1){
    const a=n.idx[i],b=n.idx[i+1],id=`${n.path}|${a}|${b}`;
    c.out.dividers.push(dir==='row'?{id,x:at,y,w:c.gap,h,axis:'x',node:n.path,a,b,turned}:{id,x,y:at,w,h:c.gap,axis:'y',node:n.path,a,b,turned});
    at+=c.gap;
   }
  });
 }
 function compute(s,v){
  const out={width:v.W,height:v.H,gap:v.gap,panes:[],dividers:[],hidden:[],collapsed:[],turned:[],fits:true,under:false,wide:false,empty:false};
  const splits=new Map();
  if(!ok(s)||!s.root){out.empty=true;return {out,splits};}
  const need=new Map(s.panes.map(p=>[p.id,[minOf(v.minW,p.kind,MIN_W),minOf(v.minH,p.kind,MIN_H)]]));
  const needOf=id=>need.get(id)||[MIN_W,MIN_H];
  const reading=order(s),rank=id=>reading.indexOf(id);
  if(s.wide&&s.focus!=null){
   const at=placeOf(s,s.focus);
   if(at){
    const [w,h]=needOf(s.focus);out.wide=true;out.under=v.W<w||v.H<h;out.fits=!out.under;
    out.panes.push({id:s.focus,x:0,y:0,w:v.W,h:v.H,place:at.path,tabs:at.slot.ids.slice(),folded:[]});
    for(const id of reading)if(id!==s.focus)out.hidden.push({id,behind:s.focus,why:at.slot.ids.includes(id)?'tab':'wide'});
    return {out,splits};
   }
  }
  const sized={get:id=>needOf(id)};
  let d=copy(s.root,'r'),turned=null;const folded=new Map(),gone=[];
  for(;;){
   const list=[];(function visit(n){if(n.t!=='slot'){list.push(n);n.kids.forEach(visit);}})(d);
   for(const m of tries(list.map(n=>n.t))){
    const set=new Set(list.filter((_,i)=>m&(1<<i)).map(n=>n.path)),[w,h]=least(d,set,sized,v.gap);
    if(w<=v.W&&h<=v.H){turned=set;break;}
   }
   if(turned)break;
   const live=slotsIn(d);
   if(live.length<=1){turned=new Set();out.under=true;break;}
   // fold the place focused longest ago (a tie: the later in reading order), never the focused pane's
   const age=n=>Math.min(...n.ids.map(id=>{const i=s.recent.indexOf(id);return i<0?Infinity:i;}));
   let victim=null;for(const n of live)if(!n.ids.includes(s.focus)&&(!victim||age(n)>=age(victim)))victim=n;
   if(!victim)victim=live[live.length-1];
   const {p,i}=parentOf(d,victim),host=i>0?slotsIn(p.kids[i-1]).pop():slotsIn(p.kids[i+1])[0];
   folded.set(host.path,[...(folded.get(host.path)||[]),...victim.ids,...(folded.get(victim.path)||[])]);folded.delete(victim.path);
   gone.push(victim);p.kids.splice(i,1);p.idx.splice(i,1);
   if(p.kids.length===1){const up=parentOf(d,p);if(up)up.p.kids[up.i]=p.kids[0];else d=p.kids[0];}
  }
  lay(d,0,0,v.W,v.H,{turned,need:sized,gap:v.gap,folded,out,splits});
  out.turned=[...turned];
  const behind=new Map();
  for(const pane of out.panes){for(const id of pane.tabs)if(id!==pane.id)behind.set(id,{id,behind:pane.id,why:pane.folded.includes(id)?'fold':'tab'});}
  out.hidden=[...behind.values()].sort((a,b)=>rank(a.id)-rank(b.id));
  out.collapsed=gone.map(n=>({id:n.on,ids:n.ids.slice(),behind:behind.get(n.on).behind}));
  out.fits=!out.under&&!gone.length&&!turned.size;
  return {out,splits};
 }
 // Every pane showing gets {id,x,y,w,h,place,tabs,folded}; every divider {id,x,y,w,h,axis,node,a,b,turned} (axis 'x':
 // a standing divider dragged left and right). Together they cover the desk exactly. hidden = every pane not showing,
 // {id,behind,why:'tab'|'fold'|'wide'}; collapsed = the places folded for this window, in order; turned = the splits
 // shown the other way; fits = shown as saved; under = even one pane is smaller than its minimum here.
 const fit=(s,a,b,c,d,e)=>compute(s,viewOf(a,b,c,d,e)).out;

 // ---------------------------------------------------------------- save and restore
 const save=s=>JSON.stringify(s);
 // Restore what save() wrote (text or the parsed object). Never throws. A damaged desk is repaired (each repair is
 // named in fixes); a desk that cannot be read, or from a newer version, gives state null and an error. o.limit
 // overrides the saved limit; panes beyond it go, the least recently focused first.
 function load(raw,opts){
  opts=isObj(opts)?opts:{};
  const fixes=[],fix=m=>{if(!fixes.includes(m))fixes.push(m);},no=error=>({state:null,fixes,error});
  let o=raw;
  if(typeof raw==='string'){if(raw.length>500000)return no('too long');try{o=JSON.parse(raw);}catch{return no('not JSON');}}
  if(!isObj(o))return no('not a saved desk');
  if(o.v===undefined)fix('version was missing');else if(o.v!==VERSION)return no('unknown version');
  const limit=opts.limit!=null?lim(opts.limit):lim(o.limit);
  if(opts.limit==null&&o.limit!==limit)fix('limit was repaired');
  const panes=[],known=new Set();
  if(o.panes!==undefined&&!Array.isArray(o.panes))fix('panes were not a list');
  const given=Array.isArray(o.panes)?o.panes:[];if(given.length>64)fix('a pane was dropped');
  for(const p of given.slice(0,64)){
   if(!isObj(p)||!tok(ID,p.id)||known.has(p.id)){fix('a pane was dropped');continue;}
   const clean={id:p.id,...content(p)};
   if(!same(clean,{id:p.id,kind:p.kind,url:p.url,ref:p.ref,title:p.title})||Object.keys(p).some(k=>!FIELDS.includes(k)))fix(`pane ${p.id} was repaired`);
   known.add(p.id);panes.push(clean);
  }
  const placed=new Set();let budget=NODES;
  const read=(n,depth)=>{
   if(--budget<0){fix('the tree was cut short');return null;}
   if(depth>DEPTH){fix('the tree was too deep');return null;}
   if(isSlot(n)){
    const list=Array.isArray(n.ids)?n.ids.slice(0,64):[];
    const ids=list.filter(id=>tok(ID,id)&&known.has(id)&&!placed.has(id));
    if(!Array.isArray(n.ids)||n.ids.length!==ids.length)fix('a place lost a pane it did not have');
    if(Object.keys(n).some(k=>!['t','ids','on'].includes(k)))fix('a place was repaired');
    ids.forEach(id=>placed.add(id));if(!ids.length)return null;
    if(!ids.includes(n.on))fix('a place showed no pane');
    return {t:'slot',ids,on:ids.includes(n.on)?n.on:ids[0]};
   }
   if(isSplit(n)){
    const kidsIn=Array.isArray(n.kids)?n.kids.slice(0,64):[];
    if(!Array.isArray(n.kids)||n.kids.length>64||Object.keys(n).some(k=>!['t','kids','sizes','alt'].includes(k)))fix('a split was repaired');
    const good=a=>Array.isArray(a)&&a.length===kidsIn.length&&a.every(x=>Number.isFinite(x)&&x>0);
    if(!good(n.sizes))fix('sizes were reset');
    const sizes=good(n.sizes)?n.sizes:kidsIn.map(()=>1);
    let alt=null;if(n.alt!==undefined){if(good(n.alt))alt=n.alt;else fix('turned sizes were reset');}
    const kids=[],ks=[],ka=[];
    kidsIn.forEach((k,i)=>{const r=read(k,depth+1);if(r){kids.push(r);ks.push(sizes[i]);if(alt)ka.push(alt[i]);}});
    if(!kids.length)return null;
    const out={t:n.t,kids,sizes:ks};if(alt&&kids.length===kidsIn.length)out.alt=ka;
    return out;
   }
   fix('an unknown part of the tree was dropped');return null;
  };
  let tree=o.root==null?null:read(o.root,0);
  const raw1=JSON.stringify(tree);tree=tidy(tree);if(JSON.stringify(tree)!==raw1)fix('the tree was tidied');
  const orphans=panes.filter(p=>!placed.has(p.id)).map(p=>p.id);
  if(orphans.length){
   fix('panes without a place were put back as tabs');
   if(!tree)tree={t:'slot',ids:orphans,on:orphans[0]};
   else{const list=places(tree),home=list.find(x=>x.slot.ids.includes(o.focus))||list[list.length-1];home.slot.ids.push(...orphans);}
  }
  const recent=Array.isArray(o.recent)?o.recent.filter(id=>tok(ID,id)&&known.has(id)):[];
  if(!Array.isArray(o.recent)||recent.length!==o.recent.length||new Set(recent).size!==recent.length||recent.length!==panes.length)fix('recent was repaired');
  if(o.wide!==undefined&&typeof o.wide!=='boolean')fix('wide was repaired');
  const next=Number.isInteger(o.next)&&o.next>=1&&o.next<=1e9?o.next:(fix('next was repaired'),1);
  const focused=tok(ID,o.focus)&&known.has(o.focus)?o.focus:null;
  if(o.focus!=null&&focused==null)fix('focus was repaired');
  const t={v:VERSION,limit,panes,root:tree,focus:focused,recent:[...new Set(recent)],wide:o.wide===true,next};
  // (the room each pane took, in the order taken; a desk saved before it has none, and a taking that names a
  //  pane not here, or a pane a second time, is dropped)
  if(o.took!==undefined){
   const took=[],seen=new Set();let bad=!Array.isArray(o.took)||!o.took.length||o.took.length>64;
   if(Array.isArray(o.took))
     for(const e of o.took.slice(0,64)){
       if(Array.isArray(e)&&e.length===2&&tok(ID,e[0])&&tok(ID,e[1])&&e[0]!==e[1]&&known.has(e[0])&&known.has(e[1])&&!seen.has(e[0])){seen.add(e[0]);took.push([e[0],e[1]]);}
       else bad=true;
     }
   if(bad)fix('a pane\'s remembered room was dropped');
   if(took.length)t.took=took;
  }
  const before=JSON.stringify(t);settle(t);if(JSON.stringify(t)!==before)fix('focus was repaired');
  while(t.panes.length>limit){
   const id=[...t.recent].reverse().find(x=>x!==t.focus);
   fix('panes beyond the limit were closed');t.panes=t.panes.filter(p=>p.id!==id);t.recent=t.recent.filter(x=>x!==id);detach(t,id);settle(t);
  }
  return {state:t,fixes,error:null};
 }

 const pane=(s,id)=>{const p=ok(s)?paneOf(s,id):null;return p?{...p}:null;};
 const api={VERSION,LIMIT,MOST,GAP,MIN_W,MIN_H,KINDS,SIDES,PRESETS:Object.keys(PRESETS),
  create,canOpen,open,close,swap,move,replace,resize,equalise,turn,maximise,unmaximise,preset,presets,focus,focusNext,focusPrev,
  fit,save,load,order,shown,pane};
 root.ReserveMultitaskLayout=api;
 if(typeof module==='object'&&module.exports)module.exports=api;
})(globalThis);
