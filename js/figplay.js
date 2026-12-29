/* ===== EXERCISE FIGURES (v0.69) =====
   Him or her doing the move, a small looping video in the Tips and warm-up
   sheets. The videos are in figs/, one per move, body, theme and day color, and
   what to write around them is in js/figlist.js. A picture of the first frame
   lies on top until the video runs, so nothing flashes; if a phone won't play
   it (Low Power Mode on an iPhone, an old phone) the picture stays, and says
   TAP TO PLAY where a tap can start it.

   The rep is timed inside the video. This file only reads its clock.

   Files are kept in a cache of their own that a new release leaves alone (see
   sw.js), so each is downloaded once. A figure that is redone gets a new file
   name (`file` in the list), never the old one again.

   The drawn figures from before (js/figures.js, js/moves.js) are no longer
   loaded. They stay in the repo until Jonny has passed this on his phone. */
(function () {
'use strict';

const DIR = 'figs/', CACHE = 'forge-figs';
const TONES = { power: 'power', hypertrophy: 'hyper', calisthenics: 'cal', core: 'core', kettlebell: 'kb' };
const NS = 'http://www.w3.org/2000/svg';
const live = new Set();

// ----- Files -----
const coming = {};
// Which of the twenty versions: opts.body as in Settings, opts.tone as toneClass() in app.js.
const look = opts => `${opts.body === 'female' ? 'f' : 'm'}-${document.documentElement.dataset.theme === 'light' ? 'light' : 'dark'}-${TONES[opts.tone] || 'power'}`;
const urlOf = name => new URL(DIR + name, document.baseURI).href;
// One file as a Blob: the copy on the phone, or the network's, which is then
// kept. ms: how long a weak signal may hold it up.
function get(name, ms) {
  return coming[name] || (coming[name] = load(name, ms).finally(() => { delete coming[name]; }));
}
async function load(name, ms) {
  const url = urlOf(name);
  let box = null;
  try {
    box = await caches.open(CACHE);
    const hit = await box.match(url);
    if (hit) return await hit.blob();
  } catch (e) { box = null; }          // no cache on this phone or page: the network alone
  const stop = new AbortController(), t = setTimeout(() => stop.abort(), ms);
  try {
    const r = await fetch(url, { signal: stop.signal, cache: 'no-store' });
    if (r.status !== 200) throw new Error(name + ' ' + r.status);
    const blob = await r.blob();
    if (box) box.put(url, new Response(blob, { headers: { 'Content-Type': blob.type } })).catch(() => {});
    return blob;
  } finally { clearTimeout(t); }
}

// The day's figures, saved ahead when a workout starts: one at a time, the
// picture and then the video, so it never crowds out anything else. A phone
// set to save data waits until a tip is opened.
let turn = 0;
async function fetchDay(ids, opts = {}) {
  const mine = ++turn, v = look(opts), net = navigator.connection;
  if (net && net.saveData) return 0;
  let n = 0, box;
  try { box = await caches.open(CACHE); } catch (e) { return 0; }
  for (const id of new Set(ids)) {
    const f = FIG_LIST[id];
    if (!f) continue;
    const names = f.pics ? f.pics.map(p => `${p[0]}-${v}.webp`) : (f.still ? ['webp'] : ['webp', 'mp4']).map(x => `${f.file || id}-${v}.${x}`);
    for (const name of names) {
      if (mine !== turn) return n;     // another workout, or it ended
      try {
        if (await box.match(urlOf(name))) continue;
        await get(name, 30000); n++;
      } catch (e) { if (navigator.onLine === false) return n; }
    }
  }
  if (mine === turn) try { if (!(await box.match(urlOf(`${SWAP_PICS.file}-${v}.webp`)))) await get(`${SWAP_PICS.file}-${v}.webp`, 30000); } catch (e) {}
  return n;
}

// The small pictures beside the moves in the swap list (v0.70), one file for each
// look (SWAP_PICS in js/swaps.js), kept like the figures. Hands back its address.
let sheet = { v: '', url: '' };
async function pictures(opts = {}) {
  const v = look(opts);
  if (sheet.v === v) return sheet.url;
  const blob = await get(`${SWAP_PICS.file}-${v}.webp`, 15000);
  if (sheet.v !== v) {
    if (sheet.url) URL.revokeObjectURL(sheet.url);
    sheet = { v: v, url: URL.createObjectURL(blob) };
  }
  return sheet.url;
}

// ----- One figure -----
const inside = (spans, t) => spans === 1 || spans.some(s => t >= s[0] && t < s[1]);
const two = n => String(n).padStart(2, '0');

function mount(container, id, opts = {}) {
  const f = FIG_LIST[id];
  if (!f || !container) return null;
  const v = look(opts), name = opts.name || id;
  const seq = f.seq || [], total = seq.reduce((s, p) => s + p[1], 0);
  const moves = !f.still || !!f.pics;

  const wrap = document.createElement('div');
  wrap.className = 'ffig-wrap';
  wrap.innerHTML = `
    <div class="ffig-box" role="img"><div class="ffig-stage">
      ${f.still ? '' : '<video muted loop playsinline webkit-playsinline disablepictureinpicture disableremoteplayback preload="auto" tabindex="-1" aria-hidden="true"></video>'}
      <img alt="" draggable="false">
      <svg class="ffig" viewBox="0 0 300 300" aria-hidden="true">
        <path class="corner" d="M8 18V8H18M282 8H292V18M292 282V292H282M18 292H8V282"/>
        <text class="chrome" x="16" y="21">${f.name || id.toUpperCase()}</text>
        <text class="chrome state" x="16" y="286"></text>
        <text class="chrome count" x="284" y="286" text-anchor="end"></text>
        <g class="labels"></g>
      </svg>
    </div></div>
    ${seq.length ? `<div class="ffig-tempo">${seq.map(p => `<div class="seg" style="flex:${p[1]} 1 auto"><i class="bar"><b></b></i><span class="lab">${p[0]}${f.walk || f.pics || seq.length > 4 ? '' : ` ${p[1]}s`}</span></div>`).join('')}</div>` : ''}`;
  container.appendChild(wrap);
  const $ = s => wrap.querySelector(s);
  const box = $('.ffig-box'), video = $('video'), img = $('img'), stateT = $('.state'), countT = $('.count'), labels = $('.labels');
  const segs = [...wrap.querySelectorAll('.seg')].map(s => ({ s, b: s.querySelector('b') }));

  // playing: what the lifter wants. held: the phone said no until a tap.
  // stuck: the video can't be shown at all, and the picture stands in for good.
  const c = { id, box, wrap, video, playing: true, held: false, stuck: false, visible: true, dead: false, loops: 0, time: 0 };
  const urls = [];
  const blobUrl = b => { const u = URL.createObjectURL(b); urls.push(u); return u; };
  let last = 0, pic = -1, pics = null, clock = 0, clockAt = 0;

  // ----- The words around it -----
  let cueEls = [];
  function setCues(cues) {
    labels.textContent = '';
    cueEls = cues.map(q => {
      const el = document.createElementNS(NS, 'text');
      el.setAttribute('x', q[1]); el.setAttribute('y', q[2]); el.setAttribute('text-anchor', q[3]);
      el.textContent = q[0];
      labels.appendChild(el);
      return { el, lit: q[4], show: q[5] || 1 };
    });
  }
  const put = (el, t) => { if (el.textContent !== t) el.textContent = t; };
  function corner(t, el) {
    if (typeof f.corner === 'string') return f.corner;
    if (f.pics) return f.pics[Math.max(pic, 0)][1];
    if (f.corner) return f.corner.filter(x => t >= x[0]).pop()[1];
    if (f.walk) return `0:${two(Math.floor(el % total * f.walk / total))} / 0:${f.walk}`;
    if (f.steps) return `STEP ${two(c.loops % f.steps + 1)} / ${f.steps}`;
    return `REP ${two(Math.floor(el / (f.d / (f.reps || 1)) + 1e-6) % 99 + 1)}`;
  }
  c.draw = () => {
    let t = 0, el = 0, period = 1;
    if (f.pics) {
      if (c.playing) { const now = performance.now(); if (clockAt) clock += (now - clockAt) / 1000; clockAt = now; } else clockAt = 0;
      period = total; el = clock; t = el % total;
      const k = Math.min(f.pics.length - 1, Math.floor(t / total * f.pics.length));
      if (k !== pic && pics) { pic = k; img.src = pics[k]; setCues(f.pics[k][2]); }
    } else if (!f.still) {
      t = video.currentTime;
      if (t < last - f.d / 2) c.loops++;
      last = t;
      el = c.loops * f.d + t;
      period = f.walk ? total : f.d / (f.reps || 1);
    }
    c.time = el;
    put(countT, corner(t, el));
    put(stateT, c.stuck || !moves ? '' : c.held ? 'TAP TO PLAY' : c.playing ? '' : 'PAUSED');
    stateT.classList.toggle('held', c.held && !c.stuck);
    cueEls.forEach(q => {
      q.el.style.display = inside(q.show, t) ? '' : 'none';
      q.el.setAttribute('class', 'lbl' + (inside(q.lit, t) ? ' on' : ''));
    });
    let at = el % period / period * total, on = -1;
    segs.forEach((g, i) => {
      const d = seq[i][1], x = Math.max(0, Math.min(1, at / d)), mine = on < 0 && (at < d || i === segs.length - 1);
      if (mine) on = i;
      at -= d;
      g.b.style.width = (c.stuck ? 0 : x * 100).toFixed(1) + '%';
      g.s.classList.toggle('on', mine && !c.stuck);
    });
  };
  const say = () => box.setAttribute('aria-label', `${name} demonstration.${c.stuck || !moves ? '' : c.playing ? ' Tap to pause.' : ' Tap to play.'}`);
  const show = () => { say(); c.draw(); };

  // ----- Playing it -----
  // An iPhone in Low Power Mode starts no video by itself, only from a tap.
  const hold = () => { if (c.dead || c.stuck || !c.playing) return; c.held = true; c.playing = false; show(); };
  function start() {
    if (c.dead || c.stuck || !video || !video.src) return;
    const p = video.play();
    if (p) p.catch(e => { if (e && e.name === 'NotAllowedError') hold(); });
    watch();
  }
  // Goes by what the video does, not by what the phone says (v0.69.1): one that
  // should be running and stands still, whatever the reason, asks for the tap.
  let looking = 0;
  function watch() {
    const at = video.currentTime;
    const look = again => {
      if (c.dead || !c.playing || !c.visible || document.hidden) return;
      if (video.paused) hold();
      else if (video.currentTime === at) { if (again) hold(); else looking = setTimeout(look, 600, true); }   // twice: a busy phone reads the old time once
    };
    clearTimeout(looking);
    looking = setTimeout(look, 1200, false);
  }
  c.play = () => { c.playing = true; c.held = false; start(); show(); wake(); };
  c.pause = () => { c.playing = false; if (video) video.pause(); show(); };
  c.toggle = () => { if (!c.stuck && moves) (c.playing ? c.pause : c.play)(); };
  c.see = on => { c.visible = on; if (!video || !c.playing) return; if (on) { start(); wake(); } else video.pause(); };
  // Stops at once, on the frame it is on. The memory goes back once the sheet
  // has slid away, so the picture doesn't jump on the way down.
  c.stop = () => {
    if (c.dead) return;
    c.dead = true; c.playing = false; live.delete(c);
    if (c.io) c.io.disconnect();
    if (video) video.pause();
    setTimeout(() => {
      if (video) { video.removeAttribute('src'); video.load(); }
      urls.forEach(u => URL.revokeObjectURL(u));
    }, 600);
  };
  const stuck = () => { if (c.dead) return; c.stuck = true; box.classList.remove('live'); box.removeAttribute('tabindex'); show(); };
  if (video) {
    video.muted = video.defaultMuted = true;    // the attribute alone doesn't count when it is set by script
    video.addEventListener('pause', () => { if (c.playing && !c.dead) watch(); });   // not by us: the phone stopped it
    // Tips opens on a tap, and this runs inside it. An iPhone then counts the
    // tap for this video, though its file arrives later (v0.69.1).
    try { video.load(); } catch (e) {}
    video.addEventListener('playing', () => {
      if (c.held && !c.dead) { c.held = false; c.playing = true; show(); }   // late, but it runs
      const seen = () => { if (!c.dead && !c.stuck) box.classList.add('live'); };
      if (video.requestVideoFrameCallback) video.requestVideoFrameCallback(seen); else seen();
      wake();
    });
    video.addEventListener('error', () => { if (video.getAttribute('src')) stuck(); });
  }
  if (moves) {
    box.tabIndex = 0;
    box.addEventListener('click', c.toggle);
    box.addEventListener('keydown', e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); c.toggle(); } });
  }
  if ('IntersectionObserver' in window && moves) {
    c.io = new IntersectionObserver(en => { const on = en[en.length - 1].isIntersecting; if (on !== c.visible) c.see(on); }, { rootMargin: '100% 0px' });   // wide: a figure in a sheet still sliding up must count as on screen
    c.io.observe(box);
  }

  // ----- Getting it -----
  const gone = () => { if (c.dead) return; c.failed = true; c.stop(); wrap.remove(); };
  if (f.pics) {
    c.ready = Promise.all(f.pics.map(p => get(`${p[0]}-${v}.webp`, 8000))).then(b => { if (!c.dead) { pics = b.map(blobUrl); show(); wake(); } }, gone);
  } else {
    const base = f.file || id;
    c.ready = get(`${base}-${v}.webp`, 8000).then(b => {
      if (c.dead) return;
      img.src = blobUrl(b);
      if (f.still) return;
      return get(`${base}-${v}.mp4`, 30000).then(b => { if (!c.dead) { video.src = blobUrl(b); if (c.playing && c.visible) start(); } }, stuck);
    }, gone);                          // no picture and no signal: the tip stands alone
  }
  setCues(f.pics ? f.pics[0][2] : f.cues);
  live.add(c);
  show();
  return c;
}

// ----- One clock for all of them -----
let raf = 0;
function tick() {
  raf = 0;
  let on = false;
  live.forEach(c => { if (c.playing && c.visible) { c.draw(); on = true; } });
  if (on) raf = requestAnimationFrame(tick);
}
function wake() { if (!raf) raf = requestAnimationFrame(tick); }
// Phones pause a video behind another app and don't start it again.
document.addEventListener('visibilitychange', () => { if (!document.hidden) live.forEach(c => c.see(c.visible)); });

window.ForgeFigures = {
  mount, fetchDay, pictures,
  stopAll: () => live.forEach(c => c.stop()),
  has: id => Object.prototype.hasOwnProperty.call(FIG_LIST, id),
  _live: live
};
})();
