// v0.63: triangles behind the app. Home glows in the color of the workout it
// shows, a workout is tinted in its own color, everything else is gray.
// Tests marked (browser) need a real one: they read the stylesheet and pixels.
const { test, expect } = require('./no-splash');
const { sayYes } = require('./ask');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const CSS = fs.readFileSync(path.join(ROOT, 'css', 'styles.css'), 'utf8');
const SETTINGS = { bodyWeight: 190, workoutSize: 'normal', weightUnit: 'lbs', sizeShift: 33, restPreset: 'short', program: { id: 'ph-ppl' } };
// One day of each workout type, and the color it is known by.
const DAYS = {
  'push-a': ['power', '#F5A524'], 'push-b': ['hypertrophy', '#22C3E6'], 'cal-push': ['calisthenics', '#4ADE80'],
  'back-core': ['core', '#A78BFA'], 'kb-full': ['kettlebell', '#F472B6']
};

async function home(page, theme) {
  await page.goto('/seed.html');
  await page.evaluate(s => {
    localStorage.clear();
    localStorage.setItem('forge_settings', JSON.stringify(s));
    localStorage.setItem('forge_seenRelease', JSON.stringify('v9.99'));
  }, Object.assign({}, SETTINGS, { theme: theme || 'dark' }));
  await page.goto('/index.html');
  await expect(page.locator('#splash')).toHaveCount(0, { timeout: 10000 });
}
const look = page => page.locator('#app').evaluate(a => [document.getElementById('app-bg').dataset.look,
  ['power', 'hypertrophy', 'calisthenics', 'core', 'kettlebell'].filter(t => a.classList.contains(t)).join()]);
const tab = (page, name) => page.locator(`.nav-item[data-tab="${name}"]`).click();
const phase = page => page.evaluate(() => JSON.parse(localStorage.getItem('forge_activeWorkout')).workoutPhase);

for (const [day, [tone]] of Object.entries(DAYS)) {
  test(`${day}: Home glows in its color, the workout is in color from the list to the recap, the other tabs are gray`, async ({ page }) => {
    await home(page);
    await page.evaluate(d => FORGE.pickDay(d), day);
    expect(await look(page)).toEqual(['glow', tone]);
    await page.evaluate(() => FORGE.startWorkout());
    expect(await phase(page)).toBe('overview');
    expect(await look(page)).toEqual(['color', tone]);
    await page.evaluate(() => FORGE.goToWarmup());
    expect(await phase(page)).toBe('warmup');
    expect(await look(page)).toEqual(['color', tone]);
    await page.evaluate(() => FORGE.goToExercise(0));
    expect(await phase(page)).toBe('exercise');
    expect(await look(page)).toEqual(['color', tone]);
    for (const name of ['tracker', 'prs', 'settings']) {
      await tab(page, name);
      expect((await look(page))[0]).toBe('gray');
    }
    await tab(page, 'home');                                 // it describes the workout in progress
    expect(await look(page)).toEqual(['glow', tone]);
    await page.locator('#home-dock .resume-card').click();
    expect(await look(page)).toEqual(['color', tone]);
  });
}

test('the finished workout keeps its color until it is left', async ({ page }) => {
  await home(page);
  await page.evaluate(() => { FORGE.pickDay('push-b'); FORGE.startWorkout(); FORGE.goToExercise(0); });
  await page.locator('#weight-input').fill('50');
  await page.locator('#reps-input').fill('10');
  await page.locator('#main-content button.save-set-btn').click();
  if (await page.locator('#pr-overlay.active').count()) await page.locator('#pr-overlay').click();
  await page.evaluate(() => FORGE.completeWorkout());
  if (await page.locator('.ask-card, #ask-overlay').count()) await sayYes(page);
  await expect(page.locator('#main-content .rc-banner')).toBeVisible();
  expect(await look(page)).toEqual(['color', 'hypertrophy']);
  await tab(page, 'tracker');
  expect((await look(page))[0]).toBe('gray');
});

test('both tiles, and every other picture and font the stylesheet uses, are saved for offline', () => {
  const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  const listed = [...sw.slice(sw.indexOf('ASSETS = ['), sw.indexOf('];')).matchAll(/'\.\/([^']*)'/g)].map(m => m[1]);
  const used = [...new Set([...CSS.matchAll(/url\(\s*['"]?\.\.\/([^'")]+)/g)].map(m => m[1]))];
  expect(used).toEqual(expect.arrayContaining(['img/facets-lit.png', 'img/facets-shade.png']));
  for (const f of used) {
    expect(fs.existsSync(path.join(ROOT, f)), f).toBe(true);
    expect(listed, f).toContain(f);
  }
  for (const f of ['img/facets-lit.png', 'img/facets-shade.png']) expect(fs.statSync(path.join(ROOT, f)).size).toBeLessThan(20000);
});

// ---- Text stays readable on the lightest and the darkest triangle ----
const block = sel => { const i = CSS.indexOf(sel); return Object.fromEntries([...CSS.slice(i, CSS.indexOf('\n}', i)).matchAll(/--([\w-]+):\s*(#[0-9A-Fa-f]{6})/g)].map(m => [m[1], m[2]])); };
const num = (sel, name) => { const i = CSS.indexOf(sel); return Number(new RegExp('--' + name + ':\\s*([\\d.]+)').exec(CSS.slice(i, CSS.indexOf('}', i)))[1]); };
const glowAt = sel => { const i = CSS.indexOf(sel); return Number(/--glow-top: rgba\(0, 0, 0, ([\d.]+)\)/.exec(CSS.slice(i, CSS.indexOf('}', i)))[1]); };
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
const lum = c => c.map(v => v / 255).map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
for (const theme of ['dark', 'light']) {
  test(`${theme}: text on the bare background keeps 4.5:1 on every triangle, in every color`, () => {
    const light = theme === 'light', c = Object.assign(block('\n:root {'), light ? block('\n:root[data-theme="light"] {') : {});
    const L = ':root[data-theme="light"] .app-bg', base = rgb(c['bg-primary']), white = [255, 255, 255], black = [0, 0, 0];
    for (const name of ['amber', 'cyan', 'green', 'violet', 'rose']) {
      const acc = rgb(c[name]);
      // The first line of text on Home sits 72 px down, where the glow has thinned to two thirds.
      const glow = mix(base, acc, (light ? glowAt(L + ' .bg-glow') : glowAt('.app-bg .bg-glow')) * 0.67);
      const gray = light ? [[white, num(L + ' {', 'bg-lit-a')], [black, num(L + ' {', 'bg-shade-a')]] : [[white, num('.app-bg {', 'bg-lit-a')], [black, num('.app-bg {', 'bg-shade-a')]];
      const color = light ? [[white, num(L + ' {', 'bg-lit-a')], [mix(acc, black, 0.28), num(L + '[data-look="color"]', 'bg-shade-a')]] : [[acc, num('.app-bg[data-look="color"]', 'bg-lit-a')], gray[1]];
      const under = [...gray.map(g => mix(base, ...g)), ...gray.map(g => mix(glow, ...g)), ...color.map(g => mix(base, ...g))];
      for (const ink of ['text-primary', 'text-secondary', 'text-muted', name + '-ink']) {
        for (const bg of under) expect(contrast(rgb(c[ink]), bg), `${ink} in ${name}`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });
}

// ---- In a real browser ----
const meta = page => page.evaluate(() => document.querySelector('meta[name="theme-color"]').getAttribute('content'));
const layers = page => page.evaluate(() => Object.fromEntries(['glow', 'shade', 'lit'].map(n => {
  const s = getComputedStyle(document.querySelector('.app-bg .bg-' + n));
  return [n, { shown: s.display !== 'none', color: s.backgroundColor, opacity: +s.opacity, tile: (/facets-\w+/.exec(s.maskImage || s.webkitMaskImage) || [''])[0] }];
})));
const css = h => `rgb(${rgb(h).join(', ')})`;
// Colors along one row of a picture of the page: [r, g, b] each.
async function row(page, y) {
  const shot = (await page.screenshot({ clip: { x: 0, y, width: 360, height: 1 } })).toString('base64');
  return page.evaluate(async src => {
    const im = new Image(); im.src = 'data:image/png;base64,' + src; await im.decode();
    const c = document.createElement('canvas'); c.width = im.width; c.height = 1;
    const g = c.getContext('2d'); g.drawImage(im, 0, 0);
    const d = g.getImageData(0, 0, im.width, 1).data;
    return Array.from({ length: im.width }, (_, i) => [d[i * 4], d[i * 4 + 1], d[i * 4 + 2]]);
  }, shot);
}
const mean = (px, i) => px.reduce((s, p) => s + p[i], 0) / px.length;

for (const theme of ['dark', 'light']) {
  test(`${theme}: each look paints in the right colors, for every workout type (browser)`, async ({ page }) => {
    const light = theme === 'light';
    const gray = light ? { lit: ['rgb(255, 255, 255)', 0.07], shade: ['rgb(0, 0, 0)', 0.07] } : { lit: ['rgb(255, 255, 255)', 0.032], shade: ['rgb(0, 0, 0)', 0.083] };
    const is = (got, want) => { for (const n of ['lit', 'shade']) { expect(got[n]).toMatchObject({ shown: true, color: want[n][0], tile: 'facets-' + n }); expect(got[n].opacity).toBeCloseTo(want[n][1], 3); } };
    for (const [day, [, acc]] of Object.entries(DAYS)) {
      await home(page, theme);
      await page.evaluate(d => FORGE.pickDay(d), day);
      let got = await layers(page);
      is(got, gray);
      expect(got.glow).toMatchObject({ shown: true, color: css(acc) });
      await page.evaluate(() => FORGE.startWorkout());
      got = await layers(page);
      is(got, light ? { lit: gray.lit, shade: [css(acc), 0.118] } : { lit: [css(acc), 0.066], shade: gray.shade });
      expect(got.glow.shown).toBe(false);
      await tab(page, 'settings');
      got = await layers(page);
      is(got, gray);
      expect(got.glow.shown).toBe(false);
    }
  });
}

test('the triangles are really on the screen, behind the app, and still while the page scrolls (browser)', async ({ page }) => {
  await home(page);
  await page.evaluate(() => { FORGE.pickDay('push-a'); FORGE.startWorkout(); });
  await page.waitForLoadState('networkidle');
  const gap = await page.evaluate(() => document.querySelector('.header').getBoundingClientRect().bottom + 6);   // the empty strip under the header
  const px = await row(page, Math.round(gap));
  expect(new Set(px.map(String)).size).toBeGreaterThan(3);                       // several triangles
  await tab(page, 'tracker');
  const plain = await row(page, Math.round(gap));
  expect(new Set(plain.map(String)).size).toBeGreaterThan(3);
  const warm = p => mean(p, 0) - mean(p, 2);                                     // red over blue: amber's tint
  expect(warm(px)).toBeGreaterThan(warm(plain) + 1);
  // Takes no taps, and nothing about it moves.
  const facts = await page.evaluate(() => {
    const bg = document.getElementById('app-bg'), main = document.getElementById('main-content'), s = getComputedStyle(bg);
    const before = JSON.stringify(bg.getBoundingClientRect());
    main.scrollTop = 200;
    return { still: before === JSON.stringify(bg.getBoundingClientRect()), hit: bg.contains(document.elementFromPoint(2, 400)), z: s.zIndex, taps: s.pointerEvents, fills: bg.offsetWidth === innerWidth && bg.offsetHeight === innerHeight };
  });
  expect(facts).toEqual({ still: true, hit: false, z: '-1', taps: 'none', fills: true });
});

test('pinned bars, cards and sheets stay solid, and the page behind a sheet still blurs (browser)', async ({ page }) => {
  await home(page);
  const solid = sel => page.locator(sel).first().evaluate(n => getComputedStyle(n).backgroundColor);
  expect(await solid('.bottom-nav')).toBe('rgb(14, 15, 17)');
  expect(await solid('#home-dock')).toBe('rgb(14, 15, 17)');
  expect(await solid('#info-panel')).toBe('rgb(20, 22, 26)');
  await page.evaluate(() => FORGE.openKeySheet());
  await expect.poll(() => page.locator('#info-backdrop').evaluate(b => getComputedStyle(b).opacity + getComputedStyle(b).backdropFilter)).toBe('1blur(3px)');
});

test('the status bar takes the color of the glow on Home, and the plain one elsewhere (browser)', async ({ page }) => {
  await home(page);
  await page.evaluate(() => FORGE.pickDay('push-b'));
  expect(await meta(page)).toBe('#102328');                                      // 11% cyan
  await page.evaluate(() => FORGE.startWorkout());
  expect(await meta(page)).toBe('#0E0F11');
  await tab(page, 'home');
  expect(await meta(page)).toBe('#102328');
  await page.evaluate(() => FORGE.setTheme('light'));
  expect(await meta(page)).toBe('#B7D6E0');                                      // 17% cyan
  await tab(page, 'tracker');
  expect(await meta(page)).toBe('#D6DADF');
});
