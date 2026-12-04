import { CatalogRecord } from '../catalog/catalog-types';
import { CharacterSpell } from './character';
import { validateSpellSelectionRules } from './spell-selection';

const catalog = (id: string, level: number, lists = ['wizard']) => ({ id, name: id, category: 'spells', mechanics: { level, lists }, source: { documentId: 'srd', reference: 'SRD 5.2.1' }, relationships: [], execution: 'supported' }) as CatalogRecord;
const pick = (id: string, kind: CharacterSpell['kind'] = 'spellbook'): CharacterSpell => ({ spell: { id, category: 'spells' }, kind, source: { id: 'class:classes.wizard', name: 'Mago' }, ability: 'intelligence' });

describe('F04-G.2 spell selection rules', () => {
  const wizard = [{ classId: 'classes.wizard', levels: 1 }];
  it('accepts catalog spells from class list within the available circle', () => {
    expect(() => validateSpellSelectionRules([pick('spells.magic-missile')], wizard, [catalog('spells.magic-missile', 1)])).not.toThrow();
  });
  it('rejects missing catalog entries, wrong lists, circles, and cantrip/category mismatch', () => {
    expect(() => validateSpellSelectionRules([pick('spells.nope')], wizard, [])).toThrow('inexistente');
    expect(() => validateSpellSelectionRules([pick('spells.other')], wizard, [catalog('spells.other', 1, ['cleric'])])).toThrow('não pertence');
    expect(() => validateSpellSelectionRules([pick('spells.high')], wizard, [catalog('spells.high', 2)])).toThrow('círculo disponível');
    expect(() => validateSpellSelectionRules([pick('spells.cantrip')], wizard, [catalog('spells.cantrip', 0)])).toThrow('categoria selecionada');
  });
  it('enforces wizard spellbook size and mandatory initial choices', () => {
    expect(() => validateSpellSelectionRules([], wizard, [], true)).toThrow('pendentes');
    const six = Array.from({ length: 6 }, (_, i) => pick(`spells.${i}`));
    const cantrips = Array.from({ length: 3 }, (_, i) => pick(`spells.c${i}`, 'cantrip'));
    const all = [...six, ...cantrips];
    expect(() => validateSpellSelectionRules(all, wizard, all.map(s => catalog(s.spell.id, s.kind === 'cantrip' ? 0 : 1)), true)).not.toThrow();
    expect(() => validateSpellSelectionRules([...all, pick('spells.extra')], wizard, [...all.map(s => catalog(s.spell.id, s.kind === 'cantrip' ? 0 : 1)), catalog('spells.extra', 1)])).toThrow('excede');
  });

  it('uses the SRD catalog class list and class-table limits for prepared spell selections', () => {
    const wizardRecord = { id:'classes.wizard', name:'Wizard', category:'classes', mechanics:{ features:[
      { name:'Cantrips', data_for_class_table:[{level:1,column_value:'3'}] },
      { name:'Prepared Spells', data_for_class_table:[{level:1,column_value:'4'}] },
    ] }, source:{documentId:'srd',reference:'srd'}, relationships:[], execution:'supported' } as unknown as CatalogRecord;
    const spells = Array.from({length:5},(_,i)=>({ ...catalog(`spells.p${i}`,1), mechanics:{level:1,classes:[{name:'Wizard'}]} }));
    const prepared = spells.map(spell=>({ ...pick(spell.id,'prepared'), source:{id:'class:classes.wizard',name:'Wizard'} }));
    expect(() => validateSpellSelectionRules(prepared, wizard, spells, false, [wizardRecord])).toThrow('excede o limite de 4');
    const wrongList = { ...spells[0], mechanics:{level:1,classes:[{name:'Cleric'}]} };
    expect(() => validateSpellSelectionRules([prepared[0]], wizard, [wrongList], false, [wizardRecord])).toThrow('não pertence');
  });

  it('accepts Bard Magical Secrets from the permitted expanded lists only at Bard 10+', () => {
    const bard=[{classId:'classes.bard',levels:10}];
    const clericSpell={...catalog('spells.revify',3,['cleric']),mechanics:{level:3,classes:[{name:'Cleric'}]}} as CatalogRecord;
    const choice:CharacterSpell={spell:{id:'spells.revify',category:'spells'},kind:'prepared',source:{id:'class:classes.bard',name:'Bard'},ability:'charisma',spellList:'Cleric',classFeatureChoice:'magical-secrets'};
    expect(()=>validateSpellSelectionRules([choice],bard,[clericSpell])).not.toThrow();
    expect(()=>validateSpellSelectionRules([choice],[{classId:'classes.bard',levels:9}],[clericSpell])).toThrow('não pertence');
  });

  it('requires correctly circled Warlock Mystic Arcanum selections to complete the character', () => {
    const warlock=[{classId:'classes.warlock',levels:11}];
    const spell={...catalog('spells.circle-of-death',6,['warlock']),mechanics:{level:6,classes:[{name:'Warlock'}]}} as CatalogRecord;
    const choice:CharacterSpell={spell:{id:'spells.circle-of-death',category:'spells'},kind:'feature',source:{id:'class:classes.warlock',name:'Warlock'},ability:'charisma',classFeatureChoice:'mystic-arcanum-6'};
    expect(()=>validateSpellSelectionRules([choice],warlock,[spell],true)).not.toThrow();
    expect(()=>validateSpellSelectionRules([],warlock,[spell],true)).toThrow('Mystic Arcanum');
    expect(()=>validateSpellSelectionRules([{...choice,classFeatureChoice:'mystic-arcanum-7'}],warlock,[spell],false)).toThrow('Mystic Arcanum');
  });

  it('validates Cleric Thaumaturge and Druid Magician extra cantrip choices', () => {
    const clericSpell={...catalog('spells.guidance',0,['cleric']),mechanics:{level:0,classes:[{name:'Cleric'}]}} as CatalogRecord;
    const choice:CharacterSpell={spell:{id:'spells.guidance',category:'spells'},kind:'cantrip',source:{id:'class:classes.cleric',name:'Cleric'},ability:'wisdom',classFeatureChoice:'divine-order-thaumaturge'};
    expect(()=>validateSpellSelectionRules([choice],[{classId:'classes.cleric',levels:1}],[clericSpell])).not.toThrow();
    expect(()=>validateSpellSelectionRules([{...choice,ability:'intelligence'}],[{classId:'classes.cleric',levels:1}],[clericSpell])).toThrow('Sabedoria');
    const druidSpell={...catalog('spells.druidcraft',0,['druid']),mechanics:{level:0,classes:[{name:'Druid'}]}} as CatalogRecord;
    expect(()=>validateSpellSelectionRules([{...choice,spell:{id:'spells.druidcraft',category:'spells'},source:{id:'class:classes.druid',name:'Druid'},classFeatureChoice:'primal-order-magician'}],[{classId:'classes.druid',levels:1}],[druidSpell])).not.toThrow();
  });
});
