'use strict';
// A long word in a course's name (Environmental, Microeconomics) broke in the middle in the course list of a laptop:
// "Environmenta / l Science". The row now says how wide the word is and the sheet makes the letters fit the box.
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
global.ReserveCore=require('../extension/core.js');global.ReserveUI=require('../extension/ui-utils.js');
const {longWord}=require('../extension/dashboard-view.js');
const read=name=>fs.readFileSync(path.join(__dirname,'..','extension',name),'utf8').replace(/\r\n/g,'\n');
const em=name=>Number(longWord(name)||0);

test('a name with short words is drawn as before, with nothing added',()=>{
 for(const name of ['Chemistry','Latin Lit','Orientation Week','AP Ethics','AstroBio 2','AP Calculus BC','US History','',undefined])assert.equal(longWord(name),'',String(name));
});

test('a long word is measured: in the house font at its boldest the numbers are the browser\'s, within 3 percent',()=>{
 // measured in the page at 14.836px, weight 700
 for(const [word,px] of [['Environmental',114.3],['Trigonometry',107.5],['Microeconomics',125.4],['Macroeconomics',128.5],['Contemporary',110.9],['Communication',121.7],['Multivariable',103]]){
  const real=px/14.8364;assert.ok(Math.abs(em(word)-real)/real<.03,`${word}: ${em(word)} em, really ${real.toFixed(2)}`);
 }
 assert.equal(em('AP Environmental Science'),em('Environmental'),'the longest word decides');
 assert.ok(em('Pre-Environmental')===em('Environmental'),'a hyphen is a place to break');
 assert.match(longWord('Microeconomics'),/^\d\.\d\d$/,'a number and nothing else goes into the style');
});

test('Chinese, Japanese and Korean names break between any two letters: never a long word',()=>{
 for(const name of ['高级中文文学与现代社会研究课程','上級日本語とコミュニケーション','한국현대문학과사회문화연구'])assert.equal(longWord(name),'');
});

test('a name cannot put anything into the page',()=>{
 for(const name of ['"><img src=x onerror=alert(1)>aaaaaaaaaaaaaa','";color:red;aaaaaaaaaaaaaaaaaa'])assert.match(longWord(name),/^(\d+\.\d\d)?$/);
});

test('the row carries it and the sheet fits the letters to the box the name really has',()=>{
 const view=read('dashboard-view.js');
 assert.match(view,/wide=longWord\(short\(course\)\)/);assert.ok(view.includes('`;--rd-long:${wide}`')&&view.includes('data-wide-word="true"'));
 const css=read('widgets.css'),rule=css.split('\n').find(l=>l.includes('[data-wide-word] .rd-rail-text > .rd-rail-name'));
 assert.match(css,/\.rd-rail-course\[data-wide-word\] \.rd-rail-text \{container-type:inline-size;\}/);
 assert.match(rule,/font-size:max\(11\.5px,min\(calc\(var\(--rd-rail-fs,13px\) \+ 1\.5px\),calc\(97cqi \/ var\(--rd-long\)\)\)\)/,'3 percent to spare: the numbers are the browser\'s within that');
 assert.match(rule,/:not\(\[data-course-navigation=topbar\]\)/,'the cards of the top bar keep their own size');
 const starry=read('themes/starry/theme.css');
 assert.match(starry,/\.rd-rail-course\[data-wide-word\] \.rd-rail-name\{font-size:max\(12\.5px,min\(var\(--tk-name\),calc\(100cqi \/ var\(--rd-long\) \/ \.92\)\)\)!important\}/);
});
