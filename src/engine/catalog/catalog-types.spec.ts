import { validateCatalogFile, validateCatalogLocale, validateCatalogManifest, validateCatalogReferences } from './catalog-types';

const record = (id: string, relationships: string[] = []) => ({
  id, name: id, category: 'species', mechanics: { size: 'Medium' },
  source: { documentId: 'srd-5.2.1', reference: 'https://www.dndbeyond.com/srd' }, relationships, execution: 'pending',
});

describe('SRD catalog validation', () => {
  it('validates a versioned manifest and category file', () => {
    expect(validateCatalogManifest({ formatVersion: 1, sourceVersion: 'SRD 5.2.1', catalogs: { species: { path: 'character/species.json', count: 1 } } }).catalogs.species?.count).toBe(1);
    expect(validateCatalogFile({ formatVersion: 1, category: 'species', records: [record('species.human')] }).records).toHaveLength(1);
  });

  it('rejects unsupported versions, malformed records, duplicate identifiers and bad paths', () => {
    expect(() => validateCatalogManifest({ formatVersion: 2, sourceVersion: 'SRD 5.2.1', catalogs: {} })).toThrow();
    expect(() => validateCatalogManifest({ formatVersion: 1, sourceVersion: 'SRD 5.2.1', catalogs: { species: { path: '../x.json', count: 1 } } })).toThrow();
    expect(() => validateCatalogFile({ formatVersion: 1, category: 'species', records: [record('species.human'), record('species.human')] })).toThrow();
    expect(() => validateCatalogFile({ formatVersion: 1, category: 'spells', records: [record('spell.magic')] })).toThrow();
  });

  it('checks relationship IDs across catalog files', () => {
    const first = validateCatalogFile({ formatVersion: 1, category: 'species', records: [record('species.human', ['feat.alert'])] });
    const second = validateCatalogFile({ formatVersion: 1, category: 'feats', records: [{ ...record('feat.alert'), category: 'feats' }] });
    expect(() => validateCatalogReferences([first])).toThrow('species.human -> feat.alert');
    expect(() => validateCatalogReferences([first, second])).not.toThrow();
    expect(() => validateCatalogReferences([first, validateCatalogFile({ formatVersion: 1, category: 'feats', records: [{ ...record('species.human'), category: 'feats' }] })]))
      .toThrow('Identificador duplicado entre catálogos');
  });

  it('validates translations separately from stable catalog IDs', () => {
    const locale = validateCatalogLocale({ formatVersion: 1, locale: 'pt-BR', categoryLabels: { skills: 'Perícias' }, translations: { 'skills.acrobatics': 'Acrobacia' } });
    expect(locale.translations['skills.acrobatics']).toBe('Acrobacia');
    expect(() => validateCatalogLocale({ formatVersion: 2, locale: 'pt-BR', categoryLabels: {}, translations: {} })).toThrow();
  });
});
