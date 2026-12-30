import { useEffect, useRef, useState } from 'react';
import { DAMAGE_TYPES } from '../../data';
import { fmt, lbToKg } from '../../rules/engine';
import { itemFromCatalog } from '../../rules/inventory';
import type { InventoryItem } from '../../types';
import { OUTLINES } from '../../art/art';
import { Art, InkReveal } from '../../art/Art';
import { announceImpact } from '../../effetti/events';
import { AnimatedHourglass } from '../../effetti/Hourglass';
import { useAction } from '../Actions';
import { InventoryEditor, toggleEquipped } from '../sheet/Inventory';
import { useD20, useDamageRoll } from '../ui';
import { Head, Num, type PageProps } from './parts';

type Piece = 'mazza' | 'scudo';
const PIECES = { mazza: { ref: 'mace', label: 'Mazza', cx: 268, cy: 660, r: 262, out: [640, 760] }, scudo: { ref: 'shield', label: 'Scudo', cx: 985, cy: 405, r: 455, out: [1300, 470] } } as const;
const ring = (cx: number, cy: number, r: number) => `M${cx} ${cy - r}A${r} ${r} 0 1 1 ${cx - .1} ${cy - r}`;

/** La tavola dell'armeria: tocca il disegno o i nomi. I numeri vengono dal motore delle regole. */
function EquipmentHotspots({ c, d, set }: PageProps) {
  const [sel, pick] = useState<Piece>('mazza');
  const roll = useD20(c, d);
  const damage = useDamageRoll();
  const svg = useRef<SVGSVGElement>(null);
  const p = PIECES[sel];
  // Se ce ne sono più d'uno conta quello in uso.
  const own = (ref: string) => c.inventory.filter((i) => i.refId === ref).sort((a, b) => Number(b.equipped) - Number(a.equipped))[0] as InventoryItem | undefined;
  const item = own(p.ref);
  const atk = item && d.attacks.find((a) => a.key === item.uid);
  const strike = () => {
    const r = svg.current?.getBoundingClientRect();
    if (r) announceImpact(r.left + (268 / 1536) * r.width, r.top + (660 / 1024) * r.height);
    if (atk) roll(atk.name, { kind: 'attack', ability: atk.ability, bonus: atk.bonus });
  };
  const add = () => { const it = itemFromCatalog(p.ref); if (it) set((x) => ({ ...x, inventory: [...x.inventory, it] })); };
  return (
    <section className="armeria" id="armeria" aria-label="Armeria">
      <div className="armeria-tavola">
        <InkReveal name="equipment-mace-shield" eager sizes="(max-width: 760px) 120vw, 62vw" alt="Una mazza a punte piramidali davanti a uno scudo rotondo scheggiato">
          <svg ref={svg} viewBox="0 0 1536 1024" className="armeria-svg" aria-hidden="true">
            <g key={sel}>
              <path className="traccia cerchio" pathLength={1} d={ring(p.cx, p.cy, p.r)} />
              <path className="traccia cerchio tenue" pathLength={1} d={ring(p.cx, p.cy, p.r * .62)} style={{ animationDelay: '120ms' }} />
              <path className="traccia cerchio tenue" pathLength={1} d={`M${p.cx - p.r - 40} ${p.cy}H${p.cx + p.r + 40}M${p.cx} ${p.cy - p.r - 40}V${p.cy + p.r + 40}`} style={{ animationDelay: '200ms' }} />
              <path className="traccia rossa forte" pathLength={1} d={OUTLINES[sel]} />
              <path className="traccia rossa collega" pathLength={1} d={sel === 'mazza' ? 'M600 770L720 950H1536' : 'M1240 250H1536'} />
            </g>
            <path className="riflesso" d={OUTLINES.scudo} pathLength={1} data-on={sel === 'scudo'} />
            {(['scudo', 'mazza'] as const).map((k) => <path key={k} className="area" d={OUTLINES[k]} onClick={() => pick(k)} />)}
          </svg>
        </InkReveal>
      </div>
      <div className="armeria-dati">
        <div className="tabs" role="group" aria-label="Scegli l'oggetto">{(Object.keys(PIECES) as Piece[]).map((k) => <button key={k} aria-pressed={sel === k} onClick={() => pick(k)}>{PIECES[k].label}</button>)}</div>
        {item ? (
          <div key={sel} className="scheda-oggetto">
            <h2>{item.name}</h2>
            <p className={`stato-uso ${item.equipped ? 'on' : ''}`}>{item.equipped ? 'In uso' : 'Riposto'}</p>
            {sel === 'mazza' && item.weapon ? (
              <>
                <dl className="cifre">
                  <div><dt>Per colpire</dt><dd>{atk ? <Num v={fmt(atk.bonus)} /> : '—'}</dd></div>
                  <div><dt>Danni</dt><dd>{atk?.damage ?? item.weapon.damage}</dd></div>
                </dl>
                <dl className="righe">
                  <div><dt>Tipo</dt><dd>{DAMAGE_TYPES[item.weapon.damageType]}, arma {item.weapon.type === 'simple' ? 'semplice' : 'da guerra'} da mischia</dd></div>
                  <div><dt>Competenza</dt><dd>{atk ? (atk.proficient ? `Sì, +${d.pb}` : 'No') : d.weaponProfs.join(', ')}</dd></div>
                  <div><dt>Proprietà</dt><dd>{item.properties || '—'}</dd></div>
                  <div><dt>Peso</dt><dd>{lbToKg(item.weightLb)}</dd></div>
                </dl>
                <div className="row"><button className="btn primary" disabled={!atk || !!d.actionsBlocked} onClick={strike}>Attacca</button><button className="btn" disabled={!atk || !!d.actionsBlocked} onClick={() => atk && damage(atk.name, atk.damage, 'danni')}>Tira i danni</button><button className="btn" onClick={() => set((x) => toggleEquipped(x, item.uid))}>{item.equipped ? 'Riponi' : 'Impugna'}</button></div>
              </>
            ) : (
              <>
                <dl className="cifre">
                  <div><dt>Bonus alla CA</dt><dd>+{item.armor?.base ?? 2}</dd></div>
                  <div data-ca><dt>CA adesso</dt><dd><Num v={d.ac} /></dd></div>
                </dl>
                <dl className="righe">
                  <div><dt>Da cosa viene</dt><dd>{d.acNotes.join(', ') || 'Nessuna armatura'}</dd></div>
                  <div><dt>Addestramento</dt><dd>{d.armorTraining.includes('shield') ? 'Sì' : 'No'}</dd></div>
                  <div><dt>Peso</dt><dd>{lbToKg(item.weightLb)}</dd></div>
                </dl>
                <div className="row"><button className="btn primary" onClick={() => set((x) => toggleEquipped(x, item.uid))}>{item.equipped ? 'Riponi lo scudo' : 'Imbraccia lo scudo'}</button></div>
              </>
            )}
          </div>
        ) : <div className="scheda-oggetto"><h2>{p.label}</h2><p>Non è nell'inventario.</p><button className="btn" onClick={add}>Aggiungi dal catalogo</button></div>}
      </div>
    </section>
  );
}

/** Clessidra e tomo: gli oggetti veri dell'inventario, e il riposo che capovolge la sabbia. */
function Relics({ c, d }: PageProps) {
  const act = useAction();
  const rests = c.log.filter((l) => l.type === 'rest' && !l.undone).length;
  const first = useRef(rests);
  const [turn, setTurn] = useState(0);
  useEffect(() => { if (rests > first.current) setTurn((n) => n + 1); first.current = rests; }, [rests]);
  const symbol = c.inventory.find((i) => i.refId?.startsWith('holy-symbol'));
  const book = c.inventory.find((i) => i.refId === 'book');
  const facts = (i: InventoryItem | undefined, none: string) => (i ? <><strong>{i.name}</strong><span>{lbToKg(i.weightLb * i.qty)}, {i.valueGp.toLocaleString('it-IT')} mo</span>{i.description && <p>{i.description.split('. ')[0].replace(/\.$/, '')}.</p>}</> : <><strong>{none}</strong><span>Non è nell'inventario</span></>);
  return (
    <section className="reliquie" id="reliquie" aria-labelledby="rel-t">
      <h2 id="rel-t">Reliquie</h2>
      <div className="rel-tavola">
        <div className="rel-clessidra"><AnimatedHourglass turn={turn} alt="La clessidra d'argento di Vithangor, con la spilla che la ferma al mantello" /></div>
        <div className="rel-tomo"><Art name="tomo" sizes="(max-width: 760px) 80vw, 40vw" alt="Il tomo rilegato in cuoio, chiuso da una fibbia, con un giglio in rilievo" /><Art name="tomo-segnalibro" className="segnalibro" /></div>
        <svg className="rel-linee" viewBox="0 0 1536 1024" aria-hidden="true" preserveAspectRatio="none"><path className="traccia" pathLength={1} d="M355 60H500V-40" /><path className="traccia" pathLength={1} d="M1240 960H1420" /></svg>
      </div>
      <div className="rel-nota rel-a">
        <h3>Clessidra</h3>
        {facts(symbol, 'Simbolo sacro')}
        <dl className="cifre"><div><dt>Dadi Vita</dt><dd><Num v={d.hitDice.total - c.state.hitDiceSpent} /><small>/{d.hitDice.total} d{d.hitDice.die}</small></dd></div></dl>
        <div className="row"><button className="btn primary" disabled={d.dead} onClick={() => act('breve')}>Riposo breve</button><button className="btn" disabled={d.dead} onClick={() => act('lungo')}>Riposo lungo</button></div>
        <p className="muted"><small>Quando il riposo è completato, la clessidra si capovolge.</small></p>
      </div>
      <div className="rel-nota rel-b"><h3>Tomo</h3>{facts(book, 'Libro')}</div>
    </section>
  );
}

export function Inventario(props: PageProps) {
  const { c, d, set } = props;
  return (
    <main className="pagina inventario">
      <Head n="04" title="Inventario"><p className="testata-nota">{lbToKg(d.carriedLb)} trasportati, {c.inventory.length} oggetti, {c.coins.gp} monete d'oro</p></Head>
      <EquipmentHotspots {...props} />
      <Relics {...props} />
      <InventoryEditor c={c} set={set} />
    </main>
  );
}
