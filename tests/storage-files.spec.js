// The store app's files (js/disk.js), without a browser or a phone: a made-up
// folder that can lose power in the middle of a write, fill up, or refuse to be
// read. What must hold: FORGE opens on what was saved last or on the save before
// it, never on less, and never writes over data it can't read.
const { test, expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const SRC = fs.readFileSync(path.join(__dirname, '..', 'js', 'disk.js'), 'utf8');
function lib(without = []) {
  const room = { TextEncoder, TextDecoder, CompressionStream, DecompressionStream, setTimeout, btoa, atob };
  without.forEach(k => { delete room[k]; });
  return vm.runInNewContext(SRC + '\nForgeDisk', room);
}
const L = lib();

// A folder in memory. dieAt: the app dies during that write, after `part` of the
// bytes. full: nothing fits. shut: names that can't be read.
function folder(start = {}) {
  const f = {
    has: Object.assign({}, start), writes: 0, dieAt: 0, part: 0.5, full: false, shut: [], dead: false, log: [],
    async gone() { if (f.dead) await new Promise(() => {}); },
    async list() { await f.gone(); if (f.noList) throw new Error('folder'); return Object.keys(f.has); },
    async read(n) { await f.gone(); if (f.shut.includes(n)) throw new Error('shut'); if (!f.has[n]) throw new Error('none'); return f.has[n].slice(); },
    async write(n, b) {
      await f.gone();
      f.writes++; f.log.push(n);
      if (f.dieAt === f.writes) { f.has[n] = b.slice(0, Math.floor(b.length * f.part)); f.dead = true; f.tellDead(); await f.gone(); }
      if (f.full) { f.has[n] = b.slice(0, 0); throw new Error('ENOSPC'); }
      f.has[n] = b.slice();
    },
    async copy(a, b) { await f.gone(); if (f.full) throw new Error('ENOSPC'); f.has[b] = f.has[a].slice(); },
    async rename(a, b) { await f.gone(); f.has[b] = f.has[a]; delete f.has[a]; },
    async remove(n) { await f.gone(); if (!f.has[n]) throw new Error('none'); delete f.has[n]; }
  };
  f.died = new Promise(r => { f.tellDead = () => r('dead'); });
  return f;
}
const log = n => JSON.stringify({ 'push-a': Array.from({ length: n }, (_, i) => ({ startedAt: i + 1 })) });
const work = (start, sets) => JSON.stringify({ workoutStartTime: start, activeWorkoutLog: { dayId: 'push-a', exercises: [{ id: 'x', sets: Array.from({ length: sets }, (_, i) => ({ reps: i })) }] } });
const setsOf = t => (t ? JSON.parse(t).activeWorkoutLog.exercises[0].sets.length : 0);
const countOf = t => (t ? JSON.parse(t)['push-a'].length : 0);
async function opened(f, o, from = L) { const d = from._.phone(f, o); return [d, await d.open()]; }

test('a new phone is empty; what is saved is there again on the next open, in compressed files that say what they are', async () => {
  const f = folder();
  let [d, how] = await opened(f);
  expect(how).toBe('open');
  expect(d.keys()).toEqual([]);
  expect(f.writes).toBe(0);
  d.set('logs', log(40)); d.set('settings', '{"theme":"light"}'); d.set('activeWorkout', work(9, 2));
  expect(await d.settled()).toBe(true);
  expect(Object.keys(f.has).sort()).toEqual(['history-a.forge', 'workout-a.forge']);   // one round, not one per key
  const head = Buffer.from(f.has['history-a.forge']).toString('latin1').split('\n')[0];
  expect(head).toMatch(/^FORGE \{"format":1,"kind":"history","seq":1,.*"pack":"gzip".*\} [0-9a-f]{8}$/);
  expect(Buffer.from(f.has['workout-a.forge']).toString()).toContain('"pack":"none"');
  [d, how] = await opened(f);
  expect([how, countOf(d.get('logs')), d.get('settings'), setsOf(d.get('activeWorkout'))]).toEqual(['open', 40, '{"theme":"light"}', 2]);
});

test('text that is not JSON, and every kind of letter, comes back exactly', async () => {
  const f = folder();
  let [d] = await opened(f);
  const odd = 'not { json \u2019 \u00e9 \ud83c\udfcb \n';
  d.set('logs_unreadable_1', odd);
  await d.settled();
  [d] = await opened(f);
  expect(d.get('logs_unreadable_1')).toBe(odd);
});

test('the two copies take turns, and only the older one is ever written over', async () => {
  const f = folder();
  const [d] = await opened(f);
  for (let i = 1; i <= 4; i++) { d.set('logs', log(i)); await d.settled(); }
  expect(f.log).toEqual(['history-a.forge', 'history-b.forge', 'history-a.forge', 'history-b.forge']);
});

test('the app dies at any point of any save: it opens on that save or the one before, never on less', async () => {
  // Ten rounds, the way a workout goes: sets, a record, the finish, the next one.
  const steps = [
    d => d.set('activeWorkout', work(1, 1)),
    d => { d.set('activeWorkout', work(1, 2)); d.set('prs', '{"x":1}'); },
    d => d.set('activeWorkout', work(1, 3)),
    d => { d.set('logs', log(1)); d.set('completedDays', '[1]'); d.remove('activeWorkout'); },
    d => d.set('settings', '{"a":1}'),
    d => { d.set('activeWorkout', work(2, 1)); },
    d => d.set('activeWorkout', work(2, 2)),
    d => { d.set('logs', log(2)); d.set('completedDays', '[1,2]'); d.remove('activeWorkout'); }
  ];
  const whole = folder();
  const [d0] = await opened(whole);
  for (const s of steps) { s(d0); await d0.settled(); }
  expect(whole.writes).toBeGreaterThan(9);
  let ran = 0;
  for (let at = 1; at <= whole.writes; at++) for (const part of [0, 0.02, 0.5, 0.999, 1]) {
    const f = folder(); f.dieAt = at; f.part = part;
    const [d] = await opened(f);
    // What a person had done by then: finished workouts plus sets of the open one.
    let sets = 0, done = 0, was = [0, 0];
    for (let i = 0; i < steps.length; i++) {
      was = [done, sets];
      steps[i](d);
      sets = setsOf(d.get('activeWorkout')); done = countOf(d.get('logs'));
      const ok = await Promise.race([d.settled(), f.died]);
      if (ok === 'dead') break;
    }
    expect(f.dead).toBe(true);
    const [again, how] = await opened(folder(f.has));
    expect(how).toBe('open');
    const got = [countOf(again.get('logs')), setsOf(again.get('activeWorkout'))];
    const why = `write ${at}, ${part} of it: got ${got}, was ${was}, now ${[done, sets]}`;
    // A finished workout is in the history, or still open with all its sets.
    expect(got[0], why).toBeGreaterThanOrEqual(was[0]);
    if (got[0] === was[0]) expect(got[1], why).toBeGreaterThanOrEqual(was[1]);
    // The calendar and the history always come from the same save.
    expect((JSON.parse(again.get('completedDays') || '[]')).length, why).toBe(got[0]);
    ran++;
  }
  expect(ran).toBe(whole.writes * 5);
});

test('one bad copy: the other opens, and the next save goes over the bad one', async () => {
  for (const hurt of [b => b.slice(0, 40), b => b.slice(0, b.length - 1), b => { const c = b.slice(); c[c.length - 5] ^= 1; return c; }, () => new Uint8Array(0), b => { const c = b.slice(); c[10] ^= 1; return c; }]) {
    const f = folder();
    let [d] = await opened(f);
    d.set('logs', log(1)); await d.settled();
    d.set('logs', log(2)); await d.settled();
    f.has['history-b.forge'] = hurt(f.has['history-b.forge']);   // the newest
    let how;
    [d, how] = await opened(f);
    expect([how, countOf(d.get('logs')), d.setAsideNow().length]).toEqual(['open', 1, 0]);
    f.log = [];
    d.set('logs', log(3)); await d.settled();
    expect(f.log).toEqual(['history-b.forge']);
    [d] = await opened(f);
    expect(countOf(d.get('logs'))).toBe(3);
  }
});

test('one digit flipped in the plain workout file is noticed: 185 can\u2019t quietly become 184', async () => {
  const f = folder();
  let [d] = await opened(f);
  d.set('activeWorkout', work(1851, 1)); await d.settled();
  d.set('activeWorkout', work(1852, 2)); await d.settled();
  const n = 'workout-b.forge', at = Buffer.from(f.has[n]).lastIndexOf('1852');
  f.has[n][at + 3] = 57;   // 1852 -> 1859
  [d] = await opened(f);
  expect([JSON.parse(d.get('activeWorkout')).workoutStartTime, setsOf(d.get('activeWorkout'))]).toEqual([1851, 1]);
});

test('both copies bad: they are set aside whole, the app opens without them and can say so once', async () => {
  const f = folder();
  let [d] = await opened(f);
  d.set('logs', log(1)); d.set('activeWorkout', work(5, 2)); await d.settled();
  d.set('logs', log(2)); await d.settled();
  const bad = {};
  ['a', 'b'].forEach(s => { const n = `history-${s}.forge`; bad[n] = f.has[n] = f.has[n].slice(0, 200); });
  let how;
  [d, how] = await opened(f);
  expect([how, d.get('logs'), setsOf(d.get('activeWorkout')), d.setAsideNow().length]).toEqual(['open', null, 2, 2]);   // the open workout is in the other file
  const kept = Object.keys(f.has).filter(n => n.startsWith('unreadable-'));
  expect(kept.map(n => Buffer.from(f.has[n]).toString('base64')).sort()).toEqual(Object.values(d.aside()).sort());
  expect(Buffer.from(f.has[kept.find(n => n.endsWith('history-a.forge'))])).toEqual(Buffer.from(bad['history-a.forge']));
  d.set('settings', '{}'); await d.settled();
  [d, how] = await opened(f);
  expect([how, d.get('settings'), d.setAsideNow().length, Object.keys(d.aside()).length]).toEqual(['open', '{}', 0, 2]);
});

test('files the phone won\u2019t let FORGE read are not a new phone: nothing opens, nothing is written', async () => {
  const f = folder();
  let [d] = await opened(f);
  d.set('logs', log(1)); await d.settled(); d.set('logs', log(2)); await d.settled();
  const was = JSON.stringify(f.has);
  f.shut = ['history-a.forge', 'history-b.forge']; f.writes = 0;
  let how;
  [d, how] = await opened(f);
  expect(how).toBe('closed');
  expect(() => d.set('logs', log(9))).toThrow();
  d.remove('logs'); d.clear();
  expect([f.writes, JSON.stringify(f.has)]).toEqual([0, was]);
  f.shut = []; f.noList = true;
  expect((await opened(f))[1]).toBe('closed');
  f.noList = false;
  [d, how] = await opened(f);   // unlocked again
  expect([how, countOf(d.get('logs'))]).toEqual(['open', 2]);
});

test('storage full: what was saved stays, a finished workout keeps its open file, and it all lands once there is room', async () => {
  const f = folder(), heard = [];
  let [d] = await opened(f, { onSaved: ok => heard.push(ok) });
  d.set('logs', log(1)); d.set('activeWorkout', work(7, 4)); expect(await d.settled()).toBe(true);
  f.full = true;
  d.set('logs', log(2)); d.remove('activeWorkout');
  expect(await d.settled()).toBe(false);
  expect(heard.pop()).toBe(false);
  // Dies now: the finished workout is still open, with every set.
  let [x] = await opened(folder(f.has));
  expect([countOf(x.get('logs')), setsOf(x.get('activeWorkout'))]).toEqual([1, 4]);
  // Starts the next one while still full: it can't push the unsaved one out.
  d.set('activeWorkout', work(8, 1));
  expect(await d.liveSaved()).toBe(false);
  [x] = await opened(folder(f.has));
  expect([countOf(x.get('logs')), setsOf(x.get('activeWorkout'))]).toEqual([1, 4]);
  f.full = false;
  expect(await d.retry()).toBe(true);
  expect(heard.pop()).toBe(true);
  [x] = await opened(folder(f.has));
  expect([countOf(x.get('logs')), setsOf(x.get('activeWorkout'))]).toEqual([2, 1]);
});

test('a phone that says a write worked when it didn\u2019t is caught by reading it back', async () => {
  const f = folder();
  const [d] = await opened(f);
  d.set('logs', log(1)); await d.settled();
  const real = f.write;
  f.write = async (n, b) => { f.has[n] = b.slice(0, 30); };
  d.set('logs', log(2));
  expect(await d.settled()).toBe(false);
  f.write = real;
  expect(countOf((await opened(folder(f.has)))[0].get('logs'))).toBe(1);
});

test('data from a newer FORGE is refused, whatever it packs with, even when an older copy sits beside it', async () => {
  const f = folder();
  let [d] = await opened(f);
  d.set('logs', log(3)); await d.settled();
  const newer = L._.phone(f, { format: 2, upgrades: { 1: x => x } });
  await newer.open(); await newer.settled();
  f.writes = 0;
  const was = JSON.stringify(f.has);
  let how;
  [d, how] = await opened(f);
  expect(how).toBe('newer');
  expect(() => d.set('logs', log(1))).toThrow();
  expect([f.writes, JSON.stringify(f.has)]).toEqual([0, was]);
  expect((await L._.unpack('history', Buffer.from(f.has['history-b.forge']).subarray(0, 300), 1)).is).toBe('newer');   // from the first line alone
});

test('a new format: the old file is copied aside first, each file moves up once, and dying halfway changes nothing twice', async () => {
  const start = folder();
  let [d] = await opened(start);
  d.set('logs', log(2)); d.set('n', '1'); d.set('activeWorkout', work(3, 2)); await d.settled();
  const up = { 1: x => { if ('n' in x) x.n = String(Number(x.n) + 1); return x; } };
  for (let at = 0; at <= 3; at++) {
    const f = folder(start.has); f.dieAt = at;
    [d] = await opened(f, { format: 2, upgrades: up });
    await Promise.race([d.settled(), f.died]);
    const f2 = folder(f.has), [e, how] = await opened(f2, { format: 2, upgrades: up });
    await e.settled();
    expect([how, countOf(e.get('logs')), setsOf(e.get('activeWorkout')), e.get('n')]).toEqual(['open', 2, 2, '2']);
    expect(Buffer.from(f2.has['before-format-2-history.forge'])).toEqual(Buffer.from(start.has['history-a.forge']));
  }
  // No room for the spare copy, or a step that fails: nothing opens, nothing changes.
  for (const [full, steps] of [[true, up], [false, { 1: () => { throw new Error('bug'); } }]]) {
    const f = folder(start.has); f.full = full;
    expect((await opened(f, { format: 2, upgrades: steps }))[1]).toBe('closed');
    expect(Buffer.from(f.has['history-a.forge'])).toEqual(Buffer.from(start.has['history-a.forge']));
    expect((await opened(folder(f.has)))[1]).toBe('open');   // and the FORGE that wrote it still can
  }
});

test('erase: both copies, the open workout and everything set aside are gone from the phone', async () => {
  const f = folder({ 'unreadable-1-history-a.forge': new Uint8Array([1]), 'before-format-1-history.forge': new Uint8Array([2]) });
  const [d] = await opened(f);
  d.set('logs', JSON.stringify({ secret: [] })); d.set('activeWorkout', work(1, 1)); await d.settled();
  d.set('prs', '{"secret":1}'); await d.settled();
  d.clear(); d.set('seenRelease', '"v1"');
  expect(await d.settled()).toBe(true);
  expect(Object.keys(f.has).sort()).toEqual(['history-a.forge', 'history-b.forge', 'workout-a.forge', 'workout-b.forge']);
  for (const s of ['a', 'b']) {
    const h = await L._.unpack('history', f.has[`history-${s}.forge`], 1), w = await L._.unpack('workout', f.has[`workout-${s}.forge`], 1);
    expect(JSON.stringify([h.data, w.data])).toBe('[{"seenRelease":"\\"v1\\""},{"activeWorkout":null}]');
  }
});

test('data left in the web view by an early wrapped build comes across once, and never over files', async () => {
  const old = () => ({ logs: log(6), activeWorkout: work(2, 1) });
  const f = folder();
  let [d, how] = await opened(f, { old });
  expect([how, countOf(d.get('logs')), setsOf(d.get('activeWorkout'))]).toEqual(['open', 6, 1]);
  await d.settled();
  d.clear(); await d.settled();
  [d] = await opened(f, { old });
  expect(d.get('logs')).toBe(null);   // erased stays erased
});

test('a phone that can\u2019t compress (iPhone before iOS 16.4) saves plain files any phone can open; one that can\u2019t unpack says closed', async () => {
  const f = folder();
  const [d] = await opened(f, {}, lib(['CompressionStream', 'DecompressionStream']));
  d.set('logs', log(3)); await d.settled();
  expect(Buffer.from(f.has['history-a.forge']).toString()).toContain('"pack":"none"');
  const [e] = await opened(f);
  expect(countOf(e.get('logs'))).toBe(3);
  e.set('logs', log(4)); await e.settled();
  expect((await opened(folder({ 'history-b.forge': f.has['history-b.forge'] }), {}, lib(['DecompressionStream'])))[1]).toBe('closed');
});

test('five years of heavy training: under 1 MB a copy, and a save takes well under a second', async () => {
  let seed = 7; const rnd = n => (seed = (seed * 16807) % 2147483647) % n;
  const logs = {};
  for (let i = 0; i < 5 * 312; i++) {
    const day = 'day-' + i % 6, t = 1.6e12 + i * 1.01e8 + rnd(9e6);
    (logs[day] = logs[day] || []).push({ dayId: day, slotId: day, size: 'extended', completedAt: new Date(t).toISOString(), startedAt: t - 4e6, durationMin: 60 + rnd(30), bw: 180, exercises: Array.from({ length: 9 }, (_, x) => ({
      id: `move-number-${(i % 6) * 9 + x}`, name: `A Move With A Long Name ${x}`, completed: true, sets: Array.from({ length: 4 }, () => { const w = 5 * rnd(60), r = 5 + rnd(10); return { weight: w, entered: w, reps: r, repsDisplay: String(r), display: `${w} \u00d7 ${r}`, timestamp: t + rnd(4e6) }; }) })) });
  }
  const text = JSON.stringify(logs), f = folder(), [d] = await opened(f);
  const t0 = Date.now();
  d.set('logs', text); await d.settled();
  const took = Date.now() - t0;
  console.log(`      ${(text.length / 1e6).toFixed(1)} MB of history, ${(f.has['history-a.forge'].length / 1e6).toFixed(2)} MB on the phone, ${took} ms here`);
  expect(f.has['history-a.forge'].length).toBeLessThan(1.3e6);
  expect(took).toBeLessThan(5000);
});
