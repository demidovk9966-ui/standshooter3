# -*- coding: utf-8 -*-
"""Сборка всех 3D-моделей оружия в Blender 4.5 и экспорт в .blend/.glb + models-data.js."""
import bpy, os, sys, json, time

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
if HERE not in sys.path:
    sys.path.insert(0, HERE)

import lib_geometry as G
import models_guns as guns
import models_knives as knives

BUILDERS = [
    ('rifle', guns.build_rifle),
    ('pistol', guns.build_pistol),
    ('knife_kitchen', knives.build_knife_kitchen),
    ('knife_butterfly', knives.build_knife_butterfly),
    ('knife_karambit', knives.build_knife_karambit),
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
    js_path = os.path.join(ROOT, 'src', 'shared', 'models-data.js')
    os.makedirs(os.path.dirname(js_path), exist_ok=True)
    payload = '/* Сгенерировано в Blender 4.5.9 LTS: scripts/blender/build_models.py */\n' + \
              'window.SS3_MODELS = ' + json.dumps(out_json, ensure_ascii=False, separators=(',', ':')) + ';\n'
    with open(js_path, 'w', encoding='utf-8', newline='\n') as f:
        f.write(payload)
    print('WROTE', js_path, len(payload), 'bytes')
    for n, d in out_json.items():
        v = sum(p['n'] for p in d['parts'])
        t = sum(p['count'] for p in d['parts']) // 3
        print('  ', n, 'parts', len(d['parts']), 'verts', v, 'tris', t)


if __name__ == '__main__':
    main()
