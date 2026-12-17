// planted contacts: wrists with wrist:true and ankles must reach their spec target exactly
// (a target the limb can't reach leaves a gap). Reports the worst gap per figure.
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
      let worst = { gap: 0 };
      for (let i = 0; i <= Math.round(tot * 60); i++) {
        c.time = i / 60; c.draw(); const J = c.lastJ, sp = J._spec; if (!sp) continue;
        const arms = typeof sp.arms === 'function' ? null : sp.arms;
        for (const S of ['R', 'L']) {
          const lg = sp.legs[S]; if (lg && !lg.knee) { const g = Math.hypot(...J['ankle' + S].map((x, k) => x - lg.ankle[k])); if (g > worst.gap) worst = { gap: g, at: c.time.toFixed(2), j: 'ankle' + S }; }
        }
        if (J._armsSpec) for (const S of ['R', 'L']) { const a = J._armsSpec[S]; if (a.wrist) { const g = Math.hypot(...J['wrist' + S].map((x, k) => x - a.at[k])); if (g > worst.gap) worst = { gap: g, at: c.time.toFixed(2), j: 'wrist' + S }; } }
      }
      out[id] = { gap: worst.gap.toFixed(3), at: worst.at, j: worst.j };
    }
    return out;
  }, ids);
  console.log(JSON.stringify(r, null, 0)); await b.close();
})();
