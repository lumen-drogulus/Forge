// Units (v0.45): weights stored in lb and cardio distance in the machine's
// unit, always; the setting changes only what screens show and what typing
// means. Switching must never change a stored number.
const { test, expect } = require('./no-splash');
const folder = require('./folder.js');

const LB_PER_KG = 2.20462262185;
const at = new Date(Date.now() - 86400000).toISOString();
const set = (weight, entered, reps, display, extra) => Object.assign({ weight, entered, reps, repsDisplay: String(reps), display, timestamp: 1 }, extra || {});
const LOGS = {
  'push-a': [{ dayId: 'push-a', slotId: 'push-a', size: 'normal', date: at, completedAt: at, durationMin: 60, extras: ['cardio-treadmill', 'cardio-rower'], exercises: [
    { id: 'bb-flat-bench', name: 'Barbell Flat Bench Press', completed: true, sets: [set(185, 185, 5, '185 × 5')] },
    { id: 'weighted-dips-a', name: 'Dips', completed: true, sets: [set(215, 25, 8, 'BW+25 × 8')] },
    { id: 'db-lateral-raise', name: 'Dumbbell Lateral Raises', completed: true, sets: [set(25, 25, 12, '2×25 × 12', { perHand: true })] },
    { id: 'cardio-treadmill', name: 'Treadmill', completed: true, added: true, sets: [{ weight: 0, entered: null, reps: 0, repsDisplay: '', display: '20 min · 2 mi · 3%', timestamp: 1, cardio: { min: 20, dist: 2, level: 3 } }] },
    { id: 'cardio-rower', name: 'Rowing Machine', completed: true, added: true, sets: [{ weight: 0, entered: null, reps: 0, repsDisplay: '', display: '10 min · 2000 m · L5', timestamp: 1, cardio: { min: 10, dist: 2000, level: 5 } }] }
  ] }]
};
const SETTINGS = { bodyWeight: 190, workoutSize: 'normal', weightUnit: 'lbs', sizeShift: 33, program: { id: 'ph-ppl' } };

async function seeded(page) {
  await page.goto('/seed.html');
  await page.evaluate(([logs, settings]) => {
    localStorage.setItem('forge_logs', JSON.stringify(logs));
    localStorage.setItem('forge_settings', JSON.stringify(settings));
    localStorage.setItem('forge_seenRelease', JSON.stringify('v9.99'));
    localStorage.setItem('forge_prs', JSON.stringify({ 'bb-flat-bench': { name: 'Barbell Flat Bench Press', mode: 'weight', weight: 185, entered: 185, weightMode: 'free', reps: 5, e1rm: 216, date: new Date().toISOString(), prVersion: 3 } }));
  }, [LOGS, SETTINGS]);
  await page.goto('/index.html');
  await expect(page.locator('#splash')).toHaveCount(0, { timeout: 10000 });
}

async function units(page, w, d) {
  await page.click('.nav-item[data-tab="settings"]');
  await folder(page, 'units');
  if (w) await page.locator('#units-weight button', { hasText: new RegExp('^' + w + '$') }).click();
  if (d) await page.locator('#units-dist button', { hasText: new RegExp('^' + d + '$') }).click();
}

async function trackerText(page) {
  await page.click('.nav-item[data-tab="tracker"]');
  await page.evaluate(() => FORGE.toggleWorkoutDetail(0));
  return page.locator('.detail-sets').allInnerTexts().then(t => t.join(' | '));
}

const stored = page => page.evaluate(() => ({ logs: localStorage.getItem('forge_logs'), prs: localStorage.getItem('forge_prs') }));

test('an existing phone stays lb and miles, and reads as before', async ({ page }) => {
  await seeded(page);
  await page.click('.nav-item[data-tab="prs"]');
  await expect(page.locator('#main-content')).toContainText('185 × 5');
  const t = await trackerText(page);
  expect(t).toContain('185 × 5');
  expect(t).toContain('BW+25 × 8');
  expect(t).toContain('2×25 × 12');
  expect(t).toContain('20 min · 2 mi · 3%');
  expect(t).toContain('10 min · 2187 yd · L5');      // the rower follows Distance (v0.46)
  const s = await page.evaluate(() => JSON.parse(localStorage.getItem('forge_settings')));
  expect(s.weightUnit).toBe('lbs');
  expect(s.distUnit).toBeUndefined();
});

test('kg and km change what shows, never what is stored', async ({ page }) => {
  await seeded(page);
  await page.click('.nav-item[data-tab="prs"]');   // records get built on boot; take the baseline after
  const before = await stored(page);
  await units(page, 'kg', 'km');
  await folder(page, 'you');
  await expect(page.locator('#settings-bw')).toHaveValue('86.2');
  let t = await trackerText(page);
  expect(t).toContain('83.9 × 5');
  expect(t).toContain('BW+11.3 × 8');
  expect(t).toContain('2×11.3 × 12');
  expect(t).toContain('20 min · 3.22 km · 3%');
  expect(t).toContain('10 min · 2000 m · L5');      // km: the rower in meters
  await page.click('.nav-item[data-tab="prs"]');
  await expect(page.locator('#main-content')).toContainText('83.9 × 5');
  await units(page, 'lb', 'mi');
  t = await trackerText(page);
  expect(t).toContain('185 × 5');
  expect(t).toContain('20 min · 2 mi · 3%');
  expect(await stored(page)).toEqual(before);
  const s = await page.evaluate(() => JSON.parse(localStorage.getItem('forge_settings')));
  expect(s.bodyWeight).toBe(190);
});

test('a set typed in kg is stored in lb and reads back exactly', async ({ page }) => {
  await seeded(page);
  await units(page, 'kg');
  await page.click('.nav-item[data-tab="home"]');
  await page.evaluate(() => FORGE.pickDay('push-a'));   // the seeded log makes Heavy Pull next
  await page.locator('.start-btn').click();
  await page.locator('.start-confirm').click();
  await page.locator('.wo-item', { hasText: 'Barbell Flat Bench Press' }).click();
  await expect(page.locator('#weight-input')).toHaveValue('83.9');   // last time's 185 lb
  await expect(page.locator('label.load-label[for="weight-input"]')).toContainText('kg');
  await page.locator('.load-adj', { hasText: '+2.5' }).click();
  await expect(page.locator('#weight-input')).toHaveValue('86.4');
  // Plates in kg: 100 on a 20 kg bar is 25 + 15 a side.
  await page.locator('#weight-input').fill('100');
  await page.locator('.action-btn', { hasText: 'Plates' }).click();
  await expect(page.locator('.plate-per-side')).toHaveText('40 kg per side · 20 kg bar');
  await expect(page.locator('#plate-panel .save-set-btn')).toHaveText(/use 100 kg/i);
  await page.locator('#plate-panel .save-set-btn').click();
  await page.waitForTimeout(400);
  await page.locator('#reps-input').fill('5');
  await page.locator('button.save-set-btn', { hasText: 'Save set' }).click();
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('forge_activeWorkout')));
  const bench = saved.activeWorkoutLog.exercises.find(e => e.id === 'bb-flat-bench').sets[0];
  expect(bench.weight).toBeCloseTo(100 * LB_PER_KG, 6);
  expect(bench.display).toBe('220.5 × 5');
  await expect(page.locator('.si-data').first()).toHaveText('100 × 5');
});

test('treadmill in km stores miles', async ({ page }) => {
  await seeded(page);
  await units(page, null, 'km');
  await page.click('.nav-item[data-tab="home"]');
  await page.locator('.start-btn').click();
  await page.locator('.start-confirm').click();
  await page.evaluate(() => { FORGE.addExercise('cardio-treadmill'); FORGE.dismissPanel(); });
  await page.waitForTimeout(400);
  await page.locator('.wo-item', { hasText: 'Treadmill' }).click();
  await expect(page.locator('#cardio-dist')).toHaveValue('3.22');   // last time's 2 mi
  await page.locator('#cardio-min').fill('25');
  await page.locator('#cardio-dist').fill('5');
  await page.locator('button.save-set-btn', { hasText: /save treadmill/i }).click();
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('forge_activeWorkout')));
  const tm = saved.activeWorkoutLog.exercises.find(e => e.id === 'cardio-treadmill').sets[0];
  expect(tm.cardio.dist).toBeCloseTo(5 / 1.609344, 9);
  expect(tm.display).toBe('25 min · 3.11 mi · 3%');
  await expect(page.locator('.si-data').first()).toContainText('5 km');
});

test('the rower follows Distance: yards typed are stored as meters', async ({ page }) => {
  await seeded(page);
  await page.locator('.start-btn').click();
  await page.locator('.start-confirm').click();
  await page.evaluate(() => { FORGE.addExercise('cardio-rower'); FORGE.dismissPanel(); });
  await page.waitForTimeout(400);
  await page.locator('.wo-item', { hasText: 'Rowing' }).click();
  await expect(page.locator('.cardio-unit').nth(1)).toHaveText('yd');
  await expect(page.locator('#cardio-dist')).toHaveValue('2187');   // last time's 2000 m
  await expect(page.locator('.cardio-last-v')).toHaveText('10 min · 2187 yd · L5');
  await page.locator('#cardio-min').fill('8');
  await page.locator('#cardio-dist').fill('1750');
  await page.locator('button.save-set-btn', { hasText: /save rowing/i }).click();
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('forge_activeWorkout')));
  const row = saved.activeWorkoutLog.exercises.find(e => e.id === 'cardio-rower').sets[0];
  expect(row.cardio.dist).toBeCloseTo(1750 * 0.9144, 9);
  expect(row.display).toBe('8 min · 1600 m · L5');
  await expect(page.locator('.si-data').first()).toContainText('1750 yd');
});

// Jonny's report on v0.45: open an exercise, change units in Settings, go
// back. The screen must already be in the new units, and what was typed
// must carry over, converted.
test('switching units mid-exercise shows at once and keeps what was typed', async ({ page }) => {
  await seeded(page);
  await page.evaluate(() => FORGE.pickDay('push-a'));
  await page.locator('.start-btn').click();
  await page.locator('.start-confirm').click();
  await page.locator('.wo-item', { hasText: 'Barbell Flat Bench Press' }).click();
  await page.locator('#weight-input').fill('135');
  await page.locator('#reps-input').fill('7');
  await units(page, 'kg');
  await page.click('.nav-item[data-tab="home"]');
  await page.click('.resume-card');
  await expect(page.locator('label.load-label[for="weight-input"]')).toContainText('kg');
  await expect(page.locator('#weight-input')).toHaveValue('61.2');
  await expect(page.locator('#reps-input')).toHaveValue('7');
  await expect(page.locator('.stat-value').first()).not.toContainText('lb');
  // And back, untouched: the exact 135 is still behind the box (v0.47).
  await units(page, 'lb');
  await page.click('.nav-item[data-tab="home"]');
  await page.click('.resume-card');
  await expect(page.locator('#weight-input')).toHaveValue('135');

  // The rower, the way Jonny hit it: yards on screen, switch to km, meters.
  await page.evaluate(() => { FORGE.backToOverview(); FORGE.addExercise('cardio-rower'); FORGE.dismissPanel(); });
  await page.waitForTimeout(400);
  await page.locator('.wo-item', { hasText: 'Rowing' }).click();
  await page.locator('#cardio-dist').fill('1000');
  await units(page, null, 'km');
  await page.click('.nav-item[data-tab="home"]');
  await page.click('.resume-card');
  await expect(page.locator('.cardio-unit').nth(1)).toHaveText('m');
  await expect(page.locator('#cardio-dist')).toHaveValue('914');
  await expect(page.locator('.cardio-last-v')).toHaveText('10 min · 2000 m · L5');
});

// v0.47, from the headless check of v0.46: 135 lb typed, to kg and back,
// saved, must be 135, not 134.9. An edited box saves what was typed.
test('a typed weight survives a round trip exactly; an edit saves as typed', async ({ page }) => {
  await seeded(page);
  await page.evaluate(() => FORGE.pickDay('push-a'));
  await page.locator('.start-btn').click();
  await page.locator('.start-confirm').click();
  await page.locator('.wo-item', { hasText: 'Barbell Flat Bench Press' }).click();
  const hop = async (w) => { await units(page, w); await page.click('.nav-item[data-tab="home"]'); await page.click('.resume-card'); };
  await page.locator('#weight-input').fill('135');
  await page.locator('#reps-input').fill('6');
  await hop('kg');
  await expect(page.locator('#weight-input')).toHaveValue('61.2');
  await hop('lb');
  await hop('kg');
  await hop('lb');
  await expect(page.locator('#weight-input')).toHaveValue('135');
  await page.locator('button.save-set-btn', { hasText: 'Save set' }).click();
  let sets = (await page.evaluate(() => JSON.parse(localStorage.getItem('forge_activeWorkout')))).activeWorkoutLog.exercises.find(e => e.id === 'bb-flat-bench').sets;
  expect(sets[0].weight).toBe(135);
  expect(sets[0].display).toBe('135 × 6');
  // Saved while on kg, untouched: still exactly 135 lb.
  await page.locator('#weight-input').fill('135');
  await page.locator('#reps-input').fill('6');
  await hop('kg');
  await page.locator('button.save-set-btn', { hasText: 'Save set' }).click();
  sets = (await page.evaluate(() => JSON.parse(localStorage.getItem('forge_activeWorkout')))).activeWorkoutLog.exercises.find(e => e.id === 'bb-flat-bench').sets;
  expect(sets[1].weight).toBe(135);
  expect(sets[1].display).toBe('135 × 6');
  // Edited after the switch: what was typed is what counts.
  await page.locator('#weight-input').fill('135');
  await page.locator('#reps-input').fill('6');
  await hop('kg');
  await page.locator('#weight-input').fill('62.5');
  await page.locator('button.save-set-btn', { hasText: 'Save set' }).click();
  sets = (await page.evaluate(() => JSON.parse(localStorage.getItem('forge_activeWorkout')))).activeWorkoutLog.exercises.find(e => e.id === 'bb-flat-bench').sets;
  expect(sets[2].weight).toBeCloseTo(62.5 * LB_PER_KG, 6);
  await expect(page.locator('.si-data').nth(2)).toHaveText('62.5 × 6');
});
