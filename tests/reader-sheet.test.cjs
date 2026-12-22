'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const css=fs.readFileSync(path.join(__dirname,'../extension/refresh.css'),'utf8');
test('the reader sheet of a narrow page keeps a ground of its own under framed panels and scenes',()=>{
  const at=css.indexOf('and the reader as a bottom sheet.'),end=css.indexOf('/* The AI document is an extension origin',at),part=css.slice(at,end);
  assert.ok(at>0&&end>at);
  const rule=/\.rd\.rd\.rd\.rd\[data-workspace=work\]:not\(\[data-course-navigation=dock\], \[data-course-navigation=topbar\]\) \.rd-main\.rd-desk > \.rd-information > \.rd-reader \{ background: var\(--rd-surface\) !important;/;
  assert.match(part,rule,'the sheet lies over the page: without a ground the page shows through its words');
  assert.match(part,/\[data-theme=dark\]:not\(\[data-theme-kit\]\).*\.rd-reader \{ background: var\(--rd-surface-3\) !important;/);
  assert.match(part,/\[data-reader-open=true\][^{]*\.rd-information \{ z-index: 1080;/,'a later panel must not lie over the open sheet');
});
