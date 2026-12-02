import { RandomSource, rollDiceExpression } from '../dice/dice-engine';
import {
  ABILITY_NAMES, AbilityName, AbilityScoreSet, calculateAbilityModifier, effectiveAbilityScore,
} from './abilities';
import {
  ConditionState, reduceExhaustionLevels, validateConditionState,
} from './conditions';
import {
  HitPointTrack, SrdClassId, getHitDicePool, healHitPoints, hitDieForClass,
  restoreAllHitDice, spendHitDie, applyDamage, recalculateHitPointsForConstitution,
} from './hit-points-armor';

export type RestType = 'short' | 'long';
export type RecoveryAmount = number | 'all';
export interface RecoveryRule { shortRest?: RecoveryAmount; longRest?: RecoveryAmount; source: RestSource }
export interface RecoverableResource {
  id: string; name: string; source: RestSource; current: number; maximum: number; recovery: RecoveryRule;
}
export interface RestSource { id: string; name: string }
export interface RestorableAbilityReduction { id: string; ability: AbilityName; amount: number; source: RestSource }
export interface RestorableMaximumHitPointReduction { id: string; amount: number; source: RestSource }
export interface RestState {
  hitPoints: HitPointTrack;
  abilities: AbilityScoreSet;
  conditions: ConditionState;
  resources: RecoverableResource[];
  abilityReductions: RestorableAbilityReduction[];
  hitPointMaximumReductions: RestorableMaximumHitPointReduction[];
  lastLongRestCompletedAt: number | null;
  appliedRestIds: string[];
}

export type RestInterruptionKind = 'initiative' | 'leveled-spell' | 'damage' | 'physical-exertion';
export interface RestInterruption {
  /** Offset in game minutes since the rest started. */
  minuteOffset: number;
  kind: RestInterruptionKind;
  source: RestSource;
  /** Required for damage interruptions; routed through F03-D. */
  damageAmount?: number;
  /** Hit Dice deliberately spent during the qualifying interrupted-rest Short Rest. */
  hitDiceToSpend?: readonly SrdClassId[];
}
export interface ShortRestRequest {
  type: 'short'; restId: string; startedAt: number; endedAt: number;
  activities?: readonly ('reading' | 'talking' | 'eating' | 'standing-watch')[];
  hitDiceToSpend?: readonly SrdClassId[];
  interruption?: RestInterruption;
}
export interface LongRestRequest {
  type: 'long'; restId: string; startedAt: number; endedAt: number; completed: boolean;
  sleepMinutes: number; lightActivityMinutes: number; interruptions?: readonly RestInterruption[];
}
export type RestRequest = ShortRestRequest | LongRestRequest;

export interface SpentHitDie {
  classId: SrdClassId; die: number; face: number; constitutionModifier: number; recovered: number; wasted: number;
  source: RestSource;
}
export interface RestBenefit {
  kind: 'hit-points' | 'hit-die' | 'temporary-hit-points' | 'exhaustion' | 'ability-score' | 'hit-point-maximum' | 'resource' | 'short-rest';
  resourceId?: string; amount: number | 'all'; source: RestSource; sources?: RestSource[];
}
export interface RestInterruptionResult {
  minuteOffset: number; kind: RestInterruptionKind; shortRestBenefitsGranted: boolean; damageApplied?: number;
  source: RestSource;
}
export interface RestResult {
  type: RestType; restId: string; completed: boolean; startedAt: number; endedAt: number;
  stateBefore: RestState; stateAfter: RestState; spentHitDice: SpentHitDie[]; benefits: RestBenefit[];
  interruptions: RestInterruptionResult[]; recoveredResources: Array<{ resourceId: string; amount: number; source: RestSource }>;
  sources: RestSource[];
}

export class RestRuleError extends Error { constructor(message: string) { super(message); this.name = 'RestRuleError'; } }

export function createRestState(input: Omit<RestState, 'appliedRestIds' | 'lastLongRestCompletedAt'> & Partial<Pick<RestState, 'appliedRestIds' | 'lastLongRestCompletedAt'>>): RestState {
  if (!input || typeof input !== 'object' || !input.hitPoints || !input.abilities || !input.conditions || !Array.isArray(input.resources)
    || !Array.isArray(input.abilityReductions) || !Array.isArray(input.hitPointMaximumReductions)
    || (input.appliedRestIds !== undefined && !Array.isArray(input.appliedRestIds))) throw new RestRuleError('Estado inicial de descanso incompleto.');
  const normalized: RestState = { ...input, lastLongRestCompletedAt: input.lastLongRestCompletedAt ?? null, appliedRestIds: [...(input.appliedRestIds ?? [])] };
  validateRestState(normalized);
  return cloneRestState(normalized);
}

export function performRest(state: RestState, request: RestRequest, random: RandomSource = Math.random): RestResult {
  validateRestState(state); validateRequest(request);
  if (typeof random !== 'function') throw new RestRuleError('Fonte aleatória inválida.');
  if (state.appliedRestIds.includes(request.restId)) throw new RestRuleError('Os benefícios deste descanso já foram processados.');
  if (request.type === 'short') return performShortRest(state, request, random);
  return performLongRest(state, request, random);
}

function performShortRest(state: RestState, request: ShortRestRequest, random: RandomSource): RestResult {
  const elapsed = request.endedAt - request.startedAt;
  if (state.hitPoints.current < 1 || state.hitPoints.dead) throw new RestRuleError('É necessário ter pelo menos 1 PV para iniciar o descanso.');
  if (request.interruption) {
    validateInterruption(request.interruption, elapsed, true);
    const next = cloneRestState(state);
    const interruptionResults: RestInterruptionResult[] = [];
    if (request.interruption.kind === 'damage') {
      const damage = applyDamage(next.hitPoints, request.interruption.damageAmount!);
      next.hitPoints = damage.track;
      interruptionResults.push({ minuteOffset: request.interruption.minuteOffset, kind: 'damage', shortRestBenefitsGranted: false,
        damageApplied: request.interruption.damageAmount, source: { ...request.interruption.source } });
    } else interruptionResults.push({ minuteOffset: request.interruption.minuteOffset, kind: request.interruption.kind, shortRestBenefitsGranted: false, source: { ...request.interruption.source } });
    next.appliedRestIds.push(request.restId);
    return buildResult('short', request, state, next, [], [], interruptionResults, []);
  }
  if (elapsed < 60) throw new RestRuleError('Um descanso curto concluído exige pelo menos 60 minutos de jogo.');
  const next = cloneRestState(state);
  const spent = spendSelectedHitDice(next, request.hitDiceToSpend ?? [], random);
  const benefits: RestBenefit[] = spent.map((item) => ({ kind: 'hit-points', amount: item.recovered,
    source: { id: `short-rest:${item.classId}`, name: `Dado de Vida ${item.classId}` } }));
  const resources = recoverResources(next, 'short');
  benefits.push(...resources.benefits);
  next.appliedRestIds.push(request.restId);
  return buildResult('short', request, state, next, spent, benefits, [], resources.recovered);
}

function performLongRest(state: RestState, request: LongRestRequest, random: RandomSource): RestResult {
  const elapsed = request.endedAt - request.startedAt;
  const interruptions = [...(request.interruptions ?? [])];
  const priorEnd = state.lastLongRestCompletedAt;
  if (priorEnd !== null && request.startedAt < priorEnd + 16 * 60) throw new RestRuleError('Um descanso longo só pode começar 16 horas após o fim do descanso longo anterior.');
  if (state.hitPoints.current < 1 || state.hitPoints.dead) throw new RestRuleError('É necessário ter pelo menos 1 PV para iniciar o descanso.');
  if (!Number.isSafeInteger(request.sleepMinutes) || request.sleepMinutes < 0 || request.completed && request.sleepMinutes < 360) {
    throw new RestRuleError('O descanso longo concluído exige pelo menos 6 horas de sono.');
  }
  if (!Number.isSafeInteger(request.lightActivityMinutes) || request.lightActivityMinutes < 0 || request.lightActivityMinutes > 120) {
    throw new RestRuleError('A atividade leve durante o descanso longo não pode exceder 2 horas.');
  }
  if (request.completed && elapsed < 480 + interruptions.length * 60) {
    throw new RestRuleError('O descanso longo exige 8 horas, mais 1 hora para cada interrupção.');
  }
  if (request.sleepMinutes + request.lightActivityMinutes > elapsed) throw new RestRuleError('Sono e atividade leve excedem o tempo transcorrido.');
  let previousOffset = 0;
  for (const interruption of interruptions) {
    validateInterruption(interruption, elapsed, false);
    if (interruption.minuteOffset <= previousOffset) throw new RestRuleError('Interrupções devem ser cronológicas e ocorrer após o início do descanso.');
    previousOffset = interruption.minuteOffset;
  }
  const next = cloneRestState(state);
  const spent: SpentHitDie[] = [];
  const benefits: RestBenefit[] = [];
  const recovered: RestResult['recoveredResources'] = [];
  const interruptionResults: RestInterruptionResult[] = [];
  previousOffset = 0;
  let stoppedAtZero = false;
  for (const interruption of interruptions) {
    if (next.hitPoints.current < 1 || next.hitPoints.dead) { stoppedAtZero = true; break; }
    const restedBefore = interruption.minuteOffset - previousOffset;
    const qualifiesForShortRest = restedBefore >= 60;
    let interruptionSpent: SpentHitDie[] = [];
    if (qualifiesForShortRest) {
      interruptionSpent = spendSelectedHitDice(next, interruption.hitDiceToSpend ?? [], random);
      spent.push(...interruptionSpent);
      benefits.push(...interruptionSpent.map((item) => ({ kind: 'hit-points' as const, amount: item.recovered,
        source: { id: `interrupted-short-rest:${item.classId}`, name: `Descanso curto antes da interrupção — ${item.classId}` } })));
      const shortResources = recoverResources(next, 'short'); recovered.push(...shortResources.recovered); benefits.push(...shortResources.benefits);
      benefits.push({ kind: 'short-rest', amount: 'all', source: { ...interruption.source } });
    } else if (interruption.hitDiceToSpend?.length) throw new RestRuleError('Dados de Vida só podem ser gastos se o intervalo antes da interrupção durou ao menos 1 hora.');
    let damageApplied: number | undefined;
    if (interruption.kind === 'damage') {
      damageApplied = interruption.damageAmount!;
      next.hitPoints = applyDamage(next.hitPoints, damageApplied).track;
      if (next.hitPoints.current < 1 || next.hitPoints.dead) stoppedAtZero = true;
    }
    interruptionResults.push({ minuteOffset: interruption.minuteOffset, kind: interruption.kind, shortRestBenefitsGranted: qualifiesForShortRest,
      ...(damageApplied !== undefined ? { damageApplied } : {}), source: { ...interruption.source } });
    previousOffset = interruption.minuteOffset;
  }
  const actuallyCompleted = request.completed && !stoppedAtZero && next.hitPoints.current >= 1 && !next.hitPoints.dead;
  if (actuallyCompleted) {
    const previousHp = next.hitPoints.current;
    const previousTemporaryHp = next.hitPoints.temporary;
    restoreAbilityScores(next, benefits);
    restoreHitPointMaximum(next, benefits);
    const restoredConstitution = calculateAbilityModifier(effectiveAbilityScore(next.abilities.constitution));
    next.hitPoints = recalculateHitPointsForConstitution(next.hitPoints, restoredConstitution).track;
    const hpRecovery = healHitPoints(next.hitPoints, next.hitPoints.maximum - next.hitPoints.current);
    next.hitPoints = { ...restoreAllHitDice(hpRecovery.track), temporary: 0 };
    if (next.hitPoints.maximum > previousHp) benefits.push({ kind: 'hit-points', amount: next.hitPoints.maximum - previousHp,
      source: { id: 'long-rest:hit-points', name: 'Descanso longo: recuperar todos os PV' } });
    benefits.push({ kind: 'hit-die', amount: 'all', source: { id: 'long-rest:hit-dice', name: 'Descanso longo: restaurar dados de vida' } });
    if (previousTemporaryHp > 0) benefits.push({ kind: 'temporary-hit-points', amount: previousTemporaryHp,
      source: { id: 'long-rest:temporary-hit-points', name: 'Descanso longo: expirar PV temporários' } });
    const exhaustion = reduceExhaustionLevels(next.conditions, 1);
    next.conditions = exhaustion.state;
    if (exhaustion.reduced) benefits.push({ kind: 'exhaustion', amount: exhaustion.reduced,
      source: { id: 'long-rest:exhaustion', name: 'Descanso longo: reduzir Exaustão' },
      sources: exhaustion.sources.map((item) => ({ id: item.id, name: item.name })) });
    const longResources = recoverResources(next, 'long'); recovered.push(...longResources.recovered); benefits.push(...longResources.benefits);
    next.lastLongRestCompletedAt = request.endedAt;
  }
  next.appliedRestIds.push(request.restId);
  return buildResult('long', request, state, next, spent, benefits, interruptionResults, recovered, actuallyCompleted);
}

function spendSelectedHitDice(state: RestState, choices: readonly SrdClassId[], random: RandomSource): SpentHitDie[] {
  if (!Array.isArray(choices)) throw new RestRuleError('Escolhas de dados de vida inválidas.');
  const remainingByClass = new Map(state.hitPoints.hitDiceAllocations.map((entry) => [entry.classId, entry.levels - entry.used]));
  for (const classId of choices) {
    hitDieForClass(classId);
    const available = remainingByClass.get(classId) ?? 0;
    if (available < 1) throw new RestRuleError('A classe escolhida não tem dados de vida disponíveis.');
    remainingByClass.set(classId, available - 1);
  }
  const effectiveMaximum = state.hitPoints.maximum - state.hitPointMaximumReductions.reduce((sum, item) => sum + item.amount, 0);
  const constitutionModifier = calculateAbilityModifier(effectiveAbilityScore(state.abilities.constitution));
  if (constitutionModifier !== state.hitPoints.constitutionModifier) throw new RestRuleError('Modificador de Constituição dos atributos e PV divergentes; recalcule F03-D antes do descanso.');
  const maximum = Math.max(0, effectiveMaximum);
  const spent: SpentHitDie[] = [];
  for (const classId of choices) {
    const die = hitDieForClass(classId);
    const rolled = rollDiceExpression(`1d${die}`, 'normal', random).rolls[0];
    state.hitPoints = spendHitDie(state.hitPoints, classId);
    const gained = Math.max(1, rolled + constitutionModifier);
    const healed = healHitPoints(state.hitPoints, gained);
    const actual = Math.max(0, Math.min(maximum, healed.track.current) - state.hitPoints.current);
    state.hitPoints = { ...healed.track, current: state.hitPoints.current + actual };
    spent.push({ classId, die, face: rolled, constitutionModifier, recovered: actual, wasted: gained - actual,
      source: { id: `hit-die:${classId}:${spent.length}`, name: `Dado de Vida da classe ${classId}` } });
  }
  return spent;
}

function recoverResources(state: RestState, type: RestType): { benefits: RestBenefit[]; recovered: RestResult['recoveredResources'] } {
  const benefits: RestBenefit[] = [];
  const recovered: RestResult['recoveredResources'] = [];
  state.resources = state.resources.map((resource) => {
    const amount = type === 'short' ? resource.recovery.shortRest : resource.recovery.longRest;
    if (amount === undefined) return cloneResource(resource);
    const value = amount === 'all' ? resource.maximum - resource.current : Math.min(amount, resource.maximum - resource.current);
    if (value > 0) {
      const source = { id: `rest:${type}:resource:${resource.id}`, name: resource.recovery.source.name };
      recovered.push({ resourceId: resource.id, amount: value, source });
      benefits.push({ kind: 'resource', resourceId: resource.id, amount: value, source });
    }
    return { ...cloneResource(resource), current: resource.current + value };
  });
  return { benefits, recovered };
}

function restoreAbilityScores(state: RestState, benefits: RestBenefit[]): void {
  for (const reduction of state.abilityReductions) {
    const ability = state.abilities[reduction.ability];
    const modification = ability.modifications.find((item) => item.id === reduction.id);
    if (!modification || modification.amount !== reduction.amount || reduction.amount >= 0) throw new RestRuleError('Redução de atributo restaurável não corresponde à modificação F03-A.');
    ability.modifications = ability.modifications.filter((item) => item.id !== reduction.id);
    benefits.push({ kind: 'ability-score', amount: -reduction.amount,
      source: { id: `long-rest:ability:${reduction.id}`, name: `Restaurar atributo ${reduction.ability}` }, sources: [{ ...reduction.source }] });
  }
  state.abilityReductions = [];
}

function restoreHitPointMaximum(state: RestState, benefits: RestBenefit[]): void {
  for (const reduction of state.hitPointMaximumReductions) benefits.push({ kind: 'hit-point-maximum', amount: reduction.amount,
    source: { id: `long-rest:hit-point-maximum:${reduction.id}`, name: 'Restaurar redução de PV máximos' }, sources: [{ ...reduction.source }] });
  state.hitPointMaximumReductions = [];
}

function buildResult(type: RestType, request: RestRequest, before: RestState, after: RestState, spentHitDice: SpentHitDie[], benefits: RestBenefit[], interruptions: RestInterruptionResult[], recoveredResources: RestResult['recoveredResources'], completionOverride?: boolean): RestResult {
  const stateAfter = cloneRestState(after);
  return {
    type, restId: request.restId, completed: completionOverride ?? (request.type === 'short' ? !request.interruption : request.completed),
    startedAt: request.startedAt, endedAt: request.endedAt, stateBefore: cloneRestState(before), stateAfter,
    spentHitDice: spentHitDice.map((item) => ({ ...item, source: { ...item.source } })),
    benefits: benefits.map((item) => ({ ...item, source: { ...item.source }, ...(item.sources ? { sources: item.sources.map((source) => ({ ...source })) } : {}) })),
    interruptions: interruptions.map((item) => ({ ...item, source: { ...item.source } })),
    recoveredResources: recoveredResources.map((item) => ({ ...item, source: { ...item.source } })),
    sources: uniqueSources(benefits.flatMap((item) => [item.source, ...(item.sources ?? [])])
      .concat(spentHitDice.map((item) => item.source), interruptions.map((item) => item.source))),
  };
}

function validateRestState(state: RestState): void {
  if (!state || typeof state !== 'object' || !state.hitPoints || !state.abilities || !state.conditions || !Array.isArray(state.resources)
    || !Array.isArray(state.abilityReductions) || !Array.isArray(state.hitPointMaximumReductions) || !Array.isArray(state.appliedRestIds)
    || (state.lastLongRestCompletedAt !== null && !validTime(state.lastLongRestCompletedAt))) throw new RestRuleError('Estado de descanso inválido.');
  getHitDicePool(state.hitPoints); validateConditionState(state.conditions);
  for (const ability of ABILITY_NAMES) effectiveAbilityScore(state.abilities[ability]);
  const expectedCon = calculateAbilityModifier(effectiveAbilityScore(state.abilities.constitution));
  if (expectedCon !== state.hitPoints.constitutionModifier) throw new RestRuleError('Modificador de Constituição dos atributos e PV divergentes.');
  const ids = new Set<string>();
  for (const resource of state.resources) {
    if (!resource || !validId(resource.id) || !validId(resource.name) || !validSource(resource.source) || ids.has(resource.id)
      || !Number.isSafeInteger(resource.maximum) || resource.maximum < 0 || !Number.isSafeInteger(resource.current) || resource.current < 0 || resource.current > resource.maximum
      || !resource.recovery || !validSource(resource.recovery.source)) throw new RestRuleError('Recurso recuperável inválido ou duplicado.');
    ids.add(resource.id);
    for (const kind of ['shortRest', 'longRest'] as const) {
      const amount = resource.recovery[kind];
      if (amount !== undefined && amount !== 'all' && (!Number.isSafeInteger(amount) || amount < 0)) throw new RestRuleError('Quantidade de recuperação de recurso inválida.');
    }
  }
  const reductionIds = new Set<string>();
  for (const item of state.abilityReductions) {
    if (!item || !validId(item.id) || reductionIds.has(item.id) || !ABILITY_NAMES.includes(item.ability) || !Number.isSafeInteger(item.amount)
      || item.amount >= 0 || !validSource(item.source)) throw new RestRuleError('Redução restaurável de atributo inválida.');
    reductionIds.add(item.id);
    const matching = state.abilities[item.ability].modifications.find((modification) => modification.id === item.id);
    if (!matching || matching.amount !== item.amount || matching.amount >= 0) throw new RestRuleError('Redução de atributo restaurável não corresponde à modificação F03-A.');
  }
  for (const item of state.hitPointMaximumReductions) {
    if (!item || !validId(item.id) || reductionIds.has(item.id) || !Number.isSafeInteger(item.amount) || item.amount < 1 || !validSource(item.source)) {
      throw new RestRuleError('Redução restaurável de PV máximos inválida.');
    }
    reductionIds.add(item.id);
  }
  if (state.hitPointMaximumReductions.reduce((sum, item) => sum + item.amount, 0) > state.hitPoints.maximum
    || state.hitPoints.current > state.hitPoints.maximum - state.hitPointMaximumReductions.reduce((sum, item) => sum + item.amount, 0)) {
    throw new RestRuleError('PV atuais excedem o máximo efetivo após reduções.');
  }
  if (new Set(state.appliedRestIds).size !== state.appliedRestIds.length || state.appliedRestIds.some((id) => !validId(id))) throw new RestRuleError('Registro de descansos aplicados inválido.');
}

function validateRequest(request: RestRequest): void {
  if (!request || typeof request !== 'object' || !['short', 'long'].includes(request.type) || !validId(request.restId)
    || !validTime(request.startedAt) || !validTime(request.endedAt) || request.endedAt < request.startedAt) throw new RestRuleError('Pedido ou horário de descanso inválido.');
  if (request.type === 'short') {
    if (request.activities !== undefined && (!Array.isArray(request.activities) || request.activities.some((activity) => !['reading', 'talking', 'eating', 'standing-watch'].includes(activity)))) {
      throw new RestRuleError('Atividade incompatível com descanso curto.');
    }
    if (request.hitDiceToSpend !== undefined) validateHitDieChoices(request.hitDiceToSpend);
    if (request.interruption) validateInterruption(request.interruption, request.endedAt - request.startedAt, true);
  } else {
    if (typeof request.completed !== 'boolean' || request.interruptions !== undefined && !Array.isArray(request.interruptions)) throw new RestRuleError('Estado do descanso longo inválido.');
    for (const interruption of request.interruptions ?? []) {
      validateInterruption(interruption, request.endedAt - request.startedAt, false);
      if (interruption.hitDiceToSpend !== undefined) validateHitDieChoices(interruption.hitDiceToSpend);
    }
  }
}

function validateInterruption(interruption: RestInterruption, elapsed: number, short: boolean): void {
  if (!interruption || !Number.isSafeInteger(interruption.minuteOffset) || interruption.minuteOffset < 0 || interruption.minuteOffset > elapsed
    || !['initiative', 'leveled-spell', 'damage', 'physical-exertion'].includes(interruption.kind) || !validSource(interruption.source)) {
    throw new RestRuleError('Interrupção de descanso inválida.');
  }
  if (interruption.kind === 'damage' && (!Number.isSafeInteger(interruption.damageAmount) || interruption.damageAmount! < 1)) throw new RestRuleError('Interrupção por dano exige uma quantidade positiva de dano.');
  if (interruption.kind !== 'damage' && interruption.damageAmount !== undefined) throw new RestRuleError('Dano só pode ser informado em uma interrupção por dano.');
  if (short && interruption.kind === 'physical-exertion') throw new RestRuleError('Atividade física não atende aos requisitos de descanso curto.');
}

function validateHitDieChoices(choices: readonly SrdClassId[]): void {
  if (!Array.isArray(choices)) throw new RestRuleError('Escolhas de dados de vida inválidas.');
  for (const classId of choices) hitDieForClass(classId);
}
function validTime(value: number): boolean { return Number.isSafeInteger(value) && value >= 0; }
function validId(value: unknown): value is string { return typeof value === 'string' && !!value.trim(); }
function validSource(source: RestSource): boolean { return !!source && validId(source.id) && validId(source.name); }
function uniqueSources(items: RestSource[]): RestSource[] { return [...new Map(items.map((item) => [item.id, { ...item }])).values()]; }
function cloneHitPoints(track: HitPointTrack): HitPointTrack { return { ...track, levels: track.levels.map((level) => ({ ...level })), hitDiceAllocations: track.hitDiceAllocations.map((entry) => ({ ...entry })) }; }
function cloneAbilities(abilities: AbilityScoreSet): AbilityScoreSet {
  return Object.fromEntries(ABILITY_NAMES.map((ability) => [ability, { base: abilities[ability].base, modifications: abilities[ability].modifications.map((item) => ({ ...item })) }])) as AbilityScoreSet;
}
function cloneConditions(conditions: ConditionState): ConditionState {
  return { creatureId: conditions.creatureId, applications: conditions.applications.map((item) => ({ ...item, source: { ...item.source }, duration: { ...item.duration } })), immunities: conditions.immunities.map((item) => ({ ...item, source: { ...item.source }, duration: { ...item.duration } })) };
}
function cloneResource(resource: RecoverableResource): RecoverableResource { return { ...resource, source: { ...resource.source }, recovery: { ...resource.recovery, source: { ...resource.recovery.source } } }; }
function cloneRestState(state: RestState): RestState {
  return { hitPoints: cloneHitPoints(state.hitPoints), abilities: cloneAbilities(state.abilities), conditions: cloneConditions(state.conditions),
    resources: state.resources.map(cloneResource), abilityReductions: state.abilityReductions.map((item) => ({ ...item, source: { ...item.source } })),
    hitPointMaximumReductions: state.hitPointMaximumReductions.map((item) => ({ ...item, source: { ...item.source } })),
    lastLongRestCompletedAt: state.lastLongRestCompletedAt, appliedRestIds: [...state.appliedRestIds] };
}
