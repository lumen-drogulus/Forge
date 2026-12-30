// v0.69.4: a fix release, five small leftovers.
//   1. A slide-up sheet takes the color of its workout every time it opens. One
//      sheet box serves them all, and it kept the last color it was given.
//   2. Done in Home's Change order, and Save note, are in the day's color.
//   3. On a very small phone the buttons of a long pop-up keep their height.
//   4. No em dash in anything a person reads.
//   5. A closed sheet is out of reach for a screen reader and the Tab key.
// "(browser)" in a title: needs real colors, layout or focus.
const { test, expect } = require('./no-splash');
const fs = require('fs'), path = require('path');

const PPL = { bodyWeight: 190, bwSet: true, age: 45, workoutSize: 'normal', weightUnit: 'lbs', sizeShift: 33, restPreset: 'recommended', program: { id: 'ph-ppl' } };
const PRESET = { program: { id: 'arnold', goal: 'general', days: 6 } };
const TONES = ['power', 'hypertrophy', 'calisthenics', 'core', 'kettlebell'];
const sheet = page => page.locator('#info-panel');

async function open(page, settings = {}, logs = {}) {
  await page.goto('/seed.html');
  await page.evaluate(([s, l]) => {
    localStorage.clear();
    const put = (k, v) => localStorage.setItem('forge_' + k, JSON.stringify(v));
    put('settings', s); put('logs', l); put('seenRelease', 'v9.99'); put('lastBackup', new Date().toISOString());
  }, [Object.assign({}, PPL, settings), logs]);
  await page.goto('/index.html');
  await expect(page.locator('#splash')).toHaveCount(0, { timeout: 10000 });
}
const toneOn = page => sheet(page).evaluate((p, T) => T.filter(t => p.classList.contains(t)), TONES);
const close = async page => { await page.evaluate(() => FORGE.dismissPanel()); await expect(sheet(page)).not.toHaveClass(/open/); };
// One workout of each color, from any program.
const oneOfEach = page => page.evaluate(() => {
  const by = { cyan: 'hypertrophy', green: 'calisthenics', violet: 'core', rose: 'kettlebell', amber: 'power' }, out = {};
  DAY_KINDS.flatMap(k => k.days).forEach(id => {
    FORGE.pickDay(id);
    const t = Object.values(by).find(x => document.getElementById('app').classList.contains(x));
    if (t && !out[t]) out[t] = id;
  });
  return out;
});
// Leaves the sheet in another day's color, the way Tips does.
async function tipsOn(page, id) {
  await page.evaluate(id => { FORGE.pickDay(id); FORGE.startWorkout(); FORGE.goToExercise(0); FORGE.showInfo(); }, id);
  await expect(sheet(page)).toHaveClass(/open/);
}

// ---- 1 and 2. Colors ----
for (const [name, program] of [['PH-PPL', {}], ['a preset', PRESET]]) {
  test(`${name}: every sheet that belongs to a workout opens in its color, whatever was open before`, async ({ page }) => {
    await open(page, program);
    const days = await oneOfEach(page);
    expect(Object.keys(days).sort()).toEqual([...TONES].sort());
    for (const tone of TONES) {
      const id = days[tone], other = TONES.find(t => t !== tone);
      for (const how of ['openPickerSheet', 'openOrderSheet', 'openStartSheet']) {
        await page.evaluate(([id, other]) => { FORGE.pickDay(id); document.getElementById('info-panel').classList.add(other); }, [id, other]);
        await page.evaluate(how => FORGE[how](), how);
        expect(await toneOn(page), `${how}, ${tone}`).toEqual([tone]);
        await close(page);
      }
    }
  });
}

test('after Tips on a blue day the program and history sheets are not blue, and a note is', async ({ page }) => {
  await open(page);
  const days = await oneOfEach(page);
  await tipsOn(page, days.hypertrophy);
  expect(await toneOn(page)).toEqual(['hypertrophy']);
  await close(page);
  await page.evaluate(() => FORGE.openNote());
  expect(await toneOn(page)).toEqual(['hypertrophy']);
  await close(page);
  await page.evaluate(() => FORGE.openAddSheet());
  expect(await toneOn(page)).toEqual(['hypertrophy']);
  await close(page);
  await page.evaluate(() => FORGE.openHistory('bb-flat-bench', true));    // from an exercise
  expect(await toneOn(page)).toEqual(['hypertrophy']);
  await close(page);
  await page.evaluate(() => FORGE.openHistory('bb-flat-bench'));          // from PRs
  expect(await toneOn(page)).toEqual([]);
  await close(page);
  await page.evaluate(() => FORGE.openProgramSheet());
  expect(await toneOn(page)).toEqual([]);
});

for (const view of ['classic', 'ez']) for (const theme of ['dark', 'light']) {
  test(`${view}, ${theme}: the check mark, Done and Save note are painted in the day's color (browser)`, async ({ page }) => {
    await open(page, { view, theme });
    const days = await oneOfEach(page);
    // What the color should be, read off a plain element with the day's class.
    const want = tone => page.evaluate(t => {
      const e = document.createElement('i'); e.className = t; e.style.cssText = 'color:var(--acc-ink);background:var(--acc)';
      document.body.appendChild(e);
      const s = getComputedStyle(e), out = { ink: s.color, fill: s.backgroundColor, acc: s.getPropertyValue('--acc').trim() };
      e.remove(); return out;
    }, tone);
    const fill = sel => page.locator(sel).evaluate(b => { const s = getComputedStyle(b); return { flat: s.backgroundColor, c: s.getPropertyValue('--c').trim() }; });
    const right = (got, w, label) => expect(view === 'ez' ? got.c : got.flat, label).toBe(view === 'ez' ? w.acc : w.fill);
    for (const tone of TONES) {
      const w = await want(tone);
      await page.evaluate(([id, other]) => { FORGE.pickDay(id); document.getElementById('info-panel').classList.add(other); FORGE.openPickerSheet(); }, [days[tone], TONES.find(t => t !== tone)]);
      await expect(page.locator('.pick-row.selected .ti-check').first()).toHaveCSS('color', w.ink);
      await close(page);
      await page.evaluate(() => FORGE.openOrderSheet());
      right(await fill('#order-done'), w, `Done, ${tone}`);
      await close(page);
    }
    await tipsOn(page, days.calisthenics);
    await close(page);
    await page.evaluate(() => FORGE.openNote());
    right(await fill('#note-save'), await want('calisthenics'), 'Save note');
  });
}

// ---- 3. Long pop-ups on a very small phone ----
const ago = n => new Date(Date.now() - n * 86400000).toISOString();
const RAISES = { 'push-b': [[9, [14, 13, 12]], [6, [13, 12, 12]], [3, [12, 11, 10]]].map(([n, reps]) => ({
  dayId: 'push-b', slotId: 'push-b', size: 'normal', date: ago(n), completedAt: ago(n), durationMin: 60, rest: 'recommended',
  exercises: [{ id: 'db-lateral-raise', name: 'Dumbbell Lateral Raises', completed: true, target: '12-15',
    sets: reps.map(r => ({ weight: 10, entered: 10, reps: r, repsDisplay: String(r), display: `10 × ${r}`, timestamp: 1 })) }] })) };
for (const view of ['classic', 'ez']) for (const [width, height] of [[320, 568], [320, 440], [360, 640]]) {
  test(`${view} at ${width} x ${height}: a long pop-up keeps its buttons full size and all of it can be reached (browser)`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await open(page, { view }, RAISES);
    await page.evaluate(() => { FORGE.pickDay('push-b'); FORGE.startWorkout(); });
    await page.locator('.wo-item[data-key="db-lateral-raise"]').click();
    await expect(page.locator('#coach-yes')).toBeVisible();
    await page.evaluate(() => Promise.all([...document.fonts].map(f => f.load().catch(() => 0))));
    const look = id => page.evaluate(id => {
      const card = document.querySelector(id + ' .coach-card'), all = [...card.querySelectorAll('button')];
      card.scrollTop = card.scrollHeight;
      const c = card.getBoundingClientRect(), last = all[all.length - 1].getBoundingClientRect();
      return { small: all.filter(b => b.getBoundingClientRect().height < 44).length, end: last.bottom <= c.bottom && c.bottom <= innerHeight && c.top >= 0 };
    }, id);
    expect(await look('#coach-overlay')).toEqual({ small: 0, end: true });
    await page.locator('#coach-no').click();
    await page.evaluate(() => FORGE.backToOverview());
    await page.locator('.ov-head .skip-btn', { hasText: 'End' }).click();   // FORGE's own question uses the same card
    expect(await look('#ask-overlay')).toEqual({ small: 0, end: true });
  });
}

// ---- 4. Em dashes ----
test('no em dash in the words of the app; one alone still means "nothing yet"', async ({ page }) => {
  for (const f of ['app', 'data', 'programs', 'coach-text', 'tips', 'figlist']) {
    const bad = fs.readFileSync(path.join(__dirname, '..', 'js', f + '.js'), 'utf8').split('\n')
      .filter(l => !/^\s*(\/\/|\*|\/\*)/.test(l)).map(l => l.replace(/'(—|\\u2014)'/g, "''")).filter(l => /—|\\u2014|&mdash;/.test(l));
    expect(bad, f + '.js').toEqual([]);
  }
  const goal = async id => { await page.evaluate(id => { FORGE.pickDay(id); FORGE.startWorkout(); }, id); return page.locator('.ov-goal').first().textContent(); };
  for (const [id, words] of [['push-a', 'Strength: heavy compounds'], ['push-b', 'Volume: moderate loads']]) {
    await open(page);
    expect(await goal(id)).toContain(words);
  }
  await open(page, PRESET);
  expect(await goal('arn-chest-back')).toMatch(/^[^\u2014]+$/);
});

// ---- 5. Closed sheets ----
test('a sheet is inert until it opens and again once it closes: button, Back, tap outside, Start', async ({ page }) => {
  await open(page);
  const both = async (info, plate) => {
    for (const [id, on] of [['#info-panel', info], ['#plate-panel', plate]]) {
      if (on) await expect(page.locator(id)).not.toHaveAttribute('inert');
      else await expect(page.locator(id)).toHaveAttribute('inert');
    }
  };
  await both(false, false);
  await page.evaluate(() => FORGE.openStartSheet());
  await both(true, false);
  await page.locator('.start-cancel').click();
  await both(false, false);
  await page.evaluate(() => FORGE.openPickerSheet());
  await both(true, false);
  await page.goBack();                                             // Android's Back, and the iPhone's swipe
  await both(false, false);
  await page.evaluate(() => FORGE.openPickerSheet());
  await page.evaluate(() => document.getElementById('info-backdrop').click());
  await both(false, false);
  await page.evaluate(() => { FORGE.pickDay('push-a'); FORGE.openStartSheet(); });
  await page.locator('.start-confirm').click();
  await both(false, false);
  await expect(page.locator('.ov-head')).toBeVisible();
  await page.evaluate(() => { FORGE.goToExercise(0); FORGE.openPlateCalc(); });
  await both(false, true);
  await page.goBack();
  await both(false, false);
  await expect(page.locator('.exercise-name')).toBeVisible();
});

test('focus can\u2019t land in a closed sheet, and can in an open one (browser)', async ({ page }) => {
  await open(page);
  const reach = sel => page.evaluate(s => { const b = document.querySelector(s); b.focus(); return document.activeElement === b; }, sel);
  await page.evaluate(() => FORGE.openStartSheet());
  expect(await reach('.start-confirm')).toBe(true);
  await page.locator('.start-cancel').click();
  await expect(sheet(page)).not.toHaveClass(/open/);
  expect(await reach('.start-confirm')).toBe(false);
  await expect.poll(() => page.evaluate(() => document.getElementById('info-panel').contains(document.activeElement))).toBe(false);   // at its next frame, as below
  await page.evaluate(() => { FORGE.pickDay('push-a'); FORGE.startWorkout(); FORGE.goToExercise(0); FORGE.openNote(); });
  await expect(page.locator('#note-input')).toBeFocused();         // a sheet that puts the cursor in its box still can
  await page.locator('#note-input').fill('Seat 3');
  await page.locator('#note-save').click();
  await expect(page.locator('#ex-note')).toContainText('Seat 3');
  await expect(sheet(page)).not.toHaveClass(/open/);               // it closes a moment after the tap
  await expect.poll(() => reach('#note-save')).toBe(false);        // the browser lets go of the button at its next frame
});
