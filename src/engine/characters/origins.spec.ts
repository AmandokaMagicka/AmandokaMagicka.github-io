import { createAbilityScoreSet } from '../rules/abilities';
import { createCharacterDraft, CharacterCatalogIndex, validateCharacter } from './character';
import { getAvailableClassFeatureNames, getBackgroundGrant, getFeatBenefits, getFeatCategory, getLanguageOptions, getLegalBackgroundAbilityIncreaseOptions,
  isFeatRepeatable, mergeLanguageSources, replaceCharacterBackground, selectInitialLanguages,
  validateFeatSelection, validateLanguageSelections, withLanguageSelections } from './origins';

const record = (category: string, id: string, mechanics: Record<string, unknown> = {}) => ({ id, category: category as never,
  name: names[id] ?? id, mechanics, source: { documentId: 'srd-5.2.1', reference: 'official' }, relationships: [], execution: 'pending' as const });
const names: Record<string, string> = {
  'backgrounds.acolyte': 'Acolyte', 'backgrounds.criminal': 'Criminal', 'backgrounds.sage': 'Sage', 'backgrounds.soldier': 'Soldier',
  'feats.alert': 'Alert', 'feats.magic-initiate': 'Magic Initiate', 'feats.savage-attacker': 'Savage Attacker',
  'feats.skilled': 'Skilled', 'feats.grappler': 'Grappler', 'feats.archery': 'Archery', 'feats.boon-of-fate': 'Boon of Fate',
};
const bg = (id: string, abilities: string, skills: string, tool: string, feat: string) => {
  const map: Record<string, [string[], string[], string[], string, string?]> = {
    'backgrounds.acolyte': [['intelligence', 'wisdom', 'charisma'], ['insight', 'religion'], ['tools.calligraphers-supplies'], 'feats.magic-initiate', 'Cleric'],
    'backgrounds.criminal': [['dexterity', 'constitution', 'intelligence'], ['sleightOfHand', 'stealth'], ['tools.thieves-tools'], 'feats.alert'],
    'backgrounds.sage': [['constitution', 'intelligence', 'wisdom'], ['arcana', 'history'], ['tools.calligraphers-supplies'], 'feats.magic-initiate', 'Wizard'],
    'backgrounds.soldier': [['strength', 'dexterity', 'constitution'], ['athletics', 'intimidation'], ['tools.gaming-set-dice', 'tools.gaming-set-dragonchess'], 'feats.savage-attacker'],
  };
  const [scores, skillIds, toolIds, featId, spellList] = map[id];
  return record('backgrounds', id, { benefits: [
    { type: 'ability_score', desc: abilities }, { type: 'skill_proficiency', desc: skills }, { type: 'tool_proficiency', desc: tool },
    { type: 'feat', desc: feat }, { type: 'equipment', desc: '*Choose A or B:* (A) test equipment, 8 GP; or (B) 50 GP' },
  ], creation: { abilityScores: scores, skills: skillIds, tools: toolIds.map((toolId) => ({ category: 'tools', id: toolId })),
    feat: { id: featId, ...(spellList ? { choices: { spellList } } : {}) },
    equipmentOptions: [{ id: 'A', items: [{ item: { category: 'equipment', id: 'equipment.test' }, quantity: 1 },
      { options: ['equipment.holy-symbol-amulet', 'equipment.holy-symbol-emblem', 'equipment.holy-symbol-reliquary'].map((item) => ({ category: 'equipment', id: item })), quantity: 1 }], gold: 8 },
      { id: 'B', items: [], gold: 50 }] } });
};
const feat = (id: string, type: string, prerequisite = '', benefits: string[] = []) => record('feats', id, {
  type, prerequisite, has_prerequisite: !!prerequisite, benefits: benefits.map((desc) => ({ desc })),
});
const index: CharacterCatalogIndex = {
  manifest: { formatVersion: 1, sourceVersion: 'SRD 5.2.1', catalogs: {} },
  catalogs: new Map([
    ['backgrounds', { formatVersion: 1, category: 'backgrounds', records: [
      bg('backgrounds.acolyte', 'Intelligence, Wisdom, Charisma', 'Insight and Religion', "Calligrapher's Supplies", 'Magic Initiate (Cleric)'),
      bg('backgrounds.criminal', 'Dexterity, Constitution, Intelligence', 'Sleight of Hand and Stealth', "Thieves' Tools", 'Alert'),
      bg('backgrounds.sage', 'Constitution, Intelligence, Wisdom', 'Arcana and History', "Calligrapher's Supplies", 'Magic Initiate (Wizard)'),
      bg('backgrounds.soldier', 'Strength, Dexterity, Constitution', 'Athletics and Intimidation', 'Choose one kind of Gaming Set', 'Savage Attacker'),
    ] } as never],
    ['classes', { formatVersion: 1, category: 'classes', records: [record('classes', 'classes.fighter', { features: [
      { name: 'Fighting Style', gained_at: [{ level: 1 }] }, { name: 'Second Wind', gained_at: [{ level: 1 }] },
    ] })] } as never],
    ['feats', { formatVersion: 1, category: 'feats', records: [
      feat('feats.alert', 'Origin'), feat('feats.magic-initiate', 'Origin', '', ['You can take this feat more than once, but choose a different spell list each time.']),
      feat('feats.savage-attacker', 'Origin'), feat('feats.skilled', 'Origin', '', ['You can take this feat more than once.']),
      feat('feats.grappler', 'General', 'Level 4+, Strength or Dexterity 13+'), feat('feats.archery', 'Fighting Style', 'Fighting Style Feature'),
      feat('feats.boon-of-fate', 'Epic Boon', 'Level 19+'),
    ] } as never],
    ['languages', { formatVersion: 1, category: 'languages', records: [
      record('languages', 'languages.common', { languageCategory: 'standard' }), record('languages', 'languages.elvish', { languageCategory: 'standard' }),
      record('languages', 'languages.dwarvish', { languageCategory: 'standard' }), record('languages', 'languages.abyssal', { languageCategory: 'rare' }),
    ] } as never],
    ['tools', { formatVersion: 1, category: 'tools', records: [
      record('tools', 'tools.calligraphers-supplies', { category: 'Artisan\'s Tools' }), record('tools', 'tools.thieves-tools'),
      record('tools', 'tools.gaming-set-dice'), record('tools', 'tools.gaming-set-dragonchess'),
    ].map((item) => ({ ...item, name: item.id === 'tools.calligraphers-supplies' ? "Calligrapher's Supplies"
      : item.id === 'tools.thieves-tools' ? "Thieves' Tools" : item.id === 'tools.gaming-set-dice' ? 'Gaming Set, Dice' : 'Gaming Set, Dragonchess' })) } as never],
    ['equipment', { formatVersion: 1, category: 'equipment', records: [record('equipment', 'equipment.test'), record('equipment', 'equipment.holy-symbol-amulet'),
      record('equipment', 'equipment.holy-symbol-emblem'), record('equipment', 'equipment.holy-symbol-reliquary')] } as never],
  ]),
};

describe('F04-C antecedentes, talentos e idiomas', () => {
  it('projects each valid background into F03-A/F03-B data, choices and stable catalog references', () => {
    const acolyte = getBackgroundGrant('backgrounds.acolyte', index);
    expect(acolyte.abilityScores).toEqual(['intelligence', 'wisdom', 'charisma']);
    expect(acolyte.skills).toEqual(['insight', 'religion']);
    expect(acolyte.proficiencyGrants.map((grant) => grant.source.id)).toEqual(['background:backgrounds.acolyte', 'background:backgrounds.acolyte', 'background:backgrounds.acolyte']);
    expect(acolyte.originFeat).toEqual({ id: 'feats.magic-initiate', category: 'feats', choices: { spellList: 'Cleric' } });
    expect(acolyte.equipmentOptions.map((item) => item.id)).toEqual(['A', 'B']);
    expect(acolyte.equipmentOptions[0].items.find((item) => item.options)?.options).toHaveLength(3);
    expect(() => getBackgroundGrant('backgrounds.missing', index)).toThrow(/inexistente/);
  });

  it('offers seven different increase configurations, filters cap conflicts without applying them, and handles soldier tool choices', () => {
    const allowed = ['strength', 'dexterity', 'constitution'] as const;
    expect(getBackgroundGrant('backgrounds.soldier', index).toolChoices.map((tool) => tool.id)).toEqual(['tools.gaming-set-dice', 'tools.gaming-set-dragonchess']);
    expect(getBackgroundGrant('backgrounds.soldier', index, 'tools.gaming-set-dice').proficiencyGrants.at(-1)?.target).toBe('Gaming Set, Dice');
    expect(() => getBackgroundGrant('backgrounds.soldier', index, 'tools.nope')).toThrow(/Ferramenta inválida/);
    expect(getBackgroundGrant('backgrounds.criminal', index).abilityIncreaseOptions).toHaveLength(7);
    const scores = createAbilityScoreSet({ strength: 20, dexterity: 19, constitution: 18, intelligence: 10, wisdom: 10, charisma: 10 });
    const legal = getLegalBackgroundAbilityIncreaseOptions(allowed, scores);
    expect(legal).toHaveLength(1);
    expect(scores.strength.modifications).toEqual([]);
  });

  it('replaces only old background grants and removes old background feat source', () => {
    let character = createCharacterDraft('c1', 'Mira', '2026-12-04T10:00:00.000Z', index.manifest);
    character = replaceCharacterBackground(character, 'backgrounds.criminal', index);
    character.proficiencies.push({ id: 'independent-insight', kind: 'skill', target: 'insight', rank: 'proficient', source: { id: 'class:cleric', name: 'Cleric' } });
    character = replaceCharacterBackground(character, 'backgrounds.sage', index);
    expect(character.proficiencies.some((grant) => grant.id.includes('criminal'))).toBe(false);
    expect(character.proficiencies.some((grant) => grant.id === 'independent-insight')).toBe(true);
    expect(character.feats).toEqual([{ id: 'feats.magic-initiate', category: 'feats', sources: [{ id: 'background:backgrounds.sage', name: 'Sage' }], choices: { spellList: 'Wizard' } }]);
    expect(character.background?.id).toBe('backgrounds.sage');
  });

  it('validates official feat category, prerequisites, repeatability and Magic Initiate list choices', () => {
    const feats = index.catalogs.get('feats')!.records;
    expect(getFeatCategory(feats[0])).toBe('Origin');
    expect(getFeatBenefits(feats.find((item) => item.id === 'feats.magic-initiate')!))
      .toEqual(expect.arrayContaining([expect.objectContaining({ kind: 'spell-selection', execution: 'pending' })]));
    expect(isFeatRepeatable(feats.find((item) => item.id === 'feats.skilled')!)).toBe(true);
    expect(() => validateFeatSelection([{ id: 'feats.grappler', category: 'feats' }], index, { level: 3 })).toThrow(/Pré-requisito/);
    expect(() => validateFeatSelection([{ id: 'feats.grappler', category: 'feats' }], index, { allowIncomplete: true })).not.toThrow();
    expect(() => validateFeatSelection([{ id: 'feats.grappler', category: 'feats' }], index,
      { level: 4, abilities: createAbilityScoreSet({ strength: 12, dexterity: 12, constitution: 10, intelligence: 10, wisdom: 10, charisma: 10 }) })).toThrow(/Pré-requisito/);
    expect(() => validateFeatSelection([{ id: 'feats.grappler', category: 'feats' }], index,
      { level: 4, abilities: createAbilityScoreSet({ strength: 13, dexterity: 12, constitution: 10, intelligence: 10, wisdom: 10, charisma: 10 }) })).not.toThrow();
    expect(() => validateFeatSelection([{ id: 'feats.archery', category: 'feats' }], index, { level: 1 })).toThrow(/Pré-requisito/);
    const fightingFeatures = getAvailableClassFeatureNames([{ classId: 'classes.fighter', levels: 1 }], index);
    expect(fightingFeatures).toContain('Fighting Style');
    expect(() => validateFeatSelection([{ id: 'feats.archery', category: 'feats' }], index, { level: 1, classFeatures: fightingFeatures })).not.toThrow();
    expect(() => validateFeatSelection([{ id: 'feats.alert', category: 'feats' }, { id: 'feats.alert', category: 'feats' }], index, { level: 1 })).toThrow(/duplicado/);
    expect(() => validateFeatSelection([{ id: 'feats.skilled', category: 'feats' }, { id: 'feats.skilled', category: 'feats' }], index, { level: 1 })).not.toThrow();
    expect(() => validateFeatSelection([
      { id: 'feats.magic-initiate', category: 'feats', choices: { spellList: 'Cleric' } },
      { id: 'feats.magic-initiate', category: 'feats', choices: { spellList: 'Cleric' } },
    ], index, { level: 1 })).toThrow(/lista de magia diferente/);
    expect(() => validateFeatSelection([{ id: 'feats.magic-initiate', category: 'feats' }], index, { level: 1 })).toThrow(/exige lista/);
    expect(() => validateFeatSelection([{ id: 'feats.unknown', category: 'feats' }], index, { level: 1 })).toThrow(/inexistente/);
    expect(() => validateFeatSelection([null as never], index, { level: 1 })).toThrow(/Referência de talento inválida/);
    expect(() => validateFeatSelection([{ id: 'feats.boon-of-fate', category: 'feats' }], index, { level: 18 })).toThrow(/Pré-requisito/);
    expect(() => validateFeatSelection([{ id: 'feats.magic-initiate', category: 'feats', choices: { spellList: 'Cleric' } },
      { id: 'feats.magic-initiate', category: 'feats', choices: { spellList: 'Wizard' } }], index, { level: 1 })).not.toThrow();
  });

  it('requires Common plus two distinct standard languages, preserves grant sources and blocks rare initial choices', () => {
    expect(getLanguageOptions(index, 'standard').map((item) => item.id)).toContain('languages.common');
    expect(() => selectInitialLanguages(['languages.common', 'languages.elvish', 'languages.abyssal'], index)).toThrow(/padrão/);
    expect(() => selectInitialLanguages(['languages.common', 'languages.elvish', 'languages.elvish'], index)).toThrow(/distintos/);
    const initial = selectInitialLanguages(['languages.common', 'languages.elvish', 'languages.dwarvish'], index);
    const withTrait = mergeLanguageSources(initial, 'languages.elvish', { id: 'species:elf', name: 'Elf' }, index);
    validateLanguageSelections(withTrait, index);
    expect(() => validateLanguageSelections(initial.slice(0, 2), index)).toThrow(/Comum e dois/);
    expect(withTrait.find((item) => item.reference.id === 'languages.elvish')?.sources).toHaveLength(2);
    expect(() => mergeLanguageSources(initial, 'languages.fake', { id: 'feature', name: 'Feature' }, index)).toThrow(/inexistente/);
    expect(() => validateLanguageSelections([...initial, initial[0]], index)).toThrow(/duplicado/);
    expect(() => validateLanguageSelections([null as never], index)).toThrow(/Referência de idioma inválida/);
  });

  it('persists validated catalog references and provenance with the existing character record model', () => {
    let character = createCharacterDraft('persist-c', 'Ena', '2026-12-04T10:00:00.000Z', index.manifest);
    character = replaceCharacterBackground(character, 'backgrounds.acolyte', index);
    const languages = selectInitialLanguages(['languages.common', 'languages.elvish', 'languages.dwarvish'], index);
    character = withLanguageSelections(character, languages);
    const restored = validateCharacter(character, index);
    expect(restored.feats[0]).toMatchObject({ id: 'feats.magic-initiate', choices: { spellList: 'Cleric' }, sources: [{ id: 'background:backgrounds.acolyte' }] });
    expect(restored.languages[1]).toMatchObject({ id: 'languages.elvish', initialChoice: true, sources: [{ id: 'origin:initial-languages' }] });
    const withRareGrant = withLanguageSelections(character, mergeLanguageSources(languages, 'languages.abyssal', { id: 'trait:abyssal', name: 'Traço' }, index));
    expect(() => validateCharacter(withRareGrant, index)).not.toThrow();
    expect(() => validateCharacter({ ...character, languages: [{ id: 'languages.absent', category: 'languages' }] }, index)).toThrow(/inexistente/);
  });
});
