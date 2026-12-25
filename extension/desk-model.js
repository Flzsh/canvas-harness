/*! @preserve Canvas Harness original creator: Flzsh. Project: org.flzsh.canvas-harness. */
// Multitask (the desk): the desk's pure model, over the layout engine (multitask-layout.js) and the bus's page rules
// (multitask-bus.js). Pure: no page, no DOM, no storage, no
// clock (every time is passed in). desk-shell.js asks this file every question that has an answer without a page.
//   deskView(desk) . fitDesk(s,extra,desk) . resizeDesk(s,extra,divider,delta,desk) . placeFor(s,extra,sender,content,desk,o)
//   presetsFit(s,extra,desk) . zones(s,extra,dragId,desk) . zoneAt(list,x,y) . tagFit(widths,avail)
//   shouldRestore(record,{path,now,navType}) . frameCap(level) . pdfCap(level) . levelOf(saved,weak)
//   room(cell,box,win) . tabZoom(width) . contentFor(req,o) . stillOf(pane) . routeLayout(s,extra,clips,busy)
//   addClip . dropClips . clipDivider . pushBack . makeRecord . readRecord . parkChoice . dueToPark . leaveList . yieldList
//   liveDecision . liveStays . ruleT . homeAction . addPageOrder . resettle . chordOf . keyIs . linksFor . miniRects
// desk = {width, height, tabIsHome, tabFixedSubmit}: the desk box (the strip included). extra = {[id]: {tab, pin, back,
// scroll, live, info, ruleT}}: what the engine does not keep (spec §5). Engine states are never changed in place.
(function(root){
 'use strict';
 // Sizes in CSS px (spec §4). zone: a drop band's share of a pane body, zoneMin its least size; edge: the desk's outer band.
 // (strip 0: Split has no strip above the sides; what it held is under each side's Split button)
 const SIZES=Object.freeze({strip:0,tag:30,gap:16,grip:24,snap:12,zone:.22,zoneMin:60,edge:24});
 // Least sizes by engine kind (spec §1). The tab pane is passed to the engine as kind 'tools' (fitDesk), so its own
 // minimums are set per call, and the full desk height for Home or a page with a fixed Submit bar. A side is at least
 // the phone layout's width (1366 holds three sides and a 1000 px window still splits in two; a narrow side
 // wears Home's compact layout, a Canvas page under 640 px is zoomed, never under 80 %).
 const MIN_W=Object.freeze({page:400,home:400,pdf:380,'*':300});
 const MIN_H=290;
 // Loaded frames and PDF readers by Graphics level (spec §3.8).
 const CAPS=Object.freeze({
  low:Object.freeze({frames:2,pdfs:1}),
  medium:Object.freeze({frames:2,pdfs:1}),
  high:Object.freeze({frames:3,pdfs:2}),
  xhigh:Object.freeze({frames:4,pdfs:2})
 });
 // Storage keys (spec §3.3, §3.7, §5, §6). record: sessionStorage; the others: localStorage.
 const STORE=Object.freeze({record:'reserve:desk',send:'reserve:desk-send',pdfs:'reserve:desk-pdfs',framing:'reserve:desk-framing'});
 // Times in ms (spec §3.8, §5, §6).
 // (hello: a framed pane that has not said hello this long after it was made, or after its load, is looked at: refused
 //  when its document cannot be read; a trial measured 4.3 s for a slow probe frame, so about 6 s)
 const TIMES=Object.freeze({restore:30*60*1000,park:60*1000,frameWait:12*1000,hello:6*1000,save:250,scroll:400,framing:24*60*60*1000});
 // New-pane shares (spec §3.3): the page the student came from stays the larger sheet.
 const SHARE=Object.freeze({page:.5,home:.5,'*':.4});
 // The Layout tray's pictures, in the engine's preset order: preset name -> drawing id (desk-art.js).
 const PRESET_ART=Object.freeze({one:'layout-single',side:'layout-side-by-side',stack:'layout-stacked','big-left':'layout-big-left','big-right':'layout-big-right',
  'big-top':'layout-big-top',three:'layout-three-columns',grid:'layout-four','big-three':'layout-big-three',reading:'layout-reading','reading-mirror':'layout-reading-left'});
 // The order a narrow tag gives its controls to More (spec §3.4); Close and More never go.
 // ('add': the last strap's Add a side, given first)
 const TO_MORE=Object.freeze(['add','tools','pin','follow','back','wide','face']);
 const TITLE_MIN=96,BACK_MAX=20,REF_MAX=2048;
 const DEFAULT_KEYS=Object.freeze({split:Object.freeze({alt:true,key:'w'}),next:Object.freeze({alt:true,key:'q'})});

 // ---------------------------------------------------------------- the engine and the bus, found when first used
 const need=(global,file)=>{
  if(root[global])return root[global];
  try{if(typeof require==='function')return require(file);}catch{}
  return null;
 };
 const Lay=()=>need('ReserveMultitaskLayout','./multitask-layout.js');
 const Bus=()=>need('ReserveMultitaskBus','./multitask-bus.js');
 const Path=()=>need('ReservePanePath','./pane-path.js');
 const isObj=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
 const own=(o,k)=>isObj(o)&&Object.prototype.hasOwnProperty.call(o,k);
 const num=(v,d=0)=>v!==null&&v!==''&&Number.isFinite(Number(v))?Number(v):d;
 const ok=s=>isObj(s)&&Array.isArray(s.panes)&&Array.isArray(s.recent);
 const setOf=v=>v instanceof Set?v:new Set(Array.isArray(v)?v:[]);

 // ---------------------------------------------------------------- the view and the copy fit() sees (spec §1)
 function deskView(desk){
  const d=isObj(desk)?desk:{},W=Math.max(0,Math.floor(num(d.width))),H=Math.max(0,Math.floor(num(d.height))-SIZES.strip);
  const home=d.tabIsHome===true,tall=home||d.tabFixedSubmit===true;
  return {width:W,height:H,gap:SIZES.gap,snap:SIZES.snap,
   minW:{page:MIN_W.page,home:MIN_W.home,pdf:MIN_W.pdf,'*':MIN_W['*'],tools:home?MIN_W.home:MIN_W.page},
   minH:{'*':MIN_H,tools:tall?H:MIN_H}};
 }
 const tabIdOf=(s,extra)=>ok(s)?(s.panes.find(p=>extra?.[p.id]?.tab===true)?.id??null):null;
 // the tab pane takes the 'tools' minimums of this view; a real tools pane takes the picker's (the same as tools' own)
 function deskCopy(s,extra){
  if(!ok(s))return s;
  return {...s,panes:s.panes.map(p=>extra?.[p.id]?.tab===true?{...p,kind:'tools'}:p.kind==='tools'?{...p,kind:'picker'}:p)};
 }
 function fitDesk(s,extra,desk){return Lay().fit(deskCopy(s,extra),deskView(desk));}
 // a side closes. Where it was the only other one in view and pages still stand behind the one left, one of them takes its
 // room, as wide as it was: the one in front, or behind the tab's own page the one used last. So two pages stand beside
 // each other for as long as there are two, and the last one closed ends Split. (Pages the student stacked all in one
 // place stay stacked.)
 function closeSide(s,extra,id){
  const E=Lay(),next=E.close(s,id);if(next===s||!ok(s)||!ok(next))return next;
  const was=s.root,left=next.root,tab=tabIdOf(next,extra);
  if(left?.t!=='slot'||left.ids.length<2||!left.ids.includes(tab)||!Array.isArray(was?.kids)||was.kids.length!==2)return next;
  const at=was.kids.findIndex(k=>k.t==='slot'&&k.ids.length===1&&k.ids[0]===id);if(at<0)return next;
  const out=left.on!==tab?left.on:next.recent.find(x=>x!==tab&&left.ids.includes(x));
  const side=was.t==='row'?(at?'right':'left'):(at?'bottom':'top');
  const moved=E.move(next,out,tab,side,{share:was.sizes?.[at]});
  return moved===next?next:E.focus(moved,next.focus);
 }
 // a divider dragged by delta px, in the copy's view; the kinds come back from the real state by id
 function resizeDesk(s,extra,divider,delta,desk){
  if(!ok(s))return s;
  const copy=deskCopy(s,extra),next=Lay().resize(copy,divider,delta,deskView(desk));
  if(next===copy)return s;
  const kinds=new Map(s.panes.map(p=>[p.id,p]));
  return {...next,panes:next.panes.map(p=>({...p,kind:kinds.get(p.id)?.kind??p.kind}))};
 }

 // ---------------------------------------------------------------- where a new pane goes (spec §3.3, §3.4 Add page)
 const shareOf=kind=>own(SHARE,kind)?SHARE[kind]:SHARE['*'];
 // o: {hint: a side from a drop or a message, order: the sides to try (Add page)}
 // -> {side, share}: the first side whose result fits as chosen; 'tab' when none does (a tab is never refused by fit);
 //    side null when no pane can be opened (the limit).
 function placeFor(s,extra,sender,content,desk,o){
  o=isObj(o)?o:{};
  const L=Lay(),c=isObj(content)?content:{kind:'page'},share=shareOf(c.kind);
  if(!ok(s)||!L.canOpen(s))return {side:null,share};
  const target=sender!=null&&s.panes.some(p=>p.id===sender)?sender:s.focus;
  const sides=[];
  if(typeof o.hint==='string'&&o.hint!=='auto')sides.push(o.hint==='center'?'tab':o.hint);
  for(const side of Array.isArray(o.order)?o.order:['right','bottom'])if(!sides.includes(side))sides.push(side);
  for(const side of sides){
   const tab=side==='tab';
   const next=L.open(s,target,side,{kind:c.kind,url:c.url,title:c.title},tab?{focus:false}:{share,focus:false});
   if(next===s)continue;
   if(tab||fitDesk(next,extra,desk).fits)return {side,share};
  }
  return {side:'tab',share};
 }
 // Add page's sides: the focused cell's longer side first (right when w >= h), then the other, then a tab
 const addPageOrder=cell=>isObj(cell)&&num(cell.w)<num(cell.h)?['bottom','right','tab']:['right','bottom','tab'];
 // A Picker's choice can ask for more room than the Picker did (a second Canvas Harness needs 400 px, the Picker 300),
 // so the place Add page chose may stop fitting, and fit() would fold a pane behind another as a tab. Rather than
 // that, the chosen pane goes below (then beside) a pane where everything shows: the pane focused before it first,
 // the tab's last. The same state when it fits as it is, or when no place does (the fold stays the answer then).
 function resettle(s,extra,id,desk){
  const L=Lay();if(!ok(s)||!s.panes.some(p=>p.id===id))return s;
  // (every pane must SHOW: a tab is a fit to fit(), and a Picker that found no room beside the focused pane sits in
  //  that pane's own place, so what was chosen there would cover it)
  if(s.wide)return s;
  const all=f=>f.fits&&f.panes.length===s.panes.length;
  if(all(fitDesk(s,extra,desk)))return s;
  const tab=tabIdOf(s,extra),seen=new Set([id]),order=[];
  for(const p of [...s.recent,...s.panes.map(q=>q.id)])if(!seen.has(p)&&p!==tab&&s.panes.some(q=>q.id===p)){seen.add(p);order.push(p);}
  if(tab!=null&&tab!==id)order.push(tab);
  for(const target of order)for(const side of ['bottom','right','top','left']){
   const next=L.move(s,id,target,side);
   if(next!==s&&all(fitDesk(next,extra,desk)))return next;
  }
  return s;
 }

 // ---------------------------------------------------------------- the Layout tray (spec §3.4, §4)
 // a tree's arrangement: its splits, places, the panes in them and their shares (to two places)
 const shape=n=>!n?'':n.t==='slot'?'['+n.ids.join(' ')+']':n.t+'('+n.kids.map(shape).join(',')+')'+(n.sizes||[]).map(x=>Math.round(x*50)).join('/');
 // every preset: whether it shows as chosen here (empty places filled with Pickers), whether it is the current
 // arrangement (the first one that is), and how many Pickers it would add
 function presetsFit(s,extra,desk){
  const L=Lay();
  if(!ok(s)||!s.root)return [];
  let seen=false;
  return L.PRESETS.map(name=>{
   const art=PRESET_ART[name]||'';
   const next=L.preset(s,name,{fill:{kind:'picker'}});
   // (the same places whatever the sizes: two across with a dragged divider is still Two across)
   let current=!seen&&(next===s||next.panes.length===s.panes.length&&shape(next.root).replace(/[\d/]+/g,'')===shape(s.root).replace(/[\d/]+/g,''));
   if(current)seen=true;
   if(!ok(next)||!next.root)return {name,art,fits:false,current,add:0};
   const r=fitDesk(next,extra,desk);
   return {name,art,fits:!!r.fits&&!r.empty&&!r.under,current,add:next.panes.length-s.panes.length};
  });
 }

 // ---------------------------------------------------------------- drag to place (spec §3.4)
 const rectOf=p=>({x:p.x,y:p.y,w:p.w,h:p.h});
 const inside=(r,x,y)=>x>=r.x&&x<r.x+r.w&&y>=r.y&&y<r.y+r.h;
 // The drop places while `dragId` is lifted: each {kind:'side'|'swap'|'tab'|'edge', target, side, name, hit, outline, op},
 // only those whose result fits. hit: where the pointer must be (desk-pane coordinates, below the strip); outline: the
 // rectangle the dragged pane would get; op: what to run ({fn:'move'|'swap', args}).
 function zones(s,extra,dragId,desk,given){
  const L=Lay();
  if(!ok(s)||!s.panes.some(p=>p.id===dragId))return [];
  const now=given||fitDesk(s,extra,desk),view=deskView(desk),out=[],tag=SIZES.tag;
  const was=now.panes.find(p=>p.id===dragId),same=(a,b)=>!!a&&!!b&&a.x===b.x&&a.y===b.y&&a.w===b.w&&a.h===b.h;
  // (a place that would leave the dragged pane where it is now is no place)
  const tryOp=(fn,args)=>{
   const next=fn==='swap'?L.swap(s,...args):L.move(s,...args);
   if(next===s)return null;
   const r=fitDesk(next,extra,desk);
   if(!r.fits)return null;
   const at=r.panes.find(p=>p.id===dragId);
   if(!at||fn!=='swap'&&args[2]!=='tab'&&same(at,was))return null;
   return rectOf(at);
  };
  const E=SIZES.edge;
  const edges=[['left',{x:0,y:0,w:E,h:view.height},'Beside'],['right',{x:view.width-E,y:0,w:E,h:view.height},'Beside'],
   ['top',{x:0,y:0,w:view.width,h:E},'Above'],['bottom',{x:0,y:view.height-E,w:view.width,h:E},'Below']];
  for(const [side,hit,name] of edges){
   const outline=tryOp('move',[dragId,null,side]);
   if(outline)out.push({kind:'edge',target:null,side,name,hit,outline,op:{fn:'move',args:[dragId,null,side]}});
  }
  for(const p of now.panes){
   if(p.id===dragId)continue;
   const body={x:p.x,y:p.y+tag,w:p.w,h:Math.max(0,p.h-tag)};
   const bw=Math.min(Math.max(SIZES.zoneMin,Math.round(body.w*SIZES.zone)),Math.floor(body.w/2)),
    bh=Math.min(Math.max(SIZES.zoneMin,Math.round(body.h*SIZES.zone)),Math.floor(body.h/2));
   const bands=[
    ['left',{x:body.x,y:body.y,w:bw,h:body.h},'Beside'],
    ['right',{x:body.x+body.w-bw,y:body.y,w:bw,h:body.h},'Beside'],
    ['top',{x:body.x+bw,y:body.y,w:Math.max(0,body.w-2*bw),h:bh},'Above'],
    ['bottom',{x:body.x+bw,y:body.y+body.h-bh,w:Math.max(0,body.w-2*bw),h:bh},'Below']];
   for(const [side,hit,name] of bands){
    const outline=tryOp('move',[dragId,p.id,side]);
    if(outline)out.push({kind:'side',target:p.id,side,name,hit,outline,op:{fn:'move',args:[dragId,p.id,side]}});
   }
   const mid={x:body.x+bw,y:body.y+bh,w:Math.max(0,body.w-2*bw),h:Math.max(0,body.h-2*bh)};
   const swapped=tryOp('swap',[dragId,p.id]);if(swapped)out.push({kind:'swap',target:p.id,side:null,name:'Swap',hit:mid,outline:swapped,op:{fn:'swap',args:[dragId,p.id]}});
   const tabbed=tryOp('move',[dragId,p.id,'tab']);
   if(tabbed)out.push({kind:'tab',target:p.id,side:'tab',name:'Tab',hit:{x:p.x,y:p.y,w:p.w,h:tag},outline:tabbed,op:{fn:'move',args:[dragId,p.id,'tab']}});
  }
  return out;
 }
 // the zone under a point (edges first: they are the desk's outer bands and lie over the panes' own bands)
 function zoneAt(list,x,y){
  if(!Array.isArray(list))return null;
  return list.find(z=>z.kind==='edge'&&inside(z.hit,x,y))||list.find(z=>z.kind!=='edge'&&inside(z.hit,x,y))||null;
 }

 // ---------------------------------------------------------------- a narrow tag (spec §3.4)
 // widths: {title (natural), and each control present: typing, clip, back, follow, pin, wide, close, more}; avail: the
 // tag's inner width. -> {inline:[ids in tag order, 'more' last when used], more:[ids], title: the width the title gets}
 const TAG_ORDER=['typing','clip','back','face','tools','follow','pin','wide','close','add'];
 // small: the same controls as their drawings alone. A strap too narrow for the names drops them all at once
 // (bare) before anything goes to More, the way Home's own bar folds.
 function tagFit(widths,avail,small=null){
  if(isObj(small)){const full=tagFit(widths,avail);if(!full.more.length)return {...full,bare:false};
   // (Add a side gives its word up first: its drawing is a page with a plus, and the others keep their names)
   if(own(widths,'add')&&own(small,'add')){const most=tagFit({...widths,add:small.add},avail);if(!most.more.length)return {...most,bare:false,bareAdd:true};}
   return {...tagFit({...widths,...small},avail),bare:true};}
  const w=isObj(widths)?widths:{},room=Math.max(0,num(avail));
  let inline=TAG_ORDER.filter(id=>own(w,id)&&num(w[id])>0);
  const used=list=>list.reduce((a,id)=>a+num(w[id]),0),moreW=num(w.more,32),more=[];
  if(TITLE_MIN+used(inline)>room){
   for(const id of TO_MORE){
    if(!inline.includes(id))continue;
    inline=inline.filter(x=>x!==id);more.push(id);
    if(TITLE_MIN+used(inline)+moreW<=room)break;
   }
  }
  const total=used(inline)+(more.length?moreW:0);
  return {inline:more.length?[...inline,'more']:inline,more,title:Math.max(TITLE_MIN,Math.min(num(w.title,TITLE_MIN),room-total))};
 }

 // ---------------------------------------------------------------- restore (spec §5)
 // The navigation type is checked only for a record marked left (a hand-in's POST redirect lands as 'navigate').
 function shouldRestore(record,{path,now,navType}={}){
  if(!isObj(record)||record.v!==1||record.error)return false;
  const t=num(record.t,NaN);if(!Number.isFinite(t))return false;
  const age=num(now,NaN)-t;if(!Number.isFinite(age)||age<0||age>=TIMES.restore)return false;
  if(!isObj(record.tab)||typeof record.tab.path!=='string')return false;
  const B=Bus();if(!B||!B.samePage(record.tab.path,String(path||'')))return false;
  if(record.left===true&&navType!=='back_forward')return false;
  return true;
 }

 // ---------------------------------------------------------------- cost caps (spec §3.8)
 const LEVELS=['low','medium','high','xhigh'];
 // the account's Graphics level, or as dashboard.js graphicsLevel() defaults it
 const levelOf=(saved,weak)=>LEVELS.includes(saved)?saved:weak?'medium':'high';
 const frameCap=level=>(CAPS[level]||CAPS.high).frames;
 const pdfCap=level=>(CAPS[level]||CAPS.high).pdfs;
 // loaded: [{id, type:'frame'|'pdf', busy, live, shown, focused}] in focus recency, most recent first.
 // -> {load, park}: whether one more of `type` may load, and the one parked to make room (hidden ones first, then the
 //    least recently focused shown one; never busy, live or focused)
 function parkChoice(loaded,type,cap){
  const list=(Array.isArray(loaded)?loaded:[]).filter(p=>p&&p.type===type);
  if(list.length<cap)return {load:true,park:null};
  const free=list.filter(p=>!p.busy&&!p.live&&!p.focused);
  const pick=free.filter(p=>!p.shown).pop()||free.pop();
  return pick?{load:true,park:pick.id}:{load:false,park:null};
 }
 // panes hidden for the park time: [{id, hiddenSince, loaded, busy, live}] -> the ids to park now
 const dueToPark=(panes,now)=>
  (Array.isArray(panes)?panes:[]).filter(p=>p&&p.loaded&&!p.busy&&!p.live&&Number.isFinite(p.hiddenSince)&&num(now)-p.hiddenSince>=TIMES.park).map(p=>p.id);

 // ---------------------------------------------------------------- the tab page's room (spec §3.1, §4)
 // cell: the tab pane's rectangle from fit (desk-pane coordinates); box: {l, t}, the desk box's corner; win: {w, h}.
 // -> the insets of the tab cell's body from the window edges (the tag row is in t), and that body as a rectangle
 function room(cell,box,win){
  const c=isObj(cell)?cell:{x:0,y:0,w:0,h:0},b=isObj(box)?box:{l:0,t:0},v=isObj(win)?win:{w:0,h:0};
  const x=num(b.l)+num(c.x),top=num(b.t)+SIZES.strip+num(c.y);
  const l=Math.max(0,Math.round(x)),r=Math.max(0,Math.round(num(v.w)-(x+num(c.w))));
  const t=Math.max(0,Math.round(top+SIZES.tag)),bottom=Math.max(0,Math.round(num(v.h)-(top+num(c.h))));
  return {l,r,t,b:bottom,rect:{x:l,y:t,width:Math.max(0,Math.round(num(c.w))),height:Math.max(0,Math.round(num(c.h)-SIZES.tag))}};
 }
 // a Canvas tab cell narrower than 640 px is zoomed, never below 80 %
 const tabZoom=width=>{const w=num(width);return w>0&&w<640?Math.max(.8,Math.floor(w/640*1000)/1000):1;};
 // The Tools dock (Quick open) takes room beside Canvas's page only where the tab cell holds both: its widest (460 px) and
 // gap (36) beside the narrowest page (520, multitask.js MIN_PAGE). A narrower cell: the dock lies over the page, which
 // keeps its layout (a 635 px cell left the page one word wide).
 const DOCK_ROOM=460+36+520;
 const dockFits=width=>num(width)>=DOCK_ROOM;

 // ---------------------------------------------------------------- what a pane becomes (spec §3.6)
 const FULL=/\/quizzes\/[^/]+\/(?:take|resume)(?:\/|$)|\/assessment_sessions(?:\/|$)/i;
 const parsed=v=>{try{return new URL(String(v),'https://canvas.invalid/');}catch{return null;}};
 // Canvas Harness Home: "/" or "/?reserve=..."
 const isHomePath=path=>{const u=typeof path==='string'?parsed(path):null;return !!u&&u.pathname==='/'&&(!u.search||u.searchParams.has('reserve'));};
 // (a quiz in any form: pane-path.js, the reader the gate and the worker use; without it the old two tests)
 const isQuizPath=path=>{
  const B=Bus(),P=Path(),u=typeof path==='string'&&path?parsed(path):null;
  if(!u)return false;
  if(P)return P.classify(u.pathname,u.search).quiz;
  return FULL.test(u.pathname)||!!B&&B.pageKind(path)==='quiz';
 };
 // an outside tool (external_tools, retrieve included): never live in a pane, shown as its still with Open in tab
 const isToolPath=path=>{const P=Path(),u=typeof path==='string'&&path?parsed(path):null;return !!P&&!!u&&P.classify(u.pathname,u.search).tool===true;};
 // Open live is for a hand-in page only (a security review finding): a quiz (online_quiz), an outside
 // tool (external_tool) or a New Quizzes assignment (is_quiz_lti_assignment) is only ever opened in a tab.
 // raw: the assignment as Canvas's API gives it (or as core.js normalised it: submissionTypes); not an object: nothing was
 // read, so what kind it is was not seen, and it is not allowed
 function liveAllowed(raw){
  if(!isObj(raw))return false;
  const types=(Array.isArray(raw.submission_types)?raw.submission_types:Array.isArray(raw.submissionTypes)?raw.submissionTypes:[]).map(String);
  return raw.is_quiz_lti_assignment!==true&&raw.isQuizLtiAssignment!==true&&!types.some(t=>t==='online_quiz'||t==='external_tool');
 }
 // a live pane stays live only on the one assignment it went live on (key: '<course>/<assignment>'), read at `url` as the
 // gate reads it: another assignment, a page that is none, an odd or blocked form ends it
 function liveStays(key,url){
  const P=Path(),u=typeof url==='string'&&url?parsed(url):null;if(!P||!u||!P.liveKey(key))return false;
  const c=P.classify(u.pathname,u.search);return !c.odd&&!c.block&&c.assignment===key;
 }
 // an address from saved or shared state (the record, a back list, the Picker): a Canvas path of this origin in its one
 // form that may load in a pane (canvasPath with load), a quiz shown as a still (never framed), or none ('': the Picker,
 // Tools). Anything else (another site, "//x", "/\x", a script address) is dropped (the review's finding 6).
 function safeUrl(url,origin){
  if(url==='')return true;
  const B=Bus();if(!B||typeof url!=='string')return false;
  if(B.canvasPath(url,origin,{load:true})===url)return true;
  return B.canvasPath(url,origin)===url&&isQuizPath(url);
 }
 // ---------------------------------------------------------------- a second Canvas Harness in a pane
 // Canvas Harness Home's tabs in its bar's order, with the bar's names (dashboard-view.js: a test holds them equal). A home pane
 // that is not the tab is a whole second Canvas Harness, on the tab its address names (?reserve=open&workspace=<id>).
 const HOME_TABS=Object.freeze([['work','Home'],['assignments','Assignments'],['plan','Planner'],['hub','Course hub'],['materials','Materials'],['inbox','Messages'],['grades','Grades'],['review','Review']].map(t=>
  Object.freeze(t)));
 const tabOf=id=>HOME_TABS.some(t=>t[0]===id)?id:'work';
 // the tab a home address shows (its workspace; none or unknown: Home), and that tab's name
 const homeTab=url=>{const u=typeof url==='string'&&url?parsed(url):null;return tabOf(u?.searchParams.get('workspace')||'');};
 const homeName=url=>HOME_TABS.find(t=>t[0]===homeTab(url))[1];
 const harnessUrl=id=>'/?reserve=open&workspace='+tabOf(id);
 // a press sent from pane `sender` ({kind, url, tab, pin, busy}) -> 'here' (a second Canvas Harness takes it in its own pane, as a
 // browser tab would), 'none' (Home asked from a second Canvas Harness: it is Home already) or 'route' (where any pane's goes). A
 // pinned or busy second Canvas Harness is kept as it is, and a home pane that went on to a Canvas page in place is a page: their
 // presses go where any pane's goes.
 function pressFrom(sender,content,harness=false){
  if(!isObj(sender)||sender.kind!=='home'||sender.tab===true||!isHomePath(sender.url))return 'route';
  if(!harness&&(content?.kind==='tab'||content?.kind==='home'))return 'none';
  return sender.pin===true||sender.busy===true?'route':'here';
 }
 // a second Canvas Harness moving to another of its tabs: its address follows, with no Back entry (its own bar goes back)
 const homeMove=(pane,url)=>isObj(pane)&&pane.kind==='home'&&isHomePath(pane.url)&&isHomePath(url);
 // req: {path, what?, title?, file?, name?, workspace?}; o: {tabIsHome}.
 // -> {kind:'page'|'reading'|'home'|'pdf'|'file'|'tab', url, title, still?:'quiz'|'tool', info?}. 'file': ask ReserveDeskPdf.resolve;
 //    'tab': the tab pane is Home itself, so it is focused. what:'harness' asks for a second Canvas Harness: a home pane on the tab
 //    named by workspace, else by the path's workspace (none or unknown: Home), whether or not the tab is Home.
 function contentFor(req,o){
  const r=isObj(req)?req:{},B=Bus(),path=typeof r.path==='string'?r.path:'',title=typeof r.title==='string'?r.title:'';
  if(r.what==='pdf')return {kind:'pdf',url:path,title:r.name||title,info:{file:String(r.file||''),name:String(r.name||title||''),path}};
  if(r.what==='harness'){const url=harnessUrl(typeof r.workspace==='string'&&r.workspace?r.workspace:isHomePath(path)?homeTab(path):'');return {kind:'home',url,title:homeName(url)};}
  if(isHomePath(path))return o?.tabIsHome?{kind:'tab',url:path,title}:{kind:'home',url:path==='/'?'/?reserve=open':path,title:title||'Home'};
  if(isQuizPath(path))return {kind:'page',url:path,title,still:'quiz'};
  if(isToolPath(path))return {kind:'page',url:path,title,still:'tool'};
  const kind=B?B.pageKind(path):'other';
  // (auto: asked for by a press or a pick, so the shell takes it on to the assignment's real page once it may)
  if(kind==='assignment')return {kind:'reading',url:path,title,auto:true};
  if(kind==='file'||r.what==='file')return {kind:'file',url:path,title,info:{file:B?B.fileIdOf(path):'',name:title,path}};
  return {kind:'page',url:path,title};
 }
 // why a pane shows a still without asking a frame: a quiz page or quiz taking, or an outside tool, is never framed
 const stillOf=pane=>!isObj(pane)||pane.kind!=='page'?null:isQuizPath(pane.url)?'quiz':isToolPath(pane.url)?'tool':null;

 // ---------------------------------------------------------------- route's input (spec §3.3)
 // The tab pane is always pinned; Home is never replaced (the bus's free()).
 function routeLayout(s,extra,clips,busy){
  if(!ok(s))return {panes:[],recent:[],limit:0,links:[]};
  const b=setOf(busy);
  // (a live hand-in counts as pinned: a list click never takes the page the student is handing in on)
  return {
   panes:s.panes.map(p=>
    ({id:p.id,kind:p.kind,path:p.url,busy:b.has(p.id),pinned:extra?.[p.id]?.tab===true||extra?.[p.id]?.pin===true||extra?.[p.id]?.live===true})),
   recent:s.recent.slice(),limit:s.limit,links:(Array.isArray(clips)?clips:[]).map(c=>({lead:c.lead,follower:c.follower}))};
 }

 // ---------------------------------------------------------------- clips (spec §3.3)
 // a lead has at most one follower and a follower at most one lead: a new clip replaces both old ones
 const listOf=v=>Array.isArray(v)?v:[];
 const addClip=(clips,lead,follower)=>
  lead==null||follower==null||lead===follower?listOf(clips).slice():[...listOf(clips).filter(c=>c.lead!==lead&&c.follower!==follower),{lead,follower}];
 const dropClips=(clips,id)=>listOf(clips).filter(c=>c.lead!==id&&c.follower!==id);
 const keepClips=(clips,ids)=>{
  const set=new Set(ids);
  return listOf(clips).filter(c=>isObj(c)&&set.has(c.lead)&&set.has(c.follower)&&c.lead!==c.follower).reduce((acc,c)=>addClip(acc,c.lead,c.follower),[]);
 };
 // the divider a clip is drawn on: its two panes are the two sides of one divider (each side one place); else null
 function clipDivider(fit,clip){
  if(!isObj(fit)||!isObj(clip))return null;
  const a=fit.panes.find(p=>p.id===clip.lead),b=fit.panes.find(p=>p.id===clip.follower);if(!a||!b)return null;
  for(const d of fit.dividers||[]){
   const one=d.node+'.'+d.a,two=d.node+'.'+d.b;
   if(a.place===one&&b.place===two||a.place===two&&b.place===one)return d.id;
  }
  return null;
 }

 // ---------------------------------------------------------------- back lists (spec §3.6)
 // a PDF's entry keeps the file it showed (its info), so Back brings that reader back: without it the pane came
 // back as a PDF pane with nothing in it
 const backInfo=(kind,info)=>{if(kind!=='pdf'||!isObj(info))return null;try{const t=JSON.stringify(info);return t.length<=REF_MAX?JSON.parse(t):null;}catch{return null;}};
 function pushBack(back,entry){
  const list=listOf(back).slice();
  if(isObj(entry)&&typeof entry.url==='string'&&entry.url){
   const last=list[list.length-1],info=backInfo(entry.kind,entry.info);
   if(!last||last.kind!==entry.kind||last.url!==entry.url)
    list.push({kind:String(entry.kind||'page'),url:entry.url,...(entry.title?{title:String(entry.title).slice(0,200)}:{}),...(info?{info}:{})});
  }
  return list.slice(-BACK_MAX);
 }
 // what Back brings from an entry: a PDF with its file (the info kept with it, or the file its address names);
 // a PDF entry with neither (one kept by an earlier version has no info) comes back as its own Canvas page, never
 // as an empty PDF pane
 function backContent(entry){
  if(!isObj(entry)||typeof entry.url!=='string'||!entry.url)return null;
  const title=typeof entry.title==='string'?entry.title:'';
  if(entry.kind!=='pdf')return {kind:typeof entry.kind==='string'&&entry.kind?entry.kind:'page',url:entry.url,title};
  const kept=isObj(entry.info)&&/^\d+$/.test(String(entry.info.file??''))?entry.info:null;
  let file=kept?String(kept.file):'';
  if(!file){try{file=String(Bus()?.fileIdOf?.(entry.url)||'');}catch{file='';}}
  if(!/^\d+$/.test(file))return {kind:'page',url:entry.url,title};
  return {kind:'pdf',url:entry.url,title,info:kept?{...kept,file}:{file,name:title,path:entry.url}};
 }

 // ---------------------------------------------------------------- the record (spec §5)
 function cleanExtra(extra,ids){
  const out={};
  for(const id of ids){
   const e=isObj(extra)&&isObj(extra[id])?extra[id]:{},x={};
   for(const flag of ['tab','pin','live','ruleT'])if(e[flag]===true)x[flag]=true;
   if(Array.isArray(e.back)){
    const back=e.back.filter(b=>isObj(b)&&typeof b.url==='string'&&b.url&&b.url.length<=REF_MAX).slice(-BACK_MAX)
     .map(b=>{
      const kind=typeof b.kind==='string'?b.kind.slice(0,24):'page',info=backInfo(kind,b.info);
      return {kind,url:b.url,...(typeof b.title==='string'&&b.title?{title:b.title.slice(0,200)}:{}),...(info?{info}:{})};
     });
    if(back.length)x.back=back;
   }
   if(isObj(e.scroll)&&Number.isFinite(e.scroll.x)&&Number.isFinite(e.scroll.y))x.scroll={x:Math.max(0,Math.round(e.scroll.x)),y:Math.max(0,Math.round(e.scroll.y))};
   if(isObj(e.info)){try{const t=JSON.stringify(e.info);if(t.length<=REF_MAX)x.info=JSON.parse(t);}catch{}}
   out[id]=x;
  }
  return out;
 }
 function makeRecord({s,extra,clips,tab,framing,left,now}={}){
  const L=Lay();if(!ok(s))return null;
  const panes=s.panes.map(p=>{
   let ref=p.ref;
   try{if(ref!=null&&JSON.stringify(ref).length>REF_MAX)ref=null;}catch{ref=null;}
   return {id:p.id,kind:p.kind,url:p.url,ref,title:p.title};
  });
  const ids=panes.map(p=>p.id);
  return {v:1,t:num(now),tab:{path:String(tab?.path||''),title:String(tab?.title||'').slice(0,200)},layout:L.save({...s,panes}),
   extra:cleanExtra(extra,ids),clips:keepClips(clips,ids),left:left===true,framing:framing==='refused'?'refused':'ok'};
 }
 // -> {state, extra, clips, framing, left, error}: the record repaired, or error (and state null) when it cannot be used
 // origin (the page's): every address in it is checked (safeUrl); a pane whose address fails becomes an empty pane (the
 // Picker), a back entry or a PDF's details that fail are dropped, a tab pane that fails drops the record
 function readRecord(raw,{origin}={}){
  const no=error=>({state:null,extra:{},clips:[],framing:'ok',left:false,error});
  let o=raw;
  if(typeof raw==='string'){if(raw.length>600000)return no('too long');try{o=JSON.parse(raw);}catch{return no('not JSON');}}
  if(!isObj(o)||o.v!==1)return no('not a desk record');
  if(o.error)return no('a record with an error');
  const r=Lay().load(o.layout,{limit:4});
  if(!r.state||!r.state.root)return no(r.error||'no panes');
  const ids=r.state.panes.map(p=>p.id),extra=cleanExtra(o.extra,ids);
  if(ids.filter(id=>extra[id].tab).length!==1)return no('not one tab pane');
  if(r.state.panes.length<2)return no('one pane is no desk');
  let state=r.state;
  if(origin!==undefined){
   for(const p of r.state.panes){
    const e=extra[p.id];
    // (the tab pane is the page itself, never framed: its own address only has to be this Canvas's)
    if(e.tab){if(p.url!==''&&Bus()?.canvasPath(p.url,origin)!==p.url)return no('an address that is not this Canvas');}
    else if(!safeUrl(p.url,origin)){state=Lay().replace(state,p.id,{kind:'picker',url:'',title:''});delete e.info;delete e.live;}
    if(e.back){
     e.back=e.back.filter(b=>b.url&&safeUrl(b.url,origin));
     for(const b of e.back)if(b.info&&typeof b.info.path==='string'&&b.info.path&&!safeUrl(b.info.path,origin))delete b.info;
     if(!e.back.length)delete e.back;
    }
    if(e.info&&typeof e.info.path==='string'&&e.info.path&&!safeUrl(e.info.path,origin))delete e.info;
   }
  }
  // a pane saved live never comes back live: the record cannot say what kind of assignment it is, so a hand-in page comes
  // back as its reading view, where Open live asks Canvas again (liveAllowed: never a quiz, an outside tool or New
  // Quizzes), and any other pane only loses the flag
  for(const p of [...state.panes]){
   const e=extra[p.id];if(!e.live)continue;
   delete e.live;
   if(!e.tab&&p.kind==='page'&&Path()?.assignmentOf(p.url))state=Lay().replace(state,p.id,{kind:'reading',url:p.url,title:p.title});
  }
  return {state,extra,clips:keepClips(o.clips,ids),framing:o.framing==='refused'?'refused':'ok',left:o.left===true,error:null,fixes:r.fixes};
 }

 // ---------------------------------------------------------------- Leave, Open live, Rule T, Home (spec §3.3-§3.5)
 // every busy pane whose document unloads when leaving from `from`
 function leaveList({from,tabId,busy}={}){
  const b=[...setOf(busy)];
  return from===tabId?b.filter(id=>id!==tabId):b;
 }
 // the PDF view takes the page and the desk steps aside (its panes unload, the tab page stays): every busy pane but the
 // tab's, and every live hand-in (an upload may be under way), asked first as Leave asks
 const yieldList=({tabId,busy,live}={})=>[...new Set([...leaveList({from:tabId,tabId,busy}),...setOf(live)])].filter(id=>id!==tabId);
 // another page `to` for a side that shows `at`: asked first when something typed there would go with it. Not when the
 // side is at that page already (Canvas went there by itself: what was typed is gone, and the page may not stay)
 const turnAsks=({busy,at,to}={})=>busy===true&&!(typeof to==='string'&&!!to&&typeof at==='string'&&!!at&&at.split('#')[0]===to.split('#')[0]);
 // Open live in reading pane `id`. panes: [{id, live, framed, busy, key}]; tabLive: the tab page is an assignment.
 // key, tabKey: the assignment each one shows. Every side is a browser tab of its own, so two
 // DIFFERENT assignments stand live side by side; only the same assignment is never live twice. A caller that gives
 // no key gets the older answer: any live hand-in counts.
 // -> {action:'live'} | {action:'swap', demote} | {action:'tab'}
 function liveDecision({id,panes,tabLive,key,tabKey}={}){
  const mine=typeof key==='string'?key:'',same=k=>!mine||typeof k!=='string'||k===mine;
  if(tabLive&&same(tabKey))return {action:'tab'};
  const live=listOf(panes).find(p=>p&&p.live&&p.id!==id&&same(p.key));
  if(!live)return {action:'live'};
  if(live.framed&&!live.busy)return {action:'swap',demote:live.id};
  return {action:'tab'};
 }
 // in-place navigation of the tab pane while the desk is up -> {action:'load', pane} | {action:'open'} | {action:'route'}
 function ruleT(s,extra,busy,tabId){
  const L=Lay();if(!ok(s))return {action:'route'};
  const b=setOf(busy),place=[];
  (function walk(n){if(!n)return;if(n.t==='slot'){if(n.ids.includes(tabId))place.push(...n.ids);}else n.kids.forEach(walk);})(s.root);
  const mate=s.panes.find(p=>p.id!==tabId&&place.includes(p.id)&&p.kind==='page'&&!stillOf(p)&&!b.has(p.id)&&extra?.[p.id]?.pin!==true);
  if(mate)return {action:'load',pane:mate.id};
  if(L.canOpen(s))return {action:'open'};
  return {action:'route'};
 }
 // the strip's Home -> {action:'focus', pane} | {action:'open'} | {action:'replace', pane} | {action:'navigate'} | {action:'none'}
 function homeAction(s,extra,busy,{refused=false,tabIsHome=false}={}){
  if(!ok(s))return {action:'none'};
  const tab=tabIdOf(s,extra);
  if(tabIsHome&&tab)return {action:'focus',pane:tab};
  const home=s.panes.find(p=>p.kind==='home'&&p.id!==tab);
  if(home)return {action:'focus',pane:home.id};
  if(refused)return {action:'navigate'};
  if(Lay().canOpen(s))return {action:'open'};
  const b=setOf(busy);
  const lru=[...s.recent].reverse().find(id=>id!==tab&&!b.has(id)&&extra?.[id]?.pin!==true&&s.panes.find(p=>p.id===id)?.kind!=='home');
  return lru?{action:'replace',pane:lru}:{action:'none'};
 }

 // ---------------------------------------------------------------- keys, links, the Layout map
 const chordOf=(bus,name)=>{const k=bus?.DESK_KEYS?.[name];return isObj(k)&&typeof k.key==='string'?k:DEFAULT_KEYS[name];};
 // event: a keydown ({key, code, altKey, ctrlKey, metaKey}) or a pane's forwarded key ({key, alt, ctrl, meta})
 function keyIs(event,chord){
  if(!isObj(event)&&typeof event!=='object'||!event||!isObj(chord))return false;
  const alt=event.altKey??event.alt,ctrl=event.ctrlKey??event.ctrl,meta=event.metaKey??event.meta;
  if(!!alt!==!!chord.alt||!!ctrl!==!!chord.ctrl||!!meta)return false;
  const key=String(event.key||'').toLowerCase(),code=String(event.code||'');
  return key===chord.key.toLowerCase()||code==='Key'+chord.key.toUpperCase();
 }
 // Send to side: stored per list kind, on only when the student switched it on (missing: a press stays in its own pane)
 function linksFor(kind,send){
  const B=Bus();if(!B||!B.LIST.has(kind))return 'auto';
  return isObj(send)&&send[kind]===true?'auto':'in-place';
 }
 // the arrangement as fractions of the desk, for ReserveDeskArt.mini
 const miniRects=fit=>isObj(fit)&&fit.width>0&&fit.height>0?fit.panes.map(p=>({x:p.x/fit.width,y:p.y/fit.height,w:p.w/fit.width,h:p.h/fit.height,id:p.id})):[];

 const api={SIZES,MIN_W,MIN_H,CAPS,STORE,TIMES,SHARE,PRESET_ART,TO_MORE,TITLE_MIN,DEFAULT_KEYS,
  deskView,deskCopy,tabIdOf,fitDesk,resizeDesk,placeFor,addPageOrder,resettle,presetsFit,zones,zoneAt,tagFit,shouldRestore,levelOf,frameCap,pdfCap,
  parkChoice,
  dueToPark,
  room,
  tabZoom,
  dockFits,
  DOCK_ROOM,
  isHomePath,
  HOME_TABS,
  homeTab,
  homeName,
  harnessUrl,
  pressFrom,
  homeMove,
  isQuizPath,
  isToolPath,
  liveAllowed,
  liveStays,
  safeUrl,
  contentFor,
  stillOf,
  routeLayout,
  addClip,
  dropClips,
  closeSide,
  keepClips,
  clipDivider,
  pushBack,
  backContent,
  cleanExtra,makeRecord,readRecord,leaveList,yieldList,turnAsks,liveDecision,ruleT,homeAction,chordOf,keyIs,linksFor,miniRects};
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.ReserveDeskModel=api;
})(globalThis);
