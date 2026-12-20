// TEMPORARY: screenshots of the v0.54 sheet at 360 x 800, printed to the CI log
// for a visual check. Removed in the next commit.
const { test, expect } = require('@playwright/test');
const PPL = { bodyWeight: 180, workoutSize: 'normal', weightUnit: 'lbs', sizeShift: 33, program: { id: 'ph-ppl' } };
test('shots', async ({ page }) => {
  await page.goto('/seed.html');
  await page.evaluate(s => { localStorage.clear(); localStorage.setItem('forge_settings', JSON.stringify(s)); localStorage.setItem('forge_seenRelease', JSON.stringify('v0.53')); }, PPL);
  await page.goto('/index.html?sandbox');
  await expect(page.locator('#splash')).toHaveCount(0, { timeout: 10000 });
  const out = async n => { const b = await page.screenshot({ type: 'jpeg', quality: 55 }); console.log('SHOT ' + n + ' ' + b.toString('base64')); };
  await out('whatsnew');
  await page.locator('#release-ack').click();
  await page.click('.nav-item[data-tab="settings"]');
  await page.locator('#app-version').scrollIntoViewIfNeeded();
  await out('settings');
  await page.locator('#legal-link').click();
  await page.waitForTimeout(500);
  await out('sheet-top');
  await page.locator('#legal-sheet .sheet-section-label').nth(1).scrollIntoViewIfNeeded();
  await page.waitForTimeout(200);
  await out('sheet-mid');
  await page.locator('#legal-draft').scrollIntoViewIfNeeded();
  await page.waitForTimeout(200);
  await out('sheet-bottom');
});
