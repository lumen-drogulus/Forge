// v0.70.1: up and down compare like with like (backlog 5 and 155b).
// 75 x 5 on a heavy day and 65 x 10 on a lighter one are two different tests, so
// neither is a gain or a loss on the other. Whatever says up or down reads only
// sessions at the same reps: the Trend card, the history sheet and its lines,
// the line on a PR row, and the recap. Too few of those: it says so.
// Also the words on the swap sheet for a move left halfway today (backlog 53),
// and question 2 of the testers' email.
const { test, expect } = require('./no-splash');

const DAY = 86400000;
const ago = n => new Date(Date.now() - n * DAY).toISOString();
const PPL = { bodyWeight: 190, bwSet: true, workoutSize: 'extended', weightUnit: 'lbs', sizeShift: 33, restPreset: 'recommended', program: { id: 'ph-ppl' } };
const FB3 = { program: { id: 'fb3', goal: 'general', days: 3 } };   // a preset: every move at one rep range

const free = (w, r) => ({ weight: w, entered: w, reps: r, repsDisplay: String(r), display: `${w} × ${r}`, timestamp: 1 });
const pair = (w, r) => ({ weight: 2 * w, entered: w, reps: r, repsDisplay: String(r), display: `2×${w} × ${r}`, timestamp: 1 });
const body = r => ({ weight: 190, entered: 0, reps: r, repsDisplay: String(r), display: `BW × ${r}`, timestamp: 1 });
const signed = (a, r) => ({ weight: 190 + a, entered: Math.abs(a), reps: r, repsDisplay: String(r), display: `BW${a < 0 ? '-' : '+'}${Math.abs(a)} × ${r}`, timestamp: 1 });
const hold = s => ({ weight: 0, reps: s, repsDisplay: s + 's', display: `BW · ${s}s`, timestamp: 1 });
const incline = r => Object.assign(body(r), { incline: true });

// One session of a move: [days ago, workout day, reps asked for (null = a log from before v0.52), sets]
const HEAVY = 'push-a', LIGHT = 'bro-chest', BENCH = 'bb-flat-bench';   // 5 reps, 10-12 reps
const h = (n, w, r = 5) => [n, HEAVY, '5', [free(w, r), free(w, r), free(w, r)]];
const v = (n, w, r = 10) => [n, LIGHT, '10-12', [free(w, r), free(w, r), free(w, r)]];
function logsOf(id, list) {
  const logs = {};
  list.forEach(([n, dayId, target, sets, extra]) => {
    const ex = Object.assign({ id, name: id, completed: true, sets }, target ? { target } : {}, extra);
    (logs[dayId] = logs[dayId] || []).push({ dayId, slotId: dayId, size: 'normal', date: ago(n), completedAt: ago(n), durationMin: 60, rest: 'recommended', exercises: [ex] });
  });
  return logs;
}
async function seed(page, id, list, settings, keys) {
  await page.goto('/seed.html');
  await page.evaluate(([l, s, k]) => {
    localStorage.clear();
    const put = (n, x) => localStorage.setItem('forge_' + n, JSON.stringify(x));
    put('logs', l); put('settings', s); put('seenRelease', 'v9.99'); put('lastBackup', new Date().toISOString());
    Object.keys(k).forEach(n => put(n, k[n]));
  }, [logsOf(id, list), Object.assign({}, PPL, settings), keys || {}]);
  await page.goto('/index.html');
  await expect(page.locator('#splash')).toHaveCount(0, { timeout: 10000 });
  if (await page.locator('#welcome-go').count()) await page.locator('#welcome-go').click();
}
const openMove = (page, day, id) => page.evaluate(([d, id]) => {
  FORGE.pickDay(d); FORGE.startWorkout();
  const list = JSON.parse(localStorage.getItem('forge_activeWorkout')).activeWorkoutLog.exercises;
  FORGE.goToExercise(list.findIndex(e => e.id === id));
}, [day, id]);
// The Trend card, line by line: ['↑ 10 lb', '3 sessions', 'at 5 reps'].
const card = page => page.locator('.stat-card').nth(2);
const trend = async page => [await card(page).locator('.stat-value').textContent()].concat(await card(page).locator('.stat-detail').allTextContents());
async function trendOn(page, day, id, list, settings) { await seed(page, id, list, settings); await openMove(page, day, id); return trend(page); }
const delta = page => page.locator('.hist-delta').textContent().then(t => t.replace(/ since \w+ \d+$/, ''));

// ---- The Trend card ----

test('Heavy and Volume: each day shows its own trend, whichever was last', async ({ page }) => {
  const list = [h(20, 75), v(17, 60), h(13, 80), v(10, 65), h(6, 85), v(3, 65, 12)];
  expect(await trendOn(page, HEAVY, BENCH, list)).toEqual(['↑ 10 lb', '3 sessions', 'at 5 reps']);
  await expect(card(page).locator('.stat-value')).toHaveClass(/trend-up/);
  expect(await trendOn(page, LIGHT, BENCH, list)).toEqual(['↑ 5 lb', '3 sessions', 'at 10-12 reps']);
});

test('75 x 5 then 65 x 10 is not a drop, and the card says what it waits for', async ({ page }) => {
  expect(await trendOn(page, HEAVY, BENCH, [h(6, 75), v(3, 65)])).toEqual(['—', 'Need 2+ logs', 'at 5 reps']);
  expect(await trendOn(page, LIGHT, BENCH, [h(6, 75), v(3, 65)])).toEqual(['—', 'Need 2+ logs', 'at 10-12 reps']);
});

test('a real drop still shows as one, lighter days in between or not', async ({ page }) => {
  expect(await trendOn(page, HEAVY, BENCH, [h(20, 85), v(17, 60), h(13, 80), v(10, 65), h(6, 75), v(3, 70)])).toEqual(['↓ 10 lb', '3 sessions', 'at 5 reps']);
  await expect(card(page).locator('.stat-value')).toHaveClass(/trend-down/);
  expect(await trendOn(page, HEAVY, BENCH, [h(9, 85), h(6, 85, 4), h(3, 80)])).toEqual(['↓ 5 lb', '3 sessions']);
});

test('one rep range only: the card reads as it always did', async ({ page }) => {
  const sq = (n, w, r) => [n, 'fb3-a', '8-10', [free(w, r)]];
  expect(await trendOn(page, 'fb3-a', 'bb-back-squat', [sq(9, 100, 8), sq(6, 100, 10), sq(3, 105, 8)], FB3)).toEqual(['↑ 5 lb', '3 sessions']);
  expect(await trendOn(page, 'fb3-a', 'bb-back-squat', [sq(9, 100, 8), sq(6, 100, 10)], FB3)).toEqual(['↑ 2 reps', '2 sessions']);
  expect(await trendOn(page, 'fb3-a', 'bb-back-squat', [sq(9, 100, 8), sq(6, 100, 8)], FB3)).toEqual(['→ level', '2 sessions']);
  expect(await trendOn(page, 'fb3-a', 'bb-back-squat', [sq(6, 100, 10)], FB3)).toEqual(['—', 'Need 2+ logs']);
  expect(await trendOn(page, 'fb3-a', 'bb-back-squat', [], FB3)).toEqual(['—', 'No data']);
});

test('the same reps on two workout days are one trend', async ({ page }) => {
  const rdl = (n, day, w) => [n, day, '8-10', [free(w, 8)]];
  expect(await trendOn(page, 'fb3-b', 'romanian-deadlift', [rdl(9, 'fb3-b', 100), rdl(6, 'ulf-lower', 105), rdl(3, 'fb3-b', 110)], FB3)).toEqual(['↑ 10 lb', '3 sessions']);
});

test('a change of plan starts a new trend, and going back picks the old one up', async ({ page }) => {
  const old = [9, 8, 7].map((n, i) => [n * 5, 'fb3-a', '8-10', [free(100 + 5 * i, 8)]]);
  const now = (n, w) => [n, 'legs-a', '5', [free(w, 5)]];
  expect(await trendOn(page, 'legs-a', 'bb-back-squat', old)).toEqual(['—', 'Need 2+ logs', 'at 5 reps']);
  expect(await trendOn(page, 'legs-a', 'bb-back-squat', [...old, now(6, 130)])).toEqual(['—', 'Need 2+ logs', 'at 5 reps']);
  expect(await trendOn(page, 'legs-a', 'bb-back-squat', [...old, now(6, 130), now(3, 135)])).toEqual(['↑ 5 lb', '2 sessions', 'at 5 reps']);
  expect(await trendOn(page, 'fb3-a', 'bb-back-squat', [...old, now(6, 130), now(3, 135)], FB3)).toEqual(['↑ 10 lb', '3 sessions', 'at 8-10 reps']);
});

test('logs from before the app kept the target are placed by their day and their reps', async ({ page }) => {
  const o = (n, day, w, r) => [n, day, null, [free(w, r)]];
  const list = [o(20, HEAVY, 75, 5), o(17, LIGHT, 60, 11), o(13, HEAVY, 80, 4), o(10, LIGHT, 65, 10), h(6, 85), v(3, 70)];
  expect(await trendOn(page, HEAVY, BENCH, list)).toEqual(['↑ 10 lb', '3 sessions', 'at 5 reps']);
  expect(await trendOn(page, LIGHT, BENCH, list)).toEqual(['↑ 10 lb', '3 sessions', 'at 10-12 reps']);
  // Reps nobody's plan asks for stand alone, never beside a heavy day.
  expect(await trendOn(page, HEAVY, BENCH, [o(20, HEAVY, 45, 25), h(6, 85)])).toEqual(['—', 'Need 2+ logs', 'at 5 reps']);
});

test('every kind of move: added weight, reps, holds', async ({ page }) => {
  // Added weight: 5-6 heavy, 10-12 on Upper
  const pull = (n, day, t, a, r) => [n, day, t, [signed(a, r)]];
  expect(await trendOn(page, 'pull-a', 'weighted-pullup', [pull(12, 'pull-a', '5-6', 10, 5), pull(9, 'ulf-upper', '10-12', -40, 10), pull(6, 'pull-a', '5-6', 15, 5), pull(3, 'ulf-upper', '10-12', -30, 10)])).toEqual(['↑ 5 lb', '2 sessions', 'at 5-6 reps']);
  // Reps: a set to failure against sets that stop at 15
  const pike = (n, day, t, r) => [n, day, t, [body(r)]];
  const pikes = [pike(12, 'push-b', 'to failure', 18), pike(9, 'cal-push', '8-15', 10), pike(6, 'push-b', 'to failure', 20), pike(3, 'cal-push', '8-15', 12)];
  expect(await trendOn(page, 'push-b', 'pike-pushup', pikes)).toEqual(['↑ 2 reps', '2 sessions', 'to failure']);
  expect(await trendOn(page, 'cal-push', 'pike-pushup', pikes)).toEqual(['↑ 2 reps', '2 sessions', 'at 8-15 reps']);
  // Holds
  const plank = (n, day, t, s) => [n, day, t, [hold(s)]];
  expect(await trendOn(page, 'back-core', 'plank', [plank(9, 'back-core', '30-60s', 40), plank(6, 'fbr-b', '20-40s', 30), plank(3, 'back-core', '30-60s', 55)])).toEqual(['↑ 15s', '2 sessions', 'at 30-60s']);
  // "max each leg" and "max ea" are the same ask, worded twice.
  expect(await trendOn(page, 'legs-b', 'assisted-pistol-squat', [pike(6, 'legs-b', 'max each leg', 6), pike(3, 'cal-legs', 'max ea', 9)])).toEqual(['↑ 3 reps', '2 sessions']);
});

test('dumbbells in pairs, at other reps after a swap, and an incline day', async ({ page }) => {
  const db = (n, day, t, w, r) => [n, day, t, [pair(w, r)]];
  expect(await trendOn(page, 'push-b', 'db-lateral-raise', [db(9, 'push-b', '12-15', 15, 12), db(6, 'push-a', '8-12', 25, 8), db(3, 'push-b', '12-15', 20, 12)])).toEqual(['↑ 5 lb', '2 sessions', 'at 12-15 reps']);
  // An incline-only session is on no scale here, so it adds nothing to the count.
  expect(await trendOn(page, 'push-b', 'pike-pushup', [[6, 'push-b', 'to failure', [body(12)]], [3, 'push-b', 'to failure', [incline(20)]]])).toEqual(['—', 'Need 2+ logs']);
});

test('in kg the card reads the same way', async ({ page }) => {
  const kg = w => w * 2.20462262185;
  const list = [[9, HEAVY, '5', [free(kg(80), 5)]], [6, LIGHT, '10-12', [free(kg(60), 10)]], [3, HEAVY, '5', [free(kg(82.5), 5)]]];
  expect(await trendOn(page, HEAVY, BENCH, list, { weightUnit: 'kg' })).toEqual(['↑ 2.5 kg', '2 sessions', 'at 5 reps']);
});

// ---- The history sheet ----

test('the sheet opens on what the card said, and a tap on a day shows that day\u2019s reps', async ({ page }) => {
  await trendOn(page, HEAVY, BENCH, [h(20, 75), v(17, 60), h(13, 80), v(10, 65), h(6, 85), v(3, 65, 12)]);
  await card(page).click();
  await expect(page.locator('.hist-big span')).toHaveText('85 × 5');
  expect(await delta(page)).toBe('At 5 reps: ↑ +10 lb top set');
  await page.locator('.hist-row').first().click();   // the newest, a Volume day
  await expect(page.locator('.hist-big span')).toHaveText('65 × 12');
  expect(await delta(page)).toBe('At 10-12 reps: ↑ +5 lb top set');
  await page.evaluate(() => FORGE.histMetric('volume'));
  expect(await delta(page)).toBe('At 10-12 reps: ↑ +30% volume');   // 1,800 to 2,340
  // One line for each rep range, never a zigzag between them.
  await expect(page.locator('.hist-line')).toHaveAttribute('d', /^M [^M]+ M [^M]+$/);
});

test('opened from PRs it starts on the latest; one of a kind has nothing to compare', async ({ page }) => {
  await seed(page, BENCH, [h(20, 75), h(13, 80), v(3, 65)]);
  await page.evaluate(id => FORGE.openHistory(id), BENCH);
  await expect(page.locator('.hist-big span')).toHaveText('65 × 10');
  await expect(page.locator('.hist-delta')).toHaveText('At 10-12 reps: one session, nothing to compare yet');
  await expect(page.locator('.hist-delta')).not.toHaveClass(/up|down/);
});

test('one rep range: the sheet and its line read as they always did', async ({ page }) => {
  await seed(page, BENCH, [h(20, 75), h(13, 80), h(3, 85)]);
  await page.evaluate(id => FORGE.openHistory(id), BENCH);
  expect(await delta(page)).toBe('↑ +10 lb top set');
  await expect(page.locator('.hist-line')).toHaveAttribute('d', /^M [^M]+$/);
});

test('the line on a PR row follows the record\u2019s reps, and the latest once those are left behind', async ({ page }) => {
  const prs = { prs: { [BENCH]: { name: 'Bench', mode: 'weight', weight: 85, entered: 85, reps: 5, weightMode: 'free', date: ago(6), prVersion: 3 } } };
  const ys = async () => (await page.locator('.pr-spark polyline').getAttribute('points')).split(' ').map(p => Number(p.split(',')[1]));
  await seed(page, BENCH, [h(20, 75), v(17, 60), h(13, 80), v(10, 65), h(6, 85), v(3, 65)], {}, prs);
  await page.locator('.nav-item[data-tab="prs"]').click();
  expect(await ys()).toEqual([17, 10, 3]);   // 75, 80, 85: straight up
  await seed(page, BENCH, [h(90, 85), ...[24, 21, 18, 15, 12, 9, 6, 3].map((n, i) => v(n, 60 + (i > 3 ? 5 : 0)))], {}, prs);
  await page.locator('.nav-item[data-tab="prs"]').click();
  expect(await ys()).toEqual([17, 17, 17, 17, 3, 3, 3, 3]);
});

// ---- The recap ----

// One set, saved on the screen, then the workout is finished.
const finishNow = async (page, w, r) => {
  await openMove(page, HEAVY, BENCH);
  await page.fill('#weight-input', String(w)); await page.fill('#reps-input', String(r));
  await page.locator('#main-content .save-set-btn').click();
  await expect(page.locator('.set-indicator.done')).toHaveCount(1);
  await page.evaluate(() => FORGE.completeWorkout());
  await expect(page.locator('.recap')).toBeVisible();
};
const recapRow = async page => (await page.locator('.rc-row').first().innerText()).replace(/\s+/g, ' ').trim();

test('the recap holds a heavy day against the last heavy one, wherever that was', async ({ page }) => {
  await seed(page, BENCH, [v(6, 65), [3, 'legs-a', '5', [free(75, 5)]]]);
  await finishNow(page, 80, 5);
  expect(await recapRow(page)).toContain('80 × 5 · last 75 × 5');
  await expect(page.locator('.rc-delta').first()).toHaveText('↑ 5 lb');
});

test('the first time at these reps is no drop, and no mark against the score', async ({ page }) => {
  await seed(page, BENCH, [v(6, 95), v(3, 100)]);
  await finishNow(page, 90, 5);
  expect(await recapRow(page)).toContain('90 × 5 · first at 5 reps');
  await expect(page.locator('.rc-delta')).toHaveCount(0);
  await expect(page.locator('.rc-score')).toHaveCount(0);
});

test('a real drop on the same reps still counts against the score', async ({ page }) => {
  await seed(page, BENCH, [h(6, 90), v(3, 65)]);
  await finishNow(page, 80, 5);
  await expect(page.locator('.rc-delta').first()).toHaveText('↓ 10 lb');
  await expect(page.locator('.rc-counts .down')).toHaveText('↓ 1 down');
});

// ---- Backlog 5, second half: the mix never feeds the coaching ----

test('Heavy and Volume days never read as a stall or an easy day', async ({ page }) => {
  // Lighter each time by the calendar, fewer reps from day to day.
  const lists = [
    [h(12, 80, 5), v(9, 65, 12), h(6, 80, 5), v(3, 65, 10)],
    [v(12, 65, 12), h(9, 80, 5), v(6, 65, 11), h(3, 80, 4)],
    [h(12, 65, 5), v(9, 65, 12), v(6, 65, 11), h(3, 65, 3)]];
  for (const list of lists) for (const day of [HEAVY, LIGHT]) {
    await seed(page, BENCH, list);
    await openMove(page, day, BENCH);
    await expect(page.locator('#weight-input')).toBeVisible();
    await expect(page.locator('#coach-overlay')).toHaveCount(0);
  }
});

// ---- Backlog 53: a move left halfway today ----

test('going back to a move you did a set of today says so, not that it is new to you', async ({ page }) => {
  await seed(page, BENCH, []);
  await openMove(page, HEAVY, BENCH);
  await page.fill('#weight-input', '95'); await page.fill('#reps-input', '5');
  await page.locator('#main-content .save-set-btn').click();
  await page.locator('#pr-overlay.active').click({ timeout: 1500 }).catch(() => {});
  await page.locator('#swap-btn').click();
  await page.locator('.swap-row[data-id="db-bench-press"]').click();
  await page.locator('#swap-today').click();
  await expect(page.locator('.exercise-name')).toHaveText(/Dumbbell|DB/);
  await page.locator('#swap-btn').click();
  const row = page.locator(`.swap-row[data-id="${BENCH}"]`);
  await expect(row.locator('.swap-last')).toHaveText('1 set done today');
  await row.click();
  await expect(page.locator('.swap-facts')).toContainText('95 lb, like your last set today');
  await expect(page.locator('.swap-facts')).not.toContainText('first time');
  await page.locator('#swap-today').click();
  await expect(page.locator('#weight-input')).toHaveValue('95');   // as the sheet said
  // A move that really is new still says so.
  await page.locator('#swap-btn').click();
  await expect(page.locator('.swap-row[data-id="machine-chest-press"] .swap-last')).toHaveText('New to you');
});

test('(browser) the reps line fits its card at every width, in all four looks', async ({ page }) => {
  for (const view of ['classic', 'ez']) for (const theme of ['dark', 'light']) for (const width of [390, 360, 320]) {
    await page.setViewportSize({ width, height: 740 });
    for (const list of [[h(6, 75), v(3, 65)], [v(9, 60), h(6, 75), v(3, 65)]]) {
      await seed(page, BENCH, list, { view, theme });
      await openMove(page, LIGHT, BENCH);
      await expect(page.locator('#trend-reps')).toHaveText('at 10-12 reps');
      const cut = await card(page).locator('.stat-detail').evaluateAll(els => els.filter(e => e.scrollWidth > e.clientWidth + 1).map(e => e.textContent));
      expect(cut, `${view} ${theme} ${width}`).toEqual([]);
    }
  }
});
