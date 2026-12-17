// Program format checks (v0.42). No browser: loads the data files in Node,
// the way index.html loads them, and checks what they build.
//
// The PH-PPL program moved into the shared format in v0.42. The app must see
// exactly what it saw before, so the built FORGE_DATA is compared with a
// snapshot taken from v0.41 (tests/fixtures/ph-ppl-v041.json). The only
// differences allowed are the two new fields: role on a day's exercises and
// equip on every move. If PH-PPL is ever changed on purpose, this test is the
// one to update: rebuild the snapshot and say so in the pull request.
const { test, expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');
const NEW_FIELDS = ['role', 'equip'];

function load() {
  const ctx = { window: {} };
  vm.createContext(ctx);
  const files = ['js/config.js', 'js/data.js', 'js/programs.js'];
  const src = files.map(f => fs.readFileSync(path.join(ROOT, f), 'utf8')).join('\n;\n');
  vm.runInContext(src + '\n;this.out = { FORGE_DATA, MOVES, GOALS, ROLES, EQUIPMENT, PROGRAMS, WARMUPS, QUIZ_GOALS, applyProgram };', ctx);
  return ctx.out;
}

// Plain JSON copy with the new fields taken off every exercise object.
function strip(v) {
  return JSON.parse(JSON.stringify(v, (k, val) => (NEW_FIELDS.includes(k) ? undefined : val)));
}

test('PH-PPL builds exactly what v0.41 had', () => {
  const { FORGE_DATA } = load();
  // v0.43 added allDays and program (lookups for other programs' days), and
  // workouts carries the other programs' days after PH-PPL's own.
  const { calculateE1RM, allDays, program, ...data } = FORGE_DATA;
  expect(program.id).toBe('ph-ppl');
  const golden = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures/ph-ppl-v041.json'), 'utf8'));
  const built = strip(data);
  const own = Object.keys(golden.workouts);
  expect(Object.keys(built.workouts).slice(0, own.length)).toEqual(own);
  built.workouts = Object.fromEntries(own.map(k => [k, built.workouts[k]]));
  // Compare piece by piece so a failure names the day that changed.
  expect(Object.keys(built).sort()).toEqual(Object.keys(golden).sort());
  for (const k of Object.keys(golden)) {
    if (k === 'workouts') continue;
    expect(built[k], k).toEqual(golden[k]);
  }
  expect(Object.keys(built.workouts)).toEqual(Object.keys(golden.workouts));
  for (const id of Object.keys(golden.workouts)) {
    expect(built.workouts[id], 'workouts.' + id).toEqual(golden.workouts[id]);
  }
  // Order matters to the app (rotation, picker lists): check it as well.
  expect(JSON.stringify(built.cycleDays)).toBe(JSON.stringify(golden.cycleDays));
  expect(Object.keys(built.alternates)).toEqual(Object.keys(golden.alternates));
  expect(calculateE1RM(100, 5)).toBe(117);
});

test('every program is well formed', () => {
  const { MOVES, GOALS, ROLES, EQUIPMENT, PROGRAMS, WARMUPS } = load();
  for (const [gid, g] of Object.entries(GOALS)) {
    for (const r of ROLES) expect(g.roles[r], `${gid}.${r}`).toBeTruthy();
  }
  const seenDay = {};
  for (const [pid, p] of Object.entries(PROGRAMS)) {
    for (const id of p.cycle.concat(p.alternates)) {
      // Logs and the calendar are keyed by day id, across every program.
      expect(seenDay[id], `${pid}.${id} also in ${seenDay[id]}`).toBeUndefined();
      seenDay[id] = pid;
    }
    const ids = p.cycle.concat(p.alternates);
    expect(new Set(ids).size, pid + ': a day listed twice').toBe(ids.length);
    // v0.48: no codes on screen, so the name alone has to tell days apart
    // (recap, picker, calendar sheet). No letters standing in for a name.
    const names = ids.map(id => p.days[id].name);
    expect(new Set(names).size, pid + ': two days share a name').toBe(names.length);
    for (const n of names) expect(n, pid + ': A/B-style name ' + n).not.toMatch(/ [A-C]$/);
    expect(Object.keys(p.days).sort(), pid + ': days and lists disagree').toEqual(ids.slice().sort());
    for (const [did, d] of Object.entries(p.days)) {
      const where = `${pid}.${did}`;
      expect(d.goal === '$goal' || !!GOALS[d.goal], where + ' goal').toBe(true);
      if (typeof d.warmup === 'string') expect(WARMUPS[d.warmup], where + ' warmup').toBeTruthy();
      expect(d.code, where + ' code').toBeTruthy();
      for (const s of d.exercises) {
        expect(MOVES[s.move], where + ' move ' + s.move).toBeTruthy();
        expect([1, 2, 3], where + ' tier ' + s.move).toContain(s.tier);
        expect(ROLES, where + ' role ' + s.move).toContain(s.role);
      }
    }
  }
  for (const [id, m] of Object.entries(MOVES)) {
    expect(Array.isArray(m.equip), id + ' has no equip').toBe(true);
    for (const t of m.equip) expect(Object.keys(EQUIPMENT), id + ' equip ' + t).toContain(t);
  }
});

test('every preset builds under every quiz goal, and keeps reps from the goal', () => {
  const { FORGE_DATA, PROGRAMS, GOALS, QUIZ_GOALS, MOVES, applyProgram } = load();
  for (const [pid, p] of Object.entries(PROGRAMS)) {
    if (pid === 'ph-ppl') continue;
    expect(p.alternates, pid).toEqual([]);   // gym presets: no swap-in days yet
    for (const q of QUIZ_GOALS) {
      const info = applyProgram({ id: pid, goal: q.id });
      expect(info.id).toBe(pid);
      expect(FORGE_DATA.cycleDays.map(d => d.id)).toEqual(p.cycle);
      for (const d of FORGE_DATA.cycleDays) {
        const w = FORGE_DATA.workouts[d.id];
        expect(d.type).toBe(GOALS[q.id].type);
        expect(w.exercises.filter(e => e.tier === 1).length, pid + ' ' + d.id + ' light').toBeGreaterThanOrEqual(3);
        for (const e of w.exercises) {
          const slot = p.days[d.id].exercises.find(s => s.move === e.id);
          if (slot.reps === undefined) expect(e.reps).toBe(GOALS[q.id].roles[slot.role].reps);
          expect(MOVES[e.id].kb, pid + ' kettlebell move').toBeFalsy();
        }
        expect(w.minutesBySize.normal).toBeGreaterThan(w.minutesBySize.light);
      }
      // Every move still reachable for Add exercise and history.
      const reach = new Set();
      Object.values(FORGE_DATA.workouts).forEach(w => w.exercises.forEach(e => reach.add(e.id)));
      FORGE_DATA.library.forEach(e => reach.add(e.id));
      expect(Object.keys(MOVES).filter(id => !reach.has(id))).toEqual([]);
      const onActive = new Set();
      FORGE_DATA.cycleDays.forEach(d => FORGE_DATA.workouts[d.id].exercises.forEach(e => onActive.add(e.id)));
      FORGE_DATA.library.forEach(e => onActive.add(e.id));
      expect(Object.keys(MOVES).filter(id => !onActive.has(id)), pid + ' Add exercise').toEqual([]);
      // Days of other programs stay known to the calendar.
      expect(FORGE_DATA.allDays['push-a'].code).toBe('P1');
    }
  }
  applyProgram(null);
  expect(FORGE_DATA.program.id).toBe('ph-ppl');
});
