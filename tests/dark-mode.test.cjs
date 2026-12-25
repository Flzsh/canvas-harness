const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=f=>fs.readFileSync(path.join(__dirname,'..','extension',f),'utf8');
// scripts/readable-lines.cjs spreads dense code over several lines (whitespace only); match the code without them.
const compact=text=>text.replace(/\n[ \t]*/g,'');
const Model=require('../extension/customization-model.js');

// The user: dark mode must never come on by itself, and the drawings must not simply turn black into white.
// 4.0: The 4.0 Make it yours redraws these controls; the ported 4.0 tests cover them.
test.skip('dark is only ever on when chosen: an older "system" setting stays light',()=>{
 const js=read('dashboard.js');
 assert.match(js,/function effectiveTheme\(s\)\{\s*return s\.theme==='dark'\?'dark':'light';\s*\}/);
 assert.doesNotMatch(js,/prefers-color-scheme/);
});
test('a scene painted only by day keeps a light page under Dark too: no dark-page rule may reach its tags, labels and boxes',()=>{
 const js=read('dashboard.js'),definition=js.match(/function pageTheme\(s\)\{.*\}/)?.[0];assert.ok(definition);
 const page=(on=true)=>vm.runInNewContext('('+definition+')',{enabled:id=>id==='scene-themes'&&on,root:{ReserveSceneThemes:{}},effectiveTheme:s=>s.theme==='dark'?'dark':'light'});
 for(const sceneTheme of ['maple','winter','christmas','thanksgiving'])for(const theme of ['light','dark'])assert.equal(page()({theme,sceneTheme}),'light',sceneTheme);
 for(const sceneTheme of ['','train','starry','newyear',undefined])assert.equal(page()({theme:'dark',sceneTheme}),'dark',String(sceneTheme));
 assert.equal(page(false)({theme:'dark',sceneTheme:'maple'}),'dark','with Scenes switched off the choice counts');
 // everything the dashboard draws asks for the page's own tone; the plain choice is read there only
 assert.equal((js.match(/effectiveTheme\(/g)||[]).length,2);
});
test('Artwork at night is a number from 0 to 100, saved with the settings and refused outside that range',()=>{
 assert.equal(Model.cleanSettings({nightArt:35}).nightArt,35);
 assert.equal(Model.cleanSettings({}).nightArt,0,'chalk at its brightest by default');
 for(const bad of [-1,101,'x'])assert.throws(()=>Model.cleanSettings({nightArt:bad}),/nightArt/);
});
test('the slider: chalk below 50, paper from 50; light mode carries none of it',()=>{
 const js=compact(read('dashboard.js')),css=read('refresh.css');
 assert.match(js,/if\(container\.dataset\.theme!=='dark'\|\|dayScene\)\{delete container\.dataset\.night;/,'light, or a scene painted only by day: nothing is set');
 // setData writes data-night only when it changes (a same-value write still wakes every observer of the page).
 assert.match(js,/if\(v<50\)\{const k=v\/50;setData\('night','chalk'\);/);
 assert.match(js,/setData\('night','paper'\);/);
 // every night rule needs the dark theme
 for(const line of css.split('\n').filter(l=>/data-night=/.test(l)))for(const sel of line.split('{')[0].split(/,(?![^(]*\))/))assert.match(sel.trim(),/^\.rd\[data-theme=dark\]\[data-night=(chalk|paper)\]/,sel);
 assert.match(css,/stroke: var\(--rd-chalk, #D2C8B2\) !important;/,'ink becomes chalk, not white');
 assert.match(css,/fill: #2C2B28 !important;/,'light fills inside the drawings turn dark');
 assert.match(css,/filter: brightness\(var\(--rd-night-b, \.58\)\);/,'paper is dimmed as a whole');
});
// 4.0: The 4.0 Make it yours redraws these controls; the ported 4.0 tests cover them.
test.skip('Make it yours: Light or dark, and the slider only in dark',()=>{
 const ui=compact(read('customize-ui.js'));
 assert.match(ui,/group\('Light or dark','Dark is only ever on when you choose it here\.'/);
 assert.match(ui,/\(s\.theme==='dark'\?group\('Artwork at night'[\s\S]*?type="range" min="0" max="100" step="5" data-rd-field="setting" data-setting="nightArt"/);
});
test('on Canvas\u2019s own pages the menu bar stays light while a workspace without a scene is dark (those pages are light); beside the dashboard it is dark too',()=>{
 const nav=read('canvas-nav.js');
 assert.match(nav,/if\(!beside&&rd\.dataset\.theme==='dark'&&!rd\.dataset\.themeKit\)for\(const key of \['sidebar','sidebarSel','ink','ink2','page'\]\)delete palette\[key\];/);
 assert.match(nav,/const worn=readPalette\(rd,true\),palette=readPalette\(rd\)/);assert.match(nav,/applyPalette\(worn,rd\)/);assert.match(nav,/store\.set\(\{\[PALETTE\]:palette\}\)/,'what the other pages get is the light one');
});

test('drawn in chalk, a course drawing stands on a dark patch in every scene’s card and on New Year’s plates',()=>{
 const sheet=fs.readFileSync(path.join(__dirname,'../extension/customize.css'),'utf8'),ny=fs.readFileSync(path.join(__dirname,'../extension/themes/newyear/theme.css'),'utf8');
 const light=sheet.indexOf('.rd[data-theme-kit] .rd-dock-card .rd-dock-tile::before{display:block;'),dark=sheet.indexOf('.rd[data-theme=dark][data-night=chalk][data-theme-kit] .rd-dock-card .rd-dock-tile::before{');
 assert.ok(light>0&&dark>light,'the dark patch comes after the light one');
 assert.match(sheet.slice(dark,sheet.indexOf('}',dark)),/var\(--rd-dock-paper\)/);assert.doesNotMatch(sheet.slice(dark,sheet.indexOf('}',dark)),/#FFFDF8/i);
 const plate=ny.indexOf('[data-night=chalk] .rd-dock-tile::before');assert.ok(plate>ny.indexOf('.rd[data-theme-kit] .rd-dock-tile::before,'),'after the ivory plate');
 assert.match(ny,/:not\(\[data-night=chalk\]\) \.rd-dock \.rd-dock-tile\{--rd-dock-ink:#2a241a/,'the drawing of All courses keeps dark ink only on the ivory');
});
