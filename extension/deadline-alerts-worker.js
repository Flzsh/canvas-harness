/*! Canvas Harness · Deadline alerts, the worker's part · Original creator Flzsh · GPL-3.0-only. */
// The extension's worker shows deadline alerts while the browser is open, with or without a Canvas tab in front
// (deadline-alerts.js decides what and when). It reads only what the dashboard already keeps on this device, wakes by
// chrome.alarms, and just before saying a piece of work is due asks Canvas (the same school, the account's own session)
// about that one piece: handed in since, no alert. "notifications" is an optional permission, asked for in the popup at
// the press that turns alerts on (popup-alerts.js); until it is given nothing here shows anything.
// Nothing is kept in memory between wakes: the sent log, the open notifications and the alarm are all stored.
(function(root){'use strict';
 const A=root.ReserveDeadlineAlerts||(typeof module==='object'&&module.exports?require('./deadline-alerts.js'):null);
 if(!A)return;
 // (alerts need the dashboard, whose saved snapshot they read; the popup's "Show alerts" is their one switch)
 const ALARM='ch-alerts',TICK='ch-alerts-tick',FEATURE='dashboard',PERM=Object.freeze({permissions:['notifications']}),MIN=60000;
 const CACHE=/^reserve:v1:(https:\/\/[\w.-]+):(\d{1,20}):cache$/,RECORD=/^reserve:v1:https:\/\/[\w.-]+:\d{1,20}(?::deadline-changes)?$/;
 const CHECKS=6,OPEN_MAX=40,OPEN_FOR=7*24*60*MIN,ASK_FOR=10*MIN,HOLD=MIN,UNUSED=30*24*60*MIN;
 const SHARING='reserve:demo'; // Screen sharing (demo-mode.js): {on, courses}
 function create({
   chrome=root.chrome,
   now=()=>Date.now(),
   fetcher=()=>root.fetch,
   features=()=>root.ReserveFeatures,
   core=()=>root.ReserveCore,
   personalWork=()=>root.ReservePersonalWork,
   site=()=>root.ReserveSite,
   random=()=>Math.random()
 }={}){
  let queue=Promise.resolve(),timer=null;
  const store=()=>chrome?.storage?.local;
  const get=async keys=>{try{return (await store()?.get(keys))||{};}catch{return {};}};
  const set=async value=>{try{await store()?.set(value);return true;}catch{return false;}};
  // the dashboard as the student chose it ("On Canvas" off: nothing at all)
  async function featureOn(){
   const F=features();if(!F?.resolve)return true;
   try{
     const saved=await get([F.KEY,F.ON]);
     return F.resolve(saved[F.ON]===false?F.forSwitch(saved[F.KEY],false):saved[F.KEY]).enabled.includes(FEATURE);
   }catch{return false;}
  }
  async function granted(){try{return await chrome?.permissions?.contains?.(PERM)===true;}catch{return false;}}
  async function keys(){const s=store();if(typeof s?.getKeys==='function')try{return await s.getKeys();}catch{}return Object.keys(await get(null));}
  // every Canvas snapshot on this device (one for each school and account opened here), the one opened last first, each with
  // its account's own record and the deadline changes the dashboard saw. One that nobody has opened for a month is left out,
  // unless it is the last one opened.
  async function accounts(){
   const caches=(await keys()).filter(k=>CACHE.test(k));if(!caches.length)return [];
   const all=await get(caches),rows=[];
   for(const k of caches){
     const c=all[k],[,origin,id]=k.match(CACHE),t=Date.parse(c?.fetchedAt||'');
     if(!c||c.origin!==origin||String(c.user?.id)!==id||!site()?.supported?.(origin+'/'))continue;
     rows.push({key:k.slice(0,-':cache'.length),cache:c,t:Number.isFinite(t)?t:0,origin,id});
   }
   const used=rows.sort((a,b)=>b.t-a.t).filter((r,i)=>!i||now()-r.t<=UNUSED),more=await get(used.flatMap(r=>[r.key,r.key+':deadline-changes']));
   return used.map(r=>{
     const looked=more[r.key+':deadline-changes'],seen=Date.parse(looked?.observedAt||'');
     // (behind: the dashboard has looked at Canvas since, and that look could not be saved here)
     return {...r,personal:more[r.key]||null,changes:Array.isArray(looked?.history)?looked.history:[],behind:seen-r.t>MIN&&now()-seen>2*MIN};
   });
  }
  // each account with its work. The same Canvas opened under two addresses (the same person's id, the same work) is read
  // once, as the snapshot opened last has it.
  async function read(){
   const saved=await get([A.KEY,A.SENT,A.LIVE,A.CHECKED,SHARING]),t=now(),list=[],live={},known=new Set();
   for(const acct of await accounts()){
    const data=A.collect({cache:acct.cache,personal:acct.personal,core:core(),personalWork:personalWork(),zone:site()?.timeZone?.()}),
      mine=i=>acct.id+'|'+i.key+'|'+i.title,
      twice=new Set(data.items.filter(i=>known.has(mine(i))).map(i=>i.key));
    for(const i of data.items)known.add(mine(i));data.items=data.items.filter(i=>!twice.has(i.key));
    // (a due date Canvas moved since the dashboard last looked, as the check before an alert found it)
    const lived=A.relive(data.items,saved[A.LIVE],t);Object.assign(live,lived.live);
    list.push({acct:{...acct,changes:acct.changes.filter(c=>!twice.has('a:'+c?.courseId+':'+c?.assignmentId))},data,items:lived.items});
   }
   const share=saved[SHARING];
   return {
     prefs:A.clean(saved[A.KEY]),
     sent:A.prune(saved[A.SENT],t),
     list,
     live,
     savedLive:saved[A.LIVE],
     checked:A.recent(saved[A.CHECKED],t),
     nameless:share?.on===true&&share.courses===true
   };
  }
  // whether a piece of work can be asked about (a Canvas assignment of the account whose snapshot is read)
  const askable=(item,acct)=>!!acct&&typeof fetcher()==='function'&&!!core()?.normalizeAssignment&&item?.check===true&&/^\d{1,20}$/.test(String(item.id))&&/^\d{1,20}$/.test(String(item.courseId));
  // one piece of work, asked of Canvas just before its alert: {state:'done'} (handed in, excused), {state:'moved',due}
  // (its due date is not the one the alert was made for: due is Canvas's, null for none), {state:'open'}, or null when it
  // cannot be told (offline, signed out, another account, a quiz without an assignment, a personal task): then the
  // dashboard's saved state decides, as it would on Home.
  async function check(item,acct){
   const f=fetcher(),C=core();
   if(!askable(item,acct))return null;
   try{
    const signal=typeof AbortSignal!=='undefined'&&AbortSignal.timeout?AbortSignal.timeout(8000):undefined;
    const res=await f(
      // (asked as a list of one: Canvas counts a read of one assignment as the student having viewed it, api.js)
      `${acct.origin}/api/v1/courses/${item.courseId}/assignments?assignment_ids[]=${item.id}&include[]=submission&include[]=checkpoints&include[]=sub_assignment_submissions&per_page=1`,
      {credentials:'include',redirect:'error',headers:{Accept:'application/json+canvas-string-ids'},...(signal?{signal}:{})});
    if(!res?.ok||!String(res.headers?.get?.('content-type')||'').includes('json'))return null;
    const raw=[].concat(JSON.parse(String(await res.text()).replace(/^while\(1\);/,''))).find(a=>String(a?.id)===String(item.id));
    if(!raw||String(raw.id)!==String(item.id)||!raw.submission||String(raw.submission.user_id)!==String(acct.id))return null;
    const a=C.normalizeAssignment(raw,{id:String(item.courseId)});
    // (a part of a discussion with two due dates goes by its own hand-in and its own date)
    const parts=item.part?a.checkpoints.filter(c=>item.part.includes(c.tag)):[],open=parts.find(c=>!c.done);
    if(C.isComplete(a)||parts.length&&!open)return {state:'done'};
    const parsed=Date.parse((open||a).dueAt||''),due=Number.isFinite(parsed)?parsed:null;
    if(Number.isFinite(item.due)&&(due===null||Math.abs(due-item.due)>MIN))return {state:'moved',due};
    return {state:'open'};
   }catch{return null;}
  }
  const workUrl=(item,origin)=>item?.url||(origin&&/^\d{1,20}$/.test(String(item?.id))&&/^\d{1,20}$/.test(String(item?.courseId))?`${origin}/courses/${item.courseId}/assignments/${item.id}`:'');
  async function show(n,origin){
   const N=chrome?.notifications;if(typeof N?.create!=='function')return false;
   let url=n.group?workUrl(n.group.item,origin):'';if(!url||!site()?.supported?.(url))url=origin?origin+'/?reserve=open':'';
   const id='ch-alert-'+now().toString(36)+'-'+Math.floor(random()*1e8).toString(36);
   try{await N.create(id,{type:'basic',iconUrl:chrome.runtime.getURL('icons/icon-128.png'),title:n.title,message:n.message,contextMessage:'Canvas Harness',priority:1});}catch{return false;}
   const t=now(),
     open=Object.entries((await get(A.OPEN))[A.OPEN]||{}).filter(([,v])=>v&&typeof v.url==='string'&&t-v.at<OPEN_FOR).sort((a,b)=>b[1].at-a[1].at).slice(0,OPEN_MAX-1);
   await set({[A.OPEN]:Object.fromEntries([[id,{url,at:t}],...open])});
   return true;
  }
  async function arm(next){
   const al=chrome?.alarms;if(typeof al?.create!=='function')return;
   try{
    if(Number.isFinite(next))await al.create(ALARM,{when:Math.max(next,now()+1000)});else await al.clear?.(ALARM);
    if(!(await al.get?.(TICK)))await al.create(TICK,{periodInMinutes:30});
   }catch{}
  }
  async function disarm(){try{await chrome?.alarms?.clear?.(ALARM);await chrome?.alarms?.clear?.(TICK);}catch{}}
  // one pass: what is due goes off (after its check), what was said is written down, the next wake is set
  // (alerts off: the choices are all that is read, not the Canvas snapshot)
  async function step(){
   const t=now(),off=async()=>{await disarm();return {active:false,shown:[]};};
   if(!A.clean((await get(A.KEY))[A.KEY]).on)return off();
   const [on,perm]=await Promise.all([featureOn(),granted()]);
   if(!on||!perm||typeof chrome?.notifications?.create!=='function')return off();
   const {prefs,sent,list,live,savedLive,checked,nameless}=await read();if(!prefs.on)return off();
   // (said: what goes out in this pass, by its id. Two accounts of one class have the same work: one notice serves both)
   const record={...sent},asked={...checked},lived={...live},said=new Set(),shown=[];let waiting=0,next=null;
   const plans=list.map(({acct,data,items})=>{
     const planOf=(work,log,fresh=[])=>A.plan({items:work,changes:acct.changes,prefs,zone:data.zone,now:t,sent:log,fresh});
     return {acct,data,planOf,p:planOf(items,sent)};
   });
   // Canvas is asked about all of them at once: one after another, slow answers took longer than the browser lets a worker wait
   const keyOf=item=>item.key+'|'+new Date(item.due).toISOString(),answers=new Map();
   const asks=plans.flatMap(({acct,p})=>p.fire.filter(g=>g.kind!=='moved'&&askable(g.item,acct)&&!asked[keyOf(g.item)]).map(g=>({g,acct}))).slice(0,CHECKS);
   await Promise.all(asks.map(async({g,acct})=>{answers.set(g,await check(g.item,acct));}));
   for(const {acct,data,planOf,p}of plans){
    const zone=data.zone,cacheDue=new Map(data.items.map(i=>[i.key,i.due]));
    for(const id of p.covered)record[id]=t;
    const ready=[],moves=[],held=[],movedKeys=new Set();
    for(const g of p.fire){
     const item=g.item;if(g.ids.some(id=>said.has(id)))continue;
     if(g.kind==='moved'||!askable(item,acct)){ready.push(g);continue;}
     const key=keyOf(item);
     if(asked[key]){ready.push(g);continue;}                 // asked a minute ago, on a held wake: open, or not to be told
     if(!answers.has(g)){held.push(g);continue;}
     const r=answers.get(g);
     if(r?.state==='done'){for(const id of g.ids)record[id]=t;continue;}
     if(r?.state==='moved'){
      // Canvas has another due date than the snapshot: the old time is not said; the new date is, at once (unless it is
      // already past or too close), and the next alerts are made for it
      for(const id of g.ids){record[id]=t;said.add(id);}
      lived[item.key]={from:cacheDue.get(item.key)??item.due,to:r.due,at:t};movedKeys.add(item.key);
      if(r.due===null||r.due-t>A.BEFORE)moves.push(A.moved(item,r.due));else record[A.movedId(item.key,r.due)]=t;
      continue;
     }
     asked[key]=t;ready.push(g);
    }
    let wake=p.next;
    if(movedKeys.size){
     // planned again on the new dates: what is already late for them, the note of the new date has said; the next
     // alert for each is set as usual
     const again=planOf(A.relive(data.items,lived,t).items,{...record,...Object.fromEntries(moves.flatMap(g=>g.ids).map(id=>[id,t]))},[...movedKeys]);
     for(const id of again.covered)record[id]=t;
     wake=again.next;
    }
    // more to ask than one wake asks: no work due soon is said unasked; all of it waits a minute, then goes out together
    if(held.length){wake=Math.min(Number.isFinite(wake)?wake:Infinity,t+HOLD);waiting+=held.length;}
    if(Number.isFinite(wake)&&(next===null||wake<next))next=wake;
    // each account's own notifications, opened in its own Canvas. (Screen sharing with the course names covered: none is said)
    const out=[...(held.length?ready.filter(g=>g.kind==='moved'):ready),...moves];for(const g of out)for(const id of g.ids)said.add(id);
    for(const n of A.bundle(nameless?out.map(g=>({...g,item:{...g.item,course:''}})):out,{zone,now:t})){
     if(!(await show(n,data.origin)))continue;shown.push({title:n.title,message:n.message});
     for(const g of n.group?[n.group]:n.groups)for(const id of g.ids)record[id]=t;
    }
   }
   const log=A.prune(record,t);if(JSON.stringify(log)!==JSON.stringify(sent))await set({[A.SENT]:log});
   if(JSON.stringify(lived)!==JSON.stringify(savedLive??{}))await set({[A.LIVE]:lived});
   if(JSON.stringify(asked)!==JSON.stringify(checked))await set({[A.CHECKED]:asked});
   await arm(next);
   return {active:true,shown,next,held:waiting};
  }
  function run(){queue=queue.catch(()=>{}).then(step);return queue;}
  function later(ms=2500){clearTimeout(timer);timer=setTimeout(()=>{timer=null;void run().catch(()=>{});},ms);}
  // what the popup shows: the choices, the courses, and what is coming (as it would be with alerts on)
  async function peek(){
   const t=now(),[on,perm,state]=await Promise.all([featureOn(),granted(),read()]),{prefs,sent,list}=state,seen=new Set(),names=new Map();
   const rows=list.flatMap(({acct,data,items})=>
     A.plan({items,changes:acct.changes,prefs:prefs.on?prefs:{...prefs,since:0},zone:data.zone,now:t,sent}).coming.map(g=>({g,zone:data.zone})));
   const once=({g})=>{const said=g.ids.some(id=>seen.has(id));for(const id of g.ids)seen.add(id);return !said;};
   const coming=rows.filter(once).sort((a,b)=>a.g.at-b.g.at).slice(0,4)
    .map(({g,zone})=>({at:g.at,when:A.when(g.at,{zone,now:t}),title:g.item?.title||'',course:g.item?.course||'',kind:g.kind}));
   // (a course is switched off by its number: two schools with the same number share one switch, which names both)
   for(const {data}of list)for(const c of data.courses)names.set(c.id,(names.get(c.id)||new Set()).add(c.name));
   const courses=[...names].map(([id,set])=>({id,name:[...set].join(' · ')}));
   return {feature:on,on:prefs.on&&perm,granted:perm,prefs,courses,coming,data:!list.length?'none':list.some(({acct})=>acct.behind)?'behind':'ok'};
  }
  async function clicked(id){
   if(typeof id!=='string'||!id.startsWith('ch-alert-'))return;
   const open=(await get(A.OPEN))[A.OPEN]||{},url=open[id]?.url;
   try{await chrome?.notifications?.clear?.(id);}catch{}
   if(open[id]){const rest={...open};delete rest[id];await set({[A.OPEN]:rest});}
   if(!url||!site()?.supported?.(url))return;
   try{const tab=await chrome?.tabs?.create?.({url,active:true});if(tab&&tab.windowId!=null)await chrome?.windows?.update?.(tab.windowId,{focused:true});}catch{}
  }
  // The press in the popup asked for the permission and left a note; the popup may close under the browser's question,
  // so the answer is taken here too.
  async function given(){
   const ask=(await get(A.ASK))[A.ASK];
   if(Number.isFinite(ask)&&now()-ask>=0&&now()-ask<ASK_FOR){
     const prefs=A.clean((await get(A.KEY))[A.KEY]);
     if(!prefs.on)await set({[A.KEY]:{...prefs,on:true,since:now()}});
   }
   try{await store()?.remove?.(A.ASK);}catch{}
   return run();
  }
  const mine=sender=>!!sender&&sender.id===chrome?.runtime?.id&&typeof sender.url==='string'&&!!chrome?.runtime?.getURL&&sender.url.split(/[?#]/)[0]===chrome.runtime.getURL('popup.html');
  const relevant=key=>{const F=features();return key===A.KEY||CACHE.test(key)||RECORD.test(key)||!!F&&[F.KEY,F.ON].includes(key);};
  let bound=false;
  function bindClicks(){const N=chrome?.notifications;if(bound||!N?.onClicked?.addListener)return;bound=true;N.onClicked.addListener(id=>void clicked(id));}
  function start(){
   chrome?.alarms?.onAlarm?.addListener?.(alarm=>{if(alarm?.name===ALARM||alarm?.name===TICK)void run().catch(()=>{});});
   bindClicks();
   chrome?.permissions?.onAdded?.addListener?.(p=>{if(p?.permissions?.includes('notifications')){bindClicks();void given().catch(()=>{});}});
   chrome?.permissions?.onRemoved?.addListener?.(p=>{if(p?.permissions?.includes('notifications'))void run().catch(()=>{});});
   chrome?.storage?.onChanged?.addListener?.((changes,area)=>{if(area==='local'&&Object.keys(changes||{}).some(relevant))later();});
   chrome?.runtime?.onStartup?.addListener?.(()=>void run().catch(()=>{}));
   chrome?.runtime?.onInstalled?.addListener?.(()=>void run().catch(()=>{}));
   chrome?.runtime?.onMessage?.addListener?.((message,sender,reply)=>{
    if(message?.target!=='ch-alerts')return;
    if(!mine(sender)||message.op!=='peek'){reply({ok:false,error:'Unsupported alerts request.'});return;}
    peek().then(result=>reply({ok:true,result}),error=>reply({ok:false,error:String(error?.message||error)}));return true;
   });
  }
  return {run,step,peek,check,clicked,given,start,later};
 }
 // The extension's worker calls start() once, from its first turn (background.js), as every event must be heard then.
 let worker=null;
 function start(){if(!worker){worker=create();worker.start();}return worker;}
 // (the started one, for a look from the worker's console: current().peek(), current().run())
 const api={create,start,current:()=>worker,ALARM,TICK,FEATURE};
 if(typeof module==='object'&&module.exports)module.exports=api;
 root.ReserveDeadlineAlertsWorker=api;
})(globalThis);
