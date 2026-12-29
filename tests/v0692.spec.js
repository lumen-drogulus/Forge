// v0.69.2: the feedback email names the right phone. An iPhone in Safari with the
// desktop site on says it is a Mac with a touch screen, exactly like an iPad, and
// FORGE called it an iPad. Now the short side of the screen decides, and FORGE
// names both when the size can't settle it.
// No test here is a real phone: each one gives the browser's name, touch points
// and screen size that kind of phone gives.
const { test, expect } = require('./no-splash');

const HOUR = 3600000;
const SAFARI = 'AppleWebKit/605.1.15 (KHTML, like Gecko)';
const UA = {
  iPhone: `Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) ${SAFARI} Version/26.0 Mobile/15E148 Safari/604.1`,
  iPad: `Mozilla/5.0 (iPad; CPU OS 18_7 like Mac OS X) ${SAFARI} Version/26.0 Mobile/15E148 Safari/604.1`,
  Mac: `Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) ${SAFARI} Version/26.0 Safari/605.1.15`,   // also an iPad, and an iPhone with the desktop site on
  MacChrome: `Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) ${SAFARI} CriOS/143 Version/26.0 Safari/605.1.15`,
  Android: 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36',
  AndroidDesktop: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36'
};
const named = p => `1. FORGE detected that your phone is an ${p}. Is that correct, and which model is it?`;
const ASK = '1. Which phone do you have, iPhone or Android, and which model is it?';

// The feedback link on the recap of a workout just finished, as this phone sees it.
async function link(page, { ua, touch, screen }) {
  await page.addInitScript(([u, n, s]) => {
    Object.defineProperty(navigator, 'userAgent', { value: u, configurable: true });
    Object.defineProperty(navigator, 'maxTouchPoints', { value: n, configurable: true });
    Object.defineProperty(window, 'screen', { value: { width: s[0], height: s[1] }, configurable: true });
  }, [ua, touch, screen]);
  const t = Date.now(), iso = new Date(t - HOUR).toISOString();
  await page.goto('/seed.html');
  await page.evaluate(raw => {
    localStorage.clear();
    Object.keys(raw).forEach(k => localStorage.setItem('forge_' + k, JSON.stringify(raw[k])));
  }, {
    settings: { bodyWeight: 190, workoutSize: 'light', weightUnit: 'lbs', sizeShift: 33, restPreset: 'short', program: { id: 'ph-ppl' } },
    seenRelease: 'v9.99', logs: {},
    activeWorkout: { dayId: 'push-a', workoutPhase: 'overview', currentExerciseIndex: 0, currentSetIndex: 1, skippedExercises: [], workoutStartTime: t - HOUR,
      activeWorkoutLog: { dayId: 'push-a', slotId: 'push-a', size: 'light', rest: 'short', date: iso, exercises: [
        { id: 'bb-flat-bench', name: 'Barbell Flat Bench Press', target: '5', completed: true, sets: [{ weight: 120, entered: 120, reps: 5, repsDisplay: '5', display: '120 × 5', timestamp: t - 60000 }] }] } }
  });
  await page.goto('/index.html');
  await expect(page.locator('#splash')).toHaveCount(0, { timeout: 10000 });
  await page.locator('.resume-card').click();
  await page.locator('#main-content .save-set-btn', { hasText: 'Complete workout' }).click();
  return page.locator('#rc-fb-mail').getAttribute('href');
}
const question1 = href => decodeURIComponent(href.split('&body=')[1]).split('\r\n').find(l => l.startsWith('1. '));

const PHONES = [
  // [what it is, browser name, touch points, screen, question 1]
  ['an iPhone', UA.iPhone, 5, [393, 852], named('iPhone')],
  ['an iPhone with the desktop site on', UA.Mac, 5, [393, 852], named('iPhone')],
  ['the largest iPhone, desktop site on', UA.Mac, 5, [440, 956], named('iPhone')],
  ['an iPhone in Chrome, desktop site on', UA.MacChrome, 5, [402, 874], named('iPhone')],
  ['an iPad', UA.Mac, 5, [820, 1180], named('iPad')],
  ['the smallest iPad', UA.Mac, 5, [744, 1133], named('iPad')],
  ['the smallest iPad on its side', UA.Mac, 5, [1133, 744], named('iPad')],
  ['an iPad with the mobile site on', UA.iPad, 5, [744, 1133], named('iPad')],
  ['an iPad giving its window for its screen', UA.Mac, 5, [1133, 650], named('iPhone or iPad')],
  ['an iPhone Duo, open', UA.iPhone, 5, [669, 951], named('iPhone')],
  ['an iPhone Duo, closed, desktop site on', UA.Mac, 5, [466, 678], named('iPhone')],
  ['an iPhone Duo, open, desktop site on', UA.Mac, 5, [669, 951], named('iPhone or iPad')],
  ['an iPhone Duo, open on its side, desktop site on', UA.Mac, 5, [951, 669], named('iPhone or iPad')],
  ['an iPhone Duo by its glass alone, desktop site on', UA.Mac, 5, [626, 890], named('iPhone or iPad')],
  ['an Apple phone that gives no screen size', UA.Mac, 5, [0, 0], named('iPhone or iPad')],
  ['Android', UA.Android, 5, [412, 915], named('Android')],
  ['Android with the desktop site on', UA.AndroidDesktop, 5, [412, 915], ASK],
  ['a Mac with no touch screen', UA.Mac, 0, [1512, 982], ASK]
];
for (const [what, ua, touch, screen, want] of PHONES) {
  test(`question 1 on ${what}`, async ({ page }) => {
    expect(question1(await link(page, { ua, touch, screen }))).toBe(want);
  });
}

test('the longest name still leaves the link short enough for any mail app', async ({ page }) => {
  const href = await link(page, { ua: UA.Mac, touch: 5, screen: [669, 951] });
  const longest = await page.evaluate(() => Math.max(40, ...Object.values(FORGE_DATA.workouts).map(w => (w.name || '').length)));
  expect(href.length + 2 * 3 * longest).toBeLessThan(2000);
});
