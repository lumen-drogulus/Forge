// v0.52: the fix release from the Gemini review. One test (or a few) per fix,
// named by the review point it covers.
const { test, expect } = require('./no-splash');
const { sayYes } = require('./ask');
const fs = require('fs');
const path = require('path');

const DAY = 86400000;
const ago = n => new Date(Date.now() - n * DAY).toISOString();
const PPL = { bodyWeight: 190, workoutSize: 'normal', weightUnit: 'lbs', sizeShift: 33, program: { id: 'ph-ppl' } };
const benchSet = (w, r) => ({ weight: w, entered: w, reps: r, repsDisplay: String(r), display: `${w} × ${r}`, timestamp: 1 });
const entry = (dayId, at, exercises, extra) => Object.assign({ dayId, slotId: dayId, size: 'normal', date: at, completedAt: at, durationMin: 60, exercises }, extra || {});

async function seeded(page, { logs, settings, raw } = {}) {
  await page.goto('/seed.html');
  await page.evaluate(([l, s, r]) => {
    localStorage.clear();
    if (l) localStorage.setItem('forge_logs', JSON.stringify(l));
    if (r) Object.keys(r).forEach(k => localStorage.setItem(k, r[k]));
    localStorage.setItem('forge_settings', JSON.stringify(s));
    localStorage.setItem('forge_seenRelease', JSON.stringify('v9.99'));
  }, [logs || null, settings || PPL, raw || null]);
  await page.goto('/index.html');
  await expect(page.locator('#splash')).toHaveCount(0, { timeout: 10000 });
}
const read = (page, key) => page.evaluate(k => JSON.parse(localStorage.getItem('forge_' + k)), key);
const dialogs = page => { const seen = []; page.on('dialog', d => { seen.push(d.message()); d.accept(); }); return seen; };

async function start(page, dayId) {
  if (dayId) await page.evaluate(d => FORGE.pickDay(d), dayId);
  await page.locator('.start-btn').click();
  await page.locator('.start-confirm').click();
  await expect(page.locator('.workout-overview-list')).toBeVisible();
}
async function logBench(page) {
  await page.locator('.wo-item', { hasText: 'Barbell Flat Bench Press' }).click();
  await page.locator('#weight-input').fill('135');
  await page.locator('#reps-input').fill('5');
  await page.locator('button.save-set-btn', { hasText: 'Save set' }).click();
  await expect(page.locator('.set-indicator.done')).toHaveCount(1);
}
async function logFirst(page, w) {
  await page.locator('.wo-item').nth(1).click();
  if (await page.locator('#weight-input').count()) await page.locator('#weight-input').fill(String(w || 100));
  if (await page.locator('#reps-input').count()) await page.locator('#reps-input').fill('5');
  if (await page.locator('#seconds-input').count()) await page.locator('#seconds-input').fill('30');
  await page.locator('button.save-set-btn', { hasText: 'Save set' }).click();
  await expect(page.locator('.set-indicator.done')).toHaveCount(1);
}
async function finish(page) {
  await page.locator('.back-btn').first().click();
  await page.locator('.ov-head .skip-btn', { hasText: 'End' }).click();
  await sayYes(page);
}

// ---- 50: a failed save keeps the workout ----
test('50: a workout that can\'t be saved stays open, and saves once when space comes back', async ({ page }) => {
  await seeded(page);
  const seen = dialogs(page);
  await start(page);
  await logBench(page);
  await page.evaluate(() => {
    window.__full = true;
    const orig = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (window.__full && k === 'forge_logs') throw new DOMException('full', 'QuotaExceededError');
      return orig.call(this, k, v);
    };
  });
  await finish(page);
  await expect.poll(() => seen.some(m => /couldn.t save this workout/i.test(m))).toBe(true);
  await expect(page.locator('.recap')).toHaveCount(0);
  expect(await read(page, 'logs')).toBeNull();
  const active = await read(page, 'activeWorkout');
  expect(active.activeWorkoutLog.exercises.find(e => e.id === 'bb-flat-bench').sets).toHaveLength(1);

  await page.evaluate(() => { window.__full = false; });
  await page.locator('.ov-head .skip-btn', { hasText: 'End' }).click();
  await sayYes(page);
  await expect(page.locator('.recap')).toBeVisible();
  await page.locator('.complete-btn').click();
  expect((await read(page, 'logs'))['push-a']).toHaveLength(1);
});

test('50: finishing twice saves one workout', async ({ page }) => {
  await seeded(page);
  await start(page);
  await logBench(page);
  await page.evaluate(() => { FORGE.completeWorkout(); FORGE.completeWorkout(); });
  await expect(page.locator('.recap')).toBeVisible();
  await page.locator('.complete-btn').click();
  expect((await read(page, 'logs'))['push-a']).toHaveLength(1);
});

// ---- 49: unreadable history is kept, not overwritten ----
test('49: unreadable workouts are copied aside, the app says so, and a backup carries the copy', async ({ page }, info) => {
  const seen = dialogs(page);
  await seeded(page, { raw: { forge_logs: '{"push-a": [broken' } });
  await expect.poll(() => seen.some(m => /couldn.t read some of your saved data/.test(m))).toBe(true);
  const keys = await page.evaluate(() => Object.keys(localStorage));
  const copy = keys.find(k => /^forge_logs_unreadable_\d+$/.test(k));
  expect(copy).toBeTruthy();
  expect(await page.evaluate(k => localStorage.getItem(k), copy)).toBe('{"push-a": [broken');
  await page.click('.nav-item[data-tab="settings"]');
  await page.locator('#settings-advanced > summary').click();
  const dl = page.waitForEvent('download');
  await page.locator('.action-btn', { hasText: 'Back up data' }).click();
  const file = info.outputPath('backup.json');
  await (await dl).saveAs(file);
  expect(JSON.parse(fs.readFileSync(file, 'utf8')).unreadable[copy]).toBe('{"push-a": [broken');
});

// ---- 59: restore checks the file and can be undone ----
test('59: a damaged backup is turned away and nothing changes', async ({ page }, info) => {
  const logs = { 'push-a': [entry('push-a', ago(1), [{ id: 'bb-flat-bench', name: 'Barbell Flat Bench Press', completed: true, sets: [benchSet(185, 5)] }])] };
  await seeded(page, { logs });
  const before = await page.evaluate(() => localStorage.getItem('forge_logs'));
  const file = info.outputPath('bad.json');
  fs.writeFileSync(file, JSON.stringify({ logs: { 'push-a': 'not a list' }, settings: {} }));
  const seen = dialogs(page);
  await page.click('.nav-item[data-tab="settings"]');
  await page.locator('#settings-advanced > summary').click();
  await page.setInputFiles('#import-file', file);
  await expect.poll(() => seen.some(m => /Nothing was changed/.test(m))).toBe(true);
  expect(await page.evaluate(() => localStorage.getItem('forge_logs'))).toBe(before);
  expect(await read(page, 'preRestore')).toBeNull();
});

test('59: a restore that runs out of room puts the phone back', async ({ page }, info) => {
  const mine = { 'push-a': [entry('push-a', ago(2), [{ id: 'bb-flat-bench', name: 'Barbell Flat Bench Press', completed: true, sets: [benchSet(185, 5)] }])] };
  await seeded(page, { logs: mine });
  const before = await page.evaluate(() => localStorage.getItem('forge_logs'));
  const file = info.outputPath('big.json');
  fs.writeFileSync(file, JSON.stringify({ logs: {}, prs: { x: { name: 'X', weight: 1 } }, settings: PPL, completedDays: [] }));
  await page.evaluate(() => {
    const orig = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (k === 'forge_prs' && !window.__done) { window.__done = true; throw new DOMException('full', 'QuotaExceededError'); }
      return orig.call(this, k, v);
    };
  });
  const seen = dialogs(page);
  await page.click('.nav-item[data-tab="settings"]');
  await page.locator('#settings-advanced > summary').click();
  await page.setInputFiles('#import-file', file);
  await sayYes(page);
  await expect.poll(() => seen.some(m => /put back what was on the phone/.test(m))).toBe(true);
  expect(await page.evaluate(() => localStorage.getItem('forge_logs'))).toBe(before);
  expect(await read(page, 'preRestore')).toBeNull();
});

test('59: Undo last restore puts back what was on the phone', async ({ page }, info) => {
  const mine = { 'push-a': [entry('push-a', ago(2), [{ id: 'bb-flat-bench', name: 'Barbell Flat Bench Press', completed: true, sets: [benchSet(185, 5)] }])] };
  const theirs = { 'pull-a': [entry('pull-a', ago(1), [{ id: 'bb-bent-row', name: 'Barbell Bent-Over Row', completed: true, sets: [benchSet(155, 5)] }])] };
  await seeded(page, { logs: mine, settings: Object.assign({}, PPL, { bodyWeight: 172 }) });
  const file = info.outputPath('other.json');
  fs.writeFileSync(file, JSON.stringify({ logs: theirs, prs: {}, settings: Object.assign({}, PPL, { bodyWeight: 230 }), completedDays: [] }));
  await page.click('.nav-item[data-tab="settings"]');
  await page.locator('#settings-advanced > summary').click();
  await page.setInputFiles('#import-file', file);
  await sayYes(page);
  await expect(page.locator('.nav-item[data-tab="home"]')).toHaveClass(/active/);
  expect(Object.keys(await read(page, 'logs'))).toEqual(['pull-a']);
  expect((await read(page, 'settings')).bodyWeight).toBe(230);

  await page.click('.nav-item[data-tab="settings"]');
  await page.locator('#settings-advanced > summary').click();
  await page.locator('#undo-restore').click();
  await sayYes(page);
  expect(Object.keys(await read(page, 'logs'))).toEqual(['push-a']);
  expect((await read(page, 'settings')).bodyWeight).toBe(172);
  expect(await read(page, 'preRestore')).toBeNull();
  await page.click('.nav-item[data-tab="settings"]');
  await page.locator('#settings-advanced > summary').click();
  await expect(page.locator('#undo-restore')).toHaveCount(0);
});

// ---- 63 / 27: body weight only changes when a real new number is typed ----
test('63: switching kg and lb back and forth never moves body weight', async ({ page }) => {
  await seeded(page, { settings: Object.assign({}, PPL, { bodyWeight: 187 }) });
  await page.click('.nav-item[data-tab="settings"]');
  for (let i = 0; i < 4; i++) {
    await page.locator('#units-weight button', { hasText: /^kg$/ }).click();
    await page.locator('#units-weight button', { hasText: /^lb$/ }).click();
  }
  expect((await read(page, 'settings')).bodyWeight).toBe(187);
});

test('27: a body weight that makes no sense is refused', async ({ page }) => {
  await seeded(page);
  const seen = dialogs(page);
  await page.click('.nav-item[data-tab="settings"]');
  for (const bad of ['5', '9000']) {
    await page.locator('#settings-bw').fill(bad);
    await page.locator('button', { hasText: 'Save settings' }).click();
    await expect.poll(() => seen.some(m => /between 50 and 800/.test(m))).toBe(true);
    seen.length = 0;
  }
  expect((await read(page, 'settings')).bodyWeight).toBe(190);
});

// ---- 68: double progression prefill ----
const bench = sets => ({ 'push-a': [entry('push-a', ago(1), [{ id: 'bb-flat-bench', name: 'Barbell Flat Bench Press', completed: true, target: '5', sets }])] });
// v0.55: two sessions in a row, for the 2-for-2 step up.
const bench2 = sets => ({ 'push-a': [3, 1].map(n => entry('push-a', ago(n), [{ id: 'bb-flat-bench', name: 'Barbell Flat Bench Press', completed: true, target: '5', sets }])) });
async function openBench(page) {
  await start(page, 'push-a');
  await page.locator('.wo-item', { hasText: 'Barbell Flat Bench Press' }).click();
}

// v0.55: the step up is a suggestion (ACSM 2-for-2) and lands on a weight
// real plates make: 185 is 45 + 70 a side, 190 needs 2.5s, so 195.
test('68 (v0.55): two sessions at the top offer 195 lb; nothing moves until it is tapped', async ({ page }) => {
  await seeded(page, { logs: bench2([benchSet(185, 5), benchSet(185, 5), benchSet(185, 5), benchSet(185, 5)]) });
  await openBench(page);
  await expect(page.locator('#coach-yes')).toContainText('Go to 195 lb');
  await expect(page.locator('#weight-input')).toHaveValue('185');
  await page.locator('#coach-yes').click();
  await expect(page.locator('#coach-overlay')).toHaveCount(0);
  await expect(page.locator('#weight-input')).toHaveValue('195');
  await expect(page.locator('#reps-input')).toHaveValue('5');
  await expect(page.locator('#prog-note')).toContainText('Up to 195 lb');
});

test('68 (v0.55): one session at the top is not enough to offer a step up', async ({ page }) => {
  await seeded(page, { logs: bench([benchSet(185, 5), benchSet(185, 5), benchSet(185, 5), benchSet(185, 5)]) });
  await openBench(page);
  await expect(page.locator('#weight-input')).toHaveValue('185');
  await expect(page.locator('#coach-overlay')).toHaveCount(0);
});

test('68: a missed rep keeps the weight and asks you to beat it', async ({ page }) => {
  await seeded(page, { logs: bench([benchSet(185, 5), benchSet(185, 5), benchSet(185, 4), benchSet(185, 3)]) });
  await openBench(page);
  await expect(page.locator('#weight-input')).toHaveValue('185');
  await expect(page.locator('#prog-note')).toContainText('Beat it');
});

test('68 (v0.55): on kg the step up lands on the 20 kg bar plus 2.5 kg pairs', async ({ page }) => {
  await seeded(page, { logs: bench2([benchSet(185, 5), benchSet(185, 5), benchSet(185, 5), benchSet(185, 5)]), settings: Object.assign({}, PPL, { weightUnit: 'kg' }) });
  await openBench(page);
  await expect(page.locator('#coach-yes')).toContainText('Go to 85 kg');   // 83.9 kg: the next 20 + 5k is 85
  await page.locator('#coach-yes').click();
  await expect(page.locator('#weight-input')).toHaveValue('85');
});

// v0.55 (backlog 13): no time-off cut. Three weeks away opens on 185 and the app says welcome back.
test('13 (v0.55): three weeks away keeps the weight, after a welcome back', async ({ page }) => {
  const logs = bench([benchSet(185, 5), benchSet(185, 5), benchSet(185, 4), benchSet(185, 4)]);
  logs['push-a'][0].date = logs['push-a'][0].completedAt = ago(21);
  await seeded(page, { logs });
  await expect(page.locator('#welcome-overlay')).toBeVisible();
  await page.locator('#welcome-go').click();
  await expect(page.locator('#welcome-overlay')).toHaveCount(0);
  await openBench(page);
  await expect(page.locator('#weight-input')).toHaveValue('185');
  await expect(page.locator('#prog-note')).toContainText('Beat it');
});

test('68: a new rep range works the weight out from last time', async ({ page }) => {
  const logs = { 'push-a': [entry('push-a', ago(1), [{ id: 'incline-bb-press', name: 'Incline Barbell Press', completed: true, target: '3-5', sets: [benchSet(135, 5)] }])] };
  await seeded(page, { logs });
  await start(page, 'push-a');
  await page.locator('.wo-item', { hasText: 'Incline Barbell Press' }).click();
  await expect(page.locator('#weight-input')).toHaveValue('125');   // 135 × 5 is about 131 × 6; v0.55: down to a loadable 125
  await expect(page.locator('#reps-input')).toHaveValue('6');
  await expect(page.locator('#prog-note')).toContainText('New rep range');
});

test('68: the planned weight saves exactly on every set, even on kg', async ({ page }) => {
  await seeded(page, { logs: bench([benchSet(185, 5), benchSet(185, 4)]), settings: Object.assign({}, PPL, { weightUnit: 'kg' }) });
  await openBench(page);
  await expect(page.locator('#weight-input')).toHaveValue('83.9');
  await page.locator('button.save-set-btn', { hasText: 'Save set' }).click();
  await expect(page.locator('.set-indicator.done')).toHaveCount(1);
  await page.locator('#weight-input').waitFor();
  await expect(page.locator('#weight-input')).toHaveValue('83.9');
  await page.waitForTimeout(600);   // v0.61.1: a second save within half a second is a double tap
  await page.locator('button.save-set-btn', { hasText: 'Save set' }).click();
  await expect(page.locator('.set-indicator.done')).toHaveCount(2);
  const saved = await read(page, 'activeWorkout');
  expect(saved.activeWorkoutLog.exercises.find(e => e.id === 'bb-flat-bench').sets.map(x => x.weight)).toEqual([185, 185]);
});

test('13 (v0.55): four weeks away keeps the weight too, and never names the days away', async ({ page }) => {
  const logs = bench([benchSet(185, 5), benchSet(185, 5), benchSet(185, 4), benchSet(185, 4)]);
  logs['push-a'][0].date = logs['push-a'][0].completedAt = ago(30);
  await seeded(page, { logs });
  await expect(page.locator('#welcome-overlay')).toBeVisible();
  await expect(page.locator('#welcome-overlay')).not.toContainText(/\d+ days/);
  await page.locator('#welcome-go').click();
  await openBench(page);
  await expect(page.locator('#weight-input')).toHaveValue('185');
  await expect(page.locator('#prog-note')).not.toContainText('% off');
});

test('68: an old log at high reps converts, capped at 12 reps, instead of reading as a bump', async ({ page }) => {
  const sets = [benchSet(100, 15), benchSet(100, 15), benchSet(100, 15), benchSet(100, 15)];
  const logs = { 'push-a': [entry('push-a', ago(1), [{ id: 'bb-flat-bench', name: 'Barbell Flat Bench Press', completed: true, sets }])] };
  await seeded(page, { logs });
  await openBench(page);
  await expect(page.locator('#weight-input')).toHaveValue('115');   // 100 × 1.4 / 1.167 = 120; v0.55: down to a loadable 115
  await expect(page.locator('#prog-note')).toContainText('New rep range');
});

// ---- 73: a swapped day doesn't skip the scheduled one ----
test('73: doing Heavy Legs instead of Heavy Pull leaves Heavy Pull next, then Volume Push', async ({ page }) => {
  const logs = { 'push-a': [entry('push-a', ago(2), [{ id: 'bb-flat-bench', name: 'Barbell Flat Bench Press', completed: true, sets: [benchSet(185, 5)] }])] };
  await seeded(page, { logs });
  await expect(page.locator('.ro-name')).toHaveText('Heavy Pull');
  await start(page, 'legs-a');
  await logFirst(page);
  await finish(page);
  await page.locator('.complete-btn').click();
  await expect(page.locator('.ro-name')).toHaveText('Heavy Pull');
  await start(page);
  await logFirst(page);
  await finish(page);
  await page.locator('.complete-btn').click();
  await expect(page.locator('.ro-name')).toHaveText('Volume Push');
});

// ---- 69: going back to a program starts it at Day 1 ----
test('69: switching back to a program you ran before starts at its first day', async ({ page }) => {
  await seeded(page, { settings: { bodyWeight: 190, workoutSize: 'normal', weightUnit: 'lbs', program: { id: 'fb3' } } });
  await expect(page.locator('.ro-name')).toHaveText('Squat Day');
  await start(page);
  await logFirst(page, 135);
  await finish(page);
  await page.locator('.complete-btn').click();
  await expect(page.locator('.ro-name')).toHaveText('Deadlift Day');
  for (const name of ['Power/Hypertrophy PPL', 'Full Body 3']) {
    await page.click('.nav-item[data-tab="settings"]');
    await page.locator('button', { hasText: 'Change program' }).click();
    await page.locator('.pick-row', { hasText: name }).first().click();
    await sayYes(page);
  }
  await page.click('.nav-item[data-tab="home"]');
  await expect(page.locator('.ro-name')).toHaveText('Squat Day');
  expect((await read(page, 'settings')).program.startedAt).toEqual(expect.any(String));
});

// ---- 38: timed carries show in exercise history ----
test('38: a timed carry shows in its history by time', async ({ page }) => {
  await seeded(page);
  await page.evaluate(() => FORGE.pickDay('legs-a'));
  await page.locator('.start-btn').click();
  await page.evaluate(() => FORGE.pickStartSize('normal'));
  await page.locator('.start-confirm').click();
  await page.locator('.wo-item', { hasText: 'Farmer Carry' }).click();
  await page.locator('#weight-input').fill('50');
  await page.locator('#seconds-input').fill('52');
  await page.locator('button.save-set-btn', { hasText: 'Save set' }).click();
  await finish(page);
  await page.locator('.complete-btn').click();
  await page.evaluate(() => { FORGE.openHistory('farmer-carry'); FORGE.histMetric('volume'); });
  await expect(page.locator('.hist-row')).toHaveCount(1);
  await expect(page.locator('.hist-row-vol').first()).toHaveText('52s');
  await expect(page.locator('.hist-big small')).toHaveText('total time');
});

// ---- 42: volume says kg on kg ----
test('42: history volume reads kg moved on kg', async ({ page }) => {
  await seeded(page, { logs: bench([benchSet(185, 5), benchSet(185, 5)]), settings: Object.assign({}, PPL, { weightUnit: 'kg' }) });
  await page.evaluate(() => { FORGE.openHistory('bb-flat-bench'); FORGE.histMetric('volume'); });
  await expect(page.locator('.hist-big small')).toHaveText('kg moved');
});

// ---- 29: help text matches the button ----
test('29: no screen tells you to delete a workout', () => {
  const app = fs.readFileSync(path.join(__dirname, '..', 'js', 'app.js'), 'utf8');
  expect(app).not.toMatch(/delete a workout/i);
});

// ---- v0.52.1: found testing v0.52 live ----
test('50: a workout saved, then reopened after a crash, still saves only once', async ({ page }) => {
  await seeded(page);
  await start(page);
  await logBench(page);
  const inFlight = await page.evaluate(() => localStorage.getItem('forge_activeWorkout'));
  expect(inFlight).toBeTruthy();
  await finish(page);
  await expect(page.locator('.recap')).toBeVisible();
  await page.locator('.complete-btn').click();
  expect((await read(page, 'logs'))['push-a']).toHaveLength(1);
  // The phone died after the save but before the workout was cleared: it comes back in progress.
  // Put it back before the app's own scripts run (leaving the page saves its state over it).
  await page.addInitScript(w => {
    if (sessionStorage.getItem('crashed')) return;
    sessionStorage.setItem('crashed', '1');
    localStorage.setItem('forge_activeWorkout', w);
  }, inFlight);
  await page.reload();
  await expect(page.locator('#splash')).toHaveCount(0, { timeout: 10000 });
  await page.locator('.resume-card').click();
  await page.locator('.back-btn').first().click();
  await page.locator('.ov-head .skip-btn', { hasText: 'End' }).click();
  await sayYes(page);
  await expect(page.locator('.recap')).toBeVisible();
  await page.locator('.complete-btn').click();
  expect((await read(page, 'logs'))['push-a']).toHaveLength(1);
});

test('69: an old backup with no program picks up the cycle where its workouts left off', async ({ page }, info) => {
  await seeded(page, { settings: Object.assign({}, PPL, { program: { id: 'ph-ppl', startedAt: new Date().toISOString() } }) });
  const logs = { 'pull-a': [entry('pull-a', ago(8), [{ id: 'bb-bent-row', name: 'Barbell Bent-Over Row', completed: true, sets: [benchSet(155, 5)] }])] };
  const file = info.outputPath('old.json');
  fs.writeFileSync(file, JSON.stringify({ logs, prs: {}, settings: { workoutSize: 'normal' }, completedDays: [] }));
  await page.click('.nav-item[data-tab="settings"]');
  await page.locator('#settings-advanced > summary').click();
  await page.setInputFiles('#import-file', file);
  await sayYes(page);
  await expect(page.locator('.nav-item[data-tab="home"]')).toHaveClass(/active/);
  await expect(page.locator('.ro-name')).toHaveText('Heavy Legs');
  expect((await read(page, 'settings')).program.startedAt).toBeUndefined();
});

test('last time card lists the reps when the sets differ', async ({ page }) => {
  await seeded(page, { logs: bench([benchSet(185, 5), benchSet(185, 3)]) });
  await openBench(page);
  await expect(page.locator('.stat-card').first()).toContainText('5, 3');
  await expect(page.locator('#prog-note')).toContainText('Last time 185 lb × 5');
});
