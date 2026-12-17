// usage: node vshoot.js '[["id@front", t, paused?], ...]' out_prefix   (mounts any id, alt views included)
const { chromium } = require('playwright');
const fs = require('fs'), D = __dirname + '/../dist/';
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 420, height: 900 }, deviceScaleFactor: 2 });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  const css = ':root{--acc:#22C3E6;--rule:#23262B;--border:#2B2F35;--border-light:#3a3f46;--text-faint:#6b7178;--radius:2px;--font-mono:monospace}body{background:#0E0F11;margin:0;padding:10px}';
  await p.setContent(`<!doctype html><html><head><style>${css}${fs.readFileSync(D + 'css/figures.css', 'utf8')}</style></head><body><div id=s style="width:380px"></div><script>${fs.readFileSync(D + 'js/figures.js', 'utf8')}</script><script>${fs.readFileSync(D + 'js/moves.js', 'utf8')}</script></body></html>`);
  const shots = JSON.parse(process.argv[2]), out = process.argv[3] || 'v';
  fs.mkdirSync(__dirname + '/../shots', { recursive: true });
  let i = 0;
  for (const [id, t, paused] of shots) {
    const ok = await p.evaluate(([id, t, paused]) => {
      const s = document.getElementById('s'); window.ForgeFigures.stopAll(); s.innerHTML = '';
      const c = window.ForgeFigures.mount(s, id, { code: 'XX' }); if (!c) return false;
      c.playing = !paused; c.time = t; c.draw(); c.stop(); return true;
    }, [id, t, !!paused]);
    if (!ok) { errs.push('missing ' + id); continue; }
    await (await p.$('#s .ffig-box')).screenshot({ path: `${__dirname}/../shots/${out}${i++}.png` });
  }
  console.log('errors:', JSON.stringify(errs));
  await b.close();
})();
