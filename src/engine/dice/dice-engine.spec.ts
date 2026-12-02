import { DiceRollError, DIE_SIDES, parseDiceExpression, resolveDiceRollFromFaces, rollDiceExpression } from './dice-engine';

describe('dice engine', () => {
  it('parses supported dice and modifiers', () => {
    expect(parseDiceExpression('2d6+3')).toEqual({ count: 2, sides: 6, modifier: 3 });
    expect(parseDiceExpression('1d20-2')).toEqual({ count: 1, sides: 20, modifier: -2 });
    expect(parseDiceExpression('4d8')).toEqual({ count: 4, sides: 8, modifier: 0 });
    expect(parseDiceExpression('d100')).toEqual({ count: 1, sides: 100, modifier: 0 });
  });

  it.each(DIE_SIDES)('rolls a d%s within its face range', (sides) => {
    const low = rollDiceExpression(`1d${sides}`, 'normal', () => 0);
    const high = rollDiceExpression(`1d${sides}`, 'normal', () => 0.999999);
    expect(low.total).toBe(1);
    expect(high.total).toBe(sides);
  });

  it.each(DIE_SIDES)('rolls multiple d%s normally with positive and negative modifiers', (sides) => {
    const positive = rollDiceExpression(`2d${sides}+3`, 'normal', () => 0.5);
    expect(positive.rolls).toHaveLength(2);
    expect(positive.total).toBe(positive.kept.reduce((sum, face) => sum + face, 3));
    const negative = rollDiceExpression(`2d${sides}-2`, 'normal', () => 0.5);
    expect(negative.total).toBe(negative.kept.reduce((sum, face) => sum + face, -2));
  });

  it('returns individual dice and applies positive and negative modifiers', () => {
    const samples = [0, 0.5];
    expect(rollDiceExpression('2d6+3', 'normal', () => samples.shift()!).rolls).toEqual([1, 4]);
    const result = rollDiceExpression('1d20-2', 'normal', () => 0.9);
    expect(result.kept).toEqual([19]);
    expect(result.total).toBe(17);
  });

  it('uses the higher d20 with advantage and identifies selected natural faces', () => {
    const samples = [0, 0.95];
    const result = rollDiceExpression('1d20', 'advantage', () => samples.shift()!);
    expect(result.rolls).toEqual([1, 20]);
    expect(result.kept).toEqual([20]);
    expect(result.total).toBe(20);
    expect(result.naturalResult).toBe(20);
  });

  it('uses the lower d20 with disadvantage without flagging a discarded natural', () => {
    const samples = [0, 0.95];
    const result = rollDiceExpression('1d20', 'disadvantage', () => samples.shift()!);
    expect(result.rolls).toEqual([1, 20]);
    expect(result.kept).toEqual([1]);
    expect(result.naturalResult).toBe(1);
  });

  it('marks natural 1 and 20 without applying consequences', () => {
    expect(rollDiceExpression('1d20', 'normal', () => 0).naturalResult).toBe(1);
    const modified = rollDiceExpression('1d20+4', 'normal', () => 0.95);
    expect(modified.naturalResult).toBe(20);
    expect(modified.total).toBe(24);
  });

  it('enforces safe count and modifier limits', () => {
    expect(parseDiceExpression('100d4').count).toBe(100);
    expect(() => parseDiceExpression('101d4')).toThrowError(DiceRollError);
    expect(() => parseDiceExpression('1d4+1000001')).toThrowError(DiceRollError);
    expect(() => parseDiceExpression('0d6')).toThrowError(DiceRollError);
  });

  it.each(['2d7', '1d20+2-1', 'd6+', '-1d8', '1.5d6', 'd'])('rejects invalid expression %s', (expression) => {
    expect(() => parseDiceExpression(expression)).toThrowError(DiceRollError);
  });

  it.each(DIE_SIDES)('supports both free-roll modes for multiple d%s and applies the modifier once', (sides) => {
    const samples = [0, 0.25, 0.5, 0.75, 0.1, 0.2, 0.8, 0.9];
    const source = () => samples.shift() ?? 0;
    const expression = `2d${sides}+3`;
    const advantage = rollDiceExpression(expression, 'advantage', source);
    expect(advantage.rolls).toHaveLength(4);
    expect(advantage.kept).toEqual(advantage.rolls.slice(2));
    expect(advantage.total).toBe(advantage.kept.reduce((sum, face) => sum + face, 3));

    const negativeSamples = [0.9, 0.8, 0, 0.1];
    const disadvantage = rollDiceExpression(`2d${sides}-2`, 'disadvantage', () => negativeSamples.shift() ?? 0);
    expect(disadvantage.kept).toEqual(disadvantage.rolls.slice(2));
    expect(disadvantage.total).toBe(disadvantage.kept.reduce((sum, face) => sum + face, -2));
  });

  it('chooses between complete set sums and preserves the first set on a tie', () => {
    const samples = [0.5, 0, 0.25, 0.25];
    const result = rollDiceExpression('2d4', 'advantage', () => samples.shift() ?? 0);
    expect(result.rolls).toEqual([3, 1, 2, 2]);
    expect(result.kept).toEqual([3, 1]);
  });

  it('rejects invalid random samples', () => {
    expect(() => rollDiceExpression('1d6', 'normal', () => 1)).toThrowError(DiceRollError);
  });

  it('validates external faces and calculates without drawing a second result', () => {
    const result = resolveDiceRollFromFaces('2d6+3', 'advantage', [1, 4, 6, 2]);
    expect(result.rolls).toEqual([1, 4, 6, 2]);
    expect(result.kept).toEqual([6, 2]);
    expect(result.total).toBe(11);
    expect(() => resolveDiceRollFromFaces('2d6', 'normal', [1])).toThrowError(DiceRollError);
    expect(() => resolveDiceRollFromFaces('1d6', 'normal', [7])).toThrowError(DiceRollError);
  });
});
