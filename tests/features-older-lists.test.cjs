'use strict';
// Feature lists as the published versions saved them, taken up by this version.
// tests/fixtures/feature-lists-older.json holds, for 3.4.0, 3.5.0, 3.9.2, 3.9.3 and 4.2.0, what that version's own
// feature switch saved after the presses named in each case, starting from a new student (Full). A list from those
// versions says nothing of the catalogue it was saved against, so this version reads that from the list's order:
//  - a feature the student switched off stays off, whichever version brought it (found once: Play switched
//    off in 4.2.0 came back on with the update, as did every feature newer than 3.2.0). The one exception is a list
//    that holds nothing newer than the first catalogue: it cannot be told from a list saved by 3.2.0, which was never
//    offered the later features, and is read as that (the last test names these lists);
//  - a feature the list was never offered joins once: one that came in a later version, or one that was an opt-in
//    switch at the time and is in Full today;
//  - what the old switch took off with a feature comes back when that feature was switched on again;
//  - AI help never comes back by itself, Developer tools only by its own switch.
const {test}=require('node:test'),assert=require('node:assert/strict');
const F=require('../extension/features.js');
const {versions}=require('./fixtures/feature-lists-older.json');
const ids=F.catalogue.map(f=>f.id),known=new Set(ids),on=prefs=>F.resolve(prefs).enabled,FULL=on({preset:'full'});
const plain=value=>JSON.parse(JSON.stringify(value));
const needsNow=new Map(F.catalogue.map(f=>[f.id,f.needs]));
// What this version adds to every older list.
const NEW=ids.filter(id=>!F.BASELINE.includes(id)&&!F.LATER.includes(id));

// What the student did, followed press by press with that version's own catalogue: which features they switched off or
// on by hand (the last press counts), and which went off with a feature they need.
function intent(v,steps){
 let began='full',set=new Set(v.full);const hand=new Map(),went=new Map();
 for(const step of steps){
  if(step.preset){began=step.preset;set=new Set(v[step.preset]);hand.clear();went.clear();continue;}
  if(step.on){set.add(step.id);hand.set(step.id,'on');went.delete(step.id);continue;}
  const gone=new Set([step.id]);
  for(let size=0;size!==gone.size;){size=gone.size;for(const id of v.catalogue)if(v.needs[id].some(dep=>gone.has(dep)))gone.add(id);}
  for(const id of gone)if(set.delete(id)&&id!==step.id)went.set(id,step.id);
  hand.set(step.id,'off');went.delete(step.id);
 }
 return {began,set,hand,went};
}
const each=fn=>{for(const [tag,v] of Object.entries(versions))for(const c of v.cases)fn(tag,v,c,`${tag}, ${c.name}`);};
const custom=c=>c.saved.preset==='custom';
function taken(c,label){
 const up=F.upgrade(plain(c.saved));assert.ok(up,label+': an old Custom list is taken up');
 assert.equal(F.upgrade(plain(up)),null,label+': once');assert.deepEqual(up.seen,ids,label);
 return {up,now:new Set(on(up)),held:Object.values(up.held||{}).flat()};
}

test('the fixture is what the old switches wrote: the list is what the presses leave, in the catalogue\'s order, a feature switched on at the end',()=>{
 assert.deepEqual(Object.keys(versions),['v3.4.0','v3.5.0','v3.9.2','v3.9.3','v4.2.0']);
 let n=0;
 each((tag,v,c,label)=>{
  n++;
  const {set,hand}=intent(v,c.steps);
  if(!custom(c))return;
  assert.deepEqual([...c.saved.custom].sort(),[...set].sort(),label);
  const at=id=>v.catalogue.indexOf(id),pressedOn=c.steps.filter(s=>s.id&&s.on).map(s=>s.id).filter(id=>hand.get(id)==='on');
  const body=c.saved.custom.filter(id=>!pressedOn.includes(id));
  assert.deepEqual(body,[...body].sort((a,b)=>at(a)-at(b)),label+': in order');
  assert.deepEqual(c.saved.custom.slice(body.length),[...new Set(pressedOn)].filter(id=>c.saved.custom.includes(id)).sort((a,b)=>c.saved.custom.indexOf(a)-c.saved.custom.indexOf(b)),label+': switched on last');
 });
 assert.ok(n>300,'cases: '+n);
});

test('the eras are the published versions\': each feature of an era joined Full in that version',()=>{
 const first=id=>Object.entries(versions).find(([,v])=>v.full.includes(id))?.[0];
 assert.deepEqual(F.ERAS.map(list=>[...new Set(list.map(first))]),[['v3.4.0'],['v3.5.0'],['v3.9.3']]);
 assert.deepEqual([...F.ERAS.flat(),'developer'].sort(),[...F.LATER].sort());
 // and the first catalogue is what 3.4.0's Full had before its own two
 assert.deepEqual(versions['v3.4.0'].full.filter(id=>!F.ERAS[0].includes(id)),[...F.BASELINE]);
});

// A list that shows a feature newer than the first catalogue can be dated; one that holds only the first catalogue's cannot.
const first=new Set(F.BASELINE),datable=c=>c.saved.custom.some(id=>!first.has(id));
test('a feature switched off by hand stays off after the update, and does not wait either',()=>{
 let n=0;const undated=[];
 each((tag,v,c,label)=>{
  if(!custom(c))return;
  const {hand}=intent(v,c.steps),{now,held}=taken(c,label);
  for(const [id,last] of hand)if(last==='off'){
   if(!first.has(id)&&!datable(c)){undated.push(label+': '+id);continue;}
   n++;assert.equal(now.has(id),false,label+': '+id+' is on again');assert.equal(held.includes(id),false,label+': '+id+' waits');
  }
 });
 assert.ok(n>240,'checked: '+n);
 // every list left out, by name: Play and Scene themes both off in 3.4.0 (which had no other later feature), and Play
 // off with the Dashboard off (everything else later than the first catalogue stands on the Dashboard)
 assert.deepEqual(undated,['v3.4.0, off play, off scene-themes: play','v3.4.0, off play, off scene-themes: scene-themes',
  ...['v3.4.0','v3.5.0','v3.9.2','v3.9.3','v4.2.0'].map(tag=>tag+', off dashboard, off play: play')]);
});

test('Play switched off in 4.2.0 stays off; Multitask joins; nothing else changes',()=>{
 const c=versions['v4.2.0'].cases.find(x=>x.name==='off play'),{up,now}=taken(c,'4.2.0, off play');
 assert.deepEqual([...now].sort(),[...FULL].filter(id=>id!=='play').sort());
 for(const id of NEW)assert.ok(now.has(id),id);
 assert.equal(up.held,undefined);
});

test('what stays on stays on; AI help never comes on, Developer tools only by its switch',()=>{
 each((tag,v,c,label)=>{
  if(!custom(c))return;
  const {set,hand}=intent(v,c.steps),{now}=taken(c,label);
  for(const id of set)if(known.has(id)&&id!=='ai')assert.ok(now.has(id),label+': '+id+' went off');
  assert.equal(now.has('ai'),false,label);
  assert.equal(now.has('developer'),hand.get('developer')==='on',label);
 });
});

// A list that still shows it began as Full: the Dashboard (nearly everything stands on it) was not switched off.
const wide=(c,began)=>began==='full'&&!c.steps.some(step=>step.id==='dashboard'&&!step.on);
test('a list that began as Full gains what this version adds, and nothing that the version before it showed as a switch standing at off',()=>{
 const shown=new Set([...F.BASELINE,...F.ERAS.flat()]);
 // (everything a feature stands on, near or far)
 const under=id=>{const seen=new Set(),walk=x=>{for(const d of needsNow.get(x)||[])if(!seen.has(d)){seen.add(d);walk(d);}};walk(id);return [...seen];};
 let n=0,kept=0;
 each((tag,v,c,label)=>{
  if(!custom(c))return;
  const {began,hand,went}=intent(v,c.steps);
  if(!wide(c,began))return;
  const {now,held}=taken(c,label);
  for(const id of FULL){
   if(v.full.includes(id)||hand.has(id)||went.has(id))continue;
   // (a need pressed off and on again: the old switch had taken what needs it, so that comes back with it)
   if(shown.has(id)&&under(id).some(dep=>hand.get(dep)==='on'))continue;
   if(shown.has(id)){kept++;assert.equal(now.has(id),false,label+': '+id+' came on unasked');continue;}
   n++;
   if(needsNow.get(id).every(dep=>now.has(dep)))assert.ok(now.has(id),label+': '+id+' did not join');
   else assert.ok(held.includes(id),label+': '+id+' does not wait under what it needs');
  }
 });
 assert.ok(n>100&&kept>100,'checked: '+n+' '+kept);
});

test('what the old switch took off with a feature comes back when that feature was switched on again, and waits or stays off while it is off',()=>{
 let back=0;
 each((tag,v,c,label)=>{
  if(!custom(c))return;
  const {began,hand,went}=intent(v,c.steps);
  if(began!=='full')return;
  const {now}=taken(c,label);
  for(const [id,need] of went){
   if(!known.has(id)||id==='ai'||id==='developer'||hand.get(id)==='off')continue;
   if(hand.get(need)==='on'&&needsNow.get(id).every(dep=>now.has(dep))){back++;assert.ok(now.has(id),label+': '+id+' did not come back with '+need);}
   else if(!now.has(need))assert.equal(now.has(id),false,label+': '+id);
  }
 });
 assert.ok(back>20,'came back: '+back);
});

test('a list that began as Lite gains only what this version adds',()=>{
 let n=0;
 each((tag,v,c,label)=>{
  if(!custom(c))return;
  const {began,set}=intent(v,c.steps);
  if(began!=='lite')return;
  n++;
  const {now}=taken(c,label);
  for(const id of now)assert.ok(set.has(id)||NEW.includes(id),label+': '+id+' joined');
 });
 assert.ok(n>=15,'checked: '+n);
});

test('Full and Lite are not rewritten, and mean today\'s Full and Lite',()=>{
 each((tag,v,c,label)=>{
  if(custom(c))return;
  assert.equal(F.upgrade(plain(c.saved)),null,label);
  assert.deepEqual(on(plain(c.saved)),on({preset:c.saved.preset}),label);
 });
});

test('a list is never dated by what is missing from it: every two and three features switched off in 4.2.0 stay off',()=>{
 const full=versions['v4.2.0'].full,without=(list,...gone)=>list.filter(id=>!gone.includes(id)),up=list=>new Set(on(F.upgrade({preset:'custom',custom:list})));
 // (the three newest of 4.2.0 switched off leave a list that looks like one of 3.5.0)
 for(const gone of [['play','focus-room','review-deck'],['focus-room','review-deck','grade-impact'],['play','grade-impact','focus-room'],['play','review-deck'],['play']]){
  const now=up(without(full,...gone));
  for(const id of gone)assert.equal(now.has(id),false,gone.join('+')+': '+id);
  for(const id of without(full,...gone))assert.ok(now.has(id),gone.join('+')+' took '+id);
  assert.ok(NEW.every(id=>now.has(id)),'what this version adds joins');
 }
 // a list kept since 3.5.0: what came in 3.9.3 stood at off in 4.2.0 and stays so; what was pressed on stays on
 const old=versions['v3.5.0'].full,now=up([...without(old,'play','ai'),'focus-room','review-deck']);
 assert.ok(now.has('focus-room')&&now.has('review-deck')&&NEW.every(id=>now.has(id)));assert.equal(now.has('grade-impact'),false);assert.equal(now.has('play'),false);
 // the Dashboard and Play off: both stay off, and what stands on the Dashboard waits under it
 const bare=F.upgrade(plain(versions['v4.2.0'].cases.find(c=>c.name==='off dashboard, off play').saved));
 assert.equal(on(bare).includes('play'),false);assert.equal(on(bare).includes('dashboard'),false);assert.ok(bare.held.dashboard.length>0);
});
