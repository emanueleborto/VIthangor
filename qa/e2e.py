"""Funzioni di base della scheda (porta della v2 sulla nuova interfaccia): tema, rinomina, livelli 3→5,
incantesimo da manuale con testo incollato, lancio registrato, ritratto (illustrato e caricato), nessun 2014."""
import re
import sys
from playwright.sync_api import sync_playwright
sys.path.insert(0, '/home/claude/brokk-builder/qa')
from helpers import seed, go, SETTINGS

ok = []
def check(cond, msg): ok.append((bool(cond), msg)); print(('OK  ' if cond else 'FAIL'), msg)

# immagine grande per la prova di compressione
from PIL import Image
Image.new('RGB', (3000, 2400), (120, 80, 60)).save('/tmp/big.jpg', quality=95)

with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    pg = b.new_page(viewport={'width': 1280, 'height': 900})
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: m.type == 'error' and errs.append(m.text))
    cid = seed(pg, theme='obsidian')
    # tema: Ossidiana di base, Avorio dalle impostazioni, ricordato
    check(pg.evaluate('document.documentElement.dataset.theme') == 'obsidian', 'tema Ossidiana di base')
    go(pg, '#/impostazioni'); pg.get_by_role('button', name='Avorio').click(); pg.wait_for_timeout(100)
    check(pg.evaluate('document.documentElement.dataset.theme') == 'ivory', 'passa al tema Avorio')
    pg.reload(); pg.wait_for_timeout(300)
    check(pg.evaluate('document.documentElement.dataset.theme') == 'ivory', 'tema ricordato dopo ricarica')
    pg.get_by_role('button', name='Ossidiana').click()
    # 2014 assenti
    go(pg, f'#/p/{cid}/builder/2')
    check('2014' not in pg.inner_text('body'), 'nessun richiamo al 2014 nel builder')
    go(pg, f'#/p/{cid}/scheda/panoramica')
    # rinomina
    pg.get_by_role('button', name='Vithangor Moskar: cambia il nome').click(); pg.keyboard.press('Control+A'); pg.keyboard.type('Vithangor il Mutevole'); pg.keyboard.press('Enter'); pg.wait_for_timeout(100)
    check(pg.locator('.name-btn').first.inner_text().split('\n')[0].strip() == 'Vithangor il Mutevole', 'rinomina')
    pg.get_by_role('button', name='Vithangor il Mutevole: cambia il nome').click(); pg.keyboard.press('Control+A'); pg.keyboard.type('   '); pg.keyboard.press('Enter'); pg.wait_for_timeout(100)
    check(pg.locator('.name-btn').first.inner_text().split('\n')[0].strip() == 'Vithangor il Mutevole', 'nome vuoto rifiutato')
    # livello 3 -> 5
    pg.locator('.sidebar').get_by_role('button', name='Sali di livello').click(); pg.wait_for_timeout(200)
    pg.get_by_label('Aumento o talento').select_option('asi'); pg.get_by_label('Caratteristica +2').select_option('wis')
    pg.get_by_label('Nuovo trucchetto 1').select_option('light')
    pg.get_by_role('button', name='Conferma il 4º livello').click(); pg.wait_for_timeout(300)
    pg.locator('.sidebar').get_by_role('button', name='Sali di livello').click(); pg.wait_for_timeout(300)
    pg.get_by_role('button', name='Conferma il 5º livello').click(); pg.wait_for_timeout(300)
    check('Chierico 5' in pg.locator('.side-id').inner_text(), 'livello 5 raggiunto')
    # incantesimo extra (testo dal manuale)
    go(pg, f'#/p/{cid}/scheda/magia')
    pg.get_by_role('button', name='Prepara incantesimi').click(); pg.wait_for_timeout(300)
    pg.get_by_label('Seleziona Morte apparente').check(); pg.wait_for_timeout(100)
    pg.locator('.modal').last.get_by_role('button', name='Morte apparente', exact=False).first.click(); pg.wait_for_timeout(200)
    dlg = pg.locator('.modal').last
    check('Testo da inserire dal manuale' in dlg.inner_text(), 'avviso testo da manuale')
    dlg.get_by_text('Incolla il testo dal tuo manuale').first.click()
    dlg.get_by_label('Testo del manuale per Morte apparente').fill('Testo di prova incollato.')
    check('Testo di prova incollato.' in dlg.inner_text(), 'testo incollato visibile')
    pg.keyboard.press('Escape'); pg.wait_for_timeout(100); pg.keyboard.press('Escape'); pg.wait_for_timeout(200)
    pg.locator('.spell-row', has_text='Morte apparente').first.get_by_role('button', name=re.compile('^Lancia ')).click(); pg.wait_for_timeout(200)
    pg.locator('.modal footer .btn.primary').click(); pg.wait_for_timeout(300)
    go(pg, f'#/p/{cid}/scheda/risorse')
    check('Morte apparente' in pg.locator('.panel', has_text='Registro delle attività').inner_text(), 'lancio registrato')
    # ritratto: illustrazione predefinita, poi immagine caricata e compressa
    go(pg, f'#/p/{cid}/scheda/storia')
    check(pg.locator('.appearance .portrait-art').count() == 1 and pg.locator('.appearance .portrait-art').evaluate('e => e.naturalWidth') >= 400, 'ritratto scolpito nitido (niente pixel art)')
    pg.locator('input[type=file][accept="image/*"]').set_input_files('/tmp/big.jpg'); pg.wait_for_timeout(1200)
    src = pg.locator('.appearance .portrait-img').first.get_attribute('src') or ''
    check(src.startswith('data:image/') and len(src) < 400000, 'immagine caricata e compressa')
    pg.get_by_role('button', name="Torna alla figura").click(); pg.wait_for_timeout(200)
    check(pg.locator('.appearance .portrait-art').count() == 1, 'si torna alla figura')
    pg.screenshot(path='/home/claude/qa/e2e-final.png')
    check(not errs, 'nessun errore in console: ' + '; '.join(errs)[:300])
    b.close()
print('PASS' if all(c for c, _ in ok) else 'FAILED')
sys.exit(0 if all(c for c, _ in ok) else 1)
