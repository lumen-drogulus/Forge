// One layout, two coats of paint: reads a screen in both views and holds them
// against each other. First written for v0.65, shared so a new screen can use it.
const { expect } = require('@playwright/test');

const wear = (page, v) => page.evaluate(v => {
  const r = document.documentElement;
  if (v === 'ez') r.setAttribute('data-view', 'ez'); else r.removeAttribute('data-view');
  return Promise.all([...document.fonts].map(f => f.load().catch(() => 0))).then(() => new Promise(d => requestAnimationFrame(() => requestAnimationFrame(d))));
}, v);

// What a person sees: for every two neighbours, is the next one beside or below?
// Which parts show, and which text is cut off or outside its button.
function measure() {
  const rel = {}, cut = {}, shown = {};
  const vis = e => { const s = getComputedStyle(e); if (s.display === 'none' || s.visibility === 'hidden') return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
  const at = e => { const p = []; while (e && e !== document.body) { p.unshift(e.tagName + (e.parentElement ? [...e.parentElement.children].indexOf(e) : 0)); e = e.parentElement; } return p.join('/'); };
  for (const root of [document.getElementById('app'), ...document.querySelectorAll('.info-panel.open, .release-overlay, #tour')]) {
    for (const e of [root, ...root.querySelectorAll('*')]) {
      if (e.closest('svg, .app-bg, .scroll-cue') || !vis(e)) continue;
      const k = at(e), s = getComputedStyle(e);
      shown[k] = e.className;
      const ch = [...e.children].filter(c => vis(c) && !c.closest('.app-bg, .scroll-cue'));
      if (s.flexWrap !== 'wrap') for (let i = 1; i < ch.length; i++) {
        const a = ch[i - 1].getBoundingClientRect(), b = ch[i].getBoundingClientRect();
        rel[k + '>' + at(ch[i]).split('/').pop() + ' ' + ch[i].className] = b.left >= a.right - 3 && Math.min(a.bottom, b.bottom) > Math.max(a.top, b.top) ? 'beside' : b.top >= a.bottom - 3 ? 'below' : 'over';
      }
      if (![...e.childNodes].some(n => n.nodeType === 3 && n.data.trim())) continue;
      const t = e.textContent.trim().slice(0, 40), g = document.createRange(); g.selectNodeContents(e);
      const r = g.getBoundingClientRect(), box = e.closest('button, .wk-day, .cal-day, .set-indicator, .stat-card');
      if (s.overflowX === 'hidden' && e.scrollWidth > e.clientWidth + 1) cut[k] = t;
      if (r.right > innerWidth + 1) cut[k] = 'off the screen: ' + t;
      if (box) { const q = box.getBoundingClientRect(); if (r.right > q.right + 1 || r.left < q.left - 1 || r.bottom > q.bottom + 2) cut[k] = 'outside its box: ' + t; }
    }
  }
  return { rel, cut, shown };
}
async function same(page, name) {
  await wear(page, 'classic');
  const c = await page.evaluate(measure);
  await wear(page, 'ez');
  const e = await page.evaluate(measure);
  expect(e.shown, name + ': the same parts show').toEqual(c.shown);
  expect(e.rel, name + ': in the same places').toEqual(c.rel);
  expect(Object.entries(e.cut).filter(([k]) => !c.cut[k]).map(x => x[1]), name + ': nothing cut that Classic shows whole').toEqual([]);
}

module.exports = { wear, measure, same };
