"""The little car on the Work page's road, and the pin it stops at.

  blender -b --python blender/road.py             writes src/components/world/road.bin
"""
import math, os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import bpy, bmesh
import kit
from kit import Model, export

kit.FONT = bpy.data.fonts.load(os.path.join(HERE, 'Baloo2-ExtraBold.ttf'))

PAPER, INK, GLASS, TYRE, STEEL = '#f6f5f1', '#1d1b22', '#262833', '#1c1b20', '#b7b9c1'
RED, LAMP = '#ea2a2f', '#ffe9b0'


def squircle(n, count):
    """Points round a rounded square, from -1 to 1 either way."""
    out = []
    for i in range(count):
        a = 2 * math.pi * (i + 0.5) / count
        c, s = math.cos(a), math.sin(a)
        out.append((math.copysign(abs(c) ** (2 / n), c), math.copysign(abs(s) ** (2 / n), s)))
    return out


def skin(model, color, rings, mark=None):
    """A smooth skin over a row of rings. `mark(face centre)` may give a face another colour."""
    bm = bmesh.new()
    loops = [[bm.verts.new(p) for p in ring] for ring in rings]
    for p, q in zip(loops, loops[1:]):
        for j in range(len(p)):
            i = (j + 1) % len(p)
            bm.faces.new((p[j], p[i], q[i], q[j]))
    bm.faces.new(loops[0]); bm.faces.new(loops[-1])
    centres = [f.calc_center_median() for f in bm.faces]
    model.add(bm, color)
    if mark:
        first = len(model.c) - len(centres)
        for i, at in enumerate(centres):
            other = mark(*at)
            if other: model.c[first + i] = kit.rgb(other)


def along(points, x):
    for (a, p), (b, q) in zip(points, points[1:]):
        if x <= b:
            t = min(max((x - a) / (b - a), 0), 1)
            t = t * t * (3 - 2 * t)
            return p + (q - p) * t
    return points[-1][1]


STRIPE = lambda y: 0.055 < abs(y) < 0.17

# ── the car: it drives along +X, 2.1 long ────────────────────────────
car = Model('car')
TOP = [(-1.02, .60), (-.75, .69), (.35, .69), (.75, .635), (1.02, .53)]
WIDE = [(-1.02, .53), (-.6, .575), (.5, .575), (1.02, .51)]
rings = []
for x, s in [(-1.03, .74), (-1.02, .84), (-.99, .915), (-.93, .965), (-.82, .99)] + [(-.7 + i * .14, 1) for i in range(11)] + \
            [(.82, .99), (.93, .965), (.99, .915), (1.02, .84), (1.03, .74)]:
    top, low = along(TOP, x), .17
    mid, half, wide = (top + low) / 2, (top - low) / 2, along(WIDE, x)
    rings.append([(x, y * wide * s, mid + z * half * s) for y, z in squircle(4.2, 56)])
skin(car, PAPER, rings, lambda x, y, z: INK if STRIPE(y) and z > .5 else None)

def deck(back, front, wide, z, n=4.6):
    mid, half = (back + front) / 2, (front - back) / 2
    return [(mid + x * half, y * wide, z) for x, y in squircle(n, 56)]
# Glass all round, then the roof on top and the posts between.
skin(car, GLASS, [deck(-.90, .52, .505, .60), deck(-.875, .45, .495, .70), deck(-.82, .30, .465, .85), deck(-.76, .19, .435, .97)])
skin(car, PAPER, [deck(-.77, .20, .44, .945), deck(-.79, .225, .455, .965), deck(-.79, .225, .455, .99), deck(-.77, .20, .44, 1.025),
                  deck(-.725, .15, .405, 1.048), deck(-.66, .08, .36, 1.056)])
for y in (-1, 1):
    car.box(INK, (.72, .115, .02), (-.29, y * .1125, 1.054), bevel=.007, inked=False)
for y in (-1, 1):
    car.tube(PAPER, [(.425, y * .435, .66), (.30, y * .415, .80), (.125, y * .382, .96)], .032)
    car.tube(PAPER, [(-.195, y * .51, .66), (-.205, y * .478, .81), (-.215, y * .447, .96)], .034)
    car.tube(PAPER, [(-.835, y * .435, .66), (-.79, y * .415, .80), (-.715, y * .385, .96)], .045)
    # Arches, mirrors, handles and lamps.
    for x in (-.62, .62):
        car.rod(INK, .285, .10, (x, y * .535, .25), (90, 0, 0), n=28)
        car.ring(PAPER, .285, .045, (x, y * .575, .25), (90, 0, 0), n=26, arc=.5)
    car.ball(PAPER, .075, (.27, y * .60, .735), scale=(.75, 1, .8))
    car.box(STEEL, (.13, .03, .03), (-.30, y * .582, .55), bevel=.012)
    car.rod(STEEL, .115, .05, (.965, y * .335, .465), (0, 90, 0), n=22, bevel=.015)
    car.ball(LAMP, .092, (.985, y * .335, .465), scale=(.45, 1, 1))
car.box(STEEL, (.10, .98, .095), (1.035, 0, .27), bevel=.042, seg=3)
car.box(STEEL, (.10, 1.02, .095), (-1.035, 0, .285), bevel=.042, seg=3)
car.box(INK, (.03, .42, .15), (-1.03, 0, .435), bevel=.012)
car.words(PAPER, 'TANUSH', .125, (-1.05, 0, .432), (90, 0, -90), deep=.012, fit=.35)
car.box(INK, (.03, .34, .05), (1.03, 0, .42), bevel=.012)
car.rod(STEEL, .035, .12, (-1.06, -.33, .19), (0, 90, 0), n=14)
car.rod(INK, .009, .34, (-.66, .30, 1.18), (0, -22, 0), n=6)
car.ball(RED, .035, (-.725, .30, 1.34), u=12, v=8)

lamps = Model('lamps')
for y in (-1, 1):
    lamps.box(RED, (.06, .14, .15), (-1.012, y * .375, .475), bevel=.028, seg=3)

wheel = Model('wheel')
wheel.rod(TYRE, .235, .17, rot=(90, 0, 0), n=30, bevel=.04)
for y in (-1, 1):
    wheel.rod(STEEL, .135, .03, (0, y * .078, 0), (90, 0, 0), n=22, bevel=.01)
    wheel.box(INK, (.20, .02, .035), (0, y * .093, 0), bevel=.005)
    wheel.box(INK, (.035, .02, .20), (0, y * .093, 0), bevel=.005)

# ── the pin: its point is at nought, and its ball goes on top ────────
needle = Model('needle')
needle.lathe(STEEL, [(0, 0), (.012, .05), (.036, .35), (.040, 1.0), (.040, 1.12)], n=14)
bead = Model('bead')
bead.ball(RED, .30, u=36, v=22)
bead.ball('#ffffff', .07, (-.05, .125, .255), rot=(-26, -11, 0), scale=(1.15, 1.15, .4), u=16, v=10, inked=False)

export(sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else os.path.join(HERE, '..', 'src', 'components', 'world', 'road.bin'))
