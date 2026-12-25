'use strict';
// Course search in Quick open (extension/course-search.js): what it gathers, what it never shows, how politely it reads,
// where it saves, the cap, Clear, and the rows it draws. The pure index has its own tests (course-search-index.test.cjs).
const { test } = require('node:test');
const assert = require('node:assert/strict');
require('../extension/course-search-index.js');
require('../extension/material-model.js');
const S = require('../extension/course-search.js');

const ORIGIN = require('../extension/site.js').origin(); // the school's Canvas, as site.js (and so the extension) knows it
const KEY = `reserve:search:${ORIGIN}:7`;
const DAY = 864e5;

// ---- fakes: a clock with timers, storage with a change feed, a Canvas client that counts what it is asked
const drain = async () => { for (let i = 0; i < 30; i++) await new Promise((r) => setImmediate(r)); };
function clock(start = Date.parse('2026-12-06T12:00:00Z')) {
  let t = start, id = 0; const timers = new Map();
  return {
    now: () => t, setTimer: (fn, ms) => { const k = ++id; timers.set(k, { fn, at: t + Math.max(0, ms || 0) }); return k; }, clearTimer: (k) => timers.delete(k),
    async run(ms) {
      const until = t + ms;
      for (let guard = 0; guard < 20000; guard++) {
        await drain();
        let next = null; for (const [k, v] of timers) if (!next || v.at < next[1].at) next = [k, v];
        if (!next || next[1].at > until) { t = until; await drain(); return; }
        timers.delete(next[0]); t = Math.max(t, next[1].at); next[1].fn();
      }
      throw new Error('timers never settled');
    },
  };
}
function storage(initial = {}) {
  const data = { ...initial }, listeners = new Set(), writes = [];
  const clone = (v) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));
  return {
    data, writes, listeners,
    read: async (keys) => Object.fromEntries(keys.filter((k) => k in data).map((k) => [k, clone(data[k])])),
    write: async (values) => { writes.push(Object.keys(values)); Object.assign(data, clone(values)); },
    remove: async (keys) => { for (const k of keys) delete data[k]; },
    subscribe: (fn) => { listeners.add(fn); return () => listeners.delete(fn); },
    // another tab changed something
    emit(changes) { for (const fn of listeners) fn(changes); },
  };
}
const page = (slug, title, updated_at = '2026-12-01T10:00:00Z', extra = {}) => ({ url: slug, title, updated_at, published: true, html_url: `${ORIGIN}/courses/101/pages/${slug}`, ...extra });
function rawCatalog(overrides = {}) {
  return {
    origin: ORIGIN, accountId: '7', courseId: '101', fetchedAt: '2026-12-06T11:00:00Z',
    modules: [{ id: 1, name: 'Unit 3: Cells', published: true, items: [
      { id: 11, type: 'Page', title: 'Cell notes', page_url: 'cell-notes', html_url: `${ORIGIN}/courses/101/pages/cell-notes`, published: true },
      { id: 12, type: 'Discussion', title: 'Organelle debate', content_id: 55, html_url: `${ORIGIN}/courses/101/discussion_topics/55`, published: true },
      { id: 13, type: 'File', title: 'mitosis_slides.pdf', content_id: 900, html_url: `${ORIGIN}/courses/101/files/900`, published: true },
      { id: 14, type: 'Page', title: 'Answer key', page_url: 'answer-key', published: false },
      { id: 15, type: 'Page', title: 'Locked review', page_url: 'locked-review', html_url: `${ORIGIN}/courses/101/pages/locked-review`, published: true, content_details: { locked_for_user: true } },
    ] }],
    pages: [page('cell-notes', 'Cell notes'), page('lab-rules', 'Lab rules')],
    files: [{ id: 900, display_name: 'mitosis_slides.pdf', folderPath: 'course files/Unit 3', updated_at: '2026-11-20T10:00:00Z', url: `${ORIGIN}/files/900/download?verifier=SECRET` }],
    frontPage: null, syllabusBody: '<p>Grading: labs count twice.</p>', quizzes: [], folders: [], errors: [],
    ...overrides,
  };
}
const assignment = (id, name, description, extra = {}) => ({ id, course_id: 101, name, description, html_url: `${ORIGIN}/courses/101/assignments/${id}`, published: true, submission_types: ['online_upload'], updated_at: '2026-12-02T10:00:00Z', ...extra });
const BODIES = { 'cell-notes': '<p>The mitochondria makes energy.</p><p>Ribosomes build proteins.</p>', 'lab-rules': '<p>Wear goggles in every lab.</p>' };
function client({ bodies = BODIES, fail = null, now = () => 0 } = {}) {
  const calls = [], times = [];
  const c = {
    calls, times,
    profile: async () => { calls.push(['profile']); return { id: 7 }; },
    createReadScope: () => ({}), endReadScope: () => {},
    readCoursePage: async (cid, slug, { authScope } = {}) => { calls.push(['page', cid, slug, !!authScope]); times.push(now()); if (fail) throw fail; if (!(slug in bodies)) throw Object.assign(new Error('missing'), { code: '404' }); return bodies[slug]; },
    readDiscussionPrompt: async (cid, id) => { calls.push(['topic', cid, id]); times.push(now()); return { id, message: '<p>Which organelle matters most?</p>' }; },
    readDiscussion: async () => { throw new Error('the replies are not for search'); },
    loadCourseResources: async (cid) => { calls.push(['resources', cid]); return rawCatalog({ fetchedAt: new Date(Date.now()).toISOString() }); },
    loadCourseUpdates: async (cid) => { calls.push(['updates', cid]); return { origin: ORIGIN, accountId: '7', courseId: String(cid), announcements: [{ id: 301, title: 'Field trip', message: '<p>Bring a sack lunch on Friday.</p>', posted_at: '2026-12-03T09:00:00Z', html_url: `${ORIGIN}/courses/101/discussion_topics/301` }], tabs: [] }; },
  };
  return c;
}
function setup({ raw = rawCatalog(), ctx = {}, href = `${ORIGIN}/courses/101`, demo = false, hidden = false, saved = {}, fail = null, cached = true } = {}) {
  const time = clock(), store = storage(saved), canvas = client({ fail, now: time.now }), changes = [];
  const cacheWrites = [];
  const resourceStore = { owner: { origin: ORIGIN, accountId: '7' }, readResourceCache: async () => (cached ? raw : null), writeResourceCache: async (value) => { cacheWrites.push(value); } };
  const context = { courseId: '101', courses: [{ id: 101, name: 'Biology 9', shortName: 'Biology' }, { id: 202, name: 'History 9', shortName: 'History' }], agentAssignments: [assignment(1, 'Cell project', '<p>Build a model of a plant cell.</p>')], aiResources: [], aiUpdates: [], ...ctx };
  const location = { href };
  const doc = { visibilityState: hidden ? 'hidden' : 'visible' };
  const search = S.create({ store: resourceStore, getContext: () => context, client: canvas, user: { id: 7 }, demo, onChange: () => changes.push(time.now()), adapter: store, setTimer: time.setTimer, clearTimer: time.clearTimer, now: time.now, location, doc });
  return { search, time, store, canvas, context, changes, location, doc, cacheWrites };
}
const reads = (canvas) => canvas.calls.filter(([kind]) => kind === 'page' || kind === 'topic');

test('sourceDocs keeps only what the student can open, with their own course addresses', () => {
  const docs = S.sourceDocs({
    courseId: '101',
    assignments: [
      assignment(1, 'Cell project', '<p>Build a model.</p>'),
      assignment(2, 'Draft (unpublished)', '<p>secret</p>', { published: false }),
      assignment(3, 'Locked test', '<p>questions</p>', { locked_for_user: true }),
      assignment(4, 'Elsewhere', '<p>x</p>', { course_id: 202 }),
      assignment(5, 'Offsite link', '<p>y</p>', { html_url: 'https://evil.example/courses/101/assignments/5' }),
      assignment(6, 'Debate', '<p>graded prompt</p>', { submission_types: ['discussion_topic'], discussion_topic: { id: 55, html_url: `${ORIGIN}/courses/101/discussion_topics/55` } }),
    ],
    raw: rawCatalog(),
    announcements: [
      { id: 301, title: 'Field trip', message: '<p>Bring lunch.</p>', posted_at: '2026-12-03T09:00:00Z', html_url: `${ORIGIN}/courses/101/discussion_topics/301` },
      { id: 302, title: 'Hub shaped', body: '<p>Quiz moved.</p>', postedAt: '2026-12-04T09:00:00Z', url: `${ORIGIN}/courses/101/discussion_topics/302` },
      { id: 303, title: 'Not yet', message: 'x', published: false },
      { id: 304, title: 'Other course', message: 'x', context_code: 'course_202' },
    ],
    bodies: { 'cell-notes': BODIES['cell-notes'] },
  });
  const by = new Map(docs.map((d) => [d.k, d]));
  assert.deepEqual([...by.keys()].sort(), ['a:1', 'a:3', 'a:5', 'a:6', 'f:900', 'n:301', 'n:302', 'p:cell-notes', 'p:lab-rules', 'p:locked-review', 's:101'].sort());
  assert.equal(by.get('a:3').x, '', 'a locked assignment keeps its title, never its text');
  assert.equal(by.get('p:locked-review').x, '', 'a locked page keeps its title, never its text');
  assert.equal(by.get('a:5').u, `${ORIGIN}/courses/101/assignments/5`, 'an address off this Canvas is replaced by the course one');
  assert.equal(by.get('a:6').t, 'discussion'); assert.ok(!by.has('d:55'), 'the module item of a graded discussion is the same document');
  assert.equal(by.get('f:900').u, `${ORIGIN}/courses/101/files/900`, 'file rows open the course file page, never a download link');
  assert.ok(!JSON.stringify(docs).includes('SECRET'));
  assert.equal(by.get('f:900').n, 'mitosis slides', 'files read by their clean title');
  assert.equal(by.get('f:900').x, 'mitosis_slides.pdf\nUnit 3', 'the file name and its folder stay searchable');
  assert.equal(by.get('n:302').x, 'Quiz moved.'); assert.equal(by.get('n:302').at, '2026-12-04T09:00:00.000Z');
  assert.equal(by.get('p:cell-notes').x, 'The mitochondria makes energy.\nRibosomes build proteins.');
  assert.equal(by.get('p:cell-notes').m, 'Unit 3: Cells');
  assert.equal(by.get('s:101').x, 'Grading: labs count twice.');
  assert.ok(docs.every((d) => d.u.startsWith(`${ORIGIN}/courses/101/`) && d.c === '101'));
  assert.ok(!JSON.stringify(docs).includes('Answer key') && !JSON.stringify(docs).includes('secret'));
  assert.equal(S.canvasLink('javascript:alert(1)', '101'), '');
  assert.equal(S.canvasLink(`${ORIGIN}/courses/202/pages/x`, '101'), '');
});

test('a round reads each page and prompt once, one at a time 1.6 s apart, only while the course is open', async () => {
  const h = setup();
  await h.time.run(3000);
  assert.equal(h.canvas.calls.length, 0, 'the page settles first');
  await h.time.run(60000);
  const r = reads(h.canvas);
  assert.deepEqual(r.map(([k, , id]) => k + ':' + id), ['page:cell-notes', 'page:lab-rules', 'topic:55']);
  assert.ok(r.every((x) => x[1] === '101'));
  assert.ok(h.canvas.calls.filter(([k]) => k === 'page').every((x) => x[3]), 'reads share a short sign-in check');
  assert.ok(!h.canvas.calls.some(([k]) => k === 'resources'), 'a fresh Materials list on this device is reused');
  assert.equal(h.canvas.calls.filter(([k]) => k === 'updates').length, 1);
  const record = h.store.data[KEY + ':c:101'];
  assert.equal(record.origin, ORIGIN); assert.equal(record.accountId, '7');
  const text = JSON.stringify(record);
  assert.ok(text.includes('Wear goggles in every lab.') && text.includes('Which organelle matters most?') && text.includes('Bring a sack lunch'));
  assert.ok(!text.includes('classmate'), "other students' replies are never kept");
  assert.equal(h.store.data[KEY + ':list'].courses['101'].complete, true);
  // the reads came no faster than one per 1.6 s
  assert.ok(h.canvas.times.slice(1).every((t, i) => t - h.canvas.times[i] >= 1600), String(h.canvas.times));
  // and nothing more is asked for the next 12 hours of the course being open.
  const before = h.canvas.calls.length;
  await h.time.run(11 * 3600e3);
  assert.equal(h.canvas.calls.length, before);
  h.search.destroy();
});

test('after 12 hours only changed pages are read again', async () => {
  const h = setup();
  await h.time.run(60000);
  assert.equal(reads(h.canvas).length, 3);
  h.canvas.calls.length = 0;
  await h.time.run(12 * 3600e3 + 60000);
  assert.deepEqual(h.canvas.calls.map(([k]) => k).filter((k) => k !== 'profile'), ['resources', 'updates'], 'the list is refreshed; no page changed, so none is read');
  h.search.destroy();
});

test('a page that a module still asks the student to view is left to them; its words come once they opened it', async () => {
  require('../extension/api.js'); // (says which pages wait)
  const raw = rawCatalog();
  raw.modules[0].items[0].completion_requirement = { type: 'must_view', completed: false };
  const h = setup({ raw }), said = () => reads(h.canvas).map(([kind, , id]) => `${kind}:${id}`).sort();
  await h.time.run(63000);
  assert.deepEqual(said(), ['page:lab-rules', 'topic:55'], 'Canvas would tick the page off as viewed');
  const find = (word) => h.search.find(word, { courseId: '101', courses: h.context.courses }).map((r) => r.label);
  assert.deepEqual(find('mitochondria'), []);
  // the student opened it: Canvas says so with the next list
  raw.modules[0].items[0].completion_requirement.completed = true;
  raw.fetchedAt = '2026-12-07T00:30:00Z';
  await h.time.run(13 * 3600e3);
  assert.ok(said().includes('page:cell-notes'));
  assert.deepEqual(find('mitochondria'), ['Cell notes']);
  h.search.destroy();
});

test('reading stops when the student leaves the course, hides the tab, or is taking a quiz', async () => {
  const away = setup({ ctx: { courseId: 'all' } });
  await away.time.run(120000);
  assert.equal(away.canvas.calls.length, 0, 'no course open: nothing is read');
  away.search.destroy();
  const hidden = setup({ hidden: true });
  await hidden.time.run(120000);
  assert.equal(hidden.canvas.calls.length, 0, 'a hidden tab reads nothing');
  hidden.search.destroy();
  const quiz = setup({ href: `${ORIGIN}/courses/101/quizzes/9/take` });
  await quiz.time.run(120000);
  assert.equal(quiz.canvas.calls.length, 0, 'nothing while a quiz is being taken');
  assert.deepEqual(quiz.search.find('mitochondria', { courseId: '101', courses: quiz.context.courses }), [], 'and no results there');
  quiz.search.destroy();
  const leave = setup();
  await leave.time.run(4000 + 1700);
  assert.equal(reads(leave.canvas).length, 1);
  leave.context.courseId = '202';
  await leave.time.run(60000);
  assert.ok(reads(leave.canvas).length <= 3, 'the round stops within five seconds once another course is open');
  const after = reads(leave.canvas).length;
  await leave.time.run(3600e3);
  assert.equal(reads(leave.canvas).length, after, 'and reads nothing for the course left behind');
  leave.search.destroy();
});

// ---- reads that fail: a course of pages one..five, each with a word of its own, behind a Canvas that answers as `answer` says
const FIVE = ['one', 'two', 'three', 'four', 'five'];
function fiveHarness(answer, extra = {}) {
  const raw = rawCatalog({ pages: FIVE.map((s) => page(s, 'Page ' + s)), modules: [{ id: 1, name: 'Unit', published: true, items: [{ id: 12, type: 'Discussion', title: 'Organelle debate', content_id: 55, html_url: `${ORIGIN}/courses/101/discussion_topics/55`, published: true }] }], files: [] });
  const h = setup({ raw, ...extra }), asked = [];
  h.canvas.readCoursePage = async (cid, slug) => { h.canvas.calls.push(['page', cid, slug]); asked.push(slug); const code = answer(slug, asked.length); if (code) throw Object.assign(new Error('no'), { code }); return `<p>Words of ${slug}word.</p>`; };
  h.canvas.loadCourseResources = async () => ({ ...raw, fetchedAt: new Date(h.time.now()).toISOString() });
  const found = () => FIVE.filter((s) => h.search.find(s + 'word', { courseId: '101', courses: h.context.courses }).length), entry = () => h.store.data[KEY + ':list'].courses['101'];
  h.search.wake();
  return { ...h, asked, found, entry };
}

test('the connection drops in the middle: what was read is kept, the round stops, and the rest is read when it is back', async () => {
  let back = false;
  const h = fiveHarness((slug, n) => (n >= 3 && !back ? 'network' : ''));
  await h.time.run(4000 + 3 * 1700);
  assert.deepEqual(h.asked, ['one', 'two', 'three'], 'it stops at the first read that gets no answer');
  assert.equal(h.entry().complete, false); assert.deepEqual(h.found(), ['one', 'two']);
  back = true;
  await h.time.run(4 * 60e3);
  assert.deepEqual(h.found(), FIVE); assert.equal(h.entry().complete, true);
  assert.equal(h.asked.filter((s) => s === 'one').length, 1, 'what was read is not read again');
  assert.equal(h.search.find('organelle matters', { courseId: '101', courses: h.context.courses }).length, 1, 'and the discussion');
  h.search.destroy();
});

test('Canvas in trouble (500, 503, a timeout): a page is not taken for empty; the next round is ten minutes later', async () => {
  for (const code of ['500', '503', 'timeout']) {
    let bad = true; const h = fiveHarness((slug) => (bad ? code : ''));
    await h.time.run(9 * 60e3);
    assert.equal(h.asked.length, 1, code); assert.equal(h.entry().complete, false);
    bad = false; await h.time.run(3 * 60e3);
    assert.deepEqual(h.found(), FIVE, code);
    h.search.destroy();
  }
});

test('one page that always fails keeps none of the others waiting, and is asked again only with the next full round', async () => {
  for (const code of ['500', 'data', 'timeout', undefined]) {
    let bad = true; const h = fiveHarness((slug) => (slug === 'two' && bad ? code || 'odd' : ''));
    await h.time.run(30 * 60e3);
    assert.deepEqual(h.found(), ['one', 'three', 'four', 'five'], String(code)); assert.equal(h.entry().complete, true);
    assert.equal(h.asked.filter((s) => s === 'two').length, 2, 'once, and once more at the end of the next round');
    bad = false; await h.time.run(12 * 3600e3);
    assert.deepEqual(h.found(), FIVE, 'healed');
    assert.equal(h.asked.filter((s) => s === 'one').length, 1);
    h.search.destroy();
  }
});

test('Canvas down for two hours: no page is given up, and all are read within ten minutes of its return', async () => {
  for (const code of ['503', 'timeout', 'network']) {
    let down = false; const h = fiveHarness(() => (down ? code : ''));
    const profile = h.canvas.profile; h.canvas.profile = async (o) => { if (down) throw Object.assign(new Error('no'), { code }); return profile(o); };
    down = true; await h.time.run(2 * 3600e3);
    assert.equal(!!h.entry()?.complete, false, code); assert.deepEqual(h.found(), []);
    down = false; await h.time.run(11 * 60e3);
    assert.deepEqual(h.found(), FIVE, code); assert.equal(h.entry().complete, true);
    h.search.destroy();
  }
});

test('refused or gone (403, 404) or an address that cannot be asked at all: counted as read, not asked again until it changes', async () => {
  for (const code of ['403', '404', 'endpoint']) {
    const h = fiveHarness((slug) => (slug === 'two' ? code : ''));
    await h.time.run(13 * 3600e3);
    assert.deepEqual(h.found(), ['one', 'three', 'four', 'five'], code); assert.equal(h.asked.length, 5, code); assert.equal(h.entry().complete, true);
    h.search.destroy();
  }
});

test('a page that changed keeps its old words until the new ones are read', async () => {
  let down = false; const pages = () => FIVE.map((s) => page(s, 'Page ' + s, down ? '2026-12-07T10:00:00Z' : undefined)), h = fiveHarness(() => (down ? 'network' : ''));
  await h.time.run(60000); assert.deepEqual(h.found(), FIVE);
  h.canvas.loadCourseResources = async () => rawCatalog({ fetchedAt: new Date(h.time.now()).toISOString(), pages: pages(), modules: [], files: [] });
  down = true; await h.time.run(12 * 3600e3 + 60e3);
  assert.ok(h.asked.length > 5); assert.deepEqual(h.found(), FIVE);
  h.search.destroy();
});

test('a course saved as read by the build before, with pages that never answered, is read again by itself', async () => {
  const at = '2026-12-01T10:00:00.000Z', docs = FIVE.map((s) => ({ k: 'p:' + s, t: 'page', n: 'Page ' + s, u: `${ORIGIN}/courses/101/pages/${s}`, x: s === 'one' ? 'Words of oneword.' : '', c: '101' }));
  const saved = { [KEY + ':list']: { v: 1, courses: { 101: { bytes: 500, usedAt: Date.parse('2026-12-05T12:00:00Z'), checkedAt: Date.parse('2026-12-05T12:00:00Z'), complete: true } } },
    [KEY + ':c:101']: { v: 1, rev: 'old', origin: ORIGIN, accountId: '7', courseId: '101', docs, got: Object.fromEntries(FIVE.map((s) => ['p:' + s, at])) } };
  const h = fiveHarness((slug) => (slug === 'three' ? '404' : ''), { saved });
  await h.time.run(60000);
  assert.deepEqual(h.asked, ['two', 'three', 'four', 'five'], 'only those without a word'); assert.deepEqual(h.found(), ['one', 'two', 'four', 'five']);
  await h.time.run(13 * 3600e3); assert.equal(h.asked.length, 4, 'once: a refused one is known now');
  h.search.destroy();
});

test('with the real Canvas client a round takes every discussion’s own words from one list, and never asks for a topic by itself or for its replies; Help still gets them', async () => {
  const { createClient } = require('../extension/api.js'), urls = [];
  const json = (body) => ({ ok: true, status: 200, headers: { get: (k) => (/content-type/i.test(k) ? 'application/json' : null) }, text: async () => JSON.stringify(body) });
  const topics = [{ id: 55, title: 'Organelle debate', message: '<p>Which organelle matters most?</p>', published: true, locked_for_user: false }, { id: 56, title: 'Membrane talk', message: '<p>What crosses a membrane?</p>', published: true, require_initial_post: true, user_can_see_posts: false },
    { id: 57, title: 'Next week', message: 'This topic is locked until Monday.', published: true, locked_for_user: true }];
  const raw = rawCatalog();raw.modules[0].items.push(...topics.slice(1).map((t) => ({ id: 100 + t.id, type: 'Discussion', title: t.title, content_id: t.id, html_url: `${ORIGIN}/courses/101/discussion_topics/${t.id}`, published: true })));
  const canvas = createClient({ origin: ORIGIN, fetchImpl: async (url) => {
    urls.push(new URL(url).pathname);
    if (/\/users\/self\/profile$/.test(url)) return json({ id: 7 });
    if (/\/discussion_topics\?per_page=100$/.test(url)) return json(topics);
    if (/\/discussion_topics\/55\/view$/.test(url)) return json({ view: [{ id: 1, message: 'A classmate wrote about chloroplasts' }] });
    if (/\/discussion_topics\/55$/.test(url)) return json({ id: 55, title: 'Organelle debate', message: '<p>Which organelle matters most?</p>', published: true });
    const slug = /\/pages\/([\w-]+)$/.exec(url)?.[1]; if (slug) return json({ url: slug, published: true, body: BODIES[slug] });
    return { ok: false, status: 404, headers: { get: () => 'application/json' }, text: async () => '{}' };
  } });
  const time = clock(), store = storage(), context = { courseId: '101', courses: [{ id: 101, name: 'Biology 9' }], agentAssignments: [assignment(1, 'Cell project', '<p>Build.</p>')], aiUpdates: [{ courseId: '101', announcements: [] }] };
  const search = S.create({ store: { owner: { origin: ORIGIN, accountId: '7' }, readResourceCache: async () => raw, writeResourceCache: async () => {} }, getContext: () => context, client: canvas, user: { id: 7 }, adapter: store, setTimer: time.setTimer, clearTimer: time.clearTimer, now: time.now, location: { href: `${ORIGIN}/courses/101` }, doc: { visibilityState: 'visible' } });
  search.wake(); await time.run(60000);
  assert.deepEqual(urls.filter((u) => /discussion_topics/.test(u)), ['/api/v1/courses/101/discussion_topics'], 'one read for them all');
  for (const words of ['organelle matters', 'crosses a membrane']) assert.equal(search.find(words, { courseId: '101', courses: context.courses })[0]?.textHit.kind, 'discussion', words);
  assert.deepEqual(search.find('locked until Monday', { courseId: '101', courses: context.courses }), [], 'a locked one keeps its words');
  search.destroy();
  const whole = await canvas.readDiscussion('101', '55', { user: { id: 7 } });
  assert.equal(whole.view.length, 1, 'the prompt read for search is not handed to Help in place of the thread');
  assert.equal(whole.message, '<p>Which organelle matters most?</p>');
});

test('one whole round by itself, with the real Canvas client: of all it asks for, Canvas counts only the list of files as looked at', async () => {
  const { createClient } = require('../extension/api.js'), asked = new Set(), C = '/api/v1/courses/101', open = { published: true, locked_for_user: false }, at = '2026-12-01T10:00:00Z';
  const raw = rawCatalog(), modules = raw.modules.map((m) => ({ ...m, items: m.items.map((i) => ({ content_details: { locked_for_user: false }, ...i })) }));
  const replies = {
    '/api/v1/users/self/profile': { id: 7 }, '/api/v1/courses': [{ id: 101, syllabus_body: '<p>Grading: labs count twice.</p>' }],
    [C + '/modules']: modules, [C + '/files']: raw.files, [C + '/pages']: [page('cell-notes', 'Cell notes', at, open), page('lab-rules', 'Lab rules', at, open), page('home', 'Home', at, { ...open, front_page: true })],
    [C + '/pages/home/revisions/latest']: { body: `<p>Welcome aboard.</p><a href="${ORIGIN}/courses/101/pages/lab-rules">Rules</a>` },
    [C + '/discussion_topics']: [{ id: 55, title: 'Organelle debate', message: '<p>Which organelle matters most?</p>', ...open }],
  };
  for (const [slug, body] of Object.entries(BODIES)) replies[`${C}/pages/${slug}/revisions/latest`] = { url: slug, body };
  const canvas = createClient({ origin: ORIGIN, fetchImpl: async (url) => {
    const path = new URL(url).pathname; asked.add(path);
    return { ok: true, status: 200, headers: { get: (k) => (/content-type/i.test(k) ? 'application/json' : null) }, text: async () => JSON.stringify(replies[path] ?? []) };
  } });
  const time = clock(), context = { courseId: '101', courses: [{ id: 101, name: 'Biology 9' }], agentAssignments: [], saved: [] };
  const search = S.create({ store: { owner: { origin: ORIGIN, accountId: '7' }, readResourceCache: async () => null, writeResourceCache: async () => {} }, getContext: () => context, client: canvas, user: { id: 7 }, adapter: storage(), setTimer: time.setTimer, clearTimer: time.clearTimer, now: time.now, location: { href: `${ORIGIN}/courses/101` }, doc: { visibilityState: 'visible' } });
  search.wake(); for (let i = 0; i < 6; i++) { await time.run(20000); await new Promise((r) => setTimeout(r, 5)); }
  // Every path was checked in Canvas's public source for what it writes about the student. In a course's access report only
  // /files leaves a line ("Course Files", files_controller.rb api_index). PRIVACY.md says so: a path that comes to this list
  // has to be checked, and said there, first.
  assert.deepEqual([...asked].sort(), ['/api/v1/announcements', '/api/v1/courses', ...['assignment_groups', 'discussion_topics', 'files', 'folders', 'late_policy', 'modules', 'pages', 'pages/cell-notes/revisions/latest', 'pages/home/revisions/latest', 'pages/lab-rules/revisions/latest', 'quizzes', 'tabs'].map((p) => C + '/' + p), '/api/v1/users/self/profile'].sort());
  for (const words of ['goggles', 'mitochondria makes', 'Welcome aboard', 'organelle matters', 'labs count twice']) assert.ok(search.find(words, { courseId: '101', courses: context.courses }).length, words);
  search.destroy();
});

test('demo and a missing account read nothing from Canvas', async () => {
  const h = setup({ demo: true });
  await h.time.run(120000);
  assert.equal(h.canvas.calls.length, 0);
  h.search.destroy();
  assert.equal(S.create({ store: { owner: null }, getContext: () => ({}), adapter: storage() }), null);
});

test('Canvas busy: no new reads for ten minutes; signed out: none until the page is reloaded', async () => {
  const busy = setup({ fail: Object.assign(new Error('busy'), { code: 'rate' }) });
  await busy.time.run(4000 + 1700);
  assert.equal(reads(busy.canvas).length, 1);
  await busy.time.run(9 * 60e3);
  assert.equal(reads(busy.canvas).length, 1);
  await busy.time.run(2 * 60e3);
  assert.equal(reads(busy.canvas).length, 2);
  busy.search.destroy();
  const out = setup({ fail: Object.assign(new Error('out'), { code: 'auth' }) });
  await out.time.run(3600e3);
  assert.equal(reads(out.canvas).length, 1);
  assert.equal(out.search.status().paused, true);
  out.search.destroy();
});

test('find: the open course first, its rows named by the course, the matched line marked; nothing already listed', async () => {
  const h = setup();
  h.search.wake();
  await h.time.run(60000);
  const rows = h.search.find('mitochondria', { courseId: '101', courses: h.context.courses, results: [] });
  assert.equal(rows.length, 1);
  const [row] = rows;
  assert.equal(row.label, 'Cell notes'); assert.equal(row.kind, 'Inside Biology'); assert.equal(row.courseId, '101');
  assert.equal(row.url, `${ORIGIN}/courses/101/pages/cell-notes`);
  assert.equal(row.textHit.kind, 'page'); assert.equal(row.textHit.line, 'The mitochondria makes energy.');
  assert.deepEqual(row.textHit.marks.map(([a, b]) => row.textHit.line.slice(a, b)), ['mitochondria']);
  assert.deepEqual(h.search.find('mitochondria', { courseId: '101', courses: h.context.courses, results: [{ url: `${ORIGIN}/courses/101/pages/cell-notes` }] }), [], 'a row Quick open already shows is not repeated');
  assert.deepEqual(h.search.find('mitochondria', { courseId: '101', courses: [{ id: 202 }] }), [], 'only the courses on the page');
  assert.equal(h.search.find('model plant', { courseId: '101', courses: h.context.courses })[0].assignmentId, '1', 'assignment rows keep their preview');
  assert.equal(h.search.find('lunch', { courseId: '101', courses: h.context.courses })[0].textHit.kind, 'announcement');
  assert.equal(h.search.find('organelle matters', { courseId: '101', courses: h.context.courses })[0].textHit.kind, 'discussion');
  assert.equal(h.search.find('unit 3', { courseId: '101', courses: h.context.courses }).find((r) => r.textHit.kind === 'file').label, 'mitosis slides');
  h.search.destroy();
});

test('the size cap holds per course and across courses; the least recently used course goes first', async () => {
  const many = {};
  const list = { v: 1, courses: {} };
  for (let i = 1; i <= 8; i++) {
    const id = String(500 + i);
    list.courses[id] = { bytes: 1000, usedAt: Date.parse('2026-11-20') + i * DAY, checkedAt: 0, complete: true };
    many[KEY + ':c:' + id] = { v: 1, rev: 'x', origin: ORIGIN, accountId: '7', courseId: id, docs: [{ k: 'p:a', t: 'page', n: 'Old ' + id, u: `${ORIGIN}/courses/${id}/pages/a`, x: 'old text', c: id }], got: {} };
  }
  many[KEY + ':list'] = list;
  const huge = { ...BODIES, 'lab-rules': '<p>' + 'goggles and gloves stay on '.repeat(2000) + '</p>' };
  const h = setup({ saved: many });
  h.canvas.readCoursePage = async (cid, slug) => huge[slug];
  await h.time.run(60000);
  const saved = h.store.data[KEY + ':list'].courses;
  assert.equal(Object.keys(saved).length, 8);
  assert.ok(saved['101'] && !saved['501'], 'the course used longest ago is forgotten');
  assert.ok(!(KEY + ':c:501' in h.store.data));
  const record = h.store.data[KEY + ':c:101'];
  assert.ok(Buffer.byteLength(JSON.stringify(record.docs)) <= require('../extension/course-search-index.js').LIMITS.courseBytes);
  h.search.destroy();
});

test('Clear forgets every saved course and stops reading; another tab clearing stops this one too', async () => {
  const h = setup();
  h.search.wake();
  await h.time.run(60000);
  assert.ok(Object.keys(h.store.data).some((k) => k.startsWith('reserve:search:')));
  await h.search.clear();
  assert.deepEqual(Object.keys(h.store.data).filter((k) => k.startsWith('reserve:search:')), []);
  assert.deepEqual(h.search.find('mitochondria', { courseId: '101', courses: h.context.courses }), []);
  const before = h.canvas.calls.length;
  await h.time.run(13 * 3600e3);
  assert.equal(h.canvas.calls.length, before, 'nothing is read again until the page is reloaded');
  h.search.destroy();
  const other = setup();
  other.search.wake();
  await other.time.run(1700);
  other.store.emit({ [KEY + ':list']: { oldValue: { v: 1, courses: {} } } });
  await other.time.run(60000);
  assert.equal(reads(other.canvas).length, 1);
  assert.equal(other.search.status().cleared, true);
  other.search.destroy();
});

test('saved records from another account, school or course are ignored', async () => {
  const bad = { [KEY + ':list']: { v: 1, courses: { 101: { bytes: 10, usedAt: 1, checkedAt: Date.parse('2026-12-06T11:00:00Z'), complete: true } } }, [KEY + ':c:101']: { v: 1, rev: 'z', origin: 'https://other-school.example', accountId: '7', courseId: '101', docs: [{ k: 'p:x', t: 'page', n: 'Planted', u: `${ORIGIN}/courses/101/pages/x`, x: 'planted words' }] } };
  const h = setup({ saved: bad, ctx: { courseId: 'all' } });
  h.search.wake();
  await h.time.run(10000);
  assert.deepEqual(h.search.find('planted', { courseId: 'all', courses: h.context.courses }), []);
  h.search.destroy();
});

// ---- the rows and the foot, in a very small DOM
function miniDOM() {
  class Node {
    constructor(tag) { this.tagName = tag.toUpperCase(); this.children = []; this.dataset = {}; this.parentElement = null; this.html = ''; this.listeners = {}; this.className = ''; }
    set innerHTML(v) { this.html = v; } get innerHTML() { return this.html; }
    get classList() { return { contains: (c) => this.className.split(/\s+/).includes(c) }; }
    get isConnected() { return true; }
    append(n) { n.parentElement = this; this.children.push(n); return n; }
    insertBefore(n, ref) { n.parentElement = this; const i = ref ? this.children.indexOf(ref) : -1; if (i < 0) this.children.push(n); else this.children.splice(i, 0, n); }
    remove() { if (this.parentElement) this.parentElement.children = this.parentElement.children.filter((x) => x !== this); this.parentElement = null; }
    get nextSibling() { const s = this.parentElement?.children; return s ? s[s.indexOf(this) + 1] || null : null; }
    addEventListener(k, fn) { (this.listeners[k] ??= []).push(fn); }
    querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
    querySelectorAll(sel) { const all = []; const walk = (n) => { for (const c of n.children) { if (sel === '[data-quick-index]' ? c.dataset.quickIndex !== undefined : sel === '.rd-quick-main' ? c.className.includes('rd-quick-main') : false) all.push(c); walk(c); } }; walk(this); return all; }
  }
  const document = { createElement: (t) => new Node(t) };
  Node.prototype.ownerDocument = document;
  return { document, Node };
}

test('decorate draws the hit rows (drawing, marked title and line, kind) and the foot with Clear', async () => {
  const h = setup();
  h.search.wake();
  await h.time.run(60000);
  const { document } = miniDOM();
  const panel = document.createElement('div'), list = panel.append(document.createElement('div'));
  const results = [{ id: 'assignment:1', label: 'Cell project', url: `${ORIGIN}/courses/101/assignments/1` }, ...h.search.find('mitochondria', { courseId: '101', courses: h.context.courses })];
  const group = list.append(document.createElement('div')); group.className = 'rd-quick-group';
  const rows = results.map((entry, i) => { const row = group.append(document.createElement('div')); row.dataset.quickIndex = String(i); const main = row.append(document.createElement('a')); main.className = 'rd-quick-main'; main.innerHTML = '<span>plain</span>'; return row; });
  h.search.decorate(list, results, 'mitochondria');
  assert.equal(rows[0].dataset.csHit, undefined); assert.equal(rows[0].children[0].innerHTML, '<span>plain</span>', "Quick open's own rows are left alone");
  assert.equal(rows[1].dataset.csHit, 'page');
  const html = rows[1].children[0].innerHTML;
  assert.match(html, /class="rd-quick-art cs-art"/);
  assert.match(html, /<strong>Cell notes<\/strong>/);
  assert.match(html, /<span class="cs-line">The <mark class="cs-mark">mitochondria<\/mark> makes energy\.<\/span>/);
  assert.match(html, /<span class="cs-kind">Page<\/span>/);
  assert.match(html, /Open in Canvas/);
  assert.doesNotMatch(html, /title=|<small/, 'no tooltip, no description');
  const foot = panel.children.find((n) => n.dataset.csFoot !== undefined);
  assert.ok(foot, 'the foot follows the list');
  assert.equal(panel.children.indexOf(foot), panel.children.indexOf(list) + 1);
  assert.match(foot.innerHTML, /Saved text/); assert.match(foot.innerHTML, /1 course/);
  assert.match(foot.innerHTML, /data-cs-clear[^>]*aria-label="Clear saved course text"[^>]*>.*<span>Clear<\/span>/s);
  // Clear from the foot: the button goes, so the search field takes the focus back
  let focused = 0; const field = { focus: () => { focused++; } };
  panel.querySelector = (s) => (s === '[data-ui-field="quick"]' ? field : null);
  foot.listeners.click[0]({ target: { closest: (s) => (s === '[data-cs-clear]' ? {} : null) } });
  assert.equal(focused, 1, 'the search field has the focus after Clear');
  await h.time.run(10);
  h.search.decorate(list, results, 'mitochondria');
  assert.match(foot.innerHTML, /Cleared/); assert.doesNotMatch(foot.innerHTML, /data-cs-clear/);
  // an empty query shows no foot unless a course is being read
  h.search.decorate(list, [], '');
  assert.ok(!panel.children.some((n) => n.dataset.csFoot !== undefined));
  h.search.destroy();
});

test('marked text is escaped around the marks', () => {
  assert.equal(S.marked('<b> & lab', [[6, 9]]), '&lt;b&gt; &amp; <mark class="cs-mark">lab</mark>');
  assert.equal(S.marked('lab', [[0, 99]]), 'lab', 'marks past the end are ignored');
});


test('Home, no course open: each shown course gets what is on hand, with no request at all', async () => {
  const h = setup({ ctx: { courseId: 'all', agentAssignments: [assignment(1, 'Cell project', '<p>Build a model of a plant cell.</p>'), { ...assignment(9, 'Treaty essay', '<p>Compare two treaties.</p>'), course_id: 202, html_url: `${ORIGIN}/courses/202/assignments/9` }] }, cached: false });
  h.search.wake();
  await h.time.run(120000);
  assert.equal(h.canvas.calls.length, 0, 'nothing is asked of Canvas');
  const rows = h.search.find('treaties', { courseId: 'all', courses: h.context.courses });
  assert.equal(rows.length, 1); assert.equal(rows[0].kind, 'Inside History'); assert.equal(rows[0].textHit.line, 'Compare two treaties.');
  assert.equal(h.search.find('plant', { courseId: 'all', courses: h.context.courses })[0].courseId, '101');
  const list = h.store.data[KEY + ':list'].courses;
  assert.deepEqual(Object.keys(list).sort(), ['101', '202']);
  assert.ok(Object.values(list).every((e) => !e.complete && !e.retryAt), 'a visit to the course later still reads it in full, at once');
  h.context.courseId = '101';
  await h.time.run(30000);
  assert.ok(reads(h.canvas).length >= 1, 'opening the course starts its full round');
  h.search.destroy();
});

test('a Materials list fetched without the course assignments on hand is not saved over the shared one', async () => {
  const h = setup({ cached: false, ctx: { agentAssignments: undefined } });
  await h.time.run(60000);
  assert.equal(h.canvas.calls.filter(([k]) => k === 'resources').length, 1);
  assert.equal(h.cacheWrites.length, 0);
  h.search.destroy();
  const home = setup({ cached: false });
  await home.time.run(60000);
  assert.equal(home.cacheWrites.length, 1, 'with the assignments on hand (Canvas Harness Home) it is saved for Materials too');
  home.search.destroy();
});

test('a save that fails stops reading for the visit instead of reading again and again', async () => {
  const h = setup();
  h.store.write = async () => { throw new Error('QUOTA_BYTES quota exceeded'); };
  await h.time.run(3600e3);
  assert.equal(reads(h.canvas).length, 0, 'the first save failed before any page was read');
  assert.equal(h.search.status().paused, true);
  h.search.destroy();
});

test('a course not opened for 30 days is forgotten', async () => {
  const stale = { [KEY + ':list']: { v: 1, courses: { 303: { bytes: 10, usedAt: Date.parse('2026-10-01'), checkedAt: 0, complete: true } } }, [KEY + ':c:303']: { v: 1, rev: 'r', origin: ORIGIN, accountId: '7', courseId: '303', docs: [{ k: 'p:a', t: 'page', n: 'Old', u: `${ORIGIN}/courses/303/pages/a`, x: 'forgotten words', c: '303' }], got: {} } };
  const h = setup({ saved: stale, ctx: { courseId: 'all', courses: [{ id: 303, name: 'Art' }] } });
  h.search.wake();
  await h.time.run(5000);
  assert.ok(!(KEY + ':c:303' in h.store.data));
  assert.deepEqual(h.search.find('forgotten', { courseId: 'all', courses: [{ id: 303 }] }), []);
  h.search.destroy();
});

test('no known Canvas address: nothing is taken and nothing starts', () => {
  const site = globalThis.ReserveSite;
  try {
    globalThis.ReserveSite = { ...site, origin: () => '' };
    assert.deepEqual(S.sourceDocs({ courseId: '101', assignments: [assignment(1, 'Cell project', '<p>Build a model.</p>')], raw: rawCatalog() }), []);
    assert.equal(S.canvasLink(`${ORIGIN}/courses/101/pages/x`, '101'), '');
    assert.equal(S.create({ store: { owner: { accountId: '7' } }, getContext: () => ({}), adapter: storage() }), null);
  } finally { globalThis.ReserveSite = site; }
});

// Course search needs Quick open & study tools (features.js): what the student gets when that is off.
test('with Quick open & study tools off, Course search is off too; its files alone start nothing', () => {
  const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
  const F = require('../extension/features.js'), had = globalThis.ReserveFeatures;
  try {
    globalThis.ReserveFeatures = F;
    const D = require('../extension/settings-dock.js');
    const full = F.resolve({ preset: 'full' });
    assert.ok(full.enabled.includes('course-search') && full.js.includes('course-search.js'), 'on in Full');
    assert.ok(full.js.indexOf('course-search.js') < full.js.indexOf('toolbox.js'), 'loaded before the toolbox that starts it');
    const off = F.resolve(D.toggleFeatures({ preset: 'full' }, 'tools', false));
    assert.ok(!off.enabled.includes('tools') && !off.enabled.includes('course-search'), 'switching tools off switches Course search off');
    assert.ok(!off.js.some((f) => f.startsWith('course-search')), 'and neither of its files loads');
    const back = F.resolve({ preset: 'custom', custom: ['dashboard', 'course-search'] });
    assert.ok(back.enabled.includes('tools'), 'a list naming Course search brings tools back with it');
    const lite = F.resolve({ preset: 'lite' });
    assert.ok(lite.enabled.includes('tools') && !lite.enabled.includes('course-search'), 'Lite keeps Quick open without it');
  } finally { if (had === undefined) delete globalThis.ReserveFeatures; else globalThis.ReserveFeatures = had; }
  // Its two files loaded without toolbox.js (a desk pane drops tools after the choice): no timer, request or storage.
  const used = [], trap = (name) => (...args) => { used.push(name); return 0; };
  const env = vm.createContext({ setTimeout: trap('setTimeout'), setInterval: trap('setInterval'), fetch: trap('fetch'), chrome: { storage: { local: { get: trap('get'), set: trap('set'), remove: trap('remove') }, onChanged: { addListener: trap('listen') } } }, navigator: {}, location: { href: ORIGIN + '/courses/101' } });
  for (const file of ['course-search-index.js', 'course-search.js']) vm.runInContext(fs.readFileSync(path.join(__dirname, '../extension', file), 'utf8'), env);
  assert.equal(typeof env.ReserveCourseSearch.create, 'function');
  assert.deepEqual(used, []);
  const callers = fs.readdirSync(path.join(__dirname, '../extension')).filter((f) => f.endsWith('.js') && !f.startsWith('course-search') && /ReserveCourseSearch\b/.test(fs.readFileSync(path.join(__dirname, '../extension', f), 'utf8')));
  assert.deepEqual(callers, ['toolbox.js'], 'only the toolbox starts it');
});
