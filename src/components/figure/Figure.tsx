// La figura viva: carica il teatro 3D solo quando serve e ripiega sull'immagine ferma se il dispositivo non lo regge.
import { useEffect, useMemo, useRef, useState } from 'react';
import type { Character } from '../../types';
import volto from '../../assets/arte/figura.webp';
import anziano from '../../assets/arte/figura-anziano.webp';
import mercante from '../../assets/arte/figura-mercante.webp';
import guerriero from '../../assets/arte/figura-guerriero.webp';
import devoto from '../../assets/arte/figura-devoto.webp';
import { MASK_INFO } from '../portrait/Portrait';
import type { FigureEngine, FigureEvent, FigureState } from './engine';
import { duplicityStarted, figureEvents, figureState } from './events';
import { isStill } from './motion';

const FERMA = { volto, anziano, mercante, guerriero, devoto };

/** Eventi che non nascono da un cambiamento del personaggio (20 e 1 naturali). */
const bus = new EventTarget();
export const signalFigure = (id: FigureEvent) => bus.dispatchEvent(new CustomEvent<FigureEvent>('figura', { detail: id }));

export function Figure({ c, d, className = '' }: { c: Character; d: { hpMax: number; dead: boolean }; className?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const engine = useRef<FigureEngine | null>(null);
  const [mode, setMode] = useState<'attesa' | 'viva' | 'ferma'>('attesa');
  const [double, setDouble] = useState(false);
  // l'immagine ferma resta sotto finché la figura viva non è comparsa del tutto
  const [pronta, setPronta] = useState(false);
  useEffect(() => {
    if (mode !== 'viva') return;
    const t = window.setTimeout(() => setPronta(true), 700);
    return () => { window.clearTimeout(t); setPronta(false); };
  }, [mode]);
  const prev = useRef(c);
  const state: FigureState = useMemo(() => figureState(c, d, double), [c, d, double]);
  const latest = useRef(state);
  useEffect(() => { latest.current = state; });

  useEffect(() => {
    let dead = false;
    // un canvas nuovo a ogni montaggio: un contesto WebGL rilasciato non si può riusare
    const host = box.current!, el = host.appendChild(document.createElement('canvas'));
    let sees = true;
    const run = () => { const e = engine.current; if (!e) return; if (sees && !document.hidden) e.start(); else e.stop(); };
    const size = new ResizeObserver(() => { const r = host.getBoundingClientRect(); if (r.width > 4) engine.current?.resize(r.width, r.height, window.devicePixelRatio || 1); });
    const view = new IntersectionObserver(([x]) => { sees = x.isIntersecting; run(); });
    const lost = (e: Event) => { e.preventDefault(); engine.current?.stop(); setMode('ferma'); };
    el.addEventListener('webglcontextlost', lost);
    document.addEventListener('visibilitychange', run);
    import('./engine').then(({ FigureEngine }) => FigureEngine.create(el, latest.current, { framing: 'scena', still: isStill() })).then((e) => {
      if (dead) { e.destroy(); return; }
      engine.current = e;
      const r = host.getBoundingClientRect();
      e.resize(r.width, r.height, window.devicePixelRatio || 1);
      e.set(latest.current);
      size.observe(host); view.observe(host);
      run();
      setMode('viva');
    }).catch(() => { if (!dead) setMode('ferma'); });
    return () => {
      dead = true; size.disconnect(); view.disconnect();
      document.removeEventListener('visibilitychange', run); el.removeEventListener('webglcontextlost', lost);
      engine.current?.destroy(); engine.current = null;
      el.remove();
    };
  }, []);

  useEffect(() => { engine.current?.set(state); }, [state]);
  useEffect(() => {
    const a = prev.current;
    prev.current = c;
    for (const e of figureEvents(a, c)) engine.current?.play(e);
    if (duplicityStarted(a, c)) setDouble(true);
    else if (c.state.hpCurrent <= 0 || c.state.conditions.includes('incapacitated') || figureEvents(a, c).some((e) => e.startsWith('riposo'))) setDouble(false);
  }, [c]);
  useEffect(() => {
    if (!double) return;
    const t = window.setTimeout(() => setDouble(false), 60_000);
    return () => window.clearTimeout(t);
  }, [double]);
  useEffect(() => {
    const on = (e: Event) => engine.current?.play((e as CustomEvent<FigureEvent>).detail);
    bus.addEventListener('figura', on);
    return () => bus.removeEventListener('figura', on);
  }, []);

  // Segue il puntatore; trascinando si gira il basamento, che poi torna al suo posto.
  useEffect(() => {
    if (mode !== 'viva' || isStill()) return;
    let from: { x: number; id: number } | null = null;
    const host = box.current!;
    const move = (e: PointerEvent) => {
      const r = host.getBoundingClientRect();
      if (from && e.pointerId === from.id) { engine.current?.drag((e.clientX - from.x) / r.width * 2.6); return; }
      if (e.pointerType === 'touch') return;
      engine.current?.look({ x: (e.clientX - r.left - r.width / 2) / (window.innerWidth * .42), y: (r.top + r.height * .30 - e.clientY) / (window.innerHeight * .5) });
    };
    const down = (e: PointerEvent) => { from = { x: e.clientX, id: e.pointerId }; };
    const up = () => { if (from) { from = null; engine.current?.release(); } };
    const leave = () => engine.current?.look(null);
    window.addEventListener('pointermove', move, { passive: true });
    host.addEventListener('pointerdown', down);
    window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
    document.documentElement.addEventListener('pointerleave', leave);
    return () => {
      window.removeEventListener('pointermove', move); host.removeEventListener('pointerdown', down);
      window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up);
      document.documentElement.removeEventListener('pointerleave', leave);
    };
  }, [mode]);

  const mask = c.portrait.mask, stato = state.life === 'morto' ? ', morto' : state.life === 'a-terra' ? ', privo di sensi' : '';
  return (
    <div ref={box} className={`figura ${mode} ${state.life} ${className}`} role="img" aria-label={`${c.name}, ${MASK_INFO[mask].name.toLowerCase()}${stato}`}>
      {!pronta && <img className="figura-ferma" src={FERMA[mask]} alt="" draggable={false} />}
    </div>
  );
}
