/*! @preserve Canvas Harness original creator: Flzsh. Project: org.flzsh.canvas-harness. */
// Canvas Harness calendar (4.3): two things beside "Export calendar".
//  1. The planner's planned days and sessions go into the .ics file too. A plan with a time is a timed event (an instant,
//     written in UTC, that the student's zone made); a plan with only a day is an all-day event. A repeating task is
//     written as its occurrences for the next eight weeks, each its own event, so a calendar shows the days the planner
//     shows (and a daylight-saving change cannot move them); one left undone on a past day is written from today on, as
//     the Planner page carries it to today; one whose day is ticked done keeps its coming days. Nothing is sent anywhere:
//     the file is made here.
//  2. "Calendar feed": Canvas already gives each student a calendar feed link (on its Calendar page). The link is read
//     from the student's own Canvas (the profile this page already reads, else the Calendar page) once, when the group is
//     first drawn, kept in this page's memory only (never saved, never in a backup), and copied on a press. Google and
//     Outlook open that calendar's own add-by-link page with nothing in its address; on a Mac, iPhone or iPad Apple hands
//     the webcal link to the computer's own Calendar, elsewhere it copies the link only.
//   planEvents(source, opts)   the plan as events: [{uid, summary, day|start/end, description, url}]
//   planLines(events, stamp)   those events as VEVENT lines (unfolded)
//   withPlans(ics, source, opts)  an .ics text with the plan's events added before its end: {ics, plans}
//   escape(text), fold(line)   RFC 5545 text escaping and 75-octet line folding
//   feedLink(opts)             the student's feed link from their own Canvas, or '' (cached in memory once found)
//   feedPress(kind, opts)      a press on Copy link / Google / Apple / Outlook: {ok, status}
//   pane(state)                the settings list's "Calendar feed" group; ICON(name, ink): the small drawings (22 x 22)
(function(root){
 'use strict';
 const load=(name,file)=>root[name]||(typeof module==='object'&&module.exports?require(file):null);
 const Plan=()=>load('ReservePlanner','./planner-model.js');
 const Core=()=>load('ReserveCore','./core.js');
 const DAY=/^\d{4}-\d{2}-\d{2}$/,ZONE='America/New_York',ORIGIN=(globalThis.ReserveSite?.origin?.()||'https://school.instructure.com'),WEEKS=8,PER_TASK=60;

 // ---- RFC 5545 text -----------------------------------------------------------------------------------------------
 // TEXT values: backslash, semicolon and comma escaped, every line break written \n, other control characters dropped.
 function escape(value){
  return String(value??'').replace(/\r\n|\r/g,'\n').replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g,'')
   .replace(/\\/g,'\\\\').replace(/;/g,'\\;').replace(/,/g,'\\,').replace(/\n/g,'\\n');
 }
 const octets=ch=>{const c=ch.codePointAt(0);return c<0x80?1:c<0x800?2:c<0x10000?3:4;};
 // A content line longer than 75 octets is folded: CRLF and one space, never inside a character (UTF-8 or a surrogate pair).
 function fold(line){
  const out=[];let cur='',n=0;
  for(const ch of String(line)){const b=octets(ch);if(n+b>75&&cur){out.push(cur);cur=' '+ch;n=1+b;}else{cur+=ch;n+=b;}}
  out.push(cur);return out.join('\r\n');
 }
 // An assignment's words for the file: each line, paragraph and list item on its own line (without them the words ran together).
 const lines=html=>String(html??'').replace(/\s+/g,' ')
  .replace(/<\/?(?:br|hr|p|div|li|ul|ol|table|tbody|thead|tr|h[1-6]|pre|blockquote)\b[^>]*>/gi,'\n').replace(/(?: ?\n ?)+/g,'\n').trim();
 const utc=ms=>new Date(ms).toISOString().replace(/[-:]/g,'').replace(/\.\d{3}Z$/,'Z');
 const compact=day=>day.replace(/-/g,'');
 const validZone=zone=>{try{new Intl.DateTimeFormat('en-US',{timeZone:zone});return zone;}catch{return ZONE;}};
 const dayKey=(ms,zone)=>{try{return new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'}).format(ms);}catch{return '';}};
 const when=(ms,zone)=>{
  try{return new Intl.DateTimeFormat('en-US',{timeZone:zone,weekday:'short',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}).format(ms).replace(/[\u202f\u00a0]/g,' ');}catch{return '';}
 };
 const safeOrigin=value=>{try{const u=new URL(value||ORIGIN);return /^https?:$/.test(u.protocol)?u.origin:ORIGIN;}catch{return ORIGIN;}};
 // a link back to Canvas only when it is on the student's own Canvas
 const ownLink=(value,origin)=>{
  try{if(typeof value!=='string'||!value.trim())return '';const u=new URL(value.trim(),origin+'/');return u.origin===origin&&!u.username&&!u.password?u.href:'';}catch{return '';}
 };
 const uidPart=value=>encodeURIComponent(String(value)).replace(/[!'()*~]/g,c=>'%'+c.charCodeAt(0).toString(16).toUpperCase());

 // ---- the plan as events --------------------------------------------------------------------------------------------
 // source: {items, local, zone} as the dashboard has them (Canvas work and the student's own tasks; their records).
 // What goes in: open work with a planned day from today on. A repeating task: its occurrences from today for `weeks`.
 function planEvents(source,{now=Date.now(),origin=root.location?.origin||ORIGIN,weeks=WEEKS}={}){
  const P=Plan();if(!P||!source||!Array.isArray(source.items))return [];
  const zone=validZone(source.zone||ZONE),today=dayKey(now,zone);if(!DAY.test(today))return [];
  const home=safeOrigin(origin),host=new URL(home).host,C=Core();
  const isDone=(item,mine)=>C?.isWorkComplete?C.isWorkComplete(item,mine||{}):mine?.checkedOff===true||mine?.progress==='done';
  const list=P.entries(source.items,source.local&&typeof source.local==='object'?source.local:{},{dayOf:v=>{
   const t=Date.parse(v);
   return Number.isFinite(t)?dayKey(t,zone):'';
  },isDone,today});
  const last=P.addDays(today,Math.max(1,Math.min(26,weeks|0))*7-1),byId=new Map(source.items.map(item=>[String(item?.id),item])),out=[];
  for(const e of list){
   if(!DAY.test(e.planned||'')||e.done&&!e.repeat)continue;
   const item=byId.get(e.id)||{},title=String(e.title??'').replace(/\s+/g,' ').trim().slice(0,200)||'Planned work';
   let days=[];
   // (a series whose day in hand is done, e.g. ticked by Biscuit: only that day is left out; its coming days stay, as the
   //  Planner shows them: each day after today and after that one on which the series falls)
   if(e.repeat){const anchor=e.from&&e.from<=e.planned?e.from:e.planned;
    if(e.planned>last)days=e.done?[]:[e.planned];
    else for(let d=e.planned<today?today:e.planned;d<=last&&days.length<PER_TASK;d=P.addDays(d,1)){
     if(d===e.planned){if(!e.done)days.push(d);}
     else if((!e.done||d>today)&&P.onRepeat(e.repeat,anchor,d))days.push(d);}}
   else if(e.planned>=today)days=[e.planned];
   if(!days.length)continue;
   const due=Date.parse(e.dueAt||''),url=item.personal?'':ownLink(e.url||item.url,home);
   const about=[e.course&&!e.personal?e.course:'',e.estimate>0?P.minutes(e.estimate):'',Number.isFinite(due)?'Due '+when(due,zone):'',url].filter(Boolean).join('\n');
   // (work that has a deadline of its own is in the file twice: on its due time, and here on the day to work on it)
   const summary=Number.isFinite(due)?'Work on: '+title:title;
   for(const d of days){
    const uid='canvas-harness-plan-'+uidPart(e.id)+(e.repeat?'-'+compact(d):'')+'@'+host,base={uid,id:e.id,summary,description:about,url,day:d};
    if(e.plannedTime){
     const at=Date.parse(P.instant(d,e.plannedTime,zone)||'');
     if(!Number.isFinite(at))continue;
     out.push({...base,start:at,end:at+Math.max(5,Math.min(1440,e.estimate>0?e.estimate:30))*60000});
    }
    else out.push({...base,allDay:true,next:P.addDays(d,1)});
   }
  }
  return out.sort((a,b)=>(a.start??Date.parse(a.day+'T00:00:00Z'))-(b.start??Date.parse(b.day+'T00:00:00Z'))||a.summary.localeCompare(b.summary)||a.uid.localeCompare(b.uid));
 }
 function planLines(events,stamp){
  const lines=[];
  for(const e of events){
   lines.push('BEGIN:VEVENT','UID:'+e.uid,'DTSTAMP:'+stamp);
   if(e.allDay)lines.push('DTSTART;VALUE=DATE:'+compact(e.day),'DTEND;VALUE=DATE:'+compact(e.next),'TRANSP:TRANSPARENT');
   else lines.push('DTSTART:'+utc(e.start),'DTEND:'+utc(e.end));
   lines.push('SUMMARY:'+escape(e.summary));
   if(e.description)lines.push('DESCRIPTION:'+escape(e.description));
   if(e.url)lines.push('URL:'+e.url);
   lines.push('END:VEVENT');
  }
  return lines;
 }
 // The plan's events put into an .ics text made by core.exportICS, before its END:VCALENDAR, each line folded.
 function withPlans(ics,source,opts={}){
  const text=String(ics||''),events=planEvents(source,opts);
  const at=text.lastIndexOf('END:VCALENDAR');if(!events.length||at<0)return {ics:text,plans:0};
  const stamp=utc(Number.isFinite(opts.now)?opts.now:Date.now());
  return {ics:text.slice(0,at)+planLines(events,stamp).map(fold).join('\r\n')+'\r\n'+text.slice(at),plans:events.length};
 }

 // ---- Canvas's own calendar feed ----------------------------------------------------------------------------------------
 const FEED=/^\/feeds\/calendars\/user_[A-Za-z0-9_-]{6,}\.ics$/;
 // A feed link is kept only when it is the student's own Canvas and a user's calendar feed: nothing else is copied.
 function clean(value,origin=ORIGIN){
  try{const home=safeOrigin(origin),u=new URL(String(value||'').trim(),home+'/');
   return u.origin===home&&u.protocol==='https:'&&!u.username&&!u.password&&!u.search&&!u.hash&&FEED.test(u.pathname)?u.origin+u.pathname:'';}catch{return '';}
 }
 // In a page's own text: the link as it is written there (in an attribute, or in the page's data with its slashes escaped).
 function inPage(html,origin=ORIGIN){
  const text=String(html||'').slice(0,3000000).replace(/\\u002[fF]/g,'/').replace(/\\\//g,'/').replace(/&#x2[fF];|&#47;/g,'/');
  for(const m of text.matchAll(/(?:https:\/\/[A-Za-z0-9.-]+(?::\d+)?)?\/feeds\/calendars\/user_[A-Za-z0-9_-]{6,}\.ics/g)){const link=clean(m[0],origin);if(link)return link;}
  return '';
 }
 let found='',finding=null,warmed=false;
 // Read once on a page, when the Calendar feed group is first drawn, so a press finds the link in memory and never waits on
 // Canvas (a browser lets a press write the clipboard or open a tab only for a few seconds). Only in a real https page.
 function warm(){
  if(warmed||found||typeof root.document?.createElement!=='function'||root.location?.protocol!=='https:')return;
  warmed=true;feedLink().catch(()=>'');
 }
 async function feedLink({origin=root.location?.origin||ORIGIN,client=null,fetchImpl=root.fetch?.bind(root),fresh=false}={}){
  if(found&&!fresh)return found;if(finding&&!fresh)return finding;
  finding=(async()=>{
   try{
    const api=client||root.ReserveAPI?.createClient?.({origin});
    // (the client keeps the feed address out of the profile it hands on, and has a read of its own for it)
    const given=typeof api?.calendarFeed==='function'?await api.calendarFeed():(api?await api.profile():null)?.calendar?.ics;
    const link=clean(given,origin);
    if(link)return found=link;
   }catch{}
   try{if(typeof fetchImpl!=='function')return '';const response=await fetchImpl(new URL('/calendar',safeOrigin(origin)).href,{method:'GET',credentials:'same-origin',cache:'no-store',redirect:'error'});
    if(!response?.ok)return '';const link=inPage(await response.text(),origin);if(link)found=link;return link;}catch{return '';}
  })();
  try{return await finding;}finally{finding=null;}
 }
 const PAGES={google:'https://calendar.google.com/calendar/r/settings/addbyurl',outlook:'https://outlook.office.com/calendar/addcalendar'};
 const NAMES={google:'Google Calendar',outlook:'Outlook'};
 async function copyText(text,clipboard){
  try{const c=clipboard||root.navigator?.clipboard;if(c?.writeText){await c.writeText(text);return true;}}catch{}
  // (a page that keeps the clipboard to itself: the old way, a selected field that is copied and taken away again)
  try{
   const doc=root.document;
   if(!doc?.body||typeof doc.execCommand!=='function')return false;
   const field=doc.createElement('textarea');
   field.value=text;
   field.setAttribute('readonly','');
   field.style.cssText='position:fixed;left:-9999px;top:0;opacity:0';
   doc.body.append(field);
   field.select();
   const ok=doc.execCommand('copy');
   field.remove();
   return ok===true;
  }catch{return false;}
 }
 // A page opened in a tab of its own (nothing of Canvas's goes with it); a webcal link is handed to the computer's calendar.
 function openPage(url,{tab=true}={}){
  const doc=root.document;
  if(!doc?.createElement)return;
  const a=doc.createElement('a');
  a.href=url;
  if(tab){a.target='_blank';a.rel='noopener noreferrer';}
  a.hidden=true;
  (doc.body||doc.documentElement).append(a);
  try{a.click();}finally{a.remove();}
 }
 // Apple's own Calendar is on a Mac, an iPhone or an iPad only: elsewhere Apple copies the link and hands nothing over.
 const onApple=()=>{const n=root.navigator||{};return /^(macos|ios)$/i.test(String(n.userAgentData?.platform||''))||/^(Mac|iPhone|iPad|iPod)/.test(String(n.platform||''));};
 async function feedPress(kind,{
  origin=root.location?.origin||ORIGIN,
  client,
  fetchImpl,
  clipboard,
  open=openPage,
  apple=onApple(),
  activation=root.navigator?.userActivation
 }={}){
  if(!['copy','google','apple','outlook'].includes(kind))return {ok:false,status:''};
  const ready=!!found,link=await feedLink({origin,client,fetchImpl});
  if(!link)return {ok:false,status:'Canvas gave no feed link here.'};
  // (the link came only now, after the browser stopped counting this press: a copy or a new tab would be refused, so the
  //  next press, which finds the link in memory, does it)
  if(!ready&&activation&&activation.isActive===false)return {ok:false,status:'Feed link found. Press again.'};
  if(!await copyText(link,clipboard))return {ok:false,status:'The link could not be copied. Try again.'};
  if(kind==='copy')return {ok:true,status:'Feed link copied.'};
  if(kind==='apple'){if(apple)open('webcal://'+link.slice('https://'.length),{tab:false});return {ok:true,status:'Feed link copied.'};}
  open(PAGES[kind],{tab:true});
  return {ok:true,status:'Feed link copied. Paste it into '+NAMES[kind]+'.'};
 }

 // ---- the drawings (22 x 22): the ink line, a wash set a little off it, nothing ruled -----------------------------------
 // (ink: the outline, on the press itself; on: the marks inside a light wash, which keep dark ink in Dark too)
 const W=(d,c,o=.95)=>`<path d="${d}" fill="${c}" fill-opacity="${o}" transform="translate(1.1 1.3)"/>`;
 const L=(d,ink,w=1.5)=>`<path d="${d}" fill="none" stroke="${ink}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
 const DRAW={
  // two links of a chain
  copy:ink=>W('M3.6 13.8q-1.4-2.6 1.2-4.6l2.4-2q2.4-1.6 4.2.6l-1.6 1.8q-1.2-1.4-2.4-.2l-2.2 1.9q-1 1 .2 2.4z','#C9D6DF')+W('M18.2 8.4q1.4 2.6-1.2 4.6l-2.4 2q-2.4 1.6-4.2-.6l1.6-1.8q1.2 1.4 2.4.2l2.2-1.9q1-1-.2-2.4z','#E2B865')
   +L('M9.3 14.6l-2.5 2.3q-2.3 1.9-4.3-.2q-1.8-2.1.3-4.2l3.3-3q2.1-1.7 4 .1',ink)+L('M12.7 7.3l2.5-2.3q2.3-1.9 4.3.2q1.8 2.1-.3 4.2l-3.3 3q-2.1 1.7-4-.1',ink)+L('M8.4 13.6l5.2-5.1',ink,1.4),
  // a calendar page on its rings
  google:(ink,on)=>W('M4.3 5.6l13.6.2-.2 12.5-13.2-.2z','#FFFDF8',1)+W('M4.3 5.6l13.6.2v3.4H4.4z','#C9D6DF')
   +L('M4.4 5.5L18 5.7l-.2 12.7-13.3-.1-.1-12.9.5-.1',ink)+L('M4.6 9.4q6.6-.4 13.2 0',on,1.2)+L('M8.1 3.4v3.6M13.9 3.5v3.5',ink,1.6)+L('M7.7 12.6h.01M11 12.6h.01M14.3 12.6h.01M7.7 15.6h.01M11 15.6h.01',on,2),
  // an apple, its stem and a leaf
  apple:ink=>W('M11 7.6q-3.4-2-5.6.4q-2 2.6-.4 6.8q1.6 3.6 4 3.6q1 0 2-.6q1 .6 2 .6q2.4 0 4-3.6q1.6-4.2-.4-6.8q-2.2-2.4-5.6-.4z','#E3A69A')+W('M12.1 5q1.4-2 4-1.8q-.6 2.4-4 1.8z','#B7C0A0')
   +L('M11 7.4q-3.4-2-5.6.4q-2 2.6-.4 6.8q1.6 3.6 4 3.6q1 0 2-.6q1 .6 2 .6q2.4 0 4-3.6q1.6-4.2-.4-6.8q-2.2-2.4-5.6-.4',ink)+L('M11 7.3q-.1-2.3 1.4-3.9',ink,1.4)+L('M12.1 5q1.4-2 4-1.8q-.6 2.4-4 1.8',ink,1.2),
  // a letter in its envelope
  outlook:(ink,on)=>W('M3.5 6.4l15-.2.2 10.5-15 .2z','#EBDBBC',1)
   +L('M3.4 6.3l15.3-.1.1 10.7-15.2.1-.2-10.9.6-.1',ink)+L('M3.8 6.8q3.6 3 7.2 5.4q3.8-2.4 7.4-5.6',on,1.3)+L('M4 16.4l5.2-4.4M18.3 16.2l-5-4.1',on,1.1)
 };
 const ICON=(name,ink='#141413',on=ink)=>DRAW[name]?DRAW[name](ink,on):'';
 const svg=name=>`<svg class="ch-cal-pic" viewBox="0 0 22 22" width="20" height="20" aria-hidden="true" focusable="false">${ICON(name,'currentColor','#141413')}</svg>`;
 const html=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
 // The settings list's group: a drawing and a name on each press, nothing else.
 // (a press's own words stand under it, in this group, while they are the list's latest: state.feed is what the last press
 //  said, and settings-dock.js leaves them out of Backups while state.status is still that)
 function pane(state={}){
  warm();
  const off=state&&state.busy?' disabled':'',said=state&&state.status&&state.status===state.feed?`<p role="status">${html(state.status)}</p>`:'';
  return `<section class="cz-group ch-cal-feed" data-art="Calendar feed"><h3>Calendar feed</h3><div class="cz-row ch-cal-row">`
   +`<button type="button" class="rd-button ch-cal-b" data-rd-action="preferences-feed-copy" aria-label="Copy link to calendar feed"${off}>${svg('copy')}<span>Copy link</span></button>`
   +`<button type="button" class="rd-button ch-cal-b" data-rd-action="preferences-feed-google" aria-label="Google Calendar"${off}>${svg('google')}<span>Google</span></button>`
   +`<button type="button" class="rd-button ch-cal-b" data-rd-action="preferences-feed-apple" aria-label="Apple Calendar"${off}>${svg('apple')}<span>Apple</span></button>`
   +`<button type="button" class="rd-button ch-cal-b" data-rd-action="preferences-feed-outlook" aria-label="Outlook Calendar"${off}>${svg('outlook')}<span>Outlook</span></button>`
   +`</div>${said}</section>`;
 }
 const api={planEvents,planLines,withPlans,lines,escape,fold,clean,inPage,feedLink,feedPress,copyText,openPage,pane,ICON,PAGES,forget(){
  found='';
  finding=null;
  warmed=false;
 }};
 root.ReserveCalendar=api;
 if(typeof module==='object'&&module.exports)module.exports=api;
})(globalThis);
