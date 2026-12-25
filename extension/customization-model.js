/* Canvas Harness — workspace preferences. Original creator: Flzsh. */
(function(root){
 'use strict';
 const arrange=root.ReserveWorkspaceArrange||(typeof module==='object'&&module.exports?require('./workspace-arrange.js'):null);
 const enums={
   sceneTheme:['','starry','sea','stars','blueprint','maple','thanksgiving','christmas','train','winter','newyear'],
   pageTint:['paper','accent','sky','sage','lilac','blush','sand','snow'],
   courseNavigation:['sidebar','topbar','dock'],
   dockSize:['small','medium','large'],
   dockShelf:['kraft','paper','none'],
   dockStyle:['tiles','cards'],
   deskOrder:['context-first','work-first','stacked'],
   surfaceStyle:['paper','clean','contrast'],
   courseCardStyle:['sketch','rounded','minimal'],
   bannerSize:['compact','standard','large'],
   panelFrame:['pen','stitch','card','line','none']
 };
 const defaults={
  sceneTheme:'',
  nightArt:0,
  pageTint:'paper',
  courseNavigation:'sidebar',
  dockSize:'medium',
  dockShelf:'kraft',
  dockStyle:'tiles',
  dockNamesAlways:false,
  dockCounts:true,
  dockLively:true,
  dockHide:false,
  dockScale:1,
  dockShift:0,
  deskOrder:'context-first',
  surfaceStyle:'paper',
  courseCardStyle:'sketch',
  bannerSize:'standard',
  showCourseIcons:true,
  showDeadlinePreview:true,
  showBookmarks:true,
  showCourseInformation:true,
  showCourseStrip:true,
  showHelp:true,
  showRecentGrades:false,
  bedtime:'22:30',
  biscuitOffers:true,
  density:'comfortable',
  panelFrame:'pen',
  moduleSize:{},
  workspaceOrder:['context','work','reader'],
  workspaceMode:'side-by-side',
  workspaceLayout:null,
  workspaceUndo:null
 };
 const artKeys=['bannerArt','cardArt','backgroundArt','borderArt','iconArt','titleArt'];
 const presets={
  studio:{...defaults},
  study:{...defaults,deskOrder:'work-first',workspaceOrder:['work','reader','context'],surfaceStyle:'clean',courseCardStyle:'rounded',bannerSize:'compact'},
  focus:{...defaults,courseNavigation:'topbar',deskOrder:'work-first',workspaceOrder:['work','reader','context'],bannerSize:'compact',showCourseInformation:false,showDeadlinePreview:false}
 };
 // what a layout tile (and Reset layout) writes, and so what says that one of them is the page as it stands
 const layoutKeys=['courseNavigation','dockSize','deskOrder','surfaceStyle','courseCardStyle','bannerSize','showCourseIcons','showDeadlinePreview','showBookmarks','showCourseInformation','showCourseStrip'];
 function cleanAppearance(value={}){
  if(!value||typeof value!=='object'||Array.isArray(value))throw Error('Invalid course appearance.');
  const out={bannerFit:'contain',bannerPosition:'right'};
  for(const [key,allowed] of Object.entries({bannerFit:['cover','contain'],bannerPosition:['left','center','right'],titlePlacement:['separate','banner']})){
   if(value[key]!==undefined&&!allowed.includes(value[key]))throw Error(`Invalid ${key} setting in backup.`);
   if(value[key])out[key]=value[key];
  }
  // The drawing a student chose for a course (course-art.js choices): kept as a plain name; a name this build does not
  // draw is ignored there, never an error here.
  if(typeof value.subjectArt==='string'&&/^[a-z][a-z-]{1,30}[a-z]$/.test(value.subjectArt))out.subjectArt=value.subjectArt;
  for(const key of artKeys)if(value[key]!=null){
   const art=root.ReserveCustomArt||(typeof module==='object'&&module.exports?require('./custom-art.js'):null);
   if(!art)throw Error('Artwork support is unavailable. Reload Canvas Harness and try again.');
   const media=root.ReserveMediaReference||(typeof module==='object'&&module.exports?require('./media-reference.js'):null),slot=key.replace('Art',''),clean=asset=>{
    if(asset&&typeof asset==='object'&&Object.hasOwn(asset,'mediaId')){
      if(!media?.cleanReference)throw Error('Local artwork support is unavailable. Reload Canvas Harness and try again.');
      return media.cleanReference(asset,slot);
    }
    return art.cleanAsset(asset);
   };
   if(value[key]&&typeof value[key]==='object'&&Object.hasOwn(value[key],'asset')){
     if(!['banner','card','background'].includes(slot)||!media?.cleanFrame)throw Error('Invalid framed artwork slot.');
     out[key]=media.cleanFrame(value[key],clean);
   }
   else out[key]=clean(value[key]);
  }
  return out;
 }
 function cleanSettings(settings){
  const out={...defaults};
  for(const [key,allowed] of Object.entries(enums)){
   if(settings[key]!==undefined&&!allowed.includes(settings[key]))throw Error(`Invalid ${key} setting in backup.`);
   if(settings[key]!==undefined)out[key]=settings[key];
  }
  for(const key of Object.keys(defaults).filter(key=>typeof defaults[key]==='boolean')){
   if(settings[key]!==undefined&&typeof settings[key]!=='boolean')throw Error(`Invalid ${key} setting in backup.`);
   if(settings[key]!==undefined)out[key]=settings[key];
  }
  if(settings.bedtime!==undefined&&(typeof settings.bedtime!=='string'||!/^([01]\d|2[0-3]):[0-5]\d$/.test(settings.bedtime)))throw Error('Choose a bedtime as HH:MM.');
  out.bedtime=settings.bedtime||'22:30';
  if(settings.biscuitOffers!==undefined&&typeof settings.biscuitOffers!=='boolean')throw Error('Choose whether Biscuit may offer help.');out.biscuitOffers=settings.biscuitOffers!==false;
  // The dock's size (a factor of its tile) and its place (-1 at the left edge, 0 in the middle, 1 at the right).
  for(const [key,min,max] of [['dockScale',.7,1.5],['dockShift',-1,1]])
   if(settings[key]!==undefined){const n=Number(settings[key]);if(!Number.isFinite(n)||n<min||n>max)throw Error(`Invalid ${key} setting in backup.`);out[key]=Math.round(n*100)/100;}
  if(settings.nightArt!==undefined){const n=Number(settings.nightArt);if(!Number.isFinite(n)||n<0||n>100)throw Error('Invalid nightArt setting in backup.');out.nightArt=Math.round(n);}
  if(!arrange)throw Error('Workspace arrangement is unavailable. Reload Canvas Harness and try again.');
  Object.assign(out,arrange.cleanSaved(settings));
  out.overviewArt=cleanAppearance(settings.overviewArt);out.themeArt=cleanAppearance(settings.themeArt);
  return out;
 }
 function checkBudget(settings){
  const total=[settings.themeArt,settings.overviewArt,...Object.values(settings.coursePrefs||{})].reduce(
   (sum,pref)=>sum+artKeys.reduce((n,key)=>n+new TextEncoder().encode((pref?.[key]?.asset||pref?.[key])?.svg||'').length,0),
   0);
  if(total>(root.ReserveCustomArt?.limits.totalBytes||2097152))throw Error('Course artwork is full. Remove an unused upload to stay below 2 MiB.');
 }
 // Graphics: each level is a set of details. Extra high keeps all of them; each step down lets go of what is seen least.
 const GRAPHICS={
  xhigh:{film:'full',life:'full',frames:'full',panorama:'on',rooms:'full',cards:'on'},
  high:{film:'calm',life:'some',frames:'full',panorama:'on',rooms:'full',cards:'on'},
  medium:{film:'slow',life:'off',frames:'still',panorama:'on',rooms:'most',cards:'on'},
  low:{film:'off',life:'off',frames:'off',panorama:'off',rooms:'simple',cards:'off'}
 };
 const GRAPHICS_CHOICES={film:['full','calm','slow','off'],life:['full','some','off'],frames:['full','still','off'],panorama:['on','off'],rooms:['full','most','simple'],cards:['on','off']};
 function graphicsDetail(value){
  const out={};
  for(const [key,allowed] of Object.entries(GRAPHICS_CHOICES))if(allowed.includes(value?.[key]))out[key]=value[key];
  return out;
 }
 function graphicsPlan(level,detail){return {...(GRAPHICS[level]||GRAPHICS.high),...graphicsDetail(detail)};}

 // One press that writes several choices (a layout tile, Reset layout, Reset appearance): what each was and what the press
 // left, so one Undo gives back every choice that still stands as the press left it; one made since stays. The places of
 // one group (its paths in the settings) go together, all or none.
 const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),
  copy=value=>value===undefined?undefined:JSON.parse(JSON.stringify(value)),
  at=(settings,path)=>path.reduce((value,key)=>value?.[key],settings);
 function press(before,after,groups){
  return groups.map(paths=>paths.map(path=>({path,was:copy(at(before,path)),left:copy(at(after,path))}))).filter(group=>group.some(x=>!same(x.was,x.left)));
 }
 const owed=(settings,made)=>(made||[]).filter(group=>group.every(x=>same(at(settings,x.path),x.left)));
 function giveBack(settings,groups){
  for(const {path,was} of groups.flat()){const last=path[path.length-1];
   if(was===undefined){const holder=at(settings,path.slice(0,-1));if(holder)delete holder[last];}
   else path.slice(0,-1).reduce((value,key)=>value[key]??={},settings)[last]=copy(was);}
 }

 const api={enums,defaults,artKeys,presets,layoutKeys,cleanAppearance,cleanSettings,checkBudget,graphicsPlan,graphicsDetail,press,owed,giveBack};
 root.ReserveCustomization=api;
 if(typeof module==='object'&&module.exports)module.exports=api;
})(globalThis);

(function(R){
 if(!R)return;
 R.register(
  'settings',
  s=>
   Object.entries(s.settings||{}).filter(([,v])=>typeof v!=='object').map(([key,value])=>
    ({id:key,title:key.replace(/([a-z])([A-Z])/g,'$1 $2'),kind:'setting',key,value,values:globalThis.ReserveCustomization?.enums[key],text:String(value),action:'settings',fields:{key}})));
})(globalThis.ReserveBiscuitRegistry);
