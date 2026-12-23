"""Small modelling kit: coloured, bevelled toy parts, and a compact export.

Blender axes: X is the way he drives, -Y is towards the viewer, Z is up.
"""
import gzip, json, math, random, struct
import bpy, bmesh
from mathutils import Matrix, Vector, Euler

FONT = None
MODELS = {}


def rgb(h):
    h = h.lstrip('#')
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


class Model:
    def __init__(self, name):
        self.name, self.v, self.f, self.c, self.inked = name, [], [], [], []
        MODELS[name] = self

    # Every part goes through here: move it, colour it, keep it.
    def add(self, bm, color, at=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1), bevel=0, seg=2, bend=None, inked=True):
        if isinstance(scale, (int, float)):
            scale = (scale,) * 3
        bmesh.ops.transform(bm, matrix=Matrix.Diagonal((*scale, 1)), verts=bm.verts)
        if bevel:
            edges = [e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > 0.6]
            bmesh.ops.bevel(bm, geom=edges, offset=bevel, segments=seg, profile=0.6, affect='EDGES', clamp_overlap=True)
        if bend:
            for v in bm.verts:
                v.co = Vector(bend(*v.co))
        m = Matrix.Translation(at) @ Euler([math.radians(a) for a in rot]).to_matrix().to_4x4()
        bmesh.ops.transform(bm, matrix=m, verts=bm.verts)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bm.verts.index_update()
        base = len(self.v)
        self.v += [tuple(v.co) for v in bm.verts]
        self.inked += [inked] * len(bm.verts)
        for f in bm.faces:
            self.f.append([base + v.index for v in f.verts])
            self.c.append(rgb(color))
        bm.free()
        return self

    def box(self, color, size, at=(0, 0, 0), rot=(0, 0, 0), bevel=0.03, seg=2, **k):
        bm = bmesh.new()
        bmesh.ops.create_cube(bm, size=1)
        return self.add(bm, color, at, rot, size, bevel, seg, **k)

    def ball(self, color, r, at=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1), u=16, v=10, keep=None, **k):
        bm = bmesh.new()
        bmesh.ops.create_uvsphere(bm, u_segments=u, v_segments=v, radius=r)
        if keep:
            gone = [x for x in bm.verts if not keep(*(x.co / r))]
            bmesh.ops.delete(bm, geom=gone, context='VERTS')
            bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if e.is_boundary], sides=0)
        return self.add(bm, color, at, rot, scale, **k)

    def rock(self, color, r, at=(0, 0, 0), scale=(1, 1, 1), seed=0, rough=0.22, sub=2):
        bm = bmesh.new()
        bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=r)
        rnd = random.Random(seed)
        for x in bm.verts:
            x.co *= 1 + rnd.uniform(-rough, rough)
        return self.add(bm, color, at, (0, 0, rnd.uniform(0, 360)), scale)

    def rod(self, color, r, h, at=(0, 0, 0), rot=(0, 0, 0), top=None, n=16, bevel=0, scale=(1, 1, 1), **k):
        bm = bmesh.new()
        bmesh.ops.create_cone(bm, cap_ends=True, segments=n, radius1=r, radius2=r if top is None else top, depth=h)
        if top == 0:
            bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
        return self.add(bm, color, at, rot, scale, bevel, **k)

    def ring(self, color, r, t, at=(0, 0, 0), rot=(0, 0, 0), n=20, m=8, arc=1.0, scale=(1, 1, 1)):
        bm = bmesh.new()
        steps = n if arc >= 1 else n + 1
        loops = []
        for i in range(steps):
            a = arc * 2 * math.pi * i / n
            loops.append([bm.verts.new(((r + t * math.cos(b)) * math.cos(a), (r + t * math.cos(b)) * math.sin(a), t * math.sin(b)))
                          for b in (2 * math.pi * j / m for j in range(m))])
        for i in range(n):
            p, q = loops[i], loops[(i + 1) % steps] if arc >= 1 else loops[i + 1]
            for j in range(m):
                bm.faces.new((p[j], q[j], q[(j + 1) % m], p[(j + 1) % m]))
        if arc < 1:
            bm.faces.new(loops[0]); bm.faces.new(loops[-1][::-1])
        return self.add(bm, color, at, rot, scale)

    def tube(self, color, pts, r, n=8, r2=None):
        """A bent pipe through a list of points."""
        pts = [Vector(p) for p in pts]
        bm = bmesh.new()
        loops, side = [], None
        for i, p in enumerate(pts):
            d = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
            if side is None:
                side = d.cross(Vector((0.3, 0.9, 0.2))).normalized()
            side = (side - d * side.dot(d)).normalized()
            up = d.cross(side)
            w = r if r2 is None else r + (r2 - r) * i / (len(pts) - 1)
            loops.append([bm.verts.new(p + side * math.cos(a) * w + up * math.sin(a) * w) for a in (2 * math.pi * j / n for j in range(n))])
        for p, q in zip(loops, loops[1:]):
            for j in range(n):
                bm.faces.new((p[j], p[(j + 1) % n], q[(j + 1) % n], q[j]))
        bm.faces.new(loops[0][::-1]); bm.faces.new(loops[-1])
        self.add(bm, color)
        return self.ball(color, r, pts[0], u=n, v=6).ball(color, r if r2 is None else r2, pts[-1], u=n, v=6)

    def slab(self, color, profile, y0, y1, bevel=0.03, seg=2, **k):
        """A side view (x, z) pulled out across y."""
        bm = bmesh.new()
        a = [bm.verts.new((x, y0, z)) for x, z in profile]
        b = [bm.verts.new((x, y1, z)) for x, z in profile]
        bm.faces.new(a); bm.faces.new(b[::-1])
        for i in range(len(a)):
            j = (i + 1) % len(a)
            bm.faces.new((a[j], a[i], b[i], b[j]))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bm.normal_update()
        return self.add(bm, color, bevel=bevel, seg=seg, **k)

    def lathe(self, color, profile, at=(0, 0, 0), rot=(0, 0, 0), n=20, scale=(1, 1, 1), wave=None, **k):
        """A profile (radius, z) spun round the upright."""
        bm = bmesh.new()
        loops = []
        for r, z in profile:
            if r < 1e-5:
                loops.append([bm.verts.new((0, 0, z))])
            else:
                loops.append([bm.verts.new((r * (wave(a) if wave else 1) * math.cos(a), r * (wave(a) if wave else 1) * math.sin(a), z)) for a in (2 * math.pi * j / n for j in range(n))])
        for p, q in zip(loops, loops[1:]):
            for j in range(n):
                i = (j + 1) % n
                if len(p) == 1 and len(q) == 1: continue
                if len(p) == 1: bm.faces.new((p[0], q[i], q[j]))
                elif len(q) == 1: bm.faces.new((p[j], p[i], q[0]))
                else: bm.faces.new((p[j], p[i], q[i], q[j]))
        for l in (loops[0], loops[-1]):
            if len(l) > 1: bm.faces.new(l)
        return self.add(bm, color, at, rot, scale, **k)

    def words(self, color, text, size, at=(0, 0, 0), rot=(90, 0, 0), deep=0.06, bevel=0.0, fit=None, res=3, inked=False):
        """Raised lettering that faces the viewer, centred on `at`."""
        curve = bpy.data.curves.new('t', 'FONT')
        curve.body, curve.font, curve.size = text, FONT, size
        curve.align_x, curve.align_y = 'CENTER', 'CENTER'
        curve.offset = -bevel * .6
        curve.extrude, curve.bevel_depth, curve.bevel_resolution, curve.resolution_u = deep / 2, bevel, 1, res
        obj = bpy.data.objects.new('t', curve)
        bpy.context.collection.objects.link(obj)
        bpy.context.view_layer.update()
        mesh = bpy.data.meshes.new_from_object(obj.evaluated_get(bpy.context.evaluated_depsgraph_get()))
        bm = bmesh.new(); bm.from_mesh(mesh)
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
        xs = [v.co.x for v in bm.verts]; ys = [v.co.y for v in bm.verts]
        wide = max(xs) - min(xs)
        shift = Matrix.Translation((-(max(xs) + min(xs)) / 2, -(max(ys) + min(ys)) / 2, 0))
        bmesh.ops.transform(bm, matrix=shift, verts=bm.verts)
        k = min(1, fit / wide) if fit else 1
        bpy.data.objects.remove(obj); bpy.data.curves.remove(curve); bpy.data.meshes.remove(mesh)
        return self.add(bm, color, at, rot, (k, k, 1), inked=inked)


def build(name, model, sharp=38):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(model.v, [], model.f)
    layer = mesh.color_attributes.new('Col', 'BYTE_COLOR', 'CORNER')
    at = 0
    for poly, colour in zip(mesh.polygons, model.c):
        poly.use_smooth = True
        for i in poly.loop_indices:
            layer.data[i].color_srgb = (*[c / 255 for c in colour], 1)
    mesh.update()
    mesh.set_sharp_from_angle(angle=math.radians(sharp))
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    return obj


def export(path):
    """One file: a JSON table of contents, then plain arrays the page can use as they are."""
    index, blob = {}, bytearray()

    def put(fmt, values):
        while len(blob) % 4: blob.append(0)
        start = len(blob)
        blob.extend(struct.pack(f'<{len(values)}{fmt}', *values))
        return start

    total = 0
    for name, model in MODELS.items():
        obj = build(name, model)
        mesh = obj.data
        mesh.calc_loop_triangles()
        size = max(max(abs(c) for c in v) for v in model.v)
        seen, pos, nor, out, col, tri = {}, [], [], [], [], []
        flat = [0] * len(mesh.loops)
        for p, c in zip(mesh.polygons, model.c):
            for i in p.loop_indices: flat[i] = c
        for t in mesh.loop_triangles:
            for li in t.loops:
                vi = mesh.loops[li].vertex_index
                n = mesh.corner_normals[li].vector
                q = tuple(round(a * 31) * 4 for a in (n.x, n.z, -n.y))
                key = (vi, q, flat[li])
                if key not in seen:
                    seen[key] = len(seen)
                    x, y, z = mesh.vertices[vi].co
                    pos += [round(a / size * 4095) * 8 for a in (x, z, -y)] + [0]
                    nor += [*q, 0]
                    o = mesh.vertex_normals[vi].vector
                    # Nothing to swell along means no ink line, which small lettering is better without.
                    out += [round(a * 31) * 4 if model.inked[vi] else 0 for a in (o.x, o.z, -o.y)] + [0]
                    col += [*flat[li], 255]
                tri.append(seen[key])
        total += len(seen)
        index[name] = dict(size=round(size, 5), verts=len(seen), tris=len(tri), wide=len(seen) > 65535,
                           pos=put('h', pos), nor=put('b', nor), out=put('b', out), col=put('B', col),
                           idx=put('I' if len(seen) > 65535 else 'H', tri))
    head = json.dumps(index, separators=(',', ':')).encode()
    head += b' ' * (-len(head) % 4)
    with open(path, 'wb') as f:
        f.write(gzip.compress(struct.pack('<I', len(head)) + head + bytes(blob), 9, mtime=0))
    print('EXPORT', len(MODELS), 'models', total, 'verts', (len(blob) + len(head)) // 1024, 'KB')
