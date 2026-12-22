'use strict';
// The Firefox package (scripts/firefox-build.cjs, scripts/firefox-frames.cjs): what it changes, that it changes nothing else, and
// that a frame, a variable, a width or an import it does not know stops the build.
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const ROOT=path.join(__dirname,'..'),EXT=path.join(ROOT,'extension'),B=require('../scripts/firefox-build.cjs'),F=require('../scripts/firefox-frames.cjs');
const read=name=>fs.readFileSync(path.join(EXT,name),'utf8');
const chrome=()=>fs.readdirSync(EXT,{recursive:true}).filter(f=>fs.statSync(path.join(EXT,f)).isFile()).map(f=>[f.replaceAll('\\','/'),fs.readFileSync(path.join(EXT,f))]);
let made;const firefox=()=>made||=new Map(B.entries(chrome()));
const text=name=>firefox().get(name).toString('utf8'),code=value=>value.replace(/\/\*[\s\S]*?\*\//g,'').replace(/^\s*\/\/.*$/gm,'');

test('the Chrome package is the source’s own bytes: the Firefox build hands back new files and changes none',()=>{
 const list=chrome(),before=list.map(([name,body])=>[name,Buffer.from(body)]);B.entries(list);
 assert.equal(list.length,before.length);for(const [i,[name,body]]of list.entries()){assert.equal(name,before[i][0]);assert.ok(body.equals(before[i][1]),name);}
 // build.cjs makes the Chrome zip and its release record before it asks for the Firefox package, from its own list
 const build=fs.readFileSync(path.join(ROOT,'scripts/build.cjs'),'utf8'),at=s=>{const i=build.indexOf(s);assert.ok(i>0,s);return i;};
 assert.ok(at("packages:[zip(`Canvas-Harness-${manifest.version}.zip`,extensionEntries)]")<at("'release-manifest.json'")&&at("'release-manifest.json'")<at("./firefox-build.cjs"));
});

test('the manifest: an event page that lists background.js’s own imports, Firefox’s settings, and the rest as it is',()=>{
 const source=JSON.parse(read('manifest.json')),m=JSON.parse(text('manifest.json'));
 const bg=read('background.js'),calls=[];const E={addListener(){}},runtime={id:'x',getURL:f=>'chrome-extension://x/'+f,getManifest:()=>source,onConnect:E,onMessage:E,onInstalled:E,onStartup:E};
 vm.runInNewContext(bg,{importScripts:(...files)=>calls.push(files),console,URL,setTimeout,clearTimeout,crypto:require('node:crypto').webcrypto,chrome:{runtime,storage:{local:{get:async()=>({}),set:async()=>{}},onChanged:E},tabs:{onRemoved:E},permissions:{contains:async()=>true,onAdded:E,onRemoved:E}},ReserveFeatures:require('../extension/features.js'),ReserveSite:require('../extension/site.js')});
 assert.equal(calls.length,2,'background.js imports at its start and once later');
 assert.deepEqual(m.background,{scripts:[B.EVENT_PAGE,...calls[0],'background.js',...calls[1]]},'the lists as Chrome’s worker really asks for them');
 for(const file of m.background.scripts)assert.ok(firefox().has(file),file);
 assert.deepEqual(m.permissions,source.permissions.filter(p=>p!=='offscreen'));assert.equal(m.minimum_chrome_version,undefined);assert.equal(m.version_name,undefined);
 assert.deepEqual(m.host_permissions,source.host_permissions);assert.deepEqual(m.content_scripts,source.content_scripts);assert.deepEqual(m.content_security_policy,source.content_security_policy);assert.deepEqual(m.action,source.action);assert.deepEqual(m.icons,source.icons);
 assert.deepEqual(m.web_accessible_resources,source.web_accessible_resources.map(({use_dynamic_url,...rest})=>rest));
 assert.deepEqual(m.optional_host_permissions,['https://flzsh.github.io/*','https://*/*'],'AI help’s sites are not asked for');
 assert.deepEqual(m.browser_specific_settings,{gecko:{id:B.GECKO_ID,strict_min_version:B.MIN_VERSION,data_collection_permissions:{required:['none']}}});
 assert.match(B.GECKO_ID,/^[a-zA-Z0-9-._]*@[a-zA-Z0-9-._]+$/);assert.ok(parseInt(B.MIN_VERSION,10)>=153,'153: Split\'s panes reach their frames by document id; 151 is the first Firefox with style container queries, which the top bar needs');assert.ok(/@container [^{]*style\(/.test(read('refresh.css')));
 const known=new Set([...Object.keys(source).filter(k=>!['minimum_chrome_version','version_name'].includes(k)),'browser_specific_settings']);assert.deepEqual(new Set(Object.keys(m)),known);
});

test('an import the build does not understand stops it',()=>{
 const ok="importScripts('a.js','b.js',\n // a note (4.0)\n 'c.js');\nlater(()=>{\n importScripts('d.js');});";
 assert.deepEqual(B.backgroundScripts(ok),['a.js','b.js','c.js','background.js','d.js']);
 for(const bad of ["importScripts('a.js');","importScripts('a.js');importScripts('b.js');importScripts('c.js');","importScripts(name);importScripts('b.js');","importScripts('https://x/a.js');importScripts('b.js');"])assert.throws(()=>B.backgroundScripts(bad),undefined,bad);
 // files imported lazily elsewhere in the background stay refused there, as in Chrome's worker (event-page.js)
 const listed=JSON.parse(text('manifest.json')).background.scripts,lazy=[];
 for(const file of listed.filter(f=>f!=='background.js'&&f!==B.EVENT_PAGE))for(const [,name]of code(read(file)).matchAll(/importScripts\('([\w-]+\.js)'\)/g))lazy.push(file+' '+name);
 assert.deepEqual(lazy,['ai-web.js ai-providers.js','ai-web.js ai-inject.js','storage.js course-files.js']);
});

test('the event page’s first file: what is listed is loaded already, anything else is refused, and nothing happens in a worker',()=>{
 const run=extra=>{const C=vm.createContext({URL,chrome:{runtime:{getURL:f=>new URL(f,'moz-extension://x/').href,getManifest:()=>({background:{scripts:['moz-extension://x/event-page.js','moz-extension://x/site.js','background.js']}})}},...extra});vm.runInContext(firefox().get(B.EVENT_PAGE).toString('utf8'),C);return C;};
 const C=run();assert.equal(typeof C.importScripts,'function');C.importScripts('site.js','background.js');assert.throws(()=>C.importScripts('site.js','course-files.js'),/did not load course-files\.js/);
 const own=()=>{};assert.equal(run({importScripts:own}).importScripts,own);
 assert.ok(!fs.existsSync(path.join(EXT,B.EVENT_PAGE)),'Chrome’s package does not hold it');
});

test('the same files run as a background in Firefox: the media reader, the megapacks and the account writer know where they are',()=>{
 const seen=[],E=name=>({addListener:fn=>seen.push(name)}),m=JSON.parse(text('manifest.json'));
 const C=vm.createContext({URL,console,Blob,Uint8Array,ArrayBuffer,TextEncoder,TextDecoder,structuredClone,atob,btoa,setTimeout,clearTimeout,crypto:require('node:crypto').webcrypto,AbortController,AbortSignal,Headers,fetch:async()=>({ok:false}),navigator:{},caches:{},document:{body:{append(){}},createElement:()=>({})},location:{protocol:'moz-extension:',origin:'moz-extension://x',href:'moz-extension://x/_generated_background_page.html',pathname:'/_generated_background_page.html'},
  chrome:{runtime:{id:'x@y',getURL:f=>new URL(f,'moz-extension://x/').href,getManifest:()=>({...m,background:{scripts:m.background.scripts.map(f=>'moz-extension://x/'+f)}}),onConnect:E('connect'),onMessage:E('message'),onInstalled:E('installed'),onStartup:E('startup'),sendMessage:async()=>({})},
   storage:{local:{get:async()=>({}),set:async()=>{},remove:async()=>{}},session:{get:async()=>({}),set:async()=>{},remove:async()=>{}},onChanged:E('changed')},tabs:{onRemoved:E('removed'),onUpdated:E('updated')},permissions:{contains:async()=>true,onAdded:E('added'),onRemoved:E('revoked')},alarms:{onAlarm:E('alarm'),create:async()=>{},clear:async()=>{}},scripting:{getRegisteredContentScripts:async()=>[],registerContentScripts:async()=>{},unregisterContentScripts:async()=>{}}}});
 C.window=C.self=C;C.addEventListener=()=>{};
 for(const file of m.background.scripts)vm.runInContext(text(file),C,{filename:file});
 for(const name of ['ReserveFeatures','ReserveSite','ReserveStorage','ReservePacks','ReservePackMedia','ReserveMegapack','ReserveMarket'])assert.ok(C[name],name);
 assert.ok(seen.includes('alarm'),'a megapack download goes on from the alarm');assert.equal(C.ReserveFeatures.aiOffered,false);
});

test('AI help is not offered: no record is honoured, its add-on is refused, and Chrome’s source says the opposite',async()=>{
 const load=source=>{const module={exports:{}};vm.runInNewContext('(function(module){'+source+'})',{URL,console})(module);return module.exports;};
 const F0=load(read('features.js')),F1=load(text('features.js')),record={preset:'full',aiUnlock:{version:1,acceptedAt:'2026-11-09T12:00:00.000Z',notice:1}};
 assert.equal(F0.aiOffered,true);assert.equal(F0.aiNotOffered,'');assert.ok(F0.resolve(record).enabled.includes('ai'));assert.ok(F0.resolve(F0.unlockAI('full')).enabled.includes('ai'));
 assert.equal(F1.aiOffered,false);assert.match(F1.aiNotOffered,/not in Canvas Harness for Firefox yet/);
 for(const prefs of [record,'full','lite',{preset:'custom',custom:['ai','tools']},{...record,preset:'custom',custom:F1.catalogue.map(f=>f.id)}]){const r=F1.resolve(prefs);assert.ok(!r.enabled.includes('ai'));assert.equal(r.aiUnlocked,false);assert.ok(!r.js.some(f=>/^(?:agent-(?!clock|home)|study-(?!kind)|ai-(?:source|context))/.test(f)));assert.ok(!F1.listed(prefs).some(f=>f.id==='ai'));}
 assert.throws(()=>F1.unlockAI('full'),/not in Canvas Harness for Firefox/);
 assert.deepEqual([...F1.resolve('full').enabled].sort(),[...F0.resolve('full').enabled].sort(),'everything else is as it is');
 const {lockAudit}=require('../scripts/release-audit.cjs');assert.deepEqual(JSON.parse(lockAudit(F1,false)),[],'the release audit knows the difference');assert.ok(JSON.parse(lockAudit(F0,false)).length&&JSON.parse(lockAudit(F1,true)).length);
 assert.match(read('packs.js'),/if\(feature\.feature==='ai'&&F\.aiNotOffered\)fail\(F\.aiNotOffered\);/);
 const changed=read('features.js').split('\n').filter((line,i)=>line!==text('features.js').split('\n')[i]);assert.equal(changed.length,1);assert.ok(changed[0].includes(B.AI_LINE));
});

// every frame of the source, read the same way the converter reads it
const frames=()=>{const out=[];for(const [name,body]of chrome())if(name.endsWith('.css'))for(const d of F.declarations(body.toString('utf8')))if(d.name.startsWith('-webkit-mask-box-image'))out.push({name,...d});return out;};
test('no pen frame is left as Chrome draws it, and each one became exactly one mask',()=>{
 for(const [name,body]of firefox())if(/\.(?:css|m?js|html)$/.test(name)&&!name.startsWith('vendor/'))assert.doesNotMatch(code(body.toString('utf8')),/mask-?box-?image|mask-border/i,name);
 const source=frames();assert.ok(source.filter(d=>d.name==='-webkit-mask-box-image').length>=60,'the frames are found');
 let drawn=0,none=0;
 for(const name of new Set(source.map(d=>d.name&&d.name.startsWith('-')?d:d).map(d=>d.name)))assert.ok(['-webkit-mask-box-image','-webkit-mask-box-image-width','-webkit-mask-box-image-source'].includes(name),name);
 for(const file of new Set(chrome().map(([n])=>n).filter(n=>n.endsWith('.css')))){
  const before=F.declarations(read(file)).filter(d=>d.name==='-webkit-mask-box-image');if(!before.length)continue;
  const after=F.declarations(text(file)),shown=after.filter(d=>d.name==='mask'&&d.value.includes('0 0/100% 100% no-repeat border-box')),wanted=before.filter(d=>!/^none/.test(d.value));
  assert.equal(shown.length,wanted.length,file);drawn+=shown.length;
  assert.deepEqual(shown.map(d=>d.rule.prelude.replace(/\s+/g,' ')),wanted.map(d=>d.rule.prelude.replace(/\s+/g,' ')),file+': in the same rules, in the same order');
  for(const d of before.filter(d=>/^none/.test(d.value))){
   const rule=after.filter(x=>x.rule.prelude.replace(/\s+/g,' ')===d.rule.prelude.replace(/\s+/g,' ')&&x.name==='mask'&&/^none/.test(x.value));
   assert.ok(rule.length,file+': '+d.rule.prelude.slice(-80)+' keeps its "none"');assert.ok(!/important/.test(d.value)||rule.some(x=>/important/.test(x.value)),'and its !important');none++;
  }
 }
 assert.ok(drawn>=40&&none>=20);
});

test('every variable and every width is covered: each picture asked for is defined, with the cut and the width the source means',()=>{
 for(const [name,body]of firefox())if(name.endsWith('.css')){
  const css=body.toString('utf8');for(const d of F.declarations(css).filter(d=>d.name==='mask'&&d.value.includes('var(--')||d.name==='--ff-frame'))
   for(const [,v]of d.value.matchAll(/var\((--[\w-]+)\)/g))if(!/^--(?:glyph|ff-frame)$/.test(v)&&/-(?:cut|[\d-]+)$/.test(v)){assert.ok(F.declarations(css).some(x=>x.name===v&&/^url\("data:image\/svg\+xml,/.test(x.value)),name+' '+v);}
 }
 const widths=frames().filter(d=>/-(?:width|source)$/.test(d.name)),own=widths.filter(d=>frames().some(x=>x.name==='-webkit-mask-box-image'&&x.value&&x.from!==d.from&&x.rule.prelude===d.rule.prelude));
 assert.ok(widths.length>=12);assert.ok(own.length>=4);
 const held=[...firefox()].filter(([n])=>n.endsWith('.css')).flatMap(([n,b])=>F.declarations(b.toString('utf8')).filter(d=>d.name==='--ff-frame').map(d=>n+' '+d.rule.prelude.slice(-40)));
 assert.equal(held.length,10,'the chip’s four rules at both ends, the Modules page’s two: '+held.join(' | '));
 const refresh=text('refresh.css'),base=F.declarations(refresh).filter(d=>d.name==='mask'&&d.value.includes('var(--ff-frame,'));assert.equal(base.length,2);assert.ok(base[0].rule.prelude.includes('.rd-bit-chip::before')&&base[1].rule.prelude.includes('.rd-bit-chip::after'));
});

test('an unknown frame stops the build: a new width-only rule, another cut, a mask beside a frame, another picture',()=>{
 const frame='-webkit-mask-box-image:url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' width=\'90\' height=\'90\' viewBox=\'0 0 90 90\'%3E%3Cpath d=\'M5 5H85V85H5z\'/%3E%3C/svg%3E") 30 30 30 30 stretch';
 assert.match(F.css('a.css',`.x::after{${frame}}`),/mask: url\("data:image\/svg\+xml,[^"]*"\) 0 0\/100% 100% no-repeat border-box\}/);
 assert.match(F.css('a.css',`.x::after{${frame}!important}`),/border-box!important\}/);
 assert.match(F.css('a.css','.x::after{-webkit-mask-box-image:none!important}'),/mask: none !important\}/);
 assert.equal(F.css('a.css','.x{color:red}'),'.x{color:red}');
 for(const bad of ['.x::after{-webkit-mask-box-image-width:9px}','.x::after{-webkit-mask-box-image-source:none}',`.x::after{${frame};mask:linear-gradient(#000,#000)}`,'.x::after{-webkit-mask-box-image:url(frame.svg) 30 stretch}','.x::after{-webkit-mask-box-image:var(--pen) 30 stretch}',`.x::after{${frame.replace('stretch','round')}}`,`.x::after{${frame};-webkit-mask-box-image-width:2em}`,`.x::after{${frame};-webkit-mask-box-image-outset:2px}`])assert.throws(()=>F.css('a.css',bad),undefined,bad.slice(0,60));
 const two=frame.replace(/url\("[^"]*"\)/,'var(--p)');assert.throws(()=>F.css('a.css',`:root{--p:${/url\("[^"]*"\)/.exec(frame)[0]}}.x::after{${two}}.y::after{${two.replace('30 30 30 30','20')}}`),/cut in two ways/);
 assert.throws(()=>F.css('refresh.css',read('refresh.css').replace(/(\.rd-glance-chip\.rd-bit-chip::after \{[^}]*)-webkit-mask-box-image-width:[^;]*;/,'$1')),/rules, 3 expected/);
 assert.throws(()=>F.js('a.js',"const x='.a{-webkit-mask-box-image:'+OTHER+'}';"),/left as Chrome draws it/);
 const js=F.js('a.js',`const x='.a::after{${frame.replaceAll("'",'%27')}}';`);assert.doesNotMatch(js,/mask-box/);
});

test('the nine pieces: corners kept, sides and middle stretched, the half pixel under the joints, a tag’s halves drawn as one, and small boxes shared fairly',()=>{
 const svg="<svg xmlns='http://www.w3.org/2000/svg' width='90' height='90' viewBox='0 0 90 90'><path d='M5 5H85V85H5z'/></svg>",out=F.nine(svg,{slice:[30,20,30,25],width:[13,8,13,12]});
 const images=[...out.matchAll(/<image preserveAspectRatio='none' style='x:([^;]*);y:([^;]*);width:([^;]*);height:([^']*)' href="data:image\/svg\+xml,([^"]*)"\/>/g)];assert.equal(images.length,9);
 const L='min(12px,60vw,46.1538vh)',T='min(13px,65vw,50vh)',R='min(8px,40vw,30.7692vh)';
 assert.deepEqual(images[0].slice(1,5),['0px','0px',L,T]);assert.deepEqual(images[1].slice(1,5),[`calc(${L} - 0.5px)`,'0px',`calc(100vw - ${L} - ${R} + 1px)`,T]);assert.deepEqual(images[2].slice(1,4),[`calc(100vw - ${R})`,'0px',R]);
 assert.match(decodeURIComponent(images[4][5]),/viewBox='25 30 45 30'/);assert.match(decodeURIComponent(images[8][5]),/viewBox='70 60 20 30'/);
 // a tag: its two halves have nothing between them (a joint there shows as a light line across a box turned a degree)
 const tag=svg.replace("height='90'","height='22'").replace("0 0 90 90","0 0 90 22"),list=value=>[...value.matchAll(/style='x:([^;]*);y:([^;]*);width:([^;]*);height:([^']*)'/g)].map(m=>[m[2],m[4]]);
 assert.deepEqual(list(F.nine(tag,{slice:[11,8,11,12],width:[13,8,13,12]})),[['0px','100vh'],['0px','100vh'],['0px','100vh']]);assert.match(F.nine(tag,{slice:[11,8,11,12],width:[13,8,13,12]}),/ - 1px\)/);
 assert.equal(list(F.nine(tag,{slice:[11,8,11,12],width:[13,8,9,12]})).length,6,'two scales stay two pieces');
 assert.doesNotMatch(F.dataUrl(out).slice(5,-2),/["'<>#]/,'it can stand in any string');
 assert.throws(()=>F.nine(svg.replace("viewBox='0 0 90 90'","viewBox='0 0 60 60'"),{slice:[30,30,30,30]}),/differ/);assert.throws(()=>F.nine('<p/>',{slice:[1,1,1,1]}),/not an SVG/);
});

test('a few rules stand at the end of two stylesheets, in the Firefox package only',()=>{
 assert.deepEqual(Object.keys(B.EXTRA),['refresh.css','settings-dock.css']);
 const code=name=>B.EXTRA[name].replace(/\/\*[\s\S]*?\*\//g,'');
 for(const name of Object.keys(B.EXTRA)){
  const chrome=read(name),made=B.convert(name,Buffer.from(chrome)).toString();assert.ok(made.endsWith(B.EXTRA[name]));assert.ok(!chrome.includes(B.EXTRA[name].trim()));
  assert.equal(made.slice(0,-B.EXTRA[name].length),B.medium(B.parts(name,F.css(name,chrome))));
  assert.equal(code(name).split('{').length,code(name).split('}').length);
 }
 // Firefox's scrollbars keep no room of their own: the column and a room in it keep it; a block's child is not shrunk by justify-self
 for(const place of ['.rd-shell > .rd-workspace','.rd-roomhost > .rd-roomlayer'])assert.match(code('refresh.css'),new RegExp(place.replaceAll('.','\\.')+'[^}]*padding-right: 10px'));
 // a scene's own sides are 26px !important, the same in every one: the room comes on top of them
 for(const scene of fs.readdirSync(path.join(EXT,'themes')).filter(id=>fs.existsSync(path.join(EXT,'themes',id,'theme.css'))))assert.ok(read('themes/'+scene+'/theme.css').includes('.rd[data-theme-kit] .rd-workspace{padding-inline:26px!important;'),scene);
 assert.ok(code('refresh.css').includes('padding-right: 36px !important'));
 assert.match(code('settings-dock.css'),/\.ch-make-add \{ width: fit-content; \}/);assert.match(read('settings-dock.css'),/\.ch-make-add\{justify-self:start;/);
 assert.equal(B.convert('widgets.css',Buffer.from(read('widgets.css'))).toString(),B.medium(F.css('widgets.css',read('widgets.css'))));
});

test('weight 500 of the page’s own font is 501, which Segoe UI has a face for; headings and reading fonts keep theirs',()=>{
 const m=B.medium;
 assert.equal(m('.a{font:500 13px/1 var(--rd-ui-font)}.b{font-weight:500}.c{font:500 13px var(--rd-display,Georgia)}.d{font-weight:500;font-family:var(--rd-display)}'),
  '.a{font:501 13px/1 var(--rd-ui-font)}.b{font-weight:501}.c{font:500 13px var(--rd-display,Georgia)}.d{font-weight:500;font-family:var(--rd-display)}');
 assert.equal(m('.a{font-weight:500!important}'),'.a{font-weight:501!important}');
 for(const same of ['@font-face{font-family:"X";font-weight:500}','.a{font-weight:550}','.a{width:500px}','.a{font:600 500px Arial}'])assert.equal(m(same),same);
 for(const [name,rule]of [['widgets.css',/\.rd-plan-title \{[^}]*font:501 /],['settings-dock.css',/\.cz-tab\{[^}]*font-weight:501/]])assert.match(B.convert(name,Buffer.from(read(name))).toString(),rule);
});

test('every slider has its Firefox parts, and no rule names what Firefox does not know',()=>{
 for(const name of fs.readdirSync(EXT).filter(n=>n.endsWith('.css'))){
  const made=B.convert(name,Buffer.from(read(name))).toString(),list=[...new Set(F.declarations(made).map(d=>d.rule))].flatMap(rule=>F.split(rule.prelude,',').map(s=>s.replace(/\s+/g,' ').trim())),all=new Set(list);
  for(const s of list){
   if(s.endsWith('::-webkit-slider-thumb'))assert.ok(all.has(s.replace('::-webkit-slider-thumb','::-moz-range-thumb')),name+': '+s);
   else if(s.endsWith('::-webkit-slider-runnable-track'))assert.ok(all.has(s.replace('::-webkit-slider-runnable-track','::-moz-range-track')),name+': '+s);
   else if(s.endsWith('::-webkit-progress-value'))assert.ok(all.has(s.replace('::-webkit-progress-value','::-moz-progress-bar')),name+': '+s);
   assert.ok(!s.includes(':host-context('),name+': '+s);
  }
 }
 assert.equal(B.parts('a.css','.a::-webkit-slider-thumb{-webkit-appearance:none;width:9px;margin-top:-2px}.b{color:red}'),'.a::-webkit-slider-thumb{-webkit-appearance:none;width:9px;margin-top:-2px}\n.a::-moz-range-thumb{box-sizing:border-box;width:9px}.b{color:red}');
 const both='.a::-webkit-slider-thumb{width:9px}.a::-moz-range-thumb{width:9px}';assert.equal(B.parts('a.css',both),both);
 assert.equal(B.parts('a.css','.x{top:0}.a .b,:host-context([data-x]) .b{color:red}'),'.x{top:0}.a .b{color:red}');
 assert.throws(()=>B.parts('a.css',':host-context([data-x]) .b{color:red}'),/alone/);assert.throws(()=>B.parts('a.css','.a::-webkit-slider-thumb,.a::-webkit-slider-runnable-track{color:red}'),/unknown part/);
 for(const name of ['customize.css','popup.css','settings-dock.css','pet.css'])assert.notEqual(B.parts(name,read(name)),read(name),name);
});

test('scripts stay scripts: the converted files parse, and only their frames differ',()=>{
 for(const name of ['content.js','multitask.js','page-switch.js']){
  new vm.Script(text(name),{filename:name});const strip=s=>s.replace(/url\(\\?"data:image\/svg\+xml[^"]*"\)/g,'URL').replace(/;mask-border:URL[^}']*/g,'').replace(/-webkit-mask-box-image:/g,'mask:').replace(/URL (?:0 0\/100% 100% no-repeat border-box|30(?: 30 30 30)? stretch)/g,'URL');
  assert.equal(strip(text(name)),strip(read(name)),name);
 }
 // and every other file is the source's own bytes
 const other=new Set(['manifest.json','features.js','content.js','multitask.js','page-switch.js',B.EVENT_PAGE]);let css=0;
 for(const [name,body]of chrome()){
  if(/\.css$/.test(name)&&!name.startsWith('vendor/')){css++;const own=body.toString('utf8');assert.equal(firefox().get(name).toString('utf8'),B.medium(B.parts(name,F.css(name,own)))+(B.EXTRA[name]||''),name);}
  else if(!other.has(name)&&!/mask-box-image|mask-border/.test(/\.js$/.test(name)?body.toString('utf8'):''))assert.ok(firefox().get(name).equals(body),name);
 }
 assert.ok(css>30);
});
