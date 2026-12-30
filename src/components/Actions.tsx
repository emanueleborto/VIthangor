// I comandi sempre a portata: una barra nera in alto sul computer, sopra la navigazione sul telefono.
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import type { Character } from '../types';
import type { Derived } from '../rules/engine';
import { Icon, type IconName } from './art/Icon';
import { Modal } from './ui';
import { ConcentrationDialog, DiceDialog, HpDialog, RestDialog } from './sheet/dialogs';
import { Progression } from './sheet/Progression';
import { LogTab } from './sheet/TabsB';
import type { SetFn, TabProps } from './sheet/types';

export type Action = 'danni' | 'cure' | 'temporanei' | 'dado' | 'breve' | 'lungo' | 'concentrazione' | 'registro' | 'livello' | 'altro';
const Ctx = createContext<(a: Action) => void>(() => { /* fuori dalla scheda */ });
export const useAction = () => useContext(Ctx);

export function ActionsProvider({ c, d, set, children }: { c: Character; d: Derived; set: SetFn; children: ReactNode }) {
  const [open, show] = useState<Action | null>(null);
  const close = useCallback(() => show(null), []);
  const p: TabProps & { onClose: () => void } = useMemo(() => ({ c, d, set, onClose: close }), [c, d, set, close]);
  return (
    <Ctx.Provider value={show}>
      {children}
      {open === 'danni' && <HpDialog {...p} kind="damage" />}
      {open === 'cure' && <HpDialog {...p} kind="heal" />}
      {open === 'temporanei' && <HpDialog {...p} kind="temp" />}
      {open === 'dado' && <DiceDialog {...p} />}
      {open === 'breve' && <RestDialog {...p} kind="short" />}
      {open === 'lungo' && <RestDialog {...p} kind="long" />}
      {open === 'concentrazione' && <ConcentrationDialog {...p} />}
      {open === 'registro' && <Modal open wide title="Registro" onClose={close}><LogTab c={c} d={d} set={set} /></Modal>}
      {open === 'livello' && <Progression c={c} set={set} onClose={close} />}
      {open === 'altro' && <Modal open title="Altre azioni" onClose={close}><div className="altre">{MORE.map(([a, icon, t]) => <button key={a} onClick={() => show(a)} disabled={blocked(a, d)}><Icon name={icon} size={22} />{t}</button>)}</div></Modal>}
    </Ctx.Provider>
  );
}

const MORE: [Action, IconName, string][] = [['temporanei', 'temporanei', 'PF temporanei'], ['breve', 'riposobreve', 'Riposo breve'], ['lungo', 'riposolungo', 'Riposo lungo'], ['concentrazione', 'concentrazione', 'Concentrazione'], ['registro', 'registro', 'Registro']];
const blocked = (a: Action, d: Derived) => d.dead && ['danni', 'cure', 'temporanei', 'breve', 'lungo'].includes(a);

export function QuickBar({ c, d }: { c: Character; d: Derived }) {
  const act = useAction();
  const hp = Math.min(c.state.hpCurrent, d.hpMax);
  const b = (a: Action, text: string, cls = '') => <button className={cls} onClick={() => act(a)} disabled={blocked(a, d)}>{text}</button>;
  return (
    <div className="quickbar no-print" role="group" aria-label="Comandi di gioco">
      <p className={`qb-pf ${hp <= d.hpMax / 4 ? 'critico' : ''}`} data-pf><span>PF</span><b>{hp}</b><small>/{d.hpMax}{c.state.hpTemp > 0 && ` +${c.state.hpTemp}`}</small></p>
      {b('danni', 'Danni', 'rosso')}{b('cure', 'Cure')}{b('temporanei', 'PF temporanei', 'largo')}{b('dado', 'Tira un dado')}
      <i className="largo" />
      {b('breve', 'Riposo breve', 'largo')}{b('lungo', 'Riposo lungo', 'largo')}
      <button className={`largo ${c.state.concentration ? 'attiva' : ''}`} onClick={() => act('concentrazione')}>{c.state.concentration ? <><span className="sr-only">Concentrazione: </span>{c.state.concentration.name}</> : 'Concentrazione'}</button>
      {b('registro', 'Registro', 'largo')}
      <button className="stretto" onClick={() => act('altro')}>Altro</button>
    </div>
  );
}
