// Carries (v0.48): a set is a timed walk, weight plus seconds, no reps.
// History logged as reps before v0.48 must read and rank exactly as before.
const { test, expect } = require('./no-splash');
const folder = require('./folder.js');
const { timeIt } = require('./timed');

const at = new Date(Date.now() - 86400000).toISOString();
const OLD_FARMER = { weight: 50, entered: 50, reps: 40, repsDisplay: '40', display: '2×50 × 40', timestamp: 1, perHand: true };
const OLD_SUITCASE = { weight: 45, entered: 45, reps: 40, repsDisplay: '40', display: '45 × 40', timestamp: 1 };
const LOGS = { 'legs-a': [{ dayId: 'legs-a', slotId: 'legs-a', size: 'normal', date: at, completedAt: at, durationMin: 60, exercises: [
  { id: 'farmer-carry', name: 'Farmer Carry', completed: true, sets: [OLD_FARMER, OLD_FARMER] },
  { id: 'suitcase-carry', name: 'Suitcase Carry', completed: true, sets: [OLD_SUITCASE] }
] }] };
const PRS = {
  'farmer-carry': { name: 'Farmer Carry', mode: 'weight', weight: 50, entered: 50, weightMode: 'free', reps: 40, e1rm: null, date: at, prVersion: 3, perHand: true },
  'suitcase-carry': { name: 'Suitcase Carry', mode: 'weight', weight: 45, entered: 45, weightMode: 'free', reps: 40, e1rm: null, date: at, prVersion: 3 }
};
const SETTINGS = { bodyWeight: 190, workoutSize: 'normal', weightUnit: 'lbs', program: { id: 'ph-ppl' } };

async function seeded(page, withHistory) {
  await page.goto('/seed.html');
  await page.evaluate(([logs, prs, settings]) => {
    if (logs) localStorage.setItem('forge_logs', JSON.stringify(logs));
    if (prs) localStorage.setItem('forge_prs', JSON.stringify(prs));
    localStorage.setItem('forge_settings', JSON.stringify(settings));
    localStorage.setItem('forge_seenRelease', JSON.stringify('v9.99'));
  }, [withHistory ? LOGS : null, withHistory ? PRS : null, SETTINGS]);
  await page.goto('/index.html');
  await expect(page.locator('#splash')).toHaveCount(0, { timeout: 10000 });
}

async function openCarry(page, name) {
  await page.evaluate(() => FORGE.pickDay('legs-a'));
  await page.locator('.start-btn').click();
  await page.evaluate(() => FORGE.pickStartSize('normal'));   // carries are tier 2
  await page.locator('.start-confirm').click();
  await page.locator('.wo-item', { hasText: name }).click();
}

const carrySets = (page, id) => page.evaluate(i =>
  JSON.parse(localStorage.getItem('forge_activeWorkout')).activeWorkoutLog.exercises.find(e => e.id === i).sets, id);

test('a carry set is a timed walk: weight and seconds, no reps', async ({ page }) => {
  await seeded(page, false);
  await openCarry(page, 'Farmer Carry');
  await expect(page.locator('.exercise-params')).toContainText(/30-\u2060?60s/);   // \u2060: v0.66.2 keeps a range on one line
  await expect(page.locator('#reps-input')).toHaveCount(0);
  await expect(page.locator('#weight-input')).toBeVisible();
  await expect(page.locator('#seconds-row')).toBeHidden();             // no time until it's timed
  // The stopwatch fills the seconds box, like dead hangs.
  await page.locator('#stopwatch-widget').click();
  await page.waitForTimeout(2300);
  await page.locator('#stopwatch-widget').click();
  await expect(page.locator('#seconds-input')).toHaveValue(/^[23]$/);
  await page.locator('#weight-input').fill('50');
  await page.locator('#seconds-input').fill('52');
  await page.locator('button.save-set-btn', { hasText: 'Save set' }).click();
  const [s] = await carrySets(page, 'farmer-carry');
  expect(s).toMatchObject({ weight: 50, entered: 50, reps: 0, repsDisplay: '52s', display: '2×50 · 52s', secs: 52, perHand: true });
  await expect(page.locator('.si-data').first()).toHaveText('2×50 · 52s');
  // The next walk opens on this one's weight, and waits for its own time.
  await expect(page.locator('#seconds-row')).toBeHidden();
  await expect(page.locator('#stopwatch-display')).toHaveText('Tap to time');
  await expect(page.locator('#weight-input')).toHaveValue('50');
  // A record, read as a walk.
  const pr = await page.evaluate(() => JSON.parse(localStorage.getItem('forge_prs'))['farmer-carry']);
  expect(pr).toMatchObject({ weight: 50, secs: 52, reps: 0, e1rm: null, perHand: true });
  await expect(page.locator('.stat-value.pr')).toHaveText('2×50 · 52s');
  // Rep totals don't count seconds.
  await page.evaluate(() => FORGE.backToOverview());
  // kg shows the load converted and keeps the time.
  await page.click('.nav-item[data-tab="settings"]');
  await folder(page, 'units');
  await page.locator('#units-weight button', { hasText: /^kg$/ }).click();
  await page.click('.nav-item[data-tab="prs"]');
  await expect(page.locator('#main-content')).toContainText('2×22.7 · 52s');
});

test('old carries logged as reps read, rank and store exactly as before', async ({ page }) => {
  await seeded(page, true);
  const snap = () => page.evaluate(() => localStorage.getItem('forge_logs'));
  const before = await snap();
  await page.click('.nav-item[data-tab="prs"]');
  await expect(page.locator('#main-content')).toContainText('2×50 × 40');
  await expect(page.locator('#main-content')).toContainText('45 × 40');
  await page.click('.nav-item[data-tab="tracker"]');
  await page.evaluate(() => FORGE.toggleWorkoutDetail(0));
  const detail = (await page.locator('.detail-sets').allInnerTexts()).join(' | ');
  expect(detail).toContain('2×50 × 40');
  expect(detail).toContain('45 × 40');
  expect(detail).not.toMatch(/40s/);

  // In a workout: last time reads the old sets as logged, and 40
  // reps never turn up as 40 seconds.
  await page.click('.nav-item[data-tab="home"]');
  await openCarry(page, 'Farmer Carry');
  await expect(page.locator('#seconds-input')).toHaveValue('');
  await expect(page.locator('#weight-input')).toHaveValue('50');
  await expect(page.locator('.stat-value.pr')).toHaveText('2×50 × 40');
  // Same load as the old record: the old record holds.
  await timeIt(page, 60);
  await page.locator('button.save-set-btn', { hasText: 'Save set' }).click();
  let pr = await page.evaluate(() => JSON.parse(localStorage.getItem('forge_prs'))['farmer-carry']);
  expect(pr.reps).toBe(40);
  expect(pr.secs).toBeUndefined();
  // Heavier: a new record, as a walk.
  await page.locator('#weight-input').fill('55');
  await timeIt(page, 40);
  await page.locator('button.save-set-btn', { hasText: 'Save set' }).click();
  pr = await page.evaluate(() => JSON.parse(localStorage.getItem('forge_prs'))['farmer-carry']);
  expect(pr).toMatchObject({ weight: 55, secs: 40 });

  // Switching units and back never touches the stored history.
  await page.click('.nav-item[data-tab="settings"]');
  await folder(page, 'units');
  await page.locator('#units-weight button', { hasText: /^kg$/ }).click();
  await page.click('.nav-item[data-tab="tracker"]');
  await page.evaluate(() => FORGE.toggleWorkoutDetail(0));
  expect((await page.locator('.detail-sets').allInnerTexts()).join(' | ')).toContain('2×22.7 × 40');
  await page.click('.nav-item[data-tab="settings"]');
  await folder(page, 'units');
  await page.locator('#units-weight button', { hasText: /^lb$/ }).click();
  expect(await snap()).toBe(before);
});
