const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, serviceWorkers: 'block' });
  const p = await ctx.newPage(); await p.route(/script\.google\.com|googleapis|jsdelivr/, r => r.abort());
  for (const [day, id, view, name] of JSON.parse(process.argv[2])) {
    await p.goto('http://localhost:8765/index.html'); await p.evaluate(() => { localStorage.clear(); localStorage.setItem('forge_seenRelease', '"v0.30"'); });
    await p.goto('http://localhost:8765/index.html'); await p.waitForTimeout(2600);
    await p.evaluate(async ([day, id, view]) => {
      FORGE.pickDay(day); FORGE.setWorkoutSize('extended'); FORGE.startWorkout();
      const i = FORGE_DATA.workouts[day].exercises.findIndex(e => e.id === id); FORGE.goToExercise(i); FORGE.showInfo();
      await new Promise(r => setTimeout(r, 200));
      if (view) document.querySelector(`.ffig-views button[data-i="${view}"]`).click();
    }, [day, id, view]);
    await p.waitForTimeout(1200);
    await p.screenshot({ path: __dirname + '/../shots/app/' + name + '.png' });
  }
  await b.close();
})();
