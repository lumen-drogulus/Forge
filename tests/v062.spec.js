// v0.62: the new logo and hammer strike, and a pinned note on each move.
// Tests marked (browser) need a real one: they look at painted pixels.
const { test, expect } = require('./no-splash');
const { sayYes, sayOK } = require('./ask');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const PPL = { bodyWeight: 190, workoutSize: 'normal', weightUnit: 'lbs', sizeShift: 33, restPreset: 'short', program: { id: 'ph-ppl' } };
const at = new Date(Date.now() - 3 * 86400000).toISOString();
const LOGS = { 'push-a': [{ dayId: 'push-a', slotId: 'push-a', size: 'normal', rest: 'short', date: at, completedAt: at, durationMin: 60, exercises: [
  { id: 'bb-flat-bench', name: 'Barbell Flat Bench Press', completed: true, sets: [{ weight: 185, entered: 185, reps: 5, repsDisplay: '5', display: '185 × 5', timestamp: 1 }] }] }] };
const PRS = { 'bb-flat-bench': { name: 'Barbell Flat Bench Press', mode: 'weight', weight: 185, entered: 185, weightMode: 'free', reps: 5, e1rm: 216, date: at, prVersion: 3 } };

async function seeded(page, keys, settings) {
  await page.goto('/seed.html');
  await page.evaluate(([k, s]) => {
    localStorage.clear();
    localStorage.setItem('forge_settings', JSON.stringify(s));
    localStorage.setItem('forge_seenRelease', JSON.stringify('v9.99'));
    Object.keys(k).forEach(n => localStorage.setItem('forge_' + n, JSON.stringify(k[n])));
  }, [keys || {}, Object.assign({}, PPL, settings)]);
  await open(page);
}
async function open(page) {
  await page.goto('/index.html');
  await expect(page.locator('#splash')).toHaveCount(0, { timeout: 10000 });
}
const read = (page, key) => page.evaluate(k => JSON.parse(localStorage.getItem('forge_' + k)), key);
async function bench(page, dayId) {
  await page.evaluate(d => FORGE.pickDay(d), dayId || 'push-a');
  await page.locator('.start-btn').click();
  await page.locator('.start-confirm').click();
  await page.locator('.wo-item', { hasText: 'Barbell Flat Bench Press' }).first().click();
  await expect(page.locator('#weight-input')).toBeVisible();
}
const sheet = page => page.locator('#info-panel');
async function write(page, text) {
  await page.locator('#note-btn').click();
  await expect(sheet(page)).toHaveClass(/\bopen\b/);
  await page.locator('#note-input').fill(text);
  await page.locator('#note-save').click();
  await expect(sheet(page)).not.toHaveClass(/\bopen\b/);
}
const line = page => page.locator('#ex-note span');

// ---- Notes ----
test('a note is added, stays, is edited from its own line, and an empty box or Remove takes it away', async ({ page }) => {
  await seeded(page);
  await bench(page);
  await expect(page.locator('#ex-note')).toHaveCount(0);
  await page.locator('#note-btn').click();
  await expect(page.locator('#note-remove')).toHaveCount(0);   // nothing to remove yet
  await page.locator('#note-input').fill('  Seat 3 ');
  await page.locator('#note-save').click();
  await expect(line(page)).toHaveText('Seat 3');
  await expect(sheet(page)).not.toHaveClass(/\bopen\b/);
  expect(await read(page, 'notes')).toEqual({ 'bb-flat-bench': 'Seat 3' });

  await open(page);                                            // closed and opened again
  await page.locator('.resume-card').click();
  if (await page.locator('.wo-item').count()) await page.locator('.wo-item', { hasText: 'Barbell Flat Bench Press' }).first().click();
  await expect(line(page)).toHaveText('Seat 3');

  await page.locator('#ex-note').click();
  await expect(page.locator('#note-input')).toHaveValue('Seat 3');
  await page.locator('#note-input').fill('Seat 4');
  await page.locator('#note-save').click();
  await expect(line(page)).toHaveText('Seat 4');
  await expect(sheet(page)).not.toHaveClass(/\bopen\b/);

  await write(page, '   ');
  await expect(page.locator('#ex-note')).toHaveCount(0);
  expect(await read(page, 'notes')).toEqual({});

  await write(page, 'Left machine');
  await page.locator('#note-btn').click();
  await page.locator('#note-remove').click();
  await expect(page.locator('#ex-note')).toHaveCount(0);
  expect(await read(page, 'notes')).toEqual({});
});

test('a note belongs to one move and follows it to another program', async ({ page }) => {
  await seeded(page, { notes: { 'bb-flat-bench': 'Rack 2, hooks at 7' } });
  await bench(page);
  await expect(line(page)).toHaveText('Rack 2, hooks at 7');
  await page.evaluate(() => FORGE.backToOverview());
  await page.locator('.wo-item', { hasText: 'OHP' }).first().click();
  await expect(page.locator('#note-btn')).toBeVisible();
  await expect(page.locator('#ex-note')).toHaveCount(0);

  await seeded(page, { notes: { 'bb-flat-bench': 'Rack 2, hooks at 7' } }, { program: { id: 'bro' } });
  await bench(page, 'bro-chest');
  await expect(line(page)).toHaveText('Rack 2, hooks at 7');
});

test('odd characters show as typed and never run', async ({ page }) => {
  const odd = '<img src=x onerror="window.__ran=1"> & "3" \'é\' </button> 💪';
  await seeded(page);
  await bench(page);
  await write(page, odd);
  await expect(line(page)).toHaveText(odd);
  await expect(page.locator('#ex-note img')).toHaveCount(0);
  expect(await page.evaluate(() => window.__ran)).toBeFalsy();
  await page.locator('#ex-note').click();
  await expect(page.locator('#note-input')).toHaveValue(odd);
});

test('a long note stops at 140 characters, on one line, without cutting a character in half', async ({ page }) => {
  await seeded(page);
  await bench(page);
  // The box itself stops at 140, where an emoji counts as two, so it holds
  // fewer of them. The app's own cut is the backstop for a restored backup.
  await write(page, 'Seat 3\n\nback   pad 2 ' + 'x'.repeat(200));
  const kept = (await read(page, 'notes'))['bb-flat-bench'];
  expect(kept.startsWith('Seat 3 back pad 2 xxx')).toBe(true);
  expect(kept.length).toBeLessThanOrEqual(140);
  expect(kept.length).toBeGreaterThan(130);   // the squeezed spaces were counted while typing

  await write(page, 'Seat 3 ' + '\u{1F4AA}'.repeat(200));
  const emoji = (await read(page, 'notes'))['bb-flat-bench'];
  expect([...emoji].length).toBeLessThanOrEqual(140);
  expect(emoji).toMatch(/^Seat 3 \u{1F4AA}+$/u);   // whole ones only
});

test('the box is tall enough to read a full note while typing, and Save stays in reach (browser)', async ({ page }) => {
  await seeded(page);
  await bench(page);
  await page.locator('#note-btn').click();
  await expect(sheet(page)).toHaveClass(/\bopen\b/);
  const long = 'Rack 2, hooks at 7. The one by the mirror has a bent hook and the safety pins stick, so skip it. Bring the thin mat and set the bench on 4 now.'.slice(0, 140);
  await page.locator('#note-input').fill(long);
  const box = await page.locator('#note-input').evaluate(el => ({ shown: el.clientHeight, text: el.scrollHeight, pad: parseFloat(getComputedStyle(el).paddingTop) }));
  expect(box.shown).toBeGreaterThan(100);   // was 44 px in v0.62: the search box's height won
  expect(box.text).toBeLessThanOrEqual(box.shown + 1);   // rounding
  expect(box.pad).toBe(10);
  await expect(page.locator('#note-save')).toBeInViewport({ ratio: 1 });
});

test('the note line reads out with one full stop, however the note ends', async ({ page }) => {
  await seeded(page);
  await bench(page);
  await write(page, 'Seat 3');
  await expect(page.locator('#ex-note')).toHaveAttribute('aria-label', 'Your note: Seat 3. Tap to edit');
  await write(page, 'Seat 3.');
  await expect(page.locator('#ex-note')).toHaveAttribute('aria-label', 'Your note: Seat 3. Tap to edit');
  await write(page, 'Seat 3 or 4?');
  await expect(page.locator('#ex-note')).toHaveAttribute('aria-label', 'Your note: Seat 3 or 4? Tap to edit');
});

test('writing a note leaves a weight that isn\'t saved yet alone', async ({ page }) => {
  await seeded(page);
  await bench(page);
  await page.locator('#weight-input').fill('137.5');
  await page.locator('#reps-input').fill('7');
  await write(page, 'Seat 3');
  await expect(page.locator('#weight-input')).toHaveValue('137.5');
  await expect(page.locator('#reps-input')).toHaveValue('7');
});

test('cardio machines take a note too', async ({ page }) => {
  await seeded(page);
  await page.evaluate(() => FORGE.pickDay('push-a'));
  await page.locator('.start-btn').click();
  await page.locator('.start-confirm').click();
  await page.evaluate(() => { FORGE.addExercise('cardio-treadmill'); FORGE.dismissPanel(); });
  await page.locator('.wo-item', { hasText: 'Treadmill' }).click();
  await write(page, 'The one by the fan');
  await expect(line(page)).toHaveText('The one by the fan');
  expect(await read(page, 'notes')).toEqual({ 'cardio-treadmill': 'The one by the fan' });
});

test('on a full phone the sheet stays open with the words in it', async ({ page }) => {
  await seeded(page);
  await bench(page);
  await page.evaluate(() => {
    window.__full = true;
    const orig = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (window.__full && k === 'forge_notes') throw new DOMException('full', 'QuotaExceededError');
      return orig.call(this, k, v);
    };
  });
  await page.locator('#note-btn').click();
  await page.locator('#note-input').fill('Seat 3');
  await page.locator('#note-save').click();
  await expect(page.locator('#note-full')).toBeVisible();
  await expect(page.locator('#note-input')).toHaveValue('Seat 3');
  await page.evaluate(() => { window.__full = false; });
  await page.locator('#note-save').click();
  await expect(line(page)).toHaveText('Seat 3');
  await expect(page.locator('#full-warning')).toHaveCount(0);
});

// ---- Notes in a backup ----
async function advanced(page) {
  await page.click('.nav-item[data-tab="settings"]');
  await page.locator('#settings-advanced > summary').click();
}
async function restore(page, file) {
  await advanced(page);
  await page.setInputFiles('#import-file', file);
}
test('a backup carries the notes, a restore brings them back, and Undo puts this phone\'s back', async ({ page }, info) => {
  await seeded(page, { logs: LOGS, notes: { 'bb-flat-bench': 'Seat 3', 'lat-pulldown': 'Pad <2>' } });
  await advanced(page);
  const dl = page.waitForEvent('download');
  await page.locator('.action-btn', { hasText: 'Back up data' }).click();
  const file = info.outputPath('backup.json');
  await (await dl).saveAs(file);
  expect(JSON.parse(fs.readFileSync(file, 'utf8')).notes).toEqual({ 'bb-flat-bench': 'Seat 3', 'lat-pulldown': 'Pad <2>' });

  await seeded(page, { notes: { 'bb-flat-bench': 'Other phone' } });
  await restore(page, file);
  expect(await sayYes(page)).toContain('exercise notes');
  await sayOK(page);
  expect(await read(page, 'notes')).toEqual({ 'bb-flat-bench': 'Seat 3', 'lat-pulldown': 'Pad <2>' });

  await advanced(page);
  await page.locator('#undo-restore').click();
  await sayYes(page);
  await sayOK(page);
  expect(await read(page, 'notes')).toEqual({ 'bb-flat-bench': 'Other phone' });
});

test('a backup from before notes, and an undo kept from before them, leave this phone\'s notes alone', async ({ page }, info) => {
  await seeded(page, { notes: { 'bb-flat-bench': 'Seat 3' } });
  const file = info.outputPath('old.json');
  fs.writeFileSync(file, JSON.stringify({ logs: LOGS, prs: PRS, settings: PPL, completedDays: [] }));
  await restore(page, file);
  expect(await sayYes(page)).not.toContain('notes');
  await sayOK(page);
  expect(await read(page, 'notes')).toEqual({ 'bb-flat-bench': 'Seat 3' });

  await seeded(page, { notes: { 'bb-flat-bench': 'Seat 3' }, preRestore: { takenAt: at, logs: LOGS, prs: null, settings: PPL, completedDays: null } });
  await advanced(page);
  await page.locator('#undo-restore').click();
  await sayYes(page);
  await sayOK(page);
  expect(Object.keys(await read(page, 'logs'))).toEqual(['push-a']);
  expect(await read(page, 'notes')).toEqual({ 'bb-flat-bench': 'Seat 3' });
});

test('a backup with damaged notes is turned away', async ({ page }, info) => {
  await seeded(page, { notes: { 'bb-flat-bench': 'Seat 3' } });
  const file = info.outputPath('bad.json');
  fs.writeFileSync(file, JSON.stringify({ logs: {}, settings: PPL, notes: { 'bb-flat-bench': { a: 1 } } }));
  await restore(page, file);
  expect(await sayOK(page)).toMatch(/notes are damaged.*Nothing was changed/s);
  expect(await read(page, 'notes')).toEqual({ 'bb-flat-bench': 'Seat 3' });
});

test('Clear all data clears the notes', async ({ page }) => {
  await seeded(page, { logs: LOGS, notes: { 'bb-flat-bench': 'Seat 3' } });
  await page.evaluate(() => FORGE.clearData());
  expect(await sayYes(page)).toContain('exercise notes');
  await sayYes(page);
  await expect(page.locator('#quiz-overlay')).toHaveCount(1);
  expect(await read(page, 'notes')).toBeNull();
});

// ---- Logo ----
test('every icon the page, the manifest and the service worker name is there, at its size', async () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.json'), 'utf8'));
  const size = f => { const b = fs.readFileSync(path.join(ROOT, f)); return [b.readUInt32BE(16), b.readUInt32BE(20)].join('x'); };
  manifest.icons.concat(manifest.shortcuts[0].icons).forEach(i => expect(size(i.src)).toBe(i.sizes));
  expect(manifest.icons.map(i => i.purpose)).toEqual(['any', 'any', 'maskable']);
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  expect(size(/rel="apple-touch-icon" href="([^"]+)"/.exec(html)[1])).toBe('180x180');
  expect(size(/rel="icon" type="image\/png" href="([^"]+)"/.exec(html)[1])).toBe('32x32');
  const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  [...sw.matchAll(/'\.\/([^']+\.(?:png|js|css))'/g)].forEach(m => expect(fs.existsSync(path.join(ROOT, m[1]))).toBe(true));
});

test('the still logo and the moving one start from the same shape', async () => {
  const logo = fs.readFileSync(path.join(ROOT, 'js', 'logo.js'), 'utf8');
  const LOGO = new Function(logo + 'return FORGE_LOGO;')();
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  expect(LOGO.frames[0][0]).toBe(0);
  expect(html).toContain(`<clipPath id="lg-ca"><path d="${LOGO.frames[0][1]}"/>`);
  LOGO.frames.forEach((f, i) => { if (i) expect(f[0]).toBeGreaterThan(LOGO.frames[i - 1][0]); });
  expect(html).not.toMatch(/points="0,0 100,0/);   // the old flat mark is gone
});

test('a record: the hammer swings, the line glows, and it ends on the still logo (browser)', async ({ page }) => {
  await seeded(page, { logs: LOGS, prs: PRS });
  await bench(page);
  if (await page.locator('.coach-overlay').count()) await page.locator('.coach-overlay button').last().click();
  await page.evaluate(() => {
    const mark = document.getElementById('pr-mark');
    window.__seen = { shapes: {}, hot: 0 };
    const look = () => {
      const s = mark.querySelector('.fx-top .fx-shape'), h = mark.querySelector('.fx-hot');
      if (s) window.__seen.shapes[s.getAttribute('d')] = 1;
      if (h && h.style.display !== 'none') window.__seen.hot++;
      requestAnimationFrame(look);
    };
    look();
  });
  await page.locator('#weight-input').fill('225');
  await page.locator('#reps-input').fill('5');
  await page.locator('button.save-set-btn', { hasText: 'Save set' }).click();
  await expect(page.locator('#pr-overlay')).toHaveClass(/active/);
  await page.waitForTimeout(2300);   // struck and cooled, before it closes by itself
  const end = await page.evaluate(() => {
    const m = document.getElementById('pr-mark');
    return { shapes: Object.keys(window.__seen.shapes).length, hot: window.__seen.hot, live: m.classList.contains('fx-live'),
      hotNow: m.querySelector('.fx-hot').style.display, rest: m.querySelector('.fx-top .fx-shape').getAttribute('d') === FORGE_LOGO.frames[0][1] };
  });
  expect(end.shapes).toBeGreaterThan(4);
  expect(end.hot).toBeGreaterThan(2);
  expect(end).toMatchObject({ live: false, hotNow: 'none', rest: true });
});

for (const theme of ['dark', 'light']) {
  test(`the logo paints amber, cyan and black, in the header and on the PR screen, ${theme} (browser)`, async ({ page }) => {
    await seeded(page, {}, { theme });
    await page.evaluate(() => {
      const box = document.createElement('div');
      box.id = 'logo-check';
      box.style.cssText = 'position:fixed;left:0;top:0;width:200px;height:100px;z-index:9999;display:flex;background:#fff';
      box.innerHTML = document.querySelector('.header-brand svg').outerHTML + document.querySelector('#pr-mark svg').outerHTML;
      box.querySelectorAll('svg').forEach(s => { s.style.cssText = 'width:100px;height:100px;display:block'; });
      document.body.appendChild(box);
    });
    const png = (await page.locator('#logo-check').screenshot()).toString('base64');
    const px = await page.evaluate(async src => {
      const img = new Image(); img.src = 'data:image/png;base64,' + src; await img.decode();
      const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
      const x = c.getContext('2d'); x.drawImage(img, 0, 0);
      const k = img.width / 200;
      return [0, 100].map(o => [[75, 32], [50, 88], [25, 41], [2, 2]].map(([a, b]) => [...x.getImageData((o + a) * k, b * k, 1, 1).data].slice(0, 3)));
    }, png);
    px.forEach(([amber, cyan, hammer, corner]) => {
      expect(amber[0]).toBeGreaterThan(200); expect(amber[2]).toBeLessThan(110);
      expect(cyan[2]).toBeGreaterThan(170); expect(cyan[0]).toBeLessThan(80);
      expect(Math.max(...hammer)).toBeLessThan(40);
      expect(Math.min(...corner)).toBeGreaterThan(200);   // rounded: the page shows through
    });
  });
}
