# -*- coding: utf-8 -*-
"""Общие примитивы и экспорт для сборки 3D-моделей СТАНДШУТЕР 3 в Blender 4.5."""
import bpy, bmesh, math, os, json, base64, array
from mathutils import Vector, Euler, Matrix

SLOT_INDEX = {'S1': 1, 'S2': 2, 'SH': 3, 'SG': 4}
PALETTE = {
    'gunmetal': (0.085, 0.098, 0.122), 'steel_dark': (0.145, 0.165, 0.205),
    'steel_mid': (0.30, 0.34, 0.405), 'steel_light': (0.60, 0.66, 0.74),
    'steel_edge': (0.86, 0.90, 0.96), 'black': (0.032, 0.038, 0.048),
    'polymer': (0.070, 0.082, 0.102), 'rubber': (0.042, 0.048, 0.058),
    'brass': (0.80, 0.62, 0.27), 'copper': (0.66, 0.33, 0.17),
    'lens': (0.18, 0.62, 0.90), 'glove': (0.075, 0.09, 0.115),
    'glove2': (0.11, 0.13, 0.17), 'sleeve': (0.16, 0.21, 0.30),
    'sleeve_dark': (0.095, 0.13, 0.19), 'skin_tone': (0.58, 0.44, 0.34),
    'blade_dark': (0.33, 0.37, 0.44),
}
SLOT_DEFAULT = {'S1': (0.25, 0.28, 0.34), 'S2': (0.55, 0.60, 0.68),
                'SH': (0.88, 0.92, 0.97), 'SG': (0.075, 0.085, 0.105)}
MATS = {}


def reset_scene():
    for ob in list(bpy.data.objects):
        bpy.data.objects.remove(ob, do_unlink=True)
    for me in list(bpy.data.meshes):
        if me.users == 0:
            bpy.data.meshes.remove(me)
    for col in list(bpy.data.collections):
        if col.users == 0:
            bpy.data.collections.remove(col)


def get_mat(name):
    if name in MATS:
        return MATS[name]
    slot = SLOT_INDEX.get(name, 0)
    rgb = SLOT_DEFAULT.get(name) if slot else PALETTE.get(name, (0.5, 0.5, 0.5))
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get('Principled BSDF')
    if bsdf:
        bsdf.inputs['Base Color'].default_value = (rgb[0], rgb[1], rgb[2], 1.0)
        bsdf.inputs['Metallic'].default_value = 0.85 if slot == 0 and ('steel' in name or 'brass' in name or 'copper' in name or 'gunmetal' in name) else 0.08
        bsdf.inputs['Roughness'].default_value = 0.32 if name in ('steel_light', 'steel_edge') else 0.48
    mat.diffuse_color = (rgb[0], rgb[1], rgb[2], 1.0)
    mat['slot'] = slot
    mat['rgb'] = [rgb[0], rgb[1], rgb[2]]
    MATS[name] = mat
    return mat


def tag(ob, part='main', view_only=False):
    ob['part'] = part
    ob['viewOnly'] = 1 if view_only else 0
    return ob


def _finish(name, bm, mats, smooth=True):
    if isinstance(mats, str):
        mats = [mats]
    bm.normal_update()
    for e in bm.edges:
        if len(e.link_faces) == 2:
            try:
                ang = e.calc_face_angle()
            except Exception:
                ang = 0.0
            e.smooth = ang < math.radians(38.0)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = bool(smooth)
    for mn in mats:
        me.materials.append(get_mat(mn))
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    bpy.context.view_layer.objects.active = ob
    ob.select_set(True)
    try:
        mod = ob.modifiers.new('WeightedNormal', 'WEIGHTED_NORMAL')
        mod.keep_sharp = True
        mod.weight = 50
        bpy.ops.object.modifier_apply(modifier=mod.name)
    except Exception as ex:
        print('WN skip', name, ex)
    ob.select_set(False)
    return ob


def _xf(bm, rot=(0, 0, 0), loc=(0, 0, 0), pivot=(0, 0, 0)):
    R = Euler(rot, 'XYZ').to_matrix().to_4x4()
    P = Vector(pivot)
    T = Matrix.Translation(Vector(loc)) @ Matrix.Translation(P) @ R @ Matrix.Translation(-P)
    bmesh.ops.transform(bm, matrix=T, verts=bm.verts)


def box(name, center, size, mat, bevel=0.006, seg=2, rot=(0, 0, 0)):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=Vector(size), verts=bm.verts)
    bw = min(bevel, min(size) * 0.33)
    if bw > 0.0002:
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bw, segments=seg, affect='EDGES', profile=0.5, clamp_overlap=True)
    _xf(bm, rot=rot, loc=center)
    return _finish(name, bm, mat)


def cyl(name, p1, p2, r, mat, r2=None, seg=14):
    p1 = Vector(p1); p2 = Vector(p2); d = p2 - p1; L = d.length
    if L < 1e-6:
        return None
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=seg,
                          radius1=r, radius2=(r if r2 is None else r2), depth=L)
    q = Vector((0, 0, 1)).rotation_difference(d.normalized())
    M = Matrix.Translation((p1 + p2) * 0.5) @ q.to_matrix().to_4x4()
    bmesh.ops.transform(bm, matrix=M, verts=bm.verts)
    return _finish(name, bm, mat)


def sweep(name, pts, radii, mat, sides=8, closed=False):
    pts = [Vector(p) for p in pts]
    n = len(pts)
    if isinstance(radii, (int, float)):
        radii = [float(radii)] * n
    if len(radii) != n:
        radii = [radii[0]] * n
    tang = []
    for i in range(n):
        if closed:
            t = pts[(i + 1) % n] - pts[(i - 1) % n]
        elif i == 0:
            t = pts[1] - pts[0]
        elif i == n - 1:
            t = pts[-1] - pts[-2]
        else:
            t = pts[i + 1] - pts[i - 1]
        tang.append(t.normalized() if t.length > 1e-7 else Vector((0, 1, 0)))
    up = Vector((0, 0, 1))
    if abs(tang[0].dot(up)) > 0.9:
        up = Vector((1, 0, 0))
    nrm = tang[0].cross(up).normalized()
    bm = bmesh.new()
    rings = []
    for i in range(n):
        if i > 0:
            v = nrm - tang[i] * nrm.dot(tang[i])
            if v.length > 1e-6:
                nrm = v.normalized()
        b = tang[i].cross(nrm).normalized()
        ring = []
        for k in range(sides):
            a = 2 * math.pi * k / sides
            p = pts[i] + (nrm * math.cos(a) + b * math.sin(a)) * radii[i]
            ring.append(bm.verts.new(p))
        rings.append(ring)
    m = n if closed else n - 1
    for i in range(m):
        r0 = rings[i]; r1 = rings[(i + 1) % n]
        for k in range(sides):
            bm.faces.new([r0[k], r0[(k + 1) % sides], r1[(k + 1) % sides], r1[k]])
    if not closed:
        bm.faces.new(list(reversed(rings[0])))
        bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    return _finish(name, bm, mat)


def torus(name, center, normal, R, r, mat, maj=24, mn=10):
    C = Vector(center); ax = Vector(normal).normalized()
    up = Vector((0, 0, 1)) if abs(ax.z) < 0.9 else Vector((1, 0, 0))
    U = ax.cross(up).normalized(); V = ax.cross(U).normalized()
    bm = bmesh.new()
    rings = []
    for i in range(maj):
        a = 2 * math.pi * i / maj
        radial = U * math.cos(a) + V * math.sin(a)
        ci = C + radial * R
        ring = []
        for k in range(mn):
            b = 2 * math.pi * k / mn
            p = ci + radial * (r * math.cos(b)) + ax * (r * math.sin(b))
            ring.append(bm.verts.new(p))
        rings.append(ring)
    for i in range(maj):
        r0 = rings[i]; r1 = rings[(i + 1) % maj]
        for k in range(mn):
            bm.faces.new([r0[k], r0[(k + 1) % mn], r1[(k + 1) % mn], r1[k]])
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    return _finish(name, bm, mat)


def loft(name, stations, mat, seg=14, rot=(0, 0, 0), pivot=(0, 0, 0)):
    # stations: (cy, cz, rx, rz) или (cx, cy, cz, rx, rz)
    bm = bmesh.new()
    rings = []
    for st in stations:
        if len(st) == 4:
            cy, cz, rx, rz = st; cx = 0.0
        else:
            cx, cy, cz, rx, rz = st
        ring = []
        for k in range(seg):
            a = 2 * math.pi * k / seg
            ring.append(bm.verts.new((cx + rx * math.cos(a), cy, cz + rz * math.sin(a))))
        rings.append(ring)
    for i in range(len(rings) - 1):
        r0 = rings[i]; r1 = rings[i + 1]
        for k in range(seg):
            bm.faces.new([r0[k], r0[(k + 1) % seg], r1[(k + 1) % seg], r1[k]])
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    if any(rot) or any(pivot):
        _xf(bm, rot=rot, pivot=pivot)
    return _finish(name, bm, mat)


def profile(name, pts, thickness, mat, plane='YZ', center_x=0.0, bevel=0.004, seg=2, rot=(0, 0, 0), pivot=(0, 0, 0)):
    # pts: (a,b) для плоскости YZ -> (y,z), XZ -> (x,z)
    bm = bmesh.new()
    fverts = []; bverts = []
    h = thickness * 0.5
    for a, b in pts:
        if plane == 'YZ':
            fverts.append(bm.verts.new((center_x + h, a, b)))
            bverts.append(bm.verts.new((center_x - h, a, b)))
        else:
            fverts.append(bm.verts.new((a, center_x + h, b)))
            bverts.append(bm.verts.new((a, center_x - h, b)))
    n = len(pts)
    bm.faces.new(fverts)
    bm.faces.new(list(reversed(bverts)))
    for i in range(n):
        bm.faces.new([fverts[i], bverts[i], bverts[(i + 1) % n], fverts[(i + 1) % n]])
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    bw = min(bevel, thickness * 0.38, max(0.0002, min(abs(a - b) for a, b in pts) * 0.25))
    if bw > 0.00025:
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bw, segments=seg, affect='EDGES', profile=0.5, clamp_overlap=True)
    if any(rot) or any(pivot):
        _xf(bm, rot=rot, pivot=pivot)
    return _finish(name, bm, mat)


def blade(name, stations, mats, row_accents=None):
    """stations: (sy, sz, ey, ez, xc, thick). Возвращает клинок с настоящей геометрией спуска."""
    bm = bmesh.new(); faces = []
    rows = []
    for (sy, sz, ey, ez, xc, t) in stations:
        mx = xc; my = sy + (ey - sy) * 0.5; mz = sz + (ez - sz) * 0.5
        A = bm.verts.new((xc + t * 0.5, sy, sz))
        B = bm.verts.new((xc + t * 0.26, my, mz))
        C = bm.verts.new((xc, ey, ez))
        D = bm.verts.new((xc - t * 0.26, my, mz))
        E = bm.verts.new((xc - t * 0.5, sy, sz))
        rows.append((A, B, C, D, E))

    def quad(vs, mi):
        f = bm.faces.new(vs); f.material_index = mi; faces.append(f)

    for i in range(len(rows) - 1):
        r0 = rows[i]; r1 = rows[i + 1]
        quad([r0[0], r0[4], r1[4], r1[0]], 0)  # обух
        quad([r0[0], r0[1], r1[1], r1[0]], 1)  # правая грань
        quad([r0[1], r0[2], r1[2], r1[1]], 2)  # правый спуск
        quad([r0[2], r0[3], r1[3], r1[2]], 2)  # левый спуск
        quad([r0[3], r0[4], r1[4], r1[3]], 1)  # левая грань
    c0 = list(reversed(rows[0])); c1 = rows[-1]
    f = bm.faces.new(c0); f.material_index = 1; faces.append(f)
    f = bm.faces.new(c1); f.material_index = 1; faces.append(f)
    bmesh.ops.recalc_face_normals(bm, faces=faces)
    return _finish(name, bm, mats)


def material_info(mat):
    if mat is None:
        return (0.5, 0.5, 0.5), 0
    if mat.get('slot'):
        return (1.0, 1.0, 1.0), int(mat['slot'])
    rgb = mat.get('rgb')
    if rgb:
        return (float(rgb[0]), float(rgb[1]), float(rgb[2])), 0
    c = mat.diffuse_color
    return (float(c[0]), float(c[1]), float(c[2])), 0


def export_model(name, out_json, blender_dir, glb_dir, root=None):
    parts = {}
    order = []
    for ob in list(bpy.context.scene.objects):
        if ob.type != 'MESH':
            continue
        pn = str(ob.get('part', 'main'))
        if pn not in parts:
            parts[pn] = {'objs': [], 'tag': str(ob.get('tag', '')), 'viewOnly': False}
            order.append(pn)
        parts[pn]['objs'].append(ob)
        if ob.get('viewOnly'):
            parts[pn]['viewOnly'] = True
    out_parts = []
    for pn in order:
        if pn != 'main' and parts[pn]['viewOnly'] and pn != 'hands':
            pass
        vmap = {}; fdata = array.array('f'); idata = array.array('H'); nv = 0
        for ob in parts[pn]['objs']:
            me = ob.data
            me.calc_loop_triangles()
            mats = list(me.materials)
            for tri in me.loop_triangles:
                mat = mats[tri.material_index] if tri.material_index < len(mats) else None
                rgb, slot = material_info(mat)
                for li in tri.loops:
                    vi = me.loops[li].vertex_index
                    v = me.vertices[vi].co
                    n = me.corner_normals[li].vector
                    vals = (v.x, v.z, -v.y, n.x, n.z, -n.y, rgb[0], rgb[1], rgb[2], float(slot))
                    key = (round(vals[0], 5), round(vals[1], 5), round(vals[2], 5),
                           round(vals[3], 3), round(vals[4], 3), round(vals[5], 3),
                           round(vals[6], 3), round(vals[7], 3), round(vals[8], 3), slot)
                    idx = vmap.get(key)
                    if idx is None:
                        if nv >= 65535:
                            raise RuntimeError('Слишком много вершин в части ' + name + ':' + pn)
                        idx = nv; nv += 1; vmap[key] = idx
                        for x in vals:
                            fdata.append(x)
                    idata.append(idx)
        vb = base64.b64encode(fdata.tobytes()).decode('ascii')
        ib = base64.b64encode(idata.tobytes()).decode('ascii')
        out_parts.append({'name': pn, 'tag': parts[pn]['tag'], 'viewOnly': parts[pn]['viewOnly'],
                          'v': vb, 'i': ib, 'n': nv, 'count': len(idata)})
        print('  part', pn, 'verts', nv, 'tris', len(idata) // 3,
              'bytes', len(fdata) * 4 + len(idata) * 2)
    out_json[name] = {'parts': out_parts}
    os.makedirs(blender_dir, exist_ok=True); os.makedirs(glb_dir, exist_ok=True)
    if root is None:
        root = bpy.data.objects.new(name + '_root', None)
        bpy.context.scene.collection.objects.link(root)
    for ob in list(bpy.context.scene.objects):
        if ob.type == 'MESH':
            ob.parent = root
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(blender_dir, name + '.blend'), compress=True)
    bpy.ops.export_scene.gltf(filepath=os.path.join(glb_dir, name + '.glb'), export_format='GLB')
    print('MODEL OK', name, 'parts', len(out_parts))
