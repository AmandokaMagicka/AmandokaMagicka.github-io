import { CatalogRecord } from './catalog-types';
import { toEngineClassReference, toEngineSkillReference } from './catalog-adapters';

const catalogRecord = (category: string, id: string, name: string, mechanics: Record<string, unknown>): CatalogRecord => ({
  category: category as CatalogRecord['category'], id, name, mechanics,
  relationships: [], source: { documentId: 'srd-5.2.1', reference: 'https://www.dndbeyond.com/srd' }, execution: 'pending',
});

describe('catalog adapters to existing rule engines', () => {
  it('maps skill catalog attributes and names to F03-B engine identifiers', () => {
    expect(toEngineSkillReference(catalogRecord('skills', 'skills.sleight-of-hand', 'Sleight of Hand', { ability: 'dexterity' })))
      .toEqual({ id: 'sleightOfHand', ability: 'dexterity' });
    expect(() => toEngineSkillReference(catalogRecord('skills', 'skills.invalid', 'Unknown Skill', { ability: 'strength' }))).toThrow();
  });

  it('reuses F03-D hit-die definitions for class catalog entries', () => {
    expect(toEngineClassReference(catalogRecord('classes', 'classes.wizard', 'Wizard', {}))).toEqual({ id: 'wizard', hitDie: 6 });
    expect(() => toEngineClassReference(catalogRecord('classes', 'classes.artificer', 'Artificer', {}))).toThrow();
  });
});
