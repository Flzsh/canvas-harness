'use strict';
// The course bar shows the whole course list when it can (cards narrow to a readable floor), and
// when it cannot, its courses scroll in a row of their own between two drawn arrows that say how many wait each way.
// (Choosing courses did not show the full course list.)
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
global.ReserveCore=require('../extension/core.js');global.ReserveUI=require('../extension/ui-utils.js');
const Dashboard=require('../extension/dashboard.js'),View=require('../extension/dashboard-view.js'),Core=global.ReserveCore;
const {dockFit}=Dashboard.helpers;
const read=name=>fs.readFileSync(path.join(__dirname,'..','extension',name),'utf8');
const SOFT='­';

test('dockFit: eight courses and All courses fit as cards in 1191px, each card as wide as the others',()=>{
 // 1707x900 after Make it yours: the room is 1207px, the cards' max width 1191px (16px less)
 assert.deepEqual(dockFit({room:1191,n:9,look:'cards',size:54}),{over:false,k:9,size:122,pitch:0,width:0,vis:0});
 // the same list on a first load (1296px of room): wider cards, still all in view
 assert.equal(dockFit({room:1280.6,n:9,look:'cards',size:54}).size,132);
 // few courses: the card's own width (the tile and 126px), no wider
 assert.equal(dockFit({room:2000,n:4,look:'cards',size:54}).size,180);
 assert.equal(dockFit({room:2000,n:4,look:'cards',size:81}).size,207);
 assert.equal(dockFit({room:300,n:1,look:'cards',size:54}).over,false,'All courses alone never scrolls');
});

test('dockFit: past the floor the bar shows whole courses only, between its arrows, and fits its room',()=>{
 assert.deepEqual(dockFit({room:1191,n:16,look:'cards',size:54}),{over:true,k:8,size:128,pitch:136,width:1188,vis:1080});
 assert.deepEqual(dockFit({room:700,n:16,look:'tiles',size:54}),{over:true,k:13,size:38,pitch:46,width:698,vis:590});
 // a scene that pads the shelf more (the train's rug runner: 36px a side) leaves the courses less room
 assert.deepEqual(dockFit({room:1191,n:9,look:'cards',size:54,pad:36}),{over:false,k:9,size:117,pitch:0,width:0,vis:0});
 assert.equal(dockFit({room:1100,n:9,look:'cards',size:54,pad:36}).over,true);
 assert.deepEqual(dockFit({room:1250,n:9,look:'cards',size:54,pad:36}),{over:false,k:9,size:123,pitch:0,width:0,vis:0});
 for(const look of ['cards','tiles'])for(let room=200;room<=2600;room+=37)for(const n of [1,2,5,9,12,16,30,61])for(const size of [37.8,54,81]){
  const fit=dockFit({room,n,look,size}),min=look==='cards'?116:36,ideal=look==='cards'?Math.round(size+126):size;
  if(fit.over){
   assert.ok(fit.k>=1&&fit.k<n,`${look} ${n} at ${room}: shows some, not all`);
   assert.ok(fit.size>=Math.min(min,ideal)&&fit.size<=ideal,`${look} ${n} at ${room}: size ${fit.size}`);
   assert.equal(fit.vis,fit.k*fit.size+(fit.k-1)*8);assert.equal(fit.width,2*(14+40)+fit.vis);assert.equal(fit.pitch,fit.size+8);
   if(fit.k>1||room>=108+min)assert.ok(fit.width<=room+.001,`${look} ${n} at ${room}: ${fit.width} wide`);
  }else{
   const used=look==='cards'?28+n*fit.size+(n-1)*8:36+n*(fit.size+8);
   assert.ok(n<2||fit.size>=Math.min(min,ideal),`${look} ${n} at ${room}`);
   if(n>1)assert.ok(used<=room+.001,`${look} ${n} at ${room}: ${used} used`);
  }
 }
});

test('card names: whole words, soft hyphens only in long words, no letter lost',()=>{
 for(const [text,want] of [['Environmental Science','Environ|mental Science'],['Engineering Design','Engineer|ing Design'],['WorldLab Seminar','World|Lab Seminar'],['Industrial Technology','Industrial Technol|ogy'],['Programming','Pro|gram|ming'],['Comfortable','Com|fort|able'],['Chemistry','Chemistry'],['Physics 2','Physics 2'],['AP Lit','AP Lit'],
  // everyday course names that stood cut at the card's edge: each breaks where English breaks it
  ['Mathematics','Mathe|matics'],['Humanities','Human|ities'],['Astronomy','Astron|omy'],['Philosophy','Philos|ophy'],['Biochemistry','Bio|chemistry'],['Macroeconomics','Macro|econom|ics'],['Assessment','Assess|ment'],
  ['Leadership','Leader|ship'],['Newspaper','News|paper'],['Networking','Net|working'],['Internship','Intern|ship'],['Geometry','Geom|etry'],['Applications','Applica|tions'],['Undergraduate','Under|graduate'],['Physical','Phys|ical']])
  assert.equal(View.dockWords(text).replaceAll(SOFT,'|'),want,text);
 for(const text of ['Environmental Science','Architectural Drawing','Geography: Rivers','a','',null])assert.equal(View.dockWords(text).replaceAll(SOFT,''),String(text??''));
 // a break is never offered within three letters of either end of a word
 for(const word of View.dockWords('Architectural Engineering Photography Introduction Environmental').split(' '))for(const piece of [word.split(SOFT)[0],word.split(SOFT).at(-1)])assert.ok(piece.length>=3,word);
});

test('the arrows say how many courses wait and where',()=>{
 assert.equal(View.dockMore('end',3),'3 more courses to the right');
 assert.equal(View.dockMore('start',1),'1 more course to the left');
 assert.equal(View.dockMore('end',0),'0 more courses to the right');
});

test('card names wrap to two lines, show a hyphen where a long word breaks and end only the second line in an ellipsis',()=>{
 const css=read('customize.css');
 const b=css.match(/\.rd \.rd-dock-words b\{([^}]*)\}/)[1];
 assert.match(b,/-webkit-line-clamp:2/);assert.match(b,/display:-webkit-box/);assert.match(b,/overflow:hidden/);assert.match(b,/hyphens:manual/);assert.match(b,/overflow-wrap:normal;word-break:normal$/);
 assert.doesNotMatch(css,/data-long/,'no rule for a long word of its own: every name follows the same rule');
 assert.doesNotMatch(read('dashboard-view.js'),/data-long/);
 // one width for every card, from the fit; no card floor of its own that would push the row past its room
 assert.match(css,/\.rd \.rd-dock\[data-look=cards\] \.rd-dock-it\{flex:0 0 var\(--rd-dock-cw,180px\);width:var\(--rd-dock-cw,180px\)/);
 assert.doesNotMatch(css,/\.rd \.rd-dock-card\{[^}]*min-width:136px/);
 assert.match(css,/\.rd \.rd-dock-card\{[^}]*grid-template-columns:var\(--rd-dock-art,40px\) minmax\(0,1fr\)/);
 // the drawing never goes under the 40px the frames are drawn round (their arcs reach ~50px in): the words start past
 // them, with or without a grade under the drawing
 assert.match(css,/\.rd \.rd-dock\[data-look=cards\]\{[^}]*--rd-dock-art:clamp\(40px,/);
 assert.match(css,/\.rd \.rd-dock\[data-look=cards\]\[data-grades\]\{--rd-dock-art:clamp\(40px,/);
 // a tall card (grades on, a bigger bar) keeps the short card's frame: the marks a frame adds at 66px stand by the
 // right edge, under the words' last letters
 assert.match(css,/\.rd \.rd-dock-card>\.rd-frame \[data-min\]\{display:none\}/);
});

test('the scrolling row: whole courses at rest, the arrows drawn in the shelf\'s inks, clay only when pressed',()=>{
 const css=read('customize.css');
 assert.match(css,/\.rd \.rd-dock\[data-over\] \.rd-dock-row\{[^}]*scroll-snap-type:x mandatory/);
 assert.match(css,/\.rd \.rd-dock\[data-over\] \.rd-dock-it\{scroll-snap-align:start/);
 assert.match(css,/\.rd \.rd-dock\[data-over\] \.rd-dock-row>\[data-out\]\{clip-path:inset\(50%\)\}/,'a course out of view is clipped away whole');
 assert.match(css,/\.rd \.rd-dock\[data-over\] \.rd-dock-row\{[^}]*width:calc\(var\(--rd-dock-vis,0px\) \+ 16px\)/,'the row is as wide as the whole courses in view (plus its own 8px lip each side)');
 assert.match(css,/\.rd \.rd-dock\[data-look=tiles\]\{--rd-dock-t:var\(--rd-dock-tt,/,'icons take the size the fit gives them');
 assert.match(css,/\.rd \.rd-dock-row \{[^}]*margin:0 -8px -10px;[^}]*overflow-x:auto/,'the row lends its lip back to the bar, so the shelf padding a scene sets still holds');
 assert.match(css,/\.rd \.rd-dock-more\[hidden\]\{display:none\}/);
 // the shelf's own pair (measured in all twelve scenes, light and dark: 6.6:1 or more), outranking a scene's
 // .rd[data-theme-kit] :is(button,...){color:inherit} (themes/starry and others), which gave light page ink on the paper
 assert.match(css,/\.rd \.rd-dock>\.rd-dock-more\{color:var\(--rd-dock-shelf-ink,var\(--rd-dock-ink\)\)\}/);
 assert.match(css,/\.rd \.rd-dock-more-tab \.wash\{fill:var\(--rd-dock-shelf\)\}/);
 assert.match(css,/\.rd \.rd-dock-more:active \.rd-dock-more-art\{color:var\(--rd-accent,#A9522F\)\}/);
 assert.match(css,/\.rd \.rd-dock-more:focus-visible\{outline:2px solid/);
 const arrows=[...css.matchAll(/\.rd \.rd-dock-more[^{]*\{([^}]*)\}/g)].map(m=>m[1]).join(';');
 assert.ok(arrows.length>200);assert.doesNotMatch(arrows,/gradient|blur|box-shadow|filter|#A9522F[^)]/i,'flat washes and ink: no gradient, glow or blur, and clay only on press');
});

test('the art rest no longer holds the bar\'s entrances at their first, invisible frame (bug 3)',()=>{
 const css=read('scene-themes.css');
 assert.match(css,/\.rd\[data-theme-kit\]\[data-kit-rest\] \*,[^{]*\{ animation-play-state:paused!important; \}/,'the rest itself stays');
 assert.match(css,/\.rd\[data-theme-kit\]\[data-kit-rest\] \.rd-dock \.rd-dock-it,[^{]*\.rd\[data-theme-kit\]\[data-kit-rest\] \.rd-dock-menu \{ animation-play-state:running!important; \}/);
 assert.match(read('customize.css'),/@keyframes rd-dock-pop\{0%\{opacity:0/,'why: the entrance starts invisible');
});

test('Course icons off hides a scene\'s picture with the drawing, and a picture in a row keeps the row\'s size (bug 4)',()=>{
 // (spelled out by scripts/css-subjects.cjs: one rule for the drawing, one for the picture; it outranks the scene's
 // .rd[data-theme-kit] .tk-icon.tk-mini { display:inline-block } by the h2)
 assert.match(read('customize.css'),/\.rd\[data-show-course-icons=false\] :is\(\.rd-assignment-course,\.rd-reader-course,\.rd-deck-header h2,\.rd-message-line,\.rd-grade-table\) \.rd-mini, \.rd\[data-show-course-icons=false\] :is\(\.rd-assignment-course,\.rd-reader-course,\.rd-deck-header h2,\.rd-message-line,\.rd-grade-table\) \.tk-mini \{ display: none; \}/);
 assert.match(read('scene-themes.css'),/\.rd\[data-theme-kit\] :is\(\.rd-assignment-course,\.rd-reader-course,\.rd-deck-header h2,\.rd-message-line,\.rd-grade-table\) \.tk-icon\.tk-mini \{ width:var\(--rd-art-row,22px\); height:var\(--rd-art-row,22px\); \}/);
});

test('a course\'s own name is the student\'s only when it differs from Canvas\'s (bug 5)',()=>{
 const own=Core.courseOwnName;
 assert.equal(own('AB Poetry-Teacher','AB Poetry-Teacher'),'');
 assert.equal(own('  ab poetry-teacher ','AB Poetry-Teacher'),'','case and spaces at the ends do not make it the student\'s');
 assert.equal(own('AB  Poetry-Teacher','AB Poetry-Teacher'),'','nor doubled spaces');
 assert.equal(own('Poetry','AB Poetry-Teacher'),'Poetry');
 assert.equal(own('My poetry','AB Poetry-Teacher'),'My poetry');
 assert.equal(own('Poetry nickname',['AB Poetry-Teacher','Poetry nickname']),'','Canvas\'s nickname is Canvas\'s too');
 const long='A'.repeat(130);assert.equal(own(long.slice(0,100),long),'','the field keeps 100 letters of a longer Canvas name');
 assert.equal(own('','AB Poetry-Teacher'),'');assert.equal(own(undefined,'AB Poetry-Teacher'),'');assert.equal(own('  ','x'),'');
 assert.equal(own('Poetry',['',null]),'Poetry');
});
