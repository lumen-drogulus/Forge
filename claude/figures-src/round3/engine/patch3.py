src=open('imp/figures.js').read()
def rep(old,new,count=1):
    global src
    assert src.count(old)==count, (src.count(old), old[:90])
    src=src.replace(old,new)
# ---- sex switch + female body tables
rep("const TORSO_SIDE_DENSE = sampleCR(TORSO_SIDE);\nconst SHORTS_SIDE_POLY = clipHalf(TORSO_SIDE_DENSE, p => WAIST - p[0]);",
"""const TORSO_SIDE_DENSE = sampleCR(TORSO_SIDE);
const SHORTS_SIDE_POLY = clipHalf(TORSO_SIDE_DENSE, p => WAIST - p[0]);
/* v0.49 pilot: male and female bodies share bones and poses; only shapes differ */
let SEX = "m";
const TORSO_SIDE_F = [[-0.14,-5],[-0.1,-12.4],[0.03,-14.4],[0.18,-12.2],[0.34,-9.2],[0.55,-10.0],[0.76,-10.8],[0.92,-9.2],[1.01,-4.4],[1.02,1.6],[0.95,7.2],[0.87,10.2],[0.79,13.4],[0.71,13.0],[0.64,9.8],[0.46,9.0],[0.24,9.8],[0.06,10.9],[-0.08,6.4],[-0.14,1]];
const TSD_F = sampleCR(TORSO_SIDE_F);
const SHORTS_F = clipHalf(TSD_F, p => WAIST - p[0]);
const TOP_F = clipHalf(clipHalf(TSD_F, p => p[0] - 0.6), p => 0.99 - p[0]);
const TS = () => (SEX === "f" ? TORSO_SIDE_F : TORSO_SIDE);
const SSP = () => (SEX === "f" ? SHORTS_F : SHORTS_SIDE_POLY);
const NECK = () => (SEX === "f" ? 0.84 : 1);""")
rep("""  K.shaded(capsule(J.neck, J.head, 4.6, 4.4), "body", J.neck, J.head, 4.6);""",
"""  K.shaded(capsule(J.neck, J.head, 4.6 * NECK(), 4.4 * NECK()), "body", J.neck, J.head, 4.6);""")
rep("""  K.shaded(blob(TORSO_SIDE.map(J.T)), "body", J.hip, top, 12);
  if (!ghost) K.part(poly(SHORTS_SIDE_POLY.map(J.T)), "shorts shorts-top", K.across("shorts", J.hip, top, 12));""",
"""  K.shaded(blob(TS().map(J.T)), "body", J.hip, top, 12);
  if (!ghost) K.part(poly(SSP().map(J.T)), "shorts shorts-top", K.across("shorts", J.hip, top, 12));
  if (!ghost && SEX === "f") K.part(poly(TOP_F.map(J.T)), "shorts top-f", K.across("shorts", J.hip, top, 12));""")
rep("""      K.shaded(blob(TORSO_SIDE.map(T2)), "body", pb, pt, 12);
      if (!ghost) K.part(poly(SHORTS_SIDE_POLY.map(T2)), "shorts shorts-top", K.across("shorts", pb, pt, 12));""",
"""      K.shaded(blob(TS().map(T2)), "body", pb, pt, 12);
      if (!ghost) K.part(poly(SSP().map(T2)), "shorts shorts-top", K.across("shorts", pb, pt, 12));
      if (!ghost && SEX === "f") K.part(poly(TOP_F.map(T2)), "shorts top-f", K.across("shorts", pb, pt, 12));""")
rep("""    K.shaded(capsule(a, b, 5.4, 5.2), "body", a, b, 5.4);""","""    K.shaded(capsule(a, b, 5.4 * NECK(), 5.2 * NECK()), "body", a, b, 5.4);""")
# ---- stronger shapes (read at app size) and female limb scale
rep("""  thigh: [[-0.02,0.96,1.0],[0.12,1.04,1.1],[0.3,1.18,1.1],[0.5,1.22,1.0],[0.7,1.12,0.94],[0.86,0.94,0.9],[1.0,0.9,0.95]],
  shin:  [[0,0.95,1.02],[0.1,0.9,1.22],[0.26,0.88,1.46],[0.42,0.86,1.32],[0.6,0.82,1.0],[0.82,0.8,0.84],[1.0,0.95,0.95]],
  uarm:  [[-0.04,1.08,1.08],[0.1,1.06,1.1],[0.3,1.02,1.2],[0.55,1.2,1.08],[0.76,1.08,0.96],[0.92,0.9,0.9],[1.0,0.95,0.95]],
  farm:  [[0,1.0,1.0],[0.15,1.22,1.14],[0.32,1.18,1.08],[0.55,1.0,0.94],[0.8,0.88,0.86],[1.0,0.92,0.92]],""",
"""  thigh: [[-0.02,0.96,1.0],[0.12,1.06,1.12],[0.3,1.24,1.12],[0.5,1.28,1.02],[0.7,1.16,0.94],[0.86,0.94,0.88],[1.0,0.9,0.95]],
  shin:  [[0,0.95,1.02],[0.1,0.9,1.26],[0.26,0.88,1.55],[0.42,0.86,1.38],[0.6,0.8,1.0],[0.82,0.78,0.82],[1.0,0.95,0.95]],
  uarm:  [[-0.04,1.14,1.14],[0.1,1.1,1.14],[0.3,1.04,1.26],[0.55,1.28,1.1],[0.76,1.12,0.96],[0.92,0.9,0.88],[1.0,0.95,0.95]],
  farm:  [[0,1.0,1.0],[0.15,1.28,1.16],[0.32,1.22,1.08],[0.55,1.0,0.92],[0.8,0.86,0.84],[1.0,0.92,0.92]],""")
rep("""function limbPath(A, Bp, ra, rb, prof, fs) {
  const v""","""const FSCALE = new Map([[PROF.thigh, [1.02, 0.88]], [PROF.shin, [0.88, 0.88]], [PROF.uarm, [0.8, 0.82]], [PROF.farm, [0.84, 0.84]]]);
function limbPath(A, Bp, ra, rb, prof, fs) {
  if (SEX === "f" && FSCALE.has(prof)) { const s = FSCALE.get(prof); ra *= s[0]; rb *= s[1]; }
  const v""")
rep("""  const Q = ([x, y]) => add(W, add(mul(u, x), mul(n, s * y)));
  return [blob(FIST.map(Q))""","""  const k = SEX === "f" ? 0.88 : 1.08, Q = ([x, y]) => add(W, add(mul(u, x * k), mul(n, s * y * k)));
  return [blob(FIST.map(Q))""")
rep("""  const Q = ([x, y]) => add(W, add(mul(u, x), mul(n, s * y)));
  if (ghost) return;""","""  const k = SEX === "f" ? 0.88 : 1.08, Q = ([x, y]) => add(W, add(mul(u, x * k), mul(n, s * y * k)));
  if (ghost) return;""")
# ---- female head: softer profile, ponytail
rep("""function faceEls(K, H, ghost) {
  if (ghost) return;
  K.part(blob(HAIR.map(H)), "hair");""","""const HEAD_F = [[-10,-1],[-9.2,-6],[-5.5,-10.2],[0,-11.6],[5,-10.3],[8.3,-6.8],[9.3,-3.4],[9.0,-1.8],[10.0,0.3],[11.2,2.4],[10.2,3.3],[10.1,4.5],[10.5,5.3],[9.8,6.1],[9.8,7.3],[8.5,8.7],[4.6,9.0],[1.4,7.4],[-3,7.8],[-7.4,5.4],[-9.6,2.6]];
const HAIR_F = [[-10.4,1.2],[-10.2,-6.4],[-6.2,-11],[0,-12.6],[5.6,-11.2],[8.9,-7.4],[8.0,-6.0],[4.2,-7.9],[0.4,-7.4],[-1.4,-5],[-2.0,-0.8],[-4.4,1.6],[-8.6,2.4]];
const TAIL_F = [[-9.6,-7.4],[-13.6,-6.2],[-16.4,-2.2],[-17,3.6],[-16,9.6],[-14.2,13.2],[-13.2,9.2],[-13.2,3.4],[-12.2,-1.6],[-9.8,-2.4]];
const headShape = () => (SEX === "f" ? HEAD_F : HEAD2);
function faceEls(K, H, ghost) {
  if (ghost) return;
  if (SEX === "f") { K.part(blob(TAIL_F.map(H)), "hair"); K.part(circle(H([-10.9, -5.2]), 1.5), "hair-tie"); }
  K.part(blob((SEX === "f" ? HAIR_F : HAIR).map(H)), "hair");""")
rep("""  K.part(blob(HEAD2.map(J.H)), "body\"""","""  K.part(blob(headShape().map(J.H)), "body\"""")
rep("""      K.part(blob(HEAD2.map(H3)), "body\"""","""      K.part(blob(headShape().map(H3)), "body\"""")
# ponytail must sit behind the head: draw face/hair after head, tail first is already first; fine.
# ---- public switch
rep("""  has: id => !!REG[id],""","""  has: id => !!REG[id],
  setSex: s => { SEX = s === "f" ? "f" : "m"; },""")
# ---- frame header: move name only (as in PR #35)
rep("""${opts.code || base.code || ""}${(opts.code || base.code) ? " · " : ""}${base.id.toUpperCase()}""","""${base.id.toUpperCase()}""")
open('imp/figures.js','w').write(src)
m=open('imp/moves.js').read()
def mrep(old,new):
    global m
    assert m.count(old)==1,old[:60]; m=m.replace(old,new)
mrep('seqLabels: [{ label: "Walk 40 yd", dur: YD_TIME }],','seqLabels: [{ label: "Walk for time", dur: YD_TIME }],')
mrep("""yd, count: `${String(yd).padStart(2, "0")} / 40 YD`, tempoLabel: `Walk · ${yd} / 40 yd` };""","""yd, count: `0:${String(Math.floor(ctx.time % YD_TIME * 40 / YD_TIME)).padStart(2, "0")} / 0:40`, tempoLabel: `Walk · ${Math.floor(ctx.time % YD_TIME * 40 / YD_TIME)} s` };""")
open('imp/moves.js','w').write(m)
