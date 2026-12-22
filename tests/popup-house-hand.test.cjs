'use strict';
// The toolbar popup is drawn in the dashboard's own hand: the same card frame, buttons, fields and focus ring. It does not
// load refresh.css or widgets.css, so popup.css carries copies of the few house declarations: the Home card frame, the
// drawn button, the drawn field and the focus ring. These tests hold the copies equal to the dashboard's, so the two
// cannot drift apart, and hold the house rule of no grey shadows.
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'../extension',f),'utf8');
const POP=read('popup.css'),WID=read('widgets.css'),REF=read('refresh.css'),DASH=read('dashboard.js');
const squash=s=>s.replace(/\s*([:;,/])\s*/g,'$1').replace(/\s+/g,' ').replace(/;$/,'').trim();
const block=(css,selector)=>{const i=css.indexOf(selector+'{');assert.ok(i>=0,selector);return css.slice(i+selector.length+1,css.indexOf('}',i));};
const prop=(body,name)=>{const m=new RegExp('(?:^|[;{\\s])'+name.replace(/[-]/g,'\\-')+':\\s*([^;]+)').exec(body);assert.ok(m,name);return m[1].trim();};
const ROOT=block(POP,':root'),DARK=block(POP,'html[data-theme=dark]');

test('the cards wear the Home card frame: the same pen mask, the same slice and width, the accent mixed with ink',()=>{
 const m=/\.rd\[data-workspace=work\]\[data-panel-frame=pen\][^{]*::after \{\n border-image:none;([^}]*)\}/.exec(WID);
 assert.ok(m,'widgets.css still draws the module outline as a mask over the accent');
 const home=m[1];
 assert.equal(prop(ROOT,'--frame-mask'),/-webkit-mask-box-image:(url\("[^"]+"\)) 30 30 30 30 stretch/.exec(home)[1]);
 assert.match(home,/border:18px solid transparent;border-radius:0;/);
 assert.equal(prop(home,'background').replace('--rd-accent','--accent'),prop(ROOT,'--frame-ink'));
 const frame=block(POP,'.drawn::after,#status::after');
 assert.match(frame,/inset:0;border:18px solid transparent;border-radius:0;/);
 assert.match(frame,/background:var\(--frame-ink\);-webkit-mask-box-image:var\(--frame-mask\) 30 30 30 30 stretch$/);
});

test('the frame\'s two colours are the dashboard\'s own: the clay accent and the ink, in light and in dark',()=>{
 const acc=n=>new RegExp(n+"=\\{clay:'(#[0-9A-Fa-f]{6})'").exec(DASH)[1];
 assert.equal(prop(ROOT,'--accent'),acc('const ACCENTS'));assert.equal(prop(DARK,'--accent'),acc('DARK_ACCENTS'));
 assert.equal(prop(ROOT,'--rd-ink'),prop(block(REF,'.rd '),'--rd-ink'));
 assert.equal(prop(DARK,'--rd-ink'),prop(block(REF,'.rd[data-theme=dark] '),'--rd-ink'));
});

test('the buttons are the dashboard\'s drawn button, with its pen line in light and in dark',()=>{
 assert.equal(prop(ROOT,'--rd-pen-line'),/^\.rd \{ --rd-pen-line: (url\("[^"]+"\));/m.exec(REF)[1]);
 assert.equal(prop(DARK,'--rd-pen-line'),/^\.rd(?:\[data-theme=dark\]|:is\(\[data-theme=dark\][^{]*\)) \{ --rd-pen-line: (url\("[^"]+"\));/m.exec(REF)[1]);
 const house=/\.rd :is\(\.rd-workspace, \.rd-lift-ghost\) select\.ch-band-ai \{\n\s*([^}]+?)\s*\}/.exec(REF);assert.ok(house,'refresh.css drawn button');
 // (the popup says it in two rules: the line for every drawn button, the paper and the lift for the plain ones)
 const line=block(POP,'\n#addons-retry,#back,.segments span,.ap-market-open'),face=block(POP,'\n#addons-retry,#back,.segments span');
 const want=squash(house[1]).split(';'),have=(squash(line)+';'+squash(face)).split(';');
 for(const d of want)assert.ok(have.includes(d),d);
});

test('the selects are the dashboard\'s drawn field',()=>{
 const house=/\.rd :is\(\.rd-workspace, \.rd-lift-ghost\) \.rd-search:not\(\.rd-bar-search\) \{\n\s*([^}]+?)\s*\}/.exec(REF)[1];
 const mine=squash(block(POP,'\nselect'));
 for(const d of squash(house).split(';'))assert.ok(mine.includes(d),d);
});

test('the focus ring is the house\'s: brand clay, 2px, immediate, in both themes',()=>{
 const ring=/\.rd summary:focus-visible, \.rd button:focus-visible[^{]*\{ ([^}]+) \}/.exec(REF)[1];
 assert.equal(squash(ring).replace('--rd-mark','--mark'),squash(block(POP,'button:focus-visible,a:focus-visible,input:focus-visible,select:focus-visible')));
 assert.equal(prop(ROOT,'--mark'),prop(block(REF,'.rd '),'--rd-mark'));
 assert.equal(prop(DARK,'--mark'),prop(block(REF,'.rd[data-theme=dark] '),'--rd-mark'));
});

test('no grey shadows: a box-shadow in the popup is none or a thin ring, never an offset shade',()=>{
 for(const m of POP.matchAll(/box-shadow:([^;}]+)/g))assert.match(m[1].trim(),/^(none|0 0 0 1px var\(--kraft-ink\)|inset 0 0 0 1\.3px var\(--pen\))$/,m[0]);
 assert.doesNotMatch(POP,/--shade|filter:\s*drop-shadow|text-shadow/);
});

test('"Make it yours" opens Make it yours itself on the school\'s own Canvas (content.js launchAppearance)',()=>{
 const JS=read('popup.js'),ADDRESS=read('school-address.js'),CON=read('content.js');
 assert.match(JS,/\$\('open-studio'\)\.addEventListener\('click',\(\)=>openCanvas\(true\)\)/);
 assert.match(JS,/ReserveSchool\.open\(school\.value,\{settings,onAsk:/);
 assert.match(ADDRESS,/\(settings&&!native\?'&appearance=true':''\)/);
 assert.match(CON,/launchAppearance=params\.get\('appearance'\)==='true'/);
});

test('every row of the popup has its drawing, and the band shows the look in use',()=>{
 const HTML=read('popup.html'),JS=read('popup.js'),ART=read('addons-art.js');
 for(const [,name]of HTML.matchAll(/data-row-art="([\w-]+)"/g))assert.ok(new RegExp('[{,"]'+name+'["]?:').test(ART),name);
 assert.ok(HTML.indexOf('addons-art.js')>0&&HTML.indexOf('addons-art.js')<HTML.indexOf('src="popup.js"'));
 assert.match(JS,/chrome\.runtime\.getURL\('themes\/'\+scene\+'\/poster\.jpg'\)/);
});
