# -*- coding: utf-8 -*-
"""2.11: оружие по референсам — AKR, AK Redline, AWM Scratch, AWP Retribution, M40 Beagle,
M4 Ironclad, UMP-45 Winged, FN FAL Acid Carbon, синий пистолет."""
import math
from lib_geometry import box, cyl, sweep, torus, loft, profile, tag


def _scope(name, y=0.10, z=0.135, length=0.26, r=0.028, mat='steel_dark', lens='lens', rings=2):
    cyl(name + '_tube', (0, y - length * 0.5, z), (0, y + length * 0.5, z), r, mat, seg=16)
    cyl(name + '_obj', (0, y + length * 0.5 - 0.01, z), (0, y + length * 0.5 + 0.055, z), r * 1.55, mat, seg=16)
    cyl(name + '_objlens', (0, y + length * 0.5 + 0.054, z), (0, y + length * 0.5 + 0.060, z), r * 1.30, lens, seg=16)
    cyl(name + '_eye', (0, y - length * 0.5 - 0.040, z), (0, y - length * 0.5 + 0.005, z), r * 1.32, mat, seg=16)
    cyl(name + '_eyelens', (0, y - length * 0.5 - 0.043, z), (0, y - length * 0.5 - 0.040, z), r * 1.12, lens, seg=16)
    cyl(name + '_turrets', (0, y + 0.01, z + r), (0, y + 0.01, z + r + 0.026), 0.011, 'steel_mid', seg=10)
    cyl(name + '_turret_side', (r * 0.8, y + 0.01, z), (r * 0.8 + 0.022, y + 0.01, z), 0.010, 'steel_mid', seg=10)
    for i in range(rings):
        yy = y - length * 0.30 + i * (length * 0.34)
        box(f'{name}_ring{i}', (0, yy, z - r - 0.006), (0.024, 0.022, r + 0.030), 'steel_dark', bevel=0.003, seg=1)
        box(f'{name}_mount{i}', (0, yy, z - r - 0.030), (0.030, 0.030, 0.024), 'steel_dark', bevel=0.004, seg=1)


def _ak_common(prefix='ak', supp=False):
    # ствольная коробка и крышка
    box(prefix + '_recv', (0, 0.070, 0.030), (0.052, 0.310, 0.072), 'S1', bevel=0.008, seg=2)
    loft(prefix + '_cover', [(-0.075, 0.060, 0.024, 0.010), (-0.055, 0.074, 0.029, 0.018),
                             (0.020, 0.080, 0.030, 0.022), (0.150, 0.079, 0.029, 0.020),
                             (0.215, 0.070, 0.025, 0.014)], 'S1', seg=16)
    for i, yy in enumerate((-0.020, 0.040, 0.105, 0.165)):
        box(f'{prefix}_rib{i}', (0, yy, 0.098), (0.048, 0.010, 0.006), 'steel_dark', bevel=0.002, seg=1)
    box(prefix + '_eject', (0.0272, 0.105, 0.052), (0.0022, 0.060, 0.020), 'black', bevel=0.001, seg=1)
    cyl(prefix + '_bolt', (0.026, 0.128, 0.058), (0.050, 0.128, 0.058), 0.0058, 'steel_mid', seg=10)
    box(prefix + '_bolth', (0.054, 0.128, 0.058), (0.012, 0.018, 0.016), 'steel_dark', bevel=0.004, seg=1)
    box(prefix + '_sel', (0.0285, 0.040, 0.018), (0.005, 0.070, 0.010), 'steel_mid', bevel=0.002, seg=1)
    # ствол, газовая трубка, прицельные
    cyl(prefix + '_barrel', (0, 0.200, 0.042), (0, 0.640, 0.042), 0.0115, 'steel_dark', seg=16)
    cyl(prefix + '_gas', (0, 0.220, 0.068), (0, 0.455, 0.068), 0.0125, 'steel_dark', seg=14)
    box(prefix + '_gasblock', (0, 0.452, 0.064), (0.030, 0.034, 0.050), 'steel_dark', bevel=0.006, seg=2, rot=(0.18, 0, 0))
    box(prefix + '_rear', (0, 0.150, 0.104), (0.036, 0.042, 0.018), 'steel_dark', bevel=0.004, seg=1)
    box(prefix + '_rearleaf', (0, 0.146, 0.116), (0.018, 0.036, 0.008), 'steel_mid', bevel=0.002, seg=1)
    for sx in (-1, 1):
        box(f'{prefix}_rear_ear{sx}', (sx * 0.011, 0.140, 0.124), (0.007, 0.022, 0.014), 'gunmetal', bevel=0.003, seg=1)
    box(prefix + '_fsight', (0, 0.535, 0.072), (0.028, 0.040, 0.034), 'steel_dark', bevel=0.005, seg=1)
    for sx in (-1, 1):
        box(f'{prefix}_fear{sx}', (sx * 0.011, 0.538, 0.100), (0.006, 0.018, 0.040), 'gunmetal', bevel=0.003, seg=1, rot=(0, sx * 0.09, 0))
    cyl(prefix + '_post', (0, 0.540, 0.082), (0, 0.540, 0.116), 0.0025, 'steel_light', seg=8)
    # цевьё (S2 — дерево/цвет скина)
    loft(prefix + '_hg_low', [(0.220, 0.012, 0.028, 0.024), (0.245, 0.010, 0.032, 0.030),
                              (0.340, 0.010, 0.032, 0.030), (0.385, 0.012, 0.027, 0.024)], 'S2', seg=16)
    loft(prefix + '_hg_top', [(0.222, 0.060, 0.022, 0.014), (0.250, 0.062, 0.025, 0.017),
                              (0.370, 0.062, 0.024, 0.016), (0.392, 0.060, 0.020, 0.012)], 'S2', seg=14)
    for i, yy in enumerate((0.262, 0.306, 0.350)):
        box(f'{prefix}_vent{i}', (0.0305, yy, 0.010), (0.0024, 0.024, 0.008), 'black', bevel=0.001, seg=1)
        box(f'{prefix}_ventl{i}', (-0.0305, yy, 0.010), (0.0024, 0.024, 0.008), 'black', bevel=0.001, seg=1)
    # приклад (S2), рукоять (S2)
    prof_stock = [(-0.062, 0.082), (-0.062, 0.000), (-0.100, -0.012), (-0.190, -0.048),
                  (-0.355, -0.060), (-0.385, -0.058), (-0.392, 0.040), (-0.382, 0.092),
                  (-0.280, 0.088), (-0.150, 0.080), (-0.090, 0.084)]
    profile(prefix + '_stock', prof_stock, 0.042, 'S2', plane='YZ', bevel=0.010, seg=2)
    box(prefix + '_butt', (0, -0.396, 0.020), (0.046, 0.016, 0.152), 'rubber', bevel=0.005, seg=1)
    grip_pts = [(-0.088, -0.006), (-0.040, -0.006), (-0.032, -0.040), (-0.046, -0.092),
                (-0.070, -0.155), (-0.108, -0.148), (-0.090, -0.090), (-0.078, -0.040)]
    profile(prefix + '_grip', grip_pts, 0.036, 'S2', plane='YZ', bevel=0.007, seg=2)
    sweep(prefix + '_guard', [(0, 0.072, -0.010), (0, 0.080, -0.040), (0, 0.060, -0.060),
                              (0, 0.020, -0.060), (0, -0.008, -0.040)], 0.0048, 'steel_dark', sides=8)
    box(prefix + '_trigger', (0, 0.036, -0.034), (0.008, 0.010, 0.032), 'steel_mid', bevel=0.003, seg=1, rot=(-0.22, 0, 0))
    # изогнутый магазин
    mag_pts = [(0.088, -0.010), (0.150, -0.010), (0.174, -0.060), (0.198, -0.120),
               (0.222, -0.180), (0.232, -0.222), (0.196, -0.236), (0.174, -0.190),
               (0.148, -0.128), (0.124, -0.070), (0.086, -0.036)]
    profile(prefix + '_mag', mag_pts, 0.040, 'S1', plane='YZ', bevel=0.006, seg=2)
    for i, (yy, zz, ang) in enumerate(((0.136, -0.050, 0.40), (0.164, -0.108, 0.42), (0.192, -0.166, 0.34))):
        box(f'{prefix}_magrib{i}', (0, yy, zz), (0.043, 0.012, 0.024), 'S2', bevel=0.003, seg=1, rot=(ang, 0, 0))
    box(prefix + '_magbase', (0, 0.214, -0.238), (0.044, 0.050, 0.012), 'steel_dark', bevel=0.003, seg=1, rot=(0.22, 0, 0))
    # мушка/дульный тормоз
    cyl(prefix + '_muzzle', (0, 0.600, 0.042), (0, 0.660, 0.042), 0.0175, 'steel_dark', seg=16)
    box(prefix + '_muzzslot', (0, 0.635, 0.042), (0.038, 0.020, 0.012), 'black', bevel=0.001, seg=1)
    cyl(prefix + '_bore', (0, 0.660, 0.042), (0, 0.663, 0.042), 0.010, 'black', seg=14)
    if supp:
        cyl(prefix + '_supp', (0, 0.520, 0.042), (0, 0.845, 0.042), 0.0235, 'steel_dark', seg=18)
        for i in range(4):
            cyl(f'{prefix}_supring{i}', (0, 0.585 + i * 0.062, 0.042), (0, 0.595 + i * 0.062, 0.042), 0.0252, 'S2', seg=18)
        cyl(prefix + '_supcap', (0, 0.838, 0.042), (0, 0.855, 0.042), 0.020, 'steel_mid', seg=16)


def build_rifle():
    _ak_common('akr', supp=False)


def build_ak12():
    _ak_common('akred', supp=True)


def _sniper_body(prefix, stock_style='awm', barrel_len=0.68, bore_z=0.070, supp=False):
    # ресивер и ствол
    box(prefix + '_recv', (0, 0.070, bore_z - 0.004), (0.050, 0.300, 0.070), 'S1', bevel=0.010, seg=2)
    box(prefix + '_toprail', (0, 0.090, bore_z + 0.040), (0.032, 0.250, 0.012), 'steel_dark', bevel=0.003, seg=1)
    cyl(prefix + '_barrel', (0, 0.205, bore_z), (0, 0.205 + barrel_len, bore_z), 0.015, 'steel_dark', seg=14)
    for i in range(4):
        yy = 0.30 + i * 0.090
        if yy < 0.205 + barrel_len - 0.05:
            cyl(f'{prefix}_flute{i}', (0, yy, bore_z), (0, yy + 0.040, bore_z), 0.0168, 'steel_mid', seg=14)
    cyl(prefix + '_muzzle', (0, 0.205 + barrel_len - 0.012, bore_z), (0, 0.205 + barrel_len + 0.060, bore_z), 0.0225, 'steel_dark', seg=16)
    for i in range(2):
        box(f'{prefix}_mzslot{i}', (0, 0.205 + barrel_len + 0.012 + i * 0.024, bore_z), (0.050, 0.012, 0.016), 'black', bevel=0.002, seg=1)
    cyl(prefix + '_bore', (0, 0.205 + barrel_len + 0.060, bore_z), (0, 0.205 + barrel_len + 0.063, bore_z), 0.012, 'black', seg=14)
    # затвор справа
    cyl(prefix + '_bolt', (0.022, 0.080, bore_z + 0.006), (0.062, 0.080, bore_z + 0.006), 0.008, 'steel_mid', seg=10)
    box(prefix + '_bolthandle', (0.068, 0.080, bore_z + 0.002), (0.024, 0.020, 0.016), 'steel_dark', bevel=0.004, seg=1)
    # магазин
    box(prefix + '_mag', (0, 0.095, -0.060), (0.040, 0.075, 0.125), 'S1', bevel=0.006, seg=2)
    box(prefix + '_magbase', (0, 0.095, -0.128), (0.044, 0.080, 0.014), 'steel_dark', bevel=0.003, seg=1)
    # рукоять, спуск
    grip_pts = [(-0.086, -0.004), (-0.036, -0.004), (-0.030, -0.036), (-0.044, -0.086),
                (-0.066, -0.140), (-0.104, -0.132), (-0.086, -0.080), (-0.074, -0.036)]
    profile(prefix + '_grip', grip_pts, 0.036, 'polymer', plane='YZ', bevel=0.007, seg=2)
    sweep(prefix + '_guard', [(0, 0.072, -0.012), (0, 0.082, -0.040), (0, 0.062, -0.058),
                              (0, 0.022, -0.058), (0, -0.004, -0.038)], 0.0045, 'steel_dark', sides=8)
    box(prefix + '_trigger', (0, 0.040, -0.030), (0.008, 0.010, 0.030), 'steel_mid', bevel=0.003, seg=1, rot=(-0.22, 0, 0))
    # приклады
    if stock_style == 'awm':
        # AWM: рама с большим вырезом под большой палец, регулируемый затыльник, щека
        box(prefix + '_stock_top', (0, -0.190, 0.050), (0.044, 0.300, 0.040), 'S1', bevel=0.010, seg=2)
        box(prefix + '_stock_low', (0, -0.170, -0.036), (0.040, 0.260, 0.034), 'S1', bevel=0.009, seg=2, rot=(-0.08, 0, 0))
        box(prefix + '_stock_rear', (0, -0.342, 0.016), (0.048, 0.060, 0.150), 'S1', bevel=0.010, seg=2)
        box(prefix + '_buttpad', (0, -0.376, 0.016), (0.050, 0.018, 0.156), 'rubber', bevel=0.006, seg=1)
        box(prefix + '_cheek', (0, -0.190, 0.086), (0.050, 0.180, 0.028), 'S4', bevel=0.009, seg=2)
        box(prefix + '_forend', (0, 0.235, 0.008), (0.044, 0.160, 0.046), 'S1', bevel=0.010, seg=2)
        for i in range(3):
            box(f'{prefix}_stripe{i}', (0.0232, 0.185 + i * 0.032, 0.012), (0.0022, 0.012, 0.040), 'S2', bevel=0.001, seg=1, rot=(-0.18, 0, 0))
            box(f'{prefix}_stripel{i}', (-0.0232, 0.185 + i * 0.032, 0.012), (0.0022, 0.012, 0.040), 'S2', bevel=0.001, seg=1, rot=(-0.18, 0, 0))
    elif stock_style == 'retrib':
        # AWP Retribution: угловатый красный приклад с вырезом и белой вставкой
        prof = [(-0.050, 0.088), (-0.050, -0.030), (-0.100, -0.060), (-0.220, -0.030), (-0.360, -0.066),
                (-0.392, -0.058), (-0.392, 0.094), (-0.330, 0.100), (-0.250, 0.064), (-0.160, 0.086), (-0.090, 0.098)]
        profile(prefix + '_stock', prof, 0.048, 'S1', plane='YZ', bevel=0.010, seg=2)
        profile(prefix + '_stock_in', [(-0.130, 0.060), (-0.130, 0.010), (-0.300, -0.012), (-0.300, 0.066)], 0.052, 'S4', plane='YZ', bevel=0.006, seg=1)
        box(prefix + '_butt', (0, -0.398, 0.020), (0.050, 0.016, 0.166), 'rubber', bevel=0.005, seg=1)
        box(prefix + '_cheek', (0, -0.230, 0.112), (0.046, 0.190, 0.024), 'S2', bevel=0.007, seg=2)
        box(prefix + '_forend', (0, 0.235, 0.012), (0.046, 0.170, 0.050), 'S1', bevel=0.010, seg=2)
        box(prefix + '_forend_top', (0, 0.250, 0.044), (0.034, 0.140, 0.016), 'S2', bevel=0.004, seg=1)
        box(prefix + '_bolt_plate', (0.0255, 0.095, 0.020), (0.004, 0.090, 0.030), 'S2', bevel=0.002, seg=1)
    else:
        # M40: классическое охотничье ложе с гребнем
        prof = [(-0.060, 0.084), (-0.060, -0.012), (-0.110, -0.046), (-0.240, -0.052), (-0.375, -0.072),
                (-0.398, -0.062), (-0.398, 0.046), (-0.350, 0.070), (-0.250, 0.070), (-0.170, 0.094), (-0.080, 0.090)]
        profile(prefix + '_stock', prof, 0.044, 'S1', plane='YZ', bevel=0.010, seg=2)
        box(prefix + '_butt', (0, -0.404, -0.010), (0.048, 0.018, 0.128), 'rubber', bevel=0.006, seg=1)
        box(prefix + '_cheek', (0, -0.235, 0.084), (0.046, 0.180, 0.026), 'S2', bevel=0.008, seg=2)
        box(prefix + '_forend', (0, 0.250, 0.018), (0.046, 0.230, 0.050), 'S1', bevel=0.012, seg=2)
        box(prefix + '_forend_tip', (0, 0.372, 0.020), (0.040, 0.050, 0.044), 'S2', bevel=0.008, seg=2)
        box(prefix + '_floorplate', (0, 0.075, -0.058), (0.036, 0.110, 0.012), 'steel_dark', bevel=0.003, seg=1)
        box(prefix + '_bottommetal', (0, 0.030, -0.030), (0.034, 0.090, 0.016), 'steel_dark', bevel=0.003, seg=1)
    # оптика
    _scope(prefix + '_scope', y=0.105, z=bore_z + 0.070, length=0.27 if stock_style != 'retrib' else 0.29, r=0.027 if stock_style != 'retrib' else 0.030)


def build_awp():
    _sniper_body('awm', 'awm', barrel_len=0.68, bore_z=0.070)
    # складная сошка
    for sx in (-1, 1):
        cyl(f'awm_bipod{sx}', (sx * 0.030, 0.330, 0.000), (sx * 0.125, 0.420, -0.140), 0.0065, 'steel_dark', seg=8)
        box(f'awm_bipodfoot{sx}', (sx * 0.125, 0.420, -0.144), (0.026, 0.030, 0.014), 'rubber', bevel=0.004, seg=1)


def build_m110():
    _sniper_body('awpr', 'retrib', barrel_len=0.68, bore_z=0.070)
    for sx in (-1, 1):
        cyl(f'awpr_bipod{sx}', (sx * 0.032, 0.320, 0.004), (sx * 0.130, 0.400, -0.145), 0.0065, 'steel_dark', seg=8)


def build_m40():
    _sniper_body('m40', 'm40', barrel_len=0.66, bore_z=0.068)


def _m4_base(prefix='m4', supp=False):
    # верхний и нижний ресиверы
    box(prefix + '_upper', (0, 0.080, 0.055), (0.044, 0.260, 0.052), 'S1', bevel=0.007, seg=2)
    box(prefix + '_lower', (0, 0.050, 0.016), (0.040, 0.210, 0.038), 'S1', bevel=0.006, seg=2)
    box(prefix + '_rail', (0, 0.095, 0.086), (0.024, 0.290, 0.010), 'steel_dark', bevel=0.002, seg=1)
    for i in range(12):
        box(f'{prefix}_railt{i}', (0, -0.035 + i * 0.024, 0.093), (0.026, 0.011, 0.006), 'steel_dark', bevel=0.001, seg=1)
    # задний прицел / рукоятка для переноски
    sweep(prefix + '_carry', [(0, 0.130, 0.100), (0, 0.130, 0.142), (0, 0.210, 0.142), (0, 0.210, 0.100)], 0.0075, 'steel_dark', sides=8)
    box(prefix + '_rear_sight', (0, -0.020, 0.102), (0.026, 0.030, 0.022), 'steel_dark', bevel=0.003, seg=1)
    cyl(prefix + '_rear_knob', (0.020, -0.020, 0.102), (0.036, -0.020, 0.102), 0.006, 'steel_mid', seg=10)
    # ствол, цевьё с рельсами, треугольная мушка
    cyl(prefix + '_barrel', (0, 0.210, 0.055), (0, 0.560, 0.055), 0.0105, 'steel_dark', seg=14)
    for i in range(6):
        yy = 0.245 + i * 0.044
        box(f'{prefix}_hg_rib{i}', (0, yy, 0.036), (0.052, 0.014, 0.054), 'S1', bevel=0.003, seg=1)
    box(prefix + '_hg_rail_l', (-0.0285, 0.350, 0.038), (0.006, 0.240, 0.016), 'steel_dark', bevel=0.002, seg=1)
    box(prefix + '_hg_rail_r', (0.0285, 0.350, 0.038), (0.006, 0.240, 0.016), 'steel_dark', bevel=0.002, seg=1)
    box(prefix + '_fsight_base', (0, 0.475, 0.070), (0.030, 0.036, 0.030), 'steel_dark', bevel=0.004, seg=1)
    for sx in (-1, 1):
        box(f'{prefix}_fsight_ear{sx}', (sx * 0.011, 0.480, 0.104), (0.008, 0.020, 0.040), 'gunmetal', bevel=0.003, seg=1, rot=(0, sx * 0.10, 0))
    cyl(prefix + '_fsight_post', (0, 0.482, 0.085), (0, 0.482, 0.118), 0.0024, 'steel_light', seg=8)
    cyl(prefix + '_muzzle', (0, 0.545, 0.055), (0, 0.605, 0.055), 0.0165, 'steel_dark', seg=14)
    for i in range(3):
        box(f'{prefix}_mzslot{i}', (0, 0.562 + i * 0.014, 0.055), (0.030, 0.006, 0.016), 'black', bevel=0.001, seg=1)
    if supp:
        cyl(prefix + '_supp', (0, 0.600, 0.055), (0, 0.860, 0.055), 0.0225, 'gunmetal', seg=16)
        for i, yy in enumerate((0.640, 0.700, 0.760, 0.820)):
            cyl(f'{prefix}_sup_ring{i}', (0, yy, 0.055), (0, yy + 0.008, 0.055), 0.0242, 'steel_dark', seg=16)
    # магазин STANAG (изогнутый)
    mag = [(0.070, 0.000), (0.130, 0.000), (0.154, -0.060), (0.180, -0.125), (0.206, -0.185),
           (0.198, -0.212), (0.168, -0.208), (0.150, -0.170), (0.124, -0.110), (0.094, -0.050), (0.066, -0.022)]
    profile(prefix + '_mag', mag, 0.036, 'S1', plane='YZ', bevel=0.005, seg=2)
    box(prefix + '_magbase', (0, 0.194, -0.214), (0.040, 0.050, 0.010), 'steel_dark', bevel=0.003, seg=1, rot=(0.28, 0, 0))
    # рукоять, спуск
    grip = [(-0.075, -0.005), (-0.028, -0.005), (-0.024, -0.040), (-0.040, -0.090), (-0.060, -0.140), (-0.098, -0.132), (-0.078, -0.070), (-0.066, -0.032)]
    profile(prefix + '_grip', grip, 0.034, 'S1', plane='YZ', bevel=0.006, seg=2)
    sweep(prefix + '_guard', [(0, 0.060, -0.006), (0, 0.070, -0.036), (0, 0.052, -0.056), (0, 0.014, -0.056), (0, -0.010, -0.036)], 0.0045, 'steel_dark', sides=8)
    box(prefix + '_trigger', (0, 0.032, -0.030), (0.008, 0.010, 0.028), 'steel_mid', bevel=0.003, seg=1, rot=(-0.22, 0, 0))
    # телескопический приклад
    cyl(prefix + '_buffer', (0, -0.055, 0.058), (0, -0.330, 0.058), 0.0165, 'steel_dark', seg=14)
    for i in range(4):
        cyl(f'{prefix}_bufring{i}', (0, -0.080 - i * 0.060, 0.058), (0, -0.086 - i * 0.060, 0.058), 0.018, 'steel_mid', seg=14)
    box(prefix + '_stock', (0, -0.300, 0.020), (0.044, 0.160, 0.072), 'S1', bevel=0.010, seg=2)
    box(prefix + '_stock_top', (0, -0.300, 0.064), (0.038, 0.150, 0.028), 'S1', bevel=0.008, seg=2)
    box(prefix + '_butt', (0, -0.386, 0.020), (0.048, 0.020, 0.122), 'rubber', bevel=0.006, seg=1)
    box(prefix + '_stock_stripe', (0.0238, -0.300, 0.026), (0.0022, 0.110, 0.020), 'S2', bevel=0.001, seg=1)
    box(prefix + '_stock_stripe_l', (-0.0238, -0.300, 0.026), (0.0022, 0.110, 0.020), 'S2', bevel=0.001, seg=1)


def build_m4a4():
    _m4_base('m4a4', supp=False)


def build_m4a1():
    _m4_base('m4a1', supp=True)


def build_mp5():
    """UMP-45 Winged: полимерный корпус, складной приклад, прямой магазин, планка."""
    box('ump_body', (0, 0.085, 0.040), (0.058, 0.330, 0.090), 'S1', bevel=0.010, seg=2)
    box('ump_top', (0, 0.080, 0.094), (0.034, 0.300, 0.016), 'steel_dark', bevel=0.004, seg=1)
    for i in range(10):
        box(f'ump_railt{i}', (0, -0.045 + i * 0.026, 0.106), (0.030, 0.012, 0.007), 'steel_dark', bevel=0.001, seg=1)
    box('ump_eject', (0.030, 0.115, 0.056), (0.0025, 0.055, 0.028), 'black', bevel=0.001, seg=1)
    box('ump_bolt', (0.0, 0.070, 0.070), (0.064, 0.020, 0.018), 'steel_mid', bevel=0.003, seg=1)
    box('ump_charge', (0.040, 0.070, 0.070), (0.022, 0.024, 0.014), 'steel_dark', bevel=0.004, seg=1)
    # ствол и дульник
    cyl('ump_barrel', (0, 0.240, 0.052), (0, 0.470, 0.052), 0.0115, 'steel_dark', seg=14)
    cyl('ump_muzzle', (0, 0.450, 0.052), (0, 0.495, 0.052), 0.0175, 'steel_dark', seg=14)
    box('ump_fsight', (0, 0.415, 0.070), (0.024, 0.030, 0.024), 'steel_dark', bevel=0.004, seg=1)
    box('ump_rsight', (0, -0.040, 0.110), (0.026, 0.030, 0.028), 'steel_dark', bevel=0.004, seg=1)
    # цевьё с накладками S2 и отверстиями
    box('ump_forend', (0, 0.300, 0.030), (0.060, 0.120, 0.070), 'S2', bevel=0.008, seg=2)
    for i in range(4):
        box(f'ump_fvent{i}', (0.031, 0.262 + i * 0.026, 0.040), (0.0025, 0.014, 0.024), 'black', bevel=0.001, seg=1)
        box(f'ump_fventl{i}', (-0.031, 0.262 + i * 0.026, 0.040), (0.0025, 0.014, 0.024), 'black', bevel=0.001, seg=1)
    # магазин прямой длинный
    box('ump_mag', (0, 0.090, -0.120), (0.034, 0.064, 0.260), 'S2', bevel=0.006, seg=2, rot=(-0.06, 0, 0))
    for i in range(5):
        box(f'ump_magrib{i}', (0, 0.070 + i * 0.010, -0.020 - i * 0.050), (0.037, 0.030, 0.012), 'S1', bevel=0.003, seg=1, rot=(-0.06, 0, 0))
    box('ump_magbase', (0, 0.104, -0.258), (0.038, 0.070, 0.012), 'steel_dark', bevel=0.003, seg=1, rot=(-0.06, 0, 0))
    # рукоять, скоба
    grip = [(-0.095, -0.008), (-0.040, -0.008), (-0.030, -0.044), (-0.044, -0.100), (-0.064, -0.155), (-0.104, -0.146), (-0.086, -0.088), (-0.076, -0.040)]
    profile('ump_grip', grip, 0.038, 'S1', plane='YZ', bevel=0.007, seg=2)
    sweep('ump_guard', [(0, 0.080, -0.010), (0, 0.092, -0.042), (0, 0.070, -0.064), (0, 0.022, -0.064), (0, -0.010, -0.040)], 0.0050, 'steel_dark', sides=8)
    box('ump_trigger', (0, 0.046, -0.034), (0.008, 0.010, 0.032), 'steel_mid', bevel=0.003, seg=1, rot=(-0.22, 0, 0))
    # складной скелетный приклад
    box('ump_stock_top', (0, -0.220, 0.062), (0.024, 0.280, 0.018), 'S1', bevel=0.005, seg=2)
    box('ump_stock_bot', (0, -0.220, 0.000), (0.024, 0.280, 0.018), 'S1', bevel=0.005, seg=2, rot=(0.06, 0, 0))
    box('ump_stock_rear', (0, -0.360, 0.034), (0.032, 0.030, 0.140), 'S2', bevel=0.007, seg=2)
    box('ump_butt', (0, -0.382, 0.030), (0.038, 0.018, 0.150), 'rubber', bevel=0.005, seg=1)
    box('ump_stock_mid', (0, -0.230, 0.030), (0.020, 0.024, 0.062), 'S2', bevel=0.004, seg=1)
    box('ump_accent', (0.0302, 0.050, 0.070), (0.0025, 0.080, 0.016), 'S2', bevel=0.001, seg=1)
    box('ump_accent_l', (-0.0302, 0.050, 0.070), (0.0025, 0.080, 0.016), 'S2', bevel=0.001, seg=1)


def build_galil():
    """FN FAL Acid Carbon: длинная винтовка с рукояткой для переноски, деревянным/полимерным цевьём и прямым магазином."""
    box('fal_recv', (0, 0.080, 0.045), (0.050, 0.320, 0.070), 'S1', bevel=0.009, seg=2)
    box('fal_top', (0, 0.080, 0.082), (0.036, 0.300, 0.014), 'steel_dark', bevel=0.003, seg=1)
    # длинный ствол и пламегаситель
    cyl('fal_barrel', (0, 0.240, 0.048), (0, 0.660, 0.048), 0.0115, 'steel_dark', seg=14)
    cyl('fal_muzzle', (0, 0.650, 0.048), (0, 0.705, 0.048), 0.0165, 'steel_dark', seg=14)
    for i in range(2):
        box(f'fal_mzslot{i}', (0, 0.668 + i * 0.016, 0.048), (0.030, 0.006, 0.018), 'black', bevel=0.001, seg=1)
    cyl('fal_gas', (0, 0.440, 0.076), (0, 0.440, 0.076), 0.001, 'steel_dark', seg=6)
    box('fal_gasblock', (0, 0.430, 0.060), (0.028, 0.040, 0.052), 'steel_dark', bevel=0.005, seg=2)
    cyl('fal_gastube', (0, 0.250, 0.074), (0, 0.440, 0.074), 0.0095, 'steel_dark', seg=12)
    # рукоятка для переноски
    sweep('fal_carry', [(-0.008, 0.150, 0.100), (-0.014, 0.155, 0.148), (-0.014, 0.310, 0.148), (-0.008, 0.315, 0.100)], 0.0085, 'S1', sides=8)
    box('fal_carry_front', (-0.010, 0.315, 0.092), (0.026, 0.030, 0.028), 'steel_dark', bevel=0.004, seg=1)
    box('fal_carry_rear', (-0.010, 0.150, 0.092), (0.026, 0.030, 0.028), 'steel_dark', bevel=0.004, seg=1)
    # прицельные
    box('fal_rsight', (0, -0.010, 0.100), (0.030, 0.040, 0.026), 'steel_dark', bevel=0.004, seg=1)
    box('fal_fsight', (0, 0.520, 0.072), (0.026, 0.036, 0.032), 'steel_dark', bevel=0.004, seg=1)
    cyl('fal_fpost', (0, 0.524, 0.082), (0, 0.524, 0.112), 0.0025, 'steel_light', seg=8)
    # цевьё с прорезями (S2 — кислотный акцент)
    box('fal_hg', (0, 0.340, 0.036), (0.052, 0.190, 0.062), 'S1', bevel=0.008, seg=2)
    for i in range(5):
        box(f'fal_hgvent{i}', (0.027, 0.280 + i * 0.030, 0.038), (0.0025, 0.018, 0.014), 'black', bevel=0.001, seg=1)
        box(f'fal_hgventl{i}', (-0.027, 0.280 + i * 0.030, 0.038), (0.0025, 0.018, 0.014), 'black', bevel=0.001, seg=1)
    box('fal_hgpaint_top', (0, 0.340, 0.068), (0.044, 0.110, 0.010), 'S2', bevel=0.003, seg=1)
    box('fal_recv_stripe', (0.0258, 0.115, 0.060), (0.0025, 0.060, 0.018), 'S2', bevel=0.001, seg=1)
    box('fal_recv_stripe_l', (-0.0258, 0.115, 0.060), (0.0025, 0.060, 0.018), 'S2', bevel=0.001, seg=1)
    # прямой магазин
    profile('fal_mag', [(0.092, -0.002), (0.155, -0.002), (0.160, -0.210), (0.104, -0.212), (0.090, -0.050)], 0.038, 'S1', plane='YZ', bevel=0.005, seg=2)
    box('fal_magbase', (0, 0.132, -0.214), (0.042, 0.064, 0.012), 'steel_dark', bevel=0.003, seg=1)
    box('fal_magstripe', (0, 0.126, -0.130), (0.040, 0.010, 0.070), 'S2', bevel=0.002, seg=1)
    # пистолетная рукоять и спуск
    profile('fal_grip', [(-0.095, -0.008), (-0.044, -0.008), (-0.032, -0.044), (-0.046, -0.098), (-0.068, -0.152), (-0.108, -0.144), (-0.090, -0.088), (-0.080, -0.040)], 0.038, 'S1', plane='YZ', bevel=0.007, seg=2)
    sweep('fal_guard', [(0, 0.072, -0.010), (0, 0.082, -0.040), (0, 0.062, -0.058), (0, 0.020, -0.058), (0, -0.008, -0.040)], 0.0048, 'steel_dark', sides=8)
    box('fal_trigger', (0, 0.036, -0.032), (0.008, 0.010, 0.030), 'steel_mid', bevel=0.003, seg=1, rot=(-0.22, 0, 0))
    # приклад
    profile('fal_stock', [(-0.065, 0.084), (-0.065, 0.004), (-0.120, -0.016), (-0.390, -0.060), (-0.410, -0.052), (-0.410, 0.038), (-0.360, 0.062), (-0.200, 0.070), (-0.100, 0.086)], 0.042, 'S1', plane='YZ', bevel=0.010, seg=2)
    box('fal_butt', (0, -0.418, -0.006), (0.046, 0.018, 0.108), 'rubber', bevel=0.005, seg=1)
    box('fal_stock_pad', (0, -0.330, 0.052), (0.044, 0.090, 0.016), 'S2', bevel=0.004, seg=1)


def build_pistol():
    """Тяжёлый пистолет с длинным синим затвором и тёмной рамкой (референс 11)."""
    # рамка и рукоять
    box('p9_frame', (0, 0.030, 0.018), (0.036, 0.210, 0.036), 'polymer', bevel=0.005, seg=2)
    profile('p9_grip', [(-0.100, 0.004), (-0.044, 0.004), (-0.034, -0.030), (-0.048, -0.094), (-0.070, -0.172), (-0.112, -0.165), (-0.092, -0.080), (-0.082, -0.030)], 0.038, 'polymer', plane='YZ', bevel=0.007, seg=2)
    for i in range(3):
        box(f'p9_grip_rib{i}', (0.020, -0.070, -0.070 - i * 0.030), (0.003, 0.034, 0.014), 'rubber', bevel=0.002, seg=1, rot=(0.20, 0, 0))
    # длинный затвор (S1 — синий)
    profile('p9_slide', [(-0.118, 0.036), (-0.118, 0.074), (-0.060, 0.082), (0.150, 0.078), (0.205, 0.058), (0.210, 0.036), (0.160, 0.030), (-0.060, 0.030)], 0.040, 'S1', plane='YZ', bevel=0.006, seg=2)
    box('p9_slide_inlay', (0, 0.060, 0.058), (0.041, 0.190, 0.016), 'S2', bevel=0.003, seg=2)
    box('p9_slide_dark', (0.0202, 0.000, 0.072), (0.0025, 0.090, 0.010), 'S4', bevel=0.001, seg=1)
    box('p9_slide_dark_l', (-0.0202, 0.000, 0.072), (0.0025, 0.090, 0.010), 'S4', bevel=0.001, seg=1)
    for i in range(5):
        box(f'p9_serr{i}', (0.0206, -0.100 + i * 0.010, 0.058), (0.0025, 0.004, 0.032), 'steel_dark', bevel=0.0008, seg=1)
        box(f'p9_serrl{i}', (-0.0206, -0.100 + i * 0.010, 0.058), (0.0025, 0.004, 0.032), 'steel_dark', bevel=0.0008, seg=1)
    box('p9_eject', (0.0208, 0.070, 0.060), (0.0025, 0.050, 0.016), 'black', bevel=0.001, seg=1)
    cyl('p9_barrel', (0, 0.206, 0.046), (0, 0.240, 0.046), 0.0115, 'steel_dark', seg=12)
    cyl('p9_bore', (0, 0.238, 0.046), (0, 0.242, 0.046), 0.0075, 'black', seg=10)
    box('p9_fsight', (0, 0.185, 0.084), (0.010, 0.018, 0.012), 'steel_dark', bevel=0.002, seg=1)
    box('p9_rsight', (0, -0.090, 0.086), (0.024, 0.020, 0.014), 'steel_dark', bevel=0.002, seg=1)
    sweep('p9_guard', [(0, 0.060, -0.006), (0, 0.072, -0.040), (0, 0.048, -0.062), (0, 0.010, -0.060), (0, -0.014, -0.036)], 0.0050, 'polymer', sides=8)
    box('p9_trigger', (0, 0.028, -0.034), (0.008, 0.010, 0.030), 'steel_mid', bevel=0.003, seg=1, rot=(-0.22, 0, 0))
    box('p9_magbase', (0, -0.094, -0.176), (0.040, 0.054, 0.014), 'steel_dark', bevel=0.003, seg=1, rot=(0.20, 0, 0))
