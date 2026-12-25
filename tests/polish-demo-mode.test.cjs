'use strict';
// Demo mode (demo-mode.js, "Screen sharing"): one switch, and what the pages show of the student is made up: their name,
// their grades and scores, and (when asked) their courses' names. The same real value is always the same made-up one;
// what takes typing is never touched; all of it comes back when it is switched off. The switches in the settings and
// on the bench. (The student and the courses here are made up too.)
const nodeTest=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
require('../extension/core.js');
const D=require('../extension/demo-mode.js');
const {createDOM}=require('./addons-fixture.cjs');
// (the whole run shares one process: a test that switches Screen sharing on switches it off again, or the next file's scores come out made up)
const test=(name,fn)=>nodeTest(name,async t=>{try{return await fn(t);}finally{D._pass(createDOM('<html><body></body></html>').body,{on:false,courses:false});}});

const KNOWN={user:{id:'7',name:'Sam Sample',short:'Sam',sortable:'Sample, Sam',email:'sam.sample@school.example',login:'ssample'},
 courses:[{id:'101',names:['Chemistry-Section A'],code:'CHEM 101'},{id:'102',names:['Algebra II'],code:'MATH 202'}]};
const REAL=['Sam Sample','Sample, Sam','sam.sample@school.example','ssample'];
const people=D.PEOPLE.map(p=>p.join(' ')),courseNames=D.COURSES.map(c=>c[0]);

test('the student becomes one made-up person, the same one every time; no made-up value holds a real one',()=>{
 const map=D.table(KNOWN,3,false);
 const full=map.get('Sam Sample');
 assert.ok(people.includes(full),full);
 const [first,last]=full.split(' ');
 assert.equal(map.get('Sample, Sam'),last+', '+first);
 assert.equal(map.get('Sam'),first);
 assert.equal(map.get('sam.sample@school.example'),(first+'.'+last).toLowerCase()+'@example.com');
 assert.equal(map.get('ssample'),(first+'.'+last).toLowerCase());
 for(const fake of map.values())for(const real of REAL)assert.ok(!fake.toLowerCase().includes(real.toLowerCase()),fake);
 // without "Course names too", no course is touched
 assert.ok(![...map.keys()].some(k=>/Chemistry|Algebra|CHEM|MATH/.test(k)));
 // the same seed, the same table; another seed, most likely another person
 assert.deepEqual([...D.table(KNOWN,3,false)],[...map]);
 assert.notEqual(D.table(KNOWN,4,false).get('Sam Sample'),full);
 // nothing known, nothing made up
 assert.equal(D.table(null,3,false).size,0);
});

test('with "Course names too": each course its own made-up course, its code too; a word that is no one\'s name is left',()=>{
 const map=D.table(KNOWN,3,true);
 const chem=map.get('Chemistry-Section A'),alg=map.get('Algebra II');
 assert.ok(courseNames.includes(chem)&&courseNames.includes(alg));assert.notEqual(chem,alg);
 assert.ok(D.COURSES.some(c=>c[2]===map.get('CHEM 101')));
 for(const word of ['Section','section','Home','Grades'])assert.ok(!map.has(word),word);
});

test('a name is swapped only as a whole word, never inside a longer one',()=>{
 const map=D.table(KNOWN,3,false),rx=D.patternOf(map),first=map.get('Sam');
 assert.equal(D.swap('Welcome back, Sam!',map,rx),'Welcome back, '+first+'!');
 assert.equal(D.swap('Samuel and Samantha',map,rx),'Samuel and Samantha');
 assert.equal(D.swap('Sam Sample’s notes',map,rx),map.get('Sam Sample')+'’s notes');
});

test('a name the page wrote with soft hyphens in its long words is found all the same; other words keep theirs',()=>{
 const known={user:KNOWN.user,courses:[{id:'1',names:['AP Environmental Science','Environmental Science'],code:'MV'},{id:'2',names:['World Geography Sem 1'],code:'LAT'}]},map=D.table(known,3,true),rx=D.patternOf(map);
 for(const [shown,real]of [['Envi\u00adronmen\u00adtal Scien\u00adce','Environmental Science'],['AP Envi\u00adronmental Science','AP Environmental Science'],['World Geo\u00adgraphy Sem 1','World Geography Sem 1']]){
  const out=D.swap(shown,map,rx);assert.equal(out,map.get(real));assert.ok(!/Environ|Science|Geogr/.test(out.replace(/\u00ad/g,'')),out);
 }
 assert.equal(D.swap('Envi\u00adron…',map,rx).endsWith('…'),true);assert.ok(!/Env/.test(D.swap('Envi\u00adron…',map,rx)),'cut short too');
 assert.equal(D.swap('Micro\u00adcontroller notes',map,rx),'Micro\u00adcontroller notes');
 // what writes them: the names of the dock and of the Planner's days
 for(const file of ['dashboard-view.js','planner-ui.js'])assert.match(fs.readFileSync(path.join(__dirname,'../extension',file),'utf8'),/\u00ad|\\u00ad/,file);
});

test('a grade is made up to its shape: percent, letter, score out of its total; never the real one',()=>{
 for(let seed=1;seed<=40;seed++)for(let p=0;p<=120;p++){const f=D.fakePct(p,seed);assert.ok(f>=66&&f<=98);assert.notEqual(f,Math.round(p));}
 const pct=D.fakeGrade('84%','84%',5),n=Number(pct.replace('%',''));
 assert.match(pct,/^\d+%$/);assert.notEqual(n,84);assert.equal(D.fakeGrade('84%','84%',5),pct,'the same grade, the same made-up one');
 const both=D.fakeGrade('B · 84%','B · 84%',5);
 assert.equal(both,D.letterFor(n)+' · '+pct);
 for(let seed=1;seed<=40;seed++){
  const s=D.fakeGrade('18 / 20','18 / 20',seed),[num,den]=s.split(' / ');
  assert.equal(den,'20');assert.notEqual(num,'18',`seed ${seed}`);
  // (the score alone, its total in another piece beside it)
  assert.equal(D.fakeGrade('18','18 / 20',seed),num);
 }
 assert.equal(D.fakeGrade('Not graded yet','Not graded yet',5),'Not graded yet');
 // a letter is made up only where the piece is nothing but a grade: never the A of a course's "Section A"
 assert.equal(D.fakeGrade('Chemistry-Section A','Chemistry-Section A84%',5),'Chemistry-Section A');
 assert.equal(D.fakeGrade('B','B · 84%',5),D.letterFor(n));
 assert.equal(D.fakeGrade('Section A grades: 84%','Section A grades: 84%',5,false),'Section A grades: '+pct);
 assert.equal(D.fakeGrade('92.5%','92.5%',5),D.fakePct(92.5,5).toFixed(1)+'%');
});

const PAGE=`<html><body>
 <header class="who"><span class="me">Sam Sample</span><img class="face" alt="Sam Sample" src="/images/thumbnails/1"></header>
 <p class="hello" title="Sam Sample's page">Welcome back, Sam</p>
 <div class="rd-grade" aria-label="Chemistry-Section A grades: 84%"><span class="rd-grade-value">84%</span></div>
 <ul class="rd-grade-list"><li>Lab report <span class="rd-scored-value"><b>18</b> / 20</span></li></ul>
 <div class="course">Chemistry-Section A</div>
 <input class="field" value="Sam Sample" title="Sam Sample">
 <textarea class="draft">Sam Sample wrote this draft</textarea>
 <div class="edit" contenteditable="true">Sam Sample is typing</div>
</body></html>`;
const text=doc=>doc.body.textContent;

test('a page passed over: no real name, grade or score is left; what takes typing is untouched; off brings it all back',()=>{
 const doc=createDOM(PAGE),before=doc.body.outerHTML;
 D._pass(doc.body,{on:true,courses:false,seed:3,known:KNOWN});
 const map=D.table(KNOWN,3,false),full=map.get('Sam Sample'),first=map.get('Sam');
 assert.equal(doc.querySelector('.me').textContent,full);
 assert.equal(doc.querySelector('.face').getAttribute('alt'),full);
 assert.equal(doc.querySelector('.hello').textContent,'Welcome back, '+first);
 assert.equal(doc.querySelector('.hello').getAttribute('title'),full+"'s page");
 const grade=doc.querySelector('.rd-grade-value').textContent;
 assert.equal(grade,D.fakePct(84,3)+'%');
 assert.equal(doc.querySelector('.rd-grade').getAttribute('data-rd-demo-fill'),String(D.fakePct(84,3)),'the drawn ring follows the made-up grade');
 assert.equal(doc.querySelector('.rd-grade').getAttribute('aria-label'),'Chemistry-Section A grades: '+D.fakePct(84,3)+'%','a grade said in a label is made up too');
 const score=doc.querySelector('.rd-scored-value').textContent;
 assert.match(score,/^\d+ \/ 20$/);assert.notEqual(score,'18 / 20');
 // the course stays as it is without "Course names too"
 assert.equal(doc.querySelector('.course').textContent,'Chemistry-Section A');
 // what takes typing: never rewritten (its title is only a label, and is made up)
 assert.equal(doc.querySelector('.field').getAttribute('value'),'Sam Sample');
 assert.equal(doc.querySelector('.field').getAttribute('title'),full);
 assert.equal(doc.querySelector('.draft').textContent,'Sam Sample wrote this draft');
 assert.equal(doc.querySelector('.edit').textContent,'Sam Sample is typing');
 // a second pass changes nothing more
 const once=doc.body.outerHTML;D._pass(doc.body,{});assert.equal(doc.body.outerHTML,once);
 // off: everything as it was
 D._restore();
 assert.equal(doc.body.outerHTML,before);
});

test('with "Course names too" the course is made up wherever it stands, the same everywhere',()=>{
 const doc=createDOM(PAGE);
 D._pass(doc.body,{on:true,courses:true,seed:3,known:KNOWN});
 const fake=D.table(KNOWN,3,true).get('Chemistry-Section A');
 assert.equal(doc.querySelector('.course').textContent,fake);
 assert.equal(doc.querySelector('.rd-grade').getAttribute('aria-label'),fake+' grades: '+D.fakePct(84,3)+'%');
 assert.ok(!text(doc).replace('Sam Sample wrote this draft','').replace('Sam Sample is typing','').match(/Sam Sample|Chemistry|84%|18 \/ 20/),text(doc));
 D._restore();
 assert.equal(doc.querySelector('.course').textContent,'Chemistry-Section A');
 D._pass(createDOM('<html><body></body></html>').body,{on:false,courses:false,known:null});
});

test('the record is read safely: anything odd is off',()=>{
 assert.deepEqual(D.clean(null),{on:false,courses:false,seed:1,known:null});
 assert.deepEqual(D.clean({on:'yes',courses:1,seed:-4,known:'x'}),{on:false,courses:false,seed:1,known:null});
 const k=D.clean({on:true,courses:true,seed:12,known:{user:{name:'Sam Sample',extra:'x'},courses:[{id:5,names:['A'],code:'B'},{names:['no id']}]}});
 assert.equal(k.on,true);assert.equal(k.seed,12);assert.deepEqual(k.known.courses,[{id:'5',names:['A'],code:'B'}]);
 assert.equal('extra' in k.known.user,false);
});

// (the settings' own Settings page, as the build draws it, with demo-mode.js in it)
function settingsPage(){
 const Customization=require('../extension/customization-model.js');
 const env=vm.createContext({ReserveCustomization:Customization,ReserveFeatures:{enabled:()=>true},ReserveWidgets:{FRAMES:[['pen','Pen line','']]}});
 for(const file of ['demo-mode.js','make-your-own.js','customize-ui.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,'../extension',file),'utf8'),env);
 const html=env.ReserveCustomizeUI.render({s:{...Customization.defaults},customizeOpen:true,customizeTab:'settings',allCourses:[],courses:[],makeOwn:{theme:null,catalogue:[],busy:false}});
 const doc=createDOM('<html><body>'+html+'</body></html>');
 return {doc,node:doc.body,env};
}

test('the settings: "Screen sharing", two switches, a name each and nothing more; both off at first',()=>{
 const {doc}=settingsPage();
 const pane=doc.querySelector('.cz-pane[data-pane="demo"]');
 assert.ok(pane,'the Screen sharing pane');
 assert.equal(pane.querySelector('h3').textContent,'Screen sharing');
 const boxes=pane.querySelectorAll('input[type="checkbox"]');
 assert.deepEqual(boxes.map(b=>[b.dataset.setting,b.dataset.rdField,b.checked]),[['demoMode','demo',false],['demoCourses','demo',false]]);
 assert.deepEqual(pane.querySelectorAll('strong').map(s=>s.textContent),['Demo mode','Course names too']);
 assert.equal(pane.querySelector('small'),null);
});

test('the bench: the Extras set has a "Screen sharing" card with both switches; the feature stands with the Tools',()=>{
 const Bench=require('../extension/studio-bench.js');
 const drawer=Bench.DRAWERS.find(d=>d.id==='features'),extras=drawer.sets.findIndex(s=>s.name==='Extras');
 const {node}=settingsPage();
 const things=Bench.build(drawer,extras,node,null,{dry:true});
 const card=things.find(t=>t.label==='Screen sharing');
 assert.ok(card,'a Screen sharing card');
 assert.deepEqual(card.parts.map(p=>p.label),['Demo mode','Course names too']);
 assert.equal(card.parts[0].find().dataset.setting,'demoMode');
 const tools=drawer.sets.flatMap(s=>s.things).find(t=>t.title==='Tools');
 assert.ok(tools.ids.includes('demo-mode'));
 // every control of the pane is on the bench
 const reached=Bench.reach(node,null);
 for(const el of node.querySelectorAll('input[data-rd-field="demo"]'))assert.ok(reached.has(el),el.dataset.setting);
 assert.deepEqual(Bench.PLACE.setting.demoMode,{});assert.deepEqual(Bench.PLACE.setting.demoCourses,{});assert.deepEqual(Bench.PLACE.feature['demo-mode'],{});
});

test('a score said alone, a grade said in words, a GPA: each made up, never the real one; the words around them kept',()=>{
 for(let seed=1;seed<=40;seed++){
  for(const real of ['18','9','42','0','1','17.5','92.25']){
   const fake=D.fakeGrade(real,real,seed),d=(real.split('.')[1]||'').length;
   assert.match(fake,d?new RegExp(`^\\d+\\.\\d{${d}}$`):/^\d+$/,`${real} -> ${fake}`);assert.notEqual(Number(fake),Number(real),`seed ${seed}: ${real}`);
   assert.equal(D.fakeGrade(real,real,seed),fake,'the same score, the same made-up one');
  }
 }
 // (a word that is no score stays)
 assert.equal(D.fakeGrade('complete','complete',5),'complete');
 const f84=D.fakePct(84,5),f92=D.fakePct(92,5);
 assert.equal(D.said('Chemistry-Section A, 2 open, grade 84%',5),'Chemistry-Section A, 2 open, grade '+f84+'%');
 assert.equal(D.said('Canvas grade: A- · 92%.',5),`Canvas grade: ${D.letterFor(f92)} · ${f92}%.`);
 assert.match(D.said('Lab grade 18 / 20',5),/^Lab grade \d+ \/ 20$/);assert.notEqual(D.said('Lab grade 18 / 20',5),'Lab grade 18 / 20');
 for(const words of ['Open grade impact','Grades are hidden','Show grades','grade 10 students','Graded 3 / 5','Grade Appeals'])assert.equal(D.said(words,5),words);
 for(let seed=1;seed<=40;seed++){const g=D.fakeGpa('3.67',seed);assert.match(g,/^\d\.\d\d$/);assert.notEqual(g,'3.67');assert.ok(Number(g)>=2.3&&Number(g)<=4,g);}
 assert.match(D.fakeGpa('Unweighted 4.0: 3.67',5),/^Unweighted 4\.0: \d\.\d\d$/);
 const pts=D.fakeGpa('Base points: 3.7 (4.0 table) · 3.85 (4.3 table). Applied bonus: +0.5.',5);
 assert.match(pts,/^Base points: \d\.\d \(4\.0 table\) · \d\.\d\d \(4\.3 table\)\. Applied bonus: \+0\.5\.$/);assert.ok(!/3\.7 |3\.85/.test(pts),pts);
});

// The scores the other new parts of 4.3 show, as they draw them (feedback-view.js .fb-score, whatsnew.js .wn-score), the
// dock's grade (dashboard-view.js dock(), with its button's label), and the GPA tool (gpa-ui.js): all made up.
const OTHERS=`<html><body>
 <div class="fb-head"><a class="fb-title" href="#">Lab report</a><small class="fb-meta"><span>Chemistry-Section A</span><span>Returned Dec 4</span></small><span class="fb-score">18 / 20</span></div>
 <ul><li class="fb-quiet-row"><a href="#">Reading quiz</a><small>Chemistry-Section A · Dec 3</small><span class="fb-score fb-score-small">9</span></li></ul>
 <p class="wn-row"><span class="wn-meta"><span class="wn-score">17.5 / 20 · B+</span></span></p>
 <p class="wn-row"><span class="wn-meta"><span class="wn-score">42</span></span></p>
 <ul class="rd-dock-list"><li><button class="rd-dock-it" aria-label="Chemistry-Section A, 2 open, grade 84%"><span class="rd-dock-tile" aria-hidden="true"></span><span class="rd-dock-name" aria-hidden="true">Chemistry</span><span class="rd-dock-gm" aria-hidden="true"><span class="rd-grade-n">84%</span><svg class="rd-grade-mark"><path class="rd-grade-track"/><path class="rd-grade-ink"/></svg></span></button><a class="rd-grade rd-dock-grade" href="#" aria-label="Chemistry-Section A grades: 84%" tabindex="-1"></a></li></ul>
 <section class="ch-gpa__results" aria-label="Unweighted GPA with credits, without course-level bonuses"><div class="ch-gpa__result"><span class="ch-gpa__scale">4.0 scale</span><output class="ch-gpa__number" aria-label="Unweighted 4.0: 3.67">3.67</output></div></section>
 <article class="ch-gpa__course"><details><summary><span class="ch-gpa__course-name">Chemistry-Section A<span class="ch-gpa__course-meta">Overall grade · 1 credit</span></span><span class="ch-gpa__course-grade">A-</span></summary><div class="ch-gpa__course-editor"><p class="ch-gpa__hint">Canvas grade: A- · 92%.</p><p class="ch-gpa__hint">Base points: 3.7 (4.0 table) · 3.7 (4.3 table).</p></div></details></article>
 <article class="ch-gpa__course"><details><summary><span class="ch-gpa__course-grade">B+</span></summary><div class="ch-gpa__course-editor"><p class="ch-gpa__hint">Converted from 88% using your rules.</p></div></details></article>
</body></html>`;

test('the other parts\' scores, the dock and the GPA tool: no real grade, score or GPA left; the drawn mark follows; off brings them back',()=>{
 const doc=createDOM(OTHERS),before=doc.body.outerHTML,s=7,f=p=>D.fakePct(p,s);
 D._pass(doc.body,{on:true,courses:false,seed:s,known:KNOWN});
 const q=sel=>doc.querySelector(sel),all=sel=>doc.querySelectorAll(sel);
 // feedback: a score out of its total, and one said alone
 const [fb,fbSmall]=all('.fb-score').map(e=>e.textContent);
 assert.match(fb,/^\d+ \/ 20$/);assert.notEqual(fb,'18 / 20');
 assert.match(fbSmall,/^\d+$/);assert.notEqual(fbSmall,'9');
 // what's new: a score with its letter, and a score said alone
 const [wn,wnBare]=all('.wn-score').map(e=>e.textContent),[num,rest]=wn.split(' / ');
 assert.match(wn,/^\d+(?:\.\d)? \/ 20 · [A-F][+-]?$/);assert.notEqual(num,'17.5');assert.equal(rest,'20 · '+D.letterFor(f(87.5)));
 assert.match(wnBare,/^\d+$/);assert.notEqual(wnBare,'42');
 // the dock: the grade under the drawing, its mark drawn to the made-up grade, and the button's label
 assert.equal(q('.rd-dock-gm .rd-grade-n').textContent,f(84)+'%');
 assert.equal(q('.rd-dock-gm').getAttribute('data-rd-demo-fill'),String(f(84)),'the dock\'s drawn mark follows the made-up grade');
 assert.equal(q('.rd-dock-it').getAttribute('aria-label'),'Chemistry-Section A, 2 open, grade '+f(84)+'%');
 assert.equal(q('.rd-dock-grade').getAttribute('aria-label'),'Chemistry-Section A grades: '+f(84)+'%');
 // the GPA tool: the GPA and its label, a course's letter, what its details say (percent, letter, points), the tables' names kept
 const gpa=q('.ch-gpa__number');
 assert.match(gpa.textContent,/^\d\.\d\d$/);assert.notEqual(gpa.textContent,'3.67');
 assert.equal(gpa.getAttribute('aria-label'),'Unweighted 4.0: '+gpa.textContent);
 assert.deepEqual(all('.ch-gpa__course-grade').map(e=>e.textContent),[D.letterFor(f(91)),D.letterFor(f(88))]);
 const hints=all('.ch-gpa__hint').map(e=>e.textContent);
 assert.equal(hints[0],`Canvas grade: ${D.letterFor(f(92))} · ${f(92)}%.`);
 assert.match(hints[1],/^Base points: \d\.\d \(4\.0 table\) · \d\.\d \(4\.3 table\)\.$/);assert.ok(!hints[1].includes('3.7'),hints[1]);
 assert.equal(hints[2],`Converted from ${f(88)}% using your rules.`);
 assert.equal(q('.ch-gpa__course-meta').textContent,'Overall grade · 1 credit','words that only look like a grade are left');
 // off: all of it as it was
 D._restore();
 assert.equal(doc.body.outerHTML,before);
});

// demo-mode.js on a page of its own, as the page starts it: only core files beside it (no customize-ui.js, which a pane of
// the desk leaves out with the Appearance editor), the record on the device. In a pane it masks but hangs no tag.
async function started(pane){
 const doc=createDOM(PAGE);doc.nodeType=9;doc.childNodes=[doc.documentElement];
 const saved={[D.KEY]:{on:true,courses:false,seed:3,known:KNOWN}},listeners=[];
 const env=vm.createContext({document:doc,setTimeout,clearTimeout,setInterval,clearInterval,location:{origin:'https://canvas.example',pathname:'/'},
  ReserveSite:{vanillaPage:()=>false,pane:()=>pane},
  chrome:{storage:{local:{get:async key=>({[key]:saved[key]}),set:async v=>Object.assign(saved,v)},onChanged:{addListener:fn=>listeners.push(fn)}}}});
 vm.runInContext(fs.readFileSync(path.join(__dirname,'../extension/demo-mode.js'),'utf8'),env);
 for(let i=0;i<12;i++)await new Promise(setImmediate);
 return {doc,env};
}
test('on a page of its own, with no settings files beside it: it masks; in a pane of the desk it hangs no tag of its own',async()=>{
 const full=D.table(KNOWN,3,false).get('Sam Sample');
 const top=await started(false);
 assert.equal(top.env.ReserveCustomizeUI,undefined,'no settings files');
 assert.equal(top.doc.querySelector('.me').textContent,full);
 assert.equal(top.doc.documentElement.hasAttribute('data-rd-demo'),true);
 assert.ok(top.doc.querySelector('[data-rd-demo-mark]'),'the top page wears the tag');
 const pane=await started(true);
 assert.equal(pane.doc.querySelector('.me').textContent,full,'a pane masks too');
 assert.equal(pane.doc.querySelector('.rd-grade-value').textContent,D.fakePct(84,3)+'%');
 assert.equal(pane.doc.querySelector('[data-rd-demo-mark]'),null,'no tag in a pane');
});

// ---- found by a look through the whole of it, 2026-12-23: what still told the real thing while the tag was up
// (the drawing is set again by hand: another file of the same run may have taken it down)
const GI=()=>{globalThis.ReserveGradeImpactArt=require('../extension/grade-impact-art.js');return require('../extension/grade-impact.js');};
const HTML=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const page=html=>createDOM('<html><body>'+html+'</body></html>');

test('the companion\'s grades and the score in the assignment reader are made up like every other',()=>{
 const V=require('../extension/biscuit-view.js');
 const html=V.render({kind:'grades',title:'Grades',value:{label:'Lowest: Algebra II',text:'71.62%'},rows:[{id:'1',type:'grade',name:'Chemistry',value:'84.37%'},{id:'2',type:'grade',name:'Lab 2',value:'37 / 50'}],acts:[],follow:[]},{zone:'America/New_York',rowActs:()=>[]});
 const doc=page(html+'<p class="rd-reader-facts"><span>Fri</span><span class="rd-reader-score">37 / 50 points</span></p>');
 const all=text(doc);for(const real of ['71.62%','84.37%','37 / 50'])assert.ok(all.includes(real),real);
 D._pass(doc.body,{on:true,courses:false,seed:3,known:KNOWN});
 const now=text(doc);for(const real of ['71.62','84.37','37 / 50'])assert.ok(!now.includes(real),real+' stands in: '+now);
 assert.equal(doc.querySelector('.ba-grade').textContent,D.fakePct(84.37,3).toFixed(2)+'%');
 assert.equal(doc.querySelector('.ba-value').textContent,D.fakePct(71.62,3).toFixed(2)+'%');
 assert.match(doc.querySelector('.rd-reader-score').textContent,/^\d+ \/ 50 points$/);
 // a large answer that is no grade is left
 const day=page(V.render({kind:'fact',title:'Essay',value:{label:'Due',text:'Friday, 8:00 AM'},rows:[{id:'9',type:'work',name:'Essay',due:{text:'Fri'}}],acts:[],follow:[]},{zone:'America/New_York',rowActs:()=>[]}));
 D._pass(day.body,{});assert.ok(text(day).includes('Friday, 8:00 AM'));
 // the page writes the reader's score with that name
 assert.match(fs.readFileSync(path.join(__dirname,'../extension/dashboard-view.js'),'utf8'),/class="rd-reader-score">\$\{E\(item\.score\)\} \/ \$\{E\(item\.points\)\} points/);
});

test('Grade impact is drawn from the made-up grade: the pointer, the answer, the what-ifs and the sliders agree, and none is the real one',async()=>{
 const G=GI(),ORIGIN='https://school.instructure.com',NOW=Date.parse('2026-10-20T15:00:00Z'),user={id:'9'},day=n=>new Date(NOW+n*864e5).toISOString();
 const graded=(id,score,points,g)=>({id,name:'Done '+id,course_id:'5',grading_type:'points',points_possible:points,assignment_group_id:g,submission:{assignment_id:id,user_id:'9',score,workflow_state:'graded',submitted_at:day(-5),posted_at:day(-4)}});
 const coming=(id,points,due,name,g)=>({id,name,course_id:'5',grading_type:'points',points_possible:points,due_at:due,assignment_group_id:g,submission:{assignment_id:id,user_id:'9',score:null,workflow_state:'unsubmitted',submitted_at:null}});
 const data={origin:ORIGIN,accountId:'9',courseId:'5',course:{id:'5',hide_final_grades:false,multiple_grading_periods_enabled:false,apply_assignment_group_weights:true,enrollments:[{type:'student',user_id:'9',computed_current_score:85}]},
  groups:[{id:'1',group_weight:50,rules:{},name:'Tests'},{id:'2',group_weight:50,rules:{},name:'Labs'}],assignments:[graded('1',40,50,'1'),graded('3',9,10,'2'),coming('2',50,day(3),'Unit test','1'),coming('4',10,day(5),'Lab quiz','2')]};
 const helpers={E:HTML,formatDate:()=>'Fri',icon:()=>''},items=[{id:'2',courseId:'5',name:'Unit test',points:50,dueAt:day(3),state:'unsubmitted'}];
 const room={now:NOW,s:{showGrades:true,timeZone:'America/New_York',moduleSize:{impact:'m'}},state:{courseId:'5'},workspace:'grades',workPage:'',user,courses:[{id:'5',name:'Chemistry',shortName:'Chem',score:85,grade:'B',scoreScope:'overall',hideFinalGrades:false,gradingPeriodId:null}],items};
 const home={...room,workspace:'work',workPage:'home',state:{courseId:'all'}},list={...room,state:{courseId:'all'}};
 const was=globalThis.ReserveWorkspaceArrange;globalThis.ReserveWorkspaceArrange={snapshot:()=>({order:['impact']})};
 try{
  const loader=G.create({user,client:{loadGradeImpact:async()=>structuredClone(data)},navigate:()=>true});
  loader.ensure(room);for(let i=0;i<4;i++)await new Promise(setImmediate);
  loader.control.setWhatIf('5','2',1);
  const said=html=>{const doc=page(html),out=[];const walk=n=>{for(const c of n.childNodes||[]){if(c.nodeType===3)out.push(c.nodeValue);else if(c.nodeType===1){for(const a of ['aria-label','aria-valuetext'])if(c.hasAttribute(a))out.push(c.getAttribute(a));walk(c);}}};walk(doc.body);return out.join(' | ');};
  const views=()=>[G.render(room,helpers,loader),G.renderModule(home,helpers,loader),G.render(list,helpers,loader)];
  // off: the student's own grade, and nothing says it is made up
  for(const html of views()){assert.match(said(html),/85\.0/);assert.ok(!html.includes('data-rd-demo-own'));}
  assert.ok(Math.abs(loader.control.preview('5','2',1)-90)<1e-6);
  // on: its made-up one everywhere, and what a score would do moved with it
  D._pass(page('').body,{on:true,courses:true,seed:3,known:{user:{id:'9',name:'Sam Sample'},courses:[{id:'5',names:['Chemistry','Chem'],code:'CHEM 101'}]}});
  const fake=D.fakePct(85,3).toFixed(1),letter=D.letterFor(D.fakePct(85,3)),up=loader.control.preview('5','2',1);
  assert.notEqual(fake,'85.0');assert.ok(up>Number(fake)&&up<=100,String(up));
  for(const [i,html] of views().entries()){
   assert.ok(html.includes('data-rd-demo-own'),'view '+i);
   const doc=page(html);D._pass(doc.body,{});const now=[];const walk=n=>{for(const c of n.childNodes||[]){if(c.nodeType===3)now.push(c.nodeValue);else if(c.nodeType===1){for(const a of ['aria-label','aria-valuetext'])if(c.hasAttribute(a))now.push(c.getAttribute(a));walk(c);}}};walk(doc.body);
   const all=now.join(' | ');
   assert.ok(all.includes(letter+' · '+fake+'%'),`view ${i} says ${letter} · ${fake}%: ${all.slice(0,300)}`);
   assert.ok(!/85\.0|(?<![\d.])90\.0/.test(all),`view ${i}: ${all}`);assert.ok(!/Chem/.test(all),all);
   D._restore();
  }
  assert.ok(said(G.render(room,helpers,loader)).includes(`${fake} → ${up.toFixed(1)}`),'the what-if goes from the made-up grade to where the pointer goes');
  // what a band needs is right in the made-up grade as well: that score reaches it, half a point less does not
  loader.control.clear('5');for(const low of [90,80,70]){
   const model=loader.peek('5',room),row=G.rows(model,{now:NOW})[0],need=G.needFor(model,[row],new Map(),low);if(!need?.reach||need.any)continue;
   assert.ok(loader.control.preview('5',row.id,need.f)>=low-1e-9,`${low}: ${need.f}`);assert.ok(loader.control.preview('5',row.id,need.f-.5/row.points)<low,`${low}: less would do`);
  }
  // off again: the student's own
  D._pass(page('').body,{on:false});
  for(const html of views())assert.match(said(html),/85\.0/);
 }finally{globalThis.ReserveWorkspaceArrange=was;}
});

test('a first name of two letters is made up where the student is greeted, and stays a word everywhere else',()=>{
 const known={user:{id:'7',name:'An Li',short:'An Li',sortable:'Li, An'},courses:[]},first=D.table(known,3,false).get('An Li').split(' ')[0];
 const doc=page('<h1 data-greet="morning">Good morning, An</h1><h2>An essay on rivers</h2><p>An Li</p>'),before=doc.body.outerHTML;
 D._pass(doc.body,{on:true,courses:false,seed:3,known});
 assert.equal(doc.querySelector('h1').textContent,'Good morning, '+first);assert.equal(doc.querySelector('h2').textContent,'An essay on rivers');
 assert.ok(!doc.querySelector('p').textContent.includes('Li'));
 D._restore();assert.equal(doc.body.outerHTML,before);
});

test('a course is known by the shorter names it goes by, and when its name is cut short',()=>{
 require('../extension/core.js');require('../extension/biscuit-language.js');
 const known={user:{id:'7',name:'Sam Sample'},courses:[{id:'1',names:['AP Biology'],code:'BIO 300'},{id:'2',names:['English: Modern Fiction'],code:''},{id:'3',names:['AP Environmental Science'],code:''}]},map=D.table(known,3,true);
 const doc=page('<p id="a">Biology</p><p id="b">Modern Fiction</p><p id="c">Environmental Science</p><p id="d">Environmental Sci…</p><p id="e">AP Environm… · 2 open</p><p id="f">Read more…</p>');
 D._pass(doc.body,{on:true,courses:true,seed:3,known});
 const t=id=>doc.getElementById?.(id)?.textContent??doc.querySelector('#'+id).textContent,bio=map.get('AP Biology'),fic=map.get('English: Modern Fiction'),calc=map.get('AP Environmental Science');
 assert.equal(t('a'),bio);assert.equal(t('b'),fic);assert.equal(t('c'),calc);
 for(const id of ['d','e']){assert.ok(!/Multivar|Cal…/.test(t(id)),t(id));assert.ok(calc.startsWith(t(id).split('…')[0].replace(/ · .*/,'').slice(0,4)),t(id));}
 assert.equal(t('f'),'Read more…');
 D._restore();
});

// demo-mode.js on a page of its own, with Canvas, the device's storage and the clock in the test's hand
async function live({answer,saved={},at='/'}){
 const doc=createDOM('<html><head><title>Dashboard</title></head><body><span class="me">Sam Sample</span><b class="c">AP Biology</b><i class="m">sam.sample@school.example</i></body></html>');doc.nodeType=9;doc.childNodes=[doc.documentElement];
 let now=Date.parse('2026-12-23T12:00:00Z'),asked=0;const listeners=[],ticks=[],later=[];
 class Clock extends Date{constructor(...a){super(...(a.length?a:[now]));}static now(){return now;}}
 const env=vm.createContext({document:doc,Date:Clock,URL,setTimeout:(fn,ms)=>{later.push([now+(ms||0),fn]);return {unref(){}};},clearTimeout(){},setInterval:fn=>{ticks.push(fn);return {unref(){}};},clearInterval(){},location:{origin:'https://school.instructure.com',pathname:at},
  fetch:async u=>{asked++;return answer(new URL(u).pathname);},localStorage:{getItem:()=>saved['reserve:demo']?.on?'1':null,setItem(){},removeItem(){}},ReserveSite:{vanillaPage:()=>false},
  chrome:{storage:{local:{getKeys:async()=>Object.keys(saved),get:async k=>structuredClone(Array.isArray(k)?Object.fromEntries(k.map(x=>[x,saved[x]])):{[k]:saved[k]}),set:async v=>{Object.assign(saved,structuredClone(v));}},onChanged:{addListener:fn=>listeners.push(fn)}}}});
 vm.runInContext(fs.readFileSync(path.join(__dirname,'../extension/demo-mode.js'),'utf8'),env);
 const settle=async()=>{for(let i=0;i<30;i++)await new Promise(setImmediate);};await settle();
 return {doc,saved,env,asked:()=>asked,settle,D:env.ReserveDemoMode,async pass(ms){now+=ms;for(const fn of ticks)fn();for(const [t,fn] of later.splice(0))if(t<=now)fn();else later.push([t,fn]);await settle();},
  me:()=>doc.querySelector('.me').textContent,course:()=>doc.querySelector('.c').textContent,mail:()=>doc.querySelector('.m').textContent,unseen:()=>doc.querySelectorAll('style').some(s=>/visibility:hidden!important\}$/.test(s.textContent)&&s.textContent.startsWith('html{'))};
}
const yes=v=>({ok:true,status:200,text:async()=>JSON.stringify(v)}),no={ok:false,status:503,text:async()=>''};
const ME={id:7,name:'Sam Sample',short_name:'Sam',sortable_name:'Sample, Sam',primary_email:'sam.sample@school.example',login_id:'ssample'},LIST=[{id:1,name:'AP Biology',course_code:'BIO 300'}];

test('one list of courses that does not come takes no name away: the ones known stay, and it is asked again',async()=>{
 const one=await live({answer:p=>yes(/courses/.test(p)?LIST:ME)});
 await one.D.set({on:true});await one.D.set({courses:true});await one.settle();
 assert.notEqual(one.me(),'Sam Sample');assert.notEqual(one.course(),'AP Biology');
 let up=false;const two=await live({saved:one.saved,answer:p=>/courses/.test(p)&&!up?no:yes(/courses/.test(p)?[...LIST,{id:2,name:'World Religions',course_code:''}]:ME)});
 assert.notEqual(two.course(),'AP Biology','the course stays made up');assert.equal(two.saved['reserve:demo'].known.courses.length,1);
 up=true;await two.pass(4000);assert.equal(two.saved['reserve:demo'].known.courses.length,2,'asked again');
});

test('switched on while Canvas does not answer: the names the dashboard saved on this device are used at once, and Canvas is asked again',async()=>{
 const cache={fetchedAt:'2026-12-23T11:00:00Z',origin:'https://school.instructure.com',user:{id:'7',name:'Sam Sample',short_name:'Sam'},courses:[{id:'1',name:'AP Biology'}]};
 let up=false;const p=await live({saved:{'reserve:v1:https://school.instructure.com:7:cache':cache},answer:q=>!up?no:yes(/courses/.test(q)?LIST:ME)});
 await p.D.set({on:true});await p.settle();
 assert.notEqual(p.me(),'Sam Sample');const first=p.asked();
 await p.pass(1000);assert.equal(p.asked(),first,'not hammered');
 up=true;await p.pass(3000);assert.ok(p.asked()>first,'asked again');assert.ok(!p.mail().includes('sam.sample'),'the email too, once Canvas has said it');
 // nothing saved and no answer: made up as soon as Canvas answers
 up=false;const q=await live({answer:x=>!up?no:yes(/courses/.test(x)?LIST:ME)});await q.D.set({on:true});await q.settle();assert.equal(q.me(),'Sam Sample');
 up=true;await q.pass(4000);assert.notEqual(q.me(),'Sam Sample');
});

test('the email and the login are never written down, and switched off everything it knew is forgotten',async()=>{
 const p=await live({answer:q=>yes(/courses/.test(q)?LIST:ME)});await p.D.set({on:true});await p.settle();
 assert.ok(!p.mail().includes('sam.sample'));
 assert.equal(p.saved['reserve:demo'].known.user.name,'Sam Sample');assert.ok(!/school\.example|ssample/.test(JSON.stringify(p.saved)),JSON.stringify(p.saved));
 await p.D.set({courses:true});await p.settle();assert.ok(!/school\.example|ssample/.test(JSON.stringify(p.saved)));
 await p.D.set({on:false});await p.settle();
 assert.equal(p.saved['reserve:demo'].known,null);assert.equal(p.me(),'Sam Sample');assert.equal(p.mail(),'sam.sample@school.example');
 // Canvas's page about the student stays unseen until Canvas has said the email (a second and a half at most)
 let up=false,go;const wait=new Promise(r=>go=r),saved={'reserve:demo':{on:true,courses:false,seed:3,known:{user:{id:'7',name:'Sam Sample'},courses:[]}}};
 const q=await live({saved,at:'/profile/settings',answer:async x=>{if(!up)await wait;return yes(/courses/.test(x)?LIST:ME);}});
 assert.equal(q.unseen(),true,'held back');up=true;go();await q.settle();assert.equal(q.unseen(),false);assert.ok(!q.mail().includes('sam.sample'));
 const r=await live({saved:structuredClone(saved),at:'/profile',answer:()=>new Promise(()=>{})});assert.equal(r.unseen(),true);await r.pass(1600);assert.equal(r.unseen(),false,'never longer than that');
});

test('switched on while Grade impact stands open: its made-up grade stays when Canvas has said the names, and the real one is back when it is off',async()=>{
 let go;const wait=new Promise(r=>go=r),p=await live({answer:async q=>{await wait;return yes(/courses/.test(q)?LIST:ME);}});
 const room=p.doc.createElement('section'),head=p.doc.createElement('p'),dial=p.doc.createElement('i'),name=p.doc.createElement('b');room.className='gi-room';head.className='gi-grade';head.textContent='B+ \u00b7 90.0%';dial.className='gi-dial';dial.setAttribute('aria-label','Grade 90%');name.textContent='AP Biology';
 for(const n of [head,dial,name])room.appendChild(n);p.doc.body.appendChild(room);
 // as the page does it when it hears of the switch: drawn again from the made-up grade, or from the student's own
 const real='B+ \u00b7 90.0%',fake=s=>`${p.D.letterFor(p.D.fakePct(90,s))} \u00b7 ${p.D.fakePct(90,s).toFixed(1)}%`;
 p.D.changed(()=>{const s=p.D.state();if(s.on)room.setAttribute('data-rd-demo-own','');else room.removeAttribute('data-rd-demo-own');const t=s.on?fake(s.seed):real;if(head.textContent!==t)head.textContent=t;});
 await p.D.set({on:true,courses:true});await p.settle();const made=fake(p.D.state().seed);assert.notEqual(made,real);assert.equal(head.textContent,made);
 go();await p.settle();
 assert.equal(head.textContent,made,'still the made-up one');assert.ok(!/90%/.test(dial.getAttribute('aria-label')),dial.getAttribute('aria-label'));assert.notEqual(name.textContent,'AP Biology','names are made up in there too');
 await p.D.set({on:false});await p.settle();assert.equal(head.textContent,real);assert.equal(dial.getAttribute('aria-label'),'Grade 90%');assert.equal(name.textContent,'AP Biology');
});

test('the page hears of a switch, and of nothing else',async()=>{
 const p=await live({answer:q=>yes(/courses/.test(q)?LIST:ME)});let heard=0;const stop=p.D.changed(()=>heard++);
 await p.D.set({on:true});await p.settle();assert.equal(heard,1);
 await p.D.set({courses:true});await p.settle();assert.equal(heard,1,'names are swapped where they stand');
 await p.D.set({on:false});await p.settle();assert.equal(heard,2);
 stop();await p.D.set({on:true});await p.settle();assert.equal(heard,2);
 assert.match(fs.readFileSync(path.join(__dirname,'../extension/dashboard.js'),'utf8'),/ReserveDemoMode\?\.changed\?\.\(/);
});
