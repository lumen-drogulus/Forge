// v0.72: the EZ bar's button in the plate calculator. The first tap asks what the
// bar weighs; after that the button carries the weight. A fixed list of bar
// weights made people log a wrong one.
// "(layout)" in a title: needs a real browser's sizes.
const { test, expect } = require('./no-splash');
const { sayYes, sayOK } = require('./ask');
const folder = require('./folder.js');
const fs = require('fs');

const BASE = { bodyWeight: 190, bwSet: true, age: 45, workoutSize: 'extended', weightUnit: 'lbs', sizeShift: 33, restPreset: 'short', program: { id: 'ph-ppl' } };
const EZ21 = { ezBar: { w: 21, unit: 'lb' } };
const SKULL = 'ez-skull-crusher', BENCH = 'bb-flat-bench';
async function start(page, settings = {}, logs = {}) {
  await page.goto('/seed.html');
  await page.evaluate(([s, l]) => {
    localStorage.clear();
    const put = (k, v) => localStorage.setItem('forge_' + k, JSON.stringify(v));
    put('settings', s); put('logs', l); put('seenRelease', 'v9.99'); put('lastBackup', new Date().toISOString());
  }, [Object.assign({}, BASE, settings), logs]);
  await page.goto('/index.html');
  await expect(page.locator('#splash')).toHaveCount(0, { timeout: 10000 });
  if (await page.locator('#welcome-go').count()) await page.locator('#welcome-go').click();
}
async function plates(page, id, load) {
  await page.evaluate(() => { FORGE.pickDay('push-a'); FORGE.startWorkout(); });
  await move(page, id, load);
}
async function move(page, id, load) {
  await page.evaluate(() => { const b = document.querySelector('.back-btn'); if (b) b.click(); });
  await page.locator(`.wo-item[data-key="${id}"]`).click();
  await expect(page.locator('.exercise-name')).toBeVisible();
  if (load) await page.locator('#weight-input').fill(String(load));
  await openPlates(page);
}
async function openPlates(page) {
  await page.locator('.exercise-actions .action-btn', { hasText: 'Plates' }).click();
  await expect(calc(page)).toHaveClass(/open/);
}
const calc = page => page.locator('#plate-panel'), sheet = page => page.locator('#info-panel');
const ez = page => page.locator('#plate-ez');
const total = page => page.locator('.plate-total');
const active = page => page.locator('.plate-bar-row .bw-btn.active');
const saved = page => page.evaluate(() => JSON.parse(localStorage.getItem('forge_settings')).ezBar);
const all = page => page.evaluate(() => JSON.stringify(localStorage));
const closed = async page => { await expect(sheet(page)).not.toHaveClass(/open/); await expect(calc(page)).toHaveClass(/open/); };
async function ask(page) { await ez(page).click(); await expect(sheet(page)).toHaveClass(/open/); await expect(calc(page)).not.toHaveClass(/open/); }
async function weigh(page, w) { await page.locator('#ez-input').fill(String(w)); await page.locator('#ez-save').click(); }

test('the button says EZ bar, the first tap explains it with a picture and asks, and nothing is filled in', async ({ page }) => {
  await start(page);
  await plates(page, BENCH, 135);
  await expect(page.locator('.plate-bar-row .bw-btn')).toHaveText(['45 lb', '35 lb', 'EZ bar', '10 lb', 'No bar']);
  await ask(page);
  await expect(sheet(page)).toContainText('zigzag grip');
  await expect(sheet(page)).toContainText('What does yours weigh?');
  await expect(page.getByRole('img', { name: /^An EZ bar: a short bar with a zigzag grip/ })).toBeVisible();
  await expect(page.locator('#ez-input')).toHaveValue('');
});

test('the weight saved goes on the button, the bar is picked, and next time one tap is enough', async ({ page }) => {
  await start(page);
  await plates(page, BENCH, 71);
  await ask(page);
  await weigh(page, 21);
  await closed(page);
  expect(await saved(page)).toEqual({ w: 21, unit: 'lb' });
  await expect(ez(page)).toHaveText('EZ 21 lb');
  await expect(active(page)).toHaveText(['EZ 21 lb']);
  await expect(total(page)).toHaveText('71 lbs');                                   // 21 and a 25 a side
  await expect(page.locator('.plate-per-side')).toHaveText('25 lbs per side \u00b7 21 lbs EZ bar');
  await expect(page.locator('.plate-miss')).toHaveCount(0);
  await page.locator('.plate-bar-row .bw-btn', { hasText: '45 lb' }).click();
  await expect(active(page)).toHaveText(['45 lb']);
  await expect(page.locator('#plate-ez-change')).toHaveCount(0);
  await ez(page).click();
  await expect(sheet(page)).not.toHaveClass(/open/);
  await expect(active(page)).toHaveText(['EZ 21 lb']);
  await page.locator('#plate-panel .save-set-btn').click();
  await expect(page.locator('#weight-input')).toHaveValue('71');
  await expect(calc(page)).not.toHaveClass(/open/);
});

for (const [name, leave] of [
  ['Cancel', page => page.locator('#ez-cancel').click()],
  ['Back', page => page.goBack()],
  ['a tap outside', page => page.evaluate(() => document.getElementById('info-backdrop').click())],
]) test(`${name} saves nothing and leaves the bar, the plates and the total as they were`, async ({ page }) => {
  await start(page);
  await plates(page, BENCH, 135);
  for (const p of ['25', '10']) await page.locator('.plate-btn', { hasText: new RegExp(`^${p}$`) }).click();   // by hand, not from the box
  const was = await page.evaluate(() => document.getElementById('plate-panel-content').innerHTML), store = await all(page);
  await ask(page);
  await page.locator('#ez-input').fill('30');
  await leave(page);
  await closed(page);
  expect(await page.evaluate(() => document.getElementById('plate-panel-content').innerHTML)).toBe(was);
  expect(await all(page)).toBe(store);
  await expect(total(page)).toHaveText('205 lbs');
  // And the calculator still closes with one Back, onto the workout.
  await page.goBack();
  await expect(calc(page)).not.toHaveClass(/open/);
  await expect(page.locator('#info-backdrop')).not.toHaveClass(/open/);
  await expect(page.locator('#weight-input')).toHaveValue('135');
});

test('a weight no EZ bar has, or none, is asked for again and not saved', async ({ page }) => {
  await start(page);
  await plates(page, BENCH, 135);
  await ask(page);
  for (const bad of ['', '0', '4', '210', '-21']) {
    await weigh(page, bad);
    await expect(page.locator('#ez-need'), bad).toHaveText('Type a weight from 5 to 60 lb.');
    await expect(sheet(page)).toHaveClass(/open/);
    expect(await saved(page)).toBeUndefined();
  }
  await weigh(page, '22.5');
  await closed(page);
  expect(await saved(page)).toEqual({ w: 22.5, unit: 'lb' });
  await expect(ez(page)).toHaveText('EZ 22.5 lb');
});

test('Change under the bar row, and the row in Settings, both change it later', async ({ page }) => {
  await start(page, EZ21);
  await plates(page, SKULL, 71);
  await expect(page.locator('#plate-ez-change')).toHaveText('Change EZ bar weight');
  await page.locator('#plate-ez-change').click();
  await expect(page.locator('#ez-input')).toHaveValue('21');
  await weigh(page, 25);
  await closed(page);
  await expect(ez(page)).toHaveText('EZ 25 lb');
  await expect(page.locator('.plate-miss')).toHaveText('No exact match for 71 lbs. Closest: 65 or 75');
  await page.goBack();
  await page.evaluate(() => { document.querySelector('.back-btn').click(); });
  await page.click('.nav-item[data-tab="settings"]');
  await folder(page, 'units');
  await expect(page.locator('#units-ez')).toHaveText('25 lb');
  await page.locator('#units-ez').click();
  await weigh(page, 18);
  await expect(sheet(page)).not.toHaveClass(/open/);
  await expect(calc(page)).not.toHaveClass(/open/);
  await expect(page.locator('#units-ez')).toHaveText('18 lb');
  await expect(page.locator('#set-units')).toHaveAttribute('open', '');
  expect(await saved(page)).toEqual({ w: 18, unit: 'lb' });
});

const bars = page => page.locator('.plate-bar-row .bw-btn');
for (const [unit, heavy, plain, other, load] of [['lb', 45, 35, 21, 85], ['kg', 20, 15, 10.5, 40]]) test(`${unit}: an EZ bar of ${plain} takes the plain ${plain}\u2019s place, and any other weight brings it back`, async ({ page }) => {
  await start(page, { weightUnit: unit === 'kg' ? 'kg' : 'lbs' });
  await plates(page, BENCH, load);
  const row = [`${heavy} ${unit}`, `${plain} ${unit}`, 'EZ bar', `10 ${unit}`, 'No bar'], gone = [row[0], `EZ ${plain} ${unit}`, row[3], row[4]];
  await expect(bars(page)).toHaveText(row);
  // The plain bar is on, plates by hand; then the EZ bar is weighed in Settings.
  await bars(page).nth(1).click();
  await page.evaluate(() => { FORGE.plateClear(); FORGE.plateAdd(25); FORGE.plateAdd(10); });
  const sum = await total(page).textContent(), on = await page.locator('svg.pa').getAttribute('aria-label');
  await ask(page);
  await weigh(page, plain);
  await closed(page);
  await expect(bars(page)).toHaveText(gone);
  await expect(active(page)).toHaveText([gone[1]]);
  await expect(total(page)).toHaveText(sum);
  expect(await page.locator('svg.pa').getAttribute('aria-label')).toBe(on);
  // Any other weight: the plain one is back.
  await page.locator('#plate-ez-change').click();
  await weigh(page, other);
  await closed(page);
  await expect(bars(page)).toHaveText([row[0], row[1], `EZ ${other} ${unit}`, row[3], row[4]]);
  await expect(active(page)).toHaveText([`EZ ${other} ${unit}`]);
});
test('the plain 35 is on, the EZ bar is set to 35 from Settings, and the calculator opens on the EZ bar with the same load', async ({ page }) => {
  await start(page);
  await plates(page, BENCH, 105);
  await bars(page).nth(1).click();
  await expect(total(page)).toHaveText('105 lbs');
  const on = await page.locator('svg.pa').getAttribute('aria-label');
  await page.goBack(); await expect(calc(page)).not.toHaveClass(/open/);
  await page.evaluate(() => FORGE.openEzBar());                                      // the sheet Settings opens
  await weigh(page, 35);
  await expect(sheet(page)).not.toHaveClass(/open/);
  await openPlates(page);
  await expect(bars(page)).toHaveText(['45 lb', 'EZ 35 lb', '10 lb', 'No bar']);
  await expect(active(page)).toHaveText(['EZ 35 lb']);
  await expect(total(page)).toHaveText('105 lbs');
  expect(await page.locator('svg.pa').getAttribute('aria-label')).toBe(on);
});

test('an EZ bar move opens with the EZ bar on once it has a weight; before that it opens as always', async ({ page }) => {
  await start(page);
  await plates(page, SKULL, 65);
  await expect(sheet(page)).not.toHaveClass(/open/);                                // never forced
  await expect(active(page)).toHaveText(['45 lb']);
  await start(page, EZ21);
  await plates(page, SKULL, 71);
  await expect(active(page)).toHaveText(['EZ 21 lb']);
  await expect(total(page)).toHaveText('71 lbs');
  // A bar picked by hand stays for this move, and the next move doesn't get the EZ bar.
  await page.locator('.plate-bar-row .bw-btn', { hasText: '45 lb' }).click();
  await page.goBack(); await expect(calc(page)).not.toHaveClass(/open/);
  await openPlates(page);
  await expect(active(page)).toHaveText(['45 lb']);
  await ez(page).click();
  await page.goBack(); await expect(calc(page)).not.toHaveClass(/open/);
  await move(page, BENCH, 135);
  await expect(active(page)).toHaveText(['45 lb']);
  await expect(total(page)).toHaveText('135 lbs');
});

test('odd weights: the closest loads each way are real ones', async ({ page }) => {
  await start(page, EZ21);
  const says = async (load, text) => { await page.goBack(); await expect(calc(page)).not.toHaveClass(/open/); await page.locator('#weight-input').fill(String(load)); await openPlates(page); await expect(page.locator('.plate-hint')).toHaveText(text); };
  await plates(page, SKULL, 75);
  await expect(page.locator('.plate-hint')).toHaveText('No exact match for 75 lbs. Closest: 71 or 81');
  await says(15, '15 lbs is lighter than the bar');
  await says(21, 'Tap a weight below to load the bar');
  await says(25, 'No exact match for 25 lbs. Closest: 21 or 31');
  // With 10s the smallest: 22 a side is two 10s, not a 15, and a 25 is next.
  await start(page, Object.assign({ smallestPlate: { lb: 10 } }, EZ21));
  await plates(page, SKULL, 65);
  await expect(page.locator('.plate-hint')).toHaveText('No exact match for 65 lbs. Closest: 61 or 71');
  await expect(total(page)).toHaveText('61 lbs');
});

test('kilos: worked out from the weight as typed, so switching back and forth never drifts', async ({ page }) => {
  await start(page, EZ21);
  const unit = u => page.evaluate(u => FORGE.setUnits('weight', u), u);
  await page.click('.nav-item[data-tab="settings"]'); await folder(page, 'units');
  for (let i = 0; i < 5; i++) {
    await unit('kg'); await expect(page.locator('#units-ez')).toHaveText('9.5 kg');
    await page.locator('#units-ez').click();
    await expect(page.locator('#ez-input')).toHaveValue('9.5');
    await page.locator('#ez-save').click();                                          // the same number again
    await expect(sheet(page)).not.toHaveClass(/open/);
    await unit('lbs'); await expect(page.locator('#units-ez')).toHaveText('21 lb');
  }
  expect(await saved(page)).toEqual({ w: 21, unit: 'lb' });
  await unit('kg');
  await plates(page, SKULL, 29.5);
  await expect(page.locator('.plate-bar-row .bw-btn')).toHaveText(['20 kg', '15 kg', 'EZ 9.5 kg', '10 kg', 'No bar']);
  await expect(total(page)).toHaveText('29.5 kg');
  await expect(page.locator('.plate-miss')).toHaveCount(0);
  await page.locator('#plate-panel .save-set-btn').click();
  await expect(page.locator('#weight-input')).toHaveValue('29.5');
  // First asked in kilos: saved in kilos.
  await start(page, { weightUnit: 'kg' });
  await plates(page, BENCH, 30);
  await ask(page);
  await weigh(page, 1); await expect(page.locator('#ez-need')).toHaveText('Type a weight from 2.5 to 27 kg.');
  await weigh(page, 10); await closed(page);
  expect(await saved(page)).toEqual({ w: 10, unit: 'kg' });
});

// ---- What the coach suggests ----
const DAY = 86400000, ago = n => new Date(Date.now() - n * DAY).toISOString();
const set = (w, r) => ({ weight: w, entered: w, reps: r, repsDisplay: String(r), display: `${w} \u00d7 ${r}`, timestamp: 1 });
const sessions = (w, reps, target) => ({ 'push-a': [6, 3].map(n => ({ dayId: 'push-a', slotId: 'push-a', size: 'extended', date: ago(n), completedAt: ago(n), durationMin: 60, rest: 'short',
  exercises: [{ id: SKULL, name: 'EZ-Bar Skull Crusher', completed: true, target, sets: [1, 2, 3].map(() => set(w, reps)) }] })) });
async function offer(page, settings, w) {
  await start(page, settings);
  const target = await page.evaluate(id => FORGE_DATA.workouts['push-a'].exercises.find(x => x.id === id).reps, SKULL);
  await start(page, settings, sessions(w, Number(target.split(/\D+/)[1] || target), target));
  const before = await page.evaluate(() => localStorage.getItem('forge_logs'));
  await page.evaluate(() => { FORGE.pickDay('push-a'); FORGE.startWorkout(); });
  await page.locator(`.wo-item[data-key="${SKULL}"]`).click();
  await expect(page.locator('#coach-overlay')).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('forge_logs')), 'past sets are never touched').toBe(before);
}
test('a step up on an EZ bar move is a weight that bar can make', async ({ page }) => {
  await offer(page, EZ21, 71);
  await expect(page.locator('#coach-yes')).toContainText('Go to 81 lb');
  await expect(page.locator('#coach-note')).toHaveText('81 lb is the bar plus 30 lb a side.');
  await offer(page, Object.assign({ smallestPlate: { lb: 2.5 } }, EZ21), 71);
  await expect(page.locator('#coach-yes')).toContainText('Go to 76 lb');
});
test('a bar with fixed weights, or no weight saved, goes up 5 lb as before', async ({ page }) => {
  await offer(page, EZ21, 40);
  await expect(page.locator('#coach-yes')).toContainText('Go to 45 lb');
  await expect(page.locator('#coach-note')).toHaveCount(0);
  await offer(page, {}, 71);
  await expect(page.locator('#coach-yes')).toContainText('Go to 75 lb');
});

test('a fixed-weight EZ bar that lands on a weight the saved bar could make isn\u2019t called the bar plus plates', async ({ page }) => {
  await offer(page, { ezBar: { w: 25, unit: 'lb' } }, 40);
  await expect(page.locator('#coach-yes')).toContainText('Go to 45 lb');
  await expect(page.locator('#coach-note')).toHaveCount(0);
});
test('a weight just outside the other unit\u2019s limits can be saved again as it is, and a typo in the weight box doesn\u2019t freeze the calculator', async ({ page }) => {
  await start(page, { weightUnit: 'kg', ezBar: { w: 5, unit: 'lb' } });
  await plates(page, SKULL, 20);
  await page.locator('#plate-ez-change').click();
  await expect(page.locator('#ez-input')).toHaveValue('2.3');
  await page.locator('#ez-save').click();
  await closed(page);
  expect(await saved(page)).toEqual({ w: 5, unit: 'lb' });
  await start(page);
  await plates(page, BENCH, 99999999);
  await expect(total(page)).toHaveText('2045 lbs');
});

// ---- Backups ----
test('the weight goes in a backup and comes back; an older backup leaves this phone\u2019s alone; erasing clears it', async ({ page }, info) => {
  const restore = async file => { await page.setInputFiles('#import-file', file); await sayYes(page); expect(await sayOK(page)).toMatch(/^Data restored/); };
  const settings = () => page.click('.nav-item[data-tab="settings"]');
  await start(page, EZ21);
  await settings();
  const dl = page.waitForEvent('download');
  await page.locator('#backup-btn').click();
  const file = info.outputPath('backup.json'), old = info.outputPath('old.json');
  await (await dl).saveAs(file);
  const data = JSON.parse(fs.readFileSync(file, 'utf8'));
  expect(data.settings.ezBar).toEqual({ w: 21, unit: 'lb' });
  delete data.settings.ezBar;
  fs.writeFileSync(old, JSON.stringify(data));
  await start(page, { ezBar: { w: 30, unit: 'lb' } });
  await settings(); await restore(old);
  expect(await saved(page)).toEqual({ w: 30, unit: 'lb' });
  await settings(); await restore(file);
  expect(await saved(page)).toEqual({ w: 21, unit: 'lb' });
  await settings();
  await page.evaluate(() => FORGE.undoRestore()); await sayYes(page);
  await expect.poll(() => saved(page)).toEqual({ w: 30, unit: 'lb' });
  // A damaged one reads as none.
  for (const bad of [{ w: 'x', unit: 'lb' }, { w: 21, unit: 'st' }, { w: 400, unit: 'lb' }, 21, null]) {
    await start(page, { ezBar: bad });
    await plates(page, SKULL, 65);
    await expect(ez(page), JSON.stringify(bad)).toHaveText('EZ bar');
  }
});

// ---- Sizes ----
const PRESET = { program: { id: 'ul4', goal: 'general', days: 4 } };
for (const view of ['classic', 'ez']) for (const theme of ['dark', 'light']) test(`${view}, ${theme}: the sheet fits, and Save and Cancel stay over an open keyboard (layout)`, async ({ page }) => {
  await start(page, { view, theme });
  await plates(page, BENCH, 135);
  await ask(page);
  await page.evaluate(() => { return Promise.all([...document.fonts].map(f => f.load().catch(() => 0))); });
  for (const [width, height, kb] of [[390, 844, 0], [360, 740, 0], [320, 568, 0], [390, 844, 336], [360, 740, 300], [320, 568, 253]]) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(150);                                                  // the app measures a resize itself
    await page.evaluate(kb => document.documentElement.style.setProperty('--kb', kb + 'px'), kb);
    await page.waitForTimeout(450);
    const at = await page.evaluate(() => {
      const box = s => { const r = document.querySelector(s).getBoundingClientRect(); return { t: r.top, b: r.bottom, l: r.left, r: r.right }; }, p = document.getElementById('info-panel');
      const over = s => { const r = document.querySelector(s).getBoundingClientRect(), e = document.elementFromPoint((r.left + r.right) / 2, (r.top + r.bottom) / 2); return !!e && !!e.closest(s); };
      return { top: p.getBoundingClientRect().top, wide: p.scrollWidth - p.clientWidth, input: box('#ez-input'), save: box('#ez-save'), cancel: box('#ez-cancel'), art: box('.ez-art'), seen: ['#ez-input', '#ez-save', '#ez-cancel'].every(over) };
    });
    const why = `${width} x ${height}, keyboard ${kb}`;
    expect(at.wide, why).toBeLessThanOrEqual(0);
    expect(at.seen, why + ': the box, Save and Cancel can all be tapped').toBe(true);
    expect(at.save.b, why).toBeLessThanOrEqual(height - kb);
    expect(at.input.t, why).toBeGreaterThan(at.top);
    expect(at.save.t, why + ': side by side').toBe(at.cancel.t);
    expect(at.art.r, why).toBeLessThanOrEqual(width - 12);
    expect(at.art.l, why).toBeGreaterThanOrEqual(12);
  }
});
for (const view of ['classic', 'ez']) test(`${view}: the longest weight fits on its button and picking it moves nothing (layout)`, async ({ page }) => {
  for (const [width, height] of [[390, 844], [360, 740], [320, 568]]) for (const s of [{ ezBar: { w: 22.5, unit: 'lb' } }, { ezBar: { w: 17.5, unit: 'lb' }, theme: 'light' }, { weightUnit: 'kg', smallestPlate: { kg: 1.25 }, ezBar: { w: 13.5, unit: 'kg' } }, {}]) {
    await page.setViewportSize({ width, height });
    await start(page, Object.assign({ view }, s));
    await plates(page, BENCH, 60);
    await page.evaluate(() => { FORGE.plateClear(); FORGE.plateAdd(25); });         // by hand, so no line about a near miss
    await page.waitForTimeout(400);
    const look = () => page.evaluate(async () => {
      await Promise.all([...document.fonts].map(f => f.load().catch(() => 0)));
      const use = document.querySelector('#plate-panel .save-set-btn').getBoundingClientRect();
      const spill = [...document.querySelectorAll('.plate-bar-row .bw-btn')].filter(b => { const g = document.createRange(); g.selectNodeContents(b); const w = g.getBoundingClientRect(), q = b.getBoundingClientRect(); return g.getClientRects().length > 1 || w.left < q.left + 1 || w.right > q.right - 1; }).map(b => b.textContent);
      const last = [...document.querySelectorAll('.plate-bar-row .bw-btn')].pop().getBoundingClientRect();
      return { use: [Math.round(use.top), Math.round(use.bottom)], spill, right: last.right, w: innerWidth };
    });
    const a = await look(), why = `${width}, ${JSON.stringify(s)}`;
    if (s.ezBar) await ez(page).click();
    const b = await look();
    expect(a.spill.concat(b.spill), why).toEqual([]);
    expect(b.right, why).toBeLessThanOrEqual(width - 12);
    expect(b.use, why + ': Use stays put').toEqual(a.use);
    expect(b.use[1], why + ': Use is on the screen').toBeLessThanOrEqual(height);
  }
});
for (const view of ['classic', 'ez']) test(`${view}: Clear is top right, big enough to tap, clear of the title, and a swipe down from it closes instead (layout)`, async ({ page }) => {
  for (const [width, height] of [[390, 844], [360, 740], [320, 568]]) {
    await page.setViewportSize({ width, height });
    await start(page, { view });
    await plates(page, BENCH, 185);
    await page.waitForTimeout(400);
    const at = await page.evaluate(async () => {
      await Promise.all([...document.fonts].map(f => f.load().catch(() => 0)));
      const words = e => { const g = document.createRange(); g.selectNodeContents(e); return g.getBoundingClientRect(); }, b = document.getElementById('plate-clear'), t = document.querySelector('.plate-head .info-panel-title'), r = b.getBoundingClientRect();
      const hit = [[r.left + 4, r.top + 4], [r.right - 4, r.bottom - 4]].every(([x, y]) => document.elementFromPoint(x, y) === b);
      return { w: r.width, h: r.height, hit, gap: r.left - words(t).right, lines: t.getClientRects().length === 1 && words(t).height < 40, right: innerWidth - words(b).right, total: document.querySelector('.plate-total').getBoundingClientRect().top - r.bottom };
    });
    const why = `${width}`;
    expect(at.h, why).toBeGreaterThanOrEqual(44); expect(at.w, why).toBeGreaterThanOrEqual(44);
    expect(at.hit, why + ': nothing lies over it').toBe(true);
    expect(at.gap, why + ': clear of the title').toBeGreaterThanOrEqual(4);
    expect(at.lines, why + ': the title stays on one line').toBe(true);
    expect(at.right, why + ': lines up with the right edge of the sheet').toBeGreaterThanOrEqual(12);
    await page.locator('#plate-clear').click();
    await expect(total(page), why).toHaveText('45 lbs');
  }
  // A swipe that starts on Clear closes the sheet and clears nothing.
  await page.evaluate(() => [45, 25].forEach(p => FORGE.plateAdd(p)));
  await page.evaluate(async () => {
    const b = document.getElementById('plate-clear'), r = b.getBoundingClientRect(), x = r.left + 20;
    const fire = (type, y) => { const t = new Touch({ identifier: 1, target: b, clientX: x, clientY: y }); b.dispatchEvent(new TouchEvent(type, { bubbles: true, cancelable: true, touches: type === 'touchend' ? [] : [t], changedTouches: [t] })); };
    fire('touchstart', r.top + 10);
    for (let y = 30; y <= 210; y += 30) { fire('touchmove', r.top + y); await new Promise(k => setTimeout(k, 16)); }
    fire('touchend', r.top + 210);
  });
  await expect(calc(page)).not.toHaveClass(/open/);
  await expect(total(page)).toHaveText('185 lbs');
});
test('on a preset program the sheet takes the workout\u2019s color too', async ({ page }) => {
  await start(page, PRESET);
  await page.evaluate(() => { FORGE.startWorkout(); FORGE.goToExercise(0); FORGE.openPlateCalc(); });
  const tone = await page.locator('#plate-panel-content').getAttribute('class');
  await ask(page);
  await expect(sheet(page)).toHaveClass(new RegExp(tone));
  await page.locator('#ez-cancel').click();
  await closed(page);
});
