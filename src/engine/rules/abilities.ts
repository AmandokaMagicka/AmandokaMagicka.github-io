import { RandomSource, rollDiceExpression } from '../dice/dice-engine';

export const ABILITY_NAMES = [
  'strength',
  'dexterity',
  'constitution',
  'intelligence',
  'wisdom',
  'charisma',
] as const;

export type AbilityName = typeof ABILITY_NAMES[number];
export type AbilityValues = Record<AbilityName, number>;
export type ScoreGenerationMethod = 'standard-array' | 'random-generation';
export type AbilityModificationKind = 'bonus' | 'penalty' | 'effect';
export type AbilityModificationDuration = 'permanent' | 'temporary';

export interface AbilityModification {
  id: string;
  source: string;
  amount: number;
  kind: AbilityModificationKind;
  duration: AbilityModificationDuration;
}

export interface AbilityScoreState {
  base: number;
  modifications: AbilityModification[];
}

export type AbilityScoreSet = Record<AbilityName, AbilityScoreState>;

export type BackgroundAbilityIncrease =
  | { kind: 'two'; increaseByTwo: AbilityName; increaseByOne: AbilityName }
  | { kind: 'three'; abilities: readonly [AbilityName, AbilityName, AbilityName] };

export type AbilityProgressionIncrease =
  | { kind: 'ability-score-improvement'; increases: readonly [{ ability: AbilityName; amount: 2 }] | readonly [{ ability: AbilityName; amount: 1 }, { ability: AbilityName; amount: 1 }] }
  | { kind: 'epic-boon'; ability: AbilityName };

export class AbilityRuleError extends Error {
  constructor(
    message: string,
    readonly code: 'invalid-score' | 'invalid-assignment' | 'point-budget-exceeded' | 'invalid-modification' | 'background-cap-exceeded',
  ) {
    super(message);
    this.name = 'AbilityRuleError';
  }
}

export const STANDARD_ARRAY = [15, 14, 13, 12, 10, 8] as const;
export const POINT_BUY_BUDGET = 27;
export const POINT_BUY_COSTS: Readonly<Record<number, number>> = {
  8: 0, 9: 1, 10: 2, 11: 3, 12: 4, 13: 5, 14: 7, 15: 9,
};

/** Returns a fresh copy of the SRD standard array, ready to be assigned to abilities. */
export function standardAbilityScorePool(): number[] {
  return [...STANDARD_ARRAY];
}

/** Assigns a generated pool to the six named abilities with method-specific validation. */
export function assignGeneratedAbilityScores(
  scores: readonly number[],
  assignments: AbilityValues,
  method: ScoreGenerationMethod,
): AbilityScoreSet {
  assertAbilityValues(assignments);
  if (scores.length !== ABILITY_NAMES.length) {
    throw new AbilityRuleError('A distribuição deve conter exatamente seis valores.', 'invalid-assignment');
  }
  if (method === 'standard-array') {
    if (!sameMultiset(scores, STANDARD_ARRAY)) {
      throw new AbilityRuleError('A distribuição não corresponde ao array padrão do SRD.', 'invalid-assignment');
    }
  } else if (method === 'random-generation') {
    if (scores.some((score) => !Number.isInteger(score) || score < 3 || score > 18)) {
      throw invalidScore('A geração aleatória produz valores entre 3 e 18.');
    }
  } else {
    throw new AbilityRuleError('Método de distribuição inválido.', 'invalid-assignment');
  }

  if (!sameMultiset(scores, ABILITY_NAMES.map((ability) => assignments[ability]))) {
    throw new AbilityRuleError('Os valores atribuídos devem usar exatamente a distribuição gerada.', 'invalid-assignment');
  }
  return createAbilityScoreSet(assignments);
}

/** Validates the SRD point-buy range and 27-point maximum before creating base scores. */
export function createPointBuyAbilityScores(assignments: AbilityValues): AbilityScoreSet {
  assertAbilityValues(assignments);
  const cost = calculatePointBuyCost(assignments);
  if (cost > POINT_BUY_BUDGET) {
    throw new AbilityRuleError(`A compra custa ${cost} pontos; o limite é ${POINT_BUY_BUDGET}.`, 'point-budget-exceeded');
  }
  return createAbilityScoreSet(assignments);
}

/** Returns the SRD 5.2.1 point cost for six scores without capping the budget. */
export function calculatePointBuyCost(assignments: AbilityValues): number {
  assertAbilityValues(assignments);
  const scores = ABILITY_NAMES.map((ability) => assignments[ability]);
  if (scores.some((score) => !Number.isInteger(score) || score < 8 || score > 15)) {
    throw invalidScore('A compra por pontos aceita valores inteiros de 8 a 15.');
  }
  return scores.reduce((sum, score) => sum + POINT_BUY_COSTS[score], 0);
}

/** Rolls six 4d6 pools with the F02 engine and sums the highest three dice from each. */
export function rollRandomAbilityScorePool(random: RandomSource = Math.random): number[] {
  return Array.from({ length: ABILITY_NAMES.length }, () => {
    const { rolls } = rollDiceExpression('4d6', 'normal', random);
    return rolls.sort((left, right) => right - left).slice(0, 3).reduce((sum, face) => sum + face, 0);
  });
}

/** Rolls and assigns six scores using the SRD random-generation method. */
export function generateRandomAbilityScores(assignments: AbilityValues, random: RandomSource = Math.random): AbilityScoreSet {
  return assignGeneratedAbilityScores(rollRandomAbilityScorePool(random), assignments, 'random-generation');
}

/** Creates a score set using the general SRD ability-score domain (1–30). */
export function createAbilityScoreSet(baseScores: AbilityValues): AbilityScoreSet {
  assertAbilityValues(baseScores);
  const result = {} as AbilityScoreSet;
  for (const ability of ABILITY_NAMES) {
    result[ability] = { base: baseScores[ability], modifications: [] };
  }
  return result;
}

export function addAbilityModification(state: AbilityScoreState, modification: AbilityModification): AbilityScoreState {
  validateState(state);
  validateModification(modification);
  if (state.modifications.some((existing) => existing.id === modification.id)) {
    throw new AbilityRuleError('O identificador da modificação já existe neste atributo.', 'invalid-modification');
  }
  return { base: state.base, modifications: [...state.modifications, { ...modification }] };
}

export function effectiveAbilityScore(state: AbilityScoreState): number {
  validateState(state);
  const effective = state.modifications.reduce((score, modification) => score + modification.amount, state.base);
  if (!Number.isSafeInteger(effective)) throw invalidScore('O valor efetivo deve permanecer um número inteiro seguro.');
  return effective;
}

/** Applies the SRD 5.2.1 modifier formula to a validated score in the 1–30 domain. */
export function calculateAbilityModifier(score: number): number {
  if (!Number.isInteger(score) || score < 1 || score > 30) {
    throw invalidScore('O valor de atributo deve ser inteiro entre 1 e 30.');
  }
  return Math.floor((score - 10) / 2);
}

/** Applies only the score increases and caps explicitly granted by SRD progression rules. */
export function applyAbilityProgressionIncrease(scores: AbilityScoreSet, increase: AbilityProgressionIncrease): AbilityScoreSet {
  assertAbilitySet(scores);
  if (!increase || (increase.kind !== 'epic-boon' && increase.kind !== 'ability-score-improvement')) {
    throw new AbilityRuleError('Melhoria de progressão inválida.', 'invalid-assignment');
  }
  if (increase.kind === 'epic-boon' && !ABILITY_NAMES.includes(increase.ability)) {
    throw new AbilityRuleError('Atributo da Dádiva Épica inválido.', 'invalid-assignment');
  }
  if (increase.kind === 'ability-score-improvement' && !Array.isArray(increase.increases)) {
    throw new AbilityRuleError('Aumentos da melhoria de atributo inválidos.', 'invalid-assignment');
  }
  const changes: Array<[AbilityName, number, number]> = increase.kind === 'epic-boon'
    ? [[increase.ability, 1, 30]]
    : increase.increases.map(({ ability, amount }) => [ability, amount, 20]);
  if (new Set(changes.map(([ability]) => ability)).size !== changes.length
    || changes.some(([ability, amount]) => !ABILITY_NAMES.includes(ability) || ![1, 2].includes(amount))
    || (increase.kind === 'ability-score-improvement'
      && !((changes.length === 1 && changes[0][1] === 2) || (changes.length === 2 && changes.every(([, amount]) => amount === 1))))) {
    throw new AbilityRuleError('A melhoria de atributo deve aumentar atributos distintos segundo sua regra.', 'invalid-assignment');
  }
  const result = cloneAbilityScoreSet(scores);
  for (const [ability, amount, cap] of changes) {
    result[ability] = addAbilityModification(result[ability], {
      id: `${increase.kind}-${ability}`,
      source: increase.kind,
      amount,
      kind: 'bonus',
      duration: 'permanent',
    });
    if (effectiveAbilityScore(result[ability]) > cap) {
      throw new AbilityRuleError(`Este aumento não pode elevar o atributo acima de ${cap}.`, 'background-cap-exceeded');
    }
  }
  return result;
}

/** Applies the SRD background increase choices to abilities allowed by a background. */
export function applyBackgroundAbilityIncreases(
  scores: AbilityScoreSet,
  allowedAbilities: readonly [AbilityName, AbilityName, AbilityName],
  increase: BackgroundAbilityIncrease,
): AbilityScoreSet {
  assertAbilitySet(scores);
  if (new Set(allowedAbilities).size !== 3) {
    throw new AbilityRuleError('O background deve conceder três atributos distintos.', 'invalid-assignment');
  }

  const changes: Array<[AbilityName, number]> = increase.kind === 'two'
    ? [[increase.increaseByTwo, 2], [increase.increaseByOne, 1]]
    : increase.abilities.map((ability) => [ability, 1]);
  const selected = changes.map(([ability]) => ability);
  if (new Set(selected).size !== changes.length || selected.some((ability) => !allowedAbilities.includes(ability))) {
    throw new AbilityRuleError('Escolha atributos distintos entre os três oferecidos pelo background.', 'invalid-assignment');
  }

  const result = cloneAbilityScoreSet(scores);
  for (const [ability, amount] of changes) {
    result[ability] = addAbilityModification(result[ability], {
      id: `background-${ability}`,
      source: 'background',
      amount,
      kind: 'bonus',
      duration: 'permanent',
    });
    if (effectiveAbilityScore(result[ability]) > 20) {
      throw new AbilityRuleError('Um aumento do background não pode elevar um atributo acima de 20.', 'background-cap-exceeded');
    }
  }
  return result;
}

function assertAbilityValues(values: AbilityValues): void {
  if (!values || typeof values !== 'object' || Object.keys(values).length !== ABILITY_NAMES.length
    || ABILITY_NAMES.some((ability) => !Object.hasOwn(values, ability))) {
    throw new AbilityRuleError('Informe um valor para cada um dos seis atributos.', 'invalid-assignment');
  }
  for (const ability of ABILITY_NAMES) {
    const score = values[ability];
    if (!Number.isInteger(score) || score < 1 || score > 30) {
      throw invalidScore(`O atributo ${ability} deve ser um inteiro entre 1 e 30.`);
    }
  }
}

function assertAbilitySet(scores: AbilityScoreSet): void {
  if (!scores || typeof scores !== 'object' || Object.keys(scores).length !== ABILITY_NAMES.length
    || ABILITY_NAMES.some((ability) => !Object.hasOwn(scores, ability))) {
    throw new AbilityRuleError('O conjunto deve conter os seis atributos.', 'invalid-assignment');
  }
  for (const ability of ABILITY_NAMES) validateState(scores[ability]);
}

function validateState(state: AbilityScoreState): void {
  if (!state || typeof state !== 'object' || !Number.isInteger(state.base) || state.base < 1 || state.base > 30
    || !Array.isArray(state.modifications)) {
    throw invalidScore('O valor base deve ser inteiro entre 1 e 30 e as modificações devem ser uma lista.');
  }
  const identifiers = new Set<string>();
  for (const modification of state.modifications) {
    validateModification(modification);
    if (identifiers.has(modification.id)) throw new AbilityRuleError('Há identificadores de modificação duplicados.', 'invalid-modification');
    identifiers.add(modification.id);
  }
}

function validateModification(modification: AbilityModification): void {
  if (!modification || typeof modification !== 'object'
    || typeof modification.id !== 'string' || modification.id.trim() === ''
    || typeof modification.source !== 'string' || modification.source.trim() === ''
    || !Number.isSafeInteger(modification.amount)
    || !['bonus', 'penalty', 'effect'].includes(modification.kind)
    || !['permanent', 'temporary'].includes(modification.duration)
    || (modification.kind === 'bonus' && modification.amount < 0)
    || (modification.kind === 'penalty' && modification.amount > 0)) {
    throw new AbilityRuleError('Modificação de atributo inválida.', 'invalid-modification');
  }
}

function sameMultiset(left: readonly number[], right: readonly number[]): boolean {
  if (left.length !== right.length) return false;
  const frequencies = new Map<number, number>();
  for (const value of left) frequencies.set(value, (frequencies.get(value) ?? 0) + 1);
  for (const value of right) {
    const remaining = frequencies.get(value);
    if (!remaining) return false;
    frequencies.set(value, remaining - 1);
  }
  return [...frequencies.values()].every((count) => count === 0);
}

function cloneAbilityScoreSet(scores: AbilityScoreSet): AbilityScoreSet {
  return Object.fromEntries(ABILITY_NAMES.map((ability) => [ability, {
    base: scores[ability].base,
    modifications: scores[ability].modifications.map((modification) => ({ ...modification })),
  }])) as AbilityScoreSet;
}

function invalidScore(message: string): AbilityRuleError {
  return new AbilityRuleError(message, 'invalid-score');
}
