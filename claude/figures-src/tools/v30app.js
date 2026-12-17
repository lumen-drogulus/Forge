// v0.30 app checks: Tips sheet attachment row, angle chip switches without pausing, chip remembered, width
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, serviceWorkers: 'block' });
  const p = await ctx.newPage(); await p.route(/script\.google\.com/, r => r.abort());
  const errs = []; p.on('pageerror', e => errs.push('pageerror ' + e.message));
  await p.goto('http://localhost:8765/index.html'); await p.waitForTimeout(600);
  const open = async (day, exId) => p.evaluate(async ([day, exId]) => {
    localStorage.setItem('forge_seenRelease', '"v0.30"');
    FORGE.pickDay(day); FORGE.setWorkoutSize('extended'); FORGE.startWorkout();
    const w = FORGE_DATA.workouts[day].exercises.filter(e => e.tier <= 3);
    const i = w.findIndex(e => e.id === exId); FORGE.goToExercise(i); FORGE.showInfo();
    await new Promise(r => setTimeout(r, 120));
    const panel = document.getElementById('info-panel');
    return { title: panel.querySelector('.info-panel-title').textContent, att: (panel.querySelector('.info-attach-name') || {}).textContent || '', chip: [...panel.querySelectorAll('.ffig-views button')].map(b => b.textContent + (b.getAttribute('aria-pressed') === 'true' ? '*' : '')).join(' ') };
  }, [day, exId]);
  const out = [];
  for (const [d, id] of [['pull-b', 'face-pulls'], ['push-b', 'tricep-pushdown'], ['pull-b', 'seated-cable-row'], ['push-b', 'cable-flyes'], ['pull-b', 'wide-lat-pulldown'], ['push-a', 'bb-flat-bench'], ['legs-a', 'bb-back-squat'], ['legs-a', 'leg-press'], ['pull-a', 'weighted-pullup']]) {
    await p.evaluate(() => { try { FORGE.dismissPanel(); } catch (e) {} localStorage.removeItem('forge_activeWorkout'); });
    await p.goto('http://localhost:8765/index.html'); await p.waitForTimeout(300);
    out.push(JSON.stringify(await open(d, id)));
    if (id === 'face-pulls') await p.screenshot({ path: __dirname + '/../shots/app/attach.png' });
    if (id === 'bb-flat-bench') {
      const r = await p.evaluate(async () => {
        const c = [...window.ForgeFigures._live][0], before = c.playing;
        document.querySelector('.ffig-views button[data-i="1"]').click(); await new Promise(r => setTimeout(r, 300));
        return { before, after: c.playing, active: c.fig.id, pressed: document.querySelector('.ffig-views button[aria-pressed="true"]').textContent };
      });
      out.push('switch ' + JSON.stringify(r));
      await p.screenshot({ path: __dirname + '/../shots/app/spotter.png' });
      await p.evaluate(() => FORGE.dismissPanel()); await p.waitForTimeout(400);
      await p.evaluate(() => FORGE.showInfo()); await p.waitForTimeout(200);
      out.push('reopen ' + await p.evaluate(() => document.querySelector('.ffig-views button[aria-pressed="true"]').textContent + ' ' + [...window.ForgeFigures._live][0].fig.id));
    }
  }
  out.push('width ' + await p.evaluate(() => document.documentElement.scrollWidth));
  console.log(out.join('\n')); console.log('ERRORS', JSON.stringify(errs));
  await b.close();
})();
