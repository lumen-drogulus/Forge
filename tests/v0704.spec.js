// v0.70.4: a new release reaches a phone that keeps FORGE open. Coming back to
// FORGE looks for one, and opens it when nothing at all is going on.
// These run the app against a made-up service worker, so every bad moment can be
// set up. The real one, on a real server, is the last test in v0611-sw.spec.js.
// The tests from v0.70.8 are at the end.
const { test, expect } = require('./no-splash');
const { sayYes } = require('./ask');
const fs = require('fs');
const path = require('path');
test.use({ serviceWorkers: 'block' });

const NOW = Number(/CACHE_VERSION = 'v(\d+)'/.exec(fs.readFileSync(path.join(__dirname, '../sw.js'), 'utf8'))[1]);
const PPL = { bodyWeight: 190, bwSet: true, workoutSize: 'normal', weightUnit: 'lbs', sizeShift: 33, restPreset: 'recommended', program: { id: 'ph-ppl' } };

// phone: what the made-up worker has, kept across a reload. server: the release
// on the server; active: the one that would open now; saved: its files are here.
function madeUpWorker(now) {
  const get = () => JSON.parse(sessionStorage.getItem('t_phone') || 'null') || { server: now, active: now, saved: true, net: true, slow: 0, looks: 0, opens: 0 };
  const put = o => sessionStorage.setItem('t_phone', JSON.stringify(Object.assign(get(), o)));
  put({ opens: get().opens + 1 });
  window.phone = { get, put };
  let skip = 0;
  const real = Date.now.bind(Date);
  Date.now = () => real() + skip;
  window.later = ms => { skip += ms; };
  const sw = new EventTarget(), reg = new EventTarget();
  sw.controller = {};
  sw.register = async () => reg;
  reg.waiting = reg.installing = null;
  reg.update = async () => {
    put({ looks: get().looks + 1 });
    if (!get().net) throw new TypeError('offline');
    if (get().server <= get().active) return;
    const w = new EventTarget();
    w.state = 'installing';
    w.postMessage = m => { if (m.type === 'SKIP_WAITING') { reg.waiting = null; put({ active: get().server }); sw.dispatchEvent(new Event('controllerchange')); } };
    reg.installing = w;
    reg.dispatchEvent(new Event('updatefound'));
    setTimeout(() => { w.state = 'installed'; reg.installing = null; reg.waiting = w; w.dispatchEvent(new Event('statechange')); }, get().slow);
  };
  Object.defineProperty(navigator, 'serviceWorker', { value: sw, configurable: true });
  const fetchIt = window.fetch.bind(window);
  window.fetch = async (u, o) => (String(u) === 'index.html' ? { text: async () => `<script src="js/app.js?v=${get().active}">` } : fetchIt(u, o));
  Object.defineProperty(window, 'caches', { configurable: true, value: {
    keys: async () => [], delete: async () => true, open: async () => ({ match: async () => undefined, put: async () => {}, keys: async () => [] }),
    match: async (u, o) => (get().saved && o && o.cacheName === 'forge-v' + get().active ? {} : undefined) } });
}

const phone = page => page.evaluate(() => window.phone.get());
const set = (page, o) => page.evaluate(o => window.phone.put(o), o);
const ready = page => expect(page.locator('#splash')).toHaveCount(0, { timeout: 10000 });
async function start(page, extra) {
  await page.goto('/seed.html');
  await page.evaluate(([s, x]) => {
    localStorage.clear(); sessionStorage.clear();
    const put = (k, v) => localStorage.setItem('forge_' + k, JSON.stringify(v));
    if (s) { put('settings', s); put('seenRelease', 'v99.99'); put('lastBackup', new Date().toISOString()); }
    Object.keys(x).forEach(k => put(k, x[k]));
  }, [extra === null ? null : PPL, extra || {}]);
  await page.addInitScript(madeUpWorker, NOW);
  await page.goto('/index.html');
  await ready(page);
  await expect.poll(async () => (await phone(page)).looks).toBe(1);   // every opening looks once
}
// To another app and back, `away` ms later.
const turn = (page, how) => page.evaluate(how => {
  Object.defineProperty(document, 'visibilityState', { value: how, configurable: true });
  document.dispatchEvent(new Event('visibilitychange'));
}, how);
async function leaveAndReturn(page, away) {
  await turn(page, 'hidden');
  await page.evaluate(ms => window.later(ms), away === undefined ? 5 * 60000 : away);
  await turn(page, 'visible');
}
const opens = async page => (await phone(page)).opens;
// Long enough for a reload that shouldn't happen to have happened.
async function stays(page, n) {
  await page.waitForTimeout(400);
  expect(await opens(page)).toBe(n);
}
const opensAgain = (page, n) => expect.poll(() => opens(page).catch(() => 0), { timeout: 8000 }).toBe(n);

test('coming back to Home finds a new release and opens it', async ({ page }) => {
  await start(page);
  await set(page, { server: NOW + 1 });
  await leaveAndReturn(page);
  await opensAgain(page, 2);
  await ready(page);
  await expect(page.locator('.home-readout')).toBeVisible();
});

test('one that landed while FORGE was open waits, and opens the next time they come back', async ({ page }) => {
  await start(page);
  await set(page, { server: NOW + 1, active: NOW + 1 });
  await page.evaluate(() => navigator.serviceWorker.dispatchEvent(new Event('controllerchange')));
  await stays(page, 1);
  await leaveAndReturn(page, 1000);   // gone for a second
  await opensAgain(page, 2);
});

test('it never goes round in circles', async ({ page }) => {
  // The page that opens here is always the same one, so FORGE keeps seeing a newer release.
  await start(page);
  await set(page, { server: NOW + 1, active: NOW + 1 });
  await leaveAndReturn(page);
  await opensAgain(page, 2);
  await ready(page);
  for (let i = 0; i < 4; i++) { await leaveAndReturn(page); await stays(page, 2); }
  await set(page, { server: NOW + 2 });   // the one after that is let in, once
  await leaveAndReturn(page);
  await opensAgain(page, 3);
  await ready(page);
  await leaveAndReturn(page);
  await stays(page, 3);
});

test('no new release, no signal, or an older one on the server: nothing happens', async ({ page }) => {
  await start(page);
  await leaveAndReturn(page);
  await stays(page, 1);
  expect((await phone(page)).looks).toBe(2);
  await set(page, { server: NOW + 1, net: false });
  await leaveAndReturn(page);
  await stays(page, 1);
  await set(page, { server: NOW - 1, active: NOW - 1, net: true });
  await leaveAndReturn(page);
  await stays(page, 1);
});

test('without all its files on the phone a release never opens', async ({ page }) => {
  await start(page);
  await set(page, { server: NOW + 1, active: NOW + 1, saved: false });
  await leaveAndReturn(page);
  await stays(page, 1);
});

test('it looks at most once a minute', async ({ page }) => {
  await start(page);
  for (let i = 0; i < 3; i++) await leaveAndReturn(page, 5000);
  expect((await phone(page)).looks).toBe(1);
  await leaveAndReturn(page, 60000);
  expect((await phone(page)).looks).toBe(2);
});

test('slow to arrive: it waits for the next time instead of opening under a thumb', async ({ page }) => {
  await start(page);
  await set(page, { server: NOW + 1, slow: 300 });
  await leaveAndReturn(page);
  await page.evaluate(() => window.later(16000));   // sixteen seconds pass before it lands
  await stays(page, 1);
  expect((await phone(page)).active).toBe(NOW + 1);
  await leaveAndReturn(page);
  await opensAgain(page, 2);
});

test('touched since coming back: it waits', async ({ page }) => {
  await start(page);
  await set(page, { server: NOW + 1, slow: 200 });
  await leaveAndReturn(page);
  await page.locator('.home-readout').click();
  await stays(page, 1);
  expect((await phone(page)).active).toBe(NOW + 1);
});

// Every place where opening again would cost something. Each one stays put, and
// FORGE is let through once it is over (`after`), so the rule isn't just "never".
const tab = (page, t) => page.locator(`.nav-item[data-tab="${t}"]`).click();
const homeTab = page => page.locator('.nav-item[data-tab="home"]').click();
const PLACES = {
  'a workout open, on the set screen': {
    go: async page => {
      await page.evaluate(() => { FORGE.startWorkout(); });
      await page.locator('.wo-item[data-key="bb-flat-bench"]').click();
      await page.locator('#weight-input').fill('135');
    },
    check: async page => { await expect(page.locator('#weight-input')).toHaveValue('135'); }
  },
  'a workout open, looking at Home': {
    go: async page => { await page.evaluate(() => { FORGE.startWorkout(); }); await homeTab(page); },
    check: async page => { await expect(page.locator('.resume-card')).toBeVisible(); }
  },
  'a rest counting down': {
    go: async page => {
      await page.evaluate(() => { FORGE.startWorkout(); });
      await page.locator('.wo-item[data-key="bb-flat-bench"]').click();
      await page.locator('#weight-input').fill('135');
      await page.locator('#reps-input').fill('5');
      await page.locator('button.save-set-btn', { hasText: 'Save set' }).click();
      await homeTab(page);
    }
  },
  'the finished workout on screen': {
    go: async page => {
      await page.evaluate(() => { FORGE.startWorkout(); });
      await page.locator('.wo-item[data-key="bb-flat-bench"]').click();
      await page.locator('#weight-input').fill('135');
      await page.locator('#reps-input').fill('5');
      await page.locator('button.save-set-btn', { hasText: 'Save set' }).click();
      await page.locator('.back-btn').first().click();
      await page.locator('.ov-head .skip-btn', { hasText: 'End' }).click();
      await sayYes(page);
      await expect(page.locator('.recap')).toBeVisible();
    },
    check: async page => { await expect(page.locator('.recap')).toBeVisible(); },
    after: async page => { await homeTab(page); }
  },
  'another day picked': { go: async page => { await page.evaluate(() => FORGE.pickDay('pull-a')); } },
  "the phone's file picker out for a backup": {
    go: async page => {
      await tab(page, 'settings');
      await page.evaluate(() => { document.getElementById('import-file').click = () => {}; FORGE.pickBackup(); });
    },
    after: homeTab
  },
  'a body weight typed and not saved': {
    go: async page => { await tab(page, 'settings'); await page.evaluate(() => { document.getElementById('settings-bw').value = '201'; }); },
    check: async page => { await expect(page.locator('#settings-bw')).toHaveValue('201'); },
    after: homeTab
  },
  'a sheet open': {
    go: async page => { await page.evaluate(() => FORGE.openBreathing()); await expect(page.locator('#info-panel')).toHaveClass(/open/); },
    check: async page => { await expect(page.locator('#info-panel')).toHaveClass(/open/); }
  },
  'a question on screen': {
    go: async page => { await page.evaluate(() => { const d = document.createElement('div'); d.className = 'release-overlay'; d.id = 'ask-overlay'; document.body.appendChild(d); }); },
    after: async page => { await page.evaluate(() => document.getElementById('ask-overlay').remove()); }
  },
  'a new record on screen': {
    go: async page => { await page.evaluate(() => document.getElementById('pr-overlay').classList.add('active')); },
    after: async page => { await page.evaluate(() => document.getElementById('pr-overlay').classList.remove('active')); }
  },
  'something being typed': {
    go: async page => { await page.evaluate(() => { const i = document.createElement('input'); i.id = 't'; document.querySelector('#main-content').appendChild(i); i.focus(); }); },
    after: async page => { await page.evaluate(() => document.getElementById('t').blur()); }
  },
  'the share menu holding a backup': {
    go: async page => {
      await page.evaluate(() => {
        navigator.canShare = () => true;
        navigator.share = () => new Promise((yes, no) => { window.shared = yes; });
        FORGE.exportData();
      });
    },
    after: async page => { await page.evaluate(() => window.shared()); }
  }
};
for (const [what, { go, check, after }] of Object.entries(PLACES)) {
  test(`it never opens again with ${what}`, async ({ page }) => {
    await start(page);
    await go(page);
    await set(page, { server: NOW + 1 });
    await leaveAndReturn(page);
    await stays(page, 1);
    expect((await phone(page)).active, 'the release is on the phone by now').toBe(NOW + 1);
    await leaveAndReturn(page);
    await stays(page, 1);
    if (check) await check(page);
    if (!after) return;
    await after(page);
    await leaveAndReturn(page);
    await opensAgain(page, 2);
  });
}

test('it never opens again with a save that did not land', async ({ page }) => {
  await start(page);
  await set(page, { server: NOW + 1 });
  await page.evaluate(() => {
    const p = Object.getPrototypeOf(localStorage), real = p.setItem;
    const no = function (k, v) { if (this !== sessionStorage && String(k).startsWith('forge_')) throw new Error('full'); return real.call(this, k, v); };
    try { p.setItem = no; } catch (e) {}
    if (localStorage.setItem !== no) localStorage.setItem = no;
    FORGE.setWorkoutSize("light");
  });
  await expect(page.locator('#full-warning')).toHaveCount(1);
  await leaveAndReturn(page);
  await stays(page, 1);
});

test('it never opens again in the middle of the quiz, and does once a program is picked', async ({ page }) => {
  await start(page, null);
  await expect(page.locator('#quiz-overlay')).toHaveCount(1);
  await set(page, { server: NOW + 1 });
  await leaveAndReturn(page);
  await stays(page, 1);
  await expect(page.locator('#quiz-overlay')).toHaveCount(1);
});

test('it never opens again in the practice copy', async ({ page }) => {
  await start(page);
  await page.evaluate(() => sessionStorage.setItem('forge_sandbox', JSON.stringify({ settings: localStorage.getItem('forge_settings'), seenRelease: '"v99.99"' })));
  await page.goto('/index.html');
  await ready(page);
  const n = await opens(page);
  await set(page, { server: NOW + 1 });
  await leaveAndReturn(page);
  await stays(page, n);
});

test('a phone that will not keep the mark never opens again', async ({ page }) => {
  await start(page);
  await set(page, { server: NOW + 1, active: NOW + 1 });
  await page.evaluate(() => {
    const p = Object.getPrototypeOf(sessionStorage), real = p.setItem;
    const no = function (k, v) { if (k === 'forge_opened') throw new Error('blocked'); return real.call(this, k, v); };
    p.setItem = no;
  });
  await leaveAndReturn(page);
  await stays(page, 1);
});

test('everything saved is still there after it opens again', async ({ page }) => {
  await start(page, { notes: { 'bb-flat-bench': 'pins at 3' }, logs: { 'push-a': [{ dayId: 'push-a', slotId: 'push-a', size: 'normal', date: '2026-12-01T18:00:00.000Z', completedAt: '2026-12-01T18:00:00.000Z', durationMin: 50, exercises: [{ id: 'bb-flat-bench', name: 'Bench', completed: true, target: '5', sets: [{ weight: 135, entered: 135, reps: 5, repsDisplay: '5', display: '135 × 5', timestamp: 1 }] }] }] } });
  await page.evaluate(() => { const b = document.querySelector('#welcome-go'); if (b) b.click(); });
  await expect(page.locator('#welcome-overlay')).toHaveCount(0);
  const all = () => page.evaluate(() => Object.fromEntries(Object.keys(localStorage).filter(k => k.startsWith('forge_')).sort().map(k => [k, localStorage.getItem(k)])));
  await set(page, { server: NOW + 1 });
  const before = await all();
  await leaveAndReturn(page);
  await opensAgain(page, 2);
  await ready(page);
  expect(await all()).toEqual(before);
});

// v0.70.8: his phone had v0.70.7 saved and stayed on v0.70.5. It only ever opened
// a new release on Home, with no card up, within 5 seconds of coming back.
for (const t of ['settings', 'tracker', 'prs']) {
  test(`left on ${t}: it opens the new release there, on the same tab`, async ({ page }) => {
    await start(page);
    await tab(page, t);
    await set(page, { server: NOW + 1 });
    await leaveAndReturn(page, 61000);
    await opensAgain(page, 2);
    await ready(page);
    await expect(page.locator('.nav-item.active')).toHaveAttribute('data-tab', t);
    await page.reload();   // only that once: opened by hand, it starts on Home
    await ready(page);
    await expect(page.locator('.nav-item.active')).toHaveAttribute('data-tab', 'home');
  });
}

test('a quick look at another app never costs you your place on another tab', async ({ page }) => {
  await start(page);
  await tab(page, 'tracker');
  await set(page, { server: NOW + 1, active: NOW + 1 });
  await leaveAndReturn(page, 30000);
  await stays(page, 1);
  await leaveAndReturn(page, 61000);
  await opensAgain(page, 2);
});

test("What's new never tapped away: the new release opens, and it is still there to read", async ({ page }) => {
  await start(page, { seenRelease: 'v0.70.2' });
  await expect(page.locator('#release-overlay')).toBeVisible();
  await set(page, { server: NOW + 1 });
  await leaveAndReturn(page);
  await opensAgain(page, 2);
  await ready(page);
  await expect(page.locator('#release-overlay')).toBeVisible();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('forge_seenRelease')))).toBe('v0.70.2');
});

test("What's new asking for a view: it waits for the pick", async ({ page }) => {
  await start(page, { seenRelease: 'v0.64' });
  await expect(page.locator('#view-slider')).toBeVisible();
  await set(page, { server: NOW + 1 });
  await leaveAndReturn(page);
  await stays(page, 1);
});

test('back after two weeks, Welcome back on screen: the new release still opens', async ({ page }) => {
  const at = new Date(Date.now() - 14 * 864e5).toISOString();
  await start(page, { logs: { 'push-a': [{ dayId: 'push-a', slotId: 'push-a', size: 'normal', date: at, completedAt: at, durationMin: 50, exercises: [{ id: 'bb-flat-bench', name: 'Bench', completed: true, target: '5', sets: [{ weight: 135, entered: 135, reps: 5, repsDisplay: '5', display: '135 x 5', timestamp: 1 }] }] }] } });
  await expect(page.locator('#welcome-overlay')).toBeVisible();
  await set(page, { server: NOW + 1 });
  await leaveAndReturn(page);
  await opensAgain(page, 2);
  await ready(page);
  await expect(page.locator('#welcome-overlay')).toBeVisible();
});

test('a weak signal: it lands ten seconds after coming back and opens', async ({ page }) => {
  await start(page);
  await set(page, { server: NOW + 1, slow: 300 });
  await leaveAndReturn(page);
  await page.evaluate(() => window.later(10400));
  await opensAgain(page, 2);
});

test('the file picker cancelled: new releases open again', async ({ page }) => {
  await start(page);
  await tab(page, 'settings');
  await page.evaluate(() => { const f = document.getElementById('import-file'); f.click = () => {}; FORGE.pickBackup(); });
  await set(page, { server: NOW + 1 });
  await leaveAndReturn(page);
  await stays(page, 1);
  await page.evaluate(() => document.getElementById('import-file').dispatchEvent(new Event('cancel')));
  await leaveAndReturn(page);
  await opensAgain(page, 2);
});
