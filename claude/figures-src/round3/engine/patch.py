src=open('imp/figures.js').read()
H=open('imp_helpers.js').read()
def rep(old,new,count=1):
    global src
    assert src.count(old)==count, (src.count(old), old[:80])
    src=src.replace(old,new)
rep("/* Emit the side-view body as paint elements", H+"\n/* Emit the side-view body as paint elements")
# drawSide legs
rep("""    K.shaded(capsule(hip, knee, 9.4, 5.8), c, hip, knee, 9.4);
    const shinFill = ghost ? "" : K.across(c, knee, ankle, 5.8);
    K.part(capsule(knee, ankle, 5.8, 3.6), c, shinFill);
    if (!ghost) K.part(spindle(knee, ankle, 5.8, 3.6, 0.07, 0.6, -1, 1.15, 0.62), c + " calf", shinFill); // calf shares the shin's shading
    K.shaded(capsule(J["heel" + s], J["toe" + s], 4.2, 2.6), c, J["heel" + s], J["toe" + s], 4.2);
    if (!ghost) K.shaded(capsuleCut(hip, knee, 10.1, 6.5, HEM), far ? "shorts-far" : "shorts", hip, knee, 10);""",
"""    const toeDir = footFrame(ankle, J["heel" + s], J["toe" + s]).u;
    K.shaded(limbPath(hip, knee, 9.4, 5.8, PROF.thigh, thighFs(hip, knee, ankle, toeDir)), c, hip, knee, 9.4);
    K.shaded(limbPath(knee, ankle, 5.8, 3.6, PROF.shin, flankOf(knee, ankle, toeDir)), c, knee, ankle, 5.8);
    shoeEls(K, ankle, J["heel" + s], J["toe" + s], far, ghost);
    if (!ghost) K.shaded(capsuleCut(hip, knee, 10.6, 7.0, HEM), far ? "shorts-far" : "shorts", hip, knee, 10);""")
rep("""    K.shaded(capsule(S, E, 6.1, 4.2), c, S, E, 6.1);
    K.shaded(capsule(E, W, 4.2, 3.1), c, E, W, 4.2);
    K.shaded(capsule(W, Ge, 3.3, 3.1), c, W, Ge, 3.3);""",
"""    K.shaded(limbPath(S, E, 6.1, 4.2, PROF.uarm, uarmFs(S, E, W, J.ant)), c, S, E, 6.1);
    K.shaded(limbPath(E, W, 4.2, 3.1, PROF.farm, farmFs(S, E, W, J.ant)), c, E, W, 4.2);
    fistEls(K, W, Ge, c, J.ant, ghost);""")
rep("""  K.part(blob(HEAD.map(J.H)), "body", ghost ? "" : K.radial("body", J.H([1.5, 0]), 11));
  if (!ghost) {
    const ec = J.H([-1.6, 0.6]);
    out.push({ tag: "ellipse", a: { cx: r1(ec[0]), cy: r1(ec[1]), rx: 1.5, ry: 2.4, transform: `rotate(${r1(J.headA)} ${r1(ec[0])} ${r1(ec[1])})`, class: "ear" } });
  }""",
"""  K.part(blob(HEAD2.map(J.H)), "body", ghost ? "" : K.radial("body", J.H([1.5, 0]), 11));
  faceEls(K, J.H, ghost);""")
rep("""  for (const k in MUS_SIDE) K.muscle(k, blob(MUS_SIDE[k].map(J.T)));
  // head""","""  torsoLines(K, J.T, ghost);
  for (const k in MUS_SIDE) K.muscle(k, blob(MUS_SIDE[k].map(J.T)));
  // head""")
# draw3D side-on torso and head
rep("""      for (const k in MUS_SIDE) K.muscle(k, blob(MUS_SIDE[k].map(T2)));
      return;""","""      torsoLines(K, T2, ghost);
      for (const k in MUS_SIDE) K.muscle(k, blob(MUS_SIDE[k].map(T2)));
      return;""")
rep("""      K.part(blob(HEAD.map(H3)), "body", ghost ? "" : K.radial("body", H3([1.5, 0]), 11));
      if (!ghost) { const e = H3([-1.6, 0.6]); out.push({ tag: "ellipse", a: { cx: r1(e[0]), cy: r1(e[1]), rx: 1.6, ry: 1.9, class: "ear" } }); }
      return;""","""      K.part(blob(HEAD2.map(H3)), "body", ghost ? "" : K.radial("body", H3([1.5, 0]), 11));
      faceEls(K, H3, ghost);
      return;""")
# draw3D limbs (only reshape when side-on; front views keep capsules)
rep("""  for (const S of ["R", "L"]) {
    const sh = J["sh" + S], el_""","""  const fwd2 = sub(P(a3(J.pelvis, m3(J.ant, 10))), P(J.pelvis));
  for (const S of ["R", "L"]) {
    const sh = J["sh" + S], el_""")
rep("""      K.shaded(capsule(A, Bp, 6.4, 4.3), tone, A, Bp, 6.4);""",
"""      K.shaded(sideOn ? limbPath(A, Bp, 6.4, 4.3, PROF.uarm, uarmFs(A, Bp, P(wr), fwd2)) : capsule(A, Bp, 6.4, 4.3), tone, A, Bp, 6.4);""")
rep("""      K.shaded(capsule(A, Bp, 4.3, 3.2), tone, A, Bp, 4.3);""",
"""      K.shaded(sideOn ? limbPath(A, Bp, 4.3, 3.2, PROF.farm, farmFs(P(sh), A, Bp, fwd2)) : capsule(A, Bp, 4.3, 3.2), tone, A, Bp, 4.3);""")
rep("""    item((D(wr) + D(he)) / 2 + 0.3, () => { const A = P(wr), Bp = P(he); K.shaded(capsule(A, Bp, 3.4, 3.1), tone, A, Bp, 3.4); }, "hand" + S);""",
"""    item((D(wr) + D(he)) / 2 + 0.3, () => { const A = P(wr), Bp = P(he); if (sideOn) fistEls(K, A, Bp, tone, fwd2, ghost); else K.shaded(capsule(A, Bp, 3.4, 3.1), tone, A, Bp, 3.4); }, "hand" + S);""")
rep("""      K.shaded(capsule(A, Bp, 9.2, 6), tone, A, Bp, 9.2);
      if (!ghost) K.shaded(capsuleCut(A, Bp, 10.1, 6.8, HEM), far ? "shorts-far" : "shorts", A, Bp, 10);""",
"""      const toeD = footFrame(P(an), P(J["heel" + S]), P(J["toe" + S])).u;
      K.shaded(sideOn ? limbPath(A, Bp, 9.2, 6, PROF.thigh, thighFs(A, Bp, P(an), toeD)) : capsule(A, Bp, 9.2, 6), tone, A, Bp, 9.2);
      if (!ghost) K.shaded(capsuleCut(A, Bp, sideOn ? 10.6 : 10.1, sideOn ? 7.1 : 6.8, HEM), far ? "shorts-far" : "shorts", A, Bp, 10);""")
rep("""      K.shaded(capsule(A, Bp, 6, 3.8), tone, A, Bp, 6);""",
"""      const toeS = footFrame(Bp, P(J["heel" + S]), P(J["toe" + S])).u;
      K.shaded(sideOn ? limbPath(A, Bp, 6, 3.8, PROF.shin, flankOf(A, Bp, toeS)) : capsule(A, Bp, 6, 3.8), tone, A, Bp, 6);""")
rep("""      const A = P(J["heel" + S]), Bp = P(J["toe" + S]);
      K.shaded(capsule(A, Bp, 3.8, 3), tone, A, Bp, 3.8);""",
"""      const A = P(J["heel" + S]), Bp = P(J["toe" + S]);
      if (sideOn) shoeEls(K, P(an), A, Bp, far, ghost); else K.shaded(capsule(A, Bp, 3.8, 3), tone, A, Bp, 3.8);""")
open('imp/figures.js','w').write(src)
