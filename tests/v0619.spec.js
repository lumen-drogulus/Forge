// v0.61.9: the button after a move's last set says where it really goes, and
// the unused Google Sheets code is gone.
const { test, expect } = require('./no-splash');

const HOUR = 3600000, DAY = 24 * HOUR;
const iso = t => new Date(t).toISOString();
const PPL = { bodyWeight: 190, bwSet: true, workoutSize: 'light', weightUnit: 'lbs', sizeShift: 33, restPreset: 'short', program: { id: 'ph-ppl' } };
const mk = (w, r) => ({ weight: w, entered: w, reps: r, repsDisplay: String(r), display: `${w} × ${r}`, timestamp: Date.now() - 60000 });
// The moves of Heavy Push on Light, as the app starts it: id, name, planned sets.
const LIGHT = [['explosive-pushup', 'Explosive Push-Ups', 2], ['bb-flat-bench', 'Barbell Flat Bench Press', 4], ['bb-overhead-press', 'Standing Barbell OHP', 4],
  ['weighted-dips-a', 'Dips', 3], ['cg-bench-press', 'Close-Grip Bench Press', 3], ['back-extension', 'Back Extension', 3], ['db-lateral-raise', 'Dumbbell Lateral Raises', 3]];

// A workout open on move number `at`, every planned set of it logged.
function live({ done = [], skipped = [], at }) {
  const t = Date.now() - 600000;
  return { dayId: 'push-a', workoutPhase: 'exercise', currentExerciseIndex: at, currentSetIndex: LIGHT[at][2], skippedExercises: skipped, workoutStartTime: t,
    activeWorkoutLog: { dayId: 'push-a', slotId: 'push-a', size: 'light', rest: 'short', date: iso(t),
      exercises: LIGHT.map(([id, name, n], i) => ({ id, name, target: '5', completed: done.includes(i),
        sets: i === at ? Array.from({ length: n }, () => mk(100, 5)) : [] })) } };
}
async function seeded(page, raw) {
  await page.goto('/seed.html');
  await page.evaluate(r => {
    localStorage.clear();
    sessionStorage.clear();
    Object.keys(r).forEach(k => localStorage.setItem('forge_' + k, JSON.stringify(r[k])));
  }, Object.assign({ settings: PPL, seenRelease: 'v9.99' }, raw));
  await page.goto('/index.html');
  await expect(page.locator('#splash')).toHaveCount(0, { timeout: 10000 });
}
async function open(page, workout) {
  await seeded(page, { activeWorkout: live(workout) });
  await page.locator('.resume-card').click();
  await expect(page.locator('.exercise-name')).toHaveText(LIGHT[workout.at][1]);
}
const button = page => page.locator('#main-content button.save-set-btn');
const list = page => page.locator('.workout-overview-list');

// ---- 79: the button after the last set ----
test('79: every later move skipped or finished, the button doesn\'t say Next exercise, and it goes to the list', async ({ page }) => {
  await open(page, { at: 4, done: [0, 1, 2, 5], skipped: [3, 6] });
  await expect(button(page)).toContainText('Finish last exercise');
  await button(page).click();
  await expect(list(page)).toBeVisible();
  await expect(button(page)).toContainText('Complete workout');
});

test('79: on the last move with an earlier one still open, the button says Next exercise and goes there', async ({ page }) => {
  await open(page, { at: 6, done: [0, 2, 3, 4, 5] });
  await expect(button(page)).toContainText('Next exercise');
  await button(page).click();
  await expect(page.locator('.exercise-name')).toHaveText(LIGHT[1][1]);
});

test('79: a later move still open, and the plain end of a workout, read as before', async ({ page }) => {
  await open(page, { at: 1, done: [0], skipped: [2] });
  await expect(button(page)).toContainText('Next exercise');
  await button(page).click();
  await expect(page.locator('.exercise-name')).toHaveText(LIGHT[3][1]);

  await open(page, { at: 6, done: [0, 1, 2, 3, 4, 5] });
  await expect(button(page)).toContainText('Finish last exercise');
  await button(page).click();
  await expect(list(page)).toBeVisible();
});

// ---- 54: Google Sheets ----
// A copy whose config.js still has the old lines, with addresses in them.
async function oldConfig(page) {
  await page.route('**/js/config.js*', r => r.fulfill({ contentType: 'text/javascript',
    body: 'const FORGE_CONFIG = { owner: "", sheetsWebhookUrl: "/old-sheet", sheetsViewUrl: "/old-sheet-view" };' }));
  await page.addInitScript(() => {
    window.__sent = [];
    const f = window.fetch;
    window.fetch = function (u) { window.__sent.push(String(u && u.url || u)); return f ? f.apply(this, arguments) : Promise.reject(new Error('no fetch')); };
  });
}
const sent = page => page.evaluate(() => window.__sent.filter(u => u.includes('old-sheet')));

test('54: a new phone starts on its own data and asks no sheet for it', async ({ page }) => {
  await oldConfig(page);
  await page.goto('/seed.html');
  await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });
  await page.goto('/index.html');
  await expect(page.locator('#quiz-overlay')).toBeVisible({ timeout: 10000 });
  expect(await sent(page)).toEqual([]);
});

test('54: the backup reminder shows, Tracker has no sheet button, and a finished workout is sent nowhere', async ({ page }) => {
  await oldConfig(page);
  const t = Date.now() - 8 * DAY;   // old enough for the backup reminder (7 days), too recent for welcome back (10)
  const old = { dayId: 'push-a', slotId: 'push-a', size: 'light', rest: 'short', date: iso(t - HOUR), completedAt: iso(t), durationMin: 60,
    exercises: [{ id: LIGHT[1][0], name: LIGHT[1][1], completed: true, sets: [mk(135, 5)] }] };
  await seeded(page, { logs: { 'push-a': [old] } });
  await expect(page.locator('.backup-nudge')).toContainText('Not backed up yet');
  await page.click('.nav-item[data-tab="tracker"]');
  await expect(page.locator('.page-title')).toHaveText('Tracker');
  await expect(page.locator('#main-content')).not.toContainText('Google');

  await seeded(page, { logs: { 'push-a': [old] }, activeWorkout: live({ at: 6, done: [0, 1, 2, 3, 4, 5] }) });
  await page.locator('.resume-card').click();
  await button(page).click();
  await button(page).filter({ hasText: 'Complete workout' }).click();
  await expect(page.locator('.recap')).toBeVisible();
  const logs = await page.evaluate(() => JSON.parse(localStorage.getItem('forge_logs')));
  expect(logs['push-a']).toHaveLength(2);
  expect(await sent(page)).toEqual([]);
});
