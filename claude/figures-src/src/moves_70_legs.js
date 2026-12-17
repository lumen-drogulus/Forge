/* =========================================================
   PHASE 2 · BATCH 6: bodyweight legs (3D, side-on)
   The near leg (left) is always the working leg, so its
   muscles light. Feet that stay planted are solved from a
   fixed heel or toe, never eased into place.
   ========================================================= */

// foot pitched by th degrees (+ = heel up, - = toes up): heel->toe dir and sole normal (side-on)
const pitchFoot = th => ({ fd: [Math.cos(th * D2R), -Math.sin(th * D2R), 0], dn: [-Math.sin(th * D2R), -Math.cos(th * D2R), 0] });
// ankle for a foot that pivots on its toe (toe centre Tc) or its heel (heel centre Hc)
const ankleOnToe = (Tc, th) => { const f = pitchFoot(th); return s3(s3(Tc, m3(f.fd, 14)), m3(f.dn, 5.6)); };
const ankleOnHeel = (Hc, th) => { const f = pitchFoot(th); return s3(a3(Hc, m3(f.fd, 2.5)), m3(f.dn, 4.2)); };
const legAt = (ankle, th, pole = [1, 0.2, 0]) => { const f = pitchFoot(th); return { ankle, pole, foot: f.fd, sole: f.dn }; };
// keep a free foot within reach of its hip: past full length the leg just hangs toward the target
const reachFrom = (hip, target, L) => { const v = s3(target, hip), d = l3(v); return d <= L ? target : a3(hip, m3(v, L / d)); };
// same, but the foot eases off the floor over the last m cm of reach instead of snapping
const softReach = (hip, target, L, m = 4) => { const v = s3(target, hip), d = l3(v), k = L - m; return d <= k ? target : a3(hip, m3(v, (L - m * Math.exp(-(d - k) / m)) / d)); };
const sstep = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
// lift profile: 0 at both ends with zero slope, 1 in the middle (no snap when a foot leaves or lands)
const bump = t => { t = clamp(t, 0, 1); return 16 * t * t * (1 - t) * (1 - t); };
const seg01 = (s, a, b) => clamp((s - a) / (b - a), 0, 1);
// smooth path through [s, x, y] keys (sorted by s): cubic Hermite, tangents from the
// neighbours, zero at the ends and wherever a key repeats its neighbour (a hold)
function trackXY(keys, s) {
  const n = keys.length;
  const tan = (i, c) => {
    if (i === 0 || i === n - 1) return 0;
    const a = keys[i - 1], b = keys[i + 1];
    if (a[c] === keys[i][c] || b[c] === keys[i][c]) return 0;
    return (b[c] - a[c]) / (b[0] - a[0]);
  };
  let i = 0; while (i < n - 2 && s > keys[i + 1][0]) i++;
  const k1 = keys[i], k2 = keys[i + 1], h = k2[0] - k1[0] || 1, t = clamp((s - k1[0]) / h, 0, 1);
  const t2 = t * t, t3 = t2 * t, h00 = 2 * t3 - 3 * t2 + 1, h10 = t3 - 2 * t2 + t, h01 = -2 * t3 + 3 * t2, h11 = t3 - t2;
  const f = c => h00 * k1[c] + h10 * h * tan(i, c) + h01 * k2[c] + h11 * h * tan(i + 1, c);
  return [f(1), f(2)];
}
// arms hanging straight down (optionally a little forward of plumb)
const hangingArms = (fwd = 0, half = 21) => J => straightArms(J, [J.shoulder[0] + fwd, J.shoulder[1] - (B.ua + B.grip) + 1.2], half);
const dbItems = (P, J) => [
  { depth: 999, tag: "dbL", els: dumbbellAlong(P(J.gripL), [1, 0], "iron", 18) },
  { depth: -999, tag: "dbR", els: dumbbellAlong(P(J.gripR), [1, 0], "iron-dim", 18) },
];
const LEGLEN = B.thigh + B.shin;

/* ---- Bodyweight squat: hips back then down, heels flat, thighs to parallel, arms forward ---- */
(() => {
  const geo = h => ({ px: lerp(-1, -25, h), py: lerp(91.2, 47.5, h), th: lerp(3, 42, h), arm: lerp(10, 88, h) });
  const legs = {
    R: { ankle: [0, 8.4, -16], pole: [1, 0.2, -0.3], foot: n3([1, 0, -0.22]) },
    L: { ankle: [0, 8.4, 16], pole: [1, 0.2, 0.3], foot: n3([1, 0, 0.22]) },
  };
  let KNEE_Y = 0;
  const FIG = sideMove({
    id: "bw-squat", frame: { k: 1.22, cx: 146, cy: 168 }, shadowR: 40, shadowX: -4,
    keys: { top: { h: 0 }, bot: { h: 1 } }, ghostKey: "bot",
    seq: [
      { label: "Sit back", dur: 2, from: "top", to: "bot", ease: "inOut", effort: 0.8 },
      { label: "Stand", dur: 1, from: "bot", to: "top", ease: "inOut", effort: 1 },
      { label: "Top", dur: 0.45, from: "top", to: "top", effort: 0.3 },
    ],
    muscles: { quads: 1, glutes: 1, hams: 0.3 },
    spec: p => {
      const g = geo(p.h);
      return { pelvis: [g.px, g.py, 0], spine: tilt2(g.th), lat: FACE_RIGHT, head: g.th * 0.45, legs,
        arms: J => { const d = [Math.sin(g.arm * D2R), -Math.cos(g.arm * D2R), 0], o = {};
          for (const S of ["R", "L"]) { const sh = J["sh" + S], dd = n3(a3(d, m3(out3(J, S), -0.08))); o[S] = via(J, S, a3(sh, m3(dd, B.ua)), a3(sh, m3(dd, B.ua + B.grip))); }
          return o; } };
    },
    draw(J, p, ctx, P) {
      const y = P([0, KNEE_Y, 0])[1], deep = p.h > 0.97;
      const toe = P([15, 0, 0]);
      return {
        back: [cueLine([46, y], [250, y], deep), cueLine([toe[0], toe[1]], [toe[0], toe[1] - 70], false)],
        labels: [
          { at: [250, y + 11], text: "THIGHS PARALLEL", on: deep, anchor: "end" },
          { at: [toe[0] + 4, toe[1] - 66], text: "KNEES OVER TOES", on: false, anchor: "start" },
          { at: [P(J.pelvis)[0] - 16, P(J.pelvis)[1] - 34], text: ctx.phase === "Sit back" ? "HIPS BACK" : "", on: true, anchor: "end" },
        ],
      };
    },
  });
  const Jb = FIG.build({ h: 1 }, { mus: { __id: "c" }, phase: "", pt: 0, seg: null, uid: "c" }).J;
  KNEE_Y = Jb.kneeL[1];
})();

/* ---- Single-leg RDL: hinge on a soft stance knee, the back leg rises in line with the spine ---- */
(() => {
  const KNEE = 162, ANK = [0, 8.4, 6];
  const geo = h => { const px = lerp(2, -10, h); return { px, py: hipY(px, KNEE), th: lerp(2, 82, h) }; };
  const spec = p => {
    const g = geo(p.h), s = tilt2(g.th);
    const pel = [g.px, g.py, 0];
    // free leg: hangs a little behind at the top, then lines up with the spine
    const phi = g.th + 14 * (1 - sstep(g.th / 30)), L = lerp(LEGLEN - 7, LEGLEN - 0.8, sstep(p.h * 1.4));
    const hipR = a3(pel, [0, 0, -8.6]);
    const ankR = a3(hipR, [-L * Math.sin(phi * D2R), -L * Math.cos(phi * D2R), 2.6]);
    const f = pitchFoot(phi);
    return { pelvis: pel, spine: s, lat: FACE_RIGHT, head: g.th * 0.12,
      legs: { L: { ankle: ANK, pole: [1, 0.2, 0], foot: [1, 0, 0] }, R: { ankle: ankR, pole: f.fd, foot: f.fd, sole: f.dn } },
      arms: hangingArms(0, 19) };
  };
  sideMove({
    id: "single-leg-rdl", frame: { k: 1.2, cx: 150, cy: 166 }, shadowR: 30,
    keys: { top: { h: 0 }, bot: { h: 1 } }, ghostKey: "bot",
    seq: [
      { label: "Hinge", dur: 2, from: "top", to: "bot", ease: "inOut", effort: 0.8 },
      { label: "Balance", dur: 0.5, from: "bot", to: "bot", effort: 1 },
      { label: "Stand", dur: 1.2, from: "bot", to: "top", ease: "inOut", effort: 1 },
      { label: "Top", dur: 0.4, from: "top", to: "top", effort: 0.3 },
    ],
    muscles: { hams: 1, glutes: 1, erectors: 0.5 },
    spec,
    draw(J, p, ctx, P) {
      const line = p.h > 0.9;
      const heel = P(J.heelR), crown = P(a3(J.head, m3(J.headDir, 10)));
      const kn = P(J.kneeL);
      return {
        back: [cueLine(heel, crown, line)],
        labels: [
          { at: [crown[0] + 2, crown[1] - 12], text: p.h > 0.5 ? "ONE LINE" : "", on: line, anchor: "end" },
          { at: [kn[0] - 14, kn[1] + 4], text: "SOFT KNEE", on: true, anchor: "end" },
        ],
      };
    },
  });
})();

/* ---- Walking lunges: long step, back knee kisses the floor, front shin near vertical,
   then the back foot comes through. Two steps (left, right) per loop; the camera follows
   the hips and the floor scrolls, so planted feet stay planted. ---- */
function makeLunge(o) {
  const S = 90;                      // ankle to ankle
  const TOE0 = [14, 2.8];             // trailing toe at the start of a step (feet together at x = 0)
  const HEEL1 = [S - 2.5, 4.2];       // lead heel once the foot is flat
  const B1 = [0, 0.25, 0.55, 0.87, 1];
  const PELV = [[0, 0, 91.2], [0.25, 48, 78], [0.55, 50.5, 50], [0.72, 72, 80.5], [0.87, S, 91.2], [1, S, 91.2]];
  // one step, local coordinates: returns pelvis xy, lead ankle+pitch, trail ankle+pitch
  const stepAt = s => {
    const pel = trackXY(PELV, s);
    // lead: swing from 0 to heel strike, then flat
    let lead, lth;
    if (s < B1[1]) {
      const t = s / B1[1], e = sstep(t);
      lth = -12 * sstep(t * 1.4);
      const strike = ankleOnHeel(HEEL1, -12);
      lead = [lerp(0, strike[0], e), lerp(8.4, strike[1], e) + 9 * bump(t)];
    } else {
      lth = -12 * (1 - sstep(seg01(s, B1[1], 0.36)));
      const a = ankleOnHeel(HEEL1, lth); lead = [a[0], a[1]];
    }
    // trail: heel peels up on the toe, then swings through and lands beside the lead foot
    let trail, tth;
    const peel = s < B1[1] ? 40 * sstep(s / B1[1]) : s < B1[2] ? 40 + 20 * sstep(seg01(s, B1[1], B1[2])) : 60 + 12 * sstep(seg01(s, B1[2], 0.62));
    if (s < 0.62) { tth = peel; const a = ankleOnToe(TOE0, tth); trail = [a[0], a[1]]; }
    else if (s < 0.86) {
      const t = seg01(s, 0.62, 0.86), e = sstep(t), a0 = ankleOnToe(TOE0, 72);
      tth = 72 * (1 - sstep(t * 1.25));
      trail = [lerp(a0[0], S, e), lerp(a0[1], 8.4, e) + 10 * bump(t)];
    } else { tth = 0; trail = [S, 8.4]; }
    return { pel, lead, lth, trail, tth };
  };
  const at = u => {
    const rep = Math.min(1, Math.floor(u)), s = u - rep, st = stepAt(s), x0 = rep * S;
    return { rep, s, x0, st, camX: x0 + st.pel[0] };
  };
  const ZN = 11, ZF = -11;
  const spec = p => {
    const { rep, x0, st, camX } = at(p.u);
    const nearLeads = rep === 0;
    const ox = x0 - camX;
    const lead = legAt([st.lead[0] + ox, st.lead[1], nearLeads ? ZN : ZF], st.lth);
    const trail = legAt([st.trail[0] + ox, st.trail[1], nearLeads ? ZF : ZN], st.tth, [1, -0.3, 0]);
    const pel = [st.pel[0] + ox, st.pel[1], 0];
    const legs = nearLeads ? { L: lead, R: trail } : { L: trail, R: lead };
    // keep the swinging foot inside its reach
    for (const [Sd, sg] of [["R", 1], ["L", -1]]) legs[Sd].ankle = reachFrom(a3(pel, [0, 0, -sg * 8.6]), legs[Sd].ankle, LEGLEN - 0.4);
    const arms = o.dumbbells ? hangingArms(0, 21) : J => {
      const r = {};
      for (const Sd of ["R", "L"]) { const ou = out3(J, Sd); r[Sd] = { at: a3(J.T(0.16, Sd === "R" ? 16 : -16, 1), m3(ou, 1.5)), pole: a3(m3(ou, 1), [-0.6, 0.2, 0]), wrist: true, hand: n3(a3([0.3, -1, 0], m3(ou, -0.4))) }; }
      return r;
    };
    return { pelvis: pel, spine: tilt2(o.lean), lat: FACE_RIGHT, head: o.lean * 0.3, legs, arms };
  };
  // keys at every phase boundary of both steps; the strip shows each phase
  // three phases per step on the strip: step, lower, drive (the feet-together beat rides with the drive)
  const PH = [0, B1[1], B1[2], 1], names = ["Lower", "Drive"], keys = {}, seq = [];
  for (let r = 0; r < 2; r++) for (let i = 0; i < 3; i++) {
    keys["k" + r + i] = { u: r + PH[i] };
    seq.push({ label: i === 0 ? (r === 0 ? "Step L" : "Step R") : names[i - 1], dur: o.step * (PH[i + 1] - PH[i]), from: "k" + r + i, to: i === 2 ? (r === 0 ? "k10" : "end") : "k" + r + (i + 1), effort: [0.6, 0.85, 1][i] });
  }
  keys.end = { u: 2 };
  sideMove({
    id: o.id, frame: { k: 1.16, cx: 150, cy: 168 }, shadowR: 46,
    keys, seq, ghostKey: "k01", noGhost: true,
    floorShift: p => -at(p.u).camX,
    muscles: o.dumbbells ? { quads: 1, glutes: 1, forearms: 0.35 } : { quads: 1, glutes: 1 },
    spec,
    draw(J, p, ctx, P) {
      const { st, s, rep } = at(p.u);
      const bottom = s > 0.5 && s < 0.6, near = s > 0.3 && s < 0.7;
      const frontAnk = st.lead, ox = P([0, 0, 0]);
      const fa = P(rep === 0 ? J.ankleL : J.ankleR), bk = P(rep === 0 ? J.kneeR : J.kneeL);
      void frontAnk; void ox;
      const items = o.dumbbells ? dbItems(P, J) : [];
      const yF = P([0, 0, 0])[1];
      return {
        back: near ? [cueLine([fa[0], yF], [fa[0], yF - 66], bottom), cueLine([bk[0] - 26, yF - 1.5], [bk[0] + 14, yF - 1.5], bottom)] : [],
        items,
        labels: [
          { at: [fa[0] + 5, yF - 62], text: near ? "SHIN VERTICAL" : "", on: bottom, anchor: "start" },
          { at: [bk[0] - 28, yF - 6], text: near ? (o.dumbbells ? "KNEE KISSES FLOOR" : "KNEE TO FLOOR") : "", on: bottom, anchor: "end" },
          { at: [P(J.head)[0] - 22, P(J.head)[1] - 14], text: o.dumbbells ? "UPRIGHT" : "LONG STEP", on: o.dumbbells ? true : s < 0.25, anchor: "end" },
        ],
        count: rep === 0 ? "LEFT LEG" : "RIGHT LEG",
      };
    },
  });
}
makeLunge({ id: "walking-lunges", dumbbells: true, lean: 3, step: 2.6 });
makeLunge({ id: "bw-lunge", dumbbells: false, lean: 5, step: 2.3 });

/* ---- Bulgarian split squat: rear laces on a bench, hips drop straight down, drive through the front heel ---- */
(() => {
  const BT = BENCH.top, FRONT = [36, 8.4, 11];
  const REAR_ANK = [-50, BT + 1, -10];
  const rear = { fd: n3([-1, -0.25, 0]), dn: n3([-0.25, 1, 0]) };       // toes back, laces down on the pad
  const PX = -4, TOPY = 81, BOTY = 48;
  sideMove({
    id: "bulgarian-split-squat", frame: { k: 1.22, cx: 132, cy: 168 }, shadowR: 54, shadowX: -12,
    keys: { top: { h: 0 }, bot: { h: 1 } }, ghostKey: "bot",
    seq: [
      { label: "Lower", dur: 2, from: "top", to: "bot", ease: "inOut", effort: 0.8 },
      { label: "Drive", dur: 1, from: "bot", to: "top", ease: "inOut", effort: 1 },
      { label: "Top", dur: 0.45, from: "top", to: "top", effort: 0.3 },
    ],
    muscles: { quads: 1, glutes: 1, forearms: 0.3 },
    spec: p => ({
      pelvis: [PX, lerp(TOPY, BOTY, p.h), 0], spine: tilt2(lerp(6, 14, p.h)), lat: FACE_RIGHT, head: 4,
      legs: { L: { ankle: FRONT, pole: [1, 0.2, 0], foot: [1, 0, 0] }, R: { ankle: REAR_ANK, pole: [0.25, -1, 0], foot: rear.fd, sole: rear.dn } },
      arms: hangingArms(1, 21),
    }),
    draw(J, p, ctx, P) {
      const yF = P([0, 0, 0])[1], px = P([PX, 0, 0])[0];
      const heel = P([FRONT[0] - 2.5, 0, 0]), drive = ctx.phase === "Drive";
      return {
        back: [...flatBenchEls(P, -112, -44), cueLine([px, yF - 4], [px, yF - 120], ctx.phase === "Lower")],
        items: dbItems(P, J),
        labels: [
          { at: [px - 12, yF - 116], text: "STRAIGHT DOWN", on: ctx.phase === "Lower", anchor: "end" },
          { at: [px - 12, yF - 106], text: "DRIVE THROUGH HEEL", on: drive, anchor: "end" },
        ],
        dots: [{ at: [heel[0], yF - 4], on: drive }],
      };
    },
  });
})();

/* ---- Assisted pistol squat: one leg, hands on a post, sit back until the glutes touch the bench ---- */
(() => {
  const POST = 50, ANK = [0, 8.4, 5];
  const geo = h => ({ px: lerp(-1, -24, h), py: lerp(90.5, 55, h), th: lerp(4, 36, h), free: lerp(30, 76, h) });
  const spec = p => {
    const g = geo(p.h), pel = [g.px, g.py, 0];
    const hipR = a3(pel, [0, 0, -8.6]), L = LEGLEN - 1;
    const ank = a3(hipR, [L * Math.sin(g.free * D2R), -L * Math.cos(g.free * D2R), 2]);
    const f = pitchFoot(-g.free);                     // toes up, foot square to the shin
    return { pelvis: pel, spine: tilt2(g.th), lat: FACE_RIGHT, head: g.th * 0.35,
      legs: { L: { ankle: ANK, pole: [1, 0.2, 0], foot: [1, 0, 0] }, R: { ankle: ank, pole: f.fd, foot: f.fd, sole: f.dn } },
      arms: J => { const o = {}, y = J.shoulder[1] - 14; for (const S of ["R", "L"]) { const ou = out3(J, S); o[S] = { at: a3([POST - 3.5, y, 0], m3(ou, 4.5)), pole: a3([-0.2, -1, 0], m3(ou, 0.7)) }; } return o; } };
  };
  // bench top sits where the glutes land at the bottom
  const Jb = solve3(spec({ h: 1 }));
  let low = 1e9, lowX = 0;
  for (const [a, x] of TORSO_SIDE) { const q = Jb.T(a, 0, x); if (q[1] < low) { low = q[1]; lowX = q[0]; } }
  const BT = low - 0.3;
  sideMove({
    id: "assisted-pistol-squat", frame: { k: 1.2, cx: 150, cy: 166 }, shadowR: 40, shadowX: -6,
    keys: { top: { h: 0 }, bot: { h: 1 } }, ghostKey: "bot",
    seq: [
      { label: "Sit back", dur: 2.2, from: "top", to: "bot", ease: "inOut", effort: 0.85 },
      { label: "Touch", dur: 0.35, from: "bot", to: "bot", effort: 0.9 },
      { label: "Stand", dur: 1.3, from: "bot", to: "top", ease: "inOut", effort: 1 },
      { label: "Top", dur: 0.4, from: "top", to: "top", effort: 0.3 },
    ],
    muscles: { quads: 1, glutes: 1 },
    spec,
    draw(J, p, ctx, P) {
      const yF = P([0, 0, 0])[1], post = P([POST, 0, 0]);
      const top = P([lowX - 44, BT, 0]), end = P([lowX + 6, BT - 6, 0]);
      const touch = ctx.phase === "Touch";
      const heel = P([-2.5, 0, 0]);
      return {
        back: [
          pth(roundRect(post[0] - 3, yF - 196, 6, 196, 1), "iron-dim"),
          pth(roundRect(post[0] - 14, yF - 3, 28, 3, 1), "iron-dim"),
          pth(`M${r1(top[0] + 8)} ${r1(end[1])}V${r1(yF)}M${r1(end[0] - 8)} ${r1(end[1])}V${r1(yF)}`, "line-dim"),
          pth(roundRect(top[0], top[1], end[0] - top[0], end[1] - top[1], 2), touch ? "iron lifted" : "iron"),
        ],
        labels: [
          { at: [(top[0] + end[0]) / 2, end[1] + 14], text: "TOUCH", on: touch, anchor: "middle" },
          { at: [heel[0] + 18, yF + 14], text: "HEEL DOWN", on: ctx.phase !== "Top", anchor: "start" },
          { at: [post[0] + 6, yF - 180], text: "HOLD THE POST", on: false, anchor: "start" },
        ],
      };
    },
  });
})();

/* ---- Step-ups: lead foot stays on the box, drive through its heel, trailing leg goes along
   for the ride (no push off), stand tall, trailing foot leads the way back down ---- */
(() => {
  const BOX = { x0: 10, x1: 62, top: 46 };
  const LEAD = [30, BOX.top + 8.4, 11], TRAIL0 = [-24, 8.4, -11], TRAIL1 = [34, BOX.top + 8.4, -11];
  const START = [-2, 83], TOP = [26, 136];
  const ARC = (a, b, t, h) => [lerp(a[0], b[0], sstep(t)), lerp(a[1], b[1], sstep(t)) + h * bump(t)];
  // u: 0..1 drive, 1..2 bring the foot up, 2..3 hold, 3..4 step down
  const state = u => {
    let pel, trail;
    if (u <= 1) {
      const e = sstep(u); pel = [lerp(START[0], TOP[0], e), lerp(START[1], TOP[1], e)];
      trail = TRAIL0;
    } else if (u <= 2) {
      pel = TOP; trail = null;               // set below from where the leg left off
    } else if (u <= 3) { pel = TOP; trail = TRAIL1; }
    else {
      // hips sink on the box leg first, so the trailing foot can reach the floor and touch down softly
      const t = u - 3, e = sstep(t / 0.75); pel = [lerp(TOP[0], START[0], e), lerp(TOP[1], START[1], e)];
      const tt = clamp(t / 0.9, 0, 1);
      trail = [...ARC(TRAIL1, TRAIL0, tt, 8), -11];
    }
    return { pel, trail };
  };
  const hipR = pel => [pel[0], pel[1], -8.6];
  const L = LEGLEN - 0.6;
  const trailAt = u => {
    const st = state(u);
    if (u > 1 && u <= 2) {
      const from = softReach(hipR(TOP), TRAIL0, L), t = u - 1;
      return [...ARC(from, TRAIL1, t, 10).slice(0, 2), lerp(from[2], TRAIL1[2], sstep(t))];
    }
    return u <= 1 ? softReach(hipR(st.pel), st.trail, L) : reachFrom(hipR(st.pel), st.trail, L);
  };
  const LIFT_H = 0.6;
  sideMove({
    id: "step-up", frame: { k: 1.08, cx: 150, cy: 150 }, shadowR: 50, shadowX: 4,
    keys: { a: { u: 0 }, b: { u: 1 }, c: { u: 2 }, d: { u: 3 }, e: { u: 4 } }, ghostKey: "c",
    ghostFor: near => (near === "a" ? "c" : "a"),
    seq: [
      { label: "Drive", dur: 1.1, from: "a", to: "b", effort: 1 },
      { label: "Up", dur: 0.5, from: "b", to: "c", effort: 0.6 },
      { label: "Tall", dur: 0.4, from: "c", to: "d", effort: 0.4 },
      { label: "Down", dur: 1.5, from: "d", to: "e", effort: 0.75 },
    ],
    muscles: { quads: 1, glutes: 1 },
    spec: p => {
      const st = state(p.u), tr = trailAt(p.u);
      const hang = p.u < 1 ? 18 * sstep((tr[1] - 8.4) / 10) : p.u < 2 ? 18 * (1 - sstep(p.u - 1)) : p.u > 3 ? 10 * bump(clamp((p.u - 3) / 0.9, 0, 1)) : 0;
      return { pelvis: [st.pel[0], st.pel[1], 0], spine: tilt2(lerp(14, 2, sstep(Math.min(1, p.u)) * (p.u < 3 ? 1 : 1 - sstep(p.u - 3)))), lat: FACE_RIGHT, head: 4,
        legs: { L: { ankle: LEAD, pole: [1, 0.2, 0], foot: [1, 0, 0] }, R: legAt(tr, hang, [1, 0.1, 0]) },
        arms: hangingArms(2, 19) };
    },
    draw(J, p, ctx, P) {
      const yF = P([0, 0, 0])[1], a = P([BOX.x0, BOX.top, 0]), b = P([BOX.x1, 0, 0]);
      const tr = trailAt(p.u);
      const off = p.u < 2 && tr[1] > 8.4 + LIFT_H;
      const tall = ctx.phase === "Tall";
      return {
        back: [pth(roundRect(a[0], a[1], b[0] - a[0], b[1] - a[1], 1.5), "iron")],
        labels: [
          { at: [P(J.ankleR)[0] - 10, P(J.ankleR)[1] + 4], text: off ? "NO PUSH OFF" : "", on: true, anchor: "end" },
          { at: [P(J.head)[0] - 18, P(J.head)[1] - 4], text: "DRIVE THROUGH HEEL", on: ctx.phase === "Drive", anchor: "end" },
          { at: [P(J.head)[0] + 18, P(J.head)[1] - 4], text: "STAND TALL", on: tall, anchor: "start" },
        ],
      };
    },
  });
})();

/* ---- Single-leg calf raise: one foot on the step edge, the other hooked behind, fingertips on the wall ---- */
(() => {
  const EDGE = [6, 18], WALL = 60;
  const ankleFor = phi => {
    const f = pitchFoot(phi);
    return { a: [EDGE[0] - f.fd[0] * 10 - f.dn[0] * 5.4, EDGE[1] - f.fd[1] * 10 - f.dn[1] * 5.4], f };
  };
  const spec = p => {
    const af = ankleFor(p.phi), A = [af.a[0], af.a[1], 6];
    const pel = [af.a[0] - 1, af.a[1] + 83.4, 0];
    const hook = [A[0] - 9, A[1] + 9, 1];
    const fh = pitchFoot(38);
    return { pelvis: pel, spine: tilt2(2), lat: FACE_RIGHT,
      legs: { L: { ankle: A, pole: [1, 0.1, 0], foot: af.f.fd, sole: af.f.dn }, R: { ankle: hook, pole: [1, 0.2, 0], foot: fh.fd, sole: fh.dn } },
      arms: J => {
        const o = {}, ouL = out3(J, "L"), ouR = out3(J, "R");
        o.L = { at: [WALL - 3, J.shoulder[1] - 6, 12], pole: a3([0, -1, 0], m3(ouL, 0.8)) };
        o.R = { at: a3([J.shoulder[0] + 2, J.shoulder[1] - 61, 0], m3(ouR, 20)), pole: [1, 0, 0] };
        return o;
      } };
  };
  sideMove({
    id: "bw-calf-raise", frame: { k: 1.12, cx: 146, cy: 148 }, shadowR: 26,
    keys: { low: { phi: -20 }, high: { phi: 32 } }, ghostKey: "high",
    seq: [
      { label: "Rise", dur: 0.8, from: "low", to: "high", ease: "inOut", effort: 1 },
      { label: "Squeeze", dur: 1, from: "high", to: "high", effort: 1 },
      { label: "Lower", dur: 1.4, from: "high", to: "low", ease: "inOut", effort: 0.7 },
      { label: "Stretch", dur: 0.6, from: "low", to: "low", effort: 0.5 },
    ],
    muscles: { calves: 1 },
    spec,
    draw(J, p, ctx, P) {
      const yF = P([0, 0, 0])[1], e = P([EDGE[0], EDGE[1], 0]), w = P([WALL, 0, 0]);
      return {
        back: [
          pth(roundRect(e[0], e[1], w[0] - e[0], yF - e[1], 1.5), "iron"),
          pth(roundRect(w[0], yF - 214, 5, 214, 0.5), "iron-dim"),
          cueLine([e[0] - 42, e[1]], [e[0], e[1]], p.phi < -14),
        ],
        labels: [
          { at: [e[0] - 44, e[1] + 12], text: "FULL STRETCH", on: p.phi < -14, anchor: "start" },
          { at: [P(J.head)[0] - 16, P(J.head)[1] - 8], text: "HARD SQUEEZE", on: ctx.phase === "Squeeze", anchor: "end" },
        ],
      };
    },
  });
})();
