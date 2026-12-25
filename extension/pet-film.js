/* Canvas Harness companion, moving. Each movement is a run of drawn frames, kept as outlines in pets/biscuit/<name>.json.
   This file lays one frame at a time on a canvas, in the student's own coat and harness, with the pen of the page the pony
   stands on. Which frame it is, pets.js says. No Canvas data is read here. Creator: Flzsh. */
(function(root){
 'use strict';
 // His own box is 72 x 64 with the ground at 60 (pet-art.js). A tail, a hop or a flag may run past it: this is the canvas.
 const BOX=Object.freeze({x:-20,y:-36,w:112,h:104}),FOLDER='pets/biscuit/',DRAWN_AT=58,PEN=1.45;
 // How many frames each movement has. The page asks for them in this order, a file at a time, while the browser is idle.
 const CLIPS=Object.freeze({stand:36,turn:9,stroll:16,walk:16,crouch:3,leap:10,look:6,flick:3,lie:20,rest:36,glance:5,lower:6,
  sleep:28,trot:12,cheer:16,held:22,read:36});

 /* ---------- colours ---------- */
 const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)),css=c=>'rgb('+c.map(v=>Math.round(Math.max(0,Math.min(255,v)))).join(',')+')';
 const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t),scale=(a,k)=>a.map(v=>v*k),add=(a,b,k)=>a.map((v,i)=>v+b[i]*k);
 // The hand of the page: its pen, and how its light falls on flat colours. "strokes" is the painted one.
 const HANDS=Object.freeze({
  plain:{pen:'#1B1816'},dark:{pen:'#141210',wash:.84},warm:{pen:'#4A3020',tint:'#F0C27A'},
  night:{pen:'#1A2142',wash:.95},strokes:{pen:'#141B45',painted:true},room:{pen:'#141210',wash:.7}
 });
 // The hand he is drawn in is the page's: its pen by day and by dark, and a painted page's own strokes.
 const PAGES=Object.freeze({starry:'strokes',train:'warm',maple:'warm',thanksgiving:'warm',newyear:'warm',sea:'night',stars:'night',winter:'night'});
 const handOf=page=>PAGES[page?.dataset?.themeKit]||(page?.dataset?.theme==='dark'?'dark':'plain');
 const ZIG={ocean:'#C96442',forest:'#C96442',gold:'#A8432F',iris:'#E2B865'};
 function paints(coat,harness,harnessName,handName){
  const hand=HANDS[handName]||HANDS.plain,wash=hand.wash||1,tint=hand.tint?rgb(hand.tint).map(v=>v/255*1.25):null;
  const tone=c=>{let v=scale(c,wash);if(tint)v=v.map((x,i)=>x*(.84+.16*tint[i]));return css(v);};
  const C=rgb(coat.coat),M=rgb(coat.mane),T=rgb(harness),Z=rgb(coat.muzzle);
  const out={pen:hand.pen,coat:tone(C),shade:tone(rgb(coat.shade)),mane:tone(M),maneshade:tone(rgb(coat.maneshade||coat.mane)),
   muzzle:tone(Z),blaze:tone(add(scale(C,.35),[255,255,255],.66)),cheek:tone(rgb('#EE9C86')),ear:tone(Z),hoof:tone(rgb('#7A5C49')),
   tack:tone(T),tackshade:tone(scale(T,.80)),trim:tone(rgb('#FFF1D0')),zig:tone(rgb(ZIG[harnessName]||'#3E6E9E')),bell:tone(rgb('#F2C04E')),
   glint:css(scale([255,255,255],Math.min(1,wash+.1))),paper:tone(rgb('#FBF6EA')),gold:tone(rgb('#E2B865'))};
  if(hand.painted){
   // four pure tones for each material, from its shade to its light, as the painting breaks its colours
   const four=c=>[add(scale(c,.62),rgb('#5577B8'),.34),add(scale(c,.84),rgb('#7F97C0'),.16),add(scale(c,.95),rgb('#F2DC8C'),.06),
    add(scale(c,.85),rgb('#F7E9B4'),.25)].map(css),own=list=>list.map(h=>css(rgb(h)));
   out.tones=[coat.label==='Oat'?own(['#8AA4C6','#CDCDAE','#EBDCA4','#F9EDBE']):four(C),
    coat.label==='Oat'?own(['#8A3F2B','#B9552B','#D9752E','#EFA03C']):four(M),own(['#1C2550','#33406E','#54628E','#7F8DB0']),
    harnessName==='red'?own(['#6E2030','#B8332C','#DA4B33','#F07A3C']):four(T)];
   Object.assign(out,{blaze:'#F6F0D0',muzzle:'#F0B08C',cheek:'#E8825A',trim:'#F6CF4E',bell:'#F6CF4E',zig:'#2F55A8',glint:'#FFF6C8',
    paper:'#F6F0D0',gold:'#F6CF4E'});
  }
  return out;
 }

 /* ---------- the frames ---------- */
 const files=new Map(),paths=new WeakMap();
 function load(name){
  let file=files.get(name);
  if(!file){
   file={frames:null,pending:null};files.set(name,file);const url=root.chrome?.runtime?.getURL?.(FOLDER+name+'.json');
   file.pending=!url||typeof root.fetch!=='function'?Promise.resolve(null):root.fetch(url).then(r=>{if(!r.ok)throw Error('Companion frames could not load');return r.json();})
    .then(data=>file.frames=Array.isArray(data?.frames)?data.frames:null).catch(()=>{files.delete(name);return null;});
  }
  return file.pending;
 }
 const frame=(name,i)=>files.get(name)?.frames?.[i]||null;
 // An outline is parsed the first time its frame is shown, and kept. (A long one is stored in pieces, one after the other.)
 function outline(f,key){
  if(!f?.[key])return null;let own=paths.get(f);if(!own)paths.set(f,own={});
  return own[key]||(own[key]=new root.Path2D([f[key]].flat().join('')));
 }

 /* ---------- one frame on the canvas ---------- */
 // Everything below is drawn in tenths of a unit of his box, as the outlines are written.
 function lay(g,f,key,paint,alpha=1){const p=outline(f,key);if(!p)return;g.globalAlpha=alpha;g.fillStyle=paint;g.fill(p,'evenodd');g.globalAlpha=1;}
 function ink(g,f,key,P,extra){lay(g,f,key,P.pen);if(extra>.2&&f[key]){g.strokeStyle=P.pen;g.lineWidth=extra;g.lineJoin='round';g.stroke(outline(f,key));}}
 // The painted hand: a form is a bundle of short flat strokes, laid from its shade to its light and kept inside its outline.
 function strokes(g,f,region,dabs,material,tones){
  const p=outline(f,region);if(!p)return;g.save();g.clip(p,'evenodd');g.fillStyle=tones[2];g.fill(p,'evenodd');g.lineCap='round';
  for(let tone=0;tone<4;tone++){
   const byWidth=new Map();
   for(const [x,y,a,long,wide,m,t] of dabs||[]){if(m!==material||t!==tone)continue;const w=Math.round(wide/3)*3,q=byWidth.get(w)||byWidth.set(w,new root.Path2D()).get(w),
    c=Math.cos(a/32*Math.PI)*long/2,s=Math.sin(a/32*Math.PI)*long/2;q.moveTo(x-c,y-s);q.lineTo(x+c,y+s);}
   g.strokeStyle=tones[tone];for(const [w,q] of byWidth){g.lineWidth=w;g.stroke(q);}
  }
  g.restore();
 }
 function pony(g,f,own,P,{gear,shut,extra}){
  if(P.tones&&own){
   strokes(g,f,'coat',own.body,0,P.tones[0]);lay(g,f,'blaze',P.blaze);lay(g,f,'muzzle',P.muzzle,.55);lay(g,f,'cheek',P.cheek,.6);
   strokes(g,f,'hoof',own.body,2,P.tones[2]);strokes(g,f,'mane',own.body,1,P.tones[1]);
  }else{
   lay(g,f,'coat',P.coat);lay(g,f,'shade',P.shade);lay(g,f,'muzzle',P.muzzle);lay(g,f,'blaze',P.blaze);lay(g,f,'cheek',P.cheek,.55);
   lay(g,f,'ear',P.ear);lay(g,f,'hoof',P.hoof);lay(g,f,'mane',P.mane);lay(g,f,'maneshade',P.maneshade);
  }
  ink(g,f,'pen',P,extra);
  if(shut)lay(g,f,'lid',P.pen);else{lay(g,f,'eye',P.pen);lay(g,f,'glint',P.glint);}
  if(gear==='none')return;
  const tack=(id)=>{if(P.tones&&own)strokes(g,f,id+'tack',own.tack,3,P.tones[3]);else{lay(g,f,id+'tack',P.tack);lay(g,f,id+'shade',P.tackshade);}};
  if(gear!=='collar'){tack('r');lay(g,f,'trim',P.trim);lay(g,f,'zig',P.zig);ink(g,f,'rpen',P,extra);}
  tack('c');ink(g,f,'cpen',P,extra);lay(g,f,'bell',P.bell);
 }
 // What he has with him: a book to read, a small flag when something is due, sparks when he is pleased, the sleeping Zs.
 const THINGS={
  book:['M560 604Q640 566 704 592Q768 560 846 590L834 520Q768 492 704 524Q640 498 572 530z','M704 524V592M600 545q46-14 82 2M596 568q48-14 86 2M726 545q42-18 86-6M728 568q44-18 90-6'],
  spark:'M0 -58L18 -20L58 0L18 20L0 58L-18 20L-58 0L-18 -20z',z:'M0 0h54l-54 60h54'
 };
 function line(g,d,P,w,fill){
  const p=new root.Path2D(d);g.lineCap=g.lineJoin='round';if(fill){g.fillStyle=fill;g.fill(p);}
  g.strokeStyle=P.pen;g.lineWidth=w;g.stroke(p);
 }
 // Runs once round in t 0..1; t under 0 is the still picture of it.
 function things(g,f,P,kind,t){
  if(kind==='book'){line(g,THINGS.book[0],P,17,P.paper);line(g,THINGS.book[1],P,9);}
  if(kind==='flag'&&f.mouth){
   // the stick is held between his lips and stands clear of his nose
   const [x,y]=f.mouth,w=Math.sin(t*4*Math.PI)*9;
   g.save();g.translate(x+26,y+6);g.rotate(Math.sin(t*2*Math.PI)*.06);
   line(g,'M-34 20C6 16 44 -10 62 -52C78 -92 88 -150 94 -214',P,20);
   line(g,`M94 -214Q128 ${-206+w} 176 ${-172+w}Q134 ${-150+w} 86 -132z`,P,16,P.gold);g.restore();
  }
  if(kind==='sparks')for(const [x,y,size,at] of [[40,40,1,0],[800,150,.74,.32],[330,-110,.64,.64]]){
   const k=t<0?.8:Math.max(0,Math.sin(((t+1-at)%1)*Math.PI));if(k<.06)continue;
   g.save();g.translate(x,y);g.scale(size*k,size*k);g.globalAlpha=Math.min(1,k*1.6);line(g,THINGS.spark,P,12/(size*k),P.gold);g.restore();
  }
  // a gold letter in his page's own ink, so it reads on a light page and on a painted night
  if(kind==='zz')for(const [x,y,size,at] of [[700,120,1,0],[790,10,.76,.42]]){
   const k=t<0?.5:(t+1-at)%1,a=t<0?1:Math.min(1,k/.25,(1-k)/.25);if(a<.04)continue;
   g.save();g.globalAlpha=a;g.translate(x+44*(k-.5),y-80*(k-.5));g.scale(size,size);line(g,THINGS.z,P,34);
   g.strokeStyle=P.gold;g.lineWidth=14;g.stroke(new root.Path2D(THINGS.z));g.restore();
  }
 }

 /* ---------- a pony on a canvas ---------- */
 function create(canvas,{keep=48}={}){
  const g=canvas?.getContext?.('2d');if(!g||typeof root.Path2D!=='function')return null;
  const kept=new Map();let look='',P=null,gear='full',size=DRAWN_AT,dpr=1,painted=false,last='',dead=false;
  const make=(w,h)=>{const c=canvas.ownerDocument.createElement('canvas');c.width=w;c.height=h;return c;};
  function dress({coat,harness,harnessName='red',gear:own='full',hand='plain',size:s=DRAWN_AT,dpr:d=1}){
   d=Math.max(1,Math.min(3,d||1));const next=JSON.stringify([coat,harness,harnessName,own,hand,s,d]);if(next===look)return false;
   look=next;P=paints(coat,harness,harnessName,hand);painted=!!P.tones;gear=own;size=s;dpr=d;kept.clear();last='';
   const w=Math.ceil(BOX.w/72*s*d),h=Math.ceil(BOX.h/72*s*d);if(canvas.width!==w)canvas.width=w;if(canvas.height!==h)canvas.height=h;return true;
  }
  // The strokes of a frame are a file of their own, asked for only where the page is painted.
  const ready=name=>!!files.get(name)?.frames&&(!painted||!!files.get(name+'-strokes')?.frames);
  const need=name=>Promise.all([load(name),painted?load(name+'-strokes'):null]).then(()=>ready(name));
  function still(name,i,shut){
   const key=name+i+(shut?'-':'+');let c=kept.get(key);if(c){kept.delete(key);kept.set(key,c);return c;}
   const f=frame(name,i);if(!f)return null;c=make(canvas.width,canvas.height);const q=c.getContext('2d'),k=size/72*dpr;q.scale(k/10,k/10);q.translate(-BOX.x*10,-BOX.y*10);
   // a line keeps enough weight to read when he is small
   const weight=(P.tones?1.7:PEN)*size/DRAWN_AT,extra=Math.max(0,(P.tones?1.7-PEN:0)*size/DRAWN_AT,1.2-weight)/(size/72)*10;
   pony(q,f,painted?frame(name+'-strokes',i):null,P,{gear,shut,extra});kept.set(key,c);if(kept.size>keep)kept.delete(kept.keys().next().value);return c;
  }
  // Shows one frame. False: its movement is not read yet, and what was there stays.
  function show({clip='stand',i=0,mirror=false,shut=false,thing='',at=0}){
   if(dead||!P)return false;if(!ready(clip)){void need(clip);return false;}
   const key=[clip,i,mirror,shut,thing,thing?Math.round(at*48):0].join();if(key===last)return true;
   const c=still(clip,i,shut);if(!c)return false;last=key;const w=canvas.width,h=canvas.height,k=size/72*dpr;
   // he turns round the middle of his box, not of the canvas
   const flip=()=>g.setTransform(-1,0,0,1,(36-BOX.x)*2*k,0);
   g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,w,h);if(mirror)flip();g.drawImage(c,0,0);
   if(thing){if(mirror&&thing!=='zz')flip();else g.setTransform(1,0,0,1,0,0);const f=frame(clip,i);g.scale(k/10,k/10);g.translate(-BOX.x*10,-BOX.y*10);
    if(mirror&&thing==='zz')g.translate(-690,0);things(g,f,P,thing,at);}
   g.setTransform(1,0,0,1,0,0);return true;
  }
  return {dress,show,ready,need,forget(){last='';},get size(){return size;},get drawn(){return !!last;},destroy(){dead=true;kept.clear();}};
 }
 // Reads every movement, one file at a time, each when the browser has nothing else to do.
 async function readAll(player,{go=()=>true}={}){
  const idle=()=>new Promise(done=>typeof root.requestIdleCallback==='function'?root.requestIdleCallback(done,{timeout:2000}):root.setTimeout(done,60));
  for(const name of Object.keys(CLIPS)){if(!go())return false;if(player.ready(name))continue;await player.need(name);await idle();}
  return go();
 }
 const api=Object.freeze({BOX,CLIPS,HANDS,handOf,paints,load,create,readAll});
 root.ReservePetFilm=api;if(typeof module==='object'&&module.exports)module.exports=api;
})(globalThis);
