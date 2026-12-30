// v0.70.6: three small wrong answers from an outside review (points 142, 144
// and 147 in claude/REVIEW_LEDGER.md).
//   1. Plates shows only on moves loaded with plates.
//   2. A workout that runs past midnight is on the day it was started.
//   3. Settings says the iPhone's silent switch can mute the rest sound too.
const { test, expect } = require('./no-splash');
const { sayYes } = require('./ask');
const folder = require('./folder.js');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const PPL = { bodyWeight: 190, bwSet: true, workoutSize: 'normal', weightUnit: 'lbs', sizeShift: 33, restPreset: 'recommended', program: { id: 'ph-ppl' } };
const read = (page, k) => page.evaluate(k => JSON.parse(localStorage.getItem('forge_' + k)), k);
const ready = page => expect(page.locator('#splash')).toHaveCount(0, { timeout: 10000 });
async function open(page, extra) {
  await page.goto('/seed.html');
  await page.evaluate(([s, x]) => {
    localStorage.clear();
    const put = (k, v) => localStorage.setItem('forge_' + k, JSON.stringify(v));
    put('settings', s); put('seenRelease', 'v99.99'); put('lastBackup', new Date().toISOString());
    Object.keys(x).forEach(k => put(k, x[k]));
  }, [PPL, extra || {}]);
  await page.goto('/index.html');
  await ready(page);
}
// Moments around a midnight two days ago, and their local dates.
const night = h => { const d = new Date(); d.setDate(d.getDate() - 2); d.setHours(0, 0, 0, 0); return d.getTime() + h * 3600000; };
const local = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const shown = t => new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
const log = (start, end, extra) => Object.assign({ dayId: 'push-a', slotId: 'push-a', size: 'normal', date: new Date(start || end).toISOString(), completedAt: new Date(end).toISOString(), durationMin: 50, rest: 'recommended',
  exercises: [{ id: 'bb-flat-bench', name: 'Barbell Flat Bench Press', completed: true, target: '5', sets: [{ weight: 135, entered: 135, reps: 5, repsDisplay: '5', display: '135 × 5', timestamp: end }] }] }, start ? { startedAt: start } : {}, extra);
const calendar = async page => (await read(page, 'completedDays')).map(c => c.date);

test('1: every move with a Plates button is one you load with plates', () => {
  const ctx = {};
  vm.createContext(ctx);
  vm.runInContext(['js/data.js', 'js/programs.js'].map(f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8')).join('\n') + '\n;this.M = MOVES;', ctx);
  const app = fs.readFileSync(path.join(__dirname, '../js/app.js'), 'utf8');
  const ids = [...app.slice(app.indexOf('PLATE_MOVES = new Set(['), app.indexOf('function loadsPlates')).matchAll(/'([a-z-]+)'/g)].map(m => m[1]);
  expect(ids.length).toBeGreaterThan(8);
  expect(ids.filter(id => !ctx.M[id])).toEqual([]);   // no misspelled move
  expect(ids.filter(id => ctx.M[id].equip.some(e => ['dumbbell', 'cable', 'kettlebell'].includes(e)))).toEqual([]);
  expect(ids.filter(id => ctx.M[id].weightMode === 'bw')).toEqual([]);
});

test('1: the button is there on a barbell and gone on dumbbells', async ({ page }) => {
  await open(page);
  await page.evaluate(() => { FORGE.pickDay('push-a'); FORGE.startWorkout(); });
  const keys = await page.evaluate(() => JSON.parse(localStorage.getItem('forge_activeWorkout')).activeWorkoutLog.exercises.map(e => e.id));
  const hand = keys.findIndex(k => k.startsWith('db-'));
  expect(hand).toBeGreaterThan(-1);
  const plates = page.locator('.action-btn', { hasText: 'Plates' });
  await page.evaluate(i => FORGE.goToExercise(i), keys.indexOf('bb-flat-bench'));
  await expect(plates).toHaveCount(1);
  await page.evaluate(i => FORGE.goToExercise(i), hand);
  await expect(page.locator('.exercise-name')).toBeVisible();
  await expect(plates).toHaveCount(0);
});

test('2: finished after midnight, the calendar marks the day it was started', async ({ page }) => {
  // The phone's clock says 12:20 AM.
  await page.addInitScript(at => {
    const Real = Date, off = at - Real.now();
    window.Date = class extends Real { constructor(...a) { if (a.length) super(...a); else super(Real.now() + off); } static now() { return Real.now() + off; } };
  }, night(24 + 20 / 60));
  await open(page);
  await page.evaluate(() => { FORGE.pickDay('push-a'); FORGE.startWorkout(); });
  await page.locator('.wo-item[data-key="bb-flat-bench"]').click();
  await page.locator('#weight-input').fill('135');
  await page.locator('#reps-input').fill('5');
  await page.locator('button.save-set-btn', { hasText: 'Save set' }).click();
  const live = await read(page, 'activeWorkout');
  live.workoutStartTime -= 50 * 60000;   // started at 11:30 PM
  live.saved += 1000;
  await page.goto('/seed.html');
  await page.evaluate(w => localStorage.setItem('forge_activeWorkout', JSON.stringify(w)), live);
  await page.goto('/index.html');
  await ready(page);
  await page.evaluate(() => FORGE.resumeWorkout());
  if (await page.locator('.exercise-name').count()) await page.locator('.back-btn').first().click();
  await page.locator('.ov-head .skip-btn', { hasText: 'End' }).click();
  await sayYes(page);
  await expect(page.locator('.recap')).toBeVisible();
  expect(await calendar(page)).toEqual([local(night(23.5))]);
  await page.locator('.nav-item[data-tab="home"]').click();
  await expect(page.locator('.today-done-line')).toHaveCount(0);   // it's a new day

  // Finished a minute ago: Clear today's workout still finds it.
  await page.evaluate(() => FORGE.clearToday());
  await expect(page.locator('#ask-overlay')).toContainText('Heavy Push');
  await sayYes(page);
  expect(await read(page, 'logs')).toEqual({});
  expect(await calendar(page)).toEqual([]);
});

for (const [what, start, end, day] of [
  ['one from before this release, over midnight', night(23.5), night(24.4), night(23.5)],
  ['an ordinary one', night(18), night(19), night(18)],
  ['one left open for most of a day: when it ended', night(20), night(34), night(34)],
  ['one with no start saved', null, night(24.4), night(24.4)],
  ['one with a start after its end', night(30), night(24.4), night(24.4)]
]) test(`2: the calendar, Tracker and history agree: ${what}`, async ({ page }) => {
  await open(page, { logs: { 'push-a': [log(start, end)] } });
  expect(await calendar(page)).toEqual([local(day)]);
  await page.locator('.nav-item[data-tab="tracker"]').click();
  await expect(page.locator('.history-list')).toContainText(shown(day));
  await page.evaluate(() => FORGE.openHistory('bb-flat-bench'));
  await expect(page.locator('#info-panel')).toContainText(shown(day));
});

test('3: Settings says what an iPhone does with the sounds', async ({ page }) => {
  await open(page);
  await page.locator('.nav-item[data-tab="settings"]').click();
  await folder(page, 'rest');
  await expect(page.locator('#settings-restvol-help')).toContainText('On iPhone, the silent switch can mute all of these, the rest sound too, and there is no vibration.');
});
