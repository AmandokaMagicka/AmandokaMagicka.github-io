import { AbilityName, ABILITY_NAMES } from '../rules/abilities';
import { CatalogRecord } from '../catalog/catalog-types';
import { RecoverableResource } from '../rules/rests';
import { CharacterCatalogReference, CharacterSpell } from './character';
import { maximumSpellCircleForClass, spellLevel } from './spell-selection';

export interface SpecialSpellGrantRule {
  source: { id: string; name: string };
  minimumCharacterLevel?: number;
  /** Fixed catalog spells granted automatically. */
  spellIds?: readonly string[];
  /** Number of player-chosen spells required from this rule. */
  choices?: { count: number; spellLists: readonly string[]; levels: readonly number[]; allowCantrips?: boolean };
  castingAbility: AbilityName | 'choose';
  abilityChoices?: readonly AbilityName[];
  alwaysPrepared?: boolean;
  alwaysPreparedLevels?: readonly number[];
  freeCasting?: { maximum: number; recovery: 'shortRest' | 'longRest' | 'shortOrLongRest' | 'never'; canUseSpellSlots: boolean };
  freeCastingLevels?: readonly number[];
}
export class SpecialSpellGrantError extends Error { constructor(message: string) { super(message); this.name = 'SpecialSpellGrantError'; } }

/** Turns eligible Wizard spellbook feature choices into prepared/free-cast spell grants. */
export function deriveWizardFeatureSpells(progression: readonly {classId:string;levels:number}[], book: readonly CharacterSpell[], catalog: readonly CatalogRecord[]): CharacterSpell[] {
  const wizardLevel = progression.find(item=>item.classId==='classes.wizard')?.levels ?? 0;
  const output: CharacterSpell[]=[];
  const choices=book.filter(item=>item.source.id==='class:classes.wizard' && item.kind==='spellbook' && item.classFeatureChoice);
  if (choices.filter(item=>item.classFeatureChoice==='spell-mastery').length>2 || choices.filter(item=>item.classFeatureChoice==='signature-spell').length>2)
    throw new SpecialSpellGrantError('Spell Mastery e Signature Spells permitem duas escolhas cada.');
  for (const selection of choices) {
    const spell=catalog.find(item=>item.id===selection.spell.id);
    const level=spell ? spellLevel(spell) : null;
    if (!spell || level===null) throw new SpecialSpellGrantError(`${selection.spell.id} não atende aos requisitos da característica do Mago.`);
    if (selection.classFeatureChoice==='spell-mastery') {
      if (wizardLevel<18 || level<1 || level>2 || spell.mechanics['casting_time']!=='action') throw new SpecialSpellGrantError('Spell Mastery exige Mago nível 18 e magia de 1º/2º círculo com tempo de conjuração de uma ação.');
      output.push({spell:selection.spell,kind:'feature',source:{id:'grant:class:classes.wizard:spell-mastery',name:'Spell Mastery'},ability:'intelligence',alwaysPrepared:true,
        freeCasting:{maximum:0,current:0,recovery:'never',canUseSpellSlots:true,unlimited:true}});
    } else {
      if (wizardLevel<20 || level!==3) throw new SpecialSpellGrantError('Signature Spells exige Mago nível 20 e magias de 3º círculo.');
      output.push({spell:selection.spell,kind:'feature',source:{id:'grant:class:classes.wizard:signature-spells',name:'Signature Spells'},ability:'intelligence',alwaysPrepared:true,
        freeCasting:{maximum:1,current:1,recovery:'shortOrLongRest',canUseSpellSlots:true}});
    }
  }
  return output;
}

/** Fixed SRD class-trait grants plus level-gated Warlock Mystic Arcanum choices. */
export function deriveClassFeatureSpells(progression: readonly {classId:string;levels:number;subclassId?:string}[], current: readonly CharacterSpell[], catalog: readonly CatalogRecord[]): CharacterSpell[] {
  const result: CharacterSpell[]=[];
  const bard=progression.find(item=>item.classId==='classes.bard');
  const druid=progression.find(item=>item.classId==='classes.druid');
  const paladin=progression.find(item=>item.classId==='classes.paladin');
  const ranger=progression.find(item=>item.classId==='classes.ranger');
  const warlock=progression.find(item=>item.classId==='classes.warlock');
  const fixed: Array<{classId:string|undefined; min:number; ability:AbilityName; source:string; names:string[]; freeCasting?:CharacterSpell['freeCasting']}>=[
    {classId:druid?.classId,min:1,ability:'wisdom',source:'druidic',names:['Speak with Animals']},
    {classId:bard?.classId,min:20,ability:'charisma',source:'words-of-creation',names:['Power Word Heal','Power Word Kill']},
    {classId:paladin?.classId,min:2,ability:'charisma',source:'paladins-smite',names:['Divine Smite'],freeCasting:{maximum:1,current:1,recovery:'longRest',canUseSpellSlots:true}},
    {classId:paladin?.classId,min:5,ability:'charisma',source:'faithful-steed',names:['Find Steed'],freeCasting:{maximum:1,current:1,recovery:'longRest',canUseSpellSlots:true}},
    {classId:warlock?.classId,min:9,ability:'charisma',source:'contact-patron',names:['Contact Other Plane'],freeCasting:{maximum:1,current:1,recovery:'longRest',canUseSpellSlots:true}},
  ];
  for (const rule of fixed) if (rule.classId && (progression.find(item=>item.classId===rule.classId)?.levels ?? 0)>=rule.min) {
    for (const name of rule.names) {
      const spell=catalog.find(item=>normalize(item.name)===normalize(name));
      if (!spell || spell.category!=='spells') throw new SpecialSpellGrantError(`Magia concedida pela característica ausente no catálogo: ${name}.`);
      const spellClass=rule.classId!.replace('classes.','');
      const spellLists=spell.mechanics['classes'];
      if (spellLists && Array.isArray(spellLists) && !spellLists.some(item=>typeof item==='object' && item!==null && normalize(String((item as Record<string,unknown>)['name']??''))===normalize(spellClass)))
        throw new SpecialSpellGrantError(`${name} não pertence à lista de ${spellClass}.`);
      const level=spellLevel(spell);
      const classLevel=progression.find(item=>item.classId===rule.classId)?.levels ?? 0;
      if (level===null || level>maximumSpellCircleForClass({classId:rule.classId!,levels:classLevel})) throw new SpecialSpellGrantError(`${name} excede o círculo disponível para ${spellClass}.`);
      result.push({spell:{id:spell.id,category:'spells'},kind:'feature',source:{id:`grant:class:${rule.classId}:${rule.source}`,name:rule.source},ability:rule.ability,alwaysPrepared:true,
        ...(rule.freeCasting ? {freeCasting:{...rule.freeCasting}} : {})});
    }
  }
  if (ranger && ranger.levels>=1) {
    const spell=catalog.find(item=>normalize(item.name)==='huntersmark');
    if (!spell || spell.category!=='spells') throw new SpecialSpellGrantError('Hunter’s Mark ausente no catálogo.');
    if (spellLevel(spell)!==1 || !(spell.mechanics['classes'] as Array<{name?:string}>|undefined)?.some(item=>normalize(item.name??'')==='ranger')) throw new SpecialSpellGrantError('Hunter’s Mark deve ser magia de 1º círculo da lista de Patrulheiro.');
    const uses=ranger.levels>=17?6:ranger.levels>=13?5:ranger.levels>=9?4:ranger.levels>=5?3:2;
    result.push({spell:{id:spell.id,category:'spells'},kind:'feature',source:{id:'grant:class:classes.ranger:favored-enemy',name:'Favored Enemy'},ability:'wisdom',alwaysPrepared:true,
      freeCasting:{maximum:uses,current:uses,recovery:'longRest',canUseSpellSlots:true}});
  }
  if (druid && druid.levels>=2) {
    const spell=catalog.find(item=>normalize(item.name)==='findfamiliar');
    if (!spell || spell.category!=='spells' || spellLevel(spell)!==1) throw new SpecialSpellGrantError('Find Familiar de Wild Companion ausente ou inválida no catálogo.');
    const maximum=wildShapeMaximum(druid.levels);
    result.push({spell:{id:spell.id,category:'spells'},kind:'feature',source:{id:'grant:class:classes.druid:wild-companion',name:'Wild Companion'},ability:'wisdom',
      freeCasting:{maximum,current:maximum,recovery:'shared',canUseSpellSlots:true,resourceId:'class-resource:classes.druid:wild-shape'}});
  }
  const warlockLevel=progression.find(item=>item.classId==='classes.warlock')?.levels ?? 0;
  const arcanumLevels=[6,7,8,9] as const;
  for (const circle of arcanumLevels) {
    const required=11+2*(circle-6);
    const choice=`mystic-arcanum-${circle}` as CharacterSpell['classFeatureChoice'];
    const selectedChoices=current.filter(item=>item.classFeatureChoice===choice && item.source.id==='class:classes.warlock');
    if (selectedChoices.length>1) throw new SpecialSpellGrantError(`Mystic Arcanum de ${circle}º círculo permite uma única escolha.`);
    const selected=selectedChoices[0];
    if (warlockLevel<required) {
      if (selected) throw new SpecialSpellGrantError(`Mystic Arcanum de ${circle}º círculo exige Bruxo nível ${required}.`);
      continue;
    }
    if (!selected) continue;
    const spell=catalog.find(item=>item.id===selected.spell.id);
    if (!spell || selected.kind!=='feature' || selected.ability!=='charisma' || spellLevel(spell)!==circle
      || !(spell.mechanics['classes'] as Array<{name?:string}>|undefined)?.some(item=>normalize(item.name??'')==='warlock')) throw new SpecialSpellGrantError(`Mystic Arcanum exige uma magia de ${circle}º círculo da lista de Bruxo com atributo Carisma.`);
    result.push({spell:selected.spell,kind:'feature',source:{id:`grant:class:classes.warlock:${choice}`,name:`Mystic Arcanum (${circle}º)`},ability:'charisma',alwaysPrepared:true,
      freeCasting:{maximum:1,current:1,recovery:'longRest',canUseSpellSlots:false}});
  }
  const bardLevel=bard?.levels ?? 0;
  const discoveries=current.filter(item=>item.classFeatureChoice==='magical-discovery');
  if (discoveries.length>2) throw new SpecialSpellGrantError('Magical Discoveries permite duas escolhas.');
  for (const selected of discoveries) {
    const subclass=progression.find(item=>item.classId==='classes.bard')?.subclassId;
    if (bardLevel<6 || subclass!=='subclasses.college-of-lore' || selected.source.id!==`subclass:${subclass}`) throw new SpecialSpellGrantError('Magical Discoveries exige a College of Lore e Bardo nível 6.');
    const spell=catalog.find(item=>item.id===selected.spell.id);
    const level=spell ? spellLevel(spell) : null;
    const lists=spell?.mechanics['classes'];
    if (!spell || level===null || level>Math.ceil(bardLevel/2) || !Array.isArray(lists)
      || !lists.some(item=>typeof item==='object' && item!==null && ['cleric','druid','wizard'].includes(normalize(String((item as Record<string,unknown>)['name']??''))))
      || selected.kind!=='feature' || selected.ability!=='charisma') throw new SpecialSpellGrantError('Magical Discoveries exige uma magia elegível das listas de Clérigo, Druida ou Mago e atributo Carisma.');
    result.push({...selected,source:{id:`grant:subclass:${subclass}:magical-discovery`,name:'Magical Discoveries'},alwaysPrepared:true});
  }
  return result;
}

/** Derives the SRD's fixed, always-prepared subclass spell tables from catalog descriptions. */
export function deriveSubclassSpellGrants(
  progression: readonly { classId: string; levels: number; subclassId?: string }[],
  subclasses: readonly CatalogRecord[], spellCatalog: readonly CatalogRecord[],
): CharacterSpell[] {
  const output: CharacterSpell[] = [];
  for (const cls of progression) {
    if (!cls.subclassId) continue;
    const subclass = subclasses.find(item => item.id === cls.subclassId);
    if (!subclass) continue;
    const parent = subclass.mechanics['subclass_of'];
    const className = typeof parent === 'object' && parent !== null ? String((parent as Record<string, unknown>)['name']) : '';
    const ability: AbilityName | undefined = ({ Bard:'charisma', Cleric:'wisdom', Druid:'wisdom', Paladin:'charisma', Ranger:'wisdom', Sorcerer:'charisma', Warlock:'charisma', Wizard:'intelligence' } as Record<string, AbilityName>)[className];
    if (!ability) continue;
    const features = subclass.mechanics['features'];
    if (!Array.isArray(features)) continue;
    for (const feature of features) {
      if (typeof feature !== 'object' || feature === null) continue;
      const description = String((feature as Record<string, unknown>)['desc'] ?? '');
      if (!/always have.*spells? prepared/i.test(description)) continue;
      for (const match of description.matchAll(/\|\s*(\d+)\s*\|\s*([^|\r\n]+)\|/g)) {
        if (Number(match[1]) > cls.levels) continue;
        for (const rawName of match[2].split(',')) {
          const name = rawName.replace(/[＊*]/g, '').trim();
          const spell = spellCatalog.find(item => normalize(item.name) === normalize(name));
          if (!spell) continue;
          output.push({ spell:{id:spell.id,category:'spells'}, kind:'feature',
            source:{id:`grant:subclass:${subclass.id}`,name:String((feature as Record<string, unknown>)['name'] ?? subclass.name)},
            ability, alwaysPrepared:true });
        }
      }
    }
  }
  return output;
}

/** Resolves the cataloged Elf, Gnome, and Tiefling spell lineages selected on the species reference. */
export function deriveSpeciesSpellGrants(speciesRef: CharacterCatalogReference | undefined, characterLevel: number,
  speciesCatalog: readonly CatalogRecord[], spellCatalog: readonly CatalogRecord[]): CharacterSpell[] {
  if (!speciesRef || !['species.elf','species.gnome','species.tiefling'].includes(speciesRef.id)) return [];
  const lineage = speciesRef.choices?.lineage;
  const ability = speciesRef.choices?.spellAbility;
  if (!lineage || !ability) return [];
  const species = speciesCatalog.find(item => item.id === speciesRef.id);
  const traits = species?.mechanics['traits'];
  const traitText = Array.isArray(traits) ? traits.map(item => typeof item === 'object' && item !== null ? String((item as Record<string, unknown>)['desc'] ?? '') : '').join('\n') : '';
  const entries: Array<{ name:string; level:number; cantrip?:boolean; free?:number }> = [];
  if (speciesRef.id === 'species.gnome' && normalize(lineage) === 'forestgnome') {
    entries.push({name:'Minor Illusion',level:1,cantrip:true},{name:'Speak with Animals',level:1,free:Math.floor((characterLevel-1)/4)+2});
  } else if (speciesRef.id === 'species.gnome' && normalize(lineage) === 'rockgnome') {
    entries.push({name:'Mending',level:1,cantrip:true},{name:'Prestidigitation',level:1,cantrip:true});
  } else if (speciesRef.id === 'species.gnome') {
    throw new SpecialSpellGrantError(`Linhagem ${lineage} não existe para Gnome.`);
  } else {
    const row = traitText.split(/\r?\n/).find(line => line.startsWith('|') && normalize(line.split('|')[1] ?? '') === normalize(lineage));
    if (!row) throw new SpecialSpellGrantError(`Linhagem ${lineage} não existe para ${species?.name ?? speciesRef.id}.`);
    const cells = row.split('|').map(value=>value.trim());
    for (const match of (cells[2] ?? '').matchAll(/\*([^*]+)\*\s+cantrip/gi)) entries.push({name:match[1],level:1,cantrip:true});
    for (const [index, level] of [3,5].entries()) {
      const name = cells[index + 3];
      if (name && characterLevel >= level) entries.push({name,level,free:1});
    }
  }
  if (speciesRef.id === 'species.tiefling') entries.push({name:'Thaumaturgy',level:1,cantrip:true});
  const source = {id:`grant:species:${speciesRef.id}`,name:`${species?.name ?? speciesRef.id}: ${lineage}`};
  return entries.map(entry => {
    const spell = spellCatalog.find(item => normalize(item.name) === normalize(entry.name));
    if (!spell) throw new SpecialSpellGrantError(`Magia de linhagem ausente no catálogo: ${entry.name}.`);
    return { spell:{id:spell.id,category:'spells'}, kind:'feature', source:{...source}, ability,
      ...(!entry.cantrip ? {alwaysPrepared:true} : {}),
      ...(entry.free ? {freeCasting:{maximum:entry.free,current:entry.free,recovery:'longRest' as const,canUseSpellSlots:true}} : {}) };
  });
}

/** Adapts free-cast limits to the same resource collection consumed by the F03-F rest engine. */
export function specialSpellResources(selections: readonly CharacterSpell[]): RecoverableResource[] {
  return selections.flatMap(selection => {
    const free = selection.freeCasting;
    if (!free || free.unlimited || free.resourceId) return [];
    const id = freeResourceId(selection);
    const source = { id: selection.source.id, name: selection.source.name };
    return [{ id, name: `Conjuração gratuita: ${selection.spell.id}`, source, maximum: free.maximum, current: free.current,
      recovery: { ...(free.recovery === 'shortRest' || free.recovery === 'shortOrLongRest' ? { shortRest: 'all' as const } : {}),
        ...(free.recovery === 'longRest' || free.recovery === 'shortOrLongRest' ? { longRest: 'all' as const } : {}), source } }];
  });
}

/** Copies recovered free-cast counters back from the generic rest resources into spell records. */
export function applySpecialSpellResourceState(selections: readonly CharacterSpell[], resources: readonly RecoverableResource[]): CharacterSpell[] {
  const currentById = new Map(resources.map(resource => [resource.id, resource.current]));
  return selections.map(selection => {
    if (!selection.freeCasting) return { ...selection };
    const current = currentById.get(selection.freeCasting.resourceId ?? freeResourceId(selection));
    return current === undefined ? { ...selection, freeCasting: { ...selection.freeCasting } }
      : { ...selection, freeCasting: { ...selection.freeCasting, current } };
  });
}

function freeResourceId(selection: CharacterSpell): string { return `spell-free:${selection.source.id}:${selection.spell.id}`; }
export function wildShapeMaximum(druidLevel: number): number { return druidLevel>=17?4:druidLevel>=6?3:druidLevel>=2?2:0; }

/** Reconciles feature-derived spells by provenance, preserving selections from every other source. */
export function reconcileSpecialSpellGrants(
  current: readonly CharacterSpell[], rules: readonly SpecialSpellGrantRule[], choices: Readonly<Record<string, readonly CharacterSpell[]>>,
  spellCatalog: readonly CatalogRecord[], characterLevel: number, allowIncomplete = false,
): CharacterSpell[] {
  if (!Number.isInteger(characterLevel) || characterLevel < 1 || characterLevel > 20) throw new SpecialSpellGrantError('Nível do personagem inválido.');
  const completedChoiceSources = new Set(rules.filter(rule => (choices[rule.source.id]?.length ?? 0) === (rule.choices?.count ?? 0))
    .map(rule => `choice:${rule.source.id}`));
  const retained = current.filter(item => !item.source.id.startsWith('grant:') && !completedChoiceSources.has(item.source.id));
  const result = [...retained];
  const byId = new Map(spellCatalog.map(record => [record.id, record]));
  for (const rule of rules) {
    if (!rule.source.id || !rule.source.name) throw new SpecialSpellGrantError('Origem de concessão inválida.');
    if (characterLevel < (rule.minimumCharacterLevel ?? 1)) {
      if ((choices[rule.source.id]?.length ?? 0) > 0) throw new SpecialSpellGrantError(`A concessão ${rule.source.name} exige nível ${rule.minimumCharacterLevel}.`);
      continue;
    }
    if (!(ABILITY_NAMES as readonly string[]).includes(rule.castingAbility) && (rule.castingAbility !== 'choose'
      || !rule.abilityChoices?.length || rule.abilityChoices.some(a => !(ABILITY_NAMES as readonly string[]).includes(a)))) throw new SpecialSpellGrantError('Atributo de conjuração da concessão inválido.');
    const chosen = choices[rule.source.id] ?? [];
    const requiredChoices = rule.choices?.count ?? 0;
    if (chosen.length > requiredChoices || chosen.length !== requiredChoices && !allowIncomplete) throw new SpecialSpellGrantError(`A concessão ${rule.source.name} exige ${requiredChoices} escolha(s).`);
    if (rule.castingAbility === 'choose' && chosen.some(choice => choice.ability !== chosen[0]?.ability)) throw new SpecialSpellGrantError(`${rule.source.name} exige o mesmo atributo de conjuração em todas as escolhas.`);
    const generated: CharacterSpell[] = [];
    for (const spellId of rule.spellIds ?? []) generated.push(createGrant(rule, spellId, rule.castingAbility === 'choose' ? rule.abilityChoices![0] : rule.castingAbility, byId));
    for (const choice of chosen) {
      const record = byId.get(choice.spell.id);
      if (!record || record.category !== 'spells') throw new SpecialSpellGrantError(`Magia inexistente no catálogo: ${choice.spell.id}.`);
      const level = spellLevel(record);
      if (level === null || !rule.choices?.levels.includes(level) || level === 0 && !rule.choices.allowCantrips) throw new SpecialSpellGrantError(`${record.name} não é elegível para ${rule.source.name}.`);
      if (choice.spellList && !rule.choices.spellLists.some(list => normalize(list) === normalize(choice.spellList!))) throw new SpecialSpellGrantError(`Lista de magias inválida para ${rule.source.name}.`);
      const catalogClasses = record.mechanics['classes'];
      if (choice.spellList && Array.isArray(catalogClasses) && !catalogClasses.some(item => typeof item === 'object' && item !== null && normalize(String((item as Record<string, unknown>)['name'])) === normalize(choice.spellList!))) throw new SpecialSpellGrantError(`${record.name} não pertence à lista ${choice.spellList}.`);
      if (rule.castingAbility === 'choose' && !rule.abilityChoices!.includes(choice.ability)) throw new SpecialSpellGrantError(`Atributo de conjuração inválido para ${rule.source.name}.`);
      if (rule.castingAbility !== 'choose' && choice.ability !== rule.castingAbility) throw new SpecialSpellGrantError(`${rule.source.name} usa ${rule.castingAbility} como atributo de conjuração.`);
      if (chosen.length !== requiredChoices) continue;
      generated.push({ spell: { id: record.id, category: 'spells' }, kind: 'feature', source: { id: `grant:${rule.source.id}`, name: rule.source.name },
        ability: choice.ability, ...(choice.spellList ? { spellList: choice.spellList } : {}),
        ...(rule.alwaysPrepared && (!rule.alwaysPreparedLevels || rule.alwaysPreparedLevels.includes(level)) ? { alwaysPrepared: true } : {}),
        ...(rule.freeCasting && (!rule.freeCastingLevels || rule.freeCastingLevels.includes(level)) ? { freeCasting: { ...rule.freeCasting, current: rule.freeCasting.maximum } } : {}) });
    }
    for (const grant of generated) {
      if (result.some(item => item.source.id === grant.source.id && item.spell.id === grant.spell.id)) throw new SpecialSpellGrantError(`Magia duplicada na concessão ${rule.source.name}: ${grant.spell.id}.`);
      result.push(grant);
    }
  }
  return result;
}

function createGrant(rule: SpecialSpellGrantRule, spellId: string, ability: AbilityName, catalog: ReadonlyMap<string, CatalogRecord>): CharacterSpell {
  const record = catalog.get(spellId);
  if (!record || record.category !== 'spells') throw new SpecialSpellGrantError(`Magia inexistente no catálogo: ${spellId}.`);
  return { spell: { id: spellId, category: 'spells' }, kind: 'feature', source: { id: `grant:${rule.source.id}`, name: rule.source.name }, ability,
    ...(rule.alwaysPrepared ? { alwaysPrepared: true } : {}), ...(rule.freeCasting ? { freeCasting: { ...rule.freeCasting, current: rule.freeCasting.maximum } } : {}) };
}
function normalize(value: string): string { return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, ''); }
