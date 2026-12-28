"""Personaggio al 20° livello dal Builder, background personalizzato, scelte di livello, riposo breve con Dadi Vita,
esportazione/importazione, duplicazione, eliminazione con conferma, file non valido."""
import re, sys
from playwright.sync_api import sync_playwright
sys.path.insert(0, '/home/claude/brokk-builder/qa')
from helpers import seed, go

OUT = '/home/claude/qa/'
ok = []
def check(cond, msg): ok.append((bool(cond), msg)); print(('OK  ' if cond else 'FAIL'), msg)

with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    page = b.new_page(viewport={'width': 1280, 'height': 900}, accept_downloads=True)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    cid = seed(page)
    go(page, f'#/p/{cid}/builder/0')
    page.get_by_role('button', name='Aumenta livello').click(click_count=17); page.wait_for_timeout(100)
    check(page.locator('.stepper .v').first.inner_text() == '20', 'livello 20 impostato nel Builder')
    go(page, f'#/p/{cid}/builder/2')
    page.locator('button.option', has_text='Colpo divino').click()
    page.locator('button.option', has_text='Opzione B').click()
    check(page.locator('.alert.err').count() == 0, 'classe al 20°: Colpi Benedetti e equipaggiamento scelti')
    go(page, f'#/p/{cid}/builder/3')
    page.locator('button.option', has_text='Personalizzato').click()
    page.locator('label.field:has-text("Nome") input').first.fill('Ciarlatano (personalizzato)')
    for a in ['Destrezza', 'Costituzione', 'Carisma']: page.locator('.panel button.btn.small', has_text=a).first.click()
    for s in ['Inganno', 'Rapidità di mano']: page.locator('.panel button.btn.small', has_text=s).first.click()
    page.get_by_role('button', name='+1 a tutte e tre').click()
    for s in ['Persuasione', 'Intuizione', 'Arnesi da falsario']: page.locator('.panel button.btn.small', has_text=s).last.click()
    check(page.locator('.alert.err').count() == 0, 'background personalizzato completo')
    go(page, f'#/p/{cid}/builder/4')
    for lvl in ['4', '8', '12', '16']:
        page.locator(f'.li:has-text("Livello {lvl}") select').first.select_option('asi')
        page.locator(f'.li:has-text("Livello {lvl}") select').nth(1).select_option('wis')
    page.locator('.li:has-text("Livello 19") select').first.select_option('boon-of-fate')
    page.locator('.li:has-text("Livello 19") select').nth(1).select_option('wis')
    page.wait_for_timeout(200)
    check(page.locator('.alert.err').count() == 0, f'scelte di livello 4–19 complete {page.locator(".alert.err").all_inner_texts()[:2]}')
    page.screenshot(path=OUT + '30-lvl20-abilities.png', full_page=True)
    go(page, f'#/p/{cid}/builder/5')
    for n in ['Luce', 'Riparare']:
        cb = page.get_by_role('checkbox', name=f'Seleziona {n}', exact=True)
        if cb.count() and not cb.is_checked():
            cb.check()
    check(page.locator('.alert.err').count() == 0, f'trucchetti del 20° livello scelti {page.locator(".alert.err").all_inner_texts()[:2]}')
    go(page, f'#/p/{cid}/scheda/panoramica', 400)
    check('/scheda/panoramica' in page.url, 'personaggio di 20° livello giocabile')
    hp = page.locator('.vitals .hp-num').inner_text().replace('\n', '')
    check(re.match(r'^\d+/\d+$', hp) and int(hp.split('/')[1]) > 100, f'PF al 20° livello ({hp})')
    check('9 m' in page.locator('.vitals').inner_text(), 'velocità 9 m')
    for t in ['Caratteristiche', 'Competenze', 'Combattimento', 'Magia', 'Inventario', 'Risorse', 'Storia', 'Panoramica']:
        page.locator('.side-nav').get_by_role('link', name=t).click(); page.wait_for_timeout(120)
        check(page.locator('.section-head h1').inner_text() == t, f'sezione {t} al 20° livello')
    go(page, f'#/p/{cid}/scheda/risorse', 300)
    page.screenshot(path=OUT + '31-lvl20-features.png')
    check(page.get_by_role('button', name=re.compile('^Desiderio')).count() == 1, 'Intervento Divino Superiore: Desiderio disponibile al 20°')
    go(page, f'#/p/{cid}/scheda/magia', 300)
    page.get_by_role('button', name='Tutti i disponibili').click(); page.wait_for_timeout(200)
    check(page.locator('.spell-row').count() >= 133, f'elenco completo degli incantesimi ({page.locator(".spell-row").count()})')
    # riposo breve con Dadi Vita
    page.locator('.vitals').get_by_role('button', name='Danni', exact=True).click(); page.get_by_label('Quantità').fill('10'); page.locator('.modal footer .btn.danger').click(); page.wait_for_timeout(150)
    before = int(page.locator('.vitals .hp-num').inner_text().split('/')[0])
    page.locator('.rest-cell').get_by_role('button', name='Riposo breve').click(); page.get_by_role('button', name='Tira 1d8').click(); page.get_by_role('button', name='Tira 1d8').click()
    page.screenshot(path=OUT + '32-short-rest.png'); page.get_by_role('button', name='Completa il riposo breve').click(); page.wait_for_timeout(200)
    after = int(page.locator('.vitals .hp-num').inner_text().split('/')[0])
    check(after > before, f'riposo breve: PF {before} → {after} con 2 Dadi Vita')
    # esporta e reimporta come copia
    with page.expect_download() as dl: page.locator('.sidebar').get_by_role('button', name='JSON').click()
    path = dl.value.path()
    go(page, '#/archivio')
    page.locator('input[type=file]').set_input_files(path); page.wait_for_timeout(400)
    check(page.locator('.archive-row').count() == 2, 'importazione: 2 personaggi')
    page.locator('.archive-row').first.get_by_role('button', name='Duplica').click(); page.wait_for_timeout(150)
    check(page.locator('.archive-row').count() == 3, 'duplicazione: 3 personaggi')
    page.locator('.archive-row').last.get_by_role('button', name=re.compile('^Elimina')).click(); page.get_by_role('button', name='Elimina definitivamente').click(); page.wait_for_timeout(150)
    check(page.locator('.archive-row').count() == 2, 'eliminazione con conferma: 2 personaggi')
    open('/tmp/bad.json', 'w').write('{"hello":1}')
    page.locator('input[type=file]').set_input_files('/tmp/bad.json'); page.wait_for_timeout(300)
    t = page.locator('.toast').last.inner_text()
    check('Importazione non riuscita' in t and page.locator('.archive-row').count() == 2, f'file non valido rifiutato con un messaggio ({t[:80]})')
    check(not errors, f'nessun errore in console {errors[:2]}')
    b.close()
print('PASS' if all(c for c, _ in ok) else 'FAILED')
sys.exit(0 if all(c for c, _ in ok) else 1)
