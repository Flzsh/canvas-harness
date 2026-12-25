'use strict';
// The pen frames in Firefox. Chrome draws them with -webkit-mask-box-image: one picture cut in nine, its corners kept and its
// sides stretched round the box. Firefox has neither that nor mask-border, and without it every frame is a solid block. nine()
// makes one SVG that does the cutting itself (inside an SVG used as a picture, 100vw and 100vh are the box it fills), so an
// ordinary mask draws the same frame, coloured by the element's own background as before.
// css(name, text) and js(name, text) turn a packaged file's frames into that, in place (the cascade, the specificity and
// !important stay as they are); scripts/firefox-build.cjs runs them for the Firefox package only. The source and the Chrome
// package keep -webkit-mask-box-image. Anything they do not know stops the build.

const PROPERTY = '-webkit-mask-box-image', PLACED = ' 0 0/100% 100% no-repeat border-box', HELD = '--ff-frame';

// ---- the nine pieces ----
const svgParts = svg => {
  const m = /<svg\b([^>]*)>([\s\S]*)<\/svg>\s*$/.exec(svg);
  if (!m) throw Error('A frame is not an SVG picture.');
  const at = name => (new RegExp('\\b' + name + "=['\"]([^'\"]*)['\"]").exec(m[1]) || [])[1];
  const vb = (at('viewBox') || `0 0 ${at('width')} ${at('height')}`).split(/[\s,]+/).map(Number);
  return { body: m[2], w: Number(at('width')) || vb[2], h: Number(at('height')) || vb[3], vb };
};
const enc = text => text.replace(/[%#<>"]/g, c => '%' + c.charCodeAt(0).toString(16).toUpperCase());
const r4 = n => String(Math.round(n * 1e4) / 1e4);
function nine(svg, { slice, width = null }) {
  const { body, w, h, vb } = svgParts(svg), [t, r, b, l] = slice, [wt, wr, wb, wl] = width || slice;
  if (vb[2] !== w || vb[3] !== h) throw Error('A frame’s viewBox and size differ.');
  // a side's size: its width, scaled down together with the others when the box is too small for both (CSS's own rule)
  const len = v => `min(${r4(v)}px,${r4(100 * v / (wl + wr))}vw,${r4(100 * v / (wt + wb))}vh)`;
  const T = len(wt), R = len(wr), B = len(wb), L = len(wl), X = vb[0], Y = vb[1];
  // the stretched pieces reach half a pixel under their neighbours, where the line is already in the same place: without it
  // a joint that falls between two screen pixels (150 %) shows as a one-pixel break.
  // A tag is two halves of its height that meet with nothing between them, and it stands a degree askew: a joint along it
  // showed as a light line right across. Halves drawn to one scale are one piece, and a tag's other joints reach a whole pixel.
  const whole = (a, c, size, wa, wc) => Math.abs(size - a - c) < 1e-6 && Math.abs(a * wc - c * wa) < 1e-6;
  const tag = whole(t, b, h, wt, wb), strip = whole(l, r, w, wl, wr), o = tag || strip ? 1 : .5, under = v => `calc(${v} - ${o}px)`;
  const cols = strip ? [[X, w, '0px', '100vw']] :
    [[X, l, '0px', L], [X + l, w - l - r, under(L), `calc(100vw - ${L} - ${R} + ${2 * o}px)`], [X + w - r, r, `calc(100vw - ${R})`, R]];
  const rows = tag ? [[Y, h, '0px', '100vh']] :
    [[Y, t, '0px', T], [Y + t, h - t - b, under(T), `calc(100vh - ${T} - ${B} + ${2 * o}px)`], [Y + h - b, b, `calc(100vh - ${B})`, B]];
  let out = '';
  rows.forEach(([vy, vh, y, ch]) => cols.forEach(([vx, vw, x, cw]) => {
    // (the middle is drawn too: -webkit-mask-box-image keeps it with the word fill and without)
    if (!(vw > 0 && vh > 0)) return;
    const piece = `<svg xmlns='http://www.w3.org/2000/svg' width='${r4(vw)}' height='${r4(vh)}' viewBox='${r4(vx)} ${r4(vy)} ${r4(vw)} ${r4(vh)}' preserveAspectRatio='none'>${body}</svg>`;
    out += `<image preserveAspectRatio='none' style='x:${x};y:${y};width:${cw};height:${ch}' href="data:image/svg+xml,${enc(piece)}"/>`;
  }));
  return `<svg xmlns='http://www.w3.org/2000/svg'>${out}</svg>`;
}
// (the apostrophe too: the address goes into single-quoted strings of JavaScript as it is)
const dataUrl = (svg, quote = '"') => `url(${quote}data:image/svg+xml,${enc(svg).replace(/'/g, '%27')}${quote})`;
const URL_VALUE = /^url\(\s*(\\?["']?)data:image\/svg\+xml(?:;charset=[\w-]+|;utf8)?,([\s\S]*?)\1\s*\)$/i;
function picture(url) {
  const m = URL_VALUE.exec(url.trim());
  if (!m) throw Error('A frame’s picture is not a data: SVG: ' + url.slice(0, 80));
  return { svg: decodeURIComponent(m[2]), quote: m[1] || '"' };
}

// ---- reading CSS ----
// Every declaration with the place of its text, and the rule it stands in (its selector or at-rule and its ancestors).
function declarations(css) {
  const out = [], stack = [];
  let at = 0, start = 0;
  const skipString = i => { const q = css[i++]; while (i < css.length && css[i] !== q) i += css[i] === '\\' ? 2 : 1; return i + 1; };
  const take = end => {
    const text = css.slice(start, end), clean = text.replace(/\/\*[\s\S]*?\*\//g, m => ' '.repeat(m.length)), colon = clean.indexOf(':');
    const rule = stack.at(-1);
    if (rule && colon > 0) {
      const lead = /^\s*/.exec(clean)[0].length, name = clean.slice(lead, colon).trim(), rawEnd = end - (/\s*$/.exec(text)[0].length);
      if (/^[-\w]+$/.test(name)) {
        const valueStart = start + colon + 1 + /^\s*/.exec(css.slice(start + colon + 1, rawEnd))[0].length;
        out.push({ name: name.startsWith('--') ? name : name.toLowerCase(), value: css.slice(valueStart, rawEnd), from: start + lead, valueStart, to: rawEnd, end, rule });
      }
    }
  };
  while (at < css.length) {
    const c = css[at];
    if (c === '/' && css[at + 1] === '*') { const end = css.indexOf('*/', at + 2); at = end < 0 ? css.length : end + 2; }
    else if (c === '"' || c === "'") at = skipString(at);
    else if (c === '(') {
      let depth = 1;
      at++;
      while (at < css.length && depth) {
        if (css[at] === '"' || css[at] === "'") { at = skipString(at); continue; }
        if (css[at] === '\\') { at += 2; continue; }
        if (css[at] === '(') depth++; else if (css[at] === ')') depth--;
        at++;
      }
    }
    else if (c === '{') { stack.push({ prelude: css.slice(start, at).replace(/\/\*[\s\S]*?\*\//g, '').trim(), open: at, close: -1, parent: stack.at(-1) || null }); at++; start = at; }
    else if (c === ';') { take(at); at++; start = at; }
    else if (c === '}') { take(at); const rule = stack.pop(); if (rule) rule.close = at; at++; start = at; }
    else at++;
  }
  return out;
}
// the pieces of a selector list, and the words of a value, at the top level only
function split(text, by) {
  const out = [];
  let depth = 0, from = 0, quote = '';
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quote) { if (c === '\\') i++; else if (c === quote) quote = ''; continue; }
    if (c === '"' || c === "'") quote = c;
    else if (c === '(' || c === '[') depth++;
    else if (c === ')' || c === ']') depth--;
    else if (!depth && (by === ' ' ? /\s/.test(c) : c === by)) { if (text.slice(from, i).trim()) out.push(text.slice(from, i).trim()); from = i + 1; }
  }
  if (text.slice(from).trim()) out.push(text.slice(from).trim());
  return out;
}
const four = list => list.length === 1 ? [list[0], list[0], list[0], list[0]] : list.length === 2 ? [list[0], list[1], list[0], list[1]] : list.length === 3 ? [list[0], list[1], list[2], list[1]] : list;
const important = value => ({ text: value.replace(/\s*!\s*important\s*$/i, ''), flag: /!\s*important\s*$/i.test(value) ? '!important' : '' });
// "<picture> 30 30 30 30 [fill] [stretch]" -> its parts; anything else stops the build
function shorthand(value) {
  const { text, flag } = important(value);
  if (text.trim() === 'none') return { none: true, flag };
  const [source, ...rest] = split(text, ' '), numbers = rest.filter(word => /^\d+(?:\.\d+)?$/.test(word)).map(Number), words = rest.filter(word => !/^\d+(?:\.\d+)?$/.test(word));
  if (!numbers.length || numbers.length > 4 || words.some(word => word !== 'stretch' && word !== 'fill')) throw Error('An unknown frame: ' + text.slice(0, 40) + ' … ' + rest.join(' '));
  return { source, slice: four(numbers), flag };
}
function widths(value) {
  const { text } = important(value), list = split(text, ' ');
  if (!list.length || list.length > 4 || list.some(v => !/^\d+(?:\.\d+)?px$/.test(v))) throw Error('An unknown frame width: ' + value);
  return four(list.map(v => parseFloat(v)));
}
const squash = text => text.replace(/\s+/g, ' ').trim();
const widthKey = width => width ? width.every(v => v === width[0]) ? r4(width[0]) : width.map(r4).join('-') : 'cut';

// Rules that change only a frame's width or picture: the drawing they mean is in another rule of the same file. `rule` is the
// end of the changed rule's selector, `base` the selector (as written in its list) of the rule that draws the frame. Each one
// hands its drawing over in a property of the frame's own pseudo-element (--ff-frame), which the base rule reads: only the
// picture changes, as in Chrome, and a later "none" stays none.
const CHIP = '.rd:not([data-theme-kit]):not([data-rd-data-theme]) .rd-bit-chip';
const MODULES = 'html.reserve-modules #context_modules .context_module::after';
const OVERRIDES = [
  { file: 'refresh.css', rule: '.rd-glance-chip.rd-bit-chip', base: CHIP, times: 3 },
  { file: 'refresh.css', rule: '.ch-handin-chip.rd-bit-chip', base: CHIP, times: 1 },
  { file: 'modules-page.css', rule: 'html.reserve-modules #context_modules :is(.ch-modprog-all,.ig-details .due_date_display)', base: MODULES, whole: true, times: 1 },
  { file: 'modules-page.css', rule: 'html.reserve-modules #context_modules .context_module', base: MODULES, whole: true, times: 1 }
];

// ---- one stylesheet ----
function css(name, text) {
  const file = name.split('/').at(-1);
  if (!text.includes('mask-box-image') && !text.includes('mask-border')) return text;
  const all = declarations(text), edits = [], of = rule => all.filter(d => d.rule === rule);
  const replace = (from, to, value) => edits.push({ from, to, value });
  // (a declaration taken out takes its semicolon along)
  const drop = d => replace(d.from, text[d.end] === ';' ? d.end + 1 : d.end, '');
  const named = new Map();   // variable -> the pictures wanted of it, by width
  const picture4 = (source, slice, width) => {
    if (/^url\(/i.test(source)) return dataUrl(nine(picture(source).svg, { slice, width }));
    const v = /^var\((--[\w-]+)\)$/.exec(source)?.[1];
    if (!v) throw Error(name + ': an unknown frame picture ' + source.slice(0, 60));
    const wants = named.get(v) || named.set(v, new Map()).get(v), key = widthKey(width);
    const known = wants.get(key);
    if (known && known.slice.join() !== slice.join()) throw Error(name + ': ' + v + ' is cut in two ways');
    wants.set(key, { slice, width });
    return `var(${v}-${key})`;
  };
  const rules = new Map();
  for (const d of all) if (d.name.startsWith(PROPERTY)) (rules.get(d.rule) || rules.set(d.rule, []).get(d.rule)).push(d);
  const changing = [], used = new Map(OVERRIDES.map(o => [o, 0]));
  for (const [rule, list] of rules) {
    const last = key => list.filter(d => d.name === PROPERTY + key).at(-1);
    for (const d of list) if (!['', '-width', '-source'].includes(d.name.slice(PROPERTY.length))) throw Error(name + ': ' + d.name + ' is not known');
    if (last('')) continue;
    const found = OVERRIDES.find(o => o.file === file && (o.whole ? squash(rule.prelude).startsWith(o.rule) && split(rule.prelude, ',').every(s => /::after$/.test(s)) && (o.rule.endsWith(')') || squash(rule.prelude) === o.rule + '::after') : rule.prelude.includes(o.rule)));
    if (!found) throw Error(name + ': a rule changes only a frame’s width or picture, and scripts/firefox-frames.cjs does not know which drawing it means: ' + squash(rule.prelude).slice(0, 160));
    used.set(found, used.get(found) + 1);
    changing.push({ rule, found, width: last('-width'), source: last('-source'), list });
  }
  for (const [o, n] of used) if (o.file === file && n !== o.times) throw Error(`${name}: ${o.rule}: ${n} rules, ${o.times} expected (scripts/firefox-frames.cjs)`);
  // the rules that draw a frame
  const drawn = new Map();
  for (const [rule, list] of rules) {
    const whole = list.filter(d => d.name === PROPERTY).at(-1), width = list.filter(d => d.name === PROPERTY + '-width').at(-1);
    if (!whole) continue;
    const parts = shorthand(whole.value), others = of(rule).filter(d => /^(?:-webkit-)?mask(?:-(?:image|composite|size|position|repeat|clip|origin|mode))?$/.test(d.name));
    if (others.some(d => !/^none\b/.test(d.value))) throw Error(name + ': a rule sets a mask beside its frame: ' + squash(rule.prelude).slice(0, 120));
    if (parts.none) { others.length && others.some(d => important(d.value).flag === parts.flag) ? drop(whole) : replace(whole.from, whole.to, 'mask: none' + (parts.flag ? ' ' + parts.flag : '')); }
    else drawn.set(rule, { whole, parts, width: width ? widths(width.value) : null, held: false });
    for (const d of list) if (d !== whole) drop(d);
  }
  const baseOf = (found, end) => {
    const wanted = found.whole ? found.base : found.base + end;
    const hit = [...drawn].find(([rule]) => split(rule.prelude, ',').map(squash).includes(wanted));
    if (!hit) throw Error(name + ': the drawing of ' + wanted + ' is not there');
    hit[1].held = true;
    return hit[1];
  };
  for (const { rule, found, width, source, list } of changing) {
    for (const d of list) drop(d);
    const made = [];
    for (const end of found.whole ? ['::after'] : ['::before', '::after']) {
      const base = baseOf(found, end), selectors = split(rule.prelude, ',').filter(s => s.endsWith(end));
      if (!selectors.length) continue;
      const value = picture4(source ? source.value : base.parts.source, base.parts.slice, width ? widths(width.value) : base.width);
      made.push(`${selectors.join(', ')} { ${HELD}: ${value}; }`);
    }
    // a whole rule takes the property itself; one that names both ends gets a rule for each, right after it
    if (found.whole) replace(list[0].from, list[0].from, made[0].slice(made[0].indexOf('{') + 1, -1).trim().replace(/;$/, '') + ';');
    else replace(rule.close + 1, rule.close + 1, ' ' + made.join(' '));
  }
  for (const { whole, parts, width, held } of drawn.values()) {
    const value = picture4(parts.source, parts.slice, width);
    replace(whole.from, whole.to, 'mask: ' + (held ? `var(${HELD}, ${value})` : value) + PLACED + parts.flag);
  }
  // Chrome's other spelling of the same frames, which Firefox does not know either
  for (const d of all) if (/^mask-border(?:-|$)/.test(d.name)) drop(d);
  // the variables that hold a frame's drawing: beside each definition, the pictures asked of it
  for (const [v, wants] of named) {
    const defined = all.filter(d => d.name === v);
    if (!defined.length) throw Error(name + ': ' + v + ' is not defined here');
    // used for a frame only, or also elsewhere (then the drawing itself stays too)
    const elsewhere = all.some(d => !d.name.startsWith(PROPERTY) && !d.name.startsWith('mask-border') && new RegExp('var\\(\\s*' + v + '\\s*[,)]').test(d.value));
    for (const d of defined) {
      const svg = picture(important(d.value).text).svg, made = [...wants].map(([key, w]) => `${v}-${key}:${dataUrl(nine(svg, w))}`);
      replace(d.from, d.to, (elsewhere ? [text.slice(d.from, d.to)] : []).concat(made).join(';'));
    }
  }
  let out = text;
  for (const e of edits.sort((a, b) => b.from - a.from || b.to - a.to)) out = out.slice(0, e.from) + e.value + out.slice(e.to);
  if (/mask-box-image|mask-border/.test(out.replace(/\/\*[\s\S]*?\*\//g, ''))) throw Error(name + ': a frame was left as Chrome draws it');
  return out;
}

// ---- stylesheets inside JavaScript strings ----
// Two shapes: the whole declaration written in the string, and a constant in capitals (PEN, "<picture> 30 30 30 30 stretch";
// a tag's WASH and LINE) put after "-webkit-mask-box-image:'+PEN+'", once or more (the desk draws its buttons, tray and
// chips with one pen). Quotes stay as they are written in the string.
const PICTURE_JS = String.raw`url\((?:\\"data:image\/svg\+xml[^"]*?\\"|"data:image\/svg\+xml[^"]*?")\)`;
function js(name, text) {
  if (!text.includes('mask-box-image')) return text;
  const frame = value => {
    const [source] = new RegExp('^' + PICTURE_JS).exec(value), { svg, quote } = picture(source), parts = shorthand('url(x)' + value.slice(source.length));
    return dataUrl(nine(svg, { slice: parts.slice }), quote) + PLACED + parts.flag;
  };
  let out = text;
  for (const pen of new Set([...out.matchAll(new RegExp(PROPERTY + ":'\\+(PEN|WASH|LINE)\\+'", 'g'))].map(m => m[1]))) {
    const use = `${PROPERTY}:'+${pen}+'`, made = new RegExp(`(const ${pen}=')(${PICTURE_JS}[^']*)(')`).exec(out), uses = out.split(use).length - 1;
    // (named nowhere else: the constant and its uses after the property, each of which becomes a mask)
    if (!made || out.split(new RegExp(`\\b${pen}\\b`)).length !== uses + 2) throw Error(`${name}: ${pen} is not the one frame it was`);
    out = out.replace(made[0], () => made[1] + frame(made[2]) + made[3]).replaceAll(use, `mask:'+${pen}+'`);
  }
  out = out.replace(new RegExp(`${PROPERTY}:\\s*(${PICTURE_JS}[^;}'"]*)`, 'g'), (m, value) => 'mask:' + frame(value));
  out = out.replace(new RegExp(`;?mask-border:\\s*${PICTURE_JS}[^;}'"]*`, 'g'), '');
  if (/mask-box-image|mask-border|[mM]askBoxImage/.test(out.replace(/^\s*\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, ''))) throw Error(name + ': a frame was left as Chrome draws it');
  return out;
}

module.exports = { nine, dataUrl, picture, declarations, split, css, js, OVERRIDES, PLACED };
