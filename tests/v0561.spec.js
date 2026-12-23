// v0.56.1: light mode is a soft grey with darker, 1.5px lines (Jonny's phone
// check: too bright, thin lines hard to read at low brightness). Dark is unchanged.
const { test, expect } = require('./no-splash');
const { sayYes } = require('./ask');

const PPL = { bodyWeight: 190, workoutSize: 'normal', weightUnit: 'lbs', sizeShift: 33, program: { id: 'ph-ppl' } };
async function seeded(page, theme) {
  await page.goto('/seed.html');
  await page.evaluate(s => {
    localStorage.clear();
    sessionStorage.clear();
    localStorage.setItem('forge_settings', JSON.stringify(s));
    localStorage.setItem('forge_seenRelease', JSON.stringify('v9.99'));
  }, Object.assign({}, PPL, theme ? { theme } : {}));
  await page.goto('/index.html');
  await expect(page.locator('#splash')).toHaveCount(0, { timeout: 10000 });
}

// Every visible piece of text on the screen, against what it actually sits on
// (semi-transparent tints blended in). Returns those under 4.5:1.
const lowContrast = page => page.evaluate(() => {
  const rgb = s => { const m = s.match(/[\d.]+/g).map(Number); return { r: m[0], g: m[1], b: m[2], a: m.length > 3 ? m[3] : 1 }; };
  const over = (top, under) => ({ r: top.r * top.a + under.r * (1 - top.a), g: top.g * top.a + under.g * (1 - top.a), b: top.b * top.a + under.b * (1 - top.a), a: 1 });
  const lum = c => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const bgOf = el => {
    const layers = [];
    for (let e = el; e; e = e.parentElement) {
      const c = rgb(getComputedStyle(e).backgroundColor);
      if (c.a > 0) { layers.push(c); if (c.a >= 1) break; }
    }
    let base = { r: 255, g: 255, b: 255, a: 1 };
    for (let i = layers.length - 1; i >= 0; i--) base = over(layers[i], base);
    return base;
  };
  const bad = [];
  document.querySelectorAll('#app *').forEach(el => {
    const own = [...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim());
    if (!own) return;
    const r = el.getBoundingClientRect(), cs = getComputedStyle(el);
    if (!r.width || !r.height || cs.visibility === 'hidden' || +cs.opacity === 0) return;
    if (el.closest('.mt-row.done')) return;   // finished rows are greyed out on purpose (inactive)
    const fg = over(rgb(cs.color), bgOf(el));
    const v = ratio(fg, bgOf(el));
    if (v < 4.5) bad.push(`${el.className || el.tagName} "${el.textContent.trim().slice(0, 20)}" ${v.toFixed(2)}`);
  });
  return bad;
});

test('light is a soft grey: page off white, cards a step lighter, box outlines darker and 2px', async ({ page }) => {
  await seeded(page, 'light');
  const got = await page.evaluate(() => {
    return [getComputedStyle(document.body).backgroundColor, getComputedStyle(document.documentElement).getPropertyValue('--bg-card').trim()];
  });
  expect(got).toEqual(['rgb(214, 218, 223)', '#E4E7EA']);
  await page.click('.nav-item[data-tab="settings"]');
  const card = page.locator('.warmup-card').first();
  await expect(card).toHaveCSS('border-top-width', '2px');
  await expect(card).toHaveCSS('background-color', 'rgb(222, 225, 229)');   // a step lighter than the page
});

test('dark is unchanged: same page colour, 1px lines', async ({ page }) => {
  await seeded(page);
  expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe('rgb(14, 15, 17)');
  await page.click('.nav-item[data-tab="settings"]');
  await expect(page.locator('.warmup-card').first()).toHaveCSS('border-top-width', '1px');
});

test('light: every piece of text on Home, Settings and an exercise reads at 4.5:1 or better', async ({ page }) => {
  await seeded(page, 'light');
  expect(await lowContrast(page)).toEqual([]);
  await page.click('.nav-item[data-tab="settings"]');
  expect(await lowContrast(page)).toEqual([]);
  await page.click('.nav-item[data-tab="home"]');
  await page.locator('.start-btn').click();
  await page.locator('.start-confirm').click();
  await page.locator('.wo-item', { hasText: 'Barbell Flat Bench Press' }).click();
  await page.waitForTimeout(400);
  expect(await lowContrast(page)).toEqual([]);
});

test('Settings reads v0.56.1 and What\'s new has the softer light mode note, with no em dashes', async ({ page }) => {
  await seeded(page);
  await page.click('.nav-item[data-tab="settings"]');
  await expect(page.locator('#app-version')).toHaveText(/^FORGE v0\.(5[6-9]|[6-9]\d)/);
  const src = require('fs').readFileSync(require('path').join(__dirname, '..', 'js', 'app.js'), 'utf8');
  const notes = src.slice(src.indexOf("{ id: 'v0.56.1'"), src.indexOf("{ id: 'v0.56'"));
  expect(notes).toContain('Softer light mode');
  expect(notes).not.toContain('\u2014');
});

test('Settings has Cancel under Save: it leaves without saving a typed body weight or age', async ({ page }) => {
  await seeded(page);
  await page.click('.nav-item[data-tab="settings"]');
  await expect(page.locator('#settings-cancel')).toHaveText(/Cancel/);
  await page.fill('#settings-bw', '210');
  await page.fill('#settings-age', '44');
  await page.locator('#settings-cancel').click();
  await expect(page.locator('.home-readout')).toBeVisible();
  await expect(page.locator('.nav-item[data-tab="home"]')).toHaveClass(/active/);
  const s = await page.evaluate(() => JSON.parse(localStorage.getItem('forge_settings')));
  expect(s.bodyWeight).toBe(190);
  expect(s.age).toBeUndefined();
  await page.click('.nav-item[data-tab="settings"]');
  await expect(page.locator('#settings-bw')).toHaveValue('190');
  // nothing typed: it just leaves
  await page.locator('#settings-cancel').click();
  await expect(page.locator('.home-readout')).toBeVisible();
});

test('Save settings still saves, and Cancel sits right under it', async ({ page }) => {
  await seeded(page);
  await page.click('.nav-item[data-tab="settings"]');
  const below = await page.evaluate(() => {
    const save = document.querySelector('.start-btn[onclick="FORGE.saveSettings()"]');
    return save.nextElementSibling && save.nextElementSibling.id;
  });
  expect(below).toBe('settings-cancel');
  await page.fill('#settings-bw', '200');
  await page.locator('.start-btn', { hasText: 'Save settings' }).click();
  await sayYes(page);
  await expect(page.locator('.home-readout')).toBeVisible();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('forge_settings')).bodyWeight)).toBe(200);
});
