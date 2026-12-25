'use strict';
// The panels' house art. New pieces that were plain CSS shapes take the art the extension already has for
// the same job: the Due list and Add a task card
// (Home's drawn sheet), Home beside the PDF reader (the rail's pen and hairline), the studio's page hotspots (the gold
// marker frame), a grade in the dock (a flat paper wash), the PDF view's places (the float's offset shadow) and the AI
// panel in a Split pane (the PDF view's stitched strap). No blur anywhere; nothing ruled.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const ext=f=>path.join(__dirname,'../extension',f),read=f=>fs.readFileSync(ext(f),'utf8');
const WIDGETS=read('widgets.css'),RESP=read('responsive-layout.css'),CUSTOM=read('customize.css'),HOST=read('pdf-host.css'),STUDIO=read('studio-desk.js'),PANE=read('mt-pdf-pane.js'),REFRESH=read('refresh.css');
// the declarations of the rule whose selector list is exactly `sel` (the first one)
const rule=(css,sel)=>{const at=css.indexOf(sel+' {')>=0?css.indexOf(sel+' {'):css.indexOf(sel+'{');assert.ok(at>=0,'rule '+sel);return css.slice(css.indexOf('{',at)+1,css.indexOf('}',at));};
const prop=(body,name)=>{const m=new RegExp('(?:^|;)\\s*'+name+'\\s*:([^;]+)').exec(body);return m?m[1].trim():null;};
// every shadow of a box-shadow value, split at its top-level commas; each [x, y, blur, spread] in px (missing = 0)
const shadows=value=>{const out=[];let depth=0,start=0;for(let i=0;i<=value.length;i++){const c=value[i];if(c==='(')depth++;else if(c===')')depth--;else if((c===','&&!depth)||i===value.length){out.push(value.slice(start,i).trim());start=i+1;}}
 return out.filter(s=>s&&s!=='none').map(s=>{const lengths=s.replace(/\b(?:rgb|rgba|color-mix|var)\([^()]*(?:\([^()]*\)[^()]*)*\)/g,' ').replace(/#[0-9a-f]{3,8}\b/gi,' ').replace(/\binset\b/,' ').trim().split(/\s+/).filter(Boolean).map(t=>parseFloat(t));return [0,1,2,3].map(i=>lengths[i]||0);});};
const noBlur=(value,what)=>{const list=shadows(value);assert.ok(list.length,what+': a shadow');for(const [,,blur] of list)assert.equal(blur,0,what+': no blur in "'+value+'"');return list;};
const PEN_D=/d='(M24 6\.2C34[^']+)'/.exec(REFRESH)?.[1];

test('the Due list and Add a task card: Home\'s drawn sheet (pen edge, the wash stopping at it, a drawn offset shadow), no blur',()=>{
 const shell=rule(WIDGETS,'.rd .rd-plan-picker,.rd .rd-plan-addpop');
 assert.equal(prop(shell,'border-image'),'var(--rd-pen-line) 30 / 14px / 0 stretch','the pen of Home\'s panels (refresh.css .rd-utility-dialog)');
 assert.match(REFRESH,/\.rd \.rd-utility-dialog:is\(\[data-docked=true\], :not\(\[data-docked\]\)\)[^{]*\{[^}]*border-image: var\(--rd-pen-line\) 30 \/ 14px \/ 0 stretch/,'the same pen as the panels');
 assert.equal(prop(shell,'border'),'1.5px solid var(--rd-ink)','the same size as before, and the edge wherever the pen is taken off');
 assert.equal(prop(shell,'background'),'var(--rd-surface) padding-box','the paper stops at the pen');
 const [[x,y]]=noBlur(prop(shell,'box-shadow'),'the shell');assert.ok(x>0&&y>0,'down and right, as the update slip\'s 3px 4px');
 noBlur(prop(rule(WIDGETS,'.rd[data-theme=dark] .rd-plan-picker,.rd[data-theme=dark] .rd-plan-addpop'),'box-shadow'),'the shell in the dark theme');
 assert.doesNotMatch(shell,/rotate|transform|translate/,'not turned: Due measures its box and its opening moves it');
 // a kit's ink can be light on a dark paper (starry: cream on navy); the house pen's ink is fixed, so a kit keeps its own
 assert.equal(prop(rule(WIDGETS,'.rd[data-theme-kit] .rd-plan-picker,.rd[data-theme-kit] .rd-plan-addpop,.rd[data-rd-data-theme] .rd-plan-picker,.rd[data-rd-data-theme] .rd-plan-addpop'),'border-image'),'none');
 // the card styles a student picks keep their own edge: their border shorthand resets the pen, later and more specific
 for(const style of ['rounded','minimal']){const at=WIDGETS.indexOf(`.rd[data-course-card-style=${style}] .rd-plan-sheet, .rd[data-course-card-style=${style}] .rd-plan-pop, .rd[data-course-card-style=${style}] .rd-plan-picker, .rd[data-course-card-style=${style}] .rd-plan-addpop {border:`);assert.ok(at>WIDGETS.indexOf('.rd .rd-plan-picker,.rd .rd-plan-addpop {'),style+' comes later and sets border');}
 // the class names the scenes and focus-room.js use are the same (train's rule still names them)
 assert.match(read('themes/train/theme.css'),/ \.rd-plan-sheet, [^{}]* \.rd-plan-pop, [^{}]* \.rd-plan-picker, [^{}]* \.rd-plan-addpop\{background:var\(--tk-paper,var\(--rd-surface\)\)!important;border-image:none!important\}/);
 assert.match(read('focus-room.js'),/pop\.className='rd-plan-addpop rd-worklist'/);
});

test('the Due list\'s rows: parted by the Hand-in list\'s pencil hairline, not a ruled line; the 1px is kept',()=>{
 assert.doesNotMatch(WIDGETS,/\.rd-worklist-row \+ \.rd-worklist-row \{border-top:1px solid var\(--rd-plan-hair\)/,'the ruled line is gone');
 assert.equal(prop(rule(WIDGETS,'.rd .rd-worklist-row + .rd-worklist-row'),'border-top'),'1px solid transparent','its room is kept: the same heights');
 const line=rule(WIDGETS,'.rd .rd-worklist-row + .rd-worklist-row::before'),hand=rule(WIDGETS,'.rd .ch-handin-row+.ch-handin-row::before');
 const mask=b=>/-webkit-mask:(url\("[^"]+"\))/.exec(b)?.[1];
 assert.ok(mask(hand),'the Hand-in hairline');assert.equal(mask(line),mask(hand),'the same drawing');
 assert.match(line,/mask:url\("[^"]+"\) center\/100% 100% no-repeat;/);
 assert.equal(prop(line,'background'),'var(--rd-plan-hair)','in the list\'s own hair colour (scene aware)');
 assert.equal(prop(line,'pointer-events'),'none');
 assert.equal(prop(rule(WIDGETS,'.rd .rd-worklist-row'),'position'),'relative');
 assert.match(WIDGETS,/\.rd \.rd-worklist-row:hover::before, \.rd \.rd-worklist-row:hover \+ \.rd-worklist-row::before, \.rd \.rd-worklist-row\[data-open=true\]::before, \.rd \.rd-worklist-row\[data-open=true\] \+ \.rd-worklist-row::before \{opacity:0;\}/,'no line touches the row under the pointer or the open one');
});

test('Home beside the PDF reader: the rail\'s presses have the house pen, its tray the rail\'s hairline, its hovers Home\'s bar wash',()=>{
 const press=rule(RESP,'.rd-rail-press');
 assert.equal(prop(press,'border-image'),'var(--rd-rail-pen) 30 / 9px / 1px stretch');
 assert.equal(prop(press,'border'),'1.3px solid #2B2A27','the same size');assert.equal(prop(press,'background'),'#FFFDF8 padding-box');
 noBlur(prop(press,'box-shadow'),'the press\'s kraft wash');assert.equal(prop(press,'height'),'20px');
 assert.equal(prop(rule(RESP,'.rd-rail-press[data-word=share]'),'border-image-source'),'var(--rd-rail-pen-clay)','Share, the chosen card\'s press, in clay');
 assert.match(prop(rule(RESP,'.rd-rail-press:hover'),'background-color'),/^color-mix\(in srgb,#F6DE9A 38%,#FFFDF8\)$/);
 const tray=rule(RESP,'.rd-rail-tray');
 assert.equal(prop(tray,'border-top'),'1.3px solid transparent');assert.match(prop(tray,'background'),/^var\(--rd-rail-hair,none\) 2px -1px\/calc\(100% - 4px\) 4px no-repeat border-box,#FBF8F1$/);
 assert.doesNotMatch(RESP,/dashed/,'nothing dashed');
 assert.equal(prop(rule(RESP,'.rd-rail-tuck:hover'),'background'),'color-mix(in srgb,#F6DE9A 38%,transparent)','Home\'s bar hover wash');
 assert.match(REFRESH,/\.rd \.rd-toolbar \.rd-tools \.rd-tb-tool:hover[^{]*\{ background: color-mix\(in srgb, #F6DE9A 38%, transparent\);/);
 assert.doesNotMatch(RESP,/rgb\(43 42 39 \/ \.07\)|rgb\(210 200 178 \/ \.1\)/,'no grey hover box');
 // the dark rail: background-color only, so the paper still stops at the pen
 assert.doesNotMatch(rule(RESP,'.rd-rail-layer[data-theme=dark] .rd-rail-press'),/background:/);
 // the pens are drawn in widgets.css (this layer only places and sizes, and has no url() of its own)
 assert.doesNotMatch(RESP,/url\(/);
 const vars=rule(WIDGETS,'.rd-rail-layer'),dark=rule(WIDGETS,'.rd-rail-layer[data-theme=dark]');
 for(const [body,ink,clay,track] of [[vars,'2B2A27','A9522F','C9C5BA'],[dark,'D2C8B2','D38B64','5D5A50']]){
  const pen=/--rd-rail-pen:url\("([^"]+)"\)/.exec(body)[1],penClay=/--rd-rail-pen-clay:url\("([^"]+)"\)/.exec(body)[1],hair=/--rd-rail-hair:url\("([^"]+)"\)/.exec(body)[1];
  assert.ok(PEN_D&&pen.includes(`d='${PEN_D}'`)&&penClay.includes(`d='${PEN_D}'`),'the house pen\'s own path (refresh.css --rd-pen-line)');
  assert.match(pen,new RegExp(`stroke='%23${ink}' stroke-width='4\\.6'`));assert.match(penClay,new RegExp(`stroke='%23${clay}'`));
  assert.match(hair,new RegExp(`stroke='%23${track}' stroke-width='1\\.3'`),'the rail\'s track ink and weight (dashboard.js RAIL_INK, edgeSVG)');
 }
 const RAIL=read('dashboard.js');assert.match(RAIL,/light:\{ink:'#2B2A27',kraft:'#E4C79F',track:'#C9C5BA',paper:'#FFFDF8',clay:'#A9522F'\},dark:\{ink:'#D2C8B2',kraft:'#7A5C3E',track:'#5D5A50',paper:'#2C2E29',clay:'#D38B64'\}/);
 // the flat hairline bows as edgeSVG's track does: a Q every 24 units, the control point off the line by sin(n*12.9898)*.7
 const d=/--rd-rail-hair:url\("[^"]*d='([^']+)'/.exec(vars)[1],qs=[...d.matchAll(/Q(\d+) ([\d.]+) (\d+) ([\d.]+)/g)];
 assert.equal(qs.length,14);qs.forEach((q,k)=>{assert.equal(+q[3],24*(k+1));assert.ok(Math.abs(+q[2]-(2+Math.sin((k+1)*12.9898)*.7))<.06,'bow '+k);});
});

test('the studio\'s page hotspots: drawn round in the part\'s gold marker and pen (Bench.INK.frame), never a grey box or a CSS ring',()=>{
 assert.doesNotMatch(STUDIO,/\.hot:hover[,{]|rgba\(20,20,19,\.07\)|box-shadow:0 0 0 1\.6px/,'no grey wash and no ring');
 assert.doesNotMatch(/\.hot\{[^}]*\}/.exec(STUDIO)[0],/box-shadow|background:(?!none)/,'the press itself stays bare');
 assert.match(STUDIO,/\.hot:focus-visible\{outline:0\}/);
 assert.match(STUDIO,/\.hot \.hk\{position:absolute;left:0;top:0;width:1px;height:1px;overflow:visible;pointer-events:none;opacity:0;transition:opacity \.14s ease-out\}/,'the frame takes no press: the hotspot\'s box is the same');
 assert.match(STUDIO,/\.hot:hover \.hk,\.hot:focus-visible \.hk\{opacity:1\}/,'under the pointer and the keys alike');
 // the marker's own inks, as the part's frame (.mk) has them, clay while pressed
 assert.match(STUDIO,/\.mk \.fb\{stroke:#F6C04A;stroke-width:5\.5px\}\.mk \.fp\{stroke:#9A6F12;stroke-width:1\.6px\}/);
 assert.match(STUDIO,/\.hot \.hk \.fb\{stroke:#F6C04A;stroke-width:5\.5px\}\.hot \.hk \.fp\{stroke:#9A6F12;stroke-width:1\.6px\}/);
 assert.match(STUDIO,/\.hot:active \.hk \.fb,\.hot:active \.hk \.fp\{stroke:#A9522F\}/);
 assert.match(STUDIO,/\.still \.hot \.hk\{transition:none\}|,\.still \.hot \.hk\{transition:none\}/);assert.match(STUDIO,/prefers-reduced-motion:reduce\)\{[^}]*\.hot \.hk\{transition:none\}/);
 assert.match(STUDIO,/forced-colors:active\)\{button:focus-visible,\.hot:focus-visible\{outline:3px solid Highlight\}\.mk,\.ztag \.tp,\.hot \.hk\{display:none\}/,'in forced colours the focus is the system ring');
 assert.match(STUDIO,/role="tab" aria-selected="false" tabindex="-1" aria-label="\$\{E\('Show '\+names\[i\]\+' on the canvas'\)\}"><svg class="hk" aria-hidden="true" focusable="false"><\/svg><\/button>/,'the same press, its name and role; the drawing hidden from readers');
 assert.match(STUDIO,/k\.innerHTML=paths\(INK\.frame\(p\.box,INK\.seedOf\(names\[i\]\)\)\)/,'the part\'s own frame drawing');
 assert.match(STUDIO,/const p=INK\.place\(\[3,0,r\.width\+1,h\],F\?\[F\[0\]-x,F\[1\]-y,F\[2\]-x,F\[3\]-y\]:null\)/,'kept inside the canvas\'s face, as a part\'s frame is');
 assert.match(STUDIO,/if\(k\.dataset\.wh!==wh\)\{k\.dataset\.wh=wh;/,'drawn again only when its box changes');
 // the frame drawing is pure: the same box and seed give the same lines, closed marker then pen
 globalThis.ReserveStudioBench=undefined;
 const Bench=(()=>{try{require('../extension/studio-bench.js');}catch{}return globalThis.ReserveStudioBench;})();
 if(Bench?.INK){const a=Bench.INK.frame([0,0,64,22],Bench.INK.seedOf('Planner')),b=Bench.INK.frame([0,0,64,22],Bench.INK.seedOf('Planner'));assert.deepEqual(a,b);assert.deepEqual(a.map(x=>x[0]),['fb','fp']);}
});

test('a grade in the dock: nothing behind the figure, the number and its line in the card\'s own ink',()=>{
 // (under a pack the patch was the theme's dark paper on
 //  a cream card, a dark blob over every grade)
 assert.doesNotMatch(CUSTOM,/--rd-dock-gm-paper/,'no paper of its own for the grade');
 for(const m of CUSTOM.matchAll(/([^{}]*\.rd-grade-n[^{}]*)\{([^}]*)\}/g))assert.doesNotMatch(m[2],/background|box-shadow|border-radius/,'nothing laid behind the number: '+m[1].trim());
 assert.equal(prop(rule(CUSTOM,'.rd .rd-dock-it .rd-dock-card .rd-dock-gm'),'color'),'var(--rd-dock-label-ink,var(--rd-ink))','the card\'s own ink, as its words');
 // (under an icon the grade stands on the shelf: the ink of the course's name there, not the card's; a dark scene's pale card
 //  ink on the light kraft shelf measured 1.2:1)
 //  (a scene's sheet has `.rd[data-theme-kit] :is(button,label,span,...){color:inherit}`, (0,2,1): the grade's rule must
 //  be at least as heavy as the name's, (0,3,0), or the span takes the page's ink)
 const name=prop(rule(CUSTOM,'.rd .rd-dock-it .rd-dock-name'),'color');
 assert.equal(name,'var(--rd-dock-shelf-ink,var(--rd-ink,#141413))');
 assert.equal(prop(rule(CUSTOM,'.rd .rd-dock-it > .rd-dock-gm'),'color'),name,'an icon\'s grade in the ink of the course\'s name on the shelf');
 const always=/\.rd\[data-dock-names-always=true\] \.rd-dock\[data-look=tiles\] \.rd-dock-name\{[^}]*color:([^;}]+)/.exec(CUSTOM);
 assert.ok(always,'the always-shown name has its own ink');
 assert.equal(prop(rule(CUSTOM,'.rd[data-dock-names-always=true] .rd-dock[data-look=tiles] .rd-dock-it > .rd-dock-gm'),'color'),always[1].trim(),'with the names always shown, the grade in the name\'s ink');
 assert.equal(prop(rule(CUSTOM,'.rd .rd-dock-it .rd-dock-gm .rd-grade-ink'),'stroke'),'currentColor','the line\'s filled part in that ink, not the course\'s colour');
 assert.equal(prop(rule(CUSTOM,'.rd .rd-dock-it .rd-dock-gm .rd-grade-track'),'stroke'),'color-mix(in srgb,currentColor 24%,transparent)','its track a pale of the same ink');
 assert.equal(prop(rule(WIDGETS,'.rd .rd-grade-ink'),'stroke'),'var(--rd-course,var(--rd-accent))','the course list keeps the course\'s colour');
});

test('the PDF view at every place: the float\'s drawn offset shadow, cast onto the page beside it, no blur',()=>{
 const shadowOf=sel=>{const at=HOST.indexOf(sel+'{')>=0?HOST.indexOf(sel+'{'):HOST.indexOf(sel+' {');assert.ok(at>=0,sel);const body=HOST.slice(HOST.indexOf('{',at)+1,HOST.indexOf('}',at));return noBlur(prop(body,'box-shadow'),sel)[0];};
 const float=shadowOf('#reserve-pdf-host.reserve-pdf-host[data-place=float]');assert.deepEqual(float.slice(0,3),[5,6,0],'the float, as it was');
 assert.deepEqual(shadowOf('#reserve-pdf-host.reserve-pdf-host[data-place=left]').slice(0,3),[5,0,0],'Left: onto the page at its right');
 assert.deepEqual(shadowOf('#reserve-pdf-host.reserve-pdf-host[data-place=bottom]').slice(0,3),[0,-6,0],'Bottom: up onto the page');
 assert.deepEqual(shadowOf('#reserve-pdf-host.reserve-pdf-host').slice(0,3),[-5,0,0],'Right (the first place): onto the page at its left');
 for(const sel of ['#reserve-pdf-host.reserve-pdf-host[data-place=float]','#reserve-pdf-host.reserve-pdf-host[data-place=left]','#reserve-pdf-host.reserve-pdf-host[data-place=bottom]'])
  assert.match(HOST.slice(HOST.indexOf(sel+'{')),/^[^}]*rgb\(20 20 19 \/ \.16\)/,'the float\'s ink: '+sel);
 assert.doesNotMatch(HOST,/28px rgb\(24 17 10/,'the old blurred panel shadow is gone');
});

test('the AI panel in a Split pane: the PDF view\'s stitched strap along its edge, nothing to press',()=>{
 const strap=/\n const STRAP='([^'\n]+)';/.exec(PANE)?.[1];assert.ok(strap);
 delete globalThis.ReservePdfArt;require('../extension/pdf-art.js');
 assert.equal(strap,globalThis.ReservePdfArt.divider,'the same drawing as pdf-art.js ReservePdfArt.divider (pdf-host\'s panel edge)');
 assert.match(PANE,/edge\.className='dk-pdf-ai-edge';\s*edge\.setAttribute\('aria-hidden','true'\);\s*edge\.style\.cssText='position:absolute;left:-3px;top:0;bottom:0;z-index:1;width:14px;overflow:hidden;pointer-events:none'/,'laid as pdf-host.css lays .reserve-pdf-divider');
 assert.match(HOST,/\.reserve-pdf-host \.reserve-pdf-divider \{\n  position:absolute;left:-3px;top:0;bottom:0;width:14px;pointer-events:none;/);
 // the shell keeps its box, its hard offset and its role
 assert.match(PANE,/shell\.style\.cssText='position:absolute;top:0;right:0;bottom:0;width:min\(420px,60%\);background:var\(--mt-paper,#FFFDF6\);box-shadow:-3px 0 0 rgba\(43,42,39,\.12\);display:flex;flex-direction:column';/);
 assert.match(PANE,/shell\.className='dk-pdf-ai';shell\.setAttribute\('role','dialog'\);shell\.setAttribute\('aria-label','Ask AI'\);/);
 assert.match(PANE,/frame\.style\.width='calc\(100% - min\(420px,60%\)\)';/,'the reader keeps the same room');
});
