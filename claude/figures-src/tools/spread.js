// usage: node spread.js id '[["joint", t0, t1], ...]'  -> how far a planted joint wanders inside a time window
const { chromium } = require('playwright'); const fs = require('fs'), D = __dirname + '/../dist/';
(async () => {
  const b = await chromium.launch(); const p = await b.newPage();
  await p.setContent(`<div id=s></div><script>${fs.readFileSync(D + 'js/figures.js', 'utf8')}</script><script>${fs.readFileSync(D + 'js/moves.js', 'utf8')}</script>`);
  console.log(await p.evaluate(([id, win]) => {
    const F = window.ForgeFigures, s = document.getElementById('s'); const c = F.mount(s, id); c.visible = false; c.playing = true;
    return win.map(([jn, t0, t1]) => { let lo = null, hi = null;
      for (let t = t0; t <= t1 + 1e-9; t += 1 / 120) { c.time = t; c.draw(); const v = c.lastJ[jn]; lo = lo ? lo.map((x, k) => Math.min(x, v[k])) : v.slice(); hi = hi ? hi.map((x, k) => Math.max(x, v[k])) : v.slice(); }
      return `${jn} ${t0}-${t1}: spread ${Math.max(...hi.map((x, k) => x - lo[k])).toFixed(2)}`; }).join('\n');
  }, [process.argv[2], JSON.parse(process.argv[3])])); await b.close();
})();
