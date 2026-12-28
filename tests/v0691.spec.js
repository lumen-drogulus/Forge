// v0.69.1: a phone that is slow to draw, or that holds videos back, like an
// iPhone in Low Power Mode. The opening strike never skips a part, and a figure
// that doesn't start says so and starts on a tap.
// No test here is an iPhone. The slow frames and the refusals are made up, after
// what WebKit says it does: 30 frames a second, and no video without a tap.
const fs = require('fs');
const path = require('path');
const { test, expect } = require('./no-splash');

test.use({ serviceWorkers: 'block' });

const PPL = { bodyWeight: 190, bwSet: true, age: 45, workoutSize: 'extended', weightUnit: 'lbs', sizeShift: 33, restPreset: 'short', program: { id: 'ph-ppl' } };
async function seed(page, settings = {}) {
  await page.goto('/seed.html');
  await page.evaluate(s => {
    localStorage.clear(); sessionStorage.clear();
    localStorage.setItem('forge_settings', JSON.stringify(s));
    localStorage.setItem('forge_seenRelease', JSON.stringify('v9.99'));
  }, Object.assign({}, PPL, settings));
}

// On a draft pull request the pictures go into the log (IMG|name|part|...), to be looked at.
const isDraft = (() => { try { return JSON.parse(fs.readFileSync(process.env.GITHUB_EVENT_PATH, 'utf8')).pull_request.draft === true; } catch (e) { return false; } })();
async function picture(page, name) {
  if (!isDraft || test.info().retry) return;
  const s = (await page.screenshot({ type: 'jpeg', quality: 60 })).toString('base64');
  for (let i = 0; i * 4000 < s.length; i++) console.log(`IMG|${name}.jpg|${i}|${s.slice(i * 4000, i * 4000 + 4000)}`);
}

// ---- The opening strike ----
test.describe('the strike', () => {
  test.use({ realSplash: true });

  // The test draws the frames: __frame(ms) is one, at that time on the phone's clock.
  // The long timer behind the splash is kept back, so only the strike can end it.
  const byHand = page => page.addInitScript(() => {
    let q = [];
    window.requestAnimationFrame = f => q.push(f);
    window.cancelAnimationFrame = () => {};
    const later = window.setTimeout;
    window.setTimeout = function (f, ms, ...a) { if (ms === 6000) { window.__long = f; return 0; } return later.call(window, f, ms, ...a); };
    window.__now = null; window.__sparks = null; window.__swing = null;
    const g = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function () { if (this.id === 'splash-sparks' && window.__sparks === null) window.__sparks = window.__swing.currentTime; return g.apply(this, arguments); };
    const an = Element.prototype.animate;
    Element.prototype.animate = function () {
      let a = an.apply(this, arguments);
      if (!a.pause) {   // a stand-in without animations: one that runs on the phone's clock, as a real one does
        let from = null, held = null;
        a = { playState: 'running', pause() { held = this.currentTime; this.playState = 'paused'; }, cancel() { this.playState = 'idle'; },
          get currentTime() { if (held !== null) return held; if (window.__now === null) return 0; if (from === null) from = window.__now; return window.__now - from; }, set currentTime(t) { held = t; } };
      }
      if (this.getAttribute('class') === 'fx-swing' && !window.__swing) window.__swing = a;
      return a;
    };
    window.__frame = ms => {
      window.__now = ms;
      const run = q; q = []; run.forEach(f => f(ms));
      const s = document.getElementById('splash');
      return { t: window.__swing.currentTime, sparks: window.__sparks, up: !!s && !s.classList.contains('hidden') };
    };
  });
  const film = (page, gap, n) => page.evaluate(([gap, n]) => { const out = []; for (let i = 0; i < n; i++) out.push(window.__frame(1000 + i * gap)); return out; }, [gap, n]);

  for (const [what, gap] of [['60 frames a second', 1000 / 60], ['30, as in Low Power Mode', 1000 / 30], ['a slow 16', 62]]) {
    test('it takes the same time at ' + what, async ({ page }) => {
      await seed(page);
      await byHand(page);
      await page.goto('/index.html');
      const f = await film(page, gap, Math.ceil(2300 / gap));
      f.forEach((x, i) => { if (x.up) expect(Math.abs(x.t - i * gap)).toBeLessThan(1); });
      const hit = f.find(x => x.sparks !== null).sparks;
      expect(hit).toBeGreaterThanOrEqual(740); expect(hit).toBeLessThan(740 + gap + 1);
      const gone = f.findIndex(x => !x.up) * gap;
      expect(gone).toBeGreaterThanOrEqual(1999); expect(gone).toBeLessThan(2001 + gap);
    });
  }

  test('a phone that draws a frame now and then sees every part of it, slower, and none is skipped', async ({ page }) => {
    await seed(page);
    await byHand(page);
    await page.goto('/index.html');
    const f = await film(page, 700, 40);
    const seen = f.filter(x => x.up).map(x => x.t);
    expect(seen[0]).toBe(0);
    seen.forEach((t, i) => { if (i) { expect(t - seen[i - 1]).toBeGreaterThan(0); expect(t - seen[i - 1]).toBeLessThanOrEqual(66); } });
    expect(seen.filter(t => t < 360).length).toBeGreaterThan(4);          // the hammer going up
    expect(seen.filter(t => t > 420 && t < 740).length).toBeGreaterThan(3); // and coming down
    expect(seen[seen.length - 1]).toBeGreaterThan(1900);                  // cooled, and the name is there
    expect(f[f.length - 1].up).toBe(false);
  });

  test('an iPhone holds the first picture until it draws steadily, then plays all of it', async ({ page }) => {
    await seed(page);
    await byHand(page);
    await page.addInitScript(() => { window.CSS = { supports: (p, v) => p === '-webkit-touch-callout' && v === 'none', escape: s => s }; });
    await page.goto('/index.html');
    const t = await page.evaluate(() => {
      const out = []; let ms = 1000;
      for (const gap of [0, 400, 16, 16, 300].concat(Array(200).fill(1000 / 60))) { ms += gap; out.push([ms, window.__frame(ms)]); }
      return out;
    });
    const go = t.findIndex(x => x[1].t > 0);
    expect(t[go][0] - t[4][0]).toBeGreaterThan(340); expect(t[go][0] - t[4][0]).toBeLessThan(400);   // from the last hitch
    expect(t[go][1].t).toBeLessThan(20);                                                               // from the very beginning
    const gone = t.find(x => !x[1].up)[0] - t[go][0];
    expect(gone).toBeGreaterThan(1970); expect(gone).toBeLessThan(2030);
    // Never steady: it starts all the same.
    await seed(page);
    await page.goto('/index.html');
    expect((await film(page, 200, 14)).pop().t).toBeGreaterThan(0);
  });

  test('a page that never draws still opens', async ({ page }) => {
    await seed(page);
    await byHand(page);
    await page.goto('/index.html');
    await page.waitForTimeout(300);
    await expect(page.locator('#splash')).not.toHaveClass(/hidden/);
    await page.evaluate(() => window.__long());
    await expect(page.locator('#splash')).toHaveCount(0, { timeout: 5000 });
    await expect(page.locator('.home-dock .start-btn, #home-dock button').first()).toBeVisible();
  });

  test('stuck for most of a second at the start: the real strike still plays from the beginning (browser)', async ({ page }) => {
    await seed(page);
    await page.addInitScript(() => {
      const raf = window.requestAnimationFrame.bind(window);
      let n = 0;
      window.__seen = [];
      window.requestAnimationFrame = f => raf(t => {
        if (++n === 1) { f(t); const end = performance.now() + 800; while (performance.now() < end); window.__free = performance.now(); return; }
        f(t);
      });
      const look = () => {
        const s = document.getElementById('splash'), w = document.querySelector('#splash-mark .fx-swing');
        if (!s || s.classList.contains('hidden')) { window.__gone = performance.now(); return; }
        if (w) { const m = /matrix\(([^,]+),([^,]+)/.exec(getComputedStyle(w).transform); window.__seen.push(m ? Math.round(Math.atan2(+m[2], +m[1]) * 180 / Math.PI) : 0); }
        raf(look);
      };
      document.addEventListener('DOMContentLoaded', () => raf(look));
    });
    await page.goto('/index.html');
    await expect(page.locator('#splash')).toHaveCount(0, { timeout: 15000 });
    const r = await page.evaluate(() => ({ seen: window.__seen, held: window.__gone - window.__free }));
    const top = r.seen.findIndex(a => a >= 57);
    expect(top).toBeGreaterThan(0);
    expect(r.seen.slice(0, top).filter(a => a > 0 && a < 57).length).toBeGreaterThan(2);   // it was seen going up
    expect(r.held).toBeGreaterThan(1850);                                                  // and it had its full time
  });
});

// ---- The figures ----
const webm = page => page.route(/\/figs\/.*\.mp4$/, r => r.fulfill({ path: path.join(__dirname, 'fixtures', 'loop.webm'), contentType: 'video/webm' }));
const box = page => page.locator('#info-panel .ffig-box');
const state = page => page.locator('#info-panel .state');
async function bench(page, settings) {
  await webm(page);
  await seed(page, settings);
  await page.goto('/index.html');
  await expect(page.locator('#splash')).toHaveCount(0, { timeout: 10000 });
  await page.evaluate(() => {
    FORGE.pickDay('push-a'); FORGE.startWorkout();
    FORGE.goToExercise(JSON.parse(localStorage.getItem('forge_activeWorkout')).activeWorkoutLog.exercises.findIndex(e => e.id === 'bb-flat-bench'));
  });
}
const openTips = page => page.locator('.exercise-actions button', { hasText: 'Tips' }).click();

test('Low Power Mode: the tap that opens Tips counts for the figure, so it plays', async ({ page }) => {
  // As WebKit does it: a video plays once it was loaded or started inside a tap.
  await page.addInitScript(() => {
    const P = HTMLMediaElement.prototype, play = P.play, load = P.load, ok = new WeakSet();
    let tap = false;
    window.addEventListener('click', () => { tap = true; }, true);
    window.addEventListener('click', () => { tap = false; });          // only while the tap is being handled
    P.load = function () { if (tap) ok.add(this); return load.call(this); };
    P.play = function () { if (tap) ok.add(this); return ok.has(this) ? play.call(this) : Promise.reject(new DOMException('no', 'NotAllowedError')); };
  });
  await bench(page);
  await openTips(page);
  await expect(box(page)).toHaveClass(/live/);
  await expect(state(page)).toHaveText('');
});

test('a video that neither starts nor says why: TAP TO PLAY, and the tap plays it', async ({ page }) => {
  await page.addInitScript(() => {
    const play = HTMLMediaElement.prototype.play;
    window.__refuse = true;
    HTMLMediaElement.prototype.play = function () { return window.__refuse ? new Promise(() => {}) : play.call(this); };
  });
  await bench(page);
  await openTips(page);
  await expect(state(page)).toHaveText('TAP TO PLAY', { timeout: 5000 });
  await expect(page.locator('#info-panel .ffig-stage img')).toBeVisible();
  await expect(box(page)).toHaveAttribute('aria-label', /Tap to play\.$/);
  await page.evaluate(() => { window.__refuse = false; });
  await box(page).click();
  await expect(box(page)).toHaveClass(/live/);
  await expect(state(page)).toHaveText('');
});

test('a video the phone stops by itself says TAP TO PLAY; one that starts late takes it back', async ({ page }) => {
  await bench(page);
  await openTips(page);
  await expect(box(page)).toHaveClass(/live/);
  const v = page.locator('#info-panel video');
  await v.evaluate(x => { x.pause(); x.dispatchEvent(new Event('pause')); });
  await expect(state(page)).toHaveText('TAP TO PLAY', { timeout: 5000 });
  await v.evaluate(x => { x.play(); });
  await expect(state(page)).toHaveText('');
  await box(page).click();                                          // his own tap is still a pause
  await expect(state(page)).toHaveText('PAUSED');
  await page.waitForTimeout(1500);
  await expect(state(page)).toHaveText('PAUSED');
});

for (const view of ['classic', 'ez']) for (const theme of ['dark', 'light']) for (const w of [320, 390]) {
  test(`TAP TO PLAY is big enough to read and stays in its corner: ${view}, ${theme}, ${w} (browser)`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: 740 });
    await page.addInitScript(() => { HTMLMediaElement.prototype.play = () => Promise.reject(new DOMException('no', 'NotAllowedError')); });
    await bench(page, { view, theme });
    await openTips(page);
    await expect(state(page)).toHaveText('TAP TO PLAY');
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(500);   // the sheet has slid up
    await picture(page, `tap-${view}-${theme}-${w}`);
    const r = await page.evaluate(() => {
      const q = s => document.querySelector('#info-panel ' + s), b = s => q(s).getBoundingClientRect(), t = b('.state'), n = b('.count'), p = b('.ffig-box');
      const cues = [...document.querySelectorAll('#info-panel .lbl')].filter(e => e.style.display !== 'none').map(e => e.getBoundingClientRect());
      return { size: parseFloat(getComputedStyle(q('.state')).fontSize) * b('.ffig').width / 300, gap: n.left - t.right, in: t.left > p.left && t.bottom < p.bottom,
        clear: cues.every(c => c.right < t.left || c.left > t.right || c.bottom < t.top || c.top > t.bottom) };
    });
    expect(r.size).toBeGreaterThan(9.9);
    expect(r.gap).toBeGreaterThan(8);
    expect(r).toMatchObject({ in: true, clear: true });
  });
}

// ---- On an iPhone's home screen ----
// The status bar and the swipe-up bar of an iPhone with a notch are written into
// the files, because no setting here has them. The short page follows what people
// measured on iPhones: WebKit bugs 254868 and 301994.
async function installed(page, { view, theme, inner, screen }) {
  const ROOT = path.join(__dirname, '..');
  await page.route(/\/(css|js)\/(styles\.css|ez\.css|app\.js)/, r => {
    const f = new URL(r.request().url()).pathname;
    const body = fs.readFileSync(path.join(ROOT, f), 'utf8')
      .replace(/env\(safe-area-inset-top, ?0px\)/g, '47px').replace(/env\(safe-area-inset-bottom, ?0px\)/g, '34px');
    return r.fulfill({ body, contentType: f.endsWith('.js') ? 'text/javascript' : 'text/css' });
  });
  await page.setViewportSize({ width: 390, height: inner });
  await page.addInitScript(h => {
    Object.defineProperty(navigator, 'standalone', { value: true, configurable: true });
    Object.defineProperty(window.screen, 'height', { value: h, configurable: true });
    Object.defineProperty(window.screen, 'width', { value: 390, configurable: true });
  }, screen);
  await seed(page, { view, theme });
  await page.goto('/index.html');
  await expect(page.locator('#splash')).toHaveCount(0, { timeout: 10000 });
}
const low = page => page.evaluate(() => {
  const n = document.getElementById('bottom-nav'), r = n.getBoundingClientRect(), i = n.querySelector('.nav-item').getBoundingClientRect();
  return { app: document.getElementById('app').getBoundingClientRect().bottom - innerHeight, bar: innerHeight - r.bottom, label: innerHeight - i.bottom, short: document.documentElement.hasAttribute('data-short') };
});

for (const view of ['classic', 'ez']) for (const theme of ['dark', 'light']) {
  test(`installed, whole screen: the tabs are at the bottom, clear of the swipe-up bar: ${view}, ${theme} (browser)`, async ({ page }) => {
    await installed(page, { view, theme, inner: 844, screen: 844 });
    await page.waitForTimeout(1700);
    const r = await low(page);
    expect(r.short).toBe(false);
    expect(Math.abs(r.app)).toBeLessThan(1);
    expect(r.bar).toBeLessThanOrEqual(view === 'ez' ? 34.5 : 0.5);
    expect(r.label).toBeGreaterThanOrEqual(33.5); expect(r.label).toBeLessThan(40);
    await picture(page, `whole-${view}-${theme}`);
  });

  test(`installed, iOS keeps the end of the screen: no second gap under the tabs or in a sheet: ${view}, ${theme} (browser)`, async ({ page }) => {
    await installed(page, { view, theme, inner: 797, screen: 844 });
    await expect.poll(async () => (await low(page)).short, { timeout: 6000 }).toBe(true);
    const r = await low(page);
    expect(Math.abs(r.app)).toBeLessThan(1);
    expect(r.label).toBeGreaterThanOrEqual(4); expect(r.label).toBeLessThan(16);
    await picture(page, `short-${view}-${theme}`);
    await page.evaluate(() => { FORGE.pickDay('push-a'); FORGE.startWorkout(); FORGE.goToExercise(0); FORGE.showInfo(); });
    await expect(page.locator('#info-panel')).toHaveClass(/open/);
    expect(await page.locator('#info-panel').evaluate(p => getComputedStyle(p).paddingBottom)).toBe('24px');
  });
}

test('installed: the page iOS opens short and then makes taller ends up whole, and only there', async ({ page }) => {
  await page.addInitScript(() => {
    if (sessionStorage.getItem('tab')) return;
    Object.defineProperty(navigator, 'standalone', { value: true, configurable: true });
    let h = 797;
    Object.defineProperty(window, 'innerHeight', { get: () => h, configurable: true });
    Object.defineProperty(HTMLElement.prototype, 'offsetHeight', { get() { return this.style.height === '100vh' ? 844 : 0; }, configurable: true });
    window.__grow = to => { h = to; window.dispatchEvent(new Event('resize')); };
  });
  await seed(page);
  await page.goto('/index.html');
  const is = () => page.evaluate(() => [document.documentElement.getAttribute('data-app'), document.documentElement.hasAttribute('data-short')]);
  expect((await is())[0]).toBe('ios');                              // asks for the whole screen
  await expect.poll(is, { timeout: 5000 }).toEqual(['ios', true]);  // didn't get it: everything fits what there is
  await page.evaluate(() => window.__grow(844));
  await expect.poll(is, { timeout: 5000 }).toEqual(['ios', false]);
  await seed(page);
  await page.evaluate(() => sessionStorage.setItem('tab', '1'));
  await page.goto('/index.html');
  expect(await is()).toEqual([null, false]);                        // Safari, Android and computers: nothing changes
});

test('everything at the bottom leaves room for the swipe-up bar the same way', () => {
  const css = ['styles', 'ez', 'figures'].map(f => fs.readFileSync(path.join(__dirname, '..', 'css', f + '.css'), 'utf8')).join('');
  expect(css.match(/safe-area-inset-bottom/g)).toHaveLength(1);
});
