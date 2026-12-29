// v0.61.4: while FORGE is tested on the web, a finished workout's recap asks for
// feedback and opens an email with the questions in it. FORGE sends nothing
// itself. The switch is FORGE_CONFIG.feedbackEmail; the words are COACH_TEXT.feedback.
const { test, expect } = require('./no-splash');
const { sayYes } = require('./ask');
const fs = require('fs');
const path = require('path');

const TO = 'jonny@forgestrengthapp.com';
const HOUR = 3600000, DAY = 24 * HOUR;
const iso = t => new Date(t).toISOString();
const PPL = { bodyWeight: 190, workoutSize: 'light', weightUnit: 'lbs', sizeShift: 33, restPreset: 'short', program: { id: 'ph-ppl' } };
const mk = (w, r) => ({ weight: w, entered: w, reps: r, repsDisplay: String(r), display: `${w} × ${r}`, timestamp: 1 });
const MOVES = [['bb-flat-bench', 'Barbell Flat Bench Press', '5'], ['bb-overhead-press', 'Standing Barbell OHP', '5'], ['db-lateral-raise', 'Dumbbell Lateral Raises', '12-15']];
const UA = {
  iPhone: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1',
  Android: 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36',
  Mac: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15'
};

// A Heavy Push workout with every set logged, one tap from Complete.
// was: the weight each move was done at nine days ago (100 = today's 120 is a PR).
function almostDone(was) {
  const t = Date.now();
  return {
    settings: PPL, seenRelease: 'v9.99',
    logs: { 'push-a': [{ dayId: 'push-a', slotId: 'push-a', size: 'light', rest: 'short', date: iso(t - 9 * DAY), completedAt: iso(t - 9 * DAY), durationMin: 60,
      exercises: MOVES.map(([id, name]) => ({ id, name, completed: true, sets: [mk(was, 5)] })) }] },
    activeWorkout: { dayId: 'push-a', workoutPhase: 'overview', currentExerciseIndex: 0, currentSetIndex: 1, skippedExercises: [], workoutStartTime: t - HOUR,
      activeWorkoutLog: { dayId: 'push-a', slotId: 'push-a', size: 'light', rest: 'short', date: iso(t - HOUR),
        exercises: MOVES.map(([id, name, target]) => ({ id, name, target, completed: true, sets: [Object.assign(mk(120, 5), { timestamp: t - 60000 })] })) } }
  };
}
async function openWith(page, raw) {
  await page.goto('/seed.html');
  await page.evaluate(r => {
    localStorage.clear();
    Object.keys(r).forEach(k => localStorage.setItem('forge_' + k, JSON.stringify(r[k])));
  }, raw);
  await page.goto('/index.html');
  await expect(page.locator('#splash')).toHaveCount(0, { timeout: 10000 });
}
async function finish(page, { was = 200, ua, touch = 0, screen = [390, 844] } = {}) {
  await openWith(page, almostDone(was));
  if (await page.locator('#welcome-go').count()) await page.locator('#welcome-go').click();
  if (ua) await page.evaluate(([u, n, s]) => {
    Object.defineProperty(navigator, 'userAgent', { value: u, configurable: true });
    Object.defineProperty(navigator, 'maxTouchPoints', { value: n, configurable: true });
    Object.defineProperty(window, 'screen', { value: { width: s[0], height: s[1] }, configurable: true });
  }, [ua, touch, screen]);
  await page.locator('.resume-card').click();
  await page.locator('#main-content .save-set-btn', { hasText: 'Complete workout' }).click();
  await expect(page.locator('.recap')).toBeVisible();
}
async function mail(page) {
  const href = await page.locator('#rc-fb-mail').getAttribute('href');
  const m = /^mailto:([^?]+)\?subject=([^&]*)&body=([^&]*)$/.exec(href);
  expect(m).not.toBeNull();   // one subject, one body, nothing unescaped in between
  return { href, to: m[1], subject: decodeURIComponent(m[2]), body: decodeURIComponent(m[3]) };
}

test('the button opens an email to FORGE with the subject and every question in it', async ({ page }) => {
  await finish(page, { ua: UA.iPhone, touch: 5 });
  const m = await mail(page);
  expect(m.to).toBe(TO);
  expect(m.subject).toMatch(/^FORGE feedback: Heavy Push \(v[\d.]+\)$/);
  const lines = m.body.split('\r\n');
  expect(m.body.replace(/\r\n/g, '')).not.toMatch(/[\r\n]/);   // every line break is CR LF
  const asked = lines.filter(l => /^\d\. /.test(l));
  expect(asked.map(l => l[0])).toEqual(['1', '2', '3', '4', '5', '6', '7', '8']);   // v0.65: which view do you like better
  asked.forEach(q => expect(lines[lines.indexOf(q) + 1]).toBe(''));   // a line to type on
  expect(asked[0]).toBe('1. FORGE detected that your phone is an iPhone. Is that correct, and which model is it?');
  // What the app fills in, and nothing else about the person.
  expect(lines[lines.length - 2]).toBe('Filled in by the app:');
  expect(lines[lines.length - 1]).toMatch(/^FORGE v[\d.]+, Classic View, Heavy Push, 3 moves, 3 sets, 60 min$/);
  expect(m.body).not.toMatch(/190|120|Mozilla/);   // no body weight, no lifts, no browser string
});

test('the link stays short enough for any mail app, with the longest day name there is', async ({ page }) => {
  await finish(page);
  const m = await mail(page);
  const names = await page.evaluate(() => Object.keys(FORGE_DATA.workouts).map(k => FORGE_DATA.workouts[k].name || ''));
  const longest = Math.max(40, ...names.map(n => n.length));
  // The day is in the subject and in the last line; a space takes three characters.
  expect(m.href.length + 2 * 3 * longest).toBeLessThan(2000);
});

test('it knows Android, iPad and an unknown phone, and always asks for the model', async ({ page }) => {
  const first = async o => { await finish(page, o); return (await mail(page)).body.split('\r\n').find(l => l.startsWith('1. ')); };
  expect(await first({ ua: UA.Android, touch: 5 })).toBe('1. FORGE detected that your phone is an Android. Is that correct, and which model is it?');
  expect(await first({ ua: UA.Mac, touch: 5, screen: [820, 1180] })).toBe('1. FORGE detected that your phone is an iPad. Is that correct, and which model is it?');
  expect(await first({ ua: UA.Mac, touch: 0 })).toBe('1. Which phone do you have, iPhone or Android, and which model is it?');
});

test('the reminder sits between the recap and Done, and Done still goes home', async ({ page }) => {
  await finish(page);
  const order = await page.locator('.recap > *').evaluateAll(els => els.map(e => e.className.split(' ')[0]));
  expect(order[0]).toBe('rc-banner');
  expect(order.slice(-2)).toEqual(['rc-feedback', 'complete-btn']);
  await page.locator('.complete-btn').click();
  await expect(page.locator('.recap')).toHaveCount(0);
  await expect(page.locator('.rc-feedback')).toHaveCount(0);
});

test('a PR day keeps its celebration on top, with the reminder still at the bottom', async ({ page }) => {
  await finish(page, { was: 100 });
  await expect(page.locator('#rc-banner')).toHaveClass(/\bpr\b/);
  await expect(page.locator('#rc-banner .rc-feedback')).toHaveCount(0);
  await expect(page.locator('.recap > .rc-feedback')).toHaveCount(1);
});

test('a workout ended early asks too, and says how much of it was done', async ({ page }) => {
  const raw = almostDone(200);
  Object.assign(raw.activeWorkout.activeWorkoutLog.exercises[2], { completed: false, sets: [] });
  await openWith(page, raw);
  if (await page.locator('#welcome-go').count()) await page.locator('#welcome-go').click();
  await page.locator('.resume-card').click();
  await page.locator('.ov-head .skip-btn', { hasText: 'End' }).click();
  await sayYes(page);
  await expect(page.locator('.recap .rc-feedback')).toHaveCount(1);
  expect((await mail(page)).body).toContain('Heavy Push, 2 of 3 moves, 2 sets');
});

test('an old recap opened from the calendar has no reminder', async ({ page }) => {
  const raw = almostDone(200);
  delete raw.activeWorkout;
  const d = new Date(); d.setDate(d.getDate() - 1); d.setHours(12, 0, 0, 0);
  raw.logs['push-a'][0].completedAt = d.toISOString();
  await openWith(page, raw);
  const day = [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');
  await page.locator(`.wk-day[aria-label="${day}"]`).click();
  await page.locator('#info-panel-content .day-stat-recap').first().click();
  await expect(page.locator('#info-panel-content .rc-banner')).toBeVisible();
  await expect(page.locator('.rc-feedback')).toHaveCount(0);
});

test('Copy copies the address and says so', async ({ page }) => {
  await finish(page);
  await expect(page.locator('#rc-fb-to')).toHaveText(TO);
  await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: t => { window._copied = t; return Promise.resolve(); } } }));
  await page.locator('#rc-fb-copy').click();
  await expect(page.locator('#rc-fb-copy')).toHaveText('Copied');
  expect(await page.evaluate(() => window._copied)).toBe(TO);
  await expect(page.locator('#rc-fb-copy')).toHaveText('Copy');   // and back again
});

test('a phone that refuses to copy gets the address selected instead', async ({ page }) => {
  await finish(page);
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: () => Promise.reject(new Error('no')) } });
    document.execCommand = () => false;
  });
  await page.locator('#rc-fb-copy').click();
  await expect(page.locator('#rc-fb-copy')).toHaveText('Hold to copy');
  expect(await page.evaluate(() => String(window.getSelection()))).toBe(TO);
});

// ---- The switch ----
test('no address in config.js: no reminder on the recap', async ({ page }) => {
  for (const off of ['', null]) {
    await openWith(page, almostDone(200));
    if (await page.locator('#welcome-go').count()) await page.locator('#welcome-go').click();
    await page.evaluate(v => { FORGE_CONFIG.feedbackEmail = v; }, off);
    await page.locator('.resume-card').click();
    await page.locator('#main-content .save-set-btn', { hasText: 'Complete workout' }).click();
    await expect(page.locator('.recap .complete-btn')).toHaveCount(1);
    await expect(page.locator('.rc-feedback')).toHaveCount(0);
  }
});

// The card stops at the five newest notes, and these are older than that since v0.61.10: show them all.
const allNotes = page => page.route('**/js/app.js*', async r => {
  const res = await r.fetch(), body = await res.text();
  expect(body).toContain('RELEASE_SHOW_MAX = 5;');
  await r.fulfill({ response: res, body: body.replace('RELEASE_SHOW_MAX = 5;', 'RELEASE_SHOW_MAX = 99;') });
});

test('no address in config.js: What\u2019s new says nothing about it (route)', async ({ page }) => {
  await page.route('**/js/config.js*', r => r.fulfill({ contentType: 'text/javascript', body: 'const FORGE_CONFIG = { owner: "", sheetsWebhookUrl: "", sheetsViewUrl: "" };' }));
  await allNotes(page);
  const raw = almostDone(200);
  delete raw.activeWorkout;
  await openWith(page, Object.assign(raw, { seenRelease: 'v0.61.2' }));
  await expect(page.locator('#release-overlay')).toContainText('v0.61.3');
  await expect(page.locator('#release-overlay')).not.toContainText('feedback');
});

test('What\u2019s new has the note while the switch is on', async ({ page }) => {
  await allNotes(page);
  const raw = almostDone(200);
  delete raw.activeWorkout;
  await openWith(page, Object.assign(raw, { seenRelease: 'v0.61.3' }));
  await expect(page.locator('#release-overlay')).toContainText('v0.61.4');
  await expect(page.locator('#release-overlay')).toContainText('Email feedback');
  await expect(page.locator('#release-overlay')).toContainText('v0.61.5');
  await expect(page.locator('#release-overlay')).toContainText('feedback email');
  expect(await page.locator('#release-overlay').textContent()).not.toMatch(/\u2014/);
});

test('no em dashes in the reminder or the email, and the address lives in config.js alone', async ({ page }) => {
  await finish(page);
  expect(await page.locator('.rc-feedback').textContent()).not.toMatch(/\u2014/);
  const m = await mail(page);
  expect(m.subject + m.body).not.toMatch(/\u2014/);
  expect(m.subject + m.body.replace(/\r\n/g, '')).toMatch(/^[\x20-\x7e]*$/);   // plain keyboard characters only
  const js = path.join(__dirname, '..', 'js');
  fs.readdirSync(js).filter(f => f !== 'config.js').forEach(f => expect(fs.readFileSync(path.join(js, f), 'utf8')).not.toContain('@forgestrengthapp'));
});

// ---- Layout: real phones, both themes ----
for (const [width, theme] of [[320, 'light'], [360, 'dark'], [390, 'light'], [412, 'dark']]) {
  test(`fits at ${width} px in ${theme}, with thumb-sized buttons (layout)`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    const raw = almostDone(200);
    raw.settings = Object.assign({}, PPL, { theme });
    await openWith(page, raw);
    if (await page.locator('#welcome-go').count()) await page.locator('#welcome-go').click();
    await page.locator('.resume-card').click();
    await page.locator('#main-content .save-set-btn', { hasText: 'Complete workout' }).click();
    const box = await page.locator('.rc-feedback').boundingBox();
    const done = await page.locator('.complete-btn').boundingBox();
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(width);
    expect(done.y).toBeGreaterThanOrEqual(box.y + box.height);
    expect(done.height).toBeGreaterThan((await page.locator('#rc-fb-mail').boundingBox()).height);
    for (const id of ['#rc-fb-mail', '#rc-fb-copy']) expect((await page.locator(id).boundingBox()).height).toBeGreaterThanOrEqual(44);
    const wide = await page.locator('.rc-feedback *').evaluateAll(els => els.filter(e => e.getBoundingClientRect().right > innerWidth || (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline')).length);
    expect(wide).toBe(0);
  });
}
