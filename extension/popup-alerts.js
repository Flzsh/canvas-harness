/*! Canvas Harness · Deadline alerts in the popup · Original creator Flzsh · GPL-3.0-only. */
// The popup's row and panel for Deadline alerts (the alerts themselves: deadline-alerts-worker.js). The row shows whether
// alerts are on and when the next one comes; the panel holds the switch, what is coming, when to alert, quiet hours and
// the courses. The browser's "notifications" permission is asked for with the press that turns alerts on, and only then.
(function(root){
 'use strict';
 const A=root.ReserveDeadlineAlerts,Art=root.ReserveAlertsArt,doc=root.document,chrome=root.chrome;
 if(!A||!Art||!doc?.getElementById||!chrome?.storage?.local)return;
 const PERM={permissions:['notifications']};
 const KIND_NAMES={evening:'Evening before',morning:'Morning of',hours3:'3 hours',hours1:'1 hour'};
 const TIMES={from:[20,21,22,23,0].map(h=>h*60),to:[5,6,7,8,9].map(h=>h*60)};
 const $=id=>doc.getElementById(id);
 const hourName=min=>{const h=Math.floor(min/60)%24;return (h%12||12)+' '+(h<12?'AM':'PM');};
 const el=(tag,attrs={},text)=>{
   const n=doc.createElement(tag);
   for(const [k,v]of Object.entries(attrs))n.setAttribute(k,v);
   if(text!=null)n.textContent=text;
   return n;
 };
 let state=null,closed=false,opened=false,wanted=false,writes=Promise.resolve(),timer=0,statusTimer=0;
 try{build();}catch{}
 function build(){
  // (the Quick settings list: the one that holds the Look row)
  const look=doc.querySelector('[data-detail="look"]'),nav=look&&[...doc.querySelectorAll('nav')].find(n=>n.querySelector('[data-detail="look"]')===look),main=$('main-view'),detail=$('detail-view');
  if(!nav||!main||!detail)return;
  // the row: a drawing, a name, and the state
  const row=el('button',{type:'button',class:'setting-row pi-i al-row',id:'alerts-row'});row.hidden=true;
  row.innerHTML=Art.icon+'<span><b>Deadline alerts</b><small id="alerts-value">Off</small></span><i aria-hidden="true">›</i>';
  if(typeof look.after==='function')look.after(row);else nav.append(row);
  // the panel
  const panel=el('div',{'data-panel':'alerts',class:'al-panel'});panel.hidden=true;
  // (the switch is the popup's own drawing, as its header's)
  const track=doc.querySelector('.switch-track')?.innerHTML||'';
  panel.innerHTML=
   '<div class="rows drawn"><label class="setting-row switch al-head">'+Art.big+'<span><b>Show alerts</b></span><input id="alerts-on" type="checkbox" role="switch"><span class="switch-track" aria-hidden="true">'+track+'</span></label></div>'+
   '<section id="alerts-coming-box" class="al-coming-box" aria-labelledby="alerts-coming-title" hidden><h3 id="alerts-coming-title" class="al-legend">Coming</h3><ol id="alerts-coming" class="al-coming rows drawn"></ol></section>'+
   '<fieldset class="al-when"><legend>When</legend><div class="al-grid" id="alerts-grid"></div></fieldset>'+
   '<fieldset class="al-quiet" aria-label="Quiet hours"><div class="al-quiet-row" id="alerts-quiet-row"></div></fieldset>'+
   '<fieldset id="alerts-courses" class="al-courses" hidden><legend>Courses</legend><div id="alerts-chips" class="al-chips"></div></fieldset>';
  detail.append(panel);
  // the presses: a drawing and a short name each (pressed: chosen)
  const tile=(attrs,art,name)=>{const b=el('button',{type:'button',class:'al-tile','aria-pressed':'false',...attrs});b.innerHTML=art;b.append(el('b',{},name));return b;};
  const time=(id,name,mins)=>{
    const l=el('span',{class:'al-time'});
    l.innerHTML=(id==='alerts-to'?'<i aria-hidden="true">–</i>':'')+'<select id="'+id+'" aria-label="Quiet hours, '+name+'">'+mins.map(m=>'<option value="'+m+'">'+hourName(m)+'</option>').join('')+'</select>';
    return l;
  };
  $('alerts-grid').append(...A.KINDS.map(k=>tile({'data-alert-kind':k},Art.kinds[k],KIND_NAMES[k])));
  $('alerts-quiet-row').append(tile({id:'alerts-quiet'},Art.quiet,'Quiet hours'),time('alerts-from','from',TIMES.from),time('alerts-to','to',TIMES.to));
  const back=$('back'),title=$('detail-title'),toggle=$('alerts-on');
  function open(){
   if(row.hidden)return;
   opened=true;main.hidden=true;detail.hidden=false;if(title)title.textContent='Deadline alerts';
   for(const p of doc.querySelectorAll('[data-panel]'))p.hidden=p!==panel;
   back?.focus?.();void refresh();
  }
  const closedPanel=()=>{if(opened&&detail.hidden){opened=false;if(!row.hidden)row.focus?.();}};
  row.addEventListener('click',open);
  // (asked for from a page, popup.js: opened as soon as its row is there)
  const ask=()=>{wanted=true;if(!row.hidden){wanted=false;open();}};
  root.ReservePopupAlerts={open:ask};if(root.ReservePopupWants==='alerts')ask();
  // (Back and Escape are popup.js's; after them the focus comes back to this row. Only in a real page: a test's small
  // stand-in DOM keeps one listener per event, and this one must not take the place of popup.js's.)
  const real=typeof root.Node==='function'&&main instanceof root.Node;
  if(real){back?.addEventListener('click',closedPanel);doc.addEventListener('keydown',event=>{if(event.key==='Escape')closedPanel();});}

  // ---------------------------------------------------------------- drawing the state
  function draw(){
   const s=state;
   row.hidden=!s?.feature;if(row.hidden&&opened&&!detail.hidden){back?.click?.();}
   if(wanted&&!row.hidden){wanted=false;open();}
   if(!s)return;
   const prefs=A.clean(s.prefs),next=s.on?s.coming?.[0]:null;
   // (on, but with no look at Canvas saved here, or not the last one: the alerts wait for the next)
   const waits=s.data==='none'||s.data==='behind';
   const value=$('alerts-value');if(value)value.textContent=!s.on?'Off':waits?'On · waiting for Canvas':next?'On · next '+next.when:'On';
   toggle.checked=!!s.on;
   const list=$('alerts-coming'),box=$('alerts-coming-box');
   if(list&&box){
    list.textContent='';
    for(const c of s.on?(s.coming||[]).slice(0,2):[]){
      const li=el('li',{class:'al-coming-row','data-course':c.course||''});
      li.append(el('span',{},(c.kind==='moved'?'New date · ':'')+c.title),el('b',{},c.when));
      list.append(li);
    }
    box.hidden=!(s.on&&s.coming?.length);
   }
   for(const b of panel.querySelectorAll('[data-alert-kind]'))b.setAttribute('aria-pressed',String(prefs.when.includes(b.dataset.alertKind||b.getAttribute('data-alert-kind'))));
   $('alerts-quiet')?.setAttribute('aria-pressed',String(prefs.quiet.on));
   const from=$('alerts-from'),to=$('alerts-to');
   if(from){if(!TIMES.from.includes(prefs.quiet.from))addOption(from,prefs.quiet.from);from.value=String(prefs.quiet.from);}
   if(to){if(!TIMES.to.includes(prefs.quiet.to))addOption(to,prefs.quiet.to);to.value=String(prefs.quiet.to);}
   const chips=$('alerts-chips'),courses=Array.isArray(s.courses)?s.courses:[];
   if(chips){
    chips.textContent='';
    courses.forEach((c,i)=>{
      const b=el('button',{type:'button',class:'al-chip','data-course':String(c.id),'aria-pressed':String(!prefs.off.includes(String(c.id)))});
      b.innerHTML=Art.tick(50+i*7);
      b.append(el('b',{},c.name||'Course'));
      b.addEventListener('click',()=>{const off=new Set(A.clean(state?.prefs).off),id=String(c.id);if(off.has(id))off.delete(id);else off.add(id);save({off:[...off]});});
      chips.append(b);
    });
    $('alerts-courses').hidden=!courses.length;
   }
  }
  function addOption(select,min){if([...(select.options||[])].some(o=>o.value===String(min)))return;select.append(el('option',{value:String(min)},hourName(min)));}

  // ---------------------------------------------------------------- reading and saving
  async function refresh(){
   let reply=null;try{reply=await chrome.runtime.sendMessage({target:'ch-alerts',op:'peek'});}catch{}
   if(closed)return;
   if(reply?.ok&&reply.result){state=reply.result;draw();}
   else if(!state){row.hidden=true;}
  }
  const later=()=>{clearTimeout(timer);timer=setTimeout(()=>void refresh(),350);};
  // A write reads what is saved first: the worker may have just turned alerts on (the browser's answer reached it first).
  function write(change){
   writes=writes.catch(()=>{}).then(async()=>{
    const saved=A.clean((await chrome.storage.local.get(A.KEY))[A.KEY]),next=A.clean(typeof change==='function'?change(saved):{...saved,...change});
    await chrome.storage.local.set({[A.KEY]:next});
    if(state)state={...state,prefs:next};
    return next;
   });
   return writes;
  }
  function save(change){
   if(state)state={...state,prefs:A.clean({...A.clean(state.prefs),...change})};draw();
   write(change).then(()=>{notice('Saved.');later();},()=>{notice('Could not save. Try again.',true);void refresh();});
  }
  function notice(text,error=false){
    const s=$('status');
    if(!s)return;
    clearTimeout(statusTimer);
    s.textContent=text;
    s.hidden=!text;
    s.classList?.toggle?.('error',error);
    if(text&&!error)statusTimer=setTimeout(()=>{s.hidden=true;s.textContent='';},3500);
  }

  // ---------------------------------------------------------------- the controls
  // Turning alerts on asks the browser with the press itself (after any wait it would not ask). The popup can close
  // under the browser's question: the note left first lets the worker finish turning them on.
  toggle.addEventListener('change',()=>{
   if(!toggle.checked){write({on:false}).then(()=>{notice('Saved.');return refresh();},()=>{toggle.checked=true;notice('Could not save. Try again.',true);});return;}
   let asked;
   try{
     void chrome.storage.local.set({[A.ASK]:Date.now()}).catch(()=>{});
     asked=chrome.permissions?.request?chrome.permissions.request(PERM):Promise.resolve(false);
   }catch{asked=Promise.resolve(false);}
   Promise.resolve(asked).then(async given=>{
    if(!given){toggle.checked=false;notice('Alerts need the browser to allow them.',true);return;}
    await write(saved=>saved.on?saved:{...saved,on:true,since:Date.now()});notice('Saved.');
   }).catch(()=>{toggle.checked=false;notice('Could not turn alerts on. Try again.',true);})
    .then(()=>chrome.storage.local.remove(A.ASK)).catch(()=>{}).then(()=>refresh());
  });
  for(const b of panel.querySelectorAll('[data-alert-kind]'))b.addEventListener('click',()=>{
   const kind=b.dataset.alertKind||b.getAttribute('data-alert-kind'),when=new Set(A.clean(state?.prefs).when);
   // (one time always stays chosen: alerts that are on come at some time)
   if(when.has(kind)){if(when.size<2)return;when.delete(kind);}else when.add(kind);save({when:A.KINDS.filter(k=>when.has(k))});
  });
  $('alerts-quiet')?.addEventListener('click',()=>{const q=A.clean(state?.prefs).quiet;save({quiet:{...q,on:!q.on}});});
  for(const [id,key]of [['alerts-from','from'],['alerts-to','to']])
    $(id)?.addEventListener('change',()=>{const q=A.clean(state?.prefs).quiet,v=parseInt($(id).value,10);if(Number.isInteger(v))save({quiet:{...q,[key]:v}});});

  const changed=(changes,area)=>{if(area==='local'&&Object.keys(changes||{}).some(k=>k===A.KEY||k.startsWith('reserve:v1:')||k.startsWith('reserve:features')||k==='reserve:enabled'))later();};
  chrome.storage.onChanged?.addListener?.(changed);
  try{chrome.permissions?.onAdded?.addListener?.(later);chrome.permissions?.onRemoved?.addListener?.(later);}catch{}
  if(real)root.addEventListener('pagehide',()=>{closed=true;clearTimeout(timer);clearTimeout(statusTimer);chrome.storage.onChanged?.removeListener?.(changed);});
  void refresh();
 }
})(globalThis);
