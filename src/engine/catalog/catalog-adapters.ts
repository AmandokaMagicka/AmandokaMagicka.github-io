import { AbilityName, ABILITY_NAMES } from '../rules/abilities';
import { CLASS_HIT_DICE, hitDieForClass, SrdClassId } from '../rules/hit-points-armor';
import { SKILL_NAMES, SkillName } from '../rules/proficiencies';
import { CatalogRecord } from './catalog-types';

export interface EngineSkillReference {
  id: SkillName;
  ability: AbilityName;
}

/** Bridges the localized SRD catalog keys to the existing skill engine identifiers. */
export function toEngineSkillReference(record: CatalogRecord): EngineSkillReference {
  if (record.category !== 'skills') throw new Error('O registro não é uma perícia.');
  const skill = camelCase(record.name) as SkillName;
  const ability = record.mechanics['ability'];
  if (!(SKILL_NAMES as readonly string[]).includes(skill) || !(ABILITY_NAMES as readonly string[]).includes(ability as string)) {
    throw new Error(`Perícia incompatível com o motor de regras: ${record.id}.`);
  }
  return { id: skill, ability: ability as AbilityName };
}

/** Returns the already-supported class identifier and Hit Die without recalculating HP rules. */
export function toEngineClassReference(record: CatalogRecord): { id: SrdClassId; hitDie: number } {
  if (record.category !== 'classes') throw new Error('O registro não é uma classe.');
  const id = record.id.slice('classes.'.length) as SrdClassId;
  if (!(id in CLASS_HIT_DICE)) throw new Error(`Classe incompatível com o motor de pontos de vida: ${record.id}.`);
  return { id, hitDie: hitDieForClass(id) };
}

function camelCase(value: string): string {
  return value.split(/[^a-zA-Z0-9]+/).filter(Boolean).map((part, index) =>
    index === 0 ? part.toLowerCase() : part[0].toUpperCase() + part.slice(1).toLowerCase(),
  ).join('');
}
