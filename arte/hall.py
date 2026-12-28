"""La sala dell'Archivio: stessa camera della figura viva, con lo spostamento dell'ottica, così il canvas si appoggia al pixel sull'immagine."""
import sys; from render import *; import render, vithangor as vt
from geo import *
MATS.update({'wall': ('#2b2e37', 0, .85), 'wall_dark': ('#1a1c23', 0, .9), 'floor': ('#262932', 0, .42), 'glass': ('#4b3390', 0, .25, .55), 'glass_hi': ('#8a68e8', 0, .25, 1.5), 'glass_dark': ('#150f26', 0, .2, .05),
 'book1': ('#4a2a22', 0, .6), 'book2': ('#2c3b3a', 0, .6), 'book3': ('#3a2c52', 0, .6), 'book4': ('#5a4527', 0, .6), 'wax': ('#d8c9a8', 0, .5), 'niche': ('#23252d', 0, .9)})
g = np.random.default_rng(11)
W, HH = 6.4, 3.3; FX = .66                       # larghezza e altezza inquadrate alla distanza della figura
def block_wall(m, y, x0, x1, z0, z1, holes=()):
    z = z0; r = 0
    while z < z1:
        h = [.52, .40, .46][r % 3]; x = x0 - (r % 2) * .35
        while x < x1:
            w = .62 + g.random() * .5; cx, cz = x + w / 2, z + h / 2
            if not any(abs(cx - hx) < hw + w * .12 and hz0 - h * .2 < cz < hz1 + h * .1 for hx, hw, hz0, hz1 in holes):
                m.box((cx, y + g.random() * .05, cz), (w - .02, .4, h - .02), 'wall', 'wall', bevel=.05, var=.16)
            x += w
        z += h; r += 1
    m.box(((x0 + x1) / 2, y + .32, (z0 + z1) / 2), (x1 - x0, .1, z1 - z0), 'wall_dark', 'wall', bevel=0)
def octa(c, r, y=0, ph=np.pi / 8, n=8): a = np.arange(n) * 2 * np.pi / n + ph; return np.stack([c[0] + np.cos(a) * r, np.full(n, c[1] + y), c[2] + np.sin(a) * r], -1)
def pillar(m, x, y):
    o = lambda r, z, k=8: np.stack([x + np.cos(np.arange(k) * 2 * np.pi / k + np.pi / k) * r, y + np.sin(np.arange(k) * 2 * np.pi / k + np.pi / k) * r, np.full(k, z)], -1)
    m.loft([o(.46, -.3), o(.46, -.08), o(.38, .02), o(.38, .12), o(.30, .20), o(.285, 2.55), o(.31, 2.62), o(.40, 2.80), o(.40, 2.92), o(.50, 3.06), o(.50, 3.9)], 'stone', 'pillar', var=.12)
    for z in (.26, 1.36, 2.46): m.loft([o(.305, z - .035), o(.325, z - .02), o(.325, z + .02), o(.305, z + .035)], 'bronze', 'pillar', cap=(False, False))
    for z in (.82, 1.9):
        c = V(x, y - .285, z); m.add([c + V(.085, 0, 0), c + V(0, 0, .16), c - V(.085, 0, 0), c - V(0, 0, .16), c + V(0, -.05, 0)], [[0, 1, 4], [1, 2, 4], [2, 3, 4], [3, 0, 4]], 'bronze', 'pillar')
        c = c + V(0, -.03, 0); m.add([c + V(.034, 0, 0), c + V(0, 0, .065), c - V(.034, 0, 0), c - V(0, 0, .065), c + V(0, -.045, 0)], [[0, 1, 4], [1, 2, 4], [2, 3, 4], [3, 0, 4]], 'gem', 'pillar')
def candle(m, x, y, z, h, r=.035):
    m.lathe([(r * 1.7, 0), (r * 1.8, .015), (r, .02), (r * .98, h), (r * .6, h + .008)], (x, y, z), 'wax', 'cand', sides=7, var=.08)
    m.hull([V(x, y, z + h + .005)] + [V(x + np.cos(a) * .013, y + np.sin(a) * .013, z + h + .035) for a in np.arange(5) * 1.256] + [V(x + .004, y, z + h + .10)], 'flame', 'flame')
    point((x, y - .02, z + h + .10), 1.5 + g.random() * .8, (1, .58, .26), .02)
def books(m, x0, x1, y, z, hmax):
    x = x0
    while x < x1 - .05:
        w = .035 + g.random() * .05; h = hmax * (.62 + g.random() * .36); tilt = 0 if g.random() < .85 else g.uniform(-9, 9)
        if g.random() < .16:
            for k in range(3): m.lathe([(.034, 0), (.036, .01), (.036, .26), (.034, .27)], (x + .04 + (k % 2) * .045, y - .13, z + .036 + (k // 2) * .062), 'parch', 'books', sides=7, axis=V(0, 1, 0), up=V(0, 0, 1))
            x += .16; continue
        m.box((x + w / 2, y, z + h / 2), (w, .22, h), f'book{1 + int(g.random() * 4)}', 'books', bevel=.12, var=.18, rot=rot((0, 1, 0), tilt))
        if w > .05: m.box((x + w / 2, y - .112, z + h * .72), (w * .9, .008, h * .05), 'bronze', 'books', bevel=0)
        x += w + .004
def niche(m, x, z0, z1, w):
    y = 2.62
    m.box((x, y + .35, (z0 + z1) / 2), (w * 2, .06, z1 - z0), 'niche', 'wall', bevel=0)
    for s in (-1, 1): m.box((x + s * (w + .05), y + .05, (z0 + z1) / 2), (.12, .62, z1 - z0), 'stone', 'wall', bevel=.12); 
    m.hull([V(x + s * a, y + b, z) for s in (-1, 1) for b in (-.28, .34) for a, z in ((w + .12, z1 - .02), (w + .12, z1 + .16), (.12, z1 + .40), (.02, z1 + .22))], 'stone', 'wall')
    m.box((x, y - .02, z0 - .05), (w * 2 + .28, .72, .10), 'stone', 'wall', bevel=.15)
    c = V(x, y - .30, z1 + .22); m.add([c + V(.05, 0, 0), c + V(0, 0, .09), c - V(.05, 0, 0), c - V(0, 0, .09), c + V(0, -.04, 0)], [[0, 1, 4], [1, 2, 4], [2, 3, 4], [3, 0, 4]], 'bronze', 'wall')
def build():
    m = Model()
    # pavimento a lastre e gradino ottagonale
    for i in range(-9, 6):
        for j in range(-5, 5): m.box((i * .82 + (j % 2) * .41, j * .82, -.36 + g.random() * .008), (.80, .80, .10), 'floor', 'floor', bevel=.05, var=.22)
    o = lambda r, z: np.stack([np.cos(np.arange(8) * np.pi / 4 + np.pi / 8) * r, np.sin(np.arange(8) * np.pi / 4 + np.pi / 8) * r * .86, np.full(8, z)], -1)
    m.loft([o(1.42, -.32), o(1.42, -.275), o(1.38, -.262), o(.2, -.262)], 'stone', 'floor', cap=(False, True), var=.10); m.loft([o(1.33, -.2605), o(1.29, -.2605)], 'bronze_dark', 'floor', cap=(False, False), flip=True)
    block_wall(m, 2.98, -7.2, 4.2, -.3, 4.2, holes=[(0, 1.42, .1, 3.1), (-2.95, .62, .1, 2.75), (-4.92, .62, .1, 2.75), (2.95, .62, .1, 2.75)])
    # il sigillo di Noxis: rosone ottagonale con la luna nascosta
    C = V(0, 2.72, 1.62)
    m.loft([octa(C, 1.44, .10), octa(C, 1.44, -.16), octa(C, 1.34, -.22), octa(C, 1.24, -.12), octa(C, 1.24, .10)], 'stone', 'seal', cap=(False, False), var=.12)
    m.loft([octa(C, 1.245, -.10), octa(C, 1.225, -.15), octa(C, 1.17, -.13), octa(C, 1.16, .02)], 'bronze', 'seal', cap=(False, False))
    ro = octa(C, 1.17, .05); ri = octa(C, .66, .05, 0); r2 = octa(C, .63, .05, 0)
    for i in range(8):
        a, b = ro[i], ro[(i + 1) % 8]; c, d = ri[i], ri[(i + 1) % 8]; e = (a + b) / 2
        for f in ([a, e, d], [e, b, d], [c, a, d]): m.add(f, [[0, 1, 2]], 'glass_hi' if (i + len(f)) % 3 == 0 else 'glass', 'glass', var=.35)
    for i in range(8): m.tube([ri[i] + V(0, -.05, 0), ro[i] + V(0, -.05, 0)], .022, .03, 'bronze', 'seal', sides=4); m.tube([ri[(i + 1) % 8] + V(0, -.05, 0), ro[i] + V(0, -.05, 0)], .016, .025, 'bronze', 'seal', sides=4)
    m.loft([octa(C, .70, .04, 0), octa(C, .69, -.05, 0), octa(C, .62, -.05, 0), octa(C, .61, .04, 0)], 'bronze', 'seal', cap=(False, False))
    m.add(np.vstack([r2, [C + V(0, .05, 0)]]), [[i, (i + 1) % 8, 8] for i in range(8)], 'glass_dark', 'glass', var=.3)
    t = np.linspace(np.radians(38), np.radians(322), 15); out = np.stack([C[0] + np.cos(t) * .46, np.full(15, C[1] - .01), C[2] + np.sin(t) * .46], -1); t2 = np.linspace(np.radians(62), np.radians(298), 15); inn = np.stack([C[0] + .13 + np.cos(t2) * .40, np.full(15, C[1] - .01), C[2] + np.sin(t2) * .40], -1)
    m.add(np.vstack([out, inn]), [[i, i + 1, i + 16, i + 15] for i in range(14)], 'glass_hi', 'glass', var=.2)
    for x in (-1.98, -3.92, -5.9, 1.98, 3.92): pillar(m, x, 2.35)
    # nicchie: le quattro maschere, e gli scaffali sotto
    for x in (-2.95, -4.92, 2.95): niche(m, x, 1.22, 2.42, .56)
    M = []
    for (x, k, dx) in ((-3.22, 'anziano', 6), (-2.68, 'mercante', -8), (-5.19, 'devoto', 6), (-4.65, 'guerriero', -8)):
        mm = Model(); vt.masks(mm, (k,), V(x, 2.50, 1.70), rot((0, 0, 1), dx) @ rot((1, 0, 0), -6), .225, 'm'); m.tris += mm.tris
        m.lathe([(.10, 0), (.10, .03), (.03, .05), (.022, .16), (.05, .19)], (x, 2.56, 1.22), 'bronze_dark', 'stand', sides=8)
        point((x, 2.12, 2.32), 3.0, (1, .70, .42), .05)
    m.lathe([(.10, 0), (.10, .03), (.03, .05), (.022, .16), (.05, .19)], (2.70, 2.50, 1.22), 'bronze_dark', 'stand', sides=8); candle(m, 3.05, 2.45, 1.22, .22); candle(m, 3.18, 2.52, 1.22, .12); point((2.7, 2.1, 2.3), 2.4, (1, .70, .42), .05)
    for x in (-2.95, -4.92, 2.95):
        for z in (-.05, .52):
            m.box((x, 2.62, z - .03), (1.30, .42, .05), 'wood', 'shelf', bevel=.1); books(m, x - .60, x + .60, 2.60, z, .46)
        m.box((x, 2.86, .5), (1.34, .04, 1.4), 'wall_dark', 'shelf', bevel=0)
        for s in (-1, 1): m.box((x + s * .66, 2.62, .46), (.06, .44, 1.42), 'wood', 'shelf', bevel=.1)
    # candele a terra
    for x, y, h in ((-1.75, 1.3, .34), (-1.62, 1.15, .20), (-1.90, 1.12, .13), (1.72, 1.25, .30), (1.60, 1.08, .16), (1.86, 1.05, .22), (-3.55, 1.75, .30), (-3.42, 1.60, .16), (-5.3, 1.7, .26)): candle(m, x, y, -.31, h)
    return m
def cam(samples, w, path, figure, exposure=0):
    c = camera((0, -6.8, 1.28), (0, 0, .80), 36 * float(np.hypot(6.8, .48)) / W).data
    x0 = -FX * W; cx = x0 + W / 2; c.shift_x = cx / W; c.shift_y = (1.07 - .80) / W
    shoot(path, w, round(w * HH / W), samples, exposure=exposure)
if __name__ == '__main__':
    q = sys.argv[1]; w, spp = (1000, 24) if q == 'prova' else (2240, 72)
    reset(); add_tris(build().tris, name='sala')
    f = vt.build(); O = add_tris(f.tris, hide=('mask_mercante', 'mask_guerriero', 'mask_devoto'), name='fig')
    portrait_lights(.9)
    area((0, 2.45, 1.7), (0, -2, .4), 1.6, 34, VIO, 'rosone'); area((-3.4, -2.4, 3.6), (-3.2, 2.4, 1.0), 2.2, 60, (1, .74, .5), 'sala'); area((3.0, -1.0, 3.6), (2.4, 2.6, .8), 1.6, 18, COOL, 'fredda')
    what = sys.argv[2].split(',')
    if 'con' in what: cam(spp, w, 'out/hall_con.png', True)
    if 'senza' in what:
        for o in O.values(): o.visible_camera = False
        cam(spp, w, 'out/hall_senza.png', False)
