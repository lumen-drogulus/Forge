src=open('imp/figures.js').read()
def rep(old,new,count=1):
    global src
    assert src.count(old)==count,(src.count(old),old[:80])
    src=src.replace(old,new)
# no face by default
rep('let FACE = "clean";','let FACE = "none";')
# flat, longer ponytail
rep("const TAIL_HI = [[-8.6,-9.4],[-12.6,-9.8],[-15.6,-7.6],[-16.8,-3.8],[-16.2,0.4],[-14.6,2.6],[-13.8,-0.8],[-12.8,-4.2],[-10.6,-5.6]];",
    "const TAIL_HI = [[-8.6,-9.6],[-12.8,-10.2],[-16.0,-8.0],[-17.6,-3.6],[-17.8,2.4],[-16.8,8.4],[-14.8,13.2],[-13.4,14.4],[-13.4,9.6],[-13.6,3.6],[-13.0,-1.6],[-11.0,-5.4]];")
rep("""  K.shaded(blob(TAIL_HI.map(H)), "shorts", H([-16, -6]), H([-11, -2]), 4, " hairtail");""",
    """  K.part(blob(TAIL_HI.map(H)), "hair");""")
# 2D side: ponytail behind the neck and torso
rep("""  K.shaded(capsule(J.neck, J.head, 4.6 * NECK(), 4.4 * NECK()), "body", J.neck, J.head, 4.6);""",
    """  tailEls(K, J.H, ghost);
  K.shaded(capsule(J.neck, J.head, 4.6 * NECK(), 4.4 * NECK()), "body", J.neck, J.head, 4.6);""")
rep("""  tailEls(K, J.H, ghost);
  K.part(blob(headShape().map(J.H)), "body\"""","""  K.part(blob(headShape().map(J.H)), "body\"""")
# 3D side-on: head drawn right after the neck so its outline sits over the neck; tail drawn before the torso
rep("""  const face = n3(x3(latTop, J.headDir));""","""  const face = n3(x3(latTop, J.headDir));
  const H3 = ([x, y]) => P(a3(J.head, a3(m3(face, x), m3(J.headDir, -y))));""")
rep("""  item(torsoDepth, () => {""","""  item(torsoDepth, () => {
    if (sideOn) tailEls(K, H3, ghost);""")
rep("""    for (const [S, sg] of [["R", 1], ["L", -1]]) if (mus["neckSide" + S]) K.muscle("neckSide" + S, spindle(a, b, 5.4, 5.2, -0.1, 1.05, sideTo(a, b, m3(J.lat, sg)), 1.3));
  }, "neck");""","""    for (const [S, sg] of [["R", 1], ["L", -1]]) if (mus["neckSide" + S]) K.muscle("neckSide" + S, spindle(a, b, 5.4, 5.2, -0.1, 1.05, sideTo(a, b, m3(J.lat, sg)), 1.3));
    if (sideOn) {
      K.part(blob(headShape().map(H3)), "body", ghost ? "" : K.radial("body", H3([1.5, 0]), 11));
      faceEls(K, H3, ghost);
    }
  }, "neck");""")
rep("""    if (sideOn) {
      const H3 = ([x, y]) => P(a3(J.head, a3(m3(face, x), m3(J.headDir, -y))));
      tailEls(K, H3, ghost);
      K.part(blob(headShape().map(H3)), "body", ghost ? "" : K.radial("body", H3([1.5, 0]), 11));
      faceEls(K, H3, ghost);
      return;
    }""","""    if (sideOn) return; // drawn with the neck""")
# rounder, taller toe box; thicker front half
rep("const SHOE = [[-5.4,-1.8],[-2.6,-0.8],[0.6,-1.4],[3.4,-3.0],[4.6,-2.2],[6.4,0.6],[9.6,2.4],[13.2,3.4],[15.6,4.4],[16.8,5.8],[16.4,7.2],[10,7.4],[2,7.4],[-6.2,7.4],[-7.2,5.4],[-7.0,2.0]];",
    "const SHOE = [[-5.4,-1.8],[-2.6,-0.8],[0.6,-1.4],[3.4,-3.0],[4.8,-2.0],[6.6,-0.2],[9.4,1.2],[12.4,1.9],[14.9,2.6],[16.7,3.9],[17.5,5.6],[17.1,7.2],[10,7.4],[2,7.4],[-6.2,7.4],[-7.2,5.4],[-7.0,2.0]];")
rep("const SOLE = [[16.6,6.4],[16.6,7.4],[15.4,8.2],[12,8.4],[4,8.5],[-4,8.7],[-6.6,8.6],[-7.4,7.4],[-7.0,6.0],[-2,6.4],[4,6.8],[10,6.8],[14,6.6]];",
    "const SOLE = [[17.3,6.2],[17.4,7.4],[16.4,8.2],[12,8.4],[4,8.5],[-4,8.7],[-6.6,8.6],[-7.4,7.4],[-7.0,6.0],[-2,6.4],[4,6.8],[10,6.8],[15,6.6]];")
rep("M${P(Q([12.6, 3.4]))}Q${P(Q([12.0, 5.4]))} ${P(Q([13.0, 6.8]))}","M${P(Q([12.8, 2.2]))}Q${P(Q([12.0, 4.6]))} ${P(Q([13.2, 6.8]))}")
rep("M${P(Q([7.8, 1.5]))}L${P(Q([7.2, 2.5]))}","M${P(Q([7.8, 0.6]))}L${P(Q([7.2, 1.7]))}")
open('imp/figures.js','w').write(src)
