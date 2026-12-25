'use strict';
// Make it yours puts the page on its easel with the page's own style. An animation that has ended but is still kept
// (fill 'forwards') is stronger than that style: the page then stood full size behind the easel until a reload.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=file=>fs.readFileSync(path.join(__dirname,'../extension',file),'utf8');
const SRC=read('studio-desk.js');

// the studio's own function, run on a page that holds these animations
function letGo(animations,mine=new Set()){
 const from=SRC.indexOf('const HOLDS='),to=SRC.indexOf('function end(){',from);assert.ok(from>0&&to>from,'the function is there');
 const context={mine,document:{body:{getAnimations:()=>animations}}};
 vm.runInNewContext(SRC.slice(from,to)+';letGo();',context);
}
const animation=(frames,playState='finished')=>({playState,cancelled:0,effect:{getKeyframes:()=>frames},cancel(){this.cancelled++;}});

test('an ended animation that still holds the page’s place or size is let go when Make it yours opens',()=>{
 for(const p of ['transform','translate','scale','rotate','clipPath','height','overflow']){
  const a=animation([{offset:0},{offset:1,[p]:'x'}]);letGo([a]);assert.equal(a.cancelled,1,p);
 }
});

test('what still runs, what only fades, and the studio’s own animation are left alone',()=>{
 const runs=animation([{transform:'none'}],'running'),fades=animation([{opacity:0},{opacity:1}]),own=animation([{transform:'none'}]);
 letGo([runs,fades,own],new Set([own]));
 assert.deepEqual([runs.cancelled,fades.cancelled,own.cancelled],[0,0,0]);
});

test('one animation that cannot be read does not keep the next from being let go; a page without animations is fine',()=>{
 const broken={playState:'finished',get effect(){throw Error('gone');},cancel(){}},held=animation([{transform:'none'}]);
 letGo([broken,held]);assert.equal(held.cancelled,1);
 letGo([]);
});

test('the page is let go before the studio measures it and puts it on the easel',()=>{
 const at=SRC.indexOf('letGo();lens(true);sync();');assert.ok(at>0);
 assert.ok(at>SRC.indexOf("html.classList.add('ch-studio');"),'after the studio is on the page');
 assert.equal(SRC.split('letGo();').length-1,1,'once, on opening');
});

// ---- the small faults of the lists
const REFRESH=read('refresh.css').replace(/\r/g,''),SELECT=read('selection.css').replace(/\r/g,''),TRAIN=read('themes/train/theme.css').replace(/\r/g,'');
test('the box that chooses a row is square, its tick is seen when it is chosen, and its reach never takes a neighbour’s press',()=>{
 const box=SELECT.match(/\.rd-source-select\.rd-source-select \{([^}]*)\}/)?.[1]||'';
 assert.match(box,/(?:^|;)width:22px/);assert.match(box,/(?:^|;)height:22px!important/);
 assert.match(SELECT,/\.rd-source-select:not\(\[aria-pressed="true"\]\) \{color:transparent!important\}/);
 assert.match(SELECT,/\.rd-source-select::after \{content:"";position:absolute;inset:-5px 0\}/);
});

test('an assignment’s last line ends before the buttons that stand over it',()=>{
 const rooms=[...REFRESH.matchAll(/\.rd-assignment-excerpt, [^{]*\.rd-assignment-meta \{ padding-right: (\d+)px; \}/g)].map(m=>+m[1]);
 assert.deepEqual(rooms,[108,116]);
});

test('Soul Passage: each panel keeps the beam’s height under it at every width, also where the window is narrow (a side of Split)',()=>{
 const panel=TRAIN.match(/> \.rd-course-information, [^{}]*> \.rd-widget, [^{}]*> \.rd-work-column, [^{}]*> \.rd-information\{border-bottom:(\d+)px solid transparent!important;background-clip:padding-box!important\}/);
 assert.ok(panel,'the room is there');assert.ok(+panel[1]>=46,'more than the beam stands out (32 px below one panel) less the 18 px between panels, and 32 px of the next one');
 const before=TRAIN.slice(0,panel.index);assert.equal(before.split('{').length,before.split('}').length,'not inside a width rule');
 assert.match(TRAIN,/@media \(max-width:1499\.98px\)\{[^}]*\.rd-main\.rd-desk\{margin-top:34px!important\}\}/);
});

test('the open drawer reached with the keyboard has its ring round the front, not through the tabs that stand behind it',()=>{
 const source=require('node:fs').readFileSync(require('node:path').join(__dirname,'../extension/studio-desk.js'),'utf8');
 assert.match(source,/\.drawer\[aria-selected="true"\]:focus-visible\{outline:0\}/);
 assert.match(source,/\.drawer\[aria-selected="true"\]:focus-visible::after\{content:"";position:absolute;inset:11px/);
});
