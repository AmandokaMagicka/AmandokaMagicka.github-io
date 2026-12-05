/** Creature size categories adopted by the SRD 5.2.1 rules data. */
export const CREATURE_SIZE_CATEGORIES = ['Tiny', 'Small', 'Medium', 'Large', 'Huge', 'Gargantuan'] as const;
export type CreatureSizeCategory = typeof CREATURE_SIZE_CATEGORIES[number];

/** Reads the structured size field first and supports the legacy species Size trait description. */
export function getCreatureSizeCategory(mechanics: unknown): CreatureSizeCategory | undefined {
  if (!isRecord(mechanics)) return undefined;
  const rawSize = mechanics['size'];
  const directSize = typeof rawSize === 'string' ? rawSize : isRecord(rawSize) ? rawSize['name'] : undefined;
  const traitSize = Array.isArray(mechanics['traits'])
    ? mechanics['traits'].find((item) => isRecord(item) && String(item['name']).toLowerCase() === 'size') : undefined;
  const description = isRecord(traitSize) && typeof traitSize['desc'] === 'string' ? traitSize['desc'] : '';
  const candidate = typeof directSize === 'string' ? directSize : description.match(/\b(tiny|small|medium|large|huge|gargantuan)\b/i)?.[1];
  return CREATURE_SIZE_CATEGORIES.find((size) => size.toLowerCase() === candidate?.toLowerCase());
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
