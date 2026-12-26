# -*- coding: utf-8 -*-
"""Кисти в перчатках и рукава для видов от первого лица (отдельная часть hands, viewOnly)."""
import math
from lib_geometry import box, cyl, sweep, tag


def pbox(name, center, size, rot=(0, 0, 0), mat='glove'):
    ob = box(name, center, size, mat, bevel=min(size) * 0.30, seg=2, rot=rot)
    return tag(ob, 'hands', True)


def finger(prefix, idx, pts, r0=0.0095, r1=0.0075, sides=8, mat='glove'):
    n = len(pts)
    radii = [r0 + (r1 - r0) * (i / max(1, n - 1)) for i in range(n)]
    # слегка утолщаем средний сустав, чтобы палец не был прокалывающей трубкой
    if n >= 4:
        radii[1] = r0 * 1.02
        radii[-2] = r1 * 1.04
    ob = sweep(f'{prefix}_finger{idx}', pts, radii, mat, sides=sides)
    return tag(ob, 'hands', True)


def fingers(prefix, paths, r0=0.0095, r1=0.0075, sides=8, mat='glove'):
    for i, pts in enumerate(paths):
        finger(prefix, i, pts, r0, r1, sides, mat)


def thumb(prefix, pts, r0=0.0105, r1=0.0085, sides=8, mat='glove'):
    ob = sweep(prefix + '_thumb', pts, [r0, r0 * 0.98, r1 * 1.05, r1], mat, sides=sides)
    return tag(ob, 'hands', True)


def forearm(prefix, pts, radii, mat='sleeve', sides=12, cuff=True):
    ob = sweep(prefix + '_sleeve', pts, radii, mat, sides=sides)
    tag(ob, 'hands', True)
    if cuff:
        a = pts[0]; b = pts[1]
        c1 = (a[0] + (b[0] - a[0]) * 0.02, a[1] + (b[1] - a[1]) * 0.02, a[2] + (b[2] - a[2]) * 0.02)
        c2 = (a[0] + (b[0] - a[0]) * 0.22, a[1] + (b[1] - a[1]) * 0.22, a[2] + (b[2] - a[2]) * 0.22)
        r = radii[0]
        cf = sweep(prefix + '_cuff', [c1, c2], [r * 1.09, r * 1.04], 'sleeve_dark', sides=sides)
        tag(cf, 'hands', True)
    return ob


def knuckle_plate(name, center, size, rot=(0, 0, 0)):
    """Накладка на тыльную сторону перчатки, чтобы кисть читалась как перчатка."""
    ob = box(name, center, size, 'glove2', bevel=min(size) * 0.32, seg=2, rot=rot)
    return tag(ob, 'hands', True)
