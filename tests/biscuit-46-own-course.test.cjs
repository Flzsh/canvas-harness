'use strict';
// A card about one course has the course's name in its title, and not again on every row; a card with several courses names each.
const {test}=require('node:test'),assert=require('node:assert/strict'),{world}=require('../scripts/biscuit-46-eval.cjs');
const Engine=require('../extension/biscuit-engine.js'),Answer=require('../extension/biscuit-answer.js'),View=require('../extension/biscuit-view.js'),engine=Engine.create();
const draw=(line,s=world())=>{const a=Answer.build(engine.evaluate(line,s,{}),s,{},{line});return {a,html:View.render(a,{})};},named=html=>(html.match(/class="ba-course/g)||[]).length;
test('one course: its name is in the title and on no row, and every row is still there',()=>{
 for(const line of ['bio','open bio','bio class','bio hw','late bio work','algebra hw']){const {a,html}=draw(line);assert.ok(a.rows.length,line);assert.match(html,/<h\d[^>]*>[^<]*(?:Bio|Algebra)/,line);assert.equal(named(html),0,line);for(const r of a.rows)assert.ok(r.course?.id,line+': a row still knows its course');}
 const {html}=draw('bio');assert.match(html,/Cell Respiration Worksheet/);assert.match(html,/Today|today/);
});
test('several courses, or a title without the course: each row says whose it is',()=>{
 for(const line of ['what is due today','what is due this week','friday','plan bio']){const {a,html}=draw(line);assert.ok(named(html)>=Math.min(2,a.rows.filter(r=>r.course).length),line);}
 assert.ok(named(draw('what is due sat').html)>=1,'one thing, one course, a title that is a day');
});
test('the course card counts what is late apart, and "next" is what comes next',()=>{
 assert.equal(draw('bio').a.summary,'4 open \u00b7 1 late \u00b7 next today 11:59 PM');assert.equal(draw('art').a.summary,'1 open \u00b7 next Sat 11:59 PM');
});
