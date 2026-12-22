'use strict';
// Split's pieces are drawn with the art the extension already has for the same job. The scroll rail is Home's rail
// beside the PDF reader (dashboard.js), the strip's edge that rail's hairline lying down, a control's hover Home's bar
// wash, the focused title's mark desk-art.js's clay "chosen" stroke, the second tag of a slot the title's own paper, K's
// buttons the shell's pen-framed button, and the drop place the studio's drop-here gold. These tests hold each copy to
// the art it was taken from.
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=name=>fs.readFileSync(path.join(__dirname,'../extension',name),'utf8');
const SRC=read('desk-shell.js'),DASH=read('dashboard.js'),KSRC=read('desk-kinds.js');
const CSS=SRC.slice(SRC.indexOf('const CSS='),SRC.indexOf('// ---------------------------------------------------------------- start and stop'));
// a function's whole text, found by its name and its braces
function fnText(src,name){
 const at=src.indexOf('function '+name+'(');assert.ok(at>=0,name);
 let i=src.indexOf('{',src.indexOf(')',at)),depth=0;
 for(;i<src.length;i++){if(src[i]==='{')depth++;else if(src[i]==='}'&&--depth===0)break;}
 return src.slice(at,i+1);
}
const lineOf=(src,start)=>{const at=src.indexOf(start);assert.ok(at>=0,start);return src.slice(at,src.indexOf('\n',at));};
const rule=sel=>{const at=CSS.indexOf(sel+'{');assert.ok(at>=0,sel);return CSS.slice(at,CSS.indexOf("}'",at)+1);};
const shell=(()=>{const env=vm.createContext({});vm.runInContext(lineOf(SRC,'const RAIL_INK=')+'\n'+lineOf(SRC,'const wobble=')+'\n'+['edgeSVG','thumbSVG','ringPath'].map(n=>fnText(SRC,n)).join('\n')+'\nthis.out={RAIL_INK,edgeSVG,thumbSVG,ringPath};',env);return env.out;})();
const home=(()=>{const env=vm.createContext({});vm.runInContext(lineOf(DASH,'const RAIL_INK=')+'\n'+lineOf(DASH,'const wobble=')+'\n'+['edgeSVG','thumbSVG'].map(n=>fnText(DASH,n)).join('\n')+'\nthis.out={RAIL_INK,edgeSVG,thumbSVG};',env);return env.out;})();
const paths=s=>[...String(s).matchAll(/<path ([^>]*)\/>/g)].map(m=>m[1]);

test('the scroll rail is Home\'s drawn rail: the same inks, the same hairline and the same kraft thumb, size for size',()=>{
 assert.deepEqual(JSON.parse(JSON.stringify(shell.RAIL_INK)),JSON.parse(JSON.stringify(home.RAIL_INK)));
 for(const ink of ['light','dark'])for(const h of [60,333,852,1200]){
  assert.deepEqual(paths(shell.edgeSVG(h,shell.RAIL_INK[ink])),paths(home.edgeSVG(h,home.RAIL_INK[ink])),'track '+h+' '+ink);
  assert.match(shell.edgeSVG(h,shell.RAIL_INK[ink]),new RegExp('viewBox="0 0 14 '+h+'" width="14" height="'+h+'"'));
 }
 for(const ink of ['light','dark'])for(const th of [24,39,40,140,500])assert.equal(shell.thumbSVG(th,shell.RAIL_INK[ink]),home.thumbSVG(th,home.RAIL_INK[ink]),'thumb '+th+' '+ink);
 // (a wobbling hairline: one quadratic segment every 24 px, not a ruled bar)
 assert.equal((shell.edgeSVG(500,shell.RAIL_INK.light).match(/ Q/g)||[]).length,20);
});

test('the rail draws with them and no grey bar is left; the thumb is drawn again only when its length or ink changes',()=>{
 const rail=CSS.slice(CSS.indexOf('.rail{'),CSS.indexOf('.tray{'));
 assert.doesNotMatch(rail,/rgb\(43 42 39\/\.(?:18|45)\)/,'the translucent grey track and thumb');
 assert.doesNotMatch(rail,/background|border-radius/,'nothing of the rail is a CSS shape');
 assert.match(rail,/\.rail\{position:absolute;width:12px;pointer-events:auto;touch-action:none\}/,'the rail keeps its 12 px column and its presses');
 const paint=fnText(SRC,'paintRail');
 assert.match(paint,/rail\.innerHTML='<i><\/i><b><\/b>'/,'the same two parts');
 assert.match(paint,/if\(rail\.drawnH!==hgt\|\|rail\.drawnInk!==ink\)\{[^}]*rail\.firstChild\.innerHTML=edgeSVG\(hgt,ink\);\}/);
 assert.match(paint,/if\(b\.drawnH!==thumb\|\|b\.drawnInk!==ink\)\{[^}]*b\.innerHTML='<svg[^}]*thumbSVG\(thumb,ink\)/);
 // a scroll only moves the thumb: the one write outside those two branches is its top
 const loose=paint.replace(/if\(rail\.drawnH[^}]*\}/,'').replace(/if\(b\.drawnH[^}]*\}/,'');
 assert.equal((loose.match(/innerHTML=/g)||[]).length,1,'only the rail\'s first making writes markup');
 assert.match(loose,/b\.style\.top=Math\.round\(\(root\.scrollY\|\|0\)\/max\*\(hgt-thumb\)\)\+'px';/);
 assert.match(SRC,/listen\(root,'scroll',\(\)=>raf\(L,'rail',\(\)=>paintRail\(L\)\),\{passive:true\}\);/,'one paint a frame at most');
 // the press on the thumb is still found by its <b>
 assert.match(fnText(SRC,'railDrag'),/const b=event\.target\.closest\?\.\('b'\)/);
});

// (the strip above the sides is gone, its edge with it; what it held is Split's card under each
//  side's Split button. Each side's strap wears the paper and ink at that side's top, and the divider the tab's.)
test('no strip: each strap wears its own side\'s paper and ink, the divider its look\'s ink, written only when they change',()=>{
 assert.doesNotMatch(SRC,/class="strip"|function paintStrip|function edgeLine/,'the strip and its edge are gone');
 assert.match(rule('.tag'),/background:var\(--side-paper,#F3F1EA\);color:var\(--side-ink,#2B2A27\);--mt-on:var\(--side-ink,#2B2A27\);--mt-ink:var\(--side-ink,#2B2A27\)/);
 assert.match(CSS,/\.divider\{position:absolute;pointer-events:auto;background:var\(--desk-paper,#FAF9F5\);/);
 assert.match(CSS,/\.divider \.strap svg path:first-child,\.grip svg path\{stroke:var\(--desk-ink,#141413\)\}/,'the strap\'s ink edge and the grip in the look\'s ink');
 const paint=fnText(SRC,'paintLooks');
 assert.match(paint,/if\(L\.deskLook!==key\)\{/,'the desk\'s look is written only when it changes');
 assert.match(paint,/if\(P\.lookKey===k\)continue;P\.lookKey=k;/,'a side\'s look is written only when it changes');
 // no glow, blur, gradient or grey shadow in the desk's own look (the house rules for Split's art)
 assert.doesNotMatch(CSS,/gradient\(|blur\(|drop-shadow|text-shadow/);
});

test('a control\'s hover is Home\'s bar wash',()=>{
 const refresh=read('refresh.css');
 assert.match(refresh,/\.rd \.rd-toolbar \.rd-tools \.rd-tb-tool:hover[^{]*\{ background: color-mix\(in srgb, #F6DE9A 38%, transparent\);/);
 // (in the side's own ink)
 assert.match(CSS,/\.ctl:hover\{background:color-mix\(in srgb,#F6DE9A 38%,transparent\);color:var\(--side-ink,#2B2A27\)\}/);
 assert.doesNotMatch(CSS,/rgb\(43 42 39\/\.06\)/);
 assert.match(CSS,/\.ctl\[aria-disabled=true\]\{opacity:\.38;cursor:default;pointer-events:none\}/,'disabled as it was');
});

test('the focused title\'s mark is desk-art.js\'s clay chosen stroke, only on the focused pane',()=>{
 const art=read('desk-art.js'),mark='M5.1 22.45q3.5-1.05 7-.3q3.4.75 6.8-.45';
 assert.ok(art.includes('d="'+mark+'"')||art.includes('d=\\"'+mark+'\\"'),'the mark is desk-art.js\'s');
 const under=lineOf(SRC,'const UNDER=');
 assert.ok(under.includes('d="'+mark+'"')&&under.includes('stroke="#A9522F"'));
 assert.doesNotMatch(CSS,/text-decoration:underline/,'no CSS underline');
 const uses=[...CSS.matchAll(/([^{}']*)\{[^{}]*'\+UNDER\+'/g)].map(m=>m[1]);
 assert.deepEqual(uses,['.sheet[data-desk-focused="1"] .title::after']);
});

test('the second tag of a slot is the title\'s own paper, unchosen: no flat box, no see-through',()=>{
 const ftab=rule('.ftab');
 assert.match(ftab,/border-image:var\(--strip-art\) 11 10 11 16 fill\//,'the title strip, as .title and .held-tag');
 assert.match(ftab,/background:var\(--strip-bg,none\)/);
 assert.doesNotMatch(ftab,/opacity|border-radius|#EBDBBC/);
 // a size smaller than the title: its 22 px box, the strip's slices at 10/11 (the strip has its own 80 x 24 size, below)
 assert.match(rule('.title'),/height:24px;[^}]*border-image:var\(--strip-art\) 11 10 11 16 fill\/11px 10px 11px 16px stretch/);
 assert.match(ftab,/max-width:160px;height:22px;margin:0 2px;padding:0 8px 0 13px;[^}]*fill\/10px 9px 10px 14\.5px stretch/,'the box it had, 21 px of padding');
 // the fit stays as it was: textWidth (13 px text + 32) - 12 + 4, over 12 px text + 21 px of padding + 2 px a side
 assert.match(SRC,/const tabsW=tabs\.reduce\(\(a,t\)=>a\+Math\.min\(160,textWidth\(titleOf\(L,t\),false\)-12\)\+4,0\);/);
 assert.match(SRC,/ruler\.font=\(bold\?'700':'500'\)\+' 13px '\+READ;return Math\.ceil\(ruler\.measureText\(text\)\.width\)\+32;/,'what -12 is reckoned against');
});

test('the title strip is given its own 80 x 24 size, so a tag under 80 px wide cuts it as a wide one does',()=>{
 // desk-art.js draws the strip with a viewBox only; a sizeless strip is fitted into each tag, and a short "Home" tag
 // drew it under 24 px tall, its 11 px slices meeting on the eyelet (a seam through the middle, in the 1x pictures too)
 const env=vm.createContext({});vm.runInContext(read('desk-art.js'),env);
 const raw=env.ReserveDeskArt.svg('title-strip');
 assert.doesNotMatch(raw.slice(0,raw.indexOf('>')),/\swidth=/,'the drawing itself carries no size (else this is not needed)');
 const line=/\n const sized=(s=>[^\n]+);\n/.exec(SRC);assert.ok(line,'the shell sizes it');
 const sized=vm.runInNewContext(line[1]);
 const got=sized(raw);
 assert.ok(got.startsWith('<svg width="80" height="24" xmlns='),got.slice(0,60));
 assert.equal(got.replace(' width="80" height="24"',''),raw,'only the size is added');
 assert.equal(sized(got),got,'and only once');assert.equal(sized(''),'');
 assert.match(SRC,/const strip=sized\(Art\(\)\?\.svg\?\.\('title-strip'\)\|\|''\);/,'the shell\'s tags use the sized strip');
});

test('K\'s buttons are the shell\'s pen-framed button',()=>{
 const pen=s=>{const m=/\n const PEN='([^'\n]+)';/.exec(s);assert.ok(m);return m[1];};
 assert.equal(pen(KSRC),pen(SRC),'the same pen frame');
 const K=require('../extension/desk-kinds.js').CSS;
 assert.match(K,/\.dk-btn\{position:relative;[^}]*border-radius:12px;background:#FAF9F5;[^}]*box-shadow:2px 3px 0 #E3D9C6;/);
 assert.match(CSS,/\.btn\{[^}]*background:#FAF9F5;[^}]*box-shadow:2px 3px 0 #E3D9C6\}/,'as the shell\'s .btn is');
 const after=/\.dk-btn::after\{([^}]*)\}/.exec(K);assert.ok(after);
 assert.ok(after[1].includes('-webkit-mask-box-image:'+pen(SRC)),'framed by the pen');
 assert.match(after[1],/inset:-4px;border:13px solid transparent;pointer-events:none/,'as .btn::after');
 assert.match(K,/\.dk-btn\.plain\{padding:3px 10px\}/);assert.match(K,/\.dk-lens \.dk-btn\{min-height:24px;padding:2px 8px;font-size:12px\}/,'the size classes stay');
});

test('K\'s sheets are the shell\'s paper; the facts are kraft title tags when desk-art.js is there; the notes line is the Picker\'s',()=>{
 const K=require('../extension/desk-kinds.js').CSS;
 assert.match(K,/\.dk-sheet\{[^}]*background:#FFFDF8;/);assert.doesNotMatch(K,/#FFFFFF/i);
 const rule=/\.dk-notes textarea\{[^}]*(border-bottom:[^;}]+)[;}]/.exec(K)[1],search=/\.dk-search\{[^}]*(border-bottom:[^;}]+)[;}]/.exec(K)[1];
 assert.equal(rule,search);
 // with the drawings loaded first (the feature's order), the facts take the title strip in their own washes
 const env=vm.createContext({});vm.runInContext(read('desk-art.js'),env);vm.runInContext(KSRC,env);
 const css=env.ReserveDeskKinds.CSS,strip=env.ReserveDeskArt.svg('title-strip');
 const facts=/\.dk-reading \.facts span\{([^}]*)\}\n/.exec(css.slice(css.indexOf('[data-tone="state"]{background:#DCE6CF}')))?.[1]||'';
 assert.match(facts,/border-image:url\("data:image\/svg\+xml,[^"]+"\) 11 10 11 16 fill\/10px 9px 10px 14\.5px stretch/);
 assert.match(facts,/height:22px;padding:0 8px 0 13px;[^}]*line-height:22px;/,'the second tag\'s size');
 for(const [sel,wash] of [['span','#EBD5B3'],['[data-tone="due"]','#F2DC8E'],['[data-tone="state"]','#DCE6CF']]){
  const m=new RegExp('\\.dk-reading \\.facts '+sel.replace(/[[\]"=.]/g,'\\$&')+'\\{[^}]*url\\("data:image/svg\\+xml,([^"]+)"\\)').exec(css.slice(css.indexOf('[data-tone="state"]{background:#DCE6CF}')));
  const own=strip.replace(/^<svg /,'<svg width="80" height="24" ');
  assert.ok(m,sel);assert.equal(decodeURIComponent(m[1]),own.replace('fill="#EBD5B3"','fill="'+wash+'"'),sel+': the strip at its own 80 x 24, in '+wash);
 }
 // without them, the flat chips as before
 assert.doesNotMatch(K,/\.facts span\{display:inline-block/);
});

test('the drop place is the studio\'s drop-here gold, a solid drawn line; its name is on the title\'s paper',()=>{
 const studio=read('studio-desk.js');
 assert.match(studio,/\.mk \.fb\{stroke:#F6C04A;stroke-width:5\.5px\}\.mk \.fp\{stroke:#9A6F12;stroke-width:1\.6px\}/);
 assert.match(CSS,/\.place \.fb\{stroke:#F6C04A;stroke-width:5\.5px\}\.place \.fp\{stroke:#9A6F12;stroke-width:1\.6px\}/);
 assert.doesNotMatch(CSS,/dasharray:7 5/);
 const z=fnText(SRC,'traceZone');
 assert.match(z,/'<path class="fb" d="'\+ringPath\(w,h,m,\{dx:1\.2,dy:1\.4\}\)\+'"\/><path class="fp" d="'\+ringPath\(w,h,m,\{k:7,over:4\}\)\+'"\/>'/);
 assert.match(z,/if\(!H\|\|H\.zone===z\)return;/,'drawn once for each place, not on every move');
 // (its name under the slot's 30 px tag row, so it never lies on the slot's own title tag; 12 px in on a short place)
 assert.match(z,/left:\(x\+12\)\+'px',top:\(y\+Math\.max\(12,Math\.min\(SIZE\.tag\+6,h-36\)\)\)\+'px'/,'the name clear of the title tag');
 const band=shell.ringPath(800,600,6,{dx:1.2,dy:1.4}),pen=shell.ringPath(800,600,6,{k:7,over:4});
 assert.match(band,/Z$/,'the band closes');assert.match(pen,/ L[\d.-]+ [\d.-]+$/,'the pen runs on past its start');
 const pts=[...band.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map(m=>[+m[1],+m[2]]);
 assert.ok(pts.every(([x,y])=>x>-2&&x<803&&y>-2&&y<603),'inside the place');
 assert.ok((band.match(/ Q/g)||[]).length>=Math.round(2*(788+588)/24)-4,'a point every 24 px or so');
 assert.match(rule('.place-name'),/border-image:var\(--strip-art\) 11 10 11 16 fill\/11px 10px 11px 16px stretch;background:var\(--strip-bg,none\)/,'the title strip, as .held-tag');
 assert.doesNotMatch(rule('.place-name'),/#E4C79F|border-radius/);
});

test('a side whose cover lifts wears its own look of that moment, not the one it said while it loaded',()=>{
 const dark={paper:'#14193a',ink:'#f3efe4'},white={paper:'#ffffff',ink:'#2d3b45'},mine={paper:'#141a3e',ink:'#f3efe4'},worn=[];
 const win={},P={cover:{},frame:{contentWindow:win},sheet:{toggleAttribute:(k,on)=>{dim=on;},style:{setProperty:(k,v)=>{if(k==='--side-paper')worn.push(v);}}}};let dim=null,want='frame';
 const L={deskLook:'',layer:{style:{setProperty(){}}},s:{panes:[{id:'b'}]},panes:new Map([['b',P]]),looks:new Map([['b',white]])};let read=0;
 const run=new Function('tabLook','Bus','paneRec','wantOf','night','return '+fnText(SRC,'paintLooks'))(()=>dark,()=>({lookOf:w=>{read++;return w===win?mine:null;}}),()=>null,()=>want,new Function(/ const night=[^\r\n]+/.exec(SRC)[0]+';return night;')());
 run(L);P.cover=null;run(L);run(L);
 assert.deepEqual(worn,[dark.paper,mine.paper],'the tab\'s under the cover, then its own; never the bare page\'s white');assert.equal(read,1,'read once, as the cover goes');assert.equal(dim,true);
 // a quiz's still takes the side: the tab's look, not the white page that was there before it; the parts follow (data-night)
 L.looks.set('b',white);run(L);assert.equal(dim,false,'a white Canvas page: its strap is white');want='still:quiz';run(L);assert.deepEqual([worn.at(-1),dim],[dark.paper,true]);
 const K=require('../extension/desk-kinds.js').CSS;for(const part of ['.dk','.dk-btn','.dk-sheet','.dk-reading .facts span'])assert.ok(K.includes('[data-night] '+part+'{')||K.includes('[data-night] '+part+','),part);
});
