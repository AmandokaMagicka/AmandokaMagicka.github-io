import type { CharacterRecord } from './character';

export const CHARACTER_EXPORT_FORMAT = 'amandoka-magicka.character';
export const CHARACTER_EXPORT_VERSION = 1;

export interface CharacterExportFile {
  format: typeof CHARACTER_EXPORT_FORMAT;
  formatVersion: typeof CHARACTER_EXPORT_VERSION;
  exportedAt: string;
  character: CharacterRecord;
}

export class CharacterTransferError extends Error {
  constructor(message: string) { super(message); this.name = 'CharacterTransferError'; }
}

export function exportCharacterJson(character: CharacterRecord, exportedAt: string): string {
  if (!validDate(exportedAt)) throw new CharacterTransferError('Data de exportação inválida.');
  return JSON.stringify({ format: CHARACTER_EXPORT_FORMAT, formatVersion: CHARACTER_EXPORT_VERSION, exportedAt, character }, null, 2);
}

/** Accepts the versioned file produced by this application and rejects arbitrary JSON. */
export function readCharacterExport(value: unknown): CharacterRecord {
  let parsed = value;
  if (typeof value === 'string') {
    try { parsed = JSON.parse(value); }
    catch { throw new CharacterTransferError('O arquivo não contém JSON válido.'); }
  }
  if (!isRecord(parsed) || parsed['format'] !== CHARACTER_EXPORT_FORMAT || parsed['formatVersion'] !== CHARACTER_EXPORT_VERSION
      || !validDate(parsed['exportedAt']) || !isRecord(parsed['character'])) {
    throw new CharacterTransferError('Formato de personagem não reconhecido ou versão incompatível.');
  }
  return parsed['character'] as unknown as CharacterRecord;
}

function validDate(value: unknown): value is string {
  return typeof value === 'string' && Number.isFinite(Date.parse(value));
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
