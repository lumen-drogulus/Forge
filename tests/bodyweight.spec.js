// Bodyweight moves (v0.49): one signed number replaces the BW / BW+ / BW- /
// Free toggle. 0 is body weight; − and + step through zero into assistance
// or added weight. A typed number needs + or − before the set saves.
const { test, expect } = require('@playwright/test');

const at = new Date(Date.now() - 86400000).toISOString();
const SETTINGS = { bodyWeight: 190, workoutSize: 'normal', weightUnit: 'lbs', program: { id: 'ph-ppl' } };

async function seeded(page, { logs, prs, settings } = {}) {
  await page.goto('/seed.html');
  await page.evaluate(([logs, prs, settings]) => {
    if (logs) localStorage.setItem('forge_logs', JSON.stringify(logs));
    if (prs) localStorage.setItem('forge_prs', JSON.stringify(prs));
    localStorage.setItem('forge_settings', JSON.stringify(settings));
    localStorage.setItem('forge_seenRelease', JSON.stringify('v9.99'));
  }, [logs || null, prs || null, settings || SETTINGS]);
  await page.goto('/index.html');
  await expect(page.locator('#splash')).toHaveCount(0, { timeout: 10000 });
}

async function openMove(page, dayId, name) {
  await page.evaluate(d => FORGE.pickDay(d), dayId);
  await page.locator('.start-btn').click();
  await page.evaluate(() => FORGE.pickStartSize('normal'));   // tier-2 moves too
  await page.locator('.start-confirm').click();
  await page.locator('.wo-item', { hasText: name }).first().click();
}

const sets = (page, id) => page.evaluate(i =>
  JSON.parse(localStorage.getItem('forge_activeWorkout')).activeWorkoutLog.exercises.find(e => e.id === i).sets, id);
const readout = page => page.locator('#bw-readout');
const save = page => page.locator('button.save-set-btn', { hasText: /Save set|Update set/ }).click();

test('pull-ups: no toggle, 0 reads Body Weight, the steppers cross zero', async ({ page }) => {
  await seeded(page);
  await openMove(page, 'pull-a', 'Pull-Ups');
  await expect(page.locator('.bw-toggle, .bw-btn')).toHaveCount(0);
  await expect(page.locator('#weight-input')).toHaveValue('0');
  await expect(readout(page)).toHaveText('Body Weight');
  await expect(page.locator('#bw-sign')).toBeHidden();

  await page.locator('.load-adj').last().click();          // +5
  await expect(readout(page)).toHaveText('BW + 5 lb');
  await expect(page.locator('#bw-label')).toHaveText(/Added/i);
  await page.locator('.load-adj').first().click();         // back to 0
  await expect(readout(page)).toHaveText('Body Weight');
  for (let i = 0; i < 8; i++) await page.locator('.load-adj').first().click();   // −40
  await expect(readout(page)).toHaveText('BW − 40 lb');
  await expect(page.locator('#bw-label')).toHaveText(/Assist/i);
  await expect(page.locator('#weight-input')).toHaveValue('40');

  await page.fill('#reps-input', '6');
  await save(page);
  const s = await sets(page, 'weighted-pullup');
  expect(s).toHaveLength(1);
  expect(s[0].display).toBe('BW-40 × 6');
  expect(s[0].entered).toBe(40);
  expect(s[0].weight).toBe(150);
  // The next set opens where this one was.
  await expect(readout(page)).toHaveText('BW − 40 lb');
  // Saving at 0 on pull-ups logs BW+0, as the BW+ default did.
  for (let i = 0; i < 8; i++) await page.locator('.load-adj').last().click();
  await expect(readout(page)).toHaveText('Body Weight');
  await save(page);
  expect((await sets(page, 'weighted-pullup'))[1].display).toMatch(/^BW\+0 × /);
});

test('a typed number saves only after + or − is picked (dips)', async ({ page }) => {
  await seeded(page);
  await openMove(page, 'push-a', 'Dips');
  await expect(page.locator('.bw-toggle, .bw-btn')).toHaveCount(0);
  await page.fill('#weight-input', '25');
  await page.dispatchEvent('#weight-input', 'input');
  await expect(page.locator('#bw-sign')).toBeVisible();
  await expect(readout(page)).toHaveText('Added or assist?');
  await page.fill('#reps-input', '8');
  await save(page);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('forge_activeWorkout') || 'null'))).toBeTruthy();
  expect(await sets(page, 'weighted-dips-a')).toHaveLength(0);
  await expect(readout(page)).toHaveClass(/flash/);

  await page.locator('.bw-sign-btn', { hasText: 'Assist' }).click();
  await expect(readout(page)).toHaveText('BW − 25 lb');
  // The row stays after a pick (v0.49.1), the pick lit, so nothing jumps under the finger.
  await expect(page.locator('#bw-sign')).toBeVisible();
  await expect(page.locator('.bw-sign-btn.on')).toHaveText(/Assist/);
  await save(page);
  let s = await sets(page, 'weighted-dips-a');
  expect(s[0].display).toBe('BW-25 × 8');

  // Retyping asks again; + this time.
  await page.fill('#weight-input', '45');
  await page.dispatchEvent('#weight-input', 'input');
  await save(page);
  expect(await sets(page, 'weighted-dips-a')).toHaveLength(1);
  await page.locator('.bw-sign-btn', { hasText: 'Added' }).click();
  await expect(readout(page)).toHaveText('BW + 45 lb');
  await page.fill('#reps-input', '8');   // each set opens on the rep target
  await save(page);
  s = await sets(page, 'weighted-dips-a');
  expect(s[1].display).toBe('BW+45 × 8');
  expect(s[1].weight).toBe(235);
  const rec = await page.evaluate(() => JSON.parse(localStorage.getItem('forge_prs'))['weighted-dips-a']);
  expect(rec.weightMode).toBe('bw-plus');
  expect(rec.entered).toBe(45);
});

test('bench or bar dips: 0 logs plain BW, added weight logs BW+', async ({ page }) => {
  await seeded(page);
  const day = await page.evaluate(() => Object.keys(FORGE_DATA.workouts).find(d =>
    (FORGE_DATA.workouts[d].exercises || []).some(e => e.id === 'bench-dip')));
  test.skip(!day, 'bench-dip is on no day of this program');
  await openMove(page, day, 'Bench or Bar Dips');
  await expect(readout(page)).toHaveText('Body Weight');
  await page.fill('#reps-input', '12');
  await save(page);
  expect((await sets(page, 'bench-dip'))[0].display).toBe('BW × 12');
  await page.locator('.load-adj').last().click();
  await page.locator('.load-adj').last().click();
  await expect(readout(page)).toHaveText('BW + 10 lb');
  await save(page);
  expect((await sets(page, 'bench-dip'))[1].display).toMatch(/^BW\+10 × /);
});

test('every bodyweight move with a load box gets the signed number', async ({ page }) => {
  await seeded(page);
  const res = await page.evaluate(() => {
    const ids = new Set();
    const all = [];
    Object.values(FORGE_DATA.workouts).forEach(w => (w.exercises || []).forEach(e => all.push(e)));
    (FORGE_DATA.library || []).forEach(e => all.push(e));
    return all.filter(e => /^bw/.test(e.baseMode || e.weightMode) && e.trackMode !== 'time' && !e.timed)
      .filter(e => !ids.has(e.id) && ids.add(e.id)).map(e => e.id);
  });
  expect(res).toEqual(expect.arrayContaining(['weighted-dips-a', 'weighted-pullup', 'bench-dip', 'pushup']));
});

test("an old Free pick goes back to the signed number; Free sets stay as typed", async ({ page }) => {
  // The uncle's case: Free tapped on pull-ups, 100 × 6 logged, toggle gone for good.
  const FREE = { weight: 100, entered: 100, reps: 6, repsDisplay: '6', display: '100 × 6', timestamp: 1 };
  const SIGNED = { weight: 215, entered: 25, reps: 5, repsDisplay: '5', display: 'BW+25 × 5', timestamp: 2 };
  const logs = { 'pull-a': [{ dayId: 'pull-a', slotId: 'pull-a', size: 'normal', date: at, completedAt: at, durationMin: 50, exercises: [
    { id: 'weighted-pullup', name: 'Pull-Ups', completed: true, sets: [SIGNED, FREE] }] }] };
  const prs = { 'weighted-pullup': { name: 'Pull-Ups', mode: 'weight', weight: 100, entered: 100, weightMode: 'free', reps: 6, e1rm: 120, date: at, prVersion: 3 } };
  await seeded(page, { logs, prs, settings: Object.assign({}, SETTINGS, { bwModes: { 'weighted-pullup': 'free' } }) });

  const after = await page.evaluate(() => ({
    modes: JSON.parse(localStorage.getItem('forge_settings')).bwModes || {},
    rec: JSON.parse(localStorage.getItem('forge_prs'))['weighted-pullup'],
    logged: JSON.parse(localStorage.getItem('forge_logs'))['pull-a'][0].exercises[0].sets
  }));
  expect(after.modes['weighted-pullup']).toBeUndefined();
  expect(after.logged[1].display).toBe('100 × 6');          // the old set, untouched
  expect(after.rec.weightMode).toBe('bw-plus');             // record back on the BW scale
  expect(after.rec.entered).toBe(25);

  await openMove(page, 'pull-a', 'Pull-Ups');
  await expect(page.locator('.bw-toggle, .bw-btn')).toHaveCount(0);
  await expect(page.locator('#bw-readout')).toBeVisible();
  // Last time reads the session on the BW scale; the Free set doesn't hijack it.
  await expect(page.locator('.stat-card').first()).toContainText('BW+25');
  await expect(page.locator('.stat-card').nth(1)).not.toContainText('100');
});

test('sign buttons: right under the box, big, and a tap with the box focused lands once', async ({ page }) => {
  await seeded(page);
  await openMove(page, 'push-a', 'Dips');
  const reps = await page.inputValue('#reps-input');
  await page.locator('#weight-input').click();
  await page.locator('#weight-input').fill('');
  await page.keyboard.type('30');
  await expect(page.locator('#bw-sign')).toBeVisible();
  await expect(page.locator('#bw-sign')).toHaveClass(/need/);
  const box = await page.locator('#weight-input').boundingBox();
  const row = await page.locator('#bw-sign').boundingBox();
  const btn = await page.locator('.bw-sign-btn').first().boundingBox();
  expect(row.y - (box.y + box.height)).toBeLessThan(40);
  expect(btn.height).toBeGreaterThanOrEqual(48);
  expect(btn.width).toBeGreaterThan(140);
  expect(await page.evaluate(() => document.activeElement.id)).toBe('weight-input');
  await page.locator('.bw-sign-btn', { hasText: 'Assist' }).tap();
  await expect(readout(page)).toHaveText('BW − 30 lb');
  await expect(page.locator('#reps-input')).toHaveValue(reps);          // the tap didn't fall through to +1
  expect(await page.evaluate(() => document.activeElement.id)).not.toBe('weight-input');   // keyboard closed
  // Changed mind: the other button switches sides.
  await page.locator('.bw-sign-btn', { hasText: 'Added' }).tap();
  await expect(readout(page)).toHaveText('BW + 30 lb');
  // Back to 0 hides the row.
  for (let i = 0; i < 6; i++) await page.locator('.load-adj').first().click();
  await expect(readout(page)).toHaveText('Body Weight');
  await expect(page.locator('#bw-sign')).toBeHidden();
});
