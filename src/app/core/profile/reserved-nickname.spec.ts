import { isCanonicalCreatorNickname, isReservedCreatorNickname, normalizeNickname, validateNickname } from './reserved-nickname';

describe('reserved nickname policy (F01-R1)', () => {
  it.each([
    'Amandoka', 'amandoka', 'AMANDOKA', 'Am4nd0ka', 'Amandoka123', 'Amandoka_Silva',
    'A.man.doka', 'Amandokka', 'Amandaoka', 'xAmandokax', 'Amand0k4',
    'AmandokaOficial', 'Amandoka.Magicka', 'Αmаndoka', 'аmandoka', 'Аmandoka', 'amandokaaaa',
  ])('blocks reserved imitation %s', (nickname) => expect(isReservedCreatorNickname(nickname)).toBe(true));

  it('normalizes punctuation, accents, repeated letters, leetspeak and confusable characters', () => {
    expect(normalizeNickname('A.man_dokka.')).toBe('amandoka');
    expect(isReservedCreatorNickname('Amandoka!')).toBe(true);
    expect(normalizeNickname('Αmаnd0ka')).toBe('amandoka');
  });

  it('keeps the creator migration check exact and does not block the common name Amanda', () => {
    expect(isCanonicalCreatorNickname('Amandoka')).toBe(true);
    expect(isCanonicalCreatorNickname('Amandoka Silva')).toBe(false);
    expect(isCanonicalCreatorNickname('A.man.doka')).toBe(false);
    expect(isCanonicalCreatorNickname('amandoka')).toBe(false);
    expect(validateNickname('Amanda').valid).toBe(true);
    expect(validateNickname('Amanda')).toMatchObject({ valid: true, normalized: 'amanda' });
  });

  it('supports exact normalized availability checks for a future known-name source', () => {
    expect(validateNickname('Morgana', { existingNicknames: ['Morgána'] })).toMatchObject({ valid: false, error: 'taken' });
    expect(validateNickname('Morgana', { existingNicknames: ['Morrigan'] }).valid).toBe(true);
  });
});
