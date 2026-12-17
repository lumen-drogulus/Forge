// v0.26 app test: warm-up rows open figures, exercise Tips still work, rest alert booking, renames, PR names
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const p = await ctx.newPage();
  const errs = [], google = [];
  await p.route(/script\.google\.com|docs\.google\.com/, r => { google.push(r.request().url()); r.abort(); });
  p.on('pageerror', e => errs.push('pageerror ' + e.message));
  p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|ERR_|net::/.test(m.text())) errs.push(m.text()); });
  await p.addInitScript(() => {
    window.__log = [];
    const C = OscillatorNode.prototype, s0 = C.start, st = C.stop;
    C.start = function (t) { __log.push({ ev: 'start', f: this.frequency.value, t: +(t - this.context.currentTime).toFixed(2) }); return s0.apply(this, arguments); };
    C.stop = function (t) { if (t === undefined) __log.push({ ev: 'cancel', f: this.frequency.value }); return st.apply(this, arguments); };
  });
  await p.goto('http://localhost:8765/index.html'); await p.waitForTimeout(2600);
  const days = await p.evaluate(() => Object.keys(FORGE_DATA.workouts));
  const lines = []; let bad = 0;
  for (const d of days) {
    await p.evaluate(() => { localStorage.clear(); });
    await p.goto('http://localhost:8765/index.html'); await p.waitForTimeout(500);
    const r = await p.evaluate(async d => {
      const wait = ms => new Promise(r => setTimeout(r, ms));
      FORGE.pickDay(d); FORGE.setWorkoutSize('normal'); FORGE.startWorkout(); await wait(50);
      FORGE.goToWarmup(); await wait(50);
      const rows = [...document.querySelectorAll('.warmup-movement.tappable')];
      const out = [];
      for (let i = 0; i < rows.length; i++) {
        rows[i].click(); await wait(80);
        const panel = document.getElementById('info-panel');
        const figs = panel.querySelectorAll('svg.ffig');
        const tone = ['power', 'hypertrophy', 'calisthenics', 'core'].find(t => panel.classList.contains(t));
        const m = FORGE_DATA.workouts[d].warmup.movements[i];
        const want = [].concat(m.fig).length;
        out.push({ ok: figs.length === want && panel.classList.contains('open') !== false, txt: `${panel.querySelector('.info-panel-title').textContent} | figs ${figs.length}/${want} | ${tone} | ${[...figs].map(s => s.querySelector('text.chrome').textContent).join(', ')}` });
        FORGE.dismissPanel(); await wait(40);
      }
      return { out, live: window.ForgeFigures._live.size, n: rows.length, total: FORGE_DATA.workouts[d].warmup.movements.length };
    }, d);
    lines.push(`== ${d}: ${r.n}/${r.total} rows, live after close ${r.live}`);
    for (const o of r.out) { lines.push('   ' + (o.ok ? '' : 'BAD ') + o.txt); if (!o.ok) bad++; }
    if (r.n !== r.total || r.live !== 0) bad++;
  }
  // screenshot: warm-up screen and one open sheet
  await p.evaluate(() => { localStorage.clear(); });
  await p.goto('http://localhost:8765/index.html'); await p.waitForTimeout(500);
  await p.evaluate(() => { FORGE.pickDay('legs-b'); FORGE.startWorkout(); FORGE.goToWarmup(); });
  await p.waitForTimeout(2600); await p.screenshot({ path: __dirname + '/../shots/app/warmup.png' });
  await p.evaluate(() => document.querySelectorAll('.warmup-movement.tappable')[0].click());
  await p.waitForTimeout(2500); await p.screenshot({ path: __dirname + '/../shots/app/wu-sheet.png' });
  const width = await p.evaluate(() => document.documentElement.scrollWidth);
  await p.evaluate(() => FORGE.dismissPanel());
  // names
  const names = await p.evaluate(() => { const o = []; for (const w of Object.values(FORGE_DATA.workouts)) for (const e of w.exercises) if (/dips-a|pullup/.test(e.id)) o.push(e.id + '=' + e.name); return [...new Set(o)]; });
  // PR tab shows the current name for an old record
  const prName = await p.evaluate(() => {
    localStorage.setItem('forge_prs', JSON.stringify({ 'weighted-dips-a': { name: 'Weighted Dips', mode: 'weight', weight: 105, entered: 80, weightMode: 'bw-minus', reps: 6, e1rm: 126, date: new Date().toISOString(), prVersion: 3 } }));
    FORGE.renderTab ? FORGE.renderTab('prs') : null;
    const btn = [...document.querySelectorAll('[onclick*="prs"], [data-tab="prs"]')][0]; if (btn) btn.click();
    return [...document.querySelectorAll('.pr-item-name')].map(e => e.textContent);
  });
  // rest alert booking
  await p.mouse.click(200, 400);
  const alert = await p.evaluate(async () => {
    const wait = ms => new Promise(r => setTimeout(r, ms));
    __log.splice(0); FORGE.toggleTimer(5); await wait(300);
    const booked = __log.splice(0).filter(x => x.ev === 'start').map(x => [x.f, x.t]);
    FORGE.toggleTimer(5); await wait(100);
    const cancelled = __log.splice(0).filter(x => x.ev === 'cancel').length;
    return { booked, cancelled };
  });
  const sw = await p.evaluate(async () => { await new Promise(r => setTimeout(r, 1500)); return caches.keys(); });
  console.log(lines.join('\n'));
  console.log('BAD', bad, 'width', width);
  console.log('names', JSON.stringify(names));
  console.log('pr tab', JSON.stringify(prName));
  console.log('alert', JSON.stringify(alert));
  console.log('caches', JSON.stringify(sw), 'google requests', google.length);
  console.log('ERRORS', JSON.stringify(errs.slice(0, 10)));
  await b.close();
})();
