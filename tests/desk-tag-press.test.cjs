'use strict';
// A pane's tag in Split (its name, Back, Pin, Wide, Close): written when it changes, and a press on one of its controls
// counts. Found: the wait for fonts was armed again by the very paint it caused, so every tag was written
// again on every frame for as long as the desk stood. A browser sends no click for a press whose button left the page
// before the release, so a click held for a frame or more (every click a person makes) did nothing. No check saw it,
// because the test driver's press and release arrived back to back.
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const SRC=fs.readFileSync(path.join(__dirname,'../extension/desk-shell.js'),'utf8');
const count=re=>(SRC.match(re)||[]).length;

test('the wait for fonts is armed once for a desk, never again by the paint it causes',()=>{
 assert.equal(count(/doc\.fonts\?\.ready/g),1,'one wait in the file');
 assert.match(SRC.replace(/\r?\n\s*/g,''),/if\(w\.close>0\)\{L\.widths=w;if\(!L\.fontsAsked\)\{L\.fontsAsked=true;try\{doc\.fonts\?\.ready\?\.then\(/);
 assert.equal(count(/L\.widths=null/g),1,'nothing else clears the measured widths');
 assert.equal(count(/L\.fontsAsked=/g),1,'and nothing arms the wait again');
});

test('a tag is written only when its markup changes',()=>{
 assert.equal(count(/\.tag\.innerHTML=/g),1,'one place writes a tag');
 assert.match(SRC,/if\(P\.tagDrawn===out\)return;\r?\n\s*P\.tagDrawn=out;P\.tag\.innerHTML=out;/);
});

test('a press on a tag\'s control remembers the control; a release over the same control, drawn again, is its click',()=>{
 assert.match(SRC,/L\.downAct=ctl\?\{act:ctl\.dataset\.act,pane:ctl\.dataset\.pane,t:Date\.now\(\),el:ctl\}:null;/);
 assert.match(SRC,/shadow\.addEventListener\('pointerup',event=>release\(L,event\),true\);/);
 const from=SRC.indexOf(' function release(L,event){'),to=SRC.indexOf(' function act(L,event,again=null){');
 assert.ok(from>0&&to>from,'release stands just before act');
 const body=SRC.slice(from,to);
 // only when the pressed control has left the page (else the browser's own click comes), the main button, never a finger
 assert.match(body,/if\(!down\?\.el\|\|down\.el\.isConnected\|\|event\.button!==0\|\|event\.pointerType==='touch'\)return;/);
 assert.match(body,/if\(Date\.now\(\)-down\.t>=1500\)return;/,'a press held too long is no click');
 assert.match(body,/n\?\.dataset\?\.act===down\.act&&n\.dataset\.pane===down\.pane&&n\.parentNode\?\.classList\?\.contains\('tag'\)/,'the same control of the same pane, on a tag');
 assert.match(body,/L\.upAct=\{act:down\.act,pane:down\.pane,t:Date\.now\(\)\};\r?\n\s*act\(L,null,\{b,down\}\);/);
 // the release takes the press away before it acts: nothing is left for a later click to find
 assert.ok(body.indexOf('L.downAct=null;')<body.indexOf('act(L,null,{b,down});'));
});

test('a click that follows such a release does nothing a second time',()=>{
 assert.match(SRC,/if\(!again\)\{const up=L\.upAct;L\.upAct=null;if\(up&&b&&Date\.now\(\)-up\.t<300&&b\.dataset\.act===up\.act&&b\.dataset\.pane===up\.pane\)return;\}/);
 assert.match(SRC,/const down=again\?again\.down:L\.downAct;L\.downAct=null;/);
});

test('a control disabled on the tag stays disabled for a release too',()=>{
 // (release goes through act, which is where aria-disabled is read)
 const act=SRC.slice(SRC.indexOf(' function act(L,event,again=null){'));
 assert.match(act.slice(0,1400),/if\(!b\|\|b\.getAttribute\('aria-disabled'\)==='true'\)return;/);
});
