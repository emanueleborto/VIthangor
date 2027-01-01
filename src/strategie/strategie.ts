// Le strategie di Vithangor, livello per livello. I numeri vengono dal motore; strategie.test.ts controlla che ogni
// combinazione sia giocabile: magie possedute, slot, un solo slot per turno, un'azione per tipo, una sola concentrazione.
import type { ArtName } from '../art/art';
import { SPELL_BY_ID } from '../data';
import { fmt, spellNumbers, type Derived } from '../rules/engine';
import type { Character } from '../types';

export type Costo = 'Azione' | 'Azione bonus' | 'Reazione' | 'Movimento' | 'Gratis';
export interface Mossa {
  /** «Prima» è fuori dal combattimento; «Poi» vale per ogni turno successivo. */
  turno: 'Prima' | 'Turno 1' | 'Turno 2' | 'Poi' | 'Turno altrui';
  costo: Costo;
  testo: string;
  /** Magie da toccare per leggerle o lanciarle. Con più di una, sono alternative. */
  magie?: string[];
  /** Livello dello slot speso. */
  slot?: number;
  /** Da dove arriva, quando non spende uno slot. */
  via?: 'iniziato' | 'intervento';
  /** Spende un uso di Incanalare divinità. */
  canale?: boolean;
}
export const GRUPPI = { attacco: 'Attacco', controllo: 'Controllo', difesa: 'Difesa e cure', inganno: 'Inganno ed esplorazione' } as const;
export type Gruppo = keyof typeof GRUPPI;
export type Figura = Extract<ArtName, `strat-${string}`>;
/** Che cosa mostra ogni scena. */
export const SCENE: Record<Figura, string> = {
  'strat-benedizione': 'Dalla clessidra di Vithangor partono tre fili di luce, uno per ciascun compagno',
  'strat-parola': 'Vithangor sussurra e una luce raggiunge la compagna caduta',
  'strat-copia': 'Vithangor resta accanto ai compagni benedetti mentre la sua copia corre verso il nemico',
  'strat-comando': 'Nascosto dietro una colonna, Vithangor fa parlare la copia e un cavaliere si prostra',
  'strat-marcia': 'Vithangor avanza con lo scudo e i Guardiani spirituali travolgono due scheletri',
  'strat-scambio': 'Vithangor balza via con i Guardiani intorno e lascia la copia davanti a due soldati',
  'strat-campana': 'Una campana spettrale rintocca sopra uno scheletro, mentre Vithangor lo fissa',
  'strat-schivata': 'Vithangor è chino dietro lo scudo, tra tre lance e due Guardiani',
  'strat-scudo': 'Una cupola di luce ferma le frecce e protegge il filo che lega Vithangor all’arciere celeste',
  'strat-angelo': 'Vithangor in ginocchio davanti a un celestiale ad ali spiegate',
  'strat-drago': 'L’arciere celeste scaglia tre frecce contro un drago in volo',
  'strat-corsa': 'Vithangor corre e la colonna di luce travolge due soldati',
  'strat-luce': 'La colonna di luce guarisce una guerriera e riduce in polvere uno scheletro',
  'strat-orco': 'L’arciere celeste scaglia quattro frecce contro un orco che ha la copia di Vithangor alle spalle',
  'strat-re': 'La copia sfida un re guerriero, mentre Vithangor e l’arciere celeste lo prendono di mira',
  'strat-signore': 'Dietro le rocce, Vithangor osserva un signore oscuro stretto tra la copia e l’arciere celeste',
};

interface Voce {
  id: string; gruppo: Gruppo; nome: string; da: number; a?: number;
  /** Livelli in cui è la prima scelta. */
  migliore?: [number, number];
  quando: string;
  mosse: (x: Contesto) => Mossa[];
  resa: (x: Contesto) => string;
  attento: (x: Contesto) => string;
  /** Punto che il regolamento lascia aperto: va deciso con il DM prima di contarci. */
  dm?: string;
  privilegio?: string;
  /** La scena che mostra questa combinazione a un certo livello; chi può essere la prima scelta ce l'ha sempre. */
  figura?: (l: number) => Figura | undefined;
}
export interface Strategia extends Omit<Voce, 'mosse' | 'resa' | 'attento' | 'figura'> { figura?: Figura; mosse: Mossa[]; resa: string; attento: string; nuova: boolean }

interface Contesto { d: Derived; l: number; cd: number; atk: string; sag: number; danni: (id: string, slot?: number) => string; cura: (id: string, slot?: number) => string; rintocco: string; pfTemp: string; slotMax: number }

function contesto(d: Derived): Contesto {
  const numeri = (id: string, slot?: number) => { const s = SPELL_BY_ID.get(id)!; return spellNumbers(s, slot ?? s.level, d.level, d.mods.wis, d.potentSpellcasting); };
  const danni = (id: string, slot?: number) => (numeri(id, slot).damage[0]?.text ?? '').replace(' +', '+');
  return {
    d, l: d.level, cd: d.spellDc, atk: fmt(d.spellAttack), sag: d.mods.wis, slotMax: d.maxSpellLevel, danni,
    cura: (id, slot) => (numeri(id, slot).healing ?? '').replace(' +', '+'),
    rintocco: danni('toll-the-dead').replace('d8', 'd12'),
    pfTemp: d.potentVitalityTempHp ? ` Se fai danni, dai ${d.potentVitalityTempHp} PF temporanei a te o a un compagno entro 18 m.` : '',
  };
}

/** Media di una formula come «3d8+5». */
export function media(f: string): number {
  const m = /^(\d+)d(\d+)(?:\+(\d+))?$/.exec(f)!;
  return Number(m[1]) * (Number(m[2]) + 1) / 2 + Number(m[3] ?? 0);
}
const circa = (n: number) => n.toLocaleString('it-IT', { maximumFractionDigits: 1 });
/** Spirito celestiale: attacchi pari a metà del livello della magia, 2d6 + 2 + livello ciascuno. */
export const spirito = (slot: number) => ({ attacchi: Math.floor(slot / 2), danni: `2d6+${2 + slot}` });
const slotSpirito = (l: number) => (l >= 17 ? 8 : l >= 11 ? 6 : 5);
const slotGuardiani = (l: number) => Math.min(5, Math.ceil(l / 2));

const trucchetto = (x: Contesto): Mossa => ({ turno: 'Poi', costo: 'Azione', magie: ['toll-the-dead', 'sacred-flame'], testo: `Rintocco dei morti su chi è già ferito (${x.rintocco}), Fiamma sacra su chi è illeso o al riparo (${x.danni('sacred-flame')}).${x.pfTemp}` });

const VOCI: Voce[] = [
  // ——— Attacco
  {
    id: 'benedizione', gruppo: 'attacco', nome: 'Benedici chi colpisce', da: 1, a: 2, migliore: [1, 2], figura: (l) => (l === 1 ? 'strat-benedizione' : 'strat-parola'),
    quando: 'All’inizio di ogni scontro serio.',
    mosse: (x) => [
      { turno: 'Turno 1', costo: 'Azione', magie: ['bless'], slot: 1, testo: 'Benedizione sui tre che tirano di più per colpire, entro 9 m.' },
      trucchetto(x),
      { turno: 'Poi', costo: 'Azione bonus', magie: ['healing-word'], slot: 1, testo: `Parola guaritrice solo se un compagno cade a 0 PF: ${x.cura('healing-word')} da 18 m, e si rialza.` },
    ],
    resa: () => '+1d4, in media +2,5, a ogni attacco e a ogni tiro salvezza di tre creature per un minuto. Nessuna tua magia di 1º livello rende di più in uno scontro lungo.',
    attento: () => 'È concentrazione: resta dietro. Anche Guida e Individuazione del magico sono concentrazione, e lanciarle spegne Benedizione.',
  },
  {
    id: 'due-bocche', gruppo: 'attacco', nome: 'Benedici, poi parla dalla copia', da: 3, a: 4, migliore: [3, 4], figura: (l) => (l === 3 ? 'strat-copia' : 'strat-comando'),
    quando: 'In ogni scontro serio: le due cose non si disturbano.',
    mosse: (x) => [
      { turno: 'Turno 1', costo: 'Azione', magie: ['bless'], slot: 1, testo: 'Benedizione sui tre che tirano di più per colpire.' },
      { turno: 'Turno 1', costo: 'Azione bonus', canale: true, testo: 'Invocare duplicità: la copia nasce entro 9 m, vicino ai nemici. Tu resti dietro.' },
      { turno: 'Poi', costo: 'Azione', magie: ['command', 'toll-the-dead'], testo: `Lancia dal posto della copia: Rintocco dei morti (${x.rintocco} su chi è ferito), oppure Comando se hai ancora slot.` },
      { turno: 'Poi', costo: 'Azione bonus', testo: 'Sposta la copia di 9 m, fino a 36 m da te.' },
    ],
    resa: () => 'Benedizione dura un minuto e la copia pure, ma solo la prima chiede concentrazione. Le tue magie partono dalla copia mentre tu resti fuori portata.',
    attento: () => 'La copia non fa da scudo: un nemico può ignorarla e venire da te. Devi vedere il bersaglio con i tuoi occhi, quindi non mandarla dietro un angolo.',
  },
  {
    id: 'dardo', gruppo: 'attacco', nome: 'Dardo per il compagno', da: 1, a: 13,
    quando: 'Un solo nemico importante, e dopo di te gioca chi colpisce più forte.',
    mosse: (x) => [
      { turno: 'Turno 1', costo: 'Azione', magie: ['guiding-bolt'], slot: 1, testo: `Dardo tracciante: ${x.atk} per colpire, 36 m, ${x.danni('guiding-bolt')} radiosi.` },
      { turno: 'Turno altrui', costo: 'Gratis', testo: 'Il primo attacco contro quel bersaglio, prima della fine del tuo turno successivo, ha vantaggio. Fallo usare al ladro o al paladino.' },
    ],
    resa: (x) => `${circa(media(x.danni('guiding-bolt')))} danni medi se colpisce, più un attacco con vantaggio.${x.l >= 5 ? ' A questo livello usalo solo quando Guardiani spirituali o un’altra magia forte sono già attivi.' : ''}`,
    attento: () => 'È un attacco a distanza: con un nemico entro 1,5 m da te tiri con svantaggio. Il vantaggio vale per un solo attacco, chiunque lo faccia.',
  },
  {
    id: 'guardiani', gruppo: 'attacco', nome: 'I Guardiani in marcia', da: 5, a: 12, migliore: [5, 8],
    figura: (l) => (l === 6 ? 'strat-scambio' : l === 7 ? 'strat-campana' : l === 8 ? 'strat-schivata' : 'strat-marcia'),
    quando: 'Almeno due nemici che puoi raggiungere a piedi.',
    mosse: (x) => {
      const s = slotGuardiani(x.l), swap = x.l >= 6;
      return [
        { turno: 'Turno 1', costo: 'Azione', magie: ['spirit-guardians'], slot: s, testo: 'Guardiani spirituali, prima di muoverti. Indica i compagni da risparmiare.' },
        swap
          ? { turno: 'Turno 1', costo: 'Azione bonus', canale: true, testo: 'Crea la copia oltre la prima linea, entro 9 m, e scambiati di posto: i Guardiani arrivano con te.' }
          : { turno: 'Turno 1', costo: 'Movimento', testo: 'Cammina fino a 9 m: ogni nemico raggiunto dall’aura di 4,5 m tira subito.' },
        { turno: 'Poi', costo: 'Azione', magie: ['toll-the-dead', 'sacred-flame'], testo: `Schivata se sei circondato. Altrimenti Rintocco dei morti (${x.rintocco} su chi è ferito).` },
        swap
          ? { turno: 'Poi', costo: 'Azione bonus', testo: 'Sposta la copia di 9 m e scambiati di nuovo, poi cammina: l’aura investe altri nemici.' }
          : { turno: 'Poi', costo: 'Movimento', testo: 'Resta addosso ai nemici: chi finisce il turno nell’aura tira di nuovo.' },
      ];
    },
    resa: (x) => { const f = x.danni('spirit-guardians', slotGuardiani(x.l)); return `${f} a creatura (media ${circa(media(f))}), metà se supera il TS su Saggezza CD ${x.cd}. Può ripetersi due volte per round: quando la raggiungi nel tuo turno e quando finisce il suo. Chi è dentro si muove a metà velocità.`; },
    attento: (x) => `Sostituisce Benedizione. L’aura parte sempre da te, mai dalla copia, quindi devi stare in mezzo: hai ${x.d.hpMax} PF e CA ${x.d.ac}.`,
    dm: 'Il testo non dice che il lancio colpisca chi è già dentro l’aura: conta sul movimento. Chiedi anche se il teletrasporto vale come far entrare l’aura nello spazio dei nemici.',
  },
  {
    id: 'spirito', gruppo: 'attacco', nome: 'L’arciere di luce', da: 9, migliore: [9, 12],
    // Le frecce disegnate sono quelle vere: tre con lo slot di 6º, quattro con quello di 8º.
    figura: (l) => (l === 9 ? 'strat-scudo' : l === 10 ? 'strat-angelo' : l < 17 ? 'strat-drago' : l === 17 ? 'strat-orco' : l === 18 ? 'strat-re' : 'strat-signore'),
    quando: 'Un nemico grosso, oppure nemici lontani o in volo.',
    mosse: (x) => {
      const s = slotSpirito(x.l), sp = spirito(s);
      return [
        x.l >= 10 && x.l < 11
          ? { turno: 'Turno 1', costo: 'Azione', magie: ['summon-celestial'], via: 'intervento', testo: 'Evoca spirito celestiale, forma del Vendicatore, con Intervento divino: nessuno slot e nessun reliquiario.' }
          : { turno: 'Turno 1', costo: 'Azione', magie: ['summon-celestial'], slot: s, testo: 'Evoca spirito celestiale, forma del Vendicatore. Dura un’ora: se sai che lo scontro arriva, lancialo prima.' },
        ...(x.l >= 17 ? [{ turno: 'Turno 1', costo: 'Azione bonus', canale: true, testo: 'Crea la copia accanto al bersaglio, entro 1,5 m: tu e i tuoi alleati avete vantaggio contro di lui. Vale anche per lo spirito.' } as Mossa] : []),
        { turno: 'Turno 1', costo: 'Gratis', testo: `Lo spirito agisce subito dopo di te: ${sp.attacchi} frecce, ${x.atk} per colpire, ${sp.danni} radiosi ciascuna, fino a 180 m.` },
        trucchetto(x),
      ];
    },
    resa: (x) => { const sp = spirito(slotSpirito(x.l)); return `${circa(sp.attacchi * media(sp.danni))} danni a round se tutte le frecce colpiscono${x.l >= 17 ? ', e con la copia accanto al bersaglio tirano con vantaggio' : ''}. La tua azione resta libera.${x.l >= 17 ? ' Uno slot di 9º non aggiunge frecce: tienilo per Guarigione di massa.' : ''}`; },
    attento: (x) => `Lo spirito ha ${40 + 10 * (slotSpirito(x.l) - 5)} PF: tienilo in volo e lontano. È concentrazione, quindi niente Guardiani insieme.${x.l === 10 ? ' Intervento divino torna solo con un riposo lungo; con uno slot di 5º serve il reliquiario da 500 mo.' : ' Senza Intervento divino serve un reliquiario da 500 mo.'}`,
  },
  {
    id: 'colonna', gruppo: 'attacco', nome: 'La colonna che cammina', da: 13, migliore: [13, 16], figura: (l) => (l % 2 ? 'strat-corsa' : 'strat-luce'),
    quando: 'Nemici ammassati, con compagni feriti nella stessa mischia.',
    mosse: (x) => [
      { turno: 'Turno 1', costo: 'Azione', magie: ['conjure-celestial'], slot: 7, testo: `Evoca celestiale entro 27 m: un cilindro di 3 m di raggio. Per ogni creatura che vedi dentro scegli danno (6d12) o cura (4d12+${x.sag}).` },
      { turno: 'Poi', costo: 'Movimento', testo: 'Quando ti muovi, sposta anche la colonna fino a 9 m e passa su altri nemici.' },
      trucchetto(x),
    ],
    resa: (x) => `6d12 a nemico (media 39), metà se supera il TS su Destrezza CD ${x.cd}; 4d12+${x.sag} di cura ai compagni (media ${26 + x.sag}). Si ripete quando la colonna li raggiunge e quando finiscono il turno dentro. Dura 10 minuti.`,
    attento: () => 'Ogni creatura subisce l’effetto una sola volta per turno. È concentrazione, e hai pochi slot di 7º: non aprirla per due nemici deboli.',
    dm: 'La colonna si sposta «quando ti muovi»: chiedi se basta scambiarti con la copia. Nel dubbio, fai almeno un passo.',
  },
  {
    id: 'sole', gruppo: 'attacco', nome: 'Due soli', da: 18,
    quando: 'Molti nemici, lontani dai tuoi.',
    mosse: (x) => [
      { turno: 'Turno 1', costo: 'Azione', magie: ['conjure-celestial'], slot: 7, testo: 'Evoca celestiale sul gruppo più fitto.' },
      { turno: 'Turno 2', costo: 'Azione', magie: ['sunburst'], slot: 8, testo: 'Esplosione solare: raggio 18 m, 12d6 radiosi, e chi fallisce è accecato fino a un minuto.' },
      ...(x.l >= 20 ? [{ turno: 'Poi', costo: 'Azione', magie: ['fire-storm'], slot: 7, testo: 'Tempesta di fuoco: 7d10, e disponi i cubi in modo da evitare i compagni.' } as Mossa] : []),
    ],
    resa: (x) => `Media 42 danni a creatura, metà se supera il TS su Costituzione CD ${x.cd}. Chi è accecato attacca con svantaggio e viene colpito con vantaggio. Esplosione solare non chiede concentrazione, quindi la colonna resta.`,
    attento: () => 'Esplosione solare colpisce anche i compagni: sono 36 m di diametro. Meglio aprirla al primo turno se i tuoi non sono ancora avanzati.',
  },

  // ——— Controllo
  {
    id: 'comando', gruppo: 'controllo', nome: '«Prostrati»', da: 1, a: 8, figura: (l) => (l >= 3 ? 'strat-comando' : undefined),
    quando: 'Un nemico pericoloso in mischia con almeno due compagni.',
    mosse: (x) => [
      { turno: 'Turno 1', costo: 'Azione', magie: ['command'], slot: x.l >= 5 ? 2 : 1, testo: `Comando, parola «Prostrati»${x.l >= 5 ? ', su due nemici' : ''}: TS su Saggezza CD ${x.cd}, entro 18 m.` },
      { turno: 'Turno altrui', costo: 'Gratis', testo: 'Nel suo turno cade prono e non fa altro. I compagni che giocano dopo, da 1,5 m, lo colpiscono con vantaggio finché non si rialza.' },
    ],
    resa: () => 'Il nemico perde un turno intero e poi spende metà movimento per rialzarsi. Non chiede concentrazione.',
    attento: () => 'Chi attacca un bersaglio prono da più di 1,5 m ha svantaggio: avvisa gli arcieri. Se i tuoi sono arcieri, usa «Fermo».',
  },
  {
    id: 'occhi', gruppo: 'controllo', nome: 'Spegnigli gli occhi', da: 4, a: 8,
    quando: 'La tua concentrazione è già occupata e un nemico fa troppi danni.',
    mosse: (x) => [
      x.l >= 5
        ? { turno: 'Turno 1', costo: 'Azione', magie: ['spirit-guardians'], slot: 3, testo: 'Guardiani spirituali, come sempre.' }
        : { turno: 'Turno 1', costo: 'Azione', magie: ['bless'], slot: 1, testo: 'Benedizione, come sempre.' },
      { turno: 'Turno 2', costo: 'Azione', magie: ['blindness-deafness'], slot: 2, testo: `Cecità sul più pericoloso: TS su Costituzione CD ${x.cd}, entro 36 m.` },
    ],
    resa: () => 'Il bersaglio attacca con svantaggio e tutti lo colpiscono con vantaggio, fino a un minuto. Nessuna concentrazione.',
    attento: () => 'I bruti hanno quasi sempre una buona Costituzione: scegli maghi e arcieri. Ripete il tiro alla fine di ogni suo turno.',
  },
  {
    id: 'trama', gruppo: 'controllo', nome: 'Fermi tutti', da: 5,
    quando: 'Molti nemici vicini tra loro, prima che la mischia si mescoli.',
    mosse: (x) => [
      { turno: 'Turno 1', costo: 'Azione', magie: ['hypnotic-pattern'], slot: 3, testo: `Trama ipnotica: un cubo di 9 m entro 36 m, TS su Saggezza CD ${x.cd}. Lascia fuori i compagni.` },
      { turno: 'Poi', costo: 'Azione', magie: ['toll-the-dead', 'sacred-flame'], testo: `Solo bersagli singoli che hanno resistito: Rintocco dei morti (${x.rintocco} se feriti).${x.pfTemp}` },
    ],
    resa: () => 'Chi fallisce resta incapacitato e fermo fino a un minuto, senza ripetere il tiro. Il gruppo affronta gli altri, poi sveglia i nemici uno alla volta.',
    attento: () => 'Qualsiasi danno sveglia il bersaglio: niente palle di fuoco e niente Guardiani. Non funziona su chi è immune all’affascinato o non vede la trama.',
  },
  {
    id: 'esilio', gruppo: 'controllo', nome: 'Togli il capo dal tavolo', da: 7,
    quando: 'Un solo nemico vale metà dello scontro.',
    mosse: (x) => [
      { turno: 'Turno 1', costo: 'Azione bonus', canale: true, testo: 'Crea la copia verso il capo: Esilio ha solo 9 m di gittata, e si misurano dalla copia.' },
      { turno: 'Turno 1', costo: 'Azione', magie: ['banishment'], slot: 4, testo: `Esilio: TS su Carisma CD ${x.cd}.` },
      ...(x.l >= 19 ? [{ turno: 'Turno 1', costo: 'Gratis', testo: 'Se supera il tiro di poco, Dono del Fato entro 18 m da te: togli 2d4 al risultato.' } as Mossa] : []),
      { turno: 'Poi', costo: 'Azione', magie: ['toll-the-dead', 'sacred-flame'], testo: `Resta al riparo e aiuta a finire gli altri: Rintocco dei morti (${x.rintocco} se feriti).` },
    ],
    resa: () => 'Il capo sparisce fino a un minuto. Aberrazioni, celestiali, elementali, folletti e immondi non tornano, se mantieni la concentrazione per il minuto intero.',
    attento: () => 'Gli altri tornano dov’erano appena perdi la concentrazione. Prima che succeda, circondate quel punto.',
  },
  {
    id: 'scheggia', gruppo: 'controllo', nome: 'Scheggia, poi il colpo grosso', da: 4,
    quando: 'Un nemico con tiri salvezza alti, e un turno da investire.',
    mosse: (x) => [
      { turno: 'Turno 1', costo: 'Azione', magie: ['mind-sliver'], testo: `Scheggia mentale: TS su Intelligenza CD ${x.cd}. Se fallisce, toglie 1d4 al suo prossimo tiro salvezza.` },
      x.l >= 9
        ? { turno: 'Turno 2', costo: 'Azione', magie: ['banishment'], slot: 5, testo: 'Esilio con uno slot di 5º, su due bersagli: solo chi ha la scheggia tira con −1d4.' }
        : x.l >= 7
          ? { turno: 'Turno 2', costo: 'Azione', magie: ['banishment'], slot: 4, testo: 'Esilio, con il bersaglio a −1d4 sul tiro.' }
          : { turno: 'Turno 2', costo: 'Azione', magie: ['blindness-deafness'], slot: 2, testo: 'Cecità, con il bersaglio a −1d4 sul tiro.' },
    ],
    resa: () => 'In media −2,5 al tiro salvezza, cioè circa 12 possibilità su 100 in più. Se dopo di te gioca un compagno incantatore, lascia a lui il bersaglio indebolito: non aspetti un turno.',
    attento: () => 'Il malus vale per il primo tiro salvezza, qualunque sia: un altro effetto può consumarlo. Se lo scontro è già difficile, salta la scheggia e lancia subito la magia forte.',
  },
  {
    id: 'non-morti', gruppo: 'controllo', nome: 'Via i morti', da: 2,
    quando: 'Tre o più non morti entro 9 m da te.',
    mosse: (x) => [
      { turno: 'Turno 1', costo: 'Azione', canale: true, testo: `Scacciare non morti: TS su Saggezza CD ${x.cd}${x.l >= 5 ? `. Chi fallisce subisce anche ${x.sag}d8 radiosi` : ''}.` },
      { turno: 'Poi', costo: 'Azione', magie: ['sacred-flame'], testo: 'Concentrate i colpi su chi ha resistito, uno alla volta.' },
    ],
    resa: (x) => `Chi fallisce è spaventato e incapacitato per un minuto, e scappa.${x.l >= 5 ? ` ${x.sag}d8 sono in media ${circa(x.sag * 4.5)} danni a testa, e non interrompono la fuga.` : ''}`,
    attento: () => 'Ogni altro danno li fa tornare: niente Guardiani spirituali e niente colpi di grazia a chi fugge. Parte da te, non dalla copia, perché non è un incantesimo.',
  },
  {
    id: 'nessuno-esce', gruppo: 'controllo', nome: 'Nessuno se ne va', da: 4, privilegio: 'feat-war-caster',
    quando: 'Un nemico in mischia con te cerca di andarsene.',
    mosse: (x) => [
      { turno: 'Turno altrui', costo: 'Reazione', magie: ['toll-the-dead', 'sacred-flame'], testo: `Con Incantatore da Guerra, l’attacco di opportunità diventa un trucchetto: Rintocco dei morti (${x.rintocco} se ferito) al posto della mazza (${fmt(x.d.attacks[0]?.bonus ?? x.d.mods.str + x.d.pb)} per colpire).` },
    ],
    resa: (x) => `${circa(media(x.rintocco))} danni medi a un bersaglio ferito che fallisce il TS su Saggezza CD ${x.cd}. La mazza ne fa 2 o 3.${x.pfTemp}`,
    attento: () => 'Hai una sola reazione per round: se la usi qui, fino al tuo prossimo turno non hai Scudo.',
  },

  // ——— Difesa e cure
  {
    id: 'scudo', gruppo: 'difesa', nome: 'Scudo al momento giusto', da: 1, figura: (l) => (l >= 9 ? 'strat-scudo' : undefined),
    quando: 'Ti colpiscono, ma di poco.',
    mosse: (x) => [
      { turno: 'Turno altrui', costo: 'Reazione', magie: ['shield'], via: 'iniziato', testo: `Scudo porta la CA da ${x.d.ac} a ${x.d.ac + 5} fino al tuo prossimo turno: annulla i colpi con un totale da ${x.d.ac} a ${x.d.ac + 4}.` },
    ],
    resa: () => 'Il primo lancio del giorno è gratuito, gli altri costano uno slot di 1º. Salva anche la concentrazione, perché eviti il danno.',
    attento: (x) => `Non serve contro i tiri salvezza, né se il totale è ${x.d.ac + 5} o più, né contro un 20 naturale.${x.l < 4 ? ' Ti serve una mano libera: tieni la mazza alla cintura.' : ''}`,
  },
  {
    id: 'in-piedi', gruppo: 'difesa', nome: 'Rialza e continua', da: 1, a: 10, figura: () => 'strat-parola',
    quando: 'Un compagno è a 0 PF.',
    mosse: (x) => [
      { turno: 'Turno 1', costo: 'Azione bonus', magie: ['healing-word'], slot: 1, testo: `Parola guaritrice sul caduto: ${x.cura('healing-word')}, entro 18 m.` },
      x.l >= 2
        ? { turno: 'Turno 1', costo: 'Azione', canale: true, testo: `Scintilla divina su un altro ferito entro 9 m: ${x.l >= 7 ? 2 : 1}d8+${x.sag}. Non è uno slot, quindi puoi fare entrambe.` }
        : { turno: 'Turno 1', costo: 'Azione', magie: ['toll-the-dead', 'sacred-flame'], testo: 'Con l’azione attacca: un trucchetto non spende slot, quindi puoi fare entrambe.' },
    ],
    resa: (x) => `Il compagno torna a giocare il suo turno.${x.l >= 3 ? ' Se i caduti sono due o tre entro 9 m, Aiuto li rialza tutti con un solo slot di 2º.' : ''}`,
    attento: () => 'Non curare chi è ancora in piedi con pochi PF persi: a questi livelli i nemici fanno più danni di quanto tu ne curi. Nello stesso turno non puoi spendere un secondo slot.',
  },
  {
    id: 'guarigione', gruppo: 'difesa', nome: 'La copia che cura', da: 11,
    quando: 'Un compagno sta per cadere lontano da te.',
    mosse: (x) => [
      { turno: 'Turno 1', costo: 'Azione bonus', canale: true, testo: 'Crea la copia verso il ferito, o spostala di 9 m se è già attiva. Deve restare in vista.' },
      x.l >= 17
        ? { turno: 'Turno 1', costo: 'Azione', magie: ['mass-heal', 'heal'], slot: 9, testo: 'Guarigione di massa: 700 PF da dividere tra chi vedi entro 18 m dalla copia. Per uno solo basta Guarigione, 70 PF con uno slot di 6º.' }
        : { turno: 'Turno 1', costo: 'Azione', magie: ['heal'], slot: 6, testo: 'Guarigione: 70 PF a una creatura entro 18 m dalla copia, e toglie cecità, sordità e veleno.' },
      ...(x.l >= 17 ? [{ turno: 'Poi', costo: 'Gratis', testo: `Quando la copia finisce, tu o una creatura entro 1,5 m da lei recuperate altri ${x.l} PF.` } as Mossa] : []),
    ],
    resa: () => 'Cura sicura, senza tiri, in un solo turno. Non tocca la tua concentrazione.',
    attento: (x) => (x.l >= 17 ? 'Slot di 9º ne hai uno solo: usalo quando i feriti gravi sono almeno tre.' : `A questo livello di slot di 6º ne hai ${x.d.slotsMax[5]}: o l’arciere di luce, o questa cura. Decidilo all’inizio dello scontro.`),
  },
  {
    id: 'aura', gruppo: 'difesa', nome: 'Tutti dentro l’aura', da: 15,
    quando: 'Nemici che lanciano magie pesanti, draghi, immondi, non morti.',
    mosse: (x) => [
      { turno: 'Turno 1', costo: 'Azione', magie: ['holy-aura'], slot: 8, testo: 'Aura sacra: 9 m intorno a te. Il gruppo resta dentro.' },
      { ...trucchetto(x), testo: `${trucchetto(x).testo} Tieni Guarigione per le emergenze.` },
    ],
    resa: () => 'Vantaggio a tutti i tiri salvezza dei compagni scelti, svantaggio a chi li attacca. Immondi e non morti che li colpiscono in mischia rischiano la cecità.',
    attento: () => 'Serve un reliquiario da 1.000 mo, che non si consuma. È concentrazione e hai un solo slot di 8º: se il pericolo sono i danni e non le magie, attacca.',
  },
  {
    id: 'preparazione', gruppo: 'difesa', nome: 'Prima di partire', da: 3,
    quando: 'Al mattino, o prima di una porta che non promette bene.',
    mosse: (x) => [
      ...(x.l >= 19 ? [{ turno: 'Prima', costo: 'Azione', magie: ['heroes-feast'], slot: 6, testo: 'Banchetto degli eroi, se il giorno lo merita: 10 minuti per lanciarlo e un’ora a tavola, fino a dodici commensali.' } as Mossa] : []),
      { turno: 'Prima', costo: 'Azione', magie: ['aid'], slot: x.l >= 6 ? 3 : 2, testo: `Aiuto sui tre più esposti: +${x.l >= 6 ? 10 : 5} PF massimi e attuali per 8 ore.` },
      ...(x.l >= 8 ? [{ turno: 'Prima', costo: 'Azione', magie: ['death-ward'], slot: 4, testo: 'Interdizione alla morte su chi cade più spesso, per 8 ore: la prima volta che andrebbe a 0 PF resta a 1.' } as Mossa] : []),
      ...(x.l >= 14 ? [{ turno: 'Prima', costo: 'Azione', magie: ['power-word-fortify'], slot: 7, testo: 'Parola del potere fortificare davanti alla porta del capo: 120 PF temporanei in tutto, cioè 20 a testa in sei.' } as Mossa] : []),
    ],
    resa: (x) => `Niente concentrazione: tutto resta attivo mentre combatti.${x.l >= 19 ? ' Il Banchetto rende immuni a paura e veleno per 24 ore e aggiunge 2d10 PF massimi.' : ''}`,
    attento: (x) => `Sono slot che non avrai in combattimento: spendili solo se ti aspetti uno scontro.${x.l >= 14 ? ' I PF temporanei non si sommano: si tiene il valore più alto.' : ''}${x.l >= 19 ? ' Il Banchetto consuma una ciotola da 1.000 mo.' : ''}`,
  },
  {
    id: 'intervento', gruppo: 'difesa', nome: 'Chiedi a Noxis', da: 10, figura: () => 'strat-angelo',
    quando: 'Una volta al giorno, quando una magia lunga o costosa serve adesso.',
    mosse: (x) => [
      { turno: 'Turno 1', costo: 'Azione', magie: ['raise-dead', 'prayer-of-healing', 'hallow'], via: 'intervento', testo: 'Scegli una magia da chierico fino al 5º livello, anche non preparata. Rianimare morti riporta un compagno senza diamante; Preghiera di guarigione dà un riposo breve e 2d8 PF a cinque creature; Santificare tiene fuori i nemici di un tipo.' },
      ...(x.l >= 20 ? [{ turno: 'Turno 1', costo: 'Gratis', testo: 'Oppure Desiderio. L’uso sicuro è copiare una magia fino all’8º livello, di qualsiasi classe.' } as Mossa] : []),
    ],
    resa: () => 'Magie da 10 minuti, un’ora o 24 ore diventano una sola azione, senza slot e senza componenti materiali.',
    attento: (x) => `Torna solo con un riposo lungo${x.l >= 20 ? '; dopo Desiderio ne servono 2d4' : ''}. Chi torna con Rianimare morti ha 1 PF e −4 ai tiri di d20: non rimandarlo in prima linea.`,
  },

  // ——— Inganno ed esplorazione
  {
    id: 'mezza-verita', gruppo: 'inganno', nome: 'Meglio una mezza verità', da: 1, a: 15,
    quando: 'Devi convincere qualcuno che non ti è ostile.',
    mosse: (x) => {
      const ab = (id: string) => fmt(x.d.skills.find((s) => s.id === id)!.bonus);
      return [
        ...(x.l >= 3 ? [{ turno: 'Prima', costo: 'Azione', magie: ['disguise-self'], slot: 1, testo: `Camuffare se stesso, lontano da occhi: un’ora. Per smascherarti serve un’azione e una prova di Indagare contro CD ${x.cd}.` } as Mossa] : []),
        { turno: 'Prima', costo: 'Azione', magie: ['guidance'], testo: 'Guida su Persuasione, appena prima di entrare: +1d4 per un minuto. Si sente e si vede, quindi non farlo davanti a lui.' },
        { turno: 'Poi', costo: 'Gratis', testo: `Costruisci il discorso su cose vere: Persuasione (${ab('persuasion')}) invece di Inganno (${ab('deception')}). Intuizione (${ab('insight')}) per capire che cosa vuole.` },
      ];
    },
    resa: () => 'Guida aggiunge in media 2,5 alla prova e non costa slot. Il travestimento non richiede concentrazione, quindi le due magie convivono.',
    attento: () => 'Con Carisma 10 non sei ancora il bugiardo che racconti di essere: la competenza in Inganno arriva al 16º livello. Il camuffamento non regge al tatto.',
  },
  {
    id: 'bugiardo', gruppo: 'inganno', nome: 'Il bugiardo, finalmente', da: 16,
    quando: 'Ogni volta che la verità è d’intralcio.',
    mosse: (x) => [
      { turno: 'Prima', costo: 'Azione', magie: ['disguise-self'], slot: 1, testo: `Camuffare se stesso: un’ora, CD ${x.cd} per smascherarti.` },
      { turno: 'Prima', costo: 'Azione', magie: ['guidance'], testo: 'Guida su Inganno, appena prima di entrare.' },
      { turno: 'Poi', costo: 'Gratis', testo: `Menti: Inganno ${fmt(x.d.skills.find((s) => s.id === 'deception')!.bonus)} con maestria, più 1d4.${x.l >= 19 ? ' Se la prova fallisce di poco, Dono del Fato aggiunge 2d4.' : ''}` },
    ],
    resa: (x) => `In media ${circa(10.5 + x.d.skills.find((s) => s.id === 'deception')!.bonus + 2.5)} alla prova.`,
    attento: () => 'Guida va lanciata prima e fuori vista: dura un minuto e si nota.',
  },
  {
    id: 'volto-nuovo', gruppo: 'inganno', nome: 'Non è mai successo', da: 9,
    quando: 'Un testimone ha visto troppo, e siete soli.',
    mosse: (x) => [
      { turno: 'Turno 1', costo: 'Azione', magie: ['modify-memory'], slot: 5, testo: `Modificare memoria entro 9 m: TS su Saggezza CD ${x.cd}.` },
      { turno: 'Poi', costo: 'Gratis', testo: 'Descrivi il nuovo ricordo in una lingua che capisce. Può riguardare un fatto delle ultime 24 ore lungo al massimo 10 minuti.' },
    ],
    resa: () => 'Il ricordo cambia in modo stabile. Serve anche dopo Charme su persone: quando quello finisce, il bersaglio sa di essere stato affascinato, e puoi cancellare proprio quel ricordo.',
    attento: () => 'Se lo state combattendo ha vantaggio al tiro. Un danno o un’altra magia su di lui interrompono tutto, quindi nessuno lo tocchi.',
  },
  {
    id: 'ombre', gruppo: 'inganno', nome: 'Nessuno in vista', da: 3,
    quando: 'Il gruppo deve passare senza essere visto, o attaccare per primo.',
    mosse: (x) => [
      { turno: 'Prima', costo: 'Azione', testo: 'Benedizione dell’ingannatore sul più rumoroso: vantaggio a Furtività fino al riposo lungo. Non costa nulla, tienila sempre attiva.' },
      { turno: 'Prima', costo: 'Azione', magie: ['pass-without-trace'], slot: 2, testo: `Passare senza tracce: +10 a Furtività per chi scegli entro 9 m, fino a un’ora. La tua sale a ${fmt(x.d.skills.find((s) => s.id === 'stealth')!.bonus + 10)}.` },
    ],
    resa: () => 'Con +10 anche chi porta l’armatura pesante può farcela. I nemici colti di sorpresa tirano l’iniziativa con svantaggio.',
    attento: () => 'È concentrazione: Guida e Invisibilità la spengono. Restate entro 9 m da te.',
  },
  {
    id: 'via-uscita', gruppo: 'inganno', nome: 'L’uscita è già pronta', da: 6, figura: () => 'strat-scambio',
    quando: 'Sei circondato, o sai che lo sarai.',
    mosse: (x) => [
      { turno: 'Turno 1', costo: 'Azione bonus', canale: true, testo: 'Crea la copia dove vorresti essere, entro 9 m. Se sei già nei guai, scambiati subito.' },
      { turno: 'Poi', costo: 'Azione bonus', testo: 'Altrimenti lasciala indietro: quando la muovi puoi scambiarti con lei, anche se è a 36 m da te.' },
      ...(x.l >= 7 ? [{ turno: 'Poi', costo: 'Azione', magie: ['dimension-door'], slot: 4, testo: 'Se non basta, Porta dimensionale: 150 m, con un compagno entro 1,5 m da te.' } as Mossa] : []),
    ],
    resa: () => 'Il teletrasporto non provoca attacchi di opportunità e ti lascia l’azione. Una copia già attiva non spende altri usi.',
    attento: () => 'Serve un’azione bonus: nello stesso turno niente Parola guaritrice. Se sei incapacitato la copia sparisce.',
  },
];

const valida = (v: Voce, l: number) => l >= v.da && l <= (v.a ?? 20);

/** Le strategie valide a un livello: prima la migliore, poi le altre nell'ordine dei gruppi. */
export function strategie(d: Derived): Strategia[] {
  const x = contesto(d);
  const best = (v: Voce) => !!v.migliore && x.l >= v.migliore[0] && x.l <= v.migliore[1];
  // Dal 17º l'arciere torna davanti, perché la copia dà vantaggio anche a lui.
  const prima = VOCI.find((v) => (x.l >= 17 ? v.id === 'spirito' : best(v)))!;
  return [prima, ...VOCI.filter((v) => v !== prima && valida(v, x.l))].map((v) => ({
    ...v, nome: v.id === 'spirito' && x.l >= 17 ? 'L’arciere e la copia' : v.nome, figura: v.figura?.(x.l),
    mosse: v.mosse(x), resa: v.resa(x), attento: v.attento(x), nuova: v.da === x.l,
  }));
}

/** Le regole che decidono se una combinazione funziona, solo quelle che servono a questo livello. */
export function daSapere(d: Derived): { titolo: string; testo: string }[] {
  const l = d.level;
  const conc = l >= 17 ? 'Evoca spirito celestiale o Evoca celestiale; Aura sacra contro i maghi' : l >= 13 ? 'Evoca celestiale; Aura sacra contro i maghi dal 15º' : l >= 9 ? 'Evoca spirito celestiale contro uno, Guardiani spirituali contro molti' : l >= 5 ? 'Guardiani spirituali in mischia, Trama ipnotica da lontano' : 'Benedizione';
  return [
    { titolo: 'Uno slot per turno', testo: `Nel tuo turno puoi spendere un solo slot. Parola guaritrice va d’accordo con un trucchetto, non con Benedizione. Non contano il lancio gratuito di Scudo${l >= 2 ? ', Incanalare divinità' : ''}${l >= 10 ? ', Intervento divino' : ''}.` },
    { titolo: 'Una concentrazione', testo: `A questo livello tieni: ${conc}. Quando subisci danni tiri Costituzione con ${fmt(d.saves.con.bonus)}${l >= 4 ? ' e vantaggio' : ''}, contro CD 10, o metà del danno se è di più.` },
    ...(l < 4 ? [{ titolo: 'Mazza alla cintura', testo: 'Scudo, Fiamma sacra, Rintocco dei morti e Dardo tracciante vogliono una mano libera, e con lo scudo al braccio te ne resta una. Tieni la mazza alla cintura fino al 4º livello: i tuoi trucchetti colpiscono meglio.' }] : []),
    ...(l >= 3 ? [{ titolo: 'La copia e il vantaggio', testo: l >= 17 ? 'Tutti hanno vantaggio contro chi è entro 1,5 m dalla copia, anche da lontano. Il bersaglio non deve avere te accanto.' : 'Hai vantaggio solo se tu e la copia siete entrambi entro 1,5 m dal nemico, e lui la vede. Un attacco a distanza in mischia ha svantaggio, quindi le due cose si annullano: fino al 17º usa la copia per lanciare, non per colpire.' }] : []),
  ];
}

/** Che cosa manca adesso per giocarla; vuoto se è pronta. */
export function manca(s: Strategia, c: Character, d: Derived): string[] {
  const out: string[] = [];
  const mie = new Set([...c.cantrips, ...c.prepared, ...d.alwaysPrepared.map((a) => a.id), ...d.magicInitiate.flatMap((m) => [...m.cantrips, ...(m.spell ? [m.spell] : [])])]);
  const liberi = d.slotsMax.map((n, i) => Math.max(0, n - (c.state.slotsExpended[i] ?? 0)));
  const resta = (k: string) => { const r = d.resources.find((q) => q.key === k); return r ? r.max - r.used : 0; };
  const spendi = (slot: number) => { const i = liberi.findIndex((n, j) => j >= slot - 1 && n > 0); if (i < 0) return false; liberi[i] -= 1; return true; };
  if (d.actionsBlocked) out.push(d.actionsBlocked.replace(/\.$/, '').toLowerCase());
  if (s.privilegio && !d.features.some((f) => f.id === s.privilegio)) out.push('il talento richiesto');
  for (const m of s.mosse) {
    const ids = m.magie ?? [];
    if (m.via !== 'intervento' && ids.length && !ids.some((id) => mie.has(id))) out.push(`${SPELL_BY_ID.get(ids[0])!.name.it} da preparare`);
    if (m.slot && !spendi(m.slot)) out.push(`uno slot di ${m.slot}º`);
    if (m.via === 'iniziato' && !d.magicInitiate.some((q) => ids.includes(q.spell ?? '') && !q.freeUsed) && !spendi(1)) out.push('uno slot di 1º');
    if (m.via === 'intervento' && (resta('divineIntervention') < 1 || c.state.diLockRests > 0)) out.push('Intervento divino');
  }
  // Con la copia già attiva si sposta soltanto: nessun altro uso.
  const canali = s.mosse.filter((m) => m.canale && !(c.state.duplicateActive && m.costo === 'Azione bonus')).length;
  if (canali > resta('channelDivinity')) out.push('un uso di Incanalare divinità');
  return [...new Set(out)];
}
