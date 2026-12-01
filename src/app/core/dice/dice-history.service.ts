import { Injectable } from '@angular/core';
import { DiceRollResult, DIE_SIDES } from '../../../engine/dice/dice-engine';
import { LocalStorageService } from '../storage/local-storage.service';

export interface DiceHistoryEntry {
  createdAt: string;
  result: DiceRollResult;
}

export const DICE_HISTORY_STORAGE_KEY = 'amandoka-magicka.dice-history';
export const MAX_DICE_HISTORY_ENTRIES = 100;

@Injectable({ providedIn: 'root' })
export class DiceHistoryService {
  constructor(private readonly storage: LocalStorageService) {}

  get history(): DiceHistoryEntry[] {
    const stored = this.storage.get<unknown>(DICE_HISTORY_STORAGE_KEY);
    if (!Array.isArray(stored)) return [];
    return stored.filter(isHistoryEntry).slice(0, MAX_DICE_HISTORY_ENTRIES);
  }

  add(result: DiceRollResult): DiceHistoryEntry[] {
    const next = [{ createdAt: new Date().toISOString(), result }, ...this.history]
      .slice(0, MAX_DICE_HISTORY_ENTRIES);
    this.storage.set(DICE_HISTORY_STORAGE_KEY, next);
    return next;
  }

  clear(): void {
    this.storage.remove(DICE_HISTORY_STORAGE_KEY);
  }
}

function isHistoryEntry(value: unknown): value is DiceHistoryEntry {
  if (!isRecord(value) || typeof value['createdAt'] !== 'string' || Number.isNaN(Date.parse(value['createdAt']))) return false;
  const result = value['result'];
  if (!isRecord(result)) return false;
  const sides = result['sides'];
  const count = result['count'];
  const modifier = result['modifier'];
  const mode = result['mode'];
  const rolls = result['rolls'];
  const kept = result['kept'];
  return typeof result['expression'] === 'string'
    && typeof count === 'number'
    && Number.isInteger(count)
    && count >= 1
    && count <= 100
    && typeof sides === 'number'
    && DIE_SIDES.includes(sides as typeof DIE_SIDES[number])
    && typeof modifier === 'number'
    && Number.isSafeInteger(modifier)
    && Math.abs(modifier) <= 1_000_000
    && (mode === 'normal' || mode === 'advantage' || mode === 'disadvantage')
    && Array.isArray(rolls)
    && rolls.every((face) => Number.isInteger(face) && face >= 1 && face <= sides)
    && Array.isArray(kept)
    && kept.every((face) => Number.isInteger(face) && face >= 1 && face <= sides)
    && (mode === 'normal' ? rolls.length === count && kept.length === count : sides === 20 && count === 1 && rolls.length === 2 && kept.length === 1)
    && kept.every((face) => rolls.includes(face))
    && (result['naturalResult'] === null || result['naturalResult'] === 1 || result['naturalResult'] === 20)
    && Number.isSafeInteger(result['total'])
    && result['total'] === kept.reduce<number>((sum, face) => sum + face, modifier);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}
