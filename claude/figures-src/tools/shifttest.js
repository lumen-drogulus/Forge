const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const out = []; const ok = (n, c) => out.push((c ? 'PASS ' : 'FAIL ') + n);
  async function run(seed, fn) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    const p = await ctx.newPage(); await p.route(/script\.google\.com|googleapis|gstatic|jsdelivr/, r => r.abort());
    const errs = []; p.on('pageerror', e => errs.push(e.message));
    await ctx.addInitScript(s => { if (!localStorage.__seeded) { for (const k in s) localStorage.setItem(k, JSON.stringify(s[k])); localStorage.__seeded = '1'; } }, seed);
    await p.goto('http://localhost:8765/index.html'); await p.waitForTimeout(2600);
    const r = await fn(p); ok('no page errors', errs.length === 0); await ctx.close(); return r;
  }
  const log = { 'push-a': [{ dayId: 'push-a', slotId: 'push-a', size: 'extended', date: '2026-11-10', completedAt: '2026-11-10T20:00:00.000Z', durationMin: 60, exercises: [{ id: 'bb-flat-bench', name: 'Barbell Flat Bench Press', sets: [{ weight: 95, entered: 95, reps: 5, repsDisplay: '5', display: '95 × 5', timestamp: '2026-11-10T19:10:00.000Z' }] }] }] };
  // 1. extended -> normal, card shows v0.33, stays put on second boot
  await run({ forge_settings: { bodyWeight: 185, workoutSize: 'extended' }, forge_logs: log, forge_seenRelease: 'v0.32' }, async p => {
    const s = await p.evaluate(() => JSON.parse(localStorage.forge_settings));
    ok('extended moved to normal', s.workoutSize === 'normal' && s.sizeShift === 33 && s.bodyWeight === 185);
    const card = await p.evaluate(() => document.body.textContent.includes('Sizes moved up') && document.body.textContent.includes('Eight new moves'));
    ok('What\'s new shows v0.33', card);
    await p.reload(); await p.waitForTimeout(2400);
    ok('second boot leaves it at normal', (await p.evaluate(() => JSON.parse(localStorage.forge_settings).workoutSize)) === 'normal');
    const cal = await p.evaluate(() => JSON.parse(localStorage.forge_completedDays)[0].size);
    ok('past session keeps its logged size', cal === 'extended');
  });
  // 2. normal -> light; light stays light
  await run({ forge_settings: { workoutSize: 'normal' }, forge_logs: log, forge_seenRelease: 'v0.32' }, async p => ok('normal moved to light', (await p.evaluate(() => JSON.parse(localStorage.forge_settings).workoutSize)) === 'light'));
  await run({ forge_settings: { workoutSize: 'light' }, forge_logs: log, forge_seenRelease: 'v0.32' }, async p => ok('light stays light', (await p.evaluate(() => JSON.parse(localStorage.forge_settings).workoutSize)) === 'light'));
  // 3. fresh install: default normal, flag set
  await run({}, async p => { const s = await p.evaluate(() => JSON.parse(localStorage.forge_settings || '{}')); ok('fresh install flagged, stays on Normal', s.sizeShift === 33 && s.workoutSize === 'normal'); });
  // 4. a workout in progress at the old Extended keeps its nine moves
  const names9 = ['explosive-pushup', 'bb-flat-bench', 'bb-overhead-press', 'incline-bb-press', 'weighted-dips-a', 'cg-bench-press', 'back-extension', 'reverse-crunch', 'supine-neck-flexion'];
  const active = { dayId: 'push-a', workoutPhase: 'overview', currentExerciseIndex: 3, currentSetIndex: 0, skippedExercises: [], workoutStartTime: Date.now() - 600000,
    activeWorkoutLog: { dayId: 'push-a', slotId: 'push-a', size: 'extended', date: '2026-11-12', exercises: names9.map(id => ({ id, name: id, sets: [] })) } };
  await run({ forge_settings: { workoutSize: 'extended' }, forge_logs: log, forge_activeWorkout: active, forge_seenRelease: 'v0.32' }, async p => {
    const a = await p.evaluate(() => JSON.parse(localStorage.forge_activeWorkout).activeWorkoutLog.size);
    ok('in-progress workout relabelled normal', a === 'normal');
    const ids = await p.evaluate(() => FORGE_DATA.workouts['push-a'].exercises.filter(e => e.tier <= 2).map(e => e.id));
    ok('new Normal list equals the old Extended list, same order', JSON.stringify(ids) === JSON.stringify(names9));
  });
  // 5. alternate in progress untouched
  const alt = JSON.parse(JSON.stringify(active)); alt.dayId = 'cal-push'; alt.activeWorkoutLog.dayId = 'cal-push'; alt.activeWorkoutLog.slotId = null;
  await run({ forge_settings: { workoutSize: 'extended' }, forge_activeWorkout: alt, forge_logs: log, forge_seenRelease: 'v0.32' }, async p => ok('alternate in progress keeps its size', (await p.evaluate(() => JSON.parse(localStorage.forge_activeWorkout).activeWorkoutLog.size)) === 'extended'));
  // 6. sizes on the start sheet and the add list
  await run({ forge_settings: { workoutSize: 'extended' }, forge_logs: log, forge_seenRelease: 'v0.33' }, async p => {
    const r = await p.evaluate(() => { const o = {}; for (const d of ['push-a', 'pull-a', 'legs-a', 'push-b', 'pull-b', 'legs-b', 'cal-push', 'back-core']) { const w = FORGE_DATA.workouts[d]; o[d] = [1, 2, 3].map(t => w.exercises.filter(e => (e.tier || 1) <= t).length).join('/'); } return o; });
    out.push('counts ' + JSON.stringify(r));
    const dup = await p.evaluate(() => Object.values(FORGE_DATA.workouts).filter(w => new Set(w.exercises.map(e => e.id)).size !== w.exercises.length).map(w => w.id));
    ok('no duplicate id inside a workout', dup.length === 0);
    const cov = await p.evaluate(() => { const ids = new Set(); Object.values(FORGE_DATA.workouts).forEach(w => w.exercises.forEach(e => ids.add(e.id))); return [...ids].filter(i => !ForgeFigures.has(i)); });
    ok('every exercise id has a figure', cov.length === 0); out.push('unique ids ' + await p.evaluate(() => { const ids = new Set(); Object.values(FORGE_DATA.workouts).forEach(w => w.exercises.forEach(e => ids.add(e.id))); return ids.size; }));
  });
  console.log(out.join('\n')); await b.close();
})();
