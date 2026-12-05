import { Component, EventEmitter, Input, OnChanges, Output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CharacterMiniatureAppearance, MiniatureComponentType, createCharacterMiniatureAppearance } from '../../../engine/characters/miniature-appearance';
import { CharacterRecord } from '../../../engine/characters/character';
import { MiniatureCatalog, MiniatureCatalogComponent, getMiniatureComponents } from '../../../engine/characters/miniature-catalog';
import { reconcileMiniatureEquipment, UnrepresentedMiniatureEquipment } from '../../../engine/characters/miniature-equipment';
import { getCompatibleMiniatureComponents, PersonalizableMiniatureCategory, reconcileMiniatureAppearance,
  removeMiniatureComponent, restoreDefaultMiniatureAppearance, selectMiniatureBodyType,
  selectMiniatureColorVariant, selectMiniatureComponent } from '../../../engine/characters/miniature-personalization';
import { MiniatureCompositionComponent } from '../../shared/components/miniature-composition/miniature-composition';

interface AppearanceCategory { id: MiniatureComponentType; label: string; description: string; }

@Component({
  selector: 'app-miniature-appearance-editor',
  standalone: true,
  imports: [FormsModule, MiniatureCompositionComponent],
  templateUrl: './miniature-appearance-editor.html',
  styleUrl: './miniature-appearance-editor.css',
})
export class MiniatureAppearanceEditorComponent implements OnChanges {
  @Input({ required: true }) character!: CharacterRecord;
  @Input({ required: true }) catalog!: MiniatureCatalog;
  @Input() equipmentLabels: Partial<Record<UnrepresentedMiniatureEquipment['slot'], string>> = {};
  @Input() saving = false;
  @Output() readonly saved = new EventEmitter<CharacterMiniatureAppearance>();
  @Output() readonly cancelled = new EventEmitter<void>();

  readonly categories: readonly AppearanceCategory[] = [
    { id: 'body', label: 'Corpo', description: 'Base e tipo corporal' },
    { id: 'skin-tone', label: 'Pele', description: 'Tom e variações de cor' },
    { id: 'face', label: 'Rosto', description: 'Traços faciais' },
    { id: 'eyes', label: 'Olhos', description: 'Formato e cor dos olhos' },
    { id: 'hair', label: 'Cabelo', description: 'Estilos e cores' },
    { id: 'beard', label: 'Barba', description: 'Estilos de barba' },
    { id: 'species-trait', label: 'Espécie', description: 'Traços visuais da espécie' },
    { id: 'clothing', label: 'Roupas', description: 'Vestuário estético' },
    { id: 'armor', label: 'Armadura', description: 'Armadura equipada' },
    { id: 'weapon', label: 'Armas', description: 'Armas equipadas' },
    { id: 'shield', label: 'Escudos', description: 'Escudos equipados' },
    { id: 'accessory', label: 'Acessórios', description: 'Detalhes estéticos' },
  ];
  appearance: CharacterMiniatureAppearance = createCharacterMiniatureAppearance();
  activeCategory: MiniatureComponentType = 'body';
  error = '';

  ngOnChanges(): void {
    if (!this.character || !this.catalog) return;
    try {
      const base = this.character.miniatureAppearance ?? createCharacterMiniatureAppearance();
      const normalized = reconcileMiniatureAppearance(base, this.catalog, this.character.species?.id);
      this.appearance = this.withEquippedItems(normalized);
      this.error = '';
    } catch (error) {
      this.appearance = createCharacterMiniatureAppearance();
      this.error = error instanceof Error ? error.message : 'Não foi possível carregar a aparência salva.';
    }
  }

  get speciesId(): string { return this.character.species?.id ?? '__unknown_species__'; }
  get bodyTypeId(): string { return this.appearance.bodyTypeId ?? this.catalog.bodyTypes[0]?.id ?? ''; }
  get selectedLayer(): CharacterMiniatureAppearance['layers'][number] | undefined {
    return this.appearance.layers.find((layer) => layer.component === this.activeCategory);
  }
  get selectedComponent(): MiniatureCatalogComponent | undefined {
    const id = this.selectedLayer?.asset.id;
    return id ? getMiniatureComponents(this.catalog).find((component) => component.id === id) : undefined;
  }
  get compatibleIds(): ReadonlySet<string> {
    if (!this.isSelectableCategory(this.activeCategory)) return new Set();
    return new Set(getCompatibleMiniatureComponents(this.appearance, this.catalog, this.activeCategory,
      this.character.species?.id, this.bodyTypeId).map((component) => component.id));
  }
  get visibleComponents(): MiniatureCatalogComponent[] {
    return this.isSelectableCategory(this.activeCategory) ? getMiniatureComponents(this.catalog, this.activeCategory) : [];
  }
  get activeBodyTypeName(): string {
    return this.catalog.bodyTypes.find((type) => type.id === this.bodyTypeId)?.name ?? 'Tipo não disponível';
  }
  get hasBodyArtwork(): boolean {
    return this.appearance.layers.some((layer) => layer.component === 'body'
      && this.catalog.categories.body.some((component) => component.id === layer.asset.id && component.artworkStatus === 'available'));
  }
  get equipmentRows(): Array<{ slot: UnrepresentedMiniatureEquipment['slot']; label: string; component?: MiniatureCatalogComponent }> {
    const slots: UnrepresentedMiniatureEquipment['slot'][] = ['armor', 'shield', 'mainHand', 'offHand'];
    return slots.flatMap((slot) => {
      const reference = this.character.equipment[slot];
      if (!reference) return [];
      const category: MiniatureComponentType = slot === 'armor' ? 'armor' : slot === 'shield' ? 'shield' : 'weapon';
      const component = getMiniatureComponents(this.catalog, category).find((candidate) =>
        candidate.equipmentRefs?.some((item) => item.category === reference.category && item.id === reference.id));
      return [{ slot, label: this.equipmentLabels[slot] ?? reference.id, component }];
    });
  }

  selectCategory(category: MiniatureComponentType): void { this.activeCategory = category; }
  categoryLabel(category: MiniatureComponentType): string { return this.categories.find((item) => item.id === category)?.label ?? category; }
  categoryDescription(category: MiniatureComponentType): string { return this.categories.find((item) => item.id === category)?.description ?? ''; }
  slotLabel(slot: UnrepresentedMiniatureEquipment['slot']): string {
    return ({ armor: 'Armadura', shield: 'Escudo', mainHand: 'Mão principal', offHand: 'Mão secundária' })[slot];
  }
  firstColor(colors: Record<string, string>): string { return Object.values(colors)[0] ?? '#d0ad70'; }
  colorVariantSelected(colors: Record<string, string>): boolean {
    const current = this.selectedLayer?.colors ?? {};
    return Object.keys(colors).length > 0 && Object.entries(colors).every(([slot, color]) => current[slot]?.toLowerCase() === color.toLowerCase());
  }
  selectBodyType(bodyTypeId: string): void {
    this.appearance = selectMiniatureBodyType(this.appearance, this.catalog, bodyTypeId, this.character.species?.id);
    this.appearance = this.withEquippedItems(this.appearance);
  }
  selectComponent(component: MiniatureCatalogComponent): void {
    if (!this.isSelectableCategory(component.category) || !this.compatibleIds.has(component.id)) return;
    this.appearance = selectMiniatureComponent(this.appearance, this.catalog, component.id, this.character.species?.id);
  }
  removeSelected(): void {
    if (!this.isSelectableCategory(this.activeCategory) || !this.selectedLayer) return;
    this.appearance = removeMiniatureComponent(this.appearance, this.catalog, this.activeCategory, this.character.species?.id);
  }
  selectColor(variantId: string): void {
    if (!this.selectedLayer) return;
    this.appearance = selectMiniatureColorVariant(this.appearance, this.catalog, this.selectedLayer.id, variantId, this.character.species?.id);
  }
  restoreDefault(): void {
    this.appearance = restoreDefaultMiniatureAppearance(this.catalog, this.character.species?.id, this.bodyTypeId || undefined);
    this.appearance = this.withEquippedItems(this.appearance);
    this.activeCategory = 'body';
  }
  save(): void { if (!this.saving && !this.error) this.saved.emit(structuredClone(this.appearance)); }
  cancel(): void { if (!this.saving) this.cancelled.emit(); }
  componentStatus(component: MiniatureCatalogComponent): string {
    if (component.availability === 'pending') return 'Componente pendente';
    if (component.artworkStatus === 'pending') return 'Arte pendente';
    return this.compatibleIds.has(component.id) ? 'Disponível' : 'Incompatível';
  }
  isSelected(component: MiniatureCatalogComponent): boolean { return this.selectedLayer?.asset.id === component.id; }
  isSelectableCategory(category: MiniatureComponentType): category is PersonalizableMiniatureCategory {
    return category !== 'armor' && category !== 'weapon' && category !== 'shield';
  }

  private withEquippedItems(appearance: CharacterMiniatureAppearance): CharacterMiniatureAppearance {
    const equippedItems = (['armor', 'shield', 'mainHand', 'offHand'] as const).flatMap((slot) => {
      const item = this.character.equipment[slot];
      return item ? [{ category: item.category as 'equipment' | 'weapons' | 'armor' | 'shields' | 'tools', id: item.id, slot }] : [];
    });
    return reconcileMiniatureEquipment(appearance, this.catalog, equippedItems, this.character.species?.id).appearance;
  }
}
