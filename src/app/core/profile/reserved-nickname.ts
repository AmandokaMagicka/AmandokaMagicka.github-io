const CREATOR_NICKNAME = 'amandoka';

const CONFUSABLES: Readonly<Record<string, string>> = {
  а: 'a', А: 'a', Α: 'a', α: 'a', е: 'e', Е: 'e', Ε: 'e', ε: 'e', о: 'o', О: 'o', Ο: 'o', ο: 'o',
  р: 'p', Р: 'p', Ρ: 'p', ρ: 'p', с: 'c', С: 'c', х: 'x', Х: 'x', Χ: 'x', χ: 'x', у: 'y', У: 'y',
  і: 'i', І: 'i', Ι: 'i', ι: 'i', ј: 'j', Ј: 'j', к: 'k', К: 'k', Κ: 'k', κ: 'k', м: 'm', М: 'm',
  т: 't', Т: 't', Τ: 't', в: 'b', В: 'b', н: 'h', Н: 'h', Η: 'h', һ: 'h', ԁ: 'd',
  ѕ: 's', Ѕ: 's', ɡ: 'g', զ: 'q', ԛ: 'q', ӏ: 'l', Ӏ: 'l', ℓ: 'l',
};
const LEET: Readonly<Record<string, string>> = {
  '0': 'o', '1': 'i', '!': 'i', '|': 'i', '3': 'e', '4': 'a', '@': 'a',
  '5': 's', '$': 's', '6': 'g', '7': 't', '8': 'b', '9': 'g', '2': 'z',
};

export type NicknameError = 'required' | 'length' | 'reserved' | 'taken';
export interface NicknameValidation {
  valid: boolean;
  normalized: string;
  error?: NicknameError;
}

/** Normalizes Unicode lookalikes, leetspeak, accents, punctuation, and repeated letters. */
export function normalizeNickname(value: string): string {
  if (typeof value !== 'string') return '';
  const decomposed = value.normalize('NFKD').replace(/[\u0300-\u036f]/g, '');
  const mapped = [...decomposed].map((character) => CONFUSABLES[character] ?? LEET[character] ?? character).join('');
  return mapped.toLowerCase().replace(/[^a-z0-9]/g, '').replace(/(.)\1+/g, '$1');
}

/** Exact legacy nickname check used only when migrating the pre-existing creator record. */
export function isCanonicalCreatorNickname(value: string): boolean {
  return typeof value === 'string' && value.trim() === 'Amandoka';
}

export function isReservedCreatorNickname(value: string): boolean {
  const normalized = normalizeNickname(value);
  if (!normalized) return false;
  if (normalized.includes(CREATOR_NICKNAME)) return true;

  // A bounded edit distance catches close spellings while leaving common “Amanda” available.
  const distance = damerauLevenshtein(normalized, CREATOR_NICKNAME);
  const threshold = normalized.length >= 8 ? 2 : 1;
  return distance <= threshold;
}

/** Supports future availability checks using a caller-provided set of known nicknames. */
export function validateNickname(
  nickname: string,
  options: { existingNicknames?: readonly string[]; allowReservedCreator?: boolean } = {},
): NicknameValidation {
  if (typeof nickname !== 'string' || nickname.trim().length === 0) return { valid: false, normalized: '', error: 'required' };
  const trimmed = nickname.trim();
  const normalized = normalizeNickname(trimmed);
  if ([...trimmed].length < 2 || [...trimmed].length > 24 || normalized.length === 0) {
    return { valid: false, normalized, error: 'length' };
  }
  if (!options.allowReservedCreator && isReservedCreatorNickname(trimmed)) return { valid: false, normalized, error: 'reserved' };
  if (options.existingNicknames?.some((name) => normalizeNickname(name) === normalized)) {
    return { valid: false, normalized, error: 'taken' };
  }
  return { valid: true, normalized };
}

function damerauLevenshtein(left: string, right: string): number {
  const rows = left.length + 1;
  const columns = right.length + 1;
  const distance = Array.from({ length: rows }, () => Array<number>(columns).fill(0));
  for (let i = 0; i < rows; i++) distance[i][0] = i;
  for (let j = 0; j < columns; j++) distance[0][j] = j;
  for (let i = 1; i < rows; i++) {
    for (let j = 1; j < columns; j++) {
      const cost = left[i - 1] === right[j - 1] ? 0 : 1;
      distance[i][j] = Math.min(
        distance[i - 1][j] + 1,
        distance[i][j - 1] + 1,
        distance[i - 1][j - 1] + cost,
      );
      if (i > 1 && j > 1 && left[i - 1] === right[j - 2] && left[i - 2] === right[j - 1]) {
        distance[i][j] = Math.min(distance[i][j], distance[i - 2][j - 2] + cost);
      }
    }
  }
  return distance[left.length][right.length];
}
