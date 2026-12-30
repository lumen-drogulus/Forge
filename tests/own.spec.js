// Your own moves (backlog 139): add one FORGE doesn't have, log it any of nine
// ways, today or every time, swap it in, change it, take it away.
// What must never happen: a set lost or read as something else (40 lb as 40
// seconds, 40 yards as 40 reps), anything a file or a name brings in ending up
// as markup, or anything different for someone with no moves of their own.
// "(browser)" in a title: needs layout, focus or pictures.
const { test, expect } = require('./no-splash');
const { sayYes, sayOK } = require('./ask');
const folder = require('./folder.js');
const { wear, same } = require('./two-views.js');
const fs = require('fs'), path = require('path');
const O = require('../js/own.js');

const DAY = 86400000;
const ago = n => new Date(Date.now() - n * DAY).toISOString();
const PPL = { bodyWeight: 190, bwSet: true, age: 45, workoutSize: 'normal', weightUnit: 'lbs', sizeShift: 33, restPreset: 'recommended', program: { id: 'ph-ppl' } };
const ARNOLD = { program: { id: 'arnold', goal: 'general', days: 6 } };
const own = (id, more) => Object.assign({ id, name: 'Belt Squat', way: 'weight', cat: 'quads', load: 'machine', each: '', big: false, sets: 3, lo: 8, hi: 12, far: 36.576, long: false, boxes: { dist: true, incline: false, speed: false, level: true }, video: '', days: [] }, more);
const set = (w, r) => ({ weight: w, entered: w, reps: r, repsDisplay: String(r), display: `${w} × ${r}`, timestamp: 1 });
const far = (m, secs, w) => ({ weight: w || 0, entered: w || null, reps: '', repsDisplay: '', far: m, long: false, ...(secs ? { secs } : {}), display: `${w ? w + ' · ' : ''}${Math.round(m / 0.9144)} yd${secs ? ` · ${secs}s` : ''}`, timestamp: 1 });
const move = (id, target, sets, name) => ({ id, name: name || id, completed: true, target, sets });
const workout = (dayId, n, exercises) => ({ dayId, slotId: dayId, size: 'normal', date: ago(n), completedAt: ago(n), durationMin: 60, rest: 'recommended', exercises });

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
  }, [Object.assign({}, PPL, settings), logs || {}, keys || {}]);
  await page.goto('/index.html');
  await ready(page);
}
const again = async page => { await page.goto('/index.html'); await ready(page); };
const read = (page, key) => page.evaluate(k => JSON.parse(localStorage.getItem('forge_' + k)), key);
const live = async page => (await read(page, 'activeWorkout')).activeWorkoutLog.exercises;
const closed = page => expect(page.locator('#info-panel')).not.toHaveClass(/open/);
const start = (page, day) => page.evaluate(d => { FORGE.pickDay(d); FORGE.startWorkout(); }, day || 'push-a');
const goTo = (page, id) => page.evaluate(id => FORGE.goToExercise(JSON.parse(localStorage.getItem('forge_activeWorkout')).activeWorkoutLog.exercises.findIndex(e => e.id === id)), id);
const rows = page => page.locator('.workout-overview-list .wo-item-name').allTextContents();
const homeRows = (page, day) => page.evaluate(d => { FORGE.pickDay(d); return [...document.querySelectorAll('.mt-row .mt-name-text')].map(e => e.textContent); }, day);
const form = async (page, name) => { await page.evaluate(() => FORGE.openAddSheet()); await page.locator('#own-start').click(); await page.fill('#own-name', name); };
// Adds one from the form, with parts of it set by hand. Hands back its id.
async function add(page, name, parts, keep) {
  await form(page, name);
  await page.evaluate(p => p.forEach(([k, v]) => FORGE.ownSet(k, v)), Object.entries(parts || {}));
  await page.locator(keep ? '#own-keep' : '#own-today').click();
  await closed(page);
  return Object.values(await read(page, 'ownMoves')).find(o => o.name === name).id;
}
const saveSet = page => page.locator('#main-content .save-set-btn').click();
const tile = (page, i) => page.locator('.set-indicator .si-data').nth(i || 0);
const finish = page => page.evaluate(() => FORGE.completeWorkout());
const flat = t => t.replace(/\u2060/g, '').replace(/[\s\u00a0]+/g, ' ').trim();
const text = async (page, sel) => flat(await page.locator(sel).first().textContent());

// ---- The rules, with no screen ----
const load = files => new Function(files.map(f => fs.readFileSync(path.join(__dirname, '..', 'js', f), 'utf8')).join('\n') + '\n;return { MOVES, PROGRAMS };')();
const APP = load(['data.js', 'programs.js']);

test('a name can\u2019t bring markup in, and stays inside 40 characters', () => {
  expect(O.ownClean('  <b onclick="x">Row</b>\n\\ `two`  ')).toBe('b onclick=xRow/b two');
  expect([...O.ownClean('\u{1F600}'.repeat(60))]).toHaveLength(40);
  expect(O.ownClean('Smith\u2019s row & "press"')).toBe('Smith\u2019s row & press');
});
test('whatever a file holds, a move comes out whole or not at all', () => {
  expect(O.ownTidy(null, 'own-a')).toBeNull();
  expect(O.ownTidy({ name: 'Row' }, 'bb-bent-row')).toBeNull();
  expect(O.ownTidy({ name: ' <> ' }, 'own-a')).toBeNull();
  // the import of another app's history knows a name and a way, no more
  expect(O.ownTidy({ name: 'Zercher Squat', way: 'weight' }, 'own-a')).toMatchObject({ way: 'weight', sets: 3, lo: 8, hi: 12, load: 'other', each: '', days: [] });
  const bad = O.ownTidy({ name: 'X', way: 'magic', cat: '<i>', load: 7, each: 'arm', sets: 1e9, lo: -4, hi: 'a', far: NaN, boxes: 3, video: 'javascript:alert(1)', days: ['push-a', 5, '"><b>', 'push-a'], off: 'yes' }, 'own-a');
  expect(bad).toMatchObject({ way: 'weight', cat: '', load: 'other', each: '', sets: 10, lo: 8, hi: 12, video: '', days: ['push-a'] });
  expect('off' in bad).toBe(false);
});
test('a video link is a web address or nothing', () => {
  expect(O.ownLink('youtu.be/abc?t=4')).toBe('https://youtu.be/abc?t=4');
  expect(O.ownLink('https://www.youtube.com/watch?v=a&b=c')).toBe('https://www.youtube.com/watch?v=a&b=c');
  for (const x of ['javascript:alert(1)', 'data:text/html,x', 'https://a.b/"onload=', "https://a.b/');alert(1)//", 'hello', '']) expect(O.ownLink(x), x).toBe('');
});
test('distances: yards and meters are one goal, and reps are never a distance', () => {
  expect(O.farGoal('40 yd').m).toBeCloseTo(36.576);
  expect(O.farGoal('1.5 km')).toEqual({ m: 1500, long: true });
  for (const x of ['8-12', '30-60s', '-', '40', '', null, undefined, '10 min']) expect(O.farGoal(x), String(x)).toBeNull();
  expect(O.farWords(36.576, false, true)).toBe('37 m');
  // none of FORGE's own goals reads as one
  Object.values(APP.PROGRAMS).forEach(p => Object.values(p.days).forEach(d => (d.slots || d.exercises || []).forEach(s => [].concat(s.reps || []).forEach(r => expect(O.farGoal(r)).toBeNull()))));
});
test('FORGE\u2019s own moves are found under the names lifters use, and strangers aren\u2019t', () => {
  const list = Object.entries(APP.MOVES).map(([id, m]) => ({ id, name: m.name, fullName: m.fullName }));
  const top = n => (O.ownMatches(n, list)[0] || {}).name;
  expect(top('DB hammer curl')).toMatch(/Hammer Curl/);
  expect(top('dumbell bench press')).toMatch(/Dumbbell.*Bench Press/);
  expect(top('Pushups')).toMatch(/Push-?Up/i);
  for (const n of ['Belt Squat', 'Tire Flip', 'Jefferson Curl', 'Sled Push']) expect(O.ownMatches(n, list).filter(x => x.same), n).toEqual([]);
});
test('a move that is gone can be made again from its sets, the way it was logged', () => {
  const back = (sets, target) => O.ownFromLog('own-a', [{ name: 'Old name', target: '1', sets: [] }, { name: 'Sled <b>', target, sets }]);
  expect(back([set(90, 8)], '6-10')).toMatchObject({ name: 'Sled b', way: 'weight', lo: 6, hi: 10 });
  expect(back([Object.assign(set(80, 8), { perHand: true })], '8')).toMatchObject({ way: 'weight', load: 'dumbbells' });
  expect(back([{ weight: 0, reps: 12, display: 'BW × 12' }], '12')).toMatchObject({ way: 'reps' });
  expect(back([{ weight: 0, reps: 12, display: 'BW × 12' }, { weight: 25, reps: 8, display: 'BW+25 × 8' }], '8')).toMatchObject({ way: 'added' });
  expect(back([{ weight: 0, reps: '45s', display: 'BW · 45s' }], '30-60s')).toMatchObject({ way: 'time', lo: 30, hi: 60 });
  expect(back([{ weight: 70, entered: 70, secs: 40, reps: '', display: '70 · 40s' }], '40s')).toMatchObject({ way: 'weighttime' });
  expect(back([far(36.576)], '40 yd')).toMatchObject({ way: 'dist', long: false });
  expect(back([far(36.576, 9)], '40 yd')).toMatchObject({ way: 'disttime' });
  expect(back([far(36.576, 0, 180)], '40 yd')).toMatchObject({ way: 'weightdist' });
  expect(back([{ cardio: { min: 20, dist: 0, incline: 6 } }], '-')).toMatchObject({ way: 'cardio', boxes: { dist: false, incline: true, speed: false, level: false } });
  expect(O.ownFromLog('own-a', [{ name: 'X', sets: [] }])).toBeNull();
});
test('no script takes a name another one uses', () => {
  // js/own.js once had an ownReps() that programs.js had too, and the last one in won.
  const files = [...fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8').matchAll(/src="(js\/[\w.-]+\.js)/g)].map(m => m[1]), seen = {}, twice = [];
  files.forEach(f => new Set([...fs.readFileSync(path.join(__dirname, '..', f), 'utf8').matchAll(/^(?:async )?(?:function|const|let|var|class) (\w+)/gm)].map(m => m[1])).forEach(n => { if (seen[n]) twice.push(`${n}: ${seen[n]}, ${f}`); seen[n] = f; }));
  expect(files.length).toBeGreaterThan(10);
  expect(twice).toEqual([]);
});

// ---- Nobody without one sees a difference ----
for (const [name, settings, day] of [['PH-PPL', {}, 'push-a'], ['a preset', ARNOLD, 'arn-chest-back']]) {
  test(`${name}: with no own moves, the workout and what is saved are the program's own`, async ({ page }) => {
    await open(page, { settings });
    const want = await page.evaluate(d => FORGE_DATA.workouts[d].exercises.filter(e => e.tier <= 2).map(e => [e.id, e.name, e.reps]), day);
    expect(await homeRows(page, day)).toEqual(want.map(x => x[1]));
    await start(page, day);
    expect((await live(page)).map(e => [e.id, e.target])).toEqual(want.map(x => [x[0], x[2]]));
    expect(await read(page, 'ownMoves')).toBeNull();
    await page.evaluate(() => FORGE.openAddSheet());
    await expect(page.locator('#add-list')).not.toContainText('Your moves');
    await expect(page.locator('#add-list')).not.toContainText('Removed by you');
  });
}

// ---- Adding ----
test('a name is all it takes: added for today, logged, and next time the plan is back', async ({ page }) => {
  await open(page);
  await start(page);
  const before = await rows(page);
  await form(page, '');
  await page.locator('#own-today').click();
  await expect(page.locator('#own-need')).toHaveText('Give it a name first.');
  await page.fill('#own-name', 'Meadows Row');
  await expect(page.locator('#own-need')).toBeHidden();
  await expect(page.locator('#own-way')).toContainText('Weight and reps');
  await expect(page.locator('#own-cat')).toContainText('Back');
  await expect(page.locator('#own-aim')).toContainText('3 × 8-12');
  await page.locator('#own-today').click();
  await closed(page);
  expect((await rows(page)).length).toBe(before.length + 1);
  expect((await rows(page)).pop()).toContain('Meadows Row');
  await page.locator('.workout-overview-list .wo-item').last().click();
  await expect(page.locator('.exercise-name')).toHaveText('Meadows Row');
  await saveSet(page);
  await expect(page.locator('#main-content')).toContainText('Enter the weight');
  await page.fill('#weight-input', '90');
  await page.fill('#reps-input', '10');
  await saveSet(page);
  await expect(tile(page)).toHaveText('90 × 10');
  await finish(page);
  const id = Object.keys(await read(page, 'ownMoves'))[0], log = (await read(page, 'logs'))['push-a'][0];
  expect(id).toMatch(/^own-/);
  expect(log.exercises.find(e => e.id === id)).toMatchObject({ name: 'Meadows Row', target: '8-12' });
  expect((await read(page, 'prs'))[id]).toMatchObject({ mode: 'weight', weight: 90, reps: 10 });
  await page.evaluate(() => FORGE.finishAndGoHome());
  expect(await homeRows(page, 'push-a')).toEqual(await page.evaluate(() => FORGE_DATA.workouts['push-a'].exercises.filter(e => e.tier <= 2).map(e => e.name)));
  // and it is on the list the next time
  await start(page, 'pull-a');
  await page.evaluate(() => FORGE.openAddSheet());
  await expect(page.locator('#add-list .add-group').first()).toContainText('Your moves');
  await page.locator('.own-line .add-row').click();
  await expect(page.locator('#info-panel')).toContainText('Your best set: 90 × 10');
});

test('From now on: it comes up in that workout every time, only there, and one tap ends it', async ({ page }) => {
  await open(page);
  await start(page);
  const id = await add(page, 'Belt Squat March', {}, true);
  expect((await read(page, 'ownMoves'))[id].days).toEqual(['push-a']);
  const e = (await live(page)).find(x => x.id === id);
  expect(e.added).toBeUndefined();
  await goTo(page, id);
  await page.fill('#weight-input', '50'); await page.fill('#reps-input', '8');
  await saveSet(page);
  await finish(page);
  await page.evaluate(() => FORGE.finishAndGoHome());
  await again(page);
  expect((await homeRows(page, 'push-a')).pop()).toBe('Belt Squat March');
  expect(await homeRows(page, 'pull-a')).not.toContain('Belt Squat March');
  await start(page);
  expect((await live(page)).map(x => x.id).pop()).toBe(id);
  await goTo(page, id);
  await expect(page.locator('.stat-card').first()).toHaveText(/50 lb\s*1×8/);
  await page.evaluate(() => FORGE.ownEdit(JSON.parse(localStorage.getItem('forge_activeWorkout')).activeWorkoutLog.exercises.pop().id));
  await page.locator('#own-days .own-row').click();
  await page.locator('#own-days .vib-toggle.on').click();
  await page.locator('#own-save').click();
  expect((await read(page, 'ownMoves'))[id].days).toEqual([]);
  expect((await live(page)).map(x => x.id)).toContain(id);   // today's stays
});
test('every workout size keeps it, and Change order can move it', async ({ page }) => {
  await open(page, { settings: { workoutSize: 'light' }, keys: { ownMoves: { 'own-a': own('own-a', { days: ['push-a'] }) } } });
  expect((await homeRows(page, 'push-a')).pop()).toBe('Belt Squat');
  await page.evaluate(() => FORGE.openOrderSheet());
  expect(flat(await page.locator('#info-panel-content').textContent())).toContain('Belt Squat');
  await page.locator('.wo-grip').last().click();
  await page.locator('.wo-nudge[data-dir="-1"]').last().click();
  await page.evaluate(() => FORGE.dismissPanel());
  const list = await homeRows(page, 'push-a');
  expect(list.indexOf('Belt Squat')).toBe(list.length - 2);
  await start(page);
  expect((await live(page)).map(x => x.id).indexOf('own-a')).toBe(list.length - 2);
});

test('the same move under another name is offered first; nothing is added twice', async ({ page }) => {
  await open(page, { keys: { ownMoves: { 'own-a': own('own-a'), 'own-b': own('own-b', { name: 'Tire Flip', off: true }) } } });
  await start(page);
  await page.evaluate(() => FORGE.openAddSheet());
  await page.fill('#add-search', 'dumbell hammer curl');
  await expect(page.locator('#add-list')).toContainText('Is it one of these?');
  await page.fill('#add-search', 'zzz <img src=x onerror=alert(1)>');
  await expect(page.locator('#add-list img')).toHaveCount(0);
  await expect(page.locator('#own-none')).toContainText('FORGE doesn\u2019t have that one');
  await form(page, 'belt squats');
  await expect(page.locator('#own-dup')).toContainText('You already have this one.');
  await page.locator('#own-today').click();
  await expect(page.locator('#own-need')).toHaveText('You already have a move with this name.');
  await page.fill('#own-name', 'tire flips');
  await expect(page.locator('#own-dup')).toContainText('You removed this one.');
  await page.fill('#own-name', 'DB hammer curls');
  await expect(page.locator('#own-dup')).toContainText('FORGE has');
  expect(Object.keys(await read(page, 'ownMoves'))).toHaveLength(2);
  await page.locator('.own-dup .action-btn').click();
  await closed(page);
  expect((await live(page)).pop().id).not.toMatch(/^own-/);
});

// ---- Nine ways to log ----
const LOGGED = { ownMoves: { 'own-a': own('own-a', { days: ['push-a'] }) } };
const HAD = { 'push-a': [workout('push-a', 3, [move('own-a', '8-12', [set(100, 10)], 'Belt Squat')])] };
const YD = 0.9144;
const WAYS = {
  weight: [{ way: 'weight' }, { 'weight-input': 100, 'reps-input': 8 }, '100 × 8', { weight: 100, reps: 8 }],
  'two dumbbells': [{ way: 'weight', load: 'dumbbells' }, { 'weight-input': 45, 'reps-input': 8 }, '2×45 × 8', { weight: 45, entered: 45, perHand: true }],
  reps: [{ way: 'reps' }, { 'reps-input': 12 }, 'BW × 12', { reps: 12 }],
  added: [{ way: 'added' }, { 'weight-input': 25, 'reps-input': 8 }, 'BW+25 × 8', { reps: 8 }],
  time: [{ way: 'time' }, { 'seconds-input': 45 }, 'BW · 45s', {}],
  weighttime: [{ way: 'weighttime' }, { 'weight-input': 70, 'seconds-input': 40 }, '70 · 40s', { secs: 40 }],
  dist: [{ way: 'dist' }, { 'far-input': 45 }, '45', { far: 45 * YD, display: '45 yd' }],
  disttime: [{ way: 'disttime' }, { 'far-input': 45, 'seconds-input': 9 }, '45 · 9s', { far: 45 * YD, secs: 9, display: '45 yd · 9s' }],
  weightdist: [{ way: 'weightdist' }, { 'weight-input': 180, 'far-input': 45 }, '180 · 45', { weight: 180, far: 45 * YD, display: '180 · 45 yd' }],
  cardio: [{ way: 'cardio' }, { 'cardio-min': 20, 'cardio-dist': 1.5, 'cardio-level': 7 }, '20 min · 1.5 mi · L7', {}]
};
for (const [name, [parts, boxes, shown, saved]] of Object.entries(WAYS)) {
  test(`logs ${name}: saved, read back the same, changed, and there after a reload`, async ({ page }) => {
    await open(page);
    await start(page);
    const id = await add(page, 'Gizmo', parts, true);
    await goTo(page, id);
    await page.evaluate(b => Object.entries(b).forEach(([k, v]) => {
      const e = document.getElementById(k), row = e.closest('[hidden]');
      if (row) row.hidden = false;
      e.value = v; e.dispatchEvent(new Event('input', { bubbles: true }));
    }), boxes);
    if (name === 'added') await page.locator('.bw-sign-btn[data-s="1"]').click();
    await saveSet(page);
    expect(flat(await tile(page).textContent())).toBe(shown);
    const got = (await live(page)).find(e => e.id === id).sets[0];
    Object.entries(saved).forEach(([k, v]) => (typeof v === 'number' ? expect(got[k], k).toBeCloseTo(v, 3) : expect(got[k], k).toBe(v)));
    // Opened to change it and saved as it is: the same set, not a rounded one.
    await page.locator('.set-indicator').first().click();
    await saveSet(page);
    const same = (await live(page)).find(e => e.id === id).sets[0];
    expect([same.weight, same.far, same.secs, same.display]).toEqual([got.weight, got.far, got.secs, got.display]);
    await finish(page);
    await page.evaluate(() => FORGE.finishAndGoHome());
    await again(page);
    await start(page);
    await goTo(page, id);
    const main = flat(await page.locator('#main-content').textContent());
    expect(main).not.toMatch(/undefined|NaN|null/);
    if (name === 'cardio') return;
    // Its history opens and reads right
    await page.evaluate(i => FORGE.openHistory(i), id);
    const hist = flat(await page.locator('#info-panel-content').textContent());
    expect(hist).toContain('Gizmo');
    expect(hist).not.toMatch(/undefined|NaN|null/);
  });
}
test('the goal and the numbers follow the unit, and a set keeps its exact distance', async ({ page }) => {
  await open(page, { settings: { distUnit: 'km', weightUnit: 'kg' }, keys: { ownMoves: { 'own-a': own('own-a', { name: 'Sled Push', way: 'weightdist', days: ['push-a'] }) } },
    logs: { 'push-a': [workout('push-a', 7, [move('own-a', '40 yd', [far(36.576, 0, 180)], 'Sled Push')])] } });
  await start(page);
  await goTo(page, 'own-a');
  await expect(page.locator('.exercise-params')).toContainText('37');
  await expect(page.locator('#far-input')).toHaveValue('37');
  await saveSet(page);
  const s = (await live(page)).find(e => e.id === 'own-a').sets[0];
  expect(s.far).toBeCloseTo(36.576, 6);
  expect(s.weight).toBeCloseTo(180, 1);
  expect(s.display).toBe('180 · 40 yd');
});
test('nothing typed: it asks for the distance and saves no set', async ({ page }) => {
  await open(page, { keys: { ownMoves: { 'own-a': own('own-a', { way: 'dist', days: ['push-a'] }) } } });
  await start(page);
  await goTo(page, 'own-a');
  await page.fill('#far-input', '');
  await saveSet(page);
  await expect(page.locator('#far-need')).toBeVisible();
  expect((await live(page)).find(e => e.id === 'own-a').sets).toHaveLength(0);
});

// ---- Records, trend, coaching ----
test('distance records: farther, then faster; heavier first with a weight', async ({ page }) => {
  await open(page, { keys: { ownMoves: { 'own-a': own('own-a', { name: 'Shuttle', way: 'disttime', days: ['push-a'] }) } } });
  await start(page);
  await goTo(page, 'own-a');
  const log = async (yd, s) => {
    await page.evaluate(([y, s]) => { document.getElementById('far-input').value = y; const e = document.getElementById('seconds-input'), r = e.closest('[hidden]'); if (r) r.hidden = false; e.value = s; e.dispatchEvent(new Event('input', { bubbles: true })); }, [yd, s]);
    await saveSet(page);
    const o = page.locator('#pr-overlay.active'), won = await o.count() ? flat(await o.textContent()) : '';
    if (won) await page.evaluate(() => document.getElementById('pr-overlay').classList.remove('active'));
    return won;
  };
  expect(await log(40, 9)).toBe('');   // the first one is saved quietly
  expect((await read(page, 'prs'))['own-a']).toMatchObject({ mode: 'far', secs: 9 });
  expect(await log(40, 8)).toContain('1s faster over 40 yd · 9s');
  expect((await read(page, 'prs'))['own-a'].secs).toBe(8);
  expect(await log(40, 10)).toBe('');
  expect((await read(page, 'prs'))['own-a'].secs).toBe(8);
  await finish(page);
  await page.evaluate(() => FORGE.finishAndGoHome());
  await page.locator('.nav-item[data-tab="prs"]').click();
  const prs = flat(await page.locator('#main-content').textContent());
  expect(prs).toContain('Distance');
  expect(prs).toContain('Shuttle');
  expect(prs).toContain('40 yd · 8s');
});
test('it gets the step up in weight like any other move, and distance never does', async ({ page }) => {
  const good = (id, s) => n => workout('push-a', n, [move(id, '8-12', [s, s, s], 'Belt Squat')]);
  await open(page, { keys: { ownMoves: { 'own-a': own('own-a', { days: ['push-a'] }), 'own-b': own('own-b', { name: 'Sled', way: 'weightdist', days: ['push-a'] }) } },
    logs: { 'push-a': [7, 4].map(n => { const w = good('own-a', set(100, 12))(n); w.exercises.push(move('own-b', '40 yd', [far(36.576, 0, 180), far(36.576, 0, 180), far(36.576, 0, 180)], 'Sled')); return w; }) } });
  await start(page);
  await goTo(page, 'own-a');
  await expect(page.locator('.coach-overlay')).toContainText(/105|110/);
  await page.locator('#coach-no').click();
  await goTo(page, 'own-b');
  await expect(page.locator('.coach-overlay')).toHaveCount(0);
  await expect(page.locator('#main-content')).not.toContainText(/undefined|NaN/);
  await expect(page.locator('.stat-card').first()).toContainText(/180 lb\s*40 yd/);
});

// ---- Its page ----
test('Tips says plainly what FORGE can and can\u2019t do for it', async ({ page }) => {
  await open(page, { keys: { ownMoves: { 'own-a': own('own-a', { days: ['push-a'], video: 'https://youtu.be/abc' }), 'own-b': own('own-b', { name: 'Wall Sit Hold', way: 'time', days: ['push-a'] }) } } });
  await start(page);
  await goTo(page, 'own-a');
  await page.evaluate(() => FORGE.showInfo());
  await expect(page.locator('#own-can')).toHaveText(/This one is yours\. FORGE has no figure or form steps for it\. .*tells you when to go up/);
  await expect(page.locator('#info-panel .info-panel-video-btn')).toHaveText(/Watch your video/);
  await page.evaluate(() => FORGE.dismissPanel());
  await goTo(page, 'own-b');
  await page.evaluate(() => FORGE.showInfo());
  await expect(page.locator('#own-can')).toContainText('It won\u2019t tell you when to go up on this one.');
});

test('Plates shows on a barbell move of your own and on no other', async ({ page }) => {
  await open(page, { keys: { ownMoves: { 'own-a': own('own-a', { days: ['push-a'] }), 'own-b': own('own-b', { name: 'Zercher Squat', load: 'barbell', days: ['push-a'] }), 'own-c': own('own-c', { name: 'Tate Press', load: 'dumbbells', days: ['push-a'] }) } } });
  await start(page);
  for (const [id, n] of [['own-a', 0], ['own-b', 1], ['own-c', 0]]) {
    await goTo(page, id);
    await expect(page.locator('.exercise-actions .action-btn', { hasText: 'Plates' }), id).toHaveCount(n);
  }
});
test('a workout that ran past midnight reads as the day it started on the move\u2019s page too', async ({ page }) => {
  const end = new Date(Date.now() - 5 * DAY); end.setHours(0, 20, 0, 0);
  const late = Object.assign({}, HAD['push-a'][0], { date: end.toISOString(), completedAt: end.toISOString(), startedAt: end.getTime() - 50 * 60000 });
  await open(page, { keys: LOGGED, logs: { 'push-a': [late] } });
  await start(page);
  await goTo(page, 'own-a');
  await page.evaluate(() => FORGE.showInfo());
  const day = new Date(end.getTime() - 50 * 60000).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  await expect(page.locator('.own-plate')).toContainText(day);
});

// ---- Swap ----
test('swapped in for one of the plan\u2019s, made on the spot; and swapped out again', async ({ page }) => {
  await open(page);
  await start(page);
  await goTo(page, 'bb-flat-bench');
  await page.locator('#swap-btn').click();
  await page.locator('#swap-sheet #own-start, #info-panel #own-start').first().click();
  await page.fill('#own-name', 'Spoto Press');
  await expect(page.locator('#own-cat')).toContainText('Chest');
  await page.evaluate(() => FORGE.ownOpen('way'));
  await expect(page.locator('.own-way')).toHaveCount(8);   // cardio can't stand in for a lift
  await page.evaluate(() => FORGE.ownOpen('way'));
  await page.locator('#own-save').click();
  await page.locator('#swap-keep').click();
  await closed(page);
  await expect(page.locator('.exercise-name')).toHaveText('Spoto Press');
  const id = Object.keys(await read(page, 'ownMoves'))[0];
  expect((await live(page)).find(e => e.id === id)).toMatchObject({ key: 'bb-flat-bench', swap: { from: 'bb-flat-bench' } });
  expect(JSON.stringify(await read(page, 'swaps'))).toContain(id);
  expect(await homeRows(page, 'push-a')).toContain('Spoto Press');
  // Removing it: the plan's own move is back everywhere.
  await page.evaluate(i => FORGE.ownEdit(i), id);
  await page.locator('#own-remove').click();
  await sayYes(page);
  expect(JSON.stringify(await read(page, 'swaps'))).not.toContain(id);
  const list = (await live(page)).map(e => e.id);
  expect(list).toContain('bb-flat-bench');
  expect(list).not.toContain(id);
  expect(await homeRows(page, 'push-a')).toContain('Barbell Flat Bench Press');
});
test('an own move that comes up every time can be swapped, and FORGE says it can\u2019t match it', async ({ page }) => {
  await open(page, { keys: { ownMoves: { 'own-a': own('own-a', { days: ['push-a'] }) } } });
  await start(page);
  await goTo(page, 'own-a');
  await page.locator('#swap-btn').click();
  await expect(page.locator('#info-panel')).toContainText('FORGE can\u2019t match it to another. Pick any move.');
  await page.locator('#swap-all').click();
  await page.evaluate(() => { document.getElementById('add-cat').value = ''; FORGE.swapFind(); });
  await page.locator('.swap-row[data-id="leg-press"]').click();
  await page.locator('#swap-today').click();
  await closed(page);
  const e = (await live(page)).pop();
  expect(e.id).toBe('leg-press');
  expect(e.swap.from).toBe('own-a');
  // Off the plan: it just stops coming up.
  expect((await read(page, 'ownMoves'))['own-a'].days).toEqual(['push-a']);
});

// ---- Change, remove, bring back ----
test('a new name reaches old workouts, and how it\u2019s logged is locked once there are sets', async ({ page }) => {
  await open(page, { keys: LOGGED, logs: HAD });
  await page.locator('.nav-item[data-tab="settings"]').click();
  await folder(page, 'plan');
  await expect(page.locator('#main-content')).toContainText('Your own moves');
  await page.evaluate(() => FORGE.ownEdit('own-a'));
  await expect(page.locator('#own-way .own-row')).toBeDisabled();
  await expect(page.locator('.own-lock')).toContainText('your numbers keep their meaning');
  await page.fill('#own-name', 'Pit Shark');
  await page.locator('#own-save').click();
  await closed(page);
  await expect(page.locator('#main-content')).toContainText('Pit Shark');
  expect((await read(page, 'logs'))['push-a'][0].exercises[0].name).toBe('Belt Squat');   // the log itself is never rewritten
  await page.locator('.nav-item[data-tab="tracker"]').click();
  await expect(page.locator('#main-content')).toContainText('Pit Shark');
  await expect(page.locator('#main-content')).not.toContainText('Belt Squat');
});
test('removed: off the lists and the workout, its sets and record stay, and it comes back whole', async ({ page }) => {
  await open(page, { keys: Object.assign({ prs: { 'own-a': { name: 'Belt Squat', mode: 'weight', weight: 100, entered: 100, reps: 10, weightMode: 'free', date: ago(3), prVersion: 2 } } }, LOGGED), logs: HAD });
  await page.evaluate(() => FORGE.ownEdit('own-a'));
  await page.locator('#own-remove').click();
  await expect(page.locator('#ask-overlay-title')).toHaveText('Remove Belt Squat?');
  await sayYes(page);
  expect((await read(page, 'ownMoves'))['own-a']).toMatchObject({ off: true, days: [] });
  expect(await homeRows(page, 'push-a')).not.toContain('Belt Squat');
  expect((await read(page, 'logs'))['push-a'][0].exercises[0].sets).toHaveLength(1);
  await page.locator('.nav-item[data-tab="prs"]').click();
  await expect(page.locator('#main-content')).toContainText('Belt Squat');
  await start(page, 'pull-a');
  await page.evaluate(() => FORGE.openAddSheet());
  await expect(page.locator('#own-gone')).toContainText('Belt Squat');
  await page.locator('#own-gone .pick-row').click();
  await expect(page.locator('#info-panel')).toContainText('Your best set: 100 × 10');
  await page.locator('#own-today').click();
  await goTo(page, 'own-a');
  await expect(page.locator('.stat-card').first()).toHaveText(/100 lb\s*1×10/);
});
test('one that was never logged is really gone', async ({ page }) => {
  await open(page, { keys: Object.assign({ notes: { 'own-a': 'Pin 4' } }, LOGGED) });
  await page.evaluate(() => FORGE.ownEdit('own-a'));
  await page.locator('#own-remove').click();
  await sayYes(page);
  expect(await read(page, 'ownMoves')).toEqual({});
  expect((await read(page, 'notes'))['own-a']).toBeUndefined();
});
test('what a newer FORGE saved on a move is still there after a change here', async ({ page }) => {
  await open(page, { keys: { ownMoves: { 'own-a': own('own-a', { photo: 'x1' }) } } });
  await page.evaluate(() => FORGE.ownEdit('own-a'));
  await page.fill('#own-name', 'Pit Shark');
  await page.locator('#own-save').click();
  expect((await read(page, 'ownMoves'))['own-a']).toMatchObject({ name: 'Pit Shark', photo: 'x1' });
});

// ---- Program, backup, old phones ----
test('a new program keeps them', async ({ page }) => {
  await open(page, { settings: ARNOLD, keys: LOGGED, logs: HAD });
  await start(page, 'arn-legs');
  await page.evaluate(() => FORGE.openAddSheet());
  await expect(page.locator('.own-line')).toContainText('Belt Squat');
});
test('a backup holds them, and a restore brings them back checked', async ({ page }, info) => {
  await open(page, { keys: LOGGED, logs: HAD });
  await page.click('.nav-item[data-tab="settings"]');
  const dl = page.waitForEvent('download');
  await page.locator('#backup-btn').click();
  const file = info.outputPath('b.json');
  await (await dl).saveAs(file);
  const saved = JSON.parse(fs.readFileSync(file, 'utf8'));
  expect(saved.ownMoves['own-a']).toMatchObject({ name: 'Belt Squat', days: ['push-a'] });
  // A file someone changed by hand: the good one comes in clean, the rest doesn't.
  saved.ownMoves['own-a'].name = 'Belt <img src=x onerror=alert(1)> Squat';
  saved.ownMoves['own-a'].video = 'javascript:alert(1)';
  saved.ownMoves['own-b'] = { name: ' <> ' };
  saved.ownMoves['bb-flat-bench'] = { name: 'Not yours' };
  fs.writeFileSync(file, JSON.stringify(saved));
  await open(page);
  const bring = async () => { await page.click('.nav-item[data-tab="settings"]'); await page.setInputFiles('#import-file', file); };
  await bring();
  await expect(page.locator('#ask-body')).toContainText('your own moves');
  await sayYes(page);
  expect(await sayOK(page)).toMatch(/^Data restored/);
  const back = await read(page, 'ownMoves');
  expect(Object.keys(back)).toEqual(['own-a']);
  expect(back['own-a'].name).not.toMatch(/[<>]/);
  expect(back['own-a'].video).toBe('');
  expect((await homeRows(page, 'push-a')).pop()).toBe(back['own-a'].name);
  // A damaged part stops the whole restore, and what is here stays.
  fs.writeFileSync(file, JSON.stringify(Object.assign(saved, { ownMoves: { 'own-a': 5 } })));
  await bring();
  expect(await sayOK(page)).toContain('your own moves are damaged');
  expect(await read(page, 'ownMoves')).toEqual(back);
});
test('a backup from before own moves leaves the ones here alone', async ({ page }, info) => {
  await open(page, { keys: LOGGED });
  const file = info.outputPath('old.json');
  fs.writeFileSync(file, JSON.stringify({ logs: HAD, prs: {}, settings: {}, completedDays: [] }));
  await page.click('.nav-item[data-tab="settings"]');
  await page.setInputFiles('#import-file', file);
  await sayYes(page);
  await sayOK(page);
  expect((await read(page, 'ownMoves'))['own-a'].name).toBe('Belt Squat');
});
test('sets of a move this phone doesn\u2019t know, from an old backup or an older FORGE, still open', async ({ page }) => {
  await open(page, { logs: HAD });
  const o = (await read(page, 'ownMoves'))['own-a'];
  expect(o).toMatchObject({ name: 'Belt Squat', way: 'weight', lo: 8, hi: 12, days: [] });
  await page.evaluate(() => FORGE.openHistory('own-a'));
  await expect(page.locator('#info-panel')).toContainText('100 × 10');
});
test('markup in saved data never reaches the screen', async ({ page }) => {
  await open(page, { keys: { ownMoves: { 'own-a': own('own-a', { name: '<img src=x onerror="window.bad=1">', video: 'javascript:window.bad=1', cat: '"><b>', days: ['push-a'] }), 'own-"><b>': own('x') } } });
  await start(page);
  await page.evaluate(() => FORGE.openAddSheet());
  await expect(page.locator('#info-panel img')).toHaveCount(0);
  expect(await page.evaluate(() => window.bad)).toBeUndefined();
  expect(await page.evaluate(() => Object.keys(MOVES).filter(k => /^own/.test(k)))).toEqual(['own-a']);
});

// ---- One layout, on every phone ----
const LONG = 'Supercalifragilistic Behind-the-Neck Pre';
const FULL = { settings: {}, keys: { ownMoves: {
  'own-a': own('own-a', { days: ['push-a'], video: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ' }), 'own-b': own('own-b', { name: LONG, load: 'dumbbells', each: 'side', days: ['push-a'] }),
  'own-c': own('own-c', { name: 'Sled Push', way: 'weightdist', days: ['push-a'] }), 'own-d': own('own-d', { name: 'Shuttle Run', way: 'disttime', days: ['push-a'] }), 'own-e': own('own-e', { name: 'Track Laps', way: 'dist', long: true, far: 1609.344, days: ['push-a'] }),
  'own-f': own('own-f', { name: 'Incline Walk', way: 'cardio', boxes: { dist: true, incline: true, speed: true, level: true }, days: ['push-a'] }), 'own-g': own('own-g', { name: 'Tire Flip', off: true })
} }, logs: { 'push-a': [9, 4].map(n => workout('push-a', n, [move('own-a', '8-12', [set(140, 12), set(140, 10)], 'Belt Squat'), move('own-c', '40 yd', [far(36.576, 0, 180)], 'Sled Push'), move('own-d', '40 yd', [far(36.576, n)], 'Shuttle Run'), move('own-g', '8-12', [set(300, 6)], 'Tire Flip')])) } };
for (const size of [{ width: 390, height: 844 }, { width: 360, height: 740 }, { width: 320, height: 640 }]) {
  test(`(browser) every own move screen is one layout in both views, with nothing cut, at ${size.width}`, async ({ page }) => {
    test.setTimeout(120000);
    await page.setViewportSize(size);
    await open(page, FULL);
    const settle = () => page.waitForTimeout(400);
    // Classic too: nothing runs off the side, and every button is big enough to hit.
    const fits = async name => {
      await settle();
      await same(page, name);
      for (const v of ['classic', 'ez']) {
        await wear(page, v);
        const bad = await page.evaluate(() => {
          const out = [], root = document.querySelector('.info-panel.open') || document.getElementById('main-content');
          if (root.scrollWidth > root.clientWidth + 1) out.push('scrolls sideways');
          root.querySelectorAll('.stat-value').forEach(b => { if (b.scrollWidth > b.clientWidth + 1) out.push('cut: ' + b.textContent.trim()); });
          root.querySelectorAll('.own-start, .own-edit, .own-row, .own-way, .own-grid button, .own-copy, .own-main, .own-second, .own-dup button, .own-step button').forEach(b => {
            const r = b.getBoundingClientRect(); if (!r.width) return;
            if (r.height < 43.5) out.push(`${b.className} is ${Math.round(r.height)} high`);
            if (b.scrollWidth > b.clientWidth + 1) out.push(`${b.className}: ${b.textContent.trim().slice(0, 30)} is cut`);
          });
          return out;
        });
        expect(bad, `${name}, ${v}`).toEqual([]);
      }
    };
    await page.evaluate(() => FORGE.pickDay('push-a'));
    await fits('Home');
    await start(page);
    await fits('workout list');
    for (const id of ['own-a', 'own-b', 'own-c', 'own-d', 'own-e', 'own-f']) {
      await goTo(page, id);
      if (await page.locator('#coach-no').count()) await page.locator('#coach-no').click();
      await fits(id);
      await page.evaluate(() => FORGE.showInfo()); await fits(id + ', its page'); await page.evaluate(() => FORGE.dismissPanel()); await settle();
    }
    await page.evaluate(() => FORGE.openAddSheet()); await fits('Add exercise');
    await page.fill('#add-search', 'dumbell hammer curl'); await fits('Is it one of these');
    await page.fill('#add-search', LONG + 'zz'); await fits('nothing found');
    await page.locator('#own-start').click(); await fits('the form');
    await page.fill('#own-name', 'DB hammer curl'); await fits('the form, FORGE has it');
    for (const k of ['way', 'load', 'cat', 'each', 'aim']) { await page.evaluate(k => FORGE.ownOpen(k), k); await fits('the form, ' + k); }
    await page.evaluate(() => { FORGE.ownSet('way', 'cardio'); FORGE.ownOpen('boxes'); }); await fits('the form, a machine');
    await page.evaluate(() => FORGE.dismissPanel()); await settle();
    await page.evaluate(() => FORGE.ownEdit('own-c', 'days')); await fits('Edit, comes up in');
    await page.evaluate(() => FORGE.dismissPanel()); await settle();
    await page.evaluate(() => FORGE.openHistory('own-d')); await fits('history');
    await page.evaluate(() => FORGE.dismissPanel()); await settle();
    await goTo(page, 'own-a'); if (await page.locator('#coach-no').count()) await page.locator('#coach-no').click();
    await page.locator('#swap-btn').click(); await fits('swap an own move');
    await page.evaluate(() => FORGE.dismissPanel()); await settle();
    await page.locator('.nav-item[data-tab="prs"]').click(); await fits('Records');
    await page.locator('.nav-item[data-tab="settings"]').click(); await folder(page, 'plan'); await fits('Settings, Plan');
  });
}
