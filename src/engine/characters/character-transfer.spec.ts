import { CharacterRecord } from './character';
import { exportCharacterJson, readCharacterExport } from './character-transfer';

const character = { id: 'hero-1', name: 'Mira', status: 'draft' } as CharacterRecord;

describe('character JSON transfer', () => {
  it('writes a versioned JSON file and reads the same character data', () => {
    const exported = exportCharacterJson(character, '2026-12-04T12:00:00.000Z');
    expect(JSON.parse(exported)).toMatchObject({ format: 'amandoka-magicka.character', formatVersion: 1, character });
    expect(readCharacterExport(exported)).toEqual(character);
  });

  it('rejects malformed JSON, unrelated payloads, and unsupported versions', () => {
    expect(() => readCharacterExport('{broken')).toThrow('JSON válido');
    expect(() => readCharacterExport({ name: 'Mira' })).toThrow('não reconhecido');
    expect(() => readCharacterExport({ format: 'amandoka-magicka.character', formatVersion: 2, exportedAt: '2026-12-04', character })).toThrow('versão incompatível');
  });
});
