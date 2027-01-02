// v0.70.9: the PR screen came up on an Android phone (December 30, three times in one
// workout) with its text and sparks, and nothing of the logo: no glow and no black
// tile either. Everything missing sits in #pr-mark, and the one thing done to that
// box as a whole was its own fade in. It never happened in a browser we could look
// into, so these tests take the moving logo away themselves.
// Tests marked (browser) need a real one: they look at painted pixels.
const { test, expect } = require('./no-splash');
const { sayYes } = require('./ask');

test.use({ serviceWorkers: 'block' });

const PLANS = {
  'ph-ppl': { day: 'push-a', name: 'Barbell Flat Bench Press', settings: { restPreset: 'short' } },
  fb3: { day: null, name: 'Barbell Back Squat', settings: {} }   // a ready-made program, as a new user has it
};
async function seeded(page, plan, settings = {}) {
  const p = PLANS[plan];
  await page.goto('/seed.html');
  await page.evaluate(s => {
    localStorage.clear(); sessionStorage.clear();
    localStorage.setItem('forge_settings', JSON.stringify(s));
    localStorage.setItem('forge_seenRelease', JSON.stringify('v9.99'));
  }, Object.assign({ bodyWeight: 190, bwSet: true, age: 45, workoutSize: 'normal', weightUnit: 'lbs', sizeShift: 33, program: { id: plan, goal: 'general', days: 3, experience: 'new' } }, p.settings, settings));
  await page.goto('/index.html');
  await expect(page.locator('#splash')).toHaveCount(0, { timeout: 10000 });
  if (p.day) await page.evaluate(d => FORGE.pickDay(d), p.day);
  await page.locator('.start-btn').click();
  await page.locator('.start-confirm').click();
  await page.locator('.wo-item', { hasText: p.name }).first().click();
  await expect(page.locator('#weight-input')).toBeVisible();
}
async function save(page, w, r = 8) {
  await page.waitForTimeout(750);   // two taps on Save this close together count as one
  const ok = page.locator('.coach-overlay button');
  if (await ok.count()) await ok.last().click();
  await page.locator('#weight-input').fill(String(w));
  await page.locator('#reps-input').fill(String(r));
  await page.locator('button.save-set-btn', { hasText: 'Save set' }).click();
}
// The PR screen stays up until it is tapped, so a slow machine has time to look.
const hold = page => page.addInitScript(() => {
  const later = window.setTimeout;
  window.setTimeout = function (f, ms, ...a) { return ms === 3400 ? 0 : later.call(window, f, ms, ...a); };
});
// Stops the strike at a moment, still counted as running.
const stopAt = (page, box, ms) => page.evaluate(([box, ms]) => new Promise(done => {
  document.querySelector(box).getAnimations({ subtree: true }).forEach(a => { a.playbackRate = 0; a.currentTime = ms; });
  requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(done)));
}), [box, ms]);
// A picture of a mark, and how much of it is cyan, amber and pink, in percent.
async function look(page, mark) {
  const box = await page.locator(mark).boundingBox();
  const png = (await page.screenshot({ clip: { x: box.x, y: box.y, width: box.width, height: box.height } })).toString('base64');
  return page.evaluate(async s => {
    const i = new Image(); i.src = 'data:image/png;base64,' + s; await i.decode();
    const c = document.createElement('canvas'); c.width = i.width; c.height = i.height;
    const x = c.getContext('2d'); x.drawImage(i, 0, 0);
    const d = x.getImageData(0, 0, c.width, c.height).data;
    let cyan = 0, amber = 0, pink = 0;
    for (let k = 0; k < d.length; k += 4) {
      if (d[k + 2] - d[k] > 60) cyan++;
      if (d[k] - d[k + 2] > 60) amber++;
      if (d[k] - d[k + 1] > 60 && d[k + 2] - d[k + 1] > 60) pink++;
    }
    return { cyan: cyan * 400 / d.length, amber: amber * 400 / d.length, pink: pink * 400 / d.length };
  }, png);
}
const whole = p => { expect(p.cyan).toBeGreaterThan(15); expect(p.amber).toBeGreaterThan(30); };
// What that phone showed: nothing inside the mark is drawn.
const notDrawn = page => page.addStyleTag({ content: '.fx-glow, .fx-crop { visibility: hidden !important; }' });
const up = page => expect(page.locator('#pr-overlay')).toHaveClass(/active/);

for (const [plan, view, theme] of [['ph-ppl', 'classic', 'dark'], ['ph-ppl', 'ez', 'light'], ['fb3', 'classic', 'light'], ['fb3', 'ez', 'dark']]) {
  test(`a phone that doesn't draw the moving logo shows the still one, on every record: ${plan}, ${view}, ${theme} (browser)`, async ({ page }) => {
    await hold(page);
    await seeded(page, plan, { view, theme });
    await notDrawn(page);
    await save(page, 100);
    for (const w of [105, 110]) {
      await save(page, w);
      await up(page);
      await stopAt(page, '#pr-overlay', 600);   // the hammer would be up, no sparks on it yet
      whole(await look(page, '#pr-mark'));
      await page.locator('#pr-overlay').click();
      await expect(page.locator('#pr-overlay.active')).toHaveCount(0);
    }
  });
}

test('nothing fades the mark as a whole, on the PR screen or the recap', async ({ page }) => {
  await page.addInitScript(() => {
    window.__on = [];
    const a = Element.prototype.animate;
    Element.prototype.animate = function () { window.__on.push(this.id || String(this.getAttribute('class'))); return a.apply(this, arguments); };
  });
  await hold(page);
  await seeded(page, 'ph-ppl');
  await save(page, 100);
  await save(page, 105);
  await up(page);
  await page.evaluate(() => document.getElementById('pr-overlay').classList.remove('active'));
  await endWorkout(page);
  const on = await page.evaluate(() => window.__on);
  expect(on).toContain('pr-title');
  expect(on).toContain('rc-title');
  expect(on.filter(x => x === 'fx-swing').length).toBeGreaterThanOrEqual(2);   // both still strike
  expect(on.filter(x => /pr-mark|rc-mark/.test(x))).toEqual([]);
});

// The strike's jolt moves the logo 3.4% down and 1.5% up: the still one stays covered.
// A pink tile of the same size and corners takes its place here, so one pixel of it shows.
for (const [ms, what] of [[560, 'the hammer up'], [743, 'the jolt down'], [808, 'the jolt up'], [1800, 'at rest']]) {
  test(`with everything drawn the still logo behind is never seen: ${what} (browser)`, async ({ page }) => {
    await hold(page);
    await seeded(page, 'ph-ppl');
    const still = await page.evaluate(() => { const s = getComputedStyle(document.getElementById('pr-mark')); return s.backgroundImage + ' ' + s.backgroundSize; });
    expect(still).toMatch(/icon-v4-192\.png.* 92%/);
    await page.addStyleTag({ content: '#pr-sparks { visibility: hidden !important; } #pr-mark::before { content: ""; position: absolute; inset: 4%; border-radius: 22%; background: #f0f; }' });
    await save(page, 100);
    await save(page, 105);
    await up(page);
    await stopAt(page, '#pr-overlay', ms);
    const drawn = await look(page, '#pr-mark');
    expect(drawn.cyan).toBeGreaterThan(15);
    expect(drawn.pink).toBe(0);
    await notDrawn(page);   // and the check can see it
    expect((await look(page, '#pr-mark')).pink).toBeGreaterThan(50);
  });
}

async function endWorkout(page) {
  await page.locator('#pr-overlay.active').click({ timeout: 1000 }).catch(() => {});
  await expect(page.locator('#pr-overlay.active')).toHaveCount(0);
  await page.locator('.back-btn').first().click();
  await page.locator('.ov-head .skip-btn', { hasText: 'End' }).click();
  await sayYes(page);
  await expect(page.locator('#rc-banner')).toBeVisible();
}
for (const [pr, view, theme] of [[true, 'classic', 'dark'], [true, 'ez', 'light'], [false, 'classic', 'light']]) {
  test(`the recap banner has the still logo too, ${pr ? 'a record' : 'a normal'} day, ${view}, ${theme} (browser)`, async ({ page }) => {
    await seeded(page, 'ph-ppl', { view, theme });
    await notDrawn(page);
    await save(page, 100);
    if (pr) await save(page, 105);
    await endWorkout(page);
    await page.waitForTimeout(1600);   // the sparks are gone
    whole(await look(page, '#rc-mark'));
  });
}
