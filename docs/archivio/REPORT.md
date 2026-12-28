# Archivio delle Maschere — Report finale

Ramo `archivio-delle-maschere`. Copia del progetto originale: tag git `backup-pre-archivio`. Report iniziale dei problemi: [AUDIT.md](AUDIT.md). Registro di lavoro e decisioni: [LEDGER.md](LEDGER.md).

## B. Correzioni

| Problema originale | File | Correzione | Test | Esito |
|---|---|---|---|---|
| C1 Dati corrotti sostituiti in silenzio dal demo e poi sovrascritti | `state/storage.ts`, `state/store.tsx` | Copia del dato grezzo, salvataggio sospeso, schermata di recupero (scarica originale, ripristina l'ultima copia buona, riparti vuoto) | `storage.safety.test.ts` «JSON corrotto…», e2e «dati corrotti» | Superato |
| C2 Personaggio illeggibile scartato e perso | `state/storage.ts` | Quarantena in una chiave a parte, visibile nell'Archivio | `storage.safety.test.ts` «quarantena» | Superato |
| C3 Salvataggio all'avvio senza modifiche | `state/store.tsx` | Salva solo dopo una modifica reale; ultimo backup buono a ogni caricamento | `storage.safety.test.ts`, e2e «nessun salvataggio senza modifiche» | Superato |
| C4 Indebolimento solo visivo, niente morte al 6° | `rules/checks.ts`, `rules/combat.ts`, `rules/engine.ts` | −2×livello applicato a ogni Test del d20 (prove, attacchi, TS, iniziativa, TS contro la Morte), −5 piedi per livello, morte al 6°, CD invariata, −1 con il Riposo Lungo | `mechanics2024.test.ts` «Indebolimento» (5), e2e | Superato |
| A1 Velocità a 1,5 m solo per il peso trasportato | `rules/engine.ts` | Trasporto For×15 e trascinamento/sollevamento/spinta For×30 separati; nessuna riduzione automatica | «Capacità di carico» (2) | Superato |
| A2 Armatura senza addestramento solo un avviso | `engine.ts`, `checks.ts`, `spells.ts` | Svantaggio reale a For/Des (iniziativa compresa), lancio bloccato dal motore, scudo senza bonus CA | «Armatura senza addestramento» (4) | Superato |
| A3 Incapacitato solo un avviso | `engine.ts`, `combat.ts`, `spells.ts` | Azioni, Azioni Bonus, Reazioni e lanci bloccati; Concentrazione interrotta; Svantaggio all'iniziativa; incluso da Privo di Sensi, Paralizzato, Pietrificato, Stordito | «Incapacitato» (4), e2e | Superato |
| A4 PF temporanei sostituiti senza chiedere | `combat.ts`, `Sheet.tsx` | Scelta «mantieni / sostituisci», mai sommati | «Punti Ferita Temporanei» (2), e2e | Superato |
| A5 Tiro dei PF mancante = media in silenzio | `levelup.ts`, `engine.ts`, `LevelUpDialog.tsx` | Tiro obbligatorio 1–8, conferma bloccata; un tiro mancante non aggiunge PF e segnala «PF da completare» | «Salita di livello» (3) | Superato |
| A6 Intervento Divino Superiore assente | `spells.ts`, `rest.ts`, `sections.tsx` | Desiderio al 20° con 2d4 Riposi Lunghi contati; ripristino solo alla fine | «Intervento Divino Superiore» (3) | Superato |
| A7 Incantesimi Potenziati Migliorati assenti | `engine.ts`, `combat.ts`, `SpellsTab.tsx` | Dopo un trucchetto da Chierico con danni: 2×mod. Sag PF temporanei a te o a un alleato entro 18 m | «Incantesimi Potenziati Migliorati» (2) | Superato |
| A8 Bruciare Non Morti automatico | `combat.ts`, `sections.tsx` | Facoltativo, con il numero corretto di d8 | «Scacciare/Bruciare» (3) | Superato |
| A9 Danni senza tipi, resistenze, critici, danno massiccio | `combat.ts` | Immunità → resistenza → vulnerabilità; PF temporanei prima; 0 PF = Privo di Sensi e fine Concentrazione; fallimenti a 0 PF (2 se critico); danno massiccio | «Danni e morte» (8) | Superato |
| A10 Regole nei componenti | `rules/combat.ts`, `rules/checks.ts`, `rules/dice.ts` | TS contro la Morte, Scintilla Divina, tiri e dadi nel motore | `dice.test.ts`, «Scintilla Divina» | Superato |
| A11 Cura «fantasma» quando il registro è vuoto | `Sheet.tsx` | Effetto rimosso; PF iniziali al completamento del Builder | e2e «PF attuali = massimi a creazione completata» | Superato |
| A12 Resilienza Nanica non applicata | `checks.ts` | Vantaggio ai TS contro Avvelenato; resistenza al veleno nei danni | «Resilienza Nanica», «il Nano resiste al veleno» | Superato |
| — Riposi senza vincoli | `rest.ts` | Almeno 1 PF per riposare; Dadi Vita limitati e validi | «Riposi» (4) | Superato |
| M1 Nessuna cronologia | `state/router.ts`, `App.tsx` | Indirizzi a hash: Indietro del browser, refresh, sezioni | `router.test.ts` (5), e2e | Superato |
| M2 Scheda giocabile anche se incompleta | `validation.ts` `isPlayable`, `router.ts` | La scheda e CONTINUA portano al Builder finché mancano scelte | `mechanics2024.test.ts`, `router.test.ts`, e2e | Superato |
| M3 Demo al primo avvio | `storage.ts`, `Home.tsx` | Archivio vuoto con invito; modello di Vithangor solo su richiesta | `storage.safety.test.ts`, e2e | Superato |
| M4–M6 Pergamena, pixel art, scheda senza gerarchia | `components/*`, `styles/*` | Nuova identità e nuovo flusso (sezione D) | e2e, audit interfaccia | Superato |
| B1–B4 Font, script, avvisi lint, CSS sovrapposti | `package.json`, `styles/*` | Nuovi font e script, un solo sistema a token | lint, build | Superato (restano 6 avvisi «fast refresh», solo per lo sviluppo) |

## C. Meccaniche

**Verificate sul riferimento 2024** (SRD 5.2.1 e Free Rules 2024): Indebolimento; capacità di carico; addestramento nelle armature e negli scudi; Incapacitato e condizioni che lo includono; PF temporanei; danni, resistenze, vulnerabilità, immunità; 0 PF, Tiri Salvezza contro la Morte (1 e 20 naturali), Stabile, danno massiccio; Concentrazione (CD 10 o metà, massimo 30); Riposo Breve e Lungo; Dadi Vita; Incanalare Divinità (1 col breve, tutti col lungo); Scintilla Divina (1–4 d8); Scacciare e Bruciare Non Morti; Intervento Divino e Intervento Divino Superiore; Colpi Benedetti e versione migliorata; progressione del Chierico 1–20 (trucchetti, preparati, slot, capacità); Dominio dell'Inganno 3/6/17 e incantesimi del Dominio; Nano 2024 (Scurovisione 36 m, Resilienza Nanica, Durezza Nanica, Conoscenza della Pietra); Iniziato alla Magia; valori di riferimento del modello di Vithangor (tutti confermati da test).

**Corrette:** tutte quelle della tabella B.

**Ancora da verificare o estendere:** il motore è scritto per il Chierico: tabelle e capacità vengono dai dati JSON, ma un'altra classe richiede di generalizzare `derive` (oggi usa `CLERIC`) e il Builder. Le creature Piccole/Grandi non sono gestite per il carico (Vithangor è Medio). Il bundle supera i 500 kB per il database degli incantesimi (funziona, ma si potrebbe caricare a parte).

**Lasciate al DM (non automatizzate):** tipo di danno di un attacco nemico, colpo critico subito, resistenze/vulnerabilità/immunità da oggetti o incantesimi (si impostano a mano), ritorno in vita, effetti degli incantesimi sugli altri, superamento del carico trasportato, successo dei tiri contro CD altrui.

## D. Grafica

- **Identità:** «Archivio delle Maschere — Obsidian Renaissance». Elemento identitario unico: l'arco rinascimentale che incornicia il ritratto (home, scheda, archivio, Builder). Tutto il resto è sobrio: superfici di grafite, linee sottili, raggi diversi per dati (3 px), controlli (6 px) e pannelli (10 px).
- **Palette:** quella del brief come token (`src/styles/tokens.css`): Ossidiana, Grafite, Ardesia, Avorio, Bronzo per le azioni, Rame, Viola di Noxis solo per magia, Concentrazione e Noxis, Verde acqua per PF temporanei, Pericolo e Successo per gli stati. Viola, verde acqua e pericolo hanno varianti chiare per il testo (contrasto AA). Tema chiaro «Avorio» nelle Impostazioni.
- **Tipografia:** Cormorant Garamond per nomi e titoli, Manrope per testi e controlli, JetBrains Mono solo per numeri e dadi.
- **Homepage:** dashboard con ritratto ad arco, nome, classe e Dominio, livello/specie/PF/CA, stato (pronto o da completare, con i passaggi mancanti), CONTINUA (Builder se incompleto, scheda se completo), NUOVO PERSONAGGIO, personaggi recenti, ultima attività, accesso ad Archivio e Impostazioni. Archivio vuoto con invito. La storia è nella sezione Storia («Cronaca»).
- **Scheda:** barra vitale sempre visibile (PF con barra colorata, Danni/Cura/PF temporanei, CA, iniziativa, velocità, competenza, riposi, condizioni, Concentrazione); otto sezioni: Panoramica, Caratteristiche, Competenze, Combattimento, Magia, Inventario, Risorse, Storia.
- **Builder:** dieci passaggi con indirizzo proprio, stato di ogni passaggio, avanzamento, errori e avvisi sotto il passaggio, Indietro senza perdite.
- **Responsive:** desktop con sidebar; tablet a una colonna; telefono con barra vitale compatta, barra in basso (Panoramica, Combattimento, Magia, Risorse, Altro) e nessuno scorrimento orizzontale.
- **Accessibilità:** WCAG 2.2 AA con axe-core: 0 violazioni; tastiera (focus visibile e non coperto dalle barre fisse), «Vai al contenuto», finestre con focus intrappolato, Esc e ritorno del focus, stato delle scelte annunciato (`aria-pressed`), testo grande nelle Impostazioni, animazioni ridotte.
- **Screenshot:** `screenshots/prima/` (versione precedente) e `screenshots/dopo/`.

## E. Test (eseguiti il 22/12/2026)

| Comando | Esito |
|---|---|
| `npm ci` | ok |
| `npm run typecheck` | ok |
| `npm run lint` | ok (0 errori; 6 avvisi «fast refresh», che riguardano solo il ricaricamento in sviluppo) |
| `npm test` | 958/958 (12 file) |
| `npm run build` | ok |
| `qa/e2e-archivio.py` (percorso completo, telefono, dati corrotti) | 70/70 |
| `qa/e2e.py` (portato dalla v2) | 14/14 |
| `qa/e2e-v3.py` (portato dalla v3) | 38/38 |
| `qa/e2e-livello20.py` (portato, ora con verifiche reali) | 24/24 |
| `qa/audit-ui.py` (3 schermi × 2 temi, ogni incantesimo, Iniziato alla Magia, interazioni, livelli 4–20) | 1395/1395 |
| `qa/audit-axe.py` (WCAG 2.2 AA, tastiera, finestre) | 40.238 controlli, 0 violazioni |
| Errori in console in tutti i test del browser | nessuno |

**Problemi aperti:** ritratto predefinito in vettoriale (l'immagine di riferimento non è arrivata: si può caricare la propria); motore limitato al Chierico; revisione finale fatta dall'autore, non da un revisore indipendente.

## F. Consegna

Installazione e avvio: vedi README. Nuove dipendenze: `@fontsource/cormorant-garamond`, `@fontsource/manrope`, `@fontsource/jetbrains-mono` (rimosse Alegreya e Grenze). Per i test del browser servono Python 3 con Playwright e Chrome; per l'accessibilità `axe-core`.
