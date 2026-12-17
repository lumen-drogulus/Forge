src=open('imp/figures.js').read()
def rep(old,new,count=1):
    global src
    assert src.count(old)==count, (src.count(old), old[:90])
    src=src.replace(old,new)
# stronger muscle profiles
rep("""  thigh: [[-0.02,0.96,1.0],[0.12,1.02,1.07],[0.3,1.12,1.07],[0.5,1.14,1.0],[0.7,1.06,0.95],[0.88,0.93,0.92],[1.0,0.92,0.95]],
  shin:  [[0,0.95,1.0],[0.12,0.9,1.16],[0.28,0.88,1.3],[0.45,0.87,1.18],[0.65,0.84,0.94],[0.85,0.82,0.86],[1.0,0.95,0.95]],
  uarm:  [[-0.04,1.05,1.05],[0.12,1.02,1.08],[0.32,1.0,1.14],[0.55,1.12,1.05],[0.75,1.05,0.96],[0.92,0.92,0.9],[1.0,0.95,0.95]],
  farm:  [[0,1.0,1.0],[0.16,1.15,1.1],[0.32,1.13,1.06],[0.55,1.0,0.95],[0.8,0.9,0.88],[1.0,0.92,0.92]],""",
"""  thigh: [[-0.02,0.96,1.0],[0.12,1.04,1.1],[0.3,1.18,1.1],[0.5,1.22,1.0],[0.7,1.12,0.94],[0.86,0.94,0.9],[1.0,0.9,0.95]],
  shin:  [[0,0.95,1.02],[0.1,0.9,1.22],[0.26,0.88,1.46],[0.42,0.86,1.32],[0.6,0.82,1.0],[0.82,0.8,0.84],[1.0,0.95,0.95]],
  uarm:  [[-0.04,1.08,1.08],[0.1,1.06,1.1],[0.3,1.02,1.2],[0.55,1.2,1.08],[0.76,1.08,0.96],[0.92,0.9,0.9],[1.0,0.95,0.95]],
  farm:  [[0,1.0,1.0],[0.15,1.22,1.14],[0.32,1.18,1.08],[0.55,1.0,0.94],[0.8,0.88,0.86],[1.0,0.92,0.92]],""")
# outline-then-fill helper: one continuous outline for a whole limb, no seams at the knee or elbow
rep("const flankOf = ", """// draw a set of [d, tone, A, B, r] pieces as one limb: outlines underneath, fills on top without strokes
function limbSet(K, pieces, ghost) {
  if (ghost) { for (const [d] of pieces) K.part(d, "ghost"); return; }
  for (const [d] of pieces) K.part(d, "under");
  for (const [d, tone, A, Bp, r] of pieces) K.shaded(d, tone, A, Bp, r, " nostroke");
}
const flankOf = """)
# fist returns pieces instead of drawing, plus creases after
rep("""function fistEls(K, W, He, tone, ref, ghost) {
  const u = nrm(sub(He, W)), n = [-u[1], u[0]], s = dot(n, ref) >= 0 ? 1 : -1;
  const Q = ([x, y]) => add(W, add(mul(u, x), mul(n, s * y)));
  K.shaded(blob(FIST.map(Q)), tone, Q([0, 0]), Q([9, 0]), 4);
  if (ghost) return;""","""function fistPiece(W, He, tone, ref) {
  const u = nrm(sub(He, W)), n = [-u[1], u[0]], s = dot(n, ref) >= 0 ? 1 : -1;
  const Q = ([x, y]) => add(W, add(mul(u, x), mul(n, s * y)));
  return [blob(FIST.map(Q)), tone, Q([0, 0]), Q([9, 0]), 4];
}
function fistLines(K, W, He, tone, ref, ghost) {
  const u = nrm(sub(He, W)), n = [-u[1], u[0]], s = dot(n, ref) >= 0 ? 1 : -1;
  const Q = ([x, y]) => add(W, add(mul(u, x), mul(n, s * y)));
  if (ghost) return;""")
# drawSide legs and arms
rep("""    K.shaded(limbPath(hip, knee, 9.4, 5.8, PROF.thigh, thighFs(hip, knee, ankle, toeDir)), c, hip, knee, 9.4);
    K.shaded(limbPath(knee, ankle, 5.8, 3.6, PROF.shin, flankOf(knee, ankle, toeDir)), c, knee, ankle, 5.8);""",
"""    limbSet(K, [[limbPath(hip, knee, 9.4, 5.8, PROF.thigh, thighFs(hip, knee, ankle, toeDir)), c, hip, knee, 9.4],
      [limbPath(knee, ankle, 5.8, 3.6, PROF.shin, flankOf(knee, ankle, toeDir)), c, knee, ankle, 5.8]], ghost);""")
rep("""    K.shaded(limbPath(S, E, 6.1, 4.2, PROF.uarm, uarmFs(S, E, W, J.ant)), c, S, E, 6.1);
    K.shaded(limbPath(E, W, 4.2, 3.1, PROF.farm, farmFs(S, E, W, J.ant)), c, E, W, 4.2);
    fistEls(K, W, Ge, c, J.ant, ghost);""","""    limbSet(K, [[limbPath(S, E, 6.1, 4.2, PROF.uarm, uarmFs(S, E, W, J.ant)), c, S, E, 6.1],
      [limbPath(E, W, 4.2, 3.1, PROF.farm, farmFs(S, E, W, J.ant)), c, E, W, 4.2], fistPiece(W, Ge, c, J.ant)], ghost);
    fistLines(K, W, Ge, c, J.ant, ghost);""")
# draw3D: side-on limbs as one item each
rep("""    item((D(sh) + D(el_)) / 2, () => {
      const A = P(sh), Bp = P(el_);
      K.shaded(sideOn""","""    if (sideOn) {
      item((D(sh) + D(wr)) / 2, () => {
        const A = P(sh), E2 = P(el_), W2 = P(wr), H2 = P(he);
        limbSet(K, [[limbPath(A, E2, 6.4, 4.3, PROF.uarm, uarmFs(A, E2, W2, fwd2)), tone, A, E2, 6.4],
          [limbPath(E2, W2, 4.3, 3.2, PROF.farm, farmFs(A, E2, W2, fwd2)), tone, E2, W2, 4.3], fistPiece(W2, H2, tone, fwd2)], ghost);
        fistLines(K, W2, H2, tone, fwd2, ghost);
        M("delts", spindle(A, E2, 6.4, 4.3, -0.1, 0.5, 0, 1.25));
        M("frontdelt", spindle(A, E2, 6.4, 4.3, -0.06, 0.42, 0, 1.15));
        M("triceps", spindle(A, E2, 6.4, 4.3, 0.2, 0.92, 0, 0.9));
        M("biceps", spindle(A, E2, 6.4, 4.3, 0.28, 0.92, 0, 0.9));
        M("forearms", spindle(E2, W2, 4.3, 3.2, 0.04, 0.8, 0, 1.1));
      }, "uarm" + S);
      item((D(hip) + D(an)) / 2, () => {
        const A = P(hip), K2 = P(kn), A2 = P(an), toeD = footFrame(A2, P(J["heel" + S]), P(J["toe" + S])).u;
        limbSet(K, [[limbPath(A, K2, 9.2, 6, PROF.thigh, thighFs(A, K2, A2, toeD)), tone, A, K2, 9.2],
          [limbPath(K2, A2, 6, 3.8, PROF.shin, flankOf(K2, A2, toeD)), tone, K2, A2, 6]], ghost);
        if (!ghost) K.shaded(capsuleCut(A, K2, 10.6, 7.1, HEM), far ? "shorts-far" : "shorts", A, K2, 10);
        const fwd = sideTo(A, K2, J.ant);
        M("quads", spindle(A, K2, 9.2, 6, 0.16, 0.94, fwd, 1));
        M("hams", spindle(A, K2, 9.2, 6, 0.22, 0.9, -fwd, 1));
        M("calves", spindle(K2, A2, 6, 3.8, 0.07, 0.6, -sideTo(K2, A2, J.ant), 1.15, 0.62));
        M("shins", spindle(K2, A2, 6, 3.8, 0.08, 0.72, sideTo(K2, A2, J.ant), 0.95, 0.6));
      }, "thigh" + S);
      item((D(J["heel" + S]) + D(J["toe" + S])) / 2, () => shoeEls(K, P(an), P(J["heel" + S]), P(J["toe" + S]), far, ghost), "foot" + S);
      continue;
    }
    item((D(sh) + D(el_)) / 2, () => {
      const A = P(sh), Bp = P(el_);
      K.shaded(sideOn""")
open('imp/figures.js','w').write(src)
