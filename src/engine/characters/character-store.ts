import { CatalogManifest } from '../catalog/catalog-types';
import { createConditionState } from '../rules/conditions';
import { CharacterRecord, CharacterStoreV1, CHARACTER_FORMAT_VERSION } from './character';

export class CharacterStoreError extends Error {
  constructor(message: string) { super(message); this.name = 'CharacterStoreError'; }
}

/** Legacy unversioned records are retained and upgraded in memory before being written as version 1. */
export function migrateCharacterStore(value: unknown, manifest: CatalogManifest, now: string): CharacterStoreV1 {
  if (value === null) return { formatVersion: CHARACTER_FORMAT_VERSION, reservedIds: [], records: [] };
  if (!isRecord(value)) throw new CharacterStoreError('Armazenamento de personagens inválido; os dados originais foram preservados.');

  if (value['formatVersion'] === CHARACTER_FORMAT_VERSION && Array.isArray(value['records'])) {
    const records = value['records'];
    const reservedIds = Array.isArray(value['reservedIds']) ? value['reservedIds'] : records.flatMap((record) =>
      isRecord(record) && typeof record['id'] === 'string' ? [record['id']] : []);
    return { formatVersion: CHARACTER_FORMAT_VERSION, reservedIds: [...reservedIds], records } as unknown as CharacterStoreV1;
  }

  const legacyRecords = value['formatVersion'] === 0 && Array.isArray(value['characters'])
    ? value['characters']
    : value['formatVersion'] === undefined && Array.isArray(value['records']) ? value['records'] : null;
  if (!legacyRecords) throw new CharacterStoreError('Versão de personagens não suportada; os dados originais foram preservados.');

  const records = legacyRecords.map((legacy): CharacterRecord => {
    if (!isRecord(legacy) || typeof legacy['id'] !== 'string' || typeof legacy['name'] !== 'string') {
      throw new CharacterStoreError('Registro legado de personagem inválido; os dados originais foram preservados.');
    }
    const id = legacy['id'];
    return {
      ...legacy,
      id,
      name: legacy['name'],
      status: legacy['status'] === 'complete' || legacy['status'] === 'in-adventure' ? legacy['status'] : 'draft',
      experience: Number.isSafeInteger(legacy['experience']) && (legacy['experience'] as number) >= 0 ? legacy['experience'] : 0,
      classProgression: Array.isArray(legacy['classProgression']) ? legacy['classProgression'] : [],
      selectedSkills: Array.isArray(legacy['selectedSkills']) ? legacy['selectedSkills'] : [],
      proficiencies: Array.isArray(legacy['proficiencies']) ? legacy['proficiencies'] : [],
      feats: Array.isArray(legacy['feats']) ? legacy['feats'] : [],
      languages: Array.isArray(legacy['languages']) ? legacy['languages'] : [],
      conditions: isRecord(legacy['conditions']) ? legacy['conditions'] : createConditionState(id),
      inventory: Array.isArray(legacy['inventory']) ? legacy['inventory'] : [],
      equipment: isRecord(legacy['equipment']) ? legacy['equipment'] : {},
      spells: Array.isArray(legacy['spells']) ? legacy['spells'] : [],
      resources: Array.isArray(legacy['resources']) ? legacy['resources'] : [],
      narrative: { backstory: '', personality: '', ideals: '', bonds: '', flaws: '', notes: '', ...(isRecord(legacy['narrative']) ? legacy['narrative'] : {}) },
      catalogSnapshot: isRecord(legacy['catalogSnapshot']) ? legacy['catalogSnapshot'] : { formatVersion: manifest.formatVersion, sourceVersion: 'legacy-unknown' },
      createdAt: typeof legacy['createdAt'] === 'string' ? legacy['createdAt'] : now,
      updatedAt: typeof legacy['updatedAt'] === 'string' ? legacy['updatedAt'] : now,
    } as unknown as CharacterRecord;
  });
  return { formatVersion: CHARACTER_FORMAT_VERSION, reservedIds: records.map((record) => record.id), records };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
