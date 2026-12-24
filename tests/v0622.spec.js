// v0.62.2: holds and carries are timer only. No seconds filled in for you and
// no picker until the stopwatch has run; after that the time can be fixed.
const { test, expect } = require('./no-splash');
const { timeIt, TAP } = require('./timed');

const at = new Date(Date.now() - 3 * 86400000).toISOString();
const SETTINGS = { bodyWeight: 190, workoutSize: 'normal', weightUnit: 'lbs', sizeShift: 33, restPreset: 'short', program: { id: 'ph-ppl' } };
const set = (o) => Object.assign({ timestamp: 1 }, o);
const LOGS = { 'push-a': [{ dayId: 'push-a', slotId: 'push-a', size: 'normal', date: at, completedAt: at, durationMin: 60, exercises: [
  { id: 'farmer-carry', name: 'Farmer Carry', completed: true, sets: [set({ weight: 50, entered: 50, reps: 0, repsDisplay: '52s', display: '2×50 · 52s', secs: 52, perHand: true })] },
  { id: 'plank', name: 'Plank', completed: true, sets: [set({ weight: 190, entered: null, reps: 40, repsDisplay: '40', display: 'BW · 40s' })] }
] }] };
const HOLDS = ['dead-hang', 'superman', 'hollow-hold', 'wall-sit', 'plank', 'side-plank'];
const CARRIES = ['farmer-carry', 'suitcase-carry'];

async function begin(page, logs, prs) {
  await page.goto('/seed.html');
  await page.evaluate(([s, l, p]) => {
    localStorage.clear();
    localStorage.setItem('forge_settings', JSON.stringify(s));
    if (l) localStorage.setItem('forge_logs', JSON.stringify(l));
    if (p) localStorage.setItem('forge_prs', JSON.stringify(p));
    localStorage.setItem('forge_seenRelease', JSON.stringify('v9.99'));
  }, [SETTINGS, logs || null, prs || null]);
  await page.goto('/index.html');
  await expect(page.locator('#splash')).toHaveCount(0, { timeout: 10000 });
  await page.evaluate(() => { FORGE.pickDay('push-a'); FORGE.startWorkout(); });
}
const live = page => page.evaluate(() => JSON.parse(localStorage.getItem('forge_activeWorkout')).activeWorkoutLog.exercises);
const sets = async (page, id) => (await live(page)).find(e => e.id === id).sets;
async function openMove(page, id) {
  let all = await live(page);
  if (!all.some(e => e.id === id)) {
    await page.evaluate(i => { FORGE.addExercise(i); FORGE.dismissPanel(); }, id);
    all = await live(page);
  }
  await page.evaluate(i => FORGE.goToExercise(i), all.findIndex(e => e.id === id));
  await expect(page.locator('#stopwatch-widget')).toBeVisible();
}
const save = page => page.locator('#main-content button.save-set-btn').click();
const row = page => page.locator('#seconds-row');
const box = page => page.locator('#seconds-input');
const clock = page => page.locator('#stopwatch-display');
const need = page => page.locator('#reps-need');

test('the list of timed moves is all of them', async ({ page }) => {
  await begin(page);
  const ids = await page.evaluate(() => Object.keys(MOVES).filter(k => MOVES[k].trackMode === 'time' || MOVES[k].timed));
  expect(ids.sort()).toEqual(HOLDS.concat(CARRIES).sort());
});

for (const id of HOLDS.concat(CARRIES)) {
  test(`${id}: opens with no time, asks for one, and logs what was timed`, async ({ page }) => {
    await begin(page, LOGS);   // last time's seconds don't fill it in either
    await openMove(page, id);
    await expect(row(page)).toBeHidden();
    await expect(box(page)).toHaveValue('');
    await expect(clock(page)).toHaveText('Tap to time');
    if (CARRIES.includes(id)) await page.locator('#weight-input').fill('50');
    await save(page);
    await expect(need(page)).toContainText('No time yet. Tap the timer to start it');
    expect(await sets(page, id)).toHaveLength(0);

    await timeIt(page);
    await expect(need(page)).toBeHidden();
    await expect(row(page)).toBeVisible();
    await box(page).fill('37');
    await expect(clock(page)).toHaveText('0:37');
    await save(page);
    const [s] = await sets(page, id);
    expect(id.endsWith('carry') ? s.secs : s.reps).toBe(37);
    await expect(row(page)).toBeHidden();   // the next set waits for its own time
    await expect(box(page)).toHaveValue('');
  });
}

test('the timed seconds go in the box, and the clock follows a fix', async ({ page }) => {
  await begin(page);
  await openMove(page, 'plank');
  await page.locator('#stopwatch-widget').click();
  await expect(row(page)).toBeHidden();
  await page.waitForTimeout(2300);
  await page.locator('#stopwatch-widget').click();
  await expect(box(page)).toHaveValue(/^[2-9]$/);
  const timed = Number(await box(page).inputValue());
  await expect(clock(page)).toHaveText(`0:0${timed}`);
  await page.locator('#seconds-row .reps-adj').last().click();
  await expect(box(page)).toHaveValue(String(timed + 5));
  await expect(clock(page)).toHaveText(`0:${String(timed + 5).padStart(2, '0')}`);
  await expect(page.locator('#stopwatch-again')).toBeVisible();
});

test('a double tap doesn\'t start over and lose the time', async ({ page }) => {
  await begin(page);
  await openMove(page, 'plank');
  await page.locator('#stopwatch-widget').click();
  await page.waitForTimeout(1300);
  await page.evaluate(() => { FORGE.toggleStopwatch(); FORGE.toggleStopwatch(); });
  await expect(page.locator('#stopwatch-widget')).not.toHaveClass(/\brunning\b/);
  await expect(box(page)).toHaveValue(/^[1-9]$/);
});

test('Save set while it runs stops it and logs that time', async ({ page }) => {
  await begin(page);
  await openMove(page, 'farmer-carry');
  await page.locator('#weight-input').fill('');
  await page.locator('#stopwatch-widget').click();
  await page.waitForTimeout(1600);
  await save(page);   // no weight yet: it asks, and keeps the time
  await expect(page.locator('#load-need')).toBeVisible();
  await expect(box(page)).toHaveValue(/^[1-9]$/);
  expect(await sets(page, 'farmer-carry')).toHaveLength(0);
  await page.locator('#weight-input').fill('60');
  await save(page);
  const [s] = await sets(page, 'farmer-carry');
  expect(s.weight).toBe(60);
  expect(s.secs).toBeGreaterThanOrEqual(1);

  await page.waitForTimeout(TAP);
  await page.locator('#stopwatch-widget').click();
  await page.waitForTimeout(1600);
  await save(page);
  expect((await sets(page, 'farmer-carry'))[1].secs).toBeGreaterThanOrEqual(1);
});

test('a time of 0 isn\'t a time', async ({ page }) => {
  await begin(page);
  await openMove(page, 'plank');
  await timeIt(page, 0);
  await save(page);
  await expect(need(page)).toHaveText('Enter the seconds.');
  expect(await sets(page, 'plank')).toHaveLength(0);
});

test('a saved set opens on its own time, and Cancel leaves the next one empty', async ({ page }) => {
  // A long record already there, so no record screen covers the set.
  const long = JSON.parse(JSON.stringify(LOGS));
  Object.assign(long['push-a'][0].exercises[1].sets[0], { reps: 300, repsDisplay: '300', display: 'BW · 300s' });
  await begin(page, long, { plank: { name: 'Plank', mode: 'time', bestTime: 300, isTime: true, date: at, prVersion: 3 } });
  await openMove(page, 'plank');
  await timeIt(page, 41);
  await save(page);
  await page.locator('.set-indicator.done').first().click();
  await expect(row(page)).toBeVisible();
  await expect(box(page)).toHaveValue('41');
  await expect(clock(page)).toHaveText('0:41');
  await box(page).fill('44');
  await page.locator('#main-content button.save-set-btn', { hasText: 'Update set' }).click();
  expect((await sets(page, 'plank'))[0].reps).toBe(44);
  await expect(row(page)).toBeHidden();
  await page.locator('.set-indicator.done').first().click();
  await expect(box(page)).toHaveValue('44');
  await page.locator('.skip-btn', { hasText: 'Cancel edit' }).click();
  await expect(row(page)).toBeHidden();
});

test('another tab and back: an unsaved time stays, and so does a running one', async ({ page }) => {
  await begin(page);
  await openMove(page, 'plank');
  await timeIt(page, 33);
  await page.click('.nav-item[data-tab="tracker"]');
  await page.click('.nav-item[data-tab="home"]');
  await page.click('.resume-card');
  await expect(row(page)).toBeVisible();
  await expect(box(page)).toHaveValue('33');
  await expect(clock(page)).toHaveText('0:33');

  await page.waitForTimeout(TAP);
  await page.locator('#stopwatch-widget').click();   // start over
  await expect(row(page)).toBeHidden();
  await page.click('.nav-item[data-tab="tracker"]');
  await page.waitForTimeout(1200);
  await page.click('.nav-item[data-tab="home"]');
  await page.click('.resume-card');
  await expect(page.locator('#stopwatch-widget')).toHaveClass(/\brunning\b/);
  await page.locator('#stopwatch-widget').click();
  await expect(box(page)).toHaveValue(/^[1-9]\d?$/);
});

test('a running time never follows you to the next move', async ({ page }) => {
  await begin(page);
  await openMove(page, 'plank');
  await page.locator('#stopwatch-widget').click();
  await page.locator('.skip-btn', { hasText: 'Skip' }).first().click();
  await openMove(page, 'side-plank');
  await expect(page.locator('#stopwatch-widget')).not.toHaveClass(/\brunning\b/);
  await expect(clock(page)).toHaveText('Tap to time');
});

test('closing FORGE before saving leaves no made-up time', async ({ page }) => {
  await begin(page);
  await openMove(page, 'plank');
  await page.locator('#stopwatch-widget').click();
  await page.waitForTimeout(700);
  await page.reload();
  await expect(page.locator('#splash')).toHaveCount(0, { timeout: 10000 });
  await page.evaluate(() => { const r = document.querySelector('.start-btn'); if (r && !document.getElementById('stopwatch-widget')) r.click(); });
  const all = await live(page);
  await page.evaluate(i => FORGE.goToExercise(i), all.findIndex(e => e.id === 'plank'));
  await expect(clock(page)).toHaveText('Tap to time');
  await expect(box(page)).toHaveValue('');
});

test('everything fits a small phone, stopped with a long time (browser)', async ({ page }) => {
  await begin(page);
  await openMove(page, 'farmer-carry');
  await timeIt(page, 754);
  await expect(clock(page)).toHaveText('12:34');
  const fits = await page.evaluate(() => {
    const w = document.getElementById('stopwatch-widget'), r = w.getBoundingClientRect(), a = document.getElementById('stopwatch-again').getBoundingClientRect();
    return { inside: a.right <= r.right && a.width > 0, wide: document.documentElement.scrollWidth <= innerWidth, h: r.height };
  });
  expect(fits).toEqual({ inside: true, wide: true, h: 80 });
});
