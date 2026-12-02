const RESERVED_BASES = ['amandoka', 'amandokamagicka', 'amandokamagika'] as const;

// Common Cyrillic and Greek homoglyphs mapped to their Latin visual equivalents.
const CONFUSABLES: Readonly<Record<string, string>> = {
  '\u0430': 'a', '\u0410': 'a', '\u03b1': 'a', '\u0391': 'a',
  '\u0435': 'e', '\u0415': 'e', '\u03b5': 'e', '\u0395': 'e',
  '\u043e': 'o', '\u041e': 'o', '\u03bf': 'o', '\u039f': 'o',
  '\u0440': 'p', '\u0420': 'p', '\u03c1': 'p', '\u03a1': 'p',
  '\u0441': 'c', '\u0421': 'c', '\u0445': 'x', '\u0425': 'x', '\u03c7': 'x', '\u03a7': 'x',
  '\u0443': 'y', '\u0423': 'y', '\u0456': 'i', '\u0406': 'i', '\u03b9': 'i', '\u0399': 'i',
  '\u0458': 'j', '\u0408': 'j', '\u043a': 'k', '\u041a': 'k', '\u03ba': 'k', '\u039a': 'k',
  '\u043c': 'm', '\u041c': 'm', '\u0442': 't', '\u0422': 't', '\u03c4': 't', '\u03a4': 't',
  '\u0432': 'b', '\u0412': 'b', '\u043d': 'h', '\u041d': 'h', '\u0397': 'h',
  '\u0455': 's', '\u0405': 's', '\u0261': 'g', '\u2113': 'l',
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

/** Unicode-normalizes, folds accents/confusables/leetspeak and removes separators. */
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
  return RESERVED_BASES.some((reserved) => containsSimilarName(normalized, reserved));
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

/** Match a reserved spelling inside prefixes/suffixes and tolerate up to two local edits. */
function containsSimilarName(candidate: string, reserved: string): boolean {
  if (candidate.includes(reserved)) return true;
  const maxDistance = reserved.length >= 12 ? 2 : 1;
  const minLength = Math.max(2, reserved.length - maxDistance);
  const maxLength = Math.min(candidate.length, reserved.length + maxDistance);
  for (let length = minLength; length <= maxLength; length++) {
    for (let start = 0; start <= candidate.length - length; start++) {
      if (damerauLevenshtein(candidate.slice(start, start + length), reserved) <= maxDistance) return true;
    }
  }
  return false;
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
      distance[i][j] = Math.min(distance[i - 1][j] + 1, distance[i][j - 1] + 1, distance[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && left[i - 1] === right[j - 2] && left[i - 2] === right[j - 1]) {
        distance[i][j] = Math.min(distance[i][j], distance[i - 2][j - 2] + cost);
      }
    }
  }
  return distance[left.length][right.length];
}
