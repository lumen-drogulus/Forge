/* =========================================================
   PHASE 2 · BATCH 2: cable machines (3D)
   Side-on figures face +x; the 2D side profiles keep them
   consistent with the rest. Front figures face the camera (+z).
   ========================================================= */
const FLOOR_C = 262;
const FACE_RIGHT = [0, 0, -1];             // lat hint: chest faces +x, L is the near side

// arm through a designed elbow: target the grip, aim the bend at the elbow
const via = (J, S, E, G) => ({ at: G, elbow: E, pole: s3(E, J["sh" + S]) });
const out3 = (J, S) => m3(J.lat, S === "R" ? 1 : -1);

// standing legs, side-on: ankles under the hips, optional stagger (near foot forward)
function standLegs(x = 0, stagger = 0, width = 11) {
  return {
    R: { ankle: [x - stagger, 8.4, -width], pole: [1, 0.2, 0], foot: [1, 0, 0] },
    L: { ankle: [x + stagger, 8.4, width], pole: [1, 0.2, 0], foot: [1, 0, 0] },
  };
}
// standing legs, facing the camera
function standLegsFront(stagger = 0, width = 11) {
  return {
    R: { ankle: [width, 8.4, -stagger], pole: [0.1, 0.2, 1], foot: [0.1, 0, 1] },
    L: { ankle: [-width, 8.4, stagger], pole: [-0.1, 0.2, 1], foot: [-0.1, 0, 1] },
  };
}
// weight stack column, side-on. face: x of the side facing the lifter
function towerSide(P, x0, x1, H, lift, exits) {
  const els = [];
  const a = P([x0, H, 0]), b = P([x1, 0, 0]);
  els.push(pth(roundRect(a[0], a[1], b[0] - a[0], b[1] - a[1], 1), "iron-dim"));
  els.push(pth(`M${r1(a[0] + 6)} ${r1(a[1] + 8)}V${r1(b[1] - 4)}M${r1(b[0] - 6)} ${r1(a[1] + 8)}V${r1(b[1] - 4)}`, "line-dim"));
  const n = 12, ph = 7.2, base = b[1] - 4;
  const cx = (a[0] + b[0]) / 2, top = P([(x0 + x1) / 2, H - 12, 0]);
  for (let i = 0; i < n; i++) {
    const lifted = i < 5, y = base - (n - i) * ph - (lifted ? lift : 0);
    els.push(pth(roundRect(a[0] + 6, y + 0.6, b[0] - a[0] - 12, ph - 1.2, 0.8), lifted && lift > 0.8 ? "lifted" : "iron-dim"));
  }
  const stackTop = base - n * ph - lift;
  els.push(pth(`M${r1(cx)} ${r1(top[1])}V${r1(stackTop)}`, "cable"));
  for (const e of exits) { const q = P(e); els.push(pth(`M${P2(q)}L${P2(top)}`, "cable")); }
  els.push(pth(circle(top, 5), "iron"));
  for (const e of exits) els.push(pth(circle(P(e), 4), "iron"));
  return els;
}
// a box in 3D, visible faces only
function box3(cam, mn, mx, cls) {
  const [x0, y0, z0] = mn, [x1, y1, z1] = mx;
  const faces = [
    [[1, 0, 0], [[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]]],
    [[-1, 0, 0], [[x0, y0, z0], [x0, y1, z0], [x0, y1, z1], [x0, y0, z1]]],
    [[0, 0, 1], [[x0, y0, z1], [x0, y1, z1], [x1, y1, z1], [x1, y0, z1]]],
    [[0, 0, -1], [[x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [x1, y0, z0]]],
    [[0, 1, 0], [[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]]],
  ];
  return faces.filter(([nrm_]) => d3(nrm_, cam.toCam) > 0.02).map(([, q]) => pth(poly(q.map(cam.P)), cls));
}
const liftOf = (exit, grip, rest) => Math.max(0, (l3(s3(grip, exit)) - rest) * 0.55);
const calib = (cam, FIG) => calibrate3(cam, k => FIG.build(k, { mus: { __id: "cal" }, phase: "", pt: 0, seg: null, uid: "cal" }).J, sampleKeys(FIG));

/* ---- Tricep pushdown: face the stack, upper arms pinned, forearms from parallel to straight ---- */
(() => {
  const cam = camera3(0, 150, FLOOR_C, 0), P = cam.P;
  const S0 = n3([Math.sin(4 * D2R), Math.cos(4 * D2R), 0]);
  const EXIT = [60, 205, 0];
  const spec = p => ({
    pelvis: [0, 91.4, 0], spine: S0, lat: FACE_RIGHT, head: -4, legs: standLegs(0, 0),
    arms: J => {
      const o = {};
      for (const S of ["R", "L"]) {
        const sh = J["sh" + S], E = a3(sh, a3([31 * Math.sin(5 * D2R), -31 * Math.cos(5 * D2R), 0], m3(out3(J, S), -3)));
        const a = p.fa * D2R, G = a3(E, a3([33 * Math.sin(a), -33 * Math.cos(a), 0], m3(out3(J, S), lerp(-9, -5, p.fa / 100))));
        o[S] = via(J, S, E, G);
      }
      return o;
    },
  });
  let REST = 0;
  const FIG = {
    id: "tricep-pushdown", view: "SIDE",
    frame: { k: 1.16, cx: 170, cy: 138 },
    keys: { up: { fa: 100 }, down: { fa: 4 } },
    seq: [
      { label: "Press", dur: 1, from: "up", to: "down", ease: "inOut", effort: 1 },
      { label: "Squeeze", dur: 0.5, from: "down", to: "down", effort: 1 },
      { label: "Return", dur: 2, from: "down", to: "up", ease: "inOut", effort: 0.7 },
      { label: "Reset", dur: 0.3, from: "up", to: "up", effort: 0.3 },
    ],
    ghostKey: "down",
    muscles: { triceps: 1 },
    build(p, ctx) {
      const J = solve3(spec(p)), yF = P([0, 0, 0])[1];
      const G = mix3(J.gripR, J.gripL, 0.5);
      const lift = liftOf(EXIT, G, REST);
      const E = P(J.elbowL), Sh = P(J.shL);
      const back = [...floorEls(yF, 30, 270), floorShadow(ctx, 150, yF, 28), ...towerSide(P, 60, 96, 230, lift, [EXIT]),
        pth(`M${P2([E[0], Sh[1] - 6])}V${r1(E[1] + 14)}`, "cue" + (ctx.phase === "Press" || ctx.phase === "Squeeze" ? " on" : ""))];
      const rope = { depth: 999, tag: "rope", els: [pth(`M${P2(P(EXIT))}L${P2(P(G))}`, "cable"), pth(circle(P(G), 2.6), "iron")] };
      const els = back.concat(draw3D(J, cam, ctx.mus, [rope]));
      return { els, J, labels: [
        { at: [Sh[0] - 22, E[1] + 3], text: "ELBOWS PINNED", on: ctx.phase === "Press" || ctx.phase === "Squeeze", anchor: "end" },
        { at: [P(G)[0] + 8, P(G)[1] + 16], text: "FULL EXTENSION", on: p.fa < 8, anchor: "start" },
      ] };
    },
  };
  REST = l3(s3(mix3(solve3(spec(FIG.keys.up)).gripR, solve3(spec(FIG.keys.up)).gripL, 0.5), EXIT));
  calib(cam, FIG); FIGS.push(FIG);
})();

/* ---- Overhead tricep extension: low pulley behind, rope behind the head, elbows by the ears ---- */
(() => {
  const cam = camera3(0, 150, FLOOR_C, 0), P = cam.P;
  const S0 = n3([Math.sin(12 * D2R), Math.cos(12 * D2R), 0]);
  const EXIT = [-46, 22, 0];
  const UA = 15;                                      // upper arm 15° forward of vertical, fixed
  let TOPGRIP = [0, 0, 0];
  const spec = p => ({
    pelvis: [0, 90.6, 0], spine: S0, lat: FACE_RIGHT, head: -2, legs: standLegs(0, 16),
    arms: J => {
      const o = {};
      for (const S of ["R", "L"]) {
        const sh = J["sh" + S], E = a3(sh, a3([31 * Math.sin(UA * D2R), 31 * Math.cos(UA * D2R), 0], m3(out3(J, S), -5)));
        const a = p.fa * D2R, G = a3(E, a3([33 * Math.sin(a), 33 * Math.cos(a), 0], m3(out3(J, S), -6)));
        o[S] = via(J, S, E, G);
      }
      return o;
    },
  });
  let REST = 0;
  const FIG = {
    id: "cable-oh-tricep-ext", view: "SIDE",
    frame: { k: 1.08, cx: 146, cy: 136 },
    keys: { low: { fa: -142 }, high: { fa: UA - 2 } },
    seq: [
      { label: "Extend", dur: 1, from: "low", to: "high", ease: "inOut", effort: 1 },
      { label: "Squeeze", dur: 0.5, from: "high", to: "high", effort: 1 },
      { label: "Lower", dur: 2, from: "high", to: "low", ease: "inOut", effort: 0.7 },
      { label: "Stretch", dur: 0.4, from: "low", to: "low", effort: 0.5 },
    ],
    ghostKey: "high",
    muscles: { triceps: 1 },
    build(p, ctx) {
      const J = solve3(spec(p)), yF = P([0, 0, 0])[1];
      const G = mix3(J.gripR, J.gripL, 0.5), lift = liftOf(EXIT, G, REST);
      const E = P(J.elbowL), TOPG = P(TOPGRIP);
      const back = [...floorEls(yF, 30, 270), floorShadow(ctx, 150, yF, 34), ...towerSide(P, -82, -46, 230, lift, [EXIT])];
      const rope = { depth: -50, tag: "rope", els: [pth(`M${P2(P(EXIT))}L${P2(P(G))}`, "cable")] };
      const knot = { depth: 999, tag: "knot", els: [pth(circle(P(G), 2.6), "iron")] };
      const els = back.concat(draw3D(J, cam, ctx.mus, [rope, knot]));
      return { els, J, labels: [
        { at: [E[0] + 16, E[1] + 10], text: "ELBOWS BY EARS", on: true, anchor: "start" },
        { at: [TOPG[0] + 10, TOPG[1] + 2], text: "FULL LOCKOUT", on: p.fa > UA - 6, anchor: "start" },
      ] };
    },
  };
  REST = l3(s3(mix3(solve3(spec(FIG.keys.low)).gripR, solve3(spec(FIG.keys.low)).gripL, 0.5), EXIT));
  { const Jt = solve3(spec(FIG.keys.high)); TOPGRIP = mix3(Jt.gripR, Jt.gripL, 0.5); }
  calib(cam, FIG); FIGS.push(FIG);
})();

/* ---- Face pulls: pulley at face height, pull to the ears with the elbows high and back ---- */
(() => {
  const cam = camera3(0, 150, FLOOR_C, 0), P = cam.P;
  const S0 = n3([-Math.sin(6 * D2R), Math.cos(6 * D2R), 0]);
  const EXIT = [74, 160, 0];
  const spec = p => ({
    pelvis: [0, 91, 0], spine: S0, lat: FACE_RIGHT, head: 0, legs: standLegs(2, 10),
    arms: J => {
      const o = {};
      for (const S of ["R", "L"]) {
        const ou = out3(J, S), sh = J["sh" + S];
        const start = a3(a3(sh, [60, 12, 0]), m3(ou, -12));
        const end = a3(a3(J.head, [-5, 2, 0]), m3(ou, 14));
        o[S] = { at: mix3(start, end, p.t), pole: a3(mix3([0.1, -1, 0], [-0.45, 0.05, 0], p.t), m3(ou, lerp(0.5, 1, p.t))) };
      }
      return o;
    },
  });
  let REST = 0;
  const FIG = {
    id: "face-pulls", view: "SIDE",
    frame: { k: 1.14, cx: 168, cy: 142 },
    keys: { out: { t: 0 }, in: { t: 1 } },
    seq: [
      { label: "Pull", dur: 1, from: "out", to: "in", ease: "inOut", effort: 1 },
      { label: "Squeeze", dur: 1, from: "in", to: "in", effort: 1 },
      { label: "Return", dur: 2, from: "in", to: "out", ease: "inOut", effort: 0.7 },
      { label: "Reset", dur: 0.3, from: "out", to: "out", effort: 0.3 },
    ],
    ghostKey: "in",
    muscles: { delts: 1, midback: 0.6, traps: 0.35 },
    build(p, ctx) {
      const J = solve3(spec(p)), yF = P([0, 0, 0])[1];
      const G = mix3(J.gripR, J.gripL, 0.5), lift = liftOf(EXIT, G, REST);
      const shY = P(J.shL)[1], high = P(J.elbowL)[1] <= shY + 3 && p.t > 0.6;
      const back = [...floorEls(yF, 30, 270), floorShadow(ctx, 150, yF, 30), ...towerSide(P, 74, 110, 230, lift, [EXIT]),
        cueLine([P(J.shL)[0] - 58, shY], [P(J.shL)[0] + 24, shY], high)];
      const rope = { depth: 999, tag: "rope", els: [pth(`M${P2(P(EXIT))}L${P2(P(G))}`, "cable"), pth(circle(P(G), 2.6), "iron")] };
      const els = back.concat(draw3D(J, cam, ctx.mus, [rope]));
      return { els, J, labels: [
        { at: [P(J.shL)[0] - 58, shY - 5], text: "ELBOWS HIGH", on: high, anchor: "start" },
        { at: [P(J.head)[0] - 2, P(J.head)[1] - 30], text: "HANDS BY EARS", on: p.t > 0.97, anchor: "middle" },
      ] };
    },
  };
  REST = l3(s3(mix3(solve3(spec(FIG.keys.out)).gripR, solve3(spec(FIG.keys.out)).gripL, 0.5), EXIT));
  calib(cam, FIG); FIGS.push(FIG);
  FIG._def = { spec, EXIT };   // for the angle preset
})();

/* ---- Cable crunch: kneel facing the stack, rope by the ears, hips locked, curl the ribs down ---- */
(() => {
  const cam = camera3(0, 150, FLOOR_C, 0), P = cam.P;
  const S0 = n3([Math.sin(8 * D2R), Math.cos(8 * D2R), 0]);
  const EXIT = [70, 200, 0];
  const legs = {};
  for (const [S, z] of [["R", -11], ["L", 11]]) legs[S] = { ankle: [-41, 5.2, z], pole: [1, -1, 0], foot: [-1, 0, 0], sole: [0, 1, 0] };
  const PELVIS = [-1, 48.5, 0];
  const spec = p => ({
    pelvis: PELVIS, spine: S0, lat: FACE_RIGHT, head: -p.c * 0.25, curl: p.c, legs,
    arms: J => {
      const o = {};
      for (const S of ["R", "L"]) {
        const ou = out3(J, S);
        o[S] = { at: a3(a3(J.head, m3(J.antTop, 5)), m3(ou, 10)), pole: a3(a3(m3(J.antTop, 1), m3(J.sTop, -0.6)), m3(ou, 0.3)) };
      }
      return o;
    },
  });
  let REST = 0;
  const FIG = {
    id: "cable-crunch", view: "SIDE",
    frame: { k: 1.16, cx: 160, cy: 162 },
    keys: { up: { c: 0 }, down: { c: 62 } },
    seq: [
      { label: "Crunch", dur: 1.2, from: "up", to: "down", ease: "inOut", effort: 1 },
      { label: "Squeeze", dur: 1, from: "down", to: "down", effort: 1 },
      { label: "Return", dur: 2, from: "down", to: "up", ease: "inOut", effort: 0.6 },
      { label: "Reset", dur: 0.4, from: "up", to: "up", effort: 0.2 },
    ],
    ghostKey: "down",
    muscles: { core: 1 },
    build(p, ctx) {
      const J = solve3(spec(p)), yF = P([0, 0, 0])[1];
      const G = mix3(J.gripR, J.gripL, 0.5), lift = liftOf(EXIT, G, REST);
      const hip = P(J.pelvis), locked = ctx.phase !== "Reset";
      const back = [...floorEls(yF, 30, 270), floorShadow(ctx, 140, yF, 40), ...towerSide(P, 70, 106, 230, lift, [EXIT]),
        pth(`M${P2([hip[0], hip[1] - 70])}V${r1(yF - 2)}`, "cue" + (locked ? " on" : ""))];
      const rope = { depth: 999, tag: "rope", els: [pth(`M${P2(P(EXIT))}L${P2(P(G))}`, "cable"), pth(circle(P(G), 2.6), "iron")] };
      const els = back.concat(draw3D(J, cam, ctx.mus, [rope]));
      return { els, J, labels: [
        { at: [hip[0] - 4, hip[1] - 74], text: "HIPS LOCKED", on: locked, anchor: "end" },
        { at: [hip[0] - 8, yF + 14], text: "RIBS TO PELVIS", on: p.c > 58, anchor: "middle" },
      ] };
    },
  };
  REST = l3(s3(mix3(solve3(spec(FIG.keys.up)).gripR, solve3(spec(FIG.keys.up)).gripL, 0.5), EXIT));
  calib(cam, FIG); FIGS.push(FIG);
})();

/* ---- Wide-grip lat pulldown: thighs pinned, slight lean back, bar to the upper chest ---- */
(() => {
  const cam = camera3(0, 150, FLOOR_C, 0), P = cam.P;
  const LEAN = 17, S0 = n3([-Math.sin(LEAN * D2R), Math.cos(LEAN * D2R), 0]);
  const SEAT = 46, PELVIS = [0, SEAT + 12.4, 0];
  const legs = {};
  for (const [S, z] of [["R", -12], ["L", 12]]) legs[S] = { ankle: [44, 8.4, z], pole: [1, 1, 0], foot: [1, 0, 0] };
  const base = solve3({ pelvis: PELVIS, spine: S0, lat: FACE_RIGHT, head: 4, legs, arms: { R: { at: [0, 200, 0], pole: [0, -1, 0] }, L: { at: [0, 200, 0], pole: [0, -1, 0] } } });
  const SH = base.shoulder, CH = a3(base.T(0.9, 0, 11.5), m3(base.ant, 2.6));
  const TOP = [SH[0] + 8, SH[1] + 58], BOT = [CH[0], CH[1]];
  const PULLEY = [TOP[0], 236, 0];
  const spec = p => ({
    pelvis: PELVIS, spine: S0, lat: FACE_RIGHT, head: 4, legs,
    arms: J => {
      const o = {}, bar = [lerp(TOP[0], BOT[0], p.d), lerp(TOP[1], BOT[1], p.d), 0];
      for (const S of ["R", "L"]) { const ou = out3(J, S); o[S] = { at: a3(bar, m3(ou, 42)), pole: a3([-0.35, -1, 0], m3(ou, 0.9)) }; }
      return o;
    },
  });
  const FIG = {
    id: "wide-lat-pulldown", view: "SIDE",
    frame: { k: 1.02, cx: 160, cy: 134 },
    keys: { top: { d: 0 }, bot: { d: 1 } },
    seq: [
      { label: "Pull", dur: 1, from: "top", to: "bot", ease: "inOut", effort: 1 },
      { label: "Squeeze", dur: 0.4, from: "bot", to: "bot", effort: 1 },
      { label: "Slow up", dur: 2.5, from: "bot", to: "top", ease: "inOut", effort: 0.7 },
      { label: "Stretch", dur: 0.3, from: "top", to: "top", effort: 0.4 },
    ],
    ghostKey: "bot",
    muscles: { lats: 1, midback: 0.5, biceps: 0.45 },
    build(p, ctx) {
      const J = solve3(spec(p)), yF = P([0, 0, 0])[1];
      const bar = [lerp(TOP[0], BOT[0], p.d), lerp(TOP[1], BOT[1], p.d), 0];
      const lift = p.d * (TOP[1] - BOT[1]) * 0.55;
      const col = P([70, 250, 0]), pl = P(PULLEY);
      const seat = [
        pth(roundRect(P([-16, SEAT, 0])[0], P([0, SEAT, 0])[1], 32 * 1, 6, 2), "iron"),
        pth(`M${P2(P([0, SEAT - 6, 0]))}V${r1(yF)}`, "line-dim"),
        pth(circle(P([38, SEAT + 30, 0]), 5.5), "iron"),
        pth(`M${P2(P([38, SEAT + 30, 0]))}L${P2(P([70, SEAT + 24, 0]))}`, "line-dim"),
      ];
      const back = [...floorEls(yF, 30, 270), floorShadow(ctx, 150, yF, 40), ...towerSide(P, 70, 106, 250, lift, []),
        pth(`M${P2(col)}L${P2([pl[0], col[1]])}`, "iron-dim", "stroke-width:3"), pth(circle(pl, 4.5), "iron"), ...seat];
      const front = { depth: 999, tag: "bar", els: [pth(`M${P2(pl)}L${P2(P(bar))}`, "cable"), pth(circle(P(bar), 3.2), "iron"), pth(circle(P(bar), 1.3), "dot")] };
      const els = back.concat(draw3D(J, cam, ctx.mus, [front]));
      const ch = P(CH);
      return { els, J, labels: [
        { at: [ch[0] + 14, ch[1] + 4], text: "TO UPPER CHEST", on: p.d > 0.97, anchor: "start" },
        { at: [P(J.elbowL)[0] - 10, P(J.elbowL)[1] + 16], text: "ELBOWS TO HIPS", on: ctx.phase === "Pull" || ctx.phase === "Squeeze", anchor: "end" },
      ] };
    },
  };
  calib(cam, FIG); FIGS.push(FIG);
  FIG._def = { spec, PULLEY, SEAT };   // for the angle preset
})();

/* ---- Cable flyes (3/4 front): handles at chest height, fixed slight elbow bend, hug ---- */
(() => {
  const cam = camera3(10, 150, FLOOR_C, -22), P = cam.P;
  const S0 = n3([0, Math.cos(10 * D2R), Math.sin(10 * D2R)]);
  const R = 63;                                       // shoulder to handle with the elbow held at ~160°
  const PUL = { R: [104, 134, -24], L: [-104, 134, -24] };
  const spec = p => ({
    pelvis: [0, 90.8, 0], spine: S0, head: 4, legs: standLegsFront(12),
    arms: J => {
      const o = {};
      for (const S of ["R", "L"]) {
        const ou = out3(J, S), sh = J["sh" + S], a = p.phi * D2R;
        o[S] = { at: a3(sh, a3(m3(ou, R * Math.sin(a)), [0, -8, R * Math.cos(a)])), pole: a3(ou, [0, -0.3, -0.45]) };
      }
      return o;
    },
  });
  const FIG = {
    id: "cable-flyes", view: "3/4 FRONT",
    frame: { k: 1.08, cx: 150, cy: 150 },
    keys: { open: { phi: 96 }, shut: { phi: -14 } },
    seq: [
      { label: "Hug", dur: 1, from: "open", to: "shut", ease: "inOut", effort: 1 },
      { label: "Squeeze", dur: 1, from: "shut", to: "shut", effort: 1 },
      { label: "Open", dur: 2, from: "shut", to: "open", ease: "inOut", effort: 0.7 },
      { label: "Stretch", dur: 0.4, from: "open", to: "open", effort: 0.4 },
    ],
    ghostKey: "shut",
    muscles: { chest: 1, frontdelt: 0.5 },
    build(p, ctx) {
      const J = solve3(spec(p)), yF = P([0, 0, 0])[1];
      const items = [];
      for (const S of ["R", "L"]) {
        const sx = S === "R" ? 1 : -1;
        items.push({ depth: cam.depth([sx * 110, 120, -28]) - 40, tag: "tower" + S, els: box3(cam, [sx > 0 ? 100 : -122, 0, -38], [sx > 0 ? 122 : -100, 236, -16], "iron-dim") });
        items.push({ depth: cam.depth(J["grip" + S]) + 2, tag: "handle" + S, els: [pth(`M${P2(P(PUL[S]))}L${P2(P(J["grip" + S]))}`, "cable"), pth(circle(P(J["grip" + S]), 3), "iron")] });
        items.push({ depth: cam.depth(PUL[S]) - 39, tag: "pulley" + S, els: [pth(circle(P(PUL[S]), 4), "iron")] });
      }
      const ang = angle3(J.shR, J.elbowR, J.wristR);
      const back = [...floorEls(yF, 20, 280), floorShadow(ctx, 150, yF, 40, 0.8, 0.3)];
      const els = back.concat(draw3D(J, cam, ctx.mus, items));
      const e = P(J.elbowR);
      return { els, J, labels: [
        { at: [150, yF + 16], text: `ELBOW ${Math.round(ang)}° HELD`, on: true, anchor: "middle" },
        { at: [150, P(J.head)[1] - 24], text: "SQUEEZE", on: ctx.phase === "Squeeze", anchor: "middle" },
      ] };
    },
  };
  calib(cam, FIG); FIGS.push(FIG);
})();

/* ---- Pallof press (3/4 front): cable from the side at chest height, press out, nothing rotates ---- */
(() => {
  const cam = camera3(12, 150, FLOOR_C, -48), P = cam.P;
  const S0 = [0, 1, 0];
  const PUL = [112, 128, 0];
  const spec = p => ({
    pelvis: [0, 90, 0], spine: S0, head: 0, legs: standLegsFront(0, 15),
    arms: J => {
      const o = {}, z = lerp(20, 60, p.r);
      for (const S of ["R", "L"]) { const ou = out3(J, S); o[S] = { at: [ou[0] * 2.5, 126, z], pole: a3([0, -1, -0.2], m3(ou, 0.8)) }; }
      return o;
    },
  });
  const FIG = {
    id: "pallof-press", view: "3/4 FRONT",
    frame: { k: 1.08, cx: 160, cy: 150 },
    keys: { in: { r: 0 }, out: { r: 1 } },
    seq: [
      { label: "Press", dur: 1, from: "in", to: "out", ease: "inOut", effort: 0.8 },
      { label: "Hold", dur: 2, from: "out", to: "out", effort: 1 },
      { label: "Return", dur: 1, from: "out", to: "in", ease: "inOut", effort: 0.6 },
      { label: "Reset", dur: 0.5, from: "in", to: "in", effort: 0.3 },
    ],
    ghostKey: "out",
    muscles: { core: 1 },
    build(p, ctx) {
      const J = solve3(spec(p)), yF = P([0, 0, 0])[1];
      const G = mix3(J.gripR, J.gripL, 0.5);
      const items = [
        { depth: cam.depth([118, 120, 0]) - 30, tag: "tower", els: box3(cam, [108, 0, -11], [130, 236, 11], "iron-dim") },
        { depth: cam.depth(PUL) - 29, tag: "pulley", els: [pth(circle(P(PUL), 4), "iron")] },
        { depth: cam.depth(G) + 3, tag: "handle", els: [pth(`M${P2(P(PUL))}L${P2(P(G))}`, "cable"), pth(circle(P(G), 3), "iron")] },
      ];
      const hA = P(a3(J.hipR, m3(J.lat, 14))), hB = P(a3(J.hipL, m3(J.lat, -14)));
      const hold = ctx.phase === "Press" || ctx.phase === "Hold";
      const back = [...floorEls(yF, 20, 280), floorShadow(ctx, 150, yF, 34, 0.8, 0.32)];
      const cue = { depth: 999, tag: "cue", els: [cueLine(hA, hB, hold)] };
      const els = back.concat(draw3D(J, cam, ctx.mus, items.concat([cue])));
      return { els, J, labels: [
        { at: [hB[0] - 4, hB[1] + 4], text: "SQUARE HIPS", on: hold, anchor: "end" },
        { at: [150, P(J.head)[1] - 24], text: "NO ROTATION", on: hold, anchor: "middle" },
      ] };
    },
  };
  calib(cam, FIG); FIGS.push(FIG);
})();
