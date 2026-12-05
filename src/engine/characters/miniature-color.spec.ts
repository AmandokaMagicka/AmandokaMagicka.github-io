import { MINIATURE_BODY_FIXTURE_PIXELS, MINIATURE_BODY_PNG_FIXTURE, MINIATURE_OVERLAY_FIXTURE_PIXELS,
  MINIATURE_OVERLAY_PNG_FIXTURE } from './miniature-png-fixtures';
import { recolorMiniaturePixels } from './miniature-color';

function readFixtureHeader(dataUrl: string) {
  const encoded = dataUrl.slice(dataUrl.indexOf(',') + 1);
  const bytes = Uint8Array.from(atob(encoded), (character) => character.charCodeAt(0));
  const read32 = (offset: number) => new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(offset, false);
  return { width: read32(16), height: read32(20), bitDepth: bytes[24], colorType: bytes[25] };
}

describe('miniature PNG color processing', () => {
  it('uses small RGBA PNG fixtures with known dimensions and alpha channels', () => {
    expect(readFixtureHeader(MINIATURE_BODY_PNG_FIXTURE)).toEqual({ width: 2, height: 2, bitDepth: 8, colorType: 6 });
    expect(readFixtureHeader(MINIATURE_OVERLAY_PNG_FIXTURE)).toEqual({ width: 2, height: 2, bitDepth: 8, colorType: 6 });
    expect([...MINIATURE_BODY_FIXTURE_PIXELS].filter((_value, index) => index % 4 === 3)).toEqual([255, 0, 128, 255]);
    expect([...MINIATURE_OVERLAY_FIXTURE_PIXELS].filter((_value, index) => index % 4 === 3)).toEqual([255, 0, 180, 255]);
  });

  it('recolors only declared slots while preserving every alpha value and source buffer', () => {
    const result = recolorMiniaturePixels(MINIATURE_BODY_FIXTURE_PIXELS, { skin: '#ff00ff' }, { skin: '#e8c9a8' });
    expect([...result]).toEqual([
      232, 201, 168, 255, 0, 0, 0, 0,
      232, 201, 168, 128, 255, 255, 255, 255,
    ]);
    expect([...MINIATURE_BODY_FIXTURE_PIXELS]).toEqual([255, 0, 255, 255, 0, 0, 0, 0, 255, 0, 255, 128, 255, 255, 255, 255]);
  });

  it('applies several independent color slots and ignores unsupported names safely', () => {
    const result = recolorMiniaturePixels(MINIATURE_OVERLAY_FIXTURE_PIXELS,
      { iris: '#00ff00', hair: '#00ffff' }, { iris: '#68442c', hair: '#c5c3cc', trim: '#ffffff' });
    expect([...result]).toEqual([
      104, 68, 44, 255, 0, 0, 0, 0,
      197, 195, 204, 180, 255, 255, 255, 255,
    ]);
  });
});
