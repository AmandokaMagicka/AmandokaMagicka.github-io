import {
  AbilityName, AbilityScoreSet, AbilityValues, BackgroundAbilityIncrease, ABILITY_NAMES, POINT_BUY_BUDGET,
  STANDARD_ARRAY, applyBackgroundAbilityIncreases, assignGeneratedAbilityScores, calculateAbilityModifier,
  calculatePointBuyCost, createAbilityScoreSet, createPointBuyAbilityScores, effectiveAbilityScore,
  rollRandomAbilityScorePool,
} from '../rules/abilities';
import { RandomSource } from '../dice/dice-engine';
import { calculatePassivePerception, calculateSavingThrowModifier, calculateSkillModifier, SKILL_NAMES } from '../rules/proficiencies';
import { getCharacterLevel, getCharacterProficiencyBonus, getCharacterArmorClass, CharacterCatalogIndex,
  CharacterRecord, CharacterAbilityDistributionMethod } from './character';
import { CharacterOriginError, getAvailableClassFeatureNames, getBackgroundGrant, validateFeatSelection } from './origins';
import { validateClassSpeciesChoices } from './class-species';
import { calculateArmorClass, createHitPointTrack, recalculateHitPointsForConstitution } from '../rules/hit-points-armor';
import { toEngineClassReference } from '../catalog/catalog-adapters';

export interface PointBuyBudgetStatus { budget: 27; spent: number; remaining: number }
export interface CharacterDerivedAbilityValues {
  scores: AbilityValues;
  modifiers: Record<AbilityName, number>;
  skills: ReturnType<typeof calculateSkillModifier>[];
  savingThrows: ReturnType<typeof calculateSavingThrowModifier>[];
  proficiencyBonus: number | null;
  passivePerception: number | null;
  hitPoints: CharacterRecord['hitPoints'];
  armorClass: ReturnType<typeof getCharacterArmorClass>;
  multiclassIssue: string | null;
  featPrerequisiteIssue: string | null;
}

export class CharacterAbilityDistributionError extends Error {
  constructor(message: string, readonly code: 'invalid-choice' | 'incomplete' | 'invalid-record' | 'background-cap-exceeded') {
    super(message); this.name = 'CharacterAbilityDistributionError';
  }
}

function requireDraft(character: CharacterRecord): void {
  if (!character || character.status !== 'draft') throw new CharacterAbilityDistributionError('A distribuição só pode ser alterada em um rascunho.', 'invalid-choice');
}

/** Selects a method without rolling; changing methods invalidates dependent ability choices. */
export function selectCharacterAbilityDistributionMethod(
  character: CharacterRecord, method: CharacterAbilityDistributionMethod,
): CharacterRecord {
  requireDraft(character);
  if (!['standard-array', 'point-buy', 'random-generation'].includes(method)) {
    throw new CharacterAbilityDistributionError('Método de distribuição inválido.', 'invalid-choice');
  }
  if (character.abilityDistribution?.method === method) return character;
  const { abilities: _abilities, backgroundAbilityIncrease: _increase, hitPoints: _hitPoints, ...withoutDependentChoices } = character;
  return { ...withoutDependentChoices, abilityDistribution: { method } };
}

/** Performs only an explicit random-generation action. The pool is persisted and never regenerated on read. */
export function rollCharacterAbilityScores(character: CharacterRecord, random: RandomSource = Math.random): CharacterRecord {
  requireDraft(character);
  if (character.abilityDistribution?.method !== 'random-generation') {
    throw new CharacterAbilityDistributionError('Selecione geração aleatória antes de rolar os atributos.', 'invalid-choice');
  }
  if (character.abilityDistribution.generatedScores) {
    throw new CharacterAbilityDistributionError('Esta geração já foi registrada; selecione novamente o método para rolar outra vez.', 'invalid-choice');
  }
  return { ...character, abilityDistribution: {
    method: 'random-generation', generatedScores: rollRandomAbilityScorePool(random),
  } };
}

/** Assigns the selected method's pool to the six abilities and preserves a still-legal background increase. */
export function assignCharacterAbilityScores(character: CharacterRecord, assignments: AbilityValues, index: CharacterCatalogIndex): CharacterRecord {
  requireDraft(character);
  const distribution = character.abilityDistribution;
  if (!distribution) throw new CharacterAbilityDistributionError('Selecione um método de distribuição antes de atribuir os valores.', 'incomplete');
  let abilities: AbilityScoreSet;
  switch (distribution.method) {
    case 'standard-array':
      abilities = assignGeneratedAbilityScores(STANDARD_ARRAY, assignments, 'standard-array');
      break;
    case 'point-buy':
      abilities = createPointBuyAbilityScores(assignments);
      break;
    case 'random-generation':
      if (!distribution.generatedScores) throw new CharacterAbilityDistributionError('Gere os seis valores aleatórios antes de atribuí-los.', 'incomplete');
      abilities = assignGeneratedAbilityScores(distribution.generatedScores, assignments, 'random-generation');
      break;
  }
  const { backgroundAbilityIncrease: _oldIncrease, ...withoutOldIncrease } = character;
  const updated = { ...withoutOldIncrease, abilities: withoutBackgroundIncrease(abilities) };
  return recalculateHitPointsForAbilities(updated, index);
}

/** Applies F04-C background increases through F03-A without stacking or retaining old grants. */
export function setCharacterBackgroundAbilityIncrease(
  character: CharacterRecord, increase: BackgroundAbilityIncrease, index: CharacterCatalogIndex,
): CharacterRecord {
  requireDraft(character);
  if (!character.background || !character.abilities) {
    throw new CharacterAbilityDistributionError('Escolha o antecedente e distribua os atributos antes dos aumentos.', 'incomplete');
  }
  const grant = getBackgroundGrant(character.background.id, index);
  const baseAndOtherModifiers = withoutBackgroundIncrease(character.abilities);
  const abilities = applyBackgroundAbilityIncreases(baseAndOtherModifiers, grant.abilityScores, increase);
  const updated = { ...character, abilities, backgroundAbilityIncrease: cloneIncrease(increase) };
  return recalculateHitPointsForAbilities(updated, index);
}

export function getPointBuyBudgetStatus(assignments: AbilityValues): PointBuyBudgetStatus {
  const spent = calculatePointBuyCost(assignments);
  return { budget: POINT_BUY_BUDGET, spent, remaining: POINT_BUY_BUDGET - spent };
}

/** Projects scores and derived combat/check values through F02/F03 engines. */
export function deriveCharacterAbilityValues(character: CharacterRecord, index: CharacterCatalogIndex): CharacterDerivedAbilityValues | null {
  if (!character.abilities) return null;
  const scores = Object.fromEntries(ABILITY_NAMES.map((ability) => [ability, effectiveAbilityScore(character.abilities![ability])])) as AbilityValues;
  const modifiers = Object.fromEntries(ABILITY_NAMES.map((ability) => [ability, calculateAbilityModifier(scores[ability])])) as Record<AbilityName, number>;
  const proficiencyBonus = getCharacterProficiencyBonus(character);
  const skills = proficiencyBonus === null ? [] : SKILL_NAMES.map((skill) => calculateSkillModifier(character.abilities!, skill, proficiencyBonus, character.proficiencies));
  const savingThrows = proficiencyBonus === null ? [] : ABILITY_NAMES.map((ability) => calculateSavingThrowModifier(character.abilities!, ability, proficiencyBonus, character.proficiencies));
  const passivePerception = proficiencyBonus === null ? null : calculatePassivePerception(character.abilities, proficiencyBonus, character.proficiencies);
  const hitPoints = recalculateHitPointsForAbilities(character, index).hitPoints;
  const classSpeciesIssue = character.classProgression.length > 1
    ? validateClassSpeciesChoices({ species: character.species, classProgression: character.classProgression, abilities: character.abilities }, index, true)
    : null;
  let featPrerequisiteIssue: string | null = null;
  try {
    validateFeatSelection(character.feats, index, { level: getCharacterLevel(character), abilities: character.abilities, allowIncomplete: true,
      ...(character.classProgression.length ? { classFeatures: getAvailableClassFeatureNames(character.classProgression, index) } : {}) });
  } catch (error) {
    if (error instanceof CharacterOriginError) featPrerequisiteIssue = error.message;
    else throw error;
  }
  const armorClass = character.armorClassSetup ? getCharacterArmorClass(character)
    : calculateArmorClass({ scores: character.abilities, base: { kind: 'unarmored' }, proficiencyGrants: character.proficiencies });
  return { scores, modifiers, skills, savingThrows, proficiencyBonus, passivePerception, hitPoints,
    armorClass, multiclassIssue: classSpeciesIssue?.message ?? null, featPrerequisiteIssue };
}

/** Called by aggregate validation; it is read-only and does not consume randomness. */
export function validateCharacterAbilityDistribution(character: CharacterRecord, index: CharacterCatalogIndex, requireComplete: boolean): void {
  const distribution = character.abilityDistribution;
  if (distribution === undefined) {
    if (character.backgroundAbilityIncrease !== undefined) {
      throw new CharacterAbilityDistributionError('Aumentos de antecedente não podem existir sem um método e valores de atributo.', 'invalid-record');
    }
    if (requireComplete) throw new CharacterAbilityDistributionError('Rascunho incompleto: escolha e valide um método de distribuição de atributos.', 'incomplete');
    return;
  }
  if (distribution === null || typeof distribution !== 'object' || Array.isArray(distribution)
    || !['standard-array', 'point-buy', 'random-generation'].includes(distribution.method)) {
    throw new CharacterAbilityDistributionError('Método de distribuição de atributos inválido.', 'invalid-record');
  }
  if (distribution.generatedScores !== undefined && (!Array.isArray(distribution.generatedScores)
    || distribution.generatedScores.length !== 6
    || distribution.generatedScores.some((score) => !Number.isInteger(score) || score < 3 || score > 18)
    || distribution.method !== 'random-generation')) {
    throw new CharacterAbilityDistributionError('Resultados gerados inválidos ou incompatíveis com o método selecionado.', 'invalid-record');
  }
  if (requireComplete && !character.abilities) throw new CharacterAbilityDistributionError('Rascunho incompleto: atribua os seis valores de atributo.', 'incomplete');
  if (requireComplete && character.background && !character.backgroundAbilityIncrease
    && index.catalogs.get('backgrounds')?.records.find((item) => item.id === character.background!.id)?.mechanics['creation']) {
    throw new CharacterAbilityDistributionError('Rascunho incompleto: escolha os aumentos de atributo do antecedente.', 'incomplete');
  }
  if (character.abilities) {
    const values = baseValues(character.abilities);
    if (distribution.method === 'standard-array') assignGeneratedAbilityScores(STANDARD_ARRAY, values, 'standard-array');
    else if (distribution.method === 'point-buy') createPointBuyAbilityScores(values);
    else {
      if (!distribution.generatedScores) throw new CharacterAbilityDistributionError('A geração aleatória não possui resultados persistidos.', 'invalid-record');
      assignGeneratedAbilityScores(distribution.generatedScores, values, 'random-generation');
    }
    for (const ability of ABILITY_NAMES) {
      const score = effectiveAbilityScore(character.abilities[ability]);
      if (score < 3 || score > 20) throw new CharacterAbilityDistributionError('O atributo efetivo deve ficar entre 3 e 20 durante a criação.', 'invalid-record');
    }
  }
  if (character.backgroundAbilityIncrease !== undefined) {
    if (!character.background || !character.abilities) throw new CharacterAbilityDistributionError('Aumento de antecedente exige atributos e antecedente selecionados.', 'invalid-record');
    const grant = getBackgroundGrant(character.background.id, index);
    const expected = applyBackgroundAbilityIncreases(withoutBackgroundIncrease(character.abilities), grant.abilityScores, character.backgroundAbilityIncrease);
    if (!sameBackgroundMods(expected, character.abilities)) throw new CharacterAbilityDistributionError('Aumentos persistidos não correspondem à escolha atual do antecedente.', 'invalid-record');
  } else if (character.abilities && ABILITY_NAMES.some((ability) => character.abilities![ability].modifications.some((mod) => mod.source === 'background'))) {
    throw new CharacterAbilityDistributionError('Atributos mantêm aumentos de antecedente sem uma escolha registrada.', 'invalid-record');
  }
}

/** Keeps HP maximum and Constitution modifier synchronized after an ability change. */
export function recalculateHitPointsForAbilities(character: CharacterRecord, index?: CharacterCatalogIndex): CharacterRecord {
  if (!character.abilities) return character;
  const constitution = calculateAbilityModifier(effectiveAbilityScore(character.abilities.constitution));
  if (!character.hitPoints) {
    if (index && getCharacterLevel(character) === 1 && character.classProgression.length === 1) {
      const classRecord = index.catalogs.get('classes')?.records.find((item) => item.id === character.classProgression[0].classId);
      if (classRecord) return { ...character, hitPoints: createHitPointTrack(toEngineClassReference(classRecord).id, constitution) };
    }
    return character;
  }
  const wasAtMaximum = character.hitPoints.current === character.hitPoints.maximum;
  const track = recalculateHitPointsForConstitution(character.hitPoints, constitution).track;
  return { ...character, hitPoints: { ...track, current: character.status === 'draft' && wasAtMaximum ? track.maximum : track.current } };
}

function baseValues(scores: AbilityScoreSet): AbilityValues {
  return Object.fromEntries(ABILITY_NAMES.map((ability) => [ability, scores[ability].base])) as AbilityValues;
}
function withoutBackgroundIncrease(scores: AbilityScoreSet): AbilityScoreSet {
  return Object.fromEntries(ABILITY_NAMES.map((ability) => [ability, {
    base: scores[ability].base,
    modifications: scores[ability].modifications.filter((modification) => modification.source !== 'background').map((item) => ({ ...item })),
  }])) as AbilityScoreSet;
}
function sameBackgroundMods(expected: AbilityScoreSet, actual: AbilityScoreSet): boolean {
  return ABILITY_NAMES.every((ability) => {
    const expectedMods = expected[ability].modifications.filter((item) => item.source === 'background');
    const actualMods = actual[ability].modifications.filter((item) => item.source === 'background');
    return expected[ability].base === actual[ability].base && JSON.stringify(expectedMods) === JSON.stringify(actualMods);
  });
}
function cloneIncrease(increase: BackgroundAbilityIncrease): BackgroundAbilityIncrease {
  return increase.kind === 'two' ? { ...increase } : { kind: 'three', abilities: [...increase.abilities] as [AbilityName, AbilityName, AbilityName] };
}
