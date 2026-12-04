import { LocalStorageService } from '../storage/local-storage.service';
import { LocalProfileService } from './local-profile.service';
import { LocalAccountService } from './local-account.service';

describe('LocalProfileService', () => {
  let service: LocalProfileService;
  let storage: LocalStorageService;

  beforeEach(() => {
    localStorage.clear();
    storage = new LocalStorageService();
    service = new LocalProfileService(storage);
  });

  it('creates and restores a profile while preserving its creation date on edits', () => {
    const created = service.save('  Morgana  ', 'neutral', undefined, { zodiacId: 'zodiac-leo' });
    expect(created.username).toBe('Morgana');
    expect(created.createdAt).toMatch(/^\d{4}-/);

    const restored = new LocalProfileService(storage).profile;
    expect(restored).toEqual(created);
    expect(service.save('Morgana Vale', 'neutral', undefined, { zodiacId: 'zodiac-leo' }).createdAt).toBe(created.createdAt);
  });

  it('restores an active local session across reloads and keeps a saved profile inactive after logout', () => {
    const saved = service.save('Morgana', 'neutral', undefined, { zodiacId: 'zodiac-leo' });
    expect(new LocalProfileService(storage).activeProfile).toEqual(saved);

    service.deactivate();
    const reloadedAfterLogout = new LocalProfileService(storage);
    expect(reloadedAfterLogout.profile).toEqual(saved);
    expect(reloadedAfterLogout.activeProfile).toBeNull();

    expect(reloadedAfterLogout.activate()).toEqual(saved);
    expect(new LocalProfileService(storage).activeProfile).toEqual(saved);
  });

  it('rejects invalid values and removes the profile on deletion', () => {
    expect(() => service.save('A', 'moon')).toThrow('Perfil inválido.');
    service.save('Morgana', 'neutral', undefined, { zodiacId: 'zodiac-leo' });
    service.delete();
    expect(service.profile).toBeNull();
  });

  it('requires a valid explicit zodiac before profile finalization', () => {
    expect(() => service.save('Morgana', 'neutral')).toThrow('Perfil inválido.');
    expect(() => service.save('Morgana', 'neutral', undefined, { zodiacId: 'arcana-sun' })).toThrow('Perfil inválido.');
    expect(() => service.save('Morgana', 'zodiac-aries', undefined, { zodiacId: 'zodiac-aries' })).toThrow('Perfil inválido.');
    expect(service.save('Morgana', 'neutral', undefined, { zodiacId: 'zodiac-aries' }).zodiacId).toBe('zodiac-aries');
  });

  it('migrates existing legacy data without granting the reserved creator identity', () => {
    const legacy = { username: 'Amandoka', avatar: 'moon', createdAt: '2025-04-03T12:00:00.000Z' };
    storage.set('amandoka-magicka.local-profile', legacy);

    const migrated = service.profile;
    expect(migrated).toMatchObject({
      ...legacy,
      profileVersion: 2,
      avatarSource: 'preset',
      creatorIdentity: null,
    });
    expect(storage.get('amandoka-magicka.local-profile')).toEqual(migrated);

    expect(() => service.save('Amandoka', 'moon', undefined, { zodiacId: 'zodiac-leo' })).toThrow('Perfil inválido.');
    expect(service.profile?.createdAt).toBe(legacy.createdAt);
    expect(service.profile?.creatorIdentity).toBeNull();
    expect(service.profile?.avatar).toBe('moon');
  });

  it('does not grant the creator identity to a new profile or a legacy nickname imitation', () => {
    expect(() => service.save('Amandoka', 'moon')).toThrow('Perfil inválido.');

    expect(service.save('Morgana', 'neutral', undefined, { zodiacId: 'zodiac-leo' }).creatorIdentity).toBeNull();
    service.delete();

    storage.set('amandoka-magicka.local-profile', {
      username: 'Amandoka Silva', avatar: 'moon', createdAt: '2025-04-03T12:00:00.000Z',
    });
    expect(service.profile?.creatorIdentity).toBeNull();
  });

  it('migrates a recognized symbolic avatar into its optional identity field without replacing the avatar', () => {
    storage.set('amandoka-magicka.local-profile', {
      username: 'Morgana', avatar: 'zodiac-leo', createdAt: '2025-04-03T12:00:00.000Z',
      profileVersion: 2, avatarSource: 'preset', creatorIdentity: null,
    });
    expect(service.profile).toMatchObject({ avatar: 'zodiac-leo', zodiacId: 'zodiac-leo' });
  });

  it('stores profiles per signed-in local account', async () => {
    const accounts = new LocalAccountService(storage);
    const profiles = new LocalProfileService(storage, accounts);
    await accounts.register('Morgana', 'a long test passphrase');
    const morgana = profiles.save('Morgana', 'neutral', undefined, { zodiacId: 'zodiac-leo' });
    accounts.signOut();

    await accounts.register('Selene', 'another long passphrase');
    expect(profiles.profile).toBeNull();
    const selene = profiles.save('Selene', 'neutral', undefined, { zodiacId: 'zodiac-pisces' });

    accounts.signOut();
    await accounts.login('Morgana', 'a long test passphrase');
    expect(profiles.profile).toEqual(morgana);
    expect(profiles.profile).not.toEqual(selene);
  });
});
