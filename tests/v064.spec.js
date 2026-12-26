// v0.64: anyone can pick any workout, on any program. Their own plan is listed
// first, then every other workout in the app by type. Run on the preset
// programs as a new user has them, not only on Power/Hypertrophy PPL.
const { test, expect } = require('./no-splash');
const { sayYes, sayOK } = require('./ask');

const DAY = 86400000;
const iso = t => new Date(t).toISOString();
const settings = (id, more) => Object.assign({ bodyWeight: 180, workoutSize: 'light', weightUnit: 'lbs', sizeShift: 33, restPreset: 'recommended',
  program: { id, goal: 'general', days: 3, startedAt: iso(Date.now() - 20 * DAY) } }, more);
const PLANS = {
  'ph-ppl': ['Power/Hypertrophy PPL', 6], 'fb-restart': ['Full Body Restart', 2], fb3: ['Full Body 3', 3], ulf: ['Upper/Lower/Full', 3],
  ul4: ['Upper/Lower', 4], rppl: ['Rolling PPL', 3], arnold: ['Arnold Split', 3], bro: ['Bro Split', 5]
};

async function openApp(page) {
  await page.goto('/index.html');
  await expect(page.locator('#splash')).toHaveCount(0, { timeout: 10000 });
  if (await page.locator('#welcome-go').count()) await page.locator('#welcome-go').click();
}
async function seeded(page, raw) {
  await page.goto('/seed.html');
  await page.evaluate(r => {
    localStorage.clear();
    Object.keys(r).forEach(k => localStorage.setItem('forge_' + k, JSON.stringify(r[k])));
  }, Object.assign({ seenRelease: 'v9.99' }, raw));
  await openApp(page);
}
const read = (page, key) => page.evaluate(k => JSON.parse(localStorage.getItem('forge_' + k)), key);
const sheet = page => page.locator('#info-panel-content');
const openPicker = page => page.locator('.day-picker-btn').first().click();
// Closing a sheet steps back in the browser's history, a moment after the tap: a
// sheet opened in that same instant would close too.
const tapRow = async (page, row) => { await row.click(); await expect(page.locator('#info-panel.open')).toHaveCount(0); await page.waitForTimeout(400); };
const pick = async (page, id) => { await openPicker(page); await tapRow(page, sheet(page).locator(`.pick-row[data-day="${id}"]`).last()); };
const start = async page => { await page.locator('.start-btn').click(); await page.locator('.start-confirm').click(); await expect(page.locator('.workout-overview-list')).toBeVisible(); };
const clearPR = page => page.evaluate(() => document.getElementById('pr-overlay').classList.remove('active'));
async function saveSet(page, weight, reps, button = 'Save set') {
  await page.locator('#weight-input').fill(String(weight));
  await page.locator('#reps-input').fill(String(reps));
  await page.waitForTimeout(600);   // past the double-tap guard
  await page.locator('#main-content button.save-set-btn', { hasText: button }).click();
  await clearPR(page);
}
async function finish(page) {
  await page.evaluate(() => FORGE.completeWorkout());
  if (await page.locator('#ask-yes').count()) await sayYes(page);
  await expect(page.locator('#main-content .rc-banner')).toBeVisible();
  await clearPR(page);
}

test('every day of every program is in the picker\'s list by type, once', async ({ page }) => {
  await seeded(page, { settings: settings('ulf') });
  const r = await page.evaluate(() => ({
    all: Object.values(PROGRAMS).flatMap(p => Object.keys(p.days)),
    listed: DAY_KINDS.flatMap(k => k.days),
    cycles: Object.values(PROGRAMS).flatMap(p => p.cycle).filter(id => !planOfDay(id)),
    bonus: DAY_KINDS.find(k => k.label === 'Bonus').days,
    bonusFlag: Object.values(PROGRAMS).flatMap(p => Object.keys(p.days).filter(d => p.days[d].bonus))
  }));
  expect(r.listed.slice().sort()).toEqual(r.all.slice().sort());
  expect(new Set(r.listed).size).toBe(r.listed.length);
  expect(r.listed).toHaveLength(35);
  expect(r.cycles).toEqual([]);
  expect(r.bonus.slice().sort()).toEqual(r.bonusFlag.slice().sort());   // the note says these two don't count
});

for (const id of Object.keys(PLANS)) {
  test(`${id}: own plan first, then all the others with their plan's name`, async ({ page }) => {
    const [title, n] = PLANS[id];
    await seeded(page, { settings: settings(id) });
    await openPicker(page);
    const p = await page.evaluate(id => ({ cycle: PROGRAMS[id].cycle, first: PROGRAMS[id].days[PROGRAMS[id].cycle[0]].name }), id);
    const rows = await sheet(page).locator('.pick-row').evaluateAll(els => els.map(e => ({ id: e.dataset.day, name: e.querySelector('.pick-name').textContent, sub: e.querySelector('.pick-sub').textContent, on: e.classList.contains('selected') })));
    expect(rows.slice(0, n).map(r => r.id)).toEqual(p.cycle);           // scheduled (the first day) on top
    expect(rows[0].sub).toMatch(/^Scheduled · \d+ ex · ~\d+m$/);
    expect(rows.slice(1, n).every(r => /^Swap · /.test(r.sub))).toBe(true);
    expect(rows).toHaveLength(35);
    expect(new Set(rows.map(r => r.id)).size).toBe(35);
    expect(new Set(rows.map(r => r.name + r.sub.split(' · ')[0])).size).toBe(35);   // three plans have a Legs: name and plan together tell every row apart
    expect(rows.filter(r => r.on).map(r => r.id)).toEqual([p.cycle[0]]);
    expect(rows.every(r => !/ · 0 ex| ~0m|undefined/.test(r.sub))).toBe(true);
    for (const r of rows.slice(n)) {
      const plan = await page.evaluate(d => planOfDay(d), r.id);
      if (plan) { expect(r.sub.startsWith(plan + ' · '), r.sub).toBe(true); expect(plan).not.toBe(title); }
      else expect(r.sub).toMatch(/^(Bodyweight|Bonus) · /);
    }
    await expect(sheet(page).locator('.sheet-section-label').first()).toHaveText(`Your plan · ${title}`);
    // Bodyweight comes right under the plan: it is what a new user went looking for.
    await expect(sheet(page).locator('.sheet-section-label').nth(1)).toHaveText('Bodyweight');
    // The note names the day that is really scheduled.
    expect(await sheet(page).locator('.sheet-note strong').allTextContents()).toEqual([p.first]);
    expect(await sheet(page).locator('.pick-more, .sheet-section-label').allTextContents()).toContain('All other workouts');
  });
}

test('all 35 workouts open and start on Upper/Lower/Full, at all three sizes', async ({ page }) => {
  await seeded(page, { settings: settings('ulf') });
  const bad = await page.evaluate(() => {
    const out = [];
    DAY_KINDS.flatMap(k => k.days).forEach(id => ['light', 'normal', 'extended'].forEach((size, i) => {
      FORGE.setWorkoutSize(size);
      FORGE.pickDay(id);
      const want = FORGE_DATA.workouts[id].exercises.filter(e => (e.tier || 1) <= i + 1);
      if (document.querySelector('.ro-name').textContent !== FORGE_DATA.allDays[id].name) out.push(id + ' name');
      if (document.querySelectorAll('.mt-row').length !== want.length) out.push(id + ' ' + size + ' list');
      if (!/~[1-9]\d* min/.test(document.querySelector('.ro-meta').textContent)) out.push(id + ' ' + size + ' minutes');
      FORGE.startWorkout();
      const log = JSON.parse(localStorage.getItem('forge_activeWorkout')).activeWorkoutLog;
      if (log.dayId !== id || log.exercises.map(e => e.id).join() !== want.map(e => e.id).join()) out.push(id + ' ' + size + ' log');
      if (document.querySelectorAll('.wo-item').length < want.length) out.push(id + ' ' + size + ' overview');
      if (i === 2) want.forEach((e, n) => { FORGE.goToExercise(n); if (document.querySelector('.exercise-name').textContent.trim() !== e.name) out.push(id + ' ' + e.id); });
      FORGE.finishAndGoHome();
    }));
    return out;
  });
  expect(bad).toEqual([]);
});

// [program, the day picked, its name, calendar tone, scheduled, next]
const RUNS = [
  ['ulf', 'rppl-push', 'Push', 'hyp', 'ulf-upper', 'Upper', 'Lower'],
  ['ulf', 'push-a', 'Heavy Push', 'pwr', 'ulf-upper', 'Upper', 'Lower'],
  ['fb3', 'bro-chest', 'Chest', 'hyp', 'fb3-a', 'Squat Day', 'Deadlift Day'],
  ['bro', 'ulf-upper', 'Upper', 'hyp', 'bro-chest', 'Chest', 'Back']
];
for (const [prog, id, name, tone, slot, sched, next] of RUNS) {
  test(`${prog}: ${name} from another plan, start to recap, reload included`, async ({ page }) => {
    // A bench session two days ago on the person's own plan is what Last time reads.
    const t = Date.now() - 2 * DAY;
    const own = { ulf: 'ulf-full', fb3: 'fb3-c', bro: 'bro-legs' }[prog];
    const old = { dayId: own, slotId: null, size: 'light', rest: 'short', date: iso(t), completedAt: iso(t), durationMin: 40, exercises: [
      { id: 'bb-flat-bench', name: 'Barbell Flat Bench Press', completed: true, sets: [{ weight: 100, entered: 100, reps: 8, repsDisplay: '8', display: '100 × 8', timestamp: 1 }] }] };
    await seeded(page, { settings: settings(prog), logs: { [own]: [old] } });
    await expect(page.locator('.ro-name')).toHaveText(sched);
    await pick(page, id);
    await expect(page.locator('.ro-name')).toHaveText(name);
    await expect(page.locator('.counts-toggle')).toContainText(`Counts as ${sched}`);
    // The picker now shows the pick near the top, under the plan, and marks it in the list too.
    await openPicker(page);
    const labels = await sheet(page).locator('.sheet-section-label').allTextContents();
    expect(labels[1]).toBe('Picked for today');
    const on = sheet(page).locator('.pick-row.selected');
    await expect(on).toHaveCount(2);
    await expect(on.first()).toHaveAttribute('data-day', id);
    // Back to the plan and out again.
    await tapRow(page, sheet(page).locator('.pick-row').first());
    await expect(page.locator('.ro-name')).toHaveText(sched);
    await expect(page.locator('.counts-toggle')).toHaveCount(0);
    await pick(page, id);

    await start(page);
    await page.locator('.wo-item', { hasText: 'Barbell Flat Bench Press' }).first().click();
    await expect(page.locator('#main-content')).toContainText(/Last time\s*100 l/);   // Last time, from the person's own plan
    await saveSet(page, 105, 8);
    // Reload in the middle.
    await openApp(page);
    await expect(page.locator('.resume-name')).toHaveText(name);
    await page.locator('.resume-card').click();
    await expect(page.locator('.exercise-name')).toHaveText('Barbell Flat Bench Press');
    await expect(page.locator('.set-indicator.done')).toHaveCount(1);
    // Edit the set.
    await page.locator('.set-indicator.done').first().click();
    await saveSet(page, 110, 8, 'Update');
    expect((await read(page, 'activeWorkout')).activeWorkoutLog.exercises.find(e => e.id === 'bb-flat-bench').sets.map(s => s.weight)).toEqual([110]);
    await finish(page);
    await expect(page.locator('.rc-sub')).toContainText(name);
    await expect(page.locator('.recap')).toContainText('Barbell Flat Bench Press');
    await expect(page.locator('.rc-foot')).toContainText(`Next up${next}`);
    await page.locator('.complete-btn').click();

    const log = (await read(page, 'logs'))[id][0];
    expect([log.dayId, log.slotId]).toEqual([id, slot]);
    expect((await read(page, 'prs'))['bb-flat-bench'].weight).toBe(110);
    // The plan has moved on, the calendar is right, and both survive a reload.
    for (let i = 0; i < 2; i++) {
      await expect(page.locator('.ro-name')).toHaveText(next);
      await expect(page.locator('.today-done-line')).toContainText(name);
      await expect(page.locator(`.wk-day.today .day-mark.${tone}`)).toBeVisible();
      await openApp(page);
    }
    await page.locator('.wk-day.today').click();
    await expect(sheet(page).locator('.day-stat-name')).toHaveText(name);
    await expect(sheet(page)).toContainText('110 × 8');
    await sheet(page).locator('.day-stat-recap').click();
    await expect(sheet(page).locator('.rc-sub')).toContainText(name);
  });
}

test('the toggle works both ways: another plan\'s day as a bonus, Kettlebell as the day', async ({ page }) => {
  await seeded(page, { settings: settings('ulf') });
  // Off: the plan stays put.
  await pick(page, 'cal-full');
  await expect(page.locator('.counts-toggle')).toContainText('Counts as Upper');
  await page.locator('.counts-toggle').click();
  await expect(page.locator('.counts-toggle')).toContainText('Bonus');
  await start(page); await finish(page);
  await expect(page.locator('.rc-foot')).toContainText('Next upUpper');
  await page.locator('.complete-btn').click();
  await expect(page.locator('.ro-name')).toHaveText('Upper');
  expect((await read(page, 'logs'))['cal-full'][0].slotId).toBe(null);
  await expect(page.locator('.wk-day.today .day-mark.cal')).toBeVisible();
  // Bonus by default, switched on: the plan moves.
  await pick(page, 'kb-full');
  await expect(page.locator('.counts-toggle')).toContainText('Bonus');
  await page.locator('.counts-toggle').click();
  await expect(page.locator('.counts-toggle')).toContainText('Counts as Upper');
  await start(page); await finish(page);
  await page.locator('.complete-btn').click();
  await expect(page.locator('.ro-name')).toHaveText('Lower');
  // Bonus left alone: it stays.
  await pick(page, 'back-core');
  await start(page); await finish(page);
  await page.locator('.complete-btn').click();
  await expect(page.locator('.ro-name')).toHaveText('Lower');
  // A swap inside the plan still brings the skipped day back.
  await pick(page, 'ulf-full');
  await expect(page.locator('.counts-toggle')).toContainText('Swap · Lower comes next');
  await start(page); await finish(page);
  await page.locator('.complete-btn').click();
  await expect(page.locator('.ro-name')).toHaveText('Lower');
});

test('the goal picked in the quiz sets the reps on another plan\'s days too', async ({ page }) => {
  const s = settings('ulf'); s.program.goal = 'power';
  await seeded(page, { settings: s });
  await pick(page, 'rppl-legs');
  await expect(page.locator('.ro-meta')).toContainText('Power');
  await pick(page, 'bro-legs');   // Bro Split keeps its own muscle reps on any goal
  await expect(page.locator('.ro-meta')).toContainText('Hypertrophy');
});

test('back up and restore keep a workout from another plan, and the place in the plan', async ({ page }, info) => {
  const t = Date.now() - DAY;
  const log = { dayId: 'cal-push', slotId: 'ulf-upper', size: 'light', rest: 'short', date: iso(t), completedAt: iso(t), durationMin: 30, exercises: [
    { id: 'pushup', name: 'Push-Ups', completed: true, sets: [{ weight: 180, entered: 0, reps: 20, repsDisplay: '20', display: 'BW × 20', timestamp: 1 }] }] };
  await seeded(page, { settings: settings('ulf'), logs: { 'cal-push': [log] } });
  await expect(page.locator('.ro-name')).toHaveText('Lower');
  await page.click('.nav-item[data-tab="settings"]');
  await page.locator('#settings-advanced > summary').click();
  const dl = page.waitForEvent('download');
  await page.locator('.action-btn', { hasText: 'Back up data' }).click();
  const file = info.outputPath('backup.json');
  await (await dl).saveAs(file);
  await seeded(page, { settings: settings('bro') });
  await page.click('.nav-item[data-tab="settings"]');
  await page.locator('#settings-advanced > summary').click();
  await page.setInputFiles('input[type="file"]', file);
  await sayYes(page);
  await page.waitForTimeout(300);
  if (await page.locator('#ask-overlay').count()) await sayOK(page);
  await openApp(page);
  await expect(page.locator('.ro-name')).toHaveText('Lower');
  expect((await read(page, 'logs'))['cal-push'][0].slotId).toBe('ulf-upper');
  expect((await read(page, 'completedDays')).map(c => [c.dayId, c.slotId])).toEqual([['cal-push', 'ulf-upper']]);
});

test('a sheet opens at its top after the long list was scrolled down', async ({ page }) => {
  await seeded(page, { settings: settings('ulf') });
  await openPicker(page);
  await page.evaluate(() => { document.getElementById('info-panel').scrollTop = 1500; });
  await tapRow(page, sheet(page).locator('.pick-row[data-day="kb-full"]'));
  await openPicker(page);
  expect(await page.evaluate(() => document.getElementById('info-panel').scrollTop)).toBe(0);
});

for (const theme of ['dark', 'light']) {
  for (const [w, h] of [[320, 568], [360, 640], [390, 844]]) {
    test(`layout, ${theme} ${w}x${h}: the long list scrolls, nothing is cut off, the pick stands out`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: h });
      await seeded(page, { settings: settings('ulf', { theme }) });
      await pick(page, 'legs-a');   // the longest plan name, far down the list
      await openPicker(page);
      await page.waitForTimeout(500);   // the slide up
      const r = await page.evaluate(() => {
        const panel = document.getElementById('info-panel'), P = panel.getBoundingClientRect();
        const box = e => e.getBoundingClientRect();
        const rows = [...panel.querySelectorAll('.pick-row')];
        const on = panel.querySelector('.pick-row.selected');
        const last = rows[rows.length - 1];
        const out = {
          scrolls: panel.scrollHeight > panel.clientHeight + 1000,
          sideways: panel.scrollWidth - panel.clientWidth,
          top: P.top,
          small: rows.filter(b => box(b).height < 44).length,
          cut: [...panel.querySelectorAll('.pick-name, .pick-sub, .sheet-section-label, .sheet-note, .pick-more')].filter(e => e.scrollWidth > e.clientWidth + 1 || box(e).right > P.right).map(e => e.textContent),
          pickInView: box(on).top >= P.top && box(on).bottom <= P.bottom,
          pickBg: getComputedStyle(on).backgroundColor !== getComputedStyle(last).backgroundColor,
          tick: box(on.querySelector('.ti-check')).width
        };
        panel.scrollTop = panel.scrollHeight;
        out.lastInView = box(last).bottom <= P.bottom && box(last).top >= P.top;
        return out;
      });
      expect(r.cut).toEqual([]);
      expect(r.sideways).toBeLessThanOrEqual(0);
      expect(r.small).toBe(0);
      expect(r.scrolls).toBe(true);
      expect(r.top).toBeGreaterThan(0);
      expect(r.pickInView).toBe(true);      // no hunting for it: it sits under the plan
      expect(r.pickBg).toBe(true);
      expect(r.tick).toBeGreaterThan(8);
      expect(r.lastInView).toBe(true);
    });
  }
}
