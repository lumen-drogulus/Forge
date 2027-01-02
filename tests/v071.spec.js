// v0.71: activities. A hike, a run, yoga, a game or one the lifter types goes on
// today or a past day of the calendar (backlog 164). What matters most here: it
// never counts as a workout, so the plan, records, weights, recaps, Trend, the
// welcome back and the backup nudge are the same with activities and without.
const { test, expect } = require('./no-splash');
const { sayYes, sayNo, sayOK } = require('./ask');
const folder = require('./folder.js');
const fs = require('fs');

const DAY = 86400000;
function ymd(off) {
  const d = new Date(); d.setDate(d.getDate() + off);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
const at = (off, h = 12) => { const d = new Date(); d.setDate(d.getDate() + off); d.setHours(h, 0, 0, 0); return d.toISOString(); };
const PPL = { bodyWeight: 190, bwSet: true, workoutSize: 'normal', weightUnit: 'lbs', sizeShift: 33, restPreset: 'recommended', program: { id: 'ph-ppl' } };
const set = (w, r) => ({ weight: w, entered: w, reps: r, repsDisplay: String(r), display: `${w} × ${r}`, timestamp: 1 });
const log = (dayId, off, id, name, w, reps) => ({ dayId, slotId: dayId, size: 'normal', date: at(off), completedAt: at(off), durationMin: 60, rest: 'recommended',
  exercises: [{ id, name, completed: true, target: String(reps), sets: [set(w, reps), set(w, reps), set(w, reps), set(w, reps)] }] });
const LOGS = { 'push-a': [log('push-a', -9, 'bb-flat-bench', 'Barbell Flat Bench Press', 180, 5), log('push-a', -3, 'bb-flat-bench', 'Barbell Flat Bench Press', 185, 5)],
  'pull-a': [log('pull-a', -1, 'bb-bent-row', 'Barbell Bent-Over Row', 155, 5)] };
const A = (off, x) => Object.assign({ id: 'a' + Math.abs(off) + (x.kind || ''), on: ymd(off), at: Date.now() - 1000, kind: 'hike' }, x);

async function open(page, o = {}) {
  await page.goto('/seed.html');
  await page.evaluate(([s, l, k]) => {
    localStorage.clear();
    const put = (n, v) => localStorage.setItem('forge_' + n, JSON.stringify(v));
    put('settings', s); put('logs', l); put('seenRelease', 'v9.99'); put('lastBackup', new Date().toISOString());
    Object.keys(k).forEach(n => put(n, k[n]));
  }, [Object.assign({}, PPL, o.settings), o.logs || {}, o.keys || {}]);
  await page.goto('/index.html');
  await expect(page.locator('#splash')).toHaveCount(0, { timeout: 10000 });
}
const read = (page, k = 'activities') => page.evaluate(n => JSON.parse(localStorage.getItem('forge_' + n)), k);
const cell = (page, off) => page.locator(`.wk-day[aria-label="${ymd(off)}"]`);
const sheet = page => page.locator('#act-sheet');
const shut = page => expect(page.locator('#info-panel.open')).toHaveCount(0);
// Save doesn't listen for a moment after a sheet opens: a double tap on a tile.
async function save(page, id = '#act-save') { await page.waitForTimeout(400); await page.locator(id).click(); }
async function start(page, off, kind) {
  await cell(page, off).click();
  const add = page.locator('#act-add');
  if (await add.count()) await add.click();
  await page.locator(kind ? `.act-tile[data-kind="${kind}"]` : '#act-else').click();
}
async function add(page, off, kind, boxes = {}) {
  await start(page, off, kind);
  for (const [id, v] of Object.entries(boxes)) await page.locator('#act-' + id).fill(String(v));
  await save(page);
  await shut(page);
}
const facts = async (page, off) => {
  await cell(page, off).click();
  const t = (await page.locator('.act-stat .day-stat-meta').allTextContents()).map(x => x.trim());
  await page.evaluate(() => FORGE.dismissPanel());
  await shut(page);
  return t;
};

// ---- Adding ----
test('a blank past day takes a hike in a few taps, with its own mark and not a check', async ({ page }) => {
  await open(page, { logs: LOGS });
  await expect(cell(page, -2).locator('.day-add')).toHaveCount(1);   // the hint on a blank day
  await expect(cell(page, -1).locator('.day-add')).toHaveCount(0);   // not on a day worked out
  await expect(cell(page, 1).locator('.day-add')).toHaveCount(0);    // not on a day ahead
  await cell(page, -2).click();
  await expect(page.locator('.act-tile')).toHaveText(['Hike', 'Walk', 'Run', 'Bike', 'Swim', 'Yoga or stretching', 'Sport', /Something else/]);
  await page.locator('.act-tile[data-kind="hike"]').click();
  await expect(sheet(page)).toContainText('Elevation gain');
  await page.locator('#act-hr').fill('1');
  await page.locator('#act-min').fill('30');
  await page.locator('#act-dist').fill('4.2');
  await page.locator('#act-up').fill('850');
  await save(page);
  await shut(page);
  await expect(cell(page, -2).locator('.act-mark')).toHaveCount(1);
  await expect(cell(page, -2).locator('.day-mark, .day-add')).toHaveCount(0);
  const [a] = (await read(page)).done;
  expect(a).toMatchObject({ on: ymd(-2), kind: 'hike', secs: 5400 });
  expect(Object.keys(a).sort()).toEqual(['at', 'dist', 'id', 'kind', 'on', 'secs', 'src', 'up']);   // only what was filled in
  expect(a.dist).toBeCloseTo(4.2 * 1609.344, 6);
  expect(a.up).toBeCloseTo(850 * 0.3048, 6);
  expect(await facts(page, -2)).toEqual(['1 hr 30 min \u00b7 4.2 mi \u00b7 850 ft up']);
});

test('nothing is required: each kind saves with every box blank', async ({ page }) => {
  await open(page);
  for (const k of ['hike', 'walk', 'run', 'bike', 'swim', 'yoga', 'sport']) await add(page, -1, k);
  const all = (await read(page)).done;
  expect(all.map(a => a.kind)).toEqual(['hike', 'walk', 'run', 'bike', 'swim', 'yoga', 'sport']);
  all.forEach(a => expect(Object.keys(a).sort()).toEqual(['at', 'id', 'kind', 'on', 'src']));
  expect(all[0].src).toBe('hand');
  expect(new Set(all.map(a => a.id)).size).toBe(7);
  await cell(page, -1).click();
  await expect(page.locator('.act-stat .day-stat-name')).toHaveText(['Hike', 'Walk', 'Run', 'Bike', 'Swim', 'Yoga or stretching', 'Sport']);
  await expect(page.locator('.act-stat .day-stat-meta')).toHaveCount(0);
});

test('each kind asks for its own things', async ({ page }) => {
  await open(page);
  const want = { hike: ['time', 'dist', 'up'], walk: ['time', 'dist'], run: ['time', 'dist'], bike: ['time', 'dist'], swim: ['time', 'dist'], yoga: ['time'], sport: ['time'] };
  for (const [k, has] of Object.entries(want)) {
    await start(page, 0, k);
    expect(await page.locator('[id^="act-f-"]').evaluateAll(a => a.map(e => e.id.slice(6)))).toEqual(has);
    await expect(page.locator('#act-sec')).toHaveCount(k === 'run' ? 1 : 0);
    await page.evaluate(() => FORGE.dismissPanel());
    await shut(page);
  }
});

test('a run works out its pace, in miles and in km', async ({ page }) => {
  await open(page);
  await start(page, -1, 'run');
  await expect(page.locator('#act-pace')).toHaveText('');
  await page.locator('#act-min').fill('27');
  await page.locator('#act-sec').fill('54');
  await page.locator('#act-dist').fill('3');
  await expect(page.locator('#act-pace')).toHaveText('Pace: 9:18 per mile');
  await save(page);
  await shut(page);
  expect(await facts(page, -1)).toEqual(['27 min 54 sec \u00b7 3 mi \u00b7 9:18 per mile']);
  await open(page, { settings: { distUnit: 'km' } });
  await add(page, -1, 'run', { min: 25, dist: 5 });
  expect(await facts(page, -1)).toEqual(['25 min \u00b7 5 km \u00b7 5:00 per km']);
});

test('units: yards or meters in the pool, feet or meters up, and switching loses nothing', async ({ page }) => {
  await open(page);
  await add(page, -1, 'swim', { min: 40, dist: 1650 });
  await add(page, -2, 'hike', { dist: 5.25, up: 1234 });
  expect(await facts(page, -1)).toEqual(['40 min \u00b7 1,650 yd']);
  expect(await facts(page, -2)).toEqual(['5.25 mi \u00b7 1,234 ft up']);
  const before = await read(page);
  await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('forge_settings')); s.distUnit = 'km'; localStorage.setItem('forge_settings', JSON.stringify(s)); });
  await page.goto('/index.html');
  await expect(page.locator('#splash')).toHaveCount(0, { timeout: 10000 });
  expect(await facts(page, -1)).toEqual(['40 min \u00b7 1,509 m']);
  expect(await facts(page, -2)).toEqual(['8.45 km \u00b7 376 m up']);
  // Saved again in km with only the time added: the distance stays the one typed in miles.
  await cell(page, -2).click();
  await page.locator('.act-change').click();
  await expect(page.locator('#act-dist')).toHaveValue('8.45');
  await page.locator('#act-hr').fill('2');
  await save(page);
  await shut(page);
  const hike = d => d.done.find(a => a.kind === 'hike');
  expect(hike(await read(page)).dist).toBe(hike(before).dist);
  expect(hike(await read(page)).up).toBe(hike(before).up);
  expect(hike(await read(page)).secs).toBe(7200);
});

test('sport: type it or tap one, and theirs come first the next time', async ({ page }) => {
  await open(page);
  await start(page, -1, 'sport');
  await page.locator('#act-sports button', { hasText: 'Tennis' }).click();
  await expect(page.locator('#act-name')).toHaveValue('Tennis');
  await expect(page.locator('#act-sports .on')).toHaveText('Tennis');
  await page.locator('#act-name').fill('Disc golf');
  await expect(page.locator('#act-sports .on')).toHaveCount(0);
  await page.locator('#act-hr').fill('2');
  await save(page);
  await shut(page);
  await expect(cell(page, -1).locator('.act-mark')).toHaveCount(1);
  await start(page, 0, 'sport');
  await expect(page.locator('#act-sports button').first()).toHaveText('Disc golf');
  await expect(page.locator('#act-sports button')).toHaveCount(6);
});

test('their own: a name, what it keeps, one tap the next time', async ({ page }) => {
  await open(page);
  await start(page, -2, '');
  await expect(page.locator('#act-has .on')).toHaveText(['Time']);
  await expect(page.locator('#act-f-dist')).toBeHidden();
  await save(page);
  await expect(page.locator('#act-need')).toHaveText('Give it a name first.');
  expect(await read(page)).toBe(null);
  await page.locator('#act-name').fill('  Kayaking   on the bay ');
  await expect(page.locator('#act-need')).toBeHidden();
  await page.locator('#act-has button', { hasText: 'Distance' }).click();
  await page.locator('#act-has button', { hasText: 'Effort' }).click();
  await page.locator('#act-has button', { hasText: 'Note' }).click();
  await page.locator('#act-has button', { hasText: 'Elevation' }).click();
  await page.locator('#act-up').fill('99');
  await page.locator('#act-has button', { hasText: 'Elevation' }).click();   // changed their mind: what was typed there is not kept
  await page.locator('#act-hr').fill('1');
  await page.locator('#act-dist').fill('3.5');
  await page.locator('#act-effort button', { hasText: 'Hard' }).click();
  await page.locator('#act-note').fill('Windy');
  await save(page);
  await shut(page);
  const d = await read(page);
  expect(d.own).toHaveLength(1);
  expect(d.own[0]).toMatchObject({ name: 'Kayaking on the bay', has: ['time', 'dist', 'effort', 'note'] });
  expect(d.done[0]).toMatchObject({ kind: d.own[0].id, name: 'Kayaking on the bay', secs: 3600, effort: 3, note: 'Windy' });
  expect(d.done[0].up).toBe(undefined);
  await cell(page, -2).click();
  await expect(page.locator('.act-stat')).toContainText('Kayaking on the bay');
  await expect(page.locator('.act-stat .day-stat-meta')).toHaveText('1 hr \u00b7 3.5 mi \u00b7 Hard effort');
  await expect(page.locator('.act-note')).toHaveText('Windy');
  await page.evaluate(() => FORGE.dismissPanel());
  await shut(page);
  // The next time it is a tile like the others, with its own rows and no name to type.
  await cell(page, 0).click();
  await page.locator('.act-tile', { hasText: 'Kayaking on the bay' }).click();
  await expect(page.locator('#act-name')).toHaveCount(0);
  expect(await page.locator('[id^="act-f-"]').evaluateAll(a => a.map(e => e.id.slice(6)))).toEqual(['time', 'dist', 'effort', 'note']);
  await save(page);
  await shut(page);
  const e = await read(page);
  expect(e.own).toHaveLength(1);
  expect(e.done[1]).toMatchObject({ kind: d.own[0].id, name: 'Kayaking on the bay', on: ymd(0) });
});

test('the same name typed again is the same activity', async ({ page }) => {
  await open(page);
  for (const n of ['Gardening', 'gardening']) {
    await start(page, -1, '');
    await page.locator('#act-name').fill(n);
    await page.locator('#act-has button', { hasText: n === 'Gardening' ? 'Note' : 'Effort' }).click();
    await save(page);
    await shut(page);
  }
  const d = await read(page);
  expect(d.own[0].has).toEqual(['time', 'effort', 'note']);   // nothing it kept is lost
  expect(d.own.map(o => o.name)).toEqual(['Gardening']);
  expect(d.done.map(a => a.name)).toEqual(['Gardening', 'Gardening']);
  expect(new Set(d.done.map(a => a.kind)).size).toBe(1);
});

test('their own can be renamed, changed and taken off the list; days keep it', async ({ page }) => {
  await open(page, { keys: { activities: { done: [A(-1, { kind: 'own1', name: 'Jujitsu', secs: 3600 })], own: [{ id: 'own1', at: 1, name: 'Jujitsu', has: ['time'] }, { id: 'own2', at: 2, name: 'Rowing', has: ['dist'] }] } } });
  await start(page, 0, 'own1');
  await page.locator('#act-own').click();
  await expect(page.locator('#act-name')).toHaveValue('Jujitsu');
  await page.locator('#act-name').fill('rowing');
  await save(page, '#act-own-save');
  await expect(page.locator('#act-need')).toHaveText('You already have one with that name.');
  await page.locator('#act-name').fill('Jiu-jitsu');
  await page.locator('#act-has button', { hasText: 'Effort' }).click();
  await save(page, '#act-own-save');
  await expect(page.locator('.act-title')).toHaveText('Jiu-jitsu');
  await expect(page.locator('#act-f-effort')).toBeVisible();
  expect((await read(page)).done[0].name).toBe('Jiu-jitsu');
  await page.locator('#act-own').click();
  await page.locator('#act-own-remove').click();
  await sayNo(page);
  expect((await read(page)).own).toHaveLength(2);
  await page.locator('#act-own-remove').click();
  await sayYes(page);
  await expect(page.locator('.act-tile', { hasText: 'Jiu-jitsu' })).toHaveCount(0);
  await expect(page.locator('.act-tile', { hasText: 'Rowing' })).toHaveCount(1);
  await page.evaluate(() => FORGE.dismissPanel());
  await shut(page);
  // The day still has it, with its name, and it can still be changed there.
  await cell(page, -1).click();
  await expect(page.locator('.act-stat')).toContainText('Jiu-jitsu');
  await page.locator('.act-change').click();
  await expect(page.locator('#act-name')).toHaveValue('Jiu-jitsu');
  await expect(page.locator('#act-hr')).toHaveValue('1');
  await page.locator('#act-min').fill('15');
  await save(page);
  await shut(page);
  expect((await read(page)).done[0]).toMatchObject({ name: 'Jiu-jitsu', secs: 4500 });
  expect((await read(page)).own.map(o => o.name)).toEqual(['Rowing']);
});

test('a full list of their own says so, and the day is still saved', async ({ page }) => {
  const own = Array.from({ length: 20 }, (_, i) => ({ id: 'own' + i, at: i + 1, name: 'Mine ' + i, has: ['time'] }));
  await open(page, { keys: { activities: { done: [], own } } });
  await start(page, -1, '');
  await page.locator('#act-name').fill('One more');
  await save(page);
  expect(await sayOK(page)).toContain('the list is full');
  const d = await read(page);
  expect(d.own).toHaveLength(20);
  expect(d.done[0].name).toBe('One more');
});

// ---- Changing and removing ----
test('several on one day, one changed, one removed', async ({ page }) => {
  await open(page);
  await add(page, -1, 'walk', { min: 20 });
  await add(page, -1, 'yoga', { min: 15 });
  await cell(page, -1).click();
  await expect(page.locator('.act-stat .day-stat-name')).toHaveText(['Walk', 'Yoga or stretching']);
  await expect(page.locator('#act-add')).toContainText('Add another activity');
  await page.locator('.act-change').first().click();
  await expect(page.locator('#act-min')).toHaveValue('20');
  await page.locator('#act-min').fill('90');
  await save(page);
  await shut(page);
  expect(await facts(page, -1)).toEqual(['1 hr 30 min', '15 min']);
  await cell(page, -1).click();
  await page.locator('.act-change').last().click();
  await page.locator('#act-remove').click();
  expect(await sayNo(page)).toContain('Remove Yoga or stretching?');
  expect((await read(page)).done).toHaveLength(2);
  await page.locator('#act-remove').click();
  await sayYes(page);
  await shut(page);
  expect((await read(page)).done.map(a => a.kind)).toEqual(['walk']);
  await cell(page, -1).click();
  await page.locator('.act-change').click();
  await page.locator('#act-remove').click();
  await sayYes(page);
  await shut(page);
  await expect(cell(page, -1).locator('.act-mark')).toHaveCount(0);   // blank again
  await expect(cell(page, -1).locator('.day-add')).toHaveCount(1);
});

test('a day worked out takes one too, and shows both marks', async ({ page }) => {
  await open(page, { logs: LOGS });
  await cell(page, -1).click();
  await expect(page.locator('#info-panel-content .day-stat-name')).toHaveText('Heavy Pull');
  await page.locator('#act-add').click();
  await page.locator('.act-tile[data-kind="walk"]').click();
  await save(page);
  await shut(page);
  await expect(cell(page, -1).locator('.day-mark')).toHaveCount(1);
  await expect(cell(page, -1).locator('.act-mark')).toHaveCount(1);
  await cell(page, -1).click();
  await expect(page.locator('#info-panel-content .day-stat-name')).toHaveText(['Heavy Pull', 'Walk']);
  // The recap of that workout knows nothing of it, and Back comes back to both.
  await page.locator('.day-stat-recap').click();
  await expect(page.locator('#info-panel-content')).not.toContainText('Walk');
  await page.locator('#info-panel-content .rc-back').click();
  await expect(page.locator('#info-panel-content .day-stat-name')).toHaveText(['Heavy Pull', 'Walk']);
});

test('an earlier month works the same and stays on that month', async ({ page }) => {
  await open(page, { logs: LOGS });
  await page.click('.nav-item[data-tab="tracker"]');
  await expect(page.locator('.cal-hint')).toBeVisible();
  for (let i = 0; i < 3; i++) await page.evaluate(() => FORGE.calendarPrev());
  const month = await page.locator('.calendar-month').textContent();
  const first = page.locator('.cal-day[data-date]').first(), ds = await first.getAttribute('data-date');
  await first.click();
  await page.locator('.act-tile[data-kind="bike"]').click();
  await page.locator('#act-dist').fill('12');
  await save(page);
  await shut(page);
  await expect(page.locator('.calendar-month')).toHaveText(month);
  await expect(page.locator(`.cal-day[data-date="${ds}"] .act-mark`)).toHaveCount(1);
  await expect(page.locator(`.cal-day[data-date="${ds}"] .day-mark`)).toHaveCount(0);
  // A month ahead: nothing to tap.
  for (let i = 0; i < 4; i++) await page.evaluate(() => FORGE.calendarNext());
  await expect(page.locator('.cal-day[data-date][onclick]')).toHaveCount(0);
  await page.evaluate(d => FORGE.openActivity(d), ymd(1));
  await shut(page);
  await page.evaluate(d => FORGE.openDaySheet(d), ymd(1));
  await shut(page);
});

test('a number that can\u2019t be right is asked about, and a blank one never is', async ({ page }) => {
  await open(page);
  await start(page, -1, 'hike');
  for (const [id, v, says] of [['hr', '25', /A day has 24 hours/], ['min', '-5', /has to be a number/], ['dist', '99999', /very long way/], ['up', '99999', /Everest/]]) {
    await page.locator('#act-' + id).fill(v);
    await save(page);
    await expect(page.locator('#act-need')).toHaveText(says);
    await page.locator('#act-' + id).fill('');
    await expect(page.locator('#act-need')).toBeHidden();
  }
  expect(await read(page)).toBe(null);
  await page.locator('#act-min').fill('90');
  await save(page);
  await shut(page);
  expect((await read(page)).done[0].secs).toBe(5400);
});

test('a double tap on a tile doesn\u2019t save, and one on Save saves once', async ({ page }) => {
  await open(page);
  await cell(page, -1).click();
  await page.evaluate(() => { document.querySelector('.act-tile').click(); document.getElementById('act-save').click(); });
  await expect(page.locator('#act-save')).toBeVisible();
  expect(await read(page)).toBe(null);
  await page.waitForTimeout(400);
  await page.evaluate(() => { const b = document.getElementById('act-save'); b.click(); b.click(); });
  await shut(page);
  expect((await read(page)).done).toHaveLength(1);
});

test('typed words are words: nothing in them runs, and the length is capped', async ({ page }) => {
  await open(page);
  const bad = '<img src=x onerror=window.hit=1>', long = 'Supercalifragilistic Sunday gardening club';
  await start(page, -1, '');
  await page.locator('#act-has button', { hasText: 'Note' }).click();
  await page.locator('#act-name').fill(bad);
  await page.locator('#act-note').fill('"\'><script>window.hit=1</script>');
  await save(page);
  await shut(page);
  await start(page, -1, 'sport');
  await page.locator('#act-name').fill('<b>"Ball"</b>');
  await save(page);
  await shut(page);
  await start(page, -1, '');
  await page.evaluate(t => { document.getElementById('act-name').value = t; }, long);   // past the box's own limit
  await save(page);
  await shut(page);
  await cell(page, -1).click();
  await expect(page.locator('.act-stat .day-stat-name')).toHaveText([bad.slice(0, 30).trim(), '<b>"Ball"</b>', long.slice(0, 30).trim()]);
  await expect(page.locator('.act-note')).toHaveText('"\'><script>window.hit=1</script>');
  await page.locator('#act-add').click();
  await expect(page.locator('.act-tile')).toHaveCount(10);
  await page.locator('.act-tile', { hasText: '<img' }).click();
  await expect(page.locator('.act-title')).toHaveText(bad.slice(0, 30).trim());
  await page.locator('#act-own').click();
  await page.locator('#act-own-remove').click();
  await sayYes(page);
  await page.locator('.act-tile[data-kind="sport"]').click();
  await expect(page.locator('#act-sports button').first()).toHaveText('<b>"Ball"</b>');
  await expect(page.locator('#info-panel-content img, #info-panel-content script, #info-panel-content b')).toHaveCount(0);
  expect(await page.evaluate(() => window.hit)).toBe(undefined);
});

// ---- It never touches the training ----
// Everything the app says about the training, read off the screens.
async function training(page) {
  const out = {};
  const home = () => page.click('.nav-item[data-tab="home"]');
  await home();
  out.home = await page.evaluate(() => ['.home-readout', '.move-table', '#home-dock', '.backup-nudge', '.day-picker-row'].map(s => (document.querySelector(s) || {}).textContent));
  out.checks = await page.locator('.wk-day.worked').evaluateAll(a => a.map(e => e.getAttribute('aria-label')));
  await page.click('.nav-item[data-tab="tracker"]');
  out.recent = await page.locator('#history .workout-history-entry:not(.hist-act)').allTextContents();   // v0.71.1: activities stand between them
  await page.click('.nav-item[data-tab="prs"]');
  out.prs = await page.locator('#main-content').textContent();
  out.kept = await page.evaluate(() => ['logs', 'prs', 'completedDays', 'settings', 'welcomedFor', 'coachNo', 'answers'].map(k => localStorage.getItem('forge_' + k)));
  await home();
  await page.evaluate(() => { FORGE.pickDay('push-a'); FORGE.startWorkout(); });
  await page.locator('.wo-item[data-key="bb-flat-bench"]').click();
  await expect(page.locator('.exercise-name')).toBeVisible();
  out.bench = await page.evaluate(() => ['.stats-row', '.prog-note'].map(s => (document.querySelector(s) || {}).textContent).concat(document.getElementById('weight-input').value, document.getElementById('reps-input').value, (document.getElementById('coach-overlay') || {}).textContent));
  return out;
}
const MANY = { done: [-12, -8, -6, -5, -4, -3, -2, -1, 0].map((n, i) => A(n, { kind: ['hike', 'run', 'own1', 'sport'][i % 4], secs: 3600, dist: 5000, name: i % 4 === 2 ? 'Rowing' : undefined })), own: [{ id: 'own1', at: 1, name: 'Rowing', has: ['time', 'dist'] }] };
const PRESET = { program: { id: 'fb3', goal: 'general', days: 3 } };
for (const [what, o] of [
  ['PH-PPL', { logs: LOGS }],
  ['a preset program', { logs: { 'push-a': LOGS['push-a'] }, settings: PRESET }],
  ['12 days off, welcome back due', { logs: { 'push-a': [log('push-a', -20, 'bb-flat-bench', 'Barbell Flat Bench Press', 180, 5), log('push-a', -12, 'bb-flat-bench', 'Barbell Flat Bench Press', 180, 5)] } }],
  ['no backup in a month', { logs: LOGS, keys: { lastBackup: at(-30) } }],
  ['no workout yet', {}]
]) {
  test('nothing about the training changes because of activities: ' + what, async ({ page }) => {
    const got = [];
    for (const acts of [null, MANY]) {
      await open(page, Object.assign({}, o, { keys: Object.assign({}, o.keys, acts ? { activities: acts } : {}) }));
      const wel = page.locator('#welcome-go'), card = await wel.count();
      if (card) { await wel.click(); await expect(page.locator('#welcome-overlay')).toHaveCount(0); }
      got.push(Object.assign({ card }, await training(page)));
    }
    expect(got[1]).toEqual(got[0]);
    expect(got[0].card).toBe(what.includes('welcome back') ? 1 : 0);
  });
}

test('an activity between two workouts, and one today, leave the next workout where it was', async ({ page }) => {
  for (const settings of [{}, PRESET]) {
    await open(page, { logs: settings.program ? {} : LOGS, settings });
    const next = await page.locator('.ro-name').textContent(), label = await page.locator('.ro-label').textContent();
    const logs = await read(page, 'logs'), days = await read(page, 'completedDays');
    await add(page, -2, 'hike', { hr: 2 });
    await add(page, 0, 'run', { min: 30, dist: 3 });
    await page.goto('/index.html');
    await expect(page.locator('#splash')).toHaveCount(0, { timeout: 10000 });
    await expect(page.locator('.ro-name')).toHaveText(next);
    await expect(page.locator('.ro-label')).toHaveText(label);
    await expect(page.locator('.today-done-line')).toHaveCount(0);
    expect(await read(page, 'logs')).toEqual(logs);
    expect(await read(page, 'completedDays')).toEqual(days);
  }
});

test('the finished workout\u2019s recap is the same with an activity the same day', async ({ page }) => {
  const got = [];
  for (const activities of [undefined, { done: [A(0, { secs: 7200 }), A(-1, { kind: 'run', dist: 5000 })], own: [] }]) {
    await open(page, { logs: LOGS, keys: activities ? { activities } : {} });
    await page.evaluate(() => { FORGE.pickDay('push-a'); FORGE.startWorkout(); });
    await page.locator('.wo-item[data-key="bb-flat-bench"]').click();
    const no = page.locator('#coach-no');
    if (await no.count()) { await no.click(); await expect(page.locator('#coach-overlay')).toHaveCount(0); }
    await page.locator('#weight-input').fill('180');
    await page.locator('#reps-input').fill('5');
    await page.locator('button.save-set-btn', { hasText: 'Save set' }).click();
    await page.locator('.back-btn').first().click();
    await page.locator('.ov-head .skip-btn', { hasText: 'End' }).click();
    await sayYes(page);
    got.push((await page.locator('.recap').textContent()).replace(/\s+/g, ' '));
  }
  expect(got[1]).toBe(got[0]);
});

test('Clear today\u2019s workout leaves today\u2019s activity, and says where one is removed', async ({ page }) => {
  await open(page, { logs: { 'push-a': [log('push-a', 0, 'bb-flat-bench', 'Barbell Flat Bench Press', 185, 5)] }, keys: { activities: { done: [A(0, { secs: 600 })], own: [] } } });
  await page.evaluate(() => FORGE.clearToday());
  expect(await sayYes(page)).not.toContain('Hike');
  expect(await read(page, 'logs')).toEqual({});
  expect((await read(page)).done).toHaveLength(1);
  await expect(cell(page, 0).locator('.act-mark')).toHaveCount(1);
  await page.evaluate(() => FORGE.clearToday());
  expect(await sayOK(page)).toContain('To remove an activity');
  expect((await read(page)).done).toHaveLength(1);
});

// ---- Saved, backed up, restored ----
const fileOf = async (page, run) => {
  const [dl] = await Promise.all([page.waitForEvent('download'), page.evaluate(run)]);
  return JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));
};
async function restore(page, info, data, yes = true) {
  const file = info.outputPath('b' + Math.random() + '.json');
  fs.writeFileSync(file, JSON.stringify(data));
  await page.click('.nav-item[data-tab="settings"]');
  await page.locator('#import-file').setInputFiles(file);
  await expect(page.locator('#ask-overlay')).toBeVisible();
  const said = yes ? await sayYes(page) : await sayNo(page);
  if (yes) await sayOK(page);
  return said;
}
const MINE = { done: [A(-1, { secs: 5400, dist: 6759.2448, up: 259.08 }), A(-2, { kind: 'own1', name: 'Rowing', effort: 2, note: 'Calm' })], own: [{ id: 'own1', at: 1, name: 'Rowing', has: ['time', 'effort', 'note'] }] };

test('a backup holds them, and a restore on a new phone brings them back', async ({ page }, info) => {
  await open(page, { logs: LOGS, keys: { activities: MINE } });
  const data = await fileOf(page, () => { navigator.canShare = undefined; FORGE.exportData(); });
  expect(data.activities).toEqual(MINE);
  await open(page);
  expect(await restore(page, info, data)).toContain('activities');
  expect(await read(page)).toEqual(MINE);
  await expect(cell(page, -1).locator('.act-mark')).toHaveCount(1);
});

test('what a watch might add one day stays on the line through a change, a backup and a restore', async ({ page }, info) => {
  const watch = A(-1, { src: 'watch', secs: 3000, dist: 8000, heart: { avg: 131, max: 158 }, from: 'x9' });
  await open(page, { keys: { activities: { done: [watch], own: [] } } });
  await cell(page, -1).click();
  await page.locator('.act-change').click();
  await page.locator('#act-dist').fill('');
  await page.locator('#act-up').fill('100');
  await save(page);
  await shut(page);
  const [a] = (await read(page)).done, { dist, ...left } = watch;
  expect(a).toMatchObject(Object.assign(left, { at: a.at }));
  expect(a.dist).toBe(undefined);   // emptied on the form: gone
  const data = await fileOf(page, () => { navigator.canShare = undefined; FORGE.exportData(); });
  await open(page);
  await restore(page, info, data);
  expect((await read(page)).done).toEqual([a]);
});

test('an older backup with none leaves the phone\u2019s alone', async ({ page }, info) => {
  await open(page, { logs: LOGS, keys: { activities: MINE } });
  expect(await restore(page, info, { logs: {}, settings: PPL })).not.toContain('activities');
  expect(await read(page)).toEqual(MINE);
});

test('Undo last restore brings back the phone\u2019s own, and keeps one added since', async ({ page }, info) => {
  await open(page, { logs: LOGS, keys: { activities: MINE } });
  // One of the backup's is from a phone whose clock is ahead: still the backup's.
  await restore(page, info, { logs: LOGS, activities: { done: [A(-2, { kind: 'bike', id: 'other', at: Date.now() + DAY })], own: [] } });
  expect((await read(page)).done.map(a => a.id)).toEqual(['other']);
  await page.click('.nav-item[data-tab="home"]');
  await add(page, 0, 'walk', { min: 10 });
  await start(page, 0, '');   // typed again, since the restore took it off the list
  await page.locator('#act-name').fill('rowing');
  await save(page);
  await shut(page);
  await page.click('.nav-item[data-tab="settings"]');
  await page.evaluate(() => FORGE.undoRestore());
  await sayYes(page);
  await sayOK(page);
  const d = await read(page);
  expect(d.done.map(a => a.kind)).toEqual(['hike', 'own1', 'walk', 'own1']);
  expect(d.done[3].name).toBe('Rowing');
  expect(d.own).toEqual(MINE.own);
});

test('a damaged backup or phone keeps the whole lines and still opens', async ({ page }, info) => {
  const JUNK = { done: [A(-1, { secs: 600 }), null, 7, { id: 'x' }, A(-2, { id: '"><b', kind: 'run' }), A(-2, { kind: 'run', secs: 'NaN', dist: -4, up: 1e9, effort: 9, name: 5, note: {} }), A(-1, { secs: 1 }), { id: 'ok2', on: '2026-1-1', kind: 'walk' }],
    own: [{ id: 'hike', name: 'Not mine', has: [] }, { id: 'o1', name: '  ', has: ['time'] }, { id: 'o2', name: 'Good', has: ['time', 'bogus'] }, { id: 'o3', name: 'No list' }, { id: 'o4', name: 'x'.repeat(50), has: [] }, 'x'] };
  await open(page, { logs: LOGS });
  await restore(page, info, { activities: JUNK });
  const d = await read(page);
  expect(d.done).toHaveLength(2);
  expect(d.done[0].secs).toBe(600);
  expect(Object.keys(d.done[1]).sort()).toEqual(['at', 'id', 'kind', 'on']);
  expect(d.own.map(({ at, ...o }) => o)).toEqual([{ id: 'o2', name: 'Good', has: ['time'] }, { id: 'o3', name: 'No list', has: [] }, { id: 'o4', name: 'x'.repeat(30), has: [] }]);
  for (const bad of [[], 'text', 5, { done: {}, own: 3 }]) {
    await open(page, { logs: LOGS, keys: { activities: bad } });
    await expect(page.locator('.ro-name')).toHaveText('Heavy Legs');
    await add(page, -2, 'walk');
    expect((await read(page)).done).toHaveLength(1);
  }
});

test('erasing everything says so and takes them too', async ({ page }) => {
  await open(page, { logs: LOGS, keys: { activities: MINE } });
  await page.click('.nav-item[data-tab="settings"]');
  await page.evaluate(() => FORGE.clearData());
  expect(await page.locator('#ask-body').textContent()).toContain('activities');
  await sayYes(page);
  await sayYes(page);
  expect(await read(page)).toBe(null);
});

test('a full phone says it was not saved and keeps what was typed', async ({ page }) => {
  await open(page);
  await start(page, -1, 'hike');
  await page.locator('#act-min').fill('45');
  await page.evaluate(() => {
    const put = Storage.prototype.setItem;
    window.__room = false;
    Storage.prototype.setItem = function (k, v) { if (k === 'forge_activities' && !window.__room) throw new DOMException('full', 'QuotaExceededError'); return put.call(this, k, v); };
  });
  await save(page);
  await expect(page.locator('#act-need')).toContainText('storage is full');
  await expect(page.locator('#act-min')).toHaveValue('45');
  await page.evaluate(() => { window.__room = true; });
  await save(page);
  await shut(page);
  expect((await read(page)).done[0].secs).toBe(2700);
  await expect(page.locator('#full-warning')).toHaveCount(0);
});

test('two open copies add to one list, and the other shows it when looked at, without opening again', async ({ page, context }) => {
  await open(page);
  const b = await context.newPage();
  await b.goto('/index.html');
  await expect(b.locator('#splash')).toHaveCount(0, { timeout: 10000 });
  await b.evaluate(() => { window.__same = true; });
  await add(page, -1, 'hike');
  await add(b, -2, 'walk');
  expect((await read(page)).done.map(a => a.kind)).toEqual(['hike', 'walk']);
  await add(page, 0, 'run');
  expect((await read(page)).done.map(a => a.kind)).toEqual(['hike', 'walk', 'run']);
  await b.evaluate(() => window.dispatchEvent(new Event('focus')));
  await expect(cell(b, 0).locator('.act-mark')).toHaveCount(1);
  expect(await b.evaluate(() => window.__same)).toBe(true);
  // One removed here while the other has it open: saving there keeps it.
  await cell(b, -1).click();
  await b.locator('.act-change').click();
  await page.evaluate(() => { const d = JSON.parse(localStorage.getItem('forge_activities')); d.done = d.done.filter(a => a.kind !== 'hike'); localStorage.setItem('forge_activities', JSON.stringify(d)); });
  await b.locator('#act-min').fill('5');
  await save(b);
  expect((await read(page)).done.filter(a => a.kind === 'hike')).toHaveLength(1);
});

test('during a workout it can be added from Home, and the workout goes on', async ({ page }) => {
  await open(page, { logs: LOGS });
  await page.evaluate(() => { FORGE.pickDay('push-a'); FORGE.startWorkout(); });
  await page.click('.nav-item[data-tab="home"]');
  await add(page, -2, 'walk', { min: 30 });
  await expect(page.locator('.resume-card')).toBeVisible();
  expect((await read(page, 'activeWorkout')).dayId).toBe('push-a');
});

test('the key and the What\u2019s new note say what the mark is', async ({ page }) => {
  await open(page);
  await page.evaluate(() => FORGE.openKeySheet());
  await expect(page.locator('#info-panel-content .act-mark')).toHaveCount(8);   // one for each kind since v0.72.1
  await expect(page.locator('#info-panel-content')).toContainText('never count as a workout');
});
