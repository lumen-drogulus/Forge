// v0.70.2: "Time to add weight" on a move run heavy one day and light another.
// The offer used to need the move's last two sessions of any kind at the top of
// today's range, so one 10-12 day between two good 5s hid it. It reads the last
// two at today's reps now, the rule the Trend card got in v0.70.1.
const { test, expect } = require('./no-splash');

const DAY = 86400000;
const ago = n => new Date(Date.now() - n * DAY).toISOString();
const PPL = { bodyWeight: 190, bwSet: true, workoutSize: 'extended', weightUnit: 'lbs', sizeShift: 33, restPreset: 'recommended', program: { id: 'ph-ppl' } };
const FB3 = { program: { id: 'fb3', goal: 'general', days: 3 } };

const free = (w, r) => ({ weight: w, entered: w, reps: r, repsDisplay: String(r), display: `${w} × ${r}`, timestamp: 1 });
const signed = (a, r) => ({ weight: 190 + a, entered: Math.abs(a), reps: r, repsDisplay: String(r), display: `BW${a < 0 ? '-' : '+'}${Math.abs(a)} × ${r}`, timestamp: 1 });

// One session: [days ago, workout day, reps asked for (null = a log from before v0.52), sets]
const HEAVY = 'push-a', LIGHT = 'bro-chest', BENCH = 'bb-flat-bench';   // 4 sets of 5; 10-12
const h = (n, w, r = [5, 5, 5, 5]) => [n, HEAVY, '5', r.map(x => free(w, x))];
const v = (n, w, r = [12, 12, 12, 12]) => [n, LIGHT, '10-12', r.map(x => free(w, x))];
const entry = (n, dayId, exercises) => ({ dayId, slotId: dayId, size: 'normal', date: ago(n), completedAt: ago(n), durationMin: 60, rest: 'recommended', exercises });
function logsOf(id, list) {
  const logs = {};
  list.forEach(([n, dayId, target, sets]) => (logs[dayId] = logs[dayId] || []).push(entry(n, dayId, [Object.assign({ id, name: id, completed: true, sets }, target ? { target } : {})])));
  return logs;
}
// Another workout, so a quiet stretch of this move isn't time off.
const other = n => entry(n, 'legs-a', [{ id: 'bb-back-squat', name: 'Back Squat', target: '5', completed: true, sets: [free(135, 3)] }]);

async function seed(page, logs, settings, keys) {
  await page.goto('/seed.html');
  await page.evaluate(([l, s, k]) => {
    localStorage.clear();
    const put = (n, x) => localStorage.setItem('forge_' + n, JSON.stringify(x));
    put('logs', l); put('settings', s); put('seenRelease', 'v9.99'); put('lastBackup', new Date().toISOString());
    Object.keys(k).forEach(n => put(n, k[n]));
  }, [logs, Object.assign({}, PPL, settings), keys || {}]);
  await page.goto('/index.html');
  await expect(page.locator('#splash')).toHaveCount(0, { timeout: 10000 });
  if (await page.locator('#welcome-go').count()) await page.locator('#welcome-go').click();
}
const openMove = (page, day, id) => page.evaluate(([d, id]) => {
  FORGE.pickDay(d); FORGE.startWorkout();
  const list = JSON.parse(localStorage.getItem('forge_activeWorkout')).activeWorkoutLog.exercises;
  FORGE.goToExercise(list.findIndex(e => e.id === id));
}, [day, id]);
const coach = page => page.locator('#coach-overlay');
async function on(page, day, list, { id = BENCH, settings, keys, others = [] } = {}) {
  const logs = logsOf(id, list);
  if (others.length) logs['legs-a'] = (logs['legs-a'] || []).concat(others.map(other));
  await seed(page, logs, settings, keys);
  await openMove(page, day, id);
  await expect(page.locator('#weight-input')).toBeVisible();
}
const quiet = page => expect(coach(page)).toHaveCount(0);
const offers = (page, to) => expect(page.locator('#coach-yes')).toContainText(to);

test('a light day between two good heavy ones, or after them, no longer hides the offer', async ({ page }) => {
  for (const list of [[h(9, 185), v(6, 95, [10, 9, 8]), h(3, 185)], [h(9, 185), h(6, 185), v(3, 95)], [v(15, 90), h(12, 185), v(9, 95), v(7, 95), h(5, 185), v(2, 95)]]) {
    await on(page, HEAVY, list);
    await offers(page, 'Go to 195 lb');
    await expect(coach(page)).toContainText('Time to add weight');
    await expect(coach(page)).toContainText('Your last two sessions at 5 reps, you hit all 5 reps on every set at 185 lb.');
    await expect(coach(page)).not.toContainText('in a row');
    await expect(page.locator('#weight-input')).toHaveValue('185');   // nothing moves until a tap
  }
  await page.locator('#coach-yes').click();
  await expect(page.locator('#weight-input')).toHaveValue('195');
});

test('the light day earns its own offer, whatever the heavy days did', async ({ page }) => {
  await on(page, LIGHT, [v(12, 95), h(9, 185, [5, 4, 3, 3]), v(6, 95), h(3, 185, [4, 3, 3, 3])]);
  await offers(page, 'Go to 105 lb');
  await expect(coach(page)).toContainText('Your last two sessions at 10-12 reps, you hit 12 on every set at 95 lb.');
});

test('no other reps in between: the words are the ones from before', async ({ page }) => {
  await on(page, HEAVY, [v(12, 95), h(6, 185), h(3, 185)]);
  await expect(coach(page)).toContainText('Two sessions in a row you hit all 5 reps on every set at 185 lb.');
});

test('one good heavy day, a missed rep, a set short or another weight still offers nothing', async ({ page }) => {
  for (const list of [
    [v(9, 95), v(6, 95), h(3, 185)],
    [h(9, 185), v(6, 95), h(3, 185, [5, 5, 5, 4])],
    [h(9, 185, [5, 5, 4, 4]), v(6, 95), h(3, 185)],
    [h(9, 185), v(6, 95), h(3, 185, [5, 5, 5])],
    [h(9, 175), v(6, 95), h(3, 185)],
    [h(12, 185), h(9, 185), v(6, 95), h(3, 185, [5, 4, 4, 4])]
  ]) { await on(page, HEAVY, list); await quiet(page); await expect(page.locator('#weight-input')).toHaveValue('185'); }
});

test('10 days off after the heavy days: a light day back doesn\u2019t stand in for a heavy one', async ({ page }) => {
  await on(page, HEAVY, [h(20, 185), h(17, 185), v(3, 95)]);
  await quiet(page);
  await expect(page.locator('#weight-input')).toHaveValue('185');
  await on(page, HEAVY, [h(20, 185), h(17, 185), v(5, 95), h(2, 185)]);   // one back at it, and it asks
  await offers(page, 'Go to 195 lb');
});

test('more than 4 weeks of only other reps: one session at the old weight first', async ({ page }) => {
  const others = [36, 30, 24, 18, 12, 6];
  await on(page, HEAVY, [h(40, 185), h(33, 185), v(20, 95), v(9, 95)], { others });
  await quiet(page);
  await on(page, HEAVY, [h(40, 185), h(26, 185), v(20, 95), v(9, 95)], { others });
  await offers(page, 'Go to 195 lb');
  await on(page, HEAVY, [h(40, 185), h(33, 185), v(20, 95), v(9, 95), h(2, 185)], { others });
  await offers(page, 'Go to 195 lb');
});

test('a goal switched and switched back: the first workout at the old reps asks for nothing', async ({ page }) => {
  const swapped = [6, HEAVY, '8-10', [8, 8, 8, 8].map(r => free(155, r))];
  await on(page, HEAVY, [h(12, 185), h(9, 185), swapped]);
  await quiet(page);
  await on(page, HEAVY, [h(12, 185), h(9, 185), swapped, h(3, 185)]);
  await offers(page, 'Go to 195 lb');
});

test('a No still holds for 3 workouts of the move, light days counted', async ({ page }) => {
  const no = { coachNo: { [BENCH]: { kind: 'up', w: 195, reps: 5, at: Date.now() - 8 * DAY } } };
  await on(page, HEAVY, [h(12, 185), v(10, 95), h(7, 185), v(5, 95), h(2, 185)], { keys: no });
  await quiet(page);
  await on(page, HEAVY, [h(12, 185), v(10, 95), h(7, 185), v(5, 95), h(3, 185), v(1, 95)], { keys: no });
  await offers(page, 'Go to 195 lb');
});

test('a top set with lighter sets after it, with a light day in between', async ({ page }) => {
  const top = n => [n, HEAVY, '5', [free(185, 5), free(155, 5), free(155, 5), free(155, 5)]];
  await on(page, HEAVY, [top(9), v(6, 95), top(3)]);
  await offers(page, 'Go to 195 lb');
  await expect(coach(page)).toContainText('Your last two sessions at 5 reps, you hit 5 reps at 185 lb, your heaviest set.');
});

test('pull-ups with added weight, a preset, kg, and logs from before the app kept the target', async ({ page }) => {
  const pull = (n, day, t, a, r) => [n, day, t, [1, 2, 3, 4, 5].map(() => signed(a, r))];
  await on(page, 'pull-a', [pull(9, 'pull-a', '5-6', 10, 6), pull(6, 'ulf-upper', '10-12', -40, 10), pull(3, 'pull-a', '5-6', 10, 6)], { id: 'weighted-pullup' });
  await offers(page, 'Go to BW+15 lb');
  await expect(coach(page)).toContainText('Your last two sessions at 5-6 reps, you hit 6 on every set at BW+10 lb.');

  const sq = (n, day, t, w, r) => [n, day, t, [1, 2, 3, 4].map(() => free(w, r))];
  await on(page, 'fb3-a', [sq(9, 'fb3-a', '8-10', 135, 10), sq(6, 'legs-a', '5', 185, 5), sq(3, 'fb3-a', '8-10', 135, 10)], { id: 'bb-back-squat', settings: FB3 });
  await offers(page, 'Go to 145 lb');

  const kg = w => w * 2.20462262185;
  await on(page, HEAVY, [h(9, kg(80)), v(6, kg(40)), h(3, kg(80))], { settings: { weightUnit: 'kg' } });
  await offers(page, 'Go to 85 kg');

  const old = l => { l[2] = null; return l; };
  await on(page, HEAVY, [old(h(9, 185)), old(v(6, 95)), old(h(3, 185))]);
  await offers(page, 'Go to 195 lb');
});

test('mixed days still can\u2019t cause a plateau, a steady nudge or an easy day question', async ({ page }) => {
  // Reps going down across heavy, light, heavy is no stall; the light day's weight is no easy day.
  await on(page, HEAVY, [h(12, 185, [5, 5, 5, 4]), v(9, 95), h(6, 185, [5, 5, 4, 4]), v(3, 95)]);
  await quiet(page);
  await on(page, LIGHT, [v(12, 95, [12, 11, 10, 10]), h(9, 185), v(6, 95, [11, 10, 10, 10]), h(3, 185)]);
  await quiet(page);
  await expect(page.locator('#weight-input')).toHaveValue('95');
});

test('what already asked still asks: one kind of day only, a long gap between, and old logs of a top set', async ({ page }) => {
  await on(page, HEAVY, [h(40, 185), h(33, 185)], { others: [36, 30, 24, 18, 12, 6] });
  await offers(page, 'Go to 195 lb');
  const old = n => [n, HEAVY, null, [free(185, 5), free(135, 12), free(135, 12), free(135, 12)]];
  await on(page, HEAVY, [old(6), old(3)]);
  await offers(page, 'Go to 195 lb');
  await expect(coach(page)).toContainText('Two sessions in a row');
});
