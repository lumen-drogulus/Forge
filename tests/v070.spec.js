// v0.70: swap a move. From the workout screen, from a row on Home, or after a
// move was skipped twice; Just today or From now on; Undo; take one off the plan.
// What must never happen: a set or a record lost, or anything different for
// someone who doesn't swap.
// "(browser)" in a title: needs layout, focus or pictures.
const { test, expect } = require('./no-splash');
const { sayYes, sayNo, sayOK } = require('./ask');
const folder = require('./folder.js');
const fs = require('fs'), path = require('path');

const DAY = 86400000;
const ago = n => new Date(Date.now() - n * DAY).toISOString();
const PPL = { bodyWeight: 190, bwSet: true, age: 45, workoutSize: 'normal', weightUnit: 'lbs', sizeShift: 33, restPreset: 'recommended', program: { id: 'ph-ppl' } };
const ARNOLD = { program: { id: 'arnold', goal: 'general', days: 6 } };
const set = (w, r) => ({ weight: w, entered: w, reps: r, repsDisplay: String(r), display: `${w} × ${r}`, timestamp: 1 });
const move = (id, target, sets, extra) => Object.assign({ id, name: id, completed: sets.length > 0, target, sets }, extra);
const workout = (dayId, n, exercises, extra) => Object.assign({ dayId, slotId: dayId, size: 'normal', date: ago(n), completedAt: ago(n), durationMin: 60, rest: 'recommended', exercises }, extra);
// Records nothing here beats, so no celebration covers the buttons.
const PRS = Object.fromEntries(['bb-flat-bench', 'db-bench-press', 'machine-chest-press', 'bb-bent-row'].map(id => [id, { name: id, mode: 'weight', weight: 900, entered: 900, reps: 1, weightMode: 'free', date: ago(90), prVersion: 2, perHand: id === 'db-bench-press' }]));

const ready = async page => {
  await expect(page.locator('#splash')).toHaveCount(0, { timeout: 10000 });
  if (await page.locator('#welcome-go').count()) await page.locator('#welcome-go').click();
};
async function open(page, { settings, logs, keys } = {}) {
  await page.goto('/seed.html');
  await page.evaluate(([s, l, k]) => {
    localStorage.clear();
    const put = (n, v) => localStorage.setItem('forge_' + n, JSON.stringify(v));
    put('settings', s); put('logs', l); put('seenRelease', 'v9.99'); put('lastBackup', new Date().toISOString());
    Object.keys(k).forEach(n => put(n, k[n]));
  }, [Object.assign({}, PPL, settings), logs || {}, Object.assign({ prs: PRS }, keys)]);
  await page.goto('/index.html');
  await ready(page);
}
const again = async page => { await page.goto('/index.html'); await ready(page); };
const read = (page, key) => page.evaluate(k => JSON.parse(localStorage.getItem('forge_' + k)), key);
const live = async page => (await read(page, 'activeWorkout')).activeWorkoutLog.exercises;
const closed = page => expect(page.locator('#info-panel')).not.toHaveClass(/open/);
const start = (page, day, id) => page.evaluate(([d, id]) => {
  FORGE.pickDay(d); FORGE.startWorkout();
  const list = JSON.parse(localStorage.getItem('forge_activeWorkout')).activeWorkoutLog.exercises;
  FORGE.goToExercise(id ? list.findIndex(e => e.id === id) : 0);
}, [day, id]);
const home = (page, day) => page.evaluate(d => FORGE.pickDay(d), day);
const names = page => page.locator('.mt-row .mt-name-text').allTextContents();
const title = page => page.locator('.exercise-name');
const everyMove = async page => { await page.locator('#swap-all').click(); await page.evaluate(() => { document.getElementById('add-cat').value = ''; FORGE.swapFind(); }); };
async function pick(page, id, keep) {
  if (!(await page.locator(`.swap-row[data-id="${id}"]`).count())) { await everyMove(page); }
  await page.locator(`.swap-row[data-id="${id}"]`).click();
  await page.locator(keep ? '#swap-keep' : '#swap-today').click();
  await closed(page);
}
async function swap(page, id, keep) { await page.locator('#swap-btn').click(); await pick(page, id, keep); }
async function save(page, w, r) {
  if (w !== null) await page.fill('#weight-input', String(w));
  await page.fill('#reps-input', String(r));
  await page.locator('#main-content .save-set-btn').click();
}
const finish = page => page.evaluate(() => FORGE.completeWorkout());
const lastLog = async (page, day) => (await read(page, 'logs'))[day].slice(-1)[0];

// ---- The table behind it ----
const S = require('../js/swaps.js');
const load = files => new Function(files.map(f => fs.readFileSync(path.join(__dirname, '..', 'js', f), 'utf8')).join('\n') + '\n;return { MOVES, FIG_LIST, PROGRAMS };')();
const APP = load(['data.js', 'programs.js', 'figlist.js']);

test('every move has a family, a line of its own and a place on the picture sheet', () => {
  const ids = Object.keys(APP.MOVES).sort();
  expect(Object.keys(S.SWAP).sort()).toEqual(ids);
  expect([...S.SWAP_PICS.ids].sort()).toEqual(ids);
  ids.forEach(id => {
    expect(S.FAMILY[S.SWAP[id][0]], id).toBeTruthy();
    expect(S.SWAP[id][1], id).not.toMatch(/[\u2013\u2014]|easier|better|safe/i);
    expect(S.SWAP[id][1].length, id).toBeLessThanOrEqual(48);
  });
  Object.values(S.FAMILY).forEach(f => f.near.forEach(n => expect(S.FAMILY[n], n).toBeTruthy()));
  for (const b of 'mf') for (const t of ['dark', 'light']) for (const c of ['power', 'hyper', 'cal', 'core', 'kb'])
    expect(fs.existsSync(path.join(__dirname, '..', 'figs', `${S.SWAP_PICS.file}-${b}-${t}-${c}.webp`)), `${b} ${t} ${c}`).toBe(true);
});
test('the closest moves train the same thing, never the move itself or the same one twice', () => {
  Object.keys(APP.MOVES).forEach(id => {
    const list = S.swapsFor(id, APP.MOVES, [], false);
    expect(list.map(x => x.id)).not.toContain(id);
    expect(['weighted-pullup', 'pullup-bw'].filter(x => list.some(y => y.id === x)).length, id).toBeLessThan(2);
    list.forEach(x => expect([S.SWAP[id][0], ...S.FAMILY[S.SWAP[id][0]].near], `${id} to ${x.id}`).toContain(S.SWAP[x.id][0]));
  });
  expect(S.swapsFor('bb-curls', APP.MOVES, [], false).some(x => /tri/.test(S.SWAP[x.id][0]))).toBe(false);
  const calf = S.swapsFor('standing-calf-raise', APP.MOVES, [], false).map(x => x.id);
  expect(calf[0]).toBe('leg-press-calf-raise');
});

// ---- Nobody who doesn't swap sees a difference ----
for (const [name, settings, day] of [['PH-PPL', {}, 'push-a'], ['a preset', ARNOLD, 'arn-chest-back']]) {
  test(`${name}: with no swap, Home, the workout and what is saved are the program's own`, async ({ page }) => {
    await open(page, { settings });
    await home(page, day);
    const want = await page.evaluate(d => FORGE_DATA.workouts[d].exercises.filter(e => e.tier <= 2).map(e => [e.id, e.name, e.reps, e.sets]), day);
    expect(await names(page)).toEqual(want.map(x => x[1]));
    await start(page, day);
    const list = await live(page);
    expect(list.map(e => [e.id, e.target])).toEqual(want.map(x => [x[0], x[2]]));
    expect(list.every(e => !('swap' in e) && !('cut' in e))).toBe(true);
    expect(await read(page, 'swaps')).toBeNull();
    expect(await read(page, 'todaySwaps')).toBeNull();
  });
}
test('Swap is in Demo\u2019s place, and the video is still in Tips', async ({ page }) => {
  await open(page);
  await start(page, 'push-a', 'bb-flat-bench');
  expect((await page.locator('.exercise-actions .action-btn').allTextContents()).map(t => t.trim())).toEqual(['Tips', 'Swap', 'Note', 'Plates']);
  await page.evaluate(() => FORGE.showInfo());
  await expect(page.locator('#info-panel .info-panel-video-btn')).toBeVisible();
});

// ---- In a workout ----
test('Just today: the new move is in with the plan\u2019s sets, logs under its own name, and next time the plan is back', async ({ page }) => {
  await open(page);
  await start(page, 'push-a', 'bb-flat-bench');
  await page.locator('#swap-btn').click();
  await expect(page.locator('#info-panel')).toHaveClass(/power/);
  await expect(page.locator('.swap-row')).not.toHaveCount(0);
  await expect(page.locator('.swap-row').first()).toContainText('New to you');
  await page.locator('.swap-row[data-id="machine-chest-press"]').click();
  await expect(page.locator('.swap-facts')).toContainText('4 sets, 10-12 reps');
  await expect(page.locator('.swap-facts')).toContainText('Yours to set');
  await page.locator('#swap-today').click();
  await closed(page);
  await expect(title(page)).toHaveText('Machine Chest Press');
  await expect(page.locator('.exercise-params')).toContainText('4\u00a0sets');
  await expect(page.locator('#weight-input')).toHaveValue('');
  await expect(page.locator('#swap-line')).toContainText('In just for today, for Barbell Flat Bench Press');
  await save(page, 100, 10);
  await expect(page.locator('#swap-line')).toHaveCount(0);
  const e = (await live(page)).find(x => x.id === 'machine-chest-press');
  expect(e).toMatchObject({ key: 'bb-flat-bench', name: 'Machine Chest Press', swap: { slot: 'bb-flat-bench', from: 'bb-flat-bench' } });
  // A reload keeps the move, its set and its place.
  await again(page);
  await page.locator('.resume-card').click();
  await expect(title(page)).toHaveText('Machine Chest Press');
  await expect(page.locator('.set-indicator.done')).toHaveCount(1);
  await finish(page);
  const log = await lastLog(page, 'push-a');
  expect(log.exercises.map(x => x.id)).toContain('machine-chest-press');
  expect(log.exercises.map(x => x.id)).not.toContain('bb-flat-bench');
  await page.evaluate(() => FORGE.finishAndGoHome());
  await home(page, 'push-a');
  expect(await names(page)).toContain('Barbell Flat Bench Press');
  expect(await read(page, 'swaps')).toBeNull();
});

test('its last time is read at the reps it has today, not at the first place FORGE knows it from', async ({ page }) => {
  // Newest: 190 x 10 at the reps the slot asks for. Older: 185 at other reps.
  const logs = { 'arn-chest-back': [workout('arn-chest-back', 9, [move('machine-chest-press', '10-12', [set(185, 11), set(185, 11)])]), workout('arn-chest-back', 3, [move('machine-chest-press', '8-10', [set(190, 10), set(190, 9)])])] };
  await open(page, { settings: ARNOLD, logs });
  await start(page, 'arn-chest-back', 'bb-flat-bench');
  await page.locator('#swap-btn').click();
  await expect(page.locator('.swap-row[data-id="machine-chest-press"] .swap-last')).toHaveText('Your last time: 190 lb, 10, 9');
  await pick(page, 'machine-chest-press');
  await expect(page.locator('#weight-input')).toHaveValue('190');
  await expect(page.locator('.stat-value').first()).toHaveText('190 lb');
  expect((await live(page))[0].target).toBe('8-10');
});

test('the Primer keeps its tag and its place, and the new move doesn\u2019t bring words about another one', async ({ page }) => {
  await open(page);
  await start(page, 'push-a');
  await page.evaluate(() => FORGE.showInfo());
  await page.evaluate(() => FORGE.dismissPanel());
  await closed(page);
  await swap(page, 'pushup');
  await page.evaluate(() => FORGE.showInfo());
  await expect(page.locator('#info-panel .tip-role')).toHaveCount(0);
  await page.evaluate(() => { FORGE.dismissPanel(); FORGE.backToOverview(); });
  await expect(page.locator('.wo-item[data-key="explosive-pushup"] .wo-item-name')).toContainText('Primer');
  await expect(page.locator('.wo-item[data-key="explosive-pushup"] .swap-tag')).toHaveText('Swap');
});

test('halfway: the sets that were done stay on their move, the new one takes the rest', async ({ page }) => {
  await open(page);
  await start(page, 'push-a', 'bb-flat-bench');
  await save(page, 185, 5);
  await save(page, 185, 5);
  await page.locator('#swap-btn').click();
  await page.locator('.swap-row[data-id="db-bench-press"]').click();
  await expect(page.locator('.swap-facts')).toContainText('2 sets, 8-12 reps');
  await expect(page.locator('.swap-facts')).toContainText('2 sets, kept under Barbell Flat Bench Press');
  await page.locator('#swap-today').click();
  await closed(page);
  await expect(title(page)).toHaveText('Dumbbell Bench Press');
  await expect(page.locator('.set-indicator')).toHaveCount(2);
  let list = await live(page);
  const i = list.findIndex(e => e.id === 'bb-flat-bench');
  expect(list[i]).toMatchObject({ completed: true, cut: true });
  expect(list[i].sets.map(s => s.entered)).toEqual([185, 185]);
  expect(list[i + 1]).toMatchObject({ id: 'db-bench-press', swap: { slot: 'bb-flat-bench', from: 'bb-flat-bench', sets: 2 } });
  await page.evaluate(() => FORGE.backToOverview());
  await expect(page.locator('.wo-item[data-key="bb-flat-bench"] .wo-item-detail')).toHaveText('2 of 4 sets, then swapped');
  // Changing it once more before a set: still the two that are left.
  await page.evaluate(i => FORGE.goToExercise(i), i + 1);
  await swap(page, 'machine-chest-press');
  list = await live(page);
  expect(list.filter(e => ['bb-flat-bench', 'db-bench-press', 'machine-chest-press'].includes(e.id)).map(e => [e.id, e.sets.length, (e.swap || {}).sets])).toEqual([['bb-flat-bench', 2, undefined], ['machine-chest-press', 0, 2]]);
  // And back: the first one opens again with its sets.
  await swap(page, 'bb-flat-bench');
  await expect(title(page)).toHaveText('Barbell Flat Bench Press');
  await expect(page.locator('.set-indicator')).toHaveCount(4);
  await expect(page.locator('.set-indicator.done')).toHaveCount(2);
  list = await live(page);
  expect(list.filter(e => e.key.startsWith('bb-flat-bench'))).toHaveLength(1);
  expect(list[i]).toMatchObject({ completed: false });
  expect('cut' in list[i]).toBe(false);
});
test('halfway twice, then back: every set is still under the move it was done on', async ({ page }) => {
  await open(page);
  await start(page, 'push-a', 'bb-flat-bench');
  await save(page, 185, 5);
  await swap(page, 'db-bench-press');
  await save(page, 60, 10);
  await swap(page, 'machine-chest-press');
  await save(page, 120, 10);
  await swap(page, 'bb-flat-bench');
  await expect(page.locator('.set-indicator')).toHaveCount(2);   // 1 done before, 1 of the 4 left
  await save(page, 185, 5);
  await finish(page);
  const done = (await lastLog(page, 'push-a')).exercises.filter(e => e.sets.length).map(e => [e.id, e.sets.map(s => s.entered)]);
  expect(done).toEqual([['bb-flat-bench', [185, 185]], ['db-bench-press', [60]], ['machine-chest-press', [120]]]);
});
test('the only set of a half done move can be deleted, and nothing is left behind', async ({ page }) => {
  await open(page);
  await start(page, 'push-a', 'bb-flat-bench');
  await save(page, 185, 5);
  await swap(page, 'db-bench-press');
  await page.evaluate(() => { FORGE.goToExercise(1); FORGE.editSet(0); FORGE.deleteSet(); });
  await sayYes(page);
  const list = await live(page);
  expect(list.map(e => e.id)).not.toContain('bb-flat-bench');
  expect(list.map(e => e.id)).toContain('db-bench-press');
});

test('Undo puts back the move, and the plan with it', async ({ page }) => {
  await open(page, { keys: { swaps: { 'pull-a': { 'bb-curls': { id: 'db-curl', from: 'bb-curls' } } } } });
  await start(page, 'push-a', 'bb-flat-bench');
  await swap(page, 'machine-chest-press', true);
  expect(Object.keys(await read(page, 'swaps')).sort()).toEqual(['pull-a', 'push-a']);
  await page.locator('#swap-undo').click();
  await expect(title(page)).toHaveText('Barbell Flat Bench Press');
  expect(await read(page, 'swaps')).toEqual({ 'pull-a': { 'bb-curls': { id: 'db-curl', from: 'bb-curls' } } });
  // Halfway too, after the list was put in another order.
  await save(page, 185, 5);
  await swap(page, 'db-bench-press');
  await page.evaluate(() => { FORGE.backToOverview(); FORGE.sortWorkout(true); });
  await page.locator('.wo-item[data-key="bb-flat-bench>db-bench-press"] .wo-grip').click();
  await page.locator('.wo-item[data-key="bb-flat-bench>db-bench-press"] .wo-nudge[data-dir="1"]').click();
  await page.evaluate(() => { FORGE.sortWorkout(false); FORGE.goToExercise(3); });
  await page.locator('#swap-undo').click();
  await expect(title(page)).toHaveText('Barbell Flat Bench Press');
  await expect(page.locator('.set-indicator.done')).toHaveCount(1);
  const list = await live(page);
  expect(list).toHaveLength(9);
  expect(list.some(e => e.cut || e.id === 'db-bench-press')).toBe(false);
});

test('a move is in a workout once: what is in it can\u2019t be picked, and the one swapped out can be added again', async ({ page }) => {
  await open(page);
  await start(page, 'push-a', 'bb-flat-bench');
  await page.locator('#swap-btn').click();
  await everyMove(page);
  await expect(page.locator('.swap-row[data-id="incline-bb-press"]')).toBeDisabled();
  await page.locator('.swap-row[data-id="machine-chest-press"]').click();
  await page.locator('#swap-today').click();
  await closed(page);
  await page.evaluate(() => FORGE.addExercise('bb-flat-bench'));
  const list = await live(page);
  expect(new Set(list.map(e => e.key)).size).toBe(list.length);
  await expect(page.locator('.wo-item').last()).toContainText('Barbell Flat Bench Press');
  await expect(page.locator('.wo-item').nth(2)).toContainText('Machine Chest Press');
});
test('an added move can be swapped for today only', async ({ page }) => {
  await open(page);
  await start(page, 'push-a');
  await page.evaluate(() => { FORGE.addExercise('db-curl'); FORGE.goToExercise(9); });
  await page.locator('#swap-btn').click();
  await expect(page.locator('#swap-off')).toHaveCount(0);
  await page.locator('.swap-row[data-id="cable-curl"]').click();
  await expect(page.locator('#swap-keep')).toHaveCount(0);
  await page.locator('#swap-today').click();
  await expect(title(page)).toHaveText('Cable Curl');
  expect((await live(page))[9]).toMatchObject({ id: 'cable-curl', added: true });
});
test('an added move swapped halfway: what the sheet says is what you get, and you can go back', async ({ page }) => {
  await open(page);
  await start(page, 'push-a');
  await page.evaluate(() => { FORGE.addExercise('db-curl'); FORGE.goToExercise(9); });
  await save(page, 25, 10);
  await page.locator('#swap-btn').click();
  await page.locator('.swap-row[data-id="cable-curl"]').click();
  const says = await page.locator('.swap-facts dd').first().textContent();
  expect(says).toMatch(/^2 sets, /);
  await page.locator('#swap-today').click();
  await expect(page.locator('.set-indicator')).toHaveCount(2);
  let log = await live(page);
  expect(log[9]).toMatchObject({ id: 'db-curl', added: true, cut: true });
  expect(log[10]).toMatchObject({ id: 'cable-curl', added: true, swap: { from: 'db-curl', sets: 2 } });
  await page.locator('#swap-btn').click();
  await page.locator('.swap-row[data-id="db-curl"]').click();
  await page.locator('#swap-today').click();
  await expect(page.locator('.set-indicator')).toHaveCount(3);
  log = await live(page);
  expect(log.length).toBe(10);
  expect(log[9]).toMatchObject({ id: 'db-curl', added: true, completed: false });
  expect(log[9].cut).toBeUndefined();
  expect(log[9].sets.length).toBe(1);
});
test('Undo is gone once the half it goes back to was deleted, and the new move stays', async ({ page }) => {
  await open(page);
  await start(page, 'push-a', 'bb-flat-bench');
  await save(page, 185, 8);
  await swap(page, 'machine-chest-press');
  await expect(page.locator('#swap-undo')).toBeVisible();
  const n = (await live(page)).length;
  await page.evaluate(() => { const l = JSON.parse(localStorage.getItem('forge_activeWorkout')).activeWorkoutLog.exercises; FORGE.goToExercise(l.findIndex(e => e.cut)); FORGE.editSet(0); FORGE.deleteSet(); });
  await sayYes(page);
  await expect(page.locator('.wo-item')).toHaveCount(n);           // the warm-up and the moves
  await page.evaluate(() => { const l = JSON.parse(localStorage.getItem('forge_activeWorkout')).activeWorkoutLog.exercises; FORGE.goToExercise(l.findIndex(e => e.id === 'machine-chest-press')); });
  await expect(page.locator('#swap-undo')).toHaveCount(0);
  await page.evaluate(() => FORGE.undoSwap());
  const now = await live(page);
  expect(now.length).toBe(n - 1);
  expect(now.filter(e => e.id === 'machine-chest-press').length).toBe(1);
});
test('From now on looks at the plan, not at a Just today, and a move that comes back is never kept twice', async ({ page }) => {
  await open(page);
  await home(page, 'push-b');
  const row = '.mt-row[data-key="db-incline-press"]';
  expect(await page.locator(row).count()).toBe(1);
  await page.locator(row).click();
  await pick(page, 'machine-chest-press');                                    // just today
  await page.locator('.mt-row[data-key="cable-flyes"]').click();
  await everyMove(page);
  await page.locator('.swap-row[data-id="db-incline-press"]').click();
  await expect(page.locator('#swap-today')).toBeVisible();
  await expect(page.locator('#swap-keep')).toHaveCount(0);         // tomorrow it is back in its own place
  await page.evaluate(() => FORGE.dismissPanel());
  await closed(page);
  // Swapped away for good, its place taken, then put back: the second swap ends.
  await page.evaluate(() => localStorage.setItem('forge_swaps', JSON.stringify({ 'push-b': { 'db-incline-press': { id: 'machine-chest-press', from: 'db-incline-press' }, 'cable-flyes': { id: 'db-incline-press', from: 'cable-flyes' } } })));
  await page.evaluate(() => localStorage.removeItem('forge_todaySwaps'));
  await again(page);
  await page.locator('.nav-item[data-tab="settings"]').click();
  await folder(page, 'plan');
  await expect(page.locator('.swap-set')).toHaveCount(2);
  await page.evaluate(() => FORGE.putBackSwap('db-incline-press', 'machine-chest-press'));
  await expect(page.locator('.swap-set')).toHaveCount(0);
  await home(page, 'push-b');
  expect(await names(page)).toEqual(expect.arrayContaining(['Cable Flyes', 'Dumbbell Incline Press']));
});
test('the weight line reads the way the move is logged: body weight, less than it, and per hand', async ({ page }) => {
  const plus = (add, r) => ({ weight: 190 + add, reps: r, repsDisplay: String(r), bodyWeight: 190, added: add, mode: 'bw-plus', display: add ? `BW-${-add} \u00d7 ${r}` : `BW \u00d7 ${r}`, timestamp: 1 });
  await open(page, { logs: { 'pull-a': [workout('pull-a', 3, [move('weighted-pullup', '5-6', [plus(0, 6), plus(0, 5)]), move('farmer-carry', '40 sec', [{ weight: 60, entered: 60, reps: 0, secs: 40, perHand: true, display: '2\u00d760 \u00d7 40s', timestamp: 1 }])])] } });
  await start(page, 'pull-b');
  await page.evaluate(() => { const l = JSON.parse(localStorage.getItem('forge_activeWorkout')).activeWorkoutLog.exercises; FORGE.goToExercise(l.findIndex(e => /pull/.test(e.id))); FORGE.openSwap(); FORGE.swapAll(); });
  await page.evaluate(() => { document.getElementById('add-cat').value = ''; FORGE.swapFind(); });
  await page.locator('.swap-row[data-id="weighted-pullup"]').click();
  await expect(page.locator('.swap-facts')).toContainText('BW, like your last time');
  await page.evaluate(() => { FORGE.swapAll(); document.getElementById('add-cat').value = ''; FORGE.swapFind(); });
  await page.locator('.swap-row[data-id="farmer-carry"]').click();
  await expect(page.locator('.swap-facts')).toContainText('2\u00d760 lb, like your last time');   // a timed carry has no coach's plan
});
test('left halfway after one light set, the next time offers the old weight back', async ({ page }) => {
  const full = n => workout('push-b', n, [move('machine-chest-press', '8-12', [set(120, 10), set(120, 10), set(120, 9)])]);
  const half = workout('push-b', 3, [move('machine-chest-press', '8-12', [set(60, 10)], { cut: true, key: 'machine-chest-press' }), move('db-bench-press', '8-12', [set(50, 10), set(50, 10)], { swap: { slot: 'machine-chest-press', from: 'machine-chest-press', sets: 2 } })]);
  await open(page, { logs: { 'push-b': [full(17), full(10), half] }, keys: { swaps: { 'push-b': { 'db-incline-press': { id: 'machine-chest-press', from: 'db-incline-press' } } } } });
  await start(page, 'push-b', 'machine-chest-press');
  await expect(page.locator('#coach-overlay')).toContainText('120 lb');
});
test('a hold, a body weight move and a loaded one can stand in for each other', async ({ page }) => {
  await open(page);
  await start(page, 'pull-a', 'plank');
  await page.locator('#swap-btn').click();
  await page.locator('.swap-row[data-id="dead-bug"]').click();
  await expect(page.locator('.swap-kind')).toHaveText('This one counts reps, not time.');
  await page.locator('#swap-today').click();
  await expect(page.locator('#reps-input')).toBeVisible();
  await expect(page.locator('#stopwatch-widget')).toHaveCount(0);
  await page.evaluate(() => FORGE.goToExercise(1));
  await swap(page, 'pullup-bw');
  await expect(title(page)).toHaveText('BW Pull-Ups');
  await expect(page.locator('#reps-input')).toBeVisible();
});

// ---- From now on ----
test('From now on: every workout of the plan with that move, until it is undone in Settings', async ({ page }) => {
  await open(page);
  await start(page, 'push-a', 'back-extension');
  await page.locator('#swap-btn').click();
  await page.locator('.swap-row[data-id="superman"]').click();
  await expect(page.locator('.swap-note')).toHaveText('From now on means Heavy Push, Volume Push, Volume Pull and Volume Legs. You can undo it in Settings, under Plan.');
  await page.locator('#swap-keep').click();
  await closed(page);
  await expect(page.locator('#swap-line')).toContainText('In from now on, for Back Extension');
  await page.evaluate(() => FORGE.endWorkout());
  await sayYes(page);
  for (const d of ['push-a', 'push-b', 'legs-b']) { await home(page, d); expect(await names(page), d).toContain('Superman Hold'); expect(await names(page), d).not.toContain('Back Extension'); }
  await page.evaluate(() => FORGE.startWorkout());
  expect((await live(page)).find(e => e.id === 'superman')).toMatchObject({ key: 'back-extension', swap: { slot: 'back-extension', from: 'back-extension' } });
  await page.evaluate(() => FORGE.endWorkout());
  await sayYes(page);
  await page.click('.nav-item[data-tab="settings"]');
  await folder(page, 'plan');
  await expect(page.locator('.swap-set')).toHaveCount(1);
  await expect(page.locator('.swap-set')).toContainText('In for Back Extension');
  await expect(page.locator('.swap-set')).toContainText('Heavy Push, Volume Push, Volume Pull and Volume Legs');
  await page.locator('.swap-set .skip-btn').click();
  await expect(page.locator('.swap-set')).toHaveCount(0);
  await expect(page.locator('#set-plan')).toHaveAttribute('open', '');
  await home(page, 'push-b');
  expect(await names(page)).toContain('Back Extension');
  expect(await read(page, 'swaps')).toEqual({});
});
test('a day that already has the new move is left as it is, and the note says so', async ({ page }) => {
  await open(page);
  await start(page, 'push-a', 'db-lateral-raise');
  await page.locator('#swap-btn').click();
  await page.locator('.swap-row[data-id="cable-lateral-raise"]').click();
  await expect(page.locator('.swap-note')).toHaveText('From now on means Heavy Push. Volume Push already has it, so that one stays as it is. You can undo it in Settings, under Plan.');
  await page.locator('#swap-keep').click();
  expect(await read(page, 'swaps')).toEqual({ 'push-a': { 'db-lateral-raise': { id: 'cable-lateral-raise', from: 'db-lateral-raise' } } });
});
test('a longer size or an update that brings the same move ends the swap, never doubles it', async ({ page }) => {
  // Machine chest press is on Volume Push at the longest size only.
  await open(page, { keys: { swaps: { 'push-b': { 'db-incline-press': { id: 'machine-chest-press', from: 'db-incline-press' } } } } });
  await home(page, 'push-b');
  expect(await names(page)).toContain('Machine Chest Press');
  await page.evaluate(() => FORGE.setWorkoutSize('extended'));
  const long = await names(page);
  expect(long.filter(n => n === 'Machine Chest Press')).toHaveLength(1);
  expect(long).toContain('Dumbbell Incline Press');
  // An update put another move in the slot: `from` is no longer what is there.
  await open(page, { keys: { swaps: { 'push-a': { 'bb-flat-bench': { id: 'machine-chest-press', from: 'db-bench-press' }, 'gone-slot': { id: 'pushup', from: 'gone' }, 'bb-overhead-press': { id: 'no-such-move', from: 'bb-overhead-press' } } } } });
  await home(page, 'push-a');
  expect(await names(page)).toEqual(expect.arrayContaining(['Barbell Flat Bench Press', 'Standing Barbell OHP']));
  await page.click('.nav-item[data-tab="settings"]');
  await folder(page, 'plan');
  await expect(page.locator('.swap-set')).toHaveCount(0);
});
test('a preset: from now on, another plan and back again', async ({ page }) => {
  await open(page, { settings: ARNOLD });
  await start(page, 'arn-chest-back', 'cable-flyes');
  await swap(page, 'pec-deck', true);
  await page.evaluate(() => FORGE.endWorkout());
  await sayYes(page);
  await home(page, 'arn-chest-back');
  expect(await names(page)).toContain('Pec Deck');
  await page.evaluate(() => FORGE.pickProgram('ph-ppl'));
  if (await page.locator('#ask-yes').count()) await sayYes(page);
  await page.click('.nav-item[data-tab="settings"]');
  await folder(page, 'plan');
  await expect(page.locator('.swap-set')).toContainText('Chest & Back, Arnold Split');
  await home(page, 'arn-chest-back');
  expect(await names(page)).toContain('Pec Deck');
});

// ---- From Home ----
test('Home: a tap on a row swaps it for today, survives a reload and is over once a workout is finished', async ({ page }) => {
  await open(page);
  await home(page, 'push-a');
  await expect(page.locator('.swap-hint')).toHaveText('Tap a move to swap it.');
  await page.locator('.mt-row[data-key="bb-flat-bench"]').click();
  await pick(page, 'machine-chest-press');
  await expect(page.locator('.mt-row[data-key="bb-flat-bench"]')).toContainText('Machine Chest Press');
  await expect(page.locator('.mt-row[data-key="bb-flat-bench"] .ti-switch')).toHaveCount(1);
  await again(page);
  await home(page, 'push-a');
  await expect(page.locator('.mt-row[data-key="bb-flat-bench"]')).toContainText('Machine Chest Press');
  // One in another workout, today or from now on, leaves this one alone.
  await home(page, 'pull-a');
  await page.locator('.mt-row[data-key="bb-curls"]').click();
  await pick(page, 'db-curl');
  await page.locator('.mt-row[data-key="bb-curls"]').click();
  await pick(page, 'cable-curl', true);
  await expect(page.locator('.mt-row[data-key="bb-curls"]')).toContainText('Cable Curl');
  await home(page, 'push-a');
  await expect(page.locator('.mt-row[data-key="bb-flat-bench"]')).toContainText('Machine Chest Press');
  // Back to the plan's own: nothing is kept.
  await page.locator('.mt-row[data-key="bb-flat-bench"]').click();
  await pick(page, 'bb-flat-bench');
  await expect(page.locator('.mt-row[data-key="bb-flat-bench"]')).toContainText('Barbell Flat Bench Press');
  expect(await read(page, 'todaySwaps')).toBeNull();
  await page.locator('.mt-row[data-key="bb-flat-bench"]').click();
  await pick(page, 'machine-chest-press');
  await start(page, 'push-a', 'machine-chest-press');
  await save(page, 100, 10);
  await expect(page.locator('.mt-row')).toHaveCount(0);
  await finish(page);
  expect(await read(page, 'todaySwaps')).toBeNull();
  await page.evaluate(() => FORGE.finishAndGoHome());
  await home(page, 'push-a');
  await expect(page.locator('.mt-row[data-key="bb-flat-bench"]')).toContainText('Barbell Flat Bench Press');
});
test('Home: one from yesterday is over, and one kept from now on can be left out for a day', async ({ page }) => {
  await open(page, { keys: { swaps: { 'push-a': { 'bb-flat-bench': { id: 'machine-chest-press', from: 'bb-flat-bench' } } }, todaySwaps: { date: '2026-01-01', days: { 'push-a': { 'bb-overhead-press': { id: 'kb-press', from: 'bb-overhead-press' } } } } } });
  await home(page, 'push-a');
  await expect(page.locator('.mt-row[data-key="bb-overhead-press"]')).toContainText('Standing Barbell OHP');
  await page.locator('.mt-row[data-key="bb-flat-bench"]').click();
  await page.locator('.swap-row[data-id="bb-flat-bench"]').click();
  await expect(page.locator('#swap-today')).toContainText('Go back just today');
  await page.locator('#swap-today').click();
  await expect(page.locator('.mt-row[data-key="bb-flat-bench"]')).toContainText('Barbell Flat Bench Press');
  expect((await read(page, 'swaps'))['push-a']['bb-flat-bench'].id).toBe('machine-chest-press');
  await closed(page);
  await page.locator('.mt-row[data-key="bb-flat-bench"]').click();
  await pick(page, 'machine-chest-press');
  expect(await read(page, 'todaySwaps')).toBeNull();
  await expect(page.locator('.mt-row[data-key="bb-flat-bench"]')).toContainText('Machine Chest Press');
});
test('while a workout runs, Home\u2019s rows don\u2019t swap', async ({ page }) => {
  await open(page);
  await start(page, 'push-a');
  await page.click('.nav-item[data-tab="home"]');
  await expect(page.locator('.mt-row').first()).toBeVisible();
  await expect(page.locator('.mt-row[data-key]')).toHaveCount(0);
  await expect(page.locator('.swap-hint')).toHaveCount(0);
});
test('Change order goes with the slot: a swap keeps the place, and the order outlives the swap', async ({ page }) => {
  await open(page);
  await home(page, 'push-a');
  await page.locator('.mt-row[data-key="bb-flat-bench"]').click();
  await pick(page, 'machine-chest-press', true);
  await page.evaluate(() => FORGE.openOrderSheet());
  await page.locator('#info-panel .wo-item[data-key="bb-flat-bench"] .wo-grip').click();
  await page.locator('#info-panel .wo-nudge[data-dir="1"]').click();
  expect((await read(page, 'dayOrder'))['push-a'].slice(0, 3)).toEqual(['explosive-pushup', 'bb-overhead-press', 'bb-flat-bench']);
  await page.evaluate(() => FORGE.dismissPanel());
  await closed(page);
  expect((await names(page)).slice(0, 3)).toEqual(['Explosive Push-Ups', 'Standing Barbell OHP', 'Machine Chest Press']);
  await page.locator('.mt-row[data-key="bb-flat-bench"]').click();
  await pick(page, 'bb-flat-bench', true);
  expect((await names(page)).slice(0, 3)).toEqual(['Explosive Push-Ups', 'Standing Barbell OHP', 'Barbell Flat Bench Press']);
  expect(await read(page, 'swaps')).toEqual({});
});

// ---- Off the plan ----
test('Take it off my plan: asked first, gone from every workout with it, put back in Settings in its old place', async ({ page }) => {
  await open(page);
  await home(page, 'push-a');
  const before = await names(page), mins = await page.locator('.ro-meta').textContent();
  await page.locator('.mt-row[data-key="back-extension"]').click();
  await page.locator('#swap-off').click();
  expect(await sayNo(page)).toContain('It leaves Heavy Push, Volume Push, Volume Pull and Volume Legs.');
  expect(await read(page, 'swaps')).toBeNull();
  await page.locator('#swap-off').click();
  await sayYes(page);
  await closed(page);
  expect(await names(page)).toEqual(before.filter(n => n !== 'Back Extension'));
  expect(await page.locator('.ro-meta').textContent()).not.toBe(mins);
  // The order is changed while it is away: it still has a place to come back to.
  await page.evaluate(() => FORGE.openOrderSheet());
  await page.locator('#info-panel .wo-item[data-key="bb-flat-bench"] .wo-grip').click();
  await page.locator('#info-panel .wo-nudge[data-dir="1"]').click();
  await page.evaluate(() => FORGE.dismissPanel());
  await page.click('.nav-item[data-tab="settings"]');
  await folder(page, 'plan');
  await expect(page.locator('.swap-set')).toContainText('Taken off');
  await page.locator('.swap-set .skip-btn').click();
  await home(page, 'push-a');
  const after = await names(page);
  expect(after.indexOf('Back Extension')).toBe(before.indexOf('Back Extension'));
  expect(after).toHaveLength(before.length);
});
test('Take it off in a workout: its sets stay, and a workout is never left empty', async ({ page }) => {
  await open(page);
  await start(page, 'push-a', 'back-extension');
  await save(page, 25, 12);
  await page.locator('#swap-btn').click();
  await page.locator('#swap-off').click();
  await sayYes(page);
  expect((await live(page)).find(e => e.id === 'back-extension')).toMatchObject({ completed: true });
  await finish(page);
  expect((await lastLog(page, 'push-a')).exercises.find(e => e.id === 'back-extension').sets).toHaveLength(1);
  // Every other move of the shortest size is off already: the last one stays.
  const light = await page.evaluate(() => FORGE_DATA.workouts['arn-chest-back'].exercises.filter(e => e.tier === 1).map(e => e.id));
  const off = Object.fromEntries(light.slice(1).map(id => [id, { id: null, from: id }]));
  await open(page, { settings: ARNOLD, keys: { swaps: { 'arn-chest-back': off } } });
  await home(page, 'arn-chest-back');
  await page.locator(`.mt-row[data-key="${light[0]}"]`).click();
  await page.locator('#swap-off').click();
  await sayOK(page);
  expect((await read(page, 'swaps'))['arn-chest-back'][light[0]]).toBeUndefined();
  // Even with all of them off (an old backup, say) there is something to do.
  await open(page, { settings: ARNOLD, keys: { swaps: { 'arn-chest-back': Object.assign({ [light[0]]: { id: null, from: light[0] } }, off) } } });
  await page.evaluate(() => { FORGE.pickDay('arn-chest-back'); FORGE.setWorkoutSize('light'); });
  await expect(page.locator('.mt-row')).toHaveCount(light.length);
});

// ---- Skipped again ----
const skipped = (n, extra) => workout('push-a', n, [move('bb-overhead-press', '5', [set(95, 5)]), move('bb-flat-bench', '5', [], extra === undefined ? { skipped: true } : extra)]);
const skipBench = async page => { await start(page, 'push-a', 'bb-flat-bench'); await page.locator('.exercise-header .skip-btn').last().click(); };
test('the second skip in a row asks, the first doesn\u2019t, and a set in between starts the count again', async ({ page }) => {
  await open(page);
  await skipBench(page);
  await expect(page.locator('#skip-overlay')).toHaveCount(0);
  await open(page, { logs: { 'push-a': [skipped(10), workout('push-a', 6, [move('bb-flat-bench', '5', [set(185, 5)])])] } });
  await skipBench(page);
  await expect(page.locator('#skip-overlay')).toHaveCount(0);
  await open(page, { logs: { 'push-a': [skipped(5)] } });
  await skipBench(page);
  await expect(page.locator('#skip-overlay')).toContainText('Barbell Flat Bench Press has been skipped two Heavy Push workouts in a row');
  await page.locator('#skip-swap').click();
  await expect(page.locator('.swap-row').first()).toBeVisible();
  await pick(page, 'machine-chest-press');
  await expect(title(page)).toHaveText('Machine Chest Press');
});
test('a workout that only ended early takes three; Just skip it today is quiet for the next three workouts', async ({ page }) => {
  await open(page, { logs: { 'push-a': [skipped(5, {})] } });
  await skipBench(page);
  await expect(page.locator('#skip-overlay')).toHaveCount(0);
  await open(page, { logs: { 'push-a': [skipped(9, {}), skipped(5)] } });
  await skipBench(page);
  await page.locator('#skip-keep').click();
  await expect(title(page)).toHaveText('Standing Barbell OHP');
  await save(page, 95, 5);
  await finish(page);
  expect((await lastLog(page, 'push-a')).exercises.find(e => e.id === 'bb-flat-bench')).toMatchObject({ skipped: true, asked: true });
  const asked = skipped(20, { skipped: true, asked: true });
  await open(page, { logs: { 'push-a': [asked, skipped(15), skipped(10)] } });
  await skipBench(page);
  await expect(page.locator('#skip-overlay')).toHaveCount(0);
  await open(page, { logs: { 'push-a': [asked, skipped(15), skipped(10), skipped(5)] } });
  await skipBench(page);
  await expect(page.locator('#skip-overlay')).toHaveCount(1);
  await page.locator('#skip-off').click();
  await sayYes(page);
  expect((await live(page)).map(e => e.id)).not.toContain('bb-flat-bench');
  expect((await read(page, 'swaps'))['push-a']['bb-flat-bench']).toEqual({ id: null, from: 'bb-flat-bench' });
});

// ---- The recap ----
test('the recap never calls a move left halfway a step back, or the next full one a leap', async ({ page }) => {
  const full = n => workout('push-b', n, [move('cable-flyes', '12-15', [set(40, 12), set(40, 12), set(40, 12)])]);
  await open(page, { logs: { 'push-b': [full(8)] } });
  await start(page, 'push-b', 'cable-flyes');
  await save(page, 40, 12);
  await swap(page, 'pec-deck');
  await save(page, 90, 12);
  await finish(page);
  const row = page.locator('.rc-row', { hasText: 'Cable Flyes' });
  await expect(row.locator('.rc-added')).toHaveText('Swapped');
  await expect(row.locator('.rc-delta')).toHaveCount(0);
  await expect(page.locator('.rc-row', { hasText: 'Pec Deck' })).toContainText('first log');
  // Next time, the same three sets as the last whole one: level.
  const cut = workout('push-b', 4, [move('cable-flyes', '12-15', [set(40, 12)], { cut: true }), move('pec-deck', '12-15', [set(90, 12)], { swap: { slot: 'cable-flyes', from: 'cable-flyes', sets: 2 } })]);
  await open(page, { logs: { 'push-b': [full(8), cut] } });
  await start(page, 'push-b', 'cable-flyes');
  for (let i = 0; i < 3; i++) await save(page, 40, 12);
  await finish(page);
  await expect(page.locator('.rc-row', { hasText: 'Cable Flyes' }).locator('.rc-delta')).toHaveClass(/flat/);
});

// ---- Backup, restore, erase, two copies ----
const KEPT = { 'push-a': { 'bb-flat-bench': { id: 'machine-chest-press', from: 'bb-flat-bench' }, 'back-extension': { id: null, from: 'back-extension' } } };
async function backup(page, info) {
  await page.click('.nav-item[data-tab="settings"]');
  const dl = page.waitForEvent('download');
  await page.locator('#backup-btn').click();
  const file = info.outputPath('backup.json');
  await (await dl).saveAs(file);
  return file;
}
const restore = async (page, file) => { await page.click('.nav-item[data-tab="settings"]'); await page.setInputFiles('#import-file', file); };
test('swaps go along in a backup, a restore and its undo; an older backup leaves them alone', async ({ page }, info) => {
  await open(page, { keys: { swaps: KEPT } });
  const file = await backup(page, info);
  expect(JSON.parse(fs.readFileSync(file, 'utf8')).swaps).toEqual(KEPT);
  const mine = { 'pull-a': { 'bb-curls': { id: 'db-curl', from: 'bb-curls' } } };
  await open(page, { keys: { swaps: mine, todaySwaps: { date: '2026-01-01', days: {} } } });
  await restore(page, file);
  expect(await sayYes(page)).toContain('swapped exercises');
  await sayOK(page);
  expect(await read(page, 'swaps')).toEqual(KEPT);
  expect(await read(page, 'todaySwaps')).toBeNull();
  await home(page, 'push-a');
  expect(await names(page)).toContain('Machine Chest Press');
  await page.click('.nav-item[data-tab="settings"]');
  await page.locator('#undo-restore').click();
  await sayYes(page);
  await sayOK(page);
  expect(await read(page, 'swaps')).toEqual(mine);
  const old = JSON.parse(fs.readFileSync(file, 'utf8'));
  delete old.swaps;
  const older = info.outputPath('older.json');
  fs.writeFileSync(older, JSON.stringify(old));
  await restore(page, older);
  await sayYes(page);
  await sayOK(page);
  expect(await read(page, 'swaps')).toEqual(mine);
});
test('a backup with damaged swaps changes nothing', async ({ page }, info) => {
  await open(page, { keys: { swaps: KEPT } });
  for (const [i, bad] of [[], { 'push-a': 'x' }, { 'push-a': { a: { id: 5, from: 'a' } } }, { 'push-a': { a: { id: 'b' } } }].entries()) {
    const file = info.outputPath(`bad${i}.json`);
    fs.writeFileSync(file, JSON.stringify({ settings: PPL, swaps: bad }));
    await restore(page, file);
    expect(await sayOK(page)).toContain('swapped exercises are damaged');
    expect(await read(page, 'swaps')).toEqual(KEPT);
  }
});
test('Erase everything takes the swaps too', async ({ page }) => {
  await open(page, { keys: { swaps: KEPT } });
  await page.click('.nav-item[data-tab="settings"]');
  await page.evaluate(() => FORGE.clearData());
  await sayYes(page);
  await sayYes(page);
  expect(await read(page, 'swaps')).toBeNull();
});
test('saved swaps that can\u2019t be read never stop the app', async ({ page }) => {
  for (const bad of ['[]', '"x"', '{"push-a":"x"}', '{"push-a":{"bb-flat-bench":null}}', '{"no-day":{"a":{"id":"b","from":"a"}}}', '{broken']) {
    await open(page);
    await page.evaluate(v => { localStorage.setItem('forge_swaps', v); localStorage.setItem('forge_todaySwaps', v); }, bad);
    await again(page);
    if (await page.locator('#ask-overlay').count()) await sayOK(page);   // it says a part couldn't be read
    await home(page, 'push-a');
    expect(await names(page), bad).toContain('Barbell Flat Bench Press');
    await page.click('.nav-item[data-tab="settings"]');
    await folder(page, 'plan');
    await expect(page.locator('#your-swaps')).toHaveCount(1);
  }
});
test('copies: a swap made in one shows in the other when it is used again, and neither undoes the other\u2019s', async ({ page, context }) => {
  await open(page);
  const b = await context.newPage();
  await again(b);
  await home(page, 'push-a');
  await page.locator('.mt-row[data-key="bb-flat-bench"]').click();
  await pick(page, 'machine-chest-press', true);
  await b.evaluate(() => { window.__same = true; window.dispatchEvent(new Event('focus')); });
  await expect.poll(() => b.evaluate(() => window.__same === true).catch(() => true)).toBe(false);
  await ready(b);
  await home(b, 'push-a');
  expect(await names(b)).toContain('Machine Chest Press');
  // An Undo in one takes back only its own.
  await start(b, 'push-a', 'back-extension');
  await swap(b, 'superman', true);
  await b.evaluate(() => { const s = JSON.parse(localStorage.getItem('forge_swaps')); s['pull-a'] = { 'bb-curls': { id: 'db-curl', from: 'bb-curls' } }; localStorage.setItem('forge_swaps', JSON.stringify(s)); });
  await b.evaluate(() => FORGE.undoSwap());
  expect(await read(b, 'swaps')).toEqual({ 'push-a': { 'bb-flat-bench': { id: 'machine-chest-press', from: 'bb-flat-bench' } }, 'pull-a': { 'bb-curls': { id: 'db-curl', from: 'bb-curls' } } });
});

// ---- Every workout, every suggestion ----
test('every move of every workout: the sheet opens, and what it offers can be opened too', async ({ page }) => {
  test.setTimeout(120000);
  await open(page);
  const days = await page.evaluate(() => Object.keys(FORGE_DATA.workouts)), bad = [];
  for (const d of days) {
    await home(page, d);
    await closed(page);
    bad.push(...await page.evaluate(d => {
      const out = [], box = document.getElementById('info-panel-content');
      [...document.querySelectorAll('.mt-row[data-key]')].map(r => r.dataset.key).forEach(k => {
        FORGE.openSwap(k);
        const rows = [...box.querySelectorAll('.swap-row:not(.taken)')].map(r => r.dataset.id);
        if (!box.querySelector('#swap-all') || /undefined|NaN|null/.test(box.textContent)) out.push(d + ' ' + k);
        rows.forEach(id => {
          FORGE.pickSwap(id);
          if (!box.querySelector('#swap-today') || /undefined|NaN|null|\dea\b|ea\b reps/.test(box.textContent)) out.push(`${d} ${k} ${id}: ${box.textContent.replace(/\s+/g, ' ')}`);
          FORGE.swapBack();
        });
      });
      return out;
    }, d));
    await page.evaluate(() => FORGE.dismissPanel());
    await closed(page);
  }
  expect(bad).toEqual([]);
});

// ---- What only a browser can show ----
test('(browser) a double tap swaps once, and closing a sheet twice never leaves the app', async ({ page }) => {
  await open(page);
  await start(page, 'push-a', 'bb-flat-bench');
  const before = (await live(page)).length;
  await page.locator('#swap-btn').click();
  await page.locator('.swap-row[data-id="machine-chest-press"]').click();
  await page.evaluate(() => { const b = document.getElementById('swap-today'); b.click(); b.click(); });
  await closed(page);
  await expect(title(page)).toContainText('Machine Chest Press');
  const now = await live(page);
  expect([now.length, now.filter(e => e.id === 'machine-chest-press').length]).toEqual([before, 1]);
  await page.locator('#swap-btn').click();
  await page.evaluate(() => { FORGE.dismissPanel(); FORGE.dismissPanel(); FORGE.dismissPanel(); });
  await closed(page);
  await page.waitForTimeout(600);
  await expect(title(page)).toContainText('Machine Chest Press');
  await page.locator('#swap-btn').click();                        // and it opens and closes again
  await page.evaluate(() => FORGE.dismissPanel());
  await closed(page);
});
test('(browser) Home\u2019s rows are 44 px tall, take the keyboard, and the four buttons fit at 320', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  for (const view of ['classic', 'ez']) {
    await open(page, { settings: { view } });
    await home(page, 'push-a');
    const row = page.locator('.mt-row[data-key="bb-flat-bench"]');
    expect((await row.boundingBox()).height).toBeGreaterThanOrEqual(44);
    await row.focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('#swap-sheet')).toBeVisible();
    expect(await page.evaluate(() => { const p = document.getElementById('info-panel'); return p.scrollWidth - p.clientWidth; })).toBeLessThanOrEqual(0);
    await page.locator('.swap-row[data-id="machine-chest-press"]').click();
    expect(await page.evaluate(() => { const p = document.getElementById('info-panel'); return p.scrollWidth - p.clientWidth; })).toBeLessThanOrEqual(0);
    await page.evaluate(() => FORGE.dismissPanel());
    await closed(page);
    await start(page, 'push-a', 'bb-flat-bench');
    expect(await page.locator('.exercise-actions .action-btn').evaluateAll(b => b.filter(x => x.scrollWidth > x.clientWidth + 1).map(x => x.innerText))).toEqual([]);
  }
});
test('(browser) the pictures are the lifter\u2019s own figure in the day\u2019s color', async ({ page }) => {
  await open(page, { settings: { figure: 'female' } });
  const asked = [];
  page.on('request', r => { if (/swap-1/.test(r.url())) asked.push(r.url().replace(/^.*\/|\.webp$/g, '')); });
  await home(page, 'push-b');
  await page.locator('.mt-row[data-key="cable-flyes"]').click();
  await expect.poll(() => page.locator('.swap-pic').first().evaluate(e => getComputedStyle(e).backgroundImage)).toContain('blob:');
  expect(asked).toEqual(['swap-1-f-dark-hyper']);
  await page.locator('.swap-row').first().click();
  await expect(page.locator('#swap-fig video')).toHaveCount(1);
});
