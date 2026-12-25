// Adapted from Gary Wu's pull request #44 to Canvas Harness.
'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const M=require('../extension/review-deck-model.js'),UI=require('../extension/review-deck.js'),DAY='2026-10-20',ORIGIN='https://school.instructure.com';
const card=(front='term',back='answer',extra={})=>M.makeCard({front,back,course:'5',today:DAY,...extra});
function fixture(cards=[]){
 let data={settings:{reviewDecks:M.cleanDeck({cards})}},changed=0,writes=0,reads=0,auth=0,enabled=true,path='/dashboard',time=Date.parse(DAY+'T12:00:00Z');const exports=[],checkbox={disabled:false,checked:false};
 const context={user:{id:'7'},origin:ORIGIN,s:{timeZone:'UTC'},courses:[{id:'5',name:'Biology'},{id:'9',name:'Latin'}],items:[]};
 const store={owner:{accountId:'7',origin:ORIGIN},get(){reads++;return structuredClone(data);},async update(fn){writes++;if(store.before)await store.before();if(store.fail)throw Error('Storage full');const next=structuredClone(data);fn(next);if(!store.drop)data=next;return structuredClone(data);}};
 const container={querySelector(selector){return selector.includes('two-way')?checkbox:null;}};
 const ui=UI.create({container,store,getContext:()=>context,onChange:()=>changed++,onAuthError:()=>auth++,isEnabled:()=>enabled,isSelected:()=>true,getPath:()=>path,now:()=>time,onExport:payload=>exports.push(payload)});
 return {ui,store,context,exports,checkbox,container,action:(name,values={})=>ui.action('review-deck-'+name,values),input:(name,value)=>ui.input('review-deck-'+name,value),get data(){return structuredClone(data);},get changed(){return changed;},get writes(){return writes;},get reads(){return reads;},get auth(){return auth;},set enabled(value){enabled=value;},set path(value){path=value;},set time(value){time=value;},mutate(fn){fn(data);}};
}
const draft=(f,front='new front',back='new back')=>{f.input('front',front);f.input('back',back);f.input('editor-course','5');};

test('the controller renders synchronously, reads no storage while disabled, and never starts idle work',()=>{
 const source=fs.readFileSync(require.resolve('../extension/review-deck.js'),'utf8'),scope={ReserveReviewDeckModel:M,URL,Date,Intl,Map,Set,JSON,Promise};
 vm.runInNewContext(source,scope);let reads=0;const ui=scope.ReserveReviewDeck.create({store:{owner:{accountId:'7',origin:ORIGIN},get(){reads++;return {};},update:async()=>{}},getContext:()=>({})});assert.equal(ui.renderReviewDeck(),'');assert.equal(reads,0);ui.destroy();
 const f=fixture();assert.equal(typeof f.ui.renderReviewDeck(),'string');assert.equal(f.writes,0);f.enabled=false;const before=f.reads;assert.equal(f.ui.renderReviewDeck(),'');assert.equal(f.reads,before);
 assert.doesNotMatch(source,/setInterval\s*\(|fetch\s*\(|XMLHttpRequest|sendBeacon|chrome\.storage|chrome\.runtime/);f.ui.destroy();
});

test('quiz-taking and assessment-session routes deny rendering, reads and writes',async()=>{
 for(const path of ['/courses/5/quizzes/9/take','/courses/5/quizzes/9/resume','/courses/5/assessment_sessions/91','/assessment_sessions/']){const f=fixture();f.path=path;assert.equal(f.ui.renderReviewDeck(),'');draft(f);await f.action('save');assert.equal(f.reads,0);assert.equal(f.writes,0);f.ui.destroy();}
});

test('Search with nothing typed puts the cursor in the search field; with words it only searches',async()=>{
 const f=fixture([card()]);let focused=0;f.container.querySelector=selector=>selector.includes('review-deck-query')?{focus(){focused++;}}:null;
 await f.action('search');assert.equal(focused,1);
 f.input('query','term');await f.action('search');assert.equal(focused,1);f.ui.destroy();
});

test('authoring text, paste text and search keep their nodes without key-by-key redraws',async()=>{
 const f=fixture();await f.action('new');const count=f.changed;draft(f,'The {{nucleus}}','note');f.input('two-way',true);f.input('front','The {{nucleus}} holds DNA');f.input('import-text','one\t1');f.input('query','needle');assert.equal(f.changed,count);assert.equal(f.checkbox.disabled,true);assert.equal(f.checkbox.checked,false);
 assert.match(f.ui.renderReviewDeck(),/The \{\{nucleus\}\} holds DNA/);f.ui.destroy();
});

test('editor, import, and search drafts remain available across tab switches',async()=>{
 const f=fixture();draft(f);f.input('import-text','one\t1');await f.action('tab',{tab:'import'});assert.match(f.ui.renderReviewDeck(),/one\t1/);await f.action('tab',{tab:'add'});assert.match(f.ui.renderReviewDeck(),/new front/);assert.equal(f.writes,0);f.ui.destroy();
});

test('storage rejection retains the authoring draft and exposes the failure; retry saves once',async()=>{
 const f=fixture();await f.action('new');draft(f);f.store.fail=true;await f.action('save');assert.equal(f.data.settings.reviewDecks.cards.length,0);assert.match(f.ui.renderReviewDeck(),/Storage full/);assert.equal(f.ui.getState().editor.front,'new front');
 f.store.fail=false;await f.action('save');assert.equal(f.data.settings.reviewDecks.cards.length,1);assert.equal(f.ui.getState().editor.front,'');assert.equal(f.data.settings.reviewDecks.cards[0].c,'5');f.ui.destroy();
});

test('a validator silently dropping a write cannot report success or clear the draft',async()=>{
 const f=fixture();await f.action('new');draft(f);f.store.drop=true;await f.action('save');assert.equal(f.data.settings.reviewDecks.cards.length,0);assert.equal(f.ui.getState().editor.front,'new front');assert.match(f.ui.renderReviewDeck(),/could not be confirmed/);f.ui.destroy();
});

test('new input typed during a successful save remains in the editor',async()=>{
 const f=fixture();await f.action('new');draft(f,'first front','first back');let resume;f.store.before=()=>new Promise(resolve=>{resume=resolve;});const pending=f.action('save');draft(f,'next front','next back');resume();await pending;
 assert.equal(f.data.settings.reviewDecks.cards[0].f,'first front');assert.equal(f.ui.getState().editor.front,'next front');assert.match(f.ui.renderReviewDeck(),/next back/);f.ui.destroy();
});

test('editing another card retains an unsaved new card and a changed card never overwrites another tab',async()=>{
 const c=card(),f=fixture([c]);draft(f,'unfinished','draft');await f.action('edit',{id:c.id});f.input('front','my edit');f.mutate(data=>data.settings.reviewDecks.cards[0].f='other tab');await f.action('save');assert.equal(f.data.settings.reviewDecks.cards[0].f,'other tab');assert.match(f.ui.renderReviewDeck(),/changed elsewhere/);assert.equal(f.ui.getState().editor.front,'my edit');await f.action('new');assert.equal(f.ui.getState().editor.front,'unfinished');f.ui.destroy();
});

test('a card under the pencil never leaves the queue by itself; deleted in another tab it says so, and Next card goes on',async()=>{
 const f=fixture([card('one'),card('two')]),id=f.data.settings.reviewDecks.cards[0].id;await f.action('start');await f.action('edit',{id,session:'true'});f.input('front','one, clearer');
 elsewhere(f,'one',(d,c)=>M.answer(d,c.id,'f','good',DAY));f.ui.renderReviewDeck();assert.equal(f.ui.getState().session.editing,id);await f.action('save');assert.equal(f.data.settings.reviewDecks.cards[0].f,'one, clearer');
 const g=fixture([card('one'),card('two')]);await g.action('start');await g.action('edit',{id:g.data.settings.reviewDecks.cards[0].id,session:'true'});g.input('front','x');elsewhere(g,'one',d=>{d.cards.shift();});
 assert.match(g.ui.renderReviewDeck(),/This card is unavailable\./);await g.action('skip');assert.deepEqual(names(g),['two']);await study(g);assert.equal(g.data.settings.reviewDecks.log[0].n,1,'the next card can be studied');f.ui.destroy();g.ui.destroy();
});

test('a card looked at with the pencil and then studied can still be edited, and an edit never undoes the answer',async()=>{
 const f=fixture([card('one'),card('two')]),[a]=f.data.settings.reviewDecks.cards;
 await f.action('tab',{tab:'cards'});await f.action('edit',{id:a.id});await f.action('drawer-close');await f.action('start');await study(f);await f.action('leave');
 await f.action('tab',{tab:'cards'});await f.action('edit',{id:a.id});f.input('front','one, clearer');await f.action('save');
 let c=f.data.settings.reviewDecks.cards[0];assert.equal(f.ui.getState().status,'Saved.');assert.equal(c.f,'one, clearer');assert.equal(c.s.f.last,DAY);
 // an answer given in another tab while the form is open is no conflict either
 const b=f.data.settings.reviewDecks.cards[1];await f.action('edit',{id:b.id});f.input('front','two, clearer');elsewhere(f,'two',(d,x)=>M.answer(d,x.id,'f','good',DAY));await f.action('save');
 c=f.data.settings.reviewDecks.cards[1];assert.equal(c.f,'two, clearer');assert.equal(c.s.f.last,DAY);
 // opened again untouched, the form shows the words the card has now
 await f.action('edit',{id:b.id});await f.action('drawer-close');elsewhere(f,'two, clearer',(d,x)=>{x.f='from the other tab';});await f.action('edit',{id:b.id});assert.equal(f.ui.getState().editor.front,'from the other tab');
 // words changed in both places: told once with the edit kept, and Save again keeps these words
 f.input('front','my words');elsewhere(f,'from the other tab',(d,x)=>{x.f='changed again';});await f.action('save');assert.match(f.ui.getState().status,/changed elsewhere/);assert.equal(f.data.settings.reviewDecks.cards[1].f,'changed again');
 await f.action('drawer-close');await f.action('edit',{id:b.id});assert.equal(f.ui.getState().editor.front,'my words','what was typed is still there');await f.action('save');assert.equal(f.data.settings.reviewDecks.cards[1].f,'my words');f.ui.destroy();
});

test('the same file twice brings no card twice, and the words say how many came in and how many were there',async()=>{
 const f=fixture([],{courses:[{id:'9',name:'Biology'}]}),cards=()=>f.data.settings.reviewDecks.cards,file=(...names)=>({name:'deck.tsv',size:9,text:async()=>names.map(n=>n+'\tanswer '+n).join('\n')});
 const bring=async(...names)=>{await f.ui.readFile(file(...names));const seen=f.ui.renderReviewDeck().match(/data-review-deck-preview><p role="status">([^<]*)</)?.[1];await f.action('import');return [seen,f.ui.getState().status];};
 await f.action('tab',{tab:'import'});assert.deepEqual(await bring('one','two','three'),['3 cards','3 cards came in.']);
 await f.action('start');await study(f);await f.action('leave');await f.action('tab',{tab:'import'});const answered=structuredClone(cards()[0]);
 assert.deepEqual(await bring('one','two','three'),['3 there already','All 3 cards were there already.']);assert.equal(cards().length,3);assert.deepEqual(cards()[0],answered,'its schedule stays');assert.equal(f.ui.getState().import.text,'');
 assert.deepEqual(await bring('two','four','five'),['2 cards · 1 there already','2 cards came in, 1 was there already.']);
 assert.deepEqual(await bring('one','two','six'),['1 card · 2 there already','1 card came in, 2 were there already.']);
 assert.deepEqual(await bring('six'),['1 there already','This card was there already.']);
 assert.deepEqual(await bring('seven','seven'),['1 card · 1 there already','1 card came in, 1 was there already.'],'twice in one list');
 assert.equal(cards().length,7);f.input('import-course','9');assert.deepEqual(await bring('one'),['1 card','1 card came in.'],'another course has its own');f.ui.destroy();
 // room is counted after the ones that are there already
 const g=fixture(Array.from({length:1999},(_,i)=>card('q'+i,'a',{id:'rc-card-'+i})));g.input('import-course',g.data.settings.reviewDecks.cards[0].c);g.input('import-text','q1\ta\nq2\ta\nnew\ta');await g.action('import');assert.equal(g.data.settings.reviewDecks.cards.length,2000);assert.equal(g.ui.getState().status,'1 card came in, 2 were there already.');g.ui.destroy();
});

test('Escape closes an open card menu before the drawer',async()=>{
 const f=fixture([card('one'),card('two')]),id=f.data.settings.reviewDecks.cards[1].id,esc=()=>f.ui.keydown({key:'Escape',target:{dataset:{},closest:s=>s==='[data-review-deck]'?{}:null},preventDefault(){}});
 await f.action('tab',{tab:'cards'});await f.action('rowmenu',{id});assert.match(f.ui.renderReviewDeck(),/data-rd-action="review-deck-rowmenu"[^>]*aria-expanded="true"/);
 assert.equal(esc(),true);let html=f.ui.renderReviewDeck();assert.doesNotMatch(html,/data-rd-action="review-deck-rowmenu"[^>]*aria-expanded="true"/);assert.match(html,/id="review-deck-tab-cards"/,'the drawer is still open');
 assert.equal(esc(),true);assert.doesNotMatch(f.ui.renderReviewDeck(),/id="review-deck-tab-cards"/);f.ui.destroy();
});

test('a list with hundreds of unreadable lines names the first few and counts the rest',async()=>{
 const f=fixture();await f.action('tab',{tab:'import'});f.input('import-text',Array.from({length:300},(_,i)=>'only a front '+i).join('\n'));await f.action('import');
 const said=f.ui.getState().status;assert.match(said,/^Could not save: Line 1: .*Line 3: .* 297 more lines\.$/);assert.ok(said.length<300);
 const list=f.ui.renderReviewDeck().match(/<ul role="alert">([^]*?)<\/ul>/)[1];assert.equal(list.match(/<li>/g).length,21);assert.match(list,/<li>Line 20: [^<]*<\/li><li>280 more lines<\/li>$/);
 f.input('import-text','a\nb\nc');await f.action('import');assert.match(f.ui.getState().status,/Line 3: [^0-9]*$/);f.input('import-text','a\nb\nc\nd');await f.action('import');assert.match(f.ui.getState().status,/ 1 more line\.$/);f.ui.destroy();
});

test('an editor cannot resurrect a card deleted elsewhere',async()=>{
 const c=card(),f=fixture([c]);await f.action('edit',{id:c.id});f.input('front','kept edit');f.mutate(data=>data.settings.reviewDecks.cards=[]);await f.action('save');assert.equal(f.data.settings.reviewDecks.cards.length,0);assert.equal(f.ui.getState().editor.front,'kept edit');assert.match(f.ui.renderReviewDeck(),/deleted/);f.ui.destroy();
});

test('oversized authored cards are rejected while retaining their full text',async()=>{
 const f=fixture();await f.action('new');draft(f,'a'.repeat(1001),'answer');await f.action('save');assert.equal(f.writes,0);assert.equal(f.ui.getState().editor.front.length,1001);assert.match(f.ui.renderReviewDeck(),/1000 characters/);f.ui.destroy();
});

test('a full deck rejects an entire import and keeps the pasted text',async()=>{
 const f=fixture(Array.from({length:1999},(_,i)=>card('q'+i,'a',{id:'rc-card-'+i})));await f.action('tab',{tab:'import'});f.input('import-text','one\t1\ntwo\t2');await f.action('import');assert.equal(f.data.settings.reviewDecks.cards.length,1999);assert.equal(f.ui.getState().import.text,'one\t1\ntwo\t2');assert.match(f.ui.renderReviewDeck(),/1 spaces remain/);f.ui.destroy();
});

test('CSV import is atomic for malformed input and failed writes, then preserves multiline content',async()=>{
 const f=fixture();await f.action('tab',{tab:'import'});f.input('import-course','9');f.input('import-format','csv');f.input('import-two-way',true);f.input('import-text','"one\nline","say ""hello"""\ninvalid');await f.action('import');assert.equal(f.data.settings.reviewDecks.cards.length,0);assert.match(f.ui.renderReviewDeck(),/Line 3/);
 const text='"one\nline","say ""hello"""';f.input('import-text',text);f.store.fail=true;await f.action('import');assert.equal(f.ui.getState().import.text,text);f.store.fail=false;await f.action('import');const c=f.data.settings.reviewDecks.cards[0];assert.equal(c.f,'one\nline');assert.equal(c.b,'say "hello"');assert.equal(c.c,'9');assert.equal(c.two,true);assert.equal(f.ui.getState().import.text,'');f.ui.destroy();
});

test('new paste input entered during import survives the completed save and invalidates its old preview',async()=>{
 const f=fixture();f.input('import-text','first\tanswer');let resume;f.store.before=()=>new Promise(resolve=>{resume=resolve;});const pending=f.action('import');f.input('import-text','next\tdraft');resume();await pending;assert.equal(f.data.settings.reviewDecks.cards[0].f,'first');assert.equal(f.ui.getState().import.text,'next\tdraft');assert.equal(f.ui.getState().import.preview,null);f.ui.destroy();
});

test('file size is checked before reading and a late file read never replaces newer pasted text',async()=>{
 const f=fixture();f.input('import-text','existing\tdraft');let reads=0;await f.ui.readFile({size:M.LIMITS.importBytes+1,text:async()=>{reads++;return 'bad';}});assert.equal(reads,0);assert.equal(f.ui.getState().import.text,'existing\tdraft');let resume;const pending=f.ui.readFile({size:20,name:'cards.csv',text:()=>new Promise(resolve=>{resume=resolve;})});f.input('import-text','newer\tdraft');resume('one,two');await pending;assert.equal(f.ui.getState().import.text,'newer\tdraft');f.ui.destroy();
});

test('review failure leaves the same answer revealed and does not advance scheduling or counts',async()=>{
 const f=fixture([card()]);await f.action('start');await f.action('reveal');f.store.fail=true;await f.action('grade',{grade:'good'});assert.equal(f.ui.getState().session.index,0);assert.equal(f.ui.getState().session.revealed,true);assert.equal(f.ui.getState().session.count,0);assert.equal(f.data.settings.reviewDecks.cards[0].s.f.box,0);assert.match(f.ui.renderReviewDeck(),/Storage full/);
 f.store.fail=false;await f.action('grade',{grade:'good'});assert.equal(f.ui.getState().session.index,1);assert.equal(f.data.settings.reviewDecks.cards[0].s.f.last,DAY);f.ui.destroy();
});

test('Again adds one practice pass without scheduling or counting the answer twice',async()=>{
 const f=fixture([card()]);await f.action('start');await f.action('reveal');await f.action('grade',{grade:'again'});assert.equal(f.ui.getState().session.list.length,2);const before=f.writes;await f.action('reveal');await f.action('grade',{grade:'good'});assert.equal(f.writes,before);assert.equal(f.data.settings.reviewDecks.log[0].n,1);assert.equal(f.ui.getState().session.count,1);f.ui.destroy();
});

test('cloze answers remain hidden until revealed and do not enable reverse review',async()=>{
 const f=fixture([card('The {{nucleus}} holds DNA','',{twoWay:true})]);await f.action('start');assert.doesNotMatch(f.ui.renderReviewDeck(),/nucleus/);assert.match(f.ui.renderReviewDeck(),/aria-label="blank"/);await f.action('reveal');assert.match(f.ui.renderReviewDeck(),/<mark>nucleus<\/mark>/);assert.equal(f.ui.getState().session.list.length,1);f.ui.destroy();
});

test('both sides of a two-way card can be reviewed on the next day without a false conflict',async()=>{
 const c=card('front','back',{twoWay:true}),d=M.cleanDeck({cards:[c]});M.answer(d,c.id,'f','good','2026-10-19');const f=fixture(d.cards);await f.action('start');assert.deepEqual(f.ui.getState().session.list.map(e=>e.side),['f','b']);for(let i=0;i<2;i++){await f.action('reveal');await f.action('grade',{grade:'good'});}assert.equal(f.ui.getState().session.index,2);assert.equal(f.data.settings.reviewDecks.cards[0].s.b.last,DAY);assert.doesNotMatch(f.ui.renderReviewDeck(),/changed elsewhere/);f.ui.destroy();
});

test('course test dates cap every answer to today and do not queue the same card repeatedly',async()=>{
 const f=fixture([card()]);await f.action('tab',{tab:'settings'});f.input('test-course','5');f.input('test-date',DAY);await f.action('save-date');await f.action('start');await f.action('reveal');await f.action('grade',{grade:'easy'});assert.equal(f.data.settings.reviewDecks.cards[0].s.f.due,DAY);assert.equal(M.queue(f.data.settings.reviewDecks,DAY).length,0);f.ui.destroy();
});

const study=async(f,grade='good')=>{await f.action('reveal');await f.action('grade',{grade});};
const names=f=>f.ui.getState().session?.list.slice(f.ui.getState().session.index).map(e=>f.data.settings.reviewDecks.cards.find(c=>c.id===e.id).f);
const elsewhere=(f,name,change)=>f.mutate(data=>change(data.settings.reviewDecks,data.settings.reviewDecks.cards.find(c=>c.f===name)));
const text=html=>html.replace(/<svg[^]*?<\/svg>/g,'').replace(/<[^>]+>/g,' ').replace(/\s+/g,' ');

test('a session goes on over midnight without a word: the answer counts for the new day and the queue stays',async()=>{
 const cards=['one','two','three'].map(n=>card(n,'a')),d=M.cleanDeck({cards,settings:{newPerDay:3}}),f=fixture();f.mutate(data=>{data.settings.reviewDecks=d;});
 f.time=Date.parse(DAY+'T23:58:00Z');await f.action('start');await study(f);await f.action('reveal');
 // (two more new cards come first that day: they do not push the waiting ones out of this session)
 f.mutate(data=>data.settings.reviewDecks.cards.unshift(card('four','a'),card('five','a'),card('six','a')));
 f.time=Date.parse('2026-10-21T00:03:00Z');await f.action('grade',{grade:'good'});
 assert.equal(f.ui.getState().status,'1 to go');assert.equal(f.ui.getState().failed,false);assert.deepEqual(names(f),['three']);
 let deck=f.data.settings.reviewDecks;assert.deepEqual(deck.log.map(e=>[e.d,e.n]),[[DAY,1],['2026-10-21',1]]);assert.equal(deck.cards.find(c=>c.f==='two').s.f.last,'2026-10-21');assert.equal(deck.cards.find(c=>c.f==='two').s.f.due,'2026-10-22');
 // left on the table for the night: it carries on in the morning, and the night is no study time
 await f.action('leave');f.time=Date.parse('2026-10-22T07:00:00Z');assert.match(text(f.ui.renderReviewDeck()),/Carry on · 1 left/);await f.action('resume');await study(f);
 deck=f.data.settings.reviewDecks;assert.equal(deck.cards.find(c=>c.f==='three').s.f.last,'2026-10-22');
 const done=text(f.ui.renderReviewDeck());assert.match(done,/Done 3 cards · 5 min 3-day streak/);assert.doesNotMatch(done,/day changed/i);f.ui.destroy();
});

test('cards answered in another tab leave the queue; with none left the session ends as a finished one and Carry on is gone',async()=>{
 const f=fixture([card('one'),card('two'),card('three')]),answer=(name,day=DAY)=>elsewhere(f,name,(d,c)=>M.answer(d,c.id,'f','good',day));
 await f.action('start');await f.action('reveal');answer('one');
 // (this tab has not heard of it yet: the press finds it answered, counts nothing twice and goes to the next card)
 await f.action('grade',{grade:'easy'});let s=f.ui.getState();assert.equal(s.failed,false);assert.equal(s.status,'2 to go');assert.equal(s.session.count,0);assert.equal(s.session.revealed,false);assert.deepEqual(names(f),['two','three']);
 assert.equal(f.data.settings.reviewDecks.log[0].n,1);assert.equal(f.data.settings.reviewDecks.cards[0].s.f.due,'2026-10-21');
 answer('three');assert.match(text(f.ui.renderReviewDeck()),/1 to go/);
 await f.action('leave');assert.match(text(f.ui.renderReviewDeck()),/Carry on · 1 left/);
 answer('two');const home=text(f.ui.renderReviewDeck());assert.doesNotMatch(home,/Carry on/);assert.match(home,/Nothing due today/);assert.equal(f.ui.getState().session,null);
 for(const size of ['s','m','l'])assert.doesNotMatch(f.ui.renderModule({s:{moduleSize:{review:size}}}),/Carry on/);f.ui.destroy();
 // a press on a Carry on that is still on the screen brings home, not an empty table
 const h=fixture([card('one')]);await h.action('start');await h.action('leave');elsewhere(h,'one',(d,c)=>M.answer(d,c.id,'f','good',DAY));await h.action('resume');assert.equal(h.ui.getState().session,null);assert.match(h.ui.renderReviewDeck(),/data-rv-mode="home"/);h.ui.destroy();
 // on the table: Done, with the cards of the day
 const g=fixture([card('one'),card('two')]);await g.action('start');for(const n of ['one','two'])elsewhere(g,n,(d,c)=>M.answer(d,c.id,'f','good',DAY));
 assert.match(text(g.ui.renderReviewDeck()),/Done 2 cards · 1 min/);await g.action('finish');assert.equal(g.ui.getState().session,null);g.ui.destroy();
});

test('a card changed elsewhere and still due is taken as it is now; one paused, deleted or due later leaves the queue',async()=>{
 const f=fixture([card('one'),card('two'),card('three'),card('four'),card('five')]);await f.action('start');await f.action('reveal');
 elsewhere(f,'one',(d,c)=>{c.b='new words';});elsewhere(f,'two',(d,c)=>{c.paused=true;});elsewhere(f,'three',d=>{d.cards=d.cards.filter(c=>c.f!=='three');});
 // (answered elsewhere last night, due in four days: not asked again today, though nothing was answered today)
 elsewhere(f,'four',(d,c)=>{c.s.f={box:3,due:'2026-10-24',lapses:0,first:'2026-10-10',last:'2026-10-19'};});
 await f.action('grade',{grade:'good'});assert.equal(f.ui.getState().session.count,1);const c=f.data.settings.reviewDecks.cards.find(c=>c.f==='one');assert.equal(c.b,'new words');assert.equal(c.s.f.last,DAY);
 assert.match(text(f.ui.renderReviewDeck()),/1 to go/);assert.deepEqual(names(f),['five']);
 // "Again" brings a card back once more, and it stays though it was answered today
 await study(f,'again');assert.deepEqual(names(f),['five']);assert.match(text(f.ui.renderReviewDeck()),/once more/);await study(f);assert.equal(f.ui.getState().session.index,f.ui.getState().session.list.length);f.ui.destroy();
});

test('daily limits: an empty field keeps its number, 0 new cards is a choice, and a number too large is said with the largest one and stays in the field',async()=>{
 const f=fixture([card()]),limits=()=>f.data.settings.reviewDecks.settings,field=name=>f.ui.renderReviewDeck().match(new RegExp(`data-rd-field="review-deck-${name}" value="([^"]*)"`))[1];
 await f.action('tab',{tab:'settings'});f.input('new-per-day','20');f.input('max-reviews','200');await f.action('save-limits');assert.deepEqual(limits(),{newPerDay:20,maxReviews:200});
 f.input('new-per-day','');f.input('max-reviews','150');await f.action('save-limits');assert.deepEqual(limits(),{newPerDay:20,maxReviews:150});assert.equal(f.ui.getState().status,'Saved.');assert.equal(field('new-per-day'),'20','the kept number is back in its field');
 f.input('new-per-day','0');await f.action('save-limits');assert.equal(limits().newPerDay,0);
 for(const [name,value,words] of [['new-per-day','60','New cards per day: 50 at most.'],['max-reviews','900','Reviews per day: 500 at most.'],['max-reviews','5','Reviews per day: 10 at least.'],['new-per-day','2.5','New cards per day: a whole number.']]){
  const writes=f.writes;f.input('new-per-day','7');f.input('max-reviews','70');f.input(name,value);await f.action('save-limits');
  assert.equal(f.ui.getState().status,words);assert.equal(f.ui.getState().failed,true);assert.equal(f.writes,writes);assert.equal(field(name),value,'what was typed stays');
 }
 assert.deepEqual(limits(),{newPerDay:0,maxReviews:150});f.ui.destroy();
});

test('account changes erase private drafts and prevent pending mutations from crossing accounts',async()=>{
 const f=fixture();draft(f,'private front','private back');let resume;f.store.before=()=>new Promise(resolve=>{resume=resolve;});const pending=f.action('save');f.context.user.id='8';resume();await pending;assert.equal(f.data.settings.reviewDecks.cards.length,0);assert.equal(f.ui.renderReviewDeck(),'');assert.equal(f.ui.getState(),null);assert.equal(f.auth,1);f.ui.destroy();
});

test('pause and delete do not claim success after storage failures',async()=>{
 const c=card(),f=fixture([c]);f.store.fail=true;await f.action('pause',{id:c.id});assert.equal(f.data.settings.reviewDecks.cards[0].paused,false);await f.action('delete',{id:c.id});await f.action('delete',{id:c.id});assert.equal(f.data.settings.reviewDecks.cards.length,1);assert.match(f.ui.renderReviewDeck(),/Storage full/);f.ui.destroy();
});

test('exports remain local and scoped by course, and all authored markup is escaped',async()=>{
 const f=fixture([card('<img src=x onerror=bad()>','<script>bad()</script>'),card('Latin','meaning',{course:'9'})]);await f.action('tab',{tab:'cards'});const html=f.ui.renderReviewDeck();assert.doesNotMatch(html,/<img|<script>/);assert.match(html,/&lt;img/);f.input('course','9');await f.action('export');assert.equal(f.exports.length,1);assert.equal(M.parseList(f.exports[0].text,{format:'tsv'}).cards[0].front,'Latin');f.ui.destroy();
});

test('event hooks and key handling stay scoped to the active deck and suppress repeated grades',async()=>{
 const f=fixture([card()]);assert.equal(f.ui.input({target:{dataset:{rdField:'review-deck-front'},value:'from event',type:'text'}}),true);assert.equal(f.ui.getState().editor.front,'from event');assert.equal(f.ui.input('other-field','x'),false);assert.equal(await f.ui.action('other-action'),false);await f.action('start');await f.action('reveal');let prevented=0;assert.equal(f.ui.keydown({key:'2',repeat:true,target:{tagName:'DIV'},preventDefault(){prevented++;}}),false);assert.equal(f.ui.keydown({key:'2',target:{tagName:'INPUT'},preventDefault(){prevented++;}}),false);assert.equal(prevented,0);assert.equal(f.ui.handleReviewDeckAction,f.ui.action);assert.equal(f.ui.handleReviewDeckInput,f.ui.input);f.ui.destroy();
});

test('the back of a card keeps its answer in sight whatever the length of the question',async()=>{
 const long='Explain how the equilibrium moves. '.repeat(26).trim(),f=fixture([card(long,'It shifts to undo the change.')]);await f.action('start');await f.action('reveal');
 assert.match(f.ui.renderReviewDeck(),/<span class="rv-q2 rd-rich-text" data-len="l">/);
 const css=require('node:fs').readFileSync(require('node:path').join(__dirname,'../extension/review-deck.css'),'utf8');
 // the question gives way and scrolls; the answer keeps its own height
 assert.match(css,/\.rv-face \.rv-a\{flex:0 0 auto\}/);assert.match(css,/\.rv-face \.rv-q2:is\(\[data-len=m\],\[data-len=l\]\)\{flex:0 1 auto;min-height:0;overflow:auto/);
});
