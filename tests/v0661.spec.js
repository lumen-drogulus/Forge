// v0.66.1: moves done one side at a time read "10-12 each" in every list, never
// "10-12each". Since v0.66.2 the screens say "each leg" or "each side" instead.
const { test, expect } = require('./no-splash');

const PPL = { bodyWeight: 190, bwSet: true, age: 45, workoutSize: 'extended', weightUnit: 'lbs', sizeShift: 33, restPreset: 'short', program: { id: 'ph-ppl' } };
const STUCK = /[\ds](ea|each)\b/;        // "10-12each", "30-60sea"
const SPACED = /[\ds] (ea|each)\b/;

async function open(page, more = {}) {
  await page.goto('/seed.html');
  await page.evaluate(s => {
    localStorage.clear();
    const put = (k, v) => localStorage.setItem('forge_' + k, JSON.stringify(v));
    put('settings', s); put('seenRelease', 'v9.99'); put('lastBackup', new Date().toISOString());
  }, Object.assign({}, PPL, more));
  await page.goto('/index.html');
  await expect(page.locator('#splash')).toHaveCount(0, { timeout: 10000 });
}
const texts = (page, sel) => page.locator(sel).allTextContents();
function check(list, where) {
  expect(list.filter(t => STUCK.test(t)), where).toEqual([]);
  return list.filter(t => SPACED.test(t)).length;
}

test('Home and Change order: a space before "each" on every workout in FORGE', async ({ page }) => {
  await open(page);
  const days = await page.evaluate(() => DAY_KINDS.flatMap(k => k.days));
  let home = 0, order = 0;
  for (const id of days) {
    await page.evaluate(id => FORGE.pickDay(id), id);
    home += check(await texts(page, '.mt-sr'), `Home, ${id}`);
    await page.evaluate(() => FORGE.openOrderSheet());
    order += check(await texts(page, '.order-list[data-where="day"] .wo-item-detail'), `Change order, ${id}`);
    await page.evaluate(() => FORGE.dismissPanel());
  }
  expect(home).toBeGreaterThan(20);
  expect(order).toBe(home);
});

test('the workout list, Up next and Add exercise have the space too', async ({ page }) => {
  await open(page);
  await page.evaluate(() => { FORGE.pickDay('legs-b'); FORGE.startWorkout(); });
  await expect(page.locator('.wo-item[data-key="bulgarian-split-squat"] .wo-item-detail')).toContainText('10-12 each leg');
  await expect(page.locator('.wo-item[data-key="suitcase-carry"] .wo-item-detail')).toContainText('30-60s each side');
  expect(check(await texts(page, '.wo-item-detail'), 'workout list')).toBeGreaterThan(2);
  await page.evaluate(() => FORGE.openAddSheet());
  expect(check(await texts(page, '.add-row .pick-sub'), 'Add exercise')).toBeGreaterThan(5);
  await page.evaluate(() => { FORGE.dismissPanel(); FORGE.goToExercise(0); });
  await expect(page.locator('.up-next-name')).toContainText('Bulgarian Split Squat');
  await expect(page.locator('.up-next-detail')).toContainText('10-12 each leg');
});

test('reps with no "each" still close up', async ({ page }) => {
  await open(page);
  await page.evaluate(() => { FORGE.pickDay('legs-b'); FORGE.startWorkout(); FORGE.openAddSheet(); });
  const subs = await texts(page, '.add-row .pick-sub');
  expect(subs.some(t => /× 4D×10s$/.test(t.trim()))).toBe(true);
  expect(subs.some(t => /× \d+-\d+$/.test(t.trim()))).toBe(true);
});

// ---- Change order in a workout: only after a tap, and every move can be undone ----
const rowOf = (page, where, key) => page.locator(`.order-list[data-where="${where}"] .wo-item[data-key="${key}"]`);
const keysOf = (page, where) => page.locator(`.order-list[data-where="${where}"] .wo-item[data-key]`).evaluateAll(a => a.map(r => r.dataset.key));
const live = page => page.evaluate(() => JSON.parse(localStorage.getItem('forge_activeWorkout')).activeWorkoutLog.exercises);
async function nudge(page, where, key, dir, times = 1) {
  const row = rowOf(page, where, key);
  if (await row.locator('.wo-nudge').count() === 0) await row.locator('.wo-grip').click();
  for (let i = 0; i < times; i++) await row.locator(`.wo-nudge[data-dir="${dir}"]`).click();
}
const HOW = 'Drag the dots to move an exercise, or tap them for up and down.';

test('the workout list has no dots until Change order, and Done or opening a move puts them away', async ({ page }) => {
  await open(page);
  await page.evaluate(() => { FORGE.pickDay('push-a'); FORGE.startWorkout(); });
  const grips = page.locator('.order-list[data-where="live"] .wo-grip');
  await expect(grips).toHaveCount(0);
  await expect(page.locator('.order-how')).toHaveCount(0);
  await expect(page.locator('.ov-pair .add-ex-btn')).toHaveText([/Add exercise/, /Change order/]);
  const n = (await keysOf(page, 'live')).length;
  await page.locator('#order-start').click();
  await expect(grips).toHaveCount(n);
  await expect(page.locator('.order-how')).toHaveText(HOW);
  await expect(page.locator('.ov-pair')).toHaveCount(0);
  await expect(page.locator('.order-msg')).toHaveCount(0);
  await page.locator('#order-done').click();
  await expect(grips).toHaveCount(0);
  await expect(page.locator('#order-start')).toHaveCount(1);
  // a move opened while the dots are out: back on the list they are away
  await page.locator('#order-start').click();
  await rowOf(page, 'live', 'bb-flat-bench').locator('.wo-item-name').click();
  await expect(page.locator('.exercise-name')).toHaveText('Barbell Flat Bench Press');
  await page.locator('.back-btn').click();
  await expect(grips).toHaveCount(0);
  // and so after a look at another tab
  await page.locator('#order-start').click();
  await page.locator('.nav-item[data-tab="settings"]').click();
  await page.evaluate(() => FORGE.resumeWorkout());
  await expect(grips).toHaveCount(0);
});

test('in a workout: it says what moved, and Undo puts the order back with every set, skip and added move', async ({ page }) => {
  await open(page);
  await page.evaluate(() => { FORGE.pickDay('push-a'); FORGE.startWorkout(); FORGE.goToExercise(2); FORGE.skipExercise(); FORGE.backToOverview(); });
  const before = await keysOf(page, 'live');
  const msg = page.locator('.order-msg span');
  await page.locator('#order-start').click();
  await nudge(page, 'live', 'bb-flat-bench', 1, 3);
  await expect(msg).toHaveText('Barbell Flat Bench Press moved to 5');
  await nudge(page, 'live', before[6], -1, 2);
  await expect(msg).toContainText('moved to 5');
  // a set on the moved bench and a new move, both after the moves
  await rowOf(page, 'live', 'bb-flat-bench').locator('.wo-item-name').click();
  await page.locator('#weight-input').fill('185');
  await page.locator('.save-set-btn').click();
  await page.evaluate(() => { document.getElementById('pr-overlay').classList.remove('active'); FORGE.backToOverview(); FORGE.addExercise('burpee'); });
  await expect(page.locator('.order-msg')).toHaveCount(0);        // dots away, message away
  await page.locator('#order-start').click();
  await page.locator('#order-undo').click();                      // the last move first
  await expect(msg).toHaveText('Barbell Flat Bench Press moved to 5');
  await page.locator('#order-undo').click();                      // three taps down were one move
  await expect(page.locator('.order-msg')).toHaveCount(0);
  await expect(page.locator('#sr-say')).toHaveText('Undone. Barbell Flat Bench Press, back at 2');
  const list = await live(page);
  expect(list.map(e => e.key)).toEqual(before.concat('burpee'));
  expect(await keysOf(page, 'live')).toEqual(before.concat('burpee'));
  expect(list.filter(e => e.sets.length).map(e => [e.key, e.sets.map(s => s.entered)])).toEqual([['bb-flat-bench', [185]]]);
  expect(list.filter(e => e.skipped).map(e => e.key)).toEqual([before[2]]);
  expect(list.filter(e => e.added).map(e => e.key)).toEqual(['burpee']);
  // tapped back to where it was: nothing left to undo
  await nudge(page, 'live', before[3], 1, 1);
  await expect(page.locator('.order-msg')).toHaveCount(1);
  await nudge(page, 'live', before[3], -1, 1);
  await expect(page.locator('.order-msg')).toHaveCount(0);
  // a moved extra taken off the list takes its message along
  await nudge(page, 'live', 'burpee', -1, 1);
  await page.locator('#order-done').click();
  await rowOf(page, 'live', 'burpee').locator('.wo-remove').click();
  await page.locator('#order-start').click();
  await expect(page.locator('.order-msg')).toHaveCount(0);
  expect(await keysOf(page, 'live')).toEqual(before);
});

test('on Home: the how-to line, what moved, and Undo back to the order that was kept before', async ({ page }) => {
  await open(page);
  await page.evaluate(() => { FORGE.pickDay('legs-b'); FORGE.openOrderSheet(); });
  await expect(page.locator('#info-panel .order-how')).toHaveText(HOW);
  const program = await keysOf(page, 'day');
  await nudge(page, 'day', program[4], -1, 2);
  const mine = await keysOf(page, 'day');
  await page.locator('#order-done').click();
  await page.evaluate(() => FORGE.openOrderSheet());
  await expect(page.locator('.order-msg')).toHaveCount(0);        // a kept order is not news
  await nudge(page, 'day', program[0], 1, 1);
  await expect(page.locator('.order-msg span')).toContainText('moved to 2');
  await page.locator('#order-undo').click();
  expect(await keysOf(page, 'day')).toEqual(mine);
  await nudge(page, 'day', program[0], 1, 1);
  await page.locator('#order-reset').click();
  await expect(page.locator('.order-msg')).toHaveCount(0);
  expect(await keysOf(page, 'day')).toEqual(program);
});

for (const view of ['classic', 'ez']) for (const width of [390, 360, 320]) {
  test(`${view} at ${width}: a thumb on the right edge only scrolls, and Done and Undo stay in view`, async ({ page, context }) => {
    await page.setViewportSize({ width, height: 640 });
    await open(page, { view });
    await page.evaluate(() => { FORGE.pickDay('pull-a'); FORGE.startWorkout(); });
    await page.evaluate(() => Promise.all([...document.fonts].map(f => f.load().catch(() => 0))));
    const cdp = await context.newCDPSession(page);
    const swipe = async (x, y, dy) => {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
      for (let i = 1; i <= 12; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y + dy * i / 12 }] }); await page.waitForTimeout(16); }
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await page.waitForTimeout(80);
    };
    const main = page.locator('#main-content'), before = await keysOf(page, 'live');
    const edge = await rowOf(page, 'live', before[4]).boundingBox();
    await swipe(edge.x + edge.width - 12, edge.y + edge.height / 2, -180);
    await expect.poll(() => main.evaluate(m => m.scrollTop)).toBeGreaterThan(60);
    expect(await keysOf(page, 'live')).toEqual(before);
    await expect(page.locator('.workout-overview-list')).toBeVisible();
    // the two buttons side by side, each on one line and nothing cut
    const pair = await page.locator('.ov-pair .add-ex-btn').evaluateAll(a => a.map(b => ({ top: b.getBoundingClientRect().top, right: b.getBoundingClientRect().right, cut: b.scrollWidth > b.clientWidth })));
    expect(pair[0].top).toBe(pair[1].top);
    expect(pair[1].right).toBeLessThanOrEqual(width - 15);
    expect(pair.map(b => b.cut)).toEqual([false, false]);
    // Change order opens at the top; with a move made, Undo and Done show at both ends of the list
    await page.locator('#order-start').click();
    expect(await main.evaluate(m => m.scrollTop)).toBeLessThan(5);   // the end of a fling can add a pixel
    await nudge(page, 'live', before[0], 1, 1);
    for (const end of [0, 99999]) {
      await main.evaluate((m, y) => { m.scrollTop = y; }, end);
      const view = await main.boundingBox();
      for (const id of ['#order-undo', '#order-done']) {
        const b = await page.locator(id).boundingBox();
        expect(b.y).toBeGreaterThan(view.y);
        expect(b.y + b.height).toBeLessThanOrEqual(view.y + view.height);
      }
    }
    // at the end of the list the last row is clear of the bar
    const row = await rowOf(page, 'live', before[before.length - 1]).boundingBox();
    expect(row.y + row.height).toBeLessThanOrEqual((await page.locator('.order-msg').boundingBox()).y);
  });
}
