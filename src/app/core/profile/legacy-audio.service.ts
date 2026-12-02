import { Injectable } from '@angular/core';
import { LocalStorageService } from '../storage/local-storage.service';

export interface LegacyAudioPreferences { enabled: boolean; volume: number; }
const KEY = 'amandoka-magicka.legacy-audio';

@Injectable({ providedIn: 'root' })
export class LegacyAudioService {
  private activeContext: AudioContext | null = null;
  constructor(private readonly storage: LocalStorageService) {}
  get preferences(): LegacyAudioPreferences {
    const value = this.storage.get<unknown>(KEY);
    if (isPreferences(value)) return value;
    return { enabled: true, volume: 0.65 };
  }
  savePreferences(preferences: LegacyAudioPreferences): void {
    this.storage.set(KEY, { enabled: preferences.enabled, volume: Math.max(0, Math.min(1, preferences.volume)) });
  }
  stop(): void { void this.activeContext?.close().catch(() => undefined); this.activeContext = null; }
  playTest(): void { this.play(740, .12); }
  playRarity(rarity: string): void {
    const base = rarity === 'mythic' ? 1046 : rarity === 'legendary' ? 880 : rarity === 'epic' ? 784 : rarity === 'rare' ? 659 : rarity === 'uncommon' ? 587 : 494;
    this.play(base, .18);
  }
  private play(frequency: number, duration: number): void {
    const preferences = this.preferences;
    if (!preferences.enabled || preferences.volume === 0 || typeof AudioContext === 'undefined') return;
    try {
      void this.activeContext?.close().catch(() => undefined);
      const context = new AudioContext(); this.activeContext = context;
      const oscillator = context.createOscillator(); const gain = context.createGain();
      oscillator.type = 'sine'; oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(Math.min(.22, preferences.volume * .22), context.currentTime);
      gain.gain.exponentialRampToValueAtTime(.001, context.currentTime + duration);
      oscillator.connect(gain); gain.connect(context.destination); oscillator.start(); oscillator.stop(context.currentTime + duration);
      oscillator.onended = () => { void context.close().catch(() => undefined); if (this.activeContext === context) this.activeContext = null; };
    } catch { this.activeContext = null; }
  }
}

function isPreferences(value: unknown): value is LegacyAudioPreferences {
  return Boolean(value && typeof value === 'object' && typeof (value as LegacyAudioPreferences).enabled === 'boolean'
    && typeof (value as LegacyAudioPreferences).volume === 'number' && (value as LegacyAudioPreferences).volume >= 0
    && (value as LegacyAudioPreferences).volume <= 1);
}
