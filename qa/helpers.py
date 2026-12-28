"""Funzioni comuni dei test del browser dell'Archivio delle Maschere."""
import json
import os

URL = 'http://localhost:4173/'
KEY = 'dnd55-character-builder:library'
SETTINGS = 'archivio-delle-maschere:impostazioni'
FIXTURE = os.path.join(os.path.dirname(__file__), 'fixtures', 'vithangor-completo.json')


def fixture():
    lib = json.load(open(FIXTURE))
    return lib, lib['characters'][0]['id']


def seed(pg, theme='obsidian', motion='reduced', library=True, text='normal'):
    """Apre l'app con le impostazioni scelte e (se richiesto) Vithangor completo già salvato. Restituisce l'id del personaggio."""
    lib, cid = fixture()
    pg.goto(URL)
    pg.evaluate("([k, v, sk, sv]) => { localStorage.clear(); localStorage.setItem(sk, sv); if (v) localStorage.setItem(k, v); }",
                [KEY, json.dumps(lib) if library else None, SETTINGS, json.dumps({'theme': theme, 'motion': motion, 'text': text})])
    pg.reload()
    pg.wait_for_timeout(300)
    return cid


def go(pg, hash_, wait=200):
    pg.goto(URL + hash_)
    pg.wait_for_timeout(wait)
