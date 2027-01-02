// Walks the whole tour once per size and look, a picture at every stop.
const { chromium } = require('@playwright/test');
const B = 'http://localhost:4173';
const out = (name, buf) => { const b = buf.toString('base64'); for (let i = 0; i * 6000 < b.length; i++) console.log(`IMG|${name}|${i}|${b.slice(i * 6000, (i + 1) * 6000)}`); };
const OWN = { settings: { bodyWeight: 190, bwSet: true, workoutSize: 'normal', weightUnit: 'lbs', sizeShift: 33, restPreset: 'short', program: { id: 'ph-ppl' } } };
const LOOKS = [['classic', 'dark'], ['classic', 'light'], ['ez', 'dark'], ['ez', 'light']];
const SIZES = [[411, 860], [390, 844], [360, 740], [320, 568]].filter(x => !process.env.W || x[0] === +process.env.W);
const measure = () => {
  const r = e => e.getBoundingClientRect(), bad = [], strip = document.getElementById('tour'), ring = document.querySelector('.tour-ring');
  const s = strip && r(strip), g = ring && r(ring);
  const say = document.getElementById('tour-say');
  if (say) { const k = document.createRange(); k.selectNodeContents(say); bad.push('lines ' + Math.round(r(k.getBoundingClientRect ? say : say).height / parseFloat(getComputedStyle(say).lineHeight)) + ' strip ' + Math.round(s.height)); }
  if (g) {
    const top = document.elementFromPoint(g.left + g.width / 2, g.top + g.height / 2);
    if (!top || !(ring.contains(top) || top.contains(ring))) bad.push('RING COVERED by ' + (top && (top.id || top.className)));
    if (g.top < (ring.closest('#tour') ? 0 : s.bottom) - 1 || g.bottom > innerHeight + 1) bad.push(`RING OFF ${Math.round(g.top)}-${Math.round(g.bottom)} of ${innerHeight}, strip ${Math.round(s.bottom)}`);
    const a = getComputedStyle(ring, '::after'); bad.push('glow ' + Math.round(innerHeight - document.querySelector('.bottom-nav').offsetHeight - g.bottom) + ' above tabs ' + a.animationName + ' r' + a.borderRadius);
  }
  for (const m of document.querySelectorAll('.tour-mark')) { const q = r(m), low = Math.min(innerHeight, r(document.getElementById('main-content')).bottom); bad.push(`mark ${(m.id || m.className).slice(0, 20)} ${Math.round(q.top)}-${Math.round(q.bottom)} of ${Math.round(s.bottom)}-${Math.round(low)}` + (q.top < s.bottom - 1 || q.bottom > low + 1 ? ' MARK OFF' : '')); }
  { const v = document.querySelector('#main-content .save-set-btn'), m = document.querySelector('#main-content .tour-mark'); if (v && m && getComputedStyle(v).position === 'sticky' && r(m).bottom > r(v).top + 1 && r(v).top < innerHeight - 60) bad.push('MARK OFF under Save ' + Math.round(r(m).bottom) + ' ' + Math.round(r(v).top)); }
  const save = document.querySelector('#main-content .save-set-btn'), reps = document.querySelector('.reps-row');
  if (save && s && !document.querySelector('.info-panel.open')) { const q = r(save); bad.push(`save ${Math.round(q.top)}-${Math.round(q.bottom)}${reps ? ' reps ' + Math.round(r(reps).bottom) : ''}`); }
  const card = document.querySelector('.release-overlay .release-card'); if (card) { const q = r(card); bad.push(`card ${Math.round(q.top)}-${Math.round(q.bottom)} scroll ${card.scrollHeight}/${card.clientHeight}`); if (s && q.top < s.bottom) bad.push('CARD UNDER STRIP'); }
  const panel = document.querySelector('.info-panel.open'); if (panel && s) { const q = r(panel); if (q.top < s.bottom - 1) bad.push('SHEET UNDER STRIP ' + Math.round(q.top)); }
  for (const e of document.querySelectorAll('#tour *, .release-card *, .sample-line *')) { const q = r(e); if (q.width && (q.right > innerWidth + 1 || q.left < -1)) bad.push('OFF ' + e.className + ' ' + e.textContent.trim().slice(0, 20)); const b = e.closest('button'); if (b && q.width && (q.right > r(b).right + 1 || q.left < r(b).left - 1)) bad.push('BOX ' + e.textContent.trim().slice(0, 24)); }
  return [...new Set(bad)].join('; ');
};
(async () => {
  const br = await chromium.launch(), pics = {};
  const walk = async (w, h, view, theme, own) => {
    const ctx = await br.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1.25, isMobile: true, hasTouch: true }), page = await ctx.newPage();
    page.on('pageerror', e => console.log('PAGEERROR', e.message));
    const shot = async (name, wait = 450) => {
      await page.addStyleTag({ content: '.tour-ring::after{animation:none!important}' }).catch(() => {});
      await page.evaluate(() => Promise.all([...document.fonts].map(f => f.load().catch(() => 0))));
      await page.waitForTimeout(wait);
      console.log(`MEAS| ${name} ${w} ${view} ${theme} ${await page.evaluate(measure)}`);
      (pics[`${name}-${w}`] = pics[`${name}-${w}`] || {})[view + theme] = await page.screenshot({ type: 'png' });
    };
    try {
      await page.goto(B + '/seed.html');
      await page.evaluate(([o, v, t]) => { const s = Object.assign({ workoutSize: 'normal', weightUnit: 'lbs', sizeShift: 33, restPreset: 'recommended' }, o ? o.settings : {}, { view: v, theme: t }); localStorage.setItem('forge_settings', JSON.stringify(s)); if (o) localStorage.setItem('forge_seenRelease', '"v0.72"'); }, [own ? OWN : null, view, theme]);
      await page.goto(B + '/index.html');
      await page.waitForSelector(own ? '#release-tour' : '#offer-overlay'); await page.waitForTimeout(700); await shot(own ? 'z1-whatsnew' : '00-offer');
      if (own) { await page.click('#release-tour'); await page.waitForSelector('#tour'); for (let i = 0; i < 30 && !(await page.$('#turn-overlay')); i++) { await page.click('#tour-next'); await page.waitForTimeout(340); } await shot('z2-turn'); await page.click('#turn-stay'); await shot('z3-stay'); await page.click('.nav-item[data-tab=settings]'); await shot('z4-settings'); return; }
      const next = async () => { await page.waitForTimeout(320); await page.click('#tour-next'); };
      await page.click('#offer-yes'); await page.waitForSelector('#tour'); await shot('01-home', 900);
      await next(); await shot('02-week', 700);
      await next(); await shot('03-start', 700);
      await page.click('#home-dock .start-btn'); await shot('04-size', 900);
      await page.click('.start-confirm'); await shot('05-offer', 900);
      await page.click('#coach-yes'); await shot('06-tips', 700);
      await page.click('.exercise-actions button'); await shot('07-tipsopen', 1400);
      await next(); await shot('08-load', 800);
      await next(); await shot('09-plates', 700);
      await page.click('.exercise-actions .tour-ring'); await shot('10-platesopen', 900);
      await next(); await shot('11-save', 900);
      await page.click('#main-content .save-set-btn'); await page.waitForTimeout(600); await page.waitForSelector('#pr-overlay.active', { state: 'hidden', timeout: 9000 }); await shot('12-rest', 900);
      await next(); await shot('13-add', 700);
      await page.click('.add-set-btn'); await shot('13b-fix', 800);
      await next(); await shot('14-trend', 800);
      await page.click('.stat-tap'); await shot('15-trendopen', 900);
      await next(); await shot('16-note', 900);
      await next(); await shot('17-list', 700);
      await page.click('.back-btn'); await shot('18-listopen', 800);
      await page.click('.wo-item.tour-ring'); await shot('19-swap', 800);
      await page.click('#swap-btn'); await shot('20-swaplist', 900);
      await page.click('.swap-row:not(.taken)'); await shot('21-justtoday', 900);
      await page.click('#swap-today'); await shot('22-swapped', 1100);
      await page.click('.nav-item[data-tab=prs]'); await shot('23-prs', 900);
      await next(); await shot('24-settab', 700);
      await page.click('.nav-item[data-tab=settings]'); await shot('25-backup', 900);
      await next(); await page.waitForSelector('#turn-overlay'); await shot('27-turn', 700);
    } catch (e) { console.log('SHOTFAIL', w, view, theme, own, e.message.split('\n')[0]); } finally { await ctx.close(); }
  };
  const jobs = SIZES.flatMap(([w, h]) => LOOKS.flatMap(([v, t]) => [0, 1].map(o => () => walk(w, h, v, t, o))));
  let k = 0;
  await Promise.all([0, 1, 2, 3].map(async () => { while (k < jobs.length) await jobs[k++](); }));
  for (const [name, p] of Object.entries(pics)) {
    const w = +name.split('-').pop(), pg = await br.newPage({ viewport: { width: 4 * (w + 10), height: 400 } });
    await pg.setContent(`<body style="margin:0;display:flex;gap:10px;align-items:flex-start;background:#f0f">${LOOKS.map(l => p[l.join('')]).filter(Boolean).map(b => `<img style="width:${w}px" src="data:image/png;base64,${b.toString('base64')}">`).join('')}`);
    out(name + '.jpg', await pg.screenshot({ type: 'jpeg', quality: 72, fullPage: true })); await pg.close();
  }
  await br.close(); process.exit(0);
})();
