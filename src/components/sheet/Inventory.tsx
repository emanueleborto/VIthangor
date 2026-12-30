import { useStore } from '../../state/store';
import { Icon, type IconName } from '../art/Icon';
import { useMemo, useState } from 'react';
import type { Character, InventoryItem, ItemCategory } from '../../types';
import { CATALOG } from '../../data';
import { derive, lbToKg } from '../../rules/engine';
import { CATEGORY_LABEL, itemFromCatalog } from '../../rules/inventory';
import { uid } from '../../rules/rest';
import { Field, Modal, Panel, RichText } from '../ui';

type SetFn = (fn: (c: Character) => Character) => void;
/** A sinistra ciò che si indossa, a destra lo zaino. */
const SIDES: ItemCategory[][] = [['weapon', 'armor', 'shield', 'magic', 'personal'], ['gear']];
const CATS: ItemCategory[] = ['weapon', 'armor', 'shield', 'gear', 'magic', 'personal'];
const CAT_ICON: Record<ItemCategory, IconName> = { weapon: 'weapon', armor: 'armor', shield: 'shield', gear: 'gear', magic: 'magic', personal: 'personal' };
const COINS: { k: keyof Character['coins']; label: string }[] = [
  { k: 'cp', label: 'Rame (mr)' }, { k: 'sp', label: 'Argento (ma)' }, { k: 'ep', label: 'Electrum (me)' }, { k: 'gp', label: 'Oro (mo)' }, { k: 'pp', label: 'Platino (mp)' },
];
/** Nei dati il peso resta in libbre; a schermo si usano i chilogrammi dell'SRD italiano (2 libbre = 1 kg). */
const kg = (lb: number) => Math.round(lb * 50) / 100;

const blank = (): InventoryItem => ({ uid: uid(), name: '', qty: 1, weightLb: 0, valueGp: 0, category: 'gear', description: '', properties: '', equipped: false });

/** Impugna o riponi: una sola armatura e un solo scudo alla volta. */
export function toggleEquipped(c: Character, id: string): Character {
  const it = c.inventory.find((i) => i.uid === id);
  if (!it) return c;
  return { ...c, inventory: c.inventory.map((i) => {
    if (i.uid === id) return { ...i, equipped: !i.equipped };
    if (!it.equipped && it.armor && i.armor && i.equipped && (it.armor.type === 'shield') === (i.armor.type === 'shield')) return { ...i, equipped: false };
    return i;
  }) };
}

export function InventoryEditor({ c, set }: { c: Character; set: SetFn }) {
  const d = useMemo(() => derive(c), [c]);
  const { toast } = useStore();
  const [edit, setEdit] = useState<InventoryItem | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [catalogOpen, setCatalogOpen] = useState(false);
  const [q, setQ] = useState('');

  const save = (it: InventoryItem) => set((x) => ({ ...x, inventory: isNew ? [...x.inventory, it] : x.inventory.map((i) => (i.uid === it.uid ? it : i)) }));
  const remove = (id: string) => set((x) => ({ ...x, inventory: x.inventory.filter((i) => i.uid !== id) }));
  const toggleEquip = (it: InventoryItem) => set((x) => toggleEquipped(x, it.uid));
  const pct = Math.min(100, (d.carriedLb / d.capacityLb) * 100);

  return (
    <div className="oggetti">
      <Panel title="Peso trasportato" id="oggetti" actions={<>
        <button className="btn small" onClick={() => setCatalogOpen(true)}><Icon name="piu" size={16} />Dal catalogo</button>
        <button className="btn small" onClick={() => { setIsNew(true); setEdit(blank()); }}><Icon name="modifica" size={16} />Oggetto personalizzato</button>
      </>}>
        <div className="carico">
          <span className="mono"><b>{lbToKg(d.carriedLb)}</b> su {lbToKg(d.capacityLb)}</span>
          <div className={`barra ${d.carriedLb > d.capacity.carryLb ? 'oltre' : ''}`} role="img" aria-label={`Carico: ${Math.round(pct)}% della capacità di trasporto`}><div style={{ width: `${pct}%` }} /></div>
        </div>
        <p className="muted" style={{ margin: 0 }}><small>Puoi trasportare Forza × 7,5 kg ({lbToKg(d.capacity.carryLb)}) e trascinare, sollevare o spingere il doppio ({lbToKg(d.capacity.dragLb)}): oltre il primo valore, mentre lo fai, la velocità non supera 1,5 m. Cinquanta monete pesano mezzo chilo.</small></p>
      </Panel>

      <Panel title="Monete" id="monete">
        <div className="monete">
          {COINS.map(({ k, label }) => (
            <label key={k} className={`field moneta m-${k}`}><span>{label}</span><input type="number" min={0} value={c.coins[k]} onChange={(e) => { const v = Math.max(0, Math.floor(Number(e.target.value) || 0)); set((x) => ({ ...x, coins: { ...x.coins, [k]: v } })); }} /></label>
          ))}
        </div>
      </Panel>

      {SIDES.map((side, i) => <div key={i} className="lato">{side.map((cat) => {
        const items = c.inventory.filter((i) => i.category === cat);
        if (!items.length) return null;
        return (
          <Panel key={cat} title={CATEGORY_LABEL[cat]} className="categoria" actions={<span className="misure" aria-hidden="true"><span>N.</span><span>Peso</span><span>Valore</span></span>}>
            <div className="list">
              {items.map((i) => (
                <div key={i.uid} className="li oggetto">
                  {(i.weapon || i.armor || cat === 'magic') ? (
                    <label className="check" title="Equipaggiato"><input type="checkbox" checked={i.equipped} onChange={() => toggleEquip(i)} aria-label={`Equipaggia ${i.name}`} /></label>
                  ) : <span aria-hidden="true" className="punta" />}
                  <div className="grow">
                    <div className="oggetto-nome"><strong>{i.name}</strong>{i.equipped && <em className="on">In uso</em>}{i.homebrew && <em>Homebrew</em>}</div>
                    {i.properties && <small className="muted">{i.properties}</small>}
                    {i.description && <details className="oggetto-testo"><summary>Descrizione</summary><RichText text={i.description} /></details>}
                  </div>
                  <span className="misure mono muted"><span title="Quantità"><span className="sr-only">Quantità </span>{i.qty}</span><span>{lbToKg(i.weightLb * i.qty)}</span><span>{i.valueGp.toLocaleString('it-IT')} mo</span></span>
                  <span className="azioni-riga">
                  <button className="btn ghost small" onClick={() => { setIsNew(false); setEdit({ ...i }); }} aria-label={`Modifica ${i.name}`}><Icon name="modifica" size={16} /></button>
                  <button className="btn ghost small" onClick={() => { remove(i.uid); toast(`${i.name} rimosso dall'inventario.`); }} aria-label={`Rimuovi ${i.name}`}><Icon name="elimina" size={16} /></button>
                  </span>
                </div>
              ))}
            </div>
          </Panel>
        );
      })}</div>)}
      {c.inventory.length === 0 && <div className="alert info">Inventario vuoto. Aggiungi l'equipaggiamento iniziale o un oggetto.</div>}

      <Modal open={!!edit} onClose={() => setEdit(null)} title={isNew ? 'Nuovo oggetto' : 'Modifica oggetto'}
        footer={<><button className="btn" onClick={() => setEdit(null)}>Annulla</button><button className="btn primary" disabled={!edit?.name.trim()} onClick={() => { save(edit!); setEdit(null); }}>Salva</button></>}>
        {edit && (
          <div className="stack">
            <div className="grid g2">
              <Field label="Nome"><input type="text" value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></Field>
              <Field label="Categoria"><select value={edit.category} onChange={(e) => setEdit({ ...edit, category: e.target.value as ItemCategory })}>{CATS.map((k) => <option key={k} value={k}>{CATEGORY_LABEL[k]}</option>)}</select></Field>
              <Field label="Quantità"><input type="number" min={0} value={edit.qty} onChange={(e) => setEdit({ ...edit, qty: Math.max(0, Number(e.target.value) || 0) })} /></Field>
              <Field label="Peso unitario (kg)"><input type="number" min={0} step={0.05} value={kg(edit.weightLb)} onChange={(e) => setEdit({ ...edit, weightLb: Math.max(0, Number(e.target.value) || 0) * 2 })} /></Field>
              <Field label="Valore (mo)"><input type="number" min={0} step={0.01} value={edit.valueGp} onChange={(e) => setEdit({ ...edit, valueGp: Math.max(0, Number(e.target.value) || 0) })} /></Field>
              <Field label="Proprietà"><input type="text" value={edit.properties} onChange={(e) => setEdit({ ...edit, properties: e.target.value })} /></Field>
            </div>
            <Field label="Descrizione"><textarea value={edit.description} onChange={(e) => setEdit({ ...edit, description: e.target.value })} /></Field>
            <div className="row">
              <label className="check"><input type="checkbox" checked={edit.equipped} onChange={(e) => setEdit({ ...edit, equipped: e.target.checked })} /> Equipaggiato</label>
              <label className="check"><input type="checkbox" checked={!!edit.homebrew} onChange={(e) => setEdit({ ...edit, homebrew: e.target.checked })} /> Homebrew</label>
            </div>
          </div>
        )}
      </Modal>

      <Modal open={catalogOpen} onClose={() => setCatalogOpen(false)} title="Catalogo equipaggiamento" wide>
        <input type="text" placeholder="Cerca un oggetto" aria-label="Cerca nel catalogo" value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="list" style={{ marginTop: 10, maxHeight: '60vh', overflow: 'auto' }}>
          {CATALOG.filter((i) => !q || `${i.name.it} ${i.name.en}`.toLowerCase().includes(q.toLowerCase())).map((i) => (
            <div key={i.id} className="li">
              <Icon name={CAT_ICON[i.category as ItemCategory] ?? 'gear'} size={22} />
              <div className="grow"><strong>{i.name.it}</strong> <small className="muted">{i.name.en}</small><div><small>{itemFromCatalog(i.id)?.properties}</small></div></div>
              <span className="mono muted">{lbToKg(i.weightLb)}, {i.costGp.toLocaleString('it-IT')} mo</span>
              <button className="btn small" onClick={() => { const it = itemFromCatalog(i.id); if (it) set((x) => ({ ...x, inventory: [...x.inventory, it] })); }}>Aggiungi</button>
            </div>
          ))}
        </div>
      </Modal>
    </div>
  );
}
