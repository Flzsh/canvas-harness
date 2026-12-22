'use strict';
// Canvas's pages in the dark (dark-pages.js, dark-pages.css): which pages, the first frame, the saved choice, quizzes,
// the stylesheet's gate, and where the choice is listed.
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=file=>fs.readFileSync(path.join(__dirname,'../extension',file),'utf8');

// A small page: <html> with a class list, a head, a body (or none yet), and a tool frame when asked.
function page(route,{hint=null,saved,body=false,tool=false,ready='loading',homes=null,front=null,late=false}={}){
 const classes=new Set(),appended=[],listeners={},observers=[],sets=[],changes=[],site=new Map([...(hint?[['reserve:dark-pages',hint]]:[]),...(homes?[['reserve:dark-pages:homes',homes]]:[])]);
 let toolHere=tool;const ids=new Set(front?[front]:[]),timers=[];
 const html={classList:{add:c=>classes.add(c),remove:c=>classes.delete(c),contains:c=>classes.has(c)}};
 const head={append:el=>{appended.push(el);el.parent=head;}};
 const document={documentElement:html,head,body:body?{}:null,readyState:ready,
  createElement:tag=>{const attrs={};return {tag,dataset:{},setAttribute:(k,v)=>{attrs[k]=v;},getAttribute:k=>attrs[k]??null,attrs,remove(){const i=appended.indexOf(this);if(i>=0)appended.splice(i,1);}};},
  querySelector:sel=>toolHere&&/#tool_content/.test(sel)||sel.split(',').some(one=>ids.has(one.trim()))?{}:null,
  getElementById:id=>ids.has('#'+id)?{}:null,
  addEventListener:(type,fn)=>{(listeners[type]??=[]).push(fn);},removeEventListener:(type,fn)=>{listeners[type]=(listeners[type]||[]).filter(f=>f!==fn);}};
 const env=vm.createContext({URL,Promise,setTimeout:fn=>{timers.push(fn);return timers.length;},
  location:new URL(route,'https://canvas.test'),document,
  MutationObserver:class{constructor(fn){this.fn=fn;observers.push(this);}observe(){}disconnect(){this.off=true;}},
  localStorage:{getItem:k=>site.get(k)??null,setItem:(k,v)=>site.set(k,String(v)),removeItem:k=>site.delete(k)},
  chrome:{runtime:{getURL:file=>'chrome-extension://id/'+file},storage:{local:{get:async key=>{assert.equal(key,'reserve:dark-pages');return saved===undefined?{}:{[key]:saved};},set:async value=>{sets.push(value);if(Object.hasOwn(value,'reserve:dark-pages'))saved=value['reserve:dark-pages'];}},onChanged:{addListener:fn=>changes.push(fn)}}}});
 vm.runInContext('globalThis.window=globalThis;',env);
 vm.runInContext(read('site.js'),env,{filename:'site.js'});
 let start,stop,joins=0;
 const features={early:(id,a,b)=>{assert.equal(id,'native-appearance');joins++;start=a;stop=b;}};
 const tick=()=>{for(const fn of timers.splice(0))fn();};
 if(!late)env.ReserveFeatures=features;
 vm.runInContext(read('dark-pages.js'),env,{filename:'dark-pages.js'});
 if(!late)tick();
 return {env,api:env.ReserveDarkPages,classes,appended,listeners,observers,sets,changes,site,timers,tick,joins:()=>joins,arrive(){env.ReserveFeatures=features;},start:()=>start(),stop:()=>stop(),addTool(){toolHere=true;},addFront(id){ids.add(id);},ready(state){document.readyState=state;},
  fire:type=>{for(const fn of [...(listeners[type]||[])])fn();},settle:()=>new Promise(r=>setImmediate(r))};
}

test('only the reading pages: an assignment and its submissions, the syllabus, discussions, announcements, content pages, the front page; never a quiz or an editor',()=>{
 const {eligible,home}=require('../extension/dark-pages.js');
 for(const route of ['/courses/7/assignments/12','/courses/7/assignments/12/','/courses/7/assignments/12?module_item_id=3','/courses/7/assignments/12/submissions/42',
  '/courses/7/assignments/syllabus','/courses/7/discussion_topics/9','/courses/7/announcements/4','/courses/7/pages/week-one','/courses/7/wiki','/courses/7/wiki/','/courses/7/wiki/intro',
  '/groups/5/discussion_topics/2','/groups/5/pages/notes','/courses/%37/pages/a%20b',
  // a page whose own name is one of the never-words is still a reading page (the words count only after the item)
  '/courses/7/pages/resume','/courses/7/pages/take','/courses/7/pages/new','/courses/7/pages/edit','/courses/7/pages/lti','/courses/7/pages/quizzes','/courses/7/wiki/resume','/courses/7/pages/resume/revisions'])
  assert.equal(eligible(new URL(route,'https://canvas.test')),true,route);
 for(const route of ['/','/dashboard','/courses/7','/courses/7/','/courses/7/modules','/courses/7/assignments','/courses/7/pages','/courses/7/discussion_topics','/courses/7/grades','/courses/7/files/3',
  '/courses/7/quizzes/2','/courses/7/quizzes/2/take','/courses/7/quizzes/2/take/questions/5','/courses/7/assignments/12/quizzes/1','/courses/7/quizzes/2/resume',
  '/courses/7/pages/week-one/edit','/courses/7/pages/resume/edit','/courses/7/wiki/intro/edit','/courses/7/discussion_topics/9/edit','/courses/7/assignments/12/edit','/courses/7/assignments/syllabus/edit',
  '/courses/7/discussion_topics/new','/courses/7/external_tools/4','/courses/7/assignments/12/lti/launch','/courses/7/assignments/12/submissions/42/take','/courses/7/pages/new/edit'])
  assert.equal(eligible(new URL(route,'https://canvas.test')),false,route);
 for(const bad of [null,undefined,{},'https://[bad','/courses/%XX/pages/a'])assert.equal(eligible(bad),false);
 // a course's home is decided by what it shows (home() names the course)
 assert.equal(home(new URL('/courses/7','https://canvas.test')),'7');assert.equal(home(new URL('/courses/7/','https://canvas.test')),'7');
 for(const route of ['/courses/7/modules','/courses/7/pages/x','/groups/5','/','/courses'])assert.equal(home(new URL(route,'https://canvas.test')),'',route);
});

test('a course\'s home: dark when it shows the front page or the syllabus, never the modules; the next visit\'s first frame knows',async()=>{
 // the front page arrives while the page is parsed: the stylesheet waits from the start, the class follows the front page
 const h=page('/courses/7',{hint:'dark',saved:'dark'});
 h.start();
 assert.ok(!h.classes.has('ch-dark-pages'),'not dark before it is known');assert.equal(h.appended.length,1,'the stylesheet is ready (it does nothing without the class)');
 h.addFront('#wiki_page_show');h.observers[0].fn();
 assert.ok(h.classes.has('ch-dark-pages'),'dark as soon as the front page is there');
 h.ready('interactive');h.fire('DOMContentLoaded');await h.settle();
 assert.ok(h.classes.has('ch-dark-pages'));assert.equal(h.site.get('reserve:dark-pages:homes'),'7','remembered for the next visit');
 // the next visit: dark from the first frame
 const n=page('/courses/7',{hint:'dark',saved:'dark',homes:'7'});n.start();assert.ok(n.classes.has('ch-dark-pages'));
 // the syllabus as the home: dark too
 const y=page('/courses/8',{hint:'dark',saved:'dark'});y.start();y.addFront('#course_syllabus');y.observers[0].fn();assert.ok(y.classes.has('ch-dark-pages'));
 // the modules: never; the stylesheet goes, the watch ends, and a stale memory is corrected
 const m=page('/courses/7',{hint:'dark',saved:'dark',homes:'9 7'});
 m.start();assert.ok(m.classes.has('ch-dark-pages'),'the memory says front page');
 m.addFront('#context_modules');m.observers[0].fn();
 assert.ok(!m.classes.has('ch-dark-pages'));assert.equal(m.appended.length,0);assert.ok(m.observers[0].off);assert.equal(m.site.get('reserve:dark-pages:homes'),'9');
 // nothing found by the time the page is ready (an activity feed, a list): not dark
 const f=page('/courses/7',{hint:'dark',saved:'dark'});f.start();f.ready('interactive');f.fire('DOMContentLoaded');
 assert.ok(!f.classes.has('ch-dark-pages'));assert.equal(f.appended.length,0);
 // while Canvas's own is chosen, a course's home reads no memory and adds nothing
 const l=page('/courses/7',{saved:'light',homes:'7'});l.start();await l.settle();assert.equal(l.classes.size,0);assert.equal(l.appended.length,0);
 // a page complete when Dark is chosen is looked at once
 const c=page('/courses/7',{saved:'light',body:true,ready:'complete',front:'#wiki_page_show'});c.start();await c.settle();await c.api.set('dark');assert.ok(c.classes.has('ch-dark-pages'));
});

test('off by default: with no choice saved nothing on the page is touched, and an assignment page reads only the hint',async()=>{
 // a page that throws on any DOM access: the light state must not reach it
 const forbidden=new Proxy({},{get:(_t,key)=>{throw Error('touched document.'+String(key));}});
 for(const route of ['/courses/7/assignments/12','/courses/7/assignments/12/submissions/4']){
  const h=page(route);h.env.document=forbidden;
  let storage=0;h.env.chrome.storage.local.get=async()=>{storage++;return {};};h.env.chrome.storage.onChanged.addListener=()=>{storage++;};
  h.start();await h.settle();
  assert.equal(h.api.value(),'light');assert.equal(storage,0,'no storage read or listener on an assignment page in the light');
  h.stop();
 }
 // a discussion (not an assignment page) confirms the saved choice once and follows it, still touching nothing while light
 const h=page('/courses/7/discussion_topics/9',{saved:'light'});
 h.start();await h.settle();
 assert.equal(h.classes.size,0);assert.equal(h.appended.length,0);assert.equal(h.changes.length,1,'one storage listener');
});

test('Dark: the class and one render-blocking stylesheet before the body, confirmed from storage',async()=>{
 const h=page('/courses/7/assignments/12',{hint:'dark',saved:'dark'});
 h.start();
 assert.ok(h.classes.has('ch-dark-pages'),'first frame follows the hint');
 assert.equal(h.appended.length,1);
 const link=h.appended[0];
 assert.equal(link.rel,'stylesheet');assert.equal(link.href,'chrome-extension://id/dark-pages.css');assert.equal(link.getAttribute('blocking'),'render');
 await h.settle();
 assert.ok(h.classes.has('ch-dark-pages'));assert.equal(h.appended.length,1,'still one stylesheet');
 h.start();assert.equal(h.appended.length,1);
 // with a body already there, no render blocking
 const later=page('/courses/7/pages/a',{hint:'dark',saved:'dark',body:true,ready:'interactive'});
 later.start();assert.equal(later.appended[0].getAttribute('blocking'),null);
});

test('a stale hint gives way to the saved choice, and the hint is corrected',async()=>{
 const h=page('/courses/7/discussion_topics/9',{hint:'dark',saved:'light'});
 h.start();assert.ok(h.classes.has('ch-dark-pages'));
 await h.settle();
 assert.ok(!h.classes.has('ch-dark-pages'));assert.equal(h.appended.length,0);assert.equal(h.site.get('reserve:dark-pages'),undefined);
 const g=page('/courses/7/discussion_topics/9',{saved:'dark'});
 g.start();assert.ok(!g.classes.has('ch-dark-pages'));
 await g.settle();
 assert.ok(g.classes.has('ch-dark-pages'));assert.equal(g.site.get('reserve:dark-pages'),'dark');
});

test('a quiz is never darkened: not its pages, and not an assignment page that turns out to run a New Quiz',async()=>{
 for(const route of ['/courses/7/quizzes/2/take','/courses/7/quizzes/2','/courses/7/assignments/12/edit']){
  const h=page(route,{hint:'dark',saved:'dark'});h.start();await h.settle();
  assert.equal(h.classes.size,0,route);assert.equal(h.appended.length,0,route);
 }
 // the tool frame arrives while the page is parsed: the page goes back to Canvas's own look at once
 const h=page('/courses/7/assignments/12',{hint:'dark',saved:'dark'});
 h.start();assert.ok(h.classes.has('ch-dark-pages'));
 h.addTool();h.observers[0].fn();
 assert.ok(!h.classes.has('ch-dark-pages'));assert.equal(h.appended.length,0);assert.ok(h.observers[0].off,'the watch ends');
 await h.settle();assert.ok(!h.classes.has('ch-dark-pages'),'and stays so for this page');
 // found only when the page is complete
 const g=page('/courses/7/assignments/12',{hint:'dark',saved:'dark',tool:false});
 g.start();g.addTool();g.fire('DOMContentLoaded');
 assert.ok(!g.classes.has('ch-dark-pages'));
 // a page that is already there when Dark is chosen is checked at once
 const k=page('/courses/7/assignments/12',{saved:'light',tool:true,body:true,ready:'complete'});
 k.start();await k.settle();await k.api.set('dark');
 assert.ok(!k.classes.has('ch-dark-pages'));
});

test('the choice: set() saves it for this device, follows at once, and other tabs follow the change',async()=>{
 const h=page('/courses/7/pages/a',{saved:'light',body:true,ready:'complete'});
 h.start();await h.settle();
 const heard=[];h.api.subscribe(value=>heard.push(value));
 await h.api.set('dark');
 assert.deepEqual(JSON.parse(JSON.stringify(h.sets)),[{'reserve:dark-pages':'dark'}]);assert.ok(h.classes.has('ch-dark-pages'));assert.equal(h.site.get('reserve:dark-pages'),'dark');
 await h.api.set('nonsense');
 assert.deepEqual({...h.sets.at(-1)},{'reserve:dark-pages':'light'},'anything else is Canvas\'s own');assert.ok(!h.classes.has('ch-dark-pages'));
 h.changes[0]({'reserve:dark-pages':{newValue:'dark'}},'local');assert.ok(h.classes.has('ch-dark-pages'));
 h.changes[0]({'reserve:dark-pages':{newValue:'dark'}},'sync');h.changes[0]({other:{newValue:'light'}},'local');assert.ok(h.classes.has('ch-dark-pages'));
 h.changes[0]({'reserve:dark-pages':{}},'local');assert.ok(!h.classes.has('ch-dark-pages'),'removed: Canvas\'s own');
 assert.deepEqual(heard,['dark','light','dark','light']);
 // "Native page appearance" off, "On Canvas" off or the page switch: stop() takes it all away
 await h.api.set('dark');h.stop();assert.ok(!h.classes.has('ch-dark-pages'));assert.equal(h.appended.length,0);
 h.start();assert.ok(h.classes.has('ch-dark-pages'));
});

test('where Edge ran this file before the feature list, the page joins later; an assignment\'s own page in the light waits for nothing',async()=>{
 // a dark discussion: nothing to join while loading, one wait for the page, then it starts
 const d=page('/courses/7/discussion_topics/9',{hint:'dark',saved:'dark',late:true});
 assert.equal(d.joins(),0);assert.equal((d.listeners.DOMContentLoaded||[]).length,1,'it waits for the page, once');assert.equal(d.timers.length,0);
 d.arrive();d.ready('interactive');d.fire('DOMContentLoaded');assert.equal(d.joins(),1);
 d.start();assert.ok(d.classes.has('ch-dark-pages'));
 // an assignment's own page with Dark chosen: the same
 const a=page('/courses/7/assignments/12',{hint:'dark',saved:'dark',late:true});
 assert.equal((a.listeners.DOMContentLoaded||[]).length,1);a.arrive();a.fire('DOMContentLoaded');assert.equal(a.joins(),1);
 // in the light it waits for nothing and listens to nothing (a hand-in page least of all)
 for(const route of ['/courses/7/assignments/12','/courses/7/assignments/12/submissions/new','/courses/7/assignments/12/submit']){
  const l=page(route,{late:true});
  assert.equal(l.joins(),0,route);assert.deepEqual(Object.keys(l.listeners),[],route);assert.equal(l.timers.length,0,route);assert.equal(l.changes.length,0,route);
 }
 // ...and Dark chosen on it later (the popup tells the tab) joins, darkens it, and makes it follow the choice from then on
 const l=page('/courses/7/assignments/12',{late:true,body:true,ready:'complete'});l.arrive();
 const saving=l.api.set('dark');assert.equal(l.joins(),1);l.start();await saving;await l.settle();
 assert.ok(l.classes.has('ch-dark-pages'));assert.equal(l.changes.length,1);
 l.changes[0]({'reserve:dark-pages':{newValue:'light'}},'local');assert.ok(!l.classes.has('ch-dark-pages'));
 // any other page (Home): a moment after loading; with no list even then, once the page is parsed
 const h=page('/',{late:true});
 assert.equal(h.joins(),0);assert.equal(h.timers.length,1);assert.deepEqual(Object.keys(h.listeners),[]);
 h.arrive();h.tick();assert.equal(h.joins(),1);
 const w=page('/',{late:true});w.tick();assert.equal((w.listeners.DOMContentLoaded||[]).length,1);w.arrive();w.fire('DOMContentLoaded');assert.equal(w.joins(),1);
 // in the usual order a page that may be dark joins while it loads (its first frame), and never twice
 const n=page('/courses/7/pages/a',{hint:'dark',saved:'dark'});assert.equal(n.joins(),1);assert.deepEqual(Object.keys(n.listeners),[],'joined while loading: nothing waits for the page to join');
 n.fire('DOMContentLoaded');await n.api.set('dark');assert.equal(n.joins(),1);
 // and the file reads the feature list only where it is used (the startup-order test loads it on Home, where it must read nothing)
 assert.doesNotMatch(read('dark-pages.js').replace(/function join\(\)\{[\s\S]*?\n \}/,''),/ReserveFeatures/);
});

test('an assignment\'s own page in the light follows the choice once Dark is chosen on it',async()=>{
 const h=page('/courses/7/assignments/12',{saved:'light',body:true,ready:'complete'});
 h.start();await h.settle();assert.equal(h.changes.length,0,'nothing listens in the light');
 await h.api.set('dark');assert.ok(h.classes.has('ch-dark-pages'));assert.equal(h.changes.length,1,'from here on it listens');
 h.changes[0]({'reserve:dark-pages':{newValue:'light'}},'local');assert.ok(!h.classes.has('ch-dark-pages'),'Canvas\'s own chosen in another tab reaches it');
 await h.api.set('dark');assert.equal(h.changes.length,1,'one listener, however often');
});

test('a choice made while the saved one is still being read is the newer one',async()=>{
 // the read was asked first and answers "light" after Dark was chosen here: it is dropped
 const h=page('/courses/7/pages/a',{saved:'light',body:true,ready:'complete'});
 let answer;h.env.chrome.storage.local.get=()=>new Promise(resolve=>{answer=resolve;});
 h.start();await h.settle();
 h.api.set('dark');assert.ok(h.classes.has('ch-dark-pages'));
 answer({'reserve:dark-pages':'light'});await h.settle();
 assert.ok(h.classes.has('ch-dark-pages'),'the old answer does not undo it');assert.equal(h.site.get('reserve:dark-pages'),'dark');assert.equal(h.api.value(),'dark');
 // the same for a change heard from another tab while the read is on its way
 const g=page('/courses/7/pages/a',{body:true,ready:'complete'});
 let late;g.env.chrome.storage.local.get=()=>new Promise(resolve=>{late=resolve;});
 g.start();await g.settle();
 g.changes[0]({'reserve:dark-pages':{newValue:'dark'}},'local');late({});await g.settle();
 assert.ok(g.classes.has('ch-dark-pages'));
 // with nothing chosen meanwhile the read still decides
 const k=page('/courses/7/pages/a',{hint:'dark',saved:'light',body:true,ready:'complete'});k.start();await k.settle();assert.ok(!k.classes.has('ch-dark-pages'));
});

test('a course\'s home that shows its front page and runs a tool is never dark, even when both are there at the first look',async()=>{
 const h=page('/courses/7',{saved:'light',body:true,ready:'complete',front:'#wiki_page_show',tool:true});
 h.start();await h.settle();await h.api.set('dark');
 assert.ok(!h.classes.has('ch-dark-pages'));assert.equal(h.appended.length,0);
 // the front page arrives with the tool already there
 const g=page('/courses/7',{hint:'dark',saved:'dark',tool:true});
 g.start();g.addFront('#wiki_page_show');g.observers[0].fn();
 assert.ok(!g.classes.has('ch-dark-pages'));assert.equal(g.appended.length,0);
 // remembered as a front page: dark from the first frame, and back to Canvas's own at the first look that finds the tool
 const m=page('/courses/7',{hint:'dark',saved:'dark',homes:'7',tool:true});m.start();assert.ok(m.classes.has('ch-dark-pages'));
 m.observers[0].fn();assert.ok(!m.classes.has('ch-dark-pages'));assert.equal(m.appended.length,0);
});

test('the extension reloaded under an open page: nothing is thrown, the page keeps Canvas\'s own look, a save that cannot be made rejects',async()=>{
 const h=page('/courses/7/pages/a',{hint:'dark',saved:'dark',body:true,ready:'complete'});
 h.env.chrome.runtime.getURL=()=>{throw Error('Extension context invalidated.');};
 assert.doesNotThrow(()=>h.start());
 assert.ok(!h.classes.has('ch-dark-pages'));assert.equal(h.appended.length,0);assert.equal(h.api.painted,false);
 h.env.chrome.storage.local.set=()=>{throw Error('Extension context invalidated.');};
 let result;assert.doesNotThrow(()=>{result=h.api.set('light');});
 await assert.rejects(result,/invalidated/);
});

test('the pictures: a Canvas page as it is and in the dark, no clay, the teacher\'s picture alike in both',()=>{
 const {art}=require('../extension/dark-pages.js');
 for(const mode of ['light','dark']){const svg=art(mode);assert.match(svg,/^<svg viewBox="0 0 72 48"/);assert.match(svg,/aria-hidden="true"/);assert.doesNotMatch(svg,/#A9522F|#D97757|gradient|filter|<text/i);}
 assert.match(art('dark'),/#1F1E1D/);assert.match(art('light'),/#FFFFFF/);
 const pictures=mode=>art(mode).match(/<path d="M50\.6[^>]*>/)[0];assert.equal(pictures('light').replace(/#4A4844|#C7CDD1/,''),pictures('dark').replace(/#4A4844|#C7CDD1/,''));
});

// ---------------------------------------------------------------- the stylesheet
function rules(css){
 css=css.replace(/\/\*[\s\S]*?\*\//g,'');
 const out=[],stack=[];let i=0,start=0,depthParen=0,quote=null;
 for(;i<css.length;i++){
  const c=css[i];
  if(quote){if(c===quote)quote=null;continue;}
  if(c==='"'||c==="'"){quote=c;continue;}
  if(c==='(')depthParen++;else if(c===')')depthParen--;
  else if(c==='{'&&!depthParen){const prelude=css.slice(start,i).trim();if(prelude.startsWith('@'))stack.push(prelude);else{const end=css.indexOf('}',i);out.push({selector:prelude,body:css.slice(i+1,end),parents:[...stack]});i=end;}start=i+1;}
  else if(c==='}'&&!depthParen){stack.pop();start=i+1;}
 }
 return out;
}
function split(selector){const parts=[];let depth=0,last=0,quote=null;for(let i=0;i<selector.length;i++){const c=selector[i];if(quote){if(c===quote)quote=null;continue;}if(c==='"'||c==="'")quote=c;else if(c==='('||c==='[')depth++;else if(c===')'||c===']')depth--;else if(c===','&&!depth){parts.push(selector.slice(last,i).trim());last=i+1;}}parts.push(selector.slice(last).trim());return parts;}

test('every rule waits for html.ch-dark-pages, on screen only; colours only, nothing hidden, moved, inverted or fetched',()=>{
 const css=read('dark-pages.css'),list=rules(css);
 assert.ok(list.length>20);
 // (the selectors look for the words "url(" and "gradient(" in a teacher's style attribute: only quoted, never fetched)
 assert.doesNotMatch(css.replace(/"[^"]*"/g,'""'),/@import|url\(|@font-face/i,'nothing fetched');
 assert.equal((css.match(/@media/g)||[]).length,1);
 for(const rule of list){
  const inner=rule.parents.slice(1);
  assert.equal(rule.parents[0],'@media screen and (forced-colors:none)',rule.selector);
  assert.ok(inner.length===0||inner.length===1&&inner[0]==='@supports not (color:oklch(from currentcolor l c h))',rule.selector.slice(0,80));
  // brackets, parentheses and quotes balance in every selector (one slip drops its whole rule without a word)
  {let paren=0,square=0,quote=null;for(const c of rule.selector){if(quote){if(c===quote)quote=null;continue;}if(c==='"')quote=c;else if(c==='(')paren++;else if(c===')')paren--;else if(c==='[')square++;else if(c===']')square--;assert.ok(paren>=0&&square>=0,'unbalanced: '+rule.selector.slice(0,80));}
   assert.ok(paren===0&&square===0&&!quote,'unbalanced: '+rule.selector.slice(0,80));}
  for(const one of split(rule.selector))assert.match(one,/^(?:html\.ch-dark-pages(?=[\s.#[:]|$)|:where\(html\.ch-dark-pages body\) )/,'ungated: '+one.slice(0,80));
  // a space before :not() would mean "inside something that is not…" and silently lose every exclusion
  assert.doesNotMatch(rule.selector,/\)\s+:(?:not|is)\(/,'stray descendant combinator: '+rule.selector.slice(0,80));
  // "inside one of Canvas Harness's things" is looked for inside <body> only: Canvas Harness puts its own classes on <html> (reserve-course-nav,
  // reserve-inline-active…), and an unanchored ":is(…) *" would match every element there and switch the rule off
  for(let at=rule.selector.indexOf(':is(');at>=0;at=rule.selector.indexOf(':is(',at+4)){
   let depth=0,end=at+3;for(;end<rule.selector.length;end++){if(rule.selector[end]==='(')depth++;else if(rule.selector[end]===')'&&--depth===0)break;}
   if(rule.selector.slice(end+1,end+3)===' *')assert.match(rule.selector.slice(Math.max(0,at-6),at),/[\s(,]body $/,'unanchored ":is(…) *": '+rule.selector.slice(Math.max(0,at-30),at+30));
  }
  for(const declaration of rule.body.split(';').map(s=>s.trim()).filter(Boolean)){
   const property=declaration.split(':')[0].trim();
   assert.ok(/^(?:-webkit-text-fill-color|color|background-color|background-image|border-color|text-decoration-color|caret-color|color-scheme|scrollbar-color|text-shadow|--[\w-]+)$/.test(property),'not a colour: '+rule.selector.slice(0,60)+' { '+declaration+' }');
   if(property==='background-image')assert.equal(declaration.split(':')[1].trim(),'none');
  }
 }
 assert.doesNotMatch(css,/\bfilter\s*:|invert\(|hue-rotate|mix-blend-mode|\bdisplay\s*:|\bvisibility\s*:|\bopacity\s*:/i);
});

test('the parts that keep things readable are there: islands, hidden white text, pictures and frames on a sheet, table lines, code',()=>{
 const css=read('dark-pages.css');
 assert.match(css,/-webkit-text-fill-color:oklch\(from currentColor max\(l,calc\(\.9 - \.26 \* l\)\)/,'dark text lifted, light text kept');
 // white (or near-white) text a teacher hid stays hidden however it is written: see-through when OKLCH lightness >= .97,
 // on the teacher's inline colours only (Canvas's own white button text keeps showing)
 assert.match(css,/body :is\(\[style\*="color" i\],font\[color\]\):not\([^{]*\{\s*-webkit-text-fill-color:oklch\(from currentColor [^;]*\/ min\(alpha,clamp\(0,calc\(\(\.97 - l\) \* 1000\),1\)\)\);text-decoration-color:oklch/,'white text a teacher hid stays hidden');
 const keep=css.match(/body :is\(\[style\*="color" i\],font\[color\]\):not\(([^{]*)\{/)[1];
 for(const shown of ['.btn','[class*="-badge"]','[role="dialog"]','#dp-wrapper','[style*="background" i]:not('])assert.ok(keep.includes(shown),'white text stays where Canvas showed it: '+shown);
 assert.match(css,/@supports not \(color:oklch\(from currentcolor l c h\)\)\{[\s\S]*?\[style\^="color: #fff" i\][\s\S]*?-webkit-text-fill-color:transparent/,'and the usual spellings where relative colours are missing');
 // the teacher's paint is an island only when it is a colour that is not white or see-through, or a picture; a
 // see-through or white paint is taken away (!important beats the inline style), so lifted text never sits on it
 assert.doesNotMatch(css,/\[style\*="background" i\](?=[,)])/,'no "any inline background" island left');
 assert.match(css,/body \[style\*="background" i\]:not\(\[style\*="background" i\]:is\([^{]*\{\s*background-color:transparent !important\}/,'white and see-through inline paint goes');
 assert.match(css,/\[style\*="background-color: rgba\(" i\]/);
 assert.match(css,/\{\s*background-color:var\(--dp-sheet\) !important\}/,'a background picture with no colour of its own stands on a white sheet');
 // a fill with nothing to read in it (a dot, a bar's filled part) keeps its colour
 assert.match(css,/body :not\([^{]*:empty:is\(span,i,b,em,[^{]*\{\s*background-color:transparent\}/,'fills with nothing in them are kept');
 // a teacher's own lines (an inline border) stay seen; white ones stay unseen
 assert.match(css,/body \[style\*="border" i\]:not\(\[style\*="solid #fff" i\][^{]*\{\s*border-color:var\(--dp-rule\) !important\}/);
 assert.match(css,/body :is\(\[style\*="solid #fff" i\][^{]*\{\s*border-color:transparent !important\}/);
 // the page's dark scrollbars reach a teacher's scrolling box; Canvas Harness's own things and the islands keep the browser's own
 assert.doesNotMatch(css,/html\.ch-dark-pages body\{[^}]*scrollbar-color/,'body inherits the dark scrollbar');
 assert.match(css,/:where\(html\.ch-dark-pages body\) :where\(#header,[^{]*\[id\^="reserve-"\][^{]*\{scrollbar-color:auto\}/);
 assert.match(css,/#dp-wrapper[\s\S]*?\[role="dialog"\][\s\S]*?-webkit-text-fill-color:currentcolor/,'light islands keep their colours');
 assert.match(css,/:is\(iframe,video,embed,object\)[^{]*\{\s*background-color:var\(--dp-sheet\);color-scheme:light\}/,'frames on a light sheet');
 assert.match(css,/:is\(table,thead,tbody,tfoot,tr,th,td,caption\)[^{]*\{\s*border-color:var\(--dp-rule\) !important\}/,'table lines stay');
 assert.match(css,/body pre:not\([^{]*\{\s*background-color:var\(--dp-surface\) !important/,'code keeps its block');
 for(const host of ['#header','reserve-page-switch','reserve-multitask','reserve-beside','reserve-desk-split','reserve-handin-tool','[id^="reserve-"]','[id^="chd-"]','[data-rd-demo-mark]','[class^="rd-"]'])assert.ok(css.includes(host),'Canvas Harness\'s own things are left alone: '+host);
 // the colour lift: dark ink becomes light, light ink stays (OKLCH lightness; contrast checked in the browser captures)
 const lift=l=>Math.max(l,.9-.26*l);
 assert.ok(lift(0)>=.9&&lift(.34)>.8&&lift(.6)>.74&&Math.abs(lift(.8)-.8)<1e-9&&lift(.714)>=.714);
});

// -webkit-text-fill-color is inherited, and it crosses into a shadow root: a Canvas Harness host the stylesheet does not leave alone
// hands the lifted (light) fill to its own paper panel inside, and its words vanish. Every host Canvas Harness puts on a page is
// found here from the code itself (custom tags, and the ids given in files that attach a shadow root), so a host added
// later fails this test until it is listed in dark-pages.css (darkpages-build-css.cjs, OWN).
test('Canvas Harness\'s own hosts and their shadow roots are left alone: the lifted text fill never reaches into them',()=>{
 const css=read('dark-pages.css'),list=rules(css);
 const reset=list.find(rule=>rule.body.trim()==='-webkit-text-fill-color:currentcolor'&&/^html\.ch-dark-pages body :is\(/.test(rule.selector));
 assert.ok(reset,'the rule that hands the text fill back');
 const first=split(reset.selector)[0],items=new Set(split(first.slice('html.ch-dark-pages body :is('.length,-1)));
 const prefixes=[...items].map(item=>/^\[id\^="([^"]+)"\]$/.exec(item)?.[1]).filter(Boolean);
 assert.ok(prefixes.includes('reserve-')&&prefixes.includes('chd-'));
 const dir=path.join(__dirname,'../extension'),tags=new Map(),ids=new Map();
 for(const file of fs.readdirSync(dir).filter(f=>f.endsWith('.js')&&f!=='dark-pages.js')){
  const source=fs.readFileSync(path.join(dir,file),'utf8');
  for(const m of source.matchAll(/createElement\(\s*['"]([a-z][a-z0-9]*-[a-z0-9-]*)['"]\s*\)/g))tags.set(m[1],file);
  if(/attachShadow/.test(source))for(const m of source.matchAll(/\.id\s*=\s*['"]([^'"]+)['"]/g))ids.set(m[1],file);
 }
 assert.ok(tags.has('reserve-page-switch')&&ids.has('reserve-companion-host'),'the scan finds the hosts');
 for(const [tag,file] of tags)assert.ok(items.has(tag),`<${tag}> (${file}) is not left alone by dark-pages.css`);
 for(const [id,file] of ids)assert.ok(items.has('#'+id)||prefixes.some(p=>id.startsWith(p)),`#${id} (${file}) is not left alone by dark-pages.css`);
 // the hosts of pieces joined later (Multitask's desk and its split chip, the hand-in tag, the screen-sharing mark)
 for(const host of ['[id^="chd-"]','reserve-desk-split','reserve-handin-tool','[data-rd-demo-mark]'])assert.ok(items.has(host),host);
 // and every list of Canvas Harness's things names them alike (one list, written once): never painted over, never given a sheet
 const count=token=>css.split(token).length-1,n=count('reserve-beside,');
 assert.ok(n>20);
 for(const token of ['[id^="chd-"],','reserve-desk-split,','reserve-handin-tool,','[data-rd-demo-mark],'])assert.equal(count(token),n,token);
 // no chd- class prefix: the desk marks Canvas's own fixed bars with chd-desk-in-cell, and those are Canvas's to darken
 assert.doesNotMatch(css,/\[class[\^*]="\s?chd-"\]/);
 // The after-submit scene and its tray of tools stand in the page itself, with no shadow root: every class and id their
 // files give out (is-… are states on those same things) is left alone by prefix, so the tray keeps its paper and its
 // drawn tools on a dark assignment page. A name added there under a new prefix fails here until OWN lists it.
 for(const file of ['play-tools.js','submit-celebrate.js']){
  const source=read(file),classes=new Set(),named=new Set();
  for(const m of source.matchAll(/class(?:Name)?\s*=\s*\\?["'`]([^"'`<>]+)/g))for(const token of m[1].trim().split(/\s+/))if(/^[a-z]+-[\w-]+$/.test(token))classes.add(token.split('-')[0]);
  for(const m of source.matchAll(/classList\.(?:add|toggle)\(\s*["']([a-z]+)-/g))classes.add(m[1]);
  for(const m of source.matchAll(/\bid\s*=\s*\\?["'`]([a-z]+)-/g))named.add(m[1]);
  classes.delete('is');
  assert.ok(classes.size>0,file+': the scan finds its classes');
  for(const prefix of classes)assert.ok(items.has(`[class^="${prefix}-"]`)&&items.has(`[class*=" ${prefix}-"]`),`${file}: .${prefix}-… is not left alone by dark-pages.css`);
  for(const prefix of named)assert.ok(items.has(`[id^="${prefix}-"]`),`${file}: #${prefix}-… is not left alone by dark-pages.css`);
 }
 assert.ok(items.has('[id^="chb-"]')&&items.has('[class^="chb-"]')&&items.has('[class^="chs-"]'));
});

test('listed where the extension lists things: the feature, the resources, the Look panel, Home\'s studio and the settings handler',()=>{
 const F=require('../extension/features.js'),native=F.catalogue.find(f=>f.id==='native-appearance');
 assert.ok(native.files.js.includes('dark-pages.js')&&native.files.css.includes('dark-pages.css'));
 assert.ok(F.presets.full.includes('native-appearance')&&F.presets.lite.includes('native-appearance'),'shipped on, in Full and Lite');
 const js=F.resolve().js;assert.ok(js.indexOf('native-page.js')<js.indexOf('dark-pages.js')&&js.indexOf('dark-pages.js')<js.indexOf('content.js'));
 const manifest=JSON.parse(read('manifest.json'));
 assert.ok(manifest.web_accessible_resources[0].resources.includes('dark-pages.css'));
 // (at page start, by the manifest's page-start group, for the first frame; started and stopped with its feature by
 //  features.js early(), so off it paints nothing; the worker never puts it in a second time)
 const groups=manifest.content_scripts.filter(group=>(group.js||[]).includes('dark-pages.js'));
 assert.equal(groups.length,1);assert.equal(groups[0].run_at,'document_start');assert.equal(groups[0].all_frames,false);
 assert.ok(groups[0].js.indexOf('dark-pages.js')<groups[0].js.indexOf('feature-loader.js'));
 assert.ok(!manifest.content_scripts.some(group=>(group.css||[]).some(file=>file.startsWith('dark-pages'))),'its sheet is linked by dark-pages.js, only where a page is dark');
 assert.ok(F.staticJS.includes('dark-pages.js'));
 assert.ok(!JSON.stringify(manifest.permissions||[]).includes('dark'),'no new permission');
 assert.match(read('customize-ui.js'),/choices\(\s*'darkPages',\s*'Canvas’s pages',\s*\[\['light','Canvas’s own','',root\.ReserveDarkPages\.art\('light'\),false\],\['dark','Dark','',root\.ReserveDarkPages\.art\('dark'\),false\]\],\s*\{value:root\.ReserveDarkPages\.value\(\),cols:2,field:'dark-pages'\}\)/);
 assert.match(read('dashboard.js'),/if\(field==='dark-pages'\)\{\s*darkShown=[^;]+;\s*root\.ReserveDarkPages\?\.set\?\.\(event\.target\.value\)/);
 // an open panel follows a choice made elsewhere (the popup), and stops listening when Home goes
 assert.match(read('dashboard.js'),/const darkOff=root\.ReserveDarkPages\?\.subscribe\?\.\(value=>\{if\(value===darkShown\)return;darkShown=value;if\(customizeOpen&&!destroyed\)sourceChange\(\);\}\);/);
 assert.match(read('dashboard.js'),/removeListener\?\.\(navChanged\);\s*darkOff\?\.\(\);/);
 const bench=read('studio-bench.js');
 assert.match(bench,/\{t:'cells',title:'Canvas’s pages',key:'darkPages',cells:\[\['light','Canvas’s own',PIC\['pages-light'\]\],\['dark','Dark',PIC\['pages-dark'\]\]\]\}/);
 assert.match(bench,/setting:\{\s*theme:ANY,\s*darkPages:CANVAS,/);
});

// ---------------------------------------------------------------- the first frame, from the page-start group
// The manifest's page-start groups as Edge runs them (their own files, in their order), before the worker has answered
// anything and before the saved choice is read: what a page has when Canvas's first frame is drawn.
function pageStart(route,{features={preset:'full'},dark='dark',offHint=false,pageOff=false}={}){
 const classes=new Set(),appended=[],values=new Map([['reserve:features-hint',JSON.stringify(features)],...(dark?[['reserve:dark-pages',dark]]:[]),...(offHint?[['reserve:off','1']]:[]),...(pageOff?[['reserve:page-off',JSON.stringify({[pageOff]:1})]]:[])]);
 const html={classList:{add:c=>classes.add(c),remove:c=>classes.delete(c),contains:c=>classes.has(c)},dataset:{},style:{setProperty(){},removeProperty(){}}};
 const document={documentElement:html,head:{append:el=>appended.push(el)},body:null,readyState:'loading',getElementById:()=>null,querySelector:()=>null,querySelectorAll:()=>[],
  createElement:tag=>{const attrs={};return {tag,dataset:{},setAttribute:(k,v)=>{attrs[k]=v;},getAttribute:k=>attrs[k]??null,remove(){}};},addEventListener(){},removeEventListener(){},dispatchEvent:()=>true};
 const never=new Promise(()=>{}),asked=[];
 const env=vm.createContext({TextEncoder,TextDecoder,structuredClone,URL,Event,console,location:new URL(route,'https://school.instructure.com'),document,
  localStorage:{getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,String(v)),removeItem:k=>values.delete(k)},
  sessionStorage:{getItem:()=>null,setItem(){},removeItem(){}},addEventListener(){},removeEventListener(){},setTimeout:()=>0,clearTimeout(){},
  MutationObserver:class{observe(){}disconnect(){}},
  chrome:{runtime:{id:'test',getURL:file=>'chrome-extension://test/'+file,sendMessage:message=>{asked.push(message);return never;}},
   storage:{local:{get:()=>never,set:()=>never},onChanged:{addListener(){},removeListener(){}}}}});
 env.window=env;env.top=env;env.self=env;
 const manifest=JSON.parse(read('manifest.json')),first=manifest.content_scripts.filter(group=>group.run_at==='document_start');
 // (site.js, features.js and dark-pages.js are the files of those groups this needs; the others draw or wait for the worker)
 const files=[...new Set(first.flatMap(group=>group.js))].filter(file=>['site.js','features.js','dark-pages.js'].includes(file));
 assert.deepEqual(files,['site.js','features.js','dark-pages.js'],'in this order in the page-start groups');
 for(const file of files)vm.runInContext(read(file),env,{filename:file});
 return {env,classes,link:appended.find(el=>el.tag==='link'&&/dark-pages\.css$/.test(el.href||'')),asked};
}
test('Dark from the first frame: the page-start group darkens a reading page before the worker or the saved choice answers',()=>{
 const F=require('../extension/features.js');
 for(const route of ['/courses/7/assignments/12','/courses/7/discussion_topics/9','/courses/7/pages/week-one']){
  for(const features of [{preset:'full'},{preset:'lite'},{preset:'custom',custom:['native-appearance']}]){
   const p=pageStart(route,{features});
   assert.ok(p.classes.has('ch-dark-pages'),route+' '+JSON.stringify(features)+': the dark class at once');
   assert.ok(p.link,route+': the dark sheet linked at once');assert.equal(p.link.getAttribute('blocking'),'render','the first frame waits for it');
   assert.deepEqual(p.asked,[],'nothing asked of the worker for it');
  }
  // not chosen, Native page appearance off, Canvas Harness off on Canvas: Canvas's own look, nothing linked
  for(const [why,opts] of [['light',{dark:null}],['the feature off',{features:{preset:'custom',custom:['dashboard']}}],['On Canvas off',{offHint:true}]]){
   const p=pageStart(route,opts);assert.equal(p.classes.has('ch-dark-pages'),false,route+' '+why);assert.equal(p.link,undefined,route+' '+why);
  }
 }
 // an assignment's pages switched off (the page switch): Canvas's own look there, and Dark on the next assignment
 {const p=pageStart('/courses/7/assignments/12',{pageOff:'7/12'});assert.equal(p.classes.has('ch-dark-pages'),false);assert.equal(p.link,undefined);}
 {const p=pageStart('/courses/7/assignments/13',{pageOff:'7/12'});assert.ok(p.classes.has('ch-dark-pages'));}
 // never a quiz, an editor or a tool
 for(const route of ['/courses/7/quizzes/2/take','/courses/7/pages/week-one/edit','/courses/7/external_tools/4']){
  const p=pageStart(route);assert.equal(p.classes.has('ch-dark-pages'),false,route);assert.equal(p.link,undefined,route);
 }
 // the page-start groups hold no file of AI help (nor of anything that needs it), and the worker's list leaves this one out
 const locked=new Set(['ai']);for(let size=0;size!==locked.size;){size=locked.size;for(const f of F.catalogue)if(f.needs.some(id=>locked.has(id)))locked.add(f.id);}
 const aiFiles=new Set(F.catalogue.filter(f=>locked.has(f.id)).flatMap(f=>[...f.files.js,...f.files.css]));
 const manifest=JSON.parse(read('manifest.json'));
 for(const file of manifest.content_scripts.flatMap(group=>[...(group.js||[]),...(group.css||[])]))assert.equal(aiFiles.has(file),false,file);
 const worker=read('background.js');assert.match(worker,/\.filter\(file=>!ReserveFeatures\.staticJS\.includes\(file\)\)/);
 assert.ok(F.staticJS.includes('dark-pages.js'));
});
