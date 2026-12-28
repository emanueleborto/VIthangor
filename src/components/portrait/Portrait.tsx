// Ritratto fermo: il busto con la maschera indossata, oppure l'immagine caricata dall'utente. La figura viva sta in ../figure.
import type { CharacterPortrait, MaskId } from '../../types';
import volto from '../../assets/arte/busto-volto.webp';
import anziano from '../../assets/arte/busto-anziano.webp';
import mercante from '../../assets/arte/busto-mercante.webp';
import guerriero from '../../assets/arte/busto-guerriero.webp';
import devoto from '../../assets/arte/busto-devoto.webp';
import mAnziano from '../../assets/arte/maschera-anziano.webp';
import mMercante from '../../assets/arte/maschera-mercante.webp';
import mGuerriero from '../../assets/arte/maschera-guerriero.webp';
import mDevoto from '../../assets/arte/maschera-devoto.webp';

export const BUST: Record<MaskId, string> = { volto, anziano, mercante, guerriero, devoto };
export const MASK_IMG: Record<Exclude<MaskId, 'volto'>, string> = { anziano: mAnziano, mercante: mMercante, guerriero: mGuerriero, devoto: mDevoto };

/** I quattro ruoli vengono dalla storia di Vithangor: rispettoso, astuto, sicuro di sé, devoto. */
export const MASK_INFO: Record<MaskId, { name: string; role: string }> = {
  volto: { name: 'Volto scoperto', role: 'quello che resta quando gli altri smettono di guardare' },
  anziano: { name: 'Maschera degli anziani', role: 'rispettoso' },
  mercante: { name: 'Maschera dei mercanti', role: 'astuto' },
  guerriero: { name: 'Maschera dei guerrieri', role: 'sicuro di sé' },
  devoto: { name: 'Maschera dei religiosi', role: 'devoto' },
};

export function Portrait({ portrait, name, className = '' }: { portrait: CharacterPortrait; name: string; className?: string }) {
  if (portrait.mode === 'upload' && portrait.upload) return <img className={`portrait-img ${className}`} src={portrait.upload} alt={`Ritratto di ${name}`} />;
  const m = MASK_INFO[portrait.mask];
  return <img className={`portrait-img portrait-art ${className}`} src={BUST[portrait.mask]} alt={`${name}, ${m.name.toLowerCase()}`} draggable={false} />;
}
