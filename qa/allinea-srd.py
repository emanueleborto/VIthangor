"""Allinea i testi italiani dell'app all'SRD 5.2.1 ufficiale in italiano (CC-BY-4.0).

Uso: python3 -I qa/allinea-srd.py /percorso/it.json
Il file it.json è l'estrazione dell'SRD italiano; qui non si inventa nulla: i testi sono copiati, i numeri
sono confrontati con quelli già presenti nei dati (che vengono dall'SRD inglese) e ogni differenza è stampata.
"""
import json, os, re, sys
SRC = json.load(open(sys.argv[1])); E = SRC['entradas']
R = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'src', 'data')
load = lambda p: json.load(open(os.path.join(R, p)))
def save(p, d): open(os.path.join(R, p), 'w').write(json.dumps(d, ensure_ascii=False, indent=1) + '\n')
def inline(t):
    t = re.sub(r'</?strong>', '**', t); t = re.sub(r'</?b>', '**', t)
    t = re.sub(r'<i>(\s*)(.*?)(\s*)</i>', lambda m: f'{m[1]}_{m[2]}_{m[3]}', t)
    return re.sub(r'\s+', ' ', t.replace('\u00a0', ' ')).strip()
plain = lambda t: re.sub(r'<[^>]+>', '', t).strip()
def md(blocks, skip=0):
    out = []; li = []
    def flush():
        if li: out.append('\n'.join('- ' + x for x in li)); li.clear()
    for b in blocks[skip:]:
        t = b['t']
        if t == 'li': li.append(inline(b['txt'])); continue
        flush()
        if t in ('p', 'nota', 'formula'): out.append(inline(b['txt']))
        elif t == 'h': out.append(f"**{inline(b['txt'])}**")
        elif t == 'tabla':
            if b.get('titulo'): out.append(f"**{inline(b['titulo'])}**")
            out.append('\n'.join('| ' + ' | '.join(inline(c) or '—' for c in r) + ' |' for r in b['filas']))
        elif t == 'columnas': out.append(', '.join(inline(x) for x in b['items']))
        elif t == 'recuadro': out.append(f"**{inline(b['titulo'])}**"); out.append(md(b['bloques']))
        elif t == 'ficha':
            out.append(f"**{inline(b['nombre'])}** — _{inline(b['tipo'])}_"); out.append('\n'.join(['- CA ' + inline(str(b['ca'])), '- PF ' + inline(str(b['pg'])), '- Velocità ' + inline(str(b['vel']))]))
            for x in b.get('rasgos', []): out.append(' '.join(inline(str(v)) for v in (x if isinstance(x, list) else [x])))
            for s in b.get('secciones', []): out.append(f"**{inline(s.get('titulo', ''))}**" if isinstance(s, dict) else inline(str(s)))
        else: raise SystemExit(f'blocco sconosciuto {t}')
    flush(); return '\n\n'.join(x for x in out if x)
up = lambda s: s[:1].upper() + s[1:]
campi = lambda e: {plain(a): b for a, b in next(b for b in e['bloques'] if b['t'] == 'campos')['filas']}
dadi = lambda t: sorted(re.findall(r'\d+d\d+', t))
warn = []
# ———————————————————————— incantesimi
S = load('spells/spells.json'); scuole = SRC['nombres']['escuelas']
for s in S['spells']:
    e = E['conjuro/' + s['id']]
    assert scuole[s['school'].capitalize()].lower() in e['cabecera'].lower(), (s['id'], e['cabecera'])
    liv = re.search(r'(\d)º livello', e['cabecera']); assert (int(liv[1]) if liv else 0) == s['level'], s['id']
    s['name']['it'] = e['nombre']
    rito = bool(re.search(r' o rituale', e['tiempo'])); assert rito == s['ritual'], (s['id'], e['tiempo'])
    s['castingTime']['it'] = up(inline(re.sub(r' o rituale', '', e['tiempo'])))
    s['range']['it'] = up(inline(e['alcance'])); s['duration']['it'] = up(inline(e['dur']))
    assert ('concentrazione' in e['dur'].lower()) == s['concentration'], s['id']
    m = re.match(r'^([VSM, ]+?)(?:\s*\((.*)\))?$', e['comp'].strip(), re.S); assert m, (s['id'], e['comp'])
    comp = [x.strip() for x in m[1].split(',') if x.strip()]
    if comp != s['components']: warn.append(f"componenti corrette {s['id']}: {s['components']} -> {comp}"); s['components'] = comp
    if s['id'] == 'jump' and not s['material']: s['material'] = {'it': m[2], 'en': "a grasshopper's hind leg"}
    if bool(m[2]) != bool(s['material']): warn.append(f"materiale {s['id']}: IT {m[2]} / dati {s['material']}")
    if s['material']: s['material']['it'] = inline(m[2] or s['material']['it'])
    new = md(e['bloques'])
    if dadi(new) != dadi(s['description']['en']): warn.append(f"dadi diversi {s['id']}: EN {dadi(s['description']['en'])} IT {dadi(new)}")
    s['description']['it'] = new
S['license'] = SRC['atribucion']; save('spells/spells.json', S); NAME = {s['id']: s['name']['it'] for s in S['spells']}
# ———————————————————————— condizioni, abilità, lingue, allineamenti
C = load('rules/core.json')
for c in C['conditions']:
    e = E['estado/' + c['id']]; c['it'] = e['nombre']; c['text']['it'] = md(e['bloques'], 1)
ab = {r[0].lower(): r for b in E['regla/proficiency-juego']['bloques'] if b['t'] == 'tabla' and b.get('titulo') == 'Abilità' for r in b['filas'][1:]}
for k in C['skills']:
    r = ab.get(k['it'].lower())
    if r: k['it'] = r[0]; k['desc'] = inline(r[2])
    else: warn.append(f"abilità senza riga nell'SRD italiano: {k['it']} (resta il testo dell'app)")
L = {'common-sign': 'Lingua dei segni comune', 'deep-speech': 'Gergo delle profondità', 'thieves-cant': 'Gergo ladresco'}
for g in C['languages'].values():
    if isinstance(g, list):
        for l in g: l['it'] = L.get(l['id'], l['it'])
AZ = [('attack', 'attacco'), ('magic', 'magia'), ('dash', 'scatto'), ('disengage', 'disimpegno'), ('dodge', 'schivata'), ('help', 'aiuto'), ('hide', 'nascondersi'), ('ready', 'preparazione'), ('search', 'cercare'), ('study', 'studiare'), ('influence', 'influenzare'), ('utilize', 'utilizzare'), ('opportunity-attacks', 'opportunita')]
C['actions'] = [{'id': k, 'icon': i, 'it': E['glosario/' + k]['nombre'].replace(' [azione]', ''), 'text': {'it': md(E['glosario/' + k]['bloques']), 'en': ''}} for k, i in AZ]
C['alignments'] = [a[:1] + a[1:].lower() for a in C['alignments']]; save('rules/core.json', C)
# ———————————————————————— talenti
F = load('rules/feats.json')
for f in F['feats']:
    e = E['dote/' + f['id']]; f['name']['it'] = e['nombre']; f['text']['it'] = md([b for b in e['bloques'] if not b.get('sub')])
save('rules/feats.json', F)
# ———————————————————————— specie
SP = load('rules/species.json')
for s in SP['species']:
    e = E['especie/' + s['id'].replace('-2024', '')]; c = campi(e); s['name']['it'] = e['nombre']; s['creatureType']['it'] = up(c['Tipo di creatura']); s['size']['it'] = re.sub(r'(\d)(centimetri)', r'\1 \2', c['Taglia'])
    tr = {}; cur = None
    for b in e['bloques']:
        if b['t'] != 'p': continue
        m = re.match(r'<b>(.*?)\.</b>\s*(.*)', b['txt'], re.S)
        if m: cur = m[1]; tr[cur] = [inline(m[2])]
        elif cur: tr[cur].append(inline(b['txt']))
    it = {'darkvision': 'Scurovisione', 'dwarven-resilience': 'Resilienza nanica', 'dwarven-toughness': 'Robustezza nanica', 'stonecunning': 'Esperto minatore'}
    for t in s['traits']: n = it[t['id']]; t['name']['it'] = n; t['text']['it'] = '\n\n'.join(tr[n])
save('rules/species.json', SP)
# ———————————————————————— chierico
K = load('rules/cleric.json'); H = {}; cur = None
for b in E['clase/cleric']['bloques']:
    if b['t'] == 'h':
        m = re.match(r'Livello (\d+): (.*)', b['txt']); cur = m[2] if m else None
        if m: H[cur] = (int(m[1]), [])
    elif cur: H[cur][1].append(b)
IT = {'spellcasting': 'Incantesimi', 'divine-order': 'Ordine divino', 'channel-divinity': 'Incanalare divinità', 'cleric-subclass': 'Sottoclasse del chierico', 'asi': 'Aumento dei punteggi di caratteristica', 'sear-undead': 'Bruciare i non morti', 'blessed-strikes': 'Colpi benedetti', 'divine-intervention': 'Intervento divino', 'improved-blessed-strikes': 'Colpi benedetti migliorati', 'epic-boon': 'Dono epico', 'greater-divine-intervention': 'Intervento divino superiore'}
for f in K['features']:
    lv, bl = H[IT[f['id']]]; assert lv == f['level'], f['id']; f['name']['it'] = IT[f['id']]; f['text']['it'] = md(bl)
def voci(f):  # «**Nome.** testo» -> {nome: testo}
    return {m[0]: m[1] for m in re.findall(r'\*\*([^*]+)\.\*\*\s*([^\n]+)', f['text']['it'])}
OPT = {'protector': 'Protettore', 'thaumaturge': 'Taumaturgo', 'divine-strike': 'Colpo divino', 'potent-spellcasting': 'Incantesimi potenti'}
for f in K['features']:
    if f.get('choice'):
        v = voci(f)
        for o in f['choice']['options']: o['name']['it'] = OPT[o['id']]; o['text']['it'] = v[OPT[o['id']]]
save('rules/cleric.json', K)
# ———————————————————————— equipaggiamento
Q = load('rules/equipment.json'); idx = {}
for k in E:
    t, s = k.split('/'); 
    if t in ('arma', 'armadura', 'equipo', 'herramienta'): idx[s] = E[k]
extra = {'spell-scroll-cantrip': 'Pergamena magica (trucchetto)', 'spell-scroll-level-1': 'Pergamena magica (1º livello)', 'arrows': 'Frecce (20)', 'bolts': 'Quadrelli (20)', 'bullets-sling': 'Proiettili da fionda (20)', 'holy-symbol-amulet': 'Simbolo sacro: amuleto', 'holy-symbol-emblem': 'Simbolo sacro: emblema', 'holy-symbol-reliquary': 'Simbolo sacro: reliquiario', 'gaming-set-dice': 'Gioco: dadi', 'gaming-set-playing-cards': 'Gioco: carte da gioco'}
unit = {'mr': .01, 'ma': .1, 'me': .5, 'mo': 1, 'mp': 10}
def costo(t): m = re.search(r'([\d.]+)\s*(mr|ma|me|mo|mp)', t); return float(m[1].replace('.', '')) * unit[m[2]] if m else None
for q in Q['items']:
    e = idx.get(q['id'])
    if not e: q['name']['it'] = extra[q['id']]; continue
    n = e['nombre']; m = re.match(r'^(.*?) \(([^()]*\b(?:mr|ma|me|mo|mp))\)$', n); q['name']['it'] = m[1] if m else n
    if q['id'] == 'rations': q['name']['it'] = 'Razioni (1 giorno)'
    price = costo(m[2]) if m else costo(campi(e).get('Costo', ''))
    if price is not None and abs(price - q['costGp']) > 1e-6: warn.append(f"costo diverso {q['id']}: app {q['costGp']} SRD {price}")
    if q['category'] == 'weapon':
        c = campi(e); w = q['weapon']; w['properties']['it'] = c['Proprietà']; w['mastery']['it'] = up(c['Padronanza'].lower())
        if not c['Danni'].startswith(w['damage']): warn.append(f"danni diversi {q['id']}: {w['damage']} / {c['Danni']}")
    if q.get('armor') and q['category'] == 'armor':
        c = campi(e); 
        if not c['Classe Armatura (CA)'].startswith(str(q['armor']['base'])): warn.append(f"CA diversa {q['id']}")
        if (c['Furtività'] == 'Svantaggio') != q['armor']['stealthDis']: warn.append(f"Furtività diversa {q['id']}")
        if q['armor']['strReq'] and str(q['armor']['strReq']) not in c['Forza']: warn.append(f"Forza diversa {q['id']}")
    testo = md([b for b in e['bloques'] if b['t'] != 'campos']) if e['bloques'] else ''
    if testo and q['category'] in ('gear', 'magic'): q['description'] = {'it': testo, 'en': (q.get('description') or {}).get('en', '')}
save('rules/equipment.json', Q)
# ———————————————————————— background
B = load('rules/backgrounds.json')
for b in B['backgrounds']:
    c = campi(E['trasfondo/' + b['id']]); b['name']['it'] = E['trasfondo/' + b['id']]['nombre']; m = re.search(r'\(A\)\s*(.*?);\s*o \(B\)', inline(c['Equipaggiamento'])); b['equipment']['A']['label']['it'] = up(m[1].replace('libro (storia) pergamena', 'libro (storia), pergamena'))
    b['feat']['label']['it'] = re.sub(r'\s*\(vedi.*', '', c['Talento'])
save('rules/backgrounds.json', B)
# ———————————————————————— istantanea per i test: nomi e intestazioni ufficiali
snap = {'fonte': SRC['atribucion'], 'incantesimi': {s['id']: [e['nombre'], e['tiempo'], e['alcance'], e['dur']] for s in S['spells'] for e in [E['conjuro/' + s['id']]]}, 'condizioni': {c['id']: E['estado/' + c['id']]['nombre'] for c in C['conditions']}, 'talenti': {f['id']: E['dote/' + f['id']]['nombre'] for f in F['feats']}, 'chierico': IT}
open(os.path.join(R, '..', 'audit', 'srd-it.json'), 'w').write(json.dumps(snap, ensure_ascii=False, indent=1) + '\n')
print('\n'.join(warn) or 'nessuna differenza')
