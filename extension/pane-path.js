/*! @preserve Canvas Harness original creator: Flzsh. Project: org.flzsh.canvas-harness. */
// Multitask (the desk): where a Canvas address may go in a pane, decided in one place. Pure, no page needed. Loaded before
// pane-gate.js (the worker's 'ch-pane' registration), before pane-worker.js (background.js) and before multitask-bus.js (the
// desk feature; a pane has it from the gate): the gate, the worker and the desk ask the same questions of the same code, so
// the three can never disagree about a quiz, a hand-in page or an address they cannot place (a security review
// finding).
//   classify(pathname, search?) -> {path, odd, block, quiz, full, tool, assignment, desk}
//     path        the address as Canvas reads it at its most generous: percent-escapes decoded once, a backslash taken as a
//                 slash, repeated slashes collapsed, dots at a segment's end and a file extension on the last segment
//                 ("2.html", "5.") taken off, each segment escaped again; '' when it cannot be read
//     odd         it takes one of those forms to read it ("//", an encoded slash or backslash, a backslash, a dot at a
//                 segment's end, a bad escape): never loaded live in a pane
//     block       'invalid' (cannot be read at all), 'auth' (signing in or out, acting as someone else), 'api', 'download'
//     quiz        a quiz, its page or one being taken (never in a pane); full: one being taken or an assessment
//     tool        an outside tool (external_tools, retrieve included): never live in a pane, shown as its still
//     assignment  '<course>/<assignment>' of a hand-in page, or ''
//   stopFor(pathname, live, search?) -> 'full' | 'handin' | 'odd' | '': where a pane must not stay. live: the one assignment
//     the pane was opened live on ('<course>/<assignment>', the frame's data-chd-live); any other hand-in page is stopped.
//     A quiz or a tool is 'full'; anything blocked (the search read too: become_user_id, download_frd) is 'odd'.
//   assignmentOf(path) . liveKey(value)
(function(root){
 'use strict';
 const FULL=/\/quizzes\/[^/]+\/(?:take|resume)(?:\/|$)|\/assessment_sessions(?:\/|$)/i;
 const QUIZ=/^\/courses\/\d+\/quizzes\/\d+(?:\/|$)/i;
 const ASSIGNMENT=/^\/courses\/(\d+)\/assignments\/(\d+)(?:\/|$)/i;
 const AUTH=/^\/(?:login|logout|saml2?|oauth2?|login_sessions|register|masquerade)(?:\/|$)|^\/users\/[^/]+\/masquerade(?:\/|$)|^\/courses\/[^/]+\/student_view(?:\/|$)/i;
 const API=/^\/(?:api|graphql)(?:\/|$)/i;
 const DOWNLOAD=/\/(?:download|download_zip)(?:\/|$)/i,DOWNLOAD_QUERY=Object.freeze(['download_frd','download','zip']);
 // an outside tool (LTI): a course's or an account's tool, its retrieve address
 const TOOL=/^(?:\/(?:courses|accounts|groups|users)\/[^/]+)?\/external_tools(?:\/|$)/i;
 const LIVE=/^\d{1,20}\/\d{1,20}$/,MAX=4096;
 const NONE=Object.freeze({path:'',odd:true,block:'invalid',quiz:false,full:false,tool:false,assignment:'',desk:false});

 // pathname -> {path, odd} or null (it cannot be read)
 function read(pathname){
  const raw=String(pathname??'');
  if(!raw.startsWith('/')||raw.length>MAX)return null;
  let dec;try{dec=decodeURIComponent(raw);}catch{return null;}
  const parts=dec.replace(/\\/g,'/').split('/').filter(Boolean);
  let odd=raw.includes('//')||raw.includes('\\')||/%(?:2f|5c)/i.test(raw);
  const segs=parts.map((seg,i)=>{
   let s=seg;
   if(/\.$/.test(s)){odd=true;s=s.replace(/\.+$/,'');}
   if(i===parts.length-1)s=s.replace(/^(.+?)\.[A-Za-z0-9]{1,8}$/,'$1');
   return s;
  }).filter(Boolean);
  let path='/'+segs.map(s=>encodeURIComponent(s).replace(/%(?:40|3A|2C|3B|3D|2B|24|21|27|28|29|2A|7E)/gi,c=>decodeURIComponent(c))).join('/');
  if(raw.endsWith('/')&&segs.length&&!odd)path+='/';
  return {path,odd};
 }
 function classify(pathname,search=''){
  const r=read(pathname);if(!r)return NONE;
  const raw=String(pathname),p=r.path,any=re=>re.test(raw)||re.test(p);
  // (the query's keys read here, not by URLSearchParams: a worker or page without it still sees become_user_id)
  const keys=String(search||'').replace(/^\?/,'').split('&').filter(Boolean).map(kv=>{
   const k=kv.split('=')[0].replace(/\+/g,' ');
   try{return decodeURIComponent(k).toLowerCase();}catch{return k.toLowerCase();}
  });
  const block=any(AUTH)||keys.includes('become_user_id')?'auth':any(API)?'api':any(DOWNLOAD)||keys.some(k=>DOWNLOAD_QUERY.includes(k))?'download':'';
  const full=any(FULL),m=ASSIGNMENT.exec(p);
  return {path:p,odd:r.odd,block,quiz:full||any(QUIZ),full,tool:any(TOOL),assignment:m?m[1]+'/'+m[2]:'',desk:raw==='/'&&keys.includes('split')};
 }
 const liveKey=value=>typeof value==='string'&&LIVE.test(value)?value:'';
 function assignmentOf(value){
  try{const u=new URL(String(value??''),'https://canvas.invalid/');return classify(u.pathname,u.search).assignment;}catch{return '';}
 }
 function stopFor(pathname,live='',search=''){
  const c=classify(pathname,search);
  // (signing in or out, acting as someone else, the API and downloads never stay in a pane either)
  if(c.block)return 'odd';
  if(c.quiz||c.tool)return 'full';
  if(c.assignment)return c.odd||c.assignment!==liveKey(live)?'handin':'';
  return c.odd?'odd':'';
 }
 const api=Object.freeze({FULL,QUIZ,ASSIGNMENT,AUTH,API,DOWNLOAD,DOWNLOAD_QUERY,TOOL,classify,stopFor,assignmentOf,liveKey});
 root.ReservePanePath=api;
 if(typeof module==='object'&&module.exports)module.exports=api;
})(globalThis);
