import { CreatureSizeCategory } from '../rules/creature-size';
import { fitMiniatureComposition, getTacticalCellFootprint, placeTacticalMiniature } from './miniature-tactical';

describe('tactical miniature geometry', () => {
  it('maps the adopted creature sizes to their 5-foot cell footprints', () => {
    const expected: Array<[CreatureSizeCategory, number, number]> = [
      ['Tiny', 0.5, 1], ['Small', 1, 1], ['Medium', 1, 1], ['Large', 2, 4], ['Huge', 3, 9], ['Gargantuan', 4, 16],
    ];
    for (const [size, width, cells] of expected) {
      const footprint = getTacticalCellFootprint(size);
      expect(footprint.widthCells).toBe(width);
      expect(footprint.heightCells).toBe(width);
      expect(footprint.gridCellsTouched).toBe(cells);
    }
    expect(getTacticalCellFootprint('Tiny').squareFraction).toBe(0.25);
    expect(getTacticalCellFootprint('Tiny').creaturesPerCell).toBe(4);
  });

  it('positions token footprints from center, ground, and top-left anchors', () => {
    const center = placeTacticalMiniature('Large', { column: 4, row: 3 }, 64);
    expect(center).toMatchObject({ leftPx: 192, topPx: 128, widthPx: 128, heightPx: 128, anchor: 'footprint-center' });
    const ground = placeTacticalMiniature('Medium', { column: 4, row: 3 }, 64, 5, 'ground-center');
    expect(ground).toMatchObject({ leftPx: 224, topPx: 128, widthPx: 64, heightPx: 64 });
    const topLeft = placeTacticalMiniature('Tiny', { column: 4, row: 3 }, 64, 5, 'top-left');
    expect(topLeft).toMatchObject({ leftPx: 256, topPx: 192, widthPx: 32, heightPx: 32 });
  });

  it('adapts the footprint to a different cell scale and preserves composition aspect ratio', () => {
    expect(getTacticalCellFootprint('Large', 10)).toMatchObject({ widthCells: 1, squareFraction: 1, creaturesPerCell: 16 });
    const fitted = fitMiniatureComposition(1024, 1536, 100, 80);
    expect(fitted.widthPx / fitted.heightPx).toBeCloseTo(1024 / 1536);
    expect(fitted.widthPx).toBeLessThanOrEqual(100);
    expect(fitted.heightPx).toBeLessThanOrEqual(80);
    expect(fitted.leftPx).toBeGreaterThan(0);
  });

  it('rejects invalid cell dimensions, coordinates, and composition geometry', () => {
    expect(() => getTacticalCellFootprint('Medium', 0)).toThrow();
    expect(() => placeTacticalMiniature('Medium', { column: Number.NaN, row: 0 }, 64)).toThrow();
    expect(() => placeTacticalMiniature('Medium', { column: 0, row: 0 }, -1)).toThrow();
    expect(() => fitMiniatureComposition(0, 1, 10, 10)).toThrow();
  });
});
