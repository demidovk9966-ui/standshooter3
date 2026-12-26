# -*- coding: utf-8 -*-
"""Новое оружие 2.5: дробовики, пулемёт, снайперки и гранаты (Blender 4.5 LTS)."""
import math
from lib_geometry import box, cyl, sweep, torus, loft, profile, blade, tag
from models_arsenal import _pistol_grip, _rifle_grip, _scope


def _shotgun_base(name, style='nova', mat='S1'):
    box(name + '_recv', (0, 0.030, 0.026), (0.050, 0.230, 0.076), 'gunmetal', bevel=0.010, seg=2)
    box(name + '_accent', (0, 0.020, 0.026), (0.053, 0.060, 0.022), 'S2', bevel=0.004, seg=1)
    _rifle_grip(name, 'polymer')
    if style == 'sawed':
        for sx in (-1, 1):
            cyl(f'{name}_barrel{abs(sx)}', (sx * 0.013, 0.12, 0.042), (sx * 0.013, 0.340, 0.042), 0.0155, 'steel_dark', seg=12)
            cyl(f'{name}_bore{abs(sx)}', (sx * 0.013, 0.340, 0.042), (sx * 0.013, 0.344, 0.042), 0.0115, 'black', seg=10)
        box(name + '_fore', (0, 0.185, 0.008), (0.070, 0.095, 0.040), mat, bevel=0.012, seg=2)
        box(name + '_butt', (0, -0.135, 0.015), (0.048, 0.030, 0.095), 'rubber', bevel=0.007, seg=1)
        box(name + '_stock', (0, -0.095, 0.035), (0.040, 0.090, 0.050), mat, bevel=0.009, seg=2)
        return
    # длинный ствол и магазинная трубка
    b_len = 0.52 if style == 'nova' else 0.48
    cyl(name + '_barrel', (0, 0.13, 0.048), (0, 0.13 + b_len, 0.048), 0.0155, 'steel_dark', seg=12)
    cyl(name + '_tube', (0, 0.13, 0.014), (0, 0.13 + b_len * 0.88, 0.014), 0.0135, 'steel_mid', seg=12)
    cyl(name + '_cap', (0, 0.13 + b_len * 0.86, 0.014), (0, 0.13 + b_len * 0.90, 0.014), 0.0155, 'steel_dark', seg=12)
    # цевьё-помпа
    box(name + '_pump', (0, 0.255, 0.012), (0.058, 0.165, 0.046), mat, bevel=0.012, seg=2)
    for i in range(4):
        box(f'{name}_prib{i}', (0, 0.205 + i * 0.032, -0.004), (0.052, 0.012, 0.008), 'rubber', bevel=0.002, seg=1)
    if style == 'spas':
        # кожух ствола и складной приклад
        for i in range(5):
            box(f'{name}_shield{i}', (0, 0.16 + i * 0.060, 0.048), (0.040, 0.018, 0.038), 'steel_dark', bevel=0.004, seg=1)
        box(name + '_stock', (0, -0.150, 0.040), (0.040, 0.190, 0.060), mat, bevel=0.008, seg=1)
        box(name + '_butt', (0, -0.250, 0.022), (0.046, 0.026, 0.105), 'rubber', bevel=0.006, seg=1)
        box(name + '_sight', (0, 0.500, 0.078), (0.012, 0.030, 0.026), 'steel_dark', bevel=0.003, seg=1)
    else:
        box(name + '_stock', (0, -0.170, 0.036), (0.044, 0.220, 0.072), mat, bevel=0.010, seg=2)
        box(name + '_butt', (0, -0.288, 0.015), (0.048, 0.026, 0.115), 'rubber', bevel=0.007, seg=1)
        box(name + '_cheek', (0, -0.175, 0.074), (0.048, 0.120, 0.018), 'S2', bevel=0.006, seg=1)
        box(name + '_fs', (0, 0.13 + b_len - 0.025, 0.072), (0.008, 0.016, 0.018), 'steel_mid', bevel=0.002, seg=1)


def build_nova(): _shotgun_base('nova', 'nova', 'S1')
def build_sawedoff(): _shotgun_base('sawedoff', 'sawed', 'S1')
def build_spas12(): _shotgun_base('spas12', 'spas', 'S1')


def build_m249():
    name = 'm249'
    box(name + '_recv', (0, 0.030, 0.028), (0.060, 0.320, 0.090), 'gunmetal', bevel=0.012, seg=2)
    box(name + '_top', (0, 0.040, 0.076), (0.040, 0.260, 0.022), 'steel_dark', bevel=0.006, seg=1)
    _rifle_grip(name, 'polymer')
    # длинный ствол с кожухом
    cyl(name + '_barrel', (0, 0.18, 0.036), (0, 0.70, 0.036), 0.0145, 'steel_dark', seg=12)
    cyl(name + '_shroud', (0, 0.20, 0.036), (0, 0.44, 0.036), 0.026, 'steel_dark', seg=12)
    for i in range(5):
        box(f'{name}_vent{i}', (0, 0.230 + i * 0.042, 0.036), (0.054, 0.016, 0.018), 'black', bevel=0.002, seg=1)
    cyl(name + '_muzzle', (0, 0.690, 0.036), (0, 0.740, 0.036), 0.021, 'steel_dark', seg=12)
    box(name + '_muzslot', (0, 0.715, 0.036), (0.044, 0.018, 0.012), 'black', bevel=0.002, seg=1)
    # короб с патронами
    box(name + '_ammo', (-0.055, 0.085, -0.075), (0.080, 0.150, 0.135), 'S2', bevel=0.012, seg=2)
    box(name + '_ammolid', (-0.055, 0.085, -0.010), (0.086, 0.156, 0.020), 'steel_dark', bevel=0.005, seg=1)
    box(name + '_ammobelt', (-0.010, 0.085, 0.000), (0.040, 0.060, 0.055), 'brass', bevel=0.006, seg=1, rot=(0, 0.25, 0))
    # сошки
    for sx in (-1, 1):
        cyl(f'{name}_bipod{abs(sx)}', (sx * 0.040, 0.46, 0.020), (sx * 0.150, 0.50, -0.190), 0.008, 'steel_dark', seg=8)
        box(f'{name}_bipodfoot{abs(sx)}', (sx * 0.150, 0.50, -0.195), (0.030, 0.035, 0.018), 'rubber', bevel=0.004, seg=1)
    # приклад с вырезом
    box(name + '_stocktop', (0, -0.190, 0.060), (0.042, 0.240, 0.050), 'S1', bevel=0.010, seg=2)
    box(name + '_stocklow', (0, -0.200, 0.000), (0.036, 0.220, 0.036), 'S1', bevel=0.008, seg=1, rot=(0.10, 0, 0))
    box(name + '_butt', (0, -0.310, 0.030), (0.048, 0.026, 0.140), 'rubber', bevel=0.007, seg=1)
    _scope(name + '_scope', y=0.050, z=0.132, length=0.22)
    box(name + '_accent', (0, 0.040, 0.028), (0.063, 0.060, 0.022), 'S2', bevel=0.004, seg=1)


def _sniper_base(name, style='m40', mat='S1'):
    # корпус и ложа
    box(name + '_recv', (0, 0.040, 0.030), (0.052, 0.300, 0.072), 'gunmetal', bevel=0.010, seg=2)
    _rifle_grip(name, 'polymer')
    # приклад
    if style == 'barrett':
        box(name + '_stock', (0, -0.195, 0.030), (0.050, 0.260, 0.090), mat, bevel=0.012, seg=2)
        box(name + '_cheek', (0, -0.190, 0.082), (0.052, 0.190, 0.026), 'rubber', bevel=0.008, seg=1)
        box(name + '_butt', (0, -0.332, 0.015), (0.054, 0.030, 0.140), 'rubber', bevel=0.008, seg=1)
    else:
        box(name + '_stock', (0, -0.185, 0.025), (0.044, 0.240, 0.082), mat, bevel=0.012, seg=2)
        box(name + '_cheek', (0, -0.180, 0.074), (0.048, 0.160, 0.024), 'S2', bevel=0.007, seg=1)
        box(name + '_butt', (0, -0.315, 0.010), (0.050, 0.026, 0.128), 'rubber', bevel=0.007, seg=1)
    # длинный ствол
    b_len = {'m40': 0.56, 'awp': 0.60, 'm110': 0.48, 'barrett': 0.62}.get(style, 0.56)
    r = 0.015 if style in ('awp', 'barrett') else 0.012
    cyl(name + '_barrel', (0, 0.18, 0.038), (0, 0.18 + b_len, 0.038), r, 'steel_dark', seg=14)
    if style in ('awp', 'barrett'):
        cyl(name + '_muzzle', (0, 0.18 + b_len - 0.01, 0.038), (0, 0.18 + b_len + 0.075, 0.038), r * 1.55, 'steel_dark', seg=14)
        for i in range(2):
            box(f'{name}_mzslot{i}', (0, 0.18 + b_len + 0.018 + i * 0.030, 0.038), (0.046, 0.013, 0.018), 'black', bevel=0.002, seg=1)
    else:
        cyl(name + '_muzzle', (0, 0.18 + b_len - 0.01, 0.038), (0, 0.18 + b_len + 0.035, 0.038), r * 1.25, 'steel_mid', seg=12)
    # затвор и рукоять
    cyl(name + '_bolt', (0.020, 0.035, 0.050), (0.060, 0.035, 0.050), 0.008, 'steel_mid', seg=10)
    box(name + '_bolth', (0.063, 0.035, 0.048), (0.026, 0.020, 0.016), 'steel_dark', bevel=0.004, seg=1)
    # магазин
    box(name + '_mag', (0, 0.080, -0.080), (0.038, 0.060, 0.130), 'S2', bevel=0.006, seg=1)
    box(name + '_magbase', (0, 0.080, -0.150), (0.042, 0.066, 0.016), 'steel_dark', bevel=0.003, seg=1)
    # оптика
    _scope(name + '_scope', y=0.070, z=0.130, length=0.26 if style != 'barrett' else 0.30, r=0.029 if style != 'm40' else 0.026)
    # сошки для крупных
    if style in ('awp', 'barrett', 'm110'):
        for sx in (-1, 1):
            cyl(f'{name}_bipod{abs(sx)}', (sx * 0.035, 0.40, 0.018), (sx * 0.130, 0.45, -0.150), 0.007, 'steel_dark', seg=8)
    box(name + '_accent', (0, 0.020, 0.030), (0.055, 0.060, 0.020), 'S2', bevel=0.004, seg=1)


def build_m40(): _sniper_base('m40', 'm40', 'S1')
def build_awp(): _sniper_base('awp', 'awp', 'S1')
def build_m110(): _sniper_base('m110', 'm110', 'S1')
def build_barrett(): _sniper_base('barrett', 'barrett', 'S1')


def build_grenade_he():
    loft('he_body', [(-0.060, 0.0, 0.010, 0.010), (-0.050, 0.0, 0.030, 0.030), (0.000, 0.0, 0.038, 0.038),
                     (0.045, 0.0, 0.030, 0.030), (0.060, 0.0, 0.014, 0.014)], 'S2', seg=14)
    cyl('he_cap', (0, 0, 0.060), (0, 0, 0.086), 0.015, 'steel_dark', seg=12)
    cyl('he_pin', (0.020, 0, 0.075), (0.036, 0, 0.075), 0.004, 'brass', seg=8)
    torus('he_ring', (0.044, 0, 0.075), (0, 1, 0), 0.017, 0.004, 'steel_mid', 16, 8)


def build_grenade_flash():
    cyl('fl_body', (0, 0, -0.070), (0, 0, 0.055), 0.026, 'steel_dark', seg=14)
    for i in range(3):
        cyl(f'fl_band{i}', (0, 0, -0.045 + i * 0.040), (0, 0, -0.030 + i * 0.040), 0.028, 'S2', seg=14)
    cyl('fl_cap', (0, 0, 0.055), (0, 0, 0.085), 0.016, 'steel_mid', seg=12)
    cyl('fl_pin', (0.020, 0, 0.075), (0.036, 0, 0.075), 0.004, 'brass', seg=8)


def build_grenade_smoke():
    cyl('sm_body', (0, 0, -0.075), (0, 0, 0.050), 0.030, 'S1', seg=14)
    for z in (-0.045, 0.015):
        cyl(f'sm_band{z}', (0, 0, z), (0, 0, z + 0.014), 0.0315, 'steel_dark', seg=14)
    cyl('sm_cap', (0, 0, 0.050), (0, 0, 0.084), 0.018, 'steel_dark', seg=12)
    box('sm_label', (0.0, -0.0305, -0.015), (0.030, 0.004, 0.040), 'S2', bevel=0.001, seg=1)
    cyl('sm_pin', (0.022, 0, 0.074), (0.040, 0, 0.074), 0.004, 'brass', seg=8)


def build_grenade_molotov():
    loft('mo_body', [(-0.085, 0.0, 0.018, 0.018), (-0.070, 0.0, 0.036, 0.036), (0.000, 0.0, 0.038, 0.038),
                     (0.055, 0.0, 0.022, 0.022), (0.085, 0.0, 0.013, 0.013), (0.125, 0.0, 0.013, 0.013)],
         'copper', seg=14)
    loft('mo_label', [(-0.035, 0.0, 0.0388, 0.0388), (0.010, 0.0, 0.0388, 0.0388)], 'S2', seg=14)
    cyl('mo_wick', (0, 0, 0.125), (0.012, 0, 0.190), 0.008, 'rubber', seg=8)
    cyl('mo_flame', (0.012, 0, 0.190), (0.016, 0, 0.220), 0.012, 'lens', seg=8)
