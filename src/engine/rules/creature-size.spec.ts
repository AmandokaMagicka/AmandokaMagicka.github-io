import { getCreatureSizeCategory } from './creature-size';

describe('creature size category', () => {
  it('normalizes structured species and monster size records', () => {
    expect(getCreatureSizeCategory({ size: { name: 'Large', key: 'large' } })).toBe('Large');
    expect(getCreatureSizeCategory({ size: 'tiny' })).toBe('Tiny');
  });

  it('reads the legacy Size trait text when structured size is absent', () => {
    expect(getCreatureSizeCategory({ traits: [{ name: 'Size', desc: 'Small (about 3–4 feet tall)' }] })).toBe('Small');
    expect(getCreatureSizeCategory({ traits: [{ name: 'Size', desc: 'Medium or Small, chosen at creation' }] })).toBe('Medium');
  });

  it('returns undefined for unknown or missing size data', () => {
    expect(getCreatureSizeCategory({ size: { name: 'Colossal' } })).toBeUndefined();
    expect(getCreatureSizeCategory({})).toBeUndefined();
    expect(getCreatureSizeCategory(null)).toBeUndefined();
  });
});
