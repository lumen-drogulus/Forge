// v0.61.10: every demo video comes from one set of channels.
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { test, expect } = require('./no-splash');
const VIDEOS = require('./fixtures/videos.json');

const SEARCH = ['machine-chest-press', 'neck-isometrics', 'side-neck-raise'];   // no match on the channels yet
function moves() {
  const ctx = {};
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', 'data.js'), 'utf8') + ';globalThis.M = MOVES;', ctx);
  return ctx.M;
}

test('each move has the clip listed for it, and only the three without a match open a search', () => {
  const M = moves();
  const search = [];
  for (const id of Object.keys(M)) {
    if (VIDEOS[id]) expect(M[id].video, id).toBe('https://www.youtube.com/watch?v=' + VIDEOS[id]);
    else { search.push(id); expect(M[id].video, id).toContain('/results?search_query='); }
  }
  expect(search.sort()).toEqual(SEARCH);
  expect(Object.keys(VIDEOS).filter(id => !M[id])).toEqual([]);
});

test('a clip is shared only by moves that are done the same way', () => {
  const by = {};
  for (const [id, v] of Object.entries(VIDEOS)) (by[v] = by[v] || []).push(id);
  expect(Object.values(by).filter(l => l.length > 1).map(l => l.sort())).toEqual(expect.arrayContaining([['pullup-bw', 'weighted-pullup'], ['db-reverse-lunge', 'kb-reverse-lunge']]));
  expect(Object.values(by).filter(l => l.length > 1)).toHaveLength(2);
});

test('the video buttons, on the move and on its Tips, open the move\'s clip', async ({ page }) => {
  const t = Date.now() - 600000;
  await page.goto('/seed.html');
  await page.evaluate(r => {
    localStorage.clear();
    Object.keys(r).forEach(k => localStorage.setItem('forge_' + k, JSON.stringify(r[k])));
  }, { seenRelease: 'v9.99',
    settings: { bodyWeight: 190, bwSet: true, workoutSize: 'light', weightUnit: 'lbs', sizeShift: 33, restPreset: 'short', program: { id: 'ph-ppl' } },
    activeWorkout: { dayId: 'push-a', workoutPhase: 'exercise', currentExerciseIndex: 0, currentSetIndex: 0, skippedExercises: [], workoutStartTime: t,
      activeWorkoutLog: { dayId: 'push-a', slotId: 'push-a', size: 'light', rest: 'short', date: new Date(t).toISOString(),
        exercises: [{ id: 'bb-flat-bench', name: 'Barbell Flat Bench Press', target: '5', completed: false, sets: [] }] } } });
  await page.goto('/index.html');
  await expect(page.locator('#splash')).toHaveCount(0, { timeout: 10000 });
  await page.locator('.resume-card').click();
  await expect(page.locator('.exercise-name')).toHaveText('Barbell Flat Bench Press');
  await page.evaluate(() => { window.opened = []; window.open = u => { window.opened.push(u); }; });
  await page.locator('.action-btn[onclick*="window.open"]').click();
  await page.evaluate(() => FORGE.showInfo());
  await page.locator('.info-panel-video-btn').click();
  const clip = 'https://www.youtube.com/watch?v=' + VIDEOS['bb-flat-bench'];
  expect(await page.evaluate(() => window.opened)).toEqual([clip, clip]);
});

test('What\'s new says it, with no channel names', async ({ page }) => {
  await page.goto('/seed.html');
  await page.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('forge_seenRelease', JSON.stringify('v0.61.9'));
    localStorage.setItem('forge_settings', JSON.stringify({ bodyWeight: 190, bwSet: true, program: { id: 'ph-ppl' } }));
  });
  await page.goto('/index.html');
  const card = page.locator('#release-overlay');
  await expect(card).toContainText('v0.61.10', { timeout: 15000 });
  await expect(card).toContainText('New demo videos');
  expect(await card.textContent()).not.toMatch(/Nuffield|Live Lean|OPEX|\u2014/);
});
