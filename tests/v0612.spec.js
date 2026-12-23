// v0.61.2: a fix release from the first outside test, on an iPhone.
// The "real touches" and "fits" tests need a browser with layout.
const { test, expect } = require('./no-splash');
const fs = require('fs');
const path = require('path');

const DAY = 86400000;
const ago = n => new Date(Date.now() - n * DAY).toISOString();
const PPL = { bodyWeight: 190, workoutSize: 'normal', weightUnit: 'lbs', sizeShift: 33, restPreset: 'short', program: { id: 'ph-ppl' } };
const set = (w, r) => ({ weight: w, entered: w, reps: r, repsDisplay: String(r), display: `${w} × ${r}`, timestamp: 1 });
const pair = (w, r) => Object.assign(set(w, r), { perHand: true, display: `2×${w} × ${r}` });
const move = (id, name, list) => ({ id, name, completed: true, sets: list });
const entry = (dayId, n, exercises) => ({ dayId, slotId: dayId, size: 'normal', rest: 'short', date: ago(n), completedAt: ago(n), durationMin: 60, exercises });
const LOGS = {
  'push-a': [entry('push-a', 9, [move('bb-flat-bench', 'Barbell Flat Bench Press', [set(185, 5), set(185, 5)])])],
  'push-b': [entry('push-b', 6, [move('db-incline-press', 'Dumbbell Incline Press', [pair(102.5, 10), pair(102.5, 10), pair(102.5, 9), pair(102.5, 8)])])]
};
const PRS = { 'bb-flat-bench': { name: 'Barbell Flat Bench Press', mode: 'weight', weight: 185, entered: 185, weightMode: 'free', reps: 5, e1rm: 216, date: ago(9), prVersion: 3 } };

async function seeded(page, settings) {
  await page.goto('/seed.html');
  await page.evaluate(([l, s, p]) => {
    localStorage.clear();
    localStorage.setItem('forge_logs', JSON.stringify(l));
    localStorage.setItem('forge_prs', JSON.stringify(p));
    localStorage.setItem('forge_settings', JSON.stringify(s));
    localStorage.setItem('forge_seenRelease', JSON.stringify('v9.99'));
  }, [LOGS, Object.assign({}, PPL, settings), PRS]);
  await page.goto('/index.html');
  await expect(page.locator('#splash')).toHaveCount(0, { timeout: 10000 });
  if (await page.locator('#welcome-go').count()) await page.locator('#welcome-go').click();
}
async function open(page, dayId, name) {
  await page.evaluate(d => FORGE.pickDay(d), dayId);
  await page.locator('.start-btn').click();
  await page.locator('.start-confirm').click();
  await page.locator('.wo-item', { hasText: name }).first().click();
}
const panel = page => page.locator('#info-panel');
const OPEN = /\bopen\b/;
async function tips(page) {
  await page.locator('.exercise-actions button', { hasText: 'Tips' }).click();
  await expect(panel(page)).toHaveClass(OPEN);
  await page.waitForTimeout(400);   // it has finished sliding up
}

// ---- 1. Animations play on every phone ----
for (const motion of ['reduce', 'no-preference']) {
  test.describe('Reduce Motion: ' + motion, () => {
    test.beforeEach(async ({ page }) => {
      await page.emulateMedia({ reducedMotion: motion });
      // Every animation the page starts, by element, and which canvases draw.
      await page.addInitScript(() => {
        window.__fx = [];
        const a = Element.prototype.animate;
        Element.prototype.animate = function (frames) {
          window.__fx.push((this.getAttribute('class') || this.id || '') + ' ' + JSON.stringify(frames));
          return a.apply(this, arguments);
        };
        const g = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function () { window.__fx.push('canvas ' + this.id); return g.apply(this, arguments); };
      });
    });
    const saw = (page, a, b) => page.evaluate(([x, y]) => window.__fx.some(s => s.indexOf(x) === 0 && s.indexOf(y || '') !== -1), [a, b]);

    test.describe('real splash', () => {
      test.use({ realSplash: true });
      test('the opening logo swings the hammer and throws sparks', async ({ page }) => {
        await seeded(page);
        expect(await saw(page, 'fx-swing', 'rotate(58deg)')).toBe(true);
        expect(await saw(page, 'fx-shake')).toBe(true);
        expect(await saw(page, 'canvas splash-sparks')).toBe(true);
      });
    });

    test('a record plays the full hammer strike', async ({ page }) => {
      await seeded(page);
      await open(page, 'push-a', 'Barbell Flat Bench Press');
      if (await page.locator('.coach-overlay').count()) await page.locator('.coach-overlay button').last().click();
      await page.locator('#weight-input').fill('225');
      await page.locator('#reps-input').fill('5');
      await page.locator('button.save-set-btn', { hasText: 'Save set' }).click();
      await expect(page.locator('#pr-overlay')).toHaveClass(/active/);
      await page.waitForTimeout(900);
      expect(await saw(page, 'fx-swing', 'rotate(66deg)')).toBe(true);
      expect(await saw(page, 'canvas pr-sparks')).toBe(true);
    });

    test('a figure opens moving, and a tap still pauses it', async ({ page }) => {
      await seeded(page);
      await open(page, 'push-a', 'Standing Barbell OHP');
      await tips(page);
      const now = () => page.evaluate(() => { const c = [...ForgeFigures._live][0]; return { t: c.time, playing: c.playing }; });
      const a = await now();
      await page.waitForTimeout(300);
      const b = await now();
      expect(b.playing).toBe(true);
      expect(b.t).toBeGreaterThan(a.t);
      await expect(page.locator('.ffig-box .state')).toHaveText('');
      await page.locator('#info-panel .ffig-box').click();
      expect((await now()).playing).toBe(false);
      await expect(page.locator('.ffig-box .state')).toContainText('PAUSED');
      await page.locator('#info-panel .ffig-box').click();
      expect((await now()).playing).toBe(true);
    });
  });
}

// ---- 2. Fast taps ----
test('fast taps: double-tap zoom is off on the weight and rep buttons, pinch zoom is not', async ({ page }) => {
  await seeded(page);
  await open(page, 'push-b', 'Dumbbell Incline Press');
  const got = await page.evaluate(() => ['html', '#main-content .load-center', '.load-adj', '.reps-adj', '.set-indicator', '.save-set-btn', '#weight-input']
    .map(s => { let n = document.querySelector(s); while (n && getComputedStyle(n).touchAction === 'auto') n = n.parentElement; return n && getComputedStyle(n).touchAction; }));
  expect([...new Set(got)]).toEqual(['manipulation']);   // manipulation = pan and pinch, no double-tap
});

// ---- 3. Swipe down closes a sheet ----
// Touches made by hand, so one finger's path is exact. from: 'body' starts well
// inside the sheet, 'strip' on the handle, or a selector. steps are [dx, dy].
async function drag(page, id, from, steps, opts = {}) {
  return page.evaluate(([pid, start, moves, o]) => {
    const p = document.getElementById(pid), top = p.getBoundingClientRect().top;
    const el = start === 'body' ? p.lastElementChild : start === 'strip' ? p.firstElementChild : p.querySelector(start);
    const x = 150, y = top + (start === 'strip' ? 10 : 200);
    let stopped = 0;
    const fire = (type, dx, dy) => {
      const e = new Event(type, { bubbles: true, cancelable: true });
      const t = { identifier: 1, target: el, clientX: x + dx, clientY: y + dy };
      Object.defineProperty(e, 'touches', { value: type === 'touchend' ? [] : [t] });
      Object.defineProperty(e, 'changedTouches', { value: [t] });
      el.dispatchEvent(e);
      if (e.defaultPrevented) stopped++;
    };
    fire('touchstart', 0, 0);
    let last = [0, 0];
    return moves.reduce((q, m) => q.then(() => new Promise(r => setTimeout(r, 30))).then(() => { last = m; fire('touchmove', m[0], m[1]); }), Promise.resolve())
      .then(() => new Promise(r => setTimeout(r, o.hold || 0)))
      .then(() => { const at = p.style.transform; fire('touchend', last[0], last[1]); return { at, stopped }; });
  }, [id, from, steps, opts]);
}
const DOWN = [[0, 10], [2, 60], [2, 120], [3, 180], [3, 220]];

test('swipe down closes Tips, the plate calculator and the calendar key', async ({ page }) => {
  await seeded(page);
  await page.evaluate(() => FORGE.openKeySheet());
  await page.waitForTimeout(400);
  await drag(page, 'info-panel', 'body', DOWN);
  await expect(panel(page)).not.toHaveClass(OPEN);

  await open(page, 'push-a', 'Barbell Flat Bench Press');
  if (await page.locator('.coach-overlay').count()) await page.locator('.coach-overlay button').last().click();
  await tips(page);
  const r = await drag(page, 'info-panel', 'body', DOWN);
  expect(r.at).toBe('translateY(210px)');   // the sheet follows the finger
  await expect(panel(page)).not.toHaveClass(OPEN);
  await expect(page.locator('#info-backdrop')).not.toHaveClass(OPEN);
  expect(await panel(page).getAttribute('style') || '').not.toContain('translate');
  expect(await page.evaluate(() => !!(history.state && history.state.forgePanel))).toBe(false);   // no spare Back step left
  await expect(page.locator('.exercise-name')).toBeVisible();

  await page.locator('.exercise-actions button', { hasText: 'Plates' }).click();
  await expect(page.locator('#plate-panel')).toHaveClass(OPEN);
  await page.waitForTimeout(400);
  await drag(page, 'plate-panel', 'body', DOWN);
  await expect(page.locator('#plate-panel')).not.toHaveClass(OPEN);
});

test('a short slow pull springs back, a quick flick closes', async ({ page }) => {
  await seeded(page);
  await open(page, 'push-a', 'Barbell Flat Bench Press');
  if (await page.locator('.coach-overlay').count()) await page.locator('.coach-overlay button').last().click();
  await tips(page);
  await drag(page, 'info-panel', 'body', [[0, 10], [0, 25], [0, 40], [0, 50]], { hold: 150 });
  await page.waitForTimeout(100);
  await expect(panel(page)).toHaveClass(OPEN);
  expect(await panel(page).getAttribute('style') || '').not.toContain('translate');
  await drag(page, 'info-panel', 'body', [[0, 10], [0, 45], [0, 90]]);
  await expect(panel(page)).not.toHaveClass(OPEN);
});

test('it stays out of the way of scrolling, sideways drags, sliders, typing and taps', async ({ page }) => {
  await seeded(page);
  await open(page, 'push-a', 'Barbell Flat Bench Press');
  if (await page.locator('.coach-overlay').count()) await page.locator('.coach-overlay button').last().click();
  await page.evaluate(() => FORGE.openAddSheet());
  await expect(panel(page)).toHaveClass(OPEN);
  await page.waitForTimeout(400);
  const untouched = async (from, steps) => {
    const r = await drag(page, 'info-panel', from, steps);
    expect(r).toEqual({ at: '', stopped: 0 });
    await page.waitForTimeout(60);
    await expect(panel(page)).toHaveClass(OPEN);
  };
  await untouched('body', [[0, -10], [0, -90], [0, -200]]);   // up: scrolls the list
  await untouched('body', [[14, 4], [90, 30], [200, 160]]);   // sideways
  await untouched('body', [[0, 2], [1, 4]]);                  // a tap that wobbles
  await untouched('input', DOWN);                             // in the search box
  await panel(page).evaluate(p => { p.scrollTop = 150; });
  await untouched('body', DOWN);                              // scrolled: goes back up the list
  await panel(page).evaluate(p => { p.scrollTop = 0; });
  await page.evaluate(() => { const r = document.createElement('input'); r.type = 'range'; r.id = 'try-range'; document.getElementById('info-panel-content').appendChild(r); });
  await untouched('#try-range', DOWN);
  // Keyboard up: the list doesn't close the sheet, the strip with the handle does.
  await page.locator('#info-panel input').first().click();
  await page.evaluate(() => document.documentElement.style.setProperty('--kb', '300px'));
  await untouched('body', DOWN);
  await drag(page, 'info-panel', 'strip', DOWN);
  await expect(panel(page)).not.toHaveClass(OPEN);
});

test('Back and a tap above the sheet close it as before, and it opens again after a swipe', async ({ page }) => {
  await seeded(page);
  await open(page, 'push-a', 'Barbell Flat Bench Press');
  if (await page.locator('.coach-overlay').count()) await page.locator('.coach-overlay button').last().click();
  await tips(page);
  await drag(page, 'info-panel', 'body', DOWN);
  await expect(panel(page)).not.toHaveClass(OPEN);
  await tips(page);
  await page.evaluate(() => document.getElementById('info-backdrop').click());
  await expect(panel(page)).not.toHaveClass(OPEN);
  await tips(page);
  await page.evaluate(() => history.back());
  await expect(panel(page)).not.toHaveClass(OPEN);
  await expect(page.locator('.exercise-name')).toBeVisible();
});

test('real touches: a swipe closes Tips, and a scrolled list only scrolls', async ({ page, context }) => {
  const cdp = await context.newCDPSession(page);
  const swipe = async (x, y, dy) => {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    for (let i = 1; i <= 12; i++) {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y + dy * i / 12 }] });
      await page.waitForTimeout(16);
    }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  };
  await seeded(page);
  await open(page, 'push-a', 'Barbell Flat Bench Press');
  if (await page.locator('.coach-overlay').count()) await page.locator('.coach-overlay button').last().click();
  await tips(page);
  const box = await panel(page).boundingBox();
  await swipe(180, box.y + 120, 260);
  await expect(panel(page)).not.toHaveClass(OPEN);

  await page.evaluate(() => FORGE.openAddSheet());
  await page.waitForTimeout(400);
  await panel(page).evaluate(p => { p.scrollTop = 400; });
  await swipe(180, 400, 200);
  await page.waitForTimeout(300);
  await expect(panel(page)).toHaveClass(OPEN);
  expect(await panel(page).evaluate(p => p.scrollTop)).toBeLessThan(400);
});

// ---- 4. OHP ----
test('OHP: the workout page keeps the short name, Tips spells it out', async ({ page }) => {
  await seeded(page);
  await open(page, 'push-a', 'Standing Barbell OHP');
  await expect(page.locator('.exercise-name')).toHaveText('Standing Barbell OHP');
  await tips(page);
  await expect(page.locator('#info-panel .info-panel-title')).toHaveText('Standing Barbell Overhead Press');
});

// ---- 5. Demo videos ----
test('no dead demo videos: the six that were gone are out, every link is a YouTube video or search', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'js', 'data.js'), 'utf8');
  for (const id of ['bCBFRCKjJME', 'kwG2ipFRgFo', 'wPmGMqaKhJo', 'YMVhHmKSsqI', 'dYNdjKjMbyc', 'sposDXWEB0A']) expect(src).not.toContain(id);
  const links = [...src.matchAll(/video: "([^"]+)"/g)].map(m => m[1]);
  expect(links.length).toBeGreaterThan(100);
  for (const l of links) expect(l).toMatch(/^https:\/\/www\.youtube\.com\/(watch\?v=[\w-]{11}|results\?search_query=[\w+-]+)$/);
});

// ---- 6 and 7. Sizes ----
for (const theme of ['dark', 'light']) {
  test('camera angles look and work like buttons: ' + theme, async ({ page }) => {
    await seeded(page, { theme });
    await open(page, 'push-a', 'Standing Barbell OHP');
    await tips(page);
    const b = page.locator('.ffig-views button');
    await expect(b).toHaveText(['SIDE', 'FRONT']);
    const got = await page.evaluate(() => {
      const fig = document.querySelector('.ffig-box').getBoundingClientRect(), edge = document.getElementById('info-panel').getBoundingClientRect();
      return [...document.querySelectorAll('.ffig-views button')].map(n => {
        const r = n.getBoundingClientRect(), cs = getComputedStyle(n);
        return { h: r.height, clear: r.top >= fig.bottom && r.left >= edge.left && r.right <= edge.right, size: parseFloat(cs.fontSize), border: parseFloat(cs.borderTopWidth), bg: cs.backgroundColor };
      });
    });
    for (const g of got) {
      expect(g.h).toBeGreaterThanOrEqual(36);
      expect(g.clear).toBe(true);   // under the figure, covering none of it
      expect(g.size).toBeGreaterThanOrEqual(12);
      expect(g.border).toBeGreaterThanOrEqual(1);
    }
    expect(got[0].bg).not.toBe(got[1].bg);   // the picked one stands out
    await b.nth(1).click();
    await expect(b.nth(1)).toHaveAttribute('aria-pressed', 'true');
    expect(await page.evaluate(() => [...ForgeFigures._live][0].playing)).toBe(true);   // picking an angle doesn't pause it
  });
}

for (const width of [390, 360, 320]) {
  test('the workout screen has no tiny text and fits at ' + width + ' px', async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await seeded(page);
    await open(page, 'push-b', 'Dumbbell Incline Press');
    if (await page.locator('.coach-overlay').count()) await page.locator('.coach-overlay button').last().click();
    await page.locator('#weight-input').fill('102.5');
    await expect(page.locator('#load-total')).toHaveText('× 2 = 205 lb total');
    const bad = await page.evaluate(w => {
      const out = [], main = document.getElementById('main-content');
      const lines = n => { const r = document.createRange(); r.selectNodeContents(n); return r.getBoundingClientRect(); };
      const min = w < 341 ? 11 : 12;
      main.querySelectorAll('*').forEach(n => {
        if (![...n.childNodes].some(c => c.nodeType === 3 && c.data.trim())) return;
        const cs = getComputedStyle(n), r = lines(n), who = n.className + ' "' + n.textContent.trim().slice(0, 30) + '"';
        if (!r.width) return;
        if (parseFloat(cs.fontSize) < min) out.push('small: ' + who + ' ' + cs.fontSize);
        if (r.left < -1 || r.right > w + 1) out.push('off the screen: ' + who);
      });
      ['.stat-label', '.stat-detail', '.load-label', '.load-total', '.exercise-position', '.rest-timer-label', '.rest-timer-badge', '.up-next-detail'].forEach(s => main.querySelectorAll(s).forEach(n => {
        if (n.clientWidth && n.scrollWidth > n.clientWidth + 1 && getComputedStyle(n).display !== 'inline') out.push('cut off: ' + s + ' "' + n.textContent.trim() + '" ' + n.scrollWidth + '>' + n.clientWidth);
        if (n.getClientRects().length && lines(n).height > parseFloat(getComputedStyle(n).fontSize) * 2) out.push('wraps: ' + s + ' "' + n.textContent.trim() + '"');
      }));
      main.querySelectorAll('.si-label, .si-data').forEach(n => { if (lines(n).right > n.parentElement.getBoundingClientRect().right + 0.5) out.push('leaves its tile: ' + n.textContent); });
      if (main.scrollWidth > main.clientWidth) out.push('scrolls sideways');
      return out;
    }, width);
    expect(bad).toEqual([]);
  });
}
