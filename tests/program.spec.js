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
  vm.runInContext(src + '\n;this.out = { FORGE_DATA, MOVES, GOALS, ROLES, EQUIPMENT, PROGRAMS };', ctx);
  return ctx.out;
}

// Plain JSON copy with the new fields taken off every exercise object.
function strip(v) {
  return JSON.parse(JSON.stringify(v, (k, val) => (NEW_FIELDS.includes(k) ? undefined : val)));
}

test('PH-PPL builds exactly what v0.41 had', () => {
  const { FORGE_DATA } = load();
  const { calculateE1RM, ...data } = FORGE_DATA;
  const golden = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures/ph-ppl-v041.json'), 'utf8'));
  const built = strip(data);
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
  const { MOVES, GOALS, ROLES, EQUIPMENT, PROGRAMS } = load();
  for (const [gid, g] of Object.entries(GOALS)) {
    for (const r of ROLES) expect(g.roles[r], `${gid}.${r}`).toBeTruthy();
  }
  for (const [pid, p] of Object.entries(PROGRAMS)) {
    const ids = p.cycle.concat(p.alternates);
    expect(new Set(ids).size, pid + ': a day listed twice').toBe(ids.length);
    expect(Object.keys(p.days).sort(), pid + ': days and lists disagree').toEqual(ids.slice().sort());
    for (const [did, d] of Object.entries(p.days)) {
      const where = `${pid}.${did}`;
      expect(GOALS[d.goal], where + ' goal').toBeTruthy();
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
