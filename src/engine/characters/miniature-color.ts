/** Replaces reserved flat RGB slots while leaving every pixel's alpha unchanged. */
export function recolorMiniaturePixels(
  pixels: Uint8ClampedArray,
  sourceSlots: Readonly<Record<string, string>>,
  targetColors: Readonly<Record<string, string>>,
): Uint8ClampedArray {
  if (pixels.length % 4 !== 0) throw new Error('Dados de pixels RGBA inválidos.');
  const replacements = new Map<string, readonly [number, number, number]>();
  for (const [slot, target] of Object.entries(targetColors)) {
    const source = sourceSlots[slot];
    const sourceRgb = parseHexColor(source);
    const targetRgb = parseHexColor(target);
    if (!sourceRgb || !targetRgb) continue;
    replacements.set(source.toLowerCase(), targetRgb);
  }

  const result = new Uint8ClampedArray(pixels);
  for (let index = 0; index < result.length; index += 4) {
    if (result[index + 3] === 0) continue;
    const key = `#${toHex(result[index])}${toHex(result[index + 1])}${toHex(result[index + 2])}`;
    const replacement = replacements.get(key);
    if (!replacement) continue;
    result[index] = replacement[0];
    result[index + 1] = replacement[1];
    result[index + 2] = replacement[2];
  }
  return result;
}

function parseHexColor(value: string | undefined): readonly [number, number, number] | null {
  if (!value || !/^#[\da-fA-F]{6}$/.test(value)) return null;
  return [Number.parseInt(value.slice(1, 3), 16), Number.parseInt(value.slice(3, 5), 16), Number.parseInt(value.slice(5, 7), 16)];
}

function toHex(value: number): string { return value.toString(16).padStart(2, '0'); }
