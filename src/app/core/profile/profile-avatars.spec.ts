import { LEGACY_AVATARS, MAJOR_ARCANA_AVATARS, PROFILE_AVATAR_CATALOG, PROFILE_AVATAR_GROUPS, ZODIAC_AVATARS } from './profile-avatars';

describe('profile avatar catalog (F01-R1)', () => {
  it('preserves the original avatars and includes the neutral portrait plus 34 symbolic options', () => {
    expect(LEGACY_AVATARS.map(({ id }) => id)).toEqual(['neutral', 'moon', 'sun', 'raven', 'wolf', 'star']);
    expect(ZODIAC_AVATARS).toHaveLength(12);
    expect(MAJOR_ARCANA_AVATARS).toHaveLength(22);
    expect(PROFILE_AVATAR_CATALOG).toHaveLength(40);
    expect(PROFILE_AVATAR_GROUPS.map(({ name }) => name)).toEqual(['Clássicos', 'Zodíaco', 'Arcanos Maiores']);
    expect(new Set(PROFILE_AVATAR_CATALOG.map(({ id }) => id)).size).toBe(40);
    expect(new Set(PROFILE_AVATAR_CATALOG.map(({ name }) => name)).size).toBe(40);
    expect(PROFILE_AVATAR_CATALOG.every(({ name, symbol }) => name.length > 0 && symbol.length > 0)).toBe(true);
  });
});
