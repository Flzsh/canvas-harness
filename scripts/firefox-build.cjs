'use strict';
// The Firefox package, made from the same source as Chrome's (scripts/build.cjs calls entries()). What differs, all of it here:
//   - manifest.json: the background is an event page that lists background.js's own imports in their order; no offscreen
//     documents, no minimum Chrome version; Firefox's own settings (the add-on's id, the least version, what data it sends);
//   - the pen frames, drawn another way (scripts/firefox-frames.cjs);
//   - AI help is not offered (features.js AI_OFFERED);
//   - a slider's parts by Firefox's names, and a selector Firefox does not know taken out of its list (parts());
//   - weight 500 of the page's own font is 501 (medium());
//   - a few rules more at the end of two stylesheets (scripts/firefox/*.css);
//   - one file more, event-page.js (scripts/firefox/), the first of the background.
// Nothing here changes the source or the Chrome package. What it does not know stops the build.
const fs = require('node:fs'), path = require('node:path');
const frames = require('./firefox-frames.cjs');
const ROOT = path.resolve(__dirname, '..');

// TEST value unless the build is given the real one: the add-on's id is fixed for good by its first upload,
// so it is chosen before that. CANVAS_HARNESS_FIREFOX_ID=<id> in the environment of the build sets it; nothing else changes.
const GECKO_ID = process.env.CANVAS_HARNESS_FIREFOX_ID || 'canvas-harness-test@localhost';
// The first Firefox whose CSS lays the page out as designed: the top bar asks with style container queries (Mozilla's data: 151,
// May 2026); data_collection_permissions needs 140; this release asks for 153, as Split's panes reach their frames by
// document id (sender.documentId, documentIds). Run on 161 and 162 only.
const MIN_VERSION = '153.0';
// What the add-on sends anywhere outside itself and the browser. "none": the student's own Canvas is the site it runs on, and
// the Market's files are fetched without cookies, referrer or anything of the student. AI help, which would send Canvas
// content to an AI site, is not offered in this package.
const DATA_COLLECTION = { required: ['none'] };
const EVENT_PAGE = 'event-page.js';
const AI_LINE = 'const AI_OFFERED=true,';
const EXTRA = Object.fromEntries(['refresh.css', 'settings-dock.css'].map(name => [name, fs.readFileSync(path.join(__dirname, 'firefox', name), 'utf8')]));

// background.js's own lists: everything it imports before its own code, and what it imports later, as written there.
function backgroundScripts(background) {
  // (its comment lines go first: one stands inside the first list, with brackets of its own)
  const calls = [...background.replace(/^\s*\/\/[^\n]*/gm, '').matchAll(/\bimportScripts\(([^)]*)\)/g)].map(m => m[1]);
  if (calls.length !== 2) throw Error('background.js has ' + calls.length + ' import lists; the Firefox build knows two.');
  const lists = calls.map(list => {
    const names = [...list.matchAll(/'([^']+)'/g)].map(m => m[1]);
    if (list.replace(/'[^']+'/g, '').replace(/[\s,]/g, '') || !names.every(name => /^[\w-]+\.js$/.test(name))) throw Error('An import list of background.js is not a list of file names.');
    return names;
  });
  return [...lists[0], 'background.js', ...lists[1]];
}
function manifest(source, { background, providers, version }) {
  const m = JSON.parse(source), out = {};
  const ai = new Set([...providers.list.flatMap(p => p.origins), ...providers.api]);
  for (const [key, value] of Object.entries(m)) {
    if (key === 'minimum_chrome_version' || key === 'version_name') continue;
    if (key === 'permissions') {
      if (!value.includes('offscreen')) throw Error('The manifest’s permissions changed.');
      out.permissions = value.filter(p => p !== 'offscreen');
    } else if (key === 'optional_host_permissions') {
      // (AI help is not offered: its sites are not asked for)
      out.optional_host_permissions = value.filter(origin => !ai.has(origin));
      if (value.length - out.optional_host_permissions.length !== ai.size) throw Error('The manifest’s AI sites changed.');
    } else if (key === 'background') {
      out.background = { scripts: [EVENT_PAGE, ...backgroundScripts(background)] };
    } else if (key === 'web_accessible_resources') {
      // (Firefox's addresses are random on every computer already)
      out.web_accessible_resources = value.map(({ use_dynamic_url, ...entry }) => entry);
    } else out[key] = value;
  }
  if (out.version !== version) throw Error('The manifest’s version is not ' + version + '.');
  out.browser_specific_settings = { gecko: { id: GECKO_ID, strict_min_version: MIN_VERSION, data_collection_permissions: DATA_COLLECTION } };
  return JSON.stringify(out, null, 2) + '\n';
}
// AI help's own API hosts, as scripts/check.cjs names them
const API_HOSTS = ['https://api.anthropic.com/*', 'https://api.openai.com/*', 'https://generativelanguage.googleapis.com/*'];

// A slider's line and knob have names of each browser's own, and a rule with a name a browser does not know is dropped whole:
// each Chrome rule gets its Firefox twin after it (unless the file has one). The knob's own box is Chrome's, and it needs no
// margin: Firefox stands it on the line's middle. ":host-context()" is Chrome's alone, and takes the rest of its list along.
const PARTS = { '::-webkit-slider-runnable-track': '::-moz-range-track', '::-webkit-slider-thumb': '::-moz-range-thumb' };
function parts(name, css) {
  if (!/::-webkit-slider|:host-context/.test(css)) return css;
  const all = frames.declarations(css), edits = [], plain = text => text.replace(/\s+/g, ' ').trim();
  const known = new Set([...new Set(all.map(d => d.rule))].flatMap(rule => frames.split(rule.prelude, ',').map(plain)));
  for (const rule of new Set(all.map(d => d.rule))) {
    const list = frames.split(rule.prelude, ',').map(plain);
    if (list.some(s => s.includes(':host-context('))) {
      const left = list.filter(s => !s.includes(':host-context(')), at = css.slice(0, rule.open).lastIndexOf(list[0]);
      if (!left.length || at < 0 || css.slice(at, rule.open).includes('}')) throw Error(name + ': a rule of :host-context() alone: ' + rule.prelude.slice(0, 120));
      edits.push({ from: at, to: rule.open, value: left.join(',') });
    }
    if (!list.some(s => s.includes('::-webkit-slider'))) continue;
    const part = Object.keys(PARTS).find(key => list.every(s => s.endsWith(key)));
    if (!part) throw Error(name + ': an unknown part of a slider: ' + rule.prelude.slice(0, 120));
    const twins = list.map(s => s.replace(part, PARTS[part]));
    if (twins.every(s => known.has(s))) continue;
    const own = all.filter(d => d.rule === rule && !/^(?:-webkit-appearance|appearance|margin-top)$/.test(d.name)).map(d => css.slice(d.from, d.to));
    if (part.endsWith('thumb')) own.unshift('box-sizing:border-box');
    edits.push({ from: rule.close + 1, to: rule.close + 1, value: '\n' + twins.join(',') + '{' + own.join(';') + '}' });
  }
  let out = css;
  for (const e of edits.sort((a, b) => b.from - a.from)) out = out.slice(0, e.from) + e.value + out.slice(e.to);
  return out;
}

// Weight 500 of the page's own font. Windows' Segoe UI has 400 and 600: Edge draws its semibold, Firefox (by CSS's rule) its
// regular, and every row of the Planner and of the lists was thinner. 501 is drawn with the semibold too, and is 500 to the
// eye where a font has every weight. The headings' and reading fonts (Literata has every weight; a theme's own may have only
// 400 and 700) keep 500.
const UI_FONT = /var\(--(?:rd-ui-font|ui|chn-font|rd-font)\b|"Segoe UI|^\S+ \S+ system-ui/, OTHER_FONT = /display|heading|read|Literata|Georgia|Cambria|mono/i;
function medium(css) {
  if (!/\b500\b/.test(css)) return css;
  const all = frames.declarations(css), edits = [];
  for (const d of all) {
    if (d.name === 'font' ? /^500\s/.test(d.value) && UI_FONT.test(d.value) :
      d.name === 'font-weight' && /^500(?:\s|!|$)/.test(d.value) && !d.rule.prelude.startsWith('@') && !all.some(x => x.rule === d.rule && x.name === 'font-family' && OTHER_FONT.test(x.value))) edits.push(d.valueStart);
  }
  let out = css;
  for (const at of edits.sort((a, b) => b - a)) out = out.slice(0, at) + '501' + out.slice(at + 3);
  return out;
}

// One file of the package: its Firefox form (the same bytes when nothing differs).
function convert(name, body, context = {}) {
  if (name === 'manifest.json') {
    const background = context.background ?? fs.readFileSync(path.join(ROOT, 'extension', 'background.js'), 'utf8');
    const version = context.version ?? JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')).version;
    const list = context.providers ?? require('../extension/ai-providers.js').list;
    return Buffer.from(manifest(body.toString('utf8'), { background, version, providers: { list, api: API_HOSTS } }));
  }
  if (name.startsWith('vendor/') || !/\.(?:css|js|mjs|html)$/.test(name)) return body;
  const text = body.toString('utf8');
  let out = text;
  if (name.endsWith('.css')) out = medium(parts(name, frames.css(name, text))) + (EXTRA[name] || '');
  else if (/\.m?js$/.test(name)) out = frames.js(name, text);
  else if (/mask-box-image|mask-border/.test(text)) throw Error(name + ': a pen frame in a page is not known to the Firefox build.');
  if (name === 'features.js') {
    if (out.split(AI_LINE).length !== 2) throw Error('features.js has no one AI_OFFERED line.');
    out = out.replace(AI_LINE, AI_LINE.replace('true', 'false'));
  }
  return out === text ? body : Buffer.from(out);
}
// The whole package: [name, bytes] pairs of the Chrome package -> the Firefox package's.
function entries(chrome) {
  const files = new Map(chrome), background = files.get('background.js').toString('utf8'), version = JSON.parse(files.get('manifest.json')).version;
  const out = chrome.map(([name, body]) => [name, convert(name, body, { background, version })]);
  if (files.has(EVENT_PAGE)) throw Error(EVENT_PAGE + ' is already in the package.');
  out.push([EVENT_PAGE, fs.readFileSync(path.join(__dirname, 'firefox', EVENT_PAGE))]);
  const names = new Set(out.map(([name]) => name)), made = JSON.parse(out.find(([name]) => name === 'manifest.json')[1]);
  for (const file of made.background.scripts) if (!names.has(file)) throw Error('A background file is not in the package: ' + file);
  // The frames again, over the finished package: one that slipped through would be a solid block on the student's page.
  for (const [name, body] of out) if (/\.(?:css|m?js|html)$/.test(name) && !name.startsWith('vendor/')) {
    const code = body.toString('utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
    if (/mask-?box-?image|mask-border/i.test(code)) throw Error(name + ': a pen frame was left as Chrome draws it.');
  }
  return out;
}
module.exports = { entries, convert, manifest, backgroundScripts, GECKO_ID, MIN_VERSION, DATA_COLLECTION, EVENT_PAGE, AI_LINE, API_HOSTS, EXTRA, parts, medium };
