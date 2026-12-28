# Sorgenti dell'arte

Figura, maschere, sala, oggetti e dadi sono scolpiti in codice e resi con Blender (modulo Python `bpy`, Cycles). Nessuna immagine presa da altri.

```bash
cd arte && python -m venv venv && venv/bin/pip install bpy numpy && mkdir -p out
venv/bin/python export.py 160        # luce cotta nei vertici → out/vithangor.json, da copiare in src/components/figure/model.json
venv/bin/python stills.py            # figura ferma, busti, maschere
venv/bin/python figura_maschere.py   # figura intera con ogni maschera
venv/bin/python base_only.py         # solo il basamento
venv/bin/python hall.py finale senza # la sala
venv/bin/python relics.py finale     # gli otto oggetti
venv/bin/python dice.py              # facce dei dadi → src/components/dice/dice.json
python3 pack.py                      # WebP in src/assets/arte (serve Pillow)
```

`vithangor.py` è la scultura, `geo.py` gli attrezzi, `render.py` luci e macchina da presa. `cormorant.ttf` (Cormorant Garamond, licenza OFL) serve per i numeri sul d20.
Le icone sono disegnate a mano in `src/components/art/icons.ts`: ogni voce è `[linea, faccia]` su una griglia di 24.
