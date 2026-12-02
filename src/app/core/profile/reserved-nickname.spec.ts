import { isCanonicalCreatorNickname, isReservedCreatorNickname, normalizeNickname, validateNickname } from './reserved-nickname';

describe('reserved nickname policy (F01-R2)', () => {
  it.each([
    'Amandoka', 'AMANDOKA', 'Am4nd0ka', '4m4nd0k4', 'Amandoka999', 'Amandoka_Silva',
    'A.M.A.N.D.O.K.A', 'LadyAmandoka', 'Amandokaaa', 'Amandokka', 'AmandokaMagicka',
    'Amandoka Mágicka', 'Am4nd0kaM4g1ck4', 'AmandokaMagika', 'AmandokaMagickaOficial',
    'Amandok', 'Amnadoka', 'Amandokaa', 'Amаndoka', 'Am\u200bandoka',
  ])('blocks reserved imitation %s', (nickname) => expect(isReservedCreatorNickname(nickname)).toBe(true));

  it('normalizes accents, separators, invisible characters, leetspeak and Unicode confusables', () => {
    expect(normalizeNickname('A.M.A.N.D.O.K.A')).toBe('amandoka');
    expect(normalizeNickname('Amandoka Mágicka')).toBe('amandokamagicka');
    expect(normalizeNickname('Am\u200bandoka')).toBe('amandoka');
    expect(isReservedCreatorNickname('Amаndoka')).toBe(true); // Cyrillic small a
    expect(isReservedCreatorNickname('Am4nd0kaM4g1ck4')).toBe(true);
  });

  it('keeps common neighboring names available and only recognizes the exact legacy creator name', () => {
    for (const name of ['Amanda', 'AmandaSilva', 'MagickaWizard', 'DarkMage', 'Arcana', 'LadyAmanda']) {
      expect(validateNickname(name)).toMatchObject({ valid: true });
    }
    expect(isCanonicalCreatorNickname('Amandoka')).toBe(true);
    expect(isCanonicalCreatorNickname('Amandoka Silva')).toBe(false);
    expect(isCanonicalCreatorNickname('A.man.doka')).toBe(false);
    expect(isCanonicalCreatorNickname('amandoka')).toBe(false);
  });

  it('supports exact normalized availability checks for a future known-name source', () => {
    expect(validateNickname('Morgana', { existingNicknames: ['Morgána'] })).toMatchObject({ valid: false, error: 'taken' });
    expect(validateNickname('Morgana', { existingNicknames: ['Morrigan'] }).valid).toBe(true);
  });
});
