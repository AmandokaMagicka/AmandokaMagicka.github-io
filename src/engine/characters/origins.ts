import { AbilityName, AbilityScoreSet, BackgroundAbilityIncrease, calculateAbilityModifier, effectiveAbilityScore } from '../rules/abilities';
import { recalculateHitPointsForConstitution } from '../rules/hit-points-armor';
import { addProficiencyGrant, ProficiencyGrant, SkillName, SKILL_NAMES, validateProficiencyGrants } from '../rules/proficiencies';
import { CatalogRecord } from '../catalog/catalog-types';
import type { CharacterCatalogIndex, CharacterCatalogReference, CharacterRecord } from './character';

export type FeatCategory = 'Origin' | 'General' | 'Fighting Style' | 'Epic Boon';
export type LanguageCategory = 'standard' | 'rare';
export interface CharacterBenefitSource { id: string; name: string }
export interface CharacterOriginReference extends CharacterCatalogReference {
  sources?: CharacterBenefitSource[];
  /** Choice metadata required by repeatable Magic Initiate; spell selection remains F04-G. */
  choices?: { spellList?: 'Cleric' | 'Druid' | 'Wizard' };
}
export interface BackgroundGrant {
  background: CatalogRecord;
  abilityScores: readonly [AbilityName, AbilityName, AbilityName];
  abilityIncreaseOptions: BackgroundAbilityIncrease[];
  skills: readonly SkillName[];
  toolChoices: readonly { id: string; name: string }[];
  originFeat: CharacterOriginReference;
  equipmentOptions: readonly [{ id: 'A'; items: readonly { item?: CharacterCatalogReference; options?: readonly CharacterCatalogReference[]; quantity: number; notes?: string }[]; gold: number },
    { id: 'B'; items: readonly []; gold: number }];
  proficiencyGrants: ProficiencyGrant[];
}
export interface FeatValidationContext {
  level?: number;
  abilities?: AbilityScoreSet;
  allowIncomplete?: boolean;
  /** Named class features are explicit inputs until the class-feature engine can derive them. */
  classFeatures?: readonly string[];
}
export interface FeatBenefitDescription { description: string; kind: 'ability-score-increase' | 'proficiency-choice' | 'spell-selection' | 'rule-text'; execution: 'pending' }
export interface OriginLanguageChoice {
  reference: CharacterCatalogReference;
  sources: CharacterBenefitSource[];
  initialChoice?: boolean;
}

const abilityByLabel: Readonly<Record<string, AbilityName>> = {
  Strength: 'strength', Dexterity: 'dexterity', Constitution: 'constitution',
  Intelligence: 'intelligence', Wisdom: 'wisdom', Charisma: 'charisma',
};
const skillByLabel: Readonly<Record<string, SkillName>> = {
  'Acrobatics': 'acrobatics', 'Animal Handling': 'animalHandling', Arcana: 'arcana', Athletics: 'athletics',
  Deception: 'deception', History: 'history', Insight: 'insight', Intimidation: 'intimidation',
  Investigation: 'investigation', Medicine: 'medicine', Nature: 'nature', Perception: 'perception',
  Performance: 'performance', Persuasion: 'persuasion', Religion: 'religion',
  'Sleight of Hand': 'sleightOfHand', Stealth: 'stealth', Survival: 'survival',
};

export class CharacterOriginError extends Error {
  constructor(message: string, readonly code: 'invalid-choice' | 'missing-reference' | 'prerequisite' | 'duplicate' | 'incomplete') {
    super(message); this.name = 'CharacterOriginError';
  }
}

export function getBackgroundOptions(index: CharacterCatalogIndex): readonly CatalogRecord[] {
  return index.catalogs.get('backgrounds')?.records ?? [];
}

/** Projects the SRD background record into F03-A/F03-B contracts; catalog text remains the source. */
export function getBackgroundGrant(backgroundId: string, index: CharacterCatalogIndex, selectedToolId?: string): BackgroundGrant {
  const record = getBackgroundOptions(index).find((item) => item.id === backgroundId);
  if (!record) throw new CharacterOriginError(`Antecedente inexistente: ${backgroundId}.`, 'missing-reference');
  const benefits = record.mechanics['benefits'];
  if (!Array.isArray(benefits)) throw new CharacterOriginError(`Antecedente sem benefícios estruturados: ${backgroundId}.`, 'invalid-choice');
  const benefit = (type: string): string => {
    const entry = benefits.find((item) => isRecord(item) && item['type'] === type);
    return isRecord(entry) && typeof entry['desc'] === 'string' ? entry['desc'] : '';
  };
  const abilityLabels = benefit('ability_score').split(',').map((item) => item.trim());
  const abilities = abilityLabels.map((item) => abilityByLabel[item]);
  const skillLabels = benefit('skill_proficiency').split(/\s+and\s+/).map((item) => item.trim());
  const skills = skillLabels.map((item) => skillByLabel[item]);
  const featName = benefit('feat');
  const equipment = benefit('equipment');
  const creation = record.mechanics['creation'];
  if (!isRecord(creation) || !isRecord(creation['feat']) || !Array.isArray(creation['abilityScores'])
    || !Array.isArray(creation['skills']) || !Array.isArray(creation['tools']) || !Array.isArray(creation['equipmentOptions'])) {
    throw new CharacterOriginError(`Antecedente sem metadados de criação F04-C: ${backgroundId}.`, 'invalid-choice');
  }
  const featRecord = index.catalogs.get('feats')?.records.find((feat) => feat.id === (creation['feat'] as Record<string, unknown>)['id']);
  const packageOptions = creation['equipmentOptions'];
  const featSpellList = featName.match(/\((Cleric|Druid|Wizard)\)/)?.[1];
  const creationFeatChoices = (creation['feat'] as Record<string, unknown>)['choices'];
  const creationSpellList = isRecord(creationFeatChoices) ? creationFeatChoices['spellList'] : undefined;
  if (abilities.length !== 3 || abilities.some((item) => !item) || new Set(abilities).size !== 3
    || skills.length !== 2 || skills.some((item) => !item || !SKILL_NAMES.includes(item))
    || !featRecord || featRecord.mechanics['type'] !== 'Origin' || !equipment.includes('(A)') || !equipment.includes('(B)')
    || JSON.stringify(creation['abilityScores']) !== JSON.stringify(abilities)
    || JSON.stringify(creation['skills']) !== JSON.stringify(skills) || packageOptions.length !== 2
    || featName.includes('Magic Initiate') && featSpellList !== creationSpellList
    || !featName.startsWith(featRecord?.name ?? '\0')
    || !creation['tools'].every((item) => isCatalogReference(item, 'tools', index))) {
    throw new CharacterOriginError(`Benefícios do antecedente não correspondem ao esquema F04-C: ${backgroundId}.`, 'invalid-choice');
  }
  const source = { id: `background:${record.id}`, name: record.name };
  const toolDesc = benefit('tool_proficiency');
  const tools = creation['tools'].map((item) => index.catalogs.get('tools')?.records.find((tool) => tool.id === (item as Record<string, unknown>)['id']))
    .filter((tool): tool is CatalogRecord => tool !== undefined);
  if (!tools.length || tools.length !== creation['tools'].length || tools.some((item) => !toolDesc.includes('Gaming Set') && !item.name.startsWith(toolDesc))
    || toolDesc.includes('Gaming Set') && tools.some((item) => !item.name.startsWith('Gaming Set,'))) {
    throw new CharacterOriginError(`Ferramenta ausente ou incompatível no catálogo: ${toolDesc}.`, 'missing-reference');
  }
  const proficiencyGrants: ProficiencyGrant[] = skills.map((target) => ({
    id: `${source.id}:skill:${target}`, kind: 'skill', target: target!, rank: 'proficient', source,
  }));
  const selectedTool = tools.length === 1 ? tools[0] : tools.find((tool) => tool.id === selectedToolId);
  if (tools.length > 1 && selectedToolId && !selectedTool) throw new CharacterOriginError(`Ferramenta inválida: ${selectedToolId}.`, 'missing-reference');
  if (selectedTool) proficiencyGrants.push({
    id: `${source.id}:tool:${selectedTool.id}`, kind: 'tool', target: selectedTool.name, rank: 'proficient', source,
  });
  validateProficiencyGrants(proficiencyGrants);
  const abilityScores = abilities as [AbilityName, AbilityName, AbilityName];
  const equipmentOptions = parseEquipmentOptions(packageOptions, index);
  const describedGold = [...equipment.matchAll(/(\d+)\s+GP/gi)].map((match) => Number(match[1]));
  if (JSON.stringify(describedGold) !== JSON.stringify(equipmentOptions.map((option) => option.gold))) {
    throw new CharacterOriginError(`Valores de ouro do pacote divergem do texto-fonte: ${backgroundId}.`, 'invalid-choice');
  }
  return {
    background: record, abilityScores, abilityIncreaseOptions: getBackgroundAbilityIncreaseOptions(abilityScores),
    skills: skills as SkillName[], toolChoices: tools, originFeat: { id: featRecord.id, category: 'feats',
      ...(isRecord((creation['feat'] as Record<string, unknown>)['choices']) ? { choices: (creation['feat'] as Record<string, unknown>)['choices'] as CharacterOriginReference['choices'] } : {}) }, proficiencyGrants,
    equipmentOptions,
  };
}

export function getBackgroundAbilityIncreaseOptions(allowed: readonly [AbilityName, AbilityName, AbilityName]): BackgroundAbilityIncrease[] {
  validateAbilitySet(allowed);
  const options: BackgroundAbilityIncrease[] = [];
  for (const increaseByTwo of allowed) for (const increaseByOne of allowed) {
    if (increaseByTwo !== increaseByOne) options.push({ kind: 'two', increaseByTwo, increaseByOne });
  }
  options.push({ kind: 'three', abilities: [...allowed] as [AbilityName, AbilityName, AbilityName] });
  return options;
}

/** Filters legal background increases without applying them; F04-D owns final attribute distribution. */
export function getLegalBackgroundAbilityIncreaseOptions(
  allowed: readonly [AbilityName, AbilityName, AbilityName], scores: AbilityScoreSet,
): BackgroundAbilityIncrease[] {
  return getBackgroundAbilityIncreaseOptions(allowed).filter((choice) => {
    const increases = choice.kind === 'two'
      ? [[choice.increaseByTwo, 2], [choice.increaseByOne, 1]] as const
      : choice.abilities.map((ability) => [ability, 1] as const);
    return increases.every(([ability, amount]) => effectiveAbilityScore(scores[ability]) + amount <= 20);
  });
}

/** Replaces only antecedent-sourced grants, preserving other sources and non-background selections. */
export function replaceCharacterBackground(character: CharacterRecord, backgroundId: string, index: CharacterCatalogIndex, selectedToolId?: string): CharacterRecord {
  const grant = getBackgroundGrant(backgroundId, index, selectedToolId);
  const oldSourceId = character.background?.id ? `background:${character.background.id}` : null;
  const proficiencies = character.proficiencies.filter((entry) => !oldSourceId || entry.source.id !== oldSourceId);
  for (const item of grant.proficiencyGrants) proficiencies.push(item);
  validateProficiencyGrants(proficiencies);
  const feats = character.feats.flatMap((feat) => {
    if (feat.category !== 'feats' || !('sources' in feat) || !Array.isArray(feat.sources)) return [feat];
    const sources = feat.sources.filter((source) => source.id !== oldSourceId);
    return sources.length ? [{ ...feat, sources }] : [];
  });
  const existing = feats.find((feat) => feat.id === grant.originFeat.id
    && feat.choices?.spellList === grant.originFeat.choices?.spellList);
  const hasDistinctSpellList = grant.originFeat.id === 'feats.magic-initiate'
    && feats.some((feat) => feat.id === grant.originFeat.id && feat.choices?.spellList !== grant.originFeat.choices?.spellList);
  if (existing && !hasDistinctSpellList) {
    const sources = [...(existing.sources ?? [])];
    if (!sources.some((source) => source.id === `background:${backgroundId}`)) sources.push({ id: `background:${backgroundId}`, name: grant.background.name });
    existing.sources = sources;
  } else feats.push({ ...grant.originFeat, sources: [{ id: `background:${backgroundId}`, name: grant.background.name }] });
  const abilities = character.abilities ? Object.fromEntries(Object.entries(character.abilities).map(([ability, state]) => [ability, {
    base: state.base, modifications: state.modifications.filter((modification) => modification.source !== 'background').map((item) => ({ ...item })),
  }])) as AbilityScoreSet : undefined;
  const { backgroundAbilityIncrease: _oldIncrease, ...withoutOldIncrease } = character;
  let hitPoints = character.hitPoints;
  if (abilities && hitPoints) {
    const wasAtMaximum = hitPoints.current === hitPoints.maximum;
    const constitutionModifier = calculateAbilityModifier(effectiveAbilityScore(abilities.constitution));
    const recalculated = recalculateHitPointsForConstitution(hitPoints, constitutionModifier).track;
    hitPoints = { ...recalculated, current: character.status === 'draft' && wasAtMaximum ? recalculated.maximum : recalculated.current };
  }
  return { ...withoutOldIncrease, background: { id: backgroundId, category: 'backgrounds' }, proficiencies, feats,
    ...(abilities ? { abilities } : {}), ...(hitPoints ? { hitPoints } : {}) };
}

export function getFeatCategory(feat: CatalogRecord): FeatCategory {
  const category = feat.mechanics['type'];
  if (category !== 'Origin' && category !== 'General' && category !== 'Fighting Style' && category !== 'Epic Boon') {
    throw new CharacterOriginError(`Categoria de talento inválida: ${feat.id}.`, 'invalid-choice');
  }
  return category;
}

export function getFeatOptions(index: CharacterCatalogIndex): readonly CatalogRecord[] { return index.catalogs.get('feats')?.records ?? []; }

/** Keeps feat effects explicit for later engines without claiming textual benefits are executed. */
export function getFeatBenefits(feat: CatalogRecord): FeatBenefitDescription[] {
  const benefits = feat.mechanics['benefits'];
  if (!Array.isArray(benefits)) throw new CharacterOriginError(`Benefícios inválidos: ${feat.id}.`, 'invalid-choice');
  return benefits.flatMap((benefit) => {
    if (!isRecord(benefit) || typeof benefit['desc'] !== 'string' || !benefit['desc'].trim()) return [];
    const description = benefit['desc'];
    const kind: FeatBenefitDescription['kind'] = /ability score|attribute/i.test(description) && /increase/i.test(description)
      ? 'ability-score-increase'
      : feat.id === 'feats.skilled' ? 'proficiency-choice'
        : feat.id === 'feats.magic-initiate' ? 'spell-selection' : 'rule-text';
    return [{ description, kind, execution: 'pending' as const }];
  });
}

export function isFeatRepeatable(feat: CatalogRecord): boolean {
  const benefits = feat.mechanics['benefits'];
  if (!Array.isArray(benefits)) return false;
  return benefits.some((benefit) => isRecord(benefit) && typeof benefit['desc'] === 'string'
    && /can take this feat more than once/i.test(benefit['desc']));
}

export function validateFeatSelection(
  featRefs: readonly CharacterOriginReference[], index: CharacterCatalogIndex, context: FeatValidationContext,
): void {
  if (!Array.isArray(featRefs)) throw new CharacterOriginError('Seleções de talentos inválidas.', 'invalid-choice');
  if (!isRecord(context) || context['allowIncomplete'] !== undefined && typeof context['allowIncomplete'] !== 'boolean'
    || context['level'] !== undefined && (!Number.isInteger(context['level']) || (context['level'] as number) < 1 || (context['level'] as number) > 20)
    || context['level'] === undefined && context['allowIncomplete'] !== true
    || context['classFeatures'] !== undefined && (!Array.isArray(context['classFeatures']) || !context['classFeatures'].every((feature) => typeof feature === 'string'))) {
    throw new CharacterOriginError('Contexto ou nível do personagem inválido.', 'invalid-choice');
  }
  const all = index.catalogs.get('feats')?.records ?? [];
  const counts = new Map<string, number>();
  const spellLists = new Map<string, Set<string>>();
  for (const ref of featRefs) {
    if (!isRecord(ref) || typeof ref['id'] !== 'string' || typeof ref['category'] !== 'string') {
      throw new CharacterOriginError('Referência de talento inválida.', 'invalid-choice');
    }
    const selection = ref as unknown as CharacterOriginReference;
    const feat = all.find((item) => item.id === selection.id);
    if (selection.category !== 'feats' || !feat) throw new CharacterOriginError(`Talento inexistente: ${selection.id}.`, 'missing-reference');
    const category = getFeatCategory(feat);
    const count = (counts.get(feat.id) ?? 0) + 1;
    counts.set(feat.id, count);
    if (count > 1 && !isFeatRepeatable(feat)) throw new CharacterOriginError(`Talento não repetível duplicado: ${feat.name}.`, 'duplicate');
    if (feat.mechanics['has_prerequisite'] === true) {
      const prerequisite = meetsFeatPrerequisite(feat, context as FeatValidationContext);
      if (prerequisite === false || prerequisite === undefined && (context as FeatValidationContext).allowIncomplete !== true) {
        throw new CharacterOriginError(`Pré-requisito não atendido para ${feat.name}: ${String(feat.mechanics['prerequisite'])}.`, 'prerequisite');
      }
    }
    if (category === 'Origin' && count > 1 && feat.id !== 'feats.magic-initiate' && feat.id !== 'feats.skilled') {
      throw new CharacterOriginError(`Talento de origem não repetível duplicado: ${feat.name}.`, 'duplicate');
    }
    if (feat.id === 'feats.magic-initiate') {
      const list = selection.choices?.spellList;
      if (!list || !['Cleric', 'Druid', 'Wizard'].includes(list)) throw new CharacterOriginError('Magic Initiate exige lista de magia válida.', 'incomplete');
      const selected = spellLists.get(feat.id) ?? new Set<string>();
      if (selected.has(list)) throw new CharacterOriginError('Magic Initiate repetido exige uma lista de magia diferente.', 'duplicate');
      selected.add(list); spellLists.set(feat.id, selected);
    }
  }
}

/** Resolves class feature prerequisites from catalog progression without granting their benefits. */
export function getAvailableClassFeatureNames(
  classProgression: CharacterRecord['classProgression'], index: CharacterCatalogIndex,
): string[] {
  if (!Array.isArray(classProgression)) throw new CharacterOriginError('Progressão por classe inválida.', 'invalid-choice');
  const names = new Set<string>();
  for (const progress of classProgression) {
    const classRecord = index.catalogs.get('classes')?.records.find((record) => record.id === progress.classId);
    const features = classRecord?.mechanics['features'];
    if (!Array.isArray(features)) continue;
    for (const feature of features) {
      if (!isRecord(feature) || typeof feature['name'] !== 'string' || !Array.isArray(feature['gained_at'])) continue;
      if (feature['gained_at'].some((entry) => isRecord(entry) && Number.isInteger(entry['level']) && (entry['level'] as number) <= progress.levels)) {
        names.add(feature['name']);
      }
    }
  }
  return [...names];
}

function meetsFeatPrerequisite(feat: CatalogRecord, context: FeatValidationContext): boolean | undefined {
  const text = typeof feat.mechanics['prerequisite'] === 'string' ? feat.mechanics['prerequisite'] : '';
  if (!text.trim()) return false;
  let remaining = text;
  const level = text.match(/Level\s+(\d+)\+/i);
  if (level) {
    if (context.level === undefined) return undefined;
    if (context.level < Number(level[1])) return false;
    remaining = remaining.replace(level[0], '');
  }
  const ability = text.match(/(Strength or Dexterity|Strength|Dexterity)\s+(\d+)\+/i);
  if (ability) {
    if (!context.abilities) return undefined;
    const required = Number(ability[2]);
    const names = ability[1] === 'Strength or Dexterity' ? ['strength', 'dexterity'] as const : [abilityByLabel[ability[1]]!];
    if (!names.some((name) => effectiveAbilityScore(context.abilities![name]) >= required)) return false;
    remaining = remaining.replace(ability[0], '');
  }
  for (const [pattern, required] of [[/Fighting Style Feature/i, 'fighting style'], [/Spellcasting Feature/i, 'spellcasting']] as const) {
    const match = remaining.match(pattern);
    if (match) {
      if (!context.classFeatures) return undefined;
      if (!context.classFeatures.some((item) => item.trim().toLowerCase() === required)) return false;
      remaining = remaining.replace(match[0], '');
    }
  }
  // Fail closed if future catalog data introduces an unimplemented prerequisite form.
  return remaining.replace(/[\s,+]/g, '') === '';
}

export function getLanguageOptions(index: CharacterCatalogIndex, category?: LanguageCategory): readonly CatalogRecord[] {
  return (index.catalogs.get('languages')?.records ?? []).filter((record) => category === undefined || record.mechanics['languageCategory'] === category);
}

/** SRD origin language choices are Common plus exactly two distinct Standard Languages. */
export function selectInitialLanguages(languageIds: readonly string[], index: CharacterCatalogIndex): OriginLanguageChoice[] {
  if (!Array.isArray(languageIds) || languageIds.length !== 3 || new Set(languageIds).size !== 3) {
    throw new CharacterOriginError('Selecione Comum e dois idiomas padrão distintos.', 'invalid-choice');
  }
  const selected = languageIds.map((id) => index.catalogs.get('languages')?.records.find((item) => item.id === id));
  if (selected.some((record) => !record)) throw new CharacterOriginError('Idioma inexistente no catálogo.', 'missing-reference');
  if (!selected.some((record) => record!.id === 'languages.common')
    || selected.some((record) => record!.mechanics['languageCategory'] !== 'standard')) {
    throw new CharacterOriginError('A seleção inicial exige Comum e dois idiomas padrão.', 'invalid-choice');
  }
  return selected.map((record) => ({ reference: { id: record!.id, category: 'languages' },
    sources: [{ id: 'origin:initial-languages', name: 'Idiomas iniciais' }], initialChoice: true }));
}

/** Merges granted languages by stable ID while retaining every distinct source. */
export function mergeLanguageSources(
  current: readonly OriginLanguageChoice[], languageId: string, source: CharacterBenefitSource, index: CharacterCatalogIndex,
): OriginLanguageChoice[] {
  if (!Array.isArray(current)) throw new CharacterOriginError('Concessões de idioma existentes inválidas.', 'invalid-choice');
  const language = getLanguageOptions(index).find((item) => item.id === languageId);
  if (!language) throw new CharacterOriginError(`Idioma inexistente: ${languageId}.`, 'missing-reference');
  if (!isRecord(source) || typeof source.id !== 'string' || !source.id.trim() || typeof source.name !== 'string' || !source.name.trim()) {
    throw new CharacterOriginError('Fonte de idioma inválida.', 'invalid-choice');
  }
  const copy: OriginLanguageChoice[] = current.map((choice) => ({ ...choice, sources: [...choice.sources] }));
  const existing = copy.find((choice) => choice.reference.id === languageId);
  if (existing) {
    if (!existing.sources.some((item) => item.id === source.id)) existing.sources.push({ ...source });
  } else copy.push({ reference: { id: languageId, category: 'languages' }, sources: [{ ...source }] });
  return copy;
}

export function validateLanguageSelections(selections: readonly OriginLanguageChoice[], index: CharacterCatalogIndex): void {
  if (!Array.isArray(selections)) throw new CharacterOriginError('Idiomas inválidos.', 'invalid-choice');
  const ids = new Set<string>();
  let initialCount = 0;
  let hasCommonInitial = false;
  for (const selection of selections) {
    if (!isRecord(selection) || !isRecord(selection['reference']) || typeof selection['reference']['id'] !== 'string') {
      throw new CharacterOriginError('Referência de idioma inválida.', 'invalid-choice');
    }
    const languageSelection = selection as unknown as OriginLanguageChoice;
    const record = getLanguageOptions(index).find((item) => item.id === languageSelection.reference.id);
    if (!record || languageSelection.reference.category !== 'languages') throw new CharacterOriginError(`Idioma inexistente: ${languageSelection.reference.id}.`, 'missing-reference');
    if (ids.has(record.id)) throw new CharacterOriginError(`Idioma duplicado: ${record.id}.`, 'duplicate');
    ids.add(record.id);
    if (languageSelection.initialChoice) {
      initialCount++;
      hasCommonInitial ||= record.id === 'languages.common';
    }
    const sources = languageSelection.sources as unknown;
    if (!Array.isArray(sources) || sources.length === 0
      || sources.some((source: unknown) => !isRecord(source) || typeof source['id'] !== 'string' || !source['id'].trim()
        || typeof source['name'] !== 'string' || !source['name'].trim())
      || new Set(sources.map((source: unknown) => (source as Record<string, unknown>)['id'])).size !== sources.length) {
      throw new CharacterOriginError(`Fontes inválidas para ${record.name}.`, 'invalid-choice');
    }
    if (languageSelection.initialChoice !== undefined && typeof languageSelection.initialChoice !== 'boolean') throw new CharacterOriginError('Marcador de escolha inicial inválido.', 'invalid-choice');
    if (languageSelection.initialChoice && record.mechanics['languageCategory'] !== 'standard') throw new CharacterOriginError('Idiomas iniciais devem ser padrão.', 'invalid-choice');
  }
  if (initialCount > 0 && (initialCount !== 3 || !hasCommonInitial)) {
    throw new CharacterOriginError('As escolhas iniciais devem conter Comum e dois idiomas padrão.', 'invalid-choice');
  }
}

/** Applies language-source metadata to the existing CharacterRecord reference shape. */
export function withLanguageSelections(character: CharacterRecord, selections: readonly OriginLanguageChoice[]): CharacterRecord {
  const unique = new Map<string, OriginLanguageChoice>();
  for (const selection of selections) {
    const previous = unique.get(selection.reference.id);
    if (!previous) unique.set(selection.reference.id, selection);
    else {
      const sources = [...previous.sources];
      for (const source of selection.sources) if (!sources.some((item) => item.id === source.id)) sources.push(source);
      unique.set(selection.reference.id, { ...previous, sources, initialChoice: previous.initialChoice || selection.initialChoice });
    }
  }
  return { ...character, languages: [...unique.values()].map((item) => ({ ...item.reference,
    ...(item.initialChoice ? { initialChoice: true } : {}), sources: item.sources.map((source) => ({ ...source })) })) };
}

function validateAbilitySet(abilities: readonly AbilityName[]): void {
  if (!Array.isArray(abilities) || abilities.length !== 3 || new Set(abilities).size !== 3
    || abilities.some((ability) => !['strength', 'dexterity', 'constitution', 'intelligence', 'wisdom', 'charisma'].includes(ability))) {
    throw new CharacterOriginError('O antecedente deve oferecer três atributos distintos.', 'invalid-choice');
  }
}
function parseEquipmentOptions(value: unknown[], index: CharacterCatalogIndex): BackgroundGrant['equipmentOptions'] {
  const parsed = value.map((option) => {
    if (!isRecord(option) || !['A', 'B'].includes(option['id'] as string) || !Array.isArray(option['items'])
      || !Number.isSafeInteger(option['gold']) || (option['gold'] as number) < 0) throw new CharacterOriginError('Pacote de equipamento inválido.', 'invalid-choice');
    const items = option['items'].map((entry) => {
      if (!isRecord(entry) || !Number.isSafeInteger(entry['quantity']) || (entry['quantity'] as number) < 1
        || entry['notes'] !== undefined && typeof entry['notes'] !== 'string') throw new CharacterOriginError('Item de pacote inicial inválido.', 'invalid-choice');
      const item = entry['item'];
      const options = entry['options'];
      if ((item === undefined) === (options === undefined)
        || item !== undefined && !isCatalogReference(item, undefined, index)
        || options !== undefined && (!Array.isArray(options) || options.length < 2 || options.some((option) => !isCatalogReference(option, undefined, index)))) {
        throw new CharacterOriginError('Referências do item de pacote inicial inválidas.', 'missing-reference');
      }
      return { ...(isRecord(item) ? { item: { id: item['id'] as string, category: item['category'] as CharacterCatalogReference['category'] } } : {}),
        ...(Array.isArray(options) ? { options: options.map((option) => ({ id: (option as Record<string, unknown>)['id'] as string,
          category: (option as Record<string, unknown>)['category'] as CharacterCatalogReference['category'] })) } : {}),
        quantity: entry['quantity'] as number, ...(typeof entry['notes'] === 'string' ? { notes: entry['notes'] } : {}) };
    });
    return { id: option['id'] as 'A' | 'B', items, gold: option['gold'] as number };
  });
  if (parsed[0]?.id !== 'A' || parsed[1]?.id !== 'B' || parsed[1].items.length !== 0) {
    throw new CharacterOriginError('Opções de equipamento precisam ser pacote A e alternativa de ouro B.', 'invalid-choice');
  }
  return parsed as unknown as BackgroundGrant['equipmentOptions'];
}
function isCatalogReference(value: unknown, category: string | undefined, index: CharacterCatalogIndex): boolean {
  if (!isRecord(value) || typeof value['id'] !== 'string' || typeof value['category'] !== 'string'
    || category !== undefined && value['category'] !== category) return false;
  return index.catalogs.get(value['category'] as CharacterCatalogReference['category'])?.records.some((record) => record.id === value['id']) ?? false;
}
function isRecord(value: unknown): value is Record<string, unknown> { return typeof value === 'object' && value !== null && !Array.isArray(value); }
