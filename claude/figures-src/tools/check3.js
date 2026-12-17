// contact + smoothness checks for 3D figures
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage();
  await p.setContent('<body>' + require('fs').readFileSync(__dirname + '/../dist/gallery.html', 'utf8') + '</body>');
  const ids = JSON.parse(process.argv[2]);
  const r = await p.evaluate((ids) => {
    const res = {};
    for (const id of ids) {
      const c = [...window.ForgeFigures._live].find(c => c.fig.id === id); c.visible = false; c.playing = true;
      const tot = (c.fig.seq || c.fig.seqLabels).reduce((s, q) => s + q.dur, 0);
      const names = ['gripR', 'heelR', 'wristR', 'wristL', 'ankleR', 'ankleL', 'toeR', 'toeL', 'elbowR', 'elbowL', 'kneeR', 'kneeL', 'head', 'shoulder', 'pelvis'];
      const range = {}; let prev = null, prevV = null, maxAcc = 0, at = 0, who = '';
      for (let i = 0; i <= Math.round(tot * 120); i++) {
        c.time = i / 120; c.draw(); const J = c.lastJ;
        for (const n of names) { const v = J[n]; if (!v) continue; range[n] = range[n] || [v.slice(), v.slice()]; for (let k = 0; k < 3; k++) { range[n][0][k] = Math.min(range[n][0][k], v[k]); range[n][1][k] = Math.max(range[n][1][k], v[k]); } }
        const pts = names.map(n => J[n]);
        if (prev) { const v = pts.map((q, j) => q.map((x, k) => x - prev[j][k])); if (prevV) v.forEach((q, j) => { const a = Math.hypot(...q.map((x, k) => x - prevV[j][k])); if (a > maxAcc) { maxAcc = a; at = c.time; who = names[j]; } }); prevV = v; }
        prev = pts;
      }
      const spread = {}; for (const n in range) spread[n] = Math.max(...range[n][1].map((x, k) => x - range[n][0][k])).toFixed(2);
      res[id] = { spread, maxAccPerFrame: maxAcc.toFixed(3), at: at.toFixed(2), who };
    }
    return res;
  }, ids);
  console.log(JSON.stringify(r, null, 1)); await b.close();
})();
