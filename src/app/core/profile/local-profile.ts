import { PROFILE_AVATARS, ProfileAvatar } from './profile-avatars';
import { validateNickname } from './reserved-nickname';

export interface LocalProfile {
  username: string;
  avatar: string;
  createdAt: string;
  profileVersion?: 2;
  avatarSource?: 'preset' | 'custom';
  customImageRef?: string;
  creatorIdentity?: 'creator' | null;
  zodiacId?: string | null;
  arcanaId?: string | null;
  coverImageRef?: string | null;
}

export type ProfileImageSelection =
  | { source: 'preset' }
  | { source: 'custom'; imageRef: string };

export interface ProfileValidationErrors {
  username?: string;
  avatar?: string;
  customImage?: string;
}

export { PROFILE_AVATARS } from './profile-avatars';
export type { ProfileAvatar } from './profile-avatars';

export function validateProfile(
  username: string,
  avatar: string,
  options: { allowReservedNickname?: boolean; imageSelection?: ProfileImageSelection } = {},
): ProfileValidationErrors {
  const errors: ProfileValidationErrors = {};
  const nickname = validateNickname(username, { allowReservedCreator: options.allowReservedNickname });
  if (!nickname.valid) {
    errors.username = nickname.error === 'reserved'
      ? 'Esse nickname é reservado e não pode ser usado.'
      : nickname.error === 'taken' ? 'Esse nickname já está em uso.'
        : 'Use um nome entre 2 e 24 caracteres.';
  }
  if (!(PROFILE_AVATARS as readonly string[]).includes(avatar)) errors.avatar = 'Escolha um avatar disponível.';
  if (options.imageSelection?.source === 'custom'
    && (typeof options.imageSelection.imageRef !== 'string' || !options.imageSelection.imageRef.trim())) {
    errors.customImage = 'Selecione uma foto personalizada válida.';
  }
  return errors;
}
