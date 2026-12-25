'use strict';
// A course's grade stands in the corner where some house frames have a drawing: the drawing makes room and a short corner closes
// the line (widgets.css). A scene or a downloaded theme brings a frame of its own and hides the house one: the corner goes with it,
// or it would be drawn through the grade.
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=name=>fs.readFileSync(path.join(__dirname,'../extension',name),'utf8').replace(/\r\n/g,'\n'),plain=name=>read(name).replace(/\/\*[\s\S]*?\*\//g,'');

test('the corner beside a grade is drawn only where the house frame is',()=>{
 const rules=[...plain('widgets.css').matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(m=>/show-grades=true\][^,]*\.rd-frame\[data-kind=[a-z0-9-]+\]::after/.test(m[1]));
 assert.equal(rules.length,1);const parts=rules[0][1].split(',').map(s=>s.trim());assert.equal(parts.length,6);
 for(const part of parts)assert.match(part,/^\.rd\[data-show-grades=true\]:not\(\[data-theme-kit\]\) /,part);
});
test('every scene hides the house frame whole',()=>{
 const themes=path.join(__dirname,'../extension/themes'),names=fs.readdirSync(themes).filter(name=>fs.existsSync(path.join(themes,name,'theme.css')));
 assert.ok(names.length>=10);for(const name of names)assert.match(plain('themes/'+name+'/theme.css'),/\.rd\[data-theme-kit\][^{}]*\.rd-frame ?> ?\*[^{}]*\{display:none!important;?\}/,name);
});
test('a downloaded theme with a card frame hides the corner with the frame',()=>{
 const line=read('data-theme.js').split('\n').filter(l=>l.includes('.rd-frame')&&l.includes('display:none!important')).join('\n');
 assert.match(line,/::after/);assert.match(line,/ > \*/);
});
