// Tutti i privilegi in un colpo d'occhio: solo il nome, e la spiegazione si apre sotto.
import { useMemo, type ReactNode } from 'react';
import { derive } from '../../rules/engine';
import { miInstances } from '../../rules/magicInitiate';
import { changeLevel } from '../../state/vithangor';
import { FeatureBody, TraitBody } from '../shared';
import { MagicInitiateCard } from '../spells/MagicInitiate';
import { RichText } from '../ui';
import type { PageProps } from './parts';

export function Voce({ name, note, children, style }: { name: string; note?: string; children: ReactNode; style?: React.CSSProperties }) {
  return <details className="voce" style={style}><summary><span>{name}</span>{note && <small>{note}</small>}</summary><div className="voce-testo">{children}</div></details>;
}

export function Privilegi({ c, d, set }: PageProps) {
  const next = useMemo(() => {
    const had = new Set(d.features.map((f) => f.id));
    return derive(changeLevel(c, 20)).features.filter((f) => !had.has(f.id)).sort((a, b) => a.unlockLevel - b.unlockLevel);
  }, [c, d]);
  const of = (origin: string) => d.features.filter((f) => f.origin === origin).map((f) => (
    <Voce key={f.id} name={f.name.it} note={`${f.unlockLevel}º`}>
      <FeatureBody f={f} c={c} set={set} />
      {f.id === 'feat-magic-initiate' && miInstances(c).map((i) => <MagicInitiateCard key={i.key} c={c} set={set} instKey={i.key} />)}
    </Voce>
  ));
  const other = c.background?.kind === 'custom' ? c.background.custom.otherFeatures : '';
  const groups: [string, ReactNode[]][] = [
    ['Chierico', of('class')],
    ['Dominio dell’Inganno', of('subclass')],
    ['Nano', d.speciesTraits.map((t) => <Voce key={t.id} name={t.name.it}><TraitBody t={t} /></Voce>)],
    ['Talenti', of('feat')],
    ['Background', other ? [<Voce key="bg" name="Altre capacità"><RichText text={other} /></Voce>] : []],
  ];
  return (
    <section id="privilegi" className="privilegi" aria-labelledby="priv-t">
      <div className="sez-testa"><h2 id="priv-t">Privilegi</h2><p>Tocca un nome per leggere la spiegazione.</p></div>
      <div className="priv-gruppi">
        {groups.filter(([, x]) => x.length).map(([t, x]) => <section key={t} aria-label={t}><h3>{t}</h3>{x}</section>)}
      </div>
      {next.length > 0 && (
        <details className="priv-dopo">
          <summary><span>Ai prossimi livelli</span><small>{next.length}</small></summary>
          <div className="priv-gruppi">{next.map((f) => <Voce key={f.id} name={f.name.it} note={`${f.unlockLevel}º`}><FeatureBody f={f} /></Voce>)}</div>
        </details>
      )}
    </section>
  );
}
