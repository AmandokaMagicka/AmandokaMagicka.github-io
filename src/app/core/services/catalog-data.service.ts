import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { CATALOG_CATEGORIES, CATALOG_LOCALES, CatalogCategory, CatalogFile, CatalogLocale, CatalogLocaleBundle, CatalogManifest, DEFAULT_CATALOG_LOCALE, validateCatalogFile, validateCatalogLocale, validateCatalogManifest, validateCatalogReferences } from '../../../engine/catalog/catalog-types';
import { PublicDataService } from './public-data.service';

@Injectable({ providedIn: 'root' })
export class CatalogDataService {
  private readonly publicData = inject(PublicDataService);

  async loadBundle(locale: CatalogLocale = DEFAULT_CATALOG_LOCALE): Promise<{ manifest: CatalogManifest; catalogs: ReadonlyMap<CatalogCategory, CatalogFile>; locale: CatalogLocaleBundle }> {
    if (!(CATALOG_LOCALES as readonly string[]).includes(locale)) throw new Error(`Localidade não suportada: ${locale}.`);
    const [bundle, translations] = await Promise.all([this.loadCatalogBundle(), firstValueFrom(this.publicData.loadCatalogJson<unknown>(`locales/${locale}.json`)).then(validateCatalogLocale)]);
    if (translations.locale !== locale) throw new Error(`Arquivo de localidade incompatível: ${locale}.`);
    return { ...bundle, locale: translations };
  }

  private async loadCatalogBundle(): Promise<{ manifest: CatalogManifest; catalogs: ReadonlyMap<CatalogCategory, CatalogFile> }> {
    const manifest = validateCatalogManifest(await firstValueFrom(this.publicData.loadCatalogJson<unknown>('manifest.json')));
    const files = await Promise.all(CATALOG_CATEGORIES.flatMap((category) => {
      const entry = manifest.catalogs[category];
      if (!entry) return [];
      return [firstValueFrom(this.publicData.loadCatalogJson<unknown>(entry.path)).then((data) => {
        const file = validateCatalogFile(data, category);
        if (file.records.length !== entry.count) throw new Error(`Quantidade declarada divergente no catálogo ${category}.`);
        return file;
      })];
    }));
    validateCatalogReferences(files);
    return { manifest, catalogs: new Map(files.map((file) => [file.category, file])) };
  }

  async loadAll(): Promise<ReadonlyMap<CatalogCategory, CatalogFile>> {
    return (await this.loadCatalogBundle()).catalogs;
  }

  async load(category: CatalogCategory): Promise<CatalogFile> {
    const manifest = validateCatalogManifest(await firstValueFrom(this.publicData.loadCatalogJson<unknown>('manifest.json')));
    const entry = manifest.catalogs[category];
    if (!entry) throw new Error(`Catálogo não disponível: ${category}.`);
    const file = validateCatalogFile(await firstValueFrom(this.publicData.loadCatalogJson<unknown>(entry.path)), category);
    if (file.records.length !== entry.count) throw new Error(`Quantidade declarada divergente no catálogo ${category}.`);
    return file;
  }
}
