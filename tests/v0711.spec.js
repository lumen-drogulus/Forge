// v0.71.1: activities in the Tracker's list (Jonny, January 1: "Shouldn't the
// activity show in the tracker too?"). They stand between the workouts by day,
// open their day on a tap, and never push a workout off the list.
const { test, expect } = require('./no-splash');
const { sayYes } = require('./ask');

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

const tracker = page => page.click('.nav-item[data-tab="tracker"]');
const rows = page => page.locator('#history .hist-row').evaluateAll(a => a.map(e => e.querySelector('.hist-name').textContent.trim()));
const shut = page => expect(page.locator('#info-panel.open')).toHaveCount(0);
const shown = off => { const [y, m, d] = ymd(off).split('-').map(Number); return new Date(y, m - 1, d, 12).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }); };

test('activities stand between the workouts, newest day first, with what was typed in', async ({ page }) => {
  await open(page, { logs: LOGS, keys: { activities: { own: [], done: [
    A(-5, { kind: 'yoga', secs: 1800 }), A(-1, { id: 'x1', secs: 5400, dist: 6759.2448, up: 259.08, note: 'Windy <b>top</b>' }), A(-12, { kind: 'sport', name: '<i>Pickleball</i>' }),
    A(0, { kind: 'run', secs: 1674, dist: 4828.032 }), A(-1, { id: 'x2', kind: 'walk' })] } } });
  await tracker(page);
  await expect(page.locator('#history .section-header')).toHaveText('Recent history');
  const names = await rows(page);
  // The day of a workout reads as its sheet does: the workout, then what was added, in order.
  expect(names.map((n, i) => (['Hike', 'Walk', 'Run', 'Yoga or stretching', '<i>Pickleball</i>'].includes(n) ? n : 'workout'))).toEqual(['Run', 'workout', 'Hike', 'Walk', 'workout', 'Yoga or stretching', 'workout', '<i>Pickleball</i>']);
  const hike = page.locator('.hist-act', { hasText: 'Hike' });
  await expect(hike.locator('.hist-meta')).toHaveText('1 hr 30 min \u00b7 4.2 mi \u00b7 850 ft up');
  await expect(hike.locator('.hist-date')).toHaveText(shown(-1));
  await expect(hike.locator('.act-note')).toHaveText('Windy <b>top</b>');
  await expect(hike.locator('.act-mark')).toHaveCount(1);
  await expect(page.locator('.hist-act', { hasText: 'Walk' }).locator('.hist-meta')).toHaveCount(0);
  await expect(page.locator('.hist-act .day-mark')).toHaveCount(0);   // never the check of a workout
});

test('a tap opens the day, and a change or a removal there shows in the list at once', async ({ page }) => {
  await open(page, { logs: LOGS, keys: { activities: { own: [], done: [A(-2, { secs: 3600 })] } } });
  await tracker(page);
  // A workout open in the list stays open.
  await page.locator('#history .workout-history-entry:not(.hist-act) .hist-row').nth(1).click();
  await expect(page.locator('#workout-detail-1')).toHaveClass(/open/);
  await page.locator('.hist-act .hist-row').click();
  await expect(page.locator('.act-stat .day-stat-name')).toHaveText('Hike');
  await page.locator('.act-change').click();
  await page.locator('#act-hr').fill('2');
  await page.waitForTimeout(400);
  await page.locator('#act-save').click();
  await shut(page);
  await expect(page.locator('.hist-act .hist-meta')).toHaveText('2 hr');
  await expect(page.locator('#workout-detail-1')).toHaveClass(/open/);
  await expect(page.locator('#workout-detail-0')).not.toHaveClass(/open/);
  await page.locator('.hist-act .hist-row').click();
  await page.locator('.act-change').click();
  await page.locator('#act-remove').click();
  await sayYes(page);
  await shut(page);
  await expect(page.locator('.hist-act')).toHaveCount(0);
  await expect(page.locator('#history .hist-row')).toHaveCount(3);
});

test('with no workout yet, the first activity starts the list and removing it empties it', async ({ page }) => {
  await open(page);
  await tracker(page);
  await expect(page.locator('#history.empty-state')).toHaveText('Workouts and activities you log show up here.');
  await page.evaluate(d => { FORGE.openActivity(d); FORGE.actPick('bike'); }, ymd(0));
  await page.waitForTimeout(400);
  await page.locator('#act-save').click();
  await shut(page);
  expect(await rows(page)).toEqual(['Bike']);
  await expect(page.locator('.empty-state')).toHaveCount(0);
  await page.locator('.hist-act .hist-row').click();
  await page.locator('.act-change').click();
  await page.locator('#act-remove').click();
  await sayYes(page);
  await shut(page);
  await expect(page.locator('#history.empty-state')).toHaveCount(1);
});

test('activities never push a workout off the list, and it ends at the oldest workout in it', async ({ page }) => {
  const many = n => ({ 'push-a': Array.from({ length: n }, (_, i) => log('push-a', -2 * (n - i), 'bb-flat-bench', 'Barbell Flat Bench Press', 180, 5)) });
  const daily = { own: [], done: Array.from({ length: 30 }, (_, i) => A(-i, { kind: 'walk', id: 'w' + i })) };
  const count = async () => { const w = await page.locator('#history .hist-act').count(); return [await page.locator('#history .hist-row').count() - w, w]; };
  await open(page, { logs: many(12), keys: { activities: daily } });
  await tracker(page);
  expect(await count()).toEqual([10, 21]);   // the 10 newest, 2 to 20 days back, and today to day 20
  await expect(page.locator('#history .hist-date').last()).toHaveText(shown(-20));
  await open(page, { logs: many(10), keys: { activities: daily } });
  await tracker(page);
  expect(await count()).toEqual([10, 30]);   // nothing is left off, so the older walks follow
  // A great many: none missing between workouts, and the tail stops at 60.
  const lots = { own: [], done: Array.from({ length: 100 }, (_, i) => A(-Math.floor(i / 4), { kind: 'walk', id: 'w' + i })) };
  await open(page, { logs: many(10), keys: { activities: lots } });
  await tracker(page);
  expect(await count()).toEqual([10, 84]);   // 4 a day, today to day 20
  await open(page, { keys: { activities: lots } });
  await tracker(page);
  expect(await count()).toEqual([0, 60]);
});

test('a workout that ran past midnight stands on the day it was started', async ({ page }) => {
  const late = log('push-a', -2, 'bb-flat-bench', 'Barbell Flat Bench Press', 180, 5);
  late.startedAt = Date.parse(at(-3, 23)) + 30 * 60000;
  late.completedAt = new Date(late.startedAt + 50 * 60000).toISOString();
  await open(page, { logs: { 'push-a': [late] }, keys: { activities: { own: [], done: [A(-3, { kind: 'yoga' }), A(-2, { kind: 'walk' })] } } });
  await tracker(page);
  const names = await rows(page);
  expect([names[0], names[2]]).toEqual(['Walk', 'Yoga or stretching']);
});

test('two copies open: one added in the other shows in the list on coming back', async ({ page, context }) => {
  await open(page, { logs: LOGS });
  await tracker(page);
  const other = await context.newPage();
  await other.goto('/seed.html');
  await other.evaluate(a => localStorage.setItem('forge_activities', JSON.stringify(a)), { own: [], done: [A(-2, { kind: 'swim' })] });
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await expect(page.locator('.hist-act .hist-name')).toHaveText('Swim');
});

// The Tracker's list was first given the name of the move history's drawing
// function. JavaScript takes the last one without a word, and that sheet broke.
test('no two functions in app.js share a name', () => {
  const names = require('fs').readFileSync(require('path').join(__dirname, '../js/app.js'), 'utf8').match(/^ {2}(?:async )?function \w+/gm);
  expect(names.length).toBeGreaterThan(300);
  expect(names.filter((n, i) => names.indexOf(n) !== i)).toEqual([]);
});
