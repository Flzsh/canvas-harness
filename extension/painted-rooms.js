/* Painted rooms. On a scene that is painted, its rooms are painted by the same hand. The Review room's pictures are named in
   the scene's own sheet (themes/<id>/theme.css), so no other scene loads them. This file gives the rooms what a sheet cannot:
   the cloths their small things are filled with (cards, boxes, weights: SVG patterns), the banner's own moving sky at the
   window, and the whole Grades room, which stretches with the page and so is put together here from painted pieces. */
(root=>{
 'use strict';
 const has=(set,id)=>Object.hasOwn(set,id||'');
 // sky: the banner's film, and the part of it that stands behind the window (x, y, width, height in the film's own pixels)
 // cloths: each picture's size (and where it begins: the drawer's front is one long board, which must not repeat)
 const CLOTH=Object.freeze([224,140,0,0]);
 // the small picture of each place of the Focus room (on its card in the room, and on Home)
 const CARD=Object.freeze([120,76,0,0]);
 const KITS=Object.freeze({
  starry:Object.freeze({
   base:'themes/starry/room-',sky:'.tk-sky video',still:'.tk-sky .tk-poster',part:Object.freeze([3184,0,312,512]),
   cloths:Object.freeze({
    oak:CLOTH,oak2:CLOTH,dark:CLOTH,brass:CLOTH,paper:CLOTH,rust:CLOTH,iron:CLOTH,iron2:CLOTH,
    flame:CLOTH,flame2:CLOTH,flame3:CLOTH,plume:CLOTH,leaf:CLOTH,wax:CLOTH,moon:Object.freeze([15.6,15.6,-6.4,-6.2]),
    'card-lake':CARD,'card-stream':CARD,'card-rain':CARD,'card-fire':CARD,'card-winter':CARD,
    board:Object.freeze([608,64,-4,337]),bar:Object.freeze([1216,96,0,0])
   })
  }),
  // New Year: black enamel in brass wire, as its banner is made. Nothing in it is drawn by a loose hand (ruled): the things on
  // the desk that answer to the student are cut true, their lines closed, and laid with the room's own metals.
  newyear:Object.freeze({
   base:'themes/newyear/room-',sky:'.tk-sky video',still:'.tk-sky .tk-poster',part:Object.freeze([3644,0,312,512]),pane:Object.freeze([3644,130,312,340]),ruled:true,
   cloths:Object.freeze({
    oak:CLOTH,oak2:CLOTH,dark:CLOTH,brass:CLOTH,paper:CLOTH,rust:CLOTH,iron:CLOTH,iron2:CLOTH,
    flame:CLOTH,flame2:CLOTH,flame3:CLOTH,plume:CLOTH,leaf:CLOTH,wax:CLOTH,moon:Object.freeze([15.6,15.6,-6.4,-6.2]),
    'card-lake':CARD,'card-stream':CARD,'card-rain':CARD,'card-fire':CARD,'card-winter':CARD,
    board:Object.freeze([608,64,-4,337]),bar:Object.freeze([1216,96,0,0])
   })
  }),
  // The train cabin has four lights, and its rooms a picture for each: the morning and the noon are one light in there. One set
  // of cloths serves them all; the hour's own light is laid over each (light). Its window shows the land that passes today.
  train:Object.freeze({
   base:'themes/train/room-',land:true,
   hours:Object.freeze({morning:'day',noon:'day',sunset:'sunset',dusk:'dusk',night:'night'}),
   light:Object.freeze({sunset:'#FFD9BE',dusk:'#D6B2B8',night:'#CCB0AC'}),
   cloths:Object.freeze({oak:CLOTH,oak2:CLOTH,dark:CLOTH,brass:CLOTH,paper:CLOTH,rust:CLOTH,iron:CLOTH,iron2:CLOTH,
    'card-lake':CARD,'card-stream':CARD,'card-rain':CARD,'card-fire':CARD,'card-winter':CARD,
    'card-lake-night':CARD,'card-stream-night':CARD,'card-rain-night':CARD,'card-winter-night':CARD,
    board:Object.freeze([608,64,-4,337]),bar:Object.freeze([1216,96,0,0])})
  })
 });
 // the light a scene's rooms are in now: the scene's own hour, its night on the dark dashboard ('' for a scene with one light)
 const hourOf=(container,id)=>{
  const hours=has(KITS,id)&&KITS[id].hours;if(!hours)return '';
  // (a land that is painted by day and by night only has its day in the morning too, and its night at dusk: so has the room)
  const {theme,bandStage,roomStage,pageLand=''}=container.dataset||{},stage=theme==='dark'?'night':bandStage||roomStage||'noon';
  return hours[root.ReserveSceneThemes?.stageAt?.(id,pageLand,stage)||stage]||'day';
 };
 // Whether it is night in there: null for a scene without hours, where the page's own colours say it.
 const nightOf=(container,id)=>{const hour=hourOf(container,id);return hour?hour==='dusk'||hour==='night':null;};
 /* The Grades room's pieces (a script wrote this list). Everything there hangs from the bench line and the left
    edge, so one large picture of the wall and the bench is cut to any size, and the things are laid on it one by one: nothing
    is ever stretched. back: its size and its bench line; k: picture pixels in one pixel of the page; at: where each thing lies
    on its sheet (x, y, width, height) and how far its corner is from what it hangs on (dx, dy). */
 const PIECES=Object.freeze({
  winW:Object.freeze([0,0,288,404,-30,-20]),
  winM:Object.freeze([292,0,248,404,-30,-20]),
  winS:Object.freeze([544,0,214,404,-30,-20]),
  cabinet:Object.freeze([760,0,222,360,-272,-356]),
  thermo:Object.freeze([984,0,38,168,10,36]),
  tin:Object.freeze([1024,0,84,156,-28,-150]),
  balance:Object.freeze([1112,0,148,132,-70,-124]),
  board:Object.freeze([0,408,2016,132,-8,-8]),
  shelf:Object.freeze([0,544,218,126,-268,-108]),
  lamp:Object.freeze([220,544,54,116,-26,-110]),
  kit:Object.freeze([276,544,230,86,460,-80]),
  books:Object.freeze([508,544,142,76,-162,-70]),
  ledger:Object.freeze([652,544,266,72,34,-66]),
  ledge:Object.freeze([920,544,224,68,-4,-63]),
  ink:Object.freeze([1148,544,56,66,406,-60]),
  thick:Object.freeze([1208,544,240,14,0,-7]),
  thin:Object.freeze([1452,544,240,10,0,-5])
 });
 // (every scene paints the same things to the same measure, so the list serves them all)
 const GRADES=Object.freeze(Object.fromEntries(['starry','newyear','train'].map(id=>[id,Object.freeze({
  base:`themes/${id}/grades-`,k:1.5,back:Object.freeze([2560,1250,1072]),at:PIECES
 })])));
 /* The Focus room's places by night, and by day where the scene has one ('lake:day'). The picture scripts
    wrote these lists. Each still ground of a place is one picture, cut
    to where there is paint: its file, where it lies on the stage (x, y, width, height), and whether it is turned round (one
    sky serves two places). What moves stays drawn and lies between them, as it does in the drawn room. */
 const FOCUS=Object.freeze({
  starry:Object.freeze({
   base:'themes/starry/focus-',
   places:Object.freeze({
    lake:Object.freeze({
     skyl:Object.freeze(['sky-clear',0,0,1440,620]),
     far:Object.freeze(['lake-far',0,428,1440,176]),
     mid:Object.freeze(['lake-mid',0,568,1440,192]),
     mid2:Object.freeze(['lake-mid2',152,608,1248,140]),
     near:Object.freeze(['lake-near',0,588,1440,312]),
     front:Object.freeze(['lake-front',0,288,1440,612])
    }),
    stream:Object.freeze({
     skyl:Object.freeze(['sky-second',0,0,1440,620,1]),
     far:Object.freeze(['stream-far',0,400,1440,236]),
     mid:Object.freeze(['stream-mid',0,508,1440,392]),
     mid2:Object.freeze(['stream-mid2',204,620,1224,244]),
     near:Object.freeze(['stream-near',48,608,1392,292]),
     front:Object.freeze(['stream-front',0,288,1440,612])
    }),
    rain:Object.freeze({
     skyl:Object.freeze(['sky-rain',0,0,1440,620]),
     far:Object.freeze(['rain-far',0,388,1440,236]),
     mid:Object.freeze(['rain-mid',0,488,1440,412]),
     near:Object.freeze(['rain-near',0,792,1440,108]),
     front:Object.freeze(['rain-front',0,432,1440,468])
    }),
    fire:Object.freeze({
     skyl:Object.freeze(['sky-second',0,0,1440,620]),
     far:Object.freeze(['fire-far',0,432,1440,196]),
     mid:Object.freeze(['fire-mid',0,600,1440,300]),
     firelight:Object.freeze(['fire-firelight',0,600,1440,300]),
     near:Object.freeze(['fire-near',4,624,1332,272]),
     front:Object.freeze(['fire-front',0,456,1440,444])
    }),
    winter:Object.freeze({
     skyl:Object.freeze(['sky-clear',0,0,1440,620,1]),
     far:Object.freeze(['winter-far',0,400,1440,204]),
     mid:Object.freeze(['winter-mid',0,564,1440,336]),
     mid2:Object.freeze(['winter-mid2',0,632,1272,268]),
     near:Object.freeze(['winter-near',692,676,36,128]),
     front:Object.freeze(['winter-front',0,332,1440,568])
    })
   })
  }),
  // (the train's places, each by night and by day)
  newyear:Object.freeze({
   base:'themes/newyear/focus-',
   places:Object.freeze({
    lake:Object.freeze({
     skyl:Object.freeze(['sky-clear',0,0,1440,620]),
     far:Object.freeze(['lake-far',0,428,1440,176]),
     mid:Object.freeze(['lake-mid',0,568,1440,192]),
     mid2:Object.freeze(['lake-mid2',152,608,1248,140]),
     near:Object.freeze(['lake-near',0,588,1440,312]),
     front:Object.freeze(['lake-front',0,288,1440,612])
    }),
    stream:Object.freeze({
     skyl:Object.freeze(['sky-second',0,0,1440,620]),
     far:Object.freeze(['stream-far',0,400,1440,236]),
     mid:Object.freeze(['stream-mid',0,520,1440,380]),
     mid2:Object.freeze(['stream-mid2',212,628,1216,236]),
     near:Object.freeze(['stream-near',76,608,1352,288]),
     front:Object.freeze(['stream-front',0,324,1440,576])
    }),
    rain:Object.freeze({
     skyl:Object.freeze(['sky-rain',0,0,1440,620]),
     far:Object.freeze(['rain-far',0,388,1440,236]),
     mid:Object.freeze(['rain-mid',0,468,1440,432]),
     near:Object.freeze(['rain-near',56,786,1360,114]),
     front:Object.freeze(['rain-front',0,456,1440,444])
    }),
    fire:Object.freeze({
     skyl:Object.freeze(['sky-fire',0,0,1440,620]),
     far:Object.freeze(['fire-far',0,432,1440,196]),
     mid:Object.freeze(['fire-mid',0,600,1440,300]),
     firelight:Object.freeze(['fire-firelight',200,600,1040,300]),
     near:Object.freeze(['fire-near',12,608,1324,284]),
     front:Object.freeze(['fire-front',0,456,1440,444])
    }),
    winter:Object.freeze({
     skyl:Object.freeze(['sky-winter',0,0,1440,620]),
     far:Object.freeze(['winter-far',0,396,1440,236]),
     mid:Object.freeze(['winter-mid',0,572,1440,328]),
     mid2:Object.freeze(['winter-mid2',0,630,1280,270]),
     near:Object.freeze(['winter-near',686,668,48,138]),
     front:Object.freeze(['winter-front',0,326,1440,574])
    })
   })
  }),
  train:Object.freeze({
   base:'themes/train/focus-',
   places:Object.freeze({
    lake:Object.freeze({
     skyl:Object.freeze(['sky-clear-night',0,0,1440,620]),
     far:Object.freeze(['lake-night-far',0,428,1440,176]),
     mid:Object.freeze(['lake-night-mid',0,568,1440,192]),
     mid2:Object.freeze(['lake-night-mid2',152,628,1248,120]),
     near:Object.freeze(['lake-night-near',0,592,1440,308]),
     front:Object.freeze(['lake-night-front',0,288,1440,612])
    }),
    'lake:day':Object.freeze({
     skyl:Object.freeze(['sky-clear-day',0,0,1440,620]),
     far:Object.freeze(['lake-day-far',0,428,1440,176]),
     mid:Object.freeze(['lake-day-mid',0,568,1440,192]),
     mid2:Object.freeze(['lake-day-mid2',152,628,1248,120]),
     near:Object.freeze(['lake-day-near',0,592,1440,308]),
     front:Object.freeze(['lake-day-front',0,288,1440,612])
    }),
    stream:Object.freeze({
     skyl:Object.freeze(['sky-second-night',0,0,1440,620,1]),
     far:Object.freeze(['stream-night-far',0,400,1440,236]),
     mid:Object.freeze(['stream-night-mid',0,504,1440,396]),
     mid2:Object.freeze(['stream-night-mid2',204,616,1224,248]),
     near:Object.freeze(['stream-night-near',44,608,1396,292]),
     front:Object.freeze(['stream-night-front',0,288,1440,612])
    }),
    'stream:day':Object.freeze({
     skyl:Object.freeze(['sky-second-day',0,0,1440,620,1]),
     far:Object.freeze(['stream-day-far',0,400,1440,236]),
     mid:Object.freeze(['stream-day-mid',0,504,1440,396]),
     mid2:Object.freeze(['stream-day-mid2',204,616,1224,248]),
     near:Object.freeze(['stream-day-near',44,608,1396,292]),
     front:Object.freeze(['stream-day-front',0,288,1440,612])
    }),
    rain:Object.freeze({
     skyl:Object.freeze(['sky-rain-night',0,0,1440,620]),
     far:Object.freeze(['rain-night-far',0,388,1440,236]),
     mid:Object.freeze(['rain-night-mid',0,492,1440,408]),
     near:Object.freeze(['rain-night-near',0,788,1440,112]),
     front:Object.freeze(['rain-night-front',0,432,1440,468])
    }),
    'rain:day':Object.freeze({
     skyl:Object.freeze(['sky-rain-day',0,0,1440,620]),
     far:Object.freeze(['rain-day-far',0,388,1440,236]),
     mid:Object.freeze(['rain-day-mid',0,492,1440,408]),
     near:Object.freeze(['rain-day-near',0,788,1440,112]),
     front:Object.freeze(['rain-day-front',0,432,1440,468])
    }),
    fire:Object.freeze({
     skyl:Object.freeze(['sky-second-night',0,0,1440,620]),
     far:Object.freeze(['fire-night-far',0,432,1440,192]),
     mid:Object.freeze(['fire-night-mid',0,600,1440,300]),
     firelight:Object.freeze(['fire-night-firelight',0,604,1440,296]),
     near:Object.freeze(['fire-night-near',4,624,1332,272]),
     front:Object.freeze(['fire-night-front',0,480,1440,420])
    }),
    winter:Object.freeze({
     skyl:Object.freeze(['sky-winter-night',0,0,1440,620]),
     far:Object.freeze(['winter-night-far',0,396,1440,208]),
     mid:Object.freeze(['winter-night-mid',0,564,1440,336]),
     mid2:Object.freeze(['winter-night-mid2',0,628,1272,272]),
     near:Object.freeze(['winter-night-near',288,680,440,124]),
     front:Object.freeze(['winter-night-front',0,332,1440,568])
    }),
    'winter:day':Object.freeze({
     skyl:Object.freeze(['sky-winter-day',0,0,1440,620]),
     far:Object.freeze(['winter-day-far',0,396,1440,208]),
     mid:Object.freeze(['winter-day-mid',0,564,1440,336]),
     mid2:Object.freeze(['winter-day-mid2',0,632,1272,268]),
     near:Object.freeze(['winter-day-near',288,680,440,124]),
     front:Object.freeze(['winter-day-front',0,332,1440,568])
    })
   })
  })
 });
 const address=path=>{try{return root.chrome.runtime.getURL(path);}catch{return '';}};

 // The cloths lie beside the dashboard, not in a room: the cards on Home draw the same boxes and weights with the room put
 // away. One set for a page, shared by the rooms; the last one to leave takes it down.
 const sets=new WeakMap();
 function clothsOf(container,win,doc){
  let set=sets.get(container);if(set)return set;
  let node=null,laid='',lit='',look=null;const users=new Set();
  const now=()=>{const id=container.dataset?.themeKit||'';return has(KITS,id)?id:'';},hour=()=>hourOf(container,now());
  function lay(){
   if(!container.parentNode?.append||!doc?.createElement)return false;
   if(!look&&win?.MutationObserver){
    look=new win.MutationObserver(()=>{
     const was=laid+' '+lit;lay();if(laid+' '+lit===was)return;
     for(const user of [...users])user();
    });
    look.observe(container,{attributes:true,attributeFilter:['data-theme-kit','data-band-stage','data-room-stage','data-page-land','data-theme']});
   }
   const next=now(),light=hour(),dark=container.dataset?.theme==='dark'?'dark':'';
   // (the scene's sheet picks each room's picture by it)
   if((container.getAttribute?.('data-pr-hour')||'')!==light){
    if(light)container.setAttribute?.('data-pr-hour',light);else container.removeAttribute?.('data-pr-hour');
   }
   if(next===laid&&light+dark===lit&&(!next||node?.isConnected))return !!next;
   node?.remove();node=null;laid=next;lit=light+dark;if(!next)return false;
   // (a panel is not lit by the hour: on a scene with hours every cloth is there twice, pr-…-d as it was painted)
   const over=KITS[next].light?.[light],twice=!!KITS[next].hours;
   const shade=(w,h)=>`<rect width="${w}" height="${h}" fill="${over}" style="mix-blend-mode:multiply"/>`;
   const one=(id,name,[w,h,x,y],lit)=>`<pattern id="pr-${id}" x="${x}" y="${y}" width="${w}" height="${h}" patternUnits="userSpaceOnUse">`
    +`<image href="${address(KITS[next].base+name+'.webp')}" width="${w}" height="${h}" preserveAspectRatio="none"/>${lit&&over?shade(w,h):''}</pattern>`;
   const pattern=([name,at])=>one(name,name,at,true)+(twice?one(name+'-d',name,at,!!dark):'');
   const box=doc.createElement('template');
   box.innerHTML=`<svg class="pr-cloths" width="0" height="0" style="position:absolute" focusable="false" aria-hidden="true"><defs>`
    +Object.entries(KITS[next].cloths).map(pattern).join('')+'</defs></svg>';
   node=box.content.firstElementChild;container.parentNode.append(node);return true;
  }
  function leave(user){
   users.delete(user);if(users.size)return;
   node?.remove();node=null;laid=lit='';look?.disconnect();look=null;sets.delete(container);container.removeAttribute?.('data-pr-hour');
  }
  set={now,hour,lay,join:user=>users.add(user),leave};sets.set(container,set);return set;
 }

 // A window shows the banner's film and has none of its own: two films playing at once take the whole page down to the
 // films' 30 fps, scrolling too. So it moves when the banner moves and rests when that rests, whatever the reason.
 function sky({container,win,doc,kit,part,view,rests=()=>false}){
  const [x,y,w,h]=part,pane=doc.createElement('canvas');let asked=0,film=null,seen=true,watch=null;
  pane.className='pr-sky';pane.width=w;pane.height=h;pane.setAttribute('aria-hidden','true');
  const brush=pane.getContext?.('2d',{alpha:false});if(!brush)return null;
  view.prepend(pane);
  function show(from){
   try{brush.drawImage(from,x,y,w,h,0,0,w,h);if(!pane.hasAttribute('data-on'))pane.setAttribute('data-on','');}catch{}
  }
  // (a banner that stands still has no frames to copy: then the window has the same picture as the banner)
  function rest(){
   const picture=container.querySelector(KITS[kit].still);if(!picture||pane.hasAttribute('data-on'))return;
   if(picture.complete&&picture.naturalWidth)show(picture);
   else picture.addEventListener?.('load',()=>{if(!pane.hasAttribute('data-on'))show(picture);},{once:true});
  }
  function draw(){
   asked=0;if(!film)return;
   if(seen&&film.videoWidth&&container.dataset.gLife!=='off'&&!rests())show(film);
   ask();
  }
  function ask(){if(!asked&&film?.requestVideoFrameCallback)asked=film.requestVideoFrameCallback(draw);}
  function drop(){if(asked)film?.cancelVideoFrameCallback?.(asked);asked=0;film=null;}
  function follow(){const next=container.querySelector(KITS[kit].sky);if(next!==film){drop();film=next;}rest();ask();}
  // (the banner's film may come after the room, or be made again)
  const started=event=>{if(event.target!==film&&event.target?.matches?.(KITS[kit].sky))follow();};
  container.addEventListener?.('play',started,true);
  if(win?.IntersectionObserver){watch=new win.IntersectionObserver(list=>{seen=list[list.length-1].isIntersecting;});watch.observe(pane);}
  follow();
  return {follow,destroy(){drop();watch?.disconnect();pane.remove();container.removeEventListener?.('play',started,true);}};
 }

 // On the train the window is a window: the scene lays the day's land in it, passing as it passes at the banner's windows, with
 // the same speed, light and rests (scene-themes.js glass).
 function land({container,doc,view}){
  const box=doc.createElement('div');let pane=null;
  box.className='pr-land';box.setAttribute('aria-hidden','true');view.prepend(box);
  function follow(){if(!pane?.live)pane=root.ReserveSceneThemes?.glass?.(container,box)||null;}
  follow();return {follow,destroy(){pane?.destroy();box.remove();}};
 }
 const outside=(kit,spec)=>KITS[kit].land?land(spec):sky({...spec,kit});

 // The Review room: the sheet paints it; here it gets its cloths and what is outside its window.
 function create({container,win=root,doc=win?.document,onScene=()=>{}}={}){
  const set=container?clothsOf(container,win,doc):null;let world=null,kit='',glass=null,dead=false;
  function undress(){glass?.destroy();glass=null;kit='';}
  const again=()=>{dress();onScene();};
  function cloths(){if(dead||!set)return false;set.join(again);return set.lay();}
  // Called each time a room is hung, and when the scene changes: the sky at its window, or not.
  function dress(room=world){
   if(dead||!room||!set)return false;
   const next=set.now();
   if(kit&&(room!==world||next!==kit))undress();
   world=room;cloths();
   if(!next)return false;
   if(!kit){
    kit=next;const view=world.querySelector('.rv-view');
    if(view)glass=outside(kit,{container,win,doc,part:KITS[kit].part,view,rests:()=>world.hasAttribute('data-paused')});
   }else glass?.follow();
   return true;
  }
  function destroy(){undress();set?.leave(again);world=null;dead=true;}
  return {cloths,dress,destroy};
 }

 // The Grades room, put together. page: a 2d canvas already scaled to the page's own pixels; L: the room's layout.
 function compose(page,L,plan,pictures,scale=1){
  const {k,at,back}=plan,{W,H,bt}=L,snap=v=>Math.round(v*scale)/scale;
  const put=(name,x,y,{s=1,from=0,to=Infinity,left=0,right=Infinity}={})=>{
   const [sx,sy,w,h,dx,dy]=at[name],a=Math.max(0,from),b=Math.min(h,to),l=Math.max(0,left),r=Math.min(w,right);if(b<=a||r<=l)return;
   const X=snap(x+(dx+l)*s),Y=snap(y+(dy+a)*s);
   page.drawImage(pictures.things,(sx+l)*k,(sy+a)*k,(r-l)*k,(b-a)*k,X,Y,snap((r-l)*s),snap((b-a)*s));
  };
  // The wall and the bench from the bench line up and down; the cornice from the picture's own top. A page wider than the
  // picture goes on with its other side.
  const [bw,bh,line]=back,top=line-bt,crown=33;
  const strip=(y,h,to)=>{
   const rows=Math.min(h,bh-y);
   page.drawImage(pictures.back,0,y*k,Math.min(W,bw)*k,rows*k,0,to,Math.min(W,bw),rows);
   if(W>bw){page.save();page.translate(2*bw,0);page.scale(-1,1);page.drawImage(pictures.back,(2*bw-W)*k,y*k,(W-bw)*k,rows*k,2*bw-W,to,W-bw,rows);page.restore();}
  };
  // (a room taller than the picture: the wall goes on upwards, turned over)
  if(top<0){
   const over=crown-top;page.save();page.translate(0,over);page.scale(1,-1);strip(crown,Math.min(line-crown-200,over),0);page.restore();
   strip(crown,H-over,over);
  }else strip(top,H,0);
  strip(0,crown,0);
  // The window: its glass is left open (the sky moves behind it); its case is cut between the bars to the room's height.
  const {wx,wy,ww,wh}=L,size=L.wide?'winW':L.mid?'winM':'winS',full=340,half=wh/2,cut=snap(wy+half)-wy;
  page.clearRect(wx,wy,ww,wh);
  for(const [f,name]of [[.25,'thin'],[.5,'thick'],[.75,'thin']])put(name,wx,wy+wh*f,{right:ww});
  put(size,wx,wy,{to:cut+20});put(size,wx,wy+wh-full,{from:20+full-wh+cut});
  if(L.balance)put('balance',(L.balance.x0+L.balance.x1)/2,L.balance.base,{s:L.balance.s});
  // The scale's board, as long as the room's; its right end is its own.
  const x0=L.bx-26,y0=L.by-132,long=L.bw+52,end=14,[,,whole]=at.board;
  put('board',x0,y0,{right:8+long-end});put('board',x0+long-(whole-16),y0,{left:whole-8-end});
  if(L.wide){put('thermo',0,wy);put('shelf',W,L.by);put('cabinet',W,bt);put('balance',W-155,bt-248);}
  if(L.ledge)put('ledge',L.ledge.x0,L.ledge.y+11,{s:Math.min(1,(L.ledge.x1-L.ledge.x0)/212)});
  if(L.books)put('books',W,bt);
  put('ledger',0,bt);put('lamp',322,bt,{s:L.lampS});
  if(L.tools){put('tin',376,bt,{s:L.tinS});put('ink',0,bt);}
  if(L.kit)put('kit',0,bt);
 }
 function grades({container,win=root,doc=win?.document,onScene=()=>{}}={}){
  const set=container?clothsOf(container,win,doc):null;let room=null,kit='',box=null,plate=null,glass=null,key='',turn=0,dead=false;
  const again=()=>{dress();onScene();};
  function undress(){delete container?.dataset?.prGrades;turn++;glass?.destroy();glass=null;box?.remove();box=plate=null;kit='';key='';}
  function cloths(){if(dead||!set)return false;set.join(again);return set.lay();}
  // (kept while the page is up, so a room opened again is there at once)
  const got=new Map(),picture=src=>{
   if(!got.has(src))got.set(src,new Promise((done,fail)=>{
    const im=new win.Image();im.onload=()=>(im.decode?.()||Promise.resolve()).then(()=>done(im),()=>done(im));
    im.onerror=()=>{got.delete(src);fail(new Error('picture'));};im.src=src;
   }));
   return got.get(src);
  };
  const named=(id,name)=>address(GRADES[id].base+(set.hour()?set.hour()+'-':'')+name+'.webp');
  const pictures=id=>Promise.all(['back','things'].map(name=>picture(named(id,name))));
  // Called after every render: it draws only when the scene, the room or its size is new. The room as it was stays up until
  // the next one is ready.
  function dress(next=room){
   if(dead||!set)return false;
   const id=set.now(),here=!!next&&next.isConnected!==false;
   if(kit&&(id!==kit||next!==room||!here))undress();
   room=here?next:null;if(room)cloths();
   // (with the list of courses open, a room is one press away: its pictures are fetched now)
   if(!room&&has(GRADES,id)&&container.dataset.workspace==='grades')pictures(id).catch(()=>{});
   if(!room||!has(GRADES,id))return false;
   const place=room.querySelector('.gi-painted'),svg=room.querySelector('.gi-svg'),layout=root.ReserveGradeImpactArt?.layout;
   if(!place||!svg||!layout)return false;
   if(box&&box.parentNode!==place)place.append(box);
   const L=layout(+svg.getAttribute('width'),+svg.getAttribute('height')),{W,H}=L,scale=Math.max(1,Math.min(2,win.devicePixelRatio||1)),want=[id,set.hour(),W,H,scale].join(' ');
   if(want===key&&box?.isConnected!==false){glass?.follow();return true;}
   kit=id;key=want;const mine=++turn,plan=GRADES[id];
   if(!box){box=doc.createElement('div');box.className='pr-grades';place.append(box);}
   pictures(id).then(([back,things])=>{
    if(mine!==turn||dead)return;
    const sheet=doc.createElement('canvas');sheet.className='pr-plate';sheet.width=Math.round(W*scale);sheet.height=Math.round(H*scale);
    const page=sheet.getContext('2d');page.scale(scale,scale);page.imageSmoothingQuality='high';compose(page,L,plan,{back,things},scale);
    box.style.aspectRatio=`${W}/${H}`;
    let view=box.querySelector('.pr-view');if(!view){view=doc.createElement('div');view.className='pr-view';box.append(view);}
    const pc=(v,of)=>`${Math.round(v/of*1e5)/1e3}%`;
    Object.assign(view.style,{left:pc(L.wx,W),top:pc(L.wy,H),width:pc(L.ww,W),height:pc(L.wh,H)});
    // (a land fits itself to the window whenever that is another size; of a film another part is seen)
    if(!glass||!KITS[id].land){
     glass?.destroy();
     // (pane: the part of the film that belongs in a window this small, when it is not the Review room's)
     const [sx,sy,sw,sh]=KITS[id].pane||KITS[id].part||[0,0,1,1],w=Math.round(sh*L.ww/L.wh);
     glass=outside(id,{container,win,doc,part:[Math.round(sx+sw/2-w/2),sy,w,sh],view});
    }else glass.follow();
    plate?.remove();plate=sheet;box.append(sheet);box.setAttribute('data-on','');container.dataset.prGrades='on';
   }).catch(()=>{if(mine===turn)undress();});
   return true;
  }
  function destroy(){undress();set?.leave(again);room=null;got.clear();dead=true;}
  return {cloths,dress,destroy};
 }
 // The Focus room: the drawn place with its still grounds changed for the pictures. A place whose pictures cannot be had is
 // drawn from then on (lost).
 const lost=new Set();
 // its small things wear the same cloths as the other painted rooms'; the answer lays them again, or lets go of them
 function cloths({container,win=root,doc=win?.document}={}){
  const set=container?clothsOf(container,win,doc):null;if(!set)return null;
  const user=()=>{};set.join(user);set.lay();return {lay:set.lay,leave:()=>set.leave(user)};
 }
 function focus(id,place,night){
  const at=night?place:place+':day',plan=has(FOCUS,id)&&!lost.has(id+' '+at)?FOCUS[id]:null;
  if(!plan||!has(plan.places,at))return null;
  const grounds=plan.places[at];
  const picture=(name,cls)=>{
   const [file,x,y,w,h,turned]=grounds[name];
   return `<img class="fr-l ${cls} fr-paint" src="${address(plan.base+file+'.webp')}" alt="" aria-hidden="true" draggable="false" decoding="async"`
    +` style="left:${x}px;top:${y}px;width:${w}px;height:${h}px${turned?';transform:scaleX(-1)':''}">`;
  };
  // (the way the moon takes is drawn on the sky, and the shadows on the ground: both stay)
  const kept=(name,inner)=>(inner.match(name==='skyl'?/<path class="fr-arcline"[^>]*>/:/<path class="[^"]*fr-ntshadow"[^>]*>/)||[''])[0];
  const still=(all,cls,open,inner)=>{
   const name=cls.slice(3);
   if(name==='glowl'&&has(grounds,'firelight'))return open+kept(name,inner)+'</svg>';
   if(!has(grounds,name))return all;
   const line=name==='skyl'?kept(name,inner):'';return picture(name,cls)+(line?open+line+'</svg>':'');
  };
  // (the moon is a picture as well, inside the group that dips and rises; by day the sun)
  const disc=(night?'moon':'sun')+(place==='rain'?'-rain':'');
  const moon=`<image href="${address(plan.base+disc+'.webp')}" x="-8" y="-8" width="96" height="96"/>`;
  // (its light on the water stays in the rows that the room puts out one by one where a boat or a jetty stands in it)
  const gleam=n=>`<g class="fr-gl"><svg x="0" y="${1+n*10}" width="160" height="10" viewBox="0 ${1+n*10} 160 10">`
   +`<image href="${address(plan.base+(night?'glint':'glint-day')+'.webp')}" width="160" height="104"/></svg></g>`;
  const html=whole=>{
   let row=0;
   const drawn=whole.replace(/(<g class="fr-(?:moon|sun)body">)[\s\S]*?<\/g>/,(all,open)=>open+moon+'</g>')
    .replace(/<g class="fr-gl">[\s\S]*?<\/g>/g,()=>gleam(row++));
   const out=drawn.replace(/(<svg class="fr-l (fr-[a-z]+[0-9]?)[^>]*>)([\s\S]*?)<\/svg>/g,(all,open,cls,inner)=>still(all,cls,open,inner));
   return has(grounds,'firelight')?out.replace(/(<div class="fr-firelight"[^>]*>)<svg[\s\S]*?<\/svg>/,(all,open)=>open+picture('firelight','fr-lit')):out;
  };
  return {html,lost(){lost.add(id+' '+at);}};
 }
 const api=Object.freeze({create,grades,compose,focus,cloths,FOCUS,painted:id=>has(KITS,id),ruled:id=>has(KITS,id)&&!!KITS[id].ruled,hourOf,nightOf,KITS,GRADES});
 root.ReservePaintedRooms=api;if(typeof module==='object'&&module.exports)module.exports=api;
})(typeof globalThis==='object'?globalThis:this);
