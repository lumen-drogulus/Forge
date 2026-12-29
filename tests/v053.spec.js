// v0.53: smarter weight steps (wider ranges on small lifts, a deload after a
// stall, typed-in weights like 17.5) and PH-PPL's arm moves on matching days.
const { test, expect } = require('./no-splash');
const folder = require('./folder.js');
const { sayYes } = require('./ask');

const DAY = 86400000;
const ago = n => new Date(Date.now() - n * DAY).toISOString();
const PPL = { bodyWeight: 190, workoutSize: 'normal', weightUnit: 'lbs', sizeShift: 33, program: { id: 'ph-ppl' } };
const set = (w, r) => ({ weight: w, entered: w, reps: r, repsDisplay: String(r), display: `${w} × ${r}`, timestamp: 1 });
const entry = (dayId, at, exercises) => ({ dayId, slotId: dayId, size: 'normal', date: at, completedAt: at, durationMin: 60, exercises });
const move = (id, name, target, sets) => ({ id, name, completed: true, target, sets });
// Sessions of one move on one day, oldest first: [[daysAgo, target, [[w, r], ...]], ...]
function history(dayId, id, name, sessions) {
  return { [dayId]: sessions.map(([n, target, sets]) => entry(dayId, ago(n), [move(id, name, target, sets.map(([w, r]) => set(w, r)))])) };
}

async function seeded(page, { logs, settings, raw } = {}) {
  await page.goto('/seed.html');
  await page.evaluate(([l, s, r]) => {
    localStorage.clear();
    if (l) localStorage.setItem('forge_logs', JSON.stringify(l));
    localStorage.setItem('forge_settings', JSON.stringify(s));
    localStorage.setItem('forge_seenRelease', JSON.stringify('v9.99'));
    if (r) Object.keys(r).forEach(k => localStorage.setItem(k, r[k]));
  }, [logs || null, settings || PPL, raw || null]);
  await page.goto('/index.html');
  await expect(page.locator('#splash')).toHaveCount(0, { timeout: 10000 });
}
const read = (page, key) => page.evaluate(k => JSON.parse(localStorage.getItem('forge_' + k)), key);
// v0.59: a workout is marked with the rest preset it ran on (no mark = Short).
// On Short a first set at the top of the range is no stall, so the fixed-rep
// stalls below run on Recommended.
const REC = Object.assign({}, PPL, { restPreset: 'recommended' });
const onRest = (logs, rest) => { Object.values(logs).forEach(l => l.forEach(e => { e.rest = rest; })); return logs; };
async function open(page, dayId, name) {
  await page.evaluate(d => FORGE.pickDay(d), dayId);
  await page.locator('.start-btn').click();
  await page.locator('.start-confirm').click();
  await expect(page.locator('.workout-overview-list')).toBeVisible();
  await page.locator('.wo-item', { hasText: name }).click();
}
const BENCH = ['bb-flat-bench', 'Barbell Flat Bench Press'];
// v0.55: the step up and the deload are offered on a pop-up. Check its
// button names the weight, that nothing moved before the tap, then take it.
async function take(page, label, before) {
  await expect(page.locator('#coach-yes')).toContainText(label);
  if (before !== undefined) await expect(page.locator('#weight-input')).toHaveValue(before);
  await page.locator('#coach-yes').click();
  await expect(page.locator('#coach-overlay')).toHaveCount(0);
}
const HAMMER = ['db-hammer-curls', 'Dumbbell Hammer Curls'];
const RAISE = ['db-lateral-raise', 'Dumbbell Lateral Raises'];

// ---- Rule 1: small lifts run wider ranges, the step stays 5 lb ----
test('small lift: the curl range is now 12-15, and moving onto it keeps the weight', async ({ page }) => {
  // Last time hammer curls ran the old "12": 30 lb × 12 on every set.
  await seeded(page, { logs: history('pull-b', ...HAMMER, [[2, '12', [[30, 12], [30, 12], [30, 12]]]]) });
  await open(page, 'pull-b', HAMMER[1]);
  await expect(page.locator('#weight-input')).toHaveValue('30');   // no jump just for the new range
  await expect(page.locator('#reps-input')).toHaveValue('12');
  await expect(page.locator('#prog-note')).toContainText('New rep range');
});

test('small lift: 15 on every set twice offers 5 lb; one short set keeps the weight', async ({ page }) => {
  await seeded(page, { logs: history('pull-b', ...HAMMER, [[4, '12-15', [[30, 15], [30, 15], [30, 15]]], [2, '12-15', [[30, 15], [30, 15], [30, 15]]]]) });
  await open(page, 'pull-b', HAMMER[1]);
  await take(page, 'Go to 35 lb', '30');
  await expect(page.locator('#weight-input')).toHaveValue('35');
  await expect(page.locator('#reps-input')).toHaveValue('12');
  await expect(page.locator('#prog-note')).toContainText('Up to 35 lb');

  await seeded(page, { logs: history('pull-b', ...HAMMER, [[2, '12-15', [[30, 15], [30, 15], [30, 14]]]]) });
  await open(page, 'pull-b', HAMMER[1]);
  await expect(page.locator('#weight-input')).toHaveValue('30');
  await expect(page.locator('#prog-note')).toContainText('Beat it');
});

test('small lift: the screen shows the new ranges', async ({ page }) => {
  await seeded(page);
  await page.evaluate(() => FORGE.pickDay('push-b'));
  const text = await page.locator('body').innerText();
  expect(text).toMatch(/Dumbbell Incline Press[\s\S]{0,80}8-12/);
});

// ---- Rule 3: a typed-in weight like 17.5 ----
test('17.5 lb: the same weight stays exactly 17.5, and a jump goes to the next 5 lb mark', async ({ page }) => {
  await seeded(page, { logs: history('push-b', ...RAISE, [[2, '12-15', [[17.5, 15], [17.5, 14], [17.5, 13], [17.5, 12]]]]) });
  await open(page, 'push-b', RAISE[1]);
  await expect(page.locator('#weight-input')).toHaveValue('17.5');
  await expect(page.locator('#prog-note')).toContainText('17.5 lb');
  await page.locator('#reps-input').fill('13');
  await page.locator('button.save-set-btn', { hasText: 'Save set' }).click();
  await expect(page.locator('.set-indicator.done')).toHaveCount(1);
  const saved = await read(page, 'activeWorkout');
  expect(saved.activeWorkoutLog.exercises.find(e => e.id === RAISE[0]).sets[0].entered).toBe(17.5);

  const top = [[17.5, 15], [17.5, 15], [17.5, 15], [17.5, 15]];
  await seeded(page, { logs: history('push-b', ...RAISE, [[4, '12-15', top], [2, '12-15', top]]) });
  await open(page, 'push-b', RAISE[1]);
  await take(page, 'Go to 20 lb', '17.5');
  await expect(page.locator('#weight-input')).toHaveValue('20');
  await expect(page.locator('#prog-note')).toContainText('Up to 20 lb');
});

test('step up from a weight under one step goes to the first mark (2.5 to 5)', async ({ page }) => {
  const top = [[2.5, 15], [2.5, 15], [2.5, 15], [2.5, 15]];
  await seeded(page, { logs: history('push-b', ...RAISE, [[4, '12-15', top], [2, '12-15', top]]) });
  await open(page, 'push-b', RAISE[1]);
  await take(page, 'Go to 5 lb', '2.5');
  await expect(page.locator('#weight-input')).toHaveValue('5');
});

test('17.5 lb: a typed weight over the suggestion is what gets saved', async ({ page }) => {
  await seeded(page, { logs: history('push-b', ...RAISE, [[2, '12-15', [[20, 12], [20, 12], [20, 12], [20, 12]]]]) });
  await open(page, 'push-b', RAISE[1]);
  await expect(page.locator('#weight-input')).toHaveValue('20');
  await page.locator('#weight-input').fill('17.5');
  await page.locator('#reps-input').fill('15');
  await page.locator('button.save-set-btn', { hasText: 'Save set' }).click();
  await expect(page.locator('.set-indicator.done')).toHaveCount(1);
  const saved = await read(page, 'activeWorkout');
  expect(saved.activeWorkoutLog.exercises.find(e => e.id === RAISE[0]).sets[0].entered).toBe(17.5);
});

// ---- Rule 2: deload after a stall ----
// 18, 17, 16 reps at 185: down two sessions in a row, which is what a stall is since v0.66.2.
const DOWN = [[5, 5, 4, 4], [5, 4, 4, 4], [4, 4, 4, 4]].map(d => d.map(r => [185, r]));
test('stall: three sessions at 185 with fewer reps from one to the next drops to 165, fixed reps included', async ({ page }) => {
  await seeded(page, { settings: REC, logs: onRest(history('push-a', ...BENCH, [
    [7, '5', [[185, 5], [185, 5], [185, 4], [185, 4]]],   // 18
    [5, '5', [[185, 5], [185, 5], [185, 4], [185, 3]]],   // 17
    [2, '5', [[185, 5], [185, 4], [185, 4], [185, 3]]]    // 16: down twice (v0.66.2; 17 again is no longer a stall)
  ]), 'recommended') });
  await open(page, 'push-a', BENCH[1]);
  await take(page, 'Rebuild from 165 lb', '185');   // 185 × 0.9 = 166.5, nearest loadable is 165
  await expect(page.locator('#weight-input')).toHaveValue('165');
  await expect(page.locator('#reps-input')).toHaveValue('5');
  await expect(page.locator('#prog-note')).toContainText('Rebuilding from 165 lb');
});

test('stall: one bad day you bounce back from is not a stall (18, 17, 18)', async ({ page }) => {
  await seeded(page, { logs: history('push-a', ...BENCH, [
    [7, '5', [[185, 5], [185, 5], [185, 4], [185, 4]]],
    [5, '5', [[185, 5], [185, 5], [185, 4], [185, 3]]],
    [2, '5', [[185, 5], [185, 5], [185, 4], [185, 4]]]
  ]) });
  await open(page, 'push-a', BENCH[1]);
  await expect(page.locator('#weight-input')).toHaveValue('185');
  await expect(page.locator('#prog-note')).toContainText('Beat it');
});

test('stall: one more rep in total counts as progress (5,5,5,4,3 then 5,5,5,4,4)', async ({ page }) => {
  const a = [[185, 5], [185, 5], [185, 5], [185, 4], [185, 3]];
  const b = [[185, 5], [185, 5], [185, 5], [185, 4], [185, 4]];
  await seeded(page, { logs: history('push-a', ...BENCH, [[7, '5', a], [5, '5', a], [2, '5', b]]) });
  await open(page, 'push-a', BENCH[1]);
  await expect(page.locator('#weight-input')).toHaveValue('185');
  await expect(page.locator('#prog-note')).toContainText('Beat it');
});

test('stall: only two sessions, or a weight change inside the three, is not a stall', async ({ page }) => {
  const flat = w => [[w, 5], [w, 5], [w, 4], [w, 4]];
  await seeded(page, { logs: history('push-a', ...BENCH, [[5, '5', flat(185)], [2, '5', flat(185)]]) });
  await open(page, 'push-a', BENCH[1]);
  await expect(page.locator('#weight-input')).toHaveValue('185');

  await seeded(page, { logs: history('push-a', ...BENCH, [[7, '5', flat(180)], [5, '5', flat(185)], [2, '5', flat(185)]]) });
  await open(page, 'push-a', BENCH[1]);
  await expect(page.locator('#weight-input')).toHaveValue('185');
  await expect(page.locator('#prog-note')).toContainText('Beat it');
});

test('stall: a small lift drops one 5 lb step while that is 15% or less (35 to 30)', async ({ page }) => {
  const at = (...reps) => reps.map(r => [35, r]);   // v0.66.2: down twice, not flat
  await seeded(page, { logs: history('push-b', ...RAISE, [[7, '12-15', at(13, 13, 13, 12)], [5, '12-15', at(13, 13, 12, 12)], [2, '12-15', at(13, 12, 12, 11)]]) });   // v0.69.3: down twice and now under the range
  await open(page, 'push-b', RAISE[1]);
  await take(page, 'Rebuild from 30 lb', '35');
  await expect(page.locator('#weight-input')).toHaveValue('30');   // 35 × 0.9 = 31.5, nearest 30
  await expect(page.locator('#reps-input')).toHaveValue('12');
});

test('stall: 17.5 lb drops to 15', async ({ page }) => {
  const at = (...reps) => reps.map(r => [17.5, r]);
  await seeded(page, { logs: history('push-b', ...RAISE, [[7, '12-15', at(13, 13, 13, 12)], [5, '12-15', at(13, 13, 12, 12)], [2, '12-15', at(13, 12, 12, 11)]]) });
  await open(page, 'push-b', RAISE[1]);
  await take(page, 'Rebuild from 15 lb', '17.5');
  await expect(page.locator('#weight-input')).toHaveValue('15');
});

test('stall: on kg the drop rounds to 2.5 kg', async ({ page }) => {
  await seeded(page, { logs: onRest(history('push-a', ...BENCH, [[7, '5', DOWN[0]], [5, '5', DOWN[1]], [2, '5', DOWN[2]]]), 'recommended'), settings: Object.assign({}, REC, { weightUnit: 'kg' }) });
  await open(page, 'push-a', BENCH[1]);
  await take(page, 'Rebuild from 75 kg', '83.9');   // 83.9 kg × 0.9 = 75.5, nearest 20 kg bar + 2.5 kg pairs is 75
  await expect(page.locator('#weight-input')).toHaveValue('75');
  await expect(page.locator('#prog-note')).toContainText('kg');
});

// ---- Rule 4: arm moves moved, and a workout in progress survives the update ----
test('arm fix: a Volume Push started before the update keeps its sets on the right moves', async ({ page }) => {
  // v0.52's Volume Push, Extended, in progress: the curls sat at rows 7 and 8.
  const old = ['pike-pushup', 'db-incline-press', 'cable-flyes', 'db-lateral-raise', 'tricep-pushdown', 'cable-oh-tricep-ext',
    'cable-curl-behind', 'ez-reverse-curl', 'back-extension', 'crunch-machine', 'cable-lateral-raise'];
  const log = { dayId: 'push-b', slotId: 'push-b', size: 'extended', date: ago(0),
    exercises: old.map(id => ({ id, name: id, target: '12-15', sets: [], completed: false })) };
  log.exercises[6].sets = [set(25, 12)];
  const active = { dayId: 'push-b', workoutPhase: 'overview', currentExerciseIndex: 0, currentSetIndex: 0, skippedExercises: [], activeWorkoutLog: log, workoutStartTime: Date.now() };
  await seeded(page, { raw: { forge_activeWorkout: JSON.stringify(active) } });
  await page.locator('.resume-card').click();
  await expect(page.locator('.workout-overview-list')).toBeVisible();
  const rows = page.locator('.wo-item');
  await expect(rows).toHaveCount(12);   // the warm-up row, then the 11 moves
  await expect(rows.nth(7)).toContainText('Behind-the-Body Cable Curl');
  await expect(rows.nth(9)).toContainText('Back Extension');
  // Log a set on Back Extension: it lands on back-extension, not the reverse curl.
  await rows.nth(9).click();
  await page.locator('#weight-input').fill('45');
  await page.locator('#reps-input').fill('12');
  await page.locator('button.save-set-btn', { hasText: 'Save set' }).click();
  await expect(page.locator('.set-indicator.done')).toHaveCount(1);
  const saved = await read(page, 'activeWorkout');
  const by = id => saved.activeWorkoutLog.exercises.find(e => e.id === id);
  expect(by('back-extension').sets).toHaveLength(1);
  expect(by('ez-reverse-curl').sets).toHaveLength(0);
  expect(by('cable-curl-behind').sets).toHaveLength(1);
  // Finish: the saved workout keeps every set on its own move.
  await page.locator('.back-btn').first().click();
  await page.locator('.ov-head .skip-btn', { hasText: 'End' }).click();
  await sayYes(page);
  await page.locator('.complete-btn').click();
  const done = (await read(page, 'logs'))['push-b'][0].exercises;
  expect(done.find(e => e.id === 'cable-curl-behind').sets.map(x => x.weight)).toEqual([25]);
  expect(done.find(e => e.id === 'back-extension').sets.map(x => x.reps)).toEqual([12]);
});

test('arm fix: Heavy Pull opens incline curls on what Heavy Push logged', async ({ page }) => {
  await seeded(page, { logs: history('push-a', 'incline-db-curl', 'Incline Dumbbell Curl', [[3, '10-12', [[25, 12], [25, 12], [25, 11]]]]) });
  await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('forge_settings')); s.workoutSize = 'extended'; localStorage.setItem('forge_settings', JSON.stringify(s)); });
  await page.reload();
  await expect(page.locator('#splash')).toHaveCount(0, { timeout: 10000 });
  await open(page, 'pull-a', 'Incline Dumbbell Curl');
  await expect(page.locator('#weight-input')).toHaveValue('25');
  // History from Heavy Push is still there.
  const logs = await read(page, 'logs');
  expect(logs['push-a'][0].exercises[0].id).toBe('incline-db-curl');
});

test('version line says v0.53 or later, and What\'s new from v0.52.1 shows the newest five releases', async ({ page }) => {
  const logs = history('push-a', ...BENCH, [[2, '5', [[185, 5]]]]);
  await seeded(page, { logs, raw: { forge_seenRelease: JSON.stringify('v0.52.1') } });
  // v0.53's notes ("Deload after a stall") fell out of the five-release window at v0.56.1.
  // v0.65, which asks for a view, stays on the card after that (v0.67.1): six.
  await expect(page.locator('.release-card .release-ver')).toHaveCount(6);
  await page.locator('#release-ack').click();
  await page.click('.nav-item[data-tab="settings"]');
  await folder(page, 'about');
  await expect(page.locator('#app-version')).toHaveText(/^FORGE v0\.(5[3-9]|[6-9]\d)/);   // v0.53 or later
});

// ---- Found by the Neon code review ----
test('stall: a 3-set day and a 4-set day of the same move compare per set, not in total', async ({ page }) => {
  const four = r => [[20, r], [20, r], [20, r], [20, r]];
  const logs = {
    'push-b': [entry('push-b', ago(9), [move(...RAISE, '12-15', four(13).map(([w, r]) => set(w, r)))]),
               entry('push-b', ago(2), [move(...RAISE, '12-15', four(13).map(([w, r]) => set(w, r)))])],
    'push-a': [entry('push-a', ago(5), [move(...RAISE, '12-15', [[20, 14], [20, 14], [20, 14]].map(([w, r]) => set(w, r)))])]
  };
  await seeded(page, { logs });
  await open(page, 'push-b', RAISE[1]);
  await expect(page.locator('#weight-input')).toHaveValue('20');   // 52, 42, 52 in total would have read as a stall
  await expect(page.locator('#prog-note')).toContainText('Beat it');
});

test('stall: warm-up sets at a lighter weight don\'t count', async ({ page }) => {
  const work = [[20, 12], [20, 12], [20, 12], [20, 12]];
  await seeded(page, { logs: history('push-b', ...RAISE, [
    [7, '12-15', [[10, 15], [10, 15], ...work]],   // two warm-ups: 30 extra reps
    [5, '12-15', [[20, 12], [20, 12], [20, 13], [20, 12]]],
    [2, '12-15', [[20, 12], [20, 13], [20, 13], [20, 12]]]
  ]) });
  await open(page, 'push-b', RAISE[1]);
  await expect(page.locator('#weight-input')).toHaveValue('20');
});

test('stall after time away (v0.55): a welcome, then the same rebuild offer, no time-off cut', async ({ page }) => {
  await seeded(page, { settings: REC, logs: onRest(history('push-a', ...BENCH, [[30, '5', DOWN[0]], [25, '5', DOWN[1]], [20, '5', DOWN[2]]]), 'recommended') });
  await page.locator('#welcome-go').click();
  await open(page, 'push-a', BENCH[1]);
  await take(page, 'Rebuild from 165 lb', '185');
  await expect(page.locator('#prog-note')).not.toContainText('days since');
});

test('stall: one session at the top after two flat ones is a gain, and not yet a step up (v0.55)', async ({ page }) => {
  const flat = [[185, 5], [185, 5], [185, 4], [185, 4]];
  await seeded(page, { logs: history('push-a', ...BENCH, [[7, '5', flat], [5, '5', flat], [2, '5', [[185, 5], [185, 5], [185, 5], [185, 5]]]]) });
  await open(page, 'push-a', BENCH[1]);
  await expect(page.locator('#weight-input')).toHaveValue('185');
  await expect(page.locator('#coach-overlay')).toHaveCount(0);
});

test('stall: logs from before v0.52 (no range saved) still count', async ({ page }) => {
  await seeded(page, { settings: REC, logs: onRest(history('push-a', ...BENCH, [[7, undefined, DOWN[0]], [5, undefined, DOWN[1]], [2, undefined, DOWN[2]]]), 'recommended') });
  await open(page, 'push-a', BENCH[1]);
  await take(page, 'Rebuild from 165 lb', '185');
});

test('stall: odd weights drop to the step mark just below (22 to 20, 11 kg to 10)', async ({ page }) => {
  const at = (w, ...reps) => reps.map(r => [w, r]);
  const fall = w => [[7, '12-15', at(w, 13, 13, 13, 13)], [5, '12-15', at(w, 13, 13, 13, 12)], [2, '12-15', at(w, 13, 13, 12, 11)]];
  await seeded(page, { logs: history('push-b', ...RAISE, fall(22)) });
  await open(page, 'push-b', RAISE[1]);
  await take(page, 'Rebuild from 20 lb', '22');
  await expect(page.locator('#weight-input')).toHaveValue('20');

  await seeded(page, { logs: history('push-b', ...RAISE, fall(11 * 2.20462262185)), settings: Object.assign({}, PPL, { weightUnit: 'kg' }) });
  await open(page, 'push-b', RAISE[1]);
  await take(page, 'Rebuild from 10 kg', '11');
  await expect(page.locator('#weight-input')).toHaveValue('10');
});

test('stall: bodyweight moves never deload', async ({ page }) => {
  const flat = [[190, 8], [190, 8], [190, 7]];
  await seeded(page, { logs: history('push-a', 'weighted-dips-a', 'Dips', [[7, '6-8', flat], [5, '6-8', flat], [2, '6-8', flat]]) });
  await open(page, 'push-a', 'Dips');
  // v0.55: these old sets are Free-scale (190 × 8), which the BW scale leaves out, so there may be no note at all.
  await expect(page.locator('#prog-note', { hasText: 'No gain' })).toHaveCount(0);
  await expect(page.locator('#coach-overlay')).toHaveCount(0);   // v0.55: and no rebuild offer either
});
