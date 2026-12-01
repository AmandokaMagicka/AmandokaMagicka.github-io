import { TestBed } from '@angular/core/testing';
import { LocalStorageService } from './local-storage.service';

describe('LocalStorageService', () => {
  let service: LocalStorageService;

  beforeEach(() => {
    localStorage.clear();
    service = TestBed.inject(LocalStorageService);
  });

  it('stores and reads a versioned value', () => {
    service.set('profile', { name: 'Aventureira' });

    expect(JSON.parse(localStorage.getItem('profile') ?? '{}')).toEqual({
      schemaVersion: 1,
      payload: { name: 'Aventureira' },
    });
    expect(service.get<{ name: string }>('profile')).toEqual({ name: 'Aventureira' });
  });

  it('removes malformed and unsupported stored values', () => {
    localStorage.setItem('broken', '{invalid');
    localStorage.setItem('future', JSON.stringify({ schemaVersion: 99, payload: {} }));

    expect(service.get('broken')).toBeNull();
    expect(service.get('future')).toBeNull();
    expect(localStorage.getItem('broken')).toBeNull();
    expect(localStorage.getItem('future')).toBeNull();
  });

  it('removes a stored value by key', () => {
    service.set('preferences', { music: false });
    service.remove('preferences');

    expect(service.get('preferences')).toBeNull();
  });
});
