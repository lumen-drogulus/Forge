// v0.70.7: what counts as going down (backlog 155c).
//   1. The recap: more weight for a rep or two less is the step FORGE itself
//      asks for. It showed "PR" and a red "down 4% vol" on the same row.
//   2. The Trend card: an easy day was a red drop while the pop-up over it asked
//      "Last time was lighter. Back to 185 lb?" One rule now decides both.
const { test, expect } = require('./no-splash');

const DAY = 86400000;
const ago = n => new Date(Date.now() - n * DAY).toISOString();
const PPL = { bodyWeight: 190, bwSet: true, workoutSize: 'extended', weightUnit: 'lbs', sizeShift: 33, restPreset: 'recommended', program: { id: 'ph-ppl' } };
const FB3 = { program: { id: 'fb3', goal: 'general', days: 3 } };
const free = (w, r) => ({ weight: w, entered: w, reps: r, repsDisplay: String(r), display: `${w} × ${r}`, timestamp: 1 });
const added = (a, r) => ({ weight: 190 + a, entered: Math.abs(a), reps: r, repsDisplay: String(r), display: `BW${a < 0 ? '-' : '+'}${Math.abs(a)} × ${r}`, timestamp: 1 });
const kg = (w, r) => Object.assign(free(w, r), { weight: w * 2.20462, entered: w * 2.20462, display: `${w} kg × ${r}` });
const sets = (w, ...reps) => reps.map(r => free(w, r));

// list: [days ago, workout day, reps asked for, sets]
async function seed(page, id, list, settings) {
  const logs = {}, days = [];
  list.forEach(([n, d, target, s, extra]) => {
    const at = ago(n);
    (logs[d] = logs[d] || []).push({ dayId: d, slotId: d, size: 'normal', date: at, completedAt: at, durationMin: 60, rest: 'recommended', bw: 190,
      // more: sets of a second move on the same day.
      exercises: [Object.assign({ id, name: id, completed: true, target, sets: s }, extra)].concat(
        extra && extra.more ? [{ id: 'leg-extension', name: 'leg-extension', completed: true, target, sets: extra.more }] : []) });
    days.push({ date: at.slice(0, 10), dayId: d, slotId: d, completedAt: at });
  });
  await page.goto('/seed.html');
  await page.evaluate(([l, c, s]) => {
    localStorage.clear();
    const put = (k, v) => localStorage.setItem('forge_' + k, JSON.stringify(v));
    put('logs', l); put('completedDays', c); put('settings', s); put('seenRelease', 'v99.99'); put('lastBackup', new Date().toISOString());
  }, [logs, days, Object.assign({}, PPL, settings)]);
  await page.goto('/index.html');
  await expect(page.locator('#splash')).toHaveCount(0, { timeout: 10000 });
  if (await page.locator('#welcome-go').count()) await page.locator('#welcome-go').click();
}

// ---- 1. The recap ----

// The row for the move in the last workout of the list, and the counts over it.
async function recap(page, id, list, settings) {
  await seed(page, id, list, settings);
  await page.evaluate(() => {
    const c = JSON.parse(localStorage.getItem('forge_completedDays')).pop();
    FORGE.openRecap(`${c.dayId}|${c.completedAt}`);
  });
  await expect(page.locator('.recap')).toBeVisible();
  const d = page.locator('.rc-delta').first();
  return [await d.textContent(), (await d.getAttribute('class')).replace('rc-delta ', '')];
}
const LEGS = 'legs-b', VOL = '8-10';
const two = (a, b, target) => [[7, LEGS, target || VOL, a], [1, LEGS, target || VOL, b]];

test('210 x 10, 10, 10 then the 215 it asked for at 10, 9, 9: a PR and up 5 lb, no red', async ({ page }) => {
  expect(await recap(page, 'leg-press', two(sets(210, 10, 10, 10), sets(215, 10, 9, 9)))).toEqual(['↑ 5 lb', 'up']);
  await expect(page.locator('.rc-row').first()).toContainText('PR');
  await expect(page.locator('.rc-counts .down')).toHaveText('↓ 0 down');
  await expect(page.locator('.rc-counts .up')).toContainText('1 up');
  await expect(page.locator('.rc-fv').first()).toHaveText('6,020 lb');   // Load moved: no red 4%
});

test('a heavier set and half the work is still less work', async ({ page }) => {
  expect(await recap(page, 'leg-press', two(sets(210, 10, 10, 10, 10), sets(215, 10, 9)))).toEqual(['↓ 51% vol', 'down']);
  await expect(page.locator('.rc-fv').first()).toContainText('↓ 51%');
});

test('the same weight for fewer reps, and a lighter day, read as before', async ({ page }) => {
  expect(await recap(page, 'leg-press', two(sets(210, 10, 10, 10), sets(210, 10, 9, 8)))).toEqual(['↓ 10% vol', 'down']);
  expect(await recap(page, 'leg-press', two(sets(210, 10, 10, 10), sets(180, 10, 10, 10)))).toEqual(['↓ 14% vol', 'down']);
});

test('more weight and more volume still says the volume', async ({ page }) => {
  expect(await recap(page, 'leg-press', two(sets(210, 10, 10, 10), sets(215, 10, 10, 10)))).toEqual(['↑ 2% vol', 'up']);
});

test('the same for added weight, in kg, and on a preset plan', async ({ page }) => {
  expect(await recap(page, 'weighted-dips-a', two([added(10, 10), added(10, 10), added(10, 10)], [added(15, 9), added(15, 9), added(15, 9)]))).toEqual(['↑ 5 lb', 'up']);
  expect(await recap(page, 'leg-press', two([kg(100, 10), kg(100, 10), kg(100, 10)], [kg(102.5, 10), kg(102.5, 9), kg(102.5, 9)]), { weightUnit: 'kg' })).toEqual(['↑ 2.5 kg', 'up']);
  const id = 'fb3-a';
  expect(await recap(page, 'leg-press', [[7, id, VOL, sets(210, 10, 10, 10)], [1, id, VOL, sets(215, 10, 9, 9)]], FB3)).toEqual(['↑ 5 lb', 'up']);
});

test('Load moved still says it when another move went down too', async ({ page }) => {
  const day = (n, a, b) => [n, LEGS, VOL, a, { more: b }];
  await seed(page, 'leg-press', [day(7, sets(210, 10, 10, 10), sets(100, 10, 10, 10)), day(1, sets(215, 10, 9, 9), sets(80, 10, 10, 10))]);
  await page.evaluate(() => {
    const c = JSON.parse(localStorage.getItem('forge_completedDays')).pop();
    FORGE.openRecap(`${c.dayId}|${c.completedAt}`);
  });
  await expect(page.locator('.rc-fv').first()).toHaveText('8,420 lb ↓ 9%');
});

// ---- 2. The Trend card ----

const HEAVY = 'push-a', BENCH = 'bb-flat-bench';
const four = w => sets(w, 5, 5, 5, 5);
const h = (n, w, extra) => [n, HEAVY, '5', four(w), extra];
const card = page => page.locator('.stat-card').nth(2);
async function trend(page, list, settings) {
  await seed(page, BENCH, list, settings);
  await page.evaluate(([d, id]) => {
    FORGE.pickDay(d); FORGE.startWorkout();
    FORGE.goToExercise(JSON.parse(localStorage.getItem('forge_activeWorkout')).activeWorkoutLog.exercises.findIndex(e => e.id === id));
  }, [HEAVY, BENCH]);
  await expect(card(page)).toBeVisible();
  return [await card(page).locator('.stat-value').textContent()].concat(await card(page).locator('.stat-detail').allTextContents());
}
const asks = page => page.locator('#coach-overlay-title');

test('an easy day is no drop: the card stops before it, as the pop-up does', async ({ page }) => {
  expect(await trend(page, [h(12, 175), h(9, 180), h(6, 185), h(3, 135)])).toEqual(['↑ 10 lb', '+ easy day']);
  await expect(asks(page)).toHaveText('Last time was lighter. Back to 185 lb?');
  await expect(card(page).locator('.trend-down')).toHaveCount(0);
});

test('one real day and one easy day: it says so, with no arrow', async ({ page }) => {
  expect(await trend(page, [h(6, 185), h(3, 135)])).toEqual(['Easy day', 'last time']);
  await expect(card(page).locator('.trend-down, .trend-up')).toHaveCount(0);
});

test('two light days in a row are a drop, and so is a small step down', async ({ page }) => {
  expect(await trend(page, [h(9, 185), h(6, 135), h(3, 135)])).toEqual(['↓ 50 lb', '3 sessions']);
  await expect(page.locator('#coach-overlay')).not.toContainText('Last time was lighter');
  expect(await trend(page, [h(9, 185), h(6, 185), h(3, 175)])).toEqual(['↓ 10 lb', '3 sessions']);
});

test('(browser) the words fit the card, none cut off', async ({ page }) => {
  for (const width of [390, 360, 320]) for (const view of ['classic', 'ez']) {
    await page.setViewportSize({ width, height: 800 });
    for (const list of [[h(12, 175), h(9, 180), h(6, 185), h(3, 135)], [h(6, 185), h(3, 135)]]) {
      await trend(page, list, { view });
      const cut = await card(page).evaluate(c => [...c.querySelectorAll('.stat-value, .stat-detail')].filter(e => e.scrollWidth > e.clientWidth).map(e => e.textContent));
      expect(cut, `${width} ${view}`).toEqual([]);
    }
  }
});

test('back at the old weight the card counts every day again', async ({ page }) => {
  expect(await trend(page, [h(9, 185), h(6, 135), h(3, 190)])).toEqual(['↑ 5 lb', '3 sessions']);
});

test('an easy day at other reps takes nothing off this card', async ({ page }) => {
  const list = [h(12, 180), h(9, 185), [3, 'bro-chest', '10-12', sets(95, 10, 10, 10)]];
  expect((await trend(page, list)).slice(0, 2)).toEqual(['↑ 5 lb', '2 sessions']);
});
