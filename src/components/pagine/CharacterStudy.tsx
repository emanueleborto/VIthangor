// La tavola di studio: tre viste, linee di costruzione, dettagli da toccare, e una lente a schermo intero.
import { useEffect, useRef, useState } from 'react';
import { ART, artUrl, OUTLINES } from '../../art/art';
import { InkReveal } from '../../art/Art';
import { clamp, useWide } from '../../motion/motion';
import { Modal } from '../ui';

type View = 'fronte' | 'lato' | 'retro';
const VIEWS: { id: View; label: string; cx: number }[] = [{ id: 'fronte', label: 'Fronte', cx: 290 }, { id: 'lato', label: 'Lato', cx: 775 }, { id: 'retro', label: 'Retro', cx: 1270 }];
/** Le annotazioni: testo e posizione in ogni vista in cui il dettaglio si vede. */
const NOTES: { id: string; title: string; text: string; at: Partial<Record<View, [number, number]>> }[] = [
  { id: 'cappello', title: 'Cappello', text: 'Falda larga, abbassata quanto basta: vede senza farsi leggere.', at: { fronte: [262, 118], lato: [725, 122], retro: [1300, 140] } },
  { id: 'piuma', title: 'Piuma', text: 'Tutti ricordano la piuma. Quasi nessuno ricorda il viso.', at: { fronte: [486, 92], lato: [942, 92], retro: [1110, 108] } },
  { id: 'poncho', title: 'Poncho', text: 'Il bavero copre fino agli occhi. La greca sull’orlo è il disegno di Gliecia.', at: { fronte: [262, 410], lato: [800, 400], retro: [1290, 470] } },
  { id: 'clessidra', title: 'Clessidra', text: 'La spilla di Noxis, custode della fine dei cicli.', at: { fronte: [372, 338], lato: [677, 342] } },
  { id: 'cintura', title: 'Cintura', text: 'Cuoio e una fibbia quadrata. Regge il tomo sul fianco.', at: { fronte: [292, 530], lato: [650, 545] } },
  { id: 'tomo', title: 'Tomo', text: 'I testi del culto, studiati fino a parlarne meglio di chi ci crede.', at: { fronte: [394, 598], lato: [645, 612] } },
  { id: 'anelli', title: 'Anelli', text: 'Uno per mano. A chi chiede, racconta ogni volta un’origine diversa.', at: { fronte: [488, 681], lato: [707, 676] } },
  { id: 'stivali', title: 'Stivali', text: 'Suola spessa, fatta per la neve. Pesano, e non fanno rumore quando non deve.', at: { fronte: [386, 905], lato: [752, 905], retro: [1350, 900] } },
];
const LEVELS: [number, string][] = [[62, 'Cappello'], [214, 'Sguardo'], [313, 'Spalle'], [530, 'Cintura'], [790, 'Ginocchio'], [955, 'Terra']];

export function CharacterStudy() {
  const wide = useWide(761);
  const [view, setView] = useState<View | 'tutte'>(() => (window.innerWidth > 760 ? 'tutte' : 'fronte'));
  const [note, pick] = useState('clessidra');
  const [zoom, openZoom] = useState(false);
  const single = view !== 'tutte';
  const v = VIEWS.find((x) => x.id === view);
  // La vista singola lascia spazio ai lati per le annotazioni; nulla viene deformato, cambia solo l'inquadratura.
  const box = !v ? [0, 0, 1536, 1024] : wide ? [v.cx - 768, 0, 1536, 1024] : [v.cx - 300, 0, 600, 1024];
  const shown = NOTES.filter((n) => (single ? n.at[view as View] : true));
  const active = shown.find((n) => n.id === note) ?? shown[0];
  const spots = VIEWS.filter((x) => !single || x.id === view).flatMap((x) => NOTES.filter((n) => n.at[x.id]).map((n) => ({ n, view: x.id, p: n.at[x.id]!, cx: x.cx })));
  const pct = (x: number, y: number) => ({ left: `${((x - box[0]) / box[2]) * 100}%`, top: `${((y - box[1]) / box[3]) * 100}%` });
  const side = (x: number, cx: number) => (x < cx ? -1 : 1);
  return (
    <section className="studio" id="studio" aria-labelledby="studio-t">
      <div className="studio-testa">
        <h2 id="studio-t">Tavola di studio</h2>
        <div className="tabs" role="group" aria-label="Vista">
          <button aria-pressed={!single} onClick={() => setView('tutte')}>Tutte</button>
          {VIEWS.map((x) => <button key={x.id} aria-pressed={view === x.id} onClick={() => setView(x.id)}>{x.label}</button>)}
          <button className="lente" onClick={() => openZoom(true)}>Ingrandisci</button>
        </div>
      </div>
      <div className="tavola" data-view={view} style={{ aspectRatio: `${box[2]} / ${box[3]}` }}>
        <svg className="tavola-linee" viewBox={box.join(' ')} aria-hidden="true" key={`l${view}`}>
          {LEVELS.map(([y, t], i) => <g key={t}><path className="traccia" pathLength={1} d={`M${box[0]} ${y}H${box[0] + box[2]}`} style={{ animationDelay: `${i * 60}ms` }} /></g>)}
          {VIEWS.filter((x) => !single || x.id === view).map((x, i) => <path key={x.id} className="traccia asse" pathLength={1} d={`M${x.cx} 10V1010`} style={{ animationDelay: `${200 + i * 80}ms` }} />)}
        </svg>
        <div className="tavola-disegno" style={{ width: `${(1536 / box[2]) * 100}%`, left: `${(-box[0] / box[2]) * 100}%`, clipPath: v ? `inset(0 ${100 - ({ fronte: 556, lato: 1025, retro: 1536 }[v.id] / 1536) * 100}% 0 ${({ fronte: 0, lato: 556, retro: 1025 }[v.id] / 1536) * 100}%)` : undefined }}>
          <InkReveal name="vithangor-turnaround" eager sizes="(max-width: 760px) 250vw, 90vw" alt="Studio di Vithangor in piedi visto di fronte, di lato e di spalle" />
        </div>
        <svg className="tavola-linee sopra" viewBox={box.join(' ')} aria-hidden="true">
          {wide && LEVELS.map(([y, t]) => <text key={t} x={box[0] + 8} y={y - 7}>{t}</text>)}
          {single && <path key={view} className="traccia rossa sagoma" pathLength={1} d={OUTLINES[view as View]} />}
          {active && spots.filter((s) => s.n.id === active.id).map((s) => {
            const k = side(s.p[0], s.cx), far = single && wide ? s.cx + k * 420 : s.p[0] + k * (wide ? 90 : 0);
            return <path key={`${s.view}${active.id}`} className="traccia rossa" pathLength={1} d={single && wide ? `M${s.p[0]} ${s.p[1]}L${s.p[0] + k * 46} ${s.p[1] - 34}H${far}` : `M${s.p[0]} ${s.p[1]}V${s.p[1] < 512 ? 6 : 1018}`} />;
          })}
        </svg>
        {spots.map(({ n, view: w, p }) => <button key={`${w}${n.id}`} className="punto" style={pct(...p)} aria-pressed={active?.id === n.id} aria-label={`${n.title}, ${w}`} onPointerEnter={(e) => { if (e.pointerType === 'mouse') pick(n.id); }} onFocus={() => pick(n.id)} onClick={() => pick(n.id)} />)}
        {single && wide && active && spots.filter((s) => s.n.id === active.id).map((s) => {
          const k = side(s.p[0], s.cx);
          return <p key={active.id} className={`nota ${k < 0 ? 'sx' : ''}`} style={pct(s.cx + k * 420, s.p[1] - 34)}><b>{active.title}</b>{active.text}</p>;
        })}
        {!single && VIEWS.map((x, i) => <span key={x.id} className="tavola-n" style={pct(x.cx, 1000)}>{i + 1}. {x.label}</span>)}
      </div>
      <div className="studio-note">
        <div className="note-voci" role="group" aria-label="Dettagli del costume">{shown.map((n) => <button key={n.id} aria-pressed={active?.id === n.id} onClick={() => pick(n.id)}>{n.title}</button>)}</div>
        {!(single && wide) && active && <p className="nota-testo" aria-live="polite"><b>{active.title}</b>{active.text}</p>}
      </div>
      {zoom && <Viewer onClose={() => openZoom(false)} />}
    </section>
  );
}

function Viewer({ onClose }: { onClose: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [s, set] = useState({ k: 1, x: 0, y: 0 });
  const ptr = useRef(new Map<number, { x: number; y: number }>());
  const zoomAt = (f: number, cx = 0, cy = 0) => set((o) => { const k = clamp(o.k * f, 1, 6), r = k / o.k; return k === 1 ? { k, x: 0, y: 0 } : { k, x: cx - (cx - o.x) * r, y: cy - (cy - o.y) * r }; });
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const wheel = (e: WheelEvent) => { e.preventDefault(); const r = el.getBoundingClientRect(); zoomAt(e.deltaY < 0 ? 1.18 : 1 / 1.18, e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2); };
    el.addEventListener('wheel', wheel, { passive: false });
    return () => el.removeEventListener('wheel', wheel);
  }, []);
  const move = (e: React.PointerEvent) => {
    const all = ptr.current, was = all.get(e.pointerId);
    if (!was) return;
    if (all.size === 2) {
      const [o] = [...all].filter(([id]) => id !== e.pointerId).map(([, p]) => p), r = box.current!.getBoundingClientRect();
      const f = Math.hypot(e.clientX - o.x, e.clientY - o.y) / (Math.hypot(was.x - o.x, was.y - o.y) || 1);
      zoomAt(f, (e.clientX + o.x) / 2 - r.left - r.width / 2, (e.clientY + o.y) / 2 - r.top - r.height / 2);
    } else set((v) => (v.k === 1 ? v : { ...v, x: v.x + e.clientX - was.x, y: v.y + e.clientY - was.y }));
    all.set(e.pointerId, { x: e.clientX, y: e.clientY });
  };
  const keys = (e: React.KeyboardEvent) => {
    const m: Record<string, [number, number]> = { ArrowLeft: [60, 0], ArrowRight: [-60, 0], ArrowUp: [0, 60], ArrowDown: [0, -60] };
    if (m[e.key]) { e.preventDefault(); set((v) => (v.k === 1 ? v : { ...v, x: v.x + m[e.key][0], y: v.y + m[e.key][1] })); }
    if (e.key === '+' || e.key === '=') zoomAt(1.3); if (e.key === '-') zoomAt(1 / 1.3);
  };
  const a = ART['vithangor-turnaround'];
  return (
    <Modal open wide title="Tavola di studio" onClose={onClose} className="intero" footer={<><button className="btn" onClick={() => zoomAt(1 / 1.4)} disabled={s.k === 1}>Riduci</button><button className="btn" onClick={() => set({ k: 1, x: 0, y: 0 })} disabled={s.k === 1}>Intera</button><button className="btn primary" onClick={() => zoomAt(1.4)} disabled={s.k >= 6}>Ingrandisci</button></>}>
      <div ref={box} className="lente-area" tabIndex={0} role="group" aria-label="Disegno ingrandibile. Usa più, meno e le frecce" onKeyDown={keys}
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); ptr.current.set(e.pointerId, { x: e.clientX, y: e.clientY }); }} onPointerMove={move}
        onPointerUp={(e) => ptr.current.delete(e.pointerId)} onPointerCancel={(e) => ptr.current.delete(e.pointerId)} onDoubleClick={() => zoomAt(s.k > 1 ? 1 / 6 : 2.4)}>
        <img src={artUrl('vithangor-turnaround')} width={a.w} height={a.h} alt="Le tre viste di Vithangor" draggable={false} style={{ transform: `translate(${s.x}px, ${s.y}px) scale(${s.k})` }} />
      </div>
    </Modal>
  );
}
