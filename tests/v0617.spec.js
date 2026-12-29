// v0.61.7: bigger small print, Start workout pinned above the tabs on Home, the
// sizes above the list, and a slim bar that shows there is more below.
// Tests marked (layout) need a browser with layout.
const fs = require('fs');
const path = require('path');
const { test, expect } = require('./no-splash');
const { sayYes } = require('./ask');

const PPL = { bodyWeight: 190, bwSet: true, workoutSize: 'extended', weightUnit: 'lbs', sizeShift: 33, program: { id: 'ph-ppl' } };

async function seeded(page, settings) {
  await page.goto('/seed.html');
  await page.evaluate(s => {
    localStorage.clear();
    sessionStorage.clear();
    localStorage.setItem('forge_settings', JSON.stringify(s));
    localStorage.setItem('forge_seenRelease', JSON.stringify('v9.99'));
  }, Object.assign({}, PPL, settings));
  await page.goto('/index.html');
  await expect(page.locator('#splash')).toHaveCount(0, { timeout: 10000 });
}
const dock = page => page.locator('#home-dock');
const cue = page => page.locator('#scroll-cue');
const tab = (page, name) => page.locator(`.nav-item[data-tab="${name}"]`).click();

test('Start workout is in the pinned strip and the sizes sit above the list', async ({ page }) => {
  await seeded(page);
  await expect(dock(page).locator('.start-btn')).toBeVisible();
  await expect(page.locator('.start-btn')).toHaveCount(1);
  await expect(page.locator('#main-content .start-btn')).toHaveCount(0);
  const order = await page.evaluate(() => [...document.getElementById('main-content').children].map(n => n.className.split(' ')[0]));
  expect(order.indexOf('size-picker')).toBeGreaterThan(-1);
  expect(order.indexOf('size-picker')).toBe(order.indexOf('move-table') - 2);   // the line on swapping is between them (v0.70)
  await page.locator('#main-content .size-btn', { hasText: 'Light' }).click();
  await expect(page.locator('#main-content .size-btn.active')).toContainText('Light');
  await expect(page.locator('.start-btn')).toHaveCount(1);
});

test('the strip and the bar are on Home only, and Resume takes Start\'s place during a workout', async ({ page }) => {
  await seeded(page);
  for (const name of ['tracker', 'prs', 'settings']) {
    await tab(page, name);
    expect(await dock(page).evaluate(n => [n.hidden, n.innerHTML])).toEqual([true, '']);
    expect(await cue(page).evaluate(n => n.hidden)).toBe(true);
  }
  await tab(page, 'home');
  await page.locator('.start-btn').click();
  await page.locator('.start-confirm').click();
  await expect(page.locator('.wo-item').first()).toBeVisible();
  expect(await dock(page).evaluate(n => [n.hidden, n.innerHTML])).toEqual([true, '']);
  await tab(page, 'home');
  await expect(dock(page).locator('.resume-card')).toBeVisible();
  await expect(page.locator('.start-btn')).toHaveCount(0);
  await dock(page).locator('.resume-card').click();
  await expect(page.locator('.wo-item').first()).toBeVisible();
  expect(await dock(page).evaluate(n => n.hidden)).toBe(true);
  // End, Done: Start is back.
  await page.evaluate(() => FORGE.endWorkout());
  await sayYes(page);
  await expect(dock(page).locator('.start-btn')).toBeVisible();
});

test('the bar only shows the way: no taps, no screen reader, no animation', async () => {
  const css = fs.readFileSync(path.join(__dirname, '..', 'css', 'styles.css'), 'utf8');
  const rule = name => new RegExp('\\n\\' + name + ' \\{([^}]*)\\}').exec(css)[1];
  expect(rule('.scroll-cue')).toMatch(/pointer-events: none/);
  expect(rule('.scroll-cue') + rule('.scroll-cue-thumb')).not.toMatch(/animation|transition/);
  expect(fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8')).toMatch(/id="scroll-cue" aria-hidden="true" hidden/);
});

test('no text in the app\'s stylesheet is under 10 px, and only tags are under 11', async () => {
  const css = fs.readFileSync(path.join(__dirname, '..', 'css', 'styles.css'), 'utf8');
  // v0.65: most sizes are names from the size list. Both views' lists are checked.
  const ez = fs.readFileSync(path.join(__dirname, '..', 'css', 'ez.css'), 'utf8');
  const list = t => Object.fromEntries([...t.matchAll(/--([tdni]\d+(?:_5)?): ?([\d.]+)px/g)].map(m => [m[1], Number(m[2])]));
  const small = [...ez.matchAll(/(?:--[tdni]\d+(?:_5)?|font-size): ?([\d.]+)px/g)].map(m => Number(m[1]));
  expect(small.filter(n => n < 11)).toEqual([]);
  const named = list(css);
  const sizes = [...css.matchAll(/font-size: (?:([\d.]+)px|var\(--([tdni]\d+(?:_5)?)\))/g)].map(m => m[1] ? Number(m[1]) : named[m[2]]);
  expect(sizes.length).toBeGreaterThan(150);
  expect(sizes.filter(n => n < 10)).toEqual([]);
  expect(sizes.filter(n => n < 11).length).toBe(2);   // PRIMER and FINISHER, and the numbers on the drawn plates
});

for (const [width, height, theme] of [[360, 800, 'dark'], [390, 664, 'light'], [320, 568, 'dark']]) {
  test(`Extended at ${width} by ${height}, ${theme}: Start is on screen, the bar tracks the list and lets taps through (layout)`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await seeded(page, { theme });
    const at = () => page.evaluate(() => {
      const box = s => { const r = document.querySelector(s).getBoundingClientRect(); return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, h: r.height }; };
      const main = document.getElementById('main-content'), t = box('.scroll-cue-thumb');
      const under = document.elementFromPoint((t.left + t.right) / 2, (t.top + t.bottom) / 2);
      return { main: box('#main-content'), start: box('.start-btn'), nav: box('#bottom-nav'), cue: box('#scroll-cue'), thumb: t, text: box('.move-table'),
        under: under.id || under.className, sideways: main.scrollWidth > main.clientWidth, view: innerWidth };
    });
    await expect(cue(page)).toBeVisible();
    const top = await at();
    expect(top.start.top).toBeGreaterThanOrEqual(top.main.bottom);
    expect(top.start.bottom).toBeLessThanOrEqual(top.nav.top);
    expect(Math.abs(top.thumb.top - top.cue.top)).toBeLessThan(2);
    expect(top.thumb.h).toBeLessThan(top.cue.h);
    expect(top.cue.left).toBeGreaterThan(top.text.right);   // in the margin, not over the rest times
    expect(top.cue.right).toBeLessThanOrEqual(top.view);
    expect(top.under).toBe('main-content');
    expect(top.sideways).toBe(false);
    await page.evaluate(() => { document.getElementById('main-content').scrollTop = 99999; });
    await expect.poll(async () => { const b = await at(); return Math.abs(b.thumb.bottom - b.cue.bottom) < 2; }).toBe(true);
    const end = await at();
    expect(end.start.top).toBe(top.start.top);              // Start doesn't move with the list
    expect(end.text.bottom).toBeLessThanOrEqual(end.main.bottom);   // the last move clears the strip
  });
}

test('the bar goes away when everything fits, comes back when it doesn\'t (layout)', async ({ page }) => {
  await page.setViewportSize({ width: 412, height: 1400 });
  await seeded(page);
  await expect(cue(page)).toBeHidden();
  await page.setViewportSize({ width: 412, height: 700 });   // no redraw: the bar watches the size itself
  await expect(cue(page)).toBeVisible();
});

test('Start from the bottom of Home opens the workout at its top (layout)', async ({ page }) => {
  await seeded(page);
  await page.evaluate(() => { document.getElementById('main-content').scrollTop = 99999; });
  await page.locator('.start-btn').click();
  await page.locator('.start-confirm').click();
  await expect(page.locator('.wo-item').first()).toBeVisible();
  expect(await page.evaluate(() => document.getElementById('main-content').scrollTop)).toBe(0);
});

for (const [width, unit] of [[360, 'lbs'], [360, 'kg'], [320, 'lbs']]) {
  test(`Settings fits at ${width} px in ${unit}: no button leaves its card (layout)`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await seeded(page, { weightUnit: unit });
    await tab(page, 'settings');
    await page.evaluate(() => { document.querySelectorAll('#main-content details').forEach(d => { d.open = true; }); });
    const bad = await page.evaluate(() => {
      const main = document.getElementById('main-content');
      const out = main.scrollWidth > main.clientWidth ? ['scrolls sideways'] : [];
      const edge = main.getBoundingClientRect().right - 16;
      main.querySelectorAll('button, input').forEach(b => { const r = b.getBoundingClientRect(); if (r.width && r.right > edge + 0.5) out.push(b.textContent.trim()); });
      main.querySelectorAll('.settings-row button').forEach(b => { const r = b.getBoundingClientRect(), p = b.closest('.settings-row').getBoundingClientRect(); if (r.right > p.right + 0.5) out.push('leaves its row: ' + b.textContent.trim()); });
      return out;
    });
    expect(bad).toEqual([]);
  });
}
