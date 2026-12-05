import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { CatalogLocaleBundle, CatalogRecord, validateCatalogLocale } from './catalog-types';
import { localizedCatalogEntry, localizedCatalogField, localizedCatalogName } from './catalog-localization';

const record: CatalogRecord = { id:'spells.guidance',name:'Guidance',category:'spells',mechanics:{desc:'You touch a willing creature.'},
  source:{documentId:'srd-5.2.1',reference:'SRD 5.2.1'},relationships:[],execution:'pending' };
const pt: CatalogLocaleBundle = {formatVersion:1,locale:'pt-BR',categoryLabels:{spells:'Magias'},translations:{
  'spells.guidance':'Orientação','spells.guidance.desc':'Você toca uma criatura voluntária.',
  'spells.guidance.feature-guidance.name':'Orientação','terms.darkvision.name':'Visão no Escuro',
}};

describe('catalog localization', () => {
  it('uses stable catalog identifiers for translated names and fields while preserving raw records', () => {
    expect(localizedCatalogName(record,pt)).toBe('Orientação');
    expect(localizedCatalogField(record,'desc',String(record.mechanics['desc']),pt)).toBe('Você toca uma criatura voluntária.');
    expect(record.name).toBe('Guidance');
  });

  it('translates named mechanic entries and falls back to source text when no translation exists', () => {
    expect(localizedCatalogEntry(record,{key:'feature-guidance',name:'Guidance'},'name','Guidance',pt)).toBe('Orientação');
    expect(localizedCatalogEntry(record,{name:'Darkvision'},'name','Darkvision',pt)).toBe('Visão no Escuro');
    expect(localizedCatalogName(record)).toBe('Guidance');
    expect(localizedCatalogField(record,'desc','Original')).toBe('Original');
  });

  it('ships a validated pt-BR default locale and a complete Portuguese spell-name map', () => {
    const locale=validateCatalogLocale(JSON.parse(readFileSync(join(process.cwd(),'public/data/locales/pt-BR.json'),'utf8')));
    const spells=JSON.parse(readFileSync(join(process.cwd(),'public/data/spells/spells.json'),'utf8')) as {records:CatalogRecord[]};
    expect(locale.locale).toBe('pt-BR');
    expect(spells.records.filter(spell=>!locale.translations[`${spell.id}.name`]&&!locale.translations[spell.id])).toEqual([]);
  });

  it('localizes every catalog name used in the character creator, including equipment choices', () => {
    const locale=validateCatalogLocale(JSON.parse(readFileSync(join(process.cwd(),'public/data/locales/pt-BR.json'),'utf8')));
    const manifest=JSON.parse(readFileSync(join(process.cwd(),'public/data/manifest.json'),'utf8')) as {catalogs:Record<string,{path:string}>};
    const creatorCategories=['species','classes','subclasses','backgrounds','feats','skills','languages','weapons','armor','shields','tools','equipment','spells'];
    const missing=creatorCategories.flatMap(category=>{
      const file=JSON.parse(readFileSync(join(process.cwd(),'public/data',manifest.catalogs[category].path),'utf8')) as {records:CatalogRecord[]};
      return file.records.filter(item=>!locale.translations[`${item.id}.name`]&&!locale.translations[item.id]).map(item=>`${item.id} (${item.name})`);
    });
    expect(missing).toEqual([]);
    const english=validateCatalogLocale(JSON.parse(readFileSync(join(process.cwd(),'public/data/locales/en-US.json'),'utf8')));
    expect(english.locale).toBe('en-US');
  });
});
