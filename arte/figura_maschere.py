"""Figura intera con ciascuna maschera, per chi non ha WebGL e per il caricamento."""
import sys
src = open('figura.py').read()
exec(src[:src.rindex('fresh();')])
for k in ('anziano', 'mercante', 'guerriero', 'devoto'):
    hide = tuple(a for a in allm if a != 'mask_' + k)
    fresh(); add_tris(m.tris, hide=hide + ('baffi', 'browL', 'browR', 'lidL', 'lidR', 'eyeL', 'eyeR'))
    portrait_lights(); camera((0, -6.8, 1.28), (0, 0, .80), 36 * float(np.hypot(6.8, .48)) / 3.03)
    shoot(O + f's_figura_{k}.png', 1300, round(1300 * 2.95 / 3.03), 64, True)
