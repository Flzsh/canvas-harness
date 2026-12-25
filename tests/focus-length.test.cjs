'use strict';
// The focus timer: the length a student chose is kept apart from what runs.
const {test}=require('node:test'),assert=require('node:assert/strict');
const Core=require('../extension/core.js'),Storage=require('../extension/storage.js');
const focus=(over={})=>({minutes:25,remaining:1500,endsAt:null,itemId:null,sessions:2,...over});

test('the length the student chose is kept apart from what runs: a break, five minutes more or less and a stop never change it',()=>{
 const now=Date.parse('2026-12-20T20:00:00Z'),clean=focus=>Storage.validateBackup({format:'reserve-backup',version:1,data:{focus}}).focus;
 assert.deepEqual(Core.focusLength(undefined),{open:false,minutes:25});
 let f=Core.chooseFocus({},45,now);assert.equal(f.minutes,45);assert.equal(f.chosen,45);assert.equal(f.open,false);
 f=clean(Core.resetFocus(f,5,now));f.phase='break';assert.equal(f.minutes,5);assert.deepEqual(Core.focusLength(f),{open:false,minutes:45});assert.equal(Core.chosenFocus(f,now).minutes,45);
 f=clean({...f,minutes:51.5,stoppedAt:now,endsAt:null});assert.equal(Core.chosenFocus(f,now).endsAt,now+45*60000);
 // Open is a choice too, and comes back after a break; three hours is a length like any other
 f=Core.chooseFocus(f,'open',now);assert.equal(f.minutes,180);assert.equal(Core.focusOpen(f),true);f=clean({...Core.resetFocus(f,5,now),phase:'break'});assert.equal(Core.focusOpen(f),false);assert.equal(Core.focusOpen(Core.chosenFocus(f,now)),true);
 f=clean(Core.chooseFocus(f,180,now));assert.equal(Core.focusOpen(f),false);assert.deepEqual(Core.focusLength(f),{open:false,minutes:180});
 // a timer saved by the version before: its last focus, its rounds, its three hours as Open; after a break, nothing is known but the usual 25
 assert.equal(Core.focusLength(focus({minutes:60})).minutes,60);assert.equal(Core.focusLength(focus({minutes:5,phase:'break',focusMinutes:50,breakMinutes:5,cycles:4,cycle:2})).minutes,50);
 assert.deepEqual(Core.focusLength(focus({minutes:180})),{open:true,minutes:180});assert.equal(Core.focusLength(focus({minutes:5,phase:'break'})).minutes,25);
 assert.deepEqual(['chosen','open','restedAt'].filter(key=>key in clean({minutes:25,chosen:-3,open:'yes',restedAt:'x'})),[],'an odd value is let go, never an error');
});

test('an Open session that nobody was there to end is not counted as a finished one; one seen to its end is',()=>{
 const start=Date.parse('2026-12-20T22:00:00Z'),end=start+180*60000,made=()=>({focus:{...Core.chooseFocus({sessions:2},'open',start)}});
 const left=made();assert.equal(Core.settleFocus(left,end+6*36e5),false);assert.equal(left.focus.sessions,2);assert.equal(left.focus.endsAt,null);assert.equal(left.focus.completedMinutes,0);assert.equal(Core.focusState(left.focus,end+6*36e5).active,false);assert.equal(Core.chosenFocus(left.focus,end+6*36e5).open,true);
 const seen=made();assert.equal(Core.settleFocus(seen,end+900),true);assert.equal(seen.focus.sessions,3);assert.equal(seen.focus.completedMinutes,180);
 const timed={focus:Core.chooseFocus({sessions:2},180,start)};assert.equal(Core.settleFocus(timed,end+6*36e5),true);assert.equal(timed.focus.sessions,3,'three hours that were asked for ran out as asked');
});
