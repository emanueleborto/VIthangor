# Vithangor Moskaar

Scheda personale per il nano di Gliecia, chierico di Noxis del Dominio dell’Inganno. Regole D&D 2024.

![La pagina iniziale](docs/interfaccia/home.webp)

[Apri la scheda](https://emanueleborto.github.io/VIthangor/). Per chi sviluppa: [flusso di lavoro](docs/WORKFLOW.md) e [progetto dell'interfaccia](docs/superpowers/specs/2026-12-30-nove-illustrazioni-design.md).

## Le pagine

Sei sezioni, costruite attorno alle illustrazioni: nove per il personaggio, sedici per le Strategie.

**Personaggio**: tavola di studio con tre viste, caratteristiche, abilità, competenze e progressione. **Gioco**: punti ferita, attacchi, turno, condizioni, risorse e magie pronte, in versione illustrata o compatta. **Strategie**: le combinazioni migliori per il livello della scheda, turno per turno, con che cosa manca per giocarle e uno sguardo agli altri livelli. **Grimorio**: ricerca, slot, preparazione e Dominio dell’Inganno con il duplicato. **Inventario**: mazza e scudo da toccare, reliquie, oggetti, monete e peso. **Diario**: Gliecia, Noxis, identità, note e filmati.

In Gioco, Strategie, Grimorio e Inventario la barra nera tiene sempre a portata danni, cure, dadi, riposi, concentrazione e registro. I filmati stanno solo nel Diario e partono quando li scegli.

Prima di un tiro scegli **Vantaggio** o **Svantaggio**: vale per un solo d20, poi torna Normale. Con un 20 naturale il pulsante dei danni diventa **Critico** e raddoppia i dadi.

La scheda nuova parte dal livello 3; una scheda già salvata mantiene il suo. In **Aumenta livello** scegli un livello da 1 a 20, controlla l'anteprima e conferma. Puoi saltare direttamente al livello della campagna.

| Livello | Scelta |
| --- | --- |
| 1 | Sapiente, Taumaturgo, Iniziato alla Magia da mago con SAG. Scudo, Scheggia mentale e Raggio di gelo |
| 3 | Dominio dell’Inganno |
| 4 | Incantatore da Guerra, SAG 18 |
| 7 | Incantesimi potenti |
| 8 | SAG 20 |
| 12 | Resiliente, COS 17 e competenza nei TS COS |
| 16 | Esperto in Abilità, COS 18 e maestria in Inganno |
| 19 | Dono del Fato, SAG 21 |
| 20 | Intervento divino superiore |

In **Grimorio** puoi cambiare i preparati giornalieri. Applicare la progressione ripristina le liste consigliate. Il cambio di livello conserva le ferite, i consumi entro i nuovi limiti, l’inventario e le note. A zero PF il personaggio resta a zero.

Il duplicato è in **Grimorio → Dominio dell’Inganno**; riposi e Dono del Fato sono in **Gioco**. Gestisci al tavolo la distanza, il tempo trascorso e gli effetti sugli altri personaggi. Dopo aver subito danni in concentrazione puoi tirare il TS e scegliere se mantenerla dopo eventuali modificatori.

## Salvataggi

La scheda usa la chiave locale `vithangor:scheda:v1`. I vecchi salvataggi dell’archivio rimangono separati. In fondo a **Personaggio**, sotto «Copia di sicurezza», puoi esportare la scheda JSON e ripristinarla su un altro dispositivo. La pubblicazione del codice non sincronizza la partita.

## Sviluppo

Usa Node 22.12+ e npm. Installa con `npm ci`, avvia con `npm run dev`. Esegui `npm test`, `npm run lint` e `npm run build`. Per la prova nel browser avvia `npm run preview -- --port 4173` e lancia `npm run e2e`; le istruzioni per Playwright sono in `qa/vithangor.mjs`. Gli altri script in `qa/` riguardano le versioni precedenti.

I filmati in `public/film` si rigenerano con `arte-film/taglia.sh`, a partire dai video originali. Le nove illustrazioni originali sono in `arte/originali`; `python3 arte/illustrazioni.py` ne ricava i livelli per il web in `public/illustrazioni`. Gli effetti sono in `src/effetti`, i nomi dei file in `src/art/art.ts`. I limiti noti delle regole sono in [REGOLE-DA-RIVEDERE](docs/REGOLE-DA-RIVEDERE.md).

La progressione è definita in `src/state/vithangor.ts`; i motivi delle scelte sono in [PROGRESSIONE](docs/PROGRESSIONE.md). Le strategie sono in `src/strategie`, le verifiche e i punti dubbi in [STRATEGIE](docs/STRATEGIE.md). I dati di gioco sono in `src/data`, i calcoli in `src/rules`.

## Licenza dei contenuti

Quest'opera include materiale tratto dal System Reference Document 5.2.1 (“SRD 5.2.1”) di Wizards of the Coast LLC, disponibile all'indirizzo https://www.dndbeyond.com/srd. L'SRD 5.2.1 è concesso in licenza ai sensi della [Creative Commons Attribuzione 4.0 Internazionale](https://creativecommons.org/licenses/by/4.0/legalcode.it).

Dungeons & Dragons è un marchio di Wizards of the Coast LLC. Questo progetto non è affiliato né approvato da Wizards of the Coast.

### Pubblicazione dalla radice di main

Se GitHub Pages pubblica direttamente il ramo, usa i file compilati in `web/`.
Dopo modifiche alla scheda esegui `npm run build:branch` e includi
`web/scheda.js` e `web/scheda.css` nel commit. Per lo sviluppo e per il
workflow Actions, `npm run dev` e `npm run build` usano sempre i sorgenti.
