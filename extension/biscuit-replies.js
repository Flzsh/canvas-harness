/* Plain answer values and safe presentation hints; no HTML enters the engine. */
(function(root){
 'use strict';
 const load=(name,file)=>root[name]||(typeof module==='object'&&module.exports?require(file):null),
  list=v=>Array.isArray(v)?v:[],
  stamp=v=>typeof v==='number'?v:Date.parse(v),
  grades=s=>s.showGrades!==false&&s.settings?.showGrades!==false&&s.privacy?.grades!==false&&(s.showGrades===true||s.settings?.showGrades===true),
  format=(at,s)=>new Date(at).toLocaleString('en-US',{timeZone:s.timeZone||'America/New_York',weekday:'short',hour:'numeric',minute:'2-digit'});
 function decorate(result,input,s){
  if(!result)return result;
  if(result.answerKind==='due'&&result.total!==undefined){result.answer={label:'Due items',value:String(result.total),courseFullName:''};return result;}
  const row=result.items?.[0],query=String(input),read=result.action==='find'||result.action==='open';
  if(!grades(s)&&/\b(?:grades?|scores?|marks?|average|percent)\b/i.test(query)&&result.action==='none'){result.message='Show grades is off. Say “show grades” to turn it on.';return result;}
  if(!read||!row)return result;
  const course=list(s.courses).find(v=>String(v.id)===String(row.courseId||row.id)),
   language=load('ReserveBiscuitLanguage','./biscuit-language.js'),
   short=(course?.nickname?String(course.nickname):language?.shortName?.(course)?.split(/\s*[:\u2013\u2014]\s*/)[0])||
    String(course?.nickname||course?.name||row.title).replace(/^(?:(?:CL|CP|AP|IB|HL|SL|Honors?)\s+)+/i,'').split(/\s*[:–—]|\s+-\s+/)[0].trim();
  let label,value;
  if(/\b(?:grades?|average|total|percent|marks?)\b/i.test(query)&&grades(s)&&['course-grade','grade','course'].includes(row.kind)){
   const raw=row.currentPercent??row.percent??row.value??row.grade??row.score,
    possible=Number(row.pointsPossible??row.possible??row.points),
    earned=Number(raw),
    own=row.kind==='grade'&&!/^course-grade-/.test(String(row.id||''))&&row.currentPercent==null&&row.percent==null,
    percent=row.currentPercent??row.percent??(row.kind==='grade'&&possible>0&&Number.isFinite(earned)?Math.round(earned/possible*10000)/100:raw);
   if(raw!==undefined){/* one piece of work's score is its points (31 / 40, 77.5%), named by the work, never a course percent */
    if(own){label=String(row.title||row.name||short+' score');value=possible>0&&Number.isFinite(earned)?earned+' / '+possible+' ('+Math.round(earned/possible*1000)/10+'%)':String(raw);}
    else{label=short+' grade';value=String(percent)+(/^\s*\d+(?:\.\d+)?\s*$/.test(String(percent))?'%':'');}
   }
  }
  if(!value&&/\b(?:score|points earned|got|out of)\b/i.test(query)&&grades(s)){
   const raw=row.score??row.value??row.grade;
   if(raw!==undefined){label=short+' score';value=String(raw)+((row.pointsPossible??row.possible)!==undefined?' / '+(row.pointsPossible??row.possible):'');}
  }
  if(!value&&!/\b(?:time left|how long.*left|remaining)\b/i.test(query)&&/\b(?:due|deadline|when.*submit)\b/i.test(query)&&Number.isFinite(stamp(row.dueAt))){
   label=row.title+' due';
   value=format(stamp(row.dueAt),s);
  }
  if(!value&&/\b(?:time left|how long.*left|remaining)\b/i.test(query)&&Number.isFinite(Number(row.dueAt))){
   label=row.title+' time left';
   const minutes=Math.ceil((stamp(row.dueAt)-s.now)/60000);
   value=minutes<0?'Overdue':minutes<60?minutes+' min':Math.floor(minutes/60)+' h '+minutes%60+' min';
  }
  if(course?.name&&result.items?.length)result.items[0]={...row,subtitle:course.name};
  if(value){
   result.answer={label,value,courseFullName:course?.name||''};
   result.message=label+': '+value+'.';
   if(course?.name&&result.items?.length)result.items[0]={...row,subtitle:course.name};
  }
  else if(result.total!==undefined){result.answer={label:'Due items',value:String(result.total),courseFullName:''};}
  return result;
 }
 // ---- where a setting is, in the studio
 // Make it yours opens as the studio in a window large enough (first-run.js `fits`), and as the panel in a smaller one. The panel's
 // tabs are the names used everywhere in Biscuit's rules; the studio keeps the same settings in drawers of its own. WAYS says
 // where each one is there: [drawer, tab of the drawer, its title when that is another word]. tests/biscuit-studio-ways.test.cjs
 // holds every line against the studio's own list.
 const DRAWER={Look:'Look',Scenes:'Scenes',Home:'Home',Courses:'Courses',Companion:'Biscuit',Settings:'Features'};
 const WAYS={
  'light or dark':['Look','Colors'],'theme':['Look','Colors'],'default theme':['Look','Colors'],'canvas’s pages':['Look','Colors','Canvas’s pages'],
  'accent color':['Look','Colors','Accent color'],'page color':['Look','Colors','Page color'],'page style':['Look','Colors','Paper'],
  'reset appearance':['Look','Colors','Reset appearance'],'interface type':['Look','Text','Letters'],'text size':['Look','Text','Size'],
  'reading text':['Look','Text','Reading text'],'graphics':['Look','Graphics'],
  'scene theme':['Scenes'],'scene':['Scenes'],'soul passage':['Scenes'],'use default theme':['Scenes','Scenes','Use default theme'],
  'banner size':['Scenes','Banner'],'reset to how it came':['Scenes','Banner','Reset to how it came'],'motion':['Scenes','Motion'],
  'living art':['Scenes','Motion','Living drawings'],'living drawings':['Scenes','Motion','Living drawings'],
  'layout presets':['Home','Layout','Start from a layout'],'panel order':['Home','Layout','Order of the three panels'],'spacing':['Home','Layout','Spacing'],
  'canvas menu bar':['Home','Layout','Canvas’s menu bar'],'reset layout':['Home','Layout','Reset layout'],
  'module outlines':['Home','On Home','Module outline'],'bookmarks shelf':['Home','On Home','Bookmarks shelf'],
  'course information':['Home','On Home','Course information'],'recent scored work':['Home','On Home','Recent scored work'],
  'greeting':['Home','On Home','Greeting'],'open at once':['Home','On Home','Open at once'],'edit home…':['Home','On Home','Edit Home…'],
  'display deadlines in':['Home','Deadlines','Display deadlines in'],'export calendar':['Home','Deadlines','Export calendar'],
  'calendar feed':['Home','Deadlines','Calendar feed'],
  'course list':['Courses'],'course visible':['Courses'],'course navigation':['Courses','Courses','Where your courses are'],
  'course frames':['Courses','Courses','Course cards'],'course drawings':['Courses','Courses','Course drawings'],
  'next deadlines on courses':['Courses','Courses','Next deadlines'],'course name':['Courses','Each course','Name'],
  'course color':['Courses','Each course','Colour'],'customize course':['Courses','Artwork'],'course artwork':['Courses','Artwork'],
  'course title':['Courses','Artwork'],'banner fit':['Courses','Artwork'],'banner position':['Courses','Artwork'],'banner':['Courses','Artwork'],
  'shelf':['Courses','Bar','Shelf'],'names always':['Courses','Bar','Names always'],'counts':['Courses','Bar','Counts'],'lively':['Courses','Bar','Lively'],
  'hide until near':['Courses','Bar','Hide until near'],'dock scale':['Courses','Bar','Size'],
  'coat':['Biscuit','Looks'],'harness color':['Biscuit','Looks'],'harness':['Biscuit','Looks'],'tack':['Biscuit','Looks'],
  'name':['Biscuit','Biscuit','Name'],'bedtime':['Biscuit','Biscuit','Bedtime'],'size':['Biscuit','Biscuit'],'how much biscuit knows':['Biscuit','Biscuit'],
  'where your companion goes':['Biscuit','Biscuit'],'where it goes':['Biscuit','Biscuit'],
  'reminders':['Biscuit','Helps'],'skills':['Biscuit','Helps'],'biscuit offers':['Biscuit','Helps'],
  'export my backup':['Features','Backups'],'restore workspace':['Features','Backups'],'undo last restore':['Features','Backups'],
  'poses':['Features','Backups','The full list…'],'installed items':['Features','Backups','The full list…'],'night art':['Features','Backups','The full list…'],
  'artwork at night':['Features','Backups','The full list…'],'save as kit':['Features','Backups','The full list…'],
  'get template':['Features','Backups','The full list…'],'clear scratchpad':['Features','Backups','The full list…']
 };
 const LEAVES=Object.keys(WAYS).sort((a,b)=>b.length-a.length);
 // (a drawer's first tab has the drawer's own name, and is the one that opens: it is said once)
 const said=way=>way.filter((v,i)=>i===0||v!==way[i-1]);
 const plainLeaf=v=>String(v||'').toLowerCase().replace(/['‘]/g,'’').replace(/\.\.\.$/,'…');
 // ['Make it yours', tab, setting, ...] as the studio has it; any other path comes back as it was
 function studioPath(path){
  if(!Array.isArray(path)||path[0]!=='Make it yours'||!Object.hasOwn(DRAWER,path[1]))return path;
  if(path.length<3)return [path[0],DRAWER[path[1]]];
  const way=WAYS[plainLeaf(path[2])];
  return [path[0],...(way?said(way):[DRAWER[path[1]],path[2]])];
 }
 function studioWords(text){
  return String(text).replace(/Make it yours, under Settings\b/g,'Make it yours, under Features').replace(/Make it yours > (Look|Scenes|Home|Courses|Companion|Settings)(?![A-Za-z])((?: > [^>.;]*[^>.;\s])*)/g,(all,tab,rest)=>{
   if(!rest)return 'Make it yours > '+DRAWER[tab];
   const after=rest.slice(3),low=plainLeaf(after),leaf=LEAVES.find(v=>low.startsWith(v)&&!/[a-z]/.test(low[v.length]||''));
   // (what follows the setting's name stays, but not a deeper step: the studio has no such step)
   return leaf?'Make it yours > '+said(WAYS[leaf]).join(' > ')+after.slice(leaf.length).replace(/^(?: > [A-Z][^>.;,]*?(?=[.;,]| (?:to|and|or) |$))+/,''):'Make it yours > '+DRAWER[tab]+rest;
  });
 }
 function studioWays(result,s){
  if(s?.studio!==true||!result||typeof result!=='object')return result;
  if(typeof result.message==='string')result.message=studioWords(result.message);
  if(Array.isArray(result.ui?.path))result.ui={...result.ui,path:studioPath(result.ui.path)};
  return result;
 }
 // whether Make it yours opens as the studio here and now (first-run.js; settings-dock.js asks the same before it opens)
 function studioOpens(){
  const S=root.ReserveFirstRun?.settings;
  return !!S&&S.broken!==true&&S.off!==true&&S.fits?.()===true;
 }
 const api={decorate,studioOpens,studioWays,studioPath,studioWords,WAYS,DRAWER};
 root.ReserveBiscuitReplies=api;
 if(typeof module==='object'&&module.exports)module.exports=api;
})(globalThis);
