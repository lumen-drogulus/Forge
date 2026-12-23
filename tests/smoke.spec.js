// FORGE smoke tests. Five checks that the app's core path still works.
// Every test starts in a fresh browser: no real phone data is touched.
const { test, expect } = require('@playwright/test');
const { sayYes } = require('./ask');

// Since v0.43 a phone with nothing on it opens on the program quiz
// (tests/quiz.spec.js). These checks are about the core path on a phone that
// runs PH-PPL, as Jonny's and the Uncle's do, so each test starts with the
// program chosen and nothing else saved.
const PH_PPL_SETTINGS = { bodyWeight: 180, workoutSize: 'normal', weightUnit: 'lbs', sizeShift: 33, program: { id: 'ph-ppl' } };

// Open the app and wait for the splash (2 s, then a 0.6 s fade) to go. The real
// one, on purpose: the other files skip it (tests/no-splash.js).
async function openApp(page) {
  await page.addInitScript(s => {
    if (localStorage.getItem('forge_settings')) return;
    localStorage.setItem('forge_settings', JSON.stringify(s));
    localStorage.setItem('forge_seenRelease', JSON.stringify('v9.99'));   // no What's new card
  }, PH_PPL_SETTINGS);
  await page.goto('/index.html');
  await expect(page.locator('#splash')).toHaveCount(0, { timeout: 10000 });
}

// Home > Start > confirm on the start sheet. A PH-PPL phone with no history starts on Heavy Push.
async function startWorkout(page) {
  await page.locator('.start-btn').click();
  await page.locator('.start-confirm').click();
  await expect(page.locator('.workout-overview-list')).toBeVisible();
}

// Open the barbell bench (a plain weight-and-reps move) and save one set.
async function logSet(page) {
  await page.locator('.wo-item', { hasText: 'Barbell Flat Bench Press' }).click();
  await page.locator('#weight-input').fill('135');
  await page.locator('#reps-input').fill('5');
  await page.locator('button.save-set-btn', { hasText: 'Save set' }).click();
  await expect(page.locator('.set-indicator.done')).toHaveCount(1);
}

// Back to the overview, End, accept the "End workout?" question.
async function endWorkout(page) {
  await page.locator('.back-btn').first().click();
  await page.locator('.ov-head .skip-btn', { hasText: 'End' }).click();
  await sayYes(page);
  await expect(page.locator('.recap')).toBeVisible();
}

test('1. app loads', async ({ page }) => {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await openApp(page);
  await expect(page.locator('.ro-name')).toHaveText('Heavy Push');
  await expect(page.locator('.start-btn')).toBeVisible();
  expect(errors).toEqual([]);
});

test('2. start a workout', async ({ page }) => {
  await openApp(page);
  await startWorkout(page);
  await expect(page.locator('.wo-item', { hasText: 'Barbell Flat Bench Press' })).toBeVisible();
  await expect(page.locator('.ov-head .skip-btn', { hasText: 'End' })).toBeVisible();
});

test('3. log a set', async ({ page }) => {
  await openApp(page);
  await startWorkout(page);
  await logSet(page);
  await expect(page.locator('#rest-timer')).toHaveClass(/active/);
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('forge_activeWorkout')));
  const bench = saved.activeWorkoutLog.exercises.find(e => e.id === 'bb-flat-bench');
  expect(bench.sets).toHaveLength(1);
  expect(bench.sets[0].reps).toBe(5);
});

test('4. end a workout and see the recap', async ({ page }) => {
  await openApp(page);
  await startWorkout(page);
  await logSet(page);
  await endWorkout(page);
  await expect(page.locator('.rc-title')).toHaveText(/logged/i);
  await expect(page.locator('.rc-row', { hasText: 'Barbell Flat Bench Press' })).toBeVisible();
  await page.locator('.complete-btn').click();
  await expect(page.locator('.start-btn')).toBeVisible();
  const logs = await page.evaluate(() => JSON.parse(localStorage.getItem('forge_logs')));
  expect(logs['push-a']).toHaveLength(1);
});

test('5. offline reload works', async ({ page, context }) => {
  await openApp(page);
  // Wait until the offline worker is installed and in charge of the page.
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller) {
      await new Promise(r => navigator.serviceWorker.addEventListener('controllerchange', r, { once: true }));
    }
  });
  await startWorkout(page);
  await logSet(page);
  await endWorkout(page);
  await page.locator('.complete-btn').click();

  await context.setOffline(true);
  await page.reload();
  await expect(page.locator('#splash')).toHaveCount(0, { timeout: 10000 });
  await expect(page.locator('.ro-name')).toBeVisible();
  await expect(page.locator('.start-btn')).toBeVisible();
  const logs = await page.evaluate(() => JSON.parse(localStorage.getItem('forge_logs')));
  expect(logs['push-a']).toHaveLength(1);
});
