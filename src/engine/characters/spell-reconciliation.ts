import { CharacterCatalogIndex, CharacterRecord, CharacterSpell } from './character';
import { applySpecialSpellResourceState, deriveClassFeatureSpells, deriveSpeciesSpellGrants, deriveSubclassSpellGrants, deriveWizardFeatureSpells, reconcileSpecialSpellGrants, SpecialSpellGrantRule, specialSpellResources, wildShapeMaximum } from './special-spells';
import { getSpellSlotResources } from './spell-slots';

/** Reconciles persisted grant provenance and slot resources without replenishing expended uses. */
export function reconcileCharacterSpellState(character: CharacterRecord, index: CharacterCatalogIndex): CharacterRecord {
  validateCharacterSpellReferences(character, index);
  const progression = character.classProgression;
  let selections = (character.spellSelections ?? []).filter(selection => {
    const source = selection.source.id;
    if (!source.startsWith('grant:')) {
      if (source.startsWith('class:')) return progression.some(item => `class:${item.classId}` === source);
      if (source.startsWith('subclass:')) return progression.some(item => `subclass:${item.subclassId}` === source);
      if (source.startsWith('choice:feat:magic-initiate:')) {
        const list = source.slice('choice:feat:magic-initiate:'.length);
        return character.feats.some(feat => feat.id === 'feats.magic-initiate' && feat.choices?.spellList === list);
      }
      return true;
    }
    const grant = source.slice('grant:'.length);
    if (grant.startsWith('feat:')) {
      const featId = grant.slice(5).split(':')[0];
      return character.feats.some(feat => feat.id === `feats.${featId}` || feat.id === featId);
    }
    if (grant.startsWith('species:')) return !!character.species && (grant.slice(8) === character.species.id || character.species.id.endsWith(grant.slice(8)) || grant.slice(8).endsWith(character.species.id));
    if (grant.startsWith('subclass:')) return progression.some(item => item.subclassId === grant.slice(9) || item.subclassId?.endsWith(grant.slice(9)));
    if (grant.startsWith('class:')) return progression.some(item => item.classId === grant.slice(6).split(':')[0]);
    return true;
  });
  const initiateFeats = character.feats.filter(feat => feat.id === 'feats.magic-initiate' && feat.choices?.spellList);
  if (initiateFeats.length) {
    const rules: SpecialSpellGrantRule[] = initiateFeats.map(feat => {
      const list = feat.choices!.spellList!;
      const sourceId = `feat:magic-initiate:${list}`;
      return { source: { id: sourceId, name: `Magic Initiate (${list})` },
        choices: { count: 3, spellLists: [list], levels: [0,1], allowCantrips: true }, castingAbility: 'choose',
        abilityChoices: ['intelligence','wisdom','charisma'], alwaysPrepared: true, alwaysPreparedLevels: [1],
        freeCasting: { maximum: 1, recovery: 'longRest', canUseSpellSlots: true }, freeCastingLevels: [1] };
    });
    const choiceMap: Record<string, CharacterSpell[]> = {};
    for (const rule of rules) {
      const list = rule.choices!.spellLists[0];
      choiceMap[rule.source.id] = selections.filter(item => item.spellList === list
        && (item.source.id === `grant:${rule.source.id}` || item.source.id === rule.source.id || item.source.id === 'grant:feat:magic-initiate'
          || item.source.id === `choice:${rule.source.id}`));
    }
    selections = reconcileSpecialSpellGrants(selections, rules, choiceMap, index.catalogs.get('spells')?.records ?? [],
      Math.max(1, character.classProgression.reduce((sum,item)=>sum+item.levels,0)), character.status === 'draft');
  }
  const subclassGrants = deriveSubclassSpellGrants(progression, index.catalogs.get('subclasses')?.records ?? [], index.catalogs.get('spells')?.records ?? []);
  selections = [...selections.filter(item => !item.source.id.startsWith('grant:subclass:'))];
  for (const grant of subclassGrants) if (!selections.some(item => item.source.id === grant.source.id && item.spell.id === grant.spell.id)) selections.push(grant);
  const totalLevel = Math.max(1, progression.reduce((sum,item)=>sum+item.levels,0));
  const speciesGrants = deriveSpeciesSpellGrants(character.species, totalLevel, index.catalogs.get('species')?.records ?? [], index.catalogs.get('spells')?.records ?? []);
  selections = selections.filter(item => !item.source.id.startsWith('grant:species:'));
  for (const grant of speciesGrants) if (!selections.some(item => item.source.id === grant.source.id && item.spell.id === grant.spell.id)) selections.push(grant);
  const wizardLevel = progression.find(item=>item.classId==='classes.wizard')?.levels ?? 0;
  const bardLevel=progression.find(item=>item.classId==='classes.bard')?.levels ?? 0;
  const warlockLevel=progression.find(item=>item.classId==='classes.warlock')?.levels ?? 0;
  const paladinLevel=progression.find(item=>item.classId==='classes.paladin')?.levels ?? 0;
  const rangerLevel=progression.find(item=>item.classId==='classes.ranger')?.levels ?? 0;
  selections = selections.filter(item => {
    const arcanumCircle=Number(item.classFeatureChoice?.replace('mystic-arcanum-',''));
    if (item.classFeatureChoice?.startsWith('mystic-arcanum-')) return warlockLevel >= 11 + 2*(arcanumCircle-6);
    if (item.classFeatureChoice==='magical-discovery') return bardLevel>=6 && progression.some(cls=>cls.subclassId==='subclasses.college-of-lore' && item.source.id==='subclass:subclasses.college-of-lore');
    if (item.classFeatureChoice==='blessed-warrior') return paladinLevel>=2;
    if (item.classFeatureChoice==='druidic-warrior') return rangerLevel>=2;
    if (item.classFeatureChoice==='magical-secrets') return bardLevel>=10 || !item.spellList || item.spellList.toLowerCase()==='bard';
    return true;
  }).map(item => {
    if (item.classFeatureChoice==='magical-secrets' && bardLevel<10) { const retained={...item}; delete retained.classFeatureChoice; return retained; }
    if (item.classFeatureChoice === 'spell-mastery' && wizardLevel < 18 || item.classFeatureChoice === 'signature-spell' && wizardLevel < 20) {
      const retained = {...item};
      delete retained.classFeatureChoice;
      return retained;
    }
    return item;
  }).filter(item => !item.source.id.startsWith('grant:class:classes.wizard:spell-mastery')
    && !item.source.id.startsWith('grant:class:classes.wizard:signature-spells'));
  selections = selections.filter(item => !item.source.id.startsWith('grant:class:')
    && !(item.source.id.startsWith('grant:subclass:') && item.source.id.endsWith(':magical-discovery')));
  selections.push(...deriveWizardFeatureSpells(progression, selections, index.catalogs.get('spells')?.records ?? []));
  selections.push(...deriveClassFeatureSpells(progression, selections, index.catalogs.get('spells')?.records ?? []));
  const retainedResources = character.resources.filter(resource => !resource.id.startsWith('spell-slot:') && !resource.id.startsWith('spell-free:')
    && resource.id!=='class-resource:classes.druid:wild-shape');
  const slotResources = getSpellSlotResources(progression, character.resources);
  const druidLevel=progression.find(item=>item.classId==='classes.druid')?.levels ?? 0;
  const wildShapeUses=wildShapeMaximum(druidLevel);
  const previousWildShape=character.resources.find(resource=>resource.id==='class-resource:classes.druid:wild-shape');
  const wildShapeResources=wildShapeUses>0 ? [{id:'class-resource:classes.druid:wild-shape',name:'Wild Shape',source:{id:'class:classes.druid',name:'Druid'},maximum:wildShapeUses,
    current:previousWildShape ? remainingUses(wildShapeUses,previousWildShape.maximum,previousWildShape.current) : wildShapeUses,recovery:{shortRest:1,longRest:'all' as const,source:{id:'class:classes.druid',name:'Druid'}}}] : [];
  const generatedFree = specialSpellResources(selections).map(resource => {
    const previous = character.resources.find(item => item.id === resource.id);
    return previous ? { ...resource, current: remainingUses(resource.maximum,previous.maximum,previous.current) } : resource;
  });
  const resources = [...retainedResources, ...slotResources, ...wildShapeResources, ...generatedFree];
  return { ...character, spellSelections: applySpecialSpellResourceState(selections, resources), resources };
}

function remainingUses(maximum:number,previousMaximum:number,previousCurrent:number):number {
  const spent=Math.max(0,previousMaximum-previousCurrent);
  return Math.max(0,Math.min(maximum,maximum-spent));
}

/** Ensures every selected spell reference still resolves against the loaded spell catalog. */
export function validateCharacterSpellReferences(character: CharacterRecord, index: CharacterCatalogIndex): void {
  const spellIds = new Set(index.catalogs.get('spells')?.records.map(record => record.id) ?? []);
  for (const selection of character.spellSelections ?? []) if (!spellIds.has(selection.spell.id)) {
    throw new Error(`Referência de magia inexistente: ${selection.spell.id}.`);
  }
}
