const test=require('node:test'),assert=require('node:assert/strict');
const M=require('../extension/sync-model.js'),S=require('../extension/storage.js'),W=require('../extension/sync-worker.js');
const KEY='reserve:v1:https://school.instructure.com:42',T0=Date.UTC(2026,11,22,12),clean=data=>S.validateBackup({format:'reserve-backup',version:1,data});
const blank=(x={})=>clean({settings:{},tasks:{},customTasks:[],...x}),own=(id,name)=>({id:'local-'+id,name,courseId:'personal',dueAt:null,createdAt:null});
// the browser account: what the browser carries between computers. `rule` says what it does with a write.
function cloud(){return {data:{},writes:0,fail:null};}
function computer(net,name,data){
 const local={[KEY]:data},clock={at:T0},area=(store,sync)=>({
  get:async k=>structuredClone(k===null?store:Object.fromEntries([].concat(k).filter(x=>x in store).map(x=>[x,store[x]]))),
  set:async v=>{if(sync){net.writes++;if(net.fail)throw Error(net.fail);const next={...store,...v};for(const[k,x]of Object.entries(next)){assert.ok(JSON.stringify(x).length+k.length<=8192,'one key within 8 KB: '+k);}
   assert.ok(Object.entries(next).reduce((n,[k,x])=>n+k.length+JSON.stringify(x).length,0)<=102400,'all within 100 KB');}if(!sync){store.__calls=[...(store.__calls||[]),Object.keys(v)];if(store.__stop?.(v))throw Error('stopped');}Object.assign(store,structuredClone(v));},
  remove:async k=>{for(const x of [].concat(k))delete store[x];}});
 const box={version:'4.6'},alarms=[],chrome={runtime:{id:'x',getManifest:()=>({version:box.version})},storage:{local:area(local),sync:area(net.data,true)},alarms:{create:(n,o)=>alarms.push(o)}};
 let turn=Promise.resolve();const queue={run:(k,fn)=>{const mine=turn.catch(()=>{}).then(fn);turn=mine;return mine;}};
 let n=0;const w=W.create({chrome,now:()=>clock.at,writes:()=>queue,storage:()=>S,random:()=>name+(n++),machine:()=>({userAgent:'Mozilla/5.0 (X11; CrOS x86_64) Chrome/150'})});
 return {w,local,clock,alarms,chrome,get version(){return box.version;},set version(v){box.version=v;},get data(){return local[KEY];},set data(v){local[KEY]=clean(v);},go:()=>w.go(KEY)};
}
test('off until turned on: nothing is read into or written to the browser account',async()=>{
 const net=cloud(),a=computer(net,'a',blank({customTasks:[own('1','One')]}));assert.equal(await a.go(),'off');assert.equal(net.writes,0);assert.deepEqual(await a.w.state(),{on:false});
});
test('two computers end with the same plans, and each names the other',async()=>{
 const net=cloud(),a=computer(net,'a',blank({tasks:{501:{progress:'done',notes:'see 4b'}},customTasks:[own('1','One')]})),b=computer(net,'b',blank({customTasks:[own('2','Two')]}));
 await a.w.turn('on');await b.w.turn('on');await a.go();
 for(const c of [a,b]){assert.deepEqual(c.data.customTasks.map(t=>t.name).sort(),['One','Two']);assert.equal(c.data.tasks['501'].notes,'see 4b');const s=await c.w.state();assert.equal(s.state,'ok');}
 await b.go();assert.deepEqual((await a.w.state()).others.map(x=>x.n),['Chromebook · Chrome']);assert.deepEqual((await b.w.state()).others.map(x=>x.n),['Chromebook · Chrome']);
 const n=net.writes;assert.equal(await a.go(),'same');assert.equal(await b.go(),'same');assert.equal(net.writes,n,'at rest nothing is written');
});
test('nothing readable of the student is in a key, and the school is not named',async()=>{
 const net=cloud(),a=computer(net,'a',blank({customTasks:[own('1','Secret plan')]}));await a.w.turn('on');const all=JSON.stringify(net.data);for(const w of ['school','instructure','Secret',':42'])assert.ok(!all.includes(w),w);
});
test('a refused write is tried again later, the change stays here',async()=>{
 const net=cloud(),a=computer(net,'a',blank());await a.w.turn('on');net.fail='This request exceeds the MAX_WRITE_OPERATIONS_PER_MINUTE quota.';a.data={...a.data,customTasks:[own('1','One')]};
 assert.match(await a.go(),/^later/);assert.equal((await a.w.state()).state,'later');assert.equal(a.alarms[0].delayInMinutes,1);await a.go();assert.equal(a.alarms[1].delayInMinutes,2);
 net.fail=null;assert.equal(await a.go(),'sent');assert.equal((await a.w.state()).state,'ok');assert.equal(a.data.customTasks.length,1);
});
test('refused for a long time, the worker put to sleep between: the tries come further apart; one that passes starts the count again, each account its own',async()=>{
 const net=cloud(),a=computer(net,'a',blank({customTasks:[own('1','One')]}));await a.w.turn('on');const again=()=>W.create({chrome:a.chrome,now:()=>a.clock.at,writes:()=>({run:(k,fn)=>fn()}),storage:()=>S,random:()=>'z',machine:()=>({userAgent:'Chrome/150'})});
 net.fail='no room';a.data=blank({customTasks:[own('1','Two')]});a.alarms.length=0;for(let i=0;i<8;i++)assert.match(await again().go(KEY),/^later/);assert.deepEqual(a.alarms.map(x=>x.delayInMinutes),[1,2,4,8,16,32,32,32]);
 const other=KEY.replace(/42$/,'43');a.local[other]=blank({customTasks:[own('9','Nine')]});a.alarms.length=0;await again().go(other);assert.equal(a.alarms[0].delayInMinutes,1);
 net.fail=null;assert.equal(await again().go(KEY),'sent');net.fail='busy';a.alarms.length=0;a.data=blank({customTasks:[own('1','Three')]});await again().go(KEY);await again().go(other);assert.deepEqual(a.alarms.map(x=>x.delayInMinutes),[1,2]);
 const gone=[];a.chrome.alarms.clear=n=>gone.push(n);await a.w.turn('off');assert.equal(gone.length,2,'off: no alarm waits');
});
test('a newer version there: this one neither reads nor writes',async()=>{
 const net=cloud(),a=computer(net,'a',blank({customTasks:[own('1','One')]}));await a.w.turn('on');const k=Object.keys(net.data).find(x=>/:t\d+$/.test(x));net.data[k]={s:2,z:'??'};const before=JSON.stringify(net.data);
 a.data={...a.data,customTasks:[own('1','Changed')]};assert.equal(await a.go(),'newer');assert.equal(JSON.stringify(net.data),before);assert.equal(a.data.customTasks[0].name,'Changed');assert.equal((await a.w.state()).state,'newer');
});
test('a broken part is written again from here, never taken in',async()=>{
 const net=cloud(),a=computer(net,'a',blank({customTasks:[own('1','One')]}));await a.w.turn('on');const k=Object.keys(net.data).find(x=>/:t\d+$/.test(x)),good=net.data[k];net.data[k]={s:1,z:'AAAA'};
 assert.equal(await a.go(),'sent');assert.deepEqual(net.data[k],good);assert.equal(a.data.customTasks[0].name,'One');
});
test('another account of the same browser is left alone',async()=>{
 const net=cloud(),a=computer(net,'a',blank({customTasks:[own('1','One')]}));await a.w.turn('on');const id=M.account('https://school.instructure.com','43');net.data[`chs1:${id}:t1`]={s:1,z:'kept'};
 await a.go();assert.equal(net.data[`chs1:${id}:t1`].z,'kept');assert.equal(a.data.customTasks.length,1);
});
test('very long notes and a huge year stay inside the browser\'s room; plans go first and the row can say what stays here',async()=>{
 let seed=5;const R=()=>(seed=(seed*48271)%2147483647)/2147483647,W=n=>Array.from({length:n},()=>Math.floor(R()*1e9).toString(36)).join(' ');
 const tasks={};for(let i=0;i<700;i++)tasks[String(500000+i)]={progress:'done',plannedDate:'2026-12-23',notes:i%9?'':W(i===9?2500:60)};
 const cards=Array.from({length:900},(_,i)=>({id:'rc-'+String(i).padStart(5,'0'),c:'7001',f:W(6),b:W(12)}));
 const net=cloud(),a=computer(net,'a',blank({tasks,settings:{reviewDecks:{version:1,cards}}})),b=computer(net,'b',blank());await a.w.turn('on');const s=await a.w.state();assert.equal(s.state,'ok');assert.ok(s.short.includes('cards'));
 await b.w.turn('on');assert.equal(Object.values(b.data.tasks).filter(t=>t.progress==='done').length,700,'every plan arrived');assert.equal(Object.keys(a.data.tasks).length,700);assert.equal(a.data.settings.reviewDecks.cards.length,900);assert.equal(a.data.tasks['500009'].notes.length>10000,true);
});
test('back from an older version that did not know the cards: they come back, and nothing is deleted elsewhere',async()=>{
 const cards={version:1,cards:[{id:'rc-aaaa',c:'7001',f:'ser',b:'to be'}]},net=cloud(),a=computer(net,'a',blank({settings:{reviewDecks:cards},customTasks:[own('1','One')]})),b=computer(net,'b',blank());
 await a.w.turn('on');await b.w.turn('on');assert.equal(b.data.settings.reviewDecks.cards.length,1);
 a.version='5.0';a.data=blank({customTasks:[own('1','One'),own('2','Two')]});await a.go();await b.go();
 for(const c of [a,b]){assert.equal(c.data.settings.reviewDecks.cards.length,1);assert.equal(c.data.customTasks.length,2);}
 a.data=blank({settings:{reviewDecks:cards},customTasks:[own('2','Two')]});await a.go();await b.go();assert.deepEqual(b.data.customTasks.map(t=>t.name),['Two'],'the same version again: a deletion is a deletion');
});
test('off here stops this computer; "everywhere" clears the browser account and stops the other one too',async()=>{
 const net=cloud(),a=computer(net,'a',blank({customTasks:[own('1','One')]})),b=computer(net,'b',blank());await a.w.turn('on');b.clock.at+=1000;await b.w.turn('on');
 await a.w.turn('off');a.data={...a.data,customTasks:[]};assert.equal(await a.go(),'off');await b.go();assert.equal(b.data.customTasks.length,1);
 a.clock.at+=60000;await a.w.turn('on');a.clock.at+=60000;await a.w.turn('clear');assert.deepEqual(Object.keys(net.data).map(k=>k.split(':')[2]),['off']);
 b.clock.at+=200000;assert.equal(await b.go(),'off');assert.deepEqual(await b.w.state(),{on:false});assert.equal(b.data.customTasks.length,1,'what is on each computer stays there');
});
test('off and on again on one computer: what was changed or deleted meanwhile stays, and what the other one changed meanwhile comes',async()=>{
 const net=cloud(),start=blank({tasks:{501:{plannedDate:'2026-12-22',notes:'zero'}},customTasks:[own('1','Poster'),own('2','Essay')]}),a=computer(net,'a',start),b=computer(net,'b',start);await a.w.turn('on');await b.w.turn('on');await a.go();
 a.clock.at+=3600e3;a.data=blank({tasks:{501:{plannedDate:'2026-12-23',progress:'in-progress',estimate:30,notes:'zero'}},customTasks:[{...own('1','Poster'),dueAt:'2026-12-30T12:00:00.000Z'},own('2','Essay')]});await a.go();b.clock.at+=3700e3;await b.go();
 await a.w.turn('off');a.clock.at+=86400e3;b.clock.at+=86400e3;const writes=net.writes;
 a.data=blank({tasks:{501:{plannedDate:'2026-12-28',progress:'done',estimate:90,notes:'zero'}},customTasks:[{...own('1','Poster'),dueAt:'2027-01-04T12:00:00.000Z'}]});await a.w.changed({[KEY]:{}},'local');assert.equal(await a.go(),'off');assert.equal(net.writes,writes,'nothing is sent while it is off');
 b.data={...b.data,tasks:{501:{...b.data.tasks['501'],notes:'from the other one'}}};await b.go();a.clock.at+=60000;await a.w.turn('on');b.clock.at+=120000;await b.go();await a.go();
 for(const c of [a,b]){const t=c.data.tasks['501'];assert.deepEqual([t.plannedDate,t.progress,t.estimate,t.notes],['2026-12-28','done',90,'from the other one']);assert.deepEqual(c.data.customTasks.map(x=>[x.name,x.dueAt]),[['Poster','2027-01-04T12:00:00.000Z']]);}
});
test('off and on again: this computer keeps its name mark, so neither it nor the other one sees it twice',async()=>{
 const net=cloud(),a=computer(net,'a',blank()),b=computer(net,'b',blank());await a.w.turn('on');await b.w.turn('on');const marks=()=>Object.keys(net.data).filter(k=>/:@/.test(k)).length;assert.equal(marks(),2);
 for(let i=0;i<3;i++){await a.w.turn('off');a.clock.at+=86400e3;await a.w.turn('on');}assert.equal(marks(),2);await b.go();assert.equal((await a.w.state()).others.length,1);assert.equal((await b.w.state()).others.length,1);
});
test('cleared everywhere while this one was off: turned on again it starts anew and stays on; one that is on still stops',async()=>{
 const net=cloud(),start=blank({customTasks:[own('1','One')]}),a=computer(net,'a',start),b=computer(net,'b',start),c=computer(net,'c',start);for(const x of [a,b,c])await x.w.turn('on');
 await a.w.turn('off');a.data=blank({customTasks:[own('2','Two')]});b.clock.at+=60000;await b.w.turn('clear');assert.ok(!Object.keys(b.local).some(k=>k.startsWith('reserve:sync')),'clearing forgets what was agreed on');assert.equal((await a.w.turn('on')).on,true,'the very same second');assert.equal((await a.w.state()).state,'ok');assert.equal(await a.go(),'same');
 assert.equal(await c.go(),'off');assert.equal((await c.w.state()).on,false);await c.w.turn('on');await a.go();for(const x of [a,c])assert.deepEqual(x.data.customTasks.map(t=>t.name).sort(),['One','Two'],'after a clearing nothing counts as deleted');
});
test('turned off while a round is under way: what it had not sent yet is not sent',async()=>{
 const net=cloud(),a=computer(net,'a',blank({customTasks:[own('1','One')]}));await a.w.turn('on');a.clock.at+=60000;a.data=blank({customTasks:[own('1','One, changed')]});const n=net.writes;let off=null;
 const get=a.chrome.storage.sync.get;a.chrome.storage.sync.get=async k=>{const v=await get(k);if(!off){off=a.w.turn('off');await new Promise(r=>setImmediate(r));}return v;};
 await a.go();assert.deepEqual(await off,{on:false});assert.equal(net.writes,n);a.clock.at+=60000;await a.w.turn('on');assert.ok(net.writes>n);const b=computer(net,'b',blank());b.clock.at+=130000;await b.w.turn('on');assert.deepEqual(b.data.customTasks.map(t=>t.name),['One, changed']);
});
const long=(n,seed=7)=>Array.from({length:n},()=>Math.floor((seed=(seed*48271)%2147483647)/2147483647*1e9).toString(36)).join(' ').slice(0,20000),parts=net=>Object.keys(net.data).filter(k=>/:[a-z]\d*$/.test(k));
const both=async(data,net=cloud())=>{const a=computer(net,'a',data),b=computer(net,'b',data);await a.w.turn('on');await b.w.turn('on');await a.go();return {net,a,b};};
test('stopped right after its data was written: what came from the other computer is not taken for a change made here',async()=>{
 const {a,b,net}=await both(blank({tasks:{501:{notes:'zero'}}}));a.data=blank({tasks:{501:{notes:'one'}}});await a.go();
 b.local.__calls=[];b.clock.at+=5000;let n=0;b.local.__stop=()=>++n>1;await b.go();assert.equal(b.data.tasks['501'].notes,'one');const docKey=Object.keys(b.local).find(k=>/^reserve:sync:/.test(k));assert.deepEqual(b.local.__calls[0].sort(),[KEY,docKey].sort(),'one write holds both');b.local.__stop=null;
 a.clock.at+=60000;a.data=blank({tasks:{501:{notes:'two'}}});await a.go();b.clock.at+=120000;await b.go();await a.go();for(const c of [a,b])assert.equal(c.data.tasks['501'].notes,'two');
});
test('a change counts from when it was made, not from when it was sent',async()=>{
 const {a,b}=await both(blank({tasks:{501:{notes:'zero'}}}));a.data=blank({tasks:{501:{notes:'old'}}});await a.w.changed({[KEY]:{}},'local');
 b.clock.at+=2000;b.data=blank({tasks:{501:{notes:'new'}}});await b.w.changed({[KEY]:{}},'local');await b.go();a.clock.at+=5000;await a.go();await b.go();for(const c of [a,b])assert.equal(c.data.tasks['501'].notes,'new');
});
test('a note too long to send stays where it was written, and the two computers come to rest',async()=>{
 const {a,b,net}=await both(blank({tasks:{501:{notes:'short'}}}));a.clock.at+=60000;const text=long(4000);assert.ok(text.length>15000);a.data=blank({tasks:{501:{notes:text,progress:'done'}}});
 await a.go();b.clock.at+=70000;await b.go();await a.go();await b.go();const n=net.writes;for(let i=0;i<3;i++){assert.equal(await a.go(),'same');assert.equal(await b.go(),'same');}assert.equal(net.writes,n);
 assert.equal(a.data.tasks['501'].notes,text);assert.equal(b.data.tasks['501'].notes,'short');assert.equal(b.data.tasks['501'].progress,'done');assert.deepEqual((await a.w.state()).short,['plans']);
 b.clock.at+=60000;b.data=blank({tasks:{501:{notes:'written anew',progress:'done'}}});await b.go();await a.go();assert.equal(a.data.tasks['501'].notes,'written anew');assert.deepEqual((await a.w.state()).short,[]);
});
test('values of the wrong kind from another computer are cleaned or left out, the rest still comes',async()=>{
 const {a,b,net}=await both(blank({customTasks:[own('1','One')]}));const k=M.partKey(M.account('https://school.instructure.com','42'),M.part('t:501')),there=net.data[k]?await a.w.open(net.data[k].z):{};
 net.data[k]={s:1,z:await a.w.squeeze(M.text({...there,'t:501':{u:M.seconds(T0)+9,v:{notes:42,progress:'done'}},'t:502':{u:M.seconds(T0)+9,v:{progress:{odd:1},plannedDate:'soon'}}}))};
 b.clock.at+=60000;assert.notEqual(await b.go(),'refused');assert.equal(b.data.tasks['501'].progress,'done');assert.ok(!b.data.tasks['501'].notes);assert.equal(b.data.customTasks.length,1);clean(b.data);
});
test('three hundred materials and one more on each computer: neither is refused, plans still pass',async()=>{
 const pin=n=>({id:'pin-'+n,courseId:'7001',title:'P'+n,url:'https://school.instructure.com/courses/7001/files/'+n}),pins=(n,...more)=>[...Array.from({length:n},(_,i)=>pin(1000+i)),...more.map(pin)];
 const {a,b}=await both(blank({resourcePins:pins(299)}));assert.equal(a.data.resourcePins.length,299);a.clock.at+=60000;b.clock.at+=60000;a.data={...a.data,resourcePins:pins(299,1)};b.data={...b.data,resourcePins:pins(299,2),tasks:{501:{notes:'passes'}}};
 for(let i=0;i<3;i++)for(const c of [a,b])assert.notEqual(await c.go(),'refused');for(const c of [a,b])assert.equal(c.data.resourcePins.length,300);assert.equal(a.data.tasks['501'].notes,'passes');
 assert.ok(a.data.resourcePins.some(p=>p.id==='pin-1'));assert.ok(b.data.resourcePins.some(p=>p.id==='pin-2'));assert.equal(await a.go(),'same');assert.equal(await b.go(),'same');
});
test('a part that has become empty is taken out of the browser account',async()=>{
 const {a,b,net}=await both(blank({customTasks:[own('1','One')]}));const n=parts(net).length;assert.ok(n>0);a.clock.at+=60000;a.data=blank();await a.go();await b.go();assert.equal(b.data.customTasks.length,0);assert.equal(parts(net).length,n,'the deletion is told');
 a.clock.at+=95*86400e3;assert.equal(await a.go(),'sent','only its own name mark');assert.equal(parts(net).length,n);a.clock.at+=30*86400e3;assert.equal(await a.go(),'sent');assert.equal(parts(net).length,0);b.clock.at+=125*86400e3;await b.go();assert.equal(parts(net).length,0);assert.equal(b.data.customTasks.length,0);
});
test('cleared everywhere while another computer was sending: what it still puts there is not read by the next one, whatever the clocks say',async()=>{
 const {a,b,net}=await both(blank({customTasks:[own('1','One')]}));const late=Object.fromEntries(parts(net).map(k=>[k,net.data[k]]));a.clock.at-=5*86400e3;await a.w.turn('clear');Object.assign(net.data,late);
 const c=computer(net,'c',blank());await c.w.turn('on');await c.go();assert.equal(c.data.customTasks.length,0);assert.equal(await b.go(),'off','an older clock on the computer that cleared does not matter');assert.equal(b.data.customTasks.length,1);
 await b.w.turn('on');await c.go();assert.equal(c.data.customTasks.length,1,'turned on again there: from now on it counts');assert.deepEqual((await b.w.state()).on,true);
});
test('a worker put to sleep before its turn is woken by the alarm; at rest there is none',async()=>{
 const {a}=await both(blank());let cleared=0;a.chrome.alarms.clear=()=>{cleared++;};a.alarms.length=0;await a.w.changed({[KEY]:{}},'local');assert.deepEqual(a.alarms,[{delayInMinutes:1}]);await a.w.changed({[KEY]:{}},'local');assert.equal(a.alarms.length,1);
 await a.w.changed({other:{}},'local');assert.equal(a.alarms.length,1);
});
test('an older edit stays older although something else is changed here before it is sent',async()=>{
 const {a,b}=await both(blank({tasks:{501:{notes:'zero'}}}));a.clock.at+=1000;b.clock.at+=2000;a.data=blank({tasks:{501:{notes:'older'}}});await a.w.changed({[KEY]:{}},'local');
 b.data=blank({tasks:{501:{notes:'newer'}}});await b.w.changed({[KEY]:{}},'local');await b.go();a.clock.at+=2500;a.data=blank({tasks:{501:{notes:'older',pinned:true}}});await a.w.changed({[KEY]:{}},'local');await a.go();await b.go();
 for(const c of [a,b]){assert.equal(c.data.tasks['501'].notes,'newer');assert.equal(c.data.tasks['501'].pinned,true);}
});
test('after a change of version a save alone deletes nothing: the kept things come back first',async()=>{
 const cards={version:1,cards:[{id:'rc-aaaa',c:'7001',f:'ser',b:'to be'}]},{a,b}=await both(blank({settings:{reviewDecks:cards}}));a.version='5.0';a.clock.at+=60000;a.data=blank({customTasks:[own('1','One')]});
 await a.w.changed({[KEY]:{}},'local');await a.go();await b.go();for(const c of [a,b]){assert.equal(c.data.settings.reviewDecks.cards.length,1);assert.equal(c.data.customTasks.length,1);}
});
// the worker as it runs: its events, its timers held until time passes
function running(c){
 const L={},ev=name=>({addListener:fn=>{L[name]=fn;}}),due=[];Object.assign(c.chrome.runtime,{onInstalled:ev('installed'),onStartup:ev('startup'),onMessage:ev('message')});c.chrome.storage.onChanged=ev('changed');c.chrome.alarms.onAlarm=ev('alarm');
 let turn=Promise.resolve();const queue={run:(k,fn)=>{const mine=turn.catch(()=>{}).then(fn);turn=mine;return mine;}};
 // (until nothing is under way any more: the squeezing of a part is done on another thread, and takes its time on a busy computer)
 const drain=async()=>{for(let mine=null;mine!==turn;){mine=turn;await mine.catch(()=>{});for(let i=0;i<60;i++)await new Promise(r=>setImmediate(r));}};
 let rounds=0;const all=c.chrome.storage.sync.get;c.chrome.storage.sync.get=async k=>{rounds++;return all(k);};
 const w=W.create({chrome:c.chrome,now:()=>c.clock.at,writes:()=>queue,storage:()=>S,random:()=>'later',timer:(fn,ms)=>due.push({at:c.clock.at+ms,fn}),machine:()=>({userAgent:'Chrome/150'})});w.listen();
 return {L,w,drain,get rounds(){return rounds;},async pass(ms){await drain();const end=c.clock.at+ms;for(;;){due.sort((a,b)=>a.at-b.at);if(!due.length||due[0].at>end)break;const t=due.shift();c.clock.at=Math.max(c.clock.at,t.at);t.fn();await drain();}c.clock.at=end;await drain();}};
}
test('the first change after an update of the extension stays: a deleted task, a tick taken away, a day cleared',async()=>{
 const start=blank({tasks:{501:{progress:'done'},502:{plannedDate:'2026-12-28'}},customTasks:[own('1','One'),own('2','Two')]}),after=blank({tasks:{501:{},502:{}},customTasks:[own('1','One')]});
 for(const order of [['installed'],['installed','startup'],['startup','installed']]){
  const {a,b,net}=await both(start);await b.go();a.version='4.7';a.clock.at+=86400e3;b.clock.at+=86400e3;const r=running(a),n=net.writes,was=r.rounds;for(const e of order)r.L[e]?.({reason:'update',previousVersion:'4.6'});
  await r.pass(100);assert.ok(r.rounds>was,'at once');await r.pass(6000);assert.equal(r.rounds,was+1,order+': one round');assert.ok(net.writes<=n+1,'at most its own name mark is written');
  a.data=after;r.L.changed({[KEY]:{}},'local');await r.pass(6000);b.clock.at+=60000;await b.go();
  for(const c of [a,b]){assert.deepEqual(c.data.customTasks.map(t=>t.name),['One'],order.join());assert.notEqual(c.data.tasks['501']?.progress,'done');assert.equal(c.data.tasks['502']?.plannedDate||'','');}
 }
});
test('an update while the switch is off, or on a computer that never had it on: nothing goes to the browser account, and what is deleted after it stays deleted',async()=>{
 const never=computer(cloud(),'n',blank({customTasks:[own('1','One')]})),q=running(never);q.L.installed?.({reason:'install'});await q.pass(70000);assert.equal(q.rounds,0);assert.deepEqual(Object.keys(never.local).filter(k=>k.startsWith('reserve:sync')),[]);
 const {a,b,net}=await both(blank({tasks:{501:{progress:'done'}},customTasks:[own('1','One'),own('2','Two')]}));await a.w.turn('off');a.version='4.7';const r=running(a),n=net.writes,was=r.rounds;r.L.installed?.({reason:'update'});r.L.startup();await r.pass(70000);
 assert.equal(r.rounds,was);assert.equal(net.writes,n);a.clock.at+=86400e3;b.clock.at+=86500e3;a.data=blank({tasks:{501:{}},customTasks:[own('1','One')]});r.L.changed({[KEY]:{}},'local');await r.pass(6000);assert.equal(net.writes,n);
 await a.w.turn('on');await b.go();for(const c of [a,b]){assert.deepEqual(c.data.customTasks.map(t=>t.name),['One']);assert.notEqual(c.data.tasks['501']?.progress,'done');}
});
test('an update that brings back a kind the version before did not know: the kept things come back, as before',async()=>{
 const cards={version:1,cards:[{id:'rc-aaaa',c:'7001',f:'ser',b:'to be'}]},{a,b}=await both(blank({settings:{reviewDecks:cards},customTasks:[own('1','One')]}));for(const off of [false,true]){
  if(off)await a.w.turn('off');a.version+='x';a.clock.at+=60000;b.clock.at+=60000;a.data=blank({customTasks:[own('1','One')]});const r=running(a);r.L.installed?.({reason:'update'});await r.pass(6000);if(off)await a.w.turn('on');await b.go();await a.go();
  for(const c of [a,b])assert.equal(c.data.settings.reviewDecks.cards.length,1,off?'off':'on');
 }
});
test('back from an older version that never looked: what it left out is not deleted, although this version is the one that looked last',async()=>{
 const cards={version:1,cards:[{id:'rc-aaaa',c:'7001',f:'ser',b:'to be'}]},{a,b}=await both(blank({settings:{reviewDecks:cards},customTasks:[own('1','One')]}));a.clock.at+=60000;b.clock.at+=60000;a.data=blank({customTasks:[own('1','One')]});
 const r=running(a);r.L.installed?.({reason:'update',previousVersion:'4.5'});await r.pass(6000);await a.go();await b.go();for(const c of [a,b])assert.equal(c.data.settings.reviewDecks?.cards.length,1);
 a.data={...a.data,settings:{...a.data.settings,reviewDecks:{version:1,cards:[]}}};r.L.installed?.({reason:'update',previousVersion:'4.6'});r.L.changed({[KEY]:{}},'local');await r.pass(6000);await b.go();assert.equal(b.data.settings.reviewDecks.cards.length,0,'the same version loaded again is no update');
});
test('a line being written while the switch is turned off does not turn it on again',async()=>{
 const {a}=await both(blank({customTasks:[own('1','One')]}));a.clock.at+=60000;a.data=blank({customTasks:[own('2','Two')]});const running=a.go(),off=a.w.turn('off');await running;assert.deepEqual(await off,{on:false});await new Promise(r=>setTimeout(r,5));assert.deepEqual(await a.w.state(),{on:false});
 assert.ok(!('reserve:sync' in a.local));assert.equal((await a.w.state()).on,false);
});
test('clearing that stops half way: this computer and the other one both find it and stop',async()=>{
 const {a,b,net}=await both(blank({customTasks:[own('1','One')]}));a.chrome.storage.local.remove=async()=>{throw Error('stopped');};await assert.rejects(a.w.turn('clear'));assert.equal(parts(net).length,0);
 a.chrome.storage.local.remove=async k=>{for(const x of [].concat(k))delete a.local[x];};assert.equal(await a.go(),'off');assert.equal(await b.go(),'off');assert.equal(parts(net).length,0);for(const c of [a,b])assert.equal(c.data.customTasks.length,1);
});
test('a part of before the last clearing is taken away when it is found; one of a clearing not yet heard of is left',async()=>{
 const {a,b,net}=await both(blank({customTasks:[own('1','One')]})),late=Object.fromEntries(parts(net).map(k=>[k,net.data[k]]));await a.w.turn('clear');await b.go();await a.w.turn('on');const now_=parts(net).map(k=>[k,net.data[k]]);
 const other=Object.keys(late)[0].replace(/:t\d+$/,':m3');net.data[other]=Object.values(late)[0];a.clock.at+=60000;await a.go();assert.ok(!net.data[other]);for(const[k,v]of now_)assert.deepEqual(net.data[k],v);
});
test('random days on three computers through the whole worker: stops half way, refused writes, wrong clocks. All end the same, at rest, and the newest change stands',async()=>{
 let seed=461222;const R=n=>(seed=(seed*48271)%2147483647)%n;let stops=0,fails=0;
 for(let round=0;round<60;round++){
  const net=cloud(),start=blank({tasks:{501:{notes:'zero'}},customTasks:[own('q','Q')]}),all=['a','b','c'].map((n,i)=>{const c=computer(net,n,R(2)?start:blank());c.clock.at+=[0,R(240)-120,R(240)-120][i]*1000;return c;}),last={};
  for(const c of all)await c.w.turn('on');for(const c of all)await c.go();for(const c of all)await c.go();
  for(let s=0;s<14;s++){
   const step=(300+R(20000))*1000;for(const c of all)c.clock.at+=step;const c=all[R(3)],d=c.data,id=String(501+R(2)),what=R(5),mark=round+'.'+s;
   if(what<2){c.data={...d,tasks:{...d.tasks,[id]:{...d.tasks[id],notes:'note '+mark}}};last[id]='note '+mark;}
   else if(what===2){c.data={...d,customTasks:[...d.customTasks,own('n'+round+'-'+s,'New '+mark)]};last['local-n'+round+'-'+s]='New '+mark;}
   else if(d.customTasks.length){const x=d.customTasks[R(d.customTasks.length)],gone=what===3;c.data={...d,customTasks:d.customTasks.flatMap(t=>t.id!==x.id?[t]:gone?[]:[{...t,name:'Edited '+mark}])};last[x.id]=gone?null:'Edited '+mark;}
   await c.w.changed({[KEY]:{}},'local');
   const g=all[R(3)],how=R(4);if(how===0){net.fail='busy';fails++;}if(how===1){let n=R(3);stops++;g.local.__stop=()=>n--<=0;}
   await g.go().catch(()=>{});net.fail=null;for(const x of all)x.local.__stop=null;
  }
  for(let k=0;k<4;k++)for(const c of all){for(const x of all)x.clock.at+=1000;assert.notEqual((await c.go()).slice(0,5),'later');}
  const n=net.writes;for(const c of all)assert.equal(await c.go(),'same',`round ${round}: at rest`);assert.equal(net.writes,n);
  const words=all.map(c=>M.text(M.records(c.data)));assert.equal(words[0],words[1],'round '+round);assert.equal(words[1],words[2],'round '+round);
  const D=all[R(3)].data;for(const[k,v]of Object.entries(last))assert.equal(/^\d/.test(k)?D.tasks[k]?.notes:D.customTasks.find(t=>t.id===k)?.name??null,v,`round ${round}: the newest ${k} stands`);
 }
 assert.ok(stops>100&&fails>100);
});
