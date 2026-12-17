/* =========================================================
   v0.39 · wrist curl from a 3/4 front camera
   The side view put the bar end-on, so it read as a dumbbell.
   Turned toward the front, the bar shows across both hands.
   ========================================================= */

// a round plate (face in the x-y plane) centred at c, radius r, thickness th: both faces hulled
function discZ(cam, c, r, th, cls = "iron") {
  const pts = [];
  for (const dz of [-th / 2, th / 2]) for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2;
    pts.push(cam.P([c[0] + r * Math.cos(a), c[1] + r * Math.sin(a), c[2] + dz]));
  }
  return pth(poly(hull2(pts)), cls);
}

/* ---- Wrist curl (3/4 front): seated, forearms flat on the thighs, palms up, a short fixed barbell.
   Only the wrists move: the bar rolls down toward the fingers, then the wrists curl it up ---- */
(() => {
  const cam = camera3(30, 150, FLOOR_C, -30), P = cam.P;
  const SEAT = 46, PEL = [0, SEAT + 12.4, 0], S0 = tilt2(58);
  const td = n3([42, -8, 0]);                         // along the thigh, hip to knee
  const ELB = [24.5, 61.8], FA = B.fa;
  const BAR = 58, PLATE = 47, PR = 11;                // bar half length, plate offset from the middle, plate radius
  const spec = p => ({
    pelvis: PEL, spine: S0, lat: FACE_RIGHT, head: 34, legs: seatedLegs(42),
    arms: J => {
      const o = {}, th = Math.atan2(td[1], td[0]) + p.w * D2R, hand = [Math.cos(th), Math.sin(th), 0];
      for (const [Sd, z] of [["R", -12], ["L", 12]]) {
        const E = [ELB[0], ELB[1], z], W = a3(E, m3(td, FA));
        o[Sd] = { at: W, elbow: E, pole: [0, -1, 0], wrist: true, hand };
      }
      return o;
    },
  });
  // the bar in three depth-sorted pieces: far end behind the far hand, the middle over both palms, near end in front
  const barItems = J => {
    const c = mid3(J.gripR, J.gripL), at = z => [c[0], c[1], z];
    const piece = (z0, z1, plateZ) => [
      pth(`M${P2(P(at(z0)))}L${P2(P(at(z1)))}`, "cable", "stroke-width:2.4"),
      ...(plateZ == null ? [] : [discZ(cam, at(plateZ), PR, 3.4), discZ(cam, at(plateZ + Math.sign(plateZ) * 3.2), 3.4, 3, "iron")]),
    ];
    return [
      { depth: cam.depth(J.gripR) - 1, tag: "barFar", els: piece(-BAR, J.gripR[2], -PLATE) },
      { depth: cam.depth(J.gripL) + 0.6, tag: "barMid", els: piece(J.gripR[2], J.gripL[2]) },
      { depth: cam.depth(at(PLATE)) + 2, tag: "barNear", els: piece(J.gripL[2], BAR, PLATE) },
    ];
  };
  const stool = () => ({ depth: cam.depth([0, 20, 0]) - 40, tag: "stool", els: [
    ...obox3(cam, [0, 1.5, 0], [18, 0, 0], [0, 1.5, 0], [0, 0, 11], "iron-dim"),
    ...obox3(cam, [0, (SEAT - 6) / 2, 0], [1.6, 0, 0], [0, (SEAT - 6) / 2, 0], [0, 0, 1.6], "iron-dim"),
    ...obox3(cam, [-1, SEAT - 3, 0], [17, 0, 0], [0, 3, 0], [0, 0, 15], "iron"),
  ] });
  const FIG = {
    id: "wrist-curl", view: "3/4 FRONT",
    frame: autoFrame(cam, spec, { down: { w: -52 }, up: { w: 48 } }, { w: 236, h: 196, dy: -4, kMax: 1.7,
      extra: [[48, 68, 60], [48, 32, 60], [48, 68, -60], [48, 32, -60], [-18, 0, 11], [-18, 0, -11], [18, 0, 11]] }),
    keys: { down: { w: -52 }, up: { w: 48 } }, ghostKey: "up",
    seq: [
      { label: "Curl", dur: 1, from: "down", to: "up", ease: "inOut", effort: 1 },
      { label: "Squeeze", dur: 0.4, from: "up", to: "up", effort: 1 },
      { label: "Lower", dur: 2, from: "up", to: "down", ease: "inOut", effort: 0.7 },
      { label: "Open", dur: 0.4, from: "down", to: "down", effort: 0.4 },
    ],
    muscles: { forearms: 1 },
    build(p, ctx) {
      const J = solve3(spec(p));
      const e = P(J.elbowL), w = P(J.wristL);
      // no floor line: from this high a line through the floor reads as a wall seam. A shadow under feet and stool
      const sh = P([14, 0, 0]);
      const back = [floorShadow(ctx, sh[0], sh[1], 62, 0.9, 0.34)];
      // label spots pinned to the plate (300 x 300), clear of the body at every frame
      const at = (x, y) => [FIG.frame.cx + (x - 150) / FIG.frame.k, FIG.frame.cy + (y - 150) / FIG.frame.k];
      const items = [stool(), ...barItems(J),
        { depth: 1e4, tag: "cue", els: [cueLine([e[0] - 3, e[1] - 9], [w[0] + 2, w[1] - 9], true)] }];
      const curling = ctx.phase === "Curl" || ctx.phase === "Squeeze";
      return { els: back.concat(draw3D(J, cam, ctx.mus, items)), J, labels: [
        { at: at(22, 84), text: "FOREARMS FLAT", on: true, anchor: "start" },
        { at: at(150, 270), text: "ONLY WRISTS MOVE", on: curling, anchor: "middle" },
      ] };
    },
  };
  calib(cam, FIG); FIGS.push(FIG);
  FIG._def = { spec };
})();
