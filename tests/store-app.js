// A made-up store app for the tests: the parts of Capacitor that js/disk.js
// uses, with a folder that survives a reload the way a phone's does. It is kept
// in the test browser's localStorage under fs:, never under forge_.
//
// fault (localStorage 'fs-fault'): { full: true } nothing fits; { dieAt: n } the
// app dies during the nth write from now; { shut: true } files can't be read;
// { slow: ms } every write takes that long; { share: 'cancel' | 'none' | 'fail' }.
const { expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

function fakePhone(platform) {
  const F = 'fs:', fault = () => JSON.parse(localStorage.getItem('fs-fault') || '{}');
  const key = o => F + (o.directory || o.d) + '/' + (o.path || o.p);
  const no = code => { const e = new Error(code); e.code = 'OS-PLUG-FILE-' + code; return e; };
  let dead = false, writes = 0;
  window.phone = { writes: [], shared: [] };
  const alive = async () => { if (dead) await new Promise(() => {}); };
  const Filesystem = {
    async mkdir() { await alive(); },
    async rmdir(o) { await alive(); Object.keys(localStorage).filter(k => k.startsWith(key(o) + '/')).forEach(k => localStorage.removeItem(k)); },
    async readdir(o) {
      await alive();
      if (fault().shut) throw no('0013');
      const top = key(o) + '/';
      return { files: Object.keys(localStorage).filter(k => k.startsWith(top)).map(k => ({ name: k.slice(top.length), type: 'file' })) };
    },
    async readFile(o) {
      await alive();
      if (fault().shut) throw no('0013');
      const d = localStorage.getItem(key(o));
      if (d === null) throw no('0008');
      return { data: d };
    },
    async writeFile(o) {
      await alive();
      const f = fault();
      writes++;
      if (f.slow) await new Promise(r => setTimeout(r, f.slow));
      if (f.full) { localStorage.setItem(key(o), ''); throw no('0013'); }
      if (f.dieAt === writes) { localStorage.setItem(key(o), o.data.slice(0, Math.floor(o.data.length / 8) * 4)); dead = true; window.phone.dead = true; await alive(); }
      if (!o.encoding) atob(o.data);   // the plugin refuses anything else
      localStorage.setItem(key(o), o.data);
      window.phone.writes.push(o.path);
      return { uri: 'file:///' + o.directory + '/' + o.path };
    },
    async deleteFile(o) { await alive(); if (localStorage.getItem(key(o)) === null) throw no('0008'); localStorage.removeItem(key(o)); },
    async rename(o) { await alive(); const a = key({ d: o.directory, p: o.from }); localStorage.setItem(key({ d: o.toDirectory, p: o.to }), localStorage.getItem(a)); localStorage.removeItem(a); },
    async copy(o) { await alive(); localStorage.setItem(key({ d: o.toDirectory, p: o.to }), localStorage.getItem(key({ d: o.directory, p: o.from }))); return { uri: '' }; }
  };
  const Share = {
    async share(o) {
      const s = fault().share;
      if (s === 'cancel') throw new Error('Share canceled');
      if (s === 'fail') throw new Error('no');
      const at = o.files[0].replace('file:///', F);
      window.phone.shared.push({ title: o.title, name: at.split('/').pop(), text: localStorage.getItem(at) });
      return { activityType: s === 'none' ? '' : 'com.google.android.apps.docs' };
    }
  };
  window.Capacitor = { isNativePlatform: () => true, getPlatform: () => platform, Plugins: { Filesystem, Share } };
}

// The same code the app saves with, run here, so a test can fill a phone before
// the app opens and read its files after the app has died.
const lib = vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'js', 'disk.js'), 'utf8') + '\nForgeDisk',
  { TextEncoder, TextDecoder, CompressionStream, DecompressionStream, setTimeout, btoa, atob })._;
const HOME = 'fs:LIBRARY/forge/';
function filesOf(box) {
  const get = n => { if (!(HOME + n in box)) throw new Error('none'); return lib.unb64(box[HOME + n]); };
  return {
    async list() { return Object.keys(box).filter(k => k.startsWith(HOME)).map(k => k.slice(HOME.length)); },
    async read(n) { return get(n); },
    async write(n, b) { box[HOME + n] = lib.b64(b); },
    async rename(a, b) { box[HOME + b] = box[HOME + a]; delete box[HOME + a]; }
  };
}
const boxOf = page => page.evaluate(() => Object.fromEntries(Object.entries(localStorage).filter(([k]) => k.startsWith('fs:'))));

// What FORGE would open on now: { logs, activeWorkout, ... }
async function onPhone(page) {
  const d = lib.phone(filesOf(await boxOf(page)), {}), how = await d.open(), out = {};
  if (how !== 'open') return how;
  d.keys().forEach(k => { out[k] = JSON.parse(d.get(k)); });
  return out;
}
// Fills a phone, as FORGE itself would have. extra: file names and bytes on top.
async function fill(page, data, extra = {}) {
  const box = {}, d = lib.phone(filesOf(box), {});
  await d.open();
  Object.keys(data).forEach(k => d.set(k, JSON.stringify(data[k])));
  if (!(await d.settled())) throw new Error('fill');
  Object.keys(extra).forEach(n => { box[HOME + n] = lib.b64(extra[n]); });
  await page.goto('/seed.html');
  await page.evaluate(b => { localStorage.clear(); Object.keys(b).forEach(k => localStorage.setItem(k, b[k])); }, box);
}
const setFault = (page, f) => page.evaluate(f => localStorage.setItem('fs-fault', JSON.stringify(f)), f);
async function open(page) {
  await page.goto('/index.html');
  await expect(page.locator('#splash')).toHaveCount(0, { timeout: 10000 });
}
module.exports = { fakePhone, lib, onPhone, fill, setFault, open, boxOf };
