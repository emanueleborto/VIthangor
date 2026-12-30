// Segni astratti per le magie senza illustrazione: la scuola decide la forma, il nome della magia la varia.
import { hash, seeded } from '../motion/motion';

const n = (v: number) => Math.round(v * 10) / 10;
const pt = (a: number, r: number, cx = 100, cy = 100) => [n(cx + Math.cos(a) * r), n(cy + Math.sin(a) * r)] as const;
const TAU = Math.PI * 2;

export function motifPaths(school: string, id: string): string[] {
  const r = seeded(hash(`${school}/${id}`)), out: string[] = [], k = r();
  const arc = (rad: number, a0: number, a1: number, cx = 100, cy = 100) => { const [x, y] = pt(a0, rad, cx, cy), [u, v] = pt(a1, rad, cx, cy); return `M${x} ${y}A${n(rad)} ${n(rad)} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${u} ${v}`; };
  switch (school) {
    case 'abjuration': // archi concentrici, come uno scudo che si chiude
      for (let i = 0; i < 22; i++) { const a = r() * TAU, s = 1.2 + r() * 3.2; out.push(arc(20 + i * 3.3, a, a + s)); }
      for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + k; out.push(`M${pt(a, 28).join(' ')}L${pt(a, 94).join(' ')}`); }
      break;
    case 'conjuration': // una spirale che porta qui qualcosa
      for (let j = 0; j < 9; j++) { let d = ''; const o = (j / 9) * TAU + k * 3; for (let i = 0; i <= 26; i++) { const [x, y] = pt(o + i * .17, 6 + i * 3.4 + Math.sin(i + j) * 2); d += `${i ? 'L' : 'M'}${x} ${y}`; } out.push(d); }
      break;
    case 'divination': // un occhio e i suoi raggi
      for (let i = 0; i < 6; i++) out.push(`M8 100Q100 ${n(12 + i * 9)} 192 100Q100 ${n(188 - i * 9)} 8 100`);
      for (let i = 0; i < 5; i++) out.push(arc(7 + i * 5, k * 6, k * 6 + 5.9));
      for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; out.push(`M${pt(a, 34).join(' ')}L${pt(a, 44 + r() * 26).join(' ')}`); }
      break;
    case 'enchantment': // onde che si allacciano
      for (let j = 0; j < 16; j++) { let d = ''; const f = 1.6 + (j % 3) * .7, y0 = 40 + j * 8; for (let i = 0; i <= 30; i++) d += `${i ? 'L' : 'M'}${n(10 + i * 6)} ${n(y0 + Math.sin(i * .21 * f + j * .6 + k * 5) * 26 * Math.sin((i / 30) * Math.PI))}`; out.push(d); }
      break;
    case 'evocation': // raggi che scoppiano dal centro
      for (let i = 0; i < 46; i++) { const a = (i / 46) * TAU + r() * .08, a0 = 14 + r() * 12, b = 46 + r() * 52, [x, y] = pt(a, a0), [u, v] = pt(a + (r() - .5) * .14, b), [c, d] = pt(a + (r() - .5) * .3, (a0 + b) / 2); out.push(`M${x} ${y}Q${c} ${d} ${u} ${v}`); }
      out.push(arc(11, 0, 6.2));
      break;
    case 'illusion': // lo stesso contorno, due volte, che non combacia
      for (let j = 0; j < 14; j++) { let d = ''; const off = j < 7 ? 0 : 13 + k * 8, q = j % 7; for (let i = 0; i <= 40; i++) { const a = (i / 40) * TAU, rad = 32 + q * 7 + Math.sin(a * 3 + k * 6) * 13 + (off ? Math.sin(a * 7 + j) * 3.5 : 0), [x, y] = pt(a, rad); d += `${i ? 'L' : 'M'}${n(x * .9 + 8 + off)} ${n(y * .9 + 10 - off * .4)}`; } out.push(d); }
      break;
    case 'necromancy': // fili che cadono e si spezzano
      for (let i = 0; i < 30; i++) { const x = 14 + i * 5.9, y = 10 + r() * 40, l = 50 + r() * 110; out.push(`M${n(x)} ${n(y)}q${n((r() - .5) * 26)} ${n(l * .5)} ${n((r() - .5) * 12)} ${n(l)}`); if (r() < .4) out.push(`M${n(x)} ${n(y + l + 8)}l${n((r() - .5) * 8)} ${n(6 + r() * 10)}`); }
      break;
    default: // trasmutazione: un poligono che diventa un altro
      for (let j = 0; j < 18; j++) { const m = j / 17; let d = ''; for (let i = 0; i <= 12; i++) { const a = (i / 12) * TAU + m * (1 + k), tri = 1 / Math.max(.5, Math.cos(((a * 3) % TAU) / 3 - Math.PI / 3)), [x, y] = pt(a, (24 + j * 3.6) * (m + (1 - m) * Math.min(1.6, tri) * .8)); d += `${i ? 'L' : 'M'}${x} ${y}`; } out.push(d); }
  }
  return out;
}
