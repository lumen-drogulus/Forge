// v0.62.4: the screen behind a slide-up sheet blurs as it comes up and clears
// as it goes down. Tests marked (browser) need a real one: they read the stylesheet.
const { test, expect } = require('./no-splash');

const SETTINGS = { bodyWeight: 190, workoutSize: 'normal', weightUnit: 'lbs', sizeShift: 33, restPreset: 'short', program: { id: 'ph-ppl' } };
const OPEN = /\bopen\b/;
const back = page => page.locator('#info-backdrop');

async function bench(page, theme) {
  await page.goto('/seed.html');
  await page.evaluate(s => {
    localStorage.clear();
    localStorage.setItem('forge_settings', JSON.stringify(s));
    localStorage.setItem('forge_seenRelease', JSON.stringify('v9.99'));
  }, Object.assign({}, SETTINGS, { theme: theme || 'dark' }));
  await page.goto('/index.html');
  await expect(page.locator('#splash')).toHaveCount(0, { timeout: 10000 });
  await page.evaluate(() => {
    FORGE.pickDay('push-a'); FORGE.startWorkout();
    const all = JSON.parse(localStorage.getItem('forge_activeWorkout')).activeWorkoutLog.exercises;
    FORGE.goToExercise(all.findIndex(e => e.id === 'bb-flat-bench'));
  });
}
const tap = (page, name) => page.locator('.exercise-actions button', { hasText: name }).click();
const look = page => back(page).evaluate(b => {
  const c = getComputedStyle(b);
  return { opacity: c.opacity, visibility: c.visibility, taps: c.pointerEvents, blur: c.backdropFilter, color: c.backgroundColor };
});
const CLOSED = { opacity: '0', visibility: 'hidden', taps: 'none', blur: 'none' };

// Both have stopped moving, so the next close is a full one, not a cut-short one.
const still = page => expect.poll(() => page.evaluate(() => ['info-backdrop', 'info-panel', 'plate-panel']
  .reduce((n, i) => n + document.getElementById(i).getAnimations().length, 0))).toBe(0);

// One finger down a sheet, then what the blur layer reads before and after it lifts.
async function pull(page, id, steps, hold) {
  return page.evaluate(([pid, moves, wait]) => {
    const p = document.getElementById(pid), b = document.getElementById('info-backdrop'), el = p.firstElementChild;
    Object.defineProperty(p, 'offsetHeight', { value: 500, configurable: true });
    const y = p.getBoundingClientRect().top + 10;
    const fire = (type, dy) => {
      const e = new Event(type, { bubbles: true, cancelable: true });
      const t = { identifier: 1, target: el, clientX: 150, clientY: y + dy };
      Object.defineProperty(e, 'touches', { value: type === 'touchend' ? [] : [t] });
      el.dispatchEvent(e);
    };
    const seen = [];
    fire('touchstart', 0);
    return moves.reduce((q, m) => q.then(() => new Promise(r => setTimeout(r, 30))).then(() => { fire('touchmove', m); seen.push(+b.style.opacity); }), Promise.resolve())
      .then(() => new Promise(r => setTimeout(r, wait || 0)))
      .then(() => { fire('touchend', moves[moves.length - 1]); return seen; });
  }, [id, steps, hold]);
}

test('the blur follows the finger, comes back when a swipe is let go early, and goes when it closes', async ({ page }) => {
  await bench(page);
  for (const [name, id] of [['Tips', 'info-panel'], ['Plates', 'plate-panel']]) {
    await tap(page, name);
    await expect(back(page)).toHaveClass(OPEN);
    await page.waitForTimeout(400);
    expect(await pull(page, id, [10, 35, 60], 150)).toEqual([1, 0.95, 0.9]);   // 50 of 500 px down
    await expect(back(page)).toHaveClass(OPEN);
    expect(await back(page).evaluate(b => [b.style.opacity, b.style.transition])).toEqual(['', '']);
    const seen = await pull(page, id, [10, 110, 260]);
    expect(seen[2]).toBe(0.5);
    await expect(back(page)).not.toHaveClass(OPEN);
    expect(await back(page).evaluate(b => [b.style.opacity, b.style.transition])).toEqual(['', '']);
  }
});

for (const [theme, color] of [['dark', 'rgba(4, 5, 6, 0.62)'], ['light', 'rgba(18, 20, 23, 0.34)']]) {
  test(`${theme}: Tips, Note and Plates blur the screen, on one clock with the sheet, and nothing is left after (browser)`, async ({ page }) => {
    await bench(page, theme);
    expect(await look(page)).toMatchObject(CLOSED);
    for (const [name, id] of [['Tips', 'info-panel'], ['Note', 'info-panel'], ['Plates', 'plate-panel']]) {
      await tap(page, name);
      await expect.poll(() => look(page)).toEqual({ opacity: '1', visibility: 'visible', taps: 'auto', blur: 'blur(3px)', color });
      await still(page);
      // Closed, then stopped halfway: still there, still blurred, but a tap goes past it.
      const mid = await page.evaluate(pid => new Promise(done => {
        const b = document.getElementById('info-backdrop'), p = document.getElementById(pid);
        window.addEventListener('popstate', () => setTimeout(() => {
          const runs = b.getAnimations().concat(p.getAnimations());
          const fade = runs.find(a => a.transitionProperty === 'opacity'), slide = runs.find(a => a.transitionProperty === 'transform');
          runs.forEach(a => { a.pause(); a.currentTime = 100; });
          const c = getComputedStyle(b), t = a => { const x = a.effect.getTiming(); return [x.duration, x.easing]; };
          const r = { fade: t(fade), slide: t(slide), part: +c.opacity > 0 && +c.opacity < 1, visibility: c.visibility, blur: c.backdropFilter, hit: document.elementFromPoint(150, 60) === b };
          runs.forEach(a => a.finish());
          done(r);
        }, 0), { once: true });
        b.click();
      }), id);
      expect(mid.fade[0]).toBe(310);
      expect(mid.slide).toEqual(mid.fade);
      expect(mid).toMatchObject({ part: true, visibility: 'visible', blur: 'blur(3px)', hit: false });
      await expect.poll(() => look(page)).toMatchObject(CLOSED);
    }
  });
}

test('Back closes it, and opening again before it has faded brings it all the way back (browser)', async ({ page }) => {
  await bench(page);
  await tap(page, 'Tips');
  await expect.poll(async () => (await look(page)).opacity).toBe('1');
  await still(page);
  await page.evaluate(() => new Promise(done => {
    window.addEventListener('popstate', () => setTimeout(() => { FORGE.openPlateCalc(); done(); }, 60), { once: true });
    history.back();
  }));
  await page.waitForTimeout(600);   // longer than the fade that was cut short
  expect(await look(page)).toMatchObject({ opacity: '1', visibility: 'visible', taps: 'auto', blur: 'blur(3px)' });
  await expect(page.locator('#plate-panel')).toHaveClass(OPEN);
  await expect(page.locator('#info-panel')).not.toHaveClass(OPEN);
  await page.evaluate(() => history.back());
  await expect.poll(() => look(page)).toMatchObject(CLOSED);
});

test('Reduce Motion: the sheet and the blur appear and go at once (browser)', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await bench(page);
  const now = () => page.evaluate(() => {
    const b = document.getElementById('info-backdrop'), p = document.getElementById('info-panel');
    return { moving: b.getAnimations().concat(p.getAnimations()).length, opacity: getComputedStyle(b).opacity };
  });
  await page.evaluate(() => FORGE.showInfo());
  expect(await now()).toEqual({ moving: 0, opacity: '1' });
  await page.evaluate(() => new Promise(r => { window.addEventListener('popstate', () => setTimeout(r, 0), { once: true }); history.back(); }));
  expect(await now()).toEqual({ moving: 0, opacity: '0' });
  expect(await look(page)).toMatchObject(CLOSED);
});
