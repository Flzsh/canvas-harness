/*! @preserve Canvas Harness original creator: Flzsh. Project: org.flzsh.canvas-harness. */
// The first screen. One thing is asked: the school's Canvas address. It is filled in already when a Canvas tab is open
// or an address was chosen before. "Open my Canvas" asks the browser for a school's own address (the browser's own
// prompt), leaves the first run's note (first-run.js finds it on the dashboard), walks up to the canvas and goes to
// Canvas in this same tab: the studio is there again, with the student's page on the canvas.
(function(){
 'use strict';
 const A=globalThis.ReserveFirstRunArt,Lay=globalThis.ReserveFirstRunLayout,School=globalThis.ReserveSchool,Site=globalThis.ReserveSite;
 const $=id=>document.getElementById(id);
 const studio=$('studio'),cam=$('cam'),form=$('school-form'),field=$('school-url'),go=$('school-go'),status=$('school-status');
 if(!A||!Lay||!studio||!cam||!form)return;
 const svg=(vb,body,extra='')=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb.join(' ')}" aria-hidden="true" focusable="false"${extra}>${body}</svg>`;
 const [CX,CY]=A.can,F=A.first;
 let leaving=false,hadSchool=false,L=null;
 const DONE='reserve:first-run-done';
 const reduced=()=>{try{return matchMedia('(prefers-reduced-motion: reduce)').matches;}catch{return false;}};
 const T=(x,y,s)=>`translate(${x.toFixed(2)}px,${y.toFixed(2)}px) scale(${s.toFixed(5)})`;

 // ---- the drawing
 $('room').innerHTML=svg([0,0,A.W,A.H],A.room+A.front);$('pony').innerHTML=svg([0,0,A.W,A.H],A.pony);
 const farBench=$('far-bench');farBench.innerHTML=svg([0,A.bt-14,A.W,A.H-A.bt+14],A.bench);
 Object.assign(farBench.style,{left:'0px',top:(A.bt-14)+'px',width:A.W+'px',height:(A.H-A.bt+14)+'px'});
 for(const [id,it,x] of [['sketchbook',F.sketchbook,214],['tea',F.tea,1330]]){
  const el=$(id);
  el.innerHTML=svg(it.vb,it.svg);
  Object.assign(el.style,{left:(x+it.vb[0])+'px',top:(A.bt+it.vb[1])+'px',width:it.vb[2]+'px',height:it.vb[3]+'px'});
 }
 go.innerHTML=svg(F.open.vb,F.open.svg);$('school-line').innerHTML=svg(F.line.vb,F.line.svg,' preserveAspectRatio="none"');$('school-lock').innerHTML=svg(F.lock.vb,F.lock.svg);
 Object.assign(form.style,{left:(CX+F.at[0])+'px',top:(CY+F.at[1])+'px'});
 const nearBench=$('near-bench'),nearTier=$('near-tier');
 nearBench.innerHTML=svg([0,A.bt-14,A.W,A.H-A.bt+14],A.bench,' preserveAspectRatio="xMidYMin slice"');nearTier.innerHTML=svg([0,-14,A.W,204],A.tier,' preserveAspectRatio="xMidYMin slice"');

 function place(){
  if(leaving)return;
  L=Lay.far(A,window.innerWidth,window.innerHeight);cam.style.transform=T(L.tx,L.ty,L.s);
  // the near bench waits below the window until the walk
  for(const el of [nearBench,nearTier])el.style.transform=`translateY(${window.innerHeight}px)`;
  studio.classList.add('ready');
 }
 place();window.addEventListener('resize',place);

 // ---- the address: what is known already is filled in
 const shown=origin=>{try{return new URL(origin).host;}catch{return '';}};
 const typed=()=>{const text=field.value.trim();return !text||/^[a-z][a-z0-9+.-]*:\/\//i.test(text)?text:'https://'+text;};
 async function known(){
  try{const saved=await School.saved();if(saved){hadSchool=true;return saved;}}catch{}
  try{
   const tabs=await chrome.tabs.query({url:'https://*.instructure.com/*'});
   const hit=tabs.filter(tab=>tab.url&&Site.supported(tab.url)).sort((a,b)=>(b.lastAccessed||0)-(a.lastAccessed||0))[0];
   if(hit)return new URL(hit.url).origin;
  }catch{}
  return '';
 }
 // The field has the focus from the start. When an address is known it is filled in and the button takes the focus,
 // unless the student is already typing: what they type is never moved away from.
 let typing=false;
 field.addEventListener('input',()=>{typing=true;status.textContent='';});
 field.focus({preventScroll:true});
 known().then(origin=>{if(!origin||leaving||typing||field.value)return;field.value=shown(origin);go.focus({preventScroll:true});}).catch(()=>{});

 // ---- Open my Canvas
 function walk(){
  // up to the canvas: the same view the studio has on the Canvas page, so the next page begins where this one ends
  const N=Lay.near(A,window.innerWidth,window.innerHeight),kb=Math.max(N.k,N.vw/A.W),vh=N.vh;
  for(const [el,y,h] of [[nearBench,N.yb,A.H-A.bt+14],[nearTier,N.yt,204]])
   Object.assign(el.style,{left:((N.vw-A.W*kb)/2).toFixed(1)+'px',top:(y-14*kb).toFixed(1)+'px',width:(A.W*kb).toFixed(1)+'px',height:(h*kb).toFixed(1)+'px'});
  nearTier.hidden=N.rows!==2;form.style.pointerEvents='none';
  // (on the way the canvas takes the window's own shape, as it has it on the Canvas page: its face grows or sinks, its ledge follows)
  const to=Lay.shape(A,N.f),faces=[...document.querySelectorAll('#room .cface,#room .cshade')],ledges=[...document.querySelectorAll('#room .cledge')];
  const reshape=ms=>{
   for(const el of [...faces,...ledges])el.style.transition=ms?`transform ${ms}ms cubic-bezier(.6,0,.2,1)`:'none';
   for(const el of faces)el.style.transform=to.face;
   for(const el of ledges)el.style.transform=to.ledge;
  };
  if(reduced()||!cam.animate){
   form.style.visibility='hidden';
   reshape(0);
   cam.style.transform=T(N.tx,N.ty,N.s);
   for(const el of [nearBench,nearTier])el.style.transform='none';
   return Promise.resolve();
  }
  const ease='cubic-bezier(.6,0,.2,1)';reshape(780);
  form.animate([{opacity:1},{opacity:0}],{duration:180,easing:'ease-out',fill:'forwards'});
  for(const el of [nearBench,nearTier])
   el.animate([{transform:`translateY(${Math.round(vh-N.yt+40)}px)`},{transform:'translateY(0)'}],{duration:420,delay:360,easing:'cubic-bezier(.2,.9,.3,1)',fill:'both'});
  return cam.animate([{transform:T(L.tx,L.ty,L.s)},{transform:T(N.tx,N.ty,N.s)}],{duration:780,easing:ease,fill:'forwards'}).finished.catch(()=>{});
 }
 async function open(event){
  event.preventDefault();if(leaving||go.getAttribute('aria-busy')==='true')return;
  const text=typed();if(!text){status.textContent='Type your school’s Canvas address, such as school.instructure.com.';field.focus();return;}
  go.setAttribute('aria-busy','true');status.textContent='';
  let result;
  // (nothing is awaited before this call: the browser shows its permission prompt only for the student's own press)
  try{result=await School.open(text,{defer:true,onAsk:host=>{status.textContent='Your browser is asking to allow Canvas Harness on '+host+'.';}});}
  catch(error){result={ok:false,message:String(error?.message||error||'Could not open Canvas. Try again.')};}
  if(!result?.ok){go.setAttribute('aria-busy','false');status.textContent=result?.message||'Could not open Canvas. Try again.';field.focus();return;}
  leaving=true;status.textContent='';
  // (the first run comes once: when one has ended its done record is there, and this page then only opens Canvas, with
  //  no note and no flag, so the first run is not shown again)
  let done=false;try{done=!!(await chrome.storage.local.get(DONE))?.[DONE];}catch{}
  if(!done)try{await chrome.storage.local.set({'reserve:first-run':{at:Date.now(),fresh:!hadSchool}});}catch{}
  await walk();
  location.assign(new URL(done?'/':'/?reserve=welcome',result.origin).href);
 }
 form.addEventListener('submit',open);
})();
