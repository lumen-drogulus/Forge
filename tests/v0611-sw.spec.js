// v0.61.1, bug 3: the app opens from the copy on the phone, a release never
// mixes with another, and a deploy shows on the second open. The first tests
// run sw.js itself against a made-up network and cache; the last one runs the
// real thing in the browser, on a server that can stall.
const { test, expect } = require('@playwright/test');
const folder = require('./folder.js');
const { execFileSync } = require('child_process');
const fs = require('fs');
const http = require('http');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');
const SW = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
const INDEX = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const APP = /APP_VERSION = '([^']+)'/.exec(SW)[1];   // what app.js must say it is (v0.70.4)
const NOW = Number(/CACHE_VERSION = 'v(\d+)'/.exec(SW)[1]);
const BASE = 'https://forge.test/Forge/';

// sw.js in a room of its own. files: what the server has, by path. net: 'up',
// 'down' or 'stalled' (an answer that never comes).
function worker(source, stores, files, net) {
  const on = {}, asked = [];
  const abs = r => new URL(typeof r === 'string' ? r : r.url, BASE + 'sw.js').href;
  const bare = u => u.split('?')[0];
  const fetchIt = async r => {
    asked.push({ url: abs(r), cache: r.cache });
    if (net.is === 'stalled') return new Promise(() => {});
    if (net.is === 'down') throw new TypeError('offline');
    const body = files[bare(abs(r)).slice(BASE.length)];
    return new Response(body === undefined ? 'Not found' : body, { status: body === undefined ? 404 : 200 });
  };
  const cacheOf = name => {
    const m = stores[name] = stores[name] || new Map();
    return {
      put: async (r, res) => { m.set(abs(r), await res.text()); },
      match: async (r, o) => {
        const hit = [...m.keys()].find(k => (o && o.ignoreSearch ? bare(k) === bare(abs(r)) : k === abs(r)));
        return hit ? new Response(m.get(hit)) : undefined;
      },
      addAll: async list => {
        const got = await Promise.all(list.map(async r => [abs(r), await fetchIt(r)]));
        if (got.some(([, res]) => !res.ok)) throw new TypeError('addAll');
        for (const [u, res] of got) m.set(u, await res.text());
      }
    };
  };
  class Req { constructor(u, o) { this.url = new URL(u, BASE + 'sw.js').href; this.method = 'GET'; Object.assign(this, o); } }
  const self = { location: new URL(BASE + 'sw.js'), addEventListener: (k, f) => { on[k] = f; }, skipWaiting: () => { self.skipped = true; }, clients: { claim: async () => {} } };
  const caches = {
    open: async n => cacheOf(n), keys: async () => Object.keys(stores), delete: async n => delete stores[n],
    match: async (r, o) => {
      const m = stores[o && o.cacheName];
      if (!m) return undefined;
      const hit = [...m.keys()].find(k => (o.ignoreSearch ? bare(k) === bare(abs(r)) : k === abs(r)));
      return hit ? new Response(m.get(hit)) : undefined;
    }
  };
  vm.runInNewContext(source, { self, caches, fetch: fetchIt, Request: Req, URL, Set, Promise, Error, Number });
  const wait = async kind => { let p; on[kind]({ waitUntil: x => { p = x; } }); await p; };
  // What the page gets, or 'nothing yet' after a moment.
  const get = async (u, mode) => {
    let p = null;
    on.fetch({ request: { url: BASE + u, method: 'GET', mode: mode || 'no-cors' }, respondWith: x => { p = x; }, waitUntil: () => {} });
    if (!p) return 'left to the browser';
    return Promise.race([p.then(r => (r ? r.text() : 'no answer')), new Promise(r => setTimeout(() => r('nothing yet'), 300))]);
  };
  return { self, asked, get, install: () => wait('install'), activate: () => wait('activate') };
}
// Every file of a release, each saying which release it is from.
const listed = [...SW.slice(SW.indexOf('ASSETS = ['), SW.indexOf('];')).matchAll(/'\.\/([^']*)'/g)].map(m => m[1]);
const release = n => Object.fromEntries(listed.map(f => [f, `${f || 'index.html'} of ${n}`]).concat(['', 'index.html'].map(f => [f, `page of ${n} <script src="js/app.js?v=${n}">`]), [['js/app.js', `js/app.js of ${n}, APP_VERSION = '${APP}'`]]));
const swOf = n => SW.replace(`'v${NOW}'`, `'v${n}'`);

test('3: with a saved copy, a stalled or dead network never holds the app up', async () => {
  const net = { is: 'up' }, stores = {};
  const w = worker(SW, stores, release(NOW), net);
  await w.install();
  await w.activate();
  for (net.is of ['stalled', 'down']) {
    expect(await w.get('index.html', 'navigate')).toContain(`page of ${NOW}`);
    expect(await w.get('', 'navigate')).toContain(`page of ${NOW}`);
    expect(await w.get('index.html?sandbox', 'navigate')).toContain(`page of ${NOW}`);
    expect(await w.get(`js/app.js?v=${NOW}`)).toContain(`js/app.js of ${NOW},`);
    expect(await w.get(`css/styles.css?v=${NOW}`)).toBe(`css/styles.css of ${NOW}`);
    expect(await w.get('manifest.json')).toBe(`manifest.json of ${NOW}`);
  }
});

test('3: a page caught loading while a new release takes over gets the files it started with', async () => {
  const net = { is: 'up' }, stores = {}, files = release(NOW);
  const old = worker(SW, stores, files, net);
  await old.install();
  await old.activate();
  Object.assign(files, release(NOW + 1));   // the deploy
  const next = worker(swOf(NOW + 1), stores, files, net);
  await next.install();
  expect(next.self.skipped).toBeUndefined();   // it waits to be told
  // Until it takes over, the old one serves the old release, whole.
  expect(await old.get('index.html', 'navigate')).toContain(`page of ${NOW} `);
  await next.activate();
  expect(await next.get(`js/figplay.js?v=${NOW}`)).toBe(`js/figplay.js of ${NOW}`);
  expect(await next.get('index.html', 'navigate')).toContain(`page of ${NOW + 1} `);
  expect(await next.get(`js/figplay.js?v=${NOW + 1}`)).toBe(`js/figplay.js of ${NOW + 1}`);
  // One release back is kept, no more.
  const third = worker(swOf(NOW + 2), stores, Object.assign(files, release(NOW + 2)), net);
  await third.install();
  await third.activate();
  expect(Object.keys(stores).sort()).toEqual([`forge-v${NOW + 1}`, `forge-v${NOW + 2}`].sort());   // as text, v100 sorts before v99
});

test("3: a release installs past the browser's cache, and not from another release's page", async () => {
  const net = { is: 'up' };
  const good = worker(SW, {}, release(NOW), net);
  await good.install();
  expect(good.asked.length).toBe(listed.length);
  expect(good.asked.every(a => a.cache === 'reload')).toBe(true);
  const stale = worker(SW, {}, release(NOW - 1), net);
  await expect(stale.install()).rejects.toThrow('another release');
  // v0.70.4: code is asked for by release number too, past any copy kept on the way.
  const code = good.asked.filter(a => /\.(js|css)(\?|$)/.test(a.url));
  expect(code.length).toBe(listed.filter(f => /\.(js|css)$/.test(f)).length);
  expect(code.every(a => a.url.endsWith('?v=' + NOW))).toBe(true);
});

// v0.70.4: the page was the only file checked, so one old app.js was saved for the whole release.
test('3: a release with an old app.js is not saved, and the next try takes the right one', async () => {
  const net = { is: 'up' }, stores = {}, files = release(NOW);
  files['js/app.js'] = "js/app.js of before, APP_VERSION = 'v0.1'";
  const w = worker(SW, stores, files, net);
  await expect(w.install()).rejects.toThrow('app.js is from another release');
  files['js/app.js'] = release(NOW)['js/app.js'];
  const again = worker(SW, stores, files, net);
  await again.install();
  await again.activate();
  net.is = 'down';
  expect(await again.get(`js/app.js?v=${NOW}`)).toContain(`js/app.js of ${NOW},`);
});

// If these two differ no phone can take the release, so this must never be skipped.
test('3: app.js says it is the release sw.js expects', async () => {
  expect(fs.readFileSync(path.join(ROOT, 'js/app.js'), 'utf8'), 'bump APP_VERSION in app.js and in sw.js together').toContain(`APP_VERSION = '${APP}'`);
});

test('3: a phone that cleared the saved copy opens from the network and saves it again', async () => {
  const net = { is: 'up' }, stores = {};
  const w = worker(SW, stores, release(NOW), net);
  await w.install();
  Object.keys(stores).forEach(k => delete stores[k]);
  expect(await w.get('index.html', 'navigate')).toContain(`page of ${NOW}`);
  expect(await w.get(`js/app.js?v=${NOW}`)).toContain(`js/app.js of ${NOW},`);
  net.is = 'down';
  expect(await w.get(`js/app.js?v=${NOW}`)).toContain(`js/app.js of ${NOW},`);
  expect(await w.get('seed.html', 'navigate')).toBe('left to the browser');
});

test('3: every css and js line in index.html carries the cache version and is in the saved copy', async () => {
  const tags = [...INDEX.matchAll(/(?:src|href)="((?:css|js)\/[^"?]+)(?:\?v=(\d+))?"/g)];
  expect(tags.length).toBeGreaterThan(9);
  expect(tags.filter(t => Number(t[2]) !== NOW).map(t => t[1]), 'bump ?v= in index.html with CACHE_VERSION in sw.js').toEqual([]);
  expect(tags.filter(t => !listed.includes(t[1])).map(t => t[1])).toEqual([]);
});

// Phones pick up a deploy only when CACHE_VERSION changes, so an app change
// that forgets it would reach nobody.
test('3: a change to the app comes with a new cache version', async () => {
  let changed, before;
  const git = (...a) => execFileSync('git', a, { cwd: ROOT, stdio: ['ignore', 'pipe', 'ignore'], timeout: 20000 }).toString();
  try {
    git('fetch', '--depth=1', 'origin', 'main');
    changed = git('diff', '--name-only', 'FETCH_HEAD', '--', 'sw.js', ...listed.filter(Boolean)).trim();
    before = Number(/CACHE_VERSION = 'v(\d+)'/.exec(git('show', 'FETCH_HEAD:sw.js'))[1]);
  } catch (e) { test.skip(true, 'main is out of reach from here'); }
  if (changed) expect(NOW, 'these changed: ' + changed.split('\n').join(', ')).toBeGreaterThan(before);
});

test('3: in the browser: opens on a stalled network, and a deploy shows on the second open or on coming back', async ({ page }) => {
  test.setTimeout(120000);
  // The repo folder as it is, or as the next release would be.
  let next = 0, mixed = false, sentOld = 0, stalled = false, held = [];
  const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.woff2': 'font/woff2' };
  const answer = (req, res) => {
    const p = req.url.split('?')[0].replace(/\/$/, '/index.html');
    const file = path.join(ROOT, path.normalize(p));
    if (!file.startsWith(ROOT) || !fs.existsSync(file)) { res.writeHead(404); res.end(); return; }
    let body = fs.readFileSync(file);
    if (next && p === '/sw.js') body = swOf(NOW + next).replace(`'${APP}'`, `'v9.${next}'`);
    if (next && p === '/index.html') body = INDEX.split(`?v=${NOW}"`).join(`?v=${NOW + next}"`);
    if (next && p === '/js/app.js') body = body.toString().replace(/APP_VERSION = '[^']+'/, `APP_VERSION = 'v9.${mixed ? next - 1 : next}'`);
    if (mixed && p === '/js/app.js') sentOld++;
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'max-age=600' });
    res.end(body);
  };
  const server = http.createServer((req, res) => { if (stalled) held.push([req, res]); else answer(req, res); });
  await new Promise(r => server.listen(0, r));
  const at = `http://localhost:${server.address().port}/index.html`;
  const shown = async () => {
    await expect(page.locator('#splash')).toHaveCount(0, { timeout: 15000 });
    await page.locator('.nav-item[data-tab="settings"]').click();
    await folder(page, 'about');
    return { code: (await page.locator('#app-version').textContent()).trim(),
      page: await page.evaluate(() => document.querySelector('script[src*="js/app.js"]').getAttribute('src').split('v=')[1]) };
  };
  const settled = v => expect.poll(() => page.evaluate(async want => {
    const reg = await navigator.serviceWorker.getRegistration();
    return !!reg && !!reg.active && reg.active.state === 'activated' && !reg.waiting && !reg.installing &&
      !!navigator.serviceWorker.controller && (await caches.keys()).includes('forge-v' + want) &&
      (await (await fetch('index.html')).text()).includes('js/app.js?v=' + want + '"');   // it hands out that release
  }, v), { timeout: 30000 }).toBe(true);
  try {
    await page.addInitScript(() => {
      if (localStorage.getItem('forge_settings')) return;
      localStorage.setItem('forge_settings', JSON.stringify({ bodyWeight: 180, workoutSize: 'normal', weightUnit: 'lbs', sizeShift: 33, program: { id: 'ph-ppl' } }));
      localStorage.setItem('forge_seenRelease', JSON.stringify('v99.99'));
    });
    await page.goto(at);
    const first = await shown();
    expect(first.page).toBe(String(NOW));
    await settled(NOW);

    stalled = true;
    await page.goto(at, { timeout: 10000 });
    expect(await shown()).toEqual(first);
    stalled = false;
    held.splice(0).forEach(([req, res]) => answer(req, res));

    next = 1;
    await page.goto(at);
    expect(await shown()).toEqual(first);   // still the whole old release
    await settled(NOW + 1);
    await page.goto(at);
    expect(await shown()).toEqual({ code: 'FORGE v9.1', page: String(NOW + 1) });

    // v0.70.4: the app is never closed again from here on. It goes to the
    // background and comes back, and nothing in this test opens it.
    const turn = how => page.evaluate(how => {
      if (!window.later) { const real = Date.now.bind(Date); let skip = 0; Date.now = () => real() + skip; window.later = ms => { skip += ms; }; }
      window.later(61000);
      Object.defineProperty(document, 'visibilityState', { value: how, configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
    }, how);
    const comeBack = async () => { await turn('hidden'); await turn('visible'); };
    const pageNow = () => page.evaluate(() => document.querySelector('script[src*="js/app.js"]').getAttribute('src').split('v=')[1]).catch(() => 'opening');
    const home = () => page.locator('.nav-item[data-tab="home"]').click();
    await home();
    await page.evaluate(() => document.activeElement && document.activeElement.blur());

    // A release that arrives with an old app.js is refused, whole. FORGE stays as it is.
    next = 2; mixed = true;
    await comeBack();
    // Until the phone has got the old file and turned the release down. A slow machine
    // took over 3 seconds: the next look then fell into this one, and nothing asked again.
    await expect.poll(() => sentOld, { timeout: 20000 }).toBeGreaterThan(0);
    await expect.poll(() => page.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); return !!(r.installing || r.waiting); }), { timeout: 20000 }).toBe(false);
    expect(await pageNow()).toBe(String(NOW + 1));
    mixed = false;

    // A workout is open: the release comes onto the phone and waits.
    await page.evaluate(() => FORGE.startWorkout());
    await comeBack();
    await settled(NOW + 2);
    await comeBack();
    await page.waitForTimeout(1500);
    expect(await pageNow()).toBe(String(NOW + 1));
    await expect(page.locator('.wo-item').first()).toBeVisible();
    await page.goto(at.replace('index.html', 'none.html'));   // a page without FORGE, or it would save the workout again
    await page.evaluate(() => localStorage.removeItem('forge_activeWorkout'));
    await page.goto(at);
    expect(await shown()).toEqual({ code: 'FORGE v9.2', page: String(NOW + 2) });

    // On Home with nothing open, it opens by itself.
    await home();
    next = 3;
    await comeBack();
    await expect.poll(pageNow, { timeout: 30000 }).toBe(String(NOW + 3));
    expect(await shown()).toEqual({ code: 'FORGE v9.3', page: String(NOW + 3) });

    // The same with a slow phone: the release lands late and opens the next
    // time, with no network left by then. And only once.
    await home();
    next = 4;
    await turn('hidden');
    await turn('visible');
    await page.locator('.home-readout').click();   // touched before it landed
    await settled(NOW + 4);
    expect(await pageNow()).toBe(String(NOW + 3));
    stalled = true;
    await comeBack();
    await expect.poll(pageNow, { timeout: 30000 }).toBe(String(NOW + 4));
    expect(await shown()).toEqual({ code: 'FORGE v9.4', page: String(NOW + 4) });
    await home();
    await page.evaluate(() => { window.stillHere = true; });
    await comeBack();
    await page.waitForTimeout(1500);
    expect(await page.evaluate(() => window.stillHere)).toBe(true);
  } finally {
    server.closeAllConnections();
    server.close();
  }
});
