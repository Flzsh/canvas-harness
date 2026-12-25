// Adapted from Gary Wu's pull request #47 to Canvas Harness.
'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=file=>fs.readFileSync(path.join(__dirname,'..','extension',file),'utf8');

// Static isolation checks, not a substitute for browser rendering or the route/DOM tests.
// These sheets are linked inside extension shadow roots, never into Canvas's document.
const shadowSheets=['app.css','dashboard.css','workspace.css','refresh.css','subject-art.css','customize.css','media-frame.css','frame-editor.css','settings-dock.css','gpa.css','selection.css','responsive-layout.css','widgets.css','pet.css','scene-themes.css','course-links.css','addons-panel.css','agent.css','study-band.css','focus-room.css','review-deck.css','grade-impact.css','feedback.css','themes/starry/theme.css','themes/sea/theme.css','themes/stars/theme.css','themes/blueprint/theme.css','themes/maple/theme.css','themes/thanksgiving/theme.css','themes/christmas/theme.css','themes/train/theme.css','themes/winter/theme.css','themes/newyear/theme.css'];
// (desk.css: Multitask's room on the tab page, a document stylesheet linked by desk-shell.js like modules-page.css)
const globalSheets=['startup.css','first-run.css','startup-art.css','native-page.css','dark-pages.css','canvas-nav.css','course-nav.css','modules-page.css','desk.css'];
const grouping=/^@(media|supports|container|layer|scope|starting-style)\b/i;

// Read punctuation outside strings, comments, functions and attribute selectors. Splitting
// on commas/braces alone would miss list escapes and selectors nested in print/media rules.
function punctuation(css,marks){
 const out=[];let quote='',depth=0;
 for(let i=0;i<css.length;i++){
  const c=css[i];
  if(quote){if(c==='\\')i++;else if(c===quote)quote='';continue;}
  if(c==='/'&&css[i+1]==='*'){const end=css.indexOf('*/',i+2);assert.ok(end>=0,'Unclosed CSS comment');i=end+1;continue;}
  if(c==='"'||c==="'"){quote=c;continue;}
  if(c==='\\'){i++;continue;}
  if(c==='('||c==='[')depth++;
  else if(c===')'||c===']')depth--;
  else if(!depth&&marks.includes(c))out.push({char:c,index:i});
 }
 assert.equal(quote,'','Unclosed CSS string');assert.equal(depth,0,'Unbalanced CSS function/attribute');
 return out;
}
function selectors(prelude){
 const out=[];let start=0;
 for(const {index}of punctuation(prelude,',')){out.push(prelude.slice(start,index).trim());start=index+1;}
 out.push(prelude.slice(start).trim());return out;
}
function stylesheet(css,parents=[],out={rules:[],atRules:[]}){
 const tokens=punctuation(css,'{};');let start=0;
 for(let i=0;i<tokens.length;i++){
  const token=tokens[i],prelude=css.slice(start,token.index).replace(/\/\*[\s\S]*?\*\//g,'').trim();
  assert.notEqual(token.char,'}','Unexpected CSS closing brace');
  if(token.char===';'){
   assert.ok(prelude.startsWith('@'),'Unexpected CSS statement: '+prelude);
   out.atRules.push({prelude,parents});start=token.index+1;continue;
  }
  let depth=1,end=i;
  while(depth&&++end<tokens.length){if(tokens[end].char==='{')depth++;else if(tokens[end].char==='}')depth--;}
  assert.equal(depth,0,'Unclosed CSS rule: '+prelude);
  const body=css.slice(token.index+1,tokens[end].index);
  if(prelude.startsWith('@')){
   out.atRules.push({prelude,parents});
   if(grouping.test(prelude))stylesheet(body,[...parents,prelude],out);
  }else for(const selector of selectors(prelude))out.rules.push({selector,parents,body});
  start=tokens[end].index+1;i=end;
 }
 assert.equal(css.slice(start).replace(/\/\*[\s\S]*?\*\//g,'').trim(),'','Unparsed CSS');
 return out;
}
const nativeGate=/^html(?:\.reserve-native-enabled|:where\(\.reserve-native-enabled\))(?=[\s.#[:>+~]|$)/;
function assertNativeGate(css){
 const parsed=stylesheet(css);
 assert.ok(parsed.rules.length,'Native appearance must have rules to check');
 for(const {selector,parents}of parsed.rules)assert.match(selector,nativeGate,`Native CSS escapes its root opt-in (${parents.join(' > ')||'screen'}): ${selector}`);
 for(const {prelude}of parsed.atRules)assert.match(prelude,grouping,'Native CSS cannot contain an ungated global at-rule: '+prelude);
 return parsed;
}

test('native appearance requires the root opt-in on every selector, including accent and media/print rules',()=>{
 const {rules}=assertNativeGate(read('native-page.css'));
 assert.ok(rules.some(r=>r.selector.includes('[data-reserve-native-accent=clay]')&&!r.selector.includes('[data-reserve-native-theme')),'Accent-only rules must be checked');
 for(const media of ['print','prefers-reduced-motion','hover:hover'])assert.ok(rules.some(r=>r.parents.some(p=>p.includes(media))),media+' rules must be checked');
});

test('the native CSS audit catches list escapes, stale appearance attributes, negated gates and nested print rules',()=>{
 const gated='html:where(.reserve-native-enabled)[data-reserve-native-theme]';
 const safe=`/* html body { color:red } */ ${gated} :is(a,button),${gated} [data-title="a,b"]{content:"};,{"}@media print{@supports (color:color-mix(in srgb,red,blue)){${gated} body{color:black}}}`;
 const parsed=assertNativeGate(safe);assert.equal(parsed.rules.length,3);
 assert.deepEqual(parsed.rules[2].parents,['@media print','@supports (color:color-mix(in srgb,red,blue))']);
 for(const css of [
  `${gated} a,body{color:red}`,
  'html[data-reserve-native-theme=dark] body{color:red}',
  'html[data-reserve-native-accent=clay]{--rp-accent:red}',
  'html:not(.reserve-native-enabled) body{color:red}',
  'html:is(.reserve-native-enabled,html) body{color:red}',
  `@media print{${gated} a{color:green}body{color:red}}`,
  `${gated} body{color:green}@import url("other.css");`,
  `${gated} body{color:green}@page{margin:0}`
 ])assert.throws(()=>assertNativeGate(css),assert.AssertionError,css);
});

test('other document-level sheets require startup state or the explicitly retained global navigation',()=>{
 const scopes={
  'startup.css':/^(?:#reserve-startup-shell(?=[\s.#[:>+~]|$)|html\.reserve-startup-active\s+(?:#reserve-startup-shell|#content|#right-side(?:-wrapper)?)(?=[\s.#[:>+~]|$)|html\.reserve-inline-active\.reserve-fit(?:\s+body)?$)/,
  'startup-art.css':/^(?:html\.reserve-startup-dark\s+)?#reserve-startup-shell(?=[\s.#[:>+~]|$)/,
  // 4.3.0: the first run (first-run.js) is inert until <html> carries ch-first-run (or ch-first-run-on, set with it),
  // or ch-studio, which studio-desk.js alone sets, and only while "Make it yours" stands in the studio
  'first-run.css':/^html\.(?:ch-first-run(?:-on)?(?::not\(\.ch-first-run-(?:on|shown)\))?|ch-studio)(?=[\s.#[:>+~]|$)/,
  'canvas-nav.css':/^html\.chn-nav(?=[\s.#[:>+~]|$)/,
  'course-nav.css':/^html\.reserve-course-nav(?:\[[^\]]+\])?\s+#section-tabs(?=[\s.#[:>+~]|$)/,
  // 3.1: Canvas's Modules page, only its module list, the row above it and the holder of both
  'modules-page.css':/^html\.reserve-modules(?:\[[^\]]+\])?\s+(?:#content\s+)?(?:#context_modules|:is\(\.header-bar,\.header-bar-right\)|\.header-bar:has\(>\.ch-modprog-progress\)|\.header-bar>\.ch-modprog-progress|:is\(\.header-bar:has\(>\.ch-modprog-progress\),\.ch-modprog-progress\)|\.item-group-container)(?=[\s.#[:>+~]|$)/
 };
 for(const [file,scope]of Object.entries(scopes)){
  const parsed=stylesheet(read(file));assert.ok(parsed.rules.length,file+' must have rules to check');
  for(const {selector,body}of parsed.rules){
   assert.match(selector,scope,file+' can affect vanilla Canvas without its opt-in: '+selector);
   if(file==='canvas-nav.css'){
    const target=selector.match(/\s+(#header|#wrapper|body|\.chn-edge)(?=[\s.#[:>+~]|$)/)?.[1];
    assert.ok(target,'Retained navigation CSS must stay on global chrome: '+selector);
    if(target==='#wrapper'||target==='body'){
     // The drawer/top menu may reserve space, but must not recolor or restyle coursework.
     // Beside the CH dashboard only (html[data-chn-dash], set by canvas-nav.js applyPalette when the workspace covers the
     // page), the page behind the pushed #wrapper may take the workspace's paper: never on a vanilla Canvas page.
     const allowed=target==='body'?(/^html\.chn-nav\[data-chn-dash\] body$/.test(selector)?['overflow-x','background']:['overflow-x']):['margin-left','margin-top','transition','animation'];
     for(const declaration of body.split(';').filter(s=>s.trim()))assert.ok(allowed.includes(declaration.split(':')[0].trim()),'Navigation changes page appearance: '+selector+' { '+declaration+' }');
    }
   }
  }
  for(const {prelude}of parsed.atRules)assert.ok(grouping.test(prelude)||/^@keyframes (?:reserve-startup-|rsa-|chn-|rd-frame-|ch-first-run-)[\w-]+$/.test(prelude),file+' has an unscoped global at-rule: '+prelude);
 }
});

test('broad workspace resets and standalone extension-page CSS are never manifest-injected into Canvas',()=>{
 const manifest=JSON.parse(read('manifest.json'));
 const injected=manifest.content_scripts.flatMap(entry=>entry.css||[]);
 for(const file of injected)assert.ok(globalSheets.includes(file),'Document-level CSS needs an isolation audit: '+file);
 for(const file of shadowSheets)assert.ok(!injected.includes(file),file+' has shadow-only rules and must not enter the Canvas document');
 // New dynamically available sheets need an explicit global-gate or shadow-root classification.
 const available=new Set(manifest.web_accessible_resources.flatMap(entry=>entry.resources).filter(file=>file.endsWith('.css')));
 // Canvas loads only the click-only host stylesheet; reader styles stay inside the extension iframe.
 const pdfSheets=['pdf-host.css'];
 const fixed=manifest.web_accessible_resources.find(entry=>entry.matches?.includes('https://*.instructure.com/*'));
 const dynamic=manifest.web_accessible_resources.find(entry=>entry.matches?.includes('https://*/*'));
 for(const file of ['pdf-reader.css','pdf-art.css'])assert.ok(!injected.includes(file)&&!available.has(file),'Iframe-only CSS must stay private: '+file);
 for(const file of available){
  if(pdfSheets.includes(file)){
   assert.ok(!injected.includes(file),'PDF styles may not load into Canvas at rest: '+file);
   assert.ok(fixed?.resources.includes(file),'PDF styles need fixed Canvas origin exposure: '+file);
   assert.ok(dynamic?.resources.includes(file)&&dynamic.use_dynamic_url,'Local PDFs on granted custom Canvas sites use randomized host styles: '+file);
  }else if(file==='course-nav-art.css'){
   // The generated kit is unchanged and loaded only with the guarded
   // course-menu restyle. Its selectors must stay on decorated menu links.
   assert.ok(!injected.includes(file),'Course art must load only after the menu gate');
   const parsed=stylesheet(read(file));
   for(const {selector}of parsed.rules)assert.match(selector,/^\.cn-i(?=[\s.#[:>+~]|$)/);
   for(const {prelude}of parsed.atRules)assert.ok(grouping.test(prelude)||/^@keyframes cn-[\w-]+$/.test(prelude));
  }else assert.ok(globalSheets.includes(file)||shadowSheets.includes(file),'Unclassified page stylesheet: '+file);
 }
 for(const file of ['popup.css','welcome.css','ai-panel.css','ai-permission.css']){
  assert.ok(!injected.includes(file)&&!available.has(file),'Standalone page CSS must not be injected into Canvas: '+file);
 }
});

test('course-menu art stays light like the Canvas page, uses Canvas fonts and bounded motion',()=>{
 const css=read('course-nav.css'),kit=read('course-nav-art.css'),parsed=stylesheet(css);
 assert.ok(!parsed.rules.some(rule=>rule.selector.includes('data-cn-theme')),'no dark palette on a light Canvas page');
 assert.doesNotMatch(css,/prefers-color-scheme|\bfont(?:-family)?\s*:/,'Canvas continues to choose the label font');
 assert.doesNotMatch(css+kit,/\binfinite\b/,'no continuously running action');
 const reduced=parsed.rules.filter(rule=>rule.parents.some(parent=>parent.includes('prefers-reduced-motion')));
 assert.ok(reduced.some(rule=>/animation\s*:\s*none\s*!important/.test(rule.body)),'reduced motion disables generated actions');
 const size=parsed.rules.find(rule=>rule.selector==='html.reserve-course-nav #section-tabs .cn-icon');
 assert.match(size.body,/width\s*:\s*20px\b/);assert.match(size.body,/height\s*:\s*20px\b/);
 const row=parsed.rules.find(rule=>rule.selector==='html.reserve-course-nav #section-tabs li a');
 assert.ok(row,'Canvas links receive their row layout before JS adds cn-i');
 assert.match(row.body,/font-size\s*:\s*14px\b/);
 assert.doesNotMatch(row.body,/\b(?:width|display|order)\s*:/,'Canvas keeps link widths, order and hidden-item display');
 const visibleRow=parsed.rules.find(rule=>rule.selector==='html.reserve-course-nav #section-tabs li a:not([hidden],.hidden)');
 assert.ok(visibleRow,'only visible Canvas links receive the drawn flex layout');
 assert.match(visibleRow.body,/display\s*:\s*flex\b/);assert.match(visibleRow.body,/align-items\s*:\s*center\b/);assert.match(visibleRow.body,/gap\s*:\s*8px\b/);
});
