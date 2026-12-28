"""Campagna di verifiche dell'interfaccia: ogni schermata, ogni controllo, ogni incantesimo, su 3 schermi e 2 temi.
Uso: npx vite build && npx vite preview --port 4173, poi python3 qa/audit-ui.py"""
import json
import re
import sys
from playwright.sync_api import sync_playwright

VIEWPORTS = [('telefono', 390, 800), ('tablet', 820, 1180), ('desktop', 1366, 900)]
THEMES = ['obsidian', 'ivory']
SECTIONS = [('panoramica', 'Panoramica'), ('caratteristiche', 'Caratteristiche'), ('competenze', 'Competenze'), ('combattimento', 'Combattimento'), ('magia', 'Magia'), ('inventario', 'Inventario'), ('risorse', 'Risorse'), ('storia', 'Storia')]
sys.path.insert(0, '/home/claude/brokk-builder/qa')
from helpers import seed, go, URL
import subprocess
EXPECTED_CLERIC = int(subprocess.run(['node', '-e', "const s=require('./src/data/spells/spells.json').spells.concat(require('./src/data/spells/spells-5.5-extra.json').spells);console.log(s.filter(x=>x.classes.includes('cleric')).length)"], capture_output=True, text=True, cwd='/home/claude/brokk-builder').stdout.strip())
BAD = re.compile(r'undefined|NaN|\[object Object\]|\bnull\b')

results = []
failures = []


def check(cond, msg):
    results.append(bool(cond))
    if not cond:
        failures.append(msg)
        print('FAIL', msg)


AUDIT_JS = r"""() => {
  const vis = (e) => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); const d = e.closest('details:not([open])'); if (d && !e.closest('summary')) return false; return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' && s.opacity !== '0' && e.checkVisibility(); };
  const name = (e) => {
    const l = e.getAttribute('aria-label'); if (l && l.trim()) return l;
    const lb = e.getAttribute('aria-labelledby'); if (lb) { const t = lb.split(' ').map((id) => document.getElementById(id)?.innerText || '').join(' '); if (t.trim()) return t; }
    if (e.labels && e.labels.length) { const t = [...e.labels].map((x) => x.innerText).join(' '); if (t.trim()) return t; }
    const w = e.closest('label'); if (w && w.innerText.trim()) return w.innerText;
    if (e.innerText && e.innerText.trim()) return e.innerText;
    return e.getAttribute('title') || e.getAttribute('placeholder') || '';
  };
  const ctl = [...document.querySelectorAll('button, a[href], input:not([type=hidden]), select, textarea, [role=button], [role=tab], [role=radio]')].filter(vis);
  const unnamed = ctl.filter((e) => !name(e).trim() && !(e.type === 'file')).map((e) => e.outerHTML.slice(0, 120));
  const small = ctl.filter((e) => { if (e.closest('.dust') || e.type === 'checkbox' || e.type === 'radio') return false; if (e.tagName === 'A' && e.closest('p')) return false; const r = e.getBoundingClientRect(); return r.width < 24 || r.height < 24; }).map((e) => `${name(e).slice(0, 30)} ${Math.round(e.getBoundingClientRect().width)}x${Math.round(e.getBoundingClientRect().height)}`);
  const texts = [...document.querySelectorAll('body *')].filter((e) => e.childNodes.length && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) && vis(e));
  const tiny = texts.filter((e) => parseFloat(getComputedStyle(e).fontSize) < 12 && !e.closest('svg')).map((e) => e.innerText.slice(0, 30));
  return { controls: ctl.length, unnamed, small, tiny: [...new Set(tiny)].slice(0, 8), overflow: document.documentElement.scrollWidth - innerWidth, text: document.body.innerText };
}"""


def audit_screen(pg, label):
    r = pg.evaluate(AUDIT_JS)
    check(r['controls'] > 0, f'{label}: ci sono controlli interattivi')
    check(not r['unnamed'], f'{label}: ogni controllo ha un nome leggibile {r["unnamed"][:3]}')
    check(not r['small'], f'{label}: bersagli di tocco ≥ 24 px {r["small"][:4]}')
    check(not r['tiny'], f'{label}: testo ≥ 12 px {r["tiny"][:4]}')
    check(r['overflow'] <= 1, f'{label}: nessuno scorrimento orizzontale ({r["overflow"]}px)')
    bad = BAD.findall(r['text'])
    check(not bad, f'{label}: nessun valore rotto nel testo {bad[:3]}')


with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    errs = []

    def newpage(w, h, theme='obsidian', library=True):
        pg = b.new_page(viewport={'width': w, 'height': h}, reduced_motion='reduce')
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.on('console', lambda m: m.type == 'error' and errs.append(m.text))
        cid = seed(pg, theme=theme, library=library)
        return pg, cid

    # ---------- 1. Ogni schermata su 3 schermi e 2 temi ----------
    for vname, w, h in VIEWPORTS:
        for theme in THEMES:
            tag = f'{vname}/{theme}'
            pg, cid = newpage(w, h, theme, library=False)
            audit_screen(pg, f'{tag} archivio vuoto')
            check(pg.get_by_role('button', name='Crea un personaggio').count() == 1, f'{tag}: invito a creare il primo personaggio')
            pg.close()
            pg, cid = newpage(w, h, theme)
            audit_screen(pg, f'{tag} home')
            check(pg.get_by_role('button', name='Continua', exact=True).count() == 1, f'{tag}: pulsante Continua')
            for sid, label in SECTIONS:
                go(pg, f'#/p/{cid}/scheda/{sid}', 180)
                check(pg.locator('.section-head h1').inner_text() == label, f'{tag} {label}: intestazione della sezione')
                audit_screen(pg, f'{tag} scheda {label}')
            for i in range(10):
                go(pg, f'#/p/{cid}/builder/{i}', 180)
                h1 = pg.locator('.step-head h1').inner_text()
                check(bool(h1.strip()), f'{tag} builder passaggio {i + 1}: titolo')
                audit_screen(pg, f'{tag} builder {h1}')
            go(pg, '#/archivio'); audit_screen(pg, f'{tag} archivio')
            go(pg, '#/impostazioni'); audit_screen(pg, f'{tag} impostazioni')
            pg.close()

    # ---------- 2. Ogni incantesimo del Chierico si apre e si legge ----------
    pg, cid = newpage(1366, 900)
    go(pg, f'#/p/{cid}/scheda/magia')
    pg.get_by_role('button', name='Tutti i disponibili').click(); pg.wait_for_timeout(200)
    rows = pg.locator('.spell-row')
    n = rows.count()
    check(n >= EXPECTED_CLERIC, f'elenco completo: {n} incantesimi (lista del Chierico {EXPECTED_CLERIC} + Dominio)')
    for i in range(n):
        row = rows.nth(i)
        nm = row.locator('strong').first.inner_text()
        row.locator('.spell-open').click(); pg.wait_for_timeout(40)
        modal = pg.locator('.modal').last
        txt = modal.inner_text()
        check(nm in txt and 'Tempo di lancio' in txt and 'Gittata' in txt and 'Durata' in txt and not BAD.search(txt), f'incantesimo {nm}: scheda completa')
        pg.keyboard.press('Escape'); pg.wait_for_timeout(30)
        check(pg.locator('.modal').count() == 0, f'incantesimo {nm}: si chiude con Esc')

    # ---------- 3. Pannello Iniziato alla Magia: ogni lista, ogni incantesimo leggibile ----------
    for lst, lname in [('wizard', 'Mago'), ('druid', 'Druido'), ('cleric', 'Chierico')]:
        pg2, cid2 = newpage(1366, 900)
        go(pg2, f'#/p/{cid2}/builder/3')
        pg2.locator('button.option', has_text='Personalizzato').click(); pg2.wait_for_timeout(150)
        pg2.locator('label.field:has-text("Talento d\'origine") select').select_option('magic-initiate'); pg2.wait_for_timeout(300)
        m = pg2.locator('.modal')
        m.get_by_role('radio', name=lname).click()
        for step in ('trucchetti', 'incantesimi di 1º livello'):
            m.get_by_role('button', name='Avanti', exact=True).click() if step == 'trucchetti' else None
            readers = m.get_by_role('button', name='Leggi')
            k = readers.count()
            check(k > 0, f'Iniziato alla Magia {lname}: {step} in elenco ({k})')
            rows_mi = m.locator('.mi-row')
            for j in range(rows_mi.count()):
                row = rows_mi.nth(j)
                nm = row.locator('strong').first.inner_text()
                row.get_by_role('button', name='Leggi').click(); pg2.wait_for_timeout(25)
                det = row.locator('.mi-detail').inner_text()
                check('Tempo di lancio' in det and not BAD.search(det), f'Iniziato alla Magia {lname}: {nm} leggibile')
                row.get_by_role('button', name='Chiudi').click()
            if step == 'trucchetti':
                boxes = m.locator('input[type=checkbox]')
                boxes.nth(0).check(); boxes.nth(1).check()
                check(not boxes.nth(2).is_enabled(), f'Iniziato alla Magia {lname}: massimo 2 trucchetti')
                m.get_by_role('button', name='Avanti', exact=True).click(); pg2.wait_for_timeout(100)
        m.locator('input[type=radio]').first.check()
        for _ in range(2):
            m.get_by_role('button', name='Avanti', exact=True).click(); pg2.wait_for_timeout(80)
        m.get_by_role('button', name='Conferma').click(); pg2.wait_for_timeout(200)
        # completa il background personalizzato perché la scheda resti giocabile
        pg2.get_by_label('Nome', exact=True).fill('Iniziato di prova')
        for ab in ['Forza', 'Costituzione', 'Saggezza']:
            pg2.locator('.panel.stack').get_by_role('button', name=ab, exact=True).click()
        for sk in ['Atletica', 'Storia']:
            pg2.locator('.panel.stack').get_by_role('button', name=sk, exact=True).click()
        pg2.get_by_role('button', name='+1 a tutte e tre').click(); pg2.wait_for_timeout(150)
        check(pg2.locator('.alert.err').count() == 0, f'Iniziato alla Magia {lname}: background personalizzato completo')
        go(pg2, f'#/p/{cid2}/scheda/magia', 300)
        check(pg2.locator('.mi-panel h2').first.inner_text() == f'Iniziato alla magia – {lname}', f'Iniziato alla Magia {lname}: sezione nella scheda')
        pg2.close()

    # ---------- 4. Interazioni della scheda ----------
    go(pg, f'#/p/{cid}/scheda/caratteristiche')
    clickable = pg.locator('.sheet-main .grid button')
    for i in range(clickable.count()):
        clickable.nth(i).click(); pg.wait_for_timeout(60)
        check(pg.locator('.toast').count() > 0 and len(errs) == 0, f'Caratteristiche: tiro {i + 1} con esito visibile')
    go(pg, f'#/p/{cid}/scheda/competenze')
    sk = pg.locator('.sheet-main table button')
    for i in range(sk.count()):
        label = sk.nth(i).get_attribute('aria-label') or ''
        sk.nth(i).click(); pg.wait_for_timeout(60)
        check(pg.locator('.toast').count() > 0 and len(errs) == 0, f'Competenze: {label} con esito visibile')
    go(pg, f'#/p/{cid}/scheda/combattimento')
    conds = pg.locator('.sheet-main .panel').filter(has_text='Condizioni').locator('.condizioni button[aria-pressed]')
    check(conds.count() == 14, f'Combattimento: 14 condizioni ({conds.count()})')
    for i in range(conds.count()):
        el = conds.nth(i)
        st = el.get_attribute('aria-pressed'); el.click(); pg.wait_for_timeout(40)
        check(el.get_attribute('aria-pressed') != st, f'Combattimento: condizione {i + 1} si attiva')
        el.click(); pg.wait_for_timeout(30)
    hp = pg.locator('.vitals .hp-num')
    def hp_op(btn, n):
        pg.locator('.vitals').get_by_role('button', name=btn, exact=True).click()
        pg.get_by_label('Quantità').fill(str(n)); pg.locator('.modal footer .btn').last.click(); pg.wait_for_timeout(120)
    hp_max = int(hp.inner_text().replace('\n', '').split('/')[1])
    hp_op('Danni', 5)
    check(hp.inner_text().startswith(str(hp_max - 5)), f'Danni 5: PF {hp_max} → {hp_max - 5} ({hp.inner_text()})')
    hp_op('Cura', 3)
    check(hp.inner_text().startswith(str(hp_max - 2)), f'Cura 3: PF → {hp_max - 2}')
    hp_op('PF temp.', 4)
    check('+4 temporanei' in pg.locator('.vitals').inner_text(), 'PF temporanei 4')
    go(pg, f'#/p/{cid}/scheda/panoramica')
    pg.get_by_role('button', name=re.compile('^Ispirazione eroica')).click(); pg.wait_for_timeout(80)
    check('Ispirazione eroica' in pg.locator('.vitals').inner_text(), 'Ispirazione attivata')
    go(pg, f'#/p/{cid}/scheda/magia')
    pips = pg.locator('.sheet-main .pip')
    for i in range(min(pips.count(), 12)):
        c0 = pips.nth(i).get_attribute('class'); pips.nth(i).click(); pg.wait_for_timeout(40)
        check(pips.nth(i).get_attribute('class') != c0, f'slot {i + 1}: si segna e si libera')
    go(pg, f'#/p/{cid}/scheda/inventario')
    before_items = pg.locator('.sheet-main .li').count()
    pg.get_by_role('button', name='Dal catalogo').click(); pg.wait_for_timeout(200)
    adds = pg.locator('.modal button:has-text("Aggiungi")')
    k = min(adds.count(), 15)
    check(k > 0, 'catalogo dell\'equipaggiamento aperto')
    for i in range(k):
        adds.nth(i).click(); pg.wait_for_timeout(40)
    pg.keyboard.press('Escape'); pg.wait_for_timeout(150)
    check(pg.locator('.sheet-main .li').count() >= before_items + k, f'inventario: {k} oggetti aggiunti')
    go(pg, f'#/p/{cid}/scheda/storia')
    note = pg.locator('.panel').filter(has_text='Note di sessione').locator('textarea').first
    note.fill('Prova di persistenza delle note')
    pg.wait_for_timeout(600); pg.reload(); pg.wait_for_timeout(400)
    check(pg.locator('.panel').filter(has_text='Note di sessione').locator('textarea').first.input_value() == 'Prova di persistenza delle note', 'note salvate dopo il refresh')
    go(pg, f'#/p/{cid}/scheda/risorse')
    entries = pg.locator('.panel').filter(has_text='Registro delle attività').locator('.li').count()
    check(entries > 5, f'registro con le azioni fatte ({entries})')
    # Sali di livello fino al 20°
    for to in range(4, 21):
        pg.locator('.sidebar').get_by_role('button', name='Sali di livello').click(); pg.wait_for_timeout(150)
        dlg = pg.locator('.modal').last
        sel = dlg.get_by_label('Aumento o talento')
        if sel.count():
            sel.select_option('asi'); dlg.get_by_label('Caratteristica +2').select_option('wis')
        for i in range(1, 3):
            ct = dlg.get_by_label(f'Nuovo trucchetto {i}')
            if ct.count():
                ct.select_option(index=1)
        bs = dlg.locator('button.option')
        if to == 7 and bs.count():
            bs.first.click()
        dlg.get_by_role('button', name=f'Conferma il {to}º livello').click(); pg.wait_for_timeout(200)
        check(f'Chierico {to}' in pg.locator('.side-id').inner_text(), f'Sali di livello: {to}º livello raggiunto')
    check(not pg.locator('.sidebar').get_by_role('button', name='Sali di livello').is_enabled(), 'al 20° livello «Sali di livello» è disattivato')
    check(not errs, 'nessun errore in console: ' + '; '.join(errs)[:300])
    b.close()

total = len(results)
print(json.dumps({'checks': total, 'passed': sum(results), 'failed': total - sum(results)}))
if failures:
    print('\n'.join(sorted(set(failures))[:60]))
