# Vithangor · Flusso di lavoro

## 1. Partire da una sessione

Usa come riferimento un monitor da 1440 × 900. Prova anche 1280 × 720, tablet e telefono. A livello 1 verifica Scudo, mazza, trucchetti e riposi. A livello 20 controlla slot, duplicato, concentrazione e Dono del Fato. Non cambiare lo schema dei salvataggi per una modifica visiva.

## 2. Progettare attorno al turno

Tieni il personaggio, la salute e l’iniziativa visibili. Nella vista di gioco raggruppa prove, attacchi, incantesimi pronti, condizioni e consumi. Riserva il grimorio alla preparazione e consultazione. Mantieni i collegamenti alle sezioni precedenti. Riutilizza le funzioni del motore per ogni tiro o consumo.

## 3. Aggiungere o cambiare un disegno

Genera il disegno con `arte-film/inchiostro.py` e registralo in `src/ink/drawings.ts`. Controlla che il soggetto resti leggibile nella testata larga, in quella sottile, su telefono e nel tema Nero. I video si usano solo nella sezione Background: si tagliano con `arte-film/taglia.sh` e si registrano in `src/film/scenes.ts`.

## 4. Collaudo e rilascio

Esegui npm ci, npm test, npm run lint e npm run build. Avvia npm run preview e npm run e2e. Esegui `npm run build:branch` e includi `web/`. Verifica ricaricamento, tastiera, touch, modali sovrapposte, assenza di errori e scorrimento orizzontale. Confronta il commit di partenza con main prima del push. Attendi il workflow Vite e verifica l’interfaccia pubblica dopo il deploy.
