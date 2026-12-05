import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { validateCatalogFile } from '../../../engine/catalog/catalog-types';
import { MiniatureCatalog, validateMiniatureCatalog } from '../../../engine/characters/miniature-catalog';
import { PublicDataService } from '../services/public-data.service';

@Injectable({ providedIn: 'root' })
export class MiniatureCatalogService {
  private readonly publicData = inject(PublicDataService);
  private catalogPromise?: Promise<MiniatureCatalog>;

  load(): Promise<MiniatureCatalog> {
    this.catalogPromise ??= this.loadCatalog().catch((error: unknown) => {
      this.catalogPromise = undefined;
      throw error;
    });
    return this.catalogPromise;
  }

  private async loadCatalog(): Promise<MiniatureCatalog> {
    const mechanicalCategories = ['equipment', 'weapons', 'armor', 'shields', 'tools'] as const;
    const [rawMiniatures, rawSpecies, ...rawEquipment] = await Promise.all([
      firstValueFrom(this.publicData.loadCatalogJson<unknown>('character/miniature-components.json')),
      firstValueFrom(this.publicData.loadCatalogJson<unknown>('character/species.json')),
      ...mechanicalCategories.map((category) => firstValueFrom(this.publicData.loadCatalogJson<unknown>(`equipment/${category}.json`))),
    ]);
    const speciesCatalog = validateCatalogFile(rawSpecies, 'species');
    const equipmentRefs = new Set(rawEquipment.flatMap((rawCatalog, index) =>
      validateCatalogFile(rawCatalog, mechanicalCategories[index]).records.map((record) => `${record.category}:${record.id}`)));
    return validateMiniatureCatalog(rawMiniatures, { speciesIds: new Set(speciesCatalog.records.map((record) => record.id)), equipmentRefs });
  }
}
