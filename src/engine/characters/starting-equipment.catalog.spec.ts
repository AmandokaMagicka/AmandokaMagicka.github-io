import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { CatalogCategory, CatalogFile, validateCatalogFile, validateCatalogManifest } from '../catalog/catalog-types';
import { ProficiencyGrant } from '../rules/proficiencies';
import { createAbilityScoreSet } from '../rules/abilities';
import { CharacterCatalogIndex, createCharacterDraft, validateCharacter } from './character';
import { getCharacterProficiencyChoiceRules } from './proficiencies';
import { auditEquipmentCatalogs, getCharacterInventorySummary, getCharacterStartingEquipmentOptions,
  reconcileCharacterStartingEquipment, selectCharacterStartingEquipment, setCharacterEquipmentSlot, validateCharacterStartingEquipment } from './starting-equipment';

const publicData = (path: string): unknown => {
  const text = readFileSync(join(process.cwd(), 'public', 'data', path), 'utf8');
  return JSON.parse(text.charCodeAt(0) === 0xfeff ? text.slice(1) : text);
};
const manifest = validateCatalogManifest(publicData('manifest.json'));
const entries: Array<[CatalogCategory, string]> = [
  ['classes', 'character/classes.json'], ['backgrounds', 'character/backgrounds.json'], ['species', 'character/species.json'],
  ['feats', 'character/feats.json'], ['equipment', 'equipment/equipment.json'], ['weapons', 'equipment/weapons.json'],
  ['armor', 'equipment/armor.json'], ['shields', 'equipment/shields.json'], ['tools', 'equipment/tools.json'],
];
const catalogs = new Map<CatalogCategory, CatalogFile>(entries.map(([category, path]) =>
  [category, validateCatalogFile(publicData(path), category)]));
const index: CharacterCatalogIndex = { manifest, catalogs };

describe('F04-F audited SRD catalog integration', () => {
  it('validates prices, weights, weapon properties and every structured class/background package reference', () => {
    expect(auditEquipmentCatalogs(index)).toEqual([]);
    expect(catalogs.get('classes')?.records).toHaveLength(12);
    expect(catalogs.get('equipment')?.records).toHaveLength(manifest.catalogs.equipment!.count);
    expect(catalogs.get('weapons')?.records.every((item) => Number.isFinite(item.mechanics['weight'])
      && Number.isSafeInteger(item.mechanics['costCopper']) && Array.isArray(item.mechanics['properties']))).toBe(true);
    expect(catalogs.get('armor')?.records.every((item) => Number.isSafeInteger(item.mechanics['weightMilliPounds'])
      && Number.isSafeInteger(item.mechanics['costCopper']))).toBe(true);
    expect(catalogs.get('weapons')?.records.find((item) => item.id === 'weapons.dagger')?.mechanics)
      .toMatchObject({ weight: 1, costCopper: 200 });
    expect(catalogs.get('weapons')?.records.find((item) => item.id === 'weapons.dart')?.mechanics)
      .toMatchObject({ weight: 0.25, costCopper: 5 });
    expect(catalogs.get('armor')?.records.find((item) => item.id === 'armor.chain-mail')?.mechanics)
      .toMatchObject({ weightMilliPounds: 55000, costCopper: 7500, strength_score_required: 13 });
    expect(catalogs.get('equipment')?.records.find((item) => item.id === 'equipment.arcane-focus-staff')?.mechanics)
      .toMatchObject({ weight: '4.000', cost: '5.00', weaponReference: 'weapons.quarterstaff' });
  });

  it('offers SRD 5.2.1 starting packages for every class and all four current backgrounds', () => {
    const draft = createCharacterDraft('catalog-audit', 'Audit', '2026-12-04T12:00:00.000Z', manifest);
    for (const cls of catalogs.get('classes')!.records) {
      const options = getCharacterStartingEquipmentOptions({ ...draft, classProgression: [{ classId: cls.id, levels: 1 }] }, index);
      expect(options.classPackages.length, cls.id).toBeGreaterThanOrEqual(2);
      expect(options.classPackages.every((pack) => Number.isSafeInteger(pack.gold) && pack.gold >= 0
        && pack.items.every((item) => Number.isSafeInteger(item.quantity) && item.quantity > 0)), cls.id).toBe(true);
    }
    for (const bg of catalogs.get('backgrounds')!.records) {
      const options = getCharacterStartingEquipmentOptions({ ...draft, background: { id: bg.id, category: 'backgrounds' } }, index);
      expect(options.backgroundPackages.map((pack) => pack.id), bg.id).toEqual(['A', 'B']);
    }
  });

  it('links the Monk starting artisan tool or instrument to its selected F04-E tool proficiency', () => {
    const draft = createCharacterDraft('monk-audit', 'Audit', '2026-12-04T12:00:00.000Z', manifest);
    const character = { ...draft, classProgression: [{ classId: 'classes.monk', levels: 1 }], proficiencyChoices: [{
      sourceId: 'class:classes.monk:tools', selections: [{ kind: 'tool' as const, target: 'Musical Instrument, Lute' }],
    }] };
    const toolRule = getCharacterProficiencyChoiceRules(character, index).find((rule) => rule.sourceId === 'class:classes.monk:tools');
    expect(toolRule?.options).toContain('tools.cooks-utensils');
    const packageA = getCharacterStartingEquipmentOptions(character, index).classPackages.find((pack) => pack.id === 'A')!;
    const toolEntry = packageA.items.find((item) => item.choice === 'proficient-tool');
    expect(toolEntry?.options).toEqual([{ category: 'tools', id: 'tools.musical-instrument-lute' }]);
    const withBackground = { ...character, background: { id: 'backgrounds.acolyte', category: 'backgrounds' as const } };
    const awarded = selectCharacterStartingEquipment(withBackground, index, { classPackageId: 'A', backgroundPackageId: 'B',
      classItemChoices: { '2': { category: 'tools', id: 'tools.musical-instrument-lute' } } });
    expect(awarded.inventory.some((item) => item.item.id === 'tools.musical-instrument-lute')).toBe(true);
    expect(() => validateCharacterStartingEquipment(awarded, index, true)).not.toThrow();
  });

  it('derives carrying capacity from the catalog Size trait when a structured size field is absent', () => {
    const draft = createCharacterDraft('capacity-trait', 'Audit', '2026-12-04T12:00:00.000Z', manifest);
    const character = { ...draft, species:{id:'species.dragonborn',category:'species' as const}, abilities:createAbilityScoreSet({
      strength:15,dexterity:10,constitution:10,intelligence:10,wisdom:10,charisma:10,
    }) };
    expect(getCharacterInventorySummary(character,index).carryingCapacity).toBe(225);
  });

  it('persists and reloads chosen gear and provenance, then replaces draft packages after an origin change', () => {
    let character = createCharacterDraft('persisted-gear', 'Audit', '2026-12-04T12:00:00.000Z', manifest);
    character = { ...character, classProgression: [{ classId: 'classes.fighter', levels: 1 }],
      background: { id: 'backgrounds.acolyte', category: 'backgrounds' } };
    character = selectCharacterStartingEquipment(character, index, { classPackageId: 'A', backgroundPackageId: 'A',
      backgroundItemChoices: { '2': { category: 'equipment', id: 'equipment.holy-symbol-amulet' } } });
    const persisted = JSON.parse(JSON.stringify(character)) as unknown;
    const reloaded = validateCharacter(persisted, index);
    expect(reloaded.inventory).toEqual(character.inventory);
    expect(reloaded.currencyGrants).toEqual(character.currencyGrants);
    expect(reloaded.inventory.every((item) => item.source?.id.startsWith('starting-equipment:'))).toBe(true);

    const changedOrigin = reconcileCharacterStartingEquipment({ ...reloaded,
      classProgression: [{ classId: 'classes.wizard', levels: 1 }] }, index);
    expect(changedOrigin.inventory).toEqual([]);
    expect(changedOrigin.currency?.gp).toBe(0);
    expect(changedOrigin.startingEquipment?.awarded).toBe(false);
    const reselection = selectCharacterStartingEquipment(changedOrigin, index, { classPackageId: 'B', backgroundPackageId: 'B' });
    expect(reselection.inventory).toEqual([]);
    expect(reselection.currency?.gp).toBe(105);
    expect(getCharacterStartingEquipmentOptions({ ...reselection, classProgression: [
      { classId: 'classes.wizard', levels: 1 }, { classId: 'classes.fighter', levels: 1 },
    ] }, index).classPackages.map((pack) => pack.id)).toEqual(['A', 'B']);
  });

  it('uses catalog weapon properties for an Arcane Focus staff that is also a Quarterstaff', () => {
    const draft = createCharacterDraft('focus-staff', 'Audit', '2026-12-04T12:00:00.000Z', manifest);
    const character = { ...draft, classProgression: [{ classId: 'classes.wizard', levels: 1 }],
      background: { id: 'backgrounds.acolyte', category: 'backgrounds' as const }, proficiencies: [{
        id: 'quarterstaff-training', kind: 'weapon' as const, target: 'Quarterstaff', rank: 'proficient' as const,
        source: { id: 'test:training', name: 'Training' },
      } satisfies ProficiencyGrant] };
    const awarded = selectCharacterStartingEquipment(character, index, { classPackageId: 'A', backgroundPackageId: 'B' });
    const itemIndex = awarded.inventory.findIndex((item) => item.item.id === 'equipment.arcane-focus-staff');
    const equipped = setCharacterEquipmentSlot(awarded, index, itemIndex, 'mainHand');
    expect(getCharacterInventorySummary(equipped, index).items[itemIndex]).toMatchObject({ equipped: true,
      properties: expect.arrayContaining(['Versatile', 'Topple']), proficient: true });
  });
});
