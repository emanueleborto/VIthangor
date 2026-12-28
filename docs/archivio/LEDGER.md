# Registro di lavoro — Archivio delle Maschere

Ramo: `archivio-delle-maschere` (da `v3-grimorio-pergamena`). Backup: tag `backup-pre-archivio`, `/home/claude/backup-pre-archivio.zip`.
Spec: messaggio utente del 22/12/2026 (prompt «PROGETTO: ARCHIVIO DELLE MASCHERE»). Report iniziale: `docs/archivio/AUDIT.md`.
Immagine di riferimento del ritratto: NON ricevuta → ritratto illustrato SVG sostituibile + caricamento.

## Decisioni (Ruling)
- Ruling: niente richiesta di conferma tra le fasi — l'utente ha chiesto di non interrompere — costo: scelte di design da rivedere dopo.
- Ruling: chiave LocalStorage invariata (`dnd55-character-builder:library`) — i dati esistenti dell'utente restano — costo: nessuno.
- Ruling: PF con tiro mancante non usano la media; il livello conta 0 dadi e il personaggio risulta incompleto — spec «non utilizzare automaticamente il valore medio».
- Ruling: al primo avvio archivio vuoto con pulsante «Crea dal modello di Vithangor» — spec vieta il demo silenzioso.

## Fasi
- [x] 1 Analisi e report (AUDIT.md)
- [x] 2 Meccaniche (TDD) — 47 test in `src/rules/mechanics2024.test.ts`, moduli `rules/checks.ts`, `rules/combat.ts`
- [x] 3 Salvataggi (`storage.safety.test.ts`) e navigazione (`router.ts`, `router.test.ts`)
- [x] 4 Restyle: `src/styles/*`, Home, Archivio, Impostazioni, Recupero, Scheda (`sections.tsx`), Builder
- [x] 5 Responsive e accessibilità: axe 0 violazioni (`qa/audit-axe.py`)
- [x] 6 Test automatici + e2e + screenshot prima/dopo
- [x] 7 Build, report finale (REPORT.md), zip, anteprima

- Ruling: test del browser della v3 portati sulla nuova interfaccia; i controlli sulla pergamena (rimossa dal brief) diventano controlli su home e sezione Storia — costo: nessuna copertura persa sulle funzioni rimaste.
- Ruling: `e2e-livello20.py` stampava valori senza verificarli; ora ha 24 controlli reali.
- Ruling: nome modificabile spostato nella sidebar della scheda (il vecchio intestazione non esiste più).
- Final review: self-review (nessun revisore indipendente avviato senza richiesta dell'utente). Trovati e corretti: annullamento dei danni troppo ampio (test RED→GREEN), scheda con personaggio non ancora attivo, focus coperto dalla barra su telefono (axe).
