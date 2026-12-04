import { TestBed } from '@angular/core/testing';
import { CharacterCatalogIndex, CharacterRecord } from '../../../engine/characters/character';
import { createAbilityScoreSet } from '../../../engine/rules/abilities';
import { createHitPointTrack } from '../../../engine/rules/hit-points-armor';
import { CatalogDataService } from '../services/catalog-data.service';
import { LocalStorageService } from '../storage/local-storage.service';
import { LocalAccountService } from '../profile/local-account.service';
import { CHARACTER_CLOCK, CHARACTER_ID_GENERATOR, CharacterService, CharacterServiceError, characterStoreKeyForAccount } from './character.service';
import { rollCharacterAbilityScores, selectCharacterAbilityDistributionMethod } from '../../../engine/characters/ability-distribution';

const manifest = { formatVersion: 1, sourceVersion: 'SRD 5.2.1', catalogs: {} };
const catalog = (category: string, ids: string[]) => ({ formatVersion: 1, category: category as never,
  records: ids.map((id) => ({ id, name: id, category: category as never,
    mechanics: category === 'classes' ? { saving_throws: [{ name: 'Strength' }, { name: 'Dexterity' }] }
      : category === 'feats' ? { type: 'Origin' }
        : category === 'languages' ? { languageCategory: 'standard' } : {},
    source: { documentId: 'srd-2024', reference: 'official' }, relationships: [], execution: 'pending' as const })) });
const catalogIndex: CharacterCatalogIndex = { manifest, catalogs: new Map([
  ['species', catalog('species', ['species.human'])], ['classes', catalog('classes', ['classes.fighter'])],
  ['backgrounds', catalog('backgrounds', ['backgrounds.acolyte'])], ['feats', catalog('feats', ['feats.alert'])],
  ['equipment', catalog('equipment', ['equipment.adventurers-pack'])],
  ['languages', catalog('languages', ['languages.common', 'languages.elvish', 'languages.dwarvish'])],
]) };

describe('CharacterService (F04-A)', () => {
  let service: CharacterService;
  let storage: LocalStorageService;
  let id = 0;
  let time = 0;
  let signedIn = true;
  let account = { nickname: 'Ada', createdAt: '2026-12-01T10:00:00.000Z' };

  beforeEach(() => {
    localStorage.clear();
    id = 0;
    time = 0;
    signedIn = true;
    account = { nickname: 'Ada', createdAt: '2026-12-01T10:00:00.000Z' };
    TestBed.configureTestingModule({ providers: [
      LocalStorageService,
      { provide: LocalAccountService, useValue: { get signedIn() { return signedIn; }, get account() { return signedIn ? account : null; } } },
      { provide: CatalogDataService, useValue: { loadBundle: async () => catalogIndex } },
      { provide: CHARACTER_ID_GENERATOR, useValue: () => `character-${++id}` },
      { provide: CHARACTER_CLOCK, useValue: () => new Date(Date.UTC(2026, 11, 2, 12, 0, time++)).toISOString() },
    ] });
    service = TestBed.inject(CharacterService);
    storage = TestBed.inject(LocalStorageService);
  });
  afterEach(() => TestBed.resetTestingModule());

  it('persists independent drafts for multiple characters with unique permanent IDs', async () => {
    const first = await service.createDraft('Mira');
    const second = await service.createDraft('Tarin');
    expect(first.id).not.toBe(second.id);
    expect((await service.list()).map((record) => record.name)).toEqual(['Mira', 'Tarin']);
    expect(storage.get<{ formatVersion: number; records: CharacterRecord[] }>(characterStoreKeyForAccount(account.nickname, account.createdAt))?.formatVersion).toBe(1);
  });

  it('isolates characters by local account and requires an active session', async () => {
    const adaCharacter = await service.createDraft('Personagem de Ada');
    account = { nickname: 'Bea', createdAt: '2026-12-02T10:00:00.000Z' };
    expect(await service.list()).toEqual([]);
    await service.createDraft('Personagem de Bea');
    account = { nickname: 'Ada', createdAt: '2026-12-01T10:00:00.000Z' };
    expect((await service.list()).map((record) => record.id)).toEqual([adaCharacter.id]);
    signedIn = false;
    await expect(service.list()).rejects.toThrow('conta local');
    await expect(service.createDraft('Sem conta')).rejects.toThrow('conta local');
  });

  it('updates without changing identity, restores after service reload, and deletes by ID', async () => {
    const created = await service.createDraft('Mira');
    const saved = await service.update(created.id, { narrative: { ...created.narrative, backstory: 'A história preservada.' } });
    expect(saved.id).toBe(created.id);
    expect(saved.createdAt).toBe(created.createdAt);
    expect(saved.updatedAt).not.toBe(created.updatedAt);
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [
      LocalStorageService, { provide: LocalAccountService, useValue: { get signedIn() { return signedIn; }, get account() { return signedIn ? account : null; } } },
      { provide: CatalogDataService, useValue: { loadBundle: async () => catalogIndex } },
      { provide: CHARACTER_ID_GENERATOR, useValue: () => 'unused' }, { provide: CHARACTER_CLOCK, useValue: () => '2026-12-02T12:01:00.000Z' },
    ] });
    service = TestBed.inject(CharacterService);
    expect((await service.getById(created.id))?.narrative.backstory).toBe('A história preservada.');
    expect(await service.delete(created.id)).toBe(true);
    expect(await service.getById(created.id)).toBeNull();
    expect(storage.get<{ reservedIds: string[] }>(characterStoreKeyForAccount(account.nickname, account.createdAt))?.reservedIds).toContain(created.id);
    expect((await service.createDraft('Tarin')).id).not.toBe(created.id);
  });

  it('persists a random ability pool and restores the same results without rerolling', async () => {
    const draft = await service.createDraft('Mira');
    const selected = selectCharacterAbilityDistributionMethod(draft, 'random-generation');
    let calls = 0;
    const rolled = rollCharacterAbilityScores(selected, () => { calls++; return 0.5; });
    await service.update(draft.id, { abilityDistribution: rolled.abilityDistribution });
    expect(calls).toBe(24);
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [
      LocalStorageService, { provide: LocalAccountService, useValue: { get signedIn() { return signedIn; }, get account() { return signedIn ? account : null; } } },
      { provide: CatalogDataService, useValue: { loadBundle: async () => catalogIndex } },
      { provide: CHARACTER_ID_GENERATOR, useValue: () => 'unused' }, { provide: CHARACTER_CLOCK, useValue: () => '2026-12-02T12:01:00.000Z' },
    ] });
    service = TestBed.inject(CharacterService);
    const restored = await service.getById(draft.id);
    expect(restored?.abilityDistribution).toEqual({ method: 'random-generation', generatedScores: [12, 12, 12, 12, 12, 12] });
    expect(calls).toBe(24);
  });

  it('rejects malformed stores and dangling catalog references without deleting saved data', async () => {
    const draft = await service.createDraft('Mira');
    const invalidRef = { ...draft, species: { category: 'species' as const, id: 'species.missing' } };
    await expect(service.save(invalidRef)).rejects.toThrow('Referência inexistente');
    expect((await service.getById(draft.id))?.species).toBeUndefined();
    storage.set(characterStoreKeyForAccount(account.nickname, account.createdAt), { formatVersion: 77, records: [] });
    await expect(service.list()).rejects.toThrow(CharacterServiceError);
    expect(storage.get(characterStoreKeyForAccount(account.nickname, account.createdAt))).toEqual({ formatVersion: 77, records: [] });
  });

  it('migrates an older store in place while retaining legacy fields', async () => {
    storage.set(characterStoreKeyForAccount(account.nickname, account.createdAt), { records: [{ id: 'legacy', name: 'Legacy', note: 'preserved' }] });
    const [record] = await service.list();
    expect(record).toMatchObject({ id: 'legacy', status: 'draft', note: 'preserved' });
    expect(storage.get<{ formatVersion: number }>(characterStoreKeyForAccount(account.nickname, account.createdAt))?.formatVersion).toBe(1);
  });

  it('persists background, feat, and language catalog references with grant provenance', async () => {
    const draft = await service.createDraft('Mira');
    const saved = await service.update(draft.id, {
      background: { id: 'backgrounds.acolyte', category: 'backgrounds' },
      feats: [{ id: 'feats.alert', category: 'feats', sources: [{ id: 'background:backgrounds.acolyte', name: 'Acolyte' }] }],
      languages: ['common', 'elvish', 'dwarvish'].map((id) => ({ id: `languages.${id}`, category: 'languages' as const,
        initialChoice: true, sources: [{ id: 'origin:initial-languages', name: 'Idiomas iniciais' }] })),
    });
    expect((await service.getById(draft.id))?.feats).toEqual(saved.feats);
    expect((await service.getById(draft.id))?.languages).toEqual(saved.languages);
  });

  it('does not let an incomplete draft become playable without explicit validation', async () => {
    const draft = await service.createDraft('Mira');
    await expect(service.complete(draft.id)).rejects.toThrow('Rascunho incompleto');
    expect((await service.getById(draft.id))?.status).toBe('draft');
    await expect(service.update(draft.id, { status: 'complete' })).rejects.toThrow('Transição inválida');
  });

  it('completes only a record that satisfies the composed F02/F03 model contracts', async () => {
    const draft = await service.createDraft('Mira');
    const ready: CharacterRecord = {
      ...draft,
      species: { category: 'species', id: 'species.human' },
      classProgression: [{ classId: 'classes.fighter', levels: 1 }],
      background: { category: 'backgrounds', id: 'backgrounds.acolyte' },
      abilityDistribution: { method: 'standard-array' },
      abilities: createAbilityScoreSet({ strength: 15, dexterity: 14, constitution: 13, intelligence: 12, wisdom: 10, charisma: 8 }),
      selectedSkills: ['athletics', 'perception'],
      proficiencyChoices: [
        { sourceId: 'class:classes.fighter:skills', selections: [{ kind: 'skill', target: 'athletics' }, { kind: 'skill', target: 'perception' }] },
        { sourceId: 'species:species.human:skillful', selections: [{ kind: 'skill', target: 'history' }] },
      ],
      proficiencies: [
        { id: 'athletics', kind: 'skill', target: 'athletics', rank: 'proficient', source: { id: 'background', name: 'Antecedente' } },
        { id: 'perception', kind: 'skill', target: 'perception', rank: 'proficient', source: { id: 'background', name: 'Antecedente' } },
        { id: 'strength-save', kind: 'saving-throw', target: 'strength', rank: 'proficient', source: { id: 'fighter', name: 'Classe' } },
        { id: 'dexterity-save', kind: 'saving-throw', target: 'dexterity', rank: 'proficient', source: { id: 'fighter', name: 'Classe' } },
      ],
      feats: [{ category: 'feats', id: 'feats.alert' }],
      languages: ['languages.common', 'languages.elvish', 'languages.dwarvish'].map((id) => ({ category: 'languages' as const, id })),
      // This fixture represents an already persisted character from before F04-F.
      startingEquipment: undefined,
      inventory: [{ item: { category: 'equipment', id: 'equipment.adventurers-pack' }, quantity: 1 }],
      hitPoints: createHitPointTrack('fighter', 1),
      armorClassSetup: { base: { kind: 'unarmored' }, modifiers: [] },
      movement: { walk: 30 },
    };
    await service.save(ready);
    const completed = await service.complete(draft.id);
    expect(completed.status).toBe('complete');
    await expect(service.update(draft.id, { abilities: undefined })).rejects.toThrow('Rascunho incompleto');
  });
});
