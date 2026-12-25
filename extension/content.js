/*! @preserve Canvas Harness original creator: Flzsh. Project: org.flzsh.canvas-harness. Third-party components retain their respective attribution. */
if(typeof module==='object'&&module.exports&&!globalThis.ReserveSite)require('./site.js');
// Adapted from Gary Wu's pull request #47 to Canvas Harness.
(function(){
  'use strict';
  const feature=id=>!globalThis.ReserveFeatures||globalThis.ReserveFeatures.enabled(id);
  if(window.top!==window&&globalThis.ReserveSite?.pane?.()!==true)return;
  // Edge runs the scripts the worker registers (this one) and the manifest's own (site.js, startup.js, feature-loader.js)
  // in no fixed order: after a browser restart this file can run first. Wait a task for them instead of failing.
  let tries=0,ranFirst=false;
  (function boot(){
  if(!globalThis.ReserveSite){ranFirst=true;if(++tries<=80)setTimeout(boot,tries<4?0:25);else console.warn('Canvas Harness: its page scripts did not load; reload Canvas.');return;}
  if(globalThis.ReserveSite.vanillaPage(location)||globalThis.ReserveContentStarted||document.getElementById('reserve-companion-dock'))return;
  globalThis.ReserveContentStarted=true;
  // AN UPDATE UNDER AN OPEN TAB. When Canvas Harness is updated or reloaded while a Canvas tab stays open, this copy keeps running
  // in the page but has lost its extension (chrome.runtime.id is gone): what lives in the extension's own frames (Soul Passage's
  // band and land) stands still or is gone, and nothing can be read or saved. As soon as that is seen (a look every 10 s while the
  // tab is in view, the tab shown again, a press or a key), the tab loads the new version: by itself on Canvas Harness's own page
  // when nothing is being written there; a slip asks first where something is (text typed on this page, a field being written in)
  // and on Canvas's own pages (a quiz, a discussion, a video or an embedded tool may be under way there, which a reload would
  // lose). UPDATE_REFRESH 'auto' is that; 'ask' puts the slip everywhere.
  const UPDATE_REFRESH='auto';
  (function updateWatch(){
   const had=(()=>{try{return !!globalThis.chrome?.runtime?.id;}catch{return false;}})();if(!had)return;
   const gone=()=>{try{return !globalThis.chrome?.runtime?.id;}catch{return true;}};
   let typed=false,asked=false,slip=null,timer=0;
   const field=el=>
     !!el&&
       (el.isContentEditable||
         el.tagName==='TEXTAREA'||
         el.tagName==='SELECT'||
         el.tagName==='IFRAME'||
         el.tagName==='INPUT'&&!/^(button|submit|reset|checkbox|radio|range|color|file|image|hidden)$/i.test(el.type||''));
   document.addEventListener?.('input',event=>{const at=event.composedPath?.()[0]||event.target;if(field(at))typed=true;},true);
   const own=location.pathname==='/'||/^\/dashboard\/?$/.test(location.pathname);
   const writing=()=>{if(typed||!own)return true;let el=document.activeElement;while(el?.shadowRoot?.activeElement)el=el.shadowRoot.activeElement;return field(el);};
   function ask(){
    if(asked)return;asked=true;
    const host=document.createElement('div');host.id='reserve-update-slip';const root=host.attachShadow({mode:'open'});
    root.innerHTML=[
     '<style>:host{all:initial}',
     '.s{position:fixed;right:22px;bottom:22px;z-index:2147483646;box-sizing:border-box;max-width:300px;padding:18px 20px 15px;color:#141413;font:13.5px/1.45 "Segoe UI",system-ui,sans-serif;isolation:isolate;transform:rotate(-.6deg)}',
     '.s::before,.s::after,.s>i{content:"";position:absolute;inset:0;box-sizing:border-box;border:18px solid transparent;pointer-events:none}',
     '.s>i{z-index:-3;translate:3px 4px;background:rgb(20 20 19/.12);-webkit-mask-box-image:url("data:image/svg+xml,%3Csvg%20xmlns%3D%27http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%27%20width%3D%2790%27%20height%3D%2790%27%20viewBox%3D%270%200%2090%2090%27%3E%3Cpath%20d%3D%27M20%202%20C27%201.2%2062.99999999999999%202.4%2070%201.5%20Q88.5%201.7%2088.7%2020%20C88.8%2031.499999999999996%2088%2062.99999999999999%2088.5%2070%20Q88.4%2088.4%2070%2088.19999999999999%20C59.400000000000006%2088.1%2029.700000000000003%2088.9%2020%2088.4%20Q1.6%2088.5%201.9%2070%20C1.9%2059.400000000000006%201.2%2029.700000000000003%201.6%2020%20Q1.7%201.5%2020%202%20Z%27%20fill%3D%27%23000%27%2F%3E%3C%2Fsvg%3E") 30 stretch;mask-border:url("data:image/svg+xml,%3Csvg%20xmlns%3D%27http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%27%20width%3D%2790%27%20height%3D%2790%27%20viewBox%3D%270%200%2090%2090%27%3E%3Cpath%20d%3D%27M20%202%20C27%201.2%2062.99999999999999%202.4%2070%201.5%20Q88.5%201.7%2088.7%2020%20C88.8%2031.499999999999996%2088%2062.99999999999999%2088.5%2070%20Q88.4%2088.4%2070%2088.19999999999999%20C59.400000000000006%2088.1%2029.700000000000003%2088.9%2020%2088.4%20Q1.6%2088.5%201.9%2070%20C1.9%2059.400000000000006%201.2%2029.700000000000003%201.6%2020%20Q1.7%201.5%2020%202%20Z%27%20fill%3D%27%23000%27%2F%3E%3C%2Fsvg%3E") 30 stretch}',
     '.s::before{z-index:-2;background:#FFFDF8;-webkit-mask-box-image:url("data:image/svg+xml,%3Csvg%20xmlns%3D%27http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%27%20width%3D%2790%27%20height%3D%2790%27%20viewBox%3D%270%200%2090%2090%27%3E%3Cpath%20d%3D%27M20%202%20C27%201.2%2062.99999999999999%202.4%2070%201.5%20Q88.5%201.7%2088.7%2020%20C88.8%2031.499999999999996%2088%2062.99999999999999%2088.5%2070%20Q88.4%2088.4%2070%2088.19999999999999%20C59.400000000000006%2088.1%2029.700000000000003%2088.9%2020%2088.4%20Q1.6%2088.5%201.9%2070%20C1.9%2059.400000000000006%201.2%2029.700000000000003%201.6%2020%20Q1.7%201.5%2020%202%20Z%27%20fill%3D%27%23000%27%2F%3E%3C%2Fsvg%3E") 30 stretch;mask-border:url("data:image/svg+xml,%3Csvg%20xmlns%3D%27http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%27%20width%3D%2790%27%20height%3D%2790%27%20viewBox%3D%270%200%2090%2090%27%3E%3Cpath%20d%3D%27M20%202%20C27%201.2%2062.99999999999999%202.4%2070%201.5%20Q88.5%201.7%2088.7%2020%20C88.8%2031.499999999999996%2088%2062.99999999999999%2088.5%2070%20Q88.4%2088.4%2070%2088.19999999999999%20C59.400000000000006%2088.1%2029.700000000000003%2088.9%2020%2088.4%20Q1.6%2088.5%201.9%2070%20C1.9%2059.400000000000006%201.2%2029.700000000000003%201.6%2020%20Q1.7%201.5%2020%202%20Z%27%20fill%3D%27%23000%27%2F%3E%3C%2Fsvg%3E") 30 stretch}',
     '.s::after{z-index:-1;background:#141413;-webkit-mask-box-image:url("data:image/svg+xml,%3Csvg%20xmlns%3D%27http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%27%20width%3D%2790%27%20height%3D%2790%27%20viewBox%3D%270%200%2090%2090%27%3E%3Cpath%20d%3D%27M20%202%20C27%201.2%2062.99999999999999%202.4%2070%201.5%20Q88.5%201.7%2088.7%2020%20C88.8%2031.499999999999996%2088%2062.99999999999999%2088.5%2070%20Q88.4%2088.4%2070%2088.19999999999999%20C59.400000000000006%2088.1%2029.700000000000003%2088.9%2020%2088.4%20Q1.6%2088.5%201.9%2070%20C1.9%2059.400000000000006%201.2%2029.700000000000003%201.6%2020%20Q1.7%201.5%2020%202%20Z%27%20fill%3D%27none%27%20stroke%3D%27%23000%27%20stroke-width%3D%271.7%27%20stroke-linejoin%3D%27round%27%2F%3E%3C%2Fsvg%3E") 30 stretch;mask-border:url("data:image/svg+xml,%3Csvg%20xmlns%3D%27http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%27%20width%3D%2790%27%20height%3D%2790%27%20viewBox%3D%270%200%2090%2090%27%3E%3Cpath%20d%3D%27M20%202%20C27%201.2%2062.99999999999999%202.4%2070%201.5%20Q88.5%201.7%2088.7%2020%20C88.8%2031.499999999999996%2088%2062.99999999999999%2088.5%2070%20Q88.4%2088.4%2070%2088.19999999999999%20C59.400000000000006%2088.1%2029.700000000000003%2088.9%2020%2088.4%20Q1.6%2088.5%201.9%2070%20C1.9%2059.400000000000006%201.2%2029.700000000000003%201.6%2020%20Q1.7%201.5%2020%202%20Z%27%20fill%3D%27none%27%20stroke%3D%27%23000%27%20stroke-width%3D%271.7%27%20stroke-linejoin%3D%27round%27%2F%3E%3C%2Fsvg%3E") 30 stretch}',
     '.s>u{position:absolute;left:50%;top:-8px;width:62px;height:17px;margin-left:-31px;background:rgb(212 162 127/.82);transform:rotate(2deg)}',
     'b{display:block;font:700 16px/1.25 Literata,Georgia,"Palatino Linotype",serif;margin-bottom:4px}',
     'p{margin:0 0 12px;color:#5E5D59}',
     '.r{display:flex;gap:10px;justify-content:flex-end}',
     'button{font:600 13px/1 "Segoe UI",system-ui,sans-serif;padding:8px 13px;border-radius:9px 7px 10px 6px/7px 10px 6px 9px;cursor:pointer}',
     '.go{background:#A9522F;color:#FFFDF8;border:1.5px solid #141413;box-shadow:2px 2.5px 0 rgb(20 20 19/.16)}',
     '.no{background:transparent;color:#141413;border:1.5px dashed rgb(20 20 19/.45)}',
     'button:focus-visible{outline:2px solid #A9522F;outline-offset:2px}',
     '</style><div class="s" role="status" aria-live="polite"><i></i><u></u><b>Canvas Harness was updated</b><p>Reload this page to use the new version. Save what you are writing first.</p><div class="r"></div></div>'
    ].join('');
    // (its two keys made here, not written in the markup: they belong to this notice, not to the dashboard Biscuit can press)
    const row=root.querySelector('.r'),knob=(cls,text,fn)=>{
      const k=document.createElement('button');
      k.type='button';
      k.className=cls;
      k.textContent=text;
      k.addEventListener?.('click',fn);
      row?.append(k);
      return k;
    };
    knob('no','Later',()=>{host.remove();slip=null;});knob('go','Reload',()=>location.reload());
    slip=host;document.documentElement.append(host);
   }
   function look(){
    if(!gone()||document.visibilityState==='hidden')return;
    if(UPDATE_REFRESH==='auto'&&!writing()&&globalThis.ReserveMultitaskDesk?.busy?.()!==true){location.reload();return;}
    ask();
   }
   timer=globalThis.setInterval?.(look,10000)||0;
   document.addEventListener?.('visibilitychange',()=>{if(document.visibilityState==='visible'){asked=asked&&!!slip;look();}});
   for(const name of ['pointerdown','keydown','focus'])window.addEventListener?.(name,look,true);
  })();
  const isDashboard=location.pathname==='/'||/^\/dashboard\/?$/.test(location.pathname);
  const params=new URLSearchParams(location.search);
  const startup=globalThis.ReserveStartup;
  const build='4.6.0';
  // Local timings contain only milliseconds, never account or course data.
  // They make real startup measurable without delaying or storing the page.
  const stamp=()=>Math.round(globalThis.performance?.now?.()||0);
  const timing={bootstrap:Math.round(startup?.startedAt||0),controller:stamp()};
  // A private start-up record (Dashboard address only): this page's start as step names with their times (ms since the
  // page began), the path it took and what failed, by code. No names, course data or addresses. The last eight starts
  // stay on this device (chrome.storage.local, written when a start settles) for Tools > Developer, so a start that
  // ended on Canvas's own page can be read and copied afterwards.
  const RECORD='reserve:startup-record';
  // (a side of Split keeps no start record: the record is of the tab's own starts, and two documents adding to the one
  //  list at once could each drop the other's row)
  const record=isDashboard&&!(window.top!==window&&globalThis.ReserveSite?.pane?.()===true)?
    {id:Math.random().toString(36).slice(2,8),at:localMinute(),nav:navigationKind(),via:arrivedVia(),order:'',seen:document.visibilityState==='hidden'?'hidden':'visible',steps:[],outcome:''}:
    null;
  let recordSaved='',recordSaving=null;
  function localMinute(){
    const d=new Date(),two=n=>String(n).padStart(2,'0');
    return d.getFullYear()+'-'+two(d.getMonth()+1)+'-'+two(d.getDate())+' '+two(d.getHours())+':'+two(d.getMinutes());
  }
  function navigationKind(){
    try{
      if(document.prerendering)return 'prerender';
      const type=String(globalThis.performance?.getEntriesByType?.('navigation')?.[0]?.type||'');
      return /^(navigate|reload|back_forward|prerender)$/.test(type)?type:'';
    }catch{return '';}
  }
  // 'sign-in': Canvas's login_success mark, or a sign-in site sent the page here; 'other-site': another site did. Only the kind is kept.
  function arrivedVia(){
    try{
      if(params.has('login_success'))return 'sign-in';
      const from=document.referrer?new URL(document.referrer):null;
      if(!from||from.origin===location.origin)return '';
      return /(^|\.)(microsoftonline\.com|microsoft\.com|live\.com|okta\.com|google\.com)$|^(login|sso|auth|adfs)\./i.test(from.hostname)?'sign-in':'other-site';
    }catch{return '';}
  }
  function step(code){
    if(!record||record.steps.length>=48)return;
    const text=String(code).slice(0,24),last=record.steps[record.steps.length-1];
    if(!last||last[1]!==text)record.steps.push([stamp(),text]);
  }
  function settle(outcome){if(!record||record.outcome)return;record.outcome=outcome;step(outcome);saveRecord();}
  function saveRecord(){
    if(!record)return Promise.resolve();
    // which order Edge ran the scripts in: add-ons before the page-start groups, the two page-start groups swapped, or
    // add-ons loaded by the worker; 'normal' otherwise
    record.order=record.order||
      [globalThis.ReserveFeatureOrder||(ranFirst?'add-ons-first':''),globalThis.ReserveFeatureOrderSwapped?'swapped':'',globalThis.ReserveFeatureSource==='worker'?'worker':''].filter(Boolean).join('+')||
      'normal';
    const copy=JSON.stringify(record);if(copy===recordSaved)return recordSaving||Promise.resolve();recordSaved=copy;
    try{
      return recordSaving=Promise.resolve(chrome.storage.local.get(RECORD)).then(found=>{
        const list=(Array.isArray(found?.[RECORD])?found[RECORD]:[]).filter(row=>row?.id!==record.id);
        list.push(JSON.parse(copy));
        return chrome.storage.local.set({[RECORD]:list.slice(-8)});
      }).catch(()=>{});
    }catch{return Promise.resolve();}
  }
  // Self-healing start (Dashboard address only). A first start that fails tries again by itself: Canvas answered "not
  // signed in" (right after a sign-in the session can lag, or another tab is still signing in), the network was still
  // waking, Canvas had a passing server error, or the first drawing failed. Each try runs its own account check, so
  // nothing shows before Canvas confirms the account; whatever cover shows stays while it waits (1.5, then 4, then 10 s;
  // a failed first drawing gets one try). Still failing: Canvas's page shows, as before; coming back to the tab (shown
  // again, back from the cache, back online, focused) checks once more, at most three times and ten seconds apart; and a
  // start that failed for any reason but "signed out" or a refusal gets the one page reload per visit, in view and online.
  // Nothing polls: every try is one timer or one event.
  const WAITS=[1500,4000,10000],ONE_TRY={render:1};
  const heal={tries:0,kinds:{},timer:0,code:'',gaveUp:false,events:0,lastEvent:-Infinity,attemptAt:-Infinity};
  let shownOnce=false,initialized=false,launchReady=false,failed='';
  let host,root,area,resumeCover,dashboard,session,snapshot,store,ready=false,wanted=true;
  let authorized=false,personalVerified=false,pendingDashboard=null,suspended=false,resumeGeneration=0,resumePending,verifiedAt=-Infinity,verifiedWall=-Infinity;
  let launchObserver,launchAttempt,bootStopped=false,pageLeft=false;
  // "Open at once" (off unless the student turns it on) remembers which account to open: an id, nothing else.
  const HINT_KEY='reserve:lastAccount:'+location.origin;let ownerHint=null;
  const quickOpen=settings=>settings?.quickOpen==='on';
  if(isDashboard)
    try{Promise.resolve(chrome.storage.local.get(HINT_KEY)).then(found=>{const id=String(found?.[HINT_KEY]??'');if(/^\d+$/.test(id))ownerHint={id};}).catch(()=>{});}catch{}
  function mark(phase){
    if(timing[phase]===undefined)timing[phase]=stamp();
    step(phase);
    // Network milestones distinguish time spent waiting for Canvas from local
    // rendering. Only numeric, page-local timing values are exposed.
    try{
      const navigation=globalThis.performance?.getEntriesByType?.('navigation')?.[0];
      for(const key of ['requestStart','responseStart','responseEnd'])if(navigation?.[key]>0)timing['navigation'+key[0].toUpperCase()+key.slice(1)]=Math.round(navigation[key]);
      if(phase==='profileEnd'){
        const profile=globalThis.performance?.getEntriesByName?.(location.origin+'/api/v1/users/self/profile','resource')?.find(entry=>entry.startTime>=timing.profileStart);
        for(const key of ['startTime','requestStart','responseStart','responseEnd'])if(profile?.[key]>0)timing['profile'+key[0].toUpperCase()+key.slice(1)]=Math.round(profile[key]);
      }
    }catch{} // Missing resource timings must never affect account verification.
    host?.setAttribute('data-reserve-startup-timing',JSON.stringify(timing));
  }
  function stopWaiting(){launchObserver?.disconnect();launchObserver=null;if(launchAttempt)document.removeEventListener?.('DOMContentLoaded',launchAttempt);launchAttempt=null;}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>mark('parsed'),{once:true});
  else mark('parsed');
  let manualOpen=false;
  // canvasChoice: the student chose or started using Canvas's page. noRetry: Canvas refused the account, or the
  // workspace could not draw; a fresh start would end the same way.
  let canvasChoice=false,noRetry=false,startWatch=0;
  let dashboardState,dashboardScroll=0,restoreScroll=false,nativeTools,pageAppearance,featureSettings,launchAppearance=params.get('appearance')==='true',launchItem=null;
  const hidden=new Map();
  const pageStyle=document.createElement('style');
  pageStyle.textContent='html.reserve-inline-active #content-wrapper{max-width:none!important;width:100%!important}html.reserve-inline-active,html.reserve-inline-active :is(body,#application,#wrapper,#main,#not_right_side,#content-wrapper){scrollbar-width:none}html.reserve-inline-active::-webkit-scrollbar,html.reserve-inline-active :is(body,#application,#wrapper,#main,#not_right_side,#content-wrapper)::-webkit-scrollbar{display:none}html.reserve-inline-active body{margin:0!important}html.reserve-inline-active :is(#footer,.ic-app-footer,footer[role=contentinfo]){display:none!important}html.reserve-inline-active #content{width:100%!important;max-width:none!important;min-height:0!important;padding:0!important;box-sizing:border-box!important}html.reserve-inline-active #content-wrapper{flex:1 1 auto!important;min-width:0!important}html.reserve-inline-active #main{width:100%!important;min-width:0!important}html.reserve-inline-active #not_right_side{width:100%!important;min-width:0!important}html.reserve-inline-active #wrapper{max-width:none!important}html.reserve-inline-active #not_right_side{margin-right:0!important;padding-right:0!important}html.reserve-inline-active #right-side-wrapper,html.reserve-inline-active #right-side,html.reserve-inline-active #content>:not(#reserve-companion-host){display:none!important}#reserve-companion-host{min-width:0;width:100%}';
  const dock=document.createElement('div');dock.id='reserve-companion-dock';
  dock.style.cssText='position:fixed;bottom:16px;right:16px;z-index:1000';
  const dockRoot=dock.attachShadow({mode:'open'});
  // (a side of Split: its strap carries Canvas Harness and Tools, so nothing floats over its page; multitask-bus.js faceOf)
  if(globalThis.ReserveSite?.pane?.()===true)dock.setAttribute('data-chd-side','');
  dockRoot.innerHTML='<style>:host([data-chd-side]) .reserve-dock-button{display:none!important}.reserve-dock-button{position:relative;display:inline-flex;align-items:center;vertical-align:middle;gap:7px;font:600 13.5px Literata,Georgia,serif;color:#141413;background:#FAF9F5;border:0;border-radius:14px;padding:8px 16px 8px 11px;box-shadow:2px 3px 0 #E3D9C6;cursor:pointer;transition:transform 120ms cubic-bezier(.25,.1,.25,1),box-shadow 120ms cubic-bezier(.25,.1,.25,1),background-color 140ms}.reserve-dock-button::after{content:"";position:absolute;inset:-5px;border:14px solid transparent;pointer-events:none;background:color-mix(in srgb,#A9522F 70%,#141413);-webkit-mask-box-image:url(\"data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 width=%2790%27 height=%2790%27 viewBox=%270 0 90 90%27%3E%3Cpath fill=%27none%27 stroke=%27%23000%27 stroke-width=%273%27 stroke-linecap=%27round%27 d=%27M24 6.2C34 5.4 56 6.6 66 5.8C77 5.6 84.6 12 84.4 24C85 36 83.8 54 84.6 66C84.8 77.6 78 84.6 66 84.4C54 85 36 83.8 24 84.6C12.4 84.8 5.4 78 5.6 66C5 54 6.2 36 5.4 24C5.2 12.6 11.6 6 21.4 6.4C24 6.3 27 5.6 29.6 4.8%27/%3E%3C/svg%3E\") 30 30 30 30 stretch}.reserve-dock-button+.reserve-dock-button{margin-left:16px}.reserve-dock-button:hover{transform:translateY(-1px);background:#FFFDF8;box-shadow:2px 4px 0 #E3D9C6}.reserve-dock-button:active{transform:translateY(2px);background:#F1ECE0;box-shadow:0 1px 0 #E3D9C6}.reserve-dock-button:focus-visible{outline:3px solid #C96442;outline-offset:4px}.reserve-dock-button .dock-ic{width:22px;height:22px;flex:none;overflow:visible}.reserve-dock-button .k{fill:none;stroke:#2B2A27;stroke-width:1.5;stroke-linecap:round;stroke-linejoin:round}.reserve-dock-button[aria-busy=true]{cursor:progress;background:#F1ECE0;transform:translateY(1px)}.reserve-dock-button[aria-busy=true] .dock-ic{animation:dock-nod 900ms ease-in-out infinite}.reserve-dock-button[aria-busy=true] .dock-t::after{content:"";display:block;height:2px;margin-top:1px;border-radius:2px;background:#A9522F;transform-origin:left;animation:dock-line 1.1s ease-in-out infinite}@keyframes dock-nod{50%{transform:rotate(-8deg)}}@keyframes dock-line{0%{transform:scaleX(0)}60%{transform:scaleX(1)}100%{transform:scaleX(1);opacity:0}}@media(prefers-reduced-motion:reduce){.reserve-dock-button,.reserve-dock-button *{transition:none;animation:none!important}}</style><button class="reserve-dock-button" title="Show the Canvas Harness dashboard"><svg class="dock-ic" viewBox="0 0 40 40" aria-hidden="true" focusable="false"><path d="M7.4 30.6h27.2v5H7.4z" fill="#E6C478"/><path d="M9.6 9.6h6.6v21.4H9.6z" fill="#B7CBA5"/><path d="M19 12.8l6.2-1.8 6.6 19-6.2 1.8z" fill="#DE9A7C"/><path class="k" d="M6.4 30.2c9.4-.3 18.8-.3 28.2 0 .3 1.6.3 3.4 0 5-9.4.3-18.8.3-28.2 0-.3-1.6-.3-3.4 0-5z"/><path class="k" d="M8.8 8.8c2.2-.2 4.4-.2 6.6 0 .3 7.1.3 14.2 0 21.3-2.2.2-4.4.2-6.6 0-.3-7.1-.3-14.2 0-21.3z"/><path class="k" d="M18.2 12.4l6.4-2 6.8 19.8-6.4 2z"/></svg><span class="dock-t">Canvas Harness</span></button>';
  // The dock button answers at once: it presses in and says it is opening, until the workspace or an error arrives.
  const dockButton=dockRoot.querySelector('button'),dockLabel=dockButton.querySelector('.dock-t')||dockButton,dockText=dockLabel.textContent;let dockTimer=0;
  function dockBusy(on){
    globalThis.clearTimeout?.(dockTimer);
    if(on){dockButton.setAttribute?.('aria-busy','true');dockLabel.textContent='Opening\u2026';dockTimer=globalThis.setTimeout?.(()=>dockBusy(false),12000);}
    else{dockButton.removeAttribute?.('aria-busy');dockLabel.textContent=dockText;}
  }
  // Literata (OFL, bundled: roman and italic) sets Canvas Harness's titles and reading
  // text. @font-face does not apply inside a shadow root, so both faces are
  // registered on the page's font set once; each downloads only when first used.
  // (the first run's studio has a face of its own there, which goes away with it: that one does not count)
  function registerFont(){
    try{
      const studio=document.getElementById('reserve-first-run-font');
      if(!document.fonts||!studio&&[...document.fonts].some(face=>face.family.replace(/["']/g,'')==='Literata'))return;
      for(const [file,style] of [['fonts/literata-latin.woff2','normal'],['fonts/literata-latin-italic.woff2','italic']])
        document.fonts.add(new FontFace('Literata',`url(${chrome.runtime.getURL(file)}) format('woff2')`,{weight:'200 900',style,display:'swap'}));
    }catch{}
  }
  function restoreNative(){
    for(const [el,previous] of hidden)el.hidden=previous;
    hidden.clear();document.documentElement.classList.remove('reserve-inline-active');
  }
  function coverWorkspace(checking){
    // Keep the enhanced page's place while its account is revalidated. Only a
    // static, nonprivate shell can show: no retained coursework, art or controls.
    if(checking&&resumeCover){const height=host?.getBoundingClientRect?.()?.height||0;resumeCover.style.minHeight=height>0?Math.ceil(height)+'px':'';}
    if(area){area.hidden=checking;area.inert=checking;}
    if(resumeCover)resumeCover.hidden=!checking;
    host?.setAttribute('data-reserve-verifying',String(checking));
  }
  function reveal(){
    if(!wanted||!authorized||suspended||bootStopped||!host||!snapshot||document.visibilityState==='hidden')return;
    if(host.isConnected===false){comeBack();return;}
    if(!ready||!dashboard||dashboard?.isReady?.()===false)return;
    if(startup){if(manualOpen)startup.dismiss?.();else if(!startup.complete())return;}
    const content=document.getElementById('content')||host.parentElement;
    for(const el of [...content.children,document.getElementById('right-side')]){
      if(!el||el===host||el.contains(host)||hidden.has(el))continue;
      hidden.set(el,el.hidden);el.hidden=true;
    }
    document.documentElement.classList.add('reserve-inline-active');
    coverWorkspace(false);
    host.hidden=false;dock.hidden=true;mark('visible');healed();
  }
  function showCanvas(remember=true){
    globalThis.ReserveStartupNote?.('showCanvas');step('canvas');
    authorized=false;personalVerified=false;pendingDashboard=null;resumeGeneration++;
    dashboard?.closePersonalFiles?.({forget:true});
    wanted=false;
    if(host)host.hidden=true;coverWorkspace(false);restoreNative();dock.hidden=false;
    startup?.release();
    session?.destroy();session=null;
  }
  function setStatus(message){dashboard?.setStatus(message);}
  const loginForm=()=>!!document.querySelector?.('#login_form, #new_login, .ic-Login');
  const healable=()=>isDashboard&&wanted&&!canvasChoice&&!bootStopped&&params.get('reserve')!=='native'&&!loginForm();
  const shownNow=()=>!!(host&&!host.hidden&&dashboard&&authorized);
  // A failure's code, for the record and the retry rule: 'signed-out' (Canvas's 401, a page where data was asked for), a
  // network or server code, 'render', or 'other-<code>' (an account that changed, a refusal: never retried by itself).
  function failCode(error){
    const code=String(error?.code||'');
    if(error?.signedOut===true)return 'signed-out';
    if(/^(network|timeout|data|rate|pagination)$/.test(code)||/^5\d\d$/.test(code))return code;
    return code?'other-'+code.replace(/[^\w-]/g,'').slice(0,10):'error';
  }
  const retriable=code=>code==='signed-out'||code==='render'||/^(network|timeout|data|rate|pagination|5\d\d)$/.test(code);
  function retryLater(code){
    heal.code=code;
    if(!healable()||!retriable(code))return false;
    // (several reads can fail together, the session's and a module's: the try already waiting covers them all)
    if(heal.timer)return true;
    if(heal.tries>=WAITS.length||(ONE_TRY[code]&&(heal.kinds[code]||0)>=ONE_TRY[code]))return false;
    heal.kinds[code]=(heal.kinds[code]||0)+1;
    const wait=WAITS[heal.tries++];step('retry '+code);
    globalThis.clearTimeout?.(heal.timer);
    heal.timer=globalThis.setTimeout?.(()=>{heal.timer=0;if(healable()&&!suspended&&!shownNow())restart();},wait)||0;
    return true;
  }
  // A quiet fresh start: whatever cover shows stays, the student's view is kept, and the new session checks the account.
  function restart(){
    step('restart');
    try{if(dashboard)dashboardState=dashboard.getState();}catch{}
    session?.destroy();
    session=null;
    dashboard?.destroy();
    dashboard=null;
    snapshot=null;
    store=null;
    authorized=false;
    personalVerified=false;
    resumeGeneration++;
    resumePending=null;
    if(host&&(!ready||host.isConnected===false)){host.remove();host=null;ready=false;}
    return start();
  }
  // Canvas said "not signed in". Before Canvas Harness showed, the opening cover stays; after, the place is kept under the "Checking
  // your Canvas session" cover; either way a fresh start tries again. false: retries spent, give up as before.
  function lostSignIn(error){
    if(error?.signedOut!==true||!healable())return false;
    return holdPlace('signed-out');
  }
  function holdPlace(code){
    const covering=shownOnce&&host&&!host.hidden;
    if(!retryLater(code))return false;
    authorized=false;personalVerified=false;dashboard?.closePersonalFiles?.({forget:true});
    if(covering)coverWorkspace(true);
    return true;
  }
  function healed(){
    // (a page that had shown, then failed or fell back to Canvas's page, and came back: the record keeps the way back)
    const back=shownOnce&&(heal.gaveUp||heal.tries>0||heal.code!=='');
    if(heal.timer){globalThis.clearTimeout?.(heal.timer);heal.timer=0;}
    heal.tries=0;heal.kinds={};heal.code='';heal.gaveUp=false;
    if(!shownOnce){shownOnce=true;settle('shown');if(tabFlag())try{sessionStorage.removeItem(RELOADED);}catch{}}
    else if(back){step('shown');saveRecord();}
  }
  // Retries spent, or none fit: Canvas's page shows, as before. Coming back to the tab may check again (recheck); any
  // failure but "signed out" or a refusal also gets the one page reload per visit.
  function gaveUp(code){
    heal.gaveUp=true;heal.code=code;
    if(!(code!=='signed-out'&&!code.startsWith('other-')&&lastResort(code)))settle('canvas');
    // (a page that had opened and lost its session later keeps "shown" as its outcome; its later steps are saved too)
    saveRecord();
  }
  // One automatic reload per visit (the flag clears once Canvas Harness shows), only for the Dashboard, in view, online, and never
  // after the student chose or used Canvas's page. The record is saved first (at most 0.4 s).
  function lastResort(code){
    if(!isDashboard||canvasChoice||bootStopped||params.get('reserve')==='native'||loginForm()||!tabFlag())return false;
    if(document.visibilityState==='hidden'||globalThis.navigator?.onLine===false)return false;
    try{if(sessionStorage.getItem(RELOADED))return false;sessionStorage.setItem(RELOADED,'1');}catch{return false;}
    step('reload '+code);if(record&&!record.outcome)record.outcome='reload';
    const go=()=>{try{if(!bootStopped)location.reload();}catch{}};
    Promise.race([saveRecord(),new Promise(done=>globalThis.setTimeout?.(done,400))]).then(go,go);
    return true;
  }
  // After giving up: coming back to the tab checks once more (the student may have signed in elsewhere, or the network
  // came back). At most three times a page, ten seconds apart, never after the student chose or used Canvas's page.
  function recheck(why){
    if(!heal.gaveUp||heal.code.startsWith('other-')||shownNow()||!isDashboard||!initialized||canvasChoice||bootStopped||params.get('reserve')==='native'||loginForm())return;
    if(document.visibilityState==='hidden'||heal.events>=3||stamp()-heal.lastEvent<10000)return;
    heal.events++;heal.lastEvent=stamp();heal.gaveUp=false;heal.tries=WAITS.length-1;heal.kinds={};step('recheck '+why);
    noRetry=false;wanted=true;manualOpen=true;suspended=false;
    restart();
  }
  function resumePersonalFiles(){
    personalVerified=true;
    dashboard?.resumePersonalFiles?.();
    const requested=pendingDashboard;
    pendingDashboard=null;
    if(requested)openDashboard(requested);else openAppearance();
  }
  function openAppearance(){if(!launchAppearance||!personalVerified)return;const button=area?.querySelector('[data-rd-action="settings"]');if(button){launchAppearance=false;button.click();}}
  function drawDashboard(){
    if(!area||!snapshot||!feature('dashboard'))return;
    if(dashboard)dashboardState=dashboard.getState();
    if(launchItem){dashboardState=assignmentDestination(dashboardState,launchItem);launchItem=null;}
    dashboard?.destroy();
    dashboard=ReserveDashboard.mount(area,{snapshot,store,personalVerified,initialState:dashboardState,onPlanner:openDashboard,onNative:()=>{
      canvasChoice=true;
      step('student');
      settle('student');
      showCanvas();
    },refresh:()=>session.refresh({report:true}),onAuthError:error=>{
      step('fail '+failCode(error));
      if(lostSignIn(error))return;
      noRetry=true;
      dashboard?.destroy();
      dashboard=null;
      showCanvas();
      gaveUp(failCode(error));
    },onReady:()=>{
      openAppearance();
      reveal();
    },onRenderError:error=>{
      step('fail render');
      if(retryLater('render')){try{if(dashboard)dashboardState=dashboard.getState();}catch{}dashboard?.destroy();dashboard=null;return;}
      noRetry=true;
      dashboard?.destroy();
      dashboard=null;
      showCanvas(false);
      setStatus(error.message);
      dockBusy(false);
      dockRoot.querySelector('button').title=error.message+' Click to retry.';
      gaveUp('render');
    }});
    mark('mounted');
    reveal();
    if(restoreScroll){restoreScroll=false;requestAnimationFrame(()=>window.scrollTo({top:dashboardScroll,behavior:'instant'}));}
  }
  const validItem=id=>/^(?:\d{1,30}|quiz-\d{1,30}|local-[\w-]{1,100})$/.test(id||'');
  function dashboardDestination(page){
    const workspace={week:'plan',assignments:'assignments',grades:'grades'}[page]||'work';
    return globalThis.ReserveFeatures?globalThis.ReserveFeatures.workspace(workspace):workspace;
  }
  function assignmentDestination(previous,id){
    const raw=snapshot?.assignments?.find(item=>String(item.id)===id),due=raw?.due_at||store?.get().customTasks?.find(item=>item.id===id)?.dueAt;
    return {...previous,courseId:'all',query:'',day:'',mode:due&&Number.isFinite(Date.parse(due))?'dated':'undated',selectedId:id,readerTab:'plan',readerOpen:true};
  }
  function openDashboard(options={}){
    if(!snapshot||!area||!feature('dashboard'))return;
    if(!personalVerified){pendingDashboard={...options};return;}
    const previous=dashboard?.getState()||dashboardState||{};
    dashboardState={...previous,workspace:dashboardDestination(options.page)};
    if(options.page==='assignments'&&validItem(options.id))dashboardState=assignmentDestination(dashboardState,options.id);
    if(options.hideGrades)dashboardState.gradeVisibilityOverride=false;
    dashboardScroll=window.scrollY;restoreScroll=true;
    if(options.page==='settings')launchAppearance=true;
    dashboard?.destroy();dashboard=null;drawDashboard();
  }
  // Home's width rules follow the room Home has, not the window: beside the docked PDF reader the page is narrower
  // than the window, so each (min|max)-width rule in Home's own sheets is switched on or off for that width (pdf-host.js
  // no longer zooms Home). Without the reader the width is the window's, exactly what the browser itself would use.
  // (the reader in any of its places, pdf-host.js: the room it leaves is on the panel, left,top,right,bottom; the width
  // counted is the room's plus Canvas's menu on the left, as the window's would be)
  // With Multitask (the desk) up, it is first the tab pane's room (ReserveMultitaskDesk.tabRoom(), chd-desk-room when it
  // changes); the desk steps aside when the reader opens, so the two never share the page.
  function pageWidth(){
    const panel=document.getElementById?.('reserve-pdf-host'),desk=globalThis.ReserveMultitaskDesk,tab=desk?.active===true?desk.tabRoom?.():null;
    if(tab&&tab.width>0)return tab.width;
    if(!panel||panel.hidden||panel.classList?.contains('is-full'))return Math.max(0,window.innerWidth||0);
    const room=String(panel.dataset?.room||'').split(',').map(Number);
    if(room.length===4&&room.every(Number.isFinite)){
      // Canvas's menu counts only as the column at the window's left edge (a drawer, moved into the room, is not one)
      const h=document.getElementById?.('header')?.getBoundingClientRect?.(),
        column=!!h&&h.width>0&&h.left<=1&&h.right>0&&h.right<(window.innerWidth||0)/2&&h.height>=(window.innerHeight||0)/2;
      const lead=column?Math.max(0,Math.min(room[0],h.right)):0;return Math.max(0,room[2]-room[0]+lead);}
    return Math.max(0,(window.innerWidth||0)-(panel.getBoundingClientRect?.().width||0));
  }
  globalThis.ReservePageWidth=pageWidth;
  function fitMedia(text,width){
    const kept=[];
    for(const query of String(text).split(',')){
      let ok=true;const rest=[];
      for(const part of query.split(/\band\b/i).map(p=>p.trim()).filter(Boolean)){
        const m=part.match(/^\(\s*(min|max)-width\s*:\s*([\d.]+)px\s*\)$/i);
        if(!m){rest.push(part);continue;}
        if(m[1].toLowerCase()==='min'?width<+m[2]:width>+m[2])ok=false;
      }
      if(ok)kept.push(rest.length?rest.join(' and '):'all');
    }
    return kept.length?kept.join(', '):'not all';
  }
  globalThis.ReserveFitMedia=fitMedia;
  let fitRules=null,fitAt=-1,fitWatch=null;
  function fitWidth(fresh){
    try{fitWidthNow(fresh);}catch{}
  }
  function fitWidthNow(fresh){
    if(!root||typeof root.querySelectorAll!=='function')return;
    // (Home's size going to nothing may also mean that its box has left the page: reveal sees to that)
    if(host?.isConnected===false){setTimeout(reveal,0);return;}
    if(fresh||!fitRules){
      fitRules=[];
      fitAt=-1;
      const walk=list=>{
        for(const rule of list||[]){
          if(typeof CSSMediaRule==='function'&&rule instanceof CSSMediaRule&&/\b(?:min|max)-width\b/.test(rule.media.mediaText))fitRules.push({rule,text:rule.media.mediaText});
          if(rule.cssRules)walk(rule.cssRules);
        }
      };
      for(const node of root.querySelectorAll('link[rel=stylesheet]'))try{walk(node.sheet?.cssRules);}catch{}
    }
    const width=Math.round(pageWidth());if(width===fitAt)return;fitAt=width;
    for(const item of fitRules){const next=fitMedia(item.text,width);if(item.rule.media.mediaText!==next)item.rule.media.mediaText=next;}
    if(!fitWatch&&host&&typeof ResizeObserver==='function'){
      fitWatch=new ResizeObserver(()=>fitWidth());
      fitWatch.observe(host);
      window.addEventListener('resize',()=>fitWidth());
      window.addEventListener('chd-desk-room',()=>fitWidth());
    }
  }
  // WHERE HOME STANDS. Beside Canvas's own dashboard (#dashboard, in #content), as ever. Canvas's widget dashboard, which a
  // student can switch to, has no #dashboard: its page comes with #content empty and React draws into #content itself, throwing
  // out whatever is in there first. On such a page Home stands right after #content, out of that drawing's reach.
  const besideCanvas=content=>document.getElementById('dashboard')?.parentElement===content;
  // (which of the two it is shows once the page has been read past the start of #content)
  function contentRead(){
    const content=document.getElementById('content');
    return !!content&&(besideCanvas(content)||!!content.nextSibling||document.readyState!=='loading');
  }
  // Thrown out of the page all the same (a box around it emptied or drawn anew): Home is drawn again in a new box, three times
  // within a minute at most. Then Canvas's page stays, to be used, with the Canvas Harness button; nothing tries again by itself.
  let returns=0,returnedAt=-Infinity;
  function comeBack(){
    returns=stamp()-returnedAt<60000?returns+1:1;
    returnedAt=stamp();
    step('out '+returns);
    if(returns<=3){
      try{if(dashboard)dashboardState=dashboard.getState();}catch{}
      dashboard?.destroy();dashboard=null;host=null;ready=false;
      makeHost();if(host){drawDashboard();return;}
    }
    showCanvas(false);gaveUp('other-place');
  }
  function makeHost(){
    if(host)return;
    const content=document.getElementById('content');if(!content)return;
    host=document.createElement('div');host.id='reserve-companion-host';host.hidden=true;
    host.setAttribute('data-reserve-build',build);
    // Multitask (the desk): Home in a side of Split is marked data-ch-pane (what it leaves to the tab's side: below)
    const paneHome=globalThis.ReserveSite?.pane?.()===true;if(paneHome){host.setAttribute('data-ch-pane','');host.setAttribute('data-chd-side','');}
    mark('containers');
    root=host.attachShadow({mode:'open'});
    const loadingHost=host;let loaded=0;
    const allSheets=startup?.styleFiles||['app.css','dashboard.css','workspace.css','refresh.css','customize.css','media-frame.css','frame-editor.css','addons-panel.css','settings-dock.css','gpa.css','selection.css','responsive-layout.css','widgets.css','pet.css','scene-themes.css','agent.css','study-band.css','course-links.css','focus-room.css','review-deck.css','grade-impact.css','feedback.css'];
    const sheets=globalThis.ReserveFeatures?.filterFiles(allSheets)||allSheets;
    if(!sheets.length){ready=true;mark('styles');}
    for(const file of sheets){
      const link=document.createElement('link');link.rel='stylesheet';link.href=chrome.runtime.getURL(file);
      link.onload=()=>{if(host===loadingHost&&++loaded===sheets.length){ready=true;mark('styles');fitWidth(true);reveal();}};
      link.onerror=()=>{if(host===loadingHost){step('fail style');showCanvas(false);gaveUp('style');}};root.append(link);
    }
    const css=document.createElement('style');css.textContent=':host([hidden]){display:none!important}.reserve-resume[hidden]{display:none!important}.reserve-workspace[hidden]{display:block!important;content-visibility:hidden!important}.reserve-resume{box-sizing:border-box;min-height:calc(100dvh - 90px);padding:20px clamp(16px,2vw,32px);background:#FAF9F5;color:#3D3D3A;font:14px/1.5 system-ui;color-scheme:light}.reserve-resume header{display:flex;align-items:center;gap:12px;padding-bottom:20px;border-bottom:1px solid #E8E6DC}.reserve-resume img{width:36px;height:36px;object-fit:contain}.reserve-resume strong{font-size:19px;font-weight:600}.reserve-resume button{margin-left:auto;padding:8px 12px;border:1px solid #D9D6CA;border-radius:8px;background:#fff;color:#5E5D59;font:inherit;cursor:pointer}.reserve-resume button:focus-visible{outline:2px solid #C96442;outline-offset:3px}.reserve-resume p{margin:20px 0;color:#78766F}.reserve-resume-grid{display:grid;grid-template-columns:minmax(120px,.7fr) repeat(3,minmax(0,1fr));gap:20px}.reserve-resume-grid>div{min-height:260px;border:1px solid #E8E6DC;border-radius:12px;padding:20px}.reserve-resume-grid i{display:block;max-width:75%;height:9px;margin:12px 0 30px;border-radius:4px;background:#E8E6DC}.reserve-resume-grid i:nth-child(even){max-width:50%}@media(max-width:900px){.reserve-resume-grid{grid-template-columns:140px 1fr}.reserve-resume-grid>div:nth-child(n+3){display:none}}@media(max-width:600px){.reserve-resume-grid{grid-template-columns:1fr}.reserve-resume-grid>div:first-child{display:none}}';root.append(css);
    area=document.createElement('div');area.className='reserve-workspace';
    resumeCover=document.createElement('div');resumeCover.className='reserve-resume';resumeCover.hidden=true;
    resumeCover.innerHTML='<header><img src="'+chrome.runtime.getURL('icon.svg')+'" alt=""><strong>Canvas Harness</strong><button type="button" data-native>Canvas dashboard</button></header><p role="status" aria-live="polite">Checking your Canvas session…</p><div class="reserve-resume-grid" aria-hidden="true"><div><i></i><i></i><i></i></div><div><i></i><i></i><i></i></div><div><i></i><i></i><i></i></div><div><i></i><i></i><i></i></div></div>';
    resumeCover.querySelector('[data-native]').addEventListener('click',()=>{canvasChoice=true;showCanvas();});
    // Home as a side of Split is a whole second Canvas Harness in the tab's look (as another browser tab is, and
    // with no seam between the two): its whole bar, its course dock or rail and its corner button. Make it yours
    // opens the one studio of the tab (pane-client.js asks the desk, which presses the tab's own): shown only while the
    // tab's own side is Home (pane-client.js marks this host data-chd-studio), since without that there is no studio to
    // open and the old list would read "Reload Canvas to apply.". The machine notice is said once, in the tab's own side.
    if(paneHome){
      const paneCSS=document.createElement('style');
      paneCSS.textContent='.rd-machine-notice{display:none!important}:host(:not([data-chd-studio])) .rd-toolbar [data-rd-action="settings"]{display:none!important}';
      root.append(paneCSS);
    }
    root.append(area,resumeCover);
    if(besideCanvas(content))content.append(host);else content.after(host);
    fitWatch?.observe(host);
    document.head.append(pageStyle);
  }
  function receive(next,verifiedStore,meta){
    if(!wanted||suspended||bootStopped||(!manualOpen&&startup&&!startup.canReveal())){
      globalThis.ReserveStartupNote?.('receive dropped'+(wanted?'':' unwanted')+(suspended?' suspended':'')+(bootStopped?' stopped':'')+(manualOpen?'':' cover'));
      return;
    }
    globalThis.ReserveStartupNote?.('receive');
    if(store&&store!==verifiedStore){
      const sameOwner=String(snapshot?.user?.id)===String(next.user?.id);
      if(sameOwner&&dashboard)dashboardState=dashboard.getState();
      else if(!sameOwner){dashboardState=undefined;dashboardScroll=0;restoreScroll=false;pendingDashboard=null;}
      dashboard?.destroy();dashboard=null;
    }
    snapshot=next;store=verifiedStore;
    authorized=true;personalVerified=!meta?.unverified;if(personalVerified){verifiedAt=stamp();verifiedWall=Date.now();}
    if(!meta?.unverified)try{
      const id=String(next.user?.id??''),on=quickOpen(verifiedStore.get().settings);
      if(on&&/^\d+$/.test(id)&&ownerHint?.id!==id){ownerHint={id};Promise.resolve(chrome.storage.local.set({[HINT_KEY]:id})).catch(()=>{});}
      else if(!on&&ownerHint){ownerHint=null;Promise.resolve(chrome.storage.local.remove(HINT_KEY)).catch(()=>{});}
    }catch{}
    makeHost();if(!host)return;mark('verifiedData');
    if(dashboard)dashboard.updateSnapshot(next);
    else{drawDashboard();if(dashboard?.isReady?.()!==false)openAppearance();}
    if(personalVerified)resumePersonalFiles();else dashboard?.closePersonalFiles?.();
    if(meta.stale)setStatus('Saved view · Updating in the background…');
    reveal();
  }
  function start(){
    makeHost();heal.attemptAt=stamp();
    if(session)return session.start();
    session=ReserveSession.createSession({
      // (each answer from Canvas is a sign of life: a start with many courses, or on a slow day, is not taken for a stuck one)
      client:ReserveAPI.createClient({onAnswer:()=>{heal.attemptAt=stamp();}}),
      createStore:ReserveStorage.createStore,
      ...(ownerHint?{prefetchedProfile:ownerHint,quickOpen}:{}),
      onSnapshot:receive,onStatus:setStatus,onTiming:mark,onError:(error,{clear})=>{
      const code=failCode(error);failed=code;step('fail '+code);
      // "Not signed in" may pass (just after a sign-in), and so may a network or server error while nothing shows yet.
      if(clear&&lostSignIn(error))return;
      if(!clear&&!dashboard&&retryLater(code))return;
      if(clear){
        noRetry=true;
        if(ownerHint){ownerHint=null;try{Promise.resolve(chrome.storage.local.remove(HINT_KEY)).catch(()=>{});}catch{}}
        dashboard?.destroy();
        dashboard=null;
        snapshot=null;
        store=null;
        showCanvas();
        dashboardState=undefined;
        dashboardScroll=0;
        restoreScroll=false;
      }
      else if(!dashboard)showCanvas(false);
      dockBusy(false);dockRoot.querySelector('button').title=error.message+' Click to retry.';
      if(clear||!dashboard)gaveUp(code);
    }});
    return session.start();
  }
  dockRoot.querySelector('button').addEventListener('click',()=>{
    // A copy left running after the extension reloaded has lost the extension: only a page reload starts the new one.
    if(chrome.runtime&&!chrome.runtime.id){location.reload();return;}
    dockBusy(true);
    // Multitask (the desk) up: Home opens as its Home pane, or that pane is focused, and this page stays; else Home here.
    // (a side of Split goes to Home in itself, without a step in the tab's history, as a side's every move)
    if(!isDashboard){
      const desk=globalThis.ReserveMultitaskDesk,home=()=>{
        if(globalThis.ReserveSite?.pane?.()===true)location.replace('/?reserve=open');else location.assign(globalThis.ReserveSite.origin()+'/?reserve=open');
      };
      if(desk?.active===true){dockBusy(false);Promise.resolve(desk.enter({with:{kind:'home'}})).then(took=>{if(took!==true)home();},home);return;}
      home();
      return;
    }
    globalThis.clearTimeout?.(startWatch);
    globalThis.clearTimeout?.(heal.timer);
    heal.timer=0;
    heal.tries=0;
    heal.kinds={};
    heal.gaveUp=false;
    step('button');
    canvasChoice=false;
    noRetry=false;
    openAfresh();
    // Still not shown 15 s after the click, or after Canvas's last answer to it, with the tab in view: reload the page once.
    const attempt=session,look=()=>setTimeout(()=>{
      if(!attempt||session!==attempt||!wanted||suspended||bootStopped||!host?.hidden||document.visibilityState==='hidden')return;
      if(stamp()-heal.attemptAt<15000)look();else location.reload();
    },15000);
    look();
  });
  // Opening afresh (Canvas's page showed and the Canvas Harness button did nothing until a reload). A pause
  // left from the tab being hidden while Canvas Harness loaded blocked every later start, and a host Canvas had taken out of the
  // page was reused. The new start runs its own account check.
  function openAfresh(){
    startup?.release();manualOpen=true;wanted=true;suspended=false;
    if(host&&(!ready||host.isConnected===false)){dashboard?.destroy();dashboard=null;host.remove();host=null;ready=false;}
    makeHost();
    authorized=false;resumeGeneration++;
    session?.destroy();session=null;start();
  }
  // Do not move a Canvas control out from under a student who has started using it: a click on Canvas's page, or
  // typing into one of its fields, before Canvas Harness shows.
  function useCanvas(event){
    // (after a start gave up, using Canvas's page also stops the check on returning to the tab: recheck)
    if(heal.gaveUp&&!shownNow()&&!event.composedPath().includes(dock)&&(event.type!=='keydown'||event.target?.isContentEditable||/^(input|textarea|select)$/i.test(event.target?.tagName||''))){
      canvasChoice=true;
      step('student');
      return;
    }
    if(!wanted||startup?.active||(ready&&snapshot)||event.composedPath().includes(dock))return;
    if(event.type==='keydown'){const t=event.target;if(!(t?.isContentEditable||/^(input|textarea|select)$/i.test(t?.tagName||'')))return;}
    canvasChoice=true;step('student');settle('student');showCanvas(false);
  }
  document.addEventListener('pointerdown',useCanvas,{passive:true});
  document.addEventListener('keydown',useCanvas,true);
  // leaving: the page is being thrown away (pagehide, not kept for Back). Nobody sees it again, so the cover is not
  // drawn: drawing it restyled the whole workspace before the next Canvas page could start (58-76 ms, 4x CPU 316-337 ms).
  function pauseWorkspace(leaving=false){
    globalThis.ReserveStartupNote?.('pause');
    const keepPlace=wanted&&host&&!host.hidden&&ready&&snapshot&&dashboard;
    dashboard?.closePersonalFiles?.();
    suspended=true;authorized=false;personalVerified=false;pendingDashboard=null;resumeGeneration++;resumePending=null;
    if(keepPlace){if(!leaving)coverWorkspace(true);dock.hidden=true;}
    else{if(host)host.hidden=true;coverWorkspace(false);restoreNative();dock.hidden=false;}
    if(snapshot)session?.suspend();else{session?.destroy();session=null;}
    // (a reason, so a start this pause interrupted carries on when the tab is back: initialize, resumeWorkspace)
    step(leaving?'leave':'hidden');startup?.release('hidden');
  }
  function resumeWorkspace(){
    globalThis.ReserveStartupNote?.('resume'+(suspended?' suspended':'')+(host?'':' nohost')+(wanted?'':' unwanted'));
    if(heal.gaveUp){recheck('visible');return;}
    if(resumePending)return resumePending;
    if(!isDashboard||!wanted||!host||bootStopped||document.visibilityState==='hidden')return;
    if(!!document.querySelector('#login_form, #new_login, .ic-Login')||!(location.pathname==='/'||/^\/dashboard\/?$/.test(location.pathname))){showCanvas(false);return;}
    // A page that loaded while its tab was hidden and was never shown: a check finished moments ago opens it now,
    // and a first load still running carries on (it reveals itself). Only an older or interrupted check rechecks.
    // Both clocks must agree the check is recent: performance.now() stands still while the computer sleeps.
    if(!suspended){
      if(authorized&&snapshot&&dashboard&&stamp()-verifiedAt<30000&&Math.abs(Date.now()-verifiedWall)<30000){reveal();return;}
      if(session&&verifiedAt===-Infinity){if(snapshot)reveal();return;}
    }
    suspended=false;manualOpen=true;const epoch=resumeGeneration;
    // With "Open at once" the workspace shows as the tab returns; the check below still runs and closes it on failure.
    try{if(snapshot&&session&&quickOpen(store?.get().settings)){authorized=true;reveal();}}catch{}
    const operation=(async()=>{
      if(!snapshot||!session){session?.destroy();session=null;return start();}
      failed='';
      const verified=await session.verify();
      if(epoch!==resumeGeneration||!wanted||suspended||bootStopped||document.visibilityState==='hidden')return;
      if(!verified){
        // The network still waking (a laptop's lid just opened) or a passing server error: the place stays under its cover and
        // the start tries again by itself, as a first start does. After a check that Canvas never answered (15 s), or with the
        // tries spent, Canvas's page shows, and coming back to the tab or back online checks again (recheck).
        if(heal.timer||failed!=='timeout'&&holdPlace(failed))return;
        showCanvas(false);
        if(retriable(failed)){heal.gaveUp=true;heal.code=failed;}
        return;
      }
      // The reopened files' render is the one redraw a return needs: it draws the current time, and the check above
      // already reloaded the account record (a change there renders through the store) and fetches newer Canvas data
      // when the saved copy is old (that arrives through receive). Handing the dashboard the same snapshot again only
      // threw away its caches and ran a second AI visit (perf leaks-3: one extra 300-680 ms redraw per tab return).
      authorized=true;resumePersonalFiles();
      reveal();
    })().catch(()=>{if(epoch===resumeGeneration)showCanvas(false);});
    resumePending=operation;operation.finally(()=>{if(resumePending===operation)resumePending=null;});return operation;
  }
  document.addEventListener('visibilitychange',()=>{
    // The browser hides a page right after its last pagehide: that page is already taken down, nothing to pause.
    if(pageLeft)return;
    // Leaving a tab while its first load still runs behind the opening cover keeps that load: the cover waits, unseen.
    if(document.visibilityState==='hidden'){if(startup?.active&&!manualOpen&&!suspended&&host?.hidden!==false)return;pauseWorkspace();}else resumeWorkspace();
  });
  // (what is typed goes first, while a message can still be sent: storage.js leaving. A page kept for Back stays there, and may never come back.)
  const lastSaves=fn=>{try{if(store?.leaving)store.leaving(fn);else fn();}catch{}};
  // (Firefox: at pagehide a tab being closed is no tab any more, and the worker writes nothing for a page without one; a window
  //  being closed has no worker. One event earlier both are there.)
  window.addEventListener('beforeunload',()=>lastSaves(()=>dashboard?.keepTyped?.()));
  window.addEventListener('pagehide',event=>{
    lastSaves(()=>dashboard?.keepTyped?.());
    bootStopped=true;
    stopWaiting();
    pauseWorkspace(!event.persisted);
    globalThis.CanvasHarnessAgentClient?.stopAll();
    if(!event.persisted){
      pageLeft=true;
      if(record&&!record.outcome){record.outcome=globalThis.ReserveFeatureOrderHeal?'reload':'left';step(record.outcome);}
      lastSaves(()=>dashboard?.destroy());
      session?.destroy();
      nativeTools?.destroy();
      pageAppearance?.destroy();
      featureSettings?.destroy();
    }
    if(record&&(record.outcome!=='shown'||heal.code))saveRecord();
  });
  // Back from the back-forward cache: a start that was cut short before it could begin is armed again (resumeWorkspace
  // picks up one that had begun).
  window.addEventListener('pageshow',event=>{if(event.persisted){bootStopped=false;step('back');if(!initialized&&launchReady)armLaunch();else resumeWorkspace();}});
  // Back online while a try waits: try now instead of at the end of the wait.
  window.addEventListener('online',()=>{
    if(heal.timer&&healable()&&!suspended&&!shownNow()){globalThis.clearTimeout?.(heal.timer);heal.timer=0;step('online');restart();}else recheck('online');
  });
  window.addEventListener('focus',()=>recheck('focus'));
  // The cover's eight seconds ran out (or it could not cover Canvas) with the start still under way: Canvas shows
  // meanwhile and Canvas Harness still opens when its checked data arrives, unless the student starts using Canvas's page first
  // (then Canvas's own dashboard stays, with Canvas Harness's menu bar and button working).
  startup?.onNative(reason=>{
    // 'leave': the page is being hidden for good or kept for Back; pagehide above takes care of it (wanted stays, so a
    // page restored from the back-forward cache can still open).
    if(suspended||reason==='leave')return;
    step('cover '+(reason||'released'));
    if(reason==='student'){canvasChoice=true;settle('student');}
    if((reason==='deadline'||reason==='no-cover')&&wanted&&!canvasChoice&&!bootStopped){
      globalThis.ReserveStartupNote?.('late start continues');manualOpen=true;Promise.resolve().then(reveal);return;
    }
    showCanvas(false);
  });
  function initialize(){
    if(globalThis.ReserveSite.vanillaPage(location))return;
    initialized=true;step('initialize');
    if(params.get('reserve')==='open'||params.has('plan')){
      const requested=params.get('workspace'),
        page=params.get('plan'),
        workspace=requested?(globalThis.ReserveFeatures?globalThis.ReserveFeatures.workspace(requested):requested):dashboardDestination(page),
        courseId=params.get('course'),
        id=params.get('item');
      if(['work','assignments','plan','hub','materials','inbox','grades','review'].includes(workspace)||/^\d+$/.test(courseId||''))dashboardState={workspace,courseId};
      if(!requested&&page==='assignments'&&validItem(id)&&dashboardState)launchItem=id;
    }
    registerFont();
    pageAppearance=feature('native-appearance')?globalThis.ReserveNativePage?.create():null;
    if(pageAppearance){globalThis.ReservePageAppearance=pageAppearance;pageAppearance.start().catch(()=>{});}
    dockButton.hidden=!feature('dashboard');
    // (a side of Split has its own dock, Canvas Harness and Tools, as the tab's page has: a press on Canvas Harness opens Home in that side)
    document.body.append(dock);
    if(isDashboard&&!feature('dashboard')&&globalThis.ReserveSite?.pane?.()!==true)featureSettings=globalThis.ReserveSettingsDock?.mountLauncher(dockRoot);
    if(!isDashboard||!feature('dashboard')){
      if(!feature('tools'))return;
      const button=document.createElement('button');
      button.className='reserve-dock-button';
      button.textContent='Tools';
      button.title='Quick open, Plan and Calculator · Ctrl K outside an editor';
      button.setAttribute('aria-label','Open Canvas Harness tools');
      dockRoot.append(button);
      const css=document.createElement('style');css.textContent='.rd-native-tools{position:fixed;inset:0 auto auto 0;width:0;min-height:0;padding:0;background:none}.reserve-tool-status{display:block;position:absolute;bottom:48px;right:0;width:260px;max-width:calc(100vw - 40px);padding:10px 13px;border:1px solid #dfe3e8;border-radius:9px;box-shadow:0 3px 15px #17212c10;background:#fff;color:#425062;font:12px/1.5 system-ui}.reserve-tool-status[hidden]{display:none}.reserve-dock-button+.reserve-dock-button{margin-left:6px}';dockRoot.append(css);
      nativeTools=globalThis.ReserveNativeTools?.create({button,dockRoot});
      if(feature('ai')&&globalThis.CanvasHarnessAgentClient&&!/\/quizzes\/[^/?#]+\/(?:take|resume)(?:[/?#]|$)/i.test(location.href)){
        const visitSession=globalThis.ReserveToolboxSession?.create({client:ReserveAPI.createClient(),createStore:ReserveStorage.createStore,origin:location.origin});
        visitSession?.open().catch(()=>{}).finally(()=>visitSession.destroy());
      }
      return;
    }
    try{
      // (also 'hidden'/'leave': a pause or a trip to the back-forward cache released the cover before this ran)
      const late=['deadline','no-cover','hidden','leave'].includes(startup?.releasedBy);
      wanted=wanted&&params.get('reserve')!=='native'&&(!!startup?.canReveal()||(late&&!canvasChoice));
      if(wanted&&late)manualOpen=true;
    }catch{wanted=false;startup?.release();}
    // Styles preload while the session verifies identity; no account data bypasses it.
    if(wanted){start();watchStart();}
  }
  // An automatic start that has not shown Canvas Harness after twenty seconds in view (longer than Canvas's fifteen-second answer
  // limit) gets one fresh start, then one page reload per visit: never a loop, never after the student chose or used
  // Canvas's page, nor after Canvas refused the account. Each start runs its own account check. A start that Canvas answered
  // in the last fifteen seconds is still loading (many courses, much work, a slow day): it is left to finish.
  const RELOADED='reserve:start-reload';
  // Multitask (the desk): the flag is the tab's (Canvas's session storage is shared with the top page), so a Home in a pane
  // of the desk neither sets nor clears it, and never reloads by itself.
  const tabFlag=()=>globalThis.ReserveSite?.pane?.()!==true;
  function watchStart(tries=0){
    globalThis.clearTimeout?.(startWatch);
    startWatch=setTimeout(()=>{
      if(canvasChoice||noRetry||bootStopped||!isDashboard||params.get('reserve')==='native')return;
      if(host&&!host.hidden){if(tabFlag())try{sessionStorage.removeItem(RELOADED);}catch{}return;}
      if(document.visibilityState==='hidden'){const shown=()=>{document.removeEventListener('visibilitychange',shown);watchStart(tries);};document.addEventListener('visibilitychange',shown);return;}
      if(document.querySelector('#login_form, #new_login, .ic-Login'))return;
      // A failure that was reported belongs to the quick retries above (and their own last resort); this watch is for a
      // start that neither shows nor fails. A retry still running gets its own time first.
      if(heal.gaveUp||heal.code==='signed-out'||heal.code.startsWith('other-'))return;
      if(heal.timer||stamp()-heal.attemptAt<15000){watchStart(tries);return;}
      globalThis.ReserveStartupNote?.('start watch '+tries);step('stall '+tries);
      if(tries===0){openAfresh();watchStart(1);return;}
      // A page that still cannot start stays on Canvas, with the Canvas Harness button to try again.
      try{if(!tabFlag()||sessionStorage.getItem(RELOADED))return;sessionStorage.setItem(RELOADED,'1');}catch{return;}
      step('reload stall');if(record&&!record.outcome)record.outcome='reload';
      Promise.race([saveRecord(),new Promise(done=>globalThis.setTimeout?.(done,400))]).then(()=>location.reload(),()=>location.reload());
    },20000);
  }
  // Canvas's remaining scripts and markup do not need to block a verified
  // dashboard. Native course tools still initialize after parsing completes.
  function armLaunch(){
    launchAttempt=()=>{
      if(bootStopped)return;
      if(!document.head||!document.body||(isDashboard&&!contentRead())||(!isDashboard&&document.readyState==='loading'))return;
      stopWaiting();
      // A page on the domain without a Canvas layout (an Instructure website, a school page on its own address) is left untouched.
      if(!globalThis.ReserveSite.canvasPage?.(document)){startup?.release();return;}
      try{initialize();}catch{step('fail initialize');showCanvas(false);}
    };
    document.addEventListener('DOMContentLoaded',launchAttempt,{once:true});
    if(typeof MutationObserver==='function'){
      launchObserver=new MutationObserver(()=>launchAttempt?.());
      launchObserver.observe(document.documentElement||document,{childList:true,subtree:true});
    }
    launchAttempt();
  }
  Promise.all([startup?.preferences||chrome.storage.local.get('reserve:enabled'),globalThis.ReserveFeatureLoad]).then(([saved,loaded])=>{
    mark('enabledPreference');
    if(saved['reserve:enabled']===false){settle('off');return;}
    // The add-ons could not load (the worker refused or never answered, after feature-loader.js's own tries): nothing
    // here can start, so the Dashboard gets its one reload per visit.
    if(loaded?.ok===false){step('fail features');if(isDashboard&&!lastResort('features'))settle('canvas');return;}
    launchReady=true;
    if(bootStopped)return;
    armLaunch();
  }).catch(()=>{step('fail launch');showCanvas(false);});
  })();
})();
