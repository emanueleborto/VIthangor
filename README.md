# Archivio delle Maschere
### Obsidian Renaissance — D&D Character Companion

Creazione e scheda interattiva per Dungeons & Dragons 5.5 (regole 2024), pensata per essere usata **al tavolo**.
Tutto funziona nel browser: niente server, database o account. I personaggi restano sul dispositivo (LocalStorage) e si esportano in JSON.

Il personaggio principale è **Vithangor Moskar**, nano di Gliecia, Chierico del Dominio dell'Inganno, legato a **Noxis**.

## Cosa fa

- **Home** con il personaggio come protagonista: Vithangor in 3D nella sala dell'Archivio, classe, livello, stato della creazione, CONTINUA (Builder se mancano scelte, scheda se è pronto), nuovo personaggio, personaggi recenti, ultima attività.
- **Archivio**: crea (anche dal modello di Vithangor), apri, modifica, duplica, esporta, importa (file o testo), elimina con conferma.
- **Builder** in 10 passaggi con indirizzo proprio: stato di ogni passaggio, validazione, Indietro senza perdite. La scheda si apre solo quando le scelte obbligatorie sono complete.
- **Scheda** con barra vitale sempre visibile (PF, CA, iniziativa, velocità, competenza, condizioni, Concentrazione, riposi) e otto sezioni: Panoramica, Caratteristiche, Competenze, Combattimento, Magia, Inventario, Risorse, Storia.
- **Motore delle regole 2024** (unica fonte dei calcoli): Test del d20 con Indebolimento, Vantaggio/Svantaggio, armatura senza addestramento, Incapacitato, Avvelenato, Resilienza Nanica; danni con tipi, resistenze, vulnerabilità, immunità, critici, danno massiccio e Tiri Salvezza contro la Morte; PF temporanei con scelta; riposi con vincoli; carico (For×15 e For×30); Chierico 1–20 con Incanalare Divinità, Bruciare Non Morti facoltativo, Colpi Benedetti, Intervento Divino e Desiderio con 2d4 Riposi Lunghi; Iniziato alla Magia; Dominio dell'Inganno.
- **Incantesimi**: 170 dell'SRD 5.2.1 con testo italiano e inglese, più 30 di altri manuali 5.5 (solo dati: il testo si incolla dal proprio libro). Lancio con scelta dello slot, rituali, Concentrazione, registro e annullamento.
- **Salvataggi affidabili**: salvataggio automatico solo dopo una modifica, ultima copia buona, migrazioni di versione, quarantena dei personaggi illeggibili, schermata di recupero se i dati sono danneggiati (nulla viene sovrascritto).
- **Figura viva** in 3D (WebGL 2, nessuna libreria): respira, segue il puntatore, reagisce a danni, cure, lanci e riposi. Quattro maschere da indossare, oppure un'immagine propria (ridotta e salvata sul dispositivo). Senza WebGL compare l'immagine ferma.
- **Dadi 3D** che si fermano sul risultato calcolato dal motore.
- **Impostazioni**: tema Ossidiana o Avorio, testo grande, animazioni ridotte, copia di sicurezza.
- **Accessibilità** WCAG 2.2 AA (verificata con axe-core e da tastiera) e layout dedicati a telefono, tablet e desktop.

## Requisiti

- [Node.js](https://nodejs.org) 20 o superiore (consigliato 22)
- Solo per i test del browser: Python 3 con Playwright, Google Chrome e `axe-core` (vedi sotto)

## Installazione e avvio in locale

```bash
npm ci             # installa le dipendenze bloccate
npm run dev        # http://localhost:5173
```

Comandi:

```bash
npm run typecheck  # controllo dei tipi TypeScript
npm run lint       # oxlint
npm test           # test del motore e dei dati (Vitest)
npm run build      # build di produzione in dist/
npm run preview    # anteprima della build su http://localhost:4173
npm run e2e        # percorsi completi nel browser (richiede preview attivo)
npm run audit:ui   # controlli dell'interfaccia su 3 schermi e 2 temi
npm run audit:a11y # accessibilità con axe-core (npm i axe-core in /home/claude/axe)
```

## Pubblicazione su GitHub Pages

Il progetto usa percorsi relativi (`base: './'` in `vite.config.ts`), quindi funziona in qualsiasi sottocartella, ad esempio `https://tuonome.github.io/nome-repo/`.

### Metodo consigliato: GitHub Actions (automatico)

1. Crea un repository su GitHub e carica il progetto (branch `main`).
2. Nel repository vai in **Settings → Pages → Build and deployment** e scegli **Source: GitHub Actions**.
3. Fai un push su `main`: il workflow `.github/workflows/deploy.yml` esegue i test, crea la build e la pubblica.
4. L'indirizzo compare in **Settings → Pages** e nella scheda **Actions**.

### Metodo manuale

```bash
npm run build
```

Poi pubblica il contenuto della cartella `dist/` su un branch `gh-pages` (ad esempio con `npx gh-pages -d dist`) e in **Settings → Pages** scegli **Deploy from a branch → gh-pages / (root)**.

## Struttura del progetto

```
src/
  data/                 database locali versionati (JSON): incantesimi, Chierico, Domini, Nano, background, talenti, equipaggiamento, regole di base, Vithangor e Noxis
  rules/                motore delle regole (testato), unica fonte dei calcoli
    engine.ts           statistiche derivate: caratteristiche, PF, CA, velocità, carico, condizioni, difese, risorse
    checks.ts           Test del d20 (prove, tiri salvezza, attacchi, iniziativa)
    combat.ts           danni, PF temporanei, morte, condizioni, Indebolimento, Scacciare Non Morti, Incantesimi Potenziati
    spells.ts           modalità di lancio, consumo delle risorse, Desiderio
    rest.ts             riposi e registro con annullamento
    levelup.ts          salita di livello
    validation.ts       passaggi del Builder e isPlayable
    magicInitiate.ts    Iniziato alla Magia
    dice.ts             dadi
    mechanics2024.test.ts  test delle correzioni 2024
  state/                store, salvataggio sicuro (storage.ts), navigazione (router.ts), impostazioni (theme.ts)
  styles/               sistema di design a token: tokens, base, componenti, layout
  components/           home, archivio, impostazioni e recupero, Builder, scheda (sections.tsx), incantesimi, figure/ (figura 3D e sala), dice/ (dadi), art/ (icone, logo, oggetti), portrait/
qa/                     test del browser (Playwright) e fixture
arte/                   sorgenti della scultura, della sala e degli oggetti (Blender via Python)
docs/atelier/           report della v5 e screenshot; docs/archivio/ quelli della v4
```

## Aggiungere contenuti

- **Incantesimi**: aggiungi un oggetto a `src/data/spells/spells.json` (stessa struttura degli altri) oppure usa «Aggiungi dal manuale» nell'app per inserirlo nel singolo personaggio.
- **Sottoclassi**: aggiungi un elemento a `subclasses.json` con `features` e `domainSpells` (chiave = livello da Chierico).
- **Specie / background / talenti**: aggiungi un elemento ai rispettivi file; il builder li mostra automaticamente.
- **Altre classi**: crea un file come `cleric.json` e registralo in `src/data/index.ts`.
- Aggiorna `dataVersion` quando correggi i dati. I personaggi salvati hanno uno `schemaVersion` e passano da `migrateCharacter()` in `src/state/storage.ts`.

## Fonti e accuratezza delle regole

- Riferimento: **regole 2024 (D&D 5.5)** tramite l'**SRD 5.2.1** e le Free Rules 2024. I testi italiani sono quelli ufficiali dell'SRD 5.2.1; il testo inglese resta consultabile.
- **Dominio dell'Inganno**: verificato sulle regole 2024 (livelli 3, 6, 17 e incantesimi del Dominio).
- **Homebrew**: Noxis, Vithangor Moskar, background personalizzati e oggetti/incantesimi creati da te. La divinità è narrativa e non modifica le meccaniche.
- **Incantesimi da altri manuali**: solo i dati; il testo si incolla dal proprio libro.
- **Decisioni del DM** non automatizzate: tipo di danno subito, critici subiti, difese da oggetti o incantesimi (si impostano in Storia → Difese aggiuntive), ritorno in vita, effetti degli incantesimi sugli altri.
- Limiti noti: niente multiclasse; il motore è scritto per il Chierico (vedi `docs/archivio/REPORT.md`).

## Licenza dei contenuti

Quest'opera include materiale tratto dal System Reference Document 5.2.1 (“SRD 5.2.1”) di Wizards of the Coast LLC, disponibile all'indirizzo https://www.dndbeyond.com/srd. L'SRD 5.2.1 è concesso in licenza ai sensi della [Creative Commons Attribuzione 4.0 Internazionale](https://creativecommons.org/licenses/by/4.0/legalcode.it).

Dungeons & Dragons è un marchio di Wizards of the Coast LLC. Questo progetto non è affiliato né approvato da Wizards of the Coast.

## Verifiche

Vedi `docs/atelier/REPORT.md`. In breve: 1147 test Vitest; percorsi completi nel browser (`qa/e2e-archivio.py` e i test portati dalle versioni precedenti); controlli dell'interfaccia su 3 schermi e 2 temi (`qa/audit-ui.py`); accessibilità WCAG 2.2 AA (`qa/audit-axe.py`).

## Aggiornamenti futuri

- La chiave di salvataggio resta `dnd55-character-builder:library`: i personaggi delle versioni precedenti vengono migrati (schema 5).
- Ogni cambio di formato dei dati: aumenta `SCHEMA_VERSION` in `src/state/defaults.ts` e aggiungi il passo in `migrateCharacter()`, con un test in `storage.safety.test.ts`.
- Ogni nuova regola: un test in `src/rules/` prima del codice, poi l'uso dalla UI tramite il motore (mai calcoli nei componenti).
