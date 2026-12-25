// Save course files (files-, 4.2): one drawn control in a course's Materials saves every file the student can open in that
// course as one ZIP, with the course's own folders. Only files Canvas lists for the student: never a hidden, locked or
// unpublished file or folder, never anyone's submission (the course's Files list holds course files only). When the
// teacher closed the Files page, the files the course's modules link to, each one asked of Canvas first. A file whose
// module asks the student to view it (a requirement not yet met) is left for the student to open: a download could count
// as that view, and Canvas Harness never marks anything in Canvas. Files come one or two at a time with the progress shown; Stop
// stops. The size shows before anything starts; a big course is cut into ZIPs of about 500 MB, each saved as it is
// ready (the second and later each with one press, so the browser never asks about several downloads). Nothing is sent
// anywhere and nothing is kept: the ZIP is made in this page and handed to the browser's own download.
// Wiring: materials-ui.js asks button() and sheet() for two places in the shelf's head (data-rd-own: the dashboard's render
// keeps what this file hangs there); clicks are this file's own (data-zip-act), so dashboard.js is not touched.
(function(root){
 'use strict';
 const PART_BYTES=500*1024*1024,MAX_FILE=3700*1024*1024,MAX_LOOKUPS=200,AT_ONCE=2,FLUSH=8*1024*1024;
 let partBytes=PART_BYTES;
 const text=v=>v==null?'':String(v),E=v=>text(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 // (the Canvas this build serves, as site.js names it; the page's own origin when site.js is not there)
 const ORIGIN=()=>{try{const o=root.ReserveSite?.origin?.();if(o)return o;const l=root.location?.origin;return l&&/^https?:/.test(l)?l:'';}catch{return '';}};
 const Z=()=>root.ReserveZipWriter;
 const own=v=>root.ReserveSite?.ours?root.ReserveSite.ours(v):v;
 const stamp=v=>{const ms=Date.parse(v||'');return Number.isFinite(ms)?new Date(ms).toISOString():null;};

 // ---------------------------------------------------------------- the model (no page, no network: tests read it)
 // One part of a path in the ZIP, safe on Windows, macOS and Linux: no reserved characters, no trailing dot or space, no
 // reserved device name, not empty, at most 100 characters (a file keeps its extension).
 const RESERVED=/^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i;
 function cleanSegment(value,{file=false,max=100}={}){
  let s=text(value);try{s=s.normalize('NFC');}catch{}
  s=s.replace(/[\u0000-\u001f\u007f<>:"/\\|?*]/g,'_').replace(/\s+/g,' ').trim().replace(/[. ]+$/,'');
  if(!s||/^\.+$/.test(s))s='_';
  if(RESERVED.test(s))s='_'+s;
  if(s.length>max){const ext=file?(s.match(/\.[A-Za-z0-9]{1,8}$/)||[''])[0]:'';s=s.slice(0,max-ext.length).replace(/[\ud800-\udbff]$/,'').replace(/[. ]+$/,'')+ext;}
  return s;
 }
 const extOf=name=>(text(name).match(/\.([A-Za-z0-9]{1,8})$/)||[])[1]||'';
 // The name the student knows (Canvas's display name), with the stored name's extension when the shown one has none: the
 // number at the end of "Unit 2.1" is no file type (unless the stored file ends in the same one, like "backup.001").
 function nameOf(file){
  const shown=text(file?.display_name).trim();let stored=text(file?.filename).trim();try{stored=decodeURIComponent(stored.replace(/\+/g,' '));}catch{}
  let name=shown||stored||'file-'+text(file?.id);
  const own=extOf(name),kind=extOf(stored);if(kind&&!/[a-z]/i.test(own)&&own!==kind)name+='.'+kind;
  return cleanSegment(name,{file:true});
 }
 const future=v=>{const ms=Date.parse(v||'');return Number.isFinite(ms)&&ms>Date.now();},past=v=>{const ms=Date.parse(v||'');return Number.isFinite(ms)&&ms<=Date.now();};
 // A file the student may open: not hidden, locked, unpublished, deleted or still uploading.
 function openFile(f){
  return !!f&&
   typeof f==='object'&&
   /^\d+$/.test(text(f.id))&&
   f.hidden!==true&&
   f.hidden_for_user!==true&&
   f.locked!==true&&
   f.locked_for_user!==true&&
   f.published!==false&&
   f.workflow_state!=='deleted'&&
   f.file_state!=='deleted'&&
   (!f.upload_status||f.upload_status==='success')&&
   !future(f.unlock_at)&&
   !past(f.lock_at);
 }
 const openModule=m=>!!m&&m.published!==false&&m.workflow_state!=='deleted'&&m.state!=='locked'&&m.locked!==true&&m.locked_for_user!==true&&m.hidden!==true;
 const openItem=it=>
  !!it&&
   it.published!==false&&
   it.locked!==true&&
   it.locked_for_user!==true&&
   it.hidden!==true&&
   it.hidden_for_user!==true&&
   it.content_details?.locked_for_user!==true&&
   it.content_details?.hidden!==true;
 const fileLink=(cid,fid)=>ORIGIN()+'/courses/'+cid+'/files/'+fid,moduleLink=(cid,iid)=>ORIGIN()+'/courses/'+cid+'/modules/items/'+iid;
 // A folder's place in the ZIP: its names below the course's root folder ("course files" is not a folder in the ZIP), or
 // null when the folder, or one above it, is hidden, locked or not the course's own, or when Canvas did not list it for
 // the student (the root itself may be left out of the list). No folder list, or a file without a folder: null, so no
 // file is ever placed without its folders checked (count() asks again or stops instead).
 function folderIndex(folders,courseId){
  const map=new Map();for(const f of Array.isArray(folders)?folders:[])if(f&&f.id!=null)map.set(text(f.id),f);
  const closed=f=>
   f.hidden===true||
    f.hidden_for_user===true||
    f.locked===true||
    f.locked_for_user===true||
    f.workflow_state==='deleted'||
    !!f.context_type&&f.context_type!=='Course'||
    f.context_id!=null&&text(f.context_id)!==text(courseId)||
    future(f.unlock_at)||
    past(f.lock_at);
  return id=>{
   if(!map.size||id==null)return null;
   const start=map.get(text(id));if(!start)return null;
   const chain=[],seen=new Set();let f=start;
   while(f){
    const key=text(f.id);if(seen.has(key)||seen.size>40)return null;seen.add(key);if(closed(f))return null;chain.unshift(f);
    if(f.parent_folder_id==null)break;
    const parent=map.get(text(f.parent_folder_id));
    if(!parent){if(text(f.full_name).split('/').filter(Boolean).length===2){chain.unshift(null);break;}return null;}
    f=parent;
   }
   // (the top of the chain is the root: left out)
   const full=text(start.full_name).split('/').filter(Boolean);
   const names=full.length>1?full.slice(1):chain.slice(1).map(x=>text(x?.name));
   return names.map(n=>cleanSegment(n));
  };
 }
 // What the course holds for the ZIP. files: Canvas's Files list for the student (null when it could not be read);
 // modules: the Materials data (each item with its completion requirement). Returns the files, the files left for the
 // student to open first (held: shown ones only), and, when the Files list is closed, the module files to ask Canvas about.
 function plan({courseId,files,folders,modules,filesReadable=Array.isArray(files)}={}){
  const cid=text(courseId),path=folderIndex(folders,cid),held=new Map(),list=Array.isArray(modules)?modules:[];
  for(const m of list)for(const it of Array.isArray(m?.items)?m.items:[]){
   if(text(it?.type)!=='File'||!/^\d+$/.test(text(it.content_id)))continue;
   const req=it.completion_requirement;if(!req||typeof req!=='object'||req.completed===true)continue;
   const fid=text(it.content_id),shown=openModule(m)&&openItem(it)&&/^\d+$/.test(text(it.id)),was=held.get(fid);
   if(!was||!was.shown&&shown)held.set(fid,{id:fid,name:cleanSegment(it.title||'File',{file:true}),link:shown?moduleLink(cid,text(it.id)):'',shown});
  }
  const out=[],ids=new Set();
  if(filesReadable)for(const f of Array.isArray(files)?files:[]){
   if(!openFile(f))continue;const fid=text(f.id);if(ids.has(fid)||held.has(fid))continue;
   const folder=path(f.folder_id);if(folder===null)continue;
   ids.add(fid);out.push(entry(f,folder,cid));
  }
  const lookups=[];
  if(!filesReadable)for(const m of list){
   if(!openModule(m))continue;
   for(const it of Array.isArray(m.items)?m.items:[]){
    const fid=text(it?.content_id);if(text(it?.type)!=='File'||!/^\d+$/.test(fid)||!openItem(it)||ids.has(fid)||held.has(fid))continue;
    ids.add(fid);lookups.push({id:fid,folder:[cleanSegment(m.name||'Module')],title:text(it.title)});
   }
  }
  return {files:out,held:[...held.values()].filter(h=>h.shown),lookups};
 }
 function entry(f,folder,cid){
  const size=Number(f.size);
  return {
   id:text(f.id),
   name:nameOf(f),
   folder:folder||[],
   size:Number.isSafeInteger(size)&&size>=0?size:0,
   date:stamp(f.modified_at||f.updated_at||f.created_at),
   link:fileLink(cid,text(f.id))
  };
 }
 // Every file's path in the ZIP: under one top folder (the course), then its folders; a second file of the same name in
 // a folder is "name (2).ext"; a file never takes a folder's name. Sorted by folder, then name. Windows cannot unpack a
 // path past 260 characters (with the student's Downloads folder and the ZIP's name in front): when the longest path would pass PATH_MAX,
 // every folder name of the course is cut to one length (the same folder always gets the same name) and file names to 64.
 const PATH_MAX=170,NAME_CUT=64;
 function arrange(files,top){
  const key=p=>p.toLowerCase(),dirs=new Set(),used=new Set();
  const longest=files.reduce((n,f)=>Math.max(n,[top,...f.folder,f.name].filter(Boolean).join('/').length),0);
  let fold=s=>s,named=f=>f.name;
  if(longest>PATH_MAX){
   const depth=files.reduce((n,f)=>Math.max(n,f.folder.length),0),
    cut=depth?Math.max(16,Math.min(NAME_CUT,Math.floor((PATH_MAX-text(top).length-1-NAME_CUT)/depth)-1)):NAME_CUT;
   fold=s=>s.length>cut?cleanSegment(s,{max:cut}):s;named=f=>f.name.length>NAME_CUT?cleanSegment(f.name,{file:true,max:NAME_CUT}):f.name;
  }
  const base=f=>[top,...f.folder.map(fold)].filter(Boolean).join('/');
  for(const f of files){const parts=[top,...f.folder.map(fold)].filter(Boolean);for(let i=1;i<=parts.length;i++)dirs.add(key(parts.slice(0,i).join('/')));}
  const sorted=files.slice().sort((a,b)=>base(a).localeCompare(base(b))||a.name.localeCompare(b.name)||a.id.localeCompare(b.id));
  for(const f of sorted){
   const short=named(f),ext=extOf(short),stem=ext?short.slice(0,-(ext.length+1)):short,at=base(f);let name=short,n=1;
   while(used.has(key((at?at+'/':'')+name))||dirs.has(key((at?at+'/':'')+name))){n++;name=stem+' ('+n+')'+(ext?'.'+ext:'');}
   f.path=(at?at+'/':'')+name;used.add(key(f.path));
  }
  return sorted;
 }
 // ZIPs of about partBytes each (by the sizes Canvas gives), in path order; a file bigger than that is a ZIP of its own.
 function split(files,{cap=partBytes}={}){
  const parts=[],slack=512;let cur=null;
  for(const f of files){
   const cost=(Z()?.cost?Z().cost(f.path||f.name,f.size):f.size+200)+slack;
   if(!cur||cur.files.length&&cur.bytes+cost>cap||cur.files.length>=60000){cur={files:[],bytes:22};parts.push(cur);}
   cur.files.push(f);cur.bytes+=cost;
  }
  return parts;
 }
 // "340 KB", "4.2 MB", "142 MB", "1.3 GB"
 function size(n){
  n=Math.max(0,Number(n)||0);
  const k=1024;
  if(n<k)return n+' B';
  if(n<k*k)return Math.max(1,Math.round(n/k))+' KB';
  if(n<k*k*k){const m=n/k/k;return (m<10?Math.round(m*10)/10:Math.round(m))+' MB';}
  return Math.round(n/k/k/k*10)/10+' GB';
 }
 const courseName=c=>cleanSegment(c?.shortName||c?.name||'Course',{max:80}),topName=c=>cleanSegment(c?.shortName||c?.name||'Course',{max:40});
 function archiveName(course,index,count){return courseName(course)+' files'+(count>1?` (${index+1} of ${count})`:'')+'.zip';}
 const plural=(n,one,many=one+'s')=>n+' '+(n===1?one:many);

 // ---------------------------------------------------------------- the drawing and the paper
 // A kraft folder with an arrow into it (the menu bar's hand: ink #2B2A27 on light, chalk on Dark; the wash set a little
 // off the line; three hatch strokes low right). The arrow nudges once on hover or focus; never a loop.
 const FOLDER=(cls='ch-zip-ico')=>`<svg class="${cls}" width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path class="ch-zip-wash" d="M4.9 8.3C4.9 7.2 5.4 6.7 6.5 6.7L9.9 6.6L11.5 8.3L18.9 8.2C20 8.2 20.6 8.7 20.6 9.8L20.5 18.6C20.5 19.7 19.9 20.2 18.8 20.2L6.5 20.3C5.4 20.3 4.9 19.8 4.9 18.6Z"/><path class="ch-zip-line" d="M3.7 7.1C3.6 5.9 4.2 5.3 5.4 5.4L9.1 5.3L10.8 7.1L18.6 7C19.8 7 20.4 7.6 20.4 8.7L20.3 17.8C20.3 19 19.7 19.6 18.5 19.6L5.5 19.7C4.3 19.7 3.7 19.1 3.7 17.9L3.6 8.9C3.6 8.2 3.7 7.6 3.7 7.1M3.8 9.6C9 9.4 14.9 9.6 20.3 9.4"/><path class="ch-zip-hatch" d="M16.7 18.4L17.9 17M18.1 18.5L19.3 17.1M19.4 18.6L20 17.9"/><g class="ch-zip-arrow"><path class="ch-zip-mark" d="M12.1 10.9C12 12.6 12.1 14.2 12 15.9M9.9 13.9L12 16.3L14.2 13.8"/></g></svg>`;
 // The sheet's buttons in the same hand, each a drawing and its name: an arrow into a tray (save), a stopped square
 // (stop), a turning arrow (start again, try again), an arrow going on (resume). Each acts once on hover or focus.
 const MARK={
  save:'<path class="ch-zip-bwash" d="M5.9 15.6C5.9 17.4 6 19 6.1 20.6C10.2 20.8 14.3 20.7 18.4 20.6C18.5 19 18.5 17.3 18.4 15.7Z"/><path class="ch-zip-bline" d="M4.8 14.6C4.7 16.6 4.8 18.4 4.9 20C9.6 20.2 14.4 20.1 19.2 20C19.3 18.3 19.3 16.5 19.2 14.7"/><g class="ch-zip-bmove"><path class="ch-zip-bline" d="M12.1 3.6C12 7.2 12.1 10.6 12 14.2M8.4 10.9L12 14.7L15.7 10.8"/></g>',
  stop:'<path class="ch-zip-bwash" d="M8.2 8.5C11.1 8.3 14 8.4 16.9 8.3C17.1 11.1 17 14 17 16.9C14.1 17.1 11.2 17 8.3 17C8.1 14.2 8.2 11.3 8.2 8.5Z"/><path class="ch-zip-bline" d="M7.2 7.4C10.4 7.1 13.6 7.2 16.8 7.1C17 10.3 16.9 13.6 16.9 16.8C13.6 17 10.4 16.9 7.1 16.9C7 13.7 7.1 10.5 7.2 7.4Z"/>',
  again:'<g class="ch-zip-bturn"><path class="ch-zip-bline" d="M18.7 9.3C17.4 6.5 14.8 4.8 11.8 4.9C7.9 5 4.8 8.2 4.9 12.1C5 16 8.2 19.1 12.1 19C15.2 18.9 17.7 16.9 18.7 14.2M19.1 4.7L18.8 9.4L14.3 9.2"/></g>',
  resume:'<path class="ch-zip-bwash" d="M9.5 7.1C12.6 8.8 15.6 10.6 18.5 12.6C15.6 14.6 12.6 16.4 9.6 18.1C9.4 14.4 9.4 10.8 9.5 7.1Z"/><g class="ch-zip-bmove ch-zip-bside"><path class="ch-zip-bline" d="M8.4 5.6C12 7.6 15.6 9.8 18.9 12.1C15.5 14.4 12 16.5 8.5 18.5C8.3 14.2 8.3 9.9 8.4 5.6Z"/></g>'
 };
 const mark=k=>`<svg class="ch-zip-bico" width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${MARK[k]}</svg>`;
 const btn=(what,name,kind,cls,focus=false)=>`<button type="button" class="${cls}" data-zip-act="${what}"${focus?' data-zip-focus':''}>${mark(kind)}<span>${E(name)}</span></button>`;
 const RING='<span class="rd-sync-ring" aria-hidden="true"></span>';
 const CSS=`
.rd{--ch-zip-pen:#2B2A27;--ch-zip-wash:#ECC5A0;--ch-zip-go:color-mix(in srgb,#F6DE9A 46%,var(--rd-surface,#fff));--ch-zip-go-hover:color-mix(in srgb,#F6DE9A 78%,var(--rd-surface,#fff));--ch-zip-fill:#E6B888}
.rd[data-theme=dark]{--ch-zip-pen:#D2C8B2;--ch-zip-go:color-mix(in srgb,#F6DE9A 20%,var(--rd-surface,#262624));--ch-zip-go-hover:color-mix(in srgb,#F6DE9A 32%,var(--rd-surface,#262624));--ch-zip-fill:color-mix(in srgb,#C99462 66%,var(--rd-surface,#262624))}
/* the scenes whose panels are dark by day too: the wash that suits white paper took their light words away */
.rd:is([data-theme-kit=blueprint],[data-theme-kit=sea],[data-theme-kit=starry],[data-theme-kit=stars],[data-theme-kit=newyear]){--ch-zip-pen:#D2C8B2;--ch-zip-go:color-mix(in srgb,#F6DE9A 20%,var(--rd-surface,#262624));--ch-zip-go-hover:color-mix(in srgb,#F6DE9A 32%,var(--rd-surface,#262624));--ch-zip-fill:color-mix(in srgb,#C99462 66%,var(--rd-surface,#262624))}
.rd[data-theme-kit=blueprint]{--ch-zip-go:color-mix(in srgb,#F6DE9A 14%,var(--rd-surface));--ch-zip-go-hover:color-mix(in srgb,#F6DE9A 22%,var(--rd-surface))}
/* a downloaded theme brings its own panels, dark by day in some: this wash suits both */
.rd[data-rd-data-theme]{--ch-zip-go:color-mix(in srgb,#F6DE9A 14%,var(--rd-surface));--ch-zip-go-hover:color-mix(in srgb,#F6DE9A 24%,var(--rd-surface))}
.rd .ch-zip-slot{display:contents}
.rd .ch-zip-ico{flex:none;width:20px;height:20px;overflow:visible}
.rd .ch-zip-wash{fill:var(--ch-zip-wash);stroke:none}
.rd .ch-zip-line{fill:none;stroke:var(--ch-zip-pen);stroke-width:1.45;stroke-linecap:round;stroke-linejoin:round}
.rd .ch-zip-hatch{fill:none;stroke:#2B2A27;stroke-opacity:.45;stroke-width:.8;stroke-linecap:round}
.rd .ch-zip-mark{fill:none;stroke:#2B2A27;stroke-width:1.5;stroke-linecap:round;stroke-linejoin:round}
.rd .ch-zip-arrow{transform-box:fill-box;transform-origin:center}
.rd .ch-zip-open{position:relative;isolation:isolate;display:inline-flex;align-items:center;gap:7px;padding-left:10px;white-space:nowrap;cursor:pointer}
.rd .ch-zip-open::after{content:'';position:absolute;inset:3px 3px 2px 4px;z-index:-1;border-radius:6px 8px 7px 6px;background:color-mix(in srgb,#A9522F 17%,transparent);opacity:0;transition:opacity 140ms ease;pointer-events:none}
.rd[data-theme=dark] .ch-zip-open::after{background:color-mix(in srgb,#C77650 30%,transparent)}
.rd .ch-zip-open:active::after,.rd .ch-zip-open[aria-expanded=true]::after{opacity:1}
.rd .ch-zip-open[aria-disabled=true]{opacity:.5;cursor:default}
.rd .ch-zip-open:focus-visible,.rd .ch-zip-sheet :is(button,a,summary):focus-visible{outline:2px solid var(--rd-accent,#A9522F);outline-offset:2px}
.rd .ch-zip-open:is(:hover,:focus-visible):not([aria-disabled=true]) .ch-zip-arrow{animation:ch-zip-nudge 520ms cubic-bezier(.3,.7,.3,1) 1}
@keyframes ch-zip-nudge{0%{transform:translateY(0)}45%{transform:translateY(1.6px)}100%{transform:translateY(0)}}
.rd .ch-zip-bico{flex:none;width:16px;height:16px;overflow:visible}
.rd .ch-zip-bline{fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round}
.rd .ch-zip-bwash{fill:var(--ch-zip-wash);stroke:none}
.rd .ch-zip-stop .ch-zip-bwash{fill:#F7D6CF}
.rd[data-theme=dark] .ch-zip-bwash{fill:color-mix(in srgb,#ECC5A0 42%,transparent)}
.rd[data-theme=dark] .ch-zip-stop .ch-zip-bwash{fill:color-mix(in srgb,#F7D6CF 34%,transparent)}
.rd :is(.ch-zip-bmove,.ch-zip-bturn){transform-box:fill-box;transform-origin:center}
.rd :is(.ch-zip-go,.ch-zip-stop):is(:hover,:focus-visible) .ch-zip-bmove{animation:ch-zip-nudge 520ms cubic-bezier(.3,.7,.3,1) 1}
.rd :is(.ch-zip-go,.ch-zip-stop):is(:hover,:focus-visible) .ch-zip-bside{animation-name:ch-zip-side}
.rd :is(.ch-zip-go,.ch-zip-stop):is(:hover,:focus-visible) .ch-zip-bturn{animation:ch-zip-turn 560ms cubic-bezier(.3,.7,.3,1) 1}
.rd .ch-zip-stop:is(:hover,:focus-visible) .ch-zip-bico{animation:ch-zip-press 420ms cubic-bezier(.3,.7,.3,1) 1}
@keyframes ch-zip-side{0%{transform:translateX(0)}45%{transform:translateX(1.6px)}100%{transform:translateX(0)}}
@keyframes ch-zip-turn{0%{rotate:0deg}45%{rotate:-32deg}100%{rotate:0deg}}
@keyframes ch-zip-press{0%{scale:1}40%{scale:.86}100%{scale:1}}
.rd[data-motion-style=still] :is(.ch-zip-arrow,.ch-zip-bico,.ch-zip-bmove,.ch-zip-bturn),.rd[data-input=keyboard] :is(.ch-zip-arrow,.ch-zip-bico,.ch-zip-bmove,.ch-zip-bturn){animation:none!important}
@media (prefers-reduced-motion:reduce){.rd :is(.ch-zip-arrow,.ch-zip-bico,.ch-zip-bmove,.ch-zip-bturn){animation:none!important}.rd .ch-zip-bar>i,.rd .ch-zip-open::after{transition:none!important}}
.rd .ch-zip-place:empty{display:none}
.rd .ch-zip-sheet{position:relative;box-sizing:border-box;display:flex;flex-wrap:wrap;align-items:center;gap:10px 16px;margin:0 0 14px;padding:12px 14px 12px 14px;border:2px solid transparent;border-image:var(--rd-pen-soft) 30 / 13px / 0 stretch;border-radius:13px;background:var(--rd-surface) padding-box;box-shadow:4px 5px 0 color-mix(in srgb,var(--rd-course,var(--rd-accent,#A9522F)) 22%,transparent);color:var(--rd-ink);font:14px/1.4 var(--rd-ui-font,system-ui,sans-serif)}
.rd[data-theme=dark] .ch-zip-sheet{box-shadow:4px 5px 0 color-mix(in srgb,var(--rd-course,var(--rd-accent,#A9522F)) 30%,#000)}
.rd .ch-zip-sheet>.ch-zip-big-ico{flex:none;width:38px;height:38px;overflow:visible}
.rd .ch-zip-main{flex:1 1 280px;min-width:0;display:grid;gap:6px}
.rd .ch-zip-sheet .ch-zip-big{display:flex;flex-wrap:wrap;align-items:center;gap:2px 8px;margin:0;font:600 17px/1.3 var(--rd-display,Literata,Georgia,serif);letter-spacing:-.01em;color:var(--rd-ink);font-variant-numeric:lining-nums tabular-nums}
.rd .ch-zip-dim{font-weight:450;color:var(--rd-muted)}
.rd .ch-zip-line2{display:flex;flex-wrap:wrap;align-items:center;gap:4px 0;margin:0;font-size:12.5px;color:var(--rd-muted);font-variant-numeric:lining-nums tabular-nums}
.rd .ch-zip-now{min-width:0;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.rd .ch-zip-line2>span+span:not(:empty)::before{content:'·';margin:0 7px}
.rd .ch-zip-folders{display:flex;flex-wrap:wrap;gap:6px 6px;margin:0;padding:0;list-style:none}
.rd .ch-zip-folders>li{display:inline-flex}
.rd .ch-zip-folders .ch-zip-tag{width:auto;max-width:240px;height:22px;padding:0 9px 0 15px;rotate:-.6deg}
.rd .ch-zip-folders>li:nth-child(2n) .ch-zip-tag{rotate:.5deg}
.rd .ch-zip-tag>span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;line-height:1.45}
.rd .ch-zip-bar{display:block;box-sizing:border-box;width:100%;max-width:560px;height:17px;padding:2px;border:2px solid transparent;border-image:var(--rd-pen-line) 30 / 8px / 0 stretch;border-radius:8px;background:var(--rd-surface) padding-box}
.rd .ch-zip-bar>i{display:block;height:100%;width:var(--p,0%);border-radius:3px 5px 4px 3px;background:var(--ch-zip-fill);transition:width 300ms cubic-bezier(.3,.7,.3,1)}
.rd .ch-zip-acts{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-left:auto}
.rd .ch-zip-go,.rd .ch-zip-stop{display:inline-flex;align-items:center;gap:7px;box-sizing:border-box;min-height:34px;margin:0;padding:6px 15px 6px 11px;border:2px solid transparent;border-image:var(--rd-pen-line) 30 / 11px / 0 stretch;border-radius:9px;background:var(--rd-surface) padding-box;box-shadow:none;color:var(--rd-ink);font:600 13px/1.2 var(--rd-ui-font,system-ui,sans-serif);white-space:nowrap;cursor:pointer;transition:background-color 160ms ease}
.rd .ch-zip-go{background:var(--ch-zip-go) padding-box}
.rd .ch-zip-go:hover{background:var(--ch-zip-go-hover) padding-box}
.rd .ch-zip-stop{border-image-source:var(--rd-pen-soft)}
.rd .ch-zip-stop:hover{background:var(--rd-tint,#F0EEE6) padding-box}
.rd .ch-zip-go:active,.rd .ch-zip-stop:active{background:color-mix(in srgb,#A9522F 24%,var(--rd-surface)) padding-box}
.rd .ch-zip-x{position:relative;flex:none;width:32px;height:32px;margin:0;padding:0;border:0;border-radius:8px;background:transparent;color:var(--rd-ink-2,var(--rd-ink));cursor:pointer}
.rd .ch-zip-x::before{content:'';position:absolute;inset:9px;background:currentColor;-webkit-mask:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath fill='none' stroke='%23000' stroke-width='2.6' stroke-linecap='round' d='M4.8 5.4C10 10.4 14.6 15 19.4 19.8M19.2 4.6C14.6 9.6 9.8 14.6 4.4 19.6'/%3E%3C/svg%3E") center/contain no-repeat;mask:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath fill='none' stroke='%23000' stroke-width='2.6' stroke-linecap='round' d='M4.8 5.4C10 10.4 14.6 15 19.4 19.8M19.2 4.6C14.6 9.6 9.8 14.6 4.4 19.6'/%3E%3C/svg%3E") center/contain no-repeat}
.rd .ch-zip-x:hover{background:color-mix(in srgb,var(--rd-ink) 7%,transparent)}
.rd .ch-zip-more{margin:0;font-size:12.5px;color:var(--rd-muted)}
.rd .ch-zip-more>summary{display:inline-flex;align-items:center;gap:6px;width:max-content;max-width:100%;cursor:pointer;color:var(--rd-ink-2,var(--rd-ink));font-weight:600;list-style:none}
.rd .ch-zip-more>summary::-webkit-details-marker{display:none}
.rd .ch-zip-more>summary::before{content:'';flex:none;width:9px;height:9px;background:currentColor;-webkit-mask:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 12 12'%3E%3Cpath fill='none' stroke='%23000' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round' d='M4 2.2C5.6 3.6 7 4.8 8.2 6.1C7 7.3 5.6 8.6 4.1 9.9'/%3E%3C/svg%3E") center/contain no-repeat;mask:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 12 12'%3E%3Cpath fill='none' stroke='%23000' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round' d='M4 2.2C5.6 3.6 7 4.8 8.2 6.1C7 7.3 5.6 8.6 4.1 9.9'/%3E%3C/svg%3E") center/contain no-repeat;transition:rotate 160ms ease}
.rd .ch-zip-more[open]>summary::before{rotate:90deg}
.rd .ch-zip-more>ul{display:grid;gap:3px;margin:6px 0 0;padding:0 0 0 15px;list-style:none}
.rd .ch-zip-more a{color:var(--rd-ink);text-decoration:none;overflow-wrap:anywhere}
.rd .ch-zip-more a:hover,.rd .ch-zip-canvas:hover{text-decoration:underline;text-underline-offset:3px}
.rd .ch-zip-canvas{width:max-content;max-width:100%;color:var(--rd-ink-2,var(--rd-ink));font-size:12.5px;font-weight:600;text-decoration:none}
.rd .ch-zip-live{position:absolute;width:1px;height:1px;margin:-1px;padding:0;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;border:0}
@media (max-width:700px){.rd .ch-zip-sheet>.ch-zip-big-ico{display:none}.rd .ch-zip-acts{margin-left:0}}
`;

 // ---------------------------------------------------------------- the job (one at a time, while this page is open)
 const seen=new Map();let job=null,wired=false,painting=0,lastFocus=null;
 const enabled=()=>!root.ReserveFeatures||root.ReserveFeatures.enabled('materials');
 const running=()=>!!job&&['counting','saving','next'].includes(job.stage);
 const host=()=>root.document?.getElementById?.('reserve-companion-host')?.shadowRoot||null;
 // A quick count from what Materials already holds, only to know whether there is anything to save (no control otherwise).
 function reachable(raw){
  if(!raw||typeof raw!=='object')return 0;
  const closed=(Array.isArray(raw.errors)?raw.errors:[]).some(e=>e?.source==='files');
  if(!closed)return (Array.isArray(raw.files)?raw.files:[]).filter(openFile).length;
  return (Array.isArray(raw.modules)?raw.modules:[]).filter(openModule).flatMap(m=>
   (Array.isArray(m.items)?m.items:[]).filter(it=>text(it?.type)==='File'&&openItem(it))).length;
 }
 // The control in the shelf's head (materials-ui.js, before "Course home"): its drawing and its name.
 function button(course,raw){
  if(!enabled()||!course||!/^\d+$/.test(text(course.id)))return '';
  const id=text(course.id);if(raw)seen.set(id,{raw,course});wire();styleSoon();
  if(!(job&&job.courseId===id)&&!reachable(raw))return '';
  return `<span class="ch-zip-slot" data-rd-key="zip-open-${id}" data-rd-own="zip-open-${id}" data-zip-slot="open" data-course="${id}">${openHTML(id)}</span>`;
 }
 function openHTML(id){
  const mine=!!job&&job.courseId===id,elsewhere=running()&&!mine;
  return `<button type="button" class="rd-button rd-button--outline ch-zip-open" data-zip-act="open" data-course="${id}" aria-expanded="${mine}" aria-controls="ch-zip-sheet-${id}"${elsewhere?' aria-disabled="true"':''}>${FOLDER()}<span>Save files</span></button>`;
 }
 // The sheet under the shelf's head (materials-ui.js, right after it): empty until the control is pressed.
 function sheet(course){
  if(!enabled()||!course||!/^\d+$/.test(text(course.id)))return '';
  const id=text(course.id);wire();styleSoon();
  return `<div class="ch-zip-place" id="ch-zip-sheet-${id}" data-rd-key="zip-sheet-${id}" data-rd-own="zip-sheet-${id}" data-zip-slot="sheet" data-course="${id}">${sheetHTML(id)}</div>`;
 }
 const link=(row)=>row.link?`<a href="${E(row.link)}" target="_blank" rel="noopener noreferrer">${E(row.name)} <span aria-hidden="true">↗</span></a>`:E(row.name);
 const list=(title,rows)=>rows.length?`<details class="ch-zip-more"><summary>${E(title)}</summary><ul>${rows.slice(0,60).map(r=>`<li>${link(r)}</li>`).join('')}${rows.length>60?`<li>+${rows.length-60}</li>`:''}</ul></details>`:'';
 const close=()=>`<button type="button" class="ch-zip-x" data-zip-act="close" aria-label="Close"></button>`;
 function folders(j){
  const tops=new Map();
  for(const f of j.files){const k=f.folder[0]||'';tops.set(k,(tops.get(k)||0)+1);}
  const named=[...tops].filter(([k])=>k);
  if(!named.length)return '';
  const shown=named.slice(0,6);
  return `<ul class="ch-zip-folders" aria-label="Folders">${shown.map(([k,n])=>`<li><span class="rd-file-tag ch-zip-tag" data-paper="doc"><span>${E(k)}</span>&nbsp;· ${n}</span></li>`).join('')}${named.length>6?`<li><span class="rd-file-tag ch-zip-tag" data-paper="page">+${named.length-6}</span></li>`:''}</ul>`;
 }
 function progress(j){const total=j.total||1,p=Math.max(0,Math.min(100,Math.round(((j.counted+j.inflight)/total)*1000)/10));return p;}
 // ZIPs are numbered as they are saved: the one being filled is "ZIP n of N", N = the ZIPs saved plus the parts still to
 // come (a part whose every file failed is not a ZIP, so later ones keep their numbers in a row).
 const zipsOf=j=>j.archives+Math.max(0,j.parts.length-j.part-(j.settled?1:0)),partLine=j=>`ZIP ${j.archives+1} of ${zipsOf(j)}`;
 function sheetHTML(id){
  const j=job;if(!j||j.courseId!==id)return '';
  const parts=j.parts.length,big=(b,dim='')=>`<div class="ch-zip-big">${b}${dim?` <span class="ch-zip-dim">${dim}</span>`:''}</div>`;
  let main='',acts='';
  if(j.stage==='counting'){main=big(`${RING} Counting files…`);acts=close();}
  else if(j.stage==='ready'){
   main=big(`<span>${plural(j.files.length,'file')}</span>`,`· ${size(j.total)}${parts>1?` · ${parts} ZIPs`:''}`)+folders(j)+list(plural(j.held.length,'file')+' to open in Canvas',j.held);
   acts=btn('save',parts>1?`Save ${parts} ZIPs`:'Save ZIP','save','ch-zip-go',true)+close();
  }
  else if(j.stage==='empty'){main=big('No files to save')+list(plural(j.held.length,'file')+' to open in Canvas',j.held);acts=close();}
  else if(j.stage==='saving'||j.stage==='next'){
   const next=j.stage==='next',many=zipsOf(j)>1;
   main=big(next?`${partLine(j)} ready`:`<span class="ch-zip-count">Saving ${Math.min(j.done+1,j.files.length)} of ${j.files.length}</span>`)+`<span class="ch-zip-bar" role="progressbar" aria-label="Saved" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(progress(j))}"><i style="--p:${progress(j)}%"></i></span><div class="ch-zip-line2"><span class="ch-zip-bytes">${size(j.counted+j.inflight)} of ${size(j.total)}</span><span class="ch-zip-part">${many&&!next?partLine(j):''}</span><span class="ch-zip-now">${next?'':E(j.waiting?'Waiting for Canvas…':j.current)}</span></div>`;
   acts=next?btn('next',`Save ZIP ${j.archives+1}`,'save','ch-zip-go',true)+btn('stop','Stop','stop','ch-zip-stop'):btn('stop','Stop','stop','ch-zip-stop',true);
  }
  else if(j.stage==='done'){
   const ok=j.files.length-j.failed.length;
   main=big(ok===j.files.length?`Saved ${plural(ok,'file')}`:`Saved ${ok} of ${j.files.length} files`,`· ${size(j.savedBytes)}${j.archives>1?` · ${j.archives} ZIPs`:''}`)+
    list(j.failed.length+' not saved',j.failed)+
    list(plural(j.held.length,'file')+' to open in Canvas',j.held);
   acts=close();
  }
  else if(j.stage==='stopped'){
   const n=zipsOf(j);
   main=big('Stopped',j.archives?n>j.archives?`· ${j.archives} of ${n} ZIPs saved`:`· ${plural(j.archives,'ZIP')} saved`:'');
   acts=(j.archives?btn('again','Resume','resume','ch-zip-go',true):btn('again','Start again','again','ch-zip-go',true))+close();
  }
  else if(j.stage==='failed'){
   main=big(E(j.message||'The files could not be saved'))+(j.blocked?`<a class="ch-zip-canvas" href="${E(j.canvasLink)}" target="_blank" rel="noopener noreferrer">${j.readable?'Files':'Modules'} in Canvas <span aria-hidden="true">↗</span></a>`:'')+list(j.failed.length+' not saved',j.failed);
   acts=btn('again','Try again','again','ch-zip-go',true)+close();
  }
  return `<div class="ch-zip-sheet" data-stage="${j.stage}" data-ver="${j.ver}" role="group" aria-label="Save files">${FOLDER('ch-zip-ico ch-zip-big-ico')}<div class="ch-zip-main">${main}</div><div class="ch-zip-acts">${acts}</div><span class="ch-zip-live" role="status" aria-live="polite">${E(said(j))}</span></div>`;
 }
 function said(j){
  return {
   counting:'Counting files',
   ready:`${plural(j.files.length,'file')}, ${size(j.total)}`,
   empty:'No files to save',
   saving:'Saving files',
   next:`ZIP ${j.archives+1} ready`,
   done:'Files saved',
   stopped:'Stopped',
   failed:j.message||'Not saved'
  }[j.stage]||
   '';
 }

 // ---------------------------------------------------------------- painting (the dashboard keeps these places; this file fills them)
 function ensureStyle(r=host()){if(!r||r.querySelector?.('style[data-ch-zip]'))return;const s=root.document.createElement('style');s.setAttribute('data-ch-zip','');s.textContent=CSS;r.append(s);}
 // (asked at every render of the two places: content.js can rebuild the host, and the new one has no style until then)
 let styling=false;
 function styleSoon(){
  if(styling)return;
  styling=true;
  (root.queueMicrotask||(f=>Promise.resolve().then(f)))(()=>{
   styling=false;
   if(host()){ensureStyle();return;}
   const later=root.requestAnimationFrame||(typeof setTimeout==='function'?f=>setTimeout(f,16):null);
   later?.(()=>ensureStyle());
  });
 }
 function paint(now=false){
  if(now){if(painting){(root.cancelAnimationFrame||clearTimeout)(painting);painting=0;}flush();return;}
  if(painting)return;
  painting=(root.requestAnimationFrame||(f=>setTimeout(f,16)))(()=>{painting=0;flush();});
 }
 function flush(){
  const r=host();if(!r)return;ensureStyle(r);
  const active=r.activeElement;
  for(const slot of r.querySelectorAll('[data-zip-slot="open"]')){
   const id=slot.dataset.course,b=slot.querySelector('.ch-zip-open');if(!b){slot.innerHTML=openHTML(id);continue;}
   const mine=!!job&&job.courseId===id,elsewhere=running()&&!mine;
   if(b.getAttribute('aria-expanded')!==String(mine))b.setAttribute('aria-expanded',String(mine));
   if(elsewhere)b.setAttribute('aria-disabled','true');else b.removeAttribute('aria-disabled');
  }
  for(const slot of r.querySelectorAll('[data-zip-slot="sheet"]')){
   const id=slot.dataset.course,j=job&&job.courseId===id?job:null,now=slot.firstElementChild;
   if(!j){if(slot.firstChild){const inside=active&&slot.contains(active);slot.replaceChildren();if(inside||lastFocus===id)focusOpen(r,id);}continue;}
   if(!now||now.dataset.stage!==j.stage||now.dataset.ver!==String(j.ver)){
    const inside=!!active&&(slot.contains(active)||active.closest?.('[data-zip-slot="open"]')?.dataset.course===id);
    slot.innerHTML=sheetHTML(id);
    if(inside||lastFocus===id){const target=slot.querySelector('[data-zip-focus]')||slot.querySelector('.ch-zip-x');target?.focus({preventScroll:true});lastFocus=null;}
    continue;
   }
   if(j.stage==='saving'){
    const p=progress(j),bar=now.querySelector('.ch-zip-bar'),fill=bar?.firstElementChild;
    if(fill)fill.style.setProperty('--p',p+'%');if(bar)bar.setAttribute('aria-valuenow',String(Math.round(p)));
    const set=(sel,v)=>{const el=now.querySelector(sel);if(el&&el.textContent!==v)el.textContent=v;};
    set('.ch-zip-count',`Saving ${Math.min(j.done+1,j.files.length)} of ${j.files.length}`);set('.ch-zip-bytes',`${size(j.counted+j.inflight)} of ${size(j.total)}`);set('.ch-zip-part',zipsOf(j)>1?partLine(j):'');set('.ch-zip-now',j.waiting?'Waiting for Canvas…':j.current);
   }
  }
 }
 function focusOpen(r,id){const b=[...r.querySelectorAll('[data-zip-slot="open"]')].find(s=>s.dataset.course===id)?.querySelector('.ch-zip-open');b?.focus({preventScroll:true});}
 function wire(){
  if(wired||!root.document?.addEventListener)return;wired=true;
  root.document.addEventListener('click',onClick,true);root.document.addEventListener('keydown',onKey,true);
  root.addEventListener?.('pagehide',()=>{if(job)abort(job);});
  root.ReserveFeatures?.onApply?.(()=>{if(!enabled()&&job){abort(job);job=null;paint(true);}});
  styleSoon();
 }
 function actOf(event){for(const el of event.composedPath?.()||[]){if(el?.dataset?.zipAct)return el;if(el===host())break;}return null;}
 function onClick(event){
  const el=actOf(event);if(!el||!enabled())return;
  const act=el.dataset.zipAct,r=host();
  if(act==='open'){
   const id=text(el.dataset.course);if(el.getAttribute('aria-disabled')==='true')return;
   if(job&&job.courseId===id){if(running()){r?.querySelector(`#ch-zip-sheet-${id} [data-zip-focus]`)?.focus();return;}job=null;lastFocus=id;paint(true);return;}
   if(running())return;lastFocus=id;count(id);return;
  }
  if(!job)return;
  if(act==='save'&&job.stage==='ready'){lastFocus=job.courseId;save(job);return;}
  if(act==='next'&&job.stage==='next'&&job.pending){
   lastFocus=job.courseId;
   const p=job.pending;
   job.pending=null;
   deliver(p.blob,p.name,r);
   p.keep?.();
   job.stage='saving';
   job.ver++;
   const go=job.release;
   job.release=null;
   go?.();
   return;
  }
  if(act==='stop'&&running()){lastFocus=job.courseId;abort(job);job.stage='stopped';job.ver++;paint(true);return;}
  // (after Stop, or a failure, with some ZIPs already saved: counted again, then on from the first file not in a saved ZIP,
  //  the next ZIP numbered after the saved ones)
  if(act==='again'&&!running()){lastFocus=job.courseId;count(job.courseId,job.kept?.archives?job.kept:null);return;}
  if(act==='close'){const id=job.courseId;if(running())abort(job);job=null;lastFocus=id;paint(true);}
 }
 function onKey(event){
  if(event.key!=='Escape'||!job)return;const path=event.composedPath?.()||[];
  if(!path.some(el=>el?.dataset?.zipSlot==='sheet'))return;
  if(['saving','next'].includes(job.stage))return;
  event.stopPropagation();event.preventDefault?.();const id=job.courseId;if(running())abort(job);job=null;lastFocus=id;paint(true);
 }
 function abort(j){try{j.ctl.abort();}catch{}const go=j.release;j.release=null;j.pending=null;go?.();}
 const sleep=(ms,signal)=>new Promise(resolve=>{const t=setTimeout(resolve,ms);signal?.addEventListener('abort',()=>{clearTimeout(t);resolve();},{once:true});});
 const fatal=e=>/^(?:auth|cancelled)$/.test(text(e?.code));
 // A failure ends the whole job at once: the stage first, then the other file being fetched is stopped too.
 function fail(j,e){
  if(job!==j)return;j.stage='failed';j.blocked=e?.code==='blocked';j.current='';j.waiting=false;
  j.message=e?.code==='auth'?'Sign in to Canvas again':j.blocked?'Canvas would not send the files':text(e?.message).slice(0,140)||'The files could not be saved';
  j.ver++;abort(j);paint(true);
 }
 // One Canvas client for this page (its ceiling of reads every five minutes then covers every count and save here).
 let client=null;
 const clientOf=()=>client||(client=root.ReserveAPI?.createClient?.()||null);
 async function count(id,carry=null){
  const known=seen.get(id);if(!known)return;
  const ctl=new AbortController(),signal=ctl.signal;
  const j=job={
   courseId:id,
   course:known.course,
   stage:'counting',
   ver:1,
   ctl,
   files:[],
   held:[],
   parts:[],
   failed:[],
   done:0,
   counted:0,
   inflight:0,
   total:0,
   savedBytes:0,
   archives:0,
   part:0,
   settled:false,
   current:'',
   message:'',
   waiting:false,
   carry,
   kept:carry||{ids:[],failed:[],archives:0,bytes:0},account:text(known.raw?.accountId),readable:true,canvasLink:ORIGIN()+'/courses/'+id+'/files',arrived:!!carry?.archives,seenAt:0};
  if(carry){j.archives=carry.archives;j.savedBytes=carry.bytes;}
  paint(true);
  try{
   const raw=known.raw,client=clientOf();if(!client)throw Error('Open Canvas and try again');j.client=client;
   const me=await client.profile({signal});if(text(me?.id)!==text(raw?.accountId))throw Object.assign(Error('Your Canvas account changed. Reload Canvas'),{code:'account'});
   let files=null,folders=null,readable=true;
   try{files=await client.list(`/api/v1/courses/${id}/files?per_page=100`,{signal});}
   catch(e){if(fatal(e))throw e;if(/^(?:401|403|404)$/.test(text(e?.code)))readable=false;else throw e;}
   j.readable=readable;if(!readable)j.canvasLink=ORIGIN()+'/courses/'+id+'/modules';
   // (the folders decide where a file goes and whether it may go at all: never a file without them. When the read fails,
   //  the folders Materials already holds are used; with none, the count stops with Try again)
   if(readable&&files.some(openFile)){
    try{folders=await client.list(`/api/v1/courses/${id}/folders?per_page=100`,{signal});}catch(e){if(fatal(e))throw e;folders=null;}
    if(!Array.isArray(folders)||!folders.length){
     const kept=Array.isArray(raw?.folders)&&raw.folders.length&&!(Array.isArray(raw?.errors)?raw.errors:[]).some(e=>e?.source==='folders')?raw.folders:null;
     if(!kept)throw Error('Canvas did not answer. Try again');folders=kept;
    }
   }
   // (the modules read fresh, so a "view this file" requirement added since Materials loaded is still held back)
   const modules=await freshModules(client,id,signal,raw?.modules);
   const p=plan({courseId:id,files,folders,modules,filesReadable:readable});
   // (the Files page closed: each module file is asked of Canvas, which refuses a hidden or locked one; a file still to be
   //  viewed is held back already)
   if(p.lookups.length){let scope=null,at=0;
    for(const l of p.lookups.slice(0,MAX_LOOKUPS)){
     if(signal.aborted)return;
     if(!scope||Date.now()-at>4000){const found=await client.profile({signal});scope=client.createReadScope?.(found,signal)||undefined;at=Date.now();}
     try{
      const f=await client.readFile(id,l.id,{user:{id:text(raw.accountId)},signal,authScope:scope,opened:true});
      if(openFile(f)&&!p.files.some(x=>x.id===text(f.id)))p.files.push(entry(f,l.folder,id));
     }
     catch(e){if(fatal(e))throw e;if(!e?.code)throw e;}
    }
   }
   if(job!==j||signal.aborted)return;
   // (every path is set over all the files, so a file keeps its place in the ZIP when a run goes on after Stop)
   j.files=arrange(p.files,topName(known.course));j.held=p.held;j.total=j.files.reduce((n,f)=>n+f.size,0);
   const skip=carry?new Set([...carry.ids,...carry.failed.map(x=>x.id)]):null;
   j.parts=split(skip?j.files.filter(f=>!skip.has(f.id)):j.files);
   if(carry){save(j);return;}
   j.stage=j.files.length?'ready':'empty';j.ver++;paint(true);
  }catch(e){if(signal.aborted||job!==j)return;fail(j,e);}
 }
 // The course's modules with every item (Canvas sends a long module's items on their own page). When they cannot be read
 // (or the teacher closed Modules), what Materials holds is used, so a "view this file" requirement it knows is still held
 // back; with nothing held, a closed list is empty and any other failure stops with Try again.
 async function freshModules(client,id,signal,cached){
  let rows;
  try{rows=await client.list(`/api/v1/courses/${id}/modules?include[]=items&include[]=content_details&per_page=100`,{signal});}
  catch(e){if(fatal(e))throw e;if(Array.isArray(cached))return cached;if(/^(?:401|403|404)$/.test(text(e?.code)))return [];throw Error('Canvas did not answer. Try again');}
  const out=[];
  for(const m of Array.isArray(rows)?rows:[]){
   const inline=Array.isArray(m?.items)?m.items:null,n=Number(m?.items_count);
   if(inline&&!(Number.isFinite(n)&&n>inline.length)){out.push(m);continue;}
   if(!/^\d+$/.test(text(m?.id))){out.push({...m,items:inline||[]});continue;}
   try{out.push({...m,items:await client.list(`/api/v1/courses/${id}/modules/${m.id}/items?include[]=content_details&per_page=100`,{signal})});}
   catch(e){if(fatal(e))throw e;if(Array.isArray(cached))return cached;throw Error('Canvas did not answer. Try again');}
  }
  return out;
 }
 async function pool(items,limit,fn){
  let next=0;
  const run=async()=>{while(next<items.length){const item=items[next++];await fn(item);}};
  await Promise.all(Array.from({length:Math.min(limit,items.length)},run));
 }
 // j.kept: what the saved ZIPs hold (their files, the files of theirs that failed, how many, their bytes). A run after Stop
 // or a failure starts from it: nothing in a saved ZIP is asked of Canvas again, and the next ZIP takes the next number.
 async function save(j){
  const k=j.kept,skip=new Set([...k.ids,...k.failed.map(x=>x.id)]),before=j.files.filter(f=>skip.has(f.id));
  j.stage='saving';
  j.ver++;
  j.done=before.length;
  j.counted=before.reduce((n,f)=>n+f.size,0);
  j.inflight=0;
  j.failed=k.failed.slice();
  j.archives=k.archives;
  j.savedBytes=k.bytes;
  j.settled=false;
  j.ctl=new AbortController();
  paint(true);
  const signal=j.ctl.signal,counts=new Map();
  try{
   for(let p=0;p<j.parts.length;p++){
    j.part=p;j.settled=false;const zip=Z().create(),dirs=new Set(),ids=[],bad=[];let bytes=0;
    await pool(j.parts[p].files,AT_ONCE,async f=>{
     if(signal.aborted||job!==j)return;
     j.current=f.name;paint();
     const got=await fetchOne(j,f,signal,counts);
     j.inflight-=counts.get(f.id)||0;counts.delete(f.id);
     if(signal.aborted||job!==j)return;
     const miss=()=>{const row={id:f.id,name:f.name,link:f.link};bad.push(row);j.failed.push(row);};
     if(got.ok){
      try{
       const at=f.path.split('/');
       for(let i=1;i<at.length;i++){const d=at.slice(0,i).join('/');if(!dirs.has(d.toLowerCase())){dirs.add(d.toLowerCase());zip.addDirectory(d,{date:f.date});}}
       zip.addFile(f.path,got.blob,{crc:got.crc,size:got.size,date:f.date});bytes+=got.size;ids.push(f.id);
      }catch(e){miss();}
     }else miss();
     j.counted+=f.size;j.done++;paint();
    });
    if(signal.aborted||job!==j)return;
    // (a part whose every file failed makes no ZIP: its files stay to be tried again, and the numbers stay in a row)
    if(!zip.files)continue;
    const blob=zip.toBlob(),name=archiveName(j.course,j.archives,zipsOf(j));
    const keep=()=>{k.ids.push(...ids);k.failed.push(...bad);k.archives++;k.bytes+=bytes;j.archives=k.archives;j.savedBytes=k.bytes;j.settled=true;};
    if(j.archives>0){
     // (a second download with no press would make the browser ask about several downloads: this one waits for one)
     j.stage='next';j.pending={blob,name,keep};j.ver++;paint(true);
     await new Promise(resolve=>{j.release=resolve;});
     if(signal.aborted||job!==j)return;
     j.stage='saving';j.ver++;paint(true);
    }else{deliver(blob,name,host());keep();}
   }
   if(job!==j)return;
   if(j.archives){j.stage='done';}else{j.stage='failed';j.message=j.files.length?'Canvas did not send the files':'No files to save';}
   j.current='';j.ver++;paint(true);
  }catch(e){if(signal.aborted||job!==j)return;fail(j,e);}
 }
 // The ZIP to the browser's own download (the same way Canvas Harness saves its other files: a link to the Blob, pressed).
 function deliver(blob,name,r){
  const doc=root.document,url=root.URL.createObjectURL(blob),a=doc.createElement('a');a.href=url;a.download=name;a.rel='noopener';a.hidden=true;
  (r?.querySelector?.('.rd')||r||doc.body).append(a);try{a.click();}finally{a.remove();const t=setTimeout(()=>root.URL.revokeObjectURL(url),120000);t?.unref?.();}
 }
 // One file's bytes: the same request as the PDF reader's (Canvas's own download address, this site's cookies, Canvas's
 // redirect to its file store followed). Busy answers wait and try again; a refusal skips the file; a sign-in stops all.
 // A read the browser itself refuses (no answer at all: Canvas's file store may not let this page read it) is tried once
 // more; before any file has come, it stops the whole run at once with one plain state, instead of failing file by file.
 async function fetchOne(j,f,signal,counts){
  const url=ORIGIN()+'/files/'+f.id+'/download';
  for(let attempt=0,net=0;;attempt++){
   if(signal.aborted)return {ok:false};
   try{j.client?.reserveRead?.();}catch(e){if(e?.code==='limit'){j.waiting=true;paint();await sleep(20000,signal);j.waiting=false;continue;}throw e;}
   let r;
   try{r=await root.fetch(url,{method:'GET',credentials:'same-origin',redirect:'follow',referrerPolicy:'no-referrer',cache:'no-store',signal});}
   catch{
    if(signal.aborted)return {ok:false};
    if(++net<2){await sleep(1500,signal);continue;}
    if(!j.arrived)throw Object.assign(Error('Canvas would not send the files'),{code:'blocked'});
    return {ok:false};
   }
   if(r.status===429||r.status===403&&await limited(r)){
    if(attempt<3){const s=Number(r.headers?.get?.('retry-after'));await sleep(Number.isFinite(s)&&s>0?Math.min(s*1000,10000):1500*(attempt+1),signal);continue;}
    return {ok:false};
   }
   // (Canvas also answers 401 to a signed-in student for one file they may not have: the account decides, asked at most
   //  every 30 seconds; signed out stops all, a refused file is skipped)
   if(r.status===401){if(await signedOut(j,signal))throw Object.assign(Error('Sign in to Canvas again'),{code:'auth'});return {ok:false};}
   if(!r.ok||r.type==='opaque'||r.type==='opaqueredirect')return {ok:false};
   let landed;try{landed=new URL(r.url||url);}catch{return {ok:false};}
   if(!/^https?:$/.test(landed.protocol))return {ok:false};
   if(landed.origin===ORIGIN()&&/^\/login(?:\/|$)/.test(landed.pathname))throw Object.assign(Error('Sign in to Canvas again'),{code:'auth'});
   if(landed.origin===ORIGIN()&&/^text\/html/i.test(text(r.headers?.get?.('content-type')))&&!/\.html?$/i.test(f.name))return {ok:false};
   return read(j,f,r,signal,counts);
  }
 }
 async function signedOut(j,signal){
  if(Date.now()-j.seenAt<30000)return false;
  let me;try{me=await j.client.profile({signal});}catch(e){return !signal.aborted&&e?.code==='auth';}
  if(text(me?.id)!==j.account)throw Object.assign(Error('Your Canvas account changed. Reload Canvas'),{code:'account'});
  j.seenAt=Date.now();return false;
 }
 async function limited(r){
  if(r.headers?.get?.('x-rate-limit-remaining')!=null&&Number(r.headers.get('x-rate-limit-remaining'))<=0)return true;
  try{return /rate limit exceeded/i.test(text(await r.clone().text()).slice(0,2000));}catch{return false;}
 }
 async function read(j,f,r,signal,counts){
  const reader=r.body?.getReader?.();let crc=0,got=0,held=0,chunks=[];const pieces=[];
  const count=n=>{const before=counts.get(f.id)||0,shown=Math.min(f.size,before+n);j.inflight+=shown-before;counts.set(f.id,shown);};
  if(!reader){
   try{
    const blob=await r.blob();
    if(blob.size>MAX_FILE)return {ok:false};
    const c=await Z().crcOfBlob(blob,{signal});
    count(blob.size);
    j.arrived=true;
    return {ok:true,blob,crc:c,size:blob.size};
   }catch{return {ok:false};}
  }
  try{
   while(true){
    const {done,value}=await reader.read();if(done)break;
    if(signal.aborted){try{await reader.cancel();}catch{}return {ok:false};}
    const bytes=own(value);if(!ArrayBuffer.isView(bytes))return {ok:false};
    crc=Z().crc32(bytes,crc);got+=bytes.byteLength;
    if(got>MAX_FILE){try{await reader.cancel();}catch{}return {ok:false};}
    chunks.push(bytes);held+=bytes.byteLength;count(bytes.byteLength);
    if(held>=FLUSH){pieces.push(new Blob(chunks));chunks=[];held=0;}
    paint();
   }
  }catch{return {ok:false};}
  if(chunks.length)pieces.push(new Blob(chunks));
  j.arrived=true;return {ok:true,blob:new Blob(pieces),crc,size:got};
 }
 // (tests and captures: a smaller ZIP size, to see a course cut into ZIPs without hundreds of megabytes)
 function configure({partBytes:value}={}){const before=partBytes;if(Number.isSafeInteger(value)&&value>=1024)partBytes=value;return {partBytes:before};}
 const api=Object.freeze({button,sheet,plan,arrange,split,size,cleanSegment,nameOf,openFile,folderIndex,reachable,archiveName,configure,PART_BYTES,MAX_FILE,
  // (for tests: the job's stage and a way to drive it without a page)
  get stage(){return job?.stage||'';},_count:count,_save:()=>job&&save(job),_reset:()=>{if(job)abort(job);job=null;client=null;seen.clear();partBytes=PART_BYTES;}});
 root.ReserveCourseZip=api;if(typeof module==='object'&&module.exports)module.exports=api;
})(globalThis);
