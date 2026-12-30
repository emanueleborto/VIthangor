import { useState } from 'react';
import type { Character, CustomSpell, FeatureData, SpellData, TraitData } from '../types';
import { CLERIC, SCHOOLS, SUBCLASSES, abilityName } from '../data';
import { activeSubclass, fmt, spellNumbers, subclassUnlockLevel, type ActiveFeature, type Derived, type DerivedMi } from '../rules/engine';
import { damagePhrase } from '../rules/combat';
import { uid } from '../rules/rest';
import { useDamageRoll, Field, Icon, Modal, RichText, SourceBadge } from './ui';
import { hasIcon } from './art/icons';

const ORD = ['Trucchetto', '1º', '2º', '3º', '4º', '5º', '6º', '7º', '8º', '9º'];
export const levelLabel = (l: number) => (l === 0 ? 'Trucchetto' : `${ORD[l]} livello`);

export function SpellTags({ s }: { s: SpellData }) {
  return (
    <span className="row" style={{ gap: 4, display: 'inline-flex' }}>
      {s.concentration && <span className="badge conc" title="Richiede concentrazione"><Icon name="concentrazione" size={13} /><span className="sr-only">Concentrazione</span></span>}
      {s.ritual && <span className="badge rit" title="Si può lanciare come rituale"><Icon name="riposobreve" size={13} />Rituale</span>}
      {s.homebrew && <span className="badge homebrew">Homebrew</span>}
      {s.book && <span className="badge book" title={s.book}>{bookShort(s.book)}</span>}
    </span>
  );
}

const BOOK_SHORT: Record<string, string> = {
  'Manuale del Giocatore (2024)': 'Manuale del Giocatore',
  'Heroes of Faerûn (2025)': 'Heroes of Faerûn',
  'Arcana Unleashed (2026)': 'Arcana Unleashed',
  'D&D: World of Warcraft (2026)': 'World of Warcraft',
};
const bookShort = (b: string) => BOOK_SHORT[b] ?? b;

type SetFn = (fn: (c: Character) => Character) => void;

export function SpellDetail({ s, d, slotLevel, showEn: showEnInit = false, c, set, mi }: { s: SpellData; d?: Derived; slotLevel?: number; showEn?: boolean; c?: Character; set?: SetFn; mi?: DerivedMi }) {
  const [showEn, setShowEn] = useState(showEnInit);
  const rollEffect=useDamageRoll();
  const lvl = slotLevel ?? s.level;
  const textKey = `spell:${s.id}`;
  const pasted = c?.customTexts[textKey] ?? '';
  const unknown = (f: string) => s.unverified?.includes(f);
  const nums = d ? spellNumbers(s, lvl, d.level, mi ? mi.mod : d.mods.wis, mi ? false : d.potentSpellcasting) : null;
  const dc = mi ? mi.dc : d?.spellDc;
  const atk = mi ? mi.attack : d?.spellAttack ?? 0;
  return (
    <div className="stack">
      <div className="row">
        <span className="badge">{levelLabel(s.level)}</span>
        <span className="badge">{hasIcon(s.school) && <Icon name={s.school} size={15} />}{SCHOOLS[s.school] ?? s.school}</span>
        <SpellTags s={s} />
        <span className="right"><SourceBadge source={s.book ?? s.source} homebrew={s.homebrew} srd={s.manual || s.textRequired ? false : undefined} /></span>
      </div>
      <div className="grid g2" style={{ gap: 8 }}>
        <div><small>Tempo di lancio</small><div>{s.castingTime.it}{s.ritual ? ' o rituale' : ''}</div></div>
        <div><small>Gittata</small><div>{s.range.it}</div></div>
        <div><small>Componenti</small><div>{unknown('components') ? 'Vedi il manuale' : `${s.components.join(', ')}${s.material ? ` (${s.material.it})` : ''}`}</div></div>
        <div><small>Durata</small><div>{s.duration.it}</div></div>
      </div>
      {d && (s.saves.length > 0 || s.attack || (nums && (nums.damage.length || nums.healing))) && (
        <div className="alert info">
          <strong>Effetto meccanico{slotLevel && slotLevel > s.level ? ` (slot di ${slotLevel}º livello)` : ''}: </strong>
          {s.saves.length > 0 && <span>TS {s.saves.map(abilityName).join('/')} CD {dc}{mi ? ` (${abilityName(mi.ability)})` : ''}. </span>}
          {s.attack && <span>Attacco {s.attack === 'melee' ? 'in mischia' : 'a distanza'} con incantesimo {fmt(atk)}. </span>}
          {nums?.damage.map((x, i) => <span key={i}>{x.text} {damagePhrase(x.type)}{i < nums.damage.length - 1 ? ' + ' : '. '}</span>)}
          {s.id==='toll-the-dead' && <p>Un bersaglio visibile. Se gli mancano PF usa d12 invece dei d8. Nessun danno se supera il tiro.</p>}
          {s.id==='word-of-radiance' && <p>Ogni creatura visibile che scegli entro 1,5 m tira separatamente. Chi supera il tiro evita i danni.</p>}
          {s.id==='mind-sliver' && <p>Un bersaglio visibile. Se fallisce subisce anche −1d4 al prossimo tiro salvezza prima della fine del tuo turno successivo.</p>}
          {nums?.damage.filter(x=>/^\d+d\d+(?: *[+-]\d+)?$/.test(x.text)).map(x=><div className="row" key={x.type}>
            <button className="btn small" onClick={()=>rollEffect(s.name.it,x.text,damagePhrase(x.type))}>Tira {x.text}</button>
            {s.id==='toll-the-dead' && <button className="btn small" onClick={()=>rollEffect(s.name.it,x.text.replace('d8','d12'),damagePhrase(x.type))}>Se è ferito: {x.text.replace('d8','d12')}</button>}
          </div>)}
          {nums?.healing && <button className="btn small" onClick={()=>rollEffect(s.name.it,nums.healing!,'PF')}>Tira le cure: {nums.healing} PF</button>}
        </div>
      )}
      {s.id==='heal' && <strong>Recupero di {70+10*(lvl-6)} PF</strong>}
      {s.id==='mass-heal' && <strong>Distribuisci fino a 700 PF tra i bersagli.</strong>}
      {s.textRequired ? (
        <div className="manual-text">
          <h4>Testo del manuale</h4>
          {pasted ? <RichText text={pasted} /> : <p className="muted">Testo da inserire dal manuale ({s.book}). L'incantesimo si prepara e si lancia anche senza.</p>}
          {c && set && (
            <details>
              <summary>{pasted ? 'Modifica il testo' : 'Incolla il testo dal tuo manuale'}</summary>
              <textarea aria-label={`Testo del manuale per ${s.name.it}`} value={pasted} placeholder={`Incolla qui il testo di ${s.name.en} dal tuo ${s.book}.`}
                onChange={(e) => { const v = e.target.value; set((x) => ({ ...x, customTexts: { ...x.customTexts, [textKey]: v } })); }} />
            </details>
          )}
        </div>
      ) : (
        <RichText text={showEn ? s.description.en : s.description.it} />
      )}
      <div className="row">
        {!s.textRequired && <button className="btn ghost small" onClick={() => setShowEn(!showEn)}>{showEn ? 'Mostra traduzione italiana' : 'Mostra testo originale (EN)'}</button>}
        <small className="right">{s.name.en}{s.book ? `, ${s.book}` : ''}</small>
      </div>
    </div>
  );
}

type AnyFeature = ActiveFeature | (FeatureData & { srd?: boolean; sourceLabel?: string; unlockLevel?: number });

/** La spiegazione di un privilegio, senza intestazione. */
export function FeatureBody({ f, c, set }: { f: AnyFeature; c?: Character; set?: SetFn }) {
  const [showEn, setShowEn] = useState(false);
  const body = f.text ? (showEn ? f.text.en : f.text.it) : f.summary?.it ?? '';
  const manualText = c?.customTexts[f.id] ?? '';
  return (
    <>
      <RichText text={body} />
      {(f.action || f.uses || f.recovery || f.limits) && (
        <dl className="grid g2" style={{ gap: 6, margin: '6px 0' }}>
          {f.action && f.action.it !== '—' && <div><small>Azione richiesta</small><div>{f.action.it}</div></div>}
          {f.uses && f.uses.it !== '—' && <div><small>Utilizzi</small><div>{f.uses.it}</div></div>}
          {f.recovery && f.recovery.it !== '—' && <div><small>Recupero</small><div>{f.recovery.it}</div></div>}
          {f.limits && f.limits.it !== '—' && <div><small>Condizioni e limitazioni</small><div>{f.limits.it}</div></div>}
        </dl>
      )}
      {f.text?.en && <button className="btn ghost small" onClick={() => setShowEn(!showEn)}>{showEn ? 'Italiano' : 'Testo originale (EN)'}</button>}
      {c && set && f.srd === false && (
        <details style={{ marginTop: 6 }}>
          <summary className="muted" style={{ cursor: 'pointer' }}>{manualText ? 'Testo del manuale (inserito)' : 'Aggiungi il testo del manuale'}</summary>
          <textarea value={manualText} aria-label={`Testo del manuale per ${f.name.it}`} placeholder="Incolla qui il testo dal tuo Manuale del Giocatore." onChange={(e) => { const v = e.target.value; set((x) => ({ ...x, customTexts: { ...x.customTexts, [f.id]: v } })); }} />
        </details>
      )}
    </>
  );
}

export function FeatureCard({ f, c, set, compact }: { f: AnyFeature; c?: Character; set?: SetFn; compact?: boolean }) {
  const [open, setOpen] = useState(!compact);
  return (
    <div className="li" style={{ alignItems: 'flex-start', flexDirection: 'column', gap: 6 }}>
      <div className="row" style={{ width: '100%' }}>
        <button className="btn ghost small" onClick={() => setOpen(!open)} aria-expanded={open} aria-label={`${open ? 'Chiudi' : 'Leggi'} ${f.name.it}`}><Icon name={open ? 'su' : 'giu'} size={16} /></button>
        <strong>{f.name.it}</strong>
        <span className="muted" style={{ fontSize: '.85rem' }}>{f.name.en}</span>
        <span className="badge">Liv. {f.unlockLevel ?? f.level}{f.unlockLevel && f.unlockLevel !== f.level ? ` (orig. ${f.level}º)` : ''}</span>
        <span className="right"><SourceBadge source={f.sourceLabel} srd={f.srd} /></span>
      </div>
      {open && <div style={{ width: '100%', paddingLeft: 6 }}><FeatureBody f={f} c={c} set={set} /></div>}
    </div>
  );
}

export function TraitBody({ t }: { t: TraitData }) {
  const [showEn, setShowEn] = useState(false);
  return (
    <>
      <RichText text={showEn && t.text.en ? t.text.en : t.text.it} />
      <div className="grid g2" style={{ gap: 6, width: '100%' }}>
        {t.effect?.it && <div><small>Effetto meccanico</small><div>{t.effect.it}</div></div>}
        {t.conditions?.it && t.conditions.it !== '—' && <div><small>Condizioni d'uso</small><div>{t.conditions.it}</div></div>}
        {t.action && <div><small>Azione</small><div>{t.action.it}</div></div>}
        {t.uses && <div><small>Utilizzi / recupero</small><div>{t.uses.it}{t.recovery?.it && t.recovery.it !== '—' ? `. ${t.recovery.it}` : ''}</div></div>}
      </div>
      {t.text.en && <button className="btn ghost small" onClick={() => setShowEn(!showEn)}>{showEn ? 'Italiano' : 'Testo originale (EN)'}</button>}
    </>
  );
}

export function ProgressionTable({ c }: { c: Character }) {
  const p = CLERIC.progression;
  const sc = activeSubclass({ ...c, level: 20 }) ?? SUBCLASSES.find((s) => s.id === c.subclassId) ?? null;
  const featName = (id: string) => CLERIC.features.find((f) => f.id === id)?.name.it ?? (id === 'subclass-feature' ? 'Privilegio di sottoclasse' : id);
  return (
    <div className="scroll-x">
      <table className="tbl mono">
        <thead><tr>
          <th>Liv.</th><th>Comp.</th><th>Capacità di classe</th><th>Sottoclasse{sc ? `: ${sc.name.it}` : ''}</th><th>Trucch.</th><th>Prep.</th><th>Inc. Div.</th>
          {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((l) => <th key={l}>{l}º</th>)}
        </tr></thead>
        <tbody>
          {p.proficiencyBonus.map((pb, i) => {
            const lvl = i + 1;
            const subF = sc ? sc.features.filter((f) => subclassUnlockLevel(sc, f.level) === lvl).map((f) => f.name.it) : [];
            return (
              <tr key={lvl} className={lvl === c.level ? 'cur' : lvl > c.level ? 'future' : ''}>
                <td>{lvl}</td><td>+{pb}</td>
                <td>{p.featuresByLevel[i].map(featName).join(', ') || '—'}{p.featuresByLevel[i].includes('asi') ? ' ★' : ''}</td>
                <td>{subF.join(', ') || (lvl === 3 && !sc ? 'Scelta del Dominio' : '—')}</td>
                <td>{p.cantrips[i]}</td><td>{p.preparedSpells[i]}</td><td>{p.channelDivinity[i] || '—'}</td>
                {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((s) => <td key={s}>{p.spellSlots[i][s] ?? '—'}</td>)}
              </tr>
            );
          })}
        </tbody>
      </table>
      <small>★ Aumento dei punteggi di caratteristica o un altro talento. Riga evidenziata: livello attuale; righe attenuate: non ancora ottenute.</small>
    </div>
  );
}

const emptySpell = (): CustomSpell => ({
  id: `custom-${uid()}`, level: 1, school: 'abjuration', name: { it: '', en: '' }, castingTime: { it: 'Azione', en: '' }, ritual: false,
  range: { it: '', en: '' }, components: ['V', 'S'], material: null, duration: { it: 'Istantanea', en: '' }, concentration: false,
  saves: [], attack: null, damage: [], healing: null, upcast: null, cantripScaling: null, classes: ['cleric'],
  description: { it: '', en: '' }, source: 'Inserito manualmente', manual: true, homebrew: false,
});

/** Inserimento manuale di incantesimi non presenti nell'SRD (es. dal Manuale del Giocatore) o homebrew. */
export function CustomSpellEditor({ open, onClose, onSave, initial }: { open: boolean; onClose: () => void; onSave: (s: CustomSpell) => void; initial?: CustomSpell | null }) {
  const [s, setS] = useState<CustomSpell>(initial ?? emptySpell());
  const up = (p: Partial<CustomSpell>) => setS((x) => ({ ...x, ...p }));
  const valid = s.name.it.trim().length > 0 && s.description.it.trim().length > 0;
  return (
    <Modal open={open} onClose={onClose} title="Incantesimo inserito manualmente" wide
      footer={<><button className="btn" onClick={onClose}>Annulla</button><button className="btn primary" disabled={!valid} onClick={() => { onSave({ ...s, name: { ...s.name, en: s.name.en || s.name.it } }); onClose(); }}>Salva</button></>}>
      <p className="muted">Aggiungi un incantesimo che non trovi nell'elenco, copiandolo dal tuo manuale o inventato con il tuo DM.</p>
      <div className="grid g2" style={{ marginTop: 10 }}>
        <Field label="Nome"><input type="text" value={s.name.it} onChange={(e) => up({ name: { ...s.name, it: e.target.value } })} /></Field>
        <Field label="Nome originale (opzionale)"><input type="text" value={s.name.en} onChange={(e) => up({ name: { ...s.name, en: e.target.value } })} /></Field>
        <Field label="Livello"><select value={s.level} onChange={(e) => up({ level: Number(e.target.value) })}>{ORD.map((o, i) => <option key={i} value={i}>{i === 0 ? 'Trucchetto' : `${o} livello`}</option>)}</select></Field>
        <Field label="Scuola"><select value={s.school} onChange={(e) => up({ school: e.target.value })}>{Object.entries(SCHOOLS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
        <Field label="Tempo di lancio"><input type="text" value={s.castingTime.it} onChange={(e) => up({ castingTime: { it: e.target.value, en: '' } })} /></Field>
        <Field label="Gittata"><input type="text" value={s.range.it} onChange={(e) => up({ range: { it: e.target.value, en: '' } })} /></Field>
        <Field label="Componenti (es. V, S, M)"><input type="text" value={s.components.join(', ')} onChange={(e) => up({ components: e.target.value.split(',').map((x) => x.trim()).filter(Boolean) })} /></Field>
        <Field label="Durata"><input type="text" value={s.duration.it} onChange={(e) => up({ duration: { it: e.target.value, en: '' } })} /></Field>
      </div>
      <div className="row" style={{ margin: '10px 0' }}>
        <label className="check"><input type="checkbox" checked={s.concentration} onChange={(e) => up({ concentration: e.target.checked })} /> Concentrazione</label>
        <label className="check"><input type="checkbox" checked={s.ritual} onChange={(e) => up({ ritual: e.target.checked })} /> Rituale</label>
        <label className="check"><input type="checkbox" checked={!!s.homebrew} onChange={(e) => up({ homebrew: e.target.checked, source: e.target.checked ? 'Homebrew' : 'Inserito manualmente' })} /> Homebrew</label>
      </div>
      <Field label="Descrizione completa"><textarea rows={8} value={s.description.it} onChange={(e) => up({ description: { it: e.target.value, en: '' } })} /></Field>
    </Modal>
  );
}
