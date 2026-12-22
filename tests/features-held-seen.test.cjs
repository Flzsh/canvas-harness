'use strict';
// The saved feature list (features.js). `held`: by feature, what went off with it, back when it is switched on again.
// `seen`: the catalogue the list was saved against, so a feature a later version adds joins it once. AI help stays locked
// through both: it is never held, never joins by `seen`, and never comes back with another switch; only its notice
// turns it on (ai-help-lock.test.cjs).
const {test}=require('node:test'),assert=require('node:assert/strict');
const F=require('../extension/features.js'),{worker,message,featureClient}=require('./market-worker-fixture.cjs');
const ids=F.catalogue.map(f=>f.id),on=prefs=>F.resolve(prefs).enabled,FULL=on({preset:'full'});
const plain=value=>JSON.parse(JSON.stringify(value)),without=(list,...gone)=>list.filter(id=>!gone.includes(id));
const record={version:1,acceptedAt:'2026-12-01T10:00:00.000Z',notice:1},unlocked=base=>F.unlockAI(base,record.acceptedAt);
// AI help and everything that needs it
const LOCKED=(()=>{const out=new Set(['ai']);for(let size=0;size!==out.size;){size=out.size;for(const f of F.catalogue)if(f.needs.some(id=>out.has(id)))out.add(f.id);}return [...out];})();
const heldIds=prefs=>Object.values(prefs.held||{}).flat();

test('a switch off holds what went with it, and the same switch on brings it back',()=>{
 const full=plain(F.forSave({preset:'full'}));assert.deepEqual(full.seen,ids);assert.deepEqual(on(full),FULL);
 const off=plain(F.toggle(full,'planner',false));
 assert.equal(off.preset,'custom');assert.ok(off.held.planner.length>0,'what needs Planner waits under it');
 for(const id of off.held.planner)assert.equal(on(off).includes(id),false,id);
 assert.deepEqual(on(F.toggle(off,'planner',true)),FULL);
 // What was switched off by hand before stays off: it does not wait under the switch that came after.
 const byHand=plain(F.toggle(full,'pony',false)),both=plain(F.toggle(byHand,'planner',false));
 assert.equal(heldIds(both).includes('pony'),false);assert.deepEqual(on(F.toggle(both,'planner',true)),without(FULL,'pony'));
 // Saved, read and saved again, it is the same value.
 assert.deepEqual(F.normalize(off),off);assert.deepEqual(F.forSave(off),off);
});

test('a feature the saved list has not seen joins it once; one it has seen and is off stays off',()=>{
 const newer=ids.find(id=>!F.BASELINE.includes(id)&&!LOCKED.includes(id)&&id!=='developer'&&!F.catalogue.find(f=>f.id===id).needs.length);
 assert.ok(newer,'a feature that came after the first catalogue');
 const old=plain(F.normalize({preset:'custom',custom:without(FULL,newer),seen:without(ids,newer)}));
 assert.ok(on(old).includes(newer),'joins the list that never saw it');assert.deepEqual(old.seen,ids);
 const seen=plain(F.normalize({preset:'custom',custom:without(FULL,newer),seen:ids}));
 assert.equal(on(seen).includes(newer),false,'stays off in a list that saw it');
 // Developer tools waits to be switched on: it never joins by `seen`.
 assert.equal(on(F.normalize({preset:'custom',custom:FULL,seen:without(ids,'developer')})).includes('developer'),false);
});

test('AI help is never held: Tools off with AI help on holds the rest, and AI help is locked again',()=>{
 const open=unlocked('full');assert.ok(on(open).includes('ai'));assert.ok(F.aiUnlocked(open));
 const off=plain(F.settle(F.toggle(open,'tools',false),open));
 assert.equal(F.aiUnlocked(off),false,'AI help went off with Tools: its record is gone');
 for(const id of LOCKED){assert.equal(heldIds(off).includes(id),false,id+' does not wait under Tools');assert.equal(off.custom.includes(id),false,id);}
 assert.ok(heldIds(off).length>0,'what else needed Tools waits under it');
 // Tools back on: what waited comes back, AI help does not (only its notice brings it).
 const back=plain(F.settle(F.toggle(off,'tools',true),off));
 for(const id of off.held.tools)assert.ok(on(back).includes(id),id);
 assert.equal(on(back).includes('ai'),false);assert.equal(F.aiUnlocked(back),false);
});

test('a saved list cannot put AI help in held, in seen or in the list by itself',()=>{
 // held naming AI help, under any feature, is dropped when read
 const forged=plain(F.normalize({preset:'custom',custom:without(FULL,'tools','gpa'),held:{tools:['gpa','ai'],math:['ai']},seen:ids}));
 assert.deepEqual(forged.held,{tools:['gpa']});
 assert.deepEqual(on(F.toggle(forged,'tools',true)),FULL,'Tools brings back the GPA calculator only');
 // a list that never saw AI help does not gain it
 const unseen=plain(F.normalize({preset:'custom',custom:['math'],seen:without(ids,...LOCKED)}));
 for(const id of LOCKED)assert.equal(unseen.custom.includes(id),false,id);
 // with no record, 'ai' in the list selects nothing, whatever held and seen say
 assert.equal(on({preset:'custom',custom:[...FULL,'ai'],held:{},seen:ids}).includes('ai'),false);
 // lockAI keeps the list's seen and held, and takes AI help out of both
 const locked=plain(F.lockAI(F.settle(F.toggle(unlocked('full'),'planner',false),unlocked('full'))));
 assert.deepEqual(locked.seen,ids);assert.ok(locked.held.planner.length);assert.equal(locked.custom.includes('ai'),false);assert.equal(locked.aiUnlock,undefined);
});

test('the notice\'s Agree keeps seen and held, and a preset made Custom there starts with nothing held',()=>{
 const off=plain(F.toggle(F.forSave({preset:'full'}),'planner',false)),open=plain(unlocked(off));
 assert.deepEqual(open.seen,ids);assert.deepEqual(open.held,off.held);assert.ok(on(open).includes('ai'));
 const lite=plain(unlocked({preset:'lite',custom:off.custom,held:off.held,seen:ids}));
 assert.equal(lite.preset,'custom');assert.equal(lite.held,undefined);assert.deepEqual(lite.seen,ids);assert.ok(on(lite).includes('ai'));
});

test('switches through the worker\'s queue hold and bring back, and never bring AI help back',async()=>{
 const h=worker({saved:{[F.KEY]:unlocked('full')}}),page=featureClient(h,{id:'test',frameId:0,tab:{id:4},url:'https://school.instructure.com/'});
 await page.change({id:'tools',on:false},{keepPony:true});
 let saved=h.data[F.KEY];assert.equal(F.aiUnlocked(saved),false);assert.ok(saved.held.tools.length);
 for(const id of LOCKED)assert.equal(heldIds(saved).includes(id),false,id);
 await page.change({id:'tools',on:true},{keepPony:true});
 saved=h.data[F.KEY];assert.deepEqual(saved.seen,ids);assert.equal(on(saved).includes('ai'),false);
 for(const id of without(FULL,...LOCKED))assert.ok(on(saved).includes(id),id);
});

test('a Market pack brings its feature and nothing more; what waits under a need keeps waiting',async()=>{
 const h=worker(),before=plain(F.toggle(F.forSave({preset:'full'}),'planner',false));h.data[F.KEY]=before;
 assert.ok(before.held.planner.includes('pony'));
 assert.deepEqual(await h.request(message('feature',{feature:'pony'},'pony-pack')),{ok:true});
 const lent=h.data[F.KEY];assert.ok(on(lent).includes('pony'));assert.ok(on(lent).includes('planner'));
 for(const id of without(before.held.planner,'pony'))assert.equal(on(lent).includes(id),false,id+' keeps waiting');
 await h.client.remove('pony-pack');
 assert.deepEqual(plain(h.data[F.KEY]),before,'taking the pack off leaves the list as it was');
 // A pack never brings AI help (its notice does) and never names it in held.
 assert.deepEqual(await h.request(message('feature',{feature:'scene-themes'},'scene-pack')),{ok:true});
 assert.equal(on(h.data[F.KEY]).includes('ai'),false);assert.equal(heldIds(h.data[F.KEY]).includes('ai'),false);
});
