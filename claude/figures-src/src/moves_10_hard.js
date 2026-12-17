/* =========================================================
   PHASE 1: front view of a bent-over and a horizontal body (3D)
   ========================================================= */

// poses across the whole loop, for calibrate3
function sampleKeys(fig, n = 40) {
  const out = [];
  for (const q of fig.seq) for (let i = 0; i <= n / fig.seq.length; i++) {
    const t = i / (n / fig.seq.length);
    out.push(lerpObj(fig.keys[q.from], fig.keys[q.to], t));
  }
  return out;
}
// scale one side's muscles by a weight, so a one-sided move lights one side
function sideMus(mus, wR, wL) {
  const o = {};
  for (const k in mus) {
    const v = mus[k];
    if (typeof v !== "object") { o[k] = v; continue; }
    const w = /R$/.test(k) ? wR : /L$/.test(k) ? wL : 1;
    if (w <= 0.02) continue;
    o[k] = { o: r1(v.o * w), h: r1(v.h * w) };
  }
  return o;
}
// floor seen from a raised camera: front edge with ticks, a faint back edge
function floor3(cam, zFront, zBack, x0 = -110, x1 = 110) {
  const f = cam.P([0, 0, zFront]), b = cam.P([0, 0, zBack]);
  void b;
  return floorEls(f[1], 150 + x0, 150 + x1);
}

/* ---- Rear delt flyes (FRONT, raised camera, hinged torso) ----
   Hinge with a flat back, soft knees, dumbbells under the chest, palms in.
   Raise out to the sides until the arms are about parallel to the floor. (BarBend) */
(() => {
  const cam = camera3(16, 150, 250, -34);
  const TH = 70;                                  // torso about 20° above horizontal, near parallel
  const s = [0, Math.cos(TH * D2R), Math.sin(TH * D2R)];
  const PELVIS = [0, 85.7, -26];                  // hips back, so the hands hang over the forefoot
  const SH = sg => a3(a3(PELVIS, m3(s, B.sh)), [sg * 17.5, 0, 0]);
  const R = 61;                                   // shoulder to grip with a slight, fixed elbow bend
  const gripAt = (sg, phi) => a3(SH(sg), [sg * R * Math.sin(phi * D2R), -R * Math.cos(phi * D2R), -2 * Math.sin(phi * D2R)]);
  const spec = p => {
    const arms = {}, legs = {};
    for (const [S, sg] of [["R", 1], ["L", -1]]) {
      arms[S] = { at: gripAt(sg, p.phi), pole: [sg * Math.cos(p.phi * D2R), Math.sin(p.phi * D2R), -0.45] };
      legs[S] = { ankle: [sg * 11, 8.4, 0], pole: [sg * 0.15, 0, 1], foot: [sg * 0.12, 0, 1] };
    }
    return { pelvis: PELVIS, spine: s, head: 18, arms, legs };
  };
  const FIG = {
    id: "rear-delt-flyes", name: "Rear Delt Flyes", tone: "hypertrophy", day: "Pull B", code: "B2", view: "3/4 FRONT",
    frame: { k: 1.42, cx: 150, cy: 186 },
    keys: { down: { phi: 2 }, up: { phi: 86 } },
    seq: [
      { label: "Raise", dur: 1, from: "down", to: "up", ease: "inOut", effort: 1 },
      { label: "Squeeze", dur: 1, from: "up", to: "up", effort: 1 },
      { label: "Lower", dur: 2, from: "up", to: "down", ease: "inOut", effort: 0.7 },
      { label: "Reset", dur: 0.4, from: "down", to: "down", effort: 0.3 },
    ],
    ghostKey: "up",
    muscles: { delts: 1, midback: 0.55 },
    build(p, ctx) {
      const J = solve3(spec(p));
      const P = cam.P, Dp = cam.depth;
      const items = [];
      for (const S of ["R", "L"]) items.push({ depth: Dp(J["grip" + S]) + 3, tag: "db" + S, els: hexEnd(P(J["grip" + S]), 7.4, "iron") });
      const level = p.phi >= 80;
      const back = [...floor3(cam, 22, -60), floorShadow(ctx, P([0, 0, -6])[0], P([0, 0, -6])[1], 48, 0.85, 0.6),
        cueLine(cam.P(a3(SH(-1), [-82, 0, 0])), cam.P(a3(SH(1), [82, 0, 0])), level)];
      const els = back.concat(draw3D(J, cam, ctx.mus, items));
      const top = P(J.T(0.45, 0, -14));
      return { els, J, labels: [
        { at: add(cam.P(a3(SH(-1), [-82, 0, 0])), [2, -6]), text: "ARMS PARALLEL", on: level, anchor: "start" },
        { at: [top[0] + 4, top[1] - 12], text: "SQUEEZE", on: ctx.phase === "Squeeze", anchor: "middle" },
      ] };
    },
  };
  calibrate3(cam, k => FIG.build(k, { mus: { __id: "cal" }, phase: "", pt: 0, seg: null, uid: "cal" }).J, sampleKeys(FIG));
  FIGS.push(FIG);
})();

/* ---- Archer push-ups (FRONT, raised camera, horizontal body) ----
   Wide hands; shift onto one side as you lower, the working arm bends to about
   90°, the other arm stays straight. Alternate sides, slowly. (NASM, FORGE tip) */
(() => {
  const cam = camera3(40, 150, 250);
  const HAND_X = 55, A = [0, 13, -131], BODY = B.sh + B.thigh + B.shin - 1.2; // a hair of knee slack so the toes never slide
  const HAND = sg => n3([sg * 0.2, -0.15, 1]);
  const centre = p => {
    const dy = p.sy - A[1], dz = Math.sqrt(Math.max(1, BODY * BODY - p.sx * p.sx - dy * dy));
    return [p.sx, p.sy, A[2] + dz];
  };
  const spec = p => {
    const Sc = centre(p), s = n3(s3(Sc, A));
    const arms = {}, legs = {};
    for (const [S, sg] of [["R", 1], ["L", -1]]) {
      arms[S] = { at: [sg * HAND_X, 4, 0], pole: [sg * 0.55, 0.45, -0.7], wrist: true, hand: HAND(sg) };
      legs[S] = { ankle: [sg * 9, A[1], A[2]], pole: [0, -1, 0], foot: [0, -0.7, 0.7], sole: [0, -0.7, -0.7] };
    }
    return { pelvis: a3(Sc, m3(s, -B.sh)), spine: s, head: 6, arms, legs };
  };
  const top = { sx: 0, sy: 46.5, wR: 0, wL: 0 };
  // bottom: shoulders at 30 cm, shifted until the far arm is straight but still inside its reach,
  // so the planted hand never has to slide
  let SX = 0;
  { let lo = 0, hi = 30;
    for (let i = 0; i < 40; i++) {
      const m = (lo + hi) / 2, J = solve3(spec({ sx: m, sy: 30 }));
      if (l3(s3(J.shL, [-HAND_X, 4, 0])) > B.ua + B.fa - 0.12) hi = m; else lo = m;
    }
    SX = lo; }
  const FIG = {
    id: "archer-pushup", name: "Archer Push-Ups", tone: "calisthenics", day: "Calisthenics Push", code: "CP", view: "FRONT · HIGH",
    frame: { k: 1.6, cx: 150, cy: 196 },
    keys: { top, right: { sx: SX, sy: 30, wR: 1, wL: 0 }, left: { sx: -SX, sy: 30, wR: 0, wL: 1 } },
    seq: [
      { label: "Right", dur: 2.2, from: "top", to: "right", ease: "inOut", effort: 0.85 },
      { label: "Press", dur: 1.1, from: "right", to: "top", ease: "inOut", effort: 1 },
      { label: "Top", dur: 0.4, from: "top", to: "top", effort: 0.3 },
      { label: "Left", dur: 2.2, from: "top", to: "left", ease: "inOut", effort: 0.85 },
      { label: "Press", dur: 1.1, from: "left", to: "top", ease: "inOut", effort: 1 },
      { label: "Top", dur: 0.4, from: "top", to: "top", effort: 0.3 },
    ],
    ghostKey: "right",
    ghostFor: near => (near === "top" ? "right" : "top"),
    muscles: { tricepsR: 1, tricepsL: 1, deltsR: 0.6, deltsL: 0.6 },
    build(p, ctx) {
      const J = solve3(spec(p));
      const P = cam.P;
      // the side being worked lights; on the way back up it stays lit until the top
      const wR = Math.max(p.wR, 0), wL = Math.max(p.wL, 0);
      const mus = ctx.ghost ? ctx.mus : sideMus(ctx.mus, wR, wL);
      const work = wR >= wL ? "R" : "L", other = work === "R" ? "L" : "R", ww = Math.max(wR, wL);
      const bend = angle3(J["sh" + work], J["elbow" + work], J["wrist" + work]);
      const straight = angle3(J["sh" + other], J["elbow" + other], J["wrist" + other]);
      const deep = ww > 0.85 && bend <= 96, held = ww > 0.4 && straight >= 168;
      const E = P(J["elbow" + work]), Sh = P(J["sh" + work]), W = P(J["wrist" + work]);
      const items = [{ depth: cam.depth(J["elbow" + work]) + 5, tag: "cue", els: ww > 0.4 ? [pth(protractor(E, Sh, W, 8), "cue" + (deep ? " on" : ""))] : [] }];
      const els = [...floor3(cam, 16, -150), floorShadow(ctx, 150, P([0, 0, -62])[1], 40, 0.75, 1.45)].concat(draw3D(J, cam, mus, items));
      const sgW = work === "R" ? 1 : -1, oS = P(J["elbow" + other]);
      return { els, J, labels: [
        { at: [E[0] + sgW * 8, E[1] + 13], text: ww > 0.4 ? `${Math.round(bend)}°` : "", on: deep, anchor: sgW > 0 ? "start" : "end" },
        { at: [oS[0] - sgW * 6, oS[1] - 12], text: ww > 0.4 ? "STRAIGHT ARM" : "", on: held, anchor: sgW > 0 ? "end" : "start" },
      ] };
    },
  };
  calibrate3(cam, k => FIG.build(k, { mus: { __id: "cal" }, phase: "", pt: 0, seg: null, uid: "cal" }).J, sampleKeys(FIG));
  FIGS.push(FIG);
})();
