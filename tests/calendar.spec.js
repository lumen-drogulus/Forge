// The calendar (v0.48): one marker for training, a check for a day worked out. A
// marked day shows its stats, read only. Since v0.71 a blank day up to today opens
// the activities (tests/v071.spec.js); days ahead still do nothing.
// A rest mark stored before v0.48 stays in the data but isn't shown.
const { test, expect } = require('./no-splash');
const folder = require('./folder.js');
const { sayYes } = require('./ask');

function ymd(off) {
  const d = new Date(); d.setDate(d.getDate() + off);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
const Y = ymd(-1), REST = ymd(-2), TODAY = ymd(0), AHEAD = ymd(1);
const done = new Date(Y + 'T18:00:00').toISOString();
const set = (w, r, d) => ({ weight: w, entered: w, reps: r, repsDisplay: String(r), display: d, timestamp: 1 });
const LOGS = { 'push-a': [{ dayId: 'push-a', slotId: 'push-a', size: 'normal', date: done, completedAt: done, durationMin: 58, exercises: [
  { id: 'bb-flat-bench', name: 'Barbell Flat Bench Press', completed: true, sets: [set(185, 5, '185 × 5'), set(185, 5, '185 × 5')] },
  { id: 'bb-overhead-press', name: 'Standing Barbell OHP', completed: true, sets: [set(95, 6, '95 × 6')] }
] }] };
const RESTDAY = { date: REST, type: 'rest', dayId: 'rest', size: 'normal', completedAt: REST + 'T12:00:00.000Z', manual: true, slotId: null };

async function seeded(page) {
  await page.goto('/seed.html');
  await page.evaluate(([logs, rest]) => {
    localStorage.setItem('forge_logs', JSON.stringify(logs));
    localStorage.setItem('forge_completedDays', JSON.stringify([rest]));
    localStorage.setItem('forge_settings', JSON.stringify({ bodyWeight: 190, workoutSize: 'normal', weightUnit: 'lbs', program: { id: 'ph-ppl' } }));
    localStorage.setItem('forge_seenRelease', JSON.stringify('v9.99'));
  }, [LOGS, RESTDAY]);
  await page.goto('/index.html');
  await expect(page.locator('#splash')).toHaveCount(0, { timeout: 10000 });
}
const weekCell = (page, ds) => page.locator(`.wk-day[aria-label="${ds}"]`);
const monthCell = (page, ds) => page.locator(`.cal-day[data-date="${ds}"]`);


test('one marker: a check for a workout; rest and empty days are blank; no codes', async ({ page }) => {
  await seeded(page);
  await expect(weekCell(page, Y)).toHaveClass(/worked/);
  await expect(weekCell(page, Y).locator('.day-mark.pwr')).toBeVisible();
  for (const ds of [REST, TODAY]) {
    await expect(weekCell(page, ds)).not.toHaveClass(/worked/);
    await expect(weekCell(page, ds).locator('.day-mark')).toHaveCount(0);
  }
  await expect(page.locator('.week-strip .cal-code')).toHaveCount(0);
  await page.click('.nav-item[data-tab="tracker"]');
  await expect(page.locator('.calendar-grid .cal-code')).toHaveCount(0);   // no P1, F1, projected codes
  await expect(page.locator('.calendar-legend')).not.toContainText(/rest/i);
  if (await monthCell(page, Y).count()) await expect(monthCell(page, Y)).toHaveClass(/worked/);
  if (await monthCell(page, REST).count()) await expect(monthCell(page, REST).locator('.day-mark')).toHaveCount(0);
  // Recent workouts keeps its detail list.
  await expect(page.locator('.history-list')).toContainText('Heavy Push');
  // The stored rest mark is still there, untouched.
  const cd = await page.evaluate(() => JSON.parse(localStorage.getItem('forge_completedDays')));
  expect(cd.filter(c => c.type === 'rest')).toHaveLength(1);
});

test('a workout day shows its stats only', async ({ page }) => {
  await seeded(page);
  await weekCell(page, Y).click();
  const sheet = page.locator('#info-panel-content');
  await expect(sheet.locator('.day-stat-name')).toHaveText('Heavy Push');
  await expect(sheet.locator('.day-stat-meta')).toHaveText(/Normal · 58 min · 3 sets/i);
  await expect(sheet).toContainText('Barbell Flat Bench Press');
  await expect(sheet).toContainText('185 × 5, 185 × 5');
  await expect(sheet).toContainText('95 × 6');
  await expect(sheet).not.toContainText(/rest day/i);
  // A workout is read only: no delete, no adding one.
  await expect(sheet.locator('.sheet-del, .sheet-add, .ti-trash')).toHaveCount(0);
  await sheet.locator('.day-stat-recap').click();
  await expect(page.locator('#info-panel-content')).toContainText('Barbell Flat Bench Press');
});

test('a blank or rest-marked day opens the activities and a future day does nothing; looking changes nothing', async ({ page }) => {
  await seeded(page);
  const before = await page.evaluate(() => localStorage.getItem('forge_completedDays'));
  const look = async (cell, ds) => {
    await cell.click();
    if (ds === AHEAD) { await expect(page.locator('#info-panel.open')).toHaveCount(0); return; }
    await expect(page.locator('#info-panel.open .act-tile').first()).toBeVisible();
    await page.evaluate(() => FORGE.dismissPanel());
    await expect(page.locator('#info-panel.open')).toHaveCount(0);
  };
  for (const ds of [TODAY, REST, AHEAD]) await look(weekCell(page, ds), ds);
  await page.click('.nav-item[data-tab="tracker"]');
  for (const ds of [TODAY, REST, AHEAD]) {
    if (!(await monthCell(page, ds).count())) continue;
    await look(monthCell(page, ds), ds);
  }
  expect(await page.evaluate(() => localStorage.getItem('forge_completedDays'))).toBe(before);
});

test('no day codes on Home, the picker or history; no REST button', async ({ page }) => {
  await seeded(page);
  await expect(page.locator('.ro-name')).toHaveText('Heavy Pull');
  await expect(page.locator('.ro-code, .dp-code, .rest-link-btn')).toHaveCount(0);
  await expect(page.locator('.home-readout')).not.toContainText(/\bB1\b/);
  await expect(page.locator('.action-row button')).toHaveCount(1);   // Start workout only
  await page.evaluate(() => FORGE.openPickerSheet());
  await expect(page.locator('#info-panel-content .pick-row').first()).toBeVisible();
  await expect(page.locator('#info-panel-content .cal-code')).toHaveCount(0);
  await expect(page.locator('#info-panel-content')).not.toContainText(/\b[PBL][12]\b/);
  await page.evaluate(() => { FORGE.dismissPanel(); FORGE.openHistory('bb-flat-bench'); });
  await expect(page.locator('.hist-row-code').first()).toHaveText('Heavy Push');
  // The stored rest mark is still in the data.
  const cd = await page.evaluate(() => JSON.parse(localStorage.getItem('forge_completedDays')));
  expect(cd.filter(c => c.type === 'rest')).toHaveLength(1);
});

// Jonny: with the codes gone, the recap and the choose-your-workout screen
// must still tell the days apart at a glance.
test('the picker and the recap name each day distinctly', async ({ page }) => {
  await seeded(page);
  await page.evaluate(() => FORGE.openPickerSheet());
  const ph = await page.locator('#info-panel-content .pick-name').allInnerTexts();
  for (const n of ['Heavy Push', 'Heavy Pull', 'Heavy Legs', 'Volume Push', 'Volume Pull', 'Volume Legs']) expect(ph).toContain(n);
  // v0.64: every plan's workouts are listed, and three plans have a "Legs". The
  // plan's name under each one tells them apart.
  const rows = () => page.locator('#info-panel-content .pick-row').evaluateAll(els => els.map(e => e.querySelector('.pick-name').textContent + ' | ' + e.querySelector('.pick-sub').textContent.split(' · ')[0]));
  const phRows = await rows();
  expect(new Set(phRows).size).toBe(phRows.length);
  await page.evaluate(() => FORGE.dismissPanel());
  // The recap of a past day, from the calendar.
  await weekCell(page, Y).click();
  await page.locator('#info-panel-content .day-stat-recap').click();
  await expect(page.locator('#info-panel-content .rc-sub')).toContainText('Heavy Push');
  // Full Body 3: three distinct names in the picker.
  await page.evaluate(() => FORGE.dismissPanel());
  await page.click('.nav-item[data-tab="settings"]');
  await folder(page, 'plan');
  await page.locator('button', { hasText: 'Change program' }).click();
  await page.locator('.pick-row', { hasText: 'Full Body 3' }).first().click();
  await sayYes(page);
  await page.click('.nav-item[data-tab="home"]');
  await page.evaluate(() => FORGE.openPickerSheet());
  const fb = await page.locator('#info-panel-content .pick-name').allInnerTexts();
  for (const n of ['Squat Day', 'Deadlift Day', 'Leg Press Day']) expect(fb).toContain(n);
  const fbRows = await rows();
  expect(new Set(fbRows).size).toBe(fbRows.length);
});

test('the demo figure label shows just the move', async ({ page }) => {
  await seeded(page);
  await page.evaluate(() => FORGE.pickDay('push-a'));
  await page.locator('.start-btn').click();
  await page.locator('.start-confirm').click();
  await page.locator('.wo-item', { hasText: 'Barbell Flat Bench Press' }).click();
  await page.locator('.action-btn', { hasText: 'Tips' }).click();
  const label = page.locator('#info-figure text.chrome').first();
  await expect(label).toHaveText('BB-FLAT-BENCH');
});

test('no figure label carries a day code or day name', async ({ page }) => {
  await seeded(page);
  await page.evaluate(() => FORGE.pickDay('legs-a'));
  await page.locator('.start-btn').click();
  await page.locator('.start-confirm').click();
  await page.locator('.wo-item', { hasText: 'Barbell Back Squat' }).click();
  await page.locator('.action-btn', { hasText: 'Tips' }).click();
  const label = page.locator('#info-figure text.chrome').first();
  await expect(label).not.toHaveText(/·/);
  await expect(label).toHaveText('BB-BACK-SQUAT');
});

test('warm-up figure labels show just the move', async ({ page }) => {
  await seeded(page);
  const found = await page.evaluate(() => {
    for (const [id, w] of Object.entries(FORGE_DATA.workouts)) {
      const ms = (w.warmup && w.warmup.movements) || [];
      const i = ms.findIndex(m => m && m.fig && [].concat(m.fig).some(f => ForgeFigures.has(f)));
      if (i >= 0) return { id, i, figs: [].concat(ms[i].fig) };
    }
  });
  await page.evaluate(d => FORGE.pickDay(d), found.id);
  await page.locator('.start-btn').click();
  await page.locator('.start-confirm').click();
  await page.evaluate(i => FORGE.showWarmupInfo(i), found.i);
  const label = page.locator('#info-figure-0 text.chrome').first();
  await expect(label).toHaveText(found.figs[0].toUpperCase());
});
