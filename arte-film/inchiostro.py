#!/usr/bin/env python3
"""Trasforma storyboard e tavola del costume in disegni a inchiostro trasparenti.
Uso: inchiostro.py storyboard.jpg costume.png   (servono numpy e opencv-python-headless)
La sfumatura ai bordi agisce prima della soglia: i tratti si assottigliano, non diventano grigi."""
import sys
import cv2
import numpy as np

OUT = 'public/inchiostro'
NOMI = ['occhio', 'inchino', 'carte', 'moneta', 'corte', 'maschere', 'clessidra', 'ombra', 'spilla', 'mantello', 'cappello', 'duevolti', 'volti', 'volto']
# Quanto ogni tavola si scioglie nel foglio: sinistra, alto, destra, basso (frazione del lato).
BORDI = {'occhio': (.22, .06, .10, .10), 'inchino': (.2, .18, .1, .1), 'carte': (.24, .04, .2, 0), 'moneta': (.22, .15, .06, .04), 'corte': (.1, .15, .15, .04),
         'maschere': (.2, .12, .12, .1), 'clessidra': (.3, .12, .16, .12), 'ombra': (.06, .12, .1, 0), 'spilla': (.3, .02, .1, 0), 'mantello': (.1, .02, .1, 0),
         'cappello': (.1, .02, .1, .03), 'duevolti': (.1, .04, .1, 0), 'volti': (.1, .04, .1, 0), 'volto': (.1, .04, .1, 0)}


def inchiostro(g, scala, bordi=(0, 0, 0, 0), chiaro=.66, scuro=.40, dettaglio=1.5):
    g = cv2.resize(g.astype(np.float32) / 255, None, fx=scala, fy=scala, interpolation=cv2.INTER_LANCZOS4)
    g = cv2.bilateralFilter(g, 9, .12, 5)
    b = cv2.GaussianBlur(g, (0, 0), 1.5)
    v = b + dettaglio * (b - cv2.GaussianBlur(g, (0, 0), 9))
    h, w = v.shape
    x, y = np.linspace(0, 1, w)[None], np.linspace(0, 1, h)[:, None]
    ombra = np.zeros_like(v)
    for d, f in zip((x, y, 1 - x, 1 - y), bordi):
        if f:
            ombra = np.maximum(ombra, np.clip(1 - d / f, 0, 1) ** 1.5)
    rumore = cv2.GaussianBlur(np.random.default_rng(7).random((h, w)).astype(np.float32), (0, 0), 14)
    rumore = (rumore - rumore.mean()) / (rumore.std() * 8)
    v = v + ombra * (.85 + rumore)
    t = np.clip((v - scuro) / (chiaro - scuro), 0, 1)
    return ((1 - t * t * (3 - 2 * t)) * 255).astype(np.uint8)


def salva(nome, a):
    out = np.zeros((*a.shape, 4), np.uint8)
    out[..., :3] = 11
    out[..., 3] = a
    cv2.imwrite(f'{OUT}/{nome}.webp', out, [cv2.IMWRITE_WEBP_QUALITY, 72])


tavole, costume = (cv2.imread(p, 0) for p in sys.argv[1:3])
for i, nome in enumerate(NOMI):
    x, y = (4, 518)[i % 2], 5 + 344 * (i // 2)
    salva(nome, inchiostro(tavole[y:y + 332, x:x + 506], 4, BORDI[nome]))
# La figura intera, da sola: apre la pagina iniziale e la stampa.
salva('figura', inchiostro(costume[8:1000, 62:640], 1.6, (0, .01, .03, .015), chiaro=.60, scuro=.22, dettaglio=1.2))
