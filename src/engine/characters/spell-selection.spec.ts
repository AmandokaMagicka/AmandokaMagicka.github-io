import { CatalogRecord } from '../catalog/catalog-types';
import { CharacterSpell } from './character';
import { validateSpellSelectionRules } from './spell-selection';

const catalog = (id: string, level: number, lists = ['wizard']) => ({ id, name: id, category: 'spells', mechanics: { level, lists }, source: { documentId: 'srd', reference: 'SRD 5.2.1' }, relationships: [], execution: 'supported' }) as CatalogRecord;
const pick = (id: string, kind: CharacterSpell['kind'] = 'spellbook'): CharacterSpell => ({ spell: { id, category: 'spells' }, kind, source: { id: 'class:classes.wizard', name: 'Mago' }, ability: 'intelligence' });

describe('F04-G.2 spell selection rules', () => {
  const wizard = [{ classId: 'classes.wizard', levels: 1 }];
  it('accepts catalog spells from class list within the available circle', () => {
    expect(() => validateSpellSelectionRules([pick('spells.magic-missile')], wizard, [catalog('spells.magic-missile', 1)])).not.toThrow();
  });
  it('rejects missing catalog entries, wrong lists, circles, and cantrip/category mismatch', () => {
    expect(() => validateSpellSelectionRules([pick('spells.nope')], wizard, [])).toThrow('inexistente');
    expect(() => validateSpellSelectionRules([pick('spells.other')], wizard, [catalog('spells.other', 1, ['cleric'])])).toThrow('não pertence');
    expect(() => validateSpellSelectionRules([pick('spells.high')], wizard, [catalog('spells.high', 2)])).toThrow('círculo disponível');
    expect(() => validateSpellSelectionRules([pick('spells.cantrip')], wizard, [catalog('spells.cantrip', 0)])).toThrow('categoria selecionada');
  });
  it('enforces wizard spellbook size and mandatory initial choices', () => {
    expect(() => validateSpellSelectionRules([], wizard, [], true)).toThrow('pendentes');
    const six = Array.from({ length: 6 }, (_, i) => pick(`spells.${i}`));
    const cantrips = Array.from({ length: 3 }, (_, i) => pick(`spells.c${i}`, 'cantrip'));
    const all = [...six, ...cantrips];
    expect(() => validateSpellSelectionRules(all, wizard, all.map(s => catalog(s.spell.id, s.kind === 'cantrip' ? 0 : 1)), true)).not.toThrow();
    expect(() => validateSpellSelectionRules([...all, pick('spells.extra')], wizard, [...all.map(s => catalog(s.spell.id, s.kind === 'cantrip' ? 0 : 1)), catalog('spells.extra', 1)])).toThrow('excede');
  });
});
