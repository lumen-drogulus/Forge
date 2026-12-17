/* =========================================================
   3D body, orthographic, for front views of bent-over and
   horizontal bodies. World: x right, y up, z toward camera, cm.
   Capsules project to capsules exactly under orthographic
   projection, so limbs reuse the 2D capsule outline. The torso
   is a stack of elliptical cross-sections; consecutive pairs are
   hulled and the union is drawn as one silhouette.
   ========================================================= */
const a3 = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const s3 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const m3 = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const d3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const x3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const l3 = a => Math.hypot(a[0], a[1], a[2]);
const n3 = a => { const l = l3(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
// rotate unit vector u toward unit vector v by deg (v made perpendicular to u first)
function tilt3(u, v, deg) {
  const p = n3(s3(v, m3(u, d3(v, u)))), r = deg * D2R;
  return n3(a3(m3(u, Math.cos(r)), m3(p, Math.sin(r))));
}

// camera: straight on from the front, raised by elev degrees and looking down.
// x0, floorY place world (0,0,0) on the 2D page; the figure frame does the rest.
// yaw turns the camera around the body (degrees, positive swings toward the body's right side)
function camera3(elev, x0 = 150, floorY = 260, yaw = 0) {
  const c = Math.cos(elev * D2R), s = Math.sin(elev * D2R);
  const cy = Math.cos(yaw * D2R), sy = Math.sin(yaw * D2R);
  const X = p => p[0] * cy + p[2] * sy, Z = p => -p[0] * sy + p[2] * cy;
  return {
    elev, yaw,
    P: p => [x0 + X(p), floorY - (p[1] * c - Z(p) * s)],
    depth: p => p[1] * s + Z(p) * c,
    // the direction from the body toward the camera
    toCam: [-sy * c, s, cy * c],
  };
}

// two-bone IK in 3D: mid joint on the side of pole
function ik3(A, C, L1, L2, pole) {
  const v = s3(C, A), u = n3(v);
  const d = clamp(l3(v), Math.abs(L1 - L2) + 0.5, L1 + L2 - 0.05);
  const a = (L1 * L1 + d * d - L2 * L2) / (2 * d), h = Math.sqrt(Math.max(0, L1 * L1 - a * a));
  const pv = n3(s3(pole, m3(u, d3(pole, u))));
  const M = a3(A, a3(m3(u, a), m3(pv, h)));
  return { mid: M, end: a3(M, m3(n3(s3(C, M)), L2)) };
}
const angle3 = (A, Bj, C) => Math.acos(clamp(d3(n3(s3(A, Bj)), n3(s3(C, Bj))), -1, 1)) / D2R;

// cross-sections: [t along trunk, half width, half depth, front offset]
const TORSO_3D = [
  [-0.14, 12.6, 9.4, -1.6], [-0.02, 15.2, 11.2, -1.2], [0.12, 14.6, 10.8, -0.6], [0.25, 13.4, 9.8, 0],
  [0.42, 13.0, 9.6, 0], [0.6, 14.6, 10.6, 0.3], [0.78, 16.8, 11.2, 0.4], [0.9, 18.8, 9.8, -0.4],
  [0.97, 17.2, 7.6, -1.2], [1.03, 11.5, 5.6, -1.5],
];

/* Solve a body from a spec.
   spec.pelvis [x,y,z]; spec.spine unit-ish vector hip->shoulders; spec.lat hint (default +x);
   spec.head: degrees of neck extension (crown tips back) ;
   spec.arms.R/L: { at, pole, wrist?: bool, hand?: dir } ; at = grip point, or wrist point when wrist:true
   spec.legs.R/L: { ankle, pole, foot: heel->toe direction, sole: sole normal pointing down out of the foot } */
function solve3(spec) {
  const s = n3(spec.spine), latH = spec.lat || [1, 0, 0];
  const lat = n3(s3(latH, m3(s, d3(latH, s)))), ant = x3(lat, s);
  const P0 = spec.pelvis;
  // spec.curl: spinal flexion in degrees, spread evenly from pelvis to neck (constant curvature).
  // Positive curls the trunk toward the front (a crunch). The pelvis itself does not move.
  const k = (spec.curl || 0) * D2R;
  const sAt = t => (Math.abs(k) < 1e-4 ? s : n3(a3(m3(s, Math.cos(k * t)), m3(ant, Math.sin(k * t)))));
  const aAt = t => (Math.abs(k) < 1e-4 ? ant : n3(s3(m3(ant, Math.cos(k * t)), m3(s, Math.sin(k * t)))));
  const C = t => (Math.abs(k) < 1e-4 ? m3(s, t * B.trunk)
    : a3(m3(s, B.trunk * Math.sin(k * t) / k), m3(ant, B.trunk * (1 - Math.cos(k * t)) / k)));
  // spec.twist: upper-body rotation in degrees about the spine, none at the pelvis and
  // all of it by the shoulders (thoracic rotation). Positive turns the chest toward the
  // body's right side. The hips do not turn, so the legs stay where they are.
  let lAt = null, aT = aAt;
  if (spec.twist) {
    const tw = t => spec.twist * D2R * clamp((t - 0.2) / 0.75, 0, 1);
    lAt = t => { const f = tw(t); return a3(m3(lat, Math.cos(f)), m3(aAt(t), -Math.sin(f))); };
    aT = t => { const f = tw(t); return a3(m3(aAt(t), Math.cos(f)), m3(lat, Math.sin(f))); };
  }
  const T = lAt ? (t, l, a) => a3(P0, a3(C(t), a3(m3(lAt(t), l), m3(aT(t), a))))
    : (t, l, a) => a3(P0, a3(C(t), a3(m3(lat, l), m3(aAt(t), a))));
  const J = { s, lat, ant, T, aAt: aT, pelvis: P0, sTop: sAt(1), antTop: aT(1) };
  if (lAt) { J.lAt = lAt; J.latTop = lAt(1); }
  // spec.headBack: pull the head straight back (cm), as when a bar passes the face
  J.neck = a3(T(B.neck / B.trunk, 0, -1), m3(J.antTop, -(spec.headBack || 0)));
  J.headDir = tilt3(J.sTop, m3(J.antTop, -1), spec.head || 0);
  // spec.headSide: lateral neck flexion in degrees, the ear toward the body's right shoulder (+)
  // or left shoulder (-). Skipped when absent, so every other figure is untouched.
  if (spec.headSide) {
    const hl = J.latTop || lat, f = spec.headSide * D2R, h0 = J.headDir;
    J.headDir = n3(a3(m3(h0, Math.cos(f)), m3(hl, Math.sin(f))));
    J.headLat = n3(s3(m3(hl, Math.cos(f)), m3(h0, Math.sin(f))));
  }
  J.head = a3(J.neck, m3(J.headDir, 17));
  for (const [S, sg] of [["R", 1], ["L", -1]]) {
    // spec.shAnt: shoulder joints moved toward the front of the chest (cm), for
    // the shoulder blades sliding round the ribs (protraction +, retraction -)
    J["sh" + S] = a3(T(B.sh / B.trunk, sg * 17.5, spec.shAnt || 0), m3(J.sTop, spec.shrug || 0));
    J["hip" + S] = T(0, sg * 8.6, 0);
  }
  J.shoulder = mix3(J.shR, J.shL, 0.5);
  const ARMS = typeof spec.arms === "function" ? spec.arms(J) : spec.arms;
  J._armsSpec = ARMS;
  for (const [S, sg] of [["R", 1], ["L", -1]]) {
    void sg;
    const arm = ARMS[S];
    const L2 = arm.wrist ? B.fa : B.grip;
    // arm.elbow: a designed elbow (lengths already exact), so no IK and no flip near straight
    const r = arm.elbow ? { mid: arm.elbow, end: a3(arm.elbow, m3(n3(s3(arm.at, arm.elbow)), L2)) } : ik3(J["sh" + S], arm.at, B.ua, L2, arm.pole);
    J["elbow" + S] = r.mid;
    const fu = n3(s3(r.end, r.mid));
    J["wrist" + S] = a3(r.mid, m3(fu, B.fa));
    if (arm.wrist) { J["grip" + S] = a3(J["wrist" + S], m3(arm.hand, 5)); J["handEnd" + S] = a3(J["wrist" + S], m3(arm.hand, 9)); }
    else { J["grip" + S] = r.end; J["handEnd" + S] = a3(r.end, m3(fu, 2)); }
    const leg = spec.legs[S];
    // leg.knee: a designed knee (lengths already exact), so no IK
    const q = leg.knee ? { mid: leg.knee, end: a3(leg.knee, m3(n3(s3(leg.ankle, leg.knee)), B.shin)) } : ik3(J["hip" + S], leg.ankle, B.thigh, B.shin, leg.pole);
    J["knee" + S] = q.mid; J["ankle" + S] = q.end;
    const fd = n3(leg.foot), dn = n3(leg.sole || [0, -1, 0]);
    J["heel" + S] = a3(q.end, a3(m3(fd, -2.5), m3(dn, 4.2)));
    J["toe" + S] = a3(q.end, a3(m3(fd, 14), m3(dn, 5.6)));
  }
  J.shoulder = mix3(J.shR, J.shL, 0.5);
  return J;
}

// convex hull, monotone chain
function hull2(pts) {
  const p = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (p.length < 3) return p;
  const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], up = [];
  for (const q of p) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
  for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
  up.pop(); lo.pop();
  return lo.concat(up);
}

/* Paint a solved 3D body. Everything is a depth-sorted item; extra items
   (equipment, cues that should be occluded) come in through `items` as
   { depth, els }. mus muscle names may be suffixed with R / L to light
   one side only (e.g. tricepsR); unsuffixed names light both sides. */
function draw3D(J, cam, mus, items = [], ghost = false) {
  ghost = ghost || !!(mus && mus.__ghost);
  const K = painter(mus, ghost), list = [];
  const P = cam.P, D = cam.depth;
  const item = (depth, fn, tag) => list.push({ depth, fn, tag });
  const musOn = (name, S) => (mus[name + S] ? name + S : mus[name] ? name : null);
  // side-on (sagittal plane facing the camera): use the 2D side profiles for torso,
  // head and muscles so these figures match the flat side-view ones exactly
  const sideOn = Math.abs(d3(J.lat, cam.toCam)) > 0.9;
  const farOf = S => d3(m3(J.lat, S === "R" ? 1 : -1), cam.toCam) < -0.7;
  const latTop = J.headLat || J.latTop || J.lat;
  const face = n3(x3(latTop, J.headDir));
  const out3s = S => m3(J.lat, S === "R" ? 1 : -1);
  // which flank (+1/-1, in spindle terms) of the projected segment A-B faces world direction w
  const sideTo = (A, Bp, w) => { const u = nrm(sub(Bp, A)), nn = [u[1], -u[0]], q = sub(P(a3(J.pelvis, m3(w, 10))), P(J.pelvis)); return dot(nn, q) >= 0 ? 1 : -1; };

  // torso: sections -> projected ellipses -> hulled bands
  const secs = TORSO_3D.map(([t, w, dd, ao]) => {
    const c = J.T(t, 0, ao), pts = [];
    for (let i = 0; i < 18; i++) {
      const ph = (i / 18) * Math.PI * 2;
      pts.push(P(a3(c, a3(m3(J.lAt ? J.lAt(t) : J.lat, w * Math.cos(ph)), m3(J.aAt(t), dd * Math.sin(ph))))));
    }
    return { t, c, pts };
  });
  const bands = [];
  for (let i = 0; i < secs.length - 1; i++) {
    const a = secs[i], b = secs[i + 1];
    bands.push({ d: poly(hull2(a.pts.concat(b.pts))), depth: (D(a.c) + D(b.c)) / 2, shorts: b.t <= WAIST + 1e-6 });
  }
  const torsoDepth = bands.reduce((s, b) => s + b.depth, 0) / bands.length;
  item(torsoDepth, () => {
    const pb = P(J.pelvis), pt = P(J.T(1, 0, 0));
    if (sideOn) {
      const T2 = ([a, x]) => P(J.T(a, 0, x));
      K.shaded(blob(TORSO_SIDE.map(T2)), "body", pb, pt, 12);
      if (!ghost) K.part(poly(SHORTS_SIDE_POLY.map(T2)), "shorts shorts-top", K.across("shorts", pb, pt, 12));
      for (const k in MUS_SIDE) K.muscle(k, blob(MUS_SIDE[k].map(T2)));
      return;
    }
    if (ghost) { K.part(poly(hull2([].concat(...secs.map(s => s.pts)))), "ghost"); return; }
    const skin = K.across("body", pb, pt, 17), cloth = K.across("shorts", pb, pt, 17);
    for (const b of bands) K.part(b.d, "", "fill:var(--plate);stroke:var(--plate);stroke-width:2.6;stroke-linejoin:round");
    for (const b of bands.slice().sort((x, y) => x.depth - y.depth)) K.part(b.d, "", (b.shorts ? cloth : skin) + ";stroke:none");
    // chest and abs, drawn only when the front faces the camera
    const front = J.aAt(0.8);
    if (d3(front, cam.toCam) > 0.2) {
      if (mus.chest) for (const sg of [1, -1]) K.muscle("chest", blob([[0.72, 2], [0.72, 12], [0.84, 15], [0.93, 11], [0.93, 2], [0.86, 1]].map(([t, l]) => P(J.T(t, sg * l, 10.4)))));
      if (mus.core) K.muscle("core", blob([[0.2, -6], [0.2, 6], [0.4, 8], [0.62, 7.5], [0.66, 0], [0.62, -7.5], [0.4, -8]].map(([t, l]) => P(J.T(t, l, 9.6)))));
    }
    // upper back, drawn only when the back faces the camera
    const back = m3(J.ant, -1);
    if (mus.midback && d3(back, cam.toCam) > 0.08) {
      const q = [[0.66, 0], [0.8, 9], [0.93, 7], [0.93, -7], [0.8, -9]].map(([t, l]) => P(J.T(t, l, -10.5)));
      K.muscle("midback", blob(q));
    }
  }, "torso");

  // neck and head
  item(D(J.neck) + 0.5, () => {
    const a = P(J.neck), b = P(a3(J.neck, m3(J.headDir, 8)));
    K.shaded(capsule(a, b, 5.4, 5.2), "body", a, b, 5.4);
    if (mus.neck || mus.neckBack) {
      const u = nrm(sub(b, a)), nn = [u[1], -u[0]], f2 = sub(P(a3(J.neck, face)), a), sd = dot(nn, f2) >= 0 ? 1 : -1;
      if (mus.neck) K.muscle("neck", spindle(a, b, 5.4, 5.2, -0.1, 1.05, sd, 1.3));
      if (mus.neckBack) K.muscle("neckBack", spindle(a, b, 5.4, 5.2, -0.1, 1.05, -sd, 1.3));
    }
    // one flank of the neck (lateral flexion): neckSideR / neckSideL light the side toward that shoulder
    for (const [S, sg] of [["R", 1], ["L", -1]]) if (mus["neckSide" + S]) K.muscle("neckSide" + S, spindle(a, b, 5.4, 5.2, -0.1, 1.05, sideTo(a, b, m3(J.lat, sg)), 1.3));
  }, "neck");
  item(D(J.head), () => {
    if (sideOn) {
      const H3 = ([x, y]) => P(a3(J.head, a3(m3(face, x), m3(J.headDir, -y))));
      K.part(blob(HEAD.map(H3)), "body", ghost ? "" : K.radial("body", H3([1.5, 0]), 11));
      if (!ghost) { const e = H3([-1.6, 0.6]); out.push({ tag: "ellipse", a: { cx: r1(e[0]), cy: r1(e[1]), rx: 1.6, ry: 1.9, class: "ear" } }); }
      return;
    }
    if (!ghost) for (const sg of [1, -1]) {
      const e = P(a3(J.head, m3(latTop, sg * 9.2)));
      out.push({ tag: "ellipse", a: { cx: r1(e[0]), cy: r1(e[1]), rx: 1.8, ry: 2.4, class: "ear" } });
    }
    const h0 = P(a3(J.head, m3(J.headDir, -2))), h1 = P(a3(J.head, m3(J.headDir, 2)));
    K.part(capsule(h0, h1, 9.4, 9.4), "body", ghost ? "" : K.radial("body", add2(P(J.head), [1.5, -2]), 11));
  }, "head");

  // limbs, one item per segment
  for (const S of ["R", "L"]) {
    const sh = J["sh" + S], el_ = J["elbow" + S], wr = J["wrist" + S], he = J["handEnd" + S];
    const hip = J["hip" + S], kn = J["knee" + S], an = J["ankle" + S];
    const far = farOf(S), tone = far ? "far" : "body";
    const M = (name, d) => { const m = !far && musOn(name, S); if (m) K.muscle(m, d); };
    item((D(sh) + D(el_)) / 2, () => {
      const A = P(sh), Bp = P(el_);
      K.shaded(capsule(A, Bp, 6.4, 4.3), tone, A, Bp, 6.4);
      M("delts", spindle(A, Bp, 6.4, 4.3, -0.1, 0.5, 0, 1.25));
      M("frontdelt", spindle(A, Bp, 6.4, 4.3, -0.06, 0.42, 0, 1.15));
      M("triceps", spindle(A, Bp, 6.4, 4.3, 0.2, 0.92, 0, 0.9));
      M("biceps", spindle(A, Bp, 6.4, 4.3, 0.28, 0.92, 0, 0.9));
    }, "uarm" + S);
    item((D(el_) + D(wr)) / 2, () => {
      const A = P(el_), Bp = P(wr);
      K.shaded(capsule(A, Bp, 4.3, 3.2), tone, A, Bp, 4.3);
      M("forearms", spindle(A, Bp, 4.3, 3.2, 0.04, 0.8, 0, 1.1));
    }, "farm" + S);
    item((D(wr) + D(he)) / 2 + 0.3, () => { const A = P(wr), Bp = P(he); K.shaded(capsule(A, Bp, 3.4, 3.1), tone, A, Bp, 3.4); }, "hand" + S);
    item((D(hip) + D(kn)) / 2, () => {
      const A = P(hip), Bp = P(kn);
      K.shaded(capsule(A, Bp, 9.2, 6), tone, A, Bp, 9.2);
      if (!ghost) K.shaded(capsuleCut(A, Bp, 10.1, 6.8, HEM), far ? "shorts-far" : "shorts", A, Bp, 10);
      const fwd = sideTo(A, Bp, J.ant), backSide = -fwd;
      M("quads", spindle(A, Bp, 9.2, 6, 0.16, 0.94, sideOn ? fwd : 0, sideOn ? 1 : 0.9));
      M("hams", spindle(A, Bp, 9.2, 6, 0.22, 0.9, sideOn ? backSide : 0, sideOn ? 1 : 0.9));
      M("abductors", spindle(A, Bp, 9.2, 6, -0.12, 0.42, sideTo(A, Bp, out3s(S)), 1.1));
      M("adductors", spindle(A, Bp, 9.2, 6, 0.08, 0.78, -sideTo(A, Bp, out3s(S)), 1.1));   // inner thigh (v0.33)
    }, "thigh" + S);
    item((D(kn) + D(an)) / 2, () => {
      const A = P(kn), Bp = P(an);
      K.shaded(capsule(A, Bp, 6, 3.8), tone, A, Bp, 6);
      if (sideOn) M("calves", spindle(A, Bp, 6, 3.8, 0.07, 0.6, -sideTo(A, Bp, J.ant), 1.15, 0.62));
      if (sideOn) M("shins", spindle(A, Bp, 6, 3.8, 0.08, 0.72, sideTo(A, Bp, J.ant), 0.95, 0.6));   // front of the shin (v0.38)
    }, "shin" + S);
    item((D(J["heel" + S]) + D(J["toe" + S])) / 2, () => {
      const A = P(J["heel" + S]), Bp = P(J["toe" + S]);
      K.shaded(capsule(A, Bp, 3.8, 3), tone, A, Bp, 3.8);
    }, "foot" + S);
  }
  if (!ghost) for (const it of items) list.push({ depth: it.depth, fn: () => it.els.forEach(e => out.push(e)), tag: it.tag || "item" });

  const out = K.out;
  J._depths = {};
  for (const it of list) J._depths[it.tag] = it.depth;
  // a calibrated camera sorts by each part's average depth over the whole rep,
  // so overlapping parts never swap mid-motion (no popping)
  const key = it => (cam.avg && cam.avg[it.tag] != null ? cam.avg[it.tag] : it.depth);
  list.sort((a, b) => key(a) - key(b)).forEach(it => it.fn());
  J._order = list.map(it => it.tag);
  return K.defs.concat(out);
}
const add2 = add;

// average each part's depth over sample poses; draw3D then uses a fixed order
function calibrate3(cam, build, samples) {
  cam.avg = null;
  const sum = {}, n = {};
  for (const smp of samples) {
    const J = build(smp);
    for (const t in J._depths) { sum[t] = (sum[t] || 0) + J._depths[t]; n[t] = (n[t] || 0) + 1; }
  }
  cam.avg = {};
  for (const t in sum) cam.avg[t] = sum[t] / n[t];
}
