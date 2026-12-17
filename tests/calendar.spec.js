// The calendar (v0.48): two markers only, a check for a day worked out and
// the whole cell crossed out for a rest day. A marked day shows its stats,
// read only; an empty day, today or earlier, can be marked as rest.
const { test, expect } = require('@playwright/test');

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
const monthCell = (page, ds) => page.locator(`.cal-day[onclick*="'${ds}'"]`);

test('markers: a check for a workout, a crossed-out cell for rest, no codes', async ({ page }) => {
  await seeded(page);
  await expect(weekCell(page, Y)).toHaveClass(/worked/);
  await expect(weekCell(page, Y).locator('.day-mark.pwr')).toBeVisible();
  await expect(weekCell(page, REST)).toHaveClass(/rested/);
  await expect(weekCell(page, REST).locator('.day-mark')).toHaveCount(0);
  await expect(weekCell(page, TODAY)).not.toHaveClass(/worked|rested/);
  await expect(page.locator('.week-strip .cal-code')).toHaveCount(0);
  await page.click('.nav-item[data-tab="tracker"]');
  await expect(page.locator('.calendar-grid .cal-code')).toHaveCount(0);   // no P1, F1, projected codes
  if (await monthCell(page, Y).count()) await expect(monthCell(page, Y)).toHaveClass(/worked/);
  if (await monthCell(page, REST).count()) await expect(monthCell(page, REST)).toHaveClass(/rested/);
  // Recent workouts keeps its detail list.
  await expect(page.locator('.history-list')).toContainText('Heavy Push');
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
  // Read only: no delete, no adding.
  await expect(sheet.locator('.sheet-del, .sheet-add, .ti-trash')).toHaveCount(0);
  // The full recap is still a tap away.
  await sheet.locator('.day-stat-recap').click();
  await expect(page.locator('#info-panel-content')).toContainText('Barbell Flat Bench Press');
});

test('a rest day shows as rest and can be taken back', async ({ page }) => {
  await seeded(page);
  await weekCell(page, REST).click();
  const sheet = page.locator('#info-panel-content');
  await expect(sheet.locator('.day-stat-name')).toHaveText('Rest day');
  await expect(sheet.locator('.sheet-add')).toHaveCount(0);
  await sheet.locator('.day-stat-undo').click();
  await expect(sheet).toContainText('Nothing logged this day.');
  await expect(weekCell(page, REST)).not.toHaveClass(/rested/);
  const cd = await page.evaluate(() => JSON.parse(localStorage.getItem('forge_completedDays')));
  expect(cd.filter(c => c.type === 'rest')).toHaveLength(0);
  // The workout is untouched.
  expect(cd.filter(c => c.dayId === 'push-a')).toHaveLength(1);
});

test('a blank day offers a rest day and nothing else; the future offers nothing', async ({ page }) => {
  await seeded(page);
  await weekCell(page, TODAY).click();
  const sheet = page.locator('#info-panel-content');
  await expect(sheet).toContainText('Nothing logged this day.');
  await expect(sheet.locator('.sheet-add')).toHaveCount(1);
  await expect(sheet.locator('.sheet-add')).toHaveText(/Mark as a rest day/);
  await sheet.locator('.sheet-add').click();
  await expect(sheet.locator('.day-stat-name')).toHaveText('Rest day');
  await expect(weekCell(page, TODAY)).toHaveClass(/rested/);
  const cd = await page.evaluate(() => JSON.parse(localStorage.getItem('forge_completedDays')));
  expect(cd.find(c => c.date === TODAY)).toMatchObject({ type: 'rest', dayId: 'rest', manual: true });
  // Future days are not buttons and open nothing.
  await page.locator('#info-backdrop').click({ force: true });
  await page.click('.nav-item[data-tab="tracker"]');
  if (await monthCell(page, AHEAD).count()) {
    await monthCell(page, AHEAD).click();
    await expect(page.locator('#info-panel.active, #info-panel.open, #info-panel.show')).toHaveCount(0);
  }
});
