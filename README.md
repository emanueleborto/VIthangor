# Vithangor Moskar

Scheda personale per il nano di Gliecia, chierico di Noxis del Dominio dell’Inganno. Regole D&D 2024.

![La pagina iniziale](docs/interfaccia/home.webp)

[Apri la scheda](https://emanueleborto.github.io/VIthangor/). Per chi sviluppa: [flusso di lavoro](docs/WORKFLOW.md) e [progetto dell'interfaccia](docs/superpowers/specs/2026-12-30-interfaccia-inchiostro-design.md).

## Le pagine

La pagina iniziale presenta Vithangor a figura intera: tocca un dettaglio del costume per leggerne la storia. Sotto ci sono le quattro sezioni.

**Gioco** riunisce tiri, attacchi, punti ferita, riposi e magie pronte. Il bozzetto in alto cambia con la partita: danni, cure, magie, tiri critici e 0 PF hanno il loro disegno.

**Background** è l'unica sezione con i video: le 14 tavole che prendono colore, i due filmati interi con l'audio e la cronaca.

Prima di un tiro scegli **Vantaggio** o **Svantaggio**: vale per un solo d20, poi torna Normale. Con un 20 naturale il pulsante dei danni diventa **Critico** e raddoppia i dadi.

La scheda parte dal livello 1. In **Aumenta livello** scegli un livello da 1 a 20, controlla l'anteprima e conferma. Puoi saltare direttamente al livello della campagna.

| Livello | Scelta |
| --- | --- |
| 1 | Sapiente, Taumaturgo, Iniziato alla Magia da mago con SAG. Scudo, Mano magica e Illusione minore |
| 3 | Dominio dell’Inganno |
| 4 | Incantatore da Guerra, SAG 18 |
| 7 | Incantesimi potenti |
| 8 | SAG 20 |
| 12 | Resiliente, COS 17 e competenza nei TS COS |
| 16 | Esperto in Abilità, COS 18 e maestria in Inganno |
| 19 | Dono del Fato, SAG 21 |
| 20 | Intervento divino superiore |

In **Grimorio** puoi cambiare i preparati giornalieri. Applicare la progressione ripristina le liste consigliate. Il cambio di livello conserva le ferite, i consumi entro i nuovi limiti, l’inventario e le note. A zero PF il personaggio resta a zero.

In **Gioco → Risorse** trovi il duplicato, i riposi e il Dono del Fato. Gestisci al tavolo la distanza, il tempo trascorso e gli effetti sugli altri personaggi. Dopo aver subito danni in concentrazione puoi tirare il TS e scegliere se mantenerla dopo eventuali modificatori.

## Salvataggi

La scheda usa la chiave locale `vithangor:scheda:v1`. I vecchi salvataggi dell’archivio rimangono separati. In **Impostazioni** puoi esportare la scheda JSON e ripristinarla su un altro dispositivo. La pubblicazione del codice non sincronizza la partita.

## Sviluppo

Usa Node 22.12+ e npm. Installa con `npm ci`, avvia con `npm run dev`. Esegui `npm test`, `npm run lint` e `npm run build`. Per la prova nel browser avvia `npm run preview -- --port 4173` e lancia `npm run e2e`; le istruzioni per Playwright sono in `qa/vithangor.mjs`. Gli altri script in `qa/` riguardano le versioni precedenti.

I filmati in `public/film` si rigenerano con `arte-film/taglia.sh`, a partire dai video originali. I disegni in `public/inchiostro` si rigenerano con `arte-film/inchiostro.py`, da storyboard e tavola del costume. Le regole che scelgono il disegno sono in `src/ink`.

La progressione è definita in `src/state/vithangor.ts`. I dati di gioco sono in `src/data`, i calcoli in `src/rules`.

## Licenza dei contenuti

Quest'opera include materiale tratto dal System Reference Document 5.2.1 (“SRD 5.2.1”) di Wizards of the Coast LLC, disponibile all'indirizzo https://www.dndbeyond.com/srd. L'SRD 5.2.1 è concesso in licenza ai sensi della [Creative Commons Attribuzione 4.0 Internazionale](https://creativecommons.org/licenses/by/4.0/legalcode.it).

Dungeons & Dragons è un marchio di Wizards of the Coast LLC. Questo progetto non è affiliato né approvato da Wizards of the Coast.

### Pubblicazione dalla radice di main

Se GitHub Pages pubblica direttamente il ramo, usa i file compilati in `web/`.
Dopo modifiche alla scheda esegui `npm run build:branch` e includi
`web/scheda.js` e `web/scheda.css` nel commit. Per lo sviluppo e per il
workflow Actions, `npm run dev` e `npm run build` usano sempre i sorgenti.
