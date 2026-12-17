
/* ---------- v0.49 pilot: anatomy pass (muscle-shaped limbs, fists, shoes, face) ---------- */
// profile multipliers on the linear taper: [t along the bone, front flank, back flank]
const PROF = {
  thigh: [[-0.02,0.96,1.0],[0.12,1.02,1.07],[0.3,1.12,1.07],[0.5,1.14,1.0],[0.7,1.06,0.95],[0.88,0.93,0.92],[1.0,0.92,0.95]],
  shin:  [[0,0.95,1.0],[0.12,0.9,1.16],[0.28,0.88,1.3],[0.45,0.87,1.18],[0.65,0.84,0.94],[0.85,0.82,0.86],[1.0,0.95,0.95]],
  uarm:  [[-0.04,1.05,1.05],[0.12,1.02,1.08],[0.32,1.0,1.14],[0.55,1.12,1.05],[0.75,1.05,0.96],[0.92,0.92,0.9],[1.0,0.95,0.95]],
  farm:  [[0,1.0,1.0],[0.16,1.15,1.1],[0.32,1.13,1.06],[0.55,1.0,0.95],[0.8,0.9,0.88],[1.0,0.92,0.92]],
};
const flankOf = (A, Bp, ref) => { const u = nrm(sub(Bp, A)), n = [-u[1], u[0]]; return dot(n, ref) >= 0 ? 1 : -1; };
const bendSin = (A, Bj, C) => Math.abs(cross(nrm(sub(Bj, A)), nrm(sub(C, Bj))));
function limbPath(A, Bp, ra, rb, prof, fs) {
  const v = sub(Bp, A), d = len(v);
  if (d < 0.5) return circle(A, Math.max(ra, rb));
  const u = mul(v, 1 / d), n = [-u[1], u[0]], R = t => lerp(ra, rb, clamp(t, 0, 1));
  const at = t => add(A, mul(v, t));
  const f = prof.map(([t, fm]) => add(at(t), mul(n, fs * R(t) * fm)));
  const b = prof.map(([t, , bm]) => add(at(t), mul(n, -fs * R(t) * bm)));
  const cap = (C, r, along, from) => [0.5, 1, 1.5].map(k => { const a = k * Math.PI / 2; return add(C, add(mul(along, r * Math.sin(a)), mul(n, from * r * Math.cos(a)))); });
  const t0 = prof[0][0], t1 = prof[prof.length - 1][0];
  return blob(f.concat(cap(at(t1), R(1) * 0.94, u, fs), b.reverse(), cap(at(t0), R(0), mul(u, -1), -fs)));
}
// front flank of a limb: away from the bend when the joint is bent, else toward ref (the body's front)
function thighFs(hip, knee, ankle, ref) { return bendSin(hip, knee, ankle) > 0.2 ? -flankOf(hip, knee, sub(ankle, knee)) : flankOf(hip, knee, ref); }
function uarmFs(S, E, W, ref) { return bendSin(S, E, W) > 0.2 ? flankOf(S, E, sub(W, E)) : flankOf(S, E, ref); }
function farmFs(S, E, W, ref) { return bendSin(S, E, W) > 0.2 ? flankOf(E, W, sub(S, E)) : flankOf(E, W, ref); }
// foot frame from the solved ankle, heel and toe (heel = A - 2.5u + 4.2dn, toe = A + 14u + 5.6dn)
function footFrame(A, H, T) {
  const h = sub(H, A), t = sub(T, A), det = -72.8;
  return { u: mul(sub(mul(h, 5.6), mul(t, 4.2)), 1 / det), dn: mul(add(mul(h, -14), mul(t, -2.5)), 1 / det) };
}
const SHOE = [[-5.6,-0.6],[-2.6,-3.1],[2.8,-2.7],[6.6,-0.6],[11,2.1],[15,4.2],[16.7,6.3],[16.1,8.3],[12,8.6],[5,8.3],[-2,8.6],[-5.9,8.3],[-6.9,5.5],[-6.7,2]];
const SOLE = [[16.4,6.6],[16.1,8.3],[12,8.6],[5,8.3],[-2,8.6],[-5.9,8.3],[-6.9,6.4],[-2,6.9],[5,6.6],[12,6.9]];
function shoeEls(K, A, H, T, far, ghost) {
  const { u, dn } = footFrame(A, H, T), Q = ([x, y]) => add(A, add(mul(u, x), mul(dn, y)));
  const tone = far ? "shorts-far" : "shorts";
  K.shaded(blob(SHOE.map(Q)), tone, Q([-6, 3]), Q([16, 3]), 4.5);
  if (ghost) return;
  K.part(blob(SOLE.map(Q)), far ? "sole sole-far" : "sole");
  K.part(`M${P(Q([3.2, -1.6]))}L${P(Q([4.6, 0.6]))}M${P(Q([6.4, -0.2]))}L${P(Q([7.6, 1.8]))}M${P(Q([9.4, 1.3]))}L${P(Q([10.4, 3]))}`, far ? "lace lace-far" : "lace");
}
// a closed fist around the grip; u = forearm direction, the bar sits at the grip point
const FIST = [[-0.6,3.0],[2.4,3.6],[5.4,4.1],[8.2,3.6],[9.6,1.4],[9.7,-1.3],[8.3,-3.6],[5.2,-4.0],[2.1,-3.4],[-0.6,-2.9]];
function fistEls(K, W, He, tone, ref, ghost) {
  const u = nrm(sub(He, W)), n = [-u[1], u[0]], s = dot(n, ref) >= 0 ? 1 : -1;
  const Q = ([x, y]) => add(W, add(mul(u, x), mul(n, s * y)));
  K.shaded(blob(FIST.map(Q)), tone, Q([0, 0]), Q([9, 0]), 4);
  if (ghost) return;
  const c = tone === "far" ? "crease crease-far" : "crease";
  K.part([[1.6, 5.4], [-0.4, 9.3], [-2.2, 9.0]].map(([y, x1]) => `M${P(Q([5.4, y]))}L${P(Q([x1, y]))}`).join(""), c);
  K.part(`M${P(Q([1.2, 3.1]))}Q${P(Q([4.8, 4.6]))} ${P(Q([7.2, 2.4]))}`, c); // thumb wrapping over the fingers
}
// face details in head coordinates (x forward, y down)
const HEAD2 = [[-10,-1],[-9.2,-6],[-5.5,-10.2],[0,-11.6],[5,-10.3],[8.4,-6.8],[9.6,-3.4],[9.2,-1.8],[10.4,0.3],[12,2.6],[10.7,3.5],[10.5,4.6],[10.9,5.4],[10.1,6.2],[10.3,7.6],[9.1,9.2],[5,9.6],[1.4,7.6],[-3,7.8],[-7.4,5.4],[-9.6,2.6]];
const HAIR = [[-10.3,-0.4],[-9.7,-6.4],[-5.9,-10.7],[0,-12.3],[5.5,-10.9],[8.7,-7.5],[7.8,-6.5],[4,-7.7],[0.4,-7.1],[-1.6,-4.6],[-2.2,-0.6],[-5.4,1.4],[-9.2,1.6]];
function faceEls(K, H, ghost) {
  if (ghost) return;
  K.part(blob(HAIR.map(H)), "hair");
  K.part(`M${P(H([0.6, -1.6]))}C${P(H([-2.6, -2.4]))} ${P(H([-3.2, 3.2]))} ${P(H([0.4, 2.9]))}`, "ear-line");
  K.part(`M${P(H([5.6, -0.7]))}L${P(H([7.6, -0.5]))}`, "eye");
  K.part(`M${P(H([5.2, -2.4]))}Q${P(H([7.4, -3.4]))} ${P(H([9.2, -2.6]))}`, "crease");
  K.part(`M${P(H([9.6, 5.2]))}L${P(H([10.6, 5.1]))}`, "crease");
}
// a few anatomy lines on the side torso: pec edge, shoulder blade, collarbone
function torsoLines(K, T2, ghost) {
  if (ghost) return;
  K.part(`M${P(T2([0.7, 11.6]))}Q${P(T2([0.66, 6]))} ${P(T2([0.74, 3]))}M${P(T2([0.88, -10.8]))}Q${P(T2([0.8, -8.4]))} ${P(T2([0.7, -9.6]))}M${P(T2([0.97, 2]))}L${P(T2([0.95, 7.4]))}`, "crease");
}
