import { Injectable } from '@angular/core';

const STORAGE_SCHEMA_VERSION = 1;

interface StorageEnvelope<T> {
  schemaVersion: number;
  payload: T;
}

@Injectable({ providedIn: 'root' })
export class LocalStorageService {
  get<T>(key: string): T | null {
    try {
      const rawValue = localStorage.getItem(key);
      if (rawValue === null) return null;

      const parsed: unknown = JSON.parse(rawValue);
      if (!this.isEnvelope<T>(parsed)) {
        localStorage.removeItem(key);
        return null;
      }

      return parsed.payload;
    } catch {
      this.removeInvalidValue(key);
      return null;
    }
  }

  set<T>(key: string, payload: T): void {
    const envelope: StorageEnvelope<T> = {
      schemaVersion: STORAGE_SCHEMA_VERSION,
      payload,
    };
    localStorage.setItem(key, JSON.stringify(envelope));
  }

  remove(key: string): void {
    localStorage.removeItem(key);
  }

  private isEnvelope<T>(value: unknown): value is StorageEnvelope<T> {
    return typeof value === 'object'
      && value !== null
      && 'schemaVersion' in value
      && value.schemaVersion === STORAGE_SCHEMA_VERSION
      && 'payload' in value;
  }

  private removeInvalidValue(key: string): void {
    try {
      localStorage.removeItem(key);
    } catch {
      // Storage can be unavailable in restricted browser contexts.
    }
  }
}
