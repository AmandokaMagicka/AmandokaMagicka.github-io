export const DIE_SIDES = [4, 6, 8, 10, 12, 20, 100] as const;
export type DieSides = typeof DIE_SIDES[number];
export type RollMode = 'normal' | 'advantage' | 'disadvantage';
export type RandomSource = () => number;

export interface ParsedDiceExpression {
  count: number;
  sides: DieSides;
  modifier: number;
}

export interface DiceRollResult {
  expression: string;
  count: number;
  sides: DieSides;
  modifier: number;
  mode: RollMode;
  /** Every die generated, grouped as consecutive sets when mode is not normal. */
  rolls: number[];
  /** Die faces that contribute to the total. */
  kept: number[];
  /** A selected natural face on a single-d20 test; no rule consequences are inferred. */
  naturalResult: 1 | 20 | null;
  total: number;
}

export class DiceRollError extends Error {
  constructor(message: string, readonly code: 'invalid-expression' | 'too-many-dice' | 'invalid-random-source' | 'invalid-mode' | 'invalid-dice-results') {
    super(message);
    this.name = 'DiceRollError';
  }
}

export const MAX_DICE_PER_ROLL = 100;
export const MAX_MODIFIER_ABSOLUTE_VALUE = 1_000_000;

const EXPRESSION_PATTERN = /^(\d*)d(4|6|8|10|12|20|100)(?:([+-])(\d+))?$/i;

export function parseDiceExpression(expression: string): ParsedDiceExpression {
  if (typeof expression !== 'string') throw invalidExpression();
  const normalized = expression.replace(/\s+/g, '');
  const match = EXPRESSION_PATTERN.exec(normalized);
  if (!match) throw invalidExpression();

  const count = match[1] === '' ? 1 : Number(match[1]);
  const sides = Number(match[2]) as DieSides;
  const magnitude = match[4] === undefined ? 0 : Number(match[4]);
  const modifier = match[3] === '-' ? -magnitude : magnitude;

  if (!Number.isSafeInteger(count) || count < 1) throw invalidExpression('A quantidade de dados deve ser um número inteiro positivo.');
  if (count > MAX_DICE_PER_ROLL) {
    throw new DiceRollError(`O limite é ${MAX_DICE_PER_ROLL} dados por rolagem.`, 'too-many-dice');
  }
  if (!DIE_SIDES.includes(sides) || !Number.isSafeInteger(modifier) || Math.abs(modifier) > MAX_MODIFIER_ABSOLUTE_VALUE) {
    throw invalidExpression('O tipo de dado ou modificador está fora dos limites permitidos.');
  }
  return { count, sides, modifier };
}

export function rollDiceExpression(
  expression: string,
  mode: RollMode = 'normal',
  random: RandomSource = Math.random,
): DiceRollResult {
  const parsed = parseDiceExpression(expression);
  if (!['normal', 'advantage', 'disadvantage'].includes(mode)) {
    throw new DiceRollError('Modo de rolagem inválido.', 'invalid-mode');
  }
  const numberOfDice = parsed.count * (mode === 'normal' ? 1 : 2);
  const rolls = Array.from({ length: numberOfDice }, () => rollDie(parsed.sides, random));
  return resolveDiceRollFromFaces(expression, mode, rolls);
}

/** Validates die faces returned by an external roller and applies this engine's rules. */
export function resolveDiceRollFromFaces(
  expression: string,
  mode: RollMode,
  rolls: readonly number[],
): DiceRollResult {
  const parsed = parseDiceExpression(expression);
  if (!['normal', 'advantage', 'disadvantage'].includes(mode)) {
    throw new DiceRollError('Modo de rolagem inválido.', 'invalid-mode');
  }
  const expectedDice = parsed.count * (mode === 'normal' ? 1 : 2);
  if (rolls.length !== expectedDice || rolls.some((face) => !Number.isInteger(face) || face < 1 || face > parsed.sides)) {
    throw new DiceRollError('A mesa retornou faces inválidas para esta expressão.', 'invalid-dice-results');
  }
  const faces = [...rolls];
  let kept = faces;
  if (mode !== 'normal') {
    const firstSet = faces.slice(0, parsed.count);
    const secondSet = faces.slice(parsed.count);
    const firstTotal = firstSet.reduce((sum, face) => sum + face, 0);
    const secondTotal = secondSet.reduce((sum, face) => sum + face, 0);
    const chooseFirst = mode === 'advantage' ? firstTotal >= secondTotal : firstTotal <= secondTotal;
    kept = chooseFirst ? firstSet : secondSet;
  }

  const selectedNatural = parsed.sides === 20 && parsed.count === 1 ? kept[0] : null;
  const naturalResult = selectedNatural === 1 || selectedNatural === 20 ? selectedNatural : null;
  return {
    expression: normalizeDiceExpression(parsed),
    ...parsed,
    mode,
    rolls: faces,
    kept,
    naturalResult,
    total: kept.reduce((sum, face) => sum + face, parsed.modifier),
  };
}

export function normalizeDiceExpression(parsed: ParsedDiceExpression): string {
  const modifier = parsed.modifier === 0 ? '' : `${parsed.modifier > 0 ? '+' : ''}${parsed.modifier}`;
  return `${parsed.count}d${parsed.sides}${modifier}`;
}

function rollDie(sides: DieSides, random: RandomSource): number {
  const sample = random();
  if (typeof sample !== 'number' || !Number.isFinite(sample) || sample < 0 || sample >= 1) {
    throw new DiceRollError('A fonte aleatória deve retornar um número entre 0 (inclusive) e 1 (exclusive).', 'invalid-random-source');
  }
  return Math.floor(sample * sides) + 1;
}

function invalidExpression(message = 'Expressão inválida. Use, por exemplo, 2d6+3 ou 1d20-2.'): DiceRollError {
  return new DiceRollError(message, 'invalid-expression');
}
