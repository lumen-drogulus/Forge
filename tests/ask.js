// Answers FORGE's own question (v0.61.6): askFirst() in app.js, in place of the
// browser's confirm(). Gives back the question's words. A test that is asked and
// doesn't answer stays where it was, as a person would.
const { expect } = require('@playwright/test');

async function answer(page, yes) {
  const said = [await page.locator('#ask-overlay-title').textContent(), await page.locator('#ask-body').textContent()].filter(Boolean).join('\n');
  await page.locator(yes ? '#ask-yes' : '#ask-no').click();
  return said;
}
const sayYes = page => answer(page, true);
const sayNo = page => answer(page, false);

// v0.61.8: tell() in app.js, FORGE's message with one button, in place of alert().
async function sayOK(page) {
  await expect(page.locator('#ask-overlay')).toHaveAttribute('role', 'alertdialog');
  await expect(page.locator('#ask-no')).toHaveCount(0);
  return answer(page, true);
}

module.exports = { sayYes, sayNo, sayOK };
