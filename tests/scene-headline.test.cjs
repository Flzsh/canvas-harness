'use strict';
// The words that head the page are read by the scene (Soul Passage) and by a theme pack's band to choose light or dark ink. In a side of
// Split a chosen course's heading is one hidden pixel and the course menu is the name: the menu is what they read.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const load=file=>{
  const source=fs.readFileSync(path.join(__dirname,'../extension',file),'utf8');
  const at=source.search(/^\s*function headline\(/m);assert.ok(at>=0,file+' has headline()');
  let end=source.indexOf('{',at),deep=0;do{if(source[end]==='{')deep++;else if(source[end]==='}')deep--;end++;}while(deep);
  const line=source.slice(at,end);
  return rd=>new Function('rd',line+'\nreturn headline(rd);')(rd);
};
const box=(width,height)=>({getBoundingClientRect:()=>({width,height})});
const page=(h1,menu)=>({querySelector:s=>/h1$/.test(s)?h1:/select select$/.test(s)?menu:null});
for(const file of ['scene-themes.js','data-theme.js']){
  test(file+': the heading is read where it shows, the course menu where that is the name',()=>{
    const headline=load(file),shown=box(260,34),hidden=box(1,1),none=box(0,0),menu=box(240,34);
    assert.equal(headline(page(shown,menu)),shown,'a heading in sight');
    assert.equal(headline(page(hidden,menu)),menu,'a heading kept for screen readers only');
    assert.equal(headline(page(none,menu)),menu,'a heading not drawn (a narrow window)');
    assert.equal(headline(page(hidden,null)),hidden,'no menu: the heading as before');
    assert.ok(!headline(page(null,menu)),'no heading, no words to read');
  });
  test(file+': the box under the words is asked of headline()',()=>{
    const source=fs.readFileSync(path.join(__dirname,'../extension',file),'utf8');
    assert.match(source,/for\(const el of \[headline\((?:rd)?\),rd\.querySelector\(/);
  });
}
