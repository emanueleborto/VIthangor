"""Archivio delle Maschere — percorso completo nel browser (Playwright + Chrome).
Richiede `npx vite preview --port 4173` attivo. Stampa ogni controllo e un riepilogo JSON finale.
"""
import json, re, sys
from playwright.sync_api import sync_playwright, expect

URL = 'http://localhost:4173/'
OUT = '/home/claude/qa/scatti-e2e/'
KEY = 'dnd55-character-builder:library'
res = {'checks': 0, 'failed': []}


def check(ok, label):
    res['checks'] += 1
    print(('OK   ' if ok else 'FAIL ') + label)
    if not ok:
        res['failed'].append(label)


def toast_text(pg):
    pg.wait_for_timeout(120)
    t = pg.locator('.toast')
    return ' | '.join(t.all_inner_texts()) if t.count() else ''


def overflow(pg):
    return pg.evaluate('document.documentElement.scrollWidth - innerWidth')


with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': 1366, 'height': 900}, reduced_motion='reduce', accept_downloads=True)
    pg = ctx.new_page()
    errors = []
    pg.on('console', lambda m: m.type == 'error' and errors.append(m.text))
    pg.on('pageerror', lambda e: errors.append(str(e)))

    # ---------- Home vuota ----------
    pg.goto(URL); pg.evaluate('localStorage.clear()'); pg.reload(); pg.wait_for_timeout(400)
    check(pg.get_by_role('heading', name="L'archivio è vuoto").is_visible(), 'home: archivio vuoto con invito, nessun demo')
    check(pg.evaluate(f"localStorage.getItem('{KEY}')") is None, 'home: nessun salvataggio senza modifiche')
    pg.screenshot(path=OUT + 'desktop-1-archivio-vuoto.png')

    # ---------- Creazione dal modello ----------
    pg.get_by_role('button', name='Parti da Vithangor Moskar').click(); pg.wait_for_timeout(300)
    check('#/p/' in pg.url and '/builder/0' in pg.url, 'creazione: il Builder si apre al passaggio 1')
    check(pg.get_by_role('heading', name='Informazioni generali').is_visible(), 'builder: titolo del passaggio')
    cid = pg.url.split('#/p/')[1].split('/')[0]

    # la scheda di un personaggio incompleto rimanda al Builder
    pg.goto(URL + f'#/p/{cid}/scheda/magia'); pg.wait_for_timeout(300)
    check('/builder/' in pg.url, 'protezione: scheda incompleta → Builder')

    def step(i):
        pg.goto(URL + f'#/p/{cid}/builder/{i}'); pg.wait_for_timeout(250)

    # Classe
    step(2)
    pg.get_by_role('button', name=re.compile('^Protettore')).click()
    pg.get_by_role('button', name=re.compile('^Intuizione')).click()
    pg.get_by_role('button', name=re.compile('^Persuasione')).click()
    pg.get_by_role('button', name=re.compile('^Opzione A')).click()
    check(pg.locator('.alert.err').count() == 0, 'builder classe: nessun errore dopo le scelte')
    check(pg.get_by_role('button', name=re.compile('^Protettore')).get_attribute('aria-pressed') == 'true', 'builder: le scelte dichiarano lo stato (aria-pressed)')
    # Background
    step(3)
    pg.get_by_role('button', name=re.compile('^Soldato')).click(); pg.wait_for_timeout(150)
    pg.get_by_role('button', name='+2 e +1').click()
    pg.get_by_label('Set da gioco').select_option(index=1)
    pg.get_by_role('button', name=re.compile('^Equipaggiamento A')).click()
    check(pg.locator('.alert.err').count() == 0, 'builder background: completo')
    # Caratteristiche: costo in punti
    step(4)
    check(pg.get_by_text('Costo in punti').first.is_visible() and pg.locator('.costi td').count() == 16, 'builder caratteristiche: passo aperto')
    incs = pg.get_by_role('button', name=re.compile('^Aumenta Saggezza'))
    for _ in range(7):
        if incs.count() and incs.first.is_enabled():
            incs.first.click()
    pg.wait_for_timeout(100)
    # Incantesimi
    step(5)
    for n in ['Fiamma sacra', 'Guida', 'Taumaturgia']:
        pg.get_by_role('checkbox', name=f'Seleziona {n}', exact=True).check()
    for n in ['Benedizione', 'Cura ferite']:
        cb = pg.get_by_role('checkbox', name=f'Seleziona {n}', exact=True)
        if cb.count() and cb.is_enabled():
            cb.check()
    check(pg.locator('.alert.err').count() == 0, 'builder incantesimi: 3 trucchetti scelti')
    # Lingue
    step(8)
    check(pg.get_by_role('button', name='Nanico', exact=True).get_attribute('aria-pressed') == 'true', 'builder lingue: il Nanico del modello è già scelto')
    pg.get_by_role('button', name='Elfico', exact=True).click()
    check(pg.locator('.alert.err').count() == 0, 'builder lingue: completo')
    # Indietro senza perdere dati
    pg.get_by_role('button', name='Indietro').click(); pg.wait_for_timeout(200)
    check('/builder/7' in pg.url, 'builder: Indietro va al passaggio precedente')
    pg.go_back(); pg.wait_for_timeout(200)
    check('/builder/8' in pg.url and pg.get_by_role('button', name='Elfico', exact=True).get_attribute('aria-pressed') == 'true', 'builder: Indietro del browser conserva le scelte')
    # Riepilogo
    step(9)
    pg.screenshot(path=OUT + 'desktop-3-builder-riepilogo.png', full_page=True)
    pg.get_by_role('button', name='Completa e apri la scheda').click(); pg.wait_for_timeout(400)
    check('/scheda/panoramica' in pg.url, 'builder: completato apre la scheda')
    pg.wait_for_timeout(500)
    # Fissa il personaggio completo come dato di prova per gli altri test del browser
    open('/home/claude/brokk-builder/qa/fixtures/vithangor-completo.json', 'w').write(pg.evaluate(f"localStorage.getItem('{KEY}')"))

    # ---------- Scheda ----------
    hp_text = pg.locator('.hp-num').first.inner_text()
    check(re.match(r'^\d+/\d+$', hp_text.replace('\n', '')) is not None, f'scheda: PF visibili ({hp_text.strip()})')
    hp_max = int(hp_text.replace('\n', '').split('/')[1])
    check(hp_text.replace('\n', '').startswith(str(hp_max)), 'scheda: PF attuali = massimi a creazione completata')
    pg.screenshot(path=OUT + 'desktop-4-scheda-panoramica.png')
    for s in ['Caratteristiche', 'Competenze', 'Combattimento', 'Magia', 'Inventario', 'Risorse', 'Storia', 'Panoramica']:
        pg.locator('.side-nav').get_by_role('link', name=s).click(); pg.wait_for_timeout(150)
        check(pg.get_by_role('heading', level=1, name=s).is_visible() and overflow(pg) <= 0, f'scheda: sezione {s} aperta, nessuno scorrimento orizzontale')
    pg.go_back(); pg.wait_for_timeout(200)
    check('/scheda/storia' in pg.url, 'navigazione: Indietro del browser torna alla sezione precedente')
    pg.reload(); pg.wait_for_timeout(400)
    check('/scheda/storia' in pg.url and pg.get_by_role('heading', level=1, name='Storia').is_visible(), 'refresh: resta sulla stessa sezione')

    # Tiri
    pg.get_by_role('button', name=re.compile("^Iniziativa")).click()
    check('Iniziativa' in toast_text(pg), 'tiri: iniziativa con risultato')
    pg.locator('.side-nav').get_by_role('link', name='Caratteristiche').click(); pg.wait_for_timeout(150)
    pg.get_by_role('button', name=re.compile('^Tiro salvezza su Costituzione')).click()
    check('Costituzione' in toast_text(pg), 'tiri: tiro salvezza')
    pg.get_by_role('button', name='TS contro avvelenato (vantaggio)').click()
    check('Resilienza nanica' in toast_text(pg), 'Nano: Vantaggio contro Avvelenato applicato dal motore')

    # PF: danni con resistenza, PF temporanei con scelta
    pg.get_by_role('button', name='Danni', exact=True).click()
    pg.get_by_label('Quantità').fill('9')
    pg.get_by_role('button', name=re.compile('^Veleno')).click()
    pg.locator('.modal footer .btn.danger').click(); pg.wait_for_timeout(200)
    hp_now = int(pg.locator('.hp-num').first.inner_text().split('/')[0])
    check(hp_now == hp_max - 4, f'danni: veleno dimezzato dalla resistenza ({hp_max} → {hp_now})')
    pg.get_by_role('button', name='PF temp.').click(); pg.get_by_label('Quantità').fill('5')
    pg.locator('.modal footer .btn.primary').click(); pg.wait_for_timeout(150)
    check(pg.get_by_text('+5 temporanei').is_visible(), 'PF temporanei: applicati')
    pg.get_by_role('button', name='PF temp.').click(); pg.get_by_label('Quantità').fill('8')
    pg.locator('.modal footer .btn.primary').click(); pg.wait_for_timeout(150)
    check(pg.get_by_role('heading', name='PF temporanei già presenti').is_visible(), 'PF temporanei: chiede se mantenere o sostituire')
    pg.get_by_role('button', name='Mantieni 5').click(); pg.wait_for_timeout(150)
    check(pg.get_by_text('+5 temporanei').is_visible(), 'PF temporanei: mantenuti, non sommati')

    # Magia: lancio di un trucchetto e di un incantesimo con slot
    pg.locator('.side-nav').get_by_role('link', name='Magia').click(); pg.wait_for_timeout(200)
    row = pg.locator('.spell-row', has_text='Fiamma sacra').first
    row.get_by_role('button', name=re.compile('^Lancia ')).click(); pg.wait_for_timeout(150)
    pg.locator('.modal footer .btn.primary').click(); pg.wait_for_timeout(200)
    check('Hai lanciato Fiamma sacra' in toast_text(pg), 'magia: trucchetto lanciato')
    row = pg.locator('.spell-row', has_text='Camuffare se stesso').first
    row.get_by_role('button', name=re.compile('^Lancia ')).click(); pg.wait_for_timeout(150)
    pg.locator('.modal footer .btn.primary').click(); pg.wait_for_timeout(200)
    used = pg.locator('.pips.slots').first.locator('.pip:not(.used)').count()
    check(used == 3, f'magia: slot di 1° livello consumato (restano {used} su 4)')

    # Condizioni: Incapacitato blocca i lanci
    pg.locator('.side-nav').get_by_role('link', name='Combattimento').click(); pg.wait_for_timeout(150)
    pg.get_by_role('button', name='Incapacitato', exact=True).click(); pg.wait_for_timeout(100)
    check(pg.get_by_role('alert').filter(has_text='Incapacitato').count() > 0, 'Incapacitato: azioni bloccate con messaggio')
    pg.locator('.side-nav').get_by_role('link', name='Magia').click(); pg.wait_for_timeout(150)
    pg.locator('.spell-row', has_text='Fiamma sacra').first.get_by_role('button', name=re.compile('^Lancia ')).click(); pg.wait_for_timeout(150)
    check(pg.locator('.modal footer .btn.primary').is_disabled(), 'Incapacitato: il lancio è disabilitato')
    pg.keyboard.press('Escape')
    check(pg.locator('.modal').count() == 0, 'finestre: Esc chiude')
    pg.locator('.side-nav').get_by_role('link', name='Combattimento').click(); pg.wait_for_timeout(150)
    pg.get_by_role('button', name='Incapacitato', exact=True).click()
    # Indebolimento: velocità e tiri
    pg.get_by_role('button', name='Aumenta Indebolimento').click(); pg.get_by_role('button', name='Aumenta Indebolimento').click(); pg.wait_for_timeout(100)
    check('6 m' in pg.locator('.vitals').inner_text(), 'Indebolimento 2: velocità 9 m → 6 m')
    pg.get_by_role('button', name=re.compile("^Iniziativa")).click()
    check('− 4 indebolimento' in toast_text(pg), 'Indebolimento 2: −4 applicato al tiro')

    # Riposi
    pg.locator('.side-nav').get_by_role('link', name='Risorse').click(); pg.wait_for_timeout(150)
    pg.locator('.sheet-main').get_by_role('button', name='Riposo lungo').first.click(); pg.wait_for_timeout(150)
    pg.get_by_role('button', name='Completa il riposo lungo').click(); pg.wait_for_timeout(200)
    hp_after = pg.locator('.hp-num').first.inner_text().replace('\n', '')
    check(hp_after == f'{hp_max}/{hp_max}', f'riposo lungo: PF al massimo ({hp_after})')
    check('Indebolimento 1' in pg.locator('.vitals').inner_text(), 'riposo lungo: un livello di Indebolimento in meno')
    check(pg.locator('.pips.slots').first.locator('.pip.used').count() == 0, 'riposo lungo: slot recuperati')

    # Inventario
    pg.locator('.side-nav').get_by_role('link', name='Inventario').click(); pg.wait_for_timeout(150)
    before = pg.locator('.sheet-main .li').count()
    pg.get_by_role('button', name='Dal catalogo').click(); pg.wait_for_timeout(150)
    pg.locator('.modal').get_by_role('button', name='Aggiungi').first.click(); pg.keyboard.press('Escape'); pg.wait_for_timeout(150)
    check(pg.locator('.sheet-main .li').count() > before, 'inventario: oggetto aggiunto dal catalogo')
    check('Forza × 7,5 kg' in pg.locator('.sheet-main').inner_text() and '150 kg' in pg.locator('.sheet-main').inner_text(), 'inventario: capacità di trascinamento mostrata')

    # Salvataggio e ricaricamento
    pg.wait_for_timeout(500)
    saved = json.loads(pg.evaluate(f"localStorage.getItem('{KEY}')"))
    check(len(saved['characters']) == 1 and saved['characters'][0]['state']['exhaustion'] == 1 and saved['characters'][0]['state']['hpTemp'] == 0, 'salvataggio: dati scritti su LocalStorage (Indebolimento 1, PF temporanei finiti col riposo)')
    pg.reload(); pg.wait_for_timeout(400)
    check('Indebolimento 1' in pg.locator('.vitals').inner_text(), 'ricaricamento: stato conservato')

    # Esportazione e importazione
    with pg.expect_download() as dl:
        pg.locator('.sidebar').get_by_role('button', name='JSON').click()
    path = dl.value.path()
    exported = open(path).read()
    check('"format": "dnd55-character-builder"' in exported, 'esportazione: file JSON scaricato')
    pg.goto(URL + '#/archivio'); pg.wait_for_timeout(300)
    pg.get_by_role('button', name='Incolla JSON').click()
    pg.get_by_label('JSON del personaggio').fill(exported)
    pg.locator('.modal footer .btn.primary').click(); pg.wait_for_timeout(300)
    check(pg.locator('.archive-row').count() == 2, 'importazione: secondo personaggio nell\'archivio')
    pg.screenshot(path=OUT + 'desktop-5-archivio.png')
    pg.get_by_role('button', name=re.compile('^Elimina ')).first.click()
    check(pg.get_by_role('button', name='Elimina definitivamente').is_visible(), 'eliminazione: chiede conferma')
    pg.get_by_role('button', name='Tieni il personaggio').click()
    check(pg.locator('.archive-row').count() == 2, 'eliminazione: annullabile')

    # Home con personaggio
    pg.goto(URL); pg.wait_for_timeout(400)
    check(pg.get_by_role('button', name='Continua', exact=True).is_visible(), 'home: CONTINUA per un personaggio completo')
    pg.screenshot(path=OUT + 'desktop-2-home.png')
    pg.get_by_role('button', name='Continua', exact=True).click(); pg.wait_for_timeout(300)
    check('/scheda/' in pg.url, 'home: CONTINUA apre la scheda')

    # ---------- Telefono ----------
    m = ctx.new_page(); m.set_viewport_size({'width': 390, 'height': 844})
    m.on('pageerror', lambda e: errors.append(str(e)))
    m.goto(URL + f'#/p/{cid}/scheda/panoramica'); m.wait_for_timeout(500)
    check(overflow(m) <= 0, 'telefono: nessuno scorrimento orizzontale (panoramica)')
    check(m.locator('.bottom-nav').is_visible(), 'telefono: barra di navigazione in basso')
    m.screenshot(path=OUT + 'telefono-1-scheda.png')
    m.locator('.bottom-nav').get_by_role('button', name='Altro').click(); m.wait_for_timeout(150)
    m.locator('.more-menu').get_by_role('link', name='Inventario').click(); m.wait_for_timeout(250)
    check(m.get_by_role('heading', level=1, name='Inventario').is_visible() and overflow(m) <= 0, 'telefono: menu Altro → Inventario')
    for s in ['combattimento', 'magia', 'risorse', 'caratteristiche', 'competenze', 'storia']:
        m.goto(URL + f'#/p/{cid}/scheda/{s}'); m.wait_for_timeout(250)
        check(overflow(m) <= 0, f'telefono: {s} senza scorrimento orizzontale')
    m.screenshot(path=OUT + 'telefono-2-magia.png')
    m.goto(URL); m.wait_for_timeout(300)
    check(overflow(m) <= 0, 'telefono: home senza scorrimento orizzontale')
    m.screenshot(path=OUT + 'telefono-3-home.png')
    m.goto(URL + f'#/p/{cid}/builder/2'); m.wait_for_timeout(300)
    check(overflow(m) <= 0, 'telefono: Builder senza scorrimento orizzontale')
    m.screenshot(path=OUT + 'telefono-4-builder.png')

    # ---------- Dati corrotti ----------
    pg.evaluate(f"localStorage.setItem('{KEY}', '{{\"characters\": [ rotto')"); pg.reload(); pg.wait_for_timeout(400)
    check(pg.get_by_role('heading', name='I dati salvati non si leggono').is_visible(), 'dati corrotti: schermata di recupero')
    pg.wait_for_timeout(600)
    check(pg.evaluate(f"localStorage.getItem('{KEY}')") == '{"characters": [ rotto', 'dati corrotti: il dato originale non viene sovrascritto')
    check(pg.evaluate("Object.keys(localStorage).some(k => k.includes(':corrotto:'))"), 'dati corrotti: copia conservata')
    pg.screenshot(path=OUT + 'desktop-6-recupero.png')
    pg.get_by_role('button', name="Ripristina l'ultima copia buona").click(); pg.wait_for_timeout(400)
    check(pg.locator('h1').first.inner_text() != 'I dati salvati non si leggono', 'dati corrotti: ripristino dell\'ultima copia buona')

    check(not errors, f'console: nessun errore ({errors[:3]})')
    b.close()

print(json.dumps({'checks': res['checks'], 'failed': len(res['failed'])}))
sys.exit(1 if res['failed'] else 0)
