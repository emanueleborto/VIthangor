/** Vero se il movimento va ridotto: scelta nelle impostazioni dell'app o preferenza del sistema. */
export function isStill(): boolean {
  return document.documentElement.dataset.motion === 'reduced' || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;
}
