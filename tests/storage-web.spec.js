// The browser version after the storage moved behind js/disk.js: still plain
// localStorage under the same names, with none of the store app's screens. What
// is new for it: the backup file says what it is and carries the open workout,
// and the question before a restore shows both sides.
const { test, expect } = require('./no-splash');
const { sayYes, sayOK } = require('./ask');
const fs = require('fs');

const ago = n => new Date(Date.now() - n * 86400000).toISOString();
const PPL = { bodyWeight: 190, workoutSize: 'normal', weightUnit: 'lbs', sizeShift: 33, restPreset: 'short', program: { id: 'ph-ppl' } };
const entry = n => ({ dayId: 'push-a', slotId: 'push-a', size: 'normal', date: ago(n), completedAt: ago(n), durationMin: 60, exercises: [{ id: 'bb-flat-bench', name: 'Barbell Flat Bench Press', completed: true, sets: [{ weight: 135, entered: 135, reps: 5, repsDisplay: '5', display: '135 \u00d7 5', timestamp: 1 }] }] });
const live = start => ({ dayId: 'push-a', workoutPhase: 'overview', currentExerciseIndex: 0, currentSetIndex: 1, workoutStartTime: start, activeWorkoutLog: { dayId: 'push-a', slotId: 'push-a', size: 'normal', date: ago(0), exercises: [{ id: 'bb-flat-bench', name: 'Barbell Flat Bench Press', completed: false, sets: [{ weight: 140, entered: 140, reps: 5, repsDisplay: '5', display: '140 \u00d7 5', timestamp: Date.now() - 6e4 }] }] } });

async function seeded(page, data) {
  await page.goto('/seed.html');
  await page.evaluate(d => { localStorage.clear(); Object.keys(d).forEach(k => localStorage.setItem('forge_' + k, JSON.stringify(d[k]))); }, Object.assign({ settings: PPL, seenRelease: 'v9.99' }, data));
  await page.goto('/index.html');
  await expect(page.locator('#splash')).toHaveCount(0, { timeout: 10000 });
}
const read = (page, key) => page.evaluate(k => JSON.parse(localStorage.getItem('forge_' + k)), key);

test('the browser keeps using localStorage under the same names, and shows none of the store app\u2019s screens', async ({ page }) => {
  await seeded(page, { logs: { 'push-a': [entry(30), entry(29), entry(28)] }, welcomedFor: 'x' });
  await page.evaluate(() => FORGE.setUnits('weight', 'kg'));
  expect((await read(page, 'settings')).weightUnit).toBe('kg');
  const keys = await page.evaluate(() => Object.keys(localStorage));
  expect(keys.filter(k => !/^forge_(logs|settings|seenRelease|completedDays|prs|welcomedFor)$/.test(k))).toEqual([]);
  expect(await page.locator('#ask-body').count()).toBe(0);
  if (await page.locator('#welcome-go').count()) await page.locator('#welcome-go').click();
  await expect(page.locator('.backup-nudge')).toBeVisible();   // the reminder stays here
  await page.click('.nav-item[data-tab="settings"]');
  await expect(page.locator('#backup-btn')).toBeVisible();
  await expect(page.locator('#moving-open')).toHaveCount(0);
});
test('setup in the browser has no file door', async ({ page }) => {
  await page.goto('/index.html');
  await expect(page.locator('#view-go')).toBeVisible({ timeout: 10000 });
  await expect(page.locator('#have-forge')).toHaveCount(0);
});

test('a backup says what it is and carries the workout in progress; another phone picks it up, and Undo takes it away again', async ({ page }, info) => {
  const start = Date.now() - 12e5;
  await seeded(page, { logs: { 'push-a': [entry(2), entry(1)] }, activeWorkout: live(start) });
  await page.click('.nav-item[data-tab="settings"]');
  const dl = page.waitForEvent('download');
  await page.locator('#backup-btn').click();
  const file = info.outputPath('b.json');
  await (await dl).saveAs(file);
  const b = JSON.parse(fs.readFileSync(file, 'utf8'));
  expect(b.forgeBackup).toMatchObject({ format: 1, from: 'web', app: expect.stringMatching(/^v\d/) });
  expect(Math.abs(Date.parse(b.forgeBackup.madeAt) - Date.now())).toBeLessThan(60000);
  expect(b.activeWorkout.activeWorkoutLog.exercises[0].sets).toHaveLength(1);

  await seeded(page, { logs: { 'push-a': [entry(9)] } });
  await page.click('.nav-item[data-tab="settings"]');
  await page.setInputFiles('#import-file', file);
  const asked = await sayYes(page);
  expect(asked).toMatch(/This phone: 1 workout, last on .+\.\nThe file: 2 workouts, last on /);
  expect(asked).not.toMatch(/on this phone stays/);
  await sayOK(page);
  expect((await read(page, 'activeWorkout')).workoutStartTime).toBe(start);
  await expect(page.locator('.resume-card')).toBeVisible();
  await page.click('.nav-item[data-tab="settings"]');
  await page.locator('#undo-restore').click();
  await sayYes(page);
  await sayOK(page);
  expect(await read(page, 'activeWorkout')).toBeNull();
  expect((await read(page, 'logs'))['push-a']).toHaveLength(1);
});

// v0.70.6: one that runs past midnight is on the day it was started, here too. People
// are told to check this line against their old phone.
test('the restore question dates a late workout by the day it was started', async ({ page }, info) => {
  const at = h => new Date(2026, 5, 10, 0, h * 60).getTime();   // hours after midnight on June 10
  const late = Object.assign(entry(0), { startedAt: at(23.5), date: new Date(at(24.4)).toISOString(), completedAt: new Date(at(24.4)).toISOString() });
  await seeded(page, { logs: { 'push-a': [late] } });
  if (await page.locator('#welcome-go').count()) await page.locator('#welcome-go').click();
  const file = info.outputPath('late.json');
  fs.writeFileSync(file, JSON.stringify({ forgeBackup: { format: 1 }, logs: { 'push-a': [Object.assign({}, late, { startedAt: at(47.5), completedAt: new Date(at(48.4)).toISOString() })] }, settings: PPL }));
  await page.click('.nav-item[data-tab="settings"]');
  await page.setInputFiles('#import-file', file);
  expect(await sayYes(page)).toMatch(/This phone: 1 workout, last on Jun 10[^\d].*\nThe file: 1 workout, last on Jun 11[^\d]/);
});

test('a phone in the middle of a workout keeps its own, through the restore and the undo', async ({ page }, info) => {
  const mine = Date.now() - 6e5, file = info.outputPath('b.json');
  fs.writeFileSync(file, JSON.stringify({ forgeBackup: { format: 1 }, logs: { 'push-a': [entry(3), entry(2)] }, settings: PPL, activeWorkout: live(Date.now() - 9e5) }));
  await seeded(page, { logs: { 'push-a': [entry(9)] }, activeWorkout: live(mine) });
  await page.click('.nav-item[data-tab="settings"]');
  await page.setInputFiles('#import-file', file);
  expect(await sayYes(page)).toMatch(/The workout in progress on this phone stays/);
  await sayOK(page);
  expect((await read(page, 'activeWorkout')).workoutStartTime).toBe(mine);
  await page.click('.nav-item[data-tab="settings"]');
  await page.locator('#undo-restore').click();
  await sayYes(page);
  await sayOK(page);
  expect((await read(page, 'activeWorkout')).workoutStartTime).toBe(mine);
});

test('a backup from a newer FORGE, or with a damaged open workout, is turned away and nothing changes', async ({ page }, info) => {
  await seeded(page, { logs: { 'push-a': [entry(9)] } });
  await page.click('.nav-item[data-tab="settings"]');
  for (const [body, words] of [[{ forgeBackup: { format: 2 }, logs: {} }, /^Update FORGE to use that file/], [{ forgeBackup: { format: 1 }, logs: {}, activeWorkout: { activeWorkoutLog: {} } }, /workout in progress is damaged/]]) {
    const file = info.outputPath('x' + Object.keys(body).length + '.json');
    fs.writeFileSync(file, JSON.stringify(body));
    await page.setInputFiles('#import-file', file);
    expect(await sayOK(page)).toMatch(words);
  }
  expect((await read(page, 'logs'))['push-a']).toHaveLength(1);
});
