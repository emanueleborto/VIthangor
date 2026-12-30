import { describe,expect,it,test } from 'vitest';
import { optimized,changeLevel,fillBlanks,START_LEVEL,whatChanges } from './vithangor';
import { derive,spellNumbers } from '../rules/engine';
import { isPlayable } from '../rules/validation';
import { d20Test } from '../rules/checks';
import { SPELL_BY_ID } from '../data';
import { migrateCharacter } from './storage';
import { applyShortRest } from '../rules/rest';

for(let level=1;level<=20;level++) test('Vithangor '+level,()=>{
  const c=optimized(level), d=derive(c);
  expect(isPlayable(c).missing).toEqual([]);
  expect(d.hpMax).toBe(3+level*(level>=16?10:9));
  const slots=['2','3','42','43','432','433','4331','4332','43331','43332','433321','433321','4333211','4333211','43332111','43332111','433321111','433331111','433332111','433332211'];
  expect(d.slotsMax.filter(Boolean).join('')).toBe(slots[level-1]);
  expect(d.preparedMax).toBe([4,5,6,7,9,10,11,12,14,15,16,16,17,17,18,18,19,20,21,22][level-1]);
  expect(d.ac).toBe(17);
  expect(c.coins.gp).toBe(15);
  expect(d.spellDc).toBe([13,13,13,14,15,15,15,16,17,17,17,17,18,18,18,18,19,19,19,19][level-1]);
  expect(d.spellAttack).toBe(d.spellDc-8);
  expect(d.saves.con.bonus).toBe((level>=16?4:3)+(level>=12?d.pb:0));
  expect(d.skills.find(s=>s.id==='deception')?.bonus).toBe(level>=16?2*d.pb:0);
  expect(d.skills.find(s=>s.id==='arcana')?.bonus).toBe(d.pb+d.mods.wis-1);
  expect(d20Test(c,d,{kind:'save',ability:'con',concentration:true}).mode).toBe(level>=4?'adv':'normal');
  expect(d20Test(c,d,{kind:'save',ability:'con'}).mode).toBe('normal');
  expect(c.prepared.length).toBe(d.preparedMax);
  expect(c.cantrips.length).toBe(d.cantripsMax);
  expect(d.alwaysPrepared.length).toBe(level<3?0:Math.min(10,2*Math.ceil(level/2)));
  expect(d.magicInitiate[0].spell).toBe('shield');
  expect(d.resources.find(r=>r.key==='channelDivinity')?.max??0).toBe(level<2?0:level<6?2:level<18?3:4);
  expect(d.scores.wis.total).toBe(level<4?17:level<8?18:level<19?20:21);
  for(const id of [...c.prepared,...c.cantrips,...d.alwaysPrepared.map(x=>x.id)]) expect(SPELL_BY_ID.has(id),id).toBe(true);
});
test('Danni, passaggio di livello e recupero del Dono',()=>{
 const c=optimized(8);
 c.state.hpCurrent-=6;
 expect(spellNumbers(SPELL_BY_ID.get('toll-the-dead')!,0,8,5,true).damage[0].text).toBe('2d8 +5');
 const high=changeLevel(c,20);
 expect(high.state.hpCurrent).toBe(197);
 high.state.resources.fate=1;
 expect(applyShortRest(high,derive(high),[]).state.resources.fate).toBe(0);
});

describe('che cosa cambia salendo di livello', () => {
  it('elenca solo ciò che è nuovo', () => {
    const c = optimized(1), g = whatChanges(c, 2);
    expect(g.features.map((f) => f.id)).toEqual(['channel-divinity']);
    expect(g.numbers.find((n) => n.label === 'Punti ferita')?.from).toBe('12');
    expect(g.numbers.some((n) => n.from === n.to)).toBe(false);
    expect(whatChanges(c, 3).features.map((f) => f.id)).toContain('invoke-duplicity-2024');
  });
  it('ogni livello dal 2º al 20º ha qualcosa da mostrare', () => {
    for (let l = 2; l <= 20; l++) { const g = whatChanges(optimized(l - 1), l); expect(g.features.length + g.spells.length + g.numbers.length).toBeGreaterThan(0); }
  });
});

describe('scheda predefinita', () => {
  it('parte dal 3º livello, con aspetto e divinità compilati', () => {
    const c = optimized(START_LEVEL);
    expect(c.level).toBe(3);
    for (const v of [c.age, c.height, c.weight, c.appearance, c.deity.symbol, c.deity.alignment]) expect(v).not.toBe('');
  });
  it('nelle schede salvate riempie solo i campi vuoti', () => {
    const old = { ...optimized(1), age: '', height: '1,40 m', weight: '', appearance: 'Mio testo', notes: 'Nota' };
    old.state.hpCurrent = 5;
    const c = fillBlanks(old);
    expect([c.height, c.appearance]).toEqual(['1,40 m', 'Mio testo']);
    expect(c.age).not.toBe('');
    expect({ ...c, age: '', weight: '' }).toEqual(old);
  });
});

describe('lista di incantesimi della campagna', () => {
  const wanted: Record<number, string[]> = {
    0: ['guidance', 'toll-the-dead', 'spare-the-dying', 'thaumaturgy', 'sacred-flame', 'word-of-radiance'],
    1: ['healing-word', 'bless', 'command', 'detect-magic'],
    2: ['blindness-deafness', 'aid'],
    3: ['spirit-guardians', 'revivify', 'dispel-magic'],
    4: ['banishment', 'death-ward'],
    5: ['summon-celestial', 'mass-cure-wounds', 'greater-restoration'],
    6: ['heal', 'heroes-feast'], 7: ['power-word-fortify', 'fire-storm', 'conjure-celestial'], 8: ['sunburst', 'holy-aura'], 9: ['mass-heal'],
  };
  const domain: Record<number, string[]> = {
    3: ['charm-person', 'disguise-self', 'invisibility', 'pass-without-trace'], 5: ['hypnotic-pattern', 'nondetection'],
    7: ['confusion', 'dimension-door'], 9: ['dominate-person', 'modify-memory'],
  };
  it('al 20º livello ci sono tutti, al livello di incantesimo giusto', () => {
    const c = optimized(20), have = [...c.cantrips, ...c.prepared];
    for (const [l, ids] of Object.entries(wanted)) for (const id of ids) {
      expect(have, id).toContain(id);
      expect(SPELL_BY_ID.get(id)!.level, id).toBe(Number(l));
    }
    expect(c.magicInitiate).toMatchObject({ cantrips: ['mind-sliver', 'ray-of-frost'], spell: 'shield' });
  });
  it('a ogni livello si prepara solo ciò che si può lanciare e salendo esce solo Dardo tracciante, al 14º', () => {
    for (let l = 1; l <= 20; l++) {
      const c = optimized(l), d = derive(c);
      for (const id of [...c.prepared, ...c.cantrips]) {
        const s = SPELL_BY_ID.get(id)!;
        expect(s.level, `${id} al ${l}º`).toBeLessThanOrEqual(d.maxSpellLevel);
        expect(s.classes, id).toContain('cleric');
      }
      expect(new Set(c.prepared).size).toBe(c.prepared.length);
      const always = d.alwaysPrepared.map((x) => x.id);
      expect([...always].sort()).toEqual(Object.entries(domain).filter(([at]) => Number(at) <= l).flatMap(([, ids]) => ids).sort());
      if (l > 1) expect(whatChanges(optimized(l - 1), l).leaving, `${l}º`).toEqual(l === 14 ? ['guiding-bolt'] : []);
    }
  });
  it('Scheggia mentale ha tiro salvezza e danni', () => {
    const s = SPELL_BY_ID.get('mind-sliver')!;
    expect(s.saves).toEqual(['int']);
    expect(spellNumbers(s, 0, 11, 5, false).damage[0].text).toBe('3d6');
  });
  const v5 = (extra: object) => ({ ...JSON.parse(JSON.stringify(optimized(4))), schemaVersion: 5,
    prepared: ['bless', 'healing-word', 'cure-wounds', 'guiding-bolt', 'detect-magic', 'aid', 'lesser-restoration'],
    cantrips: ['guidance', 'sacred-flame', 'toll-the-dead', 'word-of-radiance', 'light'],
    magicInitiate: { list: 'wizard', ability: 'wis', cantrips: ['mage-hand', 'minor-illusion'], spell: 'shield' }, ...extra });
  it('una scheda salvata con le vecchie liste passa a quelle nuove', () => {
    const c = migrateCharacter(v5({ notes: 'Nota' })), b = optimized(4);
    expect([c.prepared, c.cantrips, c.magicInitiate, c.notes]).toEqual([b.prepared, b.cantrips, b.magicInitiate, 'Nota']);
  });
  it('le scelte fatte a mano restano, e la conversione avviene una volta sola', () => {
    const mine = ['bless', 'silence'];
    expect(migrateCharacter(v5({ prepared: mine })).prepared).toEqual(mine);
    expect(migrateCharacter(v5({ schemaVersion: 6 })).cantrips).toContain('light');
  });
});
