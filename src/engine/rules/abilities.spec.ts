import {
  AbilityRuleError,
  AbilityValues,
  ABILITY_NAMES,
  addAbilityModification,
  applyAbilityProgressionIncrease,
  applyBackgroundAbilityIncreases,
  assignGeneratedAbilityScores,
  calculateAbilityModifier,
  calculatePointBuyCost,
  createAbilityScoreSet,
  createPointBuyAbilityScores,
  effectiveAbilityScore,
  generateRandomAbilityScores,
  POINT_BUY_BUDGET,
  rollRandomAbilityScorePool,
  standardAbilityScorePool,
} from './abilities';

function abilityValues(values: readonly number[]): AbilityValues {
  return Object.fromEntries(ABILITY_NAMES.map((ability, index) => [ability, values[index]])) as AbilityValues;
}

describe('ability rules (F03-A)', () => {
  it('reports SRD point-buy spent points independently of the budget validation', () => {
    expect(calculatePointBuyCost(abilityValues([15, 15, 15, 8, 8, 8]))).toBe(27);
    expect(calculatePointBuyCost(abilityValues([15, 14, 14, 14, 10, 8]))).toBe(32);
    expect(() => calculatePointBuyCost(abilityValues([7, 15, 15, 8, 8, 8]))).toThrowError(AbilityRuleError);
  });
  it.each([
    [3, -4], [4, -3], [5, -3], [6, -2], [7, -2], [8, -1], [9, -1],
    [10, 0], [11, 0], [12, 1], [13, 1], [14, 2], [15, 2], [16, 3],
    [17, 3], [18, 4], [19, 4], [20, 5], [21, 5], [22, 6], [23, 6], [24, 7],
    [25, 7], [26, 8], [27, 8], [28, 9], [29, 9], [30, 10], [1, -5], [2, -4],
  ])('calculates the modifier for score %s', (score, expected) => {
    expect(calculateAbilityModifier(score)).toBe(expected);
  });

  it.each([0, 31, 10.5, Number.NaN])('rejects unsupported modifier score %s', (score) => {
    expect(() => calculateAbilityModifier(score)).toThrowError(AbilityRuleError);
  });

  it('provides and assigns the exact standard array once to each ability', () => {
    const pool = standardAbilityScorePool();
    expect(pool).toEqual([15, 14, 13, 12, 10, 8]);
    const assigned = abilityValues([15, 14, 13, 12, 10, 8]);
    const result = assignGeneratedAbilityScores(pool, assigned, 'standard-array');
    expect(ABILITY_NAMES.map((ability) => result[ability].base)).toEqual(pool);
    expect(result.strength.modifications).toEqual([]);
  });

  it('rejects incomplete, repeated or mismatched standard-array assignments', () => {
    expect(() => assignGeneratedAbilityScores([15, 14, 13, 12, 10], abilityValues([15, 14, 13, 12, 10, 8]), 'standard-array'))
      .toThrowError(AbilityRuleError);
    expect(() => assignGeneratedAbilityScores([15, 14, 13, 12, 10, 8], abilityValues([15, 15, 13, 12, 10, 8]), 'standard-array'))
      .toThrowError(AbilityRuleError);
    const incomplete = { ...abilityValues([15, 14, 13, 12, 10, 8]) } as Partial<AbilityValues>;
    delete incomplete.charisma;
    expect(() => assignGeneratedAbilityScores([15, 14, 13, 12, 10, 8], incomplete as AbilityValues, 'standard-array'))
      .toThrowError(AbilityRuleError);
  });

  it('validates point buy values and permits a total cost up to 27', () => {
    const scores = abilityValues([15, 15, 15, 8, 8, 8]);
    expect(createPointBuyAbilityScores(scores).strength.base).toBe(15);
    expect(POINT_BUY_BUDGET).toBe(27);
    expect(() => createPointBuyAbilityScores(abilityValues([15, 15, 15, 9, 8, 8])))
      .toThrowError(AbilityRuleError);
    expect(() => createPointBuyAbilityScores(abilityValues([16, 10, 10, 10, 10, 10])))
      .toThrowError(AbilityRuleError);
    expect(() => createPointBuyAbilityScores(abilityValues([7, 10, 10, 10, 10, 10])))
      .toThrowError(AbilityRuleError);
  });

  it('rolls four d6 six times, drops the lowest die, and accepts deterministic randomness', () => {
    const samples = Array.from({ length: 24 }, (_, index) => [0, 0.2, 0.4, 0.99][index % 4]);
    const pool = rollRandomAbilityScorePool(() => samples.shift()!);
    expect(pool).toEqual([11, 11, 11, 11, 11, 11]);
  });

  it('assigns deterministic random scores and validates the generated range', () => {
    const result = generateRandomAbilityScores(abilityValues([18, 18, 18, 18, 18, 18]), () => 0.999999);
    expect(ABILITY_NAMES.map((ability) => result[ability].base)).toEqual([18, 18, 18, 18, 18, 18]);
    expect(() => assignGeneratedAbilityScores([2, 18, 18, 18, 18, 18], abilityValues([2, 18, 18, 18, 18, 18]), 'random-generation'))
      .toThrowError(AbilityRuleError);
    expect(() => assignGeneratedAbilityScores([3, 18], abilityValues([3, 18, 18, 18, 18, 18]), 'random-generation'))
      .toThrowError(AbilityRuleError);
  });

  it('keeps base score and modifications separate and calculates the effective score', () => {
    const state = createAbilityScoreSet(abilityValues([10, 10, 10, 10, 10, 10])).strength;
    const withBonus = addAbilityModification(state, {
      id: 'training', source: 'test feature', amount: 2, kind: 'bonus', duration: 'permanent',
    });
    const withPenalty = addAbilityModification(withBonus, {
      id: 'fatigue', source: 'test effect', amount: -1, kind: 'penalty', duration: 'temporary',
    });
    expect(withPenalty.base).toBe(10);
    expect(withPenalty.modifications).toHaveLength(2);
    expect(effectiveAbilityScore(withPenalty)).toBe(11);
    expect(calculateAbilityModifier(effectiveAbilityScore(withPenalty))).toBe(0);
  });

  it('accepts the general 1–30 score domain while keeping generation methods bounded', () => {
    expect(createAbilityScoreSet(abilityValues([1, 30, 10, 10, 10, 10])).strength.base).toBe(1);
    expect(() => assignGeneratedAbilityScores([15, 14, 13, 12, 10, 8], abilityValues([30, 14, 13, 12, 10, 8]), 'standard-array'))
      .toThrowError(AbilityRuleError);
  });

  it('applies progression increases with context-specific caps', () => {
    const scores = createAbilityScoreSet(abilityValues([18, 18, 10, 10, 10, 10]));
    expect(effectiveAbilityScore(applyAbilityProgressionIncrease(scores, {
      kind: 'ability-score-improvement', increases: [{ ability: 'strength', amount: 2 }],
    }).strength)).toBe(20);
    expect(() => applyAbilityProgressionIncrease(scores, {
      kind: 'ability-score-improvement', increases: [{ ability: 'strength', amount: 1 }, { ability: 'dexterity', amount: 1 }],
    })).not.toThrow();
    expect(() => applyAbilityProgressionIncrease(createAbilityScoreSet(abilityValues([19, 18, 10, 10, 10, 10])), {
      kind: 'ability-score-improvement', increases: [{ ability: 'strength', amount: 2 }],
    })).toThrowError(AbilityRuleError);
    expect(effectiveAbilityScore(applyAbilityProgressionIncrease(scores, { kind: 'epic-boon', ability: 'strength' }).strength)).toBe(19);
    const atCap = createAbilityScoreSet(abilityValues([30, 18, 10, 10, 10, 10]));
    expect(() => applyAbilityProgressionIncrease(atCap, { kind: 'epic-boon', ability: 'strength' })).toThrowError(AbilityRuleError);
  });

  it('rejects invalid and duplicate modifications', () => {
    const state = createAbilityScoreSet(abilityValues([10, 10, 10, 10, 10, 10])).strength;
    const bonus = { id: 'bonus', source: 'test', amount: 1, kind: 'bonus' as const, duration: 'temporary' as const };
    expect(() => addAbilityModification(state, { ...bonus, amount: -1 })).toThrowError(AbilityRuleError);
    expect(() => addAbilityModification(addAbilityModification(state, bonus), bonus)).toThrowError(AbilityRuleError);
    expect(() => addAbilityModification(state, { ...bonus, source: ' ' })).toThrowError(AbilityRuleError);
  });

  it('applies either background increase pattern and enforces the cap of 20', () => {
    const scores = createAbilityScoreSet(abilityValues([18, 15, 14, 12, 10, 8]));
    const two = applyBackgroundAbilityIncreases(scores, ['strength', 'dexterity', 'constitution'], {
      kind: 'two', increaseByTwo: 'strength', increaseByOne: 'dexterity',
    });
    expect(effectiveAbilityScore(two.strength)).toBe(20);
    expect(effectiveAbilityScore(two.dexterity)).toBe(16);
    expect(scores.strength.modifications).toEqual([]);

    const three = applyBackgroundAbilityIncreases(scores, ['strength', 'dexterity', 'constitution'], {
      kind: 'three', abilities: ['strength', 'dexterity', 'constitution'],
    });
    expect(ABILITY_NAMES.slice(0, 3).map((ability) => effectiveAbilityScore(three[ability]))).toEqual([19, 16, 15]);
    const highScores = createAbilityScoreSet(abilityValues([19, 15, 14, 12, 10, 8]));
    expect(() => applyBackgroundAbilityIncreases(highScores, ['strength', 'dexterity', 'constitution'], {
      kind: 'two', increaseByTwo: 'strength', increaseByOne: 'dexterity',
    })).toThrowError(AbilityRuleError);
  });

  it('rejects repeated, unavailable and invalid background choices', () => {
    const scores = createAbilityScoreSet(abilityValues([10, 10, 10, 10, 10, 10]));
    expect(() => applyBackgroundAbilityIncreases(scores, ['strength', 'strength', 'constitution'], {
      kind: 'three', abilities: ['strength', 'dexterity', 'constitution'],
    })).toThrowError(AbilityRuleError);
    expect(() => applyBackgroundAbilityIncreases(scores, ['strength', 'dexterity', 'constitution'], {
      kind: 'two', increaseByTwo: 'intelligence', increaseByOne: 'dexterity',
    })).toThrowError(AbilityRuleError);
    expect(() => applyBackgroundAbilityIncreases(scores, ['strength', 'dexterity', 'constitution'], {
      kind: 'two', increaseByTwo: 'strength', increaseByOne: 'strength',
    })).toThrowError(AbilityRuleError);
  });
});
