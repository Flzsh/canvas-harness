/*! Canvas Harness · The same plans on another computer, the switch · Original creator Flzsh · GPL-3.0-only. */
// "My other computers" in Make it yours > Settings (the studio's Features drawer shows the same controls). Off until it is
// ticked; the first tick asks once and says where the plans go. The line under it says what sync-worker.js last did, and names
// the other computers it has really seen. The state is read from this device (reserve:sync); only presses go to the worker.
(function (root) {
  'use strict';
  const KEY = 'reserve:sync';
  const html = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  let seen = { on: false }, asking = '', busy = false, failed = '', warmed = false; const watchers = new Set();
  const local = () => root.chrome?.storage?.local;
  const able = () => !!(root.chrome?.runtime?.id && root.chrome.runtime.sendMessage && root.chrome.storage?.sync && local()?.get);
  const browser = () => {
    const ua = String(root.navigator?.userAgent || ''); return /Edg\//.test(ua) ? 'Edge' : /Firefox\//.test(ua) ? 'Firefox' : 'Chrome';
  };
  const NAMES = {
    plans: 'some long notes', courses: 'course names', marks: 'done marks', grades: 'grade choices',
    cards: 'review cards', materials: 'saved materials',
  };

  function clean(f) {
    if (!f || typeof f !== 'object' || f.on !== true) return { on: false };
    const others = Object.values(f.others && typeof f.others === 'object' ? f.others : {}).filter(o => typeof o?.n === 'string');
    others.sort((a, b) => (b.at || 0) - (a.at || 0));
    const short = (Array.isArray(f.short) ? f.short : []).filter(k => NAMES[k]);
    return { on: true, state: String(f.state || 'sending'), others: others.slice(0, 4).map(o => o.n.slice(0, 40)), short };
  }
  // what the line says: what is wrong first, else who else has it
  function words(s) {
    if (!s.on) return '';
    if (s.state === 'newer') return 'Another computer has a newer version. Update this one.';
    if (s.state === 'later') return 'Waiting for ' + browser() + '.';
    if (s.state === 'sending') return 'Sending…';
    const who = s.others.length ? 'Also on ' + s.others.join(', ') + '.' : 'Now turn it on there too.';
    return who + (s.short.length ? ' No room for ' + s.short.map(k => NAMES[k]).join(' and ') + '.' : '');
  }
  const tell = () => { for (const fn of watchers) try { fn(); } catch {} };
  function take(value) { const next = clean(value), same = JSON.stringify(next) === JSON.stringify(seen); seen = next; if (!same) tell(); }
  function warm() {
    if (warmed || !able()) return; warmed = true;
    local().get(KEY).then(saved => take(saved?.[KEY])).catch(() => {});
    root.chrome.storage.onChanged?.addListener?.((changes, area) => { if (area === 'local' && changes?.[KEY]) take(changes[KEY].newValue); });
  }

  // a press: on asks first, off is this computer only, clear asks and then takes it off the browser account
  async function press(name) {
    if (busy) return true;
    failed = '';
    if (name === 'ask' || name === 'clear') { asking = name === 'ask' ? 'on' : 'clear'; tell(); return true; }
    if (name === 'cancel') { asking = ''; tell(); return true; }
    if (!['on', 'off', 'wipe'].includes(name)) return false;
    asking = ''; busy = true; tell();
    try {
      const reply = await root.chrome.runtime.sendMessage({ type: 'ch-sync', op: name === 'wipe' ? 'clear' : name });
      if (reply?.ok !== true) throw Error('refused');
      take((await local().get(KEY))?.[KEY]);
    } catch { failed = name === 'wipe' ? 'Could not clear it. Try again.' : 'Could not change it. Try again.'; } finally { busy = false; tell(); }
    return true;
  }
  const button = (action, label, off) => `<button type="button" class="rd-button" data-rd-action="preferences-sync-${action}"`
    + `${off ? ' disabled' : ''}>${html(label)}</button>`;
  function pane(state = {}) {
    if (!able()) return '';
    warm();
    const off = busy || !!state?.busy, line = failed || words(seen);
    const name = browser(), dead = off ? ' disabled' : '';
    const ask = asking === 'on' ? {
      title: 'Keep them in your ' + name + ' account?', yes: button('on', 'Turn on', off),
      says: name + ' stores what you keep here (tasks, plans, notes, done marks, saved materials, course names, review cards, GPA choices, pretend assignments) and brings it to the computers you sign in to.',
    } : asking === 'clear' ? {
      title: 'Clear it everywhere?', yes: button('wipe', 'Clear', off), says: 'Your ' + name + ' account forgets them. Each computer keeps what it has.',
    } : null;
    const tick = `<input type="checkbox" role="switch" data-rd-field="preferences-sync" data-setting="sync" ${seen.on ? 'checked' : ''}${dead}>`;
    const parts = ['<section class="cz-group ch-sync" data-art="My other computers"><h3>My other computers</h3><div class="cz-toggles">',
      `<label class="cz-toggle"><span><strong>Same plans there</strong></span>${tick}<i aria-hidden="true"></i></label></div>`];
    if (line) parts.push(`<p aria-live="polite" data-sync="said">${html(line)}</p>`);
    if (ask) {
      parts.push(`<div class="ch-sync-ask" data-sync="ask" role="group" aria-label="${html(ask.title)}"><h4>${html(ask.title)}</h4>`);
      parts.push(`<p>${html(ask.says)}</p><div class="cz-row">${ask.yes}${button('cancel', 'Not now', off)}</div></div>`);
    }
    if (seen.on && asking !== 'clear') parts.push(`<div class="cz-row">${button('clear', 'Clear it everywhere…', off)}</div>`);
    return parts.join('') + '</section>';
  }
  const watch = fn => { watchers.add(fn); return () => watchers.delete(fn); };
  const api = { KEY, clean, words, press, pane, watch, state: () => ({ ...seen, asking }), able };
  root.ReserveSyncPane = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(globalThis);
