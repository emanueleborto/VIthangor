"""Accessibilità WCAG 2.2 AA (axe-core) su ogni schermata, temi Ossidiana e Avorio, più controlli manuali automatizzati:
un solo h1, punti di riferimento, tastiera (focus visibile e non coperto dalle barre fisse), finestre con Esc e ritorno del focus.
Richiede `npm i axe-core` in /home/claude/axe e `vite preview` sulla porta 4173."""
import json, sys
from playwright.sync_api import sync_playwright
sys.path.insert(0, '/home/claude/brokk-builder/qa')
from helpers import seed, go

AXE = open('/home/claude/axe/node_modules/axe-core/axe.min.js').read()
SECTIONS = ['panoramica', 'caratteristiche', 'competenze', 'combattimento', 'magia', 'inventario', 'risorse', 'storia']
res = {'checks': 0, 'violations': []}


def fail(where, rule, impact, targets):
    res['violations'].append({'where': where, 'id': rule, 'impact': impact, 'n': len(targets), 't': targets[:3]})


# «Il taglio» disegna fondo e bordo con ::before/::after: axe non misura il contrasto su pseudo-elementi.
# L'ombra (filter) della finestra viene tolta perché axe-core sbaglia l'ordine dei livelli quando c'è un filtro.
# Prima della misura il colore del fondo passa sull'elemento stesso e gli pseudo-elementi spariscono: i colori restano quelli veri.
FLATTEN = """() => {
  const old = document.getElementById('qa-piatto'); if (old) old.remove();
  let n = 0;
  for (const e of document.querySelectorAll('body *')) {
    const a = getComputedStyle(e, '::after');
    if (a.content !== 'none' && a.position === 'absolute' && a.clipPath !== 'none' && a.backgroundColor !== 'rgba(0, 0, 0, 0)' && getComputedStyle(e).backgroundColor === 'rgba(0, 0, 0, 0)') { e.style.backgroundColor = a.backgroundColor; e.dataset.qaPiatto = ''; n++; }
  }
  const s = document.createElement('style'); s.id = 'qa-piatto'; s.textContent = '[data-qa-piatto] { transition: none !important; } [data-qa-piatto]::before, [data-qa-piatto]::after { content: none !important; } body { background-image: none !important; } .modal { filter: none !important; }'; document.head.append(s);
  return n;
}"""
UNFLATTEN = """() => { document.getElementById('qa-piatto')?.remove(); document.querySelectorAll('[data-qa-piatto]').forEach((e) => { e.style.backgroundColor = ''; delete e.dataset.qaPiatto; }); }"""


def scena(pg, where):
    """Contrasto dei testi sopra la sala: si nasconde il testo, si fotografa lo sfondo e si prende il punto peggiore."""
    import io
    from PIL import Image
    boxes = pg.evaluate("""() => [...document.querySelectorAll('.scena :is(h1, p, dt, dd, a, .name, .cls, small)')].filter(e => e.checkVisibility() && !e.closest('.btn, .maschere')).map(e => { const r = document.createRange(); r.selectNodeContents(e); const b = r.getBoundingClientRect(); const s = getComputedStyle(e); return {t: e.innerText.slice(0, 24), x: b.x, y: b.y, w: b.width, h: b.height, c: s.color, big: parseFloat(s.fontSize) >= 24 || (parseFloat(s.fontSize) >= 18.66 && +s.fontWeight >= 700)}; }).filter(b => b.w > 2 && b.y >= 0 && b.y + b.h <= innerHeight)""")
    pg.evaluate("document.head.insertAdjacentHTML('beforeend', '<style id=qa-muto>.home-id *, .side-id * { visibility: hidden !important; transition: none !important; }</style>')")
    pg.wait_for_timeout(120)
    im = Image.open(io.BytesIO(pg.screenshot())).convert('RGB')
    pg.evaluate("document.getElementById('qa-muto').remove()")
    lin = lambda v: v / 12.92 if v <= .03928 else ((v + .055) / 1.055) ** 2.4
    lum = lambda c: .2126 * lin(c[0] / 255) + .7152 * lin(c[1] / 255) + .0722 * lin(c[2] / 255)
    for b in boxes:
        fg = lum([float(x) for x in b['c'].replace('rgba', 'rgb')[4:].rstrip(')').split(',')[:3]])
        area = im.crop((int(b['x']), int(b['y']), int(b['x'] + b['w']) + 1, int(b['y'] + b['h']) + 1))
        worst = max(lum(c) for _, c in area.getcolors(1 << 24))
        ratio = (max(fg, worst) + .05) / (min(fg, worst) + .05)
        res['checks'] += 1
        if ratio < (3 if b['big'] else 4.5): fail(where, 'contrasto-sulla-sala', 'serious', [f"{b['t']} {ratio:.2f}"])


def run_axe(pg, where):
    if pg.locator('.scena').count() and not pg.locator('[role=dialog]').count(): scena(pg, where)
    pg.evaluate(FLATTEN)
    pg.wait_for_timeout(150)
    if not pg.evaluate('!!window.axe'):
        pg.add_script_tag(content=AXE)
    r = pg.evaluate("""async () => { const r = await axe.run(document, {runOnly: {type: 'tag', values: ['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}, resultTypes: ['violations','passes']});
      return {v: r.violations.map(v => ({id: v.id, impact: v.impact, t: v.nodes.map(n => n.target.join(' ') + ' :: ' + (n.failureSummary||'').split('\\n')[1])})), p: r.passes.reduce((a, x) => a + x.nodes.length, 0)}; }""")
    res['checks'] += r['p'] + sum(len(v['t']) for v in r['v'])
    for v in r['v']:
        fail(where, v['id'], v['impact'], v['t'])
    pg.evaluate(UNFLATTEN)
    # struttura: un solo h1 e i punti di riferimento principali
    s = pg.evaluate("() => ({h1: document.querySelectorAll('h1').length, main: document.querySelectorAll('main').length, nav: document.querySelectorAll('nav').length, banner: document.querySelectorAll('header.topbar').length})")
    res['checks'] += 3
    if s['h1'] != 1: fail(where, 'un-solo-h1', 'moderate', [f"h1: {s['h1']}"])
    if s['main'] != 1: fail(where, 'landmark-main', 'moderate', [f"main: {s['main']}"])
    if s['nav'] < 1 or s['banner'] != 1: fail(where, 'landmark-nav-banner', 'moderate', [str(s)])


def keyboard(pg, where, presses=120):
    """Ogni elemento raggiunto con Tab ha un indicatore visibile e non è coperto dalle barre fisse (WCAG 2.4.7, 2.4.11)."""
    pg.evaluate('document.activeElement && document.activeElement.blur(); window.scrollTo(0, 0)')
    seen = 0
    for _ in range(presses):
        pg.keyboard.press('Tab')
        info = pg.evaluate("""() => { const e = document.activeElement; if (!e || e === document.body) return null; const s = getComputedStyle(e);
          const r = e.getBoundingClientRect();
          const covers = [...document.querySelectorAll('.topbar, .vitals, .bottom-nav')].filter(x => getComputedStyle(x).position !== 'static' && !x.contains(e)).map(x => x.getBoundingClientRect());
          const hidden = covers.some(c => r.top >= c.top && r.bottom <= c.bottom && r.left >= c.left && r.right <= c.right);
          return {id: e.tagName + ' ' + (e.getAttribute('aria-label') || e.innerText || e.value || '').trim().slice(0, 40), ring: (s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) >= 2) || s.boxShadow !== 'none', hidden, skip: e.classList.contains('skip-link')}; }""")
        if not info:
            continue
        seen += 1
        res['checks'] += 2
        if not info['ring']: fail(where, 'focus-visible', 'serious', [info['id']])
        if info['hidden'] and not info['skip']: fail(where, 'focus-not-obscured', 'serious', [info['id']])
    return seen


with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    for theme in ('obsidian', 'ivory'):
        for vw, vh in ((1366, 900), (390, 844)):
            tag = f'{theme} {vw}px'
            pg = b.new_page(viewport={'width': vw, 'height': vh}, reduced_motion='reduce')
            seed(pg, theme=theme, library=False)
            run_axe(pg, f'{tag} archivio vuoto')
            cid = seed(pg, theme=theme)
            run_axe(pg, f'{tag} home')
            go(pg, '#/archivio'); run_axe(pg, f'{tag} archivio')
            go(pg, '#/impostazioni'); run_axe(pg, f'{tag} impostazioni')
            for s in SECTIONS:
                go(pg, f'#/p/{cid}/scheda/{s}', 400)
                run_axe(pg, f'{tag} scheda {s}')
            for i in range(10):
                go(pg, f'#/p/{cid}/builder/{i}', 300)
                run_axe(pg, f'{tag} builder {i + 1}')
            # finestre di dialogo
            go(pg, f'#/p/{cid}/scheda/magia', 300)
            pg.locator('.spell-open').first.click(); pg.wait_for_timeout(200)
            run_axe(pg, f'{tag} finestra incantesimo')
            pg.keyboard.press('Escape'); pg.wait_for_timeout(100)
            go(pg, f'#/p/{cid}/scheda/panoramica', 300)
            pg.locator('.vitals').get_by_role('button', name='Danni', exact=True).click(); pg.wait_for_timeout(200)
            run_axe(pg, f'{tag} finestra danni')
            pg.keyboard.press('Escape')
            pg.evaluate("localStorage.setItem('dnd55-character-builder:library', 'rotto')"); pg.reload(); pg.wait_for_timeout(300)
            run_axe(pg, f'{tag} recupero dati')
            pg.close()

    # Tastiera su home, scheda, Builder (desktop e telefono)
    for vw, vh in ((1366, 900), (390, 844)):
        pg = b.new_page(viewport={'width': vw, 'height': vh}, reduced_motion='reduce')
        cid = seed(pg)
        for where, h in (('home', '#/'), ('scheda panoramica', f'#/p/{cid}/scheda/panoramica'), ('scheda combattimento', f'#/p/{cid}/scheda/combattimento'), ('builder classe', f'#/p/{cid}/builder/2')):
            go(pg, h, 300)
            n = keyboard(pg, f'tastiera {vw}px {where}')
            res['checks'] += 1
            if n < 10: fail(f'tastiera {vw}px {where}', 'pochi-elementi-raggiunti', 'serious', [str(n)])
        # Esc chiude e il focus torna al pulsante che ha aperto la finestra
        go(pg, f'#/p/{cid}/scheda/panoramica', 300)
        btn = pg.locator('.vitals').get_by_role('button', name='Cura', exact=True)
        btn.focus(); pg.keyboard.press('Enter'); pg.wait_for_timeout(200)
        opened = pg.locator('[role=dialog]').count() == 1
        inside = pg.evaluate("!!document.activeElement.closest('[role=dialog]')")
        pg.keyboard.press('Escape'); pg.wait_for_timeout(200)
        back = pg.evaluate("document.activeElement && document.activeElement.innerText.trim() === 'Cura'")
        res['checks'] += 3
        if not opened: fail(f'{vw}px', 'dialog-open', 'serious', ['Cura'])
        if not inside: fail(f'{vw}px', 'dialog-focus-inside', 'serious', ['Cura'])
        if not back or pg.locator('[role=dialog]').count(): fail(f'{vw}px', 'dialog-escape-return-focus', 'serious', ['Cura'])
        pg.close()
    b.close()

print(json.dumps({'checks': res['checks'], 'violations': len(res['violations'])}))
agg = {}
for v in res['violations']:
    agg.setdefault(v['id'], []).append(v)
for k, vs in agg.items():
    print(k, vs[0]['impact'], sum(v['n'] for v in vs), 'in', len(vs), 'schermate')
    for v in vs[:3]:
        print('   ', v['where'], v['t'][:2])
sys.exit(1 if res['violations'] else 0)
