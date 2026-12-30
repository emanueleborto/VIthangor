import { Fragment, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useStore } from '../state/store';
import type { Derived } from '../rules/engine';
import { d20Test, rollD20Test, type D20Request } from '../rules/checks';
import { d, rollDice } from '../rules/dice';
import { exportCharacter, isEmbedded } from '../state/storage';
import type { Character } from '../types';
import { announceRoll } from '../effetti/events';
import { Icon, type IconName } from './art/Icon';
import { RollCard } from './dice/RollCard';

export { Icon } from './art/Icon';

export function Panel({ title, icon, actions, children, className = '', id }: { title?: ReactNode; icon?: IconName; actions?: ReactNode; children: ReactNode; className?: string; id?: string }) {
  return (
    <section className={`panel ${className}`} id={id}>
      {(title || actions) && (
        <div className="panel-title">
          {icon && <Icon name={icon} size={24} className="panel-ico" />}
          {typeof title === 'string' ? <h2>{title}</h2> : title}
          {actions && <div className="row">{actions}</div>}
        </div>
      )}
      {children}
    </section>
  );
}

/** Le etichette di fonte (SRD, homebrew) non vengono più mostrate: restano i dati, non gli avvisi. */
export function SourceBadge(_props: { source?: string; homebrew?: boolean; srd?: boolean }) {
  return null;
}

/** Finché una finestra è aperta la pagina sotto non riceve né clic, né tastiera, né lettori di schermo. */
let openModals = 0;
const lockPage = (on: boolean) => { openModals += on ? 1 : -1; document.getElementById('root')?.toggleAttribute('inert', openModals > 0); };

export function Modal({ open, onClose, title, children, wide, footer, className = '' }: { open: boolean; onClose: () => void; title: ReactNode; children: ReactNode; wide?: boolean; footer?: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const titleId = useId();
  useEffect(() => {
    if (!open) return;
    const back = document.activeElement as HTMLElement | null;
    const k = (e: KeyboardEvent) => {
      if (ref.current !== Array.from(document.querySelectorAll('[role="dialog"]')).at(-1)) return;
      if (e.key === 'Escape') onClose();
      if (e.key === 'Tab' && ref.current) {
        // il focus resta dentro la finestra
        const f = [...ref.current.querySelectorAll<HTMLElement>('button:not([disabled]), [href], input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])')];
        if (!f.length) return;
        if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
        else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
      }
    };
    window.addEventListener('keydown', k);
    lockPage(true);
    const first = ref.current?.querySelector<HTMLElement>('.body input, .body select, .body textarea, footer .btn.primary, footer .btn');
    (first ?? ref.current)?.focus();
    return () => { window.removeEventListener('keydown', k); lockPage(false); back?.focus?.(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  if (!open) return null;
  // fuori dal flusso della pagina: nessuna colonna fissa può coprire la finestra
  return createPortal(
    <div className="modal-back" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={ref} className={`modal ${wide ? 'wide' : ''} ${className}`} role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1}>
        <header>
          <div id={titleId} className="grow">{typeof title === 'string' ? <h2>{title}</h2> : title}</div>
          <button className="icon-btn" onClick={onClose} aria-label="Chiudi la finestra"><Icon name="chiudi" size={18} /></button>
        </header>
        <div className="body">{children}</div>
        {footer && <footer>{footer}</footer>}
      </div>
    </div>,
    document.body,
  );
}

/** Breve bagliore di conferma quando un valore cambia (non al primo disegno). */
export function Flash({ value, children, className = '' }: { value: string | number; children: ReactNode; className?: string }) {
  const [seen, setSeen] = useState(value);
  const [n, setN] = useState(0);
  if (seen !== value) { setSeen(value); setN(n + 1); }
  return <span key={n} className={`${className} ${n ? 'flash' : ''}`}>{children}</span>;
}

/** Richiesta di conferma dentro l'app (niente finestre del browser, che nelle anteprime possono essere bloccate). */
export function ConfirmDialog({ open, title, children, confirmLabel, onConfirm, onCancel, tone = 'bad' }: { open: boolean; title: string; children: ReactNode; confirmLabel: string; onConfirm: () => void; onCancel: () => void; tone?: 'bad' | 'primary' }) {
  return (
    <Modal open={open} onClose={onCancel} title={<h2 style={{ margin: 0 }}>{title}</h2>}
      footer={<><button className="btn" onClick={onCancel}>Annulla</button><button className={`btn ${tone === 'bad' ? 'danger' : 'primary'}`} onClick={onConfirm}>{confirmLabel}</button></>}>
      {children}
    </Modal>
  );
}

export function Stepper({ value, onChange, min, max, label, disabledInc }: { value: number; onChange: (v: number) => void; min: number; max: number; label?: string; disabledInc?: boolean }) {
  return (
    <div className="stepper" aria-label={label}>
      <button className="btn" onClick={() => onChange(value - 1)} disabled={value <= min} aria-label={`Diminuisci ${label ?? ''}`}><Icon name="meno" size={16} /></button>
      <span className="v mono">{value}</span>
      <button className="btn" onClick={() => onChange(value + 1)} disabled={value >= max || disabledInc} aria-label={`Aumenta ${label ?? ''}`}><Icon name="piu" size={16} /></button>
    </div>
  );
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="field"><span>{label}</span>{children}</label>;
}

function inline(text: string): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /(\*\*[^*]+\*\*|_[^_]+_)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let k = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const tok = m[0];
    out.push(tok.startsWith('**') ? <strong key={k++}>{tok.slice(2, -2)}</strong> : <em key={k++}>{tok.slice(1, -1)}</em>);
    last = m.index + tok.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

/** Rendering sicuro (senza HTML) del markdown minimale usato nei database. */
export function RichText({ text, className = '' }: { text: string; className?: string }) {
  const lines = (text || '').split('\n');
  const blocks: ReactNode[] = [];
  let i = 0;
  let key = 0;
  while (i < lines.length) {
    const l = lines[i].trim();
    if (!l) { i++; continue; }
    if (l.startsWith('|')) {
      const rows: string[][] = [];
      while (i < lines.length && (lines[i].trim().startsWith('|') || (!lines[i].trim() && lines[i + 1]?.trim().startsWith('|')))) {
        const t = lines[i].trim();
        if (t) rows.push(t.replace(/^\||\|$/g, '').split('|').map((c) => c.trim()));
        i++;
      }
      blocks.push(
        <div className="scroll-x" key={key++}><table><tbody>{rows.map((r, ri) => (
          <tr key={ri}>{r.map((cell, ci) => (ri === 0 ? <th key={ci}>{inline(cell)}</th> : <td key={ci}>{inline(cell)}</td>))}</tr>
        ))}</tbody></table></div>,
      );
      continue;
    }
    if (l.startsWith('- ')) {
      const items: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('- ')) { items.push(lines[i].trim().slice(2)); i++; }
      blocks.push(<ul key={key++}>{items.map((it, j) => <li key={j}>{inline(it)}</li>)}</ul>);
      continue;
    }
    blocks.push(<p key={key++}>{inline(l)}</p>);
    i++;
  }
  return <div className={`rich ${className}`}>{blocks.map((b, j) => <Fragment key={j}>{b}</Fragment>)}</div>;
}

export function Toasts() {
  const { toasts, dismissToast } = useStore();
  return createPortal(
    <div className="toasts" role="status" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`toast ${t.tone ?? ''} ${t.roll ? 'tiro' : ''} ${t.roll?.peak ?? ''}`}>
          {t.roll ? <RollCard roll={t.roll} /> : <><Icon name={t.tone === 'good' ? 'spunta' : t.tone === 'bad' ? 'attenzione' : 'informazione'} size={18} /><span>{t.text.split('**').map((p, i) => (i % 2 ? <b key={i}>{p}</b> : p))}</span></>}
          <button className="x" onClick={() => dismissToast(t.id)} aria-label="Chiudi la notifica"><Icon name="chiudi" size={14} /></button>
        </div>
      ))}
    </div>,
    document.body,
  );
}


/** Dati brevi in fila: ogni voce è separata da un taglio, non da punteggiatura. */
export function Voci({ v, className = 'meta' }: { v: (React.ReactNode | false | null | undefined)[]; className?: string }) {
  return <span className={`voci ${className}`}>{v.filter((x) => x !== '' && x != null && x !== false).map((x, i) => <span key={i}>{x} </span>)}</span>;
}

/** Tira una prova con d20 calcolato dal motore delle regole (Indebolimento, Vantaggio/Svantaggio, blocchi) e mostra il risultato. */
export function useD20(c: Character, dv: Derived) {
  const { toast, rollMode, setRollMode } = useStore();
  return (label: string, req: D20Request) => {
    const plan = d20Test(c, dv, { userMode: rollMode, ...req });
    if (plan.blocked) { toast(plan.blocked, 'bad'); return null; }
    const r = rollD20Test(plan, [d(20), d(20)]);
    // Il vantaggio scelto a mano vale per un tiro solo.
    if (rollMode !== 'normal') setRollMode('normal');
    announceRoll({ kind: req.kind, skillId: req.skillId, natural: r.natural });
    const why = [...plan.advantages.map((x) => `Vantaggio: ${x}`), ...plan.disadvantages.map((x) => `Svantaggio: ${x}`)];
    const peak = r.natural === 20 ? 'alto' as const : r.natural === 1 ? 'basso' as const : undefined;
    const crit = peak === 'alto' ? ', 20 naturale' : peak === 'basso' ? ', 1 naturale' : '';
    const dice = [{ sides: 20, value: r.natural }, ...(r.other != null ? [{ sides: 20, value: r.other, dropped: true }] : [])];
    toast(`${label}: **${r.total}**  (${r.text}${crit})${why.length ? `. ${why.join(', ')}` : ''}`, 'roll', { label, total: r.total, dice, detail: r.text.split(', ')[0], note: [peak === 'alto' ? '20 naturale' : peak === 'basso' ? '1 naturale' : '', ...why].filter(Boolean).join('. ') || undefined, peak });
    return r;
  };
}


/** Esporta/stampa con un messaggio chiaro quando il browser blocca l'operazione (es. anteprima incorporata). */
export function useExport() {
  const { toast } = useStore();
  return {
    exportJson: async (c: Character) => {
      const r = await exportCharacter(c);
      if (r === 'clipboard') toast('JSON copiato negli appunti (in questa anteprima i download sono bloccati). Incollalo in un file .json o in «Incolla JSON».', 'good');
      else if (r === 'failed') toast('Il browser ha bloccato download e appunti: apri l\'app pubblicata (GitHub Pages) per esportare.', 'bad');
    },
    print: () => {
      if (isEmbedded()) toast('La stampa è bloccata in questa anteprima: apri l\'app pubblicata o in locale per salvare il PDF.', 'bad');
      else window.print();
    },
  };
}


/** Tira danni o cure e mostra i dadi. Il totale è quello del tiro: qui non si applica nulla. */
export function useDamageRoll() {
  const { toast } = useStore();
  return (label: string, expr: string, what: string, note?: string) => {
    const r = rollDice(expr.replace(/\s/g, ''));
    if (r) toast(`${label}: **${r.total}** ${what} (${r.detail})${note ? `. ${note}` : ''}`, 'roll', { label, total: r.total, dice: r.dice, detail: `${expr} ${what}`, note });
    return r;
  };
}
