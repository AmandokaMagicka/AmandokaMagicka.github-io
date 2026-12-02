import { TestBed } from '@angular/core/testing';
import { LegacyAudioService } from './legacy-audio.service';

describe('LegacyAudioService', () => {
  beforeEach(() => { localStorage.clear(); TestBed.configureTestingModule({}); });
  it('persists bounded volume and enabled preference', () => {
    const service = TestBed.inject(LegacyAudioService);
    service.savePreferences({ enabled: false, volume: 1.4 });
    expect(service.preferences).toEqual({ enabled: false, volume: 1 });
  });
  it('treats the demonstration as an audio-only action', () => {
    const service = TestBed.inject(LegacyAudioService);
    service.playTest();
    expect(localStorage.getItem('amandoka-magicka.legacy')).toBeNull();
  });
});
