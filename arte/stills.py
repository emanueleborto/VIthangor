"""Immagini fisse: figura intera (stessa inquadratura del canvas), busti con le maschere, maschere sole."""
from render import *; import render, vithangor as vt
from geo import *
m = vt.build(); allm = ('mask_anziano','mask_mercante','mask_guerriero','mask_devoto'); O = 'out/'
def fresh(): render._m.clear(); reset()
fresh(); add_tris(m.tris, hide=allm[1:]); portrait_lights(); camera((0, -6.8, 1.28), (0, 0, .80), 36 * float(np.hypot(6.8, .48)) / 3.03); shoot(O + 's_figura.png', 1300, round(1300 * 2.95 / 3.03), 96, True)
for k in ('volto', 'anziano', 'mercante', 'guerriero', 'devoto'):
    fresh(); add_tris(m.tris, hide=allm + (('baffi', 'browL', 'browR') if k != 'volto' else ()))
    if k != 'volto': w = Model(); vt.masks(w, (k,), vt.MASK_FACE_C, vt.MASK_FACE_R, vt.MASK_FACE_S, 'worn'); add_tris(w.tris, name='w')
    portrait_lights(); camera((-.16, -3.7, 1.60), (0, 0, 1.44), 36 * 3.7 / 1.02); shoot(O + f's_busto_{k}.png', 560, 640, 96, True)
for k in allm:
    k = k[5:]; fresh(); w = Model(); vt.masks(w, (k,), V(0, 0, 0), rot((0, 0, 1), -16) @ rot((1, 0, 0), -4), .5, 'x'); add_tris(w.tris)
    area((-1.8, -2.4, 2.0), (0, 0, 0), 1.0, 130, WARM); area((1.9, .6, 1.0), (0, 0, 0), .8, 90, VIO); area((-1.6, 1.2, .8), (0, 0, 0), .6, 40, COOL); area((1.5, -2.6, -.4), (0, 0, 0), 2, 22, COOL)
    camera((0, -5, 0), (0, 0, .0), 36 * 5 / 1.9); shoot(O + f's_maschera_{k}.png', 420, 480, 96, True)
