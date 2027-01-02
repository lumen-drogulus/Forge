// The store app's own screens in every look (claude/STYLE_RULES.md): both views,
// dark and light, on three phone sizes. Nothing sticks out, everything can be
// reached, and every button is big enough to hit.
// On a draft pull request the pictures also go into the log, as base64 lines
// (IMG|name|part|...), so they can be looked at before anyone has the store app.
const { test: base, expect } = require('./no-splash');
const { fakePhone, lib, fill, setFault, open } = require('./store-app');
const fs = require('fs');

const test = base.extend({ page: async ({ page }, use) => { await page.addInitScript(fakePhone, 'android'); await use(page); } });
const ago = n => new Date(Date.now() - n * 86400000).toISOString();
const LOGS = { 'push-a': [3, 2, 1].map(n => ({ dayId: 'push-a', slotId: 'push-a', size: 'normal', date: ago(n), completedAt: ago(n), durationMin: 60, exercises: [{ id: 'bb-flat-bench', name: 'Barbell Flat Bench Press', completed: true, sets: [{ weight: 135, entered: 135, reps: 5, repsDisplay: '5', display: '135 \u00d7 5', timestamp: 1 }] }] })) };

const isDraft = (() => { try { return JSON.parse(fs.readFileSync(process.env.GITHUB_EVENT_PATH, 'utf8')).pull_request.draft === true; } catch (e) { return false; } })();
async function picture(page, name) {
  await page.waitForTimeout(350);   // pop-ups fade in
  if (!isDraft || test.info().retry) return;
  const s = (await page.screenshot({ type: 'jpeg', quality: 60 })).toString('base64');
  for (let i = 0; i * 4000 < s.length; i++) console.log(`IMG|${name}.jpg|${i}|${s.slice(i * 4000, i * 4000 + 4000)}`);
}

// box: what must fit across the screen. Every button in it is scrolled to and measured.
async function check(page, box, where) {
  const bad = await page.evaluate(sel => {
    const el = document.querySelector(sel), out = [], W = document.documentElement.clientWidth;
    if (!el) return ['not there'];
    if (document.documentElement.scrollWidth > W) out.push('the page scrolls sideways');
    el.querySelectorAll('*').forEach(n => {
      const r = n.getBoundingClientRect(), s = getComputedStyle(n);
      if (!r.width || s.visibility === 'hidden' || n.closest('.view-slider, #view-slider, svg')) return;
      if (r.left < -0.5 || r.right > W + 0.5) out.push(`${n.tagName}.${n.className} runs from ${Math.round(r.left)} to ${Math.round(r.right)}`);
      if (n.matches('button, p, span, b, h2, div') && n.scrollWidth > n.clientWidth + 1 && s.overflowX !== 'visible' && s.display !== 'inline') out.push(`${n.tagName}.${n.className} is cut off`);
    });
    el.querySelectorAll('button').forEach(b => {
      if (!b.getClientRects().length) return;
      b.scrollIntoView({ block: 'center' });
      const r = b.getBoundingClientRect(), small = b.closest('.fig-pick, .quiz-foot, .view-tabs');
      if (r.height < (small ? 35.5 : 43.5) || (r.width < 43.5 && !b.closest('.quiz-foot'))) out.push(`${b.id || b.textContent.trim()} is ${Math.round(r.width)} x ${Math.round(r.height)}`);
      if (r.top < -0.5 || r.bottom > innerHeight + 0.5) out.push(`${b.id || b.textContent.trim()} can't be reached`);
      const at = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      if (!at || !(b.contains(at) || at.contains(b))) out.push(`${b.id || b.textContent.trim()} is covered`);
    });
    return out;
  }, box);
  expect.soft(bad, where).toEqual([]);   // soft: one run shows what is wrong on every screen
}

for (const view of ['classic', 'ez']) for (const theme of ['dark', 'light']) for (const [w, h] of [[320, 568], [360, 740], [390, 844]]) {
  test(`${view}, ${theme}, ${w} x ${h}: the store app's screens fit and every button can be hit (layout)`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    const look = [view, theme, w].join('-');
    const settings = { bodyWeight: 190, workoutSize: 'normal', weightUnit: 'lbs', sizeShift: 33, restPreset: 'recommended', theme, view, program: { id: 'ph-ppl' } };
    const paint = () => page.evaluate(([v, t]) => {
      const r = document.documentElement;
      if (v === 'ez') r.setAttribute('data-view', 'ez');
      if (t === 'light') r.setAttribute('data-theme', 'light');
    }, [view, theme]);

    // First setup screen, and what "I already use FORGE" says.
    await open(page);
    await paint();
    await page.evaluate(() => document.fonts.ready);
    await expect(page.locator('#have-forge')).toBeVisible();
    await picture(page, look + '-1-setup');
    await check(page, '#quiz-overlay', 'setup');
    if (h > 600) await expect.soft(page.locator('#have-forge')).toBeInViewport({ ratio: 1 });
    await page.locator('#have-forge').click();
    await expect(page.locator('#ask-yes')).toBeEnabled();
    await picture(page, look + '-2-bring');
    await check(page, '#ask-overlay', 'bring your workouts over');

    // The question about the phone's backup, then Settings and Changing phones?
    await fill(page, { logs: LOGS, settings, seenRelease: 'v9.99' });
    await open(page);
    await expect(page.locator('#ask-yes')).toBeEnabled();
    await picture(page, look + '-3-question');
    await check(page, '#ask-overlay', 'the question');
    await page.locator('#ask-no').click();
    await expect(page.locator('#ask-yes')).toBeEnabled();
    await page.locator('#ask-yes').click();
    await page.locator('.nav-item[data-tab="settings"]').click();
    await picture(page, look + '-4-settings');
    await check(page, '#set-data', 'settings');
    await page.locator('#moving-open').click();
    await expect(page.locator('#info-panel')).toHaveClass(/open/);
    await page.waitForTimeout(500);   // the sheet slides up
    await picture(page, look + '-5-moving');
    await check(page, '#info-panel', 'changing phones');
    // The button's picture sits beside its words, not at the far end of the button.
    expect.soft(await page.locator('#moving-sheet .start-btn').evaluate(b => {
      const r = document.createRange(); r.selectNodeContents(b.lastChild);
      return r.getBoundingClientRect().left - b.querySelector('.ti').getBoundingClientRect().right;
    }), 'gap between the picture and the words').toBeLessThan(24);
    await picture(page, look + '-6-moving-end');

    // The two screens for data that can't be opened, in the look the phone had.
    const hint = () => page.evaluate(([v, t]) => localStorage.setItem('forgepaint', JSON.stringify({ view: v, theme: t })), [view, theme]);
    await fill(page, { settings }, { 'history-b.forge': await lib.pack('history', 9, 'v9', {}, 2) });
    await hint();
    await page.goto('/index.html');
    await expect(page.locator('#cant-open')).toContainText('Update FORGE');
    expect(await page.evaluate(() => [document.documentElement.getAttribute('data-view') || 'classic', document.documentElement.getAttribute('data-theme') || 'dark'])).toEqual([view, theme]);
    await page.waitForTimeout(300);
    await picture(page, look + '-7-newer');
    await check(page, '#cant-open', 'newer');
    await fill(page, { settings });
    await hint();
    await setFault(page, { shut: true });
    await page.goto('/index.html');
    await expect(page.locator('#cant-open')).toContainText('open your workouts right now');
    await page.waitForTimeout(300);
    await picture(page, look + '-8-closed');
    await check(page, '#cant-open', 'closed');
  });
}

// v0.73: the tour's question is the first thing a new phone sees, and setup
// opens on Who's training? after the tour. Both have "I already use FORGE".
test.describe('with the tour', () => {
  test.use({ tourAsks: true });
  for (const view of ['classic', 'ez']) for (const theme of ['dark', 'light']) for (const [w, h] of [[320, 568], [360, 740], [390, 844]]) {
    test(`${view}, ${theme}, ${w} x ${h}: the question and the setup after the tour have room for the file button (layout)`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: h });
      const look = [view, theme, w].join('-');
      const seen = async (box, n, where) => {
        await page.evaluate(() => document.fonts.ready);
        await expect(page.locator(box + ' #have-forge')).toBeVisible();
        await picture(page, look + n);
        await check(page, box, where);
        if (h > 600) await expect.soft(page.locator('#have-forge')).toBeInViewport({ ratio: 1 });
      };
      await open(page);
      await page.evaluate(([v, t]) => {
        if (v === 'ez') document.documentElement.setAttribute('data-view', 'ez');
        if (t === 'light') document.documentElement.setAttribute('data-theme', 'light');
      }, [view, theme]);
      await seen('#offer-overlay', '-0-offer', 'the question');
      await page.evaluate(a => sessionStorage.setItem('forge_tour_after', JSON.stringify(a)), { view, theme });
      await open(page);
      await expect(page.locator('#quiz-title')).toHaveText(/training/);
      await seen('#quiz-overlay', '-9-after', 'setup after the tour');
    });
  }
});
