// v0.69.3: a fix release (Jonny, Dec 28, "all 5"), from an outside review.
//   1. Undo last restore can't take newer workouts with it.
//   2. Two open copies of FORGE can't erase or roll back a workout.
//   3. The first time back after time away never asks for more weight.
//   4. The plateau pop-up stays quiet while every set is in range, and never
//      offers a drop of more than 15%.
//   5. A barbell move under the bar's own weight moves 5 lb (2.5 kg) at a time.
// Where it says "copies", two pages of one browser share the storage, the way the
// installed app and a tab do on Android. No test here is a real phone.
const { test, expect } = require('./no-splash');
const { sayYes, sayOK } = require('./ask');

const DAY = 86400000;
const ago = n => new Date(Date.now() - n * DAY).toISOString();
const PPL = { bodyWeight: 190, bwSet: true, workoutSize: 'extended', weightUnit: 'lbs', sizeShift: 33, restPreset: 'recommended', program: { id: 'ph-ppl' } };
const ARNOLD = { program: { id: 'arnold', goal: 'general', days: 6 } };   // a preset: other reps, other days
const KG = 2.20462262185;
const set = (w, r) => ({ weight: w, entered: w, reps: r, repsDisplay: String(r), display: `${w} × ${r}`, timestamp: 1 });
const bw = (add, r) => ({ weight: 190 + add, entered: Math.abs(add), reps: r, repsDisplay: String(r), display: `BW${add > 0 ? '+' + add : ''} × ${r}`, timestamp: 1 });
const BENCH = ['push-a', 'bb-flat-bench', '5'], DIPS = ['push-a', 'weighted-dips-a', '6-8'], PRESS = ['push-a', 'bb-overhead-press', '5'];
const RAISE = ['push-b', 'db-lateral-raise', '12-15'], HAMMER = ['pull-b', 'db-hammer-curls', '12-15'];
const WRIST = ['pull-b', 'wrist-curl', '15-20'], CURL = ['pull-a', 'bb-curls', '12-15'];
const ARN_BENCH = ['arn-chest-back', 'bb-flat-bench', '8-10'];
// Sessions of one move: [daysAgo, weight, [reps, ...], anything else kept on the move]
const logsOf = ([day, id, target], ...list) => ({ [day]: list.map(([n, w, reps, extra]) => ({
  dayId: day, slotId: day, size: 'normal', date: ago(n), completedAt: ago(n), durationMin: 60, rest: 'recommended',
  exercises: [Object.assign({ id, name: id, completed: true, target, sets: reps.map(r => typeof r === 'object' ? r : set(w, r)) }, extra)] })) });
const other = n => ({ dayId: 'legs-a', slotId: 'legs-a', size: 'normal', date: ago(n), completedAt: ago(n), durationMin: 40, rest: 'recommended',
  exercises: [{ id: 'leg-press', name: 'Leg Press', completed: true, target: '8', sets: [set(200, 8)] }] });

// Records nothing here beats, so no celebration covers the buttons.
const PRS = Object.fromEntries(['bb-flat-bench', 'bb-overhead-press', 'db-lateral-raise', 'bb-curls'].map(id => [id, { name: id, mode: 'weight', weight: 900, entered: 900, reps: 1, weightMode: 'free', date: ago(90), prVersion: 2, perHand: id === 'db-lateral-raise' }]));

const ready = page => expect(page.locator('#splash')).toHaveCount(0, { timeout: 10000 });
async function openApp(page) {
  await page.goto('/index.html');
  await ready(page);
  if (await page.locator('#welcome-go').count()) await page.locator('#welcome-go').click();
  await expect(page.locator('#welcome-overlay')).toHaveCount(0);
}
async function seeded(page, logs, settings, raw) {
  await page.goto('/seed.html');
  await page.evaluate(([l, s, r]) => {
    localStorage.clear();
    const put = (k, v) => localStorage.setItem('forge_' + k, JSON.stringify(v));
    put('logs', l); put('settings', s); put('seenRelease', 'v9.99'); put('lastBackup', new Date().toISOString());
    Object.keys(r).forEach(k => put(k, r[k]));
  }, [logs || {}, Object.assign({}, PPL, settings), Object.assign({ prs: PRS }, raw)]);
  await openApp(page);
}
async function open(page, [dayId, id]) {
  await page.evaluate(d => { FORGE.pickDay(d); FORGE.startWorkout(); }, dayId);
  await page.locator(`.wo-item[data-key="${id}"]`).click();
  await expect(page.locator('.exercise-name')).toBeVisible();
}
const read = (page, k) => page.evaluate(k => JSON.parse(localStorage.getItem('forge_' + k)), k);
const put = (page, k, v) => page.evaluate(([k, v]) => { if (v === null) localStorage.removeItem('forge_' + k); else localStorage.setItem('forge_' + k, JSON.stringify(v)); }, [k, v]);
const doneSets = page => page.locator('.set-indicator.done');
async function saveSet(page, weight, reps) {
  await page.locator('#weight-input').fill(String(weight));
  await page.locator('#reps-input').fill(String(reps));
  const n = await doneSets(page).count();
  await page.locator('button.save-set-btn', { hasText: 'Save set' }).click();
  await expect(doneSets(page)).toHaveCount(n + 1);
}
async function end(page) {
  await page.locator('.back-btn').first().click();
  await page.locator('.ov-head .skip-btn', { hasText: 'End' }).click();
  await sayYes(page);
  await expect(page.locator('.recap')).toBeVisible();
}
const settingsTab = page => page.locator('.nav-item[data-tab="settings"]').click();
const coach = page => page.locator('#coach-overlay');
const count = logs => Object.values(logs).reduce((n, l) => n + l.length, 0);

// ---- 1. Undo last restore ----
const BACKUP = { logs: logsOf(BENCH, [20, 135, [5, 5, 5, 5]], [15, 135, [5, 5, 5, 5]]), settings: PPL };
async function restore(page) {
  await settingsTab(page);
  await page.setInputFiles('#import-file', { name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(BACKUP)) });
  await sayYes(page);
  await sayOK(page);
}

for (const [what, settings, move] of [['PH-PPL', {}, BENCH], ['a preset', ARNOLD, ARN_BENCH]]) {
  test(`1: on ${what}, a workout finished after a restore takes the Undo away and stays`, async ({ page }) => {
    await seeded(page, logsOf(PRESS, [3, 95, [5, 5, 5, 5]]), settings);
    await restore(page);
    await settingsTab(page);
    await expect(page.locator('#undo-restore')).toBeVisible();
    await expect(page.locator('#set-data')).toContainText('It goes away once you finish a workout.');
    await page.locator('.nav-item[data-tab="home"]').click();
    await open(page, move);
    if (await page.locator('#coach-no').count()) await page.locator('#coach-no').click();
    await saveSet(page, 140, 5);
    await end(page);
    await page.locator('.complete-btn').click();
    await settingsTab(page);
    await expect(page.locator('#undo-restore')).toHaveCount(0);
    expect(await read(page, 'preRestore')).toBeNull();
    await page.evaluate(() => FORGE.undoRestore());   // even asked for by a screen drawn earlier
    await expect(page.locator('#ask-overlay')).toHaveCount(0);
    expect(count(await read(page, 'logs'))).toBe(3);
  });
}

test('1: with nothing finished since, Undo still puts back what was there', async ({ page }) => {
  await seeded(page, logsOf(PRESS, [3, 95, [5, 5, 5, 5]]));
  await restore(page);
  await settingsTab(page);
  await page.locator('#undo-restore').click();
  await sayYes(page);
  await sayOK(page);
  const logs = await read(page, 'logs');
  expect(count(logs)).toBe(1);
  expect(logs['push-a'][0].exercises[0].id).toBe('bb-overhead-press');
});

test('1: a phone that trained after a restore on an older FORGE has no Undo either', async ({ page }) => {
  const snap = { takenAt: ago(10), logs: {}, prs: null, settings: PPL, completedDays: [], notes: null, dayOrder: null };
  await seeded(page, logsOf(BENCH, [20, 135, [5]], [4, 140, [5]]), {}, { preRestore: snap });
  await settingsTab(page);
  await expect(page.locator('#set-data')).toBeVisible();
  await expect(page.locator('#undo-restore')).toHaveCount(0);
  await seeded(page, logsOf(BENCH, [20, 135, [5]], [14, 140, [5]]), {}, { preRestore: snap });
  await settingsTab(page);
  await expect(page.locator('#undo-restore')).toBeVisible();
});

test('1: after a restore that broke halfway, the copy stays and Undo keeps the workouts since', async ({ page }) => {
  const mine = logsOf(PRESS, [30, 95, [5, 5]], [25, 95, [5, 5]]);
  const snap = { takenAt: ago(10), logs: mine, prs: null, settings: PPL, completedDays: [], notes: null, dayOrder: null, unfinished: true };
  await seeded(page, logsOf(BENCH, [20, 135, [5]]), {}, { preRestore: snap, prs: {} });
  await open(page, BENCH);
  await saveSet(page, 225, 5);
  await end(page);
  await page.locator('.complete-btn').click();
  await settingsTab(page);
  await page.locator('#undo-restore').click();
  await sayYes(page);
  await sayOK(page);
  const logs = await read(page, 'logs');
  expect(logs['push-a'].map(e => e.exercises.find(x => x.sets.length).id)).toEqual(['bb-overhead-press', 'bb-overhead-press', 'bb-flat-bench']);
  expect((await read(page, 'prs'))['bb-flat-bench'].weight).toBe(225);
  expect(await read(page, 'completedDays')).toHaveLength(3);
});

// ---- 2. Two open copies of FORGE ----
const look = (page, how) => page.evaluate(how => {
  Object.defineProperty(document, 'visibilityState', { value: how, configurable: true });
  document.dispatchEvent(new Event('visibilitychange'));
}, how);
const hide = page => look(page, 'hidden');
const mark = page => page.evaluate(() => { window.__same = true; });
const same = page => page.evaluate(() => window.__same === true);
// Brings a copy to the front, and waits for it to have opened afresh.
async function showNew(page) {
  await mark(page);
  await page.evaluate(() => { setTimeout(() => {
    Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  }, 0); });
  await afresh(page);
}
async function afresh(page) {
  await expect.poll(() => same(page).catch(() => true)).toBe(false);
  await ready(page);
}
const benchSets = async page => (await read(page, 'activeWorkout')).activeWorkoutLog.exercises.find(e => e.id === 'bb-flat-bench').sets.map(s => s.entered);
async function second(context) {
  const b = await context.newPage();
  await b.addInitScript(() => { window.confirm = () => false; window.alert = () => {}; });
  await openApp(b);
  return b;
}

test('2, copies: one sitting on Home never erases the workout in the other, and shows it when opened', async ({ page, context }) => {
  await seeded(page);
  const b = await second(context);
  await open(page, BENCH);
  await saveSet(page, 135, 5);
  await saveSet(page, 185, 5);
  await hide(page);
  await hide(b);   // looked at, then left
  expect(await benchSets(page)).toEqual([135, 185]);
  await showNew(b);
  await b.locator('.resume-card').click();
  await expect(b.locator('#main-content')).toContainText('Barbell Flat Bench Press');
  expect(await benchSets(b)).toEqual([135, 185]);
});

test('2, copies: one opened after set 1 can\'t put its older version back', async ({ page, context }) => {
  await seeded(page);
  await open(page, BENCH);
  await saveSet(page, 135, 5);
  const b = await second(context);
  await hide(b);
  await saveSet(page, 185, 5);
  await saveSet(page, 195, 5);
  await hide(b);
  expect(await benchSets(page)).toEqual([135, 185, 195]);
  // Back in the first copy nothing changed, so it doesn't open again.
  await mark(page);
  await hide(page);
  await look(page, 'visible');
  await expect(doneSets(page)).toHaveCount(3);
  expect(await same(page)).toBe(true);
  // And the second carries on from set 3, with the first then following it.
  await showNew(b);
  await expect(b.locator('.resume-card')).toBeVisible();
  await b.evaluate(() => { FORGE.resumeWorkout(); if (!document.querySelector('.exercise-name')) FORGE.goToExercise(1); });
  await expect(doneSets(b)).toHaveCount(3);
  await saveSet(b, 205, 5);
  await hide(b);
  await hide(page);
  expect(await benchSets(page)).toEqual([135, 185, 195, 205]);
  await showNew(page);
  expect(await benchSets(page)).toEqual([135, 185, 195, 205]);
});

test('2: a phone that opens FORGE and leaves before it is ready keeps the workout', async ({ page }) => {
  await seeded(page);
  await open(page, BENCH);
  await saveSet(page, 135, 5);
  await page.addInitScript(() => document.addEventListener('DOMContentLoaded', () => {
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
    delete document.visibilityState;
  }));
  await openApp(page);
  await expect(page.locator('.resume-card')).toBeVisible();
  expect(await benchSets(page)).toEqual([135]);
});

test('2, copies: going back and forth with nothing new opens neither again', async ({ page, context }) => {
  await seeded(page);
  await open(page, BENCH);
  await saveSet(page, 135, 5);
  await hide(page);
  const b = await second(context);
  await mark(page); await mark(b);
  for (let i = 0; i < 2; i++) { await hide(b); await look(page, 'visible'); await hide(page); await look(b, 'visible'); }
  await page.waitForTimeout(100);
  expect([await same(page), await same(b)]).toEqual([true, true]);
  expect(await benchSets(page)).toEqual([135]);
});

test('2, copies: side by side, a tap on an old screen does nothing but bring the new one', async ({ page, context }) => {
  await seeded(page);
  await open(page, BENCH);
  await saveSet(page, 135, 5);
  const b = await second(context);
  await b.locator('.resume-card').click();
  await b.evaluate(() => { if (!document.querySelector('.exercise-name')) FORGE.goToExercise(1); });
  await saveSet(page, 185, 5);
  await mark(b);
  await b.locator('button.save-set-btn', { hasText: 'Save set' }).click();
  await afresh(b);
  expect(await benchSets(b)).toEqual([135, 185]);
});

test('2, copies: finished in one, it doesn\'t come back as open from the other', async ({ page, context }) => {
  await seeded(page);
  await open(page, BENCH);
  await saveSet(page, 135, 5);
  const b = await second(context);
  await expect(b.locator('.resume-card')).toBeVisible();
  await end(page);
  await hide(b);
  expect(await read(page, 'activeWorkout')).toBeNull();
  await showNew(b);
  await expect(b.locator('.resume-card')).toHaveCount(0);
  expect(count(await read(b, 'logs'))).toBe(1);
});

test('2, copies: thrown away in one, or everything erased, the other lets go of it too', async ({ page, context }) => {
  await seeded(page);
  await open(page, BENCH);
  await saveSet(page, 135, 5);
  const b = await second(context);
  await page.evaluate(() => FORGE.clearToday());
  await sayYes(page);
  await hide(b);
  expect(await read(page, 'activeWorkout')).toBeNull();
  await showNew(b);
  await expect(b.locator('.resume-card')).toHaveCount(0);
  await open(b, BENCH);
  await saveSet(b, 140, 5);
  await hide(b);
  await showNew(page);
  await page.evaluate(() => FORGE.clearData());
  await page.locator('#ask-yes').click();
  await expect(page.locator('#ask-overlay-title')).toHaveText('Really?');
  await sayYes(page);
  await expect.poll(() => read(page, 'logs')).toBeNull();
  await hide(b);
  expect(await read(page, 'activeWorkout')).toBeNull();
});

test('2, copies: a switch to kg in one isn\'t undone by Save settings in the other', async ({ page, context }) => {
  await seeded(page);
  const b = await second(context);
  await settingsTab(b);
  await page.evaluate(() => FORGE.setUnits('weight', 'kg'));
  await mark(b);
  await b.evaluate(() => { setTimeout(() => document.querySelector('.nav-item[data-tab="settings"]').click(), 0); });
  await afresh(b);
  await settingsTab(b);
  await b.evaluate(() => FORGE.saveSettings());
  await sayYes(b);
  const s = await read(b, 'settings');
  expect(s.weightUnit).toBe('kg');
  expect(s.bodyWeight).toBe(190);
});

test('2: a FORGE from before this fix, still open in another tab, can\'t clear or roll back this one', async ({ page }) => {
  await seeded(page);
  await open(page, BENCH);
  await saveSet(page, 135, 5);
  const { saved, ...old } = await read(page, 'activeWorkout');   // the older FORGE writes no mark
  expect(saved).toBeGreaterThan(0);
  await saveSet(page, 185, 5);
  await mark(page);
  await put(page, 'activeWorkout', null);
  await look(page, 'visible');
  expect(await benchSets(page)).toEqual([135, 185]);
  await put(page, 'activeWorkout', old);
  await look(page, 'visible');
  expect(await benchSets(page)).toEqual([135, 185]);
  expect(await same(page)).toBe(true);
});

test('2: sets a full phone couldn\'t save are never dropped for the other copy\'s version', async ({ page }) => {
  await seeded(page);
  await open(page, BENCH);
  await saveSet(page, 135, 5);
  const theirs = await read(page, 'activeWorkout');
  await page.evaluate(() => {
    const real = Storage.prototype.setItem;
    window.__put = (k, v) => real.call(localStorage, k, v);
    Storage.prototype.setItem = function () { throw new Error('QuotaExceededError'); };
  });
  await saveSet(page, 185, 5);
  await expect(page.locator('#full-warning')).toBeVisible();
  await mark(page);
  theirs.saved = Date.now() + 5000;
  await page.evaluate(t => window.__put('forge_activeWorkout', JSON.stringify(t)), theirs);
  await look(page, 'visible');
  await page.waitForTimeout(100);
  expect(await same(page)).toBe(true);
  await expect(doneSets(page)).toHaveCount(2);
});

// A finished workout that sits in the storage as open: { log entry, open copy }.
async function zombie(page, later) {
  const start = Date.now() - 3600000, done = start + 1800000;
  const at = (w, r, t) => Object.assign(set(w, r), { timestamp: t });
  const first = [at(135, 5, start + 60000), at(185, 5, start + 120000)];
  const entry = { dayId: 'push-a', slotId: 'push-a', size: 'extended', date: new Date(start).toISOString(), completedAt: new Date(done).toISOString(), startedAt: start, durationMin: 30, rest: 'recommended',
    exercises: [{ id: 'bb-flat-bench', name: 'Barbell Flat Bench Press', target: '5', completed: false, sets: first }, { id: 'bb-overhead-press', name: 'Barbell Overhead Press', target: '5', completed: false, sets: [] }] };
  // The open copy also has a set that was deleted before the workout was finished.
  const copy = { dayId: 'push-a', workoutPhase: 'overview', currentExerciseIndex: 0, currentSetIndex: 0, workoutStartTime: start,
    activeWorkoutLog: { dayId: 'push-a', slotId: 'push-a', size: 'extended', rest: 'recommended', date: entry.date, exercises: [
      { key: 'bb-flat-bench', id: 'bb-flat-bench', name: 'Barbell Flat Bench Press', target: '5', completed: false, sets: [first[0], at(999, 5, start + 90000), first[1]] },
      { key: 'bb-overhead-press', id: 'bb-overhead-press', name: 'Barbell Overhead Press', target: '5', completed: false, sets: later ? [at(95, 5, done + 60000), at(95, 4, done + 120000)] : [] }] } };
  await seeded(page, { 'push-a': [entry] }, {}, { activeWorkout: copy });
}

test('2: a finished workout found open at launch is closed, and the log is as it was', async ({ page }) => {
  await zombie(page, false);
  await expect(page.locator('.resume-card')).toHaveCount(0);
  expect(await read(page, 'activeWorkout')).toBeNull();
  const e = (await read(page, 'logs'))['push-a'];
  expect(e).toHaveLength(1);
  expect(e[0].exercises[0].sets.map(s => s.entered)).toEqual([135, 185]);
});

test('2: with sets done after it was finished it stays open, and Complete adds them once', async ({ page }) => {
  await zombie(page, true);
  await page.locator('.resume-card').click();
  await page.evaluate(() => { if (!document.querySelector('.ov-head')) FORGE.backToOverview(); });
  await page.locator('.ov-head .skip-btn', { hasText: 'End' }).click();
  await sayYes(page);
  await expect(page.locator('.recap')).toBeVisible();
  await expect(page.locator('.recap')).toContainText('Overhead Press');
  const e = (await read(page, 'logs'))['push-a'];
  expect(e).toHaveLength(1);
  expect(e[0].exercises.map(x => x.sets.map(s => s.entered))).toEqual([[135, 185], [95, 95]]);
  await page.locator('.complete-btn').click();
  await openApp(page);
  await expect(page.locator('.resume-card')).toHaveCount(0);
});

// ---- 3. The first time back ----
const MORE = /add weight|one more rep|ask for a little more/i;
test('3: 53 days off after two good sessions at 225: no step up until one session back at it', async ({ page }) => {
  const top = [5, 5, 5, 5];
  await seeded(page, logsOf(BENCH, [56, 225, top], [53, 225, top]));
  await open(page, BENCH);
  await expect(page.locator('#weight-input')).toHaveValue('225');   // and no cut for the time off
  await expect(coach(page)).toHaveCount(0);
  await seeded(page, logsOf(BENCH, [56, 225, top], [53, 225, top], [3, 225, top]));
  await open(page, BENCH);
  await expect(coach(page)).toContainText('Time to add weight');
  await expect(page.locator('#coach-yes')).toContainText('Go to 235 lb');
});

test('3: back three days ago with another workout, the first bench since still asks for nothing', async ({ page }) => {
  const logs = logsOf(BENCH, [56, 225, [5, 5, 5, 5]], [53, 225, [5, 5, 5, 5]]);
  await seeded(page, Object.assign(logs, { 'legs-a': [other(3)] }));
  await open(page, BENCH);
  await expect(coach(page)).toHaveCount(0);
});

test('3: the same on a preset, on dips at body weight, and for the nudge on steady sessions', async ({ page }) => {
  for (const [logs, move, settings] of [
    [logsOf(ARN_BENCH, [33, 135, [10, 10, 10]], [30, 135, [10, 10, 10]]), ARN_BENCH, ARNOLD],
    [logsOf(DIPS, [33, 0, [bw(0, 8), bw(0, 8), bw(0, 8)]], [30, 0, [bw(0, 8), bw(0, 8), bw(0, 8)]]), DIPS],
    [logsOf(HAMMER, [36, 25, [13, 13, 13]], [33, 25, [13, 13, 13]], [30, 25, [13, 13, 13]]), HAMMER]
  ]) {
    await seeded(page, logs, settings);
    await open(page, move);
    await expect(coach(page)).toHaveCount(0);
    // The same sessions with no time off do ask.
    const near = JSON.parse(JSON.stringify(logs));
    Object.values(near).forEach(l => l.forEach(e => { e.date = e.completedAt = new Date(Date.parse(e.completedAt) + 28 * DAY).toISOString(); }));
    await seeded(page, near, settings);
    await open(page, move);
    await expect(coach(page)).toContainText(MORE);
  }
});

test('3: a move that comes round every two weeks still steps up, as long as other workouts fill the gap', async ({ page }) => {
  const logs = logsOf(BENCH, [28, 185, [5, 5, 5, 5]], [14, 185, [5, 5, 5, 5]]);
  await seeded(page, Object.assign(logs, { 'legs-a': [other(24), other(18), other(9), other(3)] }));
  await open(page, BENCH);
  await expect(page.locator('#coach-yes')).toContainText('Go to 195 lb');
});

// ---- 4. The plateau pop-up ----
test('4: reps down twice with every set in range is an ordinary week: nothing is said', async ({ page }) => {
  for (const [logs, move, settings] of [
    [logsOf(RAISE, [9, 10, [14, 13, 12]], [6, 10, [13, 13, 12]], [3, 10, [13, 12, 12]]), RAISE],
    [logsOf(ARN_BENCH, [9, 135, [10, 10, 9]], [6, 135, [10, 9, 9]], [3, 135, [9, 9, 9]]), ARN_BENCH, ARNOLD]
  ]) {
    await seeded(page, logs, settings);
    await open(page, move);
    await expect(page.locator('#prog-note')).toContainText('Beat it');
    await expect(coach(page)).toHaveCount(0);
  }
});

test('4: once a set is under the range it asks, names the move and gives the numbers', async ({ page }) => {
  await seeded(page, logsOf(ARN_BENCH, [9, 135, [10, 10, 9]], [6, 135, [10, 9, 8]], [3, 135, [9, 8, 7]]), ARNOLD);
  await open(page, ARN_BENCH);
  await expect(coach(page)).toContainText('Barbell Flat Bench Press at 135 lb: 29 reps, then 27, then 24 across 3 sets.');
  await expect(page.locator('#coach-yes')).toContainText('Rebuild from 125 lb');
});

const DOWN10 = [[9, 10, [14, 13, 12]], [6, 10, [13, 12, 12]], [3, 10, [12, 11, 10]]];
test('4: when the weight below is half as heavy it offers fewer reps at the same weight', async ({ page }) => {
  await seeded(page, logsOf(RAISE, ...DOWN10));
  await open(page, RAISE);
  await expect(coach(page)).toContainText('Dumbbell Lateral Raises at 10 lb: 39 reps, then 37, then 33 across 3 sets.');
  await expect(page.locator('#coach-note')).toHaveText('The next weight down is 5 lb, too big a drop. Get 10 on every set, then climb back.');
  await expect(coach(page)).not.toContainText(/Rebuild from|\u2014/);
  await expect(page.locator('#coach-no')).toHaveText('Keep 12 to 15 reps');
  await page.locator('#coach-yes').click();
  await expect(page.locator('#weight-input')).toHaveValue('10');
  await expect(page.locator('#reps-input')).toHaveValue('10');
  await expect(page.locator('#prog-note')).toHaveText('Aim for 10 reps today');
  // Doing what it asked is not "short", so it doesn't offer to ease in as well.
  for (let i = 0; i < 4; i++) await saveSet(page, 10, 10);
  await expect(page.locator('#coach-down-overlay')).toHaveCount(0);
  await end(page);
  await page.locator('.complete-btn').click();
  // Next time it opens on 10 reps, and that session isn't read as a third drop.
  await open(page, RAISE);
  await expect(coach(page)).toHaveCount(0);
  await expect(page.locator('#weight-input')).toHaveValue('10');
  await expect(page.locator('#reps-input')).toHaveValue('10');
});

for (const view of ['classic', 'ez']) for (const width of [360, 320]) {
  test(`4: ${view} at ${width}: the offer of fewer reps fits, and its buttons are thumb-sized (layout)`, async ({ page }) => {
    await page.setViewportSize({ width, height: 640 });
    await seeded(page, logsOf(RAISE, ...DOWN10), { view });
    await open(page, RAISE);
    await expect(coach(page)).toBeVisible();
    await page.evaluate(() => Promise.all([...document.fonts].map(f => f.load().catch(() => 0))));
    const got = await page.evaluate(() => {
      const card = document.querySelector('.coach-card'), yes = document.getElementById('coach-yes').getBoundingClientRect();
      const lines = b => { const r = document.createRange(); r.selectNodeContents(b.firstChild); return new Set([...r.getClientRects()].map(x => Math.round(x.top))).size; };
      return { split: [...card.querySelectorAll('button')].filter(b => lines(b) !== 1).length, over: card.scrollWidth - card.clientWidth,
               off: [...card.querySelectorAll('*')].filter(e => { const b = e.getBoundingClientRect(); return b.left < 0 || b.right > innerWidth; }).length,
               small: [...card.querySelectorAll('button')].filter(b => b.getBoundingClientRect().height < 44).length, reach: yes.bottom <= innerHeight || card.scrollHeight > card.clientHeight };
    });
    expect(got).toEqual({ split: 0, over: 0, off: 0, small: 0, reach: true });
  });
}

test('4: No to fewer reps keeps the plan and stays quiet next time', async ({ page }) => {
  await seeded(page, logsOf(RAISE, ...DOWN10));
  await open(page, RAISE);
  await page.locator('#coach-no').click();
  await expect(page.locator('#reps-input')).toHaveValue('12');
  await page.evaluate(() => { FORGE.backToOverview(); });
  await page.locator('.wo-item[data-key="db-lateral-raise"]').click();
  await expect(coach(page)).toHaveCount(0);
});

// What a real drop leads to, at each weight.
for (const [move, u, end, weights] of [
  [RAISE, 1, [13, 12, 10], [10, 15, 20, 25, 30, 35, 50, 80]], [CURL, 1, [13, 12, 10], [30, 40, 55, 65, 95, 135]],
  [PRESS, 1, [5, 4, 3, 3], [30, 40, 55, 65, 95, 135, 225]], [RAISE, KG, [13, 12, 10], [5, 10, 12.5, 20, 30]], [CURL, KG, [13, 12, 10], [15, 25, 40, 60]]
]) test(`4: ${move[1]} in ${u === 1 ? 'lb' : 'kg'}: no rebuild is more than 15% lighter, and fewer reps always means fewer`, async ({ page }) => {
  for (const w of weights) {
    const lb = w * u, up = n => end.map(r => r + n);
    await seeded(page, logsOf(move, [9, lb, up(2)], [6, lb, up(1)], [3, lb, end]), { weightUnit: u === 1 ? 'lbs' : 'kg' });
    await open(page, move);
    const label = `${move[1]} ${w}`;
    const yes = await page.locator('#coach-yes').textContent();
    const drop = /Rebuild from ([\d.]+)/.exec(yes), aim = /Aim for (\d+) reps/.exec(yes);
    if (drop) { expect((w - drop[1]) / w, label).toBeLessThanOrEqual(0.151); expect(Number(drop[1]), label).toBeLessThan(w); }
    else {
      expect(Number(aim && aim[1]), label + ' ' + yes).toBeLessThan(parseInt(move[2]));
      expect(Number(aim[1]), label).toBeGreaterThanOrEqual(Math.min(...end));
      await expect(page.locator('#coach-note')).toContainText('too big a drop');
    }
  }
});

// ---- 5. Under the bar ----
const top = (n, r) => Array(n).fill(r);
for (const [unit, rows] of [
  ['lb', [[WRIST, 20, top(3, 20), 25], [WRIST, 32, top(3, 20), 35], [CURL, 30, top(3, 15), 35], [CURL, 40, top(3, 15), 45],
    [PRESS, 35, top(4, 5), 40], [PRESS, 45, top(4, 5), 55], [BENCH, 225, top(4, 5), 235]]],
  ['kg', [[WRIST, 10, top(3, 20), 12.5], [CURL, 17.5, top(3, 15), 20], [PRESS, 20, top(4, 5), 25]]]
]) test(`5: in ${unit}, a barbell move under the bar goes up one small step at a time, and bar plus plates from there`, async ({ page }) => {
  const u = unit === 'kg' ? KG : 1, bar = unit === 'kg' ? 20 : 45;
  for (const [move, w, reps, to] of rows) {
    await seeded(page, logsOf(move, [6, w * u, reps], [3, w * u, reps]), { weightUnit: unit === 'kg' ? 'kg' : 'lbs' });
    await open(page, move);
    await expect(page.locator('#coach-yes'), `${move[1]} ${w}`).toContainText(`Go to ${to} ${unit}`);
    // "The bar plus plates" only once there is a bar with plates.
    if (to > bar) await expect(page.locator('#coach-note')).toContainText(`${to} ${unit} is the bar plus`);
    else await expect(page.locator('#coach-note')).toHaveCount(0);
  }
});

test('5: two short sets under the bar offer 5 lb less, and Settings says how light bars move', async ({ page }) => {
  await seeded(page, logsOf(CURL, [3, 30, [12, 12, 12]]));
  await open(page, CURL);
  await saveSet(page, 30, 9);
  await saveSet(page, 30, 9);
  await expect(page.locator('#coach-down-lighter')).toContainText('Drop to 25 lb');
  await page.evaluate(() => FORGE.coachDownAnswer('keep'));
  await settingsTab(page);
  await expect(page.locator('#units-plate-help')).toContainText('so the smallest barbell jump is 10 lb. Below the 45 lb bar it\u2019s 5 lb.');
});
