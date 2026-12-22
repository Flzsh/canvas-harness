'use strict';
// The "Canvas dashboard" button: out of the top bar, in the window's bottom right corner, where the Canvas Harness button
// stands on Canvas's own pages. (The Focus tag's list of work due is in focus-room.test.cjs.)
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {fixture}=require('./dashboard-heading-fixture.cjs');
const read=name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8');
function mount({native=true}={}){
 let went=0;
 const f=fixture({assignments:[{id:'1',course_id:'10',name:'Lab report',due_at:'2026-10-18T10:00:00Z'}],setup({env}){
  if(!native)return;
  const mountDashboard=env.ReserveDashboard.mount;
  env.ReserveDashboard.mount=(node,options)=>mountDashboard(node,{...options,onNative(){went++;}});
 }});
 return {f,get went(){return went;}};
}
const after=node=>{const all=node.parentNode.children;return all[Array.prototype.indexOf.call(all,node)+1]||null;};
test('Canvas dashboard stands right after the top bar, not in it, and a press shows Canvas\'s own dashboard',t=>{
 const s=mount();t.after(()=>s.f.dashboard.destroy());
 const bar=s.f.container.querySelector('.rd-toolbar'),corner=s.f.container.querySelector('.rd-corner-button');
 assert.ok(bar,'the top bar');assert.ok(corner,'the corner button');
 assert.equal(bar.querySelector('[data-rd-action="native"]'),null,'the switch left the bar');
 assert.equal(corner.parentNode,s.f.container,'it is the workspace\'s own child, so it stays in the window\'s corner');
 assert.equal(after(bar),corner,'Tab reaches it right after the bar\'s last tool');
 assert.equal(corner.tagName,'BUTTON');assert.equal(corner.getAttribute('data-rd-action'),'native');
 assert.equal(corner.textContent.replace(/\s+/g,' ').trim(),'Canvas dashboard','its drawing and its whole name');
 s.f.click('native');assert.equal(s.went,1);
});
test('the corner button stays the same button, right after the bar, when the page is drawn again',t=>{
 const s=mount();t.after(()=>s.f.dashboard.destroy());
 const corner=s.f.container.querySelector('.rd-corner-button');
 s.f.click('workspace',{tab:'assignments'});s.f.tick(400);
 const bar=s.f.container.querySelector('.rd-toolbar'),now=s.f.container.querySelectorAll('.rd-corner-button');
 assert.equal(now.length,1,'one button, never two');assert.equal(now[0],corner,'the same node: a pointer on it is not thrown off');
 assert.equal(after(bar),corner);
});
test('a host that offers no way to Canvas\'s own dashboard gets no corner button',t=>{
 const s=mount({native:false});t.after(()=>s.f.dashboard.destroy());
 assert.equal(s.f.container.querySelector('.rd-corner-button'),null);assert.equal(s.f.container.querySelector('[data-rd-action="native"]'),null);
});
test('the corner button is the twin of the button on Canvas\'s own pages: the same place, shape and type',()=>{
 const css=read('extension/refresh.css'),content=read('extension/content.js');
 const rule=css.match(/^\.rd > \.rd-corner-button \{([^}]*)\}/m)?.[1]||'';
 // (16px in from the corner of the part of the window the page has: the window's own corner without Split, where the
 //  desk's insets read 0, the side's corner with it)
 for(const part of ['position: fixed','right: calc(16px + var(--desk-r, 0px))','bottom: calc(16px + var(--desk-b, 0px))','border-radius: 14px','padding: 8px 16px 8px 11px','font: 600 13.5px Literata, Georgia, serif'])assert.ok(rule.includes(part),part);
 assert.ok(content.includes("dock.style.cssText='position:fixed;bottom:16px;right:16px;z-index:1000'"),'the button on Canvas\'s pages: right 16, bottom 16');
 const twin=content.match(/\.reserve-dock-button\{(position:[^}]*)\}/)?.[1]||'';
 for(const part of ['font:600 13.5px Literata,Georgia,serif','border-radius:14px','padding:8px 16px 8px 11px'])assert.ok(twin.includes(part),part);
 assert.match(css,/^\.rd > \.rd-corner-button::after \{[^}]*-webkit-mask-box-image:/m,'the pen frame');
 // An open Tools or settings list covers that corner (the studio does not: there the page stands whole on the canvas).
 assert.ok(css.includes('.rd[data-toolbox=open] > .rd-corner-button, .rd[data-settings=open]:not([data-studio]) > .rd-corner-button { visibility: hidden; }'));
 assert.ok(css.includes('@media print { .rd > .rd-corner-button { display: none; } }'));
 assert.doesNotMatch(css,/rd-native-switch|rd-native-word/,'nothing of the old bar switch is left');
 assert.doesNotMatch(read('extension/dashboard-view.js'),/rd-native-switch|rd-native-word/);
});
