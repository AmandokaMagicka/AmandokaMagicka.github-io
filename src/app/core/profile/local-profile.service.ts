import { Injectable } from '@angular/core';
import { LocalStorageService } from '../storage/local-storage.service';
import { LocalProfile, validateProfile } from './local-profile';

const PROFILE_STORAGE_KEY = 'amandoka-magicka.local-profile';

@Injectable({ providedIn: 'root' })
export class LocalProfileService {
  constructor(private readonly storage: LocalStorageService) {}

  get profile(): LocalProfile | null {
    const profile = this.storage.get<LocalProfile>(PROFILE_STORAGE_KEY);
    if (!profile || !this.isProfile(profile)) {
      if (profile) this.storage.remove(PROFILE_STORAGE_KEY);
      return null;
    }
    return profile;
  }

  save(username: string, avatar: string): LocalProfile {
    const errors = validateProfile(username, avatar);
    if (Object.keys(errors).length > 0) throw new Error('Perfil inválido.');

    const current = this.profile;
    const profile: LocalProfile = {
      username: username.trim(),
      avatar,
      createdAt: current?.createdAt ?? new Date().toISOString(),
    };
    this.storage.set(PROFILE_STORAGE_KEY, profile);
    return profile;
  }

  delete(): void {
    this.storage.remove(PROFILE_STORAGE_KEY);
  }

  private isProfile(value: LocalProfile): boolean {
    return typeof value === 'object'
      && value !== null
      && typeof value.username === 'string'
      && typeof value.avatar === 'string'
      && typeof value.createdAt === 'string'
      && Object.keys(validateProfile(value.username, value.avatar)).length === 0
      && !Number.isNaN(Date.parse(value.createdAt));
  }
}
