// Is Save set whole? Every tap of the tour, every look and size; then a plain workout with an added set.
const { chromium } = require('@playwright/test');
const B = process.env.B, V = process.env.V;
const SIZES = [[320, 568], [360, 640], [360, 740], [375, 667], [390, 844], [411, 860], [430, 932]];
const at = p => p.evaluate(() => { const b = document.querySelector('#main-content > .save-set-btn'); if (!b || !/Save set/.test(b.textContent)) return null; const q = b.getBoundingClientRect(), t = document.getElementById('tour'), end = document.getElementById('bottom-nav').getBoundingClientRect().top; const hid = Math.round(Math.max(0, q.bottom - end)); return { hid: Math.min(hid, Math.round(q.height)), say: t ? document.getElementById('tour-say').textContent : '', up: t && q.top < t.getBoundingClientRect().bottom }; });
(async () => {
  const br = await chromium.launch(); let n = 0;
  for (const [w, h] of SIZES) for (const view of ['classic', 'ez']) for (const theme of ['dark', 'light']) {
    const c = await br.newContext({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true }), p = await c.newPage(), bad = [];
    try {
      await p.goto(B + '/seed.html'); await p.evaluate(([v, t]) => localStorage.setItem('forge_settings', JSON.stringify({ view: v, theme: t, workoutSize: 'normal', weightUnit: 'lbs', sizeShift: 33 })), [view, theme]);
      await p.goto(B + '/index.html'); await p.click('#offer-yes'); await p.waitForSelector('#tour');
      for (let i = 0; i < 60 && !(await p.$('#turn-overlay')); i++) { await p.waitForTimeout(650); if (await p.evaluate(() => document.getElementById('pr-overlay').classList.contains('active'))) continue; const r = await at(p); if (r) { n++; if (r.hid > 1 || r.up) bad.push(`"${r.say.slice(0, 30)}" ${r.hid} px hidden`); } const e = await p.$('.tour-ring'); if (e) await e.click({ timeout: 3000 }).catch(() => {}); }
      if (!(await p.$('#turn-overlay'))) bad.push('NEVER ENDED');
      // No tour: an added set in a plain workout, page at its top.
      await p.evaluate(() => { sessionStorage.clear(); localStorage.clear(); }); await p.goto(B + '/seed.html');
      await p.evaluate(([v, t]) => { localStorage.setItem('forge_settings', JSON.stringify({ view: v, theme: t, workoutSize: 'normal', weightUnit: 'lbs', sizeShift: 33, bodyWeight: 190, program: { id: 'ph-ppl' } })); localStorage.setItem('forge_seenRelease', '"v9.99"'); localStorage.setItem('forge_lastBackup', JSON.stringify(new Date().toISOString())); }, [view, theme]);
      await p.goto(B + '/index.html'); await p.waitForTimeout(3200);
      await p.evaluate(() => { FORGE.pickDay('legs-a'); FORGE.startWorkout(); FORGE.goToExercise(0); });
      for (let i = 0; i < 9 && !(await p.$('.add-set-btn')); i++) { await p.evaluate(() => { const o = document.querySelector('.coach-overlay'); if (o) o.remove(); const b = document.getElementById('weight-input'); if (b) b.value = 135; FORGE.saveSet(); document.getElementById('pr-overlay').classList.remove('active'); }); await p.waitForTimeout(250); }
      await p.evaluate(() => { FORGE.addSet(); document.getElementById('main-content').scrollTop = 0; }); await p.waitForTimeout(300);
      const r = await at(p); if (!r) bad.push('plain: no Save set'); else { n++; if (r.hid > 1) bad.push(`plain workout, added set: ${r.hid} px hidden`); }
    } catch (e) { bad.push('FAILED ' + e.message.split('\n')[0]); }
    console.log(`R| ${V} ${w}x${h} ${view} ${theme}: ${bad.join(' ; ') || 'whole everywhere'}`); await c.close();
  }
  console.log('R|', V, n, 'looks'); await br.close(); process.exit(0);
})();
