'use strict';
// Under a scene, the marks whose colour says something keep that colour. Found: every scene's theme.css
// resets the ink of buttons, em and b ("color:inherit"), which outranks a two-class rule. So the Planner's Week and
// Month were one ink (the chosen side did not look chosen), and "Today", the ! mark and the Help band's Daily button
// drew the page's ink (or a fixed cream) on the scene's accent, at 1.2:1 to 2.8:1.
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const ext=path.join(__dirname,'../extension'),read=file=>fs.readFileSync(path.join(ext,file),'utf8');
const scenes=fs.readdirSync(path.join(ext,'themes')).filter(id=>fs.existsSync(path.join(ext,'themes',id,'theme.css'))).sort();
// [ids, classes + attributes + pseudo-classes, tags + pseudo-elements] of one selector; :is() and :not() count as their
// most specific argument (enough for the selectors met here: no nesting beyond one level)
function specificity(selector){
 const out=[0,0,0];let text=selector;
 text=text.replace(/::[a-z-]+/g,()=>{out[2]++;return '';});
 text=text.replace(/:(?:is|not)\(([^()]*)\)/g,(_,list)=>{const best=list.split(',').map(specificity).sort((a,b)=>b[0]-a[0]||b[1]-a[1]||b[2]-a[2])[0];best.forEach((n,i)=>out[i]+=n);return '';});
 text=text.replace(/#[\w-]+/g,()=>{out[0]++;return '';}).replace(/\.[\w-]+|\[[^\]]*\]|:[a-z-]+/g,()=>{out[1]++;return '';});
 out[2]+=(text.match(/[a-z][\w-]*/gi)||[]).length;
 return out;
}
const above=(a,b)=>a[0]-b[0]||a[1]-b[1]||a[2]-b[2];
const rules=css=>[...css.replace(/\/\*[\s\S]*?\*\//g,'').matchAll(/([^{}]+)\{([^{}]*)\}/g)].flatMap(m=>m[1].split(/,(?![^()]*\))/).map(sel=>({selector:sel.trim(),body:m[2]})));
const luminance=hex=>{const [r,g,b]=[0,2,4].map(i=>parseInt(hex.slice(1+i,3+i),16)/255).map(v=>v<=.03928?v/12.92:((v+.055)/1.055)**2.4);return .2126*r+.7152*g+.0722*b;};
const contrast=(a,b)=>{const [x,y]=[luminance(a),luminance(b)].sort((m,n)=>n-m);return (x+.05)/(y+.05);};
const RESET=/:is\(button,label,span,b,strong,small,em,time,li,td,th,dt,dd\)$/;
const widgets=rules(read('widgets.css'));
const one=(selector,list=widgets)=>{const found=list.filter(rule=>rule.selector===selector);assert.equal(found.length,1,selector);return found[0];};

test('the specificity reader agrees with the cascade on the selectors this file is about',()=>{
 assert.deepEqual(specificity('.rd[data-theme-kit] :is(button,label,span,b,strong,small,em,time,li,td,th,dt,dd)'),[0,2,1]);
 assert.deepEqual(specificity('.rd .rd-plan-mode'),[0,2,0]);
 assert.deepEqual(specificity('.rd .rd-plan-modes .rd-plan-mode[aria-checked=true]'),[0,4,0]);
 assert.deepEqual(specificity('.rd[data-theme-kit]:not([data-theme-kit=train]):not([data-course-card-style=minimal]) .rd-plan-modes::before'),[0,5,1]);
});

test('every scene resets the ink of buttons, em and b, and the Planner\'s coloured marks stand above that reset',()=>{
 assert.ok(scenes.length>=9,'the scenes are read from the themes folder');
 let reset=null;
 for(const id of scenes){
  const found=rules(read('themes/'+id+'/theme.css')).filter(rule=>RESET.test(rule.selector)&&/color:\s*inherit/.test(rule.body));
  assert.equal(found.length,1,id+': one reset rule');reset=specificity(found[0].selector);
  assert.deepEqual(reset,[0,2,1],id);
 }
 const off=one('.rd .rd-plan-modes .rd-plan-mode'),on=one('.rd .rd-plan-modes .rd-plan-mode[aria-checked=true]');
 assert.match(off.body,/color:var\(--rd-muted\)/);assert.match(on.body,/color:var\(--rd-ink\)/);
 assert.ok(above(specificity(off.selector),reset)>0,'the side not chosen keeps its muted ink under a scene');
 assert.ok(above(specificity(on.selector),specificity(off.selector))>0,'the chosen side outranks the other by its selector, not by its place in the file');
 for(const selector of ['.rd .rd-plan-page-head .rd-plan-today','.rd .rd-plan-bang.rd-plan-bang']){
  const rule=one(selector);assert.match(rule.body,/color:var\(--rd-on-accent,var\(--rd-surface\)\)/,selector);
  assert.ok(above(specificity(selector),reset)>0,selector+' stands above the reset');
 }
});

test('what stands on the accent in the Planner draws with --rd-on-accent, and falls back to the page colour',()=>{
 for(const selector of ['.rd .rd-plan-today','.rd .rd-plan-bang','.rd .rd-plan-mday[data-today=true]','.rd .rd-plan-cell[data-today=true] > .rd-plan-num']){
  const rule=one(selector);assert.match(rule.body,/background:var\(--rd-accent\)/,selector);assert.match(rule.body,/color:var\(--rd-on-accent,var\(--rd-surface\)\)/,selector);
 }
});

test('under a scene the chosen side of Week / Month is the scene\'s accent with the ink that stands on it',()=>{
 const thumb=widgets.filter(rule=>/\.rd-plan-modes::before$/.test(rule.selector)&&/\[data-theme-kit/.test(rule.selector));
 assert.deepEqual(thumb.map(rule=>rule.selector).sort(),[
  '.rd[data-theme-kit]:not([data-theme-kit=train]):not([data-course-card-style=minimal]) .rd-plan-modes::before',
  '.rd[data-theme-kit=train][data-theme=dark]:not([data-course-card-style=minimal]) .rd-plan-modes::before'].sort());
 for(const rule of thumb)assert.match(rule.body,/background:var\(--rd-accent\) padding-box/);
 const ink=widgets.filter(rule=>/\.rd-plan-mode\[aria-checked=true\]$/.test(rule.selector)&&/\[data-theme-kit/.test(rule.selector));
 assert.equal(ink.length,2);
 for(const rule of ink){
  assert.match(rule.body,/color:var\(--rd-on-accent,var\(--rd-surface\)\)/);
  assert.ok(above(specificity(rule.selector),specificity('.rd .rd-plan-modes .rd-plan-mode[aria-checked=true]'))>0,'above the plain chosen ink');
  assert.equal(rule.selector.replace(' .rd-plan-modes .rd-plan-mode[aria-checked=true]',''),thumb.find(t=>t.selector.startsWith(rule.selector.split(' ')[0]+' '))?.selector.replace(' .rd-plan-modes::before',''),'the ink and the thumb change under the same condition');
 }
 // Soul Passage by day draws its own switch (pinned in its theme.css): the accent thumb must not reach it
 assert.match(read('themes/train/theme.css'),/\[data-theme-kit\]:not\(\[data-theme=dark\]\) \.rd-plan-mode\[aria-checked=true\]\{color:var\(--rd-ink\)!important\}/);
 // the plain card style's thumb is an underline with no fill
 assert.match(one('.rd[data-course-card-style=minimal] .rd-plan-modes::before').body,/background:none/);
});

test('in every scene the ink on the accent reads: 4.5:1 or more, by the scene\'s own colours',()=>{
 const named=one('.rd[data-theme-kit=train]:not([data-theme=dark])');assert.match(named.body,/--rd-on-accent:#FFFFFF/);
 let pairs=0;
 for(const id of scenes){
  const css=read('themes/'+id+'/theme.css');let surface='';
  for(const rule of rules(css)){
   const accent=/--rd-accent\s*:\s*(#[0-9a-f]{6})/i.exec(rule.body);if(!accent)continue;
   surface=/--rd-surface\s*:\s*(#[0-9a-f]{6})/i.exec(rule.body)?.[1]||surface;assert.ok(surface,id+': a page colour beside the accent');
   const own=/--rd-on-accent\s*:\s*(#[0-9a-f]{6})/i.exec(rule.body)?.[1],dark=/\[data-theme=dark\]/.test(rule.selector);
   const ink=own||(id==='train'&&!dark?'#FFFFFF':surface),ratio=contrast(ink,accent[1]);pairs++;
   assert.ok(ratio>=4.5,`${id}${dark?' (dark)':''}: ${ink} on ${accent[1]} is ${ratio.toFixed(2)}:1`);
  }
 }
 assert.ok(pairs>=scenes.length,'each scene names an accent');
});

// (a build without the layer for a changed accent has nothing to name: the page colour stands on every built-in accent)
const layered=/palette\.accent/.test(read('scene-themes.js'));
test('a scene whose accent the student changed names the ink that stands on it',{skip:!layered&&'this build has no layer for a changed accent'},()=>{
 const source=read('scene-themes.js');
 assert.match(source,/ink=rgb\[0\]\*\.2126\+rgb\[1\]\*\.7152\+rgb\[2\]\*\.0722>\.179\?'#141413':'#FFFFFF'/,'dark ink on a light accent, white on a dark one');
 assert.match(source,/'!important;--rd-on-accent:'\+ink\+'!important;/);
});

test('the Help band\'s Daily button takes that ink under a scene, words and sun',()=>{
 const band=rules(read('study-band.css'));
 assert.match(one('.rd .ch-help-band .ch-band-daily',band).body,/background:var\(--rd-accent,#A9522F\);color:#FFF8EC/,'plain look: cream on clay, as before');
 const words=one('.rd[data-theme-kit] .ch-help-band .ch-band-daily',band),sun=one('.rd[data-theme-kit] .ch-help-band .ch-band-daily .ch-band-ico .ink',band);
 assert.match(words.body,/color:var\(--rd-on-accent,var\(--rd-surface\)\)/);assert.match(sun.body,/stroke:var\(--rd-on-accent,var\(--rd-surface\)\)/);
 assert.ok(above(specificity(words.selector),specificity('.rd .ch-help-band .ch-band-daily'))>0);
});

test('the keyboard can be seen in the course list and on a Materials row under every scene',()=>{
 // Every scene's sheet clears the plain frame's lines from the course list with outline:none!important,
 // and the keyboard's ring went with them. The shared rule draws it again, harder than any scene clears it.
 const shared=rules(read('scene-themes.css')),rings=['.rd-rail-all','.rd-course-name'].map(name=>one(`.rd[data-theme-kit][data-theme-kit] ${name}:focus-visible`,shared));
 for(const ring of rings)assert.match(ring.body,/outline:2px solid var\(--rd-accent\)!important/);
 assert.match(one('.rd[data-theme-kit][data-theme-kit] .rd-teacher-row:has(.rd-row-open:focus-visible)',shared).body,/box-shadow:inset 0 0 0 2px var\(--rd-accent\)/);
 for(const id of scenes){const css=read(`themes/${id}/theme.css`),of=name=>css.match(new RegExp(`--rd-${name}:\\s*(#[0-9A-Fa-f]{6})`))?.[1];
  for(const rule of rules(css))if(/rd-course-name|rd-rail-all/.test(rule.selector)&&/outline:\s*(?:none|0)/.test(rule.body))for(const ring of rings)assert.ok(above(specificity(ring.selector),specificity(rule.selector))>0,`${id}: ${rule.selector}`);
  assert.ok(contrast(of('accent'),of('surface'))>=3,`${id}: the ring's colour on its paper`);}
});

test('the Cards tag in Review and its count can be read in every palette of the room',()=>{
 const css=read('review-deck.css'),sheet=rules(css),of=(body,name)=>body.match(new RegExp(`--rv-${name}:(#[0-9A-Fa-f]{6})`))?.[1];
 const palettes=sheet.filter(rule=>of(rule.body,'kraft3')&&of(rule.body,'ink'));assert.ok(palettes.length>=6);
 for(const {selector,body} of palettes)assert.ok(contrast(of(body,'ink'),of(body,'tag')||of(body,'kraft3'))>=4.5,`${selector}: ${contrast(of(body,'ink'),of(body,'tag')||of(body,'kraft3')).toFixed(2)}`);
 assert.match(css,/\.rv-room \.rv-cabtag \.fr-fill\{fill:var\(--rv-tag,var\(--rv-kraft3\)\)\}/);
 assert.match(css,/\.rv-cabtag,\.rv-cabtag :is\(span,small\)\)\{color:var\(--rv-ink\)!important\}/);
});

test('a scene\'s own loops stop with Motion off or still and with the computer\'s reduced motion; the fades of "still" stay',()=>{
 const css=read('scene-themes.css'),at=css.indexOf('Standing still');assert.ok(at>0);const [quiet,reduced]=css.slice(css.indexOf('*/',at)+2).split('@media (prefers-reduced-motion:reduce){');
 const stops={quiet:rules(quiet),reduced:rules(reduced)};
 for(const id of scenes)for(const rule of rules(read(`themes/${id}/theme.css`)))if(/animation:(?!\s*none)[^;}]*!important/.test(rule.body)){
  const kind=/\.tk-icon/.test(rule.selector)?/\.tk-icon\.tk-icon$/:/\.rd-(?:course-information|work-column|information|widget)::after$/;assert.match(rule.selector,/\.tk-icon|:is\(\.rd-course-information,\.rd-work-column,\.rd-information,\.rd-widget\)::after$/,`${id}: a new kind of loop: name it in scene-themes.css`);
  for(const [when,list] of Object.entries(stops)){const own=list.filter(x=>kind.test(x.selector));assert.equal(own.length,/\.tk-icon/.test(rule.selector)?1:4,`${id} ${when}`);for(const stop of own)assert.ok(/animation:none!important/.test(stop.body)&&above(specificity(stop.selector),specificity(rule.selector))>0,`${id} ${when}: ${rule.selector}`);}}
 for(const {selector} of [...stops.quiet,...stops.reduced])assert.doesNotMatch(selector,/\*|\.rv|\.rd-note/,'only a scene\'s own loops are named');
});

test('a Materials row reached with the keyboard has one ring, around the row: no scene draws a second one around its title',()=>{
 const shared=rules(read('scene-themes.css')),quiet=one('.rd[data-theme-kit][data-theme-kit] .rd-teacher-row .rd-row-open:focus-visible',shared);
 assert.match(quiet.body,/outline:none!important/);
 for(const id of scenes)for(const rule of rules(read(`themes/${id}/theme.css`)))if(/:focus-visible$/.test(rule.selector)&&/outline:(?!none)[^;}]*!important/.test(rule.body)&&/:is\(button|\.rd-row-open/.test(rule.selector))assert.ok(above(specificity(quiet.selector),specificity(rule.selector))>0,`${id}: ${rule.selector}`);
});
