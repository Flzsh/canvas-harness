/*! @preserve Canvas Harness original creator: Flzsh. Project: org.flzsh.canvas-harness. */
/* Local pack review. No downloads, account discovery or background work. */
(function(root){
 'use strict';
 const E=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const codecs={chtheme:'ReserveThemePack',chpet:'ReservePetPack',chpreset:'ReservePresetPack'};
 const button=(action,label,id='',disabled=false)=>`<button type="button" class="rd-text-button" data-rd-action="make-${action}"${id?` data-id="${E(id)}"`:''}${disabled?' disabled':''}>${E(label)}</button>`;
 function image(asset,label='',size=[96,80]){
  if(!asset)return '';
  const dimensions=size.every(n=>Number.isFinite(n)&&n>=1&&n<=2400)?size:[96,80];
  if(asset.svg)return `<img alt="${E(label)}" src="data:image/svg+xml;charset=utf-8,${encodeURIComponent(asset.still||asset.svg)}" width="${dimensions[0]}" height="${dimensions[1]}">`;
  if(!/^image\/(?:png|jpeg|webp|gif|svg\+xml)$/.test(asset.type)||typeof asset.data!=='string'||!/^[A-Za-z0-9+/]*={0,2}$/.test(asset.data))return '';
  return `<img alt="${E(label)}" src="data:${asset.type};base64,${asset.data}" width="${dimensions[0]}" height="${dimensions[1]}">`;
 }
 // the band's picture for a mode (band.dark in dark mode when the pack has one), as its still
 function bandStill(pack,mode){
   const band=mode==='dark'&&pack.band?.dark||pack.band;
   return band?pack.assets?.[band.stillAsset||(typeof band.still==='string'?band.still:band.asset)]:null;
 }
 function preview(pack){
  if(!pack)return '';
  if(pack.format==='chpet')
    return `<div class="cz-row ch-make-poses">${['stand','walk','sleep','trot','lie','read','eat','cheer','flag','fall','held'].map(pose=>{
      const id=pack.poses[pose]||pack.poses[{trot:'walk',lie:'sleep'}[pose]||'stand'],asset=pack.assets[id],rest=asset.animated&&!asset.svg?pack.assets[pack.poses.stand]:asset;
      let art=image(asset,pose,pack.size);
      if(!asset.svg){
        const url=rest.svg?'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(rest.still||rest.svg):rest.firstFrame||'data:'+rest.type+';base64,'+rest.data;
        art=`<picture><source media="(prefers-reduced-motion: reduce)" srcset="${E(url)}">${art}</picture>`;
      }
      return `<figure>${art}<figcaption>${E(pose)}</figcaption></figure>`;
    }).join('')}</div>`;
  if(pack.format==='chpreset')return `<ul>${(root.ReservePresetPack?.describe(pack)||[pack.kind]).map(label=>`<li>${E(label)}</li>`).join('')}</ul>`;
  if(pack.format!=='chtheme')return '';
  return Object.entries(pack.colors).map(([mode,colors])=>{
   const valid=Object.values(colors).every(c=>/^#[a-f\d]{6}$/i.test(c));if(!valid)return '';
   return `<section class="ch-make-preview" style="background:${colors.bg};color:${colors.ink}"><h4>${E(mode)}</h4>${pack.background?`<figure>${image(pack.assets?.[pack.background.still||pack.background.asset])}<figcaption>Background</figcaption></figure>`:''}${pack.band?`<figure>${image(bandStill(pack,mode),'',[320,40])}<figcaption>Band</figcaption></figure>`:''}${image(pack.assets?.[pack.banner?.still||pack.banner?.asset])}<div style="background:${colors.surface};color:${colors.ink};border:1px solid ${colors.line}"><h5>${E(pack.name)}</h5>${pack.title?`<span>${E(pack.title.family)}</span>`:''}<span style="color:${colors.muted}">Planner</span> <span style="color:${colors.accent}">Courses</span>${(pack.icons||[]).map(id=>image(pack.assets?.[id])).join('')}</div>${Object.entries(pack.frames||{}).map(([kind,frame])=>`<figure>${image(pack.assets?.[frame.asset])}<figcaption>${E(kind)}</figcaption></figure>`).join('')}</section>`;
  }).join('');
 }
 // Show each installed item where it belongs. Preset kinds are read from their
 // validated saved packs by the existing local controller, not guessed by name.
 function picker(state,settings={},options={}){
  const kinds=options.kinds||['theme','pet','preset'];
  const rows=Object.values(settings.makeYourOwn?.installed||{}).filter(row=>
   kinds.includes(row.kind)&&(!options.presetKinds||row.kind!=='preset'||options.presetKinds.includes(state?.presetKinds?.[row.id])));
  return `<div class="ch-make-list" role="group" aria-label="${E(options.label||'Saved choices')}">${rows.map(row=>`<div class="cz-row"><span>${E(row.name)}</span>${button('review','Preview',row.id,state?.busy)}${button('use','Use',row.id,state?.busy)}${button('remove','Remove',row.id,state?.busy)}</div>`).join('')}</div>`;
 }
 function render(state,settings={},extras={}){
  if(!state)return '';
  const rows=Object.values(settings.makeYourOwn?.installed||{}),draft=state.draft,pack=draft?.pack;
  if(extras.add===false&&extras.list===false&&!pack&&!state.status)return '';
  return `<section class="cz-group ch-make-files" data-make-drop aria-busy="${!!state.busy}" aria-label="Files">${extras.add===false?'':`<label class="rd-button ch-upload ch-make-add">Add from a file<input type="file" accept=".chpack,.chkit,.chtheme,.chpet,.chpreset" data-rd-field="make-file"${state.busy?' disabled':''}></label>`}${state.status?`<p role="status">${E(state.status)}</p>`:''}${pack?`<section class="ch-make-review"><h3>${E(pack.name)}</h3>${preview(pack)}${pack.format==='chpreset'&&pack.kind==='planner'?`<label class="rd-field"><span>Week</span><input type="date" data-rd-field="make-week" value="${E(state.week)}" required></label>`:''}${button('apply','Apply','',state.busy)}${button('cancel','Cancel','',state.busy)}</section>`:''}${extras.list===false?'':`<div class="ch-make-list">${rows.map(row=>`<div class="cz-row"><span>${E(row.name)}</span>${button('review','Preview',row.id,state.busy)}${button('use','Use',row.id,state.busy)}${button('remove','Remove',row.id,state.busy)}</div>`).join('')}</div>${(extras.kits||[]).map(kit=>`<div class="cz-row"><span>${E(kit.name)}</span><button type="button" class="rd-text-button" data-rd-action="kit-use" data-kit="${E(kit.id)}" data-id="all">Use</button><button type="button" class="rd-text-button" data-rd-action="kit-remove" data-kit="${E(kit.id)}">Remove</button></div>`).join('')}${extras.quickUpload?.phase==='applied'?`<div class="cz-row"><span>${E(extras.quickUpload.name||'Artwork pack')}</span><button type="button" class="rd-text-button" data-rd-action="quick-pack-undo">Remove</button></div>`:''}`}</section>`;
 }
 function create({store,quickPack,kitImport,onChange=()=>{}}){
  let dead=false,revision=0,hydration=0,signature='';
  const state={busy:false,draft:null,status:'',week:'',theme:null,pet:null,presetKinds:{}};
  const notify=()=>{if(!dead)onChange();};
  async function read(id){const result=await root.ReservePacks.readLocal(id,{store});return result.pack||result;}
  function sync(){
   if(dead)return;
   const own=store.get().settings?.makeYourOwn||{},
     presets=Object.values(own.installed||{}).filter(row=>row.kind==='preset'),
     next=JSON.stringify([own.theme?.id||null,own.pet?.id||null,presets.map(row=>row.id)]);
   if(next===signature)return;signature=next;
   const token=++hydration;state.theme=state.pet=null;state.presetKinds={};
   if(!own.theme&&!own.pet&&!presets.length){notify();return;}
   Promise.all([...['theme','pet'].map(kind=>own[kind]?read(own[kind].id):null),...presets.map(row=>read(row.id).catch(()=>null))]).then(([theme,pet,...saved])=>{
    if(dead||token!==hydration)return;
    state.theme=theme;state.pet=pet;
    state.presetKinds=Object.fromEntries(saved.map((pack,i)=>[presets[i].id,pack?.kind]).filter(([,kind])=>kind));
    notify();
   },error=>{if(dead||token!==hydration)return;state.status=error?.message||'Could not load pack';notify();});
  }
  async function choose(file){
   if(dead||state.busy||!file)return;
   const ext=String(file.name||'').split('.').at(-1).toLowerCase();
   if(ext==='chpack'){if(!quickPack){state.status='Quick upload is unavailable';notify();return;}return quickPack(file);}
   if(ext==='chkit'){if(!kitImport){state.status='Kits are unavailable';notify();return;}return kitImport(file);}
   const codec=root[codecs[ext]];if(!codec){state.status='Choose .chpack, .chkit, .chtheme, .chpet or .chpreset';notify();return;}
   const token=++revision;state.busy=true;state.status='Checking';state.draft=null;notify();
   try{const result=await codec.importPack(file);if(dead||revision!==token)return;state.draft={file,pack:result.pack};state.status='';}
   catch(error){if(!dead&&revision===token)state.status=error?.message||'Invalid file';}
   finally{if(!dead&&revision===token){state.busy=false;notify();}}
  }
  async function action(name,id){
   if(dead||state.busy)return;
   if(name==='cancel'){++revision;state.draft=null;state.status='';notify();return;}
   const P=root.ReservePacks;if(!P){state.status='Pack storage is unavailable';notify();return;}
   if(name==='review'||name==='use'){
    const row=store.get().settings?.makeYourOwn?.installed?.[id];
    if(!row)return;
    state.busy=true;
    notify();
    try{const pack=row.pack||await read(id);if(dead)return;state.draft={id,pack};}catch(error){state.status=error?.message||'Could not load pack';}finally{state.busy=false;notify();}
    return;
   }
   if(name==='apply'&&!state.draft)return;
   state.busy=true;state.status='';notify();
   try{
    if(name==='remove')await P.removeLocal(id,{store});
    else if(name==='apply'){
      if(state.draft.id&&P.useLocal)await P.useLocal(state.draft.id,{store,week:state.week});else await P.installLocal(state.draft.file,{store,week:state.week});
      state.draft=null;
    }
    // "Use default theme" (Look) and the built-in companion (Companion): back to the built-in look or Biscuit; the
    // pack stays installed. The theme's choice also clears a scene, as the built-in looks in Biscuit's list do.
    else if(name==='clear'){
      if(!['theme','pet'].includes(id))return;
      await store.update(data=>{
        if(data.settings.makeYourOwn)data.settings.makeYourOwn[id]=null;
        if(id==='theme')data.settings.sceneTheme='';
      });
    }
    else return;
    state.status=({remove:'Removed',clear:'Selected'})[name]||'Added';
   }catch(error){state.status=error?.message||'Could not save';}
   finally{state.busy=false;notify();}
  }
  const unsubscribe=store.subscribe?.(sync);sync();
  // say(text): a line on the same status line a pick or a failed add uses (the megapack's download, dashboard.js)
  return {state,choose,action,sync,week(value){
    state.week=value;
  },say(text){
    if(dead)return;
    const next=String(text||'').slice(0,240);
    if(next===state.status)return;
    state.status=next;
    notify();
  },destroy(){dead=true;++revision;++hydration;unsubscribe?.();state.draft=null;state.theme=state.pet=null;}};
 }
 /* Megapacks (4.2, megapack engine 1): a scene whose pictures and data come down from the Market. The worker downloads
    them (megapack.js); a Canvas page only asks it: megapack-state, megapack-get and
    megapack-remove. Soul Passage (the scene train) is the one there is. state(), get() and remove() answer
    null where there is no extension runtime (a preview, a test), else the worker's answer ({ok:false, reason} when it refused). */
 const MEGAPACK=Object.freeze({
   id:'soul-passage',
   scene:'train',
   name:'Soul Passage',
   key:'megapack:soul-passage',
   look:'builtin:scene:train',
   pace:'reserve:train-pace',
   preview:'reserve:train-preview',
   cruise:2,
   speeds:Object.freeze(['Stopped','Slow','Cruise','Fast']),
   lands:Object.freeze(['','1','2','3','4','5','6','0']),
   times:Object.freeze(['','8','12.5','17','21','1'])
 });
 async function megaSend(message){
  if(typeof root.chrome?.runtime?.sendMessage!=='function')return null;
  try{const reply=await root.chrome.runtime.sendMessage(message);return reply&&typeof reply==='object'?reply:{ok:false,reason:'Could not reach the Market.'};}
  catch(error){return {ok:false,reason:String(error?.message||'Could not reach the Market.').slice(0,240)};}
 }
 const megapack=Object.freeze({...MEGAPACK,
  // {state:'here'|'none'|'getting'|'failed', done, total, bundled, reason, at}; null: no answer
  async state(){
   const r=await megaSend({type:'megapack-state',id:MEGAPACK.id});if(!r||r.ok!==true||!['here','none','getting','failed'].includes(r.state))return null;
   const n=v=>Number.isSafeInteger(v)&&v>=0?v:0;
   return {state:r.state,done:n(r.done),total:n(r.total),bundled:r.bundled===true,reason:typeof r.reason==='string'?r.reason.slice(0,240):'',at:n(r.at)};
  },
  // (the student's own account goes with the ask: the scene goes on for it when the files are here)
  get(owner){return megaSend({type:'megapack-get',id:MEGAPACK.id,...(owner&&typeof owner==='object'?{owner:{origin:owner.origin,accountId:owner.accountId}}:{})});},
  remove(){return megaSend({type:'megapack-remove',id:MEGAPACK.id});},
  // The speed stop (0 Stopped, 1 Slow, 2 Cruise, 3 Fast), kept where the theme reads it (reserve:train-pace): the scene hears it
  // change and moves the lever on the laptop in the room and the ride itself, eased as under a hand (scene-themes.js, 4.2).
  speed(n){
   if(!Number.isInteger(n)||n<0||n>=MEGAPACK.speeds.length)return false;
   try{root.chrome?.storage?.local?.set?.({[MEGAPACK.pace]:n})?.catch?.(()=>{});}catch{}
   return true;
  },
  // The land and the light (the scene's own record of them, reserve:train-preview: {day 0-6, hour}; none = today's
  // land at the clock's hour). In the picker's values: land '' (Today) or '0'-'6'; time '' (Now) or the hour ('8', '12.5', '17',
  // '21', '1'). sight() reads a record, view() writes one. An older record may also say week 1|2 for Thursday: week 1
  // was the deep sea, which is gone, so it reads as Today (its light is kept); week 2 was the glass city, Thursday's land now.
  sight(record){
   const r=record&&typeof record==='object'?record:{},day=Number.isInteger(r.day)&&r.day>=0&&r.day<=6?r.day:null,hour=Number.isFinite(r.hour)&&r.hour>=0&&r.hour<24?r.hour:null;
   const land=day===null||day===4&&r.week===1?'':String(day),time=hour===null?'':String(hour);
   return {land:MEGAPACK.lands.includes(land)?land:'',time:MEGAPACK.times.includes(time)?time:''};
  },
  view(land,time){
   const d=MEGAPACK.lands.includes(land)?land:'',h=MEGAPACK.times.includes(time)?time:'',v={};
   if(d)v.day=parseInt(d,10);if(h)v.hour=Number(h);
   try{const local=root.chrome?.storage?.local,done=d||h?local?.set?.({[MEGAPACK.preview]:v}):local?.remove?.(MEGAPACK.preview);done?.catch?.(()=>{});}catch{}
   return d||h?v:null;
  },
  // A scene asked for by name (Biscuit, a Home module): null = go on as today (its files are here, or nothing answered);
  // else the download is started, or is still running, instead of a scene that could not show, and the answer says so.
  async choose(scene,{owner}={}){
   if(scene!==MEGAPACK.scene)return null;
   const now=await megapack.state();if(!now||now.state==='here')return null;
   if(now.state==='getting')return {ok:true,state:'getting',message:'Soul Passage is still coming down.'};
   const r=await megapack.get(owner);if(!r)return null;
   if(r.ok!==true)return {ok:false,message:r.reason||'Could not reach the Market.'};
   if(r.state==='here')return null;
   return {ok:true,state:'getting',message:'Getting Soul Passage from the Market. It goes on once it is here.'};
  }
 });
 // A small picture of something kept as a kit (a course's own art): up to three of its pieces, for its row in Courses.
 function assetPreview(value,kind='banner'){
  const asset=root.ReserveMediaFrame?.asset?.(value)||value?.asset||value;if(!asset)return '';
  if(asset.mediaId)return root.ReserveMedia?.render?.(asset,{kind,className:'ch-art-image',fit:'contain',motion:false})||'';
  return root.ReserveCustomArt?.render?.(asset,{kind:kind==='frame'?'border':kind,motion:false,fit:'contain',className:'ch-art-image'})||image(asset);
 }
 function thumbnail(row){
  if(row?.kind!=='kit')return '';
  return ['bannerArt','cardArt','iconArt','borderArt','titleArt','backgroundArt'].filter(k=>row.kit?.appearance?.[k]).slice(0,3)
   .map(k=>assetPreview(row.kit.appearance[k],k==='borderArt'?'frame':k.slice(0,-3))).join('');
 }
 const api={render,preview,picker,thumbnail,create,megapack};root.ReserveMakeYourOwn=api;if(typeof module==='object'&&module.exports)module.exports=api;
})(globalThis);
