// Backups (v0.51): Back up / Restore under Advanced in Settings, a version
// line, and body weight plus units carried through a backup and restore.
const { test, expect } = require('./no-splash');
const { sayYes } = require('./ask');
const fs = require('fs');
const path = require('path');

const at = new Date(Date.now() - 86400000).toISOString();
const LOGS = { 'push-a': [{ dayId: 'push-a', slotId: 'push-a', size: 'normal', date: at, completedAt: at, durationMin: 50, exercises: [
  { id: 'bb-flat-bench', name: 'Barbell Flat Bench Press', completed: true, sets: [{ weight: 185, entered: 185, reps: 5, repsDisplay: '5', display: '185 × 5', timestamp: 1 }] }] }] };
const SETTINGS = { bodyWeight: 172, workoutSize: 'normal', weightUnit: 'kg', distUnit: 'km', program: { id: 'ph-ppl' } };

async function seeded(page, { logs, settings }) {
  await page.goto('/seed.html');
  await page.evaluate(([l, s]) => {
    localStorage.clear();
    if (l) localStorage.setItem('forge_logs', JSON.stringify(l));
    localStorage.setItem('forge_settings', JSON.stringify(s));
    localStorage.setItem('forge_seenRelease', JSON.stringify('v9.99'));
  }, [logs || null, settings]);
  await page.goto('/index.html');
  await expect(page.locator('#splash')).toHaveCount(0, { timeout: 10000 });
}
const settingsNow = page => page.evaluate(() => JSON.parse(localStorage.getItem('forge_settings')));

test('Back up and Restore sit under Advanced, closed; a version line shows', async ({ page }) => {
  await seeded(page, { settings: SETTINGS });
  await page.click('.nav-item[data-tab="settings"]');
  const adv = page.locator('#settings-advanced');
  await expect(adv).toBeVisible();
  await expect(adv).not.toHaveAttribute('open', '');
  await expect(page.locator('.action-btn', { hasText: 'Back up data' })).toBeHidden();
  await expect(page.locator('.action-btn', { hasText: 'Restore from backup' })).toBeHidden();
  // Advanced is the last section; Clear stays under Data, above it.
  const order = await page.evaluate(() => {
    const a = document.getElementById('settings-advanced');
    const c = [...document.querySelectorAll('.action-btn')].find(b => /Clear all data/.test(b.textContent));
    return !!(c.compareDocumentPosition(a) & Node.DOCUMENT_POSITION_FOLLOWING);
  });
  expect(order).toBe(true);
  await page.locator('#settings-advanced > summary').click();
  await expect(page.locator('.action-btn', { hasText: 'Back up data' })).toBeVisible();
  await expect(page.locator('.action-btn', { hasText: 'Restore from backup' })).toBeVisible();
  await expect(page.locator('.backup-includes')).toContainText('body weight and units');
  expect((await page.locator('#app-version').textContent()).trim()).toMatch(/^FORGE v\d+\.\d+(\.\d+)?$/);
  // The version is the newest What's new entry and the service worker was bumped with it.
  const v = (await page.locator('#app-version').textContent()).trim().replace('FORGE ', '');
  const sw = fs.readFileSync(path.join(__dirname, '..', 'sw.js'), 'utf8');
  const app = fs.readFileSync(path.join(__dirname, '..', 'js', 'app.js'), 'utf8');
  expect(app).toContain(`{ id: '${v}', items:`);
  expect(sw).toMatch(/CACHE_VERSION = 'v\d+'/);
});

test('a backup carries body weight and units, and restore brings them back', async ({ page }, info) => {
  await seeded(page, { logs: LOGS, settings: SETTINGS });
  await page.click('.nav-item[data-tab="settings"]');
  await page.locator('#settings-advanced > summary').click();
  const dl = page.waitForEvent('download');
  await page.locator('.action-btn', { hasText: 'Back up data' }).click();
  const file = info.outputPath('backup.json');
  await (await dl).saveAs(file);
  const saved = JSON.parse(fs.readFileSync(file, 'utf8'));
  expect(saved.settings.bodyWeight).toBe(172);
  expect(saved.settings.weightUnit).toBe('kg');
  expect(saved.settings.distUnit).toBe('km');
  expect(saved.logs['push-a'][0].exercises[0].sets[0].display).toBe('185 × 5');

  // A different phone: other weight, lb and miles, no history.
  await seeded(page, { settings: { bodyWeight: 200, workoutSize: 'normal', weightUnit: 'lbs', distUnit: 'mi', program: { id: 'ph-ppl' } } });
  await page.click('.nav-item[data-tab="settings"]');
  await page.locator('#settings-advanced > summary').click();
  await page.setInputFiles('#import-file', file);
  await sayYes(page);
  await expect(page.locator('.nav-item[data-tab="home"]')).toHaveClass(/active/);
  const s = await settingsNow(page);
  expect(s.bodyWeight).toBe(172);
  expect(s.weightUnit).toBe('kg');
  expect(s.distUnit).toBe('km');
  const logs = await page.evaluate(() => JSON.parse(localStorage.getItem('forge_logs')));
  expect(logs['push-a'][0].exercises[0].sets[0].display).toBe('185 × 5');
  // And the app uses them at once: Settings shows kg and km picked.
  await page.click('.nav-item[data-tab="settings"]');
  await expect(page.locator('#main-content')).toContainText(/Body weight \(kg\)/i);
});

test('an older backup with no body weight or units restores cleanly and keeps this phone\'s', async ({ page }, info) => {
  const old = { logs: LOGS, prs: {}, settings: { workoutSize: 'light' }, completedDays: [] };
  const file = info.outputPath('old.json');
  fs.writeFileSync(file, JSON.stringify(old));
  await seeded(page, { settings: { bodyWeight: 205, workoutSize: 'normal', weightUnit: 'kg', distUnit: 'km', program: { id: 'ph-ppl' } } });
  const errs = [];
  page.on('pageerror', e => errs.push(e.message));
  const alerts = [];
  page.on('dialog', d => { alerts.push(d.message()); d.accept(); });
  await page.click('.nav-item[data-tab="settings"]');
  await page.locator('#settings-advanced > summary').click();
  await page.setInputFiles('#import-file', file);
  await sayYes(page);
  await expect(page.locator('.nav-item[data-tab="home"]')).toHaveClass(/active/);
  expect(alerts.some(a => /imported successfully/i.test(a))).toBe(true);
  expect(errs).toEqual([]);
  const s = await settingsNow(page);
  expect(s.bodyWeight).toBe(205);
  expect(s.weightUnit).toBe('kg');
  expect(s.distUnit).toBe('km');
  expect(s.workoutSize).toBe('light');
  const logs = await page.evaluate(() => JSON.parse(localStorage.getItem('forge_logs')));
  expect(logs['push-a'][0].exercises[0].sets[0].display).toBe('185 × 5');
});
