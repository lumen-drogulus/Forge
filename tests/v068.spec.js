// v0.68: tips in numbered steps for every move, the How to breathe page, lb and
// kg wide enough in the quiz, and Load moved saying when it assumed a body weight.
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { test, expect } = require('./no-splash');
const folder = require('./folder.js');

const ROOT = path.join(__dirname, '..');
const at = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
function load() {
  const ctx = { window: {} };
  vm.createContext(ctx);
  vm.runInContext(['js/config.js', 'js/data.js', 'js/tips.js', 'js/programs.js'].map(at).join('\n;\n') + '\n;this.out = { FORGE_DATA, MOVES, MOVE_TIPS, BREATHING, PROGRAMS, WARMUPS };', ctx);
  return ctx.out;
}
// Every string in the tips and on the breathing page.
const words = v => typeof v === 'string' ? [v] : v && typeof v === 'object' ? [].concat(...Object.values(v).map(words)) : [];

const PPL = { bodyWeight: 190, bwSet: true, age: 45, workoutSize: 'extended', weightUnit: 'lbs', sizeShift: 33, restPreset: 'short', program: { id: 'ph-ppl' } };
const FB3 = Object.assign({}, PPL, { program: { id: 'fb3', goal: 'general', days: 3, experience: 'new' } });
async function open(page, { settings = {}, logs = {} } = {}) {
  await page.goto('/seed.html');
  await page.evaluate(([s, l]) => {
    localStorage.clear(); sessionStorage.clear();
    localStorage.setItem('forge_settings', JSON.stringify(s));
    localStorage.setItem('forge_logs', JSON.stringify(l));
    localStorage.setItem('forge_seenRelease', JSON.stringify('v9.99'));
  }, [Object.assign({}, PPL, settings), logs]);
  await page.goto('/index.html');
  await expect(page.locator('#splash')).toHaveCount(0, { timeout: 10000 });
}
const sheet = page => page.locator('#info-panel-content');
const addTips = async (page, id) => {   // any move, on any program: added to the workout, then its Tips
  await page.evaluate(id => {
    FORGE.pickDay(FORGE_DATA.cycleDays[0].id); FORGE.startWorkout(); FORGE.addExercise(id);
    FORGE.goToExercise(JSON.parse(localStorage.getItem('forge_activeWorkout')).activeWorkoutLog.exercises.findIndex(e => e.id === id));
    FORGE.showInfo();
  }, id);
  await expect(page.locator('#info-panel')).toHaveClass(/open/);
};

// ---- Tips: the words ----
test('every move has a tip: setup, the move, and mistakes with a fix', () => {
  const { MOVES, MOVE_TIPS } = load();
  expect(Object.keys(MOVE_TIPS).sort()).toEqual(Object.keys(MOVES).sort());
  expect(Object.keys(MOVES).length).toBe(107);
  for (const [id, t] of Object.entries(MOVE_TIPS)) {
    expect(Object.keys(t).sort(), id).toEqual(['mistakes', 'move', 'notes', 'setup']);
    for (const k of ['setup', 'move', 'mistakes']) expect(t[k].length, `${id} ${k}`).toBeGreaterThan(1);   // a few moves need no note
    for (const m of t.mistakes) expect(Object.keys(m), id).toEqual(['name', 'fix']);
    for (const n of t.notes) expect(Object.keys(n), id).toEqual(['label', 'text']);
  }
});

test('the new words are plain: no em dashes, no markup, no breathing cues in a tip, nothing empty', () => {
  const { MOVE_TIPS, BREATHING } = load();
  for (const w of words([MOVE_TIPS, BREATHING])) {
    expect(w.trim(), w).toBe(w);
    expect(w).toMatch(/\S/);
    expect(w).not.toMatch(/[\u2014\u2013<>&]/);
  }
  for (const w of words(MOVE_TIPS)) expect(w).not.toMatch(/breath|inhale|exhale/i);
});

test('the old one-paragraph tips are gone: from the moves, from every plan, from the figures', () => {
  const { FORGE_DATA, MOVES, PROGRAMS } = load();
  for (const [id, m] of Object.entries(MOVES)) expect(m.tip, id).toBeUndefined();
  for (const p of Object.values(PROGRAMS)) for (const [d, day] of Object.entries(p.days)) for (const s of day.exercises) expect(s.tip, `${p.id} ${d} ${s.move}`).toBeUndefined();
  for (const e of [].concat(...Object.values(FORGE_DATA.workouts).map(w => w.exercises), FORGE_DATA.library)) expect(e.tip, e.id).toBeUndefined();
  const code = ['js/data.js', 'js/programs.js', 'js/moves.js', 'js/figures.js', 'js/tips.js'].map(at).join('\n');
  // the first words of the tip each of these had, the four plan tips included
  for (const old of ['Standard push-ups with maximum speed', 'primary strength marker for pressing', 'Bench at 30 degrees, not 45', 'Primary lower body strength marker', 'Bar at hip height, body straight', 'Hold a post or doorframe', 'One kettlebell, one side', 'Forearms down, elbows under the shoulders', 'Too hard? Hands up on a bench']) expect(code, old).not.toContain(old);
  for (const c of FORGE_DATA.cardio) expect(c.tip, c.id).toBeTruthy();   // cardio keeps its line
});

// ---- Tips: the sheet ----
test('Tips shows the three numbered lists, then the notes, then the video, word for word', async ({ page }) => {
  await open(page);
  const { MOVE_TIPS } = load();
  const t = MOVE_TIPS['bb-flat-bench'];
  await addTips(page, 'bb-flat-bench');
  await expect(sheet(page).locator('.tip-head')).toHaveText(['Setup', 'The move', 'Common mistakes']);
  const lists = sheet(page).locator('.tip-steps');
  await expect(lists).toHaveCount(3);
  await expect(lists.nth(0).locator('li')).toHaveText(t.setup);
  await expect(lists.nth(1).locator('li')).toHaveText(t.move);
  await expect(lists.nth(2).locator('li')).toHaveText(t.mistakes.map(m => `${m.name}: ${m.fix}`));
  await expect(lists.nth(2).locator('b')).toHaveText(t.mistakes.map(m => m.name + ':'));
  await expect(sheet(page).locator('.tip-note')).toHaveText(t.notes.map(n => `${n.label} ${n.text}`));
  await expect(sheet(page).locator('.tip-note b')).toHaveText(['If you get stuck:', 'No safety bars?']);
  expect(await sheet(page).evaluate(e => [...e.children].map(c => c.className || c.id).slice(-2))).toEqual(['tip-note', 'info-panel-video-btn']);
});

test('the four plan days that had a tip of their own show the move\u2019s tip now', async ({ page }) => {
  const { MOVE_TIPS } = load();
  for (const [day, id] of [['cal-pull', 'inverted-row'], ['cal-full', 'inverted-row'], ['cal-legs', 'assisted-pistol-squat'], ['kb-full', 'suitcase-carry']]) {
    await open(page);
    await page.evaluate(([day, id]) => {
      FORGE.pickDay(day); FORGE.startWorkout();
      FORGE.goToExercise(JSON.parse(localStorage.getItem('forge_activeWorkout')).activeWorkoutLog.exercises.findIndex(e => e.id === id));
      FORGE.showInfo();
    }, [day, id]);
    await expect(sheet(page).locator('.tip-steps').first().locator('li')).toHaveText(MOVE_TIPS[id].setup);
  }
});

test('a move FORGE has no tip for opens its sheet cleanly', async ({ page }) => {
  await open(page);
  await page.evaluate(() => { FORGE.pickDay('push-a'); FORGE.startWorkout(); });
  await page.goto('/seed.html');   // the app saves its own copy on the way out, so the edit is made from outside it
  await page.evaluate(() => {
    const a = JSON.parse(localStorage.getItem('forge_activeWorkout'));
    a.activeWorkoutLog.exercises.push({ id: 'my-own-move', name: 'My Own Move', key: 'my-own-move', added: true, target: '10', sets: [], completed: false });
    localStorage.setItem('forge_activeWorkout', JSON.stringify(a));
  });
  await page.goto('/index.html');
  await expect(page.locator('#splash')).toHaveCount(0, { timeout: 10000 });
  await page.evaluate(() => {
    FORGE.goToExercise(JSON.parse(localStorage.getItem('forge_activeWorkout')).activeWorkoutLog.exercises.findIndex(e => e.id === 'my-own-move'));
    FORGE.showInfo();
  });
  await expect(sheet(page).locator('.info-panel-title')).toHaveText('My Own Move');
  await expect(sheet(page).locator('#tip-none')).toHaveText('No tips for this move yet.');
  await expect(sheet(page)).not.toContainText('undefined');
  await expect(sheet(page).locator('.info-panel-video-btn')).toHaveCount(0);   // no video either
});

// ---- How to breathe ----
for (const [name, settings] of [['PH-PPL', PPL], ['a preset', FB3]]) {
  test(`every warm-up opens with the breathing line, and it opens the page: ${name}`, async ({ page }) => {
    await open(page, { settings });
    const { BREATHING } = load();
    await page.evaluate(() => { FORGE.pickDay(FORGE_DATA.cycleDays[0].id); FORGE.startWorkout(); FORGE.goToWarmup(); });
    const line = page.locator('.warmup-card .warmup-movement').first();
    await expect(line).toHaveText('Breathe out on the hard part. How to breathe');
    await expect(line.locator('u')).toHaveText('How to breathe');
    await line.click();
    await expect(page.locator('#info-panel')).toHaveClass(/open/);
    await expect(sheet(page).locator('.info-panel-title')).toHaveText('How to breathe');
    const said = (await sheet(page).textContent()).replace(/\s+/g, ' ');
    for (const w of words(BREATHING).filter(w => w !== BREATHING.line)) expect(said).toContain(w);
    await expect(sheet(page)).not.toContainText('undefined');
    await page.evaluate(() => FORGE.dismissPanel());
    await page.locator('.warmup-card .warmup-movement').nth(1).click();   // the moves under it still open their own
    await expect(sheet(page).locator('.info-panel-title')).not.toHaveText('How to breathe');
  });
}

test('Settings, Help and privacy opens the same page', async ({ page }) => {
  await open(page);
  await page.locator('.nav-item[data-tab="settings"]').click();
  await folder(page, 'about');
  await expect(page.locator('#set-about .action-btn')).toHaveText([/Show me around/, /How to breathe/, /Disclaimer and privacy/]);
  await page.locator('#breathe-open').click();
  await expect(page.locator('#info-panel')).toHaveClass(/open/);
  await expect(page.locator('#breathe-sheet .tip-note').last()).toContainText('Stop if you feel dizzy or light-headed.');
});

// ---- Long tips on small phones ----
// big: every text size 1.3 times as large, as a phone set to large text shows it.
const bigger = page => page.evaluate(() => {
  const r = document.documentElement, s = getComputedStyle(r);
  const names = new Set([...document.styleSheets].flatMap(x => [...x.cssRules]).flatMap(x => [...(x.style || [])]).filter(n => /^--[tdni]\d+(_5)?$/.test(n)));
  [...names].map(n => [n, parseFloat(s.getPropertyValue(n)) * 1.3]).forEach(([n, v]) => r.style.setProperty(n, v + 'px'));
  return names.size;
});
for (const [w, h] of [[320, 568], [360, 740]]) for (const view of ['classic', 'ez']) for (const big of [false, true]) {
  test(`long tips and the breathing page scroll to their end, ${view} at ${w} x ${h}${big ? ', large text' : ''} (layout)`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await open(page, { settings: { view } });
    if (big) expect(await bigger(page)).toBeGreaterThan(20);
    const check = async (what, last) => {
      const panel = page.locator('#info-panel');
      expect(await panel.evaluate(e => e.scrollTop), what + ' opens at its top').toBe(0);
      const got = await panel.evaluate(e => {
        const box = e.getBoundingClientRect();
        const out = [...e.querySelectorAll('.tip-steps span, .tip-note, .tip-head, .tip-bullets li, .breathe p, .info-panel-title')].filter(x => { const g = document.createRange(); g.selectNodeContents(x); const r = g.getBoundingClientRect(); return r.right > box.right - 8 || r.left < box.left + 8; }).map(x => x.textContent.slice(0, 40));
        e.scrollTop = 1e6;
        return { out, wide: e.scrollWidth - e.clientWidth, long: e.scrollHeight > e.clientHeight };
      });
      expect(got, what).toEqual({ out: [], wide: 0, long: true });
      await expect(page.locator(last).last(), what + ': its end shows').toBeInViewport({ ratio: 0.99 });
      await page.evaluate(() => FORGE.dismissPanel());
      await expect(panel).not.toHaveClass(/open/);
    };
    await page.evaluate(() => { FORGE.pickDay('kb-full'); FORGE.startWorkout(); FORGE.addExercise('incline-bb-press'); });
    for (const id of ['kb-getup', 'incline-bb-press']) {
      await page.evaluate(id => { FORGE.goToExercise(JSON.parse(localStorage.getItem('forge_activeWorkout')).activeWorkoutLog.exercises.findIndex(e => e.id === id)); FORGE.showInfo(); }, id);
      await page.waitForTimeout(450);
      await check(id, '.info-panel-video-btn');
    }
    await page.evaluate(() => { FORGE.goToWarmup(); FORGE.openBreathing(); });
    await page.waitForTimeout(450);
    await check('How to breathe', '#breathe-sheet .tip-note p');
  });
}

// ---- The quiz's lb and kg ----
for (const view of ['classic', 'ez']) for (const width of [320, 360, 390]) {
  test(`${view} at ${width} px: lb and kg in the quiz are wide enough to hit (layout)`, async ({ page }) => {
    await page.setViewportSize({ width, height: 740 });
    await page.goto('/index.html');
    await expect(page.locator('#splash')).toHaveCount(0, { timeout: 10000 });
    if (view === 'ez') await page.locator('.view-tabs button').nth(1).click();
    await expect(page.locator('#view-go')).toContainText(view === 'ez' ? 'EZ' : 'Classic');
    await page.locator('#view-go').click();
    await page.locator('.quiz-opt').first().click();
    const w = await page.locator('#quiz-unit button').evaluateAll(b => b.map(x => x.getBoundingClientRect().width));
    expect(w.length).toBe(2);
    expect(Math.min(...w)).toBeGreaterThanOrEqual(60);
    expect(await page.locator('.quiz-card').evaluate(e => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(0);
  });
}

// ---- Load moved ----
const yesterday = new Date(Date.now() - 864e5).toISOString();
const dip = (w, add) => ({ weight: w, entered: Math.abs(add), reps: 8, repsDisplay: '8', display: `BW${add < 0 ? '-' : '+'}${Math.abs(add)} × 8`, timestamp: 1 });
const curl = { weight: 40, entered: 40, reps: 10, repsDisplay: '10', display: '40 × 10', timestamp: 1 };
const done = (exercises, more) => ({ 'push-b': [Object.assign({ dayId: 'push-b', slotId: 'push-b', size: 'light', date: yesterday, completedAt: yesterday, durationMin: 60, exercises }, more)] });
const DIPS = sets => ({ id: 'weighted-dips-a', name: 'Dips', completed: true, sets });
const CURL = { id: 'bb-curls', name: 'Barbell Curls', completed: true, sets: [curl] };
const NONE = { bodyWeight: undefined, bwSet: undefined, age: undefined };
for (const [name, settings, logs, says] of [
  ['none set, added weight', NONE, done([DIPS([dip(205, 25)])]), 'Load moved counts your body weight as 180 lb, because none is set. You can add yours in Settings, under You.'],
  ['none set, with an assist, in kg', Object.assign({ weightUnit: 'kg' }, NONE), done([DIPS([dip(140, -40)])]), 'Load moved counts your body weight as 81.6 kg, because none is set.'],
  ['none that day, set since', {}, done([DIPS([dip(205, 25)])]), 'because none was set that day.'],
  ['set that day', {}, done([DIPS([dip(215, 25)])], { bw: 190 }), null],
  ['none set, but no body weight move', NONE, done([CURL]), null]
]) {
  test('Load moved says when it assumed a body weight: ' + name, async ({ page }) => {
    await open(page, { settings, logs });
    await page.locator('.wk-day.worked').first().click();
    await sheet(page).locator('.day-stat-recap').first().click();
    await expect(sheet(page).locator('.rc-foot')).toContainText('Load moved');
    if (says) await expect(page.locator('#rc-bw-note')).toContainText(says);
    else await expect(page.locator('#rc-bw-note')).toHaveCount(0);
  });
}
