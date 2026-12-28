"""Controlli della v3 sulla nuova interfaccia: homepage-dashboard (al posto della pergamena), storia nella sezione Storia,
navigazione, Iniziato alla Magia (Mago e Druido), riposi, persistenza, animazioni ridotte.
Uso: npx vite build && npx vite preview --port 4173, poi python3 qa/e2e-v3.py"""
import re
import sys
from playwright.sync_api import sync_playwright
sys.path.insert(0, '/home/claude/brokk-builder/qa')
from helpers import seed, go

ok = []


def check(cond, msg):
    ok.append((bool(cond), msg))
    print(('OK  ' if cond else 'FAIL'), msg)


with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    errs = []

    def page(w, h):
        pg = b.new_page(viewport={'width': w, 'height': h})
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.on('console', lambda m: m.type == 'error' and errs.append(m.text))
        return pg

    # 1-3. homepage e storia leggibili su telefono, tablet, desktop
    for w, h in [(390, 780), (768, 1024), (1366, 860)]:
        pg = page(w, h)
        cid = seed(pg)
        check(pg.locator('.scena-home .figura').is_visible() and pg.get_by_role('heading', level=1, name='Vithangor Moskar').is_visible(), f'{w}px: la homepage mostra ritratto e nome')
        check(pg.locator('.scroll-home, .paper-body').count() == 0, f'{w}px: niente più pergamena iniziale')
        go(pg, f'#/p/{cid}/scheda/storia', 400)
        size = pg.locator('.narrative section p').first.evaluate('e => parseFloat(getComputedStyle(e).fontSize)')
        check(size >= 16, f'{w}px: testo della storia leggibile ({size:.1f}px)')
        check(pg.evaluate('document.documentElement.scrollWidth') <= w, f'{w}px: nessuno scorrimento orizzontale')
        check('Gliecia' in pg.locator('.narrative').inner_text(), f'{w}px: la storia compare nella sezione Storia')
        pg.close()

    pg = page(1366, 860)
    cid = seed(pg, motion='full')
    # 4-5. Continua apre la scheda; dalla scheda si torna alla home
    pg.get_by_role('button', name='Continua', exact=True).click(); pg.wait_for_timeout(400)
    check(pg.locator('.vitals').count() == 1, 'Continua apre la scheda')
    pg.get_by_role('link', name='Home', exact=True).click(); pg.wait_for_timeout(300)
    check(pg.get_by_role('button', name='Continua', exact=True).is_visible(), 'dalla scheda si torna alla home')
    pg.get_by_role('button', name='Continua', exact=True).click(); pg.wait_for_timeout(300)
    for t in ['Panoramica', 'Caratteristiche', 'Competenze', 'Combattimento', 'Magia', 'Inventario', 'Risorse', 'Storia']:
        check(pg.locator('.side-nav').get_by_role('link', name=t).count() == 1, f'navigazione: sezione «{t}»')
    go(pg, f'#/p/{cid}/scheda/magia', 300)
    cleric_before = pg.locator('.panel', has_text='Incantesimi del chierico').first.inner_text()

    # 7-8. Iniziato alla Magia (Mago) dal background personalizzato
    go(pg, f'#/p/{cid}/builder/3', 300)
    pg.locator('button.option', has_text='Personalizzato').click(); pg.wait_for_timeout(200)
    pg.locator('label.field:has-text("Talento d\'origine") select').select_option('magic-initiate'); pg.wait_for_timeout(400)
    modal = pg.locator('.modal')
    check(modal.is_visible(), 'scegliendo il talento si apre il pannello guidato')
    modal.get_by_role('radio', name='Mago').click()
    modal.get_by_role('button', name='Avanti', exact=True).click(); pg.wait_for_timeout(150)
    pg.get_by_label('Scegli Dardo di fuoco').check(); pg.get_by_label('Scegli Mano magica').check()
    check(not pg.get_by_label('Scegli Illusione minore').is_enabled(), 'non si possono scegliere più di 2 trucchetti')
    modal.get_by_role('button', name='Avanti', exact=True).click(); pg.wait_for_timeout(150)
    pg.get_by_label('Scegli Scudo').check()
    modal.get_by_role('button', name='Avanti', exact=True).click(); pg.wait_for_timeout(150)
    modal.get_by_role('radio', name='Intelligenza').click()
    modal.get_by_role('button', name='Avanti', exact=True).click(); pg.wait_for_timeout(150)
    check('Dardo di fuoco, Mano magica' in modal.inner_text() and 'Scudo' in modal.inner_text(), 'riepilogo prima della conferma')
    modal.get_by_role('button', name='Conferma').click(); pg.wait_for_timeout(300)
    pg.get_by_label('Nome', exact=True).fill('Iniziato di prova')
    for ab in ['Forza', 'Costituzione', 'Saggezza']:
        pg.locator('.panel.stack').get_by_role('button', name=ab, exact=True).click()
    for sk in ['Atletica', 'Storia']:
        pg.locator('.panel.stack').get_by_role('button', name=sk, exact=True).click()
    pg.get_by_role('button', name='+1 a tutte e tre').click(); pg.wait_for_timeout(150)

    # Druido come talento del 4° livello
    go(pg, f'#/p/{cid}/scheda/magia', 300)
    pg.locator('.sidebar').get_by_role('button', name='Sali di livello').click(); pg.wait_for_timeout(300)
    pg.get_by_label('Aumento o talento').select_option('magic-initiate'); pg.wait_for_timeout(300)
    wiz = pg.locator('.modal').last
    check(not wiz.get_by_role('radio', name='Mago').is_enabled(), 'la lista del Mago è già usata: ripetibile solo con lista diversa')
    wiz.get_by_role('radio', name='Druido').click()
    wiz.get_by_role('button', name='Avanti', exact=True).click(); pg.wait_for_timeout(150)
    pg.get_by_label('Scegli Artificio druidico').check(); pg.get_by_label('Scegli Randello incantato').check()
    wiz.get_by_role('button', name='Avanti', exact=True).click(); pg.wait_for_timeout(150)
    pg.get_by_label('Scegli Bacche benefiche').check()
    wiz.get_by_role('button', name='Avanti', exact=True).click(); pg.wait_for_timeout(150)
    wiz.get_by_role('button', name='Avanti', exact=True).click(); pg.wait_for_timeout(150)
    wiz.get_by_role('button', name='Conferma').click(); pg.wait_for_timeout(300)
    pg.get_by_label('Nuovo trucchetto 1').select_option('light')
    pg.get_by_role('button', name='Conferma il 4º livello').click(); pg.wait_for_timeout(400)

    labels = pg.locator('.mi-panel .panel-title h2').all_inner_texts()
    check(labels == ['Iniziato alla magia – Mago', 'Iniziato alla magia – Druido'], f'sezioni separate: {labels}')
    # 12. incantesimi da Chierico invariati (stesso numero di preparati, il trucchetto in più arriva dal 4° livello)
    cleric_after = pg.locator('.panel', has_text='Incantesimi del chierico').first.inner_text()
    check(cleric_before.split('Preparati ')[1].split(' su ')[0] == cleric_after.split('Preparati ')[1].split(' su ')[0], 'incantesimi da Chierico preparati non toccati')

    # 9. lancio gratuito
    slots_before = pg.locator('.mi-panel').first.evaluate('() => document.querySelectorAll(".pip.used").length')
    mago = pg.locator('.mi-panel').first
    mago.get_by_role('button', name=re.compile('^Lancia ')).last.click(); pg.wait_for_timeout(200)
    cast = pg.locator('.modal')
    check(cast.get_by_text('Gratuito con Iniziato alla magia (1 per riposo lungo)').is_visible(), 'il lancio gratuito è una modalità distinta dagli slot')
    cast.locator('footer .btn.primary').click(); pg.wait_for_timeout(400)
    check('used' in (mago.locator('.free-cast').get_attribute('class') or ''), 'lancio gratuito consumato')
    check(pg.evaluate('() => document.querySelectorAll(".pip.used").length') == slots_before, 'nessuno slot consumato dal lancio gratuito')

    # 11. persistenza dopo il refresh
    pg.reload(); pg.wait_for_timeout(500)
    txt = pg.locator('.mi-panel').first.inner_text()
    check('Dardo di fuoco' in txt and 'Scudo' in txt and 'Usato' in txt, 'scelte e uso gratuito salvati dopo il refresh')

    # 10. Riposo Lungo
    pg.locator('.rest-cell').get_by_role('button', name='Riposo lungo').click(); pg.wait_for_timeout(200)
    pg.get_by_role('button', name='Completa il riposo lungo').click(); pg.wait_for_timeout(400)
    check('ready' in (pg.locator('.mi-panel .free-cast').first.get_attribute('class') or ''), 'il Riposo Lungo ripristina il lancio gratuito')

    # animazioni ridotte
    go(pg, '#/impostazioni'); pg.get_by_role('button', name='Ridotte').click(); pg.wait_for_timeout(100)
    check(pg.evaluate('document.documentElement.dataset.motion') == 'reduced', 'interruttore «riduci animazioni»')
    pg.screenshot(path='/home/claude/qa/qa-v3-final.png')
    check(not errs, 'nessun errore in console: ' + '; '.join(errs)[:300])
    b.close()

print('PASS' if all(c for c, _ in ok) else 'FAILED')
sys.exit(0 if all(c for c, _ in ok) else 1)
