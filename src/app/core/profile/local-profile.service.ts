import { Injectable } from '@angular/core';
import { LocalStorageService } from '../storage/local-storage.service';
import { LocalProfile, ProfileImageSelection, validateProfile } from './local-profile';
import { isCanonicalCreatorNickname, normalizeNickname } from './reserved-nickname';

const PROFILE_STORAGE_KEY = 'amandoka-magicka.local-profile';

@Injectable({ providedIn: 'root' })
export class LocalProfileService {
  constructor(private readonly storage: LocalStorageService) {}

  get profile(): LocalProfile | null {
    const stored = this.storage.get<unknown>(PROFILE_STORAGE_KEY);
    if (!stored) return null;
    if (this.isProfile(stored)) return stored;

    const migrated = this.migrateLegacyProfile(stored);
    if (!migrated) {
      this.storage.remove(PROFILE_STORAGE_KEY);
      return null;
    }
    this.storage.set(PROFILE_STORAGE_KEY, migrated);
    return migrated;
  }

  save(username: string, avatar: string, image: ProfileImageSelection = { source: 'preset' }): LocalProfile {
    const current = this.profile;
    const errors = validateProfile(username, avatar, {
      allowReservedNickname: current?.creatorIdentity === 'creator'
        && normalizeNickname(username) === normalizeNickname(current.username),
      imageSelection: image,
    });
    if (Object.keys(errors).length > 0) throw new Error('Perfil inválido.');

    const profile: LocalProfile = {
      username: username.trim(),
      avatar,
      createdAt: current?.createdAt ?? new Date().toISOString(),
      profileVersion: 2,
      avatarSource: image.source,
      ...(image.source === 'custom' ? { customImageRef: image.imageRef } : {}),
      creatorIdentity: current?.creatorIdentity ?? null,
    };
    this.storage.set(PROFILE_STORAGE_KEY, profile);
    return profile;
  }

  delete(): void {
    this.storage.remove(PROFILE_STORAGE_KEY);
  }

  private isProfile(value: unknown): value is LocalProfile {
    if (!this.isRecord(value)) return false;
    if (value['profileVersion'] !== 2 || !['preset', 'custom'].includes(value['avatarSource'] as string)
      || (value['creatorIdentity'] !== null && value['creatorIdentity'] !== 'creator')) return false;
    if (value['avatarSource'] === 'custom' && (typeof value['customImageRef'] !== 'string' || !value['customImageRef'].trim())) return false;
    if (value['avatarSource'] === 'preset' && value['customImageRef'] !== undefined) return false;
    return this.validLegacyFields(value);
  }

  private migrateLegacyProfile(value: unknown): LocalProfile | null {
    if (!this.isRecord(value) || 'profileVersion' in value || !this.validLegacyFields(value)) return null;
    const migrated: LocalProfile = {
      ...value,
      profileVersion: 2,
      avatarSource: 'preset',
      creatorIdentity: isCanonicalCreatorNickname(value['username'] as string) ? 'creator' : null,
    } as LocalProfile;
    return migrated;
  }

  private validLegacyFields(value: Record<string, unknown>): boolean {
    return typeof value['username'] === 'string'
      && typeof value['avatar'] === 'string'
      && typeof value['createdAt'] === 'string'
      && Object.keys(validateProfile(value['username'], value['avatar'], { allowReservedNickname: true })).length === 0
      && !Number.isNaN(Date.parse(value['createdAt']));
  }

  private isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
  }

}
