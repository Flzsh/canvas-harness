'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm');
const {createDOM,read}=require('./scene-dom-fixture.cjs');
const plain=value=>JSON.parse(JSON.stringify(value));
function fixture({motion='gentle',reduced=false,hidden=false}={}){
 const document=createDOM('<html><body><div id="host"><div id="shadow"><main class="rd"><div class="rd-rail-course"><span class="rd-rail-art"><svg></svg></span><i class="rd-frame"></i></div></main></div></div></body></html>');
 const host=document.getElementById('host'),shadow=document.getElementById('shadow'),rd=shadow.querySelector('.rd');shadow.host=host;
 const frames=new Map(),timers=new Map(),observers=[],intersections=[],windowEvents=new Map(),listeners=new Set(),messages=[];let sequence=0,plays=0,pauses=0,now=0,draws=0;
 const decorate=el=>{el.ownerDocument=document;el.getBoundingClientRect=()=>({left:0,top:0,width:1000,height:300,right:1000,bottom:300});
  el.style.getPropertyValue=key=>el.style[key]||'';el.style.getPropertyPriority=()=>'';
  el.prepend=node=>{node.remove();node.parentNode=el;el.childNodes.unshift(node);};
  if(el.tagName==='VIDEO'){el.play=()=>{plays++;return Promise.resolve();};el.pause=()=>pauses++;el.load=()=>{};}
  if(el.tagName==='CANVAS')el.getContext=()=>new Proxy({},{get:(target,key)=>key in target?target[key]:key==='createRadialGradient'||key==='createLinearGradient'?()=>({addColorStop(){}}):()=>{draws++;},set:(target,key,value)=>{target[key]=value;return true;}});return el;};
 const create=document.createElement;document.createElement=tag=>decorate(create(tag));for(const el of document.querySelectorAll('*'))decorate(el);
 const wrap=el=>{const add=el.addEventListener.bind(el),remove=el.removeEventListener.bind(el);el.addEventListener=(type,fn,...rest)=>{listeners.add(fn);add(type,fn,...rest);};el.removeEventListener=(type,fn,...rest)=>{listeners.delete(fn);remove(type,fn,...rest);};};
 wrap(document);wrap(document.documentElement);wrap(rd);host.hidden=hidden;rd.dataset.motionStyle=motion;document.visibilityState='visible';
 const mediaListeners=new Set(),media={matches:reduced,addEventListener:(type,fn)=>{listeners.add(fn);mediaListeners.add(fn);},removeEventListener:(type,fn)=>{listeners.delete(fn);mediaListeners.delete(fn);}};
 class Observer{constructor(fn){this.fn=fn;this.targets=[];observers.push(this);}observe(el,opts){this.targets.push({el,opts});}disconnect(){this.disconnected=true;}}
 const env=vm.createContext({document,URL,console,innerWidth:1200,innerHeight:800,devicePixelRatio:1,performance:{now:()=>now},chrome:{runtime:{getURL:file=>'chrome-extension://scene-test/'+file}},matchMedia:()=>media,
  MutationObserver:Observer,IntersectionObserver:class extends Observer{constructor(fn){super(fn);intersections.push(this);}},getComputedStyle:el=>({display:el.hidden?'none':'block',visibility:el.style.visibility||'visible'}),
  requestAnimationFrame:fn=>{const id=++sequence;frames.set(id,fn);return id;},cancelAnimationFrame:id=>frames.delete(id),
  setTimeout:fn=>{const id=++sequence;timers.set(id,fn);return id;},clearTimeout:id=>timers.delete(id),
  addEventListener:(type,fn)=>{listeners.add(fn);windowEvents.set(type,fn);},removeEventListener:(type,fn)=>{listeners.delete(fn);windowEvents.delete(type);}});
 vm.runInContext(read('scene-themes.js'),env,{filename:'scene-themes.js'});
 const flush=map=>{const entries=[...map];map.clear();if(map===frames)now+=1000/60;for(const [,fn]of entries)fn(now);};
 return {document,host,shadow,rd,env,api:env.ReserveSceneThemes,frames,timers,observers,intersections,media,messages,listeners,
  apply:id=>env.ReserveSceneThemes.apply(shadow,rd,id,{motionStyle:rd.dataset.motionStyle}),
  pointer:(x,y)=>windowEvents.get('pointermove')?.({clientX:x,clientY:y}),leave:()=>document.documentElement.dispatchEvent({type:'pointerleave'}),
  raf:()=>flush(frames),settle:()=>flush(timers),mutate:()=>{for(const o of observers)if(!o.disconnected)o.fn([]);},
  setReduced:value=>{media.matches=value;for(const fn of mediaListeners)fn({matches:value});},
  visibility:value=>{document.visibilityState=value;document.dispatchEvent({type:'visibilitychange'});},get draws(){return draws;},get plays(){return plays;},get pauses(){return pauses;}};
}
test('None and a disabled Scene feature create no scene assets or observers',()=>{
 const h=fixture(),before=h.shadow.innerHTML;h.apply('');assert.equal(h.shadow.innerHTML,before);assert.equal(h.observers.length,0);assert.equal(h.frames.size,0);assert.equal(h.timers.size,0);
 h.env.ReserveFeatures={enabled:()=>false};h.apply('sea');assert.equal(h.shadow.innerHTML,before);assert.equal(h.observers.length,0);
});
test('visible names are exact and the nine packaged styles and motifs are independent',()=>{
 const h=fixture();assert.deepEqual(plain(h.api.names),{starry:'Starry Night',sea:'Under the Sea',stars:'Starfield',blueprint:'Blueprint',maple:'Maple Wind',thanksgiving:'Thanksgiving',christmas:'Christmas',train:'Soul Passage',winter:'Maple Frost',newyear:'New Year'});
 for(const [id,motifs]of Object.entries({starry:['moon','star','swirl','cypress','cottage','sunflower'],sea:['turtle','fish','coral','jelly','shell','ray'],stars:['giant','binary','galaxy','redgiant','cluster','nebula'],blueprint:['gear','divider','pendulum','rocket','orbit','bulb'],maple:['maple','acorn','pumpkin','pinecone','oak','apple'],thanksgiving:['turkey','horn','pie','lantern','corn','squash'],christmas:['tree','gift','stocking','cane','flake','mug'],winter:['maple','acorn','pumpkin','pinecone','oak','apple'],newyear:['clock','firework','glass','tower','horn','bell']})){
  h.rd.innerHTML=Array.from({length:6},()=>'<span class="rd-rail-art"><svg></svg></span>').join('');h.apply(id);h.apply(id);
  assert.equal(h.shadow.querySelectorAll('link').length,1);assert.equal(h.shadow.querySelector('link').getAttribute('href'),'chrome-extension://scene-test/themes/'+id+'/theme.css');
  assert.equal(h.rd.firstChild.className,'tk-sky');assert.deepEqual(h.rd.querySelectorAll('.tk-icon').map(icon=>icon.dataset.motif),motifs);
  assert.equal(h.rd.querySelector('iframe'),null);assert.equal(h.rd.querySelectorAll('svg').length,6);
 }
 h.api.remove();assert.equal(h.listeners.size,0);assert.equal(h.frames.size,0);assert.ok(h.observers.every(o=>o.disconnected));
});
for(const id of ['starry','sea','blueprint','maple','thanksgiving','christmas','winter','newyear'])test(id+' video is local, muted and lazy; hidden and reduced motion show the poster',()=>{
 const h=fixture({hidden:true});h.apply(id);const video=h.rd.querySelector('video'),poster=h.rd.querySelector('.tk-poster');
 assert.equal(video.muted,true);assert.equal(video.loop,true);assert.equal(video.playsInline,true);assert.equal(video.getAttribute('src'),null);assert.equal(h.plays,0);assert.equal(poster.hidden,false);
 h.host.hidden=false;h.mutate();h.settle();assert.equal(video.getAttribute('src'),'chrome-extension://scene-test/themes/'+id+'/sky.mp4');assert.equal(h.plays,1);assert.equal(poster.hidden,true);
 h.visibility('hidden');assert.equal(video.autoplay,false);assert.equal(video.hidden,true);assert.equal(poster.hidden,false);assert.equal(h.rd.hasAttribute('data-scene-paused'),true);
 h.visibility('visible');assert.equal(h.plays,2);h.setReduced(true);assert.equal(video.hidden,true);assert.equal(poster.hidden,false);
 h.api.remove();assert.equal(h.frames.size,0);assert.equal(h.timers.size,0);assert.equal(h.listeners.size,0);assert.equal(h.rd.hasAttribute('data-scene-paused'),false);
});
for(const motion of ['still','off'])test(motion+' does not start scene media or pointer animation',()=>{
 const h=fixture({motion});for(const id of ['starry','sea','blueprint','stars']){h.apply(id);assert.equal(h.plays,0);assert.equal(h.rd.querySelector('.tk-poster').hidden,false);h.raf();h.pointer(100,50);assert.equal(h.frames.size,0);}h.api.remove();
});
test('Starfield uses a local canvas, coalesces pointer work and pauses both drawing chains',()=>{
 const h=fixture();h.apply('stars');assert.equal(h.rd.querySelector('iframe'),null);assert.ok(h.rd.querySelector('.tk-sky canvas'));assert.ok(h.rd.querySelector('.tk-starframes'));h.raf();assert.ok(h.draws>0);
 const count=h.frames.size;h.pointer(100,40);h.pointer(200,50);assert.equal(h.frames.size,count+1,'input shares one frame');h.raf();assert.ok(h.frames.size<=3,'one sky, one frame-ring and one input chain at most');
 h.visibility('hidden');assert.equal(h.frames.size,0);const draws=h.draws;h.pointer(250,50);h.raf();assert.equal(h.draws,draws);assert.equal(h.rd.querySelector('.tk-poster').hidden,false);
 h.visibility('visible');assert.ok(h.frames.size>0);h.setReduced(true);h.raf();assert.equal(h.frames.size,0);h.api.remove();assert.equal(h.listeners.size,0);
});
test('scene sky outside the viewport rests while frame rings remain available',()=>{
 const h=fixture();h.apply('stars');h.raf();h.intersections[0].fn([{target:h.rd.querySelector('.tk-sky'),isIntersecting:false}]);h.raf();assert.equal(h.frames.size,0);assert.equal(h.rd.querySelector('.tk-poster').hidden,false);
 h.pointer(150,80);h.raf();assert.ok(h.frames.size<=1);h.intersections[0].fn([{target:h.rd,isIntersecting:false}]);assert.equal(h.frames.size,0);h.api.remove();
});
test('a course keeps its picture when its card is moved, its rows wear the same one, and a carried copy is left alone',()=>{
 const card=id=>`<div class="rd-rail-course" data-arrange-course="${id}"><span class="rd-rail-art"><svg></svg></span></div>`;
 const row=id=>`<p class="row"><svg class="rd-mini" data-art-course="${id}"></svg></p>`;
 const h=fixture();h.rd.setAttribute('data-courses-known','7,8,9');h.apply('sea');
 const lay=(order,extra='')=>{h.rd.innerHTML=order.map(card).join('')+order.map(row).join('')+extra;
  for(const el of h.rd.querySelectorAll('svg'))el.before=node=>{node.remove();const up=el.parentNode;node.parentNode=up;up.childNodes.splice(up.childNodes.indexOf(el),0,node);};
  h.mutate();h.settle();};
 const worn=()=>Object.fromEntries(h.rd.querySelectorAll('[data-arrange-course]').filter(el=>!el.closest('.rd-lift-ghost')).map(el=>[el.getAttribute('data-arrange-course'),el.querySelector('.tk-icon')?.dataset.motif]));
 lay(['7','8','9']);const before=worn();assert.deepEqual(before,{7:'fish',8:'coral',9:'jelly'});
 assert.deepEqual(h.rd.querySelectorAll('.tk-mini').map(el=>el.dataset.motif),['fish','coral','jelly'],'the rows wear their course\'s picture');
 lay(['9','7','8'],'<div class="rd-lift-ghost">'+card('7')+row('7')+'</div>');
 assert.deepEqual(worn(),before,'the order of the cards does not deal the pictures again'); h.api.remove();h.apply('sea');lay(['9','7','8']);assert.deepEqual(worn(),before,'nor does opening the page again');
 lay(['9','7','8'],'<div class="rd-lift-ghost">'+card('7')+row('7')+'</div>');
 assert.equal(h.rd.querySelector('.rd-lift-ghost').querySelector('.tk-icon'),null,'the copy in the hand is given no second picture');
});
test('debounced rerenders restore sky and motifs without duplicates; None cancels pending work',()=>{
 const h=fixture();h.apply('sea');h.rd.innerHTML=Array.from({length:8},()=>'<span class="rd-rail-art"><svg></svg></span>').join('');h.mutate();h.mutate();assert.equal(h.timers.size,1);h.settle();
 assert.equal(h.rd.firstChild.className,'tk-sky');assert.deepEqual(h.rd.querySelectorAll('.tk-icon').map(icon=>icon.dataset.motif),['turtle','fish','coral','jelly','shell','ray','turtle','fish']);
 h.mutate();h.apply('');h.raf();h.settle();assert.equal(h.rd.querySelector('.tk-sky'),null);assert.equal(h.shadow.querySelector('link'),null);assert.equal(h.listeners.size,0);
});
test('motion and idle rest changes pause a live scene and resume with a fresh clock',()=>{
 const h=fixture();h.apply('stars');h.raf();h.rd.dataset.motionStyle='still';h.mutate();h.settle();h.raf();assert.equal(h.frames.size,0);
 h.rd.dataset.motionStyle='gentle';h.mutate();h.settle();assert.ok(h.frames.size>0);h.rd.setAttribute('data-art-rest','');h.mutate();h.settle();h.raf();assert.equal(h.frames.size,0);h.api.remove();
});
test('remove restores a previous theme and pause attribute; stale dashboards cannot remove the current scene',()=>{
 const h=fixture();h.rd.dataset.themeKit='previous';h.rd.setAttribute('data-scene-paused','');const before=h.shadow.innerHTML;h.apply('sea');h.api.remove({});h.api.apply(h.shadow,{},'');assert.equal(h.rd.dataset.themeKit,'sea');h.api.remove(h.rd);assert.equal(h.shadow.innerHTML,before);
});
test('Starfield pointer reach is 46 px in both skies and its optional document shares the local renderer',()=>{
 const source=read('scene-themes.js');assert.equal((source.match(/REACH\s*=\s*46\b/g)||[]).length,2);assert.equal((source.match(/REACH\s*=\s*20\b/g)||[]).length,0);assert.doesNotMatch(source,/sky\.html|sky\.js|data-ch-media/);
 // (4.2: only the band's own pages (Soul Passage's band and land, frameBand and framePage) are spoken to by message; Starfield never is)
 const framed=['function frameBand(','function framePage('].map(head=>{const at=source.indexOf(head);return source.slice(at,source.indexOf('\n }\n',at));});
 assert.equal(framed.every(Boolean),true);assert.doesNotMatch(framed.reduce((rest,body)=>rest.replace(body,''),source),/postMessage/);
 assert.match(read('themes/stars/sky.html'),/<title>Starfield<\/title>/);assert.match(read('themes/stars/sky.html'),/src="\.\.\/\.\.\/scene-themes\.js"/);
 assert.match(read('themes/stars/sky.js'),/ReserveSceneThemes\?\.createStarSky/);assert.doesNotMatch(read('themes/stars/sky.js'),/fetch\(|https?:\/\//);
});
test('the idle rest pauses a scene through its own data-kit-rest, so the rest never restyles a dashboard without a scene',()=>{
 // A whole-subtree rule keyed on data-art-rest gives that attribute a whole-subtree invalidation set: each rest start
 // or end restyled every element of the dashboard, with or without a scene.
 const fs=require('node:fs'),path=require('node:path'),dir=path.join(__dirname,'../extension');
 for(const file of fs.readdirSync(dir,{recursive:true}).filter(f=>String(f).endsWith('.css')))assert.doesNotMatch(read(String(file)),/\[data-art-rest\](\s+|\s*>\s*)\*/,file+' keys a whole-subtree rule on data-art-rest');
 assert.match(read('scene-themes.css'),/\.rd\[data-theme-kit\]\[data-kit-rest\] \*,\.rd\[data-theme-kit\]\[data-kit-rest\] \*::before,\.rd\[data-theme-kit\]\[data-kit-rest\] \*::after \{ animation-play-state:paused!important; \}/);
 const h=fixture(),before=h.shadow.innerHTML;h.apply('sea');assert.equal(h.rd.hasAttribute('data-kit-rest'),false);
 h.rd.setAttribute('data-art-rest','');h.mutate();assert.equal(h.rd.hasAttribute('data-kit-rest'),true,'the observer mirrors the rest at once, not after the 60 ms sync');
 h.settle();assert.equal(h.rd.hasAttribute('data-scene-paused'),true,'the scene rests too');
 h.rd.removeAttribute('data-art-rest');h.mutate();assert.equal(h.rd.hasAttribute('data-kit-rest'),false);
 h.rd.setAttribute('data-art-rest','');h.apply('stars');assert.equal(h.rd.hasAttribute('data-kit-rest'),true,'a scene applied while the page rests rests with it');
 h.api.remove();assert.equal(h.rd.hasAttribute('data-kit-rest'),false,'removing the scene takes its rest attribute away');
 h.rd.removeAttribute('data-art-rest');assert.equal(h.shadow.innerHTML,before);
 h.rd.setAttribute('data-art-rest','');h.mutate();assert.equal(h.rd.hasAttribute('data-kit-rest'),false,'without a scene nothing mirrors the rest');
});
test('the sky reaches just under the first widget (--tk-band, written on the sky alone) and is measured again on the next sync',()=>{
 const h=fixture(),main=h.document.createElement('div');main.className='rd-main';h.rd.append(main);let top=312;
 main.getBoundingClientRect=()=>({left:0,top,width:900,height:400,right:900,bottom:top+400});
 h.apply('maple');const sky=h.rd.querySelector('.tk-sky');
 assert.equal(sky.style.getPropertyValue('--tk-band'),'312px');assert.equal(h.rd.style.getPropertyValue('--tk-band'),'');
 top=700;h.mutate();h.settle();assert.equal(sky.style.getPropertyValue('--tk-band'),'560px','clamped to the tallest band');
 h.api.remove();
});
test('Starfield keeps one scale both ways: its canvas takes the shape of the sky box, at most 440 rows tall',()=>{
 const h=fixture(),cv=h.document.createElement('canvas');let box={width:2000,height:358};
 cv.getBoundingClientRect=()=>({left:0,top:0,right:box.width,bottom:box.height,...box});
 const sky=h.api.createStarSky(cv,h.document,h.env);assert.ok(sky);assert.deepEqual([cv.width,cv.height],[2000,358]);
 box={width:3000,height:600};sky.pause(false);sky.resize();assert.deepEqual([cv.width,cv.height],[2200,440]);
 sky.destroy();
});
test('the warning strip stands over a scene as the page under it does, so a save that failed can be read',()=>{
 const own=(css,name)=>[...css.replace(/\/\*[\s\S]*?\*\//g,'').matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(m=>m[1].split(',').some(s=>s.trim()===`.rd[data-theme-kit] > ${name}`)).map(m=>m[2].replace(/\s/g,'')).join(';');
 const layer=body=>/position:relative/.test(body)?Number(/z-index:(\d+)/.exec(body)?.[1]):NaN,strip=layer(own(read('scene-themes.css'),'.rd-warning'));
 for(const kit of ['train','starry','maple','sea'])assert.ok(strip>=layer(own(read(`themes/${kit}/theme.css`),'.rd-shell')),kit);
 // (the soft tint it has without a scene is see-through in all of them)
 assert.match(own(read('scene-themes.css'),'.rd-warning'),/background:var\(--rd-surface\)/);assert.match(read('themes/train/theme.css'),/--rd-soft:rgba\([^)]*,\.\d+\)/);
});
