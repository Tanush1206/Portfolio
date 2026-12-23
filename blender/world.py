"""Everything on the landing page's little planet.

  blender -b --python blender/world.py            writes src/components/world/world.bin
"""
import math, os, random, sys
import bpy
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import kit
from kit import Model, export

HERE = os.path.dirname(os.path.abspath(__file__))
bpy.ops.wm.read_factory_settings(use_empty=True)
kit.FONT = bpy.data.fonts.load(os.path.join(HERE, 'Baloo2-ExtraBold.ttf'))

INK, CREAM, WHITE = '#26242e', '#fff3dc', '#fffdf6'
GREEN, GREEN2, YELLOW, YELLOW2 = '#17a35b', '#0e7d47', '#ffc928', '#f5a800'
TEAL, TEAL2, SKIN, SKIN2, HAIR, HAIR2 = '#2c8792', '#1f6671', '#f0b084', '#e8977a', '#402a20', '#5a3a2a'
RED, PINK, ORANGE, SAND, SAND2 = '#e8452f', '#ff7fa5', '#ff8a34', '#f4bd86', '#dd9a62'
STEEL, STEEL2, GLASS, WOOD = '#c5cad6', '#8a90a3', '#8fdcff', '#9a5b33'
LEAF, LEAF2, LEAF3 = '#3fae52', '#2c8f49', '#7ccf4d'
MOON, MOON2, VIOLET, MINT = '#d9d4ef', '#a9a2cf', '#8b6bff', '#6ff2d0'
rnd = random.Random(7)

# ── The motorbike ────────────────────────────────────────────────────────
LEATHER, REAR, FRONT, AXLE = '#7a3f24', -.92, 1.2, .44
a = Model('bike')
# Frame, and what the back wheel hangs from.
a.tube(INK, [(.78, 0, 1.12), (.62, 0, .62), (.5, 0, .26), (-.2, 0, .23), (-.3, 0, .42)], .04)
a.tube(INK, [(.76, 0, 1.1), (.16, 0, .92), (-.34, 0, .84), (-1.0, 0, .9)], .04)
for y in (-.15, .15):
    a.tube(INK, [(-.26, y, .42), (REAR, y, AXLE)], .038)
    a.tube(INK, [(-.28, y * .7, .42), (-.46, y, .88)], .03)
    a.tube(STEEL, [(-.88, y * 1.2, .48), (-.66, y * 1.2, .94)], .026)
    a.tube(INK, [(-.84, y * 1.2, .57), (-.71, y * 1.2, .84)], .05)
    # Fork: bright legs, rubber gaiters, and the lamp held between them.
    a.tube(STEEL, [(FRONT, y, AXLE), (1.06, y, .74)], .046)
    a.tube(INK, [(1.07, y, .72), (.95, y, .98)], .056)
    a.tube(STEEL, [(.95, y, .98), (.81, y, 1.28)], .034)
a.box(INK, (.12, .4, .06), (.82, 0, 1.25), (0, 22, 0), bevel=.02)
a.rod(RED, .2, .18, (1.02, 0, 1.13), (0, 86, 0), n=22, bevel=.05)
a.ring(STEEL, .185, .03, (1.11, 0, 1.125), (0, 86, 0), n=24)
a.ball('#fff6c4', .17, (1.11, 0, 1.125), scale=(.45, 1, 1), u=18)
# Mudguards: a hoop of pipe, pressed wide.
a.ring(RED, .52, .034, (REAR, 0, AXLE), (90, -28, 0), arc=.45, scale=(1, 1, 3.6))
a.ring(RED, .52, .034, (FRONT, 0, AXLE), (90, -38, 0), arc=.36, scale=(1, 1, 3.2))
# Tank, with a cream panel for the knee.
a.slab(RED, [(.22, .98), (.3, 1.2), (.44, 1.28), (.66, 1.26), (.8, 1.14), (.82, 1.0), (.72, .93), (.3, .91)], -.21, .21, bevel=.09, seg=4)
for y in (-.2, .2): a.ball(CREAM, .2, (.54, y, 1.08), scale=(1.05, .16, .52), u=20, v=12)
a.rod(STEEL, .055, .04, (.56, 0, 1.29), n=14, bevel=.012)
# Engine: one big barrel, all fins.
a.rod(STEEL, .21, .34, (.24, 0, .45), (90, 0, 0), n=22, bevel=.04)
a.rod(STEEL2, .12, .4, (.24, 0, .45), (90, 0, 0), n=18, bevel=.02)
a.box(STEEL, (.42, .3, .22), (-.04, 0, .45), bevel=.07, seg=3)
a.box(STEEL2, (.2, .2, .32), (.37, 0, .74), (0, 10, 0), bevel=.02)
for i in range(5): a.box(STEEL, (.29, .32, .03), (.345 + .0095 * i, 0, .63 + .054 * i), (0, 10, 0), bevel=.012)
a.rod(INK, .035, .78, (.26, 0, .38), (90, 0, 0), n=10, bevel=.01)
# Exhaust, down the side that is seen.
a.tube(STEEL, [(.48, -.1, .8), (.62, -.2, .7), (.62, -.25, .44), (.46, -.26, .25), (.1, -.26, .2), (-.36, -.26, .22)], .046)
a.tube(STEEL, [(-.34, -.26, .22), (-.5, -.26, .235), (-1.24, -.26, .3)], .066, n=14, r2=.088)
a.ball(INK, .06, (-1.32, -.26, .307), scale=(.5, 1, 1), u=12, v=8)
# Leg guard.
for s in (-1, 1):
    a.tube(STEEL, [(.7, .05 * s, .86), (.76, .3 * s, .86), (.78, .42 * s, .74), (.74, .42 * s, .5), (.66, .3 * s, .36), (.54, .05 * s, .3)], .028)
# Seats, the rack, and what he has packed.
a.box(LEATHER, (.5, .42, .13), (-.05, 0, .87), (0, 4, 0), bevel=.055, seg=3)
a.box(LEATHER, (.44, .4, .13), (-.64, 0, .97), bevel=.055, seg=3)
a.tube(STEEL, [(-.84, -.17, .95), (-1.3, -.17, .97), (-1.3, .17, .97), (-.84, .17, .95)], .024)
a.rod('#39405c', .135, .56, (-1.1, 0, 1.12), (90, 0, 0), n=18, bevel=.03)
for y in (-.16, .16): a.ring(LEATHER, .138, .016, (-1.1, y, 1.12), (90, 0, 0), n=18, m=6)
for s in (-1, 1):
    a.box(LEATHER, (.56, .15, .32), (-.64, .27 * s, .74), bevel=.05, seg=3)
    a.box('#93512f', (.57, .16, .13), (-.64, .275 * s, .86), bevel=.045, seg=3)
a.words(CREAM, 'TANUSH', .2, (-.64, -.355, .71), fit=.44, deep=.03)
# Bars that come back to meet him, and a mirror on each.
a.tube(INK, [(.6, -.42, 1.22), (.72, -.32, 1.24), (.84, -.12, 1.3), (.84, .12, 1.3), (.72, .32, 1.24), (.6, .42, 1.22)], .026, n=8)
for s in (-1, 1):
    a.tube(INK, [(.74, .3 * s, 1.25), (.8, .42 * s, 1.52)], .014, n=6)
    a.ball(INK, .1, (.8, .43 * s, 1.58), scale=(.35, 1, .8), u=14, v=8)
    a.ball(ORANGE, .055, (.98, .27 * s, 1.0), u=12, v=8)
    a.ball(ORANGE, .05, (-1.36, .2 * s, .86), u=12, v=8)
a.box(CREAM, (.04, .36, .17), (-1.42, 0, .7), (0, -10, 0), bevel=.02)
a.ball(RED, .07, (-1.4, 0, .86), scale=(.6, 1.2, .9), u=12, v=8)
# A pennant on a whip of an aerial.
a.tube(INK, [(-1.3, .14, .97), (-1.36, .14, 1.5), (-1.44, .14, 2.02)], .012, n=6)
a.slab(ORANGE, [(-1.36, 1.72), (-1.42, 2.0), (-1.86, 1.8)], .13, .15, bevel=.006)

w = Model('wheel')
w.ring(INK, .345, .095, rot=(90, 0, 0), n=32, m=10)
w.ring(STEEL, .25, .03, rot=(90, 0, 0), n=28, m=8, scale=(1, 1, 1.8))
for i in range(6): w.rod(STEEL, .012, .5, rot=(0, 15 + 30 * i, 0), n=6)
w.rod(STEEL2, .075, .2, rot=(90, 0, 0), n=16, bevel=.02)
w.rod(RED, .035, .24, rot=(90, 0, 0), n=10, bevel=.01)

n = Model('charm')  # lemon and chillies on a thread, for luck
n.tube(INK, [(0, 0, 0), (0, 0, -.3)], .008, n=5)
for i in range(4):
    n.tube(LEAF, [(-.055 + .03 * i, 0, -.07 - .03 * (i % 2)), (-.06 + .035 * i, -.02, -.14), (-.075 + .05 * i, -.01, -.2)], .016, n=6, r2=.004)
n.ball('#ffe14d', .058, (0, 0, -.32), scale=(1, 1, 1.15), u=12, v=8)

# ── Him ──────────────────────────────────────────────────────────────────
d = Model('driver')
d.lathe(TEAL, [(0, .0), (.27, .02), (.31, .16), (.3, .38), (.22, .56), (.13, .62), (0, .63)], (.02, 0, .86), (0, 6, 0), scale=(.86, 1.05, 1))
d.ring(TEAL2, .135, .05, (.1, 0, 1.48), (0, 12, 0), n=18)
d.tube(STEEL, [(.29, 0, 1.0), (.315, 0, 1.2), (.24, 0, 1.4)], .012, n=5)
for s in (-1, 1):
    d.tube(TEAL, [(.06, .28 * s, 1.36), (.26, .42 * s, 1.17), (.54, .38 * s, 1.21)], .085, n=10, r2=.07)
    d.ball(SKIN, .078, (.62, .38 * s, 1.23), u=12, v=8)
    d.tube('#39405c', [(.04, .16 * s, .95), (.44, .3 * s, .9), (.27, .33 * s, .52)], .11, n=10, r2=.085)
    d.box(WHITE, (.28, .14, .11), (.33, .34 * s, .46), bevel=.04, seg=3)
    d.box(RED, (.29, .145, .035), (.33, .34 * s, .41), bevel=.015)

h = Model('head')  # looks down X; turns about its neck
h.rod(SKIN2, .11, .2, (0, 0, .03), n=14)
h.ball(SKIN, .36, (0, 0, .38), scale=(.95, .92, 1.06), u=28, v=18)
h.ball(HAIR, .36, (-.005, 0, .28), scale=(1.0, .98, .92), u=30, v=20, keep=lambda x, y, z: z < .12 - max(0, x) * .42 and x > -.35)
h.ball(SKIN, .19, (.24, 0, .37), scale=(.78, 1.25, .72), u=20, v=12)
# A grin: half a disc, flat side up, teeth along the top, corners pulled up.
h.ball('#8f2f33', .105, (.35, 0, .235), scale=(.3, 1.05, .8), u=20, v=12, keep=lambda x, y, z: z < .05, inked=False)
h.ball(WHITE, .1, (.354, 0, .236), scale=(.3, 1.0, .32), u=20, v=10, keep=lambda x, y, z: z < .05, inked=False)
h.ball(PINK, .05, (.352, 0, .175), scale=(.4, 1.1, .5), u=12, v=8, inked=False)
for s in (-1, 1): h.ball(SKIN2, .055, (.29, .175 * s, .335), scale=(.5, 1, .8), u=12, v=8, inked=False)
for s in (-1, 1):
    h.tube(HAIR, [(.392, .01 * s, .292), (.378, .075 * s, .296), (.335, .145 * s, .268)], .03, n=8, r2=.02)
    h.tube(HAIR, [(.35, .06 * s, .605), (.325, .13 * s, .625), (.265, .205 * s, .575)], .032, n=8, r2=.022)
    h.ball(SKIN, .085, (-.02, .335 * s, .36), scale=(.75, .5, 1.1), u=14, v=10)
    h.ball(SKIN2, .05, (.005, .372 * s, .36), scale=(.6, .3, 1), u=10, v=8)
    h.ring(STEEL, .034, .011, (.0, .375 * s, .255), (90, 0, 0), n=14, m=6)
h.ball(SKIN2, .066, (.385, 0, .365), scale=(.85, 1.0, .85), u=14, v=10)
# Curls.
h.ball(HAIR, .36, (-.05, 0, .46), scale=(.98, 1.02, .92), u=24, v=16, keep=lambda x, y, z: z > .1 - x * .1 or x < -.3)
for i in range(58):
    t = rnd.uniform(0, math.tau); up = rnd.uniform(.12, 1.0)
    x, y, z = math.cos(t) * math.sqrt(1 - up * up), math.sin(t) * math.sqrt(1 - up * up), up
    if x > .55 and z < .62: continue
    if abs(y) > .8 and z < .2 and x > -.1: continue
    r = rnd.uniform(.075, .115)
    h.ball(HAIR if i % 3 else HAIR2, r, (-.045 + x * .355, y * .365, .47 + z * .345), scale=(1, 1, .85), rot=(rnd.uniform(0, 90), 0, t * 57), u=10, v=7)
for i, (y, z, r) in enumerate(((-.17, .74, .09), (-.06, .79, .1), (.07, .78, .105), (.18, .73, .085), (.0, .86, .09))):
    h.ball(HAIR2 if i % 2 else HAIR, r, (.25, y, z), scale=(.9, 1.1, .8), u=12, v=8)

e = Model('eyes')
p = Model('pupils')
l = Model('lids')
for s in (-1, 1):
    e.ball(WHITE, .083, (.318, .12 * s, .455), scale=(.5, .95, 1.08), u=16, v=12)
    p.ball('#5a2f1a', .044, (.35, .12 * s, .455), scale=(.42, 1, 1.05), u=14, v=10)
    p.ball(INK, .027, (.362, .12 * s, .455), scale=(.4, 1, 1), u=10, v=8)
    p.ball(WHITE, .012, (.37, .12 * s - .014, .472), u=8, v=6)
    l.ball(SKIN, .092, (.318, .12 * s, .455), scale=(.56, 1, 1.08), u=14, v=10)

# ── His passenger ────────────────────────────────────────────────────────
r = Model('robot')
r.box('#eef1fa', (.42, .5, .44), (0, 0, .25), bevel=.1, seg=3)
r.box(INK, (.04, .3, .2), (.21, 0, .27), bevel=.03)
for i, c in enumerate((MINT, YELLOW, PINK)): r.ball(c, .03, (.235, -.09 + .09 * i, .27), u=8, v=6)
r.box('#eef1fa', (.46, .6, .42), (.02, 0, .74), bevel=.13, seg=4)
r.box(INK, (.06, .48, .28), (.245, 0, .74), bevel=.08, seg=3)
for s in (-1, 1):
    r.ring(MINT, .055, .018, (.285, .11 * s, .76), (0, 90, 0), n=14, m=6, arc=.5)
    r.rod(STEEL2, .07, .07, (.02, .32 * s, .74), (90, 0, 0), n=14, bevel=.015)
    r.tube('#eef1fa', [(.16, .16 * s, .06), (.38, .16 * s, .02), (.44, .16 * s, -.16)], .06, n=8)
r.tube(STEEL2, [(0, 0, .94), (0, 0, 1.08)], .016, n=6)
r.ball(RED, .05, (0, 0, 1.12), u=12, v=8)
r.tube(STEEL, [(0, .26, .36), (.14, .36, .2), (.24, .3, .14)], .045, n=8)
m = Model('wave')  # his waving arm, from the shoulder
m.tube(STEEL, [(0, 0, 0), (.06, -.18, .06), (.08, -.28, .28)], .045, n=8)
m.ball('#eef1fa', .085, (.08, -.29, .34), u=12, v=8)
for i in range(3): m.tube('#eef1fa', [(.08, -.29, .36), (.08, -.37 + .08 * i, .47)], .028, n=6)

# ── What the bike grows on the Moon ──────────────────────────────────────
j = Model('jets')
for y in (-.5, .5):
    j.lathe(WHITE, [(0, .62), (.1, .52), (.19, .3), (.21, 0), (.17, -.34), (0, -.36)], (-.72, y, .34), (0, 90, 0), n=18)
    j.lathe(RED, [(0, .64), (.105, .53), (.15, .42), (.0, .42)], (-.72, y, .34), (0, 90, 0), n=18)
    j.lathe(STEEL2, [(.12, -.32), (.19, -.5), (.15, -.5), (.0, -.34)], (-.72, y, .34), (0, 90, 0), n=16)
    for t in (0, 120, 240):
        j.box(RED, (.26, .035, .2), (-.98, y + math.sin(math.radians(t)) * .2, .34 + math.cos(math.radians(t)) * .2), (-t, 0, 0), bevel=.02)
j.rod(STEEL2, .02, .34, (-1.12, -.1, 1.38), n=8)
j.lathe(WHITE, [(0, 0), (.14, .03), (.27, .13), (.25, .14), (.12, .06), (0, .04)], (-1.12, -.1, 1.52), (0, 35, 0), n=18)
j.ball(RED, .035, (-.99, -.1, 1.68), u=8, v=6)
for x in (FRONT, REAR): j.ring(MINT, .27, .05, (x, 0, .0), n=24, m=8)
fl = Model('flame')
fl.lathe(ORANGE, [(0, 0), (.13, -.06), (.12, -.2), (0, -.62)], rot=(0, 90, 0), n=12)
fl.lathe('#fff2a8', [(0, .02), (.075, -.05), (.07, -.15), (0, -.4)], rot=(0, 90, 0), n=10)

# ── Creatures ────────────────────────────────────────────────────────────
c = Model('cow')
c.ball(WHITE, .5, (0, 0, .85), scale=(1.25, .78, .86), u=22, v=14)
for x, y, z, s in ((-.2, -.36, .98, .2), (.28, -.33, .78, .15), (-.42, -.2, 1.12, .15), (.1, -.3, 1.14, .1)):
    c.ball('#6b4636', s, (x, y, z), scale=(1.2, .35, 1), u=12, v=8)
for x in (-.36, .34):
    for y in (-.2, .2):
        c.rod(WHITE, .09, .5, (x, y, .28), n=12)
        c.rod('#4a3a3a', .1, .1, (x, y, .05), n=12, bevel=.02)
c.ball(PINK, .16, (-.18, 0, .44), scale=(1.2, 1, .7), u=12, v=8)
c.ball(WHITE, .14, (.42, 0, 1.24), scale=(.8, .8, 1.1), u=12, v=8)
ch = Model('cowhead')  # faces X, from the neck
ch.ball(WHITE, .25, (.1, 0, .12), scale=(1.05, .88, 1), u=18, v=12)
ch.ball(PINK, .17, (.32, 0, .02), scale=(.85, 1.1, .8), u=16, v=10)
for s in (-1, 1):
    ch.ball(INK, .022, (.455, .06 * s, .05), u=8, v=6)
    ch.ball(WHITE, .065, (.27, .11 * s, .2), scale=(.6, 1, 1.1), u=12, v=8)
    ch.ball(INK, .036, (.305, .11 * s, .195), scale=(.5, 1, 1), u=10, v=8)
    ch.ball('#6b4636', .1, (.02, .27 * s, .16), scale=(.55, 1.2, .5), u=10, v=8)
    ch.tube(CREAM, [(.04, .12 * s, .33), (.05, .2 * s, .42), (.1, .19 * s, .54)], .035, n=8, r2=.008)
ch.ball('#6b4636', .1, (.2, 0, .3), scale=(.7, .9, .7), u=10, v=8)
for i in range(7):
    t = math.pi * (i / 6)
    ch.ball((ORANGE, YELLOW)[i % 2], .055, (-.02 + .05 * math.sin(t), math.cos(t) * .24, -.06 - math.sin(t) * .14), u=8, v=6)

al = Model('alien')
al.lathe('#8be36a', [(0, 0), (.2, .03), (.24, .2), (.17, .46), (.1, .54), (0, .55)], n=16)
al.ball('#8be36a', .3, (0, 0, .78), scale=(1, 1.2, .86), u=20, v=12)
al.ball(WHITE, .15, (.2, 0, .82), scale=(.7, 1, 1), u=16, v=10)
al.ball(INK, .075, (.29, 0, .82), scale=(.5, 1, 1), u=12, v=8)
al.tube('#4a8a3a', [(.27, -.08, .62), (.3, 0, .6), (.27, .08, .62)], .015, n=6)
for s in (-1, 1):
    al.tube('#8be36a', [(0, .1 * s, 1.0), (0, .2 * s, 1.22)], .022, n=6)
    al.ball(PINK, .055, (0, .21 * s, 1.26), u=10, v=8)
    al.tube('#8be36a', [(.05, .18 * s, .4), (.16, .3 * s, .36), (.28, .16 * s, .44)], .045, n=8)
al.lathe('#d98a4e', [(0, 0), (.055, 0), (.085, .15), (.07, .15), (0, .12)], (.34, 0, .38), n=12)

# ── Delhi ────────────────────────────────────────────────────────────────
def board(name, text):
    """A yellow station name-board: black on yellow, two posts."""
    b = Model(name)
    wide = max(1.8, len(text) * .29 + .5)
    for s in (-1, 1): b.box(INK, (.11, .11, 1.1), (s * (wide / 2 - .24), 0, .5), bevel=.02)
    b.box(INK, (wide + .1, .13, .82), (0, 0, 1.28), bevel=.07, seg=3)
    b.box(YELLOW, (wide, .17, .72), (0, 0, 1.28), bevel=.05, seg=3)
    b.words(INK, text, .66, (0, -.1, 1.28), fit=wide - .24, deep=.05)
for k, t in (('b_work', 'WORK'), ('b_skills', 'SKILLS'), ('b_certs', 'CERTIFICATES'), ('b_about', 'ABOUT'), ('b_exp', 'EXPERIENCE'), ('b_contact', 'CONTACT')): board(k, t)

g = Model('d_work')  # a garage with a puzzle cube on the roof
g.box('#ff9d5c', (3.2, 1.9, 1.9), (0, 0, .95), bevel=.08)
g.box('#c95f2b', (3.4, 2.1, .2), (0, 0, 1.95), bevel=.05)
g.box(INK, (1.7, .1, 1.35), (-.5, -.94, .72), bevel=.04)
for i in range(6): g.box(STEEL, (1.56, .1, .17), (-.5, -.98, .24 + i * .2), bevel=.03)
g.box(GLASS, (.62, .1, .6), (.98, -.94, 1.15), bevel=.04)
g.box(CREAM, (.74, .08, .72), (.98, -.92, 1.15), bevel=.03)
for i, x in enumerate((-1.45, 1.36)):
    for z in (0, .22, .44): g.ring(INK, .24, .1, (x, -1.2, .1 + z), n=16, m=8)
cols = (RED, YELLOW, '#2f7de1', WHITE, GREEN, ORANGE)
for x in range(3):
    for y in range(3):
        for z in range(3):
            if 1 in (x, y, z) and (x, y, z) == (1, 1, 1): continue
            g.box(INK, (.4, .4, .4), (-.41 + x * .41 + .2, -.41 + y * .41, 2.3 + z * .41), bevel=.05)
for u in range(3):
    for v in range(3):
        g.box(cols[rnd.randrange(6)], (.31, .04, .31), (-.21 + u * .41, -.62, 2.3 + v * .41), bevel=.03)
        g.box(cols[rnd.randrange(6)], (.31, .31, .04), (-.21 + u * .41, -.41 + v * .41, 3.33), bevel=.03)
        g.box(cols[rnd.randrange(6)], (.04, .31, .31), (.82, -.41 + u * .41, 2.3 + v * .41), bevel=.03)
        g.box(cols[rnd.randrange(6)], (.04, .31, .31), (-.42, -.41 + u * .41, 2.3 + v * .41), bevel=.03)

s_ = Model('d_skills')  # a chai stall
s_.box(TEAL, (2.5, 1.1, .95), (0, 0, .48), bevel=.06)
s_.box(CREAM, (2.7, 1.3, .12), (0, 0, 1.0), bevel=.04)
for i in range(5): s_.box((RED, WHITE)[i % 2], (.44, .05, .6), (-.92 + i * .46, -.57, .45), bevel=.02)
for x in (-1.2, 1.2):
    for y in (-.5, .5): s_.rod(WOOD, .05, 1.5, (x, y, 1.75), n=10)
for i in range(8):
    s_.slab((RED, WHITE)[i % 2], [(0, 0), (.4, 0), (.4, .07), (0, .07)], -.95, .75, bevel=.015, at=(-1.6 + i * .4, 0, 2.42), rot=(10, 0, 0))
    s_.rod((RED, WHITE)[i % 2], .2, .06, (-1.4 + i * .4, -.94, 2.24), (90, 0, 0), n=16)
s_.lathe(STEEL, [(0, 0), (.3, 0), (.34, .18), (.26, .4), (.12, .46), (.05, .5), (0, .52)], (-.55, 0, 1.08), n=20)
s_.tube(STEEL, [(-.28, 0, 1.24), (-.08, 0, 1.36), (-.02, 0, 1.52)], .05, n=8, r2=.03)
s_.ring(STEEL2, .2, .025, (-.55, 0, 1.52), (90, 0, 0), n=16, m=6, arc=.5)
for i in range(4): s_.lathe('#d98a4e', [(0, 0), (.06, 0), (.09, .17), (.075, .17), (0, .13)], (.18 + i * .23, -.3, 1.07), n=12)
for i, k in enumerate((PINK, YELLOW, MINT)): 
    s_.rod(GLASS, .12, .34, (.32 + i * .3, .28, 1.24), n=14, bevel=.02); s_.rod(k, .13, .07, (.32 + i * .3, .28, 1.44), n=14, bevel=.02)

i_ = Model('d_certs')  # India Gate
i_.box(SAND2, (4.2, 1.7, .22), (0, 0, .11), bevel=.04)
for sx in (-1, 1):
    i_.box(SAND, (1.15, 1.25, 2.5), (sx * 1.18, 0, 1.4), bevel=.05)
    i_.box(SAND2, (1.27, 1.37, .16), (sx * 1.18, 0, .42), bevel=.04)
    i_.box(SAND2, (1.25, 1.35, .14), (sx * 1.18, 0, 2.05), bevel=.04)
    i_.slab('#a8683d', [(-.2, .5), (.2, .5), (.2, 1.4)] + [(.2 * math.cos(t), 1.4 + .2 * math.sin(t)) for t in (math.pi * k / 8 for k in range(1, 8))] + [(-.2, 1.4)], -.66, .66, bevel=0, at=(sx * 1.18, 0, 0))
arch = [(-.62, 2.0)] + [(-.62 * math.cos(math.pi * k / 14), 2.0 + .62 * math.sin(math.pi * k / 14)) for k in range(1, 14)] + [(.62, 2.0)]
i_.slab(SAND, arch + [(.66, 2.0), (.66, 2.72), (-.66, 2.72), (-.66, 2.0)], -.62, .62, bevel=0)
i_.box(SAND, (3.5, 1.25, .5), (0, 0, 2.9), bevel=.05)
i_.box(SAND2, (3.8, 1.5, .18), (0, 0, 3.2), bevel=.05)
i_.box(SAND, (2.9, 1.15, .34), (0, 0, 3.44), bevel=.05)
i_.box(SAND2, (2.3, .95, .22), (0, 0, 3.7), bevel=.05)
i_.box(SAND, (1.3, .7, .16), (0, 0, 3.88), bevel=.04)
i_.words('#a8683d', 'INDIA', .42, (0, -.64, 2.92), deep=.05)

b_ = Model('d_about')  # home, with a tank on the roof
b_.box('#ff8fb1', (2.5, 1.9, 1.7), (0, 0, .85), bevel=.07)
b_.box('#ffd9a0', (2.1, 1.7, 1.4), (-.2, .1, 2.35), bevel=.07)
b_.box(WHITE, (2.7, 2.1, .14), (0, 0, 1.72), bevel=.04)
b_.box(WHITE, (2.3, 1.9, .14), (-.2, .1, 3.08), bevel=.04)
b_.box('#7b3f98', (.62, .1, 1.15), (-.62, -.94, .6), bevel=.04); b_.ball(YELLOW, .045, (-.42, -1.02, .6), u=8, v=6)
for x, z, y in ((.55, 1.0, -.94), (-.75, 2.45, -.74), (.3, 2.45, -.74)):
    b_.box(WHITE, (.72, .1, .68), (x, y, z), bevel=.03); b_.box(GLASS, (.56, .14, .52), (x, y, z), bevel=.03)
    b_.box(WHITE, (.05, .17, .54), (x, y, z), bevel=0); b_.box(WHITE, (.56, .17, .05), (x, y, z), bevel=0)
    b_.box((GREEN2, RED, TEAL)[int(x * 3) % 3], (.8, .22, .09), (x, y - .08, z + .4), (18, 0, 0), bevel=.02)
b_.rod(INK, .34, .5, (-.75, .2, 3.45), n=20, bevel=.05); b_.rod(INK, .2, .1, (-.75, .2, 3.75), n=16, bevel=.03)
b_.rod(STEEL2, .025, .9, (.5, .2, 3.55), n=8)
for z in (0, .14, .28): b_.box(STEEL2, (.6 - z, .03, .03), (.5, .2, 3.72 + z), bevel=0)
b_.tube(INK, [(1.15, -.7, 1.8), (1.15, -.7, 2.3)], .025, n=6)
for i, k in enumerate((RED, TEAL, YELLOW)): b_.box(k, (.02, .3, .34), (1.1, -.5 + i * .36, 2.1), bevel=.01)

o = Model('d_exp')  # an office tower
o.box('#5b7cff', (1.7, 1.6, 4.0), (0, 0, 2.0), bevel=.1)
o.box('#3b55c9', (1.9, 1.8, .24), (0, 0, .12), bevel=.05)
for z in range(6):
    for x in range(3):
        o.box(('#ffe9a8', GLASS)[(x * 2 + z * 3) % 5 > 1], (.38, .1, .38), (-.5 + x * .5, -.8, .95 + z * .52), bevel=.03)
        o.box((GLASS, '#ffe9a8')[(x + z * 2) % 4 > 2], (.1, .38, .38), (-.85, -.5 + x * .5, .95 + z * .52), bevel=.03)
o.box(WHITE, (1.3, .1, .5), (0, -.84, .4), bevel=.04)
o.box('#3b55c9', (1.85, 1.75, .18), (0, 0, 4.05), bevel=.05)
o.rod(STEEL2, .5, .1, (0, 0, 4.2), n=20, bevel=.02)
o.words(WHITE, 'H', .6, (0, 0, 4.27), rot=(0, 0, 0))
o.rod(RED, .03, .8, (.66, .5, 4.5), n=8); o.ball(RED, .07, (.66, .5, 4.95), u=10, v=8)

q = Model('d_contact')  # the round red post box, far too big
q.lathe(RED, [(0, 0), (.78, 0), (.78, .2), (.66, .26), (.66, 2.2), (.8, 2.26), (.82, 2.42), (.6, 2.7), (.25, 2.86), (0, 2.9)], n=28)
q.lathe(INK, [(0, -.02), (.82, -.02), (.82, .12), (0, .12)], n=28)
q.box(INK, (.72, .12, .14), (0, -.64, 1.85), bevel=.04)
q.box('#b52c1c', (.86, .1, .1), (0, -.68, 1.98), bevel=.03)
q.box(CREAM, (.62, .1, .5), (0, -.63, 1.1), bevel=.03); q.words(RED, 'POST', .24, (0, -.7, 1.11), fit=.5, deep=.04)
q.box(WHITE, (.8, .06, .52), (.1, -.86, 1.98), (-24, 8, 10), bevel=.02)
q.slab('#ff7a66', [(-.4, .26), (.4, .26), (0, -.06)], -.03, .03, bevel=0, at=(.1, -.9, 1.98), rot=(-24, 8, 10))

qm = Model('d_minar')  # Qutub Minar
flute = lambda t: 1 + .07 * abs(math.sin(t * 7))
z0, r0 = 0, .62
for k, (hh, c1) in enumerate(((1.7, '#d9704a'), (1.2, '#e58a5e'), (.95, '#d9704a'), (.75, SAND), (.6, '#d9704a'))):
    r1 = r0 - hh * .085
    qm.lathe(c1, [(0, z0), (r0, z0), (r1, z0 + hh), (0, z0 + hh)], n=28, wave=flute)
    qm.lathe(SAND, [(0, z0 + hh - .08), (r1 + .02, z0 + hh - .08), (r1 + .14, z0 + hh + .02), (r1 + .14, z0 + hh + .1), (0, z0 + hh + .1)], n=24)
    z0 += hh + .06; r0 = r1 - .04
qm.lathe(SAND, [(0, z0), (r0, z0), (r0 * .7, z0 + .2), (0, z0 + .32)], n=18)

lt = Model('d_lotus')  # Lotus Temple
for ring, (cnt, rad, lean, sz) in enumerate(((9, 1.35, 52, 1.15), (9, .95, 28, 1.45), (9, .5, 9, 1.75))):
    for k in range(cnt):
        t = 360 / cnt * (k + ring * .5)
        pt = lambda x, y, z, s=sz: (x, y * (1 - max(0, z) ** 2.2 * .98) * .62, z)
        bm_at = (math.cos(math.radians(t)) * rad, math.sin(math.radians(t)) * rad, .15)
        lt.ball((WHITE, '#eef0ff', '#f7ecff')[ring], .62, bm_at, (0, lean, t), scale=(.3, .82, sz), u=14, v=10)
lt.lathe('#7fd0ff', [(0, 0), (2.5, 0), (2.5, .1), (0, .1)], n=27)

def palm(name, trunk, tops, blob):
    t = Model(name)
    t.tube(WOOD, trunk, .13, n=9, r2=.08)
    for (x, y, z, r_), k in zip(tops, blob): t.rock(k, r_, (x, y, z), (1, 1, .86), seed=int(x * 100 + z * 10), rough=.07, sub=3)
palm('d_tree', [(0, 0, 0), (.05, 0, .6), (0, 0, 1.1)], [(0, 0, 1.75, .8), (.5, -.15, 1.45, .5), (-.5, -.1, 1.5, .52), (.1, -.4, 2.2, .42)], (LEAF, LEAF2, LEAF3, LEAF3))
palm('d_gulmohar', [(0, 0, 0), (-.1, 0, .7), (.1, 0, 1.2)], [(0, 0, 1.8, .75), (.65, 0, 1.6, .5), (-.65, 0, 1.65, .5), (.2, -.35, 2.15, .4)], ('#ff5a3c', '#ff7a3c', '#e8452f', '#ff9a4a'))
ash = Model('d_ashoka')
ash.rod(WOOD, .1, .5, (0, 0, .25), n=8)
ash.lathe(LEAF2, [(0, .4), (.36, .5), (.46, 1.0), (.4, 1.7), (.26, 2.5), (.1, 3.1), (0, 3.25)], n=14, wave=lambda t: 1 + .1 * math.sin(t * 5))
bu = Model('d_bush')
for x, r_, k in ((0, .36, LEAF2), (.36, .27, LEAF), (-.34, .28, LEAF3)): bu.rock(k, r_, (x, 0, .16), (1, 1, .85), seed=int(x * 50), rough=.08)
for x, y, z in ((.1, -.3, .3), (-.3, -.24, .28), (.4, -.22, .26)): bu.ball(PINK, .06, (x, y, z), u=8, v=6)
la = Model('d_lamp')
la.rod(INK, .06, 2.5, (0, 0, 1.25), n=10); la.rod(INK, .13, .2, (0, 0, .1), n=12, bevel=.03)
la.tube(INK, [(0, 0, 2.45), (0, -.2, 2.72), (0, -.55, 2.74)], .045, n=8); la.ball('#fff0a8', .15, (0, -.6, 2.66), scale=(1, 1.2, .6), u=14, v=8)
ms = Model('d_stone')  # milestone
arc_ = [(-.3, 0), (.3, 0), (.3, .5)] + [(.3 * math.cos(math.pi * k / 10), .5 + .3 * math.sin(math.pi * k / 10)) for k in range(1, 10)] + [(-.3, .5)]
ms.slab(WHITE, arc_, -.12, .12, bevel=.03)
ms.slab(YELLOW, [(-.31, .5), (.31, .5)] + [(.31 * math.cos(math.pi * k / 10), .5 + .31 * math.sin(math.pi * k / 10)) for k in range(1, 10)], -.13, .13, bevel=.02)
ms.words(INK, 'DELHI', .19, (0, -.13, .4), fit=.46, deep=.03); ms.words(INK, '0 km', .19, (0, -.13, .2), fit=.42, deep=.03)
ki = Model('d_kite')
ki.slab(PINK, [(0, .55), (.46, 0), (0, 0)], -.015, .015, bevel=0); ki.slab(YELLOW, [(0, .55), (0, 0), (-.46, 0)], -.015, .015, bevel=0)
ki.slab(YELLOW, [(0, 0), (.46, 0), (0, -.55)], -.015, .015, bevel=0); ki.slab(PINK, [(0, 0), (0, -.55), (-.46, 0)], -.015, .015, bevel=0)
ki.tube(INK, [(0, -.03, .55), (0, -.03, -.55)], .014, n=5); ki.tube(INK, [(-.46, -.03, 0), (0, -.03, .12), (.46, -.03, 0)], .012, n=5)
for i in range(4): ki.box((WHITE, RED)[i % 2], (.13, .02, .05), (.05 * (-1) ** i, 0, -.66 - i * .14), (0, 30 * (-1) ** i, 0), bevel=0)
cl = Model('d_cloud')
for x, z, r_ in ((0, 0, .62), (.62, -.08, .46), (-.6, -.1, .48), (.28, .3, .46), (-.24, .26, .4), (1.05, -.18, .28), (-1.0, -.2, .3)): cl.ball(WHITE, r_, (x, 0, z), scale=(1, .72, .82), u=18, v=12)
su = Model('d_sun')
su.ball('#ffd84a', .9, u=26, v=16, scale=(1, .4, 1))
for i in range(12):
    t = math.tau * i / 12
    su.rod('#ffb52e', .17, .42, (math.cos(t) * 1.24, 0, math.sin(t) * 1.24), (0, 90 - math.degrees(t), 0), top=0, n=10, scale=(1, .5, 1))
for s in (-1, 1): su.ball(INK, .085, (.28 * s, -.35, .12), scale=(1, .5, 1.3), u=10, v=8); su.ball(ORANGE, .12, (.5 * s, -.3, -.12), scale=(1, .4, .7), u=10, v=8)
su.tube(INK, [(-.2, -.36, -.12), (-.1, -.38, -.22), (.1, -.38, -.22), (.2, -.36, -.12)], .03, n=6)
bi = Model('d_bird'); bi.ball(WHITE, .1, scale=(1.8, .8, .8), u=12, v=8); bi.ball(WHITE, .07, (.17, 0, .06), u=10, v=8); bi.rod(ORANGE, .025, .08, (.25, 0, .06), (0, 90, 0), top=0, n=6)
wi = Model('d_wing'); wi.slab(WHITE, [(-.1, -.012), (.09, -.012), (.02, .012), (-.06, .012)], 0, .34, bevel=0)

# ── The Moon ─────────────────────────────────────────────────────────────
ro = Model('m_work')  # a rocket on its pad
ro.lathe(STEEL2, [(0, 0), (1.5, 0), (1.35, .2), (0, .2)], n=10)
ro.lathe(WHITE, [(0, .62), (.42, .62), (.68, 1.2), (.72, 1.9), (.58, 2.8), (.3, 3.5), (0, 3.95)], n=26)
ro.lathe(RED, [(0, 2.95), (.53, 2.95), (.3, 3.52), (0, 3.97)], n=26, scale=(1.03, 1.03, 1.0))
ro.lathe(INK, [(0, .4), (.36, .4), (.44, .66), (0, .66)], n=20)
for k in range(4):
    ro.slab(RED, [(.5, 1.5), (1.15, .75), (1.2, .2), (.95, .5), (.5, .8)], -.06, .06, bevel=.03, rot=(0, 0, 45 + 90 * k))
ro.ring(STEEL, .3, .07, (0, -.66, 2.1), (84, 0, 0), n=20); ro.ball(GLASS, .28, (0, -.62, 2.1), scale=(1, .35, 1), u=18, v=10)
cr = Model('m_skills')  # crystals
for x, y, hh, rr, tilt, k in ((0, 0, 2.6, .5, 0, VIOLET), (.7, -.1, 1.8, .38, 18, MINT), (-.72, .1, 1.9, .4, -16, PINK), (.35, -.5, 1.1, .28, 10, '#ffd84a'), (-.4, -.5, 1.2, .28, -9, '#5ad1ff'), (1.2, .2, .9, .24, 30, VIOLET), (-1.2, -.1, .9, .24, -30, MINT)):
    cr.lathe(k, [(0, 0), (rr * .8, 0), (rr, hh * .68), (0, hh)], (x, y, -.1), (0, tilt, 0), n=6)
ld = Model('m_certs')  # the lander, and a flag
ld.lathe('#ffb52e', [(0, .8), (.85, .8), (1.0, 1.0), (1.0, 1.5), (.85, 1.7), (0, 1.7)], n=8)
ld.lathe(STEEL, [(0, 1.7), (.6, 1.7), (.78, 2.0), (.72, 2.5), (.4, 2.8), (0, 2.85)], n=10)
ld.box(INK, (.34, .1, .3), (-.24, -.68, 2.25), (0, 12, 0), bevel=.05); ld.box(INK, (.34, .1, .3), (.24, -.68, 2.25), (0, -12, 0), bevel=.05)
for k in range(4):
    t = math.radians(45 + 90 * k); x, y = math.cos(t), math.sin(t)
    ld.tube(STEEL2, [(x * .85, y * .85, 1.4), (x * 1.5, y * 1.5, .1)], .06, n=8); ld.tube(STEEL2, [(x * .8, y * .8, .95), (x * 1.3, y * 1.3, .55)], .04, n=6)
    ld.lathe(STEEL, [(0, 0), (.28, 0), (.24, .1), (0, .12)], (x * 1.5, y * 1.5, 0), n=14)
ld.rod(STEEL, .03, 2.4, (2.3, -.2, 1.2), n=8)
for k, z in ((ORANGE, 2.2), (WHITE, 1.93), (GREEN, 1.66)): ld.box(k, (1.1, .04, .27), (2.88, -.2, z), bevel=.0)
ld.ring('#24388f', .09, .016, (2.88, -.23, 1.93), (90, 0, 0), n=14, m=5)
do = Model('m_about')  # a dome to live in
do.ball(WHITE, 1.4, scale=(1, 1, .95), u=28, v=18, keep=lambda x, y, z: z > -.05)
for t in (-52, 0, 52): do.ring('#5ad1ff', .24, .06, (math.sin(math.radians(t)) * 1.24, -math.cos(math.radians(t)) * 1.24, .84 if t else 1.02), (70, 0, t), n=18); do.ball('#ffe9a8', .24, (math.sin(math.radians(t)) * 1.2, -math.cos(math.radians(t)) * 1.2, .82 if t else 1.0), scale=(1, 1, .9), u=14, v=10)
do.slab(VIOLET, [(-.38, 0), (.38, 0), (.38, .45)] + [(.38 * math.cos(math.pi * k / 10), .45 + .2 * math.sin(math.pi * k / 10)) for k in range(1, 10)] + [(-.38, .45)], -1.62, -1.2, bevel=.03)
do.rod(INK, .32, .4, (-.2, .2, 1.5), n=18, bevel=.05); do.rod(STEEL2, .03, .8, (.5, .1, 1.6), n=8); do.ball(RED, .07, (.5, .1, 2.0), u=10, v=8)
di = Model('m_exp')  # a dish, listening
di.lathe(STEEL2, [(0, 0), (.9, 0), (.7, .25), (.3, .4), (.22, 1.9), (0, 1.95)], n=16)
di.lathe(WHITE, [(0, 0), (.6, .1), (1.15, .42), (1.5, .95), (1.42, .98), (1.05, .52), (.5, .2), (0, .12)], (0, -.1, 2.1), (38, 0, 12), n=30)
di.tube(STEEL2, [(0, -.1, 2.2), (.22, -.9, 3.2)], .045, n=8); di.ball(RED, .13, (.22, -.9, 3.2), u=12, v=8)
di.box('#5b7cff', (.8, .7, .6), (.95, -.5, .3), bevel=.08); di.box(MINT, (.5, .08, .24), (.95, -.86, .36), bevel=.03)
uf = Model('m_contact')  # a saucer lifting a letter
uf.lathe(STEEL, [(0, 0), (.5, 0), (1.35, .3), (1.4, .4), (.8, .62), (0, .66)], (0, 0, 2.3), n=30)
uf.ball(MINT, .62, (0, 0, 2.9), scale=(1, 1, .8), u=22, v=14, keep=lambda x, y, z: z > -.1)
uf.ball('#8be36a', .22, (0, 0, 3.02), scale=(1, 1.1, .9), u=14, v=10); uf.ball(WHITE, .1, (0, -.2, 3.05), u=10, v=8); uf.ball(INK, .05, (0, -.29, 3.05), u=8, v=6)
for k in range(9): t = math.tau * k / 9; uf.ball((YELLOW, PINK, MINT)[k % 3], .09, (math.cos(t) * 1.2, math.sin(t) * 1.2, 2.62), u=10, v=8)
uf.box(WHITE, (.95, .08, .62), (0, -.1, 1.15), (0, 12, 0), bevel=.02); uf.slab('#ff7a66', [(-.47, .3), (.47, .3), (0, -.08)], -.03, .03, bevel=0, at=(0, -.15, 1.15), rot=(0, 12, 0))
be = Model('m_beam'); be.lathe('#d8fff0', [(0, 0), (1.0, 0), (.42, 2.35), (0, 2.35)], n=24)
rk = Model('m_rock'); rk.rock(MOON2, .5, (0, 0, .15), (1.2, 1, .75), seed=3, rough=.16); rk.rock(MOON, .28, (.6, -.2, .06), (1, 1, .8), seed=5, rough=.16)
ct = Model('m_crater'); ct.lathe(MOON2, [(0, .02), (.72, .02), (.82, .14), (1.0, .18), (1.2, 0), (0, -.02)], n=22, wave=lambda t: 1 + .04 * math.sin(t * 4))
pl = Model('m_plant')
for k in range(5): t = math.tau * k / 5; pl.tube((VIOLET, PINK)[k % 2], [(0, 0, 0), (math.cos(t) * .16, math.sin(t) * .16, .5), (math.cos(t) * .5, math.sin(t) * .5, .82 + .2 * (k % 2))], .06, n=8, r2=.03); pl.ball((MINT, YELLOW)[k % 2], .11, (math.cos(t) * .5, math.sin(t) * .5, .88 + .2 * (k % 2)), u=10, v=8)
sa = Model('m_sat')
sa.box('#ffb52e', (.5, .4, .4), bevel=.05)
for s in (-1, 1): sa.box('#3b55c9', (.9, .04, .42), (.75 * s, 0, 0), bevel=.01); [sa.box(GLASS, (.03, .06, .42), (s * (.45 + .2 * k), 0, 0), bevel=0) for k in range(4)]
sa.lathe(WHITE, [(0, 0), (.16, .04), (.26, .14), (.14, .07), (0, .05)], (0, -.24, 0), (90, 0, 0), n=16)
ea = Model('m_earth'); ea.ball('#3f9cff', 1.0, u=30, v=20)
for i in range(16):
    t, up = rnd.uniform(0, math.tau), rnd.uniform(-.7, .8); rr = math.sqrt(1 - up * up)
    ea.rock((LEAF, LEAF3)[i % 2], rnd.uniform(.16, .34), (math.cos(t) * rr * .86, math.sin(t) * rr * .86, up * .86), seed=i, rough=.12, sub=2)
for s in (-1, 1): ea.ball(INK, .07, (.24 * s, -.97, .08), scale=(1, .5, 1.3), u=10, v=8)
ea.tube(INK, [(-.16, -.99, -.12), (-.07, -1.0, -.2), (.07, -1.0, -.2), (.16, -.99, -.12)], .025, n=6)
ri = Model('m_ringed'); ri.ball('#ffb37a', .7, u=24, v=16); ri.lathe('#ffe3b8', [(.95, 0), (1.45, .02), (1.45, -.02), (.95, -.02)], rot=(18, 14, 0), n=36)
co = Model('m_dog')  # a street dog who came along
co.ball('#d99a5b', .28, (0, 0, .5), scale=(1.35, .85, .9), u=16, v=10)
co.ball('#d99a5b', .22, (.36, 0, .82), u=16, v=10); co.ball(CREAM, .12, (.54, 0, .76), scale=(1.1, .9, .8), u=12, v=8); co.ball(INK, .045, (.66, 0, .8), u=8, v=6)
for s in (-1, 1): co.ball('#a86d38', .1, (.3, .18 * s, 1.0), scale=(.5, .8, 1.3), u=10, v=8); co.ball(INK, .035, (.53, .1 * s, .9), u=8, v=6); [co.rod('#d99a5b', .06, .34, (x, .13 * s, .2), n=10) for x in (-.22, .22)]
co.tube('#d99a5b', [(-.34, 0, .6), (-.5, 0, .82), (-.4, 0, .98)], .05, n=8)

# ── His name, one balloon letter each ────────────────────────────────────
for i, ch_ in enumerate('TANUSH'):
    t = Model(f'n{i}')
    t.words((RED, YELLOW, GREEN, PINK, '#4a8cff', ORANGE)[i], ch_, 3.0, deep=.36, bevel=.06, res=5, inked=True)

export(sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else os.path.join(HERE, '..', 'src', 'components', 'world', 'world.bin'))
if 'save' in sys.argv: bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, 'world.blend'))
