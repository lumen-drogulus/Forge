/* =========================================================
   PHASE 2 · BATCH 5: bodyweight push and pull
   Push-ups, bench dips and inverted rows are 3D side-on (hands
   flare and tuck in depth). The hanging family is 2D, matching
   the signed-off weighted pull-up.
   ========================================================= */

/* ---------- plank on the toes (push-up family) ----------
   Body is one straight line from the ankle to the shoulders and rotates about the
   ankle, so the toes never move. Hands are planted wrists; the arms take up the rest. */
const PLANK_FOOT = { foot: n3([0.62, -0.78, 0]), sole: n3([-0.78, -0.62, 0]) };
const PLANK_ANK_Y = 3 - (PLANK_FOOT.foot[1] * 14 + PLANK_FOOT.sole[1] * 5.6);   // toe tip rests on the floor
const PLANK_LEG = B.thigh + B.shin - 0.6;                                        // a hair of knee slack
const PLANK_LEN = PLANK_LEG + B.sh;
function plank(AX) {
  const ank = [AX, PLANK_ANK_Y, 0];
  const u = a => [Math.cos(a * D2R), Math.sin(a * D2R), 0];
  const shoulderAt = a => a3(ank, m3(u(a), PLANK_LEN));
  const angleForShoulderY = y => Math.asin(clamp((y - PLANK_ANK_Y) / PLANK_LEN, -1, 1)) / D2R;
  const legs = {};
  for (const [S, sg] of [["R", 1], ["L", -1]]) legs[S] = { ankle: [AX, PLANK_ANK_Y, -sg * 9], pole: [0, -1, 0], foot: PLANK_FOOT.foot, sole: PLANK_FOOT.sole };
  // arms(J) -> per side { wrist position, pole, hand direction }
  const spec = (a, head, arms) => ({ pelvis: a3(ank, m3(u(a), PLANK_LEG)), spine: u(a), lat: FACE_RIGHT, head, legs, arms });
  return { ank, u, shoulderAt, angleForShoulderY, spec };
}
// planted hand: wrist fixed, palm flat, fingers along dir
const plantHand = (W, pole, hand) => ({ at: W, pole, wrist: true, hand });
// the line heel to crown, drawn along the body
const backOff = J => m3(J.ant, -17);
const bodyLineEnds = J => [a3(a3(J.pelvis, m3(J.s, -PLANK_LEG + 4)), backOff(J)), a3(a3(J.shoulder, m3(J.s, 26)), backOff(J))];
const bodyLine = (P, J, on) => { const [a, b] = bodyLineEnds(J); return cueLine(P(a), P(b), on); };

/* ---- Push-ups: hands under the shoulders, one line heel to head, elbows ~45° ---- */
function makePushup(o) {
  const PL = plank(-74);
  const REACH = B.ua + B.fa - 0.5;
  // top: shoulders o.ahead cm in front of the wrists, arms straight
  const dz = 17.5 - o.handZ, wy = 3.6;
  const topY = wy + Math.sqrt(REACH * REACH - o.ahead * o.ahead - dz * dz);
  const aTop = PL.angleForShoulderY(topY);
  const WX = PL.shoulderAt(aTop)[0] - o.ahead;
  const aBot = PL.angleForShoulderY(o.botY);
  const wristAt = (S, lift = 0) => [WX, wy + lift, S === "R" ? -o.handZ : o.handZ];
  const spec = p => PL.spec(p.a, o.head, J => {
    const r = {};
    for (const S of ["R", "L"]) {
      const ou = out3(J, S);
      r[S] = plantHand(wristAt(S, p.lift || 0), n3(a3(o.pole, m3(ou, o.flare))), n3(a3([1, 0, 0], m3(ou, o.handOut))));
    }
    return r;
  });
  return { PL, aTop, aBot, WX, spec, wristAt, REACH, wy };
}

(() => {
  const G = makePushup({ handZ: 20, ahead: 3, botY: 26, head: 4, pole: [-1, 0.55, 0], flare: 1.35, handOut: 0.15 });
  sideMove({
    id: "pushup", frame: { k: 1.42, cx: 162, cy: 214 }, shadowR: 76, shadowX: 10,
    keys: { top: { a: G.aTop }, bot: { a: G.aBot } }, ghostKey: "bot",
    seq: [
      { label: "Lower", dur: 1.6, from: "top", to: "bot", ease: "inOut", effort: 0.8 },
      { label: "Press", dur: 1, from: "bot", to: "top", ease: "inOut", effort: 1 },
      { label: "Top", dur: 0.45, from: "top", to: "top", effort: 0.35 },
    ],
    muscles: { chest: 1, triceps: 0.6, frontdelt: 0.55, core: 0.4 },
    spec: G.spec,
    draw(J, p, ctx, P) {
      const moving = ctx.phase !== "Top";
      const deep = p.a <= G.aBot + 0.6;
      const el = P(J.elbowL), yF = P([0, 0, 0])[1], end = P(bodyLineEnds(J)[1]);
      return {
        back: [bodyLine(P, J, moving)],
        labels: [
          { at: add(end, [2, -6]), text: "ONE LINE", on: moving, anchor: "end" },
          { at: [el[0] - 30, yF - 92], text: "ELBOWS 45°", on: deep, anchor: "end" },
        ],
      };
    },
  });
})();

/* ---- Diamond push-ups: hands together under the sternum, elbows tucked tight ---- */
(() => {
  const G = makePushup({ handZ: 3.2, ahead: 9, botY: 25, head: 4, pole: [-1, 0.4, 0], flare: 0.1, handOut: -1.1 });
  sideMove({
    id: "diamond-pushup", frame: { k: 1.42, cx: 162, cy: 214 }, shadowR: 76, shadowX: 10,
    keys: { top: { a: G.aTop }, bot: { a: G.aBot } }, ghostKey: "bot",
    seq: [
      { label: "Lower", dur: 2, from: "top", to: "bot", ease: "inOut", effort: 0.8 },
      { label: "Press", dur: 1, from: "bot", to: "top", ease: "inOut", effort: 1 },
      { label: "Top", dur: 0.45, from: "top", to: "top", effort: 0.35 },
    ],
    muscles: { triceps: 1, chest: 0.5, frontdelt: 0.45 },
    spec: G.spec,
    draw(J, p, ctx, P) {
      const deep = p.a <= G.aBot + 0.6;
      const hand = P([G.WX + 4, 0, 0]), yF = hand[1];
      // a little diamond, top-down, under the hands
      const dc = [hand[0], hand[1] + 14], dd = 4.2;
      const diamond = pth(`M${r1(dc[0] - dd * 1.5)} ${r1(dc[1])}L${r1(dc[0])} ${r1(dc[1] - dd)}L${r1(dc[0] + dd * 1.5)} ${r1(dc[1])}L${r1(dc[0])} ${r1(dc[1] + dd)}Z`, "cue on", "stroke-dasharray:none");
      return {
        back: [cueLine([hand[0], hand[1]], [hand[0], yF - 86], deep), diamond],
        labels: [
          { at: [hand[0] + 4, yF - 88], text: "CHEST TO HANDS", on: deep, anchor: "start" },
          { at: [hand[0] - 30, yF - 88], text: "ELBOWS TUCKED", on: ctx.phase !== "Top", anchor: "end" },
          { at: [dc[0] + 10, dc[1] + 3], text: "THUMBS + INDEX", on: false, anchor: "start" },
        ],
      };
    },
  });
})();

/* ---- Explosive push-ups: controlled down, max-speed press, hands leave the floor,
   catch on bent elbows, reset at the top ---- */
(() => {
  const G = makePushup({ handZ: 20, ahead: 3, botY: 26, head: 4, pole: [-1, 0.55, 0], flare: 1.35, handOut: 0.15 });
  const LIFT = 9;
  // airborne: arms nearly straight with the hands lifted
  const dz = 17.5 - 20, airY = G.wy + LIFT + Math.sqrt((G.REACH - 1) ** 2 - 9 - dz * dz);
  const aAir = G.PL.angleForShoulderY(airY);
  const aCatch = G.PL.angleForShoulderY(40);
  sideMove({
    id: "explosive-pushup", frame: { k: 1.42, cx: 162, cy: 210 }, shadowR: 76, shadowX: 10,
    keys: { top: { a: G.aTop, lift: 0 }, bot: { a: G.aBot, lift: 0 }, air: { a: aAir, lift: LIFT }, touch: { a: G.aTop - 0.4, lift: 0 }, catch: { a: aCatch, lift: 0 } },
    ghostKey: "air",
    ghostFor: near => (near === "air" ? "bot" : "air"),
    seq: [
      { label: "Lower", dur: 1.3, from: "top", to: "bot", ease: "inOut", effort: 0.7 },
      { label: "Explode", dur: 0.32, from: "bot", to: "air", ease: "inOut", effort: 1 },
      { label: "Drop", dur: 0.2, from: "air", to: "touch", ease: "in", effort: 0.6 },
      { label: "Catch", dur: 0.5, from: "touch", to: "catch", ease: "out", effort: 0.9 },
      { label: "Reset", dur: 0.9, from: "catch", to: "top", ease: "inOut", effort: 0.35 },
    ],
    muscles: { chest: 1, triceps: 0.6, frontdelt: 0.6 },
    spec: G.spec,
    draw(J, p, ctx, P) {
      const off = p.lift > 1.5, soft = ctx.phase === "Catch" || (ctx.phase === "Reset" && ctx.pt < 0.3);
      const w = P(G.wristAt("L")), yF = P([0, 0, 0])[1];
      const gap = off ? [pth(`M${r1(w[0] - 9)} ${r1(w[1] + 3.4)}H${r1(w[0] + 12)}`, "cue on", "stroke-dasharray:none")] : [];
      return {
        back: gap,
        labels: [
          { at: [w[0] + 16, w[1] + 2], text: off ? "HANDS OFF" : "", on: true, anchor: "start" },
          { at: [w[0] - 30, yF - 92], text: "SOFT LANDING", on: soft, anchor: "end" },
        ],
      };
    },
  });
})();

/* ---- Bench dips: hands on the bench edge behind, hips close, heels down,
   stop at upper arms parallel ---- */
(() => {
  const EDGE = 0, TOPB = BENCH.top, WX = EDGE - 3, WY = TOPB + 3.6, WZ = 20;
  const S0 = tilt2(4), REACH = B.ua + B.fa - 0.5, dz = WZ - 17.5;
  const sTop = [WX + 20, WY + Math.sqrt(REACH * REACH - 400 - dz * dz)];
  // bottom: upper arm level, elbow straight back from the shoulder
  const SX_B = WX + 27;
  const sBot = [SX_B, WY + Math.sqrt(B.fa * B.fa - (SX_B - B.ua - WX) ** 2 - dz * dz)];
  const shoulderAt = d => [lerp(sTop[0], sBot[0], d), lerp(sTop[1], sBot[1], d), 0];
  const legs = {
    R: { ankle: [84, 8.4, -12], pole: [1, 1, 0], foot: [1, 0, 0] },
    L: { ankle: [84, 8.4, 12], pole: [1, 1, 0], foot: [1, 0, 0] },
  };
  sideMove({
    id: "bench-dip", frame: { k: 1.34, cx: 150, cy: 192 }, shadowR: 56, shadowX: 18,
    keys: { top: { d: 0 }, bot: { d: 1 } }, ghostKey: "bot",
    seq: [
      { label: "Lower", dur: 2, from: "top", to: "bot", ease: "inOut", effort: 0.8 },
      { label: "Press", dur: 1, from: "bot", to: "top", ease: "inOut", effort: 1 },
      { label: "Lock", dur: 0.45, from: "top", to: "top", effort: 0.35 },
    ],
    muscles: { triceps: 1, frontdelt: 0.5, chest: 0.45 },
    spec: p => ({
      pelvis: a3(shoulderAt(p.d), m3(S0, -B.sh)), spine: S0, lat: FACE_RIGHT, head: 2, legs,
      arms: J => {
        const r = {};
        for (const S of ["R", "L"]) {
          const ou = out3(J, S);
          r[S] = plantHand(a3([WX, WY, 0], m3(ou, WZ)), a3([-1, 0.05, 0], m3(ou, 0.08)), n3([0.6, -0.8, 0]));
        }
        return r;
      },
    }),
    draw(J, p, ctx, P) {
      const ua = s3(J.elbowL, J.shL), tilt = Math.atan2(ua[1], -ua[0]) / D2R;   // 0 = level, + = elbow above
      const level = p.d > 0.6 && Math.abs(tilt) < 7;
      const sb = P([sBot[0], sBot[1], 0]);
      return {
        back: [...flatBenchEls(P, -78, EDGE + 1), cueLine([sb[0] - 52, sb[1]], [sb[0] + 10, sb[1]], level)],
        labels: [
          { at: [sb[0] - 56, sb[1] + 3], text: "STOP AT PARALLEL", on: level, anchor: "end" },
        ],
      };
    },
  });
})();

/* ---- Inverted rows: bar at waist height, heels planted, body straight, chest to bar ----
   The body pivots about the heels. Top is set by the chest touching the bar, bottom by
   straight arms, so neither the grip nor the heels move. */
(() => {
  const BAR = [0, 95], GZ = 24, LAT_UP = [0, 0, 1];          // supine, head to the right, R is the near side
  const PF = 10;                                              // feet slightly plantar flexed
  const u = a => [Math.cos(a * D2R), Math.sin(a * D2R), 0];
  const antOf = a => [-Math.sin(a * D2R), Math.cos(a * D2R), 0];
  const footOf = a => { const c = Math.cos(PF * D2R), s = Math.sin(PF * D2R); return { fd: n3(s3(m3(antOf(a), c), m3(u(a), s))), dn: n3(s3(m3(u(a), -c), m3(antOf(a), s))) }; };
  const ankleRel = a => { const f = footOf(a); return s3(m3(f.fd, 2.5), m3(f.dn, 4.2)); };   // ankle from heel
  const LEG = B.thigh + B.shin - 0.6;
  const chestRel = a => a3(a3(ankleRel(a), m3(u(a), LEG + 0.8 * B.trunk)), m3(antOf(a), 11.8));
  // top: chest surface 2.2 below the bar's centre
  let lo = 0, hi = 70;
  for (let i = 0; i < 50; i++) { const m = (lo + hi) / 2; if (3.8 + chestRel(m)[1] > BAR[1] - 2.2) hi = m; else lo = m; }
  const A_TOP = lo, HX = BAR[0] - chestRel(A_TOP)[0];
  const HEEL = [HX, 3.8, 0];
  const shoulderAt = a => a3(a3(HEEL, ankleRel(a)), m3(u(a), LEG + B.sh));
  const REACH = Math.sqrt((B.ua + B.grip - 0.6) ** 2 - (GZ - 17.5) ** 2);
  lo = 0; hi = A_TOP;
  for (let i = 0; i < 50; i++) { const m = (lo + hi) / 2; if (l3(s3(shoulderAt(m), [BAR[0], BAR[1], 0])) > REACH) lo = m; else hi = m; }
  const A_BOT = hi;
  const spec = p => {
    const a = p.a, f = footOf(a), ank = a3(HEEL, ankleRel(a)), legs = {};
    for (const [S, sg] of [["R", 1], ["L", -1]]) legs[S] = { ankle: a3(ank, [0, 0, sg * 10]), pole: [0, 1, 0], foot: f.fd, sole: f.dn };
    return {
      pelvis: a3(ank, m3(u(a), LEG)), spine: u(a), lat: LAT_UP, head: 0, legs,
      arms: J => { const r = {}; for (const S of ["R", "L"]) { const ou = out3(J, S); r[S] = { at: a3([BAR[0], BAR[1], 0], m3(ou, GZ)), pole: a3([-0.6, -1, 0], m3(ou, 0.35)) }; } return r; },
    };
  };
  sideMove({
    id: "inverted-row", frame: { k: 1.3, cx: 150, cy: 196 }, shadowR: 70, shadowX: -30,
    keys: { hang: { a: A_BOT }, top: { a: A_TOP } }, ghostKey: "top",
    seq: [
      { label: "Pull", dur: 1, from: "hang", to: "top", ease: "inOut", effort: 1 },
      { label: "Squeeze", dur: 0.6, from: "top", to: "top", effort: 1 },
      { label: "Lower", dur: 1.8, from: "top", to: "hang", ease: "inOut", effort: 0.7 },
      { label: "Hang", dur: 0.35, from: "hang", to: "hang", effort: 0.3 },
    ],
    muscles: { lats: 1, midback: 1, reardelt: 0.5, biceps: 0.5, glutes: 0.3 },
    spec,
    draw(J, p, ctx, P) {
      const b = P([BAR[0], BAR[1], 0]), yF = P([0, 0, 0])[1];
      const top = p.a >= A_TOP - 0.6, moving = ctx.phase === "Pull" || ctx.phase === "Squeeze";
      const heel = P(a3(J.heelR, [0, -3.8, 0])), crown = P(a3(J.head, m3(J.headDir, 10)));
      return {
        back: [
          pth(roundRect(b[0] - 3, yF - 150, 6, 150, 1), "iron-dim"),
          pth(roundRect(b[0] - 16, yF - 3, 32, 3, 1), "iron-dim"),
          pth(`M${r1(b[0] + 3)} ${r1(b[1] - 6)}h5v9h-8`, "line-dim"),
          cueLine(heel, crown, moving),
        ],
        items: [{ depth: 999, tag: "bar", els: [pth(circle(b, 3.2), "iron"), pth(circle(b, 1.2), "dot")] }],
        labels: [
          { at: [b[0] - 10, b[1] - 16], text: "CHEST TO BAR", on: top, anchor: "end" },
          { at: [heel[0] + 4, yF + 16], text: "STRAIGHT LINE", on: moving, anchor: "start" },
        ],
      };
    },
  });
})();

/* ---------- hanging from a bar (2D, same rig as the weighted pull-up) ---------- */
const HANG_BAR = [150, 58], HANG_FLOOR = 286;
const hangRig = BAR => [pth(roundRect(28, 44, 7, HANG_FLOOR - 44, 1), "iron-dim"), pth(roundRect(28, 50, BAR[0] - 28, 6, 1), "iron-dim")];
const hangBarEls = BAR => [pth(circle(BAR, 3.4), "iron"), pth(circle(BAR, 1.2), "dot")];
const hangHands = (BAR, pref) => () => ({ N: { at: BAR, pref }, F: { at: BAR, pref } });

/* ---- Pull-ups (bodyweight): dead hang to chin over the bar, no kipping ---- */
(() => {
  const BAR = HANG_BAR;
  const legs = { thighN: 172, shinN: 186, footN: 168, thighF: 176, shinF: 192, footF: 174 };
  const bot = Object.assign({ trunk: -4, head: 0, anchor: [144.5, BAR[1] + 62] }, legs);
  const top = Object.assign({ trunk: -12, head: -12, anchor: [138, BAR[1] + 5] }, legs, { thighN: 166, shinN: 180, thighF: 170, shinF: 188 });
  FIGS.push({
    id: "pullup-bw", view: "SIDE",
    frame: { k: 1, cx: 150, cy: 162 },
    keys: { bot, top },
    seq: [
      { label: "Hang", dur: 0.6, from: "bot", to: "bot", effort: 0.35 },
      { label: "Pull", dur: 1, from: "bot", to: "top", ease: "inOut", effort: 1 },
      { label: "Top", dur: 0.35, from: "top", to: "top", effort: 1 },
      { label: "Lower", dur: 1.8, from: "top", to: "bot", ease: "inOut", effort: 0.7 },
    ],
    ghostKey: "top",
    muscles: { lats: 1, midback: 0.5, biceps: 0.55, forearms: 0.4, reardelt: 0.4 },
    build(pose, ctx) {
      const J = solveSide(pose, "shoulder", hangHands(BAR, [1, 0.8]));
      const chinOver = J.chin[1] < BAR[1] - 0.5;
      const straight = len(sub(J.gripN, J.shoulder)) > B.ua + B.grip - 2.6;
      const plumb = cueLine([J.hip[0], 150], [J.hip[0], HANG_FLOOR - 16], false);
      const els = drawSide(J, ctx.mus, {
        back: [...floorEls(HANG_FLOOR, 40, 260), floorShadow(ctx, 146, HANG_FLOOR, 26, 0.45), ...hangRig(BAR), cueLine([60, BAR[1]], [236, BAR[1]], chinOver), plumb],
        front: hangBarEls(BAR),
      });
      return { els, J, labels: [
        { at: [236, BAR[1] - 5], text: "CHIN OVER BAR", on: chinOver, anchor: "end" },
        { at: [236, BAR[1] + 14], text: "FULL HANG", on: straight, anchor: "end" },
        { at: [J.hip[0] + 6, HANG_FLOOR - 20], text: "NO KIPPING", on: false, anchor: "start" },
      ] };
    },
  });
})();

/* ---- Chin-ups: palms toward you, ankles crossed, slight lean back, chest to the bar ---- */
(() => {
  const BAR = HANG_BAR;
  const legs = { thighN: 170, shinN: 238, footN: 214, thighF: 173, shinF: 242, footF: 218 };
  const bot = Object.assign({ trunk: -4, head: 0, anchor: [146, BAR[1] + 62] }, legs);
  // top: chest (front of the torso near the sternum) arrives just under the bar
  const topTrunk = -20;
  const probe = solveSide(Object.assign({ trunk: topTrunk, head: -16, anchor: [0, 0] }, legs), "shoulder");
  const chest0 = probe.T([0.84, 11.2]);
  const top = Object.assign({ trunk: topTrunk, head: -16, anchor: [BAR[0] - chest0[0] - 3.4, BAR[1] - chest0[1] + 3.6] }, legs, { thighN: 162, shinN: 232, thighF: 165, shinF: 236 });
  FIGS.push({
    id: "chinup-bw", view: "SIDE",
    frame: { k: 1, cx: 150, cy: 162 },
    keys: { bot, top },
    seq: [
      { label: "Hang", dur: 0.6, from: "bot", to: "bot", effort: 0.35 },
      { label: "Pull", dur: 1, from: "bot", to: "top", ease: "inOut", effort: 1 },
      { label: "Top", dur: 0.4, from: "top", to: "top", effort: 1 },
      { label: "Lower", dur: 1.8, from: "top", to: "bot", ease: "inOut", effort: 0.7 },
    ],
    ghostKey: "top",
    muscles: { biceps: 1, lats: 1, forearms: 0.45, midback: 0.4 },
    build(pose, ctx) {
      const J = solveSide(pose, "shoulder", hangHands(BAR, [0.35, 1]));
      const chest = J.T([0.84, 11.2]);
      const atBar = len(sub(chest, BAR)) < 6.5;
      const straight = len(sub(J.gripN, J.shoulder)) > B.ua + B.grip - 2.6;
      // palms toward you: fingers wrap the bar from the front
      const palm = pth(capsule(add(BAR, [3.6, -1.2]), add(BAR, [1.2, -4.4]), 2.2, 2), "body");
      const els = drawSide(J, ctx.mus, {
        back: [...floorEls(HANG_FLOOR, 40, 260), floorShadow(ctx, 146, HANG_FLOOR, 26, 0.45), ...hangRig(BAR), cueLine([60, BAR[1]], [236, BAR[1]], atBar)],
        front: [...hangBarEls(BAR), palm],
      });
      return { els, J, labels: [
        { at: [166, BAR[1] - 5], text: "CHEST TO BAR", on: atBar, anchor: "start" },
        { at: [166, BAR[1] + 14], text: "PALMS TOWARD YOU", on: false, anchor: "start" },
        { at: [166, BAR[1] + 24], text: "FULL HANG", on: straight, anchor: "start" },
      ] };
    },
  });
})();

/* ---- Dead hang: a hold, not a rep. Shoulders engaged, a slow breath, a timer.
   One minute runs in 15 seconds; past 60 s the tip says add scapular pulls. ---- */
(() => {
  const BAR = HANG_BAR, HOLD = 60, PERIOD = 15, BREATH = 3.2;
  const legs = { thighN: 177, shinN: 183, footN: 166, thighF: 180, shinF: 188, footF: 171 };
  const at = t => {
    const b = 0.5 - 0.5 * Math.cos(2 * Math.PI * t / BREATH);          // 0 exhale, 1 inhale
    const sway = 0.7 * Math.sin(2 * Math.PI * t / (BREATH * 2.5));
    return Object.assign({ trunk: -3 + sway - 0.8 * b, head: 0, anchor: [145, BAR[1] + 61.2 - 0.6 * b] }, legs);
  };
  FIGS.push({
    id: "dead-hang", view: "SIDE",
    frame: { k: 1, cx: 150, cy: 162 },
    procedural: true, noGhost: true,
    period: PERIOD,
    seqLabels: [{ label: "Hold", dur: PERIOD }],
    muscles: { forearms: 1, lats: 0.45, traps: 0.3 },
    build(_p, ctx) {
      const J = solveSide(at(ctx.time), "shoulder", hangHands(BAR, [1, 0.8]));
      const secs = Math.min(HOLD, Math.floor((ctx.time % PERIOD) / PERIOD * (HOLD + 1)));
      const mmss = `0:${String(secs).padStart(2, "0")}`.replace("0:60", "1:00");
      // gap between ear and shoulder: shoulders down, not shrugged
      const ear = J.H([-1.6, 0.6]), sh = J.shoulder;
      const gap = pth(`M${P(add(ear, [-7, 0]))}H${r1(ear[0] - 15)}M${P(add(sh, [-7, -2]))}H${r1(ear[0] - 15)}M${r1(ear[0] - 12)} ${r1(ear[1])}V${r1(sh[1] - 2)}`, "cue on", "stroke-dasharray:none");
      const els = drawSide(J, ctx.mus, {
        back: [...floorEls(HANG_FLOOR, 40, 260), floorShadow(ctx, 146, HANG_FLOOR, 26, 0.45), ...hangRig(BAR), gap],
        front: hangBarEls(BAR),
      });
      return { els, J, count: `${mmss} / 1:00`, tempoLabel: `Hold · ${mmss}`, labels: [
        { at: [ear[0] - 16, (ear[1] + sh[1]) / 2 + 3], text: "SHOULDERS DOWN", on: true, anchor: "end" },
        { at: [BAR[0] + 10, BAR[1] - 6], text: "FULL GRIP", on: false, anchor: "start" },
        { at: [164, HANG_FLOOR - 26], text: secs >= 55 ? "60 S: ADD SCAP PULLS" : "", on: true, anchor: "start" },
      ] };
    },
    ghostTime: 0,
  });
})();

/* ---- Hanging leg raise: no swing; legs up, then the pelvis curls ---- */
(() => {
  const BAR = HANG_BAR, SH = [145, BAR[1] + 61.6];
  const K = (trunk, thigh, shin) => ({ trunk, head: trunk * 0.3, anchor: SH, thighN: thigh, shinN: shin, footN: shin - 14, thighF: thigh + 3, shinF: shin + 3, footF: shin - 11 });
  const down = K(-3, 178, 180), legsUp = K(-8, 92, 90), curl = K(-19, 72, 70);
  FIGS.push({
    id: "hanging-leg-raise", view: "SIDE",
    frame: { k: 1, cx: 150, cy: 162 },
    keys: { down, legsUp, curl },
    seq: [
      { label: "Raise", dur: 1, from: "down", to: "legsUp", ease: "inOut", effort: 0.85 },
      { label: "Curl", dur: 0.5, from: "legsUp", to: "curl", ease: "inOut", effort: 1 },
      { label: "Hold", dur: 0.35, from: "curl", to: "curl", effort: 1 },
      { label: "Lower", dur: 2.2, from: "curl", to: "down", ease: "inOut", effort: 0.7 },
      { label: "Still", dur: 0.45, from: "down", to: "down", effort: 0.25 },
    ],
    ghostKey: "curl",
    ghostFor: near => (near === "down" ? "curl" : "down"),
    muscles: { core: 1, quads: 0.5, forearms: 0.35, lats: 0.3 },
    build(pose, ctx) {
      const J = solveSide(pose, "shoulder", hangHands(BAR, [1, 0.8]));
      const curled = pose.trunk <= -15;
      const still = ctx.phase === "Lower" || ctx.phase === "Still";
      const els = drawSide(J, ctx.mus, {
        back: [...floorEls(HANG_FLOOR, 40, 260), floorShadow(ctx, 150, HANG_FLOOR, 30, 0.45), ...hangRig(BAR), cueLine([SH[0], BAR[1] + 4], [SH[0], HANG_FLOOR - 6], still)],
        front: hangBarEls(BAR),
      });
      return { els, J, labels: [
        { at: [J.hip[0] + 4, J.hip[1] + 26], text: "PELVIS CURLS UP", on: curled, anchor: "start" },
        { at: [SH[0] - 4, HANG_FLOOR - 14], text: "NO SWING", on: still, anchor: "end" },
      ] };
    },
  });
})();
