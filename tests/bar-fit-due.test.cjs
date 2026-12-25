'use strict';
// The top bar.
// 1. Due: the Focus room's work-due list has a tool on the bar, right after Focus room, only while the Focus room is on.
//    (the list itself opened from that tool: focus-room.test.cjs)
// 2. The bar measures itself (dashboard.js fitBar, refresh.css "the bar measures itself"): while its tools would pass its
//    edge it takes the next step, written as data-fit="1 2 ..". First the steps that take nothing a student presses:
//    words fold into their drawings (1 to 6, and 8: the tabs' words) and the search field stands narrower (7). Only
//    then do the clock's buttons leave (9, 10) and, last, Due (11). While no button has left, a step that fits again is
//    given back. Before this the steps were fixed widths: with Split on the bar the tools passed the window's edge at
//    some widths (1440 wide: the last tool ended 21px outside), and with a focus clock running at 19 of 33 widths.
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {fixture}=require('./dashboard-heading-fixture.cjs');
const source=file=>fs.readFileSync(path.join(__dirname,'../extension',file),'utf8');
const features=(env,ids)=>{vm.runInContext(source('features.js'),env,{filename:'features.js'});env.ReserveFeatures.apply({preset:'custom',custom:ids});};

// The fixture's boxes are fixed numbers. Here the bar and its tools get a layout: the bar is `bar` wide, the tools need
// `need`, and every step the bar has taken saves `saves` (or, with `save`, what that step saves: {7:500}). With `phone`
// the tools have a box of that width and are packed to its right, so what does not fit stands out on its left. With `side`
// (a side of Split) their box is that wide whatever they need, and what does not fit stands past its right.
function mount(ids,layout={bar:1000,need:100,saves:60},room=true){
 const taken=node=>(node?.getAttribute('data-fit')||'').split(' ').filter(Boolean),saved=node=>layout.save?taken(node).reduce((sum,step)=>sum+(layout.save[step]||0),0):layout.saves*taken(node).length;
 const f=fixture({setup:({env,document})=>{
  features(env,ids);if(room)env.ReserveFocusRoom={create:()=>({})};
  if(layout.changes)env.MutationObserver=env.ResizeObserver;
  if(layout.fonts)document.fonts=layout.fonts;
  const proto=Object.getPrototypeOf(document.createElement('div'));
  if(layout.host){const host=layout.host=document.createElement('div');proto.getRootNode=function(){return this===host?null:{host};};}
  Object.defineProperty(proto,'clientWidth',{configurable:true,get(){return this.matches('.rd-toolbar')?layout.bar:1000;}});
  Object.defineProperty(proto,'offsetWidth',{configurable:true,get(){return !this.matches('.rd-tools')?100:layout.side?layout.side:layout.phone?layout.phone:layout.need-saved(this.parentElement);}});
  const rect=proto.getBoundingClientRect;
  const out=node=>{const tools=node.parentElement;return layout.phone&&tools?.matches?.('.rd-tools')&&tools.children[0]===node?layout.phone-(layout.need-saved(tools.parentElement)):0;};
  Object.defineProperty(proto,'offsetLeft',{configurable:true,get(){return out(this);}});
  proto.getBoundingClientRect=function(){
   const box={...rect.call(this),left:out(this)};if(!layout.side)return box;
   if(this.matches('.rd-tools'))return {...box,left:0,right:layout.side};
   const tools=this.parentElement;if(!tools?.matches?.('.rd-tools'))return box;
   return {...box,left:0,right:tools.children[tools.children.length-1]===this?layout.need-saved(tools.parentElement):0};
  };
 }});
 const bar=()=>f.container.querySelector('.rd-toolbar'),fit=()=>bar().getAttribute('data-fit');
 // (the bar's own ResizeObserver, as the browser calls it when the bar's width changes)
 const resized=()=>{for(const o of f.observers)if(o.nodes.has(bar()))o.fn([]);};
 return {f,bar,fit,resized,layout};
}

test('Due stands on the bar right after Focus room, as a button that says what it opens',t=>{
 const {f}=mount(['dashboard','planner','focus-room']);t.after(()=>f.dashboard.destroy());
 const tools=f.container.querySelector('.rd-toolbar .rd-tools'),kids=tools.children,room=tools.querySelector('[data-rd-action="room-open"]'),due=tools.querySelector('[data-fr-act="due"]');
 assert.ok(room,'Focus room is on the bar');assert.ok(due,'Due is on the bar');assert.equal(kids.indexOf(due),kids.indexOf(room)+1,'right after Focus room');
 assert.equal(due.nodeName,'BUTTON');assert.equal(due.getAttribute('type'),'button');assert.ok(due.classList.contains('rd-tb-tool'));assert.ok(due.classList.contains('rd-tb-worklist'));
 assert.equal(due.getAttribute('aria-haspopup'),'dialog');assert.equal(due.getAttribute('aria-expanded'),'false');assert.equal(due.getAttribute('data-rd-key'),'focus-due');
 // its drawing and its name, and nothing else; the spoken name holds the shown one
 assert.ok(due.querySelector('svg.rd-tb-ic[aria-hidden="true"]'));assert.equal(due.textContent.trim(),'Due');assert.ok(due.getAttribute('aria-label').toLowerCase().includes('due'));
 // one Due on the bar, and no action of the dashboard's own on it (the Focus room handles the press)
 assert.equal(tools.querySelectorAll('[data-fr-act="due"]').length,1);assert.equal(due.hasAttribute('data-rd-action'),false);
});

test('no Due without the Focus room: switched off, or its code not loaded',t=>{
 const off=mount(['dashboard','planner']);t.after(()=>off.f.dashboard.destroy());
 assert.equal(off.f.container.querySelector('.rd-toolbar [data-fr-act="due"]'),null);assert.equal(off.f.container.querySelector('.rd-toolbar [data-rd-action="room-open"]'),null);
 const bare=mount(['dashboard','planner','focus-room'],undefined,false);t.after(()=>bare.f.dashboard.destroy());
 assert.equal(bare.f.container.querySelector('.rd-toolbar [data-fr-act="due"]'),null);
});

test('in a side of Split the tools stand past the right end of their own row: the bar takes its steps there too',t=>{
 // (a running clock: its -5 and +5 leave, then Pause and Stop, and the last tools are back on the side)
 const m=mount(['dashboard','planner','focus-room'],{bar:460,side:446,need:573,save:{9:55,10:85}});t.after(()=>m.f.dashboard.destroy());
 assert.equal(m.fit(),'1 2 3 4 5 6 7 8 9 10');
 const fits=mount(['dashboard','planner','focus-room'],{bar:460,side:446,need:440,saves:60});t.after(()=>fits.f.dashboard.destroy());
 assert.equal(fits.fit(),null,'nothing leaves a row that holds everything');
});

test('in a side of Split a clock that comes makes the bar take its steps, and the words are back when it goes',t=>{
 // (the tools' box is the whole row before and after: only where the last tool ends tells that something came)
 const m=mount(['dashboard','planner','focus-room'],{bar:460,side:446,need:440,saves:60});t.after(()=>m.f.dashboard.destroy());assert.equal(m.fit(),null);
 m.layout.need=560;m.resized();assert.equal(m.fit(),'1 2');m.layout.need=440;m.resized();assert.equal(m.fit(),null);
});

test('the bar takes a step for as long as its tools pass its edge, and gives them back when there is room',t=>{
 const m=mount(['dashboard','planner','focus-room'],{bar:1000,need:1200,saves:60});t.after(()=>m.f.dashboard.destroy());
 // 1200 needed in 1000: four steps of 60 bring it to 960.
 assert.equal(m.fit(),'1 2 3 4');
 // Something on the bar got narrower (a count lost a digit, the clock stopped): fewer steps.
 m.layout.need=1100;m.resized();assert.equal(m.fit(),'1 2');
 m.layout.need=1001;m.resized();assert.equal(m.fit(),null,'one pixel is not an overflow');
 m.layout.need=1002;m.resized();assert.equal(m.fit(),'1');
 // The window got wider: nothing is taken.
 m.layout.need=1200;m.layout.bar=1300;m.resized();assert.equal(m.fit(),null);assert.equal(m.bar().hasAttribute('data-fit'),false);
 // Far too much for the bar: every step, and it stops there.
 m.layout.bar=1000;m.layout.need=5000;m.resized();assert.equal(m.fit(),'1 2 3 4 5 6 7 8 9 10 11');
 // A render fits it too (a tab pressed), without the observer.
 m.layout.need=1100;m.f.click('workspace',{tab:'assignments'});m.f.tick(400);assert.equal(m.f.dashboard.getState().workspace,'assignments');assert.equal(m.fit(),'1 2');
});

test('the bar fits at every width: a narrow bar takes steps too (earlier nothing was taken below 560px)',t=>{
 const m=mount(['dashboard','planner','focus-room'],{bar:540,need:700,saves:60});t.after(()=>m.f.dashboard.destroy());
 assert.equal(m.fit(),'1 2 3');m.layout.bar=400;m.resized();assert.equal(m.fit(),'1 2 3 4 5');m.layout.bar=800;m.resized();assert.equal(m.fit(),null);
});

test('the phone row packs its tools to the right: one that stands out on the left of their box is an overflow too',t=>{
 // The tools' box is 300 wide and ends inside the bar; they need 380, so the first one stands 80px out on the left.
 const m=mount(['dashboard','planner','focus-room'],{bar:1000,need:380,saves:60,phone:300});t.after(()=>m.f.dashboard.destroy());
 assert.equal(m.fit(),'1 2');
 m.layout.need=301;m.resized();assert.equal(m.fit(),null,'one pixel is not an overflow');
 m.layout.need=302;m.resized();assert.equal(m.fit(),'1');
});

test('a step that fits again is given back: the tabs\' words free more than was missing, so the tools keep theirs',t=>{
 // 1300 needed in 1000. Steps 1 to 6 save 20 each and the search field 28 (148: not enough), step 8 (the tabs' words) 500.
 const save={1:20,2:20,3:20,4:20,5:20,6:20,7:28,8:500,9:60,10:70,11:36};
 const m=mount(['dashboard','planner','focus-room'],{bar:1000,need:1300,save});t.after(()=>m.f.dashboard.destroy());
 assert.equal(m.fit(),'8','every earlier step fits again once the tabs have folded');
 // 1530 needed: with the tabs folded 30 are still missing, so two of the small words stay folded: the first ones taken.
 m.layout.need=1530;m.resized();assert.equal(m.fit(),'1 2 8');
 // 1140 needed: the six small words are 20 short, the narrower search field covers it, and the tabs keep their words.
 // None of the six fits again (each would leave 12 missing), so none is given back.
 m.layout.need=1140;m.resized();assert.equal(m.fit(),'1 2 3 4 5 6 7');
 // 1650 needed: every word folded and the search field narrower is not enough (648), so the clock's -5 and +5 go;
 // nothing is given back once a button has left.
 m.layout.need=1650;m.resized();assert.equal(m.fit(),'1 2 3 4 5 6 7 8 9');
 m.layout.need=1720;m.resized();assert.equal(m.fit(),'1 2 3 4 5 6 7 8 9 10');
 // Due leaves last, and only when Pause and Stop leaving was not enough (778 saved, 790 missing).
 m.layout.need=1790;m.resized();assert.equal(m.fit(),'1 2 3 4 5 6 7 8 9 10 11');
 // Room again: nothing is taken.
 m.layout.need=900;m.resized();assert.equal(m.fit(),null);
});

test('a fit is not done again while the row stands as the last fit left it',t=>{
 const m=mount(['dashboard','planner','focus-room'],{bar:1000,need:1200,saves:60});t.after(()=>m.f.dashboard.destroy());
 assert.equal(m.fit(),'1 2 3 4');
 let writes=0;const bar=m.bar(),set=bar.setAttribute.bind(bar),remove=bar.removeAttribute.bind(bar);
 bar.setAttribute=(name,value)=>{if(name==='data-fit')writes++;return set(name,value);};bar.removeAttribute=name=>{if(name==='data-fit')writes++;return remove(name);};
 // (the observers fire: a clock counting down, a render that changed nothing on the bar)
 m.resized();m.resized();assert.equal(writes,0);assert.equal(m.fit(),'1 2 3 4');
 // something on the bar changed its width: fitted again
 m.layout.need=1100;m.resized();assert.ok(writes>0);assert.equal(m.fit(),'1 2');
});

test('a font that arrives late fits the bar again, and the dashboard stops listening for fonts when it is destroyed',()=>{
 // (a late font draws the same words wider: the boxes the fit remembers can read the same until the next layout)
 const heard=new Set(),fonts={addEventListener:(type,fn)=>{if(type==='loadingdone')heard.add(fn);},removeEventListener:(type,fn)=>{if(type==='loadingdone')heard.delete(fn);}};
 const m=mount(['dashboard','planner','focus-room'],{bar:1000,need:1200,saves:60,fonts});
 assert.equal(m.fit(),'1 2 3 4');assert.ok(heard.size>0,'the dashboard listens for fonts');
 let writes=0;const bar=m.bar(),set=bar.setAttribute.bind(bar),remove=bar.removeAttribute.bind(bar);
 bar.setAttribute=(name,value)=>{if(name==='data-fit')writes++;return set(name,value);};bar.removeAttribute=name=>{if(name==='data-fit')writes++;return remove(name);};
 m.resized();assert.equal(writes,0,'the row stands as fitted');
 for(const fn of [...heard])fn();assert.ok(writes>0,'fitted again although the row reads the same');assert.equal(m.fit(),'1 2 3 4');
 m.f.dashboard.destroy();assert.equal(heard.size,0,'no listener of a destroyed dashboard stays on the page');
});

test('no tool on the bar carries "due" or "time" in a class name: a scene kit gives everything so named its due colour',()=>{
 const m=mount(['dashboard','planner','focus-room'],{bar:1400,need:1200});
 // the kits' rule (the same line in every kit's theme.css, and in the kits a student downloads): [class*=due] and
 // [class*=time], sparing only the features whose classes hold fr-, rv- or gi-
 for(const kit of ['maple','sea','christmas'])assert.match(source('themes/'+kit+'/theme.css'),/\[class\*=due\]:not\(\[class\*=fr-\]\):not\(\[class\*=rv-\]\):not\(\[class\*=gi-\]\),\[class\*=time\]/);
 const named=/due|time/,spared=/fr-|rv-|gi-/,tools=[...m.bar().querySelectorAll('.rd-tools > *')];
 assert.ok(tools.some(node=>node.getAttribute('data-fr-act')==='due'),'the Due tool is on the bar');assert.ok(tools.length>4);
 for(const node of tools){const cls=node.getAttribute('class')||'';assert.ok(!named.test(cls)||spared.test(cls),'a scene kit would give this tool its due colour: '+cls);}
 // (everything inside a tool takes the tool's colour, its drawing's strokes too: none of it may be caught either)
 const inside=tools.flatMap(tool=>[...tool.querySelectorAll('*')]);assert.ok(inside.length>tools.length,'the tools have words and drawings inside');
 for(const node of inside){const cls=node.getAttribute('class')||'';assert.ok(!named.test(cls)||spared.test(cls),'a scene kit would give this its due colour: '+cls);}
});

test('the bar stands the same on every tab: where the search field is not shown it keeps its least room on the bar, unseen',()=>{
 const css=source('refresh.css'),at=css.indexOf('THE BAR STANDS THE SAME ON EVERY TAB'),end=css.indexOf('\n}',at);assert.ok(at>0&&end>at);
 const block=css.slice(at,end);
 // only where the bar holds the search field at all (a wide window): never on the narrow rows, where it is under the heading
 assert.match(block,/@container style\(--rd-search-at: bar\) \{/);
 const rule=sel=>{const i=block.indexOf(sel+' {');assert.ok(i>0,'rule: '+sel);return block.slice(i+sel.length+2,block.indexOf('}',i));};
 const kept=rule('.rd .rd-toolbar > .rd-bar-search[hidden]');
 // the same room as the field that is shown: its floor, its share and its ceiling (refresh.css: 140px from 601px wide, 300px at most)
 assert.match(kept,/min-width: 140px;/);assert.match(kept,/flex: 0 1 300px;/);assert.match(kept,/max-width: 300px;/);
 const shown=css.match(/\.rd \.rd-toolbar > \.rd-bar-search:not\(\[hidden\]\) \{ display: flex; flex: 0 1 300px; width: auto; min-width: 200px; max-width: 300px; \}/);assert.ok(shown,'the shown field has the same share and ceiling');
 assert.match(css,/@media \(min-width: 601px\) \{[^@]*\.rd \.rd-toolbar > \.rd-bar-search:not\(\[hidden\]\) \{ min-width: 140px; \}/,'and the same floor');
 // and the same floor once the search step is taken
 assert.match(rule('.rd .rd-toolbar[data-fit~="7"] > .rd-bar-search[hidden]'),/min-width: 112px;/);assert.match(css,/\.rd \.rd-toolbar\[data-fit~="7"\] > \.rd-bar-search:not\(\[hidden\]\) \{ min-width: 112px; \}/);
 // unseen, not in the way, and nothing inside it has a box (the "/" key takes the first search field that has one)
 assert.match(kept,/visibility: hidden;/);assert.match(kept,/height: 0;/);assert.match(kept,/pointer-events: none;/);
 assert.match(rule('.rd .rd-toolbar > .rd-bar-search[hidden] > *'),/display: none;/);
 // the fit itself does not read the search field: the row is the same with it shown or kept
 assert.equal(/rd-bar-search/.test(source('dashboard.js').match(/const stands=\(\)=>[^;]*;/)[0]),false);
});

test('the bar stops watching when the dashboard is destroyed',()=>{
 const m=mount(['dashboard','planner','focus-room'],{bar:1000,need:1200,saves:60}),bar=m.bar(),watching=()=>m.f.observers.some(o=>o.nodes.has(bar));
 assert.equal(watching(),true);m.f.dashboard.destroy();assert.equal(watching(),false);
});

test('the bar watches its tools and tabs as they are now: tools drawn again are watched, the old ones are not',t=>{
 const m=mount(['dashboard','planner','focus-room'],{bar:1000,need:1200,saves:60,changes:true});t.after(()=>m.f.dashboard.destroy());
 const tools=()=>m.bar().querySelector('.rd-tools'),tabs=()=>m.bar().querySelector('.rd-workspace-tabs'),watched=node=>m.f.observers.some(o=>o.nodes.has(node));
 assert.ok(watched(m.bar())&&watched(tools())&&watched(tabs()));assert.equal(m.fit(),'1 2 3 4');
 // a change inside the tools (a tool arrives or leaves, a list opens) fits the bar again
 m.layout.need=1100;for(const o of m.f.observers)if(o.nodes.has(tools()))o.fn([]);assert.equal(m.fit(),'1 2');
 // the tools drawn again inside the same bar: the next fit watches the new node and lets go of the old one
 const old=tools(),fresh=old.cloneNode(true);m.bar().insertBefore(fresh,old);old.remove();assert.equal(tools(),fresh);assert.equal(watched(fresh),false);
 m.resized();assert.equal(watched(fresh),true);assert.equal(watched(old),false);assert.ok(watched(m.bar())&&watched(tabs()));
 m.f.dashboard.destroy();assert.equal(watched(fresh)||watched(m.bar())||watched(tabs()),false);
});

// In a side of Split, Make it yours waits for a mark on the host (content.js: data-chd-studio, set by pane-client.js once
// the tab's own side is known). With the mark late, the button took its place with nothing in the bar changed: the tools
// stood past the edge until the next press, and that press moved the button under the pointer.
test('a mark on the host that shows one of the bar\'s buttons fits the bar again',t=>{
 const m=mount(['dashboard','planner','focus-room'],{bar:1000,need:990,saves:60,changes:true,host:true});t.after(()=>m.f.dashboard.destroy());
 const host=m.layout.host,watchers=()=>m.f.observers.filter(o=>o.nodes.has(host));
 assert.equal(m.fit(),null);assert.ok(watchers().length,'the host is watched');
 m.layout.need=1024;for(const o of watchers())o.fn([]);assert.equal(m.fit(),'1','Make it yours arrived: 34 more');
 // drawn again: still watched; gone with the dashboard
 m.f.click('workspace',{tab:'assignments'});m.f.tick(400);assert.ok(watchers().length);
 m.f.dashboard.destroy();assert.equal(watchers().length,0);
 // the marks it listens for are the ones the styles use
 const named=/barChanges\?\.observe\(host,\{attributes:true,attributeFilter:\[([^\]]*)\]/.exec(source('dashboard.js'))[1];
 assert.match(source('content.js'),/:host\(:not\(\[data-chd-studio\]\)\) \.rd-toolbar \[data-rd-action="settings"\]/);
 for(const mark of ['data-chd-studio','data-chd-side'])assert.ok(named.includes(`'${mark}'`),mark);
});

test('the steps in the stylesheet: words fold first, a tool leaves the bar only at the last one, and never while its list is open',()=>{
 const css=source('refresh.css'),at=css.indexOf('THE BAR MEASURES ITSELF'),block=css.slice(at,css.indexOf('@media (min-width: 601px) and (max-width: 779.98px)',at));assert.ok(at>0&&block.length>400);
 const rules=[...block.matchAll(/\.rd \.rd-toolbar\[data-fit~="(\d+)"\]([^{]*)\{([^}]*)\}/g)].map(m=>({step:+m[1],sel:m[2].trim(),body:m[3].trim()}));
 assert.deepEqual([...new Set(rules.map(r=>r.step))].sort((a,b)=>a-b),[1,2,3,4,5,6,7,8,9,10,11]);
 const word=r=>/clip-path: inset\(50%\)/.test(r.body)&&/position: absolute/.test(r.body),of=step=>rules.filter(r=>r.step===step);
 // a word is clipped, not removed: it stays for screen readers
 assert.ok(of(1).every(word)&&/rd-grade-switch/.test(of(1)[0].sel));assert.match(of(2)[0].sel,/rd-toolbox-trigger kbd/);
 assert.ok(of(3).some(r=>word(r)&&/\.rd-tb-tool > span/.test(r.sel)),'Focus room and Due become their drawings together');
 // Changes folds with them and keeps its count: its word and its count share one span, so the word's size goes, not the span
 assert.ok(of(3).some(r=>/\.rd-deadline-trigger > span$/.test(r.sel)&&/font-size: 0/.test(r.body)));assert.equal(of(3).some(r=>/rd-deadline-trigger/.test(r.sel)&&/display: none|clip-path/.test(r.body)),false);
 assert.match(of(4)[0].sel,/:not\(\[data-fit~="8"\]\) \.rd-workspace-tabs \.t-tab/);assert.match(of(4)[0].body,/padding-inline/);
 // the tabs' side padding is set for the wide row only: below it the fixed steps and the 601-779 row have their own (6px there)
 const wide=block.slice(block.indexOf('@container commands (min-width: 1260.02px)'));assert.ok(wide.length>80);
 for(const rule of rules.filter(r=>/\.t-tab/.test(r.sel)))assert.ok(wide.includes(rule.sel),'tab padding outside the wide row: '+rule.sel);
 assert.ok(of(5).every(word)&&/rd-desk-split > span:not\(\[aria-hidden\]\)/.test(of(5)[0].sel),'Split keeps its drawing');
 assert.ok(of(6).every(word)&&/rd-toolbox-trigger > span/.test(of(6)[0].sel));
 // the search field gives way before the tabs' words and before any button: its floor drops and its key hint goes,
 // its words stay whole, and nothing of it is taken away
 assert.ok(of(7).length>=2&&of(7).every(r=>/rd-bar-search/.test(r.sel)));assert.ok(of(7).some(r=>/min-width: 112px/.test(r.body)));assert.equal(of(7).some(r=>/display: none/.test(r.body)&&!/kbd$/.test(r.sel)),false);
 assert.ok(of(8).some(r=>word(r)&&/rd-workspace-tab > span:not\(\.rd-n\):not\(\.rd-sr-only\)/.test(r.sel)),'the tabs keep their counts');
 // nothing a student presses leaves the bar before that: 9 and 10 take the clock's buttons (the clock stays), and the
 // only rule that takes a tool off the bar is the last step, where an open list keeps its tool
 const gone=rules.filter(r=>/display: none/.test(r.body)&&!/kbd/.test(r.sel));assert.deepEqual(gone.map(r=>r.step),[9,10,11]);
 assert.match(gone[0].sel,/\.rd-focus-indicator \.biscuit-focus-control\[data-focus-action=adjust\]/);assert.match(gone[1].sel,/\.rd-focus-indicator \.biscuit-focus-controls$/);
 assert.equal(rules.some(r=>/rd-focus-clock/.test(r.sel)),false,'no step touches the clock');assert.match(gone[2].sel,/\.rd-tb-worklist:not\(\[aria-expanded=true\]\)/);
 // the steps hold at every width (data-fit alone switches them): not inside the 560px container query the fixed steps use
 const before=block.slice(0,block.indexOf('@container'));for(const step of [1,2,3,5,6,7,8,9,10,11])assert.ok(before.includes('[data-fit~="'+step+'"]'),'step '+step+' at every width');
 // dashboard.js takes as many steps as the stylesheet has, and gives steps back only while no button has left (1 to 8)
 assert.match(source('dashboard.js'),/const BAR_STEPS=11,BAR_WORDS=8;/);
});
