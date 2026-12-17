/* =========================================================
   v0.33 · second camera angles for two of the new moves
   ez-skull-crusher@spotter (elbows in, not flared) and
   ez-reverse-curl@front (the grip: knuckles up, hands on the outer bends)
   ========================================================= */
// EZ curl bar across the body (along z): the zigzag grip section, sleeves, one small plate a side
function ezBarAcross(cam, at, depthBias = 0) {
  const P = cam.P, D = cam.depth, items = [];
  const zs = [-58, -27, -19, -9, 0, 9, 19, 27, 58], dy = [0, 0, 3.2, -0.8, 0.6, -0.8, 3.2, 0, 0];
  const d = zs.map((z, i) => (i ? "L" : "M") + P2(P(a3(at, [0, dy[i], z])))).join("");
  items.push({ depth: D(at) + depthBias, tag: "bar", els: [pth(d, "cable", "stroke-width:2.4")] });
  for (const sg of [1, -1]) {
    const c = a3(at, [0, 0, sg * 47]);
    items.push({ depth: D(c) + depthBias, tag: "plate" + (sg > 0 ? "A" : "B"), els: obox3(cam, c, [12, 0, 0], [0, 12, 0], [0, 0, 2.6], "iron") });
  }
  return items;
}

/* ---- Skull crusher from the spotter's spot: upper arms straight up from the shoulders, elbows not flared ---- */
(() => {
  const base = FIG_BY_ID("ez-skull-crusher"), d = base._def;
  addView("ez-skull-crusher", {
    key: "spotter", label: "SPOTTER", cam: SPOTTER(46), fit: { w: 250, h: 190, kMax: 1.5 },
    noFloor: true, shadowR: 1, shadowO: 0,
    draw(J, p, ctx, P, cam) {
      const items = [{ depth: cam.depth([d.bench.x0, BENCH.top - 20, 0]) - 60, tag: "bench",
        els: [...obox3(cam, [(d.bench.x0 + d.bench.x1) / 2, BENCH.top - BENCH.pad / 2, 0], [(d.bench.x1 - d.bench.x0) / 2, 0, 0], [0, BENCH.pad / 2, 0], [0, 0, 14], "iron"),
          ...obox3(cam, [(d.bench.x0 + d.bench.x1) / 2, (BENCH.top - BENCH.pad) / 2, 0], [(d.bench.x1 - d.bench.x0) / 2 - 12, 0, 0], [0, (BENCH.top - BENCH.pad) / 2, 0], [0, 0, 3], "iron-dim")] }];
      items.push(...ezBarAcross(cam, mid3(J.gripR, J.gripL), 4));
      // elbows in: each elbow sits within a few cm of its shoulder, measured across the body
      const inLine = ["R", "L"].every(S => Math.abs(d3(s3(J["elbow" + S], J["sh" + S]), J.lat)) < 8);
      const cue = [];
      for (const S of ["R", "L"]) { const sh = P(J["sh" + S]), e = P(J["elbow" + S]); const u = nrm(sub(e, sh)); cue.push(cueLine(add(sh, mul(u, -4)), add(e, mul(u, 12)), inLine)); }
      items.push({ depth: 1e4, tag: "cue", els: cue });
      const eR = P(J.elbowR), eL = P(J.elbowL), right = eR[0] > eL[0] ? eR : eL;
      return {
        items,
        labels: [
          { at: [right[0] + 12, right[1] - 4], text: "ELBOWS IN", on: inLine, anchor: "start" },
          { at: [150, ctx.sy(268)], text: "UPPER ARMS DON'T FLARE", on: inLine, anchor: "middle" },
        ],
      };
    },
  });
})();

/* ---- Reverse curl from the front: knuckles up, hands shoulder width on the outer bends ---- */
(() => {
  addView("ez-reverse-curl", {
    cam: camFront(6), fit: { w: 220, h: 214, dy: 6, kMax: 1.15 }, shadowR: 30,
    draw(J, p, ctx, P, cam) {
      const SR = P(J.shR), SL = P(J.shL), ER = P(J.elbowR), EL = P(J.elbowL);
      const work = ctx.phase === "Curl" || ctx.phase === "Squeeze";
      return {
        back: [pth(`M${r1(SR[0])} ${r1(SR[1])}V${r1(ER[1] + 8)}M${r1(SL[0])} ${r1(SL[1])}V${r1(EL[1] + 8)}`, "cue" + (work ? " on" : ""))],
        items: ezBarAcross(cam, mid3(J.gripR, J.gripL), 6),
        labels: [
          { at: [150, P([0, 0, 0])[1] + 14], text: "KNUCKLES UP · OUTER BENDS", on: true, anchor: "middle" },
          { at: [150, P(J.head)[1] - 24], text: "ELBOWS AT SIDES", on: work, anchor: "middle" },
        ],
      };
    },
  });
})();
