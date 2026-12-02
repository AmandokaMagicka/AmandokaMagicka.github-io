import { Injectable } from '@angular/core';
import { LocalStorageService } from '../storage/local-storage.service';

const KEY = 'amandoka-magicka.visual-preferences';

@Injectable({ providedIn: 'root' })
export class VisualPreferencesService {
  constructor(private readonly storage: LocalStorageService) { this.apply(); }
  get reducedMotion(): boolean { return this.storage.get<boolean>(KEY) === true; }
  setReducedMotion(value: boolean): void {
    this.storage.set(KEY, value);
    this.apply();
  }
  private apply(): void {
    if (typeof document !== 'undefined') document.documentElement.toggleAttribute('data-reduced-motion', this.reducedMotion);
  }
}
