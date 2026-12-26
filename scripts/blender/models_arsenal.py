# -*- coding: utf-8 -*-
"""Новое оружие 2.5: пистолеты, ПП и винтовки (Blender 4.5 LTS)."""
import math
from lib_geometry import box, cyl, sweep, torus, loft, profile, blade, tag


def _pistol_grip(prefix, mat='polymer', cx=0.0):
    grip_pts = [(-0.100, 0.014), (-0.038, 0.014), (-0.058, -0.070), (-0.072, -0.104),
                (-0.128, -0.098), (-0.120, -0.070), (-0.100, -0.006)]
    profile(prefix + '_grip', grip_pts, 0.034, mat, plane='YZ', center_x=cx, bevel=0.007)
    profile(prefix + '_guard', [(0.040, 0.004), (0.045, -0.034), (0.026, -0.055), (-0.004, -0.055),
                                (-0.022, -0.034), (-0.028, 0.004)], 0.018, mat, plane='YZ', center_x=cx, bevel=0.004)
    box(prefix + '_trigger', (cx, 0.020, -0.028), (0.007, 0.010, 0.030), 'steel_dark', bevel=0.002, seg=1, rot=(-0.25, 0, 0))
    box(prefix + '_magbase', (cx, -0.102, -0.112), (0.036, 0.068, 0.014), 'steel_dark', bevel=0.004, seg=1, rot=(-0.22, 0, 0))


def _pistol_slide(prefix, length=0.205, height=0.042, mat='S1', cx=0.0, bevel=0.004):
    y0 = -0.100
    pts = [(y0, 0.030), (y0, 0.030 + height - 0.010), (y0 + 0.018, 0.030 + height),
           (y0 + length - 0.024, 0.030 + height), (y0 + length, 0.030 + height - 0.014), (y0 + length, 0.030)]
    profile(prefix + '_slide', pts, 0.032, mat, plane='YZ', center_x=cx, bevel=bevel)
    for sx in (-1, 1):
        for i in range(5):
            box(f'{prefix}_ser{abs(sx)}{i}', (cx + sx * 0.0168, y0 + 0.030 + i * 0.008, 0.053), (0.0025, 0.0045, 0.032), 'steel_dark', bevel=0.001, seg=1)
    return y0 + length


def _pistol_sights(prefix, front_y=0.090, rear_y=-0.080, z=0.074, cx=0.0):
    box(prefix + '_fs', (cx, front_y, z + 0.007), (0.006, 0.012, 0.014), 'steel_dark', bevel=0.002, seg=1)
    box(prefix + '_rs', (cx, rear_y, z + 0.005), (0.024, 0.014, 0.010), 'steel_dark', bevel=0.002, seg=1)
    for sx in (-1, 1):
        box(f'{prefix}_re{abs(sx)}', (cx + sx * 0.009, rear_y, z + 0.011), (0.007, 0.014, 0.010), 'steel_dark', bevel=0.002, seg=1)


def _pistol_base(name, mat='S1', length=0.205, height=0.042, cx=0.0, barrel_len=0.022, with_sights=True):
    _pistol_grip(name, 'polymer', cx)
    box(name + '_frame', (cx, 0.004, 0.016), (0.034, 0.200, 0.032), 'polymer', bevel=0.005, seg=1)
    box(name + '_front', (cx, 0.066, 0.008), (0.032, 0.074, 0.022), 'polymer', bevel=0.004, seg=1)
    end = _pistol_slide(name, length, height, mat, cx)
    cyl(name + '_barrel', (cx, end - 0.006, 0.052), (cx, end + barrel_len, 0.052), 0.0105, 'steel_mid', seg=12)
    cyl(name + '_muzzle', (cx, end + barrel_len - 0.002, 0.052), (cx, end + barrel_len + 0.002, 0.052), 0.0125, 'steel_dark', seg=12)
    cyl(name + '_bore', (cx, end + barrel_len + 0.001, 0.052), (cx, end + barrel_len + 0.004, 0.052), 0.007, 'black', seg=10)
    if with_sights:
        _pistol_sights(name, front_y=end - 0.018, rear_y=-0.080, z=0.030 + height, cx=cx)
    return end


def build_usp():
    end = _pistol_base('usp', 'S1', length=0.200, height=0.042)
    box('usp_ej', (0.0168, 0.012, 0.055), (0.0025, 0.045, 0.014), 'black', bevel=0.001, seg=1)
    cyl('usp_thread', (0, end + 0.018, 0.052), (0, end + 0.040, 0.052), 0.0135, 'steel_dark', seg=12)
    cyl('usp_suppressor', (0, end + 0.038, 0.052), (0, end + 0.190, 0.052), 0.0195, 'gunmetal', seg=14)
    for i, yy in enumerate((0.055, 0.085, 0.115, 0.145)):
        cyl(f'usp_sup_ring{i}', (0, end + yy, 0.052), (0, end + yy + 0.006, 0.052), 0.0208, 'steel_dark', seg=14)
    box('usp_accent', (0, -0.090, 0.018), (0.036, 0.018, 0.010), 'S2', bevel=0.003, seg=1)


def build_glock():
    end = _pistol_base('glock', 'gunmetal', length=0.190, height=0.040)
    box('glock_ej', (0.0168, 0.010, 0.055), (0.0025, 0.040, 0.013), 'black', bevel=0.001, seg=1)
    box('glock_back', (0, -0.102, 0.050), (0.024, 0.012, 0.020), 'steel_mid', bevel=0.003, seg=1)
    box('glock_accent', (0, -0.088, 0.018), (0.036, 0.020, 0.012), 'S2', bevel=0.003, seg=1)
    for i in range(3):
        box(f'glock_rail{i}', (0, 0.042 + i * 0.022, -0.004), (0.030, 0.012, 0.008), 'polymer', bevel=0.002, seg=1)


def build_deagle():
    end = _pistol_base('deagle', 'S1', length=0.235, height=0.050, barrel_len=0.030)
    box('deagle_ej', (0.0168, 0.025, 0.060), (0.0025, 0.055, 0.017), 'black', bevel=0.001, seg=1)
    box('deagle_toprib', (0, 0.015, 0.0835), (0.022, 0.170, 0.006), 'S2', bevel=0.002, seg=1)
    box('deagle_barrel_top', (0, end + 0.006, 0.068), (0.026, 0.080, 0.018), 'steel_mid', bevel=0.004, seg=1)
    for i in range(3):
        box(f'deagle_vent{i}', (0, end - 0.020 + i * 0.022, 0.078), (0.020, 0.008, 0.004), 'black', bevel=0.001, seg=1)
    cyl('deagle_muzzle_big', (0, end + 0.042, 0.068), (0, end + 0.052, 0.068), 0.015, 'steel_dark', seg=12)


def build_dualies():
    for side, cx in (('l', -0.070), ('r', 0.070)):
        _pistol_base('beretta_' + side, 'S1', length=0.195, height=0.040, cx=cx, barrel_len=0.022)
        box(f'beretta_{side}_ej', (cx + 0.0168, 0.012, 0.054), (0.0025, 0.040, 0.012), 'black', bevel=0.001, seg=1)
        box(f'beretta_{side}_accent', (cx, -0.086, 0.018), (0.036, 0.018, 0.010), 'S2', bevel=0.003, seg=1)


def build_zeus():
    box('zeus_body', (0, 0.012, 0.038), (0.044, 0.200, 0.052), 'gunmetal', bevel=0.008, seg=2)
    box('zeus_top', (0, 0.015, 0.068), (0.036, 0.160, 0.018), 'S1', bevel=0.005, seg=1)
    box('zeus_stripe', (0, 0.010, 0.078), (0.026, 0.090, 0.006), 'S2', bevel=0.002, seg=1)
    _pistol_grip('zeus', 'polymer')
    box('zeus_guard', (0, 0.048, 0.002), (0.030, 0.060, 0.016), 'polymer', bevel=0.004, seg=1)
    box('zeus_trigger', (0, 0.030, -0.020), (0.008, 0.012, 0.030), 'steel_dark', bevel=0.002, seg=1, rot=(-0.2, 0, 0))
    cyl('zeus_cap', (0, 0.108, 0.040), (0, 0.128, 0.040), 0.022, 'steel_dark', seg=12)
    box('zeus_window', (0.023, 0.010, 0.056), (0.004, 0.070, 0.020), 'lens', bevel=0.002, seg=1)
    for sx in (-1, 1):
        cyl(f'zeus_prong_{sx}', (sx * 0.011, 0.125, 0.045), (sx * 0.011, 0.235, 0.045), 0.0042, 'brass', seg=8)
        box(f'zeus_arc_{sx}', (sx * 0.011, 0.205, 0.045), (0.008, 0.012, 0.008), 'lens', bevel=0.001, seg=1)
    box('zeus_sight', (0, 0.102, 0.070), (0.020, 0.016, 0.010), 'steel_mid', bevel=0.002, seg=1)


def _smg_base(name, body_len=0.25, body_h=0.065, mat='S1', mag_style='straight', stock='solid', barrel_len=0.21, grip_y=-0.070, hand_y=0.19, hand_mat='polymer'):
    # корпус
    box(name + '_receiver', (0, 0.045, 0.030), (0.052, body_len, body_h), 'gunmetal', bevel=0.009, seg=2)
    box(name + '_cover', (0, 0.045, 0.030 + body_h * 0.5 + 0.004), (0.044, body_len * 0.82, 0.016), mat, bevel=0.005, seg=1)
    # ствол в кожухе
    sh_y = 0.045 + body_len * 0.5
    cyl(name + '_shroud', (0, sh_y - 0.02, 0.035), (0, sh_y + barrel_len * 0.62, 0.035), 0.021, 'steel_dark', seg=12)
    for i, yy in enumerate((0.04, 0.085, 0.13)):
        box(f'{name}_vent{i}', (0, sh_y + yy, 0.035), (0.046, 0.014, 0.016), 'black', bevel=0.002, seg=1)
    cyl(name + '_barrel', (0, sh_y + barrel_len * 0.55, 0.035), (0, sh_y + barrel_len, 0.035), 0.009, 'steel_mid', seg=10)
    cyl(name + '_muzzle', (0, sh_y + barrel_len - 0.01, 0.035), (0, sh_y + barrel_len + 0.01, 0.035), 0.013, 'steel_dark', seg=10)
    # рукоять
    _pistol_grip(name + '_g', 'polymer') if False else None
    grip_pts = [(-0.100, 0.004), (-0.036, 0.004), (-0.058, -0.080), (-0.074, -0.112),
                (-0.130, -0.104), (-0.120, -0.075), (-0.100, -0.015)]
    profile(name + '_grip', grip_pts, 0.034, 'polymer', plane='YZ', bevel=0.006)
    box(name + '_trigger', (0, 0.014, -0.030), (0.007, 0.010, 0.030), 'steel_dark', bevel=0.002, seg=1, rot=(-0.25, 0, 0))
    sweep(name + '_guard', [(0.0, 0.038, 0.000), (0.0, 0.046, -0.030), (0.0, 0.030, -0.052),
                            (0.0, 0.000, -0.056), (0.0, -0.020, -0.042)], 0.0045, 'polymer', sides=8)
    # цевьё / хват
    if hand_y is not None:
        box(name + '_hand', (0, hand_y, 0.000), (0.046, 0.110, 0.050), hand_mat, bevel=0.008, seg=2)
        for i in range(3):
            box(f'{name}_hrib{i}', (0, hand_y - 0.035 + i * 0.035, -0.028), (0.044, 0.012, 0.008), 'rubber', bevel=0.002, seg=1)
    # магазин
    if mag_style == 'straight':
        box(name + '_mag', (0, 0.060, -0.125), (0.032, 0.050, 0.190), 'S2', bevel=0.005, seg=1, rot=(0.05, 0, 0))
        box(name + '_magbase', (0, 0.065, -0.225), (0.036, 0.056, 0.016), 'steel_dark', bevel=0.003, seg=1)
    elif mag_style == 'grip':
        box(name + '_mag', (0, -0.078, -0.155), (0.032, 0.048, 0.175), 'S2', bevel=0.005, seg=1, rot=(-0.22, 0, 0))
        box(name + '_magbase', (0, -0.098, -0.248), (0.036, 0.054, 0.016), 'steel_dark', bevel=0.003, seg=1, rot=(-0.22, 0, 0))
    elif mag_style == 'drum':
        cyl(name + '_mag', (0.032, 0.085, -0.075), (0.055, 0.085, -0.075), 0.060, 'S2', seg=16)
        cyl(name + '_magface', (0.055, 0.085, -0.075), (0.058, 0.085, -0.075), 0.020, 'steel_dark', seg=12)
    elif mag_style == 'mp5':
        profile(name + '_mag', [(0.092, -0.002), (0.138, -0.002), (0.150, -0.060), (0.158, -0.155),
                                (0.126, -0.160), (0.112, -0.085), (0.090, -0.040)], 0.034, 'S2', plane='YZ', bevel=0.005)
    # приклад
    if stock == 'solid':
        box(name + '_stock', (0, -0.155, 0.034), (0.038, 0.190, 0.070), mat, bevel=0.010, seg=2)
        box(name + '_butt', (0, -0.255, 0.020), (0.044, 0.024, 0.115), 'rubber', bevel=0.006, seg=1)
    elif stock == 'folded':
        box(name + '_stock', (0.034, -0.070, 0.035), (0.016, 0.210, 0.022), 'steel_dark', bevel=0.004, seg=1)
        cyl(name + '_stockhinge', (0.026, -0.080, 0.035), (0.046, -0.080, 0.035), 0.013, 'steel_mid', seg=10)
    elif stock == 'wire':
        sweep(name + '_stock', [(0.028, -0.070, 0.040), (0.032, -0.160, 0.045), (0.030, -0.245, 0.015),
                                (0.0, -0.250, 0.000), (-0.030, -0.245, 0.015), (-0.032, -0.160, 0.045),
                                (-0.028, -0.070, 0.040)], 0.0055, 'steel_dark', sides=8)
        box(name + '_butt', (0, -0.255, 0.008), (0.058, 0.016, 0.070), 'rubber', bevel=0.004, seg=1)
    # прицельные
    box(name + '_rail', (0, 0.040, 0.030 + body_h * 0.5 + 0.014), (0.020, 0.150, 0.008), 'steel_dark', bevel=0.002, seg=1)
    box(name + '_fs', (0, 0.150, 0.030 + body_h * 0.5 + 0.022), (0.008, 0.018, 0.024), 'steel_dark', bevel=0.002, seg=1)
    box(name + '_rs', (0, -0.045, 0.030 + body_h * 0.5 + 0.022), (0.024, 0.016, 0.022), 'steel_dark', bevel=0.002, seg=1)
    box(name + '_accent', (0, -0.025, 0.030), (0.056, 0.050, 0.018), 'S2', bevel=0.004, seg=1)


def build_mp5(): _smg_base('mp5', body_len=0.25, body_h=0.062, mat='S1', mag_style='mp5', stock='solid', barrel_len=0.22, hand_y=0.19)
def build_uzi(): _smg_base('uzi', body_len=0.22, body_h=0.070, mat='S1', mag_style='grip', stock='solid', barrel_len=0.15, hand_y=0.15)
def build_mp9(): _smg_base('mp9', body_len=0.18, body_h=0.060, mat='S1', mag_style='straight', stock='folded', barrel_len=0.17, hand_y=0.14)
def build_mac10(): _smg_base('mac10', body_len=0.18, body_h=0.078, mat='gunmetal', mag_style='grip', stock='wire', barrel_len=0.14, hand_y=None)
def build_p90(): _smg_base('p90', body_len=0.32, body_h=0.075, mat='S1', mag_style='drum', stock='solid', barrel_len=0.12, hand_y=0.16)


def _scope(name, y=0.04, z=0.132, length=0.22, r=0.027):
    cyl(name + '_tube', (0, y - length * 0.5, z), (0, y + length * 0.5, z), r, 'gunmetal', seg=14)
    cyl(name + '_front', (0, y + length * 0.5 - 0.005, z), (0, y + length * 0.5 + 0.025, z), r * 1.22, 'steel_dark', seg=14)
    cyl(name + '_rear', (0, y - length * 0.5 - 0.020, z), (0, y - length * 0.5 + 0.004, z), r * 1.15, 'steel_dark', seg=14)
    cyl(name + '_lens', (0, y + length * 0.5 + 0.026, z), (0, y + length * 0.5 + 0.030, z), r * 0.95, 'lens', seg=14)
    for i, yy in enumerate((y - length * 0.30, y + length * 0.30)):
        box(f'{name}_ring{i}', (0, yy, z - r - 0.004), (0.030, 0.016, 0.028), 'steel_dark', bevel=0.003, seg=1)
    box(name + '_mount', (0, y, z - r - 0.020), (0.022, 0.090, 0.020), 'steel_dark', bevel=0.004, seg=1)


def _rifle_grip(name, mat='polymer'):
    grip_pts = [(-0.095, -0.012), (-0.046, -0.012), (-0.034, -0.042), (-0.046, -0.094),
                (-0.072, -0.164), (-0.108, -0.154), (-0.090, -0.094), (-0.083, -0.048)]
    profile(name + '_grip', grip_pts, 0.035, mat, plane='YZ', bevel=0.007)
    box(name + '_trigger', (0, 0.014, -0.038), (0.008, 0.010, 0.034), 'steel_mid', bevel=0.002, seg=1, rot=(-0.22, 0, 0))
    sweep(name + '_guard', [(0.0, 0.046, -0.018), (0.0, 0.054, -0.044), (0.0, 0.038, -0.064),
                            (0.0, 0.008, -0.067), (0.0, -0.018, -0.055), (0.0, -0.032, -0.028)], 0.0048, 'steel_dark', sides=8)


def _mag_curve(name, y=0.09, forward=0.060, down=-0.190, mat='S2', thick=0.034):
    pts = [(y - 0.020, -0.018), (y + 0.040, -0.018), (y + 0.045 + forward * 0.35, -0.060),
           (y + 0.045 + forward * 0.72, -0.118), (y + 0.045 + forward, -0.175),
           (y + 0.040 + forward, down - 0.012), (y + forward, down),
           (y + 0.030 + forward * 0.65, -0.160), (y + 0.020 + forward * 0.30, -0.100), (y - 0.005, -0.050)]
    profile(name, pts, thick, mat, plane='YZ', bevel=0.005)
    for i in range(3):
        yy = y + 0.015 + i * 0.034 + forward * (i * 0.28)
        zz = -0.045 - i * 0.038
        box(f'{name}_rib{i}', (0, yy, zz), (thick + 0.007, 0.013, 0.017), 'steel_dark', bevel=0.002, seg=1, rot=(0.42 + i * 0.08, 0, 0))


def _rifle_base(name, style='m4', mat='S1', barrel_len=0.40, scoped=False, suppressor=False, long_barrel=False, bullpup=False):
    # ствольная коробка
    if bullpup:
        box(name + '_body', (0, -0.040, 0.018), (0.056, 0.360, 0.082), 'gunmetal', bevel=0.010, seg=2)
        box(name + '_cheek', (0, -0.085, 0.068), (0.052, 0.260, 0.036), mat, bevel=0.010, seg=2)
        box(name + '_butt', (0, -0.225, 0.015), (0.048, 0.028, 0.120), 'rubber', bevel=0.007, seg=1)
        _rifle_grip(name, 'polymer')
        _mag_curve(name + '_mag', y=-0.095, forward=0.005, down=-0.170)
    else:
        box(name + '_recv', (0, 0.045, 0.022), (0.054, 0.300, 0.078), 'gunmetal', bevel=0.010, seg=2)
        box(name + '_top', (0, 0.045, 0.066), (0.046, 0.265, 0.020), 'steel_dark', bevel=0.006, seg=1)
        _rifle_grip(name, 'polymer')
        _mag_curve(name + '_mag', y=0.090, forward=0.055, down=-0.190)
        # приклад
        if style in ('m4', 'm16'):
            box(name + '_stock_tube', (0, -0.155, 0.040), (0.032, 0.190, 0.030), 'steel_dark', bevel=0.006, seg=1)
            box(name + '_stock', (0, -0.225, 0.020), (0.044, 0.115, 0.100), mat, bevel=0.010, seg=2)
            box(name + '_butt', (0, -0.292, 0.020), (0.048, 0.024, 0.108), 'rubber', bevel=0.006, seg=1)
        elif style == 'ak':
            box(name + '_stock', (0, -0.205, 0.035), (0.040, 0.250, 0.070), mat, bevel=0.010, seg=2)
            box(name + '_butt', (0, -0.338, 0.015), (0.044, 0.022, 0.110), 'rubber', bevel=0.006, seg=1)
        elif style == 'val':
            box(name + '_stock', (0, -0.195, 0.040), (0.032, 0.170, 0.038), mat, bevel=0.008, seg=1)
            box(name + '_butt', (0, -0.288, 0.025), (0.038, 0.020, 0.090), 'rubber', bevel=0.005, seg=1)
        elif style == 'galil':
            box(name + '_stock', (0, -0.205, 0.032), (0.040, 0.240, 0.066), mat, bevel=0.010, seg=2)
            box(name + '_butt', (0, -0.333, 0.012), (0.044, 0.022, 0.100), 'rubber', bevel=0.006, seg=1)
    # ствол, цевьё
    if bullpup:
        hg_y = 0.130
    else:
        hg_y = 0.240
    if style in ('ak', 'galil', 'val'):
        # цевьё и газовая трубка
        loft(name + '_hand', [(0.185, 0.010, 0.030, 0.030), (0.235, 0.010, 0.032, 0.032),
                              (0.330, 0.010, 0.030, 0.030)], mat, seg=12)
        cyl(name + '_gas', (0, 0.185, 0.060), (0, 0.350, 0.060), 0.013, 'steel_dark', seg=10)
        box(name + '_gasblock', (0, 0.370, 0.048), (0.030, 0.034, 0.050), 'steel_dark', bevel=0.005, seg=1)
    else:
        box(name + '_hand', (0, 0.245, 0.015), (0.050, 0.190, 0.060), mat, bevel=0.010, seg=2)
        for i in range(4):
            box(f'{name}_rail{i}', (0, 0.180 + i * 0.040, 0.050), (0.030, 0.016, 0.012), 'steel_dark', bevel=0.002, seg=1)
        box(name + '_railbase', (0, 0.240, 0.045), (0.030, 0.180, 0.008), 'steel_dark', bevel=0.002, seg=1)
    # ствол
    b_start = 0.360 if not bullpup else 0.130
    b_len = barrel_len * (1.15 if long_barrel else 1.0)
    cyl(name + '_barrel', (0, b_start, 0.032), (0, b_start + b_len, 0.032), 0.0105, 'steel_dark', seg=12)
    if suppressor:
        cyl(name + '_supp', (0, b_start + b_len * 0.35, 0.032), (0, b_start + b_len + 0.10, 0.032), 0.024, 'gunmetal', seg=14)
        for i in range(3):
            cyl(f'{name}_supring{i}', (0, b_start + b_len * 0.55 + i * 0.045, 0.032), (0, b_start + b_len * 0.55 + i * 0.045 + 0.008, 0.032), 0.026, 'steel_dark', seg=14)
        tip_y = b_start + b_len + 0.10
    else:
        cyl(name + '_muzzle', (0, b_start + b_len - 0.005, 0.032), (0, b_start + b_len + 0.055, 0.032), 0.017, 'steel_dark', seg=12)
        box(name + '_muzzle_slot', (0, b_start + b_len + 0.022, 0.032), (0.036, 0.014, 0.010), 'black', bevel=0.002, seg=1)
        tip_y = b_start + b_len + 0.055
    # целик и мушка
    if not scoped:
        box(name + '_fsbase', (0, tip_y - 0.075, 0.060), (0.028, 0.030, 0.052), 'steel_dark', bevel=0.004, seg=1)
        for sx in (-1, 1):
            box(f'{name}_fsear{abs(sx)}', (sx * 0.011, tip_y - 0.075, 0.094), (0.007, 0.018, 0.034), 'gunmetal', bevel=0.002, seg=1)
        cyl(name + '_fspost', (0, tip_y - 0.075, 0.070), (0, tip_y - 0.075, 0.103), 0.0025, 'steel_mid', seg=8)
        box(name + '_rs', (0, 0.105, 0.088), (0.036, 0.040, 0.016), 'steel_dark', bevel=0.004, seg=1)
        box(name + '_rs2', (0, 0.100, 0.102), (0.020, 0.030, 0.010), 'steel_mid', bevel=0.002, seg=1)
    else:
        _scope(name + '_scope', y=0.060, z=0.126, length=0.24 if style != 'ak' else 0.20)
    # детали
    box(name + '_accent', (0, 0.020, 0.022), (0.057, 0.060, 0.022), 'S2', bevel=0.004, seg=1)
    for sx in (-1, 1):
        cyl(f'{name}_rivet{abs(sx)}', (sx * 0.026, 0.105, 0.010), (sx * 0.031, 0.105, 0.010), 0.0045, 'steel_mid', seg=8)
    box(name + '_ej', (0.0275, 0.085, 0.052), (0.0025, 0.060, 0.020), 'black', bevel=0.001, seg=1)


def build_m4a1(): _rifle_base('m4a1', 'm4', 'S1', barrel_len=0.36, scoped=False, suppressor=True)
def build_m4a4(): _rifle_base('m4a4', 'm4', 'S1', barrel_len=0.40, scoped=False)
def build_m16(): _rifle_base('m16', 'm16', 'S1', barrel_len=0.50, scoped=True, long_barrel=True)
def build_ak12(): _rifle_base('ak12', 'ak', 'S1', barrel_len=0.42, scoped=True)
def build_galil(): _rifle_base('galil', 'galil', 'S1', barrel_len=0.42, scoped=False)
def build_val(): _rifle_base('val', 'val', 'S1', barrel_len=0.38, scoped=False, suppressor=True)
def build_famas(): _rifle_base('famas', 'm4', 'S1', barrel_len=0.34, scoped=False, bullpup=True)
