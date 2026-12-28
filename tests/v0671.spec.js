// v0.67.1: three small fixes to the setup quiz. Skip keeps what was answered,
// age and body weight may stay blank (and blank is never saved as a number),
// and New to it covers someone under a year in.
const fs = require('fs');
const { test, expect } = require('./no-splash');
const folder = require('./folder.js');
const { sayYes, sayOK } = require('./ask');

const settings = page => page.evaluate(() => JSON.parse(localStorage.getItem('forge_settings')));
async function seeded(page, { set, logs, url = '/index.html' } = {}) {
  await page.goto('/seed.html');
  await page.evaluate(([s, l]) => {
    localStorage.clear(); sessionStorage.clear();
    if (s) localStorage.setItem('forge_settings', JSON.stringify(s));
    if (l) localStorage.setItem('forge_logs', JSON.stringify(l));
    if (s) localStorage.setItem('forge_seenRelease', JSON.stringify('v9.99'));
  }, [set || null, logs || null]);
  await page.goto(url);
  await expect(page.locator('#splash')).toHaveCount(0, { timeout: 10000 });
}
const title = page => page.locator('#quiz-title');
const pick = (page, l) => page.locator('.quiz-opt', { has: page.locator('.quiz-opt-label', { hasText: new RegExp('^' + l + '$', 'i') }) }).click();
const PLAN = { bodyWeight: 200, bwSet: true, age: 44, workoutSize: 'light', weightUnit: 'lbs', sizeShift: 33, restPreset: 'short', program: { id: 'ph-ppl' } };
const BARE = { bodyWeight: 180, workoutSize: 'light', weightUnit: 'lbs', sizeShift: 33, restPreset: 'short', program: { id: 'fb3', goal: 'general' } };   // what Skip left behind until now
const yesterday = new Date(Date.now() - 864e5).toISOString();

// ---- 1. Skip ----
// Each step answers one more screen, then Skip. What was answered stays; the
// rest is 3 days, new, general.
const STEPS = [
  { skipOn: 'Pick your view', want: { id: 'fb-restart', days: 3, experience: 'new', goal: 'general' }, first: 'Leg Press Restart' },
  { skipOn: 'Who\u2019s training?', do: p => p.locator('#view-go').click(), want: { id: 'fb-restart', days: 3, experience: 'new', goal: 'general' } },
  { skipOn: 'About you', do: p => pick(p, 'Female'), want: { id: 'fb-restart', days: 3, experience: 'new', goal: 'general' }, figure: 'female' },
  { skipOn: 'Days a week?', do: async p => { await p.fill('#quiz-age', '52'); await p.fill('#quiz-bw', '205'); await p.locator('#quiz-about-go').click(); }, want: { id: 'fb-restart', days: 3, experience: 'new', goal: 'general' }, figure: 'female', age: 52, bw: 205 },
  { skipOn: 'Lifting experience?', do: p => pick(p, '5'), want: { id: 'ul4', days: 5, experience: 'new', goal: 'general' }, figure: 'female', age: 52, bw: 205 },
  { skipOn: 'Main goal?', do: p => pick(p, 'Experienced'), want: { id: 'rppl', days: 5, experience: 'experienced', goal: 'general' }, figure: 'female', age: 52, bw: 205 }
];
STEPS.forEach((step, n) => test(`Skip on "${step.skipOn}" keeps every answer before it`, async ({ page }) => {
  await seeded(page);
  for (let i = 1; i <= n; i++) await STEPS[i].do(page);
  await expect(title(page)).toHaveText(step.skipOn);
  await page.locator('.quiz-skip').click();
  await expect(page.locator('#quiz-overlay')).toHaveCount(0);
  const s = await settings(page);
  expect(s.program).toMatchObject(step.want);
  expect(s.program.startedAt).toBeTruthy();
  expect(s.figure).toBe(step.figure || 'male');
  expect(s.age).toBe(step.age);
  expect(s.bodyWeight).toBe(step.bw);
  expect(s.bwSet).toBe(step.bw ? true : undefined);
  if (step.first) await expect(page.locator('.ro-name')).toHaveText(step.first);
}));

test('Skip after going back keeps the later answers, and a number typed without Next', async ({ page }) => {
  await seeded(page);
  await page.locator('#view-go').click();
  await pick(page, 'Male');
  await page.locator('#quiz-about-go').click();
  await pick(page, '4');
  await pick(page, 'Coming back');
  for (let i = 0; i < 3; i++) await page.locator('.quiz-back').click();
  await expect(title(page)).toHaveText('About you');
  await page.fill('#quiz-age', '61');
  await page.fill('#quiz-bw', '9000');          // can't be right: left out, and Skip still works
  await page.locator('.quiz-skip').click();
  const s = await settings(page);
  expect(s.program).toMatchObject({ id: 'ul4', days: 4, experience: 'returning', goal: 'general' });
  expect(s.age).toBe(61);
  expect('bodyWeight' in s).toBe(false);
});

// ---- 2. A blank age or body weight ----
for (const [age, bw] of [['', ''], ['47', ''], ['', '180']]) {
  test(`About you takes age "${age}" and body weight "${bw}", and saves only what was typed`, async ({ page }) => {
    await seeded(page);
    await page.locator('#view-go').click();
    await pick(page, 'Male');
    await page.fill('#quiz-age', age);
    await page.fill('#quiz-bw', bw);
    await page.locator('#quiz-about-go').click();
    await expect(title(page)).toHaveText('Days a week?');
    for (const l of ['3', 'Coming back', 'Build muscle']) await pick(page, l);
    await page.locator('#quiz-go').click();
    const s = await settings(page);
    expect(s.program).toMatchObject({ id: 'fb3', days: 3, experience: 'returning', goal: 'hypertrophy' });
    expect('age' in s).toBe(!!age);
    expect('bodyWeight' in s).toBe(!!bw);
    if (bw) expect(s).toMatchObject({ bodyWeight: 180, bwSet: true });
    await page.click('.nav-item[data-tab="settings"]');
    await expect(page.locator('#set-line-you')).toHaveText(bw ? '180 lb, no age set' : age ? 'No body weight set, age 47' : 'No body weight or age set');
    await folder(page, 'you');
    await expect(page.locator('#settings-bw')).toHaveValue(bw);
    await expect(page.locator('#settings-bw')).toHaveAttribute('placeholder', 'Not set');
    await expect(page.locator('#settings-age')).toHaveValue(age);
  });
}

test('a number that can\'t be right still asks, a 0 included; emptying the box is enough to go on', async ({ page }) => {
  await seeded(page);
  await page.locator('#view-go').click();
  await pick(page, 'Male');
  await page.fill('#quiz-bw', '0');
  await page.locator('#quiz-about-go').click();
  await expect(page.locator('#quiz-about-err')).toContainText('or leave it blank');
  await page.fill('#quiz-bw', '');
  await page.fill('#quiz-age', '7');
  await page.locator('#quiz-about-go').click();
  await expect(page.locator('#quiz-about-err')).toContainText('13 to 100, or leave it blank');
  await page.fill('#quiz-age', '');
  await page.locator('#quiz-about-go').click();
  await expect(title(page)).toHaveText('Days a week?');
});

test('kg picked with no body weight still makes the app kg', async ({ page }) => {
  await seeded(page);
  await page.locator('#view-go').click();
  await pick(page, 'Male');
  await page.locator('#quiz-unit button', { hasText: 'kg' }).click();
  await page.locator('#quiz-about-go').click();
  await page.locator('.quiz-skip').click();
  const s = await settings(page);
  expect(s.weightUnit).toBe('kg');
  expect('bodyWeight' in s).toBe(false);
});

test('Settings: with none set, 180 can be typed and saved; emptied and saved, it is not set again', async ({ page }) => {
  for (const set of [BARE, Object.assign({}, BARE, { bodyWeight: undefined })]) {
    await seeded(page, { set });
    await page.click('.nav-item[data-tab="settings"]');
    await expect(page.locator('#set-line-you')).toHaveText('No body weight or age set');
    await folder(page, 'you');
    await expect(page.locator('#settings-save-row')).toBeHidden();
    await page.fill('#settings-bw', '180');
    await page.locator('#settings-save-row .start-btn').click();
    await sayYes(page);
    await expect(page.locator('#set-line-you')).toHaveText('180 lb, no age set');
    expect(await settings(page)).toMatchObject({ bodyWeight: 180, bwSet: true });
    await page.fill('#settings-bw', '');
    await page.locator('#settings-save-row .start-btn').click();
    await sayYes(page);
    await expect(page.locator('#set-line-you')).toHaveText('No body weight or age set');
    expect('bodyWeight' in await settings(page)).toBe(false);
  }
});

test('an age saved alone never makes the old 180 lb default count as typed', async ({ page }) => {
  await seeded(page, { set: BARE });
  await page.click('.nav-item[data-tab="settings"]');
  await folder(page, 'you');
  await page.fill('#settings-age', '45');
  await page.locator('#settings-save-row .start-btn').click();
  await sayYes(page);
  await expect(page.locator('#set-line-you')).toHaveText('No body weight set, age 45');
  expect('bodyWeight' in await settings(page)).toBe(false);
  // A unit change with the box blank saves no weight either.
  await folder(page, 'units');
  await page.locator('#units-weight button', { hasText: /^kg$/ }).click();
  await expect(page.locator('#set-line-you')).toHaveText('No body weight set, age 45');
  expect('bodyWeight' in await settings(page)).toBe(false);
});

test('a body weight emptied but not saved stays emptied through a unit change', async ({ page }) => {
  await seeded(page, { set: PLAN });
  await page.click('.nav-item[data-tab="settings"]');
  await folder(page, 'you');
  await page.fill('#settings-bw', '');
  await folder(page, 'units');
  await page.locator('#units-weight button', { hasText: /^kg$/ }).click();
  await expect(page.locator('#set-line-you')).toHaveText('Not saved yet');
  await expect(page.locator('#settings-bw')).toHaveValue('');
  expect((await settings(page)).bodyWeight).toBe(200);          // nothing is saved until Save
});

test('letters a number box lets through are asked about, never taken for a blank (browser)', async ({ page }) => {
  await seeded(page);
  await page.locator('#view-go').click();
  await pick(page, 'Male');
  await page.locator('#quiz-bw').press('e');
  await page.locator('#quiz-about-go').click();
  await expect(page.locator('#quiz-about-err')).toContainText('between 50 and 800');
  await page.locator('#quiz-about-go').click();                 // the box is empty now
  await page.locator('.quiz-skip').click();
  await page.click('.nav-item[data-tab="settings"]');
  await folder(page, 'you');
  await page.locator('#settings-bw').press('e');
  await expect(page.locator('#set-line-you')).toHaveText('Not saved yet');
  await page.locator('#settings-save-row .start-btn').click();
  expect(await sayOK(page)).toContain('Check your body weight');
  expect('bodyWeight' in await settings(page)).toBe(false);
});

test('dips and pull-ups log the same with no body weight; the recap leaves calories out', async ({ page }) => {
  const got = [];
  for (const set of [Object.assign({}, PLAN, { bodyWeight: undefined, bwSet: undefined, age: 44 }), Object.assign({}, PLAN, { bodyWeight: 180 })]) {
    await seeded(page, { set });
    const seen = [];
    for (const [d, name, id] of [['push-a', 'Dips', 'weighted-dips-a'], ['pull-a', 'Pull-Ups', 'weighted-pullup']]) {
      await page.evaluate(d => { FORGE.pickDay(d); FORGE.startWorkout(); }, d);
      await page.locator('.wo-item', { hasText: name }).first().click();
      seen.push(await page.inputValue('#weight-input'), await page.locator('#bw-readout').textContent());
      for (const side of ['last', 'first']) {   // + to BW+5, then back to 0: no record in between
        await page.locator('.load-adj')[side]().click();
        await page.fill('#reps-input', '6');
        await page.waitForTimeout(550);         // a second Save this soon is a double tap
        await page.locator('button.save-set-btn', { hasText: 'Save set' }).click();
      }
      seen.push(await page.evaluate(id => JSON.parse(localStorage.getItem('forge_activeWorkout')).activeWorkoutLog.exercises.find(e => e.id === id).sets.map(x => x.display), id));
      await page.locator('.back-btn').first().click();
      await page.locator('.ov-head .skip-btn', { hasText: 'End' }).click();
      await sayYes(page);
      await expect(page.locator('.recap')).toBeVisible();
      const log = await page.evaluate(d => JSON.parse(localStorage.getItem('forge_logs'))[d][0], d);
      expect(log.bw).toBe(set.bodyWeight);
      await page.locator('.complete-btn').click();
    }
    got.push(seen);
  }
  expect(got[0]).toEqual(got[1]);
  expect(got[0][2]).toEqual(['BW+5 × 6', 'BW+0 × 6']);
});

test('calories and the volume note with and without a body weight', async ({ page }) => {
  const dips = [{ weight: 205, entered: 25, reps: 8, repsDisplay: '8', display: 'BW+25 × 8', timestamp: 1 }];
  const logs = { 'push-a': [{ dayId: 'push-a', slotId: 'push-a', size: 'light', date: yesterday, completedAt: yesterday, durationMin: 60, exercises: [{ id: 'weighted-dips-a', name: 'Weighted Dips', completed: true, sets: dips }] }] };
  for (const [set, none] of [[Object.assign({}, PLAN, { bodyWeight: undefined, bwSet: undefined }), true], [BARE, true], [PLAN, false]]) {
    await seeded(page, { set, logs });
    await page.locator('.wk-day.worked, .wk-day[onclick]').first().click();
    await page.locator('#info-panel-content .day-stat-recap').first().click();
    await expect(page.locator('#info-panel-content .rc-banner')).toBeVisible();
    await expect(page.locator('#info-panel-content .rc-kcal')).toHaveCount(none ? 0 : 1);
    await page.evaluate(() => { FORGE.dismissPanel(); FORGE.openHistory('weighted-dips-a'); FORGE.histMetric('volume'); });
    await expect(page.locator('#info-panel-content')).toContainText(none ? 'counts your body weight as 180 lb, because none is set' : 'your bodyweight minus the assist');
  }
});

test('a backup with only the old 180 lb default keeps this phone\'s weight; a typed one wins', async ({ page }, info) => {
  for (const [from, want] of [[BARE, 200], [Object.assign({}, BARE, { bwSet: true }), 180], [Object.assign({}, BARE, { bodyWeight: undefined }), 200]]) {
    const file = info.outputPath('b.json');
    fs.writeFileSync(file, JSON.stringify({ settings: from, logs: {} }));
    await seeded(page, { set: PLAN });
    await page.click('.nav-item[data-tab="settings"]');
    await page.setInputFiles('#import-file', file);
    await sayYes(page);
    expect(await sayOK(page)).toContain('Data restored');
    expect(await settings(page)).toMatchObject({ bodyWeight: want, bwSet: true });
  }
});

test('a retake: Cancel after emptying both boxes changes nothing; finishing unsets them', async ({ page }) => {
  await seeded(page, { set: PLAN });
  const before = await settings(page);
  const retake = async () => {
    await page.evaluate(() => { FORGE.openProgramSheet(); FORGE.retakeQuiz(); });
    await pick(page, 'Male');
    await expect(page.locator('#quiz-age')).toHaveValue('44');
    await expect(page.locator('#quiz-bw')).toHaveValue('200');
    await page.fill('#quiz-age', '');
    await page.fill('#quiz-bw', '');
    await page.locator('#quiz-about-go').click();
    await expect(title(page)).toHaveText('Days a week?');
  };
  await retake();
  await expect(page.locator('.quiz-skip')).toHaveText('Cancel');
  await page.locator('.quiz-skip').click();
  expect(await settings(page)).toEqual(before);
  await retake();
  for (const l of ['4', 'Coming back', 'Get stronger']) await pick(page, l);
  await page.locator('#quiz-go').click();
  const s = await settings(page);
  expect('age' in s || 'bodyWeight' in s || 'bwSet' in s).toBe(false);
  expect(s.program).toMatchObject({ id: 'ul4', goal: 'power' });
});

for (const [w, h] of [[320, 568], [320, 640], [360, 740]]) for (const v of ['classic', 'ez']) {
  test(`${v} at ${w} x ${h}: About you with its longest message keeps Next full height, Skip in reach, nothing sticks out (layout)`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await seeded(page);
    if (v === 'ez') await page.locator('.view-tabs button').nth(1).click();
    await expect(page.locator('#view-go')).toContainText(v === 'ez' ? 'EZ' : 'Classic');
    await page.locator('#view-go').click();
    await pick(page, 'Male');
    await page.locator('#quiz-unit button', { hasText: 'kg' }).click();
    await page.fill('#quiz-bw', '9000');
    await page.locator('#quiz-about-go').click();
    await expect(page.locator('#quiz-about-err')).toContainText('or leave it blank');
    expect((await page.locator('#quiz-about-go').boundingBox()).height).toBeGreaterThanOrEqual(51);
    await page.locator('.quiz-skip').scrollIntoViewIfNeeded();
    await expect(page.locator('.quiz-skip')).toBeInViewport({ ratio: 1 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    expect(await page.locator('.quiz-card').evaluate(e => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(0);
  });
}

// ---- 3. Lifting experience ----
test('New to it covers someone under a year in; the other two read as before', async ({ page }) => {
  await seeded(page);
  await page.locator('#view-go').click();
  await pick(page, 'Male');
  await page.locator('#quiz-about-go').click();
  await pick(page, '3');
  expect(await page.locator('.quiz-opt-label').allTextContents()).toEqual(['New to it', 'Coming back', 'Experienced']);
  expect(await page.locator('.quiz-opt-sub').allTextContents()).toEqual(['Just starting, or under a year in', 'Lifted before, time off since', 'A year or more, at home with the barbell lifts']);
});

// ---- A full run is as it was ----
const WAS = {   // v0.67, days by experience
  2: ['fb-restart', 'fb-restart', 'fb-restart'], 3: ['fb-restart', 'fb3', 'ulf'], 4: ['ul4', 'ul4', 'ul4'], 5: ['ul4', 'rppl', 'rppl'], 6: ['ul4', 'rppl', 'rppl']
};
const EXP = [['New to it', 'new'], ['Coming back', 'returning'], ['Experienced', 'experienced']];
const GOALS = [['Get stronger', 'power'], ['Build muscle', 'hypertrophy'], ['General fitness', 'general']];
Object.keys(WAS).forEach(days => test(`a full run at ${days} days gives the same plan as before, for every experience and goal`, async ({ page }) => {
  for (const [i, [label, exp]] of EXP.entries()) for (const [goal, gid] of GOALS) {
    await seeded(page);
    await page.locator('#view-go').click();
    await pick(page, 'Male');
    await page.fill('#quiz-age', '45');
    await page.fill('#quiz-bw', '190');
    await page.locator('#quiz-about-go').click();
    for (const l of [days, label, goal]) await pick(page, l);
    await page.locator('#quiz-go').click();
    const s = await settings(page);
    expect(s.program).toEqual({ id: WAS[days][i], goal: gid, days: Number(days), experience: exp, startedAt: expect.any(String) });
    expect(s).toMatchObject({ age: 45, bodyWeight: 190, bwSet: true, figure: 'male', weightUnit: 'lbs' });
  }
}));
