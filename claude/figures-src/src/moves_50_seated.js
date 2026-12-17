/* =========================================================
   PHASE 2 · BATCH 4: seated machines and pads (3D)
   ========================================================= */
// seated legs, side-on: feet flat in front of the knees
function seatedLegs(ankleX, width = 12) {
  return {
    R: { ankle: [ankleX, 8.4, -width], pole: [1, 1, 0], foot: [1, 0, 0] },
    L: { ankle: [ankleX, 8.4, width], pole: [1, 1, 0], foot: [1, 0, 0] },
  };
}
// a seat pad (world x0..x1 at height top) on a post
function seatEls(P, x0, x1, top, postX) {
  const a = P([x0, top, 0]), b = P([x1, top - 6, 0]), yF = P([0, 0, 0])[1], px = P([postX, 0, 0])[0];
  return [
    pth(`M${r1(px)} ${r1(b[1])}V${r1(yF)}`, "line-dim"),
    pth(roundRect(px - 18, yF - 3, 36, 3, 1), "iron-dim"),
    pth(roundRect(a[0], a[1], b[0] - a[0], b[1] - a[1], 2), "iron"),
  ];
}
// a pad slab along unit 2D direction u from point a (world, side-on), thickness t, offset toward n
function slab(P, a, u, len, t, n) {
  const q = [[0, 0], [len, 0], [len, t], [0, t]].map(([x, y]) => P([a[0] + u[0] * x + n[0] * y, a[1] + u[1] * x + n[1] * y, 0]));
  return pth(poly(q), "iron");
}

/* ---- Preacher curl: armpits on the top of the pad, upper arms down the slope, full extension ---- */
(() => {
  const SEAT = 50, PEL = [0, SEAT + 12.4, 0], S0 = tilt2(10);
  const SLOPE = 135;                                  // upper arm down-forward at 45°
  const ud = [Math.sin(SLOPE * D2R), Math.cos(SLOPE * D2R), 0];
  let PAD = null;
  sideMove({
    id: "preacher-curl", frame: { k: 1.3, cx: 158, cy: 170 }, shadowR: 36,
    keys: { down: { a: 146 }, up: { a: 42 } }, ghostKey: "up",
    seq: [
      { label: "Curl", dur: 1, from: "down", to: "up", ease: "inOut", effort: 1 },
      { label: "Squeeze", dur: 0.4, from: "up", to: "up", effort: 1 },
      { label: "Lower", dur: 2.2, from: "up", to: "down", ease: "inOut", effort: 0.75 },
      { label: "Stretch", dur: 0.4, from: "down", to: "down", effort: 0.5 },
    ],
    muscles: { biceps: 1, forearms: 0.4 },
    spec: p => ({
      pelvis: PEL, spine: S0, lat: FACE_RIGHT, head: 10, legs: seatedLegs(42),
      arms: J => {
        const o = {};
        for (const S of ["R", "L"]) {
          const ou = out3(J, S), sh = J["sh" + S];
          const E = a3(sh, a3(m3(ud, B.ua), m3(ou, -3)));
          const a = p.a * D2R, G = a3(E, a3([B.grip * Math.sin(a), B.grip * Math.cos(a), 0], m3(ou, 1)));
          o[S] = via(J, S, E, G);
        }
        if (!PAD) PAD = { top: a3(J.shoulder, [3, -6.5, 0]) };
        return o;
      },
    }),
    draw(J, p, ctx, P) {
      const n = [ud[1], -ud[0]];                       // down-back: the underside of the upper arm
      const padTop = [J.shoulder[0] + n[0] * 6.5 - ud[0] * 3, J.shoulder[1] + n[1] * 6.5 - ud[1] * 3];
      const pad = slab(P, padTop, ud, 48, 7, n);
      const foot = P([padTop[0] + ud[0] * 34, padTop[1] + ud[1] * 34 - 6, 0]), yF = P([0, 0, 0])[1];
      const g = P(J.gripL);
      return {
        back: [...seatEls(P, -16, 18, SEAT, 0), pth(`M${P2(foot)}L${r1(foot[0] - 6)} ${r1(yF)}`, "line-dim")],
        items: [{ depth: 0.5, tag: "pad", els: [pad] }, ...barEndR(P, [J.gripL[0], J.gripL[1], 0], 14)],
        labels: [
          { at: [g[0] + 2, g[1] - 50], text: p.a > 140 ? "FULL EXTENSION" : "", on: true, anchor: "start" },
          { at: [P(J.shoulder)[0] - 24, P(J.shoulder)[1] - 18], text: "ARMPITS ON PAD", on: true, anchor: "end" },
        ],
      };
    },
  });
})();

/* ---- Leg extension: knees at the pivot, pad above the ankles, full extension and a one-count squeeze ---- */
(() => {
  const SEAT = 48, PEL = [0, SEAT + 12.4, 0], S0 = tilt2(-10);
  const KNEE = [B.thigh, SEAT + 10.5, 0];
  const leg = a => {
    const d = [Math.sin(a * D2R), -Math.cos(a * D2R), 0];
    return { d, ank: a3(KNEE, m3(d, B.shin)), fd: [Math.cos(a * D2R), Math.sin(a * D2R), 0] };
  };
  sideMove({
    id: "leg-extension", frame: { k: 1.3, cx: 166, cy: 176 }, shadowR: 40,
    keys: { down: { a: 4 }, up: { a: 88 } }, ghostKey: "up",
    seq: [
      { label: "Extend", dur: 1, from: "down", to: "up", ease: "inOut", effort: 1 },
      { label: "Squeeze", dur: 1, from: "up", to: "up", effort: 1 },
      { label: "Lower", dur: 2, from: "up", to: "down", ease: "inOut", effort: 0.7 },
      { label: "Reset", dur: 0.3, from: "down", to: "down", effort: 0.3 },
    ],
    muscles: { quads: 1 },
    spec: p => {
      const L = leg(p.a), legs = {};
      for (const [S, z] of [["R", -11], ["L", 11]]) legs[S] = { knee: [KNEE[0], KNEE[1], z], ankle: [L.ank[0], L.ank[1], z], pole: [0, 1, 0], foot: L.fd, sole: L.d };
      return { pelvis: PEL, spine: S0, lat: FACE_RIGHT, head: -8, legs,
        arms: J => { const o = {}; for (const S of ["R", "L"]) { const ou = out3(J, S); o[S] = { at: a3([PEL[0] + 8, SEAT + 2, 0], m3(ou, 24)), pole: a3([-0.5, 0, 0], m3(ou, 1)) }; } return o; } };
    },
    draw(J, p, ctx, P) {
      const L = leg(p.a);
      const roller = a3(a3(KNEE, m3(L.d, B.shin * 0.8)), m3(L.fd, 3.8 + 5.5));
      const k = P(KNEE), rl = P(roller);
      const backPad = slab(P, [J.pelvis[0] - 13, SEAT], [Math.sin(-10 * D2R), Math.cos(-10 * D2R)], 60, 6, [-Math.cos(10 * D2R), -Math.sin(10 * D2R)]);
      return {
        back: [...seatEls(P, -18, 40, SEAT, 10), backPad],
        items: [{ depth: 999, tag: "lever", els: [pth(`M${P2(k)}L${P2(rl)}`, "cable", "stroke-width:2.2"), pth(circle(k, 4), "iron"), pth(circle(k, 1.4), "dot"), pth(circle(rl, 5.5), "iron"), pth(circle(rl, 1.6), "dot")] }],
        labels: [
          { at: [k[0] + 4, k[1] + 30], text: "KNEE AT PIVOT", on: true, anchor: "middle" },
          { at: [rl[0] + 4, rl[1] - 12], text: p.a > 84 ? "FULL EXTENSION" : "", on: true, anchor: "middle" },
        ],
      };
    },
  });
})();

/* ---- Hip abduction machine (front): pads outside the knees, torso leaned slightly forward ---- */
(() => {
  const cam = camera3(14, 150, 262, -16), P = cam.P;
  const SEAT = 48, PEL = [0, SEAT + 12.4, 0];
  const S0 = n3([0, Math.cos(14 * D2R), Math.sin(14 * D2R)]);    // lean toward the camera (forward)
  const knees = th => {
    const o = {};
    for (const [S, sg] of [["R", 1], ["L", -1]]) {
      const hip = [sg * 8.6, PEL[1], 0];
      const kn = a3(hip, [sg * B.thigh * Math.sin(th * D2R), -2, B.thigh * Math.cos(th * D2R)]);
      o[S] = { knee: kn, ankle: a3(kn, [0, -B.shin, 2]), pole: [sg, 0, 1], foot: [sg * 0.15, 0, 1] };
    }
    return o;
  };
  const FIG = {
    id: "hip-abduction", view: "FRONT",
    frame: { k: 1.42, cx: 150, cy: 186 },
    keys: { in: { th: 1 }, out: { th: 26 } }, ghostKey: "out",
    seq: [
      { label: "Out", dur: 1, from: "in", to: "out", ease: "inOut", effort: 1 },
      { label: "Hold", dur: 1.2, from: "out", to: "out", effort: 1 },
      { label: "Resist in", dur: 2, from: "out", to: "in", ease: "inOut", effort: 0.7 },
      { label: "Reset", dur: 0.3, from: "in", to: "in", effort: 0.3 },
    ],
    muscles: { abductors: 1, glutes: 0.6 },
    build(p, ctx) {
      const J = solve3({ pelvis: PEL, spine: S0, head: -6, legs: knees(p.th),
        arms: J0 => { const o = {}; for (const [S, sg] of [["R", 1], ["L", -1]]) o[S] = { at: [sg * 25, SEAT + 6, 8], pole: [sg, -0.4, -0.5] }; return o; } });
      const yF = P([0, 0, 0])[1];
      const items = [
        { depth: -60, tag: "seat", els: [...box3(cam, [-22, SEAT - 6, -22], [22, SEAT, 14], "iron"), ...box3(cam, [-20, SEAT, -26], [20, SEAT + 62, -20], "iron")] },
      ];
      for (const [S, sg] of [["R", 1], ["L", -1]]) {
        const kn = J["knee" + S], padC = a3(kn, [sg * 9, 0, -2]);
        items.push({ depth: cam.depth(padC) + 6, tag: "pad" + S, els: box3(cam, a3(padC, [-2, -9, -9]), a3(padC, [2, 9, 9]), "iron") });
        items.push({ depth: cam.depth(J["ankle" + S]) - 4, tag: "rest" + S, els: box3(cam, a3(J["ankle" + S], [-7, -9, -2]), a3(J["ankle" + S], [7, -7, 18]), "iron-dim") });
      }
      const els = [...floorEls(yF, 20, 280), floorShadow(ctx, 150, yF, 40, 0.8, 0.4)].concat(draw3D(J, cam, ctx.mus, items));
      const tot = Math.round(2 * p.th);
      const kR = P(J.kneeR), kL = P(J.kneeL);
      return { els, J, labels: [
        { at: [(kR[0] + kL[0]) / 2, Math.max(kR[1], kL[1]) + 30], text: `${tot}° APART`, on: p.th > 22, anchor: "middle" },
        { at: [150, P(J.head)[1] - 26], text: "LEAN FORWARD", on: true, anchor: "middle" },
      ] };
    },
  };
  calib(cam, FIG); FIGS.push(FIG);
})();

/* ---- Seated calf raise: pad on the lower thighs, knees at 90°, balls of the feet on the edge ---- */
(() => {
  const SEAT = 46, PEL = [0, SEAT + 12.4, 0], EDGE = [52, 14];
  const ankleFor = phi => {
    const fd = [Math.cos(phi * D2R), -Math.sin(phi * D2R)], dn = [-Math.sin(phi * D2R), -Math.cos(phi * D2R)];
    return { a: [EDGE[0] - fd[0] * 10 - dn[0] * 5.4, EDGE[1] - fd[1] * 10 - dn[1] * 5.4], fd, dn };
  };
  const legsFor = phi => {
    const f = ankleFor(phi), o = {};
    for (const [S, z] of [["R", -11], ["L", 11]]) o[S] = { ankle: [f.a[0], f.a[1], z], pole: [1, 1, 0], foot: [f.fd[0], f.fd[1], 0], sole: [f.dn[0], f.dn[1], 0] };
    return o;
  };
  sideMove({
    id: "seated-calf-raise", frame: { k: 1.42, cx: 162, cy: 196 }, shadowR: 40,
    keys: { low: { phi: -20 }, high: { phi: 30 } }, ghostKey: "high",
    seq: [
      { label: "Rise", dur: 0.8, from: "low", to: "high", ease: "inOut", effort: 1 },
      { label: "Squeeze", dur: 0.7, from: "high", to: "high", effort: 1 },
      { label: "Lower 2s", dur: 2, from: "high", to: "low", ease: "inOut", effort: 0.7 },
      { label: "Stretch", dur: 0.5, from: "low", to: "low", effort: 0.5 },
    ],
    muscles: { calves: 1 },
    spec: p => ({ pelvis: PEL, spine: tilt2(4), lat: FACE_RIGHT, head: 6, legs: legsFor(p.phi),
      arms: J => { const o = {}; for (const S of ["R", "L"]) { const ou = out3(J, S); o[S] = { at: a3([36, PEL[1] + 13 + (ankleFor(p.phi).a[1] - ankleFor(-20).a[1]), 0], m3(ou, 14)), pole: a3([0, -1, 0], m3(ou, 0.7)) }; } return o; } }),
    draw(J, p, ctx, P) {
      const kn = J.kneeL, pad = a3(kn, [-5, 11.5, 0]), pp = P(pad);
      const e = P([EDGE[0], EDGE[1], 0]), yF = P([0, 0, 0])[1];
      const piv = P([EDGE[0] + 40, 30, 0]);
      return {
        back: [...seatEls(P, -18, 20, SEAT, 0), pth(roundRect(e[0], e[1], 40, yF - e[1], 1.5), "iron"),
          pth(`M${P2(piv)}L${r1(piv[0])} ${r1(yF)}`, "line-dim"), cueLine([e[0] - 40, e[1]], [e[0], e[1]], p.phi < -14)],
        items: [{ depth: 999, tag: "pad", els: [pth(`M${P2(pp)}L${P2(piv)}`, "iron-dim", "stroke-width:3.4"), pth(roundRect(pp[0] - 10, pp[1] - 4.5, 20, 9, 4), "iron")] }],
        labels: [
          { at: [e[0] - 42, e[1] + 12], text: "HEELS LOW", on: p.phi < -14, anchor: "start" },
          { at: [pp[0], pp[1] - 12], text: "PAD ON THIGHS", on: false, anchor: "middle" },
          { at: [P(J.head)[0] + 16, P(J.head)[1] - 14], text: "SQUEEZE", on: ctx.phase === "Squeeze", anchor: "start" },
        ],
      };
    },
  });
})();

/* ---- Crunch machine: pivot at the navel, short range, two-second squeeze ---- */
(() => {
  const SEAT = 46, PEL = [0, SEAT + 12.4, 0], S0 = tilt2(-4);
  const legs = {};
  for (const [S, z] of [["R", -11], ["L", 11]]) legs[S] = { ankle: [34, 14, z], pole: [1, 1, 0], foot: [1, 0, 0] };
  sideMove({
    id: "crunch-machine", frame: { k: 1.3, cx: 156, cy: 176 }, shadowR: 36,
    keys: { up: { c: 0 }, down: { c: 38 } }, ghostKey: "down",
    seq: [
      { label: "Crunch", dur: 1, from: "up", to: "down", ease: "inOut", effort: 1 },
      { label: "Squeeze 2s", dur: 2, from: "down", to: "down", effort: 1 },
      { label: "Uncurl", dur: 2.4, from: "down", to: "up", ease: "inOut", effort: 0.6 },
      { label: "Reset", dur: 0.3, from: "up", to: "up", effort: 0.2 },
    ],
    muscles: { core: 1 },
    spec: p => ({ pelvis: PEL, spine: S0, lat: FACE_RIGHT, head: -p.c * 0.3, curl: p.c, legs,
      arms: J => { const o = {}; for (const S of ["R", "L"]) { const ou = out3(J, S); o[S] = { at: a3(a3(J.head, m3(J.antTop, 3)), m3(ou, 12)), pole: a3(a3(J.antTop, m3(J.sTop, -0.8)), m3(ou, 0.5)) }; } return o; } }),
    draw(J, p, ctx, P) {
      const navel = J.T(0.36, 0, 0), nv = P(navel), hand = P(mix3(J.gripR, J.gripL, 0.5));
      const yF = P([0, 0, 0])[1];
      const backPad = slab(P, [PEL[0] - 13, SEAT], [Math.sin(-4 * D2R), Math.cos(-4 * D2R)], 30, 6, [-1, 0]);
      const roller = P([36, 22, 0]);
      return {
        back: [...seatEls(P, -18, 22, SEAT, 0), backPad, pth(`M${P2(roller)}L${r1(roller[0])} ${r1(yF)}`, "line-dim")],
        items: [
          { depth: 999, tag: "arm", els: [pth(`M${P2(nv)}L${P2(hand)}`, "iron-dim", "stroke-width:3"), pth(circle(nv, 4.2), "iron"), pth(circle(nv, 1.6), "dot")] },
          { depth: 998, tag: "roller", els: [pth(circle(roller, 5), "iron")] },
        ],
        labels: [
          { at: [nv[0] - 40, nv[1] + 4], text: "PIVOT AT NAVEL", on: true, anchor: "end" },
          { at: [P(J.head)[0] + 14, P(J.head)[1] - 20], text: "NO ARM PULL", on: false, anchor: "start" },
        ],
      };
    },
  });
})();

/* ---- Chest-supported row: chest pinned to a 45° pad, dumbbells to the lower ribs ---- */
(() => {
  const S0 = tilt2(45), PEL = [-8, 74, 0];
  const legs = {};
  for (const [S, z] of [["R", -11], ["L", 11]]) legs[S] = { ankle: [-46, 8.4, z], pole: [1, 0.3, 0], foot: [1, 0, 0] };
  let CH = null;
  sideMove({
    id: "chest-supported-row", frame: { k: 1.3, cx: 150, cy: 168 }, shadowR: 40,
    keys: { hang: { d: 0 }, top: { d: 1 } }, ghostKey: "top",
    seq: [
      { label: "Pull", dur: 1, from: "hang", to: "top", ease: "inOut", effort: 1 },
      { label: "Squeeze", dur: 0.6, from: "top", to: "top", effort: 1 },
      { label: "Lower", dur: 1.8, from: "top", to: "hang", ease: "inOut", effort: 0.7 },
      { label: "Reset", dur: 0.3, from: "hang", to: "hang", effort: 0.3 },
    ],
    muscles: { lats: 1, midback: 1, biceps: 0.4 },
    spec: p => ({ pelvis: PEL, spine: S0, lat: FACE_RIGHT, head: 14, legs,
      arms: J => {
        const o = {};
        for (const S of ["R", "L"]) {
          const ou = out3(J, S), sh = J["sh" + S];
          const hang = a3(sh, [0, -62.5, 0]), rib = a3(J.T(0.56, 0, 4), m3(ou, 20));
          o[S] = { at: mix3(a3(hang, m3(ou, 2)), rib, p.d), pole: a3([-0.45, 1, 0], m3(ou, 0.25)) };
        }
        return o;
      } }),
    draw(J, p, ctx, P) {
      if (!CH) CH = J.T(0.56, 0, 4);
      const u = [Math.sin(45 * D2R), Math.cos(45 * D2R)], n = [J.ant[0], J.ant[1]];
      const start = a3(J.T(-0.05, 0, 12.6), [0, 0, 0]);
      const pad = slab(P, [start[0], start[1]], u, 62, 7, n);
      const yF = P([0, 0, 0])[1], mid = P(J.T(0.4, 0, 22));
      const g = P(J.gripL), gR = P(J.gripR);
      return {
        back: [pth(`M${P2(mid)}L${r1(mid[0])} ${r1(yF)}`, "line-dim"), pth(roundRect(mid[0] - 30, yF - 3, 60, 3, 1), "iron-dim")],
        items: [
          { depth: 0.2, tag: "pad", els: [pad] },
          { depth: 999, tag: "dbL", els: dumbbellAlong(g, [1, 0], "iron", 17) },
          { depth: -999, tag: "dbR", els: dumbbellAlong(gR, [1, 0], "iron-dim", 17) },
        ],
        labels: [
          { at: [P(J.T(0.9, 0, 14))[0] + 16, P(J.T(0.9, 0, 14))[1] + 8], text: "CHEST ON PAD", on: true, anchor: "start" },
          { at: [g[0] - 16, g[1] + 22], text: p.d > 0.96 ? "TO LOWER RIBS" : "", on: true, anchor: "end" },
          { at: [P(J.shoulder)[0] - 20, P(J.shoulder)[1] - 30], text: "SQUEEZE", on: ctx.phase === "Squeeze", anchor: "middle" },
        ],
      };
    },
  });
})();

/* ---- 45° back extension: hinge at the hips over the pad, rise to a straight line and stop ---- */
(() => {
  const LEG = 45, ld = [Math.sin(LEG * D2R), Math.cos(LEG * D2R), 0];
  const ANK = [-26, 20];
  const HIP = [ANK[0] + ld[0] * 84.2, ANK[1] + ld[1] * 84.2, 0];
  const fd = [ld[1], -ld[0], 0], sole = [-ld[0], -ld[1], 0];   // feet square to the leg, soles on the plate
  const legs = {};
  for (const [S, z] of [["R", -11], ["L", 11]]) legs[S] = { ankle: [ANK[0], ANK[1], z], pole: fd, foot: fd, sole };
  sideMove({
    id: "back-extension", frame: { k: 1.16, cx: 150, cy: 150 }, shadowR: 46,
    keys: { down: { a: 136 }, up: { a: LEG } }, ghostKey: "up",
    seq: [
      { label: "Rise", dur: 1.2, from: "down", to: "up", ease: "inOut", effort: 1 },
      { label: "Stop", dur: 0.5, from: "up", to: "up", effort: 0.8 },
      { label: "Lower 3s", dur: 2.6, from: "up", to: "down", ease: "inOut", effort: 0.6 },
      { label: "Reset", dur: 0.3, from: "down", to: "down", effort: 0.3 },
    ],
    muscles: { erectors: 1, glutes: 0.7, hams: 0.5 },
    spec: p => ({ pelvis: HIP, spine: tilt2(p.a), lat: FACE_RIGHT, head: 6, legs,
      arms: J => { const o = {}; for (const S of ["R", "L"]) { const ou = out3(J, S); o[S] = { at: a3(J.T(0.86, 0, 15), m3(ou, -9)), pole: a3(J.ant, m3(ou, 0.5)) }; } return o; } }),
    draw(J, p, ctx, P) {
      const yF = P([0, 0, 0])[1];
      const padC = [HIP[0] - ld[0] * 10 + fd[0] * 15, HIP[1] - ld[1] * 10 + fd[1] * 15];
      const pad = slab(P, [padC[0] - ld[0] * 10, padC[1] - ld[1] * 10], [ld[0], ld[1]], 22, 7, [fd[0], fd[1]]);
      const plateC = [ANK[0] + sole[0] * 10, ANK[1] + sole[1] * 10];
      const plate = slab(P, [plateC[0] - fd[0] * 6, plateC[1] - fd[1] * 6], [fd[0], fd[1]], 24, 4, [sole[0], sole[1]]);
      const frame = pth(`M${P2(P([padC[0] + fd[0] * 7, padC[1] + fd[1] * 7, 0]))}L${P2(P([plateC[0] + fd[0] * 8, plateC[1] + fd[1] * 8, 0]))}M${P2(P([padC[0] + fd[0] * 7, padC[1] + fd[1] * 7, 0]))}L${P2(P([padC[0] + 18, 0, 0]))}M${P2(P([plateC[0], plateC[1] - 4, 0]))}L${P2(P([plateC[0] - 4, 0, 0]))}`, "line-dim");
      const line = [P([ANK[0], ANK[1], 0]), P(a3(HIP, m3(ld, 70)))];
      const past = P(a3(HIP, m3(tilt2(LEG - 22), 64)));
      const straight = p.a < LEG + 3;
      return {
        back: [frame, plate, pad, pth(`M${P2(line[0])}L${P2(line[1])}`, "cue" + (straight ? " on" : "")), pth(`M${P2(P(HIP))}L${P2(past)}`, "cue", "opacity:.5")],
        items: [],
        labels: [
          { at: [line[0][0] + (line[1][0] - line[0][0]) * 0.62 - 12, line[0][1] + (line[1][1] - line[0][1]) * 0.62 - 12], text: "STRAIGHT LINE, STOP", on: straight, anchor: "end" },
          { at: [past[0] - 4, past[1] - 6], text: "NO FURTHER", on: false, anchor: "end" },
        ],
      };
    },
  });
})();

/* ---- Prone neck extension: face down on the bench, head off the end; up slowly, down slower ---- */
(() => {
  const TOP = 44, PEL = [-18, TOP + 12, 0], S0 = [1, 0.02, 0];
  const legs = {};
  for (const [S, z] of [["R", -11], ["L", 11]]) legs[S] = { ankle: [-86, 10, z], pole: [0, -1, 0], foot: [-0.35, -0.94, 0], sole: [0.94, -0.35, 0] };
  const base = solve3({ pelvis: PEL, spine: S0, lat: FACE_RIGHT, legs, arms: { R: { at: [0, 0, 0], pole: [0, -1, 0] }, L: { at: [0, 0, 0], pole: [0, -1, 0] } } });
  const END = base.T(0.95, 0, 0)[0];
  sideMove({
    id: "prone-neck-extension", frame: { k: 1.26, cx: 136, cy: 196 }, shadowR: 60, shadowX: -20,
    keys: { down: { h: -42 }, up: { h: 26 } }, ghostKey: "up",
    seq: [
      { label: "Up slow", dur: 1.6, from: "down", to: "up", ease: "inOut", effort: 1 },
      { label: "Hold", dur: 0.5, from: "up", to: "up", effort: 1 },
      { label: "Down slower", dur: 2.8, from: "up", to: "down", ease: "inOut", effort: 0.7 },
      { label: "Rest", dur: 0.5, from: "down", to: "down", effort: 0.2 },
    ],
    muscles: { neckBack: 1, traps: 0.4 },
    spec: p => ({ pelvis: PEL, spine: S0, lat: FACE_RIGHT, head: p.h, legs,
      arms: J => { const o = {}; for (const S of ["R", "L"]) { const ou = out3(J, S); o[S] = { at: a3([J.shoulder[0] - 10, 26, 0], m3(ou, 21)), pole: a3([-0.6, 0.2, 0], m3(ou, 0.6)) }; } return o; } }),
    draw(J, p, ctx, P) {
      const r = 26, nk = J.neck;
      const arcA = P(a3(nk, m3(tilt3(J.sTop, J.antTop, 42), r))), arcB = P(a3(nk, m3(tilt3(J.sTop, J.antTop, -26), r)));
      const up = p.h > 20;
      return {
        back: [...flatBenchEls(P, -70, END), pth(`M${P2(arcA)}A${r} ${r} 0 0 0 ${P2(arcB)}`, "cue" + (up ? " on" : ""))],
        items: [],
        labels: [
          { at: [P(J.head)[0] + 4, P(J.head)[1] - 30], text: "NOT CRANKED", on: up, anchor: "middle" },
          { at: [P(J.head)[0] + 4, P(J.head)[1] + 38], text: ctx.phase === "Down slower" ? "LOWER SLOWER" : "", on: true, anchor: "middle" },
        ],
      };
    },
  });
})();
