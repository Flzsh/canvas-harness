'use strict';
// In the side list of courses a tile keeps the height of its words, and the list scrolls. Found: two scenes
// (Christmas, Winter) give a framed tile a minimum height. In a column that scrolls, a stated minimum takes the place of
// the automatic one (the height of the tile's words), so the tiles shrank to fit the window and a three-line course
// name, or the line under a name, went behind the frame.
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const ext=path.join(__dirname,'../extension'),read=file=>fs.readFileSync(path.join(ext,file),'utf8');
const plain=css=>css.replace(/\/\*[\s\S]*?\*\//g,'');
const rules=css=>[...plain(css).matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(m=>({selectors:m[1].split(',').map(s=>s.trim()).filter(Boolean),body:m[2]}));
const dashboard=rules(read('dashboard.css'));
const scenes=fs.readdirSync(path.join(ext,'themes')).filter(id=>fs.existsSync(path.join(ext,'themes',id,'theme.css'))).sort();

test('the side list of courses scrolls inside the window',()=>{
 const rail=dashboard.find(r=>r.selectors.length===1&&r.selectors[0]==='.rd-course-rail'&&/position:sticky/.test(r.body));
 assert.ok(rail,'the list\'s base rule');
 assert.match(rail.body,/max-height:calc\(100dvh - 36px\)/);
 assert.match(rail.body,/overflow:auto/);
});

test('its tiles do not shrink below their words',()=>{
 const keep=dashboard.filter(r=>/(^|;)\s*flex-shrink:0\s*(;|$)/.test(r.body)&&r.selectors.some(s=>/\.rd-course-rail \.rd-rail-course$/.test(s)));
 assert.equal(keep.length,1,'one rule keeps the tiles\' height');
 const sel=keep[0].selectors;
 assert.ok(sel.some(s=>/\.rd-course-rail \.rd-rail-course$/.test(s)),'the course tiles');
 assert.ok(sel.some(s=>/\.rd-course-rail \.rd-rail-all$/.test(s)),'and the "All courses" tile');
 // (the bar along the top lays its tiles in a row with widths of its own: it is left alone)
 for(const s of sel)assert.match(s,/^\.rd:not\(\[data-course-navigation=topbar\]\) /,s);
});

test('a scene may set a tile\'s minimum height, never its height',()=>{
 let minimum=0;
 for(const id of scenes)for(const r of rules(read('themes/'+id+'/theme.css'))){
  if(!r.selectors.some(s=>/\.rd-course-rail\b.*\.rd-rail-course\b/.test(s)&&!/topbar/.test(s)))continue;
  if(/(^|;)\s*min-height:/.test(r.body))minimum++;
  assert.doesNotMatch(r.body,/(^|;)\s*(max-)?height:/,id+': '+r.selectors[0]);
 }
 // (the two scenes that showed the fault; a scene that drops its minimum only makes this number smaller)
 assert.ok(minimum<=scenes.length);
});
