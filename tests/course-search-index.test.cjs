'use strict';
// Course search, the pure part (extension/course-search-index.js): words, accents, partial words, ranking, the matching
// line and the size cap.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const X = require('../extension/course-search-index.js');

const NOW = Date.parse('2026-12-06T12:00:00Z');
const doc = (key, kind, title, html, extra = {}) => X.makeDoc({ key, kind, title, html, url: `https://canvas.example/courses/${extra.courseId || '101'}/pages/${key}`, courseId: '101', ...extra });
const titles = (results) => results.map((r) => r.doc.n);
const markedText = (line, marks) => marks.map(([a, b]) => line.slice(a, b));

test('words: lower case, punctuation splits, apostrophes join, eight words at most', () => {
  assert.deepEqual(X.words('Lab #3: The Calvin-Benson cycle!'), ['lab', '3', 'the', 'calvin', 'benson', 'cycle']);
  assert.deepEqual(X.words("Don't forget the teacher’s notes"), ['dont', 'forget', 'the', 'teachers', 'notes']);
  assert.deepEqual(X.queryWords('a lab report'), ['lab', 'report']);
  assert.deepEqual(X.queryWords('a'), []);
  assert.deepEqual(X.queryWords('unit 2 a'), ['unit', '2']);
  assert.equal(X.queryWords('one two three four five six seven eight nine ten').length, 8);
  assert.deepEqual(X.queryWords('lab LAB Lab'), ['lab']);
});

test('accents and special letters fold both ways: the query and the text', () => {
  assert.equal(X.fold('Photosynthèse ÉTÉ naïve'), 'photosynthese ete naive');
  assert.equal(X.fold('Straße Æsop Øresund łódź'), 'strasse aesop oresund lodz');
  assert.equal(X.fold('ﬁnal ＡＢＣ'), 'final abc');
  const docs = [doc('p1', 'page', 'Le cycle de Calvin', '<p>La photosynthèse se déroule dans le chloroplaste.</p>')];
  assert.deepEqual(titles(X.search(docs, 'photosynthese', { now: NOW })), ['Le cycle de Calvin']);
  assert.deepEqual(titles(X.search(docs, 'PHOTOSYNTHÈSE', { now: NOW })), ['Le cycle de Calvin']);
  assert.deepEqual(titles(X.search(docs, 'deroule', { now: NOW })), ['Le cycle de Calvin']);
  const [hit] = X.search(docs, 'photosynthese', { now: NOW });
  assert.deepEqual(markedText(hit.line, hit.marks), ['photosynthèse'], 'the mark covers the accented word as written');
});

test('partial words match the start of a word, never its middle', () => {
  const docs = [
    doc('p1', 'page', 'Laboratory safety', '<p>Goggles stay on.</p>'),
    doc('p2', 'page', 'Collaboration rules', '<p>Work in pairs.</p>'),
  ];
  assert.deepEqual(titles(X.search(docs, 'lab', { now: NOW })), ['Laboratory safety']);
  assert.deepEqual(titles(X.search(docs, 'gogg', { now: NOW })), ['Laboratory safety']);
  assert.deepEqual(X.search(docs, 'boratory', { now: NOW }), []);
  assert.deepEqual(X.search(docs, 'l', { now: NOW }), [], 'one letter finds nothing');
});

test('every word of the query must be somewhere in the document', () => {
  const docs = [
    doc('p1', 'page', 'Week 3 notes', '<p>Mitosis has four phases.</p><p>Meiosis makes gametes.</p>'),
    doc('p2', 'page', 'Week 4 notes', '<p>Mitosis review.</p>'),
  ];
  assert.deepEqual(titles(X.search(docs, 'mitosis gametes', { now: NOW })), ['Week 3 notes']);
  assert.deepEqual(titles(X.search(docs, 'mitosis', { now: NOW })).sort(), ['Week 3 notes', 'Week 4 notes']);
});

test('scripts without spaces match inside a word', () => {
  const docs = [doc('p1', 'page', '光合作用', '<p>植物通过光合作用制造养分。</p>')];
  assert.deepEqual(titles(X.search(docs, '作用', { now: NOW })), ['光合作用']);
  assert.deepEqual(titles(X.search(docs, '养分', { now: NOW })), ['光合作用']);
});

test('HTML becomes plain lines: blocks break, scripts and styles go, entities decode, the length is capped', () => {
  const html = '<h2>Lab&nbsp;3</h2><p>Read <b>chapter</b> 4 &amp; 5.<br>Bring goggles.</p><script>alert(1)</script><style>p{}</style><!-- hidden note --><table><tr><td>A</td><td>B</td></tr></table><p>caf&eacute; &#x2192; &#233;t&#233;</p>';
  assert.equal(X.htmlToText(html), 'Lab 3\nRead chapter 4 & 5.\nBring goggles.\nA B\ncafé → été');
  const long = X.htmlToText('<p>' + 'word '.repeat(5000) + '</p>');
  assert.ok(long.length <= X.LIMITS.docChars + 1 && long.endsWith('…'));
  assert.equal(X.htmlToText(''), '');
});

test('makeDoc keeps only known kinds, a title and plain text; dates become ISO', () => {
  assert.equal(X.makeDoc({ key: 'x', kind: 'grade', title: 'Grade', body: 'A' }), null);
  assert.equal(X.makeDoc({ key: 'x', kind: 'page', title: '   ', body: 'A' }), null);
  const d = X.makeDoc({ key: 'p:intro', kind: 'page', title: ' Intro\n page ', body: 'one\n\n two  words ', where: 'Unit 1', at: '2026-12-01T10:00:00-05:00', courseId: '101' });
  assert.deepEqual(d, { k: 'p:intro', t: 'page', n: 'Intro page', u: '', x: 'one\ntwo words', m: 'Unit 1', at: '2026-12-01T15:00:00.000Z', c: '101' });
});

test('ranking: the title first, then the phrase on one line, then how often; the open course and fresh pages lift a little', () => {
  const docs = [
    doc('p1', 'page', 'Lab safety', '<p>Never eat in the lab.</p>'),
    doc('p2', 'page', 'Unit plan', '<p>Lab safety quiz on Friday.</p><p>Lab coats needed.</p>'),
    doc('p3', 'page', 'Supply list', '<p>Safety goggles.</p><p>A lab notebook.</p>'),
    doc('f1', 'file', 'Lab safety', '', { key: 'f1' }),
  ];
  const order = X.search(docs, 'lab safety', { now: NOW }).map((r) => r.doc.k);
  assert.equal(order[0], 'p1', 'a page whose title is the query comes first');
  assert.equal(order[1], 'f1', 'then the file with the same title (files weigh a little less)');
  assert.ok(order.indexOf('p2') < order.indexOf('p3'), 'the phrase on one line beats the words apart');
  const here = [doc('a', 'page', 'Notes', '<p>photosynthesis</p>', { courseId: '101' }), doc('b', 'page', 'Notes', '<p>photosynthesis</p>', { courseId: '202' })];
  assert.equal(X.search(here, 'photosynthesis', { courseId: '202', now: NOW })[0].doc.c, '202');
  const fresh = [doc('old', 'page', 'Notes A', '<p>enzyme</p>', { at: '2026-01-01' }), doc('new', 'page', 'Notes B', '<p>enzyme</p>', { at: '2026-12-01' })];
  assert.equal(X.search(fresh, 'enzyme', { now: NOW })[0].doc.k, 'new');
});

test('the matching line is the best line, cut around the first marked word, with every word marked', () => {
  const body = '<p>Intro to the unit.</p><p>' + 'Background reading and context. '.repeat(8) + 'The Calvin cycle fixes carbon dioxide into sugar, then the cycle repeats.</p><p>Calvin was a chemist.</p>';
  const [hit] = X.search([doc('p', 'page', 'Unit 5', body)], 'calvin cycle', { now: NOW });
  assert.ok(hit.line.startsWith('…') && hit.line.length <= X.LIMITS.lineWidth + 2, hit.line);
  assert.deepEqual(markedText(hit.line, hit.marks), ['Calvin', 'cycle', 'cycle']);
  const title = X.search([doc('p', 'page', 'Calvin cycle notes', '<p>other</p>')], 'calvin cycle', { now: NOW })[0];
  assert.deepEqual(markedText('Calvin cycle notes', title.titleMarks), ['Calvin', 'cycle']);
  assert.equal(title.line, 'other', 'a title-only match shows the first line of the text');
  const partial = X.snippet("Don't panic: the lab's report", ['dont', 'lab']);
  assert.deepEqual(markedText("Don't panic: the lab's report", partial.marks), ["Don't", 'lab']);
  // a short line whose word comes late is cut so the word shows in a one-line row
  const late = X.snippet('Equilibrium worksheet. Read the handout, complete every question and show your reasoning.', ['reasoning']);
  assert.ok(late.line.startsWith('…') && late.marks[0][0] <= 24, late.line);
  assert.deepEqual(markedText(late.line, late.marks), ['reasoning']);
  assert.equal(X.snippet('Bring your notebook and finish the reading.', ['notebook']).line, 'Bring your notebook and finish the reading.', 'an early word keeps the line whole');
});

test('the size cap: long texts are shortened first, then files and the oldest go; titles stay whole', () => {
  const big = (key, kind, at) => ({ k: key, t: kind, n: 'Title ' + key, u: 'https://canvas.example/courses/1/pages/' + key, x: ('line of text number one\n').repeat(400), at, c: '1' });
  const docs = [big('a', 'page', '2026-11-01'), big('b', 'file', '2026-11-02'), big('c', 'assignment', '2026-10-01')];
  const before = X.bytes(docs);
  const fitted = X.fitCourse(docs, 9000);
  assert.ok(X.bytes(fitted) <= 9000, 'fits');
  assert.equal(fitted.length, 3, 'shortening was enough');
  assert.ok(fitted.every((d) => d.x.length >= X.LIMITS.minDocChars / 2 && d.n.startsWith('Title ')));
  assert.ok(before > 9000 && docs[0].x.length > 9000, 'the input is not changed');
  const tight = X.fitCourse(docs, 1500);
  assert.ok(X.bytes(tight) <= 1500);
  assert.ok(!tight.some((d) => d.k === 'b'), 'the file goes first');
  assert.ok(tight.some((d) => d.k === 'c'), 'assignments stay longest');
  assert.equal(X.fitCourse(docs.concat(Array.from({ length: 700 }, (_, i) => ({ k: 'x' + i, t: 'page', n: 'x', u: '', x: '' }))), 1e9).length, X.LIMITS.docs);
});

test('evict: past the course count or the total size, the least recently used go; the open course stays', () => {
  const entries = [
    { courseId: '1', bytes: 100, usedAt: 10 },
    { courseId: '2', bytes: 100, usedAt: 30 },
    { courseId: '3', bytes: 100, usedAt: 20 },
    { courseId: '4', bytes: 100, usedAt: 5 },
  ];
  assert.deepEqual(X.evict(entries, { maxCourses: 2 }), ['1', '4']);
  assert.deepEqual(X.evict(entries, { maxCourses: 2, keep: '4' }), ['3', '1']);
  assert.deepEqual(X.evict(entries, { maxBytes: 250 }), ['1', '4']);
  assert.deepEqual(X.evict(entries, {}), []);
  assert.deepEqual(X.evict([{ courseId: 'x', bytes: 1, usedAt: 1 }], { maxCourses: 0 }), []);
});
