/*! Canvas Harness: hand in at the tool. */
// Work a teacher set up to be handed in through an outside tool (Canvas's external-tool submission: Gradescope, a
// publisher's site) carries a small drawn tag saying so wherever it is listed (Up next, Week, the Planner, the
// assignment's reader and its own page in Canvas), and a Mark done that is Canvas Harness's own local one (the student's record,
// tasks[id].checkedOff, as the Planner's tick and the reader keep it), so it stops looking unfinished once it is handed
// in there. Nothing here reads the outside site, asks it anything or writes to Canvas: the tag comes from Canvas's own
// submission type and the host name of the tool's link. New Quizzes and the other tools Canvas runs itself are handed in
// inside Canvas and never tagged.
(function(root){
 'use strict';
 const FEATURE='dashboard';// part of the dashboard's own lists, so it has no switch of its own
 const core=()=>root.ReserveCore||(typeof module==='object'&&module.exports?require('./core.js'):null);
 const TOOL_TYPES=Object.freeze(['external_tool','basic_lti_launch']);
 // (Canvas's own: New Quizzes on *.quiz-lti-*.instructure.com, Studio on instructuremedia.com, the school's Canvas itself)
 const CANVAS_OWN=Object.freeze(['instructure.com','instructuremedia.com','canvaslms.com']);
 // The tools students meet most, by the host of their link; any other host is "the tool".
 const TOOLS=Object.freeze([['gradescope.com','Gradescope'],['mheducation.com','McGraw Hill'],['pearson.com','Pearson'],['pearsoned.com','Pearson'],['mathxl.com','Pearson'],
  ['webassign.net','WebAssign'],['cengage.com','Cengage'],['wileyplus.com','WileyPLUS'],['wiley.com','Wiley'],['macmillanlearning.com','Macmillan'],['aleks.com','ALEKS'],
  ['savvas.com','Savvas'],['turnitin.com','Turnitin'],['deltamath.com','DeltaMath'],['edpuzzle.com','Edpuzzle'],['perusall.com','Perusall'],['hypothes.is','Hypothesis'],
  ['labster.com','Labster'],['khanacademy.org','Khan Academy'],['zybooks.com','zyBooks'],['codehs.com','CodeHS'],['ixl.com','IXL'],['vhlcentral.com','VHL Central'],
  ['commonlit.org','CommonLit'],['newsela.com','Newsela'],['noredink.com','NoRedInk'],['quizlet.com','Quizlet'],['desmos.com','Desmos'],['flip.com','Flip'],['github.com','GitHub']]);
 const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const within=(host,domain)=>host===domain||host.endsWith('.'+domain);
 const on=()=>{try{return !root.ReserveFeatures||root.ReserveFeatures.enabled(FEATURE)!==false;}catch{return true;}};
 function hostOf(value){
  const host=String(value??'').trim().toLowerCase().replace(/^(?:www|api)\./,'');
  return host.length<=80&&/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/.test(host)?host:'';
 }
 function toolName(value){const host=hostOf(value);return host?TOOLS.find(([domain])=>within(host,domain))?.[1]||'':'';}
 // A normalised assignment (core.js) handed in at an outside tool: {host,name}, else null. Every one of its submission types
 // is the tool's (with a Canvas dropbox beside it, it is handed in in Canvas), it is no quiz, it is not locked (what a
 // teacher holds back is not ours to name), and its tool has a real host that is not Canvas's own.
 function detect(item){
  if(!item||typeof item!=='object'||item.personal===true||String(item.id??'').startsWith('local-'))return null;
  const types=Array.isArray(item.submissionTypes)?item.submissionTypes.map(String):[];
  if(!types.length||!types.every(type=>TOOL_TYPES.includes(type)))return null;
  if(item.quiz||item.quizId||item.locked===true)return null;
  const host=hostOf(item.externalTool);
  if(!host||CANVAS_OWN.some(domain=>within(host,domain)))return null;
  return {host,name:toolName(host)};
 }
 // 'canvas': Canvas already counts it (the tool reported back, or excused); 'marked': marked done here; 'open'; '' not tool work
 function status(item,mine,complete=core()?.isComplete){
  if(!detect(item))return '';
  if(typeof complete==='function'&&complete(item))return 'canvas';
  return mine?.checkedOff===true?'marked':'open';
 }
 // (once Canvas counts it or it is marked done here, the tag says it was handed in there)
 const label=(t,done=false)=>(done?'Handed in at ':'Hand in at ')+(t.name||'the tool');
 // the drawings: an arrow leaving a tray, in the pen's hand; and the Planner's tick (planner-ui.js TICK), a loose ring
 // with its wash set a little off the line and a tick that draws itself
 const GLYPH='<svg class="rd-handin-glyph" viewBox="0 0 12 12" aria-hidden="true" focusable="false"><g fill="none" stroke="currentColor" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round"><path d="M1.6 6.8Q1.5 8.7 1.7 10.2Q1.8 10.9 2.6 10.9Q5.6 11.1 8.6 10.9Q9.4 10.8 9.5 10.1L9.6 8.5"/><path d="M4.5 7.4Q7.2 4.7 10.1 2"/><path d="M6.7 1.8Q8.5 1.7 10.2 1.9Q10.3 3.6 10.2 5.3"/></g></svg>';
 const TICK='<svg class="rd-handin-tick" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path class="w" d="M13 4.4c4.6 0 8.2 3.6 8.1 8.3-.1 4.5-3.7 8.2-8.3 8.1-4.6-.1-8.1-3.7-8-8.3.1-4.5 3.6-8.1 8.2-8.1z"/><path class="o" d="M12 3.2c4.9-.1 8.9 3.8 8.8 8.9-.1 4.9-4 8.8-8.9 8.7-4.8-.1-8.7-4-8.6-8.9C3.4 7 7.2 3.3 12.4 3.4c.8 0 1.6.1 2.3.3"/><path class="t" pathLength="1" d="M7.4 12.6l3.2 3.3 6.4-7.6"/></svg>';
 // the study tags' punched paper tag (refresh.css .rd-study-tag): a wash set a little off its pen line
 const WASH='url("data:image/svg+xml,%3Csvg%20xmlns%3D%27http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%27%20width%3D%2760%27%20height%3D%2722%27%20viewBox%3D%270%200%2060%2022%27%3E%3Cpath%20d%3D%27M1.7%2011.1%20L7.7%202.4%20Q30%201.6%2054.5%202.2%20Q58.2%202.4%2058.4%205.7%20L58.5%2016.5%20Q58.2%2019.7%2054.7%2019.9%20Q30%2020.5%207.8%2019.7%20Z%20M9.4%2011%20a2%202%200%201%200%20-4%200%20a2%202%200%201%200%204%200%20Z%27%20fill%3D%27%23000%27%20fill-rule%3D%27evenodd%27%2F%3E%3C%2Fsvg%3E") 10 8 10 12 stretch';
 const LINE='url("data:image/svg+xml,%3Csvg%20xmlns%3D%27http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%27%20width%3D%2760%27%20height%3D%2722%27%20viewBox%3D%270%200%2060%2022%27%3E%3Cpath%20d%3D%27M1.7%2011.1%20L7.7%202.4%20Q30%201.6%2054.5%202.2%20Q58.2%202.4%2058.4%205.7%20L58.5%2016.5%20Q58.2%2019.7%2054.7%2019.9%20Q30%2020.5%207.8%2019.7%20Z%27%20fill%3D%27none%27%20stroke%3D%27%23000%27%20stroke-width%3D%271.4%27%20stroke-linejoin%3D%27round%27%2F%3E%3Cpath%20d%3D%27M9.4%2011%20a2%202%200%201%200%20-4%200%20a2%202%200%201%200%204%200%20Z%27%20fill%3D%27none%27%20stroke%3D%27%23000%27%20stroke-width%3D%271.2%27%2F%3E%3Cpath%20d%3D%27M52.6%2017.6%20L54.4%2015.2%20M54.6%2017.8%20L56.4%2015.4%20M56.5%2017.9%20L57.6%2016.4%27%20stroke%3D%27%23000%27%20stroke-opacity%3D%27.45%27%20stroke-width%3D%27.8%27%20stroke-linecap%3D%27round%27%2F%3E%3C%2Fsvg%3E") 10 8 10 12 stretch';
 const TAG_PARTS=(sel,ink)=>sel+'::before,'+sel+'::after{content:"";position:absolute;inset:0;z-index:-1;box-sizing:border-box;border:solid transparent;border-width:10px 8px 10px 12px;pointer-events:none}'
  +sel+'::before{background:var(--handin-wash);translate:1.1px 1.3px;-webkit-mask-box-image:'+WASH+'}'
  +sel+'::after{background:'+ink+';-webkit-mask-box-image:'+LINE+'}';
 // The dashboard's part (its shadow root, beside its own sheets): the kraft tag, and Mark done, a drawn ring and its name.
 // (clay only while pressed)
 const CSS='.rd .rd-handin{display:inline-flex;align-items:center;flex-wrap:wrap;gap:4px 10px;min-width:0;max-width:100%;vertical-align:middle}'
  +'.rd .rd-handin-tag{--handin-wash:#E9D5AE;position:relative;isolation:isolate;display:inline-flex;align-items:center;gap:5px;height:22px;padding:0 10px 0 16px;color:var(--rd-ink);font:600 11.5px/1 "Segoe UI Variable Text","Segoe UI",system-ui,sans-serif;letter-spacing:0;white-space:nowrap;rotate:-1.2deg}'
  +TAG_PARTS('.rd .rd-handin-tag','var(--rd-ink)')
  +'.rd .rd-handin-glyph{width:12px;height:12px;flex:none;overflow:visible}'
  // the words and the arrow keep their ink on the paper whatever a theme kit does to the spans of a line (the train
  // scene's kit makes every span take its line's colour, and the reader's facts muted or teal, with !important: a text
  // fill is not a colour, so it holds)
  +'.rd .rd-handin .rd-handin-tag{-webkit-text-fill-color:var(--rd-ink)}.rd .rd-handin .rd-handin-glyph{color:var(--rd-ink)}'
  +'.rd[data-theme=dark] .rd-handin-tag{--handin-wash:#5A4A33}.rd[data-theme=dark] .rd-handin-tag::after{background:#D2C8B2}'
  +'.rd .rd-handin .rd-handin-done{display:inline-flex;align-items:center;gap:5px;min-height:24px;margin:0;padding:1px 6px 1px 1px;border:0;border-radius:0;background:none;box-shadow:none;color:var(--rd-ink);font:600 12px/1.2 "Segoe UI Variable Text","Segoe UI",system-ui,sans-serif;white-space:nowrap;cursor:pointer}'
  +'.rd .rd-handin .rd-handin-done:focus-visible{outline:2px solid var(--rd-accent,#C96442);outline-offset:2px;border-radius:6px}'
  +'.rd .rd-handin-done .rd-handin-tick{width:20px;height:20px;flex:none;overflow:visible}'
  +'.rd .rd-button.rd-handin-done .rd-handin-tick{width:18px;height:18px}'
  +'.rd .rd-handin-tick .w{fill:var(--handin-ring,#F0E6D2);translate:.8px 1px;transition:translate 140ms ease}'
  +'.rd .rd-handin-tick .o{fill:none;stroke:currentColor;stroke-width:1.4;stroke-linecap:round}'
  +'.rd .rd-handin-tick .t{fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round;stroke-dasharray:1;stroke-dashoffset:1;transition:stroke-dashoffset 180ms ease,opacity 140ms}'
  +'.rd[data-input=pointer] .rd-handin-done:hover .w{translate:0 0}.rd[data-input=pointer] .rd-handin-done:hover .t{stroke-dashoffset:.55;opacity:.4}'
  +'.rd .rd-handin-done:active .t{stroke:#A9522F;stroke-dashoffset:0;opacity:1}'
  +'.rd[data-theme=dark] .rd-handin-done{--handin-ring:#3B362F}'
  // the reader: the tag on a line of its own under the facts, with no dot before it (the line begins a dot's width early and
  // is cut there, refresh.css: the tag starts where the words do)
  +'.rd .rd-reader-facts>.rd-handin{flex:0 0 calc(100% - 18px);margin:6px 0 0 18px}.rd .rd-reader-facts>.rd-handin::before{content:none}'
  // the Planner's quiet line has room for no name (at 1920 px the tool's and the course's names both came out cut short):
  // the tag there is its drawing alone, the same paper and arrow as on Up next, with no dot before it
  +'.rd .rd-plan-meta>.rd-handin{flex:none;gap:0;flex-wrap:nowrap}.rd .rd-plan-meta>.rd-handin::before{content:none}'
  +'.rd .rd-plan-meta .rd-handin-tag{width:34px;height:20px;padding:0 7px 0 15px;rotate:none}'
  // and the line never cuts it: in a narrow day list (the month view's at 1366 px) the line's share left no room for the
  // due time and the drawing, so a tagged line keeps room for all it holds and the task's name gives way (its ellipsis)
  +'.rd .rd-plan-meta:has(>.rd-handin){min-width:min-content}'
  +'@media (prefers-reduced-motion:reduce){.rd .rd-handin-tick *{transition:none}}';
 // (one <style> after the host's own sheets, as content.js keeps its own there; a new host gets it at its next render)
 function styleHost(){
  try{
   const doc=root.document,shadow=doc?.getElementById?.('reserve-companion-host')?.shadowRoot;
   if(!shadow||shadow.querySelector?.('style[data-rd-handin]'))return;
   const style=doc.createElement('style');style.setAttribute('data-rd-handin','');style.textContent=CSS;shadow.append(style);
  }catch{}
 }
 function tagHTML(t,place,E,done=false){
  // (the Planner's line is short: the drawing alone; screen readers hear the whole tag)
  if(place==='plan')return `<span class="rd-handin-tag" data-place="plan" data-done="${done}">${GLYPH}<span class="rd-sr-only">${E(label(t,done))}</span></span>`;
  return `<span class="rd-handin-tag" data-place="${E(place)}" data-done="${done}">${GLYPH}<span>${E(label(t,done))}</span></span>`;
 }
 const doneOf=(item,{local,complete}={})=>['canvas','marked'].includes(status(item,local?.[item.id],complete));
 // ---- for the dashboard (dashboard-view.js row and reader, planner-ui.js rowHTML) ----
 function tag(item,{E=esc,place='row',local,complete}={}){
   const t=on()&&detect(item);
   if(!t)return '';
   styleHost();
   return `<span class="rd-handin">${tagHTML(t,place,E,doneOf(item,{local,complete}))}</span>`;
 }
 // Mark done: the dashboard's own check-off (dashboard.js checkOff), drawn through the host's button helper
 function markDone(item,{E=esc,action,local={},complete,place='row'}={}){
  const put=action;
  if(typeof put!=='function'||!on()||status(item,local?.[item.id],complete)!=='open')return '';
  styleHost();
  return put('check-off',TICK+'<span>Mark done</span>',`data-id="${E(item.id)}" aria-label="Mark done: ${E(item.name)}"`,place==='reader'?'rd-button rd-handin-done':'rd-handin-done');
 }
 function row(item,h={}){const t=on()&&detect(item);if(!t)return '';styleHost();return `<span class="rd-handin">${tagHTML(t,'row',h.E||esc,doneOf(item,h))}${markDone(item,{...h,place:'row'})}</span>`;}
 // the Planner's entries carry no submission types: their assignment is found by id in the workspace's items
 const maps=new WeakMap();
 function forId(c,id){
  const items=c?.items;if(!Array.isArray(items)||id==null)return null;
  let map=maps.get(items);if(!map){map=new Map(items.filter(x=>x&&x.id!=null).map(x=>[String(x.id),x]));maps.set(items,map);}
  return map.get(String(id))||null;
 }
 function plan(entry,c,{E=esc,complete}={}){
   if(!entry||entry.personal)return '';
   const item=forId(c,entry.id);
   return item?tag(item,{E,place:'plan',local:c?.local,complete}):'';
 }

 // ---- the assignment's own page in Canvas ----------------------------------------------------------------------------
 // In the page's own flow at the top of its content (never fixed, never near Submit): the tag, and Mark done (pressed:
 // Marked done; pressed again it is put back). Canvas's page stays light. Its data: the account's saved Canvas snapshot
 // (the dashboard's), else Canvas's own assignment record; the mark is written to the account's own Canvas Harness record only,
 // after Canvas says once more that the same account is signed in.
 const PAGE=/^\/courses\/(\d+)\/assignments\/(\d+)\/?$/;
 const pageIds=(loc=root.location)=>{const m=PAGE.exec(String(loc?.pathname||''));return m?{courseId:m[1],id:m[2]}:null;};
 const PEN='url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 width=%2790%27 height=%2790%27 viewBox=%270 0 90 90%27%3E%3Cpath fill=%27none%27 stroke=%27%23000%27 stroke-width=%273%27 stroke-linecap=%27round%27 d=%27M24 6.2C34 5.4 56 6.6 66 5.8C77 5.6 84.6 12 84.4 24C85 36 83.8 54 84.6 66C84.8 77.6 78 84.6 66 84.4C54 85 36 83.8 24 84.6C12.4 84.8 5.4 78 5.6 66C5 54 6.2 36 5.4 24C5.2 12.6 11.6 6 21.4 6.4C24 6.3 27 5.6 29.6 4.8%27/%3E%3C/svg%3E") 30 30 30 30 stretch';
 // (the tag and the button keep their own ink: a text fill set on the page from outside, as Dark Canvas pages does, is
 // inherited into this shadow root and would turn their words light on light paper)
 const PAGE_CSS=':host{all:initial;display:flex;flex-wrap:wrap;align-items:center;gap:8px 16px;margin:0 0 16px;color:#141413;font:13px/1.3 "Segoe UI",Lato,system-ui,sans-serif}:host([hidden]){display:none}'
  +'.tag{--handin-wash:#E9D5AE;position:relative;isolation:isolate;display:inline-flex;align-items:center;gap:6px;height:22px;padding:0 12px 0 17px;color:#141413;-webkit-text-fill-color:currentcolor;font:600 12.5px/1 "Segoe UI",Lato,system-ui,sans-serif;white-space:nowrap;rotate:-1.2deg}'
  +TAG_PARTS('.tag','#141413')
  +'.rd-handin-glyph{width:13px;height:13px;flex:none;overflow:visible}'
  +'.done{position:relative;flex:none;display:inline-flex;align-items:center;gap:7px;margin:4px;padding:5px 11px 5px 7px;border:0;border-radius:12px;background:#FAF9F5;color:#141413;-webkit-text-fill-color:currentcolor;font:600 13px/1.2 Literata,Georgia,"Palatino Linotype",serif;white-space:nowrap;cursor:pointer;box-shadow:2px 3px 0 #E3D9C6;transition:transform 120ms cubic-bezier(.25,.1,.25,1),box-shadow 120ms cubic-bezier(.25,.1,.25,1),background-color 140ms}'
  +'.done::after{content:"";position:absolute;inset:-4px;border:13px solid transparent;pointer-events:none;background:#2B2A27;-webkit-mask-box-image:'+PEN+'}'
  +'.done:hover{transform:translateY(-1px);background:#FFFDF8;box-shadow:2px 4px 0 #E3D9C6}.done:active{transform:translateY(1px);background:#F1ECE0;box-shadow:0 1px 0 #E3D9C6}.done:focus-visible{outline:3px solid #C96442;outline-offset:5px}'
  +'.done[disabled]{cursor:progress}.done[hidden]{display:none}'
  +'.rd-handin-tick{width:20px;height:20px;flex:none;overflow:visible}.rd-handin-tick .w{fill:#F0E6D2;translate:.8px 1px}.rd-handin-tick .o{fill:none;stroke:#141413;stroke-width:1.4;stroke-linecap:round}'
  +'.rd-handin-tick .t{fill:none;stroke:#A9522F;stroke-width:2.1;stroke-linecap:round;stroke-linejoin:round;stroke-dasharray:1;stroke-dashoffset:1;transition:stroke-dashoffset 220ms ease}'
  +'.done[aria-pressed=true] .t{stroke-dashoffset:0}.done:hover:not([aria-pressed=true]) .t{stroke:#141413;stroke-dashoffset:.55;opacity:.4}'
  +'@media(prefers-reduced-motion:reduce){*{transition:none!important}}';
 function page({doc=root.document,api=()=>root.ReserveAPI,storage=()=>root.ReserveStorage,ids=pageIds()}={}){
  if(!doc||!ids)return null;
  let host=null,
    shadow=null,
    button=null,
    name=null,
    tagText=null,
    item=null,
    store=null,
    client=null,
    user=null,
    busy=false,
    loading=null,
    dead=false,
    unsubscribe=null,
    unwait=null;
  const mine=()=>{try{return store?.get?.()?.tasks?.[item.id]||{};}catch{return {};}};
  function draw(){
   if(!host)return;
   const t=!dead&&on()&&item&&detect(item);host.hidden=!t;if(!t)return;
   const now=status(item,mine());
   tagText.textContent=label(t,now==='canvas'||now==='marked');
   button.hidden=now==='canvas';
   const done=now==='marked';
   button.setAttribute('aria-pressed',String(done));button.disabled=busy;
   name.textContent=done?'Marked done':'Mark done';
   button.setAttribute('aria-label',(done?'Marked done: ':'Mark done: ')+(item.name||'this assignment'));
  }
  function place(){
   const content=doc.getElementById('content');if(!content)return false;
   // (below the page switch when it stands there, page-switch.js)
   const first=content.firstElementChild;
   if(first&&first.localName==='reserve-page-switch')first.after(host);else content.prepend(host);
   return true;
  }
  function wait(){
   let observer=null,timer=0;const done=()=>{observer?.disconnect();observer=null;root.clearTimeout?.(timer);unwait=null;};
   try{
     observer=new root.MutationObserver(()=>{if(doc.getElementById('content')&&place()){done();draw();}});
     observer.observe(doc.documentElement||doc.body,{childList:true,subtree:true});
     timer=root.setTimeout?.(done,8000)||0;
     unwait=done;
   }catch{}
  }
  function build(){
   if(host)return;
   host=doc.createElement('reserve-handin-tool');host.hidden=true;
   shadow=host.attachShadow({mode:'open'});
   const style=doc.createElement('style');style.textContent=PAGE_CSS;
   const tagNode=doc.createElement('span');tagNode.className='tag';tagNode.innerHTML=GLYPH;tagText=doc.createElement('span');tagNode.append(tagText);
   button=doc.createElement('button');button.type='button';button.className='done';button.setAttribute('aria-pressed','false');
   button.innerHTML=TICK;name=doc.createElement('span');name.className='l';name.textContent='Mark done';button.append(name);
   button.addEventListener('click',press);
   shadow.append(style,tagNode,button);
   if(place())draw();else wait();
  }
  async function load(){
   if(dead||!on())return;
   const A=api(),S=storage(),C=core();
   if(!A?.createClient||!S?.createStore||!C?.normalizeAssignment)return;
   client=A.createClient();user=await client.profile();if(dead)return;
   store=S.createStore({accountId:String(user.id)});
   const cache=await store.readCache().catch(()=>null);if(dead)return;
   let raw=(Array.isArray(cache?.assignments)?cache.assignments:[]).find(a=>String(a?.id)===ids.id&&String(a?.course_id??a?.courseId??'')===ids.courseId);
   if(!raw)raw=await client.readAssignment(ids.courseId,ids.id,{user}).catch(()=>null);
   const found=raw&&C.normalizeAssignment(raw,{id:ids.courseId});
   if(dead||!detect(found)){store.destroy?.();store=null;return;}
   await store.load();if(dead)return;
   item=found;unsubscribe=store.subscribe?.(()=>draw());
   build();draw();
  }
  // Mark done and its way back: Canvas Harness's own record only (nothing in Canvas changes), and only for the account still signed in
  async function press(){
   if(busy||!item||!store||!client)return;
   const now=status(item,mine());if(now!=='open'&&now!=='marked')return;
   busy=true;draw();
   try{
    const again=await client.profile();
    if(String(again?.id)!==String(user?.id)){stop();return;}
    await store.update(data=>{data.tasks=data.tasks||{};data.tasks[item.id]={...data.tasks[item.id],checkedOff:now==='open'};});
   }catch{}
   finally{busy=false;draw();}
  }
  // (the feature switched off, "On Canvas" off or this page switched off: everything of ours here goes)
  function stop(){dead=true;unwait?.();unsubscribe?.();unsubscribe=null;store?.destroy?.();store=null;host?.remove?.();host=null;}
  loading=load().catch(()=>{});
  return {draw,stop,press,get host(){return host;},get item(){return item;},get loading(){return loading;}};
 }
 const api={FEATURE,TOOL_TYPES,TOOLS,hostOf,toolName,detect,status,label,tag,markDone,row,plan,forId,pageIds,page,CSS};
 root.ReserveToolHandIn=api;
 if(typeof module==='object'&&module.exports){module.exports=api;return;}

 // ---- on the page ----
 // (an assignment's own page, checked here by its path alone, without the page-start models: Edge can run a registered
 // file before them, startup-order.test.cjs. The school's own Canvas is asked of site.js when the selection starts it,
 // by which time features.js, and site.js before it, have run.)
 const doc=root.document,here=()=>{try{return PAGE.test(decodeURIComponent(root.location.pathname));}catch{return false;}};
 if(root.top!==(root.window||root)||!doc||!here())return;
 // On with Tool hand-ins; off with it, with "On Canvas" and with the page switch (features.js resolves this document's
 // selection to nothing while its page is off), so start() never runs there and nothing of ours exists on the page.
 let view=null,wanted=false;
 const go=()=>{if(wanted&&!view)view=page();};
 const school=()=>{try{return root.ReserveSite?.supported?.(root.location.href)===true;}catch{return false;}};
 function start(){if(!school())return;wanted=true;if(doc.readyState==='loading')doc.addEventListener('DOMContentLoaded',go,{once:true});else go();}
 function stop(){wanted=false;view?.stop();view=null;}
 api.view=()=>view;
 const join=()=>{const features=root.ReserveFeatures;if(!features?.early)return false;features.early(FEATURE,start,stop);return true;};
 if(!join()&&doc.readyState==='loading')doc.addEventListener('DOMContentLoaded',join,{once:true});
})(globalThis);
