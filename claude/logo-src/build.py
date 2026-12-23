"""Draws the FORGE logo: the icons, the shapes in index.html and js/logo.js.

    pip install resvg_py shapely pillow
    python3 claude/logo-src/build.py

The look was locked on December 23, 2026: a glossy raised tile, amber above and
cyan below, with a flat black hammer cut out of the amber and running open into
the black line. Edges facing the light (top left) carry a highlight, the others
a shadow. Units are a 100 x 100 tile.

js/logo.js holds the amber piece's outline at every angle of the swing, so the
raised edge follows the hammer. Never edit it, or the block between the logo
marks in index.html, by hand.
"""
import io, json, math, re
from pathlib import Path
import resvg_py
from PIL import Image
from shapely.affinity import rotate
from shapely.geometry import Point, Polygon, box
from shapely.ops import unary_union

ROOT = Path(__file__).resolve().parents[2]
Q = 32
BLACK = '#0E0F11'
STRIKE = (41.5, 65.1)      # where the hammer lands
PIVOT = (112, -36)         # the swing turns around this point
TOP = 66                   # widest swing, in degrees (the PR screen)
BEVEL, SHADE = 3.6, .6     # width of the raised edge, strength of its shadow

# ---------- shapes
def rounded(r):
    return box(r, r, 100 - r, 100 - r).buffer(r, quad_segs=Q)

def fillet(pts, rs):
    out, n = [], len(pts)
    for i, (p, r) in enumerate(zip(pts, rs)):
        a, b = pts[i - 1], pts[(i + 1) % n]
        u = lambda q: ((q[0] - p[0]) / math.dist(p, q), (q[1] - p[1]) / math.dist(p, q))
        A, B = u(a), u(b)
        h = math.acos(A[0] * B[0] + A[1] * B[1]) / 2
        t = r / math.tan(h)
        s = (p[0] + A[0] * t, p[1] + A[1] * t)
        e = (p[0] + B[0] * t, p[1] + B[1] * t)
        m = (A[0] + B[0], A[1] + B[1])
        l = math.hypot(*m)
        c = (p[0] + m[0] / l * r / math.sin(h), p[1] + m[1] / l * r / math.sin(h))
        a0 = math.atan2(s[1] - c[1], s[0] - c[0])
        d = (math.atan2(e[1] - c[1], e[0] - c[0]) - a0 + math.pi) % (2 * math.pi) - math.pi
        out += [(c[0] + r * math.cos(a0 + d * k / 14), c[1] + r * math.sin(a0 + d * k / 14)) for k in range(15)]
    return out

HEAD = Polygon(fillet([(38, 66.88), (55, 66.88), (55, 35.88), (48.1, 20.88), (44.9, 20.88), (38, 35.88)],
                      [1.5, 2.4, 8, 2.1, 2.1, 8]))
HANDLE = Polygon([(46.5, 40.38), (156.5, 39.38), (156.5, 48.38), (46.5, 47.38)])
HAMMER = rotate(unary_union([HEAD, HANDLE]), -43.5, origin=(38, 66.88))
# The slanted black line, carried on past the tile for icons that fill a square.
line = lambda y0, y1: [(-60, y0 + 55 * .24), (160, y1 - 55 * .24)]
SEAM = Polygon(line(73.2, 46.8) + line(77.2, 50.8)[::-1])
UPPER = Polygon([(-60, -60), (160, -60)] + line(73.2, 46.8)[::-1])
LOWER = Polygon(line(77.2, 50.8) + [(160, 160), (-60, 160)])
opened = lambda g, r: g.buffer(-r, quad_segs=Q).buffer(r, quad_segs=Q)
closed = lambda g, r: g.buffer(r, quad_segs=Q).buffer(-r, quad_segs=Q)

def amber(tile, ang=0):
    raw = tile.intersection(UPPER).difference(rotate(HAMMER, ang, origin=PIVOT))
    tip = rotate(Point(47, 61), ang, origin=PIVOT).buffer(7)
    return opened(closed(raw, .8), 2.2).union(opened(closed(raw, .5), .9).intersection(tip))

def blue(tile):
    return opened(tile.intersection(LOWER), 2.2)

num = lambda v: re.sub(r'\.?0+$', '', f'{v:.2f}').replace('-0.', '-.').lstrip('0') or '0'
def path(g, slack=.012):
    """An outline as a short relative path, within slack units of the shape."""
    out = []
    for p in getattr(g, 'geoms', [g]):
        for ring in [p.exterior, *p.interiors]:
            pts = [(round(x, 2), round(y, 2)) for x, y in ring.simplify(slack).coords][:-1]
            x, y = pts[0]
            s = f'M{num(x)} {num(y)}l'
            for i, (a, b) in enumerate(pts[1:]):
                dx, dy = num(a - x), num(b - y)
                s += ('' if i == 0 or dx[0] == '-' else ' ') + dx + ('' if dy[0] == '-' else ' ') + dy
                x, y = a, b
            out.append(s + 'z')
    return ''.join(out)

# ---------- drawing
OUT = 'M-12-12H112V112H-12z'    # everything around a piece: its shadow and light fall inward

def gradient(i, x1, y1, x2, y2, *stops):
    return (f'<linearGradient id="{i}" gradientUnits="userSpaceOnUse" x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}">'
            + ''.join(f'<stop offset="{o}" stop-color="{c}"' + (f' stop-opacity="{a}"' if a < 1 else '') + '/>' for o, c, a in stops)
            + '</linearGradient>')

def bloom(i, *stops):
    return f'<radialGradient id="{i}">' + ''.join(f'<stop offset="{o}" stop-color="{c}" stop-opacity="{a}"/>' for o, c, a in stops) + '</radialGradient>'

def shared():
    f = lambda i, s: (f'<filter id="{i}" filterUnits="userSpaceOnUse" x="-12" y="-12" width="124" height="124" '
                      f'color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation="{s:.2f}"/></filter>')
    return [
        f('lg-soft', BEVEL * .38), f('lg-fine', BEVEL * .22),
        gradient('lg-amber', 38, 0, 55, 70, (0, '#FFC04A', 1), (.5, '#F5A524', 1), (1, '#EC9112', 1)),
        gradient('lg-blue', 45, 50, 55, 100, (0, '#4AD8F5', 1), (.4, '#22C3E6', 1), (1, '#109FC6', 1)),
        gradient('lg-shine-a', 40, 0, 50, 34, (0, '#fff', .32), (1, '#fff', .12)),
        gradient('lg-shine-b', 46, 60, 51, 80, (0, '#fff', .3), (1, '#fff', .12)),
    ]

SHINE_A = 'M-5-5H105V13C72 17 30 27-5 47z'
SHINE_B = 'M-5 72L105 45V63C70 66 30 75-5 90z'
AT_DEEP = f'translate({num(-BEVEL * .5)} {num(-BEVEL * .75)})'
AT_LIGHT = f'translate({num(BEVEL * .32)} {num(BEVEL * .5)})'

def piece(clip, d, fill, shine, shine_fill, deep, light):
    return [
        f'<clipPath id="{clip}"><path d="{d}"/></clipPath>',
        f'<g clip-path="url(#{clip})"><path d="{d}" fill="url(#{fill})"/><path d="{shine}" fill="url(#{shine_fill})"/>',
        f'<path d="{OUT}{d}" fill="{deep}" fill-rule="evenodd" transform="{AT_DEEP}" filter="url(#lg-soft)" opacity="{SHADE}"/>',
        f'<path d="{OUT}{d}" fill="{light}" fill-rule="evenodd" transform="{AT_LIGHT}" filter="url(#lg-fine)" opacity=".88"/></g>',
    ]

def parts(tile):
    """(black tile and cyan piece, amber piece), as lists of lines."""
    return ([f'<path d="{path(tile)}" fill="{BLACK}"/>',
             *piece('lg-cb', path(blue(tile)), 'lg-blue', SHINE_B, 'lg-shine-b', '#034560', '#DDF9FF')],
            piece('lg-ca', path(amber(tile)), 'lg-amber', SHINE_A, 'lg-shine-a', '#8A3C00', '#FFF0C4'))

def svg(tile, view='0 0 100 100'):
    base, top = parts(tile)
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{view}"><defs>{"".join(shared())}</defs>{"".join(base + top)}</svg>'

def render(s, size):
    big = size * 4 if size < 256 else size * 2
    png = bytes(resvg_py.svg_to_bytes(svg_string=s, width=big, height=big))
    return Image.open(io.BytesIO(png)).convert('RGBA').resize((size, size), Image.LANCZOS)

# ---------- output
def icons():
    logo, wide = svg(rounded(22)), lambda view: svg(box(-9, -9, 109, 109), view)
    render(logo, 192).save(ROOT / 'icon-v4-192.png', optimize=True)
    render(logo, 512).save(ROOT / 'icon-v4-512.png', optimize=True)
    render(logo, 32).save(ROOT / 'favicon-v4-32.png', optimize=True)
    # iPhone rounds the corners itself and paints anything see-through black, so
    # the colors run on into the corners.
    apple = render(wide('0 0 100 100'), 180)
    apple.alpha_composite(render(logo, 180))
    apple.convert('RGB').save(ROOT / 'apple-touch-icon-v4.png', optimize=True)
    # Android cuts its own shape out of this one: no outer edge, colors to the
    # corners, and the logo at 93.75%, the size the opening starts at.
    pad = 100 * (1 / .9375 - 1) / 2
    full = f'{-pad:.4f} {-pad:.4f} {100 + 2 * pad:.4f} {100 + 2 * pad:.4f}'
    render(wide(full), 512).convert('RGB').save(ROOT / 'icon-maskable-v4-512.png', optimize=True)

def page():
    base, top = parts(rounded(22))
    lines = ['<svg class="logo-defs" width="0" height="0" aria-hidden="true" focusable="false">', '  <defs>']
    lines += ['    ' + l for l in shared() + [
        bloom('lg-bloom-a', (0, '#FF8A1E', 1), (.45, '#FF8A1E', .35), (1, '#FF8A1E', 0)),
        bloom('lg-bloom-b', (0, '#FFF3C4', 1), (.45, '#FFF3C4', .35), (1, '#FFF3C4', 0)),
        bloom('lg-bloom-c', (0, '#FFFFFF', 1), (.45, '#FFFFFF', .35), (1, '#FFFFFF', 0))]]
    lines += ['    <g id="lg-base">'] + ['      ' + l for l in base] + ['    </g>']
    lines += ['    <g id="lg-top">'] + ['      ' + l for l in top] + ['    </g>']
    lines += ['  </defs>', '</svg>']
    f = ROOT / 'index.html'
    a, b = '<!-- logo shapes: built by claude/logo-src/build.py -->', '<!-- end of logo shapes -->'
    s = f.read_text()
    i, j = s.index(a) + len(a), s.index(b)
    f.write_text(s[:i] + '\n' + ''.join('  ' + l + '\n' for l in lines) + '  ' + s[j:])

def swing():
    tile = rounded(22)
    # Half degrees where the hammer moves slowly, whole ones where it is fast.
    grid = [i / 2 for i in range(0, 20)] + list(range(10, TOP + 1))
    frames, last = [], None
    for a in grid:
        d = path(amber(tile, a), .012 if a == 0 else .025)   # 0 is the logo itself
        if d != last:
            frames.append([a, d])
        last = d
    seam = path(tile.intersection(SEAM))
    js = ('// GENERATED by claude/logo-src/build.py. Do not edit by hand.\n'
          '// The FORGE logo in motion: [swing in degrees, outline of the amber piece].\n'
          '// js/app.js (FORGE FX) plays it.\n'
          'const FORGE_LOGO = {\n'
          f"  out: '{OUT}',\n  seam: '{seam}',\n  strike: {json.dumps(STRIKE)},\n"
          f"  shine: '{SHINE_A}',\n  deep: '{AT_DEEP}',\n  light: '{AT_LIGHT}',\n  shade: {SHADE},\n"
          '  frames: [\n' + ',\n'.join(f"    [{num(a)}, '{d}']" for a, d in frames) + '\n  ]\n};\n')
    (ROOT / 'js' / 'logo.js').write_text(js)
    print(len(frames), 'frames, last at', frames[-1][0], 'degrees,', len(js) // 1024, 'KB')

if __name__ == '__main__':
    icons(); page(); swing()
