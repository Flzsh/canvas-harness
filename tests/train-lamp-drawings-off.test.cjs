'use strict';
// Soul Passage (themes/train) hangs each land's lamp (kit-<land>-lamp.png) on a course card as the card's own ::before, in the
// card's empty icon column. "Course drawings" off (data-show-course-icons=false) takes that column away: customize.css pulls
// the course name to 14px, and the lamp lay over the first letter of every name, in the side list and in the top bar, in every
// land (before this fix). The lamp goes with the drawings: every selector that draws or
// sizes it stands down while the drawings are off, and the theme's own "a course card has no ::before" rule takes over.
const {test}=require('node:test'),assert=require('node:assert/strict');
const {read}=require('./addons-fixture.cjs');
const css=read('themes/train/theme.css'),LANDS=['grove','sea','peaks','clouds','citadel','mesa','metro'],OFF=':not([data-show-course-icons=false])';
// every rule of the sheet (media queries opened up), as [selector, block]
const rules=[...css.replace(/\/\*[\s\S]*?\*\//g,'').replace(/@media[^{]*\{/g,'').matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(m=>[m[1].trim(),m[2]]);
// a selector list cut at its own commas (not the ones inside :is(...))
const parts=selector=>{const out=[];let depth=0,from=0;for(let i=0;i<selector.length;i++){const c=selector[i];if(c==='(')depth++;else if(c===')')depth--;else if(c===','&&!depth){out.push(selector.slice(from,i).trim());from=i+1;}}out.push(selector.slice(from).trim());return out;};

test('every lamp on a course card stands down while Course drawings are off',()=>{
 const lamps=rules.filter(([,block])=>/url\(kit-[a-z]+-lamp\.png\)/.test(block));
 assert.equal(lamps.length,LANDS.length*2,'a lamp rule for the side list and one for the top bar, in every land');
 for(const land of LANDS)for(const place of ['sidebar','topbar']){
  const mine=lamps.filter(([selector,block])=>selector.includes('[data-page-land='+land+']')&&selector.includes('[data-course-navigation='+place+']')&&block.includes('kit-'+land+'-lamp.png'));
  assert.equal(mine.length,1,land+' '+place+': one lamp rule');
 }
 for(const [selector] of lamps){
  assert.match(selector,/::before$/,'the lamp is the card\'s own ::before: '+selector.slice(-60));
  assert.ok(parts(selector).every(part=>part.includes(OFF)),'the lamp waits for the drawings: '+selector.slice(0,120));
 }
});

test('nothing else gives a course card without its own picture a ::before while the drawings are off',()=>{
 // (the short-window rule only resizes the lamp; were it left unguarded it would be harmless today, and a trap for the next edit)
 const before=rules.flatMap(([selector])=>parts(selector)).filter(part=>/\.rd-course-rail \S+:not\(:has\(\.ch-custom-icon\)\)::before$/.test(part)).map(part=>[part]);
 assert.equal(before.length,LANDS.length*3,'the side list, the top bar and the short window, in every land');
 for(const [selector] of before)assert.ok(selector.includes(OFF),selector.slice(0,120));
 // what takes over: the theme's base rule, which no lamp rule out-ranks once its selector no longer matches
 assert.match(css,/\.rd\[data-theme-kit\] \.rd-rail-all::before, ?\.rd\[data-theme-kit\] \.rd-rail-course::before,[^{}]*\{display:none!important\}/);
});

test('the reason still holds: with the drawings off the name moves into the icon column',()=>{
 const custom=read('customize.css');
 assert.match(custom,/\.rd\[data-show-course-icons=false\] \.rd-course-rail \.rd-rail-art,/);
 assert.match(custom,/\.rd\[data-show-course-icons=false\] \.rd-course-rail \.rd-rail-course:has\(> \.rd-frame\) \.rd-course-name \{ padding-left: 14px; \}/);
 // the lamp's column: 4px in, 44 to 48px wide, so a name at 14px starts under it
 for(const [selector,block] of rules.filter(([,b])=>/url\(kit-[a-z]+-lamp\.png\)/.test(b))){const left=+/left:(\d+)px/.exec(block)[1],width=+/width:(\d+)px/.exec(block)[1];assert.ok(left<14&&left+width>14,selector.slice(0,80));}
});
