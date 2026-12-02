import { LocalStorageService } from '../storage/local-storage.service';
import { LocalAccountService } from './local-account.service';

describe('LocalAccountService', () => {
  let storage: LocalStorageService;
  let service: LocalAccountService;

  beforeEach(() => {
    localStorage.clear();
    storage = new LocalStorageService();
    service = new LocalAccountService(storage);
  });

  it('stores a salted password verifier instead of the password and accepts a valid login', async () => {
    await service.register('Morgana', 'a long test passphrase');
    const stored = storage.get<Record<string, unknown>>('amandoka-magicka.local-account');
    expect(stored).toMatchObject({ accounts: [{ nickname: 'Morgana' }] });
    expect(JSON.stringify(stored)).not.toContain('a long test passphrase');
    const record = (stored?.['accounts'] as Array<Record<string, unknown>>)[0];
    expect(record['salt']).toBeTruthy();
    expect(record['passwordHash']).toBeTruthy();

    service.signOut();
    await expect(service.login('Morgana', 'a long test passphrase')).resolves.toBeUndefined();
    expect(service.activeNickname).toBe('Morgana');
  });

  it('rejects wrong credentials, reserved nicknames, short passwords, and duplicate local registration', async () => {
    await expect(service.register('Amandoka', 'a long test passphrase')).rejects.toThrow('nickname-invalid');
    await expect(service.register('Morgana', 'short')).rejects.toThrow('password-invalid');
    await service.register('Morgana', 'a long test passphrase');
    service.signOut();
    await expect(service.login('Morgana', 'incorrect passphrase')).rejects.toThrow('credentials-invalid');
    await expect(service.register('Morgana', 'another long passphrase')).rejects.toThrow('account-exists');
  });

  it('changes the password, persists an opted-in session, and deletes local credentials', async () => {
    await service.register('Morgana', 'a long test passphrase');
    await service.changePassword('a long test passphrase', 'a different passphrase');
    service.signOut();
    await expect(service.login('Morgana', 'a long test passphrase')).rejects.toThrow('credentials-invalid');
    await service.login('Morgana', 'a different passphrase', true);
    expect(new LocalAccountService(storage).activeNickname).toBe('Morgana');
    service.deleteAccount();
    expect(service.account).toBeNull();
    expect(new LocalAccountService(storage).activeNickname).toBeNull();
  });

  it('keeps multiple local accounts under separate password verifiers', async () => {
    await service.register('Morgana', 'a long test passphrase');
    service.signOut();
    await service.register('Selene', 'another long passphrase');
    service.signOut();
    await service.login('Morgana', 'a long test passphrase');
    expect(service.activeNickname).toBe('Morgana');
    await expect(service.login('Selene', 'a long test passphrase')).rejects.toThrow('credentials-invalid');
  });

  it('keeps an unfinished profile draft across logout and a later login', async () => {
    await service.register('Morgana', 'a long test passphrase');
    service.updateProfileDraft({ zodiacId: 'zodiac-libra', arcanaId: null, imageRef: 'image-ref-1' });
    service.signOut();
    await service.login('Morgana', 'a long test passphrase');
    expect(service.profileDraft).toEqual({ zodiacId: 'zodiac-libra', arcanaId: null, imageRef: 'image-ref-1' });
    service.clearProfileDraft();
    expect(service.profileDraft).toBeUndefined();
  });

  it('rolls back a new account and reports a session persistence failure', async () => {
    const originalSet = storage.set.bind(storage);
    vi.spyOn(storage, 'set').mockImplementation((key, payload) => {
      if (key === 'amandoka-magicka.local-account-session') throw new Error('storage unavailable');
      originalSet(key, payload);
    });

    await expect(service.register('Morgana', 'a long test passphrase')).rejects.toThrow('persistence-error');
    expect(storage.get('amandoka-magicka.local-account')).toBeNull();
    expect(service.activeNickname).toBeNull();
  });
});
