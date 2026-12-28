"""Immagini fisse: figura intera (stessa inquadratura del canvas), busti con le maschere, maschere sole."""
from render import *; import render, vithangor as vt
from geo import *
m = vt.build(); allm = ('mask_anziano','mask_mercante','mask_guerriero','mask_devoto'); O = 'out/'
def fresh(): render._m.clear(); reset()
fresh(); add_tris(m.tris, hide=allm[1:]); portrait_lights(); camera((0, -6.8, 1.28), (0, 0, .80), 36 * float(np.hypot(6.8, .48)) / 3.03); shoot(O + 's_figura.png', 1300, round(1300 * 2.95 / 3.03), 96, True)
