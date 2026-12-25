const {test}=require('node:test');
const assert=require('node:assert/strict');
const {createSession}=require('../extension/session.js');
const user={id:'7'};
const snapshot=(age=0)=>({user,origin:'https://school.instructure.com',courses:[],assignments:[],fetchedAt:new Date(Date.now()-age).toISOString()});
const deferred=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b;});return {promise,resolve,reject};};

test('suspending a session prevents an old refresh from rendering or committing cached coursework',async()=>{
 const later=deferred();let shown=0,writes=0;
 const session=createSession({client:{profile:async()=>user,loadSnapshot:()=>later.promise},createStore:()=>({load:async()=>{},readCache:async()=>snapshot(),writeCache:async()=>writes++,destroy(){}}),onSnapshot:()=>shown++});
 await session.start();const pending=session.refresh();session.suspend();later.resolve(snapshot());await pending;
 assert.equal(shown,1);assert.equal(writes,0);session.destroy();
});

test('a suspended session can revalidate the same account without losing its preference store',async()=>{
 let profiles=0,loads=0,destroyed=0;
 const session=createSession({client:{profile:async()=>{profiles++;return user;},loadSnapshot:()=>{throw Error('fresh cache');}},createStore:()=>({load:async()=>loads++,readCache:async()=>snapshot(),destroy:()=>destroyed++}),onSnapshot:()=>{}});
 await session.start();session.suspend();assert.equal(await session.verify(),true);
 assert.equal(profiles,2);assert.equal(loads,2);assert.equal(destroyed,0);session.destroy();
});

test('a resume verification invalidated by another suspension cannot authorize the old view',async()=>{
 const check=deferred();let profiles=0,loads=0;
 const session=createSession({client:{profile:()=>++profiles===1?Promise.resolve(user):check.promise,loadSnapshot:()=>{throw Error('fresh cache');}},createStore:()=>({load:async()=>loads++,readCache:async()=>snapshot(),destroy(){}}),onSnapshot:()=>{}});
 await session.start();session.suspend();const resume=session.verify();session.suspend();check.resolve(user);
 assert.notEqual(await resume,true);assert.equal(loads,1);session.destroy();
});

test('returning to a suspended stale view restarts its interrupted refresh without waiting to reopen',async()=>{
 const first=deferred(),second=deferred();let fetches=0,shown=0,writes=0;
 const session=createSession({client:{profile:async()=>user,loadSnapshot:()=>++fetches===1?first.promise:second.promise},createStore:()=>({load:async()=>{},readCache:async()=>snapshot(600000),writeCache:async()=>writes++,destroy(){}}),onSnapshot:()=>shown++});
 const start=session.start();await new Promise(setImmediate);session.suspend();first.resolve(snapshot());await start;
 assert.equal(shown,1);assert.equal(writes,0);
 assert.equal(await session.verify(),true,'the fresh identity permits reopening before the course refresh returns');
 assert.equal(fetches,2,'the aborted refresh must not leave coursework permanently stale');
 second.resolve(snapshot());await new Promise(setImmediate);assert.equal(shown,2);assert.equal(writes,1);session.destroy();
});
function fixture(cached,network){const events=[];let reads=0,writes=0,destroyed=0;const store={load:async()=>{},readCache:async()=>{reads++;return cached;},writeCache:async()=>{writes++;},destroy:()=>destroyed++};const client={profile:async()=>user,loadSnapshot:network};const session=createSession({client,createStore:()=>store,onSnapshot:(value,s,meta)=>events.push({value,s,meta}),onStatus:()=>{},onError:()=>{}});return {session,events,client,get reads(){return reads;},get writes(){return writes;},get destroyed(){return destroyed;}};}
test('fresh account-verified cache renders without downloading every course again',async()=>{let fetches=0;const f=fixture(snapshot(),async()=>{fetches++;return snapshot();});await f.session.start();assert.equal(f.events.length,1);assert.equal(f.events[0].meta.stale,false);assert.equal(fetches,0);assert.equal(f.reads,1);f.session.destroy();});

test('local startup diagnostics cannot disrupt authenticated cached rendering',async()=>{
 let shown=0,observed=0;
 const session=createSession({client:{profile:async()=>user,loadSnapshot:()=>{throw Error('Fresh cache should not download');}},createStore:()=>({load:async()=>{},readCache:async()=>snapshot(),destroy(){}}),
  onTiming:()=>{observed++;throw Error('diagnostics unavailable');},onSnapshot:()=>shown++,onError:error=>{throw error;}});
 await session.start();assert.ok(observed>0);assert.equal(shown,1);session.destroy();
});
test('stale cache is shown before a slow background refresh completes',async()=>{const network=deferred(),f=fixture(snapshot(600000),()=>network.promise);const task=f.session.start();await new Promise(setImmediate);assert.equal(f.events.length,1);assert.equal(f.events[0].meta.stale,true);network.resolve(snapshot());await task;assert.equal(f.events.length,2);assert.equal(f.events[1].meta.stale,false);assert.equal(f.writes,1);f.session.destroy();});
test('identity must succeed before personal data or cached courses are read',async()=>{const f=fixture(snapshot(),async()=>snapshot());f.client.profile=async()=>{const e=Error('Signed out');e.code='auth';throw e;};await f.session.start();assert.equal(f.reads,0);assert.equal(f.events.length,0);f.session.destroy();});
test('account change during refresh clears displayed personal content',async()=>{const f=fixture(snapshot(),async()=>({...snapshot(),user:{id:'8'}}));let cleared=0;f.session.destroy();const session=createSession({client:f.client,createStore:()=>({load:async()=>{},readCache:async()=>snapshot(),writeCache:async()=>{throw Error('wrong account must not be cached');},destroy:()=>{}}),onSnapshot:()=>{},onStatus:()=>{},onError:(_e,{clear})=>{if(clear)cleared++;}});await session.start();await session.refresh();assert.equal(cleared,1);session.destroy();});
test('closing the page during refresh cannot render late data',async()=>{const network=deferred(),f=fixture(null,()=>network.promise);const task=f.session.start();await new Promise(setImmediate);f.session.destroy();network.resolve(snapshot());await task;assert.equal(f.events.length,0);assert.equal(f.writes,0);assert.equal(f.destroyed,1);});
test('overlapping refresh actions share one network refresh',async()=>{const network=deferred();let fetches=0;const f=fixture(snapshot(),()=>{fetches++;return network.promise;});await f.session.start();const first=f.session.refresh(),second=f.session.refresh();network.resolve(snapshot());await Promise.all([first,second]);assert.equal(fetches,1);f.session.destroy();});

test('prefetched identity overlaps account-scoped cache loading with a fresh verification, but cannot publish early',async()=>{
 const verifying=deferred(),events=[];let checks=0,loaded=0,reads=0,account;
 const session=createSession({prefetchedProfile:Promise.resolve({id:'7'}),client:{profile:()=>{checks++;return verifying.promise;},loadSnapshot:()=>{throw Error('Fresh cache should not download');}},createStore:({accountId})=>{account=accountId;return {load:async()=>{loaded++;},readCache:async()=>{reads++;return snapshot();},destroy(){}};},onSnapshot:(value)=>events.push(value),onError:error=>{throw error;}});
 const start=session.start();await new Promise(setImmediate);
 assert.equal(checks,1,'fresh profile verification begins when the session starts');
 assert.equal(account,'7');assert.equal(loaded,1);assert.equal(reads,1,'cache can load while verification is in flight');
 assert.equal(events.length,0,'private data cannot display from the early identity alone');
 verifying.resolve({id:'7'});await start;assert.equal(events.length,1);session.destroy();
});

test('account-scoped preferences and cached courses load concurrently, but both must finish before display',async()=>{
 const {createStore}=require('../extension/storage.js');
 const preferences=deferred(),cached=deferred(),verification=deferred(),reads=[],shown=[];
 const session=createSession({prefetchedProfile:Promise.resolve(user),client:{profile:()=>verification.promise,loadSnapshot:()=>{throw Error('Fresh cache should not download');}},
  createStore:({accountId})=>createStore({accountId,adapter:{read:key=>{reads.push(key);return key==='reserve:appearance'?Promise.resolve({theme:'light',motion:'gentle',nightArt:0,pet:true}):key.endsWith(':cache')?cached.promise:preferences.promise;},write:async()=>{}}}),
  onSnapshot:(value,store)=>shown.push({value,settings:store.get().settings}),onError:error=>{throw error;}});
 const start=session.start();
 try{
  await new Promise(setImmediate);
  assert.deepEqual(reads,['reserve:v1:https://school.instructure.com:7','reserve:v1:https://school.instructure.com:7:cache'],'a slow preference read must not delay starting the cache read');
  cached.resolve(snapshot());verification.resolve(user);await new Promise(setImmediate);assert.equal(shown.length,0,'verified courses must not appear with unloaded preferences');
  preferences.resolve({settings:{showGrades:true}});await start;
  assert.equal(shown.length,1);assert.equal(shown[0].settings.showGrades,true);
 }finally{session.destroy();preferences.resolve(null);cached.resolve(null);verification.resolve(user);}
});

test('account switch after an early profile cannot reveal the earlier account cache',async()=>{
 const verifying=deferred();let reads=0,shown=0,cleared=0;
 const session=createSession({prefetchedProfile:Promise.resolve({id:'7'}),client:{profile:()=>verifying.promise,loadSnapshot:()=>{throw Error('Must not fetch');}},createStore:({accountId})=>{assert.equal(accountId,'7');return {load:async()=>{},readCache:async()=>{reads++;return snapshot();},destroy(){}};},onSnapshot:()=>shown++,onError:(_error,{clear})=>{if(clear)cleared++;}});
 const start=session.start();await new Promise(setImmediate);assert.equal(reads,1);assert.equal(shown,0);
 verifying.resolve({id:'8'});await start;assert.equal(shown,0);assert.equal(cleared,1);session.destroy();
});

test('a failed early profile falls back to the current account check',async()=>{
 let calls=0,shown=0;
 const session=createSession({prefetchedProfile:Promise.reject(Error('Prepaint network unavailable')),client:{profile:async()=>{calls++;return user;},loadSnapshot:()=>{throw Error('Fresh cache should not download');}},createStore:()=>({load:async()=>{},readCache:async()=>snapshot(),destroy(){}}),onSnapshot:()=>shown++,onError:error=>{throw error;}});
 await session.start();assert.equal(calls,1);assert.equal(shown,1);session.destroy();
});

test('a slow prepaint request cannot delay a faster current profile or replace its account',async()=>{
 const early=deferred();let shown=0,account;
 const session=createSession({prefetchedProfile:early.promise,client:{profile:async()=>({id:'8'}),loadSnapshot:()=>{throw Error('Fresh cache should not download');}},createStore:({accountId})=>{account=accountId;return {load:async()=>{},readCache:async()=>({...snapshot(),user:{id:'8'}}),destroy(){}};},onSnapshot:()=>shown++,onError:error=>{throw error;}});
 await session.start();assert.equal(account,'8');assert.equal(shown,1);
 early.resolve({id:'7'});await new Promise(setImmediate);assert.equal(shown,1);session.destroy();
});

test('a recent partial snapshot is not refetched on every visit or tab return',async()=>{
 let fetches=0;const partial={...snapshot(10000),partial:true};
 const session=createSession({client:{profile:async()=>user,loadSnapshot:async()=>{fetches++;return snapshot();}},createStore:()=>({load:async()=>{},readCache:async()=>partial,writeCache:async()=>{},destroy(){}}),onSnapshot:()=>{}});
 await session.start();session.suspend();assert.equal(await session.verify(),true);await new Promise(setImmediate);
 assert.equal(fetches,0,'a course that keeps failing must not reload every course within the partial window');session.destroy();
});
test('an older partial snapshot still refreshes so failed courses are retried',async()=>{
 let fetches=0;const partial={...snapshot(120000),partial:true};
 const session=createSession({client:{profile:async()=>user,loadSnapshot:async()=>{fetches++;return snapshot();}},createStore:()=>({load:async()=>{},readCache:async()=>partial,writeCache:async()=>{},destroy(){}}),onSnapshot:()=>{}});
 await session.start();assert.equal(fetches,1);session.destroy();
});

// A read that did not come must not read as "no work": the real api.js client, the session and What's new's comparison, over
// a stand-in Canvas whose answers change between two visits.
function school(){
 const {createClient}=require('../extension/api.js'),answers={},soon=new Date(Date.now()+864e5).toISOString();
 const work=(course,id,name)=>({id,course_id:course,name,due_at:soon,published:true,submission:{user_id:'7',workflow_state:'unsubmitted'}});
 const rows={1:[work('1','11','Essay')],2:[work('2','21','Lab report'),work('2','22','Reading')]},quizzes={2:[{id:'501',title:'Practice quiz',quiz_type:'practice_quiz',due_at:soon,published:true}]};
 const reply=(status,body)=>({ok:status===200,status,headers:{get:n=>n==='content-type'?'application/json':''},text:async()=>JSON.stringify(body)});
 const client=()=>createClient({origin:'https://school.instructure.com',wait:async()=>{},fetchImpl:async url=>{
  const path=new URL(url).pathname,code=Object.entries(answers).find(([end])=>path.endsWith(end))?.[1];if(code==='network')throw TypeError('Failed to fetch');if(code)return reply(code,{errors:[{message:'no'}]});
  const m=/courses\/(\d+)\/(\w+)$/.exec(path);
  return reply(200,path.endsWith('/profile')?{id:'7'}:path==='/api/v1/courses'?[{id:'1',name:'English'},{id:'2',name:'Biology'}]:m?.[2]==='assignments'?rows[m[1]]:m?.[2]==='quizzes'?quizzes[m[1]]||[]:m?.[2]==='late_policy'?{late_policy:null}:[]);
 }});
 return {client,answers,rows,quizzes};
}
// (each visit is a page of its own, an hour after the last or as many as the step says: a new client, a new session, the saved copy)
async function visits(steps){
 const s=school(),seen=[],saved=[],said=[],News=require('../extension/whatsnew-model.js'),RealDate=Date;let news=null,at=Date.now()-240*36e5;
 // (the clock of the pages: api.js and session.js date a look by it)
 globalThis.Date=class extends RealDate{constructor(...a){super(...(a.length?a:[at]));}static now(){return at;}};
 try{for(const step of steps){
  for(const key of Object.keys(s.answers))delete s.answers[key];at+=(step(s)||1)*36e5;const lines=[];
  const session=createSession({client:s.client(),onStatus:text=>lines.push(text),onSnapshot:(v,_store,{stale})=>{if(!stale)seen.push(v);},
   createStore:()=>({load:async()=>{},readCache:async()=>saved.at(-1)??null,writeCache:async v=>{saved.push(JSON.parse(JSON.stringify(v)));},destroy(){}})});
  await session.start();session.destroy();said.push(lines.at(-1));
  news=News.observe(news,News.fromSnapshot(seen.at(-1)));
 }}finally{globalThis.Date=RealDate;}
 return {seen,saved,said,ids:v=>v.assignments.map(a=>a.id).sort().join(),news:News.rows(news).map(r=>r.kind+' '+r.title)};
}
const none=()=>{},full='11,21,22,quiz-501';
test('a course that did not load this time keeps the work it had, on the page and in the saved copy that alerts read',async()=>{
 for(const answer of [500,503,429,'network']){
  const v=await visits([none,s=>{s.answers['/2/assignments']=answer;},none]);
  assert.equal(v.ids(v.seen[1]),full,String(answer));assert.equal(v.ids(v.saved[1]),full);
  assert.equal(v.seen[1].partial,true,'marked inside, so the next visit asks again');assert.deepEqual(v.seen[1].errors.map(e=>[e.courseId,e.kept,e.keptFrom]),[['2',true,v.seen[0].fetchedAt]]);
  assert.equal(v.said[1],'','nothing is missing, so nothing is said');assert.deepEqual(v.news,[],'nothing is new');
 }
});
test('a course that has not loaded for a day is spoken of again, and still keeps its work',async()=>{
 const down=hours=>s=>{s.answers['/2/assignments']=500;return hours;},v=await visits([none,down(5),down(18),down(2),none]);
 assert.deepEqual(v.seen.map(x=>x.errors[0]?.kept),[undefined,true,true,undefined,undefined]);
 assert.deepEqual(v.seen.slice(1,4).map(x=>[x.errors[0].keptFrom,v.ids(x)]),Array(3).fill([v.seen[0].fetchedAt,full]));
 assert.match(v.said[3],/Some courses could not refresh/);assert.equal(v.said[2],'');assert.equal(v.said[4],'');
});
test('Tools on a Canvas page hands its own Refresh the work it had',()=>{
 assert.match(require('node:fs').readFileSync(require.resolve('../extension/native-tools.js'),'utf8'),/loadSnapshot\(\{user:expected\.user,last:expected\.snapshot\}\)/);
});
test('a quiz list that did not load this time keeps its quizzes, and they are not "New work" when it is back',async()=>{
 for(const answer of [500,429,'network']){
  const v=await visits([none,s=>{s.answers['/2/quizzes']=answer;},none]);
  assert.equal(v.ids(v.seen[1]),full,String(answer));assert.equal(v.seen[1].partial,false);assert.deepEqual(v.news,[]);assert.equal(v.ids(v.seen[2]),full);
 }
});
test('work that Canvas really took away goes, also while another course did not load',async()=>{
 const refused=await visits([none,s=>{s.answers['/2/assignments']=403;}]);assert.equal(refused.ids(refused.seen[1]),'11','a refused course keeps nothing');
 const noQuizzes=await visits([none,s=>{s.answers['/2/quizzes']=404;}]);assert.equal(noQuizzes.ids(noQuizzes.seen[1]),'11,21,22');
 const deleted=await visits([none,s=>{s.answers['/1/assignments']=500;s.rows[2]=s.rows[2].slice(0,1);}]);assert.equal(deleted.ids(deleted.seen[1]),'11,21,quiz-501','the deleted reading is gone, the essay is kept');
 const first=await visits([s=>{s.answers['/2/assignments']=500;},s=>{s.answers['/2/assignments']=500;}]);
 for(const i of [0,1]){assert.equal(first.ids(first.seen[i]),'11','a first visit has nothing to keep');assert.equal(first.seen[i].errors[0].kept,undefined);assert.match(first.said[i],/Some courses could not refresh/);}
});
test('quizzes that come later than their course on the first visits are no news; one put up after that is',async()=>{
 const quizless=s=>{s.answers['/2/quizzes']=500;};
 const v=await visits([quizless,quizless,none]);assert.equal(v.ids(v.seen[1]),'11,21,22');assert.equal(v.ids(v.seen[2]),full);assert.deepEqual(v.news,[]);
 const later=await visits([quizless,none,s=>{s.quizzes[2].push({id:'502',title:'Unit survey',quiz_type:'survey',published:true});}]);assert.deepEqual(later.news,['work Unit survey']);
});
test('Home names a course only when something of it is missing, or older than a day',()=>{
 const {fixture}=require('./dashboard-heading-fixture.cjs');
 const home=errors=>fixture({courseId:'all',setup:({snapshot})=>{snapshot.errors=errors;snapshot.partial=errors.length>0;}}).container.querySelector('.rd-warning')?.textContent||'';
 const failed=(courseName,extra)=>({courseId:'10',courseName,code:'500',message:'no',...extra}),since='2026-10-17T08:00:00Z';
 assert.equal(home([]),'');assert.equal(home([failed('Chemistry',{keptFrom:since,kept:true})]),'');
 assert.match(home([failed('Chemistry',{keptFrom:since})]),/1 course did not fully load: Chemistry\./);
 assert.match(home([failed('Chemistry',{keptFrom:since,kept:true}),failed('History')]),/1 course did not fully load: History\./);
});
test('a press on Refresh hears of a course that did not load, though its work is kept',async()=>{
 const s=school(),seen=[],lines=[],session=createSession({client:s.client(),onStatus:text=>lines.push(text),onSnapshot:v=>seen.push(v),createStore:()=>({load:async()=>{},readCache:async()=>null,writeCache:async()=>{},destroy(){}})});
 await session.start();s.answers['/2/assignments']=500;
 await session.refresh();assert.equal(seen.at(-1).errors[0].kept,true);assert.equal(lines.at(-1),'');
 await session.refresh({report:true});assert.equal(seen.at(-1).errors[0].kept,undefined);assert.match(lines.at(-1),/Some courses could not refresh/);assert.equal(seen.at(-1).assignments.length,4);
 session.destroy();
});
