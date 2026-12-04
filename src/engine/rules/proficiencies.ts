import { AbilityName, AbilityScoreSet, calculateAbilityModifier, effectiveAbilityScore } from './abilities';

export const SKILL_NAMES = [
  'acrobatics', 'animalHandling', 'arcana', 'athletics', 'deception', 'history',
  'insight', 'intimidation', 'investigation', 'medicine', 'nature', 'perception',
  'performance', 'persuasion', 'religion', 'sleightOfHand', 'stealth', 'survival',
] as const;
export type SkillName = typeof SKILL_NAMES[number];
export type ArmorTrainingCategory = 'light' | 'medium' | 'heavy' | 'shields';
export type ProficiencyRank = 'half' | 'proficient' | 'expertise';

export const SKILL_ABILITIES: Readonly<Record<SkillName, AbilityName>> = {
  acrobatics: 'dexterity', animalHandling: 'wisdom', arcana: 'intelligence', athletics: 'strength',
  deception: 'charisma', history: 'intelligence', insight: 'wisdom', intimidation: 'charisma',
  investigation: 'intelligence', medicine: 'wisdom', nature: 'intelligence', perception: 'wisdom',
  performance: 'charisma', persuasion: 'charisma', religion: 'intelligence', sleightOfHand: 'dexterity',
  stealth: 'dexterity', survival: 'wisdom',
};

export interface ProficiencySource { id: string; name: string }
interface GrantBase { id: string; source: ProficiencySource }
export type ProficiencyGrant =
  | (GrantBase & { kind: 'skill'; target: SkillName; rank: ProficiencyRank })
  | (GrantBase & { kind: 'ability-check'; target: 'any'; rank: 'half' })
  | (GrantBase & { kind: 'saving-throw'; target: AbilityName; rank: 'proficient' })
  | (GrantBase & { kind: 'weapon' | 'tool'; target: string; rank: 'proficient' })
  | (GrantBase & { kind: 'armor-training'; target: ArmorTrainingCategory; rank: 'trained' });

export class ProficiencyRuleError extends Error {
  constructor(message: string) { super(message); this.name = 'ProficiencyRuleError'; }
}

export interface SkillCheckModifier {
  ability: AbilityName;
  skill: SkillName;
  abilityModifier: number;
  proficiencyModifier: number;
  total: number;
  advantage: boolean;
  tool?: string;
  sourceIds: string[];
}

/** Character proficiency bonus per the 2024 SRD advancement table. */
export function characterProficiencyBonus(level: number): number {
  if (!Number.isInteger(level) || level < 1 || level > 20) throw new ProficiencyRuleError('Nível deve ser inteiro entre 1 e 20.');
  return 2 + Math.floor((level - 1) / 4);
}

/** Monster proficiency bonus per the SRD challenge-rating table. Accepts fractional CR notation. */
export function monsterProficiencyBonus(cr: number | '1/8' | '1/4' | '1/2'): number {
  const numericCr = typeof cr === 'string' ? ({ '1/8': 0.125, '1/4': 0.25, '1/2': 0.5 } as const)[cr] : cr;
  if (typeof numericCr !== 'number' || !Number.isFinite(numericCr) || numericCr < 0 || numericCr > 30
    || (numericCr > 0 && numericCr < 1 && ![0.125, 0.25, 0.5].includes(numericCr))
    || (numericCr >= 1 && !Number.isInteger(numericCr))) {
    throw new ProficiencyRuleError('CR inválido; use 0, 1/8, 1/4, 1/2 ou um inteiro de 1 a 30.');
  }
  return numericCr <= 4 ? 2 : Math.ceil(numericCr / 4) + 1;
}

/** Adds a grant while keeping IDs unique; repeated equivalent source grants are idempotent. */
export function addProficiencyGrant(grants: readonly ProficiencyGrant[], grant: ProficiencyGrant): ProficiencyGrant[] {
  validateGrants(grants);
  validateGrant(grant);
  if (grants.some((item) => item.id === grant.id)) throw new ProficiencyRuleError('ID de concessão já utilizado.');
  if (grant.kind === 'skill' && grant.rank === 'expertise'
    && !grants.some((item) => item.kind === 'skill' && item.target === grant.target && item.rank !== 'half')) {
    throw new ProficiencyRuleError('Expertise exige proficiência na perícia.');
  }
  if (grants.some((item) => sameGrant(item, grant))) return [...grants];
  if (grant.kind === 'skill' && grant.rank === 'expertise'
    && grants.some((item) => item.kind === 'skill' && item.target === grant.target && item.rank === 'expertise')) {
    throw new ProficiencyRuleError('Expertise não pode ser concedida mais de uma vez para a mesma perícia.');
  }
  return [...grants, cloneGrant(grant)];
}

/** Calculates a skill check modifier. An alternate ability can be supplied by the calling rule. */
export function calculateSkillModifier(
  scores: AbilityScoreSet,
  skill: SkillName,
  proficiencyBonus: number,
  grants: readonly ProficiencyGrant[],
  options: { ability?: AbilityName; tool?: string } = {},
): SkillCheckModifier {
  validateGrants(grants);
  validateBonus(proficiencyBonus);
  if (!SKILL_NAMES.includes(skill)) throw new ProficiencyRuleError('Perícia inválida.');
  const ability = options.ability ?? SKILL_ABILITIES[skill];
  if (!['strength', 'dexterity', 'constitution', 'intelligence', 'wisdom', 'charisma'].includes(ability)) {
    throw new ProficiencyRuleError('Atributo associado à perícia inválido.');
  }
  const skillGrants = grants.filter((g): g is Extract<ProficiencyGrant, {kind:'skill'}> => g.kind === 'skill' && g.target === skill);
  const toolGrants = options.tool ? grants.filter((g) => g.kind === 'tool' && normalize(g.target) === normalize(options.tool!)) : [];
  const skillExpertise = skillGrants.some((g) => g.rank === 'expertise');
  const skillProficient = skillGrants.some((g) => g.rank === 'proficient' || g.rank === 'expertise');
  const skillHalf = skillGrants.some((g) => g.rank === 'half');
  const isToolProficient = toolGrants.length > 0;
  const otherHalf = grants.some((g) => g.kind === 'ability-check' && g.rank === 'half');
  const proficiencyModifier = skillExpertise ? proficiencyBonus * 2
    : skillProficient || isToolProficient ? proficiencyBonus
      : skillHalf || otherHalf ? Math.floor(proficiencyBonus / 2) : 0;
  const abilityModifier = calculateAbilityModifier(effectiveAbilityScore(scores[ability]));
  const contributors = skillExpertise
    ? [...skillGrants.filter((g) => g.rank !== 'half'), ...toolGrants]
    : skillProficient
      ? [...skillGrants.filter((g) => g.rank !== 'half'), ...toolGrants]
      : isToolProficient
        ? toolGrants
        : skillHalf
          ? skillGrants.filter((g) => g.rank === 'half')
          : otherHalf ? grants.filter((g) => g.kind === 'ability-check' && g.rank === 'half') : [];
  return {
    ability, skill, abilityModifier, proficiencyModifier, total: abilityModifier + proficiencyModifier,
    advantage: skillProficient && isToolProficient, ...(options.tool ? { tool: options.tool } : {}),
    sourceIds: [...new Set(contributors.map((g) => g.source.id))],
  };
}

/** Derives a saving-throw modifier from F03-A ability scores and F03-B grants. */
export function calculateSavingThrowModifier(
  scores: AbilityScoreSet,
  ability: AbilityName,
  proficiencyBonus: number,
  grants: readonly ProficiencyGrant[],
): { ability: AbilityName; abilityModifier: number; proficiencyModifier: number; total: number; proficient: boolean; sourceIds: string[] } {
  validateGrants(grants);
  validateBonus(proficiencyBonus);
  if (!['strength', 'dexterity', 'constitution', 'intelligence', 'wisdom', 'charisma'].includes(ability)) {
    throw new ProficiencyRuleError('Atributo da salvaguarda inválido.');
  }
  const abilityModifier = calculateAbilityModifier(effectiveAbilityScore(scores[ability]));
  const sources = grants.filter((grant) => grant.kind === 'saving-throw' && grant.target === ability);
  const proficiencyModifier = sources.length > 0 ? proficiencyBonus : 0;
  return { ability, abilityModifier, proficiencyModifier, total: abilityModifier + proficiencyModifier,
    proficient: sources.length > 0, sourceIds: sources.map((grant) => grant.source.id) };
}

export function calculatePassivePerception(
  scores: AbilityScoreSet,
  proficiencyBonus: number,
  grants: readonly ProficiencyGrant[],
  mode: 'normal' | 'advantage' | 'disadvantage' = 'normal',
): number {
  if (!['normal', 'advantage', 'disadvantage'].includes(mode)) throw new ProficiencyRuleError('Modo de Percepção passiva inválido.');
  const adjustment = mode === 'advantage' ? 5 : mode === 'disadvantage' ? -5 : 0;
  return 10 + calculateSkillModifier(scores, 'perception', proficiencyBonus, grants).total + adjustment;
}

export function hasSavingThrowProficiency(grants: readonly ProficiencyGrant[], ability: AbilityName): boolean {
  validateGrants(grants);
  return grants.some((g) => g.kind === 'saving-throw' && g.target === ability);
}
/** Validates externally supplied proficiency state before another rule engine consumes it. */
export function validateProficiencyGrants(grants: readonly ProficiencyGrant[]): void {
  validateGrants(grants);
}
/** Returns feature-granted half proficiency for an ability check with no other PB application. */
export function calculateAbilityCheckHalfProficiency(
  proficiencyBonus: number,
  grants: readonly ProficiencyGrant[],
): { modifier: number; sourceIds: string[] } {
  validateBonus(proficiencyBonus);
  validateGrants(grants);
  const halfGrants = grants.filter((grant) => grant.kind === 'ability-check' && grant.rank === 'half');
  return { modifier: halfGrants.length > 0 ? Math.floor(proficiencyBonus / 2) : 0, sourceIds: halfGrants.map((grant) => grant.source.id) };
}
export function hasWeaponProficiency(grants: readonly ProficiencyGrant[], weapon: string): boolean {
  return hasNamedGrant(grants, 'weapon', weapon);
}
export function hasToolProficiency(grants: readonly ProficiencyGrant[], tool: string): boolean {
  return hasNamedGrant(grants, 'tool', tool);
}
export function hasArmorTraining(grants: readonly ProficiencyGrant[], category: ArmorTrainingCategory): boolean {
  validateGrants(grants);
  return grants.some((g) => g.kind === 'armor-training' && g.target === category);
}

function hasNamedGrant(grants: readonly ProficiencyGrant[], kind: 'weapon' | 'tool', target: string): boolean {
  validateGrants(grants);
  const key = normalize(target);
  return grants.some((g) => g.kind === kind && normalize(g.target) === key);
}
function validateBonus(bonus: number): void {
  if (!Number.isInteger(bonus) || bonus < 2 || bonus > 9) throw new ProficiencyRuleError('Bônus de proficiência deve ser inteiro entre 2 e 9.');
}
function validateGrants(grants: readonly ProficiencyGrant[]): void {
  if (!Array.isArray(grants)) throw new ProficiencyRuleError('Concessões devem ser uma lista.');
  const ids = new Set<string>();
  for (const grant of grants) { validateGrant(grant); if (ids.has(grant.id)) throw new ProficiencyRuleError('IDs de concessão duplicados.'); ids.add(grant.id); }
  const expertiseSkills = grants.filter((grant): grant is Extract<ProficiencyGrant, { kind: 'skill' }> =>
    grant.kind === 'skill' && grant.rank === 'expertise');
  const expertiseTargets = new Set<SkillName>();
  for (const expertise of expertiseSkills) {
    if (expertiseTargets.has(expertise.target)
      || !grants.some((grant) => grant.kind === 'skill' && grant.target === expertise.target && grant.rank === 'proficient')) {
      throw new ProficiencyRuleError('Expertise exige proficiência na perícia e só pode ser aplicada uma vez.');
    }
    expertiseTargets.add(expertise.target);
  }
}
function validateGrant(grant: ProficiencyGrant): void {
  if (!grant || typeof grant.id !== 'string' || !grant.id.trim() || !grant.source || typeof grant.source.id !== 'string'
    || !grant.source.id.trim() || typeof grant.source.name !== 'string' || !grant.source.name.trim() || typeof grant.target !== 'string') {
    throw new ProficiencyRuleError('Concessão ou fonte inválida.');
  }
  const valid = grant.kind === 'skill' ? SKILL_NAMES.includes(grant.target as SkillName) && ['half','proficient','expertise'].includes(grant.rank)
    : grant.kind === 'ability-check' ? grant.target === 'any' && grant.rank === 'half'
      : grant.kind === 'saving-throw' ? ['strength','dexterity','constitution','intelligence','wisdom','charisma'].includes(grant.target) && grant.rank === 'proficient'
        : grant.kind === 'armor-training' ? ['light','medium','heavy','shields'].includes(grant.target) && grant.rank === 'trained'
          : ['weapon','tool'].includes(grant.kind) && grant.target.trim().length > 0 && grant.rank === 'proficient';
  if (!valid) throw new ProficiencyRuleError('Tipo, alvo ou graduação de proficiência inválidos.');
}
function sameGrant(left: ProficiencyGrant, right: ProficiencyGrant): boolean {
  return left.kind === right.kind && left.target === right.target && left.rank === right.rank && left.source.id === right.source.id;
}
function cloneGrant(grant: ProficiencyGrant): ProficiencyGrant { return { ...grant, source: { ...grant.source } }; }
function normalize(value: string): string { return value.trim().toLocaleLowerCase(); }
