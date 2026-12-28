# Atelier visivo (v5.0.0, 23 dicembre 2026)

Tutti gli asset grafici della v4 sono stati eliminati e rifatti. La versione precedente resta nel tag `backup-pre-atelier`.

## Idea
Una sola forma, **il taglio**: due spigoli opposti smussati. È la pietra lavorata dei nani e la faccia di una maschera. Vale per pannelli, pulsanti, gemme, barra dei PF, logo, icone e scultura.

## Cosa è nuovo
- **Vithangor in 3D dal vivo**: scolpito in codice, luce cotta con Cycles, disegnato da un motore WebGL di 17 KB senza librerie. Respira, segue il puntatore, si gira trascinandolo, reagisce a danni, cure, lanci, riposi, livelli, 20 e 1 naturali. L'anello del basamento mostra i PF. Con Invocare duplicità compare il doppio.
- **Quattro maschere** dalla sua storia (anziani, mercanti, guerrieri, religiosi) più il volto scoperto. Cambiano solo l'aspetto.
- **La sala**: una scena sola, usata in home e nella scheda con la stessa prospettiva della figura.
- **Icone**: circa 125, una famiglia sola, linea più faccia piena.
- **Oggetti**: otto, uno per sezione.
- **Dadi**: il dado rotola e si ferma sul numero già deciso dal motore delle regole.
- **Scheda**: palco fisso con figura e statistiche vitali; su tablet e telefono le statistiche diventano una barra che resta in alto.

## Contenuti controllati
Testi allineati all'SRD 5.2.1 ufficiale in italiano (`qa/allinea-srd.py`, bloccati da `src/audit/contenuti.test.ts`): incantesimi, condizioni, abilità, tratti, privilegi, talenti, background, oggetti, azioni. Misure in metri e chilogrammi. Nessuna differenza trovata in dadi, costi, danni e CA.
Errori veri corretti: componenti mancanti di Guida, Resistenza, Salto, Contagio e Parola del potere guarire; categorie di armatura in inglese nella stampa; forma dei tipi di danno («danni da veleno»).

## Critica di design (euristiche) e correzioni
| Problema visto sugli screenshot | Principio | Correzione |
|---|---|---|
| La finestra dei danni finiva sotto la colonna centrale | Visibilità dello stato | Finestre fuori dal flusso, pagina sotto resa inerte |
| Quattro targhe strette con testo tagliato | Riconoscere, non ricordare | Griglia 2×2 con valore a destra |
| Spunte del Builder sopra le icone | Gerarchia | Spunta a fine riga |
| Passaggio attivo fuori vista sul telefono | Orientamento | La striscia scorre fino al passaggio aperto |
| Tabella degli attacchi tagliata sul telefono | Adattabilità | Righe a due livelli, senza scorrimento |
| Navigazione con sole icone sul telefono | Riconoscere, non ricordare | Etichette sempre visibili |
| Slot elencati due volte nella finestra di lancio | Minimalismo | Una sola scelta |
| «Torna al testo di Noxis» senza conferma | Prevenzione degli errori | Conferma, e solo se il testo è cambiato |
| Testi sotto i 12 px | Leggibilità | Minimo 12 px ovunque |

## Verifiche
| Prova | Esito |
|---|---|
| Vitest | 1147 su 1147 |
| Percorsi nel browser (4 suite) | 146 su 146 |
| Interfaccia, 3 schermi × 2 temi | 1414 su 1414 |
| axe-core WCAG 2.2 AA, tastiera, contrasto sulla sala | 43.413 controlli, 0 violazioni |

Le prove sono state aggiornate ai nuovi nomi e ai nuovi elementi, senza toglierne.

## Limiti
- Il motore delle regole segue solo il chierico.
- I nomi italiani del Dominio dell'Inganno e dei 30 incantesimi fuori dall'SRD non sono stati confrontati con il manuale italiano stampato.
- La figura viva richiede WebGL 2. Senza, compare l'immagine ferma con la maschera scelta.
- Provata in Chrome con WebGL via software: fluidità su telefoni reali, Safari e Firefox non misurata.
