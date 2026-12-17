const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const p = await ctx.newPage(); const errs = [];
  await p.route(/script\.google\.com/, r => r.abort());
  p.on('pageerror', e => errs.push(e.message));
  const U = 'http://localhost:8766/index.html';
  const shown = () => p.evaluate(() => !!document.getElementById('release-overlay'));
  // 1. fresh install: no data -> no notice, release stamped
  await p.goto(U); await p.evaluate(() => localStorage.clear()); await p.goto(U); await p.waitForTimeout(2600);
  const fresh = { shown: await shown(), stamp: await p.evaluate(() => localStorage.getItem('forge_seenRelease')) };
  // 2. existing user: data, no stamp -> notice; backdrop tap does nothing; button closes and stamps
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('forge_settings', JSON.stringify({ bodyWeight: 185 })); localStorage.setItem('forge_logs', JSON.stringify({})); });
  await p.goto(U); await p.waitForTimeout(1500); const early = await shown();
  await p.waitForTimeout(1200); const s2 = await shown();
  await p.screenshot({ path: __dirname + '/../shots/app/release.png' });
  await p.mouse.click(20, 20); await p.waitForTimeout(300); const afterBackdrop = await shown();
  await p.click('#release-ack'); await p.waitForTimeout(400);
  const afterAck = { shown: await shown(), stamp: await p.evaluate(() => localStorage.getItem('forge_seenRelease')) };
  // 3. reopen: not shown again
  await p.goto(U); await p.waitForTimeout(2600); const reopen = await shown();
  // 4. old stamp -> shown again
  await p.evaluate(() => localStorage.setItem('forge_seenRelease', JSON.stringify('v0.25'))); await p.goto(U); await p.waitForTimeout(2600); const oldStamp = await shown();
  const width = await p.evaluate(() => document.documentElement.scrollWidth);
  console.log(JSON.stringify({ fresh, earlyDuringSplash: early, existing: s2, afterBackdrop, afterAck, reopen, oldStamp, width, errs }));
  await b.close();
})();
