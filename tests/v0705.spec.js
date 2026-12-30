// v0.70.5: safer starting weights, from an outside review (points 135, 136, 138
// and 148 in claude/REVIEW_LEDGER.md).
//   1. Building up to a heavy set that was missed opens on the heaviest weight
//      that got the reps. Every set of the last workout counts.
//   2. A new rep range with more reps opens 10% lighter.
//   3. Explosive push-ups are 2 x 5 fast reps, and nothing asks to beat them.
//   4. No tip gives a hold time or a rep count the plan contradicts.
const { test, expect } = require('./no-splash');
const fs = require('fs');
const path = require('path');

const ago = n => new Date(Date.now() - n * 86400000).toISOString();
const PPL = { bodyWeight: 190, bwSet: true, workoutSize: 'extended', weightUnit: 'lbs', sizeShift: 33, restPreset: 'recommended', program: { id: 'ph-ppl' } };
const ARNOLD = { program: { id: 'arnold', goal: 'general', days: 6 } };
const KG = 2.20462262185;
const set = (w, r) => ({ weight: w, entered: w, reps: r, repsDisplay: String(r), display: `${w} × ${r}`, timestamp: 1 });
const bw = (add, r) => ({ weight: 190 + add, entered: Math.abs(add), reps: r, repsDisplay: String(r), display: `BW${add > 0 ? '+' + add : ''} × ${r}`, timestamp: 1 });
const BENCH = ['push-a', 'bb-flat-bench', '5'], DIPS = ['push-a', 'weighted-dips-a', '6-8'];
// Sessions of one move: [daysAgo, [[weight, reps], ...]]
const logsOf = ([day, id, target], ...list) => ({ [day]: list.map(([n, sets]) => ({
  dayId: day, slotId: day, size: 'normal', date: ago(n), completedAt: ago(n), durationMin: 60, rest: 'recommended',
  exercises: [{ id, name: id, completed: true, target, sets: sets.map(s => Array.isArray(s) ? set(s[0], s[1]) : s) }] })) });
async function open(page, logs, [day, id], settings) {
  await page.goto('/seed.html');
  await page.evaluate(([l, s]) => {
    localStorage.clear();
    const put = (k, v) => localStorage.setItem('forge_' + k, JSON.stringify(v));
    put('logs', l); put('settings', s); put('seenRelease', 'v99.99'); put('lastBackup', new Date().toISOString());
  }, [logs, Object.assign({}, PPL, settings)]);
  await page.goto('/index.html');
  await expect(page.locator('#splash')).toHaveCount(0, { timeout: 10000 });
  await page.evaluate(d => { FORGE.pickDay(d); FORGE.startWorkout(); }, day);
  await page.locator(`.wo-item[data-key="${id}"]`).click();
  await expect(page.locator('.exercise-name')).toBeVisible();
}
const weight = page => page.locator('#weight-input');
const note = page => page.locator('#prog-note');
const coach = page => page.locator('#coach-overlay');

const RAMP = [[185, 5], [205, 5], [225, 5], [245, 3]];
for (const [what, list, opens, says] of [
  ['once', [[3, RAMP]], '225', 'Your heaviest full set: 225 lb × 5. Beat it'],
  ['three times running', [[9, RAMP], [6, RAMP], [3, RAMP]], '225', 'Your heaviest full set: 225 lb × 5. Beat it'],
  ['in pairs', [[3, [[205, 5], [205, 5], [245, 3], [245, 2]]]], '205', 'Your heaviest full set: 205 lb × 5. Beat it'],
  ['and missed by one rep: an ordinary day', [[3, [[185, 5], [205, 5], [225, 5], [245, 4]]]], '245', 'Last time 245 lb × 4. Beat it'],
  ['and hit', [[3, [[185, 5], [205, 5], [225, 5], [245, 5]]]], '245', 'Last time 245 lb × 5. Beat it'],
  ['with nothing that got the reps', [[3, [[225, 3], [245, 2]]]], '245', 'Last time 245 lb × 2. Beat it'],
  ['but most sets at the heavy weight: that is the working weight', [[3, [[185, 5], [225, 3], [225, 3], [225, 3]]]], '225', 'Last time 225 lb × 3. Beat it']
]) test(`1: built up to a heavy set ${what}`, async ({ page }) => {
  await open(page, logsOf(BENCH, ...list), BENCH);
  await expect(weight(page)).toHaveValue(opens);
  await expect(page.locator('#reps-input')).toHaveValue('5');
  await expect(note(page)).toHaveText(says);
  await expect(coach(page)).toHaveCount(0);   // the opening weight only: no pop-up comes with it
});

test('1: on a preset with a range, and in kilos', async ({ page }) => {
  const kg = [[60, 9], [70, 8], [80, 8], [90, 5]].map(([w, r]) => Object.assign(set(w * KG, r), { entered: w * KG }));
  await open(page, logsOf(['arn-chest-back', 'bb-flat-bench', '8-10'], [3, kg]), ['arn-chest-back', 'bb-flat-bench'], Object.assign({}, ARNOLD, { weightUnit: 'kg' }));
  await expect(weight(page)).toHaveValue('80');
  await expect(note(page)).toHaveText('Your heaviest full set: 80 kg × 8. Beat it');
});

test('1: dips with added weight', async ({ page }) => {
  await open(page, logsOf(DIPS, [3, [bw(10, 8), bw(25, 7), bw(45, 3)]]), DIPS);
  await expect(weight(page)).toHaveValue('25');
  await expect(note(page)).toContainText('BW+25 lb × 7');
});

for (const [what, from, to, settings, opens] of [
  ['bench from 5s to 10-12', BENCH, ['ul4-u1', 'bb-flat-bench'], { program: { id: 'ul4', goal: 'hypertrophy', days: 4 } }, '175'],
  ['a day at 8-10 when only the 5s were ever done', BENCH, ['arn-chest-back', 'bb-flat-bench'], ARNOLD, '185']
]) test(`2: more reps opens lighter: ${what}`, async ({ page }) => {
  await open(page, logsOf(from, [6, Array(4).fill([225, 5])], [3, Array(4).fill([225, 5])]), to, settings);
  await expect(weight(page)).toHaveValue(opens);
  await expect(note(page)).toHaveText('New rep range: worked out from 225 lb × 5 last time');
});

test('2: fewer reps than last time is worked out as before, never lighter than what they did for more', async ({ page }) => {
  await open(page, logsOf(['arn-chest-back', 'bb-flat-bench', '8-10'], [3, Array(4).fill([155, 10])]), BENCH);
  await expect(weight(page)).toHaveValue('175');   // 155 × 10 is about 177 × 5
});

test('3: explosive push-ups are 2 x 5, in the plan and on screen, and stay fast', async ({ page }) => {
  await open(page, {}, ['push-a', 'explosive-pushup']);
  await expect(page.locator('.exercise-params')).toContainText('2 sets');
  await expect(page.locator('.exercise-params')).toContainText('5 reps');
  await expect(page.locator('#reps-input')).toHaveValue('5');
});
test('3: after sets to failure they open on 5, and after sets of 5 nothing says beat it', async ({ page }) => {
  const body = r => ({ weight: 190, entered: 0, reps: r, repsDisplay: String(r), display: `BW × ${r}`, timestamp: 1 });
  await open(page, logsOf(['push-a', 'explosive-pushup', 'to failure'], [3, [body(14), body(11)]]), ['push-a', 'explosive-pushup']);
  await expect(page.locator('#reps-input')).toHaveValue('5');
  await expect(note(page)).toHaveText('New rep range: starting at 5');
  await open(page, logsOf(['push-a', 'explosive-pushup', '5'], [6, [body(5), body(5)]], [3, [body(5), body(5)]]), ['push-a', 'explosive-pushup']);
  await expect(note(page)).toHaveText('Last time 5 reps. Keep every one fast');
  await expect(coach(page)).toHaveCount(0);
});

test('4: no tip sets a time to hold, or a rep count to earn weight, that a plan gives another number for', () => {
  const tips = fs.readFileSync(path.join(__dirname, '../js/tips.js'), 'utf8');
  expect(tips.match(/Aim for \d+[^"]*seconds/g)).toBeNull();
  expect(tips).not.toContain('once 10 clean reps');
});
