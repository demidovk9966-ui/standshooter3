# -*- coding: utf-8 -*-
"""Сборка новых моделей 2.10: игрок и руки от первого лица. Пишет models/player-data.json."""
import bpy, os, sys, json, time

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
if HERE not in sys.path:
    sys.path.insert(0, HERE)

import lib_geometry as G
import models_player as P

BUILDERS = [
    ('player', P.build_player),
    ('hands_rifle', P.build_hands_rifle),
    ('hands_pistol', P.build_hands_pistol),
]


def main():
    out_json = {}
    blender_dir = os.path.join(ROOT, 'models', 'blender')
    glb_dir = os.path.join(ROOT, 'models', 'glb')
    for name, fn in BUILDERS:
        t0 = time.time()
        print('=== BUILD', name, '===')
        G.reset_scene()
        fn()
        root = bpy.data.objects.new(name + '_root', None)
        root.empty_display_size = 0.2
        bpy.context.scene.collection.objects.link(root)
        G.export_model(name, out_json, blender_dir, glb_dir, root=root)
        print('=== DONE', name, round(time.time() - t0, 2), 's ===')
    out_path = os.path.join(ROOT, 'models', 'player-data.json')
    with open(out_path, 'w', encoding='utf-8') as f:
        json.dump(out_json, f, ensure_ascii=False, separators=(',', ':'))
    print('WROTE', out_path, os.path.getsize(out_path), 'bytes')
    for n, d in out_json.items():
        v = sum(p['n'] for p in d['parts'])
        t = sum(p['count'] for p in d['parts']) // 3
        print('  ', n, 'parts', [p['name'] for p in d['parts']], 'verts', v, 'tris', t)


if __name__ == '__main__':
    main()
