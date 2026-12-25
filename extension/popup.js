/*! @preserve Canvas Harness original creator: Flzsh. Project: org.flzsh.canvas-harness. */
(function(){
 'use strict';
 const $=id=>document.getElementById(id),all=selector=>[...document.querySelectorAll(selector)];
 const manifest=chrome.runtime.getManifest(),school=$('school-url'),status=$('status'),enabled=$('enabled');
 // the school-address controls exist only in builds that can ask for a school's own Canvas site
 const publicBuild=(manifest.optional_host_permissions||[]).includes('https://*/*'),
   titles={look:'Look',menu:'Canvas menu bar',pony:'Pony',native:'Canvas pages',features:'Features',addons:'Installed add-ons'};
 const navNames={drawn:'From the left edge',shown:'Full height',top:'Across the top',original:'Canvas’s own'};
 const preferences=ReservePagePreferences.create();
 const Features=globalThis.ReserveFeatures,featureCatalogue=Features?.catalogue||[],featureControls=new Map();
 const featuresAvailable=Features&&Array.isArray(Features.catalogue)&&typeof Features.normalize==='function'&&typeof Features.resolve==='function';
 let featurePrefs,featureSaved,featureReady=false,featureLoading=false,featurePending=0,featureRevision=0,featureWrites=Promise.resolve();
 let origin='',lastRow=null,statusTimer=0,popupClosed=false;
 const MARKET_URL='https://flzsh.github.io/canvas-harness-packs/',PACKS_KEY='reserve:packs';
 const PANEL_HINT='reserve:popup-panel';
 let packInstalled=[],packLoading=false,packRevision=0,packWrites=Promise.resolve();const packPending=new Set();
 $('product-name').textContent=manifest.name;$('version').textContent=manifest.version_name||manifest.version;document.title=manifest.name;
 $('school-section').hidden=!publicBuild;
 // the drawn pictures: row icons, the real Biscuit on the Pony row, and the four menu-bar layouts
 const PopupArt=globalThis.ReservePopupArt;
 if(PopupArt){
  for(const [detail,name]of [['look','look'],['menu','menubar'],['native','pages']]){
    const svg=document.querySelector(`.setting-row[data-detail="${detail}"] svg`);
    if(svg)svg.outerHTML=PopupArt.icons[name];
  }
  for(const button of all('[data-nav]')){const svg=button.querySelector('svg');if(svg&&PopupArt.layouts[button.dataset.nav])svg.outerHTML=PopupArt.layouts[button.dataset.nav];}
 }
 // (the other rows take their drawing from the Add-ons page's own set)
 for(const icon of all('[data-row-art]')){
  const drawing=globalThis.ReserveAddonsArt?.icons?.[icon.dataset.rowArt];
  if(drawing)icon.outerHTML=drawing;
 }
 {
   const svg=document.querySelector('.setting-row[data-detail="pony"] svg');
   if(svg){
     const mini=document.createElement('span');
     mini.className='pet row-pet';
     mini.dataset.pose='stand';
     mini.dataset.face='right';
     mini.dataset.gear='full';
     mini.setAttribute('aria-hidden','true');
     mini.innerHTML=ReservePetArt.svg();
     svg.replaceWith(mini);
   }
 }
 function notice(message,error=false){
   clearTimeout(statusTimer);
   status.textContent=message;
   status.hidden=!message;
   status.classList.toggle('error',error);
   if(message&&!error)statusTimer=setTimeout(()=>{status.hidden=true;status.textContent='';},3500);
 }
 function featureStatus(message=''){$('features-status').textContent=message;$('features-status').hidden=!message;}
 function featureError(message=''){$('features-error').textContent=message;$('features-error').hidden=!message;}
 function packStatus(message=''){$('addons-status').textContent=message;$('addons-status').hidden=!message;}
 function packError(message=''){$('addons-error').textContent=message;$('addons-error').hidden=!message;}
 function openMarket(){
  // The optional host request must run in the original click stack.
  const opening=globalThis.ReserveMarket?ReserveMarket.open(MARKET_URL):chrome.tabs.create({url:MARKET_URL});
  return opening.catch(()=>{if(!popupClosed)notice('Could not open the Market. Try again.',true);});
 }
 function drawAddons(){
  if(popupClosed)return;
  $('addons-panel').setAttribute('aria-busy',String(packLoading||packPending.size>0));
  const list=$('addons-list'),focused=document.activeElement?.dataset?.packRemove;list.replaceChildren();
  const drawings={'course-art':'art',kit:'art',feature:'tools',theme:'customization',pet:'pony',preset:'arrange'};
  const labels={'course-art':'Course artwork',kit:'Artwork kit',feature:'Feature',theme:'Theme',pet:'Companion',preset:'Preset'};
  for(const row of packInstalled){
   const item=document.createElement('li'),text=document.createElement('span'),name=document.createElement('b'),kind=document.createElement('small'),remove=document.createElement('button');
   name.textContent=row.name;kind.textContent=labels[row.kind]||'Pack';text.append(name,kind);
   const picture=document.createElement('i');picture.className='addon-art';picture.setAttribute('aria-hidden','true');
   picture.innerHTML=globalThis.ReserveAddonsArt?.icons?.[drawings[row.kind]||'upload']||'';
   remove.type='button';
   remove.className='text-button';
   remove.dataset.packRemove=row.id;
   remove.textContent=packPending.has(row.id)?'Removing…':'Remove';
   remove.disabled=packPending.has(row.id);
   remove.setAttribute('aria-label','Remove '+row.name);
   remove.addEventListener('click',()=>removePack(row.id));item.append(picture,text,remove);list.append(item);if(focused===row.id&&!remove.disabled)remove.focus();
  }
  $('addons-empty').hidden=packLoading||packInstalled.length>0||!$('addons-error').hidden;
 }
 async function refreshInstalled(){
  if(popupClosed)return;
  const turn=++packRevision;packLoading=true;packError();packStatus('Loading add-ons…');$('addons-retry').hidden=true;drawAddons();
  try{
   if(!globalThis.ReservePacks)throw Error('Pack support is unavailable.');
   const rows=await ReservePacks.installed();if(popupClosed||turn!==packRevision)return;
   packInstalled=rows.filter(row=>row&&typeof row.id==='string'&&typeof row.name==='string'&&['feature','course-art','kit','theme','pet','preset'].includes(row.kind));packStatus();
  }catch{if(!popupClosed&&turn===packRevision){packStatus();packError('Could not read your add-ons. Try again.');$('addons-retry').hidden=false;}}
  finally{if(!popupClosed&&turn===packRevision){packLoading=false;drawAddons();}}
 }
 function removePack(id){
  if(popupClosed||packPending.has(id)||!packInstalled.some(row=>row.id===id))return;
  packPending.add(id);packError();drawAddons();
  packWrites=packWrites.catch(()=>{}).then(async()=>{
   try{
    await ReservePacks.remove(id);if(popupClosed)return;
    await refreshInstalled();packStatus('Pack removed. Reload Canvas to apply.');
    if(document.activeElement===document.body)$('addons-panel').querySelector('button')?.focus();
   }catch(error){if(!popupClosed)packError(error?.message||'Could not remove the pack. Try again.');}
   finally{packPending.delete(id);drawAddons();}
  });return packWrites;
 }
 $('market-open').addEventListener('click',openMarket);for(const button of all('.ap-market-open'))button.addEventListener('click',openMarket);
 $('addons-retry').addEventListener('click',refreshInstalled);
 // (each feature's drawing: the one the settings panel has for it)
 const FEATURE_ART={'deadline-changes':'deadline','course-hub':'hub','course-files':'links',desk:'split','scene-themes':'art','course-art':'art','quick-pack':'upload',motion:'living',
  'canvas-nav':'canvasnav','course-nav':'coursemenu','native-appearance':'native','focus-room':'focus','review-deck':'review','grade-impact':'grades','course-search':'search-course'};
 function buildFeatures(){
  if(!featuresAvailable)return;
  const knob=document.querySelector('#enabled + .switch-track')?.innerHTML||'';
  const groups=new Map();
  for(const feature of featureCatalogue){
   let rows=groups.get(feature.group);
   if(!rows){
    const group=document.createElement('fieldset'),legend=document.createElement('legend');
    group.className='feature-group';legend.textContent=feature.group;rows=document.createElement('div');rows.className='rows drawn';
    group.append(legend,rows);$('feature-groups').append(group);groups.set(feature.group,rows);
   }
   const row=document.createElement('label'),name=document.createElement('span'),label=document.createElement('b'),input=document.createElement('input'),track=document.createElement('span');
   row.className='setting-row switch feature-switch';label.textContent=feature.label||feature.name;name.append(label);
   input.type='checkbox';input.id='feature-'+feature.id;input.dataset.feature=feature.id;input.setAttribute('role','switch');input.disabled=true;
   const picture=document.createElement('i');picture.className='addon-art';picture.setAttribute('aria-hidden','true');
   picture.innerHTML=globalThis.ReserveAddonsArt?.icons?.[FEATURE_ART[feature.id]||feature.id]||'';
   track.className='switch-track';track.setAttribute('aria-hidden','true');track.innerHTML=knob;row.append(picture,name,input,track);rows.append(row);featureControls.set(feature.id,input);
   // AI help shows only once its add-on is in and agreed to
   if(feature.id==='ai')row.hidden=true;
   input.addEventListener('change',()=>toggleFeature(feature.id,input.checked));
  }
 }
 function drawFeatures(){
  if(popupClosed)return;
  const effective=new Set(featureReady?Features.resolve(featurePrefs).enabled:[]);
  $('features-panel').setAttribute('aria-busy',String(featureLoading||featurePending>0));
  $('features-value').textContent=featureReady?({full:'Full',lite:'Lite',custom:'Custom'}[featurePrefs.preset]):featureLoading?'Loading…':'Unavailable';
  for(const input of all('[data-feature-preset]')){input.disabled=!featureReady;input.checked=featureReady&&input.value===featurePrefs.preset;}
  for(const [id,input]of featureControls){
    input.disabled=!featureReady;
    input.checked=effective.has(id);
    if(id==='ai'&&input.parentElement)input.parentElement.hidden=!(featureReady&&Features.aiUnlocked?.(featurePrefs));
  }
 }
 async function loadFeatures(){
  if(popupClosed)return;
  if(!featuresAvailable){featureError('Features are unavailable. Reload the extension and try again.');drawFeatures();return;}
  const turn=++featureRevision;featureLoading=true;featureReady=false;featureError();featureStatus('Loading features…');$('features-retry').hidden=true;drawFeatures();
  try{
   const saved=await chrome.storage.local.get(Features.KEY);if(popupClosed||turn!==featureRevision)return;
   featurePrefs=Features.normalize(saved[Features.KEY]);featureSaved=featurePrefs;featureReady=true;featureStatus();
  }catch{if(!popupClosed&&turn===featureRevision){featureStatus();featureError('Could not load features. Try again.');$('features-retry').hidden=false;}}
  finally{if(turn===featureRevision){featureLoading=false;drawFeatures();}}
 }
 function saveFeatures(value){
  if(!featureReady||popupClosed)return;
  const next=Features.normalize(value),turn=++featureRevision;
  $('features-reload').hidden=false;featurePrefs=next;featurePending++;featureError();featureStatus('Saving features…');drawFeatures();
  // One write at a time; keep the same enabled controls and the latest optimistic choice.
  featureWrites=featureWrites.then(async()=>{
   if(popupClosed){featurePending--;return;}
   try{
    await Features.write(next);featureSaved=next;
    if(!popupClosed&&turn===featureRevision){featureError();featureStatus('Saved.');}
   }catch{if(!popupClosed&&turn===featureRevision){featurePrefs=featureSaved;featureStatus();featureError('Could not save features. Your saved choices are still active. Try again.');}}
   finally{featurePending--;drawFeatures();}
  });
  return featureWrites;
 }
 function toggleFeature(id,on){
  if(!featureReady||popupClosed)return;
  // An effective requirement can be switched off: its dependents go with it and are held under it (features.js toggle),
  // and come back when it is switched on again.
  return saveFeatures(Features.toggle(featurePrefs,id,on));
 }
 buildFeatures();$('features-retry').addEventListener('click',loadFeatures);
 for(const input of all('[data-feature-preset]'))input.addEventListener('change',()=>{if(input.checked)saveFeatures({...featurePrefs,preset:input.value});});
 function editor(show=true){$('school-editor').hidden=!show;$('change-school').setAttribute('aria-expanded',String(show));if(show)school.focus();}
 // Values still being saved win over older saved ones, so a finishing save never moves a control back
 // under the keyboard (three quick arrow presses save the third value).
 const pending=new Map();
 let preferencesReady=false;
 function drawPreferences(saved){
  if(popupClosed)return;
  preferencesReady=true;
  const data={...saved};for(const [key,item]of pending)data[key]=item.value;
  const settings=data,pet={enabled:data.pet},name='Biscuit',dark=settings.theme==='dark';
  drawBand(settings);
  document.documentElement.dataset.theme=dark?'dark':'light';
  $('look-value').textContent=(dark?'Dark':'Light')+' · '+({gentle:'lively drawings',still:'still drawings',off:'motion off'}[settings.motion]||'lively drawings');
  for(const input of all('[data-preference]')){
    input.disabled=false;
    if(input.type==='radio')input.checked=input.value===settings[input.dataset.preference];else input.value=settings[input.dataset.preference]??0;
  }
  $('night-art-control').hidden=!dark;$('night-art-value').textContent=(settings.nightArt||0)+'%';
  $('pet-enabled').checked=pet.enabled!==false;$('pet-enabled').disabled=false;
  $('pony-value').textContent=(pet.enabled!==false?'On':'Off')+' · '+name;$('pony-name').textContent=name;
  const art=$('pony-art');if(!art.firstChild)art.innerHTML=ReservePetArt.svg();art.dataset.gear=pet.gear||'full';
  const coat=ReservePetArt.COATS[pet.coat]||ReservePetArt.COATS.oat;
  for(const [part,color]of Object.entries(coat))if(part!=='label')art.style.setProperty('--pet-'+part,color);
  art.style.setProperty('--pet-harness',ReservePetArt.HARNESS[pet.harness]||ReservePetArt.HARNESS.red);
  const mini=document.querySelector('.row-pet');
  if(mini){
    for(const [part,color]of Object.entries(coat))if(part!=='label')mini.style.setProperty('--pet-'+part,color);
    mini.style.setProperty('--pet-harness',ReservePetArt.HARNESS[pet.harness]||ReservePetArt.HARNESS.red);
    mini.classList.toggle('is-off',pet.enabled===false);
  }
 }
 // The band under the header shows the look in use: a scene's own picture, else the house drawing. Until the saved choices
 // arrive it shows the band this popup showed last time on this device, so an opening popup never flashes another one.
 function drawBand(settings){
  const band=$('look-band'),art=band?.querySelector('.band-art'),LAST='ch-popup-band';
  if(!art||popupClosed)return;
  let scene='';
  if(preferencesReady){
   scene=settings?.sceneTheme||'';
   try{localStorage.setItem(LAST,scene);}catch{}
  }else try{scene=localStorage.getItem(LAST)||'';}catch{}
  if(!/^[a-z]{1,24}$/.test(scene))scene='';
  if(band.dataset.scene===scene)return;
  band.dataset.scene=scene;
  let img=art.querySelector('img');
  const house=()=>{img?.remove();band.dataset.look='house';};
  if(!scene){house();return;}
  if(!img){
   img=document.createElement('img');
   img.alt='';
   img.decoding='async';
   img.draggable=false;
   art.append(img);
  }
  band.dataset.look='scene';
  delete img.dataset.in;
  img.onload=()=>{if(band.dataset.scene===scene)img.dataset.in='';};
  img.onerror=()=>{if(band.dataset.scene===scene)house();};
  img.src=chrome.runtime.getURL('themes/'+scene+'/poster.jpg');
 }
 drawBand();
 async function chooseSchool(value){
  let next;
  try{
   const url=new URL(ReserveSchool.address?.(value)??value);
   if(url.protocol!=='https:'||url.username||url.password||url.port)return;
   next=url.origin;
  }catch{return;}
  if(next===origin)return;
  origin=next;$('school-host').textContent=new URL(next).host;
 }
 preferences.subscribe(drawPreferences);preferences.load().then(drawPreferences).catch(()=>notice('Could not load your choices. Try again.',true));
 function drawNav(value){
   const nav=Object.hasOwn(navNames,value)?value:'drawn';
   $('menu-value').textContent=navNames[nav];
   for(const button of all('[data-nav]'))button.setAttribute('aria-pressed',String(button.dataset.nav===nav));
 }
 chrome.storage.local.get(['reserve:enabled','reserve:canvasNav']).then(saved=>{
   enabled.checked=saved['reserve:enabled']!==false;
   enabled.disabled=false;
   drawNav(saved['reserve:canvasNav']);
 }).catch(()=>notice('Could not load settings. Try again.',true));
 const storedChanged=(changes,area)=>{
  if(popupClosed||area!=='local')return;
  if(Object.keys(changes).some(key=>key===PACKS_KEY||key.startsWith('reserve:market-media:')&&key.endsWith(':packs'))&&lastRow?.dataset.detail==='addons'&&!$('detail-view').hidden&&!packPending.size)
    void refreshInstalled();
  if(changes['reserve:canvasNav'])drawNav(changes['reserve:canvasNav'].newValue);if(changes['reserve:enabled'])enabled.checked=changes['reserve:enabled'].newValue!==false;
  if(changes['reserve:dark-pages']){darkTurn++;darkPages=changes['reserve:dark-pages'].newValue==='dark'?'dark':'light';drawDark();}
  if(featuresAvailable&&changes[Features.KEY]&&!featurePending){
   const next=Features.normalize(changes[Features.KEY].newValue);
   if(!featureReady||JSON.stringify(next)!==JSON.stringify(featurePrefs)){
    featureRevision++;featureLoading=false;featurePrefs=next;featureSaved=next;featureReady=true;featureError();featureStatus();$('features-retry').hidden=true;drawFeatures();
   }
  }
 };
 chrome.storage.onChanged.addListener(storedChanged);
 loadFeatures();
 enabled.addEventListener('change',async()=>{
   enabled.disabled=true;
   try{
     await chrome.storage.local.set({'reserve:enabled':enabled.checked});
     notice('Saved.');
   }catch{enabled.checked=!enabled.checked;notice('Could not save. Try again.',true);}finally{enabled.disabled=false;}
 });
 function openDetail(row){
  if(row.hidden)return;
  lastRow=row;$('main-view').hidden=true;$('detail-view').hidden=false;$('detail-title').textContent=titles[row.dataset.detail];
  for(const panel of all('[data-panel]'))panel.hidden=panel.dataset.panel!==row.dataset.detail;
  if(row.dataset.detail==='addons')void refreshInstalled();
  $('back').focus();
 }
 for(const row of all('[data-detail]'))row.addEventListener('click',()=>openDetail(row));
 // (asked for from a page, market-worker.js: the popup opens on that panel; Deadline alerts draws its own, popup-alerts.js)
 chrome.storage.local.get(PANEL_HINT).then(async saved=>{
  const hint=saved?.[PANEL_HINT];
  if(hint===undefined||popupClosed)return;
  await chrome.storage.local.remove(PANEL_HINT);
  if(typeof hint?.panel!=='string'||!/^[a-z]+$/.test(hint.panel)||!Number.isFinite(hint.at)||Date.now()-hint.at<0||Date.now()-hint.at>15000)return;
  if(hint.panel==='alerts'){globalThis.ReservePopupWants='alerts';globalThis.ReservePopupAlerts?.open();return;}
  const row=document.querySelector('[data-detail="'+hint.panel+'"]');
  if(row)openDetail(row);
 }).catch(()=>{});
 function back(){if($('detail-view').hidden)return;$('detail-view').hidden=true;$('main-view').hidden=false;(lastRow&&!lastRow.hidden?lastRow:$('open')).focus();}
 $('back').addEventListener('click',back);// (on the first page Escape is the browser's: it closes the popup)
 document.addEventListener('keydown',event=>{if(event.key==='Escape'&&!$('detail-view').hidden){event.preventDefault();back();}});
 for(const button of all('[data-nav]'))button.addEventListener('click',async()=>{
  // Saves are short and queued; the control stays enabled so keyboard focus never drops.
  button.setAttribute('aria-busy','true');
  try{
    await chrome.storage.local.set({'reserve:canvasNav':button.dataset.nav});
    drawNav(button.dataset.nav);
    notice('Saved.');
  }catch{notice('Could not save. Try again.',true);}finally{button.removeAttribute('aria-busy');}
 });
 async function savePreference(input,patch){
  if(popupClosed)return;
  for(const [key,value]of Object.entries(patch))pending.set(key,{count:(pending.get(key)?.count||0)+1,value});
  input.setAttribute('aria-busy','true');let failed=false;
  try{await preferences.set(patch);if(!popupClosed)notice('Saved.');}catch{failed=true;if(!popupClosed)notice('Could not save. Try again.',true);}
  finally{for(const key of Object.keys(patch)){const item=pending.get(key);if(item&&--item.count<=0)pending.delete(key);}input.removeAttribute('aria-busy');}
  if(failed||!pending.size)drawPreferences(preferences.get());
 }
 for(const input of all('[data-preference]'))input.addEventListener('change',()=>savePreference(input,{[input.dataset.preference]:input.type==='range'?Number(input.value):input.value}));
 $('night-art').addEventListener('input',()=>{$('night-art-value').textContent=$('night-art').value+'%';});
 $('pet-enabled').addEventListener('change',()=>savePreference($('pet-enabled'),{pet:$('pet-enabled').checked}));
 async function loadSites(){
  const sites=await ReserveSchool.list(),list=$('sites');list.replaceChildren();
  for(const site of sites){
   const item=document.createElement('li'),name=document.createElement('span'),remove=document.createElement('button');
   name.textContent=new URL(site).host;remove.type='button';remove.textContent='Remove';remove.setAttribute('aria-label','Remove '+name.textContent);
   remove.addEventListener('click',async()=>{
     remove.disabled=true;
     try{
       await ReserveSchool.remove(site);
       notice('Removed. Canvas Harness no longer runs on '+name.textContent+'.');
       await loadSites();
     }catch{notice('Could not remove that site. Try again.',true);remove.disabled=false;}
   });
   item.append(name,remove);list.append(item);
  }
  list.hidden=!sites.length;
 }
 loadSites().then(()=>chrome.tabs.query({active:true,currentWindow:true})).then(async tabs=>{
  const active=tabs?.[0]?.url,saved=await ReserveSchool.saved();
  school.value=ReserveSite.supported(active)?new URL(active).origin:saved||(!publicBuild?ReserveSite.origin():'');
  if(school.value)await chooseSchool(school.value);
 }).catch(()=>notice('Could not load your Canvas address.',true));
 $('change-school').addEventListener('click',()=>editor($('school-editor').hidden));
 school.addEventListener('change',()=>chooseSchool(school.value));
 async function openCanvas(settings=false){
  try{
   // Call directly in the user gesture: custom-site permission must precede any await.
   const result=await ReserveSchool.open(school.value,{settings,onAsk:host=>notice('Your browser will ask to allow '+host+'.')});
   if(result.message)notice(result.message,!result.ok);
   if(!result.ok){editor();school.focus();}else{await chooseSchool(school.value);await loadSites();}
  }catch{notice('Could not open Canvas. Check the address and try again.',true);editor();}
 }
 // Canvas access can be switched off in the browser (Firefox: the add-on's own page; Chrome: its site access). The row that
 // asks for it back shows only then: every school of instructure.com is allowed, or the student's own one is ("only on this
 // site" is enough). The question goes out with the press itself, so what it asks for is ready before: after any wait the
 // browser would not ask.
 {
  const every={origins:manifest.host_permissions||[]},row=$('canvas-access');let ask=every;
  const allowed=async access=>await chrome.permissions.contains(access)!==false;
  const drawAccess=async()=>{
   let has=true;
   try{
    const school=await ReserveSchool.saved(),own=school?{origins:[school+'/*']}:null;ask=own||every;
    has=await allowed(every)||!!own&&await allowed(own);
   }catch{}
   if(!popupClosed&&row)row.hidden=has;
  };
  $('allow-canvas')?.addEventListener('click',()=>{
   Promise.resolve(chrome.permissions.request(ask)).then(async given=>{
    if(!given)return;
    const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
    if(tab&&ReserveSite.supported(tab.url))await chrome.tabs.reload(tab.id);
   }).catch(()=>notice('Could not ask for Canvas access. Try again.',true)).then(drawAccess);
  });
  try{chrome.permissions.onAdded?.addListener(drawAccess);chrome.permissions.onRemoved?.addListener(drawAccess);}catch{}
  drawAccess();
 }
 $('open').addEventListener('click',()=>openCanvas());
 $('school-editor').addEventListener('submit',event=>{event.preventDefault();openCanvas();});
 // (Make it yours comes up by itself once the dashboard is drawn: content.js openAppearance)
 $('open-studio').addEventListener('click',()=>openCanvas(true));
 $('reload-extension').addEventListener('click',()=>chrome.runtime.reload());
 // Canvas's pages in the dark (dark-pages.js) is the Theme's third choice, Dark: its own setting on this device, so the look
 // under it (Canvas original or Light) is kept; the Canvas tab in front follows at once (its own copy of the choice).
 const DARK_PAGES='reserve:dark-pages',themeSelect=document.querySelector('[data-native="theme"]');let darkPages='light',nativeReady=false,darkTurn=0;
 const nativeLine=prefs=>darkPages==='dark'?'Dark':prefs.theme==='original'?'Canvas’s own look':'Light · '+(prefs.readingWidth==='full'?'full width':'comfortable');
 const themeValue=prefs=>darkPages==='dark'?'dark':['system','dark'].includes(prefs.theme)?'light':prefs.theme;
 const appearance=ReserveNativeAppearance.create({adapter:ReserveNativePage.browserAdapter(),media:matchMedia('(prefers-color-scheme: dark)'),apply:prefs=>{
  nativeReady=true;
  for(const select of all('[data-native]')){select.value=select.dataset.native==='theme'?themeValue(prefs):prefs[select.dataset.native];select.disabled=false;}
  $('native-value').textContent=nativeLine(prefs);
 },onError:error=>notice(error.message||'Appearance could not load.',true)});
 appearance.start().catch(error=>{if(error.code!=='cancelled')notice('Appearance could not load.',true);});
 const drawDark=()=>{if(!nativeReady)return;const prefs=appearance.get();if(themeSelect)themeSelect.value=themeValue(prefs);$('native-value').textContent=nativeLine(prefs);};
 // (a choice made, or a change heard, while this first read is on its way is the newer one)
 {
   const asked=darkTurn;
   chrome.storage.local.get(DARK_PAGES).then(saved=>{if(popupClosed||asked!==darkTurn)return;darkPages=saved?.[DARK_PAGES]==='dark'?'dark':'light';drawDark();}).catch(()=>{});
 }
 async function chooseDark(next){
  darkTurn++;await chrome.storage.local.set({[DARK_PAGES]:next});darkPages=next;
  // every frame of the tab in front (a live assignment pane in a split has its own copy); the page alone where that is refused
  try{
    const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
    if(tab?.id!=null&&ReserveSite.supported(tab.url)){
      const tell=target=>chrome.scripting.executeScript({target,func:v=>{globalThis.ReserveDarkPages?.set?.(v);},args:[next]});
      await tell({tabId:tab.id,allFrames:true}).catch(()=>tell({tabId:tab.id}));
    }
  }catch{}
 }
 // (the Theme's choice is read once: an update drawn while it saves may put the select back)
 const saveNative=select=>{
   if(select.dataset.native!=='theme')return appearance.set({[select.dataset.native]:select.value});
   const chosen=select.value;
   return chooseDark(chosen==='dark'?'dark':'light').then(()=>chosen==='dark'?undefined:appearance.set({theme:chosen}));
 };
 for(const select of all('[data-native]'))
   select.addEventListener('change',()=>{
     select.disabled=true;
     saveNative(select).then(()=>{drawDark();notice('Saved.');}).catch(error=>{
       select.value=select.dataset.native==='theme'?themeValue(appearance.get()):appearance.get()[select.dataset.native];
       drawDark();
       notice(error.message||'Appearance could not save.',true);
     }).finally(()=>{
       select.disabled=false;
     });
   });
 window.addEventListener('pagehide',()=>{
   popupClosed=true;
   appearance.destroy();
   preferences?.destroy();
   chrome.storage.onChanged.removeListener(storedChanged);
   clearTimeout(statusTimer);
 },{once:true});
})();
