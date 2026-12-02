import { RandomSource, rollDiceExpression } from '../dice/dice-engine';
import {
  ABILITY_NAMES, AbilityValues, addAbilityModification, calculateAbilityModifier, createAbilityScoreSet,
  effectiveAbilityScore, generateRandomAbilityScores,
} from './abilities';
import { resolveD20Test } from './checks';
import { applyCondition, createConditionState } from './conditions';
import {
  applyDamage, calculateArmorClass, createHitPointTrack, gainHitPointLevel, receiveTemporaryHitPoints,
  recalculateHitPointsForConstitution,
} from './hit-points-armor';
import { ProficiencyGrant } from './proficiencies';
import { createRestState, performRest } from './rests';

const source = (id: string) => ({ id, name: `Fonte ${id}` });
const scoresFor = (constitution = 10): AbilityValues => Object.fromEntries(
  ABILITY_NAMES.map((ability) => [ability, ability === 'constitution' ? constitution : 10]),
) as AbilityValues;
const sequence = (...values: number[]): RandomSource => {
  const samples = [...values];
  return () => samples.shift() ?? 0.999999;
};
const grant = (id: string, kind: ProficiencyGrant['kind'], target: string, rank: string): ProficiencyGrant => ({
  id, kind, target, rank, source: source(id),
} as ProficiencyGrant);

describe('F03 integrated rules (F02 + F03-A–F)', () => {
  it('carries deterministic F02 generation through ability modifiers and proficient d20 checks', () => {
    const randomScores = generateRandomAbilityScores({ strength: 18, dexterity: 18, constitution: 18, intelligence: 18, wisdom: 18, charisma: 18 }, sequence(...Array(24).fill(0.999999)));
    expect(effectiveAbilityScore(randomScores.strength)).toBe(18);
    expect(calculateAbilityModifier(effectiveAbilityScore(randomScores.strength))).toBe(4);
    const check = resolveD20Test({
      type: 'skill', skill: 'athletics', scores: randomScores, proficiencyBonus: 2,
      proficiencyGrants: [grant('athletics', 'skill', 'athletics', 'proficient')],
      difficultyClass: { kind: 'custom', value: 12 }, random: sequence(0),
    });
    expect(check.total).toBe(7); // natural 1 + Strength 4 + proficiency 2
    expect(check.success).toBe(false);
  });

  it('combines Expertise with advantage and disadvantage, including cancellation and selected faces', () => {
    const scores = createAbilityScoreSet(scoresFor());
    const grants = [grant('arcana-proficiency', 'skill', 'arcana', 'proficient'), grant('arcana-expertise', 'skill', 'arcana', 'expertise')];
    const base = { type: 'skill' as const, skill: 'arcana' as const, scores, proficiencyBonus: 3, proficiencyGrants: grants,
      difficultyClass: { kind: 'custom' as const, value: 10 } };
    const advantage = resolveD20Test({ ...base, advantageSources: [source('help')], random: sequence(0, 0.5) });
    expect(advantage.dice.finalRolls).toEqual([1, 11]);
    expect(advantage.modifiers.find((item) => item.kind === 'proficiency')?.amount).toBe(6);
    expect(advantage.dice.used).toBe(11);
    const canceled = resolveD20Test({ ...base, advantageSources: [source('help')], disadvantageSources: [source('fear')], random: sequence(0.99) });
    expect(canceled.dice.mode).toBe('normal');
    expect(canceled.dice.finalRolls).toHaveLength(1);
  });

  it('applies condition effects to checks and saving throws, then recovers Exhaustion on a long rest', () => {
    const scores = createAbilityScoreSet(scoresFor());
    let conditions = createConditionState('hero');
    conditions = applyCondition(conditions, { id: 'poison', condition: 'poisoned', source: source('poison'), duration: { kind: 'indefinite' } });
    conditions = applyCondition(conditions, { id: 'exhaustion', condition: 'exhaustion', exhaustionLevels: 2, source: source('exhaustion'), duration: { kind: 'indefinite' } });
    const check = resolveD20Test({ type: 'ability', ability: 'strength', scores, proficiencyBonus: 2, proficiencyGrants: [],
      difficultyClass: { kind: 'custom', value: 15 }, conditionState: conditions, random: sequence(0.5, 0) });
    expect(check.dice.mode).toBe('disadvantage');
    expect(check.modifiers.map((item) => item.amount)).toContain(-4);

    const restrained = applyCondition(conditions, { id: 'restrained', condition: 'restrained', source: source('net'), duration: { kind: 'indefinite' } });
    const save = resolveD20Test({ type: 'saving-throw', ability: 'dexterity', scores, proficiencyBonus: 2, proficiencyGrants: [],
      difficultyClass: { kind: 'custom', value: 10 }, conditionState: restrained, random: sequence(0, 0.99) });
    expect(save.dice.mode).toBe('disadvantage');

    const rest = createRestState({ hitPoints: createHitPointTrack('fighter', 0), abilities: scores, conditions,
      resources: [], abilityReductions: [], hitPointMaximumReductions: [] });
    const recovered = performRest(rest, { type: 'long', restId: 'long-1', startedAt: 0, endedAt: 480, completed: true,
      sleepMinutes: 360, lightActivityMinutes: 120 }, sequence());
    expect(recovered.stateAfter.conditions.applications.filter((item) => item.condition === 'exhaustion').map((item) => item.exhaustionLevels)).toEqual([1]);
  });

  it('integrates temporary HP, damage, Constitution recalculation, multiclass recovery and AC modifiers', () => {
    let abilities = createAbilityScoreSet(scoresFor(10));
    let hitPoints = createHitPointTrack('fighter', 0);
    hitPoints = gainHitPointLevel(hitPoints, 'rogue', 'fixed').track;
    hitPoints = receiveTemporaryHitPoints(hitPoints, 4, 'take-new');
    hitPoints = applyDamage(hitPoints, 7).track;
    expect([hitPoints.temporary, hitPoints.current]).toEqual([0, 7]);

    abilities = { ...abilities, constitution: addAbilityModification(abilities.constitution,
      { id: 'con-boost', source: 'effect', amount: 2, kind: 'bonus', duration: 'temporary' }) };
    hitPoints = recalculateHitPointsForConstitution(hitPoints, calculateAbilityModifier(effectiveAbilityScore(abilities.constitution))).track;
    expect(hitPoints.maximum).toBe(17);
    const rest = createRestState({ hitPoints, abilities, conditions: createConditionState('hero'), resources: [], abilityReductions: [], hitPointMaximumReductions: [] });
    const recovered = performRest(rest, { type: 'long', restId: 'multiclass-long', startedAt: 0, endedAt: 480, completed: true,
      sleepMinutes: 360, lightActivityMinutes: 120 }, sequence());
    expect(recovered.stateAfter.hitPoints.current).toBe(17);
    expect(recovered.stateAfter.hitPoints.hitDiceAllocations.map((entry) => entry.classId).sort()).toEqual(['fighter', 'rogue']);

    const armor = calculateArmorClass({ scores: abilities, base: { kind: 'unarmored' }, proficiencyGrants: [],
      modifiers: [{ id: 'ward', name: 'Égide', amount: 2, stackingKey: 'spell:ward' }] });
    expect(armor.total).toBe(12);
    expect(() => calculateArmorClass({ scores: abilities, base: { kind: 'unarmored' }, proficiencyGrants: [],
      modifiers: [{ id: 'ward-1', name: 'Égide', amount: 2, stackingKey: 'spell:ward' }, { id: 'ward-2', name: 'Égide repetida', amount: 2, stackingKey: 'spell:ward' }] })).toThrow();
  });

  it('does not grant benefits for interrupted rests and rejects inconsistent states before rolling', () => {
    const abilities = createAbilityScoreSet(scoresFor());
    const rest = createRestState({ hitPoints: createHitPointTrack('fighter', 0), abilities, conditions: createConditionState('hero'),
      resources: [], abilityReductions: [], hitPointMaximumReductions: [] });
    const interrupted = performRest(rest, { type: 'short', restId: 'short-interrupted', startedAt: 0, endedAt: 30,
      interruption: { minuteOffset: 20, kind: 'damage', damageAmount: 2, source: source('ambush') } }, sequence());
    expect(interrupted.completed).toBe(false);
    expect(interrupted.benefits).toHaveLength(0);
    expect(interrupted.stateAfter.hitPoints.current).toBe(8);

    const invalid = { ...rest, hitPoints: { ...rest.hitPoints, current: rest.hitPoints.maximum + 1 } };
    expect(() => performRest(invalid, { type: 'long', restId: 'invalid', startedAt: 0, endedAt: 480,
      completed: true, sleepMinutes: 360, lightActivityMinutes: 120 }, sequence())).toThrow();
    expect(() => rollDiceExpression('1d20', 'normal', () => 1)).toThrow();
  });
});
