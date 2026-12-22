'use strict';
// 1. The chosen row's arrow belongs to its due time: as a piece of its own it could stand alone on a second line (Firefox,
//    1366 px, Soul Passage). Inside the <time>, which never wraps.
// 2. Open beside's small lines are in the page's own font (a button's default is Arial).
// 3. Make it yours > Courses with a kit there: it asked for a picture by a function this build did not have, and threw.
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const ext=name=>fs.readFileSync(path.join(__dirname,'../extension',name),'utf8');
test('the chosen row\'s arrow is inside its due time, which never wraps',()=>{
 const view=ext('dashboard-view.js'),css=ext('refresh.css');
 assert.match(view,/<span class="rd-pick-mark" aria-hidden="true">›<\/span><\/time>/);
 assert.doesNotMatch(view,/<\/time><span class="rd-pick-mark"/);
 assert.match(css,/\.rd \.rd-assignment-top > \.rd-due \{[^}]*white-space: ?nowrap/);
 assert.match(css,/\.rd \.rd-pick-mark \{ display: none; margin-left: 6px;/);
});
test('Open beside\'s small lines name the page\'s font',()=>{
 assert.match(ext('multitask.js'),/\.row small\{color:#5E5D59;font:12px\/1\.35 '\+UI\+'\}/);
});
test('every function asked of Make your own is one it has, and a kit has its pictures',()=>{
 const before=globalThis.ReserveCustomArt;globalThis.ReserveCustomArt={render:(asset,o)=>`<img data-kind="${o.kind}">`};
 try{
  const Make=require('../extension/make-your-own.js');delete globalThis.ReserveMakeYourOwn;
  for(const file of fs.readdirSync(path.join(__dirname,'../extension')).filter(f=>f.endsWith('.js')))
   for(const [,name] of ext(file).matchAll(/ReserveMakeYourOwn\?\.(\w+)\(/g))assert.equal(typeof Make[name],'function',file+' asks for '+name);
  const svg={svg:'<svg xmlns="http://www.w3.org/2000/svg"/>'};
  assert.equal(Make.thumbnail({kind:'kit',kit:{appearance:{bannerArt:svg,iconArt:svg,borderArt:svg,titleArt:svg}}}),'<img data-kind="banner"><img data-kind="icon"><img data-kind="border">');
  assert.equal(Make.thumbnail({kind:'kit',kit:{appearance:{}}}),'');assert.equal(Make.thumbnail({kind:'kit',kit:{}}),'');
 }finally{if(before===undefined)delete globalThis.ReserveCustomArt;else globalThis.ReserveCustomArt=before;}
});
