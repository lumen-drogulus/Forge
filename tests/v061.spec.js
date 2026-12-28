// v0.61: Arnold Split and Bro Split (backlog 45). Pick my own only. The days
// answer sets the pace, never the workouts; Bro keeps muscle reps on any goal.
const { test, expect } = require('./no-splash');
const folder = require('./folder.js');
const fs = require('fs'), path = require('path'), vm = require('vm');

const BASE = { bodyWeight: 190, workoutSize: 'normal', weightUnit: 'lbs', sizeShift: 33, restPreset: 'short' };
const withProgram = program => Object.assign({}, BASE, { program });
const PLAIN = { id: 'fb3', goal: 'power', days: 4, experience: 'experienced' };

function load() {
  const ctx = { console };
  vm.createContext(ctx);
  const src = ['js/data.js', 'js/programs.js'].map(f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8')).join('\n');
  vm.runInContext(src + '\n;Object.assign(this, { PROGRAMS, buildProgram, ownReps, daysBetween });', ctx);
  return ctx;
}
async function open(page, settings) {
  await page.goto('/seed.html');
  await page.evaluate(s => {
    localStorage.clear();
    if (s) localStorage.setItem('forge_settings', JSON.stringify(s));
    localStorage.setItem('forge_seenRelease', JSON.stringify('v9.99'));
  }, settings);
  await page.goto('/index.html');
  await expect(page.locator('#splash')).toHaveCount(0, { timeout: 10000 });
}
async function sheet(page) {
  await page.click('.nav-item[data-tab="settings"]');
  await folder(page, 'plan');
  await page.getByRole('button', { name: 'Change program' }).click();
}
const row = (page, name) => page.locator('.pick-row', { hasText: name });
const day = (page, n) => page.locator('#program-days-row button', { hasText: String(n) });
const saved = page => page.evaluate(() => JSON.parse(localStorage.getItem('forge_settings')).program);

test('Bro runs muscle reps on every goal, Arnold follows the goal', () => {
  const { PROGRAMS, buildProgram, ownReps, daysBetween } = load();
  const strip = b => JSON.stringify(b.workouts);
  expect(strip(buildProgram(PROGRAMS.bro, 'power'))).toBe(strip(buildProgram(PROGRAMS.bro, 'general')));
  const reps = (p, g, d, m) => buildProgram(PROGRAMS[p], g).workouts[d].exercises.find(e => e.id === m).reps;
  expect(reps('bro', 'power', 'bro-legs', 'bb-back-squat')).toBe('10-12');
  expect(reps('arnold', 'power', 'arn-legs', 'bb-back-squat')).toBe('5');
  expect(reps('arnold', 'hypertrophy', 'arn-legs', 'bb-back-squat')).toBe('10-12');
  // The light press on shoulder day stays light on every goal, and is off Light.
  for (const g of ['power', 'hypertrophy', 'general']) {
    const e = buildProgram(PROGRAMS.arnold, g).workouts['arn-delts-arms'].exercises.find(x => x.id === 'machine-shoulder-press');
    expect([e.tier, e.reps, e.rpe]).toEqual([2, '10-12', '7']);
  }
  expect(Object.values(PROGRAMS).filter(ownReps).map(p => p.id)).toEqual(['ph-ppl', 'bro']);
  expect([2, 3, 4, 5, 6].map(n => daysBetween(PROGRAMS.bro, n))).toEqual([18, 12, 9, 7, 6]);
  expect([3, 6].map(n => daysBetween(PROGRAMS.arnold, n))).toEqual([7, 4]);
});

test('the quiz never suggests either split, and its list warns when days are thin', async ({ page }) => {
  await open(page, null);
  await page.locator('#view-go').click();   // v0.65: Pick your view comes first
  for (const l of ['Male', null, '3', 'Experienced', 'Get stronger']) {
    if (l === null) { await page.locator('#quiz-age').fill('45'); await page.locator('#quiz-bw').fill('190'); await page.locator('#quiz-about-go').click(); continue; }
    await page.locator('.quiz-opt', { has: page.locator('.quiz-opt-label', { hasText: new RegExp('^' + l + '$', 'i') }) }).click();
  }
  await page.locator('#quiz-own').click();
  await expect(page.locator('.quiz-sub')).toHaveText('Get stronger sets the reps, except on Power/Hypertrophy PPL and Bro Split.');
  const bro = page.locator('.quiz-opt', { hasText: 'Bro Split' });
  await expect(bro).toContainText('for muscle, not strength');
  await expect(bro).toContainText('At 3 days a week, each muscle comes round about every 12 days.');
  await expect(page.locator('.quiz-opt', { hasText: 'Arnold Split' })).not.toContainText('comes round');
  await expect(page.locator('.quiz-opt', { hasText: 'Suggested' })).not.toContainText(/Arnold|Bro/);
  await bro.click();
  await expect(page.locator('.ro-name')).toHaveText('Chest');
  expect(await saved(page)).toMatchObject({ id: 'bro', goal: 'power', days: 3 });
  await page.click('.nav-item[data-tab="settings"]');
  await expect(page.locator('#set-line-plan')).toHaveText('Bro Split, 3 days a week');
  await folder(page, 'plan');
  await expect(page.locator('#set-plan .settings-next')).toHaveText('Build muscle');
});

test('Settings asks for days with the last answer filled in', async ({ page }) => {
  await open(page, withProgram(PLAIN));
  await sheet(page);
  await expect(page.locator('#info-panel-content')).toContainText('Sets the reps on every program except Power/Hypertrophy PPL and Bro Split.');
  await row(page, 'Bro Split').click();
  await expect(day(page, 4)).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#program-days-line')).toHaveText('At 4 days a week, each muscle comes round about every 9 days. Upper/Lower fits 4 days better.');
  await day(page, 5).click();
  await expect(page.locator('#program-days-line')).not.toContainText('comes round');
  expect((await saved(page)).id).toBe('fb3');   // nothing changes until Start
  await page.locator('#program-days-go').click();
  await expect(page.locator('.info-panel.open')).toHaveCount(0);
  expect(await saved(page)).toMatchObject({ id: 'bro', goal: 'power', days: 5, experience: 'experienced' });
});

test('no saved answer means they have to pick, and All programs goes back', async ({ page }) => {
  await open(page, withProgram({ id: 'ph-ppl' }));
  await sheet(page);
  await page.locator('#program-goal-row button', { hasText: 'Get stronger' }).click();
  await row(page, 'Arnold Split').click();
  await expect(page.locator('#program-days-go')).toBeDisabled();
  await expect(page.locator('#program-days-row [aria-pressed="true"]')).toHaveCount(0);
  // Back keeps the goal just picked.
  await page.getByRole('button', { name: 'All programs' }).click();
  await expect(page.locator('#program-goal-row .on')).toHaveText('Get stronger');
  await row(page, 'Arnold Split').click();
  await expect(page.locator('#info-panel-content')).toContainText('Reps: Get stronger.');
  await day(page, 2).click();
  await expect(page.locator('#program-days-line')).toContainText('about every 11 days. Full Body Restart fits 2 days better.');
  await day(page, 6).click();
  await page.locator('#program-days-go').click();
  expect(await saved(page)).toMatchObject({ id: 'arnold', goal: 'power', days: 6 });
  await page.click('.nav-item[data-tab="home"]');
  await expect(page.locator('.ro-name')).toHaveText('Chest & Back');
});

test('changing only the days keeps your place in the split', async ({ page }) => {
  await open(page, withProgram({ id: 'arnold', goal: 'general', days: 3, startedAt: '2026-12-01T00:00:00.000Z' }));
  await sheet(page);
  await row(page, 'Arnold Split').click();
  await expect(page.locator('#program-days-go')).toContainText('Save');
  await day(page, 5).click();
  await page.locator('#program-days-go').click();
  expect(await saved(page)).toMatchObject({ id: 'arnold', days: 5, startedAt: '2026-12-01T00:00:00.000Z' });
});

test('Home minutes on both splits follow the rest preset', async ({ page }) => {
  await open(page, withProgram({ id: 'arnold', goal: 'hypertrophy', days: 6 }));
  await expect(page.locator('.ro-meta')).toContainText('~52 min');
  await open(page, Object.assign(withProgram({ id: 'arnold', goal: 'hypertrophy', days: 6 }), { restPreset: 'recommended' }));
  await expect(page.locator('.ro-meta')).toContainText('~58 min');
  await open(page, Object.assign(withProgram({ id: 'bro', goal: 'general', days: 5 }), { restPreset: 'long' }));
  await expect(page.locator('.ro-meta')).toContainText('~60 min');
});
