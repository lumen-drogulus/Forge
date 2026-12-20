// v0.57: the recap's finish banner, the PR-day banner, calories burned and
// the PR sounds switch. Mockup approved by Jonny Dec 20 ("mockup looks good").
const { test, expect } = require('@playwright/test');

const DAY = 86400000;
const ago = n => new Date(Date.now() - n * DAY).toISOString();
function ymd(off) {
  const d = new Date(); d.setDate(d.getDate() + off);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
const set = (w, r) => ({ weight: w, entered: w, reps: r, repsDisplay: String(r), display: `${w} × ${r}`, timestamp: 1 });
const PPL = { bodyWeight: 180, workoutSize: 'normal', weightUnit: 'lbs', sizeShift: 33, program: { id: 'ph-ppl' } };
const BENCH = { id: 'bb-flat-bench', name: 'Barbell Flat Bench Press' };
const entry = (dayId, at, mins, exercises, extra) => Object.assign({ dayId, slotId: dayId, size: 'normal', date: at, completedAt: at, durationMin: mins, exercises }, extra || {});
const yesterday = new Date(ymd(-1) + 'T18:00:00').toISOString();

async function seeded(page, { logs, settings } = {}) {
  await page.goto('/seed.html');
  await page.evaluate(([l, s]) => {
    localStorage.clear();
    if (l) localStorage.setItem('forge_logs', JSON.stringify(l));
    localStorage.setItem('forge_settings', JSON.stringify(s));
    localStorage.setItem('forge_seenRelease', JSON.stringify('v9.99'));
  }, [logs || null, settings || PPL]);
  await page.goto('/index.html');
  await expect(page.locator('#splash')).toHaveCount(0, { timeout: 10000 });
}
async function startDay(page, dayId) {
  await page.evaluate(d => FORGE.pickDay(d), dayId);
  await page.locator('.start-btn').click();
  await page.locator('.start-confirm').click();
  await expect(page.locator('.workout-overview-list')).toBeVisible();
}
async function benchSet(page, w, r) {
  await page.locator('.wo-item', { hasText: BENCH.name }).click();
  await page.locator('#weight-input').fill(String(w));
  await page.locator('#reps-input').fill(String(r));
  await page.locator('button.save-set-btn', { hasText: 'Save set' }).click();
  await expect(page.locator('.set-indicator.done')).toHaveCount(1);
}
async function endWorkout(page) {
  // A PR screen from the set just saved (if the record store had one to beat): tap it away.
  if (await page.locator('#pr-overlay.active').count()) {
    await page.locator('#pr-overlay').click();
    await expect(page.locator('#pr-overlay.active')).toHaveCount(0);
  }
  page.once('dialog', d => d.accept());
  await page.locator('.back-btn').first().click();
  await page.locator('.ov-head .skip-btn', { hasText: 'End' }).click();
  await expect(page.locator('.recap')).toBeVisible();
}
async function pastRecap(page) {
  await page.locator(`.wk-day[aria-label="${ymd(-1)}"]`).click();
  await page.locator('#info-panel-content .day-stat-recap').first().click();
  await expect(page.locator('#info-panel-content .rc-banner')).toBeVisible();
}

test('every finish opens on the banner: title, day line and one stat, no PR strike', async ({ page }) => {
  await seeded(page);
  await startDay(page, 'push-a');
  await benchSet(page, 135, 5);
  await endWorkout(page);
  const bn = page.locator('#rc-banner');
  await expect(bn).toBeVisible();
  await expect(bn).not.toHaveClass(/\bpr\b/);
  await expect(bn.locator('.rc-title')).toHaveText(/logged/i);   // ended early
  await expect(bn.locator('.rc-sub')).toContainText('Heavy Push');
  await expect(bn.locator('.rc-stat-v')).toHaveText(/1 set done/i);
  await expect(bn.locator('.rc-fill')).toHaveCount(0);            // no fill sweep on an early end
  await expect(page.locator('.rc-icon')).toHaveCount(0);           // the old check icon is gone
  // The banner sits above the stats row, which is unchanged.
  await expect(page.locator('.recap > :first-child')).toHaveClass(/rc-banner/);
  await expect(page.locator('.rc-stats')).toBeVisible();
});

test('a PR day: the banner plays the strike and names each record and what it beat', async ({ page }) => {
  await seeded(page, { logs: { 'push-a': [entry('push-a', ago(3), 60, [{ ...BENCH, completed: true, sets: [set(180, 5)] }])] } });
  await startDay(page, 'push-a');
  await benchSet(page, 185, 5);
  await endWorkout(page);
  const bn = page.locator('#rc-banner');
  await expect(bn).toHaveClass(/\bpr\b/);
  await expect(bn.locator('.rc-prhead')).toHaveText(/1 new personal record$/i);
  const row = bn.locator('.rc-prrow', { hasText: BENCH.name });
  await expect(row.locator('.rc-prrow-v')).toHaveText('185 × 5');
  await expect(row.locator('.rc-prrow-gain')).toHaveText('+5 lb over 180 × 5');
  await expect(bn.locator('#rc-sparks')).toHaveCount(1);
  await expect(bn.locator('.rc-stat')).toHaveCount(0);   // PR days name the records instead
});

test('calories: active estimate from the saved body weight, rounded to 10, labelled', async ({ page }) => {
  // Heavy Push, 60 min, 180 lb on the day: (5.0 - 1) x 81.6 kg x 1 h = 327 -> about 330.
  await seeded(page, { logs: { 'push-a': [entry('push-a', yesterday, 60, [{ ...BENCH, completed: true, sets: [set(185, 5)] }], { bw: 180 })] },
                       settings: { ...PPL, bodyWeight: 220 } });   // today's weight doesn't change a past workout
  await pastRecap(page);
  const kcal = page.locator('#info-panel-content .rc-kcal');
  await expect(kcal).toContainText('Calories burned');
  await expect(kcal).toContainText('about 330 cal');
  await expect(kcal).toContainText('estimate');
});

test('calories: volume days use their own rate; an old workout uses the saved weight in Settings', async ({ page }) => {
  // Volume Push, 60 min, no weight stored with it, 190 lb in Settings: 2.5 x 86.2 x 1 = 215 -> about 220.
  await seeded(page, { logs: { 'push-b': [entry('push-b', yesterday, 60, [{ id: 'db-lateral-raise', name: 'Dumbbell Lateral Raises', completed: true, sets: [set(20, 15)] }])] },
                       settings: { ...PPL, bodyWeight: 190 } });
  await pastRecap(page);
  await expect(page.locator('#info-panel-content .rc-kcal')).toContainText('about 220 cal');
});

test('calories: a phone left open counts no more than the planned time plus 30', async ({ page }) => {
  // Heavy Push Normal is planned at 90 min, so 300 logged minutes count as 120: 4 x 81.6 x 2 = 653 -> about 650.
  await seeded(page, { logs: { 'push-a': [entry('push-a', yesterday, 300, [{ ...BENCH, completed: true, sets: [set(185, 5)] }], { bw: 180 })] } });
  await pastRecap(page);
  await expect(page.locator('#info-panel-content .rc-kcal')).toContainText('about 650 cal');
});

test('calories: hidden with no body weight, and with no time logged', async ({ page }) => {
  await seeded(page, { logs: { 'push-a': [entry('push-a', yesterday, 0, [{ ...BENCH, completed: true, sets: [set(185, 5)] }], { bw: 180 })] } });
  await pastRecap(page);
  await expect(page.locator('#info-panel-content .rc-kcal')).toHaveCount(0);
  await seeded(page, { logs: { 'push-a': [entry('push-a', yesterday, 60, [{ ...BENCH, completed: true, sets: [set(185, 5)] }])] },
                       settings: { ...PPL, bodyWeight: 0 } });
  await pastRecap(page);
  await expect(page.locator('#info-panel-content .rc-kcal')).toHaveCount(0);
});

test('a finished workout saves the day\u2019s body weight with it', async ({ page }) => {
  await seeded(page, { settings: { ...PPL, bwSet: true } });
  await startDay(page, 'push-a');
  await benchSet(page, 135, 5);
  await endWorkout(page);
  const logs = await page.evaluate(() => JSON.parse(localStorage.getItem('forge_logs')));
  expect(logs['push-a'][0].bw).toBe(180);
});

test('a calendar recap shows the finished banner, with no sparks canvas', async ({ page }) => {
  await seeded(page, { logs: { 'push-a': [
    entry('push-a', ago(4), 60, [{ ...BENCH, completed: true, sets: [set(180, 5)] }]),
    entry('push-a', yesterday, 60, [{ ...BENCH, completed: true, sets: [set(185, 5)] }], { bw: 180 })] } });
  await pastRecap(page);
  const bn = page.locator('#info-panel-content .rc-banner');
  await expect(bn).toHaveClass(/\bpr\b/);
  await expect(bn.locator('.rc-title')).toHaveText(/forged/i);
  await expect(bn.locator('canvas')).toHaveCount(0);
  await expect(bn).not.toHaveAttribute('id', 'rc-banner');
});

test('the banner stat: volume up, then lifts up, then first time, never a drop', async ({ page }) => {
  // Volume Push twice, more volume the second time but no new best set:
  // 20 x 15 + 20 x 10 = 500, then 20 x 14, 14, 12 = 800 a hand (1,600 for the pair), up 60%.
  const lat = (...s) => [{ id: 'db-lateral-raise', name: 'Dumbbell Lateral Raises', completed: true, sets: s }];
  await seeded(page, { logs: { 'push-b': [entry('push-b', ago(5), 60, lat(set(20, 15), set(20, 10))), entry('push-b', yesterday, 60, lat(set(20, 14), set(20, 14), set(20, 12)))] } });
  await pastRecap(page);
  await expect(page.locator('#info-panel-content .rc-stat-v')).toHaveText(/1,600 lb moved/i);
  await expect(page.locator('#info-panel-content .rc-stat-d')).toContainText('60% more than last Volume Push');
  // Less volume the second time: no celebration of the drop.
  await seeded(page, { logs: { 'push-b': [entry('push-b', ago(5), 60, lat(set(20, 15), set(20, 15))), entry('push-b', yesterday, 60, lat(set(20, 12), set(20, 12)))] } });
  await pastRecap(page);
  await expect(page.locator('#info-panel-content .rc-stat-v')).toHaveText(/2 sets done/i);
  await expect(page.locator('#info-panel-content .rc-stat')).not.toContainText('\u2193');
});

test('PR sounds: a Settings switch, on unless turned off, saved as you tap', async ({ page }) => {
  await seeded(page);
  await page.click('.nav-item[data-tab="settings"]');
  const btn = page.locator('#settings-prsnd');
  await expect(btn).toHaveAttribute('aria-pressed', 'true');
  await btn.click();
  await expect(btn).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('#settings-prsnd-val')).toHaveText('Off');
  expect((await page.evaluate(() => JSON.parse(localStorage.getItem('forge_settings')))).celebrationSound).toBe(false);
  await btn.click();
  expect((await page.evaluate(() => JSON.parse(localStorage.getItem('forge_settings')))).celebrationSound).toBe(true);
});

test('with PR sounds off, a PR day makes no sound', async ({ page }) => {
  await page.addInitScript(() => {
    window.__tones = 0;
    const AC = window.AudioContext;
    const orig = AC.prototype.createOscillator;
    AC.prototype.createOscillator = function () { window.__tones++; return orig.call(this); };
  });
  await seeded(page, { logs: { 'push-a': [entry('push-a', ago(3), 60, [{ ...BENCH, completed: true, sets: [set(180, 5)] }])] },
                       settings: { ...PPL, celebrationSound: false } });
  await startDay(page, 'push-a');
  await benchSet(page, 185, 5);
  if (await page.locator('#pr-overlay.active').count()) await page.locator('#pr-overlay').click();
  const before = await page.evaluate(() => window.__tones);
  await endWorkout(page);
  await page.waitForTimeout(1500);
  expect(await page.evaluate(() => window.__tones)).toBe(before);
});

test('calories: the 180 lb a skipped quiz leaves behind is not a body weight', async ({ page }) => {
  // No mark, no age, exactly 180: nobody typed it, so no estimate and nothing saved.
  await seeded(page, { logs: { 'push-a': [entry('push-a', yesterday, 60, [{ ...BENCH, completed: true, sets: [set(185, 5)] }])] } });
  await pastRecap(page);
  await expect(page.locator('#info-panel-content .rc-kcal')).toHaveCount(0);
  await seeded(page);
  await startDay(page, 'push-a');
  await benchSet(page, 135, 5);
  await endWorkout(page);
  const logs = await page.evaluate(() => JSON.parse(localStorage.getItem('forge_logs')));
  expect(logs['push-a'][0].bw).toBeUndefined();
  // Saving Settings marks the weight as theirs.
  await page.locator('.complete-btn').click();
  await page.click('.nav-item[data-tab="settings"]');
  page.once('dialog', d => d.accept());
  await page.locator('button', { hasText: 'Save settings' }).click();
  await expect.poll(async () => (await page.evaluate(() => JSON.parse(localStorage.getItem('forge_settings')))).bwSet).toBe(true);
});

test('PR banner copy: added weight said in words; a first real load over 0 lb is no banner record', async ({ page }) => {
  const dips = (add, r) => [{ id: 'weighted-dips-a', name: 'Weighted Dips', completed: true, sets: [{ weight: 180 + add, entered: add, reps: r, repsDisplay: String(r), display: `BW+${add} × ${r}`, timestamp: 1 }] }];
  await seeded(page, { logs: { 'push-a': [entry('push-a', ago(4), 60, dips(40, 6)), entry('push-a', yesterday, 60, dips(45, 6))] } });
  await pastRecap(page);
  await expect(page.locator('#info-panel-content .rc-prrow-gain')).toHaveText('5 lb more added, was BW+40 × 6');
  await seeded(page, { logs: { 'push-a': [
    entry('push-a', ago(4), 60, [{ ...BENCH, completed: true, sets: [set(0, 12)] }]),
    entry('push-a', yesterday, 60, [{ ...BENCH, completed: true, sets: [set(45, 5)] }])] } });
  await pastRecap(page);
  await expect(page.locator('#info-panel-content .rc-banner')).not.toHaveClass(/\bpr\b/);
});

test('light mode: the PR banner uses the light ink and line colours', async ({ page }) => {
  await seeded(page, { logs: { 'push-a': [
    entry('push-a', ago(4), 60, [{ ...BENCH, completed: true, sets: [set(180, 5)] }]),
    entry('push-a', yesterday, 60, [{ ...BENCH, completed: true, sets: [set(185, 5)] }], { bw: 180 })] },
    settings: { ...PPL, theme: 'light' } });
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await pastRecap(page);
  const bn = page.locator('#info-panel-content .rc-banner');
  const css = await bn.evaluate(el => ({
    bg: getComputedStyle(el).backgroundColor, border: getComputedStyle(el).borderTopColor,
    width: getComputedStyle(el).borderTopWidth,
    head: getComputedStyle(el.querySelector('.rc-prhead')).color,
    gain: getComputedStyle(el.querySelector('.rc-prrow-gain')).color }));
  // v0.56.1's softer light theme values.
  expect(css.bg).toBe('rgb(228, 231, 234)');      // light card #E4E7EA
  expect(css.border).toBe('rgb(143, 87, 0)');     // amber line #8F5700
  expect(css.width).toBe('2px');                  // box outlines are 2px in light
  expect(css.head).toBe('rgb(116, 65, 0)');       // amber ink #744100
  expect(css.gain).toBe('rgb(14, 87, 44)');       // green ink #0E572C
});

test('See FORGE as a new user: one tap from normal Settings opens the first-run screens in a sandbox; real data untouched', async ({ page }) => {
  const logs = { 'push-a': [entry('push-a', yesterday, 60, [{ ...BENCH, completed: true, sets: [set(185, 5)] }], { bw: 180 })] };
  await seeded(page, { logs });
  const real = () => page.evaluate(() => {
    const o = {};
    Object.keys(localStorage).filter(k => k.indexOf('forge_') === 0).sort().forEach(k => { o[k] = localStorage.getItem(k); });
    return o;
  });
  const before = await real();
  await page.click('.nav-item[data-tab="settings"]');
  await expect(page.locator('#sandbox-new-user')).toHaveCount(0);   // the sandbox's own button stays in the sandbox
  page.once('dialog', d => d.accept());
  await page.locator('#see-new-user').click();
  await expect(page.locator('#splash')).toHaveCount(0, { timeout: 10000 });
  await expect(page.locator('#quiz-overlay')).toBeVisible();
  await expect(page.locator('#sandbox-pill')).toBeVisible();
  expect(await real()).toEqual(before);
  // Inside the sandbox the row is gone; the sandbox card has its own.
  await page.evaluate(() => FORGE.quizSkip && FORGE.quizSkip());
  await page.click('.nav-item[data-tab="settings"]');
  await expect(page.locator('#see-new-user')).toHaveCount(0);
  await page.locator('#sandbox-pill').click();
  await expect(page.locator('#splash')).toHaveCount(0, { timeout: 10000 });
  await expect(page.locator('#sandbox-pill')).toHaveCount(0);
  expect(await real()).toEqual(before);
});

test('See FORGE as a new user: Cancel on the question opens nothing', async ({ page }) => {
  await seeded(page);
  await page.click('.nav-item[data-tab="settings"]');
  page.once('dialog', d => d.dismiss());
  await page.locator('#see-new-user').click();
  await expect(page.locator('#sandbox-pill')).toHaveCount(0);
  expect(await page.evaluate(() => sessionStorage.getItem('forge_sandbox'))).toBeNull();
});
