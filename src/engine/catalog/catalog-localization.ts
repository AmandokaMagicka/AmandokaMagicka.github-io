import { CatalogLocaleBundle, CatalogRecord } from './catalog-types';

/** Resolves a locale value while keeping the SRD catalog as the mechanics source of truth. */
export function localizedCatalogName(record: CatalogRecord, locale?: CatalogLocaleBundle): string {
  return locale?.translations[`${record.id}.name`] ?? locale?.translations[record.id] ?? record.name;
}

/** Looks up a translation for a catalog field such as desc, higher_level, or a UI category label. */
export function localizedCatalogField(record: CatalogRecord, field: string, fallback: string, locale?: CatalogLocaleBundle): string {
  return locale?.translations[`${record.id}.${field}`] ?? fallback;
}

/** Localizes a named mechanic entry, using a stable record key first and a shared term as fallback. */
export function localizedCatalogEntry(
  record: CatalogRecord, entry: Record<string, unknown>, field: 'name' | 'desc', fallback: string, locale?: CatalogLocaleBundle,
): string {
  const key = typeof entry['key'] === 'string' ? entry['key'] : slug(String(entry['name'] ?? entry['type'] ?? ''));
  return locale?.translations[`${record.id}.${key}.${field}`]
    ?? locale?.translations[`terms.${slug(String(entry['name'] ?? entry['type'] ?? ''))}.${field}`]
    ?? fallback;
}

function slug(value: string): string {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}
