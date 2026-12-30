import { useState } from 'react';
import type { Character, SpellData } from '../../types';
import { SCHOOLS, SPELL_BY_ID, abilityName } from '../../data';
import { fmt, spellNumbers, type Derived, type DerivedMi } from '../../rules/engine';
import { miHasSelections, miInstances, miLabel, setMiChoice } from '../../rules/magicInitiate';
import { withLog } from '../../rules/rest';
import { MagicInitiateWizard } from '../spells/MagicInitiate';
import { potentVitality } from '../../rules/combat';
import { TempHpChoice } from './dialogs';
import { castOptions, castSpell } from '../../rules/spells';
import { useStore } from '../../state/store';
import { Modal, Panel } from '../ui';
import { SpellDetail, SpellMarks } from '../shared';
import type { SetFn } from './types';
import { SpellMotif } from '../../effetti/SpellMotif';

export function CastDialog({ s, c, d, set, onClose, miKey, onCast }: { onCast?: () => void; s: SpellData; c: Character; d: Derived; set: SetFn; onClose: () => void; miKey?: string }) {
  const { toast } = useStore();
  const ctx = miKey ? { mi: miKey } : {};
  const mi = miKey ? d.magicInitiate.find((m) => m.key === miKey) : undefined;
  const known = mi || c.cantrips.includes(s.id) || c.prepared.includes(s.id) || d.alwaysPrepared.some(a=>a.id===s.id);
  const opts = castOptions(s, c, d, ctx).filter(o=>known || o.mode.kind==='di');
  const [sel, setSel] = useState(() => Math.max(0, opts.findIndex((o) => o.available)));
  const [vitality, setVitality] = useState(false);
  const [ally, setAlly] = useState('');
  const [tempChoice, setTempChoice] = useState<number | null>(null);
  const chosen = opts[sel];
  const slotLevel = chosen?.mode.kind === 'slot' ? chosen.mode.level : s.level;
  const offersVitality = !mi && potentVitality(c, d, s, { target: 'ally' }).kind !== 'none';
  const cast = () => {
    if (!chosen?.available) return;
    const next = castSpell(c, d, s, chosen.mode, ctx);
    if (!next) { toast(d.canCast.reason ?? 'Non puoi lanciarlo: non ti restano slot o usi adatti. Si recuperano con il riposo.', 'bad'); return; }
    set(() => next);
    onCast?.();
    toast(`Hai lanciato ${s.name.it}${chosen.mode.kind === 'slot' ? `: slot di ${chosen.mode.level}º livello usato` : chosen.mode.kind === 'mi' ? ': lancio gratuito usato' : ''}.`, 'good');
    // Incantesimi potenti migliorati (14º): dopo un trucchetto da chierico che infligge danni
    if (offersVitality) { setVitality(true); return; }
    onClose();
  };
  if (tempChoice != null) return <TempHpChoice c={c} amount={tempChoice} set={set} onClose={onClose} />;
  if (vitality) {
    return (
      <Modal open onClose={onClose} title="Incantesimi potenti"
        footer={<>
          <button className="btn" onClick={onClose}>Nessuno</button>
          <button className="btn" disabled={!ally.trim()} onClick={() => { const r = potentVitality(c, d, s, { target: 'ally', allyName: ally }); if (r.kind === 'logged') set((x) => ({ ...x, log: r.next.log })); toast(`${d.potentVitalityTempHp} PF temporanei a ${ally}.`, 'good'); onClose(); }}>A {ally.trim() || 'un alleato'}</button>
          <button className="btn primary" onClick={() => { set((x) => { const r = potentVitality(x, d, s, { target: 'self' }); if (r.kind === 'choice') { setTempChoice(r.offered); return x; } return r.kind === 'applied' ? r.next : x; }); }}>A me</button>
        </>}>
        <p>Se {s.name.it} ha inflitto danni a una creatura, puoi dare {d.potentVitalityTempHp} PF temporanei a te o a una creatura entro 18 metri.</p>
        <label className="field"><span>Nome dell'alleato (se li dai a un'altra creatura)</span><input type="text" value={ally} onChange={(e) => setAlly(e.target.value)} /></label>
      </Modal>
    );
  }
  return (
    <Modal open onClose={onClose} title={<h2 style={{ margin: 0 }}>Lancia {s.name.it}{mi ? <small className="muted"> ({mi.label})</small> : null}</h2>} wide
      footer={<><button className="btn" onClick={onClose}>Annulla</button><button className="btn primary cast" disabled={!chosen?.available} onClick={cast}>Lancia {s.name.it}</button></>}>
      {!d.canCast.ok && <div className="alert err" style={{ marginBottom: 'var(--s3)' }}>{d.canCast.reason}</div>}
      {s.concentration && c.state.concentration && <div className="alert warn" style={{ marginBottom: 'var(--s3)' }}>Mantieni già la concentrazione su {c.state.concentration.name}: lanciando questo incantesimo la perdi.</div>}
      {d.canCast.ok && s.level > 0 && opts.every((o) => !o.available) && <div className="alert err" style={{ marginBottom: 'var(--s3)' }}>Non ti restano slot adatti. Si recuperano con il riposo lungo.</div>}
      <div className="cast-testa"><SpellMotif s={s} /></div>
      <h3>Come lo lanci</h3>
      <div className="list">
        {opts.map((o, i) => (
          <label key={i} className="li" style={{ cursor: o.available ? 'pointer' : 'not-allowed', opacity: o.available ? 1 : 0.6 }}>
            <input type="radio" name="castmode" checked={sel === i} disabled={!o.available} onChange={() => setSel(i)} />
            <span className="grow">{o.label}</span>{o.note && <small className="muted">{o.note}</small>}
          </label>
        ))}
      </div>
      <hr className="divider" />
      <SpellDetail s={s} d={d} slotLevel={slotLevel} c={c} set={set} mi={mi} />
      <p className="muted" style={{ marginTop: 'var(--s2)' }}><small>Gli effetti sugli altri non vengono applicati in automatico: il lancio viene registrato e i valori servono a te e al DM.</small></p>
    </Modal>
  );
}

/** Sezione di un Iniziato alla Magia: separata dal Chierico, con la propria CD e il lancio gratuito. */
export function MagicInitiatePanel({ m, c, d, set, onCast }: { m: DerivedMi; c: Character; d: Derived; set: SetFn; onCast: (s: SpellData) => void }) {
  const ids = [...m.cantrips, ...(m.spell ? [m.spell] : [])];
  const spells = ids.map((id) => SPELL_BY_ID.get(id)).filter((x): x is SpellData => !!x);
  const toggleFree = () => set((x) => withLog({ ...x, state: { ...x.state, resources: { ...x.state.resources, [m.resourceKey]: m.freeUsed ? 0 : 1 } } },
    { type: 'resource', text: `${m.label}: lancio gratuito ${m.freeUsed ? 'segnato come disponibile' : 'segnato come usato'}.` }));
  return (
    <Panel className="mi-panel" title={m.label}
      actions={<MagicInitiateEdit c={c} set={set} instKey={m.key} />}>
      <div className="grid g3">
        <div className="stat"><span className="lbl">{abilityName(m.ability)}</span><span className="val">{fmt(m.mod)}</span></div>
        <div className="stat"><span className="lbl">CD tiro salvezza</span><span className="val">{m.dc}</span></div>
        <div className="stat"><span className="lbl">Attacco</span><span className="val">{fmt(m.attack)}</span></div>
      </div>
      {m.spell && (
        <button className={`free-cast ${m.freeUsed ? 'used' : 'ready'}`} onClick={toggleFree} aria-pressed={m.freeUsed}
          title="Tocca per correggere a mano. Si ripristina da solo con il riposo lungo.">
          <span className="free-dot" aria-hidden="true" />
          <span><strong>Lancio gratuito di {SPELL_BY_ID.get(m.spell)?.name.it ?? m.spell}</strong><br />
            <small>{m.freeUsed ? 'Usato: torna disponibile con un riposo lungo' : 'Disponibile: 1 lancio senza slot per riposo lungo'}</small></span>
        </button>
      )}
      {spells.length === 0 && <div className="alert warn" style={{ marginTop: 10 }}>Talento non ancora configurato: usa «Configura» per scegliere lista, trucchetti e incantesimo.</div>}
      <div className="list" style={{ marginTop: 10 }}>
        {spells.map((s) => {
          const n = spellNumbers(s, s.level, d.level, m.mod, false);
          return (
            <div key={s.id} className="spell-row" onClick={() => onCast(s)}>
              <SchoolMark s={s} />
              <button type="button" className="spell-open" onClick={(e) => { e.stopPropagation(); onCast(s); }}>
                <span className="magia-nome"><strong>{s.name.it}</strong><SpellMarks s={s} /><em>{s.level === 0 ? 'Trucchetto' : 'Sempre preparato'}</em></span>
                <SpellFacts s={s} n={n} dc={m.dc} atk={m.attack} />
              </button>
              <button className="btn small cast" onClick={(e) => { e.stopPropagation(); onCast(s); }}>Lancia<span className="sr-only"> {s.name.it}</span></button>
            </div>
          );
        })}
      </div>
    </Panel>
  );
}

function MagicInitiateEdit({ c, set, instKey }: { c: Character; set: SetFn; instKey: string }) {
  const [open, setOpen] = useState(false);
  const { toast } = useStore();
  const inst = miInstances(c).find((i) => i.key === instKey);
  if (!inst) return null;
  return (
    <>
      <button className="btn small" onClick={() => setOpen(true)}>{miHasSelections(inst.choice) ? 'Modifica' : 'Configura'}</button>
      {open && <MagicInitiateWizard c={c} inst={inst} onClose={() => setOpen(false)} onConfirm={(choice) => { set((x) => setMiChoice(x, instKey, choice)); setOpen(false); toast(`${miLabel(choice.list)} configurato.`, 'good'); }} />}
    </>
  );
}

/** Le informazioni che servono al tavolo, sempre nella stessa colonna: tempo, gittata, durata, tiro, effetto. */
const breve = (t: string) => t.replace(/ metri\b/, ' m').replace(/ minut[oi]\b/, ' min').replace(/^Concentrazione, f/, 'F');
export function SpellFacts({ s, n, dc, atk }: { s: SpellData; n: ReturnType<typeof spellNumbers>; dc: number; atk: number }) {
  const v = [
    breve(s.castingTime.it.split(',')[0]), breve(s.range.it), breve(s.duration.it),
    s.saves.length > 0 ? `TS CD ${dc}` : s.attack ? `Attacco ${fmt(atk)}` : '',
    n.damage.length > 0 ? n.damage.map((x) => x.text).join(' + ') : n.healing ? `Cura ${n.healing}` : '',
  ];
  return <span className="fatti">{v.map((x, i) => <span key={i}>{x} </span>)}</span>;
}

/** Il segno della scuola, con il livello inciso sotto. */
export function SchoolMark({ s }: { s: SpellData }) {
  return <span className={`grado ${s.concentration ? 'conc' : ''}`} title={SCHOOLS[s.school]} aria-hidden="true">{s.level === 0 ? 'T' : s.level}</span>;
}

