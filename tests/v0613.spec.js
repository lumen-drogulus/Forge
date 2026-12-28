// v0.61.3: a fix release before strangers log real workouts. One block per bug;
// the names carry the review ledger's or the full review's number where it has
// one. The "layout" tests need a browser with layout.
const { test, expect } = require('./no-splash');
const folder = require('./folder.js');
const { timeIt } = require('./timed');
const { sayYes, sayNo } = require('./ask');
const fs = require('fs');
const path = require('path');

const HOUR = 3600000, DAY = 24 * HOUR;
const iso = t => new Date(t).toISOString();
const PPL = { bodyWeight: 190, workoutSize: 'light', weightUnit: 'lbs', sizeShift: 33, restPreset: 'short', program: { id: 'ph-ppl' } };
const mk = (w, r, t) => ({ weight: w, entered: w, reps: r, repsDisplay: String(r), display: `${w} × ${r}`, timestamp: t || 1 });
const plain = (r, t) => ({ weight: 190, entered: 0, reps: r, repsDisplay: String(r), display: `BW × ${r}`, timestamp: t || 1 });
const added = (a, r, t) => ({ weight: 190 + a, entered: Math.abs(a), reps: r, repsDisplay: String(r), display: `BW${a < 0 ? '-' : '+'}${Math.abs(a)} × ${r}`, timestamp: t || 1 });
const move = (id, name, sets) => ({ id, name, completed: true, sets });
const entry = (dayId, t, exercises) => ({ dayId, slotId: dayId, size: 'light', rest: 'short', date: iso(t - HOUR), completedAt: iso(t), durationMin: 60, exercises });
const BENCH = ['bb-flat-bench', 'Barbell Flat Bench Press'];
const PUSH = ['explosive-pushup', 'Explosive Push-Ups'];

// The moves of Heavy Push on Light, as the app starts it.
const LIGHT = [['explosive-pushup', 'Explosive Push-Ups', 'to failure', 2], ['bb-flat-bench', 'Barbell Flat Bench Press', '5', 4],
  ['bb-overhead-press', 'Standing Barbell OHP', '5', 4], ['weighted-dips-a', 'Dips', '6-8', 3], ['cg-bench-press', 'Close-Grip Bench Press', '8', 3],
  ['back-extension', 'Back Extension', '12-15', 3], ['db-lateral-raise', 'Dumbbell Lateral Raises', '12-15', 3]];

const setFor = (id, t) => id === PUSH[0] ? plain(10, t) : id === 'weighted-dips-a' ? added(10, 8, t) : mk(100, 5, t);

// A workout in progress, saved the way v0.61.2 saves it. sets: { moveId: [sets] };
// done: ids finished with Next exercise.
function inProgress({ startedAt, sets = {}, done = [], skipped = [], phase = 'overview', at = 0 }) {
  return {
    dayId: 'push-a', workoutPhase: phase, currentExerciseIndex: at, currentSetIndex: (sets[LIGHT[at][0]] || []).length,
    skippedExercises: skipped, workoutStartTime: startedAt,
    activeWorkoutLog: {
      dayId: 'push-a', slotId: 'push-a', size: 'light', rest: 'short', date: iso(startedAt),
      exercises: LIGHT.map(([id, name, target]) => ({ id, name, target, sets: sets[id] || [], completed: done.includes(id) }))
    }
  };
}

async function seeded(page, raw = {}) {
  await page.goto('/seed.html');
  await page.evaluate(r => {
    localStorage.clear();
    Object.keys(r).forEach(k => localStorage.setItem('forge_' + k, JSON.stringify(r[k])));
  }, Object.assign({ settings: PPL, seenRelease: 'v9.99' }, raw));
  await openApp(page);
}
async function openApp(page) {
  await page.goto('/index.html');
  await expect(page.locator('#splash')).toHaveCount(0, { timeout: 10000 });
  if (await page.locator('#welcome-go').count()) await page.locator('#welcome-go').click();
}
const read = (page, key) => page.evaluate(k => JSON.parse(localStorage.getItem('forge_' + k)), key);
async function start(page, dayId) {
  await page.evaluate(d => FORGE.pickDay(d), dayId);
  await page.locator('.start-btn').click();
  await page.locator('.start-confirm').click();
  await expect(page.locator('.workout-overview-list')).toBeVisible();
}
const openMove = (page, name) => page.locator('.wo-item', { hasText: name }).first().click();
const complete = page => page.locator('#main-content .save-set-btn', { hasText: 'Complete workout' });
const need = page => page.locator('.load-need:not([hidden])');
async function saveSet(page, reps, weight, sign) {
  const n = await page.locator('.set-indicator.done').count();
  if (weight !== undefined) await page.locator('#weight-input').fill(String(weight));
  if (sign) await page.locator(`.bw-sign-btn[data-s="${sign}"]`).click();
  await page.locator('#reps-input').fill(String(reps));
  await page.waitForTimeout(600);   // past the double-tap guard
  await page.locator('#main-content button.save-set-btn', { hasText: 'Save set' }).click();
  await expect(page.locator('.set-indicator.done')).toHaveCount(n + 1);
  if (await page.locator('#pr-overlay.active').count()) await page.evaluate(() => document.getElementById('pr-overlay').classList.remove('active'));
}
const liveSets = async (page, id) => (await read(page, 'activeWorkout')).activeWorkoutLog.exercises.find(e => e.id === id).sets;
// Every record a move holds, in lb and reps, whatever way they are stored.
async function records(page, id) {
  const pr = (await read(page, 'prs') || {})[id];
  const all = [pr, pr && pr.other].filter(Boolean);
  return { weight: all.find(r => r.mode === 'weight') || null, reps: all.find(r => r.mode === 'reps') || null };
}
const now = () => Date.now();

// ---- 48 (ledger 81): skip a move ----
test('48: skipping one move and finishing the rest offers Complete, and it counts as completed', async ({ page }) => {
  const t = now();
  const sets = {}; LIGHT.slice(0, -1).forEach(([id]) => { sets[id] = [setFor(id, t - 60000)]; });
  await seeded(page, { activeWorkout: inProgress({ startedAt: t - HOUR, sets, done: LIGHT.slice(0, -1).map(m => m[0]) }) });
  await page.evaluate(() => FORGE.resumeWorkout());
  await expect(complete(page)).toHaveCount(0);   // one move still open
  await openMove(page, 'Dumbbell Lateral Raises');
  await page.locator('.exercise-header .skip-btn').click();
  await expect(complete(page)).toBeVisible();
  await complete(page).click();
  await expect(page.locator('.recap')).toBeVisible();
  await expect(page.locator('.recap')).not.toContainText('Ended early');
  await expect(page.locator('.rc-title')).toHaveText('Forged');
  await expect(page.locator('.rc-notdone')).toContainText('Skipped · 1');
  await expect(page.locator('.rc-notdone')).toContainText('Dumbbell Lateral Raises');
  expect(await read(page, 'completedDays')).toHaveLength(1);
  await page.locator('.complete-btn').click();
  const log = (await read(page, 'logs'))['push-a'][0];
  expect(log.exercises.find(e => e.id === 'db-lateral-raise').skipped).toBe(true);
  expect(log.exercises.filter(e => e.skipped)).toHaveLength(1);
});

test('48: a workout from v0.61.2 with a move already skipped gets Complete too', async ({ page }) => {
  const t = now();
  const sets = {}; LIGHT.slice(1).forEach(([id]) => { sets[id] = [setFor(id, t - 60000)]; });
  await seeded(page, { activeWorkout: inProgress({ startedAt: t - HOUR, sets, done: LIGHT.slice(1).map(m => m[0]), skipped: [0] }) });
  await page.evaluate(() => FORGE.resumeWorkout());
  await expect(complete(page)).toBeVisible();
});

test('48: two skipped moves don\'t bounce between each other; the list comes back with both still open to tap', async ({ page }) => {
  const t = now();
  const sets = {}; [0, 2, 3, 5].forEach(i => { sets[LIGHT[i][0]] = [setFor(LIGHT[i][0], t - 60000)]; });
  await seeded(page, { activeWorkout: inProgress({ startedAt: t - HOUR, sets, done: [0, 2, 3, 5].map(i => LIGHT[i][0]) }) });
  await page.evaluate(() => FORGE.resumeWorkout());
  await openMove(page, 'Barbell Flat Bench Press');
  await page.locator('.exercise-header .skip-btn').click();
  await expect(page.locator('.exercise-name')).toHaveText('Close-Grip Bench Press');
  await page.locator('.exercise-header .skip-btn').click();
  await expect(page.locator('.exercise-name')).toHaveText('Dumbbell Lateral Raises');
  await page.locator('.exercise-header .skip-btn').click();
  await expect(page.locator('.workout-overview-list')).toBeVisible();
  await expect(complete(page)).toBeVisible();
  // A skipped move can still be done.
  await openMove(page, 'Barbell Flat Bench Press');
  await saveSet(page, 5, 100);
  await page.locator('.back-btn').click();
  await expect(complete(page)).toBeVisible();
});

test('48: skipping everything with nothing logged never offers Complete', async ({ page }) => {
  await seeded(page);
  await start(page, 'push-a');
  await openMove(page, 'Explosive Push-Ups');
  for (let i = 0; i < LIGHT.length; i++) await page.locator('.exercise-header .skip-btn').click();
  await expect(page.locator('.workout-overview-list')).toBeVisible();
  await expect(page.locator('.wo-item.skipped')).toHaveCount(LIGHT.length);
  await expect(complete(page)).toHaveCount(0);
});

test('48: End with a move never touched still reads Ended early', async ({ page }) => {
  const t = now();
  await seeded(page, { activeWorkout: inProgress({ startedAt: t - HOUR, sets: { [BENCH[0]]: [mk(100, 5, t - 60000)] }, done: [BENCH[0]], skipped: [0] }) });
  await page.evaluate(() => FORGE.resumeWorkout());
  await expect(complete(page)).toHaveCount(0);
  await page.locator('.ov-head .skip-btn').click();
  await sayYes(page);
  await expect(page.locator('.rc-sub')).toContainText('Ended early');
  await expect(page.locator('.rc-notdone')).toContainText('Not done · 6');
});

// ---- 49: a workout left open ----
const lastNight = () => now() - 20 * HOUR;
const leftOpen = (over = {}) => {
  const last = lastNight();
  return { last, raw: { activeWorkout: inProgress(Object.assign({ startedAt: last - 50 * 60000, sets: { [BENCH[0]]: [mk(100, 5, last - 300000), mk(100, 5, last)] } }, over)) } };
};
const stale = page => page.locator('#stale-overlay');

test('49: opening a workout from last night offers to finish it at the last set\'s time and date', async ({ page }) => {
  const { last, raw } = leftOpen();
  await seeded(page, raw);
  await expect(stale(page)).toBeVisible();
  const time = await page.evaluate(t => new Date(t).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }), last);
  await expect(stale(page)).toContainText('Heavy Push');
  await expect(stale(page)).toContainText(time);
  expect(await read(page, 'logs')).toBeNull();   // nothing is finished without asking
  expect((await read(page, 'activeWorkout')).activeWorkoutLog.dayId).toBe('push-a');

  await page.locator('#stale-finish').click();
  await expect(stale(page)).toHaveCount(0);
  await expect(page.locator('.recap')).toBeVisible();
  const log = (await read(page, 'logs'))['push-a'];
  expect(log).toHaveLength(1);
  expect(Date.parse(log[0].completedAt)).toBe(last);
  expect(log[0].durationMin).toBe(50);
  const day = (await read(page, 'completedDays'))[0];
  const want = await page.evaluate(t => { const d = new Date(t), p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; }, last);
  expect(day.date).toBe(want);
  expect(day.completedAt).toBe(log[0].completedAt);
  expect(await read(page, 'activeWorkout')).toBeNull();
});

test('49: Keep going keeps it, the hours away are not counted, and it isn\'t asked twice', async ({ page }) => {
  const { raw } = leftOpen();
  await seeded(page, raw);
  await page.locator('#stale-keep').click();
  await expect(stale(page)).toHaveCount(0);
  expect(await read(page, 'logs')).toBeNull();
  await openApp(page);
  await expect(page.locator('.resume-card')).toBeVisible();
  await expect(stale(page)).toHaveCount(0);

  await page.locator('.resume-card').click();
  await openMove(page, 'Barbell Flat Bench Press');
  await saveSet(page, 5, 100);
  const before = now();
  await page.evaluate(() => FORGE.completeWorkout());
  await expect(page.locator('.recap')).toBeVisible();
  const log = (await read(page, 'logs'))['push-a'][0];
  expect(log.durationMin).toBeGreaterThanOrEqual(50);
  expect(log.durationMin).toBeLessThanOrEqual(52);
  expect(Date.parse(log.completedAt)).toBeGreaterThanOrEqual(before - 5000);   // done today
  expect(log.away).toBeUndefined();
  expect(log.exercises[1].sets).toHaveLength(3);
});

test('49: kept going, then left again with no new set: it still finishes at the last set', async ({ page }) => {
  const { last, raw } = leftOpen();
  raw.activeWorkout.activeWorkoutLog.away = [[last, last + 10 * HOUR]];
  await seeded(page, raw);
  await expect(stale(page)).toBeVisible();
  await page.locator('#stale-finish').click();
  const log = (await read(page, 'logs'))['push-a'][0];
  expect(Date.parse(log.completedAt)).toBe(last);
  expect(log.durationMin).toBe(50);
});

test('49: a normal rest or an errand asks nothing', async ({ page }) => {
  const t = now();
  await seeded(page, { activeWorkout: inProgress({ startedAt: t - 3 * HOUR, sets: { [BENCH[0]]: [mk(100, 5, t - 2 * HOUR)] } }) });
  await expect(page.locator('.resume-card')).toBeVisible();
  await expect(stale(page)).toHaveCount(0);
});

test('49: started last night with nothing logged: no question, and the night isn\'t counted', async ({ page }) => {
  await seeded(page, { activeWorkout: inProgress({ startedAt: now() - 20 * HOUR }) });
  await expect(stale(page)).toHaveCount(0);
  await page.locator('.resume-card').click();
  await openMove(page, 'Barbell Flat Bench Press');
  await saveSet(page, 5, 100);
  await page.evaluate(() => FORGE.completeWorkout());
  await expect(page.locator('.recap')).toBeVisible();
  expect((await read(page, 'logs'))['push-a'][0].durationMin).toBeLessThanOrEqual(1);
});

test('49: End and Complete ask the same question instead of logging the whole night', async ({ page }) => {
  const { raw } = leftOpen();
  await seeded(page, raw);
  // The app stayed open and the question never came up (no lock, no reload).
  await page.evaluate(() => { document.getElementById('stale-overlay').remove(); FORGE.resumeWorkout(); });
  await expect(stale(page)).toBeVisible();
  await page.evaluate(() => { document.getElementById('stale-overlay').remove(); FORGE.completeWorkout(); });
  await expect(stale(page)).toBeVisible();
  expect(await read(page, 'logs')).toBeNull();
  await page.evaluate(() => { document.getElementById('stale-overlay').remove(); FORGE.endWorkout(); });
  await expect(stale(page)).toBeVisible();
  await expect(page.locator('#ask-overlay')).toHaveCount(0);   // one question, not two
});

test('49: What\'s new goes first, then the question', async ({ page }) => {
  const { raw } = leftOpen();
  await seeded(page, Object.assign(raw, { seenRelease: 'v0.61.2' }));
  await expect(page.locator('#release-overlay')).toBeVisible();
  await expect(stale(page)).toHaveCount(0);
  await page.locator('#release-ack').click();
  await expect(stale(page)).toBeVisible();
});

// ---- 51 (ledger 33, 57, 80): both records ----
test('51: a plain set leaves the weighted record, a weighted set leaves the plain one, and PRs lists both', async ({ page }) => {
  await seeded(page);
  await start(page, 'push-a');
  await openMove(page, 'Explosive Push-Ups');
  await saveSet(page, 10, 25, 1);
  await saveSet(page, 12, 0);
  let r = await records(page, PUSH[0]);
  expect(r.weight).toMatchObject({ entered: 25, weightMode: 'bw-plus', reps: 10 });
  expect(r.reps).toMatchObject({ bestReps: 12 });
  await page.locator('.add-set-btn').click();
  await saveSet(page, 8, 30, 1);
  r = await records(page, PUSH[0]);
  expect(r.weight).toMatchObject({ entered: 30, reps: 8 });
  expect(r.reps).toMatchObject({ bestReps: 12 });

  await page.locator('.nav-item[data-tab="prs"]').click();
  const rows = page.locator('.pr-item', { hasText: 'Explosive Push-Ups' });
  await expect(rows).toHaveCount(2);
  await expect(rows.first()).toContainText('BW+30 × 8');
  await expect(rows.last()).toContainText('12 reps');
});

test('51: beating either record celebrates it against its own kind', async ({ page }) => {
  await seeded(page, { prs: { [PUSH[0]]: { name: PUSH[1], mode: 'reps', bestReps: 12, date: iso(now() - DAY), prVersion: 3 } } });
  await start(page, 'push-a');
  await openMove(page, 'Explosive Push-Ups');
  await saveSet(page, 10, 25, 1);   // the first weighted set: recorded, nothing to beat
  await page.locator('#weight-input').fill('0');
  await page.locator('#reps-input').fill('14');
  await page.waitForTimeout(600);
  await page.locator('#main-content button.save-set-btn', { hasText: 'Save set' }).click();
  await expect(page.locator('#pr-overlay')).toHaveClass(/active/);
  await expect(page.locator('#pr-num')).toHaveText('BW × 14');
  await expect(page.locator('#pr-delta')).toHaveText('+2 reps over BW × 12');
});

const BOTH_LOGS = t => ({ 'push-a': [entry('push-a', t - 9 * DAY, [move(PUSH[0], PUSH[1], [added(25, 10, t - 9 * DAY)])]), entry('push-a', t - 3 * DAY, [move(PUSH[0], PUSH[1], [plain(12, t - 3 * DAY)])])] });
const PLAIN_ONLY = t => ({ [PUSH[0]]: { name: PUSH[1], mode: 'reps', bestReps: 12, date: iso(t - 3 * DAY), prVersion: 3 } });

test('51: a weighted record v0.61.2 wiped comes back from the log, and the plain one stays', async ({ page }) => {
  const t = now();
  await seeded(page, { logs: BOTH_LOGS(t), prs: PLAIN_ONLY(t) });
  let r = await records(page, PUSH[0]);
  expect(r.weight).toMatchObject({ entered: 25, reps: 10, date: iso(t - 9 * DAY) });
  expect(r.reps).toMatchObject({ bestReps: 12, date: iso(t - 3 * DAY) });
  await openApp(page);   // and nothing changes on the next open
  expect(await records(page, PUSH[0])).toEqual(r);
});

test('51: a plain record that isn\'t in the log survives a weighted set, a program change and a goal change', async ({ page }) => {
  const t = now();
  await seeded(page, { prs: { [PUSH[0]]: Object.assign(PLAIN_ONLY(t)[PUSH[0]], { bestReps: 40 }) } });
  await start(page, 'push-a');
  await openMove(page, 'Explosive Push-Ups');
  await saveSet(page, 10, 25, 1);
  await page.evaluate(() => FORGE.completeWorkout());
  await page.locator('.complete-btn').click();
  for (const pick of [['ul4', 'hypertrophy'], ['ul4', 'general'], ['ph-ppl', 'general']]) {
    await page.evaluate(([id, goal]) => { FORGE.openProgramSheet(); FORGE.pickProgramGoal(goal); FORGE.pickProgram(id); }, pick);
    await sayYes(page);
    const r = await records(page, PUSH[0]);
    expect(r.weight).toMatchObject({ entered: 25, reps: 10 });
    expect(r.reps).toMatchObject({ bestReps: 40 });
  }
});

test('51: fixing a set after a program change works both records out again and loses neither', async ({ page }) => {
  const t = now();
  const logs = BOTH_LOGS(t);
  await seeded(page, { logs, prs: PLAIN_ONLY(t), settings: Object.assign({}, PPL, { bwModes: { [PUSH[0]]: 'bw-plus' } }) });
  // Changing program put the move back on plain until a restart (ledger 80).
  await page.evaluate(() => { FORGE.openProgramSheet(); FORGE.pickProgramGoal('general'); FORGE.pickProgram('ul4'); });
  await sayYes(page);
  await page.evaluate(() => { FORGE.openProgramSheet(); FORGE.pickProgram('ph-ppl'); });
  await sayYes(page);
  await start(page, 'push-a');
  await openMove(page, 'Explosive Push-Ups');
  await saveSet(page, 99, 0);
  await page.locator('.set-indicator.done').first().click();
  await page.locator('#reps-input').fill('9');
  await page.locator('#main-content button.save-set-btn', { hasText: 'Update set' }).click();
  const r = await records(page, PUSH[0]);
  expect(r.reps).toMatchObject({ bestReps: 12 });
  expect(r.weight).toMatchObject({ entered: 25, reps: 10 });
});

test('51: dips and pull-ups keep one record on one scale, as before', async ({ page }) => {
  await seeded(page, { settings: Object.assign({}, PPL, { workoutSize: 'normal' }) });
  await start(page, 'push-a');
  await openMove(page, 'Dips');
  await saveSet(page, 8, 25, 1);
  await saveSet(page, 12, 0);
  const r = await records(page, 'weighted-dips-a');
  expect(r.weight).toMatchObject({ entered: 25, reps: 8 });
  expect(r.reps).toBeNull();
});

test('51: the move\'s screen and history show the right one', async ({ page }) => {
  const t = now();
  await seeded(page, { logs: BOTH_LOGS(t), prs: PLAIN_ONLY(t) });
  await start(page, 'push-a');
  await openMove(page, 'Explosive Push-Ups');
  await expect(page.locator('.stat-value.pr')).toHaveText('BW × 12');   // the last session was plain
  await page.locator('.stat-tap').click();
  await expect(page.locator('#info-panel')).toContainText('BW+25 × 10');
  await expect(page.locator('#info-panel')).toContainText('12 reps');
});

// ---- 50: bad numbers, and a set logged by mistake ----
test('50: blank reps and blank seconds ask, and save nothing', async ({ page }) => {
  await seeded(page, { settings: Object.assign({}, PPL, { workoutSize: 'normal' }) });
  await start(page, 'push-a');
  await openMove(page, 'Barbell Flat Bench Press');
  await page.locator('#weight-input').fill('100');
  await page.locator('#reps-input').fill('');
  await page.locator('#main-content button.save-set-btn').click();
  await expect(need(page)).toHaveText('Enter your reps.');
  expect(await liveSets(page, BENCH[0])).toHaveLength(0);
  await page.locator('#reps-input').fill('-5');
  await page.locator('#main-content button.save-set-btn').click();
  await expect(need(page)).toHaveText('Enter your reps.');
  expect(await liveSets(page, BENCH[0])).toHaveLength(0);
  await saveSet(page, 5);
  // An edit is held to the same rule.
  await page.locator('.set-indicator.done').first().click();
  await page.locator('#reps-input').fill('');
  await page.locator('#main-content button.save-set-btn', { hasText: 'Update set' }).click();
  await expect(need(page)).toHaveText('Enter your reps.');
  expect((await liveSets(page, BENCH[0]))[0].reps).toBe(5);

  await page.evaluate(() => FORGE.backToOverview());
  await page.evaluate(() => { FORGE.openAddSheet(); FORGE.addExercise('plank'); });
  await openMove(page, 'Plank');
  await timeIt(page, '');
  await page.locator('#main-content button.save-set-btn').click();
  await expect(need(page)).toHaveText('Enter the seconds.');
  expect(await liveSets(page, 'plank')).toHaveLength(0);
});

test('50: a negative weight can\'t be saved; a typed 0 still can', async ({ page }) => {
  await seeded(page);
  await start(page, 'push-a');
  await openMove(page, 'Barbell Flat Bench Press');
  await page.locator('#weight-input').fill('-45');
  await page.locator('#reps-input').fill('5');
  await page.locator('#main-content button.save-set-btn').click();
  await expect(need(page)).toHaveText('The weight can’t be below 0.');
  expect(await liveSets(page, BENCH[0])).toHaveLength(0);
  await saveSet(page, 5, 0);
  expect((await liveSets(page, BENCH[0]))[0].display).toBe('0 × 5');
});

test('50: assisted moves keep their signed number, and a typed minus means assist', async ({ page }) => {
  await seeded(page, { settings: Object.assign({}, PPL, { workoutSize: 'normal' }) });
  await start(page, 'push-a');
  await openMove(page, 'Dips');
  for (let i = 0; i < 4; i++) await page.locator('.load-adj').first().click();
  await page.locator('#reps-input').fill('8');
  await page.locator('#main-content button.save-set-btn').click();
  expect((await liveSets(page, 'weighted-dips-a'))[0]).toMatchObject({ display: 'BW-20 × 8', entered: 20, weight: 170 });
  await page.locator('#weight-input').fill('-35');
  await expect(page.locator('#bw-readout')).toHaveText('BW − 35 lb');
  await saveSet(page, 9);
  expect((await liveSets(page, 'weighted-dips-a'))[1]).toMatchObject({ display: 'BW-35 × 9', entered: 35, weight: 155 });
  await page.locator('#weight-input').fill('-35');
  await page.locator('.load-adj').last().click();
  await expect(page.locator('#bw-readout')).toHaveText('BW − 30 lb');
});

test('50: a set logged by mistake can be deleted, and its record goes with it', async ({ page }) => {
  const t = now();
  await seeded(page, { logs: { 'push-a': [entry('push-a', t - 7 * DAY, [move(BENCH[0], BENCH[1], [mk(100, 5, t - 7 * DAY)])])] },
    prs: { [BENCH[0]]: { name: BENCH[1], mode: 'weight', weight: 100, entered: 100, weightMode: 'free', reps: 5, e1rm: 117, date: iso(t - 7 * DAY), prVersion: 3 } } });
  await start(page, 'push-a');
  await openMove(page, 'Barbell Flat Bench Press');
  await saveSet(page, 5, 100);
  await expect(page.locator('#delete-set')).toHaveCount(0);   // only while a set is open
  await saveSet(page, 5, 1000);
  expect((await read(page, 'prs'))[BENCH[0]].weight).toBe(1000);
  await page.locator('.set-indicator.done').nth(1).click();
  await page.locator('#delete-set').click();
  expect(await sayYes(page)).toBe('Delete set 2 (1000 × 5)?');
  await expect(page.locator('.set-indicator.done')).toHaveCount(1);
  await expect(page.locator('#main-content button.save-set-btn')).toContainText('2 / 4');
  expect((await liveSets(page, BENCH[0])).map(s => s.display)).toEqual(['100 × 5']);
  expect((await read(page, 'prs'))[BENCH[0]].weight).toBe(100);
  await openApp(page);   // it stays deleted
  expect(await liveSets(page, BENCH[0])).toHaveLength(1);
});

test('50: Cancel on the question keeps the set', async ({ page }) => {
  await seeded(page);
  await start(page, 'push-a');
  await openMove(page, 'Barbell Flat Bench Press');
  await saveSet(page, 5, 100);
  await page.locator('.set-indicator.done').first().click();
  await page.locator('#delete-set').click();
  await sayNo(page);
  expect(await liveSets(page, BENCH[0])).toHaveLength(1);
});

test('50: deleting from a finished move opens it again, and an emptied one can log or be skipped', async ({ page }) => {
  const t = now();
  const sets = {}; LIGHT.forEach(([id]) => { sets[id] = [setFor(id, t - 60000)]; });
  await seeded(page, { activeWorkout: inProgress({ startedAt: t - HOUR, sets, done: LIGHT.map(m => m[0]) }) });
  await page.evaluate(() => FORGE.resumeWorkout());
  await expect(complete(page)).toBeVisible();
  await openMove(page, 'Standing Barbell OHP');
  await page.locator('.set-indicator.done').first().click();
  await page.locator('#delete-set').click();
  await sayYes(page);
  await expect(page.locator('.set-indicator.done')).toHaveCount(0);
  await expect(page.locator('#main-content button.save-set-btn')).toContainText('1 / 4');
  await page.locator('.back-btn').click();
  await expect(complete(page)).toHaveCount(0);
  await openMove(page, 'Standing Barbell OHP');
  await page.locator('.exercise-header .skip-btn').click();
  await expect(complete(page)).toBeVisible();
});

test('50: a cardio entry can be deleted', async ({ page }) => {
  await seeded(page);
  await start(page, 'push-a');
  await page.evaluate(() => { FORGE.openAddSheet(); FORGE.addExercise('cardio-treadmill'); });
  await openMove(page, 'Treadmill');
  await page.locator('#cardio-min').fill('20');
  await page.locator('#main-content button.save-set-btn').click();
  await page.locator('.set-indicator.done').click();
  await page.locator('#delete-set').click();
  await sayYes(page);
  await expect(page.locator('.set-indicator.done')).toHaveCount(0);
  await expect(page.locator('#cardio-min')).toBeVisible();
  expect(await liveSets(page, 'cardio-treadmill')).toHaveLength(0);
});

// ---- 52: the smaller ones ----
test('52: Clear today says everything it removes, the workout in progress included', async ({ page }) => {
  const t = now();
  const done = entry('push-a', t - 1000, [move(BENCH[0], BENCH[1], [mk(100, 5, t), mk(100, 5, t)])]);
  const live = inProgress({ startedAt: t - 1000, sets: { [BENCH[0]]: [mk(100, 5, t)] } });
  live.dayId = live.activeWorkoutLog.dayId = 'push-b';
  await seeded(page, { logs: { 'push-a': [done] }, activeWorkout: live });
  await page.locator('.nav-item[data-tab="settings"]').click();
  await page.evaluate(() => FORGE.clearToday());
  const said = await sayNo(page);
  expect(said).toContain('Heavy Push: 2 sets');
  expect(said).toContain('Volume Push, still in progress: 1 set');
  expect(said).toMatch(/records/i);
  expect(said).toMatch(/can.t be undone/i);
  // Cancel changes nothing.
  expect((await read(page, 'logs'))['push-a']).toHaveLength(1);
  expect(await read(page, 'activeWorkout')).not.toBeNull();
});

test('52: with only a workout in progress it names that one', async ({ page }) => {
  const t = now();
  await seeded(page, { activeWorkout: inProgress({ startedAt: t - HOUR, sets: { [BENCH[0]]: [mk(100, 5, t - 60000), mk(100, 5, t - 50000)] } }) });
  await page.evaluate(() => FORGE.clearToday());
  const said = await sayYes(page);
  expect(said).toContain('Heavy Push, still in progress: 2 sets');
  expect(said).toMatch(/can.t be undone/i);
  expect(await read(page, 'activeWorkout')).toBeNull();
});

test('52 (ledger 44): Erase everything puts units, size and theme back on screen at once', async ({ page }) => {
  await seeded(page, { settings: Object.assign({}, PPL, { weightUnit: 'kg', distUnit: 'km', workoutSize: 'extended', theme: 'light', bwModes: { [PUSH[0]]: 'bw-plus' } }) });
  await page.evaluate(() => FORGE.clearData());
  await sayYes(page);
  expect(await sayYes(page)).toBe('Really?\nThis cannot be undone.');
  await page.evaluate(() => FORGE.quizSkip());
  expect(await page.evaluate(() => document.documentElement.getAttribute('data-theme'))).not.toBe('light');
  await page.locator('.nav-item[data-tab="settings"]').click();
  await expect(page.locator('label[for="settings-bw"]')).toHaveText('Body weight (lb)');
  await folder(page, 'you');
  await expect(page.locator('#settings-bw')).toHaveValue('');   // v0.67.1: nobody typed one
  await page.locator('.nav-item[data-tab="home"]').click();
  await page.locator('.start-btn').click();
  await expect(page.locator('.start-confirm')).toContainText('Start Normal');
});

test('52 (ledger 66): a set the full phone couldn\'t keep is said out loud, until it is kept', async ({ page }) => {
  await seeded(page);
  await start(page, 'push-a');
  await openMove(page, 'Barbell Flat Bench Press');
  await expect(page.locator('#full-warning')).toHaveCount(0);
  await page.evaluate(() => {
    window.__full = true;
    const orig = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (window.__full && k === 'forge_activeWorkout') throw new DOMException('full', 'QuotaExceededError');
      return orig.call(this, k, v);
    };
  });
  await saveSet(page, 5, 100);
  await expect(page.locator('#full-warning')).toBeVisible();
  await expect(page.locator('#full-warning')).toHaveAttribute('role', 'alert');
  await expect(page.locator('#full-warning')).toContainText('storage is full');
  await page.locator('.nav-item[data-tab="home"]').click();   // it follows you
  await expect(page.locator('#full-warning')).toBeVisible();
  await page.evaluate(() => { window.__full = false; });
  await page.locator('#full-retry').click();
  await expect(page.locator('#full-warning')).toHaveCount(0);
  expect(await liveSets(page, BENCH[0])).toHaveLength(1);
});

test('52 (ledger 48): pinch zoom is allowed, double-tap zoom stays off', async () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  const tag = /<meta name="viewport" content="([^"]+)"/.exec(html)[1];
  expect(tag).not.toMatch(/user-scalable|maximum-scale/);
  expect(tag).toContain('width=device-width');
  const css = fs.readFileSync(path.join(__dirname, '..', 'css', 'styles.css'), 'utf8');
  expect(css).toMatch(/html, body, button[^{]*\{ touch-action: manipulation; \}/);
  // Safari zooms in by itself on a box with text under 16 px once zoom is allowed.
  // v0.65: the size is a name from the size list, so it is looked up in both views' lists.
  const ez = fs.readFileSync(path.join(__dirname, '..', 'css', 'ez.css'), 'utf8');
  const px = (t, name) => Math.min(...[...t.matchAll(new RegExp('--' + name + ': ?([\\d.]+)px', 'g'))].map(m => Number(m[1])));
  const sizes = ['.load-input', '.reps-input', '.weight-input', '.add-search', '.add-select'].map(c => {
    const m = new RegExp('\\n\\' + c + ' \\{[^}]*font-size: var\\(--(\\w+)\\)').exec(css);
    return [c, m ? Math.min(px(css, m[1]), px(ez, m[1])) : 0];
  });
  sizes.forEach(([c, px]) => expect(px, c).toBeGreaterThanOrEqual(16));
});

test('52: zoomed in, a sheet isn\'t pushed up as if a keyboard were open', async ({ page }) => {
  await page.addInitScript(() => {
    const vv = new EventTarget();
    Object.assign(vv, { height: window.innerHeight, width: window.innerWidth, offsetTop: 0, offsetLeft: 0, scale: 1 });
    Object.defineProperty(window, 'visualViewport', { value: vv, configurable: true });
    window.__vv = (height, scale, offsetTop) => { Object.assign(vv, { height, scale, offsetTop }); vv.dispatchEvent(new Event('resize')); };
  });
  await seeded(page);
  const kb = () => page.evaluate(() => document.documentElement.style.getPropertyValue('--kb'));
  await page.evaluate(() => window.__vv(window.innerHeight / 2, 2, 50));
  expect(await kb()).toBe('0px');
  await page.evaluate(() => window.__vv(window.innerHeight - 300, 1, 0));   // a real keyboard
  expect(await kb()).toBe('300px');
});

// ---- 47 and the Add exercise list ----
test('47: Arnold Split says 2 to 6 days, the same days the next screen offers', async ({ page }) => {
  await seeded(page);
  await page.evaluate(() => FORGE.openProgramSheet());
  await expect(page.locator('.pick-row', { hasText: 'Arnold Split' })).toContainText('2 to 6 days a week');
  await page.evaluate(() => FORGE.pickProgram('arnold'));
  await expect(page.locator('#program-days-row button').first()).toHaveText('2');
  await expect(page.locator('#program-days-row button').last()).toHaveText('6');
});

test('Add exercise: seconds and "each" don\'t run together', async ({ page }) => {
  await seeded(page);
  await start(page, 'push-a');
  await page.evaluate(() => FORGE.openAddSheet());
  const text = await page.locator('#info-panel').innerText();
  expect(text).not.toMatch(/\d+s(ea|each)\b/);
  await expect(page.locator('.add-row', { hasText: 'Side Plank' })).toContainText('20-40s each side');
  await expect(page.locator('.add-row', { hasText: 'Suitcase Carry' })).toContainText('30-60s each side');
});

// ---- The update itself ----
test('update from v0.61.2 mid-workout: every workout, record and set is still there', async ({ page }) => {
  const t = now();
  const logs = {
    'push-a': [entry('push-a', t - 9 * DAY, [move(BENCH[0], BENCH[1], [mk(185, 5, t - 9 * DAY)]), move(PUSH[0], PUSH[1], [added(25, 10, t - 9 * DAY)])])],
    'pull-a': [entry('pull-a', t - 5 * DAY, [move('weighted-pullup', 'Pull-Ups', [added(-40, 6, t - 5 * DAY)])])]
  };
  const prs = {
    [BENCH[0]]: { name: BENCH[1], mode: 'weight', weight: 225, entered: 225, weightMode: 'free', reps: 3, e1rm: 247, date: iso(t - 90 * DAY), prVersion: 3 },
    'weighted-pullup': { name: 'Pull-Ups', mode: 'weight', weight: 150, entered: 40, weightMode: 'bw-minus', reps: 6, e1rm: 180, date: iso(t - 5 * DAY), prVersion: 3 },
    [PUSH[0]]: { name: PUSH[1], mode: 'weight', weight: 215, entered: 25, weightMode: 'bw-plus', reps: 10, e1rm: 286, date: iso(t - 9 * DAY), prVersion: 3 },
    'dead-hang': { name: 'Dead Hang', mode: 'time', bestTime: 61, isTime: true, date: iso(t - 40 * DAY), prVersion: 2 }
  };
  const live = inProgress({ startedAt: t - HOUR, sets: { [BENCH[0]]: [mk(185, 5, t - 600000), mk(185, 4, t - 300000)] }, done: [PUSH[0]], phase: 'exercise', at: 1 });
  const settings = Object.assign({}, PPL, { bwModes: { 'weighted-pullup': 'bw-minus', [PUSH[0]]: 'bw-plus' }, theme: 'light' });
  await seeded(page, { logs, prs, settings, activeWorkout: live, seenRelease: 'v0.61.2' });
  await expect(page.locator('#release-overlay')).toContainText("What's new");   // the five newest notes; v0.61.3's own is past that since v0.61.8
  await page.locator('#release-ack').click();
  expect(await read(page, 'logs')).toEqual(logs);
  expect(await read(page, 'prs')).toEqual(prs);
  expect(await read(page, 'settings')).toEqual(settings);
  expect((await read(page, 'activeWorkout')).activeWorkoutLog).toEqual(live.activeWorkoutLog);

  await page.locator('.resume-card').click();
  await expect(page.locator('.exercise-name')).toHaveText(BENCH[1]);
  await expect(page.locator('.set-indicator.done')).toHaveCount(2);
  await saveSet(page, 5, 185);
  await page.evaluate(() => FORGE.completeWorkout());
  await expect(page.locator('.recap')).toBeVisible();
  const after = await read(page, 'logs');
  expect(after['push-a']).toHaveLength(2);
  expect(after['push-a'][1].exercises[1].sets.map(s => s.reps)).toEqual([5, 4, 5]);
  expect(await read(page, 'prs')).toEqual(prs);   // 225 still stands
});

test('no em dashes in the new words', async ({ page }) => {
  const { raw } = leftOpen();
  await seeded(page, Object.assign(raw, { seenRelease: 'v0.61.2' }));
  expect(await page.locator('#release-overlay').innerText()).not.toContain('—');
  await page.locator('#release-ack').click();
  expect(await stale(page).innerText()).not.toContain('—');
});

// ---- 64: Best Set, at the narrowest phones (layout) ----
for (const width of [360, 320]) {
  test('64: Best set shows the reps at ' + width + ' px (layout)', async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    const t = now();
    const pair = { weight: 102.5, entered: 102.5, reps: 10, repsDisplay: '10', display: '2×102.5 × 10', perHand: true, timestamp: t - DAY };
    await seeded(page, {
      logs: { 'push-b': [entry('push-b', t - 6 * DAY, [move('db-incline-press', 'Dumbbell Incline Press', [pair, pair])])] },
      prs: { 'db-incline-press': { name: 'Dumbbell Incline Press', mode: 'weight', weight: 102.5, entered: 102.5, weightMode: 'free', reps: 10, perHand: true, e1rm: 137, date: iso(t - 6 * DAY), prVersion: 3 },
        'pike-pushup': { name: 'Pike Push-Ups', mode: 'weight', weight: 292.5, entered: 102.5, weightMode: 'bw-plus', reps: 12, e1rm: 400, date: iso(t - 6 * DAY), prVersion: 3 } }
    });
    await start(page, 'push-b');
    for (const [name, want] of [['Dumbbell Incline Press', '2×102.5 × 10'], ['Pike Push-Ups', 'BW+102.5 × 12']]) {
      await openMove(page, name);
      const best = page.locator('.stat-value.pr');
      await expect(best).toHaveText(want);
      const cut = await best.evaluate(n => {
        const r = document.createRange(); r.selectNodeContents(n);
        const box = n.getBoundingClientRect();
        return Array.from(r.getClientRects()).some(c => c.right > box.right + 0.5 || c.bottom > box.bottom + 2) || n.scrollWidth > n.clientWidth;
      });
      expect(cut, name).toBe(false);
      await page.locator('.back-btn').click();
    }
  });
}
