'use strict';
// What a student's build offers and what it does not: the first run comes once, on install (no control brings the
// welcome page or its studio back), no build or version can be picked, and the gadgets come one at a time with a
// hand-in (nothing offers every gadget, or a chosen one). Read from the extension's own files.
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const DIR=path.join(__dirname,'../extension');
const read=file=>fs.readFileSync(path.join(DIR,file),'utf8');
const code=()=>fs.readdirSync(DIR).filter(file=>/\.(?:m?js|html)$/.test(file)).map(file=>({file,text:read(file)}));

test('the popup offers no way back to the first run: no welcome link, and its script opens no welcome page',()=>{
 const html=read('popup.html'),js=read('popup.js');
 assert.doesNotMatch(html,/welcome-tour|welcome\.html|reserve=welcome/i);
 assert.doesNotMatch(html,/>\s*Welcome tour\s*</i);
 assert.doesNotMatch(js,/welcome-tour|welcome\.html|reserve:first-run/);
});

test('only an install opens the welcome page, and only the welcome page leaves the first run\'s note',()=>{
 const opens=code().filter(({text})=>/getURL\(\s*['"]welcome\.html|href=["'][^"']*welcome\.html/.test(text)).map(({file})=>file);
 assert.deepEqual(opens,['background.js']);
 const bg=read('background.js'),line=bg.split('\n').find(l=>/getURL\(\s*['"]welcome\.html/.test(l));
 assert.match(line,/onInstalled[\s\S]*reason===['"]install['"][\s\S]*getURL\(['"]welcome\.html['"]\)/);
 // (the welcome page itself goes on to Canvas with the address flag; the flag alone brings nothing without the note)
 const flags=code().filter(({text})=>/[?&]reserve=welcome\b(?!\s+on the address)/.test(text)).map(({file})=>file);
 assert.deepEqual(flags,['welcome.js']);
 const named=code().filter(({text})=>/['"]reserve:first-run['"]/.test(text)).map(({file})=>file).sort();
 assert.deepEqual(named,['background.js','first-run.js','welcome.js']);
 const writers=code().filter(({text})=>/set\(\s*\{\s*['"]reserve:first-run['"]\s*:/.test(text)).map(({file})=>file);
 assert.deepEqual(writers,['welcome.js']);
});

test('the gadgets come one at a time with a hand-in: the only tray is the celebration\'s, and it asks for neither every gadget nor a chosen one',()=>{
 // (a call, not the usage note above ReservePlay.mount in play-tools.js)
 const mounts=code().filter(({text})=>text.split('\n').some(line=>!/^\s*\/\//.test(line)&&/ReservePlay\.mount\(\s*\{/.test(line))).map(({file})=>file);
 assert.deepEqual(mounts,['submit-celebrate.js']);
 const call=read('submit-celebrate.js').match(/ReservePlay\.mount\((\{[\s\S]*?\})\);/)?.[1]||'';
 assert.ok(call.length>20,'the celebration\'s call is found');
 assert.doesNotMatch(call,/(?:^|[{,\s])(?:all|deal|random)\s*:/);
});

test('no build or version can be picked: no extension-management permission and nothing that reads or switches extensions',()=>{
 const manifest=JSON.parse(read('manifest.json'));
 for(const list of [manifest.permissions,manifest.optional_permissions])assert.ok(!(list||[]).includes('management'));
 assert.deepEqual(fs.readdirSync(DIR).filter(file=>/^dev-/.test(file)),[]);
 for(const {file,text} of code())assert.doesNotMatch(text,/\bchrome\.management\b/,file);
});
