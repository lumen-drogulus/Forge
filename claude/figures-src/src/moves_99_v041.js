/* ===== v0.41 library round-out: new figures (ids equal the data.js move ids) ===== */

/* ---- Conventional deadlift: bar over mid-foot, shins on the bar, flat back; push the floor away,
   the bar rides up the legs, lock out with the glutes, lower and reset on the floor ---- */
(() => {
  const KT = 166, KB = 102, BAR_TOP = 80, BAR_R = 22.5;
  const legFront = (px, kn, y) => {
    const hip = [px, hipY(px, kn), 11], ank = [0, 8.4, 11];
    const k = ik3(hip, ank, B.thigh, B.shin, [1, 0.2, 0]).mid;
    // bar rides the shin below the knee and the thigh above it; blend the two over 10 cm so the path has no kink
    const along = seg => { const t = (y - seg[0][1]) / (seg[1][1] - seg[0][1]); return lerp(seg[0][0], seg[1][0], t) + lerp(seg[2], seg[3], clamp(t, 0, 1)); };
    const w = clamp((y - k[1] + 5) / 10, 0, 1), sw = w * w * (3 - 2 * w);
    return lerp(along([k, ank, 6, 3.8]), along([hip, k, 9.2, 6]), sw) + 1.6;
  };
  const state = h => {
    const e = sstep(h);
    const kn = lerp(KT, KB, e), px = lerp(1, -21, e), py = hipY(px, kn), by = lerp(BAR_TOP, BAR_R, h), bx = legFront(px, kn, by);
    let lo = 0, hi = 88;
    for (let i = 0; i < 36; i++) {
      const m = (lo + hi) / 2, s = tilt2(m), sh = a3([px, py, 0], a3(m3(s, B.sh), m3([s[1], -s[0], 0], 1)));
      if (Math.hypot(sh[0] - bx, sh[1] - by, 4) > B.ua + B.grip - 0.2) lo = m; else hi = m;
    }
    return { px, py, th: hi, bar: [bx, by], kn };
  };
  sideMove({
    id: "conventional-deadlift", frame: { k: 1.3, cx: 146, cy: 168 }, shadowR: 40, shadowX: -4,
    keys: { top: { h: 0 }, bot: { h: 1 } }, ghostKey: "bot",
    seq: [
      { label: "Pull", dur: 1.4, from: "bot", to: "top", ease: "inOut", effort: 1 },
      { label: "Lockout", dur: 0.5, from: "top", to: "top", effort: 0.8 },
      { label: "Lower", dur: 1.6, from: "top", to: "bot", ease: "inOut", effort: 0.6 },
      { label: "Dead stop", dur: 0.7, from: "bot", to: "bot", effort: 0.3 },
    ],
    muscles: { glutes: 1, hams: 0.9, erectors: 0.7, lats: 0.4, quads: 0.5 },
    spec: p => {
      const st = state(p.h);
      return { pelvis: [st.px, st.py, 0], spine: tilt2(st.th), lat: FACE_RIGHT, head: st.th * 0.3, legs: standLegs(0),
        arms: J => straightArms(J, st.bar, 22) };
    },
    draw(J, p, ctx, P) {
      const st = state(p.h), b = P([st.bar[0], st.bar[1], 0]);
      const top = p.h < 0.03, floor = p.h > 0.97;
      const hip = P(J.pelvis), sh = P(J.shoulder);
      const mid = P([6, 0, 0]);
      return {
        back: [pth(`M${P2(mid)}L${P2([mid[0], mid[1] - 70])}`, "cue" + (floor ? " on" : ""))],
        items: barEndR(P, [st.bar[0], st.bar[1], 0], BAR_R),
        labels: [
          { at: [mid[0] - 40, mid[1] - 8], text: "BAR OVER MIDFOOT", on: floor, anchor: "end" },
          { at: [b[0] + 30, b[1] - 20], text: "BAR ON LEGS", on: ctx.phase === "Pull" || ctx.phase === "Lower", anchor: "start" },
          { at: [hip[0] - 20, hip[1] - 30], text: "GLUTES LOCK", on: top, anchor: "end" },
        ],
      };
    },
  });
})();

/* ---- Front squat: bar on the front delts in a clean grip, elbows high, torso stays tall, sit between the heels ---- */
(() => {
  const geo = h => ({ px: lerp(-1, -17, h), py: lerp(91.2, 37.5, h), th: lerp(2, 19, h) });
  const legs = {
    R: { ankle: [0, 8.4, -17], pole: [1, 0.2, -0.35], foot: n3([1, 0, -0.26]) },
    L: { ankle: [0, 8.4, 17], pole: [1, 0.2, 0.35], foot: n3([1, 0, 0.26]) },
  };
  const barC = J => a3(J.shoulder, a3(m3(J.ant, 9), m3(J.s, 0.5)));     // on the shelf of the front delts
  // front rack, as in photos: upper arms level and pointing straight ahead, elbows fully bent so the forearms come back
  // alongside the upper arms, fanning out to hands just outside the shoulders. The wrist bends back about 90 degrees,
  // fingers up under the bar, which sits across the delts and the palms. Elbow ~30 degrees, wrist ~90: both inside real range
  const arms = J => { const o = {};
    for (const S of ["R", "L"]) { const ou = out3(J, S), sh = J["sh" + S];
      o[S] = { at: a3(a3(a3(sh, m3(J.ant, 9)), m3(J.s, -4)), m3(ou, 11.5)), pole: n3(a3(a3(m3(J.ant, 1), m3(ou, -0.75)), m3(J.s, 0.2))),
        wrist: true, hand: n3(a3(a3(m3(J.s, 1), m3(J.ant, -0.15)), m3(ou, -0.1))) }; }
    return o; };
  const openHands = () => {};
  let KNEE_Y = 0;
  const FIG = sideMove({
    id: "front-squat", frame: { k: 1.2, cx: 150, cy: 166 }, shadowR: 40, shadowX: -4,
    keys: { top: { h: 0 }, bot: { h: 1 } }, ghostKey: "bot",
    seq: [
      { label: "Sit down", dur: 2, from: "top", to: "bot", ease: "inOut", effort: 0.8 },
      { label: "Pause", dur: 0.4, from: "bot", to: "bot", effort: 0.9 },
      { label: "Stand", dur: 1, from: "bot", to: "top", ease: "inOut", effort: 1 },
      { label: "Top", dur: 0.4, from: "top", to: "top", effort: 0.3 },
    ],
    muscles: { quads: 1, glutes: 0.7, core: 0.4, erectors: 0.3 },
    spec: p => { const g = geo(p.h);
      return { pelvis: [g.px, g.py, 0], spine: tilt2(g.th), lat: FACE_RIGHT, head: g.th * 0.3, legs, arms }; },
    draw(J, p, ctx, P) {
      openHands(J);
      const y = P([0, KNEE_Y, 0])[1], deep = p.h > 0.97, c = barC(J), e = P(J.elbowL), cp = P(c);
      return {
        back: [cueLine([28, y], [250, y], deep)],
        items: barEndR(P, c, 22.5),
        labels: [
          { at: [28, y - 5], text: "BELOW PARALLEL", on: deep, anchor: "start" },
          { at: [P(J.head)[0] - 22, P(J.head)[1] - 2], text: "UPPER ARMS LEVEL", on: true, anchor: "end" },
          { at: [P(J.pelvis)[0] - 18, P(J.pelvis)[1] - 36], text: "STAY TALL", on: ctx.phase === "Stand", anchor: "end" },
        ],
      };
    },
  });
  KNEE_Y = FIG.build({ h: 1 }, { mus: { __id: "c" }, phase: "", pt: 0, seg: null, uid: "c" }).J.kneeL[1];
  FIG._openHands = openHands;
})();

/* ---- Dumbbell curls: elbows pinned at the sides, palms forward, no swing ---- */
(() => {
  const S0 = tilt2(1), PEL = [0, 91.2, 0];
  sideMove({
    id: "db-curl", frame: { k: 1.2, cx: 150, cy: 158 },
    keys: { down: { a: 5 }, up: { a: 146 } }, ghostKey: "up",
    seq: [
      { label: "Curl", dur: 1, from: "down", to: "up", ease: "inOut", effort: 1 },
      { label: "Squeeze", dur: 0.4, from: "up", to: "up", effort: 1 },
      { label: "Lower", dur: 2, from: "up", to: "down", ease: "inOut", effort: 0.7 },
      { label: "Reset", dur: 0.3, from: "down", to: "down", effort: 0.3 },
    ],
    muscles: { biceps: 1, forearms: 0.5 },
    spec: p => ({
      pelvis: PEL, spine: S0, lat: FACE_RIGHT, legs: standLegs(0),
      arms: J => {
        const out = {};
        for (const S of ["R", "L"]) {
          const ou = out3(J, S), sh = J["sh" + S];
          const E = a3(sh, a3([31 * Math.sin(5 * D2R), -31 * Math.cos(5 * D2R), 0], m3(ou, -1.5)));
          const a = p.a * D2R, G = a3(E, a3([33 * Math.sin(a), -33 * Math.cos(a), 0], m3(ou, 15 - 16)));
          out[S] = via(J, S, E, G);
        }
        return out;
      },
    }),
    draw(J, p, ctx, P) {
      const sh = P(J.shL), hp = P(J.pelvis), g = P(J.gripL), e = P(J.elbowL);
      return {
        back: [pth(`M${P2([sh[0] - 20, sh[1] - 12])}V${r1(hp[1] + 6)}`, "cue on")],
        items: [{ depth: 999, tag: "dbL", els: hexEnd(g, 8.5, "iron") }, { depth: -999, tag: "dbR", els: hexEnd(P(J.gripR), 8.5, "iron-dim") }],
        labels: [
          { at: [sh[0] - 24, sh[1] - 4], text: "STILL TORSO", on: true, anchor: "end" },
          { at: [e[0] - 26, e[1] + 6], text: "ELBOWS STAY", on: ctx.phase === "Curl" || ctx.phase === "Squeeze", anchor: "end" },
        ],
      };
    },
  });
})();

/* ---- Dumbbell bench press: flat bench, dumbbells beside the chest with the forearms vertical,
   press up and slightly together over the shoulders ---- */
(() => {
  const cam = camera3(0, 150, FLOOR_B, 0), P = cam.P;
  const PX = 40, PELVIS = [PX, BENCH.top + 12.4, 0];
  const S = n3([-1, -0.07, 0]);
  const legs = plantedLegs(PX + 34);
  const base = solve3({ pelvis: PELVIS, spine: S, lat: SUPINE_LAT, head: -12, arms: { R: { at: [0, 100, 0], pole: [0, -1, 0] }, L: { at: [0, 100, 0], pole: [0, -1, 0] } }, legs });
  const SH = base.shoulder;
  const spec = p => {
    const arms = {};
    for (const [Sd, sg] of [["R", 1], ["L", -1]]) {
      const out = m3(base.lat, sg), sh = base["sh" + Sd];
      const bot = a3(a3(base.T(0.72, 0, 10), m3(out, 31)), m3(base.s, -1));
      const top = a3(a3(sh, [0, 62.6, 0]), m3(out, -3));
      arms[Sd] = { at: mix3(top, bot, p.d), pole: a3([0.4, -1, 0], m3(out, 0.85)) };
    }
    return { pelvis: PELVIS, spine: S, lat: SUPINE_LAT, head: -12, arms, legs };
  };
  const FIG = {
    id: "db-bench-press", view: "SIDE",
    frame: { k: 1.42, cx: 168, cy: 188 },
    keys: { top: { d: 0 }, bot: { d: 1 } },
    seq: [
      { label: "Lower", dur: 2, from: "top", to: "bot", ease: "inOut", effort: 0.75 },
      { label: "Stretch", dur: 0.3, from: "bot", to: "bot", effort: 0.9 },
      { label: "Press", dur: 1, from: "bot", to: "top", ease: "inOut", effort: 1 },
      { label: "Squeeze", dur: 0.5, from: "top", to: "top", effort: 0.8 },
    ],
    ghostKey: "bot",
    muscles: { chest: 1, frontdelt: 0.55, triceps: 0.5 },
    build(p, ctx) {
      const J = solve3(spec(p));
      const items = [];
      for (const Sd of ["R", "L"]) { const near = Sd === "L"; items.push({ depth: near ? 998 : -998, tag: "db" + Sd, els: hexEnd(P(J["grip" + Sd]), 8.2, near ? "iron" : "iron-dim") }); }
      const back = [...floorEls(P([0, 0, 0])[1], 30, 270), floorShadow(ctx, P([PX - 10, 0, 0])[0], P([0, 0, 0])[1], 70, 0.8), ...flatBenchEls(P, PX - 96, PX + 22)];
      const els = back.concat(draw3D(J, cam, ctx.mus, items));
      const pad = a3(J.pelvis, m3(J.ant, -11.6)), below = d3(s3(J.elbowL, pad), J.ant) < 0;
      const lp = P([PX - 22, 24, 0]), tp = P([SH[0] + 1, SH[1] + 60, 0]);
      return { els, J, labels: [
        { at: [lp[0] - 10, lp[1]], text: "ELBOWS BELOW BENCH", on: below && p.d > 0.9, anchor: "middle" },
        { at: [tp[0] + 30, tp[1] + 4], text: "OVER SHOULDERS", on: p.d < 0.03, anchor: "start" },
      ] };
    },
  };
  calibrate3(cam, k => FIG.build(k, { mus: { __id: "cal" }, phase: "", pt: 0, seg: null, uid: "cal" }).J, sampleKeys(FIG));
  FIGS.push(FIG);
  FIG._def = { spec, bench: { x0: PX - 96, x1: PX + 22 } };
})();

/* ---- Seated machine presses (side): back pad, seat, handles on levers that pivot behind the lifter ---- */
function seatedPressMachine(o) {
  const SEAT = 46, PEL = [0, SEAT + 12.4, 0], TILT = o.tilt, S0 = tilt2(TILT);
  const legs = seatedLegs(38);
  const base = solve3({ pelvis: PEL, spine: S0, lat: FACE_RIGHT, legs, arms: { R: { at: [0, 0, 0], pole: [0, -1, 0] }, L: { at: [0, 0, 0], pole: [0, -1, 0] } } });
  const SH = base.shoulder;
  const handle = e => o.handle(SH, e);
  sideMove({
    id: o.id, frame: o.frame, shadowR: 36, shadowX: 4,
    keys: { start: { d: 0 }, end: { d: 1 } }, ghostKey: "end",
    seq: [
      { label: o.pushLabel, dur: 1, from: "start", to: "end", ease: "inOut", effort: 1 },
      { label: "Hold", dur: 0.4, from: "end", to: "end", effort: 0.8 },
      { label: "Return", dur: 2, from: "end", to: "start", ease: "inOut", effort: 0.6 },
      { label: "Stretch", dur: 0.3, from: "start", to: "start", effort: 0.3 },
    ],
    muscles: o.muscles,
    spec: p => ({ pelvis: PEL, spine: S0, lat: FACE_RIGHT, head: o.head || 0, legs,
      arms: J => { const g = handle(p.d), a = {};
        for (const S of ["R", "L"]) { const ou = out3(J, S); a[S] = { at: [g[0], g[1], ou[2] * o.half], pole: a3(o.pole(p.d), m3(ou, o.flare)) }; }
        return a; } }),
    draw(J, p, ctx, P) {
      const u = [Math.sin(TILT * D2R), Math.cos(TILT * D2R)];
      const padLen = o.padLen, yF = P([0, 0, 0])[1];
      const g = handle(p.d), gp = P([g[0], g[1], 0]), pv = P([PEL[0] - 24, o.pivotY(SH), 0]);
      const hub = [pth(`M${P2(gp)}L${P2(pv)}`, "iron-dim", "stroke-width:3"), pth(circle(pv, 4), "iron")];
      return {
        back: [...seatEls(P, -18, 22, SEAT, 0), slab(P, [PEL[0] - 13, SEAT], u, padLen, 6, [-1, 0])],
        items: [{ depth: -999, tag: "lever", els: hub }, { depth: 999, tag: "grip", els: [pth(circle(gp, 4.6), "iron"), pth(circle(gp, 1.6), "dot")] }],
        labels: o.labels(J, p, ctx, P, gp),
      };
    },
  });
}

/* ---- Machine chest press: handles at mid-chest, press straight out, return slowly to a stretch ---- */
seatedPressMachine({
  id: "machine-chest-press", frame: { k: 1.3, cx: 158, cy: 172 }, tilt: -6, padLen: 66, pushLabel: "Press",
  muscles: { chest: 1, frontdelt: 0.6, triceps: 0.55 }, half: 30, flare: 0.45,
  handle: (SH, e) => [lerp(SH[0] + 16, SH[0] + 60.5, sstep(e)), SH[1] - 9],
  pole: d => [-0.25, -1, 0], pivotY: SH => SH[1] - 22,
  labels: (J, p, ctx, P, gp) => [
    { at: [gp[0] + (p.d < 0.5 ? 22 : -42), gp[1] + (p.d < 0.5 ? -24 : 20)], text: p.d < 0.03 ? "HANDLES MID-CHEST" : p.d > 0.97 ? "NO LOCKOUT" : "", on: true, anchor: "start" },
    { at: [P(J.shoulder)[0] - 30, P(J.shoulder)[1] - 4], text: "BLADES BACK", on: true, anchor: "end" },
    { at: [P(J.head)[0] + 20, P(J.head)[1] - 12], text: ctx.phase === "Return" ? "SLOW RETURN" : "", on: true, anchor: "start" },
  ],
});

/* ---- Machine shoulder press: handles start at shoulder height, press up without a shrug ---- */
seatedPressMachine({
  id: "machine-shoulder-press", frame: { k: 1.2, cx: 154, cy: 156 }, tilt: -4, padLen: 92, pushLabel: "Press", head: 0,
  muscles: { frontdelt: 1, delts: 0.7, triceps: 0.55 }, half: 31, flare: 0.5,
  handle: (SH, e) => [SH[0] + 8, lerp(SH[1] + 6, SH[1] + 60.5, sstep(e))],
  pole: d => [0.05, -1, 0], pivotY: SH => SH[1] + 34,
  labels: (J, p, ctx, P, gp) => [
    { at: [gp[0] + 24, gp[1] + 2], text: p.d < 0.03 ? "HANDLES AT SHOULDERS" : "", on: true, anchor: "start" },
    { at: [P(J.shoulder)[0] + 26, P(J.shoulder)[1] + 22], text: ctx.phase === "Press" ? "NO SHRUG" : "", on: true, anchor: "start" },
    { at: [P(J.pelvis)[0] - 34, P(J.pelvis)[1] - 30], text: ctx.phase === "Return" ? "CONTROLLED LOWER" : "", on: true, anchor: "end" },
  ],
});

/* ---- Seated dumbbell shoulder press: bells at ear level with the forearms vertical, press up over the shoulders ---- */
(() => {
  const SEAT = 46, PEL = [0, SEAT + 12.4, 0], TILT = -7, S0 = tilt2(TILT);
  const legs = seatedLegs(38);
  const base = solve3({ pelvis: PEL, spine: S0, lat: FACE_RIGHT, legs, arms: { R: { at: [0, 0, 0], pole: [0, -1, 0] }, L: { at: [0, 0, 0], pole: [0, -1, 0] } } });
  const SH = base.shoulder;
  sideMove({
    id: "db-shoulder-press", frame: { k: 1.2, cx: 154, cy: 156 }, shadowR: 36, shadowX: 4,
    keys: { start: { d: 0 }, top: { d: 1 } }, ghostKey: "top",
    seq: [
      { label: "Press", dur: 1.1, from: "start", to: "top", ease: "inOut", effort: 1 },
      { label: "Lockout", dur: 0.4, from: "top", to: "top", effort: 0.6 },
      { label: "Lower", dur: 1.8, from: "top", to: "start", ease: "inOut", effort: 0.7 },
      { label: "Ears", dur: 0.3, from: "start", to: "start", effort: 0.3 },
    ],
    muscles: { frontdelt: 1, delts: 0.7, triceps: 0.55 },
    spec: p => ({ pelvis: PEL, spine: S0, lat: FACE_RIGHT, head: 0, legs,
      arms: J => { const a = {};
        for (const S of ["R", "L"]) { const ou = out3(J, S), sh = J["sh" + S];
          const bot = a3(a3(sh, [3, 10, 0]), m3(ou, 21)), top = a3(a3(sh, [1, 63.3, 0]), m3(ou, -2));
          a[S] = { at: mix3(bot, top, sstep(p.d)), pole: a3(mix3([0.2, -1, 0], [0.1, -0.5, 0], p.d), m3(ou, 0.6)) }; }
        return a; } }),
    draw(J, p, ctx, P) {
      const u = [Math.sin(TILT * D2R), Math.cos(TILT * D2R)];
      const items = [];
      for (const S of ["R", "L"]) { const near = S === "L"; items.push({ depth: near ? 998 : -998, tag: "db" + S, els: hexEnd(P(J["grip" + S]), 8.2, near ? "iron" : "iron-dim") }); }
      const rib = P(J.T(0.3, 0, 12)), gL = P(J.gripL);
      return {
        back: [...seatEls(P, -18, 22, SEAT, 0), slab(P, [PEL[0] - 13, SEAT], u, 66, 6, [-1, 0])],
        items,
        labels: [
          { at: [rib[0] + 26, rib[1] + 4], text: "RIBS DOWN", on: true, anchor: "start" },
          { at: [gL[0] + 24, gL[1] + 4], text: p.d < 0.03 ? "BELLS AT EARS" : p.d > 0.97 ? "NEARLY STRAIGHT" : "", on: p.d < 0.03 || p.d > 0.97, anchor: "start" },
        ],
      };
    },
  });
})();

/* ---- Pec deck (3/4 front): seated, handles at chest height, elbows slightly bent; hug the arms together and open slowly ---- */
(() => {
  const cam = camera3(8, 150, FLOOR_C, -26), P = cam.P;
  const SEAT = 46, PEL = [0, SEAT + 12.4, 0], R = 60;
  const legs = (() => { const l = {}; for (const [S, sg] of [["R", 1], ["L", -1]]) l[S] = { ankle: [sg * 14, 8.4, 40], pole: [sg * 0.1, 1, 0.2], foot: [sg * 0.1, 0, 1] }; return l; })();
  const base = solve3({ pelvis: PEL, spine: [0, 1, 0], legs, arms: { R: { at: [20, 50, 20], pole: [0, -1, 0] }, L: { at: [-20, 50, 20], pole: [0, -1, 0] } } });
  const GY = base.shoulder[1] - 9;
  const spec = p => ({ pelvis: PEL, spine: [0, 1, 0], head: 0, legs,
    arms: J => { const o = {};
      for (const S of ["R", "L"]) { const ou = out3(J, S), sh = J["sh" + S], a = p.phi * D2R;
        o[S] = { at: a3([sh[0], GY, sh[2]], a3(m3(ou, R * Math.sin(a)), [0, 0, R * Math.cos(a) - 2])), pole: a3(ou, [0, -0.3, -0.35]) }; }
      return o; } });
  const FIG = {
    id: "pec-deck", view: "3/4 FRONT", frame: { k: 1.2, cx: 150, cy: 168 },
    keys: { open: { phi: 84 }, shut: { phi: 6 } }, ghostKey: "shut",
    seq: [
      { label: "Hug", dur: 1, from: "open", to: "shut", ease: "inOut", effort: 1 },
      { label: "Squeeze", dur: 0.8, from: "shut", to: "shut", effort: 1 },
      { label: "Open", dur: 2.2, from: "shut", to: "open", ease: "inOut", effort: 0.6 },
      { label: "Stretch", dur: 0.3, from: "open", to: "open", effort: 0.3 },
    ],
    muscles: { chest: 1, frontdelt: 0.45 },
    build(p, ctx) {
      const J = solve3(spec(p)), yF = P([0, 0, 0])[1], items = [];
      const pad = obox3(cam, [0, SEAT + 36, -13], [15, 38, 0], [0, 0, 0], [0, 0, 0], "iron");
      void pad;
      items.push({ depth: cam.depth([0, SEAT + 36, -22]) - 60, tag: "backpad", els: box3(cam, [-15, SEAT + 2, -20], [15, SEAT + 72, -12], "iron") });
      items.push({ depth: cam.depth([0, SEAT, 0]) - 59, tag: "seat", els: box3(cam, [-17, SEAT - 6, -14], [17, SEAT, 18], "iron") });
      for (const S of ["R", "L"]) {
        const sx = S === "R" ? 1 : -1, g = J["grip" + S], pv = [sx * 18, GY, -24];
        items.push({ depth: cam.depth(g) + 2, tag: "lev" + S, els: [pth(`M${P2(P(pv))}L${P2(P(g))}`, "iron-dim", "stroke-width:3"), pth(circle(P(g), 3.6), "iron")] });
        items.push({ depth: cam.depth(pv) - 58, tag: "pv" + S, els: [pth(circle(P(pv), 4), "iron")] });
      }
      const back = [...floorEls(yF, 30, 270), floorShadow(ctx, 150, yF, 40, 0.8, 0.3)];
      const els = back.concat(draw3D(J, cam, ctx.mus, items));
      return { els, J, labels: [
        { at: [150, 76], text: "SOFT ELBOWS", on: true, anchor: "middle" },
        { at: [150, 92], text: ctx.phase === "Squeeze" ? "SQUEEZE" : ctx.phase === "Stretch" ? "STRETCH" : "", on: true, anchor: "middle" },
      ] };
    },
  };
  calib(cam, FIG); FIGS.push(FIG);
})();

/* ---- Neutral-grip lat pulldown: close parallel handle, slight lean, elbows down and in to the ribs ---- */
(() => {
  const cam = camera3(0, 150, FLOOR_C, 0), P = cam.P;
  const LEAN = 14, S0 = n3([-Math.sin(LEAN * D2R), Math.cos(LEAN * D2R), 0]);
  const SEAT = 46, PELVIS = [0, SEAT + 12.4, 0];
  const legs = {};
  for (const [S, z] of [["R", -12], ["L", 12]]) legs[S] = { ankle: [44, 8.4, z], pole: [1, 1, 0], foot: [1, 0, 0] };
  const base = solve3({ pelvis: PELVIS, spine: S0, lat: FACE_RIGHT, head: 4, legs, arms: { R: { at: [0, 200, 0], pole: [0, -1, 0] }, L: { at: [0, 200, 0], pole: [0, -1, 0] } } });
  const SH = base.shoulder, CH = a3(base.T(0.88, 0, 11.5), m3(base.ant, 2.6));
  const TOP = [SH[0] + 8, SH[1] + 58], BOT = [CH[0] + 2, CH[1] - 2];
  const PULLEY = [TOP[0], 236, 0];
  const spec = p => ({
    pelvis: PELVIS, spine: S0, lat: FACE_RIGHT, head: 4, legs,
    arms: J => {
      const o = {}, bar = [lerp(TOP[0], BOT[0], p.d), lerp(TOP[1], BOT[1], p.d), 0];
      for (const S of ["R", "L"]) { const ou = out3(J, S); o[S] = { at: a3(bar, m3(ou, 7)), pole: a3([-0.35, -1, 0], m3(ou, 1.4)) }; }
      return o;
    },
  });
  const FIG = {
    id: "neutral-lat-pulldown", view: "SIDE",
    frame: { k: 1.02, cx: 160, cy: 134 },
    keys: { top: { d: 0 }, bot: { d: 1 } },
    seq: [
      { label: "Pull", dur: 1, from: "top", to: "bot", ease: "inOut", effort: 1 },
      { label: "Squeeze", dur: 0.4, from: "bot", to: "bot", effort: 1 },
      { label: "Slow up", dur: 2.4, from: "bot", to: "top", ease: "inOut", effort: 0.7 },
      { label: "Stretch", dur: 0.4, from: "top", to: "top", effort: 0.4 },
    ],
    ghostKey: "bot",
    muscles: { lats: 1, midback: 0.5, biceps: 0.5 },
    build(p, ctx) {
      const J = solve3(spec(p)), yF = P([0, 0, 0])[1];
      const bar = [lerp(TOP[0], BOT[0], p.d), lerp(TOP[1], BOT[1], p.d), 0];
      const lift = p.d * (TOP[1] - BOT[1]) * 0.55;
      const col = P([70, 250, 0]), pl = P(PULLEY);
      const seat = [
        pth(roundRect(P([-16, SEAT, 0])[0], P([0, SEAT, 0])[1], 32, 6, 2), "iron"),
        pth(`M${P2(P([0, SEAT - 6, 0]))}V${r1(yF)}`, "line-dim"),
        pth(circle(P([38, SEAT + 30, 0]), 5.5), "iron"),
        pth(`M${P2(P([38, SEAT + 30, 0]))}L${P2(P([70, SEAT + 24, 0]))}`, "line-dim"),
      ];
      const back = [...floorEls(yF, 30, 270), floorShadow(ctx, 150, yF, 40), ...towerSide(P, 70, 106, 250, lift, []),
        pth(`M${P2(col)}L${P2([pl[0], col[1]])}`, "iron-dim", "stroke-width:3"), pth(circle(pl, 4.5), "iron"), ...seat];
      const front = { depth: 999, tag: "bar", els: [pth(`M${P2(pl)}L${P2(P(bar))}`, "cable"), pth(circle(P(bar), 3.4), "iron"), pth(circle(P(bar), 1.3), "dot")] };
      const els = back.concat(draw3D(J, cam, ctx.mus, [front]));
      const ch = P(CH);
      return { els, J, labels: [
        { at: [ch[0] + 14, ch[1] + 4], text: "TO CHEST", on: p.d > 0.97, anchor: "start" },
        { at: [P(J.shoulder)[0] - 34, P(J.shoulder)[1] + 46], text: "ELBOWS TO RIBS", on: ctx.phase === "Pull" || ctx.phase === "Squeeze", anchor: "end" },
      ] };
    },
  };
  calib(cam, FIG); FIGS.push(FIG);
  FIG._def = { spec, PULLEY, SEAT };
})();

/* ---- Straight-arm pulldown: hinge a little, soft elbows, sweep the bar from above the head to the thighs ---- */
(() => {
  const cam = camera3(0, 150, FLOOR_C, 0), P = cam.P;
  const PEL = [-8, hipY(-8, 165), 0], S0 = tilt2(20), R = 60.5, EXIT = [58, 226, 0];
  const grip = (J, S, th) => { const ou = out3(J, S), sh = J["sh" + S]; return a3(a3(sh, [R * Math.sin(th * D2R), -R * Math.cos(th * D2R), 0]), m3(ou, 2)); };
  const spec = p => ({ pelvis: PEL, spine: S0, lat: FACE_RIGHT, head: 6, legs: standLegs(0),
    arms: J => { const o = {}; for (const S of ["R", "L"]) o[S] = { at: grip(J, S, p.th), pole: a3([0, -1, 0], m3(out3(J, S), 0.15)) }; return o; } });
  let REST = 0;
  const FIG = {
    id: "straight-arm-pulldown", view: "SIDE", frame: { k: 1.08, cx: 166, cy: 142 },
    keys: { up: { th: 128 }, down: { th: 14 } }, ghostKey: "down",
    seq: [
      { label: "Sweep", dur: 1.1, from: "up", to: "down", ease: "inOut", effort: 1 },
      { label: "Squeeze", dur: 0.5, from: "down", to: "down", effort: 1 },
      { label: "Return", dur: 2, from: "down", to: "up", ease: "inOut", effort: 0.6 },
      { label: "Stretch", dur: 0.3, from: "up", to: "up", effort: 0.3 },
    ],
    muscles: { lats: 1, triceps: 0.3, core: 0.3 },
    build(p, ctx) {
      const J = solve3(spec(p)), yF = P([0, 0, 0])[1];
      const G = mix3(J.gripR, J.gripL, 0.5), lift = liftOf(EXIT, G, REST);
      const els = [...floorEls(yF, 30, 270), floorShadow(ctx, 150, yF, 36), ...towerSide(P, 62, 98, 250, lift, [EXIT])]
        .concat(draw3D(J, cam, ctx.mus, [{ depth: 999, tag: "bar", els: [pth(`M${P2(P(EXIT))}L${P2(P(G))}`, "cable"), pth(circle(P(G), 3.4), "iron"), pth(circle(P(G), 1.3), "dot")] }]));
      const E = P(J.elbowL), g = P(G);
      return { els, J, labels: [
        { at: [P(J.pelvis)[0] - 30, P(J.shoulder)[1] - 4], text: "SOFT ELBOWS", on: true, anchor: "end" },
        { at: [g[0] + 12, g[1] + 16], text: p.th < 18 ? "TO THIGHS" : "", on: true, anchor: "start" },
      ] };
    },
  };
  { const Ju = solve3(spec(FIG.keys.up)); REST = l3(s3(mix3(Ju.gripR, Ju.gripL, 0.5), EXIT)); }
  calib(cam, FIG); FIGS.push(FIG);
})();

/* ---- T-bar / machine row: chest on the pad, neutral handles, pull to the lower ribs, squeeze, lower under control ---- */
(() => {
  const S0 = tilt2(45), PEL = [-8, 74, 0];
  const legs = {};
  for (const [S, z] of [["R", -11], ["L", 11]]) legs[S] = { ankle: [-46, 8.4, z], pole: [1, 0.3, 0], foot: [1, 0, 0] };
  let PIV = null;
  sideMove({
    id: "tbar-row", frame: { k: 1.2, cx: 160, cy: 170 }, shadowR: 40,
    keys: { hang: { d: 0 }, top: { d: 1 } }, ghostKey: "top",
    seq: [
      { label: "Pull", dur: 1, from: "hang", to: "top", ease: "inOut", effort: 1 },
      { label: "Squeeze", dur: 0.6, from: "top", to: "top", effort: 1 },
      { label: "Lower", dur: 1.8, from: "top", to: "hang", ease: "inOut", effort: 0.7 },
      { label: "Stretch", dur: 0.3, from: "hang", to: "hang", effort: 0.3 },
    ],
    muscles: { lats: 1, midback: 1, biceps: 0.4, reardelt: 0.4 },
    spec: p => ({ pelvis: PEL, spine: S0, lat: FACE_RIGHT, head: 14, legs,
      arms: J => { const o = {};
        for (const S of ["R", "L"]) { const ou = out3(J, S), sh = J["sh" + S];
          const hang = a3(sh, [0, -62, 0]), rib = a3(J.T(0.56, 0, 4), m3(ou, 8));
          o[S] = { at: mix3(a3(hang, m3(ou, 1)), rib, p.d), pole: a3([-0.45, 1, 0], m3(ou, 0.25)) }; }
        return o; } }),
    draw(J, p, ctx, P) {
      const u = [Math.sin(45 * D2R), Math.cos(45 * D2R)], n = [J.ant[0], J.ant[1]];
      const start = J.T(-0.05, 0, 12.6), pad = slab(P, [start[0], start[1]], u, 62, 7, n);
      const yF = P([0, 0, 0])[1], mid = P(J.T(0.4, 0, 22));
      const g = P(J.gripL);
      if (!PIV) PIV = [a3(J.gripL, [0, 0, 0])[0] + 58, 20];
      const pv = P([PIV[0], PIV[1], 0]);
      const hornAt = (a, b) => { const d = Math.hypot(b[0] - a[0], b[1] - a[1]); return [a[0] + (b[0] - a[0]) * 20 / d, a[1] + (b[1] - a[1]) * 20 / d]; };
      return {
        back: [pth(`M${P2(mid)}L${r1(mid[0])} ${r1(yF)}`, "line-dim"), pth(roundRect(mid[0] - 30, yF - 3, 60, 3, 1), "iron-dim"),
          pth(`M${P2(pv)}L${r1(pv[0])} ${r1(yF)}`, "line-dim"), pth(roundRect(pv[0] - 26, yF - 3, 52, 3, 1), "iron-dim")],
        items: [
          { depth: 0.2, tag: "pad", els: [pad] },
          { depth: 997, tag: "lever", els: [pth(`M${P2(g)}L${P2(pv)}`, "iron-dim", "stroke-width:3.4"), pth(circle(pv, 4.4), "iron"), pth(circle(hornAt(g, pv), 15), "iron-glass"), pth(circle(hornAt(g, pv), 2.2), "iron")] },
          { depth: 999, tag: "grip", els: [pth(circle(g, 4.6), "iron"), pth(circle(g, 1.6), "dot")] },
        ],
        labels: [
          { at: [P(J.T(0.9, 0, 14))[0] + 16, P(J.T(0.9, 0, 14))[1] + 8], text: "CHEST ON PAD", on: true, anchor: "start" },
          { at: [g[0] - 18, g[1] + 22], text: p.d > 0.96 ? "TO LOWER RIBS" : "", on: true, anchor: "end" },
          { at: [P(J.shoulder)[0] - 20, P(J.shoulder)[1] - 30], text: "SQUEEZE", on: ctx.phase === "Squeeze", anchor: "middle" },
        ],
      };
    },
  });
})();

/* ---- Dumbbell reverse lunge: bells at the sides, the back foot steps long and lands on the toes,
   the back knee drops toward the floor, the front shin stays near vertical ---- */
(() => {
  const FRONT = [10, 8.4, 11];
  const T_HOME = [24, 2.8], T_BACK = [-66, 2.8];
  const PEL_TOP = [9, 91.2], PEL_LAND = [-16, 72], PEL_BOT = [-30, 50.5];
  const at = u => {
    const s1 = clamp(u, 0, 1), s2 = clamp(u - 1, 0, 1), e1 = sstep(s1), e2 = sstep(s2);
    let toe, th, pel;
    if (u <= 1) {
      toe = [lerp(T_HOME[0], T_BACK[0], e1), T_HOME[1] + 9 * bump(s1)];
      th = lerp(0, 38, e1);
      pel = [lerp(PEL_TOP[0], PEL_LAND[0], e1), lerp(PEL_TOP[1], PEL_LAND[1], e1)];
    } else {
      toe = T_BACK; th = lerp(38, 64, e2);
      pel = [lerp(PEL_LAND[0], PEL_BOT[0], e2), lerp(PEL_LAND[1], PEL_BOT[1], e2)];
    }
    return { toe, th, pel };
  };
  const spec = p => {
    const a = at(p.u), pel = [a.pel[0], a.pel[1], 0];
    const ank = ankleOnToe([a.toe[0], a.toe[1], -11], a.th);
    const swing = p.u < 1;
    const back = legAt(swing ? reachFrom(a3(pel, [0, 0, -8.6]), ank, LEGLEN - 0.8) : ank, a.th, [0.4, -1, 0]);
    return { pelvis: pel, spine: tilt2(lerp(2, 8, sstep(p.u / 2))), lat: FACE_RIGHT, head: 2,
      legs: { L: { ankle: FRONT, pole: [1, 0.2, 0], foot: [1, 0, 0] }, R: back },
      arms: hangingArms(0, 21) };
  };
  sideMove({
    id: "db-reverse-lunge", frame: { k: 1.14, cx: 140, cy: 175 }, shadowR: 54, shadowX: -12,
    keys: { top: { u: 0 }, land: { u: 1 }, bot: { u: 2 } }, ghostKey: "bot",
    seq: [
      { label: "Step back", dur: 0.9, from: "top", to: "land", ease: "inOut", effort: 0.5 },
      { label: "Lower", dur: 1.1, from: "land", to: "bot", ease: "inOut", effort: 0.8 },
      { label: "Drive", dur: 0.9, from: "bot", to: "land", ease: "inOut", effort: 1 },
      { label: "Step in", dur: 0.7, from: "land", to: "top", ease: "inOut", effort: 0.6 },
      { label: "Tall", dur: 0.4, from: "top", to: "top", effort: 0.2 },
    ],
    muscles: { quads: 1, glutes: 1, core: 0.3 },
    spec,
    draw(J, p, ctx, P) {
      const yF = P([0, 0, 0])[1], bottom = p.u > 1.95, drive = ctx.phase === "Drive";
      const fa = P(FRONT), bk = P(J.kneeR), heel = P([FRONT[0] - 2.5, 0, 0]);
      return {
        back: p.u > 1.3 ? [cueLine([fa[0], yF], [fa[0], yF - 66], bottom), cueLine([bk[0] - 22, yF - 1.5], [bk[0] + 14, yF - 1.5], bottom)] : [],
        items: dbItems(P, J),
        labels: [
          { at: [fa[0] + 5, yF - 62], text: p.u > 1.3 ? "SHIN VERTICAL" : "", on: bottom, anchor: "start" },
          { at: [bk[0] - 4, yF + 12], text: p.u > 1.3 ? "KNEE TO FLOOR" : "", on: bottom, anchor: "middle" },
          { at: [P(J.head)[0] - 22, P(J.head)[1] - 14], text: "TALL", on: true, anchor: "end" },
        ],
        dots: [{ at: [heel[0], yF - 4], on: drive }],
        count: "LEFT LEG",
      };
    },
  });
})();

/* ---- Hack squat: back on the sled pad, feet fixed forward on the platform, thighs past parallel, heels down ---- */
(() => {
  // foot plate tilted up toward the toes, like the real machine; the feet lie flat on it
  const TH = 24 * D2R, DP = [Math.cos(TH), Math.sin(TH), 0], NP = [-Math.sin(TH), Math.cos(TH), 0];
  const LIFT = 6.8, ANK_Y = 11.4 + LIFT, ANK = [0, ANK_Y, 0];
  const PQ = a3(ANK, m3(NP, -8.4));                                    // plate surface under the ankle
  const TOP = [-47.5, 79.5 + LIFT], BOT = [-15, 51 + LIFT];
  const S = n3([TOP[0] - BOT[0], TOP[1] - BOT[1], 0]);               // up the rail, back toward the pad
  const hipAt = h => [lerp(TOP[0], BOT[0], h), lerp(TOP[1], BOT[1], h)];
  const legs = {};
  for (const [Sd, z] of [["R", -15], ["L", 15]]) legs[Sd] = { ankle: [0, ANK_Y, z], pole: [1, 0.15, 0], foot: DP, sole: [-NP[0], -NP[1], 0] };
  let KNEE_Y = 0;
  const FIG = sideMove({
    id: "hack-squat", frame: { k: 1.2, cx: 134, cy: 168 }, shadowR: 44, shadowX: -8,
    keys: { top: { h: 0 }, bot: { h: 1 } }, ghostKey: "bot",
    seq: [
      { label: "Lower", dur: 2, from: "top", to: "bot", ease: "inOut", effort: 0.8 },
      { label: "Pause", dur: 0.4, from: "bot", to: "bot", effort: 0.9 },
      { label: "Press", dur: 1, from: "bot", to: "top", ease: "inOut", effort: 1 },
      { label: "Top", dur: 0.4, from: "top", to: "top", effort: 0.3 },
    ],
    muscles: { quads: 1, glutes: 0.6, hams: 0.3 },
    spec: p => { const h = hipAt(p.h);
      return { pelvis: [h[0], h[1], 0], spine: S, lat: FACE_RIGHT, head: 0, legs,
        arms: J => { const o = {}; for (const Sd of ["R", "L"]) { const ou = out3(J, Sd); o[Sd] = { at: a3(a3(a3(J["sh" + Sd], m3(J.ant, 12)), m3(J.s, 1)), m3(ou, 11)), pole: a3(a3(m3(J.s, -1), m3(ou, 0.5)), m3(J.ant, 0.3)) }; } return o; } }; },
    draw(J, p, ctx, P) {
      const back = m3(J.ant, -1), yF = P([0, 0, 0])[1];
      const a = a3(a3(J.pelvis, m3(back, 11.6)), m3(S, -12));
      const pad = slab(P, [a[0], a[1]], [S[0], S[1]], 84, 6, [back[0], back[1]]);
      const h0 = a3(J.pelvis, m3(back, 20)), railAt = y => P(a3(h0, m3(S, (y - h0[1]) / S[1]))), r0 = railAt(PQ[1] + 1), r1p = railAt(TOP[1] + 46);
      const kn = P([0, KNEE_Y, 0]), deep = p.h > 0.97;
      const pa0 = P(a3(PQ, m3(DP, -22))), pa1 = P(a3(PQ, m3(DP, 34)));
      const plat = slab(P, a3(a3(PQ, m3(DP, -22)), m3(NP, -3.2)), [DP[0], DP[1]], 56, 3.2, [NP[0], NP[1]]);
      const heel = P(a3(PQ, m3(DP, -6)));
      return {
        back: [pth(`M${P2(r0)}L${P2(r1p)}`, "line-dim", "stroke-width:2"), pth(`M${P2(pa0)}L${r1(pa0[0])} ${r1(yF)}M${P2(pa1)}L${r1(pa1[0])} ${r1(yF)}`, "line-dim"), pth(roundRect(pa0[0] - 8, yF - 3, pa1[0] - pa0[0] + 16, 3, 1), "iron-dim"),
          cueLine([30, kn[1]], [270, kn[1]], deep)],
        items: [{ depth: -5, tag: "pad", els: [pad] }, { depth: -4, tag: "plat", els: [plat] },
          { depth: 999, tag: "handle", els: [pth(`M${P2(P(a3(a3(J.shoulder, m3(J.s, 6)), m3(back, 4))))}L${P2(P(J.gripL))}`, "iron-dim", "stroke-width:3"), pth(circle(P(J.gripL), 3.6), "iron")] }],
        labels: [
          { at: [P(J.T(0.78, 0, 12))[0] + 26, P(J.T(0.78, 0, 12))[1] - 8], text: "BACK ON PAD", on: true, anchor: "start" },
          { at: [30, kn[1] - 5], text: "THIGHS PARALLEL", on: deep, anchor: "start" },
          { at: [pa1[0] + 8, pa1[1] + 6], text: "HEELS DOWN", on: p.h > 0.5, anchor: "start" },
        ],
      };
    },
  });
  KNEE_Y = FIG.build({ h: 1 }, { mus: { __id: "c" }, phase: "", pt: 0, seg: null, uid: "c" }).J.kneeL[1];
  FIG._plate = { PQ, DP, NP };
})();

/* ---- Cable glute kickback: hinge a little with hands on the frame, ankle strap on the low pulley,
   kick the leg straight back, squeeze, return slowly. Back stays flat ---- */
(() => {
  const PEL = [-6, 90, 0], S0 = tilt2(24), EXIT = [86, 22, 0];
  const legAng = a => { const r = a * D2R; return { ank: [PEL[0] + 80 * Math.sin(r), PEL[1] - 80 * Math.cos(r), 11], d: [Math.sin(r), -Math.cos(r), 0], f: [Math.cos(r), Math.sin(r), 0] }; };
  const spec = p => { const l = legAng(p.a);
    return { pelvis: PEL, spine: S0, lat: FACE_RIGHT, head: 8,
      legs: { R: { ankle: [0, 8.4, -11], pole: [1, 0.2, 0], foot: [1, 0, 0] }, L: { ankle: l.ank, pole: [1, 0.3, 0], foot: l.f, sole: l.d } },
      arms: J => { const o = {}; for (const Sd of ["R", "L"]) { const ou = out3(J, Sd); o[Sd] = { at: [J.shoulder[0] + 34, J.shoulder[1] - 30, ou[2] * 17], pole: a3([0.2, -1, 0], m3(ou, 0.4)) }; } return o; } };
  };
  let REST = 0;
  sideMove({
    id: "cable-glute-kickback", frame: { k: 1.0, cx: 176, cy: 150 }, shadowR: 38, shadowX: -20,
    keys: { fwd: { a: 8 }, back: { a: -32 } }, ghostKey: "back",
    seq: [
      { label: "Kick back", dur: 1, from: "fwd", to: "back", ease: "inOut", effort: 1 },
      { label: "Squeeze", dur: 0.7, from: "back", to: "back", effort: 1 },
      { label: "Return", dur: 1.8, from: "back", to: "fwd", ease: "inOut", effort: 0.5 },
      { label: "Reset", dur: 0.3, from: "fwd", to: "fwd", effort: 0.2 },
    ],
    muscles: { glutes: 1, hams: 0.4, erectors: 0.25 },
    spec,
    draw(J, p, ctx, P) {
      const yF = P([0, 0, 0])[1], ank = P(J.ankleL);
      if (!REST) REST = l3(s3(solve3(spec({ a: 8 })).ankleL, EXIT));
      const lift = liftOf(EXIT, J.ankleL, REST);
      const sh = P(J.shoulder), hp = P(J.pelvis), post = P([J.shoulder[0] + 34, 0, 0]);
      const back = [...towerSide(P, 90, 126, 150, lift, [EXIT]),
        pth(`M${P2(post)}V${r1(sh[1] + 18)}`, "line-dim"), pth(roundRect(post[0] - 12, yF - 3, 24, 3, 1), "iron-dim"),
        cueLine([sh[0] - 14, sh[1] - 4], [hp[0] - 14, hp[1] + 2], true)];
      const cuff = { depth: 999, tag: "cuff", els: [pth(`M${P2(P(EXIT))}L${P2(ank)}`, "cable"), pth(circle(ank, 3.4), "iron")] };
      return {
        back, items: [cuff],
        labels: [
          { at: [sh[0] - 22, sh[1] - 14], text: "FLAT BACK", on: true, anchor: "end" },
          { at: [ank[0] - 8, ank[1] - 14], text: ctx.phase === "Squeeze" ? "SQUEEZE" : "", on: true, anchor: "end" },
          { at: [hp[0] - 30, hp[1] + 24], text: ctx.phase === "Return" ? "SLOW RETURN" : "", on: true, anchor: "end" },
        ],
      };
    },
  });
})();

/* ---- Leg press calf raise: balls of the feet on the bottom edge of the plate, knees nearly straight and unlocked;
   heels sink for the stretch, then press up onto the toes and pause. Only the ankles move ---- */
(() => {
  const HIP = [0, 56, 0], TR = 54 * D2R, S = n3([-Math.sin(TR), Math.cos(TR), 0]);
  const e1 = n3([-1, 1, 0]), e2 = n3([1, 1, 0]);                       // up the plate, into the plate
  const A0 = a3(HIP, m3([Math.sin(54 * D2R), Math.cos(54 * D2R), 0], 83));
  const c1 = d3(A0, e1) + 10, a2 = d3(A0, e2);
  const at2 = (x1, x2) => a3(m3(e1, x1), m3(e2, x2));
  const frameAt = phi => {
    const r = phi * D2R, cs = Math.cos(r), sn = Math.sin(r);
    const ankle = at2(c1 - 10 * cs + 5.4 * sn, a2);
    const fd = a3(m3(e1, cs), m3(e2, sn)), dn = a3(m3(e2, cs), m3(e1, -sn));
    const ball = a3(a3(ankle, m3(fd, 10)), m3(dn, 5.4));
    return { ankle, fd, dn, ball };
  };
  sideMove({
    id: "leg-press-calf-raise", frame: { k: 1.12, cx: 182, cy: 186 }, shadowR: 50, shadowX: 10,
    keys: { low: { phi: -18 }, high: { phi: 38 } }, ghostKey: "high",
    seq: [
      { label: "Press up", dur: 0.9, from: "low", to: "high", ease: "inOut", effort: 1 },
      { label: "Pause", dur: 0.7, from: "high", to: "high", effort: 1 },
      { label: "Lower 2s", dur: 2, from: "high", to: "low", ease: "inOut", effort: 0.6 },
      { label: "Stretch", dur: 0.6, from: "low", to: "low", effort: 0.4 },
    ],
    muscles: { calves: 1 },
    spec: p => { const f = frameAt(p.phi), legs = {};
      for (const [Sd, z] of [["R", -11], ["L", 11]]) legs[Sd] = { ankle: [f.ankle[0], f.ankle[1], z], pole: [-0.62, 0.78, z > 0 ? 0.3 : -0.3], foot: [f.fd[0], f.fd[1], 0], sole: [f.dn[0], f.dn[1], 0] };
      return { pelvis: HIP, spine: S, lat: FACE_RIGHT, head: 16, legs,
        arms: J => { const r = {}; for (const Sd of ["R", "L"]) { const ou = out3(J, Sd); r[Sd] = { at: a3(a3(HIP, m3(ou, 22)), [8, 4, 0]), pole: a3(m3(J.ant, -0.5), m3(ou, 1)) }; } return r; } }; },
    draw(J, p, ctx, P) {
      const f = frameAt(p.phi), yF = P([0, 0, 0])[1];
      const back = m3(J.ant, -1), u = [S[0], S[1]];
      const pa = a3(a3(HIP, m3(back, 9.6)), m3(S, -8));
      const seat = slab(P, [pa[0], pa[1]], u, 76, 6, [back[0], back[1]]);
      const plate = slab(P, [f.ball[0], f.ball[1]], [e1[0], e1[1]], 56, 5, [e2[0], e2[1]]);
      const base = a3(f.ball, m3(e2, 24)), r0 = P(a3(base, m3(e2, -130))), r1p = P(a3(base, m3(e2, 20)));
      const fl = P(a3(HIP, [-6, -22, 0])), fr = P(a3(base, m3(e2, 8)));
      const kn = P(J.kneeL), low = p.phi < -12, top = p.phi > 32;
      return {
        back: [pth(`M${P2(r0)}L${P2(r1p)}`, "line-dim", "stroke-width:2"), pth(`M${r1(fl[0] + 14)} ${r1(fl[1])}V${r1(yF)}`, "line-dim"), pth(`M${r1(fr[0])} ${r1(fr[1])}V${r1(yF)}`, "line-dim"),
          pth(roundRect(fl[0] - 6, yF - 3, 40, 3, 1), "iron-dim"), pth(roundRect(fr[0] - 20, yF - 3, 40, 3, 1), "iron-dim")],
        items: [{ depth: -5, tag: "seat", els: [seat] }, { depth: -4, tag: "plate", els: [plate] }],
        labels: [
          { at: [kn[0] + 26, kn[1] + 30], text: "KNEES UNLOCKED", on: true, anchor: "start" },
          { at: [P(f.ball)[0] + 30, P(f.ball)[1] + 30], text: low ? "FULL STRETCH" : top ? "PAUSE ON TOES" : "", on: low || top, anchor: "start" },
        ],
      };
    },
  });
})();

/* ---- Plank (forearms): one straight line from the heels to the head, elbows under the shoulders, a timer ---- */
(() => {
  const HOLD = 60, AX = -58;
  const G = plank(AX), SY = 34;
  const ang = G.angleForShoulderY(SY), sh0 = G.shoulderAt(ang);
  const phases = [
    { label: "Brace", dur: 1, effort: 0.6 },
    { label: "Hold", dur: 12, effort: 1 },
    { label: "Rest", dur: 1.4, effort: 0.1 },
  ];
  holdMove({
    id: "plank", frame: { k: 1.3, cx: 164, cy: 214 }, shadowR: 70, shadowFlat: 0.1,
    phases, muscles: { core: 1, glutes: 0.5, frontdelt: 0.4, quads: 0.3 },
    spec: (a, t) => G.spec(ang, 6, J => { const o = {};
      for (const S of ["R", "L"]) { const ou = out3(J, S); o[S] = plantHand([sh0[0] + 24, 3.4, ou[2] * 18], a3([-1, -0.3, 0], m3(ou, -0.1)), [1, 0, 0]); }
      return o; }),
    draw(J, a, ctx, P) {
      const hold = a.i === 1, sec = holdClock(a, 1, HOLD);
      const sh = P(J.shoulder), yF = P([0, 0, 0])[1], el = P(J.elbowL);
      return {
        back: [bodyLine(P, J, hold), cueLine([el[0], sh[1] - 4], [el[0], yF], hold)],
        labels: [
          { at: [P(J.pelvis)[0] - 6, P(J.pelvis)[1] - 50], text: "ONE LINE", on: hold, anchor: "middle" },
          { at: [el[0] + 18, yF + 15], text: "ELBOWS UNDER SHOULDERS", on: hold, anchor: "end" },
        ],
        count: `${mmss(sec)} / ${mmss(HOLD)}`,
        tempoLabel: hold ? `Hold · ${mmss(sec)}` : null,
      };
    },
  });
})();

/* ---- Side plank: on one forearm, feet stacked, hips lifted so the body is one straight line; a timer ---- */
(() => {
  const HOLD = 30, AX = -62, M = [AX, 11.5];
  const LEN = LEGLEN - 0.6;
  const a0 = Math.asin((51.5 - M[1]) / (LEN + B.sh)) / D2R, u = [Math.cos(a0 * D2R), Math.sin(a0 * D2R), 0];
  const PEL = a3([M[0], M[1], 0], m3(u, LEN));
  const shx = a3(PEL, m3(u, B.sh))[0];
  const phases = [
    { label: "Set", dur: 1, effort: 0.6 },
    { label: "Hold", dur: 9, effort: 1 },
    { label: "Rest", dur: 1.4, effort: 0.1 },
  ];
  holdMove({
    id: "side-plank", frame: { k: 1.3, cx: 164, cy: 206 }, shadowR: 70, shadowFlat: 0.1,
    phases, muscles: { core: 1, abductors: 0.5, delts: 0.4 },
    spec: (a, t) => ({ pelvis: PEL, spine: u, lat: [0, -1, 0], head: 2,
      legs: { R: { ankle: [AX, 6.5, 0], pole: [0, 0, 1], foot: [0, 0, 1], sole: [-1, 0, 0] }, L: { ankle: [AX, 15.5, 0], pole: [0, 0, 1], foot: [0, 0, 1], sole: [-1, 0, 0] } },
      arms: J => ({
        R: plantHand([J.shR[0], 3.4, 26], [0, -1, -0.5], [0, 0, 1]),
        L: { at: a3(J.shL, [0, B.ua + B.grip - 1.2, 0]), pole: [0, 0, 1] },
      }) }),
    draw(J, a, ctx, P) {
      const hold = a.i === 1, sec = holdClock(a, 1, HOLD);
      const A = P(a3([AX, 11.5, 0], [0, 0, 0])), Sx = P(J.shoulder), yF = P([0, 0, 0])[1];
      const el = P(J.elbowR);
      return {
        back: [cueLine([A[0] - 6, A[1] - 8], [Sx[0] + 8, Sx[1] + 4], hold), cueLine([el[0], P(J.shR)[1] - 4], [el[0], yF], hold)],
        labels: [
          { at: [P(J.pelvis)[0] - 14, P(J.pelvis)[1] - 40], text: "HIPS UP, ONE LINE", on: hold, anchor: "middle" },
          { at: [el[0] + 16, yF + 15], text: "ELBOW UNDER SHOULDER", on: hold, anchor: "end" },
        ],
        count: `${mmss(sec)} / ${mmss(HOLD)}`,
        tempoLabel: hold ? `Hold · ${mmss(sec)}` : null,
      };
    },
  });
})();

/* ---- Reverse pec deck (from behind, 3/4): chest on the pad, arms nearly straight, sweep back and out leading with the elbows ---- */
(() => {
  const cam = camera3(8, 150, FLOOR_C, 154), P = cam.P;
  const SEAT = 46, PEL = [0, SEAT + 12.4, 0], R = 60;
  const legs = (() => { const l = {}; for (const [S, sg] of [["R", 1], ["L", -1]]) l[S] = { ankle: [sg * 14, 8.4, 40], pole: [sg * 0.1, 1, 0.2], foot: [sg * 0.1, 0, 1] }; return l; })();
  const base = solve3({ pelvis: PEL, spine: [0, 1, 0.12], legs, arms: { R: { at: [20, 50, 20], pole: [0, -1, 0] }, L: { at: [-20, 50, 20], pole: [0, -1, 0] } } });
  const GY = base.shoulder[1] - 2;
  const spec = p => ({ pelvis: PEL, spine: [0, 1, 0.12], head: -6, legs,
    arms: J => { const o = {};
      for (const S of ["R", "L"]) { const ou = out3(J, S), sh = J["sh" + S], a = p.phi * D2R;
        o[S] = { at: a3([sh[0], GY, sh[2]], a3(m3(ou, R * Math.sin(a)), [0, 0, R * Math.cos(a) + 2])), pole: a3(ou, [0, -0.2, 0.25]) }; }
      return o; } });
  const FIG = {
    id: "reverse-pec-deck", view: "3/4 BACK", frame: { k: 1.2, cx: 150, cy: 172 },
    keys: { shut: { phi: 8 }, open: { phi: 100 } }, ghostKey: "open",
    seq: [
      { label: "Sweep", dur: 1, from: "shut", to: "open", ease: "inOut", effort: 1 },
      { label: "Squeeze", dur: 0.8, from: "open", to: "open", effort: 1 },
      { label: "Return", dur: 2.2, from: "open", to: "shut", ease: "inOut", effort: 0.6 },
      { label: "Reset", dur: 0.3, from: "shut", to: "shut", effort: 0.3 },
    ],
    muscles: { reardelt: 1, midback: 0.6, traps: 0.3 },
    build(p, ctx) {
      const J = solve3(spec(p)), yF = P([0, 0, 0])[1], items = [];
      items.push({ depth: cam.depth([0, SEAT + 36, 30]) - 70, tag: "pad", els: box3(cam, [-17, SEAT + 12, 18], [17, SEAT + 70, 26], "iron") });
      items.push({ depth: cam.depth([0, SEAT, 0]) - 60, tag: "seat", els: box3(cam, [-17, SEAT - 6, -14], [17, SEAT, 18], "iron") });
      for (const S of ["R", "L"]) {
        const sx = S === "R" ? 1 : -1, g = J["grip" + S], pv = [sx * 18, GY, 32];
        items.push({ depth: cam.depth(g) + 2, tag: "lev" + S, els: [pth(`M${P2(P(pv))}L${P2(P(g))}`, "iron-dim", "stroke-width:3"), pth(circle(P(g), 3.6), "iron")] });
        items.push({ depth: cam.depth(pv) - 58, tag: "pv" + S, els: [pth(circle(P(pv), 4), "iron")] });
      }
      const els = [...floorEls(yF, 30, 270), floorShadow(ctx, 150, yF, 40, 0.8, 0.3)].concat(draw3D(J, cam, ctx.mus, items));
      return { els, J, labels: [
        { at: [150, 76], text: "SOFT ELBOWS, NO SWING", on: true, anchor: "middle" },
        { at: [150, 92], text: ctx.phase === "Squeeze" ? "SQUEEZE" : "", on: true, anchor: "middle" },
      ] };
    },
  };
  calib(cam, FIG); FIGS.push(FIG);
})();

/* ---- Cable curl: low pulley in front, straight bar, elbows pinned at the sides, curl up and squeeze ---- */
(() => {
  const S0 = tilt2(1), PEL = [0, 91.2, 0], EXIT = [60, 12, 0];
  const spec = p => ({
    pelvis: PEL, spine: S0, lat: FACE_RIGHT, legs: standLegs(0),
    arms: J => {
      const out = {};
      for (const S of ["R", "L"]) {
        const ou = out3(J, S), sh = J["sh" + S];
        const E = a3(sh, a3([31 * Math.sin(6 * D2R), -31 * Math.cos(6 * D2R), 0], m3(ou, -1.5)));
        const a = p.a * D2R, G = a3(E, a3([33 * Math.sin(a), -33 * Math.cos(a), 0], m3(ou, 2)));
        out[S] = via(J, S, E, G);
      }
      return out;
    },
  });
  let REST = 0;
  sideMove({
    id: "cable-curl", frame: { k: 1.1, cx: 158, cy: 150 }, shadowR: 36, shadowX: -10,
    keys: { down: { a: 4 }, up: { a: 142 } }, ghostKey: "up",
    seq: [
      { label: "Curl", dur: 1, from: "down", to: "up", ease: "inOut", effort: 1 },
      { label: "Squeeze", dur: 0.5, from: "up", to: "up", effort: 1 },
      { label: "Lower", dur: 2.2, from: "up", to: "down", ease: "inOut", effort: 0.75 },
      { label: "Reset", dur: 0.3, from: "down", to: "down", effort: 0.3 },
    ],
    muscles: { biceps: 1, forearms: 0.45 },
    spec,
    draw(J, p, ctx, P) {
      const yF = P([0, 0, 0])[1], g = P(J.gripL), e = P(J.elbowL), sh = P(J.shL), hp = P(J.pelvis);
      if (!REST) REST = l3(s3(solve3(spec({ a: 4 })).gripL, EXIT));
      const lift = liftOf(EXIT, J.gripL, REST);
      const back = [...towerSide(P, 62, 98, 150, lift, [EXIT]),
        pth(`M${P2([sh[0] - 20, sh[1] - 12])}V${r1(hp[1] + 6)}`, "cue on")];
      const bar = { depth: 999, tag: "bar", els: [pth(`M${P2(P(EXIT))}L${P2(g)}`, "cable"), ...barEndR(P, [J.gripL[0], J.gripL[1], 0], 16)] };
      return {
        back, items: [bar],
        labels: [
          { at: [sh[0] - 24, sh[1] - 4], text: "STILL TORSO", on: true, anchor: "end" },
          { at: [e[0] - 26, e[1] + 22], text: "ELBOWS STAY", on: ctx.phase === "Curl" || ctx.phase === "Squeeze", anchor: "end" },
        ],
      };
    },
  });
})();
