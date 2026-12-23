// The `test` nearly every spec file uses: the real app in the real browser,
// minus the 2.6 s wait for the opening logo on every open and with the browser's
// confirm() and alert() blocked.
//
// Only the tests' browser is changed, before the page loads: the two timers
// that hold the splash up and fade it out run at once, in the app's own order.
// Nothing in the app knows about it, so no phone can ever land in it.
//
// The real splash still runs in smoke.spec.js and v0611-sw.spec.js, which use
// Playwright's own `test`, and wherever a file says
// test.use({ realSplash: true }) (the opening logo tests in v0612.spec.js).
const { test: base, expect } = require('@playwright/test');

function skipSplash() {
  const later = window.setTimeout;
  // hideSplash() in app.js: `splash.classList.add('hidden')`, then `splash.remove()`.
  const holdsSplash = fn => typeof fn === 'function' && /\bsplash\.(classList|remove)\b/.test(String(fn));
  window.setTimeout = function (fn, ms, ...args) {
    return later.call(window, fn, holdsSplash(fn) ? 0 : ms, ...args);
  };
}

// v0.61.6: the browser inside another app can block confirm(), which then
// answers No at once. Every test runs that way, so a button that leans on it
// again fails here. FORGE asks with its own pop-up (tests/ask.js answers it).
// v0.61.8: alert() is blocked the same way and shows nothing at all.
function blockPopups() { window.confirm = () => false; window.alert = () => {}; }

const test = base.extend({
  realSplash: [false, { option: true }],
  page: async ({ page, realSplash }, use) => {
    if (!realSplash) await page.addInitScript(skipSplash);
    await page.addInitScript(blockPopups);
    await use(page);
  }
});

module.exports = { test, expect };
