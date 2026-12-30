// v0.62.3: Plates is the last button on a move. Where a move has none, Note is.
// v0.70: Swap is where Demo was; the video is in Tips.
const { test, expect } = require('./no-splash');

const SETTINGS = { bodyWeight: 190, workoutSize: 'normal', weightUnit: 'lbs', sizeShift: 33, restPreset: 'short', program: { id: 'ph-ppl' } };

const ROWS = {
  'bb-flat-bench': ['Tips', 'Swap', 'Note', 'Plates'],
  'leg-press': ['Tips', 'Swap', 'Note', 'Plates'],
  'ez-skull-crusher': ['Tips', 'Swap', 'Note', 'Plates'],
  'farmer-carry': ['Tips', 'Swap', 'Note'],          // v0.70.6: dumbbells and cables have none
  'db-lateral-raise': ['Tips', 'Swap', 'Note'],
  'cable-flyes': ['Tips', 'Swap', 'Note'],
  'leg-extension': ['Tips', 'Swap', 'Note'],
  'pushup': ['Tips', 'Swap', 'Note'],
  'plank': ['Tips', 'Swap', 'Note'],
  'kb-swings': ['Tips', 'Swap', 'Note'],
  'cardio-treadmill': ['Note'],
};

for (const [id, names] of Object.entries(ROWS)) {
  test(`${id}: the buttons read ${names.join(', ')}`, async ({ page }) => {
    await page.goto('/seed.html');
    await page.evaluate(s => {
      localStorage.clear();
      localStorage.setItem('forge_settings', JSON.stringify(s));
      localStorage.setItem('forge_seenRelease', JSON.stringify('v9.99'));
    }, SETTINGS);
    await page.goto('/index.html');
    await expect(page.locator('#splash')).toHaveCount(0, { timeout: 10000 });
    await page.evaluate(() => { FORGE.pickDay('push-a'); FORGE.startWorkout(); });
    const list = () => page.evaluate(() => JSON.parse(localStorage.getItem('forge_activeWorkout')).activeWorkoutLog.exercises.map(e => e.id));
    if (!(await list()).includes(id)) await page.evaluate(i => { FORGE.addExercise(i); FORGE.dismissPanel(); }, id);
    const at = (await list()).indexOf(id);
    expect(at).toBeGreaterThan(-1);
    await page.evaluate(i => FORGE.goToExercise(i), at);
    await expect(page.locator('#note-btn')).toBeVisible();
    const shown = await page.locator('.exercise-actions button').allTextContents();
    expect(shown.map(t => t.trim())).toEqual(names);
  });
}
