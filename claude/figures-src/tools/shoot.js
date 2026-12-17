// usage: node shoot.js '[["id", t, paused?], ...]' out_prefix
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 420, height: 900 }, deviceScaleFactor: 2 });
  const errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/ERR_TUNNEL|Failed to load resource/.test(m.text())) errs.push(m.text()); });
  const html = require('fs').readFileSync(__dirname + '/../dist/gallery.html', 'utf8');
  await p.setContent('<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body>' + html + '</body></html>', { waitUntil: 'load' }).catch(e => errs.push(String(e)));
  await p.waitForTimeout(300);
  const shots = JSON.parse(process.argv[2]);
  const out = process.argv[3] || 's';
  let i = 0;
  for (const [id, t, paused] of shots) {
    const ok = await p.evaluate(([id, t, paused]) => {
      const cs = [...window.ForgeFigures._live]; cs.forEach(c => c.visible = false);
      const c = cs.find(c => c.fig.id === id); if (!c) return false;
      c.playing = !paused; c.time = t; c.draw(); c.box.scrollIntoView(); return true;
    }, [id, t, !!paused]);
    if (!ok) { errs.push('missing ' + id); continue; }
    const box = await p.evaluateHandle((id) => [...window.ForgeFigures._live].find(c => c.fig.id === id).box, id);
    await box.asElement().screenshot({ path: `${__dirname}/../shots/${out}${i++}.png` });
  }
  console.log('errors:', JSON.stringify(errs));
  await b.close();
})();
