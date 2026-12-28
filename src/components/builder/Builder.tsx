// Builder guidato: un passaggio per schermata, con indirizzo proprio (Indietro del browser e refresh funzionano).
import { useEffect, useMemo, useRef } from 'react';
import { useStore } from '../../state/store';
import { derive } from '../../rules/engine';
import { builderProgress, checkStep, STEPS } from '../../rules/validation';
import { navigate } from '../../state/router';
import type { Character } from '../../types';
import { Panel } from '../ui';
import { Icon, Relic, type IconName, type RelicName } from '../art/Icon';
import { Portrait } from '../portrait/Portrait';
import { StepClass, StepInfo, StepSpecies } from './StepsA';
import { StepAbilities, StepBackground } from './StepsB';
import { StepDeity, StepEquipment, StepSpells, StepStory, StepSummary } from './StepsC';

export interface StepProps { c: Character; set: (fn: (c: Character) => Character) => void }

const STEP_ICON: IconName[] = ['identita', 'specie', 'classe', 'background', 'd20', 'magia', 'equipaggiamento', 'divinita', 'storia', 'riepilogo'];
const STEP_RELIC: RelicName[] = ['scalpello', 'scalpello', 'armi', 'chiavi', 'dado', 'amuleto', 'zaino', 'amuleto', 'tomo', 'scalpello'];
const COMPONENTS = [StepInfo, StepSpecies, StepClass, StepBackground, StepAbilities, StepSpells, StepEquipment, StepDeity, StepStory, StepSummary];

export function Builder({ step: rawStep }: { step: number }) {
  const { active, update } = useStore();
  const c = active!;
  const step = Math.min(Math.max(0, rawStep), STEPS.length - 1);
  // ricorda l'ultimo passaggio aperto, per riprendere da lì con «Continua»
  useEffect(() => { if (c.builderStep !== step) update((x) => ({ ...x, builderStep: step })); }, [step, c.builderStep, update]);
  // sul telefono i passaggi scorrono in orizzontale: quello aperto resta sempre in vista
  const strip = useRef<HTMLElement>(null);
  useEffect(() => {
    const nav = strip.current, on = nav?.querySelector<HTMLElement>('.on');
    if (nav && on && nav.scrollWidth > nav.clientWidth) nav.scrollTo({ left: on.offsetLeft - nav.offsetLeft - (nav.clientWidth - on.offsetWidth) / 2 });
  }, [step]);
  const goto = (s: number) => navigate({ name: 'builder', id: c.id, step: s });
  const checks = useMemo(() => STEPS.map((_, i) => checkStep(c, i)), [c]);
  const pct = useMemo(() => builderProgress(c), [c]);
  const d = useMemo(() => derive(c), [c]);
  const Comp = COMPONENTS[step];
  const cur = checks[step];

  return (
    <main className="page">
      <div className="builder">
        <aside className="builder-side" aria-label="Passaggi della creazione">
          <div className="row" style={{ flexWrap: 'nowrap' }}>
            <figure className="ritratto ritratto-riga"><Portrait portrait={c.portrait} name={c.name} /></figure>
            <div className="grow">
              <strong style={{ fontFamily: 'var(--font-display)', fontSize: 'var(--step-2)', display: 'block', lineHeight: 1.1 }}>{c.name}</strong>
              <small className="muted">Chierico {d.level}. PF {d.hpMax}, CA {d.ac}, CD {d.spellDc}</small>
            </div>
          </div>
          <div>
            <div className="row between"><small className="muted">Completamento</small><small className="mono">{pct}%</small></div>
            <div className="progress" role="progressbar" aria-label="Completamento della creazione" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}><div style={{ width: `${pct}%` }} /></div>
          </div>
          <nav className="steps" ref={strip}>
            {STEPS.map((s, i) => {
              const st = i === STEPS.length - 1 ? '' : checks[i].errors.length ? 'err' : 'ok';
              return (
                <button key={s.id} className={`step-btn ${i === step ? 'on' : ''} ${st}`} onClick={() => goto(i)} aria-current={i === step ? 'step' : undefined}>
                  <span className="step-ico" aria-hidden="true"><Icon name={STEP_ICON[i]} size={22} /></span>
                  <span className="step-label">{s.title}</span>
                  {st === 'ok' && <span className="fatto" aria-hidden="true"><Icon name="spunta" size={15} /></span>}
                  {st && <span className="sr-only">{st === 'ok' ? ' (completato)' : ' (da completare)'}</span>}
                </button>
              );
            })}
          </nav>
        </aside>
        <Panel>
          <header className="step-head">
            <div className="grow">
              <span className="step-count">Passaggio {step + 1} di {STEPS.length}</span>
              <h1>{STEPS[step].title}</h1>
              <p>{STEPS[step].help}</p>
            </div>
            <Relic key={step} name={STEP_RELIC[step]} size={128} />
          </header>
          <Comp c={c} set={update} />
          {(cur.errors.length > 0 || cur.warnings.length > 0) && <hr className="divider" />}
          <div className="stack" style={{ gap: 'var(--s2)' }}>
            {cur.errors.map((e) => <div key={e} className="alert err">{e}</div>)}
            {cur.warnings.map((w) => <div key={w} className="alert warn">{w}</div>)}
          </div>
          <div className="nav-foot">
            <button className="btn" disabled={step === 0} onClick={() => goto(step - 1)}><Icon name="indietro" size={16} />Indietro</button>
            {step < STEPS.length - 1 && <button className="btn primary" onClick={() => goto(step + 1)}>{cur.errors.length ? 'Avanti, lo completo dopo' : 'Avanti'}<Icon name="avanti" size={16} /></button>}
          </div>
        </Panel>
      </div>
    </main>
  );
}
