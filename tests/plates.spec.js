// The plate calculator's drawing (backlog 144): the end of the bar turned toward
// you, round plates in the middle of the screen, a number on every plate.
// "(layout)" in a title: needs a real browser's sizes.
const { test, expect } = require('./no-splash');

const SETTINGS = { bodyWeight: 190, bwSet: true, age: 45, workoutSize: 'normal', weightUnit: 'lbs', sizeShift: 33, restPreset: 'short', program: { id: 'ph-ppl' } };
async function open(page, load, settings = {}) {
  await page.goto('/seed.html');
  await page.evaluate(s => {
    localStorage.clear();
    const put = (k, v) => localStorage.setItem('forge_' + k, JSON.stringify(v));
    put('settings', s); put('seenRelease', 'v9.99'); put('lastBackup', new Date().toISOString());
  }, Object.assign({}, SETTINGS, settings));
  await page.goto('/index.html');
  await expect(page.locator('#splash')).toHaveCount(0, { timeout: 10000 });
  await page.evaluate(() => { FORGE.pickDay('pull-a'); FORGE.startWorkout(); FORGE.goToExercise(0); });
  await page.locator('#weight-input').fill(String(load));
  await page.evaluate(() => FORGE.openPlateCalc());
  await expect(page.locator('#plate-panel')).toHaveClass(/open/);
}
const total = page => page.locator('.plate-total');
const onPlates = page => page.locator('.pa-num:not(.pa-count)').allTextContents();
const hits = page => page.locator('.pa-hit');
const label = page => page.locator('svg.pa').getAttribute('aria-label');

test('every plate on the bar is drawn round with its own number, the largest in the day\u2019s color', async ({ page }) => {
  await open(page, 385);
  await expect(total(page)).toHaveText('385 lbs');
  expect(await onPlates(page)).toEqual(['45', '45', '45', '35']);
  expect(await label(page)).toBe('3 \u00d7 45, 1 \u00d7 35 on each side');
  await expect(page.locator('.pa-count')).toHaveText(['\u00d73']);     // only where there are three or more of a kind
  await expect(page.locator('ellipse.pa-top')).toHaveCount(3);
  await expect(page.locator('ellipse.pa-iron')).toHaveCount(1);
});

test('a tap takes one plate off both sides', async ({ page }) => {
  await open(page, 385);
  await hits(page).nth(1).click();
  await expect(total(page)).toHaveText('315 lbs');
  await hits(page).first().click();
  await expect(total(page)).toHaveText('225 lbs');
  expect(await onPlates(page)).toEqual(['45', '45']);
  await expect(hits(page).first()).toHaveAttribute('aria-label', 'Take off one 45');
});

test('with a keyboard, Enter and Space take a plate off and the focus stays in the sheet (browser)', async ({ page }) => {
  await open(page, 225);
  const on = () => page.evaluate(() => document.activeElement.getAttribute('aria-label') || document.activeElement.textContent.trim());
  await page.keyboard.press('Tab');
  await hits(page).first().focus();
  await page.keyboard.press('Enter');
  await expect(total(page)).toHaveText('135 lbs');
  expect(await on()).toBe('Take off one 45');
  await page.keyboard.press('Space');
  await expect(total(page)).toHaveText('45 lbs');
  expect(await on()).toBe('45');                               // no plate left: the first plate button
  await page.keyboard.press('Enter');
  await expect(total(page)).toHaveText('135 lbs');
  expect(await on()).toBe('45');
  await page.evaluate(() => FORGE.plateClear());
  expect(await label(page)).toBe('No plates on the bar');
  await expect(page.locator('.plate-hint')).toHaveText('Tap a weight below to load the bar');
});

test('the round buttons load the bar, heaviest first, and Use puts the total in the box', async ({ page }) => {
  await open(page, 45);
  for (const p of ['10', '45', '25']) await page.locator('.plate-btn', { hasText: new RegExp(`^${p}$`) }).click();
  expect(await onPlates(page)).toEqual(['45', '25', '10']);
  await expect(page.locator('.plate-btn.top')).toHaveText(['45']);
  await page.locator('#plate-panel .save-set-btn').click();
  await expect(page.locator('#weight-input')).toHaveValue('205');
});

test('kilos: 25 kg is the largest plate, and 1.25s carry their number too', async ({ page }) => {
  await open(page, 142.5, { weightUnit: 'kg', smallestPlate: { kg: 1.25 } });
  await page.evaluate(() => { FORGE.plateClear(); [25, 20, 1.25].forEach(p => FORGE.plateAdd(p)); });
  expect(await onPlates(page)).toEqual(['25', '20', '1.25']);
  await expect(page.locator('ellipse.pa-top')).toHaveCount(1);
  await expect(page.locator('.plate-btn.top')).toHaveText(['25']);
});

test('No bar draws a machine\u2019s peg, and a weight the plates can\u2019t make still says so', async ({ page }) => {
  await open(page, 187);
  await expect(page.locator('.plate-miss')).toHaveText('No exact match for 187 lbs. Closest: 185 or 195');
  await expect(page.locator('.pa-post')).toHaveCount(0);
  await page.evaluate(() => FORGE.plateBar(0));
  await expect(page.locator('.pa-post')).toHaveCount(1);
  await expect(page.locator('.pa-grip')).toHaveCount(0);
});

test('past sixteen of a kind a side, one number stands for them all', async ({ page }) => {
  await open(page, 45);
  const load = n => page.evaluate(n => { FORGE.plateClear(); for (let i = 0; i < n; i++) FORGE.plateAdd(45); }, n);
  await load(16);
  expect(await onPlates(page)).toHaveLength(16);
  await load(24);
  expect(await onPlates(page)).toEqual(['45']);
  await expect(page.locator('.pa-count')).toHaveText(['\u00d724']);
  await hits(page).first().click();
  await expect(page.locator('.pa-count')).toHaveText(['\u00d723']);
});

test('a tap on any part of a plate takes that plate, and one above a small plate takes the small one (layout)', async ({ page }) => {
  const at = async (x, y) => {                                 // x, y in the drawing's own 370 x 142
    await page.evaluate(() => { FORGE.plateClear(); [45, 5].forEach(p => FORGE.plateAdd(p)); });
    await page.evaluate(() => document.querySelector('.pa-move').getAnimations().forEach(a => a.finish()));
    const p = await page.evaluate(([x, y]) => { const g = document.querySelector('.pa-move'), q = new DOMPoint(x + Number(g.dataset.x), y).matrixTransform(g.getScreenCTM()); return [q.x, q.y]; }, [x, y]);
    await page.mouse.click(p[0], p[1]);
    return onPlates(page);
  };
  await open(page, 45);
  await page.waitForTimeout(400);
  expect(await at(-10, 63), 'the 45, on its number').toEqual(['5']);
  expect(await at(50, 20), 'the 45, on its face above the 5').toEqual(['5']);
  expect(await at(50, 106), 'the 45, on its face below the 5').toEqual(['5']);
  expect(await at(34, 63), 'the 5, on its number').toEqual(['45']);
  expect(await at(72, 12), 'empty, above the 5').toEqual(['45']);
});

test('quick taps slide on from where the drawing is (layout)', async ({ page }) => {
  await open(page, 45);
  await page.waitForTimeout(400);
  const jump = await page.evaluate(async () => {
    const x = () => { const g = document.querySelector('.pa-move'); return Number(g.dataset.x) + new DOMMatrix(getComputedStyle(g).transform).m41; };
    FORGE.plateAdd(45); await new Promise(r => setTimeout(r, 300));
    FORGE.plateAdd(45); const a = document.querySelector('.pa-move').getAnimations()[0]; a.pause(); a.currentTime = 60;
    const before = x(); FORGE.plateAdd(45); document.querySelector('.pa-move').getAnimations()[0].pause(); document.querySelector('.pa-move').getAnimations()[0].currentTime = 0;
    return Math.abs(x() - before);
  });
  expect(jump).toBeLessThan(.5);
});

// ---- Sizes ----
const LOADS = { 'one plate': [45], 'a usual load': [45, 25], 'a heavy load': [45, 45, 45, 45, 45], 'one of each': [45, 35, 25, 15, 10, 5], 'eleven 45s': Array(11).fill(45), 'small ones': [5], empty: [] };
for (const [width, height] of [[390, 844], [360, 740], [320, 568]]) for (const view of ['classic', 'ez']) {
  test(`${view} at ${width} wide: numbers are clear of each other, plates sit mid screen, nothing runs off (layout)`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await open(page, 45, { view });
    await page.waitForTimeout(400);
    for (const [name, plates] of Object.entries(LOADS)) {
      const at = await page.evaluate(async plates => {
        FORGE.plateClear(); plates.forEach(p => FORGE.plateAdd(p));
        await Promise.all([...document.fonts].map(f => f.load().catch(() => 0)));
        document.querySelectorAll('.pa-move').forEach(g => g.getAnimations().forEach(a => a.finish()));
        // words that leave their button, or wrap onto a second line in it
        const spill = () => [...document.querySelectorAll('.plate-btn, .plate-bar-row .bw-btn')].filter(b => {
          const g = document.createRange(); g.selectNodeContents(b);
          const w = g.getBoundingClientRect(), q = b.getBoundingClientRect();
          return g.getClientRects().length > 1 || w.left < q.left + 1 || w.right > q.right - 1;
        }).map(b => b.textContent);
        const box = e => { const r = e.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom }; };
        const all = s => [...document.querySelectorAll(s)].map(box), panel = document.getElementById('plate-panel');
        return { nums: all('.pa-num:not(.pa-count)'), size: [...document.querySelectorAll('.pa-num:not(.pa-count)')].map(e => parseFloat(getComputedStyle(e).fontSize) * e.ownerSVGElement.getScreenCTM().a),
          hits: all('.pa-near'), cap: box(document.querySelector('.pa-cap')), plates: all('ellipse.pa-top, ellipse.pa-iron'), counts: all('.pa-count'), hint: box(document.querySelector('.plate-hint')),
          btns: all('.plate-btn'), spill: spill(), wide: panel.scrollWidth - panel.clientWidth, w: innerWidth };
      }, plates);
      const why = `${name}, ${width}, ${view}`;
      expect(at.nums, why).toHaveLength(plates.length);
      at.nums.slice(1).forEach((n, i) => expect(n.l, why + ': numbers overlap').toBeGreaterThanOrEqual(at.nums[i].r - .5));
      // each number is left of the next plate's rim, so no plate covers it
      at.nums.forEach((n, i) => { const h = at.hits.find(h => n.l >= h.l - 1 && n.l < h.r); expect(h, why + ': number outside its plate').toBeTruthy(); expect(n.r, why).toBeLessThanOrEqual(h.r + .5); });
      at.size.forEach(s => expect(s, why + ': number too small').toBeGreaterThanOrEqual(width >= 390 ? 14 : 12));
      expect(at.cap.r, why + ': the bar ends on screen').toBeLessThanOrEqual(at.w - 4);
      expect(at.wide, why + ': no sideways scroll').toBeLessThanOrEqual(0);
      at.counts.forEach(c => expect(c.b, why + ': the count sits above the hint').toBeLessThanOrEqual(at.hint.t));
      at.btns.forEach(b => expect(Math.abs((b.r - b.l) - (b.b - b.t)), why + ': round buttons').toBeLessThan(1));
      expect(at.spill, why + ': words outside their button').toEqual([]);
      if (plates.length && plates.length < 4) {
        const mid = (at.hits[0].l + at.hits[at.hits.length - 1].r) / 2;
        expect(Math.abs(mid - at.w / 2), why + ': mid screen').toBeLessThan(at.w * .06);
      }
    }
  });
}

for (const view of ['classic', 'ez']) {
  test(`${view}: seven kilo plates fit in their circles on every width, and Use is on a short phone's screen (layout)`, async ({ page }) => {
    await open(page, 20, { view, weightUnit: 'kg', smallestPlate: { kg: 1.25 } });
    for (const [width, height] of [[390, 844], [360, 740], [320, 568]]) {
      await page.setViewportSize({ width, height });
      await page.waitForTimeout(400);
      const out = await page.evaluate(() => [...document.querySelectorAll('.plate-btn, .plate-bar-row .bw-btn')].filter(b => {
        const g = document.createRange(); g.selectNodeContents(b);
        const w = g.getBoundingClientRect(), q = b.getBoundingClientRect(), edge = b.classList.contains('plate-btn') ? 2 : 1;
        return w.left < q.left + edge || w.right > q.right - edge;
      }).map(b => b.textContent));
      expect(out, `${width}: words outside their button`).toEqual([]);
      const use = await page.locator('#plate-panel .save-set-btn').boundingBox();
      expect(use.y + use.height, `${width}: Use is on the screen`).toBeLessThanOrEqual(height);
    }
  });
}

test('Classic and EZ View draw the bar in the same place, in all four looks (layout)', async ({ page }) => {
  await open(page, 185);
  await page.waitForTimeout(400);
  const look = (v, t) => page.evaluate(([v, t]) => {
    const r = document.documentElement; r.setAttribute('data-view', v); r.setAttribute('data-theme', t);
    const s = document.querySelector('svg.pa'), b = s.getBoundingClientRect(), f = q => getComputedStyle(document.querySelector(q)).fill;
    return { box: [Math.round(b.width), Math.round(b.height)], iron: f('.pa-iron'), top: f('.pa-top') };
  }, [v, t]);
  const four = []; for (const v of ['classic', 'ez']) for (const t of ['dark', 'light']) four.push(await look(v, t));
  four.forEach(x => { expect(x.box).toEqual(four[0].box); expect(x.top).toBe(four[0].top); });
  expect(new Set(four.map(x => x.iron)).size).toBe(4);
});

test('the drawing slides when a plate goes on, and holds still with Reduce Motion (layout)', async ({ page, browser }) => {
  const moving = p => p.evaluate(() => { FORGE.plateAdd(45); return document.querySelector('.pa-move').getAnimations().length; });
  await open(page, 45);
  expect(await moving(page)).toBe(1);
  const calm = await browser.newContext({ reducedMotion: 'reduce', baseURL: new URL(page.url()).origin });
  const still = await calm.newPage();
  await open(still, 45);
  expect(await moving(still)).toBe(0);
  await calm.close();
});
