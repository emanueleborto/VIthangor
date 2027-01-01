"""Prepara le sedici illustrazioni delle Strategie.

Legge arte/originali/strategie/*.png (mai modificati), corregge tre errori di disegno e scrive in
public/illustrazioni/ il solo inchiostro, con il bianco trasparente: vanno usate su carta.
Serve: python3 con numpy, opencv e pillow. Uso: python3 arte/strategie.py
"""
from pathlib import Path
import cv2
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SRC, OUT = ROOT / 'arte/originali/strategie', ROOT / 'public/illustrazioni'
INK, LO, HI = 16, 14, 244


def morbida(shape, pts):
    m = np.zeros(shape, np.uint8)
    cv2.fillPoly(m, [np.array(pts, np.int32)], 255)
    return cv2.GaussianBlur(m, (3, 3), 0).astype(np.float32) / 255


def tratto(g, a, b, w, col=20):
    """Un segno di penna da a a b, largo w."""
    s, x0, y0 = 8, int(min(a[0], b[0])) - 6, int(min(a[1], b[1])) - 6
    w0, h0 = int(abs(a[0] - b[0])) + 14, int(abs(a[1] - b[1])) + 14
    m = np.zeros((h0 * s, w0 * s), np.uint8)
    cv2.line(m, *(tuple(int(v) for v in ((p[0] - x0) * s, (p[1] - y0) * s)) for p in (a, b)), 255, max(1, int(w * s)), cv2.LINE_AA)
    m = cv2.resize(m, (w0, h0), interpolation=cv2.INTER_AREA).astype(np.float32) / 255
    r = g[y0:y0 + h0, x0:x0 + w0]
    r[:] = r * (1 - m) + col * m


def assi(shape, c, u):
    """Coordinate di ogni punto lungo u e di traverso, a partire da c."""
    yy, xx = np.mgrid[:shape[0], :shape[1]].astype(np.float32)
    n = np.array([-u[1], u[0]])
    return n, (xx - c[0]) * u[0] + (yy - c[1]) * u[1], (xx - c[0]) * n[0] + (yy - c[1]) * n[1]


def preleva(src, c, u, n, a, p):
    return cv2.remap(src, (c[0] + a * u[0] + p * n[0]).astype(np.float32), (c[1] + a * u[1] + p * n[1]).astype(np.float32), cv2.INTER_CUBIC)


def orco(g):
    """Le frecce avevano le alette attaccate alla punta: al loro posto prosegue l'asta con il suo alone."""
    src = g.copy()
    for c, t, passo, k, zone, barbe, w in (
        ((600, 541), (817, 701), 82, 1.12, [[(662, 508), (680, 516), (722, 538), (732, 592), (722, 604), (708, 612), (690, 602), (676, 580)], [(586, 597), (640, 594), (662, 606), (700, 626), (700, 636), (680, 640), (669, 643), (672, 652), (636, 646)]], [((731, 594), (711, 604)), ((671, 645), (683, 631))], 1.9),
        ((660, 378), (858, 468), 62, 1.06, [[(751, 372), (765, 376), (790, 386), (803, 412), (803, 420), (796, 428), (780, 426), (766, 414)], [(720, 438), (742, 428), (760, 430), (784, 436), (790, 444), (783, 450), (781, 456), (754, 458)]], [((803, 418), (790, 424)), ((782, 453), (789, 442))], 1.5),
        ((700, 271), (904, 336), 46, 1.03, [[(831, 286), (845, 290), (858, 296), (866, 309), (860, 315), (846, 314), (838, 308), (822, 302), (824, 300)], [(816, 328), (822, 318), (842, 320), (856, 324), (860, 328), (859, 334), (842, 338)]], [((866, 311), (858, 315)), ((860, 333), (863, 326))], 1.2),
        ((700, 201), (819, 222), 30, 1.0, [[(774, 196), (790, 199), (797, 210), (791, 216), (776, 212)], [(772, 222), (776, 216), (792, 218), (796, 224), (780, 227)]], [((797, 212), (792, 214)), ((794, 223), (793, 218))], 1),
    ):
        u = np.array(t, float) - c
        u /= np.hypot(*u)
        n, a, p = assi(g.shape, c, u)
        asta = preleva(src, c, u, n, a - passo, p / k)
        for z in zone:
            m = morbida(g.shape, z)
            g[:] = g * (1 - m) + asta * m
        for b in barbe:
            tratto(g, *b, w)
    return g


def signore(g):
    """La corda dell'arco attraversava l'occhio: ora passa dietro la testa."""
    m = np.zeros(g.shape, np.uint8)
    for a, b in (((536, 97), (508, 128)), ((508, 128), (503, 133))):
        cv2.line(m, a, b, 255, 3)
    return cv2.inpaint(g.astype(np.uint8), m, 2, cv2.INPAINT_TELEA).astype(np.float32)


def scambio(g):
    """L'asta dell'alabarda si scioglieva nel mantello: ora prosegue dritta fino al calcio."""
    c, u, src = np.array([652, 663.]), np.array([-1, -.285]), g.copy()
    u /= np.hypot(*u)
    n, a, p = assi(g.shape, c, u)
    f = np.mod(a, 110)
    asta = preleva(src, c, u, n, np.where(f > 55, 110 - f, f) + 2, p)
    q = lambda x, y: tuple(c + x * u + y * n)
    h = 10.5
    m = morbida(g.shape, [q(52, -h), q(226, -h), q(229, 0), q(226, h), q(52, h)])
    g[:] = g * (1 - m) + asta * m
    for s in (-1, 1):
        tratto(g, q(50, s * (h - 1)), q(226, s * (h - 1)), 2)
    for x, w in ((226, 2.4), (214, 1.3), (211, 1.3)):
        tratto(g, q(x, -h), q(x, h), w)
    return g


CORREZIONI = {'orco': orco, 'signore': signore, 'scambio': scambio}

if __name__ == '__main__':
    for f in sorted(SRC.glob('*.png')):
        g = cv2.imread(str(f), 0).astype(np.float32)
        g = np.clip(CORREZIONI.get(f.stem, lambda x: x)(g), 0, 255)
        a = np.clip((HI - g) / (HI - LO), 0, 1)
        la = np.dstack([np.full(g.shape, INK, np.uint8), (a * 255).astype(np.uint8)])
        im = Image.fromarray(la, 'LA').convert('RGBA')
        im.save(OUT / f'strat-{f.stem}.webp', quality=60, alpha_quality=72, method=6)
        im.resize((922, 461), Image.LANCZOS).save(OUT / f'strat-{f.stem}-m.webp', quality=60, alpha_quality=72, method=6)
