// FORGE storage: the one place saved data goes in and out (store app work, backlog 114)
// =====================================================================================
// In the browser every call below is the matching localStorage call, nothing more.
//
// Inside the store app (Capacitor) the data lives in files in the app's private
// folder, because a phone may clear browser storage and its own backup only
// promises files. app.js still reads and writes at once: it works on a copy in
// memory, and this file writes that copy to the phone behind it. The rules:
//
//   1. Two copies of each file, written in turn. A save only ever touches the
//      copy that is NOT the good one, so dying halfway can't hurt both.
//   2. A copy counts only if its length and checksum are right. The newest one
//      that counts is opened.
//   3. Every copy carries a format number, readable without unpacking it. Data
//      from a newer FORGE is never opened, changed or written over.
//   4. Before data is moved to a newer format, the file it came from is copied
//      aside and read back.
//   5. A finished workout reaches the history before the open workout is cleared,
//      and a new workout can't take its place on the phone until it has.
//   6. "No file" and "a file that can't be read" are different things. Only the
//      first one is a new phone. Anything unclear opens nothing and writes nothing.
//
// The whole story, and what only a real phone can prove: claude/STORE_STORAGE.md
const ForgeDisk = (function () {
  'use strict';

  const FORMAT = 1;                 // raise it whenever saved data changes shape, with a step in UPGRADES
  const UPGRADES = {};              // { 1: (data, kind) => data in format 2 }, for each file by itself
  const DIR = 'forge', WHERE = 'LIBRARY';   // private on both phones, and in both phones' own backup
  const LIVE = 'activeWorkout';     // the one key kept in the small file
  const PREFIX = 'forge_';
  const PAINT = 'forgepaint';       // light mode and view, for the first frame only. Never data.

  // ----- One file: a line anyone can read, then the data -----
  // FORGE {"format":1,"kind":"history","seq":7,...} 1a2b3c4d
  // The eight letters check the line itself, "sum" inside it checks the data.
  const TABLE = (() => {
    const t = [];
    for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
    return t;
  })();
  function crc(bytes) {
    let c = 0xFFFFFFFF;
    for (let i = 0; i < bytes.length; i++) c = TABLE[(c ^ bytes[i]) & 255] ^ (c >>> 8);
    return ((c ^ 0xFFFFFFFF) >>> 0).toString(16).padStart(8, '0');
  }
  const toBytes = s => new TextEncoder().encode(s);
  const toText = b => new TextDecoder('utf-8', { fatal: true }).decode(b);

  async function through(stream, bytes) {
    const w = stream.writable.getWriter();
    const fed = w.write(bytes).then(() => w.close());
    fed.catch(() => {});            // the reader below gets the same error
    const r = stream.readable.getReader(), parts = [];
    let n = 0;
    for (;;) { const { done, value } = await r.read(); if (done) break; parts.push(value); n += value.length; }
    await fed;
    const out = new Uint8Array(n);
    let at = 0;
    parts.forEach(p => { out.set(p, at); at += p.length; });
    return out;
  }

  async function pack(kind, seq, app, data, format) {
    const raw = toBytes(JSON.stringify(data));
    let body = raw, how = 'none';
    // iPhones before iOS 16.4 can't compress: the file is bigger there, nothing else changes.
    if (kind === 'history' && typeof CompressionStream === 'function') {
      try { body = await through(new CompressionStream('gzip'), raw); how = 'gzip'; } catch (e) { body = raw; how = 'none'; }
    }
    const line = JSON.stringify({ format: format, kind: kind, seq: seq, savedAt: new Date().toISOString(), app: app, pack: how, bytes: body.length, sum: crc(body) });
    const head = toBytes('FORGE ' + line + ' ' + crc(toBytes(line)) + '\n');
    const out = new Uint8Array(head.length + body.length);
    out.set(head); out.set(body, head.length);
    return out;
  }

  // { is: 'good', data, seq, format } | { is: 'newer' } | { is: 'broken' }
  // | { is: 'shut' }: fine, but this phone can't unpack it.
  async function unpack(kind, bytes, format) {
    const broken = { is: 'broken' };
    const nl = bytes.subarray(0, 1000).indexOf(10);
    if (nl < 0) return broken;
    let head;
    try {
      const m = /^FORGE (\{.*\}) ([0-9a-f]{8})$/.exec(toText(bytes.subarray(0, nl)));
      if (!m || crc(toBytes(m[1])) !== m[2]) return broken;
      head = JSON.parse(m[1]);
    } catch (e) { return broken; }
    if (!Number.isInteger(head.format)) return broken;
    if (head.format > format) return { is: 'newer', format: head.format };
    const body = bytes.subarray(nl + 1);
    if (head.kind !== kind || body.length !== head.bytes || crc(body) !== head.sum) return broken;
    try {
      let raw = body;
      if (head.pack === 'gzip') {
        if (typeof DecompressionStream !== 'function') return { is: 'shut' };
        raw = await through(new DecompressionStream('gzip'), body);
      } else if (head.pack !== 'none') return broken;
      const data = JSON.parse(toText(raw));
      if (!data || typeof data !== 'object' || Array.isArray(data)) return broken;
      return { is: 'good', data: data, seq: head.seq, format: head.format };
    } catch (e) { return broken; }
  }

  // ----- The phone's files, through Capacitor's Filesystem plugin -----
  // Files cross to the phone as base64 text; that is the plugin's rule.
  function b64(bytes) {
    let s = '';
    for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 32768));
    return btoa(s);
  }
  function unb64(text) {
    const s = atob(text), out = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
    return out;
  }
  function phoneFiles(plugin) {
    const at = name => ({ path: DIR + '/' + name, directory: WHERE });
    const move = (a, b) => ({ from: DIR + '/' + a, to: DIR + '/' + b, directory: WHERE, toDirectory: WHERE });
    return {
      // Makes the folder, then lists it. An error here is never read as "empty".
      async list() {
        try { await plugin.mkdir({ path: DIR, directory: WHERE, recursive: true }); } catch (e) {}   // already there
        const got = await plugin.readdir({ path: DIR, directory: WHERE });
        return got.files.map(f => typeof f === 'string' ? f : f.name);
      },
      async read(name) { return unb64((await plugin.readFile(at(name))).data); },
      async write(name, bytes) { await plugin.writeFile(Object.assign(at(name), { data: b64(bytes) })); },
      copy: (a, b) => plugin.copy(move(a, b)),
      rename: (a, b) => plugin.rename(move(a, b)),
      remove: name => plugin.deleteFile(at(name)),
      forgetSent: () => clearSent(plugin)
    };
  }

  const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);

  // ----- The store app's storage -----
  // files: phoneFiles() or a stand-in. onSaved(ok) after every round of writes.
  function phone(files, opts) {
    const o = Object.assign({ format: FORMAT, upgrades: UPGRADES, app: () => '', old: null, onSaved: () => {} }, opts);
    let mem = {};                   // { key: JSON text }, as localStorage would hold it
    let ready = false;
    const pair = kind => ({ kind: kind, good: null, seq: 0, dirty: false });
    const hist = pair('history'), live = pair('workout');
    let liveOnPhone = null;         // { start } of the workout in the small file, if it holds any sets
    let wiping = false, running = null, liveWaits = [];
    const aside = {};               // damaged files set aside, whenever that was: { name: base64 }
    let justNow = [];               // the ones set aside by this open: the app says so once

    const nameOf = (p, slot) => p.kind + '-' + slot + '.forge';
    const histData = () => { const d = Object.assign({}, mem); delete d[LIVE]; return d; };
    function openWorkout(text) {
      try {
        const w = JSON.parse(text);
        const sets = w && w.activeWorkoutLog && (w.activeWorkoutLog.exercises || []).some(e => e && e.sets && e.sets.length);
        return sets ? { start: w.workoutStartTime || null } : null;
      } catch (e) { return null; }
    }

    // Both copies of a file, and the newest one that reads right.
    async function look(p, names) {
      const got = [];
      for (const slot of ['a', 'b']) {
        if (names.indexOf(nameOf(p, slot)) < 0) continue;
        let bytes = null;
        for (let i = 0; i < 3 && !bytes; i++) {
          if (i) await new Promise(r => setTimeout(r, 150));
          try { bytes = await files.read(nameOf(p, slot)); } catch (e) {}
        }
        got.push(Object.assign({ slot: slot }, bytes ? await unpack(p.kind, bytes, o.format) : { is: 'shut' }));
      }
      const best = got.filter(g => g.is === 'good').sort((x, y) => y.seq - x.seq)[0] || null;
      return { got: got, best: best, newer: got.some(g => g.is === 'newer') };
    }
    async function setAside(p, found) {
      for (const g of found.got) {
        const to = 'unreadable-' + Date.now() + '-' + nameOf(p, g.slot);
        await files.rename(nameOf(p, g.slot), to);
        justNow.push(to);
      }
    }

    // 'open': carry on. 'newer': made by a newer FORGE. 'closed': the phone
    // wouldn't let FORGE read its files. The last two leave everything as it is.
    async function open() {
      ready = false;
      justNow = [];
      try {
        const names = await files.list();
        const h = await look(hist, names), l = await look(live, names);
        if (h.newer || l.newer) return 'newer';
        // Nothing good and something that couldn't be read at all: it may be
        // fine a minute from now (a locked iPhone), so nothing is moved.
        for (const f of [h, l]) if (!f.best && f.got.some(g => g.is === 'shut')) return 'closed';

        let data = {};
        const from = [];
        for (const [p, f] of [[hist, h], [live, l]]) {
          p.dirty = false;
          if (f.best) { p.good = f.best.slot; p.seq = f.best.seq; if (f.best.format < o.format) from.push([p, f.best]); }
          else { p.good = null; p.seq = 0; if (f.got.length) await setAside(p, f); }
        }
        // Each file moves up by itself: dying between the two leaves one new
        // and one old, and the new one must not be changed a second time.
        for (const [p, b] of from) {
          const spare = 'before-format-' + o.format + '-' + p.kind + '.forge', src = nameOf(p, b.slot);
          try { await files.remove(spare); } catch (e) {}
          await files.copy(src, spare);
          if (!same(await files.read(src), await files.read(spare))) throw new Error('spare copy');
          for (let v = b.format; v < o.format; v++) b.data = o.upgrades[v](b.data, p.kind);
          p.dirty = true;
        }
        for (const f of [h, l]) if (f.best) Object.assign(data, f.best.data);
        // A wrapped app that ran before this file existed kept its data in the
        // web view. It comes across once, on a phone with no files at all.
        const none = !h.got.length && !l.got.length;
        if (none && !names.some(n => /^unreadable-/.test(n)) && o.old) {
          const was = o.old();
          if (Object.keys(was).length) { data = was; hist.dirty = live.dirty = true; }
        }
        for (const n of await files.list()) if (/^unreadable-/.test(n)) { try { aside[n] = b64(await files.read(n)); } catch (e) {} }
        mem = data;
        if (mem[LIVE] == null || mem[LIVE] === 'null') delete mem[LIVE];
        liveOnPhone = l.best ? openWorkout(l.best.data[LIVE]) : null;
        ready = true;
        if (hist.dirty || live.dirty) kick();
        return 'open';
      } catch (e) { return 'closed'; }
    }

    // One copy, written over the one that isn't good, then read back.
    async function commit(p, data) {
      const slot = p.good === 'a' ? 'b' : 'a', seq = p.seq + 1;
      const bytes = await pack(p.kind, seq, o.app(), data, o.format);
      const put = async () => {
        await files.write(nameOf(p, slot), bytes);
        if (!same(bytes, await files.read(nameOf(p, slot)))) throw new Error('not what was written');
      };
      // Once more with the bad copy out of the way, in case that is what's stuck.
      try { await put(); } catch (e) { try { await files.remove(nameOf(p, slot)); } catch (x) {} await put(); }
      p.good = slot; p.seq = seq;
    }
    async function saveHist() {
      hist.dirty = false;           // before the wait: a change made during it is saved next round
      try { await commit(hist, histData()); } catch (e) { hist.dirty = true; throw e; }
    }
    async function saveLive() {
      live.dirty = false;
      const text = mem[LIVE];
      try { await commit(live, { [LIVE]: text === undefined ? null : text }); } catch (e) { live.dirty = true; throw e; }
      liveOnPhone = text === undefined ? null : openWorkout(text);
      if (!live.dirty) { const w = liveWaits; liveWaits = []; w.forEach(f => f(true)); }
    }
    // The workout on the phone has sets and is about to be cleared or replaced:
    // the history that holds it goes first (rule 5).
    function historyFirst() {
      if (!liveOnPhone) return false;
      const next = mem[LIVE] === undefined ? null : JSON.parse(mem[LIVE]);
      return !next || (next.workoutStartTime || null) !== liveOnPhone.start;
    }
    // Erase everything: both copies of both files, and whatever was set aside.
    async function wipe() {
      for (const p of [live, hist]) for (let i = 0; i < 2; i++) await (p === live ? saveLive() : saveHist());
      for (const n of await files.list()) if (!/^(history|workout)-[ab]\.forge$/.test(n)) await files.remove(n);
      if (files.forgetSent) await files.forgetSent();
      Object.keys(aside).forEach(n => delete aside[n]);
      wiping = false;
    }
    async function round() {
      let ok = true;
      try {
        while (wiping || hist.dirty || live.dirty) {
          if (wiping) await wipe();
          else if (live.dirty && !(hist.dirty && historyFirst())) await saveLive();
          else await saveHist();
        }
      } catch (e) { ok = false; }
      running = null;
      const w = liveWaits; liveWaits = [];
      w.forEach(f => f(!live.dirty));
      o.onSaved(ok);
      return ok;
    }
    // Starts after the code that is running now, so everything one tap changes
    // lands in the same file at the same time.
    function kick() { return running || (running = Promise.resolve().then(round)); }

    return {
      native: true,
      get ready() { return ready; },
      open: open,
      get: key => (key in mem ? mem[key] : null),
      set(key, text) {
        if (!ready) throw new Error('not open yet');
        const p = key === LIVE ? live : hist;
        if (mem[key] === text && !p.dirty) return;
        mem[key] = text;
        p.dirty = true;
        if (key === 'settings') paintHint(text);
        kick();
      },
      remove(key) {
        if (!ready || !(key in mem)) return;
        delete mem[key];
        (key === LIVE ? live : hist).dirty = true;
        kick();
      },
      keys: () => Object.keys(mem),
      clear() {
        if (!ready) return;
        mem = {};
        wiping = true;
        liveOnPhone = null;
        paintHint(null);
        kick();
      },
      aside: () => Object.assign({}, aside),
      setAsideNow: () => justNow.slice(),
      // Resolves true once everything is on the phone, false if it couldn't be.
      settled: async () => { while (running) if (!(await running)) return false; return !hist.dirty && !live.dirty && !wiping; },
      retry() { return hist.dirty || live.dirty || wiping ? kick() : Promise.resolve(true); },
      // Resolves once the workout in progress is on the phone.
      liveSaved: () => (live.dirty ? new Promise(r => { liveWaits.push(r); kick(); }) : Promise.resolve(true))
    };
  }

  // The store app's Back up: the file goes to the phone's share menu. 'done' only
  // when the phone says it went somewhere; Android names the app it went to, and
  // no name means nothing was picked. Android's app window has no share menu or
  // downloads of its own, so without these two plugins there is no backup.
  const SENT = 'forge-backup';
  async function clearSent(plugin) { try { await plugin.rmdir({ path: SENT, directory: 'CACHE', recursive: true }); } catch (e) {} }   // none there
  async function sendFile(name, text, title) {
    const P = (cap && cap.Plugins) || {};
    if (!P.Filesystem || !P.Share) return 'failed';
    let uri;
    await clearSent(P.Filesystem);   // the last one; this one stays, the app it goes to may still be reading it
    try { uri = (await P.Filesystem.writeFile({ path: SENT + '/' + name, directory: 'CACHE', data: text, encoding: 'utf8', recursive: true })).uri; }
    catch (e) { return 'failed'; }
    try {
      const got = await P.Share.share({ title: title, dialogTitle: title, files: [uri] });
      return cap.getPlatform() === 'android' && !(got && got.activityType) ? 'cancelled' : 'done';
    } catch (e) { return /cancel/i.test((e && e.message) || '') ? 'cancelled' : 'failed'; }
  }

  // Light mode and the view, so the first frame isn't dark on a light phone.
  function paintHint(text) {
    try {
      const s = JSON.parse(text || 'null') || {};
      localStorage.setItem(PAINT, JSON.stringify({ theme: s.theme, view: s.view }));
    } catch (e) {}
  }
  function paintNow() {
    try {
      const p = JSON.parse(localStorage.getItem(PAINT) || 'null') || {};
      if (p.view === 'ez') document.documentElement.setAttribute('data-view', 'ez');
      if (p.theme === 'light') document.documentElement.setAttribute('data-theme', 'light');
    } catch (e) {}
  }

  // ----- The browser: localStorage, as it always was -----
  const web = {
    native: false,
    ready: true,
    get: key => localStorage.getItem(PREFIX + key),
    set(key, text) { localStorage.setItem(PREFIX + key, text); },
    remove(key) { localStorage.removeItem(PREFIX + key); },
    keys() {
      const out = [];
      for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.indexOf(PREFIX) === 0) out.push(k.slice(PREFIX.length)); }
      return out;
    },
    // Only FORGE's own keys: every copy on this account shares one web address,
    // and localStorage.clear() would empty the whole address.
    clear() { web.keys().forEach(web.remove); }
  };

  const cap = typeof window !== 'undefined' && window.Capacitor;
  const inApp = !!(cap && cap.isNativePlatform && cap.isNativePlatform());
  function pick(opts) {
    if (!inApp) return web;
    paintNow();
    const old = () => { const d = {}; try { web.keys().forEach(k => { d[k] = web.get(k); }); } catch (e) {} return d; };
    // Without the plugin nothing can be saved. list() fails, so FORGE says it
    // can't open instead of quietly keeping workouts where the phone may clear them.
    const plugin = (cap.Plugins && cap.Plugins.Filesystem) || {};
    return phone(phoneFiles(plugin), Object.assign({ old: old }, opts));
  }

  return { FORMAT: FORMAT, pick: pick, sendFile: sendFile, platform: inApp ? cap.getPlatform() : 'web', _: { phone, phoneFiles, pack, unpack, crc, b64, unb64 } };
})();
