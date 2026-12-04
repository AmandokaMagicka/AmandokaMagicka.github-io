import { AbilityValues, ABILITY_NAMES, createAbilityScoreSet } from './abilities';
import {
  addProficiencyGrant, calculatePassivePerception, calculateSkillModifier, characterProficiencyBonus,
  calculateSavingThrowModifier, hasArmorTraining, hasSavingThrowProficiency, hasToolProficiency, hasWeaponProficiency,
  monsterProficiencyBonus, ProficiencyGrant, ProficiencyRuleError, SKILL_ABILITIES, SKILL_NAMES,
} from './proficiencies';

const scores = createAbilityScoreSet(Object.fromEntries(ABILITY_NAMES.map((ability) => [ability, 14])) as AbilityValues);
const source = (id: string) => ({ id, name: `Fonte ${id}` });
const grant = (id: string, kind: ProficiencyGrant['kind'], target: string, rank: string, sourceId = id): ProficiencyGrant =>
  ({ id, kind, target, rank, source: source(sourceId) } as ProficiencyGrant);

describe('proficiency rules (F03-B)', () => {
  it('maps all 18 SRD skills to their default abilities', () => {
    expect(SKILL_NAMES).toHaveLength(18);
    expect(SKILL_ABILITIES).toEqual({
      acrobatics: 'dexterity', animalHandling: 'wisdom', arcana: 'intelligence', athletics: 'strength',
      deception: 'charisma', history: 'intelligence', insight: 'wisdom', intimidation: 'charisma',
      investigation: 'intelligence', medicine: 'wisdom', nature: 'intelligence', perception: 'wisdom',
      performance: 'charisma', persuasion: 'charisma', religion: 'intelligence', sleightOfHand: 'dexterity',
      stealth: 'dexterity', survival: 'wisdom',
    });
  });

  it('derives saving-throw modifiers from F03-A scores and F03-B grants', () => {
    const grants = [grant('wisdom-save', 'saving-throw', 'wisdom', 'proficient')];
    expect(calculateSavingThrowModifier(scores, 'wisdom', 3, grants)).toMatchObject({
      abilityModifier: 2, proficiencyModifier: 3, total: 5, proficient: true, sourceIds: ['wisdom-save'],
    });
    expect(calculateSavingThrowModifier(scores, 'strength', 3, grants)).toMatchObject({
      abilityModifier: 2, proficiencyModifier: 0, total: 2, proficient: false, sourceIds: [],
    });
  });

  it.each(Array.from({ length: 20 }, (_, i) => [i + 1, 2 + Math.floor(i / 4)]))(
    'calculates character PB at level %s', (level, expected) => expect(characterProficiencyBonus(level)).toBe(expected),
  );
  it.each([[0, 2], ['1/8', 2], ['1/4', 2], ['1/2', 2], [1, 2], [5, 3], [9, 4], [13, 5], [17, 6], [21, 7], [25, 8], [29, 9]] as const)(
    'calculates monster PB for CR %s', (cr, expected) => expect(monsterProficiencyBonus(cr)).toBe(expected),
  );
  it('rejects out-of-domain levels, CRs and bonuses', () => {
    expect(() => characterProficiencyBonus(0)).toThrowError(ProficiencyRuleError);
    expect(() => characterProficiencyBonus(21)).toThrowError(ProficiencyRuleError);
    expect(() => monsterProficiencyBonus(0.3)).toThrowError(ProficiencyRuleError);
    expect(() => monsterProficiencyBonus(31)).toThrowError(ProficiencyRuleError);
    expect(() => calculateSkillModifier(scores, 'perception', 10, [])).toThrowError(ProficiencyRuleError);
  });

  it('calculates default and alternate ability skill modifiers', () => {
    const strengthSkill = addProficiencyGrant([], grant('athletics', 'skill', 'athletics', 'proficient'));
    const normal = calculateSkillModifier(scores, 'athletics', 3, strengthSkill);
    const alternate = calculateSkillModifier(scores, 'athletics', 3, strengthSkill, { ability: 'charisma' });
    expect(normal).toMatchObject({ ability: 'strength', abilityModifier: 2, proficiencyModifier: 3, total: 5 });
    expect(alternate).toMatchObject({ ability: 'charisma', total: 5 });
    expect(() => calculateSkillModifier(scores, 'athletics', 3, strengthSkill, { ability: 'luck' as never }))
      .toThrowError(ProficiencyRuleError);
  });

  it('applies Expertise once, half proficiency rounded down, and prevents duplicate stacking', () => {
    let grants = addProficiencyGrant([], grant('p1', 'skill', 'perception', 'proficient', 'training'));
    grants = addProficiencyGrant(grants, grant('p2', 'skill', 'perception', 'proficient', 'background'));
    expect(calculateSkillModifier(scores, 'perception', 4, grants).proficiencyModifier).toBe(4);
    grants = addProficiencyGrant(grants, grant('expert', 'skill', 'perception', 'expertise'));
    expect(calculateSkillModifier(scores, 'perception', 4, grants).proficiencyModifier).toBe(8);
    const half = addProficiencyGrant([], grant('half', 'skill', 'arcana', 'half'));
    expect(calculateSkillModifier(scores, 'arcana', 3, half).proficiencyModifier).toBe(1);
    const featureHalf = addProficiencyGrant([], grant('jack', 'ability-check', 'any', 'half'));
    expect(calculateSkillModifier(scores, 'arcana', 3, featureHalf).proficiencyModifier).toBe(1);
    expect(() => addProficiencyGrant([], grant('e', 'skill', 'arcana', 'expertise'))).toThrowError(ProficiencyRuleError);
    const expertise = addProficiencyGrant(half, grant('prof', 'skill', 'arcana', 'proficient'));
    const withExpertise = addProficiencyGrant(expertise, grant('expert1', 'skill', 'arcana', 'expertise', 'feature1'));
    expect(() => addProficiencyGrant(withExpertise, grant('expert2', 'skill', 'arcana', 'expertise', 'feature2')))
      .toThrowError(ProficiencyRuleError);
  });

  it('keeps source records and makes repeated equivalent grants idempotent', () => {
    const first = grant('first', 'skill', 'stealth', 'proficient', 'origin');
    const grants = addProficiencyGrant([], first);
    const second = grant('second', 'skill', 'stealth', 'proficient', 'origin');
    const deduped = addProficiencyGrant(grants, second);
    expect(deduped).toHaveLength(1);
    expect(deduped[0].source).toEqual({ id: 'origin', name: 'Fonte origin' });
    expect(() => addProficiencyGrant(grants, first)).toThrowError(ProficiencyRuleError);
  });

  it('adds a tool bonus once and grants Advantage when its check also uses a proficient skill', () => {
    let grants = addProficiencyGrant([], grant('tool', 'tool', 'thieves tools', 'proficient'));
    let result = calculateSkillModifier(scores, 'sleightOfHand', 3, grants, { tool: "Thieves Tools" });
    expect(result).toMatchObject({ proficiencyModifier: 3, advantage: false });
    grants = addProficiencyGrant(grants, grant('skill', 'skill', 'sleightOfHand', 'proficient'));
    result = calculateSkillModifier(scores, 'sleightOfHand', 3, grants, { tool: 'thieves tools' });
    expect(result).toMatchObject({ proficiencyModifier: 3, advantage: true });
    const expert = addProficiencyGrant(grants, grant('expert', 'skill', 'sleightOfHand', 'expertise'));
    expect(calculateSkillModifier(scores, 'sleightOfHand', 3, expert, { tool: 'thieves tools' }))
      .toMatchObject({ proficiencyModifier: 6, advantage: true });
  });

  it('models saving throws, weapons, tools and armor training as distinct grants', () => {
    let grants = addProficiencyGrant([], grant('save', 'saving-throw', 'wisdom', 'proficient'));
    grants = addProficiencyGrant(grants, grant('weapon', 'weapon', 'longsword', 'proficient'));
    grants = addProficiencyGrant(grants, grant('tool', 'tool', 'smith tools', 'proficient'));
    grants = addProficiencyGrant(grants, grant('armor', 'armor-training', 'medium', 'trained'));
    expect(hasSavingThrowProficiency(grants, 'wisdom')).toBe(true);
    expect(hasWeaponProficiency(grants, 'longsword')).toBe(true);
    expect(hasToolProficiency(grants, 'smith tools')).toBe(true);
    expect(hasArmorTraining(grants, 'medium')).toBe(true);
    expect(hasArmorTraining(grants, 'heavy')).toBe(false);
  });

  it('calculates Passive Perception from the effective Wisdom modifier and grants', () => {
    const grants = addProficiencyGrant([], grant('perception', 'skill', 'perception', 'proficient'));
    expect(calculatePassivePerception(scores, 2, grants)).toBe(14);
    expect(calculatePassivePerception(scores, 2, grants, 'advantage')).toBe(19);
    expect(calculatePassivePerception(scores, 2, grants, 'disadvantage')).toBe(9);
  });

  it('rejects invalid proficiency records and duplicated IDs in supplied state', () => {
    expect(() => addProficiencyGrant([], grant('bad', 'skill', 'fake-skill', 'proficient'))).toThrowError(ProficiencyRuleError);
    const duplicate = grant('same', 'skill', 'perception', 'proficient');
    expect(() => calculateSkillModifier(scores, 'perception', 2, [duplicate, duplicate])).toThrowError(ProficiencyRuleError);
    const orphanedExpertise = grant('expert', 'skill', 'perception', 'expertise');
    expect(() => calculateSkillModifier(scores, 'perception', 2, [orphanedExpertise])).toThrowError(ProficiencyRuleError);
    const doubleExpertise = [
      grant('training', 'skill', 'perception', 'proficient'),
      grant('expertise-one', 'skill', 'perception', 'expertise', 'feature-one'),
      grant('expertise-two', 'skill', 'perception', 'expertise', 'feature-two'),
    ];
    expect(() => calculateSkillModifier(scores, 'perception', 2, doubleExpertise)).toThrowError(ProficiencyRuleError);
  });
});
