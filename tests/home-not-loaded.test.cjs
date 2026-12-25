'use strict';
// Work that did not load is never called "nothing due": the greeting, Up next, the course list and the dock, Progress and
// Biscuit's cards say that it did not load, for as long as the notice above the page names the course.
const test = require('node:test'), assert = require('node:assert/strict');
const { fixture } = require('./dashboard-heading-fixture.cjs');
const B = require('../extension/home-bits.js');
const words = (node) => String(node?.textContent || '').replace(/\s+/g, ' ').trim();
const clear = B.GREETINGS.find((g) => g.id === 'clear').lines;
const failed = (id, name, extra = {}) => ({ courseId: id, courseName: name, code: '503', message: 'Canvas is busy.', ...extra });
const page = ({ errors, settings = {}, courseId = 'all', assignments = [], mode } = {}) => fixture({
  courseId, assignments, ...(mode ? { initialState: { mode } } : {}),
  setup({ snapshot, store }) {
    if (errors) Object.assign(snapshot, { partial: true, errors });
    Object.assign(store.get().settings, settings);
  },
});
const BOTH = [failed('10', 'Chemistry'), failed('20', 'History')];

test('every course failed on a first visit: Home says so, and offers Refresh', () => {
  const f = page({ errors: BOTH }), empty = f.container.querySelector('.rd-empty');
  assert.equal(words(empty.querySelector('h3')), 'Your work did not load.');
  assert.equal(words(empty.querySelector('p')), 'It is still in Canvas.');
  assert.ok(empty.querySelector('[data-rd-action="refresh"]'));
  assert.doesNotMatch(words(f.container), /Nothing due|Enjoy the quiet|None due|No open work/);
  assert.ok(!clear.some((line) => words(f.container).includes(line)), 'and the day is not called clear');
  assert.deepEqual([...f.container.querySelectorAll('.rd-rail-course .rd-rail-next')].map(words), ['Not loaded', 'Not loaded']);
});

test('one course failed: the rest is not proof of a free evening either', () => {
  const f = page({ errors: [failed('10', 'Chemistry')] });
  assert.equal(words(f.container.querySelector('.rd-empty h3')), 'Some of your work did not load.');
  assert.deepEqual([...f.container.querySelectorAll('.rd-rail-course .rd-rail-next')].map(words), ['Not loaded', 'No open work']);
  // in the course that loaded nothing is in doubt; in the other one it is
  assert.equal(words(page({ errors: [failed('10', 'Chemistry')], courseId: '20' }).container.querySelector('.rd-empty h3')), 'Nothing due in History today.');
  assert.equal(words(page({ errors: [failed('10', 'Chemistry')], courseId: '10' }).container.querySelector('.rd-empty h3')), 'Your work in Chemistry did not load.');
});

test('the dock’s cards say it too', () => {
  const f = page({ errors: [failed('20', 'History')], settings: { courseNavigation: 'dock', dockStyle: 'cards' } });
  assert.deepEqual([...f.container.querySelectorAll('.rd-dock-it .rd-dock-words small')].map(words), ['No data', 'None due', 'No data']);
});

test('all loaded, kept from the last look today, or refused by Canvas: the plain words stand', () => {
  for (const errors of [undefined, BOTH.map((e) => ({ ...e, kept: true, keptFrom: '2026-10-17T08:00:00Z' })), BOTH.map((e) => ({ ...e, code: '403' }))]) {
    const f = page({ errors });
    assert.equal(words(f.container.querySelector('.rd-empty h3')), 'Nothing due tonight.');
    assert.deepEqual([...f.container.querySelectorAll('.rd-rail-course .rd-rail-next')].map(words), ['No open work', 'No open work']);
  }
});

test('the greeting: a weekday with nothing due is clear only when everything loaded', () => {
  const noon = { hour: 12, weekday: 3 };
  assert.equal(B.variant(noon, { today: 0, overdue: 0 }), 'clear');
  assert.equal(B.variant(noon, { today: 0, overdue: 0, unsure: 1 }), 'midday');
});

test('Biscuit’s card about work carries the same remark, and only then', () => {
  const A = require('../extension/biscuit-answer.js');
  const none = (missed) => A.build({ action: 'none', message: 'Nothing is due today.', items: [], next: { action: 'none', fields: {} } }, { now: Date.UTC(2026, 11, 8, 21), timeZone: 'America/New_York', missed }, {}, { line: 'what is due today' });
  assert.deepEqual(none(7).notes.map((n) => n.text), ['7 courses did not load']);
  assert.deepEqual(none(1).notes.map((n) => n.text), ['One course did not load']);
  assert.deepEqual(none(0).notes, []);
});
