export const CATALOG_FORMAT_VERSION = 1;

export const CATALOG_CATEGORIES = [
  'species', 'classes', 'subclasses', 'backgrounds', 'feats', 'skills', 'languages',
  'weapons', 'armor', 'shields', 'tools', 'equipment', 'spells', 'monsters', 'damage-types',
] as const;

export type CatalogCategory = typeof CATALOG_CATEGORIES[number];

export const DEFAULT_CATALOG_LOCALE = 'pt-BR';
export const CATALOG_LOCALES = ['pt-BR', 'en-US'] as const;
export type CatalogLocale = typeof CATALOG_LOCALES[number];

export interface CatalogSource {
  documentId: string;
  reference: string;
  section?: string;
  page?: number;
}

export interface CatalogRecord {
  id: string;
  name: string;
  category: CatalogCategory;
  mechanics: Record<string, unknown>;
  source: CatalogSource;
  relationships: string[];
  execution: 'supported' | 'pending';
}

export interface CatalogFile {
  formatVersion: number;
  category: CatalogCategory;
  records: CatalogRecord[];
}

export interface CatalogManifest {
  formatVersion: number;
  sourceVersion: string;
  catalogs: Partial<Record<CatalogCategory, { path: string; count: number }>>;
}

export interface CatalogLocaleBundle {
  formatVersion: number;
  locale: string;
  categoryLabels: Record<string, string>;
  translations: Record<string, string>;
}

export function validateCatalogLocale(value: unknown): CatalogLocaleBundle {
  if (!isRecord(value) || value['formatVersion'] !== CATALOG_FORMAT_VERSION
      || typeof value['locale'] !== 'string' || !value['locale'].trim()
      || !isStringMap(value['categoryLabels']) || !isStringMap(value['translations'])) {
    throw new Error('Arquivo de traduções de catálogo inválido ou incompatível.');
  }
  return value as unknown as CatalogLocaleBundle;
}

export function validateCatalogManifest(value: unknown): CatalogManifest {
  if (!isRecord(value) || value['formatVersion'] !== CATALOG_FORMAT_VERSION
      || typeof value['sourceVersion'] !== 'string' || !isRecord(value['catalogs'])) {
    throw new Error('Manifesto de catálogos inválido ou incompatível.');
  }
  for (const [category, item] of Object.entries(value['catalogs'])) {
    if (!isCatalogCategory(category) || !isRecord(item)
      || typeof item['path'] !== 'string' || !/^[a-z0-9/-]+\.json$/.test(item['path'])
      || !Number.isInteger(item['count']) || (item['count'] as number) < 0) {
      throw new Error(`Entrada inválida no manifesto: ${category}.`);
    }
  }
  return value as unknown as CatalogManifest;
}

export function validateCatalogFile(value: unknown, expectedCategory?: CatalogCategory): CatalogFile {
  if (!isRecord(value) || value['formatVersion'] !== CATALOG_FORMAT_VERSION
      || !isCatalogCategory(value['category']) || !Array.isArray(value['records'])) {
    throw new Error('Arquivo de catálogo inválido ou incompatível.');
  }
  const category = value['category'];
  if (expectedCategory && category !== expectedCategory) throw new Error('Categoria do arquivo não corresponde ao manifesto.');
  const ids = new Set<string>();
  for (const record of value['records']) {
    if (!isRecord(record) || typeof record['id'] !== 'string' || !/^[a-z0-9][a-z0-9._-]*$/.test(record['id'])
        || ids.has(record['id']) || typeof record['name'] !== 'string' || !record['name'].trim()
        || record['category'] !== category || !isRecord(record['mechanics'])
        || !isRecord(record['source']) || typeof record['source']['documentId'] !== 'string'
        || typeof record['source']['reference'] !== 'string' || !Array.isArray(record['relationships'])
        || !record['relationships'].every((id) => typeof id === 'string')
        || !['supported', 'pending'].includes(record['execution'] as string)) {
      throw new Error(`Registro inválido ou identificador duplicado no catálogo ${category}.`);
    }
    ids.add(record['id']);
  }
  return value as unknown as CatalogFile;
}

export function validateCatalogReferences(files: readonly CatalogFile[]): void {
  const allIds = new Set<string>();
  for (const file of files) for (const record of file.records) {
    if (allIds.has(record.id)) throw new Error(`Identificador duplicado entre catálogos: ${record.id}.`);
    allIds.add(record.id);
  }
  for (const file of files) for (const record of file.records) for (const reference of record.relationships) {
    if (!allIds.has(reference)) throw new Error(`Referência de catálogo inexistente: ${record.id} -> ${reference}.`);
  }
}

function isCatalogCategory(value: unknown): value is CatalogCategory {
  return typeof value === 'string' && (CATALOG_CATEGORIES as readonly string[]).includes(value);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isStringMap(value: unknown): value is Record<string, string> {
  return isRecord(value) && Object.entries(value).every(([key, text]) => key.length > 0 && typeof text === 'string');
}
