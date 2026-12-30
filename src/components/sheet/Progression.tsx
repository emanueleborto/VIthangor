// Il passaggio di livello: prima si vede che cosa si sblocca, poi si sale.
import { useMemo, useState } from 'react';
import { SPELL_BY_ID } from '../../data';
import { withLog } from '../../rules/rest';
import { changeLevel, milestones, optimized, whatChanges } from '../../state/vithangor';
import { FeatureBody } from '../shared';
import { Voce } from '../pagine/Privilegi';
import { Modal } from '../ui';
import type { TabProps } from './types';

export function Progression({ c, set, onClose }: Pick<TabProps, 'c' | 'set'> & { onClose: () => void }) {
  const [from, start] = useState(c);
  const [level, select] = useState(Math.min(20, c.level + 1));
  const [done, finish] = useState(false);
  const next = useMemo(() => changeLevel(from, level), [from, level]);
  const g = useMemo(() => whatChanges(from, level), [from, level]);
  const same = level === from.level, up = level > from.level;
  const custom = !done && JSON.stringify(c.prepared) !== JSON.stringify(optimized(c.level).prepared);
  const spells = g.spells.map((id) => SPELL_BY_ID.get(id)?.name.it).filter(Boolean);
  const leaving = g.leaving.map((id) => SPELL_BY_ID.get(id)?.name.it).filter(Boolean);
  let i = 0;
  const step = () => ({ animationDelay: `${(done ? 0 : 260) + 70 * i++}ms` });
  const apply = () => { set((x) => withLog(changeLevel(x, level), { type: 'note', text: `Progressione applicata: livello ${level}.` })); finish(true); };
  const again = () => { start(c); select(Math.min(20, c.level + 1)); finish(false); };
  return (
    <Modal open onClose={onClose} className={`salita ${done ? 'fatta' : ''}`} title={<h2>{done ? `Ora sei al livello ${level}` : from.level < 20 ? 'Aumenta livello' : 'Rivedi il livello'}</h2>} footer={done ? <>
      {level < 20 && <button className="btn" onClick={again}>Vai al livello {level + 1}</button>}
      <button className="btn primary" onClick={onClose}>Torna alla scheda</button>
    </> : <>
      <button className="btn" onClick={onClose}>Annulla</button>
      <button className="btn primary" disabled={same && !custom} onClick={apply}>{same ? 'Ripristina preparazione' : up ? `Sali al livello ${level}` : `Scendi al livello ${level}`}</button>
    </>}>
      <div className="salita-numeri" key={`${from.level}-${level}`} aria-hidden="true">
        {!same && <span className="prima">{from.level}</span>}
        <svg viewBox="0 0 200 26" preserveAspectRatio="none"><path d="M2 15C40 9 92 12 128 11S180 8 198 13C176 17 150 16 118 18S34 21 2 15Z" /></svg>
        <span className="dopo">{level}</span>
      </div>
      <p className="salita-sunto">{milestones[level - 1]}</p>
      <div key={`${level}-${done}`} className="salita-lista">
        {g.features.length > 0 && <section><h3 className="sale" style={step()}>{done ? 'Sbloccati' : 'Sblocchi'}</h3>
          {g.features.map((f) => <Voce key={f.id} name={f.name.it} note={level - from.level > 1 ? `${f.unlockLevel}º` : undefined} style={step()}><FeatureBody f={f} /></Voce>)}</section>}
        {spells.length > 0 && <section className="sale" style={step()}><h3>Nuove magie</h3><p>{spells.join(', ')}</p></section>}
        {leaving.length > 0 && <section className="sale" style={step()}><h3>Magie che escono</h3><p>{leaving.join(', ')}</p></section>}
        {g.numbers.length > 0 && <section><h3 className="sale" style={step()}>Numeri che cambiano</h3>
          <dl className="salita-dati">{g.numbers.map((n) => <div key={n.label} className="sale" style={step()}><dt>{n.label}</dt><dd><s>{n.from}</s><b>{n.to}</b></dd></div>)}</dl></section>}
      </div>
      {!done && <>
        {custom && <div className="alert warn">La lista personalizzata di incantesimi verrà sostituita da quella consigliata.</div>}
        {level < from.level && <div className="alert warn">Scendendo di livello perdi gli slot e i Dadi Vita in eccesso. Esporta prima una copia di sicurezza.</div>}
        <details className="salita-altro" open={from.level === 20 || undefined}>
          <summary>Scegli un altro livello</summary>
          <label className="field">Livello
            <select value={level} onChange={(e) => select(Number(e.target.value))}>{milestones.map((_, n) => <option value={n + 1} key={n}>Livello {n + 1}</option>)}</select>
          </label>
          <p><strong>Preparazione consigliata, {next.prepared.length} incantesimi:</strong> {next.prepared.map((id) => SPELL_BY_ID.get(id)?.name.it).join(', ')}.</p>
          <small>Conserva inventario, note e risorse spese. Non effettua un riposo.</small>
        </details>
      </>}
    </Modal>
  );
}
