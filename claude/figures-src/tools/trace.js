// trace joints of one figure over a time window: node trace.js id t0 t1 joint[,joint]
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage();
  await p.setContent('<body>' + require('fs').readFileSync(__dirname + '/../dist/gallery.html', 'utf8') + '</body>');
  const [id, t0, t1, js] = process.argv.slice(2);
  const r = await p.evaluate(([id, t0, t1, js]) => {
    const c = [...window.ForgeFigures._live].find(c => c.fig.id === id); c.visible = false; c.playing = true;
    const out = [];
    for (let t = +t0; t <= +t1 + 1e-9; t += 1 / 60) { c.time = t; c.draw(); const J = c.lastJ; out.push(t.toFixed(3) + ' ' + js.split(',').map(n => J[n].map(x => x.toFixed(1)).join(',')).join(' | ')); }
    return out;
  }, [id, t0, t1, js]);
  console.log(r.join('\n')); await b.close();
})();
