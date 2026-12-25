'use strict';
// The companion's drawn frames (extension/pets/biscuit, pet-film.js) and which of them the page shows (pets.js). No browser.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{fixture}=require('./pony-fixture.cjs');
const root=path.join(__dirname,'../extension'),Art=require('../extension/pet-art.js'),Film=require('../extension/pet-film.js'),read=name=>JSON.parse(fs.readFileSync(path.join(root,'pets/biscuit',name+'.json'),'utf8')).frames;

test('every movement has all its frames, in ink and in strokes, inside the canvas, and the extension lists them',()=>{
 const listed=new Set(JSON.parse(fs.readFileSync(path.join(root,'manifest.json'),'utf8')).web_accessible_resources.flatMap(row=>row.resources)),{x,y,w,h}=Film.BOX;
 const wanted=Object.keys(Film.CLIPS).flatMap(name=>[name,name+'-strokes']);assert.deepEqual(fs.readdirSync(path.join(root,'pets/biscuit')).sort(),wanted.map(name=>name+'.json').sort());
 for(const name of wanted)assert.ok(listed.has('pets/biscuit/'+name+'.json'),name+' is listed');
 for(const [name,count] of Object.entries(Film.CLIPS)){
  const frames=read(name),strokes=read(name+'-strokes');assert.equal(frames.length,count,name);assert.equal(strokes.length,count,name+' strokes');
  for(const [i,f] of frames.entries()){
   for(const key of ['coat','pen','mane','hoof','ctack','cpen','rtack','rpen'])if(!(name==='turn'&&key[0]==='r'))assert.ok([f[key]].flat().join('').length>20,`${name} ${i} ${key}`);
   assert.ok(f.eye&&f.lid,`${name} ${i}: eyes open and shut`);
   for(const [key,kept] of Object.entries(f))if(typeof [kept].flat()[0]==='string'){const d=[kept].flat().join('');assert.match(d,/^(M-?\d+ -?\d+(q-?\d+[ -]-?\d+[ -]-?\d+[ -]-?\d+)+z)+$/,`${name} ${i} ${key}`);for(const m of d.matchAll(/M(-?\d+) (-?\d+)/g))assert.ok(+m[1]>=x*10&&+m[1]<=(x+w)*10&&+m[2]>=y*10&&+m[2]<=(y+h)*10,`${name} ${i} ${key} starts outside`);}
   if(name==='stand'||name==='flick')assert.equal(f.mouth?.length,2,'a place for the flag');
   assert.ok(strokes[i].body.length>150&&strokes[i].tack.length>5);for(const row of [...strokes[i].body,...strokes[i].tack])assert.ok(row.length>=7&&row[6]>=0&&row[6]<4&&row[5]>=0&&row[5]<4,`${name} ${i}`);
  }
 }
});

test('each coat, harness and hand gives every paint a colour',()=>{
 const good=/^(#[0-9A-F]{6}|rgb\(\d+,\d+,\d+\))$/i;
 for(const coat of Object.values(Art.COATS))for(const [name,color] of Object.entries(Art.HARNESS))for(const hand of Object.keys(Film.HANDS)){
  const P=Film.paints(coat,color,name,hand);for(const [key,value] of Object.entries(P))if(key==='tones'){assert.equal(value.length,4);for(const row of value){assert.equal(row.length,4);for(const c of row)assert.match(c,good);}}else assert.match(value,good,hand+' '+key);
  assert.equal(!!P.tones,hand==='strokes');
 }
});

function canvasWorld(){
 const calls={fills:0,clears:0,images:0,paths:0},g=()=>new Proxy({},{get:(o,k)=>k in o?o[k]:(...a)=>{if(k==='fill')calls.fills++;if(k==='clearRect')calls.clears++;if(k==='drawImage')calls.images++;},set:(o,k,v)=>{o[k]=v;return true;}});
 const doc={createElement:()=>({getContext:()=>g()})},canvas={ownerDocument:doc,getContext:()=>g()};
 globalThis.Path2D=class{constructor(){calls.paths++;}moveTo(){}lineTo(){}};globalThis.chrome={runtime:{getURL:file=>file}};let asks=[];
 globalThis.fetch=async url=>{asks.push(url);return {ok:true,json:async()=>JSON.parse(fs.readFileSync(path.join(root,url),'utf8'))};};
 return {canvas,calls,asks,end(){delete globalThis.Path2D;delete globalThis.chrome;delete globalThis.fetch;}};
}
test('a frame is drawn once and kept: not before its file is read, not again while it is the same, afresh in new clothes',async t=>{
 const w=canvasWorld();t.after(w.end);const p=Film.create(w.canvas),clothes={coat:Art.COATS.oat,harness:Art.HARNESS.red,harnessName:'red',gear:'full',hand:'plain',size:58,dpr:1.5};
 assert.equal(p.show({clip:'crouch',i:0}),false,'not dressed yet');assert.equal(p.dress(clothes),true);assert.equal(p.dress({...clothes}),false);
 assert.equal(w.canvas.width,Math.ceil(112/72*58*1.5));assert.equal(p.show({clip:'crouch',i:0}),false,'not read yet');assert.equal(await p.need('crouch'),true);assert.deepEqual(w.asks,['pets/biscuit/crouch.json'],'read once, and no strokes for a page drawn in ink');
 assert.equal(p.show({clip:'crouch',i:0}),true);const {fills,images}=w.calls;assert.ok(fills>15);assert.equal(p.show({clip:'crouch',i:0}),true);assert.deepEqual([w.calls.fills,w.calls.images],[fills,images],'the same frame costs nothing');
 p.show({clip:'crouch',i:1});p.show({clip:'crouch',i:0});const kept=w.calls.fills;p.show({clip:'crouch',i:1});assert.equal(w.calls.fills,kept,'a frame seen before is laid down as it was');
 p.dress({...clothes,hand:'strokes'});assert.equal(p.ready('crouch'),false,'the painted page needs his strokes');assert.equal(await p.need('crouch'),true);assert.ok(w.asks.includes('pets/biscuit/crouch-strokes.json'));assert.equal(p.show({clip:'crouch',i:0}),true);assert.ok(w.calls.fills>kept);
 p.destroy();assert.equal(p.show({clip:'crouch',i:2}),false);
});

const until=(f,ok,ms=4000)=>{for(let k=0;k<ms/20;k++){f.advance(20);if(ok())return true;}return false;};
test('what he does has its own drawings: a turn before he goes the other way, a flag, a hop, a jump, a look up when asked',()=>{
 const f=fixture(),clips=()=>f.player.drawn.map(d=>d.clip);f.advance(1500);f.player.drawn.length=0;
 // walking left from facing right: round through the front first, no ground covered meanwhile
 f.random=[];f.startWalk();const x=f.node._x;
 if(f.node.dataset.face==='right'){f.advance(300);assert.ok(['walk','stroll'].includes(f.player.last().clip));}
 assert.ok(!clips().some(c=>!Object.hasOwn(Film.CLIPS,c)),'only drawings there are');for(const d of f.player.drawn)assert.ok(Number.isInteger(d.i)&&d.i>=0&&d.i<Film.CLIPS[d.clip],d.clip+' '+d.i);
 assert.ok(f.node._x>=x);f.controller.destroy();
 const g=fixture();g.advance(2500);g.player.drawn.length=0;g.node.emit('pointerdown',{button:0,clientX:400,clientY:400,pointerId:1});g.node.emit('pointermove',{clientX:480,clientY:380,pointerId:1});g.advance(300);assert.equal(g.player.last().clip,'held');
 g.node.emit('pointerup',{clientX:480,clientY:380,pointerId:1});g.advance(60);assert.equal(g.player.last().clip,'leap');assert.ok(until(g,()=>['crouch','stand'].includes(g.player.last().clip)),'set down on his feet');
 g.advance(400);g.node.emit('click',{preventDefault(){}});assert.ok(['look','glance'].includes(g.player.last().clip),'he looks up at whoever asks');const n=g.player.drawn.length;g.advance(1000);assert.equal(g.player.drawn.length,n,'and waits, still');g.controller.destroy();
});
test('his picture in the bubble is whole and in the colours of the page he stands on',()=>{
 const seen=kit=>{const f=fixture();if(kit)f.container.dataset.themeKit=kit;f.advance(1500);f.node.emit('click',{preventDefault(){}});const markup=decodeURIComponent(f.node.parentNode.children.map(n=>n.html||'').join(''));f.controller.destroy();return markup;};
 const plain=seen(''),starry=seen('starry');for(const markup of [plain,starry]){assert.match(markup,/viewBox="2 -11 76 74"/,'his ears and nose are inside the picture');assert.doesNotMatch(markup,/undefined|NaN/);}
 assert.match(plain,/--pet-ink:#1B1816/);assert.match(starry,/--pet-ink:#141B45/);assert.match(starry,/--pet-coat:rgb\(235,220,164\)/);
});
test('low graphics keeps him still between walks, and a page without the player keeps the still picture',()=>{
 const f=fixture();f.container.dataset.gFilm='off';f.controller.setFocus(true);f.advance(4000);const n=f.player.drawn.length;f.advance(4000);assert.equal(f.player.drawn.length,n);f.controller.destroy();
 const bare=fixture({frames:false});bare.startWalk();bare.advance(500);assert.equal(bare.node.dataset.drawn,undefined);assert.equal(bare.node.dataset.pose,'walk');bare.controller.destroy();
});

test('his still drawing keeps its corner where icons turn about their own middles (the popup\'s Companion row)',()=>{
 const fs=require('node:fs'),path=require('node:path'),read=file=>fs.readFileSync(path.join(__dirname,'../extension',file),'utf8');
 assert.match(read('popup-art.css'),/\.pi-i svg \*\{transform-box:fill-box\}/,'the rule that moved him by 39 x 27 px');
 assert.match(read('pet.css'),/\.pet-svg\.pet-svg>g\{transform-box:view-box\}/,'and his own, which counts for more');
});
