// compare every figure's rendered SVG between two gallery builds at several times
const { chromium } = require('playwright');
const fs = require('fs');
(async () => {
  const b = await chromium.launch();
  const dump = async f => {
    const p = await b.newPage();
    await p.setContent('<body>' + fs.readFileSync(f, 'utf8') + '</body>');
    const r = await p.evaluate(() => {
      const o = {};
      for (const c of window.ForgeFigures._live) {
        c.visible = false; const tot = (c.fig.seq || c.fig.seqLabels).reduce((s, q) => s + q.dur, 0);
        const parts = [];
        for (let i = 0; i < 12; i++) { c.time = tot * i / 12; c.playing = true; c.draw(); parts.push(c.box.querySelector(".world").innerHTML + c.box.querySelector(".labels").innerHTML); }
        c.playing = false; c.draw(); parts.push(c.box.querySelector(".world").innerHTML);
        o[c.fig.id] = parts.join('|').replace(/ff\d+/g, 'U');
      }
      return o;
    });
    await p.close(); return r;
  };
  const A = await dump(process.argv[2]), B = await dump(process.argv[3]);
  const diff = Object.keys(A).filter(k => A[k] !== B[k]);
  console.log('figures', Object.keys(A).length, 'only in new', Object.keys(B).filter(k => !(k in A)).length, 'changed', JSON.stringify(diff));
  await b.close();
})();
