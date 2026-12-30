import { useMemo } from 'react';
import { ABILITIES, type Character } from '../../types';
import { SPELL_BY_ID, abilityName, abilityShort, languageName, skillName, speciesById, subclassById } from '../../data';
import { backgroundOf, derive, fmt, ftToM, lbToKg, spellNumbers } from '../../rules/engine';
import { armorTrainingName } from '../../rules/names';
import { RichText } from '../ui';
import { artUrl } from '../../art/art';
import { displayName } from '../../state/name';

/** Versione stampabile della scheda (usata da «PDF / Stampa» tramite la stampa del browser). */
export function PrintSheet({ c }: { c: Character }) {
  const d = useMemo(() => derive(c), [c]);
  const sc = subclassById(c.subclassId);
  const bg = backgroundOf(c);
  const ids = [...new Set([...c.cantrips, ...c.prepared, ...d.alwaysPrepared.map((a) => a.id)])];
  const spells = ids.map((id) => SPELL_BY_ID.get(id) ?? c.customSpells.find((s) => s.id === id)).filter(Boolean).sort((a, b) => a!.level - b!.level || a!.name.it.localeCompare(b!.name.it));
  return (
    <div className="print-only print-sheet">
      <header className="p-head">
        <span className="p-portrait"><img src={artUrl('vithangor-reading', true)} alt="" /></span>
        <div style={{ flex: 1 }}>
          <h2 className="p-name">{displayName(c.name)}</h2>
          <div>Chierico {d.level}{sc && d.level >= 3 ? `, ${sc.name.it}` : ''}. {speciesById(c.speciesId).name.it}, background {bg?.name ?? '—'}</div>
          <div>Divinità: {c.deity.name || '—'}{c.deity.title ? `, ${c.deity.title}` : ''}. Allineamento: {c.alignment}</div>
        </div>
        <small>D&D 5.5 (regole 2024)</small>
      </header>
      <section className="p-stats">
        {[['PF max', d.hpMax], ['PF attuali', Math.min(c.state.hpCurrent, d.hpMax)], ['CA', d.ac], ['Iniziativa', fmt(d.initiative)], ['Velocità', ftToM(d.speedFt)], ['Competenza', fmt(d.pb)], ['CD inc.', d.spellDc], ['Attacco inc.', fmt(d.spellAttack)], ['Perc. passiva', d.passivePerception], ['Dadi Vita', `${d.level}d8`]].map(([k, v]) => (
          <div key={String(k)} className="p-box"><small>{k}</small><b>{v}</b></div>
        ))}
      </section>
      <section className="p-cols">
        <div>
          <h3>Caratteristiche e tiri salvezza</h3>
          <table><tbody>{ABILITIES.map((a) => <tr key={a}><td>{abilityName(a)}</td><td>{d.scores[a].total}</td><td>{fmt(d.mods[a])}</td><td>TS {fmt(d.saves[a].bonus)}{d.saves[a].proficient ? ' ●' : ''}</td></tr>)}</tbody></table>
          <h3>Abilità</h3>
          <table><tbody>{d.skills.map((s) => <tr key={s.id}><td>{s.expertise ? '◆' : s.proficient ? '●' : '○'} {s.name} <small>({abilityShort(s.ability)})</small></td><td>{fmt(s.bonus)}</td></tr>)}</tbody></table>
        </div>
        <div>
          <h3>Attacchi</h3>
          <table><tbody>{d.attacks.map((a) => <tr key={a.key}><td>{a.name}</td><td>{fmt(a.bonus)}</td><td>{a.damage}</td></tr>)}<tr><td>Attacco con incantesimo</td><td>{fmt(d.spellAttack)}</td><td>CD {d.spellDc}</td></tr></tbody></table>
          <h3>Risorse</h3>
          <p>Slot: {d.slotsMax.map((n, i) => `${i + 1}º ${n - (c.state.slotsExpended[i] ?? 0)}/${n}`).join(', ')}</p>
          {d.resources.map((r) => <p key={r.key}>{r.label}: {r.max - r.used}/{r.max}</p>)}
          <h3>Competenze</h3>
          <p>Armature: {d.armorTraining.map(armorTrainingName).join(', ')}. Armi: {d.weaponProfs.join(', ')}</p>
          <p>Strumenti: {d.tools.map(skillName).join(', ') || '—'}</p>
          <p>Lingue: {[...c.languages.map(languageName), c.extraLanguages].filter(Boolean).join(', ')}</p>
          <p>Scurovisione {ftToM(d.darkvisionFt)}, resistenza al veleno</p>
        </div>
      </section>
      <h3>Incantesimi</h3>
      <table className="p-spells"><thead><tr><th>Liv.</th><th>Nome</th><th>Tempo</th><th>Gittata</th><th>Durata</th><th>Effetto</th></tr></thead>
        <tbody>{spells.map((s) => {
          const n = spellNumbers(s!, s!.level, d.level, d.mods.wis, d.potentSpellcasting);
          return <tr key={s!.id}><td>{s!.level || 'T'}</td><td>{s!.name.it}{s!.concentration ? ' (C)' : ''}{s!.ritual ? ' (R)' : ''}{d.alwaysPrepared.some((a) => a.id === s!.id) ? ' ★' : ''}</td><td>{s!.castingTime.it}</td><td>{s!.range.it}</td><td>{s!.duration.it}</td><td>{[s!.saves.length ? `TS CD ${d.spellDc}` : '', s!.attack ? `Att. ${fmt(d.spellAttack)}` : '', ...n.damage.map((x) => x.text), n.healing ? `Cura ${n.healing}` : ''].filter(Boolean).join(', ')}</td></tr>;
        })}</tbody></table>
      <small>★ sempre preparato, (C) concentrazione, (R) rituale</small>
      {d.magicInitiate.map((m) => (
        <div key={m.key}>
          <h3>{m.label} <small>({abilityName(m.ability)}, CD {m.dc}, attacco {fmt(m.attack)})</small></h3>
          <p>{[...m.cantrips, m.spell].filter(Boolean).map((id) => SPELL_BY_ID.get(id!)?.name.it ?? id).join(', ')}{m.spell ? `. Lancio gratuito: ${m.freeUsed ? 'usato' : 'disponibile'} (1 per riposo lungo)` : ''}</p>
        </div>
      ))}
      <h3>Capacità e tratti</h3>
      <ul className="p-feat">
        {d.features.map((f) => <li key={f.id}><b>{f.name.it}</b> (liv. {f.unlockLevel})</li>)}
        {d.speciesTraits.map((t) => <li key={t.id}><b>{t.name.it}</b>: {t.effect?.it ?? ''}</li>)}
      </ul>
      <h3>Inventario</h3>
      <p>{c.inventory.map((i) => `${i.name}${i.qty > 1 ? ` ×${i.qty}` : ''}${i.equipped ? ' (E)' : ''}`).join(', ') || '—'}</p>
      <p>Monete: {c.coins.pp} mp, {c.coins.gp} mo, {c.coins.ep} me, {c.coins.sp} ma, {c.coins.cp} mr. Peso: {lbToKg(d.carriedLb)} su {lbToKg(d.capacityLb)}</p>
      <section className="p-cols">
        <div><h3>Personalità</h3><p>{c.personality}</p><h3>Ideali</h3><p>{c.ideals}</p></div>
        <div><h3>Legami</h3><p>{c.bonds}</p><h3>Difetti</h3><p>{c.flaws}</p></div>
      </section>
      {c.appearance && <><h3>Aspetto</h3><p>{c.appearance}</p></>}
      <h3>Storia</h3>
      <RichText text={c.backstory} />
      {c.deity.name && <><h3>{c.deity.name}{c.deity.title ? `, ${c.deity.title}` : ''}</h3><p>{c.deity.description}</p><p><i>{c.deity.relationship}</i></p></>}
      {c.notes && <><h3>Note</h3><RichText text={c.notes} /></>}
    </div>
  );
}
