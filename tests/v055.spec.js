// v0.55: suggest-only coaching. No time-off cut, a welcome back on opening
// the app, last time's working weight, suggest-up (ACSM 2-for-2), suggest-down
// after a short first set, the stall as a suggestion, barbell plate math with
// a smallest-plate setting, dips and pull-ups on the same rules, and the Last
// time card's drop-set line. Backlog 1, 2, 3, 7, 8, 13, 16, 17.
const { test, expect } = require('./no-splash');
const folder = require('./folder.js');
const fs = require('fs');
const path = require('path');

const DAY = 86400000;
const ago = n => new Date(Date.now() - n * DAY).toISOString();
const PPL = { bodyWeight: 190, workoutSize: 'normal', weightUnit: 'lbs', sizeShift: 33, program: { id: 'ph-ppl' } };
const set = (w, r) => ({ weight: w, entered: w, reps: r, repsDisplay: String(r), display: `${w} × ${r}`, timestamp: 1 });
const dip = (add, r) => ({ weight: 190 + add, entered: add, reps: r, repsDisplay: String(r), display: add ? `BW+${add} × ${r}` : `BW × ${r}`, timestamp: 1 });
const entry = (dayId, at, exercises) => ({ dayId, slotId: dayId, size: 'normal', date: at, completedAt: at, durationMin: 60, exercises });
const move = (id, name, target, sets) => ({ id, name, completed: true, target, sets });
// Sessions of one move on one day, oldest first: [[daysAgo, target, [set, ...]], ...]
function history(dayId, id, name, sessions) {
  return { [dayId]: sessions.map(([n, target, sets]) => entry(dayId, ago(n), [move(id, name, target, sets)])) };
}
const sets = (w, reps) => reps.map(r => set(w, r));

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
async function open(page, dayId, name) {
  await page.evaluate(d => FORGE.pickDay(d), dayId);
  await page.locator('.start-btn').click();
  await page.locator('.start-confirm').click();
  await expect(page.locator('.workout-overview-list')).toBeVisible();
  await page.locator('.wo-item', { hasText: name }).click();
}
async function saveSet(page, reps, weight) {
  if (weight !== undefined) await page.locator('#weight-input').fill(String(weight));
  await page.locator('#reps-input').fill(String(reps));
  const done = await page.locator('.set-indicator.done').count();
  await page.locator('button.save-set-btn', { hasText: 'Save set' }).click();
  await expect(page.locator('.set-indicator.done')).toHaveCount(done + 1);
}
const BENCH = ['bb-flat-bench', 'Barbell Flat Bench Press'];
const CGB = ['cg-bench-press', 'Close-Grip Bench Press'];
const HAMMER = ['db-hammer-curls', 'Dumbbell Hammer Curls'];
const DIPS = ['weighted-dips-a', 'Dips'];

// ---- Backlog 1, 2, 13: Jonny's Dec 19 screenshot, and the welcome back ----
test('13: 65 x 8 four weeks ago opens on 65 x 8, after a welcome back that never counts the days', async ({ page }) => {
  await seeded(page, { logs: history('push-a', ...CGB, [[29, '8', sets(65, [8, 8, 8])]]) });
  const card = page.locator('#welcome-overlay');
  await expect(card).toBeVisible();
  await expect(card).toContainText('Coming back is the hardest rep there is, and you just did it.');
  await expect(card).toContainText('Up next');
  await expect(card).not.toContainText(/\d+\s*(days|weeks)/);
  await page.locator('#welcome-go').click();
  await expect(card).toHaveCount(0);
  await open(page, 'push-a', CGB[1]);
  await expect(page.locator('#weight-input')).toHaveValue('65');   // v0.53 opened this at 50
  await expect(page.locator('#reps-input')).toHaveValue('8');
  await expect(page.locator('#prog-note')).toContainText('Last time 65 lb × 8. Beat it');
});

test('13: the welcome back shows once per time away, not on every open', async ({ page }) => {
  await seeded(page, { logs: history('push-a', ...CGB, [[12, '8', sets(65, [8, 8, 8])]]) });
  await page.locator('#welcome-go').click();
  await page.reload();
  await expect(page.locator('#splash')).toHaveCount(0, { timeout: 10000 });
  await expect(page.locator('#welcome-overlay')).toHaveCount(0);
});

test('13: no welcome back after under ten days away, or on a fresh install', async ({ page }) => {
  await seeded(page, { logs: history('push-a', ...CGB, [[9, '8', sets(65, [8, 8, 8])]]) });
  await expect(page.locator('#welcome-overlay')).toHaveCount(0);
  await seeded(page, {});
  await expect(page.locator('#welcome-overlay')).toHaveCount(0);
});

test('13: the welcome back waits for What\'s new, then follows it', async ({ page }) => {
  await seeded(page, { logs: history('push-a', ...CGB, [[20, '8', sets(65, [8, 8, 8])]]), raw: { forge_seenRelease: JSON.stringify('v0.53') } });
  await expect(page.locator('#release-overlay')).toBeVisible();
  await expect(page.locator('#welcome-overlay')).toHaveCount(0);
  await page.locator('#release-ack').click();
  await expect(page.locator('#welcome-overlay')).toBeVisible();
});

// ---- Backlog 17: the working weight, not the tired drop set ----
test('17: 15, 15, 15 then a drop to 10 opens on 15, and the card reads 3×12 with the drop under it', async ({ page }) => {
  await seeded(page, { logs: history('pull-b', ...HAMMER, [[2, '12-15', [set(15, 12), set(15, 12), set(15, 12), set(10, 12)]]]) });
  await open(page, 'pull-b', HAMMER[1]);
  await expect(page.locator('#weight-input')).toHaveValue('15');
  const card = page.locator('.stat-card').first();
  await expect(card).toContainText('3×12');
  await expect(page.locator('#last-drop')).toHaveText('+ drop: 2×10 × 12');   // hammer curls are a dumbbell pair
});

test('17: warm-ups before the working sets are not drops', async ({ page }) => {
  await seeded(page, { logs: history('push-a', ...BENCH, [[2, '5', [set(95, 5), set(135, 5), set(185, 5), set(185, 5), set(185, 4)]]]) });
  await open(page, 'push-a', BENCH[1]);
  await expect(page.locator('#weight-input')).toHaveValue('185');
  await expect(page.locator('#last-drop')).toHaveCount(0);
});

// ---- Backlog 16: suggest up, 2-for-2, onto a loadable weight ----
test('16: two sessions of 65 x 8 on every set offer 75 lb (45 bar + 15 a side), and Stay keeps 65', async ({ page }) => {
  const top = sets(65, [8, 8, 8]);
  await seeded(page, { logs: history('push-a', ...CGB, [[5, '8', top], [2, '8', top]]) });
  await open(page, 'push-a', CGB[1]);
  await expect(page.locator('#coach-overlay')).toContainText('Two sessions in a row you hit all 8 reps on every set at 65 lb');
  await expect(page.locator('#coach-note')).toHaveText('75 lb is the bar plus 15 lb a side.');
  await expect(page.locator('#coach-yes')).toContainText('Go to 75 lb');
  await expect(page.locator('#weight-input')).toHaveValue('65');
  await page.locator('#coach-no').click();
  await expect(page.locator('#coach-overlay')).toHaveCount(0);
  await expect(page.locator('#weight-input')).toHaveValue('65');
  // Answered once: a later set or a reload doesn't ask again.
  await saveSet(page, 8);
  await page.reload();
  await expect(page.locator('#splash')).toHaveCount(0, { timeout: 10000 });
  await expect(page.locator('#coach-overlay')).toHaveCount(0);
});

test('16: an accepted step up survives a reload, and the choice is not saved into history', async ({ page }) => {
  const top = sets(185, [5, 5, 5, 5]);
  await seeded(page, { logs: history('push-a', ...BENCH, [[5, '5', top], [2, '5', top]]) });
  await open(page, 'push-a', BENCH[1]);
  await page.locator('#coach-yes').click();
  await expect(page.locator('#weight-input')).toHaveValue('195');
  await page.reload();
  await expect(page.locator('#splash')).toHaveCount(0, { timeout: 10000 });
  await page.locator('.resume-card').click();
  await page.waitForSelector('#weight-input, .workout-overview-list');
  if (!(await page.locator('#weight-input').count())) await page.locator('.wo-item', { hasText: BENCH[1] }).click();
  await expect(page.locator('#coach-overlay')).toHaveCount(0);   // answered: not asked again
  await expect(page.locator('#weight-input')).toHaveValue('195');
  await saveSet(page, 5);
  await page.evaluate(() => FORGE.completeWorkout());
  await page.locator('.complete-btn').click();
  const logs = await read(page, 'logs');
  const saved = logs['push-a'][logs['push-a'].length - 1].exercises.find(e => e.id === BENCH[0]);
  expect(saved.coach).toBeUndefined();
  expect(saved.coachDown).toBeUndefined();
  expect(saved.fewerSets).toBeUndefined();
});

test('16: the step up needs the program\'s sets at the top both times', async ({ page }) => {
  await seeded(page, { logs: history('push-a', ...BENCH, [[5, '5', sets(185, [5, 5, 5])], [2, '5', sets(185, [5, 5, 5, 5])]]) });
  await open(page, 'push-a', BENCH[1]);
  await expect(page.locator('#weight-input')).toHaveValue('185');
  await expect(page.locator('#coach-overlay')).toHaveCount(0);
});

// ---- Backlog 3: smallest plate ----
test('3: Settings has a smallest plate setting, 5 lb by default; 2.5 lb plates allow 190 and show in the calculator', async ({ page }) => {
  await seeded(page);
  await page.click('.nav-item[data-tab="settings"]');
  await folder(page, 'units');
  await expect(page.locator('#units-plate button.on')).toHaveText('5 lb');
  await expect(page.locator('#units-plate-help')).toContainText('10 lb');
  await page.locator('#units-plate button', { hasText: '2.5 lb' }).click();
  expect((await read(page, 'settings')).smallestPlate).toEqual({ lb: 2.5 });
  await expect(page.locator('#units-plate button.on')).toHaveText('2.5 lb');

  const top = sets(185, [5, 5, 5, 5]);
  await seeded(page, { logs: history('push-a', ...BENCH, [[5, '5', top], [2, '5', top]]), settings: Object.assign({}, PPL, { smallestPlate: { lb: 2.5 } }) });
  await open(page, 'push-a', BENCH[1]);
  await expect(page.locator('#coach-yes')).toContainText('Go to 190 lb');
  await page.locator('#coach-yes').click();
  await page.locator('.action-btn', { hasText: 'Plates' }).click();
  await expect(page.locator('.plate-btn', { hasText: /^2\.5$/ })).toHaveCount(1);
});

test('3: without 2.5s the calculator offers no 2.5 lb plate, and dumbbells still step 5 lb', async ({ page }) => {
  const top = sets(30, [15, 15, 15]);
  await seeded(page, { logs: history('pull-b', ...HAMMER, [[5, '12-15', top], [2, '12-15', top]]) });
  await open(page, 'pull-b', HAMMER[1]);
  await expect(page.locator('#coach-yes')).toContainText('Go to 35 lb');
  await page.locator('#coach-no').click();
  await seeded(page, { logs: history('push-a', ...BENCH, [[2, '5', sets(185, [5, 5, 4, 4])]]) });
  await open(page, 'push-a', BENCH[1]);
  await page.locator('.action-btn', { hasText: 'Plates' }).click();
  await expect(page.locator('.plate-btn', { hasText: /^2\.5$/ })).toHaveCount(0);
});

// ---- Backlog 13: suggest down after a short first set ----
test('13: two short sets offer lighter, one less set or the plan; Drop to opens set 3 lighter', async ({ page }) => {
  await seeded(page, { logs: history('push-a', ...BENCH, [[2, '5', sets(185, [5, 5, 5, 4])]]) });
  await open(page, 'push-a', BENCH[1]);
  await saveSet(page, 3);
  await saveSet(page, 3);
  const pop = page.locator('#coach-down-overlay');
  await expect(pop).toContainText('3 reps on both sets at 185 lb');
  await expect(page.locator('#coach-down-lighter')).toContainText('Drop to 175 lb');   // the loadable weight below 185
  await expect(page.locator('#coach-down-sets')).toContainText('Do 3 sets, not 4');
  await expect(page.locator('#coach-down-reps')).toHaveCount(0);   // aiming for 5 is the plan itself
  await expect(page.locator('#coach-down-keep')).toHaveText('Keep 185 lb × 5');
  await expect(page.locator('#weight-input')).toHaveValue('185');   // nothing changed yet
  await page.locator('#coach-down-lighter').click();
  await expect(pop).toHaveCount(0);
  await expect(page.locator('#weight-input')).toHaveValue('175');
  await expect(page.locator('#reps-input')).toHaveValue('5');
});

test('13: Keep the plan changes nothing; one less set takes a slot off today only', async ({ page }) => {
  await seeded(page, { logs: history('push-a', ...BENCH, [[2, '5', sets(185, [5, 5, 5, 4])]]) });
  await open(page, 'push-a', BENCH[1]);
  await saveSet(page, 3);
  await saveSet(page, 3);
  await page.locator('#coach-down-keep').click();
  await expect(page.locator('#weight-input')).toHaveValue('185');
  await expect(page.locator('.save-sub')).toHaveText('3 / 4');

  await seeded(page, { logs: history('push-a', ...BENCH, [[2, '5', sets(185, [5, 5, 5, 4])]]) });
  await open(page, 'push-a', BENCH[1]);
  await saveSet(page, 3);
  await saveSet(page, 3);
  await page.locator('#coach-down-sets').click();
  await expect(page.locator('.save-sub')).toHaveText('3 / 3');
});

test('13: fewer reps aims for the bottom of the range', async ({ page }) => {
  await seeded(page, { logs: history('pull-b', ...HAMMER, [[2, '12-15', sets(30, [14, 14, 13])]]) });
  await open(page, 'pull-b', HAMMER[1]);
  await expect(page.locator('#reps-input')).toHaveValue('14');
  await saveSet(page, 10);
  await saveSet(page, 10);
  await expect(page.locator('#coach-down-reps')).toContainText('Aim for 12 reps');
  await expect(page.locator('#coach-down-lighter')).toContainText('lighter dumbbells');
  await expect(page.locator('#coach-down-sets')).toHaveCount(0);   // v0.66.2: two are done, so "2 sets, not 3" says nothing
  await page.locator('#coach-down-reps').click();
  await expect(page.locator('#reps-input')).toHaveValue('12');
  await expect(page.locator('#weight-input')).toHaveValue('30');
});

test('13: no pop-up when the first set hits the plan, or when it went heavier and missed', async ({ page }) => {
  await seeded(page, { logs: history('push-a', ...BENCH, [[2, '5', sets(185, [5, 5, 5, 4])]]) });
  await open(page, 'push-a', BENCH[1]);
  await saveSet(page, 5);
  await expect(page.locator('#coach-down-overlay')).toHaveCount(0);

  await seeded(page, { logs: history('push-a', ...BENCH, [[2, '5', sets(185, [5, 5, 5, 4])]]) });
  await open(page, 'push-a', BENCH[1]);
  await saveSet(page, 3, 205);
  await expect(page.locator('#coach-down-overlay')).toHaveCount(0);
});

// ---- Backlog 8: dips and pull-ups ----
test('8: dips at BW+25 on every set, twice, offer BW+30', async ({ page }) => {
  const top = [dip(25, 8), dip(25, 8), dip(25, 8)];
  await seeded(page, { logs: history('push-a', ...DIPS, [[5, '6-8', top], [2, '6-8', top]]) });
  await open(page, 'push-a', DIPS[1]);
  await expect(page.locator('#weight-input')).toHaveValue('25');
  await expect(page.locator('#coach-yes')).toContainText('Go to BW+30 lb');
  await page.locator('#coach-yes').click();
  await expect(page.locator('#weight-input')).toHaveValue('30');
  await expect(page.locator('#bw-readout')).toContainText('BW + 30');
});

// Jonny, Dec 19: one more rep, "unless it's on a split day where added weight
// makes more sense". Heavy Push runs dips at 6-8, a strength range: add weight.
test('8: dips at body weight on every set twice, on Heavy Push at 6-8, offer added weight', async ({ page }) => {
  const top = [dip(0, 8), dip(0, 8), dip(0, 8)];
  await seeded(page, { logs: history('push-a', ...DIPS, [[5, '6-8', top], [2, '6-8', top]]) });
  await open(page, 'push-a', DIPS[1]);
  await expect(page.locator('#coach-overlay')).toContainText('On a strength day, the next step is a little weight');
  await expect(page.locator('#coach-yes')).toContainText('Add 5 lb');
  await expect(page.locator('#coach-no')).toHaveText('Stay at bodyweight');
  await page.locator('#coach-yes').click();
  await expect(page.locator('#weight-input')).toHaveValue('5');
  await expect(page.locator('#bw-readout')).toContainText('BW + 5');
});

test('8: on a higher range, dips at body weight offer one more rep instead', async ({ page }) => {
  // The same move on a day that runs it at 10-12 (set by hand here).
  const top = [dip(0, 12), dip(0, 12), dip(0, 12)];
  await seeded(page, { logs: history('push-a', ...DIPS, [[5, '10-12', top], [2, '10-12', top]]) });
  await page.evaluate(() => { FORGE_DATA.workouts['push-a'].exercises.find(e => e.id === 'weighted-dips-a').reps = '10-12'; });
  await open(page, 'push-a', DIPS[1]);
  await expect(page.locator('#coach-overlay')).toContainText('Time for one more rep');
  await expect(page.locator('#coach-no')).toHaveText('Stay at 12');
  await page.locator('#coach-yes').click();
  await expect(page.locator('#reps-input')).toHaveValue('13');
});

test('8: two short sets of weighted dips offer less added weight', async ({ page }) => {
  await seeded(page, { logs: history('push-a', ...DIPS, [[2, '6-8', [dip(25, 8), dip(25, 7), dip(25, 7)]]]) });
  await open(page, 'push-a', DIPS[1]);
  await saveSet(page, 4);
  await saveSet(page, 4);
  await expect(page.locator('#coach-down-lighter')).toContainText('Drop to BW+20 lb');
  await page.locator('#coach-down-lighter').click();
  await expect(page.locator('#weight-input')).toHaveValue('20');
});

// ---- Found by the Neon code review ----
test('Neon: every set at the top of the range is no plateau, even short of the program\'s sets', async ({ page }) => {
  const three = sets(185, [5, 5, 5]);
  await seeded(page, { logs: history('push-a', ...BENCH, [[7, '5', three], [5, '5', three], [2, '5', three]]) });
  await open(page, 'push-a', BENCH[1]);
  // v0.66.2: three steady sessions in range get the nudge up, and no rep is left to add.
  await expect(page.locator('#coach-overlay')).toContainText('You own this weight');
  await expect(page.locator('#coach-yes')).toContainText('Go to 195 lb');
  await expect(page.locator('#coach-weight')).toHaveCount(0);
  await page.locator('#coach-no').click();
  await expect(page.locator('#weight-input')).toHaveValue('185');
});

test('Neon: with 10 lb as the smallest plate, the calculator loads 105 as 45 + 15 + 15', async ({ page }) => {
  const top = sets(95, [5, 5, 5, 5]);
  await seeded(page, { logs: history('push-a', ...BENCH, [[5, '5', top], [2, '5', top]]), settings: Object.assign({}, PPL, { smallestPlate: { lb: 10 } }) });
  await open(page, 'push-a', BENCH[1]);
  await expect(page.locator('#coach-yes')).toContainText('Go to 105 lb');   // the bar plus pairs of 10: 85, 105
  await page.locator('#coach-yes').click();
  await page.locator('.action-btn', { hasText: 'Plates' }).click();
  await expect(page.locator('.plate-total')).toContainText('105');
  await expect(page.locator('.plate-miss')).toHaveCount(0);
});

test('Neon: a fresh phone\'s About you opens with body weight empty, not 180', async ({ page }) => {
  await page.goto('/seed.html');
  await page.evaluate(() => localStorage.clear());
  await page.goto('/index.html');
  await expect(page.locator('#splash')).toHaveCount(0, { timeout: 10000 });
  await page.locator('#view-go').click();   // v0.65: Pick your view comes first
  await page.getByRole('button', { name: 'Male', exact: true }).click();
  await expect(page.locator('#quiz-bw')).toHaveValue('');
});

test('Neon: dips at body weight keep climbing reps (13 after 13, 13 offers 14)', async ({ page }) => {
  const at = r => [dip(0, r), dip(0, r), dip(0, r)];
  await seeded(page, { logs: history('push-a', ...DIPS, [[7, '10-12', at(12)], [5, '10-12', at(13)], [2, '10-12', at(13)]]) });
  await page.evaluate(() => { FORGE_DATA.workouts['push-a'].exercises.find(e => e.id === 'weighted-dips-a').reps = '10-12'; });
  await open(page, 'push-a', DIPS[1]);
  await expect(page.locator('#coach-yes')).toContainText('Aim for 14 reps');
  await page.locator('#coach-no').click();
  await expect(page.locator('#reps-input')).toHaveValue('13');   // not clamped back to 12
});

test('the privacy list names age now that the app stores it', async ({ page }) => {
  await seeded(page);
  await page.click('.nav-item[data-tab="settings"]');
  await folder(page, 'about');
  await page.locator('#legal-link').click();
  await expect(page.locator('#legal-sheet')).toContainText('your age and body weight');
});

// ---- v0.55.1: Jonny's phone check ----
// A record already on the phone, as there would be after a real 185 x 5, so
// the 185 x 3 after a warm-up isn't a new record (a record skips the pop-up).
const BENCH_PR = JSON.stringify({ 'bb-flat-bench': { name: 'Barbell Flat Bench Press', mode: 'weight', weight: 185, entered: 185, weightMode: 'free', reps: 5, e1rm: 216, date: ago(2), prVersion: 3 } });
test('v0.55.1: a lighter first set is a warm-up and asks nothing; the first two sets at the planned weight are checked', async ({ page }) => {
  await seeded(page, { logs: history('push-a', ...BENCH, [[2, '5', sets(185, [5, 5, 5, 4])]]), raw: { forge_prs: BENCH_PR } });
  await open(page, 'push-a', BENCH[1]);
  await saveSet(page, 3, 135);   // Jonny's case: lighter weight and fewer reps
  await expect(page.locator('#coach-down-overlay')).toHaveCount(0);
  // The first two working sets (at the planned weight) are the ones checked.
  await saveSet(page, 3, 185);
  await expect(page.locator('#coach-down-overlay')).toHaveCount(0);
  await saveSet(page, 3, 185);
  await expect(page.locator('#coach-down-overlay')).toContainText('3 reps on both sets at 185 lb');
  await page.locator('#coach-down-lighter').click();
  await expect(page.locator('#weight-input')).toHaveValue('175');   // the set after it opens lighter
  // Past the second working set, nothing asks again.
  await saveSet(page, 2, 175);
  await expect(page.locator('#coach-down-overlay')).toHaveCount(0);
});

test('v0.55.1: once a working set has passed, a later short set asks nothing', async ({ page }) => {
  await seeded(page, { logs: history('push-a', ...BENCH, [[2, '5', sets(185, [5, 5, 5, 4])]]) });
  await open(page, 'push-a', BENCH[1]);
  await saveSet(page, 5, 185);
  await saveSet(page, 3, 185);
  await expect(page.locator('#coach-down-overlay')).toHaveCount(0);
});

test('v0.55.1: less than one plate step lighter still counts as the planned weight', async ({ page }) => {
  // A typed 180 on a 185 plan is under one 10 lb barbell step: it asks.
  await seeded(page, { logs: history('push-a', ...BENCH, [[2, '5', sets(185, [5, 5, 5, 4])]]) });
  await open(page, 'push-a', BENCH[1]);
  await saveSet(page, 3, 180);
  await saveSet(page, 3, 180);
  await expect(page.locator('#coach-down-overlay')).toBeVisible();
  // One full step lighter (175) is a warm-up.
  await seeded(page, { logs: history('push-a', ...BENCH, [[2, '5', sets(185, [5, 5, 5, 4])]]) });
  await open(page, 'push-a', BENCH[1]);
  await saveSet(page, 3, 175);
  await saveSet(page, 3, 175);
  await expect(page.locator('#coach-down-overlay')).toHaveCount(0);
});

test('v0.55.1: a lighter warm-up set on dumbbells asks nothing; the planned weight short still asks', async ({ page }) => {
  await seeded(page, { logs: history('pull-b', ...HAMMER, [[2, '12-15', sets(30, [14, 14, 13])]]) });
  await open(page, 'pull-b', HAMMER[1]);
  await saveSet(page, 10, 25);
  await saveSet(page, 10, 25);
  await expect(page.locator('#coach-down-overlay')).toHaveCount(0);
  await seeded(page, { logs: history('pull-b', ...HAMMER, [[2, '12-15', sets(30, [14, 14, 13])]]) });
  await open(page, 'pull-b', HAMMER[1]);
  await saveSet(page, 10, 30);
  await saveSet(page, 10, 30);
  await expect(page.locator('#coach-down-overlay')).toBeVisible();
});

test('v0.55.1: tapping a smallest plate leaves Settings where it was, and keeps a typed age', async ({ page }) => {
  await seeded(page);
  await page.click('.nav-item[data-tab="settings"]');
  await folder(page, 'you');
  await page.locator('#settings-age').fill('47');   // typed, not saved yet
  await folder(page, 'units');
  const btn = page.locator('#units-plate button', { hasText: '2.5 lb' });
  await btn.scrollIntoViewIfNeeded();
  const where = () => page.evaluate(() => [document.getElementById('main-content').scrollTop, window.scrollY]);
  const before = await where();
  const y = (await btn.boundingBox()).y;
  await btn.click();
  await folder(page, 'units');
  await expect(page.locator('#units-plate button.on')).toHaveText('2.5 lb');
  expect(await where()).toEqual(before);
  expect(Math.abs((await btn.boundingBox()).y - y)).toBeLessThan(2);
  await expect(page.locator('#units-plate-help')).toContainText('5 lb');
  await folder(page, 'you');
  await expect(page.locator('#settings-age')).toHaveValue('47');
  expect((await read(page, 'settings')).smallestPlate).toEqual({ lb: 2.5 });
});

test('v0.55.1: switching lb and kg also stays where it was', async ({ page }) => {
  await seeded(page);
  await page.click('.nav-item[data-tab="settings"]');
  await folder(page, 'units');
  const kg = page.locator('#units-weight button', { hasText: /^kg$/ });
  await kg.scrollIntoViewIfNeeded();
  const y = (await kg.boundingBox()).y;
  await kg.click();
  await folder(page, 'units');
  await expect(page.locator('#units-plate button.on')).toHaveText('2.5 kg');
  expect(Math.abs((await page.locator('#units-weight button', { hasText: /^kg$/ }).boundingBox()).y - y)).toBeLessThan(2);
});

// ---- Wording rules ----
test('no em dashes in the coaching words or the v0.55 notes', () => {
  const text = fs.readFileSync(path.join(__dirname, '..', 'js', 'coach-text.js'), 'utf8');
  expect(text).not.toMatch(/\u2014|\\u2014/);
  const app = fs.readFileSync(path.join(__dirname, '..', 'js', 'app.js'), 'utf8');
  const notes = app.slice(app.indexOf("{ id: 'v0.55', "), app.indexOf("{ id: 'v0.5", app.indexOf("{ id: 'v0.55', ") + 5));
  expect(notes.length).toBeGreaterThan(100);
  expect(notes).not.toMatch(/\u2014|\\u2014/);
});
