// report depth-order swaps between overlapping parts across one full loop
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage();
  await p.setContent('<body>' + require('fs').readFileSync(__dirname + '/../dist/gallery.html', 'utf8') + '</body>');
  const ids = JSON.parse(process.argv[2]);
  const r = await p.evaluate((ids) => {
    const out = {};
    for (const id of ids) {
      const c = [...window.ForgeFigures._live].find(c => c.fig.id === id); c.visible = false; c.playing = true;
      const tot = (c.fig.seq || c.fig.seqLabels).reduce((s, q) => s + q.dur, 0);
      let prev = null; const swaps = [];
      for (let i = 0; i <= Math.round(tot * 60); i++) {
        c.time = i / 60; c.draw(); const o = c.lastJ._order;
        if (prev && prev.join() !== o.join()) {
          const moved = o.filter((t, k) => prev[k] !== t);
          swaps.push(c.time.toFixed(2) + ': ' + moved.join(' '));
        }
        prev = o;
      }
      out[id] = swaps;
    }
    return out;
  }, ids);
  console.log(JSON.stringify(r, null, 1)); await b.close();
})();
