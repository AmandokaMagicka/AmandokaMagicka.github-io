import { LocalStorageService } from '../storage/local-storage.service';
import { VisualPreferencesService } from './visual-preferences.service';

describe('VisualPreferencesService', () => {
  beforeEach(() => localStorage.clear());

  it('persists the reduced-motion preference and applies it to the document root', () => {
    const service = new VisualPreferencesService(new LocalStorageService());
    expect(service.reducedMotion).toBe(false);
    expect(document.documentElement.hasAttribute('data-reduced-motion')).toBe(false);
    service.setReducedMotion(true);
    expect(service.reducedMotion).toBe(true);
    expect(document.documentElement.hasAttribute('data-reduced-motion')).toBe(true);
    expect(new VisualPreferencesService(new LocalStorageService()).reducedMotion).toBe(true);
  });
});
