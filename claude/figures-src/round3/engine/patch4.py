src=open('imp/figures.js').read()
def rep(old,new,count=1):
    global src
    assert src.count(old)==count,(src.count(old),old[:80])
    src=src.replace(old,new)
# 1. form shading: highlight, halftone, core shadow, reflected light
rep("""  body:   [["0", "#AEB4BC"], [".42", "#8C929B"], ["1", "#555A62"]],
  far:    [["0", "#62676F"], [".45", "#50555D"], ["1", "#363A40"]],
  shorts: [["0", "#454A51"], [".45", "#31353B"], ["1", "#1E2125"]],
  "shorts-far": [["0", "#2E3237"], [".5", "#25282D"], ["1", "#18191C"]],""",
"""  body:   [["0", "#9AA0A8"], [".16", "#D3D8DE"], [".4", "#9AA0A8"], [".74", "#4C5158"], ["1", "#686D75"]],
  far:    [["0", "#555A62"], [".18", "#6F747C"], [".45", "#50555D"], [".78", "#30343A"], ["1", "#3E4248"]],
  shorts: [["0", "#3A3F46"], [".18", "#5A5F67"], [".45", "#31353B"], [".78", "#1A1C20"], ["1", "#2A2D32"]],
  "shorts-far": [["0", "#2A2D32"], [".2", "#34383E"], [".5", "#25282D"], [".8", "#151619"], ["1", "#1F2125"]],""")
# 2. shoe: trainer with heel counter, tongue, toe box, toe spring, midsole
rep("""const SHOE = [[-5.6,-0.6],[-2.6,-3.1],[2.8,-2.7],[6.6,-0.6],[11,2.1],[15,4.2],[16.7,6.3],[16.1,8.3],[12,8.6],[5,8.3],[-2,8.6],[-5.9,8.3],[-6.9,5.5],[-6.7,2]];
const SOLE = [[16.4,6.6],[16.1,8.3],[12,8.6],[5,8.3],[-2,8.6],[-5.9,8.3],[-6.9,6.4],[-2,6.9],[5,6.6],[12,6.9]];""",
"""const SHOE = [[-5.4,-1.8],[-2.6,-0.8],[0.6,-1.4],[3.4,-3.0],[4.6,-2.2],[6.4,0.6],[9.6,2.4],[13.2,3.4],[15.6,4.4],[16.8,5.8],[16.4,7.2],[10,7.4],[2,7.4],[-6.2,7.4],[-7.2,5.4],[-7.0,2.0]];
const SOLE = [[16.6,6.4],[16.6,7.4],[15.4,8.2],[12,8.4],[4,8.5],[-4,8.7],[-6.6,8.6],[-7.4,7.6],[-6.8,6.6],[2,6.8],[10,6.8],[14,6.6]];""")
rep("""  K.part(`M${P(Q([3.2, -1.6]))}L${P(Q([4.6, 0.6]))}M${P(Q([6.4, -0.2]))}L${P(Q([7.6, 1.8]))}M${P(Q([9.4, 1.3]))}L${P(Q([10.4, 3]))}`, far ? "lace lace-far" : "lace");""",
"""  const c = far ? "crease crease-far" : "crease";
  K.part(`M${P(Q([3.6, -1.4]))}L${P(Q([5.6, -0.6]))}M${P(Q([5.4, 1.0]))}L${P(Q([7.4, 1.6]))}`, far ? "lace lace-far" : "lace");
  K.part(`M${P(Q([-4.6, 0.4]))}Q${P(Q([-3.2, 4.0]))} ${P(Q([-1.0, 6.8]))}M${P(Q([12.6, 3.4]))}Q${P(Q([12.0, 5.4]))} ${P(Q([13.0, 6.8]))}`, c);""")
# 3. head: face mode, male hair off, high short ponytail behind the head
rep("""const headShape = () => (SEX === "f" ? HEAD_F : HEAD2);
function faceEls(K, H, ghost) {
  if (ghost) return;
  if (SEX === "f") { K.part(blob(TAIL_F.map(H)), "hair"); K.part(circle(H([-10.9, -5.2]), 1.5), "hair-tie"); }
  K.part(blob((SEX === "f" ? HAIR_F : HAIR).map(H)), "hair");
  K.part(`M${P(H([0.6, -1.6]))}C${P(H([-2.6, -2.4]))} ${P(H([-3.2, 3.2]))} ${P(H([0.4, 2.9]))}`, "ear-line");
  K.part(`M${P(H([5.6, -0.7]))}L${P(H([7.6, -0.5]))}`, "eye");
  K.part(`M${P(H([5.2, -2.4]))}Q${P(H([7.4, -3.4]))} ${P(H([9.2, -2.6]))}`, "crease");
  K.part(`M${P(H([9.6, 5.2]))}L${P(H([10.6, 5.1]))}`, "crease");
}""",
"""let FACE = "clean"; // "clean": profile and one eye line; "none": the app's plain head
const HEAD_CLEAN = [[-10,-1.2],[-9.2,-6],[-5.5,-10.2],[0,-11.6],[5,-10.3],[8.4,-6.8],[9.4,-3.4],[9.3,-1.4],[10.9,1.6],[9.9,3.0],[10.0,4.8],[9.4,7.2],[7.2,9.0],[3.6,9.4],[0.6,7.6],[-3,7.8],[-7.4,5.4],[-9.6,2.6]];
const TAIL_HI = [[-8.6,-9.4],[-12.6,-9.8],[-15.6,-7.6],[-16.8,-3.8],[-16.2,0.4],[-14.6,2.6],[-13.8,-0.8],[-12.8,-4.2],[-10.6,-5.6]];
const headShape = () => (FACE === "none" ? HEAD : SEX === "f" ? HEAD_F : HEAD_CLEAN);
function tailEls(K, H, ghost) {
  if (ghost || SEX !== "f") return;
  K.shaded(blob(TAIL_HI.map(H)), "shorts", H([-16, -6]), H([-11, -2]), 4, " hairtail");
}
function faceEls(K, H, ghost) {
  if (ghost) return;
  if (SEX === "f") { K.part(blob(HAIR_F.map(H)), "hair"); K.part(circle(H([-10.0, -7.6]), 1.4), "hair-tie"); }
  if (FACE === "none") return;
  K.part(`M${P(H([5.8, -0.8]))}L${P(H([7.4, -0.7]))}`, "eye");
}""")
rep("""  K.part(blob(headShape().map(J.H)), "body\"""","""  tailEls(K, J.H, ghost);
  K.part(blob(headShape().map(J.H)), "body\"""")
rep("""      K.part(blob(headShape().map(H3)), "body\"""","""      tailEls(K, H3, ghost);
      K.part(blob(headShape().map(H3)), "body\"""")
rep("""  setSex: s => { SEX = s === "f" ? "f" : "m"; },""","""  setSex: s => { SEX = s === "f" ? "f" : "m"; },
  setFace: s => { FACE = s === "none" ? "none" : "clean"; },""")
open('imp/figures.js','w').write(src)
