import { createCharacterDraft, validateCharacter } from './character';
import { createHitPointTrack } from '../rules/hit-points-armor';
import { CharacterCatalogIndex, CharacterRecord } from './character';
import { CatalogRecord } from '../catalog/catalog-types';
import {
  assignCharacterAbilityScores, CharacterAbilityDistributionError, deriveCharacterAbilityValues, getPointBuyBudgetStatus,
  rollCharacterAbilityScores, selectCharacterAbilityDistributionMethod, setCharacterBackgroundAbilityIncrease,
} from './ability-distribution';
import { replaceCharacterBackground } from './origins';
import { addAbilityModification, effectiveAbilityScore } from '../rules/abilities';

function record(category: string, id: string, name: string, mechanics: Record<string, unknown> = {}): CatalogRecord {
  return { category: category as never, id, name, mechanics, relationships: [], execution: 'pending',
    source: { documentId: 'srd-2024', reference: 'official' } };
}

function background(id: string, abilities: string[], skills: string[], skillNames: string, toolId: string, toolName: string,
  featId: string, featName: string, equipmentId: string, equipmentName: string, gold: number, toolText: string): CatalogRecord {
  return record('backgrounds', id, id, {
    benefits: [
      { type: 'ability_score', desc: abilities.map((value) => value[0].toUpperCase() + value.slice(1)).join(', ') },
      { type: 'skill_proficiency', desc: skillNames }, { type: 'tool_proficiency', desc: toolText },
      { type: 'feat', desc: featName }, { type: 'equipment', desc: `(A) ${equipmentName}, ${gold} GP; or (B) 50 GP` },
    ],
    creation: { abilityScores: abilities, skills, tools: [{ category: 'tools', id: toolId }], feat: {
      id: featId, ...(featId === 'feats.magic-initiate' ? { choices: { spellList: 'Cleric' } } : {}),
    }, equipmentOptions: [
      { id: 'A', items: [{ item: { category: 'equipment', id: equipmentId }, quantity: 1 }], gold },
      { id: 'B', items: [], gold: 50 },
    ] },
  });
}

const acolyte = background('backgrounds.acolyte', ['intelligence', 'wisdom', 'charisma'], ['insight', 'religion'],
  'Insight and Religion', 'tools.calligraphers-supplies', "Calligrapher's Supplies", 'feats.magic-initiate', 'Magic Initiate (Cleric)',
  'equipment.adventurers-pack', "Adventurer's Pack", 8, "Calligrapher's Supplies");
const criminal = background('backgrounds.criminal', ['dexterity', 'constitution', 'intelligence'], ['sleightOfHand', 'stealth'],
  'Sleight of Hand and Stealth', 'tools.thieves-tools', "Thieves' Tools", 'feats.alert', 'Alert',
  'equipment.burglar-pack', "Burglar's Pack", 16, "Thieves' Tools");
const index: CharacterCatalogIndex = {
  manifest: { formatVersion: 1, sourceVersion: 'SRD 5.2.1', catalogs: {} },
  catalogs: new Map([
    ['backgrounds', { formatVersion: 1, category: 'backgrounds', records: [acolyte, criminal] } as never],
    ['species', { formatVersion: 1, category: 'species', records: [record('species', 'species.human', 'Human')] } as never],
    ['classes', { formatVersion: 1, category: 'classes', records: [record('classes', 'classes.fighter', 'Fighter', {
      saving_throws: [{ name: 'Strength' }, { name: 'Dexterity' }], features: [],
    }), record('classes', 'classes.paladin', 'Paladin', { saving_throws: [{ name: 'Strength' }, { name: 'Charisma' }], features: [] })] } as never],
    ['subclasses', { formatVersion: 1, category: 'subclasses', records: [] } as never],
    ['feats', { formatVersion: 1, category: 'feats', records: [
      record('feats', 'feats.magic-initiate', 'Magic Initiate', { type: 'Origin', has_prerequisite: false, benefits: [] }),
      record('feats', 'feats.alert', 'Alert', { type: 'Origin', has_prerequisite: false, benefits: [] }),
      record('feats', 'feats.grappler', 'Grappler', { type: 'General', has_prerequisite: true,
        prerequisite: 'Level 4+, Strength or Dexterity 13+', benefits: [] }),
    ] } as never],
    ['tools', { formatVersion: 1, category: 'tools', records: [
      record('tools', 'tools.calligraphers-supplies', "Calligrapher's Supplies"), record('tools', 'tools.thieves-tools', "Thieves' Tools"),
    ] } as never],
    ['equipment', { formatVersion: 1, category: 'equipment', records: [
      record('equipment', 'equipment.adventurers-pack', "Adventurer's Pack"), record('equipment', 'equipment.burglar-pack', "Burglar's Pack"),
    ] } as never],
  ]),
};

const assignments = (values: number[]) => Object.fromEntries(
  ['strength', 'dexterity', 'constitution', 'intelligence', 'wisdom', 'charisma'].map((ability, i) => [ability, values[i]]),
) as Record<'strength' | 'dexterity' | 'constitution' | 'intelligence' | 'wisdom' | 'charisma', number>;

function draft(): CharacterRecord {
  return { ...createCharacterDraft('character-f04d', 'Mira', '2026-12-03T12:00:00.000Z', index.manifest),
    species: { id: 'species.human', category: 'species' }, background: { id: acolyte.id, category: 'backgrounds' },
    classProgression: [{ classId: 'classes.fighter', levels: 1 }],
    proficiencies: [
      { id: 'athletics', kind: 'skill', target: 'athletics', rank: 'proficient', source: { id: 'test', name: 'Teste' } },
      { id: 'perception', kind: 'skill', target: 'perception', rank: 'proficient', source: { id: 'test', name: 'Teste' } },
      { id: 'strength-save', kind: 'saving-throw', target: 'strength', rank: 'proficient', source: { id: 'fighter', name: 'Fighter' } },
    ], hitPoints: createHitPointTrack('fighter', 1),
  };
}

describe('F04-D character ability distribution', () => {
  it('assigns all six standard-array values once and rejects repeats or substitutions', () => {
    const selected = selectCharacterAbilityDistributionMethod(draft(), 'standard-array');
    const assigned = assignCharacterAbilityScores(selected, assignments([15, 14, 13, 12, 10, 8]), index);
    expect(assigned.abilityDistribution).toEqual({ method: 'standard-array' });
    expect(Object.values(assigned.abilities!).map((state) => state.base).sort((a, b) => b - a)).toEqual([15, 14, 13, 12, 10, 8]);
    expect(() => assignCharacterAbilityScores(selected, assignments([15, 14, 13, 12, 10, 10]), index)).toThrow();
  });

  it('validates point-buy cost, limits, spent points and remaining budget', () => {
    const scores = assignments([15, 15, 15, 8, 8, 8]);
    expect(getPointBuyBudgetStatus(scores)).toEqual({ budget: 27, spent: 27, remaining: 0 });
    const selected = selectCharacterAbilityDistributionMethod(draft(), 'point-buy');
    expect(assignCharacterAbilityScores(selected, scores, index).abilityDistribution?.method).toBe('point-buy');
    expect(() => assignCharacterAbilityScores(selected, assignments([15, 14, 14, 14, 10, 8]), index)).toThrow('limite é 27');
    expect(() => assignCharacterAbilityScores(selected, assignments([7, 15, 15, 8, 8, 8]), index)).toThrow('8 a 15');
    expect(getPointBuyBudgetStatus(assignments([15, 14, 14, 14, 10, 8])).remaining).toBe(-5);
  });

  it('generates six deterministic 4d6-drop-lowest scores once and keeps them across reads', () => {
    const selected = selectCharacterAbilityDistributionMethod(draft(), 'random-generation');
    let randomCalls = 0;
    const rolled = rollCharacterAbilityScores(selected, () => { randomCalls++; return [0, 0.2, 0.4, 0.6][(randomCalls - 1) % 4]; });
    expect(randomCalls).toBe(24);
    expect(rolled.abilityDistribution?.generatedScores).toEqual([9, 9, 9, 9, 9, 9]);
    const restored = validateCharacter(JSON.parse(JSON.stringify(rolled)), index);
    expect(restored.abilityDistribution?.generatedScores).toEqual([9, 9, 9, 9, 9, 9]);
    expect(randomCalls).toBe(24);
    expect(() => rollCharacterAbilityScores(rolled, () => { throw new Error('unexpected reroll'); })).toThrow('já foi registrada');
    const assigned = assignCharacterAbilityScores(rolled, assignments([9, 9, 9, 9, 9, 9]), index);
    expect(assigned.abilities?.charisma.base).toBe(9);
    expect(assignCharacterAbilityScores(rolled, assignments([9, 9, 9, 9, 9, 9]), index).abilityDistribution?.generatedScores).toEqual([9, 9, 9, 9, 9, 9]);
  });

  it('clears dependent increases and hit points when switching methods, but not when reselecting the same method', () => {
    const withScores = assignCharacterAbilityScores(selectCharacterAbilityDistributionMethod(draft(), 'standard-array'),
      assignments([15, 14, 13, 12, 10, 8]), index);
    const withIncrease = setCharacterBackgroundAbilityIncrease(withScores, { kind: 'two', increaseByTwo: 'intelligence', increaseByOne: 'wisdom' }, index);
    expect(withIncrease.backgroundAbilityIncrease).toBeDefined();
    expect(selectCharacterAbilityDistributionMethod(withIncrease, 'standard-array')).toBe(withIncrease);
    const switched = selectCharacterAbilityDistributionMethod(withIncrease, 'point-buy');
    expect(switched.abilities).toBeUndefined();
    expect(switched.backgroundAbilityIncrease).toBeUndefined();
    expect(switched.hitPoints).toBeUndefined();
  });

  it('applies legal background increases once, enforces distinct eligible abilities and replaces old increases', () => {
    let character = replaceCharacterBackground(draft(), 'backgrounds.acolyte', index);
    character = assignCharacterAbilityScores(selectCharacterAbilityDistributionMethod(character, 'standard-array'),
      assignments([15, 14, 13, 12, 10, 8]), index);
    const first = setCharacterBackgroundAbilityIncrease(character, { kind: 'two', increaseByTwo: 'intelligence', increaseByOne: 'wisdom' }, index);
    const replacement = setCharacterBackgroundAbilityIncrease(first, { kind: 'three', abilities: ['intelligence', 'wisdom', 'charisma'] }, index);
    expect(effectiveAbilityScore(replacement.abilities!.intelligence)).toBe(13);
    expect(replacement.abilities!.intelligence.modifications.filter((item) => item.source === 'background')).toHaveLength(1);
    expect(() => setCharacterBackgroundAbilityIncrease(first, { kind: 'two', increaseByTwo: 'strength', increaseByOne: 'wisdom' }, index)).toThrow('atributos distintos');
    const changedBackground = replaceCharacterBackground(replacement, 'backgrounds.criminal', index);
    expect(changedBackground.backgroundAbilityIncrease).toBeUndefined();
    expect(Object.values(changedBackground.abilities!).flatMap((state) => state.modifications).filter((item) => item.source === 'background')).toEqual([]);
  });

  it('enforces the background cap of 20 after other persisted ability modifications', () => {
    const selected = selectCharacterAbilityDistributionMethod(replaceCharacterBackground(draft(), 'backgrounds.criminal', index), 'random-generation');
    const rolled = rollCharacterAbilityScores(selected, () => 0.99);
    const assigned = assignCharacterAbilityScores(rolled, assignments([18, 18, 18, 18, 18, 18]), index);
    const boosted = { ...assigned, abilities: { ...assigned.abilities!, dexterity: addAbilityModification(assigned.abilities!.dexterity, {
      id: 'external-effect', source: 'test-effect', amount: 1, kind: 'effect', duration: 'temporary',
    }) } };
    expect(() => setCharacterBackgroundAbilityIncrease(boosted,
      { kind: 'two', increaseByTwo: 'dexterity', increaseByOne: 'constitution' }, index)).toThrow('acima de 20');
  });

  it('derives ability, skill, save, HP, AC, passive perception, multiclass and feat prerequisites from F03', () => {
    let character = replaceCharacterBackground(draft(), 'backgrounds.criminal', index);
    character = assignCharacterAbilityScores(selectCharacterAbilityDistributionMethod(character, 'standard-array'),
      assignments([15, 14, 13, 12, 10, 8]), index);
    character = setCharacterBackgroundAbilityIncrease(character, { kind: 'three', abilities: ['dexterity', 'constitution', 'intelligence'] }, index);
    const derived = deriveCharacterAbilityValues(character, index)!;
    expect(derived.modifiers).toMatchObject({ strength: 2, dexterity: 2, constitution: 2 });
    expect(derived.skills.find((skill) => skill.skill === 'athletics')?.total).toBe(4);
    expect(derived.savingThrows.find((save) => save.ability === 'strength')?.total).toBe(4);
    expect(derived.passivePerception).toBe(12);
    expect(derived.hitPoints?.maximum).toBe(12);
    expect(derived.armorClass?.total).toBe(12);
    expect(derived.multiclassIssue).toBeNull();
    expect(derived.featPrerequisiteIssue).toBeNull();

    const lowStrength = { ...character, feats: [{ id: 'feats.grappler', category: 'feats' as const }] };
    expect(deriveCharacterAbilityValues(lowStrength, index)?.featPrerequisiteIssue).toMatch(/Level 4/);
    const multiclass = { ...character, classProgression: [{ classId: 'classes.fighter', levels: 1 }, { classId: 'classes.paladin', levels: 1 }] };
    expect(deriveCharacterAbilityValues(multiclass, index)?.multiclassIssue).toMatch(/multiclasse/);
  });

  it('rejects reroll attempts outside the random method and score assignments outside the draft state', () => {
    expect(() => rollCharacterAbilityScores(draft())).toThrow('Selecione geração aleatória');
    const complete = { ...draft(), status: 'complete' as const };
    expect(() => selectCharacterAbilityDistributionMethod(complete, 'standard-array')).toThrow('rascunho');
  });
});
