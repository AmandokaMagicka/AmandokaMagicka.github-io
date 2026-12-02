import { ABILITY_NAMES, AbilityValues, addAbilityModification, calculateAbilityModifier, createAbilityScoreSet } from './abilities';
import { applyCondition, createConditionState } from './conditions';
import {
  HitPointTrack, applyDamage, createHitPointTrack, gainHitPointLevel, receiveTemporaryHitPoints, recalculateHitPointsForConstitution, spendHitDie,
} from './hit-points-armor';
import { RestRuleError, RestState, createRestState, performRest } from './rests';

const values = (constitution = 10): AbilityValues => Object.fromEntries(ABILITY_NAMES.map((ability) => [ability, ability === 'constitution' ? constitution : 10])) as AbilityValues;
const source = (id: string) => ({ id, name: `Fonte ${id}` });
const randomFrom = (...faces: number[]) => {
  const values = [...faces];
  return () => ((values.shift() ?? 1) - 0.5) / 20;
};
const randomMaximum = () => 0.999999;
const state = (constitution = 10): RestState => createRestState({
  hitPoints: createHitPointTrack('fighter', calculateAbilityModifier(constitution)),
  abilities: createAbilityScoreSet(values(constitution)), conditions: createConditionState('hero'), resources: [],
  abilityReductions: [], hitPointMaximumReductions: [],
});

describe('D&D 2024 rests and recovery (F03-F)', () => {
  it('completes a Short Rest, spends selected multiclass Hit Dice and adds Constitution per die', () => {
    let base = state(8);
    base = { ...base, hitPoints: gainHitPointLevel(base.hitPoints, 'rogue', 'fixed').track };
    base.hitPoints = applyDamage(base.hitPoints, 8).track;
    const result = performRest(base, { type: 'short', restId: 'short-1', startedAt: 120, endedAt: 180,
      activities: ['reading', 'talking', 'standing-watch'], hitDiceToSpend: ['fighter', 'rogue'] }, randomMaximum);
    expect(result.completed).toBe(true);
    expect(result.spentHitDice.map((item) => [item.classId, item.die, item.face, item.constitutionModifier, item.recovered, item.wasted]))
      .toEqual([['fighter', 10, 10, -1, 9, 0], ['rogue', 8, 8, -1, 3, 4]]);
    expect(result.stateAfter.hitPoints.hitDiceAllocations.map((entry) => entry.used)).toEqual([1, 1]);
    expect(result.stateAfter.hitPoints.current).toBe(result.stateAfter.hitPoints.maximum);
    expect(base.hitPoints.current).toBe(1);
  });

  it('uses the minimum of 1 PV for Hit Dice with a strongly negative Constitution modifier', () => {
    let base = state(1);
    base.hitPoints = applyDamage(base.hitPoints, 4).track;
    const result = performRest(base, { type: 'short', restId: 'negative-con', startedAt: 0, endedAt: 60, hitDiceToSpend: ['fighter'] }, randomFrom(1));
    expect(result.spentHitDice[0]).toMatchObject({ face: 1, constitutionModifier: -5, recovered: 1 });
  });

  it('records a deliberately spent Hit Die even when its healing is capped by maximum PV', () => {
    const result = performRest(state(), { type: 'short', restId: 'waste-die', startedAt: 0, endedAt: 60, hitDiceToSpend: ['fighter'] }, randomMaximum);
    expect(result.spentHitDice[0].recovered).toBe(0);
    expect(result.spentHitDice[0].wasted).toBe(10);
    expect(result.stateAfter.hitPoints.hitDiceAllocations[0].used).toBe(1);
  });

  it('rejects insufficient HP, short duration, unavailable dice and strenuous short-rest activities', () => {
    const zero = { ...state(), hitPoints: applyDamage(state().hitPoints, 10).track };
    expect(() => performRest(zero, { type: 'short', restId: 'zero', startedAt: 0, endedAt: 60 })).toThrow(RestRuleError);
    expect(() => performRest(state(), { type: 'short', restId: 'brief', startedAt: 0, endedAt: 59 })).toThrow(RestRuleError);
    expect(() => performRest(state(), { type: 'short', restId: 'none', startedAt: 0, endedAt: 60, hitDiceToSpend: ['wizard'] })).toThrow(RestRuleError);
    expect(() => performRest(state(), { type: 'short', restId: 'busy', startedAt: 0, endedAt: 60, activities: ['running' as never] })).toThrow(RestRuleError);
  });

  it('applies damage interruption consequences and grants no Short Rest benefits', () => {
    const before = state();
    const result = performRest(before, { type: 'short', restId: 'short-hit', startedAt: 0, endedAt: 60,
      hitDiceToSpend: ['fighter'], interruption: { minuteOffset: 60, kind: 'damage', damageAmount: 2, source: source('trap') } }, randomFrom(8));
    expect(result.completed).toBe(false);
    expect(result.spentHitDice).toHaveLength(0);
    expect(result.stateAfter.hitPoints.current).toBe(8);
    expect(result.interruptions[0]).toMatchObject({ kind: 'damage', damageApplied: 2, shortRestBenefitsGranted: false });
  });

  it('restores partial and full generic resources on the matching rest type', () => {
    const base = createRestState({ ...state(), resources: [
      { id: 'short-resource', name: 'Parcial', source: source('class'), current: 0, maximum: 3,
        recovery: { shortRest: 1, source: source('short-rule') } },
      { id: 'long-resource', name: 'Integral', source: source('class'), current: 1, maximum: 4,
        recovery: { longRest: 'all', source: source('long-rule') } },
    ] });
    const short = performRest(base, { type: 'short', restId: 'resource-short', startedAt: 0, endedAt: 60 });
    expect(short.stateAfter.resources.map((item) => item.current)).toEqual([1, 1]);
    const long = performRest(base, { type: 'long', restId: 'resource-long', startedAt: 0, endedAt: 480,
      completed: true, sleepMinutes: 360, lightActivityMinutes: 120 });
    expect(long.stateAfter.resources.map((item) => item.current)).toEqual([0, 4]);
    expect(long.recoveredResources).toEqual([{ resourceId: 'long-resource', amount: 3, source: { id: 'rest:long:resource:long-resource', name: 'Fonte long-rule' } }]);
  });

  it('applies Long Rest recovery including HP, Hit Dice, temporary HP, Exhaustion, ability/max-HP reductions and resources', () => {
    let base = state(12);
    base.hitPoints = gainHitPointLevel(base.hitPoints, 'fighter', 'fixed').track;
    base.abilities.constitution = addAbilityModification(base.abilities.constitution, { id: 'drain-con', source: 'curse', amount: -2, kind: 'penalty', duration: 'temporary' });
    base.hitPoints = recalculateHitPointsForConstitution(base.hitPoints, 0).track;
    base.hitPoints = applyDamage(base.hitPoints, 8).track;
    base.hitPoints = receiveTemporaryHitPoints(base.hitPoints, 4, 'take-new');
    base.hitPoints = spendHitDie(base.hitPoints, 'fighter');
    base.abilities.strength = addAbilityModification(base.abilities.strength, { id: 'drain-str', source: 'curse', amount: -2, kind: 'penalty', duration: 'temporary' });
    base.conditions = applyCondition(base.conditions, { id: 'exhaust-2', condition: 'exhaustion', exhaustionLevels: 2,
      source: { id: 'ordeal', name: 'Ordeal' }, duration: { kind: 'indefinite' } });
    base = createRestState({ ...base, resources: [{ id: 'charges', name: 'Charges', source: source('item'), current: 0, maximum: 3,
      recovery: { longRest: 'all', source: source('long') } }],
      abilityReductions: [
        { id: 'drain-str', ability: 'strength', amount: -2, source: source('curse') },
        { id: 'drain-con', ability: 'constitution', amount: -2, source: source('curse') },
      ],
      hitPointMaximumReductions: [{ id: 'max-drain', amount: 2, source: source('curse') }] });
    base.hitPoints = { ...base.hitPoints, current: base.hitPoints.maximum - 2 - 8 };

    const result = performRest(base, { type: 'long', restId: 'full-long', startedAt: 0, endedAt: 480,
      completed: true, sleepMinutes: 360, lightActivityMinutes: 120 });
    expect(result.stateAfter.hitPoints.current).toBe(result.stateAfter.hitPoints.maximum);
    expect(result.stateAfter.hitPoints.temporary).toBe(0);
    expect(result.stateAfter.hitPoints.hitDiceAllocations.every((entry) => entry.used === 0)).toBe(true);
    expect(result.stateAfter.conditions.applications.find((item) => item.condition === 'exhaustion')?.exhaustionLevels).toBe(1);
    expect(result.stateAfter.abilities.strength.modifications).toEqual([]);
    expect(result.stateAfter.abilities.constitution.modifications).toEqual([]);
    expect(result.stateAfter.hitPoints.constitutionModifier).toBe(1);
    expect(result.stateAfter.abilityReductions).toEqual([]);
    expect(result.stateAfter.hitPointMaximumReductions).toEqual([]);
    expect(result.stateAfter.resources[0].current).toBe(3);
    expect(result.stateAfter.lastLongRestCompletedAt).toBe(480);
    expect(result.benefits.map((item) => item.kind)).toEqual(expect.arrayContaining(['hit-points', 'hit-die', 'temporary-hit-points', 'exhaustion', 'ability-score', 'hit-point-maximum', 'resource']));
  });

  it('applies Short Rest benefits after a qualifying Long Rest interruption and adds one hour to required time', () => {
    let base = state();
    base = { ...base, hitPoints: applyDamage(base.hitPoints, 4).track };
    const result = performRest(base, { type: 'long', restId: 'interrupted-long', startedAt: 0, endedAt: 540,
      completed: true, sleepMinutes: 360, lightActivityMinutes: 120,
      interruptions: [{ minuteOffset: 60, kind: 'initiative', source: source('encounter'), hitDiceToSpend: ['fighter'] }] }, randomMaximum);
    expect(result.completed).toBe(true);
    expect(result.interruptions[0].shortRestBenefitsGranted).toBe(true);
    expect(result.spentHitDice).toHaveLength(1);
    expect(result.stateAfter.hitPoints.current).toBe(result.stateAfter.hitPoints.maximum);
  });

  it('does not grant Long Rest benefits when interrupted before completion and applies damage', () => {
    const base = state();
    const result = performRest(base, { type: 'long', restId: 'not-complete', startedAt: 0, endedAt: 65,
      completed: false, sleepMinutes: 60, lightActivityMinutes: 0,
      interruptions: [{ minuteOffset: 60, kind: 'damage', damageAmount: 1, source: source('attack') }] });
    expect(result.completed).toBe(false);
    expect(result.stateAfter.hitPoints.current).toBe(9);
    expect(result.stateAfter.lastLongRestCompletedAt).toBeNull();
    expect(result.benefits.map((item) => item.kind)).toEqual(['short-rest']);
  });

  it('stops a Long Rest if an interruption leaves the character at 0 PV', () => {
    const result = performRest(state(), { type: 'long', restId: 'lethal-interruption', startedAt: 0, endedAt: 540,
      completed: true, sleepMinutes: 360, lightActivityMinutes: 120,
      interruptions: [{ minuteOffset: 60, kind: 'damage', damageAmount: 20, source: source('hazard') }] });
    expect(result.completed).toBe(false);
    expect(result.stateAfter.hitPoints.current).toBe(0);
    expect(result.stateAfter.lastLongRestCompletedAt).toBeNull();
    expect(result.benefits.map((item) => item.kind)).toEqual(['short-rest']);
  });

  it('enforces Long Rest conditions, interruption extension, and 16-hour frequency', () => {
    const request = { type: 'long' as const, restId: 'invalid-long', startedAt: 0, endedAt: 480, completed: true,
      sleepMinutes: 360, lightActivityMinutes: 120 };
    expect(() => performRest(state(), { ...request, endedAt: 479 })).toThrow(RestRuleError);
    expect(() => performRest(state(), { ...request, sleepMinutes: 359 })).toThrow(RestRuleError);
    expect(() => performRest(state(), { ...request, lightActivityMinutes: 121, endedAt: 600 })).toThrow(RestRuleError);
    const previous = createRestState({ ...state(), lastLongRestCompletedAt: 1000 });
    expect(() => performRest(previous, { ...request, startedAt: 1959, endedAt: 2439 })).toThrow(RestRuleError);
    expect(() => performRest(previous, { ...request, restId: 'exact-16h', startedAt: 1960, endedAt: 2440 })).not.toThrow();
    expect(() => performRest(state(), { ...request, endedAt: 480, interruptions: [{ minuteOffset: 60, kind: 'initiative', source: source('fight') }] })).toThrow(RestRuleError);
  });

  it('prevents duplicate application of a rest ID and validates invalid time/resource/state data', () => {
    const result = performRest(state(), { type: 'short', restId: 'once', startedAt: 0, endedAt: 60 });
    expect(() => performRest(result.stateAfter, { type: 'short', restId: 'once', startedAt: 70, endedAt: 130 })).toThrow(RestRuleError);
    expect(() => performRest(state(), { type: 'short', restId: 'time', startedAt: -1, endedAt: 60 })).toThrow(RestRuleError);
    expect(() => performRest(state(), { type: 'short', restId: 'null-dice', startedAt: 0, endedAt: 60, hitDiceToSpend: null as never })).toThrow(RestRuleError);
    expect(() => performRest(state(), { type: 'long', restId: 'null-interruptions', startedAt: 0, endedAt: 480,
      completed: true, sleepMinutes: 360, lightActivityMinutes: 120, interruptions: null as never })).toThrow(RestRuleError);
    expect(() => createRestState({ ...state(), resources: [{ id: 'bad', name: 'Bad', source: source('x'), current: 4, maximum: 3, recovery: { source: source('r') } }] })).toThrow(RestRuleError);
  });
});
