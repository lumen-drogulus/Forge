// v0.57.2: Volume Push Extended gets its own moves again, and push-ups can be
// logged Standard, Incline or Decline (incline and decline are their own scale:
// saved and shown, never a record, never read as standard by the coaching).
const { test, expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const DAY = 86400000;
const ago = n => new Date(Date.now() - n * DAY).toISOString();
const PPL = { bodyWeight: 190, workoutSize: 'normal', weightUnit: 'lbs', sizeShift: 33, program: { id: 'ph-ppl' } };
const bwSet = (r, angle) => Object.assign({ weight: 190, entered: null, reps: r, repsDisplay: String(r), display: `BW × ${r}`, timestamp: 1 }, angle ? { [angle === true ? 'incline' : angle]: true } : {});
const entry = (dayId, at, exercises) => ({ dayId, slotId: dayId, size: 'normal', date: at, completedAt: at, durationMin: 60, exercises });
const PIKE = ['pike-pushup', 'Pike Push-Ups'];
const DIAMOND = ['diamond-pushup', 'Diamond Push-Ups'];
// Sessions of one move on Volume Push, oldest first: [[daysAgo, [[reps, incline?], ...]], ...]
function movesHistory([id, name], target, sessions) {
  return { 'push-b': sessions.map(([n, sets]) => entry('push-b', ago(n),
    [{ id, name, completed: true, target, sets: sets.map(([r, inc]) => bwSet(r, inc)) }])) };
}
const pikeHistory = sessions => movesHistory(PIKE, 'F', sessions);
const EXT = Object.assign({}, PPL, { workoutSize: 'extended' });

async function seeded(page, { logs, settings, raw } = {}) {
  await page.goto('/seed.html');
  await page.evaluate(([l, s, r]) => {
    localStorage.clear();
    if (l) localStorage.setItem('forge_logs', JSON.stringify(l));
    localStorage.setItem('forge_settings', JSON.stringify(s));
    localStorage.setItem('forge_seenRelease', JSON.stringify('v9.99'));
    if (r) Object.keys(r).forEach(k => localStorage.setItem(k, r[k]));
  }, [logs || null, settings || PPL, raw || null]);
  await page.goto('/index.html');
  await expect(page.locator('#splash')).toHaveCount(0, { timeout: 10000 });
}
const read = (page, key) => page.evaluate(k => JSON.parse(localStorage.getItem('forge_' + k)), key);
const dialogs = page => { page.on('dialog', d => d.accept()); };
async function open(page, dayId, name) {
  await page.evaluate(d => FORGE.pickDay(d), dayId);
  await page.locator('.start-btn').click();
  await page.locator('.start-confirm').click();
  await expect(page.locator('.workout-overview-list')).toBeVisible();
  await page.locator('.wo-item', { hasText: name }).first().click();
}

function load() {
  const ctx = { window: {} };
  vm.createContext(ctx);
  const root = path.join(__dirname, '..');
  const src = ['js/config.js', 'js/data.js', 'js/programs.js'].map(f => fs.readFileSync(path.join(root, f), 'utf8')).join('\n;\n');
  vm.runInContext(src + '\n;this.out = { MOVES, PROGRAMS };', ctx);
  return ctx.out;
}

// ---- Sizes: Extended always adds something ----
test('every preset day: Extended has more moves than Normal, and Normal more than Light', () => {
  const { PROGRAMS } = load();
  for (const p of Object.values(PROGRAMS)) for (const [id, d] of Object.entries(p.days)) {
    const n = t => d.exercises.filter(s => (s.tier || 1) <= t).length;
    expect(n(3), `${p.id} ${id}: Extended adds no move over Normal`).toBeGreaterThan(n(2));
    expect(n(2), `${p.id} ${id}: Normal adds no move over Light`).toBeGreaterThan(n(1));
  }
});

test('Volume Push: Extended adds Machine Chest Press and Diamond Push-Ups (11 moves, about 102 min)', async ({ page }) => {
  await seeded(page);
  await page.evaluate(() => FORGE.pickDay('push-b'));
  const sizes = page.locator('.size-btn .size-detail');
  await expect(sizes.nth(1)).toHaveText(/^9 ex/);
  await expect(sizes.nth(2)).toHaveText('11 ex \u00b7 ~102m');
  const { PROGRAMS } = load();
  const ext = PROGRAMS['ph-ppl'].days['push-b'].exercises.filter(s => s.tier === 3).map(s => s.move);
  expect(ext).toEqual(['machine-chest-press', 'diamond-pushup']);
});

// ---- Tips ----
test('every push-up move is incline-able and its tip says how', () => {
  const { MOVES } = load();
  const pushups = Object.entries(MOVES).filter(([, m]) => /push-?ups?\b/i.test(m.name));
  expect(pushups.map(([id]) => id).sort()).toEqual(['archer-pushup', 'diamond-pushup', 'explosive-pushup', 'pike-pushup', 'pushup']);
  for (const [id, m] of pushups) {
    expect(m.incline, id).toBe(true);
    expect(m.tip, id).toContain('Too hard? Hands up on a bench, a box or anything sturdy (incline). Too easy? Feet up on a bench (decline). Pick Incline or Decline when you log the set.');
  }
  // Pike's old advice had it backwards (feet up makes them harder).
  expect(MOVES['pike-pushup'].tip).not.toMatch(/elevate feet on a bench to reduce load/);
  // Only push-ups get the switch's flag.
  expect(Object.entries(MOVES).filter(([, m]) => m.incline).length).toBe(5);
});

// ---- Standard / Incline / Decline ----
const angleBtn = (page, a) => page.locator(`#angle-pick .angle-btn[data-a="${a}"]`);
test('angle: incline and decline sets are saved and shown, and never set a record', async ({ page }) => {
  dialogs(page);
  await seeded(page);
  await open(page, 'push-b', PIKE[1]);
  await expect(angleBtn(page, '')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#angle-help')).toHaveText('Incline is easier, Decline is harder.');
  await page.locator('#reps-input').fill('7');
  await angleBtn(page, 'incline').click();
  await expect(angleBtn(page, 'incline')).toHaveAttribute('aria-pressed', 'true');
  await expect(angleBtn(page, '')).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('#reps-input')).toHaveValue('7');   // repainted in place, typing kept
  await page.locator('button.save-set-btn', { hasText: 'Save set' }).click();
  await expect(page.locator('.set-indicator.done .si-data')).toHaveText('Incline × 7');
  let sets = (await read(page, 'activeWorkout')).activeWorkoutLog.exercises.find(e => e.id === PIKE[0]).sets;
  expect(sets[0].incline).toBe(true);
  expect(sets[0].display).toBe('BW × 7');   // the stored text is unchanged: old readers still parse it
  expect((await read(page, 'prs') || {})[PIKE[0]]).toBeUndefined();
  // The next set opens on the same angle. Decline next.
  await expect(angleBtn(page, 'incline')).toHaveAttribute('aria-pressed', 'true');
  await angleBtn(page, 'decline').click();
  await expect(page.locator('#angle-help')).toContainText('harder');
  await page.locator('#reps-input').fill('4');
  await page.locator('button.save-set-btn', { hasText: 'Save set' }).click();
  await expect(page.locator('.set-indicator.done').nth(1).locator('.si-data')).toHaveText('Decline × 4');
  sets = (await read(page, 'activeWorkout')).activeWorkoutLog.exercises.find(e => e.id === PIKE[0]).sets;
  expect(sets[1].decline).toBe(true);
  expect(sets[1].incline).toBeUndefined();
  expect((await read(page, 'prs') || {})[PIKE[0]]).toBeUndefined();
  // Standard again (pike is 2 sets here, so add a third): a record as before.
  await page.locator('.add-set-btn').click();
  await angleBtn(page, '').click();
  await page.locator('#reps-input').fill('5');
  await page.locator('button.save-set-btn', { hasText: 'Save set' }).click();
  await page.evaluate(() => { if (FORGE.dismissPR) FORGE.dismissPR(); });
  expect((await read(page, 'prs'))[PIKE[0]].bestReps).toBe(5);
  // Editing the standard set into a decline one takes the record back.
  await page.locator('.set-indicator.done').nth(2).click();
  await expect(angleBtn(page, '')).toHaveAttribute('aria-pressed', 'true');
  await angleBtn(page, 'decline').click();
  await page.locator('button.save-set-btn', { hasText: 'Update set' }).click();
  expect((await read(page, 'prs') || {})[PIKE[0]]).toBeUndefined();
});

test('angle: only push-ups get the picker', async ({ page }) => {
  await seeded(page);
  await open(page, 'push-b', 'Dumbbell Incline Press');
  await expect(page.locator('#weight-input')).toBeVisible();
  await expect(page.locator('#angle-pick')).toHaveCount(0);
});

test('angle: last time all on an incline opens on incline and says so', async ({ page }) => {
  await seeded(page, { logs: pikeHistory([[2, [[12, true], [11, true]]]]) });
  await open(page, 'push-b', PIKE[1]);
  await expect(angleBtn(page, 'incline')).toHaveAttribute('aria-pressed', 'true');
  const last = page.locator('.stat-card').first();
  await expect(last.locator('.stat-value')).toHaveText('Incline');
  await expect(last).toContainText('12, 11');
  // Never a record, so Best set stays empty.
  await expect(page.locator('.stat-card').nth(1).locator('.stat-value')).toHaveText('\u2014');
  // A push-up with a rep range says it in the plan line too (Diamond, 8-15, on Extended).
  await seeded(page, { settings: EXT, logs: movesHistory(DIAMOND, '8-15', [[2, [[12, true], [12, true], [11, true]]]]) });
  await open(page, 'push-b', DIAMOND[1]);
  await expect(angleBtn(page, 'incline')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#prog-note')).toHaveText('Last time 12 reps on an incline. Beat it');
  await expect(page.locator('#reps-input')).toHaveValue('12');
  // All decline last time: the same, on a decline.
  await seeded(page, { settings: EXT, logs: movesHistory(DIAMOND, '8-15', [[2, [[9, 'decline'], [8, 'decline']]]]) });
  await open(page, 'push-b', DIAMOND[1]);
  await expect(angleBtn(page, 'decline')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.stat-card').first().locator('.stat-value')).toHaveText('Decline');
  await expect(page.locator('#prog-note')).toHaveText('Last time 9 reps on a decline. Beat it');
});

test('angle: a mixed session reads the full push-ups and counts the incline ones apart', async ({ page }) => {
  await seeded(page, { settings: EXT, logs: movesHistory(DIAMOND, '8-15', [[2, [[8, false], [8, false], [12, true], [5, 'decline']]]]) });
  await open(page, 'push-b', DIAMOND[1]);
  await expect(angleBtn(page, '')).toHaveAttribute('aria-pressed', 'true');
  const last = page.locator('.stat-card').first();
  await expect(last.locator('.stat-value')).toHaveText('BW');
  await expect(last).toContainText('2×8');
  await expect(page.locator('#last-incline')).toHaveText('+ 1 on an incline, + 1 on a decline');
  await expect(page.locator('#prog-note')).toContainText('Last time 8 reps. Beat it');
});

test('angle: history lists incline sessions apart from the chart', async ({ page }) => {
  await seeded(page, { logs: pikeHistory([[9, [[6, false]]], [6, [[7, false]]], [3, [[14, true], [13, true]]]]) });
  await page.evaluate(() => FORGE.openHistory('pike-pushup'));
  const rows = page.locator('.hist-row');
  await expect(rows).toHaveCount(3);
  await expect(rows.first()).toHaveClass(/incline/);
  await expect(rows.first().locator('.hist-row-top')).toHaveText('Incline × 14');
  // The newest full session is the one picked; picking the incline one says it's off the chart.
  await expect(page.locator('.hist-big span')).toHaveText('BW × 7');
  await rows.first().click();
  await expect(page.locator('.hist-delta')).toHaveText('On an incline: not on the chart or in records');
});
