'use strict';
// Every kind of saved help has its own drawing on its tag: a kind without one showed a solid square.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..','extension',f),'utf8');
test('every kind of saved help has a drawing for its tag',()=>{
 const list=read('study-ui.js').match(/const LABELS=\{([^}]*)\}/)[1],kinds=[...list.matchAll(/(?:^|,)\s*([a-z]+):/g)].map(m=>m[1]),css=read('refresh.css');
 assert.ok(kinds.length>=17,'the kinds are read: '+kinds.length);
 for(const kind of kinds){
  const rule=css.split('\n').find(line=>line.includes('.rd-study-tag[data-kind='+kind+'] .rd-study-glyph')&&line.includes('--glyph:'));
  assert.ok(rule,kind+' has a drawing');
  const svg=decodeURIComponent(rule.match(/data:image\/svg\+xml,([^"]+)"/)[1]);
  assert.match(svg,/<path d='M/,kind+' draws something');assert.equal((svg.match(/</g)||[]).length,(svg.match(/>/g)||[]).length,kind+' is whole');
 }
});
test('the tag for help on a row unfolds its name under the pointer and lies over none of the row\'s words',()=>{
 const css=read('refresh.css'),view=read('dashboard-view.js');
 assert.ok(view.includes('<span class="rd-help-words">Help with this</span>'),'the name is a part of its own');
 assert.match(css,/\.rd-help-tag:not\(:hover, :focus-visible\) > \.rd-help-words \{ display: none; \}/);
 assert.match(css,/@container work-list \(min-width: 620px\) \{[\s\S]{0,400}\.rd-help-words \{ display: inline; \}/);
});
