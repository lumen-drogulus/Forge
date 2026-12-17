// prints the elbow angle from the ribs (floor plane) at the bottom of each listed figure: node flare.js '["id",...]' [t]
const { chromium } = require('playwright'); const fs = require('fs'), D = __dirname + '/../dist/';
(async () => {
  const b = await chromium.launch(); const p = await b.newPage();
  await p.setContent(`<div id=s></div><script>${fs.readFileSync(D + 'js/figures.js', 'utf8')}</script><script>${fs.readFileSync(D + 'js/moves.js', 'utf8')}</script>`);
  const r = await p.evaluate(([ids, t]) => ids.map(id => { const F = window.ForgeFigures, s = document.getElementById('s'); s.innerHTML = '';
    const c = F.mount(s, id); c.playing = false; c.time = t; c.draw(); const J = c.lastJ; c.stop();
    const f = S => { const u = [J['elbow'+S][0]-J['sh'+S][0], 0, J['elbow'+S][2]-J['sh'+S][2]], d = [-J.s[0], 0, -J.s[2]];
      const n = v => Math.hypot(...v); return Math.acos((u[0]*d[0]+u[2]*d[2]) / n(u) / n(d)) * 180 / Math.PI; };
    const w = Math.abs(J.wristR[2]-J.wristL[2]), sh = Math.abs(J.shR[2]-J.shL[2]);
    return id + ' flare R ' + f('R').toFixed(1) + ' L ' + f('L').toFixed(1) + ' hands ' + w.toFixed(1) + ' shoulders ' + sh.toFixed(1); }), [JSON.parse(process.argv[2]), +(process.argv[3] || 1.6)]);
  console.log(r.join('\n')); await b.close();
})();
