// v0.60: the opening weight reads the top set. Set 1 opens on the heaviest
// weight that got the target reps in at least 2 of the last 3 sessions, for
// every weighted lift. Straight sets, warm-ups and drop sets read as before.
// Backlog 44; Jonny's pull-ups: one set at 40 assist, then three at 60.
const { test, expect } = require('./no-splash');

const DAY = 86400000;
const ago = n => new Date(Date.now() - n * DAY).toISOString();
const PPL = { bodyWeight: 190, workoutSize: 'normal', weightUnit: 'lbs', sizeShift: 33, program: { id: 'ph-ppl' } };
const set = (w, r) => ({ weight: w, entered: w, reps: r, repsDisplay: String(r), display: `${w} × ${r}`, timestamp: 1 });
const pull = (add, r) => ({ weight: 190 + add, entered: Math.abs(add), reps: r, repsDisplay: String(r), display: add ? `BW${add < 0 ? '-' : '+'}${Math.abs(add)} × ${r}` : `BW × ${r}`, timestamp: 1 });
const rows = (mk, list) => list.map(([w, r]) => mk(w, r));
// Sessions of one move on one day, oldest first: [[daysAgo, target, [set, ...], extra], ...]
function history(dayId, id, name, sessions) {
  return { [dayId]: sessions.map(([n, target, sets, extra]) => ({ dayId, slotId: dayId, size: 'normal', date: ago(n), completedAt: ago(n), durationMin: 60,
    exercises: [Object.assign({ id, name, completed: true, sets }, target ? { target } : {}, extra || {})] })) };
}
// Records already on the phone, so a set in the test isn't a new one (a record skips the pop-up).
const PRS = JSON.stringify({
  'weighted-pullup': { name: 'Pull-Ups', mode: 'weight', weight: 190, entered: 0, weightMode: 'bw-plus', reps: 9, e1rm: 400, date: ago(90), prVersion: 3 },
  'bb-flat-bench': { name: 'Barbell Flat Bench Press', mode: 'weight', weight: 300, entered: 300, weightMode: 'free', reps: 5, e1rm: 400, date: ago(90), prVersion: 3 }
});
async function seeded(page, logs, settings) {
  await page.goto('/seed.html');
  await page.evaluate(([l, s, p]) => {
    localStorage.clear();
    localStorage.setItem('forge_logs', JSON.stringify(l));
    localStorage.setItem('forge_settings', JSON.stringify(s));
    localStorage.setItem('forge_seenRelease', JSON.stringify('v9.99'));
    localStorage.setItem('forge_prs', p);
  }, [logs, settings || PPL, PRS]);
  await page.goto('/index.html');
  await expect(page.locator('#splash')).toHaveCount(0, { timeout: 10000 });
  if (await page.locator('#welcome-go').count()) await page.locator('#welcome-go').click();
}
async function open(page, dayId, name) {
  await page.evaluate(d => FORGE.pickDay(d), dayId);
  await page.locator('.start-btn').click();
  await page.locator('.start-confirm').click();
  await expect(page.locator('.workout-overview-list')).toBeVisible();
  await page.locator('.wo-item', { hasText: name }).first().click();
}
async function saveSet(page, reps, weight) {
  if (weight !== undefined) {
    await page.locator('#weight-input').fill(String(weight));
    // A typed number on pull-ups asks which way it goes.
    if (await page.locator('#bw-sign').isVisible()) await page.locator('.bw-sign-btn[data-s="-1"]').click();
  }
  await page.locator('#reps-input').fill(String(reps));
  const done = await page.locator('.set-indicator.done').count();
  await page.locator('button.save-set-btn', { hasText: 'Save set' }).click();
  await expect(page.locator('.set-indicator.done')).toHaveCount(done + 1);
}
const PULL = ['weighted-pullup', 'Pull-Ups'];
const BENCH = ['bb-flat-bench', 'Barbell Flat Bench Press'];
const jonny = r => rows(pull, [[-40, r], [-60, 5], [-60, 5], [-60, 5]]);
const pullups = (...s) => history('pull-a', ...PULL, s);
const bench = (...s) => history('push-a', ...BENCH, s);
const straight = (w, reps) => reps.map(r => set(w, r));

test('pull-ups at 40 assist then three at 60 open on 40, and set 2 stays there', async ({ page }) => {
  // His real logs are from before v0.52, so they carry no target.
  await seeded(page, pullups([60, null, jonny(5)], [57, null, jonny(5)], [32, null, jonny(5)]));
  await open(page, 'pull-a', PULL[1]);
  await expect(page.locator('#weight-input')).toHaveValue('40');
  await expect(page.locator('#bw-readout')).toContainText(/BW . 40/);
  await expect(page.locator('#reps-input')).toHaveValue('5');
  await expect(page.locator('#prog-note')).toHaveText('Your top set: BW−40 lb × 5. Beat it');
  await expect(page.locator('#coach-overlay')).toHaveCount(0);
  await saveSet(page, 5);
  await expect(page.locator('#weight-input')).toHaveValue('40');
  await expect(page.locator('#coach-down-overlay')).toHaveCount(0);
});

test('the back-off weight is offered after set 2, once both sets missed by 2 or more (v0.66.2)', async ({ page }) => {
  const logs = pullups([9, '5-6', jonny(5)], [6, '5-6', jonny(5)], [3, '5-6', jonny(5)]);
  await seeded(page, logs);
  await open(page, 'pull-a', PULL[1]);
  await saveSet(page, 5);
  await saveSet(page, 3);
  const pop = page.locator('#coach-down-overlay');
  await expect(pop).toHaveCount(0);   // set 1 got there
  await saveSet(page, 3);
  await expect(pop).toHaveCount(0);

  await seeded(page, logs);
  await open(page, 'pull-a', PULL[1]);
  await saveSet(page, 3);
  await expect(pop).toHaveCount(0);
  await saveSet(page, 3);
  await expect(pop).toContainText('Two sets in');
  await expect(pop).toContainText('3 reps on both sets at BW−40 lb. The goal is 5 to 6.');
  await expect(page.locator('#coach-down-lighter')).toContainText('Drop to BW−60 lb');
  await expect(page.locator('#coach-down-lighter')).toContainText('more assist');
  await page.locator('#coach-down-lighter').click();
  await expect(page.locator('#weight-input')).toHaveValue('60');
  await expect(page.locator('#bw-readout')).toContainText(/BW . 60/);
});

test('one weak day all at 60 still opens on 40; two in three ease it to 60', async ({ page }) => {
  const weak = rows(pull, [[-60, 5], [-60, 5], [-60, 5], [-60, 5]]);
  await seeded(page, pullups([9, '5-6', jonny(5)], [6, '5-6', jonny(5)], [3, '5-6', weak]));
  await open(page, 'pull-a', PULL[1]);
  await expect(page.locator('#weight-input')).toHaveValue('40');
  await seeded(page, pullups([9, '5-6', jonny(5)], [6, '5-6', weak], [3, '5-6', weak]));
  await open(page, 'pull-a', PULL[1]);
  await expect(page.locator('#weight-input')).toHaveValue('60');
});

test('one lucky set at 20 assist, or a 20 that missed the reps, changes nothing', async ({ page }) => {
  await seeded(page, pullups([9, '5-6', jonny(5)], [6, '5-6', jonny(5)], [3, '5-6', rows(pull, [[-20, 5], [-40, 5], [-60, 5], [-60, 5]])]));
  await open(page, 'pull-a', PULL[1]);
  await expect(page.locator('#weight-input')).toHaveValue('40');
  const miss = rows(pull, [[-20, 2], [-40, 5], [-60, 5], [-60, 5]]);
  await seeded(page, pullups([9, '5-6', miss], [6, '5-6', miss], [3, '5-6', miss]));
  await open(page, 'pull-a', PULL[1]);
  await expect(page.locator('#weight-input')).toHaveValue('40');
});

test('6 reps at 40 two sessions running offers 35; accepted and hit, it opens on 35 next time', async ({ page }) => {
  await seeded(page, pullups([9, '5-6', jonny(5)], [6, '5-6', jonny(6)], [3, '5-6', jonny(6)]));
  await open(page, 'pull-a', PULL[1]);
  await expect(page.locator('#coach-overlay')).toContainText('you hit 6 reps at BW−40 lb, your heaviest set');
  await expect(page.locator('#coach-yes')).toContainText('Go to BW−35 lb');
  await page.locator('#coach-yes').click();
  await expect(page.locator('#weight-input')).toHaveValue('35');
  await saveSet(page, 5);
  await saveSet(page, 5, 60);
  await page.evaluate(() => FORGE.completeWorkout());
  await page.locator('.complete-btn').click();
  const saved = await page.evaluate(() => { const l = JSON.parse(localStorage.getItem('forge_logs'))['pull-a']; return l[l.length - 1].exercises.find(e => e.id === 'weighted-pullup'); });
  expect(saved.coached).toEqual({ kind: 'up', w: -35 });
  expect(saved.coach).toBeUndefined();
  // Next time.
  await seeded(page, pullups([9, '5-6', jonny(6)], [6, '5-6', jonny(6)], [3, '5-6', rows(pull, [[-35, 5], [-60, 5], [-60, 5], [-60, 5]]), { coached: { kind: 'up', w: -35 } }]));
  await open(page, 'pull-a', PULL[1]);
  await expect(page.locator('#weight-input')).toHaveValue('35');
});

test('6 reps at 40 only once offers nothing', async ({ page }) => {
  await seeded(page, pullups([9, '5-6', jonny(6)], [6, '5-6', jonny(5)], [3, '5-6', jonny(6)]));
  await open(page, 'pull-a', PULL[1]);
  await expect(page.locator('#weight-input')).toHaveValue('40');
  await expect(page.locator('#coach-overlay')).toHaveCount(0);
});

test('a barbell works the same: 185 then three at 165 opens on 185, steps to 195, backs off to 165', async ({ page }) => {
  const day = r => rows(set, [[185, r], [165, 5], [165, 5], [165, 5]]);
  await seeded(page, bench([9, '5', day(5)], [6, '5', day(5)], [3, '5', day(5)]));
  await open(page, 'push-a', BENCH[1]);
  await expect(page.locator('#coach-yes')).toContainText('Go to 195 lb');
  await page.locator('#coach-no').click();
  await expect(page.locator('#weight-input')).toHaveValue('185');
  await saveSet(page, 3);
  await saveSet(page, 3);
  await expect(page.locator('#coach-down-lighter')).toContainText('Drop to 165 lb');
});

test('warm-ups logged as sets don\'t throw it off, even when there are more of them', async ({ page }) => {
  const day = rows(set, [[135, 5], [135, 5], [185, 5]]);
  await seeded(page, bench([6, '5', day], [3, '5', day]));
  await open(page, 'push-a', BENCH[1]);
  await expect(page.locator('#weight-input')).toHaveValue('185');
  await expect(page.locator('#coach-overlay')).toHaveCount(0);   // no back-off sets: the program's sets still count
});

test('straight sets are untouched: a lighter day opens lighter, a heavier one heavier', async ({ page }) => {
  await seeded(page, bench([9, '5', straight(185, [5, 5, 5, 5])], [6, '5', straight(185, [5, 5, 5, 4])], [3, '5', straight(165, [5, 5, 5, 4])]));
  await open(page, 'push-a', BENCH[1]);
  await expect(page.locator('#weight-input')).toHaveValue('165');
  await expect(page.locator('#prog-note')).toContainText('Last time 165 lb × 5. Beat it');
  await seeded(page, bench([9, '5', straight(185, [5, 5, 5, 5])], [6, '5', straight(185, [5, 5, 5, 4])], [3, '5', straight(195, [5, 4, 4, 4])]));
  await open(page, 'push-a', BENCH[1]);
  await expect(page.locator('#weight-input')).toHaveValue('195');
  // And a later short set asks nothing.
  await saveSet(page, 5);
  await saveSet(page, 3);
  await expect(page.locator('#coach-down-overlay')).toHaveCount(0);
});

test('a new weight held for most sets isn\'t pulled back, and an accepted rebuild isn\'t undone', async ({ page }) => {
  const drop = w => rows(set, [[w, 5], [w, 5], [w, 4], [w - 30, 5]]);
  await seeded(page, bench([9, '5', drop(185)], [6, '5', drop(185)], [3, '5', drop(195)]));
  await open(page, 'push-a', BENCH[1]);
  await expect(page.locator('#weight-input')).toHaveValue('195');
  await seeded(page, bench([9, '5', drop(185)], [6, '5', drop(185)], [3, '5', straight(165, [5, 5, 5, 4]), { coached: { kind: 'deload', w: 165 } }]));
  await open(page, 'push-a', BENCH[1]);
  await expect(page.locator('#weight-input')).toHaveValue('165');
});

test('a top set down two sessions in a row offers a rebuild; a second set there is a gain', async ({ page }) => {
  // A move that runs a range on this day, so 6 of 5-8 is neither a miss nor the top.
  const day = (...top) => rows(set, [...top.map(r => [185, r]), [165, 8], [165, 8]]);
  const run = async logs => {
    await seeded(page, logs);
    await page.evaluate(() => { FORGE_DATA.workouts['push-a'].exercises.find(e => e.id === 'bb-flat-bench').reps = '5-8'; });
    await open(page, 'push-a', BENCH[1]);
  };
  await run(bench([9, '5-8', day(7)], [6, '5-8', day(6)], [3, '5-8', day(4)]));   // under the range now (v0.69.3)
  await expect(page.locator('#coach-overlay')).toContainText('Barbell Flat Bench Press at 185 lb: 7 reps, then 6, then 4.');
  await run(bench([9, '5-8', day(7)], [6, '5-8', day(6)], [3, '5-8', day(6, 5)]));
  await expect(page.locator('#weight-input')).toHaveValue('185');
  await expect(page.locator('#coach-overlay')).not.toContainText('Rebuild');
});

test('kg: 85 then 75s opens on 85 kg', async ({ page }) => {
  const lb = kg => kg * 2.20462262185;
  const s = (kg, r) => ({ weight: lb(kg), entered: lb(kg), reps: r, repsDisplay: String(r), display: `${lb(kg)} × ${r}`, timestamp: 1 });
  const day = rows(s, [[85, 5], [75, 5], [75, 5], [75, 4]]);
  await seeded(page, bench([6, '5', day], [3, '5', day]), Object.assign({}, PPL, { weightUnit: 'kg' }));
  await open(page, 'push-a', BENCH[1]);
  if (await page.locator('#coach-no').count()) await page.locator('#coach-no').click();
  await expect(page.locator('#weight-input')).toHaveValue('85');
});

// ---- Found by the Neon code review ----
test('Neon: a set inside the range, even under last time, asks nothing; two well under it get the back-off (v0.66.2)', async ({ page }) => {
  const day = rows(pull, [[-40, 8], [-60, 8], [-60, 8], [-60, 8]]);
  await seeded(page, pullups([6, '6-10', day], [3, '6-10', day]));
  await page.evaluate(() => { FORGE_DATA.workouts['pull-a'].exercises.find(e => e.id === 'weighted-pullup').reps = '6-10'; });
  await open(page, 'pull-a', PULL[1]);
  await expect(page.locator('#reps-input')).toHaveValue('8');
  await saveSet(page, 7);
  await saveSet(page, 6);
  await expect(page.locator('#coach-down-overlay')).toHaveCount(0);
  await seeded(page, pullups([6, '6-10', day], [3, '6-10', day]));
  await page.evaluate(() => { FORGE_DATA.workouts['pull-a'].exercises.find(e => e.id === 'weighted-pullup').reps = '6-10'; });
  await open(page, 'pull-a', PULL[1]);
  await saveSet(page, 4);
  await saveSet(page, 4);
  await expect(page.locator('#coach-down-lighter')).toContainText('Drop to BW\u221260 lb');
});

test('Neon: a heavier try that failed neither moves the opener nor hides the step up', async ({ page }) => {
  const good = rows(set, [[185, 5], [165, 5], [165, 5], [165, 5]]);
  await seeded(page, bench([9, '5', good], [6, '5', good], [3, '5', rows(set, [[205, 3], [205, 3], [165, 5], [165, 5]])]));
  await open(page, 'push-a', BENCH[1]);
  await expect(page.locator('#weight-input')).toHaveValue('185');
  await expect(page.locator('#coach-overlay')).toHaveCount(0);
  await seeded(page, bench([6, '5', good], [3, '5', rows(set, [[205, 3], [185, 5], [165, 5]])]));
  await open(page, 'push-a', BENCH[1]);
  await expect(page.locator('#coach-yes')).toContainText('Go to 195 lb');
});

test('Neon: right after a step up, a miss still offers the usual back-off weight', async ({ page }) => {
  await seeded(page, pullups([9, '5-6', jonny(6)], [6, '5-6', jonny(6)], [3, '5-6', rows(pull, [[-35, 5], [-60, 5], [-60, 5], [-60, 5]]), { coached: { kind: 'up', w: -35 } }]));
  await open(page, 'pull-a', PULL[1]);
  await saveSet(page, 3);
  await saveSet(page, 3);
  await expect(page.locator('#coach-down-lighter')).toContainText('Drop to BW\u221260 lb');
});
