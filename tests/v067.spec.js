// v0.67: Settings in folders (Jonny's approved mockup, Dec 28). Your data is
// always open at the top, one folder opens at a time, Start over is alone at the
// bottom, and erasing offers a backup first.
const fs = require('fs');
const path = require('path');
const { test, expect } = require('./no-splash');
const folder = require('./folder.js');
const { sayYes, sayNo } = require('./ask');

const PPL = { bodyWeight: 190, workoutSize: 'normal', weightUnit: 'lbs', sizeShift: 33, restPreset: 'short', program: { id: 'ph-ppl' } };
const YESTERDAY = new Date(Date.now() - 864e5).toISOString();   // longer ago and Welcome back covers the page
const LOGS = { 'push-a': [{ dayId: 'push-a', slotId: 'push-a', size: 'normal', date: YESTERDAY, completedAt: YESTERDAY, durationMin: 60,
  exercises: [{ id: 'bb-flat-bench', name: 'Barbell Flat Bench Press', sets: [{ weight: 185, entered: 185, reps: 5, repsDisplay: '5', display: '185 × 5', timestamp: 1 }], completed: true }] }] };

async function open(page, { settings = {}, raw = {}, url = '/index.html' } = {}) {
  await page.goto('/seed.html');
  await page.evaluate(([s, l, r]) => {
    localStorage.clear(); sessionStorage.clear();
    localStorage.setItem('forge_settings', JSON.stringify(s));
    localStorage.setItem('forge_logs', JSON.stringify(l));
    localStorage.setItem('forge_seenRelease', JSON.stringify('v9.99'));
    for (const k of Object.keys(r)) localStorage.setItem('forge_' + k, JSON.stringify(r[k]));
  }, [Object.assign({}, PPL, settings), LOGS, raw]);
  await page.goto(url);
  await expect(page.locator('#splash')).toHaveCount(0, { timeout: 10000 });
  await page.locator('.nav-item[data-tab="settings"]').click();
}
const read = (page, k) => page.evaluate(k => JSON.parse(localStorage.getItem('forge_' + k)), k);
const openOnes = page => page.locator('.set-folder[open]').evaluateAll(els => els.map(e => e.id));

test('Your data first, then six folders, then Start over; all shut, and nothing about the next workout', async ({ page }) => {
  await open(page);
  const cards = await page.locator('.settings-list > .warmup-card').evaluateAll(els => els.map(e => e.querySelector('.set-name').textContent));
  expect(cards).toEqual(['Your data', 'You', 'Units and plates', 'Plan', 'Look', 'Rest and sound', 'Help and privacy', 'Start over']);
  expect(await openOnes(page)).toEqual([]);
  await expect(page.locator('#set-data')).toContainText('Never backed up');
  await expect(page.locator('#set-data #backup-btn')).toBeVisible();
  await expect(page.locator('#main-content')).not.toContainText(/next up/i);
  await expect(page.locator('#main-content')).not.toContainText(/as a new user/i);
});

test('one folder at a time; it stays open on the page and is shut on the next visit', async ({ page }) => {
  await open(page);
  await page.locator('#set-you > summary').click();
  expect(await openOnes(page)).toEqual(['set-you']);
  await page.locator('#set-look > summary').click();
  expect(await openOnes(page)).toEqual(['set-look']);
  await expect(page.locator('#set-look > summary')).toBeInViewport();
  await page.locator('#theme-pick button', { hasText: 'Light' }).click();
  expect(await openOnes(page)).toEqual(['set-look']);
  await page.locator('#set-look > summary').click();
  expect(await openOnes(page)).toEqual([]);
  await page.locator('#set-rest > summary').focus();
  await page.keyboard.press('Enter');
  expect(await openOnes(page)).toEqual(['set-rest']);
  await page.locator('.nav-item[data-tab="home"]').click();
  await page.locator('.nav-item[data-tab="settings"]').click();
  expect(await openOnes(page)).toEqual([]);
});

test('the line under each name keeps up with what is set', async ({ page }) => {
  await open(page);
  const line = k => page.locator('#set-line-' + k);
  await expect(line('you')).toHaveText('190 lb, no age set');
  await expect(line('units')).toHaveText('lb and miles, smallest plate 5 lb');
  await expect(line('look')).toHaveText('Classic View, dark, male figures');
  await folder(page, 'units');
  await page.locator('#units-plate button', { hasText: '2.5 lb' }).click();
  await expect(line('units')).toHaveText('lb and miles, smallest plate 2.5 lb');
  await page.locator('#units-weight button', { hasText: /^kg$/ }).click();
  await expect(line('units')).toHaveText('kg and miles, smallest plate 2.5 kg');
  await expect(line('you')).toHaveText('86.2 kg, no age set');
  await folder(page, 'rest');
  const before = await line('rest').textContent();
  await page.locator('#settings-vib').click();
  expect(before).toContain('vibrate');
  await expect(line('rest')).not.toContainText('vibrate');
});

test('Save shows only once something is typed, which a shut folder, a look change and a backup all keep', async ({ page }) => {
  await open(page);
  await folder(page, 'you');
  await expect(page.locator('#settings-save-row')).toBeHidden();
  await page.fill('#settings-age', '52');
  await page.fill('#settings-bw', '200');
  await expect(page.locator('#settings-save-row')).toBeVisible();
  await expect(page.locator('#set-line-you')).toHaveText('Not saved yet');
  await folder(page, 'look');
  await page.locator('#theme-pick button', { hasText: 'Light' }).click();
  const dl = page.waitForEvent('download');
  await page.locator('#backup-btn').click();
  await dl;
  await expect(page.locator('#set-data')).toContainText('Last backup: today');
  await expect(page.locator('#set-line-you')).toHaveText('Not saved yet');
  await folder(page, 'you');
  await expect(page.locator('#settings-age')).toHaveValue('52');
  await expect(page.locator('#settings-bw')).toHaveValue('200');
  await page.locator('#settings-save-row .start-btn').click();
  await sayYes(page);
  await expect(page.locator('#set-line-you')).toHaveText('200 lb, age 52');
  expect(await read(page, 'settings')).toMatchObject({ bodyWeight: 200, age: 52 });
});

test('Back up first saves a backup and erases nothing; the second Really? is still there', async ({ page }) => {
  await open(page);
  await folder(page, 'over');
  const erase = page.locator('#set-over .action-btn', { hasText: 'Erase everything and start over' });
  await erase.click();
  await expect(page.locator('#ask-first')).toHaveText('Back up first');
  const dl = page.waitForEvent('download');
  await page.locator('#ask-first').click();
  const data = JSON.parse(fs.readFileSync(await (await dl).path(), 'utf8'));
  expect(data.logs['push-a']).toHaveLength(1);
  await expect(page.locator('#ask-overlay')).toHaveCount(0);
  expect((await read(page, 'logs'))['push-a']).toHaveLength(1);
  await expect(page.locator('#set-over')).toContainText('Last backup: today');
  expect(await openOnes(page)).toEqual(['set-over']);
  // Erasing still takes two answers, and the second has no backup button.
  await erase.click();
  await sayYes(page);
  await expect(page.locator('#ask-first')).toHaveCount(0);
  expect(await sayNo(page)).toMatch(/^Really\?/);
  expect((await read(page, 'logs'))['push-a']).toHaveLength(1);
  await erase.click();
  await sayYes(page);
  await sayYes(page);
  await expect(page.locator('#quiz-overlay')).toBeVisible();
  expect(await read(page, 'logs')).toBeNull();
});

test('a share menu that is closed leaves the last backup date alone and erases nothing', async ({ page }) => {
  await page.addInitScript(() => {
    navigator.canShare = () => true;
    navigator.share = () => { window.__shared = true; return Promise.reject(new DOMException('no', 'AbortError')); };
  });
  await open(page);
  await page.evaluate(() => FORGE.clearData());
  await page.locator('#ask-first').click();
  await expect.poll(() => page.evaluate(() => window.__shared)).toBe(true);
  expect(await read(page, 'lastBackup')).toBeNull();
  expect((await read(page, 'logs'))['push-a']).toHaveLength(1);
});

test('the sandbox box keeps Start as a new user', async ({ page }) => {
  await open(page, { url: '/index.html?sandbox' });
  await expect(page.locator('.sandbox-card #sandbox-new-user')).toHaveText(/Start as a new user/);
});

for (const view of ['classic', 'ez']) for (const width of [360, 390]) {
  test(`${view} at ${width} px: every icon has a picture, lb and kg are wide enough, nothing sticks out`, async ({ page }) => {
    await page.setViewportSize({ width, height: 740 });
    await open(page, { settings: { view }, raw: { preRestore: { takenAt: new Date().toISOString() } } });
    await expect(page.locator('#undo-restore')).toBeVisible();
    await page.evaluate(() => document.querySelectorAll('#main-content details').forEach(d => { d.open = true; }));
    const got = await page.evaluate(() => ({
      blank: [...document.querySelectorAll('#main-content .ti')].filter(i => !getComputedStyle(i).getPropertyValue('--ti').trim()).map(i => i.className),
      units: [...document.querySelectorAll('#units-weight button, #units-dist button')].map(b => b.getBoundingClientRect().width),
      wide: document.getElementById('main-content').scrollWidth - document.getElementById('main-content').clientWidth
    }));
    expect(got.blank).toEqual([]);
    expect(Math.min(...got.units)).toBeGreaterThanOrEqual(60);
    expect(got.wide).toBeLessThanOrEqual(0);
  });
}

test('every icon named in app.js is in icons.css', () => {
  const at = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
  const css = at('css/icons.css');
  const used = [...new Set([...at('js/app.js').matchAll(/class="ti (ti-[a-z0-9-]*[a-z0-9])[" ]/g)].map(m => m[1]))];
  expect(used.filter(i => !css.includes('.' + i + ' '))).toEqual([]);
});
