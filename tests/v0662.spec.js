// v0.66.2: a fix release (Jonny, Dec 28). The rest beeps when the sound clock
// was paused, "Want to ease in?" only after working set 2, the plateau pop-up
// only on real drops with a nudge up on steady sessions, and "each leg" or
// "each side" in full.
const { test, expect } = require('./no-splash');

const DAY = 86400000;
const ago = n => new Date(Date.now() - n * DAY).toISOString();
const PPL = { bodyWeight: 190, bwSet: true, workoutSize: 'extended', weightUnit: 'lbs', sizeShift: 33, restPreset: 'recommended', program: { id: 'ph-ppl' } };
const set = (w, r) => ({ weight: w, entered: w, reps: r, repsDisplay: String(r), display: `${w} × ${r}`, timestamp: 1 });
// Sessions of one move on one day, oldest first: [[daysAgo, weight, [reps, ...]], ...]
const history = (dayId, [id, name, target], list, rest = 'recommended') => ({ [dayId]: list.map(([n, w, reps]) => ({
  dayId, slotId: dayId, size: 'normal', date: ago(n), completedAt: ago(n), durationMin: 60, rest,
  exercises: [{ id, name, completed: true, target, sets: reps.map(r => set(w, r)) }] })) });
const HAMMER = ['db-hammer-curls', 'Dumbbell Hammer Curls', '12-15'];
const BENCH = ['bb-flat-bench', 'Barbell Flat Bench Press', '5'];

async function seeded(page, logs, settings = {}) {
  await page.goto('/seed.html');
  await page.evaluate(([l, s]) => {
    localStorage.clear();
    const put = (k, v) => localStorage.setItem('forge_' + k, JSON.stringify(v));
    put('logs', l); put('settings', s); put('seenRelease', 'v9.99'); put('lastBackup', new Date().toISOString());
  }, [logs || {}, Object.assign({}, PPL, settings)]);
  await page.goto('/index.html');
  await expect(page.locator('#splash')).toHaveCount(0, { timeout: 10000 });
}
async function open(page, dayId, id) {
  await page.evaluate(d => { FORGE.pickDay(d); FORGE.startWorkout(); }, dayId);
  await page.locator(`.wo-item[data-key="${id}"]`).click();
  await expect(page.locator('.exercise-name')).toBeVisible();
}
async function saveSet(page, reps, weight) {
  if (weight !== undefined) await page.locator('#weight-input').fill(String(weight));
  await page.locator('#reps-input').fill(String(reps));
  const done = await page.locator('.set-indicator.done').count();
  await page.locator('button.save-set-btn', { hasText: 'Save set' }).click();
  await expect(page.locator('.set-indicator.done')).toHaveCount(done + 1);
}
const up = page => page.locator('#coach-overlay');
const ease = page => page.locator('#coach-down-overlay');

// ---- 1. The rest beeps when the sound clock was paused ----
// Every tone FORGE books, with the real time it was heard; stopped = dropped.
async function listen(page) {
  await page.addInitScript(() => {
    window.__tones = [];
    const AC = window.AudioContext, make = AC.prototype.createOscillator;
    AC.prototype.createOscillator = function () {
      window.__ctx = this;
      const o = make.call(this), me = { stops: 0 };
      const start = o.start.bind(o), stop = o.stop.bind(o);
      o.start = t => { me.at = t; me.freq = o.frequency.value; start(t); window.__tones.push(me); };
      // The first stop() is the beep's own end; a second one is FORGE dropping it.
      o.stop = t => { me.stops++; if (t === undefined) me.dropped = this.currentTime < me.at; stop(t); };
      o.addEventListener('ended', () => { me.heard = me.dropped ? null : Date.now(); });
      return o;
    };
  });
  await seeded(page);
  await open(page, 'push-a', BENCH[0]);
  await page.locator('.exercise-name').click();   // a tap unlocks sound
}
const rest = (page, s) => page.evaluate(s => { window.__tones = []; FORGE.toggleTimer(s); window.__end = Date.now() + s * 1000; }, s);
const pause = page => page.evaluate(() => window.__ctx.suspend());
const heard = page => page.evaluate(() => window.__tones.filter(t => t.heard).map(t => [t.freq, t.heard - window.__end]));

test('1: a sound clock paused mid-rest, back before the end: every beep is on time, none twice', async ({ page }) => {
  await listen(page);
  await rest(page, 6);
  await page.waitForTimeout(300);
  await pause(page);
  await page.waitForTimeout(1800);
  await page.evaluate(() => window.__ctx.resume());
  await expect(page.locator('#timer-display')).toHaveText('Done!', { timeout: 9000 });
  await page.waitForTimeout(3000);   // where the late ones used to land
  const got = await heard(page);
  expect(got.map(x => x[0])).toEqual([2000, 2000, 2000, 3000, 3000, 3000]);
  // Heard at the end of each beep: 0.1 s pips at 3, 2, 1, then three at zero.
  [-2900, -1900, -900, 140, 340, 540].forEach((want, i) => expect(Math.abs(got[i][1] - want), `beep ${i + 1} at ${got[i][1]}`).toBeLessThan(400));
});

test('1: still paused when the rest ends: the late beeps are dropped, and the next rest beeps', async ({ page }) => {
  await listen(page);
  // resume() is refused until FORGE is back, as a phone does while another app has the sound.
  await page.evaluate(() => { const c = window.__ctx || new AudioContext(); window.__real = c.resume; });
  await rest(page, 4);
  await page.evaluate(() => { const c = window.__ctx; window.__wake = c.resume.bind(c); c.resume = () => Promise.resolve(); return c.suspend(); });
  await expect(page.locator('#timer-display')).toHaveText('Done!', { timeout: 7000 });
  await page.evaluate(() => { delete window.__ctx.resume; return window.__wake(); });
  await page.waitForTimeout(4500);
  expect(await heard(page)).toEqual([]);
  await rest(page, 1);
  await page.waitForTimeout(2200);
  expect((await heard(page)).filter(x => x[0] === 3000)).toHaveLength(3);
});

test('1: FORGE frozen past the end of the rest drops the beeps when it comes back', async ({ page }) => {
  await listen(page);
  await rest(page, 4);
  await page.waitForTimeout(200);
  // Frozen: no sound and no page either, so the clock jumps with nothing run.
  await page.evaluate(async () => { await window.__ctx.suspend(); const t = Date.now() + 5000; while (Date.now() < t); await window.__ctx.resume(); });
  await page.waitForTimeout(4500);
  expect(await heard(page)).toEqual([]);
});

// ---- 2. Want to ease in? ----
const last185 = history('push-a', BENCH, [[3, 185, [5, 5, 5, 5]]]);
test('2: never after set 1, however short; after set 2 when both were 2 or more under', async ({ page }) => {
  await seeded(page, last185);
  await open(page, 'push-a', BENCH[0]);
  await saveSet(page, 3);
  await expect(ease(page)).toHaveCount(0);
  await saveSet(page, 2);
  await expect(ease(page)).toContainText('Two sets in');
  await expect(ease(page)).toContainText('3 and 2 reps at 185 lb. The goal is 5. Some days the bar is just heavier.');
  await expect(page.locator('#coach-down-lighter')).toContainText('Drop to 175 lb');
  await expect(page.locator('#coach-down-sets')).toContainText('Do 3 sets, not 4');   // one is still left after it
  await expect(ease(page)).not.toContainText('First set');
  await page.locator('#coach-down-lighter').click();
  await expect(page.locator('#weight-input')).toHaveValue('175');
  await saveSet(page, 2);
  await expect(ease(page)).toHaveCount(0);
});

for (const [a, b, why] of [[4, 4, 'one rep short twice'], [3, 4, 'only set 1 was 2 short'], [4, 3, 'only set 2 was 2 short'], [3, 5, 'set 2 got there']]) {
  test(`2: ${a} then ${b} of 5 asks nothing, nor does set 3 (${why})`, async ({ page }) => {
    await seeded(page, last185);
    await open(page, 'push-a', BENCH[0]);
    await saveSet(page, a);
    await saveSet(page, b);
    await expect(ease(page)).toHaveCount(0);
    await saveSet(page, 2);
    await expect(ease(page)).toHaveCount(0);
  });
}

test('2: short means under the range, not under last time; "the weight" off a barbell; no "Do 2 sets, not 3"', async ({ page }) => {
  const logs = history('pull-b', HAMMER, [[3, 30, [15, 14, 14]]]);
  await seeded(page, logs);
  await open(page, 'pull-b', HAMMER[0]);
  await expect(page.locator('#reps-input')).toHaveValue('15');
  await saveSet(page, 12);
  await saveSet(page, 12);
  await expect(ease(page)).toHaveCount(0);
  await seeded(page, logs);
  await open(page, 'pull-b', HAMMER[0]);
  await saveSet(page, 15, 20);   // a warm-up is not a working set
  await saveSet(page, 10, 30);
  await expect(ease(page)).toHaveCount(0);
  await seeded(page, logs);
  await open(page, 'pull-b', HAMMER[0]);
  await saveSet(page, 10);
  await saveSet(page, 10);
  await expect(ease(page)).toContainText('10 reps on both sets at 30 lb. The goal is 12 to 15. Some days the weight is just heavier.');
  await expect(ease(page)).not.toContainText(/\bbar\b/);
  await expect(page.locator('#coach-down-sets')).toHaveCount(0);
  await page.locator('#coach-down-reps').click();
  await expect(page.locator('#reps-input')).toHaveValue('12');
  await expect(page.locator('.save-sub')).toHaveText('3 / 3');
});

// ---- 3. Plateau, or time for more ----
const curls = (...list) => history('pull-b', HAMMER, list);
test('3: three steady sessions at 25, then a PR at 35: no plateau pop-up before or after', async ({ page }) => {
  const steady = [[9, 25, [13, 13, 13]], [7, 25, [13, 13, 13]], [5, 25, [13, 13, 13]]];
  await seeded(page, curls(...steady));
  await open(page, 'pull-b', HAMMER[0]);
  await expect(up(page)).toHaveCount(1);
  await expect(up(page)).not.toContainText(/plateau|rebuild|lighter/i);
  await seeded(page, curls(...steady, [2, 35, [12, 12, 12]]));
  await open(page, 'pull-b', HAMMER[0]);
  await expect(page.locator('#weight-input')).toHaveValue('35');
  await expect(up(page)).toHaveCount(0);
});

test('3: the nudge names the move and its reps; one more rep, the next weight, or stay and stay quiet', async ({ page }) => {
  const logs = curls([7, 25, [13, 13, 13]], [5, 25, [13, 13, 13]], [2, 25, [13, 13, 13]]);
  await seeded(page, logs);
  await open(page, 'pull-b', HAMMER[0]);
  await expect(up(page)).toContainText('Dumbbell Hammer Curls: 25 lb for 13, 13, 13, and steady three sessions running.');
  await expect(page.locator('#coach-yes')).toContainText('Aim for 14 reps');
  await expect(page.locator('#coach-weight')).toHaveText('Go to 30 lb');
  await page.locator('#coach-yes').click();
  await expect(page.locator('#weight-input')).toHaveValue('25');
  await expect(page.locator('#reps-input')).toHaveValue('14');
  await expect(page.locator('#prog-note')).toHaveText('Aim for 14 reps today');

  await seeded(page, logs);
  await open(page, 'pull-b', HAMMER[0]);
  await page.locator('#coach-weight').click();
  await expect(page.locator('#weight-input')).toHaveValue('30');
  await expect(page.locator('#reps-input')).toHaveValue('12');
  await expect(page.locator('#prog-note')).toContainText('Up to 30 lb');

  await seeded(page, logs);
  await open(page, 'pull-b', HAMMER[0]);
  await page.locator('#coach-no').click();
  await expect(page.locator('#weight-input')).toHaveValue('25');
  await expect(page.locator('#reps-input')).toHaveValue('13');
  // The No holds for the next workout of it.
  await page.evaluate(() => {
    const l = JSON.parse(localStorage.getItem('forge_logs')), e = JSON.parse(JSON.stringify(l['pull-b'][2]));
    e.date = e.completedAt = new Date(Date.now() + 1000).toISOString();
    l['pull-b'].push(e); localStorage.setItem('forge_logs', JSON.stringify(l)); localStorage.removeItem('forge_activeWorkout');
  });
  await page.reload();
  await page.evaluate(() => localStorage.removeItem('forge_activeWorkout'));
  await page.reload();
  await expect(page.locator('#splash')).toHaveCount(0, { timeout: 10000 });
  await page.evaluate(() => { if (!document.querySelector('.start-btn')) FORGE.pickDay('pull-b'); });
  await open(page, 'pull-b', HAMMER[0]);
  await expect(up(page)).toHaveCount(0);
});

for (const [name, list] of [
  ['the reps are climbing', [[13, 13, 12], [13, 13, 13], [14, 13, 13]]],
  ['the last session dipped', [[13, 13, 13], [13, 13, 13], [13, 12, 12]]],
  ['a set fell under the range', [[13, 12, 11], [13, 12, 11], [13, 12, 11]]],
  ['one bad day bounced back past the first', [[13, 13, 12], [13, 12, 12], [13, 13, 13]]],
]) test(`3: nothing asks when ${name}`, async ({ page }) => {
  await seeded(page, curls(...list.map((r, i) => [9 - 3 * i, 25, r])));
  await open(page, 'pull-b', HAMMER[0]);
  await expect(page.locator('#weight-input')).toHaveValue('25');
  await expect(up(page)).toHaveCount(0);
});

test('3: reps down two sessions in a row names the move, the numbers and the real step', async ({ page }) => {
  await seeded(page, history('push-a', BENCH, [[9, 185, [5, 5, 5, 5]], [6, 185, [5, 5, 4, 4]], [3, 185, [4, 4, 4, 4]]]));
  await open(page, 'push-a', BENCH[0]);
  await expect(up(page)).toContainText('Barbell Flat Bench Press at 185 lb: 20 reps, then 18, then 16 across 4 sets.');
  await expect(page.locator('#coach-note')).toContainText('That\u2019s 20 lb lighter.');
  await expect(up(page)).not.toContainText('%');
  await expect(page.locator('#coach-yes')).toContainText('Rebuild from 165 lb');
  await seeded(page, curls([9, 35, [14, 14, 13]], [6, 35, [13, 13, 13]], [3, 35, [13, 12, 11]]));   // under the range now (v0.69.3)
  await open(page, 'pull-b', HAMMER[0]);
  await expect(page.locator('#coach-note')).toContainText('That\u2019s 5 lb lighter.');   // it said "about 10%" for this 14%
  await expect(page.locator('#coach-yes')).toContainText('Rebuild from 30 lb');
});

test('3: a workout cut short is not a drop', async ({ page }) => {
  await seeded(page, curls([9, 25, [13, 13, 13]], [6, 25, [13, 13]], [3, 25, [13]]));
  await open(page, 'pull-b', HAMMER[0]);
  await expect(up(page)).not.toContainText(/plateau|rebuild/i);
});

// ---- 4. Each leg, each side ----
test('4: no screen says "ea" or a bare "each", on any workout; every one-sided move says which', async ({ page }) => {
  await seeded(page);
  const days = await page.evaluate(() => DAY_KINDS.flatMap(k => k.days));
  const BARE = /\bea\b|\beach\b(?! (leg|side))/;
  const seen = new Set();
  for (const id of days) {
    const out = await page.evaluate(id => {
      FORGE.pickDay(id);
      const exs = [...document.querySelectorAll('.mt-row')].map(r => [r.querySelector('.mt-name-text').textContent, r.querySelector('.mt-sr').textContent]);
      const one = Object.fromEntries(Object.values(MOVES).filter(m => m.each).map(m => [m.name, m.each]));
      return exs.map(([n, t]) => [n, t, one[n] || '']);
    }, id);
    for (const [name, text, each] of out) {
      expect(text, `${id} ${name}`).not.toMatch(BARE);
      if (each) { seen.add(name); expect(text, `${id} ${name}`).toMatch(new RegExp(` each ${each}$`)); }
      else expect(text, `${id} ${name}`).not.toContain('each');
    }
  }
  expect(seen.size).toBeGreaterThan(20);
  expect(await page.evaluate(() => Object.values(MOVES).filter(m => m.each).length)).toBe(27);
  // Everything the programs mark "ea" is one of the 27.
  expect(await page.evaluate(() => [...Object.values(FORGE_DATA.workouts).flatMap(w => w.exercises), ...FORGE_DATA.library]
    .filter(e => /\b(ea|each)\b/.test(e.reps) && !e.each).map(e => e.id))).toEqual([]);
});

test('4: the exercise screen says each leg once, and the rest starts on Save set, not between sides', async ({ page }) => {
  await seeded(page);
  await open(page, 'legs-b', 'bulgarian-split-squat');
  await expect(page.locator('.exercise-params').first()).toContainText(/10-\u2060?12\sreps\seach\sleg/);
  await expect(page.locator('#main-content')).not.toContainText(/one set = both/i);   // Jonny: redundant
  await expect(page.locator('#rest-timer')).not.toHaveClass(/active/);
  await saveSet(page, 10, 30);
  await expect(page.locator('#rest-timer')).toHaveClass(/active/);
  await page.evaluate(() => { document.getElementById('pr-overlay').classList.remove('active'); FORGE.backToOverview(); });
  await page.locator('.wo-item[data-key="suitcase-carry"]').click();
  await expect(page.locator('.exercise-params').first()).toContainText(/30-\u2060?60s\seach\sside/);
  // A timed side: stopping the stopwatch starts no rest.
  await page.locator('#stopwatch-widget').click();
  await page.waitForTimeout(1200);
  await page.locator('#stopwatch-widget').click();
  await expect(page.locator('#rest-timer')).not.toHaveClass(/active/);
});

test('4: a carry logged before the update still opens on last time', async ({ page }) => {
  await seeded(page, { 'legs-b': [{ dayId: 'legs-b', slotId: 'legs-b', size: 'extended', date: ago(3), completedAt: ago(3), durationMin: 60, rest: 'recommended',
    exercises: [{ id: 'suitcase-carry', name: 'Suitcase Carry', completed: true, target: '30-60s ea', sets: [{ weight: 50, entered: 50, reps: 0, repsDisplay: '40s', secs: 40, display: '50 \u00b7 40s', timestamp: 1 }] }] }] });
  await open(page, 'legs-b', 'suitcase-carry');
  await expect(page.locator('#weight-input')).toHaveValue('50');
});

for (const view of ['classic', 'ez']) for (const width of [390, 360, 320]) {
  test(`4: ${view} at ${width}: Rest and its time stay on one line, on every move of the day and in the list`, async ({ page }) => {
    await page.setViewportSize({ width, height: 740 });
    await seeded(page, {}, { view });
    await page.evaluate(() => Promise.all([...document.fonts].map(f => f.load().catch(() => 0))));
    for (const day of ['legs-b', 'push-a']) {
      const split = await page.evaluate(day => {
        FORGE.pickDay(day); FORGE.startWorkout();
        const bad = [], look = where => document.querySelectorAll('.exercise-params, .wo-item-detail').forEach(k => {
          const t = k.lastChild, from = t.nodeType === 3 ? t.data.search(/rest\s+\d/i) : -1;
          if (from < 0) return;   // the warm-up row and cardio have no rest
          const r = document.createRange(); r.setStart(t, from); r.setEnd(t, t.data.trimEnd().length);
          const tops = new Set([...r.getClientRects()].map(b => Math.round(b.top)));
          // "8-9" on one line too
          const whole = document.createRange(), txt = t.data;
          for (const m of txt.matchAll(/\d+-\u2060?\d+/g)) { whole.setStart(t, m.index); whole.setEnd(t, m.index + m[0].length); if (new Set([...whole.getClientRects()].map(b => Math.round(b.top))).size !== 1) bad.push(where + ': ' + m[0]); }
          if (tops.size !== 1 || r.getBoundingClientRect().right > innerWidth) bad.push(where + ': ' + k.textContent);
          seen++;
        });
        let seen = 0; look('list');
        const n = document.querySelectorAll('.wo-item[data-key]').length;
        for (let i = 0; i < n; i++) { FORGE.goToExercise(i); look(document.querySelector('.exercise-name').textContent); }
        FORGE.backToOverview();
        return { bad, seen, n };
      }, day);
      expect(split.bad, day).toEqual([]);
      expect(split.seen).toBeGreaterThan(split.n);
      await page.goto('/seed.html'); await page.evaluate(() => localStorage.removeItem('forge_activeWorkout')); await page.goto('/index.html');
      await expect(page.locator('#splash')).toHaveCount(0, { timeout: 10000 });
    }
  });
}
