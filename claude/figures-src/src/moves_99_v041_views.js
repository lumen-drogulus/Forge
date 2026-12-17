/* ===== v0.41 second camera angles (sorts after moves_99_v041.js) for the new moves ===== */
// a dumbbell across the body (handle along z, a plate each end), for the front and spotter cameras
const dbAcross = (cam, g, near = true) => ({ depth: cam.depth(g) + 3, tag: "db" + (g[2] < 0 ? "R" : "L"), els: [
  ...obox3(cam, g, [0, 0, 7.5], [0, 1.6, 0], [1.6, 0, 0], near ? "iron" : "iron-dim"),
  ...[-1, 1].flatMap(sg => obox3(cam, a3(g, [0, 0, sg * 9.5]), [7.5, 0, 0], [0, 7.5, 0], [0, 0, 2.4], near ? "iron" : "iron-dim"))] });

// dumbbell bench press from the spotter's spot: elbows under the bells, how far they open
benchView("db-bench-press", { db: true, lo: 40, hi: 75, cue: "ELBOWS UNDER THE BELLS", forearm: true });

(() => {
  // seated dumbbell shoulder press from the front: the bells travel straight up over the shoulders
  addView("db-shoulder-press", {
    cam: camFront(6), fit: { w: 236, h: 214, dy: 8, kMax: 1.1 }, shadowR: 30,
    draw(J, p, ctx, P, cam) {
      const SR = P(J.shR), SL = P(J.shL), WR = P(J.wristR), WL = P(J.wristL);
      const yB = Math.min(WR[1], WL[1]) - 16, rs = rightSide(J, P);
      void rs;
      const vert = ["R", "L"].every(S => { const f = n3(s3(J["elbow" + S], J["wrist" + S])); return Math.abs(f[2]) < 0.25; });
      const c = a3(a3(J.pelvis, m3(J.s, 0.55 * B.trunk)), m3(J.ant, -14));
      const items = [
        { depth: cam.depth([0, 40, 0]) - 60, tag: "seat", els: obox3(cam, [0, 43, 0], [16, 0, 0], [0, 3, 0], [0, 0, 18], "iron") },
        { depth: cam.depth(c) - 60, tag: "backpad", els: obox3(cam, c, m3(J.s, 0.62 * B.trunk + 16), [0, 0, 16], m3(J.ant, 3), "iron") },
        dbAcross(cam, J.gripR, false), dbAcross(cam, J.gripL, true),
      ];
      return {
        back: [pth(`M${r1(SR[0])} ${r1(SR[1])}V${r1(yB)}M${r1(SL[0])} ${r1(SL[1])}V${r1(yB)}`, "cue" + (p.d > 0.97 ? " on" : ""))],
        items,
        labels: [
          { at: [150, P([0, 0, 0])[1] + 14], text: "BELLS STRAIGHT UP", on: true, anchor: "middle" },
          { at: [Math.max(P(J.elbowR)[0], P(J.elbowL)[0]) + 14, Math.max(P(J.elbowR)[1], P(J.elbowL)[1]) + 4], text: "FOREARMS UP", on: p.d < 0.04 && vert, anchor: "start" },
        ],
      };
    },
  });
  // front squat from the front: elbows point at the camera, forearms fan out to hands just outside the shoulders
  addView("front-squat", {
    label: "FRONT", cam: camFront(14), fit: { w: 236, h: 200, dy: -4, kMax: 1.25 }, shadowR: 34,
    draw(J, p, ctx, P, cam) {
      FIG_BY_ID("front-squat")._openHands(J);
      const deep = p.h > 0.6, kc = kneeCues(J, P, deep);
      const bar = a3(J.shoulder, a3(m3(J.ant, 9), m3(J.s, 0.5)));
      const level = Math.abs(J.elbowR[1] - J.elbowL[1]) < 3 && Math.abs(d3(s3(J.elbowL, bar), J.s)) < 4;
      return {
        back: [...kc.back],
        items: barAcross(cam, bar, 8),
        labels: [
          { at: [150, P([0, 0, 0])[1] + 14], text: "FEET SHOULDER WIDTH", on: true, anchor: "middle" },
          { at: [Math.max(P(J.kneeR)[0], P(J.kneeL)[0]) + 14, P(J.kneeR)[1] + 4], text: "KNEES OVER TOES", on: deep && kc.ok, anchor: "start" },
          { at: [P(J.head)[0] - 16, P(J.head)[1] - 16], text: "UPPER ARMS LEVEL", on: level, anchor: "end" },
        ],
      };
    },
  });
  // dumbbell curl from the front: palms forward, elbows pinned at the sides
  addView("db-curl", {
    cam: camFront(8), fit: { w: 200, h: 236, dy: 0, kMax: 1.3 }, shadowR: 30,
    draw(J, p, ctx, P, cam) {
      const SR = P(J.shR), SL = P(J.shL), ER = P(J.elbowR), EL = P(J.elbowL), HR = P(J.hipR), HL = P(J.hipL);
      const pinned = Math.abs(ER[0] - SR[0]) < 9 && Math.abs(EL[0] - SL[0]) < 9, curl = p.a > 40;
      return {
        back: [pth(`M${r1(SR[0])} ${r1(SR[1])}V${r1(HR[1])}M${r1(SL[0])} ${r1(SL[1])}V${r1(HL[1])}`, "cue" + (curl && pinned ? " on" : ""))],
        items: [dbAcross(cam, J.gripR, false), dbAcross(cam, J.gripL, true)],
        labels: [
          { at: [Math.min(SR[0], SL[0]) - 30, SR[1] + 8], text: "PALMS FORWARD", on: true, anchor: "end" },
          { at: [Math.max(SR[0], SL[0]) + 34, Math.max(ER[1], EL[1]) - 14], text: "ELBOWS PINNED", on: curl && pinned, anchor: "start" },
        ],
      };
    },
  });
  // conventional deadlift from the front: hands just outside the knees, hips and shoulders level
  addView("conventional-deadlift", {
    cam: camFront(8), fit: { w: 236, h: 214, dy: 4, kMax: 1.2 }, shadowR: 34,
    draw(J, p, ctx, P, cam) {
      const bar = mid3(J.gripR, J.gripL), low = p.h > 0.85;
      const SR = P(J.shR), SL = P(J.shL), level = Math.abs(SR[1] - SL[1]) < 4;
      return {
        back: [pth(`M${r1(Math.min(SR[0], SL[0]) - 22)} ${r1(SR[1])}L${r1(Math.max(SR[0], SL[0]) + 22)} ${r1(SL[1])}`, "cue" + (level ? " on" : ""))],
        items: barAcross(cam, bar, 6),
        labels: [
          { at: [150, P([0, 0, 0])[1] + 14], text: "HANDS OUTSIDE THE KNEES", on: low, anchor: "middle" },
          { at: [Math.max(SR[0], SL[0]) + 26, Math.min(SR[1], SL[1]) + 3], text: "SHOULDERS LEVEL", on: level, anchor: "start" },
        ],
      };
    },
  });
  // dumbbell reverse lunge from the front: hips level, front knee over the toes
  addView("db-reverse-lunge", {
    cam: camFront(8), fit: { w: 200, h: 214, dy: -2, kMax: 1.3 }, shadowR: 34,
    draw(J, p, ctx, P, cam) {
      const deep = p.u > 1.6, kc = kneeCues(J, P, deep, ["L"]);
      const HR = P(J.hipR), HL = P(J.hipL), level = Math.abs(J.hipR[1] - J.hipL[1]) < 2.5;
      return {
        back: [...kc.back, pth(`M${r1(Math.min(HR[0], HL[0]) - 22)} ${r1(HR[1])}L${r1(Math.max(HR[0], HL[0]) + 22)} ${r1(HL[1])}`, "cue" + (level ? " on" : ""))],
        items: [dbEnd(cam, J.gripR, false), dbEnd(cam, J.gripL)],
        labels: [
          { at: [Math.min(HR[0], HL[0]) - 26, HL[1] + 3], text: "HIPS LEVEL", on: level, anchor: "end" },
          { at: [Math.max(P(J.wristR)[0], P(J.wristL)[0]) + 14, P(J.kneeL)[1] + 4], text: "KNEE OVER TOES", on: deep && kc.ok, anchor: "start" },
        ],
      };
    },
  });
  // hack squat from the front: feet shoulder width, knees follow the toes
  const hk = FIG_BY_ID("hack-squat")._plate;
  addView("hack-squat", {
    cam: camFront(14), fit: { w: 220, h: 214, dy: 0, kMax: 1.25 }, shadowR: 34,
    draw(J, p, ctx, P, cam) {
      const deep = p.h > 0.6, kc = kneeCues(J, P, deep);
      const pc = a3(a3(hk.PQ, m3(hk.DP, 6)), m3(hk.NP, -1.6));
      const items = [{ depth: cam.depth(pc) - 80, tag: "plate", els: obox3(cam, pc, m3(hk.DP, 28), m3(hk.NP, 1.6), [0, 0, 32], "iron") }];
      for (const S of ["R", "L"]) { const c = a3(a3(J["sh" + S], m3(J.s, 4.5)), m3(J.ant, -2));
        items.push({ depth: cam.depth(c) - 6, tag: "pad" + S, els: obox3(cam, c, m3(J.ant, 7), m3(J.s, 2.6), [0, 0, 5.5], "iron") });
        items.push({ depth: cam.depth(J["grip" + S]) + 2, tag: "hd" + S, els: [pth(circle(P(J["grip" + S]), 3.2), "iron")] }); }
      return {
        back: kc.back, items,
        labels: [
          { at: [150, P([0, 0, 0])[1] + 14], text: "FEET SHOULDER WIDTH", on: true, anchor: "middle" },
          { at: [Math.max(P(J.kneeR)[0], P(J.kneeL)[0]) + 14, P(J.kneeR)[1] + 4], text: "KNEES OVER TOES", on: deep && kc.ok, anchor: "start" },
        ],
      };
    },
  });
  // neutral-grip pulldown from behind: parallel handle, elbows driving down and in
  const dND = FIG_BY_ID("neutral-lat-pulldown")._def;
  addView("neutral-lat-pulldown", {
    key: "behind", label: "BEHIND", cam: camBehind(10), fit: { w: 236, h: 236, dy: 4, kMax: 1.05, extra: [dND.PULLEY] }, shadowR: 30,
    draw(J, p, ctx, P, cam) {
      const bar = mid3(J.gripR, J.gripL), pl = dND.PULLEY;
      const items = [
        { depth: cam.depth(bar) + 30, tag: "bar", els: [
          pth(`M${P2(P(a3(bar, [0, 0, -9])))}L${P2(P(a3(bar, [0, 0, 9])))}`, "cable", "stroke-width:3"),
          pth(`M${P2(P(bar))}L${P2(P(pl))}`, "cable")] },
        { depth: cam.depth([0, dND.SEAT, 0]) - 40, tag: "seat", els: obox3(cam, [0, dND.SEAT - 3, 0], [16, 0, 0], [0, 3, 0], [0, 0, 18], "iron") },
      ];
      const low = p.d > 0.85, ER = P(J.elbowR), EL = P(J.elbowL), HR = P(J.hipR), HL = P(J.hipL);
      return {
        back: [pth(`M${r1(ER[0])} ${r1(ER[1] + 6)}L${r1(HR[0])} ${r1(HR[1] - 6)}M${r1(EL[0])} ${r1(EL[1] + 6)}L${r1(HL[0])} ${r1(HL[1] - 6)}`, "cue" + (low ? " on" : "")),
          pth(circle(P(pl), 4.5), "iron")],
        items,
        labels: [
          { at: [Math.max(EL[0], ER[0]) + 12, Math.max(EL[1], ER[1]) + 10], text: "ELBOWS TO RIBS", on: low, anchor: "start" },
          { at: [Math.min(HL[0], HR[0]) - 24, HR[1] + 4], text: "PALMS IN", on: true, anchor: "end" },
        ],
      };
    },
  });
})();
