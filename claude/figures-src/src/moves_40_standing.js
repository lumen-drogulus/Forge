/* =========================================================
   PHASE 2 · BATCH 3: standing free weights (3D, side-on)
   ========================================================= */
const FLOOR_S = 262;
const camSide = () => camera3(0, 150, FLOOR_S, 0);
// barbell end-on with a chosen plate size; plate behind the body, hub in front
function barEndR(P, at, r) {
  const c = P(at);
  return [
    { depth: -999, tag: "plate", els: [pth(circle(c, r), "iron-glass"), pth(circle(c, r * 0.68), "line-dim")] },
    { depth: 999, tag: "hub", els: [pth(circle(c, 3.4), "iron"), pth(circle(c, 1.4), "dot")] },
  ];
}
// straight arms from both shoulders to a shared point (split along z by half)
function straightArms(J, G2, half) {
  const o = {};
  for (const S of ["R", "L"]) {
    const sh = J["sh" + S], G = a3([G2[0], G2[1], 0], m3(out3(J, S), half)), d = n3(s3(G, sh));
    o[S] = via(J, S, a3(sh, m3(d, B.ua)), a3(sh, m3(d, B.ua + B.grip)));
  }
  return o;
}
// pelvis height for a hip at x with the ankle at the origin and a fixed knee angle
const hipY = (px, kneeDeg) => {
  const d = Math.sqrt(B.thigh ** 2 + B.shin ** 2 - 2 * B.thigh * B.shin * Math.cos(kneeDeg * D2R));
  return 8.4 + Math.sqrt(Math.max(1, d * d - px * px));
};
function sideMove(def) {
  const cam = camSide(), P = cam.P;
  const FIG = {
    id: def.id, view: "SIDE", frame: def.frame, keys: def.keys, seq: def.seq, ghostKey: def.ghostKey, ghostFor: def.ghostFor, noGhost: def.noGhost, muscles: def.muscles,
    build(p, ctx) {
      const J = solve3(def.spec(p));
      const yF = P([0, 0, 0])[1];
      const r = def.draw(J, p, ctx, P, cam);
      // floorShift scrolls the floor ticks for figures that travel while the camera follows
      const back = [...floorEls(yF, 30, 270, def.floorShift ? def.floorShift(p) : 0), floorShadow(ctx, 150 + (def.shadowX || 0), yF, def.shadowR || 30), ...(r.back || [])];
      return { els: back.concat(draw3D(J, cam, r.mus || ctx.mus, r.items || [])), J, labels: r.labels || [], dots: (r.dots || []).map(d => ({ at: d.at, on: d.on })), count: r.count };
    },
  };
  calib(cam, FIG); FIGS.push(FIG);
  FIG._def = def;   // kept so an angle preset (moves_95_views.js) can reuse the same pose spec
  return FIG;
}
const tilt2 = deg => n3([Math.sin(deg * D2R), Math.cos(deg * D2R), 0]);   // spine leaning forward by deg
function gaugeAt(c, fromDeg, toDeg, r, on) {
  // arc in screen space around c; 0° = straight up, positive = toward +x
  const pt = d => [c[0] + r * Math.sin(d * D2R), c[1] - r * Math.cos(d * D2R)];
  return pth(`M${P2(pt(fromDeg))}A${r} ${r} 0 0 ${toDeg > fromDeg ? 1 : 0} ${P2(pt(toDeg))}M${P2(c)}L${P2(pt(fromDeg))}`, "cue" + (on ? " on" : ""));
}

/* ---- Barbell bent-over row: hinge to 45°, bar from the knees to the lower chest ---- */
(() => {
  const PX = -30, PY = hipY(PX, 155), S0 = tilt2(45);
  const base = solve3({ pelvis: [PX, PY, 0], spine: S0, lat: FACE_RIGHT, head: 16, legs: standLegs(0), arms: { R: { at: [0, 0, 0], pole: [0, -1, 0] }, L: { at: [0, 0, 0], pole: [0, -1, 0] } } });
  const SH = base.shoulder, HANG = [SH[0], SH[1] - 62.5], CHEST = a3(base.T(0.72, 0, 12.4), m3(base.ant, 2.8));
  sideMove({
    id: "bb-bent-row", frame: { k: 1.32, cx: 150, cy: 178 }, shadowR: 40,
    keys: { hang: { d: 0 }, top: { d: 1 } }, ghostKey: "top",
    seq: [
      { label: "Pull", dur: 1, from: "hang", to: "top", ease: "inOut", effort: 1 },
      { label: "Squeeze", dur: 0.5, from: "top", to: "top", effort: 1 },
      { label: "Lower", dur: 1.6, from: "top", to: "hang", ease: "inOut", effort: 0.7 },
      { label: "Reset", dur: 0.3, from: "hang", to: "hang", effort: 0.3 },
    ],
    muscles: { lats: 1, midback: 1, delts: 0.45, biceps: 0.45 },
    spec: p => ({
      pelvis: [PX, PY, 0], spine: S0, lat: FACE_RIGHT, head: 16, legs: standLegs(0),
      arms: J => {
        const bar = [lerp(HANG[0], CHEST[0], p.d), lerp(HANG[1], CHEST[1], p.d), 0], o = {};
        for (const S of ["R", "L"]) o[S] = { at: a3(bar, m3(out3(J, S), 24)), pole: a3([-0.7, 0.5, 0], m3(out3(J, S), 0.25)) };
        return o;
      },
    }),
    draw(J, p, ctx, P) {
      const bar = [lerp(HANG[0], CHEST[0], p.d), lerp(HANG[1], CHEST[1], p.d), 0];
      const hip = P(J.pelvis);
      return {
        back: [gaugeAt(hip, 0, 45, 30, true)],
        items: barEndR(P, bar, 22.5),
        labels: [
          { at: [hip[0] - 6, hip[1] - 34], text: "45°", on: true, anchor: "end" },
          { at: [P(CHEST)[0] + 28, P(CHEST)[1] - 6], text: "TO LOWER CHEST", on: p.d > 0.97, anchor: "start" },
          { at: [P(J.shoulder)[0] - 30, P(J.shoulder)[1] - 34], text: "SQUEEZE", on: ctx.phase === "Squeeze", anchor: "middle" },
        ],
      };
    },
  });
})();

/* ---- Standing overhead press: bar from the front rack straight up over the crown; head back, then through ---- */
(() => {
  const S0 = tilt2(-3), PEL = [0, 91.2, 0];
  const base = solve3({ pelvis: PEL, spine: S0, lat: FACE_RIGHT, legs: standLegs(0), arms: { R: { at: [0, 0, 0], pole: [0, -1, 0] }, L: { at: [0, 0, 0], pole: [0, -1, 0] } } });
  const SH = base.shoulder, MID = 5.5;
  const RACK = [SH[0] + 10, SH[1] + 3], TOP = [MID - 2, SH[1] + 61];
  const barAt = d => [lerp(RACK[0], TOP[0], Math.min(1, d * 1.2)), lerp(RACK[1], TOP[1], d)];
  const headBack = d => 6 * Math.sin(Math.PI * clamp((d - 0.02) / 0.62, 0, 1)) ** 2;
  sideMove({
    id: "bb-overhead-press", frame: { k: 1.04, cx: 150, cy: 150 },
    keys: { rack: { d: 0 }, top: { d: 1 } }, ghostKey: "top",
    seq: [
      { label: "Press", dur: 1.2, from: "rack", to: "top", ease: "inOut", effort: 1 },
      { label: "Lockout", dur: 0.5, from: "top", to: "top", effort: 0.5 },
      { label: "Lower", dur: 1.6, from: "top", to: "rack", ease: "inOut", effort: 0.7 },
      { label: "Rack", dur: 0.4, from: "rack", to: "rack", effort: 0.3 },
    ],
    muscles: { frontdelt: 1, delts: 0.6, triceps: 0.5 },
    spec: p => ({
      pelvis: PEL, spine: S0, lat: FACE_RIGHT, head: lerp(0, -3, p.d), headBack: headBack(p.d), legs: standLegs(0),
      arms: J => {
        const b = barAt(p.d), o = {};
        for (const S of ["R", "L"]) {
          const ou = out3(J, S);
          o[S] = { at: a3([b[0], b[1], 0], m3(ou, 22)), pole: a3(mix3([1, -0.6, 0], [0, -0.2, 0], p.d), m3(ou, lerp(0.35, 1, p.d))) };
        }
        return o;
      },
    }),
    draw(J, p, ctx, P) {
      const b = barAt(p.d), m = P([MID, 0, 0]), t = P([MID, TOP[1] + 26, 0]);
      return {
        back: [pth(`M${P2(m)}L${P2(t)}`, "cue" + (ctx.phase === "Press" ? " on" : ""))],
        items: barEndR(P, [b[0], b[1], 0], 22.5),
        labels: [
          { at: [t[0] + 4, t[1] + 2], text: "OVER MIDFOOT", on: ctx.phase === "Press", anchor: "start" },
          { at: [P([TOP[0], TOP[1], 0])[0] + 28, P([TOP[0], TOP[1], 0])[1] + 4], text: "LOCKOUT OVER CROWN", on: p.d > 0.97, anchor: "start" },
          { at: [P(J.head)[0] + 20, P(J.head)[1] + 8], text: p.d > 0.08 && p.d < 0.6 ? "HEAD BACK" : "", on: true, anchor: "start" },
        ],
      };
    },
  });
})();

/* ---- Shrugs: straight up, hold, no rolling. Barbell in front of the thighs; dumbbells at the sides ---- */
function makeShrug(o) {
  const S0 = tilt2(2), PEL = [0, 91.2, 0];
  sideMove({
    id: o.id, frame: { k: 1.2, cx: 150, cy: 158 },
    keys: { down: { u: 0 }, up: { u: 1 } }, ghostKey: "up",
    seq: o.seq,
    muscles: { traps: 1, forearms: 0.4 },
    spec: p => ({
      pelvis: PEL, spine: S0, lat: FACE_RIGHT, legs: standLegs(0), shrug: 7 * p.u,
      arms: J => straightArms(J, [J.shoulder[0] + o.reach, J.shoulder[1] - 62], o.half),
    }),
    draw(J, p, ctx, P) {
      const g = P(J.gripL), sh = P(J.shL), up = ctx.phase === o.seq[0].label || ctx.phase === o.seq[1].label;
      const items = o.dumbbells
        ? [{ depth: 999, tag: "dbL", els: dumbbellAlong(g, [1, 0], "iron", 18) }, { depth: -999, tag: "dbR", els: dumbbellAlong(P(J.gripR), [1, 0], "iron-dim", 18) }]
        : barEndR(P, [J.gripL[0], J.gripL[1], 0], 22.5);
      return {
        back: [pth(`M${P2([sh[0] - 22, sh[1] + 10])}V${r1(sh[1] - 26)}M${P2([sh[0] - 26, sh[1] - 20])}L${P2([sh[0] - 22, sh[1] - 26])}L${P2([sh[0] - 18, sh[1] - 20])}`, "cue" + (up ? " on" : ""))],
        items,
        labels: [
          { at: [sh[0] - 28, sh[1] - 30], text: "STRAIGHT UP", on: up, anchor: "end" },
          { at: [sh[0] - 28, sh[1] - 20], text: "NO ROLLING", on: false, anchor: "end" },
        ],
      };
    },
  });
}
makeShrug({ id: "bb-shrugs", reach: 11, half: 21, seq: [
  { label: "Shrug", dur: 0.8, from: "down", to: "up", ease: "inOut", effort: 1 },
  { label: "Hold", dur: 1, from: "up", to: "up", effort: 1 },
  { label: "Lower", dur: 1.2, from: "up", to: "down", ease: "inOut", effort: 0.7 },
  { label: "Reset", dur: 0.3, from: "down", to: "down", effort: 0.3 },
] });
makeShrug({ id: "db-shrugs", reach: 1.5, half: 21.5, dumbbells: true, seq: [
  { label: "Shrug", dur: 0.8, from: "down", to: "up", ease: "inOut", effort: 1 },
  { label: "Pause", dur: 0.6, from: "up", to: "up", effort: 1 },
  { label: "Slow down", dur: 1.8, from: "up", to: "down", ease: "inOut", effort: 0.7 },
  { label: "Stretch", dur: 0.4, from: "down", to: "down", effort: 0.4 },
] });

/* ---- Curls: elbows stay put, forearms swing up; torso does not move ---- */
function makeCurl(o) {
  const S0 = tilt2(1), PEL = [0, 91.2, 0];
  sideMove({
    id: o.id, frame: { k: 1.2, cx: 150, cy: 158 },
    keys: { down: { a: 5 }, up: { a: o.top } }, ghostKey: "up",
    seq: [
      { label: "Curl", dur: 1, from: "down", to: "up", ease: "inOut", effort: 1 },
      { label: "Squeeze", dur: 0.4, from: "up", to: "up", effort: 1 },
      { label: "Lower", dur: 2, from: "up", to: "down", ease: "inOut", effort: 0.7 },
      { label: "Reset", dur: 0.3, from: "down", to: "down", effort: 0.3 },
    ],
    muscles: o.muscles,
    spec: p => ({
      pelvis: PEL, spine: S0, lat: FACE_RIGHT, legs: standLegs(0),
      arms: J => {
        const out = {};
        for (const S of ["R", "L"]) {
          const ou = out3(J, S), sh = J["sh" + S];
          const E = a3(sh, a3([31 * Math.sin(o.ua * D2R), -31 * Math.cos(o.ua * D2R), 0], m3(ou, -1.5)));
          const a = p.a * D2R, G = a3(E, a3([33 * Math.sin(a), -33 * Math.cos(a), 0], m3(ou, o.half - 16)));
          out[S] = via(J, S, E, G);
        }
        return out;
      },
    }),
    draw(J, p, ctx, P) {
      const sh = P(J.shL), hp = P(J.pelvis), g = P(J.gripL), e = P(J.elbowL);
      let items;
      if (o.dumbbells) {
        const f = nrm(sub(g, e)), u = [-f[1], f[0]];
        items = [{ depth: 999, tag: "dbL", els: dumbbellAlong(g, u, "iron", 17) }, { depth: -999, tag: "dbR", els: dumbbellAlong(P(J.gripR), u, "iron-dim", 17) }];
      } else items = barEndR(P, [J.gripL[0], J.gripL[1], 0], 16);
      return {
        back: [pth(`M${P2([sh[0] - 20, sh[1] - 12])}V${r1(hp[1] + 6)}`, "cue on")],
        items,
        labels: [
          { at: [sh[0] - 24, sh[1] - 4], text: "STILL TORSO", on: true, anchor: "end" },
          { at: [e[0] + 14, e[1] + 6], text: "ELBOWS STAY", on: ctx.phase === "Curl" || ctx.phase === "Squeeze", anchor: "start" },
        ],
      };
    },
  });
}
makeCurl({ id: "bb-curls", ua: 8, top: 148, half: 18, muscles: { biceps: 1, forearms: 0.5 } });
makeCurl({ id: "db-hammer-curls", ua: 4, top: 140, half: 15, dumbbells: true, muscles: { forearms: 1, biceps: 0.6 } });

/* ---- Romanian deadlift: knees soft and fixed, hips back, the bar slides down the legs ---- */
(() => {
  const KNEE = 158;
  // leg front surface (near leg) at height y, for a hip at px: bar rides 2 cm off it
  const legFront = (px, y) => {
    const hip = [px, hipY(px, KNEE), 11], ank = [0, 8.4, 11];
    const kn = ik3(hip, ank, B.thigh, B.shin, [1, 0.2, 0]).mid;
    const seg = y > kn[1] ? [hip, kn, 9.2, 6] : [kn, ank, 6, 3.8];
    const t = clamp((y - seg[0][1]) / (seg[1][1] - seg[0][1]), 0, 1);
    return lerp(seg[0][0], seg[1][0], t) + lerp(seg[2], seg[3], t) + 2;
  };
  const state = h => {
    const px = lerp(1, -34, h), py = hipY(px, KNEE), by = lerp(78, 30, h), bx = legFront(px, by);
    // lean the trunk until straight arms reach the bar
    let lo = 0, hi = 85;
    for (let i = 0; i < 36; i++) {
      const m = (lo + hi) / 2, s = tilt2(m), sh = a3([px, py, 0], a3(m3(s, B.sh), m3([s[1], -s[0], 0], 1)));
      if (Math.hypot(sh[0] - bx, sh[1] - by, 4) > B.ua + B.grip - 0.2) lo = m; else hi = m;
    }
    return { px, py, th: hi, bar: [bx, by] };
  };
  sideMove({
    id: "romanian-deadlift", frame: { k: 1.28, cx: 146, cy: 170 }, shadowR: 40, shadowX: -6,
    keys: { top: { h: 0 }, bot: { h: 1 } }, ghostKey: "bot",
    seq: [
      { label: "Hips back", dur: 2, from: "top", to: "bot", ease: "inOut", effort: 0.8 },
      { label: "Stretch", dur: 0.3, from: "bot", to: "bot", effort: 1 },
      { label: "Drive", dur: 1, from: "bot", to: "top", ease: "inOut", effort: 1 },
      { label: "Lockout", dur: 0.4, from: "top", to: "top", effort: 0.3 },
    ],
    muscles: { hams: 1, glutes: 0.8, erectors: 0.4 },
    spec: p => {
      const st = state(p.h);
      return { pelvis: [st.px, st.py, 0], spine: tilt2(st.th), lat: FACE_RIGHT, head: st.th * 0.25, legs: standLegs(0),
        arms: J => straightArms(J, st.bar, 22) };
    },
    draw(J, p, ctx, P) {
      const st = state(p.h), kn = P(J.kneeL), b = P([st.bar[0], st.bar[1], 0]);
      const k = angle3(J.hipL, J.kneeL, J.ankleL);
      return {
        items: barEndR(P, [st.bar[0], st.bar[1], 0], 22.5),
        labels: [
          { at: [kn[0] - 22, kn[1] + 4], text: `KNEES SOFT ${Math.round(k)}°`, on: true, anchor: "end" },
          { at: [b[0] + 28, b[1] - 4], text: "BAR ON LEGS", on: true, anchor: "start" },
          { at: [P(J.pelvis)[0] - 20, P(J.pelvis)[1] - 24], text: "STRETCH", on: ctx.phase === "Stretch", anchor: "end" },
        ],
      };
    },
  });
})();

/* ---- Kettlebell swings: hinge (not a squat), hips snap, the bell floats to chest height ---- */
(() => {
  const KNEE = 152;
  const SW = { top: { h: 0, a: 104 }, hike: { h: 1, a: 226 } };
  const geo = p => { const px = lerp(1, -30, p.h); return { px, py: hipY(px, KNEE), th: lerp(1, 60, p.h) }; };
  const armDir = a => [Math.sin(a * D2R), Math.cos(a * D2R), 0];
  let CHEST_Y = 0;
  const FIG = sideMove({
    id: "kb-swings", frame: { k: 1.2, cx: 150, cy: 168 }, shadowR: 40, shadowX: -6,
    keys: SW, ghostKey: "hike",
    seq: [
      { label: "Hike", dur: 0.55, from: "top", to: "hike", ease: "inOut", effort: 0.6 },
      { label: "Snap", dur: 0.46, from: "hike", to: "top", ease: "inOut", effort: 1 },
      { label: "Float", dur: 0.28, from: "top", to: "top", effort: 0.4 },
    ],
    muscles: { glutes: 1, hams: 1 },
    spec: p => {
      const g = geo(p);
      return { pelvis: [g.px, g.py, 0], spine: tilt2(g.th), lat: FACE_RIGHT, head: g.th * 0.3, legs: standLegs(0, 0, 13),
        arms: J => { const d = armDir(p.a), o = {};
          for (const S of ["R", "L"]) { const sh = J["sh" + S], dd = n3(a3(d, m3(out3(J, S), -0.12))); o[S] = via(J, S, a3(sh, m3(dd, B.ua)), a3(sh, m3(dd, B.ua + B.grip))); }
          return o; } };
    },
    draw(J, p, ctx, P) {
      const g = mix3(J.gripR, J.gripL, 0.5), d = armDir(p.a), bell = a3(g, m3(d, 9));
      const top = ctx.phase === "Float";
      const c = P(bell), h = P(g);
      const kb = [pth(`M${P2(h)}L${P2(c)}`, "iron", "stroke-width:3.2"), pth(circle(c, 8), "iron"), pth(circle(c, 3), "line-dim")];
      const y = P([0, CHEST_Y, 0])[1];
      return {
        back: [cueLine([50, y], [260, y], top)],
        items: [{ depth: 999, tag: "bell", els: kb }],
        labels: [
          { at: [260, y - 5], text: "CHEST HEIGHT", on: top, anchor: "end" },
          { at: [P(J.pelvis)[0] - 18, P(J.pelvis)[1] + 4], text: "HIPS SNAP", on: ctx.phase === "Snap", anchor: "end" },
        ],
      };
    },
  });
  const J0 = FIG.build(SW.top, { mus: { __id: "c" }, phase: "", pt: 0, seg: null, uid: "c" }).J;
  CHEST_Y = mix3(J0.gripR, J0.gripL, 0.5)[1] + armDir(104)[1] * 9 + 8;
})();

/* ---- Weighted standing calf raise: balls of the feet on the edge, full stretch, hard squeeze ---- */
(() => {
  const EDGE = [6, 12];                                // platform corner the forefoot pivots on
  const ankleFor = phi => {
    const fd = [Math.cos(phi * D2R), -Math.sin(phi * D2R)], dn = [-Math.sin(phi * D2R), -Math.cos(phi * D2R)];
    return { a: [EDGE[0] - fd[0] * 10 - dn[0] * 5.4, EDGE[1] - fd[1] * 10 - dn[1] * 5.4], fd, dn };
  };
  const spec = p => {
    const f = ankleFor(p.phi), legs = {};
    for (const [S, z] of [["R", -11], ["L", 11]]) legs[S] = { ankle: [f.a[0], f.a[1], z], pole: [1, 0.1, 0], foot: [f.fd[0], f.fd[1], 0], sole: [f.dn[0], f.dn[1], 0] };
    return { pelvis: [f.a[0] - 1, f.a[1] + 83.4, 0], spine: tilt2(1), lat: FACE_RIGHT, legs,
      arms: J => { const o = {}; for (const S of ["R", "L"]) { const ou = out3(J, S); o[S] = { at: a3(a3(J["sh" + S], [5, 13, 0]), m3(ou, 2)), pole: a3([0.3, -1, 0], m3(ou, 0.6)) }; } return o; } };
  };
  const rise = p => ankleFor(p.phi).a[1];
  const R0 = rise({ phi: -20 });
  sideMove({
    id: "standing-calf-raise", frame: { k: 1.12, cx: 140, cy: 148 }, shadowR: 30,
    keys: { low: { phi: -20 }, high: { phi: 32 } }, ghostKey: "high",
    seq: [
      { label: "Rise", dur: 0.8, from: "low", to: "high", ease: "inOut", effort: 1 },
      { label: "Hold 2", dur: 2, from: "high", to: "high", effort: 1 },
      { label: "Lower", dur: 1.2, from: "high", to: "low", ease: "inOut", effort: 0.7 },
      { label: "Stretch", dur: 0.6, from: "low", to: "low", effort: 0.5 },
    ],
    muscles: { calves: 1 },
    spec,
    draw(J, p, ctx, P) {
      const lift = (rise(p) - R0) * 1.0;
      const pad = a3(J.shoulder, [-2, 9, 0]), pp = P(pad);
      const yF = P([0, 0, 0])[1], e = P([EDGE[0], EDGE[1], 0]);
      const platform = pth(roundRect(e[0], e[1], 44, yF - e[1], 1.5), "iron");
      const line = cueLine([e[0] - 46, e[1]], [e[0], e[1]], p.phi < -14);
      const machine = [
        ...towerSide(P, -96, -60, 230, lift, []),
        pth(`M${P2(pp)}L${P2(P([-60, pad[1], 0]))}`, "iron-dim", "stroke-width:3.4"),
      ];
      return {
        back: [...machine, platform, line],
        items: [{ depth: 999, tag: "pad", els: [pth(roundRect(pp[0] - 9, pp[1] - 4.5, 18, 9, 4), "iron")] }],
        labels: [
          { at: [e[0] - 48, e[1] + 12], text: "HEELS BELOW EDGE", on: p.phi < -14, anchor: "start" },
          { at: [P(J.kneeL)[0] + 22, P(J.kneeL)[1]], text: "KNEES STRAIGHT", on: false, anchor: "start" },
          { at: [P(J.head)[0] + 16, P(J.head)[1] - 18], text: "HOLD 2", on: ctx.phase === "Hold 2", anchor: "start" },
        ],
      };
    },
  });
})();
