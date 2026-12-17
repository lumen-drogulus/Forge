const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.setContent('<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body>' + require('fs').readFileSync(__dirname + '/../dist/gallery.html', 'utf8') + '</body></html>');
  await p.waitForTimeout(800);
  console.log('scrollWidth', await p.evaluate(() => document.documentElement.scrollWidth), errs);
  await p.screenshot({ path: __dirname + '/../shots/top.png' });
  await b.close();
})();
