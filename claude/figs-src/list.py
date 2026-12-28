"""list.py: writes js/figlist.js, what the figure player (js/figplay.js) knows about every figure.

Reads manifest.json (made with the videos: phases, cue words and where they sit).
The words, places and moments are the ones in the videos Jonny passed; the
special cases below are the same rules the scripts behind those videos used.
Run: python3 claude/figs-src/list.py
"""
import json, os

HERE = os.path.dirname(os.path.abspath(__file__))
M = json.load(open(HERE + '/manifest.json'))
NEAR = .07                       # a cue lights up this close to its end of the move

# Phases the manifest leaves out: label, seconds, from, to (0 = start, 1 = the other end)
PHASES = {
    'bb-flat-bench': [['Lower', 2, 0, 1], ['Touch', .2, 1, 1], ['Press', 1, 1, 0], ['Lockout', .5, 0, 0]],
    'bb-back-squat': [['Brace', .8, 0, 0], ['Down', 2, 0, 1], ['Drive', 1.1, 1, 0]],
    'conventional-deadlift': [['Pull', 1.4, 0, 1], ['Lockout', .5, 1, 1], ['Lower', 1.6, 1, 0], ['Dead stop', .7, 0, 0]],
    'farmer-carry': [['Walk for time', 14, 0, 1]],
}
# One end each for cues the manifest has without one
AT = {'bb-flat-bench': 1, 'bb-back-squat': 1}
SHOW = {'neck-isometrics': [['front', 'Front'], ['back', 'Back'], ['side', 'Side']]}


def spans(test, d, n=600):
    """[[from, to], ...] in seconds, where test(t) holds. True = the whole time."""
    out, on = [], None
    for k in range(n + 1):
        t = d * k / n
        ok = k < n and test(t)
        if ok and on is None: on = t
        if not ok and on is not None: out.append([round(on, 2), round(t, 2)]); on = None
    return True if out == [[0, round(d, 2)]] else out


def loop(i, v):
    d = v['seconds']
    seq = v['phases'] or PHASES[i]
    raw = sum(p[1] for p in seq)
    walk = seq[0][0] == 'Walk for time'
    reps = 1 if walk else max(1, round(d / raw))
    period = d if walk else d / reps

    def at(t):                   # phase number, how far into it, where the body is
        x = (t % period) / period
        if walk: return 0, x, x
        x *= raw
        for n, p in enumerate(seq):
            if x < p[1] or n == len(seq) - 1:
                f = min(1, x / p[1])
                return n, f, p[2] + (p[3] - p[2]) * f
            x -= p[1]
    lab = lambda t: seq[at(t)[0]][0]
    pos = lambda t: at(t)[2]
    end = lambda e: (lambda t: abs(pos(t) - e) < NEAR)
    sec = lambda a, b: (lambda t: a <= t < b)
    always = lambda t: True
    never = lambda t: False
    C = v['cues'] or []
    raws = v['cue_raw'] or []
    q = []                       # text, x, y, anchor, shown when, lit when
    one = lambda c, lit, show=always: q.append([c[0], c[1], c[2], c[3] if len(c) > 3 else 'middle', show, lit])

    if i == 'explosive-pushup':
        one(C[0], lambda t: lab(t) in ('Explode', 'Drop') and pos(t) < .5, lambda t: lab(t) in ('Explode', 'Drop'))
        one(C[1], always, lambda t: lab(t) == 'Catch')
    elif i == 'burpee':
        one(C[0], always, sec(2.57, 3.23)); one(C[1], always, sec(5.4, 9))
    elif i == 'broad-jump':
        one(C[0], sec(1.53, 2.95)); one(C[1], always, sec(1.52, 2.78))
    elif i == 'conventional-deadlift':
        one(C[0], lambda t: at(t)[0] == 1); one(C[1], lambda t: at(t)[0] in (0, 2)); one(C[2], lambda t: at(t)[0] == 3)
    elif i in ('farmer-carry', 'suitcase-carry'):
        for c in C: one(c, always)
    elif i == 'seated-leg-curl':                           # to the right edge: in EZ View's letters it touched the toes
        one(['HEELS UNDER SEAT', 290, 251, 'end'], end(1))
    elif i == 'rear-delt-flyes':
        one(C[1], end(1))
    elif i == 'walking-lunges':
        low = lambda t: abs(t / d * 2 - round(t / d * 2)) < .2
        one(C[0], always, lambda t: not low(t)); one(C[1], always, low)
    elif i == 'bw-lunge':
        low = lambda t: abs(t / d * 2 - round(t / d * 2)) < .2
        for n in (0, 1): one(C[n], always, lambda t, n=n: low(t) and round(t / d * 2) % 2 == n)
        one(C[2], always, lambda t: not low(t))
    elif i == 'bulgarian-split-squat':
        down = lambda t: lab(t) in ('Lower', 'Top')
        one(C[0], lambda t: lab(t) == 'Lower', down); one(C[1], always, lambda t: not down(t))
    elif i == 'kb-getup':
        one(C[0], always); one(C[1], lambda t: 22 / 196 - 1e-6 <= pos(t) <= 117 / 196)
    elif i == 'kb-windmill':
        one(C[0], always); one(C[1], lambda t: at(t)[0] == 1 or at(t)[0] == 0 and pos(t) > .12)
    elif i == 'w-thoracic-rotation':
        one(C[0], always); one(C[1], lambda t: pos(t) > .93)
    elif i == 'w-knee-hug':
        for c in C: one(c, lambda t: lab(t) == 'Hug')
    elif i == 'w-lateral-band-walk':
        one(C[0], always); one(C[1], sec(.35, 1.05))
    elif i == 'w-arm-circles':
        one(C[1], always, lambda t: at(t)[0] == 0); one(C[2], always, lambda t: at(t)[0] == 1); one(C[0], never)
    elif i in ('w-band-dislocate', 'w-band-pull-apart'):
        one(C[1], never); one(C[0], end(1))
    elif i == 'w-hip-circles':
        for c in C: one(c, always)
    elif len(raws) and isinstance(raws[0], list):          # one at each end: the nearer one shows
        for n in (0, 1): one(C[n], end(raws[n][3]), lambda t, n=n: (pos(t) > .5) == bool(n))
        for c in C[2:]: one(c, always)
    elif len(C) == 1:
        one(C[0], end(raws[3] if raws else AT[i]))
    else:
        raise SystemExit('no cue rule for ' + i)

    out = {'d': d, 'seq': [[p[0], round(p[1], 2)] for p in seq]}
    if reps > 1: out['reps'] = reps
    if walk: out['walk'] = 40                               # the strip's 14 seconds stand for 40
    if i == 'w-lateral-band-walk': out['steps'] = 10
    turns = {'w-arm-circles': (['FWD', 'BACK'], 3), 'w-hip-circles': (['OUT', 'IN'], 2)}.get(i)
    if turns:
        half = d / 2
        out['corner'] = [[round(n * half + k * half / turns[1], 2), f'{w} {k + 1:02d}'] for n, w in enumerate(turns[0]) for k in range(turns[1])]
    if i == 'w-knee-hug': out['corner'] = [[0, 'LEFT KNEE'], [round(d / 2, 2), 'RIGHT KNEE']]
    out['cues'] = []
    for t, x, y, a, show, lit in q:
        s, l = spans(show, d), spans(lit, d)
        c = [t, x, y, a, 1 if l is True else l] + ([] if s is True else [s])
        out['cues'].append(c)
    return out


F = {}
for i, v in M.items():
    app = i[2:] if i.startswith('w-') else i
    if v['kind'] == 'loop':
        f = loop(i, v)
        if v['dir'] != i: f['file'] = v['dir']
    else:
        parts = [v['cues'][k] for k in v['dirs']]
        f = {'still': 1}
        cues = lambda p: [[c[0], c[1], c[2], c[3] if len(c) > 3 else 'middle', 1] for c in p['cues']]
        if i in SHOW:                                       # one picture after the other, 3.3 s each as before
            f['pics'] = [[f'{i}-{k}', v['cues'][f'{i}-{k}']['corner'], cues(v['cues'][f'{i}-{k}'])] for k, _ in SHOW[i]]
            f['seq'] = [[w, 3.3] for _, w in SHOW[i]]
        else:
            f['corner'] = parts[0]['corner']; f['cues'] = cues(parts[0])
    if i == 'weighted-dips-a': f['name'] = 'WEIGHTED-DIPS'  # elsewhere the label is the id
    F[app] = f

lines = [f"  '{i}': {json.dumps(f, ensure_ascii=False, separators=(',', ':'))}" for i, f in F.items()]
open(HERE + '/../../js/figlist.js', 'w', encoding='utf8').write(
    "// The exercise figures (v0.69), by move id. Written by claude/figs-src/list.py, never by hand.\n"
    "// d: seconds of video. seq: the tempo bar. cues: [words, x, y, anchor, lit when, shown when] on a 300 x 300 grid.\n"
    "const FIG_LIST = {\n" + ',\n'.join(lines) + "\n};\n")
print(len(F), 'figures')
