// contact spread, smoothness and draw-order swaps for any figure id, alt views included
const { chromium } = require('playwright'); const fs = require('fs'), D = __dirname + '/../dist/';
(async () => {
  const b = await chromium.launch(); const p = await b.newPage();
  await p.setContent(`<div id=s></div><script>${fs.readFileSync(D + 'js/figures.js', 'utf8')}</script><script>${fs.readFileSync(D + 'js/moves.js', 'utf8')}</script>`);
  const r = await p.evaluate(ids => ids.map(id => {
    const F = window.ForgeFigures, s = document.getElementById('s'); F.stopAll(); s.innerHTML = '';
    const c = F.mount(s, id); c.visible = false; c.playing = true;
    const tot = c.fig.seq.reduce((a, q) => a + q.dur, 0);
    const names = ['gripR', 'gripL', 'wristR', 'wristL', 'ankleR', 'ankleL', 'toeR', 'toeL', 'heelR', 'heelL', 'elbowR', 'elbowL', 'kneeR', 'kneeL', 'head', 'shoulder', 'pelvis'];
    const range = {}; let prev = null, prevV = null, maxAcc = 0, who = '', at = 0, prevO = null, swaps = 0, sw = [];
    for (let i = 0; i <= Math.round(tot * 120); i++) {
      c.time = i / 120; c.draw(); const J = c.lastJ;
      for (const n of names) { const v = J[n]; if (!v) continue; range[n] = range[n] || [v.slice(), v.slice()]; for (let k = 0; k < 3; k++) { range[n][0][k] = Math.min(range[n][0][k], v[k]); range[n][1][k] = Math.max(range[n][1][k], v[k]); } }
      const pts = names.map(n => J[n]);
      if (prev) { const v = pts.map((q, j) => q.map((x, k) => x - prev[j][k])); if (prevV) v.forEach((q, j) => { const a = Math.hypot(...q.map((x, k) => x - prevV[j][k])); if (a > maxAcc) { maxAcc = a; who = names[j]; at = c.time; } }); prevV = v; }
      prev = pts;
      const o = (J._order || []).join(); if (prevO && o !== prevO) { swaps++; if (sw.length < 3) sw.push(c.time.toFixed(2)); } prevO = o;
    }
    const still = names.filter(n => range[n] && Math.max(...range[n][1].map((x, k) => x - range[n][0][k])) < 0.01);
    return `${id.padEnd(30)} maxAcc ${maxAcc.toFixed(3)} (${who} @${at.toFixed(2)})  swaps ${swaps} ${sw.join(',')}  fixed: ${still.join(' ')}`;
  }), JSON.parse(process.argv[2]));
  console.log(r.join('\n')); await b.close();
})();
