// Puts a time on a hold or a carry the way a person does (v0.62.2): start the
// stopwatch, stop it, then fix the seconds. The box isn't there before that.
const { expect } = require('@playwright/test');

const TAP = 500;   // the app ignores a second tap on the stopwatch within 400 ms
async function timeIt(page, secs) {
  await page.waitForTimeout(TAP);
  await page.locator('#stopwatch-widget').click();
  await expect(page.locator('#stopwatch-widget')).toHaveClass(/\brunning\b/);
  await page.waitForTimeout(TAP);
  await page.locator('#stopwatch-widget').click();
  await expect(page.locator('#stopwatch-widget')).not.toHaveClass(/\brunning\b/);
  if (secs !== undefined) await page.locator('#seconds-input').fill(String(secs));
}

module.exports = { timeIt, TAP };
