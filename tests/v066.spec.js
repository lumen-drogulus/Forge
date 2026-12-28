// v0.66: Change order on Home and grips in the workout, saved sets matched to
// their move and not to its place in the list, the List button, no emojis, and
// Appearance without Match phone.
const { test, expect } = require('./no-splash');
const { sayYes } = require('./ask');
const fs = require('fs');
const path = require('path');

const PPL = { bodyWeight: 190, bwSet: true, age: 45, workoutSize: 'light', weightUnit: 'lbs', sizeShift: 33, restPreset: 'short', program: { id: 'ph-ppl' } };
const FB3 = { program: { id: 'fb3', goal: 'general', days: 3, experience: 'new' } };
// Heavy Push, Light, as the program has it.
const PUSH = ['explosive-pushup', 'bb-flat-bench', 'bb-overhead-press', 'weighted-dips-a', 'cg-bench-press', 'back-extension', 'db-lateral-raise'];
const set = (w, r) => ({ weight: w, entered: w, reps: r, repsDisplay: String(r), display: `${w} × ${r}`, timestamp: Date.now() });

async function open(page, { settings = {}, ...keys } = {}) {
  await page.goto('/seed.html');
  await page.evaluate(x => {
    localStorage.clear();
    Object.keys(x).forEach(k => localStorage.setItem('forge_' + k, JSON.stringify(x[k])));
  }, { settings: Object.assign({}, PPL, settings), seenRelease: 'v9.99', lastBackup: new Date().toISOString(), ...keys });
  await page.goto('/index.html');
  await expect(page.locator('#splash')).toHaveCount(0, { timeout: 10000 });
}
const read = (page, k) => page.evaluate(k => JSON.parse(localStorage.getItem('forge_' + k)), k);
const live = async page => (await read(page, 'activeWorkout')).activeWorkoutLog.exercises;
const keysOf = (page, where) => page.locator(`.order-list[data-where="${where}"] .wo-item[data-key]`).evaluateAll(a => a.map(r => r.dataset.key));
const rowOf = (page, where, key) => page.locator(`.order-list[data-where="${where}"] .wo-item[data-key="${key}"]`);
// Up and Down, the way a tap on the grip gives them.
async function nudge(page, where, key, dir, times = 1) {
  if (where === 'live') await sort(page);
  const row = rowOf(page, where, key);
  if (await row.locator('.wo-nudge').count() === 0) await row.locator('.wo-grip').click();
  for (let i = 0; i < times; i++) await row.locator(`.wo-nudge[data-dir="${dir}"]`).click();
}
// v0.66.1: the workout list has its grips only after Change order is tapped.
async function sort(page) {
  if (await page.locator('.order-list[data-where="live"] .wo-grip').count() === 0) await page.locator('#order-start').click();
}
const start = page => page.evaluate(() => FORGE.startWorkout());
const homeNames = page => page.locator('.mt-name-text').allTextContents();
async function saveSet(page) {
  await page.locator('.save-set-btn').click();
  await page.evaluate(() => document.getElementById('pr-overlay').classList.remove('active'));
}

// ---- On Home: kept for that workout ----
test('Change order on Home is kept for that workout, survives a reload, and Reset order undoes it', async ({ page }) => {
  await open(page);
  await expect(page.locator('.dp-pair .dp-name')).toHaveText(['Change workout', 'Change order']);
  const before = await homeNames(page);
  await page.locator('.day-picker-btn', { hasText: 'Change order' }).click();
  await expect(page.locator('#info-panel .info-panel-title')).toHaveText('Change order');
  expect(await keysOf(page, 'day')).toEqual(PUSH);
  await expect(page.locator('#order-reset')).toBeDisabled();
  await nudge(page, 'day', 'db-lateral-raise', -1, 2);
  const now = ['explosive-pushup', 'bb-flat-bench', 'bb-overhead-press', 'weighted-dips-a', 'db-lateral-raise', 'cg-bench-press', 'back-extension'];
  expect(await keysOf(page, 'day')).toEqual(now);
  await expect(page.locator('#order-reset')).toBeEnabled();
  await page.locator('#order-done').click();
  const names = await homeNames(page);
  expect(names[4]).toBe(before[6]);
  // another workout is untouched
  await page.evaluate(() => FORGE.pickDay('pull-a'));
  await page.evaluate(() => FORGE.openOrderSheet());
  await expect(page.locator('#order-reset')).toBeDisabled();
  await page.evaluate(() => FORGE.dismissPanel());
  await page.reload();
  expect(await homeNames(page)).toEqual(names);
  await start(page);
  expect((await live(page)).map(e => e.id)).toEqual(now);
  await page.evaluate(() => FORGE.endWorkout());
  await sayYes(page);
  await page.evaluate(() => FORGE.openOrderSheet());
  await page.locator('#order-reset').click();
  expect(await keysOf(page, 'day')).toEqual(PUSH);
  expect(await read(page, 'dayOrder')).toEqual({});
  expect(await homeNames(page)).toEqual(before);
});

test('one order for all three sizes: a move the size hides keeps its place beside its neighbours', async ({ page }) => {
  await open(page);
  const all = await page.evaluate(() => FORGE_DATA.workouts['push-a'].exercises.map(e => e.id));
  await page.evaluate(() => FORGE.openOrderSheet());
  await nudge(page, 'day', 'cg-bench-press', -1, 3);            // to the front of the main lifts, in Light
  const want = all.filter(id => id !== 'cg-bench-press');
  want.splice(want.indexOf('bb-flat-bench'), 0, 'cg-bench-press');
  expect((await read(page, 'dayOrder'))['push-a']).toEqual(want);
  for (const size of ['light', 'normal', 'extended']) {
    await page.evaluate(s => { FORGE.setWorkoutSize(s); FORGE.openOrderSheet(); }, size);
    const tier = { light: 1, normal: 2, extended: 3 }[size];
    const has = await page.evaluate(t => FORGE_DATA.workouts['push-a'].exercises.filter(e => (e.tier || 1) <= t).map(e => e.id), tier);
    expect(await keysOf(page, 'day')).toEqual(want.filter(id => has.includes(id)));
  }
  // and a change made in Extended reads right in Light
  await nudge(page, 'day', 'incline-bb-press', 1, 2);
  await page.evaluate(() => { FORGE.setWorkoutSize('light'); FORGE.openOrderSheet(); });
  expect(await keysOf(page, 'day')).toEqual(['explosive-pushup', 'cg-bench-press', 'bb-flat-bench', 'bb-overhead-press', 'weighted-dips-a', 'back-extension', 'db-lateral-raise']);
});

test('an update that adds or drops a move keeps the rest of the order', async ({ page }) => {
  // saved before plank was on the day, and with a move that is gone since
  await open(page, { settings: { program: { id: 'ph-ppl' } }, dayOrder: { 'push-a': ['db-lateral-raise', 'gone-move', 'explosive-pushup', 'bb-flat-bench', 'bb-overhead-press', 'weighted-dips-a', 'back-extension'] } });
  await page.evaluate(() => FORGE.openOrderSheet());
  // Close-grip bench is the one it doesn't know: it goes in after dips, as in the program
  expect(await keysOf(page, 'day')).toEqual(['db-lateral-raise', 'explosive-pushup', 'bb-flat-bench', 'bb-overhead-press', 'weighted-dips-a', 'cg-bench-press', 'back-extension']);
});

test('a preset program: order kept, main lift note shown and gone again, and it never blocks', async ({ page }) => {
  await open(page, { settings: Object.assign({ workoutSize: 'normal' }, FB3) });
  await page.evaluate(() => FORGE.openOrderSheet());
  expect((await keysOf(page, 'day')).slice(0, 3)).toEqual(['bb-back-squat', 'db-bench-press', 'seated-cable-row']);
  await nudge(page, 'day', 'bb-back-squat', 1);                  // behind the other main lift: fine
  await expect(page.locator('.wo-item-note')).toHaveCount(0);
  await nudge(page, 'day', 'bb-back-squat', 1);                  // behind the row: say so, on the squat
  await expect(rowOf(page, 'day', 'bb-back-squat').locator('.wo-item-note')).toContainText('Main lift');
  await expect(page.locator('.wo-item-note')).toHaveCount(1);
  await page.locator('#order-done').click();
  await start(page);
  expect((await live(page)).map(e => e.id).slice(0, 3)).toEqual(['db-bench-press', 'seated-cable-row', 'bb-back-squat']);
  const notes = page.locator('.order-list[data-where="live"] .wo-item-note');
  await expect(notes).toHaveCount(0);                            // their own order isn't nagged about every time
  await nudge(page, 'live', 'bb-back-squat', 1);
  await expect(rowOf(page, 'live', 'bb-back-squat').locator('.wo-item-note')).toHaveCount(1);
  await nudge(page, 'live', 'bb-back-squat', -1, 3);
  await expect(notes).toHaveCount(0);
});

// ---- In a workout: today only, and nothing logged ever changes hands ----
test('sets, skips and added moves go with their move, and the order is for that day only', async ({ page }) => {
  await open(page);
  await start(page);
  await page.evaluate(() => FORGE.goToExercise(1));                 // Flat bench: two sets
  await page.locator('#weight-input').fill('185');
  await saveSet(page);
  await page.waitForTimeout(650);
  await saveSet(page);
  await page.evaluate(() => { FORGE.goToExercise(3); FORGE.skipExercise(); });      // dips skipped
  await page.evaluate(() => { FORGE.backToOverview(); FORGE.addExercise('plank'); });
  const sets = (await live(page))[1].sets;
  expect(sets.map(s => s.entered)).toEqual([185, 185]);

  await nudge(page, 'live', 'bb-flat-bench', 1, 4);
  await nudge(page, 'live', 'plank', -1, 5);
  await nudge(page, 'live', 'weighted-dips-a', -1, 2);
  const list = await live(page);
  expect(list.map(e => e.id)).toEqual(['explosive-pushup', 'weighted-dips-a', 'bb-overhead-press', 'plank', 'cg-bench-press', 'back-extension', 'bb-flat-bench', 'db-lateral-raise']);
  expect(list.filter(e => e.sets.length).map(e => [e.id, e.sets])).toEqual([['bb-flat-bench', sets]]);
  expect(list.filter(e => e.skipped).map(e => e.id)).toEqual(['weighted-dips-a']);
  expect(list.filter(e => e.added).map(e => e.id)).toEqual(['plank']);
  await expect(rowOf(page, 'live', 'weighted-dips-a')).toHaveClass(/skipped/);
  await page.locator('#order-done').click();
  await expect(rowOf(page, 'live', 'plank').locator('.wo-remove')).toHaveCount(1);
  await expect(page.locator('.wo-remove')).toHaveCount(1);

  // the row opens its own move, with its own sets, also after a reload
  await page.reload();
  await page.evaluate(() => FORGE.resumeWorkout());
  await rowOf(page, 'live', 'bb-flat-bench').locator('.wo-item-name').click();
  await expect(page.locator('.exercise-name')).toHaveText('Barbell Flat Bench Press');
  await expect(page.locator('.set-indicator.done')).toHaveCount(2);
  await saveSet(page);
  expect((await live(page))[6].sets.length).toBe(3);
  // Next goes down the new list, and past the skipped one
  for (const next of [/Lateral Raise/i, /Explosive/i, /OHP/]) {          // dips stays skipped
    await page.evaluate(() => FORGE.finishExercise());
    await expect(page.locator('.exercise-name')).toHaveText(next);
  }
  await page.evaluate(() => FORGE.endWorkout());
  await sayYes(page);
  const log = (await read(page, 'logs'))['push-a'][0];
  expect(log.exercises.map(e => e.id)).toEqual(list.map(e => e.id));
  expect(log.exercises.filter(e => e.sets.length).map(e => [e.id, e.name, e.sets.length])).toEqual([['bb-flat-bench', 'Barbell Flat Bench Press', 3]]);
  expect(log.exercises.filter(e => e.skipped).map(e => e.id)).toEqual(['weighted-dips-a']);
  expect(log.exercises.filter(e => e.added).map(e => e.id)).toEqual(['plank']);
  expect(log.exercises.some(e => 'key' in e)).toBe(false);
  expect(Object.keys(await read(page, 'prs'))).toEqual(['bb-flat-bench']);
  // the next one starts in the usual order
  await page.evaluate(() => { FORGE.finishAndGoHome(); FORGE.pickDay('push-a'); FORGE.startWorkout(); });
  expect((await live(page)).map(e => e.id)).toEqual(PUSH);
  expect(await read(page, 'dayOrder')).toBeNull();
  await page.evaluate(() => FORGE.goToExercise(1));
  await expect(page.locator('#weight-input')).toHaveValue('185');
});

test('a skipped move with sets in it, and an added one taken back after a move, stay straight', async ({ page }) => {
  await open(page);
  await start(page);
  await page.evaluate(() => { FORGE.addExercise('plank'); FORGE.addExercise('cardio-bike'); });
  await nudge(page, 'live', 'cardio-bike', -1, 8);
  await nudge(page, 'live', 'plank', -1, 4);
  await page.locator('#order-done').click();
  await rowOf(page, 'live', 'plank').locator('.wo-remove').click();
  expect((await live(page)).map(e => e.id)).toEqual(['cardio-bike'].concat(PUSH));
  await page.evaluate(() => FORGE.removeAdded(1));                   // a planned move can't be taken out
  expect((await live(page)).length).toBe(8);
  await page.evaluate(() => FORGE.goToExercise(2));
  await page.locator('#weight-input').fill('135');
  await saveSet(page);
  await page.evaluate(() => { FORGE.skipExercise(); FORGE.backToOverview(); });
  await nudge(page, 'live', 'bb-flat-bench', 1, 2);
  await page.evaluate(() => FORGE.endWorkout());
  await sayYes(page);
  const done = (await read(page, 'logs'))['push-a'][0].exercises.find(e => e.id === 'bb-flat-bench');
  expect(done.sets.length).toBe(1);
  expect(done.skipped).toBe(undefined);                             // it has a set, so it was done
});

test('a workout in progress when the phone updates: positions become marks on the moves', async ({ page }) => {
  // as v0.65 saved it: skipped by position, added as "the last two", no keys
  const t = Date.now() - 20 * 60000;
  const exercises = PUSH.map(id => ({ id, name: id, target: '5', sets: [], completed: false }))
    .concat([{ id: 'plank', name: 'Plank', target: '30-60s', sets: [], completed: false, added: true }, { id: 'db-curl', name: 'DB Curls', target: '8-12', sets: [set(30, 10)], completed: false }]);
  exercises[1].sets = [set(185, 5), set(185, 5)];
  exercises[1].completed = true;
  await open(page, { activeWorkout: { dayId: 'push-a', workoutPhase: 'exercise', currentExerciseIndex: 1, currentSetIndex: 2, skippedExercises: [0, 3], workoutStartTime: t,
    activeWorkoutLog: { dayId: 'push-a', slotId: 'push-a', size: 'light', rest: 'short', date: new Date(t).toISOString(), extras: ['plank', 'db-curl'], exercises } } });
  await page.evaluate(() => FORGE.resumeWorkout());
  await expect(page.locator('.exercise-name')).toHaveText('Barbell Flat Bench Press');
  await page.locator('.back-btn').click();
  await expect(page.locator('.wo-item.skipped')).toHaveCount(2);
  await expect(page.locator('.added-tag')).toHaveCount(2);
  await nudge(page, 'live', 'bb-flat-bench', 1, 3);
  await nudge(page, 'live', 'db-curl', -1, 7);
  await page.reload();
  const saved = await read(page, 'activeWorkout');
  expect(saved.skippedExercises).toBe(undefined);
  const list = saved.activeWorkoutLog.exercises;
  expect(list.map(e => e.id)).toEqual(['explosive-pushup', 'db-curl', 'bb-overhead-press', 'weighted-dips-a', 'cg-bench-press', 'bb-flat-bench', 'back-extension', 'db-lateral-raise', 'plank']);
  expect(list.filter(e => e.sets.length).map(e => [e.id, e.sets.length])).toEqual([['db-curl', 1], ['bb-flat-bench', 2]]);
  expect(list.filter(e => e.skipped).map(e => e.id)).toEqual(['explosive-pushup', 'weighted-dips-a']);
  expect(list.filter(e => e.added).map(e => e.id)).toEqual(['db-curl', 'plank']);
});

test('the same move twice in a day: each keeps its own sets and its own plan', async ({ page }) => {
  await open(page);
  await page.evaluate(() => {
    const w = FORGE_DATA.workouts['push-a'], bench = w.exercises.find(e => e.id === 'bb-flat-bench');
    w.exercises.push(Object.assign({}, bench, { sets: 2, reps: '15-20', role: 'accessory', tier: 1 }));
  });
  await page.evaluate(() => FORGE.openOrderSheet());
  await nudge(page, 'day', 'bb-flat-bench#2', -1, 7);               // the light one first of all
  await page.evaluate(() => FORGE.dismissPanel());
  await start(page);
  expect((await live(page)).slice(0, 3).map(e => [e.key, e.target])).toEqual([['bb-flat-bench#2', '15-20'], ['explosive-pushup', expect.any(String)], ['bb-flat-bench', '5']]);
  await page.evaluate(() => FORGE.goToExercise(0));
  await page.locator('#weight-input').fill('95');
  await saveSet(page);
  await page.evaluate(() => FORGE.backToOverview());
  await nudge(page, 'live', 'bb-flat-bench#2', 1, 3);
  const list = await live(page);
  expect(list.filter(e => e.id === 'bb-flat-bench').map(e => [e.key, e.sets.length])).toEqual([['bb-flat-bench', 0], ['bb-flat-bench#2', 1]]);
  await rowOf(page, 'live', 'bb-flat-bench#2').locator('.wo-item-name').click();
  await expect(page.locator('.exercise-params')).toContainText(/2\ssets\s· 15-\u2060?20\sreps/);
});

test('a number typed and not saved yet never turns up on another move', async ({ page }) => {
  await open(page);
  await start(page);
  await page.evaluate(() => FORGE.goToExercise(1));
  await page.locator('#weight-input').fill('205');
  await page.locator('.nav-item[data-tab="settings"]').click();      // keeps what is typed
  await page.evaluate(() => FORGE.backToOverview());
  await nudge(page, 'live', 'bb-overhead-press', -1);                // now second, where the bench was
  await page.evaluate(() => FORGE.goToExercise(1));
  await expect(page.locator('.exercise-name')).toHaveText(/OHP/);
  await expect(page.locator('#weight-input')).not.toHaveValue('205');
  // and it is still there when you go straight back to its own move
  await page.evaluate(() => FORGE.goToExercise(2));
  await page.locator('#weight-input').fill('210');
  await page.locator('.nav-item[data-tab="settings"]').click();
  await page.evaluate(() => FORGE.backToOverview());
  await nudge(page, 'live', 'bb-flat-bench', 1, 3);
  await rowOf(page, 'live', 'bb-flat-bench').locator('.wo-item-name').click();
  await expect(page.locator('#weight-input')).toHaveValue('210');
});

// ---- Without dragging ----
test('the grip works with a keyboard and a screen reader, and opening a row still works', async ({ page }) => {
  await open(page);
  await start(page);
  await sort(page);
  const grip = key => rowOf(page, 'live', key).locator('.wo-grip');
  await expect(grip('bb-flat-bench')).toHaveAttribute('aria-label', 'Change the order. Barbell Flat Bench Press, 2 of 7');
  await expect(page.locator('.wo-nudge')).toHaveCount(0);
  await grip('bb-flat-bench').click();
  await expect(page.locator('.workout-overview-list')).toBeVisible();      // a tap on the grip doesn't open the move
  await expect(grip('bb-flat-bench')).toHaveAttribute('aria-expanded', 'true');
  await expect(grip('bb-flat-bench')).toBeFocused();
  const down = rowOf(page, 'live', 'bb-flat-bench').locator('.wo-nudge[data-dir="1"]');
  await down.click();
  await expect(down).toBeFocused();                                        // so it can be tapped again
  await expect(page.locator('#sr-say')).toHaveText('Barbell Flat Bench Press, now 3 of 7');
  for (let i = 0; i < 4; i++) await down.click();
  await expect(down).toBeDisabled();
  await expect(rowOf(page, 'live', 'bb-flat-bench').locator('.wo-nudge[data-dir="-1"]')).toBeEnabled();
  await grip('bb-flat-bench').click();
  await expect(page.locator('.wo-nudge')).toHaveCount(0);
  await grip('bb-flat-bench').evaluate(g => { g.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true, cancelable: true })); });
  expect((await keysOf(page, 'live')).indexOf('bb-flat-bench')).toBe(5);
  await expect(grip('bb-flat-bench')).toBeFocused();
});

// ---- Dragging, in a real browser ----
async function finger(page, context) {
  const cdp = await context.newCDPSession(page);
  const send = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  return {
    async drag(from, dy, { hold = 0, end = true } = {}) {
      await send('touchStart', from.x, from.y);
      for (let i = 1; i <= 12; i++) { await send('touchMove', from.x, from.y + dy * i / 12); await page.waitForTimeout(16); }
      if (hold) await page.waitForTimeout(hold);
      if (end) await send('touchEnd');
      await page.waitForTimeout(60);
    },
    up: () => send('touchEnd')
  };
}
const middle = async loc => { const b = await loc.boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2, h: b.height }; };

for (const view of ['classic', 'ez']) {
  test(`${view}: a finger on the grip drags the row, and a finger on the row scrolls`, async ({ page, context }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await open(page, { settings: { workoutSize: 'extended', view } });
    await start(page);
    await sort(page);
    const f = await finger(page, context);
    const at = () => page.locator('#main-content').evaluate(m => m.scrollTop);
    const before = await keysOf(page, 'live');
    const row = await rowOf(page, 'live', before[1]).boundingBox();
    // down two rows: the list stays put while it happens
    await f.drag(await middle(rowOf(page, 'live', before[1]).locator('.wo-grip')), row.height * 2, { end: false });
    expect(await at()).toBe(0);
    await expect(page.locator('.wo-item.lifted')).toHaveCount(1);
    expect((await live(page)).map(e => e.key)).toEqual(before);     // nothing changes until it is let go
    await f.up();
    await expect(page.locator('.wo-item.lifted')).toHaveCount(0);
    const after = before.slice(); after.splice(3, 0, after.splice(1, 1)[0]);
    await expect.poll(() => keysOf(page, 'live')).toEqual(after);
    expect((await live(page)).map(e => e.key)).toEqual(after);
    await expect(page.locator('.workout-overview-list')).toBeVisible();   // it didn't open the move
    // and back up
    await f.drag(await middle(rowOf(page, 'live', before[1]).locator('.wo-grip')), -row.height * 2);
    await expect.poll(() => keysOf(page, 'live')).toEqual(before);
    // on the name it scrolls, as ever
    await f.drag(await middle(rowOf(page, 'live', before[5]).locator('.wo-item-name')), -160);
    await expect.poll(at).toBeGreaterThan(60);
    expect(await keysOf(page, 'live')).toEqual(before);
    // held near the bottom edge, the list scrolls along to the end
    await page.locator('#main-content').evaluate(m => { m.scrollTop = 0; });
    const box = await page.locator('#main-content').boundingBox();
    const g = await middle(rowOf(page, 'live', before[2]).locator('.wo-grip'));
    await f.drag(g, box.y + box.height - 12 - g.y, { hold: 1800 });
    await expect.poll(async () => (await keysOf(page, 'live')).indexOf(before[2])).toBe(before.length - 1);
  });

  test(`${view}: on Home's sheet a drag moves the row and never closes the sheet; a tap shows Up and Down`, async ({ page, context }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await open(page, { settings: Object.assign({ workoutSize: 'normal', view }, FB3) });
    await page.locator('.day-picker-btn', { hasText: 'Change order' }).click();
    await page.waitForTimeout(450);
    const f = await finger(page, context);
    const before = await keysOf(page, 'day');
    const h = (await rowOf(page, 'day', before[0]).boundingBox()).height;
    await f.drag(await middle(rowOf(page, 'day', before[0]).locator('.wo-grip')), h * 3);
    const after = before.slice(); after.splice(3, 0, after.splice(0, 1)[0]);
    await expect.poll(() => keysOf(page, 'day')).toEqual(after);
    await expect(page.locator('#info-panel')).toHaveClass(/open/);
    expect(await page.locator('#info-panel').evaluate(p => p.style.transform)).toBe('');
    await page.waitForTimeout(350);                                      // Chrome itself drops a tap in the first 0.1 s, later on a busy machine
    await rowOf(page, 'day', after[2]).locator('.wo-grip').tap();        // right after a drop: it counts
    await expect(page.locator('.wo-nudge')).toHaveCount(2);
    // a swipe down that starts on a name still closes it
    await f.drag(await middle(rowOf(page, 'day', after[1]).locator('.wo-item-name')), 260);
    await expect(page.locator('#info-panel')).not.toHaveClass(/open/);
    expect((await homeNames(page)).length).toBe(before.length);
  });
}

test('a mouse drag moves the row and opens nothing, and one the phone takes over changes nothing', async ({ page }) => {
  await open(page);
  await start(page);
  await sort(page);
  const before = await keysOf(page, 'live');
  const m = await middle(rowOf(page, 'live', before[2]).locator('.wo-grip'));
  const h = (await rowOf(page, 'live', before[2]).boundingBox()).height;
  await page.mouse.move(m.x, m.y); await page.mouse.down(); await page.mouse.move(m.x, m.y - h, { steps: 6 }); await page.mouse.up();
  const after = before.slice(); after.splice(1, 0, after.splice(2, 1)[0]);
  expect(await keysOf(page, 'live')).toEqual(after);
  await expect(page.locator('.workout-overview-list')).toBeVisible();
  await page.waitForTimeout(300);
  await page.mouse.move(m.x, m.y); await page.mouse.down(); await page.mouse.move(m.x, m.y + h, { steps: 6 });
  await page.locator('.wo-item.lifted .wo-grip').evaluate(g => g.dispatchEvent(new PointerEvent('pointercancel', { pointerId: 1, bubbles: true })));
  await page.mouse.up();
  expect(await keysOf(page, 'live')).toEqual(after);
  expect(await page.locator('.wo-item').evaluateAll(a => a.every(r => !r.style.transform))).toBe(true);
});

// ---- Backup ----
test('a backup carries the order, a restore brings it in, Undo takes it out, and a damaged one is turned away', async ({ page }, info) => {
  const kept = { 'push-a': ['db-lateral-raise'].concat(PUSH.slice(0, 6)) };
  await open(page, { dayOrder: kept });
  await page.locator('.nav-item[data-tab="settings"]').click();
  await page.locator('#settings-advanced > summary').click();
  const dl = page.waitForEvent('download');
  await page.locator('.action-btn', { hasText: 'Back up data' }).click();
  const file = info.outputPath('backup.json');
  await (await dl).saveAs(file);
  const data = JSON.parse(fs.readFileSync(file, 'utf8'));
  expect(data.dayOrder).toEqual(kept);

  await open(page);
  await page.locator('.nav-item[data-tab="settings"]').click();
  await page.setInputFiles('#import-file', file);
  await expect(page.locator('#ask-overlay')).toBeVisible();
  expect(await sayYes(page)).toContain('workout order');
  await expect(page.locator('#ask-overlay-title')).toHaveText('Data restored');
  await sayYes(page);
  expect((await homeNames(page))[0]).toMatch(/Lateral Raise/);
  await page.locator('.nav-item[data-tab="settings"]').click();
  await page.evaluate(() => FORGE.undoRestore());
  await sayYes(page);
  expect(await read(page, 'dayOrder')).toBeNull();
  await sayYes(page);

  const bad = info.outputPath('bad.json');
  fs.writeFileSync(bad, JSON.stringify(Object.assign({}, data, { dayOrder: { 'push-a': 'x' } })));
  await page.locator('.nav-item[data-tab="settings"]').click();
  await page.setInputFiles('#import-file', bad);
  await expect(page.locator('#ask-body')).toContainText('workout order is damaged');
});

test('a backup from a phone on Match phone: the look it has now, saved as Dark or Light, shown at once', async ({ page }, info) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await open(page, { settings: { theme: 'light' } });
  const look = () => page.evaluate(() => document.documentElement.getAttribute('data-theme') || 'dark');
  expect(await look()).toBe('light');
  const file = info.outputPath('old.json');
  fs.writeFileSync(file, JSON.stringify({ logs: {}, settings: Object.assign({}, PPL, { theme: 'system' }) }));
  await page.locator('.nav-item[data-tab="settings"]').click();
  await page.locator('#settings-advanced > summary').click();
  await page.setInputFiles('#import-file', file);
  await expect(page.locator('#ask-overlay')).toBeVisible();
  await sayYes(page);
  await sayYes(page);
  expect(await look()).toBe('dark');
  expect((await read(page, 'settings')).theme).toBe('dark');
  await page.evaluate(() => FORGE.undoRestore());
  await sayYes(page);
  expect(await look()).toBe('light');
});

// ---- List, emojis, Match phone ----
test('the way back says List on a move, on cardio and in the warm-up', async ({ page }) => {
  await open(page);
  await start(page);
  await page.evaluate(() => FORGE.addExercise('cardio-bike'));
  for (const [go, i] of [['goToExercise', 1], ['goToExercise', 7], ['goToWarmup']]) {
    await page.evaluate(([go, i]) => { FORGE[go](i); }, [go, i]);
    await expect(page.locator('.back-btn')).toHaveText(/^\s*List\s*$/);
    await page.locator('.back-btn').click();
    await expect(page.locator('.workout-overview-list')).toBeVisible();
  }
});

test('no emojis anywhere in the app: finishers and primers are words', async ({ page }) => {
  const root = path.join(__dirname, '..');
  const files = ['index.html', 'manifest.json', 'sw.js'].concat(fs.readdirSync(path.join(root, 'js')).map(f => 'js/' + f), fs.readdirSync(path.join(root, 'css')).map(f => 'css/' + f));
  for (const f of files) {
    const text = fs.readFileSync(path.join(root, f), 'utf8').replace(/\\u\{([0-9a-f]+)\}/gi, (m, h) => String.fromCodePoint(parseInt(h, 16))).replace(/\\u([0-9a-f]{4})/gi, (m, h) => String.fromCharCode(parseInt(h, 16)));
    expect([f, text.match(/\p{Emoji_Presentation}|\uFE0F/gu)]).toEqual([f, null]);
  }
  await open(page);
  await page.evaluate(() => { FORGE.pickDay('pull-a'); FORGE.startWorkout(); });
  const n = (await live(page)).length;
  await page.evaluate(i => FORGE.goToExercise(i), n - 2);
  await expect(page.locator('.up-next-name')).toHaveText('Dead HangsFinisher');
  await page.evaluate(i => { FORGE.goToExercise(i); FORGE.showInfo(); }, n - 1);
  await expect(page.locator('#info-panel .finisher-tag')).toHaveText('Finisher');
});

for (const colorScheme of ['dark', 'light']) {
  test(`a phone on Match phone keeps the look it has: ${colorScheme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await open(page, { settings: { theme: 'system' } });
    const look = () => page.evaluate(() => document.documentElement.getAttribute('data-theme') || 'dark');
    expect(await look()).toBe(colorScheme);
    expect((await read(page, 'settings')).theme).toBe(colorScheme);
    await page.locator('.nav-item[data-tab="settings"]').click();
    await expect(page.locator('#theme-pick button')).toHaveText(['Dark', 'Light']);
    await expect(page.locator('#theme-pick button[aria-pressed="true"]')).toHaveText(colorScheme === 'dark' ? 'Dark' : 'Light');
    // it stays when the phone changes later
    await page.emulateMedia({ colorScheme: colorScheme === 'dark' ? 'light' : 'dark' });
    await page.reload();
    expect(await look()).toBe(colorScheme);
  });
}
