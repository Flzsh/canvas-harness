'use strict';
// A Custom list saved before `seen` and `held` existed is taken up once (the worker's upgrade step, or the first writer).
// If it began as Full:
//  - it is read as saved against the first catalogue (F.BASELINE, the catalogue of 3.2.0), so each feature that came
//    later joins it once, or waits under the need that is off;
//  - what the old switch dropped comes back: that switch took off what needed a feature and put only the feature back,
//    and the order of the list shows which features were switched on again.
// Any other old list (one that began as Lite, or a short one) is read as saved against BASELINE and LATER, so it only
// gains what this version adds, and gets back Lite's own features that the old switch dropped.
// AI help never comes back this way: it is locked until its notice is agreed to.
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const F=require('../extension/features.js');
const ids=F.catalogue.map(f=>f.id),at=id=>ids.indexOf(id),on=prefs=>F.resolve(prefs).enabled,FULL=on({preset:'full'});
const plain=value=>JSON.parse(JSON.stringify(value)),custom=list=>({preset:'custom',custom:list});
const sorted=list=>[...list].sort((a,b)=>at(a)-at(b)),without=(list,...gone)=>list.filter(id=>!gone.includes(id));
// What came after the catalogue of 4.3 (BASELINE and LATER together) and is in Lite too: every old list gains it.
// (SINCE, what Lite lacks, joins only a list that began as Full)
const NEW=ids.filter(id=>!F.BASELINE.includes(id)&&!F.LATER.includes(id)&&!F.SINCE.includes(id));
// The catalogue of 4.3 in its order, without the opt-in Developer tools: a list 4.3 made from Full.
const OLD=without(ids,...NEW,...F.SINCE,'developer');
// Lite as 4.3 had it, in the catalogue's order: a list made from Lite began like this.
const LITE_OLD=['dashboard','planner','grades','math','gpa','tools','arrange','native-appearance'];
// As the old switch did it: off took the feature and all that needs it, on put only the feature at the end.
const oldOff=(list,id)=>{const gone=new Set([id]);for(let size=0;size!==gone.size;){size=gone.size;for(const f of F.catalogue)if(f.needs.some(dep=>gone.has(dep)))gone.add(f.id);}return list.filter(item=>!gone.has(item));};
const oldFlip=(list,id)=>[...oldOff(list,id),id];
// What this version adds, as a list that has the rest gets it: on, or waiting under a need that is off.
const gained=list=>NEW.filter(id=>F.catalogue.find(f=>f.id===id).needs.every(dep=>on(custom(list)).includes(dep)));
// Taken up, written, read back, and taken up again: the second time there is nothing to do.
function upgraded(list){
 const up=F.upgrade(custom(list));assert.ok(up,'an old Custom list is upgraded');
 const read=plain(up);assert.equal(F.upgrade(read),null,'a second run changes nothing');assert.deepEqual(F.normalize(read),read);assert.deepEqual(F.forSave(read),read);
 assert.deepEqual(read.seen,ids);
 return read;
}

test('the first catalogue is 3.2.0\'s, and LATER is what came after it until this version',()=>{
 assert.deepEqual(F.BASELINE,['dashboard','planner','grades','materials','course-hub','math','gpa','tools','customization','arrange','course-art','quick-pack','pony','motion','canvas-nav','course-nav','native-appearance','pdf','ai']);
 assert.ok([...F.BASELINE,...F.LATER].every(id=>ids.includes(id)));
 for(const id of F.LATER)assert.equal(F.BASELINE.includes(id),false,id);
 assert.ok(F.LATER.includes('developer'));
 assert.deepEqual(sorted([...F.BASELINE,...F.LATER,...F.SINCE,...NEW]),ids,'today: the first catalogue, what came later, and what was added since');
 // Every feature Lite lacks is named in one of the fixed lists, so none can join a list that began as Lite unnoticed.
 assert.deepEqual(ids.filter(id=>!F.presets.lite.includes(id)&&![...F.BASELINE,...F.LATER,...F.SINCE].includes(id)),[]);
});

test('a list made from Full by an older version gains what this version adds, once; what stood at off stays off',()=>{
 const later=F.ERAS.flat();
 // Made on the first catalogue, every switch on, and kept since: what came later stood at off in the version before this one.
 const up=upgraded([...F.BASELINE]);
 assert.deepEqual(on(up),FULL.filter(id=>!later.includes(id)));
 for(const id of later)assert.ok(on(F.toggle(up,id,true)).includes(id),id+' comes on by its switch');
 // Made by 4.3, every switch on.
 assert.deepEqual(on(upgraded(OLD)),FULL);
 // Planner and Grades off by hand: nothing that needs them comes on, and Pony stays off when the Planner is switched on again.
 const less=upgraded(without([...F.BASELINE],'planner','pony','grades'));
 for(const id of ['planner','pony','grades','focus-room','grade-impact'])assert.equal(on(less).includes(id),false,id);
 assert.equal(on(F.toggle(less,'planner',true)).includes('pony'),false,'off by hand stays off');
 // Developer tools is opt-in: it never joins.
 assert.equal(on(up).includes('developer'),false);
});

test('a feature of the first catalogue that was switched off by hand stays off',()=>{
 for(const gone of [['pony'],['math'],['pdf'],['motion'],['quick-pack'],['gpa'],['course-hub']]){
  const up=upgraded(without(OLD,...gone,...(gone.includes('pdf')||gone.includes('course-hub')?['course-files']:[])));
  for(const id of gone)assert.equal(on(up).includes(id),false,id);
  assert.ok(!Object.values(up.held||{}).flat().some(id=>gone.includes(id)),'and does not wait either: '+gone);
 }
});

test('what the old switch dropped comes back once, never AI help',()=>{
 // Planner off and on: the companion and the Focus room went with it and stayed off.
 let list=oldFlip(OLD,'planner');assert.equal(list.includes('pony'),false);assert.deepEqual(on(upgraded(list)),FULL);
 // Dashboard off and on: everything that stands on it, and what stands on that.
 list=oldFlip(OLD,'dashboard');assert.ok(list.length<14);assert.deepEqual(on(upgraded(list)),FULL);
 // Tools: the GPA calculator comes back; AI help (locked) and Developer tools (opt-in) do not.
 list=oldFlip([...OLD,'developer'],'tools');let up=upgraded(list);assert.deepEqual(on(up),FULL);
 assert.equal(up.custom.includes('ai'),false,'AI help is not put back in the list');assert.equal(on(up).includes('developer'),false);
 // Even with AI help unlocked when the list was saved: the record stays, AI help stays off until its notice.
 const acceptedAt='2026-12-01T10:00:00.000Z',kept=F.upgrade({...custom(list),aiUnlock:{version:1,acceptedAt,notice:1}});
 assert.equal(kept.custom.includes('ai'),false);assert.deepEqual(kept.aiUnlock,{version:1,acceptedAt,notice:1});
 // Materials: the Course hub, and My links & files after it.
 assert.deepEqual(on(upgraded(oldFlip(OLD,'materials'))),FULL);
 // Two in a row, and a feature switched back by hand afterwards is not doubled.
 list=[...oldFlip(oldFlip(OLD,'grades'),'planner'),'pony'];up=upgraded(list);assert.deepEqual(on(up),FULL);assert.equal(up.custom.filter(id=>id==='pony').length,1);
 // The companion off by hand, then Tools off and on: Tools' own come back, the companion stays off.
 up=upgraded(oldFlip(without(OLD,'pony'),'tools'));assert.deepEqual(on(up),without(FULL,'pony'));
 // A feature that needs two: Artwork packs comes back only when the Appearance editor and Course artwork are both on.
 up=upgraded(without(oldFlip(OLD,'course-art'),'customization'));assert.equal(on(up).includes('quick-pack'),false);assert.equal(on(up).includes('customization'),false);
});

test('a list that did not begin as Full is left as it is: only what this version adds is new to it',()=>{
 const same=list=>{const up=upgraded(list);assert.deepEqual(sorted(on(up)),sorted([...new Set([...on(custom(list)),...gained(list)])]),JSON.stringify(list));return up;};
 // Lite with one switch added at the end: Materials does not bring the Course hub, the companion nothing else.
 same([...LITE_OLD,'materials']);same([...LITE_OLD,'pony']);same([...LITE_OLD,'pdf','play']);
 // Lite with Planner switched off and on: nothing to put back.
 same(oldFlip(LITE_OLD,'planner'));
 // Short lists and lists in no order: as the settings and packs tests start.
 same(['math']);same(['pony']);same(['quick-pack','math']);same([]);
 // None of the features that came after the first catalogue joins such a list by itself.
 for(const id of F.LATER)assert.equal(on(upgraded([...LITE_OLD,'materials'])).includes(id),false,id);
});

test('Full, Lite and a list that already has seen are not upgraded; a writer takes an old list up the same way as the worker',()=>{
 const list=oldFlip(OLD,'planner');
 assert.equal(F.upgrade({preset:'full',custom:list}),null);assert.equal(F.upgrade({preset:'lite',custom:list}),null);assert.equal(F.upgrade('full'),null);assert.equal(F.upgrade(undefined),null);
 assert.equal(F.upgrade({preset:'custom',custom:list,seen:ids}),null);
 // (a list with seen is never repaired from its order: what is off there was switched off by the new switch)
 assert.equal(on(F.normalize({preset:'custom',custom:list,seen:ids})).includes('pony'),false);
 // The first writer (a switch on the page before the worker ran) repairs it too, then applies the switch.
 assert.deepEqual(on(F.toggle(custom(list),'math',false)),without(FULL,'math'));
 assert.deepEqual(F.forSave(custom(list)),plain(F.upgrade(custom(list))));
 // Behind Full or Lite the old list is kept for the day Custom is chosen, and repaired like any other.
 for(const preset of ['full','lite']){
  const kept=plain(F.forSave({preset,custom:list}));assert.equal(kept.preset,preset);assert.deepEqual(on(kept),on({preset}));
  assert.deepEqual(on({...kept,preset:'custom'}),FULL);
 }
});

test('one switch off and on in a list that began as Lite does not make it Full',()=>{
 const list=[...without(LITE_OLD,'native-appearance'),'pony','native-appearance'];
 assert.deepEqual(on(upgraded(list)),sorted([...list,...gained(list)]));
 const tail=[...LITE_OLD,'pdf','focus-room','review-deck','grade-impact','play'];
 assert.deepEqual(on(upgraded(tail)),sorted([...tail,...gained(tail)]));
 // Dashboard off and on inside Lite: Lite's own come back, nothing Lite never had.
 const flipped=oldFlip(LITE_OLD,'dashboard');assert.deepEqual(flipped,['math','gpa','tools','native-appearance','dashboard']);
 assert.deepEqual(on(upgraded(flipped)),sorted([...LITE_OLD,...gained(LITE_OLD)]));
});

test('what is new for an old list does not depend on the day it is read: upgrade then a later version, or the later version first',()=>{
 const EXT=path.join(__dirname,'../extension'),source=fs.readFileSync(path.join(EXT,'features.js'),'utf8');
 const row="feature('developer','Developer tools','Extras',['developer.js'],[],['tools'])";assert.equal(source.split(row).length,2);
 const box=vm.createContext({module:{exports:{}},console,structuredClone,URL,setTimeout,clearTimeout});vm.runInContext(source.replace(row,row+",\n  feature('zz-later','Later','Extras',[],[])"),box,{filename:'features.js'});
 const later=box.module.exports,shown=prefs=>plain(later.resolve(plain(prefs)).enabled);assert.ok(later.catalogue.some(f=>f.id==='zz-later'));
 for(const saved of [custom([...LITE_OLD,'materials']),custom(oldFlip(LITE_OLD,'dashboard')),custom(oldFlip(OLD,'planner')),custom(F.BASELINE)]){
  const now=plain(F.upgrade(saved)),first=shown(later.upgrade(plain(saved))),then=shown(later.forSave(now));
  assert.ok(then.includes('zz-later'));assert.deepEqual(first,then);
 }
});

// The worker as background.js runs it: its first read of the choice takes an old list up, once, in the writers' queue.
const {worker}=require('./market-worker-fixture.cjs');
const tick=async()=>{for(let i=0;i<30;i++)await new Promise(setImmediate);};
test('the worker takes an old Custom list up once, and a switch saved meanwhile is the one that stands',async()=>{
 const saved=custom(oldFlip(OLD,'planner'));
 const calm=worker({saved:{[F.KEY]:saved}});await tick();
 assert.deepEqual(plain(calm.data[F.KEY]),plain(F.upgrade(saved)));assert.deepEqual(on(calm.data[F.KEY]),FULL);
 // A switch from a page (the worker's write queue) after the upgrade keeps what the upgrade wrote.
 const {featureClient}=require('./market-worker-fixture.cjs'),page=featureClient(calm,{id:'test',frameId:0,tab:{id:4},url:'https://school.instructure.com/'});
 await page.change({id:'math',on:false},{keepPony:true});assert.deepEqual(on(calm.data[F.KEY]),without(FULL,'math'));
 // Full and Lite are left as they are.
 for(const preset of ['full','lite']){const w=worker({saved:{[F.KEY]:{preset,custom:['math']}}});await tick();assert.deepEqual(plain(w.data[F.KEY]),{preset,custom:['math']});}
});

test('a Market pack added before this version comes off again after the worker took the list up',async()=>{
 const {worker:fresh,message}=require('./market-worker-fixture.cjs'),before=[...LITE_OLD,'materials'],h=fresh({saved:{[F.KEY]:custom(before)}});await tick();
 assert.deepEqual(await h.request(message('feature',{feature:'play'},'play-pack')),{ok:true});
 // As 4.3 wrote the receipt and the choice: plain lists, then taken up by the worker of this version.
 const receipt=h.data['reserve:packs:receipts']['play-pack'];
 receipt.preferences={before:{present:true,value:custom(before)},after:{present:true,value:custom([...before,'play'])}};
 h.data[F.KEY]=plain(F.upgrade(custom([...before,'play'])));
 await h.client.remove('play-pack');
 assert.equal(on(h.data[F.KEY]).includes('play'),false,'the pack\'s feature leaves with it');
 assert.deepEqual(plain(h.data[F.KEY]),plain(F.upgrade(custom(before))));
});
