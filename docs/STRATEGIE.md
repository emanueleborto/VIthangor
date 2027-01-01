# Strategie: come sono state verificate

I testi sono in `src/strategie/strategie.ts`. I numeri (CD, danni, cure, slot) li calcola il motore, quindi seguono la scheda.

`strategie.test.ts` controlla ogni strategia a ogni livello da 1 a 20, sulla progressione consigliata:

- la magia è posseduta, lo slot esiste e basta;
- il tempo di lancio corrisponde all'azione indicata;
- in un turno c'è al massimo un'azione, un'azione bonus e uno slot;
- c'è al massimo una magia a concentrazione;
- Intervento divino usa solo magie da chierico fino al 5º livello, senza reazioni.

Il test non giudica se una strategia è la più forte: quella è una valutazione, basata sui danni medi e sulle guide citate sotto.

## Idee comuni scartate o corrette

| Idea | Perché no |
| --- | --- |
| Guardiani spirituali che partono dalla copia | L'aura circonda chi lancia, non la copia |
| Vantaggio della copia a Dardo tracciante, prima del 17º | Tu e la copia dovete essere entro 1,5 m dal nemico: l'attacco a distanza in mischia ha svantaggio, e i due si annullano |
| Parola guaritrice e una magia con slot nello stesso turno | Nel 2024 si spende un solo slot per turno |
| Guida durante Passare senza tracce o Benedizione | Anche Guida è concentrazione |
| Mazza e scudo in mano mentre si lancia, prima del 4º | I gesti vogliono una mano libera; Incantatore da Guerra toglie il problema |
| Guardiani spirituali insieme a Scacciare non morti | Il danno interrompe l'effetto |
| Vithangor bugiardo fin dal 1º livello | Inganno è +0 fino al 16º: conviene Persuasione |

## Le sedici scene

Ogni scena mostra una mossa della combinazione migliore del suo livello.

| Livello | Scena | Che cosa deve combaciare |
| --- | --- | --- |
| 1 | `benedizione` | Tre fili, tre bersagli |
| 2 | `parola` | Parola guaritrice su chi cade |
| 3 | `copia` | La copia va avanti, lui resta dietro |
| 4 | `comando` | Comando lanciato dal posto della copia |
| 5 | `marcia` | I Guardiani partono da lui, non dalla copia |
| 6 | `scambio` | Lo scambio con la copia arriva al 6º |
| 7 | `campana` | Rintocco dei morti con i Guardiani attivi |
| 8 | `schivata` | Schivata quando è circondato |
| 9 | `scudo` | Scudo protegge la concentrazione sull'arciere |
| 10 | `angelo` | Intervento divino |
| 11, 12 | `drago` | Tre frecce con lo slot di 6º |
| 13, 15 | `corsa` | La colonna si sposta quando lui si muove |
| 14, 16 | `luce` | La colonna cura e ferisce insieme |
| 17 | `orco` | Quattro frecce con lo slot di 8º, copia accanto al bersaglio |
| 18 | `re` | Copia accanto al bersaglio |
| 19, 20 | `signore` | Copia accanto al bersaglio |

`arte/strategie.py` corregge tre disegni: in `orco` le frecce avevano le alette attaccate alla punta, in `signore` la corda dell'arco attraversava l'occhio, in `scambio` l'asta dell'alabarda si scioglieva nel mantello. Gli originali restano intatti.

## Da decidere con il DM

1. Se Guardiani spirituali colpisce chi è già nell'aura quando viene lanciato. Il testo non lo dice.
2. Se scambiarsi con la copia fa «entrare» l'aura nello spazio dei nemici.
3. Se lo scambio vale come movimento per spostare la colonna di Evoca celestiale.

## Fonti

Testi: SRD 5.2.1 in `src/data`. Il Dominio dell'Inganno non è nell'SRD: vale il riassunto in `subclasses.json`, da confrontare con il manuale. Altre: [Spirito celestiale](https://www.aidedd.org/monster/celestial-spirit), [un solo slot per turno](https://www.enworld.org/goto/post?id=9513570), [discussione su Guardiani spirituali](https://www.dndbeyond.com/forums/dungeons-dragons-discussion/rules-game-mechanics/205138-2024-spirit-guardians), [RPGBOT, chierico](https://rpgbot.net/2024-dnd/classes/cleric), [Dungeon Mister, Inganno](https://dungeonmister.com/guides/classes-in-dungeons-dragons/trickery-domain-cleric-dnd-2024/).
