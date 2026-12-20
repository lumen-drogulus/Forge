// v0.57: Save settings asks first. Cancel on that pop-up closes it and saves nothing.
const { test, expect } = require('@playwright/test');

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

test('Save settings pop-up: Cancel saves nothing and stays on Settings; OK saves', async ({ page }) => {
  await seeded(page);
  await page.click('.nav-item[data-tab="settings"]');
  await page.fill('#settings-bw', '210');
  await page.fill('#settings-age', '44');
  const asked = [];
  page.once('dialog', d => { asked.push(d.type() + ':' + d.message()); d.dismiss(); });
  await page.locator('.start-btn', { hasText: 'Save settings' }).click();
  await expect.poll(() => asked.length).toBe(1);
  expect(asked[0]).toBe('confirm:Save your settings?');
  // still on Settings, nothing saved, and (v0.57.1) the boxes are back to what's saved
  await expect(page.locator('.nav-item[data-tab="settings"]')).toHaveClass(/active/);
  await expect(page.locator('#settings-bw')).toHaveValue('190');
  await expect(page.locator('#settings-age')).toHaveValue('');
  let s = await page.evaluate(() => JSON.parse(localStorage.getItem('forge_settings')));
  expect(s.bodyWeight).toBe(190);
  expect(s.age).toBeUndefined();
  // OK saves, with one pop-up only, and goes Home
  await page.fill('#settings-bw', '210');
  await page.fill('#settings-age', '44');
  const seen = [];
  page.on('dialog', d => { seen.push(d.message()); d.accept(); });
  await page.locator('.start-btn', { hasText: 'Save settings' }).click();
  await expect(page.locator('.home-readout')).toBeVisible();
  await expect.poll(async () => (await page.evaluate(() => JSON.parse(localStorage.getItem('forge_settings')))).bodyWeight).toBe(210);
  s = await page.evaluate(() => JSON.parse(localStorage.getItem('forge_settings')));
  expect(s.age).toBe(44);
  expect(seen).toEqual(['Save your settings?']);
});

test('A bad body weight is refused before the Save pop-up asks', async ({ page }) => {
  await seeded(page);
  await page.click('.nav-item[data-tab="settings"]');
  await page.fill('#settings-bw', '5');
  const seen = [];
  page.on('dialog', d => { seen.push(d.type()); d.accept(); });
  await page.locator('.start-btn', { hasText: 'Save settings' }).click();
  await expect.poll(() => seen.length).toBe(1);
  expect(seen).toEqual(['alert']);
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
  const shown = await page.locator('#settings-bw').inputValue();
  await page.fill('#settings-bw', '95');
  await page.fill('#settings-age', '60');
  page.once('dialog', d => d.dismiss());
  await page.locator('.start-btn', { hasText: 'Save settings' }).click();
  await expect(page.locator('#settings-bw')).toHaveValue(shown);
  await expect(page.locator('#settings-age')).toHaveValue('52');
  const s = await page.evaluate(() => JSON.parse(localStorage.getItem('forge_settings')));
  expect(s.bodyWeight).toBe(176.37);
  expect(s.age).toBe(52);
});
