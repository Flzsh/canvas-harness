/*! @preserve Canvas Harness original creator: Flzsh. Project: org.flzsh.canvas-harness. */
// Multitask (the desk): a PDF as a kind of pane, a reader session (pdf-reader.html) in the pane's cell, speaking the
// reader protocol of pdf-host.js with desk:true in init. It never edits
// pdf-host.js or pdf-reader.js; the parts of pdf-host's own closure it needs (fileURL, fileMeta, resolveModule,
// remoteFileId, verifyAccount, moduleOpened, openAI) are re-made here, and the bytes come from
// ReservePdfHost.readVerifiedPdf (looked up when used: pdf-host.js loads after the desk's files).
//   resolve(info) -> Promise<{kind:'pdf', file, name, url, path[, remote, page]} | {kind:'page', url, title} | null>
//     info: a pdf-host matcher result ({fileId|moduleURL|remote, name, url, originalURL, metadata}) or a pane's message
//     body ({path, file, name, what}). At most one GET of file metadata (as fileMeta); a module item is one GET of the
//     item (as resolveModule); a remote PDF and a file already known to be a PDF make none.
//   open(container, info, {onClose, onTitle, onWide, onCanvas, onFocus}) -> {close(), focus(), destroy(), size(w, h),
//     setWide(on)}. onCanvas({why:'canvas'|'error', path, file, message}): the student asked for Canvas's own viewer,
//     or the reader could not show the file; the desk then shows the file's Canvas page. The desk never sets
//     pdf-host's reserve:pdf-viewer mode.
(function(root){
 'use strict';
 const APPEARANCE_KEY='reserve:appearance';
 // the AI panel's edge in the pane: the PDF view's own stitched strap (pdf-art.js ReservePdfArt.divider, the edge of
 // pdf-host's panel; the same drawing copied here, as desk-shell.js does; a test holds the copy equal to pdf-art.js),
 // laid as pdf-host.css lays .reserve-pdf-divider: 14px wide, 3px out past the panel's edge, nothing to press
 const STRAP='<svg viewBox="0 0 14 100" preserveAspectRatio="none" aria-hidden="true" focusable="false"><path fill="#B07A54" stroke="#141413" stroke-width="1.6" d="M3 0H11V100H3Z" vector-effect="non-scaling-stroke"/><path fill="none" stroke="#F1E2C2" stroke-width="1.4" stroke-dasharray="4 4" d="M7 2V98" vector-effect="non-scaling-stroke"/></svg>';
 const filePath=/^\/(?:(?:courses\/\d+|api\/v1(?:\/courses\/\d+)?)\/)?files\/(\d+)(?:\/(?:download|preview|file_preview))?\/?$/;
 const filesPath=/^\/(?:courses\/\d+\/)?files(?:\/folder(?:\/.*)?)?\/?$/;
 // pdf-host.js fileURL: a same-origin Canvas file address -> its id
 function fileURL(value,origin){
  if(!value||typeof value!=='string')return null;
  try{
   const url=new URL(value,origin);
   if(url.origin!==origin||url.username||url.password)return null;
   const id=url.pathname.match(filePath)?.[1]||(filesPath.test(url.pathname)&&/^\d+$/.test(url.searchParams.get('preview')||'')?url.searchParams.get('preview'):null);
   return id?{id,url}:null;
  }catch{return null;}
 }
 // pdf-host.js remoteFileId: the reader's id for a PDF on another https site
 async function remoteFileId(value,crypto=root.crypto){
  const url=new URL(value);
  if(url.protocol!=='https:'||url.username||url.password)throw Error('A secure PDF address is required.');
  url.hash='';
  if(!crypto?.subtle?.digest)throw Error('A secure PDF identity could not be created.');
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(url.href));
  return 'remote-'+Array.from(new Uint8Array(digest),byte=>byte.toString(16).padStart(2,'0')).join('');
 }
 const pathOf=(value,origin)=>{
   if(typeof value!=='string'||!value.trim())return '';
   try{const u=new URL(value,origin);return u.origin===origin?u.pathname+u.search+u.hash:'';}catch{return '';}
 };
 const courseOf=(...values)=>{for(const v of values){const m=String(v||'').match(/\/courses\/(\d+)\//);if(m)return m[1];}return '';};
 function withTimeout(env,ms,run){
  const ctl=new AbortController();let timer;
  const deadline=new Promise((_,reject)=>{timer=env.setTimeout?.(()=>{ctl.abort();reject(Error('Canvas did not answer in time.'));},ms);});
  return Promise.race([run(ctl.signal),deadline]).finally(()=>{env.clearTimeout?.(timer);ctl.abort();});
 }
 async function resolve(info,env=root){
  if(!info||typeof info!=='object')return null;
  const origin=env.location?.origin||'';if(!/^https:\/\//.test(origin))return null;
  const given=String(info.name||info.title||'').trim().slice(0,240);
  // a PDF on another site: the reader fetches it itself; no request here
  if(typeof info.remote==='string'&&info.remote){
   try{
    const file=await remoteFileId(info.remote,env.crypto||root.crypto),u=new URL(info.remote);u.hash='';
    let name=given;if(!name){try{name=decodeURIComponent(u.pathname.split('/').pop()||'');}catch{name='';}}
    return {
      kind:'pdf',
      file,
      name:(name||'Document.pdf').slice(0,240),
      url:u.href,
      path:pathOf(info.path,origin),
      remote:u.href,
      page:Number.isSafeInteger(info.page)&&info.page>=0?info.page:null
    };
   }catch{return null;}
  }
  let id=/^\d+$/.test(String(info.fileId??''))?String(info.fileId):/^\d+$/.test(String(info.file??''))?String(info.file):'';
  if(!id)for(const value of [info.path,info.url,info.originalURL]){const found=fileURL(typeof value==='string'?value:'',origin);if(found){id=found.id;break;}}
  // a module item that is a file: one GET of the item, as pdf-host's resolveModule, and the file it lands on
  if(!id&&typeof info.moduleURL==='string'){
   try{
    const m=new URL(info.moduleURL,origin);
    if(m.origin!==origin||!/^\/courses\/\d+\/modules\/items\/\d+\/?$/.test(m.pathname))return null;
    const landed=await withTimeout(env,20000,async signal=>{
     const response=await env.fetch(m.href,{method:'GET',credentials:'same-origin',redirect:'follow',signal});
     try{return response?.ok?fileURL(response.url,origin):null;}finally{try{void response?.body?.cancel?.()?.catch?.(()=>{});}catch{}}
    });
    if(!landed)return null;id=landed.id;
   }catch{return null;}
  }
  if(!id)return null;
  const given_path=pathOf(info.path,origin);
  const cid=courseOf(given_path,pathOf(info.originalURL,origin),pathOf(info.moduleURL,origin));
  const path=given_path&&!/\/download\/?$/.test(given_path.replace(/[?#].*$/,''))?given_path:cid?`/courses/${cid}/files/${id}`:`/files/${id}`;
  const url=origin+'/files/'+id+'/download';
  // known to be a PDF already: sent as one, a matcher that saw PDF evidence, or a metadata answer before
  const known=info.what==='pdf'||info.metadata===false||info.metadata===undefined&&(info.fileId!=null||typeof info.moduleURL==='string')&&!!given;
  if(known)return {kind:'pdf',file:id,name:given||`Canvas PDF ${id}.pdf`,url,path};
  // pdf-host's fileMeta: one GET of the file's metadata
  try{
   const meta=await withTimeout(env,15000,async signal=>{
    const response=await env.fetch(origin+'/api/v1/files/'+id,{method:'GET',credentials:'same-origin',redirect:'error',cache:'no-store',headers:{Accept:'application/json+canvas-string-ids'},signal});
    if(!response?.ok||!response.headers?.get?.('content-type')?.includes('json'))throw Error('Canvas did not identify this file.');
    const body=await response.json();
    if(!body||typeof body!=='object'||Array.isArray(body)||body.id!=null&&String(body.id)!==id)throw Error('Canvas returned a different file.');
    return body;
   });
   const name=String(meta.display_name||meta.filename||given||'').slice(0,240);
   const isPdf=/^application\/pdf(?:\s*;|$)/i.test(meta['content-type']||meta.content_type||'')||/\.pdf$/i.test(meta.display_name||'')||/\.pdf$/i.test(meta.filename||'');
   return isPdf?{kind:'pdf',file:id,name:name||`Canvas PDF ${id}.pdf`,url,path}:{kind:'page',url:path,title:name};
  }catch{
   // not identified: the file's own Canvas page shows it
   return {kind:'page',url:path,title:given};
  }
 }

 // ---------------------------------------------------------------- open: the reader in the cell
 const enabled=(env,id)=>!env.ReserveFeatures||env.ReserveFeatures.enabled?.(id)!==false;
 let closeSequence=0;
 function open(container,info,handlers={}){
  const env=root,doc=container?.ownerDocument;
  const h=handlers||{};
  const call=(name,...args)=>{try{return h[name]?.(...args);}catch{return undefined;}};
  let gone=false;
  const dead={close:()=>{gone=true;return Promise.resolve(true);},focus(){},destroy(){gone=true;},size(){},setWide(){}};
  if(!doc||!info)return dead;
  const origin=env.location?.origin||'';
  const remote=typeof info.remote==='string'&&info.remote?info.remote:null;
  const fileId=String(info.file??info.fileId??'');
  const path=String(info.path||'');
  const fail=message=>{call('onCanvas',{why:'error',message:String(message||'The PDF could not be opened.'),path,file:fileId});};
  // a pane that cannot open says so after open() has returned (the desk is still placing its handle), unless destroyed first
  const failSoon=message=>{Promise.resolve().then(()=>{if(!gone)fail(message);});return dead;};
  // pdf-host's own rule: the reader page is exposed to Instructure Canvas only
  let host='';try{host=new URL(origin).hostname;}catch{}
  if(!/(?:^|\.)instructure\.com$/i.test(host)||!(remote?/^remote-[a-f0-9]{64}$/.test(fileId):/^\d+$/.test(fileId)))return failSoon('The PDF reader is not available here.');
  const runtime=env.chrome?.runtime;
  let readerURL,extensionOrigin;
  try{
   readerURL=new URL(runtime.getURL('pdf-reader.html'));
   if(!/^(?:chrome|moz)-extension:$/.test(readerURL.protocol)||!readerURL.host)throw Error('bad');
   // (pdf-host.js mount's rule: the frame loads from the dynamic URL, use_dynamic_url, but its messages carry the
   //  extension's real origin; a Firefox add-on id is not 32 letters a-p, so there the address's own host)
   extensionOrigin=readerURL.protocol+'//'+(/^[a-p]{32}$/.test(String(runtime.id||''))?runtime.id:readerURL.host);
  }catch{return failSoon('The PDF reader is unavailable.');}
  const token=env.crypto?.randomUUID?.();
  if(typeof token!=='string'||token.length<16)return failSoon('A secure PDF session could not be created.');
  readerURL.searchParams.set('parentOrigin',origin);readerURL.searchParams.set('token',token);
  env.ReserveDeskKinds?.ensureCSS?.(container);
  const wrap=doc.createElement('div');wrap.className='dk dk-pdf';wrap.dataset.deskKind='pdf';
  const frame=doc.createElement('iframe');frame.referrerPolicy='no-referrer';frame.setAttribute('aria-label',String(info.name||'PDF'));
  wrap.appendChild(frame);
  container.appendChild(wrap);
  const coverHandle=env.ReserveDeskKinds?.render?.('cover',wrap,{})||null;
  const S={
    closed:false,
    ready:false,
    sent:false,
    bytes:null,
    appearance:{theme:'light'},
    appearanceLoaded:false,
    fetchInReader:!!remote,
    closeRequest:null,
    timers:[],
    abort:new AbortController(),
    ai:null,
    aiShell:null,
    aiGeneration:0,
    wide:false
  };
  const listeners=[];
  const watch=(target,name,fn,opts)=>{target.addEventListener(name,fn,opts);listeners.push(()=>target.removeEventListener(name,fn,opts));};
  const post=message=>{try{frame.contentWindow?.postMessage({...message,token},extensionOrigin);return true;}catch{return false;}};
  function destroy(){
   if(S.closed)return;S.closed=true;
   const request=S.closeRequest;S.closeRequest=null;if(request){env.clearTimeout?.(request.timer);request.resolve(true);}
   try{S.abort.abort();}catch{}
   for(const t of S.timers)env.clearTimeout?.(t);S.timers=[];
   for(const off of listeners.splice(0))try{off();}catch{}
   try{S.ai?.destroy?.();}catch{}S.ai=null;S.aiShell?.remove?.();
   coverHandle?.destroy?.();frame.remove();wrap.remove();
  }
  const fallback=error=>{if(S.closed)return;const message=String(error?.message||error||'The PDF could not be opened.');destroy();fail(message);};
  const sendIfReady=()=>{
   if(S.closed||!S.ready||!S.bytes&&!S.fetchInReader||!S.appearanceLoaded||S.sent)return;
   S.sent=true;const bytes=S.bytes;S.bytes=null;
   for(const t of S.timers)env.clearTimeout?.(t);S.timers=[];
   const aiEnabled=!remote&&enabled(env,'ai')&&!!env.CanvasHarnessAISource?.mount;
   try{
    frame.contentWindow.postMessage({type:'reserve-pdf-init',token,origin,fileId,name:String(info.name||''),url:remote||String(info.url||origin+'/files/'+fileId+'/download'),bytes,appearance:S.appearance,
     ...(info.accountId?{accountId:String(info.accountId)}:{}),...(remote?{remote,page:info.page,fetchInReader:true}:{}),aiEnabled,desk:true},
     extensionOrigin,
     bytes?[bytes]:[]);
    coverHandle?.destroy?.();
   }catch(error){fallback(error);}
  };
  // pdf-host's request-close / close-result: a reader that is saving answers when it is safe to go. No answer in 2 s: a
  // reader not ready (or gone) closes, a ready one stays (false), so a press always settles; a second press asks again,
  // and a yes that comes after the wait (S.late) closes the pane, as the reader's own Close does
  function settleClose(ok,late=false){
    const request=S.closeRequest;
    if(!request)return;
    S.closeRequest=null;
    env.clearTimeout?.(request.timer);
    if(late)S.late=request.requestId;
    if(ok)destroy();
    request.resolve(ok);
  }
  function sendClose(){
   const request=S.closeRequest;if(!request)return;
   if(!frame.isConnected||!frame.contentWindow){settleClose(true);return;}
   if(!S.ready||request.sent)return;
   request.sent=true;if(!post({type:'reserve-pdf-request-close',requestId:request.requestId}))settleClose(true);
  }
  function close(){
   if(S.closed)return Promise.resolve(true);
   let request=S.closeRequest;
   if(!request){
    let done;const promise=new Promise(r=>{done=r;});
    request=S.closeRequest={requestId:++closeSequence,promise,resolve:done};
    request.timer=env.setTimeout?.(()=>{const gone=!S.ready||!frame.isConnected||!frame.contentWindow;settleClose(gone,!gone);},2000);
   }
   request.sent=false;sendClose();return request.promise;
  }
  async function verifyAccount(){
   const response=await env.fetch(origin+
     '/api/v1/users/self/profile',{method:'GET',credentials:'same-origin',redirect:'error',cache:'no-store',headers:{Accept:'application/json+canvas-string-ids'},signal:S.abort.signal});
   if(!response.ok||!response.headers?.get?.('content-type')?.includes('json'))throw Error('Canvas sign-in could not be verified.');
   const accountId=String((await response.json()).id);
   if(!/^\d+$/.test(accountId))throw Error('Canvas returned an invalid account.');
   return accountId;
  }
  async function replyAccount(requestId){
   let result;try{result={accountId:await verifyAccount()};}catch(error){result={error:String(error?.message||error)};}
   if(S.closed)return;post({type:'reserve-pdf-account-result',requestId,...result});
  }
  function opened(){
   const name=String(info.name||'');
   if(name)call('onTitle',name);
   if(!remote){
    const note=env.ReserveDeskPicker?.notePdf;
    if(typeof note==='function')note({file:fileId,name,path});
   }
   // a module PDF opened here counts as opened, as in Canvas's viewer (pdf-host's moduleOpened)
   const item=/\/modules\/items\/(\d+)\/?$/.exec(String(info.moduleURL||''))?.[1]||/^\/courses\/\d+\/modules\/items\/(\d+)/.exec(path)?.[1];
   if(item)Promise.resolve().then(()=>env.ReserveModulesPage?.progress?.opened(item)).catch(()=>{});
  }
  // pdf-host's openAI, in the pane: the AI panel beside the reader inside this cell
  async function openAI(message){
   if(remote||!enabled(env,'ai')||S.closed)return;
   const generation=++S.aiGeneration;
   const text=typeof message.text==='string'?message.text.trim():'',page=message.page,endPage=message.endPage??message.page;
   if(!text||text.length>100000||!Number.isSafeInteger(page)||page<0||!Number.isSafeInteger(endPage)||endPage<page)return;
   if(!env.CanvasHarnessAISource?.mount)return;
   let accountId;try{accountId=await verifyAccount();}catch{return;}
   if(S.closed||generation!==S.aiGeneration||!enabled(env,'ai'))return;
   try{S.ai?.destroy?.();}catch{}S.aiShell?.remove?.();
   const shell=doc.createElement('section');shell.className='dk-pdf-ai';shell.setAttribute('role','dialog');shell.setAttribute('aria-label','Ask AI');
   shell.style.cssText='position:absolute;top:0;right:0;bottom:0;width:min(420px,60%);background:var(--mt-paper,#FFFDF6);box-shadow:-3px 0 0 rgba(43,42,39,.12);display:flex;flex-direction:column';
   const content=doc.createElement('div');content.style.cssText='flex:1;min-height:0;position:relative';shell.appendChild(content);
   const edge=doc.createElement('div');
   edge.className='dk-pdf-ai-edge';
   edge.setAttribute('aria-hidden','true');
   edge.style.cssText='position:absolute;left:-3px;top:0;bottom:0;z-index:1;width:14px;overflow:hidden;pointer-events:none';
   edge.innerHTML=STRAP;const strap=edge.firstElementChild;if(strap)strap.style.cssText='display:block;width:100%;height:100%';shell.appendChild(edge);wrap.appendChild(shell);
   frame.style.width='calc(100% - min(420px,60%))';
   let store={toolbox:{aiAutoSend:false}};
   const holder={get:()=>store,update:async mutate=>{mutate(store);return store;}};
   const dispose=()=>{
     try{S.ai?.destroy?.();}catch{}
     S.ai=null;
     shell.remove();
     if(S.aiShell===shell){S.aiShell=null;S.aiGeneration++;frame.style.width='';}
     frame.focus?.();
   };
   try{
    S.ai=env.CanvasHarnessAISource.mount({
      container:content,
      store:holder,
      pdfHandoff:{origin,accountId,fileId,name:String(info.name||''),text,page,endPage,appearance:S.appearance,
     ...(message.intent==='practice'||message.intent==='reading'?{intent:message.intent}:{})},onClose:dispose});
    if(!S.ai)throw Error('no panel');
    S.aiShell=shell;content.querySelector('iframe')?.focus?.();
   }catch{dispose();}
  }
  watch(env,'message',event=>{
   if(S.closed||event.source!==frame.contentWindow||event.origin!==extensionOrigin)return;
   const data=event.data;if(!data||data.token!==token||typeof data.type!=='string')return;
   // (the reader is in now, so it is told whether it fills the desk; told before, the browser dropped it)
   if(data.type==='reserve-pdf-ready'){S.ready=true;post({type:'reserve-pdf-fullscreen-state',on:S.wide});sendIfReady();sendClose();}
   else if(data.type==='reserve-pdf-opened')opened();
   else if(data.type==='reserve-pdf-close'){destroy();call('onClose');}
   else if(data.type==='reserve-pdf-close-result'){const request=S.closeRequest;
    // (a yes after the wait: the reader took itself down, so a press waiting now settles with it, or the pane goes alone)
    if(data.ok===true&&S.late!=null&&data.requestId===S.late){S.late=null;if(request)settleClose(true);else{destroy();call('onClose');}return;}
    if(!request||data.requestId!==request.requestId||typeof data.ok!=='boolean')return;settleClose(data.ok);}
   else if(data.type==='reserve-pdf-account'&&Number.isSafeInteger(data.requestId)&&data.requestId>=0)void replyAccount(data.requestId);
   else if(data.type==='reserve-pdf-error')fallback(Error(String(data.message||'The PDF reader could not display the file.')));
   else if(data.type==='reserve-pdf-ai')void openAI(data);
   else if(data.type==='reserve-pdf-fullscreen')call('onWide');
   else if(data.type==='reserve-pdf-canvas')call('onCanvas',{why:'canvas',path,file:fileId});
  });
  // the reader took the focus: the frame became the active element of its root after the window lost it
  watch(env,'blur',()=>{env.setTimeout?.(()=>{if(S.closed)return;const r=frame.getRootNode?.();if(r?.activeElement===frame||doc.activeElement===frame)call('onFocus');},0);});
  watch(wrap,'pointerdown',()=>call('onFocus'));
  watch(frame,'error',()=>fallback(Error('The reader could not load.')));
  watch(env,'pagehide',()=>destroy(),{once:true});
  frame.src=readerURL.href;
  S.timers.push(env.setTimeout?.(()=>{if(!S.sent)fallback(Error('The PDF reader did not establish a secure connection.'));},20000));
  S.timers.push(env.setTimeout?.(()=>{if(!S.sent)S.abort.abort();},25000));
  Promise.resolve((async()=>{try{return (await env.chrome?.storage?.local?.get?.(APPEARANCE_KEY))?.[APPEARANCE_KEY];}catch{return undefined;}})())
   .then(value=>{if(S.closed)return;S.appearance=value&&typeof value==='object'?value:{theme:'light'};S.appearanceLoaded=true;sendIfReady();});
  if(remote)sendIfReady();
  else{
   const read=env.ReservePdfHost?.readVerifiedPdf;
   if(typeof read!=='function')env.setTimeout?.(()=>fallback(Error('The PDF reader is off.')),0);
   else Promise.resolve(read({origin,fileId,fetchImpl:env.fetch?.bind(env),signal:S.abort.signal}))
    .then(bytes=>{if(!S.closed){S.bytes=bytes;sendIfReady();}}).catch(error=>fallback(error));
  }
  return {
   close,destroy,
   focus(){try{frame.focus();}catch{}},
   size(w,h){if(S.closed)return;wrap.style.width=Number.isFinite(w)&&w>0?Math.round(w)+'px':'';wrap.style.height=Number.isFinite(h)&&h>0?Math.round(h)+'px':'';},
   // (kept, and sent only to a reader that is in: before that the frame still holds its first, empty document,
   //  of the page's origin, and the browser drops the message, so a reader that filled the desk said it did not)
   setWide(on){S.wide=on===true;if(S.ready)post({type:'reserve-pdf-fullscreen-state',on:S.wide});},
   get ready(){return S.ready;},get sent(){return S.sent;}
  };
 }
 const api={resolve,open,_fileURL:fileURL,_remoteFileId:remoteFileId};
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.ReserveDeskPdf=api;
})(globalThis);
