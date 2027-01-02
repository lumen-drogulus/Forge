// v0.65: EZ View. One layout in two coats of paint: the picker in setup, on the
// What's new card and in Settings, and the two views compared screen by screen.
const { test, expect } = require('./no-splash');
const folder = require('./folder.js');
const fs = require('fs');
const path = require('path');
const { sayYes } = require('./ask');

const css = f => fs.readFileSync(path.join(__dirname, '..', 'css', f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const day = n => new Date(Date.now() - n * 86400000).toISOString();
const SETTINGS = { bodyWeight: 190, bwSet: true, age: 45, workoutSize: 'normal', weightUnit: 'lbs', sizeShift: 33, restPreset: 'short', program: { id: 'ph-ppl' } };
const sets = (w, r, n) => Array.from({ length: n }, () => ({ weight: w, entered: w, reps: r, repsDisplay: String(r), display: `${w} × ${r}`, timestamp: 1 }));
const LOGS = { 'pull-a': [9, 3].map(n => ({ dayId: 'pull-a', slotId: 'pull-a', size: 'normal', date: day(n), completedAt: day(n), durationMin: 62, exercises: [
  { id: 'bb-bent-row', name: 'Barbell Bent-Over Row', completed: true, sets: sets(155, n === 9 ? 4 : 5, 4) },
  { id: 'chest-supported-row', name: 'Chest-Supported Row', completed: true, sets: sets(45, 10, 3).map(s => Object.assign(s, { perHand: true })) }
] })) };

async function seed(page, extra) {
  await page.goto('/seed.html');
  await page.evaluate(([s, l, x]) => {
    localStorage.clear();
    localStorage.setItem('forge_settings', JSON.stringify(Object.assign(s, x.settings)));
    localStorage.setItem('forge_logs', JSON.stringify(l));
    localStorage.setItem('forge_seenRelease', JSON.stringify(x.seen || 'v9.99'));
    localStorage.setItem('forge_lastBackup', JSON.stringify(new Date().toISOString()));
    if (x.notes) localStorage.setItem('forge_notes', JSON.stringify(x.notes));
  }, [SETTINGS, LOGS, extra || {}]);
  await page.goto('/index.html');
  await expect(page.locator('#splash')).toHaveCount(0, { timeout: 10000 });
}
const view = page => page.evaluate(() => document.documentElement.getAttribute('data-view'));
const saved = page => page.evaluate(() => JSON.parse(localStorage.getItem('forge_settings') || '{}').view);
const wear = (page, v) => page.evaluate(v => {
  const r = document.documentElement;
  if (v === 'ez') r.setAttribute('data-view', 'ez'); else r.removeAttribute('data-view');
  return Promise.all([...document.fonts].map(f => f.load().catch(() => 0))).then(() => new Promise(d => requestAnimationFrame(() => requestAnimationFrame(d))));
}, v);

// ---- Picking a view ----
test('setup opens with the two views, and the rest of it is in the one picked', async ({ page }) => {
  await page.goto('/index.html');
  await expect(page.locator('#quiz-title')).toHaveText('Pick your view', { timeout: 10000 });
  await expect(page.locator('#view-slider img')).toHaveCount(2);
  expect(await page.locator('#view-slider img').evaluateAll(a => Promise.all(a.map(i => i.decode().then(() => i.naturalWidth))))).toEqual([720, 720]);
  await expect(page.locator('#view-go')).toHaveText(/Use Classic View/);
  // a swipe, not only the two buttons
  await page.evaluate(() => { const s = document.getElementById('view-slider'); s.scrollLeft = s.scrollWidth; });
  await expect(page.locator('#view-go')).toHaveText(/Use EZ View/);
  await page.locator('.view-tabs button').first().click();
  await expect(page.locator('#view-go')).toHaveText(/Use Classic View/);
  await page.locator('.view-tabs button').nth(1).click();
  await expect(page.locator('#view-go')).toHaveText(/Use EZ View/);
  expect(await view(page)).toBe(null);          // looking changes nothing
  await page.locator('#view-go').click();
  await expect(page.locator('#quiz-title')).toHaveText('Who\u2019s training?');
  expect(await view(page)).toBe('ez');
  await page.locator('.quiz-back').click();     // Back shows the one picked
  await expect(page.locator('#view-go')).toHaveText(/Use EZ View/);
  await page.locator('#view-go').click();
  await page.locator('.quiz-skip').click();
  expect(await saved(page)).toBe('ez');
  // on the next open it is there before the app's own code runs
  await page.route('**/js/app.js*', r => r.abort());
  await page.reload();
  expect(await view(page)).toBe('ez');
});

test('Skip on the first screen keeps Classic View', async ({ page }) => {
  await page.goto('/index.html');
  await expect(page.locator('#view-go')).toBeVisible({ timeout: 10000 });
  await page.locator('.quiz-skip').click();
  await expect(page.locator('#quiz-overlay')).toHaveCount(0);
  expect(await view(page)).toBe(null);
  expect(await saved(page)).not.toBe('ez');
});

test('the first screen fits a short phone without scrolling', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto('/index.html');
  await expect(page.locator('#view-go')).toBeInViewport({ ratio: 1, timeout: 10000 });
});

test('a retake of the quiz starts at its own first question', async ({ page }) => {
  await seed(page, { settings: { view: 'ez' } });
  await page.evaluate(() => { document.querySelector('.nav-item[data-tab="settings"]').click(); FORGE.openProgramSheet(); FORGE.retakeQuiz(); });
  await expect(page.locator('#quiz-title')).toHaveText('Who\u2019s training?');
  await expect(page.locator('.quiz-back')).toHaveCount(0);
  expect(await view(page)).toBe('ez');
});

for (const pick of ['classic', 'ez']) {
  test(`What's new shows both views and saves ${pick}`, async ({ page }) => {
    await seed(page, { seen: 'v0.64' });
    await expect(page.locator('#release-overlay #view-slider img')).toHaveCount(2, { timeout: 10000 });
    await expect(page.locator('#release-ack')).toHaveText(/Use Classic View/);   // the one in use
    if (pick === 'ez') {
      await page.locator('.view-tabs button').nth(1).click();
      await expect(page.locator('#release-ack')).toHaveText(/Use EZ View/);
    }
    await page.locator('#release-ack').click();
    await expect(page.locator('#release-overlay')).toHaveCount(0);
    expect(await saved(page)).toBe(pick === 'ez' ? 'ez' : undefined);   // the view in use: nothing to save
    expect(await view(page)).toBe(pick === 'ez' ? 'ez' : null);
    await page.reload();                                                          // once only
    await page.waitForTimeout(2500);
    await expect(page.locator('#release-overlay')).toHaveCount(0);
  });
}

test('Settings, Look: the switch works at once, with light mode, and sticks', async ({ page }) => {
  await seed(page);
  await page.locator('.nav-item[data-tab="settings"]').click();
  const box = page.locator('.warmup-card', { has: page.locator('#theme-pick') });
  await folder(page, 'look');
  await expect(box.locator('#view-pick button')).toHaveText([/Classic View/i, /EZ View/i]);
  await box.locator('#view-pick button').nth(1).click();
  expect(await view(page)).toBe('ez');
  await expect(page.locator('#view-pick button').nth(1)).toHaveAttribute('aria-pressed', 'true');
  await page.locator('#theme-pick button').nth(1).click();
  expect(await view(page)).toBe('ez');
  await page.reload();
  expect(await view(page)).toBe('ez');
  expect(await page.evaluate(() => document.documentElement.getAttribute('data-theme'))).toBe('light');
  await page.evaluate(() => FORGE.setView('classic'));
  expect(await view(page)).toBe(null);
  expect(await saved(page)).toBe('classic');
});

test('the feedback email says which view and asks which one people like', async ({ page }) => {
  await seed(page, { settings: { view: 'ez' } });
  await page.evaluate(() => { FORGE.pickDay('pull-a'); FORGE.startWorkout(); FORGE.goToExercise(0); });
  await page.locator('.save-set-btn').click();
  await page.evaluate(() => { document.getElementById('pr-overlay').classList.remove('active'); FORGE.endWorkout(); });
  await sayYes(page);
  const mail = decodeURIComponent(await page.locator('#rc-fb-mail').getAttribute('href'));
  expect(mail).toContain('Classic View and EZ View');
  expect(mail).toMatch(/FORGE v[\d.]+, EZ View, Heavy Pull/);
});

// ---- One layout ----
// What a person sees: for every two neighbours, is the next one beside or below?
// Which parts show, and which text is cut off or outside its button.
function measure() {
  const rel = {}, cut = {}, shown = {};
  const vis = e => { const s = getComputedStyle(e); if (s.display === 'none' || s.visibility === 'hidden') return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
  const at = e => { const p = []; while (e && e !== document.body) { p.unshift(e.tagName + (e.parentElement ? [...e.parentElement.children].indexOf(e) : 0)); e = e.parentElement; } return p.join('/'); };
  for (const root of [document.getElementById('app'), ...document.querySelectorAll('.info-panel.open, .release-overlay, #tour')]) {
    for (const e of [root, ...root.querySelectorAll('*')]) {
      if (e.closest('svg, .app-bg, .scroll-cue') || !vis(e)) continue;
      const k = at(e), s = getComputedStyle(e);
      shown[k] = e.className;
      const ch = [...e.children].filter(c => vis(c) && !c.closest('.app-bg, .scroll-cue'));
      if (s.flexWrap !== 'wrap') for (let i = 1; i < ch.length; i++) {
        const a = ch[i - 1].getBoundingClientRect(), b = ch[i].getBoundingClientRect();
        rel[k + '>' + at(ch[i]).split('/').pop() + ' ' + ch[i].className] = b.left >= a.right - 3 && Math.min(a.bottom, b.bottom) > Math.max(a.top, b.top) ? 'beside' : b.top >= a.bottom - 3 ? 'below' : 'over';
      }
      if (![...e.childNodes].some(n => n.nodeType === 3 && n.data.trim())) continue;
      const t = e.textContent.trim().slice(0, 40), g = document.createRange(); g.selectNodeContents(e);
      const r = g.getBoundingClientRect(), box = e.closest('button, .wk-day, .cal-day, .set-indicator, .stat-card');
      if (s.overflowX === 'hidden' && e.scrollWidth > e.clientWidth + 1) cut[k] = t;
      if (r.right > innerWidth + 1) cut[k] = 'off the screen: ' + t;
      if (box) { const q = box.getBoundingClientRect(); if (r.right > q.right + 1 || r.left < q.left - 1 || r.bottom > q.bottom + 2) cut[k] = 'outside its box: ' + t; }
    }
  }
  return { rel, cut, shown };
}
async function same(page, name) {
  await wear(page, 'classic');
  const c = await page.evaluate(measure);
  await wear(page, 'ez');
  const e = await page.evaluate(measure);
  expect(e.shown, name + ': the same parts show').toEqual(c.shown);
  expect(e.rel, name + ': in the same places').toEqual(c.rel);
  expect(Object.entries(e.cut).filter(([k]) => !c.cut[k]).map(x => x[1]), name + ': nothing cut that Classic shows whole').toEqual([]);
}

for (const size of [{ width: 390, height: 844 }, { width: 360, height: 740 }]) {
  test(`both views have the same layout at ${size.width} x ${size.height}`, async ({ page }) => {
    test.setTimeout(120000);
    await page.setViewportSize(size);
    await seed(page);
    const close = async () => { await page.evaluate(() => FORGE.dismissPanel()); await page.waitForTimeout(400); };
    await same(page, 'Home');
    await page.evaluate(() => FORGE.openPickerSheet()); await page.waitForTimeout(400); await same(page, 'Change workout'); await close();
    await page.evaluate(() => FORGE.openOrderSheet()); await page.waitForTimeout(400); await same(page, 'Change order');
    await page.locator('.wo-grip').nth(1).click(); await same(page, 'Change order, Up and Down'); await close();
    for (const t of ['tracker', 'prs', 'settings']) { await page.locator(`.nav-item[data-tab="${t}"]`).click(); await same(page, t); }
    for (const f of ['you', 'units', 'plan', 'look', 'rest', 'about', 'over']) { await folder(page, f); await same(page, 'Settings, ' + f); }
    await page.evaluate(() => FORGE.openProgramSheet()); await page.waitForTimeout(400); await same(page, 'Change program'); await close();
    await page.locator('.nav-item[data-tab="home"]').click();
    await page.evaluate(() => { FORGE.pickDay('pull-a'); FORGE.startWorkout(); });
    await same(page, 'Workout list');
    await page.locator('#order-start').click(); await same(page, 'Workout list, Change order');
    await page.locator('.order-list[data-where="live"] .wo-grip').nth(1).click(); await same(page, 'Workout list, Up and Down');
    await page.locator('.wo-nudge[data-dir="1"]').click(); await same(page, 'Workout list, what moved and Undo');
    await page.evaluate(() => FORGE.goToWarmup()); await same(page, 'Warm-up');
    const n = await page.evaluate(() => JSON.parse(localStorage.getItem('forge_activeWorkout')).activeWorkoutLog.exercises.length);
    for (let i = 0; i < n; i++) { await page.evaluate(i => FORGE.goToExercise(i), i); await same(page, 'move ' + (i + 1)); }
    await page.evaluate(() => { FORGE.goToExercise(0); FORGE.openPlateCalc(); }); await page.waitForTimeout(400); await same(page, 'Plates');
    await page.evaluate(() => FORGE.closePlateCalc()); await page.waitForTimeout(400);
    for (const [name, open] of [['Tips', 'showInfo'], ['Add exercise', 'openAddSheet']]) { await page.evaluate(f => FORGE[f](), open); await page.waitForTimeout(400); await same(page, name); await close(); }
    await page.evaluate(() => { FORGE.goToWarmup(); FORGE.openBreathing(); }); await page.waitForTimeout(400); await same(page, 'How to breathe'); await close();
  });
}

// v0.73: the question, the strip at every stop, the last card, and the sample's own lines.
test.describe('the tour', () => {
test.use({ tourAsks: true });
for (const size of [{ width: 390, height: 844 }, { width: 360, height: 740 }, { width: 320, height: 568 }]) {
  test(`both views have the same tour at ${size.width} x ${size.height}`, async ({ page }) => {
    test.setTimeout(240000);
    await page.setViewportSize(size);
    await seed(page);
    await page.goto('/index.html?try');
    await expect(page.locator('#offer-overlay')).toBeVisible();
    await same(page, 'the question');
    await page.locator('#offer-yes').click();
    await expect(page.locator('#tour')).toBeVisible({ timeout: 10000 });
    for (let i = 1; i < 30 && !(await page.locator('#turn-overlay').count()); i++) {
      // From the top: where a stop scrolls to depends on how tall the view is, and Save set is pinned over what it meets there.
      await page.waitForTimeout(1300); await page.evaluate(() => { document.getElementById('main-content').scrollTop = 0; });
      await same(page, 'tour, step ' + i); await page.locator('#tour-next').click();
    }
    await expect(page.locator('#turn-overlay')).toBeVisible();
    await same(page, 'Your turn');
    await page.locator('#turn-stay').click();
    for (const t of ['home', 'tracker', 'prs', 'settings']) { await page.locator(`.nav-item[data-tab="${t}"]`).click(); await same(page, 'sample, ' + t); }
  });
}
});

test('ez.css only paints: nothing moved, reordered or hidden', async () => {
  const ez = css('ez.css');
  expect(ez).not.toMatch(/(^|[;{\s])(order|position|float|flex-direction|grid-template-(areas|columns|rows)|visibility)\s*:/);
  expect(ez.match(/[^{}]*\{[^{}]*display:\s*none[^{}]*\}/g)).toEqual([expect.stringContaining('.app-bg i')]);   // the triangles
});

test('every text size comes from the size list, in both views', async () => {
  const s = css('styles.css');
  const names = new Set([...s.matchAll(/var\(--([tdni]\d+(?:_5)?)\)/g)].map(m => m[1]));
  const list = t => new Set([...t.matchAll(/--([tdni]\d+(?:_5)?):/g)].map(m => m[1]));
  expect([...names].filter(n => !list(s).has(n))).toEqual([]);
  expect([...names].filter(n => !list(css('ez.css')).has(n))).toEqual([]);
  // the logo, the opening and the PR celebration keep sizes of their own
  const bare = [...s.matchAll(/([^{}]*)\{[^{}]*font-size:\s*[\d.]+px/g)].map(m => m[1].trim()).filter(x => !/splash|pr-(title|lift|num|delta|cont)|header-brand/.test(x));
  expect(bare).toEqual([]);
});

// ---- Backgrounds ----
test('EZ View: a workout glows from the top edge, Home at the sides, other screens in gray', async ({ page }) => {
  await seed(page, { settings: { view: 'ez' } });
  const bg = () => page.evaluate(() => { const e = document.getElementById('app-bg'), s = getComputedStyle(e); return { look: e.dataset.look, img: s.backgroundImage, g: s.getPropertyValue('--g').trim(), acc: s.getPropertyValue('--acc').trim() }; });
  const home = await bg();
  expect(home.look).toBe('glow');
  expect(home.img).not.toContain('50% -6%');
  expect(home.g).toBe(home.acc);
  await page.evaluate(() => { FORGE.pickDay('push-b'); FORGE.startWorkout(); FORGE.goToExercise(0); });
  const work = await bg();
  expect(work.look).toBe('color');
  expect(work.img).toContain('50% -6%');
  expect(work.g).toBe('#22C3E6');
  await page.locator('.nav-item[data-tab="tracker"]').click();
  expect((await bg()).g).toBe('#8A9099');
});

// ---- Save set ----
for (const v of ['classic', 'ez']) {
  test(`${v}: Save set stays at the bottom, and only the rest scrolls`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await seed(page, { settings: { view: v }, notes: { 'weighted-pullup': 'Seat 3' } });
    await page.evaluate(() => { FORGE.pickDay('pull-a'); FORGE.startWorkout(); FORGE.goToExercise(0); });
    await wear(page, v);
    const save = page.locator('#main-content > .save-set-btn');
    const gap = () => page.evaluate(() => Math.round(document.getElementById('bottom-nav').getBoundingClientRect().top - document.querySelector('#main-content > .save-set-btn').getBoundingClientRect().bottom));
    const y = await gap();
    expect(y).toBeGreaterThanOrEqual(0); expect(y).toBeLessThan(20);
    await expect(page.locator('.rest-timer')).toBeInViewport({ ratio: 1 });
    // every move of the day: the same spot, whether the screen is long or not
    for (let i = 1; i < 8; i++) { await page.evaluate(i => FORGE.goToExercise(i), i); expect(await gap()).toBe(y); }
    await page.evaluate(() => FORGE.goToExercise(1));
    await page.locator('#weight-input').fill('10');       // + Added or - Assist shows: the longest one
    expect(await gap()).toBe(y);
    await page.evaluate(() => { const m = document.getElementById('main-content'); m.scrollTop = m.scrollHeight; });
    expect(await gap()).toBe(y);
    // scrolled down, nothing is left behind the button
    expect(await page.evaluate(() => document.querySelector('.up-next-preview').getBoundingClientRect().bottom - document.querySelector('#main-content > .save-set-btn').getBoundingClientRect().top)).toBeLessThanOrEqual(1);
    // after the last set, Next exercise is not locked, so Add a set never lands under a thumb on Save set
    await page.evaluate(() => FORGE.goToExercise(0));
    const was = await save.boundingBox();
    for (let i = 0; i < 4; i++) { await save.click(); await page.evaluate(() => document.getElementById('pr-overlay').classList.remove('active')); await page.waitForTimeout(700); }
    const add = await page.locator('.add-set-btn').boundingBox();
    expect(add.y + add.height).toBeLessThan(was.y);
    // v0.73.1: an added set is a set to save like any other. Cancel extra set under it used to unlock
    // the button, which then hung half behind the tabs on a phone too short for the page.
    await page.setViewportSize({ width: 360, height: 640 });
    await page.locator('.add-set-btn').click();
    await expect(page.locator('.cancel-set-btn')).toHaveCount(1);
    await page.evaluate(() => { document.getElementById('main-content').scrollTop = 0; });
    const low = await gap();
    expect(low).toBeGreaterThanOrEqual(0); expect(low).toBeLessThan(20);
    await page.evaluate(() => { const m = document.getElementById('main-content'); m.scrollTop = m.scrollHeight; });
    expect(await page.evaluate(() => { const c = document.querySelector('.cancel-set-btn').getBoundingClientRect(), s = document.querySelector('#main-content > .save-set-btn').getBoundingClientRect(); return [c.top >= s.bottom, c.bottom <= document.getElementById('bottom-nav').getBoundingClientRect().top + 1, s.top > 0]; })).toEqual([true, true, true]);
  });
}

// ---- Along the way ----
test('the check in Change workout is in the workout\u2019s own color', async ({ page }) => {
  await seed(page);
  for (const [id, color] of [['pull-a', 'rgb(245, 165, 36)'], ['pull-b', 'rgb(34, 195, 230)'], ['cal-pull', 'rgb(74, 222, 128)']]) {
    await page.evaluate(id => { FORGE.pickDay(id); }, id);
    await page.evaluate(() => FORGE.openPickerSheet());
    await expect(page.locator('.pick-row.selected .ti-check').first()).toHaveCSS('color', color);
    await page.evaluate(() => FORGE.dismissPanel());
    await page.waitForTimeout(400);
  }
});
