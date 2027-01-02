// The store app's storage, seen from the app (backlog 114): FORGE itself runs on
// a made-up phone (tests/store-app.js) and saves to files. The files on their own
// are tested in storage-files.spec.js, the browser version by every other spec.
const { test: base, expect } = require('./no-splash');
const { sayYes, sayNo, sayOK } = require('./ask');
const folder = require('./folder.js');
const { fakePhone, lib, onPhone, fill, setFault, open, boxOf } = require('./store-app');
const fs = require('fs');

const test = base.extend({
  platform: ['android', { option: true }],
  page: async ({ page, platform }, use) => { await page.addInitScript(fakePhone, platform); await use(page); }
});

const DAY = 86400000;
const ago = n => new Date(Date.now() - n * DAY).toISOString();
const PPL = { bodyWeight: 190, workoutSize: 'normal', weightUnit: 'lbs', sizeShift: 33, restPreset: 'recommended', program: { id: 'ph-ppl' } };
const benchSet = (w, r) => ({ weight: w, entered: w, reps: r, repsDisplay: String(r), display: `${w} \u00d7 ${r}`, timestamp: 1 });
const bench = sets => ({ id: 'bb-flat-bench', name: 'Barbell Flat Bench Press', completed: true, sets });
const entry = (n, w, extra) => Object.assign({ dayId: 'push-a', slotId: 'push-a', size: 'normal', date: ago(n), completedAt: ago(n), startedAt: Date.now() - n * DAY - 36e5, durationMin: 60, exercises: [bench([benchSet(w, 5)])] }, extra);
const LOGS = n => ({ 'push-a': Array.from({ length: n }, (_, i) => entry(n - i, 135 + i)) });
const SEEN = { seenRelease: 'v9.99', phoneBackup: { on: true, at: ago(1) } };
const ME = n => Object.assign({ logs: LOGS(n), settings: PPL }, SEEN);

const settled = page => expect.poll(async () => JSON.stringify(await onPhone(page))).not.toBe('"closed"');
async function start(page) {
  await page.evaluate(() => FORGE.pickDay('push-a'));
  await page.locator('.start-btn').click();
  await page.locator('.start-confirm').click();
  await page.locator('.wo-item', { hasText: 'Barbell Flat Bench Press' }).click();
}
async function set(page, w, r = 3) {
  await page.locator('#weight-input').fill(String(w));
  await page.locator('#reps-input').fill(String(r));
  await page.waitForTimeout(700);   // past the double-tap guard
  await page.locator('button.save-set-btn', { hasText: 'Save set' }).click();
}
async function end(page) {
  await page.locator('.back-btn').first().click();
  await page.locator('.ov-head .skip-btn', { hasText: 'End' }).click();
  await sayYes(page);
}
const openSets = p => (p.activeWorkout ? p.activeWorkout.activeWorkoutLog.exercises.find(e => e.id === 'bb-flat-bench').sets.length : 0);
const count = p => Object.values(p.logs || {}).reduce((n, l) => n + l.length, 0);

test('a whole workout lives in files: nothing of it in the web view, and it is there on the next open', async ({ page }) => {
  await fill(page, ME(2));
  await open(page);
  await start(page);
  await set(page, 100);
  await expect(page.locator('.set-indicator.done')).toHaveCount(1);
  expect(openSets(await onPhone(page))).toBe(1);
  await set(page, 100);
  await expect(page.locator('.set-indicator.done')).toHaveCount(2);
  await end(page);
  await expect(page.locator('.recap')).toBeVisible();
  let p = await onPhone(page);
  expect(count(p)).toBe(3);
  await page.locator('.complete-btn').click();
  await expect.poll(async () => openSets(await onPhone(page))).toBe(0);
  expect(await page.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('forge_')))).toEqual([]);
  await open(page);
  p = await onPhone(page);
  expect([count(p), p.completedDays.length, p.settings.program.id]).toEqual([3, 3, 'ph-ppl']);
  await expect(page.locator('#quiz-overlay')).toHaveCount(0);
  await expect(page.locator('.start-btn')).toBeVisible();
});

test('the screen moves on only when the set is on the phone, and a second tap meanwhile adds nothing', async ({ page }) => {
  await fill(page, ME(2));
  await open(page);
  await start(page);
  await setFault(page, { slow: 900 });
  await set(page, 100);
  await page.waitForTimeout(700);
  await expect(page.locator('.set-indicator.done')).toHaveCount(0);
  await page.evaluate(() => FORGE.saveSet());
  await expect(page.locator('.set-indicator.done')).toHaveCount(1);
  expect(openSets(await onPhone(page))).toBe(1);
  await setFault(page, {});
});

for (const at of [1, 2, 3]) test(`the app dies in write ${at} after Save set: the workout opens again with every set before it`, async ({ page }) => {
  await fill(page, ME(2));
  await open(page);
  await start(page);
  await set(page, 100);
  await expect(page.locator('.set-indicator.done')).toHaveCount(1);
  await settled(page);
  await page.evaluate(n => localStorage.setItem('fs-fault', JSON.stringify({ dieAt: window.phone.writes.length + n })), at);
  await set(page, 200, 5);   // a record, so the history is written too
  await expect.poll(() => page.evaluate(() => !!window.phone.dead), { timeout: 5000 }).toBe(true).catch(e => { if (at < 3) throw e; });
  const sets = openSets(await onPhone(page));
  expect(sets).toBeGreaterThanOrEqual(at === 1 ? 1 : 2);
  await setFault(page, {});
  await open(page);
  const p = await onPhone(page);
  expect([count(p), openSets(p)]).toEqual([2, sets]);
  if (sets === 2) {   // the record the set made is back, even if it never got written
    await expect.poll(async () => ((await onPhone(page)).prs['bb-flat-bench'] || {}).weight).toBe(200);
  }
});

test('the app dies after a finished workout is saved and before it is cleared: it is in the history once, and not open', async ({ page }) => {
  const live = { dayId: 'push-a', workoutPhase: 'exercise', currentExerciseIndex: 1, currentSetIndex: 1, workoutStartTime: 1234, activeWorkoutLog: { dayId: 'push-a', slotId: 'push-a', size: 'normal', date: ago(0), exercises: [bench([benchSet(150, 5)])] } };
  await fill(page, Object.assign(ME(2), { logs: { 'push-a': [entry(1, 135), entry(0, 150, { startedAt: 1234 })] }, activeWorkout: live }));
  await open(page);
  await expect(page.locator('.resume-card')).toHaveCount(0);
  await expect.poll(async () => { const p = await onPhone(page); return [count(p), !!p.activeWorkout]; }).toEqual([2, false]);
});

test('a finished workout that was open again with sets done since stays open, and Complete adds them once', async ({ page }) => {
  const done = Date.now() - 36e5, began = done - 36e5;
  const sets = [Object.assign(benchSet(150, 5), { timestamp: done - 6e4 }), Object.assign(benchSet(155, 4), { timestamp: done + 6e5 })];
  const live = { dayId: 'push-a', workoutPhase: 'exercise', currentExerciseIndex: 0, currentSetIndex: 2, workoutStartTime: began, activeWorkoutLog: { dayId: 'push-a', slotId: 'push-a', size: 'normal', date: ago(0), exercises: [bench(sets)] } };
  const logged = Object.assign(entry(0, 150, { startedAt: began, completedAt: new Date(done).toISOString() }), { exercises: [bench([sets[0]])] });
  await fill(page, Object.assign(ME(2), { logs: { 'push-a': [entry(1, 135), logged] }, activeWorkout: live }));
  await open(page);
  await expect(page.locator('.resume-card')).toBeVisible();
  expect(openSets(await onPhone(page))).toBe(2);
  await page.locator('.resume-card').click();
  await page.evaluate(() => { if (!document.querySelector('.ov-head')) FORGE.backToOverview(); });
  await page.locator('.ov-head .skip-btn', { hasText: 'End' }).click();
  await sayYes(page);
  await expect(page.locator('.recap')).toBeVisible();
  await expect.poll(async () => { const p = await onPhone(page); return [count(p), !!p.activeWorkout, p.logs['push-a'][1].exercises[0].sets.map(x => x.entered)]; }).toEqual([2, false, [150, 155]]);
});

test('coming back to the app never opens it afresh, and nothing about other copies is saved', async ({ page }) => {
  await fill(page, ME(2));
  await open(page);
  await start(page);
  await set(page, 100);
  await expect(page.locator('.set-indicator.done')).toHaveCount(1);
  await page.evaluate(() => { window.__same = true; ['focus', 'pageshow'].forEach(t => window.dispatchEvent(new Event(t))); document.dispatchEvent(new Event('visibilitychange')); });
  await set(page, 100);
  await expect(page.locator('.set-indicator.done')).toHaveCount(2);
  await end(page);
  await expect(page.locator('.recap')).toBeVisible();
  expect(await page.evaluate(() => window.__same)).toBe(true);
  const p = await onPhone(page);
  expect([count(p), openSets(p), 'endedWorkout' in p]).toEqual([3, 0, false]);
});

test('swapped moves live in the files: today\u2019s and the kept ones, and a finish that can\u2019t be saved brings today\u2019s back', async ({ page }) => {
  const row = key => page.locator(`.mt-row[data-key="${key}"]`);
  const swap = async (key, to, keep) => {
    await row(key).click();
    await page.locator(`.swap-row[data-id="${to}"]`).click();
    await page.locator(keep ? '#swap-keep' : '#swap-today').click();
    await expect(page.locator('#info-panel')).not.toHaveClass(/open/);
  };
  await fill(page, ME(2));
  await open(page);
  await page.evaluate(() => FORGE.pickDay('pull-a'));
  await swap('bb-curls', 'db-curl', true);
  await page.evaluate(() => FORGE.pickDay('push-a'));
  await swap('bb-flat-bench', 'machine-chest-press');
  await expect.poll(async () => { const p = await onPhone(page); return [!!p.swaps, !!p.todaySwaps]; }).toEqual([true, true]);
  await open(page);
  await page.evaluate(() => FORGE.pickDay('pull-a'));
  await expect(row('bb-curls')).toContainText('Curl');
  expect((await onPhone(page)).swaps['pull-a']['bb-curls'].id).toBe('db-curl');
  await page.evaluate(() => FORGE.pickDay('push-a'));
  await expect(row('bb-flat-bench')).toContainText('Machine Chest Press');
  await page.locator('.start-btn').click();
  await page.locator('.start-confirm').click();
  await page.locator('.wo-item', { hasText: 'Machine Chest Press' }).click();
  await set(page, 100);
  await expect(page.locator('.set-indicator.done')).toHaveCount(1);
  await setFault(page, { full: true });
  await end(page);
  expect(await sayOK(page)).toMatch(/couldn.t save this workout/i);
  await setFault(page, {});
  await page.locator('#full-retry').click();
  await expect(page.locator('#full-warning')).toHaveCount(0);
  expect((await onPhone(page)).todaySwaps.days['push-a']['bb-flat-bench'].id).toBe('machine-chest-press');
  await page.locator('.ov-head .skip-btn', { hasText: 'End' }).click();
  await sayYes(page);
  await expect(page.locator('.recap')).toBeVisible();
  const p = await onPhone(page);
  expect([count(p), 'todaySwaps' in p, !!p.swaps]).toEqual([3, false, true]);
});

// v0.70.4 has the web version look for releases and open them. The store app gets
// its updates from the store: no worker, and coming back to Home looks for nothing.
test('the store app never looks for a release by itself', async ({ page }) => {
  await page.addInitScript(() => {
    window.__asked = [];
    const sw = { controller: {}, addEventListener: t => window.__asked.push(t), register: f => { window.__asked.push(f); return new Promise(() => {}); } };
    Object.defineProperty(navigator, 'serviceWorker', { value: sw, configurable: true });
  });
  await fill(page, ME(2));
  await open(page);
  await expect(page.locator('.start-btn')).toBeVisible();
  await page.evaluate(() => { window.__same = true; document.dispatchEvent(new Event('visibilitychange')); });
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => [window.__same, window.__asked])).toEqual([true, []]);
});

// v0.70.3: answers to a suggestion go in the history file. On the web a full phone
// drops one without a word; here it waits with the rest of that file.
test('answers to suggestions live in the files, and one given on a full phone is saved once there is room', async ({ page }) => {
  const full5 = (n, w) => entry(n, w, { exercises: [Object.assign(bench([1, 2, 3, 4].map(() => benchSet(w, 5))), { target: '5' })] });
  await fill(page, Object.assign(ME(0), { logs: { 'push-a': [full5(6, 185), full5(3, 185)] }, settings: Object.assign({}, PPL, { workoutSize: 'extended', bwSet: true }) }));
  await open(page);
  await start(page);
  const took = p => (p.answers ? p.answers.offers.map(x => x.took) : []);
  await setFault(page, { full: true });
  await page.locator('#coach-no').click();
  await expect(page.locator('#full-warning')).toContainText('Not saved');
  await expect(page.locator('#weight-input')).toHaveValue('185');   // the workout goes on
  expect(took(await onPhone(page))).toEqual([]);
  await setFault(page, {});
  await page.locator('#full-retry').click();
  await expect(page.locator('#full-warning')).toHaveCount(0);
  expect(took(await onPhone(page))).toEqual(['no']);
  await open(page);
  const p = await onPhone(page);
  expect([took(p), p.answers.offers[0].ex, p.answers.offers[0].from, !!p.activeWorkout]).toEqual([['no'], 'bb-flat-bench', 185, true]);
  expect(await page.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('forge_')))).toEqual([]);
});

// v0.73: the tour's question comes before setup, so the way in for someone who
// used FORGE before is on it too, and nothing of the sample may reach the files.
test.describe('the tour in the store app', () => {
  test.use({ tourAsks: true });
  const web = page => page.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('forge_')));
  async function through(page) {
    await expect(page.locator('#tour')).toBeVisible({ timeout: 10000 });
    for (let i = 0; i < 10 && !(await page.locator('#turn-overlay').count()); i++) { await page.locator('#tour-next').click(); await page.waitForTimeout(300); }
    await expect(page.locator('#turn-overlay')).toBeVisible();
  }

  test('a new phone: the sample stays out of the files, and setup still has the way in for a backup file', async ({ page }, info) => {
    await open(page);
    await expect(page.locator('#offer-overlay')).toBeVisible();
    await expect.poll(async () => (await onPhone(page)).seenRelease).toBeTruthy();
    const before = await onPhone(page);
    await page.locator('#offer-yes').click();
    await through(page);
    await expect.poll(async () => (await onPhone(page)).tour).toBe('seen');   // closed here, the question doesn't come back
    expect(await onPhone(page)).toEqual(Object.assign({}, before, { tour: 'seen' }));
    await page.locator('#turn-view button', { hasText: 'EZ' }).click();
    await page.locator('#turn-go').click();
    await expect(page.locator('#quiz-title')).toHaveText(/training/, { timeout: 10000 });
    await expect(page.locator('#have-forge')).toBeVisible();   // setup opens past its first screen, which had it
    const p = await onPhone(page);
    expect([p.settings.view, p.settings.program, p.logs, p.activeWorkout]).toEqual(['ez', undefined, undefined, undefined]);
    expect(await web(page)).toEqual([]);
    const file = info.outputPath('mine.json');
    fs.writeFileSync(file, JSON.stringify({ logs: LOGS(4), prs: {}, settings: PPL, completedDays: [] }));
    await page.setInputFiles('#door-file', file);
    expect(await sayOK(page)).toMatch(/4 workouts, last on/);
    await expect(page.locator('#quiz-overlay')).toHaveCount(0);
  });

  test('someone with a backup file never has to take the tour or start setup', async ({ page }, info) => {
    await open(page);
    await page.locator('#offer-overlay #have-forge').click();
    expect(await sayNo(page)).toMatch(/Bring your workouts over/);
    await expect(page.locator('#offer-overlay')).toBeVisible();
    const file = info.outputPath('mine.json');
    fs.writeFileSync(file, JSON.stringify({ logs: LOGS(4), prs: {}, settings: PPL, completedDays: [] }));
    await page.setInputFiles('#door-file', file);
    expect(await sayOK(page)).toMatch(/4 workouts, last on/);
    await expect(page.locator('#offer-overlay, #quiz-overlay')).toHaveCount(0);
    expect(count(await onPhone(page))).toBe(4);
    await open(page);
    await expect(page.locator('#offer-overlay, #quiz-overlay')).toHaveCount(0);
  });

  test('a phone in use: the tour leaves the files as they were, and a slow phone still saves that What\'s new was read', async ({ page }) => {
    await fill(page, Object.assign(ME(2), { seenRelease: 'v0.1' }));
    await setFault(page, { slow: 400 });
    await open(page);
    await expect(page.locator('#release-tour')).toBeVisible();
    await page.waitForTimeout(2500);   // what opening writes has landed
    const before = await onPhone(page);
    await page.locator('#release-tour').click();
    await expect(page.locator('#tour')).toBeVisible({ timeout: 15000 });
    const during = await onPhone(page);
    expect(during.seenRelease).not.toBe('v0.1');
    expect(Object.assign({}, during, { seenRelease: 'v0.1' })).toEqual(before);
    await page.locator('#tour-x').click();
    await expect(page.locator('#tour')).toHaveCount(0, { timeout: 15000 });
    await expect(page.locator('#sandbox-pill')).toHaveCount(0, { timeout: 15000 });
    await expect.poll(async () => (await onPhone(page)).tour).toBe('seen');
    expect(Object.assign({}, await onPhone(page), { seenRelease: 'v0.1', tour: undefined })).toEqual(Object.assign({}, before, { tour: undefined }));
    expect(await web(page)).toEqual([]);
  });
});

// v0.71: a hike and the like are in the history file, with no list to add them to.
test('activities live in the files, and one added on a full phone is saved once there is room', async ({ page }) => {
  await fill(page, ME(2));
  await open(page);
  const d = new Date(Date.now() - DAY), day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const add = async (kind, min) => {
    await page.evaluate(ds => FORGE.openActivity(ds), day);
    await page.locator(`.act-tile[data-kind="${kind}"]`).click();
    await page.locator('#act-min').fill(String(min));
    await page.waitForTimeout(400);   // past the double-tap guard
    await page.locator('#act-save').click();
    await expect(page.locator('#info-panel.open')).toHaveCount(0);
  };
  const kept = async () => { const p = await onPhone(page); return [(p.activities ? p.activities.done : []).map(a => [a.kind, a.on === day, a.secs]), count(p)]; };
  await add('hike', 90);
  await expect.poll(kept).toEqual([[['hike', true, 5400]], 2]);
  await setFault(page, { full: true });
  await add('yoga', 20);
  await expect(page.locator('#full-warning')).toContainText('Not saved');
  expect((await kept())[0].length).toBe(1);
  await setFault(page, {});
  await page.locator('#full-retry').click();
  await expect(page.locator('#full-warning')).toHaveCount(0);
  const both = [[['hike', true, 5400], ['yoga', true, 1200]], 2];
  expect(await kept()).toEqual(both);
  await open(page);
  await expect(page.locator(`.wk-day[aria-label="${day}"] .act-more`)).toHaveText('+2');   // beside that day's workout
  expect(await kept()).toEqual(both);
  expect(await page.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('forge_')))).toEqual([]);
});

test('a backup file with activities and no workouts says what came over', async ({ page }, info) => {
  await open(page);
  const file = info.outputPath('hikes.txt');
  fs.writeFileSync(file, JSON.stringify({ logs: {}, settings: PPL, activities: { done: [{ id: 'a1', on: ago(3).slice(0, 10), at: 1, src: 'hand', kind: 'hike', secs: 5400 }], own: [] } }));
  await page.setInputFiles('#door-file', file);
  expect(await sayOK(page)).toMatch(/^Your activities are here\nThe file had no workouts in it, only activities and settings/);
  await expect(page.locator('#quiz-overlay')).toHaveCount(0);
  await expect.poll(async () => ((await onPhone(page)).activities || { done: [] }).done.map(a => [a.id, a.secs])).toEqual([['a1', 5400]]);
});

test('storage full: a set stays on screen with the warning, a finish keeps the workout open, and all of it saves once there is room', async ({ page }) => {
  await fill(page, ME(2));
  await open(page);
  await start(page);
  await set(page, 100);
  await expect(page.locator('.set-indicator.done')).toHaveCount(1);
  await expect(page.locator('#full-warning')).toHaveCount(0);
  await setFault(page, { full: true });
  await set(page, 100);
  await expect(page.locator('.set-indicator.done')).toHaveCount(2);
  await expect(page.locator('#full-warning')).toContainText('Not saved');
  await end(page);
  expect(await sayOK(page)).toMatch(/couldn.t save this workout/i);
  await expect(page.locator('.recap')).toHaveCount(0);
  let p = await onPhone(page);
  expect([count(p), openSets(p)]).toEqual([2, 1]);   // what was saved before it filled up
  await setFault(page, {});
  await page.locator('#full-retry').click();
  await expect(page.locator('#full-warning')).toHaveCount(0);
  p = await onPhone(page);
  expect([count(p), openSets(p)]).toEqual([2, 2]);
  await page.locator('.ov-head .skip-btn', { hasText: 'End' }).click();
  await sayYes(page);
  await expect(page.locator('.recap')).toBeVisible();
  p = await onPhone(page);
  expect(count(p)).toBe(3);
  expect(p.logs['push-a'][2].exercises.find(e => e.id === 'bb-flat-bench').sets).toHaveLength(2);
});

test('saved by a newer FORGE: it says to update, starts nothing and writes nothing', async ({ page }) => {
  await fill(page, ME(2), { 'history-b.forge': await lib.pack('history', 9, 'v9', { logs: '{}' }, 2) });
  const was = await boxOf(page);
  await page.goto('/index.html');
  await expect(page.locator('#cant-open')).toContainText('Update FORGE');
  await expect(page.locator('#cant-open')).toContainText('Nothing was changed');
  await page.evaluate(() => { Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
  await page.waitForTimeout(300);
  expect(await boxOf(page)).toEqual(was);
});

test('files that can\u2019t be read right now: it never looks like a new phone, and Try again opens it', async ({ page }) => {
  await fill(page, ME(2));
  await setFault(page, { shut: true });
  const was = await boxOf(page);
  await page.goto('/index.html');
  await expect(page.locator('#cant-open')).toContainText('Nothing was changed or deleted');
  await expect(page.locator('#quiz-overlay')).toHaveCount(0);
  expect(await boxOf(page)).toEqual(was);
  await setFault(page, {});
  await open(page);
  await expect(page.locator('#cant-open')).toHaveCount(0);
  expect(count(await onPhone(page))).toBe(2);
});

test('both copies damaged: FORGE says so, setup offers the backup file, and the damaged ones go along in the next backup', async ({ page }, info) => {
  await fill(page, {}, { 'history-a.forge': new Uint8Array([70, 79]), 'history-b.forge': new Uint8Array([1, 2, 3]) });
  await open(page);
  expect(await sayOK(page)).toMatch(/couldn.t read some of your saved data/);
  await expect(page.locator('#have-forge')).toBeVisible();
  const file = info.outputPath('mine.json');
  fs.writeFileSync(file, JSON.stringify({ logs: LOGS(4), prs: {}, settings: PPL, completedDays: [] }));
  await page.setInputFiles('#door-file', file);
  expect(await sayOK(page)).toMatch(/4 workouts, last on/);
  expect(count(await onPhone(page))).toBe(4);
  await page.evaluate(() => FORGE.exportData());
  await expect.poll(() => page.evaluate(() => window.phone.shared.length)).toBe(1);
  const sent = JSON.parse(await page.evaluate(() => window.phone.shared[0].text));
  expect(Object.values(sent.unreadable).sort()).toEqual(['AQID', 'Rk8=']);
});

// ---- Bringing data over ----
test('I already use FORGE: a backup from the web version skips setup and brings everything, the open workout too', async ({ page }, info) => {
  await open(page);
  await expect(page.locator('#quiz-overlay')).toBeVisible();
  await page.locator('#have-forge').click();
  expect(await sayNo(page)).toMatch(/Bring your workouts over/);
  await expect(page.locator('#quiz-overlay')).toBeVisible();   // Back stays in setup
  const live = { dayId: 'push-a', workoutPhase: 'exercise', currentExerciseIndex: 0, currentSetIndex: 1, workoutStartTime: Date.now() - 6e5,
    activeWorkoutLog: { dayId: 'push-a', slotId: 'push-a', size: 'normal', date: ago(0), exercises: [bench([Object.assign(benchSet(150, 5), { timestamp: Date.now() - 3e5 })])] } };
  live.activeWorkoutLog.exercises[0].completed = false;
  const file = info.outputPath('web.txt');
  fs.writeFileSync(file, JSON.stringify({ forgeBackup: { format: 1, madeAt: ago(0), app: 'v0.70', from: 'web' }, logs: LOGS(12), prs: {}, settings: Object.assign({}, PPL, { theme: 'light', bodyWeight: 201 }), completedDays: [], notes: { 'bb-flat-bench': 'Seat 3' }, dayOrder: {}, activeWorkout: live }));
  await page.setInputFiles('#door-file', file);
  expect(await sayOK(page)).toMatch(/^Your workouts are here\n12 workouts, last on/);
  await expect(page.locator('#quiz-overlay')).toHaveCount(0);
  await expect(page.locator('.nav-item[data-tab="home"]')).toHaveClass(/active/);
  const p = await onPhone(page);
  expect([count(p), openSets(p), p.settings.bodyWeight, p.notes['bb-flat-bench'], p.preRestore]).toEqual([12, 1, 201, 'Seat 3', undefined]);
  await open(page);
  await expect(page.locator('#quiz-overlay')).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.getAttribute('data-theme'))).toBe('light');
  expect(openSets(await onPhone(page))).toBe(1);
});

test('a very old backup (no program, no notes, old day marks) opens in the store app', async ({ page }, info) => {
  const old = LOGS(3);
  old['push-a'].forEach(e => { delete e.startedAt; delete e.size; delete e.slotId; });
  const file = info.outputPath('old.json');
  fs.writeFileSync(file, JSON.stringify({ logs: old, settings: { workoutSize: 'light' } }));
  await open(page);
  await page.setInputFiles('#door-file', file);
  expect(await sayOK(page)).toMatch(/3 workouts/);
  const p = await onPhone(page);
  expect([count(p), p.settings.program.id, p.completedDays.length]).toEqual([3, 'ph-ppl', 3]);
  await open(page);
  await expect(page.locator('#quiz-overlay')).toHaveCount(0);
});

test('a restore on a phone in use: both sides are shown, it lands whole, and Undo brings the phone back', async ({ page }, info) => {
  await fill(page, ME(2));
  await open(page);
  const file = info.outputPath('b.json');
  fs.writeFileSync(file, JSON.stringify({ forgeBackup: { format: 1 }, logs: LOGS(5), settings: PPL }));
  await page.click('.nav-item[data-tab="settings"]');
  await page.setInputFiles('#import-file', file);
  expect(await sayYes(page)).toMatch(/This phone: 2 workouts, last on .+\.\nThe file: 5 workouts, last on /);
  expect(await sayOK(page)).toMatch(/^Data restored/);
  expect(count(await onPhone(page))).toBe(5);
  await page.click('.nav-item[data-tab="settings"]');
  await page.locator('#undo-restore').click();
  await sayYes(page);
  await sayOK(page);
  await expect.poll(async () => count(await onPhone(page))).toBe(2);
  // No room: the phone keeps what it had, on screen and in the files.
  await setFault(page, { full: true });
  await page.click('.nav-item[data-tab="settings"]');
  await page.setInputFiles('#import-file', file);
  await sayYes(page);
  expect(await sayOK(page)).toMatch(/didn.t finish/);
  await setFault(page, {});
  await page.locator('#full-retry').click();
  await expect(page.locator('#full-warning')).toHaveCount(0);
  expect(count(await onPhone(page))).toBe(2);
});

test('Undo last restore goes away once a workout is finished, but not when the finish could not be saved', async ({ page }, info) => {
  await fill(page, ME(2));
  await open(page);
  const file = info.outputPath('b.json');
  fs.writeFileSync(file, JSON.stringify({ forgeBackup: { format: 1 }, logs: LOGS(5), settings: PPL }));
  await page.click('.nav-item[data-tab="settings"]');
  await page.setInputFiles('#import-file', file);
  expect(await sayYes(page)).toMatch(/kept until you finish a workout/);
  await sayOK(page);
  await page.click('.nav-item[data-tab="settings"]');
  await expect(page.locator('#undo-restore')).toBeVisible();
  await page.click('.nav-item[data-tab="home"]');
  await start(page);
  await set(page, 100);
  await expect(page.locator('.set-indicator.done')).toHaveCount(1);
  await setFault(page, { full: true });
  await end(page);
  expect(await sayOK(page)).toMatch(/couldn.t save this workout/i);
  await setFault(page, {});
  await page.locator('#full-retry').click();
  await expect(page.locator('#full-warning')).toHaveCount(0);
  let p = await onPhone(page);
  expect([count(p), !!p.preRestore]).toEqual([5, true]);
  await page.locator('.ov-head .skip-btn', { hasText: 'End' }).click();
  await sayYes(page);
  await expect(page.locator('.recap')).toBeVisible();
  p = await onPhone(page);
  expect([count(p), !!p.preRestore]).toEqual([6, false]);
  await page.locator('.complete-btn').click();
  await page.click('.nav-item[data-tab="settings"]');
  await expect(page.locator('#undo-restore')).toHaveCount(0);
});

test('a backup from a newer FORGE is turned away and nothing changes', async ({ page }, info) => {
  await fill(page, ME(2));
  await open(page);
  const file = info.outputPath('new.json');
  fs.writeFileSync(file, JSON.stringify({ forgeBackup: { format: 2 }, logs: { 'push-a': 'something new' } }));
  await page.click('.nav-item[data-tab="settings"]');
  await page.setInputFiles('#import-file', file);
  expect(await sayOK(page)).toMatch(/^Update FORGE to use that file/);
  expect(count(await onPhone(page))).toBe(2);
});

test('data an early wrapped build left in the web view moves into the files once', async ({ page }) => {
  await page.goto('/seed.html');
  await page.evaluate(([l, s]) => { localStorage.setItem('forge_logs', JSON.stringify(l)); localStorage.setItem('forge_settings', JSON.stringify(s)); localStorage.setItem('forge_seenRelease', '"v9.99"'); }, [LOGS(2), PPL]);
  await open(page);
  await expect(page.locator('#quiz-overlay')).toHaveCount(0);
  await expect.poll(async () => count(await onPhone(page))).toBe(2);
});

// ---- Back up, and the phone's own backup ----
test('Back up goes through the phone\u2019s share menu, and counts only when it went somewhere', async ({ page }) => {
  await fill(page, ME(2));
  await open(page);
  await page.click('.nav-item[data-tab="settings"]');
  for (const share of ['cancel', 'none']) {
    await setFault(page, { share });
    await page.locator('#backup-btn').click();
    await page.waitForTimeout(200);
    expect((await onPhone(page)).lastBackup).toBe(undefined);
  }
  await setFault(page, { share: 'fail' });
  await page.locator('#backup-btn').click();
  expect(await sayOK(page)).toMatch(/^No backup was made/);
  await setFault(page, {});
  await page.locator('#backup-btn').click();
  await expect.poll(async () => typeof (await onPhone(page)).lastBackup).toBe('string');
  const sent = await page.evaluate(() => window.phone.shared.pop());
  expect(sent.name).toMatch(/^forge-backup-\d{4}-\d\d-\d\d\.txt$/);
  const file = JSON.parse(sent.text);
  expect(file.forgeBackup).toMatchObject({ format: 1, from: 'android' });
  expect(count(file)).toBe(2);
  expect(Object.keys(await boxOf(page)).filter(k => k.startsWith('fs:CACHE'))).toHaveLength(1);
});

test('no 14-day reminder; after the third workout it asks once whether the phone\u2019s backup is on, and Off brings the reminders', async ({ page }) => {
  const me = ME(2); delete me.phoneBackup;
  me.logs['push-a'].forEach((e, i) => { e.completedAt = e.date = ago(40 - i); });
  await fill(page, Object.assign(me, { welcomedFor: me.logs['push-a'][1].completedAt }));
  await open(page);
  await expect(page.locator('.backup-nudge')).toHaveCount(0);
  await expect(page.locator('#ask-overlay')).toHaveCount(0);   // two workouts: not yet
  await start(page);
  await set(page, 100);
  await expect(page.locator('.set-indicator.done')).toHaveCount(1);
  await end(page);
  await page.locator('.complete-btn').click();
  expect(await sayNo(page)).toMatch(/phone.s own backup on\?[\s\S]*Settings, Google, All services, Backup/);
  expect(await sayOK(page)).toMatch(/remind you/);
  await expect(page.locator('.backup-nudge')).toBeVisible();
  await open(page);
  await expect(page.locator('#ask-overlay')).toHaveCount(0);   // once
  await page.click('.nav-item[data-tab="settings"]');
  await page.locator('#moving-open').click();
  await expect(page.locator('#moving-sheet')).toContainText('Android to iPhone, or back');
  await page.locator('#phone-backup-pick button', { hasText: 'On' }).click();
  await expect(page.locator('#phone-backup-pick .on')).toHaveText('On');
  await expect.poll(async () => ((await onPhone(page)).phoneBackup || {}).on).toBe(true);
  await open(page);
  await expect(page.locator('.backup-nudge')).toHaveCount(0);
});

test.describe('on an iPhone', () => {
  test.use({ platform: 'ios' });
  test('the question names the iPhone\u2019s own steps', async ({ page }) => {
    const me = ME(3); delete me.phoneBackup;
    await fill(page, me);
    await open(page);
    expect(await sayYes(page)).toMatch(/iCloud, iCloud Backup/);
    await expect.poll(async () => ((await onPhone(page)).phoneBackup || {}).on).toBe(true);
  });
});

test('the sandbox plays with a copy and never touches the files', async ({ page }) => {
  await fill(page, ME(2));
  await open(page);
  await settled(page);
  await page.waitForTimeout(200);
  const was = await boxOf(page);
  await page.evaluate(() => sessionStorage.setItem('forge_sandbox', JSON.stringify({ settings: JSON.stringify({ program: { id: 'ul4', goal: 'muscle' }, weightUnit: 'lbs' }), seenRelease: '"v9.99"' })));
  await open(page);
  await expect(page.locator('#sandbox-pill')).toBeVisible();
  await page.evaluate(() => FORGE.setUnits('weight', 'kg'));
  await page.waitForTimeout(200);
  expect(await boxOf(page)).toEqual(was);
  await page.locator('#sandbox-pill').click();
  await expect(page.locator('#sandbox-pill')).toHaveCount(0, { timeout: 10000 });
  await expect(page.locator('#splash')).toHaveCount(0, { timeout: 10000 });
  expect((await onPhone(page)).settings.program.id).toBe('ph-ppl');
});

test('Erase everything empties both copies and offers setup with the file door', async ({ page }) => {
  await fill(page, ME(2));
  await open(page);
  await page.click('.nav-item[data-tab="settings"]');
  await folder(page, 'over');
  await page.locator('.action-btn.danger', { hasText: 'Erase' }).click();
  await sayYes(page);
  await sayYes(page);
  await expect(page.locator('#have-forge')).toBeVisible();
  await expect.poll(async () => { const b = await boxOf(page); return Promise.all(['a', 'b'].map(async s => { const h = await lib.unpack('history', lib.unb64(b['fs:LIBRARY/forge/history-' + s + '.forge'] || ''), 1); return h.is === 'good' && !h.data.logs; })); }).toEqual([true, true]);
});

test('the app goes to the background while its files are still opening: the open workout is not cleared', async ({ page }) => {
  const live = { dayId: 'push-a', workoutPhase: 'exercise', currentExerciseIndex: 1, currentSetIndex: 1, workoutStartTime: Date.now() - 6e5, activeWorkoutLog: { dayId: 'push-a', slotId: 'push-a', size: 'normal', date: ago(0), exercises: [bench([Object.assign(benchSet(150, 5), { timestamp: Date.now() - 6e4 })])] } };
  await fill(page, Object.assign(ME(2), { activeWorkout: live }));
  await page.addInitScript(() => {
    document.addEventListener('DOMContentLoaded', () => {
      Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
      for (let i = 0; i < 40; i++) setTimeout(() => document.dispatchEvent(new Event('visibilitychange')), i);
    });
  });
  await open(page);
  await page.waitForTimeout(200);
  expect(openSets(await onPhone(page))).toBe(1);
  await expect(page.locator('.resume-card')).toBeVisible();
});
