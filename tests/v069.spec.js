// v0.69: the new figures. Him or her as a small looping video, in the color of
// the day, in dark and light, with the drawn figures out of the app.
// The tests' browser can't play the app's own mp4 files (no H.264 in it), which
// makes it a fair stand-in for a phone that won't play them; where a video has
// to run, a small webm takes its place. A real phone checks the real files.
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { test, expect } = require('./no-splash');

test.use({ serviceWorkers: 'block' });   // tests/v0611-sw.spec.js covers it; here every request must pass page.route

const ROOT = path.join(__dirname, '..');
const at = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const { D, F, W } = (() => {
  const ctx = { window: {} };
  vm.createContext(ctx);
  vm.runInContext(['js/config.js', 'js/data.js', 'js/tips.js', 'js/programs.js', 'js/figlist.js'].map(at).join('\n;\n') + '\n;this.out = { D: MOVES, F: FIG_LIST, W: [WARMUPS, FORGE_DATA, PROGRAMS] };', ctx);
  return ctx.out;
})();
// Every `fig:` of every warm-up line, wherever it sits.
const warm = (function dig(v, out) {
  if (v && typeof v === 'object') { if (v.fig && v.text) [].concat(v.fig).forEach(x => out.add(x)); Object.values(v).forEach(x => dig(x, out)); }
  return out;
})(W, new Set());
const TONES = ['power', 'hyper', 'cal', 'core', 'kb'];
const looks = ['m', 'f'].flatMap(b => ['dark', 'light'].flatMap(t => TONES.map(c => `${b}-${t}-${c}`)));
const filesOf = id => looks.flatMap(l => F[id].pics ? F[id].pics.map(p => `${p[0]}-${l}.webp`)
  : [`${F[id].file || id}-${l}.webp`].concat(F[id].still ? [] : `${F[id].file || id}-${l}.mp4`));
const WEBM = path.join(__dirname, 'fixtures', 'loop.webm');   // 3.7 s, as long as the bench press

const PPL = { bodyWeight: 190, bwSet: true, age: 45, workoutSize: 'extended', weightUnit: 'lbs', sizeShift: 33, restPreset: 'short', program: { id: 'ph-ppl' } };
async function open(page, settings = {}) {
  await page.goto('/seed.html');
  await page.evaluate(s => {
    localStorage.clear(); sessionStorage.clear();
    localStorage.setItem('forge_settings', JSON.stringify(s));
    localStorage.setItem('forge_seenRelease', JSON.stringify('v9.99'));
  }, Object.assign({}, PPL, settings));
  await page.goto('/index.html');
  await expect(page.locator('#splash')).toHaveCount(0, { timeout: 10000 });
}
const start = (page, day) => page.evaluate(d => { FORGE.pickDay(d); FORGE.startWorkout(); }, day);
const tip = async (page, id) => {   // any move: added to the workout, then its Tips
  await page.evaluate(id => {
    const list = () => JSON.parse(localStorage.getItem('forge_activeWorkout')).activeWorkoutLog.exercises;
    if (!list().some(e => e.id === id)) FORGE.addExercise(id);
    FORGE.goToExercise(list().findIndex(e => e.id === id));
    FORGE.showInfo();
  }, id);
  await expect(page.locator('#info-panel')).toHaveClass(/open/);
};
const webm = page => page.route(/\/figs\/.*\.mp4$/, r => r.fulfill({ path: WEBM, contentType: 'video/webm' }));
const fig = page => page.evaluate(() => { const c = [...ForgeFigures._live][0]; return c ? { id: c.id, t: c.time, playing: c.playing, held: c.held, stuck: c.stuck } : null; });
const stage = page => page.locator('#info-panel .ffig-stage');
const box = page => page.locator('#info-panel .ffig-box');

// ---- The files ----
test('every move and every warm-up has a figure, and nothing in the list is left over', () => {
  expect(Object.keys(D).filter(id => !F[id])).toEqual([]);
  expect(warm.size).toBeGreaterThan(20);
  expect([...warm].filter(id => !F[id])).toEqual([]);
  expect(Object.keys(F).filter(id => !D[id] && !warm.has(id))).toEqual([]);
});

test('every figure has its files: him and her, dark and light, five day colors', () => {
  const want = new Set(Object.keys(F).flatMap(filesOf)), have = new Set(fs.readdirSync(path.join(ROOT, 'figs')).filter(f => !/^swap-/.test(f)));   // the swap list's sheets: tests/v070.spec.js
  expect([...want].filter(f => !have.has(f))).toEqual([]);
  expect([...have].filter(f => !want.has(f))).toEqual([]);
});

test('the videos are the kind every phone plays, start without the whole file, have no sound and stay small', () => {
  let total = 0;
  const wrong = [];
  for (const f of fs.readdirSync(path.join(ROOT, 'figs'))) {
    const b = fs.readFileSync(path.join(ROOT, 'figs', f));
    total += b.length;
    if (f.endsWith('.webp')) { if (b.toString('latin1', 0, 4) !== 'RIFF' || b.toString('latin1', 8, 12) !== 'WEBP' || b.length > (/^swap-/.test(f) ? 350e3 : 60e3)) wrong.push(f); continue; }
    const moov = b.indexOf('moov'), mdat = b.indexOf('mdat');
    if (b.indexOf('avc1') < 0 || moov < 0 || moov > mdat || b.indexOf('mp4a') >= 0 || b.length > 700e3) wrong.push(f);
  }
  expect(wrong).toEqual([]);
  expect(total).toBeLessThan(200e6);
});

test('the list fits its videos: the tempo bar, the reps and every cue stay inside the loop', () => {
  for (const [id, f] of Object.entries(F)) {
    if (f.still) { expect(f.pics || f.corner, id).toBeTruthy(); continue; }
    const total = f.seq.reduce((s, p) => s + p[1], 0) * (f.walk ? 0 : f.reps || 1);
    if (!f.walk) expect(Math.abs(total - f.d), id).toBeLessThan(0.07);
    expect(f.cues.length, id).toBeGreaterThan(0);
    for (const q of f.cues) for (const s of [q[4], q[5]]) if (Array.isArray(s)) for (const [a, b] of s) {
      expect(a, id).toBeGreaterThanOrEqual(0); expect(b, id).toBeGreaterThan(a); expect(b, id).toBeLessThanOrEqual(f.d + 0.01);
    }
  }
});

// ---- The service worker ----
test('the figures are never part of a release: not in the install list, kept when a new one takes over', async () => {
  const src = at('sw.js');
  expect(src.slice(src.indexOf('ASSETS = ['), src.indexOf('];'))).not.toMatch(/figs\//);
  const on = {}, names = ['forge-v1', 'forge-v94', 'forge-v95', 'forge-figs', 'old'], gone = [];
  const self = { location: new URL('https://forge.test/Forge/sw.js'), addEventListener: (k, f) => { on[k] = f; }, clients: { claim: async () => {} } };
  const caches = { keys: async () => names, delete: async n => { gone.push(n); }, open: async () => ({}), match: async () => undefined };
  vm.runInNewContext(src.replace(/CACHE_VERSION = 'v\d+'/, "CACHE_VERSION = 'v95'"), { self, caches, URL, Set, Promise, Number, Error, fetch: async () => { throw new Error('asked'); }, Request });
  let p; on.activate({ waitUntil: x => { p = x; } }); await p;
  expect(gone.sort()).toEqual(['forge-v1', 'old']);
  let took = false;
  on.fetch({ request: { url: 'https://forge.test/Forge/figs/bb-curls-m-dark-power.mp4', method: 'GET', mode: 'cors' }, respondWith: () => { took = true; } });
  expect(took).toBe(false);
});

// ---- The right one ----
for (const [day, tone] of [['push-a', 'power'], ['push-b', 'hyper'], ['cal-push', 'cal'], ['back-core', 'core'], ['kb-full', 'kb']]) {
  test('the figure follows the body, the theme and the color of the day: ' + tone, async ({ page }) => {
    const asked = [];
    await page.route(/\/figs\//, r => { asked.push(r.request().url().split('/').pop()); return r.continue(); });
    for (const [s, l] of [[{}, 'm-dark'], [{ figure: 'female' }, 'f-dark'], [{ theme: 'light' }, 'm-light'], [{ theme: 'light', figure: 'female' }, 'f-light']]) {
      asked.length = 0;
      await open(page, s);
      await page.evaluate(() => { ForgeFigures.fetchDay = async () => 0; });
      await start(page, day);
      await tip(page, 'bb-curls');
      await expect.poll(() => asked.slice().sort()).toEqual([`bb-curls-${l}-${tone}.mp4`, `bb-curls-${l}-${tone}.webp`]);
    }
  });
}

// ---- Playing ----
test('it plays by itself with the tempo bar and reps following, a tap pauses it, and leaving frees it', async ({ page }) => {
  await webm(page);
  await open(page);
  await start(page, 'push-a');
  await tip(page, 'bb-curls');
  await expect(box(page)).toHaveClass(/live/);
  const v = page.locator('#info-panel video');
  for (const a of ['muted', 'loop', 'playsinline', 'webkit-playsinline']) expect(await v.getAttribute(a), a).not.toBeNull();
  expect(await v.evaluate(x => x.muted)).toBe(true);
  expect(await v.getAttribute('controls')).toBeNull();
  await expect(page.locator('#info-panel .ffig-tempo .lab')).toHaveText(['Curl 1s', 'Squeeze 0.4s', 'Lower 2s', 'Reset 0.3s']);
  await expect(page.locator('#info-panel .count')).toHaveText('REP 01');
  await expect(page.locator('#info-panel .lbl')).toHaveClass(/\bon\b/, { timeout: 5000 });      // ELBOWS STAY lights at the top
  await expect(page.locator('#info-panel .seg.on .lab')).toHaveText('Lower 2s', { timeout: 5000 });
  await expect(page.locator('#info-panel .count')).toHaveText('REP 02', { timeout: 6000 });
  await box(page).click();
  expect((await fig(page)).playing).toBe(false);
  await expect(page.locator('#info-panel .state')).toHaveText('PAUSED');
  expect(await v.evaluate(x => x.paused)).toBe(true);
  await box(page).click();
  await expect(page.locator('#info-panel .state')).toHaveText('');
  expect((await fig(page)).playing).toBe(true);
  await page.evaluate(() => FORGE.dismissPanel());
  await expect(page.locator('#info-panel')).not.toHaveClass(/open/);
  expect(await page.evaluate(() => ForgeFigures._live.size)).toBe(0);
  await expect.poll(() => v.evaluate(x => x.paused && !x.getAttribute('src'))).toBe(true);
});

test('Reduce Motion on: the figures still move, as Jonny ruled in v0.61.2', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await webm(page);
  await open(page);
  await start(page, 'push-a');
  await tip(page, 'bb-curls');
  await expect(box(page)).toHaveClass(/live/);
  expect((await fig(page)).playing).toBe(true);
});

test('Low Power Mode: a phone that won\u2019t start it shows the picture and says a tap plays it', async ({ page }) => {
  await webm(page);
  await page.addInitScript(() => {
    const play = HTMLMediaElement.prototype.play;
    window.__refuse = true;
    HTMLMediaElement.prototype.play = function () { return window.__refuse ? Promise.reject(new DOMException('no', 'NotAllowedError')) : play.call(this); };
  });
  await open(page);
  await start(page, 'push-a');
  await tip(page, 'bb-curls');
  await expect(page.locator('#info-panel .state')).toHaveText('TAP TO PLAY');
  await expect(box(page)).not.toHaveClass(/live/);
  await expect(page.locator('#info-panel .ffig-stage img')).toBeVisible();
  await page.evaluate(() => { window.__refuse = false; });
  await box(page).click();
  await expect(box(page)).toHaveClass(/live/);
  await expect(page.locator('#info-panel .state')).toHaveText('');
});

for (const [why, how] of [['the file is broken', r => r.fulfill({ body: 'not a video', contentType: 'video/mp4' })], ['it never arrives', r => r.abort()]]) {
  test('a video that can\u2019t play leaves the picture and the tip alone: ' + why, async ({ page }) => {
    const errors = [];
    page.on('pageerror', e => errors.push(String(e)));
    await page.route(/\/figs\/.*\.mp4$/, how);
    await open(page);
    await start(page, 'push-a');
    await tip(page, 'bb-curls');
    await expect.poll(async () => (await fig(page)).stuck).toBe(true);
    await expect(page.locator('#info-panel .ffig-stage img')).toBeVisible();
    await expect(box(page)).not.toHaveClass(/live/);
    await expect(page.locator('#info-panel .state')).toHaveText('');
    await box(page).click();                                           // nothing to play, nothing breaks
    await expect(page.locator('#info-panel .tip-steps').first()).toBeVisible();
    expect(errors).toEqual([]);
  });
}

test('a hold is one picture with no tempo bar and nothing to tap; the neck holds show front, back and side', async ({ page }) => {
  await open(page);
  await start(page, 'push-a');
  await tip(page, 'plank');
  await expect(page.locator('#info-panel .ffig-stage img')).toBeVisible();
  await expect(page.locator('#info-panel video')).toHaveCount(0);
  await expect(page.locator('#info-panel .ffig-tempo')).toHaveCount(0);
  await expect(page.locator('#info-panel .count')).toHaveText('1:00');
  await page.evaluate(() => FORGE.dismissPanel());
  await expect(page.locator('#info-panel')).not.toHaveClass(/open/);
  await page.waitForTimeout(100);
  await tip(page, 'neck-isometrics');
  await expect(page.locator('#info-panel .count')).toHaveText('FRONT 0:10');
  await expect(page.locator('#info-panel .count')).toHaveText('BACK 0:10', { timeout: 6000 });
  await expect(page.locator('#info-panel .lbl').first()).toHaveText('HEAD STILL');
});

test('a warm-up line with two moves shows both figures', async ({ page }) => {
  await webm(page);
  await open(page);
  const found = await page.evaluate(() => {
    for (const [id, w] of Object.entries(FORGE_DATA.workouts)) {
      const i = ((w.warmup || {}).movements || []).findIndex(m => m && Array.isArray(m.fig) && m.fig.length === 2);
      if (i >= 0) return { id, i };
    }
  });
  await start(page, found.id);
  await page.evaluate(i => FORGE.showWarmupInfo(i), found.i);
  await expect(page.locator('#info-panel .ffig-box')).toHaveCount(2);
  expect(await page.evaluate(() => ForgeFigures._live.size)).toBe(2);
});

// ---- Signal ----
test('no signal and nothing saved: the tip stands alone', async ({ page, context }) => {
  await open(page);
  await page.evaluate(() => { ForgeFigures.fetchDay = async () => 0; });
  await start(page, 'push-a');
  await context.setOffline(true);
  await tip(page, 'bb-curls');
  await expect(page.locator('#info-panel .ffig-wrap')).toHaveCount(0);
  await expect(page.locator('#info-panel .tip-steps').first()).toBeVisible();
  expect(await page.evaluate(() => ForgeFigures._live.size)).toBe(0);
});

test('starting a workout saves its figures, warm-up too, and they play with no signal', async ({ page, context }) => {
  await webm(page);
  await open(page);
  await start(page, 'push-a');
  const want = await page.evaluate(() => {
    const w = FORGE_DATA.workouts['push-a'];
    return [...new Set(w.warmup.movements.flatMap(m => m.fig || []).concat(JSON.parse(localStorage.getItem('forge_activeWorkout')).activeWorkoutLog.exercises.map(e => e.id)))]
      .flatMap(id => { const f = FIG_LIST[id], n = f.file || id; return f.pics ? f.pics.map(p => p[0] + '-m-dark-power.webp') : f.still ? [n + '-m-dark-power.webp'] : [n + '-m-dark-power.webp', n + '-m-dark-power.mp4']; });
  });
  const saved = () => page.evaluate(async () => (await (await caches.open('forge-figs')).keys()).map(r => r.url.split('/').pop()));
  await expect.poll(async () => { const h = await saved(); return want.filter(f => !h.includes(f)); }, { timeout: 30000 }).toEqual([]);
  await expect.poll(saved, { timeout: 30000 }).toContain('swap-1-m-dark-power.webp');   // and the swap list's pictures (v0.70)
  expect((await saved()).length).toBe(new Set(want).size + 1);         // the day's, and only the day's
  await context.setOffline(true);
  await tip(page, 'bb-flat-bench');
  await expect(box(page)).toHaveClass(/live/);
});

// ---- On the screen (these need a browser with layout) ----
for (const view of ['classic', 'ez']) for (const width of [320, 360, 390]) {
  test(`the panel is square, nothing sticks out and the sheet still scrolls: ${view} at ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 640 });
    await webm(page);
    await open(page, { view });
    await start(page, 'push-a');
    await tip(page, 'bb-curls');
    await expect(box(page)).toHaveClass(/live/);
    const got = await page.evaluate(() => {
      const p = document.getElementById('info-panel'), r = s => p.querySelector(s).getBoundingClientRect();
      const b = r('.ffig-box'), s = r('.ffig-stage'), v = r('video'), i = r('img');
      return { box: [b.width, b.height], stage: [s.width, s.height], same: Math.abs(v.width - i.width) + Math.abs(v.left - i.left) + Math.abs(v.top - i.top),
        wide: p.scrollWidth - p.clientWidth, right: b.right <= innerWidth && b.left >= 0, tall: p.scrollHeight - p.clientHeight,
        plate: getComputedStyle(p.querySelector('.ffig-box')).backgroundColor };
    });
    expect(Math.abs(got.box[0] - got.box[1])).toBeLessThan(1.5);
    expect(Math.abs(got.stage[0] - got.stage[1])).toBeLessThan(1.5);
    expect(got.same).toBeLessThan(1);
    expect(got.wide).toBeLessThanOrEqual(0);
    expect(got.right).toBe(true);
    expect(got.tall).toBeGreaterThan(50);
    expect(got.plate).toBe('rgb(17, 19, 22)');
    expect(await page.evaluate(() => { const p = document.getElementById('info-panel'); p.scrollTop = 200; return p.scrollTop; })).toBe(200);
  });

  test(`every word on every figure stays inside its panel: ${view} at ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.route(/\/figs\//, r => r.abort());
    await open(page, { view });
    await page.evaluate(() => document.fonts.ready);
    const out = await page.evaluate(async () => {
      await Promise.all(['600 12px "Barlow Condensed"', '400 12px "JetBrains Mono"'].map(f => document.fonts.load(f)));
      const host = document.createElement('div');
      host.innerHTML = '<div class="ffig-wrap"><div class="ffig-box"><div class="ffig-stage"><svg class="ffig" viewBox="0 0 300 300"></svg></div></div></div>';
      document.body.appendChild(host);
      const svg = host.querySelector('svg'), bad = [];
      for (const [id, f] of Object.entries(FIG_LIST)) {
        const rows = [['chrome', f.name || id.toUpperCase(), 16, 21, 'start']]
          .concat((f.pics ? f.pics.flatMap(p => p[2]) : f.cues).map(q => ['lbl', q[0], q[1], q[2], q[3]]));
        for (const [cls, t, x, y, a] of rows) {
          svg.innerHTML = `<text class="${cls}" x="${x}" y="${y}" text-anchor="${a}">${t}</text>`;
          const b = svg.firstChild.getBBox();
          if (b.x < 3 || b.x + b.width > 297 || b.y < 3 || b.y + b.height > 297) bad.push(`${id}: ${t} ${Math.round(b.x)} to ${Math.round(b.x + b.width)}`);
        }
      }
      return bad;
    });
    expect(out).toEqual([]);
  });
}
