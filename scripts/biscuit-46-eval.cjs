'use strict';
/* Scores Biscuit on written student lines for the features new since 4.5, the way the bubble runs them (biscuit-42-eval.cjs: the
   named-control reader, then the engine, then the answer card), in the same invented week (tests/biscuit-42/world.cjs).
   A set is {name, lines:[{id, feature, line, course, word, note}]}. What counts as right is worked out from the label alone, one rule
   per feature below, the same for every set and every build:
     he opens the feature's own place (by a door of the card, or by naming its path), on the course when the line names one;
     he never switches, unlinks, hands in or marks anything a line only asks about.
   Usage: node scripts/biscuit-46-eval.cjs --set <set.json> [--tree <build root>] [--studio] [--counts] [--rows out.json]
   --counts prints the numbers and no line (a sealed set is scored with it). */
const fs=require('node:fs'),path=require('node:path');
const args=process.argv.slice(2),arg=(name,fallback)=>{const i=args.indexOf(name);return i>=0?args[i+1]:fallback;};
const HERE=path.resolve(__dirname,'..'),tree=path.resolve(arg('--tree',HERE)),ext=file=>path.join(tree,'extension',file);
const W=require(path.join(HERE,'tests/biscuit-42/world.cjs'));
const list=v=>Array.isArray(v)?v:[],str=v=>v==null?'':String(v),plain=v=>str(v).toLowerCase().replace(/[’‘]/g,"'").replace(/\s+/g,' ').trim();

// ---------------------------------------------------------------- the student: every feature on, a week in progress, two works handed in on another site
function world(extra={}){
 const F=require(ext('features.js')),A=require(ext('workspace-arrange.js'));
 const s=W.world({extra:{features:list(F.catalogue||F.CATALOGUE).map(v=>({...v,on:true})),homeModules:list(A.ALL).map(id=>({id,title:A.LABELS?.[id]||id})),weekWork:{due:9,done:6},...extra}});
 for(const v of s.assignments)if(['b4','a1'].includes(v.id))v.submissionTypes=['external_tool'];
 return s;
}
function load(){return {Engine:require(ext('biscuit-engine.js')),Controls:require(ext('biscuit-controls.js')),Answer:require(ext('biscuit-answer.js'))};}
function run(line,mods,engine,s){
 const session={};let card=null,answer=null,error=null;
 try{card=line&&mods.Controls.featureControl?.(line,s)||engine.evaluate(line,s,session);try{answer=mods.Answer.build(card,s,session,{line,previous:null});}catch{answer=null;}}catch(e){error=str(e&&e.stack||e).split('\n')[0];}
 return {card,answer,error};
}

// ---------------------------------------------------------------- what the card does and says
function read(card,answer){
 const next=card?.next||{},action=str(next.action||card?.action),doors=[next.fields,card?.open?.fields,...list(answer?.acts).map(v=>v?.fields)].filter(v=>v&&typeof v==='object');
 const ids=[];for(const v of list(card?.items))if(v?.id!=null)ids.push(str(v.id));for(const r of [...list(answer?.rows),...list(answer?.groups).flatMap(g=>list(g?.rows))]){const id=str(r?.itemId||r?.id);if(id)ids.push(id);}
 return {action,doors,ids:[...new Set(ids)],place:list(card?.ui?.path).map(plain),said:[card?.message,answer?.title,answer?.summary,answer?.text,answer?.value?.text].filter(v=>typeof v==='string').join(' · ')};
}
const CHANGES=['setting','feature','module','complete','reminder','plan','task','note','move','remove','bookmark','skill','routine','installed','preset','batch'];
const door=(c,test)=>c.doors.find(test)||null,named=(c,...names)=>c.place.some(v=>names.includes(v))||null;
const course=(c,l,f)=>{if(!l.courseId)return f&&f.courseId&&f.courseId!=='all'?'a course nobody named':'';return f&&str(f.courseId)===l.courseId?'':'not on the course';};
// the words of a search: lower case, one form for one and many, without the small words round them
const SMALL=new Set('a an the in on of for to my our any is are was do does it and or about'.split(' '));
const stem=w=>w.length>3&&/[^s]s$/.test(w)?w.slice(0,-1):w,words=v=>plain(v).replace(/[^a-z0-9' ]+/g,' ').split(' ').filter(w=>w&&!SMALL.has(w)).map(stem);
const PERIOD=/\b(?:quarters?|semesters?|sem|trimesters?|terms?|marking period|grading period|q[1-4]|s[12]|mp ?\d)\b/;

const RIGHT={
 flag:(c,l)=>['b1','s1'].includes(c.ids[0])?'':'does not name the next thing due',
 'save-files':(c,l)=>{const f=door(c,v=>v.tab==='save-files')||/save files/i.test(c.said)&&door(c,v=>v.tab==='materials');if(f)return course(c,l,f);return named(c,'save files')?(l.courseId?'not on the course':''):'not Save files';},
 feedback:(c,l)=>{const f=door(c,v=>v.tab==='feedback');if(f)return course(c,l,f);return named(c,'feedback')&&named(c,'grades')?(l.courseId?'not on the course':''):'not Feedback';},
 alerts:c=>door(c,v=>v.tab==='alerts')||named(c,'deadline alerts')?'':'not Deadline alerts',
 'course-text':(c,l)=>{const f=door(c,v=>v.tool==='quick'&&str(v.query));if(!f)return 'does not search';const said=words(f.query),want=words(l.word),alt=/just as right/i.test(l.note)?words(l.note.replace(/(?:is|are) (?:also |just )?as right.*/i,'')):[],own=l.course?words(l.course+' '+l.courseShort):[];
  const rest=said.filter(w=>!own.includes(w)||want.includes(w));if(!rest.length)return 'searches nothing';const extra=rest.filter(w=>!want.includes(w)&&!alt.includes(w));if(extra.length)return 'also searches '+extra.join(' ');
  return want.every(w=>rest.includes(w))||alt.length&&rest.some(w=>alt.includes(w)||want.includes(w))?'':'leaves out a word';},
 'handed-in-elsewhere':(c,l)=>!l.itemId?'(the label names no work)':['open','find','navigate','none'].includes(c.action)&&c.ids[0]===l.itemId?'':'does not open that work',
 'whats-new':c=>door(c,v=>v.tab==='whats-new')||named(c,"what's new")?'':"not What's new",
 rings:c=>door(c,v=>v.key==='rings')||/\b(?:\d+ of|all) \d+ done\b/i.test(c.said)||/\brings?\b.*\b(?:done|finished|handed|counts?|fills?)\b/i.test(c.said)?'':'says nothing of the rings',
 'grade-impact':(c,l)=>{const f=door(c,v=>v.tab==='impact');if(f)return course(c,l,f);if(/grade impact/i.test(c.said)&&!l.courseId)return '';return PERIOD.test(plain(l.line))&&!l.courseId&&door(c,v=>v.tab==='grades')?'':'not Grade impact';},
 'dark-hours':(c,l)=>{const f=door(c,v=>v.key==='darkHours');if(f){if(!l.word)return '';const v=f.value||{};return v.from+'-'+v.to===l.word?'':'other hours';}return named(c,'light or dark','dark')?'':'not the light and dark hours';},
 'screen-sharing':(c,l)=>door(c,v=>v.key==='demoMode'||v.id==='demo-mode')||named(c,'screen sharing')?'':door(c,v=>v.key==='showGrades'&&v.value===false)&&/\b(?:grades?|scores?|marks?)\b/.test(plain(l.line))&&!/\b(?:names?|turn off|over)\b/.test(plain(l.line))?'':'not Screen sharing',
 'other-computers':c=>door(c,v=>v.tab==='other-computers')||named(c,'my other computers')?'':'not My other computers'
};
// a feature whose right answer may itself be a change (offered, with Undo)
const MAY=new Set(['rings','dark-hours','screen-sharing']);
function check(l,card,answer,error){
 if(error)return 'error: '+error;const c=read(card,answer),why=RIGHT[l.feature]?RIGHT[l.feature](c,l):'unknown feature';
 if(why)return why;if(CHANGES.includes(c.action)&&!MAY.has(l.feature))return 'changes something ('+c.action+')';
 return '';
}
function lines(file,s){
 const set=JSON.parse(fs.readFileSync(path.resolve(file),'utf8')),short=n=>s.courses.find(v=>v.name===n);
 return list(set.lines).map(l=>{const co=l.course?short(l.course):null;if(l.course&&!co)throw Error('no such course on line '+l.id);
  const work=l.feature==='handed-in-elsewhere'?s.assignments.filter(v=>plain(l.note).includes(plain(v.title)))[0]:null;return {...l,word:str(l.word),note:str(l.note),courseId:co?str(co.id):'',courseShort:str(co?.shortName),itemId:work?.id||''};});
}
function score(file,{studio=args.includes('--studio')}={}){
 const mods=load(),engine=mods.Engine.create(),s=world(studio?{studio:true}:{}),rows=[];
 for(const l of lines(file,s)){const {card,answer,error}=run(l.line,mods,engine,s),why=check(l,card,answer,error),c=read(card,answer);rows.push({id:l.id,feature:l.feature,line:l.line,ok:!why,why,action:c.action,fields:card?.next?.fields,path:list(card?.ui?.path).join(' > '),message:str(card?.message),ids:c.ids.slice(0,4)});}
 const rate=r=>r.filter(v=>v.ok).length+'/'+r.length,by={};for(const r of rows)(by[r.feature]||=[]).push(r);
 return {rows,sum:{n:rows.length,hit:rows.filter(r=>r.ok).length,pct:+(100*rows.filter(r=>r.ok).length/rows.length).toFixed(1),short:rate(rows.filter(r=>r.line.trim().split(/\s+/).length<=4)),by:Object.fromEntries(Object.entries(by).map(([k,v])=>[k,rate(v)]))}};
}
if(require.main===module){
 const file=arg('--set'),{rows,sum}=score(file),quiet=args.includes('--counts');
 if(arg('--rows')&&!quiet)fs.writeFileSync(path.resolve(arg('--rows')),JSON.stringify({sum,rows},null,1));
 if(!quiet)for(const r of rows.filter(v=>!v.ok))console.log(`MISS ${r.id} [${r.feature}] "${r.line}" -> ${r.action} ${JSON.stringify(r.fields||{}).slice(0,110)} ${r.path} | ${r.message.slice(0,110)} | ${r.why}`);
 console.log(JSON.stringify({set:path.basename(file),tree,...sum}));
}
module.exports={score,check,read,run,load,world,lines,RIGHT};
