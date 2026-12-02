import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { CATALOG_CATEGORIES, CatalogCategory, CatalogFile, CatalogManifest, validateCatalogFile, validateCatalogManifest, validateCatalogReferences } from '../../../engine/catalog/catalog-types';
import { PublicDataService } from './public-data.service';

@Injectable({ providedIn: 'root' })
export class CatalogDataService {
  private readonly publicData = inject(PublicDataService);

  async loadBundle(): Promise<{ manifest: CatalogManifest; catalogs: ReadonlyMap<CatalogCategory, CatalogFile> }> {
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
    return (await this.loadBundle()).catalogs;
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
