// v0.68.1: the way back up after an easy day (Jonny, Dec 27: "Yes, add it").
// FORGE opens on last time's weight, so one easy day used to stick. Before set 1
// it asks once: "Last time was lighter. Back to 185 lb?" Nothing moves without a tap.
const { test, expect } = require('./no-splash');

const DAY = 86400000;
const ago = n => new Date(Date.now() - n * DAY).toISOString();
const PPL = { bodyWeight: 190, bwSet: true, workoutSize: 'extended', weightUnit: 'lbs', sizeShift: 33, restPreset: 'recommended', program: { id: 'ph-ppl' } };
const set = (w, r) => ({ weight: w, entered: w, reps: r, repsDisplay: String(r), display: `${w} × ${r}`, timestamp: 1 });
// Dips and pull-ups at 190 lb: + added, - assist, 0 body weight.
const bw = (add, r) => ({ weight: 190 + add, entered: Math.abs(add), reps: r, repsDisplay: String(r), display: `BW${add > 0 ? '+' + add : add < 0 ? add : ''} × ${r}`, timestamp: 1 });
const BENCH = ['push-a', 'bb-flat-bench', '5'];
const HAMMER = ['pull-b', 'db-hammer-curls', '12-15'];
const DIPS = ['push-a', 'weighted-dips-a', '6-8'];
// Good sets, but not all at the top: two of these in a row are no step up.
const good = w => [5, 5, 5, 4].map(r => set(w, r));
const four = w => [5, 5, 5, 5].map(r => set(w, r));
// One workout with one move in it. extra: anything else kept on the move, or { day, target }.
const session = ([day, id, target], n, sets, extra = {}) => {
  const { day: d = day, target: t = target, ...rest } = extra;
  return [d, { dayId: d, slotId: d, size: 'normal', date: ago(n), completedAt: ago(n), durationMin: 60, rest: 'recommended',
    exercises: [Object.assign({ id, name: id, completed: true, target: t, sets }, rest)] }];
};
const logsOf = list => list.reduce((l, [d, e]) => { (l[d] = l[d] || []).push(e); return l; }, {});
const bench = (...list) => logsOf(list.map(([n, w, extra]) => session(BENCH, n, Array.isArray(w) ? w : four(w), extra)));

async function seeded(page, logs, settings = {}) {
  await page.goto('/seed.html');
  await page.evaluate(([l, s]) => {
    localStorage.clear();
    const put = (k, v) => localStorage.setItem('forge_' + k, JSON.stringify(v));
    put('logs', l); put('settings', s); put('seenRelease', 'v9.99'); put('lastBackup', new Date().toISOString());
  }, [logs, Object.assign({}, PPL, settings)]);
  await page.goto('/index.html');
  await expect(page.locator('#splash')).toHaveCount(0, { timeout: 10000 });
  if (await page.locator('#welcome-go').count()) await page.locator('#welcome-go').click();
  await expect(page.locator('#welcome-overlay')).toHaveCount(0);
}
async function open(page, [dayId, id]) {
  await page.evaluate(d => { FORGE.pickDay(d); FORGE.startWorkout(); }, dayId);
  await page.locator(`.wo-item[data-key="${id}"]`).click();
  await expect(page.locator('.exercise-name')).toBeVisible();
}
const ask = page => page.locator('#coach-overlay');
const title = page => page.locator('#coach-overlay-title');
const box = page => page.locator('#weight-input');
async function saveSet(page, reps) {
  await page.locator('#reps-input').fill(String(reps));
  const done = await page.locator('.set-indicator.done').count();
  await page.locator('button.save-set-btn', { hasText: 'Save set' }).click();
  await expect(page.locator('.set-indicator.done')).toHaveCount(done + 1);
}
// The next workout, on the same phone: the one before is finished and gone from the screen.
async function next(page, logs) {
  await page.goto('/seed.html');
  await page.evaluate(l => { localStorage.removeItem('forge_activeWorkout'); if (l) localStorage.setItem('forge_logs', JSON.stringify(l)); }, logs || null);
  await page.goto('/index.html');
  await expect(page.locator('#splash')).toHaveCount(0, { timeout: 10000 });
}

const EASY = bench([9, 185], [6, 185], [3, 135]);

test('185, then an easy 135: asks once, says nothing bad about the easy day, and moves nothing by itself', async ({ page }) => {
  await seeded(page, EASY);
  await open(page, BENCH);
  await expect(ask(page)).toHaveCount(1);
  await expect(title(page)).toHaveText('Last time was lighter. Back to 185 lb?');
  await expect(ask(page)).toContainText('Set 1 is at 135 lb now. If last time was an easy day, you can pick up where you were.');
  await expect(ask(page)).not.toContainText(/declin|drop|worse|lost|weaker|plateau|\u2014/i);
  await expect(box(page)).toHaveValue('135');
  await expect(page.locator('#coach-yes')).toHaveText(/^\s*Back to 185 lb\s*$/);
  await expect(page.locator('#coach-no')).toHaveText('Stay at 135 lb');
});

test('Yes: 185 with last time\u2019s reps, no second question, and the next workout opens on 185', async ({ page }) => {
  await seeded(page, EASY);
  await open(page, BENCH);
  await page.locator('#coach-yes').click();
  await expect(ask(page)).toHaveCount(0);
  await expect(box(page)).toHaveValue('185');
  await expect(page.locator('#reps-input')).toHaveValue('5');
  await expect(page.locator('#prog-note')).toHaveText('Back to 185 lb. Aim for 5 reps');
  await saveSet(page, 5);
  await expect(box(page)).toHaveValue('185');
  await expect(ask(page)).toHaveCount(0);
  await page.evaluate(() => { FORGE.finishExercise(); FORGE.completeWorkout(); });
  const kept = await page.evaluate(() => JSON.parse(localStorage.getItem('forge_logs'))['push-a'].pop().exercises.find(e => e.id === 'bb-flat-bench'));
  expect(kept.coached).toEqual({ kind: 'back', w: 185 });
  expect(kept.coach).toBeUndefined();
  await next(page);
  await open(page, BENCH);
  await expect(box(page)).toHaveValue('185');
  await expect(ask(page)).toHaveCount(0);
});

test('Yes, then two short sets: "Want to ease in?" still works from the 185', async ({ page }) => {
  await seeded(page, EASY);
  await open(page, BENCH);
  await page.locator('#coach-yes').click();
  await saveSet(page, 3);
  await saveSet(page, 3);
  await expect(page.locator('#coach-down-lighter')).toContainText('Drop to 175 lb');
});

test('No: 135 stays, and the same question stays away for the next 3 workouts of the move', async ({ page }) => {
  await seeded(page, EASY);
  await open(page, BENCH);
  await page.locator('#coach-no').click();
  await expect(ask(page)).toHaveCount(0);
  await expect(box(page)).toHaveValue('135');
  await expect(page.locator('#reps-input')).toHaveValue('5');
  // Heavy, then easy again, right after the No: quiet.
  const later = (n, w) => [-n, w];   // days after the No
  await next(page, bench([9, 185], [6, 185], [3, 135], later(0.001, 135), later(0.002, 185), later(0.003, 135)));
  await open(page, BENCH);
  await expect(box(page)).toHaveValue('135');
  await expect(ask(page)).toHaveCount(0);
  // Once 3 more workouts of it are in the log, a new easy day may ask again.
  await next(page, bench([9, 185], [6, 185], [3, 135], later(0.001, 135), later(0.002, 185), later(0.003, 185), later(0.004, 135)));
  await open(page, BENCH);
  await expect(title(page)).toHaveText('Last time was lighter. Back to 185 lb?');
});

test('a Yes here leaves a No to something else standing', async ({ page }) => {
  await seeded(page, EASY);
  const no = { 'bb-flat-bench': { kind: 'up', w: 195, reps: 5, at: Date.now() - 4 * DAY } };
  await page.evaluate(n => localStorage.setItem('forge_coachNo', JSON.stringify(n)), no);
  await open(page, BENCH);
  await page.locator('#coach-yes').click();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('forge_coachNo')))).toEqual(no);
});

// ---- How much lighter counts ----
for (const [from, to, asks] of [[185, 165, true], [185, 175, false], [185, 170, false], [95, 85, true], [55, 45, true]]) {
  test(`barbell, ${from} then ${to}: ${asks ? 'asks' : 'quiet'}`, async ({ page }) => {
    await seeded(page, bench([6, from], [3, to]));
    await open(page, BENCH);
    await expect(box(page)).toHaveValue(String(to));
    await expect(ask(page)).toHaveCount(asks ? 1 : 0);
    if (asks) await expect(title(page)).toContainText(`Back to ${from} lb?`);
  });
}
test('dumbbells: one step down on a light pair asks, with the reps from the heavier day kept in range', async ({ page }) => {
  await seeded(page, logsOf([session(HAMMER, 6, [14, 13, 13].map(r => set(30, r))), session(HAMMER, 3, [15, 15, 15].map(r => set(25, r)))]));
  await open(page, HAMMER);
  await expect(title(page)).toHaveText('Last time was lighter. Back to 30 lb?');
  await page.locator('#coach-yes').click();
  await expect(box(page)).toHaveValue('30');
  await expect(page.locator('#reps-input')).toHaveValue('14');
});
test('kg: 100 then 80 asks in kg, and Yes saves the exact weight from before', async ({ page }) => {
  const kg = n => n / 0.45359237;
  await seeded(page, bench([6, kg(100)], [3, kg(80)]), { weightUnit: 'kg' });
  await open(page, BENCH);
  await expect(title(page)).toHaveText('Last time was lighter. Back to 100 kg?');
  await page.locator('#coach-yes').click();
  await expect(box(page)).toHaveValue('100');
  await saveSet(page, 5);
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('forge_activeWorkout')));
  expect(JSON.stringify(saved)).toContain(String(kg(100)));
});

// ---- Dips and pull-ups ----
const dips = (...list) => logsOf(list.map(([n, add]) => session(DIPS, n, [7, 7, 6].map(r => bw(add, r)))));
for (const [from, to, text, yes, no] of [
  [45, 10, 'Last time was lighter. Back to BW+45 lb?', 'Back to BW+45 lb', 'Stay at BW+10 lb'],
  [35, 0, 'Last time was lighter. Back to BW+35 lb?', 'Back to BW+35 lb', 'Stay at body weight'],
  [0, -40, 'Last time had more assist. Back to body weight?', 'Back to body weight', 'Stay at BW\u221240 lb'],
  [-20, -60, 'Last time had more assist. Back to BW\u221220 lb?', 'Back to BW\u221220 lb', 'Stay at BW\u221260 lb']
]) test(`dips, ${from} then ${to}: ${text}`, async ({ page }) => {
  await seeded(page, dips([6, from], [3, to]));
  await open(page, DIPS);
  await expect(title(page)).toHaveText(text);
  await expect(page.locator('#coach-yes')).toContainText(yes);
  await expect(page.locator('#coach-no')).toHaveText(no);
  await page.locator('#coach-yes').click();
  await expect(box(page)).toHaveValue(String(Math.abs(from)));
  await expect(page.locator('#bw-readout')).toContainText(from > 0 ? '+' : from < 0 ? '\u2212' : /body ?weight/i);
  await expect(page.locator('#reps-input')).toHaveValue('7');
});
test('dips, BW+10 then body weight: a small change next to the lifter, so quiet', async ({ page }) => {
  await seeded(page, dips([6, 10], [3, 0]));
  await open(page, DIPS);
  await expect(ask(page)).toHaveCount(0);
});

// ---- Top set and back-off sets ----
const topped = (top, reps, off) => [set(top, reps)].concat([5, 5, 5].map(r => set(off, r)));
test('top set, 185 in both heavy sessions: FORGE opens on 185 already, so nothing to ask', async ({ page }) => {
  await seeded(page, bench([9, topped(185, 5, 165)], [6, topped(185, 5, 165)], [3, 135]));
  await open(page, BENCH);
  await expect(box(page)).toHaveValue('185');
  await expect(ask(page)).toHaveCount(0);
});
test('top set, one missed in between: asks for the top set, not the back-off weight', async ({ page }) => {
  await seeded(page, bench([12, topped(185, 5, 165)], [9, topped(185, 4, 165)], [6, topped(185, 5, 165)], [3, 135]));
  await open(page, BENCH);
  await expect(box(page)).toHaveValue('165');   // 185 held in only one of the last three
  await expect(ask(page)).toContainText('Set 1 is at 165 lb now.');
  await expect(title(page)).toHaveText('Last time was lighter. Back to 185 lb?');
  await page.locator('#coach-yes').click();
  await expect(box(page)).toHaveValue('185');
});
test('opened on 185 last time and came down after it: that was no easy day', async ({ page }) => {
  await seeded(page, bench([6, 185], [3, [set(185, 3), set(155, 5), set(155, 5), set(155, 5)]]));
  await open(page, BENCH);
  await expect(box(page)).toHaveValue('155');
  await expect(ask(page)).toHaveCount(0);
});

// ---- One move on two workout days ----
test('a move on two days: an easy day on one is asked about on the other', async ({ page }) => {
  const raise = (day, n, w) => session([day, 'db-lateral-raise', '12-15'], n, [13, 13, 13].map(r => set(w, r)));
  await seeded(page, logsOf([raise('push-a', 8, 20), raise('push-b', 5, 20), raise('push-a', 2, 10)]));
  await open(page, ['push-b', 'db-lateral-raise']);
  await expect(title(page)).toHaveText('Last time was lighter. Back to 20 lb?');
});
test('other reps on another day in between change nothing: it still compares the same reps', async ({ page }) => {
  await seeded(page, bench([9, 185], [6, 135], [3, [10, 10, 10].map(r => set(115, r)), { day: 'ul-upper-a', target: '10-12' }]));
  await open(page, BENCH);
  await expect(title(page)).toHaveText('Last time was lighter. Back to 185 lb?');
});

// ---- When it stays quiet ----
const OTHER = n => session(HAMMER, n, [13, 13, 13].map(r => set(25, r)));
const mix = (a, ...more) => { const l = JSON.parse(JSON.stringify(a)); more.forEach(([d, e]) => (l[d] = l[d] || []).push(e)); return l; };
for (const [why, logs, opens] of [
  ['a rebuild they accepted', bench([9, 185], [6, 185], [3, 165, { coached: { kind: 'deload', w: 165 } }]), '165'],
  ['the workout after that rebuild', bench([9, 185], [6, good(165), { coached: { kind: 'deload', w: 165 } }], [3, good(165)]), '165'],
  ['lighter two times running, the same weight', bench([9, 185], [6, good(135)], [3, good(135)]), '135'],
  ['lighter two times running, down each time', bench([9, 185], [6, 160], [3, 140]), '140'],
  ['on the way back up on their own', bench([9, 185], [6, 135], [3, 155]), '155'],
  ['only one session in the log', bench([3, 135]), '135'],
  ['the heavier day came up short, so it was a step back', bench([6, [3, 3, 2, 2].map(r => set(185, r))], [3, 165]), '165'],
  ['a new goal in between, on the same workout day', bench([12, 185], [9, [10, 10, 10].map(r => set(135, r)), { target: '10-12' }], [3, 155]), '155'],
  ['a long break before today: Welcome back speaks', bench([14, 185], [11, 135]), '135'],
  ['a long break before the light day', bench([16, 185], [3, 135]), '135'],
  ['the heavier day was over 4 weeks earlier', mix(bench([33, 185], [2, 135]), OTHER(26), OTHER(19), OTHER(12), OTHER(5)), '135'],
  ['same weight as before', bench([6, good(185)], [3, good(185)]), '185'],
  ['heavier than before', bench([6, 135], [3, 185]), '185']
]) test(`quiet: ${why}`, async ({ page }) => {
  await seeded(page, logs);
  await open(page, BENCH);
  await expect(box(page)).toHaveValue(opens);
  await expect(ask(page)).toHaveCount(0);
});
test('quiet: a different rep range last time is worked out as before, with no question', async ({ page }) => {
  await seeded(page, bench([6, [10, 10, 10].map(r => set(185, r)), { target: '10-12' }], [3, [10, 10, 10].map(r => set(135, r)), { target: '10-12' }]));
  await open(page, BENCH);
  await expect(page.locator('#prog-note')).toContainText('New rep range');
  await expect(ask(page)).toHaveCount(0);
});

test('an easy day after an accepted rebuild asks for the rebuild weight, never the old one', async ({ page }) => {
  await seeded(page, bench([9, 205], [6, 180, { coached: { kind: 'deload', w: 180 } }], [3, 135]));
  await open(page, BENCH);
  await expect(title(page)).toHaveText('Last time was lighter. Back to 180 lb?');
});

test('heavy one day, light the next, every week: asks on the heavy day only', async ({ page }) => {
  await seeded(page, bench([12, 185], [9, 135], [6, 185], [3, 135]));
  await open(page, BENCH);
  await expect(title(page)).toHaveText('Last time was lighter. Back to 185 lb?');
  await seeded(page, bench([9, 185], [6, 135], [3, 185]));
  await open(page, BENCH);
  await expect(ask(page)).toHaveCount(0);
});

test('one question at most: two easy days at the top of the reps get the step up alone, as before', async ({ page }) => {
  await seeded(page, bench([9, 185], [6, 135], [3, 135]));
  await open(page, BENCH);
  await expect(page.locator('.coach-overlay')).toHaveCount(1);
  await expect(title(page)).toHaveText('Time to add weight');
  await page.locator('#coach-no').click();
  await expect(page.locator('.coach-overlay')).toHaveCount(0);
});
test('one question at most: asked once per workout, and nothing follows it', async ({ page }) => {
  await seeded(page, bench([9, 185], [6, 185], [3, 135]));   // two good 185s, then easy
  await open(page, BENCH);
  await expect(page.locator('.coach-overlay')).toHaveCount(1);
  await page.locator('#coach-yes').click();
  await expect(page.locator('.coach-overlay')).toHaveCount(0);
  await page.evaluate(() => { FORGE.backToOverview(); });
  await page.locator('.wo-item[data-key="bb-flat-bench"]').click();
  await expect(page.locator('.coach-overlay')).toHaveCount(0);   // asked once per workout
  await expect(box(page)).toHaveValue('185');
});

for (const view of ['classic', 'ez']) for (const width of [360, 320]) {
  test(`${view} at ${width}: the question fits, its weight never splits, and the buttons are thumb-sized (layout)`, async ({ page }) => {
    await page.setViewportSize({ width, height: 640 });
    await seeded(page, dips([6, -22.5], [3, -62.5]), { view });
    await open(page, DIPS);
    await expect(title(page)).toContainText('Back to BW\u221222.5 lb?');
    await page.evaluate(() => Promise.all([...document.fonts].map(f => f.load().catch(() => 0))));
    const got = await page.evaluate(() => {
      const t = document.getElementById('coach-overlay-title'), n = t.firstChild, at = n.data.indexOf('BW');
      const r = document.createRange(); r.setStart(n, at); r.setEnd(n, n.data.length);
      const card = document.querySelector('.coach-card');
      return { lines: new Set([...r.getClientRects()].map(b => Math.round(b.top))).size, over: card.scrollWidth - card.clientWidth,
               off: [...card.querySelectorAll('*')].filter(e => { const b = e.getBoundingClientRect(); return b.left < 0 || b.right > innerWidth || b.bottom > innerHeight; }).length,
               small: [...card.querySelectorAll('button')].filter(b => b.getBoundingClientRect().height < 44).length };
    });
    expect(got).toEqual({ lines: 1, over: 0, off: 0, small: 0 });
  });
}

// ---- One set is both sides (the suitcase carry's tip said otherwise) ----
test('no one-sided move tells you to switch sides for the next set', () => {
  const fs = require('fs'), path = require('path'), vm = require('vm');
  const ctx = { window: {} };
  vm.createContext(ctx);
  vm.runInContext(['config', 'data', 'tips', 'programs'].map(f => fs.readFileSync(path.join(__dirname, '..', 'js', f + '.js'), 'utf8')).join('\n;\n') + '\n;this.out = { MOVES, MOVE_TIPS };', ctx);
  const { MOVES, MOVE_TIPS } = ctx.out;
  const sided = Object.keys(MOVES).filter(id => MOVES[id].each);
  expect(sided).toHaveLength(27);
  for (const id of sided) expect(JSON.stringify(MOVE_TIPS[id]), id).not.toMatch(/(next|other|second|another) set/i);
  expect(MOVE_TIPS['suitcase-carry'].move.pop()).toBe('Switch hands and walk again. Both sides are one set.');
});
