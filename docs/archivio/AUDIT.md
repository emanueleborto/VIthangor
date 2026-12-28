# Archivio delle Maschere — Report iniziale dei problemi

Analisi del progetto «Codex del Chierico» (ramo `v3-grimorio-pergamena`, copia di sicurezza: tag git `backup-pre-archivio` e `backup-pre-archivio.zip`).
Riferimento regole: D&D 2024 (SRD 5.2.1 / Free Rules 2024). Classificazione: CRITICO = perdita dati o meccanica gravemente errata; ALTO = risultati sbagliati; MEDIO = incompleto o UX problematica; BASSO = rifiniture.

## CRITICO

| # | File | Problema | Soluzione |
|---|------|----------|-----------|
| C1 | `src/state/storage.ts` `loadLibrary` | Se il JSON salvato è corrotto, l'app carica in silenzio il personaggio demo; al primo salvataggio automatico il dato originale viene **sovrascritto e perso**. | Mai sovrascrivere: copia del dato grezzo in una chiave di backup, schermata di recupero con esportazione del dato originale, tentativo di recupero personaggio per personaggio, nessun demo come ripiego. |
| C2 | `src/state/storage.ts` `loadLibrary` | Un singolo personaggio che non supera la migrazione viene scartato (`flatMap(... catch → [])`) e la libreria viene poi salvata senza di lui: **perdita definitiva**. | Quarantena: i personaggi non leggibili restano in una chiave separata, l'utente li vede, li esporta o riprova. |
| C3 | `src/state/store.tsx` | Il salvataggio automatico parte anche all'avvio senza modifiche: combinato con C1/C2 rende immediata la perdita. | Salvare solo dopo una modifica reale e solo se il caricamento è riuscito; backup dell'ultimo stato buono. |
| C4 | `src/rules/engine.ts`, `src/components/ui.tsx` | Indebolimento: il malus −2×livello ai Test del d20 è solo un testo; i tiri non lo applicano. Il 6° livello (morte) non è gestito. | Modulo regole unico per i Test del d20 (`rules/checks.ts`) usato da tutti i tiri; morte al livello 6. |

## ALTO

| # | File | Problema | Soluzione |
|---|------|----------|-----------|
| A1 | `engine.ts` | Capacità di carico: oltre Forza×15 l'app dichiara «Velocità massima 1,5 m». Nel 2024 il limite di 5 piedi vale solo trascinando/sollevando/spingendo oltre la capacità di trasporto. Manca Forza×30. | Capacità di trasporto e di trascinamento/sollevamento/spinta separate; nessuna riduzione automatica per il semplice trasporto. |
| A2 | `engine.ts`, `spells.ts` | Armatura senza addestramento: solo un avviso. Gli incantesimi restano lanciabili, i tiri non hanno Svantaggio; uno scudo senza addestramento dà comunque +2 CA. | Svantaggio reale ai Test del d20 di Forza/Destrezza (iniziativa compresa), blocco del lancio, scudo senza bonus CA, tutto nel motore. |
| A3 | `SpellsTab.tsx` | Incapacitato: solo un avviso; si può lanciare, attaccare, usare Incanalare Divinità; la Concentrazione resta; iniziativa senza Svantaggio. | Stato derivato `incapacitated` (anche da Privo di Sensi, Paralizzato, Pietrificato, Stordito); azioni bloccate dal motore; Concentrazione interrotta all'applicazione. |
| A4 | `rest.ts` `setTempHp` | I nuovi PF temporanei sostituiscono sempre quelli esistenti senza chiedere. | Scelta esplicita: mantieni o sostituisci. |
| A5 | `levelup.ts`, `engine.ts` | Metodo «tiro»: se il tiro manca si usa in silenzio il valore medio (5). | Tiro obbligatorio e valido (1–8); conferma bloccata; nessun valore medio implicito. |
| A6 | `rest.ts`, `spells.ts` | Intervento Divino Superiore (20°): Desiderio non è selezionabile, i 2d4 Riposi Lunghi non esistono, il Riposo Lungo ripristina sempre tutto. | Contatore di Riposi Lunghi nello stato, decremento a ogni Riposo Lungo, ripristino solo alla fine. |
| A7 | `engine.ts`, `spells.ts` | Incantesimi Potenziati Migliorati (14°): i PF temporanei (2×mod. Saggezza, te o un alleato entro 18 m) non esistono. | Offerta dopo un trucchetto da Chierico che infligge danni, scelta del destinatario, integrazione con i PF temporanei. |
| A8 | `TabsA.tsx` | Bruciare Non Morti tira i danni automaticamente insieme a Scacciare Non Morti. | Tiro facoltativo. |
| A9 | `rest.ts` `applyDamage` | Niente tipi di danno, resistenze (Nano: veleno), vulnerabilità, immunità, critici; danni a 0 PF e danno massiccio solo descritti; a 0 PF la Concentrazione resta. | Motore dei danni completo; fallimenti dei TS contro la Morte applicati; morte istantanea; Privo di Sensi e fine Concentrazione. |
| A10 | `TabsB.tsx`, `TabsA.tsx` | Tiri Salvezza contro la Morte, Scintilla Divina e altri calcoli sono nei componenti grafici. | Spostati nel motore (`rules/combat.ts`), la UI li chiama. |
| A11 | `Sheet.tsx` | Un effetto grafico riporta i PF al massimo se il personaggio è a 0 PF e il registro è vuoto: cura «fantasma» dopo aver svuotato il registro. | PF iniziali impostati alla creazione/completamento, non da un effetto della UI. |
| A12 | — | Nano: Vantaggio ai TS per evitare/terminare Avvelenato non offerto nei tiri. | Opzione nel tiro salvezza («contro Avvelenato»). |

## MEDIO

| # | File | Problema | Soluzione |
|---|------|----------|-----------|
| M1 | `App.tsx` | Nessun URL: il tasto Indietro del browser esce dall'app, il refresh torna alla pergamena, non si può tornare alla sezione precedente. | Router a hash (compatibile con GitHub Pages) con cronologia reale. |
| M2 | `App.tsx`, `Sheet.tsx` | Un personaggio incompleto (modello con tutte le caratteristiche a 8) è giocabile dalla scheda. | `isPlayable` nel motore; CONTINUA e la scheda portano al Builder finché mancano scelte obbligatorie. |
| M3 | `storage.ts` | Al primo avvio viene creato in silenzio un personaggio demo. | Archivio vuoto con invito alla creazione (anche dal modello di Vithangor, su richiesta). |
| M4 | `ScrollHome.tsx`, `portrait/*` | Pergamena iniziale e pixel art: da rimuovere secondo il nuovo brief. | Nuova homepage-dashboard, ritratto illustrato sostituibile. |
| M5 | `Sheet.tsx` | 10 schede senza gerarchia; le statistiche vitali scorrono via. | 8 sezioni del brief, barra vitale sempre visibile, sidebar su desktop, barra in basso su telefono. |
| M6 | `CharacterManager.tsx` | Mancano ultima modifica e personaggi recenti. | Archivio con ordinamento per data e dettagli. |
| M7 | `validation.ts` | Il messaggio del passo «Aspetto» parla ancora di pixel art. | Testi aggiornati. |

## BASSO

| # | File | Problema | Soluzione |
|---|------|----------|-----------|
| B1 | `package.json` | Font del vecchio tema (Grenze, Alegreya) da sostituire. | Cormorant Garamond, Manrope, JetBrains Mono. |
| B2 | `package.json` | Mancano gli script `typecheck` ed `e2e`. | Aggiunti. |
| B3 | `ui.tsx`, `shared.tsx`, `actions.tsx` | Avvisi oxlint «only-export-components». | Funzioni spostate fuori dai file dei componenti dove utile. |
| B4 | `index.css`, `grimoire.css` | Due fogli di stile sovrapposti (950 righe) con regole che si annullano. | Un sistema di design unico a token. |
