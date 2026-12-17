// usage: node jdist.js id jointA jointB t0 t1 step -> distance per frame
const { chromium } = require('playwright'); const fs = require('fs'), D = __dirname + '/../dist/';
(async () => {
  const b = await chromium.launch(); const p = await b.newPage();
  await p.setContent(`<div id=s></div><script>${fs.readFileSync(D + 'js/figures.js', 'utf8')}</script><script>${fs.readFileSync(D + 'js/moves.js', 'utf8')}</script>`);
  const [id, a, bb, t0, t1, st] = process.argv.slice(2);
  console.log(await p.evaluate(([id, a, bb, t0, t1, st]) => {
    const F = window.ForgeFigures, s = document.getElementById('s'); const c = F.mount(s, id); c.visible = false; c.playing = true;
    const o = []; for (let t = +t0; t <= +t1 + 1e-9; t += +st) { c.time = t; c.draw(); const J = c.lastJ; o.push(t.toFixed(2) + ' ' + Math.hypot(...J[a].map((x, k) => x - J[bb][k])).toFixed(2)); } return o.join(' | ');
  }, [id, a, bb, t0, t1, st])); await b.close();
})();
