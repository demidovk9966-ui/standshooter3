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
import models_knives_v2 as knives2
import models_arsenal as ars
import models_arsenal_heavy as heav
import models_guns_v2 as guns2
import models_player as playermod

BUILDERS = [
    ('rifle', guns2.build_rifle),
    ('pistol', guns2.build_pistol),
    ('knife_kitchen', knives.build_knife_kitchen),
    ('knife_butterfly', knives2.build_knife_butterfly),
    ('knife_karambit', knives2.build_knife_karambit),
    ('knife_m9', knives2.build_knife_m9),
    ('usp', ars.build_usp), ('glock', ars.build_glock), ('deagle', ars.build_deagle),
    ('dualies', ars.build_dualies), ('zeus', ars.build_zeus),
    ('mp5', guns2.build_mp5), ('uzi', ars.build_uzi), ('mp9', ars.build_mp9), ('mac10', ars.build_mac10),
    ('m4a1', guns2.build_m4a1), ('m4a4', guns2.build_m4a4), ('m16', ars.build_m16),
    ('galil', guns2.build_galil), ('ak12', guns2.build_ak12), ('val', ars.build_val), ('famas', ars.build_famas),
    ('nova', heav.build_nova), ('sawedoff', heav.build_sawedoff), ('spas12', heav.build_spas12),
    ('m249', heav.build_m249), ('m40', guns2.build_m40), ('awp', guns2.build_awp),
    ('m110', guns2.build_m110), ('barrett', heav.build_barrett),
    ('beretta', knives2.build_beretta), ('hand_single', knives2.build_hand_single),
    ('grenade_he', heav.build_grenade_he), ('grenade_flash', heav.build_grenade_flash),
    ('grenade_smoke', heav.build_grenade_smoke), ('grenade_molotov', heav.build_grenade_molotov),
    ('player', playermod.build_player), ('hands_rifle', playermod.build_hands_rifle), ('hands_pistol', playermod.build_hands_pistol),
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
