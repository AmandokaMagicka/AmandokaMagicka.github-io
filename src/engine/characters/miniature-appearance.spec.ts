import { CHARACTER_MINIATURE_FORMAT_VERSION, MINIATURE_COMPONENT_TYPES, CharacterMiniatureAppearance,
  createCharacterMiniatureAppearance, validateCharacterMiniatureAppearance } from './miniature-appearance';

const allComponents: CharacterMiniatureAppearance = {
  formatVersion: CHARACTER_MINIATURE_FORMAT_VERSION,
  layers: MINIATURE_COMPONENT_TYPES.map((component, order) => ({
    id: `layer:${component}`, component, order,
    asset: { id: `asset:${component}`, path: `assets/miniatures/${component}.png`, format: 'png', transparency: 'alpha' },
    ...(component === 'skin-tone' || component === 'clothing' ? { colors: { primary: '#a0522d', trim: '#d4af37' } } : {}),
  })),
};

describe('character miniature appearance model', () => {
  it('creates an empty versioned visual configuration and represents every independent component', () => {
    expect(createCharacterMiniatureAppearance()).toEqual({ formatVersion: 1, layers: [] });
    expect(validateCharacterMiniatureAppearance(allComponents)).toEqual(allComponents);
    expect(new Set(allComponents.layers.map((layer) => layer.order)).size).toBe(MINIATURE_COMPONENT_TYPES.length);
    expect(allComponents.layers.every((layer) => layer.asset.format === 'png' && layer.asset.transparency === 'alpha')).toBe(true);
  });

  it('accepts named color variations for tintable components', () => {
    const appearance = validateCharacterMiniatureAppearance(allComponents);
    expect(appearance.layers.find((layer) => layer.component === 'skin-tone')?.colors).toEqual({ primary: '#a0522d', trim: '#d4af37' });
  });

  it.each([
    ['unknown format version', { ...allComponents, formatVersion: 2 }],
    ['duplicate layer IDs', { ...allComponents, layers: [allComponents.layers[0], allComponents.layers[0]] }],
    ['duplicate paint order', { ...allComponents, layers: [allComponents.layers[0], { ...allComponents.layers[1], order: 0 }] }],
    ['non-PNG assets', { ...allComponents, layers: [{ ...allComponents.layers[0], asset: { ...allComponents.layers[0].asset, format: 'jpeg' } }] }],
    ['assets without alpha', { ...allComponents, layers: [{ ...allComponents.layers[0], asset: { ...allComponents.layers[0].asset, transparency: 'opaque' } }] }],
    ['remote or traversing asset paths', { ...allComponents, layers: [{ ...allComponents.layers[0], asset: { ...allComponents.layers[0].asset, path: '../outside.png' } }] }],
    ['invalid color values', { ...allComponents, layers: [{ ...allComponents.layers[0], colors: { skin: 'red' } }] }],
    ['invalid component types', { ...allComponents, layers: [{ ...allComponents.layers[0], component: 'animation' }] }],
  ])('rejects %s', (_name, value) => {
    expect(() => validateCharacterMiniatureAppearance(value)).toThrow();
  });
});
