import { RandomSource, rollDiceExpression } from '../dice/dice-engine';
import {
  ABILITY_NAMES, AbilityName, AbilityScoreSet, calculateAbilityModifier, effectiveAbilityScore,
} from './abilities';
import {
  calculateAbilityCheckHalfProficiency, calculateSkillModifier, hasSavingThrowProficiency, hasToolProficiency, ProficiencyGrant,
  SkillName, SKILL_NAMES, validateProficiencyGrants,
} from './proficiencies';
import { ConditionState, deriveD20ConditionEffects, validateConditionState } from './conditions';

export const DIFFICULTY_CLASSES = {
  'very-easy': 5,
  easy: 10,
  medium: 15,
  hard: 20,
  'very-hard': 25,
  'nearly-impossible': 30,
} as const;
export type DifficultyCategory = keyof typeof DIFFICULTY_CLASSES;
export type DifficultyClass =
  | { kind: 'category'; category: DifficultyCategory }
  | { kind: 'custom'; value: number; label?: string };
export type AbilityTestType = 'ability' | 'skill' | 'tool' | 'saving-throw';
export type RollAdvantageMode = 'normal' | 'advantage' | 'disadvantage';

export interface CircumstantialModifier {
  id: string;
  name: string;
  amount: number;
}
export interface TestSource { id: string; name: string }
export interface HeroicInspirationReroll { dieIndex: 0 | 1 }

interface TestRequestBase {
  scores: AbilityScoreSet;
  proficiencyBonus: number;
  proficiencyGrants: readonly ProficiencyGrant[];
  difficultyClass: DifficultyClass;
  circumstantialModifiers?: readonly CircumstantialModifier[];
  advantageSources?: readonly TestSource[];
  disadvantageSources?: readonly TestSource[];
  /** Supplying this choice spends Heroic Inspiration and rerolls exactly one initial d20. */
  heroicInspiration?: HeroicInspirationReroll;
  random?: RandomSource;
  /** Optional condition state of the acting creature. */
  conditionState?: ConditionState;
  conditionContext?: { sensoryRequirement?: 'sight' | 'hearing'; visibleFearSourceIds?: readonly string[] };
}
export type AbilityTestRequest = TestRequestBase & { type: 'ability'; ability: AbilityName };
export type SkillTestRequest = TestRequestBase & { type: 'skill'; skill: SkillName; ability?: AbilityName };
export type ToolTestRequest = TestRequestBase & { type: 'tool'; tool: string; ability: AbilityName; relatedSkill?: SkillName };
export type SavingThrowRequest = TestRequestBase & { type: 'saving-throw'; ability: AbilityName };
export type D20TestRequest = AbilityTestRequest | SkillTestRequest | ToolTestRequest | SavingThrowRequest;

export interface AppliedTestModifier {
  kind: 'ability' | 'proficiency' | 'circumstantial';
  amount: number;
  sources: TestSource[];
}
export interface CheckResolution {
  type: AbilityTestType;
  ability: AbilityName;
  skill?: SkillName;
  tool?: string;
  dice: {
    mode: RollAdvantageMode;
    /** Faces first rolled, before any Heroic Inspiration replacement. */
    rolls: number[];
    rerolls: Array<{ dieIndex: 0 | 1; previousFace: number; face: number }>;
    /** Faces considered after replacing any rerolled die. */
    finalRolls: number[];
    used: number;
    naturalResult: 1 | 20 | null;
  };
  modifiers: AppliedTestModifier[];
  difficultyClass: { value: number; label: string; category: DifficultyCategory | 'custom' };
  total: number;
  success: boolean;
  margin: number;
  advantageSources: TestSource[];
  disadvantageSources: TestSource[];
  heroicInspirationSpent: boolean;
  automaticFailureSources: TestSource[];
  fatalConditionSources: TestSource[];
}

export class D20TestError extends Error {
  constructor(message: string) { super(message); this.name = 'D20TestError'; }
}

/** Resolves an ability check, skill/tool check, or saving throw using the F02 and F03 engines. */
export function resolveD20Test(request: D20TestRequest): CheckResolution {
  validateRequest(request);
  const dc = resolveDifficultyClass(request.difficultyClass);
  const ability = request.ability;
  const resolvedAbility = ability;
  // A skill without an alternate ability uses F03-B's standard association.
  const skillResult = request.type === 'skill'
    ? calculateSkillModifier(request.scores, request.skill, request.proficiencyBonus, request.proficiencyGrants,
      request.ability ? { ability: request.ability } : {})
    : request.type === 'tool' && request.relatedSkill
      ? calculateSkillModifier(request.scores, request.relatedSkill, request.proficiencyBonus, request.proficiencyGrants,
        { ability: request.ability, tool: request.tool })
      : undefined;
  const checkAbility = skillResult?.ability ?? resolvedAbility;
  if (!checkAbility) throw new D20TestError('Atributo não pôde ser determinado para o teste.');

  const conditionEffects = request.conditionState ? deriveD20ConditionEffects(request.conditionState, {
    testType: request.type, ability: checkAbility, ...request.conditionContext,
  }) : { advantage: [], disadvantage: [], modifiers: [], automaticFailures: [], fatalSources: [] };

  const abilityModifier = calculateAbilityModifier(effectiveAbilityScore(request.scores[checkAbility]));
  let proficiencyModifier = skillResult?.proficiencyModifier ?? 0;
  let proficiencySources: TestSource[] = [];
  if (skillResult) {
    const sourceIds = new Set(skillResult.sourceIds);
    proficiencySources = request.proficiencyGrants
      .filter((grant) => sourceIds.has(grant.source.id))
      .map((grant) => ({ ...grant.source }));
  } else if (request.type === 'saving-throw' && hasSavingThrowProficiency(request.proficiencyGrants, request.ability)) {
    proficiencyModifier = request.proficiencyBonus;
    proficiencySources = grantsFor(request.proficiencyGrants, 'saving-throw', request.ability);
  } else if (request.type === 'tool' && hasToolProficiency(request.proficiencyGrants, request.tool)) {
    proficiencyModifier = request.proficiencyBonus;
    proficiencySources = grantsFor(request.proficiencyGrants, 'tool', request.tool);
  } else if (request.type === 'ability' || request.type === 'tool') {
    const halfProficiency = calculateAbilityCheckHalfProficiency(request.proficiencyBonus, request.proficiencyGrants);
    proficiencyModifier = halfProficiency.modifier;
    const sourceIds = new Set(halfProficiency.sourceIds);
    proficiencySources = dedupeSources(request.proficiencyGrants
      .filter((grant) => sourceIds.has(grant.source.id)).map((grant) => ({ ...grant.source })));
  }

  let advantageSources = dedupeSources([...(request.advantageSources ?? []).map((source) => ({ ...source })), ...conditionEffects.advantage]);
  const disadvantageSources = dedupeSources([...(request.disadvantageSources ?? []).map((source) => ({ ...source })), ...conditionEffects.disadvantage]);
  if (skillResult?.advantage && request.type === 'tool') {
    const relatedSkillGrants = request.proficiencyGrants.filter((grant) => grant.kind === 'skill'
      && grant.target === request.relatedSkill && grant.rank !== 'half');
    const toolGrants = request.proficiencyGrants.filter((grant) => grant.kind === 'tool'
      && grant.target.trim().toLocaleLowerCase() === request.tool.trim().toLocaleLowerCase());
    const synergySources = [...relatedSkillGrants, ...toolGrants].map((grant) => ({
      id: grant.id,
      name: `${grant.source.name}: ${grant.kind === 'skill' ? 'perícia' : 'ferramenta'}`,
    }));
    advantageSources = dedupeSources([...advantageSources, ...synergySources]);
  }
  const mode: RollAdvantageMode = advantageSources.length > 0 && disadvantageSources.length > 0
    ? 'normal'
    : advantageSources.length > 0 ? 'advantage'
      : disadvantageSources.length > 0 ? 'disadvantage' : 'normal';

  if (request.heroicInspiration && request.heroicInspiration.dieIndex >= (mode === 'normal' ? 1 : 2)) {
    throw new D20TestError('Índice de dado inválido para a rerrolagem da Inspiração Heroica.');
  }
  const random = request.random;
  const initial = rollDiceExpression('1d20', mode, random);
  const rolls = [...initial.rolls];
  const rerolls: CheckResolution['dice']['rerolls'] = [];
  if (request.heroicInspiration) {
    const { dieIndex } = request.heroicInspiration;
    const reroll = rollDiceExpression('1d20', 'normal', random);
    rolls[dieIndex] = reroll.rolls[0];
    rerolls.push({ dieIndex, previousFace: initial.rolls[dieIndex], face: reroll.rolls[0] });
  }
  const used = mode === 'advantage' ? Math.max(...rolls)
    : mode === 'disadvantage' ? Math.min(...rolls) : rolls[0];
  const naturalResult = used === 1 || used === 20 ? used : null;

  const modifiers: AppliedTestModifier[] = [
    { kind: 'ability', amount: abilityModifier, sources: [{ id: `ability:${checkAbility}`, name: `Modificador de ${checkAbility}` }] },
  ];
  if (proficiencyModifier !== 0) modifiers.push({ kind: 'proficiency', amount: proficiencyModifier, sources: dedupeSources(proficiencySources) });
  for (const modifier of request.circumstantialModifiers ?? []) {
    modifiers.push({ kind: 'circumstantial', amount: modifier.amount, sources: [{ id: modifier.id, name: modifier.name }] });
  }
  for (const modifier of conditionEffects.modifiers) {
    modifiers.push({ kind: 'circumstantial', amount: modifier.amount, sources: dedupeSources(modifier.sources.map((source) => ({
      id: `condition:${source.id}`, name: `${modifier.name}: ${source.name}`,
    }))) });
  }
  const total = used + modifiers.reduce((sum, modifier) => sum + modifier.amount, 0);
  const margin = total - dc.value;
  return {
    type: request.type,
    ability: checkAbility,
    ...(request.type === 'skill' ? { skill: request.skill } : {}),
    ...(request.type === 'tool' ? { tool: request.tool, ...(request.relatedSkill ? { skill: request.relatedSkill } : {}) } : {}),
    dice: { mode, rolls: [...initial.rolls], rerolls, finalRolls: rolls, used, naturalResult },
    modifiers,
    difficultyClass: dc,
    total,
    success: conditionEffects.automaticFailures.length === 0 && conditionEffects.fatalSources.length === 0 && total >= dc.value,
    margin,
    advantageSources,
    disadvantageSources,
    heroicInspirationSpent: rerolls.length > 0,
    automaticFailureSources: conditionEffects.automaticFailures,
    fatalConditionSources: conditionEffects.fatalSources,
  };
}

function validateRequest(request: D20TestRequest): void {
  if (!request || typeof request !== 'object' || !['ability', 'skill', 'tool', 'saving-throw'].includes(request.type)) {
    throw new D20TestError('Tipo de teste inválido.');
  }
  if (!request.scores || !Array.isArray(request.proficiencyGrants)) throw new D20TestError('Atributos e proficiências são obrigatórios.');
  validateProficiencyGrants(request.proficiencyGrants);
  if (request.conditionState !== undefined) validateConditionState(request.conditionState);
  if (request.conditionContext?.sensoryRequirement !== undefined && !['sight', 'hearing'].includes(request.conditionContext.sensoryRequirement)) {
    throw new D20TestError('Requisito sensorial inválido.');
  }
  if (request.conditionContext?.visibleFearSourceIds !== undefined && (!Array.isArray(request.conditionContext.visibleFearSourceIds)
    || request.conditionContext.visibleFearSourceIds.some((id) => typeof id !== 'string' || !id.trim()))) throw new D20TestError('Fontes de medo visíveis inválidas.');
  if (!Number.isInteger(request.proficiencyBonus) || request.proficiencyBonus < 2 || request.proficiencyBonus > 9) {
    throw new D20TestError('Bônus de proficiência deve ser inteiro entre 2 e 9.');
  }
  if (request.random !== undefined && typeof request.random !== 'function') throw new D20TestError('Fonte aleatória inválida.');
  if (request.type !== 'skill' && !ABILITY_NAMES.includes(request.ability)) throw new D20TestError('Atributo inválido.');
  if (request.type === 'skill' && (!request.skill || !SKILL_NAMES.includes(request.skill))) throw new D20TestError('Perícia obrigatória ou inválida.');
  if (request.type === 'skill' && request.ability !== undefined && !ABILITY_NAMES.includes(request.ability)) throw new D20TestError('Atributo alternativo inválido.');
  if (request.type === 'tool' && (typeof request.tool !== 'string' || !request.tool.trim())) throw new D20TestError('Ferramenta obrigatória.');
  if (request.type === 'tool' && request.relatedSkill !== undefined && !SKILL_NAMES.includes(request.relatedSkill)) throw new D20TestError('Perícia relacionada inválida.');
  if (request.advantageSources !== undefined && !Array.isArray(request.advantageSources)) {
    throw new D20TestError('Fontes de vantagem devem ser uma lista.');
  }
  if (request.disadvantageSources !== undefined && !Array.isArray(request.disadvantageSources)) {
    throw new D20TestError('Fontes de desvantagem devem ser uma lista.');
  }
  if (request.circumstantialModifiers !== undefined && !Array.isArray(request.circumstantialModifiers)) {
    throw new D20TestError('Modificadores circunstanciais devem ser uma lista.');
  }
  validateSources(request.advantageSources ?? []);
  validateSources(request.disadvantageSources ?? []);
  const ids = new Set<string>();
  for (const modifier of request.circumstantialModifiers ?? []) {
    if (!modifier || typeof modifier.id !== 'string' || !modifier.id.trim() || typeof modifier.name !== 'string'
      || !modifier.name.trim() || !Number.isSafeInteger(modifier.amount) || Math.abs(modifier.amount) > 1_000_000 || ids.has(modifier.id)) {
      throw new D20TestError('Modificador circunstancial inválido ou duplicado.');
    }
    ids.add(modifier.id);
  }
  if (request.heroicInspiration !== undefined && (!request.heroicInspiration || ![0, 1].includes(request.heroicInspiration.dieIndex))) {
    throw new D20TestError('Escolha de rerrolagem de Inspiração Heroica inválida.');
  }
}

function resolveDifficultyClass(dc: DifficultyClass): CheckResolution['difficultyClass'] {
  if (!dc || typeof dc !== 'object') throw new D20TestError('Classe de Dificuldade obrigatória.');
  if (dc.kind === 'category') {
    if (!Object.hasOwn(DIFFICULTY_CLASSES, dc.category)) throw new D20TestError('Categoria de dificuldade inválida.');
    return { value: DIFFICULTY_CLASSES[dc.category], label: dc.category, category: dc.category };
  }
  if (dc.kind === 'custom' && Number.isSafeInteger(dc.value) && dc.value > 0 && dc.value <= 1_000_000
    && (dc.label === undefined || (typeof dc.label === 'string' && dc.label.trim().length > 0))) {
    return { value: dc.value, label: dc.label?.trim() || 'Personalizada', category: 'custom' };
  }
  throw new D20TestError('Classe de Dificuldade personalizada inválida.');
}

function validateSources(sources: readonly TestSource[]): void {
  if (!Array.isArray(sources)) throw new D20TestError('Fontes de vantagem/desvantagem devem ser listas.');
  const ids = new Set<string>();
  for (const source of sources) {
    if (!source || typeof source.id !== 'string' || !source.id.trim() || typeof source.name !== 'string'
      || !source.name.trim() || ids.has(source.id)) throw new D20TestError('Fonte inválida ou duplicada.');
    ids.add(source.id);
  }
}
function grantsFor(grants: readonly ProficiencyGrant[], kind: 'saving-throw' | 'tool', target: string): TestSource[] {
  return dedupeSources(grants.filter((grant) => grant.kind === kind && grant.target.toLocaleLowerCase() === target.toLocaleLowerCase())
    .map((grant) => ({ ...grant.source })));
}
function dedupeSources(sources: readonly TestSource[]): TestSource[] {
  return [...new Map(sources.map((source) => [source.id, source])).values()];
}
