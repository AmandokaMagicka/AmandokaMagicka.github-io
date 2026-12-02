import { AbilityName, AbilityScoreSet, effectiveAbilityScore } from '../rules/abilities';
import { toEngineClassReference } from '../catalog/catalog-adapters';
import { CatalogRecord } from '../catalog/catalog-types';
import type { CharacterCatalogIndex, CharacterCatalogReference, ClassProgression } from './character';

export interface ClassSpeciesChoices {
  species?: CharacterCatalogReference;
  classProgression: readonly ClassProgression[];
  abilities?: AbilityScoreSet;
}

export interface ClassSpeciesIssue {
  code: 'invalid-record' | 'incomplete' | 'missing-reference';
  message: string;
}

type AbilityRequirementGroup = readonly AbilityName[];

/** Class requirements for multiclassing from SRD 5.2.1, Character Creation, p. 25. */
export const MULTICLASS_ABILITY_REQUIREMENTS: Readonly<Record<string, readonly AbilityRequirementGroup[]>> = {
  barbarian: [['strength']], bard: [['charisma']], cleric: [['wisdom']], druid: [['wisdom']],
  fighter: [['strength', 'dexterity']], monk: [['dexterity'], ['wisdom']],
  paladin: [['strength'], ['charisma']], ranger: [['dexterity'], ['wisdom']],
  rogue: [['dexterity']], sorcerer: [['charisma']], warlock: [['charisma']], wizard: [['intelligence']],
};

export function getCharacterSpeciesOptions(index: CharacterCatalogIndex): readonly CatalogRecord[] {
  return index.catalogs.get('species')?.records ?? [];
}

/** Limits class choices to classes already supported by the F03 hit-die engine. */
export function getCharacterClassOptions(index: CharacterCatalogIndex): readonly CatalogRecord[] {
  return (index.catalogs.get('classes')?.records ?? []).filter((record) => {
    try { toEngineClassReference(record); return true; } catch { return false; }
  });
}

export function getCharacterSubclassOptions(index: CharacterCatalogIndex, classId: string): readonly CatalogRecord[] {
  if (!getCharacterClassOptions(index).some((record) => record.id === classId)) return [];
  const sourceKey = classSourceKey(classId);
  return (index.catalogs.get('subclasses')?.records ?? []).filter((record) => {
    const parent = record.mechanics['subclass_of'];
    return isRecord(parent) && parent['key'] === sourceKey;
  });
}

/** Checks class/species references and class/subclass rules without granting any features. */
export function validateClassSpeciesChoices(
  choices: ClassSpeciesChoices,
  index: CharacterCatalogIndex,
  requireComplete = false,
): ClassSpeciesIssue | null {
  if (choices.species && (choices.species.category !== 'species'
      || !getCharacterSpeciesOptions(index).some((record) => record.id === choices.species!.id))) {
    return { code: 'missing-reference', message: `Espécie inexistente: ${choices.species.id}.` };
  }

  const classOptions = getCharacterClassOptions(index);
  let totalLevels = 0;
  for (const progress of choices.classProgression) {
    const classRecord = classOptions.find((record) => record.id === progress.classId);
    if (!classRecord) {
      const exists = index.catalogs.get('classes')?.records.some((record) => record.id === progress.classId) ?? false;
      return exists
        ? { code: 'invalid-record', message: `Classe sem suporte de progressão nos motores F03: ${progress.classId}.` }
        : { code: 'missing-reference', message: `Classe inexistente: ${progress.classId}.` };
    }
    totalLevels += progress.levels;
    if (progress.subclassId) {
      const subclassExists = index.catalogs.get('subclasses')?.records.some((record) => record.id === progress.subclassId) ?? false;
      if (!subclassExists) return { code: 'missing-reference', message: `Subclasse inexistente: ${progress.subclassId}.` };
      if (progress.levels < 3) return { code: 'invalid-record', message: 'Uma subclasse só pode ser escolhida a partir do 3º nível naquela classe.' };
      if (!getCharacterSubclassOptions(index, progress.classId).some((record) => record.id === progress.subclassId)) {
        return { code: 'invalid-record', message: `A subclasse ${progress.subclassId} não pertence à classe ${progress.classId}.` };
      }
    } else if (requireComplete && progress.levels >= 3 && getCharacterSubclassOptions(index, progress.classId).length > 0) {
      return { code: 'incomplete', message: `Escolha uma subclasse para ${classRecord.name} no 3º nível.` };
    }
  }

  if (totalLevels > 20) return { code: 'invalid-record', message: 'A soma dos níveis por classe não pode exceder 20.' };
  if (requireComplete && !choices.species) return { code: 'incomplete', message: 'Escolha uma espécie.' };
  if (requireComplete && choices.classProgression.length === 0) return { code: 'incomplete', message: 'Escolha uma classe.' };

  if (requireComplete && choices.classProgression.length > 1) {
    if (!choices.abilities) return { code: 'incomplete', message: 'Defina os atributos antes de validar multiclasse.' };
    for (const progress of choices.classProgression) {
      const record = classOptions.find((item) => item.id === progress.classId)!;
      const requirements = MULTICLASS_ABILITY_REQUIREMENTS[toEngineClassReference(record).id];
      if (!requirements || !requirements.every((group) => group.some((ability) => effectiveAbilityScore(choices.abilities![ability]) >= 13))) {
        return { code: 'incomplete', message: `Os atributos não atendem aos pré-requisitos de multiclasse para ${record.name}.` };
      }
    }
  }
  return null;
}

function classSourceKey(classId: string): string {
  return `srd-2024_${classId.slice('classes.'.length).replaceAll('-', '_')}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
