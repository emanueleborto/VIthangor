import { MagicInitiateCard, useMiRemovalGuard } from '../spells/MagicInitiate';
import { emptyMiChoice, levelFeatOptions, MI_FEAT_ID } from '../../rules/magicInitiate';
import { useMemo } from 'react';
import { ABILITIES, type Ability, type BackgroundSel, type CustomBackground, type LevelChoice } from '../../types';
import { BACKGROUNDS, CATALOG_BY_ID, FEATS, SKILLS, abilityName, abilityShort, featById, skillName } from '../../data';
import {
  backgroundOf, derive, EPIC_BOON_LEVEL, fmt, levelChoiceLevels, mod, POINT_BUY_BUDGET, POINT_BUY_COST, pointBuyUsed,
} from '../../rules/engine';
import { Field, RichText, SourceBadge, Stepper } from '../ui';
import { Summary } from './StepsA';
import type { StepProps } from './Builder';

const emptyCustom = (): CustomBackground => ({ name: '', description: '', abilityOptions: [], skills: [], tools: '', featId: 'skilled', equipment: '', gp: 0, otherFeatures: '' });
const TOOL_OPTIONS = ['calligraphers-supplies', 'thieves-tools', 'forgery-kit', 'disguise-kit', 'herbalism-kit', 'smiths-tools', 'brewers-supplies', 'masons-tools', 'gaming-set-dice', 'gaming-set-playing-cards'];

function AsiPicker({ options, value, onChange }: { options: Ability[]; value: Partial<Record<Ability, number>>; onChange: (v: Partial<Record<Ability, number>>) => void }) {
  const vals = options.map((a) => value[a] ?? 0);
  const mode = vals.filter((v) => v === 1).length === 3 ? 'triple' : 'split';
  const plus2 = options.find((a) => value[a] === 2) ?? '';
  const plus1 = mode === 'split' ? options.find((a) => value[a] === 1) ?? '' : '';
  const setSplit = (p2: string, p1: string) => {
    const v: Partial<Record<Ability, number>> = {};
    if (p2) v[p2 as Ability] = 2;
    if (p1 && p1 !== p2) v[p1 as Ability] = 1;
    onChange(v);
  };
  return (
    <div className="stack">
      <div className="seg">
        <button className={mode === 'split' ? 'on' : ''} onClick={() => setSplit(options[0], options[1])}>+2 e +1</button>
        <button className={mode === 'triple' ? 'on' : ''} onClick={() => onChange(Object.fromEntries(options.map((a) => [a, 1])))}>+1 a tutte e tre</button>
      </div>
      {mode === 'split' && (
        <div className="grid g2">
          <Field label="+2 a"><select value={plus2} onChange={(e) => setSplit(e.target.value, plus1 === e.target.value ? '' : plus1)}><option value="">Scegli…</option>{options.map((a) => <option key={a} value={a}>{abilityName(a)}</option>)}</select></Field>
          <Field label="+1 a"><select value={plus1} onChange={(e) => setSplit(plus2, e.target.value)}><option value="">Scegli…</option>{options.filter((a) => a !== plus2).map((a) => <option key={a} value={a}>{abilityName(a)}</option>)}</select></Field>
        </div>
      )}
      <small>Nessun punteggio può superare 20. Le specie 2024 non danno bonus alle caratteristiche.</small>
    </div>
  );
}


function Skilled({ c, set }: StepProps) {
  const toggle = (id: string) => set((x) => {
    const has = x.skilledChoices.includes(id);
    if (has) return { ...x, skilledChoices: x.skilledChoices.filter((s) => s !== id) };
    if (x.skilledChoices.length >= 3) return x;
    return { ...x, skilledChoices: [...x.skilledChoices, id] };
  });
  return (
    <div className="stack">
      <h4>Abile: 3 abilità o strumenti ({c.skilledChoices.length}/3)</h4>
      <div className="row">
        {[...SKILLS.map((s) => s.id), ...TOOL_OPTIONS].map((id) => (
          <button key={id} aria-pressed={!!(c.skilledChoices.includes(id))} className={`btn small ${c.skilledChoices.includes(id) ? 'on' : ''}`} onClick={() => toggle(id)}>{skillName(id)}</button>
        ))}
      </div>
    </div>
  );
}

export function StepBackground({ c, set }: StepProps) {
  const bg = backgroundOf(c);
  const { guard, dialog } = useMiRemovalGuard(c);
  const choose = (sel: BackgroundSel) => guard('background', () => set((x) => ({
    ...x, background: sel, backgroundAsi: {}, backgroundToolChoice: null, skilledChoices: [],
    magicInitiate: emptyMiChoice(), equipment: { ...x.equipment, backgroundOption: null },
  })));
  const setCustom = (p: Partial<CustomBackground>) => set((x) => x.background?.kind === 'custom' ? { ...x, background: { kind: 'custom', custom: { ...x.background.custom, ...p } } } : x);
  const feat = bg ? featById(bg.featId) : null;
  return (
    <div className="stack">
      <p className="muted" style={{ margin: 0 }}>Scegli un background oppure creane uno personalizzato (ad esempio il Ciarlatano del Manuale del Giocatore).</p>
      <div className="grid auto">
        {BACKGROUNDS.map((b) => (
          <button key={b.id} aria-pressed={!!(c.background?.kind === 'srd' && c.background.id === b.id)} className={`option ${c.background?.kind === 'srd' && c.background.id === b.id ? 'on' : ''}`} onClick={() => choose({ kind: 'srd', id: b.id })}>
            <div className="row"><h3>{b.name.it}</h3><SourceBadge source={b.source} /></div>
            <div className="muted" style={{ fontSize: '.9rem' }}>{b.skills.map(skillName).join(', ')}. Talento: {b.feat.label.it}</div>
          </button>
        ))}
        <button aria-pressed={!!(c.background?.kind === 'custom')} className={`option ${c.background?.kind === 'custom' ? 'on' : ''}`} onClick={() => choose({ kind: 'custom', custom: emptyCustom() })}>
          <div className="row"><h3>Personalizzato</h3><SourceBadge homebrew /></div>
          <div className="muted" style={{ fontSize: '.9rem' }}>Crea un background tuo con le regole 2024.</div>
        </button>
      </div>

      {bg?.kind === 'srd' && bg.data && (
        <div className="panel">
          <div className="row"><h2 style={{ margin: 0 }}>{bg.data.name.it}</h2><SourceBadge source={bg.data.source} /></div>
          <p className="muted">{bg.data.description.it}</p>
          <div className="grid g2">
            <div><small>Incrementi alle caratteristiche</small><div>{bg.abilityOptions.map(abilityName).join(', ')}</div></div>
            <div><small>Talento d'origine</small><div>{bg.data.feat.label.it}</div></div>
            <div><small>Competenze nelle abilità</small><div>{bg.skills.map(skillName).join(', ')}</div></div>
            <div><small>Competenze negli strumenti</small><div>{bg.tools.map(skillName).join(', ') || (bg.toolChoice ? 'Un set da gioco a scelta' : '—')}</div></div>
          </div>
          <details style={{ marginTop: 8 }}><summary className="muted" style={{ cursor: 'pointer' }}>Testo originale (EN)</summary><RichText text={bg.data.equipmentEn ?? ''} /></details>
        </div>
      )}

      {bg?.kind === 'custom' && c.background?.kind === 'custom' && (
        <div className="panel stack">
          <div className="row"><h2 style={{ margin: 0 }}>Background personalizzato</h2><SourceBadge homebrew /></div>
          <div className="grid g2">
            <Field label="Nome"><input type="text" value={c.background.custom.name} onChange={(e) => setCustom({ name: e.target.value })} /></Field>
            <Field label="Talento d'origine">
              <select value={c.background.custom.featId} onChange={(e) => { const v = e.target.value; guard('background', () => { setCustom({ featId: v }); set((x) => ({ ...x, skilledChoices: [], magicInitiate: emptyMiChoice() })); }); }}>
                {FEATS.filter((f) => f.category === 'origin').map((f) => <option key={f.id} value={f.id}>{f.name.it}</option>)}
              </select>
            </Field>
          </div>
          <Field label="Descrizione"><textarea value={c.background.custom.description} onChange={(e) => setCustom({ description: e.target.value })} /></Field>
          <div>
            <small>Tre caratteristiche ({c.background.custom.abilityOptions.length}/3)</small>
            <div className="row">{ABILITIES.map((a) => {
              const on = c.background?.kind === 'custom' && c.background.custom.abilityOptions.includes(a);
              const opts = c.background?.kind === 'custom' ? c.background.custom.abilityOptions : [];
              return <button key={a} aria-pressed={!!(on)} className={`btn small ${on ? 'on' : ''}`} disabled={!on && opts.length >= 3} onClick={() => { setCustom({ abilityOptions: on ? opts.filter((x) => x !== a) : [...opts, a] }); set((x) => ({ ...x, backgroundAsi: {} })); }}>{abilityName(a)}</button>;
            })}</div>
          </div>
          <div>
            <small>Due abilità ({c.background.custom.skills.length}/2)</small>
            <div className="row">{SKILLS.map((s) => {
              const sk = c.background?.kind === 'custom' ? c.background.custom.skills : [];
              const on = sk.includes(s.id);
              return <button key={s.id} aria-pressed={!!(on)} className={`btn small ${on ? 'on' : ''}`} disabled={!on && sk.length >= 2} onClick={() => setCustom({ skills: on ? sk.filter((x) => x !== s.id) : [...sk, s.id] })}>{s.it}</button>;
            })}</div>
          </div>
          <div className="grid g2">
            <Field label="Strumenti"><input type="text" value={c.background.custom.tools} onChange={(e) => setCustom({ tools: e.target.value })} /></Field>
            <Field label="Monete d'oro iniziali"><input type="number" min={0} value={c.background.custom.gp} onChange={(e) => setCustom({ gp: Number(e.target.value) || 0 })} /></Field>
          </div>
          <Field label="Equipaggiamento"><textarea value={c.background.custom.equipment} onChange={(e) => setCustom({ equipment: e.target.value })} /></Field>
          <Field label="Altre capacità"><textarea value={c.background.custom.otherFeatures} onChange={(e) => setCustom({ otherFeatures: e.target.value })} /></Field>
        </div>
      )}

      {bg && bg.abilityOptions.length === 3 && (
        <div className="panel">
          <h3>Incrementi alle caratteristiche (regole 2024)</h3>
          <AsiPicker options={bg.abilityOptions} value={c.backgroundAsi} onChange={(v) => set((x) => ({ ...x, backgroundAsi: v }))} />
        </div>
      )}

      {bg?.toolChoice && (
        <Field label="Set da gioco">
          <select value={c.backgroundToolChoice ?? ''} onChange={(e) => set((x) => ({ ...x, backgroundToolChoice: e.target.value || null }))}>
            <option value="">Scegli…</option>
            {bg.toolChoice.map((t) => <option key={t} value={t}>{CATALOG_BY_ID.get(t)?.name.it}</option>)}
          </select>
        </Field>
      )}

      {bg?.kind === 'srd' && bg.data && (
        <div className="grid g2">
          {(['A', 'B'] as const).map((k) => (
            <button key={k} aria-pressed={!!(c.equipment.backgroundOption === k)} className={`option ${c.equipment.backgroundOption === k ? 'on' : ''}`} onClick={() => set((x) => ({ ...x, equipment: { ...x.equipment, backgroundOption: k } }))}>
              <h3>Equipaggiamento {k}</h3><div>{bg.data!.equipment[k].label.it}</div>
            </button>
          ))}
        </div>
      )}

      {feat && (
        <div className="panel">
          <div className="row"><h3 style={{ margin: 0 }}>Talento d'origine: {feat.name.it}</h3><SourceBadge source={feat.source} /></div>
          <RichText text={feat.text.it} />
          {feat.id === 'magic-initiate' && <MagicInitiateCard c={c} set={set} instKey="background" autoOpen />}
          {feat.id === 'skilled' && <Skilled c={c} set={set} />}
        </div>
      )}

      <Summary rows={[
        ['Background', bg?.name ?? ''],
        ['Incrementi', ABILITIES.filter((a) => c.backgroundAsi[a]).map((a) => `${abilityShort(a)} +${c.backgroundAsi[a]}`).join(', ')],
        ['Abilità', bg?.skills.map(skillName).join(', ') ?? ''],
        ['Strumenti', [...(bg?.tools ?? []), c.backgroundToolChoice].filter(Boolean).map((t) => skillName(t!)).join(', ')],
        ['Talento', feat?.name.it ?? ''],
        ['Equipaggiamento', c.equipment.backgroundOption ? `Opzione ${c.equipment.backgroundOption}` : ''],
      ]} />
      {dialog}
    </div>
  );
}

function LevelChoiceEditor({ c, set, level }: StepProps & { level: number }) {
  const ch = c.levelChoices[String(level)];
  const { guard, dialog } = useMiRemovalGuard(c);
  const setCh = (v: LevelChoice | null) => {
    const apply = () => set((x) => {
      const lc = { ...x.levelChoices };
      if (v) lc[String(level)] = v; else delete lc[String(level)];
      return { ...x, levelChoices: lc };
    });
    const leavingMi = ch?.kind === 'feat' && ch.featId === MI_FEAT_ID && !(v?.kind === 'feat' && v.featId === MI_FEAT_ID);
    if (leavingMi) guard(`level-${level}`, apply); else apply();
  };
  const feats = levelFeatOptions(c, level);
  const asi = ch?.kind === 'asi' ? ch.asi : {};
  const asiMode = ch?.kind === 'asi' && Object.values(asi).filter(Boolean).length === 2 ? 'two' : 'one';
  const featData = ch?.kind === 'feat' ? featById(ch.featId) : null;
  return (
    <div className="li" style={{ flexDirection: 'column', alignItems: 'stretch' }}>
      <div className="row"><strong>Livello {level}</strong><span className="muted">{level === EPIC_BOON_LEVEL ? 'Dono epico (o altro talento)' : 'Aumento dei punteggi di caratteristica (o altro talento)'}</span></div>
      <div className="row">
        <select style={{ maxWidth: 320 }} value={ch?.kind === 'feat' ? ch.featId : ch?.kind === 'asi' ? 'asi' : ''} onChange={(e) => {
          const v = e.target.value;
          if (!v) setCh(null);
          else if (v === 'asi') setCh({ kind: 'asi', asi: {} });
          else setCh(v === MI_FEAT_ID ? { kind: 'feat', featId: v, magicInitiate: emptyMiChoice() } : { kind: 'feat', featId: v });
        }}>
          <option value="">Scegli…</option>
          <option value="asi">Aumento dei punteggi di caratteristica</option>
          {feats.map((f) => <option key={f.id} value={f.id}>{f.name.it}{f.category === 'epic' ? ' (Dono epico)' : f.category === 'origin' ? ' (talento d\'origine)' : ''}</option>)}
        </select>
        {ch?.kind === 'asi' && (
          <>
            <div className="seg">
              <button className={asiMode === 'one' ? 'on' : ''} onClick={() => setCh({ kind: 'asi', asi: {} })}>+2</button>
              <button className={asiMode === 'two' ? 'on' : ''} onClick={() => setCh({ kind: 'asi', asi: { str: 1, dex: 1 } })}>+1 / +1</button>
            </div>
            {asiMode === 'one'
              ? <select value={ABILITIES.find((a) => asi[a] === 2) ?? ''} onChange={(e) => setCh({ kind: 'asi', asi: e.target.value ? { [e.target.value]: 2 } : {} })} style={{ maxWidth: 180 }}><option value="">Scegli…</option>{ABILITIES.map((a) => <option key={a} value={a}>{abilityName(a)}</option>)}</select>
              : [0, 1].map((i) => {
                const picked = ABILITIES.filter((a) => asi[a] === 1);
                return <select key={i} style={{ maxWidth: 160 }} value={picked[i] ?? ''} onChange={(e) => { const p = [...picked]; p[i] = e.target.value as Ability; setCh({ kind: 'asi', asi: Object.fromEntries(p.filter(Boolean).map((a) => [a, 1])) }); }}>
                  <option value="">Scegli…</option>{ABILITIES.filter((a) => a === picked[i] || !picked.includes(a)).map((a) => <option key={a} value={a}>{abilityName(a)}</option>)}
                </select>;
              })}
          </>
        )}
        {ch?.kind === 'feat' && featData?.effects.asiOne && (
          <select style={{ maxWidth: 180 }} value={ch.ability ?? ''} onChange={(e) => setCh({ ...ch, ability: (e.target.value || undefined) as Ability | undefined })}>
            <option value="">+1 a…</option>{featData.effects.asiOne.map((a) => <option key={a} value={a}>{abilityName(a)}</option>)}
          </select>
        )}
      </div>
      {ch?.kind === 'feat' && ch.featId === MI_FEAT_ID && <MagicInitiateCard c={c} set={set} instKey={`level-${level}`} autoOpen />}
      {featData && <details><summary className="muted" style={{ cursor: 'pointer' }}>Testo del talento</summary><RichText text={featData.text.it} /></details>}
      {dialog}
    </div>
  );
}

export function StepAbilities({ c, set }: StepProps) {
  const d = useMemo(() => derive(c), [c]);
  const used = pointBuyUsed(c.pointBuy);
  const remaining = POINT_BUY_BUDGET - used;
  const setScore = (a: Ability, v: number) => set((x) => ({ ...x, pointBuy: { ...x.pointBuy, [a]: v } }));
  return (
    <div className="stack">
      <div className="row between">
        <div><h3 style={{ margin: 0 }}>Costo in punti</h3><small>Ogni punteggio parte da 8 e arriva al massimo a 15. Hai {POINT_BUY_BUDGET} punti; i bonus del background si aggiungono dopo.</small></div>
        <div className="row">
          <div className="stat"><span className="lbl">Usati</span><span className="val mono">{used}</span></div>
          <div className="stat"><span className="lbl">Rimanenti</span><span className="val mono" style={{ color: remaining < 0 ? 'var(--bad)' : remaining === 0 ? 'var(--good)' : undefined }}>{remaining}</span></div>
        </div>
      </div>
      <div className="progress"><div style={{ width: `${Math.min(100, (used / POINT_BUY_BUDGET) * 100)}%` }} /></div>
      <div className="scroll-x">
        <table className="tbl">
          <thead><tr><th>Caratteristica</th><th>Base</th><th>Costo</th><th>Background</th><th>Altri bonus</th><th>Totale</th><th>Mod.</th></tr></thead>
          <tbody>
            {ABILITIES.map((a) => {
              const s = d.scores[a];
              const next = c.pointBuy[a] + 1;
              const nextCost = (POINT_BUY_COST[next] ?? 99) - (POINT_BUY_COST[c.pointBuy[a]] ?? 0);
              return (
                <tr key={a}>
                  <td><strong>{abilityName(a)}</strong> <small>{abilityShort(a)}</small></td>
                  <td><Stepper value={c.pointBuy[a]} min={8} max={15} label={abilityName(a)} disabledInc={nextCost > remaining} onChange={(v) => setScore(a, v)} /></td>
                  <td className="mono">{POINT_BUY_COST[c.pointBuy[a]]} pt</td>
                  <td className="mono">{s.background ? `+${s.background}` : '—'}</td>
                  <td className="mono">{s.feats ? `+${s.feats} talenti` : '—'}</td>
                  <td className="mono"><strong>{s.total}</strong></td>
                  <td className="mono"><strong>{fmt(mod(s.total))}</strong></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <table className="tbl costi"><caption>Quanto costa ogni punteggio</caption>
        <tbody>
          <tr><th scope="row">Punteggio</th>{[8, 9, 10, 11, 12, 13, 14, 15].map((n) => <td key={n} className="mono">{n}</td>)}</tr>
          <tr><th scope="row">Punti</th>{[8, 9, 10, 11, 12, 13, 14, 15].map((n) => <td key={n} className="mono">{POINT_BUY_COST[n]}</td>)}</tr>
        </tbody></table>
      {levelChoiceLevels(c.level).length > 0 && (
        <>
          <h3>Aumenti di livello</h3>
          <div className="list">{levelChoiceLevels(c.level).map((l) => <LevelChoiceEditor key={l} c={c} set={set} level={l} />)}</div>
        </>
      )}
      <Summary rows={ABILITIES.map((a) => [abilityName(a), `${d.scores[a].total} (${fmt(d.mods[a])})`] as [string, string])} />
    </div>
  );
}
