import { useMemo, useState } from 'react';
import type { Character, SpellData } from '../../types';
import { SCHOOLS, SPELLS, SPELL_BY_ID, abilityName } from '../../data';
import { fmt, spellNumbers, type Derived, type DerivedMi } from '../../rules/engine';
import { miHasSelections, miInstances, miLabel, setMiChoice } from '../../rules/magicInitiate';
import { withLog } from '../../rules/rest';
import { MagicInitiateWizard } from '../spells/MagicInitiate';
import { potentVitality } from '../../rules/combat';
import { TempHpChoice } from './Sheet';
import { castOptions, castSpell } from '../../rules/spells';
import { useStore } from '../../state/store';
import { Modal, Panel, Voci } from '../ui';
import { levelLabel, SpellDetail, SpellTags } from '../shared';
import { SpellPreparation } from '../spells/SpellPreparation';
import { SlotBoard, SlotPips } from './actions';
import { Icon } from '../art/Icon';
import { hasIcon } from '../art/icons';
import type { SetFn, TabProps } from './Sheet';

export function CastDialog({ s, c, d, set, onClose, miKey }: { s: SpellData; c: Character; d: Derived; set: SetFn; onClose: () => void; miKey?: string }) {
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
    <Modal open onClose={onClose} title={<h2 style={{ margin: 0 }}>Lancia {s.name.it}{mi ? <small className="muted"> ({mi.label})</small> : null}</h2>} wide art="amuleto"
      footer={<><button className="btn" onClick={onClose}>Annulla</button><button className="btn primary cast" disabled={!chosen?.available} onClick={cast}>Lancia {s.name.it}</button></>}>
      {!d.canCast.ok && <div className="alert err" style={{ marginBottom: 'var(--s3)' }}>{d.canCast.reason}</div>}
      {s.concentration && c.state.concentration && <div className="alert warn" style={{ marginBottom: 'var(--s3)' }}>Mantieni già la concentrazione su {c.state.concentration.name}: lanciando questo incantesimo la perdi.</div>}
      {d.canCast.ok && s.level > 0 && opts.every((o) => !o.available) && <div className="alert err" style={{ marginBottom: 'var(--s3)' }}>Non ti restano slot adatti. Si recuperano con il riposo lungo.</div>}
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
function MagicInitiatePanel({ m, c, d, set, onCast }: { m: DerivedMi; c: Character; d: Derived; set: SetFn; onCast: (s: SpellData) => void }) {
  const ids = [...m.cantrips, ...(m.spell ? [m.spell] : [])];
  const spells = ids.map((id) => SPELL_BY_ID.get(id)).filter((x): x is SpellData => !!x);
  const toggleFree = () => set((x) => withLog({ ...x, state: { ...x.state, resources: { ...x.state.resources, [m.resourceKey]: m.freeUsed ? 0 : 1 } } },
    { type: 'resource', text: `${m.label}: lancio gratuito ${m.freeUsed ? 'segnato come disponibile' : 'segnato come usato'}.` }));
  return (
    <Panel className="mi-panel" icon="magia" title={m.label}
      actions={<MagicInitiateEdit c={c} set={set} instKey={m.key} />}>
      <div className="grid g3">
        <div className="stat"><Icon name="magia" size={20} /><span className="lbl">{abilityName(m.ability)}</span><span className="val">{fmt(m.mod)}</span></div>
        <div className="stat"><Icon name="cd" size={20} /><span className="lbl">CD tiro salvezza</span><span className="val">{m.dc}</span></div>
        <div className="stat"><Icon name="attacco" size={20} /><span className="lbl">Attacco</span><span className="val">{fmt(m.attack)}</span></div>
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
                <span className="row" style={{ gap: 6 }}><strong>{s.name.it}</strong><SpellTags s={s} /><span className="badge mi">{s.level === 0 ? 'Trucchetto, senza slot' : 'Sempre preparato'}</span></span>
                <Voci v={spellFacts(s, n, m.dc, m.attack)} />
              </button>
              <button className="btn primary small cast" onClick={(e) => { e.stopPropagation(); onCast(s); }}>Lancia<span className="sr-only"> {s.name.it}</span></button>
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

/** Le informazioni che servono al tavolo, in una riga: tempo, gittata, durata, tiro e dadi. */
const spellFacts = (s: SpellData, n: ReturnType<typeof spellNumbers>, dc: number, atk: number) => [
  s.castingTime.it, s.range.it, s.duration.it,
  s.saves.length > 0 && `TS CD ${dc}`, s.attack && `Attacco ${fmt(atk)}`,
  n.damage.length > 0 && n.damage.map((x) => x.text).join(' + '), n.healing && `Cura ${n.healing}`,
];

/** Il segno della scuola, con il livello inciso sotto. */
function SchoolMark({ s }: { s: SpellData }) {
  return <span className="scuola" title={SCHOOLS[s.school]}>{hasIcon(s.school) && <Icon name={s.school} size={24} />}<small>{s.level === 0 ? 'T' : `${s.level}º`}</small></span>;
}

export function SpellsTab({ c, d, set }: TabProps) {
  const [mode, setMode] = useState<'mine' | 'all'>('mine');
  const [q, setQ] = useState('');
  const [lvl, setLvl] = useState('all');
  const [school, setSchool] = useState('all');
  const [conc, setConc] = useState('all');
  const [rit, setRit] = useState(false);
  const [time, setTime] = useState('all');
  const [view, setView] = useState<SpellData | null>(null);
  const [cast, setCast] = useState<{ s: SpellData; mi?: string } | null>(null);
  const [prep, setPrep] = useState(false);

  const always = useMemo(() => new Map(d.alwaysPrepared.map((a) => [a.id, a.source])), [d]);
  const find = (id: string) => SPELL_BY_ID.get(id) ?? c.customSpells.find((s) => s.id === id);
  const mine = useMemo(() => {
    const m = new Map<string, { s: SpellData; tag: string }>();
    c.cantrips.forEach((id) => { const s = find(id); if (s) m.set(id, { s, tag: 'Conosciuto' }); });
    c.prepared.forEach((id) => { const s = find(id); if (s) m.set(id, { s, tag: 'Preparato' }); });
    d.alwaysPrepared.forEach((a) => { const s = find(a.id); if (s) m.set(a.id, { s, tag: `${a.source}, sempre preparato` }); });
    return m;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [c, d]);
  const pool: SpellData[] = mode === 'mine' ? [...mine.values()].map((x) => x.s) : [...SPELLS.filter((s) => s.classes.includes('cleric') || always.has(s.id)), ...c.customSpells];
  const timeOk = (s: SpellData) => time === 'all' || (time === 'action' && s.castingTime.it === 'Azione') || (time === 'bonus' && s.castingTime.it === 'Azione bonus') || (time === 'long' && /minut|ora|ore/.test(s.castingTime.it));
  const list = pool.filter((s) =>
    (!q || `${s.name.it} ${s.name.en}`.toLowerCase().includes(q.toLowerCase())) && (lvl === 'all' || s.level === Number(lvl)) && (school === 'all' || s.school === school)
    && (conc === 'all' || (conc === 'yes') === s.concentration) && (!rit || s.ritual) && timeOk(s));

  return (
    <div className="stack">
      <Panel title="Incantesimi del chierico" icon="classe" actions={<button className="btn small" onClick={() => setPrep(true)}>Prepara incantesimi</button>}>
        <div className="grid g3">
          <div className="stat"><Icon name="saggezza" size={20} /><span className="lbl">Saggezza</span><span className="val">{fmt(d.mods.wis)}</span></div>
          <div className="stat"><Icon name="cd" size={20} /><span className="lbl">CD tiro salvezza</span><span className="val">{d.spellDc}</span></div>
          <div className="stat"><Icon name="attacco" size={20} /><span className="lbl">Attacco</span><span className="val">{fmt(d.spellAttack)}</span></div>
        </div>
        <div style={{ marginTop: 'var(--s4)' }}><SlotBoard c={c} d={d} set={set} /></div>
        <p style={{ marginTop: 'var(--s3)', marginBottom: 0 }}><small className="muted">Preparati {c.prepared.length} su {d.preparedMax}, trucchetti {c.cantrips.length} su {d.cantripsMax}. Gli slot si recuperano con un riposo lungo.</small></p>
      </Panel>

      {d.magicInitiate.map((m) => <MagicInitiatePanel key={m.key} m={m} c={c} d={d} set={set} onCast={(sp) => setCast({ s: sp, mi: m.key })} />)}

      <Panel>
        <div className="row">
          <div className="seg"><button className={mode === 'mine' ? 'on' : ''} onClick={() => setMode('mine')}>Preparati e conosciuti</button><button className={mode === 'all' ? 'on' : ''} onClick={() => setMode('all')}>Tutti i disponibili</button></div>
          <input type="text" placeholder="Cerca per nome" aria-label="Cerca un incantesimo" value={q} onChange={(e) => setQ(e.target.value)} style={{ maxWidth: 220 }} />
          <select aria-label="Filtra per livello" value={lvl} onChange={(e) => setLvl(e.target.value)} style={{ width: 'auto' }}><option value="all">Livello: tutti</option>{Array.from({ length: 10 }, (_, i) => <option key={i} value={i}>{levelLabel(i)}</option>)}</select>
          <select aria-label="Filtra per scuola" value={school} onChange={(e) => setSchool(e.target.value)} style={{ width: 'auto' }}><option value="all">Scuola: tutte</option>{Object.entries(SCHOOLS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
          <select aria-label="Filtra per concentrazione" value={conc} onChange={(e) => setConc(e.target.value)} style={{ width: 'auto' }}><option value="all">Concentrazione: tutti</option><option value="yes">Solo concentrazione</option><option value="no">Senza concentrazione</option></select>
          <select aria-label="Filtra per tempo di lancio" value={time} onChange={(e) => setTime(e.target.value)} style={{ width: 'auto' }}><option value="all">Tempo: tutti</option><option value="action">Azione</option><option value="bonus">Azione bonus</option><option value="long">1 minuto o più</option></select>
          <label className="check"><input type="checkbox" checked={rit} onChange={(e) => setRit(e.target.checked)} /> Rituali</label>
        </div>
        {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((l) => {
          const items = list.filter((s) => s.level === l).sort((a, b) => a.name.it.localeCompare(b.name.it));
          if (!items.length) return null;
          return (
            <div key={l}>
              <div className="lvl-head"><h3>{l === 0 ? 'Trucchetti' : levelLabel(l)}</h3>{l > 0 && d.slotsMax[l - 1] ? <SlotPips c={c} d={d} set={set} level={l} /> : l > 0 ? <span className="badge">nessuno slot</span> : null}</div>
              <div className="list">
                {items.map((s) => {
                  const own = mine.get(s.id);
                  const n = spellNumbers(s, s.level, d.level, d.mods.wis, d.potentSpellcasting);
                  return (
                    <div key={s.id} className="spell-row" onClick={() => setView(s)}>
                      <SchoolMark s={s} />
                      <button type="button" className="spell-open" onClick={(e) => { e.stopPropagation(); setView(s); }}>
                        <span className="row" style={{ gap: 6 }}><strong>{s.name.it}</strong><SpellTags s={s} />{own ? <span className="badge ok">{own.tag}</span> : <span className="badge">Non preparato</span>}</span>
                        <Voci v={spellFacts(s, n, d.spellDc, d.spellAttack)} />
                      </button>
                      {!own && d.level>=10 && castOptions(s,c,d).some(o=>o.mode.kind==='di' && o.available) &&
                        <button className="btn small" onClick={e=>{e.stopPropagation();setCast({s});}}>Intervento divino</button>}
                      {own && <button className="btn primary small cast" onClick={(e) => { e.stopPropagation(); setCast({ s }); }}>Lancia<span className="sr-only"> {s.name.it}</span></button>}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
        {list.length === 0 && <div className="alert info" style={{ marginTop: 10 }}>Nessun incantesimo corrisponde ai filtri.</div>}
      </Panel>

      <Modal open={!!view} onClose={() => setView(null)} title={view?.name.it ?? ''} wide
        footer={view && mine.get(view.id) ? <><span /><button className="btn primary cast" onClick={() => { setCast({ s: view }); setView(null); }}>Lancia {view.name.it}</button></> : undefined}>
        {view && <SpellDetail s={view} d={d} c={c} set={set} />}
      </Modal>
      {cast && <CastDialog s={cast.s} miKey={cast.mi} c={c} d={d} set={set} onClose={() => setCast(null)} />}
      <Modal open={prep} onClose={() => setPrep(false)} title="Preparazione degli incantesimi" wide><SpellPreparation c={c} set={set} /></Modal>
    </div>
  );
}
