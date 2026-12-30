# Interfaccia a inchiostro

Stato: costruita nel ramo, in attesa dell'approvazione di Emanuele. Sostituisce la prima versione a colori con i filmati ovunque.

## Richiesta

Scheda bianca e nera con dettagli colorati (vita, cure e simili). Bozzetti dello storyboard nella scheda. Video solo nella sezione Background. Design minimal, font nuovi e belli. «Aumenta livello» al posto di «Cambia livello». Le reference valgono solo per lo stile.

## Che cosa insegnano le reference

- Un solo disegno a inchiostro, grande, che si scioglie nel foglio bianco.
- Titoli enormi: un bodoniano con il corsivo, accostato a un grottesco serrato per i numeri.
- Il nero pieno come peso: una voce attiva, un pulsante, il terreno su cui poggia la figura.
- Pochissimo colore, sempre con un compito.

## Strade considerate

| Strada | Pregio | Limite |
| --- | --- | --- |
| **Foglio e inchiostro** (scelta) | I bozzetti diventano l'interfaccia, i numeri restano chiari | Richiede disegni ad alta definizione |
| Manifesto graffiato, come la reference del videogioco | Molta energia | Troppi segni per un uso al tavolo |
| Matita grigia originale | Fedele ai bozzetti | A tutto schermo sgrana e perde contrasto |

## Sistema visivo

Definito in `src/styles/tokens.css`.

- **Bianco:** foglio `#fff`, inchiostro `#0b0b0b`. **Nero:** l'inverso, con i disegni in negativo.
- **Colore:** vita `#c81830`, cure `#1b7f42`, PF temporanei e magia `#0b67a8`, critico `#ecb22e`, più i tipi di danno. Nient'altro è colorato.
- **Font:** Bodoni Moda per nomi e titoli, Schibsted Grotesk per testo e numeri.
- **Pannelli:** nessun riquadro. Un filo nero in testa e spazio bianco.

## Disegni

`arte-film/inchiostro.py` ingrandisce le 14 tavole di quattro volte e le porta a tratto nero su fondo trasparente. I bordi si assottigliano prima della soglia, così il disegno finisce come un tratto e non come una foto sfumata.

| Situazione | Disegno |
| --- | --- |
| Gioco | la mano di carte |
| Concentrazione | la spilla |
| Duplicato | due volti |
| 0 PF | la caduta tra le maschere |
| Danno, cura, magia, 20, 1 | mantello, volto, clessidra, moneta, tutti i volti (per 2,6 secondi) |

## Adattamento e accessibilità

Tre colonne oltre 1180 px, due fino a 761, una sotto, con navigazione in basso. Con movimento ridotto non parte alcun filmato e i disegni cambiano senza transizione. Un solo `h1` per pagina, focus visibile, contrasto verificato con axe nei due temi. I filmati con audio non hanno sottotitoli.

## Interpretazioni

«Sezione background» è la storia del personaggio, prima chiamata Diario. Il pulsante «Aumenta livello» propone il livello successivo; dall'elenco si può ancora scegliere un livello diverso.
