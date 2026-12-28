# -*- coding: utf-8 -*-
"""РЎР±РѕСЂРєР° РїРѕРґРјРЅРѕР¶РµСЃС‚РІР° РјРѕРґРµР»РµР№ СЃ РІР»РёРІР°РЅРёРµРј РІ СЃСѓС‰РµСЃС‚РІСѓСЋС‰РёР№ models-data.js (Р±РµР· РїРµСЂРµСЃР±РѕСЂРєРё РІСЃРµС… 36)."""
import bpy, os, sys, json, time

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
if HERE not in sys.path:
    sys.path.insert(0, HERE)

import lib_geometry as G
import models_knives_v2 as K2
import models_guns_v2 as G2

BUILDERS = {
    'knife_butterfly': K2.build_knife_butterfly,
    'knife_karambit': K2.build_knife_karambit,
    'knife_m9': K2.build_knife_m9,
    'knife_lollipop': K2.build_knife_lollipop,
    'knife_tree': K2.build_knife_tree,
    'beretta': K2.build_beretta,
    'hand_single': K2.build_hand_single,
    'rifle': G2.build_rifle, 'ak12': G2.build_ak12, 'awp': G2.build_awp, 'm110': G2.build_m110,
    'm40': G2.build_m40, 'm4a4': G2.build_m4a4, 'm4a1': G2.build_m4a1, 'mp5': G2.build_mp5,
    'galil': G2.build_galil, 'pistol': G2.build_pistol,
}

# РїРѕСЃР»Рµ "--" РёРјРµРЅР° РјРѕРґРµР»РµР№; РїРѕ СѓРјРѕР»С‡Р°РЅРёСЋ вЂ” РІСЃРµ
argv = sys.argv
names = argv[argv.index('--') + 1:] if '--' in argv else list(BUILDERS.keys())
names = [n for n in names if n in BUILDERS]

js_path = os.path.join(ROOT, 'src', 'shared', 'models-data.js')
raw = open(js_path, encoding='utf-8').read()
start = raw.index('window.SS3_MODELS = ') + len('window.SS3_MODELS = ')
end = raw.rindex(';')
out_json = json.loads(raw[start:end])

blender_dir = os.path.join(ROOT, 'models', 'blender')
glb_dir = os.path.join(ROOT, 'models', 'glb')
for name in names:
    t0 = time.time()
    print('=== BUILD', name, '===')
    G.reset_scene()
    BUILDERS[name]()
    root = bpy.data.objects.new(name + '_root', None)
    root.empty_display_size = 0.2
    bpy.context.scene.collection.objects.link(root)
    G.export_model(name, out_json, blender_dir, glb_dir, root=root)
    print('=== DONE', name, round(time.time() - t0, 2), 's ===')

payload = '/* РЎРіРµРЅРµСЂРёСЂРѕРІР°РЅРѕ РІ Blender 4.5.9 LTS: scripts/blender/build_models.py */\n' + \
          'window.SS3_MODELS = ' + json.dumps(out_json, ensure_ascii=False, separators=(',', ':')) + ';\n'
with open(js_path, 'w', encoding='utf-8', newline='\n') as f:
    f.write(payload)
print('WROTE', js_path, len(payload), 'bytes; models:', len(out_json))
for n in names:
    d = out_json[n]
    print('  ', n, 'parts', len(d['parts']), 'verts', sum(p['n'] for p in d['parts']), 'tris', sum(p['count'] for p in d['parts']) // 3)

