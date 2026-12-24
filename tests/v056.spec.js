// v0.56: light mode (Settings > Appearance: Dark default, Light, Match phone),
// figures on a light plate, brighter grey labels in dark, and Start as a new
// user in the sandbox. Runs at the uncle's Moto G size (the config's default).
const { test, expect } = require('./no-splash');
const { sayYes, sayNo } = require('./ask');

const PPL = { bodyWeight: 190, workoutSize: 'normal', weightUnit: 'lbs', sizeShift: 33, program: { id: 'ph-ppl' } };
// Always 2 days ago: a fixed date ages into the Welcome back pop-up, which covers the tabs.
const DONE_AT = new Date(Date.now() - 2 * 86400000).toISOString();
const LOGS = { 'push-a': [{ dayId: 'push-a', slotId: 'push-a', size: 'normal', date: DONE_AT, completedAt: DONE_AT, durationMin: 60,
  exercises: [{ id: 'bb-flat-bench', name: 'Barbell Flat Bench Press', completed: true, target: '5', sets: [{ weight: 135, entered: 135, reps: 5, repsDisplay: '5', display: '135 × 5', timestamp: 1 }] }] }] };

async function seeded(page, { settings = PPL, logs = null, url = '/index.html', colorScheme = 'dark' } = {}) {
  await page.emulateMedia({ colorScheme });
  await page.goto('/seed.html');
  await page.evaluate(([s, l]) => {
    localStorage.clear();
    sessionStorage.clear();
    localStorage.setItem('forge_settings', JSON.stringify(s));
    localStorage.setItem('forge_seenRelease', JSON.stringify('v9.99'));
    if (l) localStorage.setItem('forge_logs', JSON.stringify(l));
  }, [settings, logs]);
  await page.goto(url);
  await expect(page.locator('#splash')).toHaveCount(0, { timeout: 10000 });
}
const theme = page => page.evaluate(() => document.documentElement.getAttribute('data-theme'));
const bodyBg = page => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
const metaColor = page => page.evaluate(() => document.querySelector('meta[name="theme-color"]').getAttribute('content'));
const settingsTab = page => page.click('.nav-item[data-tab="settings"]');

test('Dark is the default: no theme set means dark, and Appearance shows Dark picked, under Form figures', async ({ page }) => {
  await seeded(page, { colorScheme: 'light' });   // even on a phone set to light
  expect(await theme(page)).toBeNull();
  expect(await bodyBg(page)).toBe('rgb(14, 15, 17)');
  await settingsTab(page);
  const pick = page.locator('#theme-pick button');
  await expect(pick).toHaveText(['Dark', 'Light', 'Match phone']);
  await expect(pick.nth(0)).toHaveAttribute('aria-pressed', 'true');
  const order = await page.evaluate(() => {
    const keys = [...document.querySelectorAll('.settings-k')].map(e => e.textContent.trim());
    return keys.indexOf('Form figures') < keys.indexOf('Appearance') && keys.indexOf('Appearance') < keys.indexOf('Weight');
  });
  expect(order).toBe(true);
});

test('Light switches at once, stays put on the page, saves, and is painted before the app starts on a reload', async ({ page }) => {
  await seeded(page);
  await settingsTab(page);
  await page.locator('#main-content').evaluate(m => { m.scrollTop = 200; });
  const before = await page.locator('#main-content').evaluate(m => m.scrollTop);
  await page.locator('#theme-pick button', { hasText: 'Light' }).click();
  expect(await theme(page)).toBe('light');
  expect(await bodyBg(page)).toBe('rgb(214, 218, 223)');
  expect(await metaColor(page)).toBe('#D6DADF');
  // v0.56.1: light boxes have 2px outlines, so the page can shift a pixel or two
  expect(Math.abs(await page.locator('#main-content').evaluate(m => m.scrollTop) - before)).toBeLessThan(5);
  await expect(page.locator('#theme-pick button', { hasText: 'Light' })).toHaveAttribute('aria-pressed', 'true');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('forge_settings')).theme)).toBe('light');
  // The tiny script in index.html paints light by itself: with app.js blocked, it's still light.
  await page.route('**/js/app.js*', r => r.abort());
  await page.reload();
  expect(await theme(page)).toBe('light');
  expect(await bodyBg(page)).toBe('rgb(214, 218, 223)');
});

test('Match phone follows the phone, both ways, and back to Dark turns light off', async ({ page }) => {
  await seeded(page, { colorScheme: 'light' });
  await settingsTab(page);
  await page.locator('#theme-pick button', { hasText: 'Match phone' }).click();
  expect(await theme(page)).toBe('light');
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect.poll(() => theme(page)).toBeNull();
  await page.emulateMedia({ colorScheme: 'light' });
  await expect.poll(() => theme(page)).toBe('light');
  await page.locator('#theme-pick button', { hasText: 'Dark' }).click();
  expect(await theme(page)).toBeNull();
  expect(await metaColor(page)).toBe('#0E0F11');
});

test('in light, text in the day colour uses the deep amber and the Save set button keeps bright amber with dark text', async ({ page }) => {
  await seeded(page, { settings: Object.assign({}, PPL, { theme: 'light' }) });
  await expect(page.locator('.ro-accent').first()).toHaveCSS('color', 'rgb(116, 65, 0)');
  await page.locator('.start-btn').click();
  await page.locator('.start-confirm').click();
  await page.locator('.wo-item', { hasText: 'Barbell Flat Bench Press' }).click();
  const save = page.locator('button.save-set-btn', { hasText: 'Save set' });
  await expect(save).toHaveCSS('background-color', 'rgb(245, 165, 36)');
  await expect(save).toHaveCSS('color', 'rgb(14, 15, 17)');
});

test('the figures get a light plate in light mode and keep the dark one in dark', async ({ page }) => {
  await seeded(page, { settings: Object.assign({}, PPL, { theme: 'light' }) });
  await page.locator('.start-btn').click();
  await page.locator('.start-confirm').click();
  await page.locator('.wo-item', { hasText: 'Barbell Flat Bench Press' }).click();
  await page.locator('.action-btn', { hasText: 'Tips' }).click();
  const box = page.locator('#info-panel .ffig-box');
  await expect(box).toBeVisible();
  await expect(box).toHaveCSS('background-color', 'rgb(225, 228, 232)');
  // the body's shading stops take the light shades
  const stop = await page.evaluate(() => {
    const s = document.querySelector('#info-panel .ffig stop.tb0');
    return s ? getComputedStyle(s).stopColor : null;
  });
  expect(stop).toBe('rgb(125, 131, 139)');
  await page.evaluate(() => FORGE.setTheme('dark'));
  await expect(box).toHaveCSS('background-color', 'rgb(17, 19, 22)');
});

test('the splash and the PR celebration stay dark in light mode, every colour included, and so does the status bar', async ({ page }) => {
  await seeded(page, { settings: Object.assign({}, PPL, { theme: 'light' }) });
  const vars = await page.evaluate(() => {
    const read = el => { const cs = getComputedStyle(el); return ['--text-primary', '--bg-primary', '--green-ink', '--cyan-ink', '--red-ink', '--amber-ink'].map(v => cs.getPropertyValue(v).trim()); };
    const splash = document.createElement('div'); splash.className = 'splash'; splash.style.display = 'none';
    document.body.appendChild(splash);
    const out = [read(document.getElementById('pr-overlay')), read(splash)];
    splash.remove();
    return out;
  });
  const dark = ['#E6E8EB', '#0E0F11', '#4ADE80', '#22C3E6', '#F87171', '#F5A524'];
  expect(vars).toEqual([dark, dark]);
  expect(await metaColor(page)).toBe('#DBD1BF');                      // after the splash: light, with Home's glow in it (v0.63)
  await page.evaluate(() => { document.getElementById('pr-overlay').classList.add('active'); FORGE.setTheme('light'); });
  expect(await metaColor(page)).toBe('#0E0F11');                      // over the celebration: dark
});

test('light: buttons filled with a day colour keep dark text, the add-exercise select is light, the rest bar track shows', async ({ page }) => {
  await seeded(page, { settings: Object.assign({}, PPL, { theme: 'light' }) });
  const got = await page.evaluate(() => {
    const wrap = document.createElement('div'); wrap.className = 'power';
    wrap.innerHTML = '<div class="bw-sign"><button class="bw-sign-btn on">+</button></div><select class="add-select"><option>x</option></select><div class="rest-bar"></div>';
    document.getElementById('main-content').appendChild(wrap);
    const cs = s => getComputedStyle(wrap.querySelector(s));
    const out = [cs('.bw-sign-btn').color, cs('.add-select').colorScheme, cs('.rest-bar').backgroundColor];
    wrap.remove();
    return out;
  });
  expect(got).toEqual(['rgb(14, 15, 17)', 'light', 'rgb(158, 164, 172)']);
});

test('dark mode: muted grey labels and set chip labels meet 4.5:1 now', async ({ page }) => {
  await seeded(page);
  const muted = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--text-muted').trim());
  expect(muted).toBe('#A3A9B2');   // v0.61.7, was #858B94: 6.9:1 on the lightest dark panel (#1D2025)
  await page.locator('.start-btn').click();
  await page.locator('.start-confirm').click();
  await page.locator('.wo-item', { hasText: 'Barbell Flat Bench Press' }).click();
  await expect(page.locator('.set-indicator.upcoming .si-label').first()).toHaveCSS('color', 'rgb(163, 169, 178)');
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).colorScheme)).toBe('dark');
});

test('sandbox: Start as a new user opens the first-run quiz, and real data is untouched, before and after exit', async ({ page }) => {
  await seeded(page, { settings: Object.assign({}, PPL, { theme: 'light' }), logs: LOGS });   // a real boot first
  const real = () => page.evaluate(() => {
    const o = {};
    Object.keys(localStorage).filter(k => k.indexOf('forge_') === 0).sort().forEach(k => { o[k] = localStorage.getItem(k); });
    return o;
  });
  const before = await real();
  await page.goto('/index.html?sandbox');                             // the home screen Sandbox shortcut
  await expect(page.locator('#splash')).toHaveCount(0, { timeout: 10000 });
  await settingsTab(page);
  await expect(page.locator('#sandbox-new-user')).toHaveText(/Start as a new user/);
  await page.locator('#sandbox-new-user').click();
  await sayYes(page);
  await expect(page.locator('#splash')).toHaveCount(0, { timeout: 10000 });
  await expect(page.locator('#quiz-overlay')).toBeVisible();          // the new-user flow
  await expect(page.locator('#sandbox-pill')).toBeVisible();          // still in the sandbox
  expect(await theme(page)).toBeNull();                               // a new user starts on Dark
  expect(await page.evaluate(() => Object.keys(JSON.parse(sessionStorage.getItem('forge_sandbox'))).length)).toBeLessThan(3);
  expect(await real()).toEqual(before);                               // real data byte for byte
  // It can be done again from inside, after skipping the quiz.
  await page.evaluate(() => FORGE.quizSkip && FORGE.quizSkip());
  await page.locator('#sandbox-pill').click();                        // exit
  await expect(page.locator('#splash')).toHaveCount(0, { timeout: 10000 });
  await expect(page.locator('#sandbox-pill')).toHaveCount(0);
  await expect(page.locator('#quiz-overlay')).toHaveCount(0);
  expect(await real()).toEqual(before);
  expect(await theme(page)).toBe('light');                            // the real phone's own choice is back
});

test('sandbox: a reload in the sandbox paints the sandbox copy\'s theme before app.js runs', async ({ page }) => {
  await seeded(page, { settings: Object.assign({}, PPL, { theme: 'light' }), url: '/index.html?sandbox' });
  await page.route('**/js/app.js*', r => r.abort());
  await page.reload();
  expect(await theme(page)).toBe('light');
});

test('sandbox: Cancel on the question clears nothing', async ({ page }) => {
  await seeded(page, { logs: LOGS, url: '/index.html?sandbox' });
  await settingsTab(page);
  const copy = await page.evaluate(() => sessionStorage.getItem('forge_sandbox'));
  await page.locator('#sandbox-new-user').click();
  await sayNo(page);
  await expect(page.locator('#quiz-overlay')).toHaveCount(0);
  expect(await page.evaluate(() => sessionStorage.getItem('forge_sandbox'))).toBe(copy);
});

test('outside the sandbox there is no Start as a new user button', async ({ page }) => {
  await seeded(page, { logs: LOGS });
  await settingsTab(page);
  await expect(page.locator('#sandbox-new-user')).toHaveCount(0);
});

test('no em dashes in the v0.56 notes and Appearance words', async ({ page }) => {
  await seeded(page);
  await settingsTab(page);
  const words = await page.locator('#theme-pick').locator('..').innerText();
  expect(words).not.toContain('\u2014');
  const src = require('fs').readFileSync(require('path').join(__dirname, '..', 'js', 'app.js'), 'utf8');
  const notes = src.slice(src.indexOf("{ id: 'v0.56'"), src.indexOf("{ id: 'v0.55.1'"));
  expect(notes.length).toBeGreaterThan(50);
  expect(notes).not.toContain('\u2014');
});
