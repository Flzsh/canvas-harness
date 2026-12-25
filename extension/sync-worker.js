/*! Canvas Harness · The same plans on another computer, the sending · Original creator Flzsh · GPL-3.0-only. */
// Off until the student turns it on. Then what sync-model.js names (plans, notes, done marks, saved materials, course names,
// GPA choices, review cards) is kept in the browser's own sync storage, which the browser carries between the computers signed
// in to the same browser account. Nothing goes anywhere else, and nothing is asked of Canvas. A save on this computer never
// waits for this and never fails because of it: the worker looks after a change has been saved.
(function (root) {
  'use strict';
  const M = root.ReserveSyncModel || (typeof module === 'object' && module.exports ? require('./sync-model.js') : null);
  if (!M) return;
  const FLAG = 'reserve:sync', ALARM = 'ch-sync', RECORD = /^reserve:v1:(https:\/\/[\w.-]+):(\d{1,20})$/;
  const ITEM = 8192, TOTAL = 102400 - 2048, DAY = 24 * 3600e3, SOON = 5000, ORDER = ['t', 'c', 'm', 'g', 'e', 'p', 'd'];
  const KINDS = { t: 'plans', c: 'courses', m: 'marks', g: 'grades', e: 'cards', p: 'materials', d: 'cards' };

  // ---- a part as text: squeezed (a year of plans fits then), and back ----
  async function through(stream, bytes) {
    const reader = new Blob([bytes]).stream().pipeThrough(stream).getReader(), out = []; let size = 0;
    for (;;) {
      const { done, value } = await reader.read(); if (done) break;
      size += value.length; if (size > 4e6) throw Error('part too large'); out.push(value);
    }
    const all = new Uint8Array(size); let at = 0; for (const c of out) { all.set(c, at); at += c.length; } return all;
  }
  async function squeeze(text) {
    const bytes = await through(new CompressionStream('deflate-raw'), new TextEncoder().encode(text)); let s = '';
    for (let i = 0; i < bytes.length; i += 4096) s += String.fromCharCode(...bytes.subarray(i, i + 4096));
    return btoa(s);
  }
  async function open(packed) {
    const bytes = Uint8Array.from(atob(packed), c => c.charCodeAt(0));
    return JSON.parse(new TextDecoder().decode(await through(new DecompressionStream('deflate-raw'), bytes)));
  }
  const sizeOf = (key, value) => new TextEncoder().encode(JSON.stringify(value)).length + key.length;

  function create({
    chrome = root.chrome, now = () => Date.now(), writes = () => root.ReserveAccountWrites, storage = () => root.ReserveStorage,
    timer = (fn, ms) => setTimeout(fn, ms), random = () => root.crypto.randomUUID().slice(0, 8), machine = () => root.navigator,
  } = {}) {
    const local = () => chrome.storage.local, shared = () => chrome.storage.sync, waiting = new Map(); let flagTurn = Promise.resolve();
    const read = async key => (await local().get(key))[key];
    const flag = async () => { const f = await read(FLAG); return f && typeof f === 'object' && f.on === true && typeof f.device === 'string' ? f : null; };
    // (one after the other: a line written while the switch is being turned off must not turn it on again)
    const alone = fn => { const mine = flagTurn.catch(() => {}).then(fn); flagTurn = mine; return mine; };
    const note = change => alone(async () => {
      const f = await flag(); if (f && Object.entries(change).some(([k, v]) => !M.same(f[k], v))) await local().set({ [FLAG]: { ...f, ...change } });
    });
    const accountOf = key => { const m = RECORD.exec(key); return m && M.account(m[1], m[2]); };
    // the name the other computers show for this one: what kind of computer and browser it is, nothing about the person
    function machineName() {
      const n = machine(), ua = String(n?.userAgent || ''), told = n?.userAgentData?.platform;
      const os = told || (/CrOS/.test(ua) ? 'Chrome OS' : /Mac/.test(ua) ? 'macOS' : /Windows/.test(ua) ? 'Windows' : /Linux/.test(ua) ? 'Linux' : '');
      const kind = { 'Chrome OS': 'Chromebook', 'Chromium OS': 'Chromebook', macOS: 'Mac' }[os] || os || 'Computer';
      return `${kind} · ${/Edg\//.test(ua) ? 'Edge' : /Firefox\//.test(ua) ? 'Firefox' : 'Chrome'}`;
    }

    // A part that is too big for one key leaves its longest notes on this computer, until it fits. A mark in their place says so.
    async function fit(key, rows, after) {
      const own = { ...rows }, held = [];
      for (;;) {
        const value = { s: M.SCHEMA, z: await squeeze(M.text(own)), ...(after ? { o: after } : {}) };
        if (sizeOf(key, value) <= ITEM) return { value, held, rows: own };
        const long = Object.keys(own).filter(k => typeof own[k].v?.notes === 'string' && own[k].v.notes.length > 200)
          .sort((a, b) => own[b].v.notes.length - own[a].v.notes.length || (a < b ? -1 : 1))[0];
        if (!long) return { value: null, held, rows: own };
        own[long] = M.shorten(own[long], 'notes'); held.push(long);
      }
    }
    // the student's data as a backup would take it, or null
    function sound(data) {
      const s = storage(); if (!s?.validateBackup) return data;
      try { return s.validateBackup({ format: 'reserve-backup', version: 1, data }); } catch { return null; }
    }
    // What came in put into this computer's data. Should a backup not take the whole of it (a value of the wrong kind, one more
    // than there is room for), it is tried half by half, deletions first, and only the records that do not fit are left out.
    function bring(raw, doc) {
      const next = M.apply(raw, doc); if (next === raw) return raw;
      let good = sound(next);
      if (!good) {
        const add = keys => {
          const some = sound(M.apply(good, Object.fromEntries(keys.map(k => [k, doc[k]])))); if (some) { good = some; return; }
          const half = keys.length >> 1; if (half) { add(keys.slice(0, half)); add(keys.slice(half)); }
        };
        good = raw; add(Object.keys(M.gaps(doc, raw) || {}).filter(k => doc[k]).sort((a, b) => M.alive(doc[a]) - M.alive(doc[b])));
      }
      return M.same(good, raw) ? raw : good;
    }
    const version = () => chrome.runtime.getManifest?.().version || '';
    const keep = (docKey, saved, doc, data) => { const gap = M.gaps(doc, data); return { [docKey]: { ...saved, v: 1, ver: version(), doc, gap } }; };
    // A change made on this computer gets its time now, not when its turn to be sent comes.
    async function look(key) {
      const id = accountOf(key); if (!id || !await flag()) return;
      await writes().run(key, async () => {
        const docKey = `${FLAG}:${id}`, saved = await read(docKey), raw = await read(key);
        if (!raw || saved?.v !== 1 || saved.ver !== version() || !await flag()) return;
        const doc = M.observe(saved.doc, raw, now(), { gap: saved.gap }); if (doc !== saved.doc) await local().set(keep(docKey, saved, doc, raw));
      });
    }

    // The extension was just changed for another version (from: the one before). What stands here is put beside what was kept at
    // once, before the student changes anything: so the first thing deleted after an update is a deletion. On this computer
    // only, and also where the switch is off.
    async function met(key, from) {
      const docKey = `${FLAG}:${accountOf(key)}`;
      await writes().run(key, async () => {
        const saved = await read(docKey), raw = await read(key); if (!raw || saved?.v !== 1 || saved.ver === version() && (!from || from === saved.ver)) return;
        await local().set(keep(docKey, saved, M.observe(saved.doc, raw, now(), { keep: true, gap: saved.gap }), raw));
      });
    }

    async function cycle(key) {
      const id = accountOf(key); if (!id || !await flag()) return 'off';
      return writes().run(key, async () => {
        const f = await flag(); if (!f) return 'off';
        const prefix = `${M.PREFIX}:${id}:`, docKey = `${FLAG}:${id}`, everything = await shared().get(null), at = now();
        const there = Object.fromEntries(Object.entries(everything).filter(([k]) => k.startsWith(prefix)));
        // Cleared everywhere from another computer since this one last looked: this one stops too. (Which clearing it was is
        // remembered, not when: two computers' clocks can differ. A part that was on its way meanwhile names the older one.)
        // Cleared while this one was switched off, and now it has been switched on again: what it had agreed on then is
        // forgotten with the rest, and it starts anew.
        const after = +there[prefix + 'off']?.at || 0, devices = {}; let saved = await read(docKey);
        if (saved && (saved.after || 0) !== after) {
          if (!saved.on || saved.on === f.at) { await alone(() => local().remove([FLAG, docKey])); return 'off'; }
          saved = null;
        }
        const all = Object.entries(there).filter(([k]) => /:[a-z]\d*$/.test(k)), parts = all.filter(([, v]) => (v?.o || 0) === after);
        const stale = all.filter(([, v]) => (v?.o || 0) < after).map(([k]) => k);
        for (const [k, v] of Object.entries(there)) {
          if (!k.startsWith(prefix + '@') || typeof v?.n !== 'string' || k === `${prefix}@${f.device}`) continue;
          devices[k.slice(prefix.length + 1)] = { n: v.n.slice(0, 40), at: +v.at || 0 };
        }
        if (parts.some(([, v]) => !(v?.s <= M.SCHEMA))) { await note({ state: 'newer', others: devices }); return 'newer'; }
        const raw = await read(key); if (!raw) return 'nothing yet';
        const known = saved?.v === 1 ? saved.doc : null, was = {};
        let incoming = {};
        for (const [k, v] of parts) {
          try { const rows = await open(v.z); was[k] = M.text(rows); incoming = M.merge(incoming, M.readPart(rows)); } catch { was[k] = ''; }
        }
        const mine = M.observe(known, raw, at, { keep: !!known && saved.ver !== version(), gap: saved?.gap });
        let doc = known ? M.meet(mine, incoming, at) : M.join(mine, incoming, at); const next = bring(raw, doc);
        // what differs from what stands there, the most needed first, as far as the room goes
        const sizes = new Map(Object.entries(everything).map(([k, v]) => [k, sizeOf(k, v)])), send = {}, short = new Set(), parted = M.split(doc, at, incoming);
        const split = Object.entries(parted).sort((a, b) => ORDER.indexOf(a[0][0]) - ORDER.indexOf(b[0][0]) || (a[0] < b[0] ? -1 : 1));
        const room = () => [...sizes.values()].reduce((n, v) => n + v, 0);
        const bare = k => !parted[k.slice(prefix.length)];
        const empty = Object.keys(was).filter(k => was[k] && bare(k)).concat(stale.filter(bare)); for (const k of empty) sizes.delete(k);
        for (const [name, rows] of split) {
          const k = prefix + name; if (was[k] === M.text(rows)) continue;
          const { value, held, rows: sent } = await fit(k, rows, after); if (held.length || !value) short.add(KINDS[name[0]]);
          for (const id of held) doc = M.hold(doc, id, 'notes');
          if (!value || was[k] === M.text(sent)) continue;
          const before = sizes.get(k) || 0; sizes.set(k, sizeOf(k, value));
          if (room() > TOTAL && sizes.get(k) > before) { if (before) sizes.set(k, before); else sizes.delete(k); short.add(KINDS[name[0]]); continue; }
          send[k] = value;
        }
        // (the data and what is known of it in one write: a worker stopped between the two would take theirs for a change made here)
        await local().set({ ...(next === raw ? {} : { [key]: next }), ...keep(docKey, { at, after, on: f.at, me: f.device }, doc, next) });
        if (!await flag()) return 'off';
        const me = `${prefix}@${f.device}`, today = Math.floor(at / DAY);
        if (Math.floor((everything[me]?.at || 0) / DAY) !== today) send[me] = { n: machineName(), at };
        if (empty.length) await shared().remove(empty);
        if (Object.keys(send).length) await shared().set(send);
        if (!waiting.has(key)) chrome.alarms?.clear?.(`${ALARM}:${id}`);
        await note({ state: 'ok', last: at, others: devices, short: [...short].sort(), tries: { ...(await flag())?.tries, [id]: 0 } });
        return Object.keys(send).length || empty.length ? 'sent' : 'same';
      });
    }
    async function go(key) {
      try { return await cycle(key); } catch (error) {
        // (too many writes in a minute, no room, no sync storage: said in the row, and tried again later, each time later still.
        // The count is kept: the browser stops this worker between two tries. Nothing is lost here.)
        const id = accountOf(key), tries = (await flag().catch(() => null))?.tries, n = Math.min((+tries?.[id] || 0) + 1, 6);
        await note({ state: 'later', tries: { ...tries, [id]: n } }).catch(() => {});
        chrome.alarms?.create?.(`${ALARM}:${id}`, { delayInMinutes: 2 ** (n - 1) }); return 'later: ' + (error?.message || error);
      }
    }
    // (the alarm is for a worker that the browser puts to sleep before its turn comes)
    // One round at a time waits for its turn; a round wanted now (ms 0) takes the place of the one that waits.
    function soon(key, ms = SOON) {
      if (waiting.has(key) && ms) return; const mine = {}; waiting.set(key, mine); chrome.alarms?.create?.(`${ALARM}:${accountOf(key)}`, { delayInMinutes: 1 });
      timer(() => { if (waiting.get(key) !== mine) return; waiting.delete(key); go(key); }, ms);
    }
    async function all() { const s = local(), keys = s.getKeys ? await s.getKeys() : Object.keys(await s.get(null)); return keys.filter(k => RECORD.test(k)); }
    async function everyone(ms) { if (await flag()) for (const key of await all()) soon(key, ms); }

    async function updated(from) { for (const key of await all()) await met(key, from).catch(() => {}); await everyone(0); }

    async function changed(changes, area) {
      if (area === 'sync') { if (Object.keys(changes).some(k => k.startsWith(M.PREFIX + ':') && !k.includes(':@'))) await everyone(800); return; }
      if (area !== 'local') return;
      const keys = Object.keys(changes).filter(k => RECORD.test(k)); if (!keys.length) return;
      if (await flag()) for (const k of keys) { soon(k); await look(k).catch(() => {}); }
    }
    async function turn(op) {
      const keys = await all();
      if (op === 'on') {
        if (!await flag()) {
          // (switched on before: the same name mark, so no computer sees this one twice, and a time of its own for this switching on)
          const had = (await Promise.all(keys.map(key => read(`${FLAG}:${accountOf(key)}`)))).filter(Boolean), at = Math.max(now(), ...had.map(s => (+s.on || 0) + 1));
          await local().set({ [FLAG]: { on: true, at, device: had.find(s => typeof s.me === 'string')?.me || random(), state: 'sending' } });
        }
        for (const key of keys) await go(key);
      }
      // Off: from now on nothing is read or sent. What was last agreed on stays here, so that switching it on again can tell what
      // was changed meanwhile, here and there. (The queue is waited for: a round that was under way has ended when this answers.)
      if (op === 'off') {
        await alone(() => local().remove(FLAG));
        for (const key of keys) { await writes().run(key, async () => {}); chrome.alarms?.clear?.(`${ALARM}:${accountOf(key)}`); }
      }
      if (op === 'clear') {
        // Every account's clearing is said first, in one write. Then each account in its own turn, so a round that is under way ends
        // before its parts go. This computer forgets last: stopped half way, it finds the clearing and stops like any other.
        const prefix = key => `${M.PREFIX}:${accountOf(key)}:`;
        if (keys.length) {
          const there = await shared().get(null);
          await shared().set(Object.fromEntries(keys.map(prefix).map(p => [p + 'off', { at: Math.max(now(), (+there[p + 'off']?.at || 0) + 1) }])));
          for (const key of keys) await writes().run(key, async () => {
            await shared().remove(Object.keys(await shared().get(null)).filter(k => k.startsWith(prefix(key)) && k !== prefix(key) + 'off'));
          });
        }
        await alone(() => local().remove([FLAG, ...keys.map(k => `${FLAG}:${accountOf(k)}`)]));
        for (const key of keys) await writes().run(key, () => local().remove(`${FLAG}:${accountOf(key)}`));
      }
      return state();
    }
    async function state() {
      const f = await flag(); if (!f) return { on: false };
      const others = Object.values(f.others || {}).sort((a, b) => b.at - a.at).slice(0, 6);
      return { on: true, state: f.state || 'sending', last: f.last || 0, short: f.short || [], others };
    }
    function listen() {
      if (!shared()) return;
      Promise.resolve(shared().setAccessLevel?.({ accessLevel: 'TRUSTED_CONTEXTS' })).catch(() => {});
      chrome.storage.onChanged.addListener((changes, area) => { changed(changes, area).catch(() => {}); });
      chrome.alarms?.onAlarm?.addListener(alarm => { if (alarm?.name?.startsWith(ALARM + ':')) everyone(0).catch(() => {}); });
      chrome.runtime.onStartup?.addListener(() => { everyone(4000).catch(() => {}); });
      chrome.runtime.onInstalled?.addListener(details => { updated(details?.previousVersion).catch(() => {}); });
      chrome.runtime.onMessage.addListener((message, sender, reply) => {
        if (message?.type !== 'ch-sync' || sender?.id !== chrome.runtime.id || !['state', 'on', 'off', 'clear'].includes(message.op)) return;
        (message.op === 'state' ? state() : turn(message.op)).then(value => reply({ ok: true, value }), () => reply({ ok: false })); return true;
      });
    }
    return { cycle, go, turn, state, changed, listen, squeeze, open };
  }
  // The extension's worker calls start() once, from its first turn (background.js), as every event must be heard then.
  let started = false;
  function start() {
    if (started || !root.chrome?.storage?.sync) return;
    started = true;
    create().listen();
  }
  root.ReserveSync = { create, start, FLAG };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.ReserveSync;
})(globalThis);
