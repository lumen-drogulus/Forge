const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, serviceWorkers: 'block' });
  const p = await ctx.newPage(); await p.route(/script\.google\.com/, r => r.abort());
  const errs = [];
  p.on('pageerror', e => errs.push('pageerror ' + e.message));
  p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|ERR_|net::/.test(m.text())) errs.push(m.text()); });
  await p.goto('http://localhost:8765/index.html');
  await p.waitForTimeout(800);
  const days = await p.evaluate(() => Object.keys(FORGE_DATA.workouts));
  const report = [];
  for (const d of days) {
    await p.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
    await p.goto('http://localhost:8765/index.html'); await p.waitForTimeout(400);
    const r = await p.evaluate(async d => {
      FORGE.pickDay(d); FORGE.setWorkoutSize('extended'); FORGE.startWorkout();
      const n = document.querySelectorAll('[onclick^="FORGE.goToExercise"]').length;
      const out = [];
      const wait = ms => new Promise(r => setTimeout(r, ms));
      for (let i = 0; i < 20; i++) {
        try { FORGE.goToExercise(i); } catch (e) { break; }
        FORGE.showInfo(); await wait(60);
        const panel = document.getElementById('info-panel');
        const svg = panel.querySelector('svg.ffig'), img = panel.querySelector('img.info-panel-image');
        const tone = ['power', 'hypertrophy', 'calisthenics', 'core', 'kettlebell'].find(t => panel.classList.contains(t));
        const title = panel.querySelector('.info-panel-title').textContent;
        const live = window.ForgeFigures._live.size;
        out.push(`${title} | ${svg ? 'FIG' : img ? 'IMG' : 'NONE'} | ${tone} | live=${live} | ${svg ? svg.querySelector('text.chrome').textContent : ''}`);
        FORGE.dismissPanel(); await wait(30);
      }
      return { n, out, after: window.ForgeFigures._live.size };
    }, d);
    report.push('== ' + d + ' (' + r.out.length + ')', ...r.out, 'live after close: ' + r.after);
  }
  // screenshot: one open Tips panel
  await p.evaluate(() => { localStorage.clear(); });
  await p.goto('http://localhost:8765/index.html'); await p.waitForTimeout(400);
  await p.evaluate(() => { FORGE.pickDay(Object.keys(FORGE_DATA.workouts)[1]); FORGE.setWorkoutSize('extended'); FORGE.startWorkout(); FORGE.goToExercise(0); FORGE.showInfo(); });
  await p.waitForTimeout(4500); await p.screenshot({ path: __dirname + '/../shots/app/tips1.png' });
  await p.evaluate(() => { const el = document.getElementById('info-panel'); el.scrollTop = 400; });
  await p.waitForTimeout(300); await p.screenshot({ path: __dirname + '/../shots/app/tips2.png' });
  console.log(report.join('\n'));
  console.log('ERRORS', JSON.stringify(errs.slice(0, 10)), 'width', await p.evaluate(() => document.documentElement.scrollWidth));
  await b.close();
})();
