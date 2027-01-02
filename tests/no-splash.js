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

// v0.73: a phone with nothing on it is asked "Would you like us to show you
// around?" before setup. Every test says no to it, with a tap on its button, so
// setup opens as it always did. test.use({ tourAsks: true }) leaves the question
// up (tests/v073.spec.js).
function noTour() {
  const look = () => { const no = document.getElementById('offer-no'); if (no) no.click(); };
  new MutationObserver(look).observe(document, { childList: true, subtree: true });
}

const test = base.extend({
  realSplash: [false, { option: true }],
  tourAsks: [false, { option: true }],
  page: async ({ page, realSplash, tourAsks }, use) => {
    if (!realSplash) await page.addInitScript(skipSplash);
    if (!tourAsks) await page.addInitScript(noTour);
    await page.addInitScript(blockPopups);
    await use(page);
  }
});

module.exports = { test, expect };
