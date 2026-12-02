export const LEGACY_AVATARS = [
  { id: 'neutral', name: 'Retrato neutro', symbol: '◉' },
  { id: 'moon', name: 'Lua', symbol: '☾' },
  { id: 'sun', name: 'Sol', symbol: '☼' },
  { id: 'raven', name: 'Corvo', symbol: '♜' },
  { id: 'wolf', name: 'Lobo', symbol: '♢' },
  { id: 'star', name: 'Estrela', symbol: '✦' },
] as const;

export const ZODIAC_AVATARS = [
  { id: 'zodiac-aries', name: 'Áries', symbol: '♈' },
  { id: 'zodiac-taurus', name: 'Touro', symbol: '♉' },
  { id: 'zodiac-gemini', name: 'Gêmeos', symbol: '♊' },
  { id: 'zodiac-cancer', name: 'Câncer', symbol: '♋' },
  { id: 'zodiac-leo', name: 'Leão', symbol: '♌' },
  { id: 'zodiac-virgo', name: 'Virgem', symbol: '♍' },
  { id: 'zodiac-libra', name: 'Libra', symbol: '♎' },
  { id: 'zodiac-scorpio', name: 'Escorpião', symbol: '♏' },
  { id: 'zodiac-sagittarius', name: 'Sagitário', symbol: '♐' },
  { id: 'zodiac-capricorn', name: 'Capricórnio', symbol: '♑' },
  { id: 'zodiac-aquarius', name: 'Aquário', symbol: '♒' },
  { id: 'zodiac-pisces', name: 'Peixes', symbol: '♓' },
] as const;

export const MAJOR_ARCANA_AVATARS = [
  { id: 'arcana-fool', name: 'O Louco', symbol: '✧' },
  { id: 'arcana-magician', name: 'O Mago', symbol: '⚝' },
  { id: 'arcana-high-priestess', name: 'A Sacerdotisa', symbol: '☽' },
  { id: 'arcana-empress', name: 'A Imperatriz', symbol: '❀' },
  { id: 'arcana-emperor', name: 'O Imperador', symbol: '♛' },
  { id: 'arcana-hierophant', name: 'O Hierofante', symbol: '⚿' },
  { id: 'arcana-lovers', name: 'Os Enamorados', symbol: '♡' },
  { id: 'arcana-chariot', name: 'O Carro', symbol: '⛨' },
  { id: 'arcana-strength', name: 'A Força', symbol: '♌' },
  { id: 'arcana-hermit', name: 'O Eremita', symbol: '♧' },
  { id: 'arcana-wheel', name: 'A Roda da Fortuna', symbol: '◉' },
  { id: 'arcana-justice', name: 'A Justiça', symbol: '⚖' },
  { id: 'arcana-hanged', name: 'O Enforcado', symbol: '⟟' },
  { id: 'arcana-death', name: 'A Morte', symbol: '☠' },
  { id: 'arcana-temperance', name: 'A Temperança', symbol: '⚗' },
  { id: 'arcana-devil', name: 'O Diabo', symbol: '♨' },
  { id: 'arcana-tower', name: 'A Torre', symbol: 'ϟ' },
  { id: 'arcana-star', name: 'A Estrela', symbol: '✷' },
  { id: 'arcana-moon', name: 'A Lua', symbol: '☾' },
  { id: 'arcana-sun', name: 'O Sol', symbol: '☀' },
  { id: 'arcana-judgement', name: 'O Julgamento', symbol: '♬' },
  { id: 'arcana-world', name: 'O Mundo', symbol: '◌' },
] as const;

export const PROFILE_AVATAR_GROUPS = [
  { id: 'legacy', name: 'Clássicos', avatars: LEGACY_AVATARS },
  { id: 'zodiac', name: 'Zodíaco', avatars: ZODIAC_AVATARS },
  { id: 'arcana', name: 'Arcanos Maiores', avatars: MAJOR_ARCANA_AVATARS },
] as const;

export const PROFILE_AVATAR_CATALOG = [
  ...LEGACY_AVATARS,
  ...ZODIAC_AVATARS,
  ...MAJOR_ARCANA_AVATARS,
] as const;

export type ProfileAvatar = typeof PROFILE_AVATAR_CATALOG[number]['id'];
export const PROFILE_AVATARS: readonly ProfileAvatar[] = PROFILE_AVATAR_CATALOG.map((avatar) => avatar.id);

export function findProfileAvatar(avatarId: string): typeof PROFILE_AVATAR_CATALOG[number] | undefined {
  return PROFILE_AVATAR_CATALOG.find((avatar) => avatar.id === avatarId);
}
