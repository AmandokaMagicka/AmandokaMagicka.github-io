import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { MINIATURE_COMPONENT_TYPES } from '../../../engine/characters/miniature-appearance';
import { MiniatureCatalog } from '../../../engine/characters/miniature-catalog';
import { PUBLIC_DATA_BASE_URL } from '../services/public-data.service';
import { MiniatureCatalogService } from './miniature-catalog.service';

const catalog: MiniatureCatalog = {
  formatVersion: 1,
  coordinateSystem: { canvasWidth: 1024, canvasHeight: 1024, unit: 'px', anchorUnit: 'normalized', origin: 'top-left' },
  standardAnchors: ['neck'],
  availableImagePaths: [],
  bodyTypes: [{ id: 'humanoid-standard', name: 'Humanoide padrão' }],
  categories: Object.fromEntries(MINIATURE_COMPONENT_TYPES.map((category) => [category, []])) as unknown as MiniatureCatalog['categories'],
  incompatibilities: [],
};
catalog.categories.body = [{
  id: 'body.standard', name: 'Corpo', category: 'body', asset: { path: 'assets/miniatures/components/body/base.png', format: 'png', transparency: 'alpha' }, order: 10,
  availability: 'available', artworkStatus: 'pending', dimensions: { width: 1024, height: 1024 }, position: { x: 0, y: 0 },
  anchors: { neck: { x: 0.5, y: 0.23 } },
  compatibility: { speciesIds: ['species.human'], bodyTypeIds: ['humanoid-standard'], requiresComponentIds: [] },
}];
catalog.categories.armor = [{
  id: 'armor.leather', name: 'Armadura', category: 'armor',
  asset: { path: 'assets/miniatures/components/armor/leather.png', format: 'png', transparency: 'alpha' }, order: 90,
  availability: 'available', artworkStatus: 'pending', dimensions: { width: 1024, height: 1024 }, position: { x: 0, y: 0 },
  anchors: { neck: { x: 0.5, y: 0.23 } },
  compatibility: { speciesIds: ['species.human'], bodyTypeIds: ['humanoid-standard'], requiresComponentIds: [] },
  equipmentRefs: [{ category: 'armor', id: 'armor.leather-armor' }],
}];

function speciesFile(ids: string[]) {
  return { formatVersion: 1, category: 'species', records: ids.map((id) => ({ id, name: id, category: 'species', mechanics: {},
    source: { documentId: 'srd-2024', reference: 'official' }, relationships: [], execution: 'pending' })) };
}
function mechanicalFile(category: string, ids: string[]) {
  return { formatVersion: 1, category, records: ids.map((id) => ({ id, name: id, category, mechanics: {},
    source: { documentId: 'srd-2024', reference: 'official' }, relationships: [], execution: 'pending' })) };
}
const mechanicalCatalogs = [
  ['equipment', ['equipment.clothes-travelers', 'equipment.robe', 'equipment.holy-symbol-amulet']],
  ['weapons', ['weapons.shortsword']], ['armor', ['armor.leather-armor']], ['shields', ['shields.shield']], ['tools', []],
] as const;
function flushMechanicalCatalogs(http: HttpTestingController, omitId?: string): void {
  for (const [category, ids] of mechanicalCatalogs) {
    http.expectOne(`http://localhost:3000/data/equipment/${category}.json`).flush(mechanicalFile(category, ids.filter((id) => id !== omitId)));
  }
}

describe('MiniatureCatalogService', () => {
  let service: MiniatureCatalogService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), { provide: PUBLIC_DATA_BASE_URL, useValue: null }] });
    service = TestBed.inject(MiniatureCatalogService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => { http.verify(); TestBed.resetTestingModule(); });

  it('loads the Pages static JSON catalog and resolves species references from the existing catalog', async () => {
    const loading = service.load();
    http.expectOne('http://localhost:3000/data/character/miniature-components.json').flush(catalog);
    http.expectOne('http://localhost:3000/data/character/species.json').flush(speciesFile(['species.human']));
    flushMechanicalCatalogs(http);
    const result = await loading;
    expect(result.categories.body[0].id).toBe('body.standard');
    expect(result.categories.armor[0].equipmentRefs).toEqual([{ category: 'armor', id: 'armor.leather-armor' }]);
    expect(await service.load()).toBe(result);
  });

  it('rejects dangling species references and retries after an invalid response', async () => {
    const invalid = service.load();
    http.expectOne('http://localhost:3000/data/character/miniature-components.json').flush(catalog);
    http.expectOne('http://localhost:3000/data/character/species.json').flush(speciesFile(['species.elf']));
    flushMechanicalCatalogs(http);
    await expect(invalid).rejects.toThrow('Componente inválido');

    const retry = service.load();
    http.expectOne('http://localhost:3000/data/character/miniature-components.json').flush(catalog);
    http.expectOne('http://localhost:3000/data/character/species.json').flush(speciesFile(['species.human']));
    flushMechanicalCatalogs(http);
    await expect(retry).resolves.toMatchObject({ formatVersion: 1 });
  });

  it('rejects visual mappings to equipment IDs absent from the mechanical catalogs', async () => {
    const invalidCatalog = structuredClone(catalog);
    invalidCatalog.categories.armor = [{ ...invalidCatalog.categories.body[0], id: 'armor.example', category: 'armor',
      asset: { path: 'assets/miniatures/components/armor/example.png', format: 'png', transparency: 'alpha' },
      equipmentRefs: [{ category: 'armor', id: 'armor.missing' }] }];
    const pending = service.load();
    http.expectOne('http://localhost:3000/data/character/miniature-components.json').flush(invalidCatalog);
    http.expectOne('http://localhost:3000/data/character/species.json').flush(speciesFile(['species.human']));
    flushMechanicalCatalogs(http, 'armor.leather-armor');
    await expect(pending).rejects.toThrow('Referência de equipamento ausente');
  });
});
