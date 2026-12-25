'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),{webcrypto:crypto}=require('node:crypto'),{fixture}=require('./dashboard-heading-fixture.cjs'),{settle}=require('./contributor-fixture.cjs');
const art=require('../extension/custom-art.js'),media=require('../extension/media-store.js'),kits=require('../extension/custom-kits.js'),custom=require('../extension/customization-model.js');
function adapter(){let state={media:[],kits:[]};return {async transact(fn,write){const next=structuredClone(state),out=fn(next);if(write)state=next;return out;}};}
test('dashboard saves, uses and removes a portable kit while preserving course data',async t=>{
 const owner={accountId:'42',origin:'https://school.instructure.com'},local=media.createStore(owner,{adapter:adapter()}),banner=art.importSVG('<svg><rect width="20" height="10" fill="red"/></svg>','Mine.svg');let context;
 const h=fixture({setup({env,store}){
  store.owner=owner;Object.assign(store.get().settings,{accent:'#123abc',font:'serif',bannerSize:'large',overviewArt:{bannerArt:banner},coursePrefs:{'10':{name:'My chemistry',color:'#123456'}}});
  env.structuredClone=structuredClone;env.ReserveCustomArt=art;env.ReserveCustomization=custom;env.ReserveCustomKits=kits;env.ReserveMedia={...media,createStore:()=>local,createController:()=>({sync(){},destroy(){}})};
  env.ReserveCustomizeUI={render(c){context=c;return '<div class="rd-appearance"><div class="t-acc-panel"><div class="t-acc-panel-inner"><input data-rd-field="kit-name"><button data-rd-action="kit-save" data-id="all">Save as kit</button>'+(c.customKits||[]).map(kit=>['use','remove'].map(action=>'<button data-rd-action="kit-'+action+'" data-id="10" data-kit="'+kit.id+'">'+action+'</button>').join('')).join('')+'</div></div></div>';}};
 }});t.after(()=>h.dashboard.destroy());
 const name=h.container.querySelector('[data-rd-field="kit-name"]');name.value='My kit';h.container.events.get('input')({target:name});h.click('kit-save');await settle();h.tick(0);await settle();h.tick(0);
 const saved=await local.listKits();assert.equal(saved.length,1);assert.equal(saved[0].name,'My kit');assert.equal(saved[0].accent,'#123abc');assert.equal(saved[0].font,'serif');assert.equal(saved[0].appearance.bannerArt.svg,banner.svg);assert.equal(context.customizeBusy,false);assert.equal(context.customizeStatus,'');
 await h.store.update(data=>{Object.assign(data.settings,{accent:'clay',font:'system',bannerSize:'compact'});});h.tick(0);h.click('kit-use',{id:'10'});await settle();h.tick(0);
 const s=h.store.get().settings;assert.equal(s.coursePrefs['10'].name,'My chemistry');assert.equal(s.coursePrefs['10'].color,'#123456');assert.equal(s.coursePrefs['10'].bannerArt.svg,banner.svg);assert.equal(s.accent,'#123abc');assert.equal(s.font,'serif');assert.equal(s.bannerSize,'large');
 h.click('kit-remove',{id:'10'});await settle();h.tick(0);assert.deepEqual(await local.listKits(),[]);assert.equal(h.store.get().settings.coursePrefs['10'].bannerArt.svg,banner.svg);
});

// A kit that is removed, and the picture an older build saved for a course, are held for one Undo like the other resets of this part.
const plain=v=>JSON.parse(JSON.stringify(v));
function kitPage(t){
 const owner={accountId:'42',origin:'https://school.instructure.com'},local=media.createStore(owner,{adapter:adapter(),readUsed:()=>media.referenced(h.store.get().settings)}),photo=n=>({asset:{mediaId:crypto.randomUUID(),name:n+'.webp',type:'image/webp',kind:'image',width:1200,height:600,palette:['#123456','#654321','#abcdef']},blob:new Blob([n],{type:'image/webp'})});
 let context;const h=fixture({setup({env,store}){
  store.owner=owner;env.structuredClone=structuredClone;env.crypto=crypto;env.ReserveCustomArt=art;env.ReserveCustomization=custom;env.ReserveCustomKits=kits;env.ReserveMedia={...media,createStore:()=>local,createController:()=>({sync(){},destroy(){}})};
  env.ReserveCustomizeUI={render(c){context=c;return '<div class="rd-appearance"><div class="t-acc-panel"><div class="t-acc-panel-inner">'+'</div></div></div>';}};
 }});t.after(()=>h.dashboard.destroy());
 const flush=async()=>{for(let i=0;i<4;i++){await settle();h.tick(0);}};
 const press=(action,data={})=>{const button=h.document.createElement('button');Object.assign(button.dataset,{rdAction:action},data);h.container.events.get('click')({target:button,detail:0,preventDefault(){},stopPropagation(){}});};
 return {h,local,photo,flush,press,context:()=>context,settings:()=>h.store.get().settings};
}
test('a removed kit comes back with Undo, itself and its pictures, under its own name and id',async t=>{
 const p=kitPage(t),{h,local}=p,shot=p.photo('one');
 await local.putMany([shot]);await h.store.update(d=>{Object.assign(d.settings,{accent:'ocean',font:'serif',bannerSize:'large',overviewArt:{bannerArt:shot.asset}});});
 const name=h.document.createElement('input');name.dataset.rdField='kit-name';name.value='Ocean';h.container.events.get('input')({target:name});p.press('kit-save',{id:'all'});await p.flush();const [kit]=await local.listKits();assert.equal(kit.name,'Ocean');
 await h.store.update(d=>{delete d.settings.overviewArt;});await p.flush();
 p.press('kit-remove',{kit:kit.id,id:'10'});await p.flush();assert.deepEqual(await local.listKits(),[]);assert.equal(p.context().kitUndo,true);
 // (another upload meanwhile drops nothing: the pictures of the kit are held)
 await local.putMany([p.photo('later')],{});assert.ok(await local.get(shot.asset.mediaId));
 p.press('kit-undo');await p.flush();const back=await local.listKits();assert.equal(back.length,1);assert.deepEqual(plain(back[0]),plain(kit));assert.equal(await (await local.get(shot.asset.mediaId)).blob.text(),'one');assert.equal(p.context().kitUndo,false);assert.equal(p.context().customKits.length,1);assert.equal(p.context().customizeStatus,'Kit put back.');assert.equal(p.context().customizeBusy,false);
 p.press('kit-undo');await p.flush();assert.equal((await local.listKits()).length,1,'one Undo for one removal');
});
test('a kit that cannot be removed stays, the reason is said, and there is nothing to undo',async t=>{
 const p=kitPage(t),{h,local}=p,remove=local.removeKit,name=h.document.createElement('input');name.dataset.rdField='kit-name';name.value='Ocean';h.container.events.get('input')({target:name});p.press('kit-save',{id:'all'});await p.flush();const [kit]=await local.listKits();
 local.removeKit=async()=>{throw Error('Sign in to Canvas.');};
 p.press('kit-remove',{kit:kit.id,id:'10'});await p.flush();assert.equal((await local.listKits()).length,1);assert.equal(p.context().customizeStatus,'Sign in to Canvas.');assert.equal(p.context().kitUndo,false);assert.equal(p.context().customizeBusy,false);
 local.removeKit=remove;p.press('kit-remove',{kit:kit.id,id:'10'});await p.flush();assert.equal((await local.listKits()).length,0);assert.equal(p.context().customizeStatus,'');assert.equal(p.context().kitUndo,true);
});
test('the saved picture of a course from an older build: Remove image has an Undo of its own',async t=>{
 const p=kitPage(t),{h}=p,image='data:image/png;base64,aGVsbG8=',banner=art.importSVG('<svg><rect width="20" height="10" fill="red"/></svg>','Mine.svg');await h.store.update(d=>{d.settings.coursePrefs={10:{name:'Chem',image,bannerArt:banner}};});await p.flush();
 p.press('legacy-image-remove',{id:'10'});await p.flush();assert.equal(p.settings().coursePrefs['10'].image,undefined);assert.deepEqual(plain(p.context().artUndo),{10:['image']});
 p.press('art-remove',{id:'10',kind:'banner'});await p.flush();assert.equal(p.settings().coursePrefs['10'].bannerArt,undefined);
 p.press('art-undo',{id:'10',key:'image'});await p.flush();assert.equal(p.settings().coursePrefs['10'].image,image,'its own Undo gives back that, not the newest thing');assert.equal(p.settings().coursePrefs['10'].bannerArt,undefined);
 p.press('legacy-image-remove',{id:'10'});await p.flush();p.press('art-undo',{id:'10'});await p.flush();assert.equal(p.settings().coursePrefs['10'].bannerArt.name,'Mine.svg','and the Undo of the artwork gives back the artwork');assert.equal(p.settings().coursePrefs['10'].image,undefined);
});
