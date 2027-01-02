// v0.72.1: an icon for each activity (Jonny, January 1: "What about different
// calendar logos for the different activities?"). The same one on the week, the
// month, the day, the picker, the key and the Tracker's list.
const { test, expect } = require('./no-splash');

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


const WANT = { hike: 'mountain', walk: 'footsteps', run: 'run-sprint', bike: 'bike', swim: 'swimming', yoga: 'sitting', sport: 'shirt-sport', own1: 'star' };
const own = [{ id: 'own1', at: 1, name: 'Kayaking', has: ['time'] }];
const open1 = (page, done, logs) => open(page, { logs, keys: { activities: { own, done } } });
const icons = loc => loc.locator('.ti').evaluateAll(a => a.map(e => [...e.classList].find(c => c.startsWith('ti-')).slice(3)));
const cal = (page, off) => page.locator(`.cal-day[data-date="${ymd(off)}"]`);
// The month of the day asked for: two days back can be last month.
async function month(page, off) {
  await page.click('.nav-item[data-tab="tracker"]');
  if (ymd(off).slice(0, 7) !== ymd(0).slice(0, 7)) await page.locator('.calendar-nav-btn').first().click();
}

test('each kind has its own icon, the same one in all five places, and its name for a screen reader', async ({ page }) => {
  for (const [kind, icon] of Object.entries(WANT)) {
    const name = { hike: 'Hike', walk: 'Walk', run: 'Run', bike: 'Bike', swim: 'Swim', yoga: 'Yoga or stretching', sport: 'Cricket', own1: 'Kayaking' }[kind];
    await open1(page, [A(-1, { kind, name: ['sport', 'own1'].includes(kind) ? name : undefined })]);
    expect(await icons(cell(page, -1))).toEqual([icon]);
    await expect(cell(page, -1).locator('.act-mark')).toHaveAttribute('aria-label', name);
    await expect(cell(page, -1)).toHaveAttribute('aria-description', name);
    await cell(page, -1).click();
    expect(await icons(page.locator('.act-stat .act-mark'))).toEqual([icon]);
    await page.locator('#act-add').click();
    expect(await icons(page.locator(`.act-tile[data-kind="${kind}"]`))).toEqual([icon]);
    await page.evaluate(() => FORGE.dismissPanel());
    await month(page, -1);
    expect(await icons(cal(page, -1))).toEqual([icon]);
    expect(await icons(page.locator('#history .act-mark'))).toEqual([icon]);
    await expect(page.locator('#history .act-mark')).toHaveAttribute('aria-label', 'Activity');   // its name is beside it
  }
});

test('sports with a clear icon get it, however they are typed, the rest the jersey', async ({ page }) => {
  const names = { Basketball: 'ball-basketball', 'tennis with Sam': 'ball-tennis', Soccer: 'ball-football', 'Flag football': 'ball-american-football', PICKLEBALL: 'ping-pong', 'Table tennis': 'ping-pong', Golf: 'golf', Volleyball: 'shirt-sport' };
  await open1(page, Object.keys(names).map((name, i) => A(-1, { id: 's' + i, kind: 'sport', name })).concat(A(-1, { id: 'none', kind: 'sport' }), A(-1, { id: 'o', kind: 'own1', name: 'Tennis' }), A(-1, { id: 'h', kind: 'hike', name: 'Golf' })));
  await cell(page, -1).click();
  expect(await icons(page.locator('.act-stat .act-mark'))).toEqual(Object.values(names).concat('shirt-sport', 'ball-tennis', 'mountain'));
});

test('a day shows two marks at most, and +2 for what has no room', async ({ page }) => {
  const a = (...kinds) => kinds.map((kind, i) => A(-1, { id: 'm' + i, kind }));
  const logs = { 'push-a': [log('push-a', -1, 'bb-flat-bench', 'Barbell Flat Bench Press', 180, 5)] };
  for (const [kinds, worked, want, more, rest] of [
    [['hike', 'run'], 0, ['mountain', 'run-sprint'], null],
    [['run', 'hike', 'swim'], 0, ['run-sprint'], '+2', 'Hike, Swim'],
    [['run', 'run', 'run'], 0, ['run-sprint'], null],          // the same one is one mark
    [['run', 'run', 'bike'], 0, ['run-sprint', 'bike'], null],
    [['run', 'hike', 'hike', 'swim'], 0, ['run-sprint'], '+3', 'Hike, Swim'],   // activities are counted, not icons
    [['run', 'hike', 'sport', 'own1', 'own1'], 0, ['run-sprint'], '+4', 'Hike, Sport, Activity'],
    [['run'].concat(Array(5).fill('hike'), Array(5).fill('swim')), 0, ['run-sprint'], '9+', 'Hike, Swim'],
    [['hike'], 1, ['check', 'mountain'], null],
    [['hike', 'hike'], 1, ['check', 'mountain'], null],
    [['hike', 'yoga'], 1, ['check'], '+2', 'Hike, Yoga or stretching'],
    [['hike', 'hike', 'yoga'], 1, ['check'], '+3', 'Hike, Yoga or stretching']
  ]) {
    await open1(page, a(...kinds), worked ? logs : {});
    const both = async where => {
      expect(await icons(where)).toEqual(want);
      await expect(where.locator('.act-more')).toHaveCount(more ? 1 : 0);
      if (more) { await expect(where.locator('.act-more')).toHaveText(more); await expect(where.locator('.act-more')).toHaveAttribute('aria-label', rest); }
    };
    await both(cell(page, -1));
    await month(page, -1);
    await both(cal(page, -1));
    const inside = await cal(page, -1).evaluate(e => { const r = e.getBoundingClientRect(); return [...e.querySelectorAll('.cal-marks > *')].every(m => { const q = m.getBoundingClientRect(); return q.left >= r.left - 0.5 && q.right <= r.right + 0.5; }); });
    expect(inside).toBe(true);
  }
});

test('the marks stay inside their day on the narrowest phone, in both views', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  const logs = { 'push-a': [log('push-a', -2, 'bb-flat-bench', 'Barbell Flat Bench Press', 180, 5), log('push-a', -3, 'bb-flat-bench', 'Barbell Flat Bench Press', 180, 5)] };
  const done = [A(0, { id: '1', kind: 'run' }), A(0, { id: '2', kind: 'hike' }), A(0, { id: '3', kind: 'swim' }), A(-1, { id: '4', kind: 'walk' }), A(-1, { id: '5', kind: 'sport', name: 'Tennis' }), A(-2, { id: '6', kind: 'bike' }),
    A(-3, { id: '7', kind: 'run' }), A(-3, { id: '8', kind: 'hike' }), A(-3, { id: '9', kind: 'swim' })];
  for (const view of ['classic', 'ez']) {
    await open(page, { logs, settings: { view }, keys: { activities: { own, done } } });
    await page.evaluate(() => document.fonts.ready);
    const out = sel => page.locator(sel).evaluateAll(days => days.filter(d => { const r = d.getBoundingClientRect(); return [...d.querySelectorAll('.day-mark, .act-mark .ti, .act-more')].some(m => { const q = m.getBoundingClientRect(); return q.left < r.left || q.right > r.right; }); }).length);
    expect(await out('.wk-day')).toBe(0);
    await page.click('.nav-item[data-tab="tracker"]');
    expect(await out('.cal-day')).toBe(0);
    if (ymd(-3).slice(0, 7) !== ymd(0).slice(0, 7)) {   // some of them are in last month
      await page.locator('.calendar-nav-btn').first().click();
      await expect(cal(page, -3).locator('.act-more')).toHaveText('+3');
      expect(await out('.cal-day')).toBe(0);
    }
  }
});

test('the key names every icon, and no two are the same', async ({ page }) => {
  await open(page);
  await page.evaluate(() => FORGE.openKeySheet());
  await expect(page.locator('#key-acts .key-row')).toHaveText(['Hike', 'Walk', 'Run', 'Bike', 'Swim', 'Yoga', 'Sport', 'Your own']);
  expect(await icons(page.locator('#key-acts'))).toEqual(Object.values(WANT));
});

test('every icon the code can pick is in the stylesheet, and each is a different drawing', () => {
  const fs = require('fs'), path = require('path');
  const js = fs.readFileSync(path.join(__dirname, '../js/app.js'), 'utf8'), css = fs.readFileSync(path.join(__dirname, '../css/icons.css'), 'utf8');
  const used = [...js.matchAll(/icon: '([\w-]+)', name:/g)].map(m => m[1]).concat([...js.match(/const ACT_ICONS = \[[\s\S]*?\]\];/)[0].matchAll(/, '([\w-]+)'\]/g)].map(m => m[1]), 'star');
  expect(used).toHaveLength(14);
  const art = used.map(n => (css.match(new RegExp('^\\.ti-' + n + ' \\{(.*)\\}$', 'm')) || [])[1]);
  expect(art.every(Boolean)).toBe(true);
  expect(new Set(art).size).toBe(14);
});

test('a typed name never reaches a label as code', async ({ page }) => {
  await open1(page, [A(-1, { kind: 'sport', name: '"><img src=x>' }), A(-1, { id: 'b', kind: 'hike' }), A(-1, { id: 'c', kind: 'own1', name: '"><img src=y>' })]);
  await expect(cell(page, -1)).toHaveAttribute('aria-description', '"><img src=x>, Hike, "><img src=y>');
  await expect(cell(page, -1).locator('.act-mark')).toHaveAttribute('aria-label', '"><img src=x>');
  await expect(page.locator('.week img')).toHaveCount(0);
});
