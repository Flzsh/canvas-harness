/*! @preserve Canvas Harness original creator: Flzsh. Project: org.flzsh.canvas-harness. */
// Course search, the pure part (no page, no Canvas, no storage): words, accents, partial words, ranking, the matching
// line and the size cap. course-search.js gathers the course's text and draws the results in Quick open (Ctrl K).
//
// A document is {k key, t kind, n title, u url, x text (lines split by "\n"), m where (module or folder), at, a, c course}.
// Matching: every word of the query must start a word of the title, the text or the place (so "lab" finds
// "Laboratory"; accents, case and apostrophes do not count); a word in a script written without spaces (Chinese,
// Japanese, Korean, Thai) may stand anywhere inside a word.
(function(root){
 'use strict';
 const LIMITS=Object.freeze({docChars:12000,courseBytes:700000,totalBytes:3000000,courses:8,docs:600,lineWidth:150,minDocChars:400});
 const KINDS=['assignment','quiz','discussion','announcement','page','syllabus','file'];
 // A little order among equals: work and pages before files.
 const KIND_WEIGHT={assignment:6,quiz:4,discussion:4,announcement:4,page:6,syllabus:4,file:2};
 const SPECIAL={'ß':'ss','ẞ':'ss','æ':'ae','Æ':'ae','œ':'oe','Œ':'oe','ø':'o','Ø':'o','đ':'d','Đ':'d','ł':'l','Ł':'l','ı':'i','þ':'th','Þ':'th','ð':'d','Ð':'d','ħ':'h','ŧ':'t'};
 const WORD=/[\p{L}\p{N}]/u,NOT_WORD=/[^\p{L}\p{N}]+/u,MARKS=/\p{M}+/gu,APOS=/(\p{L})['’ʼ](?=\p{L})/gu;
 // Scripts without spaces between words: their query words match inside a word, not only at its start.
 const DENSE=/[\u0E00-\u0E7F\u3040-\u30FF\u3400-\u4DBF\u4E00-\u9FFF\uAC00-\uD7AF\uF900-\uFAFF]/u;
 function foldChar(c){if(SPECIAL[c])return SPECIAL[c];return c.toLowerCase().normalize('NFKD').replace(MARKS,'').replace(/[ßæœøđłıþðħŧ]/g,x=>SPECIAL[x]);}
 // Lower case, no accents, compatibility forms folded (ﬁ, full-width letters), "don't" read as "dont".
 function fold(value){
  const s=String(value==null?'':value);
  let out=s.toLowerCase().normalize('NFKD').replace(MARKS,'');
  if(/[ßæœøđłıþðħŧ]/.test(out))out=out.replace(/[ßæœøđłıþðħŧ]/g,x=>SPECIAL[x]);
  return out.replace(APOS,'$1');
 }
 // The same fold, keeping where each folded letter came from (for marking the words in the original line).
 function foldMap(value){
  const s=String(value==null?'':value),chars=[...s],out=[],map=[];let at=0;
  for(let i=0;i<chars.length;i++){
   const c=chars[i],next=chars[i+1];
   if(/['’ʼ]/.test(c)&&i>0&&WORD.test(chars[i-1])&&/\p{L}/u.test(chars[i-1])&&next&&/\p{L}/u.test(next)){at+=c.length;continue;}
   const f=foldChar(c);for(const x of f){out.push(x);map.push(at);}
   at+=c.length;
  }
  map.push(at);
  return {text:out.join(''),map};
 }
 function words(value){return fold(value).split(NOT_WORD).filter(Boolean);}
 // The words of a query, at most eight: one-letter words drop out when longer ones are there ("don't" -> "dont").
 function queryWords(query){
  const all=[...new Set(words(String(query==null?'':query).slice(0,240)))];
  const long=all.filter(w=>w.length>1||/\d/.test(w)||DENSE.test(w));
  return (long.length?long:all.filter(w=>DENSE.test(w))).slice(0,8);
 }
 // ---- HTML to plain lines (no DOM: the worker and the tests have none)
 const ENTITIES={
   amp:'&',
   lt:'<',
   gt:'>',
   quot:'"',
   apos:"'",
   nbsp:' ',
   ensp:' ',
   emsp:' ',
   thinsp:' ',
   ndash:'–',
   mdash:'—',
   hellip:'…',
   lsquo:'‘',
   rsquo:'’',
   ldquo:'“',
   rdquo:'”',
   sbquo:'‚',
   bdquo:'„',
   laquo:'«',
   raquo:'»',
   copy:'©',
   reg:'®',
   trade:'™',
   deg:'°',
   middot:'·',
   bull:'•',
   times:'×',
   divide:'÷',
   minus:'−',
   plusmn:'±',
   frac12:'½',
   frac14:'¼',
   frac34:'¾',
   sup2:'²',
   sup3:'³',
   micro:'µ',
   para:'¶',
   sect:'§',
   cent:'¢',
   pound:'£',
   euro:'€',
   yen:'¥',
   le:'≤',
   ge:'≥',
   ne:'≠',
   asymp:'≈',
   rarr:'→',
   larr:'←',
   harr:'↔',
   alpha:'α',
   beta:'β',
   gamma:'γ',
   delta:'δ',
   pi:'π',
   sigma:'σ',
   theta:'θ',
   lambda:'λ',
   mu:'μ',
   omega:'ω',
   Delta:'Δ',
   Omega:'Ω',
   aacute:'á',
   eacute:'é',
   iacute:'í',
   oacute:'ó',
   uacute:'ú',
   agrave:'à',
   egrave:'è',
   ntilde:'ñ',
   ccedil:'ç',
   uuml:'ü',
   ouml:'ö',
   auml:'ä',
   szlig:'ß',
   shy:''
 };
 function decode(text){
  return text.replace(/&(#x[0-9a-f]{1,6}|#\d{1,7}|[a-z][a-z0-9]{1,8});/gi,(all,name)=>{
   if(name[0]==='#'){
     const code=name[1]==='x'||name[1]==='X'?parseInt(name.slice(2),16):parseInt(name.slice(1),10);
     return Number.isFinite(code)&&code>0&&code<=0x10FFFF&&!(code>=0xD800&&code<=0xDFFF)?String.fromCodePoint(code):'';
   }
   return Object.hasOwn(ENTITIES,name)?ENTITIES[name]:Object.hasOwn(ENTITIES,name.toLowerCase())?ENTITIES[name.toLowerCase()]:all;
  });
 }
 const BLOCK=/^(?:p|div|br|li|ul|ol|h[1-6]|tr|table|thead|tbody|section|article|header|footer|aside|blockquote|pre|hr|dt|dd|dl|figcaption|figure|caption|nav|main|summary|details|address|center)$/i;
 function htmlToText(html,{max=LIMITS.docChars}={}){
  let s=String(html==null?'':html);
  if(!s)return '';
  s=s.replace(/<!--[\s\S]*?-->/g,' ').replace(/<(script|style|template|noscript|svg|math|iframe|object|head|title)\b[\s\S]*?<\/\1\s*>/gi,' ').replace(/<(script|style|template|noscript|svg|math|iframe|object)\b[^>]*\/?>/gi,' ');
  s=s.replace(/<\/?([a-z][a-z0-9]*)\b[^>]*>/gi,(all,tag)=>BLOCK.test(tag)?'\n':/^(?:td|th)$/i.test(tag)?' ':'');
  s=decode(s.replace(/<[^>]*>/g,''));
  const lines=[];let size=0;
  for(const raw of s.split(/\r?\n|\u2028|\u2029/)){
   const line=raw.replace(/[\s\u00a0\u200b]+/g,' ').trim();if(!line)continue;
   if(size+line.length>max){const room=max-size;if(room>40)lines.push(line.slice(0,room).replace(/\s\S*$/,'')+'…');break;}
   lines.push(line);size+=line.length+1;
  }
  return lines.join('\n');
 }
 // ---- documents
 const text=(value,max)=>String(value==null?'':value).replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g,'').slice(0,max);
 function makeDoc({key,kind,title,url,html,body,where,at,assignmentId,courseId}={}){
  if(!KINDS.includes(kind))return null;
  const k=text(key,200),n=text(title,300).replace(/\s+/g,' ').trim();
  if(!k||!n)return null;
  const x=html!=null&&html!==''?htmlToText(html):text(body,LIMITS.docChars).split(/\r?\n/).map(l=>l.replace(/\s+/g,' ').trim()).filter(Boolean).join('\n');
  const doc={k,t:kind,n,u:text(url,600),x};
  const m=text(where,200).replace(/\s+/g,' ').trim();if(m)doc.m=m;
  const stamp=Date.parse(at||'');if(Number.isFinite(stamp))doc.at=new Date(stamp).toISOString();
  if(assignmentId!=null&&String(assignmentId))doc.a=String(assignmentId).slice(0,40);
  if(courseId!=null&&/^\d+$/.test(String(courseId)))doc.c=String(courseId);
  return doc;
 }
 // Folded copies are kept beside each document for as long as it lives (never stored).
 const PREPARED=new WeakMap();
 function prepare(doc){
  let p=PREPARED.get(doc);if(p)return p;
  const title=fold(doc.n),body=fold(doc.x||''),where=fold(doc.m||'');
  const tokens=[...new Set([...title.split(NOT_WORD),...body.split(NOT_WORD),...where.split(NOT_WORD)].filter(Boolean))].sort();
  p={title,titleWords:title.split(NOT_WORD).filter(Boolean),body,where,tokens,spaced:null};
  PREPARED.set(doc,p);return p;
 }
 // tokens is sorted: the first token at or after the word, then any that start with it.
 function lowerBound(list,value){let lo=0,hi=list.length;while(lo<hi){const mid=(lo+hi)>>1;if(list[mid]<value)lo=mid+1;else hi=mid;}return lo;}
 function hasPrefix(tokens,word){const i=lowerBound(tokens,word);return i<tokens.length&&tokens[i].startsWith(word);}
 function hasExact(tokens,word){const i=lowerBound(tokens,word);return i<tokens.length&&tokens[i]===word;}
 function matchesWord(p,word){return DENSE.test(word)?p.title.includes(word)||p.body.includes(word)||p.where.includes(word):hasPrefix(p.tokens,word);}
 // Where a word starts a word of a folded line (or anywhere, for a word in a script without spaces).
 function starts(line,word){
  const out=[];if(!word)return out;let i=line.indexOf(word);
  while(i>=0){if(DENSE.test(word)||i===0||!WORD.test(line[i-1]))out.push(i);i=line.indexOf(word,i+Math.max(1,word.length));}
  return out;
 }
 const spaced=value=>' '+value.split(NOT_WORD).filter(Boolean).join(' ')+' ';
 // The best line of the text for these words: the whole phrase first, then the most different words, then the earliest.
 function bestLine(p,list,phrase){
  const lines=p.body.split('\n');let best=-1,bestScore=-1;
  for(let i=0;i<lines.length;i++){
   const line=lines[i];if(!line)continue;let count=0;for(const w of list)if(starts(line,w).length)count++;
   if(!count)continue;
   const score=(list.length>1&&phrase&&spaced(line).includes(' '+phrase+' ')?100:0)+count*10-Math.min(9,i/40);
   if(score>bestScore){bestScore=score;best=i;}
  }
  return best;
 }
 // A row shows one line of 30 to 55 letters (less beside "Open in Canvas"): the first marked word starts within the
 // first 20 of them, so it is seen at every width.
 const LEAD=14;
 // Just past the letter at i (and any accents written after it as their own marks).
 const past=(src,i)=>{let at=i+(src.codePointAt(i)>0xFFFF?2:1);while(at<src.length&&/\p{M}/u.test(src[at]))at++;return at;};
 // The matching line, cut to a width around its first marked word, with the marked words as [start,end] pairs.
 function snippet(line,list,{width=LIMITS.lineWidth}={}){
  const src=String(line==null?'':line),{text:folded,map}=foldMap(src);let marks=[];
  for(const w of list)for(const i of starts(folded,w))marks.push([map[i],past(src,map[i+w.length-1])]);
  marks.sort((a,b)=>a[0]-b[0]||b[1]-a[1]);
  const merged=[];for(const m of marks){const last=merged.at(-1);if(last&&m[0]<=last[1])last[1]=Math.max(last[1],m[1]);else merged.push([...m]);}
  marks=merged;
  const first=marks[0]?.[0]??0;
  if(src.length<=width&&first<=LEAD+6)return {line:src,marks};
  let start=first>LEAD+6?first-LEAD:0;
  if(start>0){const space=src.indexOf(' ',start);if(space>=0&&space<first&&space-start<12)start=space+1;}
  let end=Math.min(src.length,start+width);if(end<src.length){const space=src.lastIndexOf(' ',end);if(space>start+width/2)end=space;}
  const lead=start>0?'…':'',tail=end<src.length?'…':'',shift=lead.length-start;
  return {line:lead+src.slice(start,end)+tail,marks:marks.filter(m=>m[0]>=start&&m[1]<=end).map(m=>[m[0]+shift,m[1]+shift])};
 }
 // ---- ranking
 // Each document that holds every word gets a score: the title counts most (all of it, its start, each word, a whole
 // word over a part of one), then the phrase or all the words on one line of the text, whole words, how often, the kind,
 // the course the student is in, and a page changed in the last two weeks.
 function score(doc,p,list,phrase,{courseId,now}){
  let s=0;const q=list.join(' ');
  if(p.titleWords.join(' ')===q)s+=300;else if((' '+p.titleWords.join(' ')).startsWith(' '+q))s+=150;else if(list.length>1&&spaced(p.title).includes(' '+phrase+' '))s+=100;
  for(const w of list){const inTitle=DENSE.test(w)?p.title.includes(w):p.titleWords.some(t=>t.startsWith(w));if(inTitle){s+=60;if(p.titleWords.includes(w))s+=20;}}
  let hits=0;for(const w of list){const n=starts(p.body,w).length;hits+=n;if(n&&!DENSE.test(w)&&hasExact(p.tokens,w))s+=10;}
  if(list.length>1&&phrase&&(p.spaced??=spaced(p.body)).includes(' '+phrase+' '))s+=80;
  if(list.length>1&&p.body&&p.body.split('\n').some(line=>list.every(w=>starts(line,w).length)))s+=40;
  s+=Math.min(20,Math.round(4*Math.log2(1+hits)));
  s+=KIND_WEIGHT[doc.t]||0;
  if(courseId&&courseId!=='all'&&doc.c===String(courseId))s+=25;
  const at=Date.parse(doc.at||'');if(Number.isFinite(at)&&now-at<14*864e5&&now>=at)s+=5;
  return s;
 }
 // docs: documents (each with its course in c). Returns the best first: {doc, score, line, marks}; line is the matching
 // line (or, for a match in the title or place only, the text's first line or the place).
 function search(docs,query,{limit=40,courseId='all',now=Date.now()}={}){
  const list=queryWords(query);if(!list.length||fold(query).replace(/[^\p{L}\p{N}]+/gu,'').length<2&&!list.some(w=>DENSE.test(w)))return [];
  const phrase=list.join(' '),found=[];
  for(const doc of Array.isArray(docs)?docs:[]){
   if(!doc||typeof doc!=='object'||!doc.n)continue;const p=prepare(doc);
   if(!list.every(w=>matchesWord(p,w)))continue;
   found.push({doc,p,score:score(doc,p,list,phrase,{courseId,now})});
  }
  found.sort((a,b)=>b.score-a.score||String(a.doc.n).localeCompare(String(b.doc.n))||String(a.doc.k).localeCompare(String(b.doc.k)));
  return found.slice(0,Math.max(1,Math.min(200,limit))).map(({doc,p,score})=>{
   const lines=String(doc.x||'').split('\n'),at=bestLine(p,list,phrase);
   const source=at>=0?lines[at]:list.some(w=>starts(p.where,w).length)?doc.m:lines.find(Boolean)||doc.m||'';
   return {doc,score,...snippet(source||'',list),titleMarks:snippet(doc.n,list,{width:400}).marks};
  });
 }
 // ---- sizes and the cap
 const encoder=typeof TextEncoder==='function'?new TextEncoder():null;
 function bytes(value){const s=typeof value==='string'?value:JSON.stringify(value)??'';return encoder?encoder.encode(s).length:Buffer.byteLength(s);}
 // A course's documents made to fit its share: the longest texts are shortened first (at a line, never below a few
 // hundred letters), then, if that is not enough, files and the oldest documents go. Titles stay whole.
 const DROP_ORDER={file:0,quiz:1,discussion:2,announcement:3,syllabus:4,page:5,assignment:6};
 function fitCourse(docs,maxBytes=LIMITS.courseBytes){
  let list=(Array.isArray(docs)?docs:[]).filter(Boolean).slice(0,LIMITS.docs).map(d=>({...d}));
  let size=bytes(list);
  while(size>maxBytes){
   let longest=null;for(const d of list)if((d.x||'').length>LIMITS.minDocChars&&(!longest||d.x.length>longest.x.length))longest=d;
   if(!longest)break;
   const keep=Math.max(LIMITS.minDocChars,Math.floor(longest.x.length/2)),cut=longest.x.lastIndexOf('\n',keep);
   const before=bytes(JSON.stringify(longest.x));longest.x=longest.x.slice(0,cut>LIMITS.minDocChars/2?cut:keep);size-=before-bytes(JSON.stringify(longest.x));
  }
  if(size>maxBytes){
   const order=list.map((d,i)=>({d,i})).sort((a,b)=>(DROP_ORDER[a.d.t]??0)-(DROP_ORDER[b.d.t]??0)||(Date.parse(a.d.at||'')||0)-(Date.parse(b.d.at||'')||0)||b.i-a.i);
   const gone=new Set();for(const {d} of order){if(size<=maxBytes)break;gone.add(d);size-=bytes(d)+1;}
   list=list.filter(d=>!gone.has(d));
  }
  return list;
 }
 // Which saved courses to forget: past the course count or the total size, the least recently used go first; the course
 // in `keep` (the one open now) stays. entries: [{courseId, bytes, usedAt}].
 function evict(entries,{maxBytes=LIMITS.totalBytes,maxCourses=LIMITS.courses,keep=null}={}){
  const list=(Array.isArray(entries)?entries:[]).filter(e=>e&&/^\d+$/.test(String(e.courseId)));
  list.sort((a,b)=>(String(b.courseId)===String(keep))-(String(a.courseId)===String(keep))||(Number(b.usedAt)||0)-(Number(a.usedAt)||0));
  const out=[];let total=0,count=0;
  for(const e of list){
    const size=Math.max(0,Number(e.bytes)||0);
    if(String(e.courseId)!==String(keep)&&(count>=maxCourses||total+size>maxBytes)){out.push(String(e.courseId));continue;}
    total+=size;
    count++;
  }
  return out;
 }
 const api={LIMITS,KINDS,fold,foldMap,words,queryWords,htmlToText,decode,makeDoc,prepare,search,snippet,bytes,fitCourse,evict};
 root.ReserveCourseSearchIndex=api;
 if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(globalThis);
