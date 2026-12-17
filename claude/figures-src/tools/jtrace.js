// usage: node jtrace.js id joint t0 t1 step  -> joint position per frame + per-frame jump
const { chromium } = require('playwright'); const fs = require('fs'), D = __dirname + '/../dist/';
(async () => {
  const b = await chromium.launch(); const p = await b.newPage();
  await p.setContent(`<div id=s></div><script>${fs.readFileSync(D + 'js/figures.js', 'utf8')}</script><script>${fs.readFileSync(D + 'js/moves.js', 'utf8')}</script>`);
  const [id, jn, t0, t1, st] = process.argv.slice(2);
  const r = await p.evaluate(([id, jn, t0, t1, st]) => {
    const F = window.ForgeFigures, s = document.getElementById('s'); const c = F.mount(s, id); c.visible = false; c.playing = true;
    const out = []; let prev = null;
    for (let t = +t0; t <= +t1 + 1e-9; t += +st) { c.time = t; c.draw(); const v = c.lastJ[jn]; out.push(`${t.toFixed(3)} ${v.map(x => x.toFixed(1)).join(' ')} ${prev ? Math.hypot(...v.map((x, k) => x - prev[k])).toFixed(2) : ''}`); prev = v; }
    return out.join('\n');
  }, [id, jn, t0, t1, st]);
  console.log(r); await b.close();
})();
