'use strict';
// The Focus room under a painted scene: its still grounds are that scene's own pictures, its life stays the room's.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const X=path.join(__dirname,'..','extension'),read=name=>fs.readFileSync(path.join(X,name),'utf8').replace(/\r\n/g,'\n');
global.chrome={runtime:{getURL:file=>file}};
const {focus,FOCUS,KITS,nightOf}=require('../extension/painted-rooms.js'),Art=require('../extension/focus-room-art.js');
function measure(name){
 const b=fs.readFileSync(path.join(X,name)),kind=b.toString('latin1',12,16);
 if(kind==='VP8X')return [1+b.readUIntLE(24,3),1+b.readUIntLE(27,3)];
 if(kind==='VP8L'){const n=b.readUInt32LE(21);return [1+(n&0x3fff),1+(n>>>14&0x3fff)];}
 return [b.readUInt16LE(26)&0x3fff,b.readUInt16LE(28)&0x3fff];
}
const count=(text,re)=>(text.match(re)||[]).length,stage=(place,late)=>Art.stage(place,{night:late}).html;
// each painted place of each scene, by night and, where the scene has one, by day
const ALL=Object.entries(FOCUS).flatMap(([id,plan])=>Object.keys(plan.places).map(at=>[id,at.replace(':day',''),!at.endsWith(':day'),plan.places[at],id+' '+at]));

test('every place has its pictures, each at one and a half times its place on the stage, and none reaches past it',()=>{
 for(const plan of Object.values(FOCUS)){
  assert.deepEqual(Object.keys(plan.places).filter(at=>!at.endsWith(':day')).sort(),[...Art.PLACES].sort());
  for(const [place,grounds] of Object.entries(plan.places))for(const [name,[file,x,y,w,h]] of Object.entries(grounds)){
   assert.deepEqual(measure(plan.base+file+'.webp'),[Math.round(w*1.5),Math.round(h*1.5)],place+' '+name);
   assert.ok(x>=0&&y>=0&&x+w<=Art.W&&y+h<=Art.H,place+' '+name+' on the stage');
  }
 }
});
test('every picture of the painted places is in the package, may be shown on the page, is in the file list, and is used',()=>{
 const open=new Set(JSON.parse(read('manifest.json')).web_accessible_resources.flatMap(r=>r.resources)),features=read('features.js');
 for(const [id,plan] of Object.entries(FOCUS)){
  const css=read(`themes/${id}/theme.css`),named=new Set([...css.matchAll(/url\((focus-[\w-]+\.webp)\)/g)].map(m=>`themes/${id}/${m[1]}`));
  for(const grounds of Object.values(plan.places))for(const [file] of Object.values(grounds))named.add(plan.base+file+'.webp');
  for(const [scene,place,late] of ALL)if(scene===id)for(const [,file] of focus(id,place,late).html(stage(place,late)).matchAll(/<image href="([^"]+)"/g))named.add(file);
  for(const file of named){assert.ok(fs.existsSync(path.join(X,file)),file);assert.ok(open.has(file),file+' in the manifest');assert.ok(features.includes(`"${file}"`),file+' in features.js');}
  for(const file of fs.readdirSync(path.join(X,'themes',id)).filter(f=>f.startsWith('focus-')))assert.ok(named.has(`themes/${id}/${file}`),file+' is used');
  for(const place of Art.PLACES)assert.ok(Object.hasOwn(KITS[id].cloths,'card-'+place),'the small picture of '+place);
 }
});
test('a painted place: pictures for its still grounds, everything that lives, stands or is pressed as it was',()=>{
 for(const [id,place,late,grounds,at] of ALL){
  const whole=stage(place,late),out=focus(id,place,late).html(whole);
  assert.equal(count(out,/<img class="fr-l /g),Object.keys(grounds).length,at+': one picture for each ground');
  for(const [name,[file]] of Object.entries(grounds)){const cls=name==='firelight'?'fr-lit':'fr-'+name;assert.ok(new RegExp(`<img class="fr-l ${cls} fr-paint"[^>]*focus-${file}\\.webp`).test(out),at+' '+name);}
  for(const cls of ['fr-arcline','fr-ntshadow','fr-actors','fr-biscuit','fr-kettle','fr-lantern','fr-cloud','fr-glint'])assert.equal(count(out,new RegExp(`class="[^"]*\\b${cls}\\b`,'g')),count(whole,new RegExp(`class="[^"]*\\b${cls}\\b`,'g')),`${at}: ${cls}`);
  assert.equal(count(out,/class="fr-a /g),count(whole,/class="fr-a /g),at+': no thing lost');
  assert.equal(count(out,/<g class="fr-gl">/g),count(whole,/<g class="fr-gl">/g),at+': the light on the water row by row');
  assert.ok(new RegExp(`<g class="fr-(?:moon|sun)body"><image href="[^"]*focus-${late?'moon':'sun'}${place==='rain'?'-rain':''}\\.webp"`).test(out),at+': the moon, or the sun');
  for(const tag of ['div','svg','g'])assert.equal(count(out,new RegExp(`<${tag}[ >]`,'g')),count(out,new RegExp(`</${tag}>`,'g')),`${at}: every ${tag} closed`);
  assert.ok(out.length<whole.length,at+': less to draw');
 }
});
test('a scene painted by night only, a scene with no painted places and a name that is not a place keep the drawn room; so does a place whose picture is missing',()=>{
 assert.equal(focus('starry','lake',false),null);for(const other of ['','sea','__proto__','constructor'])assert.equal(focus(other,'lake',true),null);
 for(const id of Object.keys(FOCUS)){assert.equal(focus(id,'__proto__',true),null);}
 focus('starry','winter',true).lost();assert.equal(focus('starry','winter',true),null);assert.ok(focus('starry','lake',true),'the others stay painted');
 focus('train','winter',false).lost();assert.equal(focus('train','winter',false),null);assert.ok(focus('train','winter',true),'its night stays painted');
});
test('the train cabin has every place by day and by night (the camp fire is a night), and its room is as late as the cabin',()=>{
 for(const place of Art.PLACES)assert.equal(!!focus('train',place,false)||place==='winter',place!=='fire',place+' by day');
 const at=(bandStage,theme)=>nightOf({dataset:{bandStage,theme}},'train');
 assert.deepEqual(['morning','noon','sunset','dusk','night'].map(stage=>at(stage)),[false,false,false,true,true]);assert.equal(at('noon','dark'),true);
 assert.equal(nightOf({dataset:{bandStage:'night'}},'starry'),null,'a scene without hours: its page says it');assert.equal(nightOf({dataset:{}},''),null);
 const css=read('themes/train/theme.css');for(const place of Art.PLACES)for(const late of place==='fire'?['']:['','-night'])assert.ok(css.includes(`url(#pr-card-${place}${late}-d)`)&&Object.hasOwn(KITS.train.cloths,`card-${place}${late}`),place+late);
});
test('no star of a painted sky stands behind the way out: the corner of the close mark is quiet in every place',()=>{
 // (kept by hand in the picture's own source; here only that the turned skies are the ones that were looked at)
 const plan=FOCUS.starry;assert.deepEqual(Object.entries(plan.places).map(([p,g])=>p+':'+g.skyl[0]+(g.skyl[5]?' turned':'')).sort(),['fire:sky-second','lake:sky-clear','rain:sky-rain','stream:sky-second turned','winter:sky-clear turned']);
});
test('a scene cut true has its controls drawn by a ruled hand; the places, and every other scene, keep the loose one',()=>{
 const controls=()=>[Art.seal(100),Art.tagArt(120,44),Art.bigTag(300,136),Art.closeArt(),Art.knobArt(),Art.pickerArt(),Art.cardArt('lake'),Art.tallyArt(6)],loose=controls(),places=()=>Art.PLACES.flatMap(place=>[false,true].map(late=>stage(place,late))),drawn=places();
 try{
  Art.hand(true);const cut=controls();
  cut.forEach((art,i)=>{assert.notEqual(art,loose[i],'control '+i);assert.doesNotMatch(art,/NaN|undefined/);assert.equal(count(art,/<svg /g),count(art,/<\/svg>/g));});
  // the plaque stands level: its outline runs only along and down, and it keeps the notebook in the course's colour
  const plaque=Art.bigTag(300,136),edge=plaque.match(/class="f-bigtag"[^>]* d="([^"]+)"|d="([^"]+)"[^>]*class="f-bigtag"/),points=(edge?.[1]||edge?.[2]||'').match(/-?[\d.]+/g).map(Number);
  for(let i=2;i<points.length;i+=2)assert.ok(points[i]===points[i-2]||points[i+1]===points[i-1],'level at '+i);
  assert.match(plaque,/fr-notebook/);assert.deepEqual(places(),drawn,'the places are not touched');
 }finally{Art.hand(false);}
 assert.deepEqual(controls(),loose,'and back');
 const room=read('focus-room.js');assert.match(room,/const Art=\(\)=>\{const A=root\.ReserveFocusRoomArt;A\?\.hand\?\.\(shared\.ruled===true\);return A;\};/);assert.match(room,/root\.ReservePaintedRooms\?\.ruled\?\.\(sceneOf\(\)\)===true/);
 const {ruled}=require('../extension/painted-rooms.js');assert.equal(ruled('newyear'),true);for(const id of ['starry','train','','sea'])assert.notEqual(ruled(id),true,id);
});
test('the clouds of a scene cut true are whole and keep their shape in every place',()=>{
 const css=read('themes/newyear/theme.css');assert.match(css,/\.fr-room\[data-fr-painted\] \.fr-cloud\{opacity:1!important\}/);assert.match(css,/\.fr-room\[data-fr-painted\] \.fr-cloud svg\{background-size:100% auto!important;background-position:0 100%!important\}/);
 // the picture of a cloud is never higher than the box it lies in, or its top would be cut
 for(const [file,least] of [['focus-wisp-1.webp',1/.45],['focus-wisp-2.webp',1/.45],['focus-bank-1.webp',1/.3],['focus-bank-2.webp',1/.3]]){const [w,h]=measure(`themes/newyear/${file}`);assert.ok(w/h>=least,`${file} ${w}x${h}`);}
});
