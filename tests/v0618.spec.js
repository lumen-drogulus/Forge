// v0.61.8: five leftover fixes. FORGE's messages are its own pop-ups (the
// browser's alert() is blocked in every test, tests/no-splash.js), the recap
// counts a plain record on a move that has weighted sets too, a "max ea" move
// opens on 8 reps, Up next names the move you really go to, and the finish
// banner plays with Reduce Motion on.
const fs = require('fs');
const { test, expect } = require('./no-splash');
const { sayYes, sayNo, sayOK } = require('./ask');

const HOUR = 3600000, DAY = 24 * HOUR;
const iso = t => new Date(t).toISOString();
const PPL = { bodyWeight: 190, bwSet: true, workoutSize: 'light', weightUnit: 'lbs', sizeShift: 33, restPreset: 'short', program: { id: 'ph-ppl' } };
const mk = (w, r, t) => ({ weight: w, entered: w, reps: r, repsDisplay: String(r), display: `${w} × ${r}`, timestamp: t || 1 });
const plain = (r, t) => ({ weight: 190, entered: 0, reps: r, repsDisplay: String(r), display: `BW × ${r}`, timestamp: t || 1 });
const added = (a, r, t) => ({ weight: 190 + a, entered: a, reps: r, repsDisplay: String(r), display: `BW+${a} × ${r}`, timestamp: t || 1 });
const PUSH = ['explosive-pushup', 'Explosive Push-Ups'];
const BENCH = ['bb-flat-bench', 'Barbell Flat Bench Press'];
const move = ([id, name], sets) => ({ id, name, completed: true, sets });
const entry = (t, exercises) => ({ dayId: 'push-a', slotId: 'push-a', size: 'light', rest: 'short', date: iso(t - HOUR), completedAt: iso(t), durationMin: 60, exercises });
// The moves of Heavy Push on Light, as the app starts it.
const LIGHT = [PUSH, BENCH, ['bb-overhead-press', 'Standing Barbell OHP'], ['weighted-dips-a', 'Dips'],
  ['cg-bench-press', 'Close-Grip Bench Press'], ['back-extension', 'Back Extension'], ['db-lateral-raise', 'Dumbbell Lateral Raises']];
function live(startedAt, { sets = {}, done = [], skipped = [], at = 0, phase = 'overview' } = {}) {
  return { dayId: 'push-a', workoutPhase: phase, currentExerciseIndex: at, currentSetIndex: (sets[LIGHT[at][0]] || []).length, skippedExercises: skipped, workoutStartTime: startedAt,
    activeWorkoutLog: { dayId: 'push-a', slotId: 'push-a', size: 'light', rest: 'short', date: iso(startedAt),
      exercises: LIGHT.map(([id, name], i) => ({ id, name, target: i ? '5' : 'to failure', sets: sets[id] || [], completed: done.includes(i) })) } };
}

const read = (page, key) => page.evaluate(k => JSON.parse(localStorage.getItem('forge_' + k)), key);
const ask = page => page.locator('#ask-overlay');
async function seeded(page, raw) {
  await page.goto('/seed.html');
  await page.evaluate(r => {
    localStorage.clear();
    sessionStorage.clear();
    Object.keys(r).forEach(k => localStorage.setItem('forge_' + k, typeof r[k] === 'string' ? r[k] : JSON.stringify(r[k])));
  }, Object.assign({ settings: PPL, seenRelease: '"v9.99"' }, raw));
  await page.goto('/index.html');
  await expect(page.locator('#splash')).toHaveCount(0, { timeout: 10000 });
}
async function resume(page) {
  await page.locator('.resume-card').click();
  await expect(page.locator('.resume-card')).toHaveCount(0);
}
async function advanced(page) {
  await page.click('.nav-item[data-tab="settings"]');
  await page.locator('#settings-advanced > summary').click();
}
const fill = (page, key) => page.evaluate(k => {
  const orig = Storage.prototype.setItem;
  window.__full = true;
  Storage.prototype.setItem = function (name, v) {
    if (window.__full && name === k) throw new DOMException('full', 'QuotaExceededError');
    return orig.call(this, name, v);
  };
}, key);

// ---- 77: messages that alert() used to show ----
test('77: a workout that can\'t be saved says so, stays open, and saves once there is room', async ({ page }) => {
  await seeded(page, { activeWorkout: live(Date.now() - 600000, { sets: { [BENCH[0]]: [mk(135, 5, Date.now() - 60000)] } }) });
  await resume(page);
  await fill(page, 'forge_logs');
  await page.evaluate(() => FORGE.endWorkout());
  await sayYes(page);
  expect(await sayOK(page)).toBe('FORGE couldn\u2019t save this workout\nEverything you logged is still here. Free up some space on the phone, then finish the workout again.');
  await expect(ask(page)).toHaveCount(0);
  await expect(page.locator('.workout-overview-list')).toBeVisible();
  await page.evaluate(() => { window.__full = false; });
  await page.evaluate(() => FORGE.endWorkout());
  await sayYes(page);
  await expect(page.locator('.recap')).toBeVisible();
  expect((await read(page, 'logs'))['push-a']).toHaveLength(1);
});

test('77: at launch the unreadable-data message comes first, and What\'s new waits for its OK', async ({ page }) => {
  await seeded(page, { logs: '{"push-a": [broken', seenRelease: '"v0.61.7"' });
  await expect(ask(page)).toBeVisible();
  await expect(page.locator('#release-overlay')).toHaveCount(0);
  expect(await sayOK(page)).toContain('It kept a copy and set it aside.');
  await expect(page.locator('#release-overlay')).toBeVisible();
  await expect(ask(page)).toHaveCount(0);
});

test('77: at launch with no program saved, the quiz still opens after the message', async ({ page }) => {
  await page.goto('/seed.html');
  await page.evaluate(() => { localStorage.clear(); localStorage.setItem('forge_settings', '{broken'); });
  await page.goto('/index.html');
  await expect(ask(page)).toBeVisible({ timeout: 10000 });
  await expect(page.locator('#quiz-overlay')).toHaveCount(0);
  await ask(page).evaluate(el => { el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); });   // Back or Escape reads as OK
  await expect(ask(page)).toHaveCount(0);
  await expect(page.locator('#quiz-overlay, #release-overlay').first()).toBeVisible();
});

test('77: program and quiz buttons say why nothing changed during a workout', async ({ page }) => {
  await seeded(page, { activeWorkout: live(Date.now() - 600000) });
  await page.click('.nav-item[data-tab="settings"]');
  await page.evaluate(() => { FORGE.pickProgram('fb3'); });
  expect(await sayOK(page)).toBe('Workout in progress\nFinish or end it first, then try again.');
  await page.evaluate(() => { FORGE.retakeQuiz(); });
  expect(await sayOK(page)).toContain('Workout in progress');
  await expect(page.locator('#quiz-overlay')).toHaveCount(0);
  expect((await read(page, 'settings')).program.id).toBe('ph-ppl');
});

test('77: restore and undo say how they went, over the screen they lead to', async ({ page }, info) => {
  await seeded(page, {});
  const file = info.outputPath('b.json');
  fs.writeFileSync(file, JSON.stringify({ settings: Object.assign({}, PPL, { bodyWeight: 172 }) }));
  await advanced(page);
  await page.setInputFiles('#import-file', file);
  await sayYes(page);
  await expect(page.locator('.home-readout')).toBeVisible();   // Home is drawn, with the message on top
  expect(await sayOK(page)).toMatch(/^Data restored/);
  expect((await read(page, 'settings')).bodyWeight).toBe(172);
  await advanced(page);
  await page.locator('#undo-restore').click();
  await sayYes(page);
  expect(await sayOK(page)).toMatch(/^Done\n/);
  expect((await read(page, 'settings')).bodyWeight).toBe(190);
  // A file that isn't a backup at all.
  fs.writeFileSync(file, 'hello');
  await advanced(page);
  await page.setInputFiles('#import-file', file);
  expect(await sayOK(page)).toMatch(/^Could not read that file/);
});

test('77: a bad age, and nothing to clear today', async ({ page }) => {
  await seeded(page, {});
  await page.click('.nav-item[data-tab="settings"]');
  await page.fill('#settings-age', '7');
  await page.locator('button', { hasText: 'Save settings' }).click();
  expect(await sayOK(page)).toMatch(/^Check your age\nEnter \d+ to \d+, or leave it blank\.$/);
  await page.evaluate(() => FORGE.clearToday());
  expect(await sayOK(page)).toBe('Nothing logged today');
});

test('77: the sandbox says when it can\'t open, and nothing reloads', async ({ page }) => {
  await seeded(page, {});
  await fill(page, 'forge_sandbox');
  await page.evaluate(() => { window.__here = true; FORGE.seeAsNewUser(); });
  await sayYes(page);
  expect(await sayOK(page)).toBe('Could not open the practice copy on this device');
  await page.evaluate(() => { for (let i = 0; i < 5; i++) document.querySelector('.header-brand').click(); });
  await sayYes(page);
  expect(await sayOK(page)).toBe('Could not start the sandbox on this device');
  expect(await page.evaluate(() => window.__here)).toBe(true);
});

test('77: a message that comes while a question is open shows after the answer', async ({ page }, info) => {
  await seeded(page, {});
  const file = info.outputPath('bad.json');
  fs.writeFileSync(file, 'hello');
  await advanced(page);
  await page.evaluate(() => FORGE.seeAsNewUser());
  await page.setInputFiles('#import-file', file);
  await page.waitForTimeout(300);
  await expect(page.locator('#ask-overlay-title')).toHaveText('See FORGE as a new user?');
  await sayNo(page);
  expect(await sayOK(page)).toMatch(/^Could not read that file/);
  await expect(ask(page)).toHaveCount(0);
});

test('77: a workout left open for hours doesn\'t wipe the message; it asks after OK', async ({ page }) => {
  await seeded(page, { activeWorkout: live(Date.now() - 600000, { sets: { [BENCH[0]]: [mk(135, 5, Date.now() - 60000)] } }) });
  await resume(page);
  await fill(page, 'forge_logs');
  await page.evaluate(() => FORGE.endWorkout());
  await sayYes(page);
  await expect(ask(page)).toHaveAttribute('role', 'alertdialog');
  await page.evaluate(h => { const real = Date.now.bind(Date); Date.now = () => real() + 4 * h; FORGE.endWorkout(); }, HOUR);
  await expect(page.locator('#stale-overlay')).toHaveCount(0);
  expect(await sayOK(page)).toContain('couldn\u2019t save this workout');
  await expect(page.locator('#stale-overlay')).toBeVisible();
});

test('77: the longest message fits a 320 px phone (layout)', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await seeded(page, { logs: '{"push-a": [broken' });
  for (const id of ['#ask-overlay-title', '#ask-body', '#ask-yes']) {
    const b = await page.locator(id).boundingBox();
    expect(b.x, id).toBeGreaterThanOrEqual(0);
    expect(b.x + b.width, id).toBeLessThanOrEqual(320);
    expect(b.y, id).toBeGreaterThanOrEqual(0);
    expect(b.y + b.height, id).toBeLessThanOrEqual(568);
  }
});

// ---- 69: a plain record on a move that also has weighted sets ----
async function recapOf(page, past, now) {
  const t = Date.now();
  await seeded(page, {
    logs: { 'push-a': past.map((sets, i) => entry(t - (past.length - i) * 7 * DAY, [move(PUSH, sets)])) },
    activeWorkout: live(t - 600000, { sets: { [PUSH[0]]: now } })
  });
  await resume(page);
  await page.evaluate(() => FORGE.endWorkout());
  await sayYes(page);
  await expect(page.locator('.recap')).toBeVisible();
}
const T = () => Date.now() - 60000;

test('69: the recap counts and names a plain push-up record beside weighted history', async ({ page }) => {
  await recapOf(page, [[added(25, 8), plain(12)]], [plain(15, T())]);
  await expect(page.locator('.rc-prs .cs-v')).toHaveText('1');
  await expect(page.locator('#rc-banner')).toHaveClass(/\bpr\b/);
  const row = page.locator('#rc-banner .rc-prrow');
  await expect(row).toHaveCount(1);
  await expect(row.locator('.rc-prrow-v')).toHaveText('BW × 15');
  await expect(row.locator('.rc-prrow-gain')).toHaveText('+3 reps over BW × 12');
  const line = page.locator('.rc-row', { hasText: PUSH[1] });
  await expect(line.locator('.rc-pr')).toHaveCount(1);
  await expect(line.locator('.rc-now')).toHaveText('BW × 15');
});

test('69: both records in one workout count as two, a plain one beside a lighter weighted set names both sets', async ({ page }) => {
  await recapOf(page, [[added(25, 8), plain(12)]], [added(30, 8, T()), plain(13, T())]);
  await expect(page.locator('.rc-prs .cs-v')).toHaveText('2');
  await expect(page.locator('#rc-banner .rc-prrow-v')).toHaveText(['BW+30 × 8', 'BW × 13']);
  await expect(page.locator('#rc-banner .rc-prrow-gain').nth(1)).toHaveText('+1 rep over BW × 12');
  await expect(page.locator('.rc-row .rc-pr')).toHaveCount(1);

  await recapOf(page, [[added(25, 8), plain(12)]], [added(20, 8, T()), plain(14, T())]);
  await expect(page.locator('.rc-prs .cs-v')).toHaveText('1');
  await expect(page.locator('.rc-row .rc-now')).toHaveText('BW+20 × 8, BW × 14');
});

test('69: no record for fewer reps, a first plain set, or an incline set, and plain-only history counts once', async ({ page }) => {
  await recapOf(page, [[added(25, 8), plain(12)]], [plain(12, T())]);
  await expect(page.locator('.rc-prs .cs-v')).toHaveText('0');
  await recapOf(page, [[added(25, 8)]], [plain(30, T())]);
  await expect(page.locator('.rc-prs .cs-v')).toHaveText('0');
  await recapOf(page, [[added(25, 8), plain(12)]], [plain(10, T()), Object.assign(plain(20, T()), { incline: true })]);
  await expect(page.locator('.rc-prs .cs-v')).toHaveText('0');
  await recapOf(page, [[plain(12)]], [plain(15, T()), added(0, 16, T())]);
  await expect(page.locator('.rc-prs .cs-v')).toHaveText('1');
  await expect(page.locator('#rc-banner .rc-prrow')).toHaveCount(1);
});

// ---- 70: "max ea" opened on 0 ----
test('70: Assisted Pistol Squats on Calisthenics Legs open on 8 reps, and a typed 0 still saves', async ({ page }) => {
  await seeded(page, {});
  await page.evaluate(() => FORGE.pickDay('cal-legs'));
  await page.locator('#main-content .size-btn', { hasText: 'Extended' }).click();
  await page.locator('.start-btn').click();
  await page.locator('.start-confirm').click();
  await page.locator('.wo-item', { hasText: 'Assisted Pistol' }).first().click();
  await expect(page.locator('#reps-input')).toHaveValue('8');
  await page.locator('#reps-input').fill('0');
  await page.locator('button.save-set-btn', { hasText: 'Save set' }).click();
  await expect(page.locator('.set-indicator.done')).toHaveCount(1);
  const sets = (await read(page, 'activeWorkout')).activeWorkoutLog.exercises.find(e => e.id === 'assisted-pistol-squat').sets;
  expect(sets.map(s => s.reps)).toEqual([0]);
});

// ---- 71: Up next ----
test('71: Up next names the move Skip and Finish go to', async ({ page }) => {
  const next = page.locator('.up-next-name');
  // On Bench (1), with OHP (2) skipped and Dips (3) finished.
  await seeded(page, { activeWorkout: live(Date.now() - 600000, { skipped: [2], done: [0, 3], at: 1, phase: 'exercise' }) });
  await resume(page);
  await expect(page.locator('.exercise-name')).toHaveText(BENCH[1]);
  await expect(next).toHaveText('Close-Grip Bench Press');
  await page.locator('.skip-btn', { hasText: 'Skip' }).click();
  await expect(page.locator('.exercise-name')).toHaveText('Close-Grip Bench Press');
  await expect(next).toHaveText('Back Extension');
});

test('71: the last move points back to an earlier one still open, and names nothing when none is', async ({ page }) => {
  await seeded(page, { activeWorkout: live(Date.now() - 600000, { done: [0, 2, 3, 4, 5], at: 6, phase: 'exercise' }) });
  await resume(page);
  await expect(page.locator('.up-next-name')).toHaveText(BENCH[1]);
  await seeded(page, { activeWorkout: live(Date.now() - 600000, { done: [0, 3, 4, 5], skipped: [2, 6], at: 1, phase: 'exercise' }) });
  await resume(page);
  await expect(page.locator('.exercise-name')).toHaveText(BENCH[1]);
  await expect(page.locator('.up-next-preview')).toHaveCount(0);
});

// ---- 65: the finish banner with Reduce Motion on ----
for (const pr of [false, true]) {
  test(`65: Reduce Motion on, the finish banner plays${pr ? ' the hammer strike on a record' : ''}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.addInitScript(() => {
      window.__fx = [];
      const a = Element.prototype.animate;
      Element.prototype.animate = function () { window.__fx.push(this.getAttribute('class') || ''); return a.apply(this, arguments); };
      const g = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function () { window.__fx.push('canvas ' + this.id); return g.apply(this, arguments); };
    });
    await recapOf(page, [[plain(12)]], [plain(pr ? 15 : 12, T())]);
    await expect(page.locator('#rc-banner')).toHaveClass(pr ? /\bpr\b/ : /rc-banner/);
    const seen = () => page.evaluate(() => window.__fx);
    await expect.poll(seen).toContain('rc-title');
    if (pr) { await expect.poll(seen).toContain('fx-swing'); await expect.poll(seen).toContain('canvas rc-sparks'); }
    else await expect.poll(seen).toContain('rc-stat');
  });
}
