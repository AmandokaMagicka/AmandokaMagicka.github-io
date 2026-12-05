import { CreatureSizeCategory } from '../rules/creature-size';

export type TacticalMiniatureAnchor = 'footprint-center' | 'ground-center' | 'top-left';

export interface TacticalGridCoordinate { column: number; row: number }
export interface TacticalCellFootprint {
  size: CreatureSizeCategory;
  widthCells: number;
  heightCells: number;
  /** Grid squares touched by the footprint. Tiny creatures share one square in four subspaces. */
  gridCellsTouched: number;
  /** Fraction of one grid square occupied by the rules space. */
  squareFraction: number;
  creaturesPerCell: number;
}
export interface TacticalMiniaturePlacement {
  leftPx: number;
  topPx: number;
  widthPx: number;
  heightPx: number;
  footprint: TacticalCellFootprint;
  anchor: TacticalMiniatureAnchor;
}
export interface MiniatureFitBounds { widthPx: number; heightPx: number; leftPx: number; topPx: number; scale: number }

/** Space dimensions in feet from the adopted 5e SRD creature-size table. */
export const CREATURE_SPACE_FEET: Readonly<Record<CreatureSizeCategory, number>> = {
  Tiny: 2.5, Small: 5, Medium: 5, Large: 10, Huge: 15, Gargantuan: 20,
};

export const TACTICAL_MINIATURE_ANCHOR_POINTS: Readonly<Record<TacticalMiniatureAnchor, { x: number; y: number }>> = {
  'footprint-center': { x: 0.5, y: 0.5 },
  'ground-center': { x: 0.5, y: 1 },
  'top-left': { x: 0, y: 0 },
};

/** Converts a rules size into a cell footprint. Tiny occupies one of four 2.5-foot subspaces in a 5-foot square. */
export function getTacticalCellFootprint(size: CreatureSizeCategory, gridCellFeet = 5): TacticalCellFootprint {
  if (!(gridCellFeet > 0) || !Number.isFinite(gridCellFeet)) throw new Error('A dimensão da célula deve ser positiva.');
  const widthCells = CREATURE_SPACE_FEET[size] / gridCellFeet;
  const gridCellsTouched = Math.ceil(widthCells) ** 2;
  const subspacesPerAxis = Math.floor(gridCellFeet / CREATURE_SPACE_FEET.Tiny);
  return {
    size, widthCells, heightCells: widthCells, gridCellsTouched,
    squareFraction: widthCells * widthCells,
    creaturesPerCell: Math.max(1, subspacesPerAxis * subspacesPerAxis),
  };
}

/** Calculates placement from a board coordinate and a named anchor; it does not move or validate a creature. */
export function placeTacticalMiniature(
  size: CreatureSizeCategory,
  position: TacticalGridCoordinate,
  cellSizePx: number,
  gridCellFeet = 5,
  anchor: TacticalMiniatureAnchor = 'footprint-center',
): TacticalMiniaturePlacement {
  if (!Number.isFinite(cellSizePx) || cellSizePx <= 0) throw new Error('A dimensão visual da célula deve ser positiva.');
  if (!Number.isFinite(position.column) || !Number.isFinite(position.row)) throw new Error('A posição da miniatura deve ser finita.');
  const anchorPoint = TACTICAL_MINIATURE_ANCHOR_POINTS[anchor];
  if (!anchorPoint) throw new Error('Ponto de ancoragem desconhecido.');
  const footprint = getTacticalCellFootprint(size, gridCellFeet);
  const widthPx = footprint.widthCells * cellSizePx;
  const heightPx = footprint.heightCells * cellSizePx;
  return {
    leftPx: position.column * cellSizePx - anchorPoint.x * widthPx,
    topPx: position.row * cellSizePx - anchorPoint.y * heightPx,
    widthPx, heightPx, footprint, anchor,
  };
}

/** Fits a proportional composition into a token footprint without cropping or distorting transparency. */
export function fitMiniatureComposition(
  compositionWidth: number,
  compositionHeight: number,
  footprintWidthPx: number,
  footprintHeightPx: number,
  insetFraction = 0.08,
): MiniatureFitBounds {
  if (![compositionWidth, compositionHeight, footprintWidthPx, footprintHeightPx].every(Number.isFinite)
    || compositionWidth <= 0 || compositionHeight <= 0 || footprintWidthPx <= 0 || footprintHeightPx <= 0
    || !Number.isFinite(insetFraction) || insetFraction < 0 || insetFraction >= 0.5) {
    throw new Error('As dimensões da composição tática são inválidas.');
  }
  const availableWidth = footprintWidthPx * (1 - insetFraction * 2);
  const availableHeight = footprintHeightPx * (1 - insetFraction * 2);
  const scale = Math.min(availableWidth / compositionWidth, availableHeight / compositionHeight);
  const widthPx = compositionWidth * scale;
  const heightPx = compositionHeight * scale;
  return { widthPx, heightPx, leftPx: (footprintWidthPx - widthPx) / 2,
    topPx: (footprintHeightPx - heightPx) / 2, scale };
}
