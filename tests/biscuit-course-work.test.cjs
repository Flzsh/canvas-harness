'use strict';
// A course, a word for its work and perhaps a day, and nothing else: that course's list. ("bio hw" asked back, "ap bio hw"
// became a task of that name, "bio hw tomorrow" listed the other courses' work.)
const test=require('node:test'),assert=require('node:assert/strict');
const Mind=require('../extension/biscuit-mind.js'),engine=require('../extension/biscuit-engine.js').create({}),V=require('../scripts/biscuit-46-eval.cjs');
const world=()=>V.world?V.world():V.S,ask=line=>engine.evaluate(line,world(),{}),rows=r=>(r.listRows||[]).map(v=>String(v.courseId)),act=r=>r.next?.action||r.action;

test('a course named with a word for its work gives the list of that course, however it is said',()=>{
 for(const line of ['bio hw','ap bio hw','any ap bio hw','ap biology hw','bio hw?','hw for bio','my bio homework','whats my bio hw','bio class hw','bio stuff','bio assignments','whats due in bio']){
  const r=ask(line);assert.equal(act(r),'find',line+': '+r.message);assert.ok(rows(r).length>1,line+': '+r.message);assert.ok(rows(r).every(id=>id==='301'),line);
 }
});

test('with a day it is that course on that day, and says so when there is nothing',()=>{
 for(const line of ['algebra hw tomorrow','algebra hw tmrw']){const r=ask(line);assert.match(r.message,/^1 thing due tomorrow in Algebra II: /,line);assert.deepEqual([...new Set(rows(r))],['302']);}
 for(const line of ['bio hw tomorrow','bio hw for tomorrow','bio due tmrw','is there bio hw tomorrow'])assert.match(ask(line).message,/^Nothing due tomorrow in AP Bio\. Next: /,line);
});

test('two courses that fit, no such course, or another word in the line are left to the rules that know them',()=>{
 assert.equal(ask('chem hw').message,'I don’t see a chem class in your Canvas.');assert.equal(ask('chem hw').items.length,0);assert.equal(act(ask('geo hw')),'none');
 for(const line of ['add bio hw','plan bio hw','bio hw done','bio hw 30 min','remind me bio hw','help with bio hw','late bio work','bio lab hw'])assert.equal(Mind.courseWork(line,world()),null,line);
 assert.equal(act(ask('add bio hw')),'task');
});

test('a piece of work whose own title says homework is still the one meant',()=>{
 const s=world(),work=[...(s.assignments||[])],one=work.find(v=>String(v.courseId)==='306');one.title='Physics Homework 4';
 const r=engine.evaluate('physics hw',s,{});assert.equal(act(r),'find');assert.match(r.message,/Physics Homework 4/);
});
