// v0.57: Save settings asks first. Cancel on that pop-up closes it and saves nothing.
const { test, expect } = require('./no-splash');
const folder = require('./folder.js');
const { sayYes, sayNo, sayOK } = require('./ask');

const PPL = { bodyWeight: 190, workoutSize: 'normal', weightUnit: 'lbs', sizeShift: 33, program: { id: 'ph-ppl' } };
async function seeded(page) {
  await page.goto('/seed.html');
  await page.evaluate(s => {
    localStorage.clear();
    sessionStorage.clear();
    localStorage.setItem('forge_settings', JSON.stringify(s));
    localStorage.setItem('forge_seenRelease', JSON.stringify('v9.99'));
  }, PPL);
  await page.goto('/index.html');
  await expect(page.locator('#splash')).toHaveCount(0, { timeout: 10000 });
}

test('Save settings pop-up: Cancel saves nothing and stays on Settings; Save saves', async ({ page }) => {
  await seeded(page);
  await page.click('.nav-item[data-tab="settings"]');
  await folder(page, 'you');
  await page.fill('#settings-bw', '210');
  await page.fill('#settings-age', '44');
  await page.locator('.start-btn', { hasText: /^Save$/ }).click();
  expect(await sayNo(page)).toBe('Save your settings?');
  // still on Settings, nothing saved, and (v0.57.1) the boxes are back to what's saved
  await expect(page.locator('.nav-item[data-tab="settings"]')).toHaveClass(/active/);
  await folder(page, 'you');
  await expect(page.locator('#settings-bw')).toHaveValue('190');
  await expect(page.locator('#settings-age')).toHaveValue('');
  let s = await page.evaluate(() => JSON.parse(localStorage.getItem('forge_settings')));
  expect(s.bodyWeight).toBe(190);
  expect(s.age).toBeUndefined();
  // Save saves, with one pop-up only, and stays on Settings
  await page.fill('#settings-bw', '210');
  await page.fill('#settings-age', '44');
  await page.locator('.start-btn', { hasText: /^Save$/ }).click();
  expect(await sayYes(page)).toBe('Save your settings?');
  await expect(page.locator('#ask-overlay')).toHaveCount(0);
  await expect(page.locator('#settings-save-row')).toBeHidden();
  await expect.poll(async () => (await page.evaluate(() => JSON.parse(localStorage.getItem('forge_settings')))).bodyWeight).toBe(210);
  s = await page.evaluate(() => JSON.parse(localStorage.getItem('forge_settings')));
  expect(s.age).toBe(44);
});

test('A bad body weight is refused before the Save pop-up asks', async ({ page }) => {
  await seeded(page);
  await page.click('.nav-item[data-tab="settings"]');
  await folder(page, 'you');
  await page.fill('#settings-bw', '5');
  await page.locator('.start-btn', { hasText: /^Save$/ }).click();
  expect(await sayOK(page)).toMatch(/^Check your body weight/);
  await expect(page.locator('#ask-overlay')).toHaveCount(0);
});

test('v0.57.1: Cancel on the Save pop-up puts a kg body weight and a saved age back as they were', async ({ page }) => {
  await page.goto('/seed.html');
  await page.evaluate(() => {
    localStorage.clear();
    sessionStorage.clear();
    localStorage.setItem('forge_settings', JSON.stringify({ bodyWeight: 176.37, age: 52, workoutSize: 'normal', weightUnit: 'kg', sizeShift: 33, program: { id: 'ph-ppl' } }));
    localStorage.setItem('forge_seenRelease', JSON.stringify('v9.99'));
  });
  await page.goto('/index.html');
  await expect(page.locator('#splash')).toHaveCount(0, { timeout: 10000 });
  await page.click('.nav-item[data-tab="settings"]');
  await folder(page, 'you');
  const shown = await page.locator('#settings-bw').inputValue();
  await page.fill('#settings-bw', '95');
  await page.fill('#settings-age', '60');
  await page.locator('.start-btn', { hasText: /^Save$/ }).click();
  await sayNo(page);
  await expect(page.locator('#settings-bw')).toHaveValue(shown);
  await expect(page.locator('#settings-age')).toHaveValue('52');
  const s = await page.evaluate(() => JSON.parse(localStorage.getItem('forge_settings')));
  expect(s.bodyWeight).toBe(176.37);
  expect(s.age).toBe(52);
});
