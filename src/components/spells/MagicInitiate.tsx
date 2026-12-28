// Iniziato alla Magia: pannello guidato (lista → 2 trucchetti → 1 incantesimo → caratteristica → riepilogo)
// e riquadro di riepilogo riutilizzato nel builder, nel Sali di livello e nella scheda.
import { useMemo, useState } from 'react';
import type { Character, MagicInitiateChoice, MiList, SpellData } from '../../types';
import { SCHOOLS, SPELL_BY_ID, abilityName } from '../../data';
import { derive, fmt } from '../../rules/engine';
import {
  freeMiLists, MI_LIST_LABEL, MI_LISTS, miHasSelections, miInstances, miLabel, miListOf, miPool, setMiChoice, validateMiChoice, type MiInstance,
} from '../../rules/magicInitiate';
import { useStore } from '../../state/store';
import { ConfirmDialog, Modal } from '../ui';
import { SpellDetail, SpellTags } from '../shared';
import { Icon } from '../art/Icon';

type SetFn = (fn: (c: Character) => Character) => void;
const STEPS = ['Lista', 'Trucchetti', 'Incantesimo', 'Caratteristica', 'Riepilogo'] as const;
const ABILS = ['int', 'wis', 'cha'] as const;
const nameOf = (id: string | null | undefined) => (id ? SPELL_BY_ID.get(id)?.name.it ?? id : '—');

function SpellPickRow({ s, checked, disabled, multi, onToggle, group }: { s: SpellData; checked: boolean; disabled: boolean; multi: boolean; onToggle: () => void; group: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className={`mi-row ${checked ? 'on' : ''}`}>
      <label className="mi-pick">
        <input type={multi ? 'checkbox' : 'radio'} name={group} checked={checked} disabled={disabled} onChange={onToggle} aria-label={`Scegli ${s.name.it}`} />
        <span className="grow"><strong>{s.name.it}</strong> <small className="muted">{s.name.en}, {SCHOOLS[s.school] ?? s.school}</small></span>
        <SpellTags s={s} />
      </label>
      <button className="btn ghost small" onClick={() => setOpen(!open)} aria-expanded={open}>{open ? 'Chiudi' : 'Leggi'}</button>
      {open && <div className="mi-detail"><SpellDetail s={s} /></div>}
    </div>
  );
}

/** Pannello guidato in 5 passi. `taken` sono le liste già usate dalle altre istanze del talento. */
export function MagicInitiateWizard({ c, inst, onConfirm, onClose }: { c: Character; inst: MiInstance; onConfirm: (choice: MagicInitiateChoice) => void; onClose: () => void }) {
  const d = useMemo(() => derive(c), [c]);
  const free = freeMiLists(c, inst.key);
  const taken = MI_LISTS.filter((l) => !free.includes(l));
  const [draft, setDraft] = useState<MagicInitiateChoice>(() => ({ ...inst.choice, list: inst.fixedList ?? inst.choice.list ?? (free.length === 1 ? free[0] : null) }));
  const [step, setStep] = useState(() => (inst.fixedList ? 1 : 0));
  const [pendingList, setPendingList] = useState<MiList | null>(null);
  const [q, setQ] = useState('');
  const list = draft.list;
  const errors = validateMiChoice(draft, inst.fixedList, taken);
  const stepOk = [
    !!list && !taken.includes(list),
    draft.cantrips.length === 2,
    !!draft.spell,
    true,
    errors.length === 0,
  ];
  const match = (s: SpellData) => !q || `${s.name.it} ${s.name.en}`.toLowerCase().includes(q.toLowerCase());
  const pickList = (l: MiList) => {
    if (l === list) return;
    if (miHasSelections(draft)) setPendingList(l);
    else setDraft({ ...draft, list: l });
  };
  const toggleCantrip = (id: string) => setDraft((x) => ({ ...x, cantrips: x.cantrips.includes(id) ? x.cantrips.filter((y) => y !== id) : x.cantrips.length < 2 ? [...x.cantrips, id] : x.cantrips }));
  const mod = (a: typeof ABILS[number]) => d.mods[a];

  const body = (() => {
    if (step === 0) return (
      <div className="stack">
        <p>Scegli la lista da cui impari i due trucchetti e l'incantesimo di 1º livello. Il talento si può prendere più volte, ma ogni volta con una lista diversa.</p>
        {inst.fixedList && <div className="alert info">Il tuo background concede Iniziato alla magia con la lista del {MI_LIST_LABEL[inst.fixedList].toLowerCase()}.</div>}
        <div className="mi-lists" role="radiogroup" aria-label="Lista di incantesimi">
          {MI_LISTS.map((l) => {
            const blocked = (!!inst.fixedList && l !== inst.fixedList) || taken.includes(l);
            return (
              <button key={l} role="radio" aria-checked={list === l} className={`mi-list ${list === l ? 'on' : ''}`} disabled={blocked} onClick={() => pickList(l)}>
                <Icon name={l === 'wizard' ? 'studiare' : l === 'druid' ? 'destrezza' : 'classe'} size={36} />
                <strong>{MI_LIST_LABEL[l]}</strong>
                <small>{miPool(l, 0).length} trucchetti, {miPool(l, 1).length} incantesimi di 1º livello</small>
                {taken.includes(l) && <small className="mi-note">Già scelta per un altro Iniziato alla magia</small>}
              </button>
            );
          })}
        </div>
        {pendingList && (
          <div className="alert warn" role="alert">
            Cambiando lista perdi i trucchetti e l'incantesimo già scelti ({[...draft.cantrips, draft.spell].filter(Boolean).map(nameOf).join(', ')}).
            <div className="row" style={{ marginTop: 8 }}>
              <button className="btn small" onClick={() => setPendingList(null)}>Mantieni la lista del {list ? MI_LIST_LABEL[list] : ''}</button>
              <button className="btn small danger" onClick={() => { setDraft({ ...draft, list: pendingList, cantrips: [], spell: null }); setPendingList(null); }}>Passa alla lista del {MI_LIST_LABEL[pendingList].toLowerCase()}</button>
            </div>
          </div>
        )}
      </div>
    );
    if (!list) return null;
    if (step === 1) return (
      <div className="stack">
        <div className="row between"><p style={{ margin: 0 }}>Scegli <strong>2 trucchetti</strong> dalla lista del {MI_LIST_LABEL[list].toLowerCase()}. Si lanciano senza slot.</p><span className={`badge ${draft.cantrips.length === 2 ? 'ok' : ''}`}>{draft.cantrips.length} di 2</span></div>
        <input type="search" placeholder="Cerca un trucchetto…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Cerca un trucchetto" />
        <div className="mi-pool">
          {miPool(list, 0).filter(match).map((s) => {
            const on = draft.cantrips.includes(s.id);
            return <SpellPickRow key={s.id} s={s} group="mi-cantrips" multi checked={on} disabled={!on && draft.cantrips.length >= 2} onToggle={() => toggleCantrip(s.id)} />;
          })}
        </div>
      </div>
    );
    if (step === 2) return (
      <div className="stack">
        <p style={{ margin: 0 }}>Scegli <strong>1 incantesimo di 1º livello</strong> dalla lista del {MI_LIST_LABEL[list].toLowerCase()}. Lo hai sempre preparato: puoi lanciarlo una volta senza slot (torna con un riposo lungo) oppure con i tuoi slot.</p>
        <input type="search" placeholder="Cerca un incantesimo…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Cerca un incantesimo" />
        <div className="mi-pool">
          {miPool(list, 1).filter(match).map((s) => <SpellPickRow key={s.id} s={s} group="mi-spell" multi={false} checked={draft.spell === s.id} disabled={false} onToggle={() => setDraft({ ...draft, spell: s.id })} />)}
        </div>
      </div>
    );
    if (step === 3) return (
      <div className="stack">
        <p style={{ margin: 0 }}>Scegli la caratteristica da incantatore per gli incantesimi di questo talento.</p>
        <div className="mi-lists" role="radiogroup" aria-label="Caratteristica da incantatore">
          {ABILS.map((a) => (
            <button key={a} role="radio" aria-checked={draft.ability === a} className={`mi-list ${draft.ability === a ? 'on' : ''}`} onClick={() => setDraft({ ...draft, ability: a })}>
              <strong>{abilityName(a)}</strong>
              <small>Modificatore {fmt(mod(a))}</small>
              <small>CD {8 + d.pb + mod(a)}, attacco {fmt(d.pb + mod(a))}</small>
            </button>
          ))}
        </div>
      </div>
    );
    return (
      <div className="stack">
        <dl className="mi-summary">
          <div><dt>Talento</dt><dd>{miLabel(list)}</dd></div>
          <div><dt>Trucchetti</dt><dd>{draft.cantrips.map(nameOf).join(', ') || '—'}</dd></div>
          <div><dt>Incantesimo di 1º livello</dt><dd>{nameOf(draft.spell)}</dd></div>
          <div><dt>Caratteristica</dt><dd>{abilityName(draft.ability)}, CD {8 + d.pb + mod(draft.ability)}, attacco {fmt(d.pb + mod(draft.ability))}</dd></div>
        </dl>
        <ul className="mi-rules">
          <li>I trucchetti si lanciano sempre, senza slot.</li>
          <li>{nameOf(draft.spell)} è sempre preparato: un lancio gratuito per riposo lungo, oppure con gli slot che possiedi.</li>
          <li>Gli incantesimi da chierico restano come sono: questi compaiono in una sezione separata.</li>
          <li>Quando sali di livello puoi sostituire uno di questi incantesimi con un altro dello stesso livello e della stessa lista.</li>
        </ul>
        {errors.map((e) => <div key={e} className="alert err">{e}</div>)}
      </div>
    );
  })();

  return (
    <Modal open onClose={onClose} wide title={<h2 style={{ margin: 0 }}>{miLabel(list)}</h2>}
      footer={<>
        <button className="btn" onClick={() => (step === 0 || (step === 1 && inst.fixedList) ? onClose() : (setStep(step - 1), setQ('')))}>{step === 0 || (step === 1 && inst.fixedList) ? 'Annulla' : 'Indietro'}</button>
        {step < 4
          ? <button className="btn primary" disabled={!stepOk[step]} onClick={() => { setStep(step + 1); setQ(''); }}>Avanti</button>
          : <button className="btn primary" disabled={errors.length > 0} onClick={() => onConfirm(draft)}>Conferma</button>}
      </>}>
      <ol className="mi-steps" aria-label="Passaggi">
        {STEPS.map((t, i) => <li key={t} className={i === step ? 'on' : i < step ? 'done' : ''} aria-current={i === step ? 'step' : undefined}>{t}</li>)}
      </ol>
      {body}
    </Modal>
  );
}

/** Riquadro di un'istanza: cosa è stato scelto, eventuali problemi e il pulsante per configurarla. */
export function MagicInitiateCard({ c, set, instKey, autoOpen = false }: { c: Character; set: SetFn; instKey: string; autoOpen?: boolean }) {
  const { toast } = useStore();
  const inst = miInstances(c).find((i) => i.key === instKey);
  const [open, setOpen] = useState(autoOpen && !!inst && !miHasSelections(inst.choice));
  if (!inst) return null;
  const others = miInstances(c).filter((i) => i.key !== inst.key).map(miListOf).filter((l): l is MiList => !!l);
  const errors = validateMiChoice(inst.choice, inst.fixedList, others);
  const list = miListOf(inst);
  const done = errors.length === 0;
  return (
    <div className={`mi-card ${done ? 'done' : 'todo'}`}>
      <div className="row between">
        <div><strong>{miLabel(list)}</strong> <small className="muted">{inst.source}</small></div>
        <button className={`btn small ${done ? '' : 'primary'}`} onClick={() => setOpen(true)}>{done ? 'Modifica' : 'Configura'}</button>
      </div>
      {miHasSelections(inst.choice)
        ? <p className="mi-line">Trucchetti: {inst.choice.cantrips.map(nameOf).join(', ') || '—'}. 1º livello: {nameOf(inst.choice.spell)}. {abilityName(inst.choice.ability)}</p>
        : <p className="mi-line muted">Nessuna scelta ancora: apri il pannello per scegliere lista, trucchetti e incantesimo.</p>}
      {!done && miHasSelections(inst.choice) && errors.map((e) => <div key={e} className="alert err">{e}</div>)}
      {open && (
        <MagicInitiateWizard c={c} inst={inst} onClose={() => setOpen(false)} onConfirm={(choice) => {
          set((x) => setMiChoice(x, inst.key, choice));
          setOpen(false);
          toast(`${miLabel(choice.list)} configurato.`, 'good');
        }} />
      )}
    </div>
  );
}

/**
 * Chiede conferma prima di un cambio che cancella scelte di Iniziato alla Magia.
 * `guard(key, apply)` esegue subito `apply` se non c'è nulla da perdere.
 */
export function useMiRemovalGuard(c: Character) {
  const [pending, setPending] = useState<{ key: string; apply: () => void } | null>(null);
  const guard = (key: string, apply: () => void) => {
    const inst = miInstances(c).find((i) => i.key === key);
    if (inst && miHasSelections(inst.choice)) setPending({ key, apply });
    else apply();
  };
  const inst = pending ? miInstances(c).find((i) => i.key === pending.key) : undefined;
  const dialog = (
    <ConfirmDialog open={!!pending} title="Rimuovere Iniziato alla magia?" confirmLabel="Rimuovi le scelte"
      onCancel={() => setPending(null)} onConfirm={() => { pending?.apply(); setPending(null); }}>
      <p>Questo cambio cancella la configurazione di <strong>{inst ? miLabel(miListOf(inst)) : ''}</strong>:</p>
      <p>{inst ? [...inst.choice.cantrips, inst.choice.spell].filter(Boolean).map(nameOf).join(', ') : ''}.</p>
      <p className="muted">Gli incantesimi da chierico non cambiano.</p>
    </ConfirmDialog>
  );
  return { guard, dialog };
}
