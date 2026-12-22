// v0.61.1: a fix release, from the full review of December 21, 2026. One
// block per bug, numbered as in that review. No features.
const { test, expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');

const DAY = 86400000;
const ago = n => new Date(Date.now() - n * DAY).toISOString();
const PPL = { bodyWeight: 190, workoutSize: 'normal', weightUnit: 'lbs', sizeShift: 33, restPreset: 'short', program: { id: 'ph-ppl' } };
const UL4 = Object.assign({}, PPL, { program: { id: 'ul4', goal: 'hypertrophy', days: 4, experience: 'advanced', startedAt: ago(0.01) } });
const set = (w, r) => ({ weight: w, entered: w, reps: r, repsDisplay: String(r), display: `${w} × ${r}`, timestamp: 1 });
const sets = (w, reps) => reps.map(r => set(w, r));
const move = (id, name, target, list) => Object.assign({ id, name, completed: true, sets: list }, target ? { target } : {});
const entry = (dayId, n, exercises) => ({ dayId, slotId: dayId, size: 'normal', rest: 'short', date: ago(n), completedAt: ago(n), durationMin: 60, exercises });
const BENCH = ['bb-flat-bench', 'Barbell Flat Bench Press'];
const PRS = { 'bb-flat-bench': { name: BENCH[1], mode: 'weight', weight: 300, entered: 300, weightMode: 'free', reps: 5, e1rm: 350, date: ago(90), prVersion: 3 } };

async function seeded(page, { logs, settings, raw } = {}) {
  await page.goto('/seed.html');
  await page.evaluate(([l, s, r]) => {
    localStorage.clear();
    if (l) localStorage.setItem('forge_logs', JSON.stringify(l));
    localStorage.setItem('forge_settings', JSON.stringify(s));
    localStorage.setItem('forge_seenRelease', JSON.stringify('v9.99'));
    Object.keys(r || {}).forEach(k => localStorage.setItem('forge_' + k, JSON.stringify(r[k])));
  }, [logs || null, settings || PPL, raw || null]);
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
async function open(page, dayId, name) {
  await start(page, dayId);
  await page.locator('.wo-item', { hasText: name }).first().click();
}
const saveBtn = page => page.locator('#main-content button.save-set-btn');
async function saveSet(page, reps, weight) {
  if (weight !== undefined) await page.locator('#weight-input').fill(String(weight));
  await page.locator('#reps-input').fill(String(reps));
  const done = await page.locator('.set-indicator.done').count();
  await page.locator('button.save-set-btn', { hasText: 'Save set' }).click();
  await expect(page.locator('.set-indicator.done')).toHaveCount(done + 1);
}
// Sets in the workout in progress. Bench is the second move on Heavy Push.
const activeSets = async page => (await read(page, 'activeWorkout')).activeWorkoutLog.exercises.map(e => e.sets);
const AT = 1;

// ---- 1. Edit a set, tap Skip ----
test('1: Skip while editing a set drops the edit, so the next move saves its own first set', async ({ page }) => {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await seeded(page);
  await open(page, 'push-a', BENCH[1]);
  await saveSet(page, 5, 135);
  await saveSet(page, 5, 135);
  await page.locator('.set-indicator.done').nth(1).click();
  await expect(saveBtn(page)).toContainText('Update set');
  await page.locator('.exercise-header .skip-btn').click();
  await expect(saveBtn(page)).toContainText('Save set');
  await saveSet(page, 6, 95);
  const all = await activeSets(page);
  expect(all[AT].map(s => s.entered)).toEqual([135, 135]);
  expect(all[AT + 1].map(s => s && s.entered)).toEqual([95]);
  // Finishing, Tracker and PRs all still open.
  page.once('dialog', d => d.accept());
  await page.locator('.back-btn').first().click();
  await page.locator('.ov-head .skip-btn', { hasText: 'End' }).click();
  await expect(page.locator('.recap')).toBeVisible();
  await page.locator('.nav-item[data-tab="tracker"]').click();
  await page.locator('.nav-item[data-tab="prs"]').click();
  await expect(page.locator('#main-content')).toContainText(BENCH[1]);
  expect(errors).toEqual([]);
});

test('1: opening another move or finishing the warm-up drops an edit too', async ({ page }) => {
  await seeded(page);
  await open(page, 'push-a', BENCH[1]);
  await saveSet(page, 5, 135);
  await page.evaluate(() => { FORGE.editSet(0); FORGE.goToExercise(2); });
  await expect(saveBtn(page)).toContainText('Save set');
  await page.evaluate(() => { FORGE.goToExercise(1); FORGE.editSet(0); FORGE.goToWarmup(); FORGE.warmupDone(); });
  await expect(saveBtn(page)).toContainText('Save set');
});

const DAMAGED = () => ({
  'push-a': [entry('push-a', 9, [move(...BENCH, '5', sets(185, [5, 5, 5])), move('cg-bench-press', 'Close-Grip Bench Press', '8', [set(95, 8)])]),
    entry('push-a', 3, [move(...BENCH, '5', [null, set(305, 5)])])]
});
const HEALED = () => { const d = DAMAGED(); d['push-a'][1].exercises[0].sets.shift(); return d; };

test('1: a phone already damaged heals on opening: empty sets go, good history stays as it was', async ({ page }) => {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const logs = DAMAGED();
  await seeded(page, { logs, raw: { prs: PRS } });
  const want = HEALED();
  const got = await read(page, 'logs');
  want['push-a'].forEach((e, i) => expect(got['push-a'][i].exercises.map(x => x.sets)).toEqual(e.exercises.map(x => x.sets)));
  expect(got['push-a'].map(e => e.completedAt)).toEqual(logs['push-a'].map(e => e.completedAt));
  await page.locator('.nav-item[data-tab="tracker"]').click();
  await expect(page.locator('#main-content')).toContainText(/\d/);
  await page.locator('.nav-item[data-tab="prs"]').click();
  await expect(page.locator('#main-content')).toContainText(BENCH[1]);
  // The set that broke never got its record. It has it now.
  expect((await read(page, 'prs'))['bb-flat-bench'].weight).toBe(305);
  expect(errors).toEqual([]);
});

test('1: healing never lowers a record, and undamaged history is not rewritten', async ({ page }) => {
  const logs = { 'push-a': [entry('push-a', 3, [move(...BENCH, '5', sets(185, [5, 5, 5]))])] };
  await seeded(page, { logs, raw: { prs: PRS } });
  expect(await read(page, 'logs')).toEqual(logs);
  expect((await read(page, 'prs'))['bb-flat-bench'].weight).toBe(300);
  const hurt = DAMAGED();
  hurt['push-a'][1].exercises[0].sets[1] = set(200, 5);
  await seeded(page, { logs: hurt, raw: { prs: PRS } });
  expect((await read(page, 'prs'))['bb-flat-bench'].weight).toBe(300);
});

test('1: a damaged workout in progress heals too', async ({ page }) => {
  await seeded(page);
  await open(page, 'push-a', BENCH[1]);
  await saveSet(page, 5, 135);
  await page.evaluate(() => {
    FORGE.backToOverview();
    const a = JSON.parse(localStorage.getItem('forge_activeWorkout'));
    a.activeWorkoutLog.exercises[1].sets.unshift(null);
    a.workoutPhase = 'exercise';
    a.currentSetIndex = 2;
    window.__hurt = JSON.stringify(a);
  });
  const hurt = await page.evaluate(() => window.__hurt);
  await page.goto('/seed.html');
  await page.evaluate(h => localStorage.setItem('forge_activeWorkout', h), hurt);
  await openApp(page);
  await page.evaluate(() => FORGE.resumeWorkout());
  await expect(page.locator('.set-indicator.done')).toHaveCount(1);
  await saveSet(page, 5, 140);
  expect((await activeSets(page))[AT].map(s => s.entered)).toEqual([135, 140]);
});

test('1: restoring a backup that holds an empty set heals it', async ({ page }, info) => {
  await seeded(page);
  const file = path.join(info.outputPath(), 'damaged.json');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify({ logs: DAMAGED(), settings: PPL }));
  page.on('dialog', d => d.accept());
  await page.locator('.nav-item[data-tab="settings"]').click();
  await page.locator('#settings-advanced > summary').click();
  await page.setInputFiles('#import-file', file);
  await expect(page.locator('.nav-item[data-tab="home"]')).toHaveClass(/active/);
  expect((await read(page, 'logs'))['push-a'][1].exercises[0].sets.map(s => s && s.entered)).toEqual([305]);
  await page.locator('.nav-item[data-tab="prs"]').click();
  await expect(page.locator('#main-content')).toContainText(BENCH[1]);
});

// ---- 2. Going back to an old program ----
const benchOn = (dayId, n, target, list) => entry(dayId, n, [move(...BENCH, target, list)]);

test('2: back on an old program, a move opens on the newest session at the same reps', async ({ page }) => {
  await seeded(page, { settings: UL4, logs: {
    'ul-upper-a': [benchOn('ul-upper-a', 70, '10-12', sets(100, [12, 11, 10, 10]))],
    'arn-chest-back': [benchOn('arn-chest-back', 7, '10-12', sets(140, [11, 10, 10, 10]))]
  } });
  await open(page, 'ul-upper-a', BENCH[1]);
  await expect(page.locator('#weight-input')).toHaveValue('140');
  await expect(page.locator('#prog-note')).toHaveText('Last time 140 lb × 11. Beat it');
  await expect(page.locator('.stat-card').first()).toContainText('140 lb');
});

test("2: the day's own last session still wins when it is the newest, or the only one at these reps", async ({ page }) => {
  await seeded(page, { settings: UL4, logs: {
    'ul-upper-a': [benchOn('ul-upper-a', 4, '10-12', sets(150, [10, 10, 10, 10]))],
    'arn-chest-back': [benchOn('arn-chest-back', 20, '10-12', sets(140, [11, 10, 10, 10]))],
    // Newer, but a heavy day's five reps: not what this day should open on.
    'push-a': [benchOn('push-a', 2, '5', sets(185, [5, 5, 5]))]
  } });
  await open(page, 'ul-upper-a', BENCH[1]);
  await expect(page.locator('#weight-input')).toHaveValue('150');
});

test('2: old logs with no rep range saved are read by their reps', async ({ page }) => {
  await seeded(page, { settings: UL4, logs: {
    'ul-upper-a': [benchOn('ul-upper-a', 70, '10-12', sets(100, [12, 11, 10, 10]))],
    'hyp-old': [benchOn('hyp-old', 9, null, sets(130, [11, 11, 11, 10]))],
    'push-a': [benchOn('push-a', 2, null, sets(200, [3, 3, 3]))]
  } });
  await open(page, 'ul-upper-a', BENCH[1]);
  await expect(page.locator('#weight-input')).toHaveValue('130');
});

test('2: nothing at these reps anywhere: the weight is still worked out from the day itself', async ({ page }) => {
  await seeded(page, { settings: UL4, logs: {
    'ul-upper-a': [benchOn('ul-upper-a', 5, '5', sets(185, [5, 5, 5]))],
    'push-a': [benchOn('push-a', 2, '3', sets(205, [3, 3, 3]))]
  } });
  await open(page, 'ul-upper-a', BENCH[1]);
  await expect(page.locator('#prog-note')).toContainText('worked out from 185 lb × 5');
});

// ---- 4. Retaking the quiz ----
test('4: a quiz retake has Cancel, and Cancel changes nothing', async ({ page }) => {
  await seeded(page, { settings: Object.assign({}, UL4, { age: 44 }), logs: { 'ul-upper-a': [benchOn('ul-upper-a', 2, '10-12', sets(100, [12, 11, 10, 10]))] } });
  const before = await read(page, 'settings');
  await page.locator('.nav-item[data-tab="settings"]').click();
  await page.evaluate(() => { FORGE.openProgramSheet(); FORGE.retakeQuiz(); });
  await expect(page.locator('.quiz-skip')).toHaveText('Cancel');
  await page.locator('.quiz-opt').first().click();   // also from a later step
  await page.locator('.quiz-skip').click();
  await expect(page.locator('#quiz-overlay')).toHaveCount(0);
  expect(await read(page, 'settings')).toEqual(before);
});

test('4: a first-time user still gets Skip, and Full Body 3 with it', async ({ page }) => {
  await page.goto('/index.html');
  await expect(page.locator('#quiz-overlay')).toBeVisible({ timeout: 10000 });
  await expect(page.locator('.quiz-skip')).toHaveText('Skip');
  await page.locator('.quiz-skip').click();
  expect((await read(page, 'settings')).program).toMatchObject({ id: 'fb3', goal: 'general' });
});

// ---- 5. Saying No to a weight suggestion ----
// Every set at the top of the range, so each session earns the offer again.
const topped = (n, w) => benchOn('ul-upper-a', n, '10-12', sets(w || 145, [12, 12, 12, 12]));
async function withLogs(page, list) {
  await page.goto('/seed.html');
  await page.evaluate(l => {
    localStorage.setItem('forge_logs', JSON.stringify(l));
    localStorage.removeItem('forge_activeWorkout');
  }, { 'ul-upper-a': list });
  await openApp(page);
  await open(page, 'ul-upper-a', BENCH[1]);
}

test('5: a No holds for 3 sessions of that move, then the offer comes back', async ({ page }) => {
  await seeded(page, { settings: UL4, logs: { 'ul-upper-a': [topped(12), topped(8)] } });
  await open(page, 'ul-upper-a', BENCH[1]);
  await page.locator('#coach-no').click();
  await expect(page.locator('#coach-overlay')).toHaveCount(0);
  const was = [topped(12), topped(8)];
  // The No happened today; the sessions after it are logged from then on.
  const after = i => Object.assign(topped(0), { completedAt: new Date(Date.now() + i * 1000).toISOString(), date: new Date(Date.now() + i * 1000).toISOString() });
  const later = [];
  for (let i = 1; i <= 3; i++) {
    later.push(after(i));   // the session of the No itself, then the ones that stay quiet
    await withLogs(page, was.concat(later));
    await expect(page.locator('#weight-input')).toHaveValue('145');
    await expect(page.locator('#coach-overlay')).toHaveCount(0);
  }
  await withLogs(page, was.concat(later, [after(4)]));
  await expect(page.locator('#coach-yes')).toContainText('Go to 155 lb');
});

test('5: the No is for that weight only: a new weight is offered at once', async ({ page }) => {
  await seeded(page, { settings: UL4, logs: { 'ul-upper-a': [topped(12), topped(8)] } });
  await open(page, 'ul-upper-a', BENCH[1]);
  await page.locator('#coach-no').click();
  await withLogs(page, [topped(12), topped(8), topped(4, 165), topped(2, 165)]);
  await expect(page.locator('#coach-yes')).toContainText('Go to 175 lb');
});

// ---- 6. Leaving the recap by the bottom tabs ----
test('6: any bottom tab ends a finished workout, as Done does', async ({ page }) => {
  await seeded(page);
  for (const tab of ['settings', 'home']) {
    await open(page, 'push-a', BENCH[1]);
    await saveSet(page, 5, 135);
    page.once('dialog', d => d.accept());
    await page.locator('.back-btn').first().click();
    await page.locator('.ov-head .skip-btn', { hasText: 'End' }).click();
    await expect(page.locator('.recap')).toBeVisible();
    await page.locator(`.nav-item[data-tab="${tab}"]`).click();
    await expect(page.locator('.recap')).toHaveCount(0);
    await page.locator('.nav-item[data-tab="home"]').click();
    await expect(page.locator('.ro-label')).not.toContainText('In progress');
    await expect(page.locator('.start-btn')).toBeVisible();
  }
  expect((await read(page, 'logs'))['push-a']).toHaveLength(2);
});

test('6: a workout still going survives a trip to another tab', async ({ page }) => {
  await seeded(page);
  await open(page, 'push-a', BENCH[1]);
  await saveSet(page, 5, 135);
  await page.locator('.nav-item[data-tab="settings"]').click();
  await page.locator('.nav-item[data-tab="home"]').click();
  await expect(page.locator('.ro-label')).toContainText('In progress');
  expect((await activeSets(page))[AT]).toHaveLength(1);
});

// ---- 8. Double taps and a blank weight ----
test('8: two quick taps on Save set log one set, and so do two on Update set', async ({ page }) => {
  await seeded(page);
  await open(page, 'push-a', BENCH[1]);
  await page.locator('#weight-input').fill('135');
  const twice = () => page.evaluate(() => { for (let i = 0; i < 2; i++) document.querySelector('#main-content button.save-set-btn').click(); });
  await twice();
  await expect(page.locator('.set-indicator.done')).toHaveCount(1);
  await page.locator('.set-indicator.done').first().click();
  await expect(saveBtn(page)).toContainText('Update set');
  await twice();
  await expect(page.locator('.set-indicator.done')).toHaveCount(1);
  // Half a second later the same tap is a new set.
  await page.waitForTimeout(600);
  await saveBtn(page).click();
  await expect(page.locator('.set-indicator.done')).toHaveCount(2);
});

test('8: a blank weight asks for one instead of logging 0; a typed 0 saves', async ({ page }) => {
  await seeded(page);
  await open(page, 'push-a', BENCH[1]);
  await expect(page.locator('#weight-input')).toHaveValue('');
  await expect(page.locator('#load-need')).toBeHidden();
  await saveBtn(page).click();
  await expect(page.locator('.set-indicator.done')).toHaveCount(0);
  await expect(page.locator('#load-need')).toBeVisible();
  await expect(page.locator('#load-need')).toHaveText('Enter the weight. No weight? Type 0.');
  await page.locator('#weight-input').fill('0');
  await saveBtn(page).click();
  await expect(page.locator('.set-indicator.done')).toHaveCount(1);
  // Clearing the box while editing asks as well, and the set stays as it was.
  await page.locator('.set-indicator.done').first().click();
  await page.locator('#weight-input').fill('');
  await saveBtn(page).click();
  await expect(page.locator('#load-need')).toBeVisible();
  expect((await activeSets(page))[AT].map(s => s.entered)).toEqual([0]);
});

test('8: a bodyweight move with the box empty still saves', async ({ page }) => {
  await seeded(page);
  await open(page, 'pull-a', 'Pull-Ups');
  await page.locator('#weight-input').fill('');
  await saveSet(page, 5);
  expect((await activeSets(page)).flat().map(s => s.display)).toEqual(['BW+0 × 5']);
});

// ---- The release itself ----
test("What's new covers v0.61.1 in plain words, with no em dashes", async ({ page }) => {
  await page.goto('/seed.html');
  await page.evaluate(s => {
    localStorage.clear();
    localStorage.setItem('forge_settings', JSON.stringify(s));
    localStorage.setItem('forge_seenRelease', JSON.stringify('v0.61'));
  }, PPL);
  await page.goto('/index.html');
  // A phone coming from v0.61 gets every newer release on one card.
  await expect(page.locator('#release-overlay')).toContainText('v0.61.1', { timeout: 10000 });
  expect(await page.locator('#release-overlay').textContent()).not.toMatch(/\u2014/);
});
