// Program format checks (v0.42). No browser: loads the data files in Node,
// the way index.html loads them, and checks what they build.
//
// The PH-PPL program moved into the shared format in v0.42. The app must see
// exactly what it saw before, so the built FORGE_DATA is compared with a
// snapshot taken from v0.41 (tests/fixtures/ph-ppl-v041.json). The only
// differences allowed are the two new fields: role on a day's exercises and
// equip on every move. If PH-PPL is ever changed on purpose, this test is the
// one to update: rebuild the snapshot and say so in the pull request.
//
// v0.53 changed PH-PPL on purpose. Rather than a new snapshot, the v0.41 one
// is kept and V053 below lists every change, so the test still proves that
// nothing else moved: small-lift rep ranges, the arm moves swapped onto their
// matching days, and Volume Push / Volume Pull extended minutes.
const { test, expect } = require('./no-splash');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');
const NEW_FIELDS = ['role', 'equip', 'small', 'incline', 'fullName', 'each'];

function load() {
  const ctx = { window: {} };
  vm.createContext(ctx);
  const files = ['js/config.js', 'js/data.js', 'js/programs.js'];
  const src = files.map(f => fs.readFileSync(path.join(ROOT, f), 'utf8')).join('\n;\n');
  vm.runInContext(src + '\n;this.out = { FORGE_DATA, MOVES, GOALS, ROLES, EQUIPMENT, PROGRAMS, WARMUPS, QUIZ_GOALS, SMALL_LIFT_REPS, smallLiftReps, applyProgram, buildProgram };', ctx);
  return ctx.out;
}

// Plain JSON copy with the new fields taken off every exercise object.
function strip(v) {
  return JSON.parse(JSON.stringify(v, (k, val) => (NEW_FIELDS.includes(k) ? undefined : val)));
}

// Every intended change to PH-PPL since v0.41, applied to the v0.41 snapshot.
function V053(g) {
  const w = g.workouts;
  const ex = (day, id) => w[day].exercises.find(e => e.id === id);
  const at = (day, id) => w[day].exercises.findIndex(e => e.id === id);
  const clone = o => JSON.parse(JSON.stringify(o));
  // Small lifts (SMALL_LIFT_REPS): isolations 12-15, dumbbell presses and rows 8-12.
  [['pull-a', 'chest-supported-row', '8-12'], ['pull-a', 'bb-curls', '12-15'], ['pull-a', 'preacher-curl', '12-15'],
   ['push-b', 'db-incline-press', '8-12'], ['pull-b', 'face-pulls', '12-15'], ['pull-b', 'db-hammer-curls', '12-15'],
   ['back-core', 'chest-supported-row', '8-12'], ['back-core', 'face-pulls', '12-15']]
    .forEach(([d, id, r]) => { ex(d, id).reps = r; });
  // Heavy Push and Heavy Pull trade their tier 3 arm move (both power days).
  const curl = Object.assign(clone(ex('push-a', 'incline-db-curl')), { reps: '12-15' });
  const skull = Object.assign(clone(ex('pull-a', 'ez-skull-crusher')), { reps: '12-15' });
  w['push-a'].exercises[at('push-a', 'incline-db-curl')] = skull;
  w['pull-a'].exercises[at('pull-a', 'ez-skull-crusher')] = curl;
  // Volume Push's two curls replace Volume Pull's tier 3 Tricep Pushdown (both hypertrophy days).
  const moved = ['cable-curl-behind', 'ez-reverse-curl'].map(id => clone(ex('push-b', id)));
  w['push-b'].exercises = w['push-b'].exercises.filter(e => !['cable-curl-behind', 'ez-reverse-curl'].includes(e.id));
  w['pull-b'].exercises.splice(at('pull-b', 'tricep-pushdown'), 1, ...moved);
  // Library copies follow the same ranges (Add exercise).
  g.library.find(e => e.id === 'db-curl').reps = '12-15';
  g.library.find(e => e.id === 'cable-curl').reps = '12-15';
  w['push-b'].minutesBySize.extended = 84;
  w['pull-b'].minutesBySize.extended = 110;
  return g;
}

// v0.57.2 on purpose: Volume Push gets two Extended-only moves (v0.53 left it
// with none, so Extended matched Normal), and every push-up tip says how to
// make it easier (incline) or harder (decline). Pike's old "feet on a bench" was backwards.
const INCLINE_LINE = 'Too hard? Hands up on a bench, a box or anything sturdy (incline). Too easy? Feet up on a bench (decline). Pick Incline or Decline when you log the set.';
const TIP_FIXES = {
  'explosive-pushup': ['Power intent, not grinding reps.', 'Power intent, not grinding reps. ' + INCLINE_LINE],
  'pike-pushup': ['If too hard, elevate feet on a bench to reduce load.', INCLINE_LINE],
  'pushup': ['Too easy? Elevate the feet. Too hard? Hands on a bench.', INCLINE_LINE],
  'diamond-pushup': ['the whole way down.', 'the whole way down. ' + INCLINE_LINE],
  'archer-pushup': ['the straight arm wants to collapse.', 'the straight arm wants to collapse. ' + INCLINE_LINE]
};
function V0572(g) {
  const w = g.workouts;
  const clone = o => JSON.parse(JSON.stringify(o));
  const all = () => [].concat(...Object.values(w).map(d => d.exercises), g.library);
  const find = id => all().find(e => e.id === id);
  const press = Object.assign(clone(find('machine-chest-press')), { tier: 3, sets: 3, reps: '10-12', rpe: '8-9', rest: 60, restLabel: '60 sec' });
  const diamond = Object.assign(clone(find('diamond-pushup')), { tier: 3, sets: 3, reps: '8-15', rpe: '9', rest: 45, restLabel: '45 sec' });
  w['push-b'].exercises.push(press, diamond);
  w['push-b'].minutesBySize.extended = 102;
  all().forEach(e => {
    const fix = TIP_FIXES[e.id];
    if (fix && typeof e.tip === 'string' && e.tip.includes(fix[0])) e.tip = e.tip.replace(fix[0], fix[1]);
  });
  return g;
}

// v0.57.3 on purpose (Jonny, Dec 21): Dead Bug is off every day. Plank takes its
// slot on Heavy Pull and Back & Core, Side Plank on Calisthenics Push, and
// Dead Bug joins the library so it stays in Add exercise.
function V0573(g) {
  const w = g.workouts;
  const clone = o => JSON.parse(JSON.stringify(o));
  const lib = id => clone(g.library.find(e => e.id === id));
  const bug = clone(w['pull-a'].exercises.find(e => e.id === 'dead-bug'));
  const put = (day, ex) => { w[day].exercises[w[day].exercises.findIndex(e => e.id === 'dead-bug')] = Object.assign(ex, { tier: 1 }); };
  put('pull-a', lib('plank'));
  put('back-core', lib('plank'));
  put('cal-push', lib('side-plank'));
  g.library.push(bug);
  return g;
}

// v0.61.10: the demo videos come from one set of channels, listed in fixtures/videos.json.
// Nothing else about the moves changed.
const VIDEOS = require('./fixtures/videos.json');
function V06110(g) {
  [].concat(...Object.values(g.workouts).map(d => d.exercises), g.library).forEach(e => {
    if (VIDEOS[e.id]) e.video = 'https://www.youtube.com/watch?v=' + VIDEOS[e.id];
  });
  return g;
}

// v0.66.2: a set of carries is both sides, and the tip says so.
function V0662(g) {
  Object.values(g.workouts).forEach(d => d.exercises.forEach(e => {
    if (e.id === 'suitcase-carry') e.tip = e.tip.replace('Switch hands each set.', 'Walk one side, then switch hands: that\u2019s one set.');
  }));
  return g;
}

test('PH-PPL builds exactly what v0.41 had, plus the listed v0.53, v0.57.2, v0.57.3, v0.61.10 and v0.66.2 changes', () => {
  const { FORGE_DATA } = load();
  // v0.43 added allDays and program (lookups for other programs' days), and
  // workouts carries the other programs' days after PH-PPL's own.
  const { calculateE1RM, allDays, program, ...data } = FORGE_DATA;
  expect(program.id).toBe('ph-ppl');
  const golden = V0662(V06110(V0573(V0572(V053(JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures/ph-ppl-v041.json'), 'utf8')))))));
  delete golden.sheetsWebhookUrl; delete golden.sheetsViewUrl;   // the Google Sheets addresses, gone since v0.61.9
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
    expect(p.alternates, pid).toEqual([]);   // no days of their own to swap in; the picker offers every workout (v0.64)
    for (const q of QUIZ_GOALS) {
      const info = applyProgram({ id: pid, goal: q.id });
      expect(info.id).toBe(pid);
      expect(FORGE_DATA.cycleDays.map(d => d.id)).toEqual(p.cycle);
      for (const d of FORGE_DATA.cycleDays) {
        const w = FORGE_DATA.workouts[d.id];
        // v0.61: Bro Split keeps muscle reps whatever the goal.
        const goal = p.days[d.id].goal === '$goal' ? q.id : p.days[d.id].goal;
        expect(d.type).toBe(GOALS[goal].type);
        expect(w.exercises.filter(e => e.tier === 1).length, pid + ' ' + d.id + ' light').toBeGreaterThanOrEqual(3);
        for (const e of w.exercises) {
          const slot = p.days[d.id].exercises.find(s => s.move === e.id);
          if (slot.reps === undefined && !MOVES[e.id].small) expect(e.reps).toBe(GOALS[goal].roles[slot.role].reps);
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

// ---- v0.53: small lifts earn the jump with reps ----
test('v0.53: every small lift on every program and goal runs its wider range', () => {
  const { MOVES, PROGRAMS, GOALS, SMALL_LIFT_REPS, buildProgram } = load();
  expect(SMALL_LIFT_REPS).toEqual({ isolation: [12, 15], dumbbell: [8, 12] });
  let seen = { isolation: 0, dumbbell: 0 };
  for (const p of Object.values(PROGRAMS)) {
    for (const goal of Object.keys(GOALS)) {
      const b = buildProgram(p, goal);
      for (const w of Object.values(b.workouts)) {
        for (const e of w.exercises) {
          const kind = MOVES[e.id].small;
          if (!kind) continue;
          seen[kind]++;
          const m = /^(\d+)-(\d+)( ea| each)?$/.exec(e.reps);
          expect(m, `${p.id} ${w.id} ${e.id} reps ${e.reps}`).toBeTruthy();
          if (+m[1] >= 15) continue;   // already a wide high-rep range (wrist curls 15-20)
          expect([+m[1], +m[2]], `${p.id} ${w.id} ${e.id}`).toEqual(SMALL_LIFT_REPS[kind]);
        }
      }
    }
  }
  expect(seen.isolation).toBeGreaterThan(0);
  expect(seen.dumbbell).toBeGreaterThan(0);
  // The ones the rule names, by kind.
  for (const id of ['db-curl', 'db-lateral-raise', 'cable-flyes', 'tricep-pushdown', 'ez-skull-crusher']) expect(MOVES[id].small).toBe('isolation');
  for (const id of ['db-bench-press', 'db-incline-press', 'db-shoulder-press', 'db-row', 'chest-supported-row']) expect(MOVES[id].small).toBe('dumbbell');
  for (const id of ['bb-flat-bench', 'bb-back-squat', 'bulgarian-split-squat', 'kb-press', 'standing-calf-raise']) expect(MOVES[id].small).toBeUndefined();
});

test('v0.53: PH-PPL curls are on pull days and tricep work on push days', () => {
  const { FORGE_DATA, applyProgram } = load();
  applyProgram({ id: 'ph-ppl', goal: 'general' });
  const curls = ['incline-db-curl', 'bb-curls', 'preacher-curl', 'cable-curl-behind', 'ez-reverse-curl', 'db-hammer-curls', 'db-curl', 'cable-curl'];
  const triceps = ['ez-skull-crusher', 'tricep-pushdown', 'cable-oh-tricep-ext', 'cg-bench-press'];
  const ids = d => FORGE_DATA.workouts[d].exercises.map(e => e.id);
  for (const d of ['push-a', 'push-b']) expect(ids(d).filter(id => curls.includes(id)), d).toEqual([]);
  for (const d of ['pull-a', 'pull-b']) expect(ids(d).filter(id => triceps.includes(id)), d).toEqual([]);
  expect(ids('push-a')).toContain('ez-skull-crusher');
  expect(ids('pull-a')).toContain('incline-db-curl');
  expect(ids('pull-b')).toEqual(expect.arrayContaining(['cable-curl-behind', 'ez-reverse-curl', 'db-hammer-curls']));
  // No other preset split has a curl on a push day or a tricep move on a pull day.
  const { PROGRAMS } = load();
  for (const p of Object.values(PROGRAMS)) for (const [id, d] of Object.entries(p.days)) {
    const moves = d.exercises.map(s => s.move);
    if (/push/i.test(d.name)) expect(moves.filter(m => curls.includes(m)), p.id + ' ' + id).toEqual([]);
    if (/pull/i.test(d.name)) expect(moves.filter(m => triceps.includes(m)), p.id + ' ' + id).toEqual([]);
  }
});

test('v0.53: smallLiftReps keeps each/ea, high-rep ranges and anything that isn\'t reps', () => {
  const { smallLiftReps, FORGE_DATA } = load();
  expect(smallLiftReps('db-curl', '10')).toBe('12-15');
  expect(smallLiftReps('db-curl', '8-10 ea')).toBe('12-15 ea');
  expect(smallLiftReps('db-row', '10 each')).toBe('8-12 each');
  expect(smallLiftReps('db-bench-press', '5')).toBe('8-12');
  expect(smallLiftReps('wrist-curl', '15-20')).toBe('15-20');
  expect(smallLiftReps('db-curl', 'to failure')).toBe('to failure');
  expect(smallLiftReps('db-lateral-raise', '30-60s')).toBe('30-60s');
  expect(smallLiftReps('bb-flat-bench', '5')).toBe('5');
  expect(smallLiftReps('leg-extension', '12')).toBe('12');   // heavy machine: not a small lift
  for (const e of FORGE_DATA.library) if (e.small === 'isolation' && !/^1[5-9]/.test(e.reps)) expect(e.reps, e.id).toMatch(/^12-15/);
});
