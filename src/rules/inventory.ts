import { BACKGROUNDS, CATALOG_BY_ID, CLERIC } from '../data';
import type { Character, InventoryItem, ItemCategory } from '../types';
import { uid } from './rest';

export const CATEGORY_LABEL: Record<ItemCategory, string> = {
  weapon: 'Armi', armor: 'Armature', shield: 'Scudi', gear: 'Equipaggiamento', magic: 'Oggetti magici', personal: 'Oggetti personali',
};

export function itemFromCatalog(id: string, qty = 1, note?: string): InventoryItem | null {
  const it = CATALOG_BY_ID.get(id);
  if (!it) return null;
  const props = it.weapon
    ? `${it.weapon.damage} ${it.weapon.damageType === 'bludgeoning' ? 'contundenti' : it.weapon.damageType === 'piercing' ? 'perforanti' : 'taglienti'}${it.weapon.properties.it && it.weapon.properties.it !== '—' ? `, ${it.weapon.properties.it.toLowerCase()}` : ''}. Padronanza: ${it.weapon.mastery.it}`
    : it.armor
      ? it.armor.type === 'shield' ? 'CA +2' : `CA ${it.armor.base}${it.armor.dex ? ` + DES${it.armor.maxDex != null ? ` (max ${it.armor.maxDex})` : ''}` : ''}${it.armor.strReq ? `, richiede Forza ${it.armor.strReq}` : ''}${it.armor.stealthDis ? ', svantaggio alle prove di Furtività' : ''}`
      : '';
  return {
    uid: uid(), refId: it.id,
    name: note ? `${it.name.it} (${note})` : it.name.it,
    qty, weightLb: it.weightLb, valueGp: it.costGp,
    category: it.category === 'armor' ? 'armor' : it.category === 'shield' ? 'shield' : it.category === 'weapon' ? 'weapon' : it.category === 'magic' ? 'magic' : 'gear',
    description: it.description?.it ?? '',
    properties: props,
    equipped: false,
    weapon: it.weapon, armor: it.armor,
  };
}

/** Equipaggiamento iniziale (classe + background), sostituendo quello applicato in precedenza. */
export function applyStartingEquipment(c: Character): Character {
  const items: InventoryItem[] = [];
  let gp = 0;
  if (c.equipment.classOption) {
    const opt = CLERIC.startingEquipment[c.equipment.classOption];
    opt.items.forEach((id) => { const it = itemFromCatalog(id); if (it) items.push(it); });
    gp += opt.gp;
  }
  if (c.background?.kind === 'srd' && c.equipment.backgroundOption) {
    const bg = BACKGROUNDS.find((b) => b.id === (c.background as { id: string }).id);
    const opt = bg?.equipment[c.equipment.backgroundOption];
    opt?.items.forEach((r) => {
      const id = r.id === '@toolChoice' ? c.backgroundToolChoice ?? '' : r.id;
      const it = itemFromCatalog(id, r.qty ?? 1, r.note);
      if (it) items.push(it);
    });
    gp += opt?.gp ?? 0;
  } else if (c.background?.kind === 'custom') {
    gp += c.background.custom.gp || 0;
    if (c.background.custom.equipment.trim()) items.push({
      uid: uid(), name: 'Equipaggiamento del background', qty: 1, weightLb: 0, valueGp: 0, category: 'personal',
      description: c.background.custom.equipment, properties: '', equipped: false, homebrew: true,
    });
  }
  // equipaggia automaticamente armatura, scudo e la prima arma
  const armor = items.find((i) => i.category === 'armor');
  if (armor) armor.equipped = true;
  const shield = items.find((i) => i.category === 'shield');
  if (shield) shield.equipped = true;
  const weapon = items.find((i) => i.category === 'weapon');
  if (weapon) weapon.equipped = true;
  items.forEach((i) => (i.fromStart = true));
  const kept = c.inventory.filter((i) => !i.fromStart);
  const prevGp = c.equipment.startGp ?? 0;
  return {
    ...c,
    inventory: [...items, ...kept],
    coins: { ...c.coins, gp: Math.max(0, c.coins.gp - prevGp + gp) },
    equipment: { ...c.equipment, applied: true, startGp: gp },
  };
}
