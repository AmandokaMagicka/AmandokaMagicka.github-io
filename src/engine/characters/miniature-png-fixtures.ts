/** Tiny RGBA test fixtures only; these are technical patterns, not character art. */
export const MINIATURE_BODY_PNG_FIXTURE = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAGElEQVR4nGP4z/D/PwMI/Gf43/D/////AEhMCXglMFpMAAAAAElFTkSuQmCC';
export const MINIATURE_OVERLAY_PNG_FIXTURE = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAF0lEQVR4nGNg+M/wnwEM/v/f8v////8AOGEIrc39p4UAAAAASUVORK5CYII=';

/** RGBA values encoded by the fixtures; transparent pixels deliberately include nonzero RGB. */
export const MINIATURE_BODY_FIXTURE_PIXELS = new Uint8ClampedArray([
  255, 0, 255, 255, 0, 0, 0, 0,
  255, 0, 255, 128, 255, 255, 255, 255,
]);

export const MINIATURE_OVERLAY_FIXTURE_PIXELS = new Uint8ClampedArray([
  0, 255, 0, 255, 0, 0, 0, 0,
  0, 255, 255, 180, 255, 255, 255, 255,
]);
