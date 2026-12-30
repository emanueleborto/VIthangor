"""Prepara le nove illustrazioni per il sito, senza ridisegnarle.

Legge arte/originali/*.png (mai modificati) e scrive in public/illustrazioni/:
  - i disegni con il bianco esterno trasparente e l'interno delle figure opaco (carta);
  - i livelli separati che servono ai movimenti (vapore, piuma, fiamma, copia...);
  - una versione piccola «-m» per i telefoni;
  - src/art/contorni.json (sagome per aree sensibili e linee) e i tratti del duplicato.
Serve: python3 con numpy, opencv e pillow. Uso: python3 arte/illustrazioni.py
"""
import json
from pathlib import Path
import cv2
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SRC, OUT = ROOT / 'arte/originali', ROOT / 'public/illustrazioni'
OUT.mkdir(parents=True, exist_ok=True)
INK, PAPER, LO, HI = 16, 250, 14, 246
contours = {}


def gray(name):
    return cv2.imread(str(SRC / f'{name}.png'), 0)


def poly(shape, pts):
    m = np.zeros(shape, np.uint8)
    cv2.fillPoly(m, [np.array(pts, np.int32)], 255)
    return m


def silhouette(g, close, thr=215, keep=6000):
    """L'interno della figura: chiude i contorni aperti e scarta ciò che il bianco del foglio raggiunge."""
    p = close * 2
    ink = cv2.copyMakeBorder((g < thr).astype(np.uint8) * 255, p, p, p, p, cv2.BORDER_CONSTANT)
    c = cv2.morphologyEx(ink, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (close, close)))
    ff, m = 255 - c, np.zeros((ink.shape[0] + 2, ink.shape[1] + 2), np.uint8)
    cv2.floodFill(ff, m, (0, 0), 128)
    out = (ff != 128).astype(np.uint8)[p:-p, p:-p]
    _, lab, st, _ = cv2.connectedComponentsWithStats(out)
    return np.where(np.isin(lab, [i for i in range(1, len(st)) if st[i, 4] > keep]), 255, 0).astype(np.uint8)


def layer(g, sil, mask=None):
    """Inchiostro trasparente fuori dalla sagoma, carta piena dentro."""
    v = np.clip((g.astype(np.float32) - LO) / (HI - LO), 0, 1)
    m = cv2.GaussianBlur(sil, (3, 3), 0).astype(np.float32) / 255
    a_out = 1 - v
    a = m + (1 - m) * a_out
    col = (m * (INK + v * (PAPER - INK)) + (1 - m) * a_out * INK) / np.maximum(a, 1e-3)
    if mask is not None:
        a = a * (mask.astype(np.float32) / 255)
    col = np.where(a < .004, INK, col)
    return np.dstack([np.clip(col, 0, 255).astype(np.uint8), np.clip(a * 255, 0, 255).astype(np.uint8)])


def save(la, name, box=None, small=.55, q=80):
    if box:
        la = la[box[1]:box[3], box[0]:box[2]]
    im = Image.fromarray(la, 'LA').convert('RGBA')
    im.save(OUT / f'{name}.webp', quality=q, alpha_quality=88, method=6)
    if small:
        im.resize((round(im.width * small), round(im.height * small)), Image.LANCZOS).save(OUT / f'{name}-m.webp', quality=q, alpha_quality=85, method=6)


def outline(name, mask, eps=1.6):
    cs, _ = cv2.findContours(cv2.medianBlur(mask, 7), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    c = cv2.approxPolyDP(max(cs, key=cv2.contourArea), eps, True)[:, 0]
    contours[name] = 'M' + 'L'.join(f'{x} {y}' for x, y in c.tolist()) + 'Z'


# 04 Primo piano: figura, vapore e piuma
g = gray('vithangor-hero'); s = silhouette(g, 13)
vap = poly(g.shape, [(440, 330), (640, 330), (650, 400), (628, 430), (640, 470), (700, 492), (770, 508), (770, 570), (440, 570)])
plume = poly(g.shape, [(1213, 184), (1236, 40), (1290, 0), (1671, 0), (1671, 470), (1440, 430), (1452, 300), (1420, 232), (1345, 196), (1330, 176), (1225, 192)])
vap, plume = (cv2.GaussianBlur(x, (5, 5), 0) for x in (vap, plume))
s2 = s & ~poly(g.shape, [(440, 330), (640, 330), (628, 430), (640, 470), (700, 495), (770, 510), (770, 570), (440, 570)])
save(layer(g, s2, 255 - np.maximum(vap, plume)), 'vithangor-hero', small=.6)
save(layer(g, np.zeros_like(s), vap), 'vithangor-hero-vapore', (440, 330, 780, 570), None)
save(layer(g, s, plume), 'vithangor-hero-piuma', (1200, 0, 1672, 480), None)

# 01 Clessidra e tomo
g = gray('relics-hourglass-tome'); s = silhouette(g, 9)
left = poly(g.shape, [(0, 0), (570, 0), (570, 1023), (0, 1023)])
rib = poly(g.shape, [(905, 772), (985, 772), (1010, 840), (1060, 878), (1260, 905), (1260, 1023), (940, 1023), (925, 880)])
save(layer(g, s, left), 'clessidra', (30, 30, 570, 950))
save(layer(g, s, (255 - left) & ~rib), 'tomo', (560, 0, 1480, 920))
save(layer(g, s, rib), 'tomo-segnalibro', (900, 760, 1270, 1024), None)
outline('clessidra', s & left); outline('tomo', s & ~left & ~rib)

# 02 Mazza e scudo
g = gray('equipment-mace-shield'); s = silhouette(g, 7)
mace = poly(g.shape, [(280, 430), (348, 513), (440, 525), (427, 605), (445, 622), (470, 648), (520, 675), (520, 692), (560, 700), (650, 728), (730, 762), (800, 785), (900, 820), (960, 840), (1015, 845), (1040, 853), (1080, 875), (1100, 915), (1095, 965), (1080, 985), (1040, 1005), (985, 995), (940, 980), (900, 955), (830, 925), (760, 895), (700, 870), (620, 840), (540, 812), (500, 800), (470, 812), (440, 812), (375, 805), (290, 886), (215, 822), (125, 828), (118, 735), (45, 670), (108, 600), (100, 499), (205, 497)])
shield = poly(g.shape, [(860, 10), (940, 16), (1030, 55), (1060, 78), (1130, 135), (1230, 280), (1262, 330), (1290, 410), (1305, 520), (1300, 640), (1255, 770), (1190, 850), (1130, 870), (1085, 870), (1035, 850), (900, 818), (730, 758), (620, 720), (560, 645), (510, 540), (482, 400), (500, 280), (560, 170), (660, 80), (760, 28)])
save(layer(g, s), 'equipment-mace-shield')
outline('mazza', mace); outline('scudo', shield & ~mace)

# 03 Mano con fiamma: la mano resta ferma, la fiamma è un livello a parte
g = gray('spell-sacred-flame')
palm = poly(g.shape, [(470, 650), (560, 712), (625, 730), (690, 700), (760, 660), (868, 650), (1000, 760), (950, 950), (450, 900), (440, 700)])
s = silhouette(g, 9) | palm
fl = poly(g.shape, [(0, 0), (1253, 0), (1253, 380), (1100, 390), (1012, 452), (985, 442), (950, 414), (900, 407), (855, 424), (828, 470), (825, 520), (845, 580), (860, 612), (868, 650), (800, 652), (740, 665), (690, 700), (660, 742), (620, 745), (590, 735), (560, 712), (530, 692), (490, 662), (455, 640), (425, 605), (400, 588), (370, 550), (325, 525), (324, 470), (312, 425), (275, 400), (240, 402), (222, 420), (205, 440), (180, 456), (150, 452), (0, 420)])
flb = cv2.GaussianBlur(fl, (5, 5), 0)
hand = cv2.morphologyEx(s & ~fl, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
save(layer(g, hand, 255 - flb), 'spell-sacred-flame-mano')
sf = silhouette(g, 25) & fl
save(layer(g, sf, flb), 'spell-sacred-flame-fuoco', (60, 0, 1254, 760))

# 05 Gliecia: personaggio e paesaggio
g = gray('gliecia-gates')
who = poly(g.shape, [(0, 560), (60, 380), (250, 378), (420, 432), (460, 470), (455, 530), (535, 620), (535, 760), (470, 850), (420, 872), (330, 890), (262, 895), (238, 800), (110, 770), (0, 700)])
sw = silhouette(g, 9, 170) & who
sw = cv2.morphologyEx(sw, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
mw = cv2.dilate(sw, np.ones((5, 5), np.uint8))
save(layer(g, np.zeros_like(g), 255 - cv2.GaussianBlur(mw, (3, 3), 0)), 'gliecia-gates', q=76)
save(layer(g, sw, mw), 'gliecia-gates-vithangor', (0, 360, 560, 910))

# 06 Lettura
g = gray('vithangor-reading'); save(layer(g, silhouette(g, 11)), 'vithangor-reading')

# 09 Tavola: tre viste
g = gray('vithangor-turnaround'); s = silhouette(g, 11)
save(layer(g, s), 'vithangor-turnaround', small=.6)
for n, a, b in (('fronte', 0, 556), ('lato', 556, 1025), ('retro', 1025, 1536)):
    m = np.zeros_like(s); m[:, a:b] = s[:, a:b]; outline(n, m, 2.2)

# 07 Carica
g = gray('vithangor-combat'); save(layer(g, silhouette(g, 11)), 'vithangor-combat')

# 08 Duplicato: originale e copia separati lungo il mantello
g = gray('vithangor-duplicate'); s = silhouette(g, 9)
real = poly(g.shape, [(0, 0), (668, 0), (668, 228), (520, 238), (500, 246), (505, 262), (525, 268), (555, 300), (556, 330), (592, 372), (612, 395), (602, 440), (612, 480), (640, 530), (650, 548), (645, 590), (625, 620), (600, 650), (577, 690), (567, 730), (570, 765), (556, 800), (542, 850), (540, 870), (530, 900), (515, 918), (545, 945), (548, 1023), (0, 1023)])
rb = cv2.GaussianBlur(real, (3, 3), 0).astype(np.float32)
# L'ombra a terra finisce a setole, una riga più lunga e una più corta: niente sfumature grigie.
hairs = cv2.GaussianBlur(np.random.default_rng(8).random((g.shape[0], 1)).astype(np.float32), (1, 5), 0)
ends = 560 + (hairs - hairs.min()) / (hairs.max() - hairs.min()) * 230
top = 938 + np.clip((np.arange(g.shape[1]) - 540) / 9, 0, 40)
rows, cols = np.mgrid[:g.shape[0], :g.shape[1]]
floor = np.where((rows >= top) & (cols < ends), 255, 0).astype(np.float32)
save(layer(g, s & real, np.maximum(rb, floor).astype(np.uint8)), 'vithangor-duplicate-reale')
save(layer(g, s & ~real, (255 - rb).astype(np.uint8)), 'vithangor-duplicate-copia')
outline('reale', s & real)
sc = s & ~real; sc[938:] = 0; outline('copia', sc, 2.2)

# I tratti della copia, seguiti uno per uno: servono a costruirla e a scioglierla
rng = np.random.default_rng(8)
lum = cv2.GaussianBlur(g, (0, 0), .8).astype(np.float32); lum[real > 0] = 255; lum[940:] = 255
gx, gy = cv2.Sobel(lum, cv2.CV_32F, 1, 0), cv2.Sobel(lum, cv2.CV_32F, 0, 1)
J = [cv2.GaussianBlur(x, (0, 0), 1.6) for x in (gx * gx, gx * gy, gy * gy)]
ang = .5 * np.arctan2(2 * J[1], J[0] - J[2]) + np.pi / 2
free = lum < 165
H, W = g.shape
strokes = []
ys, xs = np.nonzero(free)
for k in rng.permutation(len(xs)):
    x0, y0 = xs[k], ys[k]
    if not free[y0, x0]:
        continue
    half = []
    for sgn in (1, -1):
        x, y, t, pts = float(x0), float(y0), ang[y0, x0] + (0 if sgn > 0 else np.pi), []
        for _ in range(26):
            x += 3 * np.cos(t); y += 3 * np.sin(t)
            i, j = int(round(x)), int(round(y))
            if not (0 <= i < W and 0 <= j < H) or lum[j, i] > 200:
                break
            pts.append((x, y))
            a = ang[j, i]
            t = a if np.cos(a - t) > 0 else a + np.pi
        half.append(pts)
    line = half[1][::-1] + [(float(x0), float(y0))] + half[0]
    cv2.polylines(m0 := np.zeros((H, W), np.uint8), [np.array(line, np.int32)], False, 1, 5) if len(line) > 1 else None
    if len(line) > 1:
        x1, y1 = np.min(line, 0).astype(int) - 4; x2, y2 = np.max(line, 0).astype(int) + 5
        x1, y1 = max(0, x1), max(0, y1)
        free[y1:y2, x1:x2] &= m0[y1:y2, x1:x2] == 0
    free[y0, x0] = False
    if len(line) >= 8:
        idx = np.linspace(0, len(line) - 1, 5).astype(int)
        strokes.append([int(round(v)) for q in idx for v in line[q]])
    if len(strokes) >= 2600:
        break
(OUT / 'duplicato-tratti.json').write_text(json.dumps(strokes, separators=(',', ':')))

(ROOT / 'src/art').mkdir(exist_ok=True)
(ROOT / 'src/art/contorni.json').write_text(json.dumps(contours, separators=(',', ':')))
print(len(strokes), 'tratti;', {k: len(v) for k, v in contours.items()})
