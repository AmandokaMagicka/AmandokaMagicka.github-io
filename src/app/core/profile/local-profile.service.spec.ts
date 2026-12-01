import { LocalStorageService } from '../storage/local-storage.service';
import { LocalProfileService } from './local-profile.service';

describe('LocalProfileService', () => {
  let service: LocalProfileService;
  let storage: LocalStorageService;

  beforeEach(() => {
    localStorage.clear();
    storage = new LocalStorageService();
    service = new LocalProfileService(storage);
  });

  it('creates and restores a profile while preserving its creation date on edits', () => {
    const created = service.save('  Morgana  ', 'moon');
    expect(created.username).toBe('Morgana');
    expect(created.createdAt).toMatch(/^\d{4}-/);

    const restored = new LocalProfileService(storage).profile;
    expect(restored).toEqual(created);
    expect(service.save('Morgana Vale', 'wolf').createdAt).toBe(created.createdAt);
  });

  it('rejects invalid values and removes the profile on deletion', () => {
    expect(() => service.save('A', 'moon')).toThrow('Perfil inválido.');
    service.save('Morgana', 'moon');
    service.delete();
    expect(service.profile).toBeNull();
  });
});
