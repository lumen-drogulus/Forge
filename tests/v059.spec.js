// v0.59: rest presets (backlog 42). Short is the timers FORGE always had,
// Recommended the bottom of the researched range for each kind of lift, Long
// the top. Kept apart from the session length, and short rest can't set off a
// false stall.
const { test, expect } = require('./no-splash');
const folder = require('./folder.js');

const DAY = 86400000;
const ago = n => new Date(Date.now() - n * DAY).toISOString();
const PPL = { bodyWeight: 190, workoutSize: 'normal', weightUnit: 'lbs', sizeShift: 33, program: { id: 'ph-ppl' } };
const on = rest => Object.assign({}, PPL, { restPreset: rest });
const set = (w, r) => ({ weight: w, entered: w, reps: r, repsDisplay: String(r), display: `${w} × ${r}`, timestamp: 1 });
const BENCH = ['bb-flat-bench', 'Barbell Flat Bench Press'];
const RAISE = ['db-lateral-raise', 'Dumbbell Lateral Raises'];
// [[daysAgo, target, weight, [reps, ...], rest?], ...], oldest first
function history(dayId, [id, name], sessions) {
  return { [dayId]: sessions.map(([n, target, w, reps, rest]) => Object.assign(
    { dayId, slotId: dayId, size: 'normal', date: ago(n), completedAt: ago(n), durationMin: 60,
      exercises: [{ id, name, completed: true, target, sets: reps.map(r => set(w, r)) }] }, rest ? { rest } : {})) };
}
async function seeded(page, { logs, settings } = {}) {
  await page.goto('/seed.html');
  await page.evaluate(([l, s]) => {
    localStorage.clear();
    if (l) localStorage.setItem('forge_logs', JSON.stringify(l));
    if (s) localStorage.setItem('forge_settings', JSON.stringify(s));
    localStorage.setItem('forge_seenRelease', JSON.stringify('v9.99'));
  }, [logs || null, settings === undefined ? PPL : settings]);
  await page.goto('/index.html');
  await expect(page.locator('#splash')).toHaveCount(0, { timeout: 10000 });
}
const read = (page, key) => page.evaluate(k => JSON.parse(localStorage.getItem('forge_' + k)), key);
const settingsTab = page => page.locator('.nav-item', { hasText: 'Settings' }).click();
const pick = (page, label) => page.locator('#rest-pick button', { hasText: label }).click();
async function open(page, dayId, name) {
  await page.evaluate(d => FORGE.pickDay(d), dayId);
  await page.locator('.start-btn').click();
  await page.locator('.start-confirm').click();
  await expect(page.locator('.workout-overview-list')).toBeVisible();
  await page.locator('.wo-item', { hasText: name }).click();
}
const secondsBy = (page, preset) => page.evaluate(p => {
  const out = {};
  Object.values(FORGE_DATA.workouts).forEach(w => w.exercises.forEach(e => { out[w.id + '/' + e.id] = [e.rest, restSeconds(e, p), restKind(e)]; }));
  return out;
}, preset);

test('a phone already in use stays on Short, and every timer is what it was', async ({ page }) => {
  await seeded(page);
  expect((await read(page, 'settings')).restPreset).toBe('short');
  for (const [own, now] of Object.values(await secondsBy(page, 'short'))) expect(now).toBe(own);
  await open(page, 'push-a', BENCH[1]);
  await expect(page.locator('#timer-display')).toHaveText('1:10');
  await expect(page.locator('#timer-badge')).toHaveText('Start 70 sec');
  await expect(page.locator('.exercise-params')).toContainText('Rest 70 sec');
});

test('a new phone starts on Recommended', async ({ page }) => {
  await seeded(page, { settings: null });
  await page.reload();   // closing the quiz and coming back doesn't make it a phone in use
  await expect(page.locator('#splash')).toHaveCount(0, { timeout: 10000 });
  await page.evaluate(() => FORGE.quizSkip());
  expect((await read(page, 'settings')).restPreset).toBe('recommended');
  await settingsTab(page);
  await folder(page, 'rest');
  await expect(page.locator('#rest-pick button.on')).toHaveText('Recommended');
});

test('Recommended and Long rest by the kind of lift, never less than Short', async ({ page }) => {
  await seeded(page);
  const rec = await secondsBy(page, 'recommended'), long = await secondsBy(page, 'long');
  for (const k of Object.keys(rec)) {
    expect(rec[k][1], k).toBeGreaterThanOrEqual(rec[k][0]);
    expect(long[k][1], k).toBeGreaterThan(rec[k][1]);
  }
  const both = k => [rec[k][1], long[k][1]];
  expect(both('push-a/bb-flat-bench')).toEqual([120, 300]);      // 5 reps
  expect(both('push-b/db-incline-press')).toEqual([90, 180]);    // 8-12
  expect(both('push-b/db-lateral-raise')).toEqual([60, 120]);
  expect(both('push-b/pike-pushup')).toEqual([60, 120]);         // a primer
  expect(both('cal-push/pushup')).toEqual([60, 120]);            // 12-20 reps
  expect(both('kb-full/kb-swings')).toEqual([90, 180]);          // 15 reps, but loaded
  expect(both('kb-full/kb-clean')).toEqual([90, 180]);           // 5 reps, but a kettlebell
});

test('every main and secondary lift is classed as a compound, every isolation as small', async ({ page }) => {
  await seeded(page);
  const wrong = await page.evaluate(() => {
    const bad = [];
    Object.values(FORGE_DATA.workouts).forEach(w => w.exercises.forEach(e => {
      if ((e.role === 'main' || e.role === 'secondary') && !REST_COMPOUND.has(e.id)) bad.push(e.id);
      if (MOVES[e.id].small === 'isolation' && REST_COMPOUND.has(e.id)) bad.push(e.id);
    }));
    return bad.concat([...REST_COMPOUND].filter(id => !MOVES[id]));
  });
  expect(wrong).toEqual([]);
});

test('Settings: three buttons save at once and leave the session length alone', async ({ page }, info) => {
  await seeded(page);
  await settingsTab(page);
  await folder(page, 'rest');
  await expect(page.locator('#rest-pick button')).toHaveText(['Short', 'Recommended', 'Long']);
  await expect(page.locator('#rest-pick button.on')).toHaveText('Short');
  for (const [label, val, text] of [['Recommended', 'recommended', '2 minutes on heavy lifts'], ['Long', 'long', '5 minutes on heavy lifts'], ['Short', 'short', '30 to 70 seconds']]) {
    await pick(page, label);
    await expect(page.locator('#rest-pick button.on')).toHaveText(label);
    await expect(page.locator('#rest-pick-help')).toContainText(text);
    const s = await read(page, 'settings');
    expect(s.restPreset).toBe(val);
    expect(s.workoutSize).toBe('normal');
  }
  // The row fits the narrowest phone.
  const box = await page.locator('#rest-pick').boundingBox();
  const last = await page.locator('#rest-pick button').last().boundingBox();
  expect(last.x + last.width).toBeLessThanOrEqual(box.x + box.width + 1);
  // ...and every word fits inside its own button.
  expect(await page.locator('#rest-pick button').evaluateAll(bs => bs.filter(b => {
    const r = document.createRange(); r.selectNodeContents(b);
    return r.getBoundingClientRect().width > b.clientWidth - 8;
  }).map(b => b.textContent))).toEqual([]);
  await page.locator('#rest-pick').scrollIntoViewIfNeeded();
  await page.screenshot({ path: info.outputPath('settings.png') });
});

test('the timer after a set, the screens and the day\u2019s minutes follow the preset', async ({ page }, info) => {
  await seeded(page);
  const minutes = async () => Number(/~(\d+) min/.exec(await page.locator('.ro-meta').first().textContent())[1]);
  await page.evaluate(() => FORGE.pickDay('push-a'));
  const short = await minutes();
  await settingsTab(page);
  await folder(page, 'rest');
  await pick(page, 'Long');
  await page.evaluate(() => FORGE.pickDay('push-a'));
  expect(await minutes()).toBeGreaterThan(short + 20);
  await open(page, 'push-a', BENCH[1]);
  await expect(page.locator('.exercise-params')).toContainText('Rest 5 min');
  await expect(page.locator('#timer-badge')).toHaveText('Start 5 min');
  await page.locator('#weight-input').fill('185');
  await page.locator('#reps-input').fill('5');
  await page.locator('button.save-set-btn', { hasText: 'Save set' }).click();
  await expect(page.locator('#rest-timer')).toHaveClass(/active/);
  await expect(page.locator('#timer-display')).toHaveText(/^(5:00|4:5\d)$/);
  await page.screenshot({ path: info.outputPath('timer.png') });
  expect((await read(page, 'activeWorkout')).activeWorkoutLog.rest).toBe('long');
  // Switching with sets already logged: the workout matches no single preset.
  await settingsTab(page);
  await folder(page, 'rest');
  await pick(page, 'Recommended');
  expect((await read(page, 'activeWorkout')).activeWorkoutLog.rest).toBe('mixed');
});

// v0.66.2: a stall is fewer reps two sessions in a row, so these go 19, 18, 17.
const flat = rest => [[7, [5, 5, 5, 4]], [5, [5, 5, 4, 4]], [2, [5, 4, 4, 4]]].map(([n, r]) => [n, '5', 185, r, rest]);

test('stall: on Short, a first set at the top of the range is short rest, not a stall', async ({ page }) => {
  await seeded(page, { logs: history('push-a', BENCH, flat()) });   // logs from before v0.59
  await open(page, 'push-a', BENCH[1]);
  await expect(page.locator('#weight-input')).toHaveValue('185');
  await expect(page.locator('#coach-overlay')).toHaveCount(0);
});

test('stall: on Short, a better first set is a gain even when the later sets fade', async ({ page }) => {
  await seeded(page, { logs: history('push-b', RAISE, [[7, '12-15', 20, [13, 13, 13, 13]], [5, '12-15', 20, [13, 13, 12, 12]], [2, '12-15', 20, [14, 12, 12, 12]]]) });
  await open(page, 'push-b', RAISE[1]);
  await expect(page.locator('#weight-input')).toHaveValue('20');
  await expect(page.locator('#coach-overlay')).not.toContainText('Rebuild');   // v0.66.2: steady in range, so a nudge up
});

test('stall: on Short, a first set stuck under the top is still a stall', async ({ page }) => {
  await seeded(page, { logs: history('push-a', BENCH, [[7, [4, 4, 4, 4]], [5, [4, 4, 4, 3]], [2, [4, 4, 3, 3]]].map(([n, r]) => [n, '5', 185, r, 'short'])), settings: on('short') });
  await open(page, 'push-a', BENCH[1]);
  await expect(page.locator('#coach-yes')).toContainText('Rebuild from 165 lb');
});

test('stall: with full rest sessions like these are a stall; switching rest starts the count over', async ({ page }) => {
  await seeded(page, { logs: history('push-a', BENCH, [[7, [5, 5, 4, 4]], [5, [5, 5, 4, 3]], [2, [5, 4, 4, 3]]].map(([n, r]) => [n, '5', 185, r, 'recommended'])), settings: on('recommended') });
  await open(page, 'push-a', BENCH[1]);
  await expect(page.locator('#coach-yes')).toContainText('Rebuild from 165 lb');
  const down = [[7, '5', 185, [4, 4, 4, 4], 'long'], [5, '5', 185, [4, 4, 4, 3], 'long'], [2, '5', 185, [4, 4, 3, 3], 'short']];
  for (const rest of ['short', 'long']) {
    await seeded(page, { logs: history('push-a', BENCH, down), settings: on(rest) });
    await open(page, 'push-a', BENCH[1]);
    await expect(page.locator('#coach-overlay')).toHaveCount(0);
  }
});
