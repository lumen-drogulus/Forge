/* =========================================================
   Runtime: registry, mount, one shared animation loop.
   The app and the review gallery both go through mount(), so
   what gets reviewed is exactly what ships.
   ========================================================= */
const REG = {};
function define(fig) { REG[fig.id] = fig; }

const reduceMotion = () => !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
let uidN = 0;
const live = new Set();
let rafId = 0, lastT = 0;
function tick(now) {
  rafId = 0;
  const dt = Math.min(0.05, (now - lastT) / 1000); lastT = now;
  let any = false;
  for (const c of live) {
    if (!c.box.isConnected) { live.delete(c); continue; }   // panel re-rendered underneath us
    if (c.playing && c.visible) { c.time += dt; c.draw(); any = true; }
  }
  if (any) rafId = requestAnimationFrame(tick);
}
function wake() { if (!rafId) { lastT = performance.now(); rafId = requestAnimationFrame(tick); } }

function sampleFig(fig, seq, total, t) {
  if (fig.procedural) {
    // procedural figures can still have several phases on the strip (lift, hold, lower)
    let tt = ((t % total) + total) % total, i = 0;
    while (i < seq.length - 1 && tt > seq[i].dur) { tt -= seq[i].dur; i++; }
    return { pose: null, phase: seq[i].label, pi: i, pt: clamp(tt / seq[i].dur, 0, 1), effort: seq[i].effort == null ? 1 : seq[i].effort, rep: Math.floor(t / total) };
  }
  let tt = t % total; const rep = Math.floor(t / total);
  for (let i = 0; i < seq.length; i++) {
    const p = seq[i];
    if (tt <= p.dur || i === seq.length - 1) {
      const x = clamp(tt / p.dur, 0, 1), e = (EASE[p.ease] || EASE.lin)(x);
      let pose;
      if (p.via) {
        // pass through the via key on a smooth curve (quadratic; control set so the midpoint lands on it)
        const A = fig.keys[p.from], V = fig.keys[p.via], Bk = fig.keys[p.to];
        const C = lerpObj(lerpObj(A, Bk, 0.5), V, 2);
        pose = lerpObj(lerpObj(A, C, e), lerpObj(C, Bk, e), e);
      } else pose = lerpObj(fig.keys[p.from], fig.keys[p.to], e);
      return { pose, phase: p.label, pi: i, pt: x, effort: p.effort, rep };
    }
    tt -= p.dur;
  }
}

const onlyGhost = els => {
  const o = [];
  for (const e of els) { if (e.kids) o.push(...onlyGhost(e.kids)); else if (e.a && e.a.class === "ghost") o.push(e); }
  return o;
};

/* mount(container, id, opts) -> controller | null
   Builds the figure box and the tempo strip inside container.
   opts.tempo (default true), opts.chrome (default true: corner marks and labels). */
// last angle picked per exercise, for this session only (v0.30)
const viewPick = {};
function mount(container, id, opts = {}) {
  const base = REG[id];
  if (!base || !container) return null;
  // angle presets (v0.30): a figure may list alternate cameras, each a complete figure of its own
  // with the same keys and seq, so switching keeps the rep exactly where it is
  const views = base.views ? base.views.map(v => ({ label: v.label, fig: REG[v.id] })).filter(v => v.fig) : null;
  let vi = views && viewPick[id] != null && views[viewPick[id]] ? viewPick[id] : 0;
  let fig = views ? views[vi].fig : base;
  const uid = "ff" + (++uidN);
  const seq = fig.procedural ? fig.seqLabels : fig.seq;
  const total = fig.procedural ? fig.period : seq.reduce((s, p) => s + p.dur, 0);
  const SVGNS = "http://www.w3.org/2000/svg";

  const wrap = document.createElement("div");
  wrap.className = "ffig-wrap";
  const box = document.createElement("div");
  box.className = "ffig-box";
  box.setAttribute("role", "img");
  box.tabIndex = 0;
  box.setAttribute("aria-label", `${opts.name || base.name || base.id} demonstration. Tap to pause.`);
  const svg = document.createElementNS(SVGNS, "svg");
  svg.setAttribute("class", "ffig");
  svg.setAttribute("viewBox", "0 0 300 300");
  svg.innerHTML = `
    <defs>
      <pattern id="${uid}grid" width="20" height="20" patternUnits="userSpaceOnUse"><circle cx="10" cy="10" r=".7" class="grid-dot"/></pattern>
      <radialGradient id="fs${uid}"><stop offset="0" stop-color="#000" stop-opacity=".6"/><stop offset=".6" stop-color="#000" stop-opacity=".22"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
    </defs>
    <rect width="300" height="300" fill="url(#${uid}grid)"/>
    <g class="world"><g class="ghostl"></g><g class="live"></g></g>
    <g class="labels"></g>
    ${opts.chrome === false ? "" : `<g>
      <path class="corner" d="M8 18V8H18M282 8H292V18M292 282V292H282M18 292H8V282"/>
      <text class="chrome" x="16" y="21">${base.id.toUpperCase()}</text>
      ${views && views.length > 1 ? "" : `<text class="chrome" x="284" y="21" text-anchor="end">${fig.view}</text>`}
      <text class="chrome state" x="16" y="286"></text>
      <text class="chrome count" x="284" y="286" text-anchor="end"></text>
    </g>`}`;
  box.appendChild(svg);
  let chip = null;
  if (views && views.length > 1 && opts.chrome !== false) {
    // its own control: tapping the figure already pauses it
    chip = document.createElement("div");
    chip.className = "ffig-views";
    chip.setAttribute("role", "group");
    chip.setAttribute("aria-label", "Camera angle");
    chip.innerHTML = views.map((v, i) => `<button type="button" data-i="${i}" aria-pressed="${i === vi}">${v.label}</button>`).join("");
    box.appendChild(chip);
  }
  wrap.appendChild(box);
  let segs = [];
  if (opts.tempo !== false) {
    const tempo = document.createElement("div");
    tempo.className = "ffig-tempo";
    tempo.innerHTML = seq.map(p => `<div class="seg" style="flex:${p.dur} 1 auto"><i class="bar"><b></b></i><span class="lab"></span></div>`).join("");
    wrap.appendChild(tempo);
    segs = [...tempo.querySelectorAll(".seg")].map(s => ({ s, b: s.querySelector("b"), l: s.querySelector(".lab") }));
    segs.forEach((g, i) => g.l.textContent = fig.procedural ? seq[i].label : (seq.length > 4 ? seq[i].label : `${seq[i].label} ${seq[i].dur}s`));
  }
  container.appendChild(wrap);

  const world = svg.querySelector(".world"), liveG = svg.querySelector(".live"), ghostL = svg.querySelector(".ghostl");
  const labelsG = svg.querySelector(".labels"), stateT = svg.querySelector(".state"), countT = svg.querySelector(".count");
  let k, ox, oy;
  const setFrame = () => {
    k = fig.frame.k; ox = 150 - fig.frame.cx * k; oy = 150 - fig.frame.cy * k;
    world.setAttribute("transform", `translate(${r1(ox)} ${r1(oy)}) scale(${k})`);
  };
  setFrame();
  const toScreen = p => [ox + p[0] * k, oy + p[1] * k];

  const c = { fig, base, box, wrap, time: 0, playing: !reduceMotion(), visible: true, uid };
  const musFor = effort => {
    const m = { __id: uid };
    for (const name in fig.muscles) {
      const w = fig.muscles[name], prime = w >= 0.99;
      // halo is a soft stroke, not a blur filter: filters snap to whole pixels and made the shoulders shimmer
      m[name] = { o: r1(prime ? 0.4 + 0.6 * effort : (0.16 + 0.34 * effort) * (w / 0.55)), h: prime ? r1(0.34 * clamp((effort - 0.4) / 0.6, 0, 1)) : 0 };
    }
    return m;
  };
  c.draw = () => {
    let s, r;
    try {
      s = sampleFig(fig, seq, total, c.time);
      const ctx = { mus: musFor(s.effort), phase: s.phase, time: c.time, uid, pt: s.pt, pi: s.pi, seg: fig.procedural ? null : seq[s.pi], ghost: false };
      r = fig.build(s.pose, ctx);
    } catch (err) {
      // one bad figure must never take the Tips panel down with it
      c.failed = err; c.stop();
      if (opts.onError) opts.onError(err);
      return;
    }
    paint(liveG, r.els);
    c.lastJ = r.J;
    liveG.style.opacity = r.opacity == null ? "" : r1(r.opacity);
    if (!c.playing && !fig.noGhost) {
      try {
        let gr;
        if (fig.procedural) gr = fig.build(null, { mus: { __ghost: true, __id: uid + "g" }, phase: "", time: fig.ghostTime, uid, pt: 0, seg: null, ghost: true });
        else {
          const ph = seq[s.pi], near = ph.from === ph.to ? ph.from : (s.pt > 0.5 ? ph.to : ph.from);
          const gk = fig.ghostFor ? fig.ghostFor(near) : Object.keys(fig.keys).find(kk => kk !== near);
          const gseg = seq.find(q => q.to === gk) || seq[0];
          gr = fig.build(fig.keys[gk], { mus: { __ghost: true, __id: uid + "g" }, phase: gseg.label, time: 0, uid, pt: 1, seg: gseg, ghost: true });
        }
        paint(ghostL, onlyGhost(gr.els));
      } catch (e) { paint(ghostL, []); }
    } else if (ghostL.firstChild) paint(ghostL, []);
    const lab = [];
    for (const L of r.labels || []) {
      if (!L.text) continue;
      const p = toScreen(L.at);
      lab.push(el("text", { x: r1(p[0]), y: r1(p[1]), class: "lbl" + (L.on ? " on" : ""), "text-anchor": L.anchor || "start" }, L.text));
    }
    for (const Dd of r.dots || []) {
      const p = toScreen(Dd.at);
      lab.push(el("circle", { cx: r1(p[0]), cy: r1(p[1]), r: 2.6, class: "cue-dot" + (Dd.on ? " on" : "") }));
    }
    paint(labelsG, lab);
    if (stateT) stateT.textContent = c.playing ? "" : fig.noGhost ? "PAUSED" : "PAUSED · GHOST = OTHER END";
    if (countT) countT.textContent = r.count != null ? r.count : `REP ${String((s.rep % 99) + 1).padStart(2, "0")}`;
    segs.forEach((g, i) => {
      const w = i < s.pi ? 100 : i === s.pi ? s.pt * 100 : 0;
      g.b.style.width = w.toFixed(1) + "%";
      g.s.classList.toggle("on", i === s.pi);
    });
    if (fig.procedural && segs.length) segs.forEach((g, i) => { const want = i === s.pi && r.tempoLabel ? r.tempoLabel : seq[i].label; if (g.l.textContent !== want) g.l.textContent = want; });
  };
  c.setView = i => {
    if (!views || !views[i] || i === vi) return;
    vi = i; viewPick[id] = i; fig = c.fig = views[i].fig;
    setFrame(); paint(ghostL, []);
    if (chip) chip.querySelectorAll("button").forEach((b, j) => b.setAttribute("aria-pressed", String(j === i)));
    c.draw();
  };
  if (chip) chip.addEventListener("click", e => {
    e.stopPropagation();
    const b = e.target.closest("button");
    if (b) c.setView(+b.dataset.i);
  });
  c.play = () => { c.playing = true; wake(); c.draw(); };
  c.pause = () => { c.playing = false; c.draw(); };
  c.toggle = () => (c.playing ? c.pause() : c.play());
  c.stop = () => { c.playing = false; live.delete(c); if (c.io) c.io.disconnect(); };
  box.addEventListener("click", c.toggle);
  box.addEventListener("keydown", e => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); c.toggle(); } });
  if ("IntersectionObserver" in window) {
    c.io = new IntersectionObserver(en => { c.visible = en[en.length - 1].isIntersecting; if (c.visible) wake(); }, { rootMargin: "80px" });
    c.io.observe(box);
  }
  // resting frame for reduced motion: the working end of the rep
  if (!c.playing) c.time = fig.procedural ? 0.3 : Math.max(0, seq.slice(0, seq.findIndex(p => p.to === fig.ghostKey) + 1).reduce((a, p) => a + p.dur, 0) - 0.01);
  live.add(c);
  c.draw();
  if (c.failed) { wrap.remove(); return null; }
  wake();
  return c;
}
function stopAll() { for (const c of live) c.stop(); live.clear(); }

window.ForgeFigures = {
  define, mount, stopAll,
  has: id => !!REG[id],
  setSex: s => { SEX = s === "f" ? "f" : "m"; },
  setFace: s => { FACE = s === "none" ? "none" : "clean"; },
  get: id => REG[id],
  list: () => Object.keys(REG).filter(k => !REG[k].alt),
  _live: live,
  lib: LIB,
};
