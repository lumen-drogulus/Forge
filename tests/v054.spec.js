// v0.54: a Disclaimer and privacy sheet, opened from one link in Settings.
// Runs at the uncle's Moto G size (360 x 800, the config's default).
const { test, expect } = require('@playwright/test');

const PPL = { bodyWeight: 180, workoutSize: 'normal', weightUnit: 'lbs', sizeShift: 33, program: { id: 'ph-ppl' } };

async function seeded(page, { seen = 'v9.99', url = '/index.html' } = {}) {
  await page.goto('/seed.html');
  await page.evaluate(([s, v]) => {
    localStorage.clear();
    sessionStorage.clear();
    localStorage.setItem('forge_settings', JSON.stringify(s));
    localStorage.setItem('forge_seenRelease', JSON.stringify(v));
  }, [PPL, seen]);
  await page.goto(url);
  await expect(page.locator('#splash')).toHaveCount(0, { timeout: 10000 });
}

test('Settings has one Disclaimer and privacy link, between Advanced and the version line', async ({ page }) => {
  await seeded(page);
  await page.click('.nav-item[data-tab="settings"]');
  const link = page.locator('#legal-link');
  await expect(link).toHaveCount(1);
  await expect(link).toHaveText(/Disclaimer and privacy/);
  const order = await page.evaluate(() => {
    const adv = document.getElementById('settings-advanced');
    const link = document.getElementById('legal-link');
    const ver = document.getElementById('app-version');
    const after = (a, b) => !!(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
    return after(adv, link) && after(link, ver) && !adv.contains(link);
  });
  expect(order).toBe(true);
  await expect(page.locator('#app-version')).toHaveText(/^FORGE v0\.(5[4-9]|[6-9]\d)/);   // v0.54 or later
});

test('the sheet opens with both halves and the draft note, fits the phone, and closes', async ({ page }) => {
  await seeded(page);
  await page.click('.nav-item[data-tab="settings"]');
  await page.locator('#legal-link').click();
  const sheet = page.locator('#legal-sheet');
  await expect(sheet).toBeVisible();
  await expect(sheet).toContainText('Not medical advice');
  await expect(sheet).toContainText('See your doctor first');
  await expect(sheet).toContainText('Stop if something feels wrong');
  await expect(sheet).toContainText('at your own risk');
  await expect(sheet).toContainText('Your data stays on your device');
  // v0.55 (Jonny, Dec 20): no promise of no tracking; the page states only what the app does today.
  await expect(sheet).not.toContainText('No tracking');
  await expect(sheet).not.toContainText(/no analytics/i);
  await expect(sheet).toContainText('Demo videos');
  await expect(page.locator('#legal-draft')).toContainText('working draft');
  // No em dashes anywhere in it.
  expect(await sheet.innerText()).not.toMatch(/\u2014/);
  // Nothing wider than the screen.
  const wide = await page.evaluate(() => {
    const vw = document.documentElement.clientWidth;
    return [...document.querySelectorAll('#legal-sheet *')].filter(e => e.getBoundingClientRect().right > vw + 1).length;
  });
  expect(wide).toBe(0);
  // The last line can be scrolled into view inside the panel.
  await page.locator('#legal-draft').scrollIntoViewIfNeeded();
  await expect(page.locator('#legal-draft')).toBeInViewport();
  // Phone back closes it and leaves you on Settings.
  await page.goBack();
  await expect(page.locator('#info-panel')).not.toHaveClass(/open/);
  await expect(page.locator('#app-version')).toBeVisible();
});

test('the privacy claims hold: nothing is fetched from another site, through opening the sheet', async ({ page }) => {
  const outside = [];
  page.on('request', r => {
    const u = new URL(r.url());
    if (!['localhost', '127.0.0.1'].includes(u.hostname) && !u.protocol.startsWith('data') && !u.protocol.startsWith('blob')) outside.push(r.url());
  });
  await seeded(page);
  await page.click('.nav-item[data-tab="settings"]');
  await page.locator('#legal-link').click();
  await expect(page.locator('#legal-sheet')).toBeVisible();
  await page.goBack();
  await page.click('.nav-item[data-tab="home"]');
  expect(outside).toEqual([]);
});

test('What\'s new from v0.53 shows the five newest releases, and the page opens in the sandbox', async ({ page }) => {
  await seeded(page, { seen: 'v0.53', url: '/index.html?sandbox' });
  const card = page.locator('.release-card');
  await expect(card).toBeVisible();
  // A phone that last saw v0.53 gets the five newest releases (RELEASE_SHOW_MAX).
  // Since v0.57 that window no longer reaches v0.54's note, the same way
  // v0.56.1 moved v0.53's out; v0.54's phone check is long done.
  await expect(card.locator('.release-ver')).toHaveCount(5);
  await expect(card.locator('.release-ver', { hasText: /^v0\.54$/ })).toHaveCount(0);
  await page.locator('#release-ack').click();
  await page.click('.nav-item[data-tab="settings"]');
  await page.locator('#legal-link').click();
  await expect(page.locator('#legal-sheet')).toBeVisible();
});
