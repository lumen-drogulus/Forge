// v0.73: the tour. "Would you like us to show you around?" before setup, five
// stops in a made-up lifter's three months, then their own look and their own
// plan (backlog 26b, 31, 68, 155c). What matters most here: the phone's own
// workouts are byte for byte the same afterwards, however the tour is left.
const { test, expect } = require('./no-splash');
const { sayYes, sayNo, sayOK } = require('./ask');
const folder = require('./folder.js');
test.use({ tourAsks: true });

const DAY = 86400000;
const at = (off, h = 12) => { const d = new Date(); d.setDate(d.getDate() + off); d.setHours(h, 0, 0, 0); return d.toISOString(); };
const PPL = { bodyWeight: 190, bwSet: true, workoutSize: 'normal', weightUnit: 'lbs', sizeShift: 33, restPreset: 'recommended', program: { id: 'ph-ppl' } };
const set = (w, r) => ({ weight: w, entered: w, reps: r, repsDisplay: String(r), display: `${w} × ${r}`, timestamp: 1 });
const log = (dayId, off, id, name, w, reps) => ({ dayId, slotId: dayId, size: 'normal', date: at(off), completedAt: at(off), durationMin: 60, rest: 'recommended',
  exercises: [{ id, name, completed: true, target: String(reps), sets: [set(w, reps), set(w, reps), set(w, reps), set(w, reps)] }] });
// The same squat as in the sample, so a mix-up would show.
const LOGS = { 'push-a': [log('push-a', -3, 'bb-flat-bench', 'Barbell Flat Bench Press', 185, 5)], 'legs-a': [log('legs-a', -2, 'bb-back-squat', 'Barbell Back Squat', 225, 5)] };
const MINE = { settings: PPL, logs: LOGS, notes: { 'bb-back-squat': 'Rack on 12' }, activities: { done: [{ id: 'a1', on: at(-1).slice(0, 10), at: 1, kind: 'hike', secs: 3600 }], own: [] } };

const gone = page => expect(page.locator('#splash')).toHaveCount(0, { timeout: 10000 });
async function open(page, keys = {}, url = '/index.html') {
  await page.goto('/seed.html');
  await page.evaluate(k => {
    localStorage.clear(); sessionStorage.clear();
    Object.keys(k).forEach(n => localStorage.setItem('forge_' + n, JSON.stringify(k[n])));
  }, Object.keys(keys).length ? Object.assign({ seenRelease: 'v9.99', lastBackup: new Date().toISOString() }, keys) : {});
  await page.goto(url);
  await gone(page);
}
const phone = page => page.evaluate(() => JSON.parse(JSON.stringify(localStorage)));
const say = page => page.locator('#tour-say');
const stop = (page, n) => expect(page.locator('#tour-k')).toHaveText(`Sample · ${n} of 5`);
const next = page => page.locator('#tour-next').click();
const ring = (page, sel) => expect(page.locator(sel + '.tour-ring')).toHaveCount(1);
const begun = async page => { await expect(page.locator('#tour')).toBeVisible({ timeout: 10000 }); await stop(page, 1); };
const prGone = page => expect(page.locator('#pr-overlay.active')).toHaveCount(0, { timeout: 8000 });
const quizOpen = page => expect(page.locator('#quiz-overlay')).toBeVisible({ timeout: 10000 });
const out = page => expect.poll(() => page.evaluate(() => sessionStorage.getItem('forge_sandbox')), { timeout: 10000 }).toBeNull();

// Every tap the strip asks for.
async function walk(page) {
  await begun(page);
  await expect(say(page)).toHaveText('Two good weeks at 135. Take the step up?');
  await ring(page, '#coach-yes');
  await page.locator('#coach-yes').click();
  await stop(page, 2);
  await ring(page, '.exercise-actions button');
  await page.locator('.exercise-actions button').first().click();
  await expect(say(page)).toHaveText('Every move has one of these. Tap Next.');
  await next(page);
  await stop(page, 3);
  await expect(page.locator('.info-panel.open')).toHaveCount(0);
  await expect(page.locator('#weight-input')).toHaveValue('145');
  await expect(say(page)).toContainText('RPE 7-8 means 2 or 3 reps left');
  await ring(page, '.save-set-btn');
  await page.locator('.save-set-btn').click();
  await expect(page.locator('#pr-overlay')).toHaveClass(/active/);
  await expect(page.locator('#pr-overlay')).toContainText('145');
  await page.evaluate(() => document.getElementById('pr-overlay').click());
  await prGone(page);
  await expect(say(page)).toContainText('Tap Add a set');
  await ring(page, '.add-set-btn');
  await expect(page.locator('.set-indicator.done')).toHaveCount(3);
  await page.locator('.add-set-btn').click();
  await stop(page, 4);
  await expect(page.locator('.set-indicator')).toHaveCount(4);
  await expect(say(page)).toHaveText('A new record. Tap Trend to see the climb.');
  await ring(page, '.stat-tap');
  await page.locator('.stat-tap').click();
  await expect(say(page)).toHaveText('95 lb to 135, one step at a time.');
  await next(page);
  await stop(page, 5);
  await expect(page.locator('.exercise-name')).toHaveText('Dumbbell Bench Press');
  await ring(page, '#swap-btn');
  await page.locator('#swap-btn').click();
  await expect(say(page)).toHaveText('Same muscles, different move. Pick one.');
  await page.locator('.swap-row:not(.taken)').first().click();
  await expect(say(page)).toHaveText('Just today, or from now on.');
  await ring(page, '#swap-today');
  await page.locator('#swap-today').click();
  await expect(page.locator('#turn-overlay')).toBeVisible({ timeout: 6000 });
  await expect(page.locator('#tour')).toHaveCount(0);
  await expect(page.locator('body')).not.toHaveClass(/touring/);
}

// ----- The question -----
test('a phone with nothing on it is asked once, and No goes to setup for good', async ({ page }) => {
  await open(page);
  await expect(page.locator('#offer-overlay')).toContainText('Would you like us to show you around?');
  await expect(page.locator('#quiz-overlay')).toHaveCount(0);
  await page.locator('#offer-no').click();
  await quizOpen(page);
  await expect(page.locator('#quiz-title')).toHaveText('Pick your view');
  expect(await page.evaluate(() => sessionStorage.getItem('forge_sandbox'))).toBeNull();
  await page.reload();
  await quizOpen(page);
  await expect(page.locator('#offer-overlay')).toHaveCount(0);
});

test('a phone closed on the question is asked again', async ({ page }) => {
  await open(page);
  await expect(page.locator('#offer-overlay')).toBeVisible();
  await page.reload();
  await expect(page.locator('#offer-overlay')).toBeVisible({ timeout: 10000 });
});

test('a phone with workouts is never stopped: the tour is a button on What\'s new and in Settings', async ({ page }) => {
  await open(page, Object.assign({}, MINE, { seenRelease: 'v0.72' }));
  await expect(page.locator('#release-overlay')).toBeVisible();
  await expect(page.locator('#offer-overlay')).toHaveCount(0);
  await expect(page.locator('#release-tour')).toHaveText('Show me around');
  await page.locator('#release-ack').click();
  await expect(page.locator('#release-overlay')).toHaveCount(0);
  await expect(page.locator('#offer-overlay')).toHaveCount(0);
  await page.locator('.nav-item[data-tab="settings"]').click();
  await folder(page, 'about');
  await expect(page.locator('#tour-again')).toBeVisible();
});

test('the button on What\'s new opens the tour, and the card doesn\'t come back after it', async ({ page }) => {
  await open(page, Object.assign({}, MINE, { seenRelease: 'v0.72' }));
  await page.locator('#release-tour').click();
  await begun(page);
  await page.locator('#tour-x').click();
  await out(page);
  await gone(page);
  await expect(page.locator('.home-readout')).toBeVisible();
  await expect(page.locator('#release-overlay')).toHaveCount(0);
});

test('What\'s new has no tour button in the middle of a workout', async ({ page }) => {
  await open(page, MINE);
  await page.evaluate(() => { FORGE.startWorkout(); localStorage.setItem('forge_seenRelease', '"v0.72"'); });
  await page.reload();
  await expect(page.locator('#release-overlay')).toBeVisible({ timeout: 10000 });
  await expect(page.locator('#release-tour')).toHaveCount(0);
});

test('a ?try link asks on a phone with workouts too; Not now leaves everything alone', async ({ page }) => {
  await open(page, MINE, '/index.html?try');
  await expect(page.locator('#offer-overlay')).toBeVisible();
  expect(page.url()).not.toContain('try');
  const before = await phone(page);
  await expect(page.locator('#offer-no')).toHaveText('Not now');
  await page.locator('#offer-no').click();
  await expect(page.locator('#offer-overlay')).toHaveCount(0);
  await expect(page.locator('#quiz-overlay')).toHaveCount(0);
  const after = await phone(page);
  delete after.forge_tour;
  expect(after).toEqual(before);
});

// ----- The whole walk -----
test('new phone: every tap of the tour, then setup starts after the view step with the look picked', async ({ page }) => {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await open(page);
  await page.locator('#offer-yes').click();
  await walk(page);
  await expect(page.locator('#turn-overlay')).toContainText('That lifter was made up');
  await page.locator('#turn-view button').nth(1).click();
  await page.locator('#turn-theme button').nth(1).click();
  await expect(page.locator('html')).toHaveAttribute('data-view', 'ez');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await expect(page.locator('#turn-go')).toContainText('Set up my plan');
  await page.locator('#turn-go').click();
  await out(page);
  await quizOpen(page);
  await expect(page.locator('#quiz-title')).toHaveText('Who’s training?');
  await expect(page.locator('html')).toHaveAttribute('data-view', 'ez');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  // Nothing of the sample on the phone.
  const keys = await phone(page);
  expect(JSON.stringify(keys)).not.toContain('bb-back-squat');
  expect(Object.keys(keys).filter(k => /logs|prs|activeWorkout|sample|notes|coachNo|answers/.test(k) && !/^(\{\}|\[\]|null)$/.test(keys[k]))).toEqual([]);
  await page.locator('.quiz-skip').click();
  const s = await page.evaluate(() => JSON.parse(localStorage.getItem('forge_settings')));
  expect(s.view).toBe('ez');
  expect(s.theme).toBe('light');
  expect(s.program.id).toBe('fb-restart');
  expect(s.sizeShift).toBe(33);
  expect(s.bodyWeight || 0).toBe(0);   // the made-up lifter's 192 stays behind
  await expect(page.locator('.home-readout')).toBeVisible();
  expect(errors).toEqual([]);
});

test('own workouts: the whole tour changes nothing on the phone', async ({ page }) => {
  await open(page, MINE);
  const before = await phone(page);
  await page.locator('.nav-item[data-tab="settings"]').click();
  await folder(page, 'about');
  await page.locator('#tour-again').click();
  await walk(page);
  await expect(page.locator('.tour-look')).toHaveCount(0);
  await expect(page.locator('#turn-go')).toContainText('Back to my workouts');
  const during = await phone(page);
  delete during.forge_tour;
  expect(during).toEqual(before);
  await page.locator('#turn-go').click();
  await out(page);
  await gone(page);
  await expect(page.locator('.home-readout')).toBeVisible();
  await expect(page.locator('#quiz-overlay')).toHaveCount(0);
  const after = await phone(page);
  delete after.forge_tour;
  expect(after).toEqual(before);
});

test('their own look and figure come along into the sample', async ({ page }) => {
  await open(page, Object.assign({}, MINE, { settings: Object.assign({}, PPL, { view: 'ez', theme: 'light', figure: 'female', celebrationSound: false }) }));
  await page.evaluate(() => { FORGE.startTour(); });
  await begun(page);
  await expect(page.locator('html')).toHaveAttribute('data-view', 'ez');
  const s = await page.evaluate(() => JSON.parse(JSON.parse(sessionStorage.getItem('forge_sandbox')).settings));
  expect([s.view, s.theme, s.figure, s.celebrationSound, s.program.id]).toEqual(['ez', 'light', 'female', false, 'fb3']);
});

// ----- Other ways through -----
test('only Next: nothing is locked, no record is claimed, and Add a set is still shown', async ({ page }) => {
  await open(page);
  await page.locator('#offer-yes').click();
  await begun(page);
  await next(page);
  await stop(page, 2);
  await expect(page.locator('#coach-overlay')).toHaveCount(0);
  await next(page);
  await stop(page, 3);
  await expect(say(page)).toContainText('Tap Save set');
  await next(page);
  await stop(page, 3);
  await expect(say(page)).toContainText('Tap Add a set');
  await expect(page.locator('.set-indicator.done')).toHaveCount(3);
  await next(page);
  await stop(page, 4);
  await expect(say(page)).toHaveText('Tap Trend to see three months.');
  await next(page);
  await stop(page, 5);
  await next(page);
  await expect(page.locator('#turn-overlay')).toBeVisible();
});

test('No to the step up: the tour goes on at 135', async ({ page }) => {
  await open(page);
  await page.locator('#offer-yes').click();
  await begun(page);
  await page.locator('#coach-no').click();
  await stop(page, 2);
  await expect(page.locator('#weight-input')).toHaveValue('135');
});

test('the X leaves from any stop, with no question, and setup starts at the beginning', async ({ page }) => {
  await open(page);
  await page.locator('#offer-yes').click();
  await begun(page);
  await next(page);
  await next(page);
  await page.locator('#tour-x').click();
  await out(page);
  await quizOpen(page);
  await expect(page.locator('#quiz-title')).toHaveText('Pick your view');
  await expect(page.locator('#offer-overlay')).toHaveCount(0);
});

test('wandering off: the strip says so, and Next comes back to the same stop', async ({ page }) => {
  await open(page);
  await page.locator('#offer-yes').click();
  await begun(page);
  await next(page);
  await next(page);
  await stop(page, 3);
  for (const go of [
    () => page.locator('.nav-item[data-tab="tracker"]').click(),
    () => page.locator('.nav-item[data-tab="home"]').click(),
    () => page.evaluate(() => FORGE.backToOverview()),
    () => page.evaluate(() => FORGE.skipExercise()),
    // Sheets of another tab or move are not the tour's (Neon review).
    async () => { await page.locator('.nav-item[data-tab="settings"]').click(); await page.evaluate(() => FORGE.openBreathing()); },
    async () => { await page.evaluate(() => { FORGE.goToExercise(2); FORGE.openHistory('seated-cable-row', true); }); }
  ]) {
    await go();
    await expect(say(page)).toContainText('Next picks the tour back up');
    await expect(page.locator('.tour-ring')).toHaveCount(0);
    await next(page);
    await stop(page, 3);
    await expect(say(page)).toContainText('Tap Save set');
    await expect(page.locator('.exercise-name')).toHaveText('Barbell Back Squat');
    await ring(page, '.save-set-btn');
  }
});

test('ending or finishing the workout on the way: Next starts it again', async ({ page }) => {
  await open(page);
  await page.locator('#offer-yes').click();
  await begun(page);
  await next(page);
  await page.evaluate(() => FORGE.endWorkout());
  await sayYes(page);
  await expect(say(page)).toContainText('Next picks the tour back up');
  await next(page);
  await stop(page, 2);
  await expect(page.locator('.exercise-name')).toHaveText('Barbell Back Squat');
  await next(page);
  await next(page);   // the sets are in
  await page.evaluate(() => FORGE.completeWorkout());
  await expect(page.locator('.rc-banner')).toBeVisible();
  await expect(page.locator('#rc-feedback, .rc-feedback')).toHaveCount(0);   // never a tester's email about a made-up workout
  await next(page);
  await expect(page.locator('.exercise-name')).toHaveText('Barbell Back Squat');
});

test('closing the swap list without picking goes back a step', async ({ page }) => {
  await open(page);
  await page.locator('#offer-yes').click();
  await begun(page);
  for (let i = 0; i < 5; i++) await next(page);
  await stop(page, 5);
  await page.locator('#swap-btn').click();
  await expect(say(page)).toContainText('Pick one');
  await page.evaluate(() => FORGE.dismissPanel());
  await expect(say(page)).toContainText('Tap Swap');
  await ring(page, '#swap-btn');
});

test('Next while a sheet is still sliding out', async ({ page }) => {
  await open(page);
  await page.locator('#offer-yes').click();
  await begun(page);
  await next(page);
  await page.locator('.exercise-actions button').first().click();
  await expect(say(page)).toContainText('Tap Next');
  await page.evaluate(() => { FORGE.dismissPanel(); FORGE.tourNext(); });
  await stop(page, 3);
  await expect(page.locator('.info-panel.open')).toHaveCount(0);
  await ring(page, '.save-set-btn');
});

test('a reload in the middle picks the tour up at the same stop', async ({ page }) => {
  await open(page);
  await page.locator('#offer-yes').click();
  await begun(page);
  for (let i = 0; i < 4; i++) await next(page);
  await stop(page, 4);
  await page.reload();
  await expect(page.locator('#tour')).toBeVisible({ timeout: 10000 });
  await stop(page, 4);
  await ring(page, '.stat-tap');
});

test('in the middle of a workout of their own, the tour waits', async ({ page }) => {
  await open(page, MINE);
  await page.evaluate(() => FORGE.startWorkout());
  const before = await phone(page);
  await page.evaluate(() => { FORGE.startTour(); });
  expect(await sayOK(page)).toContain('Finish your workout first');
  expect(await page.evaluate(() => sessionStorage.getItem('forge_sandbox'))).toBeNull();
  expect(await phone(page)).toEqual(before);
});

test.describe('no signal', () => {
test.use({ serviceWorkers: 'block' });   // it would bring the saved copy
test('it says so, and both buttons still work', async ({ page }) => {
  await page.route(/sample\.json/, r => r.abort());
  await open(page);
  await page.locator('#offer-yes').click();
  expect(await sayOK(page)).toContain('The tour didn’t load');
  await expect(page.locator('#offer-yes')).toContainText('Show me around');
  await page.locator('#offer-yes').click();
  await sayOK(page);
  await page.locator('#offer-no').click();
  await quizOpen(page);
});
});

test('two fast taps on Show me around start one tour', async ({ page }) => {
  await open(page);
  await page.evaluate(() => { const b = document.getElementById('offer-yes'); b.click(); b.click(); document.getElementById('offer-no').click(); });
  await begun(page);
  await expect(page.locator('#tour')).toHaveCount(1);
});

// ----- Keep looking around -----
test('Keep looking around: made up is said everywhere, and nothing of it can be backed up or mailed', async ({ page }) => {
  await open(page);
  await page.locator('#offer-yes').click();
  await begun(page);
  for (let i = 0; i < 6; i++) await next(page);
  await page.locator('#turn-stay').click();
  await expect(page.locator('#tour')).toHaveCount(0);
  await expect(page.locator('#sandbox-pill')).toContainText('Sample');
  for (const tab of ['home', 'tracker', 'prs']) {
    await page.locator(`.nav-item[data-tab="${tab}"]`).click();
    await expect(page.locator('.sample-line')).toContainText('Made-up workouts');
  }
  await page.locator('.nav-item[data-tab="settings"]').click();
  await expect(page.locator('#backup-btn, #import-file, #set-over, #sandbox-new-user')).toHaveCount(0);
  await expect(page.locator('#set-data')).toContainText('never mix with yours');
  await page.reload();   // still in the sample, and the tour doesn't start again
  await expect(page.locator('#sandbox-pill')).toContainText('Sample', { timeout: 10000 });
  await expect(page.locator('#tour')).toHaveCount(0);
  await page.locator('#sandbox-pill').click();
  expect(await sayNo(page)).toContain('Done looking around?');
  await page.locator('#sandbox-pill').click();
  await sayYes(page);
  await out(page);
  await quizOpen(page);
});

test('from a plain sandbox the tour goes back to that sandbox, as it was', async ({ page }) => {
  await open(page, MINE, '/index.html?sandbox');
  await page.evaluate(() => FORGE.setTheme('light'));
  const copy = await page.evaluate(() => sessionStorage.getItem('forge_sandbox')), real = await phone(page);
  await page.evaluate(() => { FORGE.startTour(); });
  await begun(page);
  await page.locator('#tour-x').click();
  await expect(page.locator('#sandbox-pill')).toContainText('Sandbox', { timeout: 10000 });
  const now = JSON.parse(await page.evaluate(() => sessionStorage.getItem('forge_sandbox'))), was = JSON.parse(copy);
  expect(now.logs).toBe(was.logs);
  expect(now.settings).toBe(was.settings);
  expect(now.sample).toBeUndefined();
  expect(await phone(page)).toEqual(real);
});

test('Start as a new user in the sandbox shows the question, the tour, and setup inside the sandbox', async ({ page }) => {
  await open(page, MINE, '/index.html?sandbox');
  const real = await phone(page);
  await page.locator('.nav-item[data-tab="settings"]').click();
  await page.locator('#sandbox-new-user').click();
  await sayYes(page);
  await expect(page.locator('#offer-overlay')).toBeVisible({ timeout: 10000 });
  await page.locator('#offer-yes').click();
  await begun(page);
  await page.locator('#tour-x').click();
  await quizOpen(page);
  await expect(page.locator('#sandbox-pill')).toContainText('Sandbox');
  expect(await phone(page)).toEqual(real);
});

// ----- The sample itself -----
for (const days of [1, 40, 200]) {
  test(`opened ${days} days from now, the sample still offers 145 and says nothing about time away`, async ({ page }) => {
    await page.addInitScript(ms => { const D = Date, off = ms; window.Date = class extends D { constructor(...a) { if (a.length) super(...a); else super(D.now() + off); } static now() { return D.now() + off; } }; }, days * DAY);
    await open(page);
    await page.locator('#offer-yes').click();
    await begun(page);
    await expect(page.locator('#coach-yes')).toContainText('145');
    await expect(page.locator('#welcome-overlay')).toHaveCount(0);
  });
}

test('the sample is a made-up lifter: no name, no notes of anyone, and its last workout was yesterday', async ({ page }) => {
  await open(page);
  await page.locator('#offer-yes').click();
  await begun(page);
  const s = JSON.parse(await page.evaluate(() => sessionStorage.getItem('forge_sandbox')));
  const last = Math.max(...Object.values(JSON.parse(s.logs)).flat().map(e => Date.parse(e.completedAt)));
  const y = new Date(); y.setDate(y.getDate() - 1);
  expect(new Date(last).toDateString()).toBe(y.toDateString());
  expect(s.logs).not.toMatch(/@|http/);
});

test('the words: no em dash, no emoji, and every line fits two rows at 320', async ({ page }) => {
  await open(page);
  const t = await page.evaluate(() => COACH_TEXT.tour);
  const all = JSON.stringify(t);
  expect(all).not.toMatch(/—|\p{Extended_Pictographic}/u);
  ['lost', 'up', 'tips', 'tipsOpen', 'set', 'add', 'trend', 'trendRec', 'trendOpen', 'swap', 'swapOpen', 'swapHow', 'swapped'].forEach(k => expect(t[k].length, k).toBeLessThanOrEqual(62));
});

test('Show me around again, from inside the sample, starts from the beginning', async ({ page }) => {
  await open(page, MINE);
  const real = await phone(page);
  await page.evaluate(() => { FORGE.startTour(); });
  await begun(page);
  for (let i = 0; i < 6; i++) await next(page);
  await page.locator('#turn-stay').click();
  await page.evaluate(() => { FORGE.startTour(); });
  await begun(page);
  await expect(page.locator('#coach-yes')).toContainText('145');
  await expect(page.locator('.set-indicator.done')).toHaveCount(0);
  await page.locator('#tour-x').click();
  await out(page);
  await gone(page);
  await expect(page.locator('#quiz-overlay')).toHaveCount(0);   // still someone with workouts of their own
  const after = await phone(page);
  delete after.forge_tour;
  expect(after).toEqual(real);
});

test('Tips, Trend and a sheet of Settings: only the right one moves the tour on', async ({ page }) => {
  await open(page);
  await page.locator('#offer-yes').click();
  await begun(page);
  await next(page);
  await stop(page, 2);
  await page.locator('.stat-tap').click();
  await page.waitForTimeout(500);
  await expect(say(page)).toContainText('Tap Tips');
  await page.evaluate(() => FORGE.dismissPanel());
  await page.locator('.nav-item[data-tab="settings"]').click();
  await page.evaluate(() => FORGE.openLegal());
  await page.waitForTimeout(500);
  await expect(say(page)).toContainText('Look around');
  await page.evaluate(() => FORGE.dismissPanel());
  await page.waitForTimeout(500);
  await expect(page.locator('.page-title')).toHaveText('Settings');   // and it leaves them there
});

test('the look picked at the end survives a reload in the middle of setup', async ({ page }) => {
  await open(page);
  await page.locator('#offer-yes').click();
  await begun(page);
  for (let i = 0; i < 6; i++) await next(page);
  await page.locator('#turn-view button').nth(1).click();
  await page.locator('#turn-go').click();
  await out(page);
  await quizOpen(page);
  await page.reload();
  await quizOpen(page);
  await expect(page.locator('html')).toHaveAttribute('data-view', 'ez');
  await expect(page.locator('#offer-overlay')).toHaveCount(0);
});

test('FORGE closed while looking around: the next open goes to setup, not to the question', async ({ page }) => {
  await open(page);
  await page.locator('#offer-yes').click();
  await begun(page);
  for (let i = 0; i < 6; i++) await next(page);
  await page.locator('#turn-stay').click();
  await page.evaluate(() => sessionStorage.clear());
  await page.goto('/seed.html');
  await page.evaluate(() => sessionStorage.clear());   // closed: this goes with it
  await page.goto('/index.html');
  await quizOpen(page);
  await expect(page.locator('#offer-overlay')).toHaveCount(0);
});

test.describe('a weak signal', () => {
test.use({ serviceWorkers: 'block' });
test('a slow load never pulls someone out of what they went on to', async ({ page }) => {
  await open(page, MINE);
  let go;
  await page.route(/sample\.json/, async r => { await new Promise(y => { go = y; }); await r.continue(); });
  await page.locator('.nav-item[data-tab="settings"]').click();
  await folder(page, 'about');
  await page.evaluate(() => { document.getElementById('tour-again').click(); });
  await expect.poll(() => !!go).toBe(true);
  await page.locator('.nav-item[data-tab="tracker"]').click();
  go();
  await page.waitForTimeout(600);
  await expect(page.locator('.page-title')).toHaveText('Tracker');
  await expect(page.locator('#tour')).toHaveCount(0);
  expect(await page.evaluate(() => sessionStorage.getItem('forge_sandbox'))).toBeNull();
});
});

test('storage full on the way out: never kept in the sample', async ({ page }) => {
  await open(page, MINE);
  await page.evaluate(() => { FORGE.startTour(); });
  await begun(page);
  await page.evaluate(() => { const S = Object.getPrototypeOf(sessionStorage), set = S.setItem; S.setItem = function (k, v) { if (this === sessionStorage) throw new Error('QuotaExceededError'); return set.call(this, k, v); }; });
  await page.locator('#tour-x').click();
  await out(page);
  await gone(page);
  await expect(page.locator('.home-readout')).toBeVisible();
  await expect(page.locator('#tour')).toHaveCount(0);
});

for (const view of ['classic', 'ez']) {
  test(`${view} at 320 x 568: every glow hugs its own button, and the button is in view (browser)`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await open(page, { settings: { view } });
    await page.locator('#offer-yes').click();
    await begun(page);
    const look = async what => {
      await expect(page.locator('.tour-ring')).toHaveCount(1);
      await expect.poll(() => page.evaluate(() => {
        const e = document.querySelector('.tour-ring'), q = e.getBoundingClientRect(), a = getComputedStyle(e, '::after');
        const cut = e.closest('.release-card, .info-panel, #main-content'), c = cut && cut.getBoundingClientRect();
        const strip = document.getElementById('tour').getBoundingClientRect().bottom, end = Math.min(innerHeight, c ? c.bottom : innerHeight);
        const bad = [];
        if (getComputedStyle(e).position === 'static') bad.push('the glow is round something else');
        if (Math.abs(parseFloat(a.width) - q.width) > 12) bad.push(`glow ${a.width}, button ${q.width}`);
        if (!e.closest('#tour') && q.top < strip) bad.push('under the strip');
        if (!e.closest('.info-panel') && q.bottom + 5 > end) bad.push(`cut off below: ${q.bottom} of ${end}`);
        return bad.join('; ');
      }), { message: what, timeout: 4000 }).toBe('');
    };
    await look('the offer');
    await page.locator('#coach-yes').click();
    await look('Tips');
    await page.locator('.exercise-actions .tour-ring').click();
    await look('Next, over Tips');
    await next(page);
    await look('Save set');
    await next(page);
    await look('Add a set');
    await next(page);
    await look('Trend');
    await next(page);
    await look('Swap');
    await page.locator('#swap-btn').click();
    await look('a move on the list');
    await page.locator('.swap-row.tour-ring').click();
    await expect(page.locator('#swap-today')).toBeVisible();
    await expect(page.locator('#swap-today')).toHaveClass(/tour-ring/);
    await look('Just today');
  });
}

test('Next and the X with the EZ bar\'s sheet open over Plates: both sheets go', async ({ page }) => {
  await open(page, MINE);
  await page.evaluate(() => { FORGE.startTour(); });
  await begun(page);
  await next(page);
  const two = async () => {
    await page.locator('.exercise-actions .action-btn', { hasText: 'Plates' }).click();
    await expect(page.locator('#plate-panel')).toHaveClass(/open/);
    await page.locator('#plate-ez').click();
    await expect(page.locator('#info-panel')).toHaveClass(/open/);
    await page.waitForTimeout(600);
  };
  await two();
  await next(page);
  await stop(page, 3);
  await expect(page.locator('.info-panel.open')).toHaveCount(0);
  await page.waitForTimeout(600);
  await expect(page.locator('.info-panel.open')).toHaveCount(0);
  await two();
  await page.locator('#tour-x').click();
  await out(page);
  await gone(page);
  await expect(page.locator('.home-readout')).toBeVisible();
  expect(await page.evaluate(() => (JSON.parse(localStorage.getItem('forge_settings')) || {}).ezBar)).toBeUndefined();
});

test('someone quicker than the strip: Tips opened right after the offer stays open, and Back closes only it', async ({ page }) => {
  await open(page);
  await page.locator('#offer-yes').click();
  await begun(page);
  await page.evaluate(() => { document.getElementById('coach-yes').click(); document.querySelector('.exercise-actions [onclick*="showInfo"]').click(); });
  await page.waitForTimeout(700);
  await expect(page.locator('#info-panel')).toHaveClass(/open/);
  await expect(say(page)).toHaveText('Every move has one of these. Tap Next.');
  await page.evaluate(() => history.back());
  await expect(page.locator('.info-panel.open')).toHaveCount(0);
  await stop(page, 3);
  await expect(page.locator('#tour')).toBeVisible();
});
