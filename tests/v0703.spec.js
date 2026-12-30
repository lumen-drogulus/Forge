// v0.70.3: FORGE keeps every answer to a coaching pop-up and the day a plan
// changed, for a coach that learns later on (backlog 157). Nothing on screen
// uses them yet, so these tests read what is saved.
const { test, expect } = require('./no-splash');
const { sayYes } = require('./ask');
const { folder } = require('./folder');

const DAY = 86400000;
const ago = n => new Date(Date.now() - n * DAY).toISOString();
const PPL = { bodyWeight: 190, bwSet: true, workoutSize: 'extended', weightUnit: 'lbs', sizeShift: 33, restPreset: 'recommended', program: { id: 'ph-ppl' } };
const set = (w, r) => ({ weight: w, entered: w, reps: r, repsDisplay: String(r), display: `${w} × ${r}`, timestamp: 1 });
const history = (dayId, [id, name, target], list) => ({ [dayId]: list.map(([n, w, reps]) => ({
  dayId, slotId: dayId, size: 'normal', date: ago(n), completedAt: ago(n), durationMin: 60, rest: 'recommended',
  exercises: [{ id, name, completed: true, target, sets: reps.map(r => set(w, r)) }] })) });
const BENCH = ['bb-flat-bench', 'Barbell Flat Bench Press', '5'];
const READY = history('push-a', BENCH, [[14, 180, [5, 5, 5, 5]], [7, 185, [5, 5, 5, 5]], [3, 185, [5, 5, 5, 5]]]);
const ONE = history('push-a', BENCH, [[3, 185, [5, 5, 5, 5]]]);

async function seeded(page, logs, settings, keys) {
  await page.goto('/seed.html');
  await page.evaluate(([l, s, k]) => {
    localStorage.clear();
    const put = (n, v) => localStorage.setItem('forge_' + n, JSON.stringify(v));
    put('logs', l); put('settings', s); put('seenRelease', 'v9.99'); put('lastBackup', new Date().toISOString());
    Object.keys(k).forEach(n => put(n, k[n]));
  }, [logs || {}, Object.assign({}, PPL, settings), keys || {}]);
  await page.goto('/index.html');
  await expect(page.locator('#splash')).toHaveCount(0, { timeout: 10000 });
}
async function open(page, dayId, id) {
  await page.evaluate(d => { FORGE.pickDay(d); FORGE.startWorkout(); }, dayId);
  await page.locator(`.wo-item[data-key="${id}"]`).click();
  await expect(page.locator('.exercise-name')).toBeVisible();
}
async function saveSet(page, reps, weight) {
  await page.locator('#weight-input').fill(String(weight));
  await page.locator('#reps-input').fill(String(reps));
  const done = await page.locator('.set-indicator.done').count();
  await page.locator('button.save-set-btn', { hasText: 'Save set' }).click();
  await expect(page.locator('.set-indicator.done')).toHaveCount(done + 1);
}
const saved = (page, key = 'answers') => page.evaluate(k => JSON.parse(localStorage.getItem('forge_' + k)), key);
const offer = (n, x) => Object.assign({ at: Date.now() - n * DAY, ex: 'bb-row', why: 'up', from: 100, to: 105, reps: 5, took: 'yes' }, x);
const plan = (n, x) => Object.assign({ at: Date.now() - n * DAY, id: 'fb3', goal: 'general', days: 3, was: 'ph-ppl' }, x);
const isNow = at => Math.abs(at - Date.now()) < 60000;
const bare = ({ at, ...rest }) => rest;
const full = (page, from) => page.evaluate(n => {
  const put = Storage.prototype.setItem;
  window.__tries = 0;
  Storage.prototype.setItem = function (k, v) {
    if (k === 'forge_answers') { window.__tries++; if (v.length > n) throw new DOMException('full', 'QuotaExceededError'); }
    return put.call(this, k, v);
  };
}, from);

// ---- The offers before set 1 ----

test('a yes and a no to more weight are both kept, with the weights and the time', async ({ page }) => {
  await seeded(page, READY);
  await open(page, 'push-a', BENCH[0]);
  expect(await saved(page)).toBeNull();   // asking alone keeps nothing
  await page.locator('#coach-no').click();
  let a = await saved(page);
  expect(a.offers.map(bare)).toEqual([{ ex: 'bb-flat-bench', why: 'up', from: 185, to: 195, reps: 5, took: 'no' }]);
  expect(isNow(a.offers[0].at)).toBe(true);
  expect(a.plans).toEqual([]);

  await page.goto('/seed.html');
  await page.evaluate(() => { localStorage.removeItem('forge_activeWorkout'); localStorage.removeItem('forge_coachNo'); });
  await page.goto('/index.html');
  await open(page, 'push-a', BENCH[0]);
  await page.locator('#coach-yes').click();
  a = await saved(page);
  expect(a.offers.map(x => x.took)).toEqual(['no', 'yes']);   // the earlier no is still there
});

// ---- After set 2 ----

for (const [took, id] of [['lighter', 'lighter'], ['sets', 'sets'], ['keep', 'keep']]) {
  test(`easing in after set 2: ${took} is kept with what else was on the card`, async ({ page }) => {
    await seeded(page, ONE);
    await open(page, 'push-a', BENCH[0]);
    await saveSet(page, 3, 185);
    await saveSet(page, 3, 185);
    await page.locator('#coach-down-' + id).click();
    const a = await saved(page);
    expect(a.offers.map(bare)).toEqual([{ ex: 'bb-flat-bench', why: 'short', from: 185, to: 175, reps: 5, could: ['lighter', 'sets'], took }]);
    expect(isNow(a.offers[0].at)).toBe(true);
  });
}

// ---- Plans ----

test('a change of plan or goal is dated; picking the same one again is not a change', async ({ page }) => {
  await seeded(page, ONE, { program: { id: 'fb3', goal: 'general', days: 3, experience: 'some', startedAt: ago(30) } });
  const pick = async (id, goal) => {
    await page.evaluate(([id, goal]) => { FORGE.openProgramSheet(); FORGE.pickProgramGoal(goal); FORGE.pickProgram(id); }, [id, goal]);
    if (await page.locator('#ask-yes').count()) await sayYes(page);
  };
  await pick('fb3', 'general');
  expect(await saved(page)).toBeNull();
  await pick('fb3', 'strength');
  let a = await saved(page);
  expect(a.plans.map(bare)).toEqual([{ id: 'fb3', goal: 'strength', days: 3, experience: 'some', was: 'fb3' }]);
  expect(isNow(a.plans[0].at)).toBe(true);
  await pick('ph-ppl', 'strength');
  a = await saved(page);
  expect(a.plans.map(x => [x.was, x.id])).toEqual([['fb3', 'fb3'], ['fb3', 'ph-ppl']]);
  expect(a.offers).toEqual([]);
});

test('saving a split again with the same days adds nothing, new days do', async ({ page }) => {
  await seeded(page, ONE, { program: { id: 'bro', goal: 'general', days: 5, experience: 'some', startedAt: ago(30) } });
  const save = n => page.evaluate(n => { FORGE.openProgramSheet(); FORGE.pickProgram('bro'); FORGE.pickProgramDays(n); FORGE.startProgramDays(); }, n);
  await save(5);
  expect(await saved(page)).toBeNull();
  await save(4);
  expect((await saved(page)).plans.map(x => [x.id, x.days, x.was])).toEqual([['bro', 4, 'bro']]);
});

// ---- Backups ----

const pickFile = (page, data) => page.setInputFiles('#import-file', { name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(data)) });
async function restore(page, data) {
  await page.click('.nav-item[data-tab="settings"]');
  await pickFile(page, data);
  return sayYes(page);
}

test('they go in the backup and come back, and Undo last restore puts the phone\u2019s own back', async ({ page }, info) => {
  const mine = { offers: [offer(9), offer(2, { took: 'no' })], plans: [plan(20)] };
  await seeded(page, ONE, {}, { answers: mine });
  await page.click('.nav-item[data-tab="settings"]');
  const dl = page.waitForEvent('download');
  await page.locator('#backup-btn').click();
  const file = info.outputPath('b.json');
  await (await dl).saveAs(file);
  const data = JSON.parse(require('fs').readFileSync(file, 'utf8'));
  expect(data.answers).toEqual(mine);

  const other = { offers: [offer(1, { ex: 'bb-back-squat' })], plans: [] };
  await seeded(page, ONE, {}, { answers: other });
  expect(await restore(page, data)).toContain('answers to FORGE\u2019s suggestions');
  await page.locator('#ask-yes').click();
  expect(await saved(page)).toEqual(mine);
  await page.click('.nav-item[data-tab="settings"]');
  await page.locator('#undo-restore').click();
  await sayYes(page);
  await page.locator('#ask-yes').click();
  expect(await saved(page)).toEqual(other);
});

test('an older backup has none: this phone keeps its own, and the question doesn\u2019t name them', async ({ page }) => {
  const mine = { offers: [offer(9)], plans: [plan(20)] };
  await seeded(page, ONE, {}, { answers: mine });
  expect(await restore(page, { logs: ONE, settings: PPL })).not.toContain('answers');
  expect(await saved(page)).toEqual(mine);
});

test('damaged lines are left out, and never stop a restore', async ({ page }) => {
  await seeded(page, {}, {}, { answers: { offers: [offer(9)], plans: [] } });
  await restore(page, { logs: ONE, answers: { offers: [null, 7, { ex: 'x' }, { at: 'soon', ex: 'x' }, offer(4)], plans: 'none' } });
  const a = await saved(page);
  expect(a.offers).toHaveLength(1);
  expect(a.plans).toEqual([]);
  expect(Object.keys(await saved(page, 'logs'))).toEqual(['push-a']);
});

test('answers that make no sense at all in a file leave the phone\u2019s own alone', async ({ page }) => {
  const mine = { offers: [offer(9)], plans: [] };
  await seeded(page, {}, {}, { answers: mine });
  await restore(page, { logs: ONE, answers: 'nothing' });
  expect(await saved(page)).toEqual(mine);
});

// ---- Room, two open copies, a damaged key ----

test('the list has an end: the oldest answer goes, plan changes stay', async ({ page }) => {
  const many = Array.from({ length: 600 }, (_, i) => offer(700 - i, { reps: i }));
  await seeded(page, READY, {}, { answers: { offers: many, plans: [plan(900)] } });
  await open(page, 'push-a', BENCH[0]);
  await page.locator('#coach-yes').click();
  const a = await saved(page);
  expect(a.offers).toHaveLength(600);
  expect(a.offers[0].reps).toBe(1);
  expect(a.offers[599].ex).toBe('bb-flat-bench');
  expect(a.plans).toHaveLength(1);
});

test('a full phone keeps the newer half, says nothing, and the workout goes on', async ({ page }) => {
  const many = Array.from({ length: 100 }, (_, i) => offer(200 - i, { reps: i }));
  await seeded(page, READY, {}, { answers: { offers: many, plans: [] } });
  await open(page, 'push-a', BENCH[0]);
  await full(page, JSON.stringify({ offers: many, plans: [] }).length);
  await page.locator('#coach-yes').click();
  const a = await saved(page);
  expect(a.offers).toHaveLength(51);
  expect(a.offers[50].took).toBe('yes');
  await expect(page.locator('#full-warning')).toHaveCount(0);
  expect((await saved(page, 'activeWorkout')).activeWorkoutLog.exercises.find(e => e.id === 'bb-flat-bench').coach.w).toBe(195);
});

test('no room at all: the old list stays whole and the answer still counts today', async ({ page }) => {
  const mine = { offers: [offer(5)], plans: [] };
  await seeded(page, READY, {}, { answers: mine });
  await open(page, 'push-a', BENCH[0]);
  await full(page, 0);
  await page.locator('#coach-yes').click();
  expect(await saved(page)).toEqual(mine);
  expect(await page.evaluate(() => window.__tries)).toBe(2);
  await expect(page.locator('#full-warning')).toHaveCount(0);
  await expect(page.locator('#weight-input')).toHaveValue('195');
});

test('two copies open: an answer in one doesn\u2019t erase one from the other', async ({ page }) => {
  await seeded(page, READY);
  await open(page, 'push-a', BENCH[0]);
  await page.evaluate(x => localStorage.setItem('forge_answers', JSON.stringify({ offers: [x], plans: [] })), offer(0));   // the other copy, just now
  await page.locator('#coach-no').click();
  expect((await saved(page)).offers.map(x => x.ex)).toEqual(['bb-row', 'bb-flat-bench']);
});

test('text that can\u2019t be read is set aside, never written over', async ({ page }) => {
  await seeded(page, READY);
  await page.evaluate(() => localStorage.setItem('forge_answers', '{"offers":[{'));
  await open(page, 'push-a', BENCH[0]);
  await page.locator('#coach-yes').click();
  expect((await saved(page)).offers).toHaveLength(1);
  expect(await page.evaluate(() => Object.keys(localStorage).filter(k => /^forge_answers_unreadable_\d+$/.test(k)).map(k => localStorage.getItem(k)))).toEqual(['{"offers":[{']);
});

test('Erase everything takes them too', async ({ page }) => {
  await seeded(page, ONE, {}, { answers: { offers: [offer(5)], plans: [] } });
  await page.evaluate(() => FORGE.clearData());
  await sayYes(page);
  await sayYes(page);
  expect(await saved(page)).toBeNull();
});
