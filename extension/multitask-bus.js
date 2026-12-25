/*! @preserve Canvas Harness original creator: Flzsh. Project: org.flzsh.canvas-harness. */
// Multitask: the messages between the desk (the top page, /?split=1) and its panes (same-origin frames of Canvas pages,
// each running the pane scripts). Pure, no page needed: the window is reached only through an injected transport.
//   MESSAGES           every message: who sends it and the exact shape of its body
//   build(type,body,{token,origin})   a message ready to post (text cleaned, paths made canonical), or null
//   read(data,expect) / check(event,expect)   validate what arrived: {ok:true,msg} or {ok:false,why}
//   createHost / createPane   the two ends: origin, then sender window, then rate, then shape; every drop counted
//   canvasPath(value,origin,{load})   a same-origin Canvas path in its one canonical form, or null
//   pageKind(path)     what kind of Canvas page a path is (list pages send their items beside)
//   RULES, route(layout,request)      which pane an "open beside" request goes to
//   linkAction(click,prefs)           a click in a pane: 'in-place', 'beside' or 'browser'
//   DESK_KEYS          the desk's two chords (split, next pane), as a pane forwards them
// Amended for the desk build (spec 7.2): A1 the 'linked' rule, A2 the hand-in, quiz and scroll messages, A3 the chords.
// Written as if hostile pages could post to us: only our origin, only a known window, only its own token, only known
// types in their exact shape, sizes capped, paths checked. Nothing here renders HTML, fetches, or touches chrome.*: the most
// a message can cause is what a Canvas page could do itself (show another Canvas page). Titles and names stay text.
(function(root){
 'use strict';
 const NS='chd-mt',VERSION=1;
 const LIMITS=Object.freeze({text:200,name:240,path:2048,keys:8,bytes:6144,rate:60,ratePer:1000,count:9999,px:20000,scroll:10000000});
 const TOKEN=/^[A-Za-z0-9_-]{16,64}$/,PANE=/^[A-Za-z0-9][A-Za-z0-9_-]{0,39}$/,DIGITS=/^\d{1,20}$/,ITEM_ID=/^[A-Za-z0-9_.:-]{1,64}$/,HEX=/^#[0-9a-f]{6}$/;
 // what a side shows (none: a page with neither), and what its strap can press in it
 const FACES=Object.freeze(['home','canvas','none']),PRESSES=Object.freeze(['face','tools']);
 const DUE_MAX=4102444800000; // 2100-01-01
 const SIZES=Object.freeze(['wide','medium','narrow']),SIZE_AT=Object.freeze({wide:1000,medium:640});
 const SIDES=Object.freeze(['auto','left','right','top','bottom','tab']); // the layout engine's sides (multitask-layout.js open())
 const WHAT=Object.freeze(['link','assignment','file','pdf']);
 const LINKS=Object.freeze(['auto','beside','in-place']);
 const ITEM_KINDS=Object.freeze(['assignment','quiz','discussion','announcement','page','file','module-item','event','course','link']);
 const KEYS=Object.freeze(['Escape','k','K','1','2','3','4','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','F6','w','W','q','Q']);
 // (A3) the desk's own chords: Alt+W splits (in the desk: Add page), Alt+Q goes to the next shown pane. A pane forwards them
 // as chd-pane-key; the desk matches the same table. key is the letter (event.code KeyW / KeyQ, whatever the layout).
 const DESK_KEYS=Object.freeze({split:Object.freeze({alt:true,key:'w'}),next:Object.freeze({alt:true,key:'q'})});
 const HANDIN_HOW=Object.freeze(['click','landed']);
 const REASONS=Object.freeze(['origin','source','rate','foreign','shape','version','type','token','id','size','text','url','route']);

 // ---------------------------------------------------------------- Canvas pages
 // Ordered: the first match names the page. List pages (LIST) send the items they show beside them in 'auto'.
 const KINDS=Object.freeze([
  ['dashboard',/^\/(?:dashboard\/?)?$/],
  ['course',/^\/courses\/\d+\/?$/],
  ['modules',/^\/courses\/\d+\/modules\/?$/],
  ['module-item',/^\/courses\/\d+\/modules\/items\/\d+\/?$/],
  ['syllabus',/^\/courses\/\d+\/assignments\/syllabus\/?$/],
  ['assignments',/^\/courses\/\d+\/assignments\/?$/],
  ['assignment',/^\/courses\/\d+\/assignments\/\d+(?:\/|$)/],
  ['quizzes',/^\/courses\/\d+\/quizzes\/?$/],
  ['quiz',/^\/courses\/\d+\/quizzes\/\d+(?:\/|$)/],
  ['announcements',/^\/courses\/\d+\/announcements\/?$/],
  ['discussions',/^\/courses\/\d+\/discussion_topics\/?$/],
  ['discussion',/^\/courses\/\d+\/(?:discussion_topics|announcements)\/\d+(?:\/|$)/],
  ['pages',/^\/courses\/\d+\/(?:pages|wiki)\/?$/],
  ['page',/^\/courses\/\d+\/(?:pages|wiki)\/[^/]+(?:\/|$)/],
  ['file',/^\/(?:courses\/\d+\/)?files\/\d+(?:\/(?:preview|file_preview))?\/?$/],
  ['files',/^\/(?:courses\/\d+\/)?files(?:\/folder(?:\/.*)?)?\/?$/],
  ['grades',/^\/(?:courses\/\d+\/)?grades(?:\/|$)/],
  ['people',/^\/courses\/\d+\/users\/?$/],
  ['inbox',/^\/conversations(?:\/|$)/],
  ['calendar',/^\/calendar2?(?:\/|$)/]
 ]);
 const KIND_NAMES=Object.freeze([...KINDS.map(k=>k[0]),'other']);
 const LIST=new Set(['dashboard','course','modules','syllabus','assignments','quizzes','announcements','discussions','pages','files','grades','people','inbox','calendar']);
 // What a path is comes from pane-path.js (loaded before this file wherever it runs), the one reader of paths that the gate
 // and the worker use too. Never in a message, never in a pane: signing in or out, acting as someone else, the API,
 // downloads, an address that cannot be placed. Shown full only, never loaded into a pane (FULL): taking or resuming a
 // quiz, an assessment. Without pane-path.js no path passes.
 const Path=()=>{try{return root.ReservePanePath||(typeof require==='function'?require('./pane-path.js'):null);}catch{return null;}};
 const FULL=Path()?.FULL||/\/quizzes\/[^/]+\/(?:take|resume)(?:\/|$)|\/assessment_sessions(?:\/|$)/i;
 const BASE='https://canvas.invalid/';

 function cleanOrigin(value){
  if(typeof value!=='string'||value.length>200)return '';
  const m=/^(https?):\/\/([a-z0-9.-]+)(?::(\d{1,5}))?$/.exec(value);
  if(!m)return '';
  if(m[1]==='http'&&!/^(?:localhost|127\.0\.0\.1)$/.test(m[2]))return '';
  try{return new URL(value).origin===value?value:'';}catch{return '';}
 }
 function parse(value){try{return value instanceof URL?value:new URL(String(value),BASE);}catch{return null;}}
 // (a quiz and a hand-in page are named by pane-path.js, so the desk, the gate and the worker agree on them in any form)
 function pageKind(value){
  const url=parse(value);if(!url)return 'other';
  const c=Path()?.classify(url.pathname,url.search);
  if(c?.quiz)return 'quiz';
  if(c?.assignment)return 'assignment';
  const path=c?.path||url.pathname;
  if(/^\/(?:courses\/\d+\/)?files\/?$/.test(path)&&/^\d{1,20}$/.test(url.searchParams.get('preview')||''))return 'file';
  for(const [name,re] of KINDS)if(re.test(path))return name;
  return 'other';
 }
 // what a path is, for the checks: blocked (never: 'invalid' when it cannot be placed), full (never in a pane), desk (the
 // desk itself), path (as Canvas reads it)
 function classify(url){
  const c=Path()?.classify(url.pathname,url.search);
  if(!c)return {block:'invalid'};
  if(c.block)return {block:c.block};
  if(c.odd)return {block:'invalid'};
  return {block:'',full:c.full,quiz:c.quiz,desk:c.desk,path:c.path};
 }
 // A same-origin Canvas path in its one canonical form (pathname + search + hash), or null. Accepted input: "/..." or
 // origin + "/...". load: also refuse what never goes in a pane (quiz take, the desk itself).
 function canvasPath(value,origin,{load=false}={}){
  const o=cleanOrigin(origin);
  if(!o||typeof value!=='string'||!value||value.length>LIMITS.path)return null;
  const raw=value.startsWith(o+'/')?value.slice(o.length):value;
  if(!/^\/(?!\/)[!-~]*$/.test(raw)||raw.includes('\\'))return null;
  let url;try{url=new URL(raw,o+'/');}catch{return null;}
  if(url.origin!==o||url.username||url.password||!/^https?:$/.test(url.protocol))return null;
  // "/.//evil.com" normalises to "//evil.com", which would read as another host if used again: never a "//" in the path
  if(url.pathname.includes('//'))return null;
  const path=url.pathname+url.search+url.hash;
  if(path.length>LIMITS.path)return null;
  let again;try{again=new URL(path,o+'/');}catch{return null;}
  if(again.origin!==o||again.pathname+again.search+again.hash!==path)return null;
  const c=classify(url);
  if(c.block||load&&(c.full||c.desk))return null;
  return path;
 }
 function fileIdOf(value){
  const url=parse(value);if(!url)return '';
  const m=/^\/(?:courses\/\d+\/)?files\/(\d{1,20})(?:\/|$)/.exec(url.pathname);
  if(m)return m[1];
  return /^\/(?:courses\/\d+\/)?files\/?$/.test(url.pathname)&&/^\d{1,20}$/.test(url.searchParams.get('preview')||'')?url.searchParams.get('preview'):'';
 }
 // the page a path shows, for "already open": no hash, no trailing slash, no module_item_id (Canvas adds it from Modules)
 function samePage(a,b){
  const x=parse(a),y=parse(b);if(!x||!y)return false;
  const fa=fileIdOf(x),fb=fileIdOf(y);if(fa||fb)return fa===fb;
  const key=u=>{const q=new URLSearchParams(u.search);q.delete('module_item_id');const s=q.toString();return u.pathname.replace(/\/+$/,'')+(s?'?'+s:'');};
  return key(x)===key(y);
 }
 function sizeClass(width){
  const w=Number(width);if(!Number.isFinite(w))return 'medium';
  return w>=SIZE_AT.wide?'wide':w>=SIZE_AT.medium?'medium':'narrow';
 }

 // ---------------------------------------------------------------- text
 // Controls, bidi overrides and isolates, the BOM and lone surrogates go; spaces collapse; cut at max code units without
 // splitting a pair. A received text must already be in this form.
 const STRIP=/[\u0000-\u0008\u000E-\u001F\u007F-\u009F\u202A-\u202E\u2066-\u2069\uFEFF]/g,SPACE=/[\t\n\v\f\r\u0085\u2028\u2029\s]+/g;
 const LONE=/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g;
 function cleanText(value,max=LIMITS.text){
  let s=String(value??'');
  if(s.length>max*4+64)s=s.slice(0,max*4+64);
  s=s.replace(LONE,'\uFFFD').replace(STRIP,'').replace(SPACE,' ').trim();
  if(s.length>max){s=s.slice(0,max);if(/[\uD800-\uDBFF]$/.test(s))s=s.slice(0,-1);s=s.trimEnd();}
  return s;
 }

 // ---------------------------------------------------------------- shapes
 // A field is {opt, test(value,ctx) -> value | Bad, prep?(value,ctx)}. prep is the sender's cleaning; test is the check.
 class Bad{constructor(why){this.why=why;}}
 const bad=why=>new Bad(why);
 const need=(test,prep)=>({opt:false,test,prep});
 const may=(test,prep)=>({opt:true,test,prep});
 const T={
  text:max=>v=>typeof v!=='string'?bad('shape'):v.length>max?bad('size'):cleanText(v,max)!==v?bad('text'):v,
  textPrep:max=>v=>typeof v==='string'?cleanText(v,max):v,
  bool:v=>typeof v==='boolean'?v:bad('shape'),
  int:(lo,hi)=>v=>Number.isSafeInteger(v)&&v>=lo&&v<=hi?v:bad('shape'),
  oneOf:list=>v=>typeof v==='string'&&list.includes(v)?v:bad('shape'),
  match:(re,max)=>v=>typeof v!=='string'?bad('shape'):v.length>max?bad('size'):re.test(v)?v:bad('shape'),
  pane:v=>typeof v==='string'&&v.length<=40&&PANE.test(v)&&v!=='desk'?v:bad('shape'),
  from:v=>v==='desk'||typeof v==='string'&&v.length<=40&&PANE.test(v)?v:bad('shape'),
  path:load=>(v,ctx)=>typeof v!=='string'?bad('shape'):v.length>LIMITS.path?bad('size'):canvasPath(v,ctx.origin,{load})===v?v:bad('url'),
  pathPrep:load=>(v,ctx)=>typeof v==='string'?canvasPath(v,ctx.origin,{load})??v:v,
  nullable:test=>(v,ctx)=>v===null?null:test(v,ctx)
 };
 const ITEM=Object.freeze({
  kind:need(T.oneOf(ITEM_KINDS)),
  path:need(T.path(true),T.pathPrep(true)),
  title:need(T.text(LIMITS.text),T.textPrep(LIMITS.text)),
  course:may(T.match(DIGITS,20)),
  id:may(T.match(ITEM_ID,64)),
  due:may(T.nullable(T.int(0,DUE_MAX)))
 });
 const itemTest=(v,ctx)=>shape(v,ITEM,ctx);
 const itemPrep=(v,ctx)=>prepare(v,ITEM,ctx)??v;
 const F={
  path:need(T.path(false),T.pathPrep(false)),
  load:need(T.path(true),T.pathPrep(true)),
  title:need(T.text(LIMITS.text),T.textPrep(LIMITS.text)),
  kind:need(T.oneOf(KIND_NAMES)),
  count:may(T.int(0,LIMITS.count)),
  px:need(T.int(0,LIMITS.px)),
  bool:need(T.bool),
  size:need(T.oneOf(SIZES)),
  links:need(T.oneOf(LINKS)),
  item:need(itemTest,itemPrep),
  itemOrNull:need(T.nullable(itemTest),(v,ctx)=>v===null?null:itemPrep(v,ctx)),
  from:need(T.from),
  scroll:need(T.int(0,LIMITS.scroll))
 };
 // (A2) where a pane is scrolled to: a page can be far longer than a pane is tall, so not LIMITS.px
 const SCROLL=Object.freeze({x:F.scroll,y:F.scroll});
 // Every message. from: 'pane' (a pane to the desk) or 'shell' (the desk to a pane).
 const M=(from,body,says)=>Object.freeze({from,body:Object.freeze(body),says});
 const MESSAGES=Object.freeze({
  // a pane to the desk
  'chd-pane-hello':M('pane',{path:F.path,title:F.title,kind:F.kind,pane:may(T.pane)},'I am here: where I am, my title, what kind of page (pane: only the id the desk gave this frame)'),
  'chd-pane-nav':M('pane',{path:F.path,title:F.title,kind:F.kind},'I went to another page'),
  'chd-pane-title':M('pane',{title:F.title},'my title changed'),
  'chd-pane-counts':M('pane',{unread:F.count,due:F.count,overdue:F.count},'my counts (each left out when unknown)'),
  'chd-pane-open':M('pane',{path:F.load,what:need(T.oneOf(WHAT)),side:need(T.oneOf(SIDES)),file:may(T.match(DIGITS,20)),name:may(T.text(LIMITS.name),T.textPrep(LIMITS.name))},'open this beside me'),
  'chd-pane-select':M('pane',{item:F.itemOrNull},'this is the one being worked on (null: none)'),
  'chd-pane-pass':M('pane',{to:need(T.pane),item:F.item},'give this item to that pane'),
  'chd-pane-drag':M('pane',{phase:need(T.oneOf(['start','end'])),item:may(itemTest,itemPrep)},'an item is being dragged out of me'),
  'chd-pane-focus':M('pane',{},'I was clicked or typed in'),
  'chd-pane-typing':M('pane',{on:F.bool},'something is typed and not saved on me'),
  'chd-pane-submit':M('pane',{},'something was handed in on me'),
  'chd-pane-key':M('pane',{key:need(T.oneOf(KEYS)),ctrl:F.bool,shift:F.bool,alt:F.bool,meta:F.bool},'a desk key was pressed in me'),
  'chd-pane-close':M('pane',{},'close me'),
  // (A2) path is the page as it is (F.path: a quiz being taken is exactly what chd-pane-full reports, so not F.load)
  'chd-pane-handin':M('pane',{path:F.path,title:F.title,how:need(T.oneOf(HANDIN_HOW))},'a hand-in page: show it as a reading view (click: I did not go there; landed: I stopped)'),
  'chd-pane-full':M('pane',{path:F.path,title:may(T.text(LIMITS.text),T.textPrep(LIMITS.text))},'a quiz: I stopped and show nothing of it (open it in a tab)'),
  'chd-pane-scroll':M('pane',SCROLL,'where I am scrolled to'),
  // a side of Split is a whole Canvas Harness: its own bar's Split and Make it yours drive the tab's one desk and studio,
  // and its strap wears the paper and ink at its own top
  'chd-pane-split':M('pane',{x:F.px,y:F.px,w:F.px,h:F.px},'my Split button was pressed: it is here in my window'),
  'chd-pane-studio':M('pane',{},'Make it yours was pressed in me'),
  'chd-pane-look':M(
    'pane',
    {paper:need(T.match(HEX,7)),ink:need(T.match(HEX,7)),dark:F.bool,card:need(T.match(HEX,7)),cardInk:need(T.match(HEX,7)),mark:may(T.match(HEX,7))},
    'the paper and ink at my top, and my cards\''),
  'chd-pane-face':M('pane',{face:need(T.oneOf(FACES)),tools:F.bool},'I show Home, or Canvas\'s own page, and whether Tools can open on it'),
  // the desk to a pane
  'chd-shell-welcome':M(
    'shell',
    {
      pane:need(T.pane),
      size:F.size,
      width:F.px,
      height:F.px,
      focused:F.bool,
      visible:F.bool,
      links:F.links,
      scroll:may((v,ctx)=>shape(v,SCROLL,ctx),(v,ctx)=>prepare(v,SCROLL,ctx)??v)
    },
    'you are this pane, this big, this focused, links go so (scroll: where you were)'),
  'chd-shell-go':M('shell',{path:F.load,replace:F.bool},'go to this page'),
  'chd-shell-back':M('shell',{},'go back in your own list'),
  'chd-shell-focus':M('shell',{},'take the keyboard'),
  'chd-shell-state':M('shell',{focused:F.bool,visible:F.bool},'you are focused or in the background, shown or hidden (pause when not)'),
  'chd-shell-size':M('shell',{size:F.size,width:F.px,height:F.px},'your size class and size'),
  'chd-shell-settings':M('shell',{links:F.links},'where your links go'),
  'chd-shell-select':M('shell',{item:F.itemOrNull,from:F.from},'the one being worked on (follow it if you like)'),
  'chd-shell-item':M('shell',{item:F.item,from:F.from},'an item given to you'),
  'chd-shell-flush':M('shell',{},'keep your place now: you are about to be parked'),
  'chd-shell-tab':M('shell',{home:F.bool},'the tab\'s own side is Home (its studio can be opened from you) or not'),
  'chd-shell-press':M('shell',{what:need(T.oneOf(PRESSES))},'the strap over you was pressed: the other face of this page, or Tools')
 });
 const ENVELOPE=['ns','v','type','token','body'];

 function plain(v){
  if(!v||typeof v!=='object'||Array.isArray(v))return false;
  const p=Object.getPrototypeOf(v);
  return (p===null||Object.getPrototypeOf(p)===null)&&Object.prototype.toString.call(v)==='[object Object]';
 }
 // the value of an own data property (an accessor is refused: it could answer differently each time)
 function own(obj,key){
  const d=Object.getOwnPropertyDescriptor(obj,key);
  if(!d)return undefined;
  if(!('value' in d))throw new Bad('shape');
  return d.value;
 }
 // A fresh copy of an object holding exactly the schema's keys (each read once), or a Bad.
 function shape(v,schema,ctx){
  if(!plain(v))return bad('shape');
  const keys=Reflect.ownKeys(v);
  if(keys.length>LIMITS.keys)return bad('size');
  for(const k of keys)if(typeof k!=='string'||!Object.hasOwn(schema,k))return bad('shape');
  const out={};
  for(const name of Object.keys(schema)){
   const spec=schema[name],value=own(v,name);
   if(value===undefined){if(spec.opt)continue;return bad('shape');}
   const r=spec.test(value,ctx);
   if(r instanceof Bad)return r;
   out[name]=r;
  }
  return out;
 }
 // the sender's side: only the schema's keys, cleaned; null when a key is unknown (a typo is a bug, not a field)
 function prepare(v,schema,ctx){
  if(!v||typeof v!=='object'||Array.isArray(v))return null;
  for(const k of Object.keys(v))if(!Object.hasOwn(schema,k))return null;
  const out={};
  for(const name of Object.keys(schema)){
   const spec=schema[name],value=v[name];
   if(value===undefined)continue;
   out[name]=spec.prep?spec.prep(value,ctx):value;
  }
  return out;
 }
 function freeze(o){if(o&&typeof o==='object'){for(const k of Object.keys(o))freeze(o[k]);Object.freeze(o);}return o;}
 const no=why=>({ok:false,why});
 // expect: {origin, from:'pane'|'shell', token?}. Never throws.
 function read(data,expect={}){
  try{
   const origin=cleanOrigin(expect.origin);if(!origin)return no('origin');
   if(!plain(data))return no('foreign');
   if(own(data,'ns')!==NS)return no('foreign');
   const keys=Reflect.ownKeys(data);
   if(keys.length!==ENVELOPE.length||!keys.every(k=>typeof k==='string'&&ENVELOPE.includes(k)))return no('shape');
   if(own(data,'v')!==VERSION)return no('version');
   const type=own(data,'type');
   if(typeof type!=='string'||type.length>40||!Object.hasOwn(MESSAGES,type))return no('type');
   const spec=MESSAGES[type];
   if(spec.from!==expect.from)return no('type');
   const token=own(data,'token');
   if(typeof token!=='string'||!TOKEN.test(token))return no('token');
   if(expect.token!==undefined&&token!==expect.token)return no('token');
   const body=shape(own(data,'body'),spec.body,{origin});
   if(body instanceof Bad)return no(body.why);
   const msg={ns:NS,v:VERSION,type,token,body};
   if(JSON.stringify(msg).length>LIMITS.bytes)return no('size');
   return {ok:true,msg:freeze(msg)};
  }catch(error){return no(error instanceof Bad?error.why:'shape');}
 }
 // an event as the browser gives it: {origin, source, data}. The source is the endpoints' business (createHost/createPane).
 function check(event,expect={}){
  try{
   const origin=cleanOrigin(expect.origin);
   if(!origin||!event||event.origin!==origin)return no('origin');
   return read(event.data,{...expect,origin});
  }catch{return no('shape');}
 }
 function build(type,body={},{token,origin}={}){
  try{
   if(typeof type!=='string'||!Object.hasOwn(MESSAGES,type))return null;
   const o=cleanOrigin(origin);if(!o||typeof token!=='string'||!TOKEN.test(token))return null;
   const spec=MESSAGES[type],ctx={origin:o};
   const prepped=prepare(body??{},spec.body,ctx);if(!prepped)return null;
   const r=read({ns:NS,v:VERSION,type,token,body:prepped},{origin:o,from:spec.from,token});
   return r.ok?r.msg:null;
  }catch{return null;}
 }

 // ---------------------------------------------------------------- the two ends
 function newStats(){return {accepted:0,dropped:0,unsent:0,errors:0,why:Object.fromEntries(REASONS.map(r=>[r,0]))};}
 const copyStats=s=>({...s,why:{...s.why}});
 function budget(now){
  let start=-Infinity,n=0;
  return ()=>{const t=now();if(!(t-start<LIMITS.ratePer)||t<start){start=t;n=0;}n++;return n<=LIMITS.rate;};
 }
 function emitter(stats){
  const handlers=new Map();
  return {
   on(type,fn){
    if(typeof fn!=='function'||type!=='*'&&!Object.hasOwn(MESSAGES,type))throw TypeError('Unknown message type: '+type);
    if(!handlers.has(type))handlers.set(type,new Set());
    const set=handlers.get(type),h=(...a)=>fn(...a);set.add(h);
    return ()=>set.delete(h);
   },
   emit(type,body,meta){
    for(const key of [type,'*'])for(const fn of [...(handlers.get(key)||[])]){try{fn(body,meta);}catch{stats.errors++;}}
   }
  };
 }
 // The desk. transport: {post(win,data,targetOrigin), listen(handler) -> off}. Panes are added with the id and token the
 // desk gave them and the frame's window; a message counts only from that window, with that token.
 function createHost({origin,transport,now=()=>Date.now(),relay=true}={}){
  const o=cleanOrigin(origin);
  if(!o)throw TypeError('createHost: an exact http(s) origin is required.');
  if(!transport||typeof transport.post!=='function'||typeof transport.listen!=='function')throw TypeError('createHost: a transport is required.');
  const panes=new Map(),stats=newStats(),events=emitter(stats);
  let selection=null,closed=false;
  const drop=why=>{stats.dropped++;stats.why[why]++;return false;};
  const byWindow=win=>{for(const p of panes.values())if(p.win===win)return p;return null;};
  function add(id,token,win){
   if(typeof id!=='string'||!PANE.test(id)||id==='desk'||panes.has(id))return false;
   if(typeof token!=='string'||!TOKEN.test(token)||!win||typeof win!=='object'&&typeof win!=='function')return false;
   for(const p of panes.values())if(p.token===token||p.win===win)return false;
   panes.set(id,{id,token,win,spend:budget(now)});
   return true;
  }
  const remove=id=>panes.delete(id);
  function post(p,type,body){
   const msg=build(type,body,{token:p.token,origin:o});
   if(!msg||MESSAGES[type].from!=='shell'){stats.unsent++;return false;}
   try{transport.post(p.win,msg,o);return true;}catch{stats.unsent++;return false;}
  }
  function send(id,type,body={}){const p=panes.get(id);if(!p||closed){stats.unsent++;return false;}return post(p,type,body);}
  function broadcast(type,body={},{except=null}={}){let n=0;for(const p of panes.values())if(p.id!==except&&post(p,type,body))n++;return n;}
  // the desk's own selection (Home's rows): checked like any item, then sent to every pane
  function select(item){
   const msg=build('chd-shell-select',{item,from:'desk'},{token:'desk-selection-check',origin:o});
   if(!msg){stats.unsent++;return 0;}
   selection=msg.body.item===null?null:{item:msg.body.item,from:'desk'};
   return broadcast('chd-shell-select',{item:msg.body.item,from:'desk'});
  }
  function receive(event){
   if(closed)return false;
   try{
    if(!event||event.origin!==o)return drop('origin');
    const p=byWindow(event.source);
    if(!p)return drop('source');
    if(!p.spend())return drop('rate');
    const r=read(event.data,{origin:o,from:'pane',token:p.token});
    if(!r.ok)return drop(r.why);
    const {type,body}=r.msg;
    if(type==='chd-pane-hello'&&body.pane!==undefined&&body.pane!==p.id)return drop('id');
    if(type==='chd-pane-pass'&&(body.to===p.id||!panes.has(body.to)))return drop('route');
    stats.accepted++;
    if(relay){
     if(type==='chd-pane-select'){selection=body.item===null?null:{item:body.item,from:p.id};broadcast('chd-shell-select',{item:body.item,from:p.id},{except:p.id});}
     if(type==='chd-pane-pass')send(body.to,'chd-shell-item',{item:body.item,from:p.id});
    }
    events.emit(type,body,Object.freeze({pane:p.id,type}));
    return true;
   }catch{stats.errors++;return false;}
  }
  const off=transport.listen(receive);
  return {
   origin:o,add,remove,has:id=>panes.has(id),ids:()=>[...panes.keys()],send,broadcast,select,receive,on:events.on,
   selection:()=>selection,stats:()=>copyStats(stats),
   close(){if(closed)return;closed=true;try{off?.();}catch{}panes.clear();}
  };
 }
 // A pane. parent: the desk's window (window.parent); token: the one on this frame (frameElement's data-chd-pane).
 function createPane({origin,token,transport,parent,now=()=>Date.now()}={}){
  const o=cleanOrigin(origin);
  if(!o)throw TypeError('createPane: an exact http(s) origin is required.');
  if(typeof token!=='string'||!TOKEN.test(token))throw TypeError('createPane: a pane token is required.');
  if(!parent)throw TypeError('createPane: the desk window is required.');
  if(!transport||typeof transport.post!=='function'||typeof transport.listen!=='function')throw TypeError('createPane: a transport is required.');
  const stats=newStats(),events=emitter(stats),spend=budget(now);
  let id='',closed=false;
  const drop=why=>{stats.dropped++;stats.why[why]++;return false;};
  function receive(event){
   if(closed)return false;
   try{
    if(!event||event.origin!==o)return drop('origin');
    if(event.source!==parent)return drop('source');
    if(!spend())return drop('rate');
    const r=read(event.data,{origin:o,from:'shell',token});
    if(!r.ok)return drop(r.why);
    const {type,body}=r.msg;
    if(type==='chd-shell-welcome'){if(id&&body.pane!==id)return drop('id');id=body.pane;}
    stats.accepted++;
    events.emit(type,body,Object.freeze({type}));
    return true;
   }catch{stats.errors++;return false;}
  }
  function send(type,body={}){
   if(closed||!Object.hasOwn(MESSAGES,type)||MESSAGES[type].from!=='pane'){stats.unsent++;return false;}
   const msg=build(type,body,{token,origin:o});
   if(!msg){stats.unsent++;return false;}
   try{transport.post(parent,msg,o);return true;}catch{stats.unsent++;return false;}
  }
  const off=transport.listen(receive);
  return {origin:o,id:()=>id,send,receive,on:events.on,stats:()=>copyStats(stats),close(){if(closed)return;closed=true;try{off?.();}catch{}}};
 }
 // The real transport for a window (the content script's own window).
 function windowTransport(win){
  return {
   post(target,data,targetOrigin){if(!targetOrigin||targetOrigin==='*')throw TypeError('An exact target origin is required.');target.postMessage(data,targetOrigin);},
   listen(handler){const h=event=>{handler(event);};win.addEventListener('message',h);return ()=>win.removeEventListener('message',h);}
  };
 }
 function newToken(crypto=root.crypto){
  try{
   if(typeof crypto?.randomUUID==='function'){const t=crypto.randomUUID();if(TOKEN.test(t))return t;}
   if(typeof crypto?.getRandomValues==='function'){
    const bytes=crypto.getRandomValues(new Uint8Array(24));
    return Array.from(bytes,b=>'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'[b&63]).join('');
   }
  }catch{}
  return null;
 }

 // ---------------------------------------------------------------- where "open beside" goes
 // layout: {panes:[{id, kind?, path?, busy?, pinned?}], focused?, last?, used?:[ids, most recent first], max}
 //   The layout engine's own state is taken as it is: url for path, focus for focused, recent for used, limit for max.
 //   kind: 'page' (a Canvas page) | 'pdf' | 'reading' | 'home' | 'tools' | 'picker'; left out: it can show anything;
 //         any other kind shows nothing in place but may be replaced
 //   busy: something is typed there and not saved; pinned: the person fixed this pane
 //   used: recency; without it: last, then focused, then the panes in their order. The least recent is the last of that.
 //   links: [{lead, follower}] (A1): the clips of the desk; a lead's follower takes what the lead sends while it can
 // request: {from?: pane id (null: the desk itself), path, what?: 'link'|'assignment'|'file'|'pdf', side?, file?}
 // With no kind, busy or pinned given, the rules are exactly: reuse, last used, new, replace the least recently used.
 const ACCEPTS=Object.freeze({page:['link','assignment','file'],reading:['assignment'],pdf:['pdf'],picker:WHAT,home:[],tools:[]});
 const accepts=(pane,what)=>pane.kind===undefined||Object.hasOwn(ACCEPTS,pane.kind)&&ACCEPTS[pane.kind].includes(what);
 const free=pane=>!pane.busy&&!pane.pinned&&pane.kind!=='home';
 // already showing it: the same file (whatever form its path takes), else the same page (samePage)
 const shows=(pane,req)=>{
  if(!pane.path||req.what==='pdf'&&pane.kind!==undefined&&pane.kind!=='pdf')return false;
  const a=req.file||fileIdOf(req.path),b=fileIdOf(pane.path);
  if(a||b)return a===b;
  return samePage(pane.path,req.path);
 };
 const RULES=Object.freeze([
  Object.freeze({id:'reuse',action:'focus',says:'a pane other than the sender already shows this page: bring it forward (even a busy one: nothing is lost)',
   pick:c=>c.others.find(p=>shows(p,c.req))?.id}),
  Object.freeze({id:'linked',action:'load',says:'the follower of the sender (its clip) takes it, when it is not busy, pinned or Home and shows this kind',
   pick:c=>{const link=c.links.find(l=>l.lead===c.req.from),f=link&&c.byId.get(link.follower);
    if(!f||f.id===c.req.from||!free(f))return undefined;
    return ['page','reading','picker'].includes(f.kind)&&['link','assignment','file'].includes(c.req.what)||f.kind==='pdf'&&c.req.what==='pdf'?f.id:undefined;}}),
  Object.freeze({id:'empty',action:'load',says:'an empty pane (the Picker) other than the sender takes it',
   pick:c=>c.byRecent.find(p=>p.id!==c.req.from&&p.kind==='picker')?.id}),
  Object.freeze({id:'last-used',action:'load',says:'the most recently used pane that is not the sender, not busy, not pinned, and shows this kind',
   pick:c=>c.byRecent.find(p=>p.id!==c.req.from&&free(p)&&accepts(p,c.req.what))?.id}),
  Object.freeze({id:'new',action:'new',says:'a new pane on the hinted side, while there are fewer panes than the maximum',
   pick:c=>c.panes.length<c.max?'':undefined}),
  Object.freeze({id:'replace-lru',action:'replace',says:'the least recently used pane that is not busy, pinned or Home; the sender only when no other may be replaced',
   pick:c=>{const list=[...c.byRecent].reverse().filter(free);return (list.find(p=>p.id!==c.req.from)||list[0])?.id;}}),
  Object.freeze({id:'tab',action:'tab',says:'every pane is busy, pinned or Home: open it in a browser tab, so nothing typed is lost',
   pick:()=>''})
 ]);
 function route(layoutIn,requestIn){
  const layout=layoutIn&&typeof layoutIn==='object'?layoutIn:{},request=requestIn&&typeof requestIn==='object'?requestIn:{};
  const seen=new Set(),panes=[];
  for(const p of Array.isArray(layout.panes)?layout.panes:[]){
   if(!p||typeof p.id!=='string'||!p.id||seen.has(p.id))continue;
   seen.add(p.id);
   const path=typeof p.path==='string'?p.path:typeof p.url==='string'?p.url:'';
   panes.push({id:p.id,kind:typeof p.kind==='string'?p.kind:undefined,path,busy:p.busy===true,pinned:p.pinned===true});
  }
  const order=[],push=id=>{if(typeof id==='string'&&seen.has(id)&&!order.includes(id))order.push(id);};
  const used=Array.isArray(layout.used)?layout.used:Array.isArray(layout.recent)?layout.recent:null;
  if(used)used.forEach(push);else{push(layout.last);push(layout.focused??layout.focus);}
  panes.forEach(p=>push(p.id));
  const byId=new Map(panes.map(p=>[p.id,p]));
  const what=WHAT.includes(request?.what)?request.what:'link';
  const req={from:typeof request?.from==='string'?request.from:null,path:typeof request?.path==='string'?request.path:'',what,file:typeof request?.file==='string'?request.file:''};
  const links=(Array.isArray(layout.links)?layout.links:[]).filter(l=>l&&typeof l.lead==='string'&&typeof l.follower==='string'&&l.lead!==l.follower);
  const ctx={req,panes,byId,links,byRecent:order.map(id=>byId.get(id)),others:panes.filter(p=>p.id!==req.from),
   max:[layout.max,layout.limit].find(n=>Number.isSafeInteger(n)&&n>0)??panes.length};
  const side=SIDES.includes(request?.side)?request.side:'auto';
  for(const rule of RULES){
   const pane=rule.pick(ctx);
   if(pane===undefined)continue;
   return {rule:rule.id,action:rule.action,pane:pane||null,side:rule.action==='new'?side:null};
  }
  return {rule:'tab',action:'tab',pane:null,side:null};
 }

 // ---------------------------------------------------------------- a click on a link
 // click: {href (the link's resolved address), origin, from (this pane's path), button, ctrl, meta, shift, alt, target,
 //   download (the attribute is there), method (data-method), defaultPrevented}
 // prefs: {links:'auto'|'beside'|'in-place', top (the desk's own document: never in place), off}
 // -> {action:'in-place'|'beside'|'browser', reason, path?, what?, side?, tab?}. tab: the browser's default would load
 //    that page inside the pane (another site, a quiz being taken), so open it in a new browser tab instead.
 const browser=(reason,tab=false)=>({action:'browser',reason,tab});
 function linkAction(click={},prefs={}){
  try{
   const o=cleanOrigin(click?.origin);
   if(!o)return browser('origin');
   if(prefs?.off)return browser('off');
   if(click.defaultPrevented)return browser('handled');
   if((click.button??0)!==0)return browser('button');
   if(click.ctrl||click.meta||click.shift||click.alt)return browser('modifier');
   if(click.download)return browser('download');
   if(click.method&&String(click.method).toLowerCase()!=='get')return browser('method');
   const target=String(click.target??'').trim().toLowerCase();
   if(target&&!['_self','_top','_parent'].includes(target))return browser('target');
   const href=click.href;
   if(typeof href!=='string'||!href.trim()||href.length>LIMITS.path)return browser('invalid');
   let url;try{url=new URL(href,o+'/');}catch{return browser('invalid');}
   if(url.protocol!=='http:'&&url.protocol!=='https:')return browser('scheme');
   if(url.origin!==o||url.username||url.password)return browser('external',true);
   const c=classify(url);
   if(c.block)return browser(c.block);
   if(c.desk)return browser('desk',true);
   const path=canvasPath(url.pathname+url.search+url.hash,o);
   if(!path)return browser('invalid');
   const here=typeof click.from==='string'?parse(click.from):null;
   // the page it is on already (href="#" on Canvas's script controls, an anchor): the browser's own default is right
   if(here&&here.pathname===url.pathname&&here.search===url.search)return browser(url.hash?'anchor':'same-page');
   if(c.full)return browser('full-page',true);
   const kind=pageKind(url),what=kind==='assignment'?'assignment':kind==='file'?'file':'link';
   const links=LINKS.includes(prefs?.links)?prefs.links:'auto';
   const beside=reason=>({action:'beside',reason,path,what,side:'auto'});
   if(prefs?.top)return beside('top');
   if(what==='file'&&links!=='in-place')return beside('file');
   if(links==='beside')return beside('setting');
   if(links==='in-place')return {action:'in-place',reason:'setting',path};
   if(here&&LIST.has(pageKind(here))&&!LIST.has(kind))return beside('list');
   return {action:'in-place',reason:'auto',path};
  }catch{return browser('invalid');}
 }

 // the look at the top of a page, for Split's strap over it and Split's card (the desk reads its own page, a
 // side says its own with chd-pane-look): Canvas Harness Home's own colours, else the page's body colours. A colour that is not
 // solid is laid on the paper under it. -> {paper, ink, dark, card, cardInk} ('#rrggbb' each) or null
 const PENS=new WeakMap();
 // (WCAG's contrast of two #rrggbb colours)
 const lum=h=>{const c=[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255).map(v=>v<=.03928?v/12.92:((v+.055)/1.055)**2.4);return .2126*c[0]+.7152*c[1]+.0722*c[2];};
 const contrast=(a,b)=>{const x=lum(a),y=lum(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);};
 // a side's look, as the desk paints it: paper, the ground at the side's top (Home's scene ground, or the page's own), and
 // ink, readable on it (Home's ink, else its card paper, else the darker or lighter pen); card and cardInk, Home's card
 // paper and ink, for Split's card under that side's Split button. mark comes only from a scene that draws all of the page
 // square (its --rd-nav-shape: New Year): the colour of its wire, and Split's own bars are drawn square in it too
 function lookOf(win){
  try{
   // (one pen for each window, kept: this is asked every 2 s in every side)
   const doc=win.document;let pen=PENS.get(win);if(!pen){pen=doc.createElement('canvas').getContext('2d');if(!pen)return null;PENS.set(win,pen);}
   const hex=(v,under)=>{const s=String(v||'').trim();if(!s||s==='transparent')return null;pen.fillStyle='#010203';pen.fillStyle=s;const out=pen.fillStyle;
    if(/^#[0-9a-f]{6}$/i.test(out))return out==='#010203'&&s.toLowerCase()!=='#010203'?null:out.toLowerCase();
    const m=/^rgba\((\d+),\s*(\d+),\s*(\d+),\s*([\d.]+)\)$/.exec(out);if(!m)return null;const a=Number(m[4]);if(a<=0)return null;
    const b=under||'#ffffff',mix=(i,c)=>Math.round(Number(c)*a+parseInt(b.slice(1+2*i,3+2*i),16)*(1-a));
    return '#'+[m[1],m[2],m[3]].map((c,i)=>mix(i,c).toString(16).padStart(2,'0')).join('');};
   const readable=(paper,list)=>{const ok=list.filter(Boolean).find(c=>contrast(c,paper)>=4.5);if(ok)return ok;return contrast('#141413',paper)>=contrast('#fffdf6',paper)?'#141413':'#fffdf6';};
   const host=doc.getElementById('reserve-companion-host'),rd=host&&!host.hidden?host.shadowRoot?.querySelector('.rd'):null;
   if(rd&&rd.getClientRects().length){
    const cs=win.getComputedStyle(rd),dark=rd.getAttribute('data-theme')==='dark';
    const paper=hex(cs.getPropertyValue('--rd-bg'))||hex(cs.backgroundColor)||(dark?'#1f1e1b':'#ffffff');
    const card=hex(cs.getPropertyValue('--rd-surface'),paper)||(dark?'#2a2925':'#fffdf8');
    const cardInk=readable(card,[hex(cs.getPropertyValue('--rd-ink'),card),hex(cs.color,card)]);
    const mark=cs.getPropertyValue('--rd-nav-shape').trim()==='square'?hex(cs.getPropertyValue('--rd-accent'),paper):null;
    return {paper,ink:readable(paper,[cardInk,card]),dark,card,cardInk,...(mark?{mark}:{})};
   }
   const body=doc.body;if(!body)return null;
   const bs=win.getComputedStyle(body),hs=win.getComputedStyle(doc.documentElement);
   const paper=hex(bs.backgroundColor)||hex(hs.backgroundColor)||'#ffffff',ink=readable(paper,[hex(bs.color,paper),'#2d3b45']);
   const dark=doc.documentElement.classList.contains('ch-dark-pages');
   return {paper,ink,dark,card:paper,cardInk:ink};
  }catch{return null;}
 }
 // while Split is up no side has a button floating over its page: "Canvas dashboard" on Home, Canvas Harness and Tools on
 // Canvas's own pages are pressed from that side's strap. faceOf: which of them this window has now; pressFace: the same
 // button, pressed. The buttons stay in the page, out of sight (data-chd-side, refresh.css and content.js).
 function faceOf(win){
  try{
   const doc=win.document,host=doc.getElementById('reserve-companion-host'),rd=host&&!host.hidden?host.shadowRoot?.querySelector('.rd'):null;
   if(rd&&rd.getClientRects().length)return {face:rd.querySelector('.rd-corner-button')?'home':'none',tools:false};
   const dock=doc.getElementById('reserve-companion-dock'),list=dock&&!dock.hidden?[...(dock.shadowRoot?.querySelectorAll('.reserve-dock-button')||[])]:[];
   return {face:list[0]&&!list[0].hidden?'canvas':'none',tools:!!list[1]};
  }catch{return {face:'none',tools:false};}
 }
 function pressFace(win,what){
  try{
   const doc=win.document,now=faceOf(win),dock=()=>doc.getElementById('reserve-companion-dock')?.shadowRoot?.querySelectorAll('.reserve-dock-button')||[];
   const button=what==='tools'?now.tools&&dock()[1]:now.face==='home'?doc.getElementById('reserve-companion-host').shadowRoot.querySelector('.rd-corner-button'):now.face==='canvas'?dock()[0]:null;
   if(!button)return false;button.click();return true;
  }catch{return false;}
 }
 const api={NS,VERSION,LIMITS,MESSAGES,REASONS,KINDS,KIND_NAMES,LIST,SIZES,SIZE_AT,SIDES,WHAT,LINKS,ITEM_KINDS,KEYS,DESK_KEYS,HANDIN_HOW,FULL,RULES,ACCEPTS,
  cleanOrigin,
  cleanText,
  canvasPath,
  pageKind,
  fileIdOf,
  samePage,
  sizeClass,
  build,
  read,
  check,
  createHost,
  createPane,
  windowTransport,
  newToken,
  route,
  linkAction,
  lookOf,
  faceOf,
  pressFace
 };
 root.ReserveMultitaskBus=api;
 if(typeof module==='object'&&module.exports)module.exports=api;
})(globalThis);
