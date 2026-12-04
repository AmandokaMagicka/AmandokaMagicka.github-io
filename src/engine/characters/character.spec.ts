import { createAbilityScoreSet } from '../rules/abilities';
import { createConditionState } from '../rules/conditions';
import { createHitPointTrack } from '../rules/hit-points-armor';
import { CharacterCatalogIndex, CharacterRecord, createCharacterDraft, getCharacterArmorClass, getCharacterHitDice,
  getCharacterLevel, getCharacterSpecializations, isCatalogSnapshotCompatible, isCharacterPlayable, validateCharacter } from './character';
import { migrateCharacterStore, CharacterStoreError } from './character-store';

const manifest = { formatVersion: 1, sourceVersion: 'SRD 5.2.1', catalogs: {} };
const index: CharacterCatalogIndex = {
  manifest,
  catalogs: new Map([
    ['species', file('species', ['species.human'])], ['classes', file('classes', ['classes.fighter'])],
    ['backgrounds', file('backgrounds', ['backgrounds.acolyte'])], ['feats', file('feats', ['feats.alert'])],
    ['equipment', file('equipment', ['equipment.adventurers-pack'])],
    ['languages', file('languages', ['languages.common', 'languages.elvish', 'languages.dwarvish'])],
  ]),
};
const ref = (category: 'species' | 'classes' | 'backgrounds' | 'feats' | 'languages', id: string) => ({ category, id });

function file(category: string, ids: string[]) {
  return { formatVersion: 1, category: category as never,
    records: ids.map((id) => ({ id, name: id, category: category as never,
      mechanics: category === 'classes' ? { saving_throws: [{ name: 'Strength' }, { name: 'Dexterity' }] }
        : category === 'feats' ? { type: 'Origin' } : {},
      source: { documentId: 'srd-2024', reference: 'official' }, relationships: [], execution: 'pending' as const })) };
}

function playableDraft(): CharacterRecord {
  const draft = createCharacterDraft('character-1', 'Mira', '2026-12-02T12:00:00.000Z', manifest);
  return {
    ...draft,
    species: ref('species', 'species.human'), background: ref('backgrounds', 'backgrounds.acolyte'),
    classProgression: [{ classId: 'classes.fighter', levels: 1 }],
    abilityDistribution: { method: 'standard-array' },
    abilities: createAbilityScoreSet({ strength: 15, dexterity: 14, constitution: 13, intelligence: 12, wisdom: 10, charisma: 8 }),
    selectedSkills: ['athletics', 'perception'],
    proficiencyChoices: [
      { sourceId: 'class:classes.fighter:skills', selections: [{ kind: 'skill', target: 'athletics' }, { kind: 'skill', target: 'perception' }] },
      { sourceId: 'species:species.human:skillful', selections: [{ kind: 'skill', target: 'history' }] },
    ],
    proficiencies: [
      { id: 'athletics', kind: 'skill', target: 'athletics', rank: 'proficient', source: { id: 'background', name: 'Antecedente' } },
      { id: 'perception', kind: 'skill', target: 'perception', rank: 'proficient', source: { id: 'background', name: 'Antecedente' } },
      { id: 'strength-save', kind: 'saving-throw', target: 'strength', rank: 'proficient', source: { id: 'fighter', name: 'Classe' } },
      { id: 'dexterity-save', kind: 'saving-throw', target: 'dexterity', rank: 'proficient', source: { id: 'fighter', name: 'Classe' } },
    ],
    feats: [ref('feats', 'feats.alert')],
    languages: [ref('languages', 'languages.common'), ref('languages', 'languages.elvish'), ref('languages', 'languages.dwarvish')],
    // Exercise a persisted pre-F04-F record: legacy records have no claim marker.
    startingEquipment: undefined,
    inventory: [{ item: { category: 'equipment', id: 'equipment.adventurers-pack' }, quantity: 1 }],
    hitPoints: createHitPointTrack('fighter', 1),
    armorClassSetup: { base: { kind: 'unarmored' }, modifiers: [] },
    movement: { walk: 30 },
  };
}

describe('F04-A character domain model', () => {
  it('creates an incomplete draft without treating it as playable', () => {
    const draft = createCharacterDraft('draft-1', '  Mira  ', '2026-12-02T12:00:00.000Z', manifest);
    expect(draft.name).toBe('Mira');
    expect(draft.status).toBe('draft');
    expect(isCharacterPlayable(draft, index)).toBe(false);
    expect(() => validateCharacter(draft, index, true)).toThrow('distribuição de atributos');
    expect(validateCharacter(draft, index).status).toBe('draft');
  });

  it('validates a completed record against catalog references and existing engines', () => {
    const draft = playableDraft();
    expect(validateCharacter({ ...draft, status: 'complete' }, index, true).status).toBe('complete');
    expect(isCharacterPlayable({ ...draft, status: 'complete' }, index)).toBe(true);
    expect(getCharacterLevel(draft)).toBe(1);
    expect(getCharacterHitDice(draft)).toEqual([{ hitDie: 10, classes: ['fighter'], total: 1, used: 0, available: 1 }]);
    expect(getCharacterArmorClass(draft)?.total).toBe(12);
    expect(() => validateCharacter({ ...draft, species: ref('species', 'species.unknown') }, index)).toThrow('Referência inexistente');
  });

  it('derives expertise from proficiency grants and records catalog compatibility', () => {
    const draft = playableDraft();
    draft.proficiencies.push({ id: 'arcana', kind: 'skill', target: 'arcana', rank: 'expertise', source: { id: 'feature', name: 'Característica' } },
      { id: 'arcana-proficiency', kind: 'skill', target: 'arcana', rank: 'proficient', source: { id: 'training', name: 'Treinamento' } });
    expect(getCharacterSpecializations(draft)).toEqual(['arcana']);
    expect(isCatalogSnapshotCompatible(draft, manifest)).toBe(true);
    expect(isCatalogSnapshotCompatible(draft, { ...manifest, sourceVersion: 'SRD future' })).toBe(false);
  });

  it('migrates legacy records without discarding unknown narrative fields and rejects unknown formats', () => {
    const migrated = migrateCharacterStore({ records: [{ id: 'old-1', name: 'Old', notesFromOldVersion: 'keep me' }] }, manifest, '2026-12-02T12:00:00.000Z');
    expect(migrated.formatVersion).toBe(1);
    expect(migrated.records[0]).toMatchObject({ id: 'old-1', name: 'Old', status: 'draft', notesFromOldVersion: 'keep me' });
    expect(() => migrateCharacterStore({ formatVersion: 88, records: [] }, manifest, '2026-12-02T12:00:00.000Z')).toThrow(CharacterStoreError);
  });
});
