/* Progress (a Home module): this week's work as one ring for each course, done out of due. The counting is week-rings-model.js
   (pure, tested); this file draws it. A ring is a press: it opens that course's unfinished work under the rings (this week's,
   then what is overdue from the days before, as far back as Up next lists it), and a second press closes it. A row opens the
   work, as an Up next row does. Nothing due this week is a drawing, not a sentence; a finished course is a ticked ring.
   Drawn in the house hand: two pen circles that wobble and run past their start, a flat course-colour wash laid a little
   off the line, three hatch strokes in its lower right; nothing is a CSS gradient, a glow or a ruled line.
   Styles: widgets.css, "Progress". On by default: Home places it once, after the modules already there (arrive), so
   nothing on a student's Home moves; taken off, it stays off. Only the data Home already has is read; nothing leaves
   the page. */
(function(root){
 'use strict';
 const KEY='rings',SHOWN=5;
 const need=(name,file)=>()=>root[name]||(typeof module==='object'&&module.exports?require(file):null);
 const model=need('ReserveWeekRingsModel','./week-rings-model.js'),core=need('ReserveCore','./core.js'),arrange=need('ReserveWorkspaceArrange','./workspace-arrange.js'),bits=need('ReserveHomeBits','./home-bits.js');
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 // The ring the student pressed (a course id), kept while the page lives; '' is none.
 let chosen='';
 function choose(id){const next=String(id??'');chosen=!next||next===chosen?'':next;return chosen;}

 // ---- the ring ---------------------------------------------------------------------------------------------------
 // Seeded by the course, so a course's ring is drawn the same way on every visit and differently from its neighbour's.
 const seed=value=>{let h=2166136261;for(const ch of String(value))h=Math.imul(h^ch.charCodeAt(0),16777619);return h>>>0;};
 function random(n){let a=n||1;return ()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296;};}
 const C=32,TAU=Math.PI*2,TOP=-Math.PI/2;
 const n1=v=>String(Math.round(v*100)/100);
 const pt=(r,a)=>[C+r*Math.cos(a),C+r*Math.sin(a)];
 // A circle by hand: a slow wobble, and the pen runs on past where it began, drifting a little outward (house style:
 // closed outlines overshoot their start). Catmull-Rom through the points, written as cubic curves.
 function pen(r,rand){
  const start=TOP-.35-rand()*.9,over=.24+rand()*.14,span=TAU+over,p1=rand()*TAU,p2=rand()*TAU,w1=r*(.018+rand()*.012),w2=r*(.008+rand()*.008),drift=.55+rand()*.4,steps=14,p=[];
  for(let i=0;i<=steps;i++){const u=i/steps,a=start+span*u,rr=r+w1*Math.sin(2*a+p1)+w2*Math.sin(3*a+p2)+drift*u*u*u;p.push(pt(rr,a));}
  let d=`M${n1(p[0][0])} ${n1(p[0][1])}`;
  for(let i=0;i<p.length-1;i++){
   const a=p[Math.max(0,i-1)],b=p[i],c=p[i+1],e=p[Math.min(p.length-1,i+2)];
   d+=`C${n1(b[0]+(c[0]-a[0])/6)} ${n1(b[1]+(c[1]-a[1])/6)} ${n1(c[0]-(e[0]-b[0])/6)} ${n1(c[1]-(e[1]-b[1])/6)} ${n1(c[0])} ${n1(c[1])}`;
  }
  return d;
 }
 // A wash between two radii, from the top clockwise, f of the way round (the whole band when f is 1).
 function band(f,ro,ri){
  if(!(f>0))return '';
  if(f>=1)return `M${C} ${C-ro}A${ro} ${ro} 0 1 1 ${C} ${C+ro}A${ro} ${ro} 0 1 1 ${C} ${C-ro}ZM${C} ${C-ri}A${ri} ${ri} 0 1 0 ${C} ${C+ri}A${ri} ${ri} 0 1 0 ${C} ${C-ri}Z`;
  const a1=TOP+TAU*f,large=f>.5?1:0,[x0,y0]=pt(ro,TOP),[x1,y1]=pt(ro,a1),[x2,y2]=pt(ri,a1),[x3,y3]=pt(ri,TOP);
  return `M${n1(x0)} ${n1(y0)}A${ro} ${ro} 0 ${large} 1 ${n1(x1)} ${n1(y1)}L${n1(x2)} ${n1(y2)}A${ri} ${ri} 0 ${large} 0 ${n1(x3)} ${n1(y3)}Z`;
 }
 const OUT=27.2,IN=18.6,WO=26.5,WI=19.3;
 // The ring for done out of due. The wash is laid 1.1, 1.3 off the pen lines; where the work stops, a pen tick across
 // the band; when it is done, a tick in the middle instead of the count.
 function ring(id,done,due){
  const rand=random(seed('ring:'+id)),f=due>0?Math.min(1,done/due):0,a1=TOP+TAU*f;
  const tick=f>0&&f<1?(()=>{
   const [x0,y0]=pt(IN-.6,a1),[x1,y1]=pt(OUT+.7,a1+.02),[mx,my]=pt((IN+OUT)/2,a1+.018);
   return `<path class="k" d="M${n1(x0)} ${n1(y0)}Q${n1(mx)} ${n1(my)} ${n1(x1)} ${n1(y1)}"/>`;
  })():'';
  // three short hatch strokes in the wash's lower right, once the wash reaches there
  const hatch=f>=.42?`<path class="h" d="${[.5,.72,.94].map(a=>{const [x,y]=pt(22.9,a);return `M${n1(x-1.6)} ${n1(y+1.7)}L${n1(x+1.6)} ${n1(y-1.7)}`;}).join('')}"/>`:'';
  const mid=f>=1?'<path class="t" d="M24.2 32.8c1.9 1.6 3.6 3.4 5.2 5.4 3.1-4.5 6.6-8.6 10.6-12.4"/>':'';
  return `<svg class="wr-ring-art" viewBox="0 0 64 64" aria-hidden="true" focusable="false"><g transform="translate(1.1 1.3)"><path class="tr" fill-rule="evenodd" d="${band(1,WO,WI)}"/>${f>0?`<path class="w" fill-rule="evenodd" d="${band(f,WO,WI)}"/>`:''}</g>${hatch}<path class="k" d="${pen(OUT,rand)}"/><path class="k" d="${pen(IN,rand)}"/>${tick}${mid}</svg>`;
 }

 // ---- the drawing for a week with nothing due -------------------------------------------------------------------
 // A week strip of seven days, today washed sky, and a pencil lying across it.
 const CELL=130/7;
 function strip(today){
  const cells=Array.from({length:7},(_,i)=>10+CELL*i),letters='MTWTFSS';
  const wash=i=>`M${n1(cells[i]+1.4)} 15.6C${n1(cells[i]+6)} 15.3 ${n1(cells[i]+12)} 15.4 ${n1(cells[i]+CELL-1.2)} 15.7L${n1(cells[i]+CELL-1)} 38.6C${n1(cells[i]+12)} 38.9 ${n1(cells[i]+6)} 38.8 ${n1(cells[i]+1.2)} 38.5z`;
  const days=`<path class="d" d="${wash(today)}" transform="translate(1.1 1.3)"/>`;
  const dividers=cells.slice(1).map((x,i)=>`M${n1(x+(i%2?.3:-.2))} 15.4c.3 7.6.1 15.6-.2 23.6`).join('');
  const shape='M10.4 14.6C50 13.4 100 13.5 140.2 14.4C141 22 141.2 31 140.6 39.6C100 40.8 50 40.7 9.8 39.8C9.2 31 9.3 22 10.4 14.6C13.2 14.5 15.8 14.4 18.6 14.4';
  return `<path class="s" d="M10.4 14.6C50 13.4 100 13.5 140.2 14.4C141 22 141.2 31 140.6 39.6C100 40.8 50 40.7 9.8 39.8C9.2 31 9.3 22 10.4 14.6z" transform="translate(2.4 2.8)"/><path class="w" d="M11.2 15.3C50 14.3 100 14.4 139.4 15.2L139.8 38.9C100 39.9 50 39.8 10.8 39.1z" transform="translate(1.1 1.3)"/>${days}<path class="k" d="${shape}"/><path class="k f" d="${dividers}"/>${[...letters].map((l,i)=>`<text class="l${i===today?' on':''}" x="${n1(cells[i]+CELL/2)}" y="9.6">${l}</text>`).join('')}`;
 }
 const PENCIL='<g transform="translate(92 47) rotate(-17)"><path class="s" d="M-8.6 4.9C6 4.3 26 4.4 43.6 5.1C44.2 6 44 6.8 43.2 7.4C26 7.9 6 7.8-8.8 7.1C-9.4 6.3-9.3 5.5-8.6 4.9z"/><path class="pb" d="M.6-3.1C14-3.4 27-3.4 40.4-3.1L40.6 3.4C27 3.7 14 3.7.6 3.4z" transform="translate(.8 .9)"/><path class="pf" d="M40.7-3.3C42.3-3.4 43.9-3.4 45.5-3.2C45.7-1 45.7 1.3 45.4 3.6C43.8 3.7 42.2 3.7 40.6 3.6z" transform="translate(.6 .7)"/><path class="pe" d="M45.4-3.1C47.6-3.3 49.4-2.9 50.2-1.4 50.6.2 50.4 2 49.6 3.2 48.4 3.7 46.8 3.7 45.4 3.6z" transform="translate(.6 .7)"/><path class="pt" d="M.4-3.2L-7.6-.2-7.8.4.4 3.5z" transform="translate(.7 .8)"/><path class="pg" d="M-5.6-.9L-9.6.1-5.6 1.2z"/><path class="k" d="M.4-3.3C14-3.6 27-3.6 40.6-3.2 40.8-1 40.8 1.3 40.6 3.5 27 3.8 14 3.8.4 3.5L-9.4.2.4-3.3C2 -3.4 3.4-3.4 5-3.4"/><path class="k f" d="M40.6-3.2c1.6-.2 3.2-.2 4.8 0M40.6 3.5c1.6.1 3.2.1 4.8 0M45.4-3.2C47.8-3.4 49.8-2.8 50.4-1 50.8.6 50.4 2.4 49.4 3.4 48 3.8 46.6 3.8 45.4 3.6M.6.1C13 0 27 0 40.4.1"/></g>';
 const art=(today,label)=>`<div class="wr-art" role="img" aria-label="${esc(label)}"><svg viewBox="0 0 150 56" aria-hidden="true" focusable="false">${strip(today)}${PENCIL}</svg></div>`;

 // ---- the rows -----------------------------------------------------------------------------------------------------
 // The due words, as the To hand in rows say them: the meta line carries the day and time, the chip the one thing
 // that must stand out (late, the teacher's missing or redo mark, today, tomorrow).
 function due(item,c,h){
  const tz=c.s?.timeZone,at=Date.parse(item.dueAt||''),today=h.dayKey(c.now,tz),flag=item.redoRequested===true?'Redo':item.missing===true?'Missing':'';
  if(!Number.isFinite(at))return {when:'No due date',chip:flag,tone:flag?'danger':''};
  const days=Math.round((Date.parse(h.dayKey(item.dueAt,tz)+'T12:00:00Z')-Date.parse(today+'T12:00:00Z'))/864e5),time=h.formatDate(item.dueAt,tz,{hour:'numeric',minute:'2-digit'});
  const when=days===0||days===1?
   time:
   Math.abs(days)<=6?h.formatDate(item.dueAt,tz,{weekday:'short',hour:'numeric',minute:'2-digit'}):h.formatDate(item.dueAt,tz,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
  if(at<c.now)return {when:days===0?'Today · '+time:when,chip:days<0?`${-days} day${days===-1?'':'s'} late`:'Late',tone:'danger'};
  if(flag)return {when:days===0?'Today · '+time:days===1?'Tomorrow · '+time:when,chip:flag,tone:'danger'};
  return days===0?{when,chip:'Today',tone:'warn'}:days===1?{when,chip:'Tomorrow',tone:'info'}:{when,chip:'',tone:''};
 }
 function chip(d){const B=bits();return B?B.chip(d.tone,d.chip,{cls:'wr-chip',tone:d.tone}):`<span class="wr-chip" data-tone="${esc(d.tone)}">${esc(d.chip)}</span>`;}
 const colours=course=>{const color=course?.color||'#69758b';return {color,ink:core()?.courseInk?.(color)||color};};
 const courseName=(course,id)=>course?.shortName||course?.name||(id?'Course':'');
 function row(item,c,h,action){
  const d=due(item,c,h);
  return `<li class="wr-row" data-rd-key="rings-row-${esc(item.id)}">${action('preview',`<strong>${esc(item.name)}</strong><small>${esc(d.when)}</small>${d.chip?chip(d):''}`,`data-id="${esc(item.id)}"`,'wr-open')}</li>`;
 }
 function list(items,c,h,action,section){
  const shown=items.slice(0,SHOWN),rest=items.slice(SHOWN);
  return `<ul class="wr-list">${shown.map(item=>row(item,c,h,action)).join('')}</ul>${rest.length?`<details class="wr-more" data-rd-section="${section}"><summary>${rest.length} more</summary><ul class="wr-list">${rest.map(item=>row(item,c,h,action)).join('')}</ul></details>`:''}`;
 }

 // Done out of due in the middle of a ring, kept inside its inner pen circle: three digits are set smaller (in a narrow
 // module, widgets.css, the done count only), four or more show the done count only (the ring's wash shows how far
 // round it is; the press's name says "12 of 14 done").
 function middle(done,due){
  const digits=String(done).length+String(due).length;
  return digits>=4?`<span class="wr-count" data-fit="done" aria-hidden="true"><b>${done}</b></span>`:`<span class="wr-count"${digits===3?' data-fit="small"':''} aria-hidden="true"><b>${done}</b><i>/${due}</i></span>`;
 }

 // ---- the module ---------------------------------------------------------------------------------------------------
 // The week counted for what Home shows: every course, or the one course picked in the course list.
 function count(c,h){
  const M=model(),scope=String(c.state?.courseId||'all'),items=(c.items||[]).filter(item=>scope==='all'||String(item?.courseId)===scope);
  return M.tally(items,{
   now:c.now,
   timeZone:c.s?.timeZone,
   local:c.local||{},
   dayOf:value=>h.dayKey(value,c.s?.timeZone),
   order:(c.courses||[]).map(course=>String(course.id))
  });
 }
 function render(c,h,{action}){
  const M=model();if(!M||!c)return '';
  const t=count(c,h),state=M.state(t);
  // What a pressed ring opens: that course's open work of this week, soonest first, then what is overdue from before it,
  // the latest first. The rings and "N of M" count the week only.
  const late=t.unfinished.map(x=>x.item).concat(t.before),pick=t.courses.some(x=>x.id===chosen)?chosen:'';
  const weekday=t.week?(new Date(t.today+'T12:00:00Z').getUTCDay()+6)%7:0;
  const none=c.unsure?.size?'Not all loaded':'Nothing due';
  const head=`<h3 class="wr-label"><span>This week</span> <b>${state==='empty'?none:state==='done'?`All ${t.due} done`:`${t.done} of ${t.due} done`}</b></h3>`;
  const rings=state==='empty'?'':`<ul class="wr-rings" aria-label="Courses">${t.courses.map(x=>{
    const course=c.courseMap?.get?.(x.id),{color,ink}=colours(course),name=courseName(course,x.id),on=pick===x.id,said=`${name}: ${x.done} of ${x.due} done`;
    const inner=`${ring(x.id,x.done,x.due)}${x.done>=x.due?'':middle(x.done,x.due)}<span class="wr-name" aria-hidden="true">${esc(name)}</span>`;
    return `<li class="wr-cell" data-rd-key="rings-course-${esc(x.id)}" style="--rd-course:${esc(color)};--rd-course-ink:${esc(ink)}">${action('rings-course',inner,`data-value="${esc(x.id)}" aria-expanded="${on}" aria-label="${esc(said)}"`,'wr-ring')}</li>`;}).join('')}</ul>`;
  let body='';
  if(pick){
   const open=late.filter(item=>String(item.courseId)===pick),name=courseName(c.courseMap?.get?.(pick),pick);
   body=`<section class="wr-open-work" data-rd-key="rings-open"><h3 class="wr-label"><span>${esc(name)}</span> <b>${open.length?`${open.length} unfinished`:'All done'}</b></h3>${open.length?list(open,c,h,action,'rings-more'):''}</section>`;
  }else if(state==='empty')body=art(weekday,c.unsure?.size?'Some work did not load':'Nothing due this week');
  return `<div class="wr" data-state="${state}"${pick?' data-picked="true"':''}>${head}${rings}${body}</div>`;
 }

 // ---- on Home, and the switch that puts it there --------------------------------------------------------------------
 // Where it goes: after the modules already on Home, under the last one in reading order (on a Home as it first comes,
 // under Assignment details), so no module there moves or changes width. Every way of turning it on comes here (the
 // Edit Home card, Biscuit, the switches, Home's own first placing), so it always lands in the same place.
 // `keepUndo`: Home placing it by itself is not the student's move, so Undo move still takes back the student's last
 // one; that earlier arrangement is given Progress in its place too, so Undo move never takes Progress away with it.
 function place(prefs,A=arrange(),{keepUndo=false}={}){
  if(!prefs||!A||!A.EXTRA?.includes?.(KEY))return false;
  const order=A.snapshot(prefs).order;if(order.includes(KEY)||!order.length)return false;
  const had=Object.prototype.hasOwnProperty.call(prefs,'workspaceUndo'),undo=prefs.workspaceUndo;
  const kept=keepUndo&&undo?withProgress(prefs,A):undo;
  const ok=A.change(prefs,{type:'add',key:KEY,target:order[order.length-1],edge:'bottom'});
  if(keepUndo){if(had)prefs.workspaceUndo=kept;else delete prefs.workspaceUndo;}
  return ok;
 }
 // The student's Undo step, with Progress placed in it as it is placed now: Undo move is played on a copy, Progress put
 // in its place there, and the result kept as the Undo step (its course order and widths as they were; Help's place as
 // the copy has it). Anything unexpected keeps the step as it was.
 function withProgress(prefs,A){
  const undo=prefs.workspaceUndo;
  try{
   const copy=JSON.parse(JSON.stringify(prefs));
   if(!A.change(copy,{type:'undo'})||!place(copy,A))return undo;
   const {helpLayout:_,...rest}=undo;
   return {...rest,...A.undoCopy(A.snapshot(copy))};
  }catch{return undo;}
 }
 function shown(prefs,A=arrange()){try{return !!A&&A.snapshot(prefs||{}).order.includes(KEY);}catch{return false;}}
 // The switch in Make it yours > Home > What shows (and the studio's On Home set): on while the module is on Home.
 function settingsSwitch(prefs){
  const F=root.ReserveFeatures;if(F&&!F.enabled('planner'))return '';
  return `<label class="cz-toggle"><span><strong>Progress</strong></span><input type="checkbox" role="switch" data-rd-field="home-module" data-widget="${KEY}" data-setting="showProgress" ${shown(prefs)?'checked':''}><i aria-hidden="true"></i></label>`;
 }
 // The switch pressed: on puts it in its place (a move Undo move takes back), off takes it off Home.
 function toggle(prefs,on,A=arrange()){if(!prefs||!A)return false;return on?place(prefs,A):A.change(prefs,{type:'remove',key:KEY});}
 // Once for each student: Home puts the module in its place by itself (toolbox.placedOnce remembers it, so a student
 // who takes it off keeps it off). Runs after the first render, in the running extension only (a page or test without
 // chrome.runtime gets no save it did not ask for); does nothing where the module cannot show.
 const ONCE='placedOnce';
 function arrive({store,save,available=()=>true,alive=()=>true,ready=()=>!!root.chrome?.runtime?.id,later=fn=>root.setTimeout?.(fn,0)}={}){
  const pending=()=>{const data=store?.get?.();const list=data?.toolbox?.[ONCE];return !!data?.settings&&!(Array.isArray(list)&&list.includes(KEY));};
  if(typeof save!=='function'||!ready()||!pending())return false;
  later(()=>{if(!alive()||!available(KEY)||!pending())return;save(data=>{
   const list=Array.isArray(data.toolbox?.[ONCE])?data.toolbox[ONCE].filter(key=>typeof key==='string'):[];if(list.includes(KEY))return;
   data.toolbox={...data.toolbox,[ONCE]:[...list,KEY]};place(data.settings,arrange(),{keepUndo:true});
  });});
  return true;
 }
 const api={KEY,SHOWN,choose,chosen:()=>chosen,ring,pen,band,middle,due,count,render,place,withProgress,shown,settingsSwitch,toggle,arrive};
 root.ReserveWeekRings=api;if(typeof module==='object'&&module.exports)module.exports=api;
})(globalThis);
