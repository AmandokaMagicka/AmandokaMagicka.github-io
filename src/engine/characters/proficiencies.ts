import { ProficiencyGrant, SkillName, SKILL_NAMES, validateProficiencyGrants } from '../rules/proficiencies';
import { CharacterCatalogIndex, CharacterProficiencyChoice, CharacterRecord } from './character';
import { getBackgroundGrant } from './origins';

export interface ProficiencyChoiceRule { sourceId: string; kind: 'skill' | 'tool' | 'skill-or-tool'; count: number; options: readonly string[] | 'any-skill' | 'any-tool' | 'any-skill-or-tool'; expertise?: boolean }
export class CharacterProficiencyError extends Error {
  constructor(message: string, readonly code: 'incomplete' | 'invalid-choice' | 'missing-reference' | 'prerequisite') { super(message); this.name = 'CharacterProficiencyError'; }
}
const SKILLS = [...SKILL_NAMES];
const CLASS: Record<string, { skills: number; options: readonly SkillName[] | 'any-skill'; weapons: readonly string[]; armor: readonly string[]; tools?: number; toolOptions?: readonly string[] }> = {
  barbarian: { skills: 2, options: ['animalHandling','athletics','intimidation','nature','perception','survival'], weapons: ['simple','martial'], armor: ['light','medium','shields'] },
  bard: { skills: 3, options: 'any-skill', weapons: ['simple'], armor: ['light'], tools: 3, toolOptions: [] },
  cleric: { skills: 2, options: ['history','insight','medicine','persuasion','religion'], weapons: ['simple'], armor: ['light','medium','shields'] },
  druid: { skills: 2, options: ['arcana','animalHandling','insight','medicine','nature','perception','religion','survival'], weapons: ['item:Club','item:Dagger','item:Dart','item:Javelin','item:Mace','item:Quarterstaff','item:Scimitar','item:Sickle','item:Sling','item:Spear'], armor: ['light','medium','shields'], tools: 1, toolOptions: ['tools.herbalism-kit'] },
  fighter: { skills: 2, options: ['acrobatics','animalHandling','athletics','history','insight','intimidation','perception','survival'], weapons: ['simple','martial'], armor: ['light','medium','heavy','shields'] },
  monk: { skills: 2, options: ['acrobatics','athletics','history','insight','religion','stealth'], weapons: ['simple','martial-light'], armor: [], tools: 1, toolOptions: [] },
  paladin: { skills: 2, options: ['athletics','insight','intimidation','medicine','persuasion','religion'], weapons: ['simple','martial'], armor: ['light','medium','heavy','shields'] },
  ranger: { skills: 3, options: ['animalHandling','athletics','insight','investigation','nature','perception','stealth','survival'], weapons: ['simple','martial'], armor: ['light','medium','shields'] },
  rogue: { skills: 4, options: ['acrobatics','athletics','deception','insight','intimidation','investigation','perception','persuasion','sleightOfHand','stealth'], weapons: ['simple','martial-finesse-light'], armor: ['light'], tools: 1, toolOptions: ['tools.thieves-tools'] },
  sorcerer: { skills: 2, options: ['arcana','deception','insight','intimidation','persuasion','religion'], weapons: ['simple'], armor: [] },
  warlock: { skills: 2, options: ['arcana','deception','history','intimidation','investigation','nature','religion'], weapons: ['simple'], armor: ['light'] },
  wizard: { skills: 2, options: ['arcana','history','insight','investigation','medicine','religion'], weapons: ['simple'], armor: [] },
};
const SAVE_NAMES: Record<string, readonly string[]> = { barbarian:['strength','constitution'], bard:['dexterity','charisma'], cleric:['wisdom','charisma'], druid:['intelligence','wisdom'], fighter:['strength','constitution'], monk:['strength','dexterity'], paladin:['wisdom','charisma'], ranger:['strength','dexterity'], rogue:['dexterity','intelligence'], sorcerer:['constitution','charisma'], warlock:['wisdom','charisma'], wizard:['intelligence','wisdom'] };
export const ARTISAN_TOOL_CATALOG_IDS: ReadonlySet<string> = new Set(['tools.alchemists-supplies','tools.brewers-supplies','tools.calligraphers-supplies','tools.carpenters-tools',
  'tools.cartographers-tools','tools.cobblers-tools','tools.cooks-utensils','tools.glassblowers-tools','tools.jewelers-tools',
  'tools.leatherworkers-tools','tools.masons-tools','tools.painters-supplies','tools.potters-tools','tools.smiths-tools',
  'tools.tinkers-tools','tools.weavers-tools','tools.woodcarvers-tools']);
const ID_TO_SKILL: Record<string,string> = Object.fromEntries(SKILLS.map((s)=>[s,s]));

/** Enumerates player-choice obligations from selected sources; fixed class traits are projected separately. */
export function getCharacterProficiencyChoiceRules(character: CharacterRecord, index: CharacterCatalogIndex): ProficiencyChoiceRule[] {
  const rules: ProficiencyChoiceRule[]=[];
  character.classProgression.forEach((progress,i)=>{
    const key=progress.classId.replace(/^classes\./,''); const cls=CLASS[key]; if(!cls) return;
    const initial=i===0; const src=`class:${progress.classId}`;
    if(initial || key==='bard' || key==='rogue' || key==='ranger') rules.push({sourceId:src+':skills',kind:'skill',count:initial?cls.skills:1,options:initial?cls.options:cls.options});
    if((initial && cls.tools)||(key==='bard'&&!initial)) {
      const toolOptions=cls.toolOptions?.length?cls.toolOptions:(index.catalogs.get('tools')?.records.filter(t=>t.id.startsWith('tools.musical-instrument-')
        || key==='monk'&&ARTISAN_TOOL_CATALOG_IDS.has(t.id)).map(t=>t.id)??[]);
      rules.push({sourceId:src+':tools',kind:'tool',count:initial?cls.tools!:1,options:toolOptions});
    }
    if(key==='barbarian'&&progress.levels>=3) rules.push({sourceId:src+':primal-knowledge',kind:'skill',count:1,options:cls.options});
    if((key==='bard' && progress.levels>=2) || (key==='rogue' && progress.levels>=1) || (key==='ranger' && progress.levels>=9)) rules.push({sourceId:src+':expertise-1',kind:'skill',count:2,options:'any-skill',expertise:true});
    if((key==='bard' && progress.levels>=9)||(key==='rogue'&&progress.levels>=6)) rules.push({sourceId:src+':expertise-2',kind:'skill',count:2,options:'any-skill',expertise:true});
  });
  if(character.species?.id==='species.human') rules.push({sourceId:'species:species.human:skillful',kind:'skill',count:1,options:'any-skill'});
  if(character.background && isRecord(index.catalogs.get('backgrounds')?.records.find(r=>r.id===character.background!.id)?.mechanics['creation'])) { const g=getBackgroundGrant(character.background.id,index); if(g.toolChoices.length>1) rules.push({sourceId:`background:${character.background.id}:tool`,kind:'tool',count:1,options:g.toolChoices.map(x=>x.id)}); }
  for(const feat of character.feats) if(feat.id==='feats.skilled') rules.push({sourceId:`feat:${feat.id}:${character.feats.indexOf(feat)}`,kind:'skill-or-tool',count:3,options:'any-skill-or-tool'});
  const subclassFeatures=character.classProgression.flatMap(p=>{const sub=index.catalogs.get('subclasses')?.records.find(r=>r.id===p.subclassId);return (sub?.mechanics['features'] as unknown[]|undefined)??[];});
  if(subclassFeatures.some(f=>isRecord(f)&&f['name']==='Bonus Proficiencies')) rules.push({sourceId:'subclass:college-of-lore:bonus-proficiencies',kind:'skill',count:3,options:'any-skill'});
  return rules;
}

/** Rebuilds all F04-E-managed class/background/species/feat grants, preserving unrelated sources. */
export function reconcileCharacterProficiencies(character: CharacterRecord,index:CharacterCatalogIndex): CharacterRecord {
  const rules=getCharacterProficiencyChoiceRules(character,index); const choices=character.proficiencyChoices??[];
  const known=new Set(rules.map(r=>r.sourceId));
  const preserved=character.proficiencies.filter(g=>!isManagedSource(g.source.id,character,known));
  const grants:ProficiencyGrant[]=[...preserved];
  for(const [i,p] of character.classProgression.entries()){
    const key=p.classId.replace(/^classes\./,''); const cls=CLASS[key]; if(!cls) continue;
    const source={id:`class:${p.classId}`,name:index.catalogs.get('classes')?.records.find(r=>r.id===p.classId)?.name??p.classId};
    const initial=i===0;
    const saves=initial?SAVE_NAMES[key]??[]:key==='monk'&&p.levels>=14?['strength','dexterity','constitution','intelligence','wisdom','charisma']:[];
    for(const target of saves) grants.push({id:`${source.id}:save:${target}`,kind:'saving-throw',target:target as never,rank:'proficient',source});
    const multiclass:Record<string,{weapons:string[];armor:string[]}>={barbarian:{weapons:['martial'],armor:['shields']},bard:{weapons:[],armor:['light']},cleric:{weapons:[],armor:['light','medium','shields']},druid:{weapons:[],armor:['light','medium','shields']},fighter:{weapons:[],armor:['light','medium','heavy','shields']},monk:{weapons:[],armor:[]},paladin:{weapons:[],armor:['light','medium','shields']},ranger:{weapons:['simple','martial'],armor:['light','medium','shields']},rogue:{weapons:[],armor:['light']},sorcerer:{weapons:[],armor:[]},warlock:{weapons:[],armor:['light']},wizard:{weapons:[],armor:[]}}; const allowed=initial?cls:(multiclass[key]??{weapons:[],armor:[]});
    for(const w of allowed.weapons??[]) {
      const weapons=index.catalogs.get('weapons')?.records??[];
      const matches=weapons.filter(item=>{
        const simple=item.mechanics['is_simple']===true; const props=item.mechanics['properties'];
        const names=Array.isArray(props)?props.flatMap(p=>isRecord(p)&&isRecord(p['property'])&&typeof p['property']['name']==='string'?[p['property']['name']]:[]):[];
        return w.startsWith('item:')?item.name.toLowerCase()===w.slice(5).toLowerCase():w==='simple'?simple:w==='martial'?!simple:w==='martial-light'?!simple&&names.includes('Light'):
          w==='martial-finesse-light'?!simple&&(names.includes('Light')||names.includes('Finesse')):false;
      });
      for(const item of matches) grants.push({id:`${source.id}:weapon:${w}:${item.id}`,kind:'weapon',target:item.name,rank:'proficient',source});
    }
    for(const a of allowed.armor??[]) grants.push({id:`${source.id}:armor:${a}`,kind:'armor-training',target:a as never,rank:'trained',source});
    if(key==='rogue') grants.push({id:`${source.id}:tool:thieves`,kind:'tool',target:'Thieves’ Tools',rank:'proficient',source});
  }
  if(character.background && isRecord(index.catalogs.get('backgrounds')?.records.find(r=>r.id===character.background!.id)?.mechanics['creation'])){const bg=getBackgroundGrant(character.background.id,index); for(const g of bg.proficiencyGrants) grants.push(g);}
  for(const choice of choices){const rule=rules.find(r=>r.sourceId===choice.sourceId); if(!rule) continue; for(const [n,s] of choice.selections.entries()){
    const source={id:rule.sourceId,name:rule.sourceId}; const target=resolveTarget(s.target,s.kind,index);
    if(s.kind==='skill') grants.push({id:`${rule.sourceId}:${n}`,kind:'skill',target:target as SkillName,rank:s.expertise?'expertise':'proficient',source});
    else grants.push({id:`${rule.sourceId}:${n}`,kind:'tool',target,rank:'proficient',source});
  }}
  validateProficiencyGrants(grants);
  const activeChoices=choices.filter(c=>known.has(c.sourceId));
  return {...character,proficiencies:grants,proficiencyChoices:activeChoices.map(c=>({...c,selections:c.selections.map(s=>({...s}))}))};
}

export function setCharacterProficiencyChoice(character:CharacterRecord,index:CharacterCatalogIndex,choice:CharacterProficiencyChoice):CharacterRecord{
  if(!choice||typeof choice!=='object') throw new CharacterProficiencyError('Escolha de proficiência malformada.','invalid-choice'); const rule=getCharacterProficiencyChoiceRules(character,index).find(r=>r.sourceId===choice.sourceId); if(!rule) throw new CharacterProficiencyError('Fonte de escolha de proficiência desconhecida.','invalid-choice');
  if(!choice||typeof choice.sourceId!=='string'||!Array.isArray(choice.selections)||choice.selections.length!==rule.count) throw new CharacterProficiencyError(`Escolha exatamente ${rule.count} opções para ${rule.sourceId}.`,'incomplete');
  const keys=choice.selections.map(s=>`${s.kind}:${s.target}`); if(new Set(keys).size!==keys.length) throw new CharacterProficiencyError('Uma escolha não pode repetir a mesma opção.','invalid-choice');
  for(const s of choice.selections){if(!s||typeof s.target!=='string'||s.expertise!==undefined&&typeof s.expertise!=='boolean') throw new CharacterProficiencyError('Escolha de proficiência malformada.','invalid-choice'); const allowedKind=rule.kind==='skill-or-tool'?s.kind==='skill'||s.kind==='tool':s.kind===rule.kind; if(!allowedKind||(rule.options!=='any-skill'&&rule.options!=='any-tool'&&rule.options!=='any-skill-or-tool'&&(!Array.isArray(rule.options)||!rule.options.includes(s.target)))) throw new CharacterProficiencyError('Opção não permitida por esta fonte.','invalid-choice'); if(s.expertise&&!rule.expertise) throw new CharacterProficiencyError('Esta fonte não concede Expertise.','invalid-choice'); if(s.expertise&&!character.proficiencies.some(g=>g.kind==='skill'&&g.target===s.target&&g.rank!=='half')) throw new CharacterProficiencyError('Expertise exige proficiência prévia na perícia.','prerequisite');}
  const old=character.proficiencyChoices??[]; const next=old.filter(c=>c.sourceId!==choice.sourceId).concat([{sourceId:choice.sourceId,selections:choice.selections.map(s=>({...s}))}]);
  return reconcileCharacterProficiencies({...character,proficiencyChoices:next},index);
}

export function validateCharacterProficiencyChoices(character:CharacterRecord,index:CharacterCatalogIndex,requireComplete:boolean):void{
  // Records written before F04-E keep their explicit F03-B grants and remain readable.
  if(character.proficiencyChoices===undefined) return;
  const rules=getCharacterProficiencyChoiceRules(character,index); const choices=character.proficiencyChoices??[];
  if(!Array.isArray(choices)||new Set(choices.map(c=>c?.sourceId)).size!==choices.length) throw new CharacterProficiencyError('Escolhas de proficiência duplicadas ou inválidas.','invalid-choice');
  for(const c of choices){const rule=rules.find(r=>r.sourceId===c.sourceId); if(!rule) throw new CharacterProficiencyError('Escolha armazenada para uma fonte não disponível.','invalid-choice'); setCharacterProficiencyChoice({...character,proficiencyChoices:choices.filter(x=>x.sourceId!==c.sourceId)},index,c);}
  if(requireComplete){const missing=rules.filter(r=>!choices.some(c=>c.sourceId===r.sourceId)); if(missing.length) throw new CharacterProficiencyError(`Escolhas obrigatórias pendentes: ${missing.map(r=>r.sourceId).join(', ')}.`,'incomplete');}
  const reconciled=reconcileCharacterProficiencies(character,index); validateProficiencyGrants(reconciled.proficiencies);
}
function resolveTarget(value:string,kind:'skill'|'tool',index:CharacterCatalogIndex):string{
 if(kind==='skill'){if(!(SKILL_NAMES as readonly string[]).includes(value)) throw new CharacterProficiencyError('Perícia inválida.','invalid-choice');return value;}
 const tools=index.catalogs.get('tools')?.records??[]; const rec=tools.find(t=>t.id===value||t.name===value); if(!rec) throw new CharacterProficiencyError('Ferramenta inexistente no catálogo.','missing-reference'); return rec.name;
}
function isManagedSource(id:string,_character:CharacterRecord,known:Set<string>):boolean{return known.has(id)||id.startsWith('class:')||id.startsWith('background:')||id.startsWith('species:')||id.startsWith('feat:')||id.startsWith('subclass:');}
function isRecord(v:unknown):v is Record<string,unknown>{return typeof v==='object'&&v!==null&&!Array.isArray(v);}
