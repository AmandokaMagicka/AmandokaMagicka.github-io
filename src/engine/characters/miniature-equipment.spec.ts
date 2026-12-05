import { CharacterMiniatureAppearance, MINIATURE_COMPONENT_TYPES } from './miniature-appearance';
import { MINIATURE_CATALOG_FORMAT_VERSION, MINIATURE_CANVAS_SIZE, MiniatureCatalog, MiniatureCatalogComponent } from './miniature-catalog';
import { reconcileMiniatureEquipment } from './miniature-equipment';
import { removeMiniatureComponent, restoreDefaultMiniatureAppearance, selectMiniatureColorVariant, selectMiniatureComponent } from './miniature-personalization';

const categories = Object.fromEntries(MINIATURE_COMPONENT_TYPES.map((category) => [category, [] as MiniatureCatalogComponent[]])) as MiniatureCatalog['categories'];
const commonCompatibility: MiniatureCatalogComponent['compatibility'] = {
  speciesIds: ['*'], bodyTypeIds: ['humanoid-standard'], requiresComponentIds: [],
};

function component(
  id: string,
  category: MiniatureCatalogComponent['category'],
  options: { equipmentRefs?: MiniatureCatalogComponent['equipmentRefs']; speciesIds?: string[]; artworkStatus?: 'available' | 'pending';
    colorSlots?: Record<string, string>; colorVariants?: MiniatureCatalogComponent['colorVariants'] } = {},
): MiniatureCatalogComponent {
  const order = (MINIATURE_COMPONENT_TYPES.indexOf(category) + 1) * 10;
  return {
    id, name: id, category,
    asset: { path: `assets/miniatures/components/${category}/${id.split('.').at(-1)}.png`, format: 'png', transparency: 'alpha' },
    order, availability: 'available', artworkStatus: options.artworkStatus ?? 'available',
    dimensions: { width: MINIATURE_CANVAS_SIZE, height: MINIATURE_CANVAS_SIZE }, position: { x: 0, y: 0 },
    anchors: { neck: { x: 0.5, y: 0.23 } },
    compatibility: { ...commonCompatibility, speciesIds: options.speciesIds ?? ['*'] },
    ...(options.equipmentRefs ? { equipmentRefs: options.equipmentRefs } : {}),
    ...(options.colorSlots ? { colorSlots: options.colorSlots } : {}),
    ...(options.colorVariants ? { colorVariants: options.colorVariants } : {}),
  };
}

function makeCatalog(): MiniatureCatalog {
  const records = [
    component('body.standard', 'body'),
    component('clothing.traveler', 'clothing', { equipmentRefs: [{ category: 'equipment', id: 'equipment.clothes-travelers' }] }),
    component('accessory.amulet', 'accessory', { equipmentRefs: [{ category: 'equipment', id: 'equipment.holy-symbol-amulet' }] }),
    component('armor.leather', 'armor', { equipmentRefs: [{ category: 'armor', id: 'armor.leather-armor' }], colorSlots: { metal: '#ff00ff' },
      colorVariants: [{ id: 'color.armor.silver', name: 'Prateada', colors: { metal: '#aeb4c0' } }] }),
    component('weapon.short-sword', 'weapon', { equipmentRefs: [{ category: 'weapons', id: 'weapons.shortsword' }] }),
    component('weapon.pending-dagger', 'weapon', { equipmentRefs: [{ category: 'weapons', id: 'weapons.dagger' }], artworkStatus: 'pending' }),
    component('weapon.elf-mace', 'weapon', { equipmentRefs: [{ category: 'weapons', id: 'weapons.mace' }], speciesIds: ['species.elf'] }),
    component('shield.round', 'shield', { equipmentRefs: [{ category: 'shields', id: 'shields.shield' }] }),
  ];
  for (const record of records) categories[record.category].push(record);
  return {
    formatVersion: MINIATURE_CATALOG_FORMAT_VERSION,
    coordinateSystem: { canvasWidth: MINIATURE_CANVAS_SIZE, canvasHeight: MINIATURE_CANVAS_SIZE, unit: 'px', anchorUnit: 'normalized', origin: 'top-left' },
    standardAnchors: ['neck'], availableImagePaths: records.filter((record) => record.artworkStatus === 'available').map((record) => record.asset.path),
    bodyTypes: [{ id: 'humanoid-standard', name: 'Humanoide padrão' }], categories, incompatibilities: [],
  };
}

describe('miniature equipment synchronization', () => {
  it('maps existing equipped items to ordered visual layers and keeps clothing/accessories independent', () => {
    const catalog = makeCatalog();
    let appearance = restoreDefaultMiniatureAppearance(catalog, 'species.human');
    appearance = selectMiniatureComponent(appearance, catalog, 'clothing.traveler', 'species.human');
    appearance = selectMiniatureComponent(appearance, catalog, 'accessory.amulet', 'species.human');
    const result = reconcileMiniatureEquipment(appearance, catalog, [
      { category: 'weapons', id: 'weapons.shortsword', slot: 'mainHand' },
      { category: 'shields', id: 'shields.shield', slot: 'shield' },
      { category: 'armor', id: 'armor.leather-armor', slot: 'armor' },
    ], 'species.human');

    expect(result.unrepresented).toEqual([]);
    expect(result.appearance.layers.slice().sort((a, b) => a.order - b.order).map((layer) => layer.asset.id)).toEqual([
      'body.standard', 'clothing.traveler', 'armor.leather', 'weapon.short-sword', 'shield.round', 'accessory.amulet',
    ]);
  });

  it('removes unequipped gear while preserving compatible aesthetic choices and reports pending or missing art', () => {
    const catalog = makeCatalog();
    let appearance = restoreDefaultMiniatureAppearance(catalog, 'species.human');
    appearance = selectMiniatureComponent(appearance, catalog, 'clothing.traveler', 'species.human');
    appearance = selectMiniatureComponent(appearance, catalog, 'accessory.amulet', 'species.human');
    const withGear = reconcileMiniatureEquipment(appearance, catalog, [
      { category: 'armor', id: 'armor.leather-armor', slot: 'armor' },
    ], 'species.human').appearance;
    const withoutGear = reconcileMiniatureEquipment(withGear, catalog, [], 'species.human').appearance;
    expect(withoutGear.layers.map((layer) => layer.asset.id)).toEqual(['body.standard', 'clothing.traveler', 'accessory.amulet']);

    const result = reconcileMiniatureEquipment(withoutGear, catalog, [
      { category: 'weapons', id: 'weapons.dagger', slot: 'mainHand' },
      { category: 'weapons', id: 'weapons.unknown', slot: 'offHand' },
      { category: 'weapons', id: 'weapons.mace', slot: 'offHand' },
    ], 'species.human');
    expect(result.appearance.layers.some((layer) => layer.component === 'weapon')).toBe(false);
    expect(result.unrepresented.map((item) => item.reason)).toEqual(['artwork-pending', 'mapping-missing', 'incompatible']);
  });

  it('preserves a supported equipment color variant while the mechanical item remains equipped', () => {
    const catalog = makeCatalog();
    const base = restoreDefaultMiniatureAppearance(catalog, 'species.human');
    const armor = catalog.categories.armor[0];
    const layer: CharacterMiniatureAppearance['layers'][number] = {
      id: 'miniature-layer.equipment.armor.leather', component: 'armor', asset: { id: armor.id, ...armor.asset }, order: armor.order,
      colors: { metal: '#aeb4c0' },
    };
    const selected = selectMiniatureColorVariant({ ...base, layers: [...base.layers, layer] }, catalog, layer.id, 'color.armor.silver');
    const synced = reconcileMiniatureEquipment(selected, catalog, [
      { category: 'armor', id: 'armor.leather-armor', slot: 'armor' },
    ], 'species.human');
    expect(synced.appearance.layers.find((entry) => entry.id === layer.id)?.colors).toEqual({ metal: '#aeb4c0' });
    expect(removeMiniatureComponent(synced.appearance, catalog, 'clothing')).toMatchObject({ bodyTypeId: 'humanoid-standard' });
  });
});
