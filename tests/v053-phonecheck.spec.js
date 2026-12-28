// v0.53 phone check: the five steps from the release report, run on this
// build at the uncle's Moto G size (360 × 800, the config's default), in the
// sandbox, the way Jonny would tap through them.
const { test, expect } = require('./no-splash');
const folder = require('./folder.js');

const DAY = 86400000;
const ago = n => new Date(Date.now() - n * DAY).toISOString();
const set = (w, r) => ({ weight: w, entered: w, reps: r, repsDisplay: String(r), display: `${w} × ${r}`, timestamp: 1 });
const entry = (dayId, n, exercises) => ({ dayId, slotId: dayId, size: 'extended', date: ago(n), completedAt: ago(n), durationMin: 70, exercises });
// A phone that has run PH-PPL for a while on v0.52.1, on Extended.
const LOGS = {
  'push-a': [entry('push-a', 6, [
    { id: 'bb-flat-bench', name: 'Barbell Flat Bench Press', completed: true, target: '5', sets: [set(185, 5), set(185, 5), set(185, 5), set(185, 4)] },
    { id: 'incline-db-curl', name: 'Incline Dumbbell Curl', completed: true, target: '10-12', sets: [set(25, 12), set(25, 12), set(25, 10)] }])],
  'pull-b': [entry('pull-b', 2, [
    { id: 'db-hammer-curls', name: 'Dumbbell Hammer Curls', completed: true, target: '12', sets: [set(30, 12), set(30, 12), set(30, 12)] },
    { id: 'tricep-pushdown', name: 'Tricep Pushdowns', completed: true, target: '12-15', sets: [set(50, 15), set(50, 14), set(50, 12)] }])]
};
const SETTINGS = { bodyWeight: 190, workoutSize: 'extended', weightUnit: 'lbs', sizeShift: 33, program: { id: 'ph-ppl' } };

async function phone(page) {
  await page.goto('/seed.html');
  await page.evaluate(([l, s]) => {
    localStorage.clear();
    sessionStorage.clear();
    localStorage.setItem('forge_logs', JSON.stringify(l));
    localStorage.setItem('forge_settings', JSON.stringify(s));
    localStorage.setItem('forge_seenRelease', JSON.stringify('v0.52.1'));
  }, [LOGS, SETTINGS]);
  await page.goto('/index.html?sandbox');   // the home screen Sandbox shortcut
  await expect(page.locator('#splash')).toHaveCount(0, { timeout: 10000 });
}
const names = page => page.locator('.wo-item .wo-item-name').allInnerTexts();
async function overview(page, dayId) {
  await page.evaluate(d => FORGE.pickDay(d), dayId);
  await page.locator('.start-btn').click();
  await page.locator('.start-confirm').click();
  await expect(page.locator('.workout-overview-list')).toBeVisible();
}

test('phone check, step 1: Settings reads FORGE v0.53 or later and What\'s new lists the five newest releases', async ({ page }) => {
  await phone(page);
  const card = page.locator('.release-card');
  await expect(card).toBeVisible();
  // A phone that last saw v0.52.1 gets the five newest releases (RELEASE_SHOW_MAX).
  // Since v0.56.1 that window no longer reaches v0.53, which is fine: v0.53's
  // phone check is long done.
  // v0.65, which asks for a view, stays on the card after that (v0.67.1): six.
  await expect(card.locator('.release-ver')).toHaveCount(6);
  await expect(card.locator('.release-ver').last()).toHaveText('v0.65');
  await page.locator('#release-ack').click();
  await page.click('.nav-item[data-tab="settings"]');
  await folder(page, 'about');
  await expect(page.locator('#app-version')).toHaveText(/^FORGE v0\.(5[3-9]|[6-9]\d)/);   // v0.53 or later
});

test('phone check, step 2: Heavy Push has Skull Crusher and no Incline Curl; Heavy Pull has Incline Curl', async ({ page }) => {
  await phone(page);
  await page.locator('#release-ack').click();
  await overview(page, 'push-a');
  let list = await names(page);
  expect(list.join('|')).toContain('EZ-Bar Skull Crusher');
  expect(list.join('|')).not.toContain('Incline Dumbbell Curl');
  await phone(page);
  await page.locator('#release-ack').click();
  await overview(page, 'pull-a');
  list = await names(page);
  expect(list.join('|')).toContain('Incline Dumbbell Curl');
  expect(list.join('|')).not.toContain('EZ-Bar Skull Crusher');
});

test('phone check, step 3: Volume Pull has both curls and no Tricep Pushdown; Volume Push has neither curl', async ({ page }) => {
  await phone(page);
  await page.locator('#release-ack').click();
  await overview(page, 'pull-b');
  const list = (await names(page)).join('|');
  expect(list).toContain('Behind-the-Body Cable Curl');
  expect(list).toContain('EZ-Bar Reverse Curl');
  expect(list).not.toContain('Tricep Pushdown');
  await phone(page);
  await page.locator('#release-ack').click();
  await overview(page, 'push-b');
  const push = (await names(page)).join('|');
  expect(push).not.toContain('Behind-the-Body Cable Curl');
  expect(push).not.toContain('EZ-Bar Reverse Curl');
});

test('phone check, step 4: Hammer Curls on Volume Pull show 12-15 and open on the last weight', async ({ page }) => {
  await phone(page);
  await page.locator('#release-ack').click();
  await overview(page, 'pull-b');
  const row = page.locator('.wo-item', { hasText: 'Dumbbell Hammer Curls' });
  await expect(row).toContainText('12-15');
  await row.click();
  await expect(page.locator('#weight-input')).toHaveValue('30');
  await expect(page.locator('#reps-input')).toHaveValue('12');
});

test('phone check, step 5: 17.5 typed on a dumbbell move stays 17.5 on the next set', async ({ page }) => {
  await phone(page);
  await page.locator('#release-ack').click();
  await overview(page, 'pull-b');
  await page.locator('.wo-item', { hasText: 'Dumbbell Hammer Curls' }).click();
  await page.locator('#weight-input').fill('17.5');
  await page.locator('#reps-input').fill('12');
  await page.locator('button.save-set-btn', { hasText: 'Save set' }).click();
  await expect(page.locator('.set-indicator.done')).toHaveCount(1);
  await page.locator('#weight-input').waitFor();
  await expect(page.locator('#weight-input')).toHaveValue('17.5');
  // Sandbox: the real data on the phone is untouched.
  const real = await page.evaluate(() => localStorage.getItem('forge_activeWorkout'));
  expect(real).toBeNull();
});
