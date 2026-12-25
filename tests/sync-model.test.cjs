const test=require('node:test'),assert=require('node:assert/strict');
const M=require('../extension/sync-model.js'),S=require('../extension/storage.js');
const T0=Date.UTC(2026,11,22,12),MIN=60000,clean=data=>S.validateBackup({format:'reserve-backup',version:1,data});
const blank=(extra={})=>clean({settings:{},tasks:{},customTasks:[],...extra});
const own=(id,name,more={})=>({id:'local-'+id,name,courseId:'personal',dueAt:null,createdAt:null,...more});

test('a record of everything goes out and comes back the same on an empty computer',()=>{
 const data=blank({tasks:{501:{progress:'done',notes:'ask about 4b',plannedDate:'2026-12-23',plannedTime:'16:30',estimate:30,priority:'high',checklist:[{id:'a',text:'draft',done:true}]},
  'local-x1':{plannedDate:'2026-12-24'}},customTasks:[own('x1','Pack the lab coat',{dueAt:'2026-12-24T21:00:00.000Z'})],moduleProgress:{7001:{marks:{31:'done',32:'opened'},hideFinished:true}},
  resourcePins:[{id:'f9',courseId:'7001',title:'Formula sheet',url:'https://school.instructure.com/courses/7001/files/9',category:'File',moduleName:'Unit 1'}],
  settings:{courseOrder:['7002','7001'],hiddenCourses:['7003'],coursePrefs:{7001:{name:'Calc',color:'#336699'}},reviewDecks:{version:1,cards:[{id:'rc-aaaa',c:'7001',f:'ser',b:'to be'}],testDates:{7001:'2027-01-12'},log:[{d:'2026-12-21',n:3,r:2,w:1}]}},
  gpa:{version:1,scope:'overall'},gradeImpact:{pretend:{7001:[{id:'gp-ab12',group:'5',points:20,name:'Final',score:.9}]}}});
 const sent=M.split(M.observe(null,data,T0),T0),there=M.join(M.observe(null,blank(),T0),Object.assign({},...Object.values(sent).map(p=>M.readPart(JSON.parse(JSON.stringify(p)),T0))),T0);
 const back=clean(M.apply(blank(),there));
 assert.equal(M.text(M.records(back)),M.text(M.records(data)));assert.equal(back.customTasks[0].name,'Pack the lab coat');assert.equal(back.tasks['501'].notes,'ask about 4b');
 assert.equal(M.apply(back,there),back,'nothing left to change: the very same data comes back');
});
test('what belongs to one computer is never in the records',()=>{
 const data=blank({settings:{theme:'dark',motion:'off',timeZone:'America/New_York',coursePrefs:{7001:{name:'',color:'',image:'data:image/png;base64,AAAA'}}},toolbox:{scratchpad:'private scribble',recent:[]},focus:{minutes:25,sessions:9},pet:{name:'Rosie'}});
 const words=M.text(M.records(data));for(const w of ['dark','scribble','image','Rosie','sessions','New_York'])assert.ok(!words.includes(w),w);
});
test('two computers change different fields of one task: both changes stand',()=>{
 const base=blank({tasks:{501:{notes:'old'}}}),a0=M.observe(null,base,T0),b0=M.observe(null,base,T0);
 const a=M.observe(a0,blank({tasks:{501:{notes:'new note'}}}),T0+MIN),b=M.observe(b0,blank({tasks:{501:{notes:'old',progress:'done'}}}),T0+2*MIN);
 for(const doc of [M.merge(a,b),M.merge(b,a)]){const out=clean(M.apply(base,doc));assert.equal(out.tasks['501'].notes,'new note');assert.equal(out.tasks['501'].progress,'done');}
});
test('un-ticking a task is a change like any other, and wins over an older tick',()=>{
 const done=blank({tasks:{501:{progress:'done'}}}),a=M.observe(null,done,T0),b=M.observe(a,blank({tasks:{501:{}}}),T0+MIN);
 assert.equal(clean(M.apply(done,M.merge(a,b))).tasks['501'].progress,'not-started');
});
test('a deleted own task stays deleted on both; written again under the same name it returns',()=>{
 const base=blank({customTasks:[own('x1','Pack')]}),a=M.observe(null,base,T0),gone=M.observe(a,blank(),T0+MIN);
 assert.equal(clean(M.apply(base,M.merge(a,gone))).customTasks.length,0);
 const again=M.observe(gone,base,T0+2*MIN);assert.equal(clean(M.apply(blank(),M.merge(gone,again))).customTasks.length,1);
});
test('the first meeting takes nothing away and keeps both notes and both checklists',()=>{
 const a=M.observe(null,blank({tasks:{501:{notes:'from the laptop',checklist:[{id:'1',text:'read',done:true}]}},customTasks:[own('a','Laptop task')]}),T0);
 const here=blank({tasks:{501:{notes:'from the desk',checklist:[{id:'9',text:'read',done:false},{id:'8',text:'write',done:false}]},502:{progress:'done'}},customTasks:[own('b','Desk task')]});
 const j=M.join(M.observe(null,here,T0),a,T0),out=clean(M.apply(here,j));
 assert.match(out.tasks['501'].notes,/laptop[\s\S]*desk|desk[\s\S]*laptop/);assert.deepEqual(out.tasks['501'].checklist.map(x=>[x.text,x.done]),[['read',true],['write',false]]);
 assert.deepEqual(out.customTasks.map(x=>x.name).sort(),['Desk task','Laptop task']);assert.equal(out.tasks['502'].progress,'done');
});
test('the first meeting: what says more here stays, what differs without saying more is theirs, a day or a due date taken away there stays here',()=>{
 const dated=(id,name,due)=>own(id,name,{dueAt:due}),base=blank({tasks:{501:{plannedDate:'2026-12-20',estimate:30},502:{plannedDate:'2026-12-21',estimate:20,pinned:true},503:{progress:'in-progress'}},customTasks:[dated('x','Poster','2026-12-30T12:00:00.000Z')],moduleProgress:{7001:{marks:{31:'done'}}}});
 const doc=M.observe(null,base,T0),there=M.observe(doc,blank({tasks:{501:{plannedDate:'2026-12-23',progress:'in-progress',estimate:30},502:{},503:{progress:'done'}},customTasks:[own('x','Poster')]}),T0+MIN);
 const here=blank({tasks:{501:{plannedDate:'2026-12-28',progress:'done',estimate:90},502:{plannedDate:'2026-12-29',estimate:45,pinned:true},503:{progress:'in-progress'}},customTasks:[dated('x','Poster','2027-01-04T12:00:00.000Z')],moduleProgress:{7001:{marks:{31:'opened'}}}});
 const at=T0+5*MIN,j=M.join(M.observe(null,here,at),there,at),out=clean(M.apply(here,j)),t=out.tasks;
 assert.equal(t['501'].progress,'done','done says more than in progress');assert.equal(t['501'].plannedDate,'2026-12-23','two days: theirs, as before');assert.equal(t['501'].estimate,90,'theirs has no time yet and neither says more: the same answer on both');
 assert.deepEqual([t['502'].plannedDate,t['502'].estimate,t['502'].pinned],['2026-12-29',45,true],'cleared there, chosen here');assert.equal(t['503'].progress,'done','theirs says more');
 assert.equal(out.customTasks[0].dueAt,'2027-01-04T12:00:00.000Z','a due date over none');assert.equal(out.moduleProgress['7001'].marks['31'],'opened','a mark taken away there');
 // and the other computer ends the same: what stayed here counts from now
 const b=clean(M.apply(blank({tasks:{501:{plannedDate:'2026-12-23',progress:'in-progress'}}}),M.meet(there,j,at+MIN)));assert.equal(b.tasks['501'].progress,'done');assert.equal(b.tasks['502'].plannedDate,'2026-12-29');assert.equal(M.text(M.records(b)),M.text(M.records(out)));
});
test('the first meeting: a time goes with its day, so their day never gets the hour chosen here for another one',()=>{
 const here=blank({tasks:{501:{plannedDate:'2026-12-28',plannedTime:'16:30'},502:{plannedDate:'2026-12-28',plannedTime:'16:30'},503:{plannedDate:'2026-12-28',plannedTime:'16:30'}}}),s=M.seconds(T0);
 const there={'t:501':{f:{plannedDate:['2026-12-23',s]}},'t:502':{f:{plannedDate:['2026-12-23',s],plannedTime:['',s]}},'t:503':{f:{plannedDate:['',s],plannedTime:['',s]}}},out=clean(M.apply(here,M.join(M.observe(null,here,T0),there,T0+MIN))).tasks;
 for(const id of ['501','502'])assert.deepEqual([out[id].plannedDate,out[id].plannedTime||''],['2026-12-23',''],id);assert.deepEqual([out['503'].plannedDate,out['503'].plannedTime],['2026-12-28','16:30'],'the day stays here, and its time');
});
test('the first meeting never takes a long note\'s mark for an empty note, and an empty value here wins over nothing',()=>{
 const there={'t:501':{f:{notes:[null,900,2],progress:['done',900]}}},here=blank({tasks:{501:{notes:'mine',progress:'not-started'}}}),j=M.join(M.observe(null,here,T0),there,T0);
 assert.deepEqual(j['t:501'].f.notes,['mine',900,2],'the longer one stays where it was written');assert.equal(clean(M.apply(here,j)).tasks['501'].progress,'done');
});
test('a task deleted elsewhere before this computer joined is kept here, since the first meeting takes nothing away',()=>{
 const base=blank({customTasks:[own('x1','Pack')]}),gone=M.observe(M.observe(null,base,T0),blank(),T0+MIN);
 assert.equal(clean(M.apply(base,M.join(M.observe(null,base,T0+2*MIN),gone,T0+2*MIN))).customTasks.length,1);
});
test('a standard value is no choice: the computer with its own GPA scale, scope and deck size keeps them, and courses merge one by one',()=>{
 const G=require('../extension/gpa-model.js'),rules=G.defaults().rules.map(r=>r.letter==='A'?{...r,min:92}:r);
 const mine=blank({gpa:{...G.defaults(),scope:'current-period',rules,courses:{7001:{level:'ap',credits:1}}},settings:{reviewDecks:{version:1,cards:[],settings:{newPerDay:25}}}});
 const other=blank({gpa:{...G.defaults(),courses:{7002:{level:'honors',credits:.5}}},settings:{reviewDecks:{version:1,cards:[],settings:{}}}});
 for(const [here,there]of[[mine,other],[other,mine]]){
  const j=M.join(M.observe(null,here,T0),M.observe(null,there,T0),T0),out=clean(M.apply(here,j));
  assert.equal(out.gpa.scope,'current-period');assert.equal(out.gpa.rules[1].min,92);assert.deepEqual(Object.keys(out.gpa.courses).sort(),['7001','7002']);assert.equal(out.settings.reviewDecks.settings.newPerDay,25);assert.equal(M.apply(out,j),out);
 }
 // back to the standard on one computer is a change, and reaches the other
 const a=M.observe(null,mine,T0),b=M.observe(a,{...mine,gpa:{...mine.gpa,scope:'overall'}},T0+MIN);assert.equal(clean(M.apply(mine,M.merge(a,b))).gpa.scope,'overall');
});
test('a field from a newer version is carried along, not deleted',()=>{
 const a=M.observe(null,blank({tasks:{501:{progress:'done'}}}),T0);a['t:501'].f.mood=['fine',99];
 const next=M.observe(a,blank({tasks:{501:{progress:'done',notes:'x'}}}),T0+MIN);assert.deepEqual(next['t:501'].f.mood,['fine',99]);
});
test('a wrong or hostile part is not taken: odd keys, odd stamps, values of the wrong kind',()=>{
 const got=M.readPart(JSON.parse('{"__proto__":{"v":{"a":1}},"t:abc":{"v":{}},"zz:1":{"v":{}},"t:501":{"u":"soon","v":{"notes":"n","constructor":1}},"t:502":{"u":9999999999,"v":{"notes":"far"}},"t:503":7,"t:504":{"u":5,"v":{"notes":42,"checklist":[7]}},"c:7001":{"x":9,"v":{"name":"Bio"}}}'));
 assert.deepEqual(Object.keys(got).sort(),['c:7001','t:501','t:502','t:504']);assert.deepEqual(got['t:504'].f,{});assert.equal(got['c:7001'].x,undefined,'only what can be deleted whole carries a deletion');assert.equal(got['t:501'].f.notes[1],0);assert.ok(!Object.hasOwn(got['t:501'].f,'constructor'));
 // a clock that runs ahead: its time stands, and the next change made here is later still
 const d=M.observe({...M.observe(null,blank(),T0),'t:502':got['t:502']},blank({tasks:{502:{notes:'mine'}}}),T0);assert.ok(d['t:502'].f.notes[1]>9999999999);
});
// two computers that know the same; then each changes something without the other
const pair=data=>{const doc=M.observe(null,data,T0);return [doc,doc];},meet=(data,mine,theirs)=>clean(M.apply(data,M.merge(mine,theirs)));
test('marks of one course: clearing one and adding another at the same time both count, whichever came first',()=>{
 const course=(...ids)=>blank({moduleProgress:{7001:{marks:Object.fromEntries(ids.map(i=>[i,'done'])),hideFinished:false}}}),start=course('31'),[a,b]=pair(start);
 for(const [when1,when2]of [[MIN,2*MIN],[2*MIN,MIN]]){
  const cleared=blank(),added=course('31','32'),x=M.observe(a,cleared,T0+when1),y=M.observe(b,added,T0+when2);
  for(const out of [meet(cleared,x,y),meet(added,y,x)])assert.deepEqual(Object.keys(out.moduleProgress['7001']?.marks||{}),['32']);
 }
});
test('a deck setting put back to its usual value on one computer is put back on the other',()=>{
 const deck=n=>blank({settings:{reviewDecks:{version:1,cards:[],settings:n?{newPerDay:n}:{}}}}),[a,b]=pair(deck(25)),x=M.observe(a,deck(0),T0+MIN),out=meet(deck(25),b,x);
 assert.equal(out.settings.reviewDecks.settings.newPerDay,10);const again=M.observe(M.merge(b,x),out,T0+2*MIN);assert.equal(clean(M.apply(deck(0),again)).settings.reviewDecks.settings.newPerDay,10);
});
test('two steps of one checklist ticked on two computers are both ticked; a step added and a step ticked too',()=>{
 const list=(...rows)=>blank({tasks:{501:{checklist:rows.map(([text,done],i)=>({id:'s'+i,text,done:!!done}))}}}),start=list(['read'],['write']),[a,b]=pair(start);
 const p=list(['read',1],['write']),q=list(['read'],['write',1]),x=M.observe(a,p,T0+MIN),y=M.observe(b,q,T0+2*MIN);
 for(const out of [meet(p,x,y),meet(q,y,x)])assert.deepEqual(out.tasks['501'].checklist.map(s=>s.done),[true,true]);
 const r=list(['read'],['write'],['check']),z=M.observe(b,r,T0+2*MIN);assert.deepEqual(meet(p,x,z).tasks['501'].checklist.map(s=>[s.text,s.done]),[['read',true],['write',false],['check',false]]);
 const un=M.observe(x,start,T0+3*MIN);assert.deepEqual(meet(p,x,un).tasks['501'].checklist.map(s=>s.done),[false,false],'a tick taken away');
});
test('first meetings of three computers: every note is there once, and one too long to put together is not cut',()=>{
 const n=x=>blank({tasks:{501:{notes:x}}}),docs=['alpha','beta','gamma'].map(x=>M.observe(null,n(x),T0)),ab=M.join(docs[0],docs[1],T0),bc=M.join(docs[2],docs[1],T0);
 for(const all of [M.merge(ab,bc),M.merge(bc,ab)])assert.deepEqual(all['t:501'].f.notes[0].split('\n\n').sort(),['alpha','beta','gamma']);
 const long=M.observe(null,n('A'.repeat(20000)),T0),short=M.observe(null,n('B'),T0),one=M.join(long,short,T0)['t:501'].f.notes[0];assert.ok(one==='B'||one==='A'.repeat(20000));
});
test('deleted 100 days ago and brought back by a computer that was away: the deletion is said again; a later edit there wins',()=>{
 const data=blank({customTasks:[own('1','One'),{...own('2','Two'),dueAt:'2027-01-05T12:00:00Z',courseId:'7001'}],tasks:{'local-2':{notes:'bring it'}}}),[a,b]=pair(data),DAY=86400e3,x=M.observe(a,blank(),T0+DAY),later=T0+101*DAY;
 assert.deepEqual(M.split(x,later),{},'not sent for ever');
 const kept=clean({...data,customTasks:[data.customTasks[0],{...data.customTasks[1],name:'Two, changed'}]}),y=M.observe(b,kept,T0+50*DAY),there=Object.assign({},...Object.values(M.split(y,later)).map(r=>M.readPart(JSON.parse(M.text(r)))));
 const doc=M.meet(x,there,later),out=clean(M.apply(blank(),doc)),gap=M.gaps(doc,out);assert.deepEqual(gap,{'t:local-2':null});assert.equal(doc['t:local-1'].x,x['t:local-1'].x,'said again, but no newer');assert.equal(doc['t:local-1'].r,M.seconds(later));
 const sent=Object.assign({},...Object.values(M.split(doc,later)).map(M.readPart)),own2=M.meet(y,sent,later),back=clean(M.apply(kept,own2));
 assert.deepEqual(back.customTasks,[kept.customTasks[1]],'edited after it was deleted: it stays, and whole');assert.equal(back.tasks['local-2'].notes,'bring it');
 assert.deepEqual(out.customTasks,[],'only the changed name came; the whole task follows from there');
 const seen=M.observe(doc,out,later+MIN,{gap});assert.equal(seen,doc,'waiting for the rest is no deletion');
 const end=clean(M.apply(out,M.meet(seen,own2,later+MIN)));assert.deepEqual(end.customTasks,[kept.customTasks[1]]);assert.equal(end.tasks['local-2'].notes,'bring it');
});
test('random histories on three computers, wrong clocks, late, lost and doubled parts: all end the same and no newest change is lost',()=>{
 let seed=20261222;const R=n=>(seed=(seed*48271)%2147483647)%n;let steps=0;
 const start=blank({tasks:{501:{checklist:['a','b','c'].map((text,i)=>({id:'s'+i,text,done:false}))}},customTasks:[own('q1','Q1'),{...own('q2','Q2'),dueAt:'2027-01-09T12:00:00Z',courseId:'7001'}],moduleProgress:{7001:{marks:{31:'done'},hideFinished:false}}});
 for(let round=0;round<400;round++){
  const skew=[0,R(240)-120,R(240)-120],server={},same=round%2,dev=skew.map((_,i)=>({data:same||!i?start:blank(),doc:null,gap:null}));let now=T0;const last={},mine=i=>now+skew[i]*1000;
  const read=k=>M.readPart(JSON.parse(server[k])),look=(d,i)=>{d.doc=M.observe(d.doc,d.data,mine(i),{gap:d.gap});d.gap=M.gaps(d.doc,d.data);};
  const pull=(d,i,keys)=>{const parts=keys.map(read).reduce(M.merge,{}),first=!d.doc;look(d,i);d.doc=first?M.join(d.doc,parts,mine(i)):M.meet(d.doc,parts,mine(i));d.data=clean(M.apply(d.data,d.doc));d.gap=M.gaps(d.doc,d.data);};
  const push=(d,i,lose)=>{look(d,i);const there=Object.keys(server).map(read).reduce(M.merge,{}),out=M.split(d.doc,mine(i),there);for(const k of Object.keys(server))if(!out[k])delete server[k];for(const [k,v]of Object.entries(out)){const s=M.text(v);if(server[k]!==s&&!(lose&&R(3)===0))server[k]=s;}};
  const all=n=>{for(let k=0;k<n;k++)dev.forEach((d,i)=>{pull(d,i,Object.keys(server));push(d,i,false);});};all(2);
  for(let s=0;s<16;s++){steps++;now+=(300+R(9000))*1000;const i=R(3),d=dev[i],id=String(501+R(3)),t={...d.data.tasks[id]},what=R(10),set=x=>{d.data=clean({...d.data,...x});},task=x=>set({tasks:{...d.data.tasks,[id]:{...t,...x}}});
   if(what===0){task({notes:'note '+steps});last[id+' notes']='note '+steps;}
   else if(what===1){const v=t.progress==='done'?'not-started':'done';task({progress:v});last[id+' progress']=v;}
   else if(what===2){const v='2027-01-'+String(1+R(28)).padStart(2,'0');if(t.plannedDate!==v)last[id+' plannedDate']=v;task({plannedDate:v});}
   else if(what===3){const n='local-r'+round+'x'+steps;set({customTasks:[...d.data.customTasks,{...own('r'+round+'x'+steps,'Task '+steps),courseId:'7002',dueAt:'2027-02-01T12:00:00Z'}]});last[n+' own']='Task '+steps;}
   else if(what<6&&d.data.customTasks.length){const at=R(d.data.customTasks.length),x=d.data.customTasks[at],rows=[...d.data.customTasks];if(what===4){rows.splice(at,1);last[x.id+' own']=null;}else{rows[at]={...x,name:'Edited '+steps};last[x.id+' own']='Edited '+steps;}set({customTasks:rows});}
   else if(what===6){const m=String(31+R(4)),row=d.data.moduleProgress['7001']||{marks:{},hideFinished:false},marks={...row.marks};if(marks[m])delete marks[m];else marks[m]='done';set({moduleProgress:{...d.data.moduleProgress,7001:{...row,marks}}});last[m+' mark']=marks[m]||null;}
   else if(what===7&&d.data.tasks['501']?.checklist?.length){const list=d.data.tasks['501'].checklist.map(x=>({...x})),n=R(list.length);list[n].done=!list[n].done;set({tasks:{...d.data.tasks,501:{...d.data.tasks['501'],checklist:list}}});last[list[n].text+' step']=list[n].done;}
   else if(what===8){const n=[10,20,30][R(3)],deck=d.data.settings.reviewDecks||{version:1,cards:[]};set({settings:{...d.data.settings,reviewDecks:{...deck,settings:{...deck.settings,newPerDay:n}}}});if((deck.settings?.newPerDay??10)!==n)last['newPerDay deck']=n;}
   else if(what===9){const v='Name '+steps,s=d.data.settings;set({settings:{...s,coursePrefs:{...s.coursePrefs,7001:{color:'',...s.coursePrefs?.['7001'],name:v}}}});last['7001 course']=v;}
   look(d,i);if(R(2))push(d,i,true);const j=R(3),ks=Object.keys(server).filter(()=>R(3));if(ks.length)pull(dev[j],j,ks);}
  all(4);
  const words=dev.map(d=>M.text(M.records(d.data)));assert.equal(words[0],words[1],'round '+round);assert.equal(words[1],words[2],'round '+round);
  const sent=M.text(server);all(1);assert.equal(M.text(server),sent,'round '+round+': at rest nothing is written');
  const D=dev[R(3)].data,find={notes:k=>D.tasks[k]?.notes,progress:k=>D.tasks[k]?.progress||'not-started',plannedDate:k=>D.tasks[k]?.plannedDate,own:k=>D.customTasks.find(x=>x.id===k)?.name??null,mark:k=>D.moduleProgress['7001']?.marks[k]||null,step:k=>D.tasks['501'].checklist.find(x=>x.text===k).done,deck:()=>D.settings.reviewDecks?.settings?.newPerDay??10,course:k=>D.settings.coursePrefs[k].name};
  for(const [k,v]of Object.entries(last)){const [id,kind]=k.split(' ');assert.equal(find[kind](id),v,`round ${round}: the newest ${k} stands`);}
  for(const x of D.customTasks)if(x.id.startsWith('local-r')||x.id==='local-q2')assert.ok(x.dueAt&&x.courseId!=='personal',`round ${round}: ${x.id} is whole`);
 }
 assert.ok(steps===6400);
});
test('undone after a deletion: a note too long to send is not emptied, and one taken away does not come back',()=>{
 const with_=notes=>blank({customTasks:[own('1','One')],tasks:notes?{'local-1':{notes}}:{}}),old=with_('old'),[a,b]=pair(old),x=M.observe(a,blank(),T0+MIN);
 for(const text of ['L'.repeat(20000),'']){
  let y=M.observe(x,with_(text),T0+2*MIN),there=y;
  if(text){const row=M.split(y,T0)[M.part('t:local-1')];there=M.readPart({...row,'t:local-1':M.shorten(row['t:local-1'],'notes')});}
  let doc=M.meet(b,there,T0+3*MIN),data=clean(M.apply(old,doc)),gap=M.gaps(doc,data);assert.equal(M.observe(doc,data,T0+4*MIN,{gap}),doc);
  assert.equal(data.tasks['local-1']?.notes||'',text?'old':'');assert.equal(clean(M.apply(with_(text),M.meet(y,doc,T0+5*MIN))).tasks['local-1']?.notes||'',text);
 }
});
test('a deletion said again does not beat an edit made after it',()=>{
 const DAY=86400e3,data=blank({customTasks:[own('1','One')]}),[a,b]=pair(data),gone=M.observe(a,blank(),T0+DAY),again=M.meet(gone,a,T0+100*DAY);assert.ok(again['t:local-1'].r&&!M.alive(again['t:local-1']));
 const edited=blank({customTasks:[own('1','One, edited')]}),y=M.observe(b,edited,T0+50*DAY),sent=M.readPart(M.split(again,T0+100*DAY)[M.part('t:local-1')]);assert.equal(sent['t:local-1'].r,again['t:local-1'].r);
 assert.equal(clean(M.apply(edited,M.meet(y,sent,T0+101*DAY))).customTasks[0].name,'One, edited');
});
test('around the last day of a deletion two computers with different clocks do not take turns',()=>{
 const DAY=86400e3,data=blank({customTasks:[own('1','One')]}),doc=M.meet(M.observe(pair(data)[0],blank(),T0),{},T0),name=M.part('t:local-1');let server=M.split(doc,T0),writes=0;
 for(let h=88*24;h<125*24;h+=6)for(const skew of [0,2*DAY]){const out=M.split(doc,T0+h*3600e3+skew,server[name]?M.readPart(server[name]):{});if(M.text(out)!==M.text(server)){writes++;server=out;}}
 assert.equal(writes,1);assert.deepEqual(server,{});
});
test('what the data cannot show is no change made here: a field of a newer version inside a material, a day of the log over the limit',()=>{
 const pin={id:'pin-1',courseId:'7001',title:'P',url:'https://school.instructure.com/courses/7001/files/1'},data=blank({resourcePins:[pin]}),[a]=pair(data),k='p:7001:pin-1';
 const there={[k]:{f:{v:[{...data.resourcePins[0],caption:'new'},M.seconds(T0)+60]}}},doc=M.meet(a,there,T0+MIN),out=clean(M.apply(data,doc)),gap=M.gaps(doc,out);assert.deepEqual(Object.keys(gap),[k]);
 for(let i=0;i<3;i++)assert.equal(M.observe(doc,out,T0+(2+i)*MIN,{gap}),doc);
 const day=i=>new Date(T0-i*86400e3).toISOString().slice(0,10),log=n=>blank({settings:{reviewDecks:{version:1,cards:[],log:Array.from({length:n},(_,i)=>({d:day(i),n:1,r:1,w:0,done:true}))}}}),full=log(120),[p]=pair(full);
 const more=M.meet(p,{'e:log':{f:{'2020-01-01':[{d:'2020-01-01',n:1,r:0,w:0,done:false},0]}}},T0),same=clean(M.apply(full,more));assert.equal(same.settings.reviewDecks.log.length,120);assert.equal(M.observe(more,same,T0+MIN,{gap:M.gaps(more,same)}),more);
 const cleared=M.observe(p,log(0),T0+MIN);assert.equal(clean(M.apply(full,M.meet(p,cleared,T0+2*MIN))).settings.reviewDecks.log.length,0,'a cleared log stays cleared');
});
test('a step without words, and a record that speaks of one thing only, do no harm',()=>{
 const odd={...blank(),tasks:{501:{checklist:[{id:'draft',done:false}]}}};assert.ok(M.records(odd)['t:501'].checklist);M.apply(odd,M.observe(null,odd,T0));
 const data=blank({tasks:{501:{notes:'n',checklist:[{id:'s1',text:'read',done:true}]}}}),out=M.apply(data,{'t:501':{f:{notes:['m',9]}}});assert.equal(out.tasks['501'].checklist[0].done,true);
});
