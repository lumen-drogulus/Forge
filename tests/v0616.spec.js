// v0.61.6: End did nothing for a tester who opened FORGE from a link in an email.
// The browser inside another app can block confirm(), which then answers No at
// once. FORGE asks with its own pop-up now. The browser's confirm() is blocked in
// every test here (tests/no-splash.js).
const fs = require('fs');
const path = require('path');
const { test, expect } = require('./no-splash');
const folder = require('./folder.js');
const { sayYes, sayNo } = require('./ask');

const PPL = { bodyWeight: 190, bwSet: true, workoutSize: 'normal', weightUnit: 'lbs', sizeShift: 33, program: { id: 'ph-ppl' } };
const BENCH = ['bb-flat-bench', 'Barbell Flat Bench Press'];
const HOUR = 3600000;
const read = (page, key) => page.evaluate(k => JSON.parse(localStorage.getItem('forge_' + k)), key);
const ask = page => page.locator('#ask-overlay');

async function seeded(page, extra) {
  await page.goto('/seed.html');
  await page.evaluate(x => {
    localStorage.clear();
    sessionStorage.clear();
    Object.keys(x).forEach(k => localStorage.setItem('forge_' + k, JSON.stringify(x[k])));
  }, Object.assign({ settings: PPL, seenRelease: 'v9.99' }, extra));
  await page.goto('/index.html');
  await expect(page.locator('#splash')).toHaveCount(0, { timeout: 10000 });
}
const set = (w, at) => ({ weight: w, entered: w, reps: 5, repsDisplay: '5', display: `${w} × 5`, timestamp: at });
// A workout in progress, with one bench set logged (or none).
function live(sets, startedAt) {
  return { dayId: 'push-a', workoutPhase: 'overview', currentExerciseIndex: 0, currentSetIndex: 0, skippedExercises: [], workoutStartTime: startedAt,
    activeWorkoutLog: { dayId: 'push-a', slotId: 'push-a', size: 'normal', date: new Date(startedAt).toISOString(),
      exercises: [{ id: BENCH[0], name: BENCH[1], target: '5', sets, completed: false }] } };
}
async function openLive(page, sets, startedAt) {
  await seeded(page, { activeWorkout: live(sets, startedAt || Date.now() - 600000) });
  await page.locator('.resume-card').click();
  await expect(page.locator('.workout-overview-list')).toBeVisible();
}
const end = page => page.locator('.ov-head .skip-btn', { hasText: 'End' }).click();

test('End asks with FORGE\'s own pop-up, and End workout finishes and saves it', async ({ page }) => {
  await openLive(page, [set(135, Date.now() - 60000)]);
  await end(page);
  await expect(ask(page)).toBeVisible();
  await expect(ask(page)).toHaveAttribute('role', 'dialog');
  expect(await read(page, 'logs')).toBeNull();                 // nothing happens until it's answered
  expect(await sayYes(page)).toBe('End workout?\nLogged sets will be saved.');
  await expect(ask(page)).toHaveCount(0);
  await expect(page.locator('.recap')).toBeVisible();
  expect((await read(page, 'logs'))['push-a']).toHaveLength(1);
});

test('End with nothing logged goes Home and saves nothing', async ({ page }) => {
  await openLive(page, []);
  await end(page);
  await sayYes(page);
  await expect(page.locator('.start-btn')).toBeVisible();
  expect(await read(page, 'logs')).toBeNull();
  expect(await read(page, 'activeWorkout')).toBeNull();
});

test('Keep going leaves the workout as it was, and End can be tapped again', async ({ page }) => {
  await openLive(page, [set(135, Date.now() - 60000)]);
  await end(page);
  await expect(page.locator('#ask-no')).toHaveText('Keep going');
  await sayNo(page);
  await expect(ask(page)).toHaveCount(0);
  await expect(page.locator('.workout-overview-list')).toBeVisible();
  expect((await read(page, 'activeWorkout')).activeWorkoutLog.exercises[0].sets).toHaveLength(1);
  await end(page);
  await sayYes(page);
  await expect(page.locator('.recap')).toBeVisible();
});

test('Escape means No', async ({ page }) => {
  await openLive(page, [set(135, Date.now() - 60000)]);
  await end(page);
  await ask(page).evaluate(el => { el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); });
  await expect(ask(page)).toHaveCount(0);
  expect(await read(page, 'logs')).toBeNull();
  await expect(page.locator('.workout-overview-list')).toBeVisible();
});

test('a double tap opens one question and answers nothing', async ({ page }) => {
  await openLive(page, [set(135, Date.now() - 60000)]);
  // Both taps of a double tap, then a third where the pop-up's button is by then.
  const after = await page.evaluate(() => {
    const b = [...document.querySelectorAll('.ov-head .skip-btn')].find(x => /End/.test(x.textContent));
    b.click(); b.click();
    document.getElementById('ask-yes').click();
    document.getElementById('ask-no').click();
    return document.querySelectorAll('#ask-overlay').length;
  });
  expect(after).toBe(1);
  expect(await read(page, 'logs')).toBeNull();
  await sayYes(page);                                          // it answers once the moment has passed
  await expect(page.locator('.recap')).toBeVisible();
});

test('End left open for hours: the left-open question takes its place', async ({ page }) => {
  await openLive(page, [set(135, Date.now() - 60000)]);
  await end(page);
  await expect(ask(page)).toBeVisible();
  // Four hours later the phone is unlocked on the same screen.
  await page.evaluate(h => {
    const real = Date.now.bind(Date);
    Date.now = () => real() + 4 * h;
    document.dispatchEvent(new Event('visibilitychange'));
  }, HOUR);
  await expect(page.locator('#stale-overlay')).toBeVisible();
  await expect(ask(page)).toHaveCount(0);
  expect(await read(page, 'logs')).toBeNull();
});

test('Erase everything asks twice, and No to either one keeps everything', async ({ page }) => {
  await seeded(page, { logs: { 'push-a': [{ completedAt: new Date(Date.now() - 48 * HOUR).toISOString(), exercises: live([set(135, 1)], 1).activeWorkoutLog.exercises }] } });
  await page.click('.nav-item[data-tab="settings"]');
  await folder(page, 'over');
  const clear = page.locator('#set-over .action-btn', { hasText: 'Erase everything and start over' });
  const kept = async () => expect((await read(page, 'logs'))['push-a']).toHaveLength(1);
  await clear.click();
  expect(await sayNo(page)).toContain('all your workouts');
  await expect(ask(page)).toHaveCount(0);
  await kept();
  await clear.click();
  await sayYes(page);
  await kept();                                                // the first Yes deletes nothing
  // The second question holds off a double tap on the first one's button.
  await expect(page.locator('#ask-overlay-title')).toHaveText('Really?');
  expect(await sayNo(page)).toBe('Really?\nThis cannot be undone.');
  await expect(ask(page)).toHaveCount(0);
  await kept();
  await clear.click();
  await sayYes(page);
  await sayYes(page);
  await expect(page.locator('#quiz-overlay')).toBeVisible();
  expect(await read(page, 'logs')).toBeNull();
});

test('the second Clear question ignores a double tap on the first', async ({ page }) => {
  await seeded(page, { logs: { 'push-a': [] } });
  await page.evaluate(() => FORGE.clearData());
  await expect(page.locator('#ask-yes')).toBeEnabled();
  await page.evaluate(() => { document.getElementById('ask-yes').click(); document.getElementById('ask-yes').click(); });
  await expect(page.locator('#ask-overlay-title')).toHaveText('Really?');
  expect(await read(page, 'settings')).not.toBeNull();
});

test('changing program: No keeps the program and the sheet, Yes switches', async ({ page }) => {
  await seeded(page);
  await page.click('.nav-item[data-tab="settings"]');
  await folder(page, 'plan');
  await page.locator('button', { hasText: 'Change program' }).click();
  const row = page.locator('.pick-row', { hasText: 'Full Body 3' }).first();
  await row.click();
  expect(await sayNo(page)).toMatch(/^Switch to Full Body 3 .*\?\nYour history and records stay as they are\.$/);
  expect((await read(page, 'settings')).program.id).toBe('ph-ppl');
  await expect(row).toBeVisible();
  await row.click();
  await sayYes(page);
  await expect.poll(async () => (await read(page, 'settings')).program.id).toBe('fb3');
});

test('Back with a question over a sheet: both close and nothing changes', async ({ page }) => {
  await seeded(page);
  await page.click('.nav-item[data-tab="settings"]');
  await folder(page, 'plan');
  await page.locator('button', { hasText: 'Change program' }).click();
  await page.locator('.pick-row', { hasText: 'Full Body 3' }).first().click();
  await expect(ask(page)).toBeVisible();
  await page.goBack();
  await expect(ask(page)).toHaveCount(0);
  expect((await read(page, 'settings')).program.id).toBe('ph-ppl');
});

test('the sandbox opens from five taps on the logo, after a Yes', async ({ page }) => {
  await seeded(page);
  const taps = () => page.evaluate(() => { for (let i = 0; i < 5; i++) document.querySelector('.header-brand').click(); });
  await taps();
  expect(await sayNo(page)).toContain('Enter sandbox?');
  expect(await page.evaluate(() => sessionStorage.getItem('forge_sandbox'))).toBeNull();
  await taps();
  await sayYes(page);
  await expect(page.locator('#sandbox-pill')).toBeVisible({ timeout: 10000 });
});

test('restoring: Cancel changes nothing and the same file can be picked again', async ({ page }, info) => {
  await seeded(page);
  const file = info.outputPath('b.json');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify({ settings: Object.assign({}, PPL, { bodyWeight: 172 }) }));
  await page.click('.nav-item[data-tab="settings"]');
  await page.setInputFiles('#import-file', file);
  expect(await sayNo(page)).toContain('This will replace your current: settings.');
  expect((await read(page, 'settings')).bodyWeight).toBe(190);
  expect(await read(page, 'preRestore')).toBeNull();
  await page.setInputFiles('#import-file', file);
  await sayYes(page);
  await expect.poll(async () => (await read(page, 'settings')).bodyWeight).toBe(172);
});

test('the question puts its words in as plain text', async ({ page }) => {
  await openLive(page, [Object.assign(set(135, Date.now()), { display: '<b>135</b> × 5' })]);
  await page.locator('.wo-item', { hasText: BENCH[1] }).first().click();
  await page.locator('.set-indicator.done').first().click();
  await page.locator('#delete-set').click();
  await expect(page.locator('#ask-overlay-title')).toHaveText('Delete set 1 (<b>135</b> × 5)?');
  await expect(ask(page).locator('b')).toHaveCount(0);
});

test('nothing in the app leans on the browser\'s confirm(), prompt() or alert()', () => {
  for (const f of ['app.js', 'data.js', 'tips.js', 'programs.js', 'coach-text.js', 'config.js']) {
    const code = fs.readFileSync(path.join(__dirname, '..', 'js', f), 'utf8').replace(/^\s*\/\/.*$/gm, '');
    expect(code, f).not.toMatch(/\b(confirm|prompt|alert)\(/);
  }
});

for (const [width, theme] of [[320, 'light'], [360, 'dark'], [390, 'light']]) {
  test(`the pop-up fits at ${width} px in ${theme}, with thumb-sized buttons (layout)`, async ({ page }) => {
    await page.setViewportSize({ width, height: 640 });
    await seeded(page, { settings: Object.assign({}, PPL, { theme }) });
    await page.evaluate(() => FORGE.clearData());           // the one with three buttons
    await expect(ask(page)).toBeVisible();
    for (const id of ['#ask-overlay-title', '#ask-body', '#ask-first', '#ask-yes', '#ask-no']) {
      const b = await page.locator(id).boundingBox();
      expect(b.x, id).toBeGreaterThanOrEqual(0);
      expect(b.x + b.width, id).toBeLessThanOrEqual(width);
      expect(b.y, id).toBeGreaterThanOrEqual(0);
      expect(b.y + b.height, id).toBeLessThanOrEqual(640);
      if (/first|yes|no$/.test(id)) expect(b.height, id).toBeGreaterThanOrEqual(40);
    }
  });
}
