// The first-run quiz and program switching (v0.43).
// A phone with nothing on it gets the quiz; a phone with history never does.
const { test, expect } = require('./no-splash');
const folder = require('./folder.js');
const { sayYes } = require('./ask');

async function waitSplash(page) {
  await expect(page.locator('#splash')).toHaveCount(0, { timeout: 10000 });
}

// Answer the quiz by its visible labels: figure, days, experience, goal.
// v0.55: About you (age, body weight) comes after the figure; it is filled
// with 45 and 190 lb unless the test fills it itself.
async function answer(page, labels) {
  await pickView(page);
  for (const [i, l] of labels.entries()) {
    await page.locator('.quiz-opt', { has: page.locator('.quiz-opt-label', { hasText: new RegExp('^' + l + '$', 'i') }) }).click();
    if (i === 0) await aboutYou(page, 45, 190);
  }
}
// v0.65: setup opens with Pick your view. A retake doesn't have it.
async function pickView(page) {
  await expect(page.locator('#quiz-title')).toBeVisible();
  if (await page.locator('#view-go').count()) await page.locator('#view-go').click();
}
async function aboutYou(page, age, bw) {
  await expect(page.locator('#quiz-age')).toBeVisible();
  await page.locator('#quiz-age').fill(String(age));
  await page.locator('#quiz-bw').fill(String(bw));
  await page.locator('#quiz-about-go').click();
  await expect(page.locator('#quiz-age')).toHaveCount(0);
}

test('a fresh phone gets the quiz, and five taps (plus About you) pick the program', async ({ page }) => {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto('/index.html');
  await waitSplash(page);
  await expect(page.locator('#quiz-overlay')).toBeVisible();
  await expect(page.locator('#release-overlay')).toHaveCount(0);
  await answer(page, ['Female', '4', 'New to it', 'Build muscle']);
  await expect(page.locator('#quiz-title')).toHaveText(/upper\/lower/i);
  await page.locator('#quiz-go').click();             // tap 5
  await expect(page.locator('#quiz-overlay')).toHaveCount(0);
  await expect(page.locator('.ro-name')).toHaveText('Bench Upper');
  const s = await page.evaluate(() => JSON.parse(localStorage.getItem('forge_settings')));
  // v0.52: a picked program also carries when it was picked.
  expect(s.program).toEqual({ id: 'ul4', goal: 'hypertrophy', days: 4, experience: 'new', startedAt: expect.any(String) });
  expect(s.figure).toBe('female');
  // Hypertrophy rep ranges on the main lift.
  await page.locator('.start-btn').click();
  await page.locator('.start-confirm').click();
  await expect(page.locator('.wo-item', { hasText: 'Barbell Flat Bench Press' })).toContainText('10-12');
  // A reload keeps the program and never shows the quiz again.
  await page.reload();
  await waitSplash(page);
  await expect(page.locator('#quiz-overlay')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('the mapping: days and experience pick the split', async ({ page }) => {
  const cases = [
    [['Male', '2', 'Experienced', 'Get stronger'], /full body restart/i],
    // v0.52: new lifters get the machine restart at 3 days, returners Full Body 3.
    [['Male', '3', 'New to it', 'Get stronger'], /full body restart/i],
    [['Male', '3', 'Coming back', 'Get stronger'], /full body 3/i],
    [['Male', '3', 'Experienced', 'Get stronger'], /upper\/lower\/full/i],
    [['Male', '5', 'New to it', 'Get stronger'], /^upper\/lower$/i],
    [['Male', '6', 'Experienced', 'Get stronger'], /rolling ppl/i]
  ];
  await page.goto('/index.html');
  await waitSplash(page);
  for (const [labels, title] of cases) {
    await answer(page, labels);
    await expect(page.locator('#quiz-title')).toHaveText(title);
    for (let i = 0; i < 5; i++) await page.locator('.quiz-back').click();   // v0.55: About you is a step too
  }
});

test('Skip on the first screen gives Full Body Restart, general fitness', async ({ page }) => {
  await page.goto('/index.html');
  await waitSplash(page);
  await page.locator('.quiz-skip').click();
  await expect(page.locator('.ro-name')).toHaveText('Leg Press Restart');
  const s = await page.evaluate(() => JSON.parse(localStorage.getItem('forge_settings')));
  // v0.52: a picked program also carries when it was picked.
  expect(s.program).toEqual({ id: 'fb-restart', goal: 'general', days: 3, experience: 'new', startedAt: expect.any(String) });
  expect(s.figure).toBe('male');
});

test('a phone with v0.42 history keeps PH-PPL and sees no quiz', async ({ page }) => {
  // Seed from another page on the same address (the app writes on unload).
  await page.goto('/seed.html');
  await page.evaluate(() => {
    const at = new Date(Date.now() - 86400000).toISOString();
    localStorage.setItem('forge_logs', JSON.stringify({ 'push-a': [{ dayId: 'push-a', slotId: 'push-a', size: 'normal', date: at, completedAt: at, durationMin: 60,
      exercises: [{ id: 'bb-flat-bench', name: 'Barbell Flat Bench Press', sets: [{ weight: 185, entered: 185, reps: 5, repsDisplay: '5', display: '185 × 5', timestamp: 1 }], completed: true }] }] }));
    localStorage.setItem('forge_settings', JSON.stringify({ bodyWeight: 190, workoutSize: 'extended', weightUnit: 'lbs', sizeShift: 33 }));
    localStorage.setItem('forge_seenRelease', JSON.stringify('v0.42'));
  });
  await page.goto('/index.html');
  await waitSplash(page);
  await expect(page.locator('#quiz-overlay')).toHaveCount(0);
  await expect(page.locator('#release-overlay')).toBeVisible({ timeout: 5000 });
  await page.locator('#release-ack').click();
  await expect(page.locator('.ro-name')).toHaveText('Heavy Pull');
  const s = await page.evaluate(() => JSON.parse(localStorage.getItem('forge_settings')));
  expect(s.program).toEqual({ id: 'ph-ppl' });
  expect(s.workoutSize).toBe('extended');
  expect(s.bodyWeight).toBe(190);
});

test('switching program in Settings keeps history readable', async ({ page }) => {
  await page.goto('/index.html');
  await waitSplash(page);
  await answer(page, ['Male', '3', 'Coming back', 'General fitness']);
  await page.locator('#quiz-go').click();
  // Log a Squat Day (Full Body 3) session through the app.
  await page.locator('.start-btn').click();
  await page.locator('.start-confirm').click();
  await page.locator('.wo-item', { hasText: 'Barbell Back Squat' }).click();
  await page.locator('#weight-input').fill('135');
  await page.locator('#reps-input').fill('8');
  await page.locator('button.save-set-btn', { hasText: 'Save set' }).click();
  await page.locator('.back-btn').first().click();
  await page.locator('.ov-head .skip-btn', { hasText: 'End' }).click();
  await sayYes(page);
  await page.locator('.complete-btn').click();
  await expect(page.locator('.ro-name')).toHaveText('Deadlift Day');
  // Settings > Change program > Power/Hypertrophy PPL.
  await page.click('.nav-item[data-tab="settings"]');
  await folder(page, 'plan');
  await page.locator('button', { hasText: 'Change program' }).click();
  await page.locator('.pick-row', { hasText: 'Power/Hypertrophy PPL' }).click();
  await sayYes(page);
  await expect(page.locator('#set-line-plan')).toContainText('Power/Hypertrophy PPL');
  await page.click('.nav-item[data-tab="home"]');
  await expect(page.locator('.ro-name')).toHaveText('Heavy Push');
  // The Squat Day session is still on the calendar, marked and readable.
  await page.click('.nav-item[data-tab="tracker"]');
  await page.locator('.cal-day.worked').first().click();
  await expect(page.locator('.day-stat-name').first()).toHaveText('Squat Day');
  const cd = await page.evaluate(() => JSON.parse(localStorage.getItem('forge_completedDays')));
  expect(cd.map(c => c.dayId)).toContain('fb3-a');
});

test('the result explains fewer days, only when it gives fewer', async ({ page }) => {
  const cases = [
    [['Male', '3', 'New to it', 'Get stronger'], 'Starting at 2 days on machines while you learn.'],
    [['Male', '5', 'New to it', 'Get stronger'], 'Starting at 4 days while you learn the lifts.'],
    [['Male', '6', 'New to it', 'Build muscle'], 'Starting at 4 days while you learn the lifts.'],
    [['Male', '2', 'Coming back', 'Get stronger'], null],
    [['Male', '3', 'Coming back', 'Get stronger'], null],
    [['Male', '4', 'New to it', 'Get stronger'], null],
    [['Male', '6', 'Experienced', 'Get stronger'], null]
  ];
  await page.goto('/index.html');
  await waitSplash(page);
  for (const [labels, reason] of cases) {
    await answer(page, labels);
    if (reason) await expect(page.locator('#quiz-reason')).toHaveText(reason);
    else await expect(page.locator('#quiz-reason')).toHaveCount(0);
    for (let i = 0; i < 5; i++) await page.locator('.quiz-back').click();   // v0.55: About you is a step too
  }
});

test('the result offers the suggestion or a pick from the list', async ({ page }) => {
  await page.goto('/index.html');
  await waitSplash(page);
  await answer(page, ['Female', '3', 'Coming back', 'Build muscle']);
  await expect(page.locator('#quiz-go')).toContainText(/full body 3/i);
  await page.locator('#quiz-own').click();
  await expect(page.locator('.quiz-opt')).toHaveCount(8);   // v0.61: Arnold and Bro
  await expect(page.locator('.quiz-opt', { hasText: 'Suggested' })).toContainText('Full Body 3');
  // Back returns to the suggestion, then into the list again.
  await page.locator('.quiz-back').click();
  await expect(page.locator('#quiz-go')).toBeVisible();
  await page.locator('#quiz-own').click();
  await page.locator('.quiz-opt', { hasText: 'Rolling PPL' }).click();
  await expect(page.locator('#quiz-overlay')).toHaveCount(0);
  await expect(page.locator('.ro-name')).toHaveText('Push');
  const s = await page.evaluate(() => JSON.parse(localStorage.getItem('forge_settings')));
  // v0.52: a picked program also carries when it was picked.
  expect(s.program).toEqual({ id: 'rppl', goal: 'hypertrophy', days: 3, experience: 'returning', startedAt: expect.any(String) });
  expect(s.figure).toBe('female');
});

// ---- v0.55: About you (age and body weight) ----
test('About you saves age and body weight, and Settings shows both', async ({ page }) => {
  await page.goto('/index.html');
  await waitSplash(page);
  await pickView(page);
  await page.getByRole('button', { name: 'Male', exact: true }).click();
  await expect(page.locator('#quiz-title')).toHaveText('About you');
  await page.locator('#quiz-age').fill('52');
  await page.locator('#quiz-bw').fill('205');
  await page.locator('#quiz-about-go').click();
  for (const l of ['3', 'Coming back', 'Get stronger']) {
    await page.locator('.quiz-opt', { has: page.locator('.quiz-opt-label', { hasText: new RegExp('^' + l + '$', 'i') }) }).click();
  }
  await page.locator('#quiz-go').click();
  const s = await page.evaluate(() => JSON.parse(localStorage.getItem('forge_settings')));
  expect(s.age).toBe(52);
  expect(s.bodyWeight).toBe(205);
  expect(s.weightUnit).toBe('lbs');
  await page.click('.nav-item[data-tab="settings"]');
  await folder(page, 'you');
  await expect(page.locator('#settings-age')).toHaveValue('52');
  await expect(page.locator('#settings-bw')).toHaveValue('205');
});

test('About you in kg saves lb behind it and switches the app to kg', async ({ page }) => {
  await page.goto('/index.html');
  await waitSplash(page);
  await pickView(page);
  await page.getByRole('button', { name: 'Female', exact: true }).click();
  await page.locator('#quiz-age').fill('41');
  await page.locator('#quiz-unit button', { hasText: 'kg' }).click();
  await expect(page.locator('#quiz-age')).toHaveValue('41');   // the unit switch keeps what was typed
  await page.locator('#quiz-bw').fill('70');
  await page.locator('#quiz-unit button', { hasText: 'lb' }).click();
  await expect(page.locator('#quiz-bw')).toHaveValue('154.3');   // a typed weight converts, it doesn't jump
  await page.locator('#quiz-unit button', { hasText: 'kg' }).click();
  await page.locator('#quiz-bw').fill('70');
  await page.locator('#quiz-about-go').click();
  await page.locator('.quiz-skip').click();
  const s = await page.evaluate(() => JSON.parse(localStorage.getItem('forge_settings')));
  expect(s.age).toBe(41);
  expect(s.weightUnit).toBe('kg');
  expect(Math.abs(s.bodyWeight - 70 * 2.20462262185)).toBeLessThan(0.01);
});

test('About you refuses an age or body weight that makes no sense, and asks again', async ({ page }) => {
  await page.goto('/index.html');
  await waitSplash(page);
  await pickView(page);
  await page.getByRole('button', { name: 'Male', exact: true }).click();
  await page.locator('#quiz-age').fill('7');
  await page.locator('#quiz-bw').fill('190');
  await page.locator('#quiz-about-go').click();
  await expect(page.locator('#quiz-about-err')).toContainText('13 to 100');
  await page.locator('#quiz-age').fill('60');
  await page.locator('#quiz-bw').fill('9000');
  await page.locator('#quiz-about-go').click();
  await expect(page.locator('#quiz-about-err')).toContainText('between 50 and 800');
  await page.locator('#quiz-bw').fill('180');
  await page.locator('#quiz-about-go').click();
  await expect(page.locator('#quiz-title')).toHaveText(/days a week/i);
});

test('a phone from before v0.55 adds age in Settings; blank leaves it unset; a backup carries it', async ({ page }, info) => {
  await page.goto('/seed.html');
  await page.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('forge_settings', JSON.stringify({ bodyWeight: 190, workoutSize: 'normal', weightUnit: 'lbs', program: { id: 'ph-ppl' } }));
    localStorage.setItem('forge_seenRelease', JSON.stringify('v9.99'));
  });
  await page.goto('/index.html');
  await waitSplash(page);
  await expect(page.locator('#quiz-overlay')).toHaveCount(0);   // never forced through the quiz
  await page.click('.nav-item[data-tab="settings"]');
  await folder(page, 'you');
  await expect(page.locator('#settings-age')).toHaveValue('');
  await page.locator('#settings-age').fill('58');
  await page.locator('button', { hasText: /^Save$/ }).click();
  await sayYes(page);
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('forge_settings')).age)).toBe(58);
  await page.click('.nav-item[data-tab="settings"]');
  const dl = page.waitForEvent('download');
  await page.locator('#backup-btn').click();
  const file = info.outputPath('backup.json');
  await (await dl).saveAs(file);
  expect(JSON.parse(require('fs').readFileSync(file, 'utf8')).settings.age).toBe(58);
});
