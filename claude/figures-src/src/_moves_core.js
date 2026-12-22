/* =========================================================
   The five movements
   ========================================================= */
const FIGS = [];

/* ---- 1. Barbell back squat (side, barbell) ---- */
(() => {
  const ANK = [146, 261.6];
  const legs = (th, sh, ft) => ({ thighN: th, shinN: sh, footN: ft, thighF: th, shinF: sh, footF: ft });
  const top = Object.assign({ trunk: 8, head: 2, anchor: ANK }, legs(179, 183, 90));
  const bot = Object.assign({ trunk: 33, head: 20, anchor: ANK }, legs(80, 215, 90));
  const barOf = J => add(add(J.shoulder, mul(J.ant, -5.5)), mul(J.d, 3)); // high bar, on the traps
  const hands = J => { const b = barOf(J); return { N: { at: b, pref: [-0.4, 1] }, F: { at: b, pref: [-0.4, 1] } }; };
  const midfoot = ANK[0] + 5.5;
  const kneeBottom = solveSide(bot, "ankleN", hands).kneeN[1];
  FIGS.push({
    id: "bb-back-squat", name: "Barbell Back Squat", tone: "power", day: "Legs A", view: "SIDE",
    tip: "Primary lower body strength marker. Full depth (hip crease at or below knee level). Brace hard before each rep. Controlled descent, powerful drive out of the hole. Feet roughly shoulder width, toes pointed slightly out.",
    video: "https://www.youtube.com/watch?v=ultWZbUMPL8",
    frame: { k: 1.2, cx: 150, cy: 186 },
    keys: { top, bot },
    seq: [
      { label: "Brace", dur: 0.8, from: "top", to: "top", effort: 0.45 },
      { label: "Down", dur: 2, from: "top", to: "bot", ease: "inOut", effort: 0.8 },
      { label: "Drive", dur: 1.1, from: "bot", to: "top", ease: "inOut", effort: 1 },
    ],
    ghostKey: "bot",
    muscles: { quads: 1, glutes: 1, erectors: 0.5, hams: 0.4 },
    build(pose, ctx) {
      // lean the trunk exactly enough to keep the bar over midfoot at every frame
      const hipX = ANK[0] - (dir(pose.shinN)[0] * B.shin + dir(pose.thighN)[0] * B.thigh);
      const R = Math.hypot(B.sh + 3, 4.5), phi = Math.atan2(4.5, B.sh + 3);
      pose = Object.assign({}, pose, { trunk: (phi + Math.asin(clamp((midfoot - hipX) / R, -1, 1))) / D2R });
      const J = solveSide(pose, "ankleN", hands);
      const bar = barOf(J);
      const deep = J.hip[1] >= kneeBottom - 0.6;
      const cues = [
        cueLine([midfoot, 272], [midfoot, 94], false),
        cueLine([90, kneeBottom], [214, kneeBottom], deep),
      ];
      // plate sits behind the lifter so the body stays readable; the sleeve end shows on top
      const plate = [
        pth(circle(bar, 22.5), "iron-glass"),
        pth(circle(bar, 15.5), "line-dim"),
      ];
      const hub = [pth(circle(bar, 3.8), "iron"), pth(circle(bar, 1.5), "dot")];
      const body = drawSide(J, ctx.mus, { back: [...floorEls(270, 40, 260), floorShadow(ctx, midfoot, 270, 30), ...cues], afterFar: plate, front: hub });
      return {
        els: body, J,
        labels: [
          { at: [midfoot + 3, 97], text: "BAR OVER MIDFOOT", on: false, anchor: "start" },
          { at: [92, kneeBottom - 4], text: "DEPTH", on: deep, anchor: "start" },
        ],
        dots: [{ at: bar, on: Math.abs(bar[0] - midfoot) < 7 }],
      };
    },
  });
})();

/* ---- 2. Weighted pull-up (side, bar overhead, dip belt) ---- */
(() => {
  const BAR = [150, 58];
  const legs = { thighN: 168, shinN: 222, footN: 172, thighF: 173, shinF: 232, footF: 182 };
  const bot = Object.assign({ trunk: -4, head: 0, anchor: [144.5, BAR[1] + 62] }, legs);
  const top = Object.assign({ trunk: -13, head: -12, anchor: [138, BAR[1] + 5] }, legs, { thighN: 160, shinN: 214, thighF: 165, shinF: 226 });
  const hands = () => ({ N: { at: BAR, pref: [1, 0.8] }, F: { at: BAR, pref: [1, 0.8] } });
  FIGS.push({
    id: "weighted-pullup", name: "Weighted Pull-Ups", tone: "power", day: "Pull A", code: "B1", view: "SIDE",
    tip: "Full dead hang at the bottom, chin over bar at the top. Use a belt for added weight. If bodyweight pull-ups aren't solid at 6+ reps yet, do heavy lat pulldowns at the same rep scheme instead.",
    video: "https://www.youtube.com/watch?v=eGo4IYlbE5g",
    frame: { k: 1.02, cx: 150, cy: 152 },
    keys: { bot, top },
    seq: [
      { label: "Hang", dur: 0.7, from: "bot", to: "bot", effort: 0.35 },
      { label: "Pull", dur: 1.1, from: "bot", to: "top", ease: "inOut", effort: 1 },
      { label: "Top", dur: 0.4, from: "top", to: "top", effort: 1 },
      { label: "Lower", dur: 2, from: "top", to: "bot", ease: "inOut", effort: 0.7 },
    ],
    ghostKey: "top",
    muscles: { lats: 1, midback: 0.5, biceps: 0.55, forearms: 0.4, reardelt: 0.4 },
    build(pose, ctx) {
      const J = solveSide(pose, "shoulder", hands);
      const chinOver = J.chin[1] < BAR[1] - 0.5;
      const straight = len(sub(J.gripN, J.shoulder)) > B.ua + B.grip - 2.6;
      // dip belt and plate: the chain hangs plumb from the front of the belt
      const beltA = J.T([0.2, -12.8]), beltB = J.T([0.2, 11.6]);
      const hook = J.T([0.19, 11.2]);
      const plateC = add(hook, [0, 34]);
      const belt = pth(capsule(beltA, beltB, 2.1, 2.1), "iron");
      const chain = pth(line(hook, add(plateC, [0, -2])), "chain");
      const plate = [pth(circle(plateC, 12.5), "iron-glass"), pth(circle(plateC, 8), "line-dim"), pth(circle(plateC, 2.2), "iron")];
      const rig = [
        pth(roundRect(28, 38, 7, 230, 1), "iron-dim"),
        pth(roundRect(28, 50, BAR[0] - 28, 6, 1), "iron-dim"),
      ];
      const cues = [cueLine([60, BAR[1]], [236, BAR[1]], chinOver)];
      const barEls = [pth(circle(BAR, 3.4), "iron"), pth(circle(BAR, 1.2), "dot")];
      const body = drawSide(J, ctx.mus, {
        back: [...floorEls(268, 40, 260), floorShadow(ctx, 146, 268, 26, 0.45), ...rig, ...cues],
        afterTorso: [belt],
        beforeNearArm: [chain, ...plate],
        front: barEls,
      });
      return {
        els: body, J,
        labels: [
          { at: [236, BAR[1] - 5], text: "CHIN OVER BAR", on: chinOver, anchor: "end" },
          { at: [236, BAR[1] + 14], text: "DEAD HANG", on: straight, anchor: "end" },
        ],
      };
    },
  });
})();

/* ---- 3. Dumbbell lateral raise (front view) ---- */
(() => {
  const HIP = [150, 176];
  const down = { abd: 13, bend: 14, anchor: HIP };
  const up = { abd: 90, bend: 14, anchor: HIP };
  FIGS.push({
    id: "db-lateral-raise", name: "Dumbbell Lateral Raises", tone: "hypertrophy", day: "Push B", code: "P2", view: "FRONT",
    tip: "Slight forward lean, thumbs tilted slightly down (like pouring water). Controlled up, slow down. Don't ego-lift these. Feel the burn at rep 10, fight for 15.",
    video: "https://www.youtube.com/watch?v=3VcKaXpzqRo",
    frame: { k: 1.12, cx: 150, cy: 176 },
    keys: { down, up },
    seq: [
      { label: "Raise", dur: 1.1, from: "down", to: "up", ease: "inOut", effort: 1 },
      { label: "Hold", dur: 0.35, from: "up", to: "up", effort: 1 },
      { label: "Lower", dur: 2.6, from: "up", to: "down", ease: "inOut", effort: 0.75 },
      { label: "Reset", dur: 0.4, from: "down", to: "down", effort: 0.3 },
    ],
    ghostKey: "up",
    muscles: { delts: 1 },
    build(pose, ctx) {
      const J = solveFront(pose);
      const high = pose.abd >= 84;
      const dbs = [];
      for (const s of ["R", "L"]) dbs.push(...hexEnd(J["grip" + s], 7.2, "iron"));
      const body = drawFront(J, ctx.mus, { front: dbs });
      const y = J.shoulderY - 1;
      return {
        els: [...floorEls(271, 40, 260), floorShadow(ctx, 150, 271, 34), cueLine([46, y], [254, y], high), ...body], J,
        labels: [{ at: [48, y - 6], text: "SHOULDER HEIGHT", on: high, anchor: "start" }],
      };
    },
  });
})();

/* ---- 4. Seated cable row (side, cable + machine) ---- */
(() => {
  const HIP = [88, 200];
  const legs = { thighN: 78, shinN: 107, footN: 10, thighF: 80, shinF: 109, footF: 10 };
  const reach = Object.assign({ trunk: 14, head: 8, anchor: HIP, handle: [HIP[0] + 69, 169] }, legs);
  const pull = Object.assign({ trunk: -4, head: -3, anchor: HIP, handle: [HIP[0] + 17, 169] }, legs);
  const hands = J => ({ N: { at: J.pose.handle, pref: [-1, 0.55] }, F: { at: J.pose.handle, pref: [-1, 0.55] } });
  const reachX = reach.handle[0];
  const FLOOR = 262;
  FIGS.push({
    id: "seated-cable-row", name: "Seated Cable Row", tone: "hypertrophy", day: "Pull B", code: "B2", view: "SIDE",
    tip: "Sit upright, pull handle to lower chest, squeeze shoulder blades for a one-count. Three-count return on every rep. Pull with the elbows, not the hands.",
    video: "https://www.youtube.com/watch?v=GZbfZ033f74",
    frame: { k: 1.02, cx: 150, cy: 168 },
    keys: { reach, pull },
    seq: [
      { label: "Pull", dur: 1, from: "reach", to: "pull", ease: "inOut", effort: 1 },
      { label: "Squeeze", dur: 1, from: "pull", to: "pull", effort: 1 },
      { label: "Return", dur: 3, from: "pull", to: "reach", ease: "inOut", effort: 0.7 },
      { label: "Reach", dur: 0.45, from: "reach", to: "reach", effort: 0.3 },
    ],
    ghostKey: "reach",
    muscles: { lats: 1, midback: 1, reardelt: 0.55, biceps: 0.45 },
    build(pose, ctx) {
      const J = solveSide(pose, "hip", hands);
      const G = J.gripN;
      const lift = (reachX - pose.handle[0]) * 0.5;
      const squeeze = ctx.phase === "Squeeze";
      const upright = Math.abs(pose.trunk) < 6;
      // machine
      const plateX = J.ankleN[0] + 9.5;
      const pulley = [plateX + 12, 196];
      const colX = 236, colW = 44;
      const topPulley = [colX + colW / 2, 58];
      const stack = [];
      const nPl = 12, ph = 7.2, base = FLOOR - 4;
      for (let i = 0; i < nPl; i++) {
        const fromTop = i; // 0 = top plate
        const y0 = base - (nPl - i) * ph;
        const lifted = fromTop < 5;
        const y = lifted ? y0 - lift : y0;
        stack.push(pth(roundRect(colX + 6, y + 0.6, colW - 12, ph - 1.2, 0.8), lifted && lift > 0.8 ? "lifted" : "iron-dim"));
      }
      const stackTop = base - nPl * ph - lift;
      const machine = [
        pth(roundRect(colX, 46, colW, FLOOR - 46, 1), "iron-dim"),
        pth(`M${colX + 6} 54V${FLOOR - 4}M${colX + colW - 6} 54V${FLOOR - 4}`, "line-dim"),
        ...stack,
        pth(circle(topPulley, 5), "iron"),
        pth(`M${P(pulley)}L${colX + 3} ${FLOOR - 10}L${colX + 3} ${topPulley[1] - 3}L${topPulley[0]} ${topPulley[1] - 5}M${topPulley[0]} ${topPulley[1]}V${r1(stackTop)}`, "cable"),
        pth(circle([colX + 3, FLOOR - 10], 3), "iron"),
        // footplate and rail
        pth(rectPath([plateX + 2, 200], 5, 44, 8), "iron"),
        pth(`M${plateX - 30} ${FLOOR}L${plateX + 4} 222`, "line-dim"),
        pth(circle(pulley, 4), "iron"),
      ];
      const bench = [
        pth(roundRect(22, HIP[1] + 7.5, 104, 8, 1.5), "iron"),
        pth(`M34 ${HIP[1] + 16}V${FLOOR}M114 ${HIP[1] + 16}V${FLOOR}`, "line-dim"),
        pth(roundRect(26, FLOOR - 3, 96, 3, 1), "iron-dim"),
      ];
      const handle = [
        pth(line(G, pulley), "cable"),
        pth(poly([add(G, [-2.5, -4.2]), add(G, [-2.5, 4.2]), add(G, [5, 0])]), "iron"),
      ];
      const plumb = cueLine(J.hip, [J.hip[0], J.hip[1] - 76], upright);
      const blade = J.T([0.8, -13]);
      return {
        els: drawSide(J, ctx.mus, { back: [...floorEls(FLOOR, 16, 290), floorShadow(ctx, 92, FLOOR, 78, 0.8), floorShadow(ctx, 258, FLOOR, 34, 0.7), plumb, ...machine, ...bench], afterFar: [], front: handle }), J,
        labels: [
          { at: [J.hip[0] - 3, J.hip[1] - 80], text: "UPRIGHT", on: upright, anchor: "middle" },
          { at: [blade[0] - 6, blade[1] + 2], text: "SQUEEZE", on: squeeze, anchor: "end" },
        ],
      };
    },
  });
})();

/* ---- 5. Farmer carry (side, walking, planted-foot gait) ----
   Feet are placed first, legs solved to reach them. The stance foot is locked to the
   scrolling floor, so contact timing is exact: both feet are down during double support. */
(() => {
  const CYCLE = 0.95, FLOOR = 270, HX = 150;
  const STANCE = 0.62, STEP = 30, CLEAR = 6; // short, fast strides (BarBend)
  const LEGLEN = B.thigh + B.shin;
  const SPEED = STEP / (STANCE * CYCLE);
  const ang = v => Math.atan2(v[0], -v[1]) / D2R;
  const heelOff = th => { const u = dir(90 + th), dn = [-u[1], u[0]]; return add(mul(u, -2.5), mul(dn, 4.2)); };
  const toeOff = th => { const u = dir(90 + th), dn = [-u[1], u[0]]; return add(mul(u, 14), mul(dn, 5.6)); };
  const smooth = t => t * t * (3 - 2 * t);
  // foot tilt: toes up at heel strike, flat through mid-stance, heel peels at push-off
  const tiltAt = p => {
    if (p < 0.08) return -10 * (1 - smooth(p / 0.08));
    if (p < 0.44) return 0;
    if (p < STANCE) return 32 * smooth((p - 0.44) / (STANCE - 0.44));
    if (p < 0.82) return 32 * (1 - smooth((p - STANCE) / (0.82 - STANCE)));
    return -10 * smooth((p - 0.82) / 0.18);
  };
  // ankle position relative to the hip's x, for leg phase p (0 = heel strike)
  const stanceAnkle = p => {
    const gx = STEP / 2 - STEP * (p / STANCE), th = tiltAt(p);
    if (p < 0.08) { const hc = [gx - 2.5, FLOOR - 4.2]; return { a: sub(hc, heelOff(th)), th }; }
    if (p < 0.44) return { a: [gx, FLOOR - 8.4], th };
    const tc = [gx + 14, FLOOR - 2.6]; return { a: sub(tc, toeOff(th)), th };
  };
  const ankleAt = p => {
    p = ((p % 1) + 1) % 1;
    if (p < STANCE) return stanceAnkle(p);
    const s = (p - STANCE) / (1 - STANCE), th = tiltAt(p);
    const A0 = stanceAnkle(STANCE - 1e-6).a, A1 = stanceAnkle(0).a, e = smooth(s);
    let a = [lerp(A0[0], A1[0], e), lerp(A0[1], A1[1], e) - CLEAR * Math.sin(Math.PI * s)];
    // never let the swinging toe scrape the floor
    const low = Math.max(add(a, heelOff(th))[1] + 4.2, add(a, toeOff(th))[1] + 2.6);
    if (low > FLOOR - 0.8) a = [a[0], a[1] - (low - (FLOOR - 0.8))];
    return { a, th };
  };
  // hip rides lowest just after each heel strike, highest at mid-stance
  const reachAt = x => Math.sqrt(Math.max(0, (LEGLEN - 1.2) ** 2 - x * x));
  const HIP_LO = FLOOR - 8.4 - reachAt(STEP / 2 + 1), HIP_HI = HIP_LO - 1.8;
  const hipYAt = ph => lerp(HIP_LO, HIP_HI, 0.5 - 0.5 * Math.cos(4 * Math.PI * (ph - 0.06)));
  const legIK = (hip, ank) => {
    const v = sub(ank, hip), d = clamp(len(v), 10, LEGLEN - 0.05), u = nrm(v);
    const A = Math.acos(clamp((B.thigh ** 2 + d * d - B.shin ** 2) / (2 * B.thigh * d), -1, 1));
    const k1 = add(hip, mul(rot(u, A), B.thigh)), k2 = add(hip, mul(rot(u, -A), B.thigh));
    const knee = k1[0] > k2[0] ? k1 : k2; // knee bends forward
    return { thigh: ang(sub(knee, hip)), shin: ang(sub(ank, knee)) };
  };
  const place = ph => {
    const hip = [HX, hipYAt(ph)];
    const legs = {};
    for (const [s, off] of [["N", 0], ["F", 0.5]]) {
      const { a, th } = ankleAt(ph + off);
      const ik = legIK(hip, [HX + a[0], a[1]]);
      legs["thigh" + s] = ik.thigh; legs["shin" + s] = ik.shin; legs["foot" + s] = 90 + th;
    }
    const sw = 2.5 * Math.sin(2 * Math.PI * ph);
    return Object.assign({ trunk: 2, head: 1, uaN: 181 - sw, faN: 178 - sw, uaF: 181 + sw, faF: 178 + sw, anchor: hip }, legs);
  };
  const YD_TIME = 14; // one 40 yd trip, fast-forwarded
  // crown height at the tallest point of the stride
  let TALL = 1e9; for (let i = 0; i < 60; i++) { const J = solveSide(place(i / 60), "hip"); TALL = Math.min(TALL, J.H([0, -11])[1]); }
  FIGS.push({
    id: "farmer-carry", name: "Farmer Carry", tone: "power", day: "Legs A", view: "SIDE",
    tip: "Log the weight in ONE hand. Heavy dumbbells or handles, ribs down, shoulders back, walk tall and controlled. Grip usually quits first, which is the training effect. Nothing after this needs your grip, so empty the tank.",
    video: "https://www.youtube.com/results?search_query=farmer+carry+proper+form",
    frame: { k: 1.16, cx: 150, cy: 184 },
    procedural: true,
    period: YD_TIME,
    seqLabels: [{ label: "Walk for time", dur: YD_TIME }],
    muscles: { forearms: 1, traps: 1, core: 0.55 },
    build(_pose, ctx) {
      const ph = (ctx.time / CYCLE) % 1;
      const pose = place(ph);
      const J = solveSide(pose, "hip");
      const dbN = dumbbellSide(add(J.gripN, [0, 0.5]), "iron", 19);
      const dbF = dumbbellSide(add(add(J.gripF, [0, 0.5]), [-2.8, 0]), "iron-dim", 19);
      const head = J.H([0, -11]);
      const plumb = cueLine([HX - 34, TALL], [HX + 40, TALL], Math.abs(head[1] - TALL) < 1.2);
      const els = drawSide(J, ctx.mus, {
        back: [...floorEls(FLOOR, 30, 270, -ctx.time * SPEED), floorShadow(ctx, HX + 4, FLOOR, 34), plumb, ...dbF],
        front: dbN,
      });
      // redraw near hand over the dumbbell handle so the grip reads
      els.push(pth(capsule(J.wristN, add(J.gripN, mul(J.faDirN, 2)), 3.3, 3.1), "body", "fill:#9197A0"));
      const yd = Math.min(40, Math.floor((ctx.time % YD_TIME) / YD_TIME * 41));
      return { els, J, labels: [{ at: [HX + 40, TALL - 4], text: "WALK TALL", on: Math.abs(head[1] - TALL) < 1.2, anchor: "end" }], yd, count: `0:${String(Math.floor(ctx.time % YD_TIME * 40 / YD_TIME)).padStart(2, "0")} / 0:40`, tempoLabel: `Walk · ${Math.floor(ctx.time % YD_TIME * 40 / YD_TIME)} s` };
    },
    ghostTime: CYCLE * 0.5,
  });
})();

/* =========================================================
   SET 2: floor, air, machines
   ========================================================= */
const SET2 = [];

/* ---- 6. Pike push-up (hands AND feet planted) ----
   Keys hold only trunk angle and shoulder-to-wrist span. Each frame the hip is solved on
   the circle the straight legs allow around the fixed ankle, so neither end ever slides. */
(() => {
  const FLOOR = 252, TOE = [74, FLOOR], TILT = 38;
  const tOff = th => { const u = dir(90 + th), dn = [-u[1], u[0]]; return add(mul(u, 14), mul(dn, 5.6)); };
  const ANK = sub([TOE[0], FLOOR - 2.6], tOff(TILT));
  const WR = [TOE[0] + 94, FLOOR - 3.6];
  const LL = B.thigh + B.shin;
  const shoulderFor = (hip, phi) => { const d = dir(phi); return add(add(hip, mul(d, B.sh)), mul([-d[1], d[0]], 1)); };
  const hipFor = (phi, span) => {
    let lo = 0, hi = 80;
    const f = th => len(sub(shoulderFor(add(ANK, mul(dir(th), LL)), phi), WR)) - span;
    for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (f(m) > 0) lo = m; else hi = m; }
    return add(ANK, mul(dir((lo + hi) / 2), LL));
  };
  // top: arms straight, in line with the trunk. bottom: found by search so the head arrives
  // in front of the hands, shoulders over the wrists, elbows folding back near 80 degrees
  const hipTop = hipFor(146, 56.6);
  const top = { th: angOf(sub(hipTop, ANK)), phi: 146, head: 150 };
  const bot = { th: 48, phi: 138, head: 158 };
  const topHipY = hipTop[1];
  const poseOf = p => {
    const hip = add(ANK, mul(dir(p.th), LL)), la = angOf(sub(ANK, hip));
    return { trunk: p.phi, head: p.head, thighN: la, shinN: la, footN: 90 + TILT, thighF: la, shinF: la, footF: 90 + TILT, anchor: hip };
  };
  const hands = () => ({ N: { at: WR, pref: [-0.8, -0.6], wrist: true, handDir: [1, 0.04] }, F: { at: WR, pref: [-0.8, -0.6], wrist: true, handDir: [1, 0.04] } });
  SET2.push({
    id: "pike-pushup", name: "Pike Push-Ups", tone: "hypertrophy", day: "Push B", code: "P2", view: "SIDE",
    tip: "Hips high, head between the arms, pressing vertically. Entry point toward handstand push-ups. If too hard, elevate feet on a bench to reduce load. Track rep counts. When hitting 15+ on both sets, elevate feet higher.",
    video: "https://www.youtube.com/watch?v=paCOGgmLCA0",
    frame: { k: 1.2, cx: 128, cy: 196 },
    keys: { top, bot },
    seq: [
      { label: "Lower", dur: 2, from: "top", to: "bot", ease: "inOut", effort: 0.8 },
      { label: "Press", dur: 1, from: "bot", to: "top", ease: "inOut", effort: 1 },
      { label: "Top", dur: 0.5, from: "top", to: "top", effort: 0.35 },
    ],
    ghostKey: "bot",
    muscles: { delts: 1, triceps: 0.55 },
    build(p, ctx) {
      const J = solveSide(poseOf(p), "hip", hands);
      // head lowers between the hands until it nearly touches the floor (NASM)
      const stacked = Math.abs(J.head[0] - WR[0]) < 9 && J.head[1] > FLOOR - 24;
      const hipsHigh = J.hip[1] <= topHipY + 3;
      const els = drawSide(J, ctx.mus, {
        back: [...floorEls(FLOOR, 30, 250), floorShadow(ctx, 120, FLOOR, 56, 0.8),
          cueLine([WR[0], FLOOR], [WR[0], FLOOR - 104], stacked),
          cueLine([J.hip[0] - 30, topHipY - 12], [J.hip[0] + 30, topHipY - 12], hipsHigh)],
      });
      return { els, J, labels: [
        { at: [WR[0] + 3, FLOOR - 100], text: "HEAD BETWEEN ARMS", on: stacked, anchor: "start" },
        { at: [J.hip[0] - 30, topHipY - 16], text: "HIPS HIGH", on: hipsHigh, anchor: "start" },
      ] };
    },
  });
})();

/* ---- 7. Weighted dips (bodyweight on the hands, belt) ---- */
(() => {
  const G = [150, 150], FLOOR = 276;
  const legs = { thighN: 172, shinN: 230, footN: 176, thighF: 176, shinF: 238, footF: 184 };
  const top = Object.assign({ trunk: 6, head: 4, anchor: [G[0] - 2, G[1] - 62.5] }, legs);
  const bot = Object.assign({ trunk: 24, head: 16, anchor: [G[0] + 19, G[1] - 41] }, legs, { thighN: 166, thighF: 170 });
  const hands = () => ({ N: { at: G, pref: [-1, 0.1] }, F: { at: G, pref: [-1, 0.1] } });
  SET2.push({
    id: "weighted-dips-a", name: "Weighted Dips", tone: "power", day: "Push A", code: "P1", view: "SIDE",
    tip: "Use a belt or hold a dumbbell between the feet. Slight forward lean to keep emphasis on chest and triceps. Full depth, elbows to roughly 90 degrees. If bodyweight dips aren't at 8+ clean reps yet, stay unweighted.",
    video: "https://www.youtube.com/watch?v=2z8JmcrW-As",
    frame: { k: 1.08, cx: 150, cy: 168 },
    keys: { top, bot },
    seq: [
      { label: "Lower", dur: 2, from: "top", to: "bot", ease: "inOut", effort: 0.75 },
      { label: "Hold", dur: 0.3, from: "bot", to: "bot", effort: 0.9 },
      { label: "Press", dur: 1, from: "bot", to: "top", ease: "inOut", effort: 1 },
      { label: "Lock", dur: 0.45, from: "top", to: "top", effort: 0.35 },
    ],
    ghostKey: "bot",
    muscles: { chest: 1, triceps: 1, frontdelt: 0.5 },
    build(pose, ctx) {
      const J = solveSide(pose, "shoulder", hands);
      const ang = jointAngle(J.shoulder, J.elbowN, J.wristN);
      const ninety = Math.abs(ang - 90) < 7;
      const beltA = J.T([0.2, -12.8]), beltB = J.T([0.2, 11.6]), hook = J.T([0.19, 11.2]);
      const plateC = add(hook, [0, 34]);
      const station = [
        pth(`M104 ${G[1]}V${FLOOR}M204 ${G[1]}V${FLOOR}`, "line-dim"),
        pth(roundRect(96, FLOOR - 3, 116, 3, 1), "iron-dim"),
        pth(roundRect(92, G[1] - 1.8, 124, 3.6, 1.8), "iron-dim"),
      ];
      const nearBar = pth(roundRect(92, G[1] - 2, 124, 4, 2), "iron");
      const els = drawSide(J, ctx.mus, {
        back: [...floorEls(FLOOR, 40, 260), floorShadow(ctx, 154, FLOOR, 40, 0.5), ...station],
        afterTorso: [pth(capsule(beltA, beltB, 2.1, 2.1), "iron")],
        beforeNearArm: [pth(line(hook, add(plateC, [0, -2])), "chain"), pth(circle(plateC, 12.5), "iron-glass"), pth(circle(plateC, 8), "line-dim"), pth(circle(plateC, 2.2), "iron"), nearBar],
        front: [pth(protractor(J.elbowN, J.shoulder, J.wristN, 9), "cue" + (ninety ? " on" : ""))],
      });
      const lp = add(J.elbowN, [-12, -8]);
      return { els, J, labels: [
        { at: lp, text: `${Math.round(ang)}°`, on: ninety, anchor: "end" },
        { at: [74, G[1] - 58], text: "ELBOWS TO 90°", on: ninety, anchor: "start" },
      ] };
    },
  });
})();

/* ---- 8. Lying leg curl (prone on a machine) ---- */
(() => {
  const HIP = [152, 186], FLOOR = 262;
  const PAD = HIP[1] + 10.6;
  // handles stick out from the sides of the pad at chest level (ACE, Gravitus): hold lightly to pin the hips
  const SH_X = HIP[0] + B.sh;
  const handle = [SH_X + 20, PAD + 9];
  const keyOf = flex => ({ flex });
  const poseOf = p => {
    const sh = 270 + p.flex;
    return { trunk: 90, head: 100, thighN: 270, shinN: sh, footN: sh - 84, thighF: 270, shinF: sh + 1, footF: sh - 83, anchor: HIP };
  };
  const hands = () => ({ N: { at: handle, pref: [-0.25, 1] }, F: { at: handle, pref: [-0.25, 1] } });
  const KNEE = add(HIP, mul(dir(270), B.thigh));
  SET2.push({
    id: "lying-leg-curl", name: "Lying Leg Curl", tone: "hypertrophy", day: "Legs B", code: "L2", view: "SIDE",
    tip: "Squeeze hard at peak contraction, three-count negative on every rep. Don't let hips lift off the pad. RDL on power day loads hamstrings stretched; leg curl loads them shortened. You need both.",
    video: "https://www.youtube.com/watch?v=1Tq3QdYUuHs",
    frame: { k: 1.12, cx: 150, cy: 184 },
    // top at shins about vertical (ACE); bottom stops just short of straight so the stack never rests (NASM, Gravitus)
    keys: { ext: keyOf(10), curl: keyOf(95) },
    seq: [
      { label: "Curl", dur: 1, from: "ext", to: "curl", ease: "inOut", effort: 1 },
      { label: "Squeeze", dur: 1, from: "curl", to: "curl", effort: 1 },
      { label: "Lower", dur: 3, from: "curl", to: "ext", ease: "inOut", effort: 0.7 },
      { label: "Reset", dur: 0.4, from: "ext", to: "ext", effort: 0.3 },
    ],
    ghostKey: "curl",
    muscles: { hams: 1, calves: 0.45, glutes: 0.4 },
    build(p, ctx) {
      const pose = poseOf(p);
      const J = solveSide(pose, "hip", hands);
      const u = dir(pose.shinN), post = [-u[1], u[0]];
      // roller on the lower calf, above the Achilles (Gravitus)
      const rollerOn = add(J.kneeN, mul(u, B.shin * 0.76));
      const roller = add(rollerOn, mul(post, 4.1 + 5.5)); // calf side of the leg, not the shin
      const phase = ctx.seg ? ctx.seg.label : "";
      const squeeze = phase === "Squeeze";
      const hipsOn = phase === "Curl" || phase === "Squeeze";
      const bench = [
        pth(roundRect(HIP[0] - 38, PAD, 128, 9, 2), "iron"),
        pth(`M${HIP[0] - 26} ${PAD + 9}V${FLOOR}M${HIP[0] + 76} ${PAD + 9}V${FLOOR}`, "line-dim"),
        pth(roundRect(HIP[0] - 34, FLOOR - 3, 116, 3, 1), "iron-dim"),
        pth(`M${handle[0]} ${PAD + 4}V${handle[1]}`, "line-dim"),
      ];
      const lever = [
        pth(line(KNEE, roller), "cable", "stroke-width:2.2"),
        pth(circle(KNEE, 4.2), "iron"),
        pth(circle(roller, 5.5), "iron"),
        pth(circle(roller, 1.6), "dot"),
      ];
      const hipLine = HIP[1] - 16;
      const els = drawSide(J, ctx.mus, {
        back: [...floorEls(FLOOR, 30, 270), floorShadow(ctx, 160, FLOOR, 60, 0.7), ...bench,
          cueLine([HIP[0] - 22, hipLine], [HIP[0] + 22, hipLine], hipsOn)],
        beforeNearArm: [pth(circle(handle, 3.2), "iron")],
        front: lever,
      });
      const hm = J.T([-0.1, -16]);
      return { els, J, labels: [
        { at: [HIP[0] + 24, hipLine + 2.5], text: "HIPS DOWN", on: hipsOn, anchor: "start" },
        { at: [KNEE[0] + 22, KNEE[1] - 30], text: "SQUEEZE", on: squeeze, anchor: "start" },
      ] };
    },
  });
})();

/* ---- 9. Leg press (45° sled, reclined seat) ---- */
(() => {
  const HIP = [96, 214], FLOOR = 270, TRUNK = -54, RAIL = dir(45);
  const FOOT = 45 - 90; // foot runs along the platform, which sits at 90° to the rails; sole faces up the rails
  const KNEE_PREF = [-0.62, -0.78];
  const A_TOP = add(HIP, mul(dir(56), 83.2));
  // travel chosen so the bottom knee angle is about 75 degrees
  let S = 0; { let lo = 0, hi = 60; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; const d = len(sub(sub(A_TOP, mul(RAIL, m)), HIP)); if (d > 51.4) lo = m; else hi = m; } S = (lo + hi) / 2; }
  const ankleAt = s => sub(A_TOP, mul(RAIL, S * (1 - s)));
  const uF = dir(FOOT), dnF = [-uF[1], uF[0]]; // uF heel->toe along the platform, dnF = sole normal = rail direction
  const poseOf = p => {
    const a = ankleAt(p.s), ik = legIK(HIP, a, KNEE_PREF);
    return { trunk: TRUNK, head: TRUNK + 16, thighN: ik.thigh, shinN: ik.shin, footN: FOOT, thighF: ik.thigh, shinF: ik.shin, footF: FOOT, anchor: HIP };
  };
  const hands = J => { const h = J.T([-0.02, -10]); return { N: { at: h, pref: [0.3, 1] }, F: { at: h, pref: [0.3, 1] } }; };
  SET2.push({
    id: "leg-press", name: "Leg Press", tone: "power", day: "Legs A", view: "SIDE",
    tip: "Feet high and wide for more glute and hamstring emphasis, or centered for quad emphasis. Full range of motion, knees tracking over toes. Don't lock out at the top.",
    video: "https://www.youtube.com/watch?v=IZxyjW7MPJQ",
    frame: { k: 1.02, cx: 156, cy: 164 },
    keys: { top: { s: 1 }, bot: { s: 0 } },
    seq: [
      { label: "Lower", dur: 2, from: "top", to: "bot", ease: "inOut", effort: 0.8 },
      { label: "Press", dur: 1, from: "bot", to: "top", ease: "inOut", effort: 1 },
      { label: "Top", dur: 0.45, from: "top", to: "top", effort: 0.4 },
    ],
    ghostKey: "bot",
    muscles: { quads: 1, glutes: 1, hams: 0.4 },
    build(p, ctx) {
      const pose = poseOf(p);
      const J = solveSide(pose, "hip", hands);
      const kneeA = jointAngle(J.hip, J.kneeN, J.ankleN);
      const deep = kneeA <= 80, soft = kneeA >= 156 && kneeA <= 172;
      const ank = J.ankleN;
      // platform square to the rails, sled behind it, rails under the sled
      const plateC = add(add(ank, mul(dnF, 10.9)), mul(uF, 5));
      const sledC = add(plateC, mul(RAIL, 15));
      const sled0 = add(add(add(ankleAt(0), mul(dnF, 10.9)), mul(uF, 5)), mul(RAIL, 15));
      const railA = add(sub(sled0, mul(uF, 27)), mul(RAIL, -26));
      const railPt = t => add(railA, mul(RAIL, t));
      const railB = railPt(128);
      const seatC = J.T([-0.2, 1]);
      const backC = J.T([0.5, -15.8]);
      const ant = [-J.d[1], J.d[0]];
      const deck = [
        pth(`M${P(railA)}L${P(railB)}M${P(add(railA, mul(uF, -4)))}L${P(add(railB, mul(uF, -4)))}`, "line-dim"),
        pth(`M${P(railPt(12))}V${FLOOR}M${P(railPt(96))}V${FLOOR}`, "line-dim"),
        pth(roundRect(railPt(12)[0] - 12, FLOOR - 3, railPt(96)[0] - railPt(12)[0] + 24, 3, 1), "iron-dim"),
        // backrest, seat, frame
        pth(`M${P(add(seatC, [0, 10]))}L${P([seatC[0] + 4, FLOOR])}M${P(add(backC, mul(ant, -6)))}L${P([backC[0] - 14, FLOOR])}`, "line-dim"),
        pth(roundRect(seatC[0] - 26, FLOOR - 3, 46, 3, 1), "iron-dim"),
        pth(rectAlong(backC, J.d, 62, 6), "iron"),
        pth(rectAlong(add(seatC, mul(ant, 0)), ant, 30, 6), "iron"),
      ];
      const sled = [
        pth(rectAlong(sledC, uF, 46, 22), "iron-dim"),
        pth(circle(sledC, 17), "iron"),
        pth(circle(sledC, 11.5), "line-dim"),
        pth(circle(sledC, 2.4), "dot"),
        pth(rectAlong(plateC, uF, 46, 5), "iron"),
      ];
      const els = drawSide(J, ctx.mus, {
        back: [...floorEls(FLOOR, 16, 290), floorShadow(ctx, 150, FLOOR, 110, 0.7), ...deck, ...sled],
      });
      const kl = J.kneeN;
      return { els, J, labels: [
        { at: [HIP[0] - 34, 94], text: "FULL DEPTH", on: deep, anchor: "start" },
        { at: [HIP[0] - 34, 104], text: "SOFT KNEES, NO LOCKOUT", on: soft, anchor: "start" },
      ] };
    },
  });
})();

/* ---- 10. Broad jump (airborne, travels) ----
   Ground phases pin the toe to the floor; the flight arcs the hip between the take-off
   and landing positions. Reset fades out and back in at the start line. */
(() => {
  const FLOOR = 266, T0 = 70, T1 = 186, APEX = 24;
  const arms = (ua, fa) => ({ uaN: ua, faN: fa, uaF: ua + 3, faF: fa + 3 });
  const K = (trunk, head, thigh, shin, foot, ua, fa, at) => Object.assign({ trunk, head, thighN: thigh, shinN: shin, footN: foot, thighF: thigh, shinF: shin, footF: foot, at }, arms(ua, fa));
  const keys = {
    set:     K(4, 2, 179, 181, 90, 182, 178, 0),
    load:    K(48, 28, 118, 212, 90, 244, 236, 0),
    takeoff: K(30, 14, 197, 201, 152, 36, 28, 0),
    tuck:    K(26, 12, 96, 172, 112, 58, 50, 0.5),
    land:    K(22, 10, 138, 200, 118, 84, 78, 1), // toes first, then roll to the heel
    stick:   K(42, 22, 106, 216, 90, 96, 88, 1),
  };
  // hip position that puts this pose's toe on the given mark and its lowest point on the floor
  const hipOn = (p, tx) => {
    const J0 = solveSide(Object.assign({}, p, { anchor: [0, 0] }), "hip");
    return [tx - J0.toeN[0], FLOOR - soleY(J0, "N")];
  };
  const H0 = hipOn(keys.takeoff, T0), H1 = hipOn(keys.land, T1);
  SET2.push({
    id: "broad-jump", name: "Broad Jumps", tone: "calisthenics", day: "Calisthenics Legs", code: "CL", view: "SIDE",
    tip: "Swing the arms, jump forward for distance, land soft with bent knees. Replaces box jumps: same hip power, nothing to trip over. Reset fully between reps, this is a power exercise not conditioning.",
    video: "https://www.youtube.com/results?search_query=broad+jump+technique",
    frame: { k: 1.0, cx: 150, cy: 178 },
    keys,
    seq: [
      { label: "Set", dur: 0.6, from: "set", to: "set", effort: 0.2 },
      { label: "Load", dur: 0.7, from: "set", to: "load", ease: "inOut", effort: 0.6 },
      { label: "Drive", dur: 0.3, from: "load", to: "takeoff", ease: "inOut", effort: 1 },
      { label: "Fly", dur: 0.55, from: "takeoff", via: "tuck", to: "land", ease: "inOut", effort: 0.5 },
      { label: "Land", dur: 0.3, from: "land", to: "stick", ease: "out", effort: 0.9 },
      { label: "Stick", dur: 0.7, from: "stick", to: "stick", effort: 0.5 },
      { label: "Reset", dur: 0.9, from: "stick", to: "set", effort: 0.1 },
    ],
    ghostKey: "stick",
    ghostFor: near => (near === "land" || near === "stick") ? "set" : "stick",
    muscles: { glutes: 1, quads: 1, hams: 0.5, calves: 0.5 },
    build(p, ctx) {
      const label = ctx.seg ? ctx.seg.label : "";
      let pose, opacity = 1;
      if (label === "Fly") {
        const t = ctx.pt;
        pose = Object.assign({}, p, { anchor: [lerp(H0[0], H1[0], t), lerp(H0[1], H1[1], t) - APEX * 4 * t * (1 - t)] });
      } else if (label === "Reset") {
        const t = ctx.pt;
        if (t < 0.35) { opacity = 1 - t / 0.35; pose = Object.assign({}, keys.stick, { anchor: hipOn(keys.stick, T1) }); }
        else { opacity = (t - 0.35) / 0.65; pose = Object.assign({}, keys.set, { anchor: hipOn(keys.set, T0) }); }
      } else {
        pose = Object.assign({}, p, { anchor: hipOn(p, p.at >= 0.5 ? T1 : T0) });
      }
      const J = solveSide(pose, "hip");
      const landed = label === "Land" || label === "Stick";
      const soft = landed && (180 - jointAngle(J.hip, J.kneeN, J.ankleN)) > 45;
      const heel1 = T1 - 17, dy = FLOOR + 12;
      const dim = [
        pth(`M${T0} ${FLOOR + 5}V${dy + 4}M${heel1} ${FLOOR + 5}V${dy + 4}M${T0} ${dy}H${heel1}`, "cue" + (landed ? " on" : ""), "stroke-dasharray:none"),
        pth(`M${T0 + 5} ${dy - 2.5}L${T0} ${dy}L${T0 + 5} ${dy + 2.5}M${heel1 - 5} ${dy - 2.5}L${heel1} ${dy}L${heel1 - 5} ${dy + 2.5}`, "cue" + (landed ? " on" : ""), "stroke-dasharray:none"),
      ];
      const shadowX = J.hip[0] + 6, air = Math.max(0, FLOOR - 8 - soleY(J, "N") + 8);
      const els = drawSide(J, ctx.mus, {
        back: [...floorEls(FLOOR, 30, 270), floorShadow(ctx, shadowX, FLOOR, 30 - Math.min(14, air * 0.5), 1 - Math.min(0.6, air * 0.03)), ...dim],
      });
      return { els, J, opacity, labels: [
        { at: [(T0 + heel1) / 2, dy + 10], text: "DISTANCE", on: landed, anchor: "middle" },
        { at: [J.kneeN[0] + 10, J.kneeN[1] - 6], text: soft ? "LAND SOFT" : "", on: soft, anchor: "start" },
      ] };
    },
  });
})();

SET2.forEach(f => f.set = 2);
FIGS.forEach(f => f.set = f.set || 1);
FIGS.unshift(...SET2);
