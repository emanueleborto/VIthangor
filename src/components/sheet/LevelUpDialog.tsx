import { useMemo, useState } from 'react';
import { ABILITIES, type Ability, type Character, type LevelChoice } from '../../types';
import { CLERIC, SPELLS, SPELL_BY_ID, SUBCLASSES, abilityName, featById } from '../../data';
import { emptyMiChoice, levelFeatOptions, MI_FEAT_ID, miHasSelections, miInstances, miLabel, miListOf, validateAllMi } from '../../rules/magicInitiate';
import { MagicInitiateWizard } from '../spells/MagicInitiate';
import { derive, fmt } from '../../rules/engine';
import { applyLevelUp, levelUpDiff, type LevelUpChoices } from '../../rules/levelup';
import { useStore } from '../../state/store';
import { Modal, RichText } from '../ui';
import { d as die } from '../../rules/dice';
import type { SetFn } from './Sheet';

function ChoicePicker({ c, level, value, onChange }: { c: Character; level: number; value?: LevelChoice; onChange: (v: LevelChoice | undefined) => void }) {
  const feats = levelFeatOptions(c, level);
  const [miOpen, setMiOpen] = useState(false);
  const hypo: Character = { ...c, level, levelChoices: { ...c.levelChoices, ...(value ? { [String(level)]: value } : {}) } };
  const miInst = value?.kind === 'feat' && value.featId === MI_FEAT_ID ? miInstances(hypo).find((i) => i.key === `level-${level}`) : undefined;
  const asi = value?.kind === 'asi' ? value.asi : {};
  const two = value?.kind === 'asi' && Object.values(asi).filter(Boolean).length === 2;
  const feat = value?.kind === 'feat' ? featById(value.featId) : null;
  return (
    <div className="stack">
      <select value={value?.kind === 'feat' ? value.featId : value?.kind === 'asi' ? 'asi' : ''} aria-label="Aumento o talento"
        onChange={(e) => {
          const v = e.target.value;
          if (v === MI_FEAT_ID) { onChange({ kind: 'feat', featId: v, magicInitiate: emptyMiChoice() }); setMiOpen(true); return; }
          onChange(!v ? undefined : v === 'asi' ? { kind: 'asi', asi: {} } : { kind: 'feat', featId: v });
        }}>
        <option value="">Scegli…</option>
        <option value="asi">Aumento dei punteggi di caratteristica</option>
        {feats.map((f) => <option key={f.id} value={f.id}>{f.name.it}{f.category === 'origin' ? ' (talento d\'origine)' : f.category === 'epic' ? ' (Dono epico)' : ''}</option>)}
      </select>
      {value?.kind === 'asi' && (
        <div className="row">
          <div className="seg">
            <button className={!two ? 'on' : ''} onClick={() => onChange({ kind: 'asi', asi: {} })}>+2 a una</button>
            <button className={two ? 'on' : ''} onClick={() => onChange({ kind: 'asi', asi: { str: 1, dex: 1 } })}>+1 a due</button>
          </div>
          {!two
            ? <select style={{ maxWidth: 200 }} aria-label="Caratteristica +2" value={ABILITIES.find((a) => asi[a] === 2) ?? ''} onChange={(e) => onChange({ kind: 'asi', asi: e.target.value ? { [e.target.value]: 2 } : {} })}><option value="">Scegli…</option>{ABILITIES.map((a) => <option key={a} value={a}>{abilityName(a)}</option>)}</select>
            : [0, 1].map((i) => {
              const picked = ABILITIES.filter((a) => asi[a] === 1);
              return <select key={i} style={{ maxWidth: 170 }} aria-label={`Caratteristica +1 (${i + 1})`} value={picked[i] ?? ''} onChange={(e) => { const p = [...picked]; p[i] = e.target.value as Ability; onChange({ kind: 'asi', asi: Object.fromEntries(p.filter(Boolean).map((a) => [a, 1])) }); }}>
                <option value="">Scegli…</option>{ABILITIES.filter((a) => a === picked[i] || !picked.includes(a)).map((a) => <option key={a} value={a}>{abilityName(a)}</option>)}
              </select>;
            })}
        </div>
      )}
      {value?.kind === 'feat' && feat && (
        <>
          {feat.effects.asiOne && <select style={{ maxWidth: 220 }} aria-label="Caratteristica del talento" value={value.ability ?? ''} onChange={(e) => onChange({ ...value, ability: (e.target.value || undefined) as Ability | undefined })}><option value="">+1 a…</option>{feat.effects.asiOne.map((a) => <option key={a} value={a}>{abilityName(a)}</option>)}</select>}
          {miInst && (
            <div className="mi-card">
              <div className="row between"><strong>{miLabel(miListOf(miInst))}</strong><button className="btn small primary" onClick={() => setMiOpen(true)}>{miHasSelections(miInst.choice) ? 'Modifica' : 'Configura'}</button></div>
              <p className="mi-line">{miHasSelections(miInst.choice) ? [...miInst.choice.cantrips, miInst.choice.spell].filter(Boolean).map((id) => SPELL_BY_ID.get(id!)?.name.it ?? id).join(', ') : 'Scegli lista, 2 trucchetti e 1 incantesimo di 1º livello.'}</p>
            </div>
          )}
          {miInst && miOpen && <MagicInitiateWizard c={hypo} inst={miInst} onClose={() => setMiOpen(false)} onConfirm={(choice) => { onChange({ ...(value as LevelChoice & { kind: 'feat' }), magicInitiate: choice }); setMiOpen(false); }} />}
          <details><summary className="muted" style={{ cursor: 'pointer' }}>Testo del talento</summary><RichText text={feat.text.it} /></details>
        </>
      )}
    </div>
  );
}

function asiComplete(v: LevelChoice | undefined, c: Character, level: number): boolean {
  if (!v) return false;
  if (v.kind === 'asi') {
    const vals = Object.values(v.asi).filter((x): x is number => !!x).sort();
    return (vals.length === 1 && vals[0] === 2) || (vals.length === 2 && vals.every((x) => x === 1));
  }
  const f = featById(v.featId);
  if (f?.id === MI_FEAT_ID) {
    const hypo = { ...c, level, levelChoices: { ...c.levelChoices, [String(level)]: v } };
    return validateAllMi(hypo).every((x) => x.errors.length === 0);
  }
  return !!f && (!f.effects.asiOne || !!v.ability);
}

export function LevelUpDialog({ c, set, onClose }: { c: Character; set: SetFn; onClose: () => void }) {
  const { toast } = useStore();
  const diff = useMemo(() => levelUpDiff(c), [c]);
  const [ch, setCh] = useState<LevelUpChoices>({});
  if (!diff) return null;
  const rolled = c.hpMethod === 'rolled';
  const conMod = derive(c).mods.con;
  const cantripOptions = SPELLS.filter((s) => s.level === 0 && s.classes.includes('cleric') && !c.cantrips.includes(s.id));
  const hpOk = c.hpMethod !== 'rolled' || (Number.isInteger(ch.hpRoll) && ch.hpRoll! >= 1 && ch.hpRoll! <= 8);
  const ready = hpOk &&
    (!diff.needs.includes('subclass') || !!ch.subclassId) &&
    (!(diff.needs.includes('asi') || diff.needs.includes('epicBoon')) || asiComplete(ch.levelChoice, c, diff.to)) &&
    (!diff.needs.includes('blessedStrikes') || !!ch.blessedStrikes) &&
    (ch.newCantrips ?? []).filter(Boolean).length === diff.cantripsGain;
  const confirm = () => {
    try {
      set((x) => applyLevelUp(x, { ...ch, newCantrips: (ch.newCantrips ?? []).filter(Boolean) }));
      toast(`${c.name} è ora di ${diff.to}º livello!${diff.preparedGain > 0 ? ` Puoi preparare ${diff.preparedGain} incantesimi in più.` : ''}`, 'good');
      onClose();
    } catch (e) {
      toast((e as Error).message, 'bad');
    }
  };
  const strikes = CLERIC.features.find((f) => f.id === 'blessed-strikes')!.choice!.options;
  return (
    <Modal open onClose={onClose} wide art="dado" title={<div className="ttl"><h2 style={{ margin: 0 }}>Sali al {diff.to}º livello</h2></div>}
      footer={<><button className="btn" onClick={onClose}>Annulla</button><button className="btn primary" disabled={!ready} onClick={confirm}>Conferma il {diff.to}º livello</button></>}>
      <div className="levelup-grid">
        <div className="lu-card">
          <span className="lbl">Punti ferita</span>
          {rolled ? (
            <div className="row">
              <input type="number" min={1} max={8} style={{ width: 80 }} aria-label="Tiro del Dado Vita" value={ch.hpRoll ?? ''} onChange={(e) => setCh({ ...ch, hpRoll: Number(e.target.value) || undefined })} />
              <button className="btn small" onClick={() => setCh({ ...ch, hpRoll: die(8) })}>Tira 1d8</button>
              <small>{fmt(conMod)} COS, +1 nano</small>
              {!hpOk && <small className="mi-note" role="alert">Serve il risultato del dado (da 1 a 8) per confermare.</small>}
            </div>
          ) : <strong className="lu-big">+{diff.hpGainFixed}</strong>}
          {!rolled && <small>5 (valore fisso) + COS + 1 nano</small>}
        </div>
        <div className="lu-card"><span className="lbl">Competenza</span><strong className="lu-big">{fmt(diff.pbTo)}</strong><small>{diff.pbTo > diff.pbFrom ? `prima ${fmt(diff.pbFrom)}` : 'invariata'}</small></div>
        <div className="lu-card"><span className="lbl">Incanalare divinità</span><strong className="lu-big">{diff.channelDivinityTo}</strong><small>{diff.channelDivinityTo > diff.channelDivinityFrom ? `usi, prima ${diff.channelDivinityFrom}` : 'usi, invariati'}</small></div>
        <div className="lu-card"><span className="lbl">Preparati</span><strong className="lu-big">+{diff.preparedGain}</strong><small>{diff.cantripsGain > 0 ? `e ${diff.cantripsGain} trucchetto in più` : 'incantesimi in più'}</small></div>
      </div>
      <h3 style={{ marginTop: 14 }}>Slot incantesimo</h3>
      <div className="slot-compare">
        {diff.slotsTo.map((n, i) => {
          const was = diff.slotsFrom[i] ?? 0;
          return <div key={i} className={`slot-col ${n > was ? 'up' : ''}`}><span>{i + 1}º</span><strong>{n}</strong>{n > was && <small>+{n - was}</small>}</div>;
        })}
      </div>
      {derive(c).magicInitiate.length > 0 && <div className="alert info" style={{ marginTop: 12 }}>Iniziato alla magia: salendo di livello puoi sostituire uno degli incantesimi scelti con un altro dello stesso livello e della stessa lista (sezione Magia, pulsante Modifica).</div>}
      {diff.newFeatures.length > 0 && (<><h3 style={{ marginTop: 14 }}>Nuove capacità</h3><div className="row">{diff.newFeatures.map((f) => <span key={f.id} className="badge ok">{f.name}</span>)}</div></>)}
      {diff.newDomainSpells.length > 0 && (<><h3 style={{ marginTop: 14 }}>Incantesimi del Dominio sempre preparati</h3><div className="row">{diff.newDomainSpells.map((id) => <span key={id} className="badge homebrew">{SPELLS.find((s) => s.id === id)?.name.it ?? id}</span>)}</div></>)}

      {diff.needs.length > 0 && <hr className="divider" />}
      {diff.needs.includes('subclass') && (
        <div className="stack"><h3>Scegli il Dominio</h3>
          <div className="grid g2">{SUBCLASSES.map((s) => <button key={s.id} aria-pressed={!!(ch.subclassId === s.id)} className={`option ${ch.subclassId === s.id ? 'on' : ''}`} onClick={() => setCh({ ...ch, subclassId: s.id })}><h3>{s.name.it}</h3><small>{s.source}</small></button>)}</div>
        </div>
      )}
      {(diff.needs.includes('asi') || diff.needs.includes('epicBoon')) && (
        <div className="stack" style={{ marginTop: 12 }}><h3>{diff.needs.includes('epicBoon') ? 'Dono epico o altro talento' : 'Aumento dei punteggi o talento'}</h3>
          <ChoicePicker c={c} level={diff.to} value={ch.levelChoice} onChange={(v) => setCh({ ...ch, levelChoice: v })} />
        </div>
      )}
      {diff.needs.includes('blessedStrikes') && (
        <div className="stack" style={{ marginTop: 12 }}><h3>Colpi benedetti</h3>
          <div className="grid g2">{strikes.map((o) => <button key={o.id} aria-pressed={!!(ch.blessedStrikes === o.id)} className={`option ${ch.blessedStrikes === o.id ? 'on' : ''}`} onClick={() => setCh({ ...ch, blessedStrikes: o.id as LevelUpChoices['blessedStrikes'] })}><h3>{o.name.it}</h3><RichText text={o.text.it} /></button>)}</div>
        </div>
      )}
      {diff.cantripsGain > 0 && (
        <div className="stack" style={{ marginTop: 12 }}><h3>Nuovo trucchetto</h3>
          {Array.from({ length: diff.cantripsGain }, (_, i) => (
            <select key={i} aria-label={`Nuovo trucchetto ${i + 1}`} value={ch.newCantrips?.[i] ?? ''} onChange={(e) => { const a = [...(ch.newCantrips ?? [])]; a[i] = e.target.value; setCh({ ...ch, newCantrips: a }); }}>
              <option value="">Scegli…</option>{cantripOptions.map((s) => <option key={s.id} value={s.id}>{s.name.it}</option>)}
            </select>
          ))}
        </div>
      )}
    </Modal>
  );
}
