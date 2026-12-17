/* =========================================================
   PHASE 2 · BATCH 7: floor, core, holds, and the odd ones
   Holds (superman, hollow hold, wall sit, neck isometrics) run
   as procedural phases with a timer instead of a rep loop.
   ========================================================= */
const mmss = sec => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, "0")}`;
const LAT_SUP_R = [0, 0, 1];         // supine, head to the right: R is the near side
// a timed hold or other procedural 3D figure. def.phases: [{label, dur, effort}]; def.spec(a, t) with a = {i, pt, ph}
function holdMove(def) {
  const cam = def.cam || camSide(), P = cam.P;
  const total = def.phases.reduce((s, q) => s + q.dur, 0);
  const at = t => {
    let tt = ((t % total) + total) % total, i = 0;
    while (i < def.phases.length - 1 && tt > def.phases[i].dur) { tt -= def.phases[i].dur; i++; }
    return { i, pt: clamp(tt / def.phases[i].dur, 0, 1), ph: def.phases[i], label: def.phases[i].label };
  };
  const FIG = {
    id: def.id, view: def.view || "SIDE", frame: def.frame, procedural: true, noGhost: true, period: total,
    seqLabels: def.phases.map(q => ({ label: q.label, dur: q.dur, effort: q.effort })), muscles: def.muscles, ghostTime: 0,
    build(_p, ctx) {
      const a = at(ctx.time), J = solve3(def.spec(a, ctx.time));
      const yF = P([0, 0, 0])[1];
      const r = def.draw(J, a, ctx, P, cam);
      const back = [...floorEls(yF, 30, 270), floorShadow(ctx, 150 + (def.shadowX || 0), yF, def.shadowR || 30, 1, def.shadowFlat || 0.13), ...(r.back || [])];
      return { els: back.concat(draw3D(J, cam, r.mus || ctx.mus, r.items || [])), J, labels: r.labels || [], dots: r.dots, count: r.count, tempoLabel: r.tempoLabel };
    },
  };
  const samples = []; for (let i = 0; i < 48; i++) samples.push(total * i / 48);
  calibrate3(cam, t => FIG.build(null, { mus: { __id: "cal" }, time: t, uid: "cal", pt: 0 }).J, samples);
  FIGS.push(FIG);
  return FIG;
}
// hold timer: fraction of the hold phase -> displayed seconds
const holdClock = (a, holdIdx, secs) => (a.i < holdIdx ? 0 : a.i > holdIdx ? secs : Math.min(secs, Math.floor(a.pt * (secs + 1))));

/* ---- Superman hold: face down, chest and thighs lift together, gaze at the floor, glutes squeezed ---- */
(() => {
  const PEL = [0, 9.6, 0], HOLD = 30;
  const phases = [
    { label: "Lift", dur: 0.9, effort: 0.8 },
    { label: "Hold", dur: 8, effort: 1 },
    { label: "Lower", dur: 0.9, effort: 0.5 },
    { label: "Rest", dur: 0.8, effort: 0.1 },
  ];
  const liftOf = a => (a.i === 0 ? sstep(a.pt) : a.i === 1 ? 1 : a.i === 2 ? 1 - sstep(a.pt) : 0);
  holdMove({
    id: "superman", frame: { k: 1.22, cx: 164, cy: 214 }, shadowR: 84, shadowX: 8, shadowFlat: 0.08,
    phases, muscles: { erectors: 1, glutes: 1, hams: 0.4, reardelt: 0.3 },
    spec: (a, t) => {
      const l = liftOf(a), breath = a.i === 1 ? 0.6 * Math.sin(2 * Math.PI * t / 3.2) * Math.min(1, a.pt * 10, (1 - a.pt) * 10) : 0;
      const sp = lerp(2, 13 + breath, l), arm = lerp(-7, 12, l), leg = lerp(-4, 9, l);
      const s = [Math.cos(sp * D2R), Math.sin(sp * D2R), 0];
      const ld = [-Math.cos(leg * D2R), Math.sin(leg * D2R), 0];
      const fd = n3([-Math.cos((leg - 12) * D2R), Math.sin((leg - 12) * D2R), 0]), dn = [fd[1], -fd[0], 0];
      const legs = {};
      for (const [S, sg] of [["R", 1], ["L", -1]]) legs[S] = { ankle: a3(a3(PEL, [0, 0, -sg * 8.6]), m3(ld, LEGLEN - 0.6)), pole: [0, -1, 0], foot: fd, sole: dn };
      return { pelvis: PEL, spine: s, lat: FACE_RIGHT, head: -2, legs,
        arms: J => { const d = [Math.cos(arm * D2R), Math.sin(arm * D2R), 0], o = {};
          for (const S of ["R", "L"]) { const ou = out3(J, S); o[S] = { at: a3(a3(J["sh" + S], m3(d, B.ua + B.fa - 0.4)), m3(ou, 3)), pole: a3([0, 1, 0], m3(ou, 0.4)), wrist: true, hand: d }; }
          return o; } };
    },
    draw(J, a, ctx, P) {
      const hold = a.i === 1, sec = holdClock(a, 1, HOLD);
      const hd = P(J.head), gl = P(J.T(0.02, 0, -14));
      const gaze = P(a3(J.head, [6, -22, 0]));
      return {
        back: [cueLine(add(hd, [6, 4]), [gaze[0], gaze[1]], hold)],
        labels: [
          { at: [hd[0] + 2, hd[1] - 22], text: "GAZE DOWN", on: hold, anchor: "middle" },
          { at: [gl[0], gl[1] - 22], text: "SQUEEZE GLUTES", on: hold, anchor: "middle" },
          { at: [gl[0], gl[1] - 34], text: "CHEST + THIGHS UP", on: a.i === 0, anchor: "middle" },
        ],
        count: `${mmss(sec)} / ${mmss(HOLD)}`,
        tempoLabel: hold ? `Hold · ${mmss(sec)}` : null,
      };
    },
  });
})();

/* ---- Hollow body hold: low back pressed flat, shoulder blades and legs up, arms by the ears ---- */
(() => {
  const PEL = [0, 10, 0], HOLD = 30;
  const phases = [
    { label: "Set", dur: 1, effort: 0.7 },
    { label: "Hold", dur: 9, effort: 1 },
    { label: "Release", dur: 0.8, effort: 0.4 },
    { label: "Rest", dur: 0.6, effort: 0.1 },
  ];
  const liftOf = a => (a.i === 0 ? sstep(a.pt) : a.i === 1 ? 1 : a.i === 2 ? 1 - sstep(a.pt) : 0);
  holdMove({
    id: "hollow-hold", frame: { k: 1.32, cx: 160, cy: 214 }, shadowR: 70, shadowFlat: 0.08,
    phases, muscles: { core: 1, quads: 0.3 },
    spec: (a, t) => {
      const l = liftOf(a), sh = a.i === 1 ? 0.5 * Math.sin(2 * Math.PI * t / 3) * Math.min(1, a.pt * 10, (1 - a.pt) * 10) : 0;
      const leg = lerp(-4, 22 + sh, l);
      const ld = [-Math.cos(leg * D2R), Math.sin(leg * D2R), 0];
      // toes pointed (v0.26): the foot angles further down past the shin line as the legs lift
      const fa = leg - lerp(10, 34, l), fd = n3([-Math.cos(fa * D2R), Math.sin(fa * D2R), 0]), dn = [-fd[1], fd[0], 0];
      const legs = {};
      for (const [S, sg] of [["R", 1], ["L", -1]]) legs[S] = { ankle: a3(a3(PEL, [0, 0, sg * 7]), m3(ld, LEGLEN - 0.5)), pole: [0, 1, 0], foot: fd, sole: dn };
      return { pelvis: PEL, spine: [Math.cos(lerp(1, 3, l) * D2R), Math.sin(lerp(1, 3, l) * D2R), 0], curl: lerp(0, 15, l), lat: LAT_SUP_R, head: lerp(0, -8, l), legs,
        arms: J => { const d = tilt3(J.sTop, J.antTop, lerp(-5, 3, l)), o = {};
          for (const S of ["R", "L"]) { const ou = out3(J, S); o[S] = { at: a3(a3(J["sh" + S], m3(d, B.ua + B.fa - 0.4)), m3(ou, -4)), pole: a3(J.antTop, m3(ou, 0.4)), wrist: true, hand: d }; }
          return o; } };
    },
    draw(J, a, ctx, P) {
      const hold = a.i === 1, sec = holdClock(a, 1, HOLD);
      const lo = P([-6, 0.6, 0]), hi = P([24, 0.6, 0]);
      return {
        back: [pth(`M${P2(lo)}L${P2(hi)}`, "cue" + (hold ? " on" : ""), "stroke-dasharray:none;stroke-width:1.6")],
        labels: [
          { at: [(lo[0] + hi[0]) / 2, lo[1] + 13], text: "LOW BACK FLAT", on: hold, anchor: "middle" },
          { at: [P([-70, 0, 0])[0], P([0, 0, 0])[1] - 72], text: "BACK ARCHES? LEGS HIGHER", on: false, anchor: "start" },
        ],
        count: `${mmss(sec)} / ${mmss(HOLD)}`,
        tempoLabel: hold ? `Hold · ${mmss(sec)}` : null,
      };
    },
  });
})();

/* ---- Wall sit: back flat to the wall, thighs parallel, knees at 90° over the ankles, hands off the knees ---- */
(() => {
  const WALL = -13, ANK = [42.5, 8.4], HOLD = 60;
  const TOPY = 8.4 + Math.sqrt((LEGLEN - 0.6) ** 2 - 42.5 ** 2), LOWY = 8.4 + B.shin;
  const phases = [
    { label: "Slide down", dur: 1.2, effort: 0.6 },
    { label: "Hold", dur: 12, effort: 1 },
    { label: "Stand", dur: 1, effort: 0.5 },
    { label: "Rest", dur: 0.6, effort: 0.1 },
  ];
  const lowOf = a => (a.i === 0 ? sstep(a.pt) : a.i === 1 ? 1 : a.i === 2 ? 1 - sstep(a.pt) : 0);
  holdMove({
    id: "wall-sit", frame: { k: 1.2, cx: 150, cy: 166 }, shadowR: 40, shadowX: 12,
    phases, muscles: { quads: 1, glutes: 0.4 },
    spec: a => {
      const l = lowOf(a);
      return { pelvis: [0, lerp(TOPY, LOWY, l), 0], spine: [0, 1, 0], lat: FACE_RIGHT, head: 0,
        legs: { R: { ankle: [ANK[0], ANK[1], -11], pole: [1, 0.2, 0], foot: [1, 0, 0] }, L: { ankle: [ANK[0], ANK[1], 11], pole: [1, 0.2, 0], foot: [1, 0, 0] } },
        arms: hangingArms(1.5, 22) };
    },
    draw(J, a, ctx, P) {
      const hold = a.i === 1, sec = holdClock(a, 1, HOLD);
      const yF = P([0, 0, 0])[1], w = P([WALL, 0, 0]);
      const kn = P(J.kneeL), k = angle3(J.hipL, J.kneeL, J.ankleL);
      const ninety = Math.abs(k - 90) < 4;
      return {
        back: [
          pth(roundRect(w[0] - 6, yF - 214, 6, 214, 0.5), "iron-dim"),
          cueLine([w[0] + 4, kn[1]], [kn[0] + 34, kn[1]], hold),
          pth(protractor(kn, P(J.hipL), P(J.ankleL), 10), "cue" + (ninety ? " on" : "")),
        ],
        labels: [
          { at: [kn[0] + 36, kn[1] + 3], text: "PARALLEL", on: hold, anchor: "start" },
          { at: [kn[0] + 10, kn[1] + 22], text: ninety ? "90°" : `${Math.round(k)}°`, on: ninety, anchor: "start" },
          { at: [w[0] + 6, yF - 200], text: "BACK FLAT TO WALL", on: hold, anchor: "start" },
          { at: [w[0] - 12, kn[1] - 30], text: "NO HANDS ON KNEES", on: false, anchor: "end" },
        ],
        count: mmss(sec),
        tempoLabel: hold ? `Hold · ${mmss(sec)}` : null,
      };
    },
  });
})();

/* ---- Neck isometrics: palm on the forehead, back of the head, then each side. Push into the hand,
   the head never moves. 10 s each, shown at 3x. ---- */
(() => {
  const PEL = [0, 91.2, 0], SECS = 10, HOLD = 3.3, MOVE = 0.55;
  const DIRS = ["Front", "Back", "Left", "Right"];
  const phases = DIRS.map(d => ({ label: d, dur: HOLD, effort: 1 }));
  // per position: which hand works, where it presses, how the elbow points
  const place = (J, d) => {
    const face = n3(x3(J.lat, J.headDir)), up = J.headDir, h = J.head;
    const oL = out3(J, "L"), oR = out3(J, "R");
    if (d === 0) return { S: "L", wrist: a3(a3(h, m3(face, 12.6)), m3(up, -1)), pole: a3([0.4, -0.5, 0], m3(oL, 0.9)), hand: up, touch: a3(h, m3(face, 9.6)) };
    if (d === 1) return { S: "L", wrist: a3(a3(h, m3(face, -12.8)), m3(up, -4)), pole: a3([-0.3, -0.4, 0], m3(oL, 1)), hand: up, touch: a3(h, m3(face, -9.8)) };
    if (d === 2) return { S: "L", wrist: a3(a3(h, m3(oL, 12.4)), m3(up, -4)), pole: a3([0, -0.5, 0], m3(oL, 1)), hand: up, touch: a3(h, m3(oL, 9.4)) };
    return { S: "R", wrist: a3(a3(h, m3(oR, 12.4)), m3(up, -4)), pole: a3([0, -0.5, 0], m3(oR, 1)), hand: up, touch: a3(h, m3(oR, 9.4)) };
  };
  const hang = (J, S) => { const ou = out3(J, S); return { wrist: a3(a3(J["sh" + S], [1, -(B.ua + B.fa) + 1, 0]), m3(ou, 3.5)), pole: a3([-0.5, 0, 0], m3(ou, 1)), hand: [0, -1, 0] }; };
  const handsAt = (J, d) => {
    const p = place(J, d), o = { R: hang(J, "R"), L: hang(J, "L") };
    o[p.S] = p;
    return o;
  };
  const blend = (A, Bt, e, J, S) => {
    // the moving hand travels on a curve out in front and to the side, never through the head or the shoulder
    const far = l3(s3(A.wrist, Bt.wrist)) > 2;
    const C = a3(a3(J["sh" + S], m3(out3(J, S), 26)), [24, 6, 0]);
    const w = far ? a3(a3(m3(A.wrist, (1 - e) * (1 - e)), m3(C, 2 * e * (1 - e))), m3(Bt.wrist, e * e)) : mix3(A.wrist, Bt.wrist, e);
    return { at: w, pole: n3(mix3(A.pole, Bt.pole, e)), wrist: true, hand: n3(a3(a3(mix3(A.hand, Bt.hand, e), m3(out3(J, S), 1.2 * bump(e))), [0.8 * bump(e), 0, 0])) };
  };
  holdMove({
    // three-quarter view from the front left, so both side presses and the forehead read
    id: "neck-isometrics", view: "3/4 FRONT", cam: camera3(8, 150, 262, -38), frame: { k: 1.4, cx: 150, cy: 118 }, shadowR: 34, shadowFlat: 0.3,
    phases, muscles: { neck: 1, neckBack: 1 },
    spec: a => ({ pelvis: PEL, spine: tilt2(1), lat: FACE_RIGHT, head: 0, legs: standLegs(0),
      arms: J => {
        const cur = handsAt(J, a.i), prev = handsAt(J, (a.i + 3) % 4), t = clamp(a.pt * HOLD / MOVE, 0, 1), e = sstep(t), o = {};
        for (const S of ["R", "L"]) o[S] = blend(prev[S], cur[S], e, J, S);
        return o;
      } }),
    draw(J, a, ctx, P) {
      const pressing = a.pt * HOLD > MOVE + 0.1;
      const sec = pressing ? Math.min(SECS, Math.floor((a.pt * HOLD - MOVE) / (HOLD - MOVE) * (SECS + 1))) : 0;
      const pulse = pressing ? 0.75 + 0.25 * Math.sin(ctx.time * 7) : 0.25;
      const key = a.i === 1 ? "neckBack" : "neck";
      const mus = { __id: ctx.mus.__id };
      if (ctx.mus[key]) mus[key] = { o: r1(ctx.mus[key].o * pulse), h: r1(ctx.mus[key].h * pulse) };
      const hd = P(J.head), p = place(J, a.i);
      const plumbX = hd[0];
      return {
        mus,
        back: [cueLine([plumbX, hd[1] - 22], [plumbX, hd[1] + 30], pressing)],
        labels: [
          { at: [plumbX - 26, hd[1] - 26], text: "HEAD STILL", on: pressing, anchor: "end" },
          { at: [plumbX + 30, hd[1] - 26], text: pressing ? "PUSH INTO HAND" : "", on: true, anchor: "start" },
          { at: [plumbX + 30, hd[1] - 14], text: ["FOREHEAD", "BACK OF HEAD", "LEFT SIDE", "RIGHT SIDE"][a.i], on: false, anchor: "start" },
        ],
        dots: a.i === 3 ? [] : [{ at: P(p.touch), on: pressing }],
        count: `${DIRS[a.i].toUpperCase()} ${mmss(sec)}`,
        tempoLabel: `${DIRS[a.i]} · ${mmss(sec)}`,
      };
    },
  });
})();

/* ---- Suitcase carry (front): one weight, one side, shoulders level, no lean ----
   Walking toward the camera on a treadmill-style loop: stance feet slide back under
   the body, which from the front reads only as the alternating knee and foot lift. */
(() => {
  const cam = camera3(0, 150, 262, 0);
  const CYCLE = 0.95, STANCE = 0.62, STEP = 30, CLEAR = 7, YD_TIME = 14;
  const ankleZ = p => {
    p = ((p % 1) + 1) % 1;
    if (p < STANCE) return { z: STEP / 2 - STEP * (p / STANCE), y: 8.4 };
    // swing: cubic Hermite whose end speeds match the stance slide, so there is no kick at lift-off or strike
    const s = (p - STANCE) / (1 - STANCE), m = -STEP / STANCE * (1 - STANCE);
    const s2 = s * s, s3_ = s2 * s;
    const z = (2 * s3_ - 3 * s2 + 1) * (-STEP / 2) + (s3_ - 2 * s2 + s) * m + (-2 * s3_ + 3 * s2) * (STEP / 2) + (s3_ - s2) * m;
    return { z, y: 8.4 + CLEAR * bump(s) };
  };
  const HIP_LO = 8.4 + Math.sqrt((LEGLEN - 1.4) ** 2 - (STEP / 2 + 1) ** 2), HIP_HI = HIP_LO + 1.6;
  holdMove({
    id: "suitcase-carry", view: "FRONT", cam, frame: { k: 1.15, cx: 150, cy: 166 }, shadowR: 34, shadowFlat: 0.16,
    phases: [{ label: "Walk for time", dur: YD_TIME, effort: 1 }],
    muscles: { core: 1, forearmsR: 1, traps: 0.35 },
    spec: (a, t) => {
      const ph = (t / CYCLE) % 1;
      const py = lerp(HIP_LO, HIP_HI, 0.5 - 0.5 * Math.cos(4 * Math.PI * (ph - 0.06)));
      const sway = 0.9 * Math.sin(2 * Math.PI * ph);
      const legs = {};
      for (const [S, sg, off] of [["R", 1, 0], ["L", -1, 0.5]]) {
        const f = ankleZ(ph + off);
        legs[S] = { ankle: [sg * 10.5, f.y, f.z], pole: [sg * 0.1, 0.2, 1], foot: [sg * 0.08, 0, 1] };
      }
      const swing = 0.16 * Math.sin(2 * Math.PI * ph);
      return { pelvis: [sway, py, 0], spine: [0, 1, 0], head: 0, legs,
        arms: J => {
          const dR = n3([0.05, -1, 0]), dL = n3([-0.08, -1, swing]);
          return { R: via(J, "R", a3(J.shR, m3(dR, B.ua)), a3(J.shR, m3(dR, B.ua + B.grip))), L: via(J, "L", a3(J.shL, m3(dL, B.ua)), a3(J.shL, m3(dL, B.ua + B.grip))) };
        } };
    },
    draw(J, a, ctx, P) {
      const g = P(J.gripR), shR = P(J.shR), shL = P(J.shL);
      const y = (shR[1] + shL[1]) / 2 - 7;
      const yd = Math.min(40, Math.floor((ctx.time % YD_TIME) / YD_TIME * 41));
      const crown = P(a3(J.head, [0, 12, 0])), mid = P([0, 0, 0]);
      return {
        back: [cueLine([shL[0] - 22, y], [shR[0] + 22, y], true), cueLine([mid[0], crown[1] - 8], [mid[0], mid[1] - 2], false)],
        items: [{ depth: 999, tag: "db", els: hexEnd(g, 8, "iron") }],
        labels: [
          { at: [shR[0] + 24, y + 3], text: "LEVEL", on: true, anchor: "start" },
          { at: [mid[0] + 4, crown[1] - 10], text: "NO LEAN", on: false, anchor: "start" },
        ],
        count: `0:${String(Math.floor(ctx.time % YD_TIME * 40 / YD_TIME)).padStart(2, "0")} / 0:40`,
        tempoLabel: `Walk · ${Math.floor(ctx.time % YD_TIME * 40 / YD_TIME)} s`,
      };
    },
  });
})();

/* ---- Single-leg glute bridge: shoulders stay down, drive through the planted heel,
   straight line shoulder to knee at the top, the free leg stays in line with the thigh ---- */
(() => {
  const S = [-52, 11, 0], FOOT = [50, 8.4, 10];
  const hips = a => { const pel = a3(S, [B.sh * Math.cos(a * D2R), B.sh * Math.sin(a * D2R), 0]); return { pel, hipL: a3(pel, [0, 0, 8.6]), hipR: a3(pel, [0, 0, -8.6]) }; };
  const spec = p => {
    const h = hips(p.a), kn = ik3(h.hipL, FOOT, B.thigh, B.shin, [0.3, 1, 0]).mid;
    const d = n3(s3(kn, h.hipL));
    const fr = [-d[1], d[0], 0];
    return { pelvis: h.pel, spine: n3(s3(S, h.pel)), lat: SUPINE_LAT, head: -p.a,
      legs: { L: { ankle: FOOT, pole: [0.3, 1, 0], foot: [1, 0, 0] }, R: { ankle: a3(a3(h.hipR, m3(d, LEGLEN - 0.8)), [0, 0, 2]), pole: fr, foot: fr, sole: d } },
      // arms lie straight on the floor beside the body, palms down (v0.26: was bent with the elbow in the air)
      arms: J => { const o = {}; for (const Sd of ["R", "L"]) { const ou = out3(J, Sd), sh = J["sh" + Sd];
        const drop = sh[1] - 3.6, Lw = B.ua + B.fa - 0.6, u = n3(a3([Math.sqrt(Math.max(1, Lw * Lw - drop * drop - 16)), -drop, 0], m3(ou, 4)));
        o[Sd] = { at: a3(sh, m3(u, Lw)), elbow: a3(sh, m3(u, B.ua)), pole: [0, 1, 0], wrist: true, hand: n3([u[0], 0, u[2]]) }; } return o; } };
  };
  sideMove({
    id: "glute-bridge", frame: { k: 1.4, cx: 150, cy: 218 }, shadowR: 70, shadowFlat: 0.1,
    keys: { down: { a: 4 }, up: { a: 22 } }, ghostKey: "up",
    seq: [
      { label: "Drive", dur: 1, from: "down", to: "up", ease: "inOut", effort: 1 },
      { label: "Squeeze", dur: 0.8, from: "up", to: "up", effort: 1 },
      { label: "Lower", dur: 1.6, from: "up", to: "down", ease: "inOut", effort: 0.6 },
      { label: "Reset", dur: 0.4, from: "down", to: "down", effort: 0.2 },
    ],
    muscles: { glutes: 1, hams: 0.5, core: 0.3 },
    spec,
    draw(J, p, ctx, P) {
      const top = p.a > 21.5, sh = P(S), kn = P(J.kneeL);
      const ext = add(kn, mul(nrm(sub(kn, sh)), 16));
      const heel = P([FOOT[0] - 2.5, 0, 0]);
      return {
        back: [cueLine(sh, ext, top)],
        labels: [
          { at: [ext[0] + 4, ext[1] - 4], text: "STRAIGHT LINE", on: top, anchor: "start" },
          { at: [P(J.pelvis)[0], P(J.pelvis)[1] + 30], text: "SQUEEZE", on: ctx.phase === "Squeeze", anchor: "middle" },
          { at: [P(J.T(0.6, 0, 12))[0] - 10, P(J.T(0.6, 0, 12))[1] - 22], text: "RIBS DOWN", on: false, anchor: "middle" },
        ],
        dots: [{ at: [heel[0], heel[1] - 4], on: ctx.phase === "Drive" }],
      };
    },
  });
})();

/* ---- Dead bug: arms up, hips and knees at 90°. Opposite arm and leg reach out slowly,
   stopping just short of the floor; the low back stays glued down ---- */
(() => {
  const PEL = [0, 10, 0];
  // th: thigh angle from vertical toward the feet; k: knee interior angle; psi: arm angle from vertical toward the head
  const legOf = (hip, th, k) => {
    const knee = a3(hip, [B.thigh * Math.sin(th * D2R), B.thigh * Math.cos(th * D2R), 0]);
    const ph = th + 180 - k, sd = [Math.sin(ph * D2R), Math.cos(ph * D2R), 0];
    const fdir = [Math.sin((ph - 90) * D2R), Math.cos((ph - 90) * D2R), 0];
    return { knee, ankle: a3(knee, m3(sd, B.shin)), foot: fdir, sole: sd, pole: [0, 1, 0] };
  };
  const spec = p => {
    const hipR = a3(PEL, [0, 0, -8.6]), hipL = a3(PEL, [0, 0, 8.6]);
    return { pelvis: PEL, spine: [-1, 0, 0], lat: SUPINE_LAT, head: 0,
      legs: { R: legOf(hipR, lerp(0, 82, p.r), lerp(90, 178, p.r)), L: legOf(hipL, lerp(0, 82, p.l), lerp(90, 178, p.l)) },
      arms: J => { const o = {};
        for (const [Sd, w] of [["R", p.ar], ["L", p.al]]) {
          const ps = lerp(0, 80, w), d = [-Math.sin(ps * D2R), Math.cos(ps * D2R), 0], ou = out3(J, Sd);
          o[Sd] = { at: a3(a3(J["sh" + Sd], m3(d, B.ua + B.fa - 0.4)), m3(ou, -2)), pole: a3([1, 0, 0], m3(ou, 0.5)), wrist: true, hand: d };
        }
        return o; } };
  };
  const K = (al, ar, l, r) => ({ al, ar, l, r });
  sideMove({
    id: "dead-bug", frame: { k: 1.45, cx: 146, cy: 214 }, shadowR: 60, shadowFlat: 0.1,
    keys: { set: K(0, 0, 0, 0), a: K(1, 0, 0, 1), b: K(0, 1, 1, 0) }, ghostKey: "a",
    ghostFor: near => (near === "set" ? "a" : "set"),
    seq: [
      { label: "Reach", dur: 2, from: "set", to: "a", ease: "inOut", effort: 1 },
      { label: "Return", dur: 1.4, from: "a", to: "set", ease: "inOut", effort: 0.6 },
      { label: "Reach", dur: 2, from: "set", to: "b", ease: "inOut", effort: 1 },
      { label: "Return", dur: 1.4, from: "b", to: "set", ease: "inOut", effort: 0.6 },
    ],
    muscles: { core: 1 },
    spec,
    draw(J, p, ctx, P) {
      const out = Math.max(p.al, p.ar) > 0.15;
      const lo = P([-22, 0.6, 0]), hi = P([10, 0.6, 0]);
      return {
        back: [pth(`M${P2(lo)}L${P2(hi)}`, "cue" + (out ? " on" : ""), "stroke-dasharray:none;stroke-width:1.6")],
        labels: [
          { at: [(lo[0] + hi[0]) / 2, lo[1] + 13], text: "BACK GLUED DOWN", on: out, anchor: "middle" },
          { at: [P(J.pelvis)[0] + 6, P(J.pelvis)[1] - 112], text: ctx.phase === "Reach" ? "SLOW" : "", on: true, anchor: "middle" },
        ],
      };
    },
  });
})();

/* ---- Bird dog: hands under the shoulders, knees under the hips; opposite arm forward and
   leg back to a straight line, hips square, hold two seconds ---- */
(() => {
  const PEL = [0, 48.5, 0], S0 = tilt2(80);
  const sh = a3(PEL, m3(S0, B.sh)), WX = sh[0] + 3;
  const kneelAnk = [-42, 4.6];
  // toes rest on the floor (v0.26): foot pitched 27.9° down from horizontal
  const footK = { fd: [-Math.cos(27.9 * D2R), -Math.sin(27.9 * D2R), 0], dn: [-Math.sin(27.9 * D2R), Math.cos(27.9 * D2R), 0] };
  const footX = { fd: n3([0.12, -1, 0]), dn: n3([-1, -0.12, 0]) };
  const legFor = (Sd, w) => {
    const sg = Sd === "R" ? 1 : -1, hip = a3(PEL, [0, 0, -sg * 8.6]);
    const ext = a3(hip, [-(LEGLEN - 0.6), 1.5, 0]);
    const k = [kneelAnk[0], kneelAnk[1], -sg * 9];
    const e = sstep(w), ank = a3(mix3(k, ext, e), [0, 6 * bump(w), 0]);
    return { ankle: ank, pole: [0, -1, 0], foot: n3(mix3(footK.fd, footX.fd, e)), sole: n3(mix3(footK.dn, footX.dn, e)) };
  };
  const armFor = (J, Sd, w) => {
    const ou = out3(J, Sd), shS = J["sh" + Sd];
    const plant = a3([WX, 3.6, 0], m3(ou, 17.5)), reach = a3(shS, [B.ua + B.fa - 0.4, 0, 0]);
    const e = sstep(w);
    return { at: a3(mix3(plant, reach, e), [0, 7 * bump(w), 0]), pole: a3([-0.4, -0.6, 0], m3(ou, 0.4)), wrist: true, hand: [1, 0, 0] };
  };
  const K = (al, ar, l, r) => ({ al, ar, l, r });
  sideMove({
    id: "bird-dog", frame: { k: 1.24, cx: 162, cy: 196 }, shadowR: 66, shadowX: 6, shadowFlat: 0.1,
    keys: { set: K(0, 0, 0, 0), a: K(1, 0, 0, 1), b: K(0, 1, 1, 0) }, ghostKey: "a",
    ghostFor: near => (near === "set" ? "a" : "set"),
    seq: [
      { label: "Reach", dur: 1, from: "set", to: "a", ease: "inOut", effort: 1 },
      { label: "Hold 2", dur: 2, from: "a", to: "a", effort: 1 },
      { label: "Back", dur: 1, from: "a", to: "set", ease: "inOut", effort: 0.4 },
      { label: "Reach", dur: 1, from: "set", to: "b", ease: "inOut", effort: 1 },
      { label: "Hold 2", dur: 2, from: "b", to: "b", effort: 1 },
      { label: "Back", dur: 1, from: "b", to: "set", ease: "inOut", effort: 0.4 },
    ],
    muscles: { erectors: 1, glutes: 0.8, core: 0.5, delts: 0.35 },
    spec: p => ({ pelvis: PEL, spine: S0, lat: FACE_RIGHT, head: 10,
      legs: { R: legFor("R", p.r), L: legFor("L", p.l) },
      arms: J => ({ R: armFor(J, "R", p.ar), L: armFor(J, "L", p.al) }) }),
    draw(J, p, ctx, P) {
      const hold = ctx.phase === "Hold 2";
      const back = m3(J.ant, -1);
      const a = P(a3(a3(J.pelvis, m3(J.s, -6)), m3(back, 16))), b = P(a3(a3(J.shoulder, m3(J.s, 8)), m3(back, 16)));
      return {
        back: [cueLine(a, b, hold)],
        labels: [
          { at: [b[0] + 4, b[1] - 4], text: "FLAT BACK", on: hold, anchor: "start" },
          { at: [P(J.pelvis)[0], P(J.pelvis)[1] - 34], text: "HIPS SQUARE", on: hold, anchor: "middle" },
        ],
      };
    },
  });
})();

/* ---- Burpee: squat, hands down, feet back, chest to the floor, press up, feet in, stand or jump ---- */
(() => {
  const G = makePushup({ handZ: 19, ahead: 3, botY: 17.5, head: 4, pole: [-1, 0.55, 0], flare: 0.55, handOut: 0.15 });
  const WX = G.WX, FX = WX - 42;                         // feet when standing and squatting
  const PLX = -74, PLY = PLANK_ANK_Y, PLP = 51.5;        // plank feet (ankle) and their pitch
  const plankKey = a => { const sp = G.PL.spec(a, 4, () => ({})); return { px: sp.pelvis[0], py: sp.pelvis[1], th: 90 - a, ax: PLX, ay: PLY, pitch: PLP, wp: 1, wo: 0, kp: 1, head: 6 }; };
  const keys = {
    stand: { px: FX - 1, py: 91.2, th: 2, ax: FX, ay: 8.4, pitch: 0, wp: 0, wo: 0, kp: 0, head: 0 },
    squat: { px: FX - 18, py: 38, th: 80, ax: FX, ay: 8.4, pitch: 0, wp: 1, wo: 0, kp: 0, head: 26 },
    plank: plankKey(G.aTop),
    chest: plankKey(G.aBot),
    air:   { px: FX - 1, py: 100, th: 3, ax: FX + 1, ay: 19, pitch: 46, wp: 0, wo: 1, kp: 0, head: -4 },
  };
  const spec = p => {
    const legs = {};
    for (const [S, sg] of [["R", 1], ["L", -1]]) {
      const f = pitchFoot(p.pitch);
      legs[S] = { ankle: [p.ax, p.ay, -sg * lerp(11, 9, p.kp)], pole: n3(mix3([1, 0.2, 0], [0.1, -1, 0], p.kp)), foot: f.fd, sole: f.dn };
    }
    return { pelvis: [p.px, p.py, 0], spine: tilt2(p.th), lat: FACE_RIGHT, head: p.head, legs,
      arms: J => {
        const o = {};
        for (const S of ["R", "L"]) {
          const ou = out3(J, S), shS = J["sh" + S];
          const hangW = a3(a3(shS, [2, -(B.ua + B.fa) + 3.5, 0]), m3(ou, 3));
          const plantW = G.wristAt(S);
          const overW = a3(a3(shS, [3, B.ua + B.fa - 3, 0]), m3(ou, 1));
          // the hands reach the floor late in the drop (squared weight), so the arm never has to over-reach
          const wp = p.wp * p.wp, wh = Math.max(0, 1 - wp - p.wo);
          // arms swing out in front between positions, never through the legs or the head
          const swing = 4 * (26 * wh * p.wo + 34 * wp * p.wo);
          // kept a little short of full reach, so the elbow never snaps straight-to-bent
          const at = softReach(shS, a3(a3(a3(m3(hangW, wh), m3(plantW, wp)), m3(overW, p.wo)), [swing, 0, 0]), B.ua + B.fa - 2, 5);
          // a free hand follows the arm; a planted hand lies flat, fingers forward
          const armDir = n3(s3(at, shS));
          const hand = n3(a3(m3(armDir, 1 - wp), m3(n3(a3([1, 0, 0], m3(ou, 0.15))), wp)));
          o[S] = { at, pole: n3(a3(a3(m3([-1, 0.1, 0], wh + p.wo), m3([-1, 0.55, 0], wp)), m3(ou, 0.5))), wrist: true, hand };
        }
        return o;
      } };
  };
  sideMove({
    id: "burpee", frame: { k: 1.0, cx: 150, cy: 140 }, shadowR: 76, shadowX: -6,
    keys, ghostKey: "chest",
    ghostFor: near => (near === "chest" || near === "plank" ? "stand" : "chest"),
    seq: [
      { label: "Down", dur: 0.55, from: "stand", to: "squat", ease: "inOut", effort: 0.6 },
      { label: "Kick", dur: 0.4, from: "squat", to: "plank", ease: "inOut", effort: 0.8 },
      { label: "Chest", dur: 0.55, from: "plank", to: "chest", ease: "inOut", effort: 0.8 },
      { label: "Press", dur: 0.5, from: "chest", to: "plank", ease: "inOut", effort: 1 },
      { label: "In", dur: 0.4, from: "plank", to: "squat", ease: "inOut", effort: 0.8 },
      { label: "Jump", dur: 0.45, from: "squat", to: "air", ease: "inOut", effort: 1 },
      { label: "Land", dur: 0.45, from: "air", to: "stand", ease: "inOut", effort: 0.5 },
    ],
    muscles: { quads: 1, glutes: 0.8, chest: 0.8, triceps: 0.5, core: 0.4 },
    spec: p => spec(p),
    draw(J, p, ctx, P) {
      const ph = ctx.phase, yF = P([0, 0, 0])[1];
      const chestDown = ph === "Chest" && ctx.pt > 0.8 || ph === "Press" && ctx.pt < 0.15;
      const tall = ph === "Land" && ctx.pt > 0.85 || ph === "Down" && ctx.pt < 0.08;
      const hand = P([WX, 0, 0]);
      return {
        back: [],
        labels: [
          { at: [hand[0] - 6, yF - 40], text: ph === "Chest" || ph === "Press" ? "CHEST TO FLOOR" : "", on: chestDown, anchor: "middle" },
          { at: [P(J.head)[0] + 16, P(J.head)[1] - 6], text: tall ? "FULL STAND" : "", on: true, anchor: "start" },
          { at: [P(J.head)[0] - 16, P(J.head)[1] + 6], text: ph === "Jump" || ph === "Land" && ctx.pt < 0.6 ? "JUMP OPTIONAL" : "", on: false, anchor: "end" },
        ],
      };
    },
  });
})();
