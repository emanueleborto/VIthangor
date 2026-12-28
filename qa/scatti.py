"""Fotografie dell'app con Vithangor completo ed equipaggiato (WebGL attivo): docs/atelier/screenshots."""
import json, re, sys
from playwright.sync_api import sync_playwright
sys.path.insert(0, '/home/claude/brokk-builder/qa')
from helpers import seed, go, KEY, SETTINGS, URL
OUT = '/home/claude/brokk-builder/docs/atelier/screenshots/'
ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']
SCORES = {'str': 14, 'dex': 8, 'con': 14, 'int': 8, 'wis': 15, 'cha': 12}

with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=ARGS)
    pg = b.new_page(viewport={'width': 1440, 'height': 900})
    cid = seed(pg, motion='full')
    lib = json.loads(pg.evaluate(f"localStorage.getItem('{KEY}')"))
    c = lib['characters'][0]; c['pointBuy'] = SCORES; c['backgroundAsi'] = {'str': 1, 'con': 2}
    pg.evaluate("([k, v]) => localStorage.setItem(k, v)", [KEY, json.dumps(lib)]); pg.reload(); pg.wait_for_timeout(300)
    go(pg, f'#/p/{cid}/builder/6'); pg.get_by_role('button', name=re.compile('equipaggiamento iniziale')).click(); pg.wait_for_timeout(200)
    for b_ in range(pg.get_by_role('button', name='Equipaggia', exact=False).count()):
        x = pg.locator('button', has_text=re.compile('^Equipaggia')).nth(0)
        if x.count(): x.click(); pg.wait_for_timeout(60)
    go(pg, f'#/p/{cid}/builder/5')
    for n in ['Santuario', 'Parola guaritrice', 'Dardo tracciante', 'Silenzio']:
        cb = pg.get_by_role('checkbox', name=f'Seleziona {n}', exact=True)
        if cb.count() and cb.is_enabled(): cb.check()
    pg.wait_for_timeout(500)
    go(pg, f'#/p/{cid}/scheda/risorse')
    pg.locator('.rest-cell').get_by_role('button', name='Riposo lungo').click(); pg.wait_for_timeout(200)
    if pg.get_by_role('button', name='Completa il riposo lungo').is_enabled(): pg.get_by_role('button', name='Completa il riposo lungo').click()
    pg.wait_for_timeout(800)
    data = pg.evaluate(f"localStorage.getItem('{KEY}')")
    open('/tmp/equipaggiato.json', 'w').write(data)
    pg.close()

    def shot(name, hash_, w=1440, h=900, theme='obsidian', act=None, wait=2200):
        pg = b.new_page(viewport={'width': w, 'height': h})
        pg.goto(URL); pg.evaluate("([k, v, s, t]) => { localStorage.setItem(k, v); localStorage.setItem(s, t); }", [KEY, data, SETTINGS, json.dumps({'theme': theme, 'motion': 'full', 'text': 'normal'})])
        pg.reload(); pg.wait_for_timeout(200); pg.goto(URL + hash_.replace('ID', cid)); pg.wait_for_timeout(wait)
        if act: act(pg)
        pg.screenshot(path=OUT + name + '.jpg', type='jpeg', quality=88); pg.close()

    only = sys.argv[1:]
    S = [
        ('01-home', '#/', {}), ('02-panoramica', '#/p/ID/scheda/panoramica', {}), ('03-combattimento', '#/p/ID/scheda/combattimento', {}),
        ('04-magia', '#/p/ID/scheda/magia', {}), ('05-inventario', '#/p/ID/scheda/inventario', {}), ('06-risorse', '#/p/ID/scheda/risorse', {}),
        ('07-storia', '#/p/ID/scheda/storia', {}), ('08-competenze', '#/p/ID/scheda/competenze', {}), ('09-builder', '#/p/ID/builder/2', {}), ('10-archivio', '#/archivio', {}),
        ('11-avorio', '#/p/ID/scheda/panoramica', {'theme': 'ivory'}), ('12-tablet', '#/p/ID/scheda/panoramica', {'w': 834, 'h': 1112}),
        ('13-telefono-home', '#/', {'w': 390, 'h': 844}), ('14-telefono-scheda', '#/p/ID/scheda/panoramica', {'w': 390, 'h': 844}), ('15-telefono-combattimento', '#/p/ID/scheda/combattimento', {'w': 390, 'h': 844}),
        ('16-tiro', '#/p/ID/scheda/combattimento', {'act': lambda pg: (pg.locator('.attacchi .btn.mono').first.click(), pg.wait_for_timeout(1500))}),
        ('17-maschera', '#/', {'act': lambda pg: (pg.locator('.maschere button').nth(1).click(), pg.wait_for_timeout(2500))}),
    ]
    for n, h, kw in S:
        if not only or any(o in n for o in only): shot(n, h, **kw)
    b.close()
print('fatto')
