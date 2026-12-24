// v0.57.3: Plank and Side Plank take Dead Bug's slots. Dead Bug stays in Add
// exercise (More moves) and keeps its history.
const { test, expect } = require('./no-splash');
const { timeIt } = require('./timed');

const SETTINGS = { bodyWeight: 190, workoutSize: 'light', weightUnit: 'lbs', sizeShift: 33, program: { id: 'ph-ppl' } };

async function start(page, day) {
  const at = new Date(Date.now() - 3 * 86400000).toISOString();
  const bug = { id: 'dead-bug', name: 'Dead Bug', completed: true, target: '10-12 ea', sets: [{ weight: 190, entered: null, reps: 12, repsDisplay: '12', display: 'BW × 12', timestamp: 1 }] };
  await page.goto('/seed.html');
  await page.evaluate(([s, l]) => {
    localStorage.clear();
    localStorage.setItem('forge_settings', JSON.stringify(s));
    localStorage.setItem('forge_logs', JSON.stringify(l));
    localStorage.setItem('forge_seenRelease', JSON.stringify('v9.99'));
  }, [SETTINGS, { 'pull-a': [{ dayId: 'pull-a', slotId: 'pull-a', size: 'light', date: at, completedAt: at, durationMin: 60, exercises: [bug] }] }]);
  await page.goto('/index.html');
  await page.waitForFunction(() => window.FORGE || typeof FORGE !== 'undefined');
  await expect(page.locator('#splash')).toHaveCount(0, { timeout: 10000 });
  await page.evaluate(d => { FORGE.pickDay(d); FORGE.startWorkout(); }, day);
}

for (const [day, id, secs] of [['pull-a', 'plank', '30'], ['back-core', 'plank', '30'], ['cal-push', 'side-plank', '30']]) {
  test(`${day}: ${id} is a timed set in Light, and Dead Bug is gone`, async ({ page }) => {
    await start(page, day);
    const ids = await page.evaluate(() => JSON.parse(localStorage.getItem('forge_activeWorkout')).activeWorkoutLog.exercises.map(e => e.id));
    expect(ids).toContain(id);
    expect(ids).not.toContain('dead-bug');
    await page.evaluate(i => FORGE.goToExercise(i), ids.indexOf(id));
    await expect(page.locator('#stopwatch-display')).toHaveText('Tap to time');   // v0.62.2: no time until it's timed
    await page.screenshot({ path: `test-results/${day}.png` });
    await timeIt(page, secs);
    await page.locator('button.save-set-btn').click();
    const set = await page.evaluate(i => JSON.parse(localStorage.getItem('forge_activeWorkout')).activeWorkoutLog.exercises[i].sets[0], ids.indexOf(id));
    expect(set.reps).toBe(Number(secs));
  });
}

test('Dead Bug can still be added from the picker and keeps its history', async ({ page }) => {
  await start(page, 'pull-a');
  await page.evaluate(() => FORGE.openAddSheet());
  const row = page.locator('.add-row', { hasText: 'Dead Bug' });
  await expect(row).toHaveCount(1);
  await expect(page.locator('.add-group', { hasText: 'More moves' })).toContainText('Dead Bug');
  await page.screenshot({ path: 'test-results/picker.png' });
  await row.click();
  const ids = await page.evaluate(() => JSON.parse(localStorage.getItem('forge_activeWorkout')).activeWorkoutLog.exercises.map(e => e.id));
  expect(ids).toContain('dead-bug');
  await page.evaluate(() => FORGE.openHistory('dead-bug'));
  await expect(page.locator('.hist-row').first()).toContainText('12');
});
