'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=file=>fs.readFileSync(path.join(__dirname,'../extension',file),'utf8');
const manifest=JSON.parse(read('manifest.json'));
const protectedRoutes=[
 '/courses/7/assignments/12','/courses/7/assignments/12/',
 '/courses/7/assignments/12?module_item_id=25','/courses/7/assignments/12/?module_item_id=25#assignment_show',
 '/courses/7/assignments/12?reserve=open&appearance=true',
 '/courses/7/assignments/12#submit_assignment',
 '/courses/7/assignments/12/submissions','/courses/7/assignments/12/submissions/',
 '/courses/7/assignments/12/submissions/42','/courses/7/assignments/12/submissions/42/',
 '/courses/7/assignments/12/submissions/42?preview=1#feedback',
 '/courses/7/assignments/12/submissions/42/feedback',
 '/courses/7/assignments/12/submissions/new','/courses/7/assignments/12/submissions/new?module_item_id=25',
 '/courses/7/assignments/12/submit','/courses/7/assignments/12/upload',
 '/courses/%37/assignments/%31%32/submissions/new'
];
const ordinaryRoutes=[
 '/','/dashboard','/dashboard/','/courses/7','/courses/7/',
 '/courses/7/modules','/courses/7/modules/items/25','/courses/7/pages','/courses/7/pages/intro',
 '/courses/7/files','/courses/7/files/12','/courses/7/assignments','/courses/7/assignments/',
 '/courses/7/assignments/syllabus','/courses/7/grades','/courses/7/assignments/12-other',
 '/courses/7/pages/assignments/12','/courses/7/modules?next=/courses/7/assignments/12',
 '/courses/7/files/12#submission','/dashboard?module_item_id=25'
];
// (off: Canvas Harness switched off on this assignment's pages, as the page switch leaves it)
// (4.2, Multitask: multitask.js reads its saved place, reserve:beside, and waits for the page to draw its two chips; with
// nothing open there it does nothing else; switched off on the page it does not even that)
// (Canvas's pages in the dark: dark-pages.js reads its first-frame hint, reserve:dark-pages; until the student chose Dark it does nothing else)
const SITE_KEYS=['reserve:features-hint','reserve:off','reserve:page-off','reserve:beside','reserve:dark-pages'],FEATURE_READ=JSON.stringify(['reserve:features','reserve:dev30','reserve:features:registered','reserve:enabled']);
function context(route,{off=false}={}){
 const attempts=[],allowedClicks=[],switchWaits=[],besideWaits=[],handinWaits=[],forbidden=label=>(...args)=>{attempts.push([label,...args]);throw Error('Unexpected page effect: '+label);};
 const site=new Map(off?[['reserve:page-off',JSON.stringify({[decodeURIComponent(new URL(route,'https://school.instructure.com').pathname).match(/\d+/g).slice(0,2).join('/')]:1})]]:[]);
 let executing='';
 const document=new Proxy({}, {get:(_target,key)=>{
  // (Tool hand-ins is meant for an assignment's own page: it waits for the page, once, before it reads anything)
  if(key==='readyState'&&executing==='handin-tool.js')return 'loading';
  if(key==='addEventListener'&&executing==='handin-tool.js')return (type,handler,options)=>{
   assert.equal(type,'DOMContentLoaded');assert.equal(typeof handler,'function');assert.equal(options?.once,true);handinWaits.push(handler);
  };
  if(key==='addEventListener'&&executing==='pdf-host.js')return (type,handler,capture)=>{
   assert.equal(type,'click');assert.equal(typeof handler,'function');assert.equal(capture,true);
   assert.equal(allowedClicks.length,0,'Only one delegated PDF click handler may exist at rest');allowedClicks.push(handler);
  };
  return forbidden('document.'+String(key))();
 }});
 const env=vm.createContext({URL,URLSearchParams,Intl,Date,TextEncoder,TextDecoder,Uint8Array,structuredClone,AbortController,AbortSignal,
  location:new URL(route,'https://school.instructure.com'),document,navigator:{platform:'Win32'},
  addEventListener:forbidden('window.addEventListener'),removeEventListener:forbidden('window.removeEventListener'),
  setTimeout:forbidden('setTimeout'),setInterval:forbidden('setInterval'),clearTimeout:forbidden('clearTimeout'),clearInterval:forbidden('clearInterval'),
  matchMedia:forbidden('matchMedia'),fetch:forbidden('fetch'),open:forbidden('open'),
  MutationObserver:forbidden('MutationObserver'),ResizeObserver:forbidden('ResizeObserver'),
  sessionStorage:{getItem:forbidden('sessionStorage.getItem')},
  chrome:{runtime:{getURL:forbidden('runtime.getURL'),onMessage:{addListener:forbidden('runtime.addListener')}},storage:{local:{get:forbidden('storage.get'),set:forbidden('storage.set')},onChanged:{addListener:forbidden('storage.addListener')}}}});
 vm.runInContext('window=globalThis; top=globalThis;',env);
 vm.runInContext(read('site.js'),env,{filename:'site.js'});
 return {env,site,attempts,allowedClicks,switchWaits,besideWaits,handinWaits,run:file=>{executing=file;try{return vm.runInContext(read(file),env,{filename:file});}finally{executing='';}}};
}

test('vanillaPage recognizes assignment, feedback and submit/upload URLs independently of query/hash and host',()=>{
 for(const route of protectedRoutes){
  const h=context(route),S=h.env.ReserveSite;
  for(const value of [route,new URL(route,'https://canvas.school.edu'),{pathname:new URL(route,'https://school.instructure.com').pathname}])assert.equal(S.vanillaPage(value),true,route);
  assert.equal(S.vanillaPage(),true,route);
  assert.deepEqual(h.attempts,[]);
 }
 for(const route of ordinaryRoutes){const h=context(route);assert.equal(h.env.ReserveSite.vanillaPage(route),false,route);assert.equal(h.env.ReserveSite.vanillaPage(),false,route);}
 const {env}=context('/');for(const value of [null,undefined,{},'https://[bad','/courses/%XX/assignments/12'])assert.equal(env.ReserveSite.vanillaPage(value),false);
});

test('workspace scripts stay dormant on vanilla pages; menu, PDF and submission watcher have separate guards',()=>{
 const scripts=[...new Set(manifest.content_scripts.flatMap(entry=>entry.js||[]).concat(require('../extension/features.js').resolve().js))].filter(file=>!['features.js','feature-loader.js','canvas-nav.js','submit-celebrate.js','page-switch.js','multitask.js'].includes(file));/* (page-switch.js and multitask.js are meant for these pages: tests/page-switch.test.cjs, tests/multitask.test.cjs) */
 for(const route of protectedRoutes){
  const h=context(route);
  for(const file of scripts)assert.doesNotThrow(()=>h.run(file),route+' '+file);
  assert.deepEqual(h.attempts,[],route);assert.equal(h.allowedClicks.length,1,'One dormant PDF capture click listener');
  const own=/^\/courses\/\d+\/assignments\/\d+\/?$/.test(decodeURIComponent(h.env.location.pathname));
  assert.equal(h.handinWaits.length,own?1:0,'Tool hand-ins waits once, on the assignment\'s own page');
  assert.equal(h.env.ReserveContentStarted,undefined);assert.equal(h.env.ReserveStartup,undefined);
 }
});


test('native appearance/tools, toolbox, resize, settings, widgets and pony cannot mount directly on vanilla pages',()=>{
 for(const route of protectedRoutes){
  const h=context(route);
  for(const file of ['native-appearance.js','native-page.js','native-tools.js','toolbox.js','toolbox-resize.js','settings-dock.js','widgets.js','pets.js'])h.run(file);
  const E=h.env;
  // Empty options deliberately expose any access to a DOM container, API,
  // preferences, media or store before the shared route guard.
  for(const [feature,create] of [
   ['native appearance',()=>E.ReserveNativePage.create()],['native tools',()=>E.ReserveNativeTools.create()],
   ['page-wide tool layout',()=>E.ReserveNativeTools.pageDock({})],['toolbox',()=>E.ReserveToolbox.create({})],
   ['toolbox resizing',()=>E.ReserveToolboxResize.create({})],['settings',()=>E.ReserveSettingsDock.createDock({})],
   ['widgets',()=>E.ReserveWidgets.create({})],['pony',()=>E.ReservePets.create({})]
  ])assert.equal(create(),null,feature+' '+route);
  assert.deepEqual(h.attempts,[],route);
 }
});

test('the drawn menu remains an independent global chrome entry point',async()=>{
 const h=context(protectedRoutes[0]),reads=[];
 h.env.chrome.storage.local.get=keys=>{reads.push(keys);return Promise.resolve({'reserve:enabled':false});};
 // The menu intentionally reads the root to prepare its controller, while all
 // page features above are prevented from even reaching the DOM.
 h.env.document={documentElement:{}};
 h.run('canvas-nav.js');
 await Promise.resolve();await Promise.resolve();
 assert.ok(h.env.ReserveCanvasNav);assert.equal(reads.length,1);assert.deepEqual(h.attempts,[]);
});
