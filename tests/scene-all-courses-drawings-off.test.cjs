'use strict';
// "Course drawings" off (data-show-course-icons=false) takes the picture out of the All courses card, and its name moves to
// the card's own padding: 11px in the side list, 13px in the top bar. Five scenes draw their frame inside the card, about
// that thick, and the name's first letter stood on the frame's left line (Maple Wind, Thanksgiving, Deep sea in the side
// list; those in the top bar too; found while checking Soul Passage's lamp).
// Each of the five puts the name in line with the course names: 24px in the side list, 26px in the top bar.
// Only in the Sketch card style, where the frame is drawn: Rounded and Minimal hide it (customize.css), so there the name
// stays where it was.
const {test}=require('node:test'),assert=require('node:assert/strict');
const {read}=require('./addons-fixture.cjs');
const SCENES=['maple','thanksgiving','sea'];
const FRAMED=':not([data-course-card-style=rounded]):not([data-course-card-style=minimal])';
const OLDER={};
const rule=(place,px,framed)=>'.rd[data-theme-kit][data-course-navigation='+place+'][data-show-course-icons=false]'+(framed?FRAMED:'')+' .rd-course-rail > .rd-rail-all:has(> .rd-frame){padding-left:'+px+'px!important}';

for(const scene of SCENES)test(scene+': the All courses name keeps clear of the frame while Course drawings are off',()=>{
 const css=read('themes/'+scene+'/theme.css');
 assert.equal(css.split(rule('sidebar',24,!OLDER[scene])).length-1,1,'the side list');
 assert.equal(css.split(rule('topbar',26,true)).length-1,1,'the top bar');
 // and not in Rounded or Minimal, where no frame is drawn: the new rules never come without the limit
 assert.equal(css.split(rule('topbar',26,false)).length-1,0,'the top bar rule without its card style limit');
 if(!OLDER[scene])assert.equal(css.split(rule('sidebar',24,false)).length-1,0,'the side list rule without its card style limit');
});

test('Rounded and Minimal draw no scene frame, which is why the rules leave them alone',()=>{
 assert.match(read('customize.css'),/\.rd:is\(\[data-course-card-style=rounded\],\[data-course-card-style=minimal\]\) \.rd-course-rail \.rd-frame:not\(\.ch-custom-frame\) \{ display: none; \}/);
});

test('only that state moves the name: no scene sets the All courses card\'s left padding in the top bar with the drawings on',()=>{
 for(const scene of ['starry','sea','stars','blueprint','maple','thanksgiving','train','christmas','winter','newyear']){
  const css=read('themes/'+scene+'/theme.css').replace(/\/\*[\s\S]*?\*\//g,'');
  for(const m of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)){
   if(!/\[data-course-navigation=topbar\][^,{]*\.rd-rail-all(?![\w-])[^,{]*$/.test(m[1].trim())||!/padding(-left)?:/.test(m[2]))continue;
   assert.match(m[1],/\[data-show-course-icons=false\]/,scene+': '+m[1].trim().slice(0,140));
  }
 }
});

test('what the name is put in line with: a course name still has its 14px inset with the drawings off',()=>{
 // (measured at 1707x900: course names at +25 in the side list and +27 in the top bar; the top bar's All courses
 //  card is 168px wide with the count from +129, and a name of about 73px at +27 ends at +100)
 assert.match(read('customize.css'),/\.rd\[data-show-course-icons=false\] \.rd-course-rail \.rd-rail-course:has\(> \.rd-frame\) \.rd-course-name \{ padding-left: 14px; \}/,'the course names\' own inset with the drawings off, which the All courses name now matches');
});
