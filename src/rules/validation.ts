// Validazione dei passaggi del Character Builder.
import { ABILITIES, type Character } from '../types';
import { CLERIC, featById, LANGUAGES, SPELL_BY_ID } from '../data';
import { validateAllMi } from './magicInitiate';
import {
  backgroundOf, derive, EPIC_BOON_LEVEL, levelChoiceLevels, POINT_BUY_BUDGET, pointBuyUsed, validateBackgroundAsi,
} from './engine';

export interface StepCheck { errors: string[]; warnings: string[] }

export const STEPS = [
  { id: 'info', title: 'Informazioni generali', help: 'Nome, livello e allineamento. Tutto resta modificabile in seguito.' },
  { id: 'species', title: 'Specie', help: 'Il nano secondo le regole 2024: tratti, velocità, sensi e resistenze.' },
  { id: 'class', title: 'Classe: chierico', help: 'Ordine divino, competenze nelle abilità, sottoclasse, equipaggiamento iniziale e punti ferita.' },
  { id: 'background', title: 'Background', help: 'Nel 2024 il background concede incrementi alle caratteristiche, un talento d\'origine, abilità e strumenti.' },
  { id: 'abilities', title: 'Caratteristiche', help: 'Costo in punti (27 da spendere), più gli incrementi del background e dei talenti di livello.' },
  { id: 'spells', title: 'Incantesimi', help: 'Trucchetti conosciuti e incantesimi preparati, calcolati in base al livello.' },
  { id: 'equipment', title: 'Equipaggiamento', help: 'Applica l\'equipaggiamento iniziale scelto e rivedi l\'inventario.' },
  { id: 'deity', title: 'Divinità', help: 'Nome, titolo, domini e dottrina della tua divinità. Tutto è personalizzabile.' },
  { id: 'story', title: 'Aspetto, lingue e storia', help: 'Ritratto, lingue, personalità e storia.' },
  { id: 'summary', title: 'Riepilogo', help: 'Controlla le scelte e apri la scheda interattiva.' },
] as const;

export function checkStep(c: Character, step: number): StepCheck {
  const errors: string[] = [];
  const warnings: string[] = [];
  const d = derive(c);
  const id = STEPS[step]?.id;

  if (id === 'info') {
    if (!c.name.trim()) errors.push('Inserisci il nome del personaggio.');
    if (!(c.level >= 1 && c.level <= 20)) errors.push('Il livello deve essere tra 1 e 20.');
    if (!c.alignment.trim()) errors.push('Scegli un allineamento.');
  }

  if (id === 'class') {
    if (!c.divineOrder) errors.push('Scegli un Ordine divino (Protettore o Taumaturgo).');
    if (c.classSkills.length !== CLERIC.skillChoices.count) errors.push(`Scegli esattamente ${CLERIC.skillChoices.count} abilità del chierico.`);
    if (c.classSkills.some((s) => !CLERIC.skillChoices.options.includes(s))) errors.push('Una delle abilità scelte non è nella lista del chierico.');
    if (c.level >= 3 && !c.subclassId) errors.push('Dal 3º livello devi scegliere una sottoclasse (Dominio).');
    if (c.level < 3 && c.subclassId) warnings.push('La sottoclasse è scelta, ma i suoi privilegi si sbloccano solo al 3º livello.');
    if (c.level >= 7 && !c.blessedStrikes) errors.push('Dal 7º livello scegli un\'opzione di Colpi benedetti.');
    if (!c.equipment.classOption) errors.push('Scegli l\'equipaggiamento iniziale del chierico (A o B).');
    if (c.hpMethod === 'rolled') {
      for (let l = 2; l <= c.level; l++) {
        const r = c.hpRolls[l - 2];
        if (!(r >= 1 && r <= CLERIC.hitDie)) { errors.push(`Inserisci il tiro del Dado Vita per il livello ${l} (1–${CLERIC.hitDie}).`); break; }
      }
    }
  }

  if (id === 'background') {
    const bg = backgroundOf(c);
    if (!bg) errors.push('Scegli un background ufficiale oppure creane uno personalizzato.');
    else {
      if (bg.kind === 'custom') {
        const cb = (c.background as { custom: { name: string; abilityOptions: string[]; skills: string[]; featId: string } }).custom;
        if (!cb.name.trim()) errors.push('Dai un nome al background personalizzato.');
        if (cb.abilityOptions.length !== 3) errors.push('Il background personalizzato deve indicare esattamente 3 caratteristiche.');
        if (cb.skills.length !== 2) errors.push('Il background personalizzato deve indicare 2 abilità.');
        if (!featById(cb.featId) || featById(cb.featId)!.category !== 'origin') errors.push('Scegli un talento d\'origine per il background personalizzato.');
      }
      const asiErr = validateBackgroundAsi(c.backgroundAsi, bg.abilityOptions);
      if (asiErr) errors.push(asiErr);
      if (bg.toolChoice && !c.backgroundToolChoice) errors.push('Scegli il set da gioco del background.');
      if (bg.kind === 'srd' && !c.equipment.backgroundOption) errors.push('Scegli l\'equipaggiamento del background (A o B).');
      if (bg.featId === 'magic-initiate') {
        validateAllMi(c).filter((v) => v.key === 'background').forEach((v) => v.errors.forEach((e) => errors.push(`Iniziato alla magia: ${e}`)));
      }
      if (bg.featId === 'skilled' && c.skilledChoices.length !== 3) errors.push('Talento Abile: scegli 3 abilità o strumenti.');
    }
  }

  if (id === 'abilities') {
    const used = pointBuyUsed(c.pointBuy);
    if (ABILITIES.some((a) => c.pointBuy[a] < 8 || c.pointBuy[a] > 15)) errors.push('Con il costo in punti ogni punteggio va da 8 a 15.');
    if (used > POINT_BUY_BUDGET) errors.push(`Hai speso ${used} punti su ${POINT_BUY_BUDGET}.`);
    else if (used < POINT_BUY_BUDGET) warnings.push(`Ti restano ${POINT_BUY_BUDGET - used} punti da spendere.`);
    for (const lvl of levelChoiceLevels(c.level)) {
      const ch = c.levelChoices[String(lvl)];
      const label = lvl === EPIC_BOON_LEVEL ? 'Dono epico' : 'Aumento dei punteggi';
      if (!ch) { errors.push(`Livello ${lvl}: completa la scelta «${label}».`); continue; }
      if (ch.kind === 'asi') {
        const vals = ABILITIES.map((a) => ch.asi[a] ?? 0).filter((v) => v > 0).sort();
        const ok = (vals.length === 1 && vals[0] === 2) || (vals.length === 2 && vals[0] === 1 && vals[1] === 1);
        if (!ok) errors.push(`Livello ${lvl}: +2 a una caratteristica oppure +1 a due.`);
        if (lvl === EPIC_BOON_LEVEL) warnings.push('Al 19º livello hai scelto un Aumento dei punteggi al posto di un Dono epico (consentito: «un altro talento per cui soddisfi i prerequisiti»).');
      } else {
        const f = featById(ch.featId);
        if (!f) errors.push(`Livello ${lvl}: talento non valido.`);
        else {
          if (f.effects.asiOne && !ch.ability) errors.push(`Livello ${lvl}: scegli la caratteristica da aumentare con ${f.name.it}.`);
          if (f.category === 'epic' && lvl < 19) errors.push(`Livello ${lvl}: i Doni epici richiedono il 19º livello.`);
          if (f.id === 'magic-initiate') validateAllMi(c).filter((v) => v.key === `level-${lvl}`).forEach((v) => v.errors.forEach((e) => errors.push(`Livello ${lvl}, Iniziato alla magia: ${e}`)));
          if (f.prerequisite?.anyOf) {
            const okPre = Object.entries(f.prerequisite.anyOf).some(([a, v]) => d.scores[a as keyof typeof d.scores].total >= (v ?? 0));
            if (!okPre) errors.push(`Livello ${lvl}: non soddisfi i prerequisiti di ${f.name.it}.`);
          }
        }
      }
    }
  }

  if (id === 'spells') {
    if (c.cantrips.length !== d.cantripsMax) errors.push(`Scegli ${d.cantripsMax} trucchetti (ora ${c.cantrips.length}).`);
    if (c.prepared.length > d.preparedMax) errors.push(`Puoi preparare al massimo ${d.preparedMax} incantesimi (ora ${c.prepared.length}).`);
    else if (c.prepared.length < d.preparedMax) warnings.push(`Puoi preparare ancora ${d.preparedMax - c.prepared.length} incantesimi.`);
    const always = new Set(d.alwaysPrepared.map((a) => a.id));
    for (const id2 of c.prepared) {
      const s = SPELL_BY_ID.get(id2) ?? c.customSpells.find((x) => x.id === id2);
      if (!s) { errors.push(`Incantesimo sconosciuto: ${id2}.`); continue; }
      if (s.level > d.maxSpellLevel) errors.push(`${s.name.it} è di livello ${s.level}: non hai ancora slot di quel livello.`);
      if (always.has(id2)) warnings.push(`${s.name.it} è già sempre preparato: rimuovilo dalla lista per non sprecare un posto.`);
    }
  }

  if (id === 'equipment') {
    if (!c.equipment.applied) warnings.push('L\'equipaggiamento iniziale non è ancora stato aggiunto all\'inventario.');
  }

  if (id === 'deity') {
    if (!c.deity.name.trim()) warnings.push('Nessuna divinità indicata.');
  }

  if (id === 'story') {
    const std = LANGUAGES.standard.map((l) => l.id);
    if (!c.languages.includes('common')) errors.push('Ogni personaggio conosce il Comune.');
    if (c.languages.filter((l) => l !== 'common' && std.includes(l)).length < 2) errors.push('Regole 2024: scegli due lingue standard oltre al Comune.');
  }

  if (id === 'summary') {
    for (let i = 0; i < STEPS.length - 1; i++) {
      const r = checkStep(c, i);
      if (r.errors.length) errors.push(`${STEPS[i].title}: ${r.errors.length} problemi da risolvere.`);
    }
  }
  return { errors, warnings };
}

export function builderProgress(c: Character): number {
  let ok = 0;
  for (let i = 0; i < STEPS.length - 1; i++) if (!checkStep(c, i).errors.length) ok++;
  return Math.round((ok / (STEPS.length - 1)) * 100);
}

/** Giocabile solo quando ogni passaggio obbligatorio del Builder è senza errori. */
export function isPlayable(c: Character): { ok: boolean; missing: { step: number; title: string; errors: string[] }[] } {
  const missing = STEPS.map((st, i) => ({ step: i, title: st.title, errors: st.id === 'summary' ? [] : checkStep(c, i).errors })).filter((x) => x.errors.length);
  return { ok: missing.length === 0, missing };
}
