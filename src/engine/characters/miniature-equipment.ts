import { CharacterMiniatureAppearance, CharacterMiniatureLayer } from './miniature-appearance';
import { MiniatureCatalog, MiniatureCatalogComponent, MiniatureEquipmentReference, getMiniatureComponents, isMiniatureSelectionCompatible } from './miniature-catalog';
import { reconcileMiniatureAppearance } from './miniature-personalization';

export interface MiniatureEquippedItem extends MiniatureEquipmentReference { slot: 'armor' | 'shield' | 'mainHand' | 'offHand' }
export interface UnrepresentedMiniatureEquipment {
  equipment: MiniatureEquipmentReference;
  slot: MiniatureEquippedItem['slot'];
  reason: 'mapping-missing' | 'component-pending' | 'artwork-pending' | 'incompatible';
}
export interface MiniatureEquipmentReconciliation {
  appearance: CharacterMiniatureAppearance;
  unrepresented: UnrepresentedMiniatureEquipment[];
}

const EQUIPMENT_CATEGORY: Record<MiniatureEquippedItem['slot'], MiniatureCatalogComponent['category']> = {
  armor: 'armor', shield: 'shield', mainHand: 'weapon', offHand: 'weapon',
};
const SLOT_ORDER: MiniatureEquippedItem['slot'][] = ['armor', 'shield', 'mainHand', 'offHand'];

/** Mirrors only the equipment already assigned to F04-F slots; it never edits inventory or grants items. */
export function reconcileMiniatureEquipment(
  appearanceValue: unknown,
  catalog: MiniatureCatalog,
  equippedItems: readonly MiniatureEquippedItem[],
  speciesId?: string,
): MiniatureEquipmentReconciliation {
  const appearance = reconcileMiniatureAppearance(appearanceValue, catalog, speciesId);
  const bodyTypeId = appearance.bodyTypeId ?? catalog.bodyTypes[0]?.id;
  if (!bodyTypeId) return { appearance, unrepresented: [] };

  const existingEquipmentLayers = appearance.layers.filter((layer) => isEquipmentLayer(layer.component));
  const layers = appearance.layers.filter((layer) => !isEquipmentLayer(layer.component));
  const unrepresented: UnrepresentedMiniatureEquipment[] = [];
  const represented = new Set<string>();
  const orderedItems = [...equippedItems].sort((first, second) => SLOT_ORDER.indexOf(first.slot) - SLOT_ORDER.indexOf(second.slot));
  for (const equipped of orderedItems) {
    const key = `${equipped.category}:${equipped.id}`;
    if (represented.has(key)) continue;
    represented.add(key);
    const mappings = getMiniatureComponents(catalog, EQUIPMENT_CATEGORY[equipped.slot])
      .filter((component) => component.equipmentRefs?.some((reference) => reference.category === equipped.category && reference.id === equipped.id));
    if (!mappings.length) {
      unrepresented.push({ equipment: { category: equipped.category, id: equipped.id }, slot: equipped.slot, reason: 'mapping-missing' });
      continue;
    }
    const selected = mappings.find((component) => component.availability === 'available' && component.artworkStatus === 'available'
      && isCompatible(component, speciesId, bodyTypeId)
      && isMiniatureSelectionCompatible(catalog, [...layers.map((layer) => layer.asset.id), component.id], speciesId ?? '__unknown_species__', bodyTypeId));
    if (!selected) {
      const reason = mappings.some((component) => component.availability === 'available'
        && component.artworkStatus === 'available' && !isCompatible(component, speciesId, bodyTypeId)) ? 'incompatible'
        : mappings.some((component) => component.availability === 'available' && component.artworkStatus === 'pending') ? 'artwork-pending'
          : 'component-pending';
      unrepresented.push({ equipment: { category: equipped.category, id: equipped.id }, slot: equipped.slot, reason });
      continue;
    }

    const previous = existingEquipmentLayers.find((layer) => layer.asset.id === selected.id);
    const id = previous?.id ?? stableEquipmentLayerId(selected, layers);
    layers.push({ id, component: selected.category, asset: { id: selected.id, ...selected.asset },
      order: uniqueOrder(selected.order, layers), ...(previous?.colors ? { colors: { ...previous.colors } } : {}) });
  }

  return { appearance: reconcileMiniatureAppearance({ ...appearance, layers }, catalog, speciesId), unrepresented };
}

function isEquipmentLayer(category: MiniatureCatalogComponent['category']): boolean {
  return category === 'armor' || category === 'weapon' || category === 'shield';
}

function isCompatible(component: MiniatureCatalogComponent, speciesId: string | undefined, bodyTypeId: string): boolean {
  return (component.compatibility.speciesIds.includes('*') || speciesId !== undefined && component.compatibility.speciesIds.includes(speciesId))
    && component.compatibility.bodyTypeIds.includes(bodyTypeId);
}

function uniqueOrder(preferred: number, layers: readonly CharacterMiniatureLayer[]): number {
  const used = new Set(layers.map((layer) => layer.order));
  if (!used.has(preferred)) return preferred;
  let order = Math.max(preferred, ...used) + 1;
  while (used.has(order)) order++;
  return order;
}

function stableEquipmentLayerId(component: MiniatureCatalogComponent, layers: readonly CharacterMiniatureLayer[]): string {
  const base = `miniature-layer.equipment.${component.id}`;
  if (!layers.some((layer) => layer.id === base)) return base;
  let suffix = 2;
  while (layers.some((layer) => layer.id === `${base}.${suffix}`)) suffix++;
  return `${base}.${suffix}`;
}
