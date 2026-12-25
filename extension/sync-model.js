/*! Canvas Harness · The same plans on another computer, the rules · Original creator Flzsh · GPL-3.0-only. */
// What a student keeps here (plans, notes, done marks, saved materials, course names, GPA choices, review cards) as small
// records, each field with the time it was last changed. Two computers put their records together field by field: the newer
// change wins, whichever arrives first, twice or late, and a deletion is a change like any other. So both end the same, and
// nothing is lost unless something newer was written to the very same field. No browser here: sync-worker.js does the sending.
(function (root) {
  'use strict';
  const SCHEMA = 1, KEEP_DELETED = 90 * 24 * 3600, MARGIN = 30 * 24 * 3600, MAX_STAMP = 2 ** 40, EPOCH = Date.UTC(2026, 0, 1), PREFIX = 'chs1';
  const isRecord = v => v !== null && typeof v === 'object' && !Array.isArray(v);
  const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const seconds = ms => Math.max(1, Math.floor((ms - EPOCH) / 1000));
  // one text for one value, whatever the order its keys were written in
  function text(v) {
    if (Array.isArray(v)) return '[' + v.map(x => text(x === undefined ? null : x)).join(',') + ']';
    if (!isRecord(v)) return JSON.stringify(v === undefined ? null : v);
    return '{' + Object.keys(v).filter(k => v[k] !== undefined).sort().map(k => JSON.stringify(k) + ':' + text(v[k])).join(',') + '}';
  }
  const same = (a, b) => a === b || text(a) === text(b);

  // ---- the student's data as records: { 'kind:id': { field: value } } ----
  const TASK = {
    pinned: false, checkedOff: false, progress: 'not-started', notes: '', estimate: 0, plannedDate: '', plannedTime: '',
    checklist: [], doneReason: '', priority: '', repeatLog: [], repeatFrom: '',
  };
  const OPTIONAL = new Set(['plannedTime', 'doneReason', 'priority', 'repeatLog', 'repeatFrom']);
  const OWN = ['name', 'courseId', 'dueAt', 'createdAt', 'source', 'repeat'];
  const CARD = ['c', 'f', 'b', 'two', 'added', 'paused', 's'];
  // (a value every computer starts with is no choice of the student's: it is not a record, so it can win over nobody's own)
  const DECK = { newPerDay: 10, maxReviews: 100 };
  const gpaStart = () => root.CanvasHarnessGPA?.defaults?.() || {};
  const taskId = id => /^(\d{1,20}|quiz-\d{1,20}|local-[\w-]{1,80})$/.test(id), courseId = id => /^\d{1,20}$/.test(id);

  // the steps of a checklist, each known by its words (and its turn, where two say the same): a tick is a field of its own
  function stepKeys(rows) {
    const seen = new Map();
    return rows.map(([, words]) => { const h = hash(words).toString(36), n = seen.get(h) || 0; seen.set(h, n + 1); return '/' + h + (n ? '.' + n : ''); });
  }
  function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

  const KEY = new RegExp('^(t:(\\d{1,20}|quiz-\\d{1,20}|local-[\\w-]{1,80})|m:\\d{1,20}|p:\\d{1,20}:[^]{1,200}|c:(all|\\d{1,20})|g:(gpa|try)'
    + '|d:rc-[\\w-]{4,60}|e:(set|test|log))$');
  function records(data) {
    const out = {}, put = (key, field, value) => { if (KEY.test(key)) (out[key] = out[key] || {})[field] = value; };
    for (const [id, item] of Object.entries(data.tasks || {})) {
      if (!taskId(id)) continue;
      for (const f of Object.keys(TASK)) if (f !== 'checklist' && item[f] !== undefined && !same(item[f], TASK[f])) put('t:' + id, f, item[f]);
      if (!(item.checklist || []).length) continue;
      const rows = item.checklist.map(x => [x.id, String(x.text ?? '')]), keys = stepKeys(rows);
      put('t:' + id, 'checklist', rows); keys.forEach((k, i) => { if (item.checklist[i].done) put('t:' + id, k, true); });
    }
    for (const item of data.customTasks || []) {
      if (!taskId(item.id)) continue;
      for (const f of OWN) if (item[f] !== undefined && item[f] !== null) put('t:' + item.id, '+' + f, item[f]);
    }
    for (const [course, row] of Object.entries(data.moduleProgress || {})) {
      if (!courseId(course)) continue;
      for (const [item, mark] of Object.entries(row.marks || {})) put('m:' + course, item, mark);
      if (row.hideFinished) put('m:' + course, 'hide', true);
    }
    for (const pin of data.resourcePins || []) put('p:' + pin.courseId + ':' + pin.id, 'v', pin);
    const s = data.settings || {};
    if ((s.courseOrder || []).length) put('c:all', 'order', s.courseOrder);
    for (const id of s.hiddenCourses || []) if (courseId(id)) put('c:' + id, 'seen', 'hidden');
    for (const id of s.shownCourses || []) if (courseId(id)) put('c:' + id, 'seen', 'shown');
    for (const [id, pref] of Object.entries(s.coursePrefs || {})) {
      if (courseId(id) && pref.name) put('c:' + id, 'name', pref.name);
      if (courseId(id) && pref.color) put('c:' + id, 'color', pref.color);
    }
    const start = gpaStart();
    for (const [f, v] of Object.entries(data.gpa || {})) if (f !== 'version' && f !== 'courses' && !same(v, start[f])) put('g:gpa', f, v);
    for (const [id, v] of Object.entries(data.gpa?.courses || {})) put('g:gpa', '#' + id, v);
    for (const [id, list] of Object.entries(data.gradeImpact?.pretend || {})) if (courseId(id)) put('g:try', id, list);
    const deck = s.reviewDecks;
    for (const card of deck?.cards || []) for (const f of CARD) if (card[f] !== undefined) put('d:' + card.id, f, card[f]);
    for (const [f, v] of Object.entries(deck?.settings || {})) if (!same(v, DECK[f])) put('e:set', f, v);
    for (const [f, v] of Object.entries(deck?.testDates || {})) put('e:test', f, v);
    for (const day of deck?.log || []) put('e:log', day.d, day);
    return out;
  }
  // a field this version knows. Another one, from a newer version, is carried along and never called deleted.
  function known(key, field) {
    const kind = key[0];
    if (kind === 't') return field[0] === '/' || field[0] === '+' ? field[0] === '/' || OWN.includes(field.slice(1)) : own(TASK, field);
    if (kind === 'd') return CARD.includes(field);
    if (kind === 'c') return ['order', 'seen', 'name', 'color'].includes(field);
    return kind === 'm' || kind === 'p' || kind === 'g' || kind === 'e';
  }

  // ---- the kept copy: { key: { f: { field: [value, stamp, flag] }, x: stamp of its deletion, r: when that was last said again } } ----
  // flag 1: the field was taken away. flag 2: a newer value too long to send stays at the computer it was written on; the value
  // kept beside it is what stands here. Only a task of the student's own, a saved material and a card can be deleted whole (x);
  // anything else (an assignment's plans, a course's marks, the GPA choices) loses single fields.
  const GONE = 1, HELD = 2;
  const whole = key => key.startsWith('t:local-') || key[0] === 'p' || key[0] === 'd';
  const alive = rec => Object.values(rec.f).some(v => v[2] !== GONE && (!rec.x || v[1] > rec.x));
  const newest = rec => Math.max(rec.x || 0, ...Object.values(rec.f).map(v => v[1]));

  // What stood in the student's data when this computer last looked: what the kept copy says, but for the gaps. A gap is what the
  // data could not show (no room for one more, a field of a newer version, only half of it came yet): { key: null for the whole,
  // or { field: [what stood there] } }. So a gap is never taken for something the student did.
  const usual = (key, name, v) => key[0] === 't' && own(TASK, name) && same(v, TASK[name]);
  function stood(key, rec, gap) {
    const out = {}; if (gap === null) return out;
    if (rec && (!rec.x || alive(rec))) {
      for (const [n, v] of Object.entries(rec.f)) if (v[2] !== GONE && !(v[2] === HELD && v[0] === null) && !usual(key, n, v[0])) out[n] = v[0];
    }
    for (const [n, v] of Object.entries(gap || {})) { if (v.length) out[n] = v[0]; else delete out[n]; }
    return out;
  }
  function gaps(doc, data) {
    const here = records(data), out = {};
    for (const key of new Set([...Object.keys(doc), ...Object.keys(here)])) {
      const was = stood(key, doc[key]), is = here[key] || {};
      const names = Object.keys({ ...was, ...is }).filter(n => !same(was[n], is[n]) || own(was, n) !== own(is, n));
      if (names.length) out[key] = whole(key) && !here[key] ? null : Object.fromEntries(names.map(n => [n, own(is, n) ? [is[n]] : []]));
    }
    return Object.keys(out).length ? out : null;
  }

  // What changed here since then gets this moment's stamp (or one later than the field's last, should this computer's clock be
  // behind). The very first time nothing has a time yet: those fields get 0, older than any real change. keep: the extension was
  // changed for another version since: what is missing now may be what that version did not know, so nothing counts as taken
  // away this once, and it comes back from the kept copy.
  function observe(doc, data, nowMs, { keep = false, gap = null } = {}) {
    const now = seconds(nowMs), first = !doc, before = doc || {}, here = records(data), out = { ...before }; let changed = first;
    for (const key of new Set([...Object.keys(here), ...Object.keys(before)])) {
      const rec = before[key], was = stood(key, rec, gap?.[key]), is = here[key] || {}, f = { ...rec?.f }; let touched = false;
      const later = n => Math.max(now, (f[n]?.[1] || 0) + 1, (rec?.x || 0) + 1);
      if (whole(key) && !here[key]) {
        if (!keep && Object.keys(was).length) { out[key] = { f: {}, x: Math.max(now, newest(rec) + 1) }; changed = true; }
        continue;
      }
      for (const n of Object.keys(is)) if (!own(was, n) || !same(was[n], is[n])) { f[n] = [is[n], first ? 0 : later(n)]; touched = true; }
      for (const n of Object.keys(was)) {
        if (keep || own(is, n) || !known(key, n)) continue;
        // (a task's field set back to its plain value is a value, not a gap: "not started" must win over an older "done")
        f[n] = key[0] === 't' && own(TASK, n) ? [TASK[n], later(n)] : [null, later(n), GONE]; touched = true;
      }
      if (touched) { out[key] = { ...rec, f }; changed = true; }
    }
    return changed ? out : before;
  }

  // How much a value says: nothing, begun, a choice. Of two values with the same time (both from before sync began) the one that
  // says more stands, and the same answer on every computer. Two notes are both kept, and so are the steps of two checklists.
  const plainness = v => (v === null || v === '' || v === false || v === 0 || v === 'not-started' || Array.isArray(v) && !v.length ? 0
    : v === 'in-progress' || v === 'opened' ? 1 : 2);
  function notes(low, high) {
    const blocks = v => v.split(/\n{2,}/).map(b => b.trim()).filter(Boolean), base = blocks(low), more = blocks(high).filter(b => !base.includes(b));
    if (!more.length) return low; if (blocks(low).every(b => blocks(high).includes(b))) return high;
    const both = [low.trimEnd(), ...more].join('\n\n'); return both.length > 20000 ? high : both;
  }
  function steps(low, high) {
    const a = stepKeys(low), b = stepKeys(high), covers = (p, q) => q.every(k => p.includes(k));
    if (covers(a, b)) return low; if (covers(b, a)) return high;
    const ids = new Set(low.map(x => x[0])), more = high.filter((x, i) => !a.includes(b[i])).map(([id, words]) => {
      while (ids.has(id)) id += '-'; ids.add(id); return [id, words];
    });
    return low.concat(more).slice(0, 100);
  }
  const JOINED = { notes, checklist: steps };
  function settle(name, a, b) {
    const rank = v => (v[2] === GONE ? 0 : v[2] === HELD ? v[0] === null ? 1 : 2 : 3);
    if (rank(a) !== rank(b)) {
      const [more, less] = rank(a) > rank(b) ? [a, b] : [b, a];
      // (a long note arrives after all, and what stood here was never sent: both stay)
      return name === 'notes' && more[1] <= 1 && !more[2] && less[2] === HELD && less[0] ? [notes(...[more[0], less[0]].sort()), more[1]] : more;
    }
    if (a[2] || same(a[0], b[0])) return a;
    const p = plainness(a[0]), q = plainness(b[0]); if (p !== q) return p > q ? a : b;
    const [low, high] = text(a[0]) < text(b[0]) ? [a, b] : [b, a];
    return a[1] <= 1 && own(JOINED, name) ? [JOINED[name](low[0], high[0]), a[1]] : high;
  }
  function later(newer, older) { return newer[2] === HELD && newer[0] === null && older[2] !== GONE ? [older[0], newer[1], HELD] : newer; }
  function mergeRecord(a, b) {
    if (!a) return b; if (!b) return a;
    const x = Math.max(a.x || 0, b.x || 0), r = Math.max(a.r || 0, b.r || 0), f = {};
    for (const name of new Set([...Object.keys(a.f), ...Object.keys(b.f)])) {
      const p = a.f[name], q = b.f[name];
      const v = !p ? q : !q ? p : p[1] === q[1] ? settle(name, p, q) : p[1] > q[1] ? later(p, q) : later(q, p);
      if (!x || v[1] > x) f[name] = v;
    }
    return { f, ...(x ? { x } : {}), ...(r ? { r } : {}) };
  }
  function merge(a, b) {
    const out = { ...a };
    for (const [key, rec] of Object.entries(b)) { const next = mergeRecord(own(a, key) ? a[key] : null, rec); if (!same(next, out[key])) out[key] = next; }
    return out;
  }
  // The first meeting of this computer with what the others keep. What stands here has no time yet, theirs has one, so theirs
  // stands, but nothing is taken away: a task deleted there is kept, a note or a checklist that differs is put together with
  // theirs, and what says more here stays (done over in progress; a day, an estimate, a due date over none) and counts from now.
  function join(here, there, nowMs) {
    const now = seconds(nowMs), out = merge(here, there);
    for (const [key, rec] of Object.entries(here)) {
      const next = out[key], f = { ...next.f }, x = next.x || 0; let touched = false;
      if (x) for (const [n, v] of Object.entries(rec.f)) if (!v[2] && !f[n]) { f[n] = [v[0], Math.max(now, x + 1)]; touched = true; }
      for (const [n, mine] of Object.entries(rec.f)) {
        // (a time goes with its day)
        if (n === 'plannedTime' && !same(f.plannedDate?.[0], rec.f.plannedDate?.[0])) {
          if (same(f[n], mine)) { f[n] = [TASK[n], now]; touched = true; } continue;
        }
        const got = f[n]; if (mine[2] || !got || got[2] === HELD || same(got[0], mine[0])) continue;
        const says = plainness(mine[0]), over = says && key[0] === 't' && own(JOINED, n) && plainness(got[0]);
        const both = over ? JOINED[n](...(text(got[0]) < text(mine[0]) ? [got[0], mine[0]] : [mine[0], got[0]]))
          : says > plainness(got[0]) ? mine[0] : got[0];
        if (!same(both, got[0])) { f[n] = [both, Math.max(now, got[1] + 1)]; touched = true; }
      }
      if (touched) out[key] = { ...next, f };
    }
    return out;
  }

  // Every later meeting. A task deleted there and edited here afterwards stays, and stays whole: what was not edited is older
  // than the deletion and would be lost, so it counts from just after it. Deletions are sent for 90 days; a computer that was
  // away for longer still brings the thing back, and the one that knows better says so once more (r), without a newer time.
  function meet(here, there, nowMs) {
    const now = seconds(nowMs), out = merge(here, there);
    for (const [key, rec] of Object.entries(there)) {
      const had = here[key], old = at => now - Math.max(at, out[key].r || 0) > KEEP_DELETED; let next = out[key];
      if (had && next.x && next.x !== had.x && Object.values(had.f).some(v => v[1] > next.x)) {
        const lost = Object.entries(had.f).filter(([n, v]) => v[2] !== GONE && !next.f[n]).map(([n, v]) => [n, [v[0], next.x + 1, ...v.slice(2)]]);
        if (lost.length) next = { ...next, f: { ...next.f, ...Object.fromEntries(lost) } };
      }
      const back = next.x && old(next.x) && !alive(next) && alive(rec);
      if (back || Object.entries(next.f).some(([n, v]) => v[2] === GONE && old(v[1]) && rec.f[n] && rec.f[n][2] !== GONE)) next = { ...next, r: now };
      out[key] = next;
    }
    return out;
  }

  // ---- back into the student's data. Only what the records speak of is touched; anything else stays as it is. ----
  const LOG_DAYS = 120;
  const value = (rec, name) => (rec.f[name] && !rec.f[name][2] ? rec.f[name][0] : undefined);
  const logDays = rec => Object.keys(rec.f).filter(n => value(rec, n)).sort().slice(-LOG_DAYS);
  // (enough of it to make the thing? What was edited here after it was deleted there comes whole with this computer's next turn)
  const made = (key, rec) => (key[0] === 'p' ? value(rec, 'v') : key[0] === 'd' ? value(rec, 'c') && value(rec, 'f')
    : value(rec, '+name') && value(rec, '+courseId'));
  function apply(data, doc) {
    const now = records(data), wanted = {}; let differs = false;
    for (const [key, rec] of Object.entries(doc)) {
      if (!whole(key)) wanted[key] = rec;
      else if (!alive(rec)) { if (now[key]) { wanted[key] = null; differs = true; } } else if (made(key, rec)) wanted[key] = rec;
    }
    for (const [key, rec] of Object.entries(wanted)) {
      if (differs) break; const here = now[key] || {}, days = key === 'e:log' && new Set(logDays(rec));
      const names = Object.keys(rec.f).filter(n => known(key, n) && rec.f[n][2] !== HELD && (!days || days.has(n) || rec.f[n][2]));
      differs = names.some(n => !same(here[n], value(rec, n)) && !(!own(here, n) && usual(key, n, value(rec, n))))
        || !!rec.x && Object.keys(here).some(n => !own(rec.f, n));
    }
    if (!differs) return data;
    const out = {
      ...data, tasks: { ...data.tasks }, customTasks: [...(data.customTasks || [])], resourcePins: [...(data.resourcePins || [])],
      moduleProgress: { ...data.moduleProgress }, settings: { ...data.settings },
      gradeImpact: { ...data.gradeImpact, pretend: { ...data.gradeImpact?.pretend } },
    };
    const s = out.settings; s.coursePrefs = { ...s.coursePrefs }; let deck = null;
    const cards = () => (deck = deck || { version: 1, settings: {}, testDates: {}, log: [], ...s.reviewDecks, cards: [...(s.reviewDecks?.cards || [])] });
    const list = (rows, at, row) => { if (row) { if (at < 0) rows.push(row); else rows[at] = row; } else if (at >= 0) rows.splice(at, 1); };
    for (const [key, rec] of Object.entries(wanted)) {
      const kind = key[0], id = key.slice(2);
      if (kind === 't') {
        const mine = whole(key), at = mine ? out.customTasks.findIndex(t => t.id === id) : -1;
        if (!rec) { list(out.customTasks, at, null); delete out.tasks[id]; continue; }
        // (deleted once and written again: made anew from what was written then)
        const again = mine && !!rec.x;
        if (mine) {
          const task = { ...(at < 0 || again ? { id, name: '', courseId: 'personal', dueAt: null, createdAt: null } : out.customTasks[at]) };
          for (const f of OWN) {
            if (!rec.f['+' + f]) continue;
            const v = value(rec, '+' + f);
            if (v !== undefined) task[f] = v; else if (f === 'source' || f === 'repeat') delete task[f]; else task[f] = null;
          }
          list(out.customTasks, at, task);
        }
        // (a note that is too long to come: what stood here stays)
        const held = rec.f.notes?.[2] === HELD && rec.f.notes[0], item = { ...(!again ? out.tasks[id] : held ? { notes: held } : {}) };
        let any = own(out.tasks, id);
        for (const f of Object.keys(TASK)) {
          const v = value(rec, f); if (v === undefined || f === 'checklist') continue; any = true;
          if (OPTIONAL.has(f) && same(v, TASK[f])) delete item[f]; else item[f] = v;
        }
        const rows = value(rec, 'checklist') || (item.checklist || []).map(x => [x.id, String(x.text ?? '')]);
        if (rows.length || item.checklist?.length) {
          const keys = stepKeys(rows), ticked = new Set((item.checklist || []).filter(x => x.done).map(x => x.id)); any = true;
          const done = (k, step) => (rec.f[k] ? value(rec, k) === true : !again && ticked.has(step));
          item.checklist = rows.map(([step, words], i) => ({ id: step, text: words, done: done(keys[i], step) }));
        }
        if (any) out.tasks[id] = item;
      } else if (kind === 'm') {
        const row = { marks: { ...out.moduleProgress[id]?.marks }, hideFinished: out.moduleProgress[id]?.hideFinished === true };
        for (const n of Object.keys(rec.f)) {
          const v = value(rec, n);
          if (n === 'hide') row.hideFinished = v === true; else if (v === undefined) delete row.marks[n]; else row.marks[n] = v;
        }
        out.moduleProgress[id] = row;
      } else if (kind === 'p') {
        list(out.resourcePins, out.resourcePins.findIndex(p => p.courseId + ':' + p.id === id), rec ? value(rec, 'v') : null);
      } else if (kind === 'c') {
        if (rec.f.order) s.courseOrder = value(rec, 'order') || [];
        if (rec.f.seen) {
          const seen = value(rec, 'seen');
          s.hiddenCourses = (s.hiddenCourses || []).filter(c => c !== id).concat(seen === 'hidden' ? [id] : []);
          s.shownCourses = (s.shownCourses || []).filter(c => c !== id).concat(seen === 'shown' ? [id] : []);
        }
        const pref = { ...s.coursePrefs[id] }; let any = own(s.coursePrefs, id);
        for (const f of ['name', 'color']) if (rec.f[f]) { const v = value(rec, f); if (v || any) { pref[f] = v || ''; any = true; } }
        if (any) s.coursePrefs[id] = pref;
      } else if (kind === 'g') {
        if (id === 'gpa') out.gpa = { version: 1, ...out.gpa, courses: { ...out.gpa?.courses } };
        for (const n of Object.keys(rec.f)) {
          const v = value(rec, n), at = n[0] === '#' ? n.slice(1) : n;
          const target = id !== 'gpa' ? out.gradeImpact.pretend : n[0] === '#' ? out.gpa.courses : out.gpa;
          if (v !== undefined) target[at] = v; else delete target[at];
        }
      } else if (kind === 'd') {
        const at = cards().cards.findIndex(c => c.id === id); let row = null;
        if (rec) {
          row = { id, ...(at < 0 || rec.x ? {} : deck.cards[at]) };
          for (const f of CARD) { const v = value(rec, f); if (v !== undefined) row[f] = v; }
        }
        list(deck.cards, at, row);
      } else if (kind === 'e') {
        cards(); deck.settings = { ...deck.settings }; deck.testDates = { ...deck.testDates };
        if (id === 'log') {
          const days = deck.log.filter(day => !rec.f[day.d]).concat(logDays(rec).map(n => value(rec, n)));
          deck.log = days.sort((a, b) => (a.d < b.d ? -1 : 1)).slice(-LOG_DAYS);
          continue;
        }
        const target = id === 'set' ? deck.settings : deck.testDates;
        for (const n of Object.keys(rec.f)) { const v = value(rec, n); if (v === undefined) delete target[n]; else target[n] = v; }
      }
    }
    if (deck) s.reviewDecks = deck;
    return out;
  }

  // ---- the parts that are sent: each a whole of its own, so nothing ever arrives in halves ----
  const TASK_PARTS = 16, CARD_PARTS = 8, MARK_PARTS = 4;
  function part(key) {
    if (key[0] === 't') return 't' + hash(key) % TASK_PARTS;
    if (key[0] === 'd') return 'd' + hash(key) % CARD_PARTS;
    if (key[0] === 'm') return 'm' + hash(key) % MARK_PARTS;
    return key[0];
  }
  // A record as it travels: one stamp for the whole, and a field's own only where it differs. n: taken away; l: too long, it stays
  // where it was written. A deletion is sent for 90 days. One that stands there already (seen) stays a month longer: two
  // computers whose clocks differ would otherwise put it there and take it away in turns.
  function pack(key, rec, now, seen) {
    const kept = (at, was) => now - Math.max(at, rec.r || 0) <= KEEP_DELETED + (was ? MARGIN : 0);
    if (rec.x && !alive(rec) && !kept(rec.x, seen?.x)) return null;
    const out = {}, counts = new Map(), days = key === 'e:log' ? new Set(logDays(rec)) : null;
    const names = Object.keys(rec.f).filter(n => (rec.f[n][2] === GONE ? kept(rec.f[n][1], seen?.f[n]?.[2] === GONE) : !days || days.has(n))).sort();
    for (const n of names) counts.set(rec.f[n][1], (counts.get(rec.f[n][1]) || 0) + 1);
    const most = [...counts].sort((a, b) => b[1] - a[1] || b[0] - a[0])[0]?.[0] || 0, put = (box, n, v) => { (out[box] = out[box] || {})[n] = v; };
    for (const n of names) {
      const v = rec.f[n];
      if (v[2]) put(v[2] === GONE ? 'n' : 'l', n, v[1]); else { put('v', n, v[0]); if (v[1] !== most) put('w', n, v[1]); }
    }
    if (!names.length && !rec.x) return null;
    if (most) out.u = most; if (rec.x) out.x = rec.x; if (rec.r && (rec.x || out.n)) out.r = rec.r; return out;
  }
  function unpack(row) {
    const f = {}, box = v => Object.entries(isRecord(v) ? v : {}), stamp = v => (Number.isSafeInteger(v) && v >= 0 && v < MAX_STAMP ? v : 0);
    const u = stamp(row.u);
    for (const [n, v] of box(row.v)) f[n] = [v, isRecord(row.w) && own(row.w, n) ? stamp(row.w[n]) : u];
    for (const [n, at] of box(row.n)) f[n] = [null, stamp(at), GONE];
    for (const [n, at] of box(row.l)) f[n] = [null, stamp(at), HELD];
    return { f, ...(stamp(row.x) ? { x: stamp(row.x) } : {}), ...(stamp(row.r) ? { r: stamp(row.r) } : {}) };
  }
  // A note too long for its part: in the packed row the long value gives way to its mark. Its stamp, or 1 where it had none yet
  // (then hold() gives the kept copy the same).
  function shorten(row, name) {
    const at = Math.max(1, row.w?.[name] ?? row.u ?? 0), v = { ...row.v }, w = { ...row.w }; delete v[name]; delete w[name];
    const out = { ...row, v, w, l: { ...row.l, [name]: at } }; if (!Object.keys(w).length) delete out.w; if (!Object.keys(v).length) delete out.v; return out;
  }
  const hold = (doc, key, name) => (doc[key].f[name][1] ? doc : { ...doc, [key]: { ...doc[key], f: { ...doc[key].f, [name]: [doc[key].f[name][0], 1] } } });
  function split(doc, nowMs, there = {}) {
    const now = seconds(nowMs), out = {};
    for (const key of Object.keys(doc).sort()) {
      const row = pack(key, doc[key], now, there[key]); if (row) (out[part(key)] = out[part(key)] || {})[key] = row;
    }
    return out;
  }
  // (what another computer sent is read as carefully as a backup: only keys and stamps of the right shape are taken. A time ahead
  //  of this computer's own is left as it is: whatever is changed here next gets a later one.)
  function readPart(rows) {
    const out = {};
    for (const [key, row] of Object.entries(isRecord(rows) ? rows : {})) {
      if (!KEY.test(key) || !isRecord(row)) continue;
      const rec = unpack(row); for (const n of ['__proto__', 'constructor', 'prototype']) if (own(rec.f, n)) delete rec.f[n];
      if (!whole(key)) delete rec.x;
      const rows = rec.f.checklist?.[0];
      if (rows && !(Array.isArray(rows) && rows.every(x => Array.isArray(x) && typeof x[1] === 'string'))) delete rec.f.checklist;
      if (rec.f.notes && !rec.f.notes[2] && typeof rec.f.notes[0] !== 'string') delete rec.f.notes;
      out[key] = rec;
    }
    return out;
  }
  const partKey = (account, name) => `${PREFIX}:${account}:${name}`;
  const account = (origin, id) => (hash(origin + '|' + id).toString(36) + hash(id + '|' + origin + '|2').toString(36));

  const api = {
    SCHEMA, PREFIX, records, observe, gaps, merge, join, meet, apply, split, readPart, shorten, hold, part, partKey, account, alive, text, same, seconds,
  };
  root.ReserveSyncModel = Object.freeze(api);
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(globalThis);
