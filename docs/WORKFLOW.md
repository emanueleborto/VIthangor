# Vithangor · Flusso di lavoro

## 1. Partire da una sessione

Usa come riferimento un monitor da 1440 × 900. Prova anche 1280 × 720, tablet e telefono. A livello 1 verifica Scudo, mazza, trucchetti e riposi. A livello 20 controlla slot, duplicato, concentrazione e Dono del Fato. Non cambiare lo schema dei salvataggi per una modifica visiva.

## 2. Progettare attorno al turno

Tieni il personaggio, la salute e l’iniziativa visibili. Nella vista di gioco raggruppa prove, attacchi, incantesimi pronti, condizioni e consumi. Riserva il grimorio alla preparazione e consultazione. Mantieni i collegamenti alle sezioni precedenti. Riutilizza le funzioni del motore per ogni tiro o consumo.

## 3. Aggiungere o cambiare un disegno

Metti l’originale in `arte/originali`, aggiungi il ritaglio in `arte/illustrazioni.py`, registra larghezza e altezza in `src/art/art.ts`. Le scene delle Strategie stanno in `arte/originali/strategie` e passano da `arte/strategie.py`; quale combinazione le usa si decide con `figura` in `src/strategie/strategie.ts`. Il soggetto deve restare leggibile su carta e su inchiostro e non apparire mai come un rettangolo. I filmati si usano solo nel Diario: si tagliano con `arte-film/taglia.sh` e si registrano in `src/film/scenes.ts`.

## 4. Collaudo e rilascio

Esegui npm ci, npm test, npm run lint e npm run build. Avvia npm run preview e npm run e2e. Esegui `npm run build:branch` e includi `web/`. Verifica ricaricamento, tastiera, touch, modali sovrapposte, assenza di errori e scorrimento orizzontale. Confronta il commit di partenza con main prima del push. Attendi il workflow Vite e verifica l’interfaccia pubblica dopo il deploy.
