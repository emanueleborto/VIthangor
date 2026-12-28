"""Vithangor Moskar: nano adulto, capelli raccolti, barba in due trecce con fascette di bronzo, mantello viola, medaglione con maschera, mazza da viaggio e una maschera in mano."""
import numpy as np
from geo import *

HC = V(0, -.02, 1.545)     # centro della testa
HS = .215                  # scala della testa
HEAD_ROT = rot((0, 0, 1), 9) @ rot((0, 1, 0), -3) @ rot((1, 0, 0), 4)
LID = 52
def H(p): return HC + (np.asarray(p, float) * HS) @ HEAD_ROT.T

def face_sdf(p):
    x = np.abs(p[..., 0]); q = np.stack([x, p[..., 1], p[..., 2]], -1); s = np.sign(p[..., 0])
    d = ell(p, (0, .14, .30), (.90, 1.05, .92))
    d = su(d, ell(p, (0, -.22, -.36), (.76, .74, .84)), .30)
    d = su(d, sph(q, (.50, -.60, -.14), .27), .22)                       # zigomi
    d = su(d, cap(q, (.0, -.90, .24), (.56, -.66, .28), .15, .13), .10)  # arcata
    d = ss(d, sph(q, (.35, -1.02, .02), .24), .10)                       # orbite
    # palpebre
    eye = sph(q, (.345, -.735, .03), .185)
    slit = ell(q, (.345, -.95, .012), (.165, .22, .058))
    d = su(d, ss(eye, slit, .02), .05)
    # naso importante, leggermente aquilino
    d = su(d, cap(p, (0, -.88, .20), (0, -1.16, -.14), .105, .15), .08)
    d = su(d, ell(p, (0, -1.19, -.25), (.185, .19, .155)), .06)
    d = su(d, sph(q, (.165, -1.03, -.285), .10), .06)
    # solchi del sorriso, bocca, labbro
    d = ss(d, cap(q, (.27, -1.0, -.34), (.44, -.90, -.62), .035), .06)
    d = su(d, ell(p, (0, -.93, -.62), (.24, .12, .062)), .05)
    d = su(d, ell(p, (0, -.80, -.95), (.30, .16, .2)), .2)
    # orecchie
    ear = ell(q, (.93, .10, .02), (.13, .22, .33)); ear = ss(ear, ell(q, (1.02, .03, .03), (.07, .13, .22)), .04)
    d = su(d, ear, .06)
    d = su(d, cap(p, (0, .15, -.7), (0, .25, -1.5), .55), .25)           # collo
    return d

def build(head_tris=1500):
    m = Model()
    hd = lambda pts: np.array([H(p) for p in pts])
    # ------------------------------------------------------------------ testa
    def skin(c):
        x, y, z = c
        if y < -1.0 and -.40 < z < -.10 and abs(x) < .22: return 'skin_warm'     # punta del naso
        if .30 < abs(x) < .72 and y < -.52 and -.36 < z < -.04: return 'skin_warm'
        if y < -.8 and -.72 < z < -.56 and abs(x) < .26: return 'lip'
        return 'skin'
    m.sdf(face_sdf, (-1.25, -1.5, -1.45), (1.25, 1.35, 1.35), .035, head_tris, 'skin', 'head', xf=lambda v: HC + (v * HS) @ HEAD_ROT.T, matfn=skin, var=.035)
    # occhi: bulbo, iride, pupilla, luce
    for s in (-1, 1):
        c = V(s * .345, -.735, .03); look = norm(V(-.10, -1, -.02))
        m.lathe([(0, .172), (.075, .165), (.13, .12), (.165, .02)], H(c), 'eye', 'head', sides=9, axis=HEAD_ROT @ look * HS, var=.01, cap=(False, False)) if False else None
        eb = 'eyeR' if s > 0 else 'eyeL'
        def disc(r, z, mat, n=9, off=(0, 0), var=0, bone=None):
            u = norm(np.cross(look, V(0, 0, 1))); v = np.cross(u, look)
            pts = [c + look * z + (u * (np.cos(a) * r + off[0]) + v * (np.sin(a) * r + off[1])) for a in np.arange(n) * 2 * np.pi / n]
            m.add(hd(pts + [c + look * (z + r * .12)]), [[j, (j + 1) % n, n] for j in range(n)], mat, bone or eb, var=var, flip=True)
        disc(.150, .098, 'eye', 10, bone='head'); disc(.072, .128, 'iris', 8); disc(.034, .138, 'pupil', 7); disc(.013, .146, 'glint', 5, off=(-.028, .022))
        # palpebra: calotta sulla sfera dell'occhio, sollevata di LID gradi (l'app la abbassa per il battito)
        L = rot((1, 0, 0), -LID); az = np.radians(np.linspace(-62, 62, 8)); el = np.radians(np.linspace(-25, 24, 5)); g = []
        for e in el: g.append([H(c + L @ (V(np.sin(a) * np.cos(e), -np.cos(a) * np.cos(e), np.sin(e)) * V(1, 1, 1) * .197)) for a in az])
        m.loft(g, 'skin_warm', 'lidR' if s > 0 else 'lidL', closed=False, cap=(False, False), var=.04)
    # sopracciglia: lame spesse; quella a destra (immagine) è alzata, ironica
    for s, lift in ((-1, 0.0), (1, .13)):
        for k, (dz, w, th) in enumerate(((0, .085, .10), (.055, .06, .085))):
            path = hd([(s * .11, -1.04, .20 + lift * .35 + dz), (s * .28, -1.03, .265 + lift * .9 + dz), (s * .50, -.90, .285 + lift * 1.15 + dz * .8), (s * .76, -.62, .14 + lift * .7 + dz * .5)])
            m.tube(path, np.array([.55, 1, .85, .15]) * w * HS, np.array([.8, 1, .9, .4]) * th * HS, 'hair_dark' if k == 0 else 'hair', 'browR' if s > 0 else 'browL', sides=5, up=HEAD_ROT @ V(0, -1, 0))
    # ------------------------------------------------------------------ capelli raccolti
    top = V(0, .50, 1.12)
    def lock(a, b, c, w, t, mat='hair', bone='head', n=6, sides=5, tip=.35, up=None, sway=None, root=.35):
        P = hd(bez([a, b, c] if b is not None else [a, c], n)); q = np.linspace(0, 1, n); prof = np.interp(q, [0, .22, .5, 1], [root, .95, 1, tip])
        mid = HC + (V(0, .1, .1) * HS)
        u = (lambda i: P[i] - mid) if up is None else up
        m.tube(P, w * HS * prof, t * HS * prof, mat, bone, sides=sides, up=u, sway=sway)
    for i, a in enumerate(np.radians(np.linspace(-168, -12, 13))):           # dalla fronte alla crocchia
        x, y = np.cos(a), np.sin(a); peak = np.exp(-(x / .16) ** 2) * .10
        hz = .86 - .34 * abs(x) ** 3 - peak + (i % 2) * .03
        start = V(x * (.66 + .20 * abs(x) ** 3), y * .58 + .02, hz)
        ctrl = V(x * .90, y * .74 + .16, 1.30)
        lock(start, ctrl, top + V(x * .12, y * .10, 0), .165, .10 + .03 * (i % 2), ('hair', 'hair_light', 'hair', 'hair_dark')[i % 4], n=8, root=.12)
    for i, a in enumerate(np.radians(np.linspace(8, 172, 11))):              # nuca
        x, y = np.cos(a), np.sin(a)
        lock(V(x * .93, y * .95 + .12, -.35 + .25 * (1 - y)), V(x * 1.02, y * 1.12 + .2, .65), top + V(x * .12, y * .1, 0), .24, .14, 'hair_dark' if i % 2 else 'hair')
    # basette che scendono nella barba
    for s in (-1, 1):
        for k in range(3):
            lock(V(s * (.80 + .02 * k), -.34 + .11 * k, .46 - .05 * k), V(s * .96, -.42 + .10 * k, .02), V(s * (.80 + .02 * k), -.50 + .10 * k, -.60), .085, .075, 'hair_dark' if k == 1 else 'hair', tip=.9, root=.15)
    # crocchia: fascetta di bronzo e coda alta
    m.ring(H(top + V(0, 0, .02)), HEAD_ROT @ V(0, .25, 1), .19 * HS, .07 * HS, .16 * HS, 'bronze', 'head', sides=8)
    for i in range(9):
        a = i * 2 * np.pi / 9; r = .10
        c0 = top + V(np.cos(a) * r, np.sin(a) * r, .0)
        lock(c0, top + V(np.cos(a) * .42, .14 + np.sin(a) * .34, .78), top + V(np.cos(a) * .38, .95 + np.sin(a) * .22, .02 - .45 * (i % 3) / 2), .16, .13, ('hair', 'hair_light', 'hair_dark')[i % 3], tip=.2, n=7, sway=np.linspace(0, .35, 7) ** 1)
    lock(top + V(0, 0, 0), top + V(0, .1, .8), top + V(0, .95, .15), .24, .24, 'hair', tip=.3)
    # ------------------------------------------------------------------ baffi e barba
    for s in (-1, 1):
        smirk = .13 if s > 0 else 0
        for k in range(4):
            lock(V(s * (.05 + .05 * k), -1.09 + .04 * k, -.42 - .025 * k), V(s * (.36 + .06 * k), -1.16 + .04 * k, -.46 - .08 * k + smirk), V(s * (.70 - .05 * k), -.86 + .03 * k, -.92 - .17 * k + smirk * 1.8), .125 - .012 * k, .11, ('hair_light', 'hair', 'hair', 'hair_dark')[k], 'baffi', n=6, tip=.22, up=HEAD_ROT @ V(0, -1, .2), sway=np.linspace(0, .12, 6))
    # massa della barba: ciocche dalla mascella ai due nodi delle trecce, appoggiate sul petto
    IH = lambda w: ((np.asarray(w, float) - HC) @ HEAD_ROT) / HS
    knotW = {-1: V(-.098, -.352, 1.135), 1: V(.098, -.352, 1.135)}; knot = {k: IH(v) for k, v in knotW.items()}
    N = 13; jaw = []
    for t in np.linspace(-1, 1, N):
        a = t * 1.45; jaw.append(V(np.sin(a) * .84, -np.cos(a) * .84 - .04, -.66 - .26 * np.cos(a) + .12 * abs(t)))
    for layer, (dz, w, th, out) in enumerate(((-.10, .27, .14, .0), (.06, .235, .12, .06), (.22, .20, .11, .12))):
        for i, j in enumerate(jaw):
            if layer == 1 and i == 0: continue
            t = np.linspace(-1, 1, N)[i]; sg = -1 if (t < 0 or (t == 0 and layer % 2)) else 1; k = knot[sg]
            st = j * V(1, 1, 1) + V(0, 0, dz * (.6 + .6 * abs(t)))
            spread = V((st[0] - k[0]) * .22, .10 * abs(t) - .05 * (layer == 2), .06 + .05 * layer)
            end = k + spread * V(1, 1, 1)
            mid = V(st[0] * (1.02 + .10 * abs(t)) + sg * .02, min(st[1], end[1]) * .55 + end[1] * .45 - .12 - out, (st[2] * .45 + end[2] * .55) + .10)
            col = ('hair_dark', 'hair', 'hair_light')[(layer + (i % 5 == 2)) % 3] if layer < 2 else ('hair', 'hair_light')[i % 2]
            lock(st, mid, end, w, th, col, 'beard', n=8, tip=.42, up=HEAD_ROT @ norm(V(st[0] * .6, -1, .1)), sway=np.linspace(0, .3, 8), root=.3)
    # mento e centro: ciuffi che scendono fra le trecce, sopra il medaglione
    for i, (x, L, w) in enumerate(((-.24, -2.02, .20), (.24, -2.02, .20), (-.11, -2.26, .20), (.12, -2.22, .19), (0, -2.44, .17))):
        lock(V(x * .9, -.92, -.86 - .03 * i), V(x * 1.35, -2.02 - .03 * i, -1.30), V(x * .55, -1.80 - .02 * i, L), w, .15, ('hair', 'hair_dark', 'hair_light', 'hair', 'hair_light')[i], 'beard', n=8, tip=.06, up=HEAD_ROT @ V(0, -1, 0), sway=np.linspace(0, .45, 8), root=.4)
    for x in (-.17, -.06, .06, .17):
        lock(V(x, -.96, -.71), V(x * 1.2, -1.14, -.92), V(x * 1.3, -1.28, -1.25), .085, .08, 'hair_light' if abs(x) < .1 else 'hair', 'beard', n=5, tip=.25, up=HEAD_ROT @ V(0, -1, 0), sway=np.linspace(0, .15, 5))
    # trecce: tre capi intrecciati, fascette esagonali di bronzo
    for sg in (-1, 1):
        A = knotW[sg]; B = A + V(sg * .035, -.030, -.20); C = B + V(sg * .006, .020, -.15)
        axis = bez([A, B, C], 40); L = 40
        for st in range(3):
            pts = []
            for i in range(L):
                t = i / (L - 1); ph = t * 2 * np.pi * 2.6 + st * 2 * np.pi / 3; r = .030 * (1 - .35 * t)
                pts.append(axis[i] + V(np.sin(ph) * r, np.sin(2 * ph) * r * .42 - .004, 0))
            sel = np.linspace(0, L - 1, 17).astype(int); t = np.linspace(0, 1, 17)
            m.tube(np.array(pts)[sel], .023 * (1 - .35 * t), .021 * (1 - .35 * t), ('hair', 'hair_light', 'hair_dark')[st], 'braidR' if sg > 0 else 'braidL', sides=5, up=V(0, -1, 0), sway=.3 + t * .7)
        bone = 'braidR' if sg > 0 else 'braidL'
        for t, r in ((.0, .046), (.52, .038), (.98, .031)):
            i = int(t * (L - 1)); ax = norm(axis[min(i + 1, L - 1)] - axis[max(i - 1, 0)])
            m.ring(axis[i], ax, r, .011, .036, 'bronze', bone, sides=6, sway=.3 + .7 * t)
            m.ring(axis[i], ax, r + .009, .006, .012, 'bronze_dark', bone, sides=6, sway=.3 + .7 * t)
        for k in range(4):
            a = k * np.pi / 2; e = axis[-1]
            m.tube(bez([e, e + V(np.cos(a) * .022, np.sin(a) * .018 - .004, -.045), e + V(np.cos(a) * .006, 0, -.092)], 4), [.017, .016, .011, .002], [.015, .014, .01, .002], ('hair', 'hair_light')[k % 2], bone, sides=4, sway=np.full(4, 1.))
    # orecchino
    m.ring(H((-.99, .04, -.36)), HEAD_ROT @ V(0, 1, 0), .045 * HS, .035 * HS, .06 * HS, 'bronze', 'head', sides=6, up=V(0, 0, 1))
    body(m); cloak(m); arms(m); staff(m); masks(m); plinth(m)
    return m

# ---------------------------------------------------------------------- basamento con l'anello della vita
RING_N = 40
def plinth(m):
    n = 8; ph = np.pi / 8
    def oc(r, z): a = np.arange(n) * 2 * np.pi / n + ph; return np.stack([np.cos(a) * r, np.sin(a) * r * .86, np.full(n, z)], -1)
    m.loft([oc(1.02, -.30), oc(1.02, -.235), oc(.93, -.20), oc(.89, -.10), oc(.955, -.075), oc(.955, -.02), oc(.93, 0)], 'stone', 'plinth', cap=(True, False), var=.09)
    m.loft([oc(.93, 0), oc(.895, 0)], 'bronze', 'plinth', cap=(False, False)); m.loft([oc(.895, 0), oc(.895, -.012)], 'bronze_dark', 'plinth', cap=(False, False))
    m.loft([oc(.895, -.012), oc(.80, -.012)], 'stone_dark', 'plinth', cap=(False, False)); m.loft([oc(.80, -.012), oc(.80, 0)], 'bronze_dark', 'plinth', cap=(False, False)); m.loft([oc(.80, 0), oc(.78, 0)], 'bronze', 'plinth', cap=(False, False))
    m.loft([oc(.78, 0), oc(.42, 0), oc(.20, 0)], 'stone', 'plinth', cap=(False, True), var=.12)
    # tacche luminose, dalla parte frontale in senso orario
    P = np.vstack([oc(1, 0), oc(1, 0)[:1]]); seg = np.linalg.norm(np.diff(P[:, :2], axis=0), axis=1); L = np.r_[0, np.cumsum(seg)]
    def at(u): u = (u % 1) * L[-1]; i = min(np.searchsorted(L, u, 'right') - 1, n - 1); k = (u - L[i]) / seg[i]; return P[i] * (1 - k) + P[i + 1] * k
    u0 = min(np.linspace(0, 1, 2001), key=lambda u: at(u)[1] + abs(at(u)[0]) * .5)
    for i in range(RING_N):
        a, b = at(u0 - (i + .12) / RING_N), at(u0 - (i + .88) / RING_N); q = lambda p, r, z: V(p[0] * r, p[1] * r, z)
        m.add([q(a, .815, -.004), q(b, .815, -.004), q(b, .882, -.004), q(a, .882, -.004)], [[0, 1, 2, 3]], 'ringlight', f'ring_{i:02d}', var=0, flip=False); m.add([q(a, .815, -.004), q(b, .815, -.004), q(b, .882, -.004), q(a, .882, -.004)], [[0, 1, 2, 3]], 'ringlight', f'ring_{i:02d}', var=0, flip=True)
    # rombi di bronzo sulle otto facce
    for i in range(n):
        a = i * 2 * np.pi / n + ph + np.pi / n; o = V(np.cos(a), np.sin(a), 0); s = V(-np.sin(a), np.cos(a), 0); c = V(np.cos(a) * .915 * .924, np.sin(a) * .915 * .924 * .86, -.15)
        m.add([c + s * .07, c + V(0, 0, .042), c - s * .07, c - V(0, 0, .042), c + o * .02], [[0, 1, 4], [1, 2, 4], [2, 3, 4], [3, 0, 4]], 'bronze', 'plinth'); m.add([c + o * .012 + s * .026, c + o * .012 + V(0, 0, .017), c + o * .012 - s * .026, c + o * .012 - V(0, 0, .017), c + o * .034], [[0, 1, 4], [1, 2, 4], [2, 3, 4], [3, 0, 4]], 'gem', 'plinth')

# ---------------------------------------------------------------------- corpo
def ringxy(cx, cy, z, rx, ry, n, phase=0., sq=2.4, wob=None):
    a = np.arange(n) * 2 * np.pi / n + phase; c, s = np.cos(a), np.sin(a)
    r = (np.abs(c) ** sq + np.abs(s) ** sq) ** (-1 / sq)
    if wob is not None: r = r * wob(a)
    return np.stack([cx + rx * r * c, cy + ry * r * s, np.full(n, z)], -1)

def body(m):
    n = 16
    # stivali, calzoni
    for s in (-1, 1):
        cx = s * .175
        m.loft([ringxy(cx * 1.02, -.045, 0, .108, .175, 10), ringxy(cx * 1.02, -.045, .055, .112, .180, 10), ringxy(cx, -.02, .115, .095, .135, 10), ringxy(cx, .02, .19, .092, .098, 10), ringxy(cx, .02, .27, .105, .108, 10)], 'leather', 'legs')
        m.loft([ringxy(cx * 1.02, -.045, -.004, .116, .184, 10), ringxy(cx * 1.02, -.045, .03, .116, .184, 10)], 'leather_dark', 'legs')
        m.hull([V(cx * 1.02 + x * .098, -.150 + y, z) for x, y, z in ((-1.05, 0, -.002), (1.05, 0, -.002), (-.95, .02, .085), (.95, .02, .085), (-.6, .03, .118), (.6, .03, .118), (-.75, -.080, .0), (.75, -.080, .0), (-.6, -.072, .06), (.6, -.072, .06))], 'iron', 'legs')
        m.ring(V(cx, .02, .262), V(0, 0, 1), .103, .017, .045, 'leather_dark', 'legs', sides=10)
        m.box((cx + s * 0, -.105, .262), (.05, .022, .05), 'bronze', 'legs', bevel=.2, rot=rot((0, 1, 0), 45))
        m.loft([ringxy(cx, .02, .25, .10, .10, 10), ringxy(cx * .98, .02, .36, .135, .135, 10), ringxy(cx * .9, .02, .52, .15, .17, 10)], 'cloth_dark', 'legs')
    # tunica con falda e pieghe
    fold = lambda k, am: (lambda a: 1 + am * np.abs(((a * k / np.pi) % 2) - 1))
    m.loft([ringxy(0, .0, .335, .335, .255, 24, wob=fold(12, .10)), ringxy(0, 0, .45, .325, .25, 24, wob=fold(12, .07)), ringxy(0, 0, .60, .30, .24, 24, wob=fold(12, .025)), ringxy(0, 0, .70, .292, .238, 24)], 'cloth', 'torso', cap=(True, False), sway=np.repeat(np.array([[.35], [.2], [.05], [0]]), 24, 1))
    # bordo ricamato in fondo alla tunica
    m.loft([ringxy(0, .0, .332, .343, .262, 24, wob=fold(12, .10)), ringxy(0, 0, .378, .340, .260, 24, wob=fold(12, .09))], 'bronze_dark', 'torso', cap=(False, False), sway=np.repeat(np.array([[.35], [.3]]), 24, 1))
    # torso a botte, corpetto
    m.loft([ringxy(0, 0, .68, .295, .24, n), ringxy(0, -.02, .80, .325, .275, n), ringxy(0, -.02, .95, .345, .285, n), ringxy(0, 0, 1.10, .35, .262, n), ringxy(0, .02, 1.23, .31, .215, n), ringxy(0, .03, 1.31, .17, .15, n)], 'cloth', 'torso')
    # stola frontale con rombi nanici
    m.loft([[V(x * w, y, z) for x, y0 in ((-1, 0), (1, 0), (1, .02), (-1, .02)) for y in (yy + y0,)] for w, yy, z in ((.105, -.272, .30), (.10, -.275, .45), (.092, -.262, .66), (.092, -.300, .80), (.092, -.312, .95), (.085, -.282, 1.10), (.075, -.225, 1.24))], 'stole', 'torso', sway=np.repeat(np.array([.4, .2, 0, 0, 0, 0, 0])[:, None], 4, 1))
    def rhomb(c, r, mat, d=.012, tilt=0, bone='torso', sw=0):
        c = np.asarray(c, float); pts = [c + V(r, 0, 0), c + V(0, 0, r * 1.25), c + V(-r, 0, 0), c + V(0, 0, -r * 1.25), c + V(0, -d, tilt)]
        m.add(pts, [[1, 0, 4], [2, 1, 4], [3, 2, 4], [0, 3, 4]], mat, bone, sway=np.full(5, sw), flip=True)
    for z, y, sw in ((.375, -.288, .3), (.49, -.288, .15)):
        rhomb((0, y, z), .052, 'bronze', sw=sw); rhomb((0, y - .008, z), .026, 'gem', .012, sw=sw)
    m.box((0, -.281, .318), (.222, .03, .03), 'bronze', 'torso', bevel=.2)
    # cintura larga con fibbia
    m.loft([ringxy(0, -.006, .655, .312, .258, n), ringxy(0, -.008, .665, .322, .268, n), ringxy(0, -.012, .765, .334, .284, n), ringxy(0, -.012, .775, .322, .27, n)], 'leather', 'torso', cap=(False, False))
    m.loft([ringxy(0, -.008, .667, .325, .271, n), ringxy(0, -.008, .681, .328, .274, n)], 'bronze_dark', 'torso', cap=(False, False)); m.loft([ringxy(0, -.012, .75, .334, .284, n), ringxy(0, -.012, .764, .337, .287, n)], 'bronze_dark', 'torso', cap=(False, False))
    m.hull([V(x, -.292 + y, .715 + z) for x, y, z in ((-.085, 0, 0), (.085, 0, 0), (0, 0, .085), (0, 0, -.085), (-.05, 0, .062), (.05, 0, .062), (-.05, 0, -.062), (.05, 0, -.062), (-.045, -.028, 0), (.045, -.028, 0), (0, -.028, .045), (0, -.028, -.045))], 'bronze', 'torso')
    m.hull([V(x, -.322 + y, .715 + z) for x, y, z in ((-.024, 0, 0), (.024, 0, 0), (0, 0, .03), (0, 0, -.03), (0, -.016, 0), (0, .02, 0))], 'gem', 'torso')
    # borse e chiavi
    m.box((-.235, -.215, .60), (.105, .08, .12), 'leather', 'torso', bevel=.18, rot=rot((0, 0, 1), -38)); m.box((-.245, -.232, .635), (.115, .085, .055), 'leather_dark', 'torso', bevel=.2, rot=rot((0, 0, 1), -38)); m.box((-.272, -.268, .608), (.022, .022, .03), 'bronze', 'torso', bevel=.2, rot=rot((0, 0, 1), -38))
    # libro/rotolo del culto al fianco
    m.box((.245, -.205, .585), (.05, .115, .15), 'cloak_in', 'torso', bevel=.08, rot=rot((0, 0, 1), 42)); m.box((.245, -.205, .585), (.036, .121, .138), 'ivory', 'torso', bevel=.02, rot=rot((0, 0, 1), 42)); m.box((.262, -.222, .585), (.03, .03, .05), 'bronze', 'torso', bevel=.2, rot=rot((0, 0, 1), 42))
    # medaglione con maschera tra le trecce, catena
    mc = V(0, -.338, 1.015)
    for s in (-1, 1):
        P = bez([mc + V(s * .028, .004, .05), V(s * .10, -.335, 1.13), V(s * .19, -.235, 1.27)], 9)
        for i in range(8):
            c = (P[i] + P[i + 1]) / 2; m.ring(c, V(0, 1, 0) if i % 2 else V(1, 0, 0), .008, .006, .010, 'bronze', 'torso', sides=5)
    m.lathe([(0, -.012), (.058, -.012), (.066, 0), (.062, .010), (.050, .014), (.047, .008), (0, .008)], mc, 'bronze', 'torso', sides=8, axis=V(0, -1, 0), up=V(0, 0, 1), phase=np.pi / 8)
    m.lathe([(0, .009), (.046, .009)], mc, 'cloak_in', 'torso', sides=8, axis=V(0, -1, 0), up=V(0, 0, 1), phase=np.pi / 8)
    halfmask(m, lambda p: mc + V(p[0] * .040, -.012 - (1 - abs(p[0]) ** 2) * .012 + p[1] * .02, p[2] * .040), 'ivory', 'torso', eye='pupil')

def halfmask(m, xf, mat, bone, eye='pupil'):
    g = [(-1, 0, .30), (-.5, 0, .52), (0, 0, .40), (.5, 0, .52), (1, 0, .30), (.82, 0, -.25), (.42, 0, -.72), (0, 0, -.9), (-.42, 0, -.72), (-.82, 0, -.25), (0, -.5, -.12)]
    m.add([xf(V(*p)) for p in g], [[i, (i + 1) % 10, 10] for i in range(10)], mat, bone, flip=False)
    for s in (-1, 1):
        e = [(s * .18, -.62, .08), (s * .44, -.62, .24), (s * .72, -.62, .14), (s * .44, -.62, -.02)]
        m.add([xf(V(*p)) for p in e], [[0, 1, 2, 3]], eye, bone, var=0, flip=s < 0)

# ---------------------------------------------------------------------- mantello
def cloak(m):
    # telo: aperto davanti, pieghe a ventaglio
    n = 46; a0, a1 = np.radians(-52), np.radians(232)
    A = np.linspace(a0, a1, n); rows = [(1.255, .30, .235, .0), (1.12, .425, .315, .012), (.95, .465, .345, .03), (.74, .49, .37, .05), (.50, .53, .40, .072), (.28, .575, .43, .092), (.13, .60, .455, .105)]
    rings = []; sw = []
    for i, (z, rx, ry, am) in enumerate(rows):
        t = i / (len(rows) - 1)
        w = np.abs(((np.arange(n) * .5) % 2) - 1) * 2 - 1
        w = w + .5 * np.sin(A * 5 + 1.3)
        r = 1 + am * w
        edge = np.minimum(np.arange(n), n - 1 - np.arange(n)); open_ = np.clip(1 - edge / 4, 0, 1)
        x = np.cos(A) * rx * r; y = np.sin(A) * ry * r + .03 + .05 * t
        y = y - open_ * .03 * (1 - t); x = x * (1 + open_ * .08 * t)
        zz = z + (np.sin(A * 3) * .012 + np.where(np.arange(n) % 4 < 2, .0, .018)) * (1 if i == len(rows) - 1 else 0)
        rings.append(np.stack([x, y, zz if np.ndim(zz) else np.full(n, zz)], -1)); sw.append(np.full(n, t ** 1.6))
    m.loft(rings, 'cloak', 'cloak', closed=False, cap=(False, False), var=.07, sway=sw)
    inner = [r * V(.972, .972, 1) + V(0, 0, 0) for r in rings]
    m.loft(inner, 'cloak_in', 'cloak', closed=False, cap=(False, False), var=.05, sway=sw, flip=True)
    # bordo inferiore e davanti in bronzo brunito
    e1 = rings[-1] * V(1.004, 1.004, 1); e2 = rings[-1] * V(.996, .996, 1) + V(0, 0, .034)
    m.loft([e1, e2 + (rings[-2] - rings[-1]) * V(.2, .2, 0)], 'bronze_dark', 'cloak', closed=False, cap=(False, False), sway=[sw[-1], sw[-1]])
    for j in (0, n - 1):
        P = np.array([r[j] for r in rings]); d = norm(V(np.cos(A[j]), np.sin(A[j]), 0))
        m.tube(P, .012, .02, 'bronze_dark', 'cloak', sides=4, up=d, sway=[s[0] for s in sw])
    # mantellina sulle spalle, a falde angolari
    k = 26; B = np.linspace(np.radians(-68), np.radians(248), k)
    def mant(z, rx, ry, dy, tooth=0.):
        t = (np.arange(k) % 2) * tooth
        return np.stack([np.cos(B) * rx, np.sin(B) * ry + dy, np.full(k, z) - t], -1)
    R = [mant(1.36, .165, .15, .05), mant(1.335, .25, .205, .045), mant(1.275, .385, .275, .035), mant(1.17, .465, .335, .02), mant(1.035, .487, .365, .015, .055)]
    m.loft(R, 'cloak_hi', 'mantle', closed=False, cap=(False, False), var=.07, sway=[np.full(k, v) for v in (0, 0, 0, .05, .18)])
    m.loft([r * V(.965, .965, 1) for r in R], 'cloak_in', 'mantle', closed=False, cap=(False, False), var=.05, flip=True, sway=[np.full(k, v) for v in (0, 0, 0, .05, .18)])
    e = R[-1]; m.loft([e * V(1.006, 1.006, 1), (e * .8 + R[-2] * .2) * V(1.012, 1.012, 1)], 'bronze', 'mantle', closed=False, cap=(False, False), sway=[np.full(k, .18), np.full(k, .15)])
    # rombi sulla mantellina
    for i in range(3, k - 3, 4):
        p = R[3][i] * .45 + R[4][i] * .55 + V(0, 0, .02); o = norm(V(np.cos(B[i]), np.sin(B[i]) * 1.2, .18)); s = np.cross(V(0, 0, 1), o); u = np.cross(o, s); p = p + o * .008; r = .026
        m.add([p + s * r, p + u * r * 1.3, p - s * r, p - u * r * 1.3, p + o * .012], [[0, 1, 4], [1, 2, 4], [2, 3, 4], [3, 0, 4]], 'bronze', 'mantle', sway=np.full(5, .1))
    # collo alto a punte
    c = 17; D = np.linspace(np.radians(-38), np.radians(218), c); t = np.abs(np.linspace(-1, 1, c))
    lo = np.stack([np.cos(D) * .185, np.sin(D) * .165 + .05, np.full(c, 1.33)], -1); hi = np.stack([np.cos(D) * (.262 + .03 * t), np.sin(D) * .232 + .055 - .03 * t, 1.475 + .045 * (1 - t) - .03 * t + .02 * (np.arange(c) % 2)], -1)
    m.loft([lo, hi], 'cloak_hi', 'mantle', closed=False, cap=(False, False), var=.06); m.loft([lo * V(.93, .93, 1), hi * V(.965, .965, 1)], 'cloak_in', 'mantle', closed=False, cap=(False, False), var=.05, flip=True)
    m.tube(hi, .008, .012, 'bronze', 'mantle', sides=4, up=V(0, 0, 1))
    # fermagli
    for s in (-1, 1):
        p = V(s * .19, -.238, 1.275); m.lathe([(0, -.02), (.036, -.01), (.040, .004), (.026, .018), (0, .022)], p, 'bronze', 'mantle', sides=6, axis=norm(V(s * .35, -1, .25)), up=V(0, 0, 1)); m.lathe([(0, .018), (.017, .02), (0, .032)], p, 'gem', 'mantle', sides=6, axis=norm(V(s * .35, -1, .25)), up=V(0, 0, 1))

# ---------------------------------------------------------------------- braccia, mazza, maschere
STAFF_X, STAFF_Y = -.60, -.30
HAND_L = V(-.585, -.305, .985)              # sulla mazza (sinistra dell'immagine)
HAND_R = V(.56, -.40, 1.235)               # regge la maschera
def hand(m, bone, C, R, curl, thumb, spread=0., sc=1.):
    """Mano: palmo e dita a capsule, fuse e sfaccettate. Spazio locale: dita verso +Z, palmo verso -Y, pollice verso +X."""
    def f(p):
        d = ell(p, (0, 0, 0), (.062, .034, .062)); d = su(d, cap(p, (0, 0, -.03), (0, .0, -.10), .040, .036), .03)
        for i, x in enumerate((-.043, -.015, .014, .041)):
            L = (.030, .036, .035, .030)[i]; a = np.radians(curl[i]); b = V(x * 1.02, 0, .045); th = np.radians(spread * (i - 1.5))
            d1 = V(np.sin(th), -np.sin(a * .5), np.cos(a * .5)); k = b + d1 * L; d2 = V(np.sin(th), -np.sin(a * 1.35), np.cos(a * 1.35)); e = k + d2 * L * .85; d3 = V(np.sin(th), -np.sin(a * 2.1), np.cos(a * 2.1)); g = e + d3 * L * .6
            d = su(d, np.minimum(np.minimum(cap(p, b, k, .0175, .0165), cap(p, k, e, .0165, .0155)), cap(p, e, g, .0155, .013)), .006)
        t0, t1, t2 = (np.asarray(q, float) for q in thumb)
        return su(d, np.minimum(cap(p, t0, t1, .022, .019), cap(p, t1, t2, .019, .015)), .012)
    m.sdf(f, (-.12, -.15, -.16), (.13, .09, .19), .0062, 420, 'skin', bone, xf=lambda v: C + (v * sc) @ R.T, var=.05)
def sleeve(m, bone, S, E, W, folds=True):
    P = np.vstack([bez([S, (S + E) / 2 + (E - S) * 0, E], 4), bez([E, E + (W - E) * .5, W], 5)[1:]])
    r = np.array([.122, .124, .116, .108, .098, .092, .086, .080]); k = 10; up = V(0, -1, .1)
    rings = []
    for i in range(len(P)):
        t = norm(P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]); u = norm(up - t * np.dot(up, t)); s = np.cross(t, u); a = np.arange(k) * 2 * np.pi / k + (i % 2) * np.pi / k * .6
        rr = r[i] * (1 + .10 * np.where((np.arange(k) + i) % 3 == 0, 1, -.3)); rings.append(P[i] + (np.cos(a) * rr)[:, None] * s + (np.sin(a) * rr)[:, None] * u)
    m.loft(rings, 'cloth', bone, var=.07); ax = norm(P[-1] - P[-2])
    m.ring(P[-1] - ax * .012, ax, .072, .018, .034, 'bronze', bone, sides=10, up=up)
    # bracciale di cuoio
    m.lathe([(.060, -.01), (.070, .01), (.060, .10), (.052, .11)], P[-1] - ax * .02, 'leather', bone, sides=8, axis=ax, up=up, cap=(False, True)); m.ring(P[-1] + ax * .062, ax, .060, .010, .016, 'bronze', bone, sides=8, up=up)
def basis(z, y):  # colonne: x, y, z locali
    z = norm(z); y = norm(y - z * np.dot(y, z)); x = np.cross(y, z); return np.stack([x, y, z], 1)

def arms(m):
    # sinistra dell'immagine: pugno sulla mazza
    S, E, W = V(-.33, .0, 1.17), V(-.535, -.06, .95), V(-.585, -.215, .955); sleeve(m, 'armL', S, E, W)
    R = basis(V(-.55, -.72, .18), V(-.80, .60, 0)); hand(m, 'armL', V(-.612, -.262, .985), basis(V(-.15, -1, .12), V(-1, .15, 0)), (92, 95, 95, 92), ((.02, -.03, -.005), (.03, -.075, .02), (.012, -.085, .055)), sc=1.12)
    # destra dell'immagine: mano alzata che regge la maschera per il bordo
    S, E, W = V(.33, .0, 1.17), V(.52, -.10, .96), V(.545, -.305, 1.075); sleeve(m, 'armR', S, E, W)
    hand(m, 'armR', V(.548, -.372, 1.165), basis(V(.02, -.30, 1), V(.25, 1, .28)), (38, 40, 42, 46), ((-.045, -.012, -.02), (-.070, -.050, .025), (-.052, -.078, .062)), spread=7, sc=1.12)

def staff(m):
    x, y = STAFF_X, STAFF_Y; tilt = V(.03, .02, 0); P = lambda z: V(x, y, 0) + tilt * (z - .98) + V(0, 0, z)
    m.tube([P(z) for z in (.02, .4, .8, 1.2, 1.56)], [.024, .023, .022, .023, .024], [.024, .023, .022, .023, .024], 'wood', 'staff', sides=7)
    m.lathe([(.012, 0), (.036, .03), (.034, .11), (.026, .12)], P(0), 'iron', 'staff', sides=7)
    for z in (.70, .86, 1.12): m.ring(P(z), V(0, 0, 1), .023, .010, .03, 'bronze_dark', 'staff', sides=7)
    for k in range(5): m.ring(P(.90 + k * .036), V(0, 0, 1), .022, .008, .030, 'leather', 'staff', sides=7)
    # testa: blocco nanico a rombi con quattro flange e cristallo di Noxis
    T = P(1.62)
    m.lathe([(.026, -.10), (.046, -.075), (.040, -.055), (.056, -.04), (.056, .05), (.040, .065), (.044, .085), (.020, .115)], T, 'iron', 'staff', sides=8, phase=np.pi / 8)
    for i in range(4):
        a = i * np.pi / 2 + np.pi / 4; o = V(np.cos(a), np.sin(a), 0); s = V(-np.sin(a), np.cos(a), 0); q = T + o * .05
        m.hull([q + s * w * .5 + V(0, 0, z) + o * r for r, zs in ((0, (-.055, .06)), (.050, (-.082, .088)), (.082, (-.045, .05))) for z in zs for w in (-.034 if r < .06 else -.014, .034 if r < .06 else .014)], 'iron', 'staff')
        m.hull([q + o * .052 + s * w + V(0, 0, z) for w, z in ((.022, 0), (-.022, 0), (0, .034), (0, -.034))] + [q + o * .02 + V(0, 0, 0), q + o * .02 + V(0, 0, .02)], 'bronze', 'staff')
    m.ring(T + V(0, 0, .012), V(0, 0, 1), .056, .012, .022, 'bronze', 'staff', sides=8)
    m.hull([T + V(0, 0, .235), T + V(0, 0, .10)] + [T + V(np.cos(a) * r, np.sin(a) * r, z) for a, r, z in zip(np.arange(6) * np.pi / 3, (.030, .036, .030, .037, .031, .035), (.150, .165, .155, .170, .150, .160))], 'crystal', 'staff')
    for i in range(3):
        a = i * 2 * np.pi / 3 + .5; b = T + V(np.cos(a) * .036, np.sin(a) * .036, .085); m.tube(bez([b, b + V(np.cos(a) * .035, np.sin(a) * .035, .05), b + V(np.cos(a) * .004, np.sin(a) * .004, .11)], 5), [.010, .010, .009, .007, .003], [.012, .011, .009, .007, .003], 'bronze', 'staff', sides=4, up=V(np.cos(a), np.sin(a), 0))

# posa della maschera in mano: centro e orientamento (la faccia guarda lo spettatore, un po' verso l'alto)
MASK_HAND_C = V(.585, -.475, 1.335); MASK_HAND_R = rot((0, 0, 1), 16) @ rot((0, 1, 0), 14) @ rot((1, 0, 0), -10); MASK_S = .152
MASK_FACE_C = H((0, -1.13, .02)); MASK_FACE_R = HEAD_ROT; MASK_FACE_S = .222

def mask_mesh(kind):
    """Maschera intera nello spazio locale: x in [-1,1], z in [-1.3,1.2], fronte -Y. Superficie disegnata per punti, poi ispessita."""
    P = {}; F = []
    def surf(x, z):    # bombatura di base
        return .62 * (abs(x) ** 2.1) + .10 * z * z
    # colonne simmetriche: definizione della metà destra (x>=0)
    if kind == 'anziano':       # avorio, lunga, fronte alta e solchi
        rows = [(1.18, [(0, -.02), (.38, .0), (.62, .05)]), (.72, [(0, -.10), (.45, -.02), (.86, .0)]), (.38, [(0, -.16), (.16, -.20), (.46, -.22), (.80, -.12), (.98, .0)]), (.16, [(0, -.22), (.18, -.06), (.44, .06), (.72, -.02), (.98, .0)]), (-.05, [(0, -.42), (.17, -.14), (.46, -.12), (.74, -.10), (.96, .0)]), (-.32, [(0, -.56), (.19, -.26), (.50, -.10), (.88, .0)]), (-.56, [(0, -.18), (.22, -.16), (.54, .02), (.78, .02)]), (-.78, [(0, -.20), (.26, -.12), (.56, .03)]), (-1.10, [(0, -.26), (.26, -.18), (.42, .0)]), (-1.42, [(0, -.12), (.16, -.04)])]
    elif kind == 'mercante':    # dorata, naso lungo, mezzo sorriso
        rows = [(.98, [(0, .0), (.40, .02), (.74, .06)]), (.60, [(0, -.12), (.36, -.12), (.72, -.06), (1.0, .0)]), (.34, [(0, -.20), (.14, -.24), (.44, -.28), (.78, -.18), (1.06, -.02)]), (.12, [(0, -.32), (.15, -.10), (.42, .06), (.74, .0), (1.0, .0)]), (-.10, [(0, -.62), (.15, -.20), (.46, -.18), (.80, -.12), (.96, .0)]), (-.36, [(0, -1.0), (.17, -.38), (.52, -.24), (.86, .0)]), (-.54, [(0, -.30), (.20, -.20), (.62, -.10), (.80, .02)]), (-.72, [(0, -.16), (.30, -.16), (.60, .02)]), (-.98, [(0, -.16), (.30, -.08), (.44, .04)])]
    elif kind == 'guerriero':   # ferro, mandibola squadrata, fronte a cresta
        rows = [(1.12, [(0, -.22), (.30, .0), (.66, .06)]), (.70, [(0, -.32), (.34, -.08), (.82, .0), (1.0, .04)]), (.40, [(0, -.36), (.15, -.30), (.50, -.32), (.92, -.16), (1.06, .0)]), (.20, [(0, -.34), (.17, -.10), (.44, .08), (.80, .02), (1.06, .0)]), (-.02, [(0, -.42), (.17, -.18), (.48, -.18), (.84, -.12), (1.04, .0)]), (-.28, [(0, -.52), (.20, -.26), (.56, -.20), (1.0, .0)]), (-.54, [(0, -.26), (.26, -.24), (.62, -.14), (.94, .0)]), (-.82, [(0, -.24), (.30, -.22), (.62, -.06), (.80, .02)]), (-1.12, [(0, -.30), (.34, -.16), (.54, .0)])]
    else:                       # devoto: ossidiana viola, occhi chiusi, luna
        rows = [(1.20, [(0, .0), (.34, .02), (.58, .05)]), (.76, [(0, -.10), (.44, -.04), (.84, .0)]), (.40, [(0, -.16), (.16, -.18), (.48, -.18), (.80, -.10), (.96, .0)]), (.16, [(0, -.24), (.18, -.10), (.46, -.14), (.74, -.08), (.96, .0)]), (-.06, [(0, -.38), (.16, -.14), (.46, -.12), (.74, -.08), (.94, .0)]), (-.32, [(0, -.48), (.17, -.22), (.50, -.12), (.86, .0)]), (-.56, [(0, -.18), (.22, -.16), (.52, -.02), (.76, .0)]), (-.80, [(0, -.20), (.24, -.12), (.54, .02)]), (-1.16, [(0, -.14), (.26, -.04), (.36, .02)])]
    pts = []; ids = []
    for z, half in rows:
        full = [(-x, dy) for x, dy in half[::-1] if x > 0] + half; row = []
        for x, dy in full: row.append(len(pts)); pts.append(V(x, surf(x, z) + dy, z))
        ids.append(row)
    # triangolazione tra righe con numero diverso di punti (avanzamento per x)
    for a, b in zip(ids[:-1], ids[1:]):
        i = j = 0
        while i < len(a) - 1 or j < len(b) - 1:
            na = pts[a[i + 1]][0] if i < len(a) - 1 else 9; nb = pts[b[j + 1]][0] if j < len(b) - 1 else 9
            # simmetria: a parità di x avanza prima a sinistra sulla riga superiore
            if na < nb or (na == nb and na < 0): F.append([a[i], b[j], a[i + 1]]); i += 1
            else: F.append([a[i], b[j], b[j + 1]]); j += 1
    return np.array(pts), F, ids

MASK_MAT = {'anziano': 'ivory', 'mercante': 'gold', 'guerriero': 'iron', 'devoto': 'obsidian'}
def masks(m, kinds=('anziano', 'mercante', 'guerriero', 'devoto'), C=None, R=None, S=None, bone=None):
    C = MASK_HAND_C if C is None else C; R = MASK_HAND_R if R is None else R; S = MASK_S if S is None else S
    for k in kinds:
        b = bone or f'mask_{k}'; X = lambda p: C + (np.asarray(p, float) * S) @ R.T
        pts, F, ids = mask_mesh(k); mat = MASK_MAT[k]
        m.add([X(p) for p in pts], F, mat, b, var=.05)
        back = pts + V(0, .10, 0); m.add([X(p) for p in back], F, 'mask_in', b, var=.04, flip=True)
        # bordo
        edge = [r[0] for r in ids] + ids[-1][1:-1] + [r[-1] for r in ids[::-1]] + ids[0][1:-1][::-1]; n = len(edge)
        vv = [X(pts[i]) for i in edge] + [X(back[i]) for i in edge]; m.add(vv, [[i, i + n, (i + 1) % n + n, (i + 1) % n] for i in range(n)], mat, b, var=.04, flip=True)
        # occhi
        for s in (-1, 1):
            if k == 'devoto':   # palpebre chiuse: filo d'oro
                e = [V(s * .20, -.16, .10), V(s * .46, -.10, .0), V(s * .74, .22, .10)]; m.tube([X(p) for p in bez(e, 5)], S * .022, S * .03, 'gold', b, sides=4, up=R @ V(0, -1, 0))
            else:
                zz = {'anziano': .15, 'mercante': .12, 'guerriero': .20}[k]; dz = {'anziano': -.05, 'mercante': .06, 'guerriero': .05}[k]
                e = [(s * .20, zz - .01), (s * .42, zz + .085), (s * .72, zz + dz + .03), (s * .44, zz - .07)]
                ff = {'anziano': (-.02, .06, .32, .08), 'mercante': (-.05, .10, .30, .10), 'guerriero': (-.06, .12, .36, .12)}[k]
                m.add([X(V(x, f - .045, z)) for (x, z), f in zip(e, ff)], [[0, 1, 2, 3]], 'void', b, var=0, flip=s < 0)
        # tratti
        def mouth(P, mt, w=.03): m.tube([X(p) for p in bez(P, 6)], S * w, S * .03, mt, b, sides=4, up=R @ V(0, -1, 0))
        if k == 'anziano':
            mouth([V(-.26, -.14, -.70), V(0, -.24, -.64), V(.26, -.14, -.70)], 'void')
            for z, w in ((.86, .42), (1.0, .32)): m.tube([X(p) for p in bez([V(-w, .02, z), V(0, -.17, z + .06), V(w, .02, z)], 6)], S * .018, S * .022, 'ivory_dark', b, sides=4, up=R @ V(0, -1, 0))
            m.hull([X(V(x, y, z)) for x, y, z in ((-.16, -.28, -1.06), (.16, -.28, -1.06), (0, -.40, -1.2), (0, -.16, -1.72), (-.10, -.20, -1.35), (.10, -.20, -1.35), (0, -.10, -1.1))], 'ivory_dark', b)
        if k == 'mercante':
            mouth([V(-.30, -.12, -.72), V(.02, -.30, -.80), V(.46, -.02, -.52)], 'void', .036)
            m.add([X(V(0, -.18, .78)), X(V(.09, -.17, .66)), X(V(0, -.20, .54)), X(V(-.09, -.17, .66)), X(V(0, -.26, .66))], [[0, 1, 4], [1, 2, 4], [2, 3, 4], [3, 0, 4]], 'gem', b)
        if k == 'guerriero':
            mouth([V(-.36, -.16, -.70), V(0, -.36, -.66), V(.36, -.16, -.70)], 'void', .034)
            m.hull([X(V(x, y, z)) for x, y, z in ((0, -.36, .34), (0, -.50, .72), (0, -.40, 1.36), (-.09, -.22, .5), (.09, -.22, .5), (-.09, -.12, 1.1), (.09, -.12, 1.1), (0, .02, 1.3))], 'bronze', b)
            for s in (-1, 1): m.hull([X(V(s * x, y, z)) for x, y, z in ((.88, -.10, -.10), (1.12, .30, -.02), (.92, -.10, -.62), (1.02, .30, -.66), (.70, -.18, -.40))], 'bronze_dark', b)
        if k == 'devoto':
            mouth([V(-.22, -.12, -.70), V(0, -.24, -.70), V(.22, -.12, -.70)], 'gold', .022)
            mo = []; 
            for a in np.linspace(np.radians(50), np.radians(310), 9): mo.append((np.cos(a) * .15, .88 + np.sin(a) * .15))
            for a in np.linspace(np.radians(292), np.radians(68), 7): mo.append((.05 + np.cos(a) * .115, .88 + np.sin(a) * .115))
            nn = len(mo); cp = [X(V(x, -.14 + .5 * x * x, z)) for x, z in mo]; faces = [[i, i + 1, nn - 2 - i] for i in range(6)] + [[i + 1, nn - 3 - i, nn - 2 - i] for i in range(6)]
            m.add(cp, faces, 'gold', b, var=0); m.add(cp, faces, 'gold', b, var=0, flip=True)

if __name__ == '__main__':
    import collections
    m = build(); c = collections.Counter(t[2] for t in m.tris); print(len(m.tris), c)
