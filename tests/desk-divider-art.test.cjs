'use strict';
// The divider between Multitask's panes is the PDF view's own drawing (the split handle is
// the same art as the PDF view's, not a new style): pdf-art.js's stitched strap and brass grip, copied into
// desk-shell.js. These tests hold the copies equal to pdf-art.js, so the two dividers cannot drift apart.
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const SRC=fs.readFileSync(path.join(__dirname,'../extension/desk-shell.js'),'utf8');
const art=(()=>{const env=vm.createContext({});vm.runInContext(fs.readFileSync(path.join(__dirname,'../extension/pdf-art.js'),'utf8'),env);return env.ReservePdfArt;})();
const constant=name=>{const m=new RegExp("\\n const "+name+"='([^'\\n]+)';").exec(SRC);assert.ok(m,name);return m[1];};

test('the strap and the grip are pdf-art.js\'s, character for character',()=>{
 assert.equal(constant('STRAP_V'),art.divider);
 assert.equal(constant('BRASS'),art.grip);
});

test('the strap lying down is the same strap: same paint, same stitches, its two paths turned a quarter',()=>{
 const v=constant('STRAP_V'),h=constant('STRAP_H');
 const paint=s=>[...s.matchAll(/(fill|stroke|stroke-width|stroke-dasharray|vector-effect|preserveAspectRatio)="([^"]+)"/g)].map(m=>m[1]+'='+m[2]);
 assert.deepEqual(paint(h),paint(v));
 assert.match(v,/viewBox="0 0 14 100"/);assert.match(h,/viewBox="0 0 100 14"/);
 assert.match(v,/d="M3 0H11V100H3Z"/);assert.match(h,/d="M0 3V11H100V3Z"/);
 assert.match(v,/d="M7 2V98"/);assert.match(h,/d="M2 7H98"/);
});

test('a divider is drawn with them and nothing else, at the PDF view\'s own size',()=>{
 assert.match(SRC,/el\.innerHTML='<span class="strap" aria-hidden="true">'\+\(axis==='x'\?STRAP_V:STRAP_H\)\+'<\/span><span class="grip" aria-hidden="true">'\+BRASS\+'<\/span>';/);
 assert.doesNotMatch(SRC,/draw\(axis==='x'\?'grip-v':'grip-h'\)/,'the old small grip is gone from the divider');
 assert.match(SRC,/\.divider \.strap\{position:absolute;left:50%;top:0;bottom:0;width:14px;margin-left:-7px;pointer-events:none\}/,'14px wide, as in pdf-host.css');
 assert.match(SRC,/\.grip svg\{width:18px;height:52px;overflow:visible\}/,'18 x 52, as in pdf-host.css');
 assert.match(SRC,/\.divider\[data-axis=y\] \.grip svg\{[^}]*transform:rotate\(90deg\)\}/,'lying down between a top and a bottom pane, as the PDF view turns it');
 const host=fs.readFileSync(path.join(__dirname,'../extension/pdf-host.css'),'utf8');
 assert.match(host,/\.reserve-pdf-divider \{[^}]*width:14px/);assert.match(host,/\.reserve-pdf-grip svg \{width:18px;height:52px;/);
});

test('between stacked panes the brass grip is placed from the centre of its box, not by a grid row its own height would stretch',()=>{
 const SRC=require('node:fs').readFileSync(require('node:path').join(__dirname,'../extension/desk-shell.js'),'utf8');
 assert.ok(SRC.includes('.divider[data-axis=y] .grip svg{position:absolute;left:50%;top:50%;margin:-26px 0 0 -9px;transform:rotate(90deg)}'));
 assert.ok(SRC.includes('.grip svg{width:18px;height:52px;overflow:visible}'),'18 x 52: half of each is the margin');
});
