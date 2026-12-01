import { DiceRollError, DIE_SIDES, parseDiceExpression, rollDiceExpression } from './dice-engine';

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

  it('rejects advantage on expressions that are not a single d20 test', () => {
    expect(() => rollDiceExpression('2d20', 'advantage', () => 0.5)).toThrowError(DiceRollError);
  });

  it('rejects invalid random samples', () => {
    expect(() => rollDiceExpression('1d6', 'normal', () => 1)).toThrowError(DiceRollError);
  });
});
