import { CatalogRecord } from '../catalog/catalog-types';
import { CharacterSpell } from './character';
import { deriveClassFeatureSpells, deriveSpeciesSpellGrants, deriveSubclassSpellGrants, deriveWizardFeatureSpells, reconcileSpecialSpellGrants, SpecialSpellGrantRule, specialSpellResources } from './special-spells';

const record = (id: string, level: number, classes: string[] = ['Wizard']): CatalogRecord => ({ id, name: id, category: 'spells', mechanics: { level, classes: classes.map(name => ({ name })) }, source: { documentId: 'srd-5.2.1', reference: 'SRD 5.2.1' }, relationships: [], execution: 'supported' });
const catalog = [record('spells.light',0), record('spells.mage-hand',0), record('spells.shield',1), record('spells.fireball',3,['Sorcerer','Wizard'])];
const selection = (id: string, ability: CharacterSpell['ability'], list = 'Wizard'): CharacterSpell => ({ spell:{id,category:'spells'}, kind:'feature', source:{id:'choice',name:'Choice'}, ability, spellList:list });

describe('F04-G.6 special spell grants', () => {
  it('reconciles automatic and selected grants with always-prepared and limited free casting data', () => {
    const rule: SpecialSpellGrantRule = { source:{id:'feat:magic-initiate',name:'Magic Initiate'}, choices:{count:3,spellLists:['Wizard'],levels:[0,1],allowCantrips:true}, castingAbility:'choose', abilityChoices:['intelligence','wisdom','charisma'], alwaysPrepared:true, freeCasting:{maximum:1,recovery:'longRest',canUseSpellSlots:true} };
    const chosen = [selection('spells.light','charisma'),selection('spells.mage-hand','charisma'),selection('spells.shield','charisma')];
    const granted = reconcileSpecialSpellGrants([], [rule], {'feat:magic-initiate':chosen}, catalog, 1);
    expect(granted).toHaveLength(3);
    expect(granted[2]).toMatchObject({source:{id:'grant:feat:magic-initiate'},ability:'charisma',alwaysPrepared:true,freeCasting:{maximum:1,current:1,recovery:'longRest',canUseSpellSlots:true}});
  });

  it('validates chosen list, spell level, prerequisites, ability and choice count', () => {
    const rule: SpecialSpellGrantRule = { source:{id:'species:lineage',name:'Lineage'}, minimumCharacterLevel:3, choices:{count:1,spellLists:['Wizard'],levels:[1]}, castingAbility:'choose', abilityChoices:['intelligence','wisdom','charisma'] };
    expect(() => reconcileSpecialSpellGrants([], [rule], {'species:lineage':[selection('spells.shield','wisdom')]}, catalog, 2)).toThrow('exige nível 3');
    expect(() => reconcileSpecialSpellGrants([], [rule], {'species:lineage':[selection('spells.fireball','wisdom')]}, catalog, 3)).toThrow('não é elegível');
    expect(() => reconcileSpecialSpellGrants([], [rule], {'species:lineage':[selection('spells.shield','strength' as never)]}, catalog, 3)).toThrow('Atributo');
    expect(() => reconcileSpecialSpellGrants([], [rule], {'species:lineage':[]}, catalog, 3)).toThrow('exige 1 escolha');
  });

  it('preserves valid partial feat choices on drafts and grants spells once all choices are complete', () => {
    const rule: SpecialSpellGrantRule = { source:{id:'feat:magic-initiate:Wizard',name:'Magic Initiate (Wizard)'}, choices:{count:3,spellLists:['Wizard'],levels:[0,1],allowCantrips:true}, castingAbility:'choose', abilityChoices:['intelligence','wisdom','charisma'], alwaysPrepared:true, alwaysPreparedLevels:[1] };
    const partial = [selection('spells.light','intelligence'), selection('spells.mage-hand','intelligence')].map(item => ({...item,source:{id:'choice:feat:magic-initiate:Wizard',name:'Magic Initiate (Wizard)'} }));
    expect(reconcileSpecialSpellGrants(partial,[rule],{'feat:magic-initiate:Wizard':partial},catalog,1,true)).toEqual(partial);
    expect(() => reconcileSpecialSpellGrants(partial,[rule],{'feat:magic-initiate:Wizard':partial},catalog,1)).toThrow('exige 3 escolha(s)');
    const all=[...partial,{...selection('spells.shield','intelligence'),source:partial[0].source}];
    expect(reconcileSpecialSpellGrants(all,[rule],{'feat:magic-initiate:Wizard':all},catalog,1,true).map(item=>item.source.id))
      .toEqual(['grant:feat:magic-initiate:Wizard','grant:feat:magic-initiate:Wizard','grant:feat:magic-initiate:Wizard']);
    expect(() => reconcileSpecialSpellGrants([...all,all[0]],[rule],{'feat:magic-initiate:Wizard':[...all,all[0]]},catalog,1,true)).toThrow('exige 3 escolha(s)');
  });

  it('keeps grants from distinct sources for the same spell, drops stale grants, and rejects duplicates per source', () => {
    const a: SpecialSpellGrantRule = {source:{id:'subclass:one',name:'Subclass One'},spellIds:['spells.shield'],castingAbility:'intelligence',alwaysPrepared:true};
    const b: SpecialSpellGrantRule = {source:{id:'species:two',name:'Species Two'},spellIds:['spells.shield'],castingAbility:'charisma',freeCasting:{maximum:1,recovery:'longRest',canUseSpellSlots:true}};
    const other: CharacterSpell = {spell:{id:'spells.fireball',category:'spells'},kind:'prepared',source:{id:'class:classes.wizard',name:'Wizard'},ability:'intelligence'};
    const reconciled = reconcileSpecialSpellGrants([other], [a,b], {}, catalog, 5);
    expect(reconciled.map(x=>x.source.id)).toEqual(['class:classes.wizard','grant:subclass:one','grant:species:two']);
    expect(() => reconcileSpecialSpellGrants([], [{...a,spellIds:['spells.shield','spells.shield']}], {}, catalog, 5)).toThrow('duplicada');
    expect(reconcileSpecialSpellGrants(reconciled, [], {}, catalog, 5)).toEqual([other]);
  });

  it('derives always-prepared subclass spell-table grants only after their class-level thresholds', () => {
    const subclass: CatalogRecord = { id:'subclasses.life-domain', name:'Life Domain', category:'subclasses', mechanics:{
      subclass_of:{name:'Cleric'}, features:[{name:'Life Domain Spells',desc:'Always have listed spells prepared.\n|Cleric Level|Prepared Spells|\n|---|---|\n|3|Aid, Bless|\n|5|Revivify|'}],
    }, source:{documentId:'srd',reference:'srd'}, relationships:[], execution:'supported' };
    const spells=[{...record('spells.aid',2,['Cleric']),name:'Aid'},{...record('spells.bless',1,['Cleric']),name:'Bless'},{...record('spells.revivify',3,['Cleric']),name:'Revivify'}];
    expect(deriveSubclassSpellGrants([{classId:'classes.cleric',levels:3,subclassId:'subclasses.life-domain'}],[subclass],spells).map(s=>s.spell.id))
      .toEqual(['spells.aid','spells.bless']);
  });

  it('derives species lineage grants, chosen casting ability, free-use limits and character-level unlocks', () => {
    const elf: CatalogRecord = { id:'species.elf', name:'Elf', category:'species', mechanics:{traits:[{name:'Elven Lineage',desc:'Table: Elven Lineages\n|Lineage|Level 1|Level 3|Level 5|\n|---|---|---|---|\n|Drow|You know *Dancing Lights* cantrip.|Faerie Fire|Darkness|'}]},source:{documentId:'srd',reference:'srd'},relationships:[],execution:'supported' };
    const spells=['Dancing Lights','Faerie Fire','Darkness'].map((name,i)=>({ ...record(`spells.${name.toLowerCase().replaceAll(' ','-')}`,i===0?0:i===1?1:2,['Wizard']),name }));
    const grants=deriveSpeciesSpellGrants({id:'species.elf',category:'species',choices:{lineage:'Drow',spellAbility:'charisma'}},3,[elf],spells);
    expect(grants.map(item=>item.spell.id)).toEqual(['spells.dancing-lights','spells.faerie-fire']);
    expect(grants[1]).toMatchObject({ability:'charisma',alwaysPrepared:true,freeCasting:{maximum:1,current:1,recovery:'longRest',canUseSpellSlots:true}});
  });

  it('derives level 18 Spell Mastery as unlimited and level 20 Signature Spells with short/long-rest uses', () => {
    const book: CharacterSpell[] = [
      {spell:{id:'spells.shield',category:'spells'},kind:'spellbook',source:{id:'class:classes.wizard',name:'Wizard'},ability:'intelligence',classFeatureChoice:'spell-mastery'},
      {spell:{id:'spells.magic-missile',category:'spells'},kind:'spellbook',source:{id:'class:classes.wizard',name:'Wizard'},ability:'intelligence',classFeatureChoice:'spell-mastery'},
      {spell:{id:'spells.fireball',category:'spells'},kind:'spellbook',source:{id:'class:classes.wizard',name:'Wizard'},ability:'intelligence',classFeatureChoice:'signature-spell'},
      {spell:{id:'spells.counterspell',category:'spells'},kind:'spellbook',source:{id:'class:classes.wizard',name:'Wizard'},ability:'intelligence',classFeatureChoice:'signature-spell'},
    ];
    const catalog=[
      {...record('spells.shield',1),name:'Shield',mechanics:{level:1,casting_time:'action'}},
      {...record('spells.magic-missile',2),name:'Magic Missile',mechanics:{level:2,casting_time:'action'}},
      {...record('spells.fireball',3),name:'Fireball',mechanics:{level:3,casting_time:'action'}},
      {...record('spells.counterspell',3),name:'Counterspell',mechanics:{level:3,casting_time:'reaction'}},
    ];
    const generated=deriveWizardFeatureSpells([{classId:'classes.wizard',levels:20}],book,catalog);
    expect(generated.filter(item=>item.source.id.endsWith('spell-mastery'))).toHaveLength(2);
    expect(generated.filter(item=>item.source.id.endsWith('spell-mastery')).every(item=>item.freeCasting?.unlimited)).toBe(true);
    const signature=generated.filter(item=>item.source.id.endsWith('signature-spells'));
    expect(signature).toHaveLength(2);
    expect(specialSpellResources(signature).every(resource=>resource.recovery.shortRest==='all' && resource.recovery.longRest==='all')).toBe(true);
    expect(()=>deriveWizardFeatureSpells([{classId:'classes.wizard',levels:17}],book,catalog)).toThrow('nível 18');
  });

  it('derives fixed Druid and Bard spells and Warlock arcanum at SRD levels', () => {
    const extended=[...catalog,
      {...record('spells.speak-with-animals',1,['Druid','Warlock']),name:'Speak with Animals'},
      {...record('spells.power-word-heal',9,['Bard']),name:'Power Word Heal'},
      {...record('spells.power-word-kill',9,['Bard']),name:'Power Word Kill'},
      {...record('spells.circle-of-death',6,['Warlock']),name:'Circle of Death'},
      {...record('spells.finger-of-death',7,['Warlock']),name:'Finger of Death'},
      {...record('spells.contact-other-plane',5,['Warlock']),name:'Contact Other Plane'},
    ];
    const automatic=deriveClassFeatureSpells([{classId:'classes.druid',levels:1},{classId:'classes.bard',levels:20}],[],extended);
    expect(automatic.map(item=>item.spell.id)).toEqual(['spells.speak-with-animals','spells.power-word-heal','spells.power-word-kill']);
    expect(automatic[0]).toMatchObject({ability:'wisdom',alwaysPrepared:true});
    const choices:CharacterSpell[]=[
      {spell:{id:'spells.circle-of-death',category:'spells'},kind:'feature',source:{id:'class:classes.warlock',name:'Warlock'},ability:'charisma',classFeatureChoice:'mystic-arcanum-6'},
      {spell:{id:'spells.finger-of-death',category:'spells'},kind:'feature',source:{id:'class:classes.warlock',name:'Warlock'},ability:'charisma',classFeatureChoice:'mystic-arcanum-7'},
    ];
    expect(deriveClassFeatureSpells([{classId:'classes.warlock',levels:13}],choices,extended).filter(item=>item.source.id.includes('mystic-arcanum'))).toMatchObject([
      {spell:{id:'spells.circle-of-death'},freeCasting:{maximum:1,current:1,recovery:'longRest',canUseSpellSlots:false}},
      {spell:{id:'spells.finger-of-death'},freeCasting:{maximum:1,current:1,recovery:'longRest',canUseSpellSlots:false}},
    ]);
    expect(()=>deriveClassFeatureSpells([{classId:'classes.warlock',levels:10}],choices,extended)).toThrow('nível 11');
    expect(deriveClassFeatureSpells([{classId:'classes.warlock',levels:9}],[],extended).find(item=>item.spell.id==='spells.contact-other-plane'))
      .toMatchObject({alwaysPrepared:true,freeCasting:{maximum:1,current:1,recovery:'longRest',canUseSpellSlots:true}});
  });

  it('validates Lore Magical Discoveries as two always-prepared choices from the expanded lists', () => {
    const spells=[{...record('spells.shield',1,['Wizard']),name:'Shield'},{...record('spells.light',0,['Cleric']),name:'Light'}];
    const choices:CharacterSpell[]=spells.map(spell=>({spell:{id:spell.id,category:'spells'},kind:'feature',source:{id:'subclass:subclasses.college-of-lore',name:'College of Lore'},ability:'charisma',classFeatureChoice:'magical-discovery'}));
    const grants=deriveClassFeatureSpells([{classId:'classes.bard',levels:6,subclassId:'subclasses.college-of-lore'}],choices,spells);
    expect(grants).toHaveLength(2);
    expect(grants.every(item=>item.alwaysPrepared && item.source.id==='grant:subclass:subclasses.college-of-lore:magical-discovery')).toBe(true);
    expect(()=>deriveClassFeatureSpells([{classId:'classes.bard',levels:6,subclassId:'subclasses.college-of-lore'}],[{...choices[0],source:{id:'subclass:subclasses.college-of-lore',name:'Lore'},ability:'intelligence'}],spells)).toThrow('atributo Carisma');
  });

  it('models Paladin’s Smite, Faithful Steed, and Ranger Favored Enemy free casts', () => {
    const spells=[
      {...record('spells.divine-smite',1,['Paladin']),name:'Divine Smite'},
      {...record('spells.find-steed',2,['Paladin']),name:'Find Steed'},
      {...record('spells.hunters-mark',1,['Ranger']),name:'Hunter’s Mark'},
    ];
    const grants=deriveClassFeatureSpells([{classId:'classes.paladin',levels:5},{classId:'classes.ranger',levels:13}],[],spells);
    expect(grants).toMatchObject([
      {spell:{id:'spells.divine-smite'},alwaysPrepared:true,freeCasting:{maximum:1,recovery:'longRest',canUseSpellSlots:true}},
      {spell:{id:'spells.find-steed'},alwaysPrepared:true,freeCasting:{maximum:1,recovery:'longRest',canUseSpellSlots:true}},
      {spell:{id:'spells.hunters-mark'},alwaysPrepared:true,freeCasting:{maximum:5,recovery:'longRest',canUseSpellSlots:true}},
    ]);
    expect(deriveClassFeatureSpells([{classId:'classes.paladin',levels:4},{classId:'classes.ranger',levels:4}],[],spells).map(item=>item.spell.id))
      .toEqual(['spells.divine-smite','spells.hunters-mark']);
  });
});
