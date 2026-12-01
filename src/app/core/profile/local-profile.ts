export interface LocalProfile {
  username: string;
  avatar: string;
  createdAt: string;
}

export interface ProfileValidationErrors {
  username?: string;
  avatar?: string;
}

export const PROFILE_AVATARS = ['moon', 'sun', 'raven', 'wolf', 'star'] as const;
export type ProfileAvatar = typeof PROFILE_AVATARS[number];

export function validateProfile(username: string, avatar: string): ProfileValidationErrors {
  const errors: ProfileValidationErrors = {};
  const normalizedUsername = username.trim();
  if (normalizedUsername.length < 2 || normalizedUsername.length > 24) {
    errors.username = 'Use um nome entre 2 e 24 caracteres.';
  }
  if (!(PROFILE_AVATARS as readonly string[]).includes(avatar)) {
    errors.avatar = 'Escolha um avatar disponível.';
  }
  return errors;
}
